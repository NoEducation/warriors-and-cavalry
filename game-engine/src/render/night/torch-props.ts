// Draws the torches themselves: brackets on walls, fire baskets on posts, and the flames of those that burn.
import * as THREE from 'three';
import type { Torch } from './torch-layer';
import { OUTWARD, TORCH_MOUNT_CONFIG } from './torch-mounts';
import { bracketGeometry, flameGeometry, postGeometry } from './torch-models';

/** A flame's height in tiles. */
const FLAME_HEIGHT = 0.31;
const FIRST_ROOM = 64;

export class TorchProps {
  /** Add this to the scene; three instanced meshes: `torch-brackets`, `torch-posts` and `torch-flames`. */
  public readonly object = new THREE.Group();
  private readonly wood = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  private readonly fire = new THREE.MeshBasicMaterial({ vertexColors: true });
  private brackets = this.mesh('torch-brackets', bracketGeometry(), this.wood, FIRST_ROOM);
  private posts = this.mesh('torch-posts', postGeometry(TORCH_MOUNT_CONFIG.postHeight), this.wood, FIRST_ROOM);
  private flames = this.mesh('torch-flames', flameGeometry(), this.fire, FIRST_ROOM);
  private readonly dummy = new THREE.Object3D();

  /** Places a model for each of `torches`, at the height `heightOf` gives. Call when they change. */
  public stand(torches: readonly Torch[], heightOf: (torch: Torch) => number): void {
    this.brackets = this.withRoom(this.brackets, torches.length);
    this.posts = this.withRoom(this.posts, torches.length);
    this.flames = this.withRoom(this.flames, torches.length);
    this.brackets.count = this.posts.count = 0;
    for (const torch of torches) {
      const [ox, oz] = OUTWARD[torch.side];
      this.dummy.position.set(torch.x, heightOf(torch), torch.z);
      this.dummy.rotation.set(0, Math.atan2(ox, oz), 0);
      this.dummy.scale.setScalar(1);
      this.put(torch.post ? this.posts : this.brackets);
    }
    this.brackets.instanceMatrix.needsUpdate = this.posts.instanceMatrix.needsUpdate = true;
  }

  /** Puts every flame out. Call before `flame`, every frame. */
  public douse(): void {
    this.flames.count = 0;
  }

  /** Draws a flame on its foot at (x, y, z), as big as `power`, dancing at `seconds` in the rhythm of `chance`. */
  public flame(x: number, y: number, z: number, power: number, seconds: number, chance: number): void {
    const t = seconds * 9 + chance * 60;
    const tall = FLAME_HEIGHT * power * (1 + 0.18 * Math.sin(t * 1.7));
    const wide = FLAME_HEIGHT * Math.min(1, power) * (1 + 0.1 * Math.sin(t * 1.1 + 2));
    this.dummy.position.set(x, y, z);
    this.dummy.rotation.set(0.16 * Math.sin(t * 0.6), chance * 6.3 + seconds, 0.16 * Math.sin(t * 0.8 + 1));
    this.dummy.scale.set(wide, tall, wide);
    this.put(this.flames);
  }

  /** Sends the flames of this frame to the GPU. Call after the last `flame`. */
  public finish(): void {
    this.flames.instanceMatrix.needsUpdate = true;
  }

  /** Frees the models. Call once. */
  public dispose(): void {
    for (const mesh of [this.brackets, this.posts, this.flames]) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
    this.wood.dispose();
    this.fire.dispose();
    this.object.clear();
  }

  private put(mesh: THREE.InstancedMesh): void {
    this.dummy.updateMatrix();
    mesh.setMatrixAt(mesh.count++, this.dummy.matrix);
  }

  private mesh(name: string, geometry: THREE.BufferGeometry, material: THREE.Material, room: number): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(geometry, material, room);
    mesh.name = name;
    mesh.count = 0;
    mesh.frustumCulled = false; // the torches stand all over the map
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.object.add(mesh);
    return mesh;
  }

  /** `mesh`, or a new empty one of at least twice its room when it cannot hold `count` instances. */
  private withRoom(mesh: THREE.InstancedMesh, count: number): THREE.InstancedMesh {
    const room = mesh.instanceMatrix.count;
    if (count <= room) return mesh;
    this.object.remove(mesh);
    mesh.dispose();
    return this.mesh(mesh.name, mesh.geometry, mesh.material as THREE.Material, Math.max(count, room * 2));
  }
}
