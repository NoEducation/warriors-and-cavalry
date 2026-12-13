import * as THREE from 'three';

/** A cross-section from bottom to top. Colour applies up to the next ring. */
type Ring = readonly [height: number, width: number, depth: number, color: number, forward?: number];
export interface FigureProfile {
  readonly rings: readonly Ring[];
  readonly sides: number;
  readonly offset?: number;
  readonly sideways?: boolean;
}

/** Join elliptical sections without internal caps. Each band can change material at the joint. */
export function profileGeometry({ rings, sides, offset = 0, sideways }: FigureProfile): THREE.BufferGeometry {
  const vertices: number[] = [];
  const colors: number[] = [];
  const tint = new THREE.Color();
  const point = (row: number, i: number): void => {
    const [y, w, d, , z = 0] = rings[row];
    const angle = (i + 0.5) * 2 * Math.PI / sides;
    vertices.push(offset + w * Math.sin(angle) / 2, y, z + d * Math.cos(angle) / 2);
    colors.push(tint.r, tint.g, tint.b);
  };
  const last = rings.length - 1;
  for (let row = 0; row < last; row++) {
    tint.set(rings[row][3]);
    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides;
      point(row, i);
      point(row, next);
      point(row + 1, i);
      point(row + 1, i);
      point(row, next);
      point(row + 1, next);
    }
  }
  for (let i = 1; i < sides - 1; i++) {
    tint.set(rings[0][3]);
    point(0, 0);
    point(0, i + 1);
    point(0, i);
    tint.set(rings[last][3]);
    point(last, 0);
    point(last, i);
    point(last, i + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  if (sideways) geometry.rotateZ(-Math.PI / 2).translate(0, -0.164, 0.02);
  return geometry;
}
