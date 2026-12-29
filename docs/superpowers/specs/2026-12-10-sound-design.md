# Sound: effects, wordless voices and a medieval soundtrack

## Intent

The game is silent today. The owner wants the full atmosphere of a classic castle-building game: the world sounds
alive (axes on trees, bows, hammers, birds), units answer when you select and order them, and a medieval soundtrack
plays underneath, turning tense when raiders come. Units speak **without words for now** (grunts, "hm?", "hup!",
battle shouts); spoken lines in English and Polish may replace them later, so the design leaves room for that.

## Goals

- **Effects for what happens on the map**, heard when it happens near where the camera looks:
  - Woodcutter: an axe knock on each strike while `chopping`; a creak and a thud when a tree falls.
  - Other workers at work (quarry, iron, workshops): a tool sound per building kind on each strike, where the pose
    already shows a strike. Kinds with no fitting sound stay quiet.
  - Archer: a bow twang on each strike (the same moment `ArrowFlights` looses an arrow), a thud when it lands.
  - Spearman: a hit sound on each strike.
  - A soldier, raider or peasant dying: a short cry.
  - A building placed or a wall stretch built: a hammer/stone thud. A building destroyed: a crash.
  - A new raid wave: a war horn (alongside `RaidAlert`'s warning), heard wherever the camera is.
  - Match won / lost: a short stinger.
- **Wordless voices** for the player's own soldiers (only soldiers can be selected; peasants and raiders make
  effects such as death cries, never voices):
  - Selecting soldiers: one acknowledgement ("hm?", "aye-like" grunt), per unit kind.
  - A move order: one "hup!"; an attack order: one battle shout.
  - One voice per action, never one per selected unit; a short cooldown so rapid clicks do not chatter.
- **Ambience**: a quiet outdoor loop (wind, birds) under everything while a world is shown.
- **Music**: a playlist of a few calm medieval tracks during peace, crossfading to a battle track while a raid is
  under way or the player's soldiers are fighting, and back when it is over. The start menu plays its own track.
- **Controls**: mute, music volume and effects volume (voices count as effects), remembered between visits like the
  language. Reachable from the start menu and during a match. Labels in English and Polish.
- **Polite start**: nothing plays until the player's first click (browsers require it; the start menu provides it).

## Non-goals

- Spoken lines in any language (later; see "Room for spoken lines").
- True 3D / HRTF sound. Volume and left/right pan from the camera are enough for an overhead camera.
- Hearing what the other player's camera sees, or syncing sound between players. Sound is local to each player.
- Composing music. Tracks are taken from free libraries.
- A full options screen. The controls are one small popover.

## Anti-goals (failure even if it works)

- **Sound touches the simulation.** Nothing under `src/sim/` changes; sound only reads the world. A replay or an
  online match is identical with sound on or off.
- **A wall of noise.** Forty archers firing must not mean forty twangs: a cap per sound and a cap overall.
- **A burst on return.** Coming back to a tab that kept simulating while hidden must not play the backlog.
- **Sound on load.** Nothing blasts before the player has clicked.
- **Licence trouble.** No file whose licence is unclear.

## Constraints

- `game-engine/AGENTS.md` says "No image, model or audio asset files yet". This change replaces that line: **audio
  files are allowed under `public/audio/`, only CC0 (public domain)**, each listed with its source URL and author in
  `public/audio/LICENSES.md`. Images and models stay code-built. *(My call: CC0 only, so the game needs no in-game
  credits screen. CC-BY tracks can be added later together with a credits screen.)*
- No new npm dependencies: the browser's Web Audio API only.
- No promises in `src/` (enforced): loading and decoding go through `Effect.callback` (the callback form of
  `decodeAudioData`), like the other async edges in `src/game/`.
- Simulation purity and the layer table (`tests/layers.test.ts`) stay enforced; the new folder joins the table.
- Two languages: every control label in `src/i18n/en/` and `src/i18n/pl/`.
- Files stay under ~150 lines, one class per file, kebab-case names, config in one frozen `AUDIO_CONFIG`.

## Approaches

1. **Our own audio layer on Web Audio** *(picked)*. A new `src/audio/` folder; the frame loop updates a `SoundScape`
   that notices new moments by reading the world, the way `ArrowFlights` notices strikes. Files ship with the game;
   effects are decoded up front, music is streamed. Volume and pan come from the camera. No new packages; sound stays
   apart from drawing.
2. **three.js positional audio** (`AudioListener`, `PositionalAudio` on scene objects). Real 3D sound for free, but it
   ties sound to the render layer, and pooling and capping get awkward. Overhead, 3D adds little over volume and pan.
3. **Howler.js.** Handles sprites, pooling and browser quirks, but is a new dependency for what Web Audio already does.

The owner picked 1.

## Design

### Layers

| Folder | Holds | May depend on |
| --- | --- | --- |
| `src/audio/` | Noticing sound moments in the world, the mixer, voices, music, ambience | `src/sim/` (read only); `src/render/peasant-pose.ts` |

`src/audio/` does not import `three`; from `src/render/` it reads only `peasant-pose.ts` (three-free), so the axe
knock and the drawn swing share one timing. `src/game/` wires it: it passes the camera's view as plain data
each frame, and tells it about selections and orders. The volume popover is a widget in `src/ui/`.

### Parts

- **`SoundCues`** (pure, testable in Node with a real `World`): each frame, compares the world with what it last saw
  and returns the new moments as plain data: `{ cue, x, z }` (cue names like `axe`, `treeFall`, `bowLoose`,
  `arrowHit`, `spearHit`, `death`, `buildingPlaced`, `buildingDestroyed`, `raidHorn`). It keeps the last strike tick
  per unit (as `ArrowFlights` does), the last chop moment per woodcutter, known buildings and units. The axe moment
  follows the work pose: the strike begins at `workRaiseShare` of each `workPeriod`, so the knock lands when the axe
  does. On a new world, or on the first frame after the tab was hidden, it records the state without reporting
  anything. It ignores moments older than `AUDIO_CONFIG.staleSeconds` of game time.
