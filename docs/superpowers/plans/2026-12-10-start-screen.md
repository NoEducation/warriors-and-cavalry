# Start Screen Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the centred start panel with a four-zone, heraldic-plaque start screen over a slowly turning 3D showcase map.

**Architecture:** The page gets one `PixelRenderer`, created on first use by a `PageRenderer` and shared by a new `MenuBackdrop` (showcase world, orbiting camera, own frame loop, run as an interruptible Effect fiber) and the `Game`. `StartMenu` is rebuilt into four zones whose menu entries start a game type at once; the corners (title, player, chronicle) live in their own file. Styling is CSS in `ui.css` with colours in `colors.css`; icons are drawn in code.

**Tech Stack:** TypeScript, three.js, Effect 4 (`effect/Effect`, `effect/Fiber`), Vitest, Vite.

**Spec:** `docs/superpowers/specs/2026-12-10-start-screen-design.md`

## Global Constraints

- Every player-facing word has an English entry in `src/i18n/en/` and a Polish one in `src/i18n/pl/`; bound with `TextScope.bind` / `bindAttribute`, never written in a widget.
- Every CSS colour is a `var(--name)` from `src/ui/colors.css`; icon colours live in `src/ui/icon-shapes.ts` (`C`).
- No new npm packages. No image assets: icons are SVG markup on the 16 × 16 grid.
- File names kebab-case; files under about 150 lines; tunables in `GAME_CONFIG`.
- No `async`/`await`/`Promise`; `Effect.run*` only in `src/main.ts` and `src/game/`; import Effect modules by path.
- Frame loop and drawing code stay plain TypeScript (no Effect per frame).
- Commit prefixes: `i18n:`, `ui:`, `render:`, `game:`. No `Co-Authored-By` or tool attribution in commits.
- Gate before any PR: `npm test` and `npm run build` in `game-engine/`.

## Review Focus

1. **A menu entry pressed before the showcase map is ready** — the game's map must load without waiting for the showcase map to finish; the backdrop stays on the sky. (Checked by hand in Task 7 step 3: it needs the real worker.)
2. **No WebGL** — the start screen still works over the sky; pressing an entry shows today's "no WebGL" error. (Task 3 test: `PageRenderer` rethrows on every `get`.)
3. **Language switched while on the screen** — every zone, including the player's default name and the dice button's label, changes in place. (Task 4 test.)
4. **Online entry while the server check is pending or offline** — the entry is disabled and pressing Enter in the seed field does not start Online. (Task 4 test.)
5. **Invalid seed** — pressing any entry with "abc" in the seed field starts nothing and shows the hint; editing the field clears it. (Task 4 test.)

---

### Task 1: Menu texts in both languages

**Files:**
- Modify: `src/i18n/en/menu.ts`, `src/i18n/pl/menu.ts`
- Test: `tests/messages.test.ts` (existing shape checks), `tests/player-text.test.ts` (existing)

