import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Observable, Subject, catchError, finalize, switchMap, takeUntil, tap } from 'rxjs';

import { GamesApiService } from '../../core/api/games-api.service';
import { ScoreboardApiService } from '../../core/api/scoreboard-api.service';
import {
  ApiError,
  BoardCell,
  GameMode,
  GameState,
  Scoreboard,
} from '../../core/models/game.models';
import { PreferredModeService } from './preferred-mode.service';

const BOARD_WIDTH = 3;
const UNKNOWN_ERROR_MESSAGE = 'Something went wrong. Please try again.';

interface StoreState {
  game: GameState | null;
  scoreboard: Scoreboard | null;
  loading: boolean;
  busy: boolean;
  error: string | null;
}

type LoadRequest = { kind: 'create'; mode: GameMode } | { kind: 'open'; id: string };

/**
 * Holds the latest game the server returned. The UI never changes the board itself: every
 * action waits for the response and replaces the state wholesale.
 */
@Injectable({ providedIn: 'root' })
export class GameStore {
  private readonly gamesApi = inject(GamesApiService);
  private readonly scoreboardApi = inject(ScoreboardApiService);
  private readonly preferredMode = inject(PreferredModeService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly state = signal<StoreState>({
    game: null,
    scoreboard: null,
    loading: false,
    busy: false,
    error: null,
  });
  private readonly loadRequests = new Subject<LoadRequest>();
  private readonly gone = new Subject<void>();

  readonly game = computed(() => this.state().game);
  readonly scoreboard = computed(() => this.state().scoreboard);
  /** A game is being created or opened. */
  readonly loading = computed(() => this.state().loading);
  /** A move, undo or reset is in flight. */
  readonly busy = computed(() => this.state().busy);
  readonly error = computed(() => this.state().error);

  /** Any request in flight; the UI must not offer actions while this is true. */
  readonly pending = computed(() => this.loading() || this.busy());
  readonly isOver = computed(() => {
    const game = this.game();
    return game !== null && game.status !== 'InProgress';
  });
  readonly winningSet = computed(() => new Set(this.game()?.winningCells));
  readonly canUndo = computed(() => (this.game()?.canUndo ?? false) && !this.pending());

  readonly statusText = computed(() => {
    const game = this.game();
    if (!game) {
      return '';
    }
    switch (game.status) {
      case 'Won':
        return `Player ${game.winner} wins!`;
      case 'Draw':
        return "It's a draw!";
      case 'InProgress':
        return `Player ${game.currentPlayer}'s turn`;
    }
  });

  readonly cells = computed<BoardCell[]>(() => {
    const game = this.game();
    if (!game) {
      return [];
    }
    const locked = this.isOver() || this.pending();
    const winning = this.winningSet();
    return game.board.map((value, index) => ({
      index,
      value,
      row: Math.floor(index / BOARD_WIDTH) + 1,
      column: (index % BOARD_WIDTH) + 1,
      isWinning: winning.has(index),
      isDisabled: locked || value !== null,
    }));
  });

  /** Emits when the server no longer knows the current game, so the page can start a new one. */
  readonly gameGone$ = this.gone.asObservable();

  constructor() {
    this.loadRequests
      .pipe(
        // A newer load supersedes a stale one so its response can never overwrite the newer game.
        switchMap((request) => this.load(request)),
        takeUntilDestroyed(),
      )
      .subscribe();
  }

  startNew(mode: GameMode = this.preferredMode.get()): void {
    this.loadRequests.next({ kind: 'create', mode });
  }

  open(id: string): void {
    // Already showing this game (e.g. the page just created it); only a load still in flight
    // needs to be superseded.
    if (this.game()?.id === id && !this.loading()) {
      return;
    }
    this.loadRequests.next({ kind: 'open', id });
  }

  play(cellIndex: number): void {
    const game = this.game();
    if (game?.currentPlayer) {
      this.runGameAction(game.id, this.gamesApi.move(game.id, game.currentPlayer, cellIndex));
    }
  }

  undo(): void {
    const game = this.game();
    if (game) {
      this.runGameAction(game.id, this.gamesApi.undo(game.id));
    }
  }

  resetGame(): void {
    const game = this.game();
    if (game) {
      this.runGameAction(game.id, this.gamesApi.reset(game.id));
    }
  }

  /** Only the scoreboard changes; the current game is left untouched. */
  resetScoreboard(): void {
    this.run(this.scoreboardApi.reset(), (scoreboard) => this.patch({ scoreboard, error: null }));
  }

  dismissError(): void {
    this.patch({ error: null });
  }

  private load(request: LoadRequest): Observable<unknown> {
    this.patch({ loading: true });
    const game$ =
      request.kind === 'create'
        ? this.gamesApi.create(request.mode)
        : this.gamesApi.get(request.id);

    return game$.pipe(
      tap((game) => {
        this.showGame(game);
        if (request.kind === 'create') {
          this.preferredMode.set(game.mode);
        }
      }),
      catchError((error: unknown) => {
        this.patch({ error: errorMessage(error) });
        if (request.kind === 'open' && hasStatus(error, 404)) {
          this.discardGame();
        }
        return EMPTY;
      }),
      finalize(() => this.patch({ loading: false })),
    );
  }

  private runGameAction(gameId: string, request$: Observable<GameState>): void {
    this.run(
      request$,
      (game) => this.showGame(game),
      // The server rejected the action: fetch the real state so the board cannot stay stale.
      (error) => (hasStatus(error, 404, 409) ? this.resync(gameId) : EMPTY),
    );
  }

  private run<T>(
    request$: Observable<T>,
    onSuccess: (result: T) => void,
    recover: (error: unknown) => Observable<unknown> = () => EMPTY,
  ): void {
    if (this.pending()) {
      return;
    }
    this.patch({ busy: true });
    request$
      .pipe(
        tap(onSuccess),
        catchError((error: unknown) => {
          this.patch({ error: errorMessage(error) });
          return recover(error);
        }),
        // Opening or creating a game supersedes whatever was in flight for the previous one.
        takeUntil(this.loadRequests),
        finalize(() => this.patch({ busy: false })),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe();
  }

  private resync(gameId: string): Observable<unknown> {
    return this.gamesApi.get(gameId).pipe(
      // The error stays visible so the user can see why their action was rejected.
      tap((game) => this.patch({ game, scoreboard: game.scoreboard })),
      catchError((error: unknown) => {
        if (hasStatus(error, 404)) {
          this.discardGame();
        }
        return EMPTY;
      }),
    );
  }

  private showGame(game: GameState): void {
    this.patch({ game, scoreboard: game.scoreboard, error: null });
  }

  private discardGame(): void {
    this.patch({ game: null });
    this.gone.next();
  }

  private patch(changes: Partial<StoreState>): void {
    this.state.update((state) => ({ ...state, ...changes }));
  }
}

function hasStatus(error: unknown, ...statuses: number[]): boolean {
  return error instanceof ApiError && statuses.includes(error.status);
}

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : UNKNOWN_ERROR_MESSAGE;
}
