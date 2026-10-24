import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { distinctUntilChanged, map } from 'rxjs';

import { BoardComponent } from '../components/board/board.component';
import { ErrorBannerComponent } from '../components/error-banner/error-banner.component';
import { GameControlsComponent } from '../components/game-controls/game-controls.component';
import { GameStatusComponent } from '../components/game-status/game-status.component';
import { ModeSelectorComponent } from '../components/mode-selector/mode-selector.component';
import { MoveHistoryComponent } from '../components/move-history/move-history.component';
import { ScoreboardComponent } from '../components/scoreboard/scoreboard.component';
import { GameStore } from '../game.store';

/** `game/new` creates a game; any other id resumes that game. */
const NEW_GAME_ID = 'new';

@Component({
  selector: 'app-game-page',
  imports: [
    BoardComponent,
    ErrorBannerComponent,
    GameControlsComponent,
    GameStatusComponent,
    ModeSelectorComponent,
    MoveHistoryComponent,
    ScoreboardComponent,
  ],
  templateUrl: './game-page.component.html',
  styleUrl: './game-page.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GamePageComponent {
  protected readonly store = inject(GameStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  // Deliberately not a signal: the effect below must react to game changes only, never to
  // navigation, otherwise it would fight the load that a navigation triggers.
  private routeId = NEW_GAME_ID;

  constructor() {
    // The store cancels a stale load when a newer one starts, so only actual id changes matter.
    this.route.paramMap
      .pipe(
        map((params) => params.get('id') ?? NEW_GAME_ID),
        distinctUntilChanged(),
        takeUntilDestroyed(),
      )
      .subscribe((id) => {
        this.routeId = id;
        this.load();
      });

    this.store.gameGone$.pipe(takeUntilDestroyed()).subscribe(() => this.navigateTo(NEW_GAME_ID));

    // Keep the address bar on the game being shown (a new game gets a new id).
    effect(() => {
      const game = this.store.game();
      if (game && game.id !== this.routeId) {
        this.navigateTo(game.id);
      }
    });
  }

  protected retry(): void {
    this.load();
  }

  private load(): void {
    if (this.routeId === NEW_GAME_ID) {
      this.store.startNew();
    } else {
      this.store.open(this.routeId);
    }
  }

  private navigateTo(id: string): void {
    void this.router.navigate(['game', id], { replaceUrl: true });
  }
}
