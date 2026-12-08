import * as THREE from 'three';
import {
  hasAnyPixelStyleTarget,
  type PixelDitherStyleId,
  type PixelOutlineMode,
  type PixelStyleCategory,
  type PixelStylePrefs,
} from '../types/pet';
import {
  createCinemaOpticsPost3D,
  type CinemaOpticsConfig,
  type CinemaOpticsPost3D,
} from './cinemaOpticsPost3D';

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
  movedOut?: THREE.Object3D[],
): { hasStylizedWorld: boolean; hasStylizedVfx: boolean; bypass: boolean } {
  const isOff = config.preset === 'off' || !hasAnyPixelStyleTarget(config.targets);
  let hasStylizedWorld = false;
  let hasStylizedVfx = false;
  if (movedOut) movedOut.length = 0;

  const walk = (
    node: THREE.Object3D,
    inheritedCat: PixelStyleCategory | null,
    depth: number,
    ancestorVisible: boolean,
  ): void => {
    if ((node as THREE.Light).isLight) {
      node.layers.enableAll();
      const shadowCam = (node as THREE.DirectionalLight).shadow?.camera;
      if (shadowCam) shadowCam.layers.enableAll();
    } else if (depth > 0) {
      const nodeVisible = ancestorVisible && node.visible;
      if (node.userData.pixelStyleAlwaysNative === true) {
        node.layers.set(LAYER_NATIVE);
        for (let i = 0; i < node.children.length; i++) {
          walk(node.children[i], inheritedCat, depth + 1, nodeVisible);
        }
        return;
      }
      const explicitCat = node.userData[PIXEL_STYLE_CAT_KEY] as PixelStyleCategory | undefined;
      const effectiveCat: PixelStyleCategory = explicitCat ?? inheritedCat ?? 'vfx';

      if (isOff || !config.targets[effectiveCat]) {
        node.layers.set(LAYER_NATIVE);
      } else if (effectiveCat === 'vfx') {
        node.layers.set(LAYER_STYLIZED_VFX);
        if (movedOut) movedOut.push(node);
        // Only trigger the 3-pass VFX render target pipeline when an actual visible renderable VFX object exists!
        if (
          nodeVisible &&
          ((node as THREE.Mesh).isMesh ||
            (node as THREE.Points).isPoints ||
            (node as THREE.Line).isLine ||
            (node as THREE.Sprite).isSprite)
        ) {
          hasStylizedVfx = true;
        }
      } else {
        node.layers.set(LAYER_STYLIZED_WORLD);
        if (movedOut) movedOut.push(node);
        hasStylizedWorld = true;
      }

      for (let i = 0; i < node.children.length; i++) {
        walk(node.children[i], effectiveCat, depth + 1, nodeVisible);
      }
      return;
    }

    const nextVisible = depth === 0 ? node.visible : ancestorVisible && node.visible;
    for (let i = 0; i < node.children.length; i++) {
      walk(node.children[i], inheritedCat, depth + 1, nextVisible);
    }
  };

  walk(scene, null, 0, true);

  return {
    hasStylizedWorld,
    hasStylizedVfx,
    bypass: isOff || (!hasStylizedWorld && !hasStylizedVfx),
  };
}

/**
 * Restores all temporarily routed stylized meshes back onto `LAYER_NATIVE (0)` immediately
 * after rendering so default `THREE.Raycaster` ground/wall/furniture probes always hit 100% of geometry.
 */
export function restorePixelStyleLayers3D(movedNodes: THREE.Object3D[]): void {
  for (let i = 0; i < movedNodes.length; i++) {
    movedNodes[i].layers.set(LAYER_NATIVE);
  }
  movedNodes.length = 0;
}

