import { at, miniature, PENNANT, repeat } from './castle-icons';
import { C, line, log, path, rect, SHEAF } from './icon-shapes';

function hall(roof: string, timber = false): string {
  return path('M7 43L35 25 84 39V71L35 81 7 72Z', timber ? '#b7783d' : '#ead1a8') +
    path('M7 43L35 25V81L7 72Z', '#956542') +
    path('M7 46L35 54 84 43V49L35 60 7 52Z', '#56311e') +
    repeat(4, i => rect(34 + i * 16, 51 - i * 3, 3, 30 - i * .4, '#63371d')) +
    repeat(3, i => rect(40 + i * 16, 61 - i * 3, 6, 9, C.dark)) +
    rect(13, 51, 15, 23, C.dark) + line(12, 49, 30, 55, 3, C.ring) +
    path('M1 46L20 17 70 8 91 42 36 56 20 25Z', '#632819') +
    path('M20 17L70 8 91 39 36 51Z', roof) +
    repeat(5, i => line(23 + i * 3, 22 + i * 6, 73 + i * 4, 13 + i * 6, 1.6, '#571f1766')) +
    repeat(8, i => line(23 + i * 6, 17 - i, 39 + i * 7, 49 - i * 1.5, 1, '#ffdc9377')) +
    line(20, 17, 70, 8, 3, '#ffbd75') + line(20, 17, 36, 51, 2, '#ff9854');
}

const wheel = '<circle r="13" fill="#382012" stroke="#dc9850" stroke-width="4"/>' +
  repeat(4, i => `<g transform="rotate(${i * 45})">${rect(-1, -12, 2, 24, C.ring)}</g>`) +
  '<circle r="4" fill="#99632a"/>';
const crate = path('M0 0L18 -6 33 0 16 6Z', C.ring) + path('M0 0L16 6V25L0 19Z', C.woodDark) +
  path('M16 6L33 0V19L16 25Z', C.wood) + line(16, 6, 33, 19, 3, C.ring) + line(33, 0, 16, 25, 3, C.ring);
const stone = path('M0 0L12 -7 33 -3 23 5Z', '#e7d3b8') + path('M0 0L23 5V18L0 13Z', '#b9a489') +
  path('M23 5L33 -3V10L23 18Z', '#74675b');
const chimney = rect(54, 4, 12, 22, C.stoneDark) + rect(59, 4, 8, 20, C.stoneLight) + rect(52, 4, 17, 5, C.stone);
const forge = hall('#995039') + chimney + path('M10 74L16 61 19 67 24 56 27 74Z', '#ffa128');
const axe = line(0, 0, 25, -35, 5, C.ring) + path('M10 -36Q19 -37 39 -24L32 -15 10 -30Z', C.iron);

export const VILLAGE_ICONS = {
  hovel: miniature(at(8, 14, hall('#ca912d', true), .84)),
  barracks: miniature(hall('#dc5d2e') + at(36, 2, PENNANT) + at(35, 35, PENNANT, .8)),
  siegeWorkshop: miniature(hall('#b76432', true) + rect(38, 55, 42, 18, C.dark) + at(62, 66, wheel)),
  woodcutter: miniature(at(15, 15, hall('#8b4930', true), .76) + at(4, 52, log(0) + log(6), 2.5) + at(49, 80, axe)),
  stockpile: miniature(at(30, 22, crate, 1.2) + at(8, 49, crate, 1.3) + at(49, 48, crate, 1.2)),
  quarry: miniature(at(12, 58, stone) + at(41, 47, stone, 1.5) + at(24, 38, stone) +
    line(20, 67, 55, 14, 6, C.ring) + path('M29 12Q58 6 72 43L52 23Z', C.iron)),
  ironMine: miniature(path('M3 73L17 39 39 13 61 22 86 52 93 73Z', '#706565') +
    path('M39 13L62 22 86 52 52 42Z', '#ac907d') + rect(29, 42, 34, 34, C.dark) +
    rect(21, 37, 50, 7, C.ring) + rect(24, 44, 6, 33, C.wood) + rect(62, 44, 6, 33, C.wood) + at(58, 65, stone, .8)),
  blacksmith: miniature(forge + path('M35 58H90L72 68V73L80 79H45L53 72V67Z', '#9c9999') + rect(34, 55, 55, 5, C.iron)),
  armourer: miniature(forge + path('M46 47L56 43Q64 53 73 43L84 47 79 72 64 81 50 72Z', C.iron) +
    path('M64 53L79 48 76 70 64 78Z', '#686979')),
  farm: miniature(at(19, 6, hall('#c66832'), .68) + repeat(5, i => at(4 + i * 15, 51 - i * 2, SHEAF, 2))),
  granary: miniature(hall('#b63521', true) + at(41, 41, SHEAF, 2.6)),
};
