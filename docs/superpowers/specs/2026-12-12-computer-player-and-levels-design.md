# A thinking computer player, three levels, and a setup screen

Date: 2026-12-12
Status: draft for the owner's approval.
Builds on: `2026-12-04-computer-opponent-design.md` (players, owners, the inbox; its step 3, the computer player, is
what this design delivers, with approach C below replacing its approach A), `2026-12-10-start-screen-design.md` (the
start screen), `2026-11-27-combat-design.md` (raider waves).

## Why

"Play vs computer" today puts an idle rival on the map: `IdleRival` (`src/game/idle-rival.ts`) places a Keep, Granary
and Stockpile for slot 1 and nothing more. The owner wants a real opponent that thinks: it builds, gathers, plans, raises
an army and strikes. The player chooses how hard it is: **Easy, Medium or Hard**, clearly different from each other.
"Hold off raiders" gets the same kind of choice for the strength of the waves. The aim is a single-player game worth
replaying, where the player picks the challenge.

## Goals

1. **A computer player** in `src/ai/` that plays slot 1 in a "Play vs computer" match: goes through the opening, builds
   an economy, trains soldiers, defends, and attacks until one side's Keep falls.
2. **Three computer levels**, Easy, Medium, Hard, that differ clearly in how well it plays, never in cheating.
3. **Three raider strengths**, Easy, Medium, Hard, for "Hold off raiders". Medium is today's waves.
4. **A setup screen.** Pressing "Play vs computer" or "Hold off raiders" in the start menu opens a setup panel with the
   level (or wave strength) and the map seed, and Start and Back. The seed line leaves the main menu.
5. Built so that **more players, more computer players and teams** can come later without rewriting the computer.

## Non-goals (this stage)

- More than two players in a match, teams, alliances, several computer players. The match is 1 v 1.
- Knights, the Blacksmith and the Armourer: they are not in the game yet. The computer trains Spearmen and Archers;
  using Knights is a later advisor value once they land.
- A computer player in online matches. Online stays human v human.
- A level choice inside the online lobby, saving levels between visits (beyond the URL), statistics, achievements.

## Anti-goals

- **A computer that cheats**: free or extra resources, faster production, building outside its area, skipping the
  opening, acting through anything but commands from the inbox. Hard is harder because it plays better.
- Easy that a beginner can't beat, or Hard that a beginner beats without trying.
- A computer that stalls: stops building, never attacks, or stands forever in front of a wall.
- Results that differ between two runs of the same seed, level and player commands: the computer uses no
  `Math.random`, wall-clock time or unordered iteration.
- "Hold off raiders" at Medium playing any differently from today.
- A noticeably slower frame: one think stays cheap (bounded tile searches, spread over ticks).

## Owner decisions

| Question | Answer |
| --- | --- |
| How many opponents | One computer opponent now. More players and computers, bound into teams, later. |
| Levels | Easy, Medium, Hard for the computer; Easy, Medium, Hard for raider waves. |
| Where the choice is made | A setup screen opened by "Play vs computer" and by "Hold off raiders", holding the level and the map seed. |
| How the computer thinks | Approach C: a scripted opening per level, then needs-driven advisors. |
| The design sketched in chat (levels, raiders, menu) | Approved: "its sounds right". |
| Who signs off the feel of the levels | The owner, after merging: the computer's PRs merge when their tests and the gate pass; the owner tunes the level numbers in follow-ups while playing. |

## Approaches (how the computer thinks)

- **A. A fixed script per level**: a build list and attacks at set times and sizes. Easiest to tune, but it does not
  adapt and is learned in two games; it works against "thinks and plans".
- **B. Needs-driven throughout**: every think it scores its needs and acts on the most urgent; it attacks when it judges
  it can win. Adapts well, but the opening comes out clumsy and Easy is hard to keep easy.
- **C. Scripted opening, then needs-driven advisors (chosen).** A short fixed opening per level makes the first minutes
  reliable and the levels distinct; then small advisors (economy, builder, army, war) act on needs. A level is a set of
  values. New tricks (Knights, team play) come as new advisors or values.

