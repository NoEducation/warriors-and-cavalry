// Low-poly meshes for each buildable object kind, each built by its own shape class.
import * as THREE from 'three';
import { type Facing, facesNorthSouth } from '../sim/facing';
import type { KeepStage } from '../sim/keep-stage';
import { OBJECT_KINDS, ObjectKind } from '../sim/object-kind';
import { hasWallWalk, WALK_WALLS } from '../sim/wall-kind';
import { RoundTowerShape } from './buildings/round-tower-shape';
import { SiegeWorkshopShape } from './buildings/siege-workshop-shape';
import { BarracksShape } from './buildings/barracks-shape';
import { buildingMaterial } from './buildings/building-material';
import type { ImprovableShape } from './buildings/building-shape';
import { GateShape } from './buildings/gate-shape';
import { GreatGateShape } from './buildings/great-gate-shape';
import { HovelShape } from './buildings/hovel-shape';
import { ArmourerShape } from './buildings/armourer-shape';
import { BlacksmithShape } from './buildings/blacksmith-shape';
import { IronMineShape } from './buildings/iron-mine-shape';
import { KeepShape } from './buildings/keep-shape';
import { QuarryShape } from './buildings/quarry-shape';
import { StairsShape } from './buildings/stairs-shape';
import { TowerShape } from './buildings/tower-shape';
import type { WallJoins } from './buildings/castle-parts';
import { ThinWallShape } from './buildings/thin-wall-shape';
import { WallShape } from './buildings/wall-shape';
import type { PieceFit } from './piece-fit';
import { WheatFarmShape } from './buildings/wheat-farm-shape';
import { WoodcutterHutShape } from './buildings/woodcutter-hut-shape';
import { isTower } from '../sim/tower-kind';

export type { GatePassage } from './buildings/gate-shape';
export type { StairsFacing } from './buildings/stairs-shape';
export type { WallJoins } from './buildings/castle-parts';

/** Turn about the footprint's centre that takes a model facing south (+z) to one facing the given side. */
const TURN: Record<Facing, number> = { south: 0, east: Math.PI / 2, north: Math.PI, west: -Math.PI / 2 };

export class BuildingMeshFactory {
  /**
   * The geometry of every variant made so far, copied for each new mesh: shaping hundreds of stones takes milliseconds,
   * and walls are built and remade by the hundred. Never drawn itself, so it holds no GPU memory.
   */
  private readonly made = new Map<string, THREE.BufferGeometry>();
  /** Gates, stairs and walls are built apart from `shapes`: their shapes also take a direction or joins. */
  private readonly gate = new GateShape();
  private readonly greatGate = new GreatGateShape();
  private readonly stairs = new StairsShape();
  private readonly walls = new Map(WALK_WALLS.map((kind) => [kind, new WallShape(kind)] as const));
  private readonly thinWall = new ThinWallShape();
  private readonly shapes = new Map<ObjectKind, ImprovableShape>([
    [ObjectKind.Hovel, new HovelShape()],
    [ObjectKind.WoodcutterHut, new WoodcutterHutShape()],
    [ObjectKind.Quarry, new QuarryShape()],
    [ObjectKind.WheatFarm, new WheatFarmShape()],
    [ObjectKind.Tower, new TowerShape()],
    [ObjectKind.RoundTower, new RoundTowerShape()],
    [ObjectKind.SiegeWorkshop, new SiegeWorkshopShape()],
    [ObjectKind.Barracks, new BarracksShape()],
    [ObjectKind.IronMine, new IronMineShape()],
    [ObjectKind.Blacksmith, new BlacksmithShape()],
    [ObjectKind.Armourer, new ArmourerShape()],
  ]);

  /**
   * Creates a new single mesh (one draw call) for a building of `kind`. Local origin is the footprint's
   * lowest-coordinate corner, y = 0 is the floor. The caller owns the result and disposes it (`disposeObject`).
   * `facing` turns a gate of either size (north or south: a north–south passage; east–west when left out), Stairs (the side they
   * climb toward; north when left out) and a tower of either kind (the side its door faces; south when left out); it is ignored for
   * other kinds. `joins` reaches a Wall or gate past its tile to meet a Tower; `parapets` are the sides a Wall has
   * battlements on (all round when left out); `stage` is how far a Keep has been built up. `level` counts
   * the improvements research has given the building (see `ImprovableShape.build`), and `fit` shapes walls and Stairs to their neighbours (see `pieceFit`). Throws for kinds that are not buildings (trees).
   */
  public create(kind: ObjectKind, facing?: Facing, joins: WallJoins = {}, parapets?: readonly Facing[], stage: KeepStage = 0, level = 0, fit: PieceFit = {}): THREE.Mesh {
    // Only walls have parapets: a caller that leaves them out for another kind means the same model.
    const variant = JSON.stringify([kind, facing, joins, hasWallWalk(kind) ? parapets : null, stage, level, fit]);
    const known = this.made.get(variant);
    if (known) return new THREE.Mesh(known.clone(), buildingMaterial());
    const mesh = this.shape(kind, facing, joins, parapets, stage, level, fit);
    this.made.set(variant, mesh.geometry.clone());
    return mesh;
  }

  /** Shapes a variant for the first time (see `create`). */
  private shape(kind: ObjectKind, facing: Facing | undefined, joins: WallJoins, parapets: readonly Facing[] | undefined, stage: KeepStage, level: number, fit: PieceFit): THREE.Mesh {
    if (kind === ObjectKind.Keep) return new KeepShape().build(stage, level);
    const passage = facing !== undefined && facesNorthSouth(facing) ? 'northSouth' : 'eastWest';
    if (kind === ObjectKind.Gate) return this.gate.build(passage, joins, level);
    if (kind === ObjectKind.GreatGate) return this.greatGate.build(passage, joins);
    if (kind === ObjectKind.Stairs) return this.stairs.build(facing, fit.rise);
    if (kind === ObjectKind.ThinWall) return this.thinWall.build(fit.arms);
    if (hasWallWalk(kind)) return this.walls.get(kind)!.build(joins, parapets, level, fit.steps);
    const shape = this.shapes.get(kind);
    if (!shape) throw new Error(`object kind ${kind} is not a building`);
    const mesh = shape.build(level);
    if (isTower(kind) && facing !== undefined && facing !== 'south') {
      const { width, height } = OBJECT_KINDS[kind];
      mesh.geometry.translate(-width / 2, 0, -height / 2).rotateY(TURN[facing]).translate(width / 2, 0, height / 2);
    }
    return mesh;
  }
}
