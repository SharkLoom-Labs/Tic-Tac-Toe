import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';

import { ApiError, ProblemDetails } from '../models/game.models';

const API_HINT = 'Make sure the API is running on http://localhost:5080.';

export const NETWORK_ERROR_MESSAGE = `Cannot reach the game server. ${API_HINT}`;

/** Turns every failed HTTP response into an `ApiError` whose message can be shown as-is. */
export const problemDetailsInterceptor: HttpInterceptorFn = (request, next) =>
  next(request).pipe(
    catchError((error: unknown) =>
      throwError(() => (error instanceof HttpErrorResponse ? toApiError(error) : error)),
    ),
  );

function toApiError(response: HttpErrorResponse): ApiError {
  if (response.status === 0) {
    return new ApiError(0, NETWORK_ERROR_MESSAGE);
  }
  const problem = toProblemDetails(response.error);
  const message =
    readText(problem.detail) ?? readText(problem.title) ?? fallbackMessage(response.status);
  return new ApiError(response.status, message, readText(problem.code));
}

function toProblemDetails(body: unknown): ProblemDetails {
  return typeof body === 'object' && body !== null ? (body as ProblemDetails) : {};
}

function readText(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== '' ? value : undefined;
}

// Without a problem body a 5xx usually comes from a proxy whose upstream (the API) is down.
function fallbackMessage(status: number): string {
  return status >= 500
    ? `The game server returned an unexpected error (HTTP ${status}). ${API_HINT}`
    : `The request failed (HTTP ${status}).`;
}