## Design

### What the player sees

**Start menu.** The three entries stay as they are: Play vs computer, Hold off raiders, Play online. The seed line and
dice leave the main panel.

**Setup screen.** Pressing Play vs computer or Hold off raiders replaces the menu panel (same plaque, same corner) with:

```
 ┌─ Play vs computer ─────────────┐
 │  Computer                      │
 │  [ Easy ] [■Medium■] [ Hard ]  │
 │  A short line about the level  │
 │                                │
 │  Map seed  482913  [dice]      │
 │  (invalid-seed hint)           │
 │                                │
 │  [ Back ]          [▶ Start ]  │
 └────────────────────────────────┘
```

- For raiders the title is "Hold off raiders" and the row is "Raider waves".
- The level row is a three-button switch (radio group, arrow keys move it); Medium is chosen unless the URL says
  otherwise. Under it one short line says what the level means (e.g. Easy: "Slow to build, attacks in small groups").
- Start (the focused button; Enter in the seed field starts too) loads the game. Back (and Escape) returns to the
  main panel.
- **Play online** still opens the lobby at once. With no seed field on the main panel it offers the URL's seed if there
  is one, else a random seed, as the first seed for a new lobby (the lobby already lets it be changed).
- The URL gets `?seed=…&mode=computer&level=hard`; a link opens the setup screen with them filled in. "New map" keeps
  the game type and level.
- All new words have English and Polish entries in `src/i18n/{en,pl}/menu.ts`.

