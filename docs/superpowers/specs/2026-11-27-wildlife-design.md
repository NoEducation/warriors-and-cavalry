# Wildlife: deer, wolves and birds

## Why

The owner: "I want to introduce animals to the world to be more live … just in the background like birds and deer or
wolf. Just for now they will only live and move." The island has terrain, trees, mist and the player's camp, but
nothing else moves. Animals make it feel inhabited. The owner chose to put deer and wolves **in the simulation** so
that later features (hunting, wolves attacking peasants, animals as a food source) can build on them.

## Goals

- **Deer** graze in small herds and **wolves** roam in packs over the island's open ground, walking the tile grid like
  peasants do.
- They are part of the deterministic world: placed from the seed when the map is built, moved only by `World.tick()`,
  per-tick loops in ascending id order, integer maths, and included in the world checksum.
- They keep clear of the camp: they don't choose goals near buildings, and walk away when a building goes up next to
  them.
- **Birds** fly in small flocks over the forests as a render-only layer.
- Animals are drawn as low-poly shapes built in code, with a walking and a grazing pose.

## Non-goals (later)

- Hunting, hunters' huts, meat or hides as resources.
- Wolves attacking deer, peasants or soldiers; soldiers or raiders attacking animals. Animals have no hit points yet.
- Births, deaths, herds growing or migrating across the map, seasons.
- Selecting, clicking, hovering or an info panel for animals.
- Animals fleeing from peasants, soldiers or raiders. Only buildings scare them for now.
- Birds in the simulation, birds landing on buildings, sound.

## Anti-goals

- Animals that make two equal worlds differ (any float in their state, `Math.random`, wall-clock time, or order that
  depends on render).
- Animals that get in the way of the game: blocking building placement, peasants, units or paths, or being targeted by
  soldiers and raiders.
- Animals that make the simulation noticeably slower. Wandering must stay cheap on the largest map.

## Owner decisions

| Question | Answer |
| --- | --- |
| Where deer and wolves live | In the simulation, as a new system of their own (approach A below). |
| Birds | Render-only flocks, not in the simulation. |
| Behaviour for now | Only live and move. No interaction with the economy or combat. |
| Animals walled in (no gate passing, no dying) | Stay and graze: wander the space they have, drop shyness when no goal far enough from buildings fits, and back off their retries so they cost almost nothing. |

## Approaches

- **A. A new `Wildlife` system next to `Army` and `Population` (chosen).** Animals are their own records implementing
  `Walker`, moved by `StepWalker`, with wander decisions drawn from `hash2`. It stays separate from combat, so hunting
  or attacks can be added later on purpose.
- **B. Animals as a third side inside `Army`.** This would reuse hit points and targeting, but soldiers and raiders
  target any other side today, so they'd fight deer at once. Every targeting rule would need exceptions. Rejected.
- **C. Like A, with birds simulated too.** Free flight needs a second movement model in the sim with integer maths
  only, and no gameplay reads it. Rejected; birds are render-only.

## Design

### Simulation (`src/sim/`)

- **`AnimalKind`**: `{ Deer: 1, Wolf: 2 } as const`, with a frozen `ANIMAL_KINDS` table holding per kind: name, group
  size range, straight and diagonal step ticks (deer slower than wolves while wandering), rest range in ticks between
  walks, roam radius, and how many tiles they keep from buildings (`shyness`). Wolves walk more, rest less, roam wider
  and keep further from the camp.
