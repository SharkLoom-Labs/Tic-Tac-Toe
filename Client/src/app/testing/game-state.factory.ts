import { Cell, GameState, MoveEntry, Player } from '../core/models/game.models';

/** Builds a board from nine characters: `X`, `O`, or `.` for an empty cell. */
export function boardFrom(pattern: string): Cell[] {
  return [...pattern].map((char) => (char === 'X' || char === 'O' ? char : null));
}

export function makeMove(moveNumber: number, player: Player, cellIndex: number): MoveEntry {
  return {
    moveNumber,
    player,
    cellIndex,
    row: Math.floor(cellIndex / 3) + 1,
    column: (cellIndex % 3) + 1,
  };
}

/** A fresh two-player game; override only what a test cares about. */
export function makeGame(overrides: Partial<GameState> = {}): GameState {
  return {
    id: 'game-1',
    mode: 'TwoPlayer',
    board: boardFrom('.........'),
    currentPlayer: 'X',
    status: 'InProgress',
    winner: null,
    winningCells: [],
    moves: [],
    canUndo: false,
    scoreboard: { xWins: 0, oWins: 0, draws: 0 },
    ...overrides,
  };
}
