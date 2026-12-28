# Agent Instructions — game-engine

The repository-wide rules (commits, authorship, pull requests, design documents) are in the root `AGENTS.md`; this file adds the rules for the game. Every path below is relative to `game-engine/`, and every `npm` / `npx` command runs from this folder.

- While iterating, run only the affected tests: `npx vitest run <test files>`.
- Before a merge or a PR, commit first and run the gate on that HEAD: `npm test` and `npm run build` (which type-checks with `tsc --noEmit`, then builds). Green means both passed; never describe an unrun or failing gate as green.

## Project

A browser strategy game in the spirit of Stronghold: TypeScript (strict), Vite, three.js, Effect, Vitest. Run it with `npm run dev` (from `game-engine/`) and open http://localhost:5180. Multiplayer is planned and will be served by `../backend-server/`, so the simulation is kept deterministic and separate from rendering. The backend's Aspire AppHost also runs this same `npm run dev` (port 5180) and passes it the server's address, and `vite.config.ts` then proxies `/hubs` to the server. Run on its own, `npm run dev` works exactly as before, without a server.

## Code conventions

### Layers

| Folder | Holds | May depend on |
| --- | --- | --- |
| `src/sim/` | Deterministic game state and rules: `GameMap`, `MapGenerator`, `World`, commands, `Footprint`, trees, game time, `Economy`, `Production`, peasants (`Population`, `Jobs`, `WorkerTrips`), `PathFinder`, walls (`WallBuilder`), `ObjectLifecycle` | nothing outside `src/sim/` |
| `src/render/` | three.js drawing: terrain, water, trees, buildings, peasants, ghost, highlight, camera | `src/sim/` |
| `src/input/` | Keyboard and pointer state, click-versus-drag | — |
| `src/ui/` | HTML widgets: `Hud`, `BuildBar`, `ResourceBar`, the start menu and lobby screens; the build tool table (`BuildTool`) | `src/sim/` types and read-only data; `src/i18n/` |
| `src/i18n/` | Player-facing text in English and Polish: the messages (`en/`, `pl/`), `Translator`, `TextScope`, plurals | `src/sim/` types and kind constants |
| `src/game/` | The frame loop and the wiring between the layers: `Game`, `SimulationRunner`, `BuildController`, `TileHover`; `OnlineLobby`, the lobby browser and room until a match starts, and `OnlineMatch`, which plays an online match from connecting to its end | all of the above |
| `src/multiplayer/` | Connecting players: `CommandInbox`, the one entry point for every player's commands (`LocalInbox` applies at once; `LockstepInbox` applies only from turns); lockstep (`TurnBuffer`, `LockstepMatch`: ticks never past the gate, checksum reports; plain TypeScript, it runs every tick); `HubConnection`, the SignalR connection to the game server, and `MatchLink`, a player's session over it (Effect services) with its `LobbyCalls`; `BUILD_ID`; the wire protocol's schemas (`docs/multiplayer-protocol.md` is their source of truth) | `src/sim/` |
| `src/ai/` | The computer player: brain, advisors, site finding | `src/sim/` |
| `src/audio/` | Sound: noticing sound moments in the world (`SoundCues`), the mixer and its budget, soldier voices, music and ambience; the sound settings | `src/sim/` (read only); `src/i18n/` for the language (spoken lines are per language); from `src/render/` only the three-free `peasant-pose.ts`, so the axe knock and the drawn swing share one timing |

