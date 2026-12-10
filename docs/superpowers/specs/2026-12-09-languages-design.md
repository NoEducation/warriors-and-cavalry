# Languages: English and Polish, switched live from the menu

Status: **decided**. The owner's decisions are at the end.

## Intent

Everything the game shows the player is written in English today, straight into the widgets
(`textContent = 'Map seed'`). The owner wants the game in **English and Polish**. The player picks the language in
the menu, and the change takes effect at once, **without reloading the page**. From now on every name and sentence
shown to the player must exist in both languages, and the `AGENTS.md` files must say so.

## Goals

- Every piece of player-facing text has an English and a Polish version.
- The start menu has a language switch. Changing it rewrites everything already on screen, at once, with no reload
  and no change to the game world.
- The choice is remembered between visits. The first visit follows the browser's language.
- A missing or misspelt Polish entry is a **type error**: `npm run build` fails, not the player's screen.
- Polish plurals are correct ("1 drzewo, 2 drzewa, 5 drzew").
- The `AGENTS.md` files require both languages for every new name and sentence.

## Non-goals

- Languages other than these two. The design allows a third without changes to the mechanism, but none is planned.
- An in-game options panel. The mechanism works during a match too, but the first version puts the switch on the
  start menu only.
- Translating text that players type (player names, lobby names) or the developer-only pages and logs: the self-test
  page, `dev-aids`, the debug tools, console output, and the start-up error for a broken `index.html`.
- Any change to `backend-server/`. The server sends codes for refusals; the two English default names it can make are never reached (see *The server* below).

## Anti-goals

- **No new dependency.** No i18n library: two languages need a typed object and a few lines of code (the owner
  chose this over i18next, Paraglide and FormatJS).
- **No language in the simulation.** `src/sim/` must not hold display text or know the language. Two players with
  different languages play the same online match, and their worlds must stay identical.
- **No string keys.** No `t('menu.start')` lookups that only fail at run time.
- **No page reload** to change the language.

## Design

### Messages are typed objects

The English messages are the source of truth. Each area has its own file, to keep files under 150 lines:

```ts
// src/i18n/en/menu.ts
export const menu = {
  title: 'Warriors and Cavalry',
  tagline: 'Raise a keep, put your people to work, hold the land.',
  mapSeed: 'Map seed',
  seedHint: 'A seed is a whole number from 0 to 4294967295.',
  start: 'Start',
};

// src/i18n/en/hud.ts
export const hud = {
  seed: (seed: number): string => `Seed: ${seed}`,
  trees: (count: number): string => `${count} ${count === 1 ? 'tree' : 'trees'}`,
};
```

A message is either a string or a function of its values. The function form gives typed parameters for free, so
there is no `{seed}` placeholder syntax to parse and no way to forget a value.

`src/i18n/messages.ts` puts the areas together and defines the type:

```ts
export const EN = { menu, hud, lobby, buildings, failures /* … */ };
export type Messages = typeof EN;
```

The Polish files are typed with the English shape:

```ts
// src/i18n/pl/menu.ts
import type { Messages } from '../messages';
export const menu: Messages['menu'] = {
  title: 'Wojownicy',
  tagline: 'Wznieś twierdzę, zatrudnij swoich ludzi, utrzymaj ziemię.',
  mapSeed: 'Ziarno mapy',
  // …
};
```

The compiler checks the translations in three ways:

- A Polish entry that is missing is an error.
- An extra or misspelt entry is an error, because TypeScript rejects unknown properties in an object literal.
- A function with the wrong parameters is an error.

The Polish text is written in the same change. The owner reviews the wording in the PR.

### Polish plurals

Polish needs three plural forms. `src/i18n/plural.ts` uses the browser's built-in `Intl.PluralRules`, which is not
a new dependency:

```ts
/** The form of a counted word for `count` in `language`: one (1), few (2–4, 22–24 …) or many (5–21, 25 …). */
export function plural(language: Language, count: number, forms: PluralForms): string;

// pl/hud.ts
trees: (count) => `${count} ${plural('pl', count, { one: 'drzewo', few: 'drzewa', many: 'drzew' })}`,
```

Numbers that need separators are formatted with `Intl.NumberFormat`, also built in.

### The Translator

`Translator` (`src/i18n/translator.ts`) is a plain class with one instance for the whole page. `main.ts` creates it
and passes it to `GameLauncher`, which passes it on to the widgets and text modules that need it. It is never a
global, following the same "one owner" rule as the `World`.