- **`Mixer`**: owns the one `AudioContext` and three gain buses (master → music, effects, ambience). `play(cue, at)`
  picks one of the cue's variants at random (2–4 per cue, so repeats do not sound mechanical), with a small random
  pitch shift, and applies:
  - **distance and pan** from a `Listener { x, z, radius }` (the point the camera looks at and how far the view
    reaches): full volume near the centre, fading to silence at `radius`, panned by the side of the screen;
  - **caps**: at most N plays of one cue at once and M sounds overall; the quietest are dropped first.
  Cues heard everywhere (horn, stingers, voices) skip distance.
  *(2026-12-29)* Every file is brought to its cue's loudness (`sound-character.ts`), measured when it is first played,
  so work stays a quiet background and danger stands out. Sounds also lose their high tones with distance, grow
  quieter as the camera zooms out, and never repeat the recording just played. How many play at once is per cue.
  `Math.random` is fine here: this layer is not the simulation.
- **`Voices`**: `selected(kind)`, `ordered(kind, 'move' | 'attack')`, with a per-action cooldown. It looks up a line
  by `(language, unitKind, cue)` and falls back to the wordless set. Today only the wordless set exists.
- **`MusicPlayer`**: an `HTMLAudioElement` per track, routed into the music bus, so tracks stream instead of being
  decoded whole. Moods `menu`, `peace`, `battle`; peace shuffles its playlist; a mood change crossfades over a few
  seconds. Battle while a raid wave is alive or the player's soldiers struck in the last few seconds, with a hold
  time so it does not flip back and forth.
- **`Ambience`**: one looped bed on the ambience bus while a world is shown.
- **`AudioSettings`**: `{ muted, music, effects }` in `localStorage` (as `language.ts` does), with defaults
  muted = false, music = 0.5, effects = 0.8.
- **`SoundControl`** (`src/ui/`): a speaker button that opens a popover with a mute toggle and two sliders. On the
  start menu next to the language switch, and in the match HUD.

### Lifecycle

- The start screen shows a loader until its showcase map is drawn (at most `GAME_CONFIG.menuWaitSeconds`); then the
  menu, the map and the music appear together. No music plays before that, whatever the player clicks.
- The `AudioContext` is created when the menu shows or at the first click, whichever comes first, and effect files load
  then, in the background. Where the browser allows sound only after a click, the music starts at the first one.
  Nothing waits for them: a cue whose file is not decoded yet is skipped.
- Pause (Space): no new world moments, so no effects. Music and ambience go on.
- Faster game speed: moments come faster; the caps keep it bearable.
- Hidden tab: the context is suspended and resumed on return, and `SoundCues` resyncs without playing.
- The start menu's turning showcase map gets the menu track only, no effects or ambience. *(My call: the menu
  should feel calm.)*
- Back to the menu / new map: effects and ambience stop and `SoundCues` resets; music crossfades to `menu`.

### Files

```
game-engine/public/audio/
  LICENSES.md            one row per file: file, source URL, author, licence (CC0)
  sfx/   axe-1.ogg, axe-2.wav … death-1.wav … horn-1.ogg …
  voices/wordless/  spearman-select-1.flac … archer-attack-4.flac
  music/ banners-at-dawn.mp3 (menu); market-morning.mp3, the-long-road.mp3, evening-by-the-river.mp3 (peace);
         hold-the-walls.mp3, ride-of-the-cavalry.mp3 (battle)
  ambience/ outdoors.mp3
```

Files ship in the format their source came in (OGG, FLAC, MP3), or as 16-bit mono WAV where the source was WAV or
AIFF; every current browser decodes all four. A manifest in code (`sound-files.ts`) maps each cue to its files, so a missing cue is a type error, not silence.
Budget: about 15 MB in all, most of it music; effects short and mono.

The music (since December 2026) is composed for the game and rendered from the recorded instruments of VSCO 2 Community
Edition (CC0).

Sources: CC0 packs from Kenney, OpenGameArt and Freesound (CC0 filter). Each download is listed for the owner (file,
source, size) and approved before it is fetched.

### Room for spoken lines

`Voices` looks up `(language, unitKind, cue)` first. Adding Polish and English lines later means dropping files into
`voices/en/` and `voices/pl/` and listing them in the manifest; no code changes elsewhere.

### Tests

- `SoundCues` test-first with a real `World`: an archer's strike gives one `bowLoose`, not one per frame; a felled tree
  gives one `treeFall`; a new world or a resync reports nothing; old moments are dropped.
- `Mixer` volume/pan and capping as pure functions (`sound-math.ts`) tested in Node; the `AudioContext` part has no
  Node stand-in and is checked in the browser.
- `Voices` cooldown and fallback, `MusicPlayer` mood choice (raid, recent strike, hold time) as pure logic.
- `AudioSettings` read/write with a storage stand-in, like `player-name.ts`.
- The layer and purity tests cover the new folder.

## Left to the builder

- The file format: one that loops gaplessly and decodes in current Chrome, Firefox and Safari (Ogg Vorbis or Opus are
  the likely picks; check Safari).
- The exact numbers in `AUDIO_CONFIG`: caps, fade radius, cooldowns, crossfade and battle hold times, stale window.
- Which worker building kinds get a tool sound, and the picked files themselves (within CC0 and the budget).
- Where exactly the speaker button sits in the HUD.
