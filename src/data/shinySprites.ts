import type { PetSkinId } from '../types/pet';
import { getSkinDef } from './metaProgression';

/**
 * Exact set of National Dex IDs that have an official hand-crafted animated shiny GIF
 * on disk at `/sprites/pokemon/shiny-animated/{dexId}.gif` (175 total).
 * All other 850 Pokémon seamlessly receive the deterministic outline-preserving shiny
 * hue-shift matching 3D `pmdSprites3D` — ZERO 404s and ZERO un-tinted shiny fallbacks!
 */
export const OFFICIAL_SHINY_ANIMATED_DEX_IDS: ReadonlySet<number> = new Set<number>([
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20,
  21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40,
  41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60,
  61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80,
  81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100,
  101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114, 115, 116, 117, 118, 119, 120,
  121, 122, 123, 124, 125, 126, 127, 128, 129, 130, 131, 132, 133, 134, 135, 136, 137, 138, 139, 140,
  141, 142, 143, 144, 145, 146, 147, 148, 149, 150, 151,
  196, 197, 250, 327, 390, 391, 392, 436, 437, 446, 498, 499, 500,
  619, 620, 674, 675, 780, 891, 892, 1001, 1002, 1003, 1004,
]);

export function hasOfficialShinyAnimatedGif(dexId: number | string | null | undefined): boolean {
  const n = typeof dexId === 'number' ? dexId : Number.parseInt(String(dexId ?? '').replace(/^#/, ''), 10);
  return Number.isFinite(n) && OFFICIAL_SHINY_ANIMATED_DEX_IDS.has(n);
}

export function extractDexNumFromSpriteUrl(url: string | undefined): number | null {
  if (!url) return null;
  const m = url.match(/\/(?:icon-|portrait-|sleep-)?(\d+)\.(?:gif|png)(?:\?|$)/);
  if (!m) return null;
  const n = Number.parseInt(m[1], 10);
  return Number.isFinite(n) ? n : null;
}

/**
 * Deterministic vibrant per-species shiny hue shift (65°..285°), identical across
 * both 3D canvas textures (`pmdSprites3D`, `characterSprites3D`) and 2D CSS UI!
 */
export function computeShinyHueShiftDeg(dexId: number | string | null | undefined): number {
  const n = typeof dexId === 'number' ? dexId : Number.parseInt(String(dexId ?? '').replace(/^#/, ''), 10);
  const idNum = Number.isFinite(n) && n > 0 ? n : 25;
  return ((idNum * 73 + 115) % 220) + 65;
}

/**
 * Applies outline-preserving & white-eye-preserving shiny hue rotation directly to a 2D canvas
 * so 3D animated sprites of ALL 1,025 Pokémon render crisp, unmistakable shiny palettes!
 */
export function applyShinyHueShiftToCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  dexId: number | string | null | undefined,
): void {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const hueDeg = computeShinyHueShiftDeg(dexId);
  const rad = (hueDeg * Math.PI) / 180;
  const cosA = Math.cos(rad);
  const sinA = Math.sin(rad);
  const m00 = 0.213 + cosA * 0.787 - sinA * 0.213;
  const m01 = 0.715 - cosA * 0.715 - sinA * 0.715;
  const m02 = 0.072 - cosA * 0.072 + sinA * 0.928;
  const m10 = 0.213 - cosA * 0.213 + sinA * 0.143;
  const m11 = 0.715 + cosA * 0.285 + sinA * 0.140;
  const m12 = 0.072 - cosA * 0.072 - sinA * 0.283;
  const m20 = 0.213 - cosA * 0.213 - sinA * 0.787;
  const m21 = 0.715 - cosA * 0.715 + sinA * 0.715;
  const m22 = 0.072 + cosA * 0.928 + sinA * 0.072;

  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 20) continue;
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    // Preserve crisp dark pixel outlines & pure white highlights/eyes
    if (maxC < 44 || (maxC - minC < 18 && maxC > 210)) continue;
    const nr = Math.min(255, Math.max(0, Math.round(r * m00 + g * m01 + b * m02)));
    const ng = Math.min(255, Math.max(0, Math.round(r * m10 + g * m11 + b * m12)));
    const nb = Math.min(255, Math.max(0, Math.round(r * m20 + g * m21 + b * m22)));
    d[i] = Math.min(255, Math.round(nr * 1.06));
    d[i + 1] = Math.min(255, Math.round(ng * 1.06));
    d[i + 2] = Math.min(255, Math.round(nb * 1.06));
  }
  ctx.putImageData(img, 0, 0);
}

export interface PokemonDisplayVisual {
  src: string;
  cssFilter?: string;
  usesOfficialShiny: boolean;
  isShinyVisual: boolean;
}

/**
 * Resolves the exact 2D sprite URL & CSS filter for any Pokémon across all 1,025 forms:
 * - Uses official `/sprites/pokemon/shiny-animated/{dexId}.gif` when present on disk
 * - Falls back seamlessly to per-species shiny hue-shift + golden sparkle glow for the other 850 species
 * - Applies regional/mythic skin filters cleanly when non-shiny
 */
export function resolvePokemonDisplayVisual(params: {
  normalSprite: string;
  dexId?: number | string | null;
  isShiny?: boolean;
  skinId?: PetSkinId;
}): PokemonDisplayVisual {
  const { normalSprite, isShiny = false, skinId } = params;
  const resolvedDexId = params.dexId ?? extractDexNumFromSpriteUrl(normalSprite);
  const skinDef = skinId ? getSkinDef(skinId) : undefined;
  const wantShiny = isShiny || Boolean(skinDef?.usesOfficialShiny) || skinId === 'shiny';

  if (wantShiny) {
    if (hasOfficialShinyAnimatedGif(resolvedDexId)) {
      const n = typeof resolvedDexId === 'number'
        ? resolvedDexId
        : Number.parseInt(String(resolvedDexId).replace(/^#/, ''), 10);
      return {
        src: `/sprites/pokemon/shiny-animated/${n}.gif`,
        cssFilter: 'drop-shadow(0 0 8px #ffd43b) drop-shadow(0 0 2px #fff3bf)',
        usesOfficialShiny: true,
        isShinyVisual: true,
      };
    }
    const hueDeg = computeShinyHueShiftDeg(resolvedDexId);
    return {
      src: normalSprite,
      cssFilter: `hue-rotate(${hueDeg}deg) saturate(1.45) brightness(1.08) drop-shadow(0 0 8px #ffd43b)`,
      usesOfficialShiny: false,
      isShinyVisual: true,
    };
  }

  if (skinDef && skinDef.id !== 'classic' && skinDef.cssFilter && skinDef.cssFilter !== 'none') {
    return {
      src: normalSprite,
      cssFilter: skinDef.cssFilter,
      usesOfficialShiny: false,
      isShinyVisual: false,
    };
  }

  return {
    src: normalSprite,
    cssFilter: undefined,
    usesOfficialShiny: false,
    isShinyVisual: false,
  };
}
