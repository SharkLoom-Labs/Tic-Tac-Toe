import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import { BoardCell } from '../../../../core/models/game.models';

@Component({
  selector: 'app-board',
  templateUrl: './board.component.html',
  styleUrl: './board.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BoardComponent {
  readonly cells = input.required<readonly BoardCell[]>();
  readonly cellSelected = output<number>();

  protected readonly squares = computed(() =>
    this.cells().map((cell) => ({ ...cell, label: describeCell(cell) })),
  );
}

function describeCell(cell: BoardCell): string {
  const description = `Row ${cell.row}, Column ${cell.column}, ${cell.value ?? 'empty'}`;
  return cell.isWinning ? `${description}, winning cell` : description;
}
