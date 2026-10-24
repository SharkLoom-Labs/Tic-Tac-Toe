import { Location } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { routes } from './app.routes';
import { makeGame } from './testing/game-state.factory';
import { verifyNoOutstandingRequests } from './testing/verify-http';

describe('app routes', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;
  let location: Location;

  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    });
    harness = await RouterTestingHarness.create();
    http = TestBed.inject(HttpTestingController);
    location = TestBed.inject(Location);
  });

  afterEach(() => {
    localStorage.clear();
    verifyNoOutstandingRequests(http);
  });

  it.each(['/', '/game', '/somewhere/else'])('redirects %s to /game/new', async (url) => {
    await harness.navigateByUrl(url);

    expect(location.path()).toBe('/game/new');
    http
      .expectOne('/api/games')
      .flush(makeGame({ id: 'created' }), { status: 201, statusText: 'Created' });
    harness.detectChanges();
    await harness.fixture.whenStable();
    expect(location.path()).toBe('/game/created');
  });

  it('serves the game page for /game/:id with the page title', async () => {
    await harness.navigateByUrl('/game/abc');

    http.expectOne('/api/games/abc').flush(makeGame({ id: 'abc' }));
    harness.detectChanges();
    await harness.fixture.whenStable();
    expect(location.path()).toBe('/game/abc');
    expect(document.title).toBe('Tic Tac Toe');
  });
});
