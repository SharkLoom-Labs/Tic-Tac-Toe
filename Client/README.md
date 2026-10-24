# Tic Tac Toe – Angular client

Angular 21 front end (standalone components, signals, zoneless, plain CSS) for the Tic Tac Toe API.
It only renders what the API returns: win/draw detection, turn order, validation, undo, the
computer's move and the scoreboard all live in the backend. Every action waits for the response
and replaces the state wholesale (no optimistic updates).

## Prerequisites

- Node.js 20.19+, 22.12+ or 24+ (developed with Node 24.14) and npm.
- To play: the API from `../Api` listening on `http://localhost:5080`. It is not needed to build or test.

## Run

```bash
npm install
npm start          # ng serve -> http://localhost:4200
```

`npm start` serves the app with `proxy.conf.json`, which forwards every `/api/*` request to
`http://localhost:5080`. The app always calls the relative URL `/api` (the `API_BASE_URL` injection
token), so the browser never makes cross-origin calls and no CORS setup is needed during
development. To use another API address, change `target` in `proxy.conf.json`.

## Test

```bash
npm test -- --no-watch   # single run (Vitest + jsdom), exits when done; `npm run test:ci` is the same
npm test                 # watch mode when run from an interactive terminal
```

## Build

```bash
npm run build            # production build in dist/tic-tac-toe-client
```

## Dependencies and licenses

Only what `ng new` installs: no UI kit, no state-management library, no extra runtime package (the
unused `@angular/forms` default was removed). Direct dependencies are MIT (Angular, Vitest, jsdom,
Prettier), Apache-2.0 (RxJS, TypeScript) or 0BSD (tslib). Across the whole installed tree, every package
is under a permissive license (MIT, ISC, Apache-2.0, BSD, BlueOak, 0BSD, MIT-0, CC0) except two
build-time data-only packages from the Angular toolchain (`caniuse-lite` CC-BY-4.0, `spdx-exceptions`
CC-BY-3.0); none of them is shipped in the app bundle.

`package.json` contains an `overrides` entry that pins `undici` to 7.30.1. `@angular/build` 21.2.28 and
`jsdom` (both dev-time only) pull in `undici` 7.29.1, which `npm audit` flags (denial-of-service and SRI
advisories fixed in 7.30.1). The override keeps `npm audit` at 0 vulnerabilities; remove it once
`@angular/build` ships the fixed version.

## Routes

- `/` and any unknown URL redirect to `/game/new`.
- `/game/new` creates a game in the last-used mode (`localStorage` key `ttt.preferredMode`, default
  Two Player) and replaces the URL with `/game/<id>`.
- `/game/<id>` resumes that game, so a browser refresh keeps playing it. An unknown id starts a new game.

## Folder structure

```
src/app/
├── app.component.*        shell: header + router outlet
├── app.config.ts          router + HttpClient (fetch) + problem-details interceptor
├── app.routes.ts          route table (game page is lazy loaded)
├── core/
│   ├── api/               API_BASE_URL token, GamesApiService, ScoreboardApiService
│   ├── http/              problemDetailsInterceptor (RFC 7807 -> ApiError)
│   └── models/            game.models.ts (API types, ApiError, view-model types)
├── features/game/
│   ├── game.store.ts      GameStore: signals + actions, the only place that talks to the API
│   ├── preferred-mode.service.ts
│   ├── game-page/         container component wired to the store
│   └── components/        presentational components: board, mode-selector, game-status,
│                          game-controls, scoreboard, move-history, error-banner
└── testing/               test-only helpers (game factory, HTTP verification)
```
