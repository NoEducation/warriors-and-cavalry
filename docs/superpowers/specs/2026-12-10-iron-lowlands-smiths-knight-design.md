# Iron lowlands, smiths and the Knight — design

## Why

Every main resource now sits in the mountains. Stone and iron are both carved on the foothill shelves, so the
mountains are the only ground worth holding. The owner wants the key resources spread across the map: **stone stays in
the mountains and iron moves to flat, swampy coastal lowland.** Iron is gathered today but nothing spends it. The
owner wants it to feed a Stronghold-style chain: **iron goes to the Blacksmith (swords) and the Armourer (armour),
and the Barracks uses swords and armour to train a much stronger soldier, the Knight.**

## Goals

1. Iron ore ground moves from the mountain foothills to flat lowland just inland of the beach. It looks like swamp.
2. Two new buildings, the **Blacksmith** and the **Armourer**. Their workers walk to storage to fetch iron, carry it
   back, forge, and carry the finished good to storage.
3. Two new goods, **swords** and **armour**, stored and counted like the other resources.
4. A new soldier, the **Knight**: an armoured swordsman on foot, trained at the Barracks for a sword, an armour and
   food.

## Non-goals

- Swamp as real terrain. It's only the look of the iron ore ground: no slow walking and no marsh band where nothing
  can be built.
- Mounted cavalry, horses and stables. That's a later step.
- An Armoury building, and stacks of swords or armour shown on Stockpiles.
- Changes to the Spearman or the Archer.
- The computer opponent using the new chain. It keeps training Spearmen and Archers.
- Any backend-server change. The server relays commands and never reads unit or building kinds.

## Anti-goals

- Iron must not end up as rare or as easy to reach as before: the move is about *where* it is, not how much there
  is.
- Iron ore must not land inside a player's home area for some players and far away for others in a way that decides
  the match. Fairness of the new sites is checked on several seeds (see Map).
- The fetch walk must never leak or duplicate iron. Iron leaves the stock exactly once, when the worker picks it up.

## Approaches considered

**Depth of the chain.** (A) Goods in between: smiths make swords and armour, which are stored, and the Barracks
spends them. (B) Smiths only *unlock* the Knight, which costs iron. **Owner picked A.**

**What "swamp" means.** (A) Only the look of the iron ore ground. (B) Real marsh terrain: slow to walk, unbuildable,
around each ore patch. **Owner picked A**; B can come later if the swamps feel too easy.

**What the Knight is.** (A) Mounted, with a horse model, speed and a horse cost. (B) A heavy foot knight. **Owner
picked B**; cavalry is its own next step.

**How a smith gets iron.** (A) Paid straight from the stock when a cycle starts; the worker only carries the output.
(B) The worker walks to a storage place, picks up iron, carries it back, forges, then delivers. **Owner picked B**,
the Stronghold way: raiders can catch the worker on both legs.

## Map: iron ore in the lowlands

Today `QuarrySites` finds candidate cores with `isFoothill`: a nearly flat block with enough mountain rock close by
(`minRockTiles`, `mountainRise`). Iron uses the same search with `IRON_SITE_CONFIG`.

- Add a **site placement mode** to `SiteConfig`, for example `place: 'foothill' | 'lowland'`. Quarry keeps
  `'foothill'` and is unchanged, so quarry ground is exactly as before.
- `'lowland'` accepts a candidate core when:
  - every core tile classifies as Grass (not Sand, Water or Rock);
  - the core's mean corner height is within a low band above sea level (just above `seaLevel + sandBand`, below a
    new `maxLowlandHeight`), which is the strip just inland of the beach;
  - at least `minShoreTiles` Sand or Water tiles lie in the ring around the core (`ringWidth`). It's near the sea,
    not just low;
  - no Rock tile lies in that ring. It's not a foothill;
  - no ring tile stands more than `maxRingRise` (0.5) above the core, so flattening never cuts a bank beside it.
- Spacing stays: at most 6 sites at least 48 tiles apart, cores at least 14 tiles from every quarry core.
  Flattening keeps the ground nearly level, which suits a swamp.
- **Size (changed 2026-12-10, after play):** the first lowland sites (a 3 × 3 core grown up to 1 tile) were hard to
  find on the map. Each site is now a 5 × 5 core grown up to 2 tiles (up to 9 × 9), with a 4-tile ring, so every
  site holds at least 25 tiles.
