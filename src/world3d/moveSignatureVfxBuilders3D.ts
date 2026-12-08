import * as THREE from 'three';
import type { PokemonType18 } from '../data/survivorsTactics';
import { PARTICLE_KIND, type PhysicalParticleField3D } from './physicalParticleField3D';
import type { ElectricArcSpec3D, MoveVisualStyleProfile3D, MoveZoneAnchorMode3D } from './moveVisualSignature3D';
import {
  createBranchingLightningTree3D,
  writeFractalLightningBolt,
  type BranchingLightningTree3D,
} from './fractalLightning3D';
import {
  buildAcousticStatusWaveVfx,
  buildCharmHeartAuraVfx,
  buildElectricStatusArcVfx,
  buildGaleRepelGustVfx,
  buildGazeIntimidateLockVfx,
  buildGroundHazardTrapsVfx,
  buildLiquidTarToxicVfx,
  buildPsychicSleepHypnosisVfx,
  buildSealTauntDisruptVfx,
  buildSpectralWispCurseVfx,
  buildSporePowderCloudVfx,
  buildSwapTrickMimicVfx,
  buildWebSilkTrapVfx,
} from './statusSpecialtyVfxBuilders3D';
import {
  buildAerialDivePlungeVfx,
  buildAquaticSurgeDashVfx,
  buildBoneOrGearBoomerangVfx,
  buildClawRakeSlashVfx,
  buildCounterParryBurstVfx,
  buildEnergyOrbSphereVfx,
  buildKaratePalmChopVfx,
  buildMartialKickArcVfx,
  buildMartialThrowSlamVfx,
  buildSpecialtyThrowBombVfx,
  buildSpectralTongueLickVfx,
  buildTailSweepSlamVfx,
  buildWingGustCleaveVfx,
} from './offensiveSpecialtyVfxBuilders3D';
import {
  buildAquaHealRingVfx,
  buildArmorShellFortifyVfx,
  buildBotanicalGrowthVfx,
  buildCelestialHealBeamVfx,
  buildCelestialMeditationVfx,
  buildCellularRegenVfx,
  buildChimeHealWaveVfx,
  buildDecoySubstitutePopVfx,
  buildElementalDanceRitualVfx,
  buildHoloTransformVfx,
  buildMartialPowerSurgeVfx,
  buildPhantomCloneDashVfx,
  buildPlayfulCelebrateVfx,
  buildSleepRestBubblesVfx,
  buildSpatialShrinkPulseVfx,
  buildWarpTeleportVfx,
  buildWindSpeedSurgeVfx,
} from './statusBuffHealVfxBuilders3D';

export interface SignatureVfxBuilderContext {
  group: THREE.Group;
  particles: PhysicalParticleField3D;
  from: THREE.Vector3;
  to: THREE.Vector3;
  muzzle: THREE.Vector3;
  groundAtTo: number;
  groundAtFrom: number;
  dirX: number;
  dirZ: number;
  perpX: number;
  perpZ: number;
  yaw: number;
  scaleBoost: number;
  entityCountMult?: number;
  entityDensityMult?: number;
  entitySizeMult?: number;
  castSeed: number;
  castSpinSign: number;
  colBright: number;
  colMid: number;
  colDeep: number;
  skillId: string;
  skillType: PokemonType18;
  styleProfile: MoveVisualStyleProfile3D;
  anchorMode: MoveZoneAnchorMode3D;
  getCasterPos?: (out: THREE.Vector3) => boolean;
  allocBoltGeo: (pointCount: number, radialSegs?: number) => THREE.BufferGeometry;
  updateBoltGeo: (geo: THREE.BufferGeometry, pts: THREE.Vector3[], radii: number[], radialSegs?: number) => void;
  lights: THREE.PointLight[];
  sampleGroundY: (wx: number, wz: number) => number;
  addShake: (amount: number) => void;
  addFovPunch: (amount: number) => void;
  claimLight: (colorHex: number, distance?: number) => number;
  makeBasicMat: (color: number, opacity?: number, additive?: boolean) => THREE.MeshBasicMaterial;
  makeLambertMat: (color: number, emissive?: number, emissiveIntensity?: number, opacity?: number) => THREE.MeshLambertMaterial;
  makeGlossyMat?: (
    color: number,
    emissive?: number,
    emissiveIntensity?: number,
    shininess?: number,
    specularHex?: number,
    opacity?: number,
  ) => THREE.MeshPhongMaterial;
  makeElementalStreamMat: (opts: {
    mode: 0 | 1 | 2 | 3 | 4 | 5 | 6;
    coreHex: number;
    midHex: number;
    deepHex: number;
    wobble?: number;
    additive?: boolean;
    opacity?: number;
  }) => THREE.Material;
  syncStreamMat: (mat: THREE.Material, timeVal: number, opacityVal: number) => void;
  makeCrystalBarrierMat?: (opts: {
    variant: 0 | 1 | 2 | 3 | 4 | 5;
    coreHex: number;
    midHex: number;
    deepHex: number;
    additive?: boolean;
    opacity?: number;
  }) => THREE.Material;
  syncCrystalBarrierMat?: (
    mat: THREE.Material,
    timeVal: number,
    opacityVal: number,
    buildT?: number,
    rippleT?: number,
  ) => void;
  orientSegmentBetween: (mesh: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, radius: number) => void;
  geos: {
    unitCylGeo: THREE.BufferGeometry;
    taperedCylGeo: THREE.BufferGeometry;
    spikeGeo: THREE.BufferGeometry;
    rockSlabGeo: THREE.BufferGeometry;
    billowGeo: THREE.BufferGeometry;
    meteorGeo: THREE.BufferGeometry;
    waveCrestGeo: THREE.BufferGeometry;
    windRibbonGeo: THREE.BufferGeometry;
    openTubeGeo: THREE.BufferGeometry;
    beamTubeGeo: THREE.BufferGeometry;
    slashGeo: THREE.BufferGeometry;
    shockConeGeo: THREE.BufferGeometry;
    crookedVineGeo: THREE.BufferGeometry;
    crescentSlashGeo: THREE.BufferGeometry;
    clawTendrilGeo: THREE.BufferGeometry;
    raggedBandGeo: THREE.BufferGeometry;
    microOrbGeo: THREE.BufferGeometry;
    crystalPaneGeo?: THREE.BufferGeometry;
    hexShieldGeo?: THREE.BufferGeometry;
  };
}

export interface BuiltSignatureVfx {
  duration: number;
  lightIndex: number;
  update: (dt: number, age: number, p: number) => void;
}

const UP_VEC = new THREE.Vector3(0, 1, 0);
const TMP_A = new THREE.Vector3();
const TMP_B = new THREE.Vector3();
const TMP_DIR = new THREE.Vector3();

/**
 * Overlays live crackling multi-branch 3D fractal electric arcs onto ANY Electric-type signature VFX
 * (dashes, fists, fangs, beams, stomps, orbits, hexes) using that specific move's bespoke thickness,
 * colors, jaggedness & acute forward Y-forks!
 */
export function attachElectricAuraOverlay(
  ctx: SignatureVfxBuilderContext,
  built: BuiltSignatureVfx,
): BuiltSignatureVfx {
  const spec: ElectricArcSpec3D | undefined = ctx.styleProfile.electricArc;
  if (!spec || spec.motif !== 'aura_crackle') {
    return built;
  }

  const { group, from, to, groundAtTo, scaleBoost, allocBoltGeo, updateBoltGeo, styleProfile } = ctx;
  const eCount = Math.max(0.25, Math.min(4.0, ctx.entityCountMult ?? 1.0));
  const eSize = Math.max(0.25, Math.min(4.0, ctx.entitySizeMult ?? 1.0));
  const sub = styleProfile.subStyle;
  const isLineMove =
    sub === 'comet_dash' ||
    sub === 'speed_dash' ||
    sub === 'drill_horn' ||
    sub === 'artillery_cannon' ||
    sub === 'life_siphon';
  const arcCount = Math.max(2, Math.min(14, Math.round((3.5 + spec.thickness * 2.2) * eCount)));
  const radialSegs = 5;

  const coreMat = ctx.makeBasicMat(spec.coreHex, 0.96, true);
  const haloMat = ctx.makeBasicMat(spec.haloHex, 0.56, true);
  const accentMat = ctx.makeBasicMat(spec.accentHex, 0.46, true);

  const arcs: {
    tree: BranchingLightningTree3D;
    ang: number;
    elev: number;
    reach: number;
    phase: number;
  }[] = [];

  for (let i = 0; i < arcCount; i++) {
    const tree = createBranchingLightningTree3D({
      group,
      allocBoltGeo,
      updateBoltGeo,
      coreMat,
      haloMat: i % 3 === 2 ? accentMat : haloMat,
      accentMat: i % 3 === 2 ? haloMat : accentMat,
      trunkVerts: isLineMove ? 11 : 9,
      forkCount: 2,
      forkVerts: 5,
      subTwigsPerFork: spec.thickness >= 0.7 ? 1 : 0,
      twigVerts: 4,
      radialSegs,
      forkLengthScale: 0.85,
    });
    arcs.push({
      tree,
      ang: (i / arcCount) * Math.PI * 2 + rnd(-0.22, 0.22),
      elev: rnd(-0.35, 0.85),
      reach: rnd(1.3, 2.55) * Math.min(1.9, scaleBoost),
      phase: rnd(0, 10),
    });
  }

  let lastTickBucket = -1;
  const startV = new THREE.Vector3();
  const endV = new THREE.Vector3();
  const clampedScale = Math.min(1.9, scaleBoost);

  return {
    duration: built.duration,
    lightIndex: built.lightIndex,
    update: (dt, age, p) => {
      built.update(dt, age, p);
      const env = p < 0.08 ? p / 0.08 : p > 0.76 ? Math.max(0, 1 - (p - 0.76) / 0.24) : 1;
      const flicker = 0.74 + 0.26 * Math.sin(age * spec.flickerHz * 4.2 + ctx.castSeed * 9);
      coreMat.opacity = env * 0.96 * flicker;
      haloMat.opacity = env * 0.54 * flicker;
      accentMat.opacity = env * 0.44 * flicker;

      // Hold each fractal branching silhouette briefly (~8-12Hz) so forks read crisply!
      const cadenceHz = Math.max(6, Math.min(13, spec.flickerHz * 0.65));
      const bucket = Math.floor(age * cadenceHz);
      const needsRebuild = bucket !== lastTickBucket;
      if (needsRebuild) lastTickBucket = bucket;

      const baseR = 0.064 * spec.thickness * clampedScale * eSize;
      const jagAmp = 0.52 * spec.jaggedness * clampedScale;

      for (let i = 0; i < arcs.length; i++) {
        const a = arcs[i];
        const visible = env > 0.04;
        a.tree.setVisible(visible);
        if (!visible || !needsRebuild) continue;

        const seed = bucket * 1.91 + a.phase + i * 3.7;
        if (isLineMove) {
          const headT = Math.min(1, p * 1.65);
          const tailT = Math.max(0, headT - 0.65);
          const spinA = a.ang + age * 4.5 * ctx.castSpinSign;
          const offR = (0.35 + (i % 3) * 0.26) * clampedScale;
          startV.lerpVectors(from, to, tailT);
          startV.x += Math.cos(spinA) * offR;
          startV.y += 0.35 + Math.sin(spinA) * offR * 0.55;
          startV.z += Math.sin(spinA) * offR;

          endV.lerpVectors(from, to, headT);
          endV.x += Math.cos(spinA + 1.1) * offR * 0.85;
          endV.y += 0.32 + Math.sin(spinA + 1.1) * offR * 0.48;
          endV.z += Math.sin(spinA + 1.1) * offR * 0.85;
          a.tree.rebuild(startV, endV, {
            seed,
            baseCoreRadius: baseR,
            haloRatio: spec.haloRatio,
            jaggedAmp: jagAmp,
            taperMode: 'filament',
            tremorPhase: age,
            sampleGroundY: ctx.sampleGroundY,
          });
        } else {
          const cx = to.x;
          const cy = groundAtTo + 0.55;
          const cz = to.z;
          const spinA = a.ang + bucket * 0.42;
          const rOut = a.reach * (0.45 + 0.65 * Math.min(1, p * 2.2));
          startV.set(cx + Math.cos(spinA) * 0.18, cy + (i % 2) * 0.24, cz + Math.sin(spinA) * 0.18);
          endV.set(
            cx + Math.cos(spinA) * rOut,
            Math.max(groundAtTo + 0.12, cy + Math.sin(a.elev + bucket * 0.6) * rOut * 0.58),
            cz + Math.sin(spinA) * rOut,
          );
          a.tree.rebuild(startV, endV, {
            seed,
            baseCoreRadius: baseR,
            haloRatio: spec.haloRatio,
            jaggedAmp: jagAmp,
            taperMode: 'outward',
            tremorPhase: age,
            sampleGroundY: ctx.sampleGroundY,
          });
        }
      }
    },
  };
}

function rnd(min: number, max: number): number {
  return min + Math.random() * (max - min);
}
function randSign(): number {
  return Math.random() < 0.5 ? -1 : 1;
}
function smooth01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}
function easeOutCubic(t: number): number {
  const u = 1 - Math.max(0, Math.min(1, t));
  return 1 - u * u * u;
}

export const GLOBAL_PUFF_TIME_UNIFORM = { value: 0 };

const PIXEL_PUFF_VERT = /* glsl */ `
uniform float uTime;
uniform float uDisp;
uniform float uSeed;

varying vec3 vWorldPos;
varying vec3 vNormalW;
varying vec3 vViewPos;
varying float vTurbulence;

void main() {
  vec4 wp0 = modelMatrix * vec4(position, 1.0);
  float d1 = sin(wp0.x * 3.6 + uTime * 7.2 + uSeed) * cos(wp0.z * 3.4 - uTime * 6.4 + uSeed * 0.7);
  float d2 = sin((wp0.y - uTime * 3.8) * 5.2 + wp0.x * 2.7 - wp0.z * 2.3);
  float turb = d1 * 0.56 + d2 * 0.44;
  // Organic boiling displacement + subtle upward thermal stretch so puffs NEVER read as smooth plastic balls!
  vec3 displaced = position + normal * (turb * uDisp) + vec3(0.0, max(0.0, normal.y) * uDisp * 0.55, 0.0);
  vec4 wp = modelMatrix * vec4(displaced, 1.0);
  vWorldPos = wp.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  vec4 mv = viewMatrix * wp;
  vViewPos = -mv.xyz;
  vTurbulence = turb * 0.5 + 0.5;
  gl_Position = projectionMatrix * mv;
}
`;

const PIXEL_PUFF_FRAG = /* glsl */ `
uniform float uTime;
uniform float uFade;
uniform float uIsSmoke;
uniform float uSeed;
uniform vec3 uColCore;
uniform vec3 uColMain;
uniform vec3 uColRim;

varying vec3 vWorldPos;
varying vec3 vNormalW;
varying vec3 vViewPos;
varying float vTurbulence;

float pfHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float pfNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(pfHash(i), pfHash(i + vec2(1.0, 0.0)), u.x),
    mix(pfHash(i + vec2(0.0, 1.0)), pfHash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float pfBayer4(vec2 pos) {
  vec2 p = mod(floor(pos), 4.0);
  vec2 pLo = mod(p, 2.0);
  vec2 pHi = floor(p * 0.5);
  float xl = abs(pLo.x - pLo.y);
  float xh = abs(pHi.x - pHi.y);
  return (xl * 8.0 + pLo.y * 4.0 + xh * 2.0 + pHi.y) * 0.0625;
}

void main() {
  vec3 n = normalize(vNormalW);
  if (!gl_FrontFacing) n = -n;
  vec3 vDir = normalize(vViewPos);
  float fresnel = pow(1.0 - max(0.0, abs(dot(n, vDir))), 1.55);
  float ndl = clamp(dot(n, normalize(vec3(0.48, 0.80, 0.36))) * 0.5 + 0.5, 0.0, 1.0);

  vec3 qW = floor(vWorldPos * 7.0) / 7.0;
  float nA = pfNoise(vec2(qW.x * 1.4 + qW.z * 1.1 + uSeed, qW.y * 1.8 - uTime * 2.6));
  float nB = pfNoise(vec2(qW.z * 2.5 - qW.x * 1.9, qW.y * 2.8 - uTime * 4.2 + uSeed));
  float fbm = nA * 0.62 + nB * 0.38;

  // Crisp Bayer 4x4 pixel-dithered silhouette erosion & fadeout (eliminates hard plastic sphere rims!)
  float rimErode = fresnel * (0.42 + (1.0 - fbm) * 0.55) * mix(0.68, 1.12, uIsSmoke);
  float density = clamp(uFade * (1.08 - rimErode), 0.0, 1.0);
  if (density < pfBayer4(gl_FragCoord.xy * 0.5) * 0.92 + 0.04) discard;

  if (uIsSmoke > 0.5) {
    // Volumetric sunlit-top / cool-shadow-underside billowing smoke cloud with warm inner ember bounce
    float cloudLit = floor(clamp(ndl * 0.62 + fbm * 0.34 + vTurbulence * 0.14, 0.0, 1.0) * 4.0) / 3.6;
    vec3 darkBelly = uColMain * vec3(0.48, 0.50, 0.60);
    vec3 sunlitTop = uColMain * 1.32 + vec3(0.04);
    vec3 col = mix(darkBelly, sunlitTop, smoothstep(0.16, 0.86, cloudLit));
    // Faint warm backlit glow on smoke crevices near flames
    col += uColRim * smoothstep(0.60, 0.94, fbm * (1.0 - fresnel * 0.5)) * 0.28;
    gl_FragColor = vec4(col, 1.0);
    return;
  }

  // Boiling backlit volumetric fire / plasma puff: incandescent crevices -> rich mid flame -> deep charred/crimson Fresnel rim!
  float heat = clamp((1.0 - fresnel * 0.68) * 0.64 + fbm * 0.34 + vTurbulence * 0.16, 0.0, 1.0);
  float celHeat = floor(heat * 4.5) / 4.0;
  vec3 col = mix(uColRim, uColMain, smoothstep(0.14, 0.56, celHeat));
  col = mix(col, uColCore, smoothstep(0.58, 0.90, celHeat));
  // Subtle backlit shadow-side darkening so overlapping fire puffs read with crisp 3D volume
  col *= mix(0.76, 1.12, ndl * 0.55 + celHeat * 0.45);
  gl_FragColor = vec4(col, 1.0);
}
`;

export interface PixelOrbPaletteMats {
  coreMat: THREE.Material;
  midMat: THREE.Material;
  deepMat: THREE.Material;
  smokeMat: THREE.Material;
  setFade: (fade: number) => void;
}

/**
 * Shared Ink-Studio volumetric cel-lit small-puff materials:
 * - In live WebGL browser: uses FBM normal-displaced & Bayer-dithered volumetric puff shaders
 *   so boiling fireballs, flames & billowing smoke clouds NEVER look like smooth plastic spheres!
 * - In headless Node tests: cleanly falls back to lightweight Lambert/Basic materials.
 */
export function createPixelOrbPaletteMats(
  makeBasicMat: (color: number, opacity?: number, additive?: boolean) => THREE.MeshBasicMaterial,
  makeLambertMat: (color: number, emissive?: number, emissiveIntensity?: number, opacity?: number) => THREE.MeshLambertMaterial,
  colBright: number,
  colMid: number,
  colDeep: number,
  smokeHex = 0x2f252b,
): PixelOrbPaletteMats {
  const hasDom = typeof document !== 'undefined';
  if (!hasDom) {
    const coreMat = makeBasicMat(colBright, 1.0, false);
    const midMat = makeLambertMat(colMid, colMid, 0.58, 1.0);
    const deepMat = makeLambertMat(colDeep, colDeep, 0.34, 1.0);
    const smokeMat = makeLambertMat(smokeHex, colDeep, 0.14, 1.0);
    return {
      coreMat,
      midMat,
      deepMat,
      smokeMat,
      setFade: (fade: number) => {
        const a = Math.max(0, Math.min(1, fade));
        const tr = a < 0.96;
        coreMat.transparent = tr;
        coreMat.opacity = a;
        midMat.transparent = tr;
        midMat.opacity = a;
        deepMat.transparent = tr;
        deepMat.opacity = a;
        smokeMat.transparent = tr;
        smokeMat.opacity = a * 0.92;
      },
    };
  }

  const makePuffMat = (opts: {
    coreHex: number;
    mainHex: number;
    rimHex: number;
    disp: number;
    isSmoke: boolean;
    seedOffset: number;
  }): THREE.ShaderMaterial => {
    const sm = new THREE.ShaderMaterial({
      vertexShader: PIXEL_PUFF_VERT,
      fragmentShader: PIXEL_PUFF_FRAG,
      transparent: false,
      depthWrite: true,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: GLOBAL_PUFF_TIME_UNIFORM,
        uFade: { value: 1.0 },
        uDisp: { value: opts.disp },
        uIsSmoke: { value: opts.isSmoke ? 1.0 : 0.0 },
        uSeed: { value: Math.random() * 19.0 + opts.seedOffset },
        uColCore: { value: new THREE.Color(opts.coreHex) },
        uColMain: { value: new THREE.Color(opts.mainHex) },
        uColRim: { value: new THREE.Color(opts.rimHex) },
      },
    });
    sm.customProgramCacheKey = () => 'pixel_puff_v1';
    sm.userData.ownedByActor = true;
    return sm;
  };

  const coreMat = makePuffMat({
    coreHex: 0xfffdf0,
    mainHex: colBright,
    rimHex: colMid,
    disp: 0.036,
    isSmoke: false,
    seedOffset: 1.1,
  });
  const midMat = makePuffMat({
    coreHex: colBright,
    mainHex: colMid,
    rimHex: colDeep,
    disp: 0.05,
    isSmoke: false,
    seedOffset: 3.7,
  });
  const deepMat = makePuffMat({
    coreHex: colMid,
    mainHex: colDeep,
    rimHex: smokeHex,
    disp: 0.062,
    isSmoke: false,
    seedOffset: 7.3,
  });
  const smokeMat = makePuffMat({
    coreHex: colDeep,
    mainHex: smokeHex,
    rimHex: colDeep,
    disp: 0.072,
    isSmoke: true,
    seedOffset: 11.9,
  });

  return {
    coreMat,
    midMat,
    deepMat,
    smokeMat,
    setFade: (fade: number) => {
      const a = Math.max(0, Math.min(1, fade));
      coreMat.uniforms.uFade.value = a;
      midMat.uniforms.uFade.value = a;
      deepMat.uniforms.uFade.value = a;
      smokeMat.uniforms.uFade.value = a * 0.94;
    },
  };
}

export interface PixelOrbClusterHandle {
  root: THREE.Group;
  update: (
    age: number,
    scale: number,
    tailDirX?: number,
    tailDirY?: number,
    tailDirZ?: number,
    tailStretch?: number,
  ) => void;
}

/**
 * Builds a lively, sizzling projectile cluster made of SMALL round orbs ("小圆球") —
 * compact blazing core bead + orbiting boiling mid-beads + tapering comet-tail micro-beads!
 * Replaces single giant smooth `meteorGeo` beachballs everywhere!
 */
export function createPixelOrbCluster(
  parent: THREE.Object3D,
  microOrbGeo: THREE.BufferGeometry,
  mats: PixelOrbPaletteMats,
  opts?: { beadCount?: number; tailCount?: number; clusterRadius?: number; beadSize?: number },
): PixelOrbClusterHandle {
  const beadCount = opts?.beadCount ?? 7;
  const tailCount = opts?.tailCount ?? 4;
  const clusterR = opts?.clusterRadius ?? 0.34;
  const beadSize = opts?.beadSize ?? 0.65;

  const root = new THREE.Group();
  const heart = new THREE.Mesh(microOrbGeo, mats.coreMat);
  root.add(heart);

  const satSpecs: {
    mesh: THREE.Mesh;
    az: number;
    el: number;
    rMul: number;
    sc: number;
    spd: number;
    ph: number;
  }[] = [];
  for (let i = 0; i < beadCount; i++) {
    const mat = i < 2 ? mats.coreMat : i < beadCount - 2 ? mats.midMat : mats.deepMat;
    const m = new THREE.Mesh(microOrbGeo, mat);
    root.add(m);
    satSpecs.push({
      mesh: m,
      az: (i / beadCount) * Math.PI * 2 + rnd(-0.25, 0.25),
      el: rnd(-0.75, 0.75),
      rMul: rnd(0.55, 1.05),
      sc: beadSize * rnd(0.48, 0.86),
      spd: rnd(4.5, 9.5) * randSign(),
      ph: rnd(0, Math.PI * 2),
    });
  }

  const tailSpecs: {
    mesh: THREE.Mesh;
    step: number;
    latX: number;
    latY: number;
    sc: number;
    ph: number;
  }[] = [];
  for (let i = 0; i < tailCount; i++) {
    const t = (i + 1) / (tailCount + 1);
    const mat = i === 0 ? mats.midMat : i < tailCount - 1 ? mats.deepMat : mats.smokeMat;
    const m = new THREE.Mesh(microOrbGeo, mat);
    root.add(m);
    tailSpecs.push({
      mesh: m,
      step: t,
      latX: rnd(-0.22, 0.22),
      latY: rnd(-0.2, 0.2),
      sc: beadSize * (0.72 - t * 0.44),
      ph: rnd(0, Math.PI * 2),
    });
  }

  parent.add(root);

  return {
    root,
    update: (age, scale, tailDirX = 0, tailDirY = 0, tailDirZ = 1, tailStretch = 1.1) => {
      const s = Math.max(0.01, scale);
      const heartPulse = beadSize * (0.88 + 0.14 * Math.sin(age * 18));
      heart.scale.setScalar(heartPulse * s);

      for (const b of satSpecs) {
        const ang = b.az + age * b.spd;
        const bob = Math.sin(age * 11 + b.ph) * 0.18;
        const rr = clusterR * b.rMul * (0.85 + 0.22 * Math.cos(age * 9 + b.ph)) * s;
        const ce = Math.cos(b.el + bob);
        b.mesh.position.set(
          Math.cos(ang) * ce * rr,
          Math.sin(b.el + bob) * rr,
          Math.sin(ang) * ce * rr,
        );
        const pulse = b.sc * (0.82 + 0.26 * Math.sin(age * 15 + b.ph)) * s;
        b.mesh.scale.setScalar(pulse);
      }

      for (const tl of tailSpecs) {
        const dist = tl.step * tailStretch * s;
        const wig = Math.sin(age * 16 + tl.ph) * 0.14 * s;
        tl.mesh.position.set(
          tailDirX * dist + (tl.latX * s + wig * 0.6),
          tailDirY * dist + (tl.latY * s + wig),
          tailDirZ * dist + (tl.latX * s - wig * 0.5),
        );
        const tsc = tl.sc * (0.78 + 0.28 * Math.sin(age * 14 + tl.ph)) * s;
        tl.mesh.scale.setScalar(Math.max(0.02, tsc));
      }
    },
  };
}

export interface PixelFlameColumnHandle {
  root: THREE.Group;
  update: (age: number, maxH: number, baseR: number, envelope: number, spinSign: number) => void;
}

/**
 * Builds an organic, billowing, rising column of SMALL round flame/smoke orbs ("小圆球火焰柱")!
 * Wide roaring bright puffs at the ground base -> swirling S-curved climbing mid puffs ->
 * tapering, separating flickering flame tips & ash beads at the top (ZERO flat chopped cones!).
 */
export function createPixelFlameColumn(
  parent: THREE.Object3D,
  microOrbGeo: THREE.BufferGeometry,
  mats: PixelOrbPaletteMats,
  opts?: { puffCount?: number; includeSmokeTips?: boolean; riseSpeed?: number },
): PixelFlameColumnHandle {
  const puffCount = opts?.puffCount ?? 18;
  const includeSmokeTips = opts?.includeSmokeTips ?? true;
  const riseSpeed = opts?.riseSpeed ?? 1.45;
  const root = new THREE.Group();

  const puffs: {
    mesh: THREE.Mesh;
    u0: number;
    ang0: number;
    rFrac: number;
    scMul: number;
    swirlSpd: number;
    wobPh: number;
    tier: 0 | 1 | 2 | 3; // 0=core base, 1=mid bright, 2=outer flame, 3=rising tip/smoke
  }[] = [];

  for (let i = 0; i < puffCount; i++) {
    const frac = i / puffCount;
    const tier: 0 | 1 | 2 | 3 =
      frac < 0.24 ? 0 : frac < 0.58 ? 1 : frac < 0.84 ? 2 : 3;
    const mat =
      tier === 0
        ? mats.coreMat
        : tier === 1
          ? mats.midMat
          : tier === 2
            ? mats.deepMat
            : includeSmokeTips
              ? mats.smokeMat
              : mats.deepMat;
    const m = new THREE.Mesh(microOrbGeo, mat);
    root.add(m);
    puffs.push({
      mesh: m,
      u0: frac,
      ang0: i * 2.39996 + rnd(-0.2, 0.2), // Golden-angle spiral distribution so zero ring stacking!
      rFrac: tier === 0 ? rnd(0.08, 0.55) : rnd(0.18, 0.88),
      scMul: tier === 0 ? rnd(1.05, 1.45) : tier === 1 ? rnd(0.85, 1.25) : tier === 2 ? rnd(0.65, 1.05) : rnd(0.45, 0.85),
      swirlSpd: rnd(2.2, 4.8),
      wobPh: rnd(0, Math.PI * 2),
      tier,
    });
  }

  parent.add(root);

  return {
    root,
    update: (age, maxH, baseR, envelope, spinSign) => {
      const env = Math.max(0, envelope);
      root.visible = env > 0.03;
      if (!root.visible) return;
      for (const pf of puffs) {
        // Continuous upward climbing cycle so flame puffs genuinely boil & rise!
        const u = (pf.u0 + age * riseSpeed * (0.72 + pf.tier * 0.16)) % 1;
        // Organic taper: fat billowing base -> graceful slimming waist -> fluttering separated flame tips!
        const widthProfile =
          u < 0.22
            ? 0.72 + (u / 0.22) * 0.34
            : Math.max(0.16, 1.06 - Math.pow((u - 0.22) / 0.78, 1.18) * 0.88);
        // Living S-curve meander so column NEVER looks like a stiff vertical ruler pipe!
        const swayX = Math.sin(u * 4.8 - age * 5.2 + pf.wobPh * 0.35) * baseR * 0.42 * Math.pow(u, 1.2);
        const swayZ = Math.cos(u * 4.2 - age * 4.6 + pf.wobPh * 0.45) * baseR * 0.42 * Math.pow(u, 1.2);
        const ang = pf.ang0 + (age * pf.swirlSpd + u * 5.5) * spinSign;
        // Top tip beads scatter outward organically like licking sparks/smoke
        const scatter = u > 0.74 ? ((u - 0.74) / 0.26) * baseR * 0.65 : 0;
        const rr = (baseR * widthProfile * pf.rFrac + scatter) * (0.6 + 0.4 * env);
        const py = u * maxH * env;

        // Thermal zone material assignment (zero allocation!): hot white-yellow core at base ->
        // vivid mid flame climbing center -> deep scarlet flame tongues -> curling ash tips at top!
        pf.mesh.material =
          u < 0.26
            ? mats.coreMat
            : u < 0.62
              ? mats.midMat
              : u < 0.84
                ? mats.deepMat
                : includeSmokeTips
                  ? mats.smokeMat
                  : mats.deepMat;
        pf.mesh.position.set(
          Math.cos(ang) * rr + swayX,
          py,
          Math.sin(ang) * rr + swayZ,
        );
        // Smooth birth at ground, plump billowing body, tapering shrink to zero at top (ZERO flat top!)
        const birth = Math.min(1, u / 0.14);
        const tipFade = Math.max(0, 1 - Math.pow(Math.max(0, (u - 0.56) / 0.44), 1.35));
        const sc = baseR * 1.15 * pf.scMul * birth * tipFade * (0.55 + 0.5 * env);
        pf.mesh.visible = sc > 0.03;
        if (pf.mesh.visible) {
          pf.mesh.scale.set(sc, sc * (1.05 + 0.25 * u), sc);
        }
      }
    },
  };
}

function particleKindForType(t: PokemonType18): (typeof PARTICLE_KIND)[keyof typeof PARTICLE_KIND] {
  switch (t) {
    case 'fire':
      return PARTICLE_KIND.FIRE;
    case 'water':
      return PARTICLE_KIND.WATER;
    case 'ice':
      return PARTICLE_KIND.ICE;
    case 'electric':
      return PARTICLE_KIND.ELECTRIC;
    case 'poison':
      return PARTICLE_KIND.POISON;
    case 'grass':
    case 'bug':
      return PARTICLE_KIND.LEAF;
    case 'psychic':
    case 'ghost':
      return PARTICLE_KIND.PSYCHIC;
    case 'rock':
    case 'steel':
      return PARTICLE_KIND.ROCK;
    case 'ground':
      return PARTICLE_KIND.EARTH;
    default:
      return PARTICLE_KIND.ENERGY;
  }
}

/**
 * 1. CROSS-TYPE FANG CHOMP (`crunch`, `bite`, `fire_fang`, `ice_fang`, `thunder_fang`, `poison_fang`, `psychic_fangs`, `jaw_lock`)
 *    Sculpted upper & lower hinged jagged 3D jaws materialize wide around the target and SNAP violently shut
 *    with elemental fang aura & shock-sparks!
 */
