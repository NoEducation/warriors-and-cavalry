# Archer reach rings, climbing through gates, climbing inside towers, corpses

## What changes

- **Reach from height.** An Archer on a wall top reaches 3 tiles farther than on the ground (was 2); on a lookout (a
  tower or the keep roof) 6 farther (was 3). `reachOn(kind, walkClass)` in `Battlefield.ts` is the one rule, used by
  the simulation and by the reach rings.
- **Reach rings.** Each selected player Archer gets a faint, soft-edged circle on the ground at the edge of its reach
  (`ReachRings`): a band that fades to nothing on both sides, following the terrain. The reach itself is measured as
  `max(|dx|, |dy|)`, so the circle is a close guide, not the exact square.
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
