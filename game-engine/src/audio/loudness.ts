// How loud a recording is, and what brings it to a wanted loudness. The files come from many authors: untreated, one
// axe blow was four times as loud as the next.

/** What measuring needs of an `AudioBuffer`. */
export type Recording = Pick<AudioBuffer, 'numberOfChannels' | 'sampleRate' | 'getChannelData'>;

/** The length of the loudest moment looked for, in seconds: about as long as the ear takes to judge a knock. */
const MOMENT_SECONDS = 0.05;
/** A quiet recording is raised by at most this, so its hiss stays unheard. */
const MAX_RAISE_DB = 12;

/** What was measured, so each recording is read through once. */
const measuredLoudness = new WeakMap<Recording, number>();

/** The loudness of `recording`'s loudest moment, in dBFS (0 is the loudest a file can hold); -Infinity for silence. */
export function loudnessOf(recording: Recording): number {
  const known = measuredLoudness.get(recording);
  if (known !== undefined) return known;
  const length = Math.max(1, Math.round(recording.sampleRate * MOMENT_SECONDS));
  let loudest = 0;
  for (let c = 0; c < recording.numberOfChannels; c++) {
    const samples = recording.getChannelData(c);
    let energy = 0;
    for (let i = 0; i < samples.length; i++) {
      energy += samples[i] ** 2;
      if (i >= length) energy -= samples[i - length] ** 2;
      loudest = Math.max(loudest, energy);
    }
  }
  const loudness = 10 * Math.log10(loudest / length);
  measuredLoudness.set(recording, loudness);
  return loudness;
}

/** The gain that brings `recording` to `loudness` dBFS; 1 for silence. */
export function gainToReach(recording: Recording, loudness: number): number {
  const measured = loudnessOf(recording);
  return Number.isFinite(measured) ? decibels(Math.min(MAX_RAISE_DB, loudness - measured)) : 1;
}

/** The gain of `db` decibels: 0 is 1, -6 is about a half. */
export function decibels(db: number): number {
  return 10 ** (db / 20);
}
