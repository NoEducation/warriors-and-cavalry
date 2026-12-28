# The town inside the computer's castle: design

## What Dominik asked for (2026-12-28)

The computer's castle should be more filled in, with farms and the like. Every building should be thought through when it is
placed, so that nothing has to be destroyed later to make room.

## Before

The castle's walls were planned when the keep stood, but the buildings were not: each took the first free ground outward from the
keep. On eight maps, no farm ever stood inside the walls on any level. On Easy and Medium the walls held only the keep, on Hard
about a quarter of the ground inside was used. (The computer never pulled down a building of its own, but only because
the walls took what the ground left them.)

## The town

When the keep stands, the computer now plans the walls **and a plot for every building it will want** (`LevelProfile.town`), before it places
anything else.

| Level | Walls | Plots |
| --- | --- | --- |
| Easy | one ring of 16 × 16 tiles (was 8 × 8) | 3 farms, 1 barracks, 4 homes |
| Medium | one ring of 16 × 16 tiles (was 8 × 8) | 4 farms, 2 barracks, 2 smithies, 3 homes |
| Hard | inner and outer wall, the outer one tile farther out | 5 farms, 3 barracks, workshop, 2 smithies, 6 homes |

- **Plots** (`TownPlanner`). Big buildings first. Each goes where most of its edge lies against walls and other plots; then the place
  nearest the keep. `planTown` tries other orders when something does not fit.
- **Streets** (`townStreets`). One tile round the keep, a way three wide through the front gates, and on Hard a lane one wide inside
  the outer wall, which joins all its gates.
- **Doors.** A plot is refused when it would cut off open ground or shut the door of another building.
- **Smithies** share no edge with another plot: a smith stands beside the forge while working, and nothing can be built where somebody
  stands.
- **Trees on the inner wall** get a plot for the woodcutter's hut that fells them.
- **Building** (`PlotOffers`). A building takes a free plot of its kind. While somebody stands on it or an enemy is near, it waits
  (up to 90 seconds for somebody); idle soldiers are sent out through the gate (`clearPlots`). Only a building with no plot left goes outside the walls.
- **Spare wood.** From six tenths of the wood stores on, the farms and homes still missing are built, on their plots only.
- **Outside** stay the woodcutters, quarries and iron mines, which need their woods and ground.
- **The army** gathers outside the front gate, no longer where the town now is.

Ground too tight for all plots gives a smaller town, and the rest of the buildings stand outside as before.

## Defence

The front court is no longer empty. Sieges by 18 soldiers on 4 maps and by 25 on 10, against a Hard castle of tick 12000: the old castle held 6
of the 14 and so did the new one (in two of them only archers were left outside, who cannot break walls). Whole matches between computers of
different levels still ended, with the same winner as before in all four compared; one took longer (27,161 ticks instead of 15,009).

## Approaches considered

1. **Plots planned with the walls (chosen).** Nothing can end up in the way of anything else.
2. Only prefer places inside the walls when a building is placed. Simple, but early small buildings would break up the ground the farms
   need, and could shut gates.
3. Fixed drawings of whole castles. They look best on flat ground and fit nowhere else.
