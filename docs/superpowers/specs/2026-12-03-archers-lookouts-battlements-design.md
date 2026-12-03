# Archers, lookouts and battlements

## Goals

1. An Archer is easy to tell from a Spearman at the default camera distance.
2. Archers reach farther from high places: +2 tiles on a wall top (unchanged), +3 on a tower or the keep roof.
3. Soldiers can stand on the keep roof.
4. A tower is a way up: soldiers climb it from the ground and walk on onto the walls beside it.
5. Archers sent onto a wall do not pile onto tiles other soldiers already hold.
6. Wall tops read as battlements: an even crenellated parapet along a run, with the walk clear between.

## Simulation

- New walk class `WalkClass.Lookout` for tower and keep tiles. Lookouts and wall tops form the top level
  (`isTopLevel`). `canStep`: from the ground or stairs a walker steps straight into a lookout in `Climb` mode only;
  from a lookout it steps straight down onto the ground in any mode; top-level tiles join each other as before.
  Raiders and peasants walk in `Ground` mode and so never climb.
- `Battlefield.reach`: Archer +`wallTopReachBonus` (2) on `Top`, +`lookoutReachBonus` (3) on `Lookout`. Spearmen
  strike only on their own level, now counting lookouts as the top level.
- `spreadTiles`: a move order onto the top level spreads breadth first along the joined wall walk, towers and keep
  roof (up to 96 tiles); on the ground ring by ring as before. Tiles other living player soldiers stand on (or are
  walking to) are handed out last.
- Known trade-off: a climbing soldier may path through a tower or the keep (up one side, down the other).

## Rendering

- Archer: a tinted hood with cape and tail (green for the player), a quiver with fletched arrows on the back, a
  longbow. Spearman: helmet, a shield in the side's colour on the left arm, spear.
- `walkHeight`: the keep roof is the hall roof, or the corner tower top on the keep's 2 x 2 corner; `onRoof` keeps a
  walker standing on a keep tile within the roof, since the roofs are smaller than the footprint.
- Wall picking (`raycastWallTop`, `wallRun`) treats every top-level tile as a target.
- `WallShape` takes the sides to put battlements on (`wallParapets`: sides with no Wall, Gate, Tower or Stairs next
  to them). Battlements are a breastwork and two capped merlons per side, inside the tile. `BuildingLayer` remakes the
  walls beside any such piece when it is built or removed.
