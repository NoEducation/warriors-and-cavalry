# The trailer

The 27.5-second trailer, `../trailer-1920x1080.mp4` (47 MB, so not kept in git), is filmed from the game's own code: a real `World` runs under the game's `WorldView`, one
film frame at a time, so slow motion is real and every run films the same battle. Nothing in `game-engine/` changes.

What the film adds to what a player sees: free cameras, a sunset sky with warmer light and grading, and no markers or
panels. The battles are staged (`shots.ts` places the soldiers and castles, and picks when some of them strike or fall).
The sounds are the game's CC0 files, the music is [Medieval: Battle](https://opengameart.org/content/medieval-battle)
by RandomMind (CC0, the game's battle music until December 2026), plus a synthesised boom and rush of air.

| File | Holds |
| --- | --- |
| `shots.ts` | The shot list on the music's beats: staging, camera and speed of each shot |
| `titles.ts` | The words and the end card |
| `sound.ts`, `battle.mp3` | The soundtrack, and its music |
| `look.ts`, `post.ts` | Sky and light; shutter and grading |
| `shaders/` | Their GLSL, one `.glsl` file per shader |
| `castle.ts`, `stage.ts`, `film.ts` | Building castles; the stage and its clock; filming and encoding |
| `tsconfig.json` | Type-checks the film: `npx tsc -p ../docs/promo/trailer/tsconfig.json` from `game-engine/` |
| `rig.mjs`, `aac.ps1`, `mux.mjs` | Vite and headless Chrome; the AAC encoder of Windows; the MP4 writer |

Needs Windows, Chrome with a GPU and `npm install` in `game-engine/`. From this folder:

    node rig.mjs out                                    # keep it running; use another terminal for the rest
    node rig.mjs eval "contact('sheet', [], 4)"         # stills of every shot in out/sheet.jpg
    node rig.mjs eval "render('charge')"                # once per shot
    node rig.mjs eval "score()"
    powershell -File aac.ps1 out\sound.wav out\sound.m4a
    node mux.mjs out ../trailer-1920x1080.mp4 charge build march draw volley fall clash duel catapults breach storm ruin title

After an edit, `node rig.mjs eval reload` loads the new code. `out/` and the film are ignored by git.
