import * as THREE from 'three';

export type BiomeId =
  | 'verdant_forest'
  | 'rocky_desert'
  | 'storm_coast'
  | 'sky_glacier'
  | 'cinnabar_isle';

export interface BiomePalette {
  skyHex: number;
  fogHex: number;
  groundColors: [string, string, string, string];
  cliffColors: [string, string, string, string];
  roadColors: [string, string, string];
  foliageColors: [string, string, string];
  trunkColor: string;
  accentFlower: [string, string];
  ambientHex: number;
  sunHex: number;
}

export const BIOME_PALETTES: Record<BiomeId, BiomePalette> = {
  verdant_forest: {
    skyHex: 0x7bc2f5,
    fogHex: 0xb7dff8,
    groundColors: ['#4cc044', '#3eab38', '#64d654', '#2f8c32'],
    cliffColors: ['#d8b98a', '#be9764', '#ead0a4', '#85623f'],
    roadColors: ['#e8d49c', '#d5bc80', '#f4e4b8'],
    foliageColors: ['#27883a', '#3eb04c', '#6ad864'],
    trunkColor: '#754b2a',
    accentFlower: ['#ff5959', '#ffe066'],
    ambientHex: 0xfffce8,
    sunHex: 0xfff6d1,
  },
  rocky_desert: {
    skyHex: 0xffc67d,
    fogHex: 0xffd79e,
    groundColors: ['#d8a962', '#ca9852', '#e4ba76', '#b88542'],
    cliffColors: ['#a65e3e', '#8c4b30', '#bf7452', '#703a24'],
    roadColors: ['#ead2a2', '#d6b882', '#f5e2ba'],
    foliageColors: ['#4d9c45', '#68b856', '#86d26c'],
    trunkColor: '#7a5232',
    accentFlower: ['#ff7b3b', '#ffe066'],
    ambientHex: 0xffefd6,
    sunHex: 0xffe4aa,
  },
  storm_coast: {
    skyHex: 0x5c96cc,
    fogHex: 0x7db2e0,
    groundColors: ['#46a87a', '#3a946a', '#58ba8c', '#2e7e5a'],
    cliffColors: ['#5b6c7d', '#485766', '#728596', '#374452'],
    roadColors: ['#e0cfa0', '#ccba8a', '#efe2bc'],
    foliageColors: ['#227a62', '#329678', '#4eb896'],
    trunkColor: '#634832',
    accentFlower: ['#74c0fc', '#ffffff'],
    ambientHex: 0xdceeff,
    sunHex: 0xe6f4ff,
  },
  sky_glacier: {
    skyHex: 0x99d6ff,
    fogHex: 0xc2e8ff,
    groundColors: ['#dceef8', '#c6e2f2', '#eef7fc', '#b0d2e8'],
    cliffColors: ['#5e9cc4', '#4882ab', '#7cb6db', '#36688f'],
    roadColors: ['#c2d4e0', '#aebfcd', '#d8e6f0'],
    foliageColors: ['#2d757a', '#42969c', '#a8e0e6'],
    trunkColor: '#5c4b42',
    accentFlower: ['#74c0fc', '#b197fc'],
    ambientHex: 0xe8f7ff,
    sunHex: 0xffffff,
  },
  cinnabar_isle: {
    skyHex: 0x4a2433,
    fogHex: 0x6e3138,
    groundColors: ['#4c444d', '#3e3740', '#5c525e', '#322c34'],
    cliffColors: ['#362830', '#261b22', '#523438', '#ff5924'],
    roadColors: ['#6e5652', '#584340', '#856a64'],
    foliageColors: ['#a63228', '#d9480f', '#ff922b'],
    trunkColor: '#2d2326',
    accentFlower: ['#ff5924', '#ffd43b'],
    ambientHex: 0xffc4a8,
    sunHex: 0xff9d66,
  },
};

export function makePixelCanvas(size: number, draw: (ctx: CanvasRenderingContext2D, s: number) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function hash2(x: number, y: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) % 1000;
}

export interface BiomeTextureSet {
  ground: THREE.CanvasTexture;
  cliff: THREE.CanvasTexture;
  road: THREE.CanvasTexture;
  plaza: THREE.CanvasTexture;
  foliage: THREE.CanvasTexture;
  trunk: THREE.CanvasTexture;
  grassTuft: THREE.Texture;
  tallGrass: THREE.Texture;
  mushroom: THREE.Texture;
  mushroomAlt: THREE.Texture;
  flower: THREE.Texture;
  flowerAlt: THREE.Texture;
  bush: THREE.Texture;
  boulder: THREE.Texture;
  stump: THREE.Texture;
  signpost: THREE.Texture;
  lilyPad: THREE.Texture;
  lilyLotus: THREE.Texture;
  cattail: THREE.Texture;
  berryCluster: THREE.Texture;
  treeSprite: THREE.Texture;
  treeSprites: THREE.Texture[];
  flowers: THREE.Texture[];
  boulders: THREE.Texture[];
  mushrooms: THREE.Texture[];
  bushes: THREE.Texture[];
}

