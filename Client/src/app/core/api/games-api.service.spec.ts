import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { GameState } from '../models/game.models';
import { makeGame } from '../../testing/game-state.factory';
import { verifyNoOutstandingRequests } from '../../testing/verify-http';
import { API_BASE_URL } from './api-base-url.token';
import { GamesApiService } from './games-api.service';

describe('GamesApiService', () => {
  let api: GamesApiService;
  let http: HttpTestingController;

  function setUp(baseUrl?: string): void {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        ...(baseUrl ? [{ provide: API_BASE_URL, useValue: baseUrl }] : []),
      ],
    });
    api = TestBed.inject(GamesApiService);
    http = TestBed.inject(HttpTestingController);
  }

  afterEach(() => verifyNoOutstandingRequests(http));

  describe('with the default base URL', () => {
    beforeEach(() => setUp());

    it('create() POSTs the mode to /api/games', () => {
      const game = makeGame({ mode: 'VsComputer' });
      let result: GameState | undefined;

      api.create('VsComputer').subscribe((value) => (result = value));

      const request = http.expectOne('/api/games');
      expect(request.request.method).toBe('POST');
      expect(request.request.body).toEqual({ mode: 'VsComputer' });
      request.flush(game, { status: 201, statusText: 'Created' });
      expect(result).toEqual(game);
    });

    it('get() GETs /api/games/{id}', () => {
      const game = makeGame({ id: 'abc' });
      let result: GameState | undefined;

      api.get('abc').subscribe((value) => (result = value));

      const request = http.expectOne('/api/games/abc');
      expect(request.request.method).toBe('GET');
      request.flush(game);
      expect(result).toEqual(game);
    });

    it('get() encodes the id so it cannot change the request path', () => {
      api.get('../scoreboard?x=1').subscribe();

      const request = http.expectOne((req) => req.url.startsWith('/api/games/'));
      expect(request.request.url).toBe('/api/games/..%2Fscoreboard%3Fx%3D1');
      request.flush(makeGame());
    });

    it('move() POSTs the player and cell index to /api/games/{id}/moves', () => {
      const game = makeGame({ id: 'abc' });
      let result: GameState | undefined;

      api.move('abc', 'O', 4).subscribe((value) => (result = value));

      const request = http.expectOne('/api/games/abc/moves');
      expect(request.request.method).toBe('POST');
      expect(request.request.body).toEqual({ player: 'O', cellIndex: 4 });
      request.flush(game);
      expect(result).toEqual(game);
    });

    it('undo() POSTs to /api/games/{id}/undo without a body', () => {
      api.undo('abc').subscribe();

      const request = http.expectOne('/api/games/abc/undo');
      expect(request.request.method).toBe('POST');
      expect(request.request.body).toBeNull();
      request.flush(makeGame());
    });

    it('reset() POSTs to /api/games/{id}/reset without a body', () => {
      api.reset('abc').subscribe();

      const request = http.expectOne('/api/games/abc/reset');
      expect(request.request.method).toBe('POST');
      expect(request.request.body).toBeNull();
      request.flush(makeGame());
    });
  });

  it('builds every URL from the API_BASE_URL token', () => {
    setUp('http://api.example.test/v1');

    api.create('TwoPlayer').subscribe();
    api.get('abc').subscribe();

    http.expectOne('http://api.example.test/v1/games').flush(makeGame());
    http.expectOne('http://api.example.test/v1/games/abc').flush(makeGame());
  });
});