- **Simulation purity.** Nothing under `src/sim/` may import `three`, touch `document`/`window`, use `Date`, `performance`, `crypto`, or any `Math` member other than `floor`, `sqrt`, `abs`, `min`, `max`, `imul`. `tests/sim-purity.test.ts` enforces this, and `tests/layers.test.ts` enforces the layer table. Randomness comes only from the seed (`rng.ts`, `noise.ts`).
- **One way to change the world.** After generation, the world changes only through `World.apply(command, slot)` (the slot whose command it is; by default the home slot) and `World.tick()`, and in a local game with the dev aids also `World.applyAdmin`. Game code never calls `apply` itself: it sends commands through a `CommandSender` into the `CommandInbox` (`src/multiplayer/`), which applies every player's commands to the world. All simulation time is whole ticks (10 per second); per-tick loops run in ascending object id order. Commands and results are plain serialisable data. Render, UI and game code never mutate a `GameMap` or `World` directly; `World.spawn` is for the map generator only.
- **A map is its seed.** A world must be fully reproducible from `{ seed, width, height }`. Generator settings (`MAPGEN_CONFIG`, `TREE_CONFIG`) are frozen; tune them by editing the source.
- **One owner of the current world.** `Game` owns the current `World` and passes it to whoever needs it on each call; other classes do not keep their own reference.
- **World coordinates.** Tile `(tx, ty)` covers `x ∈ [tx, tx+1]`, `z ∈ [ty, ty+1]`; `y` is height. A building's `tx, ty` is the lowest-coordinate corner of its footprint.

### Style

- **File names are kebab-case.** Every TypeScript file is named in lowercase words joined by hyphens, and so is each dot-separated part of the name: `world-loader.ts`, `world-gen.worker.ts`, `felling.render.test.ts`. Never PascalCase or camelCase. Folder names follow the same rule. `tests/file-names.test.ts` enforces this for `src/` and `tests/`.
- One class per file, the file named after the class in kebab-case (`WorldLoader` in `world-loader.ts`). Stateless math stays as exported functions in files named after what they compute (`camera-math.ts`, `noise.ts`). A test is named after the unit it tests (`world-loader.test.ts`).
- Every class member has an explicit `public`, `private` or `readonly` modifier; every method and function has an explicit return type.
- Data passed between classes is described by a named `interface` or type alias.
- Every public method has a doc comment: what it does and when to call it.
- No `enum` keyword (use `as const` objects); no factory functions returning object literals.
- Keep each source file under about 150 lines; split by responsibility when one grows.
- Tunable values live in one config object per area (`GAME_CONFIG`, `CAMERA_CONFIG`, `MAPGEN_CONFIG`).
- **CSS colours live in `src/ui/colors.css`.** Every colour in CSS (`ui.css`, the `<style>` in `index.html`) is a `var(--name)` defined there; never write a hex, `rgb()` or `hsl()` value anywhere else. Add a new colour as a variable in `colors.css`, and derive translucent shades of an existing colour with `color-mix(in srgb, var(--base) N%, transparent)`. Colours drawn from code stay in code: icon colours in `icon-shapes.ts`, scene colours in `src/render/`.
- Images and models are built in code. Audio files are allowed under `public/audio/`: CC0 only, each listed in `public/audio/LICENSES.md` (file, source, author, licence).
- No new dependencies without asking the owner.

### Player-facing text

- **Every name and sentence shown to the player has an English and a Polish entry** in `src/i18n/en/` and
  `src/i18n/pl/`. Adding a building, unit, resource, terrain, button, hint or message means adding both entries
  in the same change. The Polish files are typed with the English shape, so a missing entry fails the build.
- Never write player-facing text in a widget. Read it from `translator.messages`. Text set once is bound with
  the widget's `TextScope` (`texts.bind(el, (m) => m.menu.start)`), so it follows a language change. A widget
  disposes its scope when it is removed. (`tests/player-text.test.ts` enforces this.)
- Messages that hold values are functions (`seed: (seed: number) => …`), not placeholder strings. Counted words
  use `plural()`, because Polish has three forms.
- A message already on screen is stored as what happened (a code, a reason, values), not as a finished sentence,
  so it can be rewritten in the new language.
- `src/sim/` holds no display text: kinds are named in `src/i18n/`, keyed by the kind.
- Developer-only text (the self-test page, debug tools, console output) stays English only.

