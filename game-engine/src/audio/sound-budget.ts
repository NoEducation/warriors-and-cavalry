// How many sounds play at once: at most its character's `atOnce` of one cue and `totalCap` in all; when full, a louder sound
// takes the place of the quietest.
import { AUDIO_CONFIG } from './audio-config';
import { SOUND_CHARACTER } from './sound-character';
import type { SoundCue } from './sound-cue';

/** The budget's answer: whether to play, which playing sound to stop first (or null), and the new sound's id. */
export interface Admission {
  readonly ok: boolean;
  readonly evict: number | null;
  readonly id: number;
}

/** A sound playing now. */
interface Playing {
  readonly cue: SoundCue;
  readonly gain: number;
}

export class SoundBudget {
  private readonly playing = new Map<number, Playing>();
  private nextId = 1;

  /**
   * Asks to play `cue` at `gain`. When a cap is full it is let in only if louder than the quietest sound counted by
   * that cap, which is then named in `evict` (stop it) and forgotten here. Call before starting each sound.
   */
  public admit(cue: SoundCue, gain: number): Admission {
    const id = this.nextId++;
    const sameCue = [...this.playing].filter(([, p]) => p.cue === cue);
    const full = sameCue.length >= SOUND_CHARACTER[cue].atOnce ? sameCue : this.playing.size >= AUDIO_CONFIG.totalCap ? [...this.playing] : null;
    let evict: number | null = null;
    if (full) {
      const [quietId, quiet] = full.reduce((a, b) => (b[1].gain < a[1].gain ? b : a));
      if (gain <= quiet.gain) return { ok: false, evict: null, id };
      evict = quietId;
      this.playing.delete(quietId);
    }
    this.playing.set(id, { cue, gain });
    return { ok: true, evict, id };
  }

  /** Forgets the sound `id`. Call when it ends or is stopped. */
  public end(id: number): void {
    this.playing.delete(id);
  }
}
