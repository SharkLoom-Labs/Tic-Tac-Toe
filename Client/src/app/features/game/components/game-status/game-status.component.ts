import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { GameMode, GameStatus, MODE_LABELS } from '../../../../core/models/game.models';

@Component({
  selector: 'app-game-status',
  templateUrl: './game-status.component.html',
  styleUrl: './game-status.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GameStatusComponent {
  readonly text = input.required<string>();
  readonly status = input<GameStatus>('InProgress');
  readonly mode = input.required<GameMode>();

  protected readonly modeLabel = computed(() => MODE_LABELS[this.mode()]);
}