**In the game.** Nothing new is needed on the HUD for the level. (Builder's call: the level may show next to the
opponent's name in the outcome banner.)

### Levels as data

- `Level` (`'easy' | 'medium' | 'hard'`), an `as const` list with the parse and URL helpers next to `GameType` in
  `src/game/`.
- `MatchSetup` (sim) gains `raidStrength: Level` (default `'medium'`). The computer's level is not simulation state:
  the computer lives outside `src/sim/` and acts through commands, so the sim never needs it.
- `World` reads raid strength from `RAID_STRENGTHS[level]` in a frozen sim config. Raid strength feeds the match
  checksum only when it is not Medium (designer's call), so every pinned checksum, online ones included, stays as it
  is; online matches have no raids and always use Medium.
- **A map with room for one castle** (rare: `minSpacing` normally gives two home areas): "Play vs computer" falls back
  to a raiders game, as `matchPlayers` does today, at Medium strength (designer's call).

### Raider strengths

Today (`raid-schedule.ts`, `COMBAT_CONFIG`): first wave 3000 ticks after a Keep stands, then every 1800 ticks; wave n has
`n + 1` raiders, `floor(n / 2)` of them Archers. These become the Medium values.

| | First wave | Between waves | Raiders in wave n | Archers in wave n |
| --- | --- | --- | --- | --- |
| Easy | 4200 (7 min) | 2400 (4 min) | `floor(n * 2 / 3) + 1` | `floor(n / 3)` |
| Medium (today) | 3000 | 1800 | `n + 1` | `floor(n / 2)` |
| Hard | 2400 (4 min) | 1500 (2.5 min) | `floor(n * 3 / 2) + 2` | `floor(n * 2 / 3)` |

`waveSize` and `waveArchers` take the strength's numbers; the first numbers are a starting point, tuned by playing.
Medium must reproduce today's waves tick for tick: existing raid and checksum tests stay green unchanged.

### The computer player (`src/ai/`)

`src/ai/` keeps the simulation purity rules (`tests/sim-purity.test.ts` scans only `src/sim/` today and is extended to
`src/ai/` with the first AI code; the layer test already covers its imports):
no `Math.random`, `Date`, DOM or `three`; it depends only on `src/sim/`. Randomness comes from a generator seeded with
the map seed and the slot (`rng.ts`).

**Running it.**
- `ComputerPlayer` (one per computer slot) is created by `Game` in place of `IdleRival` for a computer match, with its
  slot and level profile. `IdleRival` is removed.
- It thinks on fixed simulation ticks, not frames: before each tick whose `tickCount % profile.thinkTicks` equals its
  slot's offset, `Game` calls `think(world)` and submits the returned commands through the inbox as its slot. Pause,
  speed and the background clock affect it exactly like the rest of the simulation, and the same seed, level and
  player commands give the same match.
- `think` reads the world only through its public read-only views (`economyOf`, `populationOf`, `soldiersOf`,
  `objects`, `units`, `canPlace`, `previewWallLine`, `openingOf`, `homeAreas`, `outcome`, …). It keeps its own
  memory between thinks (plans, claimed sites, the current attack), never a reference to the world.
- **Fair sight.** There is no fog of war, so the computer may look at the whole map, as a human can by moving the
  camera. It never reads anything a human cannot see on screen (other players' stock amounts, queues, peasant jobs,
  the rng state). It may estimate an enemy's strength from the enemy units and buildings it can see.
- **Enemies.** Everything the computer targets comes from one helper, `enemiesOf(slot)`: today every other playing
  slot; with teams later, every slot not on its team. No advisor compares slots itself.

**The brain: an opening, then advisors.** One think runs, in order:

1. **Opening** (only until its steps are done): the level's fixed list, e.g. Keep, Granary, Stockpile, Woodcutter hut
   × 2, Wheat farm, Quarry, Hovel. Each step is placed by the builder (below) as soon as it can be afforded. The
   opening must finish well within the opening time on every tested seed; a step that cannot be placed (no quarry
   ground near) is skipped after a few tries, never blocking the rest.
2. **Economy advisor**: compares stock and income of wood, stone, food and iron against what the plan needs next
   (buildings wanted, soldiers wanted) and asks the builder for the gathering building of the scarcest resource; asks
   for a Hovel when peasants are short for the jobs; asks for storage (Stockpile, Granary) when a resource is near its
   cap. It rebuilds destroyed economy buildings.
3. **Builder**: turns requests into `placeBuilding` (and, on Hard, `placeWallLine`) commands. It searches tiles in a
   fixed order (rings out from the Keep for home buildings; out from the nearest trees, quarry ground or iron ore for
   gathering ones), checks each with `canPlace` for its slot, and caps the tiles tried per think
   (`AI_CONFIG.siteTriesPerThink`). A search may continue next think. At most `profile.buildsPerThink` placements per
   think.
4. **Army advisor**: builds a Barracks (more on higher levels) and keeps training to the level's wanted army size and
   Spearman/Archer mix whenever it can afford it and has soldier room. **Defence:** when enemy units are inside its
   home area, its idle home soldiers (and, if the Keep is hit, the field army) attack them.
5. **War planner**: decides when and where to strike.
   - It compares its field army with the enemy soldiers it can see near the target (a strength score per unit kind:
     hit points × damage per tick). It attacks when its army reaches `profile.attackMinSoldiers` *and* its score is at
     least `profile.attackMargin` times the enemy's, or when `profile.attackDeadlineTicks` have passed since the last
     attack (so it never stalls).
   - Target choice by level: Easy and Medium go for the nearest enemy buildings and then the Keep; Hard first raids
     exposed economy (woodcutters, farms, quarries and mines outside walls), then the Keep.
   - It sends soldiers with `orderAttack` (a unit or a building), keeps `profile.homeGuard` soldiers at home, regroups
     at a gathering point before setting out, and pulls back when the attack is losing (its score falls below
     `profile.retreatBelow` of the enemy's). Hard may split the army into two groups attacking from different sides.
   - Walls in the way are handled by the existing break-through rule (`Breach`), so the computer never stalls at a
     wall.
6. **Walls (Hard only)**: once its economy and first army stand, it rings its Keep and storage with a wall line, with a
   Gate on the side facing the enemy and two Towers, and later Archers on the towers. A wall plan that cannot be placed
   is dropped, never retried forever.

**Profiles (`AI_CONFIG.levels`, frozen).** The first values, to be tuned by playing:

| | Easy | Medium | Hard |
| --- | --- | --- | --- |
| Think every | 30 ticks (3 s) | 20 ticks (2 s) | 10 ticks (1 s) |
| Placements per think | 1 | 1 | 2 |
| Opening | short, slow (one woodcutter, one farm) | the standard list | the standard list, a second farm and quarry early |
| Barracks | 1 | 1 | 2 |
| Wanted army | 8 | 14 | 24 |
| Spearmen : Archers | 3 : 1 | 2 : 1 | 1 : 1 |
| First attack no sooner than | minute 10 | minute 7 | minute 5 |
| Attack when | 6 soldiers and 1.5 × the enemy | 8 soldiers and 1.2 × | 8 soldiers and 1.0 × |
| Attack at the latest every | 6 min | 4 min | 3 min |
| Home guard | 2 | 3 | 4 |
| Pulls back | never (fights to the last) | below 0.6 × | below 0.8 × |
| Raids your economy first | no | no | yes |
| Two-sided attacks | no | no | yes |
| Walls and towers | no | no | yes |
| Rebuilds what it loses | slowly (economy only) | yes | yes, at once |

**Pacing targets** (the owner checks them by playing after the merge; the tests prove only the order of the levels and
the behaviour listed under Testing). Easy: a beginner who builds a Barracks wins in about 20 minutes. Medium: a player who knows the game
wins, but must defend. Hard: an experienced player needs walls or a strong army and can lose.

### Testing

- **Sim, test-first**: raid strengths (Easy and Hard wave sizes and timings; Medium equal to today), `raidStrength` in
  the match setup and checksum, every existing raid and checksum test unchanged.
- **AI, in `tests/` with a real world**, for each level on several seeds:
  - it finishes the opening in time;
  - it has a Barracks and soldiers by a set tick, and its army keeps growing;
  - it attacks the enemy's buildings by a set tick (with an idle opponent);
  - it rebuilds a destroyed building (Medium, Hard);
  - Hard places a wall ring;
  - two runs from the same seed and level give the same world checksum (determinism);
  - one think stays under a time budget on a full map (a coarse check, not a benchmark).
- **Headless matches**: Hard v Easy on a few seeds ends with Hard winning within a tick limit; Medium v Easy wins more
  often than not across the seeds. This proves the levels are ordered and the whole loop works. They take minutes, so
  they run only when asked (an environment variable, like the replay test's `MATCH_LOG`), not in `npm test`
  (designer's call); the gate keeps the short per-level tests above.
- **Menu (pure parts)**: level and URL parsing, the setup screen's choices and seed handling, Back and Start.

### Suggested order of work (separate PRs)

1. **Setup screen and raider strengths**: the setup panel, seed moved, `level` in the URL, `raidStrength` in the sim.
   The computer level is chosen but the rival stays idle.
2. **The computer player at Medium**: `src/ai/`, opening, economy, builder, army and war planner; `IdleRival` goes.
3. **Easy and Hard**: profiles, Hard's economy raids, two-sided attacks and walls; tuning by playing; headless matches.

## Constraints

- `AGENTS.md` and `game-engine/AGENTS.md`: layers, simulation purity for `src/sim/` and `src/ai/`, kebab-case files,
  one class per file under about 150 lines, config objects, both languages for every visible word, no new
  dependencies, the gate (`npm test`, `npm run build`) before a PR.
- The world changes only through commands in the inbox; the computer is no exception.
- Online matches are unchanged; the backend server is untouched (raid strength and levels are local single-player
  choices).

## Left to the builder

- The exact module split in `src/ai/` (one class per advisor is the expectation), the strength score's details, how the
  builder's search is spread across thinks, the gathering point, and how Hard's wall ring is shaped from
  `previewWallLine`.
- The exact level descriptions' wording, the setup screen's CSS within the start screen's plaque style.
- The final numbers in both tables, within the pacing targets.
