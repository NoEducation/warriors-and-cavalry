# Bigger, detailed trees and living water

Status: asked for by the owner on 2026-12-26 ("trees should have more details and be bigger; water should look like real
water with waves, reflecting light"). Built directly; the owner reviews the result.

## Intent

Trees are smooth low-poly balls on sticks, about as tall as a hovel, standing in rows. The sea is a nearly black sheet
with one grey line at the shore. Trees should read as pines, oaks and birches that tower over the people under them; the
sea should move, catch the sun and break on the beach.

## Approaches

1. **Render-only: richer geometry in two levels of detail, and waves lit per pixel (chosen).** No textures, no new
   dependencies, every seed and the determinism checksum untouched, and it runs on integrated graphics.
2. Leaf textures on cut-out cards. Softer foliage, but it needs image assets or generated ones, shimmers at the game's
   low resolution and costs overdraw.
3. A mirrored second render of the scene for the water. True reflections of trees and castles, but it draws everything
   twice, which integrated graphics cannot spare.

## Design

- **Size.** Trees are about twice as tall and half as wide again. A tree still takes one tile.
- **Shape.** Pines have tiers of drooping, jagged boughs; oaks a forked trunk under several clumps of leaves with loose
  sprays at their edge; birches slender, marked trunks with airy crowns; dead trees forked branches with twigs.
- **Detail.** Each species has a detailed shape for close views and a light one for far views. The shader adds leaf and
  bark grain that fades out with distance, and crowns sway in the wind.
- **Variety.** Every tree has its own hue, and stands a little off its tile's centre so forests show no rows. Its stump
  stands where it stood.
- **Water.** Crossing swells and finer ripples give every pixel a slope. From it come the reflected sky (stronger at low
  angles), glitter from the low sun, light and dark wave sides and white caps far out. Waves too small for a pixel fade.
- **Shore.** A map of the distance to land, next to the depth, makes breakers roll in and swash along the beach in lines
  of even width; shallow water is clear, with moving nets of light on the sand.
- **Night** needs nothing new: the picture is lit by the hour after it is drawn.

## Constraints and non-goals

Nothing in `src/sim/` changes: a tree blocks, feeds and falls as before. The sea surface stays one flat plane, so tiles
near the beach are never flooded. No mirror images of trees or buildings in the water; no rivers or lakes of a new kind.

## Steps

1. Tree shapes, with tests. 2. Tree material and levels of detail. 3. Shadows, stumps and birds follow the new size.
4. Shore distance, with tests. 5. Water shader. 6. Compare in the game at three zooms, by day and at night, and measure
the frame rate; then the gate.
