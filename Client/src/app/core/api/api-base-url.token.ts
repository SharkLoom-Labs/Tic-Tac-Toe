import { InjectionToken } from '@angular/core';

/** Root of the REST API; relative so the dev-server proxy (or a reverse proxy) can forward it. */
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  factory: () => '/api',
});
