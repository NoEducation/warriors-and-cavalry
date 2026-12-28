# Round tower: design

## What Dominik asked for (2026-12-28)

A new, round type of tower that is better than the current one: more health, more soldiers, the same amount of space. It
costs more and needs a technology.

## The two towers

| | Tower | Round tower |
| --- | --- | --- |
| Tiles | 2 × 2 | 2 × 2 |
| Health (improved twice) | 400 (550, 700) | 800 (1100, 1400) |
| Soldiers with a place on top | 4 | 8 |
| Price | 20 stone | 20 wood, 50 stone |
| From | start | the technology Round towers |
| Key | 0 | O |

- **Technology.** Round towers (60 wood, 130 stone, 40 iron, 90 s) comes third in the towers' row, after Tower buttresses
  and Ironbound towers. Those two strengthen both kinds of tower.
- **Room.** A move order gave each soldier a tile, so four filled a tower and the fifth went onto the wall. A tile of a round
  tower has two places, and the tower is filled to its eighth place before the group spreads on. As everywhere, this is
  where a group spreads to, not a hard limit.
- **Standing on it.** The eight stand in a ring inside the battlements, each at a place of its own. The rings shown before
  the order lie on those places.
- **What stays the same.** Height, and so the range of archers and how far the tower sees; reached from walls and stairs
  only; captured by holding its top; may stand on rock; its door can be turned.
- **The look.** A stone drum on a sloped base, a crown on corbels, battlements in a ring. Walls beside it run on to the
  drum, paved like their walk. Research adds splayed buttresses, then iron bands and spikes.
- **The computer** does not research or build round towers. It mans one it captures, and counts an enemy's as a guard.

## Approaches considered

1. **An object kind of its own (chosen).** Price, health, technology and icon are all keyed by kind, as for the walls and the
   great gate. Rules about towers ask `isTower`, not for one kind.
2. A third level of the Tower: research would turn every standing tower round for free, and there would be no choice
   between cheap and strong.
3. A footprint of 3 × 3 tiles for more room: asked not to take more space.

## Not in this change

Rebuilding a standing square tower as a round one in place: it has to be demolished first.
