# Iron — design

## Goal

A fourth resource, **iron**, gathered like stone but rarer and slower. Later it will pay for archer and spearman
upgrades in a technology tree; nothing spends it yet.

The owner's words: iron has the same placement as stone, always next to the mountains, rarer than stone; its building
is smaller than the Quarry and earns less; the ground is dark. Confirmed with the owner: "placed like the stone".

## Map: iron ore ground

Superseded 2026-12-10: iron ore is now carved on coastal lowland with a swamp look; see
`2026-12-10-iron-lowlands-smiths-knight-design.md`.

- New tile type `TileType.IronOre` ("Iron ore"), stored in `GameMap.tiles` like quarry ground.
- Carved by the same foothill search that makes quarry ground (`QuarrySites`), now driven by a config: the quarry
  config is unchanged, and an iron config (`IRON_SITE_CONFIG`, `IRON_GROWTH_CONFIG` in `ironSites.ts`) asks for
  - a 3 × 3 core (a 2 × 2 mine fits anywhere on it), grown at most 1 tile out (quarry: 4 × 4, 3 tiles out);
  - at most 6 sites at least 48 tiles apart (quarry: 14 sites, 34 apart);
  - cores at least 14 tiles from every quarry core, so the two grounds never touch.
- Generation order: carve quarry sites, carve iron sites (avoiding the quarry sites), classify tiles, mark quarry
  ground, mark iron ore. Quarry sites stay exactly as before; the rest of the map (trees, home areas, wildlife) may
  move because tiles changed, so the pinned seed-1 checksum changes.
- Only the Iron mine may stand on iron ore; no other building may (as with quarry ground).

## Building: Iron mine

| | Quarry | Iron mine |
| --- | --- | --- |
| Footprint | 3 × 3 | 2 × 2 |
| Ground | quarry ground | iron ore |
| Cost | 30 wood | 30 wood |
| Yield | 8 stone / 150 ticks (32 a minute) | 4 iron / 200 ticks (12 a minute) |
| Hit points | 120 | 100 |
| Gathering (may stand outside the home area) | yes | yes |

- `ObjectKindInfo.quarryOnly: boolean` becomes `ground: TileType | null`: the mine ground every footprint tile must be
  (Quarry → quarry ground, Iron mine → iron ore), null for ordinary terrain. A wrong ground fails with
  `NeedsQuarryGround` or the new `NeedsIronOre` ("needs iron ore").
- Workers carry iron in a dark ore bundle and work with a pick.

## Economy

- `ResourceKind.Iron = 3`, after food in `RESOURCE_KINDS` (display, `missing()` and checksum order).
- `resources(wood, stone, food, iron = 0)`, so every existing cost stays as written.
- Base capacity 50 iron; each Stockpile adds 100. A new world starts with 0 iron. The Keep takes every resource.
- The world checksum already feeds every resource in `RESOURCE_KINDS`, so iron is in it.

## Look

- Iron ore ground: dark slate-black with rusty brown streaks, blended at its edge like quarry ground, cut into
  chunks of varying brightness inside.
- Iron mine: a small dark rock mound with a timber-framed adit, an ore heap and a little cart.
- Icons: an iron ingot (resource bar) and a mine entrance (build bar). The Iron mine sits in the Industry tab, key `I`.

## Out of scope

Anything that spends iron (unit upgrades, a technology tree), and iron stacks on stockpiles.
