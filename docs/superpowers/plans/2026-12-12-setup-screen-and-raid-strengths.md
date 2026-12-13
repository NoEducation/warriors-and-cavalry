# Setup screen and raider strengths — Implementation Plan (PR 1 of 3)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** "Play vs computer" and "Hold off raiders" open a setup screen with Easy / Medium / Hard and the map seed;
the raider level changes the waves; the computer level is chosen and carried, while the rival stays idle until PR 2.

**Architecture:** A `Level` type and frozen `RAID_STRENGTHS` live in `src/sim/` (the sim needs them and may depend on
nothing else); `MatchSetup.raidStrength` feeds `Army`'s `RaidSchedule`. `src/game/` reads and writes `?level=`, passes
the level through the loader and assembler, and keeps it for "New map". `src/ui/` gets a `LevelSwitch` and a
`SetupPanel`, which `StartMenu` shows in place of its main panel.

**Tech Stack:** TypeScript (strict), Vite, Vitest, Effect 4 (only where the launcher already uses it).

**Spec:** `docs/superpowers/specs/2026-12-12-computer-player-and-levels-design.md` (sections "What the player sees",
"Levels as data", "Raider strengths", order of work step 1).

## Global Constraints

- All paths are relative to `game-engine/`; run every `npm`/`npx` command there. Read `game-engine/AGENTS.md` first.
- Kebab-case file names; one class per file, about 150 lines at most; explicit `public`/`private`/`readonly`; explicit
  return types; a doc comment on every public method; no `enum` (use `as const`); no factory functions returning object
  literals.
- `src/sim/` purity: no `Math` member but `floor`, `sqrt`, `abs`, `min`, `max`, `imul`; no DOM, `Date`, `crypto`.
- Every player-facing word in `src/i18n/en/` and `src/i18n/pl/`; widgets bind text through their `TextScope`.
- CSS colours only as `var(--name)` from `src/ui/colors.css`.
- No new dependencies. No promises (`async`/`await`/`.then`) in `src/`.
- Medium raids must be today's raids tick for tick; every pinned checksum stays unchanged.
- Commits prefixed by area (`sim:`, `game:`, `ui:`, `i18n:`), no `Co-Authored-By` or tool attribution.
- Gate before the PR: `npm test` and `npm run build`, both green on the committed HEAD.

## Review Focus

1. A `?level=` value that is not `easy`/`medium`/`hard` (or `Hard`, or empty) → Medium, never a crash. Test in Task 2.
2. The language switched while the setup screen is open → every setup word changes in place; Back then reopening shows
   the new language too. Test in Task 4.
3. An invalid seed typed in the setup screen → hint shown, focus back on the field, nothing starts; Back and reopen keep
   the typed text. Test in Task 4.
4. "New map" after a Hard raiders game → the new world has Hard raids too (the level is kept like the game type). Test
   in Task 2 (launcher keeps `level`; assembler honours it).
5. A computer game on a map with one home area → a raiders world at Medium, whatever the computer level. Test in Task 2.

---

### Task 1: Levels and raider strengths in the simulation

**Files:**
- Create: `src/sim/level.ts`, `src/sim/raid-strength.ts`
- Modify: `src/sim/raid-schedule.ts`, `src/sim/army.ts`, `src/sim/world.ts`, `src/sim/match-setup.ts`,
  `src/sim/match-checksum.ts`
- Test: `tests/raid-strength.test.ts` (new), `tests/raid-schedule.test.ts`, `tests/match-checksum.test.ts`

**Interfaces:**
- Produces:
  - `src/sim/level.ts`: `export const LEVELS = Object.freeze(['easy', 'medium', 'hard'] as const); export type Level = (typeof LEVELS)[number];`
  - `src/sim/raid-strength.ts`:
    ```ts
    /** One raider level's waves: wave n has floor(n * sizeTimes / sizeOver) + sizePlus raiders, floor(n * archersTimes / archersOver) of them Archers. */
    export interface RaidStrength {
      readonly firstWaveTicks: number;
      readonly waveIntervalTicks: number;
      readonly sizeTimes: number; readonly sizeOver: number; readonly sizePlus: number;
      readonly archersTimes: number; readonly archersOver: number;
    }
    export const RAID_STRENGTHS: Readonly<Record<Level, RaidStrength>>; // frozen
    ```
    Values: easy `{4200, 2400, 2, 3, 1, 1, 3}`; medium `{COMBAT_CONFIG.firstWaveTicks, COMBAT_CONFIG.waveIntervalTicks, 1, 1, 1, 1, 2}`;
    hard `{2400, 1500, 3, 2, 2, 2, 3}` (field order as in the interface).
  - `waveSize(n: number, strength: RaidStrength = RAID_STRENGTHS.medium): number` and
    `waveArchers(n: number, strength: RaidStrength = RAID_STRENGTHS.medium): number` (stay in `raid-schedule.ts`;
    archers never exceed the size: `Math.min`).
  - `new RaidSchedule(strength: RaidStrength = RAID_STRENGTHS.medium)`; `RaidSchedule.strength` getter.
  - `new Army(world: ArmyHost, raidStrength: RaidStrength = RAID_STRENGTHS.medium)`; `sendWave` uses it.
  - `MatchSetup.raidStrength?: Level` (doc: default `'medium'`; only matters when `raids`).
  - `World.raidLevel: Level` getter (`setup?.raidStrength ?? 'medium'`).

