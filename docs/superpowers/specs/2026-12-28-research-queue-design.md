# A queue for technology research

Status: asked for by the owner on 2026-12-28 ("add scheduling option for technology research"). Read as a queue: the player
lines technologies up and each starts by itself. Built directly; the owner reviews the result.

## Intent

Research runs one technology at a time, so the player had to come back to the tree after each one. Now they plan several
and get on with the castle. Not goals: two technologies at once, a queue for the computer player, starting at a set hour,
or dragging the queue into another order.

## Approaches

1. **Pay when it starts (chosen).** A technology can be planned before the stores can pay for it, and planning ties up
   nothing. The queue waits until the next one can be paid.
2. Pay when queued, with a refund on removal, as the Barracks does. The stores of a keep are too small to pay for several
   technologies ahead, and the queue would lock up resources the castle needs now.

## Rules

- Up to 5 technologies wait behind the one under way. The next starts in the tick the one before it is finished.
- If the stores cannot pay for the next, it waits, and those behind it wait too: the order is the player's.
- A technology can be queued when what it needs is finished, under way or already queued.
- Removing a technology from the queue also removes the queued ones that need it. Nothing was paid, so nothing is refunded.
- When nothing is under way and the stores can pay, the button researches at once, ahead of a queue that is waiting.
- Without an upgraded keep nothing can be queued; a queue that exists waits, like the research under way.
- Commands: `queueResearch` and `unqueueResearch`, each with a `technology`. `research` is unchanged. The queue is part of
  the world checksum when it is not empty, so worlds without one hash as before.

## Look

- A strip in the technology tree holds six places of a fixed size: the one under way and the five after it. Nothing moves
  when the queue does. A click there only shows the technology; removing is done with the button in its details, so a
  queue that moves up under the cursor cannot lose anything.
- The second click of a double click is ignored, because the button turns from adding to removing.
- On wide screens only the tree scrolls, so the button and the queue are always in view.
