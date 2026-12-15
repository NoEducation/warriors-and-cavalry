import type { TextScope } from '../i18n/text-scope';
import { GameMenu } from '../ui/game-menu';
import type { SimulationRunner } from './simulation-runner';

/** Escape after the build and selection handlers have had a chance to cancel their actions. */
export class GameMenuInput {
  private readonly menu: GameMenu;
  private pausedHere = false;
  private stopped = false;

  /** Create after the runner has been locked for an online match. */
  public constructor(parent: HTMLElement, private readonly runner: SimulationRunner, texts: TextScope, exit: () => void) {
    this.menu = new GameMenu(parent, texts, runner.locked, () => this.resume(), () => {
      this.stop();
      exit();
    });
  }

  /** Handle a key that reached the game window. */
  public readonly onKeyDown = (event: Event): void => {
    const { code, repeat, ctrlKey, metaKey, altKey } = event as KeyboardEvent;
    if (this.stopped || event.defaultPrevented || code !== 'Escape' || repeat || ctrlKey || metaKey || altKey) return;
    event.preventDefault();
    if (this.menu.open) return;
    this.pausedHere = !this.runner.locked && !this.runner.paused;
    if (this.pausedHere) this.runner.togglePause();
    this.menu.show();
  };

  /** Let the online result screen take over, or prevent further input while leaving. */
  public stop(): void {
    this.stopped = true;
    this.menu.close();
  }

  private resume(): void {
    this.menu.close();
    if (this.pausedHere) this.runner.togglePause();
  }
}
