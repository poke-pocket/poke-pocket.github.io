import * as THREE from 'three';
import {
  PARTICLE_KIND,
  type PhysicalParticleField3D,
} from './physicalParticleField3D';
import { tagSceneCategory3D } from './pixelStylePipeline3D';
import type {
  DestructionWeatherContext,
  TerrainDeformationRegion,
  WorldDestructionRecoverySpeed,
} from './worldDestructionState3D';

/**
 * Shared Real 3D Surface Accumulation Engine (`worldSurfaceAccumulation3D`):
 *
 * Keeps **non-bedrock elemental accumulation layers** (Snow/Frost Drifts from Blizzard/Ice Beam
 * and Pooled Water Sheets from Hydro Pump/Surf) COMPLETELY SEPARATE from solid ground bedrock
 * deformation (`terrainMesh`):
 *  - Underlying grass/dirt/rock terrain stays genuinely untouched (never fake-lifted green ground!).
 *  - Tagged `'terrain'` (NOT `'vfx'`) so both layers participate in true 3D terrain depth sorting
 *    under Ink-Style and NEVER smear on top of character sprites!
 *  - **Snow (`snowMesh`)**: solid pixel-dithered opaque 3D snowbanks (`depthWrite: true`) that pile
 *    vertically with unlimited stacking on top of untouched ground; characters sink ~14cm ankle-deep
 *    and walk cleanly on top of deep drifts (`sampleWalkableSnowOffset`).
 *  - **Water (`waterMesh`)**: physically accurate liquid hydrology — on flat/sloped ground it spreads
 *    outward into a crisp ankle-deep glistening sheet (`<= 0.10m`, NEVER a floating jello dome!),
 *    while inside real craters, Earthquake fissures, or valleys it fills horizontally as a flat pond!
 */

export type SurfaceAccumulationKind = 'snow' | 'water' | 'sludge' | 'sand' | 'mud';

export interface SurfaceAccumulationDeposit {
  id: string;
  kind: SurfaceAccumulationKind;
  x: number;
  /** Terrain elevation (meters) at deposit center for 3D cliff vertical isolation */
  originY: number;
  z: number;
  radius: number;
  thickness: number;
  originalThickness: number;
  dirAngle: number;
  seed: number;
  animProgress: number;
  animDuration: number;
  /** Cached local basin floor & rim elevation for physically horizontal water ponding */
  basinFloorY: number;
  basinRimY: number;
}

export interface WorldSurfaceAccumulation3D {
  group: THREE.Group;
  snowMesh: THREE.Mesh;
  waterMesh: THREE.Mesh;
  sludgeMesh: THREE.Mesh;
  sandMesh: THREE.Mesh;
  mudMesh: THREE.Mesh;
  setCenter: (cx: number, cz: number) => void;
  addDeposit: (params: {
    kind: SurfaceAccumulationKind;
    x: number;
    z: number;
    radius: number;
    thickness: number;
    dirAngle?: number;
    seed?: number;
    instant?: boolean;
  }) => SurfaceAccumulationDeposit;
  applyElementalReaction: (params: {
    kind: 'fire' | 'ice' | 'water' | 'fairy' | 'poison';
    x: number;
    z: number;
    radius: number;
    power: number;
  }) => {
    meltedSnow: number;
    evaporatedWater: number;
    frozenWater: number;
    ignitedSludge: number;
    washedSludge: number;
    purifiedSludge: number;
    mudFromSand: number;
    driedMud: number;
  };
  /** Sample real accumulated snow, water, sludge, sand & mud thickness (meters) at world `(wx, wz)` */
  sampleDepthAt: (wx: number, wz: number) => { snow: number; water: number; sludge: number; sand: number; mud: number };
  /** Walkable height offset above bedrock when walking on piled snowdrifts or sand dunes */
  sampleWalkableSnowOffset: (wx: number, wz: number) => number;
  syncToTerrain: (bounds?: TerrainDeformationRegion) => void;
  tick: (
    dt: number,
    nowSec: number,
    weather: DestructionWeatherContext,
    recoverySpeed: WorldDestructionRecoverySpeed,
  ) => { changed: boolean };
  getDepositCount: () => number;
  clearAll: () => void;
  dispose: () => void;
}

export const MAX_DEPOSITS = 320;
const FLAT_WATER_MAX_SHEET_M = 0.095; // Max ankle-deep water film thickness on flat/uncontained ground!
const FLAT_MUD_MAX_SHEET_M = 0.135; // Thick glistening mud layer on flat ground (deepens inside craters!)
const SNOW_MAX_REPOSE_SLOPE = 0.56; // ~29.2 deg natural snow Angle of Repose (never stacks into pointy needle!)
const SAND_MAX_REPOSE_SLOPE = 0.62; // ~31.8 deg natural dry desert sand dune Angle of Repose!
const SNOW_REPOSE_PASSES = 8;

let activeGlobalSurfaceAccumulation: WorldSurfaceAccumulation3D | null = null;

export function setActiveWorldSurfaceAccumulation3D(mgr: WorldSurfaceAccumulation3D | null): void {
  activeGlobalSurfaceAccumulation = mgr;
}

export function sampleActiveWalkableSnowOffset3D(wx: number, wz: number): number {
  return activeGlobalSurfaceAccumulation ? activeGlobalSurfaceAccumulation.sampleWalkableSnowOffset(wx, wz) : 0;
}

const RECOVERY_MULT: Record<WorldDestructionRecoverySpeed, number> = {
  permanent: 0,
  slow: 0.45,
  normal: 1.0,
  fast: 2.6,
};

function smoothstep01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

const SNOW_DRIFT_VERT = /* glsl */ `
attribute float aDepth;
varying float vDepth;
varying vec3 vWorldPos;
varying vec3 vNormalW;

void main() {
  vDepth = aDepth;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const SNOW_DRIFT_FRAG = /* glsl */ `
uniform float uTime;
uniform float uLightScale;

varying float vDepth;
varying vec3 vWorldPos;
varying vec3 vNormalW;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  // Crisp pixel-dithered snowdrift edge (zero muddy translucent overlap!)
  vec2 pxCell = floor(vWorldPos.xz * 4.5);
  float grain = hash21(pxCell);
  if (vDepth < 0.025) discard;
  if (vDepth < 0.09 && grain > smoothstep(0.025, 0.09, vDepth)) discard;

  float sparkle = step(0.955, hash21(pxCell + floor(uTime * 1.6) * 0.13));

  vec3 sunDir = normalize(vec3(0.45, 0.85, 0.35));
  float ndl = clamp(dot(normalize(vNormalW), sunDir), 0.0, 1.0);
  float band = floor(ndl * 4.0 + 0.35) / 4.0;

  vec3 shadowBlue = vec3(0.62, 0.83, 0.96);
  vec3 snowWhite = vec3(0.95, 0.99, 1.00);
  vec3 glacierCore = vec3(0.72, 0.93, 1.00);

  float thickFactor = clamp(vDepth / 1.4, 0.0, 1.0);
  vec3 baseCol = mix(snowWhite, glacierCore, thickFactor * 0.32);
  vec3 col = mix(shadowBlue, baseCol, 0.44 + band * 0.56);
  col += (grain - 0.5) * 0.045;
  col += vec3(0.18, 0.24, 0.28) * sparkle;
  col *= clamp(uLightScale, 0.45, 1.18);

  gl_FragColor = vec4(col, 1.0);
}
`;

const POOL_WATER_VERT = /* glsl */ `
attribute float aDepth;
uniform float uTime;

varying float vDepth;
varying vec3 vWorldPos;

