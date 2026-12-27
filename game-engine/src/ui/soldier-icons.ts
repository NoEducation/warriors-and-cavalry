// Busts in heraldic colours on the same grid as the resource reliefs.
import { C, line, path, rect } from './icon-shapes';
import { disc, relief } from './goods-icons';

const face = path('M13 14H33L31 26 24 32 16 28Z', '#b56837') +
  path('M15 14H24V22L27 23 24 25 24 30 18 27Z', '#f2b575') +
  rect(17, 18, 5, 2, C.dark) + rect(26, 18, 4, 2, C.dark) +
  path('M15 23L23 27 32 23 29 31 23 35 17 31Z', '#5b301f');
const helm = path('M9 19Q10 4 23 4T37 19L32 29 30 17 15 17 14 29Z', '#69758a') +
  path('M11 16Q13 5 23 5L22 16Z', '#dce4e7') +
  path('M16 13Q17 8 21 7L20 13Z', '#fff9e6') + rect(6, 14, 34, 3, '#bac6d0') +
  rect(21, 4, 4, 18, C.gold) + disc(23, 15, 2, '#fff0a7');

function cloak(light: string, dark: string): string {
  return path('M2 45L5 33 17 26H30L42 33 46 45Z', dark) +
    path('M2 45L5 33 17 26 24 36 13 32 9 44Z M30 27L42 33 31 32 24 37Z', light) +
    line(11, 33, 30, 45, 4, C.woodDark) + disc(18, 37, 3, C.gold) + disc(18, 37, 1, C.parchment);
}

const guard = cloak('#577fbe', '#243b6b') + face + helm;
const shield = disc(12, 35, 12, '#ffc964') + disc(12, 35, 10, '#97241a') +
  path('M12 25V45Q3 45 2 35Q3 25 12 25', '#d0442c') + disc(12, 35, 5, '#713622') +
  disc(12, 35, 3.5, '#cdd5e0') + disc(11, 34, 1.5, '#fff8d5');

function wheel(x: number): string {
  return disc(x, 38, 9, C.ring) + disc(x, 38, 7, C.dark) +
    [0, 60, 120].map(a => `<g transform="rotate(${a} ${x} 38)">` + line(x, 31, x, 45, 2, C.wood) + '</g>').join('') +
    disc(x, 38, 3, C.iron);
}

const cart = rect(3, 32, 42, 6, C.wood) + rect(3, 32, 42, 2, C.ring) + wheel(12) + wheel(36);

