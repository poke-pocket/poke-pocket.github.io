import * as THREE from 'three';

export type CinemaGradePresetId =
  | 'golden_diorama'
  | 'neon_noir'
  | 'alpine_crisp'
  | 'volcanic_amber'
  | 'storm_kaiju'
  | 'dawn_glory';

export interface CinemaOpticsConfig {
  enabled: boolean;
  preset: CinemaGradePresetId;
  /** World-space focal distance from camera to primary subject (meters). */
  focusDistance: number;
  /** Half-width of sharp focal band around focusDistance (meters). */
  focusRange: number;
  /** Maximum bokeh blur radius in logical pixels (0..8). */
  dofStrength: number;
  /** Subtle miniature vertical tilt-shift bias near top/bottom edges (0..1). */
  tiltShiftBias: number;
  /** Linear brightness/saturation threshold for selective HDR bloom. */
  bloomThreshold: number;
  /** Additive selective HDR bloom strength (0..1.4). */
  bloomStrength: number;
  /** Normalized world-space vector pointing toward the sun/moon light source. */
  sunDir: readonly [number, number, number];
  /** Screen-space volumetric radial light shaft intensity (0..1). */
  godRayStrength: number;
  /** RGB hex tint for sun god rays. */
  godRayColorHex: number;
  /** Atmospheric screen-space bokeh dust motes / embers / rain shimmer intensity (0..1). */
  moteStrength: number;
  /** 0 = warm golden sun dust, 1 = glowing fire embers, 2 = neon rain bokeh, 3 = ice sparkles. */
  moteStyle: 0 | 1 | 2 | 3;
  /** Optical lens vignette intensity (0..0.6). */
  vignetteStrength: number;
  /** Subtle cinema film grain amplitude (0..0.05). */
  grainStrength: number;
  /** Edge chromatic aberration kiss (0..0.003). */
  chromaticStrength: number;
  /** Elapsed time in seconds for animated dust motes & grain. */
  timeSec: number;
  /** Enables 16-tap bokeh and wider 2-scale bloom (used for 60fps offline export & high-end mode). */
  ultraQuality?: boolean;
}

export interface CinemaGradeProfile {
  shadowTint: readonly [number, number, number];
  highlightTint: readonly [number, number, number];
  contrast: number;
  saturation: number;
  exposure: number;
  shoulder: number;
}

export const CINEMA_GRADE_PROFILES: Record<CinemaGradePresetId, CinemaGradeProfile> = {
  golden_diorama: {
    shadowTint: [0.92, 0.96, 1.07],
    highlightTint: [1.08, 1.02, 0.91],
    contrast: 1.07,
    saturation: 1.12,
    exposure: 1.04,
    shoulder: 0.28,
  },
  neon_noir: {
    shadowTint: [0.80, 0.88, 1.14],
    highlightTint: [1.06, 0.98, 1.12],
    contrast: 1.14,
    saturation: 1.22,
    exposure: 1.06,
    shoulder: 0.34,
  },
  alpine_crisp: {
    shadowTint: [0.86, 0.96, 1.12],
    highlightTint: [1.04, 1.06, 1.08],
    contrast: 1.08,
    saturation: 1.10,
    exposure: 1.02,
    shoulder: 0.30,
  },
  volcanic_amber: {
    shadowTint: [0.90, 0.84, 0.96],
    highlightTint: [1.14, 0.97, 0.84],
    contrast: 1.14,
    saturation: 1.18,
    exposure: 1.04,
    shoulder: 0.36,
  },
  storm_kaiju: {
    shadowTint: [0.82, 0.90, 1.14],
    highlightTint: [1.06, 1.07, 1.02],
    contrast: 1.16,
    saturation: 1.14,
    exposure: 1.05,
    shoulder: 0.38,
  },
  dawn_glory: {
    shadowTint: [0.93, 0.94, 1.06],
    highlightTint: [1.12, 1.03, 0.88],
    contrast: 1.06,
    saturation: 1.14,
    exposure: 1.06,
    shoulder: 0.26,
  },
};

export interface CinemaOpticsPresetDefaults {
  preset: CinemaGradePresetId;
  focusRange: number;
  dofStrength: number;
  tiltShiftBias: number;
  bloomThreshold: number;
  bloomStrength: number;
  godRayStrength: number;
  godRayColorHex: number;
  moteStrength: number;
  moteStyle: 0 | 1 | 2 | 3;
  vignetteStrength: number;
  grainStrength: number;
  chromaticStrength: number;
}

