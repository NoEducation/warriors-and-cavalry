# Barracks soldier cards

**Why.** The barracks panel is fixed at its bottom edge. When the first soldier is queued, a progress bar and a row of
Cancel buttons appear, the panel grows by 55 px and every soldier button moves up by more than one button, so the next
click lands on a different soldier. Raising soldiers has to work by clicking the same spot again and again.

**Goal.** Nothing in the panel of a Barracks or a Siege Workshop moves while soldiers are queued, trained or cancelled.
Not a goal: changing costs, training times, the queue's length or any other building's panel.

**Approaches** (shown to the owner as a clickable mock-up, 2026-12-26)

- A. Keep the list and always show five queue places. Smallest change; long, thin buttons stay.
- **B. Soldier cards in the side panel. Chosen by the owner:** the largest buttons, and building stays possible while
  the barracks is open.
- C. Soldiers in the build bar's tray, as in Stronghold. Hides the building buttons and leaves no room for health.

**Design**

- A grid of cards, three to a row (the workshop's two engines share one row): portrait, name, price. Every card has the
  same fixed height.
- A card shows how many of its kind are queued here, and a gold line along its lower edge for the one in training.
- A card whose technology is missing is grey and names the technology in the price's place.
- One status line of fixed height, cut short rather than wrapped, because Polish is longer.
- Five queue places (`COMBAT_CONFIG.queueLimit`), always shown. A taken one shows the soldier, front first, and cancels
  that recruit when clicked. The front one fills up as the soldier trains.
- The soldier count stays at the bottom.
