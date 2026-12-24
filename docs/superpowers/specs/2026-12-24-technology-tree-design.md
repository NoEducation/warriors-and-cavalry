# Technology tree

## Intent

An upgraded keep should open a new layer of the game: the player chooses what the realm gets better at. There are two
paths. **Economy** makes the working buildings yield more. **War** makes the soldiers stronger and leads to two new
kinds: the crossbowman (from the archers) and the mounted knight (from the knights). Every improvement can be seen on the
map, and one dialog shows the whole tree.

Asked for by the owner: the tree opens with the keep upgrade; at least two paths; better farms, woodcutters and so on
with a new look and a higher income; new and improved soldiers, archers growing stronger step by step with a branch to
the crossbow, knights leading to mounted knights; a visible change for each improvement; a detailed dialog.

Everything marked *(call)* below is a decision made while designing, open to change.

## Goals and non-goals

- The simulation stays deterministic; research is a command like any other, so it works in online matches.
- Worlds without research keep the checksum they have today.
- Not included: research by the computer players (they never upgrade their keep today), upgrades of siege engines, walls
  or hovels, and cancelling research *(call)*.

## Approaches

1. **Research for the whole realm** (chosen, *call*): a finished technology improves every building or soldier of its
   kind, standing and future. One decision, one visible moment, little clicking.
2. **Upgrade each building by hand** after unlocking it. More to do for each hut; with 14 woodcutters it is a chore.
3. **Only new buildings and recruits are better.** Simple, but it punishes the player for having built early.

## Rules

- Research needs a standing **upgraded keep**. If the last one falls, the research under way waits and finished
  technologies stay *(call)*.
- One technology at a time per realm. It is paid when it starts and takes a fixed number of ticks (10 per second).
- A technology needs the one before it on its branch.
- Buildings carry `level` (absent, 1 or 2). Soldiers carry `level` (0 to 3). Raiders are always level 0.
- Living soldiers of the kind gain the extra hit points at once.
- `trainUnit` for a crossbowman or a mounted knight answers `NotResearched` until it is unlocked.

### Economy

| Technology | Needs | Cost | Time | Effect | New look |
| --- | --- | --- | --- | --- | --- |
| Sharp axes | – | 60 wood, 30 stone | 30 s | Woodcutter 3 → 4 wood | Grindstone and a stack of cut boards |
| Sawpit | Sharp axes | 90 wood, 50 stone, 20 iron | 60 s | Woodcutter 5 wood | A log on trestles with a long saw, under a roof |
| Crop rotation | – | 60 wood, 30 stone | 30 s | Farm 2 → 3 food | A fenced bean plot and a compost heap |
| Heavy plough | Crop rotation | 90 wood, 40 stone, 30 iron | 60 s | Farm 4 food | A wheeled plough and grain sacks |
| Stone hoist | – | 70 wood, 40 stone | 30 s | Quarry 6 → 8 stone | A treadwheel crane |
| Stone saws | Stone hoist | 80 wood, 60 stone, 30 iron | 60 s | Quarry 10 stone | A saw frame over a block, finished ashlar |
| Deep shafts | – | 80 wood, 50 stone | 40 s | Iron mine 3 → 4 iron | A winding frame over the shaft |
| Great bellows | Deep shafts | 90 wood, 60 stone, 40 iron | 60 s | Blacksmith and armourer work a quarter faster | A great bellows and a taller chimney |

### War

| Technology | Needs | Cost | Time | Effect | New look |
| --- | --- | --- | --- | --- | --- |
| Tempered spears | – | 50 wood, 20 iron | 30 s | Spearman damage 10 → 13 | A long winged spearhead |
| Mail hauberks | Tempered spears | 30 wood, 40 iron | 60 s | Spearman hit points 60 → 85 | Mail over the jerkin |
| Bodkin arrows | – | 60 wood, 20 iron | 30 s | Archer damage 6 → 7, hit points 40 | A bracer and a fuller quiver |
| Longbows | Bodkin arrows | 90 wood, 20 iron | 60 s | Archer reach 12 → 14, damage 8, hit points 45 | A bow as tall as the archer |
| Master archers | Longbows | 100 wood, 60 food, 40 iron | 90 s | Archer damage 10, hit points 55, faster shots | A padded coat and a feathered cap |
| Crossbows | Bodkin arrows | 100 wood, 40 iron | 90 s | Trains crossbowmen | – |
| Tempered plate | – | 40 wood, 40 iron | 40 s | Knight hit points 180 → 220, damage 23 | A crest and a surcoat |
| Destriers | Tempered plate | 80 wood, 150 food, 40 iron | 90 s | Trains mounted knights | – |

New soldiers, both trained at the Barracks:

- **Crossbowman**: 15 wood, 15 food, 5 iron; 45 hit points, damage 16, a shot every 3.2 s, reach 11. Fewer, heavier shots
  than an archer. Fights from walls like one.
- **Mounted knight**: 40 food, 5 iron, 1 sword, 1 armour; 240 hit points, damage 26, walks twice as fast. The horse cannot
  climb stairs or go through towers, so it stays on the ground.

## The dialog

It opens with a button on the panel of an upgraded keep, or with the U key once a keep is upgraded. The two paths lie side
by side (one under the other on a narrow window), each a set of branches read from left to right. Every technology shows an
icon, its name and its state: researched, under way (with a progress bar), available, or locked. Choosing one shows what it
does with the numbers before and after, its cost, its time, what it needs, and the Research button or the reason it cannot
be started. The game goes on behind it, so online matches are not held up *(call)*. All text is in English and Polish.

## Defence path

Added at the owner's request after the first version. Every path has its own section (a tab) in the dialog, and a third
path, Defence, strengthens the castle:

| Technology | Needs | Does |
| --- | --- | --- |
| Buttressed walls | – | Wall health 150 → 225; a sloped buttress on every open side |
| Dressed stone | Buttressed walls | Wall health 225 → 300; bands of squared stone with iron studs |
| Tower buttresses | – | Tower health 400 → 550; buttresses at the corners |
| Ironbound towers | Tower buttresses | Tower health 550 → 700; iron bands and spikes |
| Iron gates | – | Gate health 200 → 320; iron straps and spikes |
| Great gatehouse | Iron gates | Unlocks the Great gate |

The Great gate is its own kind (19): 2 x 2 tiles, 600 health, 20 wood and 30 stone, key G. All four tiles let its
owner's people through; it closes to others, turns, joins walls and towers and is captured like a Gate. A building that
is standing when its technology finishes gains the added health, damaged or not. A captured building keeps a level
higher than its new owner has researched. Building a locked kind fails with `NotResearched`.

## Left to the builder

The exact shapes and icons, and small changes to the numbers after playing.