void main() {
  vDepth = aDepth;
  vec3 pos = position;
  if (aDepth > 0.015) {
    float ripple = sin(pos.x * 2.4 + uTime * 3.4) * cos(pos.z * 2.2 - uTime * 2.9) * 0.014;
    pos.y += ripple * clamp(aDepth * 4.0, 0.0, 1.0);
  }
  vec4 wp = modelMatrix * vec4(pos, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const POOL_WATER_FRAG = /* glsl */ `
uniform float uTime;
uniform float uLightScale;

varying float vDepth;
varying vec3 vWorldPos;

void main() {
  if (vDepth < 0.016) discard;

  vec2 uvPx = floor(vWorldPos.xz * 4.0) * 0.25;
  float w1 = sin(uvPx.x * 2.7 + uTime * 2.8 + sin(uvPx.y * 1.9));
  float w2 = cos(uvPx.y * 3.0 - uTime * 2.4 + cos(uvPx.x * 1.6));
  float caustic = smoothstep(0.56, 0.90, (w1 + w2) * 0.5 + 0.5);

  vec3 shallowCol = vec3(0.28, 0.75, 0.94);
  vec3 deepCol = vec3(0.08, 0.38, 0.72);
  vec3 foamCol = vec3(0.90, 0.98, 1.00);

  float depthT = clamp(vDepth / 0.75, 0.0, 1.0);
  vec3 col = mix(shallowCol, deepCol, depthT);

  // Subtle frothy shoreline edge where water laps onto dry grass/stone
  float shoreFoam = 1.0 - smoothstep(0.016, 0.055, vDepth);
  float foamNoise = step(0.45, sin(uvPx.x * 3.6 + uvPx.y * 3.2 + uTime * 2.1) * 0.5 + 0.5);
  col = mix(col, foamCol, clamp(shoreFoam * 0.68 + caustic * 0.24 + shoreFoam * foamNoise * 0.2, 0.0, 0.85));
  col *= clamp(uLightScale, 0.45, 1.18);

  float alpha = mix(0.46, 0.82, depthT) * smoothstep(0.016, 0.042, vDepth);
  gl_FragColor = vec4(col, alpha);
}
`;

const TOXIC_SLUDGE_VERT = /* glsl */ `
attribute float aDepth;
uniform float uTime;

varying float vDepth;
varying vec3 vWorldPos;

void main() {
  vDepth = aDepth;
  vec3 pos = position;
  if (aDepth > 0.015) {
    float boil = sin(pos.x * 3.1 + uTime * 2.6) * cos(pos.z * 2.9 - uTime * 2.1) * 0.022;
    pos.y += boil * clamp(aDepth * 4.5, 0.0, 1.0);
  }
  vec4 wp = modelMatrix * vec4(pos, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const TOXIC_SLUDGE_FRAG = /* glsl */ `
uniform float uTime;
uniform float uLightScale;

varying float vDepth;
varying vec3 vWorldPos;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.5);
  return fract(p.x * p.y);
}

void main() {
  if (vDepth < 0.016) discard;

  vec2 cell = floor(vWorldPos.xz * 4.5);
  vec2 uvPx = cell * 0.2222;
  float swirl = sin(uvPx.x * 2.5 + uTime * 1.9 + cos(uvPx.y * 2.2 - uTime * 1.4)) * 0.5 + 0.5;
  float h = hash21(cell);
  float bubblePhase = fract(uTime * (0.55 + h * 0.65) + h * 6.28);
  float bubblePop = step(0.86, h) * smoothstep(0.15, 0.55, bubblePhase) * (1.0 - smoothstep(0.75, 0.98, bubblePhase));

  vec3 darkMire = vec3(0.28, 0.08, 0.42);
  vec3 vividVenom = vec3(0.58, 0.16, 0.78);
  vec3 acidGlow = vec3(0.56, 0.96, 0.24);

  float depthT = clamp(vDepth / 0.55, 0.0, 1.0);
  vec3 col = mix(vividVenom, darkMire, depthT * 0.65);
  col = mix(col, acidGlow, clamp(swirl * 0.26 + bubblePop * 0.78, 0.0, 0.92));

  float rim = 1.0 - smoothstep(0.016, 0.052, vDepth);
  col = mix(col, vec3(0.76, 0.34, 0.95), rim * 0.58);
  col *= clamp(uLightScale, 0.55, 1.2);

  float alpha = mix(0.62, 0.90, depthT) * smoothstep(0.016, 0.04, vDepth);
  gl_FragColor = vec4(col, alpha);
}
`;

const SAND_DUNE_VERT = /* glsl */ `
attribute float aDepth;
uniform float uTime;

varying float vDepth;
varying vec3 vWorldPos;
varying vec3 vNormalW;

void main() {
  vDepth = aDepth;
  vec3 pos = position;
  vec4 wp = modelMatrix * vec4(pos, 1.0);
  vWorldPos = wp.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const SAND_DUNE_FRAG = /* glsl */ `
uniform float uTime;
uniform float uLightScale;

varying float vDepth;
varying vec3 vWorldPos;
varying vec3 vNormalW;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.5);
  return fract(p.x * p.y);
}

void main() {
  if (vDepth < 0.022) discard;

  // Pixel-art quantized desert sand ripples + wind-blown ochre sandstone shading
  vec2 pxCell = floor(vWorldPos.xz * 5.0);
  vec2 uvPx = pxCell * 0.2;
  float h = hash21(pxCell);

  // Soft pixel-dithered edge transition into grass/earth
  if (vDepth < 0.095) {
    float edgeRatio = clamp((vDepth - 0.022) / 0.073, 0.0, 1.0);
    if (h > edgeRatio * edgeRatio * 1.15) discard;
  }

  vec3 n = normalize(vNormalW);
  vec3 sunDir = normalize(vec3(0.45, 0.84, 0.30));
  float ndl = clamp(dot(n, sunDir), 0.0, 1.0);

  // Classic wind-blown sand dune ripple waves
  float ripplePhase = uvPx.x * 3.8 + uvPx.y * 1.7 + sin(uvPx.y * 1.9 + uvPx.x * 0.8) * 1.1;
  float ripple = sin(ripplePhase) * 0.5 + 0.5;
  float band = floor(clamp(ndl * 0.72 + ripple * 0.28 + (h - 0.5) * 0.08, 0.0, 1.0) * 4.0) / 3.0;

  vec3 shadeSand = vec3(0.68, 0.47, 0.24);
  vec3 warmOchre = vec3(0.84, 0.65, 0.35);
  vec3 sunlitGold = vec3(0.96, 0.84, 0.52);

  vec3 col = mix(shadeSand, warmOchre, clamp(band * 1.4, 0.0, 1.0));
  col = mix(col, sunlitGold, smoothstep(0.42, 0.95, band));

  // Subtle sunlit quartz mica grain sparkle
  float mica = step(0.955, hash21(pxCell + floor(uTime * 1.5) * 0.03)) * step(0.45, ndl);
  col = mix(col, vec3(1.0, 0.97, 0.84), mica * 0.55);

  col *= clamp(uLightScale, 0.58, 1.18);
  gl_FragColor = vec4(col, 1.0);
}
`;

const MUD_BOG_VERT = /* glsl */ `
attribute float aDepth;
uniform float uTime;

varying float vDepth;
varying vec3 vWorldPos;

void main() {
  vDepth = aDepth;
  vec3 pos = position;
  if (aDepth > 0.015) {
    float ripple = sin(pos.x * 2.4 + uTime * 1.5) * cos(pos.z * 2.2 - uTime * 1.2) * 0.014;
    pos.y += ripple * clamp(aDepth * 4.0, 0.0, 1.0);
  }
  vec4 wp = modelMatrix * vec4(pos, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const MUD_BOG_FRAG = /* glsl */ `
uniform float uTime;
uniform float uLightScale;

varying float vDepth;
varying vec3 vWorldPos;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.5);
  return fract(p.x * p.y);
}