- **`Animal`**: a mutable record implementing `Walker` (the same walking fields as `Unit` and `Peasant`), plus `kind`,
  `groupId` (the id of the group's leader), `restTicks`, and the walk's `goalTx`/`goalTy`. Everyone outside the
  `Wildlife` system sees an `AnimalView`.
- **Ids**: animals get ids from their own counter, starting at 1, never reused. They are not `MapObject`s: they don't
  stand in the `ObjectIndex` and don't block anything.
- **`Wildlife`**: owns the animals and a `StepWalker`. `tick()` runs every animal in ascending id order:
  1. When it's resting, count `restTicks` down.
  2. When it stands too close to a building (its kind's `shyness`, in `max(|dx|, |dy|)` tiles), or its walk is
     done and rest is over, pick a new goal and walk there.
  3. When the next step is blocked (built over since the search), search again.
  4. Otherwise advance the step.
- **Picking a goal**: random numbers come from `hash2(seed ^ WILDLIFE_SALT, id, tick + n)`, where `n` counts retries.
  - The leader of a group picks a tile within its kind's roam radius of where it stands.
  - Followers pick a tile within 2 tiles of the leader's current goal, or of the leader itself when it isn't walking,
    so the group stays together.
  - A goal must be a Grass or Sand ground tile, empty of objects (trees allowed around it), and at least `shyness`
    tiles from every building.
  - Up to a few tries per decision. When no try passes the shyness test, it tries again ignoring shyness, so a
    walled-in or crowded-in animal still wanders the space it has. When even that fails, or the path search fails, it
    rests again with a wait that doubles on each failure (capped, reset by a successful walk). Being too close to a
    building only starts a new decision while the last one succeeded, so a trapped animal doesn't search every tick.
  - Path searches use a small `maxExpanded` (a few hundred tiles), so a far or walled-off goal fails cheaply.
- **Walking rules**: Ground walk class only. Animals never climb stairs, walk walls or pass gates. They use the
  world's normal walk classes, so buildings and trees block them as they block peasants. An animal whose tile is
  built over may step off it, as peasants do.
- **Step ticks**: `StepWalker` takes its step ticks from `POPULATION_CONFIG` today. The builder adds a way for a
  caller to give its own straight and diagonal step ticks, so animals walk at their kind's pace without changing
  peasants.
- **Placement** (`WildlifePlacer`, called from `MapGenerator.buildWorld` after the trees, so the worker-built and
  directly built worlds stay equal): the group count scales with the island's Grass area (roughly one deer herd per
  600 Grass tiles and one wolf pack per 2,500, at least one of each when the land allows). Group centres are picked
  from the seed on Grass tiles, spaced apart from each other. Members stand on free ground tiles around the centre.
  The values live in a frozen `WILDLIFE_CONFIG`.
- **World API**: `World.animals(): Iterable<AnimalView>` in ascending id order. `World.spawnAnimal(kind, tx, ty, groupId)`
  is for the map generator and test scenarios only, like `spawn` and `spawnUnit`. `World.tick()` runs `wildlife.tick()`
  after the army.
- **Checksum**: `worldChecksum` feeds, after the army, every animal in id order (id, kind, group id, tx, ty, nextTx,
  nextTy, step progress, step ticks, rest ticks, failure count, goal, path index, the tiles ahead on its path), then the next animal
  id. A `feedAnimals` helper in its own file keeps `worldChecksum.ts` short.

### Rendering (`src/render/`)

- **`AnimalLayer`** (a `WorldLayer` in `WorldView`, after the peasants): draws each animal one tick behind the sim,
  interpolated between ticks like `PeasantLayer`. It uses one instanced mesh per body part (body, neck/head, legs,
  antlers, tail), and grows when needed.
  - A deer is brown with a pale tail, and leaders and some others get antlers. A wolf is grey, lower and longer.
  - A walking pose swings the legs. A resting pose lowers the deer's head to graze, and a wolf sometimes sits.
  - Animals face the way they walk and stand on the ground height (`walkHeight` / `groundHeightAt`).
- **`BirdFlocks`** (a `WorldLayer` like `MountainMist`, render-only): a few flocks of 4–8 small dark birds. They're
  placed from the map seed over forested areas. Each flock circles a wandering centre point with flapping wings,
  advanced by wall-clock time (capped per frame), and now and then glides down into the treetops for a few seconds
  and lifts off again. It never reads or changes the simulation beyond the map and trees at creation.
- Everything is disposed on "New map", like the other layers.

### Tests (`tests/`, test-first for the sim)

- Placement: equal seeds give equal animals. Animals stand on free Grass/Sand tiles. Herds and packs are spaced apart.
- Wander: after many ticks animals have moved, stay on ground tiles and stay near their group.
- Shyness: an animal next to a newly placed building walks to at least `shyness` tiles away.
- Determinism: two worlds from one seed, given the same commands, have equal checksums after N ticks, and the checksum
  changes when an animal moves.
- Animals never block placement, peasants or units.
- Render: the layers build real geometry in Node and dispose it.
- `simPurity` and `layers` tests keep passing.

## Calls made while writing this (not asked of the owner)

- **What scares them:** every object of a `buildable` kind, walls, gates, towers and stairs included, from the moment
  it's placed. Trees and stumps don't.
- **Walk classes:** animals get their own walk-class function, the way raiders have one. It treats Stairs, Top and
  Gate tiles as blocked, because the world's Ground mode would let them onto wall tops.
- **Random draws:** the retry counter is mixed into the hash input separately from the tick, so retries don't reuse
  the next tick's numbers.
- **Checksum:** nothing outside the tests reads today's checksum values (no saves, replays or server). The pinned
  value in `tests/worldChecksum.test.ts` is only a regression guard and gets updated in the same commit.

## Left to the builder

- Exact config values (step ticks, rest ranges, radii, counts, colours, mesh proportions), tuned by eye in the game.
- How `StepWalker` takes per-caller step ticks.
- How groups are spaced and how followers keep a spread instead of piling onto one tile.
- The bird flight curves and landing timing.
