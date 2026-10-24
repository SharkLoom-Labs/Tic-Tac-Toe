import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import {
  problemDetailsInterceptor,
  NETWORK_ERROR_MESSAGE,
} from '../../core/http/problem-details.interceptor';
import { GameState, Scoreboard } from '../../core/models/game.models';
import { boardFrom, makeGame, makeMove } from '../../testing/game-state.factory';
import { verifyNoOutstandingRequests } from '../../testing/verify-http';
import { GameStore } from './game.store';

const ZERO_SCOREBOARD: Scoreboard = { xWins: 0, oWins: 0, draws: 0 };

describe('GameStore', () => {
  let store: GameStore;
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([problemDetailsInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    store = TestBed.inject(GameStore);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    localStorage.clear();
    verifyNoOutstandingRequests(http);
  });

  /** Creates a game through the store and answers the request, so tests start from a loaded game. */
  function startWith(game: GameState): void {
    store.startNew(game.mode);
    http.expectOne('/api/games').flush(game, { status: 201, statusText: 'Created' });
  }

  function failWith(request: TestRequest, status: number, code: string, detail: string): void {
    request.flush({ title: code, status, detail, code }, { status, statusText: 'Error' });
  }

  describe('startNew', () => {
    it('creates a game and stores the response', () => {
      const game = makeGame({
        id: 'g1',
        mode: 'VsComputer',
        scoreboard: { xWins: 2, oWins: 1, draws: 0 },
      });

      store.startNew('VsComputer');
      expect(store.loading()).toBe(true);

      const request = http.expectOne('/api/games');
      expect(request.request.method).toBe('POST');
      expect(request.request.body).toEqual({ mode: 'VsComputer' });
      request.flush(game, { status: 201, statusText: 'Created' });

      expect(store.game()).toEqual(game);
      expect(store.scoreboard()).toEqual({ xWins: 2, oWins: 1, draws: 0 });
      expect(store.loading()).toBe(false);
      expect(store.error()).toBeNull();
    });

    it('remembers the mode of the created game in localStorage', () => {
      startWith(makeGame({ mode: 'VsComputer' }));

      expect(localStorage.getItem('ttt.preferredMode')).toBe('VsComputer');
    });

    it('defaults to TwoPlayer when no mode is given or stored', () => {
      store.startNew();

      expect(http.expectOne('/api/games').request.body).toEqual({ mode: 'TwoPlayer' });
    });

    it('uses the stored preferred mode when no mode is given', () => {
      localStorage.setItem('ttt.preferredMode', 'VsComputer');

      store.startNew();

      expect(http.expectOne('/api/games').request.body).toEqual({ mode: 'VsComputer' });
    });

    it('reports a failed creation without storing anything', () => {
      store.startNew('VsComputer');

      http.expectOne('/api/games').error(new ProgressEvent('error'));

      expect(store.error()).toBe(NETWORK_ERROR_MESSAGE);
      expect(store.game()).toBeNull();
      expect(store.loading()).toBe(false);
      expect(localStorage.getItem('ttt.preferredMode')).toBeNull();
    });
  });

  describe('open', () => {
    it('loads an existing game by id', () => {
      const game = makeGame({ id: 'abc', board: boardFrom('X...O....') });

      store.open('abc');
      expect(store.loading()).toBe(true);

      const request = http.expectOne('/api/games/abc');
      expect(request.request.method).toBe('GET');
      request.flush(game);

      expect(store.game()).toEqual(game);
      expect(store.loading()).toBe(false);
    });

    it('does not reload the game that is already shown', () => {
      startWith(makeGame({ id: 'g1' }));

      store.open('g1');

      http.expectNone('/api/games/g1');
      expect(store.loading()).toBe(false);
    });

    it('cancels a stale load when a newer one starts', () => {
      store.open('a');
      const stale = http.expectOne('/api/games/a');

      store.open('b');
      const latest = http.expectOne('/api/games/b');

      expect(stale.cancelled).toBe(true);
      latest.flush(makeGame({ id: 'b' }));
      expect(store.game()?.id).toBe('b');
      expect(store.loading()).toBe(false);
    });

    it('drops the game and announces it is gone when the server returns 404', () => {
      const gone = vi.fn();
      store.gameGone$.subscribe(gone);
      startWith(makeGame({ id: 'g1' }));

      store.open('missing');
      failWith(http.expectOne('/api/games/missing'), 404, 'GAME_NOT_FOUND', 'Game not found.');

      expect(store.game()).toBeNull();
      expect(store.error()).toBe('Game not found.');
      expect(store.loading()).toBe(false);
      expect(gone).toHaveBeenCalledTimes(1);
    });

    it('keeps the error without announcing anything for other failures', () => {
      const gone = vi.fn();
      store.gameGone$.subscribe(gone);

      store.open('abc');
      http.expectOne('/api/games/abc').error(new ProgressEvent('error'));

      expect(store.error()).toBe(NETWORK_ERROR_MESSAGE);
      expect(store.game()).toBeNull();
      expect(gone).not.toHaveBeenCalled();
    });

    it('cancels an in-flight move when another game is opened', () => {
      startWith(makeGame({ id: 'g1' }));
      store.play(0);
      const move = http.expectOne('/api/games/g1/moves');

      store.open('g2');

      expect(move.cancelled).toBe(true);
      expect(store.busy()).toBe(false);
      expect(store.loading()).toBe(true);
      http.expectOne('/api/games/g2').flush(makeGame({ id: 'g2' }));
      expect(store.game()?.id).toBe('g2');
    });
  });

  describe('play', () => {
    it('sends the current player and cell index, then replaces the state with the response', () => {
      startWith(makeGame({ id: 'g1', currentPlayer: 'O', board: boardFrom('X........') }));
      const after = makeGame({
        id: 'g1',
        currentPlayer: 'X',
        board: boardFrom('X...O....'),
        moves: [makeMove(1, 'X', 0), makeMove(2, 'O', 4)],
        canUndo: true,
      });

      store.play(4);
      expect(store.busy()).toBe(true);

      const request = http.expectOne('/api/games/g1/moves');
      expect(request.request.method).toBe('POST');
      expect(request.request.body).toEqual({ player: 'O', cellIndex: 4 });
      request.flush(after);

      expect(store.game()).toEqual(after);
      expect(store.busy()).toBe(false);
    });

    it('follows the scoreboard embedded in the response', () => {
      startWith(makeGame({ id: 'g1' }));
      const finished = makeGame({
        id: 'g1',
        status: 'Won',
        winner: 'X',
        currentPlayer: null,
        scoreboard: { xWins: 1, oWins: 0, draws: 0 },
      });

      store.play(2);
      http.expectOne('/api/games/g1/moves').flush(finished);

      expect(store.scoreboard()).toEqual({ xWins: 1, oWins: 0, draws: 0 });
    });

    it('ignores further actions while a request is in flight', () => {
      startWith(makeGame({ id: 'g1', canUndo: true }));

      store.play(0);
      store.play(1);
      store.undo();
      store.resetGame();
      store.resetScoreboard();

      http.expectOne('/api/games/g1/moves').flush(makeGame({ id: 'g1' }));
      // verify() in afterEach fails if any of the ignored calls had sent a request
      expect(store.busy()).toBe(false);
    });

    it('can act again once the previous request has finished', () => {
      startWith(makeGame({ id: 'g1' }));

      store.play(0);
      http.expectOne('/api/games/g1/moves').flush(makeGame({ id: 'g1', currentPlayer: 'O' }));
      store.play(1);

      expect(http.expectOne('/api/games/g1/moves').request.body).toEqual({
        player: 'O',
        cellIndex: 1,
      });
    });

    it('does nothing without a game', () => {
      store.play(0);

      http.expectNone(() => true);
      expect(store.busy()).toBe(false);
    });

    it('does nothing once the game is finished', () => {
      startWith(makeGame({ status: 'Draw', currentPlayer: null }));

      store.play(0);

      http.expectNone(() => true);
    });
  });

  describe('undo and resetGame', () => {
    it('undo() POSTs and replaces the state with the response', () => {
      startWith(makeGame({ id: 'g1', canUndo: true, board: boardFrom('X........') }));
      const after = makeGame({ id: 'g1', board: boardFrom('.........'), canUndo: false });

      store.undo();
      expect(store.busy()).toBe(true);

      const request = http.expectOne('/api/games/g1/undo');
      expect(request.request.method).toBe('POST');
      request.flush(after);

      expect(store.game()).toEqual(after);
      expect(store.busy()).toBe(false);
    });

    it('resetGame() POSTs and replaces the state with the response', () => {
      startWith(makeGame({ id: 'g1', board: boardFrom('XO.......'), canUndo: true }));
      const after = makeGame({ id: 'g1', scoreboard: { xWins: 4, oWins: 0, draws: 1 } });

      store.resetGame();
      expect(store.busy()).toBe(true);

      const request = http.expectOne('/api/games/g1/reset');
      expect(request.request.method).toBe('POST');
      request.flush(after);

      expect(store.game()).toEqual(after);
      expect(store.scoreboard()).toEqual({ xWins: 4, oWins: 0, draws: 1 });
      expect(store.busy()).toBe(false);
    });

    it('do nothing without a game', () => {
      store.undo();
      store.resetGame();

      http.expectNone(() => true);
    });
  });

  describe('resetScoreboard', () => {
    it('updates only the scoreboard and leaves the game untouched', () => {
      startWith(
        makeGame({
          id: 'g1',
          board: boardFrom('XO.......'),
          scoreboard: { xWins: 3, oWins: 2, draws: 1 },
        }),
      );
      const gameBefore = store.game();

      store.resetScoreboard();
      expect(store.busy()).toBe(true);

      const request = http.expectOne('/api/scoreboard/reset');
      expect(request.request.method).toBe('POST');
      request.flush(ZERO_SCOREBOARD);

      expect(store.scoreboard()).toEqual(ZERO_SCOREBOARD);
      expect(store.game()).toBe(gameBefore);
      expect(store.busy()).toBe(false);
    });

    it('keeps the scoreboard and reports the error when the reset fails', () => {
      startWith(makeGame({ scoreboard: { xWins: 3, oWins: 2, draws: 1 } }));

      store.resetScoreboard();
      http.expectOne('/api/scoreboard/reset').error(new ProgressEvent('error'));

      expect(store.scoreboard()).toEqual({ xWins: 3, oWins: 2, draws: 1 });
      expect(store.error()).toBe(NETWORK_ERROR_MESSAGE);
      expect(store.busy()).toBe(false);
    });
  });

  describe('error handling', () => {
    beforeEach(() => startWith(makeGame({ id: 'g1', board: boardFrom('X........') })));

    it('shows the server message on a 409 and re-fetches the game to resync', () => {
      const serverState = makeGame({
        id: 'g1',
        board: boardFrom('XO.......'),
        moves: [makeMove(1, 'X', 0), makeMove(2, 'O', 1)],
        scoreboard: { xWins: 5, oWins: 0, draws: 0 },
      });

      store.play(1);
      failWith(
        http.expectOne('/api/games/g1/moves'),
        409,
        'CELL_OCCUPIED',
        'That cell is already taken.',
      );

      expect(store.error()).toBe('That cell is already taken.');
      expect(store.busy()).toBe(true);

      const resync = http.expectOne('/api/games/g1');
      expect(resync.request.method).toBe('GET');
      resync.flush(serverState);

      expect(store.game()).toEqual(serverState);
      expect(store.scoreboard()).toEqual({ xWins: 5, oWins: 0, draws: 0 });
      expect(store.error()).toBe('That cell is already taken.');
      expect(store.busy()).toBe(false);
    });

    it('resyncs after a rejected undo as well', () => {
      store.undo();
      failWith(
        http.expectOne('/api/games/g1/undo'),
        409,
        'NOTHING_TO_UNDO',
        'There is nothing to undo.',
      );

      expect(store.error()).toBe('There is nothing to undo.');
      http.expectOne('/api/games/g1').flush(makeGame({ id: 'g1' }));
    });

    it('drops the game and announces it is gone when the resync finds no game', () => {
      const gone = vi.fn();
      store.gameGone$.subscribe(gone);

      store.play(1);
      failWith(http.expectOne('/api/games/g1/moves'), 404, 'GAME_NOT_FOUND', 'Game not found.');
      failWith(http.expectOne('/api/games/g1'), 404, 'GAME_NOT_FOUND', 'Game not found.');

      expect(store.game()).toBeNull();
      expect(gone).toHaveBeenCalledTimes(1);
      expect(store.busy()).toBe(false);
    });

    it('keeps the board and the original message when the resync itself fails', () => {
      const before = store.game();

      store.play(1);
      failWith(http.expectOne('/api/games/g1/moves'), 409, 'GAME_OVER', 'The game is over.');
      http.expectOne('/api/games/g1').error(new ProgressEvent('error'));

      expect(store.game()).toBe(before);
      expect(store.error()).toBe('The game is over.');
      expect(store.busy()).toBe(false);
    });

    it.each([
      [400, 'INVALID_REQUEST', 'The request is invalid.'],
      [500, 'SERVER_ERROR', 'Something broke on the server.'],
    ])('shows the message for a %i without re-fetching', (status, code, detail) => {
      const before = store.game();

      store.play(1);
      failWith(http.expectOne('/api/games/g1/moves'), status, code, detail);

      http.expectNone('/api/games/g1');
      expect(store.error()).toBe(detail);
      expect(store.game()).toBe(before);
      expect(store.busy()).toBe(false);
    });

    it('shows the network message when the server cannot be reached', () => {
      store.play(1);
      http.expectOne('/api/games/g1/moves').error(new ProgressEvent('error'));

      http.expectNone('/api/games/g1');
      expect(store.error()).toBe(NETWORK_ERROR_MESSAGE);
    });

    it('clears the error after the next successful action', () => {
      store.play(1);
      failWith(http.expectOne('/api/games/g1/moves'), 400, 'INVALID_REQUEST', 'Invalid.');
      expect(store.error()).toBe('Invalid.');

      store.play(2);
      http.expectOne('/api/games/g1/moves').flush(makeGame({ id: 'g1' }));

      expect(store.error()).toBeNull();
    });

    it('lets the user dismiss the error', () => {
      store.play(1);
      failWith(http.expectOne('/api/games/g1/moves'), 400, 'INVALID_REQUEST', 'Invalid.');

      store.dismissError();

      expect(store.error()).toBeNull();
    });
  });

  describe('derived state', () => {
    it('has no cells, text or winning set before a game exists', () => {
      expect(store.cells()).toEqual([]);
      expect(store.statusText()).toBe('');
      expect(store.winningSet().size).toBe(0);
      expect(store.isOver()).toBe(false);
      expect(store.canUndo()).toBe(false);
    });

    it.each([
      ['X', "Player X's turn"],
      ['O', "Player O's turn"],
    ] as const)('describes whose turn it is: %s', (player, text) => {
      startWith(makeGame({ currentPlayer: player }));

      expect(store.statusText()).toBe(text);
    });

    it.each([
      ['X', 'Player X wins!'],
      ['O', 'Player O wins!'],
    ] as const)('announces the winner: %s', (winner, text) => {
      startWith(makeGame({ status: 'Won', winner, currentPlayer: null, winningCells: [0, 1, 2] }));

      expect(store.statusText()).toBe(text);
      expect(store.isOver()).toBe(true);
    });

    it('announces a draw', () => {
      startWith(makeGame({ status: 'Draw', currentPlayer: null }));

      expect(store.statusText()).toBe("It's a draw!");
      expect(store.isOver()).toBe(true);
    });

    it('exposes the winning cells as a set', () => {
      startWith(
        makeGame({
          status: 'Won',
          winner: 'X',
          currentPlayer: null,
          board: boardFrom('XXXOO....'),
          winningCells: [0, 1, 2],
        }),
      );

      expect([...store.winningSet()]).toEqual([0, 1, 2]);
    });

    it('builds a cell per square with 1-based row and column', () => {
      startWith(makeGame({ board: boardFrom('X...O....') }));

      const cells = store.cells();

      expect(cells).toHaveLength(9);
      expect(cells[0]).toEqual({
        index: 0,
        value: 'X',
        row: 1,
        column: 1,
        isWinning: false,
        isDisabled: true,
      });
      expect(cells[5]).toEqual({
        index: 5,
        value: null,
        row: 2,
        column: 3,
        isWinning: false,
        isDisabled: false,
      });
      expect(cells[8]).toMatchObject({ row: 3, column: 3 });
    });

    it('locks occupied cells but leaves empty ones playable while the game is in progress', () => {
      startWith(makeGame({ board: boardFrom('X...O....') }));

      const disabled = store.cells().map((cell) => cell.isDisabled);

      expect(disabled).toEqual([true, false, false, false, true, false, false, false, false]);
    });

    it('locks every cell and flags the winning ones once the game is over', () => {
      startWith(
        makeGame({
          status: 'Won',
          winner: 'O',
          currentPlayer: null,
          board: boardFrom('XX.OOO.X.'),
          winningCells: [3, 4, 5],
        }),
      );

      const cells = store.cells();

      expect(cells.every((cell) => cell.isDisabled)).toBe(true);
      expect(cells.filter((cell) => cell.isWinning).map((cell) => cell.index)).toEqual([3, 4, 5]);
    });

    it('locks every cell while a request is in flight', () => {
      startWith(makeGame({ id: 'g1' }));

      store.play(0);
      expect(store.cells().every((cell) => cell.isDisabled)).toBe(true);

      http.expectOne('/api/games/g1/moves').flush(makeGame({ id: 'g1' }));
      expect(store.cells().some((cell) => !cell.isDisabled)).toBe(true);
    });

    it('locks every cell while a game is being created', () => {
      startWith(makeGame({ id: 'g1' }));

      store.startNew('VsComputer');

      expect(store.cells().every((cell) => cell.isDisabled)).toBe(true);
      http.expectOne('/api/games').flush(makeGame({ id: 'g2', mode: 'VsComputer' }));
    });

    it('allows undo only when the server says so and nothing is in flight', () => {
      startWith(makeGame({ id: 'g1', canUndo: true }));
      expect(store.canUndo()).toBe(true);

      store.play(0);
      expect(store.canUndo()).toBe(false);

      http.expectOne('/api/games/g1/moves').flush(makeGame({ id: 'g1', canUndo: false }));
      expect(store.canUndo()).toBe(false);
    });
  });
});
