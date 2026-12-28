// Architectural miniatures. The drawing grid is 96 square, scaled to the shared icon view box.
import { C, line, path, rect } from './icon-shapes';

export function at(x: number, y: number, art: string, scale = 1): string {
  return `<g transform="translate(${x} ${y}) scale(${scale})">${art}</g>`;
}

export function repeat(count: number, draw: (i: number) => string): string {
  return Array.from({ length: count }, (_, i) => draw(i)).join('');
}

export function miniature(art: string): string {
  const grass = repeat(9, i => at(9 + i * 9, 77 + (i * 3 % 5),
    path('M-4 0l-2 -6 5 3 2 -6 2 6 5 -2 -3 6Z', i % 2 ? '#82903a' : '#59672e')));
  return at(0, 0, '<ellipse cx="48" cy="76" rx="45" ry="9" fill="#19140c"/>' +
    path('M3 75L45 62 91 73 78 81 39 86Z', '#454525') + grass + art, 1 / 6);
}

export const PENNANT = line(0, 0, 0, 22, 1.8, C.ring) +
  path('M1 1Q7 -1 12 2T24 3L19 7 23 12Q18 14 12 11T1 11Z', '#ad1717') +
  path('M1 1Q7 -1 12 2L8 9 1 11Z', '#eb3924') + path('M5 3l2 3 -2 3 -2 -3Z', '#ffd267');

const blocks = ['#d0b998', '#e3ceb0', '#b9a181', '#f4dfbb', '#c4ae92'];
// Alternating courses of dressed limestone.
function masonry(width: number, rows: number): string {
  return rect(0, 0, width, rows * 6, '#91755d') + repeat(rows, row =>
    repeat(Math.ceil(width / 11) + (row % 2), col => {
      const start = col * 11 - (row % 2) * 5;
      const x = Math.max(start, 0);
      const w = Math.min(width, start + 11) - x;
      return w <= 0 ? '' : rect(x, row * 6, w - .6, 5.3, blocks[(row * 3 + col * 2) % 5]);
    }));
}

function battlement(width: number, rows: number): string {
  const h = rows * 6;
  return at(0, 0, `<g transform="skewY(11)">${masonry(16, rows)}
    ${rect(0, 0, 16, h, '#32181988')}</g>
    <g transform="translate(16 3) skewY(-11)">${masonry(width, rows)}
    ${rect(0, 0, width, 5, '#533a2d')}${rect(-2, -3, width + 4, 6, '#ecd5ae')}
    ${repeat(width / 10 + 1, i => at(i * 10 - 2, -10,
      rect(0, 0, 6, 9, '#e2c9a7') + rect(0, 0, 6, 2, '#fff0cf') + path('M0 0l-3 1v7l3 2Z', '#90745c')))}
    </g>` + path('M-2 -6L14 0V6L-2 0Z', '#967658') + rect(-2, -13, 6, 9, '#b49973'));
}

const arch = path('M0 0V-17Q10 -38 20 -17V0Z', '#7d5d40') +
  path('M3 0V-16Q10 -32 17 -16V0Z', '#21160f') +
  repeat(4, i => rect(5 + i * 3, -17, 1, 13, '#956136')) + rect(4, -10, 13, 2, C.wood);
const turret = battlement(20, 7) + rect(22, 10, 4, 11, C.dark) + rect(6, 14, 3, 10, C.dark);
const spire = path('M-5 -9L15 -34 39 -12 16 -5Z', '#822916') +
  path('M15 -34L39 -12 16 -5Z', '#de612d') + line(15, -33, 39, -12, 2, '#ffb556');
/** A plain block of courses, and a tall slate spire with a gilded tip for a tower 17 wide. */
const masonryBlock = (width: number, rows: number): string => masonry(width, rows) + rect(6, 9, 5, 14, C.dark);
const slate = path('M-2 0L10 -40 22 0Z', '#3b4f6d') + path('M10 -40L22 0H11Z', '#6d88ad') + line(10, -46, 10, -38, 2, C.gold);
const curtain = at(6, 48, battlement(60, 5));
const banner = path('M0 0h12v22l-6 6 -6 -6Z', '#9c1515') + path('M6 4l4 7 -4 7 -4 -7Z', C.gold);

