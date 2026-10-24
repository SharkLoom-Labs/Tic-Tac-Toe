import { ComponentFixture, TestBed } from '@angular/core/testing';

import { GameMode } from '../../../../core/models/game.models';
import { ModeSelectorComponent } from './mode-selector.component';

describe('ModeSelectorComponent', () => {
  let fixture: ComponentFixture<ModeSelectorComponent>;
  let changes: GameMode[];

  async function render(mode: GameMode, disabled = false): Promise<void> {
    fixture.componentRef.setInput('mode', mode);
    fixture.componentRef.setInput('disabled', disabled);
    await fixture.whenStable();
  }

  function element(): HTMLElement {
    return fixture.nativeElement;
  }

  function radio(value: GameMode): HTMLInputElement {
    const found = element().querySelector<HTMLInputElement>(
      `input[type="radio"][value="${value}"]`,
    );
    if (!found) {
      throw new Error(`No radio for ${value}`);
    }
    return found;
  }

  beforeEach(() => {
    fixture = TestBed.createComponent(ModeSelectorComponent);
    changes = [];
    fixture.componentInstance.modeChange.subscribe((mode) => changes.push(mode));
  });

  it('is a radio group with a Two Player and a Play Against Computer option', async () => {
    await render('TwoPlayer');

    const group = element().querySelector('[role="radiogroup"]');
    const labels = [...(group?.querySelectorAll('label') ?? [])].map((label) =>
      label.textContent?.trim(),
    );
    expect(group?.getAttribute('aria-label')).toBe('Game mode');
    expect(labels).toEqual(['Two Player', 'Play Against Computer']);
    expect(group?.querySelectorAll('input[type="radio"]')).toHaveLength(2);
  });

  it('checks the option that matches the current mode', async () => {
    await render('TwoPlayer');
    expect(radio('TwoPlayer').checked).toBe(true);
    expect(radio('VsComputer').checked).toBe(false);

    await render('VsComputer');
    expect(radio('TwoPlayer').checked).toBe(false);
    expect(radio('VsComputer').checked).toBe(true);
  });

  it('explains who plays what only against the computer', async () => {
    await render('TwoPlayer');
    expect(element().textContent).not.toContain('You are X, the computer is O.');

    await render('VsComputer');
    expect(element().textContent).toContain('You are X, the computer is O.');
  });

  it('emits modeChange when the other mode is chosen', async () => {
    await render('TwoPlayer');

    radio('VsComputer').click();

    expect(changes).toEqual(['VsComputer']);
  });

  it('emits modeChange when the other label is clicked', async () => {
    await render('VsComputer');

    const label = [...element().querySelectorAll('label')].find((candidate) =>
      candidate.textContent?.includes('Two Player'),
    );
    label?.click();

    expect(changes).toEqual(['TwoPlayer']);
  });

  it('does not emit when the current mode is chosen again', async () => {
    await render('TwoPlayer');

    radio('TwoPlayer').click();

    expect(changes).toEqual([]);
  });

  it('leaves the selection to the parent: it only moves once the mode input changes', async () => {
    await render('TwoPlayer');

    radio('VsComputer').click();
    await fixture.whenStable();
    // Browsers also re-check the previously selected radio when a click is cancelled; jsdom does not.
    expect(radio('VsComputer').checked).toBe(false);

    await render('VsComputer');
    expect(radio('TwoPlayer').checked).toBe(false);
    expect(radio('VsComputer').checked).toBe(true);
  });

  it('marks both options aria-disabled and emits nothing while disabled', async () => {
    await render('TwoPlayer', true);

    expect(radio('TwoPlayer').getAttribute('aria-disabled')).toBe('true');
    expect(radio('VsComputer').getAttribute('aria-disabled')).toBe('true');
    radio('VsComputer').click();
    expect(changes).toEqual([]);
    expect(radio('VsComputer').checked).toBe(false);
  });

  it('keeps the options focusable while disabled so keyboard users do not lose their place', async () => {
    await render('TwoPlayer', true);

    radio('TwoPlayer').focus();

    expect(radio('TwoPlayer').disabled).toBe(false);
    expect(document.activeElement).toBe(radio('TwoPlayer'));
  });

  it('is not aria-disabled while enabled', async () => {
    await render('TwoPlayer', false);

    expect(radio('TwoPlayer').hasAttribute('aria-disabled')).toBe(false);
    expect(radio('VsComputer').hasAttribute('aria-disabled')).toBe(false);
  });
});