- [ ] **Step 1: Write the failing tests**

`tests/raid-strength.test.ts`:
```ts
it('medium is today: n + 1 raiders, floor(n / 2) archers', () => {
  for (let n = 1; n <= 20; n++) {
    expect(waveSize(n, RAID_STRENGTHS.medium)).toBe(n + 1);
    expect(waveArchers(n, RAID_STRENGTHS.medium)).toBe(Math.floor(n / 2));
  }
  expect(RAID_STRENGTHS.medium.firstWaveTicks).toBe(COMBAT_CONFIG.firstWaveTicks);
  expect(RAID_STRENGTHS.medium.waveIntervalTicks).toBe(COMBAT_CONFIG.waveIntervalTicks);
});
it('easy waves are later and smaller, hard ones earlier and larger', () => {
  expect([1, 3, 6].map((n) => waveSize(n, RAID_STRENGTHS.easy))).toEqual([1, 3, 5]);
  expect([1, 3, 6].map((n) => waveSize(n, RAID_STRENGTHS.hard))).toEqual([3, 6, 11]);
  expect([1, 3, 6].map((n) => waveArchers(n, RAID_STRENGTHS.hard))).toEqual([0, 2, 4]);
  expect(RAID_STRENGTHS.easy.firstWaveTicks).toBe(4200);
  expect(RAID_STRENGTHS.hard.waveIntervalTicks).toBe(1500);
});
it('is frozen', () => { expect(Object.isFrozen(RAID_STRENGTHS.hard)).toBe(true); });
```
In `tests/raid-schedule.test.ts` add: `new RaidSchedule(RAID_STRENGTHS.hard)` after `keepBuilt()` returns wave 1 on tick
2400 (0 on every tick before) and wave 2 exactly 1500 ticks later.
In `tests/match-checksum.test.ts` add: two worlds from the same generated map with `raids: true`, one with
`raidStrength: 'medium'` and one without it, give equal checksums; one with `'hard'` gives a different checksum.
Follow the file's existing way of building a world with a match.

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run tests/raid-strength.test.ts tests/raid-schedule.test.ts tests/match-checksum.test.ts`
Expected: FAIL (module `raid-strength` not found, `RaidSchedule` takes no argument).

- [ ] **Step 3: Implement**

`level.ts`, `raid-strength.ts` as in Interfaces. `RaidSchedule` reads `firstWaveTicks`/`waveIntervalTicks` from its
strength instead of `COMBAT_CONFIG`. `Army` passes its strength to the schedule and to `waveSize`/`waveArchers`.
`World` builds `new Army(host, RAID_STRENGTHS[setup?.raidStrength ?? 'medium'])` and exposes `raidLevel`.
`feedMatch`: after the home areas and before the war part, `if (world.raidLevel !== 'medium') hash = feedInt32(hash, LEVELS.indexOf(world.raidLevel));`
and add that sentence to its doc comment.

- [ ] **Step 4: Run the new tests and the whole sim suite**

Run: `npx vitest run tests/raid-strength.test.ts tests/raid-schedule.test.ts tests/match-checksum.test.ts tests/raiders.test.ts tests/world-checksum.test.ts tests/sim-purity.test.ts`
Expected: PASS, pinned checksums unchanged.

- [ ] **Step 5: Commit**

```bash
git add src/sim tests/raid-strength.test.ts tests/raid-schedule.test.ts tests/match-checksum.test.ts
git commit -m "sim: easy, medium and hard raider strengths in the match setup"
```

### Task 2: The level in the URL, the match setup and "New map"

**Files:**
- Create: `src/game/level-choice.ts`
- Modify: `src/game/game-type.ts`, `src/game/world-assembler.ts`, `src/game/world-loader.ts`,
  `src/game/game-launcher.ts`
- Test: `tests/level-choice.test.ts` (new), `tests/game-type.test.ts`, `tests/world-assembler.test.ts`

**Interfaces:**
- Consumes: `Level`, `LEVELS` (Task 1); `MatchSetup.raidStrength`; `World.raidLevel`.
- Produces:
  - `parseLevel(search: string): Level`: the `level` query parameter when it equals one of `LEVELS` exactly, else `'medium'`.
  - `writeLevelToUrl(level: Level): void` (like `writeGameTypeToUrl`).
  - `setupTypeIn(search: string): GameType | null` in `game-type.ts`: the `mode` parameter when it is exactly
    `'computer'` or `'raiders'` (the types with a setup screen), else null.
  - `GAME_TYPES_WITH_SETUP: readonly GameType[]` = `['computer', 'raiders']` in `game-type.ts`.
  - `matchPlayers(type: GameType, homeAreaCount: number, level: Level = 'medium'): MatchPlayers`, where `MatchPlayers`
    gains `readonly raidStrength: Level`: `level` for a raiders game, `'medium'` for every other result (war, and the
    one-home-area fallback).
  - `WorldAssembler.assemble(result, openingTicks?, type?, homeSlot?, level: Level = 'medium')` and
    `WorldLoaderShape.load(params, onStage, type?, homeSlot?, level?: Level)`, passing the level on.
  - `GameLauncher.begin(seed: number, type: GameType, level: Level)`; launcher field `level: Level = 'medium'`, kept
    for "New map" like `gameType`; `begin` writes it with `writeLevelToUrl` for computer and raiders games.

- [ ] **Step 1: Write the failing tests**

`tests/level-choice.test.ts`:
```ts
it.each([['?level=easy', 'easy'], ['?level=hard', 'hard'], ['?level=medium', 'medium']])('reads %s', (search, level) => {
  expect(parseLevel(search)).toBe(level);
});
it.each(['', '?level=', '?level=Hard', '?level=extreme', '?level= hard'])('falls back to medium for %j', (search) => {
  expect(parseLevel(search)).toBe('medium');
});
```
`tests/game-type.test.ts`: update the existing `matchPlayers` expectations with `raidStrength: 'medium'`, and add
`matchPlayers('raiders', 2, 'hard')` → `{ players: [0], raids: true, raidStrength: 'hard' }`;
`matchPlayers('computer', 1, 'hard')` → `{ players: [0], raids: true, raidStrength: 'medium' }`;
`matchPlayers('computer', 2, 'hard').raidStrength` → `'medium'`;
`setupTypeIn('?mode=raiders')` → `'raiders'`, `setupTypeIn('?mode=online')` → null, `setupTypeIn('')` → null.
`tests/world-assembler.test.ts`: `assemble(result([AREA]), 1800, 'raiders', 0, 'hard').world.raidLevel` → `'hard'`;
`assemble(result([AREA, AREA_1]), 1800, 'computer', 0, 'easy').world.raidLevel` → `'medium'`.

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run tests/level-choice.test.ts tests/game-type.test.ts tests/world-assembler.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement** as in Interfaces. In `game-launcher.ts`, `loadWorld` passes `this.gameType, 0, this.level`
  to `loader.load`; `begin` sets `this.level` next to `this.gameType`. (The menu still calls the old two-argument
  `onStart` until Task 5: pass `'medium'` there for now.)

- [ ] **Step 4: Run the tests and the type check**

Run: `npx vitest run tests/level-choice.test.ts tests/game-type.test.ts tests/world-assembler.test.ts tests/idle-rival.test.ts` then `npx tsc --noEmit`
Expected: PASS, no type errors.

- [ ] **Step 5: Commit**

```bash
git add src/game tests/level-choice.test.ts tests/game-type.test.ts tests/world-assembler.test.ts
git commit -m "game: the level travels in the URL and the match setup, and New map keeps it"
```

### Task 3: Setup screen words in English and Polish

**Files:**
- Modify: `src/i18n/en/menu.ts`, `src/i18n/pl/menu.ts`
- Test: the existing `tests/player-text.test.ts` and type check (the Polish file is typed with the English shape)

**Interfaces:**
- Produces `m.menu.setup`:
  ```ts
  setup: {
    computerLevel: 'Computer', raiderLevel: 'Raider waves',
    levels: { easy: 'Easy', medium: 'Medium', hard: 'Hard' },
    computerHints: { easy: 'Slow to build, attacks in small groups', medium: 'A full castle, steady attacks, defends its Keep', hard: 'Fast and walled, strikes your farms and woodcutters first' },
    raiderHints: { easy: 'Later, smaller waves', medium: 'The waves as they have always come', hard: 'Early, large waves with many archers' },
    start: 'Start', back: 'Back',
  },
  ```
  Polish: `computerLevel: 'Komputer'`, `raiderLevel: 'Fale najeźdźców'`, levels `'Łatwy' / 'Średni' / 'Trudny'`,
  computerHints `'Buduje powoli, atakuje małymi grupami'` / `'Pełny zamek, regularne ataki, broni Twierdzy'` /
  `'Szybki i za murami, najpierw uderza w twoje farmy i drwali'`; raiderHints `'Późniejsze, mniejsze fale'` /
  `'Fale takie jak zawsze'` / `'Wczesne, duże fale z wieloma łucznikami'`; `start: 'Rozpocznij'`, `back: 'Wstecz'`.
  The titles reuse `m.menu.entries.computer` / `m.menu.entries.raiders`.

- [ ] **Step 1: Add both entries.**
- [ ] **Step 2: Run** `npx tsc --noEmit` and `npx vitest run tests/player-text.test.ts` → PASS.
- [ ] **Step 3: Commit** `git commit -m "i18n: setup screen words in English and Polish" -- src/i18n/en/menu.ts src/i18n/pl/menu.ts`

### Task 4: The level switch and the setup panel

**Files:**
- Create: `src/ui/level-switch.ts`, `src/ui/setup-panel.ts`
- Modify: `src/ui/ui.css` (and `src/ui/colors.css` only if a new colour is needed)
- Test: `tests/setup-panel.test.ts` (new; reuse the `FakeElement` document stand-in of `tests/start-menu.test.ts`,
  moving it to `tests/fake-dom.ts` so both tests share it)

**Interfaces:**
- Consumes: `Level`, `LEVELS`; `m.menu.setup` (Task 3); `TextScope`, `TextPick`; `iconSvg('dice')`.
- Produces:
  - `class LevelSwitch` — `constructor(parent: HTMLElement, texts: TextScope, label: TextPick, hints: (m: Messages) => Record<Level, string>, initial: Level)`;
    `get value(): Level`; `focus(): void`. A `role="radiogroup"` with three `role="radio"` buttons
    (`aria-checked`), ArrowLeft/ArrowRight (and Up/Down) move the choice; the hint line under it shows the chosen
    level's hint.
  - `interface SetupChoice { readonly seed: number; readonly level: Level }`
  - `interface SetupPanelOptions { readonly title: TextPick; readonly levelLabel: TextPick; readonly hints: (m: Messages) => Record<Level, string>; readonly level: Level; readonly seedText: string; readonly parseSeed: (text: string) => number | null; readonly randomSeed: () => number; readonly texts: TextScope; readonly onStart: (choice: SetupChoice) => void; readonly onBack: (seedText: string) => void }`
  - `class SetupPanel` — `constructor(parent: HTMLElement, options: SetupPanelOptions)` builds a
    `form.setup-panel.plaque`: title, level switch, the seed line and dice (moved from `StartMenu.seedLine`, same
    classes), the hint line, Back and Start buttons; Start is focused. `remove(): void` takes it off the page.
    Submit or Enter in the seed field → valid seed: `onStart({ seed, level })`; invalid: hint `m.menu.seedHint`, focus
    the field. Back button or Escape → `onBack(current seed text)`.

- [ ] **Step 1: Write the failing tests** in `tests/setup-panel.test.ts`:
  - `starts with the chosen level and seed`: Start clicked → `onStart` called once with `{ seed: 482913, level: 'hard' }` for options `level: 'hard', seedText: '482913'`.
  - `arrow keys move the level`: from `'medium'`, ArrowRight → `value === 'hard'`; ArrowRight again stays `'hard'`; ArrowLeft twice → `'easy'`.
  - `an invalid seed shows the hint and does not start`: seed text `'abc'`, Start → `onStart` not called, hint text equals `EN.menu.seedHint`.
  - `Back hands back the typed seed`: seed text set to `'77'`, Escape → `onBack('77')`.
  - `follows the language`: built in English, `translator.setLanguage('pl')` → the hard button reads `'Trudny'`, the title reads `PL.menu.entries.computer`.
- [ ] **Step 2: Run** `npx vitest run tests/setup-panel.test.ts` → FAIL (module not found).
- [ ] **Step 3: Implement** both classes and the `.setup-panel`, `.level-switch` styles in `ui.css` in the start
  screen's plaque look (gold trim on the chosen level, visible focus ring, same font as `.start-panel`).
- [ ] **Step 4: Run** `npx vitest run tests/setup-panel.test.ts tests/start-menu.test.ts tests/player-text.test.ts tests/file-names.test.ts` → PASS.
- [ ] **Step 5: Commit** `git add src/ui tests/setup-panel.test.ts tests/fake-dom.ts tests/start-menu.test.ts && git commit -m "ui: level switch and setup panel with the map seed"`

### Task 5: The start menu opens the setup screen

**Files:**
- Modify: `src/ui/start-menu.ts`, `src/game/game-launcher.ts`, `src/game/game-type.ts` (entry setups)
- Test: `tests/start-menu.test.ts`

**Interfaces:**
- Consumes: `SetupPanel`, `SetupChoice` (Task 4); `parseLevel`, `setupTypeIn`, `GAME_TYPES_WITH_SETUP` (Task 2).
- Produces:
  - `MenuEntry<T>` gains `readonly setup: { readonly levelLabel: TextPick; readonly hints: (m: Messages) => Record<Level, string> } | null`
    (computer: `m.menu.setup.computerLevel` / `computerHints`; raiders: `raiderLevel` / `raiderHints`; online: null).
  - `StartMenuOptions<T>`: drop `focused`'s seed-field role; replace `onStart: (seed, type)` with
    `onStart: (type: T, choice: SetupChoice | null) => void` (null for an entry without setup); add
    `initialLevel: Level` and `openSetup: T | null` (open that entry's setup at once).
  - Pressing an entry with a setup hides the main `form.start-panel` (`hidden = true`) and shows a `SetupPanel` built
    from the entry (title = entry label), the current seed text and level; Back removes the panel, shows the main form
    again and focuses that entry, keeping the typed seed text and the chosen level for the next opening. Pressing an
    entry without a setup calls `onStart(type, null)` at once. The main panel no longer has a seed line.
  - Launcher: `initialLevel: parseLevel(location.search)`, `openSetup: setupTypeIn(location.search)`;
    `onStart: (type, choice) => begin(choice?.seed ?? onlineSeed, type, choice?.level ?? 'medium')`, where `onlineSeed`
    is `parseSeed(location.search)` when the URL has a `seed` parameter, else `randomSeed()`.

- [ ] **Step 1: Update and add tests** in `tests/start-menu.test.ts`:
  - `has no seed line on the main panel`: no element with class `seed-line` inside `.start-panel`.
  - `computer opens its setup`: clicking the computer entry → `.start-panel` hidden, a `.setup-panel` shown; its Start
    → `onStart('computer', { seed: <initialSeed>, level: 'medium' })`.
  - `online starts at once`: clicking online → `onStart('online', null)`, no setup panel.
  - `Back returns to the menu`: open raiders setup, Back → `.start-panel` shown, raiders entry focused, no `.setup-panel`.
  - `a link opens the setup`: `openSetup: 'raiders', initialLevel: 'hard'` → setup panel shown with `'hard'` chosen.
  - Remove or rewrite the old tests about the seed field on the main panel and Enter starting the focused entry.
- [ ] **Step 2: Run** `npx vitest run tests/start-menu.test.ts` → FAIL.
- [ ] **Step 3: Implement** the menu and launcher changes as in Interfaces.
- [ ] **Step 4: Run** `npx vitest run tests/start-menu.test.ts tests/game-type.test.ts tests/setup-panel.test.ts` and `npx tsc --noEmit` → PASS.
- [ ] **Step 5: Commit** `git add src tests && git commit -m "ui: Play vs computer and Hold off raiders open the setup screen"`

### Task 6: See it work, run the gate, open the PR

- [ ] **Step 1:** Start the dev server with `preview_start` (the config in `.claude/launch.json`) and check in the
  browser pane: the main panel has three entries and no seed line; each of computer and raiders opens its setup; level
  switch and dice work; Escape goes back; EN ↔ PL changes the setup words in place; Start on raiders Hard puts
  `?level=hard&mode=raiders` in the URL and `__debug.world.raidLevel === 'hard'`; reloading that URL opens the raiders
  setup with Hard chosen; "Play online" (with the server off) stays disabled. Take a screenshot of the setup screen for
  the PR.
- [ ] **Step 2:** Run the gate on the committed HEAD: `npm test` then `npm run build`. Expected: both pass.
- [ ] **Step 3:** Open the PR with the `pr-description` skill (no tool attribution).
