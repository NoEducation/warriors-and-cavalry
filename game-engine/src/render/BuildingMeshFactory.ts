// Low-poly meshes for each buildable object kind, each built by its own shape class.
import type * as THREE from 'three';
import { type Facing, facesNorthSouth } from '../sim/Facing';
import { OBJECT_KINDS, ObjectKind } from '../sim/ObjectKind';
import { BarracksShape } from './buildings/BarracksShape';
import type { BuildingShape } from './buildings/BuildingShape';
import { GateShape } from './buildings/GateShape';
import { GranaryShape } from './buildings/GranaryShape';
import { HovelShape } from './buildings/HovelShape';
import { IronMineShape } from './buildings/IronMineShape';
import { KeepShape } from './buildings/KeepShape';
import { QuarryShape } from './buildings/QuarryShape';
import { StairsShape } from './buildings/StairsShape';
import { StockpileShape } from './buildings/StockpileShape';
import { TowerShape } from './buildings/TowerShape';
import type { WallJoins } from './buildings/castleParts';
import { WallShape } from './buildings/WallShape';
import { WheatFarmShape } from './buildings/WheatFarmShape';
import { WoodcutterHutShape } from './buildings/WoodcutterHutShape';

export type { GatePassage } from './buildings/GateShape';
export type { StairsFacing } from './buildings/StairsShape';
export type { WallJoins } from './buildings/castleParts';

/** Turn about the footprint's centre that takes a model facing south (+z) to one facing the given side. */
const TURN: Record<Facing, number> = { south: 0, east: Math.PI / 2, north: Math.PI, west: -Math.PI / 2 };

export class BuildingMeshFactory {
  /** Gates, stairs and walls are built apart from `shapes`: their shapes also take a direction or joins. */
  private readonly gate = new GateShape();
  private readonly stairs = new StairsShape();
  private readonly wall = new WallShape();
  private readonly shapes = new Map<ObjectKind, BuildingShape>([
    [ObjectKind.Keep, new KeepShape()],
    [ObjectKind.Hovel, new HovelShape()],
    [ObjectKind.WoodcutterHut, new WoodcutterHutShape()],
    [ObjectKind.Stockpile, new StockpileShape()],
    [ObjectKind.Granary, new GranaryShape()],
    [ObjectKind.Quarry, new QuarryShape()],
    [ObjectKind.WheatFarm, new WheatFarmShape()],
    [ObjectKind.Tower, new TowerShape()],
    [ObjectKind.Barracks, new BarracksShape()],
    [ObjectKind.IronMine, new IronMineShape()],
  ]);

  /**
   * Creates a new single mesh (one draw call) for a building of `kind`. Local origin is the footprint's
   * lowest-coordinate corner, y = 0 is the floor. The caller owns the result and disposes it (`disposeObject`).
   * `facing` turns a Gate (north or south: a north–south passage; east–west when left out), Stairs (the side they
   * climb toward; north when left out) and a Tower (the side its door faces; south when left out); it is ignored for
   * other kinds. `joins` reaches a Wall or Gate past its tile to meet a Tower; `parapets` are the sides a Wall has
   * battlements on (all round when left out). Throws for kinds that are not buildings (trees).
   */
  public create(kind: ObjectKind, facing?: Facing, joins: WallJoins = {}, parapets?: readonly Facing[]): THREE.Mesh {
    if (kind === ObjectKind.Gate) {
      return this.gate.build(facing !== undefined && facesNorthSouth(facing) ? 'northSouth' : 'eastWest', joins);
    }
    if (kind === ObjectKind.Stairs) return this.stairs.build(facing);
    if (kind === ObjectKind.Wall) return this.wall.build(joins, parapets);
    const shape = this.shapes.get(kind);
    if (!shape) throw new Error(`${OBJECT_KINDS[kind]?.name ?? kind} is not a building`);
    const mesh = shape.build();
    if (kind === ObjectKind.Tower && facing !== undefined && facing !== 'south') {
      const { width, height } = OBJECT_KINDS[kind];
      mesh.geometry.translate(-width / 2, 0, -height / 2).rotateY(TURN[facing]).translate(width / 2, 0, height / 2);
    }
    return mesh;
  }
}