void main() {
  if (vDepth < 0.016) discard;

  vec2 cell = floor(vWorldPos.xz * 4.8);
  vec2 uvPx = cell * 0.2083;
  float h = hash21(cell);

  // Irregular pixel-splattered mud edges
  if (vDepth < 0.055) {
    float edgeT = clamp((vDepth - 0.016) / 0.039, 0.0, 1.0);
    if (h > edgeT * 1.2 + 0.15) discard;
  }

  float swirl = sin(uvPx.x * 2.1 + uTime * 0.75 + cos(uvPx.y * 1.9 - uTime * 0.6)) * 0.5 + 0.5;
  float depthT = clamp(vDepth / 0.48, 0.0, 1.0);

  vec3 wetEdgeClay = vec3(0.46, 0.31, 0.19);
  vec3 richMud = vec3(0.31, 0.20, 0.12);
  vec3 deepBog = vec3(0.18, 0.11, 0.07);
  vec3 wetSheen = vec3(0.66, 0.55, 0.44);

  vec3 col = mix(wetEdgeClay, richMud, smoothstep(0.05, 0.45, depthT));
  col = mix(col, deepBog, smoothstep(0.45, 1.0, depthT) * 0.75);

  // Subtle wet sky reflection sheen + occasional slow mud bubble glints
  float bubblePhase = fract(uTime * (0.35 + h * 0.4) + h * 6.28);
  float mudBubble = step(0.91, h) * smoothstep(0.2, 0.55, bubblePhase) * (1.0 - smoothstep(0.75, 0.98, bubblePhase));
  float glint = step(0.74, swirl) * 0.24 + mudBubble * 0.42;
  col = mix(col, wetSheen, clamp(glint, 0.0, 0.55));

  col *= clamp(uLightScale, 0.52, 1.18);
  float alpha = mix(0.76, 0.95, depthT) * smoothstep(0.016, 0.038, vDepth);
  gl_FragColor = vec4(col, alpha);
}
`;

export function createWorldSurfaceAccumulation3D(params: {
  root: THREE.Object3D;
  particles: PhysicalParticleField3D;
  getTerrainHeight: (wx: number, wz: number) => number;
  span?: number;
  segs?: number;
}): WorldSurfaceAccumulation3D {
  const { root, particles, getTerrainHeight } = params;
  const span = params.span ?? 148;
  const segs = params.segs ?? 108;
  const step = span / segs;

  const group = new THREE.Group();
  group.name = 'World_Surface_Accumulation_3D';
  group.userData.noGround = true;

  const createLayerMesh = (
    name: string,
    vertShader: string,
    fragShader: string,
    opts: { transparent: boolean; depthWrite: boolean; renderOrder: number },
  ) => {
    const geo = new THREE.PlaneGeometry(span, span, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const cnt = geo.attributes.position.count;
    const depthArr = new Float32Array(cnt);
    const depthAttr = new THREE.BufferAttribute(depthArr, 1);
    depthAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aDepth', depthAttr);

    const hasDom = typeof document !== 'undefined';
    const mat: THREE.Material = hasDom
      ? new THREE.ShaderMaterial({
          vertexShader: vertShader,
          fragmentShader: fragShader,
          transparent: opts.transparent,
          depthWrite: opts.depthWrite,
          side: THREE.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -2,
          uniforms: {
            uTime: { value: 0 },
            uLightScale: { value: 1.0 },
          },
        })
      : new THREE.MeshBasicMaterial({
          color: name.includes('Snow')
            ? 0xeefaff
            : name.includes('Sand')
              ? 0xe9c46a
              : name.includes('Mud')
                ? 0x5c3d28
                : name.includes('Sludge')
                  ? 0x9b30ff
                  : 0x38bdf8,
          transparent: opts.transparent,
          opacity: opts.transparent ? 0.76 : 1.0,
        });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    mesh.visible = false;
    mesh.renderOrder = opts.renderOrder;
    mesh.userData.noGround = true;
    mesh.frustumCulled = false;
    // CRITICAL: Tag as 'terrain' (NOT 'vfx') so it shares the real 3D world depth pass
    // behind native character sprites — NEVER smearing water/snow on top of Red's face!
    tagSceneCategory3D(mesh, 'terrain');
    group.add(mesh);
    return { geo, mat, mesh, depthAttr, depthArr };
  };

  const snowLayer = createLayerMesh('Accumulation_Snow_Layer', SNOW_DRIFT_VERT, SNOW_DRIFT_FRAG, {
    transparent: false,
    depthWrite: true,
    renderOrder: 1,
  });
  const sandLayer = createLayerMesh('Accumulation_Sand_Layer', SAND_DUNE_VERT, SAND_DUNE_FRAG, {
    transparent: false,
    depthWrite: true,
    renderOrder: 1,
  });
  const waterLayer = createLayerMesh('Accumulation_Water_Layer', POOL_WATER_VERT, POOL_WATER_FRAG, {
    transparent: true,
    depthWrite: false,
    renderOrder: 2,
  });
  const mudLayer = createLayerMesh('Accumulation_Mud_Layer', MUD_BOG_VERT, MUD_BOG_FRAG, {
    transparent: true,
    depthWrite: false,
    renderOrder: 2,
  });
  const sludgeLayer = createLayerMesh('Accumulation_Sludge_Layer', TOXIC_SLUDGE_VERT, TOXIC_SLUDGE_FRAG, {
    transparent: true,
    depthWrite: false,
    renderOrder: 3,
  });
  root.add(group);

  const side = segs + 1;
  const halfSpan = span * 0.5;
  const cachedGroundY = new Float32Array(side * side);
  let hasRelaxedSnowGrid = false;
  let hasRelaxedSandGrid = false;

  const deposits: SurfaceAccumulationDeposit[] = [];
  let centerX = 0;
  let centerZ = 0;
  let nextSeq = 1;
  let dirty = false;

  /** Measures the real local terrain bowl (floor & lowest surrounding rim) so water, mud & toxic sludge pool HORIZONTALLY inside craters! */
  const refreshDepositBasin = (d: SurfaceAccumulationDeposit) => {
    if (d.kind !== 'water' && d.kind !== 'sludge' && d.kind !== 'mud') return;
    let floorY = getTerrainHeight(d.x, d.z);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const h = getTerrainHeight(d.x + Math.cos(a) * d.radius * 0.42, d.z + Math.sin(a) * d.radius * 0.42);
      if (h < floorY) floorY = h;
    }
    // Sample 8 rim points around perimeter; take the 2nd lowest rim point as realistic overflow lip!
    const rimSamples: number[] = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      rimSamples.push(getTerrainHeight(d.x + Math.cos(a) * d.radius * 0.92, d.z + Math.sin(a) * d.radius * 0.92));
    }
    rimSamples.sort((a, b) => a - b);
    d.basinFloorY = floorY;
    d.basinRimY = rimSamples[2] ?? rimSamples[0] ?? floorY;
    // If a crater deepens underneath an existing puddle, water settles downward with the pit floor (never upward onto cliffs!)
    if (floorY < d.originY) d.originY = floorY;
  };

  /**
   * 3D vertical elevation attenuation so snow/water deposited at a cliff foot NEVER spills upward
   * onto a steep clifftop high overhead (while still allowing water to drain down into craters/valleys!).
   */
  const evalAccumVerticalAtten = (
    originY: number,
    groundY: number,
    radius: number,
    kind: SurfaceAccumulationKind,
  ): number => {
    const deltaY = groundY - originY;
    const limit =
      kind === 'water' || kind === 'sludge' || kind === 'mud'
        ? deltaY > 0
          ? Math.min(2.6, Math.max(1.8, radius * 0.35))
          : Math.min(6.0, Math.max(3.6, radius * 0.65))
        : Math.min(4.0, Math.max(2.6, radius * 0.45));
    const absDy = Math.abs(deltaY);
    if (absDy >= limit) return 0;
    const flatBand = limit * 0.42;
    if (absDy <= flatBand) return 1.0;
    return 1.0 - smoothstep01((absDy - flatBand) / Math.max(0.25, limit - flatBand));
  };

  const evalSingleSnowDeposit = (
    d: SurfaceAccumulationDeposit,
    wx: number,
    wz: number,
    groundY: number,
  ): number => {
    const dx = wx - d.x;
    const dz = wz - d.z;
    const r = Math.max(0.5, d.radius);
    const maxR = r * 1.48;
    if (dx * dx + dz * dz >= maxR * maxR) return 0;

    const vAtten = evalAccumVerticalAtten(d.originY, groundY, r, 'snow');
    if (vAtten <= 0.001) return 0;

    const pRaw = Math.max(0, Math.min(1, d.animProgress));
    // Smooth ease-in-out S-curve so snowbanks gradually pile up instead of snapping on frame 1!
    const animT = d.animProgress < 1 ? pRaw * pRaw * (3 - 2 * pRaw) : 1;
    if (animT <= 0.002) return 0;

    const cosA = Math.cos(-d.dirAngle);
    const sinA = Math.sin(-d.dirAngle);
    const lx = dx * cosA - dz * sinA;
    const lz = dx * sinA + dz * cosA;
    const ang = Math.atan2(dz, dx);

    const warp =
      1.0 +
      0.22 * Math.sin(ang * 3 + d.seed * 1.17) +
      0.13 * Math.cos(ang * 5 - d.seed * 1.83) +
      0.08 * Math.sin(ang * 7 + d.seed * 2.51);

    const effD = Math.hypot(lx * 0.82, lz * 1.08) / Math.max(0.4, r * warp);
    if (effD >= 1.15) return 0;
    const mound = Math.pow(1.0 - smoothstep01(effD / 1.15), 1.35);
    const driftRipple = 0.86 + 0.14 * Math.sin(lx * 1.45 - Math.abs(lz) * 0.85 + d.seed);
    return d.thickness * animT * mound * driftRipple * vAtten;
  };

  /**
   * Physically accurate liquid evaluator (water & toxic sludge) at `(wx, wz)` given real bedrock height `groundY`:
   *  - On flat / convex terrain: thin glistening puddle/mire film capped at `<= 0.095m` (NEVER a giant floating dome!).
   *  - Inside real concave craters / fissures / valleys (`basinRimY > groundY`): fills horizontally
   *    up to the pooled level `min(basinRimY - 0.03, basinFloorY + volumeDepth)`!
   */
  const evalLiquidAtPoint = (
    wx: number,
    wz: number,
    groundY: number,
    liquidKind: 'water' | 'sludge' | 'mud',
  ): number => {
    let sheetWeight = 0;
    let pondWaterY = -Infinity;

    for (let i = 0; i < deposits.length; i++) {
      const d = deposits[i];
      if (d.kind !== liquidKind || d.thickness <= 0.015) continue;
      const dx = wx - d.x;
      const dz = wz - d.z;
      const r = Math.max(0.5, d.radius);
      const maxR = r * 1.52;
      if (dx * dx + dz * dz >= maxR * maxR) continue;

      const pRaw = Math.max(0, Math.min(1, d.animProgress));
      // Smooth ease-in-out swelling curve so liquid pools spread organically instead of snapping on frame 1!
      const animT = d.animProgress < 1 ? pRaw * pRaw * (3 - 2 * pRaw) : 1;
      if (animT <= 0.002) continue;

      const cosA = Math.cos(-d.dirAngle);
      const sinA = Math.sin(-d.dirAngle);
      const lx = dx * cosA - dz * sinA;
      const lz = dx * sinA + dz * cosA;
      const ang = Math.atan2(dz, dx);
      const warp =
        1.0 +
        0.24 * Math.sin(ang * 3 + d.seed * 1.17) +
        0.14 * Math.cos(ang * 5 - d.seed * 1.83) +
        0.08 * Math.sin(ang * 7 + d.seed * 2.51);

      const effD = Math.hypot(lx * 0.78, lz * 1.04) / Math.max(0.4, r * warp);
      if (effD >= 1.2) continue;
      const vAtten = evalAccumVerticalAtten(d.originY, groundY, r, liquidKind);
      if (vAtten <= 0.001) continue;
      const mask = (1.0 - smoothstep01(effD / 1.2)) * vAtten;

      sheetWeight += d.thickness * animT * mask;

      const basinCap = d.basinRimY - d.basinFloorY;
      if (basinCap > 0.14) {
        const targetPondY = Math.min(d.basinRimY - 0.02, d.basinFloorY + d.thickness * 1.65 * animT);
        if (targetPondY > groundY + 0.01 && mask > 0.18) {
          const softPondY = groundY + (targetPondY - groundY) * smoothstep01((mask - 0.18) / 0.32);
          if (softPondY > pondWaterY) pondWaterY = softPondY;
        }
      }
    }

    const maxSheet = liquidKind === 'mud' ? FLAT_MUD_MAX_SHEET_M : FLAT_WATER_MAX_SHEET_M;
    const flatFilm = sheetWeight > 0 ? maxSheet * (1 - Math.exp(-sheetWeight * 2.6)) : 0;
    const pondDepth = pondWaterY > groundY ? pondWaterY - groundY : 0;
    return Math.max(flatFilm, pondDepth);
  };

  /** Bilinearly samples a relaxed 3D granular grid (snowbank or sand dune) so walking & visuals match 1:1! */
  const sampleRelaxedLayerGrid = (
    depthArr: Float32Array,
    ready: boolean,
    wx: number,
    wz: number,
  ): number | null => {
    if (!ready) return null;
    const gx = (wx - (centerX - halfSpan)) / step;
    const gz = (wz - (centerZ - halfSpan)) / step;
    if (gx < 0 || gz < 0 || gx >= segs || gz >= segs) return null;
    const ix = Math.floor(gx);
    const iz = Math.floor(gz);
    const fx = gx - ix;
    const fz = gz - iz;
    const row0 = iz * side + ix;
    const row1 = row0 + side;
    const d00 = depthArr[row0];
    const d10 = depthArr[row0 + 1];
    const d01 = depthArr[row1];
    const d11 = depthArr[row1 + 1];
    return (d00 * (1 - fx) + d10 * fx) * (1 - fz) + (d01 * (1 - fx) + d11 * fx) * fz;
  };

  const sampleDepthAt = (
    wx: number,
    wz: number,
  ): { snow: number; water: number; sludge: number; sand: number; mud: number } => {
    if (deposits.length === 0) return { snow: 0, water: 0, sludge: 0, sand: 0, mud: 0 };
    const groundY = getTerrainHeight(wx, wz);
    const gridSnow = sampleRelaxedLayerGrid(snowLayer.depthArr, hasRelaxedSnowGrid, wx, wz);
    let snow = gridSnow ?? 0;
    if (gridSnow === null) {
      for (let i = 0; i < deposits.length; i++) {
        const dep = deposits[i];
        if (dep.kind === 'snow') {
          snow += evalSingleSnowDeposit(dep, wx, wz, groundY);
        }
      }
    }
    const gridSand = sampleRelaxedLayerGrid(sandLayer.depthArr, hasRelaxedSandGrid, wx, wz);
    let sand = gridSand ?? 0;
    if (gridSand === null) {
      for (let i = 0; i < deposits.length; i++) {
        const dep = deposits[i];
        if (dep.kind === 'sand') {
          sand += evalSingleSnowDeposit(dep, wx, wz, groundY);
        }
      }
    }
    const water = evalLiquidAtPoint(wx, wz, groundY, 'water');
    const sludge = evalLiquidAtPoint(wx, wz, groundY, 'sludge');
    const mud = evalLiquidAtPoint(wx, wz, groundY, 'mud');
    return { snow, water, sludge, sand, mud };
  };

  const sampleWalkableSnowOffset = (wx: number, wz: number): number => {
    if (deposits.length === 0) return 0;
    const gridSnow = sampleRelaxedLayerGrid(snowLayer.depthArr, hasRelaxedSnowGrid, wx, wz);
    let snow = gridSnow ?? 0;
    if (gridSnow === null) {
      const groundY = getTerrainHeight(wx, wz);
      for (let i = 0; i < deposits.length; i++) {
        const dep = deposits[i];
        if (dep.kind === 'snow') {
          snow += evalSingleSnowDeposit(dep, wx, wz, groundY);
        }
      }
    }
    const gridSand = sampleRelaxedLayerGrid(sandLayer.depthArr, hasRelaxedSandGrid, wx, wz);
    let sand = gridSand ?? 0;
    if (gridSand === null) {
      const groundY = getTerrainHeight(wx, wz);
      for (let i = 0; i < deposits.length; i++) {
        const dep = deposits[i];
        if (dep.kind === 'sand') {
          sand += evalSingleSnowDeposit(dep, wx, wz, groundY);
        }
      }
    }
    const snowWalk = snow > 0.06 ? snow - 0.06 : 0;
    const sandWalk = sand > 0.05 ? sand - 0.05 : 0;
    return Math.max(snowWalk, sandWalk);
  };

  const syncToTerrain = (bounds?: TerrainDeformationRegion) => {
    // Re-measure liquid deposit basin rims whenever terrain changes (e.g. Earthquake carved a pit under water/mud/sludge!)
    for (let i = 0; i < deposits.length; i++) {
      if (deposits[i].kind === 'water' || deposits[i].kind === 'sludge' || deposits[i].kind === 'mud') {
        refreshDepositBasin(deposits[i]);
      }
    }

    const hasSnow = deposits.some((d) => d.kind === 'snow' && d.thickness > 0.015);
    const hasSand = deposits.some((d) => d.kind === 'sand' && d.thickness > 0.015);
    const hasWater = deposits.some((d) => d.kind === 'water' && d.thickness > 0.015);
    const hasMud = deposits.some((d) => d.kind === 'mud' && d.thickness > 0.015);
    const hasSludge = deposits.some((d) => d.kind === 'sludge' && d.thickness > 0.015);
    snowLayer.mesh.visible = hasSnow;
    sandLayer.mesh.visible = hasSand;
    waterLayer.mesh.visible = hasWater;
    mudLayer.mesh.visible = hasMud;
    sludgeLayer.mesh.visible = hasSludge;

    if (!hasSnow && !hasSand && !hasWater && !hasMud && !hasSludge) {
      hasRelaxedSnowGrid = false;
      hasRelaxedSandGrid = false;
      dirty = false;
      return;
    }

    const sPos = snowLayer.geo.attributes.position as THREE.BufferAttribute;
    const sArr = sPos.array as Float32Array;
    const sdPos = sandLayer.geo.attributes.position as THREE.BufferAttribute;
    const sdArr = sdPos.array as Float32Array;
    const wPos = waterLayer.geo.attributes.position as THREE.BufferAttribute;
    const wArr = wPos.array as Float32Array;
    const mPos = mudLayer.geo.attributes.position as THREE.BufferAttribute;
    const mArr = mPos.array as Float32Array;
    const pPos = sludgeLayer.geo.attributes.position as THREE.BufferAttribute;
    const pArr = pPos.array as Float32Array;
    const cnt = sPos.count;

    // Expand bounds generously when relaxing granular snow or sand so slumped mounds spread smoothly across neighbors!
    const relaxPad = hasSnow || hasSand ? step * (SNOW_REPOSE_PASSES + 3) : step * 2.5;
    const useBounds = Boolean(bounds);
    const minX = bounds ? bounds.minX - relaxPad : -Infinity;
    const maxX = bounds ? bounds.maxX + relaxPad : Infinity;
    const minZ = bounds ? bounds.minZ - relaxPad : -Infinity;
    const maxZ = bounds ? bounds.maxZ + relaxPad : Infinity;

    let minRx = side;
    let maxRx = -1;
    let minRz = side;
    let maxRz = -1;
    let minSandRx = side;
    let maxSandRx = -1;
    let minSandRz = side;
    let maxSandRz = -1;

    for (let rz = 0; rz < side; rz++) {
      const rowBase = rz * side;
      const wz = centerZ - halfSpan + rz * step;
      if (useBounds && (wz < minZ || wz > maxZ)) continue;
      for (let rx = 0; rx < side; rx++) {
        const wx = centerX - halfSpan + rx * step;
        if (useBounds && (wx < minX || wx > maxX)) continue;
        const i = rowBase + rx;
        const p = i * 3;
        const groundY = getTerrainHeight(wx, wz);
        cachedGroundY[i] = groundY;

        let snow = 0;
        if (hasSnow) {
          for (let di = 0; di < deposits.length; di++) {
            if (deposits[di].kind === 'snow') snow += evalSingleSnowDeposit(deposits[di], wx, wz, groundY);
          }
          if (snow > 0.005) {
            if (rx < minRx) minRx = rx;
            if (rx > maxRx) maxRx = rx;
            if (rz < minRz) minRz = rz;
            if (rz > maxRz) maxRz = rz;
          }
        }
        snowLayer.depthArr[i] = snow;

        let sand = 0;
        if (hasSand) {
          for (let di = 0; di < deposits.length; di++) {
            if (deposits[di].kind === 'sand') sand += evalSingleSnowDeposit(deposits[di], wx, wz, groundY);
          }
          if (sand > 0.005) {
            if (rx < minSandRx) minSandRx = rx;
            if (rx > maxSandRx) maxSandRx = rx;
            if (rz < minSandRz) minSandRz = rz;
            if (rz > maxSandRz) maxSandRz = rz;
          }
        }
        sandLayer.depthArr[i] = sand;

        const water = hasWater ? evalLiquidAtPoint(wx, wz, groundY, 'water') : 0;
        waterLayer.depthArr[i] = water;
        wArr[p + 1] = water > 0.012 ? groundY + 0.02 + water : groundY - 0.35;

        const mud = hasMud ? evalLiquidAtPoint(wx, wz, groundY, 'mud') : 0;
        mudLayer.depthArr[i] = mud;
        mArr[p + 1] = mud > 0.012 ? groundY + 0.026 + mud : groundY - 0.35;

        const sludge = hasSludge ? evalLiquidAtPoint(wx, wz, groundY, 'sludge') : 0;
        sludgeLayer.depthArr[i] = sludge;
        pArr[p + 1] = sludge > 0.012 ? groundY + 0.032 + sludge : groundY - 0.35;
      }
    }

    const relaxGranular = (
      dArr: Float32Array,
      posArr: Float32Array,
      bMinRx: number,
      bMaxRx: number,
      bMinRz: number,
      bMaxRz: number,
      maxSlope: number,
      yOffset: number,
    ) => {
      if (bMaxRx >= bMinRx && bMaxRz >= bMinRz) {
        const rMinX = Math.max(1, bMinRx - SNOW_REPOSE_PASSES);
        const rMaxX = Math.min(side - 2, bMaxRx + SNOW_REPOSE_PASSES);
        const rMinZ = Math.max(1, bMinRz - SNOW_REPOSE_PASSES);
        const rMaxZ = Math.min(side - 2, bMaxRz + SNOW_REPOSE_PASSES);
        const maxDelta = step * maxSlope;

        for (let rz = rMinZ - 1; rz <= rMaxZ + 1; rz++) {
          const wz = centerZ - halfSpan + rz * step;
          const row = rz * side;
          for (let rx = rMinX - 1; rx <= rMaxX + 1; rx++) {
            const i = row + rx;
            if (cachedGroundY[i] === 0 && !useBounds) continue;
            if (useBounds) {
              cachedGroundY[i] = getTerrainHeight(centerX - halfSpan + rx * step, wz);
            }
          }
        }

        for (let pass = 0; pass < SNOW_REPOSE_PASSES; pass++) {
          for (let rz = rMinZ; rz <= rMaxZ; rz++) {
            const row = rz * side;
            for (let rx = rMinX; rx <= rMaxX; rx++) {
              const idx = row + rx;
              const sd = dArr[idx];
              if (sd <= 0.03) continue;
              const hSelf = cachedGroundY[idx] + sd;

              const nL = idx - 1;
              const nR = idx + 1;
              const nU = idx - side;
              const nD = idx + side;

              const diffL = hSelf - (cachedGroundY[nL] + dArr[nL]) - maxDelta;
              const diffR = hSelf - (cachedGroundY[nR] + dArr[nR]) - maxDelta;
              const diffU = hSelf - (cachedGroundY[nU] + dArr[nU]) - maxDelta;
              const diffD = hSelf - (cachedGroundY[nD] + dArr[nD]) - maxDelta;

              let totalExcess = 0;
              if (diffL > 0) totalExcess += diffL;
              if (diffR > 0) totalExcess += diffR;
              if (diffU > 0) totalExcess += diffU;
              if (diffD > 0) totalExcess += diffD;
              if (totalExcess <= 0.002) continue;

              const maxTransfer = Math.min(sd * 0.48, totalExcess * 0.24);
              const scale = maxTransfer / totalExcess;
              if (diffL > 0) dArr[nL] += diffL * scale;
              if (diffR > 0) dArr[nR] += diffR * scale;
              if (diffU > 0) dArr[nU] += diffU * scale;
              if (diffD > 0) dArr[nD] += diffD * scale;
              dArr[idx] -= maxTransfer;
            }
          }
        }

        for (let rz = Math.max(0, rMinZ - 1); rz <= Math.min(side - 1, rMaxZ + 1); rz++) {
          const row = rz * side;
          for (let rx = Math.max(0, rMinX - 1); rx <= Math.min(side - 1, rMaxX + 1); rx++) {
            const i = row + rx;
            const sd = dArr[i];
            posArr[i * 3 + 1] = sd > 0.018 ? cachedGroundY[i] + yOffset + sd : cachedGroundY[i] - 0.35;
          }
        }
      } else {
        for (let i = 0, p = 0; i < cnt; i++, p += 3) {
          const sd = dArr[i];
          posArr[p + 1] = sd > 0.018 ? cachedGroundY[i] + yOffset + sd : cachedGroundY[i] - 0.35;
        }
      }
    };

    if (hasSnow) {
      relaxGranular(snowLayer.depthArr, sArr, minRx, maxRx, minRz, maxRz, SNOW_MAX_REPOSE_SLOPE, 0.025);
      hasRelaxedSnowGrid = true;
    } else {
      hasRelaxedSnowGrid = false;
    }

    if (hasSand) {
      relaxGranular(sandLayer.depthArr, sdArr, minSandRx, maxSandRx, minSandRz, maxSandRz, SAND_MAX_REPOSE_SLOPE, 0.022);
      hasRelaxedSandGrid = true;
    } else {
      hasRelaxedSandGrid = false;
    }

    if (hasSnow) {
      sPos.needsUpdate = true;
      snowLayer.depthAttr.needsUpdate = true;
      snowLayer.geo.computeVertexNormals();
    }
    if (hasSand) {
      sdPos.needsUpdate = true;
      sandLayer.depthAttr.needsUpdate = true;
      sandLayer.geo.computeVertexNormals();
    }
    if (hasWater) {
      wPos.needsUpdate = true;
      waterLayer.depthAttr.needsUpdate = true;
    }
    if (hasMud) {
      mPos.needsUpdate = true;
      mudLayer.depthAttr.needsUpdate = true;
    }
    if (hasSludge) {
      pPos.needsUpdate = true;
      sludgeLayer.depthAttr.needsUpdate = true;
    }
    dirty = false;
  };

  const setCenter = (cx: number, cz: number) => {
    centerX = cx;
    centerZ = cz;
    snowLayer.mesh.position.set(cx, 0, cz);
    sandLayer.mesh.position.set(cx, 0, cz);
    waterLayer.mesh.position.set(cx, 0, cz);
    mudLayer.mesh.position.set(cx, 0, cz);
    sludgeLayer.mesh.position.set(cx, 0, cz);
    dirty = true;
    syncToTerrain();
  };

  const addDeposit: WorldSurfaceAccumulation3D['addDeposit'] = ({
    kind,
    x,
    z,
    radius,
    thickness,
    dirAngle = 0,
    seed,
    instant = false,
  }) => {
    const chosenSeed =
      typeof seed === 'number' && Number.isFinite(seed)
        ? seed
        : (((nextSeq * 7.31 + x * 0.41 + z * 0.59) % 97) + 97) % 97;

    // Volume-conserving outward spreading (unbounded for high intensity configs; capped safely inside arena span):
    // - Water spreads wider when poured repeatedly onto an already-wet spot.
    // - Snow also widens its footprint naturally as snowbanks pile higher (Angle-of-Repose volume spread)!
    let finalRadius = Math.max(0.95, Math.min(span * 0.44, Number.isFinite(radius) ? radius : 3.0));
    let finalThickness = Math.max(0.09, Number.isFinite(thickness) ? thickness : 0.3);
    if (kind === 'water' || kind === 'sludge' || kind === 'mud') {
      let overlapCount = 0;
      for (let i = 0; i < deposits.length; i++) {
        const o = deposits[i];
        if (o.kind === kind && Math.hypot(o.x - x, o.z - z) < o.radius * 0.85) {
          overlapCount++;
        }
      }
      finalRadius = Math.min(span * 0.46, finalRadius * (1 + overlapCount * 0.16));
    } else if (kind === 'snow' || kind === 'sand') {
      const depths = sampleDepthAt(x, z);
      const existing = kind === 'snow' ? depths.snow : depths.sand;
      if (existing > 0.12) {
        finalRadius = Math.min(span * 0.46, finalRadius * (1 + Math.min(2.8, existing * 0.38)));
        finalThickness = Math.max(0.11, finalThickness / (1 + existing * 0.24));
      }
    }

    // Larger/thicker blizzards, sandstorms & mud surges accumulate gradually & organically!
    const animDur =
      kind === 'snow' || kind === 'sand'
        ? Math.min(4.2, 0.72 + Math.max(0, finalThickness - 0.75) * 0.75 + Math.max(0, finalRadius - 7.0) * 0.065)
        : Math.min(3.6, 0.58 + Math.max(0, finalThickness - 0.55) * 0.65 + Math.max(0, finalRadius - 7.0) * 0.055);

    const originY = getTerrainHeight(x, z);
    const dep: SurfaceAccumulationDeposit = {
      id: `acc_${kind}_${nextSeq++}`,
      kind,
      x,
      originY,
      z,
      radius: finalRadius,
      thickness: finalThickness,
      originalThickness: finalThickness,
      dirAngle,
      seed: chosenSeed,
      animProgress: instant ? 1 : 0,
      animDuration: animDur,
      basinFloorY: 0,
      basinRimY: 0,
    };
    refreshDepositBasin(dep);

    deposits.push(dep);
    if (deposits.length > MAX_DEPOSITS) {
      const oldest = deposits.shift()!;
      for (let i = 0; i < deposits.length; i++) {
        const tgt = deposits[i];
        if (
          tgt.kind === oldest.kind &&
          tgt.animProgress >= 1 &&
          Math.hypot(tgt.x - oldest.x, tgt.z - oldest.z) <= Math.max(tgt.radius, oldest.radius) * 0.85
        ) {
          tgt.thickness += oldest.thickness;
          tgt.originalThickness = Math.max(tgt.originalThickness, tgt.thickness);
          tgt.radius = Math.max(tgt.radius, oldest.radius);
          break;
        }
      }
    }

    const gy = getTerrainHeight(x, z);
    if (kind === 'snow') {
      particles.spawnBurst({
        x,
        y: gy + 1.4,
        z,
        kind: PARTICLE_KIND.ICE,
        count: 26,
        speedMin: 1.2,
        speedMax: 4.2,
        upBias: 1.6,
        spread: Math.min(2.6, dep.radius * 0.55),
        radiusMin: 0.08,
        radiusMax: 0.16,
        lifeMin: 1.4,
        lifeMax: 2.8,
        palette: [0xffffff, 0xe8f9ff, 0xa8e6ff, 0x74d4ff],
      });
    } else if (kind === 'sand') {
      particles.spawnBurst({
        x,
        y: gy + 0.9,
        z,
        kind: PARTICLE_KIND.EARTH,
        count: 26,
        speedMin: 1.8,
        speedMax: 5.2,
        upBias: 1.8,
        spread: Math.min(2.6, dep.radius * 0.55),
        radiusMin: 0.07,
        radiusMax: 0.14,
        lifeMin: 1.1,
        lifeMax: 2.3,
        palette: [0xf6e09e, 0xe9c46a, 0xd4a373, 0xa97442],
      });
    } else if (kind === 'mud') {
      particles.spawnBurst({
        x,
        y: gy + 0.35,
        z,
        kind: PARTICLE_KIND.EARTH,
        count: 24,
        speedMin: 1.8,
        speedMax: 5.2,
        upBias: 2.4,
        spread: Math.min(2.4, dep.radius * 0.52),
        radiusMin: 0.09,
        radiusMax: 0.19,
        lifeMin: 1.1,
        lifeMax: 2.2,
        palette: [0x7c5335, 0x5c3d28, 0x3e2719, 0x9c7450],
      });
    } else if (kind === 'sludge') {
      particles.spawnBurst({
        x,
        y: gy + 0.3,
        z,
        kind: PARTICLE_KIND.POISON,
        count: 24,
        speedMin: 1.6,
        speedMax: 4.8,
        upBias: 2.2,
        spread: Math.min(2.4, dep.radius * 0.52),
        radiusMin: 0.1,
        radiusMax: 0.2,
        lifeMin: 1.4,
        lifeMax: 2.8,
        palette: [0x9b30ff, 0xc026d3, 0x84cc16, 0x581c87],
      });
    } else {
      particles.spawnBurst({
        x,
        y: gy + 0.35,
        z,
        kind: PARTICLE_KIND.WATER,
        count: 28,
        speedMin: 2.4,
        speedMax: 6.4,
        upBias: 2.6,
        spread: Math.min(2.5, dep.radius * 0.52),
        radiusMin: 0.09,
        radiusMax: 0.18,
        lifeMin: 1.5,
        lifeMax: 3.2,
        palette: [0x228be6, 0x4dabf7, 0xb8f0ff, 0xf2fbff],
      });
    }

    dirty = true;
    const pad = dep.radius * 1.55;
    if (instant) {
      syncToTerrain({ minX: x - pad, maxX: x + pad, minZ: z - pad, maxZ: z + pad });
    }
    return dep;
  };

  const applyElementalReaction: WorldSurfaceAccumulation3D['applyElementalReaction'] = ({
    kind,
    x,
    z,
    radius,
    power,
  }) => {
    let meltedSnow = 0;
    let evaporatedWater = 0;
    let frozenWater = 0;
    let ignitedSludge = 0;
    let washedSludge = 0;
    let purifiedSludge = 0;
    let mudFromSand = 0;
    let driedMud = 0;
    const reach = Math.max(1.5, radius);
    const factor = Math.max(0.35, Math.min(1.0, power / 80));
    const reactionOriginY = getTerrainHeight(x, z);
    const reactionVReach = Math.min(4.5, Math.max(3.0, reach * 0.52));

    for (let i = deposits.length - 1; i >= 0; i--) {
      const d = deposits[i];
      if (Math.hypot(d.x - x, d.z - z) > reach + d.radius * 0.75) continue;
      if (Math.abs(d.originY - reactionOriginY) >= reactionVReach) continue;

      if (kind === 'fire' && d.kind === 'snow') {
        const meltAmt = Math.min(d.thickness, 0.45 * factor);
        d.thickness -= meltAmt;
        meltedSnow += meltAmt;
        if (d.thickness <= 0.03) {
          deposits.splice(i, 1);
        }
        addDeposit({
          kind: 'water',
          x: d.x,
          z: d.z,
          radius: d.radius * 0.95,
          thickness: Math.max(0.16, meltAmt * 0.55),
          dirAngle: d.dirAngle,
        });
        particles.spawnBurst({
          x: d.x,
          y: getTerrainHeight(d.x, d.z) + 0.5,
          z: d.z,
          kind: PARTICLE_KIND.STEAM,
          count: 14,
          speedMin: 1.0,
          speedMax: 2.8,
          upBias: 3.8,
          radiusMin: 0.16,
          radiusMax: 0.32,
          lifeMin: 0.9,
          lifeMax: 1.8,
          palette: [0xeaf4ff, 0xd4e8f8, 0xffffff],
        });
        dirty = true;
      } else if (kind === 'fire' && d.kind === 'water') {
        const evapAmt = Math.min(d.thickness, 0.38 * factor);
        d.thickness -= evapAmt;
        evaporatedWater += evapAmt;
        if (d.thickness <= 0.03) {
          deposits.splice(i, 1);
        }
        particles.spawnBurst({
          x: d.x,
          y: getTerrainHeight(d.x, d.z) + 0.4,
          z: d.z,
          kind: PARTICLE_KIND.STEAM,
          count: 16,
          speedMin: 1.2,
          speedMax: 3.2,
          upBias: 4.2,
          radiusMin: 0.18,
          radiusMax: 0.34,
          lifeMin: 1.0,
          lifeMax: 2.0,
          palette: [0xf2f8ff, 0xd8ecfc, 0xffffff],
        });
        dirty = true;
      } else if (kind === 'fire' && d.kind === 'sludge') {
        ignitedSludge += d.thickness;
        deposits.splice(i, 1);
        particles.spawnBurst({
          x: d.x,
          y: getTerrainHeight(d.x, d.z) + 0.45,
          z: d.z,
          kind: PARTICLE_KIND.FIRE,
          count: 22,
          speedMin: 2.6,
          speedMax: 6.4,
          upBias: 4.8,
          radiusMin: 0.16,
          radiusMax: 0.3,
          lifeMin: 0.9,
          lifeMax: 1.8,
          palette: [0xff6b24, 0xd946ef, 0xa3e635, 0xfff3b0],
        });
        dirty = true;
      } else if (kind === 'water' && d.kind === 'sludge') {
        const washAmt = Math.min(d.thickness, 0.55 * factor);
        d.thickness -= washAmt;
        washedSludge += washAmt;
        if (d.thickness <= 0.03) {
          deposits.splice(i, 1);
        }
        particles.spawnBurst({
          x: d.x,
          y: getTerrainHeight(d.x, d.z) + 0.35,
          z: d.z,
          kind: PARTICLE_KIND.STEAM,
          count: 12,
          speedMin: 1.2,
          speedMax: 3.0,
          upBias: 2.8,
          radiusMin: 0.14,
          radiusMax: 0.26,
          lifeMin: 0.8,
          lifeMax: 1.6,
          palette: [0xd8f5ff, 0xd8b4fe, 0xffffff],
        });
        dirty = true;
      } else if (kind === 'fairy' && d.kind === 'sludge') {
        purifiedSludge += d.thickness;
        deposits.splice(i, 1);
        particles.spawnBurst({
          x: d.x,
          y: getTerrainHeight(d.x, d.z) + 0.4,
          z: d.z,
          kind: PARTICLE_KIND.ENERGY,
          count: 20,
          speedMin: 1.4,
          speedMax: 3.8,
          upBias: 3.6,
          radiusMin: 0.12,
          radiusMax: 0.24,
          lifeMin: 1.0,
          lifeMax: 1.9,
          palette: [0xffdeeb, 0xf783ac, 0xfff3bf, 0xffffff],
        });
        dirty = true;
      } else if (kind === 'poison' && d.kind === 'snow') {
        const meltAmt = Math.min(d.thickness, 0.35 * factor);
        d.thickness -= meltAmt;
        meltedSnow += meltAmt;
        if (d.thickness <= 0.03) {
          deposits.splice(i, 1);
        }
        dirty = true;
      } else if (kind === 'water' && d.kind === 'sand') {
        // Water soaking into golden sand transforms the sand patch into a glistening 3D mud bog!
        const soakAmt = Math.min(d.thickness, 0.55 * factor);
        d.thickness -= soakAmt;
        mudFromSand += soakAmt;
        if (d.thickness <= 0.03) {
          deposits.splice(i, 1);
        }
        addDeposit({
          kind: 'mud',
          x: d.x,
          z: d.z,
          radius: d.radius * 0.96,
          thickness: Math.max(0.2, soakAmt * 0.78),
          dirAngle: d.dirAngle,
        });
        dirty = true;
      } else if (kind === 'fire' && d.kind === 'mud') {
        // Fire bakes & dries wet mud into rising steam!
        const dryAmt = Math.min(d.thickness, 0.45 * factor);
        d.thickness -= dryAmt;
        driedMud += dryAmt;
        if (d.thickness <= 0.03) {
          deposits.splice(i, 1);
        }
        particles.spawnBurst({
          x: d.x,
          y: getTerrainHeight(d.x, d.z) + 0.4,
          z: d.z,
          kind: PARTICLE_KIND.STEAM,
          count: 14,
          speedMin: 1.0,
          speedMax: 2.8,
          upBias: 3.6,
          radiusMin: 0.16,
          radiusMax: 0.3,
          lifeMin: 0.9,
          lifeMax: 1.8,
          palette: [0xefe6d8, 0xd6ccc2, 0xffffff],
        });
        dirty = true;
      } else if (kind === 'ice' && d.kind === 'water') {
        d.kind = 'snow';
        d.thickness = Math.min(1.6, d.thickness * 0.85 + 0.16);
        d.animProgress = 0.25;
        frozenWater += d.thickness;
        dirty = true;
      }
    }

    if (dirty) {
      syncToTerrain({ minX: x - reach * 1.8, maxX: x + reach * 1.8, minZ: z - reach * 1.8, maxZ: z + reach * 1.8 });
    }
    return { meltedSnow, evaporatedWater, frozenWater, ignitedSludge, washedSludge, purifiedSludge, mudFromSand, driedMud };
  };

  let settleEmitAcc = 0;

  const tick: WorldSurfaceAccumulation3D['tick'] = (dt, nowSec, weather, recoverySpeed) => {
    const safeDt = Math.max(0, Math.min(0.25, dt));
    const speedMult = RECOVERY_MULT[recoverySpeed] ?? 1.0;

    if (snowLayer.mat instanceof THREE.ShaderMaterial) {
      snowLayer.mat.uniforms.uTime.value = nowSec;
      snowLayer.mat.uniforms.uLightScale.value = 1.0 - weather.wetness * 0.12;
    }
    if (sandLayer.mat instanceof THREE.ShaderMaterial) {
      sandLayer.mat.uniforms.uTime.value = nowSec;
      sandLayer.mat.uniforms.uLightScale.value = 1.0 - weather.wetness * 0.14;
    }
    if (waterLayer.mat instanceof THREE.ShaderMaterial) {
      waterLayer.mat.uniforms.uTime.value = nowSec;
      waterLayer.mat.uniforms.uLightScale.value = 1.0 - weather.wetness * 0.1;
    }
    if (mudLayer.mat instanceof THREE.ShaderMaterial) {
      mudLayer.mat.uniforms.uTime.value = nowSec;
      mudLayer.mat.uniforms.uLightScale.value = 1.0 - weather.wetness * 0.08;
    }
    if (sludgeLayer.mat instanceof THREE.ShaderMaterial) {
      sludgeLayer.mat.uniforms.uTime.value = nowSec;
      sludgeLayer.mat.uniforms.uLightScale.value = 1.0 - weather.wetness * 0.08;
    }

    let animChanged = false;
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    settleEmitAcc += safeDt;
    const emitNow = settleEmitAcc >= 0.08;
    if (emitNow) settleEmitAcc = 0;

    for (let i = deposits.length - 1; i >= 0; i--) {
      const d = deposits[i];
      if (d.animProgress < 1 && safeDt > 0) {
        d.animProgress = Math.min(1, d.animProgress + safeDt / Math.max(0.15, d.animDuration));
        animChanged = true;
        const pad = d.radius * 1.55;
        if (d.x - pad < minX) minX = d.x - pad;
        if (d.x + pad > maxX) maxX = d.x + pad;
        if (d.z - pad < minZ) minZ = d.z - pad;
        if (d.z + pad > maxZ) maxZ = d.z + pad;

        if (emitNow) {
          const ang = Math.random() * Math.PI * 2;
          const rr = Math.random() * d.radius * 0.85;
          const px = d.x + Math.cos(ang) * rr;
          const pz = d.z + Math.sin(ang) * rr;
          const py = getTerrainHeight(px, pz);
          if (d.kind === 'snow') {
            particles.spawnBurst({
              x: px,
              y: py + 1.2 + Math.min(1.5, d.thickness),
              z: pz,
              kind: PARTICLE_KIND.ICE,
              count: 4,
              speedMin: 0.4,
              speedMax: 1.6,
              upBias: 0.6,
              radiusMin: 0.07,
              radiusMax: 0.14,
              lifeMin: 0.9,
              lifeMax: 1.8,
              palette: [0xffffff, 0xe8f9ff, 0xa8e6ff],
            });
          } else if (d.kind === 'sand') {
            particles.spawnBurst({
              x: px,
              y: py + 0.75 + Math.min(1.2, d.thickness),
              z: pz,
              kind: PARTICLE_KIND.EARTH,
              count: 4,
              speedMin: 0.7,
              speedMax: 2.2,
              upBias: 0.8,
              radiusMin: 0.06,
              radiusMax: 0.12,
              lifeMin: 0.8,
              lifeMax: 1.5,
              palette: [0xf6e09e, 0xe9c46a, 0xd4a373],
            });
          } else if (d.kind === 'mud') {
            particles.spawnBurst({
              x: px,
              y: py + 0.16,
              z: pz,
              kind: PARTICLE_KIND.EARTH,
              count: 3,
              speedMin: 0.5,
              speedMax: 1.8,
              upBias: 1.4,
              radiusMin: 0.08,
              radiusMax: 0.15,
              lifeMin: 0.7,
              lifeMax: 1.4,
              palette: [0x7c5335, 0x5c3d28, 0x3e2719],
            });
          } else if (d.kind === 'sludge') {
            particles.spawnBurst({
              x: px,
              y: py + 0.14,
              z: pz,
              kind: PARTICLE_KIND.POISON,
              count: 3,
              speedMin: 0.5,
              speedMax: 1.8,
              upBias: 1.6,
              radiusMin: 0.08,
              radiusMax: 0.16,
              lifeMin: 0.8,
              lifeMax: 1.6,
              palette: [0xa855f7, 0xd946ef, 0x84cc16],
            });
          } else {
            particles.spawnBurst({
              x: px,
              y: py + 0.12,
              z: pz,
              kind: PARTICLE_KIND.WATER,
              count: 4,
              speedMin: 1.0,
              speedMax: 2.8,
              upBias: 1.5,
              radiusMin: 0.08,
              radiusMax: 0.14,
              lifeMin: 0.7,
              lifeMax: 1.5,
              palette: [0x38bdf8, 0xb8f0ff, 0xffffff],
            });
          }
        }
      }

      if (speedMult > 0 && safeDt > 0) {
        let decayPerSec = 0;
        if (d.kind === 'snow') {
          if (weather.tempC <= 0 || weather.snowCover > 0.45) {
            decayPerSec = (1 / 1200) * speedMult;
          } else {
            const meltBoost = 1 + Math.max(0, weather.tempC - 8) * 0.12 + weather.heatDry * 2.0;
            decayPerSec = (1 / 210) * meltBoost * speedMult;
          }
        } else if (d.kind === 'sand') {
          const windDisperse = 1 + weather.wetness * 1.4;
          decayPerSec = (1 / 320) * windDisperse * speedMult;
        } else if (d.kind === 'mud') {
          const dryBoost = weather.wetness > 0.45 ? 0.45 : 1 + weather.heatDry * 2.2 + Math.max(0, weather.tempC - 18) * 0.08;
          decayPerSec = (1 / 230) * dryBoost * speedMult;
        } else if (d.kind === 'sludge') {
          const washBoost = 1 + weather.wetness * 2.2 + weather.heatDry * 1.1;
          decayPerSec = (1 / 200) * washBoost * speedMult;
        } else {
          if (weather.wetness > 0.45) {
            decayPerSec = (1 / 650) * speedMult;
          } else {
            const evapBoost = 1 + weather.heatDry * 2.4 + Math.max(0, weather.tempC - 16) * 0.09;
            decayPerSec = (1 / 180) * evapBoost * speedMult;
          }
        }
        const prevStep = Math.floor(d.thickness * 18);
        d.thickness = Math.max(0, d.thickness - d.originalThickness * decayPerSec * safeDt);
        if (d.thickness <= 0.025) {
          deposits.splice(i, 1);
          dirty = true;
        } else if (Math.floor(d.thickness * 18) !== prevStep) {
          dirty = true;
        }
      }
    }

    const changed = animChanged || dirty;
    if (dirty) {
      syncToTerrain();
    } else if (animChanged && Number.isFinite(minX)) {
      syncToTerrain({ minX, maxX, minZ, maxZ });
    }
    return { changed };
  };

  const getDepositCount = () => deposits.length;

  const clearAll = () => {
    deposits.length = 0;
    snowLayer.depthArr.fill(0);
    sandLayer.depthArr.fill(0);
    waterLayer.depthArr.fill(0);
    mudLayer.depthArr.fill(0);
    sludgeLayer.depthArr.fill(0);
    snowLayer.depthAttr.needsUpdate = true;
    sandLayer.depthAttr.needsUpdate = true;
    waterLayer.depthAttr.needsUpdate = true;
    mudLayer.depthAttr.needsUpdate = true;
    sludgeLayer.depthAttr.needsUpdate = true;
    snowLayer.mesh.visible = false;
    sandLayer.mesh.visible = false;
    waterLayer.mesh.visible = false;
    mudLayer.mesh.visible = false;
    sludgeLayer.mesh.visible = false;
    hasRelaxedSnowGrid = false;
    hasRelaxedSandGrid = false;
    dirty = false;
  };

  const dispose = () => {
    clearAll();
    if (activeGlobalSurfaceAccumulation === api) {
      activeGlobalSurfaceAccumulation = null;
    }
    root.remove(group);
    snowLayer.geo.dispose();
    snowLayer.mat.dispose();
    sandLayer.geo.dispose();
    sandLayer.mat.dispose();
    waterLayer.geo.dispose();
    waterLayer.mat.dispose();
    mudLayer.geo.dispose();
    mudLayer.mat.dispose();
    sludgeLayer.geo.dispose();
    sludgeLayer.mat.dispose();
  };

  const api: WorldSurfaceAccumulation3D = {
    group,
    snowMesh: snowLayer.mesh,
    waterMesh: waterLayer.mesh,
    sludgeMesh: sludgeLayer.mesh,
    sandMesh: sandLayer.mesh,
    mudMesh: mudLayer.mesh,
    setCenter,
    addDeposit,
    applyElementalReaction,
    sampleDepthAt,
    sampleWalkableSnowOffset,
    syncToTerrain,
    tick,
    getDepositCount,
    clearAll,
    dispose,
  };
  return api;
}
