// The soundtrack: the battle music the shots are cut to, and the game's own sounds placed where the simulation makes them.
import { BEAT } from './shots';
const RATE = 48000;
export interface Cue { readonly t: number; readonly kind: string; readonly near: number }
const files: Record<string, string[]> = {
  bow: ['bow-1.wav', 'bow-2.wav', 'bow-3.wav'], arrow: ['arrow-hit-1.ogg', 'arrow-hit-2.ogg', 'arrow-hit-3.wav'],
  blade: ['spear-hit-1.wav', 'spear-hit-2.wav', 'spear-hit-3.wav'], death: ['death-1.wav', 'death-2.wav', 'death-3.wav', 'death-4.wav'],
  build: ['build-1.wav', 'build-2.wav'], wall: ['wall-1.ogg', 'wall-2.ogg'], crash: ['collapse-1.ogg', 'collapse-2.ogg'], horn: ['horn-1.ogg'],
};
/** The loudest and most frequent each sound may be. */
const LEVEL: Record<string, readonly [number, number]> = { bow: [0.5, 0.03], arrow: [0.5, 0.05], blade: [0.42, 0.09], death: [0.38, 0.16], build: [0.8, 0], wall: [0.8, 0], crash: [1.1, 0.05], horn: [0.75, 0] };
const at = (beat: number): number => 0.03 + beat * BEAT;

export async function mix(cues: readonly Cue[], length: number): Promise<{ wav: Blob; lufs: number; peak: number; placed: Record<string, number>; curve: string }> {
  const c = new OfflineAudioContext(2, Math.round(length * RATE), RATE);
  const load = async (path: string): Promise<AudioBuffer> => c.decodeAudioData(await (await fetch(`/audio/${path}`)).arrayBuffer());
  const bank: Record<string, AudioBuffer[]> = {};
  for (const [k, list] of Object.entries(files)) bank[k] = await Promise.all(list.map((f) => load(`sfx/${f}`)));
  const [music, air] = [await c.decodeAudioData(await (await fetch(new URL('battle.mp3', import.meta.url))).arrayBuffer()), await load('ambience/outdoors.mp3')];
  const play = (b: AudioBuffer, t: number, gain: number, o: { from?: number; end?: number; rate?: number; pan?: number; fade?: number } = {}): void => {
    const s = c.createBufferSource(); s.buffer = b; s.playbackRate.value = o.rate ?? 1;
    const g = c.createGain(); g.gain.setValueAtTime(gain, Math.max(0, t));
    const p = c.createStereoPanner(); p.pan.value = o.pan ?? 0;
    s.connect(g).connect(p).connect(c.destination); s.start(Math.max(0, t), o.from ?? 0);
    if (o.end !== undefined) { g.gain.setValueAtTime(gain, o.end - (o.fade ?? 0.05)); g.gain.linearRampToValueAtTime(0, o.end); s.stop(o.end + 0.01); }
  };
  play(music, 0, 1.15, { end: at(14) });
  play(music, at(14), 0.95, { from: at(14), end: at(38), fade: 0.09 });
  play(music, at(40), 1.05, { from: 66.03, end: length, fade: 0.5 });
  play(air, 0, 0.35, { end: at(14), fade: 1 }); play(air, at(37.5), 0.8, { from: 8, end: at(40), fade: 0.1 });
  const boom = (t: number, gain: number, low = 34): void => {
    const o = c.createOscillator(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(low, t + 0.35);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.006); g.gain.exponentialRampToValueAtTime(0.001, t + 1.5);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + 1.6);
    noise(t, 0.5, gain * 0.5, 900, 120, false);
  };
  let seed = 7; const rnd = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const hiss = c.createBuffer(1, RATE * 3, RATE); { const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1; }
  const noise = (t: number, len: number, gain: number, f0: number, f1: number, rise: boolean): void => {
    const s = c.createBufferSource(); s.buffer = hiss; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 1;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len);
    const g = c.createGain(); g.gain.setValueAtTime(rise ? 0.001 : gain, t); g.gain.exponentialRampToValueAtTime(rise ? gain : 0.001, t + len);
    s.connect(f).connect(g).connect(c.destination); s.start(t); s.stop(t + len);
  };
  play(bank.horn![0]!, 0.05, LEVEL.horn![0]);
  noise(at(12), 2 * BEAT, 0.16, 300, 5000, true); noise(at(39), BEAT, 0.12, 200, 3000, true);
  boom(at(14), 0.75); boom(at(20), 0.4); boom(at(40), 1.0, 30); boom(at(46), 0.6);
  const placed: Record<string, number> = {}; const last: Record<string, number> = {};
  for (const cue of [...cues].sort((a, b) => a.t - b.t)) {
    const [gain, gap] = LEVEL[cue.kind]!;
    if (cue.t - (last[cue.kind] ?? -9) < gap) continue;
    last[cue.kind] = cue.t; const n = placed[cue.kind] = (placed[cue.kind] ?? 0) + 1;
    const list = bank[cue.kind]!;
    play(list[n % list.length]!, cue.t, gain * cue.near, { rate: (cue.kind === 'crash' ? 0.7 : 0.92) + rnd() * 0.16, pan: rnd() * 1.2 - 0.6 });
    if (cue.kind === 'crash' && n === 1) boom(cue.t, 0.8);
    if (cue.kind === 'build' || cue.kind === 'wall') boom(cue.t, 0.3, 45);
  }
  const mixed = await c.startRendering();
  const ch = [mixed.getChannelData(0), mixed.getChannelData(1)];
  let lufs = await loudness(mixed);
  const gain = 10 ** ((-13.6 - lufs) / 20);
  limit(ch, gain, 10 ** (-1.6 / 20));
  lufs = await loudness(mixed);
  let peak = 0; for (const d of ch) for (const v of d) peak = Math.max(peak, Math.abs(v));
  const curve: number[] = [];
  for (let s = 0; s < length * 2; s++) { let e = 0; const a = s * RATE / 2; for (let i = a; i < a + RATE / 2 && i < ch[0]!.length; i++) e += ch[0]![i]! ** 2; curve.push(Math.round(10 * Math.log10(e / (RATE / 2) + 1e-9))); }
  return { wav: wav(ch), lufs, peak: 20 * Math.log10(peak), placed, curve: curve.join(' ') };
}

