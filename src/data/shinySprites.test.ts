import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  OFFICIAL_SHINY_ANIMATED_DEX_IDS,
  computeShinyHueShiftDeg,
  hasOfficialShinyAnimatedGif,
  resolvePokemonDisplayVisual,
} from './shinySprites';

describe('Universal 1,025-species shiny & skin sprite resolver', () => {
  it('matches 100% of OFFICIAL_SHINY_ANIMATED_DEX_IDS against real GIFs on disk', () => {
    expect(OFFICIAL_SHINY_ANIMATED_DEX_IDS.size).toBe(175);
    const missing: number[] = [];
    for (const dexId of OFFICIAL_SHINY_ANIMATED_DEX_IDS) {
      const p = path.join(process.cwd(), 'public', 'sprites', 'pokemon', 'shiny-animated', `${dexId}.gif`);
      if (!fs.existsSync(p)) missing.push(dexId);
    }
    expect(missing).toEqual([]);
  });

  it('uses official shiny GIF when present and applies deterministic shiny hue-shift + golden glow for all other 850 species', () => {
    // Official shiny asset (#25 Pikachu)
    expect(hasOfficialShinyAnimatedGif(25)).toBe(true);
    const pikaShiny = resolvePokemonDisplayVisual({
      normalSprite: '/sprites/pokemon/25.gif',
      isShiny: true,
    });
    expect(pikaShiny.src).toBe('/sprites/pokemon/shiny-animated/25.gif');
    expect(pikaShiny.usesOfficialShiny).toBe(true);
    expect(pikaShiny.isShinyVisual).toBe(true);
    expect(pikaShiny.cssFilter).toContain('drop-shadow');

    // Non-official shiny asset (#540 Sewaddle) -> zero 404, deterministic hue-rotate + golden glow
    expect(hasOfficialShinyAnimatedGif(540)).toBe(false);
    const sewaddleShiny = resolvePokemonDisplayVisual({
      normalSprite: '/sprites/pokemon/540.gif',
      isShiny: true,
    });
    expect(sewaddleShiny.src).toBe('/sprites/pokemon/540.gif');
    expect(sewaddleShiny.usesOfficialShiny).toBe(false);
    expect(sewaddleShiny.isShinyVisual).toBe(true);
    expect(sewaddleShiny.cssFilter).toContain(`hue-rotate(${computeShinyHueShiftDeg(540)}deg)`);
    expect(sewaddleShiny.cssFilter).toContain('drop-shadow');

    // Non-shiny normal sprite has no filter
    const normal = resolvePokemonDisplayVisual({
      normalSprite: '/sprites/pokemon/540.gif',
      isShiny: false,
    });
    expect(normal.src).toBe('/sprites/pokemon/540.gif');
    expect(normal.cssFilter).toBeUndefined();
    expect(normal.isShinyVisual).toBe(false);
  });
});
