# The Hard computer's castle: design

## What Dominik asked for (2026-12-26)

The computer's castle is too simple. On the highest level it should build something more defendable, with several wall
sections and towers.

## Today

On every level the computer builds one 8 × 8 box of walls round its keep, with one gate and two towers on the side of
its enemy. On Hard it then sits on full stone stores: wood, not stone, limits it.

## The castle

Hard keeps that box as its **inner ward** and builds an **outer ward** round it.

```
TT.......TT...TT.......TT      T  tower        G  gate
TT#######TT#G#TT#######TT      #  wall         K  keep
 #                     #
 #     front court     #       The enemy is at the top. Between the walls lie four sections: the front court,
 #                     #       two side yards and the back yard, each closed off by walls with gates.
 #     TT      TT      #
 ##G###TT##G###TT###G###
 #      #      #       #
 #      # KKKK #       #
 G side # KKKK # side  G
 # yard # KKKK # yard  #
TT      # KKKK #       TT
TT      #      #       TT
 ##G####################
 #                     #
 #      back yard      #
 #                     #
TT#########G#TT########TT
TT           TT        TT
```

- **Outer wall.** 4 to 9 tiles outside the inner one, each side at its own distance, so it fits between mines, water and slopes.
  Water and cliffs that nobody can cross count as wall.
- **Towers.** One at each corner, two beside the front gate, one on each side wall and one by the back gate: nine, and the
  two of the inner ward. A tower whose ground does not carry one is left out and the wall goes on through its place.
- **Gates.** The front gate faces the enemy, in line with the inner gate. A gate in each other side shortens the workers' way
  to the fields and woods: with a back gate alone the town grew much slower.
- **Sections.** Four cross walls run from the corners of the inner wall to the outer one, each with a gate for the
  castle's own people. Whoever breaks through the outer wall stands in one section, with two more walls to go.
- **Room for the town.** Buildings may stand in the side and back yards against the inner wall. The front court, the tiles
  round every gate and a lane two tiles wide inside the outer wall stay free.
- **Order.** The inner ward first, as today; then the front gate and its towers, the front wall and its corners, the other gates and
  sides, the cross walls, the last towers, and stairs in the front and back yards.
- **Stone.** The outer ward leaves a reserve of stone for buildings and builds its walls some tiles at a time, so it does not
  hold back the army.
- **Repairs.** A lost piece is built again, in the same order.
- **Afterwards.** The keep's upgrade and High walls as today, now for all walls, then the technologies Splayed towers and
  Buttressed walls.
- **Archers.** Two per tower as today, first beside the outer gate. A share of the army at most, so attacks go on.
- **Facing.** The castle is planned when the computer's keep stands. If the enemy has no keep yet, it now faces the
  enemy's home area; before, it faced north.

## What it brings

Sieges of 18 and of 25 soldiers (spearmen, archers, knights) against a Hard castle of tick 14000 with 24 soldiers, on
the maps 1, 4, 20 and 33: the old castle's keep stood at the end of 1 of the 8, the new one's in 4 of 8, and each of
the other 4 held out longer than before (380 to 680 ticks against 220 to 480).

Sending every free archer up the towers during an attack was tried and dropped: scattered archers lived longer, but the
keep fell sooner on two of the maps.

A home with no quarry ground in reach still gets no castle: there is no stone for one.

Easy and Medium keep the castle they have.

## Approaches considered

1. **A second ring with sections, planned by rules (chosen).** The space is kept free from the start, and the plan adapts to the ground.
2. A list of hand-drawn castles, the first that fits is used. They would look better, but most ground near a home fits none.
3. Only more towers on today's ring. Cheap, but one breach still opens the whole castle.

## Not in this change

Great walls and the great gatehouse for the computer (their iron is needed for soldiers); soldiers ordered onto the walls.
