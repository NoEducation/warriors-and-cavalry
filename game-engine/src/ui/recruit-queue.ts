// The Barracks' queue: a fixed row of places, one per recruit it can hold, so the panel never changes its size.
import { COMBAT_CONFIG } from '../sim/combat-config';
import type { TrainingQueueView } from '../sim/training';
import type { UnitKind } from '../sim/unit-kind';
import { iconSvg, UNIT_ICONS } from './icons';
import type { TextScope } from '../i18n/text-scope';

/** One place of the row: its button and the recruit it shows, null while it is free. */
interface QueuePlace {
  readonly button: HTMLButtonElement;
  entryId: number | null;
  kind: UnitKind | null;
}

export class RecruitQueue {
  private readonly places: QueuePlace[] = [];

  /** Builds the free places inside `parent`; `onCancel` receives the entry id of a clicked recruit. */
  public constructor(
    parent: HTMLElement,
    private readonly texts: TextScope,
    onCancel: (entryId: number) => void,
  ) {
    const root = parent.appendChild(document.createElement('div'));
    root.className = 'recruits';
    for (let i = 0; i < COMBAT_CONFIG.queueLimit; i++) {
      const button = root.appendChild(document.createElement('button'));
      button.type = 'button';
      button.disabled = true;
      const place: QueuePlace = { button, entryId: null, kind: null };
      button.addEventListener('click', () => {
        button.blur();
        if (place.entryId !== null) onCancel(place.entryId);
      });
      this.places.push(place);
    }
  }

  /** Shows `queue`, front first, the front recruit `percent` trained. Cheap to call every frame. */
  public update(queue: TrainingQueueView, percent: number): void {
    this.places.forEach((place, i) => {
      const entry = queue.entries[i];
      place.entryId = entry?.id ?? null;
      this.showKind(place, entry?.kind ?? null);
      const fill = `${i === 0 ? percent : 0}%`;
      const { style } = place.button;
      if (style.getPropertyValue('--fill') !== fill) style.setProperty('--fill', fill);
    });
  }

  private showKind(place: QueuePlace, kind: UnitKind | null): void {
    if (place.kind === kind) return;
    place.kind = kind;
    const { button } = place;
    button.disabled = kind === null;
    button.innerHTML = kind === null ? '' : iconSvg(UNIT_ICONS[kind]);
    if (kind === null) {
      this.texts.unbind(button);
      button.removeAttribute('aria-label');
      button.removeAttribute('title');
      return;
    }
    this.texts.bindAttribute(button, 'aria-label', (m) => m.panel.cancelRecruit(m.names.units[kind]));
    this.texts.bindAttribute(button, 'title', (m) => m.panel.cancelRecruit(m.names.units[kind]));
  }
}