export function buildFangChompVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, to, groundAtTo, yaw, scaleBoost, colBright, colMid, colDeep, skillType, styleProfile, geos } = ctx;
  const duration = (1.38 + Math.min(0.85, Math.max(0, scaleBoost - 1) * 0.35)) * styleProfile.durationScale;

  const toothMat = ctx.makeGlossyMat
    ? ctx.makeGlossyMat(0xfffaf0, colMid, 0.36, 86, 0xffffff, 1.0)
    : ctx.makeLambertMat(0xfffaf0, colMid, 0.45);
  const auraMat = ctx.makeElementalStreamMat({
    mode: 5,
    coreHex: colBright,
    midHex: colMid,
    deepHex: colDeep,
    wobble: 0.05,
    additive: true,
    opacity: 0.88,
  });

  const jawCenterY = groundAtTo + 1.05 * Math.min(1.5, scaleBoost);
  const upperJaw = new THREE.Group();
  const lowerJaw = new THREE.Group();
  upperJaw.position.set(to.x, jawCenterY, to.z);
  lowerJaw.position.set(to.x, jawCenterY, to.z);
  const jawYaw = yaw + rnd(-0.35, 0.35);
  const jawRoll = rnd(-0.22, 0.22);
  upperJaw.rotation.set(0, jawYaw, jawRoll);
  lowerJaw.rotation.set(0, jawYaw, jawRoll);

  // Build 5 asymmetrical jagged fangs on upper & lower arches (outer canines longer!)
  const fangSpecs = [
    { x: -0.92, z: -0.15, h: 1.05, r: 0.22 },
    { x: -0.48, z: 0.28, h: 1.32, r: 0.26 },
    { x: 0.0, z: 0.42, h: 0.88, r: 0.2 },
    { x: 0.48, z: 0.28, h: 1.32, r: 0.26 },
    { x: 0.92, z: -0.15, h: 1.05, r: 0.22 },
  ];
  for (const fs of fangSpecs) {
    const ut = new THREE.Mesh(geos.spikeGeo, toothMat);
    ut.position.set(fs.x * scaleBoost, 0.1 * scaleBoost, fs.z * scaleBoost);
    ut.rotation.set(Math.PI, 0, rnd(-0.08, 0.08));
    ut.scale.set(fs.r * scaleBoost, fs.h * scaleBoost, fs.r * scaleBoost);
    upperJaw.add(ut);

    const lt = new THREE.Mesh(geos.spikeGeo, toothMat);
    lt.position.set(fs.x * scaleBoost * 0.92, -0.1 * scaleBoost, fs.z * scaleBoost * 0.92);
    lt.rotation.set(0, 0, rnd(-0.08, 0.08));
    lt.scale.set(fs.r * 0.92 * scaleBoost, fs.h * 0.94 * scaleBoost, fs.r * 0.92 * scaleBoost);
    lowerJaw.add(lt);
  }

  // Elemental energy ridge behind fangs
  const upperArc = new THREE.Mesh(geos.crescentSlashGeo, auraMat);
  upperArc.position.set(0, 0.25 * scaleBoost, 0.2 * scaleBoost);
  upperArc.scale.setScalar(1.35 * scaleBoost);
  upperJaw.add(upperArc);
  const lowerArc = new THREE.Mesh(geos.crescentSlashGeo, auraMat);
  lowerArc.position.set(0, -0.25 * scaleBoost, 0.2 * scaleBoost);
  lowerArc.scale.setScalar(1.25 * scaleBoost);
  lowerJaw.add(lowerArc);

  const biteShred = new THREE.Mesh(geos.raggedBandGeo, auraMat);
  biteShred.position.set(to.x, groundAtTo + 0.35, to.z);
  biteShred.visible = false;
  group.add(upperJaw, lowerJaw, biteShred);

  const lightIndex = ctx.claimLight(colMid, 15);
  const pKind = particleKindForType(skillType);
  let chomped = false;

  return {
    duration,
    lightIndex,
    update: (_dt, age, p) => {
      const fade = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
      ctx.syncStreamMat(auraMat, age * 2.0, fade * 0.88);
      toothMat.opacity = fade;

      const openGap = 1.65 * scaleBoost;
      if (p < 0.32) {
        // Jaws materialize & yawn wide open (tension!)
        const tp = smooth01(p / 0.32);
        upperJaw.position.y = jawCenterY + (0.4 + tp * openGap * 0.75);
        lowerJaw.position.y = jawCenterY - (0.35 + tp * openGap * 0.55);
        upperJaw.rotation.x = -0.35 * tp;
        lowerJaw.rotation.x = 0.32 * tp;
        const sc = 0.4 + tp * 0.65;
        upperJaw.scale.setScalar(sc);
        lowerJaw.scale.setScalar(sc);
        ctx.addFovPunch(-0.18 * tp);
      } else if (p < 0.52) {
        // Violent snapping chomp!
        const cp = smooth01((p - 0.32) / 0.2);
        upperJaw.position.y = jawCenterY + openGap * 0.75 * (1 - cp) + 0.12;
        lowerJaw.position.y = jawCenterY - openGap * 0.55 * (1 - cp) - 0.12;
        upperJaw.rotation.x = -0.35 * (1 - cp) + 0.12 * cp;
        lowerJaw.rotation.x = 0.32 * (1 - cp) - 0.12 * cp;
        upperJaw.scale.setScalar(1.05);
        lowerJaw.scale.setScalar(1.05);
        if (cp > 0.72 && !chomped) {
          chomped = true;
          ctx.addShake(0.62);
          ctx.addFovPunch(0.46);
          particles.spawnBurst({
            x: to.x,
            y: jawCenterY,
            z: to.z,
            kind: pKind,
            count: 20,
            speedMin: 4.0,
            speedMax: 11.5,
            upBias: 2.2,
            spread: 1.5,
            radiusMin: 0.09,
            radiusMax: 0.2,
            lifeMin: 0.65,
            lifeMax: 1.4,
            palette: [0xffffff, colBright, colMid, colDeep],
          });
        }
      } else {
        // Trembling jaw clamp hold -> dissolve
        const vib = Math.sin(age * 42) * 0.05 * fade;
        upperJaw.position.y = jawCenterY + 0.12 + vib;
        lowerJaw.position.y = jawCenterY - 0.12 - vib;
        upperJaw.scale.setScalar(1.05 * (0.65 + 0.35 * fade));
        lowerJaw.scale.setScalar(1.05 * (0.65 + 0.35 * fade));

        const bp = Math.min(1, (p - 0.48) / 0.48);
        biteShred.visible = bp < 1;
        biteShred.rotation.y = jawYaw + age * 2.2;
        biteShred.scale.set((0.7 + easeOutCubic(bp) * 2.6) * scaleBoost, 0.85 * scaleBoost * Math.sin(bp * Math.PI), (0.6 + easeOutCubic(bp) * 2.2) * scaleBoost);
      }

      if (lightIndex >= 0) {
        const pl = ctx.lights[lightIndex];
        pl.position.set(to.x, jawCenterY + 0.4, to.z);
        pl.intensity = Math.sin(p * Math.PI) * 3.8 * scaleBoost;
      }
    },
  };
}

/**
 * 2. CROSS-TYPE LIFE SIPHON (`giga_drain`, `mega_drain`, `absorb`, `leech_life`, `draining_kiss`, `horn_leech`, `oblivion_wing`)
 *    Luminous undulating tendrils reach out to the target, then a shimmering ribbon of glowing life-orbs
 *    streams BACKWARD from target INTO the caster while surrounding the caster in gentle healing motes!
 */
export function buildLifeSiphonVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, from, to, muzzle, groundAtTo, perpX, perpZ, scaleBoost, colBright, colMid, colDeep, styleProfile, geos } = ctx;
  const duration = (1.95 + Math.min(1.0, Math.max(0, scaleBoost - 1) * 0.45)) * styleProfile.durationScale;

  const tendrilMat = ctx.makeElementalStreamMat({
    mode: 3,
    coreHex: 0xffffff,
    midHex: colBright,
    deepHex: colMid,
    wobble: 0.06,
    additive: true,
    opacity: 0.78,
  });
  const orbMat = ctx.makeBasicMat(colBright, 0.94, true);
  const healMat = ctx.makeElementalStreamMat({
    mode: 5,
    coreHex: 0xffffff,
    midHex: colBright,
    deepHex: colDeep,
    wobble: 0.04,
    additive: true,
    opacity: 0.72,
  });

  // Glowing small life-energy beads flowing BACKWARD (to -> from) along randomized wavy sine curves!
  const eCount = Math.max(0.25, Math.min(4.0, ctx.entityCountMult ?? 1.0));
  const eSize = Math.max(0.25, Math.min(4.0, ctx.entitySizeMult ?? 1.0));
  const orbCount = Math.max(5, Math.min(42, Math.round(rnd(13, 18) * eCount)));
  const orbs: { mesh: THREE.Mesh; delay: number; latAmp: number; arcH: number; freq: number; sc: number }[] = [];
  for (let i = 0; i < orbCount; i++) {
    const m = new THREE.Mesh(geos.microOrbGeo, orbMat);
    m.visible = false;
    group.add(m);
    orbs.push({
      mesh: m,
      delay: 0.14 + (i / orbCount) * 0.48 + rnd(-0.02, 0.02),
      latAmp: rnd(-1.45, 1.45) * scaleBoost,
      arcH: rnd(0.45, 1.85) * scaleBoost,
      freq: rnd(1.5, 3.2),
      sc: rnd(0.32, 0.68) * scaleBoost * eSize,
    });
  }

  // 3 undulating siphon ribbons bridging target -> caster
  const ribbons: { mesh: THREE.Mesh; lat: number; hOff: number; roll: number }[] = [];
  for (let i = 0; i < 3; i++) {
    const rm = new THREE.Mesh(geos.windRibbonGeo, tendrilMat);
    group.add(rm);
    ribbons.push({
      mesh: rm,
      lat: (i - 1) * 0.45 * scaleBoost,
      hOff: 0.6 + i * 0.28,
      roll: (i - 1) * 0.75,
    });
  }

  // Swirling healing mist skirt wrapping around the CASTER as drained vitality returns!
  const casterHealMist = new THREE.Mesh(geos.raggedBandGeo, healMat);
  casterHealMist.position.set(from.x, ctx.groundAtFrom + 0.15, from.z);
  casterHealMist.visible = false;
  group.add(casterHealMist);

  const lightIndex = ctx.claimLight(colBright, 15);
  let emitAcc = 0;

  return {
    duration,
    lightIndex,
    update: (dt, age, p) => {
      const fade = p > 0.76 ? Math.max(0, 1 - (p - 0.76) / 0.24) : 1;
      ctx.syncStreamMat(tendrilMat, -age * 2.4, fade * 0.72);
      ctx.syncStreamMat(healMat, age * 1.5, fade * 0.7);

      const bridgeLen = Math.max(1.2, to.distanceTo(muzzle));
      for (const rb of ribbons) {
        rb.mesh.visible = p > 0.06 && fade > 0.05;
        TMP_A.lerpVectors(muzzle, to, 0.5);
        rb.mesh.position.set(TMP_A.x + perpX * rb.lat, Math.max(TMP_A.y, groundAtTo + rb.hOff), TMP_A.z + perpZ * rb.lat);
        rb.mesh.rotation.set(0, ctx.yaw + Math.PI * 0.5, rb.roll + Math.sin(age * 4 + rb.lat) * 0.2);
        rb.mesh.scale.set(bridgeLen * Math.sin(Math.min(1, p * 1.3) * Math.PI * 0.5), 0.55 * scaleBoost * Math.sin(p * Math.PI), 1);
      }

      // Orbs stream REVERSE: target -> caster!
      for (const o of orbs) {
        const op = (p - o.delay) / 0.44;
        if (op >= 0 && op <= 1) {
          const s = smooth01(op);
          const sway = Math.sin(op * Math.PI * o.freq) * o.latAmp * Math.sin(op * Math.PI);
          o.mesh.visible = true;
          o.mesh.position.set(
            THREE.MathUtils.lerp(to.x, from.x, s) + perpX * sway,
            THREE.MathUtils.lerp(groundAtTo + 0.65, from.y + 0.65, s) + Math.sin(op * Math.PI) * o.arcH,
            THREE.MathUtils.lerp(to.z, from.z, s) + perpZ * sway,
          );
          o.mesh.scale.setScalar(o.sc * (0.55 + 0.55 * Math.sin(op * Math.PI)));
        } else {
          o.mesh.visible = false;
        }
      }
      orbMat.opacity = fade * 0.94;

      const healP = Math.max(0, (p - 0.35) / 0.65);
      casterHealMist.visible = healP > 0.02 && fade > 0.04;
      if (casterHealMist.visible) {
        casterHealMist.position.set(from.x, ctx.groundAtFrom + 0.14, from.z);
        casterHealMist.rotation.y = age * 2.8 * ctx.castSpinSign;
        casterHealMist.scale.set((0.85 + healP * 0.85) * scaleBoost, (0.75 + Math.sin(healP * Math.PI) * 1.35) * scaleBoost, (0.85 + healP * 0.85) * scaleBoost);
      }

      emitAcc += dt;
      if (p > 0.16 && p < 0.82 && emitAcc >= 0.07) {
        emitAcc = 0;
        const emitPos = p > 0.48 ? from : to;
        const emitY = p > 0.48 ? ctx.groundAtFrom + 0.9 : groundAtTo + 0.7;
        particles.spawnBurst({
          x: emitPos.x + rnd(-0.9, 0.9),
          y: emitY,
          z: emitPos.z + rnd(-0.9, 0.9),
          kind: PARTICLE_KIND.ENERGY,
          count: 4,
          speedMin: 1.2,
          speedMax: 3.4,
          upBias: 3.2,
          spread: 1.0,
          radiusMin: 0.08,
          radiusMax: 0.16,
          lifeMin: 0.85,
          lifeMax: 1.7,
          palette: [0xffffff, colBright, colMid],
        });
      }

      if (lightIndex >= 0) {
        const pl = ctx.lights[lightIndex];
        pl.position.lerpVectors(to, from, Math.max(0, Math.min(1, (p - 0.25) / 0.65)));
        pl.position.y += 1.4;
        pl.intensity = Math.sin(p * Math.PI) * 3.4 * scaleBoost;
      }
    },
  };
}

/**
 * 3. UNIVERSAL STATUS / WEATHER / HEAL / BARRIER / BUFF / HEX RITUAL (all 270 Status moves!)
 *    Gives Sunny Day / Rain Dance / Sandstorm / Snowscape / Swords Dance / Protect / Heal Bell / Will-O-Wisp
 *    distinctive, immediately readable 3D visual ceremonies!
 */
