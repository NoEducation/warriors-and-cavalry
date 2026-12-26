// Collects the parts of one tree (limbs, clumps of leaves, loose sprays, pine boughs) into a single geometry, with
// colours and light baked into the vertices.
import * as THREE from 'three';
import { hash2 } from '../sim/rng';

/** Light baked into a crown, as brightness: its underside and its top, and its heart next to its outer leaves. */
const CROWN_LIGHT = Object.freeze({ under: 0.5, top: 1.2, heart: 0.62 });
/** Brightness along a pine bough: at the trunk, between two tips, and at a tip. */
const BOUGH_LIGHT = Object.freeze({ trunk: 0.5, gap: 0.72, tip: 1.3 });

/** A lump of leaves: a rough ball, flattened by `squash`. */
export interface Clump {
  readonly at: THREE.Vector3;
  readonly radius: number;
  readonly squash: number;
}

export class TreeMeshBuilder {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colors: number[] = [];
  private readonly foliage: number[] = [];
  private readonly color = new THREE.Color();

  /** Builds a tree `height` tall whose shapes vary by `salt`; leaves face away from `heart`, the middle of the crown. */
  public constructor(
    private readonly height: number,
    private readonly heart: THREE.Vector3,
    private readonly salt: number,
  ) {}

  /** A tapered, open limb of wood from `a` to `b`; `marks` (0..1) is how dark its random patches are. */
  public limb(a: THREE.Vector3, b: THREE.Vector3, radii: readonly [number, number], sides: number, color: number, marks = 0.2): this {
    const axis = b.clone().sub(a).normalize();
    const u = new THREE.Vector3(axis.y, -axis.x, 0.01).normalize();
    const v = new THREE.Vector3().crossVectors(axis, u);
    const out = (i: number): THREE.Vector3 => {
      const turn = ((i % sides) * 2 * Math.PI) / sides;
      return u.clone().multiplyScalar(Math.cos(turn)).addScaledVector(v, Math.sin(turn)).normalize();
    };
    const put = (end: 0 | 1, i: number): void => {
      const n = out(i);
      const p = (end === 0 ? a : b).clone().addScaledVector(n, radii[end]);
      p.y = Math.max(0, p.y); // the foot of a leaning trunk stays level with the ground
      const shade = (0.75 + 0.25 * Math.min(1, p.y)) * (1 - marks * this.random(i % sides, Math.round(p.y * 50)));
      this.vertex(p, n, color, shade, 0);
    };
    for (let i = 0; i < sides; i++) {
      put(0, i), put(0, i + 1), put(1, i + 1);
      put(0, i), put(1, i + 1), put(1, i);
    }
    return this;
  }

