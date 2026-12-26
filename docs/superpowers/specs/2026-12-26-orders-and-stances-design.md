# Orders, targets and stances for soldiers

## Why

Dominik asked for a clearer way to command soldiers: see which enemy a soldier is sent against, see what will be
attacked before clicking, have archers on the ground come close enough to shoot when they are attacked, and choose how
soldiers behave on their own.

## What the player gets

- **Aim before the click.** With soldiers selected, the enemy under the cursor gets a red ring at its feet and a red
  arrowhead over its head, and the cursor becomes a crosshair. An enemy building gets the arrowhead. The cursor picks the
  figure as it is drawn (its body, not only the tile at its feet). What is lit is exactly what a right click attacks:
  both ask `SelectionController.targetAt`.
- **Target marks.** Every enemy one of the player's soldiers is ordered to attack keeps an arrowhead over it until it
  dies or the order changes, whether or not the soldiers stay selected. Enemies that selected soldiers fight on their
  own are marked too. Nothing the fog hides is marked.
- **Archers close in.** An Archer or Crossbowman on the ground that is hit by an enemy it cannot reach walks until it can
  shoot that enemy, shoots, and goes back to its post. It shoots whatever is already in reach first. On a wall, tower or
  keep roof it stays where it is.
- **Stances**, four buttons in the panel of the selected soldiers, kept by each soldier through every later order:

| Stance | On its own, the soldier |
| --- | --- |
| Aggressive | goes for any enemy soldier up to `aggressiveSightBonus` tiles past its sight and stays where the fight ends; answers anyone who hits it; shooters on the ground walk into range |
| Defensive (new soldiers) | fights enemies within its sight of its post, then returns to the post; shooters close in only on whoever hit them |
| Stand ground | never takes a step; strikes what is in reach |
| Raze buildings | goes from one enemy building to the next, nearest first, within `razeRange` tiles, striking enemies in reach on the way; with none left it acts as Defensive |

A move order is still obeyed without fighting on the way, so a retreat works in every stance.

## Rules

- The **post** is the tile of the last move order, or where the soldier stood when its last attack order ended.
  `moveTx`/`moveTy` hold it. A soldier that cannot get back takes the tile it stands on as its post.
- Raze skips walls (they are broken through only when in the way, as in any attack on a building). A building it
  cannot reach is skipped for the retry wait.
- `setStance { unitIds, stance }` is a new command, checked like an order. The checksum feeds a stance only when it is not
  Defensive and an attacker only while remembered.
- The computer player gives no stances: its soldiers are Defensive. Raiders ignore stances.

## Approaches

1. **Stances inside the soldier's own tick** (chosen): works the same online and offline, survives orders.
2. Stances as repeated orders sent by the interface: no rule change, but floods the online turns and stops when the
   player's tab is slow.
3. Only a switch for "chase or not": smaller, but gives neither razing nor returning to the post.
