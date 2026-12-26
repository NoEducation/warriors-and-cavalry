# Two fogs of war

Status: asked for by the owner on 2026-12-26 ("two types of the fog of war: a blank, hand-sketched map, like in Total
War: Shogun, for terrain not yet covered, and a second one for terrain you saw but where no unit is present now").
Built directly; the owner reviews the result.

## Intent

Scouting should matter. Land nobody of yours has seen is a hand-drawn chart; land you have seen but do not watch is
remembered, dimmed and without news.

| State of a tile | Drawn as | What it tells |
| --- | --- | --- |
| Unexplored | A flat parchment chart: rough coast lines, sea strokes, inked mountains | Roughly where land, sea and mountains are. No forests, deposits, buildings or figures |
| Explored, not in sight | The real land, darker and greyer | Terrain, and enemy buildings as last seen. No enemy figures, animals, new or razed enemy buildings |
| In sight | As before | Everything |

## Approaches

1. **A view of one player, kept beside the world (chosen).** `PlayerSight` reads the world and belongs to the drawing
   side. The rules, seeds, checksums and the network protocol stay as they are.
2. Fog inside the simulation, with rules and the computer player bound by it. Fairer to the human, but every client
   would compute four sights in lockstep, the checksums change, and the computer player would need scouting. Later.
3. Only darkening the picture. Cheap, but enemies would still walk visibly through the dark.

## Design

- **Sight** (`src/sim/player-sight.ts`): circles around the home slot's units, workers and buildings (`SIGHT_CONFIG`).
  Light cavalry sees farthest of the soldiers, towers and the keep farthest of the buildings. The home area is explored
  from the start and in sight during the opening. A tile stays in sight for one second after the last look, so edges
  do not flicker. Mountains do not block sight.
- **Memory.** Enemy buildings are shown as last seen: added, removed, captured and upgraded ones change only when their
  place comes into sight (`WorldChangeQueue`).
- **Picture** (`src/render/fog/`): the scene is drawn to a texture with its depth, then one pass finds each pixel's place
  on the ground and paints the chart, the dimming, or nothing. The chart is a flat sheet at the height of the lowland.
- **The chart** is drawn in the shader from a small texture of the distance to a roughened coast and the share of rock,
  so its lines stay sharp at every zoom. The minimap paints the same chart.
- **Clicks and sound** follow what is seen: hidden enemies cannot be targeted or hovered, unseen places are silent, and
  nothing can be built on unexplored ground. The check for building is in the game, not in the rules.
- When the match ends for the player, everything is revealed.

## Constraints and known limits

- Every client still holds the whole world (lockstep), so a changed client could show it all. Only sending each
  player what they may see would prevent that.
- The computer player still knows the whole map.
- Trees felled out of sight disappear at once in explored land.

## Steps

1. Sight, with tests. 2. Memory of buildings and hidden figures, with tests. 3. The chart's data, with tests. 4. The
pass. 5. Minimap, clicks, sound, building. 6. Compare in the game, measure, then the gate.
