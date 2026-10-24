import { Location } from '@angular/common';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { routes } from '../../../app.routes';
import {
  NETWORK_ERROR_MESSAGE,
  problemDetailsInterceptor,
} from '../../../core/http/problem-details.interceptor';
import { GameState } from '../../../core/models/game.models';
import { boardFrom, makeGame, makeMove } from '../../../testing/game-state.factory';
import { verifyNoOutstandingRequests } from '../../../testing/verify-http';
import { GamePageComponent } from './game-page.component';

describe('GamePageComponent', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;
  let location: Location;

  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(withInterceptors([problemDetailsInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    harness = await RouterTestingHarness.create();
    http = TestBed.inject(HttpTestingController);
    location = TestBed.inject(Location);
  });

  afterEach(() => {
    localStorage.clear();
    verifyNoOutstandingRequests(http);
  });

  /** Renders pending changes and waits for navigation; only call it with no request outstanding. */
  async function settle(): Promise<void> {
    harness.detectChanges();
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  function page(): HTMLElement {
    const element = harness.routeNativeElement;
    if (!element) {
      throw new Error('The game page is not active');
    }
    return element;
  }

  function cell(label: string): HTMLButtonElement {
    const found = page().querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);
    if (!found) {
      throw new Error(`No cell labelled "${label}"`);
    }
    return found;
  }

  function button(label: string): HTMLButtonElement {
    const found = [...page().querySelectorAll('button')].find(
      (candidate) => candidate.textContent?.trim() === label,
    );
    if (!found) {
      throw new Error(`No button labelled "${label}"`);
    }
    return found;
  }

  function text(selector: string): string | undefined {
    return page().querySelector(selector)?.textContent?.trim();
  }

  function cellLabels(): string[] {
    return [...page().querySelectorAll('button.cell')].map(
      (candidate) => candidate.getAttribute('aria-label') ?? '',
    );
  }

  function historyRows(): string[] {
    return [...page().querySelectorAll('tbody tr')].map((row) =>
      [...row.querySelectorAll('td')].map((td) => td.textContent?.trim()).join(' | '),
    );
  }

  function scores(): string[] {
    return [...page().querySelectorAll('.tile')].map(
      (tile) =>
        `${tile.querySelector('dt')?.textContent?.trim()}: ${tile.querySelector('dd')?.textContent?.trim()}`,
    );
  }

  function answerWith(request: TestRequest, game: GameState, status = 200): void {
    request.flush(game, { status, statusText: status === 201 ? 'Created' : 'OK' });
  }

  function problem(request: TestRequest, status: number, code: string, detail: string): void {
    request.flush({ title: code, status, detail, code }, { status, statusText: 'Error' });
  }

  /** Opens /game/new and answers the create request with `game`. */
  async function startGame(game: GameState = makeGame({ id: 'g1' })): Promise<void> {
    await harness.navigateByUrl('/game/new', GamePageComponent);
    answerWith(http.expectOne('/api/games'), game, 201);
    await settle();
  }

  describe('opening a game', () => {
    it('creates a game for /game/new and then replaces the URL with the real id', async () => {
      await harness.navigateByUrl('/game/new', GamePageComponent);
      expect(text('[role="status"]')).toBe('Loading game…');
      const go = vi.spyOn(location, 'go');
      const replaceState = vi.spyOn(location, 'replaceState');

      const create = http.expectOne('/api/games');
      expect(create.request.method).toBe('POST');
      expect(create.request.body).toEqual({ mode: 'TwoPlayer' });
      answerWith(create, makeGame({ id: 'abc' }), 201);
      await settle();

      expect(location.path()).toBe('/game/abc');
      expect(replaceState).toHaveBeenCalledWith('/game/abc', '', expect.anything());
      expect(go).not.toHaveBeenCalled();
      http.expectNone('/api/games/abc');
      expect(cellLabels()).toHaveLength(9);
      expect(text('[role="status"]')).toBe("Player X's turn");
    });

    it('creates the game in the last-used mode', async () => {
      localStorage.setItem('ttt.preferredMode', 'VsComputer');

      await harness.navigateByUrl('/game/new', GamePageComponent);

      const create = http.expectOne('/api/games');
      expect(create.request.body).toEqual({ mode: 'VsComputer' });
      answerWith(create, makeGame({ id: 'abc', mode: 'VsComputer' }), 201);
      await settle();
      expect(page().textContent).toContain('Mode: Play Against Computer');
      expect(page().textContent).toContain('You are X, the computer is O.');
    });

    it('resumes the game named in the URL, e.g. after a refresh', async () => {
      await harness.navigateByUrl('/game/abc', GamePageComponent);

      const load = http.expectOne('/api/games/abc');
      expect(load.request.method).toBe('GET');
      answerWith(
        load,
        makeGame({
          id: 'abc',
          board: boardFrom('X...O....'),
          moves: [makeMove(1, 'X', 0), makeMove(2, 'O', 4)],
          scoreboard: { xWins: 2, oWins: 0, draws: 1 },
        }),
      );
      await settle();

      expect(location.path()).toBe('/game/abc');
      expect(cellLabels()[0]).toBe('Row 1, Column 1, X');
      expect(cellLabels()[4]).toBe('Row 2, Column 2, O');
      expect(historyRows()).toEqual(['1 | X | Row 1, Column 1', '2 | O | Row 2, Column 2']);
      expect(scores()).toEqual(['X wins: 2', 'O wins: 0', 'Draws: 1']);
    });

    it('starts a new game when the game in the URL does not exist', async () => {
      await harness.navigateByUrl('/game/missing', GamePageComponent);
      problem(http.expectOne('/api/games/missing'), 404, 'GAME_NOT_FOUND', 'Game not found.');

      const create = await vi.waitFor(() => http.expectOne('/api/games'));
      answerWith(create, makeGame({ id: 'fresh' }), 201);
      await settle();

      expect(location.path()).toBe('/game/fresh');
      expect(cellLabels()).toHaveLength(9);
      expect(page().querySelector('[role="alert"]')).toBeNull();
    });

    it('cancels the load of the previous game when the URL changes to another id', async () => {
      await harness.navigateByUrl('/game/a', GamePageComponent);
      const stale = http.expectOne('/api/games/a');

      await harness.navigateByUrl('/game/b', GamePageComponent);
      const latest = http.expectOne('/api/games/b');
      answerWith(latest, makeGame({ id: 'b' }));
      await settle();

      expect(stale.cancelled).toBe(true);
      expect(location.path()).toBe('/game/b');
      expect(cellLabels()).toHaveLength(9);
    });

    it('offers a retry when the first load fails, and recovers on success', async () => {
      await harness.navigateByUrl('/game/new', GamePageComponent);
      http.expectOne('/api/games').error(new ProgressEvent('error'));
      await settle();

      expect(text('[role="alert"]')).toContain(NETWORK_ERROR_MESSAGE);
      expect(page().querySelector('button.cell')).toBeNull();

      button('Retry').click();
      answerWith(http.expectOne('/api/games'), makeGame({ id: 'g9' }), 201);
      await settle();

      expect(page().querySelector('[role="alert"]')).toBeNull();
      expect(cellLabels()).toHaveLength(9);
      expect(location.path()).toBe('/game/g9');
    });

    it('retries opening the game from the URL when that load failed', async () => {
      await harness.navigateByUrl('/game/abc', GamePageComponent);
      http.expectOne('/api/games/abc').error(new ProgressEvent('error'));
      await settle();
      expect(text('[role="alert"]')).toContain(NETWORK_ERROR_MESSAGE);

      button('Retry').click();
      answerWith(http.expectOne('/api/games/abc'), makeGame({ id: 'abc' }));
      await settle();

      expect(page().querySelector('[role="alert"]')).toBeNull();
      expect(cellLabels()).toHaveLength(9);
      expect(location.path()).toBe('/game/abc');
    });
  });

  describe('playing', () => {
    it('POSTs the move and renders the board, history and scoreboard from the response', async () => {
      await startGame(makeGame({ id: 'g1' }));

      cell('Row 2, Column 2, empty').click();
      harness.detectChanges();
      const move = http.expectOne('/api/games/g1/moves');
      expect(move.request.method).toBe('POST');
      expect(move.request.body).toEqual({ player: 'X', cellIndex: 4 });
      // pessimistic: nothing is drawn until the server answers
      expect(cellLabels()[4]).toBe('Row 2, Column 2, empty');

      answerWith(
        move,
        makeGame({
          id: 'g1',
          board: boardFrom('....X....'),
          currentPlayer: 'O',
          moves: [makeMove(1, 'X', 4)],
          canUndo: true,
          scoreboard: { xWins: 3, oWins: 1, draws: 2 },
        }),
      );
      await settle();

      expect(cellLabels()[4]).toBe('Row 2, Column 2, X');
      expect(text('[role="status"]')).toBe("Player O's turn");
      expect(historyRows()).toEqual(['1 | X | Row 2, Column 2']);
      expect(scores()).toEqual(['X wins: 3', 'O wins: 1', 'Draws: 2']);
      expect(button('Undo Last Move').disabled).toBe(false);
    });

    it('locks the board and controls while a move is in flight', async () => {
      await startGame(makeGame({ id: 'g1', canUndo: true }));

      cell('Row 1, Column 1, empty').click();
      harness.detectChanges();

      const buttons = [...page().querySelectorAll('button.cell, .controls button')];
      expect(buttons.length).toBe(12);
      expect(buttons.every((candidate) => (candidate as HTMLButtonElement).disabled)).toBe(true);
      expect(
        page()
          .querySelector<HTMLInputElement>('input[type="radio"]')
          ?.getAttribute('aria-disabled'),
      ).toBe('true');

      answerWith(http.expectOne('/api/games/g1/moves'), makeGame({ id: 'g1' }));
      await settle();
      expect(cell('Row 1, Column 1, empty').disabled).toBe(false);
    });

    it('highlights the winning cells and announces the winner', async () => {
      await startGame(makeGame({ id: 'g1', currentPlayer: 'X' }));

      cell('Row 1, Column 3, empty').click();
      answerWith(
        http.expectOne('/api/games/g1/moves'),
        makeGame({
          id: 'g1',
          status: 'Won',
          winner: 'X',
          currentPlayer: null,
          board: boardFrom('XXXOO....'),
          winningCells: [0, 1, 2],
          moves: [
            makeMove(1, 'X', 0),
            makeMove(2, 'O', 3),
            makeMove(3, 'X', 1),
            makeMove(4, 'O', 4),
            makeMove(5, 'X', 2),
          ],
          canUndo: false,
          scoreboard: { xWins: 1, oWins: 0, draws: 0 },
        }),
      );
      await settle();

      expect(text('[role="status"]')).toBe('Player X wins!');
      const winning = [...page().querySelectorAll('button.cell.winning')];
      expect(winning.map((candidate) => candidate.getAttribute('aria-label'))).toEqual([
        'Row 1, Column 1, X, winning cell',
        'Row 1, Column 2, X, winning cell',
        'Row 1, Column 3, X, winning cell',
      ]);
      expect(
        [...page().querySelectorAll<HTMLButtonElement>('button.cell')].every((b) => b.disabled),
      ).toBe(true);
      expect(button('Undo Last Move').disabled).toBe(true);
      expect(scores()[0]).toBe('X wins: 1');
    });

    it('shows a draw', async () => {
      await startGame(makeGame({ id: 'g1' }));

      cell('Row 3, Column 3, empty').click();
      answerWith(
        http.expectOne('/api/games/g1/moves'),
        makeGame({
          id: 'g1',
          status: 'Draw',
          currentPlayer: null,
          board: boardFrom('XOXXOOOXX'),
          scoreboard: { xWins: 0, oWins: 0, draws: 1 },
        }),
      );
      await settle();

      expect(text('[role="status"]')).toBe("It's a draw!");
      expect(scores()[2]).toBe('Draws: 1');
    });

    it('plays against the computer using the single response that already holds its reply', async () => {
      await startGame(makeGame({ id: 'g1', mode: 'VsComputer' }));

      cell('Row 1, Column 1, empty').click();
      const move = http.expectOne('/api/games/g1/moves');
      expect(move.request.body).toEqual({ player: 'X', cellIndex: 0 });
      answerWith(
        move,
        makeGame({
          id: 'g1',
          mode: 'VsComputer',
          board: boardFrom('X...O....'),
          moves: [makeMove(1, 'X', 0), makeMove(2, 'O', 4)],
          canUndo: true,
        }),
      );
      await settle();

      expect(cellLabels()[0]).toBe('Row 1, Column 1, X');
      expect(cellLabels()[4]).toBe('Row 2, Column 2, O');
      expect(text('[role="status"]')).toBe("Player X's turn");
      http.expectNone(() => true);
    });
  });

  describe('controls', () => {
    it('Undo Last Move POSTs to /undo and renders the result', async () => {
      await startGame(
        makeGame({
          id: 'g1',
          board: boardFrom('X........'),
          currentPlayer: 'O',
          moves: [makeMove(1, 'X', 0)],
          canUndo: true,
        }),
      );

      button('Undo Last Move').click();
      const undo = http.expectOne('/api/games/g1/undo');
      expect(undo.request.method).toBe('POST');
      answerWith(undo, makeGame({ id: 'g1' }));
      await settle();

      expect(cellLabels()[0]).toBe('Row 1, Column 1, empty');
      expect(historyRows()).toEqual([]);
      expect(text('.history .empty')).toBe('No moves yet.');
      expect(button('Undo Last Move').disabled).toBe(true);
    });

    it('Reset Game POSTs to /reset and renders the empty board', async () => {
      await startGame(
        makeGame({
          id: 'g1',
          board: boardFrom('XO.......'),
          moves: [makeMove(1, 'X', 0), makeMove(2, 'O', 1)],
          canUndo: true,
          scoreboard: { xWins: 2, oWins: 2, draws: 0 },
        }),
      );

      button('Reset Game').click();
      const reset = http.expectOne('/api/games/g1/reset');
      expect(reset.request.method).toBe('POST');
      answerWith(reset, makeGame({ id: 'g1', scoreboard: { xWins: 2, oWins: 2, draws: 0 } }));
      await settle();

      expect(cellLabels().every((label) => label.endsWith('empty'))).toBe(true);
      expect(text('[role="status"]')).toBe("Player X's turn");
      expect(scores()).toEqual(['X wins: 2', 'O wins: 2', 'Draws: 0']);
    });

    it('Reset Scoreboard POSTs to /api/scoreboard/reset and leaves the board alone', async () => {
      await startGame(
        makeGame({
          id: 'g1',
          board: boardFrom('XO.......'),
          moves: [makeMove(1, 'X', 0), makeMove(2, 'O', 1)],
          scoreboard: { xWins: 5, oWins: 4, draws: 3 },
        }),
      );

      button('Reset Scoreboard').click();
      const reset = http.expectOne('/api/scoreboard/reset');
      expect(reset.request.method).toBe('POST');
      reset.flush({ xWins: 0, oWins: 0, draws: 0 });
      await settle();

      expect(scores()).toEqual(['X wins: 0', 'O wins: 0', 'Draws: 0']);
      expect(cellLabels().slice(0, 2)).toEqual(['Row 1, Column 1, X', 'Row 1, Column 2, O']);
      expect(historyRows()).toHaveLength(2);
      http.expectNone(() => true);
    });
  });

  describe('switching mode', () => {
    it('starts a new game in the chosen mode and follows it in the URL', async () => {
      await startGame(makeGame({ id: 'g1', board: boardFrom('X........') }));
      const radio = page().querySelector<HTMLInputElement>('input[value="VsComputer"]');

      radio?.click();
      harness.detectChanges();
      const create = http.expectOne('/api/games');
      expect(create.request.body).toEqual({ mode: 'VsComputer' });
      // the old game stays on screen, locked, until the new one exists
      expect(cellLabels()[0]).toBe('Row 1, Column 1, X');
      expect(cell('Row 1, Column 2, empty').disabled).toBe(true);

      answerWith(create, makeGame({ id: 'g2', mode: 'VsComputer' }), 201);
      await settle();

      expect(location.path()).toBe('/game/g2');
      expect(cellLabels().every((label) => label.endsWith('empty'))).toBe(true);
      expect(page().querySelector<HTMLInputElement>('input[value="VsComputer"]')?.checked).toBe(
        true,
      );
      expect(page().textContent).toContain('You are X, the computer is O.');
      expect(localStorage.getItem('ttt.preferredMode')).toBe('VsComputer');
    });
  });

  describe('errors', () => {
    it('shows the server message for a rejected move, resyncs, and can be dismissed', async () => {
      await startGame(makeGame({ id: 'g1' }));

      cell('Row 1, Column 1, empty').click();
      problem(
        http.expectOne('/api/games/g1/moves'),
        409,
        'CELL_OCCUPIED',
        'That cell is already taken.',
      );
      answerWith(
        http.expectOne('/api/games/g1'),
        makeGame({
          id: 'g1',
          board: boardFrom('X........'),
          currentPlayer: 'O',
          moves: [makeMove(1, 'X', 0)],
        }),
      );
      await settle();

      expect(text('[role="alert"]')).toContain('That cell is already taken.');
      expect(cellLabels()[0]).toBe('Row 1, Column 1, X');
      expect(text('[role="status"]')).toBe("Player O's turn");

      button('Dismiss').click();
      harness.detectChanges();
      expect(page().querySelector('[role="alert"]')).toBeNull();
    });
  });
});
