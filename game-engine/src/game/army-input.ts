// The army summary's wiring: opening and closing it from the action menu, with L and with Escape.
import type { TextScope } from '../i18n/text-scope';
import type { World } from '../sim/world';
import { ArmySummary } from '../ui/army-summary';
import { armyTally } from './army-tally';

export class ArmyInput {
  private readonly summary: ArmySummary;

  /**
   * Builds the closed summary in `parent`, its words bound in `texts`, and listens on `keys` (usually `window`);
   * `onToggle` hears whether it is open after each change. Create once at setup, after the inputs that Escape should
   * reach first.
   */
  public constructor(
    parent: HTMLElement,
    keys: EventTarget,
    private readonly currentWorld: () => World,
    texts: TextScope,
    private readonly onToggle: (open: boolean) => void,
  ) {
    this.summary = new ArmySummary(parent, texts, () => this.close());
    keys.addEventListener('keydown', this.onKeyDown);
  }

  /** Opens the summary, or closes it when it is open. */
  public toggle(): void {
    if (this.summary.open) return this.close();
    this.show(this.currentWorld());
    this.summary.setOpen(true);
    this.onToggle(true);
  }

  /** Closes the summary. */
  public close(): void {
    if (!this.summary.open) return;
    this.summary.setOpen(false);
    this.onToggle(false);
  }

  /** Refreshes the open summary from `world`; does nothing while it is closed. Call once per frame. */
  public update(world: World): void {
    if (this.summary.open) this.show(world);
  }

  private show(world: World): void {
    this.summary.update(armyTally(world), world.soldiers);
  }

  private readonly onKeyDown = (event: Event): void => {
    const { code, repeat, ctrlKey, metaKey, altKey } = event as KeyboardEvent;
    if (event.defaultPrevented || repeat || ctrlKey || metaKey || altKey) return;
    if (code !== 'KeyL' && !(code === 'Escape' && this.summary.open)) return;
    event.preventDefault();
    this.toggle();
  };
}
