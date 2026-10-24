export type Player = 'X' | 'O';
export type GameMode = 'TwoPlayer' | 'VsComputer';
export type GameStatus = 'InProgress' | 'Won' | 'Draw';
export type Cell = Player | null;

export interface MoveEntry {
  moveNumber: number;
  player: Player;
  cellIndex: number;
  row: number;
  column: number;
}

export interface Scoreboard {
  xWins: number;
  oWins: number;
  draws: number;
}

export interface GameState {
  id: string;
  mode: GameMode;
  board: Cell[];
  currentPlayer: Player | null;
  status: GameStatus;
  winner: Player | null;
  winningCells: number[];
  moves: MoveEntry[];
  canUndo: boolean;
  scoreboard: Scoreboard;
}

/** RFC 7807 body returned by the API for every failed request. */
export interface ProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  code?: string;
}

/** Failure produced by the problem-details interceptor; `message` is safe to show to the user. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** One board square as rendered by the board component. */
export interface BoardCell {
  index: number;
  value: Cell;
  row: number;
  column: number;
  isWinning: boolean;
  isDisabled: boolean;
}

export const GAME_MODES: readonly GameMode[] = ['TwoPlayer', 'VsComputer'];

export const MODE_LABELS: Readonly<Record<GameMode, string>> = {
  TwoPlayer: 'Two Player',
  VsComputer: 'Play Against Computer',
};
