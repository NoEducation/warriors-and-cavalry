// HTML signs over the buildings with nobody at work: a symbol for the reason, the reason in words, and the seconds left.
import type { TextScope } from '../i18n/text-scope';
import type { WorkerWait, WorkerWaitReason } from '../sim/worker-forecast';
import { type IconName, iconSvg } from './icons';
import { waitSeconds } from './status-text';

/** One sign to show. */
export interface WorkerSign {
  readonly buildingId: number;
  /** Where its foot points, in CSS pixels from the top left of the screen. */
  readonly x: number;
  readonly y: number;
  readonly wait: WorkerWait;
  /** False leaves the words out, for a view from far away. */
  readonly words: boolean;
  /** True for the building under the cursor: its sign lies over the others. */
  readonly pointed: boolean;
}

/** Each reason's symbol. */
export const WORKER_SIGN_ICONS: Readonly<Record<WorkerWaitReason, IconName>> = Object.freeze({
  coming: 'hourglass',
  onTheWay: 'peasant',
  noHousing: 'hovel',
  noKeep: 'keep',
  unsafe: 'swords',
  cutOff: 'wayBlocked',
  dangerous: 'skull',
});

/** The parts of one sign on the screen, and the reason they show. */
interface SignElement {
  readonly root: HTMLElement;
  readonly icon: HTMLElement;
  readonly words: HTMLElement;
  readonly time: HTMLElement;
  reason: WorkerWaitReason | null;
}

export class WorkerSigns {
  private readonly root: HTMLElement;
  private readonly shown = new Map<number, SignElement>();

  /** Creates the empty layer in `parent`, below every element that is there already except the picture; words are bound in `texts`. */
  public constructor(parent: HTMLElement, private readonly texts: TextScope) {
    this.root = document.createElement('div');
    this.root.className = 'worker-signs';
    // The signs belong to the map, so every panel covers them.
    parent.insertBefore(this.root, document.getElementById('hud'));
  }

  /** Shows exactly `signs`. Cheap to call every frame: an element changes only when its sign does. */
  public update(signs: readonly WorkerSign[]): void {
    const wanted = new Set(signs.map((sign) => sign.buildingId));
    for (const [id, sign] of this.shown) if (!wanted.has(id)) this.remove(id, sign);
    for (const sign of signs) this.show(sign, this.shown.get(sign.buildingId) ?? this.add(sign.buildingId));
  }

  private show({ x, y, wait, words, pointed }: WorkerSign, sign: SignElement): void {
    const { reason } = wait;
    if (sign.reason !== reason) {
      sign.reason = reason;
      sign.root.className = `worker-sign ${reason}`;
      sign.icon.innerHTML = iconSvg(WORKER_SIGN_ICONS[reason]);
      this.texts.bind(sign.words, (m) => m.hud.workerSign[reason]);
    }
    sign.words.hidden = !words;
    // The next try of a blocked way is no arrival, so only the panel tells it.
    const seconds = reason === 'cutOff' ? null : waitSeconds(wait);
    sign.time.hidden = seconds === null;
    this.texts.bind(sign.time, (m) => seconds === null ? '' : m.hud.seconds(seconds));
    const layer = pointed ? '1' : '';
    if (sign.root.style.zIndex !== layer) sign.root.style.zIndex = layer;
    const place = `${Math.round(x)}px ${Math.round(y)}px`;
    if (sign.root.style.translate !== place) sign.root.style.translate = place;
  }

  private add(buildingId: number): SignElement {
    const root = this.root.appendChild(document.createElement('div'));
    const [icon, words, time] = ['symbol', 'words', 'time'].map((name) => {
      const part = root.appendChild(document.createElement('span'));
      part.className = name;
      return part;
    });
    const sign: SignElement = { root, icon, words, time, reason: null };
    this.shown.set(buildingId, sign);
    return sign;
  }

  private remove(buildingId: number, sign: SignElement): void {
    this.texts.unbind(sign.words);
    this.texts.unbind(sign.time);
    sign.root.remove();
    this.shown.delete(buildingId);
  }
}
