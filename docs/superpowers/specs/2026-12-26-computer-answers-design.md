# The computer player answers your army

**Why.** Since every soldier has a kind that beats it (`2026-12-26-unit-matchups-design.md`), an army of knights walks
through a computer that raises only spearmen and archers. The owner asked for a computer that answers.

**Goal.** What the computer raises follows from what its enemy has, within what its level can do.
Not goals: siege engines, micro-managing fights, or hiding the enemy's army from it (it has always known it).

**Approaches**

- A. Fixed replies ("against knights, crossbows"). Simple, but a mixed army has no single reply.
- **B. A score from the matchup table. Chosen.** Tuning the table retunes the computer, and mixed armies work.
- C. Simulate battles and pick the winner. Best answers, but far too slow for a think.

**What it raises** (`army-answer.ts`). A kind's score is what its strikes do to each enemy soldier less what theirs do to
it, on average; fewer than 6 enemies count for less, so a scout changes little. Each kind's share of the army grows with
its score, on top of the level's usual mix of spearmen and archers.

| Level | Answers with |
| --- | --- |
| Easy | Spearmen or archers |
| Medium | also knights and light cavalry |
| Hard | also crossbowmen, which it prefers against knights |

**How it gets there** (`answer-advisor.ts`). With 8 soldiers standing, one step at a time: a home when a building lacks a
worker, an iron mine, a smithy, an armourer and a second mine, then the keep's upgrade and the technologies. Knights
come first because they need no research. Research is skipped when a soldier it can raise already does half as well.

- It saves for a step only once an attack group and the home guard stand (and half the wanted army); then training
  leaves that wood and food alone, and the castle leaves the stone. It never saves for something nobody gathers.
- The last 4 places in the army are kept from spearmen and archers while a better soldier is on its way.
- Without iron ore near its home it keeps to spearmen and archers.

**Fixed on the way** (`home-access.ts`, which judges whether a new building closes a way the realm needs)

- On some maps (seed 1) the Hard computer never built a Barracks: a hut that only the *planned* wall ring cut off made
  every new building look like the one closing the way. A building is now judged with the ring in place both before and
  after it.
- The computer could shut in its own army between farms: the check accepted any open side of a Barracks, while soldiers
  always step out at the same one. It now checks that side, the soldiers themselves and the place they gather.
