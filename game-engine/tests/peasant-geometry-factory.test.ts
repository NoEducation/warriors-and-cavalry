import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { PeasantGeometryFactory } from '../src/render/peasant-geometry-factory';
import { PEASANT_JOINTS, PeasantPart } from '../src/render/peasant-parts';

const factory = new PeasantGeometryFactory();

function boxOf(part: PeasantPart): THREE.Box3 {
  const geometry = factory.create(part);
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!.clone();
  geometry.dispose();
  return box;
}

describe('PeasantGeometryFactory', () => {
  it('builds every part non-indexed, with a normal and a colour per vertex, under 900 triangles', () => {
    for (const part of Object.values(PeasantPart)) {
      const geometry = factory.create(part);
      const count = geometry.getAttribute('position').count;
      expect(geometry.index, `part ${part}`).toBeNull();
      expect(count / 3, `part ${part}`).toBeLessThan(900);
      expect(geometry.getAttribute('normal').count).toBe(count);
      expect(geometry.getAttribute('color').count).toBe(count);
      geometry.dispose();
    }
  });

  it('rounds the body and headgear without collapsed faces', () => {
    for (const part of [PeasantPart.Leg, PeasantPart.Shin, PeasantPart.Arm, PeasantPart.Forearm, PeasantPart.Torso, PeasantPart.Head,
      PeasantPart.ArcherHood, PeasantPart.Helmet, PeasantPart.KnightHelm, PeasantPart.Plate, PeasantPart.HeaterShield, PeasantPart.Sword,
      PeasantPart.Mane, PeasantPart.Mantle, PeasantPart.WarAxe, PeasantPart.Axe, PeasantPart.Pick, PeasantPart.Hoe,
      PeasantPart.LogBundle, PeasantPart.StoneBundle, PeasantPart.OreBundle, PeasantPart.SackBundle, PeasantPart.SwordBundle, PeasantPart.ArmourBundle]) {
      const geometry = factory.create(part);
      const normals = geometry.getAttribute('normal');
      const normal = new THREE.Vector3();
      const facets = new Set<number>();
      for (let i = 0; i < normals.count; i += 3) {
        normal.fromBufferAttribute(normals, i);
        expect(normal.length(), String(part)).toBeCloseTo(1);
        facets.add(Math.round(Math.atan2(normal.x, normal.z) * 10));
      }
      expect(facets.size, String(part)).toBeGreaterThanOrEqual(6);
      geometry.dispose();
    }
  });

  it('hangs legs and arms down from their joints at the origin', () => {
    const leg = boxOf(PeasantPart.Leg);
    const j = PEASANT_JOINTS;
    // Each half reaches a little past its joints, so a bent knee or elbow shows no gap.
    expect(leg.max.y).toBeCloseTo(0.02, 1);
    expect(leg.min.y).toBeLessThan(j.knee);
    const shin = boxOf(PeasantPart.Shin);
    expect(shin.max.y).toBeGreaterThan(0);
    expect(j.hip + j.knee + shin.min.y).toBeCloseTo(0); // feet on the ground
    expect(boxOf(PeasantPart.Arm).min.y).toBeLessThan(j.elbow);
    const forearm = boxOf(PeasantPart.Forearm);
    expect(forearm.max.y).toBeGreaterThan(0);
    expect(j.elbow + forearm.min.y).toBeLessThan(j.hand + 0.02);
  });

  it('builds the torso up from the waist to the neck and keeps the figure under 0.9 tall', () => {
    const torso = boxOf(PeasantPart.Torso);
    expect(torso.min.y).toBeGreaterThan(PEASANT_JOINTS.knee); // the skirt ends above the knees
    expect(torso.min.y).toBeLessThanOrEqual(0);
    expect(PEASANT_JOINTS.waist + torso.max.y).toBeCloseTo(PEASANT_JOINTS.neck, 1);
    const head = boxOf(PeasantPart.Head);
    expect(head.min.y).toBeGreaterThan(-0.05); // the neck is set into the collar
    for (const headwear of [PeasantPart.Hat, PeasantPart.Hood]) {
      expect(PEASANT_JOINTS.neck + boxOf(headwear).max.y).toBeLessThan(0.9);
    }
    expect(PEASANT_JOINTS.neck + head.max.y).toBeGreaterThan(0.72);
  });

  it('paints the tunic and the headwear white, so the instance colour shows through', () => {
    for (const part of [PeasantPart.Torso, PeasantPart.Hat, PeasantPart.Hood]) {
      const geometry = factory.create(part);
      const colors = geometry.getAttribute('color');
      let white = 0;
      for (let i = 0; i < colors.count; i++) if (colors.getX(i) === 1 && colors.getY(i) === 1 && colors.getZ(i) === 1) white++;
      expect(white / colors.count, `part ${part}`).toBeGreaterThan(0.5);
      geometry.dispose();
    }
  });

  it('puts load bundles on the back and tools forward of the hand', () => {
    for (const part of [PeasantPart.LogBundle, PeasantPart.StoneBundle, PeasantPart.SackBundle, PeasantPart.OreBundle, PeasantPart.SwordBundle, PeasantPart.ArmourBundle]) {
      expect(boxOf(part).max.z, `part ${part}`).toBeLessThan(0.05);
    }
    for (const part of [PeasantPart.Axe, PeasantPart.Pick, PeasantPart.Hoe]) {
      const box = boxOf(part);
      expect(box.max.z, `part ${part}`).toBeGreaterThan(0.25);
      expect(box.min.y, `part ${part}`).toBeLessThan(PEASANT_JOINTS.hand + 0.05);
    }
  });
});
