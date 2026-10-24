import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { Scoreboard } from '../models/game.models';
import { verifyNoOutstandingRequests } from '../../testing/verify-http';
import { API_BASE_URL } from './api-base-url.token';
import { ScoreboardApiService } from './scoreboard-api.service';

describe('ScoreboardApiService', () => {
  let api: ScoreboardApiService;
  let http: HttpTestingController;

  function setUp(baseUrl?: string): void {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        ...(baseUrl ? [{ provide: API_BASE_URL, useValue: baseUrl }] : []),
      ],
    });
    api = TestBed.inject(ScoreboardApiService);
    http = TestBed.inject(HttpTestingController);
  }

  afterEach(() => verifyNoOutstandingRequests(http));

  it('get() GETs /api/scoreboard', () => {
    setUp();
    const scoreboard: Scoreboard = { xWins: 2, oWins: 1, draws: 3 };
    let result: Scoreboard | undefined;

    api.get().subscribe((value) => (result = value));

    const request = http.expectOne('/api/scoreboard');
    expect(request.request.method).toBe('GET');
    request.flush(scoreboard);
    expect(result).toEqual(scoreboard);
  });

  it('reset() POSTs to /api/scoreboard/reset without a body', () => {
    setUp();
    const zeros: Scoreboard = { xWins: 0, oWins: 0, draws: 0 };
    let result: Scoreboard | undefined;

    api.reset().subscribe((value) => (result = value));

    const request = http.expectOne('/api/scoreboard/reset');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toBeNull();
    request.flush(zeros);
    expect(result).toEqual(zeros);
  });

  it('builds its URLs from the API_BASE_URL token', () => {
    setUp('http://api.example.test/v1');

    api.get().subscribe();

    http.expectOne('http://api.example.test/v1/scoreboard').flush({ xWins: 0, oWins: 0, draws: 0 });
  });
});
