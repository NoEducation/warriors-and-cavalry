// Joins the filmed shots and the soundtrack into one MP4: node mux.mjs <out-folder> <film.mp4> <shot> <shot> …
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const [dir, target, ...shots] = process.argv.slice(2);
const FPS = 60;
const u8 = (...v) => Buffer.from(v);
const u16 = (v) => { const b = Buffer.alloc(2); b.writeUInt16BE(v); return b; };
const u32 = (...v) => { const b = Buffer.alloc(4 * v.length); v.forEach((x, i) => b.writeUInt32BE(x >>> 0, i * 4)); return b; };
const box = (type, ...parts) => { const body = Buffer.concat(parts); return Buffer.concat([u32(body.length + 8), Buffer.from(type, 'latin1'), body]); };
const full = (type, flags, ...parts) => box(type, u32(flags), ...parts);

// Video: every shot is encoded alone, so all must share one description (SPS and PPS).
const video = { data: [], sizes: [], keys: [] };
let avcC = null;
for (const name of shots) {
  const { sizes, keys, description } = JSON.parse(readFileSync(join(dir, `${name}.json`), 'utf8'));
  if (avcC && avcC !== description) throw new Error(`${name} was encoded with other settings`);
  avcC = description;
  keys.forEach((k) => video.keys.push(video.sizes.length + k + 1));
  video.sizes.push(...sizes); video.data.push(readFileSync(join(dir, `${name}.h264`)));
}

// Audio: the AAC frames and their description, out of the M4A.
const m4a = readFileSync(join(dir, 'sound.m4a'));
function find(path, from = 0, to = m4a.length) {
  for (let p = from; p + 8 <= to;) {
    let size = m4a.readUInt32BE(p); let head = 8;
    if (size === 1) { size = Number(m4a.readBigUInt64BE(p + 8)); head = 16; } else if (size === 0) size = to - p;
    if (m4a.toString('latin1', p + 4, p + 8) === path[0]) return path.length === 1 ? { at: p + head, end: p + size } : find(path.slice(1), p + head, p + size);
    p += size;
  }
  throw new Error(`no ${path.join('/')} in sound.m4a`);
}
const table = ['moov', 'trak', 'mdia', 'minf', 'stbl'];
const n = (b, i) => m4a.readUInt32BE(b.at + 4 + i * 4);
const stsz = find([...table, 'stsz']); const stsc = find([...table, 'stsc']); const stco = find([...table, 'stco']); const stsd = find([...table, 'stsd']);
const audio = { data: [], sizes: Array.from({ length: n(stsz, 1) }, (_, i) => n(stsz, 0) || n(stsz, 2 + i)) };
for (let c = 0, s = 0, r = 0; c < n(stco, 0); c++) {
  while (r + 1 < n(stsc, 0) && n(stsc, 1 + (r + 1) * 3) <= c + 1) r++;
  let p = n(stco, 1 + c);
  for (let k = 0; k < n(stsc, 2 + r * 3) && s < audio.sizes.length; k++, s++) { audio.data.push(m4a.subarray(p, p + audio.sizes[s])); p += audio.sizes[s]; }
}

const length = video.sizes.length / FPS;
const matrix = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);
const ms = Math.round(length * 1000);
/** Samples go into chunks of about half a second, picture and sound in turn. */
const plan = (sizes, per) => { const out = []; for (let i = 0; i < sizes.length; i += per) out.push([i, Math.min(per, sizes.length - i)]); return out; };
const [vPlan, aPlan] = [plan(video.sizes, 30), plan(audio.sizes, 24)];
const track = (id, isVideo, t, offsets, chunks, entry, scale, delta) => {
  const count = t.sizes.length;
  const last = chunks.at(-1); const per = chunks[0][1];
  const runs = [[1, per, 1]]; if (last[1] !== per) runs.push([chunks.length, last[1], 1]);
  const stbl = box('stbl', full('stsd', 0, u32(1), entry), full('stts', 0, u32(1, count, delta)),
    ...(isVideo ? [full('stss', 0, u32(t.keys.length, ...t.keys))] : []),
    full('stsc', 0, u32(runs.length, ...runs.flat())), full('stsz', 0, u32(0, count, ...t.sizes)), full('stco', 0, u32(offsets.length, ...offsets)));
  return box('trak', full('tkhd', 3, u32(0, 0, id, 0, ms, 0, 0), u16(0), u16(isVideo ? 0 : 1), u16(isVideo ? 0 : 0x100), u16(0), matrix, u32(isVideo ? 1920 << 16 : 0, isVideo ? 1080 << 16 : 0)),
    box('mdia', full('mdhd', 0, u32(0, 0, scale, count * delta), u16(0x55c4), u16(0)), full('hdlr', 0, u32(0), Buffer.from(isVideo ? 'vide' : 'soun'), u32(0, 0, 0), u8(0)),
      box('minf', isVideo ? full('vmhd', 1, u32(0, 0)) : full('smhd', 0, u32(0)), box('dinf', full('dref', 0, u32(1), full('url ', 1))), stbl)));
};
const avc1 = box('avc1', u32(0), u16(0), u16(1), u32(0, 0, 0, 0), u16(1920), u16(1080), u32(0x480000, 0x480000, 0), u16(1), Buffer.alloc(32), u16(24), u16(0xffff),
  box('avcC', Buffer.from(avcC, 'base64')), box('colr', Buffer.from('nclx'), u16(1), u16(1), u16(1), u8(0)));
const mp4a = m4a.subarray(stsd.at + 8, stsd.end);
const moov = (vo, ao) => box('moov', full('mvhd', 0, u32(0, 0, 1000, ms, 0x10000), u16(0x100), u16(0), u32(0, 0), matrix, Buffer.alloc(24), u32(3)),
  track(1, true, video, vo, vPlan, avc1, FPS * 1000, 1000), track(2, false, audio, ao, aPlan, mp4a, 48000, 1024));
const ftyp = box('ftyp', Buffer.from('isom'), u32(512), Buffer.from('isomiso2avc1mp41'));
const [vAll, aAll] = [Buffer.concat(video.data), Buffer.concat(audio.data)];
const base = ftyp.length + moov(vPlan.map(() => 0), aPlan.map(() => 0)).length + 8;
const body = []; const vo = []; const ao = []; let [p, vp, ap] = [base, 0, 0];
const sum = (sizes, [i, k]) => sizes.slice(i, i + k).reduce((a, b) => a + b, 0);
for (let i = 0; i < Math.max(vPlan.length, aPlan.length); i++) {
  if (vPlan[i]) { const s = sum(video.sizes, vPlan[i]); vo.push(p); body.push(vAll.subarray(vp, vp + s)); vp += s; p += s; }
  if (aPlan[i]) { const s = sum(audio.sizes, aPlan[i]); ao.push(p); body.push(aAll.subarray(ap, ap + s)); ap += s; p += s; }
}
writeFileSync(target, Buffer.concat([ftyp, moov(vo, ao), box('mdat', ...body)]));
console.log(`${target}: ${length.toFixed(2)} s, ${video.sizes.length} frames, sound ${(audio.sizes.length * 1024 / 48000).toFixed(2)} s, ${((p) / 1e6).toFixed(1)} MB`);
