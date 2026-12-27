# Soldiers visible in forests

Status: asked for by the owner on 2026-12-27 ("when enemy soldiers enter a forest they are pretty much invisible, the
enemy archers start shooting and the player does not know from where"; the trees could turn see-through). Built directly;
the owner reviews the result.

## Intent

A soldier the player's side sees must be visible on the screen, also under trees.
Not goals: hiding in forests as a rule of the game, workers and animals among trees, soldiers behind buildings or hills.

## Approaches

1. **Trees between the camera and a soldier turn see-through (chosen).** What the owner suggested and what most games
   with an angled camera do. It shows the soldier as they are, with their kind, colours and movement.
2. Coloured silhouettes of hidden soldiers drawn over the trees. Clear from afar, but every other thing in the scene
   would have to say whether it may be seen through, or soldiers would show through castles and hills as well.
3. Only a mark or arrow towards the shooter. Says where, not who or how many.

## Design

- **Which trees.** Those whose crown reaches the line from a soldier to the camera: a few round the soldier from above,
  a lane of them when the camera looks flat along the ground. They thin out and grow back in 0.3 seconds, in real time,
  so it also works while the game is paused.
- **Whom for.** Every soldier and siege engine on screen that the player sees, their own too. An enemy in the fog of war
  changes nothing, so the trees never give one away.
- **How.** Pixels of the tree are left out in a fixed pattern. Real transparency would need every tree sorted.
  The foot of the trunk stays stronger, so the player still sees that a tree stands there.
- **Shadows.** The shadows of a dense wood add up to near black. They lift where the trees are thin, or a dark soldier
  would still be lost on a dark floor.
- **Where it lives.** `TreeFade` keeps one texel per tile, which the shaders of the trees and of their shadows read.
  Nothing in `src/sim/` changes.