export function buildStatusAuraRitualVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const sub = ctx.styleProfile.subStyle;
  switch (sub) {
    case 'web_silk_trap':
      return buildWebSilkTrapVfx(ctx);
    case 'spore_powder_cloud':
      return buildSporePowderCloudVfx(ctx);
    case 'spectral_wisp_curse':
      return buildSpectralWispCurseVfx(ctx);
    case 'acoustic_status_wave':
      return buildAcousticStatusWaveVfx(ctx);
    case 'gaze_intimidate_lock':
      return buildGazeIntimidateLockVfx(ctx);
    case 'charm_heart_aura':
      return buildCharmHeartAuraVfx(ctx);
    case 'gale_repel_gust':
      return buildGaleRepelGustVfx(ctx);
    case 'liquid_tar_toxic_splash':
      return buildLiquidTarToxicVfx(ctx);
    case 'electric_status_arc':
      return buildElectricStatusArcVfx(ctx);
    case 'ground_hazard_traps':
      return buildGroundHazardTrapsVfx(ctx);
    case 'psychic_sleep_hypnosis':
      return buildPsychicSleepHypnosisVfx(ctx);
    case 'seal_taunt_disrupt':
      return buildSealTauntDisruptVfx(ctx);
    case 'swap_trick_mimic':
      return buildSwapTrickMimicVfx(ctx);
    case 'phantom_clone_dash':
      return buildPhantomCloneDashVfx(ctx);
    case 'spatial_shrink_pulse':
      return buildSpatialShrinkPulseVfx(ctx);
    case 'decoy_substitute_pop':
      return buildDecoySubstitutePopVfx(ctx);
    case 'armor_shell_fortify':
      return buildArmorShellFortifyVfx(ctx);
    case 'wind_speed_surge':
      return buildWindSpeedSurgeVfx(ctx);
    case 'elemental_dance_ritual':
      return buildElementalDanceRitualVfx(ctx);
    case 'martial_power_surge':
      return buildMartialPowerSurgeVfx(ctx);
    case 'celestial_meditation':
      return buildCelestialMeditationVfx(ctx);
    case 'botanical_growth':
      return buildBotanicalGrowthVfx(ctx);
    case 'warp_teleport':
      return buildWarpTeleportVfx(ctx);
    case 'holo_transform':
      return buildHoloTransformVfx(ctx);
    case 'playful_celebrate':
      return buildPlayfulCelebrateVfx(ctx);
    case 'aqua_heal_ring':
      return buildAquaHealRingVfx(ctx);
    case 'celestial_heal_beam':
      return buildCelestialHealBeamVfx(ctx);
    case 'chime_heal_wave':
      return buildChimeHealWaveVfx(ctx);
    case 'sleep_rest_bubbles':
      return buildSleepRestBubblesVfx(ctx);
    case 'cellular_regen':
      return buildCellularRegenVfx(ctx);
  }

  const { group, particles, from, to, groundAtFrom, groundAtTo, dirX, dirZ, perpX, perpZ, yaw, scaleBoost, colBright, colMid, colDeep, skillId, styleProfile, geos } = ctx;
  const eCount = Math.max(0.25, Math.min(4.0, ctx.entityCountMult ?? 1.0));
  const eDensity = Math.max(0.25, Math.min(4.0, ctx.entityDensityMult ?? 1.0));
  const eSize = Math.max(0.25, Math.min(4.0, ctx.entitySizeMult ?? 1.0));
  const eSpread = 1 / Math.sqrt(eDensity);
  const idLow = skillId.toLowerCase();
  const isMistFog =
    idLow === 'mist' ||
    idLow === 'haze' ||
    idLow === 'misty_terrain' ||
    idLow === 'smokescreen' ||
    idLow === 'aromatic_mist' ||
    idLow === 'sand_attack';
  const duration = (sub === 'status_weather' ? 2.25 : isMistFog ? 2.65 : 1.75) * styleProfile.durationScale;
  const anchor = sub === 'status_hex' ? to : from;
  const anchorY = sub === 'status_hex' ? groundAtTo : groundAtFrom;

  const ribbonMat = ctx.makeElementalStreamMat({
    mode: sub === 'status_hex' ? 6 : 5,
    coreHex: colBright,
    midHex: colMid,
    deepHex: colDeep,
    wobble: 0.06,
    additive: sub !== 'status_hex',
    opacity: 0.84,
  });

  const lightIndex = ctx.claimLight(colMid, 16);
  let emitAcc = 0;

  if (sub === 'status_weather') {
    // Towering skyward atmospheric summoning beacon made of rising luminous small pixel orbs!
    const beaconMats = createPixelOrbPaletteMats(ctx.makeBasicMat, ctx.makeLambertMat, colBright, colMid, colDeep, colMid);
    const beaconCol = createPixelFlameColumn(group, geos.microOrbGeo, beaconMats, {
      puffCount: 16,
      includeSmokeTips: false,
      riseSpeed: 1.55,
    });
    beaconCol.root.position.set(anchor.x, anchorY + 0.1, anchor.z);
    const skyCrown = new THREE.Mesh(geos.raggedBandGeo, ribbonMat);
    skyCrown.position.set(anchor.x, anchorY + 4.8 * Math.min(1.6, scaleBoost), anchor.z);
    const motes: { mesh: THREE.Mesh; phase: number; rad: number; speed: number }[] = [];
    const moteMat = ctx.makeBasicMat(colBright, 0.92, true);
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(geos.microOrbGeo, moteMat);
      group.add(m);
      motes.push({ mesh: m, phase: rnd(0, Math.PI * 2), rad: rnd(0.9, 2.8) * scaleBoost, speed: rnd(2.2, 5.2) });
    }
    group.add(skyCrown);

    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        const fade = p > 0.74 ? Math.max(0, 1 - (p - 0.74) / 0.26) : 1;
        const env = Math.sin(p * Math.PI);
        ctx.syncStreamMat(ribbonMat, age * 1.8, fade * 0.84);
        beaconMats.setFade(fade);

        beaconCol.update(
          age,
          (1.6 + smooth01(Math.min(1, p * 1.4)) * 5.8) * Math.min(1.5, scaleBoost),
          (0.68 + env * 0.65) * scaleBoost,
          Math.min(1, env * 1.25) * fade,
          ctx.castSpinSign,
        );

        skyCrown.rotation.y = -age * 1.8 * ctx.castSpinSign;
        skyCrown.scale.set((1.4 + p * 3.8) * scaleBoost, (0.9 + env * 1.5) * scaleBoost, (1.4 + p * 3.8) * scaleBoost);

        for (const mt of motes) {
          const ang = mt.phase + age * mt.speed * ctx.castSpinSign;
          mt.mesh.position.set(anchor.x + Math.cos(ang) * mt.rad, anchorY + 0.4 + p * 6.5 * Math.min(1.5, scaleBoost), anchor.z + Math.sin(ang) * mt.rad);
          mt.mesh.scale.setScalar(0.42 * scaleBoost * fade);
        }
        moteMat.opacity = fade * 0.92;

        emitAcc += dt;
        if (p < 0.82 && emitAcc >= 0.06) {
          emitAcc = 0;
          particles.spawnBurst({
            x: anchor.x + rnd(-1.5, 1.5) * scaleBoost,
            y: anchorY + 0.8,
            z: anchor.z + rnd(-1.5, 1.5) * scaleBoost,
            kind: PARTICLE_KIND.ENERGY,
            count: 5,
            speedMin: 2.2,
            speedMax: 5.5,
            upBias: 6.2,
            spread: 1.2,
            radiusMin: 0.09,
            radiusMax: 0.18,
            lifeMin: 1.0,
            lifeMax: 2.0,
            palette: [colBright, colMid, colDeep],
          });
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(anchor.x, anchorY + 3.2, anchor.z);
          ctx.lights[lightIndex].intensity = env * 4.5 * scaleBoost;
        }
      },
    };
  }

  if (sub === 'status_barrier') {
    const clampedScale = Math.min(2.1, scaleBoost);

    // 1. VOLUMETRIC GROUND-HUGGING MIST / HAZE / FAIRY FOG / SMOKESCREEN / SAND DUST
    //    Drifting low-lying flattened fog banks + curling vapor wisps + soft steam particles (ZERO giant spheres!)
    if (isMistFog) {
      const isDarkSmoke = idLow === 'haze' || idLow === 'smokescreen';
      const isFairyFog = idLow === 'misty_terrain' || idLow === 'aromatic_mist';
      const isSandDust = idLow === 'sand_attack';
      const fogPrimaryHex = isSandDust ? 0xfef3c7 : isDarkSmoke ? 0x2b2d42 : isFairyFog ? 0xfbcfe8 : 0xf0f9ff;
      const fogSecondaryHex = isSandDust ? 0xe9c46a : isDarkSmoke ? 0x4a4e69 : isFairyFog ? 0xe879f9 : 0xbae6fd;
      const fogDeepHex = isSandDust ? 0xa47148 : isDarkSmoke ? 0x111827 : isFairyFog ? 0xc084fc : 0x7dd3fc;

      const fogMatA = ctx.makeLambertMat(fogPrimaryHex, fogSecondaryHex, isDarkSmoke ? 0.14 : 0.28, isDarkSmoke ? 0.52 : 0.42);
      fogMatA.depthWrite = false;
      const fogMatB = ctx.makeLambertMat(fogSecondaryHex, fogPrimaryHex, isDarkSmoke ? 0.12 : 0.22, isDarkSmoke ? 0.46 : 0.34);
      fogMatB.depthWrite = false;
      const wispMat = ctx.makeElementalStreamMat({
        mode: 3,
        coreHex: fogPrimaryHex,
        midHex: fogSecondaryHex,
        deepHex: fogDeepHex,
        wobble: 0.08,
        additive: false,
        opacity: isDarkSmoke ? 0.48 : 0.38,
      });

      const puffCount = Math.max(6, Math.min(28, Math.round(14 * eCount)));
      const puffs: {
        mesh: THREE.Mesh;
        ang: number;
        baseR: number;
        maxR: number;
        yOff: number;
        w: number;
        h: number;
        d: number;
        driftSpd: number;
        phase: number;
      }[] = [];
      for (let i = 0; i < puffCount; i++) {
        const m = new THREE.Mesh(geos.billowGeo, i % 2 === 0 ? fogMatA : fogMatB);
        group.add(m);
        const ang = (i / puffCount) * Math.PI * 2 + rnd(-0.28, 0.28);
        const tier = i < Math.ceil(puffCount * 0.35) ? 0 : 1;
        const baseR = (tier === 0 ? rnd(0.45, 1.45) : rnd(1.4, 2.7)) * clampedScale * eSpread;
        const maxR = (tier === 0 ? rnd(1.8, 3.2) : rnd(3.2, 5.4)) * clampedScale * eSpread;
        puffs.push({
          mesh: m,
          ang,
          baseR,
          maxR,
          yOff: rnd(0.18, tier === 0 ? 0.85 : 0.62) * clampedScale,
          w: rnd(1.65, 2.85) * clampedScale * eSize,
          h: rnd(0.36, 0.64) * clampedScale * eSize,
          d: rnd(1.45, 2.55) * clampedScale * eSize,
          driftSpd: rnd(0.28, 0.68) * (i % 2 === 0 ? 1 : -1) * ctx.castSpinSign,
          phase: rnd(0, Math.PI * 2),
        });
      }

      const wisps: { mesh: THREE.Mesh; hOff: number; rScale: number; spd: number }[] = [];
      for (let i = 0; i < 3; i++) {
        const wm = new THREE.Mesh(geos.raggedBandGeo, wispMat);
        group.add(wm);
        wisps.push({
          mesh: wm,
          hOff: (0.14 + i * 0.26) * clampedScale,
          rScale: (1.55 + i * 0.95) * clampedScale * eSpread * Math.sqrt(eSize),
          spd: (i % 2 === 0 ? 0.55 : -0.45) * (1 + i * 0.22),
        });
      }

      return {
        duration,
        lightIndex,
        update: (dt, age, p) => {
          const intro = smooth01(Math.min(1, p / 0.2));
          const fade = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
          const env = intro * fade;
          const spreadT = easeOutCubic(Math.min(1, p / 0.68));
          fogMatA.opacity = env * (isDarkSmoke ? 0.52 : 0.42);
          fogMatB.opacity = env * (isDarkSmoke ? 0.44 : 0.34);
          ctx.syncStreamMat(wispMat, age * 0.75, env * (isDarkSmoke ? 0.46 : 0.36));

          for (const pf of puffs) {
            const curA = pf.ang + age * pf.driftSpd;
            const r = THREE.MathUtils.lerp(pf.baseR, pf.maxR, spreadT);
            const px = anchor.x + Math.cos(curA) * r;
            const pz = anchor.z + Math.sin(curA) * r;
            const py = ctx.sampleGroundY(px, pz) + pf.yOff + Math.sin(age * 2.1 + pf.phase) * 0.14;
            const breathe = 0.88 + 0.16 * Math.sin(age * 2.4 + pf.phase);
            pf.mesh.position.set(px, py, pz);
            pf.mesh.rotation.set(0, curA * 0.6, 0);
            pf.mesh.scale.set(
              pf.w * (0.45 + 0.65 * spreadT) * breathe * (0.75 + 0.25 * fade),
              pf.h * (0.55 + 0.5 * intro) * (0.65 + 0.35 * fade),
              pf.d * (0.45 + 0.65 * spreadT) * breathe * (0.75 + 0.25 * fade),
            );
          }

          for (const ws of wisps) {
            ws.mesh.position.set(anchor.x, anchorY + ws.hOff, anchor.z);
            ws.mesh.rotation.y = age * ws.spd;
            const rr = ws.rScale * (0.45 + 0.75 * spreadT);
            ws.mesh.scale.set(rr, 0.34 * clampedScale * eSize * env, rr);
          }

          emitAcc += dt;
          if (p < 0.86 && emitAcc >= 0.07) {
            emitAcc = 0;
            const pa = rnd(0, Math.PI * 2);
            const pr = rnd(0.4, 3.8 * clampedScale * eSpread);
            const sx = anchor.x + Math.cos(pa) * pr;
            const sz = anchor.z + Math.sin(pa) * pr;
            particles.spawnBurst({
              x: sx,
              y: ctx.sampleGroundY(sx, sz) + rnd(0.25, 0.75),
              z: sz,
              kind: PARTICLE_KIND.STEAM,
              count: 4,
              speedMin: 0.45,
              speedMax: 1.65,
              upBias: 0.9,
              spread: 1.8,
              radiusMin: 0.18 * Math.min(1.8, eSize),
              radiusMax: 0.36 * Math.min(1.8, eSize),
              lifeMin: 1.0,
              lifeMax: 2.0,
              palette: [fogPrimaryHex, fogSecondaryHex, fogDeepHex],
            });
          }

          if (lightIndex >= 0) {
            ctx.lights[lightIndex].position.set(anchor.x, anchorY + 1.4, anchor.z);
            ctx.lights[lightIndex].intensity = env * (isDarkSmoke ? 1.4 : 2.4) * clampedScale;
          }
        },
      };
    }

    // 2. AURORA VEIL (`aurora_veil` 极光幕) — Real undulating vertical Northern Lights curtains with emerald->cyan->violet geomagnetic rays!
    if (idLow === 'aurora_veil') {
      const curtainCount = Math.max(3, Math.min(12, Math.round(6 * eCount)));
      const curtainMats = Array.from({ length: 3 }, (_, mi) =>
        ctx.makeCrystalBarrierMat
          ? ctx.makeCrystalBarrierMat({
              variant: 4,
              coreHex: 0xf4fffc,
              midHex: mi === 0 ? 0x51cf66 : mi === 1 ? 0x22d3ee : 0xc084fc,
              deepHex: mi === 0 ? 0x0ca678 : mi === 1 ? 0x1c7ed6 : 0x7048e8,
              additive: true,
              opacity: 0.78,
            })
          : ctx.makeElementalStreamMat({
              mode: 5,
              coreHex: 0xe0fff4,
              midHex: 0x22d3ee,
              deepHex: 0xc084fc,
              wobble: 0.11,
              additive: true,
              opacity: 0.72,
            }),
      );
      const anchorMat = ctx.makeGlossyMat
        ? ctx.makeGlossyMat(0xa5f3fc, 0x22d3ee, 0.45, 118, 0xffffff, 0.94)
        : ctx.makeLambertMat(0xa5f3fc, 0x22d3ee, 0.45, 0.94);

      const curtains: {
        mesh: THREE.Mesh;
        crystal: THREE.Mesh;
        arcAng: number;
        rad: number;
        h: number;
        w: number;
        phase: number;
        delay: number;
      }[] = [];
      for (let i = 0; i < curtainCount; i++) {
        const m = new THREE.Mesh(geos.windRibbonGeo, curtainMats[i % curtainMats.length]);
        const crystal = new THREE.Mesh(geos.spikeGeo, anchorMat);
        group.add(m, crystal);
        const u = curtainCount > 1 ? i / (curtainCount - 1) - 0.5 : 0;
        curtains.push({
          mesh: m,
          crystal,
          arcAng: yaw + u * 2.35,
          rad: (2.05 + (i % 2) * 0.45) * clampedScale * eSpread,
          h: rnd(2.8, 4.1) * clampedScale * eSize,
          w: rnd(1.45, 2.05) * clampedScale * eSize,
          phase: i * 1.15,
          delay: Math.abs(u) * 0.16,
        });
      }

      return {
        duration: duration * 1.15,
        lightIndex,
        update: (dt, age, p) => {
          const fade = p > 0.76 ? Math.max(0, 1 - (p - 0.76) / 0.24) : 1;
          const buildP = smooth01(Math.min(1, p / 0.24));
          for (let mi = 0; mi < curtainMats.length; mi++) {
            if (ctx.syncCrystalBarrierMat) {
              ctx.syncCrystalBarrierMat(curtainMats[mi], age * (1.2 + mi * 0.22), fade * 0.82, buildP);
            } else {
              ctx.syncStreamMat(curtainMats[mi], age * (1.25 + mi * 0.25), fade * 0.72);
            }
          }
          anchorMat.opacity = fade * 0.94;

          for (const c of curtains) {
            const lp = Math.max(0, Math.min(1, (p - c.delay) / 0.22));
            const rise = smooth01(lp);
            const sway = Math.sin(age * 2.4 + c.phase) * 0.16;
            const px = anchor.x + Math.sin(c.arcAng + sway * 0.35) * c.rad;
            const pz = anchor.z + Math.cos(c.arcAng + sway * 0.35) * c.rad;
            const gy = ctx.sampleGroundY(px, pz);
            c.crystal.visible = rise > 0.04 && fade > 0.04;
            c.crystal.position.set(px, gy - 0.04, pz);
            c.crystal.rotation.set(0, c.arcAng, 0);
            c.crystal.scale.set(0.22 * clampedScale * eSize, 0.62 * clampedScale * eSize * rise, 0.22 * clampedScale * eSize);

            c.mesh.visible = rise > 0.03 && fade > 0.03;
            c.mesh.position.set(px, gy + 0.38 + c.h * 0.48 * rise, pz);
            c.mesh.rotation.set(0.06 * Math.sin(age * 2.1 + c.phase), c.arcAng, sway * 0.28);
            c.mesh.scale.set(c.w * (0.78 + 0.22 * rise), c.h * rise, 1);
          }

          emitAcc += dt;
          if (p < 0.82 && emitAcc >= 0.075) {
            emitAcc = 0;
            particles.spawnBurst({
              x: anchor.x + rnd(-2.2, 2.2) * clampedScale * eSpread,
              y: anchorY + rnd(0.8, 3.0) * clampedScale,
              z: anchor.z + rnd(-2.2, 2.2) * clampedScale * eSpread,
              kind: PARTICLE_KIND.ICE,
              count: 4,
              speedMin: 0.6,
              speedMax: 2.0,
              upBias: 1.8,
              spread: 1.5,
              radiusMin: 0.06,
              radiusMax: 0.12,
              lifeMin: 0.9,
              lifeMax: 1.8,
              palette: [0x51cf66, 0x22d3ee, 0xc084fc, 0xffffff],
            });
          }

          if (lightIndex >= 0) {
            ctx.lights[lightIndex].position.set(anchor.x, anchorY + 2.4, anchor.z);
            ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.4 * clampedScale;
          }
        },
      };
    }

    // 2B. COTTON GUARD (`cotton_guard` 棉花防守) — Ring of soft fluffy floating cotton puffs orbiting the caster!
    if (idLow === 'cotton_guard') {
      const cottonMatA = ctx.makeLambertMat(0xffffff, 0xe2e8f0, 0.25, 0.92);
      const cottonMatB = ctx.makeLambertMat(0xf1f5f9, 0xdbeafe, 0.2, 0.88);
      const tuftCount = Math.max(5, Math.min(20, Math.round(9 * eCount)));
      const tufts: { mesh: THREE.Mesh; ang: number; hOff: number; sc: number; phase: number }[] = [];
      for (let i = 0; i < tuftCount; i++) {
        const m = new THREE.Mesh(geos.billowGeo, i % 2 === 0 ? cottonMatA : cottonMatB);
        group.add(m);
        tufts.push({
          mesh: m,
          ang: (i / tuftCount) * Math.PI * 2,
          hOff: (0.45 + (i % 3) * 0.42) * clampedScale,
          sc: rnd(0.46, 0.72) * clampedScale * eSize,
          phase: rnd(0, Math.PI * 2),
        });
      }
      return {
        duration,
        lightIndex,
        update: (_dt, age, p) => {
          const rise = smooth01(Math.min(1, p / 0.22));
          const fade = p > 0.74 ? Math.max(0, 1 - (p - 0.74) / 0.26) : 1;
          cottonMatA.opacity = fade * 0.92;
          cottonMatB.opacity = fade * 0.88;
          const ringR = (0.75 + rise * 0.75) * clampedScale * eSpread;
          for (const tf of tufts) {
            const curA = tf.ang + age * 1.15 * ctx.castSpinSign;
            const px = anchor.x + Math.cos(curA) * ringR;
            const pz = anchor.z + Math.sin(curA) * ringR;
            const py = ctx.sampleGroundY(px, pz) + tf.hOff + Math.sin(age * 3.8 + tf.phase) * 0.16;
            const puff = tf.sc * rise * (0.85 + 0.15 * Math.sin(age * 4.5 + tf.phase));
            tf.mesh.position.set(px, py, pz);
            tf.mesh.rotation.set(0, curA, 0);
            tf.mesh.scale.set(puff * 1.25, puff * 0.72, puff * 1.15);
          }
          if (lightIndex >= 0) {
            ctx.lights[lightIndex].position.set(anchor.x, anchorY + 1.4, anchor.z);
            ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 2.4 * clampedScale;
          }
        },
      };
    }

    // 3. ARCHITECTURAL OPTICAL WALL BARRIERS (`reflect`/`reflect_screen`, `light_screen`, `wide_guard`, `quick_guard`, `safeguard`, `mat_block`)
    //    Precision-beveled optical glass panes (`crystalPaneGeo`) + grounded 3D metallic/crystal projector pylons +
    //    vertical mullions + laser bottom-up scanline materialization + real kinetic deflection impulse!
    const isReflect = idLow === 'reflect' || idLow === 'reflect_screen';
    const isLightScreen = idLow === 'light_screen';
    const isTacticalWall = idLow === 'wide_guard' || idLow === 'quick_guard' || idLow === 'mat_block';
    const isWallScreen =
      isReflect || isLightScreen || isTacticalWall || idLow === 'safeguard' || idLow === 'crafty_shield';
    if (isWallScreen) {
      const paneGeo = geos.crystalPaneGeo ?? geos.rockSlabGeo;
      const barrierVariant: 0 | 1 | 2 = isReflect ? 0 : isLightScreen ? 1 : 2;
      const frameHex = isLightScreen ? 0xffd43b : isReflect ? 0xdbeafe : isTacticalWall ? 0x94a3b8 : colBright;
      const frameEmissive = isLightScreen ? 0xf59f00 : isReflect ? 0x60a5fa : colMid;
      const pylonMat = ctx.makeGlossyMat
        ? ctx.makeGlossyMat(frameHex, frameEmissive, 0.34, 128, 0xffffff, 0.98)
        : ctx.makeLambertMat(frameHex, frameEmissive, 0.38, 0.98);
      const railMat = ctx.makeBasicMat(colBright, 0.94, true);

      const paneCount = Math.max(3, Math.min(11, Math.round((isTacticalWall ? 6 : 5) * eCount)));
      const panes: {
        mesh: THREE.Mesh;
        mat: THREE.Material;
        pylonBase: THREE.Mesh;
        pylonEmitter: THREE.Mesh;
        mullionL: THREE.Mesh;
        rimTop: THREE.Mesh;
        rimBot: THREE.Mesh;
        u: number;
        delay: number;
        sparkFired: boolean;
      }[] = [];

      for (let i = 0; i < paneCount; i++) {
        const u = paneCount > 1 ? i / (paneCount - 1) - 0.5 : 0;
        const pMat = ctx.makeCrystalBarrierMat
          ? ctx.makeCrystalBarrierMat({
              variant: barrierVariant,
              coreHex: colBright,
              midHex: colMid,
              deepHex: colDeep,
              additive: false,
              opacity: 0.94,
            })
          : ctx.makeElementalStreamMat({
              mode: 4,
              coreHex: 0xffffff,
              midHex: colBright,
              deepHex: colMid,
              wobble: 0.015,
              additive: true,
              opacity: 0.65,
            });
        const pm = new THREE.Mesh(paneGeo, pMat);
        // Grounded 3D crystalline/metallic anchor emitter pedestal planted firmly into the terrain
        const pylonBase = new THREE.Mesh(geos.taperedCylGeo, pylonMat);
        const pylonEmitter = new THREE.Mesh(geos.spikeGeo, pylonMat);
        const mullionL = new THREE.Mesh(geos.unitCylGeo, pylonMat);
        const rimTop = new THREE.Mesh(geos.unitCylGeo, railMat);
        const rimBot = new THREE.Mesh(geos.unitCylGeo, railMat);
        group.add(pm, pylonBase, pylonEmitter, mullionL, rimTop, rimBot);
        panes.push({
          mesh: pm,
          mat: pMat,
          pylonBase,
          pylonEmitter,
          mullionL,
          rimTop,
          rimBot,
          u,
          delay: Math.abs(u) * 0.16,
          sparkFired: false,
        });
      }

      // Signature move accents:
      // - `reflect_screen` / `reflect`: twin floating mirror prism wings flanking the wall
      // - `light_screen`: radiant golden cathedral light shafts pouring down from overhead prism emitters
      const accentMeshes: { mesh: THREE.Mesh; u: number; isShaft: boolean }[] = [];
      if (isReflect) {
        for (const side of [-1, 1]) {
          const wing = new THREE.Mesh(geos.spikeGeo, pylonMat);
          group.add(wing);
          accentMeshes.push({ mesh: wing, u: side * 0.62, isShaft: false });
        }
      } else if (isLightScreen) {
        const shaftMat = ctx.makeElementalStreamMat({
          mode: 3,
          coreHex: 0xfffdf0,
          midHex: 0xffd43b,
          deepHex: 0xf783ac,
          wobble: 0.03,
          additive: true,
          opacity: 0.44,
        });
        for (let si = 0; si < 3; si++) {
          const sh = new THREE.Mesh(geos.beamTubeGeo, shaftMat);
          group.add(sh);
          accentMeshes.push({ mesh: sh, u: (si - 1) * 0.34, isShaft: true });
        }
      }

      let deflectFired = false;
      return {
        duration,
        lightIndex,
        update: (dt, age, p) => {
          const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
          pylonMat.opacity = fade * 0.98;
          railMat.opacity = fade * 0.92;

          const fwdDist = (isTacticalWall ? 2.1 : 1.95) * clampedScale * eSpread;
          const arcWidth = (isTacticalWall ? 4.4 : 3.9) * clampedScale * eSpread;
          const wallCenterX = anchor.x + dirX * fwdDist;
          const wallCenterZ = anchor.z + dirZ * fwdDist;
          const wallCenterY = ctx.sampleGroundY(wallCenterX, wallCenterZ);

          // Real physical kinetic deflection wave on deployment: bounces nearby floating particles forward off the glass!
          if (!deflectFired && p >= 0.12) {
            deflectFired = true;
            particles.applyImpulse({
              x: wallCenterX,
              y: wallCenterY + 1.0,
              z: wallCenterZ,
              radius: Math.max(3.4, arcWidth * 0.85),
              strength: isReflect ? 16 : isTacticalWall ? 18 : 12,
              lift: 2.2,
              dirX,
              dirZ,
              mode: 'directional_push',
            });
            if (isTacticalWall) {
              ctx.addShake(0.32);
            }
          }

          for (const pn of panes) {
            const lp = Math.max(0, Math.min(1, (p - pn.delay) / 0.22));
            const deploy = smooth01(lp);
            const curveBack = pn.u * pn.u * 1.45 * clampedScale * eSpread;
            const px = anchor.x + dirX * (fwdDist - curveBack) + perpX * (pn.u * arcWidth);
            const pz = anchor.z + dirZ * (fwdDist - curveBack) + perpZ * (pn.u * arcWidth);
            const py = ctx.sampleGroundY(px, pz);
            const paneW = (0.94 + 0.18 / Math.max(0.5, eCount)) * clampedScale * eSize;
            const paneH = (isLightScreen ? 2.55 : isReflect ? 2.38 : 2.25) * clampedScale * eSize;
            const paneYaw = yaw - pn.u * (isTacticalWall ? 0.72 : 0.88);
            const thick = (isTacticalWall ? 1.45 : 1.15) * clampedScale * eSize;

            // Sync laser bottom-to-top scanline deployment (`uBuildT = deploy`) + kinetic ripple phase
            if (ctx.syncCrystalBarrierMat) {
              ctx.syncCrystalBarrierMat(pn.mat, age * 1.25, fade * 0.96, deploy, age * 1.45 - pn.delay * 3.0);
            } else {
              ctx.syncStreamMat(pn.mat, age * 1.4, fade * 0.72);
            }

            // Spray crisp laser-ignition prism sparks / slam dust as each pane locks into place
            if (!pn.sparkFired && lp >= 0.25) {
              pn.sparkFired = true;
              particles.spawnBurst({
                x: px,
                y: py + 0.25,
                z: pz,
                kind: isTacticalWall ? PARTICLE_KIND.STEAM : PARTICLE_KIND.ENERGY,
                count: isTacticalWall ? 4 : 5,
                speedMin: 1.5,
                speedMax: 4.5,
                upBias: isTacticalWall ? 0.8 : 3.2,
                spread: 0.75,
                radiusMin: 0.06,
                radiusMax: 0.13,
                lifeMin: 0.45,
                lifeMax: 0.95,
                palette: isTacticalWall ? [0xc2b29b, 0x99e9f2] : [0xffffff, colBright, colMid],
              });
            }

            const vis = deploy > 0.02 && fade > 0.02;
            pn.mesh.visible = vis;
            pn.mesh.position.set(px, py + 0.18 + paneH * 0.5, pz);
            pn.mesh.rotation.set(0, paneYaw, 0);
            pn.mesh.scale.set(paneW, paneH, thick);

            // Grounded 3D metallic/crystal projector pedestal firmly embedded into terrain
            const basePop = Math.min(1, deploy * 2.2);
            pn.pylonBase.visible = vis;
            pn.pylonBase.position.set(px, py + 0.12 * clampedScale * eSize * basePop, pz);
            pn.pylonBase.rotation.set(0, paneYaw, 0);
            pn.pylonBase.scale.set(paneW * 0.34, 0.28 * clampedScale * eSize * basePop, 0.22 * clampedScale * eSize);

            pn.pylonEmitter.visible = vis;
            pn.pylonEmitter.position.set(px, py + 0.18 * clampedScale * eSize, pz);
            pn.pylonEmitter.rotation.set(0, paneYaw + Math.PI * 0.25, 0);
            pn.pylonEmitter.scale.set(0.14 * clampedScale * eSize, 0.42 * clampedScale * eSize * basePop, 0.14 * clampedScale * eSize);

            // Crisp architectural vertical side mullion & top/bottom illuminated energy rails
            const rightX = Math.cos(paneYaw);
            const rightZ = -Math.sin(paneYaw);
            pn.mullionL.visible = vis;
            pn.mullionL.position.set(
              px - rightX * paneW * 0.49,
              py + 0.18 + paneH * 0.5 * deploy,
              pz - rightZ * paneW * 0.49,
            );
            pn.mullionL.rotation.set(0, paneYaw, 0);
            pn.mullionL.scale.set(0.042 * clampedScale * eSize, Math.max(0.05, paneH * deploy), 0.048 * clampedScale * eSize);

            pn.rimTop.visible = vis;
            pn.rimTop.position.set(px, py + 0.18 + paneH * deploy, pz);
            pn.rimTop.rotation.set(0, paneYaw, Math.PI * 0.5);
            pn.rimTop.scale.set(0.042 * clampedScale * eSize, paneW * 1.02, 0.042 * clampedScale * eSize);

            pn.rimBot.visible = vis;
            pn.rimBot.position.set(px, py + 0.20, pz);
            pn.rimBot.rotation.set(0, paneYaw, Math.PI * 0.5);
            pn.rimBot.scale.set(0.036 * clampedScale * eSize, paneW * 1.02, 0.036 * clampedScale * eSize);
          }

          for (const ac of accentMeshes) {
            const riseA = smooth01(Math.min(1, p / 0.28));
            const curveBack = ac.u * ac.u * 1.35 * clampedScale * eSpread;
            const ax = anchor.x + dirX * (fwdDist - curveBack) + perpX * (ac.u * arcWidth);
            const az = anchor.z + dirZ * (fwdDist - curveBack) + perpZ * (ac.u * arcWidth);
            const ay = ctx.sampleGroundY(ax, az);
            ac.mesh.visible = riseA > 0.04 && fade > 0.04;
            if (ac.isShaft) {
              ctx.syncStreamMat(ac.mesh.material as THREE.Material, age * 1.4, fade * riseA * 0.44);
              ac.mesh.position.set(ax, ay + 2.4 * clampedScale * eSize, az);
              ac.mesh.rotation.set(0, yaw, 0);
              ac.mesh.scale.set(0.45 * clampedScale * eSize, 4.4 * clampedScale * eSize * riseA, 0.45 * clampedScale * eSize);
            } else {
              // Flanking crystalline mirror prism wings hovering cleanly beside Reflect
              ac.mesh.position.set(ax, ay + 1.35 * clampedScale * eSize + Math.sin(age * 4.0 + ac.u * 5) * 0.14, az);
              ac.mesh.rotation.set(0, yaw + age * 1.8 * Math.sign(ac.u), ac.u * 0.45);
              ac.mesh.scale.set(0.24 * clampedScale * eSize * riseA, 1.05 * clampedScale * eSize * riseA, 0.14 * clampedScale * eSize * riseA);
            }
          }

          // Continuous subtle prism glints / sunlit motes drifting in front of the optical wall
          emitAcc += dt;
          if (p > 0.15 && p < 0.85 && emitAcc >= 0.1) {
            emitAcc = 0;
            const ru = rnd(-0.48, 0.48);
            const cb = ru * ru * 1.4 * clampedScale * eSpread;
            const sx = anchor.x + dirX * (fwdDist - cb + 0.18) + perpX * (ru * arcWidth);
            const sz = anchor.z + dirZ * (fwdDist - cb + 0.18) + perpZ * (ru * arcWidth);
            particles.spawnBurst({
              x: sx,
              y: ctx.sampleGroundY(sx, sz) + rnd(0.4, 2.2) * clampedScale,
              z: sz,
              kind: PARTICLE_KIND.ENERGY,
              count: 2,
              speedMin: 0.4,
              speedMax: 1.4,
              upBias: isLightScreen ? 1.8 : 0.9,
              spread: 0.6,
              radiusMin: 0.045,
              radiusMax: 0.09,
              lifeMin: 0.55,
              lifeMax: 1.15,
              palette: [0xffffff, colBright, colMid],
            });
          }

          if (lightIndex >= 0) {
            ctx.lights[lightIndex].position.set(wallCenterX, wallCenterY + 1.6, wallCenterZ);
            ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * (isLightScreen ? 3.8 : 3.4) * clampedScale;
          }
        },
      };
    }

    // 4. PERSONAL INTERLOCKING HEXAGONAL HARD-LIGHT SHIELDS (`protect`, `detect`, `spiky_shield`, `kings_shield`, `baneful_bunker`, `burning_bulwark`, `iron_defense`)
    //    Precision-beveled 6-sided hexagonal shield tiles (`hexShieldGeo`) + grounded emitter ring + signature 3D armor details (ZERO spheres or lumpy rocks!)
    const isSpiky = idLow === 'spiky_shield' || idLow === 'baneful_bunker';
    const isBulwark = idLow === 'burning_bulwark';
    const isKings = idLow === 'kings_shield';
    const isArmored = isSpiky || isBulwark || isKings || idLow === 'iron_defense' || idLow === 'shelter';
    const hexGeo = geos.hexShieldGeo ?? geos.crystalPaneGeo ?? geos.rockSlabGeo;

    const plateMat = ctx.makeCrystalBarrierMat
      ? ctx.makeCrystalBarrierMat({
          variant: isArmored ? 3 : 2,
          coreHex: colBright,
          midHex: colMid,
          deepHex: colDeep,
          additive: false,
          opacity: isArmored ? 0.96 : 0.92,
        })
      : ctx.makeElementalStreamMat({
          mode: 4,
          coreHex: 0xffffff,
          midHex: colBright,
          deepHex: colMid,
          wobble: 0.02,
          additive: true,
          opacity: 0.62,
        });
    const trimMat = ctx.makeGlossyMat
      ? ctx.makeGlossyMat(
          isKings ? 0xffd43b : isSpiky ? 0xa9e34b : colBright,
          isKings ? 0xf59f00 : colMid,
          0.42,
          122,
          0xffffff,
          0.96,
        )
      : ctx.makeLambertMat(colBright, colMid, 0.55, 0.94);

    const panelCount = Math.max(4, Math.min(12, Math.round(6 * eCount)));
    const panels: {
      plate: THREE.Mesh;
      upperHex: THREE.Mesh;
      baseNode: THREE.Mesh;
      accent?: THREE.Mesh;
      accentCross?: THREE.Mesh;
      ang: number;
    }[] = [];
    for (let i = 0; i < panelCount; i++) {
      const ang = (i / panelCount) * Math.PI * 2;
      const plate = new THREE.Mesh(hexGeo, plateMat);
      // Staggered interlocking upper hexagonal shield tile for real honeycomb fortress depth!
      const upperHex = new THREE.Mesh(hexGeo, plateMat);
      const baseNode = new THREE.Mesh(geos.taperedCylGeo, trimMat);
      group.add(plate, upperHex, baseNode);
      let accent: THREE.Mesh | undefined;
      let accentCross: THREE.Mesh | undefined;
      if (isSpiky) {
        accent = new THREE.Mesh(geos.spikeGeo, trimMat);
        group.add(accent);
      } else if (isKings) {
        accent = new THREE.Mesh(geos.unitCylGeo, trimMat);
        accentCross = new THREE.Mesh(geos.unitCylGeo, trimMat);
        group.add(accent, accentCross);
      }
      panels.push({ plate, upperHex, baseNode, accent, accentCross, ang });
    }
    const baseSigil = new THREE.Mesh(geos.raggedBandGeo, ribbonMat);
    baseSigil.position.set(anchor.x, anchorY + 0.14, anchor.z);
    group.add(baseSigil);

    let shieldRepelFired = false;
    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        const deploy = smooth01(Math.min(1, p / 0.22));
        const fade = p > 0.76 ? Math.max(0, 1 - (p - 0.76) / 0.24) : 1;
        if (ctx.syncCrystalBarrierMat) {
          ctx.syncCrystalBarrierMat(plateMat, age * 1.4, fade * (isArmored ? 0.96 : 0.92), deploy, age * 1.6);
        } else {
          ctx.syncStreamMat(plateMat, age * 1.5, fade * 0.56);
        }
        ctx.syncStreamMat(ribbonMat, age * 1.9, fade * 0.72);
        trimMat.opacity = fade * 0.96;

        const ringR = (0.88 + deploy * 0.88) * clampedScale * eSpread;
        const hexScale = (0.98 + 0.22 * (6 / panelCount)) * clampedScale * eSize;

        if (!shieldRepelFired && p >= 0.08) {
          shieldRepelFired = true;
          particles.applyImpulse({
            x: anchor.x,
            y: anchorY + 0.9,
            z: anchor.z,
            radius: Math.max(3.2, ringR * 2.1),
            strength: 15,
            lift: 2.2,
            mode: 'radial_blast',
          });
        }

        baseSigil.rotation.y = age * 1.4 * ctx.castSpinSign;
        baseSigil.scale.set(ringR * 1.15, 0.28 * clampedScale * fade, ringR * 1.15);

        const spinRate = isKings || isBulwark ? 0.28 : 0.48;
        for (let i = 0; i < panels.length; i++) {
          const pn = panels[i];
          const curA = pn.ang + age * spinRate * ctx.castSpinSign;
          const px = anchor.x + Math.cos(curA) * ringR;
          const pz = anchor.z + Math.sin(curA) * ringR;
          const py = ctx.sampleGroundY(px, pz);
          const faceOutYaw = Math.atan2(Math.cos(curA), Math.sin(curA));

          pn.plate.position.set(px, py + 0.76 * clampedScale * eSize * deploy, pz);
          pn.plate.rotation.set(0, faceOutYaw, 0);
          pn.plate.scale.set(hexScale, hexScale * 1.12, 1.15 * clampedScale * eSize);

          // Upper interlocking staggered hex tile tilted subtly inward like an architectural geodesic shield!
          const upA = curA + Math.PI / panelCount;
          const upR = ringR * 0.92;
          const ux = anchor.x + Math.cos(upA) * upR;
          const uz = anchor.z + Math.sin(upA) * upR;
          const upY = ctx.sampleGroundY(ux, uz);
          const upYaw = Math.atan2(Math.cos(upA), Math.sin(upA));
          pn.upperHex.position.set(ux, upY + 1.52 * clampedScale * eSize * deploy, uz);
          pn.upperHex.rotation.set(-0.22, upYaw, 0);
          pn.upperHex.scale.set(hexScale * 0.82, hexScale * 0.82, 1.05 * clampedScale * eSize);

          pn.baseNode.position.set(px, py + 0.1 * clampedScale * eSize, pz);
          pn.baseNode.rotation.set(0, faceOutYaw, 0);
          pn.baseNode.scale.set(0.2 * clampedScale * eSize, 0.22 * clampedScale * eSize * deploy, 0.2 * clampedScale * eSize);

          if (pn.accent) {
            if (isSpiky) {
              pn.accent.position.set(px + Math.cos(curA) * 0.18, py + 0.82 * clampedScale * eSize, pz + Math.sin(curA) * 0.18);
              pn.accent.rotation.set(0, faceOutYaw, 0);
              pn.accent.rotateX(Math.PI * 0.5);
              pn.accent.scale.set(0.18 * clampedScale * eSize, 0.88 * clampedScale * eSize * deploy, 0.18 * clampedScale * eSize);
            } else if (isKings && pn.accentCross) {
              // Gleaming royal gold heraldic cross mounted cleanly on the shield face!
              const fx = px + Math.cos(curA) * 0.09;
              const fz = pz + Math.sin(curA) * 0.09;
              const fy = py + 0.78 * clampedScale * eSize * deploy;
              pn.accent.position.set(fx, fy, fz);
              pn.accent.rotation.set(0, faceOutYaw, 0);
              pn.accent.scale.set(0.055 * clampedScale * eSize, hexScale * 0.88, 0.045 * clampedScale * eSize);
              pn.accentCross.position.set(fx, fy + 0.12 * clampedScale * eSize, fz);
              pn.accentCross.rotation.set(0, faceOutYaw, Math.PI * 0.5);
              pn.accentCross.scale.set(0.055 * clampedScale * eSize, hexScale * 0.68, 0.045 * clampedScale * eSize);
            }
          }
        }

        // Burning Bulwark: real upward-licking volumetric flames & rising smoke crowning the fortress wall!
        emitAcc += dt;
        if (isBulwark && p < 0.84 && emitAcc >= 0.07) {
          emitAcc = 0;
          const fa = rnd(0, Math.PI * 2);
          const fx = anchor.x + Math.cos(fa) * ringR;
          const fz = anchor.z + Math.sin(fa) * ringR;
          const fy = ctx.sampleGroundY(fx, fz);
          particles.spawnBurst({
            x: fx,
            y: fy + 1.45 * clampedScale * eSize,
            z: fz,
            kind: PARTICLE_KIND.FIRE,
            count: 3,
            speedMin: 0.6,
            speedMax: 2.2,
            upBias: 3.4,
            spread: 0.6,
            radiusMin: 0.1,
            radiusMax: 0.18,
            lifeMin: 0.65,
            lifeMax: 1.25,
            palette: [0xfff3bf, 0xff6b24, 0xc92a2a],
          });
        } else if (isSpiky && p < 0.8 && emitAcc >= 0.12) {
          emitAcc = 0;
          const fa = rnd(0, Math.PI * 2);
          particles.spawnBurst({
            x: anchor.x + Math.cos(fa) * (ringR + 0.35),
            y: anchorY + rnd(0.5, 1.4),
            z: anchor.z + Math.sin(fa) * (ringR + 0.35),
            kind: idLow === 'baneful_bunker' ? PARTICLE_KIND.POISON : PARTICLE_KIND.LEAF,
            count: 2,
            speedMin: 1.4,
            speedMax: 3.6,
            upBias: 1.4,
            dirX: Math.cos(fa),
            dirY: 0.25,
            dirZ: Math.sin(fa),
            spread: 0.5,
            radiusMin: 0.06,
            radiusMax: 0.11,
            lifeMin: 0.55,
            lifeMax: 1.1,
            palette: [colBright, colMid, colDeep],
          });
        }

        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(anchor.x, anchorY + 1.5, anchor.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.2 * clampedScale;
        }
      },
    };
  }

  if (sub === 'spatial_room_matrix' || sub === 'status_buff') {
    const clampedScale = Math.min(2.1, scaleBoost);

    // Fixed Arena Terrains & Spatial Rooms (`grassy_terrain`, `psychic_terrain`, `trick_room`, `wonder_room`, `magic_room`, `gravity`)
    const isGrassyTerrain = idLow === 'grassy_terrain';
    const isPsychicField =
      idLow === 'psychic_terrain' ||
      idLow === 'trick_room' ||
      idLow === 'wonder_room' ||
      idLow === 'magic_room' ||
      idLow === 'gravity';
    if (isGrassyTerrain || isPsychicField) {
      const markerCount = Math.max(4, Math.min(24, Math.round((isGrassyTerrain ? 12 : 8) * eCount)));
      const markerMat = isGrassyTerrain
        ? ctx.makeLambertMat(0x51cf66, 0x2b8a3e, 0.38, 0.94)
        : ctx.makeCrystalBarrierMat
          ? ctx.makeCrystalBarrierMat({
              variant: 5,
              coreHex: 0xffffff,
              midHex: colBright,
              deepHex: colDeep,
              additive: false,
              opacity: 0.86,
            })
          : ctx.makeElementalStreamMat({
              mode: 4,
              coreHex: 0xffffff,
              midHex: colBright,
              deepHex: colDeep,
              wobble: 0.03,
              additive: true,
              opacity: 0.66,
            });
      const fieldPaneGeo = isGrassyTerrain ? geos.spikeGeo : (geos.crystalPaneGeo ?? geos.rockSlabGeo);
      const pillarMat = ctx.makeBasicMat(colBright, 0.88, true);
      const fieldR = (isGrassyTerrain ? 3.8 : 4.4) * clampedScale * eSpread;
      const markers: { mesh: THREE.Mesh; beam?: THREE.Mesh; ang: number; r: number; h: number; phase: number }[] = [];
      for (let i = 0; i < markerCount; i++) {
        const m = new THREE.Mesh(fieldPaneGeo, markerMat);
        group.add(m);
        let beam: THREE.Mesh | undefined;
        if (!isGrassyTerrain) {
          beam = new THREE.Mesh(geos.unitCylGeo, pillarMat);
          group.add(beam);
        }
        const ang = (i / markerCount) * Math.PI * 2 + (isGrassyTerrain ? rnd(-0.2, 0.2) : 0);
        const r = isGrassyTerrain ? rnd(0.8, fieldR) : fieldR;
        markers.push({
          mesh: m,
          beam,
          ang,
          r,
          h: (isGrassyTerrain ? rnd(0.75, 1.45) : 2.65) * clampedScale * eSize,
          phase: rnd(0, Math.PI * 2),
        });
      }
      const fieldRing = new THREE.Mesh(geos.raggedBandGeo, ribbonMat);
      fieldRing.position.set(anchor.x, anchorY + 0.16, anchor.z);
      group.add(fieldRing);

      return {
        duration: duration * 1.45,
        lightIndex,
        update: (dt, age, p) => {
          const rise = smooth01(Math.min(1, p / 0.24));
          const fade = p > 0.76 ? Math.max(0, 1 - (p - 0.76) / 0.24) : 1;
          ctx.syncStreamMat(ribbonMat, age * 1.5, fade * 0.78);
          pillarMat.opacity = fade * 0.85;
          if (markerMat instanceof THREE.MeshLambertMaterial) {
            markerMat.opacity = fade * 0.94;
          } else if (ctx.syncCrystalBarrierMat) {
            ctx.syncCrystalBarrierMat(markerMat, age * 1.6, fade * 0.88, rise, age);
          } else {
            ctx.syncStreamMat(markerMat, age * 1.8, fade * 0.64);
          }

          fieldRing.rotation.y = age * (isGrassyTerrain ? 0.65 : -1.2) * ctx.castSpinSign;
          fieldRing.scale.set(fieldR * (0.45 + 0.65 * rise), 0.35 * clampedScale * fade, fieldR * (0.45 + 0.65 * rise));

          const panelW = (2 * Math.PI * fieldR) / Math.max(4, markerCount) * 0.82 * Math.min(1.3, eSize);
          for (const mk of markers) {
            const px = anchor.x + Math.cos(mk.ang) * mk.r * rise;
            const pz = anchor.z + Math.sin(mk.ang) * mk.r * rise;
            const py = ctx.sampleGroundY(px, pz);
            if (isGrassyTerrain) {
              mk.mesh.position.set(px, py + 0.05, pz);
              mk.mesh.rotation.set(Math.sin(age * 4.5 + mk.phase) * 0.22, mk.ang, Math.cos(age * 3.8 + mk.phase) * 0.18);
              mk.mesh.scale.set(0.22 * clampedScale * eSize * fade, mk.h * rise * fade, 0.09 * clampedScale * eSize * fade);
            } else {
              const faceOut = Math.atan2(Math.cos(mk.ang), Math.sin(mk.ang));
              const bob = Math.sin(age * 2.8 + mk.phase) * 0.12;
              mk.mesh.position.set(px, py + 0.2 + mk.h * 0.5 + bob, pz);
              mk.mesh.rotation.set(0, faceOut, 0);
              mk.mesh.scale.set(panelW, mk.h, 0.95 * clampedScale * eSize);
              if (mk.beam) {
                mk.beam.position.set(px, py + mk.h * 0.55 * rise, pz);
                mk.beam.scale.set(0.05 * clampedScale * eSize, mk.h * 1.12 * rise, 0.05 * clampedScale * eSize);
              }
            }
          }

          emitAcc += dt;
          if (p < 0.84 && emitAcc >= 0.08) {
            emitAcc = 0;
            const a = rnd(0, Math.PI * 2);
            const rr = rnd(0.5, fieldR);
            const sx = anchor.x + Math.cos(a) * rr;
            const sz = anchor.z + Math.sin(a) * rr;
            particles.spawnBurst({
              x: sx,
              y: ctx.sampleGroundY(sx, sz) + 0.35,
              z: sz,
              kind: isGrassyTerrain ? PARTICLE_KIND.LEAF : PARTICLE_KIND.PSYCHIC,
              count: 4,
              speedMin: 0.9,
              speedMax: 2.6,
              upBias: isGrassyTerrain ? 2.4 : 1.8,
              spread: 1.4,
              radiusMin: 0.07,
              radiusMax: 0.14,
              lifeMin: 0.85,
              lifeMax: 1.7,
              palette: [colBright, colMid, colDeep],
            });
          }
          if (lightIndex >= 0) {
            ctx.lights[lightIndex].position.set(anchor.x, anchorY + 1.8, anchor.z);
            ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.2 * clampedScale;
          }
        },
      };
    }

    // Swords Dance -> orbiting spinning radiant swords! Other buffs -> twin spiraling power ribbons!
    const isSwords = skillId.includes('sword');
    const itemCount = Math.max(2, Math.min(20, Math.round((isSwords ? 6 : 4) * eCount)));
    const itemMat = ctx.makeBasicMat(colBright, 0.94, true);
    const items: { mesh: THREE.Mesh; phase: number; hOff: number }[] = [];
    for (let i = 0; i < itemCount; i++) {
      const m = new THREE.Mesh(isSwords ? geos.spikeGeo : geos.crescentSlashGeo, isSwords ? itemMat : ribbonMat);
      group.add(m);
      items.push({ mesh: m, phase: (i / itemCount) * Math.PI * 2, hOff: 0.45 + (i % 3) * 0.45 });
    }
    const baseMist = new THREE.Mesh(geos.raggedBandGeo, ribbonMat);
    baseMist.position.set(anchor.x, anchorY + 0.14, anchor.z);
    group.add(baseMist);

    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        const fade = p > 0.74 ? Math.max(0, 1 - (p - 0.74) / 0.26) : 1;
        const rise = smooth01(Math.min(1, p / 0.32));
        ctx.syncStreamMat(ribbonMat, age * 2.0, fade * 0.85);
        itemMat.opacity = fade * 0.94;

        baseMist.rotation.y = age * 3.2 * ctx.castSpinSign;
        baseMist.scale.set((0.8 + rise * 1.4) * scaleBoost * eSpread, (0.6 + Math.sin(p * Math.PI) * 1.4) * scaleBoost, (0.8 + rise * 1.4) * scaleBoost * eSpread);

        for (let i = 0; i < items.length; i++) {
          const it = items[i];
          const ang = it.phase + age * (isSwords ? 5.8 : 4.2) * ctx.castSpinSign;
          const r = (0.75 + Math.sin(p * Math.PI) * 0.95) * scaleBoost * eSpread;
          it.mesh.position.set(anchor.x + Math.cos(ang) * r, anchorY + it.hOff + p * 1.85 * scaleBoost, anchor.z + Math.sin(ang) * r);
          if (isSwords) {
            it.mesh.rotation.set(0.18, -ang, 0.25);
            it.mesh.scale.set(0.24 * scaleBoost * eSize * fade, 1.45 * scaleBoost * eSize * rise, 0.12 * scaleBoost * eSize * fade);
          } else {
            it.mesh.rotation.set(0.35, ang, -0.4);
            it.mesh.scale.setScalar((0.75 + rise * 0.75) * scaleBoost * eSize * fade);
          }
        }
        emitAcc += dt;
        if (p < 0.78 && emitAcc >= 0.07) {
          emitAcc = 0;
          particles.spawnBurst({
            x: anchor.x + rnd(-0.8, 0.8),
            y: anchorY + 0.5,
            z: anchor.z + rnd(-0.8, 0.8),
            kind: PARTICLE_KIND.ENERGY,
            count: 4,
            speedMin: 1.5,
            speedMax: 3.8,
            upBias: 4.5,
            spread: 0.9,
            radiusMin: 0.08,
            radiusMax: 0.15,
            lifeMin: 0.75,
            lifeMax: 1.45,
            palette: [0xffffff, colBright, colMid],
          });
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(anchor.x, anchorY + 1.8, anchor.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.5 * scaleBoost;
        }
      },
    };
  }

  // Authentic 3D Ground Hazards (`spikes`, `toxic_spikes`, `stealth_rock`, `sticky_web`) & Golden Sand Spray (`sand_attack`)!
  if (sub === 'status_hex') {
    const clampedScale = Math.min(2.1, scaleBoost);
    if (idLow === 'spikes' || idLow === 'toxic_spikes' || idLow === 'stealth_rock') {
      const isRock = idLow === 'stealth_rock';
      const isToxic = idLow === 'toxic_spikes';
      const hazardMat = ctx.makeLambertMat(
        isRock ? 0x9c8b78 : isToxic ? 0x9b30ff : 0xcbd5e1,
        isRock ? 0x5c4b3c : isToxic ? 0x84cc16 : 0x64748b,
        isToxic ? 0.55 : 0.28,
        0.96,
      );
      const count = Math.max(4, Math.min(32, Math.round((isRock ? 10 : 14) * eCount)));
      const items: { mesh: THREE.Mesh; tx: number; tz: number; ty: number; delay: number; sc: number; ang: number; hover: number }[] = [];
      for (let i = 0; i < count; i++) {
        const m = new THREE.Mesh(isRock ? geos.rockSlabGeo : geos.spikeGeo, hazardMat);
        m.visible = false;
        group.add(m);
        const a = (i / count) * Math.PI * 2 + rnd(-0.25, 0.25);
        const rr = rnd(0.85, 3.4) * clampedScale * eSpread;
        const tx = anchor.x + Math.cos(a) * rr;
        const tz = anchor.z + Math.sin(a) * rr;
        const ty = ctx.sampleGroundY(tx, tz);
        items.push({
          mesh: m,
          tx,
          tz,
          ty,
          delay: Math.min(0.28, (i / count) * 0.22 * eSpread),
          sc: (isRock ? rnd(0.34, 0.58) : rnd(0.28, 0.52)) * clampedScale * eSize,
          ang: a,
          hover: isRock ? rnd(0.75, 1.85) * clampedScale : 0.04,
        });
      }
      return {
        duration: duration * 1.55,
        lightIndex,
        update: (_dt, age, p) => {
          const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
          hazardMat.opacity = fade * 0.96;
          for (const it of items) {
            const lp = (p - it.delay) / 0.24;
            if (lp < 0 || fade <= 0.02) {
              it.mesh.visible = false;
              continue;
            }
            it.mesh.visible = true;
            const t = smooth01(Math.min(1, lp));
            if (isRock) {
              const orbitA = it.ang + age * 0.9 * ctx.castSpinSign;
              const rr = Math.hypot(it.tx - anchor.x, it.tz - anchor.z);
              const rx = anchor.x + Math.cos(orbitA) * rr;
              const rz = anchor.z + Math.sin(orbitA) * rr;
              it.mesh.position.set(
                THREE.MathUtils.lerp(anchor.x, rx, t),
                ctx.sampleGroundY(rx, rz) + it.hover * t + Math.sin(age * 3.5 + it.ang) * 0.14,
                THREE.MathUtils.lerp(anchor.z, rz, t),
              );
              it.mesh.rotation.set(age * 1.8, orbitA, age * 1.2);
              it.mesh.scale.setScalar(it.sc * t * (0.65 + 0.35 * fade));
            } else {
              const arcY = Math.sin(t * Math.PI) * 1.45 * clampedScale;
              it.mesh.position.set(
                THREE.MathUtils.lerp(anchor.x, it.tx, t),
                THREE.MathUtils.lerp(anchorY + 0.5, it.ty + 0.04, t) + arcY,
                THREE.MathUtils.lerp(anchor.z, it.tz, t),
              );
              it.mesh.rotation.set(0.14 * Math.sin(it.ang), it.ang, 0.14 * Math.cos(it.ang));
              it.mesh.scale.set(it.sc * 0.75 * fade, it.sc * 1.55 * fade, it.sc * 0.75 * fade);
            }
          }
          if (lightIndex >= 0) {
            ctx.lights[lightIndex].position.set(anchor.x, anchorY + 1.4, anchor.z);
            ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 2.4 * clampedScale;
          }
        },
      };
    }

    if (idLow === 'sand_attack') {
      const sandMat = ctx.makeLambertMat(0xe9c46a, 0xc8963e, 0.22, 0.78);
      sandMat.depthWrite = false;
      const puffCount = Math.max(6, Math.min(24, Math.round(11 * eCount)));
      const puffs: { mesh: THREE.Mesh; lat: number; delay: number; sc: number }[] = [];
      for (let i = 0; i < puffCount; i++) {
        const m = new THREE.Mesh(geos.billowGeo, sandMat);
        m.visible = false;
        group.add(m);
        puffs.push({
          mesh: m,
          lat: rnd(-1.35, 1.35) * clampedScale * eSpread,
          delay: (i / puffCount) * 0.3,
          sc: rnd(0.45, 0.95) * clampedScale * eSize,
        });
      }
      return {
        duration: 1.35,
        lightIndex,
        update: (dt, _age, p) => {
          const fade = p > 0.7 ? Math.max(0, 1 - (p - 0.7) / 0.3) : 1;
          sandMat.opacity = fade * 0.72;
          for (const pf of puffs) {
            const lp = (p - pf.delay) / 0.65;
            if (lp < 0 || lp > 1) {
              pf.mesh.visible = false;
              continue;
            }
            const s = easeOutCubic(lp);
            const px = THREE.MathUtils.lerp(from.x, to.x, s) + perpX * pf.lat * s;
            const pz = THREE.MathUtils.lerp(from.z, to.z, s) + perpZ * pf.lat * s;
            const py = ctx.sampleGroundY(px, pz) + 0.28 + Math.sin(lp * Math.PI) * 0.75 * clampedScale;
            pf.mesh.visible = true;
            pf.mesh.position.set(px, py, pz);
            const sc = pf.sc * (0.45 + 0.75 * Math.sin(lp * Math.PI));
            pf.mesh.scale.set(sc * 1.4, sc * 0.55, sc * 1.3);
          }
          emitAcc += dt;
          if (p < 0.72 && emitAcc >= 0.055) {
            emitAcc = 0;
            particles.spawnBurst({
              x: THREE.MathUtils.lerp(from.x, to.x, Math.min(1, p * 1.4)),
              y: groundAtTo + 0.45,
              z: THREE.MathUtils.lerp(from.z, to.z, Math.min(1, p * 1.4)),
              kind: PARTICLE_KIND.EARTH,
              count: 6,
              speedMin: 3.0,
              speedMax: 8.0,
              dirX,
              dirY: 0.25,
              dirZ,
              upBias: 1.4,
              spread: 1.2,
              radiusMin: 0.07,
              radiusMax: 0.14,
              lifeMin: 0.5,
              lifeMax: 1.1,
              palette: [0xfef3c7, 0xe9c46a, 0xd4a373, 0xa47148],
            });
          }
          if (lightIndex >= 0) {
            ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.2, to.z);
            ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 2.0 * clampedScale;
          }
        },
      };
    }
  }

  // `status_heal` or `status_hex`: gentle ascending soothing light veils OR drifting cursed hex cloud enveloping target!
  const isHex = sub === 'status_hex';
  const veilCount = 4;
  const veils: { mesh: THREE.Mesh; ox: number; oz: number; yawA: number; h: number }[] = [];
  for (let i = 0; i < veilCount; i++) {
    const vm = new THREE.Mesh(geos.windRibbonGeo, ribbonMat);
    group.add(vm);
    const a = rnd(0, Math.PI * 2);
    const rr = rnd(0.45, 1.55) * scaleBoost;
    veils.push({ mesh: vm, ox: Math.cos(a) * rr, oz: Math.sin(a) * rr, yawA: a, h: rnd(1.8, 3.2) * scaleBoost });
  }
  const motesMat = ctx.makeBasicMat(colBright, 0.94, true);
  const motes: { mesh: THREE.Mesh; ox: number; oz: number; phase: number; rise: number }[] = [];
  for (let i = 0; i < 12; i++) {
    const m = new THREE.Mesh(isHex ? geos.billowGeo : geos.microOrbGeo, motesMat);
    group.add(m);
    const a = rnd(0, Math.PI * 2);
    const rr = rnd(0.25, 2.0) * scaleBoost;
    motes.push({ mesh: m, ox: Math.cos(a) * rr, oz: Math.sin(a) * rr, phase: rnd(0, Math.PI * 2), rise: rnd(1.4, 3.2) * scaleBoost });
  }

  return {
    duration,
    lightIndex,
    update: (dt, age, p) => {
      const fade = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
      const env = Math.sin(p * Math.PI);
      ctx.syncStreamMat(ribbonMat, age * 1.4, fade * 0.78);
      motesMat.opacity = fade * 0.92;

      for (const v of veils) {
        v.mesh.position.set(anchor.x + v.ox, anchorY + v.h * 0.45, anchor.z + v.oz);
        v.mesh.rotation.set(0, v.yawA + age * (isHex ? -1.4 : 1.1), 0);
        v.mesh.scale.set(1.35 * scaleBoost, v.h * env, 1);
      }
      for (const m of motes) {
        m.mesh.position.set(
          anchor.x + m.ox + Math.sin(age * 3.2 + m.phase) * 0.45,
          anchorY + 0.3 + p * m.rise,
          anchor.z + m.oz + Math.cos(age * 2.8 + m.phase) * 0.45,
        );
        m.mesh.scale.setScalar((0.12 + 0.08 * Math.sin(age * 11 + m.phase)) * scaleBoost * fade);
      }
      emitAcc += dt;
      if (p < 0.8 && emitAcc >= 0.07) {
        emitAcc = 0;
        particles.spawnBurst({
          x: anchor.x + rnd(-1.1, 1.1) * scaleBoost,
          y: anchorY + 0.65,
          z: anchor.z + rnd(-1.1, 1.1) * scaleBoost,
          kind: isHex ? PARTICLE_KIND.POISON : PARTICLE_KIND.ENERGY,
          count: 4,
          speedMin: 1.0,
          speedMax: 2.8,
          upBias: 3.1,
          spread: 1.1,
          radiusMin: 0.08,
          radiusMax: 0.16,
          lifeMin: 0.9,
          lifeMax: 1.8,
          palette: [0xffffff, colBright, colMid],
        });
      }
      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(anchor.x, anchorY + 1.6, anchor.z);
        ctx.lights[lightIndex].intensity = env * 3.2 * scaleBoost;
      }
    },
  };
}