  /** A rough ball of leaves of 20 triangles, its colours multiplied by `tone`. */
  public clump({ at, radius, squash }: Clump, color: number, tone = 1): this {
    const ball = new THREE.IcosahedronGeometry(1, 0);
    const position = ball.getAttribute('position');
    const dir = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      dir.fromBufferAttribute(position, i);
      // From the direction alone, so the triangles that share a corner stay joined.
      const bump = this.random(Math.round(dir.x * 40 + at.x * 90), Math.round(dir.y * 40) * 101 + Math.round(dir.z * 40));
      const p = this.onClump(at, radius * (0.93 + 0.14 * bump), squash, dir);
      this.leafVertex(p, dir, radius, color, tone * (0.82 + 0.36 * bump));
    }
    ball.dispose();
    return this;
  }

  /** `count` loose sprays of leaves sticking out of a clump, which hide the ball and break up its outline. */
  public sprays(clump: Clump, count: number, size: number, color: number): this {
    for (let i = 0; i < count; i++) {
      const r = (k: number): number => this.random(i * 7 + k, Math.round(clump.at.x * 90 + clump.at.y * 170));
      const y = 1 - (1.65 * (i + 0.5)) / count; // from the top down to well under the clump
      const turn = i * 2.39996 + r(0);
      const ring = Math.sqrt(1 - y * y);
      const dir = new THREE.Vector3(Math.cos(turn) * ring, y, Math.sin(turn) * ring);
      const middle = this.onClump(clump.at, clump.radius * (0.93 + 0.18 * r(1)), clump.squash, dir);
      const side = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
      const up = new THREE.Vector3().crossVectors(side, dir).negate();
      const s = size * (0.7 + 0.6 * r(2));
      const spin = r(3) * 2 * Math.PI;
      const tone = 0.65 + 0.7 * r(4);
      const lift = 0.15 + 0.65 * r(5);
      for (let k = 0; k < 3; k++) {
        const a = spin + (k * 2 * Math.PI) / 3;
        const reach = k === 0 ? 1.25 : 0.7;
        const p = middle.clone().addScaledVector(side, Math.cos(a) * s * reach).addScaledVector(up, Math.sin(a) * s * reach);
        this.leafVertex(p.addScaledVector(dir, k === 0 ? s * lift : -s * 0.2), dir, clump.radius, color, k === 0 ? tone * 1.15 : tone);
      }
    }
    return this;
  }

  /** One tier of a pine: `tips` boughs drooping from the trunk at `top` out to `radius` at height `rim`. */
  public boughs(top: number, rim: number, radius: number, tips: number, color: number): this {
    const key = Math.round(rim * 100);
    const turn = this.random(key, 1) * 2 * Math.PI;
    const point = (i: number): { p: THREE.Vector3; n: THREE.Vector3; shade: number } => {
      const at = i % (2 * tips);
      const isTip = at % 2 === 0;
      const r = radius * (isTip ? 0.86 + 0.28 * this.random(key, at + 2) : 0.6);
      const y = rim + (isTip ? -0.1 * radius * this.random(key, at + 40) : 0.2 * radius);
      const a = turn - (at * Math.PI) / tips;
      const n = new THREE.Vector3(Math.cos(a), isTip ? 0.75 : 0.5, Math.sin(a)).normalize();
      return { p: new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), n, shade: isTip ? BOUGH_LIGHT.tip : BOUGH_LIGHT.gap };
    };
    for (let i = 0; i < 2 * tips; i++) {
      const [a, b] = [point(i), point(i + 1)];
      this.vertex(new THREE.Vector3(0, top, 0), a.n.clone().add(b.n).normalize(), color, BOUGH_LIGHT.trunk, this.sway(top));
      this.vertex(a.p, a.n, color, a.shade, this.sway(a.p.y));
      this.vertex(b.p, b.n, color, b.shade, this.sway(b.p.y));
    }
    return this;
  }

  /** The finished geometry: `position`, `normal`, `color` and `foliage` (0 on wood, else how far a leaf sways). */
  public build(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setAttribute('foliage', new THREE.Float32BufferAttribute(this.foliage, 1));
    return geometry;
  }

  private onClump(at: THREE.Vector3, radius: number, squash: number, dir: THREE.Vector3): THREE.Vector3 {
    return new THREE.Vector3(at.x + dir.x * radius, at.y + dir.y * radius * squash, at.z + dir.z * radius);
  }

  /** A leaf at `p` on a clump: lit partly as the clump, partly as the whole crown, and darker below and inside. */
  private leafVertex(p: THREE.Vector3, dir: THREE.Vector3, radius: number, color: number, tone: number): void {
    const l = CROWN_LIGHT;
    const outward = p.clone().sub(this.heart);
    const depth = Math.min(1, outward.length() / (radius * 1.7));
    const normal = outward.normalize().add(dir).normalize();
    const light = (l.under + (l.top - l.under) * (0.5 + 0.5 * dir.y)) * (l.heart + (1 - l.heart) * depth);
    this.vertex(p, normal, color, light * tone, this.sway(p.y));
  }

  private vertex(p: THREE.Vector3, n: THREE.Vector3, color: number, shade: number, foliage: number): void {
    this.positions.push(p.x, p.y, p.z);
    this.normals.push(n.x, n.y, n.z);
    this.color.set(color).multiplyScalar(shade);
    this.colors.push(this.color.r, this.color.g, this.color.b);
    this.foliage.push(foliage);
  }

  /** How far a leaf at height `y` sways: most at the top, never 0, which marks wood. */
  private sway(y: number): number {
    return 0.2 + 0.8 * Math.min(1, Math.max(0, y / this.height));
  }

  private random(x: number, y: number): number {
    return hash2(this.salt, x, y);
  }
}
