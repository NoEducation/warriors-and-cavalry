// A source of ascending ids, shared by everyone who must not hand out the same id twice.
export class IdCounter {
  private nextValue = 1;

  /** The id `next` will return; for the checksum and for trying an id out before taking it. */
  public get peek(): number {
    return this.nextValue;
  }

  /** Takes the next id: 1 first, then one higher each call. */
  public next(): number {
    return this.nextValue++;
  }
}
