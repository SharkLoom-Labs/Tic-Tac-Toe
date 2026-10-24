import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  input,
  viewChild,
} from '@angular/core';

import { MoveEntry } from '../../../../core/models/game.models';

@Component({
  selector: 'app-move-history',
  templateUrl: './move-history.component.html',
  styleUrl: './move-history.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MoveHistoryComponent {
  readonly moves = input.required<readonly MoveEntry[]>();

  private readonly scroller = viewChild<ElementRef<HTMLElement>>('scroller');

  constructor() {
    // History grows downward, so keep the newest move in view once the new row is rendered.
    afterRenderEffect({
      mixedReadWrite: () => {
        this.moves();
        const scroller = this.scroller()?.nativeElement;
        if (scroller) {
          scroller.scrollTop = scroller.scrollHeight;
        }
      },
    });
  }
}
