import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
  selector: 'app-game-controls',
  templateUrl: './game-controls.component.html',
  styleUrl: './game-controls.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GameControlsComponent {
  readonly canUndo = input(false);
  readonly busy = input(false);

  readonly undo = output<void>();
  readonly resetGame = output<void>();
  readonly resetScoreboard = output<void>();
}
