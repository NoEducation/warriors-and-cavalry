# Technology tree: plan

Design: `../specs/2026-12-24-technology-tree-design.md`. Paths are relative to `game-engine/`. Every step is written
test-first where it has rules, and committed on its own.

1. **Rules (`src/sim/`)**
   - `technology.ts`: ids, branches, costs, times and effects. `unit-kind.ts`: two new kinds, `isRanged`, `isMounted`.
     `unit-levels.ts`: a kind's numbers at a level. `production-levels.ts`: a building's production at a level.
   - `research.ts`: one realm's finished technologies and the one under way. `researches.ts`: the `research` command and
     the tick, applying a finished technology to buildings and soldiers.
   - `level` on `MapObject` and `Unit`; `Production` reads the level; `World.researchOf(slot)`; checksum feeds
     research only when there is some.
   - Mounted knights: their own pace, ground only. Crossbowmen follow every rule for shooting soldiers.
   - Tests: `technology.test.ts`, `research.test.ts`, `new-soldiers.test.ts`; `SELF_TEST_EXPECTED` unchanged.
2. **Looks (`src/render/`)**
   - `BuildingShape.build(level)`; additions per building in `buildings/improvements/`; the mesh factory caches by level.
   - Soldier gear by kind and level; new parts for the crossbowman, the horse and its rider; poses for both.
   - Tests: each level differs, stays inside its footprint and under the triangle limit.
3. **Dialog (`src/ui/`, `src/i18n/`, `src/game/`)**
   - Names and texts in both languages, icons, `technology-dialog.ts`, the keep's button, the T key, failure texts, and
     training buttons that show what is still locked.
4. **Check**: play it in the browser, then `npm test` and `npm run build` on the committed HEAD.
