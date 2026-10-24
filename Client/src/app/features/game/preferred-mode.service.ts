import { Injectable } from '@angular/core';

import { GAME_MODES, GameMode } from '../../core/models/game.models';

export const PREFERRED_MODE_KEY = 'ttt.preferredMode';

const DEFAULT_MODE: GameMode = 'TwoPlayer';

/** Remembers the last-used game mode across visits; storage failures never break the game. */
@Injectable({ providedIn: 'root' })
export class PreferredModeService {
  get(): GameMode {
    try {
      const stored = localStorage.getItem(PREFERRED_MODE_KEY);
      return GAME_MODES.find((mode) => mode === stored) ?? DEFAULT_MODE;
    } catch {
      return DEFAULT_MODE;
    }
  }

  set(mode: GameMode): void {
    try {
      localStorage.setItem(PREFERRED_MODE_KEY, mode);
    } catch {
      // Storage may be blocked or full; losing the preference is harmless.
    }
  }
}
