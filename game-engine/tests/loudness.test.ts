import { describe, expect, it } from 'vitest';
import { decibels, gainToReach, loudnessOf, type Recording } from '../src/audio/loudness';

const RATE = 8000;

/** A recording of `seconds` of a tone at `level`, starting after `silence` seconds. */
function tone(level: number, seconds: number, silence = 0): Recording {
  const samples = new Float32Array(Math.round((silence + seconds) * RATE));
  for (let i = Math.round(silence * RATE); i < samples.length; i++) samples[i] = level * Math.sin((2 * Math.PI * 400 * i) / RATE);
  return { numberOfChannels: 1, sampleRate: RATE, getChannelData: () => samples };
}

describe('loudness', () => {
  it('measures the loudest moment, whatever silence surrounds it', () => {
    expect(loudnessOf(tone(1, 0.5))).toBeCloseTo(-3, 1);
    expect(loudnessOf(tone(1, 0.1, 2))).toBeCloseTo(-3, 1);
    expect(loudnessOf(tone(0.5, 0.5))).toBeCloseTo(-9, 1);
  });

  it('brings a loud and a quiet recording to the same loudness', () => {
    for (const level of [1, 0.1]) expect(20 * Math.log10(level * gainToReach(tone(level, 0.5), -20))).toBeCloseTo(-17, 1);
  });

  it('raises a nearly silent recording only a little, and leaves silence alone', () => {
    expect(gainToReach(tone(0.0001, 0.5), -20)).toBeCloseTo(decibels(12));
    expect(gainToReach(tone(0, 0.5), -20)).toBe(1);
  });
});