export const CINEMA_OPTICS_PRESETS: Record<CinemaGradePresetId, CinemaOpticsPresetDefaults> = {
  golden_diorama: {
    preset: 'golden_diorama',
    focusRange: 10.5,
    dofStrength: 4.4,
    tiltShiftBias: 0.42,
    bloomThreshold: 0.80,
    bloomStrength: 0.39,
    godRayStrength: 0.42,
    godRayColorHex: 0xffe2a8,
    moteStrength: 0.24,
    moteStyle: 0,
    vignetteStrength: 0.28,
    grainStrength: 0.018,
    chromaticStrength: 0.001,
  },
  neon_noir: {
    preset: 'neon_noir',
    focusRange: 11.5,
    dofStrength: 4.6,
    tiltShiftBias: 0.36,
    bloomThreshold: 0.44,
    bloomStrength: 0.92,
    godRayStrength: 0.16,
    godRayColorHex: 0x72c8ff,
    moteStrength: 0.65,
    moteStyle: 2,
    vignetteStrength: 0.38,
    grainStrength: 0.022,
    chromaticStrength: 0.0016,
  },
  alpine_crisp: {
    preset: 'alpine_crisp',
    focusRange: 11.5,
    dofStrength: 4.0,
    tiltShiftBias: 0.34,
    bloomThreshold: 0.62,
    bloomStrength: 0.64,
    godRayStrength: 0.32,
    godRayColorHex: 0xd0eeff,
    moteStrength: 0.68,
    moteStyle: 3,
    vignetteStrength: 0.26,
    grainStrength: 0.016,
    chromaticStrength: 0.0011,
  },
  volcanic_amber: {
    preset: 'volcanic_amber',
    focusRange: 11.0,
    dofStrength: 4.2,
    tiltShiftBias: 0.32,
    bloomThreshold: 0.58,
    bloomStrength: 0.70,
    godRayStrength: 0.28,
    godRayColorHex: 0xffa45b,
    moteStrength: 0.34,
    moteStyle: 1,
    vignetteStrength: 0.36,
    grainStrength: 0.022,
    chromaticStrength: 0.0015,
  },
  storm_kaiju: {
    preset: 'storm_kaiju',
    focusRange: 13.5,
    dofStrength: 3.6,
    tiltShiftBias: 0.24,
    bloomThreshold: 0.60,
    bloomStrength: 0.68,
    godRayStrength: 0.26,
    godRayColorHex: 0x9ed2ff,
    moteStrength: 0.23,
    moteStyle: 1,
    vignetteStrength: 0.36,
    grainStrength: 0.024,
    chromaticStrength: 0.0017,
  },
  dawn_glory: {
    preset: 'dawn_glory',
    focusRange: 12.5,
    dofStrength: 4.4,
    tiltShiftBias: 0.44,
    bloomThreshold: 0.76,
    bloomStrength: 0.48,
    godRayStrength: 0.54,
    godRayColorHex: 0xffe4a0,
    moteStrength: 0.32,
    moteStyle: 0,
    vignetteStrength: 0.24,
    grainStrength: 0.015,
    chromaticStrength: 0.0009,
  },
};

export function createCinemaOpticsConfig(
  preset: CinemaGradePresetId,
  overrides?: Partial<CinemaOpticsConfig>,
): CinemaOpticsConfig {
  const base = CINEMA_OPTICS_PRESETS[preset] ?? CINEMA_OPTICS_PRESETS.golden_diorama;
  return {
    enabled: true,
    preset: base.preset,
    focusDistance: 18,
    focusRange: base.focusRange,
    dofStrength: base.dofStrength,
    tiltShiftBias: base.tiltShiftBias,
    bloomThreshold: base.bloomThreshold,
    bloomStrength: base.bloomStrength,
    sunDir: [0.68, 0.54, 0.48],
    godRayStrength: base.godRayStrength,
    godRayColorHex: base.godRayColorHex,
    moteStrength: base.moteStrength,
    moteStyle: base.moteStyle,
    vignetteStrength: base.vignetteStrength,
    grainStrength: base.grainStrength,
    chromaticStrength: base.chromaticStrength,
    timeSec: 0,
    ultraQuality: false,
    ...overrides,
  };
}

/**
 * Projects the distant sun light direction into screen UV space [0,1]^2 and computes
 * an angular visibility weight so volumetric God Rays smoothly stream from the sun side
 * (including diagonal corner shafts when the sun sits just above the upper frame edge).
 */
export function projectSunScreenUV3D(
  camera: THREE.PerspectiveCamera,
  sunDir: readonly [number, number, number],
  outUv: THREE.Vector2,
): number {
  const sx = sunDir[0];
  const sy = sunDir[1];
  const sz = sunDir[2];
  const sLen = Math.hypot(sx, sy, sz) || 1;
  const nx = sx / sLen;
  const ny = sy / sLen;
  const nz = sz / sLen;

  const camFwd = _tmpCamFwd;
  camera.getWorldDirection(camFwd);
  const dot = camFwd.x * nx + camFwd.y * ny + camFwd.z * nz;

  // Even when the sun is perpendicular or high above the frame, synthesize a clean
  // top-corner directional ray source aligned with the sun's camera-right projection!
  if (dot > 0.08) {
    _tmpSunWorld.copy(camera.position).addScaledVector(_tmpSunDir.set(nx, ny, nz), 400);
    _tmpSunWorld.project(camera);
    const ux = Math.max(-0.35, Math.min(1.35, _tmpSunWorld.x * 0.5 + 0.5));
    const uy = Math.max(0.18, Math.min(1.35, _tmpSunWorld.y * 0.5 + 0.5));
    outUv.set(ux, uy);
    return Math.min(1, (dot + 0.25) / 0.95);
  }

  // Fallback diagonal corner shaft aligned with sun's horizontal projection relative to camera right
  _tmpCamRight.crossVectors(camFwd, camera.up).normalize();
  const sideProj = _tmpCamRight.x * nx + _tmpCamRight.y * ny + _tmpCamRight.z * nz;
  outUv.set(0.5 + Math.max(-0.48, Math.min(0.48, sideProj * 0.62)), 0.96);
  return Math.max(0.28, 0.52 + dot * 0.35);
}

