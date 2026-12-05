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
  // Author all water colors in unified sRGB space (matching uFogColor/uSkyColor/uSunColor updated by Survivors3DArena)
  // Inspired by Inkwell Rebirth's deep glassy indigo-sapphire water with crisp sunlit ripple glints & luminous shore rings!
  const toSrgbColor = (hex: THREE.ColorRepresentation) => {
    const out = new THREE.Color();
    new THREE.Color(hex).getRGB(out, THREE.SRGBColorSpace);
    return out;
  };
  const deepCol = toSrgbColor(isIce ? '#152b54' : '#13264a');
  const midCol = toSrgbColor(isIce ? '#234c82' : '#1e4a76');
  const shallowCol = toSrgbColor(isIce ? '#4584b8' : '#2d7a96');
  const foamCol = toSrgbColor('#e6f4ff');
  const initFogSrgb = toSrgbColor(BIOME_PALETTES[biome].fogHex);
  const initSkySrgb = toSrgbColor('#7cc0ff');
  const initSunSrgb = toSrgbColor('#fff3c4');

  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uDeep: { value: deepCol },
      uMid: { value: midCol },
      uShallow: { value: shallowCol },
      uFoam: { value: foamCol },
      uFogColor: { value: initFogSrgb },
      uSkyColor: { value: initSkySrgb },
      uSunColor: { value: initSunSrgb },
      uSunDir: { value: new THREE.Vector3(0.48, 0.72, 0.44).normalize() },
      uDaylight: { value: 1.0 },
      uWindChop: { value: 0.25 },
      uRainRipples: { value: 0.0 },
      uOpacity: { value: 0.91 },
    },
    vertexShader: `
      attribute vec4 aWaterFlow;
      uniform float uTime;
      uniform float uWindChop;
      varying vec3 vWorldPos;
      varying float vWaveH;
      varying float vFogDepth;
      varying vec4 vWaterFlow;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vec2 fDir = length(aWaterFlow.xy) > 0.01 ? normalize(aWaterFlow.xy) : vec2(0.82, 0.57);
        float fSpd = max(0.35, aWaterFlow.z);
        // Use fixed world-space swell waves (never dot(wp.xz, varyingFlowDir) which stretches at large coordinates!)
        float chop = 1.0 + uWindChop * 0.7;
        float w1 = sin(wp.x * 0.36 + wp.z * 0.24 - uTime * 1.9 + cos(wp.z * 0.28 - wp.x * 0.19) * 0.75) * 0.062;
        float w2 = cos(wp.z * 0.44 - wp.x * 0.31 - uTime * 1.45) * 0.040;
        float wave = (w1 + w2) * chop * (1.0 - aWaterFlow.w * 0.55);
        vec4 mv = viewMatrix * wp;
        vFogDepth = -mv.z;
        float waveAtten = 1.0 - smoothstep(48.0, 185.0, vFogDepth);
        wp.y += wave * waveAtten;
        mv = viewMatrix * wp;
        vWorldPos = wp.xyz;
        vWaveH = wave * waveAtten;
        vWaterFlow = vec4(fDir, fSpd, aWaterFlow.w);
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
      varying vec4 vWaterFlow;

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

      // Smooth quintic value noise (eliminates grid-aligned round blobs)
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

      // Fixed world-space rotated anisotropic wave height (ZERO varying-vector coordinate rotation = ZERO triangle stretch!)
      float worldWaveBase(vec2 p, float detail) {
        const mat2 R1 = mat2(0.84, -0.54, 0.54, 0.84);
        const mat2 R2 = mat2(0.39, -0.92, 0.92, 0.39);
        const mat2 R3 = mat2(-0.71, -0.70, 0.70, -0.71);

        vec2 warp = vec2(
          wNoise(p * 0.22 + vec2(2.3, -4.1)),
          wNoise(p * 0.20 + vec2(-7.1, 11.4))
        ) - 0.5;
        vec2 q = p + warp * 1.45;

        float h = 0.0;
        vec2 p1 = (R1 * q) * vec2(0.32, 0.58);
        h += (1.0 - abs(wNoise(p1) * 2.0 - 1.0)) * 0.42;

        vec2 p2 = (R2 * q) * vec2(0.54, 0.98) + 7.3;
        h += (1.0 - abs(wNoise(p2) * 2.0 - 1.0)) * 0.28;

        vec2 p3 = (R3 * q) * vec2(1.05, 1.85) - 11.8;
        h += (wNoise(p3) - 0.5) * 0.26 * (0.45 + 0.55 * detail);

        if (detail > 0.04) {
          vec2 p4 = (R1 * q) * vec2(2.15, 3.45) + 23.1;
          vec2 p5 = (R2 * q) * vec2(3.9, 5.2) - 5.9;
          h += (wNoise(p4) - 0.5) * 0.14 * detail;
          h += (wNoise(p5) - 0.5) * 0.075 * detail;
        }
        return h;
      }

      // Local directional elongation in rivers using small bounded world-space taps along flowDir (origin-independent!)
      float directionalWaveSample(vec2 p, vec2 flowDir, float riverAmt, float detail) {
        float c = worldWaveBase(p, detail);
        if (riverAmt < 0.05) return c;
        float tapDist = 0.52 * riverAmt;
        float f = worldWaveBase(p + flowDir * tapDist, detail * 0.65);
        float b = worldWaveBase(p - flowDir * tapDist, detail * 0.65);
        return mix(c, (c * 0.46 + f * 0.27 + b * 0.27), riverAmt * 0.72);
      }

      // Valve-style bounded dual-phase flowmap advection: rushes smoothly downstream with ZERO stretching at any world pos or time!
      float waveFieldFlow(vec2 p, vec2 flowDir, float flowSpd, float riverAmt, float t, float detail) {
        float cycle = 0.24 + flowSpd * 0.11;
        float ph0 = fract(t * cycle);
        float ph1 = fract(t * cycle + 0.5);
        float blend = abs(2.0 * ph0 - 1.0);
        float travel = 2.2 + flowSpd * 1.65;
        float h0 = directionalWaveSample(p - flowDir * (ph0 * travel), flowDir, riverAmt, detail);
        float h1 = directionalWaveSample(p - flowDir * (ph1 * travel) + vec2(3.7, -2.9), flowDir, riverAmt, detail);
        return mix(h0, h1, blend);
      }

      // True irregular Voronoi cellular edge filaments (F2 - F1) in pure world space
      float voronoiCausticsRaw(vec2 p, float t) {
        vec2 uv = p * 0.54;
        vec2 n = floor(uv);
        vec2 f = fract(uv);
        float d1 = 8.0;
        float d2 = 8.0;
        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j));
            vec2 o = wHash2(n + g);
            o = 0.5 + 0.42 * sin(t * 0.9 + 6.2831 * o);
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
        return smoothstep(0.13, 0.015, edge);
      }

      // Bounded dual-phase downstream-advected caustics (never stretches over time!)
      float waterCausticsFlow(vec2 p, vec2 flowDir, float flowSpd, float t) {
        float cycle = 0.16 + flowSpd * 0.08;
        float ph0 = fract(t * cycle);
        float ph1 = fract(t * cycle + 0.5);
        float blend = abs(2.0 * ph0 - 1.0);
        float travel = 1.8 + flowSpd * 1.3;
        float c0 = voronoiCausticsRaw(p - flowDir * (ph0 * travel), t);
        float c1 = voronoiCausticsRaw(p - flowDir * (ph1 * travel) + vec2(2.3, -3.1), t);
        return mix(c0, c1, blend);
      }

      // Local-tap elongated flowing foam/current streak in bounded dual-phase world space (ZERO triangle seams!)
      float flowStreakSample(vec2 p, vec2 flowDir, float scale) {
        vec2 q = p * scale;
        vec2 stepDir = flowDir * (0.65 * scale);
        float s0 = wNoise(q);
        float s1 = wNoise(q + stepDir);
        float s2 = wNoise(q - stepDir);
        return s0 * 0.44 + s1 * 0.28 + s2 * 0.28;
      }

      float flowRibbonField(vec2 p, vec2 flowDir, float flowSpd, float t, float scale) {
        float cycle = 0.22 + flowSpd * 0.13;
        float ph0 = fract(t * cycle);
        float ph1 = fract(t * cycle + 0.5);
        float blend = abs(2.0 * ph0 - 1.0);
        float travel = 2.6 + flowSpd * 2.1;
        float r0 = flowStreakSample(p - flowDir * (ph0 * travel), flowDir, scale);
        float r1 = flowStreakSample(p - flowDir * (ph1 * travel) + vec2(5.1, -4.3), flowDir, scale);
        return mix(r0, r1, blend);
      }

      // Irregular concentric raindrop ripple rings in pure world space (stays crisp and circular!)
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
        vec2 flowDir = length(vWaterFlow.xy) > 0.01 ? normalize(vWaterFlow.xy) : vec2(0.82, 0.57);
        float flowSpd = max(0.35, vWaterFlow.z);
        float shoreMask = clamp(vWaterFlow.w, 0.0, 1.0);
        float riverAmt = smoothstep(0.75, 1.55, flowSpd);

        float chopScale = 0.28 + uWindChop * 0.22 + riverAmt * 0.12;
        vec2 p = vWorldPos.xz;

        // Sharp analytical 3D wave normal from bounded flow-advected heightfield
        float eps = mix(0.42, 0.12, detailKeep);
        float hC = waveFieldFlow(p, flowDir, flowSpd, riverAmt, uTime, detailKeep);
        float hX = waveFieldFlow(p + vec2(eps, 0.0), flowDir, flowSpd, riverAmt, uTime, detailKeep);
        float hZ = waveFieldFlow(p + vec2(0.0, eps), flowDir, flowSpd, riverAmt, uTime, detailKeep);
        vec3 N = normalize(vec3((hC - hX) * chopScale / eps, 1.0, (hC - hZ) * chopScale / eps));

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        vec3 H = normalize(L + V);
        vec3 R = reflect(-V, N);

        float ndv = max(dot(N, V), 0.0);
        float fresnel = clamp(0.04 + 0.94 * pow(1.0 - ndv, 3.6), 0.0, 0.94);

        // Inkwell-Rebirth Glassy Water Body: deep indigo-sapphire currents -> stepped teal-azure pockets -> luminous shallow banks!
        float macroDepth = wNoise(p * 0.14 + vec2(3.2, -4.1));
        float flowDepth = flowRibbonField(p, flowDir, flowSpd * 0.55, uTime * 0.65, 0.22);
        float ridgeLift = clamp((hC - 0.26) * 1.15 + vWaveH * 1.8, 0.0, 1.0);
        float depthBand = clamp(macroDepth * 0.48 + flowDepth * 0.34 + ridgeLift * 0.28, 0.0, 1.0);
        vec3 bodyCol = mix(uDeep, uMid, smoothstep(0.24, 0.76, depthBand));
        bodyCol = mix(bodyCol, uShallow, shoreMask * 0.58);
        float dayLum = mix(0.32, 1.0, clamp(uDaylight, 0.0, 1.0));
        bodyCol *= dayLum;

        // Delicate downstream-flowing underwater Voronoi caustics (bounded dual-phase!)
        if (detailKeep > 0.05 && fresnel < 0.76) {
          float caust = waterCausticsFlow(p + N.xz * 2.0, flowDir, flowSpd, uTime) * detailKeep * (1.0 - fresnel * 0.7) * dayLum;
          bodyCol += mix(uMid, uShallow, 0.78) * caust * (0.22 + shoreMask * 0.20);
        }

        // Sunlit turquoise subsurface scattering on backlit wave ridges
        float sss = pow(clamp(dot(V, -L + N * 0.45), 0.0, 1.0), 3.6) * ridgeLift * dayLum;
        bodyCol += vec3(0.08, 0.36, 0.44) * sss * 0.46;

        // Restrained glassy sky Fresnel reflection (keeps rivers deep, glassy indigo-sapphire — NEVER washed-out flat grey!)
        float skyGrad = clamp(R.y * 1.45 + 0.06, 0.0, 1.0);
        vec3 envRefl = mix(uMid * 1.25, uSkyColor, smoothstep(0.08, 0.72, skyGrad));
        vec3 col = mix(bodyCol, envRefl, fresnel * 0.36);

        // Inkwell-Rebirth Signature Crisp Pixel-Art Water Ripple Glints (animated fine sunlit cream/periwinkle shimmer streaks!)
        if (detailKeep > 0.04) {
          vec2 wpSnap = floor(p * 3.2) / 3.2;
          float rippleWave = sin(wpSnap.y * 2.8 + 1.9 * sin(wpSnap.x * 0.75 + uTime * 0.8) - uTime * (1.5 + flowSpd * 0.9));
          float rippleBreak = wNoise(wpSnap * 0.75 - flowDir * uTime * 0.45);
          float pixelGlint = smoothstep(0.88, 0.96, rippleWave) * smoothstep(0.46, 0.72, rippleBreak) * detailKeep;
          vec3 glintCol = mix(vec3(0.62, 0.80, 0.98), vec3(1.0, 0.95, 0.76), smoothstep(0.35, 0.75, uDaylight) * 0.65);
          col = mix(col, glintCol, pixelGlint * (0.58 + 0.24 * dayLum));
        }

        // Crisp micro-faceted sun/moon glitter
        float ndh = max(dot(N, H), 0.0);
        float specPin = pow(ndh, 280.0) * 1.45;
        float specMid = pow(ndh, 52.0) * 0.28;
        float specSheen = pow(ndh, 14.0) * 0.06;
        float specStrength = mix(0.32, 1.0, clamp(uDaylight, 0.0, 1.0));
        col += uSunColor * (specPin + specMid + specSheen) * specStrength;

        // Bounded dual-phase downstream river current ribbons & crisp Inkwell shoreline foam contour rings!
        if (detailKeep > 0.05) {
          float rib1 = flowRibbonField(p + N.xz * 0.9, flowDir, flowSpd, uTime, 0.58);
          float rib2 = flowRibbonField(p - N.xz * 0.7 + vec2(4.2, 7.8), flowDir, flowSpd * 1.15, uTime + 1.3, 1.05);
          float streamRibbon = smoothstep(0.62, 0.80, rib1 * 0.58 + rib2 * 0.48) * (riverAmt * 0.62 + shoreMask * 0.30) * detailKeep;
          col = mix(col, uFoam * mix(0.55, 1.0, dayLum), streamRibbon * 0.44);

          // Crisp animated double shoreline lap ring hugging riverbanks & stones
          float bankWave = flowRibbonField(p, flowDir, flowSpd * 0.8, uTime, 0.68);
          float shoreLine = smoothstep(0.62, 0.86, shoreMask + bankWave * 0.20 - 0.10);
          float innerLap = smoothstep(0.42, 0.49, shoreMask + sin(uTime * 2.2 + bankWave * 6.0) * 0.05) *
                           (1.0 - smoothstep(0.52, 0.60, shoreMask + sin(uTime * 2.2 + bankWave * 6.0) * 0.05));
          float bankFoam = clamp(shoreLine * 0.62 + innerLap * 0.42, 0.0, 1.0) * detailKeep;
          col = mix(col, uFoam * mix(0.58, 1.0, dayLum), bankFoam);
        }

        // Slope-driven wind-streak foam on steep curled crests (bounded dual-phase!)
        float waveSlope = length(N.xz);
        float streakNoise = flowRibbonField(p, flowDir, flowSpd * 0.7, uTime, 0.75);
        float crestFoam = smoothstep(0.30 - uWindChop * 0.09, 0.52 - uWindChop * 0.08, waveSlope * 0.9 + streakNoise * 0.24) * ridgeLift * detailKeep;
        col = mix(col, uFoam * mix(0.50, 1.0, dayLum), crestFoam * (0.28 + uWindChop * 0.32));

        // Live raindrop ripples when raining / storming (pure world space = crisp circular rings!)
        if (uRainRipples > 0.02 && detailKeep > 0.08) {
          float rr = rainRippleField(p, uTime) + rainRippleField(p * 1.23 + vec2(11.3, 5.7), uTime + 0.47) * 0.65;
          col += uFoam * clamp(rr, 0.0, 1.0) * uRainRipples * detailKeep * 0.36;
        }

        // Seamless horizon mist dissolve
        float waterMist = clamp(
          smoothstep(54.0, 210.0, vFogDepth) * 0.72 +
          smoothstep(175.0, 480.0, vFogDepth) * 0.28,
          0.0,
          1.0
        );
        col = mix(col, uFogColor, waterMist);
        float baseAlpha = mix(uOpacity * (0.94 - shoreMask * 0.14), 0.98, fresnel);
        float outAlpha = mix(baseAlpha, 1.0, waterMist);
        // Convert unified sRGB -> linear and let Three.js #include <colorspace_fragment> encode to sRGB on screen
        // while writing true linear into offscreen Ink-Style RT (crystal-clear sapphire rivers in BOTH native & Ink-Style modes!)
        gl_FragColor = vec4(pow(max(col, vec3(0.0)), vec3(2.2)), outAlpha);
        #include <colorspace_fragment>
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