- Iron sites stay rare: if a seed finds fewer lowland sites than before, that's acceptable, but **at least 2**
  should be found on the standard map sizes. The builder checks this over a batch of seeds and loosens the band or
  ring rules until it holds.
- The pinned seed-1 checksum and any map-shape tests change. Update them deliberately, in a commit of their own.
- The `iron-sites.ts` and `quarry-sites.ts` header comments, and the 2026-12-02 iron design, are updated to say iron
  is lowland ore.

**Fairness check.** Generate maps for 2, 3 and 4 players over at least 20 seeds and record, for each player, the
path distance from the Keep to the nearest iron ore. Report the spread in the PR. If one player often has no iron
within reasonable reach, the builder flags it to the owner. Placing sites per player is not part of this design.

## Look: swamp ore ground

- `TileType.IronOre` keeps its id and name ("Iron ore" / Polish as now). Only its colour and detail change:
  dark peaty brown-green ground with murky, reflective water pockets, reedy tufts toward the edge, and the rusty
  streaks of bog iron. It blends into the neighbouring grass at its edge the way quarry ground does.
- The minimap colour follows.
- The Iron mine keeps its shape. Its timber frame now reads as a bog-ore pit, and the builder may lower the rock
  mound so it doesn't look like a mountain adit. Small change only.

## Goods: swords and armour

- `ResourceKind` gains `Swords: 4` and `Armour: 5`, appended to `RESOURCE_KINDS` after iron (display, `missing()`
  and checksum order).
- `resources(wood, stone, food, iron = 0)` keeps working unchanged for every existing call. How the two new goods
  are given in costs and storage is the builder's call. Either add two more defaulted positional arguments or add a
  small named helper; existing calls must not change.
- Base capacity: 10 swords, 10 armour. The Keep takes every resource. Each **Stockpile** adds 20 swords and 20
  armour. A new world starts with none.
- The resource bar shows both, with new icons: a sword and a breastplate.
- Names in both languages (English / Polish): "swords" / "miecze", "armour" / "zbroje". The builder follows the
  existing plural and case rules in `game-engine/src/i18n/`.

## Buildings: Blacksmith and Armourer

| | Iron mine (today) | Blacksmith | Armourer |
| --- | --- | --- | --- |
| Footprint | 2 × 2 | 2 × 2 | 2 × 2 |
| Ground | iron ore | ordinary (Grass) | ordinary (Grass) |
| Cost | 30 wood | 40 wood, 10 stone | 40 wood, 10 stone |
| Takes in | — | 2 iron per cycle | 3 iron per cycle |
| Makes | 4 iron / 200 ticks | 1 sword / 300 ticks | 1 armour / 400 ticks |
| Hit points | 100 | 120 | 120 |
| Gathering (may stand outside the home area) | yes | no | no |

- Both sit in the Industry tab next to the Iron mine. Keys are the builder's pick, so long as they don't clash.
- Names: "Blacksmith" / "Kuźnia", "Armourer" / "Płatnerz". Both need a build-bar icon and a building shape:
  - Blacksmith: an open-fronted timber workshop with a chimney, an anvil and a glowing forge.
  - Armourer: a timber workshop with a breastplate on a stand outside.
- Starting values are given above. Balance tuning after play is expected and doesn't need a new design.

### Production with an input

`ProductionInfo` gains an optional `input: { resource, amount } | null`. A producer with an input:

- advances its cycle only while its worker stands at work **holding the input**, and the output is not at
  capacity;
- at the end of a cycle, uses up the held input and hands the worker the output batch, which goes to storage as
  today;
- reports a new status, **`noInput`** ("Needs iron" / "Brak żelaza"), while its worker is at work with nothing to
  forge and the realm holds less than the input amount. While the worker is on a fetch walk it shows
  `workerFetching` ("Fetching iron" / "Przynosi żelazo").

### The fetch walk

The worker gains one state, **`toFetch`**: walking empty-handed to a storage place to pick up the input. It is
appended to the **end** of `PEASANT_STATES` so existing state indices in the checksum keep their values.

