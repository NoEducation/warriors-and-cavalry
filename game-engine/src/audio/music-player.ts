// The soundtrack: streams the tracks of the current mood into the music bus, one after another (the peace playlist
// shuffled, a single track looped), and crossfades when the mood changes.
import { AUDIO_CONFIG } from './audio-config';
import type { MusicMood } from './music-mood';
import { MUSIC_FILES } from './sound-files';

/** A track playing through its own fade gain. */
interface Track {
  readonly element: HTMLAudioElement;
  readonly source: MediaElementAudioSourceNode;
  readonly fade: GainNode;
}

export class MusicPlayer {
  private mood: MusicMood | null = null;
  private current: Track | null = null;
  /** Peace tracks not played yet in this round. */
  private queue: string[] = [];

  /** A silent player streaming into `bus` on `context`. */
  public constructor(
    private readonly context: AudioContext,
    private readonly bus: GainNode,
  ) {}

  /** Crossfades to `mood`'s music; the same mood again changes nothing. Call whenever the mood may have changed. */
  public setMood(mood: MusicMood): void {
    if (mood === this.mood) return;
    this.mood = mood;
    this.queue = [];
    this.fadeOut();
    this.playNext();
  }

  /** Stops the music at once and lets go of its elements. */
  public dispose(): void {
    if (this.current) this.release(this.current);
    this.current = null;
    this.mood = null;
  }

  private playNext(): void {
    if (this.mood === null) return;
    const tracks = MUSIC_FILES[this.mood];
    if (this.queue.length === 0) this.queue = shuffled(tracks);
    const url = this.queue.shift();
    if (url === undefined) return;
    const element = new Audio(url);
    element.loop = tracks.length === 1;
    const source = this.context.createMediaElementSource(element);
    const fade = this.context.createGain();
    fade.gain.value = 0;
    fade.gain.setTargetAtTime(1, this.context.currentTime, AUDIO_CONFIG.crossfadeSeconds / 3);
    source.connect(fade).connect(this.bus);
    const track: Track = { element, source, fade };
    element.addEventListener('ended', () => {
      if (this.current !== track) return;
      this.release(track);
      this.current = null;
      this.playNext();
    });
    element.addEventListener('error', () => console.warn(`Music ${url} could not play`));
    void element.play().catch(() => console.warn(`Music ${url} was not allowed to start`));
    this.current = track;
  }

  /** Fades the current track out over `crossfadeSeconds`, then stops it. */
  private fadeOut(): void {
    const track = this.current;
    if (!track) return;
    this.current = null;
    track.fade.gain.setTargetAtTime(0, this.context.currentTime, AUDIO_CONFIG.crossfadeSeconds / 3);
    setTimeout(() => this.release(track), AUDIO_CONFIG.crossfadeSeconds * 1000);
  }

  private release(track: Track): void {
    track.element.pause();
    track.element.removeAttribute('src');
    track.source.disconnect();
    track.fade.disconnect();
  }
}

/** `items` in random order. */
function shuffled(items: readonly string[]): string[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
