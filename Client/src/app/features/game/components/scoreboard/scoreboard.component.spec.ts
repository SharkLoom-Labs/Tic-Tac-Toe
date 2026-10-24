import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Scoreboard } from '../../../../core/models/game.models';
import { ScoreboardComponent } from './scoreboard.component';

describe('ScoreboardComponent', () => {
  let fixture: ComponentFixture<ScoreboardComponent>;

  async function render(scoreboard: Scoreboard | null): Promise<void> {
    fixture.componentRef.setInput('scoreboard', scoreboard);
    await fixture.whenStable();
  }

  function tiles(): { label: string; value: string }[] {
    return [...(fixture.nativeElement as HTMLElement).querySelectorAll('.tile')].map((tile) => ({
      label: tile.querySelector('dt')?.textContent?.trim() ?? '',
      value: tile.querySelector('dd')?.textContent?.trim() ?? '',
    }));
  }

  beforeEach(() => {
    fixture = TestBed.createComponent(ScoreboardComponent);
  });

  it('shows three tiles labelled X wins, O wins and Draws with their numbers', async () => {
    await render({ xWins: 4, oWins: 2, draws: 7 });

    expect(tiles()).toEqual([
      { label: 'X wins', value: '4' },
      { label: 'O wins', value: '2' },
      { label: 'Draws', value: '7' },
    ]);
  });

  it('shows zeros until a scoreboard is available', async () => {
    await render(null);

    expect(tiles()).toEqual([
      { label: 'X wins', value: '0' },
      { label: 'O wins', value: '0' },
      { label: 'Draws', value: '0' },
    ]);
  });

  it('updates when the scoreboard changes', async () => {
    await render({ xWins: 1, oWins: 0, draws: 0 });
    await render({ xWins: 1, oWins: 1, draws: 0 });

    expect(tiles().map((tile) => tile.value)).toEqual(['1', '1', '0']);
  });

  it('has a Scoreboard heading that names the section', async () => {
    await render({ xWins: 0, oWins: 0, draws: 0 });

    const element: HTMLElement = fixture.nativeElement;
    const section = element.querySelector('section');
    const heading = element.querySelector('h2');
    expect(heading?.textContent).toBe('Scoreboard');
    expect(section?.getAttribute('aria-labelledby')).toBe(heading?.id);
  });
});