/**
 * 4. ICONIC SIGNATURE MOVE VARIANT ENGINE (`signature_strike`)
 *    Renders 20+ unmistakable move-specific physical silhouettes & choreographies across ALL 18 types:
 *    - `fire_blast_kanji` (大字爆炎 5-limb fiery kanji)
 *    - `volcanic_eruption` (喷火/喷烟 skyward magma caldera fountain)
 *    - `gold_coin_rain` (淘金潮 glittering golden coin cascade)
 *    - `anvil_slam` / `timber_smash` (巨力锤/重磅冲撞/木槌 colossal overhead slam)
 *    - `nuclear_explosion` (大爆炸 blinding flash + towering fiery mushroom cloud)
 *    - `tri_element_beam` (三重攻击 intertwined Fire + Ice + Electric triple streams)
 *    - `comet_dash` / `speed_dash` / `drill_horn` (闪焰冲锋/神速/超级角击 comet/drill plunge)
 *    - `petal_storm` / `pollen_burst` / `acid_mist` / `scald_steam` (swirling petal cyclone / billowing steam-acid cloud)
 *    - `star_volley` / `bubble_stream` / `seed_barrage` / `astral_barrage` / `gunk_boulder` (distinct arcing/floating projectiles)
 *    - `blade_cleave` / `x_scissor_cleave` / `toxic_stabs` / `leaf_boomerang` / `shadow_ambush` / `rapid_flurry` (sharp asymmetric slashes/boomerangs/flurry)
 *    - `melody_wave` / `abyssal_pulse` / `prism_starburst` / `play_rough_tumble` (harmonic waves / prism starburst / playful tumble)
 */
