// The warning near the bottom of the screen when a raider wave appears: an arrow pointing toward the raiders, turned
// with the camera, and where they come from in words.
import type { TextScope } from '../i18n/text-scope';
import type { CompassName } from './compass-math';

export class RaidWarning {
  private readonly root: HTMLDivElement;
  private readonly arrow: HTMLSpanElement;
  private readonly text: HTMLSpanElement;
  /** The arrow's angle as last written, rounded to whole degrees; the DOM changes only when it does. */
  private shownAngle = NaN;

  /** Builds the hidden warning inside `parent`, its words bound in `texts`. Create once at setup. */
  public constructor(
    parent: HTMLElement,
    private readonly texts: TextScope,
  ) {
    this.root = parent.appendChild(document.createElement('div'));
    this.root.className = 'raid-warning panel';
    this.root.hidden = true;
    this.root.setAttribute('role', 'alert');
    this.arrow = this.root.appendChild(document.createElement('span'));
    this.arrow.className = 'arrow';
    this.arrow.textContent = '⬆';
    this.text = this.root.appendChild(document.createElement('span'));
  }

  /** Shows the warning for `raiders` raiders coming from `from`; turn the arrow with `pointAt`. Call on a new wave. */
  public show(from: CompassName, raiders: number, flank?: CompassName): void {
    this.texts.bind(this.text, (m) => flank ? m.hud.fronts(m.hud.compass[from], m.hud.compass[flank]) : m.hud.raidWarning(raiders, m.hud.compass[from]));
    this.root.hidden = false;
  }

  /** Turns the arrow to `angleDeg` clockwise from straight up. Cheap to call every frame. */
  public pointAt(angleDeg: number): void {
    const rounded = Math.round(angleDeg);
    if (rounded === this.shownAngle) return;
    this.arrow.style.transform = `rotate(${rounded}deg)`;
    this.shownAngle = rounded;
  }

  /** Hides the warning. Call when it has been up long enough, or on a new map. */
  public hide(): void {
    this.root.hidden = true;
  }
}
