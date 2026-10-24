import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { GAME_MODES, GameMode, MODE_LABELS } from '../../../../core/models/game.models';

@Component({
  selector: 'app-mode-selector',
  templateUrl: './mode-selector.component.html',
  styleUrl: './mode-selector.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ModeSelectorComponent {
  readonly mode = input.required<GameMode>();
  readonly disabled = input(false);
  readonly modeChange = output<GameMode>();

  protected readonly options = GAME_MODES.map((value) => ({ value, label: MODE_LABELS[value] }));

  protected select(event: Event, option: GameMode): void {
    // The parent owns the mode: the radio only flips once the new game exists, and stays put if
    // creating it fails. While disabled it stays focusable (aria-disabled) so arrow-key users
    // keep their place in the group.
    event.preventDefault();
    if (!this.disabled() && option !== this.mode()) {
      this.modeChange.emit(option);
    }
  }
}