const _tmpCamFwd = new THREE.Vector3();
const _tmpCamRight = new THREE.Vector3();
const _tmpSunDir = new THREE.Vector3();
const _tmpSunWorld = new THREE.Vector3();

const FULLSCREEN_VERT_GLSL3 = /* glsl */ `
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

/**
 * Pass 1: Selective HDR Bloom Prefilter (Half-Res, Linear Light)
 * Extracts bright emissive VFX, neon signs, glowing streetlamps, fire/lightning & sun corona
 * while keeping flat daytime sky clean and un-washed!
 */
const BLOOM_PREFILTER_FRAG_GLSL3 = /* glsl */ `
precision highp float;
precision highp sampler2D;

uniform sampler2D tScene;
uniform sampler2D tDepth;
uniform vec2 uTexelSize;
uniform float uThreshold;
uniform vec2 uSunUv;

in vec2 vUv;
out vec4 fragColor;

vec3 sampleBright(vec2 uv) {
  vec3 col = max(vec3(0.0), texture(tScene, uv).rgb);
  float d = texture(tDepth, uv).r;
  float maxC = max(col.r, max(col.g, col.b));
  float minC = min(col.r, min(col.g, col.b));
  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  float sat = maxC - minC;

  // Chroma-aware energy lets HDR emissive fire/lightning/beams bloom richly
  // while keeping saturated yellow/warm Pokémon sprites crisp with intact dark pixel outlines!
  float energy = max(luma, maxC * 0.82) + sat * 0.16;
  float knee = 0.28;
  float rq = clamp(energy - (uThreshold - knee), 0.0, 2.0 * knee);
  float soft = (rq * rq) / (4.0 * knee + 1e-4);
  float contrib = max(soft, energy - uThreshold) / max(energy, 1e-4);
  vec3 bright = col * clamp(contrib, 0.0, 2.0);

  // Guard flat sky pixels from blowing out, while letting the sun corona bloom warmly!
  if (d >= 0.99965) {
    float sunDist = length((uv - uSunUv) * vec2(1.45, 1.0));
    float sunCorona = exp(-sunDist * 4.2);
    bright *= mix(0.14, 0.92, sunCorona);
  }
  return bright;
}

void main() {
  vec2 o = uTexelSize * 0.5;
  vec3 sum =
    sampleBright(vUv + vec2(-o.x, -o.y)) +
    sampleBright(vUv + vec2( o.x, -o.y)) +
    sampleBright(vUv + vec2(-o.x,  o.y)) +
    sampleBright(vUv + vec2( o.x,  o.y));
  fragColor = vec4(sum * 0.25, 1.0);
}
`;

/**
 * Pass 2 & 3: Separable 9-tap Gaussian Blur for velvety selective HDR bloom halos
 */
const BLOOM_BLUR_FRAG_GLSL3 = /* glsl */ `
precision highp float;
precision highp sampler2D;

uniform sampler2D tInput;
uniform vec2 uStep;

in vec2 vUv;
out vec4 fragColor;

void main() {
  vec3 c = texture(tInput, vUv).rgb * 0.227027;
  c += (texture(tInput, vUv + uStep * 1.384615).rgb + texture(tInput, vUv - uStep * 1.384615).rgb) * 0.316216;
  c += (texture(tInput, vUv + uStep * 3.230769).rgb + texture(tInput, vUv - uStep * 3.230769).rgb) * 0.070270;
  fragColor = vec4(c, 1.0);
}
`;

/**
 * Pass 4: Quarter-Res Volumetric Screen-Space Sun God Rays
 * Marches 28 jittered radial steps through real hardware depth so trees, windmills,
 * glass towers & colossal Rayquaza slice genuine glowing light shafts!
 */
const GOD_RAY_FRAG_GLSL3 = /* glsl */ `
precision highp float;
precision highp sampler2D;

uniform sampler2D tDepth;
uniform vec2 uSunUv;
uniform float uWeight;

