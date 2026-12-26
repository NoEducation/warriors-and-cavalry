# Admin mode for testing

**Why.** Trying out one soldier, one fight or a late technology means playing for minutes first. The owner asked for a
console command that gives unlimited resources and a menu to place any soldier, add resources and so on.

**Goal.** `debug.admin()` in the browser console opens an admin menu in a local game.
Not goals: online matches, production builds, players. It is a developer aid (`DEV_AIDS`), in English only.

**Approaches**

- **A. Admin commands of their own, applied by `World.applyAdmin`. Chosen.** The rules stay in the simulation, where they
  are tested, and the commands are not part of `WorldCommandSchema`, so none can arrive over the network.
- B. New ordinary commands. They would travel through turns, and every server and client would have to refuse them.
- C. Changing the world straight from the console code. Short, but it goes round every invariant the world keeps.

**What it does**

| In the menu | Effect |
| --- | --- |
| Unlimited resources (on when the menu first opens) | The home stores read 9999 and nothing is taken from them. Turned off, the real stores are back as they were. |
| +100 of a resource, or of all | Added to the real stores, past their capacity if need be. Only while unlimited is off. |
| Place soldiers: side, how many, kind | Each left click on the map puts them there, without cost, technology or soldier limit. Right click, Escape or a build tool stops it. The sides are the player, and the other players still in the match, or the raiders where there are none. |
| All technologies | Every technology of the home player is done at once. |
| Show the map | Lifts the fog until the next map. |

- `debug.admin(false)` leaves admin mode: the menu and the inspector close and resources are limited again. The ✕ only closes the menu.
- `window.debug` is the same object as `window.__debug`.
- In an online match the command shows only the inspector, as before: an admin command on one side would break lockstep.
- Soldiers who cannot climb (horses, siege engines) are never put on a wall or a roof, and nobody inside a building or on water.
- The computer player keeps its own stores; unlimited resources are the home player's alone.
