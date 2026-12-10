// The sound control: a speaker button that opens a small panel with a mute switch and the music and effects volumes.
import type { TextPick } from '../i18n/messages';
import type { TextScope } from '../i18n/text-scope';
import { iconSvg } from './icons';

/** The sound settings the control shows; volumes 0..1. */
export interface SoundSettings {
  readonly muted: boolean;
  readonly music: number;
  readonly effects: number;
}

/** The settings the control opens with, and what changing them does. */
export interface SoundChoice {
  readonly current: SoundSettings;
  readonly change: (settings: SoundSettings) => void;
}

export class SoundControl {
  /** The control's root, for the menu or HUD to place. */
  public readonly element: HTMLDivElement;
  private settings: SoundSettings;

  /** Builds the closed control showing `choice.current`, its words bound in `texts`. */
  public constructor(choice: SoundChoice, texts: TextScope) {
    this.settings = choice.current;
    this.element = document.createElement('div');
    this.element.className = 'sound-control';
    const button = this.element.appendChild(document.createElement('button'));
    button.type = 'button';
    button.className = 'sound-button';
    button.innerHTML = iconSvg('speaker');
    button.setAttribute('aria-expanded', 'false');
    texts.bindAttribute(button, 'aria-label', (m) => m.menu.sound.button);
    texts.bindAttribute(button, 'title', (m) => m.menu.sound.button);
    const panel = this.element.appendChild(document.createElement('div'));
    panel.className = 'sound-panel';
    panel.hidden = true;
    button.addEventListener('click', () => {
      panel.hidden = !panel.hidden;
      button.setAttribute('aria-expanded', String(!panel.hidden));
    });
    const update = (next: Partial<SoundSettings>): void => {
      this.settings = { ...this.settings, ...next };
      choice.change(this.settings);
    };
    const mute = this.row(panel, texts, (m) => m.menu.sound.mute, 'checkbox');
    mute.checked = this.settings.muted;
    mute.addEventListener('change', () => update({ muted: mute.checked }));
    for (const key of ['music', 'effects'] as const) {
      const slider = this.row(panel, texts, (m) => m.menu.sound[key], 'range');
      slider.min = '0';
      slider.max = '100';
      slider.step = '5';
      slider.value = String(Math.round(this.settings[key] * 100));
      slider.addEventListener('input', () => update({ [key]: Number(slider.value) / 100 }));
    }
  }

  /** A labelled input of `type` in `panel`. */
  private row(panel: HTMLElement, texts: TextScope, caption: TextPick, type: 'checkbox' | 'range'): HTMLInputElement {
    const label = panel.appendChild(document.createElement('label'));
    label.className = `sound-row ${type}`;
    const text = label.appendChild(document.createElement('span'));
    texts.bind(text, caption);
    const input = label.appendChild(document.createElement('input'));
    input.type = type;
    return input;
  }
}
