import * as THREE from 'three';
import {
  hasAnyPixelStyleTarget,
  type PixelDitherStyleId,
  type PixelOutlineMode,
  type PixelStyleCategory,
  type PixelStylePrefs,
} from '../types/pet';

export const PIXEL_STYLE_CAT_KEY = 'pixelStyleCat';

export const LAYER_NATIVE = 0;
export const LAYER_STYLIZED_WORLD = 1;
export const LAYER_STYLIZED_VFX = 2;

const DITHER_MODE_INDEX: Record<PixelDitherStyleId, number> = {
  off: 0,
  natural: 1,
  gba: 2,
  gbc: 3,
  ink: 4,
  neon: 5,
};

const OUTLINE_MODE_INDEX: Record<PixelOutlineMode, number> = {
  off: 0,
  thin: 1,
  bold: 2,
};

/**
 * Sprite-aligned DPR-normalized Art-Pixel divisors (eliminates Mixels vs 2D Pokémon/Hero sprites!):
 * - 1x: crisp fine retro (~2.1 CSS px per art-pixel -> ~685x390 on 1440x820)
 * - 2x: authentic Ink-Studio Art-Pixel (~3.1 CSS px per art-pixel -> ~465x265)
 * - 3x: 1:1 sprite-matched chunky pixel art (~4.1 CSS px per art-pixel -> ~351x200)
 * - 4x: bold classic GBA cartridge resolution (~5.3 CSS px per art-pixel -> ~272x155)
 */
const ART_PIXEL_CSS_DIVISOR: Record<1 | 2 | 3 | 4, number> = {
  1: 2.1,
  2: 3.1,
  3: 4.1,
  4: 5.3,
};

export function computeArtPixelResolution(
  drawW: number,
  drawH: number,
  dpr: number,
  pixelScale: 1 | 2 | 3 | 4,
): { width: number; height: number } {
  const safeDpr = Math.max(1, dpr || 1);
  const cssW = drawW / safeDpr;
  const cssH = drawH / safeDpr;
  const div = ART_PIXEL_CSS_DIVISOR[pixelScale] ?? 3.1;
  return {
    width: Math.max(96, Math.min(drawW, Math.round(cssW / div))),
    height: Math.max(64, Math.min(drawH, Math.round(cssH / div))),
  };
}

/**
 * Curated hand-harmonized pixel-art palettes (inspired by Ink Studio's perceptual palette matching
 * `dot(df*df, vec3(0.30, 0.55, 0.15))` & Lospec Endesga-32 / GBA Emerald / Sumi-e / Cyber Neon).
 */
const PALETTE_HEX_BY_MODE: Record<PixelDitherStyleId, readonly number[]> = {
  off: [],
  // Natural Ink-Studio 36-color painterly daylight & twilight ramp (cool indigo shadows -> sunlit warm creams!)
  natural: [
    0x141224, 0x222038, 0x35344f, 0x525570, 0x767c96, 0xa2a9be, 0xd4d8e4, 0xf7f5eb,
    0x2b1d24, 0x59342c, 0x8f563b, 0xc78252, 0xe8b57d, 0xf7dfa8,
    0x6e2330, 0xb53642, 0xe35b5b, 0xff9d85,
    0x153630, 0x1f5946, 0x308250, 0x54ab52, 0x8ad158, 0xc9ed79,
    0x1b365c, 0x2a5a8a, 0x4589bd, 0x76bce3, 0xb5e2fa,
    0x4a2f59, 0x7d4c85, 0xb876ab, 0xedb4d2,
    0xd68829, 0xf5bd42, 0xffe885,
  ],
  // GBA Emerald / Endesga-32 vivid hand-pixeled palette
  gba: [
    0x181425, 0x262b44, 0x3a4466, 0x5a6988, 0x8b9bb4, 0xc0cbdc, 0xffffff,
    0x3e2731, 0x733e39, 0xb86f50, 0xe4a672, 0xead4aa,
    0x9e2835, 0xe43b44, 0xf77622, 0xfeae34, 0xfee761,
    0x193c3e, 0x265c42, 0x3e8948, 0x63c74d, 0xa8e05f,
    0x124e89, 0x0095e9, 0x2ce8f5, 0x99e5ff,
    0x68386c, 0xb55088, 0xf6757a, 0xe8b796,
    0x493c2b, 0x8a6f30,
  ],
  // GBC authentic 8-tone emerald/olive pocket handheld palette
  gbc: [
    0x0e1a14, 0x1e3829, 0x325e3e, 0x568c50, 0x84b861, 0xb8db7f, 0xe3f2b1, 0xf7fbe0,
  ],
  // Sumi-e Ink & Vermilion Seal 12-color palette (rice paper + charcoal ink + jade & vermilion accents)
  ink: [
    0x13121c, 0x282936, 0x494b59, 0x787985, 0xb3b0a4, 0xded9c8, 0xf6f2e4,
    0x8f2929, 0xd4483b, 0x2e6657, 0x5b967c, 0xd9a84e,
  ],
  // Synthwave Neon 24-color palette
  neon: [
    0x0c081c, 0x181033, 0x2a1b54, 0x442a7a, 0x6a43a8, 0x9e74d4, 0xd7c4f7, 0xfff8ff,
    0x591247, 0xa61c6b, 0xe83b8a, 0xff7eb6,
    0x0d3659, 0x15658f, 0x1fa3c9, 0x4ef2f2,
    0x164a4a, 0x25856c, 0x49d49d, 0x9effbe,
    0x8f3a1c, 0xe06d24, 0xffae33, 0xfff078,
  ],
};