in vec2 vUv;
out vec4 fragColor;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  vec2 delta = (uSunUv - vUv);
  float distToSun = length(delta * vec2(1.45, 1.0));
  vec2 stepUv = delta * (0.86 / 28.0);
  float jitter = hash12(gl_FragCoord.xy);
  vec2 curUv = vUv + stepUv * jitter;

  float decay = 1.0;
  float illum = 0.0;

  for (int i = 0; i < 28; i++) {
    vec2 clamped = clamp(curUv, vec2(0.002), vec2(0.998));
    float d = texture(tDepth, clamped).r;
    // Open sky emits light shaft; 3D foliage/buildings/creatures cast dramatic dark beams!
    float skyOpen = smoothstep(0.9978, 0.9997, d);
    float dStep = length((clamped - uSunUv) * vec2(1.45, 1.0));
    float radial = exp(-dStep * 2.15);
    illum += skyOpen * radial * decay;
    decay *= 0.938;
    curUv += stepUv;
  }

  float shaft = (illum / 12.5) * exp(-distToSun * 0.52) * uWeight;
  fragColor = vec4(vec3(clamp(shaft, 0.0, 1.35)), 1.0);
}
`;

/**
 * Pass 5: Final HD-2D Cinema Optics Composite (Linear Light -> sRGB Screen)
 * Combines:
 *  1. True Z-Depth Tilt-Shift / Vogel Golden-Angle Disk Bokeh DoF (with depth-aware edge protection!)
 *  2. Subtle optical edge chromatic kiss
 *  3. Dual-scale Selective HDR Bloom
 *  4. Volumetric Sun God Rays
 *  5. Atmospheric floating bokeh dust motes / embers / neon rain drops / snow sparkles
 *  6. Warm/Cool Chiaroscuro Split-Tone + Filmic Highlight Shoulder + Optical Vignette + Micro Grain
 */
const CINEMA_COMPOSITE_FRAG_GLSL3 = /* glsl */ `
precision highp float;
precision highp sampler2D;

uniform sampler2D tScene;
uniform sampler2D tDepth;
uniform sampler2D tBloomTight;
uniform sampler2D tBloomWide;
uniform sampler2D tGodRay;

uniform vec2 uResolution;
uniform float uNear;
uniform float uFar;
uniform float uFocusDist;
uniform float uFocusRange;
uniform float uDofStrength;
uniform float uTiltShiftBias;
uniform float uBloomStrength;
uniform float uGodRayStrength;
uniform vec3 uGodRayColor;
uniform float uMoteStrength;
uniform int uMoteStyle;
uniform float uVignetteStrength;
uniform float uGrainStrength;
uniform float uChromaticStrength;
uniform float uTime;
uniform int uUltraQuality;

uniform vec3 uShadowTint;
uniform vec3 uHighlightTint;
uniform vec4 uGradeParams; // x=contrast, y=saturation, z=exposure, w=shoulder

in vec2 vUv;
out vec4 fragColor;

float linearizeDepth(float d) {
  float z = d * 2.0 - 1.0;
  return (2.0 * uNear * uFar) / max(0.0001, (uFar + uNear - z * (uFar - uNear)));
}

float computeCoC(float rawDepth, vec2 uv) {
  float z = rawDepth >= 0.9996 ? uFar : linearizeDepth(rawDepth);
  float diff = z - uFocusDist;
  // Slightly tighter near-field ramp so foreground weeds blur creamily, gradual background falloff
  float range = diff < 0.0 ? max(1.5, uFocusRange * 0.72) : max(2.0, uFocusRange);
  float depthCoc = clamp(abs(diff) / range, 0.0, 1.0);
  depthCoc = smoothstep(0.06, 1.0, depthCoc);

  // Subtle Octopath miniature tilt-shift bias, gently suppressed on sharp focal-plane subjects!
  float band = smoothstep(0.20, 0.50, abs(uv.y - 0.51));
  float tilt = band * uTiltShiftBias * mix(0.14, 1.0, smoothstep(0.05, 0.45, depthCoc));
  return clamp(max(depthCoc, tilt), 0.0, 1.0);
}

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

