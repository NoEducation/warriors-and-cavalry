# Burning castles

Status: asked for by the owner on 2026-12-28 ("add flames after an enemy castle has fallen, in a multiplayer game with
several castles to destroy, with some cool animation"). Built directly; the owner reviews the result.

## Intent

Taking a castle is the high point of a match, but in a match of three or more the beaten castle simply vanished on the
next tick. Its end should be a sight worth the siege.
Not goals: fire as a rule of the game (nothing takes damage from it, nothing is blocked by it), burning single buildings.

## Approaches

1. **Draw the fall after the simulation has cleared the castle (chosen).** The rules, checksums and the network protocol
   stay as they are, and every player sees the same fire, because it starts from the same ticks.
2. Keep the buildings in the simulation until they have burnt. The ruins would block walks and shots, and computers would
   have to learn that they are no targets.
3. Only flames where the Keep stood, as in the defeat scene. Cheap, but the rest of the castle would still vanish.

## Design

- **The fall.** The Keep burns first and comes down after about a second. The fire runs outwards at about six tiles a
  second. Each building blackens, shakes, leans and drops into the ground in a burst of sparks and dust.
- **After it.** Charred beams and stones burn for about half a minute, smoke, and sink away within a minute.
- **Which castles.** Every castle whose Keep falls in a war, against people or computers, the player's own too. The last
  castle of the match burns as well, though the rules leave its buildings standing. The castle of a player who leaves
  vanishes as before: nobody took it.
- **Sight.** Fire, light and smoke show only where the player sees; a castle that burns out of sight is not given away.
- **Night.** Burning buildings light the land through the torches' light.
- **Bodies** of soldiers on towers and walls come down with them.
- **Cost.** The flames and the smoke are one draw call each, moved by the shader from the time alone. The falling
  buildings are the meshes that stood there; nothing is modelled anew.
- **Time** is game time: the fire waits while the game is paused, and burns on in the end scene.
