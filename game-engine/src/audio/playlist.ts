// The order a mood's tracks play in: every track once a round, shuffled, and never the same one twice in a row.

/** `tracks` in an order picked by `random` (0..1), not opening with `last`, the track that just ended (null: none did). */
export function nextRound(tracks: readonly string[], last: string | null, random: () => number): string[] {
  const round = [...tracks];
  for (let i = round.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [round[i], round[j]] = [round[j], round[i]];
  }
  if (round.length > 1 && round[0] === last) round.push(...round.splice(0, 1));
  return round;
}
