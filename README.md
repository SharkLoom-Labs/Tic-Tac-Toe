# Tic Tac Toe

A browser-based Tic Tac Toe game with an **Angular** frontend and an **ASP.NET Core** backend, talking over a REST API. The backend owns the game session, move history, game status and scoreboard; the frontend only renders what the API returns.

```
Tic-Tac-Toe/
├── README.md                         Project guide, setup, API contract and design notes
├── Api/                              ASP.NET Core backend (.NET 10)
│   ├── TicTacToe.sln                 Solution containing API and tests
│   ├── global.json                   .NET SDK selection
│   ├── Directory.Build.props         Shared build settings
│   ├── dotnet-tools.json             Local tools, including dotnet-ef
│   ├── http/
│   │   └── tictactoe.http             Runnable API request examples
│   ├── src/TicTacToe.Api/
│   │   ├── Program.cs                Service registration and app startup
│   │   ├── appsettings*.json         API and environment configuration
│   │   ├── Contracts/                Request/response DTOs and response mapping
│   │   ├── Controllers/              Games and scoreboard REST endpoints
│   │   ├── Domain/                   Board, game rules, moves and computer strategy
│   │   ├── Infrastructure/           API exception and problem-details handling
│   │   ├── Persistence/
│   │   │   ├── Configurations/       EF Core entity mappings and constraints
│   │   │   └── Migrations/           SQLite schema migrations
│   │   ├── Services/                 Game and scoreboard application services
│   │   └── App_Data/                 Local SQLite database
│   └── tests/TicTacToe.Api.Tests/
│       ├── Api/                      HTTP integration and contract tests
│       └── Domain/                   Game-rule and computer-player unit tests
└── Client/                           Angular 21 frontend (see Client/README.md)
    ├── package.json                  Frontend dependencies and scripts
    ├── angular.json                  Angular CLI configuration
    ├── proxy.conf.json               Development proxy to the API
    ├── public/                       Static public assets
    └── src/
        ├── main.ts                   Browser application entry point
        ├── styles.css                Global styles
        └── app/
            ├── app.component.*       Root component and its tests
            ├── app.config.ts         Router and HTTP providers
            ├── app.routes.ts         Game route configuration
            ├── core/
            │   ├── api/              Games and scoreboard HTTP clients
            │   ├── http/             Problem-details error interceptor
            │   └── models/           Shared game and API types
            ├── features/game/
            │   ├── game.store.ts     Reactive game state and API orchestration
            │   ├── game-page/        Page component coordinating route and store
            │   └── components/       Board, controls, status, history and scoreboard UI
            └── testing/              Shared test data and HTTP test helpers
```

**Quick start** (two terminals, from the repository root):

```bash
dotnet run --project Api/src/TicTacToe.Api      # API on http://localhost:5080
cd Client && npm install && npm start          # app on http://localhost:4200
```

Then open <http://localhost:4200>.

---

## 1. Project overview

- Play Tic Tac Toe against another person (**Two Player Mode**) or against the computer (**Play Against Computer**: you are X, the computer is O).
- Every action (move, undo, reset, scoreboard reset) is a REST call. The backend validates it, updates the state and returns the complete new game state, which the UI renders as-is.
- The scoreboard is kept by the backend, so it survives page refreshes and API restarts (SQLite).

## 2. Tech stack

| Area | Technology |
|---|---|
| Backend | .NET 10 (LTS), ASP.NET Core controllers, Entity Framework Core 10 + SQLite, `Microsoft.AspNetCore.OpenApi` |
| Frontend | Angular 21 (standalone components, signals, zoneless), TypeScript 5.9, RxJS 7, plain CSS |
| API style | REST, JSON, RFC 7807 problem details for errors |
| Storage | SQLite file created and migrated automatically at startup |
| Tests | xUnit + `WebApplicationFactory` (backend), Vitest + jsdom (frontend) |
| Source control | Git / GitHub |

**Open-source compliance.** Only official, publicly documented packages from nuget.org and npmjs.com are used, all under permissive licenses, preferring the native framework features. No UI kit, no mapping or mediator library, no third-party assertion or mocking library.

