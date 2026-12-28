// The HUD, banners and warnings in English.
import type { ProductionStatus } from '../../sim/production';
import type { WorkerWaitReason } from '../../sim/worker-forecast';
import { plural } from '../plural';

export const hud = {
  kingdom: {
    "moods": [
      "Devastated",
      "Fearful",
      "Unhappy",
      "Content",
      "Happy",
      "Thriving"
    ],
    "mood": "Happiness",
    "hunger": "No food · −1% / 5s",
    "wait": "Recovery in",
    "heal": "Recovery · +1% / 4s",
    "danger": "Keep entrance unsafe",
    "deaths": "Workers killed",
    "full": "Full happiness in about",
    "next": "Next worker",
    "skip": "Skip",
    "win": "The Kingdom Endures",
    "loss": "The Fall of the Kingdom",
    "restart": "Restart",
    "menu": "Main menu",
    "view": "View kingdom",
    "results": "Results",
    "stats": [
      "Waves survived",
      "Enemy losses",
      "Casualties",
      "Resources collected"
    ]
  },
  objective: 'Destroy every enemy Keep to win.',
  /** After the name of a player on your team. */
  ally: 'ally',
  /** A rival the computer plays, in the list of players. */
  computerAt: (level: string): string => `Computer (${level.toLowerCase()})`,
  spectating: 'Your Keep has fallen. Your ally fights on.',
  attackOrder: (target: string): string => `Attack · Enemy ${target}`,
  moveOrder: (x: number, y: number): string => `Move to (${x}, ${y})`,
  newMap: 'New map',
  clock: (day: number, time: string): string => `Day ${day} · ${time}`,
  paused: 'Paused',
  onlineClockHint: 'Pause and speed are fixed in online matches',
  seed: (seed: number): string => `Seed: ${seed}`,
  tileNone: 'Tile: —',
  tile: (tx: number, ty: number, terrain: string, height: string): string => `Tile: ${tx}, ${ty} ${terrain} h=${height}`,
  fpsNone: 'FPS: —',
  fps: (fps: number): string => `FPS: ${fps}`,
  raidNow: (raiders: number): string => `Raid! ${raiders} ${plural('en', raiders, { one: 'raider', many: 'raiders' })}`,
  incoming: (n: number, clock: string, event: 'raid' | 'elite' | 'pincer') =>
    `Wave ${n} · ${event === 'pincer' ? 'Two armies' : event === 'elite' ? 'Berserkers' : 'Raiders'} in ${clock}`,
  fronts: (a: string, b: string) => `Two armies! Attack ${a} and ${b}`,
  raidNext: (clock: string): string => `Raiders in ${clock}`,
  /** `from` is one of `compass`. */
  raidWarning: (raiders: number, from: string): string =>
    `${raiders} ${plural('en', raiders, { one: 'raider approaches', many: 'raiders approach' })} ${from}!`,
  compass: {
    north: 'from the north',
    'north-east': 'from the north-east',
    east: 'from the east',
    'south-east': 'from the south-east',
    south: 'from the south',
    'south-west': 'from the south-west',
    west: 'from the west',
    'north-west': 'from the north-west',
  },
  keepFallen: 'Your Keep has fallen',
  opening: { title: 'Raise your castle', lost: 'Your castle was not raised in time' },
  outcome: { victory: 'Victory! No rival Keep still stands', draw: 'Draw: no castle stands', defeat: 'Defeat' },
  /** The words of the sign over a building with nobody at work; those ending in "in" are followed by `seconds`. */
  workerSign: {
    coming: 'Next peasant in',
    onTheWay: 'Peasant arrives in',
    noHousing: 'No free housing',
    noKeep: 'No Keep',
    unsafe: 'Enemy at the Keep',
    cutOff: 'Way blocked',
    dangerous: 'Peasant killed, next in',
  } satisfies Record<WorkerWaitReason, string> as Record<WorkerWaitReason, string>,
  seconds: (seconds: number): string => `${seconds} s`,
  production: {
    working: 'working',
    noTrees: 'no free trees',
    noInput: 'needs iron',
    workerFetching: 'fetching iron',
    storageFull: 'storage full',
    noWorker: 'no worker',
    workerOnTheWay: 'worker on the way',
    workerDelivering: 'worker delivering',
    workerCannotReach: 'worker cannot reach',
    workplaceDangerous: 'too dangerous',
  } satisfies Record<ProductionStatus, string> as Record<ProductionStatus, string>,
};
