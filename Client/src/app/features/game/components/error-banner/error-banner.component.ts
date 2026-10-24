import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
  selector: 'app-error-banner',
  templateUrl: './error-banner.component.html',
  styleUrl: './error-banner.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ErrorBannerComponent {
  readonly message = input.required<string>();
  /** Offer a Retry button, e.g. when the initial load failed. */
  readonly retryable = input(false);

  readonly dismiss = output<void>();
  readonly retry = output<void>();
}
