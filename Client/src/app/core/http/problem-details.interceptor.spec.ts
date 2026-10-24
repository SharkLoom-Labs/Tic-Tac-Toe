import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { ApiError } from '../models/game.models';
import { verifyNoOutstandingRequests } from '../../testing/verify-http';
import { NETWORK_ERROR_MESSAGE, problemDetailsInterceptor } from './problem-details.interceptor';

describe('problemDetailsInterceptor', () => {
  let client: HttpClient;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([problemDetailsInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    client = TestBed.inject(HttpClient);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => verifyNoOutstandingRequests(http));

  /** Issues a request that fails with the given response and returns the error it surfaces. */
  function failWith(body: object | string | null, status: number, statusText = 'Error'): ApiError {
    let caught: unknown;
    client.get('/api/anything').subscribe({ error: (error: unknown) => (caught = error) });

    http.expectOne('/api/anything').flush(body, { status, statusText });

    expect(caught).toBeInstanceOf(ApiError);
    return caught as ApiError;
  }

  it('passes successful responses through untouched', () => {
    let result: unknown;
    client.get('/api/anything').subscribe((value) => (result = value));

    http.expectOne('/api/anything').flush({ ok: true });

    expect(result).toEqual({ ok: true });
  });

  it('maps a problem+json body to an ApiError carrying detail, code and status', () => {
    const error = failWith(
      {
        type: 'https://example.test/problems/cell-occupied',
        title: 'Conflict',
        status: 409,
        detail: 'That cell is already taken.',
        code: 'CELL_OCCUPIED',
      },
      409,
      'Conflict',
    );

    expect(error.message).toBe('That cell is already taken.');
    expect(error.code).toBe('CELL_OCCUPIED');
    expect(error.status).toBe(409);
  });

  it('falls back to the title when there is no detail', () => {
    const error = failWith({ title: 'Game not found', status: 404, code: 'GAME_NOT_FOUND' }, 404);

    expect(error.message).toBe('Game not found');
    expect(error.code).toBe('GAME_NOT_FOUND');
    expect(error.status).toBe(404);
  });

  it('ignores blank or non-text detail and title values', () => {
    const error = failWith({ detail: '  ', title: 42 }, 400);

    expect(error.message).toBe('The request failed (HTTP 400).');
    expect(error.code).toBeUndefined();
  });

  it('uses a generic message for a client error without a body', () => {
    const error = failWith(null, 418, "I'm a teapot");

    expect(error.message).toBe('The request failed (HTTP 418).');
    expect(error.status).toBe(418);
  });

  it('uses a generic message for a non-JSON body', () => {
    const error = failWith('<html>Bad gateway</html>', 400);

    expect(error.message).toBe('The request failed (HTTP 400).');
  });

  it('points at the API for a server error without a problem body', () => {
    const error = failWith(null, 500, 'Internal Server Error');

    expect(error.message).toContain('HTTP 500');
    expect(error.message).toContain('http://localhost:5080');
    expect(error.status).toBe(500);
  });

  it('reports an unreachable server for status 0', () => {
    let caught: unknown;
    client.get('/api/anything').subscribe({ error: (error: unknown) => (caught = error) });

    http.expectOne('/api/anything').error(new ProgressEvent('error'));

    expect(caught).toBeInstanceOf(ApiError);
    const error = caught as ApiError;
    expect(error.status).toBe(0);
    expect(error.code).toBeUndefined();
    expect(error.message).toBe(
      'Cannot reach the game server. Make sure the API is running on http://localhost:5080.',
    );
    expect(error.message).toBe(NETWORK_ERROR_MESSAGE);
  });
});
