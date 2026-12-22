// The shot list. Times are beats of the film's music (105 a minute); every shot sets up its own world and camera.
import { KingdomFinale } from '../../../game-engine/src/render/kingdom-finale';
import { ObjectKind as K } from '../../../game-engine/src/sim/object-kind';
import { RAIDERS } from '../../../game-engine/src/sim/owner';
import type { Unit } from '../../../game-engine/src/sim/unit';
import { UnitKind as U } from '../../../game-engine/src/sim/unit-kind';
import type { World } from '../../../game-engine/src/sim/world';
import { block, castleSteps, clear, type Step } from './castle';
import { Look, type Light } from './look';
import { type Cam, makeWorld, Stage } from './stage';

export const BEAT = 60 / 105;
/** The blue castle's centre and the crimson one's. */
const HOME = { x: 94, y: 92 };
const FOE = { x: 60, y: 158 };

export interface Take {
  readonly stage: Stage;
  readonly look: Look;
  /** Camera at `t` seconds of film into the shot, `u` of the way through it. */
  cam(t: number, u: number): Cam;
  /** Game seconds per film second. */
  speed?(t: number, u: number): number;
  /** Runs at every film frame before the world moves. */
  frame?(t: number): void;
  readonly gain?: number;
}
export interface Shot { readonly name: string; readonly from: number; readonly to: number; make(): Take }

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (a: number, b: number, t: number): number => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
const lerp3 = (a: readonly number[], b: readonly number[], t: number): number[] => a.map((v, i) => mix(v, b[i]!, t));

function set(home: boolean, foe: boolean): World {
  const world = makeWorld(21, 192, [{ slot: 0, cx: HOME.x, cy: HOME.y, radius: 32 }, { slot: 1, cx: FOE.x, cy: FOE.y, radius: 30 }]);
  if (home) for (const s of castleSteps(world, 0, HOME.x, HOME.y, 11)) s.run();
  // Without a Keep of its own a side may not give orders yet; this one stands far out of the picture.
  else if (foe) for (const s of castleSteps(world, 0, HOME.x, HOME.y, 11).slice(0, 1)) s.run();
  if (foe) for (const s of castleSteps(world, 1, FOE.x, FOE.y, 11)) s.run();
  return world;
}
function take(world: World, light: Light, preroll: number, rest: Omit<Take, 'stage' | 'look'>, before?: (tick: number) => void): Take {
  const stage = new Stage(world);
  const look = new Look(stage);
  look.set(light);
  if (before) stage.before = before;
  stage.aim(rest.cam(0, 0));
  for (let left = preroll; left > 1e-6; left -= 0.1) stage.step(Math.min(0.1, left));
  return { stage, look, ...rest };
}
const units = (world: World, ids: readonly number[]): Unit[] => ids.map((id) => world.unitById(id) as Unit).filter(Boolean);
/** Orders every soldier the same distance on, so the block keeps its shape. */
function march(world: World, slot: number, ids: readonly number[], dx: number, dy: number): void {
  for (const u of units(world, ids)) world.apply({ type: 'orderMove', unitIds: [u.id], tx: u.tx + dx, ty: u.ty + dy }, slot);
}
/** A point `h` above the ground. */
const over = (world: World, x: number, h: number, z: number): number[] => {
  const m = world.map; const c = (a: number, b: number): number => m.heightAt(Math.min(m.width, Math.max(0, a)), Math.min(m.height, Math.max(0, b)));
  const [i, j] = [Math.floor(x), Math.floor(z)]; const [f, g] = [x - i, z - j];
  return [x, mix(mix(c(i, j), c(i + 1, j), f), mix(c(i, j + 1), c(i + 1, j + 1), f), g) + h, z];
};

/** Holds the strikes of `ids` until tick `at`, then lets them all go together. */
function hold(world: World, ids: readonly number[], tick: number, at: number): void {
  if (tick <= at) for (const u of units(world, ids)) u.cooldown = tick < at ? 3 : 0;
}
/** Shows the soldiers' own victory pose from the end of a won game. */
function cheer(stage: Stage, t: number): void {
  if (!stage.view.units) return;
  stage.view.units.finaleTime = t;
  Object.defineProperty(stage.world, 'outcome', { configurable: true, value: { phase: 'ended', winner: 0, out: [1] } });
}