const FULLSCREEN_VERT_GLSL3 = /* glsl */ `
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

/**
 * STAGE A — Inkwell-Rebirth Velvety Pixel Look Resolve (runs at low Art-Pixel resolution `lowW x lowH`):
 * 1. Exact linear -> sRGB conversion
 * 2. 8-Tap Ink-Studio Contact Ambient Occlusion (`u_ao` cool indigo shade in corners & foliage interiors!)
 * 3. Self-Colored Second-Difference Silhouettes (NO harsh black scribble inside trees! Soft colored ramp step!)
 * 4. Depth-Reconstructed 90-deg Convex Highlight & Concave Crease (buildings, roofs, fountains, curbs!)
 * 5. Hue-Preserving Inkwell-Rebirth Ramp Quantization (ELIMINATES neon-cyan patches on snow/grey terrain
 *    and harsh checkerboard slabs on sky while keeping velvety cool-indigo shadow -> sunlit-cream ramps!)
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

float bayer2x2(ivec2 p) {
  int idx = (p.x & 1) + ((p.y & 1) << 1);
  // 0, 2, 3, 1 -> tight classic diagonal pixel-art seam (NEVER sparse 4x4 grid bricks!)
  float v = idx == 0 ? 0.0 : idx == 1 ? 2.0 : idx == 2 ? 3.0 : 1.0;
  return (v + 0.5) / 4.0 - 0.5;
}

vec3 rgbToHsv(vec3 c) {
  vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
  vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
  float d = q.x - min(q.w, q.y);
  float e = 1.0e-5;
  return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x);
}

vec3 hsvToRgb(vec3 c) {
  vec3 p = abs(fract(c.xxx + vec3(1.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0);
  return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y);
}

/**
 * Inkwell-Rebirth Velvety Painterly Ramp Quantizer:
 * - Preserves 100% smooth Hue & Saturation (ZERO hard-snapped teal kidney-bean puddles or cyan stains on terrain!)
 * - Clean stepped luminance bands (ditherWidth=0 in Natural mode -> ZERO giant sparse 4x4 brick dots, matching Frozen Angel!)
 * - Shadows cool smoothly toward Inkwell indigo (#181a38), highlights warm toward sunlit cream (#fff1b6)
 */
vec3 inkwellRampQuantize(
  vec3 srgb,
  ivec2 p,
  float lumaSteps,
  float ditherWidth,
  float coolShadowStr,
  float warmHiStr,
  float satBoost
) {
  vec3 hsv = rgbToHsv(srgb);

  // Gentle saturation boost ONLY on chromatic materials (keeps snow, stone & fog clean and neutral!)
  float chromaMask = smoothstep(0.08, 0.24, hsv.y);
  float sat = clamp(hsv.y * mix(1.0, satBoost, chromaMask), 0.0, 1.0);

  // Quantize Value cleanly (ditherWidth <= 0 -> pure crisp Inkwell cel-pixel bands; > 0 -> tight 2x2 classic seam only!)
  float vScaled = hsv.z * lumaSteps;
  float vBase = floor(vScaled);
  float vFrac = vScaled - vBase;
  float th = ditherWidth > 0.001 ? bayer2x2(p) * ditherWidth : 0.0;
  float stepUp = step(0.5 + th, vFrac);
  float qVal = clamp((vBase + stepUp) / lumaSteps, 0.0, 1.0);

  vec3 col = hsvToRgb(vec3(hsv.x, sat, qVal));

  // Inkwell Rebirth signature warm-sun / cool-indigo shadow grade
  float shMask = 1.0 - smoothstep(0.12, 0.48, qVal);
  vec3 indigoSh = vec3(0.095, 0.09, 0.21);
  col = mix(col, mix(col * vec3(0.78, 0.85, 1.16), indigoSh, 0.30), shMask * coolShadowStr);

  float hiMask = smoothstep(0.64, 0.96, qVal);
  vec3 creamHi = vec3(1.0, 0.96, 0.78);
  col = mix(col, mix(col, creamHi, 0.20), hiMask * warmHiStr * (0.35 + 0.65 * chromaMask));

  return clamp(col, 0.0, 1.0);
}

vec3 applyStylePalette(vec3 srgb, ivec2 p, int mode) {
  if (mode == 0) return srgb; // off

  if (mode == 1) {
    // Natural · Inkwell Rebirth Painterly: clean velvety 10-band tone ramp, ZERO Bayer brick grids or hue-jump puddles!
    return inkwellRampQuantize(srgb, p, 10.0, 0.0, 0.48, 0.38, 1.14);
  }

  if (mode == 2) {
    // GBA · Crisp 7-band Indie Pixel Art: subtle tight 2x2 seam dither, punchier contrast, zero sparse bricks!
    return inkwellRampQuantize(srgb, p, 7.0, 0.20, 0.58, 0.46, 1.22);
  }

  if (mode == 3) {
    // GBC · Classic 4-level Pocket Olive/Emerald Cartridge
    float th = bayer2x2(p);
    float luma = clamp(dot(srgb, vec3(0.299, 0.587, 0.114)) + th * 0.14, 0.0, 1.0);
    vec3 c0 = vec3(0.06, 0.11, 0.09);
    vec3 c1 = vec3(0.19, 0.36, 0.24);
    vec3 c2 = vec3(0.54, 0.72, 0.40);
    vec3 c3 = vec3(0.91, 0.96, 0.78);
    vec3 pal = luma < 0.26 ? c0 : luma < 0.52 ? c1 : luma < 0.78 ? c2 : c3;
    return mix(pal, floor(srgb * 5.0 + 0.5) / 5.0, 0.16);
  }

  if (mode == 4) {
    // Ink Wash (水墨丹青): clean 5-tone rice-paper & sumi ink + muted chromatic accents
    float luma = dot(srgb, vec3(0.299, 0.587, 0.114));
    float chroma = max(max(srgb.r, srgb.g), srgb.b) - min(min(srgb.r, srgb.g), srgb.b);
    float qLuma = clamp(floor(luma * 5.0 + 0.5) / 5.0, 0.0, 1.0);
    vec3 inkCol = mix(vec3(0.085, 0.085, 0.125), vec3(0.96, 0.94, 0.88), qLuma);
    float accentMask = smoothstep(0.22, 0.54, chroma);
    vec3 qTint = inkwellRampQuantize(srgb, p, 6.0, 0.0, 0.30, 0.28, 1.12);
    return mix(inkCol, mix(inkCol, qTint, 0.65), accentMask);
  }

  // mode == 5: Neon Synthwave Pixel
  vec3 neonBase = inkwellRampQuantize(srgb, p, 7.0, 0.16, 0.82, 0.32, 1.38);
  float luma = dot(neonBase, vec3(0.299, 0.587, 0.114));
  return clamp(mix(vec3(0.08, 0.04, 0.19), neonBase * vec3(1.06, 0.95, 1.16), smoothstep(0.05, 0.88, luma)), 0.0, 1.0);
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
    float distFade = 1.0 - smoothstep(78.0, 210.0, cDist);

    // 1. Ink-Studio 8-Tap Contact AO (soft velvety depth-pocket shading in corners & foliage interiors!)
    if (distFade > 0.01) {
      float occ = 0.0;
      float aoRange = max(0.85, cDist * 0.048);
      for (int i = 0; i < 8; i++) {
        float nbD = fetchLinDepth(p + AOT[i], mx);
        float dd = (cDist - nbD) / aoRange;
        if (dd > 0.14 && dd < 2.6) occ += min(1.0, dd);
      }
      float aoAmt = clamp(occ / 4.8, 0.0, 1.0) * 0.28 * distFade;
      srgb = mix(srgb, srgb * vec3(0.46, 0.52, 0.74), aoAmt);
    }

    // 2. Inkwell-Rebirth Self-Colored Outlines & 90-deg Structural Creases
    // (Threshold tuned so individual leaves inside a tree stay velvety & cohesive — ZERO harsh black scribble!)
    if (uOutlineMode > 0 && distFade > 0.01) {
      float dL  = fetchLinDepth(p + ivec2(-1,  0), mx);
      float dR  = fetchLinDepth(p + ivec2( 1,  0), mx);
      float dU  = fetchLinDepth(p + ivec2( 0,  1), mx);
      float dD  = fetchLinDepth(p + ivec2( 0, -1), mx);
      float dL2 = fetchLinDepth(p + ivec2(-2,  0), mx);
      float dR2 = fetchLinDepth(p + ivec2( 2,  0), mx);
      float dU2 = fetchLinDepth(p + ivec2( 0,  2), mx);
      float dD2 = fetchLinDepth(p + ivec2( 0, -2), mx);

      // Second-difference silhouette jump (zero false lines on receding floors or gentle hills!)
      float sx = (min(dL + dR, dL2 + dR2) - 2.0 * cDist) / max(cDist, 2.2);
      float sy = (min(dU + dD, dU2 + dD2) - 2.0 * cDist) / max(cDist, 2.2);
      float sMax = max(sx, sy);

      // Higher threshold ignores tiny 0.25m leaf-to-leaf overlaps inside a tree while catching true object silhouettes!
      float lineGap = uOutlineMode == 2 ? 0.16 : 0.24;
      bool drewOutline = false;

      if (sMax > lineGap) {
        bool litSide = sx >= sy ? (dL > dR) : (dU > dD);
        if (litSide && uOutlineMode == 1) {
          // Soft sunlit rim on upper/left silhouette (Ink Studio anti-pillow-shading rule!)
          srgb = clamp(srgb * 1.15 + vec3(0.04, 0.035, 0.01), 0.0, 1.0);
        } else {
          // Self-colored darker ramp outline (deep umber on gold, deep pine-teal on green, indigo on stone — NEVER dead black!)
          float inkStr = uOutlineMode == 2 ? 0.72 : 0.56;
          vec3 selfDark = srgb * vec3(0.36, 0.40, 0.52);
          vec3 inkTint = mix(selfDark, vec3(0.09, 0.08, 0.17), 0.38);
          srgb = mix(srgb, inkTint, inkStr * distFade);
          drewOutline = true;
        }
      }

      // 90-deg Architectural Creases (warm sunlit convex roof/wall ridges + subtle colored concave creases)
      if (!drewOutline && cDist < 95.0) {
        float nearFade = 1.0 - smoothstep(42.0, 95.0, cDist);
        vec3 vC = viewPosFromDepth(snappedUv, rawDepth);
        vec3 nC = reconstructNormal(snappedUv, texel, vC);
        float convexE = 0.0;
        float concaveE = 0.0;

        vec2 uvR = snappedUv + vec2(texel.x, 0.0);
        float rawDR = texelFetch(tDepth, clamp(p + ivec2(1, 0), ivec2(0), mx), 0).r;
        if (abs(dR - cDist) / max(cDist, 1.8) < 0.09 && rawDR < 0.9998) {
          vec3 vR = viewPosFromDepth(uvR, rawDR);
          vec3 nR = reconstructNormal(uvR, texel, vR);
          float bend = 1.0 - max(0.0, dot(nC, nR));
          if (bend > 0.34) {
            float signDir = dot(nC, normalize(vR - vC + vec3(1e-5)));
            float e = clamp((bend - 0.34) * 2.4, 0.0, 1.0) * nearFade;
            if (signDir < -0.18) convexE = max(convexE, e);
            else if (signDir > 0.18) concaveE = max(concaveE, e);
          }
        }
        vec2 uvU = snappedUv + vec2(0.0, texel.y);
        float rawDU = texelFetch(tDepth, clamp(p + ivec2(0, 1), ivec2(0), mx), 0).r;
        if (abs(dU - cDist) / max(cDist, 1.8) < 0.09 && rawDU < 0.9998) {
          vec3 vU = viewPosFromDepth(uvU, rawDU);
          vec3 nU = reconstructNormal(uvU, texel, vU);
          float bend = 1.0 - max(0.0, dot(nC, nU));
          if (bend > 0.34) {
            float signDir = dot(nC, normalize(vU - vC + vec3(1e-5)));
            float e = clamp((bend - 0.34) * 2.4, 0.0, 1.0) * nearFade;
            if (signDir < -0.18) convexE = max(convexE, e);
            else if (signDir > 0.18) concaveE = max(concaveE, e);
          }
        }

        if (concaveE > 0.01) {
          vec3 selfCrease = mix(srgb * vec3(0.42, 0.45, 0.58), vec3(0.10, 0.09, 0.18), 0.32);
          srgb = mix(srgb, selfCrease, concaveE * (uOutlineMode == 2 ? 0.58 : 0.42));
        } else if (convexE > 0.01) {
          float hiStr = uOutlineMode == 2 ? 0.38 : 0.28;
          vec3 rimTint = uDitherMode == 5 ? vec3(0.45, 0.92, 1.0) : vec3(1.0, 0.96, 0.80);
          srgb = mix(srgb, clamp(srgb * 1.28 + rimTint * 0.18, 0.0, 1.0), convexE * hiStr);
        }
      }
    }
  }

  if (uIsVfxPass == 1) {
    // Crisp 16/32-bit Pixel-Art VFX Sprite Post-Process:
    // Turns clusters of small 3D orbs/splats into razor-sharp, color-outlined pixel-art effects!
    if (rawCol.a < 0.16) {
      fragColor = vec4(0.0);
      return;
    }

    float aL = texelFetch(tColor, clamp(p + ivec2(-1,  0), ivec2(0), mx), 0).a;
    float aR = texelFetch(tColor, clamp(p + ivec2( 1,  0), ivec2(0), mx), 0).a;
    float aU = texelFetch(tColor, clamp(p + ivec2( 0,  1), ivec2(0), mx), 0).a;
    float aD = texelFetch(tColor, clamp(p + ivec2( 0, -1), ivec2(0), mx), 0).a;
    float minNbA = min(min(aL, aR), min(aU, aD));

    // Punchy stepped cel-pixel color bands for glowing VFX (retaining exact GBC/Ink/Neon when selected)
    if (uDitherMode == 1 || uDitherMode == 2) {
      srgb = inkwellRampQuantize(srgb, p, uDitherMode == 2 ? 5.0 : 6.0, uDitherMode == 2 ? 0.16 : 0.08, 0.24, 0.42, 1.24);
    } else {
      srgb = applyStylePalette(srgb, p, uDitherMode);
    }

    // 1-pixel self-colored pixel-art sprite outline around solid 3D silhouettes & overlapping orbs
    // (softly attenuated for low-alpha vapor/glow edges so translucent mist NEVER gets hard cardboard sticker borders!)
    if (uOutlineMode > 0) {
      bool isOuterEdge = rawCol.a >= 0.46 && minNbA < 0.16;
      bool isInnerOrbSeam = false;
      if (!isOuterEdge && rawDepth < 0.9998) {
        float cDist = linearizeDepth(rawDepth);
        float dL = fetchLinDepth(p + ivec2(-1,  0), mx);
        float dR = fetchLinDepth(p + ivec2( 1,  0), mx);
        float dU = fetchLinDepth(p + ivec2( 0,  1), mx);
        float dD = fetchLinDepth(p + ivec2( 0, -1), mx);
        // Only crease genuinely separated foreground/background orb clusters so beads in one flame puff fuse smoothly!
        float jumpR = (dR - cDist) / max(cDist, 1.5);
        float jumpD = (dD - cDist) / max(cDist, 1.5);
        float jumpL = (dL - cDist) / max(cDist, 1.5);
        float jumpU = (dU - cDist) / max(cDist, 1.5);
        isInnerOrbSeam = max(max(jumpR, jumpD), max(jumpL, jumpU)) > (uOutlineMode == 2 ? 0.14 : 0.2);
      }

      if (isOuterEdge) {
        float edgeWeight = smoothstep(0.42, 0.78, rawCol.a);
        bool litEdge = (aL < 0.16 || aU < 0.16) && !(aR < 0.16 || aD < 0.16);
        if (litEdge && uOutlineMode == 1) {
          srgb = clamp(srgb * (1.0 + 0.14 * edgeWeight) + vec3(0.05, 0.04, 0.02) * edgeWeight, 0.0, 1.0);
        } else {
          float inkStr = (uOutlineMode == 2 ? 0.78 : 0.62) * edgeWeight;
          vec3 deepSelf = srgb * vec3(0.32, 0.26, 0.40);
          vec3 inkTint = mix(deepSelf, vec3(0.09, 0.06, 0.16), 0.36);
          srgb = mix(srgb, inkTint, inkStr);
        }
      } else if (isInnerOrbSeam) {
        vec3 crease = srgb * vec3(0.48, 0.44, 0.58);
        srgb = mix(srgb, crease, uOutlineMode == 2 ? 0.44 : 0.28);
      }
    }

    // Crisp 2-tier stepped pixel-art alpha (eliminates soft muddy Gaussian fog!)
    float qAlpha = rawCol.a >= 0.48 ? 1.0 : 0.76;
    fragColor = vec4(srgb, qAlpha);
    return;
  }

  srgb = applyStylePalette(srgb, p, uDitherMode);
  fragColor = vec4(srgb, rawCol.a);
}
`;

