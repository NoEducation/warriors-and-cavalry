# Which soldier beats which

**Why.** Until now every strike took the same hit points from everyone, so the costlier soldier simply won. The owner
asked for a rework: every soldier has a kind it is good against and a kind that beats it. Bolts are for heavy armour,
arrows for light; horses run down men on foot, and spears stop horses.

**Goal.** An army of one kind can always be answered with another kind, and the Barracks shows which.
Not goals: new soldiers, prices, training times, hit points, or fighting against buildings.

**Approaches**

- **A. A table of kinds: whom each strikes harder and softer. Chosen.** One rule to learn (double or half damage), one
  place to tune, and any pair can be set on its own.
- B. Armour classes (light, heavy, mounted) and a damage type per weapon. Closer to history, but spears, swords and
  horses need exceptions at once, and a player has two notions to learn in place of one.
- C. Only new figures (health, damage, pace). No new rule, but figures alone cannot make A beat B, B beat C and C beat A.

**The rule** (`game-engine/src/sim/matchups.ts`)

A strike does 200% of the soldier's damage to a kind it is strong against and 50% to one it is weak against, rounded
down, at least 1. A knight on foot does 300% to the kinds it is deadly to. It applies after research. Workers, buildings and siege engines take what they took before.

| Strikes ↓ | Double damage to | Half damage to |
| --- | --- | --- |
| Spearman | Light cavalry, Mounted knight | Knight |
| Archer | Spearman, Crossbowman, Berserker | Knight, Mounted knight |
| Crossbowman | Knight, Mounted knight | Spearman, Archer, Light cavalry, Berserker |
| Knight | Archer (and **triple** to Spearman, Berserker) | Light cavalry, Mounted knight |
| Light cavalry | Archer, Crossbowman, Knight, Berserker | Spearman |
| Mounted knight | Archer, Crossbowman, Knight, Berserker | Spearman |
| Berserker (raiders only) | Archer, Crossbowman | – |

The knight's row was raised on 2026-12-28 (it was double to spearmen and berserkers, plain to archers), because the owner
found knights too weak against the soldiers they are meant to beat. One blow now fells a spearman or archer without
improvements, and 8 knights beat 40 of either, where they used to lose. What beats a knight is unchanged.

A crossbowman now strikes for 45 every 5 s (was 16 every 3.2 s): two bolts fell a knight, three a spearman.

**What comes of it.** A kind beats another when its strikes gain more from the table than the other's do:

| Soldier | Strong against | Weak against |
| --- | --- | --- |
| Spearman | Light cavalry, Crossbowman, Mounted knight | Archer, Knight |
| Archer | Spearman, Crossbowman | Light cavalry, Knight, Mounted knight |
| Crossbowman | Knight | Spearman, Light cavalry, Archer |
| Knight | Spearman, Archer | Light cavalry, Crossbowman, Mounted knight |
| Light cavalry | Archer, Crossbowman, Knight | Spearman |
| Mounted knight | Archer, Knight | Spearman |

Mounted knights and crossbowmen do each other double damage, so neither list names the other: on open ground the horses
win, and behind a wall or a row of spears the crossbowmen do.

`tests/matchups.test.ts` fights these battles in a real world, 8 against 8.

**In the game**

- A box of fixed height under the Barracks' cards shows both rows, as portraits, for the soldier last pointed at.
- The technology tree lists both for a soldier it unlocks, in place of the line that repeated its name.
- The computer player weighs its army against the enemy's by the same table when it decides to attack or retreat. What it
  trains follows from the table too: `2026-12-26-computer-answers-design.md`.
