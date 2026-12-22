# Happiness and worker arrivals

Approved by the owner on 2026-12-22.

## Why

A realm receives one worker at a time and the oldest vacant building is served first. When an enemy stands beside an
old hut, every replacement goes there first and dies, each death lowers happiness by 5% and restarts the recovery wait,
and the rest of the realm waits longer and longer. In a simulation of one Knight beside one hut, 19 workers died in
5 minutes and happiness fell from 100% to 13%.

## Goals

- A death at one building must not hold back the others.
- Happiness still matters, but a bad raid can be recovered from.
- Everything stays deterministic, in whole ticks, and covered by the world checksum.

Not in scope: hunger, wave bonuses, happiness lost with destroyed buildings, `SpawnFear` at the Keep.

## Rules

1. **Dangerous buildings wait.** When a worker is killed, its building gets no worker for 30 s. If it happens again
   while the building is remembered as dangerous, it waits 60 s, then 120 s each time. A building is remembered for
   2 minutes after its wait ends. (Counting from the death would forget it during the 120 s wait.) A remembered
   building comes after the other vacant ones.
2. **Repeat deaths hurt less.** The first death at a building costs 5% happiness and starts the recovery wait. Another
   at a remembered building costs 1% and leaves the recovery wait alone.
3. **The slowdown has a limit.** Arrival waits by happiness, from the lowest fifth up: 15, 15, 12.5, 7.5, 5 s, and
   3.5 s at 100%.

A waiting building shows the status `workplaceDangerous` ("too dangerous" / "zbyt niebezpiecznie"), a hint in its panel
and the red marker.

## Approaches

- **Pause the dangerous building (chosen).** Stops the loop at its source.
- Only soften the numbers: simpler, but workers keep walking to their deaths.
- A separate queue for each building: removes the blocking, but happiness would hardly matter.

## Build steps

1. `JobDanger` (`src/sim/job-danger.ts`), owned by `Jobs`: waits, memory, order of vacancies.
2. `Happiness.mourn(first, repeats)` and the arrival waits; `Population.removeDead` tells the two kinds of death apart.
3. Status text, panel hint, marker; the checksum reads the danger of each building.