| Package set | Licenses (verified from the installed packages) |
|---|---|
| NuGet: `Microsoft.EntityFrameworkCore.Sqlite` / `.Design`, `Microsoft.AspNetCore.OpenApi`, `Microsoft.AspNetCore.Mvc.Testing`, `Microsoft.NET.Test.Sdk`, `coverlet.collector`, `dotnet-ef` | MIT |
| NuGet: `xunit`, `xunit.runner.visualstudio` | Apache-2.0 |
| npm direct: Angular packages, Vitest, jsdom, Prettier, `@angular/cli`, `@angular/build` | MIT |
| npm direct: `rxjs`, `typescript` | Apache-2.0 |
| npm direct: `tslib` | 0BSD |

The full npm tree (about 470 packages) is permissive (MIT, ISC, Apache-2.0, BSD, BlueOak, 0BSD, MIT-0, CC0) apart from two build-time, data-only packages of the Angular toolchain (`caniuse-lite` CC-BY-4.0, `spdx-exceptions` CC-BY-3.0) that are not shipped in the app. SQLite itself is public domain. Details: [Client/README.md](Client/README.md#dependencies-and-licenses).

## 3. Features implemented

- **Board:** standard 3 × 3 board; empty cells are clickable, a played cell shows X or O and stays locked.
- **Turns:** the current player is always displayed; turns alternate after every valid move; an invalid move never changes the turn.
- **Win detection:** all 8 lines (rows, columns, diagonals). The winner is shown, the winning cells are highlighted, further moves are rejected and the scoreboard is updated.
- **Draw detection:** a full board without a winner is a draw: message shown, moves rejected, scoreboard updated.
- **Reset Game:** clears the board, history and result, gives the turn back to X, starts a fresh game, keeps the scoreboard.
- **Move history:** move number, player and position (`Row r, Column c`) after every valid move.
- **Undo Last Move:** Two Player removes the last move; Computer mode removes the computer's move together with the human move before it. Disabled when there is nothing to undo **and once a game is finished** (see [Clarifications](#10-clarifications-and-assumptions), Option A).
- **Scoreboard:** X wins, O wins, draws; served by the backend; counted exactly once per finished game; **Reset Scoreboard** button.
- **Computer mode:** the computer answers automatically, only plays valid moves, never moves after a finished game, and follows the priority *win → block → center → corner → any cell*.
- **Backend validation:** moves outside the board, on an occupied cell, after the game is over, or by the wrong player are rejected with a descriptive error.
- **UI:** responsive (two columns on laptop widths, one column on narrow screens), built from native buttons and radio inputs with ARIA labels and visible focus, a clear error banner when the API cannot be reached, and a browser refresh resumes the same game.

## 4. How to run the backend locally

**Prerequisites:** .NET SDK **10.0.100 or newer** ([download](https://dotnet.microsoft.com/download)); check with `dotnet --version`.

```bash
dotnet run --project Api/src/TicTacToe.Api
# or: cd Api/src/TicTacToe.Api && dotnet run
```

- Listens on **http://localhost:5080** (HTTP only, `Properties/launchSettings.json`).
- On startup it creates `Api/src/TicTacToe.Api/App_Data/tictactoe.db` and applies the `InitialCreate` migration, so no database setup is needed. Delete the `App_Data` folder to start from scratch.
- OpenAPI document (Development only): <http://localhost:5080/openapi/v1.json>. Try the endpoints with [Api/http/tictactoe.http](Api/http/tictactoe.http) (VS Code REST Client, Visual Studio or JetBrains) or `curl`.
- Allowed CORS origins are configurable in `appsettings.json` (`Cors:AllowedOrigins`, default `http://localhost:4200`).

## 5. How to run the frontend locally

**Prerequisites:** Node.js **20.19+, 22.12+ or 24+** (required by Angular 21) and npm.

```bash
cd Client
npm install
npm start          # http://localhost:4200
```

`npm start` runs `ng serve` with [proxy.conf.json](Client/proxy.conf.json), which forwards `/api/*` to `http://localhost:5080`, so the browser makes same-origin calls and no CORS setup is needed in development. Start the API first. If port 5080 is taken, change it in `launchSettings.json` and in `Client/proxy.conf.json`.

Production build: `npm run build` (output in `Client/dist/`). More details: [Client/README.md](Client/README.md).

## 6. API endpoint summary

Base URL `http://localhost:5080`. JSON, camelCase, enums as strings (`"X"`, `"O"`, `"TwoPlayer"`, `"VsComputer"`, `"InProgress"`, `"Won"`, `"Draw"`).

| Method | Endpoint | Body | Success | Errors |
|---|---|---|---|---|
| POST | `/api/games` | `{ "mode": "TwoPlayer" \| "VsComputer" }` (optional, defaults to TwoPlayer) | `201` game state + `Location` | `400` |
| GET | `/api/games/{id}` | – | `200` game state | `404` |
| POST | `/api/games/{id}/moves` | `{ "player": "X", "cellIndex": 4 }` | `200` game state (in computer mode it already contains the computer's answer) | `400` `404` `409` |
| POST | `/api/games/{id}/undo` | – | `200` game state | `404` `409` |
| POST | `/api/games/{id}/reset` | – | `200` game state (same id and mode, empty board, X to play, scoreboard unchanged) | `404` |
| GET | `/api/scoreboard` | – | `200` `{ "xWins", "oWins", "draws" }` | – |
| POST | `/api/scoreboard/reset` | – | `200` scoreboard with zeros | – |

`cellIndex` is `0-8`, row by row (0 = Row 1 Column 1, 8 = Row 3 Column 3).

**Game state** (returned by every game endpoint):

```json
{
  "id": "01a16f79-fbaa-7fe5-83cc-0428cfb33ea2",
  "mode": "VsComputer",
  "board": ["X", null, null, null, "O", null, null, null, null],
  "currentPlayer": "X",
  "status": "InProgress",
  "winner": null,
  "winningCells": [],
  "moves": [
    { "moveNumber": 1, "player": "X", "cellIndex": 0, "row": 1, "column": 1 },
    { "moveNumber": 2, "player": "O", "cellIndex": 4, "row": 2, "column": 2 }
  ],
  "canUndo": true,
  "scoreboard": { "xWins": 0, "oWins": 0, "draws": 0 }
}
```

`currentPlayer` is `null` once the game is finished. `winningCells` holds the three winning cells when `status` is `Won`. `canUndo` is decided by the server (false without moves and after the game is finished).

**Errors** use `application/problem+json` with a human-readable `detail` and a stable machine-readable `code`:

| Status | `code` | When |
|---|---|---|
| 400 | `INVALID_REQUEST` | missing or malformed body, unknown enum value |
| 400 | `CELL_OUT_OF_RANGE` | `cellIndex` is not 0-8 |
| 404 | `GAME_NOT_FOUND` | unknown or malformed game id |
| 409 | `CELL_OCCUPIED` | the cell is already taken |
| 409 | `GAME_OVER` | move or undo on a finished game |
| 409 | `NOT_YOUR_TURN` | wrong player (in computer mode O can never be submitted) |
| 409 | `NOTHING_TO_UNDO` | no move to undo |
| 409 | `CONCURRENCY_CONFLICT` | the game was changed by a parallel request |

## 7. How to run tests

```bash
dotnet test Api/TicTacToe.sln                  # backend: 110 tests
cd Client && npm test -- --no-watch            # frontend: 139 tests (single run)
```

The backend integration tests start the real API on a private temporary SQLite file (migrations included); no server needs to be running. The frontend tests do not need the API either.

**Spec test list → backend tests**

| Required by the spec | Tests |
|---|---|
| Valid move | `GameMovesTests.ValidMove_PlacesTheMark_AndRecordsItInTheHistory`, `MoveRulesApiTests.ValidMove_…` |
| Invalid move | `GameMovesTests.MoveOutsideTheBoard…` / `MoveOnAnOccupiedCell…` / `MoveByTheWrongPlayer…`, `MoveRulesApiTests.*` (400 / 409 + codes, nothing changes) |
| Turn switching | `GameMovesTests.Turns_AlternateAfterEveryValidMove`, `ARejectedMove_CanBeFollowedByAValidOne` |
| Row / column / diagonal win | `GameOutcomeTests.CompletingARow/AColumn/ADiagonal_WinsTheGame` (all 8 lines), `PlayerO_CanWinToo` |
| Draw | `GameOutcomeTests.FullBoardWithoutAWinner_IsADraw`, `ScoreboardApiTests.ADraw_IncrementsDraws` |
| Reset game | `GameResetTests.*`, `GameLifecycleApiTests.ResetGame_*` |
| Undo in two-player mode | `GameUndoTests.TwoPlayerMode_*`, `GameLifecycleApiTests.Undo_InTwoPlayerMode_…` |
| Undo in computer mode | `GameUndoTests.ComputerMode_*`, `ComputerModeApiTests.Undo_RemovesTheComputersMove…` |
| Scoreboard update | `ScoreboardTests.*`, `ScoreboardApiTests.*` (once only, O wins, draws, reset, 8 parallel winning moves count once) |
| Computer move selection | `PriorityComputerPlayerTests.*`, including a check of the priority order on **every reachable board position** |
| Move after game completion | `GameOutcomeTests.MoveAfterAWin/ADraw…`, `ComputerModeTests.NoMoveIsAccepted_AfterTheGameIsFinished`, `MoveRulesApiTests.MoveAfter…` |

Also covered: HTTP contract (string enums, problem+json shape, no internal type names in errors, `Cache-Control: no-store`, CORS including on error responses, OpenAPI document), automatic migration on a fresh database.

**Frontend tests:** API services (method, URL, body), problem-details interceptor, `GameStore` (state replacement, re-entrancy guard, resync after 404/409, scoreboard-only reset), every presentational component, routing, and the game page against `HttpTestingController` (create → play → win, undo, reset, errors).

## 8. AI tools and prompt summary

**Tool:** GitHub Copilot (agentic assistant in VS Code). It also delegated the Angular client to a sub-agent while the backend was being built, using the API contract as the interface between the two.

**Workflow**

1. **Constraints first.** A prompt fixed the rules before any code: open-source only, nothing from private or enterprise repositories, official packages from nuget.org / npmjs.com, native framework features first, third-party packages only if widely used and MIT / Apache-2.0 / BSD.
2. **Requirement → specification.** The problem-statement PDF was turned into a blueprint *before* coding: backend data model and migration, REST contract, Angular routes / components / state. Open choices were put to the author as explicit decisions: .NET 10 LTS (the machine only had end-of-life SDKs), Angular 21 (Angular 22 needs a newer Node than installed), and **Option A** for Undo after completion.
3. **Backend, test-first against the spec's test list**, then exercised over real HTTP with `curl` (computer mode, every rejection type, win, scoreboard once-only, undo, reset).
4. **Frontend from the written contract**, then reviewed, built, tested and driven in a real browser against the real API (play, win, draw, undo in both modes, refresh-resume, reset, scoreboard reset, API down and back, layouts from 360 px to 1366 px).

**Prompts (summaries)**

- *Constraints:* "Operate under strict open-source compliance: no private/enterprise repos, only nuget.org and npmjs.com packages, prefer native ASP.NET Core / EF Core / Angular standalone + RxJS, third-party packages must be MIT/Apache-2.0/BSD. Confirm before writing code."
- *Architect prompt:* "Act as a full-stack architect. Build from scratch as a monorepo with `/Api` (ASP.NET Core) and `/Client` (Angular), REST only, following the attached problem statement. First give a blueprint (data models + migrations; Angular routing, components, state); once confirmed, implement step by step."
- *Confirmation:* choose the SDK installation route, Angular 21, Option A, no blueprint changes.
- *Client sub-task:* a full written brief (contract, routes, components, store behavior, exact UI texts, tests, compliance rules) so the client could be built without the backend.

**What the AI generated:** all source code, tests, configuration and documentation in this repository.

**Issues found and fixed during verification** (worth knowing for the review): the 400 validation errors were labelled `application/json` instead of `application/problem+json` (a controller-level `[Produces]` filter overrode them); validation messages leaked internal .NET type names; OpenAPI described the enums as integers; `npm audit` flagged a dev-only transitive package (`undici`), now pinned through an `overrides` entry; and the client asked for an explicit `Cache-Control: no-store` on game reads, which was added.

**Author's notes (complete before submitting):**

- Manual changes made by the author after generation: *none recorded yet; add yours here.*
- Parts worth reviewing carefully: `Domain/Game.cs` (rules, undo, completion), `Services/GameService.cs` (scoreboard transaction), `Persistence/` (constraints, concurrency tokens), `Client/src/app/features/game/game.store.ts` (state ownership, resync).
- Prompts and decisions above are a summary; keep your own prompt history for the panel discussion.

## 9. Design decisions

- **The backend is the source of truth.** The UI never applies rules; each action waits for the response and replaces the state wholesale (no optimistic updates). This keeps the board, history, status and scoreboard consistent by construction.
- **The move list is the single source of truth inside the domain.** Board, current player, status, winner, winning cells and `canUndo` are *derived* from it, so Undo is simply "remove moves and recompute" and can never leave stale state.
- **Pure domain model.** `Domain/` has no EF Core or ASP.NET dependency, so the rules are unit-tested without a database. A rejected request throws `GameRuleException` *before* anything changes, which is why an invalid move can never alter the turn.
- **Computer move in the same request.** The human move and the computer's answer are applied and saved in one transaction and returned together. The strategy is behind `IComputerPlayer` and deterministic (corners in the order 0, 2, 6, 8; "any cell" = lowest free index), which makes it exactly testable.
- **Scoreboard consistency.** The result is recorded in the same transaction as the move that finishes the game. Because a finished game accepts neither moves nor undo (Option A), it can only be recorded once. The database backs this up: unique indexes on (game, move number) and (game, cell), check constraints, and `Version` concurrency tokens. A test fires 8 parallel winning moves and expects exactly one success and one scoreboard increment.
- **SQLite + EF Core migrations.** Zero setup for reviewers, real migrations (`InitialCreate`: `Games`, `Moves`, `Scoreboards` with a seeded single scoreboard row), enums stored as readable strings, applied automatically at startup.
- **Errors as problem details with stable codes.** `400` = malformed request, `404` = unknown game, `409` = the request conflicts with the game's current state. Error text never exposes internals.
- **Right-sized structure.** One API project with clear folders instead of a multi-project clean-architecture solution; `Domain/` can be extracted into its own library without changes. The two roots are fully decoupled: the API never builds or serves the client.
- **Angular structure.** Standalone, OnPush components; presentational components only take inputs and emit outputs; one signal-based `GameStore` owns all API interaction; RxJS `switchMap` cancels stale loads; the route `game/:id` makes a refresh resume the same game. The dev-server proxy avoids CORS; CORS is also configured for direct calls.
- **Dependencies kept minimal.** Native framework features first. AutoMapper, MediatR and FluentAssertions are deliberately not used (their current licenses are commercial); mapping is hand-written and tests use xUnit's built-in assertions.

## 10. Clarifications and assumptions

- **Scoreboard and Undo (spec Clarification 2): Option A.** *Undo is disabled once a game is won or drawn; the scoreboard result is final.* Rationale: simplest consistent rule, no scoreboard reversal logic to get wrong, and the result shown on screen always matches the scoreboard. The server enforces it (`409 GAME_OVER`) and reports it in `canUndo`.
- **Reset Game** keeps the game id and mode and clears all moves in place ("fresh session" = fresh state). Abandoned games (reset before finishing) are not counted.
- **Changing the mode** in the UI starts a new game (new id) in that mode; the scoreboard is shared by both modes.
- **"Session-level" scoreboard** is interpreted as one application-wide scoreboard for this local, single-user app (the specified API has no scoreboard id). It persists in SQLite across restarts until *Reset Scoreboard* is used.
- X always moves first. In computer mode the human is always X, so a request to play O is rejected with `NOT_YOUR_TURN`.
- Cells are `0-8` in the API; the history shows 1-based `Row r, Column c`.
- The computer's tie-breaks are fixed: corners in the order 0, 2, 6, 8, otherwise the lowest free cell.
- After *Reset Scoreboard*, a finished game stays displayed as finished (only the counters change).
- The API runs over plain HTTP on localhost; no authentication.

## 11. Known limitations

- Single-user, local use: no authentication, no per-user scoreboards, one global scoreboard.
- One SQLite file and one API instance; finished games are never deleted.
- The computer follows the specified heuristic, not minimax, so it can be beaten, for example by opening with two opposite corners and then forking (cells 0, 8, 6, 7 in API numbering; see `ComputerModeTests.ComputerDoesNotMove_WhenTheHumanMoveEndsTheGame`).
- No real-time updates: two browsers on the same game only see each other's moves after a request or refresh (conflicting writes are rejected safely with `409`).
- No end-to-end browser test suite in the repository (the full flow was verified manually in a real browser; unit, component and HTTP integration tests are automated).
- The frontend needs the API reachable on `localhost:5080` (change `Client/proxy.conf.json` for another address). Development setup only: no Docker image or deployment pipeline.

## 12. Future improvements

- Optional **Option B** behavior (Undo after completion with scoreboard adjustment) and undo/redo history.
- Smarter computer (minimax with difficulty levels, randomized corner choice through an injected RNG).
- Authentication, per-user scoreboards and game history / replay; clean-up of old games.
- Real-time updates with SignalR; a typed Angular client generated from the OpenAPI document.
- Playwright end-to-end tests and a CI pipeline (build, test, `npm audit`, `dotnet list package --vulnerable`).
- Dockerfile / compose for one-command startup; dark mode and i18n.
