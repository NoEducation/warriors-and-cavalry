// When each tile of a map was last looked at: the memory behind a player's fog of war.

/** Half the width of a disc of `radius` tiles on each of its rows, from the middle row outwards. */
function discRows(radius: number): readonly number[] {
  const rows: number[] = [];
  const reach = (radius + 0.5) * (radius + 0.5);
  for (let dy = 0; dy <= radius; dy++) rows.push(Math.floor(Math.sqrt(reach - dy * dy)));
  return rows;
}

export class SightMap {
  /** The look (a tick plus one) each tile was last seen at; 0 for never. */
  private readonly seenAt: Uint32Array;
  private readonly discs = new Map<number, readonly number[]>();

  /** Nothing is seen at first. */
  public constructor(
    public readonly width: number,
    public readonly height: number,
  ) {
    this.seenAt = new Uint32Array(width * height);
  }

  /** Marks every tile within `radius` of tile (tx, ty) as seen at `tick`. Parts off the map are left out. */
  public look(tx: number, ty: number, radius: number, tick: number): void {
    let rows = this.discs.get(radius);
    if (!rows) this.discs.set(radius, (rows = discRows(radius)));
    for (let dy = -radius; dy <= radius; dy++) {
      const y = ty + dy;
      if (y < 0 || y >= this.height) continue;
      const half = rows[Math.abs(dy)];
      const from = Math.max(0, tx - half);
      const to = Math.min(this.width - 1, tx + half);
      if (from <= to) this.seenAt.fill(tick + 1, y * this.width + from, y * this.width + to + 1);
    }
  }

  /** True when the tile under (x, y) was seen at `tick` or later. */
  public seenSince(x: number, y: number, tick: number): boolean {
    const at = this.at(x, y);
    return at > 0 && at > tick;
  }

  /** True when the tile under (x, y) was ever seen. */
  public everSeen(x: number, y: number): boolean {
    return this.at(x, y) > 0;
  }

  private at(x: number, y: number): number {
    const tx = Math.floor(x);
    const ty = Math.floor(y);
    return tx < 0 || ty < 0 || tx >= this.width || ty >= this.height ? 0 : this.seenAt[ty * this.width + tx];
  }
}