/**
 * STAGE B — Ink-Studio `CLEAN_FS` Morphological Pixel-Art Cleaner + Hardware `gl_FragDepth` Blit to Screen!
 */
const CLEAN_AND_BLIT_FRAG_GLSL3 = /* glsl */ `
precision highp float;
precision highp sampler2D;

uniform sampler2D tStyled;
uniform sampler2D tDepth;
uniform vec2 uResolution;
uniform int uEnableClean;
uniform int uIsVfxPass;
uniform int uOutputLinear;

in vec2 vUv;
out vec4 fragColor;

vec3 srgbToLinear(vec3 c) {
  c = clamp(c, vec3(0.0), vec3(1.0));
  vec3 lo = c / 12.92;
  vec3 hi = pow((c + 0.055) / 1.055, vec3(2.4));
  return mix(lo, hi, step(vec3(0.04045), c));
}

const ivec2 N8[8] = ivec2[8](
  ivec2(-1, 0), ivec2(1, 0), ivec2(0, -1), ivec2(0, 1),
  ivec2(-1, -1), ivec2(1, -1), ivec2(-1, 1), ivec2(1, 1)
);

bool likeCol(vec3 a, vec3 b) {
  vec3 d = abs(a - b);
  return max(d.r, max(d.g, d.b)) < 0.015;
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

  if (uIsVfxPass == 0 && uEnableClean > 0 && rawDepth < 0.9998) {
    bool cleaned = false;

    // 1. Straight-edge 1px kink removal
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

    // 2. Dark outline L-corner "double pixel" thinning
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

    // 3. Isolated single-pixel speck cleaner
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

  vec3 outCol = uOutputLinear == 1 ? srgbToLinear(c0) : c0;

  if (uIsVfxPass == 1) {
    gl_FragDepth = rawDepth < 0.9999 ? rawDepth : 0.0001;
    fragColor = vec4(outCol, center.a);
  } else {
    gl_FragDepth = rawDepth < 0.9999 ? rawDepth : 0.99985;
    // Opaque geometry behind semi-transparent water/glass in worldRT must composite solidly at alpha 1.0!
    fragColor = vec4(outCol, rawDepth < 0.9998 ? 1.0 : center.a);
  }
}
`;

