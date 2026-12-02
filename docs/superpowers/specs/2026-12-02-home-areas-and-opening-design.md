# Home areas and the opening stage

## Why

The owner wants every game to start with a clear, timed **opening stage**: the player gets a marked home area and must
place a **Keep**, a **Granary** (food) and a **Stockpile** (the "magazine" for wood and stone) inside it before the
normal game begins. It must be easy for a new player to understand at a glance. Multiplayer with human and computer
players is planned, so each player gets their own, separate home area, and no one may build in another player's.

Today a player may place any building anywhere the terrain allows, from the first second. Nothing in the simulation
knows about players or owners yet; the home areas are the first piece of that.

## Goals

- When a map is generated, the seed picks up to **4 home areas** (player slots 0–3), each a **circle of radius 24
  tiles** around a start spot on good buildable land, far apart from each other. The local player is **slot 0**.
- Buildings come in two groups:
  - **Gathering buildings** — Woodcutter's hut, Quarry, Wheat farm — may stand anywhere the terrain allows, except
    inside **another** player's home area.
  - **Home buildings** — everything else: Keep, Granary, Stockpile, Hovel, Barracks, Wall, Gate, Tower, Stairs (also
    wall lines) — must stand **entirely inside the player's own** home area.
- The game starts in the **opening stage**, which has a countdown:
  - Only the Keep, the Granary and the Stockpile may be placed, **one of each**, inside the home area. They are
    **free** during the opening.
  - Placing all three ends the opening at once; the normal game begins (all buildings unlocked, normal costs).
  - If the countdown reaches zero first, the player **loses**: a defeat banner shows and no more commands succeed.
  - The opening length is a **match setting** passed in when the world is created (default 3 minutes = 1800 ticks),
    not a frozen config value, so a setup screen can offer it later.
- It is easy to read: the home area is drawn on the ground (bright during the opening, faint afterwards); the camera
  starts over it; a panel at the top lists the three buildings with a tick each and the time left; the build bar greys
  out everything not allowed yet; a rejected placement says why in plain words.
- All of it is deterministic simulation state: picked from the seed, changed only through `World.apply` and
  `World.tick`, integer maths, and included in the world checksum.

## Non-goals (later)

- Real multiplayer or computer opponents: commands do not carry a player yet; every command acts as slot 0. Slots 1–3
  exist only as areas no one owns, which slot 0 may not build in.
- Home areas that grow, shrink, follow terrain or are drawn per tile (that would be a per-tile owner grid, approach B).
- A setup screen to choose the opening length or the number of players.
- Capturing or destroying another player's area.

## Anti-goals

- A player stuck in the opening because the start area is under forest, water, rock or too steep for a 4 × 4 Keep.
- An opening that is confusing: the player must never wonder where to build or what to build next.
- Different results on two machines (float state, unordered iteration, wall-clock time).
- Breaking the many existing tests and tools that build a `World` directly without home areas.

## Owner decisions

| Question | Answer |
| --- | --- |
| Does the area limit building after the opening? | Yes, as a territory: home buildings stay in your area; gathering buildings may go almost anywhere, but never in another player's castle area. |
| Is the opening timed? | Yes, with a timer. |
| What happens when the timer runs out? | You lose. |
| Opening length | Configurable later in game setup; a match setting now. |
| Approach | A (circles in the simulation). |

## Approaches

- **A. Circles in the simulation (chosen).** Start spots picked from the seed at generation; each area is a centre
  plus radius; placement rules gain one check; the opening is `World` state advanced by `tick()`. Simple, cheap,
  deterministic; areas are always round and fixed. Can be turned into B later without changing what the player sees.
- **B. Per-tile owner grid in the simulation.** Flexible shapes and growth, but more code and memory for flexibility
  nobody asked for.
- **C. Checks only in the UI.** Quickest, but a multiplayer client could skip them and the timer and defeat would not
  be shared state. Rejected.

## Design

### Home areas (sim)

- `HomeArea { slot, cx, cy, radius }`, plain data, integer tile coordinates. A tile `(tx, ty)` is inside when
  `(tx - cx)² + (ty - cy)² ≤ radius²` (integer maths). A footprint is inside an area when every tile is; it touches an
  area when any tile is.
- `HomeAreaPicker` (new, in `src/sim/`, run inside `MapGenerator.generateLayout`, so in the worker) picks the start
  spots from the terrain after quarry sites are marked and before trees are planned:
  - Candidates on a coarse grid (e.g. every 8 tiles). A candidate qualifies when a **core** of radius 8 around it is
    all Grass, not quarry ground, and flat enough for a Keep (corner height range within the Keep's slope limit over
    the core, or a simpler equivalent the builder chooses), and when most of the full circle (e.g. ≥ 70 %) is land
    (not Water).
  - Score candidates with seeded noise/rng from the map seed. Slot 0 is the best-scoring candidate nearest the island
    centre region; each next slot is the qualifying candidate farthest from all chosen ones, accepted only when at
    least `minSpacing` (e.g. 160 tiles) from every chosen centre. Stop at 4 or when none qualifies.
  - If **no** candidate qualifies, relax the rules step by step (smaller core, lower land share) until slot 0 is found;
    slot 0 must always exist on a playable map. Tests run this over many seeds.
- Trees are not planted, and animals not placed, within the **core** (radius 8) of any home area, so the player always
  has a clear spot for the three opening buildings. The rest of the area keeps its natural forest.
