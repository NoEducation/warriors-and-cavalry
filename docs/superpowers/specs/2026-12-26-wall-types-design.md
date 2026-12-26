# Wall types: design

## What Dominik asked for (2026-12-26)

- A cheaper wall that takes less space and that no unit can use, to separate the sections of a castle.
- Three steps of castle wall: a low one from the start, then today's wall once unlocked, then a new, best one.

Decided on a card: the thin wall uses one map tile and is drawn thin. (Standing between tiles was the alternative.)

## The walls

| Wall | From | Price | Health (improved) | Walk height | Soldiers on top |
| --- | --- | --- | --- | --- | --- |
| Thin wall | start | 1 stone | 60 | none | never |
| Low wall | start | 1 stone | 80 (120, 160) | 0.7 | yes |
| Wall (today's) | High walls | 2 stone | 150 (225, 300) | 1.2 | yes |
| Great wall | Great walls | 5 stone | 300 (450, 600) | 1.7 | yes |

- **Technologies.** High walls (20 wood, 60 stone, 30 s) unlocks the Wall; Great walls (60 wood, 140 stone, 40 iron,
  90 s) needs High walls. Buttressed walls and Dressed stone strengthen all three walls soldiers stand on.
- **Raising.** Drawing a better wall over an own lower one raises it in place. It costs the difference in price plus the
  repair of what the old wall had lost, and it follows the building rules (research, no enemy near). Any wall drawn over
  an own damaged wall that it does not raise repairs it, as today.
- **Thin wall.** Blocked for every walker, friend or enemy; stairs do not lean on it, a wall walk does not go on into it.
  Gates open in it. It is drawn as arms from the middle of its tile to every neighbour it should meet, corners included,
  so a diagonal line has no gaps. It blocks shots at ground height and can be attacked like any wall.
- **Where walls meet.** Walks of different heights join. The side of a wall above a lower neighbour shows stone. Stairs
  rise as high as the wall they lean on.
- **The command.** `placeWallLine` carries the `kind` of wall.
- **The computer** builds with the best wall it knows. On medium and hard, once its ring stands, it upgrades its keep,
  researches High walls and raises the ring.

## Approaches considered

1. **Four object kinds (chosen).** Every rule asks for a kind's price, health and height already, and the great gate
   showed how a technology unlocks a kind.
2. One Wall kind with a type field: every table keyed by kind (prices, names, icons, health) would need a second key.
3. Wall steps as levels, applied to all standing walls when researched: no choice between cheap and strong, and it
   would clash with Buttressed walls and Dressed stone.

## Not in this change

A wall between tiles; a gate made for the thin wall.
