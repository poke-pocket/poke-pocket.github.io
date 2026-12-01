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
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.53);
        return fract(p.x * p.y);
      }

      vec2 wHash2(vec2 p) {
        p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
        return fract(sin(p) * 43758.5453);
      }

      float wNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(wHash(i), wHash(i + vec2(1.0, 0.0)), u.x),
          mix(wHash(i + vec2(0.0, 1.0)), wHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      // Smooth 4-octave directional cross-wave heightfield for analytical 3D water normals
      float waveField(vec2 p, float t, float detail) {
        float h = 0.0;
        // Primary broad swell
        h += sin(p.x * 0.52 + p.y * 0.28 + t * 1.45) * 0.34;
        h += cos(p.y * 0.64 - p.x * 0.36 + t * 1.18) * 0.28;
        // Mid-scale wind ripples (two crossed directions)
        h += (wNoise(p * 0.62 + vec2(t * 0.42, -t * 0.24)) - 0.5) * 0.52;
        h += (wNoise(p * 1.18 + vec2(-t * 0.36, t * 0.48) + 4.7) - 0.5) * 0.30 * detail;
        // Crisp high-frequency capillary shimmer
        h += (wNoise(p * 2.45 + vec2(t * 0.72, t * 0.38) - 2.3) - 0.5) * 0.16 * detail;
        return h;
      }

      // Dual-layer Voronoi/sine underwater caustics shimmer
      float waterCaustics(vec2 p, float t) {
        vec2 uv1 = p * 0.72 + vec2(t * 0.18, -t * 0.14);
        vec2 uv2 = p * 0.96 + vec2(-t * 0.15, t * 0.21) + vec2(3.1, 1.7);
        float c1 = abs(sin(uv1.x * 3.1 + sin(uv1.y * 2.7 + t * 0.8)) * cos(uv1.y * 3.3 - cos(uv1.x * 2.4)));
        float c2 = abs(sin(uv2.x * 2.9 - cos(uv2.y * 3.1 - t * 0.7)) * cos(uv2.y * 2.8 + sin(uv2.x * 2.6)));
        float web = pow(1.0 - min(c1, c2), 3.4);
        return clamp(web, 0.0, 1.0);
      }

      // Animated raindrop ripple rings across lake/ocean surface when raining
      float rainRippleField(vec2 p, float t) {
        vec2 cell = floor(p * 0.55);
        vec2 local = fract(p * 0.55);
        vec2 rnd = wHash2(cell);
        vec2 center = 0.2 + rnd * 0.6;
        float phase = fract(t * 1.15 + rnd.x * 6.28);
        float dist = length(local - center);
        float ring = smoothstep(0.055, 0.0, abs(dist - phase * 0.42)) * (1.0 - phase);
        return ring;
      }

      void main() {
        float detailKeep = 1.0 - smoothstep(42.0, 175.0, vFogDepth);
        float chopScale = 0.24 + uWindChop * 0.22;
        vec2 p = vWorldPos.xz;

        // Analytical 3D wave normal via finite differences
        float eps = mix(0.45, 0.18, detailKeep);
        float hC = waveField(p, uTime, detailKeep);
        float hX = waveField(p + vec2(eps, 0.0), uTime, detailKeep);
        float hZ = waveField(p + vec2(0.0, eps), uTime, detailKeep);
        vec3 N = normalize(vec3((hC - hX) * chopScale / eps, 1.0, (hC - hZ) * chopScale / eps));

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        vec3 R = reflect(-V, N);

        float ndv = max(dot(N, V), 0.0);
        float ndl = max(dot(N, L), 0.0);
        // Physical Schlick Fresnel: transparent deep water straight down -> bright sky reflection at grazing angles!
        float fresnel = clamp(0.05 + 0.92 * pow(1.0 - ndv, 3.2), 0.0, 0.92);

        // Rich body color gradient from deep marine troughs to luminous turquoise crests
        float crest = smoothstep(-0.35, 0.55, hC + vWaveH * 2.2);
        vec3 bodyCol = mix(uDeep, uMid, smoothstep(0.0, 0.65, crest));
        bodyCol = mix(bodyCol, uShallow, smoothstep(0.55, 1.0, crest) * 0.55);
        // Modulate water luminosity naturally with day/night cycle
        float dayLum = mix(0.28, 1.0, clamp(uDaylight, 0.0, 1.0));
        bodyCol *= dayLum;

        // Underwater refracted caustics visible primarily when looking steeper down into the water
        float caust = waterCaustics(p + N.xz * 1.4, uTime) * detailKeep * (1.0 - fresnel) * dayLum;
        bodyCol += uShallow * caust * 0.34;

        // Sunlit emerald-aqua subsurface scattering through thin wave crests
        float sss = pow(clamp(dot(V, -L + N * 0.55), 0.0, 1.0), 3.0) * crest * dayLum;
        bodyCol += vec3(0.08, 0.42, 0.40) * sss * 0.65;

        // Sky & horizon reflection modulated by wave normal perturbation
        float skyGrad = clamp(R.y * 1.4 + 0.12, 0.0, 1.0);
        vec3 envRefl = mix(uFogColor, uSkyColor, smoothstep(0.05, 0.72, skyGrad));
        vec3 col = mix(bodyCol, envRefl, fresnel * 0.76);

        // Dual-lobe sun/moon specular glitter path (broad solar sheen + sparkling diamond glints!)
        float specTight = pow(max(dot(R, L), 0.0), 110.0) * (0.75 + detailKeep * 0.85);
        float specBroad = pow(max(dot(R, L), 0.0), 18.0) * 0.24;
        // Subtle crisp micro-sparkle on sunlit crests
        float glintNoise = wNoise(p * 3.8 + N.xz * 6.0 + vec2(uTime * 0.9, -uTime * 0.55));
        float sparkle = smoothstep(0.76, 0.94, glintNoise) * pow(max(dot(R, L), 0.0), 22.0) * detailKeep;
        float specStrength = mix(0.32, 1.0, clamp(uDaylight, 0.0, 1.0));
        col += uSunColor * (specTight * 1.15 + specBroad + sparkle * 1.35) * specStrength;

        // Soft organic wind whitecaps only on choppy high crests
        float foamNoise = wNoise(p * 1.85 + vec2(uTime * 0.35, -uTime * 0.25));
        float foamMask = smoothstep(0.66 - uWindChop * 0.16, 0.88 - uWindChop * 0.10, crest * 0.65 + foamNoise * 0.48) * detailKeep;
        col = mix(col, uFoam * mix(0.45, 1.0, dayLum), foamMask * (0.28 + uWindChop * 0.32));

        // Live raindrop ripples dancing across water when raining / storming!
        if (uRainRipples > 0.02 && detailKeep > 0.08) {
          float rr = rainRippleField(p, uTime) + rainRippleField(p + vec2(11.3, 5.7), uTime + 0.47) * 0.7;
          col += uFoam * clamp(rr, 0.0, 1.0) * uRainRipples * detailKeep * 0.42;
        }

        // Seamless horizon mist dissolve (zero seam with sky & terrain)
        float waterMist = clamp(
          smoothstep(54.0, 210.0, vFogDepth) * 0.72 +
          smoothstep(175.0, 480.0, vFogDepth) * 0.28,
          0.0,
          1.0
        );
        col = mix(col, uFogColor, waterMist);
        // Translucency: clearer when looking straight down so submerged riverbeds/beaches show natural depth gradient!
        float baseAlpha = mix(uOpacity * 0.86, 0.97, fresnel);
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
