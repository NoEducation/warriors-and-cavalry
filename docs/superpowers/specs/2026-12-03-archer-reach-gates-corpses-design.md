# Archer reach rings, climbing through gates, climbing inside towers, corpses

## What changes

- **Reach from height.** An Archer's reach is calculated from how far it stands above its target:
  `reachFor(kind, drop) = reach + min(heightReachMax, floor(heightReachFactor * sqrt(drop)))` in `Battlefield.ts`.
  An Archer's reach is 12 on level ground (sight 16), `heightReachFactor` 7.6 and `heightReachMax` 16 in
  `COMBAT_CONFIG`: twice the first version. The same rule covers walls (a drop of 1.2: +8), towers (2.55: +12), the
  keep's corner tower (3.74: +14) and hills; shooting level or uphill gives nothing. The square root makes each extra
  unit of height worth less than the one before. Raider archers follow the same rule.
- **Standing heights in one place.** `STAND_HEIGHTS` and `standHeight` in `src/sim/standHeight.ts` say how high a
  walker stands on every tile. The simulation reads them for reach; the wall, tower and keep shapes are built to them
  and rendering's `walkHeight` is `standHeight`, so what is drawn and what is calculated cannot drift apart.
- **Reach bands.** Each selected player Archer gets a faint, feathered band on the ground about where its arrows stop
  (`ReachRings`). Its shape is worked out by `reachOutline`: in each of 72 directions, out to the first tile the
  archer could not strike by `reachFor`, then smoothed. It is longer down a slope and shorter toward a rise. The band
  fades in from 1.8 tiles inside and out 1.2 tiles past, at most 17% opaque, so it hints at the distance rather than
  drawing a line.
- **Gates lead up.** A gate tile is now walk class `Stairs`: walkers pass through it on the ground as before, and a
  climbing walk may step from it onto the wall beside it. Raiders still see gates as blocked.
- **Climbing inside.** The step between the ground and a lookout takes `climbStepTicks` (20 ticks, 2 s). It is drawn
  as a walk to the foot of the tower, a wait out of sight, and a walk out at the top (`stepPosition.ts`); health bars
  and selection rings hide meanwhile.
- **Corpses.** Drawing only: when a unit is gone from the world, `UnitCorpses` keeps its body lying on its back where
  it was last drawn for 30 s, then sinks it out of sight over 12 s. The simulation still removes the dead at once.
- **One battlement look.** `addParapet` in `battlements.ts` builds the breastwork and capped merlons (two to a tile's
  length) round any walk area. Walls, the tower top and all three keep roofs use it, so they look alike and change
  together.
