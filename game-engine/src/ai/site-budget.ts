// What the site finder may still spend in one think: canPlace tries, examined tiles, and the current request's share.
import { AI_CONFIG } from './ai-config';

/** The think's budgets of tries and scans, and the share of them the current request may use. */
export class SiteBudget {
  private tries: number = AI_CONFIG.siteTriesPerThink;
  private scans: number = AI_CONFIG.siteScansPerThink;
  private shareTries: number = AI_CONFIG.siteTriesPerThink;
  private shareScans: number = AI_CONFIG.siteScansPerThink;

  /** Restores the full budgets (`AI_CONFIG.siteTriesPerThink`, `siteScansPerThink`), all shared to the next request. */
  public newThink(): void {
    this.tries = AI_CONFIG.siteTriesPerThink;
    this.scans = AI_CONFIG.siteScansPerThink;
    this.shareTries = this.tries;
    this.shareScans = this.scans;
  }

  /** Shares what is left evenly among `requests` (this one and those after it); unspent shares pass on. */
  public share(requests: number): void {
    const split = Math.max(1, requests);
    this.shareTries = Math.floor((this.tries + split - 1) / split);
    this.shareScans = Math.floor((this.scans + split - 1) / split);
  }

  /** True while another tile may be examined. */
  public get canScan(): boolean {
    return this.scans > 0 && this.shareScans > 0;
  }

  /** True while another canPlace call may be made. */
  public get canTry(): boolean {
    return this.tries > 0 && this.shareTries > 0;
  }

  /** Counts one examined tile. */
  public spendScan(): void {
    this.scans--;
    this.shareScans--;
  }

  /** Counts one canPlace call. */
  public spendTry(): void {
    this.tries--;
    this.shareTries--;
  }
}