export const SHOTS: readonly Shot[] = [
  { name: 'charge', from: 0, to: 4, make: () => {
    const w = set(true, false);
    clear(w, 108, 78, 150, 106);
    for (let i = 0; i < 88; i++) w.spawnUnit(RAIDERS, U.Berserker, 126 + Math.floor(i / 11) + (i * 7) % 2, 86 + (i % 11));
    return take(w, { az: 86, el: 8, sun: 5, sky: 1.5 }, 1.6, { cam: (_t, u) => ({ eye: over(w, mix(117.4, 115.2, u), 0.5, 91.4), at: over(w, 130, mix(2.0, 2.3, u), 91), fov: 32, roll: 0.02 }), speed: () => 1.15 });
  } },
  { name: 'build', from: 4, to: 10, make: () => {
    const w = set(false, false);
    clear(w, 80, 78, 124, 108);
    const steps: Step[] = castleSteps(w, 0, HOME.x, HOME.y, 11);
    let done = 0;
    return take(w, { az: -76, el: 9 }, 0.3, {
      cam: (_t, u) => ({ eye: lerp3([131, 14, 121], [123, 6.5, 111], u), at: lerp3([97, 1.5, 93], [97, 4.2, 92], u), fov: 32 }),
      speed: () => 1,
      frame: (t) => { while (done < steps.length && t >= done * BEAT / 2 - 0.001) steps[done++]!.run(); },
    });
  } },
  { name: 'march', from: 10, to: 12.5, make: () => {
    const w = set(true, false);
    clear(w, 106, 78, 145, 106);
    const ids = [...block(w, 0, U.Knight, 109, 86, 7, 7), ...block(w, 0, U.Spearman, 102 + 7, 94, 7, 4)];
    march(w, 0, ids, 26, 0);
    return take(w, { az: -72, el: 10, sun: 4.6 }, 0.8, { cam: (_t, u) => ({ eye: over(w, mix(119.6, 123.0, u), 0.55, mix(93.2, 92.5, u)), at: over(w, mix(114, 117.4, u), 1.12, 89.4), fov: 32 }), speed: () => 1 });
  } },
  { name: 'draw', from: 12.5, to: 14, make: () => volley(9.01, (w) => ({
    cam: (_t, u) => ({ eye: over(w, mix(117.9, 117.6, u), 0.86, mix(93.5, 93.0, u)), at: over(w, 114.6, 0.80, 90.2), fov: 27 }),
    speed: () => 0.21,
  })) },
  { name: 'volley', from: 14, to: 18, make: () => volley(9.19, (w) => ({
    cam: (_t, u) => ({ eye: over(w, mix(109.6, 110.8, u), mix(0.75, 1.5, u), mix(91.7, 91.4, u)), at: over(w, 126, mix(2.6, 1.5, u), 91), fov: mix(38, 30, u) }),
    speed: (t) => mix(0.6, 0.22, smooth(0.0, 0.3, t)) + 0.5 * smooth(1.8, 2.2, t),
  })) },
  { name: 'fall', from: 18, to: 20, make: () => volley(9.62, (w) => ({
    cam: (_t, u) => ({ eye: over(w, mix(118.6, 118.2, u), 0.7, mix(94.2, 93.8, u)), at: over(w, 125.4, 1.0, 90.4), fov: 34 }),
    speed: (_t, u) => mix(0.35, 0.8, u),
  })) },
  { name: 'clash', from: 20, to: 23, make: () => melee(1.9, (w) => ({
    cam: (_t, u) => ({ eye: over(w, mix(122.4, 122.9, u), mix(0.6, 0.75, u), mix(99.4, 98.0, u)), at: over(w, 122.6, 1.2, 92), fov: 33, roll: mix(-0.03, 0.02, u) }),
    speed: (t) => mix(1.1, 0.5, smooth(0.35, 0.6, t)) + 0.6 * smooth(1.1, 1.4, t),
  })) },
  { name: 'duel', from: 23, to: 26, make: () => melee(3.6, (w) => ({
    cam: (_t, u) => ({ eye: over(w, mix(128.6, 126.2, u), mix(4.4, 2.5, u), mix(97.6, 95.6, u)), at: over(w, mix(123.2, 124.0, u), 0.5, mix(90.6, 90.6, u)), fov: 33, roll: -0.03 }),
    speed: () => 0.75,
  })) },
  { name: 'catapults', from: 26, to: 29, make: () => siege(3.72, (w) => ({
    cam: (_t, u) => ({ eye: over(w, mix(91.2, 90.6, u), 0.6, mix(161.4, 160.8, u)), at: over(w, 80, mix(2.2, 4.4, smooth(0.25, 0.8, u)), 157.2), fov: 38 }),
    speed: () => 0.6,
  })) },
  { name: 'breach', from: 29, to: 31, make: () => siege(4.5, (w) => ({
    cam: (_t, u) => ({ eye: over(w, mix(80.4, 79.2, u), 0.8, mix(156.6, 156, u)), at: over(w, 71.5, 2.0, 151.4), fov: 40, roll: 0.02 }),
    speed: () => 0.95,
  })) },
  { name: 'storm', from: 31, to: 36, make: () => {
    const w = set(false, true);
    clear(w, 70, 140, 104, 178);
    for (let ty = 148; ty <= 154; ty++) { const o = w.objectAt(71, ty); if (o) w.apply({ type: 'demolish', objectId: o.id }, 1); }
    const men = [...block(w, 0, U.Knight, 73, 148, 6, 6), ...block(w, 0, U.Spearman, 79, 148, 6, 6)];
    march(w, 0, men, -11, 3);
    for (const id of block(w, 1, U.Spearman, 62, 150, 3, 9)) (w.unitById(id) as Unit).hitPoints = 30;
    return take(w, { az: -88, el: 8, sun: 4.6 }, 0.9, {
      cam: (_t, u) => ({ eye: lerp3([87, 9, 146.5], [80.5, 4.4, 148.5], u), at: lerp3([70, 1.0, 152], [63, 2.3, 154.5], u), fov: 36 }),
      speed: () => 1.35,
    });
  } },
  { name: 'ruin', from: 36, to: 40, make: () => {
    const w = set(false, true);
    const keep = [...w.objects()].find((o) => o.kind === K.Keep && o.owner === 1)!;
    block(w, 0, U.Knight, 65, 154, 2, 9); block(w, 0, U.Spearman, 67, 155, 1, 7);
    const fire = new KingdomFinale();
    const t0 = take(w, { az: -98, el: 5, sun: 4.2, sky: 1.2 }, 0.5, {
      cam: (_t, u) => ({ eye: over(w, mix(70.4, 69.0, u), mix(0.8, 1.0, u), mix(160.8, 160.2, u)), at: over(w, 60, mix(3.4, 3.8, u), 157.7), fov: 40 }),
      speed: () => 0.7,
      frame: (t) => { fire.burn(w, keep.tx + 2, keep.ty + 2, 20 + t * 0.8); cheer(t0.stage, 1 + t); },
    });
    t0.stage.view.scene.add(fire.object);
    fire.burn(w, keep.tx + 2, keep.ty + 2, 20);
    fire.object.position.y += 3.1;
    return { ...t0, gain: 0.92 };
  } },
  { name: 'title', from: 40, to: 48, make: () => {
    const w = set(true, false);
    clear(w, 106, 76, 140, 112);
    block(w, 0, U.Knight, 112, 84, 3, 15); block(w, 0, U.Spearman, 116, 84, 3, 15);
    const t0 = take(w, { az: -74, el: 7.5, sun: 4.6 }, 0.5, {
      cam: (_t, u) => ({ eye: over(w, mix(127, 124.6, u), mix(1.5, 1.2, u), mix(94.6, 94, u)), at: over(w, 100, 8.3, mix(90.4, 90.8, u)), fov: 36 }),
      speed: () => 1,
      frame: (t) => cheer(t0.stage, 1 + t),
    });
    return t0;
  } },
];