// 3-layer drifting procedural bokeh dust motes / fire embers / neon rain bokeh / ice sparkles
vec3 computeAtmosphericMotes(vec2 uv, float aspect) {
  if (uMoteStrength <= 0.01) return vec3(0.0);
  vec3 acc = vec3(0.0);

  for (int layer = 0; layer < 3; layer++) {
    float fl = float(layer);
    float scale = mix(11.0, 23.0, fl * 0.5);
    vec2 drift;
    if (uMoteStyle == 1) {
      // Rising fire embers drifting diagonally up
      drift = vec2(-uTime * (0.14 + fl * 0.06), -uTime * (0.34 + fl * 0.14));
    } else if (uMoteStyle == 2) {
      // Diagonal rain-bokeh streaks falling fast
      drift = vec2(uTime * (0.18 + fl * 0.07), uTime * (0.85 + fl * 0.35));
    } else if (uMoteStyle == 3) {
      // Swirling alpine snow/ice crystals
      drift = vec2(-uTime * (0.28 + fl * 0.10), uTime * (0.26 + fl * 0.11));
    } else {
      // Gentle golden sunbeam dust motes
      drift = vec2(-uTime * (0.045 + fl * 0.025), -uTime * (0.03 + fl * 0.015));
    }

    vec2 p = vec2(uv.x * aspect, uv.y) * scale + drift + vec2(fl * 7.13, fl * 3.71);
    vec2 cell = floor(p);
    vec2 f = fract(p) - 0.5;
    float h = hash21(cell + fl * 19.7);

    // Sparse, cinema-grade atmospheric density so motes feel airy rather than confetti snow
    float threshold = uMoteStyle == 1 ? 0.87 : uMoteStyle == 2 ? 0.86 : 0.90;
    if (h > threshold) {
      float h2 = hash21(cell * 1.7 + 13.1);
      float h3 = hash21(cell * 2.3 + 5.7);
      vec2 jitter = (vec2(h2, h3) - 0.5) * 0.54;
      jitter.x += sin(uTime * (1.1 + h2 * 1.4) + h3 * 6.28) * 0.08;
      vec2 d = f - jitter;
      if (uMoteStyle == 2) {
        // Vertical rain-glint micro-streak
        d.x *= 3.4;
        d.y *= 0.65;
      }
      float rad = mix(0.038, 0.105, h2) * (1.1 - fl * 0.22);
      float glow = smoothstep(rad, rad * 0.12, length(d));
      float twinkle = 0.55 + 0.45 * sin(uTime * (2.2 + h3 * 3.5) + h * 18.0);
      vec3 moteCol;
      if (uMoteStyle == 1) {
        moteCol = mix(vec3(1.4, 0.42, 0.10), vec3(1.5, 0.92, 0.30), h2);
      } else if (uMoteStyle == 2) {
        moteCol = h2 > 0.5 ? vec3(0.35, 1.15, 1.35) : vec3(1.30, 0.42, 0.88);
      } else if (uMoteStyle == 3) {
        moteCol = mix(vec3(0.75, 1.05, 1.45), vec3(1.35, 1.42, 1.50), h2);
      } else {
        moteCol = mix(vec3(1.25, 0.98, 0.58), vec3(1.35, 1.24, 0.88), h2);
      }
      acc += moteCol * glow * twinkle * (0.28 + 0.24 * (1.0 - fl * 0.35));
    }
  }
  return acc * uMoteStrength;
}

vec3 linearToSRGB(vec3 c) {
  c = max(c, vec3(0.0));
  vec3 lo = c * 12.92;
  vec3 hi = 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055;
  return clamp(mix(lo, hi, step(vec3(0.0031308), c)), 0.0, 1.0);
}

