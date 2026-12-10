// The page's one pixel renderer: a canvas holds one WebGL context, so the menu's backdrop and the game share it.
import type { PixelRenderer } from '../render/pixel-renderer';

/** The result of the one attempt to make the renderer. */
type Made = { readonly ok: true; readonly renderer: PixelRenderer } | { readonly ok: false; readonly error: unknown };

export class PageRenderer {
  private made: Made | null = null;

  /** `create` makes the renderer (throwing without WebGL); it runs at most once, on the first `get`. */
  public constructor(private readonly create: () => PixelRenderer) {}

  /**
   * The page's renderer, made on the first call. Throws the creation error (no WebGL) on this and every later call,
   * without trying again. Call wherever something draws.
   */
  public get(): PixelRenderer {
    if (!this.made) {
      try {
        this.made = { ok: true, renderer: this.create() };
      } catch (error) {
        this.made = { ok: false, error };
      }
    }
    if (!this.made.ok) throw this.made.error;
    return this.made.renderer;
  }
}
