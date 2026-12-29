# Start screen: four zones over a live 3D map

## Intent

The first screen a player sees is today one small panel in the middle of a dark page: title, seed field, game type
switch, language switch, Start, server status. It works but looks rough and plain. The owner wants a polished,
rounded start screen in the style of modern game title screens: the game's name top left, the game menu on the left,
the player top right, news and status bottom right, all over a living picture of the game's own world.

## Goals

- Four zones, each in a fixed corner of the window:
  - **Top left: the game's name.** A small gold crest line (three stars), "Warriors" and below it, smaller and in
    italic gold, "and Cavalry". The tagline is dropped from this screen.
  - **Left: the game menu.** One rounded plaque panel holding the entries, each a button with a drawn icon in front:
    - **Play vs computer** (game type `computer`): the main entry, a red banner button with gold trim, larger than the
      rest. Icon: a play triangle.
    - **Hold off raiders** (game type `raiders`). Icon: crossed swords.
    - **Play online** (game type `online`): disabled, as today, until the server answers. Icon: a globe.
    - Under the entries a quiet line: **Map seed 482913** (the field, editable) and a dice button that rolls a new seed.
      The invalid-seed hint shows under it, as today.
  - **Top right: the player.** A shield crest, the player's name (the remembered online name, else the default name in
    the player's language: `loadPlayerName`), "Guest · saved in this browser", and the EN · PL language switch.
  - **Bottom right: the chronicle.** A plaque titled "Chronicle" with the version and one line about the latest change,
    and the server status under it, a gold dot when connected (today's status text).
- **Style: heraldic plaques.** Solid dark panels with rounded corners (about 10–14 px), a gold trim border, the serif
  font the HUD already uses, colours from `ui/colors.css` (new colours are added there, nowhere else). Smooth, not
  rough: no jagged edges, soft hover (gold border, slight lift of the colour), visible keyboard focus.
- **Background: a live 3D map.** A fixed, hand-picked showcase map, drawn with the game's own renderer, the camera
  slowly circling a point of it. The left side of the screen is darkened by a gradient so the menu reads well.
- Every new word on the screen has an English and a Polish version in `src/i18n/`.

## Non-goals

- Restyling the lobby browser, lobby room, loading overlay or the in-game HUD. They keep their current look; they may
  follow later.
- Editing the player's name on this screen (it stays in the lobby), sign-in, accounts, avatars.
- A settings screen. Language sits top right; there is nothing else to put in settings yet.
- A news feed from the server. The chronicle line is a text in the game's i18n files, changed by hand with releases.
- Phone layouts. The screen must not break below about 1000 px wide, but small screens are not designed for.

## Anti-goals

- The menu must never wait on the background: if the map is not ready, the menu is already usable over a plain sky.
- Pressing a menu entry must not be noticeably slower than today because the background is still being made.
- No new npm packages (no icon font). Icons are drawn in code like the game's other icons.
- The background must not cost a busy GPU loop while nobody sees it (hidden tab) or after the game starts.

## Approaches for the background

1. **A fixed scenic map (chosen).** On page open, make one small map from a fixed showcase seed in the world-generation
   worker and draw it with `WorldView` and the pixel renderer; the camera circles a chosen point. Water, mist and other
   render-side motion come with the existing layers. Thrown away when a game's world is shown. Reuses what exists,
   always looks good because the seed is chosen to, and does not fight the seed controls.
2. **The map you are about to play.** Shows the current seed's map and rebuilds on every new seed or game type. Saves
   the second load on Play, but a map takes seconds to make, so the background would keep rebuilding while the player
   rolls seeds. Rejected.
3. **A screenshot of a map.** Cheapest at run time, but it does not move and goes stale whenever the art changes,
   which works against why the owner wants 3D. Rejected.

## Decided

- **Layout and style** as in the goals: variant "B, heraldic plaques", with the icon idea of variant "A".
- **Background:** approach 1.
- **A menu entry starts the game at once.** There is no separate Start button and no game type switch: the entry *is*
  the game type. The seed line applies to whichever entry is pressed (online: the first seed offered for a new lobby,
  as today).

## Calls made by the designer (the owner can overturn them)

- **Showcase map.** Its own seed and size in `GAME_CONFIG` (e.g. `menuSeed`, `menuMapSize`); the map is smaller than a
  game map (start at 128 tiles, raise it if the edges show) so it is quick to make. The seed is picked by looking:
  water, forest, a hill or mountain in view. It is made as game type `raiders` (no rival castle) unless a castle in
  view looks better.
- **No simulation behind the menu.** The world is drawn but not ticked; whatever the render layers animate on their
  own clock moves (water, mist, birds where they do). If it looks dead, ticking a few peasants is a later step.
- **Camera.** The game's `CameraRig`, focused on a chosen point at a medium distance and turned a little each frame
  (one full circle in about two minutes), following the ground height as in the game. With
  `prefers-reduced-motion: reduce` it stands still.
- **Fade in.** Until the map is ready the screen shows today's night sky gradient (`--sky`, `--sky-dark`); the drawn
  map fades in over about a second.
- **One renderer for the page.** A canvas has one WebGL context; the background and the game must not each make a
  `THREE.WebGLRenderer` on `#game`. The `PixelRenderer` is created once (by the launcher) and handed first to the
  background, then to the `Game`. Its creation is also where "no WebGL" is found: then the screen stays on the sky
  gradient and the menu still works (the error shows, as today, only when a game is started).
- **Lifetime.** The background runs while the start screen or the online lobby screens are up, and stops and disposes
  its world view the moment a game's world is shown. Its frame loop stops with the background, and it does not run
  while the tab is hidden (the browser stops animation frames then; no background clock is needed).
- **Worker contention.** The world-generation worker makes one map at a time. If a menu entry is pressed while the
  background map is still being made, the background's request is interrupted (forgotten) and the game's map comes
  next; the small map size keeps that wait short.
- **Game type in the URL.** With no switch, `?mode=` no longer chooses anything; it only says which entry gets the
  keyboard focus when the screen opens (Play vs computer by default). Leaving an online match (`backToMenu`, which
  reloads with `?mode=online`) therefore lands with Play online focused, not started.
- **Chronicle text.** `menu.chronicle` in `src/i18n/{en,pl}/menu.ts`: a title, the version, the latest change line.
  The version is written there too, by hand, until the game has a version number of its own.
- **Icons.** Play, crossed swords, globe, dice and the shield crest are drawn on the 16 × 16 grid of
  `ui/icon-shapes.ts` and added to `ui/icons.ts`, in the gold and parchment of the menu.
- **Readability.** A dark gradient from the left edge to about 45 % of the width, and a soft dark one in the bottom
  right corner, both in `index.html`/`ui.css`, over the canvas and under the panels; the existing `#vignette` stays.

## Added on 2026-12-29: a castle, by day and by night

The owner asked for a castle on this screen, shown at night when it is night by the browser's clock.

- **The castle** stands on the same showcase map, on the plain between the sea and the mountains
  (`GAME_CONFIG.menuCastle`): a gothic keep behind great walls, a garrison, farms outside. `raiseShowcaseCastle` builds it
  with the game's own commands before the world is first drawn, so it changes with the game's art. The world is still not
  ticked. Letting the computer player build it was rejected: it would need thousands of ticks before the menu shows.
- **The camera** circles the castle, which stands right of the middle, beside the menu.
- **The hour** is the browser's local time, read every frame, and lit as in the game: full night from 21:00 to 4:00, dusk
  and dawn in the two hours before and after. The seasons are left out.

## Constraints

- `game-engine/AGENTS.md` rules: kebab-case file names, the project's gate before any merge or PR, small commits.
- All visible text through the text scopes (`TextScope.bind`), so switching language changes the screen in place.
- The online flow is unchanged in behaviour: `OnlineMatch` still takes over `#menu` for the lobby screens.
- The `?selftest` dev page keeps working without the background.

## Left to the builder

- The exact module split (for example a `menu-backdrop.ts` in `game/` owning the showcase world, camera and frame loop;
  a `start-menu.ts` rewritten for the zones), CSS structure, and which existing pieces (`GameTypeSwitch`,
  `LanguageSwitch`) are kept, reshaped or dropped.
- How the background is handed over from the start screen to the lobby screens and stopped when a world is shown.
- Picking the showcase seed, the focus point and the camera distance by looking at them.
- Tests for the pure parts (camera circling, the menu's entries and seed handling), alongside the existing menu tests.

## Done when

- Opening the game shows the four zones in the heraldic style over the sky, then the live map fades in and slowly
  turns; switching EN/PL changes every word in place.
- Each entry starts its game type with the seed from the seed line; Online is disabled until the server answers.
- Once a game's world is shown, the background no longer draws or holds its world.
- Without WebGL, or if the showcase map fails, the menu works over the sky gradient.
- The game-engine gate passes.
