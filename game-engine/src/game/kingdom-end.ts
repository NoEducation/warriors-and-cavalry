import type { TextScope } from '../i18n/text-scope';
import type { CameraRig } from '../render/camera-rig';
import type { World } from '../sim/world';
import { ObjectKind } from '../sim/object-kind';

export class KingdomEnd {
  private readonly dialog = document.createElement('dialog');
  private start = 0;
  private from = { x: 0, z: 0, distance: 0 };
  private keep?: { x: number; z: number };
  private win = false;

  /** Last known Keep centre for the fire effect. */
  public get centre(): { x: number; z: number } | undefined { return this.keep; }

  /** Cinematic clock independent of simulation ticks. */
  public seconds(time: number): number {
    return this.dialog.classList.contains('intro') ? (time - this.start) / 1000 : 7;
  }
  private stop?: () => void;
  private readonly block = (event: KeyboardEvent): void => {
    event.stopImmediatePropagation();
    if (event.code === 'Escape') {
      event.preventDefault();
      this.results();
    }
  };

  /** Track the Keep even after the final blow removes it. */
  public watch(world: World): void {
    this.stop?.();
    document.body.classList.remove('finished');
    this.keep = undefined;
    const track = (kind: number, owner: number | undefined, tx: number, ty: number): void => {
      if (kind === ObjectKind.Keep && owner === world.homeSlot) this.keep = { x: tx + 2, z: ty + 2 };
    };
    for (const o of world.objects()) track(o.kind, o.owner, o.tx, o.ty);
    this.stop = world.onChange(({ object: o }) => track(o.kind, o.owner, o.tx, o.ty));
    if (this.dialog.open) this.dialog.close();
    this.dialog.remove();
    this.dialog.replaceChildren();
    window.removeEventListener('keydown', this.block, true);
  }

  /** Open a modal over the frozen game and move the camera for seven seconds. */
  public frame(world: World, rig: CameraRig, time: number, texts: TextScope,
    restart: () => void, exit: () => void, sound: (win: boolean) => void): void {
    const d = this.dialog;
    if (!d.open) {
      this.start = time;
      document.body.classList.add('finished');
      this.from = { ...rig.focusPoint, distance: rig.viewDistance };
      const m = texts.messages.hud;
      const k = m.kingdom;
      this.win = world.outcome.winners.includes(world.homeSlot);
      const draw = world.isWar && world.outcome.phase === 'ended' && world.outcome.winners.length === 0;
      d.className = 'kingdom-end intro ' + (this.win ? 'won' : 'lost');
      d.replaceChildren();
      d.oncancel = (e) => e.preventDefault();
      const panel = d.appendChild(document.createElement('section'));
      panel.appendChild(document.createElement('strong')).textContent =
        draw ? m.outcome.draw : this.win ? m.outcome.victory : m.outcome.defeat;
      panel.appendChild(document.createElement('h1')).textContent = draw ? texts.messages.match.ends.drawDetail : this.win ? k.win : k.loss;
      const report = panel.appendChild(document.createElement('dl'));
      const { waves, enemies, casualties, collected } = world.report;
      [waves, enemies, casualties, collected].forEach((value, i) => {
        if (!i && world.isWar) return;
        report.appendChild(document.createElement('dt')).textContent = k.stats[i];
        report.appendChild(document.createElement('dd')).textContent = String(value);
      });
      const button = (label: string, action: () => void, name: string): void => {
        const b = d.appendChild(document.createElement('button'));
        b.className = name;
        b.textContent = label;
        b.onclick = action;
      };
      button(k.skip, () => this.results(), 'skip');
      button(k.restart, restart, 'action');
      button(k.menu, exit, 'action');
      button(k.view, () => d.classList.add('viewing'), 'action');
      button(k.results, () => this.results(), 'back');
      d.onwheel = (e) => { if (d.classList.contains('viewing')) rig.zoom(e.deltaY); };
      d.onpointermove = (e) => {
        if (e.buttons === 1 && d.classList.contains('viewing')) rig.rotateBy(e.movementX * 0.006);
      };
      document.body.appendChild(d);
      d.showModal();
      window.addEventListener('keydown', this.block, true);
      sound(this.win);
    }
    if (!d.classList.contains('intro')) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return this.results();
    const t = Math.min(1, (time - this.start) / 7000);
    const blend = t * t * (3 - 2 * t);
    const a = this.from;
    const b = this.keep ?? a;
    rig.focusOn(a.x + (b.x - a.x) * blend, a.z + (b.z - a.z) * blend,
      a.distance + ((this.win ? 68 : 24) - a.distance) * blend);
    if (t === 1) this.results();
  }

  private results(): void {
    this.dialog.classList.remove('intro', 'viewing');
    this.dialog.querySelector<HTMLButtonElement>('.action')?.focus();
  }
}
