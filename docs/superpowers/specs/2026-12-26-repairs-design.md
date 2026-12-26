# Repairs, and no building beside the enemy

Asked for by the owner on 2026-12-26: repair buildings, towers and gates; repair walls by laying new wall over them or
section by section; neither build nor repair while an enemy is nearby.

## Rules

- **Enemy nearby.** A living unit of any other owner (raiders or another player) within
  `COMBAT_CONFIG.enemyNearbyRange` (10) tiles of a footprint, counted like every other range as max(|dx|, |dy|), stops
  that footprint from being built on (`EnemyNearby`). Peasants and wild animals do not count. It is the last placement
  rule checked, so any other reason is told first.
- It is measured from the site, not from the castle: with raiders at the north wall, the south side can still be built.
- It does not hold while a player's own opening runs: otherwise a faster opponent could stand on the start spot, keep
  the Keep from being placed, and win when the opening runs out.
- **Repair.** `{ type: 'repair', objectId }` restores an own damaged building to its full hit points at once, as
  buildings are also placed at once. It costs the lost share of the building's price, each resource rounded up. Fails with `UnknownObject`, `NotYours`, `NotDamaged`, `EnemyNearby` or `NotEnoughResources`.
- The price is the kind's building price. Research and keep upgrades add hit points, not repair cost.
- **Wall lines.** `placeWallLine` also repairs each damaged own Wall it crosses, at that wall's repair cost, in line
  order with the new pieces and from the same stone. Undamaged walls and everything else are skipped as before.

## What the player sees

- An own building's panel always holds a Repair button of one fixed line: the cost, "In good repair", or "Enemy nearby:
  no repairs". It never appears or disappears, so nothing shifts under the cursor.
- Clicking a wall section opens the same panel. With the Wall tool, damaged own walls show green under the cursor and
  the message line counts repairs apart from new pieces.

## Computer player

It obeys the same rule. A castle piece held up by an enemy nearby counts as waiting, not as a failed try, so a siege
does not make it give up its wall ring. Its wall lines repair the walls they cross; it does not send `repair`.

## Approaches considered

- Repair over time by a peasant: richer, but needs a new trade and trips; building itself is instant. Not chosen.
- Forbidding building anywhere while an enemy is in the home area: simpler to explain, but one stray scout would freeze
  the whole castle. Not chosen.
- A separate Repair tool: one more button for what a click on the building already offers. Not chosen.

## Known limit

`src/sim/` knows no fog of war, so a refusal can hint at an enemy the player does not see, on explored ground out of
sight.
