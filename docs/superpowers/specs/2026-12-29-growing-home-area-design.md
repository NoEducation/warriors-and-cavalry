# The home area grows with the Keep

## Why

The owner asked that upgrading the Keep makes the area where building is allowed, the circle round the starting position, grow.
Until now it kept the same size for the whole match.

## Design

| Keep | Radius in tiles | Land |
| --- | --- | --- |
| As first built | 48 | 100 % |
| Upgraded | 60 | 156 % |
| Gothic | 72 | 225 % |

- The growth (`areaGrowth` in `KEEP_CONFIG`) is one of the Keep's limits, like its soldiers. The centre stays the start spot.
- `HomeAreas` holds the areas of a match as they are now. The match checksum already includes each radius.
- When the upgraded Keep is gone, the area shrinks back. What was built on the outer land stays.
- Other players may not place new gathering buildings on the land gained. Those already there stay.
- Start spots are at least 160 tiles apart and two gothic areas reach 144, so neighbours never meet.
- The new land becomes explored, because the game refuses to build on unexplored ground.
- An enemy's ring changes size only while its middle is in sight, so it does not give an upgrade away.
- Raider waves, which appear 24 tiles past the edge, move out with it.
- Computers get the same growth. They look for sites, and defend, as far as their area reaches.

## Approaches

- **A radius that follows the Keep (chosen):** the existing circle and all its rules stay as they are.
- **Growth with every keep technology:** more steps, but the owner asked for upgrades, and the technologies already add storage.
- **A per-tile owner grid:** free shapes, but far more state for nothing asked for.

The three sizes, the shrinking and the hidden enemy ring are the builder's choices.
