// The building panel and its training section, in English.
import type { Stance } from '../../sim/stance';
import type { WorkerWaitReason } from '../../sim/worker-forecast';
import { plural } from '../plural';

export const panel = {
  health: (current: number, max: number): string => `Health ${current}/${max}`,
  /** `amount` already carries its resource: `4 wood`. */
  makes: (amount: string, seconds: number): string => `Makes ${amount} every ${seconds} s`,
  worker: (status: string, progress: number | null): string => `Worker: ${status}${progress === null ? '' : ` · ${progress}%`}`,
  /** Why nobody works in a building yet; `seconds` is 0 when no time is known. */
  workerWait: {
    coming: (seconds: number): string => `The next peasant leaves the Keep for it in ${seconds} s`,
    onTheWay: (seconds: number): string => `Its peasant arrives in ${seconds} s`,
    noHousing: (): string => 'Every home is full: build a Hovel to get a peasant',
    noKeep: (): string => 'Peasants come from a Keep: build one first',
    unsafe: (): string => 'An enemy is near the Keep: no peasant dares to leave',
    cutOff: (seconds: number): string => `No peasant can get through: clear the way. Next try in ${seconds} s`,
    dangerous: (seconds: number): string => `Its peasant was killed. The next one leaves the Keep in ${seconds} s`,
  } satisfies Record<WorkerWaitReason, (seconds: number) => string> as Record<WorkerWaitReason, (seconds: number) => string>,
  houses: (housing: number, peasants: string): string => `Houses ${housing} · Peasants ${peasants}`,
  stores: (list: string): string => `Stores ${list}`,
  upgrade: (wood: number, stone: number): string => `Upgrade keep · ${wood} wood, ${stone} stone`,
  upgradeGothic: (wood: number, stone: number, iron: number): string => `Build the gothic keep · ${wood} wood, ${stone} stone, ${iron} iron`,
  /** Under an upgraded keep: `technology` is what has to be researched for the next upgrade. */
  gothicNeeds: (technology: string): string => `Next: the gothic keep. Research ${technology} in the technology tree first`,
  gothicReady: 'The masons are ready: rebuild the keep in the gothic style',
  gothic: 'Gothic keep · Limits',
  upgradeBenefits: 'After upgrade · More storage',
  upgradeUnlocks: 'Upgrading the keep unlocks the technology tree: richer buildings, new soldiers and a stronger castle',
  upgraded: 'Upgraded keep · Limits',
  repair: (cost: string): string => `Repair · ${cost}`,
  goodRepair: 'In good repair',
  repairEnemyNearby: 'Enemy nearby: no repairs',
  trainButton: (unit: string, cost: string): string => `${unit} · ${cost}`,
  cancelRecruit: (unit: string): string => `Cancel training · ${unit} · Refund up to storage capacity`,
  /** Before the kinds a soldier beats, and those that beat it. */
  strongAgainst: 'Strong against',
  weakAgainst: 'Weak against',
  matchupHint: 'Point at a soldier to see whom it beats',
  workshopIdle: 'Choose an engine to build',
  catapultTip: 'Lobs rocks over walls. Hits structures only, up to 18 tiles away.',
  ramTip: 'Smashes structures at close range. Arrows and bolts hardly hurt it, but infantry does.',
  assembling: (unit: string, percent: number): string => `Building ${unit} ${percent}%`,
  nobodyTraining: 'Nobody in training',
  training: (unit: string, percent: number): string => `Training ${unit} ${percent}%`,
  waiting: (count: number): string => ` · ${count} waiting`,
  /** `reach` is how many tiles from its middle the player may build: `48 → 60`. */
  buildingArea: (reach: string): string => `Building area, radius in tiles: ${reach}`,
  soldiers: (count: string): string => `Soldiers ${count}`,
  /** The heading of the selection panel. */
  selected: (count: number): string => `Selected: ${count} ${plural('en', count, { one: 'soldier', many: 'soldiers' })}`,
  /** One line of the selection panel: `unit` is the kind's name. */
  selectedKind: (unit: string, count: number): string => `${unit} ×${count}`,
  /** What selected soldiers do without an order: the button's name and what it means. */
  stances: {
    aggressive: { name: 'Aggressive', hint: 'Go after every enemy they notice and stay where the fight ends' },
    defensive: { name: 'Defensive', hint: 'Fight enemies near their post, then return to it' },
    stand: { name: 'Stand ground', hint: 'Never move; strike only enemies in reach' },
    raze: { name: 'Raze buildings', hint: 'Tear down one enemy building after another' },
  } satisfies Record<Stance, { name: string; hint: string }> as Record<Stance, { name: string; hint: string }>,
  stancesDiffer: 'Different stances',
};
