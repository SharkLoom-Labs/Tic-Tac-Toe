import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MoveEntry } from '../../../../core/models/game.models';
import { makeMove } from '../../../../testing/game-state.factory';
import { MoveHistoryComponent } from './move-history.component';

describe('MoveHistoryComponent', () => {
  let fixture: ComponentFixture<MoveHistoryComponent>;

  async function render(moves: MoveEntry[]): Promise<void> {
    fixture.componentRef.setInput('moves', moves);
    await fixture.whenStable();
  }

  function element(): HTMLElement {
    return fixture.nativeElement;
  }

  function rowTexts(): string[][] {
    return [...element().querySelectorAll('tbody tr')].map((row) =>
      [...row.querySelectorAll('td')].map((cell) => cell.textContent?.trim() ?? ''),
    );
  }

  beforeEach(() => {
    fixture = TestBed.createComponent(MoveHistoryComponent);
  });

  it('shows an empty state instead of a table when there are no moves', async () => {
    await render([]);

    expect(element().textContent).toContain('No moves yet.');
    expect(element().querySelector('table')).toBeNull();
  });

  it('shows Move, Player and Position column headers', async () => {
    await render([makeMove(1, 'X', 0)]);

    const headers = [...element().querySelectorAll('thead th')].map((th) => th.textContent?.trim());
    expect(headers).toEqual(['Move', 'Player', 'Position']);
    expect(element().textContent).not.toContain('No moves yet.');
  });

  it('lists each move as number, player and 1-based row and column', async () => {
    await render([makeMove(1, 'X', 0), makeMove(2, 'O', 4), makeMove(3, 'X', 5)]);

    expect(rowTexts()).toEqual([
      ['1', 'X', 'Row 1, Column 1'],
      ['2', 'O', 'Row 2, Column 2'],
      ['3', 'X', 'Row 2, Column 3'],
    ]);
  });

  it('grows downward so the newest move is last', async () => {
    await render([makeMove(1, 'X', 0)]);
    await render([makeMove(1, 'X', 0), makeMove(2, 'O', 8)]);

    expect(rowTexts().at(-1)).toEqual(['2', 'O', 'Row 3, Column 3']);
  });

  it('goes back to the empty state when the moves are cleared', async () => {
    await render([makeMove(1, 'X', 0)]);
    await render([]);

    expect(element().textContent).toContain('No moves yet.');
    expect(element().querySelector('table')).toBeNull();
  });

  it('scrolls the newest move into view when a move is added', async () => {
    await render([makeMove(1, 'X', 0)]);
    const scroller = element().querySelector<HTMLElement>('.scroller');
    if (!scroller) {
      throw new Error('The history is not rendered');
    }
    // jsdom has no layout, so give the scroller a size and record what the component scrolls to.
    let scrollTop = 0;
    Object.defineProperty(scroller, 'scrollHeight', { configurable: true, value: 480 });
    Object.defineProperty(scroller, 'scrollTop', {
      configurable: true,
      get: () => scrollTop,
      set: (value: number) => (scrollTop = value),
    });

    await render([makeMove(1, 'X', 0), makeMove(2, 'O', 1)]);

    expect(scrollTop).toBe(480);
  });
});
