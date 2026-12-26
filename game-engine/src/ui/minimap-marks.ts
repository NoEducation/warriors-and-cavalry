import { OBJECT_KINDS, ObjectKind } from '../sim/object-kind';
import type { PlayerSight } from '../sim/player-sight';
import type { World } from '../sim/world';
import { markColor, MINIMAP_MARKS as ink } from './minimap-colors';
import type { MinimapCamera } from './minimap';

/** Draw the home boundary, the buildings `sight` knows of and the units it sees. One pixel is expressed in world tiles at the current zoom. */
export function drawMarks(ctx: CanvasRenderingContext2D, world: World, sight: PlayerSight, pixel: number): void {
  const own = world.homeAreas.find(area => area.slot === world.homeSlot);
  if (own) {
    ctx.save();
    ctx.strokeStyle = ink.homeArea;
    ctx.lineWidth = pixel;
    ctx.setLineDash([3 * pixel, 2 * pixel]);
    ctx.beginPath();
    ctx.arc(own.cx + .5, own.cy + .5, own.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.strokeStyle = ink.ink;
  ctx.lineWidth = pixel * .7;
  const war = world.isWar;
  for (const object of sight.buildings()) {
    const info = OBJECT_KINDS[object.kind];
    if (!info.buildable) continue;
    const x = object.tx + info.width / 2;
    const y = object.ty + info.height / 2;
    ctx.fillStyle = markColor(object.owner, war, ink.building);
    if (object.kind === ObjectKind.Keep) {
      drawKeep(ctx, x, y, pixel);
    } else {
      const w = Math.max(info.width, 2.4 * pixel);
      const h = Math.max(info.height, 2.4 * pixel);
      ctx.fillRect(x - w / 2, y - h / 2, w, h);
      ctx.strokeRect(x - w / 2, y - h / 2, w, h);
    }
  }
  for (const unit of world.units()) {
    if (!sight.seesFigure(unit.owner, unit.tx, unit.ty)) continue;
    ctx.fillStyle = markColor(unit.owner, war, ink.soldier);
    ctx.beginPath();
    ctx.arc(unit.tx + .5, unit.ty + .5, 1.8 * pixel, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawKeep(ctx: CanvasRenderingContext2D, x: number, y: number, pixel: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(pixel, pixel);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.rect(-4, -2, 8, 5);
  ctx.rect(-4, -4, 2, 2);
  ctx.rect(-1, -4, 2, 2);
  ctx.rect(2, -4, 2, 2);
  ctx.stroke();
  ctx.fill();
  ctx.fillStyle = ink.ink;
  ctx.fillRect(-1, 0, 2, 3);
  ctx.restore();
}

/** A fine parchment frame with a dark keyline and a pointer on its forward edge. */
export function drawView(ctx: CanvasRenderingContext2D, camera: MinimapCamera, pixel: number, windowSize: number): void {
  ctx.save();
  ctx.translate(camera.x, camera.z);
  ctx.rotate(-camera.heading);
  const half = camera.span / 2;
  const top = -camera.span * .35;
  ctx.beginPath();
  ctx.rect(-half, top, camera.span, -2 * top);
  // At high zoom the frame can be entirely off the chart. Mark the focus instead.
  const tip = camera.span >= windowSize ? -3 * pixel : top;
  ctx.moveTo(-3 * pixel, tip);
  ctx.lineTo(0, tip - 4 * pixel);
  ctx.lineTo(3 * pixel, tip);
  if (camera.span >= windowSize) {
    ctx.moveTo(4 * pixel, 0);
    ctx.arc(0, 0, 4 * pixel, 0, Math.PI * 2);
  }
  ctx.strokeStyle = ink.ink;
  ctx.lineWidth = 2 * pixel;
  ctx.stroke();
  ctx.strokeStyle = ctx.fillStyle = ink.view;
  ctx.lineWidth = pixel;
  ctx.stroke();
  ctx.fillRect(-pixel, tip - 2 * pixel, 2 * pixel, 2 * pixel);
  ctx.restore();
}
