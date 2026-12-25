# Mountain detail and soft ground edges

Status: asked for by the owner on 2026-12-25 ("rework current mountains: add deepness, more details, a smoother
grass/mountains edge; the graphic between terrains has too big a step"). Built directly; the owner reviews the result.

## Intent

Mountains look like smooth dark cloth with thin worm-like lines, and their foot is a staircase of dark tiles on bright
grass. They should read as deep, craggy rock that grows out of the meadow, and no two kinds of ground should meet at a
line that follows the tile grid.

## Approaches

1. **Render-only: blended ground, baked light and finer rock geometry (chosen).** The map, its rules and every seed stay
   as they are, so online matches and the determinism checksum are untouched.
2. Taller, reshaped mountains in the generator. More drama, but it changes every seed, the passes and quarry sites, and
   would not soften the edges.
3. Only new colours. Cheap, but the tile staircase and the flat faces stay.

## Design

- **One colour per corner.** A corner's ground is a weighted mix of the 6 x 6 tiles around it (`ground-blend.ts`), the
  same from every side. This replaces one colour per tile type at the same corner.
- **Rock breaks through in patches.** The ground's and the rock's colours are both sent to the shader, which chooses
  between them per pixel by weight and noise. Stones and dusty ground lie in front of the rock.
- **Deeper mountains.** Rock tiles nobody can stand on (cliffs and peaks) are drawn with four times the triangles and
  carry crags and ledges. Every point touching a tile that can be walked or built on keeps its height exactly.
- **Baked light.** Mountains cast a soft shadow away from the sun, and hollows and gorges are darker (`terrain-light.ts`).
- **Rock detail.** Tilted strata, crags, cracks and grain in three dimensions, so steep faces do not stretch, with the
  light following them; patchy snow on ledges above the snow line. Detail fades out with distance.
- **Tufts** thin out towards rock and are darker in a mountain's shadow.
- Chunks become indexed: corners are shared, so there are far fewer vertices even with the finer rock.

## Constraints

- Nothing in `src/sim/` changes. Sky, fog, sun and the pixel look do not change. No new dependencies.
- Picking still uses the height grid; on unwalkable rock the drawn ground may differ from it by up to about half a unit.
- Quarry ground and iron ore stay easy to spot, since buildings depend on them.

## Non-goals

Real-time shadows; shadows of mountains on trees, buildings and figures; new map shapes.

## Steps

1. Ground weights and corner colour, with tests. 2. Baked light, with tests. 3. Mountain relief, with tests. 4. Indexed
chunks. 5. Shader. 6. Tufts. 7. Compare in the game at three zooms, then the gate.
