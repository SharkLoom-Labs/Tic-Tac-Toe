import { ComponentFixture, TestBed } from '@angular/core/testing';

import { BoardCell } from '../../../../core/models/game.models';
import { boardFrom } from '../../../../testing/game-state.factory';
import { BoardComponent } from './board.component';

interface CellOptions {
  winning?: number[];
  /** Locks every cell, like a finished game or an in-flight request does. */
  locked?: boolean;
}

function cellsFrom(
  pattern: string,
  { winning = [], locked = false }: CellOptions = {},
): BoardCell[] {
  return boardFrom(pattern).map((value, index) => ({
    index,
    value,
    row: Math.floor(index / 3) + 1,
    column: (index % 3) + 1,
    isWinning: winning.includes(index),
    isDisabled: locked || value !== null,
  }));
}

describe('BoardComponent', () => {
  let fixture: ComponentFixture<BoardComponent>;
  let selected: number[];

  async function render(cells: BoardCell[]): Promise<void> {
    fixture.componentRef.setInput('cells', cells);
    await fixture.whenStable();
  }

  function buttons(): HTMLButtonElement[] {
    return [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')];
  }

  beforeEach(() => {
    fixture = TestBed.createComponent(BoardComponent);
    selected = [];
    fixture.componentInstance.cellSelected.subscribe((index) => selected.push(index));
  });

  it('renders nine cells inside a labelled group', async () => {
    await render(cellsFrom('.........'));

    const group = (fixture.nativeElement as HTMLElement).querySelector('[role="group"]');
    expect(group?.getAttribute('aria-label')).toBe('Tic Tac Toe board');
    expect(buttons()).toHaveLength(9);
    expect(group?.querySelectorAll('button')).toHaveLength(9);
  });

  it('shows X and O and describes each cell by row, column and content', async () => {
    await render(cellsFrom('XO.......'));

    const [first, second, third] = buttons();
    expect(first.textContent?.trim()).toBe('X');
    expect(first.getAttribute('aria-label')).toBe('Row 1, Column 1, X');
    expect(second.textContent?.trim()).toBe('O');
    expect(second.getAttribute('aria-label')).toBe('Row 1, Column 2, O');
    expect(third.textContent?.trim()).toBe('');
    expect(third.getAttribute('aria-label')).toBe('Row 1, Column 3, empty');
    expect(buttons()[8].getAttribute('aria-label')).toBe('Row 3, Column 3, empty');
  });

  it('styles X and O differently', async () => {
    await render(cellsFrom('XO.......'));

    const [x, o, empty] = buttons();
    expect(x.classList).toContain('x');
    expect(x.classList).not.toContain('o');
    expect(o.classList).toContain('o');
    expect(o.classList).not.toContain('x');
    expect(empty.classList).not.toContain('x');
    expect(empty.classList).not.toContain('o');
  });

  it('disables occupied cells and leaves empty ones enabled', async () => {
    await render(cellsFrom('X...O....'));

    expect(buttons().map((button) => button.disabled)).toEqual([
      true,
      false,
      false,
      false,
      true,
      false,
      false,
      false,
      false,
    ]);
  });

  it('disables every cell when they are all locked (game over or request in flight)', async () => {
    await render(cellsFrom('X...O....', { locked: true }));

    expect(buttons().every((button) => button.disabled)).toBe(true);
  });

  it('highlights the winning cells and announces them', async () => {
    await render(cellsFrom('XXXOO....', { winning: [0, 1, 2], locked: true }));

    const winning = buttons().filter((button) => button.classList.contains('winning'));
    expect(winning).toHaveLength(3);
    expect(winning.map((button) => button.getAttribute('aria-label'))).toEqual([
      'Row 1, Column 1, X, winning cell',
      'Row 1, Column 2, X, winning cell',
      'Row 1, Column 3, X, winning cell',
    ]);
    expect(buttons()[3].classList).not.toContain('winning');
    expect(buttons()[3].getAttribute('aria-label')).toBe('Row 2, Column 1, O');
  });

  it('emits the index of a clicked enabled cell', async () => {
    await render(cellsFrom('X........'));

    buttons()[4].click();
    buttons()[8].click();

    expect(selected).toEqual([4, 8]);
  });

  it('emits nothing for occupied cells', async () => {
    await render(cellsFrom('X...O....'));

    buttons()[0].click();
    buttons()[4].click();

    expect(selected).toEqual([]);
  });

  it('emits nothing when every cell is locked', async () => {
    await render(cellsFrom('.........', { locked: true }));

    buttons().forEach((button) => button.click());

    expect(selected).toEqual([]);
  });

  it('re-renders when the cells change', async () => {
    await render(cellsFrom('.........'));
    expect(buttons()[4].getAttribute('aria-label')).toBe('Row 2, Column 2, empty');

    await render(cellsFrom('....X....'));

    expect(buttons()[4].getAttribute('aria-label')).toBe('Row 2, Column 2, X');
    expect(buttons()[4].disabled).toBe(true);
  });
});