const MAX_PALETTE_SLOTS = 40;

function makePaletteUniformArray(hexes: readonly number[]): { vecs: THREE.Vector3[]; count: number } {
  const vecs: THREE.Vector3[] = [];
  const tmp = new THREE.Color();
  const count = Math.min(MAX_PALETTE_SLOTS, hexes.length);
  for (let i = 0; i < MAX_PALETTE_SLOTS; i++) {
    if (i < count) {
      tmp.setHex(hexes[i]);
      vecs.push(new THREE.Vector3(tmp.r, tmp.g, tmp.b));
    } else {
      vecs.push(new THREE.Vector3(0, 0, 0));
    }
  }
  return { vecs, count };
}

const PALETTE_CACHE: Record<PixelDitherStyleId, { vecs: THREE.Vector3[]; count: number }> = {
  off: makePaletteUniformArray(PALETTE_HEX_BY_MODE.off),
  natural: makePaletteUniformArray(PALETTE_HEX_BY_MODE.natural),
  gba: makePaletteUniformArray(PALETTE_HEX_BY_MODE.gba),
  gbc: makePaletteUniformArray(PALETTE_HEX_BY_MODE.gbc),
  ink: makePaletteUniformArray(PALETTE_HEX_BY_MODE.ink),
  neon: makePaletteUniformArray(PALETTE_HEX_BY_MODE.neon),
};

/**
 * Tag a 3D scene root or subtree with a PixelStyleCategory.
 * Child nodes tagged explicitly override their ancestor's category
 * (e.g., roads tagged 'terrain', trees tagged 'flora', and NPCs tagged 'characters' inside 'buildings' townsGroup).
 */
export function tagSceneCategory3D(obj: THREE.Object3D | null | undefined, category: PixelStyleCategory): void {
  if (!obj) return;
  obj.userData[PIXEL_STYLE_CAT_KEY] = category;
}

/**
 * Walk the Three.js scene graph and assign every Object3D to:
 * - LAYER_NATIVE (0): category is toggled OFF (or full bypass)
 * - LAYER_STYLIZED_WORLD (1): category is toggled ON (buildings / terrain / flora / characters / sky)
 * - LAYER_STYLIZED_VFX (2): 'vfx' category is toggled ON (rendered in its own pixelated overlay pass)
 *
 * All THREE.Light instances (and directional shadow cameras) get `.layers.enableAll()`
 * so lighting and shadows remain 100% consistent across every layer combination.
 */
export function syncPixelStyleLayers3D(
  scene: THREE.Scene,
  config: PixelStylePrefs,
): { hasStylizedWorld: boolean; hasStylizedVfx: boolean; bypass: boolean } {
  const isOff = config.preset === 'off' || !hasAnyPixelStyleTarget(config.targets);
  let hasStylizedWorld = false;
  let hasStylizedVfx = false;

  const walk = (node: THREE.Object3D, inheritedCat: PixelStyleCategory | null, depth: number): void => {
    if ((node as THREE.Light).isLight) {
      node.layers.enableAll();
      const shadowCam = (node as THREE.DirectionalLight).shadow?.camera;
      if (shadowCam) shadowCam.layers.enableAll();
    } else if (depth > 0) {
      const explicitCat = node.userData[PIXEL_STYLE_CAT_KEY] as PixelStyleCategory | undefined;
      const effectiveCat: PixelStyleCategory = explicitCat ?? inheritedCat ?? 'vfx';

      if (isOff || !config.targets[effectiveCat]) {
        node.layers.set(LAYER_NATIVE);
      } else if (effectiveCat === 'vfx') {
        node.layers.set(LAYER_STYLIZED_VFX);
        hasStylizedVfx = true;
      } else {
        node.layers.set(LAYER_STYLIZED_WORLD);
        hasStylizedWorld = true;
      }

      for (let i = 0; i < node.children.length; i++) {
        walk(node.children[i], effectiveCat, depth + 1);
      }
      return;
    }

    for (let i = 0; i < node.children.length; i++) {
      walk(node.children[i], inheritedCat, depth + 1);
    }
  };

  walk(scene, null, 0);

  return {
    hasStylizedWorld,
    hasStylizedVfx,
    bypass: isOff || (!hasStylizedWorld && !hasStylizedVfx),
  };
}

