import { describe, expect, it } from 'vitest';
import { FOG_TEXTURE_CONFIG, FogTexture } from '../src/render/fog/fog-texture';
import { ALL_SEEN, type Sight } from '../src/sim/sight';

/** Explored for x < `explored`, in sight for x < `seen`. */
const sightOf = (version: number, explored: number, seen: number): Sight => ({
  ...ALL_SEEN, version, explored: (x) => x < explored, sees: (x) => x < seen,
});

describe('FogTexture', () => {
  it('shows the first look at once', () => {
    const fog = new FogTexture(4, 2);
    fog.update(sightOf(1, 2, 1), 0);
    expect(fog.at(0, 1)).toEqual({ explored: 1, inSight: 1 });
    expect(fog.at(1, 1)).toEqual({ explored: 1, inSight: 0 });
    expect(fog.at(2, 1)).toEqual({ explored: 0, inSight: 0 });
  });

  it('eases later changes in over the fade, then stops uploading', () => {
    const fog = new FogTexture(4, 1);
    fog.update(sightOf(1, 1, 1), 0);
    const wider = sightOf(2, 3, 3);
    fog.update(wider, FOG_TEXTURE_CONFIG.fadeSeconds / 2);
    expect(fog.at(2, 0).explored).toBeCloseTo(0.5, 1);
    fog.update(wider, FOG_TEXTURE_CONFIG.fadeSeconds);
    expect(fog.at(2, 0)).toEqual({ explored: 1, inSight: 1 });
    const uploads = fog.texture.version;
    for (let i = 0; i < 5; i++) fog.update(wider, 0.1);
    expect(fog.texture.version).toBe(uploads);
  });
});