- *(Builder's call.)* Picking areas and clearing their cores happens for **every** generated map, with or without a
  `MatchSetup`, so a seed always gives the same land. The pinned golden checksum and any tree, wildlife or path test
  values that move because of the cleared cores are updated deliberately in the same change. `generate(params)` with
  no setup still gives a world without an opening and with free placement (for tests and tools); the game builds its
  world with a setup.
- The areas travel with the layout: `MapLayout` and `WorldGenResult` gain `homeAreas` (plain data, postable).
- Tunables (`radius`, core radius, grid step, land share, spacing, max slots) live in one frozen `HOME_AREA_CONFIG`.

### Match setup and the opening (sim)

- `World` gets an optional third constructor argument, `MatchSetup { homeAreas, openingTicks }`. Without one (every
  existing test and `new World(map)`), the world behaves exactly as today: no areas, no opening, free placement.
  `MapGenerator.buildWorld(layout, setup?)` passes it on; the game always passes one.
- `MatchSetup` and the default (`openingTicks: 1800`) are plain data owned by the game layer (`GAME_CONFIG` or a new
  `MATCH_DEFAULTS`), passed down from `GameLauncher`, so a future setup screen only has to change that value.
- A new `Opening` class holds: ticks left, which of the three buildings stand, and the phase:
  `'opening' | 'playing' | 'lost'`. `World.tick` counts it down (before everything else); at 0 with any building
  missing the phase becomes `'lost'`. Placing the third building switches to `'playing'` immediately.
- During `'opening'`:
  - `placeBuilding` accepts only Keep, Granary, Stockpile, each only while none of that kind stands; they cost nothing.
  - Demolishing one of them is allowed (to fix a misplaced building); it refunds nothing and un-ticks it.
  - Wall lines, training and orders are refused.
- During `'lost'`, every command fails with `GameOver`. The simulation keeps ticking (animals still move).
- After `'playing'` begins, the existing rules apply unchanged (losing the last Keep to raiders is still the existing
  defeat). *(Builder's call, approved with the doc.)* **Raids wait for the opening:** with an opening, the raid timer
  starts when the phase becomes `'playing'` (not when the Keep is placed), so no raider ever reaches a half-built
  castle, whatever the opening length. Without a `MatchSetup` it starts at the first Keep, as today.
- *(Builder's call.)* **Free buildings refund nothing:** the ids of the buildings placed free in the opening are
  remembered (and fed into the checksum); demolishing one of them, during or after the opening, refunds nothing.
- Read-only view for UI: `World.opening: OpeningView { phase, ticksLeft, placed: { keep, granary, stockpile } }` and
  `World.homeAreas: readonly HomeArea[]`, plus `World.homeSlot` (0).

### Placement rules (sim)

- `ObjectKindInfo` gains `gathering: boolean` (true for Woodcutter's hut, Quarry, Wheat farm).
- `checkPlacement` gains the area check, after `OutOfBounds` and before terrain, when the world has home areas:
  - home building not entirely inside the player's own area → `OutsideHomeArea`;
  - gathering building touching another slot's area → `InOtherHomeArea`.
- The opening check comes first in `ObjectLifecycle.placeBuilding`: a kind not allowed now → `NotDuringOpening`; a
  second Keep/Granary/Stockpile in the opening → `AlreadyPlaced`. `World.canPlace` returns the same reasons so the
  ghost turns red with the right message.
- Wall lines: each piece is a home building; pieces outside the own area count as `skipped` (existing behaviour for
  failed tiles).
- New `PlacementFailure` / `CommandFailure` reasons: `OutsideHomeArea`, `InOtherHomeArea`, `NotDuringOpening`,
  `AlreadyPlaced`, `GameOver`.

### Checksum

`worldChecksum` feeds the opening phase, ticks left and placed flags, and the home areas.

### Render

- A `HomeAreaLayer` draws each area as a ring on the ground following the terrain height (a thin band or line loop
  sampled every few degrees with `groundHeightAt`), plus a very faint fill tint. The own area is a warm gold, other
  slots a muted red. During the opening the own ring is bright (gently pulsing is fine); afterwards it fades to faint.
  Disposed with the world like every layer.
- The camera starts focused on the own area's centre.

### UI

- An **opening panel** at the top centre during the opening: "Raise your castle" with three rows — Keep, Granary,
  Stockpile — each ticked once placed, and the time left as m:ss (turning red under 30 s). It hides when the phase
  becomes `'playing'`. On `'lost'` the existing defeat banner shows with "Your castle was not raised in time".
- The build bar greys out (disabled) every tool not allowed in the current phase; during the opening, the three
  allowed tools are highlighted. Demolish stays available.
- Placement failure messages in plain words, e.g.: "Build inside your home area", "Too close to another lord's
  castle", "Raise your castle first", "Already placed".
- Colours follow the project rules (`colors.css` variables for CSS; scene colours in `src/render/`).

## Constraints

- Layer, purity and style rules of `game-engine/AGENTS.md` (no `Math` beyond the allowed members in `src/sim/`, one
  class per file, files under ~150 lines, explicit modifiers and return types, doc comments, `as const` objects).
- New simulation rules are written test-first; tests use real worlds.
- No new dependencies.

## Left to the builder

- The exact candidate scoring and relaxation steps, as long as slot 0 always exists and a Keep, Granary and Stockpile
  fit in the clear core on every tested seed.
- How the ring is drawn (line loop, thin mesh band, or terrain-vertex tint), as long as it reads clearly from the
  default camera and follows the ground.
- Exact panel layout and wording, within the spirit above.
- Whether `Opening` and the area check live in new files or extend existing ones, within the file-size rule.