export const PORTRAITS = {
  peasant: relief(cloak('#dea755', '#764122') + face +
    path('M7 15L13 5 29 3 39 15Z', '#ce8d30') + rect(10, 11, 26, 4, '#8a3c18') +
    path('M0 15L24 13 47 15 43 18H4Z', '#ffdb82')),
  // The player: a bearded lord in a red cloak with an ermine collar, crowned.
  lord: relief(cloak('#d0442c', '#6e1717') +
    path('M9 14L12 32 17 36 31 36 36 32 39 14Z', '#6e4629') + face +
    path('M14 24L24 28 34 24 31 35 24 41 17 35Z', '#6e4629') + path('M19 29H29L27 31H21Z', '#b56837') +
    path('M4 40L13 32 24 42 35 32 44 40 40 45 24 48 8 45Z', C.parchment) +
    [[12, 38], [18, 43], [30, 43], [36, 38]].map(([x, y]) => rect(x, y, 2, 3, C.dark)).join('') +
    path('M8 15L6 1 15 8 24 -2 33 8 42 1 40 15Z', '#d9952c') + path('M8 15L6 1 15 8 24 -2V15Z', '#ffdb87') +
    rect(8, 12, 32, 4, C.gold) + disc(24, 11, 2.5, '#d0442c') + disc(14, 13, 1.5, '#577fbe') + disc(34, 13, 1.5, '#577fbe')),
  soldier: relief(guard),
  spearman: relief(guard + shield + line(42, 45, 42, 8, 3, C.ring) +
    path('M42 0L47 12 42 15 37 12Z', '#f5f0d9') + path('M42 0L47 12 42 15Z', '#8494ae')),
  archer: relief(cloak('#8fbb57', '#31532e') +
    path('M7 29L10 11 22 2 30 5 37 16 35 29 26 34Z', '#728d3c') +
    path('M10 28L14 15 24 9 33 17 35 29 26 34Z', '#21351c') + face +
    path('M10 18L15 10 24 6 34 15 23 13Z', '#adbf55') +
    '<path d="M37 3Q54 24 37 46" fill="none" stroke="#f8c46d" stroke-width="3"/>' +
    line(37, 3, 37, 46, 1, C.parchment)),
  knight: relief(cloak('#ccd6db', '#596779') +
    path('M24 13Q14 -4 5 12Q8 -4 26 2L30 12Z', '#ef402c') +
    path('M10 13L23 7 37 13 34 30 24 36 13 30Z', '#8291a3') +
    path('M10 13L23 7 24 36 13 30Z', '#e4e6df') +
    path('M11 16L24 19 36 16V21L24 24 11 21Z', '#141619') +
    line(24, 9, 24, 35, 3, C.gold) + [16, 20, 28, 32].map(x => rect(x, 25, 2, 5, C.ore)).join('') +
    path('M6 32L18 36 24 46H14Z M42 32L30 36 24 46H34Z', '#b52b22')),
  crossbowman: relief(cloak('#c08a4a', '#5a3517') + face + helm + line(24, 47, 24, 22, 4, C.wood) + line(24, 36, 24, 20, 1.5, C.parchment) +
    '<path d="M5 34Q24 14 43 34" fill="none" stroke="#dce4e7" stroke-width="3.5"/>' +
    line(5, 34, 24, 39, 1, C.parchment) + line(43, 34, 24, 39, 1, C.parchment) + path('M24 13L28 21H20Z', '#f5f0d9')),
  mountedKnight: relief(path('M12 46L16 27 9 31 3 28 4 22 14 11 16 5 20 9Q32 11 36 24L41 46Z', '#6e4629') +
    path('M20 9Q32 11 36 24L41 46H34Q33 22 18 13Z', '#2e1c10') + path('M12 46L16 27 24 32 27 46Z', '#b52b22') +
    disc(14, 17, 1.5, C.dark) + line(5, 25, 20, 23, 1.5, C.gold) + line(12, 14, 17, 28, 1.5, C.gold) +
    path('M29 4L36 1 43 4 42 15 36 18 30 15Z', '#c8d0d6') + path('M30 7H42V9H30Z', '#141619') +
    path('M36 1Q40 -4 46 2 41 1 40 4Z', '#ef402c') + path('M27 20L36 17 46 21 46 40 36 34Z', '#8291a3')),
  lightCavalry: relief(path('M12 46L16 27 9 31 3 28 4 22 14 11 16 5 20 9Q32 11 36 24L41 46Z', '#a8703c') +
    path('M20 9Q32 11 36 24L41 46H34Q33 22 18 13Z', '#4a2a14') + path('M14 11L18 12 12 28 6 29Z', '#c98d55') +
    disc(14, 17, 1.5, C.dark) + line(5, 25, 20, 23, 1.5, C.woodDark) + line(12, 14, 17, 28, 1.5, C.woodDark) +
    path('M27 22L36 16 46 22V46L36 38Z', '#577fbe') + path('M31 8H42V15L36 19 31 15Z', '#f2b575') +
    path('M27 9Q36 -2 46 9Z', '#dce4e7') + line(24, 46, 24, 8, 2.5, C.ring) + path('M24 0L28 9 24 12 20 9Z', '#f5f0d9')),
  catapult: relief(line(9, 33, 24, 13, 6, C.wood) + line(38, 34, 24, 13, 5, C.ring) +
    line(5, 7, 37, 32, 6, C.wood) + line(6, 5, 38, 30, 2, C.ring) +
    disc(9, 8, 7, C.stoneLight) + path('M0 5L18 13 14 17 3 12Z', C.woodDark) + disc(24, 20, 4, C.iron) + cart),
  ram: relief(rect(7, 13, 5, 20, C.wood) + rect(31, 13, 5, 20, C.wood) +
    path('M1 18L8 6H35L43 18Z', '#b74b26') + rect(1, 16, 42, 3, C.ring) +
    [10, 18, 26, 34].map(x => line(x, 7, x + 3, 16, 2, '#ed9864')).join('') +
    rect(2, 22, 43, 8, C.ring) + rect(39, 20, 9, 12, C.iron) + cart),
};