const FULLSCREEN_VERT_GLSL3 = /* glsl */ `
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

/**
 * STAGE A — Authentic Ink-Studio Pixel Look Resolve (runs at low Art-Pixel resolution `lowW x lowH`):
 * 1. Exact linear -> sRGB conversion
 * 2. 8-Tap Contact Ambient Occlusion (Ink Studio `u_ao`)
 * 3. Second-Difference Directional Part Lines (lit top/left bright rim + shaded bottom/right ink, zero slope banding!)
 * 4. Depth-Reconstructed 90-deg Convex Highlight & Concave Ink Crease
 * 5. Bayer 4x4 Ordered Dithering + Perceptual Weighted Nearest-Palette Matching (`dot(df*df, vec3(0.30, 0.55, 0.15))`)
 */
const PIXEL_LOOK_FRAG_GLSL3 = /* glsl */ `
precision highp float;
precision highp sampler2D;

uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform vec2 uResolution;
uniform float uNear;
uniform float uFar;
uniform mat4 uInvProj;
uniform int uDitherMode;
uniform int uOutlineMode;
uniform int uIsVfxPass;
uniform vec3 uPal[${MAX_PALETTE_SLOTS}];
uniform int uPalCount;

in vec2 vUv;
out vec4 fragColor;

const ivec2 AOT[8] = ivec2[8](
  ivec2(-1, 0), ivec2(1, 0), ivec2(0, -1), ivec2(0, 1),
  ivec2(-2, -1), ivec2(2, 1), ivec2(-1, 2), ivec2(1, -2)
);

float linearizeDepth(float d) {
  float z = d * 2.0 - 1.0;
  return (2.0 * uNear * uFar) / max(0.0001, (uFar + uNear - z * (uFar - uNear)));
}

vec3 viewPosFromDepth(vec2 uv, float d) {
  vec4 clip = vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
  vec4 v = uInvProj * clip;
  return v.xyz / max(abs(v.w), 0.00001);
}

vec3 reconstructNormal(vec2 uv, vec2 texel, vec3 vC) {
  vec2 uvL = uv + vec2(-texel.x, 0.0);
  vec2 uvR = uv + vec2( texel.x, 0.0);
  vec2 uvU = uv + vec2(0.0,  texel.y);
  vec2 uvD = uv + vec2(0.0, -texel.y);

  vec3 vL = viewPosFromDepth(uvL, texture(tDepth, uvL).r);
  vec3 vR = viewPosFromDepth(uvR, texture(tDepth, uvR).r);
  vec3 vU = viewPosFromDepth(uvU, texture(tDepth, uvU).r);
  vec3 vD = viewPosFromDepth(uvD, texture(tDepth, uvD).r);

  vec3 dX = abs(vR.z - vC.z) < abs(vC.z - vL.z) ? (vR - vC) : (vC - vL);
  vec3 dY = abs(vU.z - vC.z) < abs(vC.z - vD.z) ? (vU - vC) : (vC - vD);
  vec3 n = cross(dX, dY);
  float len = length(n);
  return len > 0.000001 ? (n / len) : vec3(0.0, 0.0, 1.0);
}

vec3 linearToSRGB(vec3 c) {
  c = max(c, vec3(0.0));
  vec3 lo = c * 12.92;
  vec3 hi = pow(c, vec3(1.0 / 2.4)) * 1.055 - 0.055;
  return mix(lo, hi, step(vec3(0.0031308), c));
}

float bayer4x4(ivec2 p) {
  const float m[16] = float[16](
     0.0,  8.0,  2.0, 10.0,
    12.0,  4.0, 14.0,  6.0,
     3.0, 11.0,  1.0,  9.0,
    15.0,  7.0, 13.0,  5.0
  );
  return (m[(p.x & 3) + ((p.y & 3) << 2)] + 0.5) / 16.0 - 0.5;
}

// Ink Studio perceptual palette matcher (dot(df*df, vec3(0.30, 0.55, 0.15)))
vec3 matchNearestPalette(vec3 col, int palCount) {
  vec3 best = uPal[0];
  float bestD = 1e9;
  for (int i = 0; i < ${MAX_PALETTE_SLOTS}; i++) {
    if (i >= palCount) break;
    vec3 df = col - uPal[i];
    float d = dot(df * df, vec3(0.30, 0.55, 0.15));
    if (d < bestD) {
      bestD = d;
      best = uPal[i];
    }
  }
  return best;
}

float fetchLinDepth(ivec2 p, ivec2 mx) {
  return linearizeDepth(texelFetch(tDepth, clamp(p, ivec2(0), mx), 0).r);
}

