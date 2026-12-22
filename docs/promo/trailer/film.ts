// Shoots the trailer's shots frame by frame; see README.md.
import * as THREE from 'three';
import * as C from './castle';
import * as L from './look';
import { expose } from './post';
import { BEAT, SHOTS, type Shot, type Take } from './shots';
import * as SIM from './stage';
import { type Cue, mix } from './sound';
import { titles } from './titles';

export const FPS = 60;
export const at = (beat: number): number => Math.round((0.03 + beat * 60 / 105) * FPS);
const startOf = (s: Shot): number => (s.from === 0 ? 0 : at(s.from));

/** Moves `take` on by one film frame starting at `t`, and exposes it over half the frame (a 180 degree shutter). */
export function frame(take: Take, t: number, length: number, samples: number, seed: number, flash = 0): void {
  take.frame?.(t);
  const rate = take.speed?.(t, t / length) ?? 1;
  const slice = 1 / FPS / 2 / samples;
  expose(samples, (i) => {
    const now = t + i * slice;
    take.stage.aim(take.cam(now, now / length));
    if (i > 0) take.stage.step(slice * rate);
    take.stage.show();
    take.look.update(now);
    return { scene: take.stage.view.scene, camera: take.stage.camera };
  }, { gain: take.gain ?? 1, seed, flash });
  take.stage.step((1 / FPS - slice * (samples - 1)) * rate);
}

/** The finished picture: the graded frame with its words. */
const page = Object.assign(document.createElement('canvas'), { width: SIM.W, height: SIM.H });
const pen = page.getContext('2d')!;
function compose(name: string, t: number): HTMLCanvasElement {
  pen.drawImage(SIM.canvas, 0, 0); titles(pen, name, t, BEAT); return page;
}
const flash = (name: string, t: number): number => (name === 'title' ? 0.7 * Math.exp(-t * 11) : name === 'volley' ? 0.22 * Math.exp(-t * 14) : 0);

/** A contact sheet of the named shots, `n` stills each. */
export async function contact(name: string, names: readonly string[], n = 4, w = 640): Promise<unknown> {
  const shots = SHOTS.filter((s) => names.length === 0 || names.includes(s.name));
  const sheet = new SIM.Sheet(n, shots.length, w);
  const info: unknown[] = [];
  C.log.length = 0;
  for (const s of shots) {
    const take = s.make();
    const frames = at(s.to) - startOf(s);
    const marks = Array.from({ length: n }, (_, i) => Math.round(i * (frames - 1) / (n - 1)));
    const t0 = window.realNow();
    for (let f = 0; f < frames; f++) {
      if (marks.includes(f)) { frame(take, f / FPS, frames / FPS, 4, f, flash(s.name, f / FPS)); sheet.add(`${s.name} ${(f / FPS).toFixed(2)} tick ${take.stage.world.tickCount}`, compose(s.name, f / FPS)); }
      else { take.frame?.(f / FPS); take.stage.aim(take.cam(f / FPS, f / frames)); take.stage.step((take.speed?.(f / FPS, f / frames) ?? 1) / FPS); }
    }
    info.push([s.name, frames, take.stage.world.tickCount, Math.round(window.realNow() - t0)]);
    take.stage.view.dispose();
  }
  await sheet.save(name);
  return [info, C.log.slice(0, 20)];
}
/** Films shot `name` and saves it as H.264: `<name>.h264` (length-prefixed units) and `<name>.json`. */
export async function render(name: string, samples = 4): Promise<unknown> {
  const s = SHOTS.find((x) => x.name === name)!;
  const take = s.make(); const frames = at(s.to) - startOf(s); const parts: Uint8Array[] = []; const sizes: number[] = []; const keys: number[] = [];
  let description = ''; let failed: unknown = null;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => {
      const d = new Uint8Array(chunk.byteLength); chunk.copyTo(d); if (chunk.type === 'key') keys.push(sizes.length); parts.push(d); sizes.push(d.length);
      const raw = meta?.decoderConfig?.description; if (raw && !description) description = btoa(String.fromCharCode(...new Uint8Array(raw as ArrayBuffer)));
    },
    error: (e) => { failed = e; },
  });
  encoder.configure({ codec: 'avc1.64002A', width: SIM.W, height: SIM.H, framerate: FPS, bitrate: 13e6, latencyMode: 'quality', avc: { format: 'avc' } });
  const t0 = window.realNow();
  for (let f = 0; f < frames; f++) {
    frame(take, f / FPS, frames / FPS, samples, f, flash(name, f / FPS));
    const picture = new VideoFrame(compose(name, f / FPS), { timestamp: Math.round(f * 1e6 / FPS), duration: Math.round(1e6 / FPS) });
    encoder.encode(picture, { keyFrame: f % 60 === 0 }); picture.close();
    while (encoder.encodeQueueSize > 4) await new Promise((r) => setTimeout(r, 2));
    if (failed) throw failed;
  }
  await encoder.flush(); encoder.close(); take.stage.view.dispose();
  const put = (file: string, body: BodyInit): Promise<Response> => fetch(`/__save?f=${file}`, { method: 'POST', body });
  await put(`${name}.h264`, new Blob(parts as BlobPart[])); await put(`${name}.json`, JSON.stringify({ frames, sizes, keys, description }));
  return [name, frames, sizes.length, Math.round((window.realNow() - t0) / 1000)];
}

