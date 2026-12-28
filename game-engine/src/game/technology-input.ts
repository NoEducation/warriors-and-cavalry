// The technology tree's wiring: opening it from the action menu or with U, starting and queueing research, and telling the player
// when some is finished.
import type { TextPick } from '../i18n/messages';
import type { TextScope } from '../i18n/text-scope';
import type { ResearchView } from '../sim/research';
import type { World } from '../sim/world';
import type { ResearchCommand } from '../sim/world-command';
import { TechnologyDialog } from '../ui/technology-dialog';
import type { CommandSender } from './command-sender';
import { commandFailureText } from './failure-text';

export class TechnologyInput {
  private readonly dialog: TechnologyDialog;
  /** The research last seen and how many technologies it had finished, to notice the next. */
  private seen: ResearchView | null = null;
  private finished = 0;
  /** Whether research was open when last seen, to notice the first upgrade of a keep. */
  private wasOpen = false;

  /**
   * Builds the dialog in `parent` and listens for U on `keys` (usually `window`); `onMessage` tells the player of
   * failures and finished research, `send` carries the research commands. Create once at setup.
   */
  public constructor(
    parent: HTMLElement,
    keys: EventTarget,
    private readonly currentWorld: () => World,
    private readonly onMessage: (text: TextPick) => void,
    private readonly send: CommandSender,
    texts: TextScope,
  ) {
    this.dialog = new TechnologyDialog(parent, texts, (command) => this.act(command));
    keys.addEventListener('keydown', this.onKeyDown);
  }

  /** Opens the tree. Before a keep has been upgraded it can only be read, and says so. */
  public show(): void {
    const world = this.currentWorld();
    const research = world.researchOf(world.homeSlot);
    if (!research) return;
    this.dialog.show(research);
    this.dialog.update(research, world.economy);
  }

  /** Closes the tree; call when the map changes or the match ends. */
  public close(): void {
    this.dialog.close();
  }

  /** Refreshes the open tree from `world` and announces newly finished research. Call once per frame. */
  public update(world: World): void {
    const research = world.researchOf(world.homeSlot);
    if (!research) return;
    if (research !== this.seen) {
      this.seen = research;
      this.finished = research.finished.length;
      this.wasOpen = research.open;
    }
    if (research.open && !this.wasOpen && this.finished === 0 && research.current === null && research.queue.length === 0) this.onMessage((m) => m.technology.unlocked);
    this.wasOpen = research.open;
    for (; this.finished < research.finished.length; this.finished++) {
      const done = research.finished[this.finished];
      const next = research.current ?? research.queue[0];
      this.onMessage((m) => (next === undefined ? m.technology.finished(m.technology.names[done]) : m.technology.finishedNext(m.technology.names[done], m.technology.names[next])));
    }
    if (this.dialog.open) this.dialog.update(research, world.economy);
  }

  private act(command: ResearchCommand): void {
    const world = this.currentWorld();
    const result = this.send(world, command);
    if (!result.ok) this.onMessage(commandFailureText(world, command, result.reason));
  }

  private readonly onKeyDown = (event: Event): void => {
    const { code, repeat, ctrlKey, metaKey, altKey } = event as KeyboardEvent;
    if (code !== 'KeyU' || repeat || ctrlKey || metaKey || altKey || event.defaultPrevented) return;
    event.preventDefault();
    this.show();
  };
}
