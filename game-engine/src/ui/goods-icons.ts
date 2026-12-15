// Small reliefs on a 48-unit grid. High contrast facets stay visible in a cost line.
import { C, line, path, rect } from './icon-shapes';

export function relief(art: string): string {
  return `<g transform="scale(.33333)">${art}</g>`;
}

export function disc(x: number, y: number, r: number, fill: string): string {
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
}

function timber(x: number, y: number): string {
  return `<g transform="translate(${x} ${y}) rotate(-24)">` +
    rect(0, -7, 26, 14, '#6d341b') + rect(0, -6, 26, 6, '#ba6a2f') +
    path('M0 -6H26V-4L7 -3Z', '#f7be69') + line(3, 2, 18, 3, 1, C.wood) +
    disc(26, 0, 7.5, C.dark) + disc(26, 0, 6.5, '#ffd591') +
    disc(26, 0, 4, '#af5e29') + disc(26, 0, 2, C.ring) + '</g>';
}

const wheat = [0, 7, 14].map(y => `<g transform="translate(0 ${y})">` +
  path('M22 18Q12 17 12 7Q22 9 22 18', '#ffdb68') +
  path('M24 18Q34 17 34 7Q24 9 24 18', '#e99824') +
  line(26, 14, 33, 8, 1.5, '#fff1aa') + '</g>').join('');

function ingot(x: number, y: number): string {
  return `<g transform="translate(${x} ${y})">` +
    path('M0 10L4 2 22 0 29 4 31 12 9 16Z', '#51586a') +
    path('M4 2L22 0 29 4 10 7Z', '#d2deea') +
    path('M4 2L10 7 9 16 0 10Z', '#959eae') +
    line(10, 7, 29, 4, 2, '#fff5db') + path('M14 8l5 -1 -4 6 -4 1Z', '#7c8391') + '</g>';
}

export const GOODS = {
  wood: relief(timber(2, 27) + timber(14, 36) + timber(6, 19)),
  stone: relief(path('M2 14L21 4 45 12 45 33 26 44 2 35Z', '#8e8073') +
    path('M2 14L21 4 45 12 26 23Z', '#fff1d2') + path('M2 14L26 23V44L2 35Z', '#c5b39a') +
    path('M2 14L26 23 45 12 41 17 27 26 24 25 4 18Z', '#e7d4be') +
    path('M8 16L15 12 20 13 24 9 21 15 16 14Z M12 30L21 34 21 37 15 36Z', '#a89a87') +
    line(29, 30, 40, 23, 2, '#b6a48e')),
  food: relief(line(23, 10, 23, 46, 4, '#cb892a') + path('M23 1Q14 12 23 14Q32 12 23 1', '#fff1a1') +
    '<g transform="rotate(-24 23 40)">' + wheat + '</g><g transform="rotate(24 23 40)">' + wheat + '</g>' +
    wheat + rect(14, 32, 18, 6, '#a22c1b') + rect(14, 32, 18, 2, '#ff9261')),
  iron: relief(ingot(1, 21) + ingot(15, 27) + ingot(8, 10)),
  sword: relief(path('M12 30L36 4 46 2 43 12 18 36Z', '#92a4bc') +
    path('M12 30L36 4 46 2 15 33Z', '#fff3d4') + line(5, 43, 16, 32, 5, '#b45d27') +
    path('M4 23L11 24 25 37 25 44 19 39 8 29Z', C.gold) +
    line(7, 24, 24, 40, 2, '#ffdf83') + disc(15, 32, 3, '#9d1c19') + disc(5, 43, 4, C.gold)),
  armour: relief(path('M4 7L15 3Q24 16 33 3L44 7 39 24 41 40 24 46 7 40 9 24Z', '#687387') +
    path('M9 10L15 7 24 14V39L12 34 14 26Z', '#dbe2e4') +
    path('M24 14L34 7 39 10 34 26 36 34 24 39Z', '#98a6bb') +
    path('M12 14L23 18 22 24 14 22Z', '#fff6db') + line(24, 12, 24, 40, 2, '#ffdf86') +
    path('M8 30L24 34 40 30V35L24 40 8 35Z', C.woodDark) + rect(20, 33, 8, 6, C.gold)),
};