void main() {
  vec2 texel = 1.0 / max(uResolution, vec2(1.0));
  float rawDepthC = texture(tDepth, vUv).r;
  float zC = rawDepthC >= 0.9996 ? uFar : linearizeDepth(rawDepthC);
  float cocC = computeCoC(rawDepthC, vUv);

  // 1. True Z-Depth Vogel Golden-Angle Disk Bokeh DoF (Linear Light, razor-sharp on focal plane!)
  vec3 col = texture(tScene, vUv).rgb;
  if (uDofStrength > 0.02 && cocC > 0.045) {
    float radiusPx = cocC * uDofStrength;
    int taps = uUltraQuality > 0 ? 16 : 12;
    float fTaps = float(taps);
    float goldenAngle = 2.39996323;
    float rotOffset = hash21(gl_FragCoord.xy) * 6.2831853;

    vec3 accum = col * 1.15;
    float wSum = 1.15;

    for (int i = 0; i < 16; i++) {
      if (i >= taps) break;
      float fi = float(i) + 0.5;
      float rNorm = sqrt(fi / fTaps);
      float theta = fi * goldenAngle + rotOffset;
      vec2 off = vec2(cos(theta), sin(theta)) * (rNorm * radiusPx) * texel;
      vec2 sUv = clamp(vUv + off, vec2(0.001), vec2(0.999));

      float rawDS = texture(tDepth, sUv).r;
      float zS = rawDS >= 0.9996 ? uFar : linearizeDepth(rawDS);
      float cocS = computeCoC(rawDS, sUv);
      vec3 sCol = texture(tScene, sUv).rgb;

      // Depth-aware bleed guard: never let a sharp foreground hero halo-bleed onto blurred background!
      float bleedGuard = 1.0;
      if (zS < zC - 1.2 && cocS < cocC * 0.65) {
        bleedGuard = clamp(cocS / max(0.05, cocC), 0.08, 1.0);
      }

      // Highlight bokeh weighting: bright points expand into creamy cinema bokeh discs!
      float lumaS = dot(sCol, vec3(0.2126, 0.7152, 0.0722));
      float w = bleedGuard * (0.85 + 0.55 * clamp(lumaS, 0.0, 2.0));
      accum += sCol * w;
      wSum += w;
    }
    col = accum / max(wSum, 0.001);
  }

  // 2. Subtle optical lens edge chromatic kiss (ZERO fringing in the center of the frame!)
  if (uChromaticStrength > 0.00005) {
    vec2 fromCenter = vUv - 0.5;
    float edge = smoothstep(0.26, 0.72, length(fromCenter));
    vec2 caOff = fromCenter * (uChromaticStrength * edge);
    float rCh = texture(tScene, clamp(vUv + caOff, vec2(0.001), vec2(0.999))).r;
    float bCh = texture(tScene, clamp(vUv - caOff, vec2(0.001), vec2(0.999))).b;
    col.r = mix(col.r, rCh, edge * 0.45);
    col.b = mix(col.b, bCh, edge * 0.45);
  }

  // 3. Dual-Scale Selective HDR Bloom (tight luminous core + silky wide halo)
  if (uBloomStrength > 0.005) {
    vec3 bloomTight = texture(tBloomTight, vUv).rgb;
    vec3 bloomWide = texture(tBloomWide, vUv).rgb;
    col += (bloomTight * 0.58 + bloomWide * 0.42) * uBloomStrength;
  }

  // 4. Volumetric Screen-Space Sun God Rays
  if (uGodRayStrength > 0.005) {
    float ray = texture(tGodRay, vUv).r;
    col += uGodRayColor * (ray * uGodRayStrength);
  }

  // 5. Atmospheric Floating Sun Motes / Embers / Rain Shimmer
  float aspect = uResolution.x / max(1.0, uResolution.y);
  col += computeAtmosphericMotes(vUv, aspect);

  // 6. Chiaroscuro Warm/Cool Split-Toning + Soft Filmic Shoulder + Contrast/Saturation
  col *= uGradeParams.z; // exposure
  float luma0 = dot(col, vec3(0.2126, 0.7152, 0.0722));
  vec3 splitTint = mix(uShadowTint, uHighlightTint, smoothstep(0.06, 0.72, luma0));
  col *= splitTint;

  // Saturation in linear space
  float luma1 = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = max(vec3(0.0), mix(vec3(luma1), col, uGradeParams.y));

  // Soft highlight shoulder (prevents intense fire/lightning/neon from washing to flat white!)
  float sh = max(0.02, uGradeParams.w);
  col = (col * (1.0 + sh * 0.65)) / (1.0 + col * sh);

  // Encode to sRGB and apply gentle cinema S-curve contrast + optical vignette + micro film grain
  vec3 srgb = linearToSRGB(col);
  srgb = clamp((srgb - 0.5) * uGradeParams.x + 0.5, 0.0, 1.0);

  if (uVignetteStrength > 0.005) {
    vec2 dv = (vUv - 0.5) * vec2(1.18, 1.0);
    float vig = smoothstep(0.32, 0.88, length(dv));
    srgb *= 1.0 - vig * uVignetteStrength;
  }

  if (uGrainStrength > 0.001) {
    float g = hash21(gl_FragCoord.xy + fract(uTime * 37.0) * 100.0) - 0.5;
    srgb = clamp(srgb + g * uGrainStrength, 0.0, 1.0);
  }

  fragColor = vec4(srgb, 1.0);
}
`;

export interface CinemaOpticsPost3D {
  /** Ensures & returns the linear HDR scene render target (with DepthTexture) for this frame. */
  prepareSceneTarget: (renderer: THREE.WebGLRenderer, width: number, height: number) => THREE.WebGLRenderTarget;
  /** Runs Bloom -> God Rays -> DoF & Cinema Grade composite to the default screen framebuffer (`null`). */
  compositeToScreen: (
    renderer: THREE.WebGLRenderer,
    camera: THREE.PerspectiveCamera,
    config: CinemaOpticsConfig,
  ) => void;
  invalidateTargets: () => void;
  dispose: () => void;
}

export function createCinemaOpticsPost3D(): CinemaOpticsPost3D {
  let sceneRT: THREE.WebGLRenderTarget | null = null;
  let bloomHalfRT: THREE.WebGLRenderTarget | null = null;
  let bloomPingRT: THREE.WebGLRenderTarget | null = null;
  let bloomPongRT: THREE.WebGLRenderTarget | null = null;
  let bloomWidePingRT: THREE.WebGLRenderTarget | null = null;
  let bloomWidePongRT: THREE.WebGLRenderTarget | null = null;
  let godRayRT: THREE.WebGLRenderTarget | null = null;
  let rtW = 0;
  let rtH = 0;

  const fsScene = new THREE.Scene();
  const fsCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const fsGeo = new THREE.PlaneGeometry(2, 2);

  const prefilterMat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: FULLSCREEN_VERT_GLSL3,
    fragmentShader: BLOOM_PREFILTER_FRAG_GLSL3,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tScene: { value: null },
      tDepth: { value: null },
      uTexelSize: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
      uThreshold: { value: 0.76 },
      uSunUv: { value: new THREE.Vector2(0.75, 0.82) },
    },
  });

  const blurMat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: FULLSCREEN_VERT_GLSL3,
    fragmentShader: BLOOM_BLUR_FRAG_GLSL3,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tInput: { value: null },
      uStep: { value: new THREE.Vector2(1 / 640, 0) },
    },
  });

  const godRayMat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: FULLSCREEN_VERT_GLSL3,
    fragmentShader: GOD_RAY_FRAG_GLSL3,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tDepth: { value: null },
      uSunUv: { value: new THREE.Vector2(0.75, 0.82) },
      uWeight: { value: 1.0 },
    },
  });

  const compositeMat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: FULLSCREEN_VERT_GLSL3,
    fragmentShader: CINEMA_COMPOSITE_FRAG_GLSL3,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tScene: { value: null },
      tDepth: { value: null },
      tBloomTight: { value: null },
      tBloomWide: { value: null },
      tGodRay: { value: null },
      uResolution: { value: new THREE.Vector2(1280, 720) },
      uNear: { value: 0.15 },
      uFar: { value: 22000 },
      uFocusDist: { value: 18 },
      uFocusRange: { value: 11 },
      uDofStrength: { value: 4.2 },
      uTiltShiftBias: { value: 0.36 },
      uBloomStrength: { value: 0.45 },
      uGodRayStrength: { value: 0.4 },
      uGodRayColor: { value: new THREE.Color(0xffe2a8) },
      uMoteStrength: { value: 0.24 },
      uMoteStyle: { value: 0 },
      uVignetteStrength: { value: 0.28 },
      uGrainStrength: { value: 0.018 },
      uChromaticStrength: { value: 0.001 },
      uTime: { value: 0 },
      uUltraQuality: { value: 0 },
      uShadowTint: { value: new THREE.Vector3(0.92, 0.96, 1.07) },
      uHighlightTint: { value: new THREE.Vector3(1.08, 1.02, 0.91) },
      uGradeParams: { value: new THREE.Vector4(1.07, 1.12, 1.04, 0.28) },
    },
  });

  const fsQuad = new THREE.Mesh(fsGeo, prefilterMat);
  fsQuad.frustumCulled = false;
  fsScene.add(fsQuad);

  const sunUvScratch = new THREE.Vector2(0.75, 0.85);
  const rayColorScratch = new THREE.Color();

  const disposeTargets = () => {
    if (sceneRT) {
      sceneRT.depthTexture?.dispose();
      sceneRT.dispose();
      sceneRT = null;
    }
    bloomHalfRT?.dispose();
    bloomHalfRT = null;
    bloomPingRT?.dispose();
    bloomPingRT = null;
    bloomPongRT?.dispose();
    bloomPongRT = null;
    bloomWidePingRT?.dispose();
    bloomWidePingRT = null;
    bloomWidePongRT?.dispose();
    bloomWidePongRT = null;
    godRayRT?.dispose();
    godRayRT = null;
    rtW = 0;
    rtH = 0;
  };

  const prepareSceneTarget = (
    renderer: THREE.WebGLRenderer,
    width: number,
    height: number,
  ): THREE.WebGLRenderTarget => {
    const w = Math.max(64, Math.floor(width));
    const h = Math.max(64, Math.floor(height));
    if (rtW !== w || rtH !== h || !sceneRT) {
      disposeTargets();
      rtW = w;
      rtH = h;
      const canHalfFloat =
        renderer.capabilities.isWebGL2 &&
        (renderer.extensions.has('EXT_color_buffer_half_float') ||
          renderer.extensions.has('EXT_color_buffer_float'));
      const rtType = canHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType;

      const depthTexture = new THREE.DepthTexture(w, h);
      depthTexture.format = THREE.DepthFormat;
      depthTexture.type = THREE.UnsignedIntType;
      depthTexture.minFilter = THREE.NearestFilter;
      depthTexture.magFilter = THREE.NearestFilter;

      sceneRT = new THREE.WebGLRenderTarget(w, h, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat,
        type: rtType,
        depthBuffer: true,
        stencilBuffer: false,
        depthTexture,
      });

      const hw = Math.max(32, Math.floor(w / 2));
      const hh = Math.max(32, Math.floor(h / 2));
      const qw = Math.max(24, Math.floor(w / 4));
      const qh = Math.max(24, Math.floor(h / 4));
      const ew = Math.max(16, Math.floor(w / 8));
      const eh = Math.max(16, Math.floor(h / 8));

      const makeLinearRT = (rw: number, rh: number) =>
        new THREE.WebGLRenderTarget(rw, rh, {
          minFilter: THREE.LinearFilter,
          magFilter: THREE.LinearFilter,
          format: THREE.RGBAFormat,
          type: rtType,
          depthBuffer: false,
          stencilBuffer: false,
        });

      bloomHalfRT = makeLinearRT(hw, hh);
      bloomPingRT = makeLinearRT(qw, qh);
      bloomPongRT = makeLinearRT(qw, qh);
      bloomWidePingRT = makeLinearRT(ew, eh);
      bloomWidePongRT = makeLinearRT(ew, eh);
      godRayRT = makeLinearRT(qw, qh);
    }
    return sceneRT;
  };

  const compositeToScreen = (
    renderer: THREE.WebGLRenderer,
    camera: THREE.PerspectiveCamera,
    config: CinemaOpticsConfig,
  ) => {
    if (!sceneRT || !bloomHalfRT || !bloomPingRT || !bloomPongRT || !bloomWidePingRT || !bloomWidePongRT || !godRayRT) {
      return;
    }

    const sunVisibility = projectSunScreenUV3D(camera, config.sunDir, sunUvScratch);
    const grade = CINEMA_GRADE_PROFILES[config.preset] ?? CINEMA_GRADE_PROFILES.golden_diorama;
    const qw = bloomPingRT.width;
    const qh = bloomPingRT.height;
    const ew = bloomWidePingRT.width;
    const eh = bloomWidePingRT.height;

    // 1. Selective HDR Bloom Prefilter
    if (config.bloomStrength > 0.005) {
      prefilterMat.uniforms.tScene.value = sceneRT.texture;
      prefilterMat.uniforms.tDepth.value = sceneRT.depthTexture;
      prefilterMat.uniforms.uTexelSize.value.set(1 / rtW, 1 / rtH);
      prefilterMat.uniforms.uThreshold.value = config.bloomThreshold;
      prefilterMat.uniforms.uSunUv.value.copy(sunUvScratch);
      fsQuad.material = prefilterMat;
      renderer.setRenderTarget(bloomHalfRT);
      renderer.render(fsScene, fsCamera);

      // Tight bloom blur (quarter-res H + V)
      fsQuad.material = blurMat;
      blurMat.uniforms.tInput.value = bloomHalfRT.texture;
      blurMat.uniforms.uStep.value.set(1.25 / qw, 0);
      renderer.setRenderTarget(bloomPingRT);
      renderer.render(fsScene, fsCamera);

      blurMat.uniforms.tInput.value = bloomPingRT.texture;
      blurMat.uniforms.uStep.value.set(0, 1.25 / qh);
      renderer.setRenderTarget(bloomPongRT);
      renderer.render(fsScene, fsCamera);

      // Wide cinema halo blur (eighth-res H + V)
      blurMat.uniforms.tInput.value = bloomPongRT.texture;
      blurMat.uniforms.uStep.value.set(1.55 / ew, 0);
      renderer.setRenderTarget(bloomWidePingRT);
      renderer.render(fsScene, fsCamera);

      blurMat.uniforms.tInput.value = bloomWidePingRT.texture;
      blurMat.uniforms.uStep.value.set(0, 1.55 / eh);
      renderer.setRenderTarget(bloomWidePongRT);
      renderer.render(fsScene, fsCamera);
    }

    // 2. Volumetric Sun God Rays (quarter-res radial depth march)
    if (config.godRayStrength > 0.005) {
      godRayMat.uniforms.tDepth.value = sceneRT.depthTexture;
      godRayMat.uniforms.uSunUv.value.copy(sunUvScratch);
      godRayMat.uniforms.uWeight.value = sunVisibility;
      fsQuad.material = godRayMat;
      renderer.setRenderTarget(godRayRT);
      renderer.render(fsScene, fsCamera);
    }

    // 3. Final HD-2D Cinema Optics Composite -> Screen (`null`)
    rayColorScratch.setHex(config.godRayColorHex);
    const cu = compositeMat.uniforms;
    cu.tScene.value = sceneRT.texture;
    cu.tDepth.value = sceneRT.depthTexture;
    cu.tBloomTight.value = bloomPongRT.texture;
    cu.tBloomWide.value = bloomWidePongRT.texture;
    cu.tGodRay.value = godRayRT.texture;
    cu.uResolution.value.set(rtW, rtH);
    cu.uNear.value = camera.near;
    cu.uFar.value = camera.far;
    cu.uFocusDist.value = Math.max(2.0, config.focusDistance);
    cu.uFocusRange.value = Math.max(2.0, config.focusRange);
    cu.uDofStrength.value = Math.max(0, Math.min(9.0, config.dofStrength));
    cu.uTiltShiftBias.value = Math.max(0, Math.min(1.0, config.tiltShiftBias));
    cu.uBloomStrength.value = Math.max(0, config.bloomStrength);
    cu.uGodRayStrength.value = Math.max(0, config.godRayStrength);
    cu.uGodRayColor.value.copy(rayColorScratch);
    cu.uMoteStrength.value = Math.max(0, config.moteStrength);
    cu.uMoteStyle.value = config.moteStyle;
    cu.uVignetteStrength.value = Math.max(0, Math.min(0.65, config.vignetteStrength));
    cu.uGrainStrength.value = Math.max(0, Math.min(0.06, config.grainStrength));
    cu.uChromaticStrength.value = Math.max(0, Math.min(0.004, config.chromaticStrength));
    cu.uTime.value = config.timeSec;
    cu.uUltraQuality.value = config.ultraQuality ? 1 : 0;
    cu.uShadowTint.value.set(grade.shadowTint[0], grade.shadowTint[1], grade.shadowTint[2]);
    cu.uHighlightTint.value.set(grade.highlightTint[0], grade.highlightTint[1], grade.highlightTint[2]);
    cu.uGradeParams.value.set(grade.contrast, grade.saturation, grade.exposure, grade.shoulder);

    fsQuad.material = compositeMat;
    renderer.setRenderTarget(null);
    renderer.render(fsScene, fsCamera);
  };

  const dispose = () => {
    disposeTargets();
    fsGeo.dispose();
    prefilterMat.dispose();
    blurMat.dispose();
    godRayMat.dispose();
    compositeMat.dispose();
  };

  return {
    prepareSceneTarget,
    compositeToScreen,
    invalidateTargets: disposeTargets,
    dispose,
  };
}
