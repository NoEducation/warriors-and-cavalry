// RTS camera: orbits a focus point on the ground; keys pan and rotate, the wheel zooms, mouse drags rotate and tilt.
import * as THREE from 'three';
import { MAPGEN_CONFIG } from '../sim/map-generator';
import { CAMERA_CONFIG, clamp, clampDt, clampPitch, orbitOffset, panDelta, zoomDistance } from './camera-math';

/** Anything that can tell whether a key (by `KeyboardEvent.code`) is held. */
export interface HeldKeys {
  isDown(code: string): boolean;
}

/** A point on the ground: x and z, in world units. */
export interface GroundPoint {
  readonly x: number;
  readonly z: number;
}

const DEG = Math.PI / 180;

export class CameraRig {
  public readonly camera: THREE.PerspectiveCamera;
  private readonly focus: THREE.Vector3;
  private yaw = 0;
  private pitch: number = CAMERA_CONFIG.pitchDeg * DEG;
  private distance: number = CAMERA_CONFIG.startDistance;

  /** Starts looking at the centre of a map of the given size; panning stays within it. */
  public constructor(
    private readonly mapWidth: number,
    private readonly mapHeight: number,
  ) {
    this.camera = new THREE.PerspectiveCamera(CAMERA_CONFIG.fovDeg, 1, 1, 1000);
    this.focus = new THREE.Vector3(mapWidth / 2, 0, mapHeight / 2);
    this.place();
  }

  /**
   * Moves the focus to (x, z), clamped to the map, keeping the angle; with `distance`, also zooms to it (within the
   * zoom limits). Call when a new map is shown.
   */
  public focusOn(x: number, z: number, distance?: number): void {
    this.focus.x = clamp(x, 0, this.mapWidth);
    this.focus.z = clamp(z, 0, this.mapHeight);
    if (distance !== undefined) this.distance = clamp(distance, CAMERA_CONFIG.minDistance, CAMERA_CONFIG.maxDistance);
    this.place();
  }

  /** The camera's turn about the vertical, in radians (0: looking north, toward -z; Q makes it larger). */
  public get heading(): number {
    return this.yaw;
  }

  /** The point on the ground the camera orbits and looks at: x and z, in world units. */
  public get focusPoint(): GroundPoint {
    return { x: this.focus.x, z: this.focus.z };
  }

  /** How far the camera is from its focus, in world units. */
  public get viewDistance(): number {
    return this.distance;
  }

  /** Pans (WASD/arrows) and rotates (Q/E) from the held keys. Call once per frame. */
  public update(dtSeconds: number, keys: HeldKeys): void {
    const dt = clampDt(dtSeconds);
    const held = (a: string, b: string): number => (keys.isDown(a) || keys.isDown(b) ? 1 : 0);

    const forward = held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown');
    const right = held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft');
    const speed = this.distance * CAMERA_CONFIG.panSpeedPerDistance;
    const { dx, dz } = panDelta(forward, right, this.yaw, speed, dt);
    this.focus.x = clamp(this.focus.x + dx, 0, this.mapWidth);
    this.focus.z = clamp(this.focus.z + dz, 0, this.mapHeight);

    // Q turns the view counter-clockwise seen from above (increasing yaw), E clockwise.
    const turn = (keys.isDown('KeyQ') ? 1 : 0) - (keys.isDown('KeyE') ? 1 : 0);
    this.yaw += turn * CAMERA_CONFIG.rotateSpeedDeg * DEG * dt;

    this.place();
  }

  /**
   * Turns the camera around the focus by `yawDeltaRad` (positive turns the view counter-clockwise seen from above, like Q).
   * Takes effect immediately; call from mouse-drag input. Non-finite deltas are ignored.
   */
  public rotateBy(yawDeltaRad: number): void {
    if (!Number.isFinite(yawDeltaRad)) return;
    this.yaw += yawDeltaRad;
    this.place();
  }

  /**
   * Tilts the camera by `pitchDeltaRad` (positive towards top-down), clamped to the pitch limits.
   * Takes effect immediately; call from mouse-drag input. Non-finite deltas are ignored.
   */
  public tiltBy(pitchDeltaRad: number): void {
    if (!Number.isFinite(pitchDeltaRad)) return;
    this.pitch = clampPitch(this.pitch + pitchDeltaRad);
    this.place();
  }

  /** Zooms out for a positive wheel delta and in for a negative one. Call from the wheel handler. */
  public zoom(wheelDeltaY: number): void {
    this.distance = zoomDistance(this.distance, wheelDeltaY);
    this.place();
  }

  /**
   * Eases the focus height towards the ground at the focus, given by `groundHeight(x, z)` (never below sea level), so
   * the camera rises over mountains instead of sinking into them. Call once per frame, after `update`.
   */
  public followGround(groundHeight: (x: number, z: number) => number, dtSeconds: number): void {
    const target = Math.max(MAPGEN_CONFIG.seaLevel, groundHeight(this.focus.x, this.focus.z));
    const blend = 1 - Math.exp(-CAMERA_CONFIG.groundFollowRate * clampDt(dtSeconds));
    this.focus.y += (target - this.focus.y) * blend;
    this.place();
  }

  /**
   * Shows the focus `share` of the picture's width right of its middle, e.g. beside a menu on the left. Call before
   * `setAspect`.
   */
  public shiftFocus(share: number): void {
    this.camera.setViewOffset(1, 1, -share, 0, 1, 1);
  }

  /** Sets the camera's width/height ratio. Call whenever the render size changes. */
  public setAspect(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  private place(): void {
    const o = orbitOffset(this.yaw, this.pitch, this.distance);
    this.camera.position.set(this.focus.x + o.x, this.focus.y + o.y, this.focus.z + o.z);
    this.camera.lookAt(this.focus);
  }
}
