// The player's sound settings: mute, music and effects volume.

/** Sound settings; volumes 0..1. Voices and ambience follow the effects volume. */
export interface AudioSettingsValue {
  readonly muted: boolean;
  readonly music: number;
  readonly effects: number;
}
