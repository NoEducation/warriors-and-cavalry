# Building facing, wall joins, raid warning and minimap — design

Four player-facing improvements, all in `game-engine/`.

## 1. Wall joins (no gap between a wall and a tower)

A Tower stands 0.2 inside its footprint (0.1 margin plus the shaft's 0.1 inset), so a Wall or a Gate pier beside it
leaves a strip of open ground. A Wall or Gate now carries a **join** on every side whose neighbour is a Tower: a stone
block from its tile edge into the Tower's footprint, as tall as the wall walk, closing the strip.

- Joins are visual only (`src/render/wallJoins.ts`); the simulation is unchanged.
- A Gate joins only on its pier sides (across its passage), never across its opening.
- `BuildingLayer` rebuilds the Wall and Gate meshes beside any castle piece that is added or removed, so the order in
  which the player builds them does not matter.

## 2. Facing chosen while placing

Gates, Stairs and Towers have a **facing**, stored on the object so every peer draws it the same way.

- `Facing` (`north | east | south | west`) lives in `src/sim/Facing.ts` with `autoFacing`, the rule that used to live in
  the render layer (`gatePassage`, `stairsFacing`): a Gate passes across the wall beside it, Stairs climb toward their
  wall, a Tower's door faces south.
- `placeBuilding` takes an optional `facing`; without one the simulation stores `autoFacing`. A malformed facing is an
  `UnknownCommand`. `MapObject.facing` is set only for turnable kinds and is fed into the world checksum.
- Gate: north/south facing → north–south passage; east/west → east–west. Stairs: the side they climb toward. Tower: the
  side its door faces (the model is turned about its centre).
- While a turnable tool is selected, **R** turns the facing clockwise (Shift+R anticlockwise) and a small panel above
  the build bar shows it, with turn buttons and **Auto** (back to the automatic rule). The facing goes back to Auto
  when the tool changes. The ghost shows the facing that will be built.

## 3. Raid warning

When a new wave appears, a banner near the bottom of the screen says *Raiders approach from the north-east!* with an
arrow pointing toward them **relative to the camera** (it turns with Q/E). It disappears after 12 seconds.

- Game layer only: `RaidWarning` (game) watches `world.raids.wave`; on a new wave it takes the raiders that are new
  since the last frame and their centre, and the direction from the player's home area (or Keep) to them.
- The arrow angle comes from that world direction and the camera's yaw; the compass word from the world direction.

## 4. Minimap

A square map in the top-right corner (`Minimap`, ui) drawn on a canvas:

- terrain colours (water, grass, rock, …) rendered once per world;
- buildings (own: gold), soldiers (own: blue dots), raiders (red dots), redrawn a few times a second;
- the camera's focus as a white frame.
- **+ / −** buttons zoom between 1×, 2× and 4×, centred on the camera focus; a click on the minimap moves the camera
  there.

## Testing

- Sim (test-first): `autoFacing`, `placeBuilding` with and without facing, malformed facing, checksum includes facing.
- Render: wall joins on the sides next to a Tower; `BuildingLayer` rebuilds a wall when a Tower appears beside it.
- Game/UI: pure helpers for compass words, arrow angle and minimap zoom window are unit-tested.
