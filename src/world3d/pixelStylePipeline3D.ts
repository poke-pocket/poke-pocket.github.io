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
 * DPR-normalized Art-Pixel divisors so 1x..4x deliver authentic, tactile
 * Ink-Studio / GBA pixel grids regardless of Retina 2x or standard 1x displays:
 * - 1x: subtle crisp retro (~1.45 CSS px per art-pixel)
 * - 2x: sweet-spot Ink-Studio Art-Pixel (~2.35 CSS px per art-pixel -> ~612x350 on 1440x820)
 * - 3x: chunky A Short Hike / diorama pixels (~3.35 CSS px per art-pixel -> ~430x245)
 * - 4x: bold cartridge pixel grid (~4.5 CSS px per art-pixel -> ~320x182)
 */
const ART_PIXEL_CSS_DIVISOR: Record<1 | 2 | 3 | 4, number> = {
  1: 1.45,
  2: 2.35,
  3: 3.35,
  4: 4.5,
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
  const div = ART_PIXEL_CSS_DIVISOR[pixelScale] ?? 2.35;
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
      // Top-level untagged dynamic objects (combat projectiles, shockwaves, loot orbs, Poké Balls) default to 'vfx'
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

const COMPOSITE_VERT_GLSL3 = /* glsl */ `
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const COMPOSITE_FRAG_GLSL3 = /* glsl */ `
precision highp float;
precision highp sampler2D;

uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform vec2 uResolution;
uniform float uNear;
uniform float uFar;
uniform mat4 uInvProj;
uniform mat4 uInvView;
uniform int uDitherMode;
uniform int uOutlineMode;
uniform int uIsVfxPass;
uniform float uSplatGrain;

in vec2 vUv;
out vec4 fragColor;

float linearizeDepth(float d) {
  float z = d * 2.0 - 1.0;
  return (2.0 * uNear * uFar) / max(0.0001, (uFar + uNear - z * (uFar - uNear)));
}

vec3 viewPosFromDepth(vec2 uv, float d) {
  vec4 clip = vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
  vec4 v = uInvProj * clip;
  return v.xyz / max(abs(v.w), 0.00001);
}

// Reconstruct clean triangle normal from depth buffer using closest-depth neighbor pair
// (prevents silhouette bleeding while detecting every 90-deg roof ridge, wall corner & window recess!)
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

float hash31(vec3 p) {
  p = fract(p * vec3(443.8975, 397.2973, 491.1871));
  p += dot(p, p.yzx + 19.19);
  return fract((p.x + p.y) * p.z);
}

float bayer4x4(vec2 pixelCoord) {
  ivec2 p = ivec2(mod(floor(pixelCoord), 4.0));
  int idx = p.y * 4 + p.x;
  float m[16] = float[16](
     0.0,  8.0,  2.0, 10.0,
    12.0,  4.0, 14.0,  6.0,
     3.0, 11.0,  1.0,  9.0,
    15.0,  7.0, 13.0,  5.0
  );
  return (m[idx] + 0.5) / 16.0 - 0.5;
}

// Painterly pixel-art Hue-Shifting: shadows cool toward deep indigo/teal, highlights warm toward sunlit cream!
vec3 hueShiftRamp(vec3 col, float luma, float shadowStr, float hiStr, float satBoost) {
  vec3 sat = mix(vec3(luma), col, satBoost);
  float shMask = 1.0 - smoothstep(0.06, 0.46, luma);
  vec3 coolSh = mix(sat, sat * vec3(0.74, 0.84, 1.22) + vec3(0.015, 0.02, 0.065), shMask * shadowStr);
  float hiMask = smoothstep(0.55, 0.96, luma);
  vec3 warmHi = mix(coolSh, coolSh * vec3(1.07, 1.02, 0.87) + vec3(0.035, 0.022, 0.0), hiMask * hiStr);
  return clamp(warmHi, 0.0, 1.0);
}

// Cel-stepped luminance quantization with Bayer ordered dither ONLY in lighting transitions (Ink Studio signature!)
vec3 celStepPalette(vec3 srgb, float ditherVal, float bands, float chromaSteps) {
  float luma = dot(srgb, vec3(0.299, 0.587, 0.114));
  float safeLuma = max(luma, 0.004);
  // Crisp stepped brightness with ordered dither across band boundaries
  float qLuma = clamp(floor((luma + ditherVal * (0.78 / bands)) * bands + 0.5) / bands, 0.0, 1.0);
  // Preserve vivid chromatic ratio while snapping hue cleanly to pixel-art steps
  vec3 chromaRatio = srgb / safeLuma;
  vec3 stepped = clamp(chromaRatio * qLuma, 0.0, 1.0);
  return floor(stepped * chromaSteps + 0.5) / chromaSteps;
}

vec3 applyPaletteAndDither(vec3 srgb, vec2 pxCoord, float worldJitter, int mode) {
  if (mode == 0) return srgb; // off

  float d = bayer4x4(pxCoord) * 0.78 + worldJitter * 0.22;

  if (mode == 1) {
    // Natural Ink-Studio Painterly: Hue-shifted cool shadows + warm cream highlights + 7-band stepped cel ramps
    float luma = dot(srgb, vec3(0.299, 0.587, 0.114));
    vec3 shifted = hueShiftRamp(srgb, luma, 0.52, 0.42, 1.20);
    return celStepPalette(shifted, d, 7.0, 14.0);
  }

  if (mode == 2) {
    // GBA 绘本暖彩 (Mother 3 / Eastward / Emerald): rich punchy 5-band stepped shading + strong warm/cool split
    float luma = dot(srgb, vec3(0.299, 0.587, 0.114));
    vec3 shifted = hueShiftRamp(srgb, luma, 0.68, 0.55, 1.28);
    return celStepPalette(shifted, d, 5.0, 10.0);
  }

  if (mode == 3) {
    // GBC 4-tone pocket olive/amber retro tint + bold Bayer dither
    float luma = clamp(dot(srgb, vec3(0.299, 0.587, 0.114)) + d * 0.24, 0.0, 1.0);
    vec3 c0 = vec3(0.065, 0.115, 0.090);
    vec3 c1 = vec3(0.205, 0.370, 0.245);
    vec3 c2 = vec3(0.550, 0.725, 0.410);
    vec3 c3 = vec3(0.910, 0.955, 0.775);
    vec3 pal;
    if (luma < 0.25) pal = c0;
    else if (luma < 0.52) pal = c1;
    else if (luma < 0.78) pal = c2;
    else pal = c3;
    return mix(pal, floor(srgb * 5.0 + 0.5) / 5.0, 0.20);
  }

  if (mode == 4) {
    // Ink Wash (水墨丹青): high-contrast rice-paper & sumi ink + preserved vermilion/jade/gold accents
    float luma = dot(srgb, vec3(0.299, 0.587, 0.114));
    float chroma = max(max(srgb.r, srgb.g), srgb.b) - min(min(srgb.r, srgb.g), srgb.b);
    float qLuma = clamp(floor((luma + d * 0.17) * 4.0 + 0.5) / 4.0, 0.0, 1.0);
    vec3 inkCol = mix(vec3(0.08, 0.08, 0.115), vec3(0.96, 0.94, 0.87), qLuma);
    float accentMask = smoothstep(0.20, 0.52, chroma);
    vec3 qTint = floor(srgb * 6.0 + 0.5) / 6.0;
    return mix(inkCol, mix(inkCol, qTint, 0.68), accentMask);
  }

  // mode == 5: Neon Cyber-Pixel (赛博霓虹)
  float luma = dot(srgb, vec3(0.299, 0.587, 0.114));
  vec3 boosted = mix(vec3(luma), srgb, 1.48);
  vec3 tint = mix(vec3(0.09, 0.05, 0.20), boosted * vec3(1.08, 0.94, 1.18), smoothstep(0.04, 0.86, luma));
  return celStepPalette(tint, d, 5.0, 8.0);
}

void main() {
  vec2 texel = 1.0 / max(uResolution, vec2(1.0));
  vec2 pxCoord = floor(vUv * uResolution);
  vec2 snappedUv = (pxCoord + 0.5) * texel;

  vec4 rawCol = texture(tColor, snappedUv);
  float rawDepth = texture(tDepth, snappedUv).r;

  // Empty background pixel in RT -> discard so backbuffer depth stays intact
  if (rawDepth >= 0.9999 && rawCol.a < 0.01) {
    discard;
  }

  vec3 srgb = linearToSRGB(rawCol.rgb);
  float worldJitter = 0.0;

  // World-pass 3D Ink-Studio Magic:
  // 1) 3D World-Space Voxel/Splat Surface Grain (rotates locked to 3D buildings, roofs & terrain!)
  // 2) Dual Depth-Silhouette + Depth-Reconstructed Normal Crease Ink & Convex Warm Sunlit Rim Highlights!
  if (uIsVfxPass == 0 && rawDepth < 0.9998) {
    float cDist = linearizeDepth(rawDepth);
    vec3 vC = viewPosFromDepth(snappedUv, rawDepth);

    // 1. Clean 3D World-Space Voxel Surface Grain (tactile structured surface relief, zero salt-and-pepper noise!)
    if (uSplatGrain > 0.01) {
      float grainFade = 1.0 - smoothstep(38.0, 110.0, cDist);
      if (grainFade > 0.01) {
        vec3 worldPos = (uInvView * vec4(vC, 1.0)).xyz;
        float g1 = hash31(floor(worldPos * 2.4)) - 0.5;
        worldJitter = g1 * grainFade * uSplatGrain;
        srgb = clamp(srgb + (srgb * 0.065 + 0.01) * worldJitter, 0.0, 1.0);
      }
    }

    // 2. Dual Depth-Silhouette + Reconstructed-Normal Convex Highlight & Concave Ink Crease
    if (uOutlineMode > 0) {
      float distFade = 1.0 - smoothstep(82.0, 210.0, cDist);
      if (distFade > 0.01) {
        vec2 uvL = snappedUv + vec2(-texel.x, 0.0);
        vec2 uvR = snappedUv + vec2( texel.x, 0.0);
        vec2 uvU = snappedUv + vec2(0.0,  texel.y);
        vec2 uvD = snappedUv + vec2(0.0, -texel.y);

        float rawDL = texture(tDepth, uvL).r;
        float rawDR = texture(tDepth, uvR).r;
        float rawDU = texture(tDepth, uvU).r;
        float rawDD = texture(tDepth, uvD).r;

        float dL = linearizeDepth(rawDL);
        float dR = linearizeDepth(rawDR);
        float dU = linearizeDepth(rawDU);
        float dD = linearizeDepth(rawDD);

        // (a) Outer foreground silhouette edge (object in front of farther background)
        float maxJump = max(max(dL - cDist, dR - cDist), max(dU - cDist, dD - cDist));
        float relJump = maxJump / max(cDist, 2.0);
        float silThresh = uOutlineMode == 2 ? 0.095 : 0.155;
        float silStr = uOutlineMode == 2 ? 0.88 : 0.68;
        float silEdge = relJump > silThresh ? clamp((relJump - silThresh) * 6.5, 0.0, 1.0) * distFade * silStr : 0.0;

        // (b) Normal-reconstructed 3D structural edges (roof ridges, 90-deg wall corners, curbs, window frames!)
        float convexEdge = 0.0;
        float concaveEdge = 0.0;
        if (cDist < 115.0) {
          float nearFade = 1.0 - smoothstep(48.0, 115.0, cDist);
          vec3 nC = reconstructNormal(snappedUv, texel, vC);

          // Compare against Right & Up neighbors for clean 1px single-sided bevels (zero double-thick lines!)
          if (abs(dR - cDist) / max(cDist, 1.8) < 0.12 && rawDR < 0.9998) {
            vec3 vR = viewPosFromDepth(uvR, rawDR);
            vec3 nR = reconstructNormal(uvR, texel, vR);
            float bend = 1.0 - max(0.0, dot(nC, nR));
            if (bend > 0.26) {
              float dirSign = dot(nC, normalize(vR - vC + vec3(1e-5)));
              float e = clamp((bend - 0.26) * 2.4, 0.0, 1.0) * nearFade;
              if (dirSign < -0.14) convexEdge = max(convexEdge, e);
              else if (dirSign > 0.14) concaveEdge = max(concaveEdge, e);
            }
          }
          if (abs(dU - cDist) / max(cDist, 1.8) < 0.12 && rawDU < 0.9998) {
            vec3 vU = viewPosFromDepth(uvU, rawDU);
            vec3 nU = reconstructNormal(uvU, texel, vU);
            float bend = 1.0 - max(0.0, dot(nC, nU));
            if (bend > 0.26) {
              float dirSign = dot(nC, normalize(vU - vC + vec3(1e-5)));
              float e = clamp((bend - 0.26) * 2.4, 0.0, 1.0) * nearFade;
              if (dirSign < -0.14) convexEdge = max(convexEdge, e);
              else if (dirSign > 0.14) concaveEdge = max(concaveEdge, e);
            }
          }
        }

        // Apply Painterly Colored Ink Outline + Crisp Warm Convex Highlight Edge!
        float darkInk = max(silEdge, concaveEdge * (uOutlineMode == 2 ? 0.68 : 0.48));
        if (darkInk > 0.01) {
          vec3 inkBase = uDitherMode == 5 ? vec3(0.05, 0.03, 0.15) : vec3(0.075, 0.06, 0.145);
          // Colored outline technique: tint deep indigo ink with 30% darkened surface hue!
          vec3 coloredInk = mix(inkBase, srgb * 0.24, 0.30);
          srgb = mix(srgb, coloredInk, clamp(darkInk, 0.0, 0.92));
        } else if (convexEdge > 0.01) {
          // Crisp 1-art-pixel warm sunlit highlight rim along 3D roofs, wall corners & curbs!
          float hiStr = uOutlineMode == 2 ? 0.44 : 0.32;
          vec3 rimTint = uDitherMode == 5 ? vec3(0.45, 0.92, 1.0) : vec3(1.0, 0.96, 0.82);
          srgb = mix(srgb, clamp(srgb * 1.36 + rimTint * 0.24, 0.0, 1.0), convexEdge * hiStr);
        }
      }
    }
  }

  srgb = applyPaletteAndDither(srgb, pxCoord, worldJitter, uDitherMode);

  if (uIsVfxPass == 1) {
    gl_FragDepth = rawDepth < 0.9999 ? rawDepth : 0.0001;
    fragColor = vec4(srgb, rawCol.a);
  } else {
    gl_FragDepth = rawDepth < 0.9999 ? rawDepth : 0.99985;
    fragColor = vec4(srgb, rawCol.a);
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
  let vfxRT: THREE.WebGLRenderTarget | null = null;
  let rtWidth = 0;
  let rtHeight = 0;
  let lastLayersBypass = true;

  const drawSize = new THREE.Vector2();
  const savedClearColor = new THREE.Color();

  const fsScene = new THREE.Scene();
  const fsCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const fsGeo = new THREE.PlaneGeometry(2, 2);

  const worldMat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: COMPOSITE_VERT_GLSL3,
    fragmentShader: COMPOSITE_FRAG_GLSL3,
    depthTest: true,
    depthWrite: true,
    transparent: true,
    uniforms: {
      tColor: { value: null },
      tDepth: { value: null },
      uResolution: { value: new THREE.Vector2(320, 180) },
      uNear: { value: 0.5 },
      uFar: { value: 22000 },
      uInvProj: { value: new THREE.Matrix4() },
      uInvView: { value: new THREE.Matrix4() },
      uDitherMode: { value: 1 },
      uOutlineMode: { value: 1 },
      uIsVfxPass: { value: 0 },
      uSplatGrain: { value: 1.0 },
    },
  });

  const vfxMat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: COMPOSITE_VERT_GLSL3,
    fragmentShader: COMPOSITE_FRAG_GLSL3,
    depthTest: true,
    depthWrite: false,
    transparent: true,
    uniforms: {
      tColor: { value: null },
      tDepth: { value: null },
      uResolution: { value: new THREE.Vector2(320, 180) },
      uNear: { value: 0.5 },
      uFar: { value: 22000 },
      uInvProj: { value: new THREE.Matrix4() },
      uInvView: { value: new THREE.Matrix4() },
      uDitherMode: { value: 1 },
      uOutlineMode: { value: 0 },
      uIsVfxPass: { value: 1 },
      uSplatGrain: { value: 0.0 },
    },
  });

  const fsQuad = new THREE.Mesh(fsGeo, worldMat);
  fsQuad.frustumCulled = false;
  fsScene.add(fsQuad);

  const createRT = (w: number, h: number, renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget => {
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

  const disposeTargets = (): void => {
    if (worldRT) {
      worldRT.depthTexture?.dispose();
      worldRT.dispose();
      worldRT = null;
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
      worldRT = createRT(w, h, renderer);
    }
    if (needVfx && !vfxRT) {
      vfxRT = createRT(w, h, renderer);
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

    // Zero-overhead bypass path when OFF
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

    // Ensure camera world & inverse projection matrices are fresh for exact normal/worldPos reconstruction!
    camera.updateMatrixWorld();
    const prevAutoClear = renderer.autoClear;
    const savedBg = scene.background;
    renderer.getClearColor(savedClearColor);
    const savedClearAlpha = renderer.getClearAlpha();

    const ditherIdx = DITHER_MODE_INDEX[config.ditherMode] ?? 1;
    const outlineIdx = OUTLINE_MODE_INDEX[config.outlineMode] ?? 1;
    const splatGrain =
      config.ditherMode === 'off'
        ? 0.0
        : config.volumetricSplatWorld === false
          ? 0.45
          : 1.0;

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

      // PASS 1 + 2: Stylized World Categories (buildings / terrain / flora / characters / sky)
      if (hasStylizedWorld && worldRT) {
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

        // Composite stylized world to screen with Ink-Studio shader + hardware gl_FragDepth writeback!
        renderer.setRenderTarget(null);
        worldMat.uniforms.tColor.value = worldRT.texture;
        worldMat.uniforms.tDepth.value = worldRT.depthTexture;
        worldMat.uniforms.uResolution.value.set(lowW, lowH);
        worldMat.uniforms.uNear.value = camera.near;
        worldMat.uniforms.uFar.value = camera.far;
        worldMat.uniforms.uInvProj.value.copy(camera.projectionMatrixInverse);
        worldMat.uniforms.uInvView.value.copy(camera.matrixWorld);
        worldMat.uniforms.uDitherMode.value = ditherIdx;
        worldMat.uniforms.uOutlineMode.value = outlineIdx;
        worldMat.uniforms.uSplatGrain.value = splatGrain;
        fsQuad.material = worldMat;
        renderer.render(fsScene, fsCamera);
      }

      // PASS 3: Crisp Native Layer 0 (untoggled categories + crisp 2D Pokémon sprites & NPCs!)
      scene.background = null;
      renderer.setRenderTarget(null);
      camera.layers.set(LAYER_NATIVE);
      renderer.render(scene, camera);

      // PASS 4: Stylized Pixel VFX Layer 2 (depth-tested against merged screen depth buffer!)
      if (hasStylizedVfx && vfxRT) {
        scene.background = null;
        renderer.setRenderTarget(vfxRT);
        renderer.setClearColor(0x000000, 0);
        renderer.clear(true, true, false);
        camera.layers.set(LAYER_STYLIZED_VFX);
        renderer.render(scene, camera);

        renderer.setRenderTarget(null);
        vfxMat.uniforms.tColor.value = vfxRT.texture;
        vfxMat.uniforms.tDepth.value = vfxRT.depthTexture;
        vfxMat.uniforms.uResolution.value.set(lowW, lowH);
        vfxMat.uniforms.uNear.value = camera.near;
        vfxMat.uniforms.uFar.value = camera.far;
        vfxMat.uniforms.uDitherMode.value = ditherIdx;
        vfxMat.uniforms.uOutlineMode.value = 0;
        fsQuad.material = vfxMat;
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
    worldMat.dispose();
    vfxMat.dispose();
  };

  return { render, dispose };
}
