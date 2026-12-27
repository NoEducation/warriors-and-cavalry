# Building groups in the build bar

Asked for by the owner on 2026-12-27: bind common buildings into one section ("Walls", "Towers", "Gates" and so on);
clicking a section opens a small popup on top of the menu with all its options.

## What the player sees

- The Castle tab had eleven buttons. It now has five: Keep, **Walls** (Thin wall, Low wall, Wall, Great wall), **Gates**
  (Gate, Great gate), **Towers** (Tower, Stairs) and **Military** (Barracks, Siege Workshop).
- A click on a section opens its popup just above it, over the map; the bar itself neither moves nor changes size. The
  options look and work like the bar's buttons: icon, name, key, cost, and what is locked or cannot be paid.
- The popup closes when an option is chosen, on a second click on the section, on a press anywhere else, on another tab
  and on Escape. That Escape only closes the popup: a chosen tool stays chosen.
- A section's last line counts its options; while one is chosen it names it, and the section is lit like a chosen tool.
- A section none of whose buildings can be built now is dimmed but still opens, so the player can see what is missing.
- Every key still picks its building at once, without the popup.

## How

`BuildToolEntry.group` names a tool's section; `BUILD_GROUPS` holds each section's label and icon. `BuildGroupButton`
owns the section's button and popup, and its options are ordinary `BuildButton`s, so costs, locks and limits have one
implementation. The popup is a child of the bar, not of the scrolling tray, which would clip it, and is placed by CSS anchor
positioning; browsers without it centre the popup over the bar.

## Choices

- Stairs go with Towers: a tower alone would be a section of one, and both lead up to the wall walk.
- Industry, Food and Town stay as they are. Their buildings each do a different job and all fit; a section there would
  only add a click.

## Approaches considered

- Replacing the tray's buttons with the section's options and a Back button: the menu changes under the cursor, which the
  owner dislikes, and it is not the popup asked for. Not chosen.
- Opening on hover: opens by accident on the way to the map. Not chosen.
