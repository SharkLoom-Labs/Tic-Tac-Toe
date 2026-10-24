import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ErrorBannerComponent } from './error-banner.component';

describe('ErrorBannerComponent', () => {
  let fixture: ComponentFixture<ErrorBannerComponent>;
  let emitted: string[];

  async function render(message: string, retryable?: boolean): Promise<void> {
    fixture.componentRef.setInput('message', message);
    if (retryable !== undefined) {
      fixture.componentRef.setInput('retryable', retryable);
    }
    await fixture.whenStable();
  }

  function button(label: string): HTMLButtonElement | undefined {
    return [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')].find(
      (candidate) => candidate.textContent?.trim() === label,
    );
  }

  beforeEach(() => {
    fixture = TestBed.createComponent(ErrorBannerComponent);
    emitted = [];
    fixture.componentInstance.dismiss.subscribe(() => emitted.push('dismiss'));
    fixture.componentInstance.retry.subscribe(() => emitted.push('retry'));
  });

  it('announces the message as an alert', async () => {
    await render('That cell is already taken.');

    const alert = (fixture.nativeElement as HTMLElement).querySelector('[role="alert"]');
    expect(alert?.textContent).toContain('That cell is already taken.');
  });

  it('emits dismiss from the Dismiss button', async () => {
    await render('Something failed.');

    button('Dismiss')?.click();

    expect(emitted).toEqual(['dismiss']);
  });

  it('has no Retry button unless the error is retryable', async () => {
    await render('Something failed.');

    expect(button('Retry')).toBeUndefined();
    expect(button('Dismiss')).toBeDefined();
  });

  it('shows a Retry button that emits retry when the error is retryable', async () => {
    await render('Cannot reach the game server.', true);

    button('Retry')?.click();

    expect(emitted).toEqual(['retry']);
  });
});
