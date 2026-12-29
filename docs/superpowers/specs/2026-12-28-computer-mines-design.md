# The computer's quarries and iron mines: design

## What Dominik asked for (2026-12-28)

The computer has trouble finding places for its quarries and iron mines. It should scout for such a place, build there and defend it.

## Before

Two causes, measured on maps 1 to 13 with four Hard computers each (52 homes):

- **It did not look far enough.** The search ended 96 tiles from the keep. Ground farther off counted as not existing, for good: 8
  homes had no quarry and 11 no castle wall by tick 9000.
- **It looked too slowly.** The search went outward tile by tile, and only while there was wood for the building. Before it reached
  far ground, a barracks or a soldier had spent the wood, and it went on much later: 15 homes got their first quarry only after tick 4000.

Nobody defended a mine outside the home area.

## Scouting

- `DepositScout` knows every patch of quarry ground and iron ore on the island (`depositsOf`). Patches wholly inside another home area
  are left out. Those nearer its own home than any enemy's come first, by distance from the keep; the contested ones follow.
- A patch is used only when a worker can walk to it, searched as far as workers search. The answer is looked up again after
  `dropRetryTicks`.
- `MineSites` offers the sites patch by patch, so a site is known in the first think that can pay for it.
- The computer reads the map for this, as it always has. It sends no soldier out to explore.

## Building

The order is now the same for every home: the first barracks, then the quarries of the opening. Once the home guard stands, training leaves the wood for the
quarry. Quarries first left the computer with 2 soldiers instead of 6 at tick 3000, when the first attacks come.

## Defending (`OutpostWatch`)

- Mines outside the walls, close together, form an **outpost**.
- **Guards.** Soldiers beyond an attack's minimum and the tower archers, at most `homeGuard`, stand beside the mines, never on the
  mine ground. They count as the home guard, so attacks stay as strong.
- **Help.** An enemy within 30 tiles of an outpost brings everyone but the attack group, tower archers included, all at once. An enemy
  in the home area comes first. When all together are too weak, the guards fall back to where the army gathers.
- Tower archers count as home guard too: otherwise a small army with towers was split in three and beaten piece by piece.

Towers beside far mines are not possible: castle pieces may only stand in the home area.

## Results

By tick 9000, before and after:

| Level | Homes | With a quarry | Median tick of the first | With walls | With an iron mine |
| --- | --- | --- | --- | --- | --- |
| Easy (maps 2, 5, 10) | 12 | 9 → 12 | 4600 → 4200 | 9 → 12 | none, by its level |
| Medium (maps 2, 5, 10) | 12 | 9 → 12 | 3850 → 2200 | 8 → 12 | 11 → 12 |
| Hard (maps 1 to 13) | 52 | 44 → 52 | 2850 → 2600 | 41 → 52 | 49 → 51 |

Hard against the previous Hard, both sides swapped on every map:

- 24 wars to tick 10,000: 245 soldiers left against 284, 27 mines lost against 14. It is a little weaker early, when it pays for quarries and walls.
- 16 wars to tick 22,000: 3 won, 4 lost, 9 undecided; 280 soldiers against 296, 27 mines lost against 35.

## Approaches considered

1. **Look the ground up on the whole map (chosen).** Exact and cheap: patches never change.
2. A larger search radius. The slow search would take even longer to reach far ground.
3. A map that always places a quarry near each start. That changes maps for players too, and is not what was asked.