/** Raises by `gain`, holding peaks under `top` with a 5 ms look-ahead and a 120 ms release. */
function limit(ch: Float32Array[], gain: number, top: number): void {
  const n = ch[0]!.length; const look = Math.round(RATE * 0.005); const need = new Float32Array(n);
  for (let i = 0; i < n; i++) need[i] = Math.min(1, top / (Math.max(Math.abs(ch[0]![i]!), Math.abs(ch[1]![i]!)) * gain + 1e-9));
  const low = new Float32Array(n); const q: number[] = []; let head = 0;
  for (let i = 0; i < n + look; i++) {
    if (i < n) { while (q.length > head && need[q[q.length - 1]!]! >= need[i]!) q.pop(); q.push(i); }
    const j = i - look; if (j >= 0) { while (q[head]! < j) head++; low[j] = need[q[head]!]!; }
  }
  const up = 1 - Math.exp(-1 / (RATE * 0.12)); const down = 1 - Math.exp(-1 / (RATE * 0.001)); let g = 1;
  for (let i = 0; i < n; i++) { const w = low[i]!; g += (w - g) * (w < g ? down : up); for (const d of ch) d[i] = Math.max(-top, Math.min(top, d[i]! * gain * g)); }
}

/** Integrated loudness by ITU-R BS.1770, gated. */
async function loudness(b: AudioBuffer): Promise<number> {
  const c = new OfflineAudioContext(2, b.length, RATE); const s = c.createBufferSource(); s.buffer = b;
  s.connect(new IIRFilterNode(c, { feedforward: [1.53512485958697, -2.69169618940638, 1.19839281085285], feedback: [1, -1.69065929318241, 0.73248077421585] }))
    .connect(new IIRFilterNode(c, { feedforward: [1, -2, 1], feedback: [1, -1.99004745483398, 0.99007225036621] })).connect(c.destination);
  s.start(); const k = await c.startRendering(); const [l, r] = [k.getChannelData(0), k.getChannelData(1)];
  const blocks: number[] = []; for (let i = 0; i + RATE * 0.4 <= k.length; i += RATE * 0.1) { let e = 0; for (let j = i; j < i + RATE * 0.4; j++) e += l[j]! ** 2 + r[j]! ** 2; blocks.push(e / (RATE * 0.4)); }
  const db = (e: number): number => -0.691 + 10 * Math.log10(e); const mean = (x: number[]): number => x.reduce((a, v) => a + v, 0) / x.length;
  const loud = blocks.filter((e) => db(e) > -70); const gate = db(mean(loud)) - 10;
  return db(mean(loud.filter((e) => db(e) > gate)));
}
function wav(ch: Float32Array[]): Blob {
  const n = ch[0]!.length; const v = new DataView(new ArrayBuffer(44 + n * 4)); const tag = (o: number, s: string): void => { for (let i = 0; i < 4; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  tag(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); tag(8, 'WAVE'); tag(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
  v.setUint32(24, RATE, true); v.setUint32(28, RATE * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); tag(36, 'data'); v.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) v.setInt16(44 + i * 4 + c * 2, Math.round(ch[c]![i]! * 32767), true);
  return new Blob([v.buffer]);
}