/** Runs every shot without drawing it to hear what happens in it, then mixes the soundtrack into `sound.wav`. */
export async function score(): Promise<unknown> {
  const cues: Cue[] = [];
  for (const s of SHOTS) {
    const take = s.make(); const { world, camera } = take.stage; const base = startOf(s) / FPS; let t = 0;
    const near = (x: number, z: number): number => Math.min(1, 9 / Math.max(6, Math.hypot(x - camera.position.x, z - camera.position.z)));
    const add = (kind: string, n: number, late = 0): void => { cues.push({ t: base + t + late, kind, near: n }); };
    let alive = new Map([...world.units()].map((u) => [u.id, u]));
    world.onChange((c) => {
      if (c.type === 'added' && s.name === 'build' && c.object.kind !== 1) { if (!cues.some((q) => Math.abs(q.t - base - t) < 0.1)) add(c.object.kind === 9 ? 'wall' : 'build', 1); }
      if (c.type === 'removed' && s.name === 'breach') add('crash', 1);
    });
    take.stage.after = () => {
      for (const u of world.units()) if (u.lastStrikeTick === world.tickCount) add(u.kind === 2 ? 'bow' : u.kind === 4 ? 'build' : 'blade', near(u.tx, u.ty), u.kind === 2 ? 0.2 / (take.speed?.(t, 0.5) ?? 1) : 0.12);
      const now = new Map([...world.units()].map((u) => [u.id, u]));
      for (const [id, u] of alive) if (!now.has(id)) { add('death', near(u.tx, u.ty)); if (s.name === 'fall' || s.name === 'volley') add('arrow', near(u.tx, u.ty)); }
      alive = now;
    };
    const frames = at(s.to) - startOf(s);
    for (let f = 0; f < frames; f++) { t = f / FPS; take.frame?.(t); take.stage.aim(take.cam(t, f / frames)); take.stage.step((take.speed?.(t, f / frames) ?? 1) / FPS); }
    take.stage.view.dispose();
  }
  // The volley is loosed on the cut, so its bows are placed by hand.
  for (let i = 0; i < 6; i++) cues.push({ t: at(14) / FPS - 0.02 + i * 0.034, kind: 'bow', near: 1 });
  const length = at(SHOTS.at(-1)!.to) / FPS;
  const { wav, ...facts } = await mix(cues, length);
  await fetch('/__save?f=sound.wav', { method: 'POST', body: wav });
  return { length, cues: cues.length, crashes: cues.filter((c) => c.kind === 'crash').map((c) => c.t.toFixed(2)), ...facts };
}
Object.assign(window, { THREE, SIM, C, L, SHOTS, contact, frame, at, render, score });