1. The worker stands at work in `working` with no input held. When the realm's stock holds at least the input
   amount, it plans a walk to the nearest storage place that takes that resource (`StoragePlaces.candidatesFor`,
   the same search a delivery uses) and enters `toFetch`.
2. On arrival, if the realm still holds the amount, the amount leaves the economy (`Economy.spend`) and the worker
   picks it up as a `Load`. Iron leaves the stock **here and nowhere else**. It then walks back to work in the
   existing `toWorkBack` state, carrying the load.
3. If the iron is gone by the time it arrives (another smith took it first), it waits at the store and checks
   again (`waitToRetry`). If the stock is still short after the wait, it walks back to work empty-handed and goes on
   waiting there.
4. Back at work with the load, it moves into `working`, and the load becomes the building's **held input**. It's no
   longer carried, and production now advances.
5. At the end of the cycle the output batch goes to storage through the existing `carry` / `toStore` flow, then the
   worker walks back and the loop starts again.

Rules that keep this deterministic and leak-free:

- Peasants are ticked in ascending id order, so when two smiths reach the last iron on the same tick, the lower id
  gets it. There's no reservation.
- If the target storage place falls during `toFetch`, the worker re-plans the walk, as carriers do today.
- If the worker dies or is dismissed while carrying iron, the iron is lost, like any carried load today.
- If the building is demolished or destroyed while it holds an input, the held input is lost. Only the building
  cost is refunded, half as today.
- If the realm has **no** storage place for the input, the worker waits at work and the status is `noInput`.
- The held input (resource and amount, or none) is part of the producer's state, so it goes into the world checksum
  next to cycle progress. The new peasant state goes in through the existing state index.

The peasant model shows the carried iron with the same dark ore bundle the Iron mine's workers carry. A sword-bundle
load and an armour-bundle load are new carried looks.

## Soldier: the Knight

`UnitKind.Knight = 3`, appended to `UNIT_KIND_LIST`. The command schema picks it up automatically from that list.

| | Spearman | Archer | Knight |
| --- | --- | --- | --- |
| Cost | 5 wood, 10 food | 10 wood, 12 food | 1 sword, 1 armour, 20 food |
| Train ticks | 100 | 120 | 200 |
| Hit points | 60 | 35 | 180 |
| Damage / strike ticks | 10 / 10 | 6 / 15 | 20 / 12 |
| Reach / sight | 1 / 6 | 12 / 16 | 1 / 6 |

- It takes one soldier room, like the others, and walks at the same speed (unit speed isn't per kind today).
- Look: the soldier model in heavy plate with a closed helm, a sword and a heater shield, in the owner's colour.
  The selection and soldier icons get a knight icon.
- Names: "Knight" / "Rycerz". It appears in the Barracks training panel after the Archer and shows its cost. If
  swords or armour are short, the button shows what's missing, the same way it does for wood and food.
- Sound: Knights reuse the Spearman's melee cues and voices unless a fitting cue already exists. No new audio files.

## Two steps

These ship as **two PRs**, each with its own plan:

1. **Iron lowlands**: the map search mode, the swamp look and the fairness report. It stands on its own and
   doesn't depend on the smiths.
2. **Smiths and the Knight**: the goods, input production, the fetch walk, the two buildings and the Knight.

## Testing

- Map: lowland sites are Grass, inside the height band, near shore, away from rock and quarry cores; there are at
  least 2 sites on the standard sizes over the seed batch; quarry sites are byte-identical to before.
- Production: no progress without a held input; the input is used up exactly once per cycle; `noInput` and
  `workerFetching` statuses; capacity stops the cycle.
- Fetch walk: iron leaves the stock on pickup only; two smiths racing for the last iron (lower id wins); the store
  falls mid-walk; the worker is killed carrying iron; the building is demolished holding iron; the realm has no
  store.
- Knight: trains for its cost, refuses when goods are short, and fights with its numbers.
- The determinism self-test and the checksum tests pass with the new state; pinned checksums are updated once and
  on purpose.

## Left to the builder

- Exact lowland band heights and ring sizes, tuned so the site count rule holds.
- How swords and armour are written in costs (`resources` arguments or a helper).
- Build-bar keys, icon drawings, mesh details and the swamp colours, within the look described above.
- Where the input check sits between `Production` and `WorkerTrips`, so long as the rules in "The fetch walk"
  hold.
