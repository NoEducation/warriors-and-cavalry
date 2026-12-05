import { describe, expect, it } from 'vitest';
import { GAME_CONFIG } from '../src/game/game-config';
import { SimulationRunner } from '../src/game/simulation-runner';

describe('SimulationRunner', () => {
  it('has the agreed speeds and frame cap', () => {
    expect(GAME_CONFIG.simulationSpeeds).toEqual([1, 2, 4]);
    expect(GAME_CONFIG.maxTicksPerFrame).toBe(10);
    expect(GAME_CONFIG.maxTicksInBackground).toBe(600);
    expect(GAME_CONFIG.backgroundTickMs).toBe(100);
  });

  it('takes a higher cap for a step in a hidden tab, so a throttled timer loses no time', () => {
    const runner = new SimulationRunner(10);
    runner.faster();
    expect(runner.ticksFor(5, GAME_CONFIG.maxTicksInBackground)).toBe(100);
    expect(runner.ticksFor(120, GAME_CONFIG.maxTicksInBackground)).toBe(600);
  });

  it('gives one tick for 0.1 s at 1x', () => {
    expect(new SimulationRunner(10).ticksFor(0.1)).toBe(1);
  });

  it('carries leftover time to the next frame', () => {
    const runner = new SimulationRunner(10);
    expect(runner.ticksFor(0.05)).toBe(0);
    expect(runner.ticksFor(0.05)).toBe(1);
  });

  it('keeps the remainder after several ticks', () => {
    const runner = new SimulationRunner(10);
    expect(runner.ticksFor(0.25)).toBe(2);
    expect(runner.ticksFor(0.05)).toBe(1);
  });

  it('gives no ticks and accumulates nothing while paused', () => {
    const runner = new SimulationRunner(10);
    runner.togglePause();
    expect(runner.paused).toBe(true);
    expect(runner.ticksFor(0.5)).toBe(0);
    runner.togglePause();
    expect(runner.paused).toBe(false);
    expect(runner.ticksFor(0.05)).toBe(0); // nothing built up while paused
  });

  it('runs 2 and 4 ticks per 0.1 s at 2x and 4x', () => {
    const runner = new SimulationRunner(10);
    runner.faster();
    expect(runner.speed).toBe(2);
    expect(runner.ticksFor(0.1)).toBe(2);
    runner.faster();
    expect(runner.speed).toBe(4);
    expect(runner.ticksFor(0.1)).toBe(4);
    expect(runner.ticksFor(1)).toBe(10);
  });

  it('caps a long frame at GAME_CONFIG.maxTicksPerFrame and drops the backlog', () => {
    const runner = new SimulationRunner(10);
    expect(runner.ticksFor(5)).toBe(10);
    expect(runner.ticksFor(0.05)).toBe(0); // the backlog was dropped
  });

  it('stops at the fastest and slowest speed', () => {
    const runner = new SimulationRunner(10);
    expect(runner.speed).toBe(1);
    runner.faster();
    runner.faster();
    runner.faster();
    expect(runner.speed).toBe(4);
    runner.slower();
    runner.slower();
    runner.slower();
    expect(runner.speed).toBe(1);
  });

  it('reset drops accumulated time but keeps pause and speed', () => {
    const runner = new SimulationRunner(10);
    expect(runner.ticksFor(0.09)).toBe(0);
    runner.reset();
    expect(runner.ticksFor(0.09)).toBe(0);

    runner.faster();
    runner.togglePause();
    runner.reset();
    expect(runner.speed).toBe(2);
    expect(runner.paused).toBe(true);
  });

  it('reports the not-yet-run fraction of a tick, 0 while paused', () => {
    const runner = new SimulationRunner(10);
    expect(runner.tickFraction).toBe(0);
    runner.ticksFor(0.05);
    expect(runner.tickFraction).toBeCloseTo(0.5);
    runner.ticksFor(0.17);
    expect(runner.tickFraction).toBeCloseTo(0.2);
    runner.togglePause();
    expect(runner.tickFraction).toBe(0);
  });

  it('gives no ticks for negative or NaN dt', () => {
    const runner = new SimulationRunner(10);
    expect(runner.ticksFor(-1)).toBe(0);
    expect(runner.ticksFor(Number.NaN)).toBe(0);
    expect(runner.ticksFor(0.1)).toBe(1);
  });

  it('locked to real time: runs at 1× unpaused and ignores the time keys', () => {
    const runner = new SimulationRunner(10);
    runner.faster();
    runner.togglePause();
    runner.lockToRealTime();
    expect(runner.locked).toBe(true);
    expect(runner.paused).toBe(false);
    expect(runner.speed).toBe(1);
    runner.togglePause();
    runner.faster();
    expect(runner.paused).toBe(false);
    expect(runner.speed).toBe(1);
    expect(runner.ticksFor(0.5)).toBe(5);
  });
});