/**
 * Upgraded HD-2D Realistic Water ShaderMaterial:
 * - Multi-octave cross-wave analytical 3D surface normals (zero flat 3-band sticker look!)
 * - Schlick Fresnel sky/horizon reflection + viewing-angle depth translucency
 * - Live sun/moon specular glitter path + sunlit turquoise subsurface wave scattering
 * - Dual-layer animated underwater caustics + live raindrop impact ripple rings during rain/storms
 */
export function createPixelWaterMaterial(biome: BiomeId): THREE.ShaderMaterial {
  const isIce = biome === 'sky_glacier';
  const deepCol = new THREE.Color(isIce ? '#124a84' : '#0d3b66');
  const midCol = new THREE.Color(isIce ? '#1d72b8' : '#136f9c');
  const shallowCol = new THREE.Color(isIce ? '#56b4e9' : '#2ec4b6');
  const foamCol = new THREE.Color('#eef9ff');
  const initFogSrgb = new THREE.Color();
  new THREE.Color(BIOME_PALETTES[biome].fogHex).getRGB(initFogSrgb, THREE.SRGBColorSpace);

  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uDeep: { value: deepCol },
      uMid: { value: midCol },
      uShallow: { value: shallowCol },
      uFoam: { value: foamCol },
      uFogColor: { value: new THREE.Color().setRGB(initFogSrgb.r, initFogSrgb.g, initFogSrgb.b) },
      uSkyColor: { value: new THREE.Color('#7cc0ff') },
      uSunColor: { value: new THREE.Color('#fff5d6') },
      uSunDir: { value: new THREE.Vector3(0.48, 0.72, 0.44).normalize() },
      uDaylight: { value: 1.0 },
      uWindChop: { value: 0.25 },
      uRainRipples: { value: 0.0 },
      uOpacity: { value: 0.84 },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uWindChop;
      varying vec3 vWorldPos;
      varying float vWaveH;
      varying float vFogDepth;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float chop = 1.0 + uWindChop * 0.75;
        float w1 = sin(wp.x * 0.42 + uTime * 1.65 + cos(wp.z * 0.31) * 1.1) * 0.075;
        float w2 = cos(wp.z * 0.54 - uTime * 1.35 + wp.x * 0.24) * 0.055;
        float w3 = sin((wp.x * 0.72 - wp.z * 0.68) + uTime * 2.25) * 0.032;
        float wave = (w1 + w2 + w3) * chop;
        vec4 mv = viewMatrix * wp;
        vFogDepth = -mv.z;
        float waveAtten = 1.0 - smoothstep(48.0, 185.0, vFogDepth);
        wp.y += wave * waveAtten;
        mv = viewMatrix * wp;
        vWorldPos = wp.xyz;
        vWaveH = wave * waveAtten;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeep;
      uniform vec3 uMid;
      uniform vec3 uShallow;
      uniform vec3 uFoam;
      uniform vec3 uFogColor;
      uniform vec3 uSkyColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uDaylight;
      uniform float uWindChop;
      uniform float uRainRipples;
      uniform float uOpacity;
      varying vec3 vWorldPos;
      varying float vWaveH;
      varying float vFogDepth;

      float wHash(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }

      vec2 wHash2(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.xx + p3.yz) * p3.zy);
      }

      // Smooth gradient-like value noise (eliminates grid-aligned round blobs)
      float wNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
        return mix(
          mix(wHash(i), wHash(i + vec2(1.0, 0.0)), u.x),
          mix(wHash(i + vec2(0.0, 1.0)), wHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      // Non-repeating rotated anisotropic wave ridge FBM (elongated wind-carved ridges, ZERO round floating balls!)
      float waveField(vec2 p, float t, float detail) {
        const mat2 R1 = mat2( 0.80, -0.60,  0.60,  0.80);
        const mat2 R2 = mat2(-0.54, -0.84,  0.84, -0.54);
        const mat2 R3 = mat2( 0.36,  0.93, -0.93,  0.36);

        // Domain warp prevents any visible periodic tiling or drifting spheres
        vec2 warp = vec2(
          wNoise(p * 0.23 + vec2(t * 0.14, -t * 0.09)),
          wNoise(p * 0.27 + vec2(-t * 0.11, t * 0.16) + 19.4)
        ) - 0.5;
        vec2 q = p + warp * 2.1;

        float h = 0.0;
        // Octave 1: long wind-driven swells (stretched 2.4:1 along ridge axis)
        vec2 p1 = (R1 * q) * vec2(0.26, 0.62) + vec2(t * 0.34, t * 0.12);
        h += (1.0 - abs(wNoise(p1) * 2.0 - 1.0)) * 0.44;

        // Octave 2: crossed secondary wave trains (irrational scale & rotation)
        vec2 p2 = (R2 * q) * vec2(0.41, 0.98) + vec2(-t * 0.29, t * 0.42) + 7.3;
        h += (1.0 - abs(wNoise(p2) * 2.0 - 1.0)) * 0.29;

        // Octave 3: irregular mid chop ridges
        vec2 p3 = (R3 * q) * vec2(0.86, 1.85) + vec2(t * 0.52, -t * 0.37) - 11.8;
        h += (wNoise(p3) - 0.5) * 0.26 * (0.45 + 0.55 * detail);

        // Octave 4 & 5: fine crisp wind capillary ripples (creates realistic shimmering sunlit micro-facets!)
        if (detail > 0.04) {
          vec2 p4 = (R1 * q) * vec2(1.95, 3.80) + vec2(-t * 0.78, t * 0.61) + 23.1;
          vec2 p5 = (R2 * q) * vec2(3.60, 6.40) + vec2(t * 1.05, t * 0.82) - 5.9;
          h += (wNoise(p4) - 0.5) * 0.14 * detail;
          h += (wNoise(p5) - 0.5) * 0.075 * detail;
        }
        return h;
      }

      // True irregular Voronoi cellular edge filaments (F2 - F1): thin natural refracted light web, NEVER circular blobs!
      float waterCaustics(vec2 p, float t) {
        vec2 uv = p * 0.58;
        vec2 n = floor(uv);
        vec2 f = fract(uv);
        float d1 = 8.0;
        float d2 = 8.0;
        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j));
            vec2 o = wHash2(n + g);
            o = 0.5 + 0.42 * sin(t * 0.95 + 6.2831 * o);
            vec2 r = g + o - f;
            float d = dot(r, r);
            if (d < d1) {
              d2 = d1;
              d1 = d;
            } else if (d < d2) {
              d2 = d;
            }
          }
        }
        float edge = sqrt(d2) - sqrt(d1);
        return smoothstep(0.14, 0.015, edge);
      }

      // Irregular raindrop ripple rings (randomized spawn timing & jittered world positions)
      float rainRippleField(vec2 p, float t) {
        vec2 cell = floor(p * 0.62);
        vec2 local = fract(p * 0.62);
        vec2 rnd = wHash2(cell);
        vec2 center = 0.18 + rnd * 0.64;
        float speed = 0.85 + rnd.y * 0.65;
        float phase = fract(t * speed + rnd.x * 11.7);
        float dist = length(local - center);
        float ring = smoothstep(0.038, 0.0, abs(dist - phase * 0.40)) * (1.0 - phase) * (1.0 - phase);
        return ring;
      }

      void main() {
        float detailKeep = 1.0 - smoothstep(38.0, 170.0, vFogDepth);
        float chopScale = 0.28 + uWindChop * 0.24;
        vec2 p = vWorldPos.xz;

        // Sharp analytical 3D wave normal from fine finite differences
        float eps = mix(0.42, 0.11, detailKeep);
        float hC = waveField(p, uTime, detailKeep);
        float hX = waveField(p + vec2(eps, 0.0), uTime, detailKeep);
        float hZ = waveField(p + vec2(0.0, eps), uTime, detailKeep);
        vec3 N = normalize(vec3((hC - hX) * chopScale / eps, 1.0, (hC - hZ) * chopScale / eps));

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        vec3 H = normalize(L + V);
        vec3 R = reflect(-V, N);

        float ndv = max(dot(N, V), 0.0);
        // Physical Schlick Fresnel: deep translucent body straight down -> vivid sky/horizon reflection at grazing angles
        float fresnel = clamp(0.04 + 0.94 * pow(1.0 - ndv, 3.6), 0.0, 0.94);

        // Subtle organic body depth variation (smooth, NO patchy spots or round blobs!)
        float macroDepth = wNoise(p * 0.065 + vec2(3.2, -4.1));
        float ridgeLift = clamp((hC - 0.28) * 1.15 + vWaveH * 1.8, 0.0, 1.0);
        vec3 bodyCol = mix(uDeep, uMid, 0.32 + macroDepth * 0.32 + ridgeLift * 0.28);
        float dayLum = mix(0.24, 1.0, clamp(uDaylight, 0.0, 1.0));
        bodyCol *= dayLum;

        // Delicate underwater Voronoi light-web caustics (only visible looking steeply down, subtly refracted by wave normal)
        if (detailKeep > 0.05 && fresnel < 0.72) {
          float caust = waterCaustics(p + N.xz * 2.2, uTime) * detailKeep * (1.0 - fresnel) * dayLum;
          bodyCol += mix(uMid, uShallow, 0.7) * caust * 0.19;
        }

        // Subtle sunlit turquoise subsurface glow strictly on backlit wave ridges
        float sss = pow(clamp(dot(V, -L + N * 0.45), 0.0, 1.0), 4.0) * ridgeLift * dayLum;
        bodyCol += vec3(0.05, 0.34, 0.36) * sss * 0.55;

        // Realistic sky & horizon reflection broken organically by wave normals
        float skyGrad = clamp(R.y * 1.55 + 0.08, 0.0, 1.0);
        vec3 envRefl = mix(uFogColor, uSkyColor, smoothstep(0.04, 0.68, skyGrad));
        vec3 col = mix(bodyCol, envRefl, fresnel * 0.80);

        // Crisp micro-faceted GGX-like sun/moon glitter (fine shimmering streaks, ZERO big glowing balls!)
        float ndh = max(dot(N, H), 0.0);
        float specPin = pow(ndh, 360.0) * 1.85;
        float specMid = pow(ndh, 64.0) * 0.32;
        float specSheen = pow(ndh, 14.0) * 0.07;
        float specStrength = mix(0.28, 1.0, clamp(uDaylight, 0.0, 1.0));
        col += uSunColor * (specPin + specMid + specSheen) * specStrength;

        // Slope-driven wind-streak foam strictly along sharp curled wave crests (no circular spots!)
        float waveSlope = length(N.xz);
        float streakNoise = wNoise(vec2(p.x * 0.9 + p.y * 0.4, p.y * 2.8 - p.x * 1.2) + vec2(uTime * 0.32, -uTime * 0.21));
        float crestFoam = smoothstep(0.30 - uWindChop * 0.09, 0.52 - uWindChop * 0.08, waveSlope * 0.9 + streakNoise * 0.26) * ridgeLift * detailKeep;
        col = mix(col, uFoam * mix(0.42, 1.0, dayLum), crestFoam * (0.26 + uWindChop * 0.34));

        // Live raindrop ripples dancing across water when raining / storming!
        if (uRainRipples > 0.02 && detailKeep > 0.08) {
          float rr = rainRippleField(p, uTime) + rainRippleField(p * 1.23 + vec2(11.3, 5.7), uTime + 0.47) * 0.65;
          col += uFoam * clamp(rr, 0.0, 1.0) * uRainRipples * detailKeep * 0.36;
        }

        // Seamless horizon mist dissolve (zero seam with sky & terrain)
        float waterMist = clamp(
          smoothstep(54.0, 210.0, vFogDepth) * 0.72 +
          smoothstep(175.0, 480.0, vFogDepth) * 0.28,
          0.0,
          1.0
        );
        col = mix(col, uFogColor, waterMist);
        // Natural viewing-angle translucency: looking down reveals riverbed/shallow sand, grazing reflects sky
        float baseAlpha = mix(uOpacity * 0.84, 0.97, fresnel);
        float outAlpha = mix(baseAlpha, 1.0, waterMist);
        gl_FragColor = vec4(col, outAlpha);
      }
    `,
  });
}

const waterTexCache = new Map<string, THREE.CanvasTexture>();

/** Shimmering 32x32 nearest-neighbor pixel-art River & Lake Water tile texture per biome! */
export function getPixelWaterTexture(biome: BiomeId): THREE.CanvasTexture {
  const cached = waterTexCache.get(biome);
  if (cached) return cached;
  const isIce = biome === 'sky_glacier';
  const c0 = isIce ? '#339af0' : '#1c7ed6';
  const c1 = isIce ? '#4dabf7' : '#228be6';
  const c2 = isIce ? '#a5d8ff' : '#4dabf7';
  const hi = '#e7f5ff';
  const tex = makePixelCanvas(32, (ctx, s) => {
    ctx.fillStyle = c0;
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const wave = Math.sin(x * 0.42 + y * 0.25) + Math.cos(y * 0.55 - x * 0.18);
        if (wave > 0.35) {
          ctx.fillStyle = c1;
          ctx.fillRect(x, y, 1, 1);
        }
        if (wave > 1.05) {
          ctx.fillStyle = c2;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    // Crisp horizontal GBA pixel water shimmer streaks
    const ripples = [
      [3, 5, 6], [17, 8, 7], [9, 14, 5], [22, 18, 6], [4, 24, 7], [16, 28, 6],
    ];
    for (const [rx, ry, rw] of ripples) {
      ctx.fillStyle = c2;
      ctx.fillRect(rx, ry, rw, 1);
      ctx.fillStyle = hi;
      ctx.fillRect(rx + 1, ry, Math.max(2, rw - 3), 1);
    }
  });
  tex.repeat.set(22, 22);
  waterTexCache.set(biome, tex);
  return tex;
}

const emoteTexCache = new Map<string, THREE.CanvasTexture>();

/** Crisp 20x18 pixel-art speech bubble emote for living Hub & Map-Select protagonist + Pokémon! */
export function getPixelEmoteTexture(kind: 'heart' | 'music' | 'sparkle' | 'exclaim'): THREE.CanvasTexture {
  const cached = emoteTexCache.get(kind);
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = 20;
  c.height = 18;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  // White pixel speech bubble with dark ink border & tail
  ctx.fillStyle = '#161420';
  ctx.fillRect(2, 1, 16, 13);
  ctx.fillRect(1, 2, 18, 11);
  ctx.fillRect(8, 14, 4, 2);
  ctx.fillRect(9, 16, 2, 1);
  ctx.fillStyle = '#fffdf5';
  ctx.fillRect(2, 2, 16, 11);
  ctx.fillRect(9, 13, 2, 2);
  if (kind === 'heart') {
    ctx.fillStyle = '#fa5252';
    ctx.fillRect(6, 4, 3, 3);
    ctx.fillRect(11, 4, 3, 3);
    ctx.fillRect(7, 5, 6, 4);
    ctx.fillRect(8, 9, 4, 2);
    ctx.fillRect(9, 11, 2, 1);
    ctx.fillStyle = '#ffc9c9';
    ctx.fillRect(7, 5, 1, 1);
  } else if (kind === 'music') {
    ctx.fillStyle = '#339af0';
    ctx.fillRect(8, 4, 6, 2);
    ctx.fillRect(8, 6, 2, 5);
    ctx.fillRect(13, 6, 2, 4);
    ctx.fillRect(6, 9, 3, 2);
    ctx.fillRect(11, 8, 3, 2);
  } else if (kind === 'sparkle') {
    ctx.fillStyle = '#f59f00';
    ctx.fillRect(9, 3, 2, 9);
    ctx.fillRect(5, 7, 10, 2);
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(8, 6, 4, 3);
  } else {
    ctx.fillStyle = '#e03131';
    ctx.fillRect(9, 3, 2, 5);
    ctx.fillRect(9, 9, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  emoteTexCache.set(kind, tex);
  return tex;
}

const worldPropTexCache = new Map<string, THREE.Texture>();
const worldPropLoader = new THREE.TextureLoader();

/** Loads a crisp 64x64 nearest-neighbor transparent PNG world prop texture with instant caching! */
export function loadWorldPropTex(url: string): THREE.Texture {
  const cached = worldPropTexCache.get(url);
  if (cached) return cached;
  const tex = worldPropLoader.load(url);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  worldPropTexCache.set(url, tex);
  return tex;
}



/** Generates rich nearest-neighbor 32x32 / 16x16 GBA/PokeBonk-style pixel textures for a biome */

export function getBiomePreviewStyle(biome: BiomeId): string {
  const p = BIOME_PALETTES[biome];
  return `linear-gradient(180deg, #${p.skyHex.toString(16).padStart(6, '0')} 0%, #${p.skyHex.toString(16).padStart(6, '0')} 36%, ${p.cliffColors[0]} 36%, ${p.cliffColors[1]} 62%, ${p.groundColors[0]} 62%, ${p.groundColors[1]} 100%)`;
}

/**
 * High-Craft 48x56 Fine 1px NDS HGSS/BW Overworld Pixel Protagonist Sprites!
 * Supports 'red' | 'misty' | 'brock' | 'blue' across 4 directions x 5 frames (idle0, idle1, 0, 1, jump)
 * with sculpted anime chibi proportions, expressive shaded eyes, detailed jackets/backpacks,
 * white-soled sneakers, knee-bend stride kinematics, and crisp 1px #14141c outer contour outline.
 */