**Interfaces:**
- Produces, in `Messages['menu']` (English values exact; Polish below):
  - `title: 'Warriors and Cavalry'` (kept; the document title)
  - `titleLead: 'Warriors'`, `titleTail: 'and Cavalry'`
  - `entries: { computer: 'Play vs computer', raiders: 'Hold off raiders', online: 'Play online' }`
  - `mapSeed: 'Map seed'` (kept), `rollSeed: 'Roll a new seed'`, `seedHint` (kept), `language` (kept; the switch's accessible name)
  - `guest: 'Guest · saved in this browser'`
  - `chronicle: { title: 'Chronicle', version: 'Version 0.1', latest: 'A new start screen over a living map' }`
  - `server` (kept unchanged)
  - Removed: `tagline`, `random`, `startGame`, `opponent`, `gameTypes` — remove them in Task 4, where their last users go, so the build stays green here.
- Polish: `titleLead: 'Wojownicy'`, `titleTail: 'i Kawaleria'`, `entries: { computer: 'Graj z komputerem', raiders: 'Odpieraj najeźdźców', online: 'Graj online' }`, `rollSeed: 'Wylosuj nowe ziarno'`, `guest: 'Gość · zapisano w tej przeglądarce'`, `chronicle: { title: 'Kronika', version: 'Wersja 0.1', latest: 'Nowy ekran startowy nad żywą mapą' }`.

- [ ] **Step 1:** Add the new keys to `src/i18n/en/menu.ts` and `src/i18n/pl/menu.ts` (Polish is typed by the English shape, so the build fails until both are in).
- [ ] **Step 2:** Run `npx vitest run tests/messages.test.ts tests/player-text.test.ts` — expected PASS.
- [ ] **Step 3:** Commit: `i18n: start screen texts: entries, chronicle, guest, title in two lines`.

### Task 2: Menu icons

**Files:**
- Modify: `src/ui/icon-shapes.ts` (colours `gold: '#d9a441'`, `parchment: '#efe6d2'`, `banner: '#7d2a22'` in `C`), `src/ui/icons.ts`
- Test: `tests/icons.test.ts`

**Interfaces:**
- Produces: `IconName` gains `'play' | 'swords' | 'globe' | 'dice' | 'crest'`; `iconSvg(name)` unchanged.
  - `play`: a triangle; `swords`: two crossed blades with hilts; `globe`: a circle with a meridian and two parallels; `dice`: a rounded square with five pips; `crest`: a heater shield in `banner` with a `gold` rim.

- [ ] **Step 1: Write the failing test** in `tests/icons.test.ts`:

```ts
it('has the start menu icons', () => {
  for (const name of ['play', 'swords', 'globe', 'dice', 'crest'] as const) expect(ICONS[name].length, name).toBeGreaterThan(0);
});
```

- [ ] **Step 2:** Run `npx vitest run tests/icons.test.ts` — expected FAIL (type error / undefined).
- [ ] **Step 3:** Draw the five icons with `rect`, `path`, `line` from `icon-shapes.ts`.
- [ ] **Step 4:** Run the test — expected PASS.
- [ ] **Step 5:** Commit: `ui: play, swords, globe, dice and crest icons for the start menu`.

### Task 3: One renderer for the page

**Files:**
- Create: `src/game/page-renderer.ts`
- Modify: `src/game/game-elements.ts`, `src/game/game.ts:94`, `src/main.ts` (`findElements`)
- Test: `tests/page-renderer.test.ts`

**Interfaces:**
- Produces:
  - `class PageRenderer { constructor(create: () => PixelRenderer); get(): PixelRenderer }` — `get` creates on the first call and returns the same renderer after; when `create` throws, every `get` throws that error again (no second attempt).
  - `GameElements` gains `readonly renderer: PageRenderer`.
  - `Game` uses `elements.renderer.get()` instead of `new PixelRenderer(...)` (still throws without WebGL, so `GameLauncher.showLoaded`'s "no WebGL" path is unchanged).
  - `main.ts` builds it as `new PageRenderer(() => new PixelRenderer(canvas, GAME_CONFIG.pixelScale))`.

- [ ] **Step 1: Write the failing tests** in `tests/page-renderer.test.ts`: `returns the same renderer on every call` (a counting `create` returning a stand-in object; two `get`s → `create` called once, same object); `throws the creation error on every call` (`create` throws `new Error('no webgl')`; two `get`s both throw `'no webgl'`, `create` called once).
- [ ] **Step 2:** Run `npx vitest run tests/page-renderer.test.ts` — expected FAIL (module not found).
- [ ] **Step 3:** Implement `PageRenderer`; wire `GameElements`, `Game`, `main.ts`.
- [ ] **Step 4:** Run `npm test` — expected PASS (Game construction in existing tests may need the new element: give them a `PageRenderer` around their existing renderer stand-in).
- [ ] **Step 5:** Commit: `game: one pixel renderer for the page, made on first use`.

### Task 4: The four-zone start menu

**Files:**
- Create: `src/ui/menu-corners.ts` (title, player, chronicle zones)
- Modify: `src/ui/start-menu.ts` (rewritten), `src/game/game-type.ts`, `src/game/game-launcher.ts:62-78`, `src/i18n/en/menu.ts`, `src/i18n/pl/menu.ts` (remove the dropped keys)
- Delete: `src/ui/game-type-switch.ts`
- Test: `tests/start-menu.test.ts` (rewritten), `tests/game-type.test.ts`

**Interfaces:**
- Consumes: Task 1 texts, Task 2 icons (`iconSvg`).
- Produces:
  - `game-type.ts`: `interface MenuEntry<T extends string> { readonly value: T; readonly label: TextPick; readonly icon: IconName; readonly primary: boolean }` (declared in `start-menu.ts`, re-exported); `GAME_TYPE_ENTRIES: readonly MenuEntry<GameType>[]` in order computer (primary, `play`), raiders (`swords`), online (`globe`); `GAME_TYPE_CHOICES` removed. `parseGameType` now decides only the focused entry, and its default becomes `'computer'` (update its test).
  - `StartMenuOptions<T>`: `initialSeed`, `parseSeed`, `randomSeed`, `entries: readonly MenuEntry<T>[]`, `focused: T`, `onStart(seed, type)`, `texts`, `language: LanguageChoice`, `playerName: TextPick`.
  - `StartMenu<T>` public API unchanged: `setServerStatus(text, state)`, `setChoiceEnabled(value, enabled)` (disables that entry's button), `hide()`.
  - `menu-corners.ts`: `menuTitle(texts): HTMLElement` (`header.menu-title`: crest line "✦ ✦ ✦" set once as a non-text ornament with `aria-hidden`, `h1` lead, `span.tail`); `menuPlayer(playerName, language, texts): HTMLElement` (`section.menu-player`: crest icon, name, guest line, `LanguageSwitch`); `menuChronicle(texts): { element: HTMLElement; status: HTMLElement }` (`aside.menu-chronicle`: title, version, latest line, `div.server-status`).
  - DOM inside `#menu`: `menuTitle`, a `form.menu-panel` (one `button.entry` per entry — `type="submit"`, `name="type"`, `value=<type>`, class `primary` on the primary one, icon then label `span`; then `div.seed-line` with the seed `input`, a dice `button` whose `aria-label` and `title` are bound to `m.menu.rollSeed`; then `div.hint`), `menuPlayer`, `menuChronicle`.
  - The form's submit uses `event.submitter`'s value; a submit with no entry button as submitter (Enter in the seed field) starts the `focused` entry if it is enabled, else the first enabled entry.
  - `LanguageSwitch` loses its visible legend (keep the fieldset's accessible name with `aria-label` bound to `m.menu.language`).
  - Launcher: passes `entries: GAME_TYPE_ENTRIES`, `focused: parseGameType(location.search)`, `playerName: (m) => loadPlayerName(m.lobby.defaultPlayer)`; focuses the focused entry instead of selecting the seed field.

- [ ] **Step 1: Write the failing tests** in `tests/start-menu.test.ts` (extend the file's `FakeElement` with what the menu now touches: `innerHTML`, `ariaLabel`/`setAttribute` recording, `title`; submit with a `submitter`):
  - `pressing an entry starts its game type with the typed seed`: seed field "42", submit with the `computer` button → `onStart(42, 'computer')`, root hidden.
  - `an invalid seed starts nothing and shows the hint`: seed "abc", submit with `raiders` → `onStart` not called, hint text is EN `seedHint`; an `input` event on the field → hint `''`.
  - `a disabled entry cannot be started`: `setChoiceEnabled('online', false)` → that button `disabled === true`; submit with no submitter and `focused: 'online'` → starts the first enabled entry (`computer`).
  - `the dice rolls a new seed`: click → field value is `String(randomSeed())`.
  - `the focused entry has the keyboard focus`: `focused: 'online'` → online button `focused`.
  - `every zone follows the language`: build with an EN translator, `translator.setLanguage('pl')` → entry labels are PL `entries`, the chronicle title is `'Kronika'`, the player name equals PL `lobby.defaultPlayer` (no stored name), the dice `aria-label` is PL `rollSeed`.
  - In `tests/game-type.test.ts`: `parseGameType('')` is `'computer'`; `GAME_TYPE_ENTRIES` maps to `['computer', 'raiders', 'online']` with only `computer` primary.
- [ ] **Step 2:** Run `npx vitest run tests/start-menu.test.ts tests/game-type.test.ts` — expected FAIL.
- [ ] **Step 3:** Implement `menu-corners.ts`, rewrite `start-menu.ts`, update `game-type.ts`, the launcher, `LanguageSwitch`; delete `game-type-switch.ts`; remove `tagline`, `random`, `startGame`, `opponent`, `gameTypes` from both menu text files.
- [ ] **Step 4:** Run `npm test` and `npm run build` — expected PASS.
- [ ] **Step 5:** Commit: `ui: start menu in four zones; each entry starts its game type`.

### Task 5: Heraldic plaque styles

**Files:**
- Modify: `src/ui/colors.css`, `src/ui/ui.css` (the `#menu` / `.menu-panel` block, lines ~375–520 and ~760), `index.html` (`<style>`)

**Interfaces:**
- Consumes: Task 4 class names (`menu-title`, `menu-panel`, `entry`, `primary`, `seed-line`, `hint`, `menu-player`, `menu-chronicle`, `server-status[data-state]`).
- Produces: body class contract used by Task 6: `body.in-menu` paints the night sky (`--sky` → `--sky-dark`) as the page background; `#menu` is transparent and lets clicks through outside its zones (`pointer-events: none` on `#menu`, `auto` on the zones); `body.in-menu #game` has `opacity: 0` with a `1s` opacity transition, and `body.in-menu.backdrop-ready #game` has `opacity: 1`.

Values (from the approved mockup "B"):
- Zones: title at `top: 24px; left: 32px`; menu panel at `left: 32px`, vertically centred, `width: 300px`; player at `top: 20px; right: 24px`; chronicle at `bottom: 20px; right: 24px; width: 260px`.
- Plaques: background `--oak-dark`, border `1.5px solid var(--gold)`, `border-radius: 14px` (panel) / `12px` (corners) / `10px` (buttons), outer ring `outline: 1px solid var(--gold-sheen); outline-offset: 3px` on the panel only.
- Entries: full-width, centred serif labels 17px with a 16px icon before; plain entries `--plaque-top`→`--plaque-bottom` with a `--bronze` border; the primary entry a new `--banner: #7d2a22` fill with a gold border, 19px. Hover/focus-visible: border `--gold`, background one step lighter. Disabled: `opacity: 0.45; cursor: not-allowed`.
- Title: crest line `--gold`, 12px, letter-spacing 4px; lead 44px `--parchment`; tail 24px italic `--gold`.
- Readability: `#vignette` keeps its radial; add `body.in-menu #vignette` a second background, a linear gradient from `--shadow-85` at the left edge to transparent at 45 % width, and a radial one in the bottom-right corner.
- Below 1000 px wide the chronicle hides; the rest keeps its place.

- [ ] **Step 1:** Add `--banner` and any needed shades to `colors.css`; restyle the menu zones in `ui.css`; move the sky to `body.in-menu`; add the `#game` fade rules and the vignette gradients.
- [ ] **Step 2:** Run `npm test` (CSS-colour rule test) — expected PASS.
- [ ] **Step 3:** Start the preview (`.claude/launch.json`), screenshot at 1440 × 900 and 1000 × 700, EN and PL; compare with mockup B. Check Tab order (entries → seed → dice → language) and the focus ring.
- [ ] **Step 4:** Commit: `ui: heraldic plaque look for the start screen`.

### Task 6: The showcase map behind the menu

**Files:**
- Create: `src/game/menu-backdrop.ts`
- Modify: `src/render/camera-math.ts` (+ `orbitYawStep`), `src/game/game-config.ts`, `src/game/game-launcher.ts`, `src/game/online-match.ts`
- Test: `tests/camera-math.test.ts`

**Interfaces:**
- Consumes: Task 3 `PageRenderer`, Task 5 `backdrop-ready` class.
- Produces:
  - `GAME_CONFIG`: `menuSeed: number` (start with `1`, picked in Task 7), `menuMapSize: 128`, `menuOrbitSeconds: 120`, `menuCameraDistance: number` (start with `CAMERA_CONFIG.startDistance`), `menuFocus: { x: number; z: number } | null` (null = map centre).
  - `orbitYawStep(dtSeconds: number, secondsPerTurn: number): number` in `camera-math.ts`: `2π · clampDt(dt) / secondsPerTurn`; `0` when `secondsPerTurn` is not a positive finite number.
  - `class MenuBackdrop { constructor(renderer: PageRenderer, reducedMotion: boolean); play(loaded: LoadedWorld): Effect.Effect<never>; get showing(): boolean }` — `play` creates its own `WorldView` and `CameraRig(menuMapSize, menuMapSize)`, shows the world, focuses on `menuFocus` (or the centre) at `menuCameraDistance`, adds `backdrop-ready` to `document.body`, follows window resizes (`listen`), and runs a `requestAnimationFrame` loop (wrapped once with `Effect.callback`, whose clean-up cancels the frame); per frame: `rig.rotateBy(reducedMotion ? 0 : orbitYawStep(dt, menuOrbitSeconds))`, `rig.followGround(...)`, `worldView.update(world, 0)`, `renderer.get().render(...)`. On interruption it removes `backdrop-ready`, disposes the world view and stops the loop. If `renderer.get()` throws, `play` ends quietly (the sky stays).
  - Launcher: `start()` forks (detached) `loader.load({ seed: menuSeed, width: menuMapSize, height: menuMapSize }, () => {}, 'raiders')` then `backdrop.play(loaded)`, failures logged and swallowed, and keeps the fiber. `private stopBackdrop(): void` interrupts it. `begin()` calls `stopBackdrop()` first when `!backdrop.showing` (the map is not ready: free the worker for the game's map). The local game's `show` callback and `OnlineMatch` call `stopBackdrop()` right before `new Game(...)`.
  - `OnlineMatch` constructor gains a last parameter `beforeGame: () => void`, called right before its `new Game(...)`.

- [ ] **Step 1: Write the failing tests** in `tests/camera-math.test.ts`: `orbitYawStep(1, 120)` ≈ `2 * Math.PI / 120`; `orbitYawStep(5, 120)` equals `orbitYawStep(clampDt(5), 120)`; `orbitYawStep(1, 0)` and `orbitYawStep(1, NaN)` are `0`.
- [ ] **Step 2:** Run `npx vitest run tests/camera-math.test.ts` — expected FAIL.
- [ ] **Step 3:** Implement `orbitYawStep`; run the test — expected PASS.
- [ ] **Step 4:** Add the config, `MenuBackdrop`, the launcher and `OnlineMatch` wiring. `reducedMotion` is `matchMedia('(prefers-reduced-motion: reduce)').matches`, read in the launcher. The `?selftest` path forks no backdrop.
- [ ] **Step 5:** Run `npm test` and `npm run build` — expected PASS (`tests/effect-rules.test.ts` must stay green: no promises, run only in `game/`).
- [ ] **Step 6:** Preview: the map fades in over the sky and turns; pressing Play vs computer → loader, then the game, and `__debug` shows one renderer; the backdrop's frame loop stops (no further backdrop frames: check with a `console.count` you remove before committing, or the Performance panel).
- [ ] **Step 7:** Commit: `game: a showcase map turns slowly behind the start menu`.

### Task 7: Pick the showcase view and check the whole

**Files:**
- Modify: `src/game/game-config.ts` (`menuSeed`, `menuFocus`, `menuCameraDistance`, and `menuMapSize` if the map's edge shows)

- [ ] **Step 1:** In the preview try seeds until one shows water, forest and a hill in the right half of the screen with no map edge in view; set `menuSeed`, `menuFocus`, `menuCameraDistance`. Screenshot it.
- [ ] **Step 2:** Check reduced motion (emulate `prefers-reduced-motion: reduce`): the map stands still.
- [ ] **Step 3:** Check Review Focus 1: throttle the CPU, reload, press Play vs computer at once — the game's map loads without waiting for the showcase map. Check Online with the server off (entry disabled) and on (lobby over the backdrop; the backdrop stops when the match's world shows). Leave an online match: the screen comes back with Play online focused.
- [ ] **Step 4:** Run the gate: `npm test` and `npm run build` in `game-engine/` — both PASS.
- [ ] **Step 5:** Commit: `game: showcase view picked for the start screen`.
