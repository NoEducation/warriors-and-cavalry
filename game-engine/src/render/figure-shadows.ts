// The shadow each person and animal casts: a soft dark streak on the ground from its feet away from the low sun.
import * as THREE from 'three';
import { SCENE_LOOK_CONFIG } from './scene-look';

/** Shadow tuning, in shares of the caster's height. */
export const FIGURE_SHADOW_CONFIG = Object.freeze({
  length: 1.15,
  width: 0.46,
  /** How far the streak starts on the sunny side of the feet. */
  back: 0.2,
  /** Height above the ground, in world units, against z-fighting. */
  lift: 0.015,
  opacity: 0.5,
  color: 0x0c0a06,
  segments: 18,
});

/** A streak along +x for a caster one unit tall at the origin: darkest at the feet, fading to nothing at its rim. */
function streakGeometry(): THREE.BufferGeometry {
  const c = FIGURE_SHADOW_CONFIG;
  const positions = [0, 0, 0];
  const colors = [1, 1, 1, 1];
  const index: number[] = [];
  const middle = (c.length - c.back) / 2;
  for (let i = 0; i < c.segments; i++) {
    const angle = (i * 2 * Math.PI) / c.segments;
    positions.push(middle + (Math.cos(angle) * (c.length + c.back)) / 2, 0, (Math.sin(angle) * c.width) / 2);
    colors.push(1, 1, 1, 0);
    index.push(0, 1 + ((i + 1) % c.segments), 1 + i);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  geometry.setIndex(index);
  return geometry;
}

export class FigureShadows {
  private readonly geometry = streakGeometry();
  private readonly material = new THREE.MeshBasicMaterial({
    color: FIGURE_SHADOW_CONFIG.color, vertexColors: true, transparent: true, opacity: FIGURE_SHADOW_CONFIG.opacity,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  private readonly turn = new THREE.Quaternion().setFromAxisAngle(
    new THREE.Vector3(0, 1, 0), Math.atan2(SCENE_LOOK_CONFIG.sunDirection.z, -SCENE_LOOK_CONFIG.sunDirection.x));
  private readonly at = new THREE.Vector3();
  private readonly size = new THREE.Vector3();
  private readonly matrix = new THREE.Matrix4();
  private mesh: THREE.InstancedMesh;

  /** Draws into `group`, in a mesh named `figure-shadows`, with room for `capacity` shadows at first. */
  public constructor(private readonly group: THREE.Group, capacity: number) {
    this.mesh = this.create(capacity);
  }

  /** Starts a frame with no shadows and room for `figures` of them. */
  public begin(figures: number): void {
    const room = this.mesh.instanceMatrix.count;
    if (figures > room) {
      this.mesh.removeFromParent();
      this.mesh.dispose();
      this.mesh = this.create(Math.max(figures, 2 * room));
    }
    this.mesh.count = 0;
  }

  /** Adds the shadow of a figure `height` tall whose feet stand at `feet`. Call between begin and end. */
  public push(feet: THREE.Vector3, height: number): void {
    this.at.copy(feet).y += FIGURE_SHADOW_CONFIG.lift;
    this.mesh.setMatrixAt(this.mesh.count++, this.matrix.compose(this.at, this.turn, this.size.setScalar(height)));
  }

  /** Ends a frame: shows the shadows pushed since `begin`. */
  public end(): void {
    this.mesh.visible = this.mesh.count > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  /** Removes the mesh and frees everything. Call once. */
  public dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.dispose();
    this.geometry.dispose();
    this.material.dispose();
  }

  private create(capacity: number): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(this.geometry, this.material, capacity);
    mesh.name = 'figure-shadows';
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // Figures move every frame, so bounds computed once would go stale.
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.visible = false;
    this.group.add(mesh);
    return mesh;
  }
}