void main() {
  ivec2 res = ivec2(uResolution);
  ivec2 mx = res - ivec2(1);
  ivec2 p = clamp(ivec2(floor(vUv * uResolution)), ivec2(0), mx);
  vec2 texel = 1.0 / max(uResolution, vec2(1.0));
  vec2 snappedUv = (vec2(p) + 0.5) * texel;

  vec4 rawCol = texelFetch(tColor, p, 0);
  float rawDepth = texelFetch(tDepth, p, 0).r;

  if (rawDepth >= 0.9999 && rawCol.a < 0.01) {
    fragColor = vec4(0.0);
    return;
  }

  vec3 srgb = linearToSRGB(rawCol.rgb);

  if (uIsVfxPass == 0 && rawDepth < 0.9998) {
    float cDist = linearizeDepth(rawDepth);
    float distFade = 1.0 - smoothstep(75.0, 200.0, cDist);

    // 1. Ink-Studio 8-Tap Pixel Contact AO (deepens crevices under buildings, benches, curbs & leaf clusters!)
    if (distFade > 0.01) {
      float occ = 0.0;
      float aoRange = max(0.75, cDist * 0.045);
      for (int i = 0; i < 8; i++) {
        float nbD = fetchLinDepth(p + AOT[i], mx);
        float dd = (cDist - nbD) / aoRange;
        if (dd > 0.12 && dd < 2.8) occ += min(1.0, dd);
      }
      float aoAmt = clamp(occ / 4.5, 0.0, 1.0) * 0.24 * distFade;
      // Cool indigo contact shade (never flat muddy black!)
      srgb = mix(srgb, srgb * vec3(0.45, 0.50, 0.72), aoAmt);
    }

    // 2. Ink-Studio Second-Difference Directional Part Lines + Depth-Reconstructed 90-deg Creases
    if (uOutlineMode > 0 && distFade > 0.01) {
      float dL  = fetchLinDepth(p + ivec2(-1,  0), mx);
      float dR  = fetchLinDepth(p + ivec2( 1,  0), mx);
      float dU  = fetchLinDepth(p + ivec2( 0,  1), mx);
      float dD  = fetchLinDepth(p + ivec2( 0, -1), mx);
      float dL2 = fetchLinDepth(p + ivec2(-2,  0), mx);
      float dR2 = fetchLinDepth(p + ivec2( 2,  0), mx);
      float dU2 = fetchLinDepth(p + ivec2( 0,  2), mx);
      float dD2 = fetchLinDepth(p + ivec2( 0, -2), mx);

      // Ink-Studio Second-Difference depth break (ZERO false lines on receding floors or hills!)
      float sx = (min(dL + dR, dL2 + dR2) - 2.0 * cDist) / max(cDist, 2.0);
      float sy = (min(dU + dD, dU2 + dD2) - 2.0 * cDist) / max(cDist, 2.0);
      float sMax = max(sx, sy);

      float lineGap = uOutlineMode == 2 ? 0.085 : 0.14;
      bool drewOutline = false;

      if (sMax > lineGap) {
        // Light-aware directional pixel outline: break toward upper-left light = soft bright rim; shadow side = rich dark ink!
        bool litSide = sx >= sy ? (dL > dR) : (dU > dD);
        if (litSide && uOutlineMode == 1) {
          srgb = clamp(srgb * 1.18 + vec3(0.05, 0.04, 0.01), 0.0, 1.0);
        } else {
          float inkStr = uOutlineMode == 2 ? 0.86 : 0.72;
          vec3 inkCol = mix(vec3(0.075, 0.06, 0.145), srgb * 0.25, 0.32);
          srgb = mix(srgb, inkCol, inkStr * distFade);
          drewOutline = true;
        }
      }

      // Depth-reconstructed 90-deg structural creases (roof ledges, wall corners, fountain tiers)
      if (!drewOutline && cDist < 105.0) {
        float nearFade = 1.0 - smoothstep(45.0, 105.0, cDist);
        vec3 vC = viewPosFromDepth(snappedUv, rawDepth);
        vec3 nC = reconstructNormal(snappedUv, texel, vC);
        float convexE = 0.0;
        float concaveE = 0.0;

        vec2 uvR = snappedUv + vec2(texel.x, 0.0);
        float rawDR = texelFetch(tDepth, clamp(p + ivec2(1, 0), ivec2(0), mx), 0).r;
        if (abs(dR - cDist) / max(cDist, 1.8) < 0.11 && rawDR < 0.9998) {
          vec3 vR = viewPosFromDepth(uvR, rawDR);
          vec3 nR = reconstructNormal(uvR, texel, vR);
          float bend = 1.0 - max(0.0, dot(nC, nR));
          if (bend > 0.28) {
            float signDir = dot(nC, normalize(vR - vC + vec3(1e-5)));
            float e = clamp((bend - 0.28) * 2.5, 0.0, 1.0) * nearFade;
            if (signDir < -0.15) convexE = max(convexE, e);
            else if (signDir > 0.15) concaveE = max(concaveE, e);
          }
        }
        vec2 uvU = snappedUv + vec2(0.0, texel.y);
        float rawDU = texelFetch(tDepth, clamp(p + ivec2(0, 1), ivec2(0), mx), 0).r;
        if (abs(dU - cDist) / max(cDist, 1.8) < 0.11 && rawDU < 0.9998) {
          vec3 vU = viewPosFromDepth(uvU, rawDU);
          vec3 nU = reconstructNormal(uvU, texel, vU);
          float bend = 1.0 - max(0.0, dot(nC, nU));
          if (bend > 0.28) {
            float signDir = dot(nC, normalize(vU - vC + vec3(1e-5)));
            float e = clamp((bend - 0.28) * 2.5, 0.0, 1.0) * nearFade;
            if (signDir < -0.15) convexE = max(convexE, e);
            else if (signDir > 0.15) concaveE = max(concaveE, e);
          }
        }

        if (concaveE > 0.01) {
          vec3 inkCol = mix(vec3(0.075, 0.06, 0.145), srgb * 0.28, 0.35);
          srgb = mix(srgb, inkCol, concaveE * (uOutlineMode == 2 ? 0.68 : 0.50));
        } else if (convexE > 0.01) {
          float hiStr = uOutlineMode == 2 ? 0.42 : 0.30;
          vec3 rimTint = uDitherMode == 5 ? vec3(0.45, 0.92, 1.0) : vec3(1.0, 0.96, 0.80);
          srgb = mix(srgb, clamp(srgb * 1.32 + rimTint * 0.20, 0.0, 1.0), convexE * hiStr);
        }
      }
    }
  }

  // 3. Ink-Studio Ordered Bayer Dither + Perceptual Curated Palette Matching!
  if (uDitherMode > 0 && uPalCount > 0) {
    float th = bayer4x4(p);
    // Gentle vividness lift so sunlit scenes snap crisply onto the curated pixel-art palette
    float luma = dot(srgb, vec3(0.299, 0.587, 0.114));
    float satBoost = uDitherMode == 5 ? 1.35 : uDitherMode == 2 ? 1.18 : uDitherMode == 4 ? 1.0 : 1.12;
    vec3 boosted = clamp(mix(vec3(luma), srgb, satBoost), 0.0, 1.0);
    // Controlled dither spread (clean pixel clusters, zero noisy confetti!)
    float ditherSpread = uDitherMode == 3 ? 0.16 : uDitherMode == 4 ? 0.13 : 0.095;
    vec3 dithered = clamp(boosted + th * ditherSpread, 0.0, 1.0);
    srgb = matchNearestPalette(dithered, uPalCount);
  }

  fragColor = vec4(srgb, rawCol.a);
}
`;

/**
 * STAGE B — Ink-Studio `CLEAN_FS` Morphological Pixel-Art Cleaner + Hardware `gl_FragDepth` Blit to Screen!
 * Directly inspired by `siliconjungle/shapeshift-labs-ink-studio` `CLEAN_FS` (lines 1658-1724):
 * - Removes isolated 1-pixel stray specks (keeping intentional Bayer dither intact!)
 * - Thins L-corner "double pixels" on 1px dark outlines so diagonal pixel lines meet cleanly corner-to-corner!
 * - Smooths single-pixel edge kinks and writes exact `gl_FragDepth` for pixel-perfect occlusion vs crisp 2D sprites!
 */
const CLEAN_AND_BLIT_FRAG_GLSL3 = /* glsl */ `
precision highp float;
precision highp sampler2D;