export function buildSignatureStrikeVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const sub = ctx.styleProfile.subStyle;
  const idLow = ctx.skillId.toLowerCase();
  if (sub === 'leaf_boomerang' && (idLow === 'bonemerang' || idLow === 'gear_grind')) {
    return buildBoneOrGearBoomerangVfx(ctx);
  }
  switch (sub) {
    case 'martial_kick_arc':
      return buildMartialKickArcVfx(ctx);
    case 'claw_rake_slash':
      return buildClawRakeSlashVfx(ctx);
    case 'wing_gust_cleave':
      return buildWingGustCleaveVfx(ctx);
    case 'specialty_throw_bomb':
      return buildSpecialtyThrowBombVfx(ctx);
    case 'energy_orb_sphere':
      return buildEnergyOrbSphereVfx(ctx);
    case 'tail_sweep_slam':
      return buildTailSweepSlamVfx(ctx);
    case 'spectral_tongue_lick':
      return buildSpectralTongueLickVfx(ctx);
    case 'karate_palm_chop':
      return buildKaratePalmChopVfx(ctx);
    case 'counter_parry_burst':
      return buildCounterParryBurstVfx(ctx);
    case 'aerial_dive_plunge':
      return buildAerialDivePlungeVfx(ctx);
    case 'aquatic_surge_dash':
      return buildAquaticSurgeDashVfx(ctx);
    case 'martial_throw_slam':
      return buildMartialThrowSlamVfx(ctx);
  }

  const { group, particles, from, to, muzzle, groundAtTo, dirX, dirZ, perpX, perpZ, yaw, scaleBoost, colBright, colMid, colDeep, skillType, styleProfile, geos } = ctx;
  const eCount = Math.max(0.2, Math.min(6.0, ctx.entityCountMult ?? 1.0));
  const eDensity = Math.max(0.25, Math.min(4.0, ctx.entityDensityMult ?? 1.0));
  const eSize = Math.max(0.25, Math.min(4.0, ctx.entitySizeMult ?? 1.0));
  const eSpread = 1 / Math.sqrt(eDensity);
  const pKind = particleKindForType(skillType);
  const lightIndex = ctx.claimLight(colMid, 17);

  // A0. AUTHENTIC FRACTAL BRANCHING SKY LIGHTNING STRIKE (`bolt_strike` 雷击, `m_10_000_000_volt_thunderbolt` 千万伏特, `gigavolt_havoc`)
  //     Multi-tier dielectric branching sky trees (Main Trunk -> 8 Primary Core+Halo Forks -> 16 Sub-Twigs + Forked Ground Runners!)
  if (sub === 'sky_lightning_strike') {
    const spec = styleProfile.electricArc ?? {
      thickness: 1.5,
      haloRatio: 2.45,
      jaggedness: 1.15,
      coreHex: 0xffffff,
      haloHex: 0x38bdf8,
      accentHex: 0x1e1b4b,
      flickerHz: 12,
      motif: 'sky_bolt_heavy' as const,
    };
    const isRainbow = spec.motif === 'sky_bolt_rainbow';
    const isHeavyDark = spec.motif === 'sky_bolt_heavy';
    const duration = (isRainbow ? 1.95 : 1.58) * styleProfile.durationScale;
    const clampedScale = Math.min(2.0, scaleBoost);

    // Storm clouds gathering high overhead
    const cloudMat = ctx.makeLambertMat(isHeavyDark ? 0x181b2e : 0x2a334a, spec.haloHex, 0.24, 0.9);
    for (let ci = 0; ci < 5; ci++) {
      const ca = (ci / 5) * Math.PI * 2;
      const cr = ci === 0 ? 0 : 2.4 * clampedScale;
      const cm = new THREE.Mesh(geos.billowGeo, cloudMat);
      cm.position.set(to.x + Math.cos(ca) * cr, groundAtTo + 15.2 + (ci % 2) * 0.85, to.z + Math.sin(ca) * cr);
      cm.scale.set(3.0 * clampedScale, 1.15 * clampedScale, 2.7 * clampedScale);
      group.add(cm);
    }

    const coreMat = ctx.makeBasicMat(spec.coreHex, 0.98, true);
    const haloMat = ctx.makeBasicMat(spec.haloHex, 0.66, true);
    const accentMat = ctx.makeBasicMat(spec.accentHex, isHeavyDark ? 0.56 : 0.52, !isHeavyDark);
    const rainbowPalette = [0xff4d4f, 0xff922b, 0xffe438, 0x51cf66, 0x22d3ee, 0x3b82f6, 0xec4899];

    const baseBoltCount = isRainbow ? 7 : isHeavyDark ? 1 : 4;
    const boltCount = Math.max(1, Math.min(18, Math.round(baseBoltCount * eCount)));
    const skyTrees: {
      tree: BranchingLightningTree3D;
      hMat: THREE.MeshBasicMaterial;
      offX: number;
      offZ: number;
      skyTiltX: number;
      skyTiltZ: number;
      delay: number;
      thickMul: number;
    }[] = [];

    for (let bi = 0; bi < boltCount; bi++) {
      const hMat = isRainbow ? ctx.makeBasicMat(rainbowPalette[bi % rainbowPalette.length], 0.72, true) : haloMat;
      const tree = createBranchingLightningTree3D({
        group,
        allocBoltGeo: ctx.allocBoltGeo,
        updateBoltGeo: ctx.updateBoltGeo,
        coreMat,
        haloMat: hMat,
        accentMat: isRainbow ? hMat : isHeavyDark ? haloMat : accentMat,
        outerMat: isHeavyDark ? accentMat : undefined,
        trunkVerts: bi === 0 ? 19 : 15,
        forkCount: isHeavyDark ? 8 : isRainbow ? 3 : bi === 0 ? 7 : 3,
        forkVerts: bi === 0 ? 9 : 7,
        subTwigsPerFork: isHeavyDark ? 2 : bi === 0 ? 2 : 1,
        twigVerts: 5,
        radialSegs: bi === 0 ? 6 : 5,
        forkLengthScale: isHeavyDark ? 1.24 : 1.08,
      });
      const ang = (bi / Math.max(1, boltCount - 1)) * Math.PI * 2 + ctx.castSeed;
      const rad = bi === 0 ? 0 : (isRainbow ? 1.85 : 1.35) * clampedScale * eSpread;
      skyTrees.push({
        tree,
        hMat,
        offX: Math.cos(ang) * rad,
        offZ: Math.sin(ang) * rad,
        skyTiltX: rnd(-1.9, 1.9),
        skyTiltZ: rnd(-1.9, 1.9),
        delay: Math.min(0.42, (isRainbow ? bi * 0.055 : bi === 0 ? 0 : 0.04 + bi * 0.025) * eSpread),
        thickMul: bi === 0 ? 1.0 : isRainbow ? 0.85 : 0.56,
      });
    }

    // Forked radial ground runner trees hugging terrain away from strike crater!
    const runnerCount = Math.max(2, Math.min(14, Math.round(6 * eCount)));
    const groundRunners: { tree: BranchingLightningTree3D; ang: number; len: number }[] = [];
    for (let gi = 0; gi < runnerCount; gi++) {
      const gTree = createBranchingLightningTree3D({
        group,
        allocBoltGeo: ctx.allocBoltGeo,
        updateBoltGeo: ctx.updateBoltGeo,
        coreMat,
        haloMat: gi % 2 === 0 ? haloMat : isHeavyDark ? haloMat : accentMat,
        accentMat,
        trunkVerts: 9,
        forkCount: 2,
        forkVerts: 5,
        subTwigsPerFork: 0,
        radialSegs: 5,
        forkLengthScale: 0.9,
      });
      groundRunners.push({
        tree: gTree,
        ang: (gi / runnerCount) * Math.PI * 2 + rnd(-0.2, 0.2),
        len: rnd(2.5, 4.2) * clampedScale * eSpread,
      });
    }

    const flashMat = ctx.makeBasicMat(spec.coreHex, 0.94, true);
    const impactFlash = new THREE.Mesh(geos.microOrbGeo, flashMat);
    impactFlash.position.set(to.x, groundAtTo + 0.45, to.z);
    const shockMat = ctx.makeElementalStreamMat({
      mode: 5,
      coreHex: spec.coreHex,
      midHex: spec.haloHex,
      deepHex: spec.accentHex,
      wobble: 0.08,
      additive: true,
      opacity: 0.85,
    });
    const shockSkirt = new THREE.Mesh(geos.raggedBandGeo, shockMat);
    shockSkirt.position.set(to.x, groundAtTo + 0.16, to.z);
    shockSkirt.visible = false;
    group.add(impactFlash, shockSkirt);

    let impactFired = false;
    let lastBucket = -1;
    const sPt = new THREE.Vector3();
    const ePt = new THREE.Vector3();

    return {
      duration,
      lightIndex,
      update: (_dt, age, p) => {
        const fade = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
        cloudMat.opacity = Math.min(1, p / 0.12) * fade * 0.88;
        const strikeStart = 0.12;
        const active = p >= strikeStart;
        const strikeP = active ? Math.min(1, (p - strikeStart) / (1 - strikeStart)) : 0;
        // Authentic double-restrike brightness pulse
        const restrike = 0.72 + 0.28 * Math.sin(age * spec.flickerHz * 4.2 + ctx.castSeed * 11);

        coreMat.opacity = active ? fade * 0.98 * restrike : 0;
        haloMat.opacity = active ? fade * 0.66 * restrike : 0;
        accentMat.opacity = active ? fade * (isHeavyDark ? 0.56 : 0.48) * restrike : 0;
        flashMat.opacity = active ? Math.sin(Math.min(1, strikeP * 1.4) * Math.PI) * 0.92 : 0;
        impactFlash.visible = active && strikeP < 0.72;
        impactFlash.scale.setScalar((0.8 + Math.sin(strikeP * Math.PI) * 1.65) * clampedScale);
        ctx.syncStreamMat(shockMat, age * 2.4, active ? fade * 0.84 : 0);

        if (active && !impactFired) {
          impactFired = true;
          ctx.addShake(isHeavyDark || isRainbow ? 0.85 : 0.72);
          ctx.addFovPunch(0.55);
          particles.spawnBurst({
            x: to.x,
            y: groundAtTo + 0.4,
            z: to.z,
            kind: PARTICLE_KIND.ELECTRIC,
            count: isRainbow ? 34 : 28,
            speedMin: 5.5,
            speedMax: 15.0,
            upBias: 4.2,
            spread: 2.2,
            radiusMin: 0.08,
            radiusMax: 0.18,
            lifeMin: 0.55,
            lifeMax: 1.35,
            palette: isRainbow ? rainbowPalette : [spec.coreHex, spec.haloHex, spec.accentHex],
          });
          // Rising dark ozone-scorch smoke wisp at exact lightning strike crater
          particles.spawnBurst({
            x: to.x,
            y: groundAtTo + 0.25,
            z: to.z,
            kind: PARTICLE_KIND.STEAM,
            count: Math.max(4, Math.round(6 * clampedScale)),
            speedMin: 0.5,
            speedMax: 1.8,
            upBias: 2.1,
            spread: 1.05 * clampedScale,
            radiusMin: 0.11,
            radiusMax: 0.22,
            lifeMin: 1.15,
            lifeMax: 2.1,
            palette: [0x353c4a, 0x4e5668, 0x262b36],
          });
        }

        // Hold each dramatic branching lightning skeleton ~0.18s before snapping to a restrike channel!
        const restrikeHz = Math.max(4.5, Math.min(7.5, spec.flickerHz * 0.48));
        const bucket = Math.floor(age * restrikeHz);
        const rebuild = bucket !== lastBucket || strikeP < 0.16;
        if (bucket !== lastBucket) lastBucket = bucket;

        for (let bi = 0; bi < skyTrees.length; bi++) {
          const b = skyTrees[bi];
          const bp = (p - (strikeStart + b.delay)) / 0.76;
          const show = bp >= 0 && bp <= 1;
          b.tree.setVisible(show);
          if (isRainbow) b.hMat.opacity = show ? Math.sin(bp * Math.PI) * 0.76 * restrike : 0;
          if (!show || !rebuild) continue;

          const tx = to.x + b.offX;
          const tz = to.z + b.offZ;
          const ty = ctx.sampleGroundY(tx, tz) + 0.12;
          const dropFrac = Math.min(1, bp / 0.12);
          sPt.set(tx + b.skyTiltX, ty + 15.2, tz + b.skyTiltZ);
          ePt.set(tx, THREE.MathUtils.lerp(ty + 14.2, ty, dropFrac), tz);

          const baseCoreR = 0.118 * spec.thickness * b.thickMul * clampedScale * eSize;
          const jagAmp = 1.65 * spec.jaggedness * clampedScale;
          b.tree.rebuild(sPt, ePt, {
            seed: bucket * 4.3 + bi * 7.1 + ctx.castSeed,
            baseCoreRadius: baseCoreR,
            haloRatio: spec.haloRatio,
            jaggedAmp: jagAmp,
            taperMode: 'sky_down',
            tremorPhase: age,
            sampleGroundY: ctx.sampleGroundY,
            revealFrac: dropFrac,
          });
        }

        for (let gi = 0; gi < groundRunners.length; gi++) {
          const g = groundRunners[gi];
          const show = active && strikeP > 0.1 && fade > 0.05;
          g.tree.setVisible(show);
          if (!show || !rebuild) continue;
          const ga = g.ang + bucket * 0.38;
          const reach = g.len * Math.min(1, strikeP * 2.2);
          sPt.set(to.x, groundAtTo + 0.2, to.z);
          const gx = to.x + Math.cos(ga) * reach;
          const gz = to.z + Math.sin(ga) * reach;
          ePt.set(gx, ctx.sampleGroundY(gx, gz) + 0.16, gz);
          g.tree.rebuild(sPt, ePt, {
            seed: bucket * 3.7 + gi * 5.9 + ctx.castSeed,
            baseCoreRadius: 0.052 * spec.thickness * clampedScale * eSize,
            haloRatio: spec.haloRatio * 0.9,
            jaggedAmp: 0.56 * spec.jaggedness * clampedScale,
            taperMode: 'outward',
            tremorPhase: age,
            sampleGroundY: ctx.sampleGroundY,
          });
        }

        shockSkirt.visible = active && strikeP < 0.85;
        if (shockSkirt.visible) {
          const sp = easeOutCubic(Math.min(1, strikeP / 0.85));
          shockSkirt.rotation.y = age * 2.6;
          shockSkirt.scale.set((0.8 + sp * 4.2) * clampedScale, (0.9 + Math.sin(sp * Math.PI) * 1.4) * clampedScale, (0.8 + sp * 3.9) * clampedScale);
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 2.8, to.z);
          ctx.lights[lightIndex].intensity = active ? fade * (4.2 + restrike * 2.6) * clampedScale : 0;
        }
      },
    };
  }

  // A1. AUTHENTIC BRANCHING ELECTRIC ARC NOVA (`discharge` 放电 [follows caster!], `thunder_cage` 雷电囚笼,
  //     `rising_voltage` 电力上升, `wildbolt_storm` 鸣雷风暴) — REAL multi-fork 3D fractal lightning formations!
  if (sub === 'electric_arc_nova') {
    const spec = styleProfile.electricArc ?? {
      thickness: 0.92,
      haloRatio: 2.2,
      jaggedness: 1.3,
      coreHex: 0xffffff,
      haloHex: 0xffe438,
      accentHex: 0x38bdf8,
      flickerHz: 16,
      motif: 'radial_discharge' as const,
    };
    const isRadial = spec.motif === 'radial_discharge';
    const isCage = spec.motif === 'cage_pillars';
    const isRising = spec.motif === 'rising_ground_arcs';
    const duration = (isCage ? 2.45 : isRadial ? 1.65 : 1.78) * styleProfile.durationScale;
    const clampedScale = Math.min(2.0, scaleBoost);

    const coreMat = ctx.makeBasicMat(spec.coreHex, 0.96, true);
    const haloMat = ctx.makeBasicMat(spec.haloHex, 0.62, true);
    const accentMat = ctx.makeBasicMat(spec.accentHex, 0.52, true);

    const primaryCount = isCage
      ? 6
      : Math.max(4, Math.min(24, Math.round((isRadial ? 12 : isRising ? 7 : 8) * eCount)));
    const primaryTrees: {
      tree: BranchingLightningTree3D;
      ang: number;
      elev: number;
      reach: number;
      delay: number;
    }[] = [];

    for (let i = 0; i < primaryCount; i++) {
      const tree = createBranchingLightningTree3D({
        group,
        allocBoltGeo: ctx.allocBoltGeo,
        updateBoltGeo: ctx.updateBoltGeo,
        coreMat,
        haloMat: i % 3 === 2 ? accentMat : haloMat,
        accentMat: i % 3 === 2 ? haloMat : accentMat,
        trunkVerts: isCage || isRising ? 13 : 11,
        forkCount: isCage ? 2 : isRadial ? 2 : 3,
        forkVerts: 7,
        subTwigsPerFork: isCage ? 0 : 1,
        twigVerts: 4,
        radialSegs: 5,
        forkLengthScale: isRadial ? 0.92 : 1.05,
      });
      primaryTrees.push({
        tree,
        ang: (i / primaryCount) * Math.PI * 2 + (isRadial ? rnd(-0.14, 0.14) : 0),
        elev: isRadial ? (i % 3 === 0 ? 0.05 : rnd(0.15, 0.72)) : 0,
        reach: (isRadial ? rnd(3.4, 5.4) : isCage ? 2.6 : 2.3) * clampedScale * eSpread,
        delay: isRadial ? 0.1 : Math.min(0.32, (i / primaryCount) * 0.16 * eSpread),
      });
    }

    // Horizontal fractal electric fence rails for `thunder_cage`
    const cageBars: {
      geo: THREE.BufferGeometry;
      mesh: THREE.Mesh;
      pts: THREE.Vector3[];
      radii: number[];
      dummy: number[];
      pA: number;
      pB: number;
      tierH: number;
    }[] = [];
    if (isCage) {
      for (let tier = 0; tier < 2; tier++) {
        for (let i = 0; i < 6; i++) {
          const bg = ctx.allocBoltGeo(9, 4);
          const bm = new THREE.Mesh(bg, tier === 0 ? haloMat : accentMat);
          bm.frustumCulled = false;
          group.add(bm);
          cageBars.push({
            geo: bg,
            mesh: bm,
            pts: Array.from({ length: 9 }, () => new THREE.Vector3()),
            radii: new Array(9).fill(0.04),
            dummy: new Array(9).fill(0.08),
            pA: i,
            pB: (i + 1) % 6,
            tierH: tier === 0 ? 1.35 : 3.2,
          });
        }
      }
    }

    const centerOrb = new THREE.Mesh(geos.microOrbGeo, coreMat);
    centerOrb.position.set(to.x, groundAtTo + 0.7, to.z);
    centerOrb.visible = isRadial;
    const shockMat = ctx.makeElementalStreamMat({
      mode: 5,
      coreHex: spec.coreHex,
      midHex: spec.haloHex,
      deepHex: spec.accentHex,
      wobble: 0.07,
      additive: true,
      opacity: 0.78,
    });
    const shockRing = new THREE.Mesh(geos.raggedBandGeo, shockMat);
    shockRing.position.set(to.x, groundAtTo + 0.16, to.z);
    group.add(centerOrb, shockRing);

    let burstFired = false;
    let lastBucket = -1;
    const sPt = new THREE.Vector3();
    const ePt = new THREE.Vector3();

    return {
      duration,
      lightIndex,
      update: (_dt, age, p) => {
        const fade = p > 0.74 ? Math.max(0, 1 - (p - 0.74) / 0.26) : 1;
        const flick = 0.72 + 0.28 * Math.sin(age * spec.flickerHz * 4.2 + ctx.castSeed * 7);
        coreMat.opacity = fade * 0.96 * flick;
        haloMat.opacity = fade * 0.62 * flick;
        accentMat.opacity = fade * 0.52 * flick;
        ctx.syncStreamMat(shockMat, age * 2.2, fade * 0.72);

        if (p >= 0.14 && !burstFired) {
          burstFired = true;
          ctx.addShake(isRadial ? 0.54 : 0.48);
          particles.spawnBurst({
            x: to.x,
            y: groundAtTo + 0.65,
            z: to.z,
            kind: PARTICLE_KIND.ELECTRIC,
            count: 24,
            speedMin: 4.0,
            speedMax: 12.0,
            upBias: 3.4,
            spread: 2.0,
            radiusMin: 0.07,
            radiusMax: 0.15,
            lifeMin: 0.5,
            lifeMax: 1.25,
            palette: [spec.coreHex, spec.haloHex, spec.accentHex],
          });
        }

        if (isRadial) {
          const ch = p < 0.16 ? smooth01(p / 0.16) : Math.max(0, 1 - (p - 0.16) / 0.35);
          centerOrb.visible = ch > 0.04;
          centerOrb.scale.setScalar((0.55 + ch * 1.35) * clampedScale);
        }

        const restrikeHz = Math.max(6, Math.min(11, spec.flickerHz * 0.58));
        const bucket = Math.floor(age * restrikeHz);
        const rebuild = bucket !== lastBucket;
        if (rebuild) lastBucket = bucket;

        const baseCoreR = 0.082 * spec.thickness * clampedScale * eSize;
        const jagAmp = 0.85 * spec.jaggedness * clampedScale;

        for (let i = 0; i < primaryTrees.length; i++) {
          const a = primaryTrees[i];
          const ap = (p - a.delay) / 0.82;
          const show = ap >= 0 && ap <= 1 && fade > 0.04;
          a.tree.setVisible(show);
          if (!show || !rebuild) continue;

          const seed = bucket * 2.93 + i * 5.7 + ctx.castSeed;
          if (isRadial) {
            const grow = easeOutCubic(Math.min(1, ap * 2.4));
            const ang = a.ang + Math.sin(bucket * 0.7 + i) * 0.22;
            const r = a.reach * grow;
            sPt.set(to.x, groundAtTo + 0.65, to.z);
            const gx = to.x + Math.cos(ang) * r;
            const gz = to.z + Math.sin(ang) * r;
            const gy = a.elev < 0.1 ? ctx.sampleGroundY(gx, gz) + 0.15 : groundAtTo + 0.55 + Math.sin(a.elev) * r * 0.72;
            ePt.set(gx, gy, gz);
            a.tree.rebuild(sPt, ePt, {
              seed,
              baseCoreRadius: baseCoreR,
              haloRatio: spec.haloRatio,
              jaggedAmp: jagAmp,
              taperMode: 'outward',
              tremorPhase: age,
              sampleGroundY: ctx.sampleGroundY,
            });
          } else if (isCage) {
            const r = a.reach;
            const px = to.x + Math.cos(a.ang) * r;
            const pz = to.z + Math.sin(a.ang) * r;
            const py = ctx.sampleGroundY(px, pz) + 0.08;
            const h = 4.8 * clampedScale * Math.min(1, ap * 3.2);
            sPt.set(px, py, pz);
            ePt.set(px, py + h, pz);
            a.tree.rebuild(sPt, ePt, {
              seed,
              baseCoreRadius: baseCoreR,
              haloRatio: spec.haloRatio,
              jaggedAmp: jagAmp * 0.55,
              taperMode: 'filament',
              tremorPhase: age,
              sampleGroundY: ctx.sampleGroundY,
            });
          } else if (isRising) {
            const r = i === 0 ? 0.1 : (1.1 + (i % 3) * 0.85) * clampedScale;
            const px = to.x + Math.cos(a.ang) * r;
            const pz = to.z + Math.sin(a.ang) * r;
            const py = ctx.sampleGroundY(px, pz) + 0.05;
            const surgeH = (7.2 + (i % 2) * 2.4) * clampedScale * easeOutCubic(Math.min(1, ap * 2.6));
            sPt.set(px, py, pz);
            ePt.set(px + Math.cos(a.ang) * 0.65, py + surgeH, pz + Math.sin(a.ang) * 0.65);
            a.tree.rebuild(sPt, ePt, {
              seed,
              baseCoreRadius: baseCoreR,
              haloRatio: spec.haloRatio,
              jaggedAmp: jagAmp * 0.95,
              taperMode: 'rising_up',
              tremorPhase: age,
              sampleGroundY: ctx.sampleGroundY,
            });
          } else {
            // `storm_curtain` (`wildbolt_storm`): wind-slanted forked storm lightning wall!
            const sweepT = smooth01(Math.min(1, ap * 1.45));
            const lane = (i / Math.max(1, primaryTrees.length - 1) - 0.5) * 6.4 * clampedScale;
            const fwd = (sweepT - 0.45) * 6.5 * clampedScale;
            const gx = to.x + dirX * fwd + perpX * lane;
            const gz = to.z + dirZ * fwd + perpZ * lane;
            const gy = ctx.sampleGroundY(gx, gz) + 0.12;
            sPt.set(gx - dirX * 2.4, gy + 9.8 * clampedScale, gz - dirZ * 2.4);
            ePt.set(gx, gy, gz);
            a.tree.rebuild(sPt, ePt, {
              seed,
              baseCoreRadius: baseCoreR,
              haloRatio: spec.haloRatio,
              jaggedAmp: jagAmp * 1.2,
              taperMode: 'sky_down',
              tremorPhase: age,
              sampleGroundY: ctx.sampleGroundY,
            });
          }
        }

        if (isCage && rebuild) {
          const cageR = 2.6 * clampedScale;
          for (let ci = 0; ci < cageBars.length; ci++) {
            const cb = cageBars[ci];
            cb.mesh.visible = p > 0.12 && fade > 0.05;
            if (!cb.mesh.visible) continue;
            const a1 = (cb.pA / 6) * Math.PI * 2;
            const a2 = (cb.pB / 6) * Math.PI * 2;
            const x1 = to.x + Math.cos(a1) * cageR;
            const z1 = to.z + Math.sin(a1) * cageR;
            const x2 = to.x + Math.cos(a2) * cageR;
            const z2 = to.z + Math.sin(a2) * cageR;
            const hOff = cb.tierH * clampedScale;
            sPt.set(x1, ctx.sampleGroundY(x1, z1) + hOff, z1);
            ePt.set(x2, ctx.sampleGroundY(x2, z2) + hOff, z2);
            writeFractalLightningBolt(cb.pts, cb.radii, cb.dummy, sPt, ePt, {
              seed: bucket * 2.9 + ci * 3.1,
              baseCoreRadius: baseCoreR * 0.62,
              haloRatio: 1.8,
              jaggedAmp: jagAmp * 0.45,
              taperMode: 'filament',
              tremorPhase: age,
            });
            ctx.updateBoltGeo(cb.geo, cb.pts, cb.radii, 4);
          }
        }

        const ringP = easeOutCubic(Math.min(1, p / 0.72));
        shockRing.visible = p < 0.85;
        shockRing.rotation.y = age * 2.4 * ctx.castSpinSign;
        shockRing.scale.set((0.8 + ringP * 4.4) * clampedScale, (0.55 + Math.sin(ringP * Math.PI) * 0.9) * clampedScale, (0.8 + ringP * 4.2) * clampedScale);

        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.8, to.z);
          ctx.lights[lightIndex].intensity = fade * (3.6 + flick * 1.8) * clampedScale;
        }
      },
    };
  }

  // A2. LIVING FRACTAL ELECTRIC WEB / FIELD (`electroweb` 电网 [wandering branched electric particles following caster!],
  //     `electric_terrain` 电气场地 [fixed ground hexagonal electric circuit grid!])
  if (sub === 'electric_web_field') {
    const spec = styleProfile.electricArc ?? {
      thickness: 0.44,
      haloRatio: 1.85,
      jaggedness: 1.42,
      coreHex: 0xe0fbff,
      haloHex: 0x67e8f9,
      accentHex: 0xffe066,
      flickerHz: 20,
      motif: 'wandering_web' as const,
    };
    const isTerrainGrid = spec.motif === 'terrain_grid';
    const duration = (isTerrainGrid ? 4.2 : 3.6) * styleProfile.durationScale;
    const clampedScale = Math.min(1.9, scaleBoost);

    const coreMat = ctx.makeBasicMat(spec.coreHex, 0.96, true);
    const haloMat = ctx.makeBasicMat(spec.haloHex, 0.58, true);
    const accentMat = ctx.makeBasicMat(spec.accentHex, 0.64, true);

    const nodeCount = isTerrainGrid ? 13 : Math.max(5, Math.min(28, Math.round(12 * eCount)));
    const nodes: {
      mesh: THREE.Mesh;
      pos: THREE.Vector3;
      vel: THREE.Vector3;
      orbitR: number;
      baseH: number;
      seed: number;
    }[] = [];

    const maxFieldR = (isTerrainGrid ? 5.0 : 4.2) * clampedScale * eSpread;
    for (let i = 0; i < nodeCount; i++) {
      const m = new THREE.Mesh(geos.microOrbGeo, i % 3 === 0 ? coreMat : i % 3 === 1 ? accentMat : haloMat);
      group.add(m);
      let nx = to.x;
      let ny = groundAtTo + 0.35;
      let nz = to.z;
      let r = 0;
      if (isTerrainGrid) {
        if (i > 0) {
          const ring = i <= 6 ? 0 : 1;
          const idx = ring === 0 ? i - 1 : i - 7;
          const ang = (idx / 6) * Math.PI * 2 + (ring === 1 ? Math.PI / 6 : 0);
          r = (ring === 0 ? 0.52 : 1.0) * maxFieldR;
          nx = to.x + Math.cos(ang) * r;
          nz = to.z + Math.sin(ang) * r;
        }
        ny = ctx.sampleGroundY(nx, nz) + 0.22;
      } else {
        const ang = (i / nodeCount) * Math.PI * 2 + rnd(-0.3, 0.3);
        r = rnd(1.0, maxFieldR * 0.92);
        nx = to.x + Math.cos(ang) * r;
        nz = to.z + Math.sin(ang) * r;
        ny = groundAtTo + rnd(0.32, 1.95) * clampedScale;
      }
      nodes.push({
        mesh: m,
        pos: new THREE.Vector3(nx, ny, nz),
        vel: new THREE.Vector3(rnd(-2.8, 2.8), rnd(-1.1, 1.1), rnd(-2.8, 2.8)),
        orbitR: r,
        baseH: ny - groundAtTo,
        seed: rnd(0, 100),
      });
    }

    const arcCount = isTerrainGrid ? 18 : Math.max(6, Math.min(34, Math.round(15 * eCount)));
    const arcVerts = 9;
    const arcs: {
      coreGeo: THREE.BufferGeometry;
      haloGeo: THREE.BufferGeometry;
      coreMesh: THREE.Mesh;
      haloMesh: THREE.Mesh;
      pts: THREE.Vector3[];
      coreR: number[];
      haloR: number[];
      nodeA: number;
      nodeB: number;
    }[] = [];

    for (let i = 0; i < arcCount; i++) {
      const cg = ctx.allocBoltGeo(arcVerts, 4);
      const hg = ctx.allocBoltGeo(arcVerts, 4);
      const cm = new THREE.Mesh(cg, coreMat);
      const hm = new THREE.Mesh(hg, i % 2 === 0 ? haloMat : accentMat);
      cm.frustumCulled = false;
      hm.frustumCulled = false;
      group.add(cm, hm);
      let nA = i % nodeCount;
      let nB = (i + 1) % nodeCount;
      if (isTerrainGrid) {
        if (i < 6) {
          nA = 0;
          nB = i + 1;
        } else if (i < 12) {
          nA = (i - 6) + 1;
          nB = ((i - 6 + 1) % 6) + 1;
        } else {
          nA = (i - 12) + 7;
          nB = ((i - 12 + 1) % 6) + 7;
        }
      }
      arcs.push({
        coreGeo: cg,
        haloGeo: hg,
        coreMesh: cm,
        haloMesh: hm,
        pts: Array.from({ length: arcVerts }, () => new THREE.Vector3()),
        coreR: new Array(arcVerts).fill(0.03),
        haloR: new Array(arcVerts).fill(0.06),
        nodeA: nA,
        nodeB: nB,
      });
    }

    // Agile forked leader whiskers snapping off the wandering nodes into thin air!
    const whiskerCount = Math.max(3, Math.min(18, Math.round(8 * eCount)));
    const whiskerTrees: { tree: BranchingLightningTree3D; nodeIdx: number; ang: number }[] = [];
    for (let wi = 0; wi < whiskerCount; wi++) {
      whiskerTrees.push({
        tree: createBranchingLightningTree3D({
          group,
          allocBoltGeo: ctx.allocBoltGeo,
          updateBoltGeo: ctx.updateBoltGeo,
          coreMat,
          haloMat: wi % 2 === 0 ? haloMat : accentMat,
          accentMat: wi % 2 === 0 ? accentMat : haloMat,
          trunkVerts: 7,
          forkCount: 2,
          forkVerts: 4,
          subTwigsPerFork: 0,
          radialSegs: 4,
          forkLengthScale: 0.78,
        }),
        nodeIdx: wi % nodeCount,
        ang: (wi / whiskerCount) * Math.PI * 2,
      });
    }

    let lastArcBucket = -1;
    let lastRewireBucket = -1;
    let emitAcc = 0;
    const casterCenter = new THREE.Vector3(to.x, groundAtTo + 0.65, to.z);
    const whiskerEnd = new THREE.Vector3();

    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        const intro = Math.min(1, p / 0.1);
        const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
        const env = intro * fade;
        const flick = 0.7 + 0.3 * Math.sin(age * spec.flickerHz * 3.8 + ctx.castSeed * 13);
        coreMat.opacity = env * 0.96 * flick;
        haloMat.opacity = env * 0.58 * flick;
        accentMat.opacity = env * 0.62 * flick;

        if (!isTerrainGrid) {
          const stepDt = Math.min(0.05, Math.max(0.001, dt));
          for (let i = 0; i < nodes.length; i++) {
            const nd = nodes[i];
            const ax = Math.sin(age * 4.3 + nd.seed) * 6.5 + Math.cos(age * 7.1 + i * 2.1) * 4.2;
            const az = Math.cos(age * 3.9 + nd.seed * 1.3) * 6.5 + Math.sin(age * 6.7 + i * 1.9) * 4.2;
            const ay = Math.sin(age * 5.2 + nd.seed * 0.7) * 3.2;

            const dx = nd.pos.x - to.x;
            const dz = nd.pos.z - to.z;
            const dist = Math.hypot(dx, dz);
            let pullX = 0;
            let pullZ = 0;
            if (dist > maxFieldR) {
              const over = (dist - maxFieldR) / Math.max(0.1, dist);
              pullX = -dx * over * 14.0;
              pullZ = -dz * over * 14.0;
            } else if (dist < 0.75 * clampedScale && dist > 0.01) {
              pullX = (dx / dist) * 5.0;
              pullZ = (dz / dist) * 5.0;
            }

            nd.vel.x = (nd.vel.x + (ax + pullX) * stepDt) * 0.94;
            nd.vel.y = (nd.vel.y + ay * stepDt) * 0.91;
            nd.vel.z = (nd.vel.z + (az + pullZ) * stepDt) * 0.94;
            nd.pos.addScaledVector(nd.vel, stepDt);
            const minY = groundAtTo + 0.22;
            const maxY = groundAtTo + 2.25 * clampedScale;
            if (nd.pos.y < minY) {
              nd.pos.y = minY;
              nd.vel.y = Math.abs(nd.vel.y) * 0.7;
            } else if (nd.pos.y > maxY) {
              nd.pos.y = maxY;
              nd.vel.y = -Math.abs(nd.vel.y) * 0.7;
            }
            nd.mesh.position.copy(nd.pos);
            nd.mesh.scale.setScalar((0.2 + 0.14 * Math.sin(age * 16 + i)) * clampedScale * env);
          }
        } else {
          for (let i = 0; i < nodes.length; i++) {
            const nd = nodes[i];
            nd.mesh.position.set(nd.pos.x, nd.pos.y + Math.sin(age * 5.5 + i) * 0.08, nd.pos.z);
            nd.mesh.scale.setScalar((0.24 + 0.1 * Math.sin(age * 10 + i)) * clampedScale * env);
          }
        }

        const rewireBucket = Math.floor(age * 6.5);
        if (!isTerrainGrid && rewireBucket !== lastRewireBucket) {
          lastRewireBucket = rewireBucket;
          for (let i = 0; i < arcs.length; i++) {
            if (i < 3) {
              arcs[i].nodeA = -1;
              arcs[i].nodeB = (rewireBucket + i * 4) % nodeCount;
            } else {
              const aIdx = (i - 3) % nodeCount;
              let bestB = (aIdx + 1) % nodeCount;
              let bestD = Infinity;
              for (let j = 0; j < nodeCount; j++) {
                if (j === aIdx) continue;
                const d = nodes[aIdx].pos.distanceToSquared(nodes[j].pos);
                const jitterBias = 0.75 + 0.5 * Math.abs(Math.sin(rewireBucket * 3.1 + aIdx * 1.7 + j * 2.9));
                if (d * jitterBias < bestD) {
                  bestD = d * jitterBias;
                  bestB = j;
                }
              }
              arcs[i].nodeA = aIdx;
              arcs[i].nodeB = bestB;
            }
          }
        }

        const arcBucket = Math.floor(age * Math.min(14, spec.flickerHz * 0.7));
        if (arcBucket !== lastArcBucket) {
          lastArcBucket = arcBucket;
          const baseCoreR = 0.068 * spec.thickness * clampedScale * eSize;
          const jagAmp = 0.48 * spec.jaggedness * clampedScale;
          casterCenter.set(to.x, groundAtTo + 0.65, to.z);
          for (let i = 0; i < arcs.length; i++) {
            const ar = arcs[i];
            const show = env > 0.05;
            ar.coreMesh.visible = show;
            ar.haloMesh.visible = show;
            if (!show) continue;
            const pStart = ar.nodeA < 0 ? casterCenter : nodes[ar.nodeA].pos;
            const pEnd = nodes[ar.nodeB].pos;
            writeFractalLightningBolt(ar.pts, ar.coreR, ar.haloR, pStart, pEnd, {
              seed: arcBucket * 2.3 + i * 3.7,
              baseCoreRadius: baseCoreR,
              haloRatio: spec.haloRatio,
              jaggedAmp: jagAmp,
              taperMode: 'filament',
              tremorPhase: age,
            });
            ctx.updateBoltGeo(ar.coreGeo, ar.pts, ar.coreR, 4);
            ctx.updateBoltGeo(ar.haloGeo, ar.pts, ar.haloR, 4);
          }

          for (let wi = 0; wi < whiskerTrees.length; wi++) {
            const w = whiskerTrees[wi];
            const show = env > 0.05;
            w.tree.setVisible(show);
            if (!show) continue;
            const nd = nodes[(w.nodeIdx + arcBucket) % nodeCount];
            const wa = w.ang + arcBucket * 0.95;
            const wLen = (isTerrainGrid ? 1.15 : 1.45) * clampedScale;
            whiskerEnd.set(
              nd.pos.x + Math.cos(wa) * wLen,
              nd.pos.y + (isTerrainGrid ? 0.65 : Math.sin(arcBucket * 1.7 + wi) * 0.75) * clampedScale,
              nd.pos.z + Math.sin(wa) * wLen,
            );
            w.tree.rebuild(nd.pos, whiskerEnd, {
              seed: arcBucket * 3.1 + wi * 6.3,
              baseCoreRadius: baseCoreR * 0.72,
              haloRatio: spec.haloRatio,
              jaggedAmp: jagAmp * 0.75,
              taperMode: 'outward',
              tremorPhase: age,
              sampleGroundY: ctx.sampleGroundY,
            });
          }
        }

        emitAcc += dt;
        if (p < 0.85 && emitAcc >= 0.09) {
          emitAcc = 0;
          const pick = nodes[Math.floor(Math.random() * nodes.length)];
          particles.spawnBurst({
            x: pick.pos.x + group.position.x,
            y: pick.pos.y + group.position.y,
            z: pick.pos.z + group.position.z,
            kind: PARTICLE_KIND.ELECTRIC,
            count: 3,
            speedMin: 1.8,
            speedMax: 5.5,
            upBias: 1.6,
            spread: 1.4,
            radiusMin: 0.05,
            radiusMax: 0.1,
            lifeMin: 0.3,
            lifeMax: 0.7,
            palette: [spec.coreHex, spec.haloHex, spec.accentHex],
          });
        }

        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x + group.position.x, groundAtTo + group.position.y + 1.4, to.z + group.position.z);
          ctx.lights[lightIndex].intensity = env * (2.6 + flick * 1.4) * clampedScale;
        }
      },
    };
  }

  // A3. ELECTRIC PLASMA BALL WITH BRANCHING LIGHTNING WHIPS (`zap_cannon`, `electro_ball`, `fusion_bolt`)
  if (sub === 'electric_ball_arc') {
    const spec = styleProfile.electricArc ?? {
      thickness: 0.95,
      haloRatio: 2.2,
      jaggedness: 1.25,
      coreHex: 0xffffff,
      haloHex: 0xffe438,
      accentHex: 0x1c7ed6,
      flickerHz: 16,
      motif: 'ball_corona' as const,
    };
    const isSmallFast = spec.thickness < 0.8;
    const duration = (isSmallFast ? 1.15 : 1.62) * styleProfile.durationScale;
    const flightEnd = isSmallFast ? 0.42 : 0.56;
    const clampedScale = Math.min(2.0, scaleBoost);

    const orbMats = createPixelOrbPaletteMats(ctx.makeBasicMat, ctx.makeLambertMat, spec.coreHex, spec.haloHex, spec.accentHex, 0x1e293b);
    const orbCluster = createPixelOrbCluster(group, geos.microOrbGeo, orbMats, {
      beadCount: isSmallFast ? 6 : 10,
      tailCount: isSmallFast ? 4 : 6,
      clusterRadius: isSmallFast ? 0.28 : 0.46,
      beadSize: isSmallFast ? 0.52 : 0.82,
    });
    const coreMat = ctx.makeBasicMat(spec.coreHex, 0.98, true);
    const haloMat = ctx.makeBasicMat(spec.haloHex, 0.62, true);
    const accentMat = ctx.makeBasicMat(spec.accentHex, 0.54, true);

    const coronaArcCount = Math.max(2, Math.min(16, Math.round((isSmallFast ? 5 : 7) * eCount)));
    const coronaTrees: { tree: BranchingLightningTree3D; ang: number; elev: number }[] = [];
    for (let i = 0; i < coronaArcCount; i++) {
      coronaTrees.push({
        tree: createBranchingLightningTree3D({
          group,
          allocBoltGeo: ctx.allocBoltGeo,
          updateBoltGeo: ctx.updateBoltGeo,
          coreMat,
          haloMat: i % 2 === 0 ? haloMat : accentMat,
          accentMat: i % 2 === 0 ? accentMat : haloMat,
          trunkVerts: 9,
          forkCount: 2,
          forkVerts: 5,
          subTwigsPerFork: isSmallFast ? 0 : 1,
          twigVerts: 4,
          radialSegs: 5,
          forkLengthScale: 0.9,
        }),
        ang: (i / coronaArcCount) * Math.PI * 2,
        elev: rnd(-0.6, 0.7),
      });
    }

    let boomFired = false;
    let lastBucket = -1;
    const curPos = new THREE.Vector3();
    const sPt = new THREE.Vector3();
    const ePt = new THREE.Vector3();

    return {
      duration,
      lightIndex,
      update: (_dt, age, p) => {
        const fade = p > 0.76 ? Math.max(0, 1 - (p - 0.76) / 0.24) : 1;
        const flick = 0.74 + 0.26 * Math.sin(age * spec.flickerHz * 4.0);
        orbMats.setFade(p < flightEnd + 0.08 ? 1 : fade);
        coreMat.opacity = fade * 0.96 * flick;
        haloMat.opacity = fade * 0.62 * flick;
        accentMat.opacity = fade * 0.54 * flick;

        const inFlight = p < flightEnd;
        const fp = Math.min(1, p / flightEnd);
        curPos.lerpVectors(muzzle, to, smooth01(fp));
        if (inFlight) {
          curPos.y += Math.sin(fp * Math.PI) * (isSmallFast ? 0.65 : 1.15) * clampedScale;
        } else {
          curPos.set(to.x, groundAtTo + 0.7, to.z);
        }

        const ballScale = (isSmallFast ? 0.72 : 1.25) * clampedScale * eSize * (inFlight ? 0.7 + fp * 0.45 : Math.max(0.15, (1 - (p - flightEnd) / (1 - flightEnd)) * 1.45));
        orbCluster.root.position.copy(curPos);
        orbCluster.root.visible = p < flightEnd + 0.24;
        orbCluster.update(age * 2.2, ballScale, -dirX, 0, -dirZ, inFlight ? 1.8 : 0.2);

        if (!inFlight && !boomFired) {
          boomFired = true;
          ctx.addShake(isSmallFast ? 0.36 : 0.72);
          ctx.addFovPunch(isSmallFast ? 0.22 : 0.48);
          particles.spawnBurst({
            x: to.x,
            y: groundAtTo + 0.55,
            z: to.z,
            kind: PARTICLE_KIND.ELECTRIC,
            count: isSmallFast ? 16 : 30,
            speedMin: 4.5,
            speedMax: 13.5,
            upBias: 3.8,
            spread: 2.0,
            radiusMin: 0.07,
            radiusMax: 0.16,
            lifeMin: 0.45,
            lifeMax: 1.15,
            palette: [spec.coreHex, spec.haloHex, spec.accentHex],
          });
        }

        const cadenceHz = Math.max(7, Math.min(12, spec.flickerHz * 0.62));
        const bucket = Math.floor(age * cadenceHz);
        if (bucket !== lastBucket) {
          lastBucket = bucket;
          const baseCoreR = 0.072 * spec.thickness * clampedScale * eSize;
          const jagAmp = 0.68 * spec.jaggedness * clampedScale;
          for (let i = 0; i < coronaTrees.length; i++) {
            const ca = coronaTrees[i];
            const show = fade > 0.04;
            ca.tree.setVisible(show);
            if (!show) continue;
            const ang = ca.ang + bucket * 0.55;
            sPt.copy(curPos);
            if (inFlight && i < 2) {
              const gx = curPos.x + Math.cos(ang) * 1.25 * clampedScale;
              const gz = curPos.z + Math.sin(ang) * 1.25 * clampedScale;
              ePt.set(gx, ctx.sampleGroundY(gx, gz) + 0.12, gz);
            } else {
              const reach = (inFlight ? (isSmallFast ? 1.3 : 2.1) : (isSmallFast ? 2.6 : 4.5) * easeOutCubic(Math.min(1, (p - flightEnd) * 3.0))) * clampedScale;
              ePt.set(
                curPos.x + Math.cos(ang) * reach,
                Math.max(groundAtTo + 0.14, curPos.y + Math.sin(ca.elev + bucket * 0.4) * reach * (inFlight ? 0.6 : 0.42)),
                curPos.z + Math.sin(ang) * reach,
              );
            }
            ca.tree.rebuild(sPt, ePt, {
              seed: bucket * 2.7 + i * 4.9 + ctx.castSeed,
              baseCoreRadius: baseCoreR,
              haloRatio: spec.haloRatio,
              jaggedAmp: jagAmp,
              taperMode: 'outward',
              tremorPhase: age,
              sampleGroundY: ctx.sampleGroundY,
            });
          }
        }

        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.copy(curPos);
          ctx.lights[lightIndex].intensity = fade * (3.4 + flick * 1.8) * clampedScale;
        }
      },
    };
  }

  // A4. HAMMER-FREE CRUSHING SEISMIC STOMP / BODY SLAM / ICICLE CRASH (`bulldoze` 重踏, `body_slam` 泰山压顶,
  //     `high_horsepower` 十万马力, `headlong_rush` 突飞猛扑, `supercell_slam` 闪电强袭, `icicle_crash` 冰柱坠击...)
  if (sub === 'seismic_stomp') {
    const duration = 1.48 * styleProfile.durationScale;
    const isIcicle = ctx.skillId.toLowerCase() === 'icicle_crash';
    const clampedScale = Math.min(2.0, scaleBoost);

    const dustMat = ctx.makeElementalStreamMat({
      mode: 5,
      coreHex: 0xffffff,
      midHex: colBright,
      deepHex: colDeep,
      wobble: 0.075,
      additive: true,
      opacity: 0.88,
    });
    const innerRingMat = ctx.makeBasicMat(colBright, 0.85, true);
    const debrisMat = ctx.makeLambertMat(colMid, colBright, 0.32, 0.96);

    const outerSkirt = new THREE.Mesh(geos.raggedBandGeo, dustMat);
    outerSkirt.position.set(to.x, groundAtTo + 0.14, to.z);
    outerSkirt.visible = false;

    const innerSkirt = new THREE.Mesh(geos.raggedBandGeo, innerRingMat);
    innerSkirt.position.set(to.x, groundAtTo + 0.22, to.z);
    innerSkirt.visible = false;

    // Downward kinetic compression rings (or falling ice stalactites for `icicle_crash`!)
    const dropCount = Math.max(1, Math.min(14, Math.round(3 * eCount)));
    const dropMeshes: { mesh: THREE.Mesh; ox: number; oz: number; h0: number; sc: number }[] = [];
    for (let i = 0; i < dropCount; i++) {
      const m = new THREE.Mesh(isIcicle ? geos.spikeGeo : geos.raggedBandGeo, isIcicle ? debrisMat : innerRingMat);
      if (isIcicle) m.rotation.x = Math.PI;
      m.visible = false;
      group.add(m);
      const a = (i / Math.max(1, dropCount)) * Math.PI * 2 + ctx.castSeed;
      const r = i === 0 ? 0 : (0.85 + Math.floor(i / 4) * 0.55) * clampedScale * eSpread;
      dropMeshes.push({
        mesh: m,
        ox: Math.cos(a) * r,
        oz: Math.sin(a) * r,
        h0: (4.4 + (i % 4) * 0.9) * clampedScale,
        sc: (i === 0 ? 1.15 : 0.82) * clampedScale * eSize,
      });
    }

    // Radial erupting ground-shock spikes bursting outward on stomp impact!
    const spikeCount = Math.max(4, Math.min(20, Math.round(8 * eCount)));
    const radialSpikes: { mesh: THREE.Mesh; ang: number; reach: number; sc: number }[] = [];
    for (let i = 0; i < spikeCount; i++) {
      const sm = new THREE.Mesh(geos.rockSlabGeo, debrisMat);
      sm.visible = false;
      group.add(sm);
      radialSpikes.push({
        mesh: sm,
        ang: (i / spikeCount) * Math.PI * 2 + rnd(-0.18, 0.18),
        reach: rnd(1.8, 3.6) * clampedScale * eSpread,
        sc: rnd(0.42, 0.78) * clampedScale * eSize,
      });
    }

    group.add(outerSkirt, innerSkirt);
    let slammed = false;

    return {
      duration,
      lightIndex,
      update: (_dt, age, p) => {
        const fade = p > 0.68 ? Math.max(0, 1 - (p - 0.68) / 0.32) : 1;
        ctx.syncStreamMat(dustMat, age * 2.1, fade * 0.88);
        innerRingMat.opacity = fade * 0.82;
        debrisMat.opacity = fade * 0.95;

        if (p < 0.28) {
          const dp = smooth01(p / 0.28);
          for (let i = 0; i < dropMeshes.length; i++) {
            const d = dropMeshes[i];
            d.mesh.visible = true;
            d.mesh.position.set(to.x + d.ox, THREE.MathUtils.lerp(groundAtTo + d.h0, groundAtTo + 0.55, dp), to.z + d.oz);
            if (isIcicle) {
              d.mesh.scale.set(0.45 * d.sc, 1.85 * d.sc, 0.45 * d.sc);
            } else {
              const r = (1.6 - dp * 0.75) * d.sc;
              d.mesh.scale.set(r, 0.45 * d.sc, r);
            }
          }
          ctx.addFovPunch(-0.14 * dp);
        } else {
          if (!slammed) {
            slammed = true;
            ctx.addShake(0.72);
            ctx.addFovPunch(0.56);
            particles.spawnBurst({
              x: to.x,
              y: groundAtTo + 0.42,
              z: to.z,
              kind: isIcicle ? PARTICLE_KIND.ICE : pKind,
              count: 26,
              speedMin: 4.8,
              speedMax: 13.5,
              upBias: 3.6,
              spread: 2.0,
              radiusMin: 0.09,
              radiusMax: 0.2,
              lifeMin: 0.7,
              lifeMax: 1.65,
              palette: [0xffffff, colBright, colMid, colDeep],
            });
          }

          const bp = Math.min(1, (p - 0.28) / 0.7);
          const ep = easeOutCubic(bp);
          for (const d of dropMeshes) {
            d.mesh.visible = isIcicle && bp < 0.52;
            if (d.mesh.visible) {
              d.mesh.position.set(to.x + d.ox, groundAtTo + 0.45, to.z + d.oz);
              d.mesh.scale.setScalar(d.sc * (1 - bp * 1.4));
            }
          }

          outerSkirt.visible = bp < 1;
          outerSkirt.rotation.y = yaw + age * 1.8;
          outerSkirt.scale.set((0.85 + ep * 4.2) * clampedScale, (0.75 + Math.sin(bp * Math.PI) * 1.35) * clampedScale, (0.85 + ep * 3.9) * clampedScale);

          innerSkirt.visible = bp < 0.72;
          const ip = easeOutCubic(Math.min(1, bp / 0.72));
          innerSkirt.rotation.y = yaw - age * 2.6;
          innerSkirt.scale.set((0.6 + ip * 2.8) * clampedScale, (0.55 + Math.sin(ip * Math.PI) * 0.95) * clampedScale, (0.6 + ip * 2.8) * clampedScale);

          for (let i = 0; i < radialSpikes.length; i++) {
            const rs = radialSpikes[i];
            const show = bp < 0.85;
            rs.mesh.visible = show;
            if (!show) continue;
            const r = 0.45 + ep * rs.reach;
            const lift = Math.sin(Math.min(1, bp / 0.85) * Math.PI) * 0.95 * clampedScale;
            rs.mesh.position.set(to.x + Math.cos(rs.ang) * r, groundAtTo + 0.12 + lift * 0.45, to.z + Math.sin(rs.ang) * r);
            rs.mesh.rotation.set(0.45, -rs.ang, 0.32);
            rs.mesh.scale.set(rs.sc * 0.75, rs.sc * (0.45 + lift * 0.8), rs.sc * 0.65);
          }
        }

        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.8, to.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.9 * clampedScale;
        }
      },
    };
  }

  // A. FIRE BLAST — Giant Blazing 5-Arm Kanji 「大」 sculpted from boiling SMALL flame orbs (ZERO rigid pipes!)
  if (sub === 'fire_blast_kanji') {
    const duration = 1.9 * styleProfile.durationScale;
    const orbMats = createPixelOrbPaletteMats(ctx.makeBasicMat, ctx.makeLambertMat, 0xfff8c5, 0xff6b1a, 0xc92a2a, 0x3b1d1d);
    const kanjiGroup = new THREE.Group();
    const armAngles = [0, Math.PI * 0.42, -Math.PI * 0.42, Math.PI * 0.78, -Math.PI * 0.78];
    const strokeBeads: { mesh: THREE.Mesh; basePos: THREE.Vector3; baseR: number; ph: number }[] = [];
    for (let i = 0; i < armAngles.length; i++) {
      const ang = armAngles[i];
      const steps = i === 0 ? 4 : 5;
      const len = i === 0 ? 1.25 : 1.72;
      for (let k = 0; k < steps; k++) {
        const u = k / Math.max(1, steps - 1);
        const mat = u < 0.35 ? orbMats.coreMat : u < 0.75 ? orbMats.midMat : orbMats.deepMat;
        const m = new THREE.Mesh(geos.microOrbGeo, mat);
        const d = u * len;
        const bx = -Math.sin(ang) * d;
        const by = Math.cos(ang) * d;
        const basePos = new THREE.Vector3(bx, by, rnd(-0.12, 0.12));
        m.position.copy(basePos);
        kanjiGroup.add(m);
        strokeBeads.push({ mesh: m, basePos, baseR: (1.05 - u * 0.48) * rnd(0.88, 1.12), ph: rnd(0, Math.PI * 2) });
      }
    }
    const burstPuffs: { mesh: THREE.Mesh; a: number; r: number; h: number }[] = [];
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(geos.microOrbGeo, i % 3 === 0 ? orbMats.coreMat : i % 3 === 1 ? orbMats.midMat : orbMats.deepMat);
      m.visible = false;
      group.add(m);
      burstPuffs.push({ mesh: m, a: (i / 12) * Math.PI * 2 + rnd(-0.2, 0.2), r: rnd(1.4, 3.0) * scaleBoost, h: rnd(0.4, 1.8) * scaleBoost });
    }
    group.add(kanjiGroup);
    let detonated = false;
    let emitAcc = 0;

    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        const fade = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
        orbMats.setFade(fade);

        const travelP = Math.min(1, p / 0.42);
        const ts = smooth01(travelP);
        kanjiGroup.position.lerpVectors(muzzle, to, ts);
        kanjiGroup.position.y = Math.max(kanjiGroup.position.y, groundAtTo + 1.15 * scaleBoost);
        kanjiGroup.rotation.set(Math.PI * 0.22 * (1 - ts) + Math.PI * 0.46 * ts, yaw, Math.sin(age * 9) * 0.08);
        const kSc = (0.45 + ts * 1.1 + Math.max(0, p - 0.42) * 0.55) * scaleBoost * fade;
        kanjiGroup.scale.setScalar(kSc);
        for (const sb of strokeBeads) {
          const pulse = sb.baseR * (0.85 + 0.22 * Math.sin(age * 16 + sb.ph));
          sb.mesh.position.set(sb.basePos.x, sb.basePos.y, sb.basePos.z + Math.sin(age * 13 + sb.ph) * 0.09);
          sb.mesh.scale.setScalar(pulse);
        }

        if (travelP >= 1 && !detonated) {
          detonated = true;
          ctx.addShake(0.54);
          ctx.addFovPunch(0.45);
          particles.spawnBurst({
            x: to.x,
            y: groundAtTo + 0.65,
            z: to.z,
            kind: PARTICLE_KIND.FIRE,
            count: 24,
            speedMin: 3.5,
            speedMax: 10.5,
            upBias: 4.2,
            spread: 1.8,
            radiusMin: 0.12,
            radiusMax: 0.24,
            lifeMin: 0.85,
            lifeMax: 1.7,
            palette: [0xfff8c5, 0xff922b, 0xe8590c, 0xc92a2a],
          });
        }
        if (p >= 0.38) {
          const bp = Math.min(1, (p - 0.38) / 0.6);
          const bs = easeOutCubic(bp);
          const env = Math.sin(bp * Math.PI);
          for (const pf of burstPuffs) {
            pf.mesh.visible = env > 0.05;
            pf.mesh.position.set(to.x + Math.cos(pf.a + age * 1.2) * pf.r * bs, groundAtTo + 0.25 + pf.h * bp, to.z + Math.sin(pf.a + age * 1.2) * pf.r * bs);
            pf.mesh.scale.setScalar(0.95 * scaleBoost * env);
          }
        }
        emitAcc += dt;
        if (p < 0.82 && emitAcc >= 0.06) {
          emitAcc = 0;
          particles.spawnBurst({
            x: kanjiGroup.position.x + rnd(-0.8, 0.8),
            y: kanjiGroup.position.y,
            z: kanjiGroup.position.z + rnd(-0.8, 0.8),
            kind: PARTICLE_KIND.FIRE,
            count: 4,
            speedMin: 1.5,
            speedMax: 4.5,
            upBias: 3.5,
            spread: 1.1,
            radiusMin: 0.1,
            radiusMax: 0.2,
            lifeMin: 0.65,
            lifeMax: 1.3,
            palette: [0xfff3b0, 0xff7b1c, 0xd9480f],
          });
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.copy(kanjiGroup.position).setY(kanjiGroup.position.y + 1.0);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 4.5 * scaleBoost;
        }
      },
    };
  }

  // B. VOLCANIC ERUPTION (`eruption`, `magma_drift`) — Billowing small-orb magma geyser + raining lava bombs!
  if (sub === 'volcanic_eruption') {
    const duration = 2.2 * styleProfile.durationScale;
    const orbMats = createPixelOrbPaletteMats(ctx.makeBasicMat, ctx.makeLambertMat, 0xfff3b0, 0xff5400, 0x991b1b, 0x2f252b);
    const bombMat = ctx.makeLambertMat(0x3f1d1d, 0xff5400, 0.9);
    const plume = createPixelFlameColumn(group, geos.microOrbGeo, orbMats, { puffCount: 24, includeSmokeTips: true, riseSpeed: 1.65 });
    plume.root.position.set(to.x, groundAtTo + 0.05, to.z);

    const bombs: { mesh: THREE.Mesh; tx: number; tz: number; peakH: number; delay: number; sc: number; landed: boolean }[] = [];
    const bombCount = Math.max(4, Math.min(32, Math.round(rnd(10, 15) * eCount)));
    for (let i = 0; i < bombCount; i++) {
      const bm = new THREE.Mesh(geos.rockSlabGeo, bombMat);
      bm.visible = false;
      group.add(bm);
      const a = rnd(0, Math.PI * 2);
      const rr = rnd(1.1, 4.4) * scaleBoost * eSpread;
      bombs.push({
        mesh: bm,
        tx: to.x + Math.cos(a) * rr,
        tz: to.z + Math.sin(a) * rr,
        peakH: rnd(4.2, 8.2) * Math.min(1.6, scaleBoost),
        delay: Math.min(0.45, rnd(0.08, 0.42) * eSpread),
        sc: rnd(0.24, 0.48) * scaleBoost * eSize,
        landed: false,
      });
    }

    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        const fade = p > 0.74 ? Math.max(0, 1 - (p - 0.74) / 0.26) : 1;
        const env = Math.sin(p * Math.PI);
        orbMats.setFade(fade);
        plume.update(age, 5.4 * Math.min(1.5, scaleBoost), 1.15 * scaleBoost, env, ctx.castSpinSign);

        for (const b of bombs) {
          const bp = (p - b.delay) / 0.56;
          if (bp >= 0 && bp <= 1) {
            b.mesh.visible = true;
            const x = THREE.MathUtils.lerp(to.x, b.tx, bp);
            const z = THREE.MathUtils.lerp(to.z, b.tz, bp);
            const y = groundAtTo + 0.35 + Math.sin(bp * Math.PI) * b.peakH;
            b.mesh.position.set(x, y, z);
            b.mesh.rotation.x += dt * 7;
            b.mesh.rotation.z += dt * 5;
            b.mesh.scale.setScalar(b.sc);
          } else {
            b.mesh.visible = false;
            if (bp > 1 && !b.landed) {
              b.landed = true;
              ctx.addShake(0.32);
              particles.spawnBurst({
                x: b.tx,
                y: ctx.sampleGroundY(b.tx, b.tz) + 0.3,
                z: b.tz,
                kind: PARTICLE_KIND.FIRE,
                count: 6,
                speedMin: 2.0,
                speedMax: 6.5,
                upBias: 3.4,
                spread: 1.0,
                radiusMin: 0.1,
                radiusMax: 0.2,
                lifeMin: 0.7,
                lifeMax: 1.4,
                palette: [0xfff3b0, 0xff6b1a, 0x991b1b],
              });
            }
          }
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 2.8, to.z);
          ctx.lights[lightIndex].intensity = env * 4.8 * scaleBoost;
        }
      },
    };
  }

  // C. GOLD COIN RAIN (`make_it_rain`, `pay_day`) — Glittering spinning cascade of golden coins!
  if (sub === 'gold_coin_rain') {
    const duration = 2.05 * styleProfile.durationScale;
    const coinMat = ctx.makeGlossyMat
      ? ctx.makeGlossyMat(0xffd43b, 0xf59f00, 0.56, 135, 0xfff9db, 1.0)
      : ctx.makeLambertMat(0xffd43b, 0xf59f00, 0.72);
    const glintMat = ctx.makeBasicMat(0xfff9db, 0.95, true);
    const coinCount = Math.max(8, Math.min(96, Math.round(rnd(32, 42) * eCount)));
    const coins: { mesh: THREE.Mesh; tx: number; tz: number; arcH: number; delay: number; spinX: number; spinY: number; sc: number; bounced: boolean }[] = [];
    for (let i = 0; i < coinCount; i++) {
      const cm = new THREE.Mesh(geos.unitCylGeo, i % 4 === 0 ? glintMat : coinMat);
      cm.visible = false;
      group.add(cm);
      const a = rnd(0, Math.PI * 2);
      const rr = Math.pow(Math.random(), 0.7) * rnd(0.5, 3.6) * scaleBoost * eSpread;
      coins.push({
        mesh: cm,
        tx: to.x + Math.cos(a) * rr,
        tz: to.z + Math.sin(a) * rr,
        arcH: rnd(2.2, 4.9) * Math.min(1.6, scaleBoost),
        delay: Math.min(0.45, rnd(0, 0.45) * eSpread),
        spinX: rnd(11, 20),
        spinY: rnd(9, 17),
        sc: rnd(0.14, 0.24) * scaleBoost * eSize,
        bounced: false,
      });
    }

    return {
      duration,
      lightIndex,
      update: (dt, _age, p) => {
        const fade = p > 0.76 ? Math.max(0, 1 - (p - 0.76) / 0.24) : 1;
        coinMat.opacity = fade;
        glintMat.opacity = fade * 0.95;

        for (const c of coins) {
          const cp = (p - c.delay) / 0.56;
          if (cp >= 0 && cp <= 1.2) {
            c.mesh.visible = fade > 0.05;
            const fly = Math.min(1, cp);
            const bounce = cp > 1 ? Math.abs(Math.sin((cp - 1) * Math.PI * 4)) * 0.65 * (1.2 - cp) * 5 : 0;
            const gy = ctx.sampleGroundY(c.tx, c.tz);
            c.mesh.position.set(
              THREE.MathUtils.lerp(muzzle.x, c.tx, fly),
              THREE.MathUtils.lerp(muzzle.y + 0.3, gy + 0.14, fly) + Math.sin(fly * Math.PI) * c.arcH + bounce,
              THREE.MathUtils.lerp(muzzle.z, c.tz, fly),
            );
            c.mesh.rotation.x += dt * c.spinX;
            c.mesh.rotation.y += dt * c.spinY;
            c.mesh.scale.set(c.sc, c.sc * 0.16, c.sc);
            if (fly >= 1 && !c.bounced) {
              c.bounced = true;
              particles.spawnBurst({
                x: c.tx,
                y: gy + 0.25,
                z: c.tz,
                kind: PARTICLE_KIND.ENERGY,
                count: 2,
                speedMin: 1.5,
                speedMax: 4.5,
                upBias: 2.6,
                spread: 0.8,
                radiusMin: 0.07,
                radiusMax: 0.13,
                lifeMin: 0.45,
                lifeMax: 0.9,
                palette: [0xffffff, 0xfff3bf, 0xffd43b],
              });
            }
          } else {
            c.mesh.visible = false;
          }
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 2.0, to.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.8 * scaleBoost;
        }
      },
    };
  }

  // D. OVERHEAD ANVIL / TIMBER SLAM — STRICTLY genuine hammer / club moves (`gigaton_hammer`, `ice_hammer`, `crabhammer`, `dragon_hammer`, `hammer_arm`, `bone_club`, `shadow_bone`, `wood_hammer`, `ivy_cudgel`)
  if (sub === 'anvil_slam' || sub === 'timber_smash') {
    const duration = 1.56 * styleProfile.durationScale;
    const isTimber = sub === 'timber_smash';
    const isBone = ctx.skillId.toLowerCase() === 'bone_club' || ctx.skillId.toLowerCase() === 'shadow_bone';
    const headMat = ctx.makeLambertMat(
      isTimber ? 0x7c5c44 : isBone ? 0xf5efe6 : colMid,
      isTimber ? 0x2b8a3e : colBright,
      0.38,
    );
    const handleMat = ctx.makeLambertMat(isTimber ? 0x379944 : isBone ? 0xd6ccc2 : 0x7c5c44, 0x1e293b, 0.14);
    const dustMat = ctx.makeElementalStreamMat({
      mode: 5,
      coreHex: 0xffffff,
      midHex: colBright,
      deepHex: colDeep,
      wobble: 0.07,
      additive: true,
      opacity: 0.88,
    });

    const slamGroup = new THREE.Group();
    const headMesh = new THREE.Mesh(isTimber ? geos.taperedCylGeo : geos.rockSlabGeo, headMat);
    headMesh.scale.set(isTimber ? 0.72 : isBone ? 0.65 : 1.15, isTimber ? 1.85 : isBone ? 1.55 : 0.82, isTimber ? 0.72 : isBone ? 0.65 : 0.85);
    if (isTimber) headMesh.rotation.z = Math.PI * 0.5;
    const shaft = new THREE.Mesh(geos.unitCylGeo, handleMat);
    shaft.position.y = 0.88;
    shaft.scale.set(0.14, 1.45, 0.14);
    slamGroup.add(headMesh, shaft);
    const impactSkirt = new THREE.Mesh(geos.raggedBandGeo, dustMat);
    impactSkirt.position.set(to.x, groundAtTo + 0.16, to.z);
    impactSkirt.visible = false;
    group.add(slamGroup, impactSkirt);

    let slammed = false;
    const startH = 5.4 * Math.min(1.6, scaleBoost);

    return {
      duration,
      lightIndex,
      update: (_dt, age, p) => {
        const fade = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
        headMat.opacity = fade;
        handleMat.opacity = fade;
        ctx.syncStreamMat(dustMat, age * 1.9, fade * 0.88);

        if (p < 0.28) {
          // Loom & wind up high overhead!
          const wp = smooth01(p / 0.28);
          slamGroup.position.set(to.x, groundAtTo + startH * (0.75 + 0.25 * wp), to.z);
          slamGroup.rotation.set(-0.55 * wp, yaw, 0);
          slamGroup.scale.setScalar((0.35 + wp * 0.85) * scaleBoost * eSize);
          ctx.addFovPunch(-0.16 * wp);
        } else if (p < 0.44) {
          // Crushing vertical slam!
          const sp = smooth01((p - 0.28) / 0.16);
          slamGroup.position.set(to.x, THREE.MathUtils.lerp(groundAtTo + startH, groundAtTo + 0.65 * scaleBoost * eSize, sp), to.z);
          slamGroup.rotation.set(THREE.MathUtils.lerp(-0.55, 0.25, sp), yaw, 0);
          slamGroup.scale.setScalar(1.2 * scaleBoost * eSize);
          if (sp > 0.82 && !slammed) {
            slammed = true;
            ctx.addShake(0.76);
            ctx.addFovPunch(0.6);
            particles.spawnBurst({
              x: to.x,
              y: groundAtTo + 0.45,
              z: to.z,
              kind: isTimber ? PARTICLE_KIND.LEAF : PARTICLE_KIND.ROCK,
              count: 26,
              speedMin: 4.8,
              speedMax: 13.5,
              upBias: 3.8,
              spread: 2.0,
              radiusMin: 0.1,
              radiusMax: 0.22,
              lifeMin: 0.8,
              lifeMax: 1.8,
              palette: isTimber ? [0x6b4f35, 0x51cf66, 0x94d82d, 0xffe066] : [0xffffff, colBright, colMid, 0x64748b],
            });
          }
        } else {
          const bp = Math.min(1, (p - 0.42) / 0.56);
          slamGroup.position.set(to.x, groundAtTo + 0.65 * scaleBoost * eSize, to.z);
          slamGroup.scale.setScalar(1.2 * scaleBoost * eSize * (0.65 + 0.35 * fade));
          impactSkirt.visible = bp < 1;
          impactSkirt.rotation.y = yaw + age * 2.0;
          impactSkirt.scale.set((0.8 + easeOutCubic(bp) * 3.8) * scaleBoost, (0.9 + Math.sin(bp * Math.PI) * 1.5) * scaleBoost, (0.75 + easeOutCubic(bp) * 3.4) * scaleBoost);
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.8, to.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 4.2 * scaleBoost;
        }
      },
    };
  }

  // E. NUCLEAR EXPLOSION (`explosion`, `self_destruct`, `mind_blown`) — Small-orb boiling mushroom cloud + radial ring!
  if (sub === 'nuclear_explosion') {
    const duration = 2.4 * styleProfile.durationScale;
    const orbMats = createPixelOrbPaletteMats(ctx.makeBasicMat, ctx.makeLambertMat, 0xfff8dc, 0xff7b1c, 0xb91c1c, 0x3b2a26);
    const stem = createPixelFlameColumn(group, geos.microOrbGeo, orbMats, { puffCount: 20, includeSmokeTips: true, riseSpeed: 1.25 });
    stem.root.position.set(to.x, groundAtTo + 0.05, to.z);
    stem.root.visible = false;

    // Mushroom cap built from 14 boiling small round puffs (ZERO giant single sphere!)
    const capPuffs: { mesh: THREE.Mesh; a: number; rMul: number; yOff: number; sc: number }[] = [];
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(geos.microOrbGeo, i < 4 ? orbMats.coreMat : i < 9 ? orbMats.midMat : i < 12 ? orbMats.deepMat : orbMats.smokeMat);
      m.visible = false;
      group.add(m);
      capPuffs.push({
        mesh: m,
        a: i * 2.39996,
        rMul: i < 4 ? rnd(0.2, 0.75) : rnd(0.95, 1.85),
        yOff: i < 4 ? rnd(0.35, 0.75) : rnd(-0.2, 0.45),
        sc: i < 4 ? rnd(1.15, 1.55) : rnd(0.85, 1.35),
      });
    }
    const coreCluster = createPixelOrbCluster(group, geos.microOrbGeo, orbMats, { beadCount: 8, tailCount: 0, clusterRadius: 0.45, beadSize: 0.9 });
    coreCluster.root.position.set(to.x, groundAtTo + 1.15, to.z);

    const shockPuffs: { mesh: THREE.Mesh; a: number; sc: number }[] = [];
    for (let i = 0; i < 14; i++) {
      const sm = new THREE.Mesh(geos.microOrbGeo, i % 2 === 0 ? orbMats.midMat : orbMats.smokeMat);
      sm.visible = false;
      group.add(sm);
      shockPuffs.push({ mesh: sm, a: (i / 14) * Math.PI * 2 + rnd(-0.1, 0.1), sc: rnd(0.65, 1.1) });
    }
    let boomed = false;

    return {
      duration,
      lightIndex,
      update: (_dt, age, p) => {
        const fade = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
        orbMats.setFade(fade);

        if (p < 0.16) {
          const cp = smooth01(p / 0.16);
          coreCluster.root.visible = true;
          coreCluster.update(age, (0.45 + cp * 1.45) * scaleBoost);
          ctx.addFovPunch(-0.22 * (1 - cp));
        } else {
          if (!boomed) {
            boomed = true;
            ctx.addShake(1.1);
            ctx.addFovPunch(0.88);
            particles.spawnBurst({
              x: to.x,
              y: groundAtTo + 1.1,
              z: to.z,
              kind: PARTICLE_KIND.FIRE,
              count: 36,
              speedMin: 5.0,
              speedMax: 16.0,
              upBias: 5.5,
              spread: 2.6,
              radiusMin: 0.15,
              radiusMax: 0.34,
              lifeMin: 1.1,
              lifeMax: 2.3,
              palette: [0xffffff, 0xfff3bf, 0xff7b1c, 0xc92a2a, 0x292524],
            });
          }
          const bp = Math.min(1, (p - 0.16) / 0.84);
          const bs = easeOutCubic(bp);
          coreCluster.root.visible = bp < 0.32;
          if (coreCluster.root.visible) {
            coreCluster.update(age, (1.85 + bp * 1.2) * scaleBoost * (1 - bp / 0.32));
          }
          const stemH = (1.6 + bs * 4.8) * Math.min(1.5, scaleBoost);
          stem.update(age, stemH, 0.95 * scaleBoost, fade, ctx.castSpinSign);

          for (const cp of capPuffs) {
            cp.mesh.visible = fade > 0.04;
            const ang = cp.a + age * 0.75 * ctx.castSpinSign;
            const rr = cp.rMul * (0.75 + bs * 1.45) * scaleBoost;
            cp.mesh.position.set(to.x + Math.cos(ang) * rr, groundAtTo + stemH * 0.86 + cp.yOff * scaleBoost, to.z + Math.sin(ang) * rr);
            cp.mesh.scale.setScalar(cp.sc * (0.65 + bs * 0.85) * scaleBoost * fade);
          }
          for (const sp of shockPuffs) {
            sp.mesh.visible = bp < 0.86;
            const rr = (0.9 + bs * 4.8) * scaleBoost;
            sp.mesh.position.set(to.x + Math.cos(sp.a) * rr, groundAtTo + 0.38 * scaleBoost, to.z + Math.sin(sp.a) * rr);
            sp.mesh.scale.setScalar(sp.sc * Math.sin(Math.min(1, bp / 0.86) * Math.PI) * scaleBoost);
          }
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 3.0, to.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 5.5 * scaleBoost;
        }
      },
    };
  }

  // F. TRI-ELEMENT BEAM (`tri_attack`) — Intertwined Fire (orange), Ice (cyan), and Electric (gold) triple streams!
  if (sub === 'tri_element_beam') {
    const duration = 1.7 * styleProfile.durationScale;
    const triCols: readonly [number, number, number][] = [
      [0xfff3b0, 0xff6b1a, 0xc92a2a], // Fire
      [0xffffff, 0x66e8ff, 0x0284c7], // Ice
      [0xffffff, 0xffe066, 0xeab308], // Electric
    ];
    const beams: { mesh: THREE.Mesh; mat: THREE.Material; phase: number }[] = [];
    for (let i = 0; i < 3; i++) {
      const m = ctx.makeElementalStreamMat({
        mode: 4,
        coreHex: triCols[i][0],
        midHex: triCols[i][1],
        deepHex: triCols[i][2],
        wobble: 0.05,
        additive: true,
        opacity: 0.9,
      });
      const mesh = new THREE.Mesh(geos.beamTubeGeo, m);
      group.add(mesh);
      beams.push({ mesh, mat: m, phase: (i / 3) * Math.PI * 2 });
    }
    const burst = new THREE.Mesh(geos.raggedBandGeo, beams[0].mat);
    burst.position.set(to.x, groundAtTo + 0.35, to.z);
    group.add(burst);
    let emitAcc = 0;

    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        const fade = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
        const reach = smooth01(Math.min(1, p / 0.3));
        for (let i = 0; i < beams.length; i++) {
          const b = beams[i];
          ctx.syncStreamMat(b.mat, age * 2.2 + i, fade * 0.9);
          const ang = b.phase + age * 9.5;
          const off = 0.26 * scaleBoost * Math.sin(p * Math.PI);
          TMP_A.set(muzzle.x + perpX * Math.cos(ang) * off, muzzle.y + Math.sin(ang) * off, muzzle.z + perpZ * Math.cos(ang) * off);
          TMP_B.lerpVectors(TMP_A, to, reach);
          TMP_B.x -= perpX * Math.cos(ang) * off * 0.6;
          TMP_B.z -= perpZ * Math.cos(ang) * off * 0.6;
          ctx.orientSegmentBetween(b.mesh, TMP_A, TMP_B, 0.2 * scaleBoost * fade);
        }
        burst.visible = reach > 0.7 && fade > 0.05;
        burst.rotation.y = age * 4.0;
        burst.scale.set((0.7 + p * 2.4) * scaleBoost, 1.1 * scaleBoost * Math.sin(p * Math.PI), (0.7 + p * 2.4) * scaleBoost);

        emitAcc += dt;
        if (reach > 0.6 && p < 0.8 && emitAcc >= 0.065) {
          emitAcc = 0;
          particles.spawnBurst({
            x: to.x + rnd(-0.8, 0.8),
            y: groundAtTo + 0.75,
            z: to.z + rnd(-0.8, 0.8),
            kind: PARTICLE_KIND.ENERGY,
            count: 6,
            speedMin: 3.0,
            speedMax: 8.5,
            upBias: 2.8,
            spread: 1.4,
            radiusMin: 0.09,
            radiusMax: 0.17,
            lifeMin: 0.6,
            lifeMax: 1.3,
            palette: [0xff6b1a, 0x38bdf8, 0xffe066, 0xffffff],
          });
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.5, to.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.8 * scaleBoost;
        }
      },
    };
  }

  // G0. GLACIAL LANCE (`glacial_lance` 雪矛) — 3 sculpted faceted sapphire-cyan 3D ice javelins
  //     crystallizing in mid-air and impaling straight into the target (ZERO pure-white washed-out ribbon blob!)
  if (sub === 'drill_horn' && ctx.skillId.toLowerCase() === 'glacial_lance') {
    const duration = 1.68 * styleProfile.durationScale;
    const clampedScale = Math.min(2.0, scaleBoost);

    // Rich cel-lit glossy crystalline glacial materials (deep sapphire core + vibrant cyan blade edges + bright sunlit glints!)
    const lanceBodyMat = ctx.makeGlossyMat
      ? ctx.makeGlossyMat(0x228be6, 0x1c7ed6, 0.28, 112, 0xe8fbff, 0.96)
      : ctx.makeLambertMat(0x228be6, 0x1c7ed6, 0.34, 0.96);
    const lanceEdgeMat = ctx.makeGlossyMat
      ? ctx.makeGlossyMat(0x66e8ff, 0x38bdf8, 0.36, 120, 0xffffff, 0.96)
      : ctx.makeLambertMat(0x66e8ff, 0x38bdf8, 0.42, 0.96);
    const lanceTipMat = ctx.makeGlossyMat
      ? ctx.makeGlossyMat(0xd0f4ff, 0x74e8ff, 0.42, 130, 0xffffff, 0.98)
      : ctx.makeLambertMat(0xd0f4ff, 0x74e8ff, 0.48, 0.98);
    const shockMat = ctx.makeElementalStreamMat({
      mode: 5,
      coreHex: 0xd8f8ff,
      midHex: 0x38bdf8,
      deepHex: 0x1d4ed8,
      wobble: 0.05,
      additive: true,
      opacity: 0.52,
    });

    const lanceDir = TMP_DIR.subVectors(to, from);
    lanceDir.y = -0.22; // Slight heroic downward lance impale angle!
    if (lanceDir.lengthSq() < 1e-4) lanceDir.set(dirX, -0.22, dirZ);
    lanceDir.normalize().clone();
    const lanceQuat = new THREE.Quaternion().setFromUnitVectors(UP_VEC, lanceDir.clone());

    const buildCrystalLance = (sizeMul: number) => {
      const root = new THREE.Group();
      // Tapered crystalline spear shaft
      const shaft = new THREE.Mesh(geos.taperedCylGeo, lanceBodyMat);
      shaft.position.y = -0.95 * sizeMul;
      shaft.scale.set(0.14 * sizeMul, 2.2 * sizeMul, 0.14 * sizeMul);
      // Faceted glacial diamond cross-guard wings
      const guardL = new THREE.Mesh(geos.spikeGeo, lanceEdgeMat);
      guardL.position.set(0.32 * sizeMul, 0.15 * sizeMul, 0);
      guardL.rotation.z = -0.82;
      guardL.scale.set(0.16 * sizeMul, 0.72 * sizeMul, 0.16 * sizeMul);
      const guardR = new THREE.Mesh(geos.spikeGeo, lanceEdgeMat);
      guardR.position.set(-0.32 * sizeMul, 0.15 * sizeMul, 0);
      guardR.rotation.z = 0.82;
      guardR.scale.set(0.16 * sizeMul, 0.72 * sizeMul, 0.16 * sizeMul);
      // Main long razor-sharp glacial spearhead blade
      const blade = new THREE.Mesh(geos.spikeGeo, lanceTipMat);
      blade.position.y = 1.05 * sizeMul;
      blade.scale.set(0.28 * sizeMul, 2.25 * sizeMul, 0.28 * sizeMul);
      // Contrasting deep-sapphire inner blade spine so the silhouette pops against white snow!
      const spine = new THREE.Mesh(geos.spikeGeo, lanceBodyMat);
      spine.position.y = 0.65 * sizeMul;
      spine.scale.set(0.34 * sizeMul, 1.35 * sizeMul, 0.16 * sizeMul);
      root.add(shaft, guardL, guardR, blade, spine);
      root.quaternion.copy(lanceQuat);
      return root;
    };

    const lanceCount = Math.max(1, Math.min(24, Math.round(3 * eCount)));
    const lances: {
      mesh: THREE.Group;
      lat: number;
      hOff: number;
      delay: number;
      sizeMul: number;
      impacted: boolean;
    }[] = [];
    for (let i = 0; i < lanceCount; i++) {
      const isHero = i === 0;
      const tier = isHero ? 0 : Math.ceil(i / 2);
      const side = i % 2 === 1 ? -1 : 1;
      const baseSizeMul = isHero ? 1.18 : i <= 2 ? 0.78 : Math.max(0.52, 0.78 - (tier - 1) * 0.045);
      const sizeMul = baseSizeMul * eSize;
      const lat = isHero ? 0 : side * (1.05 + (tier - 1) * 0.72) * clampedScale * eSpread;
      const hOff = (isHero ? 1.55 : 1.85 + ((tier + (side > 0 ? 0 : 1)) % 3) * 0.36) * clampedScale;
      const delay = isHero ? 0 : Math.min(0.42, (0.06 + (i / Math.max(2, lanceCount)) * 0.34) * eSpread);
      lances.push({
        mesh: buildCrystalLance(sizeMul * clampedScale),
        lat,
        hOff,
        delay,
        sizeMul,
        impacted: false,
      });
    }
    for (const l of lances) {
      l.mesh.visible = false;
      group.add(l.mesh);
    }

    // Crisp frost shock ring expanding at target impale point
    const frostRing = new THREE.Mesh(geos.raggedBandGeo, shockMat);
    frostRing.position.set(to.x, groundAtTo + 0.18, to.z);
    frostRing.visible = false;
    group.add(frostRing);

    // 2 sleek translucent slipstream rings trailing around the hero lance
    const slipRings: { mesh: THREE.Mesh; offsetT: number }[] = [];
    for (let i = 0; i < 2; i++) {
      const rm = new THREE.Mesh(geos.raggedBandGeo, shockMat);
      rm.quaternion.copy(lanceQuat);
      rm.visible = false;
      group.add(rm);
      slipRings.push({ mesh: rm, offsetT: 0.2 + i * 0.22 });
    }

    const startPosTmp = new THREE.Vector3();
    const endPosTmp = new THREE.Vector3();

    return {
      duration,
      lightIndex,
      update: (_dt, age, p) => {
        const fade = p > 0.74 ? Math.max(0, 1 - (p - 0.74) / 0.26) : 1;
        lanceBodyMat.opacity = fade * 0.96;
        lanceEdgeMat.opacity = fade * 0.96;
        lanceTipMat.opacity = fade * 0.98;
        ctx.syncStreamMat(shockMat, age * 2.2, fade * 0.52);

        for (let i = 0; i < lances.length; i++) {
          const l = lances[i];
          const lp = (p - l.delay) / (1 - l.delay);
          if (lp < 0 || fade <= 0.02) {
            l.mesh.visible = false;
            continue;
          }
          l.mesh.visible = true;
          startPosTmp.set(
            from.x - dirX * 1.2 + perpX * l.lat,
            Math.max(ctx.groundAtFrom + 1.0, from.y + l.hOff),
            from.z - dirZ * 1.2 + perpZ * l.lat,
          );
          endPosTmp.set(
            to.x + perpX * (l.lat * 0.55),
            groundAtTo + 0.55 * l.sizeMul,
            to.z + perpZ * (l.lat * 0.55),
          );

          if (lp < 0.2) {
            // Phase 1: Crystallize & lock aim in mid-air
            const cp = smooth01(lp / 0.2);
            l.mesh.position.copy(startPosTmp);
            l.mesh.scale.setScalar(0.25 + cp * 0.75);
          } else if (lp < 0.44) {
            // Phase 2: Supersonic glacial spear thrust!
            const tp = smooth01((lp - 0.2) / 0.24);
            l.mesh.position.lerpVectors(startPosTmp, endPosTmp, tp);
            l.mesh.scale.set(1, 1 + Math.sin(tp * Math.PI) * 0.22, 1);
            if (tp >= 0.92 && !l.impacted) {
              l.impacted = true;
              if (i === 0) {
                ctx.addShake(0.56);
                ctx.addFovPunch(0.46);
              }
              particles.spawnBurst({
                x: endPosTmp.x,
                y: groundAtTo + 0.55,
                z: endPosTmp.z,
                kind: PARTICLE_KIND.ICE,
                count: i === 0 ? 26 : 12,
                speedMin: 4.5,
                speedMax: 13.0,
                upBias: 3.6,
                dirX,
                dirY: 0.3,
                dirZ,
                spread: 1.5,
                radiusMin: 0.08,
                radiusMax: 0.18,
                lifeMin: 0.65,
                lifeMax: 1.45,
                palette: [0x1c7ed6, 0x38bdf8, 0x99f6ff, 0xffffff],
              });
            }
          } else {
            // Phase 3: Impaled into target ground, vibrating crisply then shattering away!
            const vib = Math.max(0, 1 - (lp - 0.44) * 5.0) * 0.07;
            l.mesh.position.set(
              endPosTmp.x + Math.sin(age * 62 + i) * vib,
              endPosTmp.y,
              endPosTmp.z + Math.cos(age * 58 + i) * vib,
            );
            l.mesh.scale.setScalar(0.85 + 0.15 * fade);
          }
        }

        // Slipstream frost rings around hero lance during thrust
        const heroLp = Math.max(0, p);
        for (let i = 0; i < slipRings.length; i++) {
          const sr = slipRings[i];
          const show = heroLp >= 0.18 && heroLp <= 0.54;
          sr.mesh.visible = show;
          if (show) {
            const st = smooth01((heroLp - 0.18) / 0.36);
            sr.mesh.position.lerpVectors(muzzle, to, Math.max(0, st - sr.offsetT * 0.35));
            sr.mesh.position.y = Math.max(sr.mesh.position.y, groundAtTo + 0.9);
            const rr = (0.55 + st * 1.15) * clampedScale;
            sr.mesh.scale.set(rr, 0.42 * clampedScale, rr);
          }
        }

        // Expanding glacial frost shock ring at impact
        const impP = (p - 0.4) / 0.56;
        frostRing.visible = impP >= 0 && impP <= 1;
        if (frostRing.visible) {
          const ep = easeOutCubic(impP);
          frostRing.rotation.y = age * 2.2;
          frostRing.scale.set((0.7 + ep * 3.6) * clampedScale, (0.5 + Math.sin(impP * Math.PI) * 0.85) * clampedScale, (0.7 + ep * 3.4) * clampedScale);
        }

        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.8, to.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.6 * clampedScale;
        }
      },
    };
  }

  // G. COMET DASH / SPEED DASH / DRILL HORN (`flare_blitz`, `extreme_speed`, `megahorn`, `brave_bird`, `volt_tackle`, `aqua_jet`)
  if (sub === 'comet_dash' || sub === 'speed_dash' || sub === 'drill_horn') {
    const duration = 1.45 * styleProfile.durationScale;
    const isDrill = sub === 'drill_horn';
    const cloakMat = ctx.makeElementalStreamMat({
      mode: isDrill ? 4 : 3,
      coreHex: colBright,
      midHex: colMid,
      deepHex: colDeep,
      wobble: 0.05,
      additive: !isDrill,
      opacity: isDrill ? 0.72 : 0.78,
    });
    const noseMat = isDrill ? ctx.makeLambertMat(colMid, colBright, 0.38, 0.96) : cloakMat;
    const nose = new THREE.Mesh(isDrill ? geos.spikeGeo : geos.shockConeGeo, noseMat);
    const noseDir = TMP_DIR.subVectors(to, from).normalize().clone();
    const noseQuat = new THREE.Quaternion().setFromUnitVectors(UP_VEC, noseDir);
    nose.quaternion.copy(noseQuat);
    group.add(nose);

    const ribbonCount = isDrill ? 3 : Math.floor(rnd(4, 6));
    const ribbons: { mesh: THREE.Mesh; lat: number; hOff: number; roll: number; len: number; delay: number }[] = [];
    for (let i = 0; i < ribbonCount; i++) {
      const m = new THREE.Mesh(geos.windRibbonGeo, cloakMat);
      group.add(m);
      ribbons.push({
        mesh: m,
        lat: rnd(-0.85, 0.85) * scaleBoost,
        hOff: rnd(0.45, 1.4) * scaleBoost,
        roll: rnd(-1.1, 1.1),
        len: rnd(1.8, 3.2) * scaleBoost,
        delay: rnd(0, 0.16),
      });
    }
    let impacted = false;

    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        const fade = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
        ctx.syncStreamMat(cloakMat, age * 2.4, fade * (isDrill ? 0.65 : 0.78));
        if (isDrill && noseMat instanceof THREE.MeshLambertMaterial) {
          noseMat.opacity = fade * 0.96;
        }

        const rush = smooth01(Math.min(1, p / 0.42));
        nose.visible = p < 0.76;
        nose.position.lerpVectors(muzzle, to, rush);
        nose.position.y = Math.max(nose.position.y, groundAtTo + 0.85);
        if (isDrill) nose.rotateY(dt * 24);
        const env = Math.sin(Math.min(1, p / 0.76) * Math.PI);
        nose.scale.set(
          (isDrill ? 0.45 + env * 0.55 : 0.55 + env * 0.75) * scaleBoost,
          (isDrill ? 1.55 + env * 1.65 : 1.7 + env * 2.0) * scaleBoost,
          (isDrill ? 0.45 + env * 0.55 : 0.55 + env * 0.75) * scaleBoost,
        );

        if (rush >= 0.95 && !impacted) {
          impacted = true;
          ctx.addShake(0.48);
          ctx.addFovPunch(0.44);
          particles.spawnBurst({
            x: to.x,
            y: groundAtTo + 0.65,
            z: to.z,
            kind: pKind,
            count: 20,
            speedMin: 4.5,
            speedMax: 12.5,
            upBias: 2.5,
            dirX,
            dirY: 0.25,
            dirZ,
            spread: 1.3,
            radiusMin: 0.09,
            radiusMax: 0.19,
            lifeMin: 0.65,
            lifeMax: 1.4,
            palette: [0xffffff, colBright, colMid, colDeep],
          });
        }

        for (const r of ribbons) {
          const rp = (p - r.delay) / 0.54;
          if (rp >= 0 && rp <= 1) {
            r.mesh.visible = true;
            r.mesh.position.lerpVectors(muzzle, to, smooth01(rp));
            r.mesh.position.x += perpX * r.lat;
            r.mesh.position.z += perpZ * r.lat;
            r.mesh.position.y = Math.max(r.mesh.position.y, groundAtTo + r.hOff);
            r.mesh.rotation.set(0, yaw + Math.PI * 0.5, r.roll);
            r.mesh.scale.set(r.len * Math.sin(rp * Math.PI), 0.65 * scaleBoost, 1);
          } else {
            r.mesh.visible = false;
          }
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.copy(nose.position).setY(nose.position.y + 0.8);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.8 * scaleBoost;
        }
      },
    };
  }

  // H. SMALL-ORB PROJECTILE VOLLEYS (`star_volley`, `bubble_stream`, `seed_barrage`, `astral_barrage`, `gunk_boulder`, `leaf_boomerang`)
  //    Uses crisp SMALL round micro-orbs ("小圆球") & compact clusters instead of giant chunky spheres!
  if (
    sub === 'star_volley' ||
    sub === 'bubble_stream' ||
    sub === 'seed_barrage' ||
    sub === 'astral_barrage' ||
    sub === 'gunk_boulder' ||
    sub === 'leaf_boomerang'
  ) {
    const duration = 1.68 * styleProfile.durationScale;
    const isBubble = sub === 'bubble_stream';
    const isBoulder = sub === 'gunk_boulder';
    const isLeaf = sub === 'leaf_boomerang';
    const idLow = (ctx.skillId ?? '').toLowerCase();
    const isPiercingSpear =
      sub === 'star_volley' &&
      (idLow === 'icicle_spear' ||
        idLow === 'ice_shard' ||
        idLow === 'sinister_arrow_raid' ||
        idLow === 'thousand_arrows' ||
        idLow === 'pin_missile' ||
        idLow === 'twineedle' ||
        idLow === 'spike_cannon' ||
        idLow === 'dragon_darts' ||
        idLow === 'scale_shot' ||
        idLow === 'water_shuriken');
    const baseProjCount = isBoulder ? 5 : isBubble ? 22 : isPiercingSpear ? Math.max(9, styleProfile.burstWaves * 2 + 4) : Math.floor(rnd(12, 18));
    const projCount = Math.max(2, Math.min(48, Math.round(baseProjCount * eCount)));
    const orbMats = createPixelOrbPaletteMats(
      ctx.makeBasicMat,
      ctx.makeLambertMat,
      isBubble ? 0xffffff : colBright,
      isBubble ? 0x99e9f2 : colMid,
      isBubble ? 0x228be6 : colDeep,
    );

    const projs: {
      root: THREE.Object3D;
      cluster?: PixelOrbClusterHandle;
      tx: number;
      tz: number;
      arcH: number;
      curveLat: number;
      delay: number;
      sc: number;
      spin: number;
      popped: boolean;
      prevX: number;
      prevY: number;
      prevZ: number;
    }[] = [];

    for (let i = 0; i < projCount; i++) {
      let rootObj: THREE.Object3D;
      let cluster: PixelOrbClusterHandle | undefined;
      if (isLeaf) {
        const pm = new THREE.Mesh(geos.crescentSlashGeo, i % 2 === 0 ? orbMats.coreMat : orbMats.midMat);
        pm.visible = false;
        group.add(pm);
        rootObj = pm;
      } else if (isPiercingSpear) {
        // Real sculpted flying icicle / arrow / dart crystal spear oriented nose-first!
        const holder = new THREE.Group();
        const spearMesh = new THREE.Mesh(geos.spikeGeo, i % 2 === 0 ? orbMats.midMat : orbMats.coreMat);
        // Rotate +Y tip to point forward along +Z so lookAt aims the sharp crystalline point directly at the target!
        spearMesh.rotation.x = Math.PI * 0.5;
        spearMesh.scale.set(0.42, 1.55, 0.42);
        spearMesh.position.z = -0.55;
        const glowTail = new THREE.Mesh(geos.microOrbGeo, orbMats.coreMat);
        glowTail.position.set(0, 0, -0.7);
        glowTail.scale.setScalar(0.32);
        holder.add(spearMesh, glowTail);
        holder.visible = false;
        group.add(holder);
        rootObj = holder;
      } else if (isBoulder) {
        const bHolder = new THREE.Group();
        const rockMesh = new THREE.Mesh(geos.rockSlabGeo, i % 2 === 0 ? orbMats.midMat : orbMats.deepMat);
        rockMesh.scale.set(0.85, 0.95, 0.85);
        bHolder.add(rockMesh);
        bHolder.visible = false;
        group.add(bHolder);
        rootObj = bHolder;
      } else {
        // Crisp small round pixel orb ("小圆球") with optional tiny trailing tail bead!
        const holder = new THREE.Group();
        const lead = new THREE.Mesh(geos.microOrbGeo, i % 3 === 0 ? orbMats.coreMat : orbMats.midMat);
        const tail = new THREE.Mesh(geos.microOrbGeo, orbMats.deepMat);
        tail.position.set(0, 0, -0.22);
        tail.scale.setScalar(0.55);
        holder.add(lead, tail);
        holder.visible = false;
        group.add(holder);
        rootObj = holder;
      }
      const scatter = (isBoulder ? 1.35 : isPiercingSpear ? 1.6 : 2.1) * eSpread;
      projs.push({
        root: rootObj,
        cluster,
        tx: to.x + rnd(-scatter, scatter) * scaleBoost,
        tz: to.z + rnd(-scatter, scatter) * scaleBoost,
        arcH: isBubble ? rnd(0.45, 1.55) : isBoulder ? rnd(2.6, 4.1) : isPiercingSpear ? rnd(0.35, 1.15) : rnd(0.55, 1.9) * Math.min(1.4, scaleBoost),
        curveLat: (isLeaf ? randSign() * rnd(1.4, 2.8) : isPiercingSpear ? rnd(-0.65, 0.65) : rnd(-1.15, 1.15)) * scaleBoost * eSpread,
        delay: Math.min(0.48, (i / projCount) * (isBoulder ? 0.3 : isPiercingSpear ? 0.44 : 0.42) * eSpread),
        sc: (isBoulder ? rnd(0.62, 0.96) : isPiercingSpear ? rnd(0.68, 1.05) : isBubble ? rnd(0.36, 0.72) : isLeaf ? rnd(0.32, 0.56) : rnd(0.35, 0.68)) * scaleBoost * eSize,
        spin: rnd(8, 16) * randSign(),
        popped: false,
        prevX: muzzle.x,
        prevY: muzzle.y + 0.35,
        prevZ: muzzle.z,
      });
    }

    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
        orbMats.setFade(fade);

        for (const pr of projs) {
          const pp = (p - pr.delay) / 0.46;
          if (pp >= 0 && pp <= 1) {
            const s = isPiercingSpear ? pp : smooth01(pp);
            const curve = Math.sin(pp * Math.PI) * pr.curveLat;
            const px = THREE.MathUtils.lerp(muzzle.x, pr.tx, s) + perpX * curve;
            const py = THREE.MathUtils.lerp(muzzle.y + 0.45, ctx.sampleGroundY(pr.tx, pr.tz) + 0.45, s) + Math.sin(pp * Math.PI) * pr.arcH;
            const pz = THREE.MathUtils.lerp(muzzle.z, pr.tz, s) + perpZ * curve;
            pr.root.visible = true;
            pr.root.position.set(px, py, pz);
            if (pr.cluster) {
              pr.cluster.update(age, pr.sc, -dirX, 0.1, -dirZ, 0.85);
            } else if (isPiercingSpear) {
              // Orient sculpted spear/arrow point cleanly along instantaneous 3D flight velocity!
              const lookDist = Math.hypot(px - pr.prevX, py - pr.prevY, pz - pr.prevZ);
              if (lookDist > 0.01) {
                pr.root.lookAt(px + (px - pr.prevX), py + (py - pr.prevY), pz + (pz - pr.prevZ));
              } else {
                pr.root.lookAt(pr.tx, ctx.sampleGroundY(pr.tx, pr.tz) + 0.45, pr.tz);
              }
              pr.root.scale.setScalar(pr.sc);
            } else if (isBoulder) {
              pr.root.rotation.x += dt * pr.spin * 0.65;
              pr.root.rotation.z += dt * pr.spin * 0.45;
              pr.root.scale.setScalar(pr.sc);
            } else {
              if (isLeaf) {
                pr.root.rotation.y += dt * pr.spin;
                pr.root.rotation.x += dt * pr.spin * 0.45;
              } else {
                pr.root.rotation.y = yaw;
              }
              const pulse = isBubble ? 1 + Math.sin(age * 16 + pr.delay * 9) * 0.14 : 1;
              pr.root.scale.setScalar(pr.sc * pulse);
            }
            pr.prevX = px;
            pr.prevY = py;
            pr.prevZ = pz;
          } else {
            pr.root.visible = false;
            if (pp > 1 && !pr.popped) {
              pr.popped = true;
              ctx.addShake(isBoulder ? 0.34 : 0.14);
              particles.spawnBurst({
                x: pr.tx,
                y: ctx.sampleGroundY(pr.tx, pr.tz) + 0.45,
                z: pr.tz,
                kind: isBubble ? PARTICLE_KIND.WATER : pKind,
                count: isBoulder ? 12 : 4,
                speedMin: 2.2,
                speedMax: 7.0,
                upBias: 2.4,
                spread: 1.1,
                radiusMin: 0.08,
                radiusMax: 0.16,
                lifeMin: 0.55,
                lifeMax: 1.25,
                palette: [0xffffff, colBright, colMid, colDeep],
              });
            }
          }
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.6, to.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.4 * scaleBoost;
        }
      },
    };
  }

  // I. CRISP SLASH / SCISSOR / FLURRY / SHADOW AMBUSH (`blade_cleave`, `x_scissor_cleave`, `toxic_stabs`, `shadow_ambush`, `rapid_flurry`)
  if (
    sub === 'blade_cleave' ||
    sub === 'x_scissor_cleave' ||
    sub === 'toxic_stabs' ||
    sub === 'shadow_ambush' ||
    sub === 'rapid_flurry'
  ) {
    const duration = 1.55 * styleProfile.durationScale;
    const isAmbush = sub === 'shadow_ambush';
    const isFlurry = sub === 'rapid_flurry';
    const slashMat = ctx.makeElementalStreamMat({
      mode: isAmbush ? 6 : 5,
      coreHex: 0xffffff,
      midHex: colBright,
      deepHex: colDeep,
      wobble: 0.04,
      additive: !isAmbush,
      opacity: 0.92,
    });
    const baseSlashCount = isFlurry ? Math.max(8, styleProfile.burstWaves * 3) : sub === 'x_scissor_cleave' ? 4 : Math.floor(rnd(5, 8));
    const slashCount = Math.max(2, Math.min(24, Math.round(baseSlashCount * eCount)));
    const slashGeo = isAmbush ? geos.clawTendrilGeo : geos.crescentSlashGeo;
    const slashes: { mesh: THREE.Mesh; ox: number; oy: number; oz: number; pitch: number; yawA: number; roll: number; delay: number; sc: number; dir: number; fired: boolean }[] = [];
    for (let i = 0; i < slashCount; i++) {
      const sm = new THREE.Mesh(slashGeo, slashMat);
      sm.visible = false;
      group.add(sm);
      const isX = sub === 'x_scissor_cleave' || sub === 'toxic_stabs';
      slashes.push({
        mesh: sm,
        ox: rnd(-1.1, 1.1) * scaleBoost * eSpread,
        oy: isAmbush ? -0.1 : rnd(0.45, 1.85) * scaleBoost,
        oz: rnd(-1.1, 1.1) * scaleBoost * eSpread,
        pitch: isX ? (i % 2 === 0 ? 0.45 : -0.45) : rnd(-0.85, 0.85),
        yawA: yaw + (isX ? rnd(-0.35, 0.35) : rnd(-1.5, 1.5)),
        roll: isX ? (i % 2 === 0 ? 0.78 : -0.78) : rnd(-1.2, 1.2),
        delay: Math.min(0.48, ((i / slashCount) * 0.46 + rnd(0, 0.05)) * eSpread),
        sc: (isFlurry ? rnd(0.9, 1.65) : rnd(1.35, 2.5)) * scaleBoost * eSize,
        dir: randSign(),
        fired: false,
      });
    }

    return {
      duration,
      lightIndex,
      update: (_dt, age, p) => {
        const fade = p > 0.76 ? Math.max(0, 1 - (p - 0.76) / 0.24) : 1;
        ctx.syncStreamMat(slashMat, age * 2.2, fade * 0.92);

        for (const sl of slashes) {
          const sp = (p - sl.delay) / 0.34;
          if (sp >= 0 && sp <= 1) {
            const env = Math.sin(sp * Math.PI);
            sl.mesh.visible = true;
            sl.mesh.position.set(to.x + sl.ox, groundAtTo + sl.oy, to.z + sl.oz);
            if (isAmbush) {
              sl.mesh.rotation.set(0.2 * sl.dir, sl.yawA, 0);
              sl.mesh.scale.set(0.38 * scaleBoost * env, sl.sc * 1.4 * env, 0.38 * scaleBoost * env);
            } else {
              sl.mesh.rotation.set(sl.pitch, sl.yawA + sp * 1.65 * sl.dir, sl.roll);
              sl.mesh.scale.setScalar(sl.sc * (0.55 + 0.55 * env));
            }
            if (!sl.fired && sp > 0.25) {
              sl.fired = true;
              ctx.addShake(0.28);
              particles.spawnBurst({
                x: to.x + sl.ox * 0.5,
                y: groundAtTo + 0.85,
                z: to.z + sl.oz * 0.5,
                kind: pKind,
                count: 5,
                speedMin: 3.5,
                speedMax: 9.5,
                upBias: 2.2,
                spread: 1.3,
                radiusMin: 0.08,
                radiusMax: 0.16,
                lifeMin: 0.5,
                lifeMax: 1.15,
                palette: [0xffffff, colBright, colMid, colDeep],
              });
            }
          } else {
            sl.mesh.visible = false;
          }
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.6, to.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.4 * scaleBoost;
        }
      },
    };
  }

  // J0. V-EMBLEM DIVE (`v_create`) — Giant blazing 「V」 sculpted from bubbling SMALL flame orbs plunging into V-shockwave!
  if (sub === 'v_emblem_dive') {
    const duration = 1.95 * styleProfile.durationScale;
    const orbMats = createPixelOrbPaletteMats(ctx.makeBasicMat, ctx.makeLambertMat, 0xffffff, colMid, colDeep, 0x3b1d1d);
    const vGroup = new THREE.Group();
    const vBeads: { mesh: THREE.Mesh; basePos: THREE.Vector3; baseR: number; ph: number }[] = [];
    for (const side of [-1, 1]) {
      for (let k = 0; k < 6; k++) {
        const u = k / 5;
        const mat = u < 0.3 ? orbMats.coreMat : u < 0.72 ? orbMats.midMat : orbMats.deepMat;
        const m = new THREE.Mesh(geos.microOrbGeo, mat);
        const basePos = new THREE.Vector3(side * (0.1 + u * 1.18), u * 2.15, rnd(-0.1, 0.1));
        m.position.copy(basePos);
        vGroup.add(m);
        vBeads.push({ mesh: m, basePos, baseR: (1.12 - u * 0.42) * rnd(0.88, 1.14), ph: rnd(0, Math.PI * 2) });
      }
    }
    const shockBeads: { mesh: THREE.Mesh; side: number; u: number }[] = [];
    for (const side of [-1, 1]) {
      for (let k = 0; k < 5; k++) {
        const sm = new THREE.Mesh(geos.microOrbGeo, k < 2 ? orbMats.coreMat : k < 4 ? orbMats.midMat : orbMats.deepMat);
        sm.visible = false;
        group.add(sm);
        shockBeads.push({ mesh: sm, side, u: (k + 1) / 5 });
      }
    }
    group.add(vGroup);
    let impacted = false;

    return {
      duration,
      lightIndex,
      update: (_dt, age, p) => {
        const fade = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
        orbMats.setFade(fade);

        for (const vb of vBeads) {
          vb.mesh.scale.setScalar(vb.baseR * (0.85 + 0.22 * Math.sin(age * 16 + vb.ph)));
          vb.mesh.position.z = vb.basePos.z + Math.sin(age * 12 + vb.ph) * 0.08;
        }

        if (p < 0.28) {
          const cp = smooth01(p / 0.28);
          vGroup.position.set(muzzle.x, muzzle.y + (1.4 + cp * 2.5) * scaleBoost, muzzle.z);
          vGroup.rotation.set(-0.22, yaw, 0);
          vGroup.scale.setScalar((0.35 + cp * 0.9) * scaleBoost);
          ctx.addFovPunch(-0.22 * cp);
        } else if (p < 0.52) {
          const dp = smooth01((p - 0.28) / 0.24);
          vGroup.position.set(
            THREE.MathUtils.lerp(muzzle.x, to.x, dp),
            THREE.MathUtils.lerp(muzzle.y + 3.9 * scaleBoost, groundAtTo + 0.55 * scaleBoost, dp),
            THREE.MathUtils.lerp(muzzle.z, to.z, dp),
          );
          vGroup.rotation.set(THREE.MathUtils.lerp(-0.22, 0.52, dp), yaw, 0);
          vGroup.scale.setScalar((1.25 + dp * 0.25) * scaleBoost);
          if (dp > 0.85 && !impacted) {
            impacted = true;
            ctx.addShake(0.82);
            ctx.addFovPunch(0.68);
            particles.spawnBurst({
              x: to.x,
              y: groundAtTo + 0.6,
              z: to.z,
              kind: PARTICLE_KIND.FIRE,
              count: 30,
              speedMin: 4.5,
              speedMax: 14.0,
              upBias: 4.8,
              spread: 2.2,
              radiusMin: 0.12,
              radiusMax: 0.26,
              lifeMin: 0.9,
              lifeMax: 1.8,
              palette: [0xffffff, 0xfff3bf, 0xff7b1c, 0xc92a2a],
            });
          }
        } else {
          const bp = Math.min(1, (p - 0.52) / 0.48);
          vGroup.position.set(to.x, groundAtTo + (0.55 + bp * 0.5) * scaleBoost, to.z);
          vGroup.scale.setScalar((1.5 + bp * 0.3) * scaleBoost * fade);
          const sp = easeOutCubic(bp);
          const env = Math.sin(bp * Math.PI);
          for (const sb of shockBeads) {
            sb.mesh.visible = env > 0.04;
            const ang = yaw + sb.side * 0.55;
            const dist = sb.u * (1.2 + sp * 3.4) * scaleBoost;
            const sx = to.x + Math.sin(ang) * dist;
            const sz = to.z + Math.cos(ang) * dist;
            sb.mesh.position.set(sx, ctx.sampleGroundY(sx, sz) + (0.28 + (1 - sb.u) * 0.85 * env) * scaleBoost, sz);
            sb.mesh.scale.setScalar((1.15 - sb.u * 0.5) * env * scaleBoost);
          }
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.copy(vGroup.position).setY(vGroup.position.y + 1.0);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 5.2 * scaleBoost;
        }
      },
    };
  }

  // J1. SACRED FLAME / BLUE FLARE (`sacred_fire`, `blue_flare`)
  //     Blue Flare -> sizzling cluster of SMALL cyan-cobalt flame orbs + billowing rising blue pixel flame column!
  //     Sacred Fire -> majestic twin iridescent phoenix wings + rising golden-magenta small-orb sacred flame pillar!
  if (sub === 'sacred_flame') {
    const isBlue = ctx.skillId === 'blue_flare';
    const duration = 2.05 * styleProfile.durationScale;
    const orbMats = createPixelOrbPaletteMats(
      ctx.makeBasicMat,
      ctx.makeLambertMat,
      colBright,
      colMid,
      colDeep,
      isBlue ? 0x172554 : 0x4c1d95,
    );

    if (isBlue) {
      const cluster = createPixelOrbCluster(group, geos.microOrbGeo, orbMats, {
        beadCount: 10,
        tailCount: 5,
        clusterRadius: 0.42,
        beadSize: 0.72,
      });
      const burstCol = createPixelFlameColumn(group, geos.microOrbGeo, orbMats, {
        puffCount: 18,
        includeSmokeTips: false,
        riseSpeed: 1.75,
      });
      burstCol.root.position.set(to.x, groundAtTo + 0.06, to.z);
      burstCol.root.visible = false;
      let detonated = false;
      let emitAcc = 0;

      return {
        duration,
        lightIndex,
        update: (dt, age, p) => {
          const fade = p > 0.74 ? Math.max(0, 1 - (p - 0.74) / 0.26) : 1;
          orbMats.setFade(fade);

          const travel = smooth01(Math.min(1, p / 0.45));
          const posX = THREE.MathUtils.lerp(muzzle.x, to.x, travel);
          const posY = THREE.MathUtils.lerp(muzzle.y + 0.75 * scaleBoost, groundAtTo + 1.0 * scaleBoost, travel) + Math.sin(travel * Math.PI) * 1.05 * scaleBoost;
          const posZ = THREE.MathUtils.lerp(muzzle.z, to.z, travel);

          cluster.root.visible = p < 0.56;
          if (cluster.root.visible) {
            cluster.root.position.set(posX, posY, posZ);
            cluster.update(age, (0.65 + travel * 0.55) * scaleBoost * fade, -dirX, 0.1, -dirZ, 1.35);
          }

          if (travel >= 0.96 && !detonated) {
            detonated = true;
            ctx.addShake(0.66);
            ctx.addFovPunch(0.56);
            particles.spawnBurst({
              x: to.x,
              y: groundAtTo + 0.9,
              z: to.z,
              kind: PARTICLE_KIND.ENERGY,
              count: 28,
              speedMin: 4.0,
              speedMax: 13.0,
              upBias: 4.4,
              spread: 2.0,
              radiusMin: 0.1,
              radiusMax: 0.22,
              lifeMin: 0.9,
              lifeMax: 1.8,
              palette: [0xffffff, 0x67e8f9, 0x38bdf8, 0x1d4ed8],
            });
          }
          if (p >= 0.42) {
            const bp = Math.min(1, (p - 0.42) / 0.58);
            burstCol.update(age, 4.6 * Math.min(1.45, scaleBoost), 1.05 * scaleBoost, Math.sin(bp * Math.PI), ctx.castSpinSign);
          }
          emitAcc += dt;
          if (p < 0.8 && emitAcc >= 0.06) {
            emitAcc = 0;
            particles.spawnBurst({
              x: posX + rnd(-0.6, 0.6),
              y: posY,
              z: posZ + rnd(-0.6, 0.6),
              kind: PARTICLE_KIND.ENERGY,
              count: 4,
              speedMin: 1.5,
              speedMax: 4.5,
              upBias: 3.4,
              spread: 1.0,
              radiusMin: 0.08,
              radiusMax: 0.15,
              lifeMin: 0.65,
              lifeMax: 1.3,
              palette: [0xffffff, 0x67e8f9, 0x38bdf8],
            });
          }
          if (lightIndex >= 0) {
            ctx.lights[lightIndex].position.set(posX, posY + 0.8, posZ);
            ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 5.0 * scaleBoost;
          }
        },
      };
    }

    // Sacred Fire: Twin sweeping Ho-Oh Phoenix Wings flanking target + rising small-orb sacred flame column!
    const wingFlameMat = ctx.makeElementalStreamMat({
      mode: 0,
      coreHex: colBright,
      midHex: colMid,
      deepHex: colDeep,
      wobble: 0.08,
      additive: true,
      opacity: 0.92,
    });
    const wingAccentMat = ctx.makeElementalStreamMat({
      mode: 5,
      coreHex: 0xffffff,
      midHex: 0xfbbf24,
      deepHex: 0x9c36b5,
      wobble: 0.06,
      additive: true,
      opacity: 0.88,
    });
    const wings: { mesh: THREE.Mesh; side: number; tier: number }[] = [];
    for (const side of [-1, 1]) {
      for (let tier = 0; tier < 3; tier++) {
        const wm = new THREE.Mesh(tier === 0 ? geos.crescentSlashGeo : geos.windRibbonGeo, tier % 2 === 0 ? wingFlameMat : wingAccentMat);
        group.add(wm);
        wings.push({ mesh: wm, side, tier });
      }
    }
    const sacredCol = createPixelFlameColumn(group, geos.microOrbGeo, orbMats, { puffCount: 20, includeSmokeTips: false, riseSpeed: 1.55 });
    sacredCol.root.position.set(to.x, groundAtTo + 0.06, to.z);
    let emitAcc = 0;

    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        const fade = p > 0.74 ? Math.max(0, 1 - (p - 0.74) / 0.26) : 1;
        const spread = smooth01(Math.min(1, p / 0.42));
        const flap = Math.sin(age * 11) * 0.16;
        orbMats.setFade(fade);
        ctx.syncStreamMat(wingFlameMat, age * 1.9, fade * 0.92);
        ctx.syncStreamMat(wingAccentMat, age * 2.2, fade * 0.88);
        sacredCol.update(age, 4.6 * Math.min(1.45, scaleBoost), 0.95 * scaleBoost, Math.sin(p * Math.PI), ctx.castSpinSign);

        for (const w of wings) {
          const latDist = (1.15 + spread * (1.45 + w.tier * 0.65)) * scaleBoost * w.side;
          const liftY = groundAtTo + (1.1 + w.tier * 0.72 + spread * 1.15) * scaleBoost;
          w.mesh.position.set(to.x + perpX * latDist, liftY, to.z + perpZ * latDist);
          w.mesh.rotation.set(0.25 * w.tier, yaw + (w.side > 0 ? 0.35 : -0.35), w.side * (0.48 + w.tier * 0.14 + flap));
          if (w.tier === 0) {
            w.mesh.scale.setScalar((1.1 + spread * 1.45) * scaleBoost * fade);
          } else {
            w.mesh.scale.set((1.8 + spread * 2.1) * scaleBoost * fade, (0.65 + spread * 0.75) * scaleBoost, 1);
          }
        }
        emitAcc += dt;
        if (p < 0.82 && emitAcc >= 0.055) {
          emitAcc = 0;
          particles.spawnBurst({
            x: to.x + rnd(-2.2, 2.2) * scaleBoost,
            y: groundAtTo + rnd(0.5, 2.6),
            z: to.z + rnd(-2.2, 2.2) * scaleBoost,
            kind: PARTICLE_KIND.FIRE,
            count: 6,
            speedMin: 1.8,
            speedMax: 5.8,
            upBias: 4.5,
            spread: 1.6,
            radiusMin: 0.09,
            radiusMax: 0.2,
            lifeMin: 0.85,
            lifeMax: 1.75,
            palette: [0xfff9db, 0xffd43b, 0xff77c8, 0xe8590c, 0x9c36b5],
          });
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 2.4, to.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 5.0 * scaleBoost;
        }
      },
    };
  }

  // J2. THERMAL SUPERNOVA (`overheat`, `burn_up`) — Boiling small-orb core -> radial expanding steam/flame bead bursts!
  if (sub === 'thermal_supernova') {
    const duration = 2.0 * styleProfile.durationScale;
    const orbMats = createPixelOrbPaletteMats(ctx.makeBasicMat, ctx.makeLambertMat, colBright, colMid, colDeep, 0xdbeafe);
    const coreCluster = createPixelOrbCluster(group, geos.microOrbGeo, orbMats, { beadCount: 8, tailCount: 0, clusterRadius: 0.36, beadSize: 0.72 });
    coreCluster.root.position.set(to.x, groundAtTo + 1.15 * scaleBoost, to.z);

    // 6 pressurized radial vent jets made of streaming small steam/fire orbs (ZERO rigid cones!)
    const ventBeads: { mesh: THREE.Mesh; dirX: number; dirY: number; dirZ: number; phase: number; sc: number }[] = [];
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + rnd(-0.15, 0.15);
      for (let k = 0; k < 4; k++) {
        const mat = k === 0 ? orbMats.coreMat : k === 1 ? orbMats.midMat : orbMats.smokeMat;
        const m = new THREE.Mesh(geos.microOrbGeo, mat);
        m.visible = false;
        group.add(m);
        ventBeads.push({
          mesh: m,
          dirX: Math.cos(ang),
          dirY: 0.28 + rnd(0, 0.38),
          dirZ: Math.sin(ang),
          phase: k * 0.18,
          sc: (0.85 - k * 0.14) * scaleBoost,
        });
      }
    }
    let blasted = false;

    return {
      duration,
      lightIndex,
      update: (_dt, age, p) => {
        const fade = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
        orbMats.setFade(fade);

        if (p < 0.24) {
          const cp = smooth01(p / 0.24);
          coreCluster.root.visible = true;
          coreCluster.update(age, (1.35 - cp * 0.65) * scaleBoost);
          ctx.addFovPunch(-0.26 * cp);
        } else {
          if (!blasted) {
            blasted = true;
            ctx.addShake(0.75);
            ctx.addFovPunch(0.64);
            particles.spawnBurst({
              x: to.x,
              y: groundAtTo + 1.1,
              z: to.z,
              kind: PARTICLE_KIND.STEAM,
              count: 26,
              speedMin: 4.5,
              speedMax: 13.0,
              upBias: 3.8,
              spread: 2.2,
              radiusMin: 0.16,
              radiusMax: 0.34,
              lifeMin: 1.0,
              lifeMax: 2.0,
              palette: [0xffffff, colBright, colMid, 0x94a3b8],
            });
          }
          const bp = Math.min(1, (p - 0.24) / 0.76);
          const bs = easeOutCubic(bp);
          coreCluster.root.visible = bp < 0.55;
          if (coreCluster.root.visible) {
            coreCluster.update(age, (0.75 + bs * 1.1) * scaleBoost * (1 - bp / 0.55));
          }
          for (const vb of ventBeads) {
            const vp = (bp - vb.phase * 0.35) / 0.75;
            if (vp > 0 && vp < 1) {
              const vs = easeOutCubic(vp);
              const dist = (0.4 + vs * 3.8) * scaleBoost;
              vb.mesh.visible = true;
              vb.mesh.position.set(
                to.x + vb.dirX * dist,
                groundAtTo + 0.95 * scaleBoost + vb.dirY * dist,
                to.z + vb.dirZ * dist,
              );
              vb.mesh.scale.setScalar(vb.sc * Math.sin(vp * Math.PI));
            } else {
              vb.mesh.visible = false;
            }
          }
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 2.0, to.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 5.2 * scaleBoost;
        }
      },
    };
  }

  // J3. SMALL-ORB PIXEL CLUSTER BOMB (`pyro_ball`, `fusion_flare`, `searing_shot`, `fireball`, & splash/orb moves!)
  //     Compact boiling cluster of SMALL round orbs ("小圆球") arcing forward with tapering pixel bead tail -> puff burst!
  if (sub === 'blazing_orb_bomb') {
    const duration = 1.72 * styleProfile.durationScale;
    const baseBombCount = Math.max(1, Math.min(3, styleProfile.burstWaves));
    const count = Math.max(1, Math.min(12, Math.round(baseBombCount * eCount)));
    const orbMats = createPixelOrbPaletteMats(ctx.makeBasicMat, ctx.makeLambertMat, colBright, colMid, colDeep);

    const orbs: {
      cluster: PixelOrbClusterHandle;
      tx: number;
      tz: number;
      arcH: number;
      delay: number;
      sc: number;
      detonated: boolean;
      detAge: number;
      burstBeads: { mesh: THREE.Mesh; dx: number; dy: number; dz: number; sc: number }[];
    }[] = [];

    for (let i = 0; i < count; i++) {
      const cluster = createPixelOrbCluster(group, geos.microOrbGeo, orbMats, {
        beadCount: count === 1 ? 8 : count > 5 ? 4 : 6,
        tailCount: count > 5 ? 3 : 4,
        clusterRadius: count === 1 ? 0.36 : 0.28,
        beadSize: count === 1 ? 0.68 : 0.56,
      });
      cluster.root.visible = false;

      const burstBeads: { mesh: THREE.Mesh; dx: number; dy: number; dz: number; sc: number }[] = [];
      const bCount = count === 1 ? 10 : count > 5 ? 4 : 6;
      for (let b = 0; b < bCount; b++) {
        const bm = new THREE.Mesh(geos.microOrbGeo, b < 3 ? orbMats.coreMat : b < bCount - 2 ? orbMats.midMat : orbMats.deepMat);
        bm.visible = false;
        group.add(bm);
        const ba = (b / bCount) * Math.PI * 2 + rnd(-0.25, 0.25);
        const br = rnd(0.9, 2.2) * (count === 1 ? 1.15 : 0.85) * scaleBoost * eSize;
        burstBeads.push({ mesh: bm, dx: Math.cos(ba) * br, dy: rnd(0.4, 1.9) * scaleBoost * eSize, dz: Math.sin(ba) * br, sc: rnd(0.45, 0.88) * scaleBoost * eSize });
      }

      const spreadR = count === 1 ? 0 : (1.5 + Math.floor(i / 4) * 0.75) * scaleBoost * eSpread;
      const ang = (i / Math.max(1, count)) * Math.PI * 2 + rnd(-0.3, 0.3);
      orbs.push({
        cluster,
        tx: to.x + Math.cos(ang) * spreadR,
        tz: to.z + Math.sin(ang) * spreadR,
        arcH: (count === 1 ? 2.6 : rnd(1.8, 2.8)) * Math.min(1.4, scaleBoost),
        delay: Math.min(0.42, (i / Math.max(1, count)) * 0.36 * eSpread),
        sc: (count === 1 ? 1.0 : 0.78) * scaleBoost * eSize,
        detonated: false,
        detAge: 0,
        burstBeads,
      });
    }
    let emitAcc = 0;

    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        const fade = p > 0.76 ? Math.max(0, 1 - (p - 0.76) / 0.24) : 1;
        orbMats.setFade(fade);
        emitAcc += dt;

        for (const o of orbs) {
          const flyP = (p - o.delay) / 0.48;
          if (flyP >= 0 && flyP <= 1) {
            const s = smooth01(flyP);
            const gy = ctx.sampleGroundY(o.tx, o.tz);
            const ox = THREE.MathUtils.lerp(muzzle.x, o.tx, s);
            const oy = THREE.MathUtils.lerp(muzzle.y + 0.45, gy + 0.65 * o.sc, s) + Math.sin(flyP * Math.PI) * o.arcH;
            const oz = THREE.MathUtils.lerp(muzzle.z, o.tz, s);
            o.cluster.root.visible = true;
            o.cluster.root.position.set(ox, oy, oz);
            // Tangent-aware tail direction curving smoothly along the parabolic trajectory!
            const vySlope = Math.cos(flyP * Math.PI) * 0.55;
            o.cluster.update(age, o.sc * (0.78 + 0.28 * Math.sin(flyP * Math.PI)), -dirX, -vySlope, -dirZ, 1.35);
            if (emitAcc >= 0.055) {
              particles.spawnBurst({
                x: ox,
                y: oy,
                z: oz,
                kind: pKind,
                count: 3,
                speedMin: 1.0,
                speedMax: 3.0,
                upBias: 2.0,
                spread: 0.6,
                radiusMin: 0.08,
                radiusMax: 0.15,
                lifeMin: 0.42,
                lifeMax: 0.9,
                palette: [0xffffff, colBright, colMid, colDeep],
              });
            }
          } else if (flyP > 1) {
            o.cluster.root.visible = false;
            const gy = ctx.sampleGroundY(o.tx, o.tz);
            if (!o.detonated) {
              o.detonated = true;
              ctx.addShake(count === 1 ? 0.58 : 0.32);
              ctx.addFovPunch(count === 1 ? 0.42 : 0.22);
              particles.spawnBurst({
                x: o.tx,
                y: gy + 0.55,
                z: o.tz,
                kind: pKind,
                count: count === 1 ? 24 : 12,
                speedMin: 3.8,
                speedMax: 11.5,
                upBias: 4.0,
                spread: 1.6,
                radiusMin: 0.1,
                radiusMax: 0.22,
                lifeMin: 0.7,
                lifeMax: 1.5,
                palette: [0xffffff, colBright, colMid, colDeep],
              });
            }
            o.detAge += dt;
            const bp = Math.min(1, o.detAge / 0.62);
            const bs = easeOutCubic(bp);
            const env = Math.sin(bp * Math.PI);
            for (const bb of o.burstBeads) {
              bb.mesh.visible = bp < 1 && env > 0.04;
              bb.mesh.position.set(o.tx + bb.dx * bs, gy + 0.35 + bb.dy * Math.sin(bp * Math.PI * 0.75), o.tz + bb.dz * bs);
              bb.mesh.scale.setScalar(bb.sc * env);
            }
          }
        }
        if (emitAcc >= 0.055) emitAcc = 0;
        if (lightIndex >= 0) {
          const lead = orbs[0];
          ctx.lights[lightIndex].position.set(lead.detonated ? lead.tx : lead.cluster.root.position.x, (lead.detonated ? groundAtTo : lead.cluster.root.position.y) + 1.2, lead.detonated ? lead.tz : lead.cluster.root.position.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 4.4 * scaleBoost;
        }
      },
    };
  }

  // J4. FLAME WHEEL ROLL (`flame_wheel`, `blazing_torque`, `sizzly_slide`, `rollout`, `gyro_ball`)
  //     Vertical blazing 3D wheel rolling right along terrain surface from caster -> target kicking up rooster-tail sparks!
  if (sub === 'flame_wheel_roll') {
    const duration = 1.65 * styleProfile.durationScale;
    const tireMat = ctx.makeElementalStreamMat({
      mode: skillType === 'fire' ? 0 : 4,
      coreHex: 0xffffff,
      midHex: colBright,
      deepHex: colDeep,
      wobble: 0.06,
      additive: true,
      opacity: 0.94,
    });
    const spokeMat = ctx.makeBasicMat(colMid, 0.9, true);
    const wheelGroup = new THREE.Group();
    // Stand raggedBand vertically like a blazing rolling wheel!
    const wheelSpin = new THREE.Group();
    const tire = new THREE.Mesh(geos.raggedBandGeo, tireMat);
    tire.rotation.z = Math.PI * 0.5;
    tire.position.x = -0.18;
    tire.scale.set(1.25, 2.1, 1.25);
    wheelSpin.add(tire);
    for (let i = 0; i < 4; i++) {
      const sp = new THREE.Mesh(geos.crescentSlashGeo, i % 2 === 0 ? tireMat : spokeMat);
      sp.rotation.set((i / 4) * Math.PI * 2, Math.PI * 0.5, 0);
      sp.scale.setScalar(1.25);
      wheelSpin.add(sp);
    }
    wheelGroup.add(wheelSpin);
    wheelGroup.rotation.y = yaw;
    group.add(wheelGroup);
    let emitAcc = 0;
    let slammed = false;

    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        const fade = p > 0.76 ? Math.max(0, 1 - (p - 0.76) / 0.24) : 1;
        ctx.syncStreamMat(tireMat, age * 2.6, fade * 0.94);
        spokeMat.opacity = fade * 0.9;

        const rollP = smooth01(Math.min(1, p / 0.62));
        const wx = THREE.MathUtils.lerp(muzzle.x, to.x, rollP);
        const wz = THREE.MathUtils.lerp(muzzle.z, to.z, rollP);
        const wy = ctx.sampleGroundY(wx, wz) + 1.05 * scaleBoost;
        wheelGroup.position.set(wx, wy, wz);
        wheelGroup.scale.setScalar((0.75 + Math.sin(Math.min(1, p / 0.85) * Math.PI) * 0.45) * scaleBoost * fade);
        wheelSpin.rotation.x += dt * 22;

        emitAcc += dt;
        if (p < 0.72 && emitAcc >= 0.045) {
          emitAcc = 0;
          particles.spawnBurst({
            x: wx - dirX * 0.65,
            y: ctx.sampleGroundY(wx, wz) + 0.25,
            z: wz - dirZ * 0.65,
            kind: pKind,
            count: 6,
            speedMin: 2.5,
            speedMax: 7.5,
            dirX: -dirX,
            dirY: 0.65,
            dirZ: -dirZ,
            upBias: 3.4,
            spread: 0.8,
            radiusMin: 0.09,
            radiusMax: 0.18,
            lifeMin: 0.5,
            lifeMax: 1.1,
            palette: [0xffffff, colBright, colMid, colDeep],
          });
        }
        if (rollP >= 0.96 && !slammed) {
          slammed = true;
          ctx.addShake(0.45);
          ctx.addFovPunch(0.36);
          particles.spawnBurst({
            x: to.x,
            y: groundAtTo + 0.65,
            z: to.z,
            kind: pKind,
            count: 20,
            speedMin: 4.0,
            speedMax: 11.5,
            upBias: 3.8,
            spread: 1.6,
            radiusMin: 0.1,
            radiusMax: 0.22,
            lifeMin: 0.7,
            lifeMax: 1.5,
            palette: [0xffffff, colBright, colMid, colDeep],
          });
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(wx, wy + 0.8, wz);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 4.0 * scaleBoost;
        }
      },
    };
  }

  // J5. WHIP LASH (`fire_lash`, `aqua_tail`, `dragon_tail`, `breaking_swipe`)
  //     10-segment sinuous articulated 3D elemental whip coiling wide & cracking forward in an S-wave snap!
  if (sub === 'whip_lash') {
    const duration = 1.48 * styleProfile.durationScale;
    const whipMat = ctx.makeElementalStreamMat({
      mode: skillType === 'fire' ? 0 : 4,
      coreHex: 0xffffff,
      midHex: colBright,
      deepHex: colDeep,
      wobble: 0.04,
      additive: true,
      opacity: 0.94,
    });
    const segCount = 10;
    const segs: THREE.Mesh[] = [];
    for (let i = 0; i < segCount; i++) {
      const sm = new THREE.Mesh(geos.taperedCylGeo, whipMat);
      group.add(sm);
      segs.push(sm);
    }
    const crackFlash = new THREE.Mesh(geos.crescentSlashGeo, whipMat);
    crackFlash.visible = false;
    group.add(crackFlash);
    const pts = Array.from({ length: segCount + 1 }, () => new THREE.Vector3());
    let cracked = false;

    return {
      duration,
      lightIndex,
      update: (_dt, age, p) => {
        const fade = p > 0.7 ? Math.max(0, 1 - (p - 0.7) / 0.3) : 1;
        ctx.syncStreamMat(whipMat, age * 2.8, fade * 0.94);

        const snap = smooth01(Math.min(1, Math.max(0, (p - 0.14) / 0.42)));
        const reach = 0.35 + snap * 0.72;
        for (let i = 0; i <= segCount; i++) {
          const t = i / segCount;
          const u = t * reach;
          // Traveling sinusoidal S-wave whip snap along the articulated spine!
          const wave = Math.sin(t * Math.PI * 2.1 - p * 14.5) * Math.sin(t * Math.PI) * (1.85 - snap * 1.05) * scaleBoost * ctx.castSpinSign;
          const lift = Math.sin(t * Math.PI) * (1.35 - snap * 0.45) * scaleBoost;
          pts[i].set(
            THREE.MathUtils.lerp(muzzle.x, to.x, u) + perpX * wave,
            THREE.MathUtils.lerp(muzzle.y + 0.55, groundAtTo + 0.95, u) + lift,
            THREE.MathUtils.lerp(muzzle.z, to.z, u) + perpZ * wave,
          );
        }
        for (let i = 0; i < segCount; i++) {
          const rad = (0.28 * (1 - (i / segCount) * 0.72)) * scaleBoost * fade;
          ctx.orientSegmentBetween(segs[i], pts[i], pts[i + 1], Math.max(0.04, rad));
        }
        const tip = pts[segCount];
        if (snap > 0.84 && !cracked) {
          cracked = true;
          ctx.addShake(0.38);
          ctx.addFovPunch(0.28);
          particles.spawnBurst({
            x: tip.x,
            y: tip.y,
            z: tip.z,
            kind: pKind,
            count: 18,
            speedMin: 4.5,
            speedMax: 12.0,
            upBias: 2.4,
            spread: 1.4,
            radiusMin: 0.08,
            radiusMax: 0.18,
            lifeMin: 0.5,
            lifeMax: 1.15,
            palette: [0xffffff, colBright, colMid, colDeep],
          });
        }
        if (p >= 0.45 && p <= 0.86) {
          const cp = (p - 0.45) / 0.41;
          crackFlash.visible = true;
          crackFlash.position.copy(tip);
          crackFlash.rotation.set(0.3, yaw + cp * 1.8 * ctx.castSpinSign, 0.45);
          crackFlash.scale.setScalar((1.1 + easeOutCubic(cp) * 1.9) * scaleBoost * Math.sin(cp * Math.PI));
        } else {
          crackFlash.visible = false;
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.copy(tip).setY(tip.y + 0.6);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.8 * scaleBoost;
        }
      },
    };
  }

  // J6. ORGANIC SMALL-ORB FLAME PILLAR RING (`blast_burn`, `fire_pledge`, `inferno`, `burning_jealousy`, high-power `nova_ring`)
  //     5–7 organic billowing rising columns of SMALL round flame/smoke orbs (ZERO rigid upside-down flat-top cones!)
  if (sub === 'flame_pillar_ring') {
    const duration = 2.05 * styleProfile.durationScale;
    const pillarCount = Math.max(2, Math.min(14, Math.round(Math.max(5, Math.min(7, styleProfile.burstWaves)) * eCount)));
    const orbMats = createPixelOrbPaletteMats(ctx.makeBasicMat, ctx.makeLambertMat, colBright, colMid, colDeep, 0x2a1f24);

    // Glowing ring of small churning base embers on the ground
    const groundBeads: { mesh: THREE.Mesh; a: number; r: number; sc: number; ph: number }[] = [];
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(geos.microOrbGeo, i % 3 === 0 ? orbMats.coreMat : orbMats.midMat);
      group.add(m);
      groundBeads.push({
        mesh: m,
        a: (i / 14) * Math.PI * 2 + rnd(-0.15, 0.15),
        r: rnd(1.5, 2.9) * scaleBoost,
        sc: rnd(0.45, 0.8) * scaleBoost,
        ph: rnd(0, Math.PI * 2),
      });
    }

    const pillars: {
      col: PixelFlameColumnHandle;
      x: number;
      z: number;
      maxH: number;
      baseR: number;
      delay: number;
      spinSign: number;
      fired: boolean;
    }[] = [];
    for (let i = 0; i < pillarCount; i++) {
      const isCenter = i === 0;
      const a = ((i - 1) / Math.max(1, pillarCount - 1)) * Math.PI * 2 + rnd(-0.22, 0.22);
      const distR = isCenter ? 0 : rnd(1.85, 3.15) * scaleBoost * eSpread;
      const px = to.x + Math.cos(a) * distR;
      const pz = to.z + Math.sin(a) * distR;
      const py = ctx.sampleGroundY(px, pz);
      const col = createPixelFlameColumn(group, geos.microOrbGeo, orbMats, {
        puffCount: isCenter ? 20 : 14,
        includeSmokeTips: true,
        riseSpeed: rnd(1.35, 1.85),
      });
      col.root.position.set(px, py + 0.04, pz);
      col.root.visible = false;
      pillars.push({
        col,
        x: px,
        z: pz,
        maxH: (isCenter ? 5.2 : rnd(3.2, 4.4)) * Math.min(1.45, scaleBoost) * eSize,
        baseR: (isCenter ? 0.92 : rnd(0.56, 0.78)) * scaleBoost * eSize,
        delay: isCenter ? 0.16 : Math.min(0.38, (0.04 + (i / pillarCount) * 0.26) * eSpread),
        spinSign: i % 2 === 0 ? 1 : -1,
        fired: false,
      });
    }

    return {
      duration,
      lightIndex,
      update: (_dt, age, p) => {
        const fade = p > 0.74 ? Math.max(0, 1 - (p - 0.74) / 0.26) : 1;
        orbMats.setFade(fade);

        const gEnv = Math.sin(p * Math.PI);
        for (const gb of groundBeads) {
          const ang = gb.a + age * 1.1 * ctx.castSpinSign;
          const gx = to.x + Math.cos(ang) * gb.r * (0.45 + 0.55 * smooth01(Math.min(1, p * 2.2)));
          const gz = to.z + Math.sin(ang) * gb.r * (0.45 + 0.55 * smooth01(Math.min(1, p * 2.2)));
          gb.mesh.position.set(gx, ctx.sampleGroundY(gx, gz) + 0.22 * scaleBoost, gz);
          gb.mesh.scale.setScalar(gb.sc * gEnv * (0.8 + 0.28 * Math.sin(age * 14 + gb.ph)));
        }

        for (const pl of pillars) {
          const ep = (p - pl.delay) / 0.66;
          if (ep >= 0 && ep <= 1) {
            const env = Math.sin(ep * Math.PI);
            pl.col.update(age, pl.maxH, pl.baseR, env, pl.spinSign);
            if (!pl.fired && ep > 0.14) {
              pl.fired = true;
              ctx.addShake(0.32);
              particles.spawnBurst({
                x: pl.x,
                y: ctx.sampleGroundY(pl.x, pl.z) + 0.5,
                z: pl.z,
                kind: pKind,
                count: 8,
                speedMin: 2.0,
                speedMax: 7.0,
                upBias: 5.5,
                spread: 1.0,
                radiusMin: 0.09,
                radiusMax: 0.2,
                lifeMin: 0.75,
                lifeMax: 1.5,
                palette: [0xffffff, colBright, colMid, colDeep],
              });
            }
          } else {
            pl.col.root.visible = false;
          }
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 2.8, to.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 5.0 * scaleBoost;
        }
      },
    };
  }

  // J7. ELEMENTAL HEAT SWEEP (`heat_wave`, `incinerate`, `icy_wind`, wide `nova_ring`)
  //     3 wide low-hugging 110° crescent thermal/elemental wave curtains rolling across the ground floor!
  if (sub === 'elemental_heat_sweep') {
    const duration = 1.72 * styleProfile.durationScale;
    const waveMat = ctx.makeElementalStreamMat({
      mode: skillType === 'fire' ? 0 : 3,
      coreHex: colBright,
      midHex: colMid,
      deepHex: colDeep,
      wobble: 0.12,
      additive: true,
      opacity: 0.88,
    });
    const ashMat = ctx.makeElementalStreamMat({
      mode: 5,
      coreHex: colMid,
      midHex: colDeep,
      deepHex: 0x1c1917,
      wobble: 0.08,
      additive: false,
      opacity: 0.68,
    });
    const curtains: { mesh: THREE.Mesh; delay: number; wMul: number; hMul: number }[] = [];
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(geos.waveCrestGeo, i === 2 ? ashMat : waveMat);
      m.visible = false;
      group.add(m);
      curtains.push({ mesh: m, delay: i * 0.15, wMul: 3.2 + i * 0.9, hMul: 1.65 - i * 0.2 });
    }
    let emitAcc = 0;

    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        const fade = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
        ctx.syncStreamMat(waveMat, age * 2.4, fade * 0.88);
        ctx.syncStreamMat(ashMat, age * 1.9, fade * 0.65);

        for (const c of curtains) {
          const cp = (p - c.delay) / 0.68;
          if (cp >= 0 && cp <= 1) {
            const s = easeOutCubic(cp);
            const wx = THREE.MathUtils.lerp(muzzle.x, to.x + dirX * 2.2 * scaleBoost, s);
            const wz = THREE.MathUtils.lerp(muzzle.z, to.z + dirZ * 2.2 * scaleBoost, s);
            const wy = ctx.sampleGroundY(wx, wz) + 0.05;
            c.mesh.visible = true;
            c.mesh.position.set(wx, wy, wz);
            c.mesh.rotation.set(0, yaw, 0);
            const env = Math.sin(cp * Math.PI);
            c.mesh.scale.set((1.4 + s * c.wMul) * scaleBoost, c.hMul * env * scaleBoost, (1.1 + s * 1.4) * scaleBoost);
          } else {
            c.mesh.visible = false;
          }
        }
        emitAcc += dt;
        if (p < 0.78 && emitAcc >= 0.06) {
          emitAcc = 0;
          const s = easeOutCubic(Math.min(1, p / 0.75));
          const lat = rnd(-2.4, 2.4) * scaleBoost;
          const px = THREE.MathUtils.lerp(muzzle.x, to.x, s) + perpX * lat;
          const pz = THREE.MathUtils.lerp(muzzle.z, to.z, s) + perpZ * lat;
          particles.spawnBurst({
            x: px,
            y: ctx.sampleGroundY(px, pz) + 0.45,
            z: pz,
            kind: pKind,
            count: 5,
            speedMin: 2.2,
            speedMax: 6.5,
            dirX,
            dirY: 0.3,
            dirZ,
            upBias: 2.8,
            spread: 1.2,
            radiusMin: 0.1,
            radiusMax: 0.22,
            lifeMin: 0.65,
            lifeMax: 1.35,
            palette: [colBright, colMid, colDeep],
          });
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.4, to.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.8 * scaleBoost;
        }
      },
    };
  }

  // J8. FIERY ORBIT DANCE / MYSTICAL SIGIL (`fiery_dance`, `mystical_fire`, offensive `dance` moves)
  //     8 orbiting luminous ember/rune petals spiraling outward in a double-helix blooming lotus/wing constellation!
  if (sub === 'fiery_orbit_dance') {
    const duration = 1.92 * styleProfile.durationScale;
    const petalMat = ctx.makeElementalStreamMat({
      mode: 5,
      coreHex: 0xffffff,
      midHex: colBright,
      deepHex: colMid,
      wobble: 0.06,
      additive: true,
      opacity: 0.92,
    });
    const orbMat = ctx.makeBasicMat(colBright, 1.0, false);
    const dancerCount = Math.max(3, Math.min(24, Math.round(8 * eCount)));
    const dancers: { orb: THREE.Mesh; wing: THREE.Mesh; phase: number; tier: number }[] = [];
    for (let i = 0; i < dancerCount; i++) {
      const orb = new THREE.Mesh(geos.microOrbGeo, orbMat);
      const wing = new THREE.Mesh(geos.crescentSlashGeo, petalMat);
      group.add(orb, wing);
      dancers.push({ orb, wing, phase: (i / dancerCount) * Math.PI * 2, tier: i % 2 });
    }
    let emitAcc = 0;

    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        const fade = p > 0.74 ? Math.max(0, 1 - (p - 0.74) / 0.26) : 1;
        const bloom = Math.sin(p * Math.PI);
        ctx.syncStreamMat(petalMat, age * 2.2, fade * 0.92);
        orbMat.opacity = fade * 0.95;

        for (const d of dancers) {
          const dirSign = d.tier === 0 ? 1 : -1;
          const ang = d.phase + age * (3.8 + d.tier * 1.4) * dirSign * ctx.castSpinSign;
          const rad = (0.55 + bloom * (1.85 + d.tier * 0.95)) * scaleBoost * eSpread;
          const h = groundAtTo + (0.65 + d.tier * 0.95 + Math.sin(age * 5.2 + d.phase) * 0.45 + p * 0.9) * scaleBoost;
          const ox = to.x + Math.cos(ang) * rad;
          const oz = to.z + Math.sin(ang) * rad;
          d.orb.position.set(ox, h, oz);
          d.orb.scale.setScalar((0.18 + 0.14 * bloom) * scaleBoost * eSize * fade);
          d.wing.position.set(ox, h, oz);
          d.wing.rotation.set(0.35 * dirSign, -ang, 0.48 * dirSign);
          d.wing.scale.setScalar((0.75 + bloom * 0.95) * scaleBoost * eSize * fade);
        }
        emitAcc += dt;
        if (p < 0.82 && emitAcc >= 0.06) {
          emitAcc = 0;
          particles.spawnBurst({
            x: to.x + rnd(-2.0, 2.0) * scaleBoost,
            y: groundAtTo + rnd(0.5, 2.0),
            z: to.z + rnd(-2.0, 2.0) * scaleBoost,
            kind: pKind,
            count: 5,
            speedMin: 1.5,
            speedMax: 4.8,
            upBias: 3.4,
            spread: 1.4,
            radiusMin: 0.08,
            radiusMax: 0.18,
            lifeMin: 0.8,
            lifeMax: 1.6,
            palette: [0xffffff, colBright, colMid, colDeep],
          });
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.8, to.z);
          ctx.lights[lightIndex].intensity = bloom * 4.2 * scaleBoost;
        }
      },
    };
  }

  // J9. LANDMINE TRAP DETONATE (`shell_trap`, mines & traps)
  //     Spiked volcanic shell-mine drops onto target -> blinks 3 warning flashes -> billowing small-orb flame column blasts UP!
  if (sub === 'landmine_trap_detonate') {
    const duration = 2.05 * styleProfile.durationScale;
    const shellMat = ctx.makeLambertMat(0x3f2421, colMid, 0.55);
    const glowMat = ctx.makeBasicMat(colBright, 1.0, false);
    const orbMats = createPixelOrbPaletteMats(ctx.makeBasicMat, ctx.makeLambertMat, 0xffffff, colMid, colDeep, 0x292524);

    const mineGrp = new THREE.Group();
    const body = new THREE.Mesh(geos.rockSlabGeo, shellMat);
    body.scale.set(1.35, 0.65, 1.35);
    mineGrp.add(body);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const horn = new THREE.Mesh(geos.spikeGeo, i % 2 === 0 ? glowMat : shellMat);
      horn.position.set(Math.cos(a) * 0.65, 0.16, Math.sin(a) * 0.65);
      horn.rotation.set(Math.sin(a) * 0.75, 0, -Math.cos(a) * 0.75);
      horn.scale.set(0.28, 0.85, 0.28);
      mineGrp.add(horn);
    }
    const blastCol = createPixelFlameColumn(group, geos.microOrbGeo, orbMats, { puffCount: 22, includeSmokeTips: true, riseSpeed: 1.9 });
    blastCol.root.position.set(to.x, groundAtTo + 0.05, to.z);
    blastCol.root.visible = false;
    const blastRingBeads: { mesh: THREE.Mesh; a: number; sc: number }[] = [];
    for (let i = 0; i < 12; i++) {
      const bm = new THREE.Mesh(geos.microOrbGeo, i % 2 === 0 ? orbMats.midMat : orbMats.deepMat);
      bm.visible = false;
      group.add(bm);
      blastRingBeads.push({ mesh: bm, a: (i / 12) * Math.PI * 2 + rnd(-0.12, 0.12), sc: rnd(0.55, 0.95) * scaleBoost });
    }
    group.add(mineGrp);
    let boomed = false;

    return {
      duration,
      lightIndex,
      update: (_dt, age, p) => {
        const fade = p > 0.74 ? Math.max(0, 1 - (p - 0.74) / 0.26) : 1;
        orbMats.setFade(fade);

        if (p < 0.44) {
          const drop = smooth01(Math.min(1, p / 0.14));
          const pulse = 0.5 + 0.5 * Math.sin(p * Math.PI * 16);
          mineGrp.visible = true;
          mineGrp.position.set(to.x, THREE.MathUtils.lerp(groundAtTo + 2.5 * scaleBoost, groundAtTo + 0.35 * scaleBoost, drop), to.z);
          mineGrp.rotation.y = age * (1.2 + p * 8);
          mineGrp.scale.setScalar((0.85 + pulse * 0.22) * scaleBoost);
          shellMat.emissiveIntensity = 0.4 + pulse * 1.4;
          glowMat.opacity = 0.55 + pulse * 0.45;
        } else {
          mineGrp.visible = false;
          if (!boomed) {
            boomed = true;
            ctx.addShake(0.88);
            ctx.addFovPunch(0.68);
            particles.spawnBurst({
              x: to.x,
              y: groundAtTo + 0.6,
              z: to.z,
              kind: pKind,
              count: 32,
              speedMin: 5.0,
              speedMax: 15.0,
              upBias: 5.8,
              spread: 2.2,
              radiusMin: 0.12,
              radiusMax: 0.28,
              lifeMin: 0.9,
              lifeMax: 1.9,
              palette: [0xffffff, colBright, colMid, colDeep, 0x292524],
            });
          }
          const bp = Math.min(1, (p - 0.44) / 0.56);
          const bs = easeOutCubic(bp);
          const env = Math.sin(bp * Math.PI);
          blastCol.update(age, 5.2 * Math.min(1.5, scaleBoost), 1.15 * scaleBoost, env, ctx.castSpinSign);
          for (const rb of blastRingBeads) {
            rb.mesh.visible = env > 0.04;
            const rr = (0.85 + bs * 3.8) * scaleBoost;
            rb.mesh.position.set(to.x + Math.cos(rb.a) * rr, groundAtTo + 0.36 * scaleBoost, to.z + Math.sin(rb.a) * rr);
            rb.mesh.scale.setScalar(rb.sc * env);
          }
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.8, to.z);
          ctx.lights[lightIndex].intensity = (p < 0.44 ? 1.8 : Math.sin(Math.min(1, (p - 0.44) / 0.56) * Math.PI) * 5.2) * scaleBoost;
        }
      },
    };
  }

  // J10. ELEMENTAL FIST BARRAGE (`fire_punch`, `ice_punch`, `thunder_punch`, `raging_fury`, `temper_flare`, punch moves!)
  //      3–4 oversized glowing 3D elemental fists punching sequentially from alternating sides into crisp impact rings!
  if (sub === 'elemental_fist_barrage') {
    const duration = 1.52 * styleProfile.durationScale;
    const fistCount = Math.max(1, Math.min(12, Math.round(Math.max(2, Math.min(4, styleProfile.burstWaves)) * eCount)));
    const fistMat = ctx.makeLambertMat(colMid, colBright, 0.72);
    const trailMat = ctx.makeElementalStreamMat({
      mode: skillType === 'fire' ? 0 : 4,
      coreHex: 0xffffff,
      midHex: colBright,
      deepHex: colDeep,
      wobble: 0.05,
      additive: true,
      opacity: 0.92,
    });
    const fists: {
      grp: THREE.Group;
      ring: THREE.Mesh;
      side: number;
      hOff: number;
      delay: number;
      hit: boolean;
    }[] = [];
    for (let i = 0; i < fistCount; i++) {
      const grp = new THREE.Group();
      const knuckle = new THREE.Mesh(geos.rockSlabGeo, fistMat);
      knuckle.scale.set(0.85, 0.78, 1.05);
      const sleeve = new THREE.Mesh(geos.shockConeGeo, trailMat);
      sleeve.rotation.x = -Math.PI * 0.5;
      sleeve.position.z = -1.15;
      sleeve.scale.set(0.72, 1.85, 0.72);
      grp.add(knuckle, sleeve);
      grp.visible = false;
      const ring = new THREE.Mesh(geos.raggedBandGeo, trailMat);
      ring.visible = false;
      group.add(grp, ring);
      fists.push({
        grp,
        ring,
        side: i % 2 === 0 ? -1 : 1,
        hOff: 0.85 + (i % 3) * 0.42,
        delay: Math.min(0.45, (i / fistCount) * 0.42 * eSpread),
        hit: false,
      });
    }

    return {
      duration,
      lightIndex,
      update: (_dt, age, p) => {
        const fade = p > 0.74 ? Math.max(0, 1 - (p - 0.74) / 0.26) : 1;
        fistMat.opacity = fade;
        ctx.syncStreamMat(trailMat, age * 2.5, fade * 0.92);

        for (const f of fists) {
          const fp = (p - f.delay) / 0.46;
          if (fp >= 0 && fp <= 1) {
            const punch = smooth01(Math.min(1, fp / 0.45));
            const startX = to.x - dirX * 2.9 * scaleBoost + perpX * f.side * 1.45 * scaleBoost;
            const startZ = to.z - dirZ * 2.9 * scaleBoost + perpZ * f.side * 1.45 * scaleBoost;
            const endX = to.x + perpX * f.side * 0.28 * scaleBoost;
            const endZ = to.z + perpZ * f.side * 0.28 * scaleBoost;
            f.grp.visible = true;
            f.grp.position.set(
              THREE.MathUtils.lerp(startX, endX, punch),
              groundAtTo + f.hOff * scaleBoost,
              THREE.MathUtils.lerp(startZ, endZ, punch),
            );
            f.grp.lookAt(endX + dirX, groundAtTo + f.hOff * scaleBoost, endZ + dirZ);
            const fEnv = Math.sin(fp * Math.PI);
            f.grp.scale.setScalar((0.75 + 0.55 * fEnv) * scaleBoost * eSize);

            if (punch > 0.86 && !f.hit) {
              f.hit = true;
              ctx.addShake(0.38);
              ctx.addFovPunch(0.26);
              particles.spawnBurst({
                x: endX,
                y: groundAtTo + f.hOff * scaleBoost,
                z: endZ,
                kind: pKind,
                count: 10,
                speedMin: 3.5,
                speedMax: 10.5,
                dirX,
                dirY: 0.25,
                dirZ,
                upBias: 2.0,
                spread: 1.2,
                radiusMin: 0.08,
                radiusMax: 0.18,
                lifeMin: 0.45,
                lifeMax: 1.05,
                palette: [0xffffff, colBright, colMid, colDeep],
              });
            }
            if (fp > 0.36) {
              const rp = Math.min(1, (fp - 0.36) / 0.64);
              f.ring.visible = rp < 1;
              f.ring.position.set(endX, groundAtTo + f.hOff * scaleBoost, endZ);
              f.ring.rotation.set(Math.PI * 0.5, yaw, age * 3);
              f.ring.scale.setScalar((0.55 + easeOutCubic(rp) * 2.0) * scaleBoost);
            } else {
              f.ring.visible = false;
            }
          } else {
            f.grp.visible = false;
            f.ring.visible = false;
          }
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.5, to.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 4.0 * scaleBoost;
        }
      },
    };
  }

  // J. SWIRLING PETAL / STEAM / ACID / POLLEN / MELODY / PRISM / PLAY ROUGH FALLBACK VARIANTS!
  const duration = 1.85 * styleProfile.durationScale;
  const isSteam = sub === 'scald_steam';
  const isPrism = sub === 'prism_starburst';
  const isMelody = sub === 'melody_wave' || sub === 'abyssal_pulse';
  const isPlayRough = sub === 'play_rough_tumble';

  const waveMat = ctx.makeElementalStreamMat({
    mode: isMelody || isPrism ? 5 : 3,
    coreHex: isSteam ? 0xffffff : colBright,
    midHex: isSteam ? 0xe0f2fe : colMid,
    deepHex: colDeep,
    wobble: 0.07,
    additive: !isSteam,
    opacity: isSteam ? 0.78 : 0.86,
  });

  const baseWaveCount = isPrism ? 9 : isMelody ? 6 : 7;
  const waveCount = Math.max(2, Math.min(28, Math.round(baseWaveCount * eCount)));
  const elements: { mesh: THREE.Mesh; ox: number; oy: number; oz: number; yawA: number; pitch: number; roll: number; delay: number; sc: number; spin: number }[] = [];
  for (let i = 0; i < waveCount; i++) {
    const geo = isPrism
      ? geos.spikeGeo
      : isSteam || isPlayRough
        ? geos.billowGeo
        : isMelody
          ? geos.crescentSlashGeo
          : geos.windRibbonGeo;
    const mesh = new THREE.Mesh(geo, waveMat);
    mesh.visible = false;
    group.add(mesh);
    const a = (i / waveCount) * Math.PI * 2 + rnd(-0.3, 0.3);
    const rr = isPrism ? 0.3 : rnd(0.4, 2.2) * scaleBoost * eSpread;
    elements.push({
      mesh,
      ox: Math.cos(a) * rr,
      oy: rnd(0.45, 2.1) * scaleBoost,
      oz: Math.sin(a) * rr,
      yawA: isMelody ? yaw + rnd(-0.35, 0.35) : a,
      pitch: isPrism ? rnd(0.35, 1.15) : rnd(-0.4, 0.4),
      roll: rnd(-0.7, 0.7),
      delay: Math.min(0.46, (i / waveCount) * (isMelody ? 0.45 : 0.25) * eSpread),
      sc: rnd(1.05, 2.3) * scaleBoost * eSize,
      spin: rnd(1.8, 5.2) * randSign(),
    });
  }
  let emitAcc = 0;

  return {
    duration,
    lightIndex,
    update: (dt, age, p) => {
      const fade = p > 0.74 ? Math.max(0, 1 - (p - 0.74) / 0.26) : 1;
      ctx.syncStreamMat(waveMat, age * 1.7, fade * (isSteam ? 0.75 : 0.85));

      for (const el of elements) {
        const ep = (p - el.delay) / 0.62;
        if (ep >= 0 && ep <= 1) {
          const env = Math.sin(ep * Math.PI);
          el.mesh.visible = true;
          if (isMelody) {
            el.mesh.position.lerpVectors(muzzle, to, smooth01(ep));
            el.mesh.position.y = Math.max(el.mesh.position.y, groundAtTo + 0.75);
            el.mesh.rotation.set(el.pitch, el.yawA, el.roll);
            el.mesh.scale.setScalar((0.55 + ep * 1.6) * el.sc);
          } else if (isPrism) {
            el.mesh.position.set(to.x, groundAtTo + 0.85, to.z);
            el.mesh.rotation.set(el.pitch, el.yawA + age * 1.2, el.roll);
            el.mesh.scale.set(0.32 * scaleBoost * env, el.sc * 2.1 * env, 0.32 * scaleBoost * env);
          } else {
            const ang = el.yawA + age * el.spin;
            const rr = (0.55 + ep * 1.85) * scaleBoost;
            el.mesh.position.set(to.x + Math.cos(ang) * rr, groundAtTo + el.oy * (0.4 + 0.6 * ep), to.z + Math.sin(ang) * rr);
            el.mesh.rotation.set(el.pitch, -ang, el.roll + age * 2);
            el.mesh.scale.setScalar(el.sc * (0.45 + 0.65 * env));
          }
        } else {
          el.mesh.visible = false;
        }
      }

      emitAcc += dt;
      if (p < 0.82 && emitAcc >= 0.06) {
        emitAcc = 0;
        particles.spawnBurst({
          x: to.x + rnd(-1.7, 1.7) * scaleBoost,
          y: groundAtTo + rnd(0.4, 1.4),
          z: to.z + rnd(-1.7, 1.7) * scaleBoost,
          kind: isSteam ? PARTICLE_KIND.STEAM : pKind,
          count: 6,
          speedMin: 1.8,
          speedMax: 6.2,
          upBias: isSteam ? 4.4 : 3.0,
          spread: 1.5,
          radiusMin: isSteam ? 0.16 : 0.09,
          radiusMax: isSteam ? 0.32 : 0.19,
          lifeMin: 0.9,
          lifeMax: 1.9,
          palette: isSteam ? [0xffffff, 0xe2f1ff, 0xbae6fd] : [0xffffff, colBright, colMid, colDeep],
        });
      }
      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.8, to.z);
        ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.8 * scaleBoost;
      }
    },
  };
}