type Rest = (w: World) => Omit<Take, 'stage' | 'look'>;

/** Archers before the gate loose one volley together at raiders running in; every one strikes on tick 90. */
function volley(preroll: number, rest: Rest): Take {
  const w = set(true, false);
  clear(w, 106, 76, 152, 108);
  const archers = block(w, 0, U.Archer, 112, 85, 4, 13);
  const foes: number[] = [];
  for (let i = 0; i < 90; i++) foes.push(w.spawnUnit(RAIDERS, U.Berserker, 144 + (i % 9) + (i * 5) % 3, 85 + Math.floor(i / 9) + (i % 2)).id);
  for (const u of units(w, foes)) u.hitPoints = 9999;
  return take(w, { az: -76, el: 9, sun: 4.6 }, preroll, rest(w), (tick) => {
    hold(w, archers, tick, 89);
    // The rules take the hit points when the bow is drawn; here the men fall when the arrows reach them.
    if (tick >= 97 && tick <= 101) foes.forEach((id, i) => { if (i % 9 < 5 && (i * 7) % 5 === tick - 97) { const u = w.unitById(id) as Unit | undefined; if (u) u.hitPoints = 0; } });
  });
}

/** Knights and spearmen meet the raiders in the field. */
function melee(preroll: number, rest: Rest): Take {
  const w = set(true, false);
  clear(w, 106, 76, 145, 112);
  const men = [...block(w, 0, U.Knight, 114, 85, 3, 12), ...block(w, 0, U.Spearman, 111, 85, 3, 12)];
  for (let i = 0; i < 60; i++) { const b = w.spawnUnit(RAIDERS, U.Berserker, 127 + (i % 5), 85 + Math.floor(i / 5)) as Unit; b.hitPoints = 25 + (i * 37) % 70; }
  march(w, 0, men, 6, 0);
  return take(w, { az: -76, el: 8, sun: 4.6 }, preroll, rest(w));
}

/** The blue army before the crimson castle: catapults open the east wall and the foot goes in. */
function siege(preroll: number, rest: Rest): Take {
  const w = set(false, true);
  clear(w, 70, 140, 104, 178);
  const id = (tx: number, ty: number): number => w.objectAt(tx, ty)?.id ?? 0;
  const rows = [150, 151, 152, 163, 164];
  const engines = [86, 89].flatMap((x) => [148, 153, 158, 163, 168].map((y) => w.spawnUnit(0, U.Catapult, x, y + (x === 89 ? 2 : 0)).id));
  engines.forEach((e, i) => w.apply({ type: 'orderAttack', unitIds: [e], targetObjectId: id(71, rows[i % 5]!) }, 0));
  block(w, 0, U.Knight, 81, 149, 3, 19);
  return take(w, { az: -88, el: 9, sun: 4.6 }, preroll, rest(w), (tick) => {
    engines.forEach((e, i) => hold(w, [e], tick, 40 + (i % 5)));
  });
}
