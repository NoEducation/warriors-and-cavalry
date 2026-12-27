import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { TREE_FADE_CONFIG, TreeFade } from '../src/render/tree-fade';
import { ObjectKind } from '../src/sim/object-kind';
import { combatWorld } from './combat-world';

/** A soldier in the middle of a wood that covers a whole 32 by 32 map. */
const FEET = new THREE.Vector3(16.5, 0, 16.5);

/** The fade of that wood. */
function wood(): TreeFade {
  const world = combatWorld(32);
  for (let ty = 0; ty < 32; ty++) for (let tx = 0; tx < 32; tx++) world.spawn(ObjectKind.Tree, tx, ty);
  return new TreeFade(world);
}

/** A camera 40 away from FEET towards +z, `degrees` above the ground. */
function eyeAt(degrees: number): THREE.Vector3 {
  const pitch = (degrees * Math.PI) / 180;
  return FEET.clone().add(new THREE.Vector3(0, 40 * Math.sin(pitch), 40 * Math.cos(pitch)));
}

/** Shows a soldier at FEET for long enough to finish the fade. */
function show(fade: TreeFade, eye: THREE.Vector3): void {
  fade.begin();
  fade.reveal(FEET, eye);
  fade.ease(TREE_FADE_CONFIG.fadeSeconds);
}

describe('TreeFade', () => {
  it('thins the trees over and in front of a soldier, and no others', () => {
    const fade = wood();
    show(fade, eyeAt(55));
    for (const [tx, ty] of [[16, 16], [15, 16], [17, 17], [16, 18]]) expect(fade.at(tx, ty), `${tx},${ty}`).toBe(1);
    for (const [tx, ty] of [[16, 14], [13, 16], [19, 17], [16, 24]]) expect(fade.at(tx, ty), `${tx},${ty}`).toBe(0);
  });

  it('thins more trees the flatter the camera looks', () => {
    const thinned = (degrees: number): number => {
      const fade = wood();
      show(fade, eyeAt(degrees));
      let count = 0;
      for (let ty = 0; ty < 32; ty++) for (let tx = 0; tx < 32; tx++) if (fade.at(tx, ty) > 0) count++;
      return count;
    };
    expect(thinned(25)).toBeGreaterThan(thinned(55));
    expect(thinned(55)).toBeGreaterThan(thinned(80));
  });

  it('fades over several frames, and back once the soldier has gone', () => {
    const fade = wood();
    fade.begin();
    fade.reveal(FEET, eyeAt(55));
    fade.ease(TREE_FADE_CONFIG.fadeSeconds / 2);
    expect(fade.at(16, 17)).toBeCloseTo(0.5, 1);
    fade.ease(TREE_FADE_CONFIG.fadeSeconds);
    expect(fade.at(16, 17)).toBe(1);
    fade.begin();
    fade.ease(TREE_FADE_CONFIG.fadeSeconds / 2);
    expect(fade.at(16, 17)).toBeCloseTo(0.5, 1);
    fade.ease(TREE_FADE_CONFIG.fadeSeconds);
    expect(fade.at(16, 17)).toBe(0);
  });

  it('clears the ground between the trees too, so their shadows lift there', () => {
    const world = combatWorld(32);
    world.spawn(ObjectKind.Tree, 16, 17);
    const fade = new TreeFade(world);
    show(fade, eyeAt(55));
    expect(fade.at(16, 16)).toBe(1);
  });

  it('uploads nothing while nobody is among trees', () => {
    const fade = new TreeFade(combatWorld(32));
    const { version } = fade.texture;
    show(fade, eyeAt(55));
    expect(fade.texture.version).toBe(version);
  });

  it('copes with a soldier at the edge of the map and a camera straight above', () => {
    const fade = wood();
    fade.begin();
    fade.reveal(new THREE.Vector3(0.2, 0, 0.2), new THREE.Vector3(0.2, 40, 0.2));
    fade.ease(1);
    expect(fade.at(0, 0)).toBe(1);
  });
});
