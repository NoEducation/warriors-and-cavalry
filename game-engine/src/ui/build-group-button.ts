// One group of similar buildings on the build bar: a button in the tray and the popup of its options above the bar.
import type { Messages } from '../i18n/messages';
import type { TextScope } from '../i18n/text-scope';
import { BuildButton } from './build-button';
import type { BuildGroupEntry } from './build-group';
import { type BuildCategory, type BuildTool, type BuildToolEntry, keyLabel, sameTool } from './build-tool';
import { iconSvg } from './icons';

export class BuildGroupButton {
  public readonly element: HTMLButtonElement;
  private readonly popup: HTMLDivElement;
  /** The last line: the chosen option's name, else how many options there are. */
  private readonly caption: HTMLSpanElement;
  private readonly options: BuildButton[] = [];
  private isOpen = false;
  private dimmed = false;

  /**
   * Builds the button of `group` inside `tray` and its closed popup inside `bar` (the tray scrolls, so it would clip
   * the popup), their words bound in `texts`. Fill it with `addOption`.
   */
  public constructor(
    private readonly group: BuildGroupEntry,
    public readonly category: BuildCategory,
    tray: HTMLElement,
    bar: HTMLElement,
    private readonly texts: TextScope,
  ) {
    const button = tray.appendChild(document.createElement('button'));
    this.element = button;
    button.type = 'button';
    button.className = 'tool group';
    button.setAttribute('aria-expanded', 'false');
    button.insertAdjacentHTML('beforeend', iconSvg(group.icon));
    const name = button.appendChild(document.createElement('span'));
    name.className = 'name';
    texts.bind(name, group.label);
    this.caption = button.appendChild(document.createElement('span'));
    this.caption.className = 'caption';
    this.popup = bar.appendChild(document.createElement('div'));
    this.popup.className = 'build-popup panel';
    this.popup.hidden = true;
    this.popup.setAttribute('role', 'group');
    texts.bindAttribute(this.popup, 'aria-label', group.label);
    button.addEventListener('click', () => {
      // Drop focus so Space or Enter later does not press the button again.
      button.blur();
      this.show(!this.isOpen);
    });
  }

  /** Adds the button of `entry` to the popup, and returns it; `onClick` runs on each click. Call while setting up. */
  public addOption(entry: BuildToolEntry, onClick: () => void): BuildButton {
    const option = new BuildButton(entry, this.popup, this.texts, onClick);
    this.options.push(option);
    this.texts.bindAttribute(this.element, 'title', (m) => m.build.groupTip(this.group.label(m), this.optionNames(m)));
    this.setActive(null);
    return option;
  }

  /** Lights the button and names the option when `tool` is one of the group's. Call when the selected tool changes. */
  public setActive(tool: BuildTool): void {
    const chosen = this.options.find((option) => sameTool(tool, option.entry.tool));
    const count = this.options.length;
    this.element.classList.toggle('active', chosen !== undefined);
    this.texts.bind(this.caption, chosen?.entry.label ?? ((m) => m.build.groupOptions(count)));
    if (chosen) this.element.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  /**
   * Dims the button while none of its options can be built; it still opens, to show what they need. Call every frame
   * after the options' own state; the DOM changes only when the state does.
   */
  public refresh(): void {
    const dimmed = !this.options.some((option) => option.usable);
    if (dimmed === this.dimmed) return;
    this.dimmed = dimmed;
    this.element.classList.toggle('dimmed', dimmed);
  }

  /** Closes the popup; returns whether it was open. */
  public close(): boolean {
    if (!this.isOpen) return false;
    this.show(false);
    return true;
  }

  /** True when `target` is part of the button or its popup. */
  public contains(target: EventTarget | null): boolean {
    return this.element.contains(target as Node | null) || this.popup.contains(target as Node | null);
  }

  private show(open: boolean): void {
    this.isOpen = open;
    this.popup.hidden = !open;
    this.element.setAttribute('aria-expanded', String(open));
  }

  /** The options with their keys: `Gate (9), Great gate (G)`. */
  private optionNames(m: Messages): string {
    return this.options.map(({ entry }) => m.build.toolTip(entry.label(m), keyLabel(entry.key))).join(', ');
  }
}