/** A round tower: courses that sag with the curve, shaded to one side, under a wider crown of merlons. */
const bow = (y: number, half: number, height: number, fill: string): string =>
  path(`M${48 - half} ${y}Q48 ${y + 9} ${48 + half} ${y}V${y + height}Q48 ${y + height + 9} ${48 - half} ${y + height}Z`, fill);
const drum = repeat(8, i => bow(33 + i * 5.6, 20 + (i > 5 ? (i - 5) * 2 : 0), 5.2, blocks[(i * 3) % 5])) +
  path('M57 38Q64 37 68 33V67L72 78Q66 82 57 83Z', '#32181944') + rect(36, 50, 3, 10, C.dark) + rect(58, 45, 3, 10, C.dark) +
  bow(24, 25, 9, '#ecd5ae') + '<ellipse cx="48" cy="24" rx="25" ry="5" fill="#533a2d"/>' +
  repeat(5, i => at(23 + i * 10.5, 14 + [0, 3, 4, 3, 0][i], rect(0, 0, 8, 11, '#e2c9a7') + rect(0, 0, 8, 2.4, '#fff0cf')));

export const CASTLE_ICONS = {
  keep: miniature(at(44, 5, PENNANT) + at(26, 34, turret, 1.2) + curtain +
    at(5, 47, turret + spire, .75) + at(63, 41, turret + spire, .75) + at(36, 76, arch)),
  gothicKeep: miniature(at(20, 44, masonryBlock(17, 6)) + at(20, 44, slate, .85) + at(61, 44, masonryBlock(17, 6)) + at(61, 44, slate, .85) +
    path('M35 78V38L48 14 61 38V78Z', '#d0b998') + path('M31 40L48 8 65 40 61 41 48 17 35 41Z', '#4b6283') + line(48, 1, 48, 10, 1.6, C.gold) +
    `<circle cx="48" cy="39" r="7.5" fill="#f4dfbb"/><circle cx="48" cy="39" r="5.8" fill="#3563b4"/><circle cx="48" cy="39" r="2.6" fill="#d8a93a"/>` +
    path('M40 79V63Q41 55 48 50Q55 55 56 63V79Z', '#7d5d40') + path('M43 79V64Q44 58 48 54Q52 58 53 64V79Z', '#21160f')),
  tower: miniature(at(45, 4, PENNANT) + at(23, 24, turret, 1.3) + at(46, 80, arch, .67)),
  roundTower: miniature(at(46, 2, PENNANT) + drum + at(39, 81, arch, .8)),
  wall: miniature(curtain + at(42, 48, banner)),
  thinWall: miniature(path('M8 62L14 58 90 46 90 50 14 63Z', '#ecd5ae') + at(14, 60, `<g transform="skewY(-9)">${masonry(76, 3)}</g>`) + path('M8 62L14 63V80L8 76Z', '#7d6249')),
  lowWall: miniature(at(6, 62, `<g transform="skewY(11)">${masonry(16, 2)}${rect(0, 0, 16, 12, '#32181988')}</g>
    <g transform="translate(16 3) skewY(-11)">${masonry(60, 2)}${rect(-2, -5, 64, 7, '#ecd5ae')}</g>`) + path('M4 58L64 45 84 44 22 60Z', '#967658')),
  greatWall: miniature(at(6, 34, battlement(60, 7)) + path('M4 72L22 82 86 68 82 62 22 74 8 66Z', '#a08a6c') + at(24, 32, banner, .9) + at(58, 24, banner, .9)),
  gate: miniature(curtain + at(4, 45, turret + spire, .8) + at(61, 38, turret + spire, .8) +
    at(35, 77, arch, 1.25) + at(42, 25, banner, .7)),
  greatGate: miniature(at(18, 6, PENNANT) + at(70, 2, PENNANT) + at(8, 44, battlement(58, 6)) + at(2, 34, turret + spire, .95) +
    at(61, 27, turret + spire, .95) + at(27, 79, arch, 1.9) + at(41, 14, banner, .9)),
  stairs: miniature(at(49, 31, turret) + repeat(8, i => at(50 - i * 6, 32 + i * 6,
    path('M0 0l18 -6 10 4 -19 6Z', '#ffe6bc') + path('M0 0l9 4v7l-9 -4Z', '#8e7257') +
    path('M9 4l19 -6v6l-19 6Z', '#c6ad90')))),
};
