import { describe, expect, it } from 'vitest';
import { AUDIO_CONFIG } from '../src/audio/audio-config';
import { SoundBudget } from '../src/audio/sound-budget';
import { SOUND_CHARACTER } from '../src/audio/sound-character';
import { SoundCue } from '../src/audio/sound-cue';

describe('SoundBudget', () => {
  it('admits up to the per-cue cap, then turns a quieter one away', () => {
    const budget = new SoundBudget();
    for (let i = 0; i < SOUND_CHARACTER.bowLoose.atOnce; i++) expect(budget.admit(SoundCue.BowLoose, 0.5).ok).toBe(true);
    expect(budget.admit(SoundCue.BowLoose, 0.4)).toMatchObject({ ok: false, evict: null });
  });

  it('lets a louder one in by evicting the quietest of that cue', () => {
    const budget = new SoundBudget();
    const ids = [0.5, 0.2, 0.6, 0.7].map((gain) => budget.admit(SoundCue.BowLoose, gain).id);
    expect(budget.admit(SoundCue.BowLoose, 0.9)).toMatchObject({ ok: true, evict: ids[1] });
  });

  it('caps all cues together', () => {
    const budget = new SoundBudget();
    const cues = [SoundCue.BowLoose, SoundCue.SpearHit, SoundCue.ArrowHit, SoundCue.BuildingPlaced, SoundCue.TreeFall];
    let admitted = 0;
    for (const cue of cues) for (let i = 0; i < SOUND_CHARACTER.bowLoose.atOnce; i++) if (budget.admit(cue, 0.5).ok) admitted++;
    expect(admitted).toBe(AUDIO_CONFIG.totalCap);
    expect(budget.admit(SoundCue.Axe, 0.1).ok).toBe(false);
    expect(budget.admit(SoundCue.Axe, 0.9).evict).not.toBeNull();
  });

  it('keeps a crowd of workers from hammering: fewer tools than blows of a fight at once', () => {
    const budget = new SoundBudget();
    const heard = Array.from({ length: 10 }, () => budget.admit(SoundCue.Axe, 0.5).ok).filter(Boolean).length;
    expect(heard).toBe(SOUND_CHARACTER.axe.atOnce);
    expect(heard).toBeLessThan(SOUND_CHARACTER.spearHit.atOnce);
  });

  it('frees a place when a sound ends', () => {
    const budget = new SoundBudget();
    const ids: number[] = [];
    for (let i = 0; i < SOUND_CHARACTER.axe.atOnce; i++) ids.push(budget.admit(SoundCue.Axe, 0.5).id);
    budget.end(ids[0]);
    expect(budget.admit(SoundCue.Axe, 0.1)).toMatchObject({ ok: true, evict: null });
  });
});
