import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { Scoreboard } from '../../../../core/models/game.models';

@Component({
  selector: 'app-scoreboard',
  templateUrl: './scoreboard.component.html',
  styleUrl: './scoreboard.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScoreboardComponent {
  readonly scoreboard = input<Scoreboard | null>(null);

  protected readonly tiles = computed(() => {
    const scoreboard = this.scoreboard();
    return [
      { kind: 'x', label: 'X wins', value: scoreboard?.xWins ?? 0 },
      { kind: 'o', label: 'O wins', value: scoreboard?.oWins ?? 0 },
      { kind: 'draws', label: 'Draws', value: scoreboard?.draws ?? 0 },
    ];
  });
}
