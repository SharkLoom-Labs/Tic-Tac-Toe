import { ComponentFixture, TestBed } from '@angular/core/testing';

import { GameControlsComponent } from './game-controls.component';

describe('GameControlsComponent', () => {
  let fixture: ComponentFixture<GameControlsComponent>;
  let emitted: string[];

  async function render(inputs: { canUndo?: boolean; busy?: boolean } = {}): Promise<void> {
    fixture.componentRef.setInput('canUndo', inputs.canUndo ?? false);
    fixture.componentRef.setInput('busy', inputs.busy ?? false);
    await fixture.whenStable();
  }

  function button(label: string): HTMLButtonElement {
    const found = [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')].find(
      (candidate) => candidate.textContent?.trim() === label,
    );
    if (!found) {
      throw new Error(`No button labelled "${label}"`);
    }
    return found;
  }

  beforeEach(() => {
    fixture = TestBed.createComponent(GameControlsComponent);
    emitted = [];
    const component = fixture.componentInstance;
    component.undo.subscribe(() => emitted.push('undo'));
    component.resetGame.subscribe(() => emitted.push('resetGame'));
    component.resetScoreboard.subscribe(() => emitted.push('resetScoreboard'));
  });

  it('offers Undo Last Move, Reset Game and Reset Scoreboard', async () => {
    await render();

    const labels = [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')].map(
      (candidate) => candidate.textContent?.trim(),
    );
    expect(labels).toEqual(['Undo Last Move', 'Reset Game', 'Reset Scoreboard']);
  });

  it('disables Undo when the server says there is nothing to undo', async () => {
    await render({ canUndo: false });

    expect(button('Undo Last Move').disabled).toBe(true);
    expect(button('Reset Game').disabled).toBe(false);
    expect(button('Reset Scoreboard').disabled).toBe(false);
  });

  it('enables Undo when the server allows it', async () => {
    await render({ canUndo: true });

    expect(button('Undo Last Move').disabled).toBe(false);
  });

  it('disables every button while busy, even if undo is allowed', async () => {
    await render({ canUndo: true, busy: true });

    expect(button('Undo Last Move').disabled).toBe(true);
    expect(button('Reset Game').disabled).toBe(true);
    expect(button('Reset Scoreboard').disabled).toBe(true);
  });

  it('emits undo, resetGame and resetScoreboard from their buttons', async () => {
    await render({ canUndo: true });

    button('Undo Last Move').click();
    button('Reset Game').click();
    button('Reset Scoreboard').click();

    expect(emitted).toEqual(['undo', 'resetGame', 'resetScoreboard']);
  });

  it('emits nothing from disabled buttons', async () => {
    await render({ canUndo: true, busy: true });

    button('Undo Last Move').click();
    button('Reset Game').click();
    button('Reset Scoreboard').click();

    expect(emitted).toEqual([]);
  });
});