export interface PixelStylePipeline3D {
  render: (
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    config: PixelStylePrefs,
    cinemaOptics?: CinemaOpticsConfig | null,
  ) => void;
  invalidateTargets: () => void;
  dispose: () => void;
}

export function createPixelStylePipeline3D(): PixelStylePipeline3D {
  let worldRT: THREE.WebGLRenderTarget | null = null;
  let styledRT: THREE.WebGLRenderTarget | null = null;
  let vfxRT: THREE.WebGLRenderTarget | null = null;
  let cinemaPost: CinemaOpticsPost3D | null = null;
  let lastCinemaEnabled = false;
  let rtWidth = 0;
  let rtHeight = 0;
  let lastLayersBypass = true;

  const drawSize = new THREE.Vector2();
  const savedClearColor = new THREE.Color();
  const movedNodes: THREE.Object3D[] = [];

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
      uOutputLinear: { value: 0 },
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
      uOutputLinear: { value: 0 },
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
    cinemaPost?.invalidateTargets();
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
    cinemaOptics?: CinemaOpticsConfig | null,
  ): void => {
    const isWebGL2 = renderer.capabilities.isWebGL2;
    const useCinema = Boolean(isWebGL2 && cinemaOptics?.enabled);
    if (!useCinema && lastCinemaEnabled) {
      cinemaPost?.invalidateTargets();
      lastCinemaEnabled = false;
    }
    if (useCinema) {
      lastCinemaEnabled = true;
      if (!cinemaPost) cinemaPost = createCinemaOpticsPost3D();
    }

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
      if (useCinema && cinemaPost && cinemaOptics) {
        renderer.getDrawingBufferSize(drawSize);
        const cinemaRT = cinemaPost.prepareSceneTarget(renderer, drawSize.x, drawSize.y);
        const prevAutoClear = renderer.autoClear;
        try {
          renderer.setRenderTarget(cinemaRT);
          renderer.autoClear = true;
          renderer.render(scene, camera);
          renderer.autoClear = false;
          cinemaPost.compositeToScreen(renderer, camera, cinemaOptics);
        } finally {
          renderer.setRenderTarget(null);
          renderer.autoClear = prevAutoClear;
        }
      } else {
        renderer.render(scene, camera);
      }
      return;
    }

    lastLayersBypass = false;
    const { hasStylizedWorld, hasStylizedVfx, bypass } = syncPixelStyleLayers3D(scene, config, movedNodes);

    if (bypass) {
      restorePixelStyleLayers3D(movedNodes);
      camera.layers.set(LAYER_NATIVE);
      if (useCinema && cinemaPost && cinemaOptics) {
        renderer.getDrawingBufferSize(drawSize);
        const cinemaRT = cinemaPost.prepareSceneTarget(renderer, drawSize.x, drawSize.y);
        const prevAutoClear = renderer.autoClear;
        try {
          renderer.setRenderTarget(cinemaRT);
          renderer.autoClear = true;
          renderer.render(scene, camera);
          renderer.autoClear = false;
          cinemaPost.compositeToScreen(renderer, camera, cinemaOptics);
        } finally {
          renderer.setRenderTarget(null);
          renderer.autoClear = prevAutoClear;
        }
      } else {
        renderer.render(scene, camera);
      }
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
    const compositeTarget =
      useCinema && cinemaPost ? cinemaPost.prepareSceneTarget(renderer, drawSize.x, drawSize.y) : null;
    const outputLinearFlag = compositeTarget ? 1 : 0;

    camera.updateMatrixWorld();
    const prevAutoClear = renderer.autoClear;
    const savedBg = scene.background;
    renderer.getClearColor(savedClearColor);
    const savedClearAlpha = renderer.getClearAlpha();

    const ditherIdx = DITHER_MODE_INDEX[config.ditherMode] ?? 1;
    const outlineIdx = OUTLINE_MODE_INDEX[config.outlineMode] ?? 1;

    try {
      renderer.setRenderTarget(compositeTarget);
      if (savedBg && (savedBg as THREE.Color).isColor) {
        renderer.setClearColor(savedBg as THREE.Color, 1);
      } else {
        renderer.setClearColor(savedClearColor, 1);
      }
      renderer.autoClear = false;
      renderer.clear(true, true, true);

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
        fsQuad.material = lookMat;
        renderer.render(fsScene, fsCamera);

        renderer.setRenderTarget(compositeTarget);
        cleanBlitMat.uniforms.tStyled.value = styledRT.texture;
        cleanBlitMat.uniforms.tDepth.value = worldRT.depthTexture;
        cleanBlitMat.uniforms.uResolution.value.set(lowW, lowH);
        cleanBlitMat.uniforms.uEnableClean.value = config.ditherMode !== 'off' ? 1 : 0;
        cleanBlitMat.uniforms.uOutputLinear.value = outputLinearFlag;
        fsQuad.material = cleanBlitMat;
        renderer.render(fsScene, fsCamera);
      }

      scene.background = null;
      renderer.setRenderTarget(compositeTarget);
      camera.layers.set(LAYER_NATIVE);
      renderer.render(scene, camera);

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
        lookMat.uniforms.uOutlineMode.value = outlineIdx;
        lookMat.uniforms.uIsVfxPass.value = 1;
        fsQuad.material = lookMat;
        renderer.render(fsScene, fsCamera);

        renderer.setRenderTarget(compositeTarget);
        vfxBlitMat.uniforms.tStyled.value = styledRT.texture;
        vfxBlitMat.uniforms.tDepth.value = vfxRT.depthTexture;
        vfxBlitMat.uniforms.uResolution.value.set(lowW, lowH);
        vfxBlitMat.uniforms.uOutputLinear.value = outputLinearFlag;
        fsQuad.material = vfxBlitMat;
        renderer.render(fsScene, fsCamera);
      }

      if (useCinema && cinemaPost && cinemaOptics && compositeTarget) {
        cinemaPost.compositeToScreen(renderer, camera, cinemaOptics);
      }
    } finally {
      restorePixelStyleLayers3D(movedNodes);
      scene.background = savedBg;
      camera.layers.set(LAYER_NATIVE);
      renderer.setRenderTarget(null);
      renderer.setClearColor(savedClearColor, savedClearAlpha);
      renderer.autoClear = prevAutoClear;
    }
  };

  const dispose = (): void => {
    disposeTargets();
    cinemaPost?.dispose();
    cinemaPost = null;
    fsGeo.dispose();
    lookMat.dispose();
    cleanBlitMat.dispose();
    vfxBlitMat.dispose();
  };

  return { render, invalidateTargets: disposeTargets, dispose };
}
