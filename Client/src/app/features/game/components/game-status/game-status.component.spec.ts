import { ComponentFixture, TestBed } from '@angular/core/testing';

import { GameMode, GameStatus } from '../../../../core/models/game.models';
import { GameStatusComponent } from './game-status.component';

describe('GameStatusComponent', () => {
  let fixture: ComponentFixture<GameStatusComponent>;

  async function render(
    text: string,
    mode: GameMode = 'TwoPlayer',
    status: GameStatus = 'InProgress',
  ): Promise<HTMLElement> {
    fixture.componentRef.setInput('text', text);
    fixture.componentRef.setInput('mode', mode);
    fixture.componentRef.setInput('status', status);
    await fixture.whenStable();
    return fixture.nativeElement;
  }

  beforeEach(() => {
    fixture = TestBed.createComponent(GameStatusComponent);
  });

  it.each([
    ["Player X's turn", 'InProgress'],
    ["Player O's turn", 'InProgress'],
    ['Player X wins!', 'Won'],
    ['Player O wins!', 'Won'],
    ["It's a draw!", 'Draw'],
  ] as const)('shows "%s" as the status line', async (text, status) => {
    const element = await render(text, 'TwoPlayer', status);

    expect(element.querySelector('[role="status"]')?.textContent?.trim()).toBe(text);
  });

  it('is a polite live region so turn changes are announced', async () => {
    const element = await render("Player X's turn");

    expect(element.querySelector('[role="status"]')?.getAttribute('aria-live')).toBe('polite');
  });

  it('shows the mode label for two-player games', async () => {
    const element = await render("Player X's turn", 'TwoPlayer');

    expect(element.textContent).toContain('Mode: Two Player');
  });

  it('shows the mode label for games against the computer', async () => {
    const element = await render("Player X's turn", 'VsComputer');

    expect(element.textContent).toContain('Mode: Play Against Computer');
  });

  it('marks a win and a draw so they can be styled differently', async () => {
    let element = await render("Player X's turn", 'TwoPlayer', 'InProgress');
    expect(element.querySelector('.won, .draw')).toBeNull();

    element = await render('Player X wins!', 'TwoPlayer', 'Won');
    expect(element.querySelector('.won')).not.toBeNull();

    element = await render("It's a draw!", 'TwoPlayer', 'Draw');
    expect(element.querySelector('.draw')).not.toBeNull();
    expect(element.querySelector('.won')).toBeNull();
  });
});