uniform sampler2D tStyled;
uniform sampler2D tDepth;
uniform vec2 uResolution;
uniform int uEnableClean;
uniform int uIsVfxPass;

in vec2 vUv;
out vec4 fragColor;

const ivec2 N8[8] = ivec2[8](
  ivec2(-1, 0), ivec2(1, 0), ivec2(0, -1), ivec2(0, 1),
  ivec2(-1, -1), ivec2(1, -1), ivec2(-1, 1), ivec2(1, 1)
);

bool likeCol(vec3 a, vec3 b) {
  vec3 d = abs(a - b);
  return max(d.r, max(d.g, d.b)) < 0.012;
}

vec4 fetchCol(ivec2 p, ivec2 mx) {
  return texelFetch(tStyled, clamp(p, ivec2(0), mx), 0);
}

int countLikes(ivec2 p, ivec2 mx, vec3 c, out ivec2 one) {
  int n = 0;
  one = p;
  for (int i = 0; i < 8; i++) {
    if (likeCol(c, fetchCol(p + N8[i], mx).rgb)) {
      n++;
      one = p + N8[i];
    }
  }
  return n;
}

void main() {
  ivec2 res = ivec2(uResolution);
  ivec2 mx = res - ivec2(1);
  ivec2 p = clamp(ivec2(floor(vUv * uResolution)), ivec2(0), mx);

  vec4 center = texelFetch(tStyled, p, 0);
  float rawDepth = texelFetch(tDepth, p, 0).r;

  if (rawDepth >= 0.9999 && center.a < 0.01) {
    discard;
  }

  vec3 c0 = center.rgb;

  // Ink-Studio CLEAN_FS morphological cleanup (world pass only)
  if (uIsVfxPass == 0 && uEnableClean > 0 && rawDepth < 0.9998) {
    bool cleaned = false;

    // 1. Straight-edge 1px kink removal (bump/dent on clean straight boundary)
    for (int k = 0; k < 4; k++) {
      ivec2 d = N8[k];
      ivec2 e = ivec2(d.y, d.x);
      vec3 X = fetchCol(p + d, mx).rgb;
      if (likeCol(X, c0) || !likeCol(fetchCol(p + e, mx).rgb, X) || !likeCol(fetchCol(p - e, mx).rgb, X)) continue;
      if (likeCol(fetchCol(p - d, mx).rgb, c0) &&
          likeCol(fetchCol(p - d + e, mx).rgb, c0) &&
          likeCol(fetchCol(p - d - e, mx).rgb, c0)) {
        c0 = X;
        cleaned = true;
        break;
      }
    }

    // 2. Dark outline L-corner "double pixel" thinning (pixel-artist corner-to-corner lines!)
    if (!cleaned) {
      float l0 = dot(c0, vec3(0.30, 0.55, 0.15));
      for (int k = 4; k < 8; k++) {
        ivec2 dg = N8[k];
        ivec2 h = ivec2(dg.x, 0);
        ivec2 v = ivec2(0, dg.y);
        if (!likeCol(fetchCol(p + h, mx).rgb, c0) ||
            !likeCol(fetchCol(p + v, mx).rgb, c0) ||
            likeCol(fetchCol(p + dg, mx).rgb, c0) ||
            likeCol(fetchCol(p - h, mx).rgb, c0) ||
            likeCol(fetchCol(p - v, mx).rgb, c0)) continue;
        bool goH = likeCol(fetchCol(p + 2 * h, mx).rgb, c0) || likeCol(fetchCol(p + 2 * h - v, mx).rgb, c0);
        bool goV = likeCol(fetchCol(p + 2 * v, mx).rgb, c0) || likeCol(fetchCol(p + 2 * v - h, mx).rgb, c0);
        vec3 a = fetchCol(p - h, mx).rgb;
        vec3 b = fetchCol(p - v, mx).rgb;
        if (goH && goV && dot(a, vec3(0.30, 0.55, 0.15)) > l0 + 0.08 && dot(b, vec3(0.30, 0.55, 0.15)) > l0 + 0.08) {
          c0 = likeCol(a, b) ? a : fetchCol(p - h - v, mx).rgb;
          cleaned = true;
          break;
        }
      }
    }

    // 3. Isolated single-pixel speck cleaner (removes stray 1px aliasing dots without erasing Bayer dither!)
    if (!cleaned) {
      ivec2 q;
      int n = countLikes(p, mx, c0, q);
      if (n == 0) {
        vec3 nb[8];
        for (int i = 0; i < 8; i++) nb[i] = fetchCol(p + N8[i], mx).rgb;
        int kb = 0;
        int ib = 0;
        for (int i = 0; i < 8; i++) {
          if (likeCol(nb[i], c0)) continue;
          int cnt = 0;
          for (int j = 0; j < 8; j++) if (likeCol(nb[i], nb[j])) cnt++;
          if (cnt > kb) { kb = cnt; ib = i; }
        }
        float lum0 = dot(c0, vec3(0.30, 0.55, 0.15));
        float lum1 = dot(nb[ib], vec3(0.30, 0.55, 0.15));
        if (kb >= 4 && abs(lum0 - lum1) < 0.28) {
          c0 = nb[ib];
        }
      }
    }
  }

  if (uIsVfxPass == 1) {
    gl_FragDepth = rawDepth < 0.9999 ? rawDepth : 0.0001;
    fragColor = vec4(c0, center.a);
  } else {
    gl_FragDepth = rawDepth < 0.9999 ? rawDepth : 0.99985;
    fragColor = vec4(c0, center.a);
  }
}
`;

export interface PixelStylePipeline3D {
  render: (
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    config: PixelStylePrefs,
  ) => void;
  dispose: () => void;
}

export function createPixelStylePipeline3D(): PixelStylePipeline3D {
  let worldRT: THREE.WebGLRenderTarget | null = null;
  let styledRT: THREE.WebGLRenderTarget | null = null;
  let vfxRT: THREE.WebGLRenderTarget | null = null;
  let rtWidth = 0;
  let rtHeight = 0;
  let lastLayersBypass = true;

  const drawSize = new THREE.Vector2();
  const savedClearColor = new THREE.Color();

  const fsScene = new THREE.Scene();
  const fsCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const fsGeo = new THREE.PlaneGeometry(2, 2);

  const lookMat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: FULLSCREEN_VERT_GLSL3,
    fragmentShader: PIXEL_LOOK_FRAG_GLSL3,
    depthTest: false,
    depthWrite: false,
    transparent: false,
    uniforms: {
      tColor: { value: null },
      tDepth: { value: null },
      uResolution: { value: new THREE.Vector2(320, 180) },
      uNear: { value: 0.5 },
      uFar: { value: 22000 },
      uInvProj: { value: new THREE.Matrix4() },
      uDitherMode: { value: 1 },
      uOutlineMode: { value: 1 },
      uIsVfxPass: { value: 0 },
      uPal: { value: PALETTE_CACHE.natural.vecs },
      uPalCount: { value: PALETTE_CACHE.natural.count },
    },
  });

  const cleanBlitMat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: FULLSCREEN_VERT_GLSL3,
    fragmentShader: CLEAN_AND_BLIT_FRAG_GLSL3,
    depthTest: true,
    depthWrite: true,
    transparent: true,
    uniforms: {
      tStyled: { value: null },
      tDepth: { value: null },
      uResolution: { value: new THREE.Vector2(320, 180) },
      uEnableClean: { value: 1 },
      uIsVfxPass: { value: 0 },
    },
  });

  const vfxBlitMat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: FULLSCREEN_VERT_GLSL3,
    fragmentShader: CLEAN_AND_BLIT_FRAG_GLSL3,
    depthTest: true,
    depthWrite: false,
    transparent: true,
    uniforms: {
      tStyled: { value: null },
      tDepth: { value: null },
      uResolution: { value: new THREE.Vector2(320, 180) },
      uEnableClean: { value: 0 },
      uIsVfxPass: { value: 1 },
    },
  });

  const fsQuad = new THREE.Mesh(fsGeo, lookMat);
  fsQuad.frustumCulled = false;
  fsScene.add(fsQuad);

  const createDepthRT = (w: number, h: number, renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget => {
    const canHalfFloat =
      renderer.capabilities.isWebGL2 &&
      (renderer.extensions.has('EXT_color_buffer_half_float') ||
        renderer.extensions.has('EXT_color_buffer_float'));

    const depthTexture = new THREE.DepthTexture(w, h);
    depthTexture.format = THREE.DepthFormat;
    depthTexture.type = THREE.UnsignedIntType;
    depthTexture.minFilter = THREE.NearestFilter;
    depthTexture.magFilter = THREE.NearestFilter;

    return new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      type: canHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
      depthBuffer: true,
      stencilBuffer: false,
      depthTexture,
    });
  };

  const createColorOnlyRT = (w: number, h: number): THREE.WebGLRenderTarget =>
    new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: false,
      stencilBuffer: false,
    });

  const disposeTargets = (): void => {
    if (worldRT) {
      worldRT.depthTexture?.dispose();
      worldRT.dispose();
      worldRT = null;
    }
    if (styledRT) {
      styledRT.dispose();
      styledRT = null;
    }
    if (vfxRT) {
      vfxRT.depthTexture?.dispose();
      vfxRT.dispose();
      vfxRT = null;
    }
    rtWidth = 0;
    rtHeight = 0;
  };

  const ensureTargets = (
    renderer: THREE.WebGLRenderer,
    w: number,
    h: number,
    needWorld: boolean,
    needVfx: boolean,
  ): void => {
    if (rtWidth !== w || rtHeight !== h) {
      disposeTargets();
      rtWidth = w;
      rtHeight = h;
    }
    if (needWorld && !worldRT) {
      worldRT = createDepthRT(w, h, renderer);
    }
    if ((needWorld || needVfx) && !styledRT) {
      styledRT = createColorOnlyRT(w, h);
    }
    if (needVfx && !vfxRT) {
      vfxRT = createDepthRT(w, h, renderer);
    }
  };

  const render = (
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    config: PixelStylePrefs,
  ): void => {
    const isWebGL2 = renderer.capabilities.isWebGL2;
    const isOff = !isWebGL2 || config.preset === 'off' || !hasAnyPixelStyleTarget(config.targets);

    if (isOff) {
      if (!lastLayersBypass) {
        syncPixelStyleLayers3D(scene, {
          ...config,
          preset: 'off',
        });
        disposeTargets();
        lastLayersBypass = true;
      }
      camera.layers.set(LAYER_NATIVE);
      renderer.render(scene, camera);
      return;
    }

    lastLayersBypass = false;
    const { hasStylizedWorld, hasStylizedVfx, bypass } = syncPixelStyleLayers3D(scene, config);

    if (bypass) {
      camera.layers.set(LAYER_NATIVE);
      renderer.render(scene, camera);
      return;
    }

    renderer.getDrawingBufferSize(drawSize);
    const dpr = renderer.getPixelRatio();
    const { width: lowW, height: lowH } = computeArtPixelResolution(
      drawSize.x,
      drawSize.y,
      dpr,
      config.pixelScale,
    );
    ensureTargets(renderer, lowW, lowH, hasStylizedWorld, hasStylizedVfx);

    camera.updateMatrixWorld();
    const prevAutoClear = renderer.autoClear;
    const savedBg = scene.background;
    renderer.getClearColor(savedClearColor);
    const savedClearAlpha = renderer.getClearAlpha();

    const ditherIdx = DITHER_MODE_INDEX[config.ditherMode] ?? 1;
    const outlineIdx = OUTLINE_MODE_INDEX[config.outlineMode] ?? 1;
    const palPack = PALETTE_CACHE[config.ditherMode] ?? PALETTE_CACHE.natural;

    try {
      // Clear final screen backbuffer once with scene sky background
      renderer.setRenderTarget(null);
      if (savedBg && (savedBg as THREE.Color).isColor) {
        renderer.setClearColor(savedBg as THREE.Color, 1);
      } else {
        renderer.setClearColor(savedClearColor, 1);
      }
      renderer.autoClear = false;
      renderer.clear(true, true, true);

      // PASS 1 + 2A (PixelLook) + 2B (Ink-Studio CLEAN_FS + hardware gl_FragDepth blit)
      if (hasStylizedWorld && worldRT && styledRT) {
        scene.background = config.targets.sky ? savedBg : null;
        renderer.setRenderTarget(worldRT);
        if (config.targets.sky && savedBg && (savedBg as THREE.Color).isColor) {
          renderer.setClearColor(savedBg as THREE.Color, 1);
        } else {
          renderer.setClearColor(0x000000, 0);
        }
        renderer.clear(true, true, false);
        camera.layers.set(LAYER_STYLIZED_WORLD);
        renderer.render(scene, camera);

        // Stage 2A: Resolve PixelLook (Contact AO + Directional Part Lines + Curated Palette Matching) into low-res styledRT
        renderer.setRenderTarget(styledRT);
        renderer.setClearColor(0x000000, 0);
        renderer.clear(true, false, false);
        lookMat.uniforms.tColor.value = worldRT.texture;
        lookMat.uniforms.tDepth.value = worldRT.depthTexture;
        lookMat.uniforms.uResolution.value.set(lowW, lowH);
        lookMat.uniforms.uNear.value = camera.near;
        lookMat.uniforms.uFar.value = camera.far;
        lookMat.uniforms.uInvProj.value.copy(camera.projectionMatrixInverse);
        lookMat.uniforms.uDitherMode.value = ditherIdx;
        lookMat.uniforms.uOutlineMode.value = outlineIdx;
        lookMat.uniforms.uIsVfxPass.value = 0;
        lookMat.uniforms.uPal.value = palPack.vecs;
        lookMat.uniforms.uPalCount.value = palPack.count;
        fsQuad.material = lookMat;
        renderer.render(fsScene, fsCamera);

        // Stage 2B: Ink-Studio CLEAN_FS (morphological speck & L-corner line cleanup) + hardware gl_FragDepth writeback to screen!
        renderer.setRenderTarget(null);
        cleanBlitMat.uniforms.tStyled.value = styledRT.texture;
        cleanBlitMat.uniforms.tDepth.value = worldRT.depthTexture;
        cleanBlitMat.uniforms.uResolution.value.set(lowW, lowH);
        cleanBlitMat.uniforms.uEnableClean.value = config.ditherMode !== 'off' ? 1 : 0;
        fsQuad.material = cleanBlitMat;
        renderer.render(fsScene, fsCamera);
      }

      // PASS 3: Crisp Native Layer 0 (untoggled categories + crisp 2D Pokémon sprites & NPCs!)
      scene.background = null;
      renderer.setRenderTarget(null);
      camera.layers.set(LAYER_NATIVE);
      renderer.render(scene, camera);

      // PASS 4: Stylized Pixel VFX Layer 2 (depth-tested against merged screen depth buffer!)
      if (hasStylizedVfx && vfxRT && styledRT) {
        scene.background = null;
        renderer.setRenderTarget(vfxRT);
        renderer.setClearColor(0x000000, 0);
        renderer.clear(true, true, false);
        camera.layers.set(LAYER_STYLIZED_VFX);
        renderer.render(scene, camera);

        renderer.setRenderTarget(styledRT);
        renderer.setClearColor(0x000000, 0);
        renderer.clear(true, false, false);
        lookMat.uniforms.tColor.value = vfxRT.texture;
        lookMat.uniforms.tDepth.value = vfxRT.depthTexture;
        lookMat.uniforms.uResolution.value.set(lowW, lowH);
        lookMat.uniforms.uNear.value = camera.near;
        lookMat.uniforms.uFar.value = camera.far;
        lookMat.uniforms.uInvProj.value.copy(camera.projectionMatrixInverse);
        lookMat.uniforms.uDitherMode.value = ditherIdx;
        lookMat.uniforms.uOutlineMode.value = 0;
        lookMat.uniforms.uIsVfxPass.value = 1;
        lookMat.uniforms.uPal.value = palPack.vecs;
        lookMat.uniforms.uPalCount.value = palPack.count;
        fsQuad.material = lookMat;
        renderer.render(fsScene, fsCamera);

        renderer.setRenderTarget(null);
        vfxBlitMat.uniforms.tStyled.value = styledRT.texture;
        vfxBlitMat.uniforms.tDepth.value = vfxRT.depthTexture;
        vfxBlitMat.uniforms.uResolution.value.set(lowW, lowH);
        fsQuad.material = vfxBlitMat;
        renderer.render(fsScene, fsCamera);
      }
    } finally {
      scene.background = savedBg;
      camera.layers.set(LAYER_NATIVE);
      renderer.setRenderTarget(null);
      renderer.setClearColor(savedClearColor, savedClearAlpha);
      renderer.autoClear = prevAutoClear;
    }
  };

  const dispose = (): void => {
    disposeTargets();
    fsGeo.dispose();
    lookMat.dispose();
    cleanBlitMat.dispose();
    vfxBlitMat.dispose();
  };

  return { render, dispose };
}
