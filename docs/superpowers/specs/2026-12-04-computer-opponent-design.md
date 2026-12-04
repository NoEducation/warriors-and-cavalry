# Players, a computer opponent and the game-type menu

Date: 2026-12-04
Status: approved 2026-12-04 by the owner; walls, gates, stairs and capturing revised 2026-12-04 by the owner. Step 1 (owners and per-slot state) and step 2 (war between players) have landed; step 3 (the computer player) is next.
Builds on: `2026-12-02-home-areas-and-opening-design.md` (home areas, slots, the opening),
`2026-11-27-combat-design.md` (units, raids), `2026-12-03-backend-server-scaffold-design.md` (the server, SignalR).

## Why

Warriors and Cavalry is heading for multiplayer: several players, each raising a castle in their own home area, and
the game is won by destroying the enemy castle. Today the simulation knows only one player. Home areas for up to four
slots exist, but every command acts as slot 0, and there is one economy, one population and one army. The only enemy
is the scripted raider waves.

This stage lays the groundwork for multiplayer by bringing in **a second player, played by the computer**. The
computer plays by the same rules as a human: it goes through the same opening, pays the same costs, and acts only by
sending the same commands. A future network player then differs only in where its commands come from.

## Goals

- **A game-type choice in the start menu**: **Raiders** (today's game, unchanged) or **Multiplayer**. For now,
  Multiplayer means you against one computer player.
- **Players in the simulation.** Every player slot has its own resources, storage, peasants, soldiers, training
  queues and opening. Every building, peasant and soldier has an owner. Every command is applied as a given slot, and
  a slot can only act on what it owns.
- **War between players.** Soldiers fight the units of any other owner. A player can order soldiers to attack an
  enemy building, and the computer does the same.
- **Winning and losing.** In Multiplayer, a player is out when their Keep is destroyed or when they fail the opening.
  When only one player is left, they have won and the match ends: a victory or defeat banner shows and no more commands
  succeed.
- **A full computer opponent** (approach A below) in a new folder `src/ai/`. A match against it lasts about
  **20 minutes** and can be **won by a beginner**.
- **A `src/multiplayer/` folder** for everything about connecting players. This stage puts only the command inbox
  there: the one place where every player's commands enter the world, which networking will plug into later.
- Everything stays deterministic: the same seed, game type and commands give the same match on every machine,
  including the computer's decisions.

## Non-goals (later stages)

- Networking: SignalR client, lobby, lockstep turns, more than one human. (`@microsoft/signalr` would be a new npm
  dependency and needs the owner's approval.)
- More than one computer player, teams or alliances, choosing a slot or colour, difficulty levels.
- Fog of war or hidden information.
- What happens to a defeated player's buildings and units when three or more players are left. With two players the
  match simply ends.
- Raiders inside Multiplayer matches.
- Saving and loading matches.
- The Effect library (effect.website) for the business rules. The owner wants it later, as its own design;
  this stage keeps the simulation in plain TypeScript.

## Anti-goals

- A computer player that cheats: free resources, building outside its area, ignoring the opening, or seeing anything
  a human player couldn't see.
- A computer that can't be beaten by a beginner, or that falls apart and never attacks.
- Raiders mode playing differently from today.
- Results that differ between two machines: AI code using `Math.random`, wall-clock time or unordered iteration.
- Multiplayer-specific code mixed into the simulation (connection, AI). The simulation knows only slots and commands.

## Owner decisions

| Question | Answer |
| --- | --- |
| What does the computer player do in this stage? | A full opponent: builds an economy, trains, attacks (option A). |
| How many opponents now? | One computer player; the design must allow more players later. |
| How does the computer think? | A scripted build order with attack waves (approach A). |
| How long and how hard is a match? | About 20 minutes; a beginner can win. |
| Menu | The start menu picks the game type: Raiders or Multiplayer (for now against the computer). |
| Folders | Connection and networking code goes in `src/multiplayer/`; the computer player goes in `src/ai/`. |
| Enemy gates, stairs and towers | Stairs serve every player. A Gate opens only for its owner's soldiers, and only its owner climbs a Tower from inside. Gates and Towers can be captured by holding them (option B), and then serve their new owner. |
| Keeps in Multiplayer | One Keep per player; a second is refused. Losing it puts the player out. Before it stands, the opening timer decides. Raiders mode keeps today's rules. |
| Do soldiers kill enemy peasants? | Yes, peasants who come within reach; soldiers do not hunt them. |

## Approaches

The players-in-the-simulation part has one sensible shape (ownership must live in `src/sim/` for determinism). The
choice was how the computer thinks:

- **A. Scripted build order and attack waves (chosen).** A fixed plan of what to build and when, and attack waves on a
  timer that grow, with a few simple reactions (rebuild, defend the Keep). Predictable and easy to tune for "20
  minutes, beatable". Experienced players will learn its patterns. It sits behind a small brain interface so a smarter
  brain can replace it later.
- **B. Needs-driven player.** Scores its needs every few seconds and acts on the most urgent. More adaptive, but much
  harder to tune for pacing and far more work for this stage.
- **C. AI inside the simulation, like the raiders.** Rejected: it would skip the command path, the very thing
  multiplayer needs.

## Design

### Layers and folders

| Folder | Holds | May depend on |
| --- | --- | --- |
| `src/sim/` | Players, owners, per-player state, commands applied as a slot, the match outcome | nothing outside `src/sim/` |
| `src/ai/` (new) | The computer player: brain interface, build order, site finding, attack waves | `src/sim/` |
| `src/multiplayer/` (new) | `CommandInbox` now; connection and networking later | `src/sim/` |
| `src/game/` | Wiring: game type from the menu, creating the computer player, routing commands through the inbox | everything |

- `tests/layers.test.ts` and the layer table in `game-engine/AGENTS.md` gain the two folders.
- `src/ai/` follows the **simulation purity rules** too (no `Math.random`, `Date`, `performance`, DOM, `three`), since
  its decisions must be the same on every machine. `tests/simPurity.test.ts` checks `src/ai/` as well.

### Game type and match setup

- `MatchSetup` (sim) gains:
  - `players: readonly number[]`: the slots taking part, ascending (Raiders: `[0]`; Multiplayer: `[0, 1]`).
  - `raids: boolean`: whether raider waves come (Raiders: true; Multiplayer: false).
  - `homeSlot` stays: the slot this machine's person plays (0).
- The computer takes slot 1, the home area the picker already chose second. If a map has only one home area,
  Multiplayer can't be played on it: the menu says so and offers Raiders or another seed. `HOME_AREA_CONFIG.minSpacing`
  (160 tiles on a 512 map) normally gives at least two areas. The builder checks this over a range of seeds.
- `game/` holds a `GameType` (`'raiders' | 'computer'`) chosen in the start menu and builds the `MatchSetup` from it.
  The game type is written to the URL next to the seed (`?seed=…&mode=computer`), so a link reproduces the match.
- "New map" keeps the current game type.

### Players and owners (sim)

- **`Owner`**: a slot number 0–3 for players, and one reserved value for the raiders (e.g. `RAIDERS = 255`). This
  replaces `Side` (`Player` / `Raider`). Two units are enemies when their owners differ.
- **`PlayerState`** per slot taking part (new): its `Economy`, its `Opening`, its training queues, and whether it is
  still in the match. `World` keeps one per slot in `players` order. `World.economy` and `World.opening` keep working
  as the home slot's views, so the UI changes little. New `economyOf(slot)` and `openingOf(slot)` serve the AI and HUD.
- **Buildings**: `MapObject` gains `owner?: Owner` (set on buildings, absent on trees and other world objects).
  Production, storage capacity, housing and jobs count only the owner's buildings, and deliver into the owner's
  economy.
- **Peasants**: each peasant belongs to the slot whose Keep or Hovel housed it, works only at that slot's buildings
  and carries to that slot's storage. In practice `Population` becomes per slot (one instance per `PlayerState`), or
  keeps one list with owner-filtered lookups. That choice is left to the builder, as long as the order of updates
  stays ascending by id.
- **Units**: `Unit.side` becomes `Unit.owner`. The Barracks' owner trains for that slot. `Battlefield` picks targets of
  any other owner. Raiders keep their brain. Player soldiers keep `SoldierBrain`, with the attack target generalised
  below.
- **Enemy peasants**: player soldiers now strike enemy peasants that come within reach (as raiders already do,
  `nearestEnemy(unit, true)`), but never set out after them. Units still prefer enemy soldiers over peasants.
- **Walls, gates, stairs and towers between players**: walking rules become per owner.
  - **Stairs serve every player**: any player's soldiers may climb any Stairs onto the wall walk and walk along it.
  - A **Gate** is passable only for its owner's units (today only raiders are kept out; now every non-owner is).
  - A **Tower** (and the Keep) is climbed from the ground, by the way up inside, only by its owner's units. Other
    players' soldiers can still reach a Tower's top along the wall walk. Nobody but the Keep's owner gets onto its
    roof.
  - Raiders keep today's rules: they walk only on the ground and gates stop them.
- **Capturing Gates and Towers (by holding them, option B)**:
  - A **Tower** changes owner when soldiers of one other player have stood on its top for
    `COMBAT_CONFIG.captureTicks` (10 seconds) without a break, while none of its owner's soldiers stood on it.
  - A **Gate** changes owner when soldiers of one other player have stood beside it (on a tile touching its footprint)
    for `captureTicks` without a break, while none of its owner's soldiers stood within `captureGuardRange` (3 tiles)
    of it.
  - The count starts again when the holders leave, an owner's soldier comes back, or soldiers of two other players
    hold it at once. Raiders never capture.
  - A captured building keeps its hit points and takes its new owner's colour. From then on its walking rules serve
    the new owner. It does not count toward the new owner's storage, housing or soldier room, as neither kind has any.
  - A Gate can still be broken down by attacking it, like a wall. The Keep and walls are never captured.
  - Each capture is a world change (`type: 'captured'`) that listeners and render see, and the counts feed the
    checksum.
- **Breaking through** (our call, so walls can't stall the computer): a soldier whose target can't be reached because
  of enemy buildings attacks the enemy building in the way, using the raiders' `Breach` rule, which moves into shared
  code for both. This holds for the human's soldiers and the computer's alike.
- **Checksum**: owners, every `PlayerState` and the match outcome are fed into the world checksum.

### Commands as a slot

- `World.apply(command, slot)` applies `command` as `slot`. `slot` defaults to the home slot, so existing tests and
  tools that build a `World` without a match keep working unchanged.
- Placement rules use the acting slot's home area and opening, and its economy pays.
- A command touching something the slot does not own fails with a new reason: `NotYours` (demolishing, training at or
  ordering units that belong to someone else).
- A slot that is out of the match, or a match that has ended, fails every command with `GameOver`.
- **Attacking buildings (new).** `orderAttack` takes either `targetUnitId` or `targetObjectId`. Soldiers given a
  building walk to it and strike it until it falls, fighting enemies that attack them on the way (the same rule as
  idle soldiers fighting what comes into reach). Only enemy buildings can be targets. Players use it by clicking an
  enemy building with soldiers selected, just like clicking an enemy unit today.
- **`PlayerCommand`** (sim, plain data): `{ slot, command }`. This is what travels between machines later.

### The command inbox (`src/multiplayer/CommandInbox`)

- The single entry point for commands into the world. `submit(slot, command)` applies the command as `slot` through
  `World.apply` and returns its result, so the local UI still gets immediate feedback (a refused placement says why).
- It records every applied `PlayerCommand` with the tick it was applied at. Nothing reads the log in this stage. It is
  where the network will plug in later and the basis for replays and desync checks.
- `BuildController`, `SelectionController` and the other `src/game/` code that call `world.apply` today submit through
  the inbox as the home slot instead.
- The computer player submits through the same inbox as slot 1.
- When networking comes, the inbox changes from "apply now" to "collect for the next turn, then apply all players'
  commands in slot order". Nothing else has to change.

### Winning and losing (sim)

- **Raiders mode keeps today's rules**: losing the opening loses the game, and a Keep wrecked by raiders shows "keep
  fallen" and can be rebuilt.
- **Multiplayer**: each slot may own only one Keep; placing a second fails with a new reason `OneKeepOnly`. A slot is
  out when its opening times out, or, once its Keep stands, when that Keep is destroyed (by any cause, including
  demolishing it). Demolishing the Keep during the opening is refused (`NotDemolishable`), so the opening timer alone
  decides there. When one slot is left, the match ends with that slot as the winner. If the last two are out on the
  same tick, the match ends in a draw (rare, but it has to be defined).
- `World.outcome`: `{ phase: 'playing' | 'ended', winner: number | null, out: readonly number[] }`, so the HUD can show
  the banner for the home slot.
- When the match ends, the world stops accepting commands. Peasants and units may keep moving (the HUD shows the
  banner and offers "New map").

### The computer player (`src/ai/`)

- **`PlayerBrain` interface**: `think(world: World, slot: number): readonly WorldCommand[]`, plus a name. A brain sees
  the world only through its public read-only views. It never changes the world itself and never keeps a reference to
  it between calls (`Game` owns the world).
- **`ComputerPlayer`** owns a brain and calls it on a fixed cadence of simulation ticks (every `AI_CONFIG.thinkTicks`,
  e.g. 10 ticks = 1 second), on the same ticks on every machine. It submits the brain's commands through the inbox as
  its slot. It runs between ticks in the game loop, so pausing and speed changes affect it exactly like everything
  else.
- **`ScriptedBrain`** (approach A), split into small parts that each fit in a file:
  - **Build order** (`AI_CONFIG.buildOrder`): an ordered list of steps such as "Keep", "Granary", "Stockpile", then
    "2 Woodcutter huts", "Quarry", "2 Wheat farms", "Hovel", "Barracks", "Hovel", "Iron mine", and so on. A step is
    done when the slot owns that many buildings of that kind. Each think, the brain works on the first unfinished
    step it can afford and waits otherwise. A destroyed building makes its step unfinished again, so it is rebuilt.
  - **Site finding**: searches tiles in a seeded, fixed order (spiralling out from the Keep for home buildings, from
    the nearest trees, quarry ground or ore for gathering buildings) and asks the world whether the placement would be
    allowed for its slot, through the same placement check the ghost uses, exposed per slot. It caps how many tiles it
    tries per think, so one think stays cheap.
  - **Army**: keeps training at its Barracks (Spearmen and Archers in a configured mix) whenever it can afford to and
    has soldier room.
  - **Attack waves** (`AI_CONFIG.waves`): at set times, sends a group of a set size at the enemy. For example, a probe
    of 3 at about minute 6, 6 at about minute 10, 10 at about minute 14, and then growing waves every 3 minutes. A wave
    attacks the enemy units it meets on the way, then the enemy's nearest buildings, then the Keep. It always keeps
    `AI_CONFIG.homeGuard` soldiers at home.
  - **Defence**: when enemy units come within its home area, its idle soldiers attack them. When its Keep is under
    attack, the wave in the field is called back.
  - Uses randomness only from a generator seeded with the map seed and its slot, for small variations such as which
    site among equals.
- **Pacing for "20 minutes, beatable"**: all timings and sizes live in `AI_CONFIG`. The first version is deliberately
  modest: no walls or towers, waves that a player with a Barracks and a handful of soldiers can hold, and a Keep that
  a group of about 10–15 soldiers can bring down. Tuning happens by playing it.

### What the player sees

- **Start menu**: a "Game type" choice with two options, Raiders ("Hold off the raider waves") and Against the computer
  ("Raise your castle and destroy the enemy's"). The seed field and Start stay as they are.
- **Player colours**: each slot gets a colour (slot 0 blue, slot 1 red, more for later slots). Buildings show it on a
  banner or roof accent, units on their tunic, and the minimap draws enemy buildings and units in the enemy's colour.
  Raiders keep their own look. Home area rings use the slot's colour.
- **Enemy things**: selecting only picks your own units. Clicking an enemy building shows its name and hit points
  without your building controls. Clicking an enemy unit or building with soldiers selected attacks it.
- **HUD**: in Multiplayer, the raid warning is hidden, and the opening panel shows only your own opening. A "Victory"
  or "Defeat" banner ends the match.
- The resource bar, build bar and training panels show the home slot only.

### Testing

- Simulation rules test-first, with a real `World`: owners on buildings and units, per-slot economies and openings,
  `NotYours` refusals, attacking buildings, a Keep's fall putting a slot out, victory and draw, and the Raiders rules
  staying as they are.
- AI tests in `tests/` with a real world: the brain gets through the opening in time on several seeds; it has a
  Barracks and soldiers by a set tick; it sends its first wave around the configured time; it rebuilds a destroyed
  building; two runs from the same seed give the same world checksum at the end (determinism).
- A headless computer-vs-computer match on a few seeds ends with a winner within a generous tick limit. This proves
  the whole loop: economy, army, attack, victory.
- The existing tests stay green unchanged, except where `Side` becomes `owner`.

### Suggested order of work (separate PRs)

1. **Owners and per-slot state in the simulation**, with `World.apply(command, slot)`, the inbox and the layer
   changes. Raiders mode unchanged.
2. **War between players**: attacking buildings, winning and losing, the game-type menu, player colours, enemy
   selection rules. Playable against an idle slot 1.
3. **The computer player** in `src/ai/`, then tuning it to about 20 minutes and beatable.

## Left to the builder

- How `Population`, `Production` and `Army` are split per slot (one instance per slot or owner-filtered), as long as
  updates stay in ascending id order and the checksum covers it.
- The exact colours, the banner and tunic shapes, and the wording of new failure messages.
- The exact build-order list, wave times and sizes, within the pacing above.
