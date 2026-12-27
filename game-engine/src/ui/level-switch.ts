// A three-way choice of Easy, Medium or Hard, with the chosen level's hint under it.
import type { Messages, TextPick } from '../i18n/messages';
import type { TextScope } from '../i18n/text-scope';
import { type Level, LEVELS } from '../sim/level';
import { ChoiceStrip } from './choice-strip';

export class LevelSwitch {
  private readonly strip: ChoiceStrip<Level>;
  private readonly hint: HTMLDivElement;

  /** Builds the switch in `parent` with `initial` chosen; its words follow `texts`' language. */
  public constructor(
    parent: HTMLElement,
    private readonly texts: TextScope,
    label: TextPick,
    private readonly hints: (m: Messages) => Record<Level, string>,
    initial: Level,
  ) {
    const wrap = parent.appendChild(document.createElement('div'));
    wrap.className = 'level-switch';
    texts.bind(wrap.appendChild(document.createElement('span')), label);
    this.strip = new ChoiceStrip<Level>(wrap, texts, {
      className: 'levels',
      label,
      values: LEVELS,
      text: (level) => (m) => m.menu.setup.levels[level],
      initial,
      onChoose: (level) => this.choose(level),
    });
    this.hint = wrap.appendChild(document.createElement('div'));
    this.hint.className = 'level-hint';
    this.choose(initial);
  }

  /** The chosen level. */
  public get value(): Level {
    return this.strip.value;
  }

  private choose(level: Level): void {
    this.strip.show(level);
    this.texts.bind(this.hint, (m) => this.hints(m)[level]);
  }
}