### Effect

The game uses [Effect](https://effect.website/) (`effect` 4.x) where it pays: describing and checking data that
enters the simulation, and everything asynchronous or with a lifetime at the edge of the game. Design:
`docs/superpowers/specs/2026-12-04-effect-adoption-design.md`. `tests/effect-rules.test.ts` and
`tests/sim-purity.test.ts` enforce the rules marked (enforced).

- **Where.** Commands are described by schemas (`src/sim/command-schema.ts`): add a command or a field there, and its
  TypeScript type follows; `World.apply` rejects what does not match with `UnknownCommand`. World loading, workers,
  timers and listeners in `src/game/` are Effects. Networking (`src/multiplayer/`) is Effect: `HubConnection` is the only file that imports `@microsoft/signalr`
  (enforced), and every server message is decoded with its schema in `protocol.ts` before the game sees it.
- **Where not.** `World.tick()` and everything it calls, pathfinding, `src/render/` drawing and the frame loop stay
  plain TypeScript: they run every tick or frame, and Effect allocates per run. `src/sim/` imports only
  `import * as Schema from 'effect/Schema'` (enforced), and never Effect's `Clock`, `Random` or timers.
- **No promises.** No `async`, `await`, `Promise` or `.then` in `src/` (enforced): wrap callbacks with
  `Effect.callback` (return the clean-up for interruption), wait with `Effect.sleep`, run in the background with
  `Effect.forkDetach`.
- **Running.** Only `src/main.ts` and `src/game/` call `Effect.run*` (enforced), and only where an event enters: a
  click, a menu choice, start-up. Everything below returns an `Effect` instead.
- **Imports.** Import each module by path as a namespace: `import * as Effect from 'effect/Effect'` (enforced; the
  `'effect'` barrel loads every module and slows tests).
- **Services.** A service is a class `X extends Context.Service<X, XShape>()('X')` in `x.ts` (kebab-case of `X`), with an exported
  `XShape` interface (its doc comments say what each member does) and a `static readonly layer` built with
  `Layer.effect(X, make)`, where `make` is an `Effect.gen` that returns the implementation as an object literal (the
  "no factory functions returning object literals" rule does not apply to it). Resources a service holds are taken
  with `Effect.acquireRelease`, so they are released with the layer's scope. Provide layers in `src/main.ts`.
- **Errors.** Expected failures are `Data.TaggedError` classes, several of one area in one file (`world-gen-errors.ts`),
  handled with `Effect.catchTag` / `Effect.matchEffect`. Simulation results stay the plain `{ ok, reason }` data the
  wire format uses; throws that guard invariants stay throws.
- **Tests.** Effect code is tested with `@effect/vitest` (`it.effect`), providing the real layer; a stand-in only for
  what Node lacks (a browser `Worker`).

### Rendering

- GPU resources are disposed when replaced: anything created for a world is removed and disposed on "New map" (`disposeObject`, each layer's `dispose()`).
- The scene is drawn at reduced resolution for the pixel look (`PixelRenderer`); compute cursor positions from the canvas's CSS box, never from its pixel size.
- **Fog of war.** What the player may know comes from `Sight` (`src/sim/sight.ts`); `PlayerSight` is its one real implementation, owned by `Game`. Anything new that shows, sounds or lets the player click something of another player, or an animal, asks it first. No rule in `src/sim/` may depend on it.
- **Fallen castles.** When a Keep falls in a war, `CastleFalls` (`src/render/castle-fall/`) notes how each building of that castle burns, and `BuildingLayer`, `UnitLayer` and `CastleFireLayer` draw it from there. The simulation has removed the buildings already: the fire is a picture only, in game time, and no rule may depend on it.
- **Soldiers among trees.** `TreeFade` thins the trees (and their shadows) between the camera and every soldier the player sees, through a texture with one texel per tile. Anything new that stands as tall as a tree in a wood reads it too.
- **Day and night.** Darkness comes from the tick alone (`darknessAt` in `src/sim/daylight.ts`). The scene is always drawn in daylight; `FogOfWarPass` then lights the picture by the hour (`src/render/night/night-look.ts`) and adds the torches (`TorchLights`). Nothing else needs to know the hour to look right at night. Torches are placed per building kind in `torch-spots.ts`; a new kind gets a house's torches unless it is listed there. No rule in `src/sim/` may depend on the darkness; only `PlayerSight` does.
- **Shaders live in `.glsl` files, never in TypeScript.** GLSL is the C-like language of the graphics card; no string, template or one-line snippet of it may stand in a `.ts` file. `tests/shader-files.test.ts` enforces this for `src/` and the trailer (`../docs/promo/trailer/`).
  - **Where.** One folder per material in `src/render/shaders/`, kebab-case names. A shader of its own (`THREE.ShaderMaterial`) is `vertex.glsl` and `fragment.glsl`. Code added to a three.js material in `onBeforeCompile` is `vertex-head.glsl` / `fragment-head.glsl` (declarations and functions, before the shader) and `vertex-body.glsl` / `fragment-body.glsl` (statements, after a chunk); each file's first comment says where it goes.
  - **Use.** `import vertexShader from './shaders/water/vertex.glsl'` gives the text. The TypeScript only puts it in place: `.replace('#include <begin_vertex>', ...)`.
  - **Shared pieces are included like C headers:** `#include "./waves.glsl"` on a line of its own, relative to the including file, pasted once per shader (`glsl-plugin.ts`). What the vertex shader passes on goes in a shared `varyings.glsl`. `#include <fog_vertex>` with angle brackets is three.js's own.
  - **Values from TypeScript** come in as uniforms, or as `material.defines` when they never change; never by building the GLSL text.
- Tile picking uses `raycastHeightfield` on the height grid, not a mesh raycast.

### Dev-only aids

The aids are gated by `DEV_AIDS` (`src/game/dev-aids.ts`, from Vite's `__DEV_AIDS__`), never by
`import.meta.env.DEV`: on in `npm run dev` (and Vitest) and in builds with `DEV_AIDS=true` (a debug build by hand), off in the production
builds, where they never run and most of their code is dropped (an unused class method such as
`Game.exposeDebugHandles` stays in the bundle, uncalled; CI greps PROD's `dist/` for "Download match log").

`window.__debug` (also `window.debug`) holds the world, runner and game. `debug.admin()` opens the inspector and, in a local
game, the admin menu (`AdminInput`, `AdminPanel`): unlimited resources, soldiers of any side placed by clicking the map, all
technologies, no fog; `debug.admin(false)` closes it and limits resources again. Its changes go through `World.applyAdmin`, never into a turn: admin commands
(`src/sim/admin-command.ts`) are not in `WorldCommandSchema`, so no player can send one. In an online match `__debug.match` adds the lockstep
readings, `desync()` (makes this player's world differ on purpose, the one place game code changes a world directly)
and the match log (`downloadMatchLog()`). `?selftest` runs the determinism self-test (`src/game/determinism-self-test.ts`),
whose checksum must equal `SELF_TEST_EXPECTED` in every browser; change that number only for a deliberate rule change.

### The game image

`Dockerfile` builds the game (`npm ci`, `npm run build`) and serves `dist/` with nginx (`deploy/nginx.conf`), which
also forwards `/hubs/` to the stack's `server:8080` with per-address limits and never proxies anything else. Build args:
`BUILD_ID` (the short commit CI passes; without it the game reports `dev`) and `DEV_AIDS` (`true` only for a debug build by hand; production images are built without it).
The stack that runs it is in `../deploy/`.

### Tests

- Tests live in `tests/`, one file per unit, and exercise real behaviour (a real `World`, real three.js geometry in Node) rather than mocks.
- New simulation rules and pure math are written test-first.
