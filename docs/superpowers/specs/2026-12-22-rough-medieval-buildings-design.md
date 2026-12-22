# Rough medieval buildings

Status: approved by the owner on 2026-12-22.

## Intent

The 14 building models are mostly straight boxes with painted patterns, and look neat and toy-like. Remake them with
more geometry and a rough look from the 1100s–1200s, so the world feels hand-built and grim.

## Approaches

1. **Reshape the models in code (chosen).** Changes the outlines and keeps the repository rule that models are built in code.
2. Better surface patterns only. Cheap, but the outlines stay boxy.
3. Downloaded models. Breaks the rule that models are built in code.

## Design

- **Houses and workshops:** crooked hewn posts, bulging daub with bare wattle patches, thick sagging thatch with ragged
  eaves. Cottages have smoke holes, not chimneys; small shuttered openings and plank doors.
- **Keep, tower, gate, walls, stairs:** uneven stones that stick out, sloped bases, chipped battlements, round arches.
  Wooden fighting galleries on the tower and gate; heavy ironbound gate doors.
- **Work sites:** rough props (split logs, baskets, barrels, carts), mud and straw.
- **Colours:** soot, moss, damp stone, grey old wood; less orange and yellow. No roof tiles on the siege workshop.
- **Detail:** about 3–5 times today's triangles per building, at most about 2 times for walls.

- **Barracks (owner's request, 2026-12-22):** a completely new design, not a rougher version of the old hall. A two-storey
  hall, stone below and jettied timber above, hung with kite shields; a lookout tower on stilts; and a drill yard inside a
  palisade of sharpened stakes.

- **Wheat farm (owner's request, 2026-12-22):** drilled rows of real wheat that grow, ripen and sway, with a trodden path
  to a post mill whose sails turn with game time. The farm still works as before; the mill is for show.

## Constraints

- Unchanged: footprints, gameplay, `STAND_HEIGHTS`, open gate passages, team banners, one mesh and one draw call per
  building, `src/sim/`.
- Irregularity is fixed (hashed from a salt), so every building of a kind looks alike and rebuilds look the same.
- Walls still join flush with their neighbours and with towers.
- Frame rate in a large castle is compared before and after.

## Order

The hovel and keep come first. The owner sees screenshots of them before the other 12 are remade.

## Non-goals

New buildings, gameplay changes, damage states, several variants of one building, downloaded assets.

## Measured

One castle (about 130 walls, 4 towers, a keep and 25 other buildings) on Intel Iris Xe, median time to draw a frame:
about 17 ms with the old models and 20 ms with the new ones at camera distance 60; about 15 ms and 17 ms at distance 24.