| Member | Does |
| --- | --- |
| `language: Language` | The current language (`Language` is an `as const` object, `{ en, pl }`) |
| `messages: Messages` | The current language's messages, read as `translator.messages.menu.start` |
| `setLanguage(language)` | Switches the dictionary, saves the choice, updates `<html lang>` and `document.title`, then re-applies every bound text |
| `scope(): TextScope` | Gives a widget its own set of bindings (below) |

**Remembering the choice.** The language is stored in `localStorage` under `wac.language`. The first time, it
follows `navigator.language`: anything starting with `pl` gives Polish, everything else English. The language is
read before the first widget is built, so a Polish player never sees English first.

### How the text on screen follows a change

Widgets build their DOM by hand and nothing re-renders automatically, so each widget tells the Translator which of
its texts depend on the language. There are three kinds of text, and each has one rule:

| Kind | Today | After |
| --- | --- | --- |
| Set once when the widget is built | `h1.textContent = 'Warriors and Cavalry'` | `texts.bind(h1, (m) => m.menu.title)` |
| Set once with a value | `seedLine.textContent = \`Seed: ${seed}\`` | `texts.bind(seedLine, (m) => m.hud.seed(seed))` |
| Redrawn all the time | clock, tile line, resource amounts, building panel | They read `translator.messages` on every redraw. Nothing else changes |

`TextScope` (`src/i18n/text-scope.ts`) holds a widget's bindings:

- `bind(element, pick)` sets the text now and again after every `setLanguage`. A variant sets an attribute
  (`title`, `placeholder`, `aria-label`) instead of `textContent`.
- `dispose()` drops the bindings. The widget calls it when it is removed (for example on "New map" or when leaving
  the lobby), so old widgets are not kept alive by the Translator.

**Messages already on screen** (a lobby refusal, the server status line, a "Cannot build: …" line) are currently
stored as finished English sentences. These widgets will store **what happened** instead (the refusal code, the
failure reason, the values) and build the sentence through a binding, so it is rewritten when the language changes.

**Re-applying redraws nothing else.** `setLanguage` only rewrites text. It sends no command, touches no `World`
and redraws no three.js scene, so it is safe in the menu, in the lobby and during a match.

### The language switch

The start menu gets a **Language** fieldset next to *Opponent*, with two radio buttons styled like the game type
switch. Each language is named in its own language ("English", "Polski"), so a player who picked the wrong one can
still find their way back. Choosing one calls `translator.setLanguage(…)`, and the menu itself changes language
immediately, before Start is pressed.

### Names come out of the simulation

The simulation's tables now hold display names that the UI reads directly:

| Where | Today | After |
| --- | --- | --- |
| `src/sim/object-kind.ts` | `name: "Woodcutter's hut"` on every kind | No `name`. `messages.objects[kind]` |
| `src/sim/unit-kind.ts` | `name: 'Spearman'` | No `name`. `messages.units[kind]` |
| `src/sim/animal-kind.ts` | `name: 'Deer'` | No `name`. `messages.animals[kind]` |
| `src/sim/resource-kind.ts` | `RESOURCE_NAMES` | Removed. `messages.resources[kind]` |
| Tile hover's terrain name | English text | `messages.terrain[kind]` |

The message tables are typed as `Record<ObjectKind, string>` (and the same for units, animals, resources and
terrain), so **adding a kind to the simulation without naming it in both languages fails the build**. The game
world does not change: these fields are never read by the simulation's rules.

### Text modules stay pure

The existing text modules (`failure-text.ts`, `lobby-text.ts`, `match-end-text.ts`, `server-status-text.ts`,
`building-text.ts`, `cost-text.ts`, `opening-text.ts`, `outcome-text.ts`, `raid-text.ts`, `status-text.ts`) keep
their job: turning game state into sentences. Instead of holding English tables, they take `messages: Messages` as a
parameter. They stay pure and are tested with both `EN` and `PL`.

### The server

`backend-server/` sends refusal codes (`LobbyFull`, `ServerDraining` …), never sentences, and `lobby-text.ts`
turns them into text. One exception was found in review: the server names a lobby created with a blank name
"<host>'s game", and the hub names a player who sent none "Player". The game never relies on those: it fills both
defaults from `lobby.defaultName` and `lobby.defaultPlayer` before sending, so the server still needs no change. The rule is added to the
`AGENTS.md` files (below) so it stays that way.

### Files and layers

New folder `src/i18n/`:

| File | Holds |
| --- | --- |
| `language.ts` | `Language` (`as const`), the saved and detected language |
| `translator.ts` | `Translator` |
| `text-scope.ts` | `TextScope` |
| `plural.ts` | `plural`, number formatting |
| `messages.ts` | `EN`, `PL`, `Messages`, `messagesFor(language)` |
| `en/*.ts`, `pl/*.ts` | One file per area: `menu`, `lobby`, `hud`, `build-bar`, `building-panel`, `objects`, `units`, `failures`, `match` … |

