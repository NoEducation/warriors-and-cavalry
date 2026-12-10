# Languages (English and Polish) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every name and sentence the game shows exists in English and Polish, and the player switches between them on the start menu without a reload.

**Architecture:** A new layer, `src/i18n/`, holds typed message objects (English is the shape; Polish is typed with it), a `Translator` that owns the current language, and a `TextScope` per widget that rewrites bound text when the language changes. Widgets and text modules stop holding English: every API that shows text takes a `TextPick` (`(m: Messages) => string`), so what is on screen can always be rebuilt in the other language. The simulation loses its display names; `src/i18n/` names every kind, keyed by the kind. One deviation from the spec: saving the choice and updating `<html lang>` and the title happen in a listener in `src/game/page-language.ts`, not inside `Translator.setLanguage`, so `src/i18n/` stays free of `document` and `localStorage` and is tested without a browser.

**Tech Stack:** TypeScript (strict), Vite, Vitest, the browser's `Intl.PluralRules`. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-09-languages-design.md`

## Global Constraints

- No new npm package. Plurals use `Intl.PluralRules`; numbers use `Intl.NumberFormat`.
- `src/sim/` holds no display text and never imports `src/i18n/`.
- No string keys: messages are read as properties (`m.menu.start`), never `t('menu.start')`.
- Changing the language never reloads the page, sends a command, touches a `World` or redraws the three.js scene.
- The chosen language is stored in `localStorage` under `wac.language`. Without a stored choice, a `navigator.language` that starts with `pl` gives Polish; anything else gives English.
- `<html lang>` and `document.title` follow the language. The title is `Warriors and Cavalry` in English and `Wojownicy` in Polish.
- Polish glossary (owner's decision): Keep = twierdza, Hovel = chata, Woodcutter's hut = chata drwala, Stockpile = skład, seed = ziarno mapy.
- The language switch is on the start menu only. Each language is named in its own language: `English`, `Polski`.
- Not translated: names players type (players, lobbies), the self-test page, `dev-aids`, the debug tools (`debug-handles.ts`, `match-debug-tools.ts`), console output, and `showError` in `main.ts`.
- House rules from `game-engine/AGENTS.md` apply: kebab-case files, one class per file, explicit modifiers and return types, a doc comment on every public method, `as const` objects instead of `enum`, files under about 150 lines, and no `async`/`Promise`.
- Commits are prefixed `i18n:`, `ui:`, `sim:`, `docs:` or `repo:`, and carry no `Co-Authored-By` trailer or tool attribution.

## Review Focus

1. **Binding the same element twice**, for example a HUD message line that shows a new message: the new text replaces the old binding, and the old one must not come back on the next language change. Tested in Task 2.
2. **A stored language that is not `en` or `pl`** (an old value, someone editing storage by hand): the game falls back to the browser's language, then English, and never shows missing text. Tested in Task 1.
3. **Switching language on the start menu after typing a seed or after Online was disabled:** the seed text, the chosen game type, a game type that was set aside, and focus all stay as they were. Only text changes. Tested in Task 4.
4. **A server refusal with a code the game does not know:** the fallback sentence is shown in the current language. Tested in Task 8.
5. **Polish plurals at 0, 12–14 and 22–24** ("0 drzew", "12 drzew", "22 drzewa"): wrong forms are the most visible translation bug. Tested in Task 1.

---

## File map

| File | Responsibility |
| --- | --- |
| `src/i18n/language.ts` | `Language`, `LANGUAGES`, `LANGUAGE_NAMES`, `LANGUAGE_STORAGE_KEY`, `chooseLanguage` |
| `src/i18n/plural.ts` | `PluralForms`, `plural`, `formatNumber` |
| `src/i18n/messages.ts` | `EN`, `PL`, `Messages`, `TextPick`, `messagesFor` |
| `src/i18n/translator.ts` | `Translator`: the current language and its messages; change listeners |
| `src/i18n/text-scope.ts` | `TextScope`: one widget's bound texts |
| `src/i18n/en/*.ts`, `src/i18n/pl/*.ts` | One file per area: `menu`, `names`, `hud`, `failures`, `build`, `lobby`, `match` |
| `src/game/page-language.ts` | `followPageLanguage`: saves the choice and updates `lang` and the title |
| `src/ui/language-switch.ts` | `LanguageSwitch`: the start menu's language radio buttons |
| `src/ui/game-type-switch.ts` | `GameTypeSwitch`: moved out of `start-menu.ts`, which is already 171 lines |

---

### Task 1: Language choice and plurals

**Files:**
- Create: `game-engine/src/i18n/language.ts`, `game-engine/src/i18n/plural.ts`
- Test: `game-engine/tests/language.test.ts`, `game-engine/tests/plural.test.ts`

**Interfaces:**
- Produces:
  - `const Language = { En: 'en', Pl: 'pl' } as const`; `type Language = 'en' | 'pl'`
  - `LANGUAGES: readonly Language[]` (`['en', 'pl']`, the menu order)
  - `LANGUAGE_NAMES: Readonly<Record<Language, string>>` (`{ en: 'English', pl: 'Polski' }`)
  - `LANGUAGE_STORAGE_KEY = 'wac.language'`
  - `chooseLanguage(stored: string | null, browser: string): Language`
  - `interface PluralForms { readonly one: string; readonly few?: string; readonly many: string }`
  - `plural(language: Language, count: number, forms: PluralForms): string`
  - `formatNumber(language: Language, value: number): string`

- [ ] **Step 1: Write the failing tests**

```ts
// tests/language.test.ts
describe('chooseLanguage', () => {
  it('keeps a stored choice', () => {
    expect(chooseLanguage('pl', 'en-US')).toBe('pl');
    expect(chooseLanguage('en', 'pl-PL')).toBe('en');
  });
  it('follows the browser when nothing valid is stored', () => {
    expect(chooseLanguage(null, 'pl-PL')).toBe('pl');
    expect(chooseLanguage(null, 'PL')).toBe('pl');
    expect(chooseLanguage('de', 'pl')).toBe('pl');
    expect(chooseLanguage('', 'en-GB')).toBe('en');
  });
  it('falls back to English', () => {
    expect(chooseLanguage(null, 'de-DE')).toBe('en');
    expect(chooseLanguage('garbage', '')).toBe('en');
  });
});

// tests/plural.test.ts
const TREES = { one: 'drzewo', few: 'drzewa', many: 'drzew' };
describe('plural', () => {
  it('picks the three Polish forms', () => {
    const cases: [number, string][] = [[0, 'drzew'], [1, 'drzewo'], [2, 'drzewa'], [4, 'drzewa'], [5, 'drzew'],
      [12, 'drzew'], [14, 'drzew'], [21, 'drzew'], [22, 'drzewa'], [25, 'drzew'], [112, 'drzew']];
    for (const [count, form] of cases) expect(plural('pl', count, TREES), String(count)).toBe(form);
  });
  it('uses one and many in English, never few', () => {
    const forms = { one: 'tree', few: 'WRONG', many: 'trees' };
    expect([0, 1, 2].map((n) => plural('en', n, forms))).toEqual(['trees', 'tree', 'trees']);
  });
  it('uses many when a Polish few form is not given', () => {
    expect(plural('pl', 3, { one: 'x', many: 'y' })).toBe('y');
  });
});
describe('formatNumber', () => {
  it('separates thousands the way each language does', () => {
    expect(formatNumber('en', 12500)).toBe('12,500');
    expect(formatNumber('pl', 12500)).toBe(new Intl.NumberFormat('pl').format(12500));
  });
});
```

- [ ] **Step 2: Run the tests to make sure they fail**

Run: `npx vitest run tests/language.test.ts tests/plural.test.ts` (from `game-engine/`)
Expected: FAIL, because the modules do not exist.

- [ ] **Step 3: Implement `language.ts` and `plural.ts`**

`chooseLanguage` lower-cases both inputs. A stored value that is exactly a language wins. Otherwise the browser's language decides, by its first two letters. `plural` maps `Intl.PluralRules(language).select(count)` as follows: `one` → `one`, `few` → `few ?? many`, anything else → `many`. Create one `Intl.PluralRules` and one `Intl.NumberFormat` per language and reuse them, not one per call.

- [ ] **Step 4: Run the tests to make sure they pass**

Run: `npx vitest run tests/language.test.ts tests/plural.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add game-engine/src/i18n game-engine/tests/language.test.ts game-engine/tests/plural.test.ts
git commit -m "i18n: language choice and Polish plural forms"
```

---

### Task 2: Messages, Translator, TextScope and the new layer

**Files:**
- Create: `game-engine/src/i18n/messages.ts`, `game-engine/src/i18n/translator.ts`, `game-engine/src/i18n/text-scope.ts`, `game-engine/src/i18n/en/menu.ts`, `game-engine/src/i18n/pl/menu.ts`
- Modify: `game-engine/tests/layers.test.ts` (the `FORBIDDEN` table), `game-engine/AGENTS.md` (the layer table)
- Test: `game-engine/tests/translator.test.ts`, `game-engine/tests/text-scope.test.ts`, `game-engine/tests/messages.test.ts`

**Interfaces:**
- Consumes: `Language` (Task 1).
- Produces:
  - `EN` (built from the area objects, `{ menu }` for now; later tasks add their areas); `type Messages = typeof EN`; `PL: Messages`
  - `type TextPick = (m: Messages) => string`
  - `messagesFor(language: Language): Messages`
  - `class Translator`:
    - `constructor(language: Language)`
    - `public get language(): Language`
    - `public get messages(): Messages`
    - `public setLanguage(language: Language): void` calls listeners only when the language actually changes
    - `public onChange(listener: (language: Language) => void): () => void` returns the unsubscribe function
    - `public scope(): TextScope`
  - `class TextScope`:
    - `constructor(translator: Translator)`
    - `public get messages(): Messages`
    - `public bind(target: TextTarget, pick: TextPick): void`
    - `public bindAttribute(target: AttributeTarget, name: string, pick: TextPick): void`
    - `public dispose(): void`
  - `interface TextTarget { textContent: string | null }`; `interface AttributeTarget { setAttribute(name: string, value: string): void }`
- The `menu` area holds the start menu's text: `title`, `tagline`, `mapSeed`, `random`, `startGame`, `seedHint`, `opponent`, `language`, and `gameTypes: { raiders, computer, online }`, each `{ label, description }`. Copy the English text from `start-menu.ts` and `game-type.ts`. The Polish `title` is `Wojownicy`.

- [ ] **Step 1: Write the failing tests**

```ts
// tests/translator.test.ts
it('starts with the given language and its messages', () => {
  const t = new Translator('pl');
  expect(t.language).toBe('pl');
  expect(t.messages.menu.title).toBe('Wojownicy');
});
it('tells listeners about a change once, and not when the language stays', () => {
  const t = new Translator('en');
  const seen: Language[] = [];
  const stop = t.onChange((l) => seen.push(l));
  t.setLanguage('pl'); t.setLanguage('pl'); stop(); t.setLanguage('en');
  expect(seen).toEqual(['pl']);
});

// tests/text-scope.test.ts  (plain objects stand in for elements; there is no DOM in the tests)
it('sets bound text now and again after a change', () => {
  const t = new Translator('en'); const texts = t.scope(); const el = { textContent: '' };
  texts.bind(el, (m) => m.menu.title);
  expect(el.textContent).toBe('Warriors and Cavalry');
  t.setLanguage('pl');
  expect(el.textContent).toBe('Wojownicy');
});
it('replaces an earlier binding of the same element', () => {
  const t = new Translator('en'); const texts = t.scope(); const el = { textContent: '' };
  texts.bind(el, (m) => m.menu.title);
  texts.bind(el, (m) => m.menu.tagline);
  t.setLanguage('pl');
  expect(el.textContent).toBe(PL.menu.tagline);
});
it('sets attributes', () => {
  const t = new Translator('en'); const set: [string, string][] = [];
  t.scope().bindAttribute({ setAttribute: (n, v) => set.push([n, v]) }, 'title', (m) => m.menu.random);
  t.setLanguage('pl');
  expect(set).toEqual([['title', EN.menu.random], ['title', PL.menu.random]]);
});
it('stops rewriting after dispose', () => {
  const t = new Translator('en'); const texts = t.scope(); const el = { textContent: '' };
  texts.bind(el, (m) => m.menu.title); texts.dispose(); t.setLanguage('pl');
  expect(el.textContent).toBe('Warriors and Cavalry');
});

// tests/messages.test.ts
it('gives Polish the same shape as English, with no empty text', () => {
  // Walk EN and PL together. Same keys at every level. A string leaf is non-empty in both.
  // A function leaf is a function in both, with the same `.length`.
});
it('picks the messages of a language', () => {
  expect(messagesFor('en')).toBe(EN);
  expect(messagesFor('pl')).toBe(PL);
});
```

- [ ] **Step 2: Run the tests to make sure they fail**

Run: `npx vitest run tests/translator.test.ts tests/text-scope.test.ts tests/messages.test.ts`
Expected: FAIL, because the modules do not exist.

- [ ] **Step 3: Implement `messages.ts`, the `menu` areas, `translator.ts` and `text-scope.ts`**

- Area objects in `en/` are written without `as const`, so string values widen to `string`. Each `pl/` area is annotated `Messages['<area>']`. The `pl` files import `Messages` with `import type`, so there is no import cycle at run time.
- `TextScope` keeps a `Map` from target to its binding (`bind` and `bindAttribute` keyed by target plus attribute name). It subscribes to the translator once, on its first binding, and `dispose` unsubscribes and clears the map.
- To keep `translator.ts` and `text-scope.ts` from importing each other at run time, `TextScope` takes the translator through a small interface in `text-scope.ts`: `interface TextSource { readonly messages: Messages; onChange(listener: () => void): () => void }`. `Translator` satisfies it.

- [ ] **Step 4: Add the layer**

In `tests/layers.test.ts`, add `i18n: ['render', 'game', 'ui', 'input', 'multiplayer', 'ai']` to `FORBIDDEN`, and add `'i18n'` to the lists for `sim`, `render`, `input`, `multiplayer` and `ai`. In `game-engine/AGENTS.md`, add a row after `src/ui/`: `| src/i18n/ | Player-facing text in English and Polish: the messages, Translator, TextScope, plurals | src/sim/ types |`. Change the `src/ui/` row's "May depend on" to `src/sim/ types and read-only data; src/i18n/`.

- [ ] **Step 5: Run the tests to make sure they pass**

Run: `npx vitest run tests/translator.test.ts tests/text-scope.test.ts tests/messages.test.ts tests/layers.test.ts tests/file-names.test.ts`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git commit -m "i18n: typed English and Polish messages, the Translator and text scopes"
```

---

### Task 3: One Translator for the page

**Files:**
- Create: `game-engine/src/game/page-language.ts`
- Modify: `game-engine/src/main.ts`, `game-engine/src/game/game-launcher.ts` (constructor)
- Test: `game-engine/tests/page-language.test.ts`

**Interfaces:**
- Consumes: `Translator`, `chooseLanguage`, `LANGUAGE_STORAGE_KEY` (Tasks 1–2).
- Produces:
  - `interface LanguagePage { readonly root: { lang: string }; title: string; readonly storage: Pick<Storage, 'setItem'> }`
  - `followPageLanguage(translator: Translator, page: LanguagePage): void` sets `lang` and the title now, and on every change it also saves the choice.
  - `GameLauncher`'s constructor gains a last parameter, `translator: Translator`. `GameLauncher` passes it to the widgets it builds (Task 4) and to `Game`.

- [ ] **Step 1: Write the failing test**

```ts
it('sets lang and title at once, then follows and saves every change', () => {
  const saved: string[] = [];
  const page = { root: { lang: '' }, title: '', storage: { setItem: (k: string, v: string) => saved.push(`${k}=${v}`) } };
  const t = new Translator('en');
  followPageLanguage(t, page);
  expect([page.root.lang, page.title, saved]).toEqual(['en', 'Warriors and Cavalry', []]);
  t.setLanguage('pl');
  expect([page.root.lang, page.title, saved]).toEqual(['pl', 'Wojownicy', ['wac.language=pl']]);
});
```

- [ ] **Step 2: Run the test to make sure it fails**

Run: `npx vitest run tests/page-language.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement `followPageLanguage` and wire it in `main.ts`**

`main.ts` reads `localStorage.getItem(LANGUAGE_STORAGE_KEY)` inside a `try` (storage can throw in private modes; on a throw, use `null`). It then builds `new Translator(chooseLanguage(stored, navigator.language))` and calls `followPageLanguage(translator, { root: document.documentElement, title: …, storage: localStorage })`, with the title assigned through `document.title`. It does this before `GameLauncher` is built, so the first widget is already in the right language. It then passes the translator to `GameLauncher`. Saving also goes through a `try`.

- [ ] **Step 4: Run the tests and the type check**

Run: `npx vitest run tests/page-language.test.ts && npx tsc --noEmit`
Expected: PASS, with no type errors.

- [ ] **Step 5: Commit**

```bash
git commit -m "i18n: one translator for the page, remembered between visits"
```

---

### Task 4: The start menu in both languages, with the language switch

**Files:**
- Create: `game-engine/src/ui/game-type-switch.ts` (moved out of `start-menu.ts`), `game-engine/src/ui/language-switch.ts`
- Modify: `game-engine/src/ui/start-menu.ts`, `game-engine/src/ui/menu-parts.ts`, `game-engine/src/game/game-type.ts`, `game-engine/src/game/game-launcher.ts`, `game-engine/src/game/server-status-text.ts`, `game-engine/src/i18n/{en,pl}/menu.ts`, `game-engine/src/ui/ui.css`
- Test: `game-engine/tests/server-status-text.test.ts` (extend), `game-engine/tests/start-menu.test.ts` (fake elements, in the style of `tests/build-bar.test.ts`)

**Interfaces:**
- Consumes: `TextScope`, `TextPick`, `Translator`, `LANGUAGES`, `LANGUAGE_NAMES`.
- Produces:
  - `GameTypeChoice<T>` becomes `{ value: T; label: TextPick; description: TextPick }`.
  - `StartMenuOptions` gains `texts: TextScope` and `language: { current: Language; choose: (language: Language) => void }`.
  - `StartMenu.setServerStatus(text: TextPick, state)`
  - `menuField(caption: TextPick, value, maxLength, texts: TextScope)` and `menuButton(text: TextPick, onClick, texts: TextScope)`
  - `serverStatusText(status: ServerStatus): TextPick`
  - `StartMenu.hide()` also calls `texts.dispose()`.
- The language switch is a `<fieldset class="language">` after the Opponent fieldset. Its legend is bound to `m.menu.language` ("Language" / "Język"). Its radio labels come from `LANGUAGE_NAMES` and are never translated. Its radios reuse the `.game-type .choices` styles.

- [ ] **Step 1: Write the failing tests**

```ts
// start-menu.test.ts
it('rewrites its text when the language changes, keeping what the player typed and chose', () => {
  // Build a StartMenu on fake elements with a Translator('en').
  // Type '123' in the seed field, choose 'computer', then disable 'online'.
  // Call translator.setLanguage('pl').
  // Expect: the h1 text is 'Wojownicy', the legend is PL.menu.opponent, the seed field still holds '123',
  // 'computer' is still checked, the online radio is still disabled, and no element was created anew
  // (count of made elements is unchanged).
});
it('chooses a language from its switch', () => {
  // Click the 'Polski' radio. Expect options.language.choose to have been called with 'pl'.
});

// server-status-text.test.ts
it('says the server state in both languages', () => {
  // serverStatusText(status)(EN) and (PL) for each ServerStatus; non-empty and different.
});
```

- [ ] **Step 2: Run the tests to make sure they fail**

Run: `npx vitest run tests/start-menu.test.ts tests/server-status-text.test.ts`
Expected: FAIL

- [ ] **Step 3: Move the game type switch into `GameTypeSwitch`, add `LanguageSwitch`, and bind every text in the menu**

The `displaced` logic and `setChoiceEnabled` move with `GameTypeSwitch`. `StartMenu` keeps its public methods and delegates to it. In `GameLauncher`, `language.choose` is `(l) => translator.setLanguage(l)`. Write the Polish menu entries using the glossary ("Ziarno mapy").

- [ ] **Step 4: Run the tests and the type check**

Run: `npx vitest run tests/start-menu.test.ts tests/server-status-text.test.ts && npx tsc --noEmit`
Expected: PASS

- [ ] **Step 5: Check it in the browser**

Start the preview (`preview_start` with `{ name: 'warriors-and-cavalry' }` from `.claude/launch.json`). Click **Polski** and confirm that the menu, the tab title and `document.documentElement.lang` switch at once. Reload the page and confirm it opens in Polish. Take a screenshot of the menu in each language for the PR.

- [ ] **Step 6: Commit**

```bash
git commit -m "ui: the start menu in English and Polish, with a language switch"
```

---

### Task 5: Names move out of the simulation

**Files:**
- Create: `game-engine/src/i18n/en/names.ts`, `game-engine/src/i18n/pl/names.ts`
- Modify: `game-engine/src/sim/object-kind.ts`, `unit-kind.ts`, `animal-kind.ts`, `resource-kind.ts`, `tiles.ts` (remove `name` and `RESOURCE_NAMES`/`TILE_NAMES`). Update every reader found by `grep -rn "\.name\b\|RESOURCE_NAMES\|TILE_NAMES" src tests`: `src/game/tile-hover.ts`, `src/game/failure-text.ts`, `src/ui/building-panel.ts`, `opening-panel.ts`, `training-section.ts`, `building-text.ts`, `cost-text.ts`, `raid-text.ts`, `resource-bar.ts`, and the tests `building-mesh-factory`, `economy`, `population`, `structures`, `world`, `game-map`.
- Test: `game-engine/tests/names.test.ts`

**Interfaces:**
- Produces `EN.names` with these members:
  - `objects: Record<ObjectKind, string>`
  - `units: Record<UnitKind, string>`
  - `animals: Record<AnimalKind, string>`
  - `resources: Record<ResourceKind, string>`
  - `terrain: Record<TileType, string>`
- English text is copied from the removed fields. `pl/names.ts` opens with a comment holding the glossary table from Global Constraints. Resource names are the lower-case forms used inside sentences ("wood" / "drewno").
- The text modules touched here change their signatures to take `m: Messages` as their first parameter, for example `costText(m: Messages, cost)` and `buildingInfoLines(m: Messages, info)`. Their callers pass `texts.messages` for now; Tasks 6–8 finish those widgets.
- Sim tests that used `.name` as an assertion label use `EN.names.objects[kind]`. Tests may import any layer.
- `tests/game-map.test.ts`'s `TILE_NAMES` check moves to `names.test.ts`.

- [ ] **Step 1: Write the failing test**

```ts
it('names every kind in both languages', () => {
  for (const m of [EN, PL]) {
    for (const kind of Object.values(ObjectKind)) expect(m.names.objects[kind]).not.toBe('');
    // the same for UNIT_KIND_LIST, ANIMAL_KIND_LIST, RESOURCE_KINDS, Object.values(TileType)
  }
});
it('uses the glossary', () => {
  expect(PL.names.objects[ObjectKind.Keep]).toBe('Twierdza');
  expect(PL.names.objects[ObjectKind.Hovel]).toBe('Chata');
  expect(PL.names.objects[ObjectKind.WoodcutterHut]).toBe('Chata drwala');
  expect(PL.names.objects[ObjectKind.Stockpile]).toBe('Skład');
  expect(EN.names.terrain[TileType.Water]).toBe('Water');
});
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `npx vitest run tests/names.test.ts`
Expected: FAIL

- [ ] **Step 3: Add the name tables, remove the simulation's names, and fix every reader**

`npx tsc --noEmit` lists every reader that still uses a removed field. Work until it is clean.

- [ ] **Step 4: Run the whole suite and confirm the simulation is unchanged**

Run: `npm test`
Expected: PASS, including `sim-purity`, `layers` and the determinism self-test checksum (`SELF_TEST_EXPECTED` is not edited).

- [ ] **Step 5: Commit**

```bash
git commit -m "sim: kinds lose their display names; i18n names them in English and Polish"
```

---

### Task 6: HUD and in-game messages

**Files:**
- Create: `game-engine/src/i18n/{en,pl}/hud.ts`, `game-engine/src/i18n/{en,pl}/failures.ts`
- Modify: `src/ui/hud.ts`, `raid-warning.ts`, `raid-text.ts`, `opening-text.ts`, `outcome-text.ts`, `status-text.ts`, `src/game/failure-text.ts`, `status-display.ts`, `tile-hover.ts`, `build-controller.ts`, `building-input.ts`, `game.ts`, `raid-alert.ts`, `map-widgets.ts`
- Test: update `tests/failure-text.test.ts`, and extend `tests/raid-text.test.ts`, `opening-text.test.ts`, `outcome-text.test.ts` and `status-text.test.ts`

**Interfaces:**
- Consumes: `TextScope`, `TextPick`, `plural`.
- Produces:
  - The `Hud` constructor takes `texts: TextScope`.
  - `Hud.showMessage(text: TextPick)`, `Hud.setLiveMessage(text: TextPick | null)` and the defeat banner take `TextPick`. These bind the message line, so a message on screen follows a language change.
  - `HudTileInfo.name`, `objectName` and `objectState` become `TextPick`.
  - `commandFailureText`, `buildFailureText` and `trainFailureText` return `TextPick`.
  - `REASON_TEXT` moves to `failures.reasons: Record<FailureReason, string>`.
  - The other text modules return `TextPick`, or take `m: Messages` when called on every frame.
- Lines redrawn every frame (clock, FPS, tile line) read `texts.messages`. Lines set on events use `texts.bind`.
- `Game` owns the scope it gives the HUD and the map widgets, and disposes it where it already disposes them.

- [ ] **Step 1: Turn the existing text tests into both-language tests (failing)**

Each existing `expect(x).toBe('English')` becomes `expect(x(EN)).toBe('English')`, and each gets a Polish twin with the expected Polish text. Add one plural case per counted word, for example `soldierCountText(PL, 22)` ends with the `few` form.

- [ ] **Step 2: Run them to make sure they fail**

Run: `npx vitest run tests/failure-text.test.ts tests/raid-text.test.ts tests/opening-text.test.ts tests/outcome-text.test.ts tests/status-text.test.ts`
Expected: FAIL

- [ ] **Step 3: Move the text into `hud` and `failures`, and bind the widgets**

- [ ] **Step 4: Run the tests and the type check**

Run: `npx vitest run tests/failure-text.test.ts tests/raid-text.test.ts tests/opening-text.test.ts tests/outcome-text.test.ts tests/status-text.test.ts && npx tsc --noEmit`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git commit -m "ui: HUD and game messages in English and Polish"
```

---

### Task 7: Build bar, building panel and resource bar

**Files:**
- Create: `game-engine/src/i18n/{en,pl}/build.ts`
- Modify: `src/ui/build-tool.ts` (labels become `TextPick`), `build-bar.ts`, `build-button.ts`, `cost-text.ts`, `building-panel.ts`, `building-text.ts`, `training-section.ts`, `facing-panel.ts`, `resource-bar.ts`, `opening-panel.ts`, `minimap.ts` (titles, if any), `src/game/build-input.ts`, `building-input.ts`
- Test: update `tests/build-bar.test.ts`, `build-tool.test.ts`, `building-text.test.ts` and `cost-text.test.ts`

**Interfaces:**
- Consumes: `EN.names` (Task 5), `TextScope`.
- Produces:
  - `BuildCategoryTab.label: TextPick` and `BuildToolButton.label: TextPick`. Building buttons use `(m) => m.names.objects[kind]`, so a building has one name in both the bar and the panel.
  - Tooltips (`title`) are bound with `bindAttribute`.
  - Every widget's constructor takes `texts: TextScope`.
- The `build-bar` test's `button(name)` helper finds buttons by their English title. Keep it and build the bar with `Translator('en')`. Add one test that switches to Polish and finds `Twierdza (`.

- [ ] **Step 1: Update the tests for both languages (failing)**
- [ ] **Step 2: Run them to make sure they fail**

Run: `npx vitest run tests/build-bar.test.ts tests/build-tool.test.ts tests/building-text.test.ts tests/cost-text.test.ts`
Expected: FAIL

- [ ] **Step 3: Move the text into `build`, and bind the widgets**
- [ ] **Step 4: Run the tests and the type check**

Run: the same `npx vitest run …` command, then `npx tsc --noEmit`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git commit -m "ui: build bar, building panel and resource bar in English and Polish"
```

---

### Task 8: Lobby, online match and loading

**Files:**
- Create: `game-engine/src/i18n/{en,pl}/lobby.ts`, `game-engine/src/i18n/{en,pl}/match.ts`
- Modify: `src/game/lobby-text.ts`, `match-end-text.ts`, `online-lobby.ts`, `online-match.ts`, `match-status.ts`, `game-launcher.ts` (overlay), `src/ui/lobby-browser.ts`, `lobby-room.ts`, `online-badge.ts`, `loading-overlay.ts`, `src/game/world-gen-job.ts` (stage labels, if they are shown text)
- Test: update `tests/lobby-text.test.ts`, `match-end-text.test.ts` and `online-badge.test.ts`

**Interfaces:**
- Produces:
  - `lobbyRefusalText(message: string): TextPick`
  - `LOBBY_CLOSED_TEXT` becomes `lobby.closed` in the messages.
  - `onlineBadgeText(state): TextPick`
  - `matchEndText(…)` and `onlineFailureText(…)` return `TextPick`, or an `EndText` whose fields are `TextPick`.
  - `lobby.refusals: Record<RefusalCode, string>`, with `RefusalCode` as a string-literal union in `src/i18n/en/lobby.ts`, plus `lobby.unknownRefusal`.
- Lobby and player names typed by players are shown as they are, never looked up.

- [ ] **Step 1: Update the tests for both languages (failing), including the unknown code**

```ts
it('falls back in the current language for a code it does not know', () => {
  expect(lobbyRefusalText('HubException: SomethingNew')(EN)).toBe('The server could not do that just now.');
  expect(lobbyRefusalText('HubException: SomethingNew')(PL)).toBe(PL.lobby.unknownRefusal);
});
```

- [ ] **Step 2: Run them to make sure they fail**

Run: `npx vitest run tests/lobby-text.test.ts tests/match-end-text.test.ts tests/online-badge.test.ts`
Expected: FAIL

- [ ] **Step 3: Move the text into `lobby` and `match`, and bind the widgets**
- [ ] **Step 4: Run the tests and the type check**

Run: the same `npx vitest run …` command, then `npx tsc --noEmit`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git commit -m "ui: lobby, online match and loading screen in English and Polish"
```

---

### Task 9: The guard test and the rules in `AGENTS.md`

**Files:**
- Create: `game-engine/tests/player-text.test.ts`
- Modify: `AGENTS.md` (root), `game-engine/AGENTS.md`, `backend-server/AGENTS.md`

**Interfaces:**
- The test scans `src/ui/` and `src/game/` for a string or template literal assigned to `textContent`, `innerText`, `title` or `placeholder`, or passed to `setAttribute('aria-label' | 'title' | 'placeholder', …)`. Pattern: `/\b(?:textContent|innerText|title|placeholder)\s*=\s*['"`]|setAttribute\(\s*['"](?:aria-label|title|placeholder)['"]\s*,\s*['"`]/`.
- Exempt files, listed by name in the test: `src/game/dev-aids.ts`, `debug-handles.ts`, `match-debug-tools.ts`, `self-test-page.ts`, `self-test-script.ts`, `determinism-self-test.ts`.
- An empty string (`= ''`) is allowed: clearing text is not showing text.

- [ ] **Step 1: Write the test, with a first case checking the pattern itself (as `effect-rules.test.ts` does)**

```ts
it('recognises literal text', () => {
  expect(LITERAL_TEXT.test("el.textContent = 'Start'")).toBe(true);
  expect(LITERAL_TEXT.test('el.textContent = `Seed: ${s}`')).toBe(true);
  expect(LITERAL_TEXT.test("el.textContent = ''")).toBe(false);
  expect(LITERAL_TEXT.test('el.textContent = text')).toBe(false);
});
it('keeps player-facing text in src/i18n', () => {
  expect(offenders()).toEqual([]);
});
```

- [ ] **Step 2: Run it, and move any text it finds into the messages**

Run: `npx vitest run tests/player-text.test.ts`
Expected: PASS once nothing is left. Each offender it finds is a string Tasks 4–8 missed, so add it to the messages in both languages.

- [ ] **Step 3: Write the rules**

Copy the three `AGENTS.md` changes word for word from the spec's section "Changes to the `AGENTS.md` files". The `src/i18n/` layer row was added in Task 2.

- [ ] **Step 4: Commit**

```bash
git commit -m "docs: every name and sentence shown to the player has English and Polish text"
```

---

### Task 10: Polish layout and the gate

**Files:**
- Modify: `game-engine/src/ui/ui.css` (only if a check below fails)

- [ ] **Step 1: Check the screens in Polish in the preview**

Check each screen at 1280×720 and 1920×1080: the start menu, the lobby browser and room, the HUD, the build bar (every category tab), the building panel (a barracks with training), the resource bar and the match end banner. No label may overflow its box or be cut off, and the Polish letters ą ć ę ł ń ó ś ź ż must show in the serif font. Fix overflow with wrapping or `font-size` in `ui.css`, never by shortening a translation.

- [ ] **Step 2: Switch the language back and forth on the start menu, then start a game**

Expected: there are no console errors (`read_console_messages`), and the game starts in the chosen language.

- [ ] **Step 3: Run the gate**

Run: `npm test && npm run build` (from `game-engine/`)
Expected: both pass. Record the output for the PR.

- [ ] **Step 4: Commit any layout fixes**

```bash
git commit -m "ui: Polish labels fit the menus and bars"
```
