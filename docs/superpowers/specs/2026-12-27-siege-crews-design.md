# Crews for the catapult and the battering ram

Status: asked for by the owner on 2026-12-27 (two people at the catapult, so it looks like a real tool used by humans; a
technology that adds two more and makes it faster; the same for the battering ram; a technology that makes the ram more
resistant to arrows and crossbows). Built directly; the owner reviews the result.

## Intent

A siege engine is worked by people the player can see: they push it, load it and swing it. Research adds hands, and more
hands are faster. Not goals: crew members who can be selected, shot or trained on their own; engines that can be manned or
abandoned; siege engines for the computer player.

## Approaches

1. **The crew is part of the engine (chosen).** One unit in the simulation, drawn with two or four people. Costs, army
   slots, orders and the wire format stay as they are.
2. Crew members as units of their own who man an engine. Truer, but needs orders to man and leave, rules for a lost crew
   member and pathfinding for a group: a feature of its own.

## Rules

The two engines learn like the soldiers do, through levels of their kind (`unit-levels.ts`), in the War path.

| Technology | Needs | Effect |
| --- | --- | --- |
| Full catapult crew | none | crew 2 → 4; a shot every 4 s → 2.8 s; walks a third faster |
| Full ram crew | none | crew 2 → 4; a blow every 2 s → 1.4 s; walks a third faster |
| Wet hides | Full ram crew | arrows and bolts to destroy a ram: 40 → 120 |

- "Faster" covers both walking and working, since both are done by hand.
- An arrow or bolt already takes only 1 of a ram's 40 hit points, and hit points are whole. So with hides a ram counts the
  shots that hit it, and every third one takes a point. Melee damage is unchanged: infantry stays the answer to a ram.
- The count is part of the world checksum when it is not 0, so worlds without hides hash as before.

## Look

- Crews wear their side's colours: hoods at the catapult, iron hats at the ram. No weapons.
- Catapult: two push at a bar behind it. After a shot they haul the arm down and lay the next stone in the cup, over the
  whole time until the next shot. Two more push, and wind, at a bar through its sides.
- Ram: the crew walks beside it, holding bars through the log, and swings it with them.
- Wheels turn with the way covered. Wet hides hang over the roof of the ram.
- When an engine is destroyed its crew falls beside it, like other soldiers.