The layer table gets a new row: `src/i18n/` may depend on `src/sim/` **types only** (to key names by `ObjectKind`
and the other kinds). `src/ui/` and `src/game/` may depend on `src/i18n/`. `src/sim/`, `src/render/`,
`src/input/`, `src/multiplayer/` and `src/ai/` may not. `tests/layers.test.ts` is updated to match.

### Enforcement

- **Types:** the Polish messages, the kind name tables and the message parameters (above).
- **`tests/player-text.test.ts`** (new): no string or template literal is assigned to `textContent`, `innerText`,
  `title`, `placeholder` or `aria-label` in `src/ui/` or `src/game/`. User-facing text must come from `src/i18n/`.
  The developer-only files listed under *Non-goals* are exempt, by name.
- **`tests/plural.test.ts`**: Polish forms for 0, 1, 2, 4, 5, 12, 21, 22, 25, 112 and English for 0, 1, 2.
- **`tests/translator.test.ts`**: `setLanguage` rewrites bound text, updates `lang` and the title, saves the choice,
  and drops a scope's bindings after `dispose`.
- **Every function message** is called with sample values in both languages and must return non-empty text.

### Layout

Polish words are often longer than English ones ("Chata drwala" for "Woodcutter's hut"). The build bar buttons,
the resource bar, the building panel and the menus are checked in Polish at the usual window sizes, and the labels
wrap or shrink rather than overflow. The serif font stack must show the Polish letters (ą ć ę ł ń ó ś ź ż). The
system fonts already do, and no font file is added.

## Changes to the `AGENTS.md` files

**`AGENTS.md` (root)**, under *Rules for the whole repository*:

> - **Two languages.** Everything shown to the player — names of buildings, units, resources and terrain, buttons,
>   labels, hints, messages and errors — has an English and a Polish version. The game holds the text
>   (`game-engine/src/i18n/`). The server sends codes, never sentences, and the game turns them into text.

**`game-engine/AGENTS.md`**:

- A row for `src/i18n/` in the layer table (as above).
- A new section, *Player-facing text*:

> - **Every name and sentence shown to the player has an English and a Polish entry** in `src/i18n/en/` and
>   `src/i18n/pl/`. Adding a building, unit, resource, terrain, button, hint or message means adding both entries
>   in the same change. The Polish files are typed with the English shape, so a missing entry fails the build.
> - Never write player-facing text in a widget. Read it from `translator.messages`. Text set once is bound with
>   the widget's `TextScope` (`texts.bind(el, (m) => m.menu.start)`), so it follows a language change. A widget
>   disposes its scope when it is removed. (`tests/player-text.test.ts` enforces this.)
> - Messages that hold values are functions (`seed: (seed: number) => …`), not placeholder strings. Counted words
>   use `plural()`, because Polish has three forms.
> - A message already on screen is stored as what happened (a code, a reason, values), not as a finished sentence,
>   so it can be rewritten in the new language.
> - `src/sim/` holds no display text: kinds are named in `src/i18n/`, keyed by the kind.
> - Developer-only text (the self-test page, debug tools, console output) stays English only.

**`backend-server/AGENTS.md`**: one line saying that player-facing results and refusals are codes, never sentences,
because the game translates them.

## Order of work

1. `src/i18n/` (language, translator, text scope, plurals, the message types), with its tests and the layer row.
2. The start menu and the language switch. At this point the feature can be seen working.
3. The remaining widgets and text modules, one area per commit (HUD, build bar, building panel, lobby, match, …),
   each with its English and Polish entries.
4. Names out of `src/sim/` (objects, units, animals, resources, terrain).
5. `tests/player-text.test.ts`, then the `AGENTS.md` changes.
6. A layout check in Polish, with screenshots for the PR.

## Owner decisions

- **The game's name in Polish is "Wojownicy"** (2026-12-10). It is used for the start menu title and for
  `document.title` when the language is Polish. In English the name stays "Warriors and Cavalry".
- **Polish terms** (2026-12-10). They open the glossary at the top of the `pl/` folder, so later entries stay
  consistent:

  | English | Polish |
  | --- | --- |
  | Keep | twierdza |
  | Hovel | chata |
  | Woodcutter's hut | chata drwala |
  | Stockpile | skład |
  | seed | ziarno mapy |

- **The language switch is on the start menu only** (2026-12-10). No in-game options panel in this change.
