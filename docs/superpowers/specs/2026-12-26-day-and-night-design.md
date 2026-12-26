# Day and night

Status: asked for by the owner on 2026-12-26 ("add a day and night cycle; at night the sight should decrease and each
building should light its torches, with light from them; it should have some vibe"). Built directly; the owner reviews
the result.

## Intent

Night should change how the game feels and how safe the player is: the land turns blue and dim, the castle becomes an
island of firelight, and an enemy comes much closer before anyone sees them.

## The day

The game clock already runs: a day is 2400 ticks (4 minutes at 1x) and a match starts at 06:00.

| Hours | Phase | Real time at 1x |
| --- | --- | --- |
| 06-19 | Day, as the game looked before | 130 s |
| 19-21 | Dusk: copper light, torches catch one after another, sight shrinks | 20 s |
| 21-04 | Night: blue moonlight, ground mist, torches | 70 s |
| 04-06 | Dawn: cold rose light, torches go out, sight grows back | 20 s |

## Approaches

1. **Grade the drawn picture and add the torchlight in the fog-of-war pass (chosen).** The pass already knows the place
   on the map behind every pixel. Torches are drawn as light volumes into a light texture, so hundreds cost little and
   no material changes.
2. Real three.js point lights. Every material pays for every light in the scene; a castle has hundreds of torches.
3. Only tint the picture. Cheap, but there would be no light from the torches.

## Design

- **Darkness** (`src/sim/daylight.ts`): 0 by day to 1 at night, from the tick alone, so every player online has the same
  night.
- **Sight**: `PlayerSight` multiplies every radius by a share that falls to `SIGHT_CONFIG.nightShare` at full night. Explored
  land stays explored.
- **The rules do not change.** The distance at which soldiers notice and fight enemies (`sight` in `UNIT_KINDS`) is the
  same at night, and so are checksums, seeds, the network protocol and the computer player.
- **Torches** (`src/render/night/`): every building carries torches, on its walls where a wall is there to hold them,
  else on a post. Long walls carry one on every fourth piece. Each has its own moment in the dusk to catch and in the
  dawn to go out. They burn on enemy buildings too, where the player knows of them.
- **Light**: warm, flickering, fading with distance and turned surfaces, with a halo in the air round each flame.
- **Mood**: moonlight takes most of the colour, mist drifts over low ground, the birds roost and the birdsong is
  muffled.

## Known limits

- Torchlight passes through walls: there are no shadows from it.
- The computer player is not hindered by the night.

## Steps

1. Darkness and sight, with tests. 2. Torch places and lighting times, with tests. 3. The light and the grade. 4. Birds
and sound. 5. Look at it in the game, tune, measure, then the gate.
