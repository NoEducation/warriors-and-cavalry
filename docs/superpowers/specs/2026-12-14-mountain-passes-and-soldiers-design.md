# Mountain passes and soldier animation

## Intent

Players should be able to defend the routes soldiers can take through high ground. Keep paths through woods, iron bogs and rolling land. Make soldiers' movements and archers' shots legible at the game's pixel resolution.

## Approaches

A lower peak cutoff would close flat plateaus and leave steep faces below it open. Copying all building restrictions into movement would close forests and mine ground. Instead, use the local height range of each tile for both walking and stone fortifications. Sampling four 512 × 512 worlds (1, 42, 4711, 12345) with a 0.8 limit kept the home areas on each map connected. It also left more routes through the mountains than the original 0.6 wall limit.

## Rules

- Keep water and peaks closed. A difference of more than 0.8 between the highest and lowest corners is a cliff, including for routes that assume enemy buildings can fall. Use the existing float32 tolerance. Cache terrain at world creation. Keep ordinary ground movement speed, tree access, diagonal restrictions and ownership rules.
- Let walls, gates and stairs use up to 0.8 on rock and keep their current 0.6 elsewhere. A tower can span a 1.2 rise over two tiles if each tile is passable. Its existing foundation reaches 1.5 below the floor. Keep area, occupancy, mine reservations and other buildings' placement rules.
- Use the existing instanced figures with a soldier gait, ready stances and distinct attack and recovery poses. Preserve the actual strike point even when the target disappears or differs from the order. The archer's release and the start of the visible flight share a clock.
- Use a high-contrast, directional arrow with a short tapering trail and a readable width at battle zoom. Account for elevation at both ends. Retain immediate damage and all combat timing. Drawing reads game time so pause and speed controls work.

No map format, multiplayer protocol, dependency or player text changes.
