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
  createForwardCasterTracker,
  type ForwardCasterTracker,
} from './offensiveSpecialtyVfxBuilders3D';

export { createForwardCasterTracker, type ForwardCasterTracker };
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
  makeLitEnergyMat?: (
    color: number,
    opacity?: number,
    additive?: boolean,
    emissiveHex?: number,
    emissiveIntensity?: number,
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
    ringArcGeo?: THREE.BufferGeometry;
    sonicRingGeo?: THREE.BufferGeometry;
    slashGeo: THREE.BufferGeometry;
    shockConeGeo: THREE.BufferGeometry;
    crookedVineGeo: THREE.BufferGeometry;
    crescentSlashGeo: THREE.BufferGeometry;
    clawTendrilGeo: THREE.BufferGeometry;
    raggedBandGeo: THREE.BufferGeometry;
    microOrbGeo: THREE.BufferGeometry;
    crystalPaneGeo?: THREE.BufferGeometry;
    hexShieldGeo?: THREE.BufferGeometry;
    sculptedPetalGeo?: THREE.BufferGeometry;
    diamondGemGeo?: THREE.BufferGeometry;
    snowCrystalGeo?: THREE.BufferGeometry;
    beveledBladeGeo?: THREE.BufferGeometry;
    gyroWheelGeo?: THREE.BufferGeometry;
    sculptedBoneGeo?: THREE.BufferGeometry;
    warhammerHeadGeo?: THREE.BufferGeometry;
    pincerGeo?: THREE.BufferGeometry;
    beveledCubeGeo?: THREE.BufferGeometry;
    sculptedEggGeo?: THREE.BufferGeometry;
    curvedShellShardGeo?: THREE.BufferGeometry;
    beveledCogwheelGeo?: THREE.BufferGeometry;
    kobanCoinGeo?: THREE.BufferGeometry;
    navalAnchorGeo?: THREE.BufferGeometry;
    chainLinkGeo?: THREE.BufferGeometry;
    beveledAxeHeadGeo?: THREE.BufferGeometry;
    crossguardHiltGeo?: THREE.BufferGeometry;
    sculptedFistGeo?: THREE.BufferGeometry;
    bearTrapJawGeo?: THREE.BufferGeometry;
    shellMineDomeGeo?: THREE.BufferGeometry;
  };
}

export interface BuiltSignatureVfx {
  duration: number;
  lightIndex: number;
  update: (dt: number, age: number, p: number) => void;
}

const UP_VEC = new THREE.Vector3(0, 1, 0);
const TMP_A = new THREE.Vector3();
const TMP_DIR = new THREE.Vector3();

function easeOutBack(t: number): number {
  const c = Math.max(0, Math.min(1, t)) - 1;
  return 1 + 2.70158 * c * c * c + 1.70158 * c * c;
}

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
  const isDashLineMove =
    sub === 'comet_dash' ||
    sub === 'speed_dash' ||
    sub === 'drill_horn' ||
    sub === 'flame_wheel_roll' ||
    sub === 'v_emblem_dive' ||
    sub === 'wing_gust_cleave' ||
    sub === 'aquatic_surge_dash';
  const isLineMove = isDashLineMove || sub === 'artillery_cannon' || sub === 'life_siphon';
  const auraTracker = isDashLineMove
    ? createForwardCasterTracker(ctx, {
        fallbackArrivalSec: sub === 'flame_wheel_roll' ? 0.52 : 0.42,
        anticipationSec: sub === 'flame_wheel_roll' ? 0 : 0.11,
      })
    : null;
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

      if (auraTracker) auraTracker.step(age);
      for (let i = 0; i < arcs.length; i++) {
        const a = arcs[i];
        const visible = env > 0.04;
        a.tree.setVisible(visible);
        if (!visible || !needsRebuild) continue;

        const seed = bucket * 1.91 + a.phase + i * 3.7;
        if (isLineMove) {
          const headT = auraTracker ? auraTracker.progress : Math.min(1, p * 1.65);
          const tailT = Math.max(0, headT - 0.58);
          const spinA = a.ang + age * 4.5 * ctx.castSpinSign;
          const offR = (0.35 + (i % 3) * 0.26) * clampedScale;
          if (auraTracker) {
            startV.lerpVectors(auraTracker.startPos, auraTracker.pos, Math.max(0, 1 - 0.58 / Math.max(0.18, headT + 0.18)));
            endV.copy(auraTracker.pos);
          } else {
            startV.lerpVectors(from, to, tailT);
            endV.lerpVectors(from, to, headT);
          }
          startV.x += Math.cos(spinA) * offR;
          startV.y += 0.25 + Math.sin(spinA) * offR * 0.55;
          startV.z += Math.sin(spinA) * offR;

          endV.x += Math.cos(spinA + 1.1) * offR * 0.85;
          endV.y += 0.22 + Math.sin(spinA + 1.1) * offR * 0.48;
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
  const makeGlossy = ctx.makeGlossyMat
    ? ctx.makeGlossyMat
    : (c: number, e = 0, ei = 0, _sh = 96, _sp = 0xffffff, op = 1.0) => ctx.makeLambertMat(c, e, ei, op);
  const makeLitEnergy = ctx.makeLitEnergyMat
    ? ctx.makeLitEnergyMat
    : (c: number, op = 0.9, _add = false, e = c, ei = 0.48) => makeGlossy(c, e, ei, 118, 0xffffff, op);

  // 3 sinuous 3D glowing siphon energy tubes weaving BACKWARD from target into caster!
  const streamMat = makeLitEnergy(colMid, 0.88, false, colBright, 0.52);
  const orbMat = makeGlossy(colBright, colMid, 0.55, 148, 0xffffff, 0.96);
  const healOrbMats = createPixelOrbPaletteMats(
    ctx.makeBasicMat,
    ctx.makeLambertMat,
    0xffffff,
    colBright,
    colMid,
    colDeep,
  );
  const healRingMat = makeLitEnergy(colBright, 0.86, false, colMid, 0.48);

  const eCount = Math.max(0.25, Math.min(4.0, ctx.entityCountMult ?? 1.0));
  const eSize = Math.max(0.25, Math.min(4.0, ctx.entitySizeMult ?? 1.0));
  const orbCount = Math.max(6, Math.min(42, Math.round(rnd(14, 19) * eCount)));
  const orbs: { mesh: THREE.Mesh; delay: number; latAmp: number; arcH: number; freq: number; sc: number }[] = [];
  for (let i = 0; i < orbCount; i++) {
    const m = new THREE.Mesh(geos.microOrbGeo, i % 3 === 0 ? healOrbMats.coreMat : orbMat);
    m.visible = false;
    group.add(m);
    orbs.push({
      mesh: m,
      delay: 0.12 + (i / orbCount) * 0.48 + rnd(-0.02, 0.02),
      latAmp: rnd(-1.35, 1.35) * scaleBoost,
      arcH: rnd(0.45, 1.75) * scaleBoost,
      freq: rnd(1.5, 3.0),
      sc: rnd(0.36, 0.72) * scaleBoost * eSize,
    });
  }

  const SEG_PTS = 11;
  const tubes: {
    geo: THREE.BufferGeometry;
    mesh: THREE.Mesh;
    pts: THREE.Vector3[];
    radii: number[];
    lat: number;
    hOff: number;
    phase: number;
  }[] = [];
  for (let i = 0; i < 3; i++) {
    const geo = ctx.allocBoltGeo(SEG_PTS, 6);
    const mesh = new THREE.Mesh(geo, streamMat);
    group.add(mesh);
    tubes.push({
      geo,
      mesh,
      pts: Array.from({ length: SEG_PTS }, () => new THREE.Vector3()),
      radii: Array.from({ length: SEG_PTS }, () => 0.08),
      lat: (i - 1) * 0.62 * scaleBoost,
      hOff: 0.65 + i * 0.34,
      phase: i * 2.1,
    });
  }

  // Sculpted 3D rising vitality rings & swirling healing PIXEL_PUFF orbs around CASTER!
  const casterRing = new THREE.Mesh(geos.sonicRingGeo ?? geos.raggedBandGeo, healRingMat);
  casterRing.position.set(from.x, ctx.groundAtFrom + 0.55, from.z);
  casterRing.rotation.x = Math.PI * 0.5;
  casterRing.visible = false;
  group.add(casterRing);

  const healOrbs: { mesh: THREE.Mesh; a0: number; r: number; h: number }[] = [];
  for (let i = 0; i < 6; i++) {
    const hm = new THREE.Mesh(geos.microOrbGeo, i % 2 === 0 ? healOrbMats.coreMat : healOrbMats.midMat);
    hm.visible = false;
    group.add(hm);
    healOrbs.push({
      mesh: hm,
      a0: (i / 6) * Math.PI * 2,
      r: rnd(0.65, 1.15) * scaleBoost,
      h: rnd(0.4, 1.75) * scaleBoost,
    });
  }

  const lightIndex = ctx.claimLight(colBright, 15);
  let emitAcc = 0;

  return {
    duration,
    lightIndex,
    update: (dt, age, p) => {
      const fade = p > 0.76 ? Math.max(0, 1 - (p - 0.76) / 0.24) : 1;
      streamMat.opacity = fade * 0.88;
      orbMat.opacity = fade * 0.96;
      healRingMat.opacity = fade * 0.86;
      healOrbMats.setFade(fade);

      const bridgeEnv = Math.sin(p * Math.PI);
      for (const tb of tubes) {
        tb.mesh.visible = p > 0.05 && fade > 0.04;
        if (!tb.mesh.visible) continue;
        const reach = Math.min(1, p / 0.24);
        for (let k = 0; k < SEG_PTS; k++) {
          const u = (k / (SEG_PTS - 1)) * reach;
          const arc = Math.sin(u * Math.PI);
          const sway = Math.sin(u * Math.PI * 2.5 - age * 7.2 + tb.phase) * 0.42 * scaleBoost * arc;
          tb.pts[k].set(
            THREE.MathUtils.lerp(to.x, muzzle.x, u) + perpX * (tb.lat * arc + sway),
            THREE.MathUtils.lerp(groundAtTo + 0.75, muzzle.y + 0.35, u) + arc * tb.hOff * 0.55 + Math.cos(u * Math.PI * 2 - age * 6 + tb.phase) * 0.18 * arc,
            THREE.MathUtils.lerp(to.z, muzzle.z, u) + perpZ * (tb.lat * arc + sway),
          );
          const pulse = 0.72 + 0.38 * Math.sin(u * 10 - age * 14 + tb.phase);
          tb.radii[k] = Math.max(0.025, (0.045 + arc * 0.11 * pulse) * scaleBoost * bridgeEnv * fade);
        }
        ctx.updateBoltGeo(tb.geo, tb.pts, tb.radii, 6);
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

      const healP = Math.max(0, (p - 0.32) / 0.68);
      casterRing.visible = healP > 0.02 && fade > 0.04;
      if (casterRing.visible) {
        casterRing.position.set(from.x, ctx.groundAtFrom + 0.35 + healP * 1.15 * scaleBoost, from.z);
        casterRing.rotation.z = age * 3.4 * ctx.castSpinSign;
        const rSc = (0.65 + Math.sin(healP * Math.PI) * 0.68) * scaleBoost;
        casterRing.scale.set(rSc, rSc, rSc * 0.7);
      }
      for (const ho of healOrbs) {
        ho.mesh.visible = healP > 0.04 && fade > 0.04;
        if (!ho.mesh.visible) continue;
        const a = ho.a0 + age * 4.2 * ctx.castSpinSign;
        ho.mesh.position.set(
          from.x + Math.cos(a) * ho.r,
          ctx.groundAtFrom + 0.25 + ho.h * healP,
          from.z + Math.sin(a) * ho.r,
        );
        ho.mesh.scale.setScalar(0.45 * scaleBoost * Math.sin(healP * Math.PI));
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
          sh.userData.pixelStyleAlwaysNative = true;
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

  const { group, particles, from, to, muzzle, groundAtTo, dirX, dirZ, perpX, perpZ, yaw, scaleBoost, castSpinSign, colBright, colMid, colDeep, skillId, skillType, styleProfile, geos } = ctx;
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

    // High-altitude airy ionized thunder-rim ring (strictly high >= 24m, open ring, translucent rim-glow
    // so dark thunderclouds NEVER block the angled camera's view of the battlefield ground!)
    const cloudMat = ctx.makeLambertMat(isHeavyDark ? 0x455078 : 0x567094, spec.haloHex, 0.46, 0.32);
    cloudMat.depthWrite = false;
    const clampedCloudScale = Math.min(1.65, clampedScale);
    for (let ci = 0; ci < 5; ci++) {
      const ca = (ci / 5) * Math.PI * 2 + 0.3;
      const cr = (2.6 + (ci % 2) * 0.9) * clampedCloudScale;
      const cm = new THREE.Mesh(geos.billowGeo, cloudMat);
      cm.name = `SkyStrike_HighRimCloud_${ci}`;
      cm.userData.pixelStyleAlwaysNative = true;
      cm.position.set(to.x + Math.cos(ca) * cr, groundAtTo + 24.5 + (ci % 2) * 1.1, to.z + Math.sin(ca) * cr);
      cm.scale.set(1.75 * clampedCloudScale, 0.58 * clampedCloudScale, 1.55 * clampedCloudScale);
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
        cloudMat.opacity = Math.min(1, p / 0.12) * fade * 0.3;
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
          sPt.set(tx + b.skyTiltX, ty + 24.8, tz + b.skyTiltZ);
          ePt.set(tx, THREE.MathUtils.lerp(ty + 23.2, ty, dropFrac), tz);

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
      additive: false,
      opacity: 0.9,
    });
    const innerRingMat = ctx.makeLitEnergyMat
      ? ctx.makeLitEnergyMat(colBright, 0.9, false, colMid, 0.5)
      : ctx.makeLambertMat(colBright, colMid, 0.55, 0.9);
    const debrisMat = ctx.makeGlossyMat
      ? ctx.makeGlossyMat(colMid, colBright, 0.34, 98, 0xffffff, 0.96)
      : ctx.makeLambertMat(colMid, colBright, 0.32, 0.96);

    const outerSkirt = new THREE.Mesh(geos.raggedBandGeo, dustMat);
    outerSkirt.position.set(to.x, groundAtTo + 0.14, to.z);
    outerSkirt.visible = false;

    const innerSkirt = new THREE.Mesh(geos.ringArcGeo ?? geos.raggedBandGeo, innerRingMat);
    innerSkirt.position.set(to.x, groundAtTo + 0.24, to.z);
    innerSkirt.visible = false;

    // Downward sculpted 3D kinetic compression torus rings (or falling glossy ice stalactites for `icicle_crash`!)
    const dropCount = Math.max(1, Math.min(14, Math.round(3 * eCount)));
    const dropMeshes: { mesh: THREE.Mesh; ox: number; oz: number; h0: number; sc: number }[] = [];
    for (let i = 0; i < dropCount; i++) {
      const m = new THREE.Mesh(
        isIcicle ? geos.spikeGeo : (geos.ringArcGeo ?? geos.raggedBandGeo),
        isIcicle ? debrisMat : innerRingMat,
      );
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
    const stompTracker = createForwardCasterTracker(ctx, {
      fallbackArrivalSec: 0.54,
      anticipationSec: 0.13,
      arriveProgress: 0.94,
    });
    const slamSec = 0.54;
    let slammed = false;
    let slamStartAge = slamSec;

    return {
      duration,
      lightIndex,
      update: (_dt, age, p) => {
        stompTracker.step(age);
        const fade = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
        ctx.syncStreamMat(dustMat, age * 2.1, fade * 0.88);
        innerRingMat.opacity = fade * 0.82;
        debrisMat.opacity = fade * 0.95;

        const readyToSlam = isIcicle
          ? age >= slamSec
          : age >= slamSec || (stompTracker.arrived && stompTracker.pos.y <= groundAtTo + 1.45);

        if (!readyToSlam) {
          const dp = smooth01(Math.min(1, age / slamSec));
          for (let i = 0; i < dropMeshes.length; i++) {
            const d = dropMeshes[i];
            d.mesh.visible = true;
            if (isIcicle) {
              d.mesh.position.set(to.x + d.ox, THREE.MathUtils.lerp(groundAtTo + d.h0, groundAtTo + 0.55, dp), to.z + d.oz);
              d.mesh.scale.set(0.45 * d.sc, 1.85 * d.sc, 0.45 * d.sc);
            } else {
              // Hug the live vaulting Pokémon 1:1 as it leaps & slams down onto the target!
              const ringOffsetY = (i - 1) * 0.32 * clampedScale;
              d.mesh.position.set(
                stompTracker.pos.x + d.ox * 0.22,
                Math.max(groundAtTo + 0.35, stompTracker.pos.y + ringOffsetY),
                stompTracker.pos.z + d.oz * 0.22,
              );
              const r = (1.35 - dp * 0.45 + i * 0.16) * d.sc;
              d.mesh.scale.set(r, 0.42 * d.sc, r);
            }
          }
          ctx.addFovPunch(-0.14 * dp);
        } else {
          if (!slammed) {
            slammed = true;
            slamStartAge = age;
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

          const bp = Math.min(1, (age - slamStartAge) / Math.max(0.25, duration - slamStartAge));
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

  // C. GOLD COIN RAIN (`make_it_rain`, `pay_day`) — Glittering spinning cascade of embossed Pokémon Koban gold coins!
  if (sub === 'gold_coin_rain') {
    const duration = 2.05 * styleProfile.durationScale;
    const coinMat = ctx.makeGlossyMat
      ? ctx.makeGlossyMat(0xffd43b, 0xf59f00, 0.56, 155, 0xfff9db, 1.0)
      : ctx.makeLambertMat(0xffd43b, 0xf59f00, 0.72);
    const glintMat = ctx.makeGlossyMat
      ? ctx.makeGlossyMat(0xfff3bf, 0xffd43b, 0.75, 180, 0xffffff, 1.0)
      : ctx.makeLambertMat(0xfff3bf, 0xffd43b, 0.85);
    const coinGeo = geos.kobanCoinGeo ?? geos.unitCylGeo;
    const hasKoban = Boolean(geos.kobanCoinGeo);
    const coinCount = Math.max(8, Math.min(96, Math.round(rnd(32, 42) * eCount)));
    const coins: { mesh: THREE.Mesh; tx: number; tz: number; arcH: number; delay: number; spinX: number; spinY: number; sc: number; bounced: boolean }[] = [];
    for (let i = 0; i < coinCount; i++) {
      const cm = new THREE.Mesh(coinGeo, i % 4 === 0 ? glintMat : coinMat);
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
        sc: rnd(0.22, 0.36) * scaleBoost * eSize,
        bounced: false,
      });
    }

    return {
      duration,
      lightIndex,
      update: (dt, _age, p) => {
        const fade = p > 0.76 ? Math.max(0, 1 - (p - 0.76) / 0.24) : 1;
        coinMat.opacity = fade;
        glintMat.opacity = fade;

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
            if (hasKoban) {
              c.mesh.scale.setScalar(c.sc);
            } else {
              c.mesh.scale.set(c.sc, c.sc * 0.16, c.sc);
            }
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

  // D. SCULPTED HD-2D OVERHEAD WEAPON / HAMMER / BONE / PINCER SLAM
  //    STRICTLY genuine physical weapon slam moves:
  //    `bone_club`, `shadow_bone`, `gigaton_hammer`, `ice_hammer`, `crabhammer`,
  //    `dragon_hammer`, `hammer_arm`, `wood_hammer`, `ivy_cudgel`
  //    Each skill uses bespoke sculpted 3D prop assemblies & a sweeping overhead anime swing arc from caster -> target!
  if (sub === 'anvil_slam' || sub === 'timber_smash') {
    const duration = 1.62 * styleProfile.durationScale;
    const idLow = ctx.skillId.toLowerCase();
    const isBone = idLow === 'bone_club' || idLow === 'shadow_bone';
    const isShadowBone = idLow === 'shadow_bone';
    const isGigaton = idLow === 'gigaton_hammer';
    const isIceHammer = idLow === 'ice_hammer';
    const isDragonHammer = idLow === 'dragon_hammer';
    const isCrab = idLow === 'crabhammer';
    const isHammerArm = idLow === 'hammer_arm';
    const isIvy = idLow === 'ivy_cudgel';
    const isWood = idLow === 'wood_hammer' || (sub === 'timber_smash' && !isIvy);

    const makeGloss = (c: number, e = 0x000000, ei = 0.25, sh = 120, sp = 0xffffff, op = 1.0) =>
      ctx.makeGlossyMat ? ctx.makeGlossyMat(c, e, ei, sh, sp, op) : ctx.makeLambertMat(c, e, ei, op);
    const makeEnergy = (c: number, op = 0.9, add = false, e = c, ei = 0.55) =>
      ctx.makeLitEnergyMat ? ctx.makeLitEnergyMat(c, op, add, e, ei) : ctx.makeLambertMat(c, e, ei, op);

    const fadeMats: { mat: THREE.Material; baseOp: number }[] = [];
    const trackMat = <T extends THREE.Material>(m: T, baseOp = 1.0): T => {
      fadeMats.push({ mat: m, baseOp });
      return m;
    };

    const clampedSc = Math.min(2.15, scaleBoost);
    const propScale = clampedSc * eSize;

    // Oriented swing rig: starts right beside/above the live caster (`getCasterPos`) when summoned,
    // rides the Pokémon's leap arc across the battlefield, and locks onto the strike pivot on touchdown!
    const pivotBack = (isBone ? 1.58 : 1.68) * propScale;
    const pivotHeight = (isBone ? 0.72 : 0.62) * clampedSc;
    const strikePivot = new THREE.Vector3(to.x - dirX * pivotBack, groundAtTo + pivotHeight, to.z - dirZ * pivotBack);
    const liveCasterTmp = new THREE.Vector3();
    const initCasterOk = ctx.getCasterPos ? ctx.getCasterPos(liveCasterTmp) : false;
    const startCarryPos = initCasterOk ? liveCasterTmp.clone() : from.clone();

    const aimGroup = new THREE.Group();
    aimGroup.position.set(startCarryPos.x + perpX * 0.28 * clampedSc, startCarryPos.y + 0.35 * clampedSc, startCarryPos.z + perpZ * 0.28 * clampedSc);
    aimGroup.rotation.y = yaw;
    group.add(aimGroup);

    const swingArm = new THREE.Group();
    aimGroup.add(swingArm);

    // Crisp glowing summon ring flashing right around the weapon as the Pokémon conjures it overhead!
    const summonHaloMat = trackMat(makeEnergy(isCrab ? 0x38bdf8 : isIceHammer ? 0xbae6fd : isGigaton ? 0xf9a8d4 : isShadowBone ? 0x38bdf8 : isIvy || isWood ? 0x86efac : colBright, 0.85, false, 0xffffff, 0.75), 0.85);
    const summonHalo = new THREE.Mesh(geos.ringArcGeo ?? geos.sonicRingGeo ?? geos.unitCylGeo, summonHaloMat);
    summonHalo.position.set(0, 0.95, 0);
    summonHalo.visible = false;
    swingArm.add(summonHalo);

    // Optional articulated animation handles per weapon type
    let crabUpperJaw: THREE.Object3D | null = null;
    let crabLowerJaw: THREE.Object3D | null = null;
    const shadowWisps: { mesh: THREE.Mesh; endSign: number; a: number; r: number; ph: number }[] = [];
    const shadowOrbMats = isShadowBone
      ? createPixelOrbPaletteMats(ctx.makeBasicMat, ctx.makeLambertMat, 0xe0f2fe, 0x38bdf8, 0x7c3aed, 0x1e1b4b)
      : null;
    let crystalHeadMat: THREE.Material | null = null;

    if (isBone) {
      // 1 & 2. `bone_club` & `shadow_bone` — Prehistoric Sculpted Femur Bone with leather/talisman grip wrap!
      const boneMat = trackMat(
        isShadowBone
          ? makeGloss(0xede9fe, 0x7c3aed, 0.44, 128, 0xc4b5fd, 0.98)
          : makeGloss(0xfaf3e3, 0xd4a373, 0.16, 95, 0xfffdf5, 1.0),
        isShadowBone ? 0.98 : 1.0,
      );
      const wrapMat = trackMat(
        isShadowBone
          ? makeGloss(0x312e81, 0x38bdf8, 0.48, 125, 0xbae6fd, 1.0)
          : makeGloss(0x7c4a27, 0x451a03, 0.14, 55, 0xfde68a, 1.0),
        1.0,
      );
      const boneMesh = new THREE.Mesh(geos.sculptedBoneGeo ?? geos.taperedCylGeo, boneMat);
      boneMesh.position.set(0, 1.46, 0);
      boneMesh.scale.set(1.38, 1.32, 1.28);
      swingArm.add(boneMesh);

      // Sculpted leather/talisman grip collar & dual tie rings around lower-mid shaft
      const grip = new THREE.Mesh(geos.unitCylGeo, wrapMat);
      grip.position.set(0, 0.92, 0);
      grip.scale.set(0.24, 0.56, 0.22);
      swingArm.add(grip);
      for (const ry of [0.68, 0.92, 1.16]) {
        const band = new THREE.Mesh(geos.ringArcGeo ?? geos.sonicRingGeo ?? geos.unitCylGeo, wrapMat);
        band.position.set(0, ry, 0);
        band.scale.set(0.26, 0.28, 0.24);
        swingArm.add(band);
      }

      if (isShadowBone && shadowOrbMats) {
        // Eerie ghostly cyan-violet spirit flames wreathing both condyle ends!
        for (let i = 0; i < 8; i++) {
          const endSign = i < 5 ? 1 : -1;
          const m = new THREE.Mesh(geos.microOrbGeo, i % 3 === 0 ? shadowOrbMats.coreMat : shadowOrbMats.midMat);
          swingArm.add(m);
          shadowWisps.push({
            mesh: m,
            endSign,
            a: (i / 5) * Math.PI * 2,
            r: endSign > 0 ? 0.42 : 0.28,
            ph: rnd(0, Math.PI * 2),
          });
        }
      }
    } else if (isCrab) {
      // 3. `crabhammer` — Giant Articulated Glossy Crimson-Coral Crustacean Pincer Claw!
      const shellMat = trackMat(makeGloss(0xe63946, 0x991b1b, 0.24, 155, 0xffedd5, 1.0), 1.0);
      const ridgeMat = trackMat(makeGloss(0xfca5a5, 0xfb7185, 0.32, 130, 0xffffff, 1.0), 1.0);
      const jointMat = trackMat(makeGloss(0xfef3c7, 0xd97706, 0.18, 90, 0xffffff, 1.0), 1.0);

      // Armored forearm stalk & rounded scarlet wrist carapace
      const stalk = new THREE.Mesh(geos.taperedCylGeo, shellMat);
      stalk.position.set(0, 0.56, 0);
      stalk.scale.set(0.32, 0.95, 0.28);
      const palm = new THREE.Mesh(geos.microOrbGeo, shellMat);
      palm.position.set(0, 1.16, 0);
      palm.scale.set(1.38, 1.25, 1.48);
      const wristBand = new THREE.Mesh(geos.ringArcGeo ?? geos.sonicRingGeo ?? geos.unitCylGeo, jointMat);
      wristBand.position.set(0, 0.94, 0);
      wristBand.scale.set(0.42, 0.45, 0.42);
      swingArm.add(stalk, palm, wristBand);

      // Twin serrated curved pincers mounted in an angled 3/4 profile clamping plane so teeth read crisply from top-down camera!
      const clawRig = new THREE.Group();
      clawRig.position.set(0, 1.32, 0);
      clawRig.rotation.set(0.24, Math.PI * 0.5 + 0.42, 0.15);
      swingArm.add(clawRig);

      const upper = new THREE.Mesh(geos.pincerGeo ?? geos.beveledBladeGeo ?? geos.spikeGeo, shellMat);
      upper.position.set(-0.08, 0.08, 0);
      upper.scale.set(0.92, 0.95, 1.08);
      clawRig.add(upper);
      crabUpperJaw = upper;

      const lower = new THREE.Mesh(geos.pincerGeo ?? geos.beveledBladeGeo ?? geos.spikeGeo, ridgeMat);
      lower.position.set(0.08, 0.05, 0);
      lower.scale.set(0.76, -0.78, 0.92);
      clawRig.add(lower);
      crabLowerJaw = lower;
    } else if (isHammerArm) {
      // 4. `hammer_arm` — Burnished Armored Martial Gauntlet Fist & Kinetic Forearm!
      const fistMat = trackMat(makeGloss(0xea580c, 0xf97316, 0.42, 145, 0xffedd5, 1.0), 1.0);
      const cuffMat = trackMat(makeGloss(0xfbbf24, 0xd97706, 0.45, 160, 0xffffff, 1.0), 1.0);
      const armMat = trackMat(makeGloss(0x7c2d12, 0xea580c, 0.3, 110, 0xfdba74, 1.0), 1.0);

      const forearm = new THREE.Mesh(geos.taperedCylGeo, armMat);
      forearm.position.set(0, 0.88, 0);
      forearm.scale.set(0.36, 1.48, 0.36);
      const cuff = new THREE.Mesh(geos.ringArcGeo ?? geos.sonicRingGeo ?? geos.unitCylGeo, cuffMat);
      cuff.position.set(0, 1.44, 0);
      cuff.scale.set(0.46, 0.55, 0.46);
      const fist = new THREE.Mesh(geos.sculptedFistGeo ?? geos.beveledCubeGeo ?? geos.microOrbGeo, fistMat);
      fist.position.set(0, 1.98, 0.08);
      fist.rotation.set(-0.32, 0, 0);
      fist.scale.set(1.18, 1.18, 1.24);
      swingArm.add(forearm, cuff, fist);
    } else if (isWood || isIvy) {
      // 5 & 6. `wood_hammer` (Iron-hooped oak barrel mallet + leaves) & `ivy_cudgel` (Ogerpon's vine-wrapped jeweled briar cudgel!)
      const barkMat = trackMat(
        isIvy
          ? makeGloss(0x3f6212, 0x166534, 0.24, 75, 0xd9f99d, 1.0)
          : makeGloss(0x7c4d2b, 0x3b2212, 0.16, 65, 0xfde68a, 1.0),
        1.0,
      );
      const trimMat = trackMat(
        isIvy
          ? makeGloss(0x22c55e, 0x15803d, 0.42, 115, 0xdcfce7, 1.0)
          : makeGloss(0x475569, 0x94a3b8, 0.25, 140, 0xffffff, 1.0),
        1.0,
      );
      const leafMat = trackMat(makeGloss(0x40c057, 0x2b8a3e, 0.36, 95, 0xd8f5a2, 1.0), 1.0);
      const gemMat = trackMat(makeGloss(0x2dd4bf, 0x14b8a6, 0.62, 170, 0xffffff, 1.0), 1.0);

      if (isIvy) {
        // Tapered gnarled cudgel shaft expanding into heavy briar club crown
        const shaft = new THREE.Mesh(geos.taperedCylGeo, barkMat);
        shaft.position.set(0, 1.18, 0);
        shaft.rotation.x = Math.PI; // wider at top (+Y), narrower grip at bottom!
        shaft.scale.set(0.46, 2.15, 0.46);
        swingArm.add(shaft);

        // Twin spiral bright-jade ivy vines coiling up the cudgel
        for (let i = 0; i < 2; i++) {
          const vine = new THREE.Mesh(geos.crookedVineGeo, trimMat);
          vine.position.set(0, 0.38, 0);
          vine.rotation.y = i * Math.PI;
          vine.scale.set(0.36, 1.65, 0.36);
          swingArm.add(vine);
        }

        // 4 faceted elemental mask gems embedded around the club crown + lush ivy leaves
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
          const gem = new THREE.Mesh(geos.diamondGemGeo ?? geos.beveledCubeGeo ?? geos.microOrbGeo, gemMat);
          gem.position.set(Math.cos(a) * 0.42, 1.86, Math.sin(a) * 0.42);
          gem.rotation.set(Math.sin(a) * 0.45, a, -Math.cos(a) * 0.45);
          gem.scale.setScalar(0.28);
          swingArm.add(gem);

          const leaf = new THREE.Mesh(geos.sculptedPetalGeo ?? geos.diamondGemGeo ?? geos.spikeGeo, leafMat);
          leaf.position.set(Math.cos(a + 0.4) * 0.36, 1.48, Math.sin(a + 0.4) * 0.36);
          leaf.rotation.set(0.65, a + 0.4, 0.35);
          leaf.scale.setScalar(0.55);
          swingArm.add(leaf);
        }
      } else {
        // `wood_hammer`: Stout oak handle + horizontal iron-hooped barrel mallet head + sprouting leaves!
        const handle = new THREE.Mesh(geos.unitCylGeo, barkMat);
        handle.position.set(0, 0.98, 0);
        handle.scale.set(0.15, 1.92, 0.15);
        const pommel = new THREE.Mesh(geos.ringArcGeo ?? geos.sonicRingGeo ?? geos.unitCylGeo, trimMat);
        pommel.position.set(0, 0.14, 0);
        pommel.scale.set(0.2, 0.24, 0.2);

        const malletHead = new THREE.Mesh(geos.unitCylGeo, barkMat);
        malletHead.position.set(0, 1.96, 0);
        malletHead.rotation.x = Math.PI * 0.5; // faces aligned with ±Z so strike face slams flat down!
        malletHead.scale.set(0.58, 1.56, 0.58);
        swingArm.add(handle, pommel, malletHead);

        // Twin forged dark-iron barrel hoops binding the oak mallet
        for (const hz of [-0.52, 0.52]) {
          const hoop = new THREE.Mesh(geos.ringArcGeo ?? geos.sonicRingGeo ?? geos.unitCylGeo, trimMat);
          hoop.position.set(0, 1.96, hz);
          hoop.rotation.x = Math.PI * 0.5;
          hoop.scale.set(0.6, 0.55, 0.6);
          swingArm.add(hoop);
        }

        // Fresh forest leaf sprouts bursting from the wooden shoulders
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2 + 0.4;
          const lf = new THREE.Mesh(geos.sculptedPetalGeo ?? geos.diamondGemGeo ?? geos.spikeGeo, leafMat);
          lf.position.set(Math.cos(a) * 0.46, 2.32, Math.sin(a) * 0.32);
          lf.rotation.set(0.45, a, 0.42);
          lf.scale.setScalar(0.56);
          swingArm.add(lf);
        }
      }
    } else {
      // 7, 8, 9. `gigaton_hammer` (Forged steel + rose gold), `ice_hammer` (Deep glacial sapphire crystal!), `dragon_hammer` (Obsidian-gold horned war-mace!)
      const headMat = trackMat(
        isGigaton
          ? makeGloss(0xcbd5e1, 0x64748b, 0.28, 175, 0xffffff, 1.0)
          : isIceHammer
            ? makeGloss(0x38bdf8, 0x0284c7, 0.36, 185, 0xffffff, 0.94)
            : isDragonHammer
              ? makeGloss(0x312e81, 0x6366f1, 0.44, 150, 0xc7d2fe, 1.0)
              : makeGloss(colMid, colBright, 0.36, 145, 0xffffff, 1.0),
        isIceHammer ? 0.94 : 1.0,
      );
      const accentMat = trackMat(
        isGigaton
          ? makeGloss(0xf472b6, 0xec4899, 0.42, 165, 0xffe4e6, 1.0)
          : isIceHammer
            ? makeGloss(0xe0f2fe, 0x7dd3fc, 0.52, 180, 0xffffff, 0.96)
            : isDragonHammer
              ? makeGloss(0xfbbf24, 0xd97706, 0.46, 155, 0xfef3c7, 1.0)
              : makeGloss(colBright, colMid, 0.38, 140, 0xffffff, 1.0),
        1.0,
      );
      const haftMat = trackMat(
        makeGloss(isGigaton ? 0x334155 : isIceHammer ? 0x0c4a6e : 0x1e1b4b, 0x475569, 0.2, 120, 0xe2e8f0, 1.0),
        1.0,
      );

      // Tapered forged battle haft + faceted pommel
      const haft = new THREE.Mesh(geos.unitCylGeo, haftMat);
      haft.position.set(0, 1.02, 0);
      haft.scale.set(0.135, 2.02, 0.135);
      const pommel = new THREE.Mesh(geos.diamondGemGeo ?? geos.beveledCubeGeo ?? geos.microOrbGeo, accentMat);
      pommel.position.set(0, 0.08, 0);
      pommel.scale.setScalar(0.24);
      const neckCollar = new THREE.Mesh(geos.ringArcGeo ?? geos.sonicRingGeo ?? geos.unitCylGeo, accentMat);
      neckCollar.position.set(0, 1.52, 0);
      neckCollar.scale.set(0.24, 0.32, 0.24);

      // Heavy forged beveled octagonal warhammer head (rotated so twin strike faces align with ±Z!)
      const head = new THREE.Mesh(geos.warhammerHeadGeo ?? geos.beveledCubeGeo ?? geos.unitCylGeo, headMat);
      head.position.set(0, 1.98, 0);
      head.rotation.y = Math.PI * 0.5;
      head.scale.setScalar(isGigaton ? 1.12 : 0.98);
      swingArm.add(haft, pommel, neckCollar, head);

      // Distinctive trim details per legendary hammer
      if (isGigaton) {
        // Tinkaton's iconic rose-gold riveted collar bands around both heavy strike ends
        for (const rz of [-0.62, 0.62]) {
          const band = new THREE.Mesh(geos.ringArcGeo ?? geos.sonicRingGeo ?? geos.unitCylGeo, accentMat);
          band.position.set(0, 1.98, rz);
          band.rotation.x = Math.PI * 0.5;
          band.scale.set(0.62, 0.52, 0.62);
          swingArm.add(band);
        }
      } else if (isIceHammer) {
        // Glacial crystal crown spikes jutting from the ice hammer shoulders
        for (const sign of [-1, 1]) {
          const shard = new THREE.Mesh(geos.diamondGemGeo ?? geos.spikeGeo, accentMat);
          shard.position.set(sign * 0.44, 2.36, -0.18);
          shard.rotation.set(-0.35, 0, -sign * 0.52);
          shard.scale.set(0.24, 0.58, 0.24);
          swingArm.add(shard);
        }
        const crest = new THREE.Mesh(geos.snowCrystalGeo ?? geos.diamondGemGeo ?? geos.spikeGeo, accentMat);
        crest.position.set(0, 2.52, 0);
        crest.scale.setScalar(0.42);
        swingArm.add(crest);
      } else if (isDragonHammer) {
        // Twin swept gilded dragon horns + glowing amber core jewel
        for (const sign of [-1, 1]) {
          const horn = new THREE.Mesh(geos.beveledBladeGeo ?? geos.spikeGeo, accentMat);
          horn.position.set(sign * 0.36, 2.28, -0.16);
          horn.rotation.set(-0.48, 0, -sign * 0.64);
          horn.scale.set(0.55, 0.95, 0.55);
          swingArm.add(horn);
        }
        const coreGem = new THREE.Mesh(geos.diamondGemGeo ?? geos.microOrbGeo, accentMat);
        coreGem.position.set(0, 2.0, 0.52);
        coreGem.scale.set(0.32, 0.36, 0.22);
        swingArm.add(coreGem);
      }
    }

    // Dynamic 3D beveled motion-smear slash arc sweeping in the vertical YZ swing plane!
    const smearHex = isCrab ? 0x38bdf8 : isIceHammer ? 0xbae6fd : isGigaton ? 0xf9a8d4 : isShadowBone ? 0x38bdf8 : isIvy || isWood ? 0x86efac : colBright;
    const smearMat = trackMat(makeEnergy(smearHex, 0.9, false, colMid, 0.6), 0.9);
    const smearArc = new THREE.Mesh(geos.crescentSlashGeo, smearMat);
    smearArc.position.set(0, 0.45 * clampedSc, 0.45 * propScale);
    smearArc.rotation.set(0, Math.PI * 0.5, 0);
    smearArc.visible = false;
    aimGroup.add(smearArc);

    // Sleek crisp 3D shockwave flash ring + volumetric PIXEL_PUFF dust/splash ring beads (NO thick pastel hula hoop!)
    const ringMat = trackMat(makeEnergy(smearHex, 0.72, false, colMid, 0.55), 0.72);
    const shockRing = new THREE.Mesh(geos.ringArcGeo ?? geos.sonicRingGeo ?? geos.crescentSlashGeo, ringMat);
    shockRing.position.set(to.x, groundAtTo + 0.14, to.z);
    shockRing.visible = false;
    group.add(shockRing);

    const impactBeadMat = trackMat(
      makeGloss(
        isCrab ? 0xbae6fd : isIceHammer ? 0xe0f2fe : isShadowBone ? 0x7c3aed : isWood || isIvy ? 0x86efac : 0xfef3c7,
        smearHex,
        0.38,
        85,
        0xffffff,
        0.92,
      ),
      0.92,
    );
    const beadGeo = isIceHammer
      ? (geos.snowCrystalGeo ?? geos.diamondGemGeo ?? geos.microOrbGeo)
      : isCrab
        ? (geos.waveCrestGeo ?? geos.microOrbGeo)
        : geos.microOrbGeo;
    const impactBeads: { mesh: THREE.Mesh; a: number; sc: number; hPeak: number }[] = [];
    for (let i = 0; i < 10; i++) {
      const bm = new THREE.Mesh(beadGeo, impactBeadMat);
      bm.visible = false;
      group.add(bm);
      impactBeads.push({
        mesh: bm,
        a: (i / 10) * Math.PI * 2 + rnd(-0.14, 0.14),
        sc: rnd(0.45, 0.85) * clampedSc,
        hPeak: rnd(0.35, 1.05) * clampedSc,
      });
    }

    let slammed = false;
    const impactParticlesKind = isCrab
      ? PARTICLE_KIND.WATER
      : isIceHammer
        ? PARTICLE_KIND.ICE
        : isWood || isIvy
          ? PARTICLE_KIND.LEAF
          : isShadowBone
            ? PARTICLE_KIND.FIRE
            : PARTICLE_KIND.ROCK;
    const impactPalette = isCrab
      ? [0xffffff, 0xbae6fd, 0x38bdf8, 0x0284c7]
      : isIceHammer
        ? [0xffffff, 0xe0f2fe, 0x7dd3fc, 0x0284c7]
        : isGigaton
          ? [0xffffff, 0xf9a8d4, 0xcbd5e1, 0xfbbf24]
          : isShadowBone
            ? [0xffffff, 0x38bdf8, 0x7c3aed, 0x1e1b4b]
            : isWood || isIvy
              ? [0x6b4f35, 0x40c057, 0xa9e34b, 0xfde047]
              : [0xffffff, colBright, colMid, 0xd4a373];

    // Age-synchronized leap milestones matching caster `leap_slam` (`0.92s`, touchdown at `t ≈ 0.534s`)!
    const totalDur = Math.max(duration, 1.68 * styleProfile.durationScale);
    const carryEndSec = Math.min(totalDur * 0.32, 0.42);
    const slamEndSec = Math.min(totalDur * 0.44, 0.56);
    let summonBurstFired = false;
    const carrySnapPos = new THREE.Vector3().copy(aimGroup.position);

    return {
      duration: totalDur,
      lightIndex,
      update: (_dt, age, p) => {
        const fade = p > 0.74 ? Math.max(0, 1 - (p - 0.74) / 0.26) : 1;
        for (const fm of fadeMats) {
          (fm.mat as THREE.MeshLambertMaterial).opacity = fade * fm.baseOp;
        }
        if (crystalHeadMat && ctx.syncCrystalBarrierMat) {
          ctx.syncCrystalBarrierMat(crystalHeadMat, age, fade * 0.94, Math.min(1, p / 0.24), age > slamEndSec ? Math.min(1, (age - slamEndSec) / 0.45) : 0);
        }
        if (shadowOrbMats) {
          shadowOrbMats.setFade(fade);
          for (const sw of shadowWisps) {
            const ang = sw.a + age * 6.5 * ctx.castSpinSign;
            const cy = sw.endSign > 0 ? 2.22 : 0.46;
            sw.mesh.position.set(Math.cos(ang) * sw.r, cy + Math.sin(age * 9 + sw.ph) * 0.14, Math.sin(ang) * sw.r);
            sw.mesh.scale.setScalar((0.36 + 0.14 * Math.sin(age * 11 + sw.ph)) * (sw.endSign > 0 ? 1.15 : 0.85));
          }
        }

        const hasLiveCaster = ctx.getCasterPos ? ctx.getCasterPos(liveCasterTmp) : false;
        const casterMovedDist = hasLiveCaster ? Math.hypot(liveCasterTmp.x - startCarryPos.x, liveCasterTmp.z - startCarryPos.z) : 0;
        const casterAirLift = hasLiveCaster ? liveCasterTmp.y - startCarryPos.y : 0;
        const casterIsLeaping = hasLiveCaster && (casterMovedDist > 0.28 || casterAirLift > 0.25);

        if (age < carryEndSec) {
          // Phase 1: Summon right beside/above the Pokémon's head & carry overhead along the Pokémon's live leap arc!
          const cT = Math.min(1, age / Math.max(0.08, carryEndSec));
          const popT = easeOutCubic(Math.min(1, cT / 0.28));

          // Summon halo ring & sparkle pop right at the Pokémon on frame 1!
          if (!summonBurstFired && age >= 0.01) {
            summonBurstFired = true;
            const sx = hasLiveCaster ? liveCasterTmp.x : startCarryPos.x;
            const sy = (hasLiveCaster ? liveCasterTmp.y : startCarryPos.y) + 0.75 * clampedSc;
            const sz = hasLiveCaster ? liveCasterTmp.z : startCarryPos.z;
            particles.spawnBurst({
              x: sx,
              y: sy,
              z: sz,
              kind: PARTICLE_KIND.ENERGY,
              count: 10,
              speedMin: 1.8,
              speedMax: 4.8,
              upBias: 1.8,
              spread: 0.95,
              radiusMin: 0.06,
              radiusMax: 0.12,
              lifeMin: 0.28,
              lifeMax: 0.56,
              palette: impactPalette,
            });
          }
          const haloP = Math.min(1, cT / 0.42);
          summonHalo.visible = haloP < 1;
          if (summonHalo.visible) {
            const hFade = Math.sin(haloP * Math.PI);
            summonHaloMat.opacity = hFade * 0.82;
            const hR = 0.42 + easeOutCubic(haloP) * 0.95;
            summonHalo.scale.set(hR, 0.24 * hFade, hR);
            summonHalo.rotation.y = age * 7.5;
          }

          if (casterIsLeaping || (hasLiveCaster && cT < 0.34)) {
            // Ride 1:1 RIGHT ABOVE / BESIDE the leaping Pokémon every single frame!
            const sideAmt = (1 - cT * 0.65) * 0.32 * clampedSc;
            aimGroup.position.set(
              liveCasterTmp.x + perpX * sideAmt,
              liveCasterTmp.y + 0.28 * clampedSc,
              liveCasterTmp.z + perpZ * sideAmt,
            );
          } else {
            // Fallback when caster stands stationary (or headless tests): visibly summon beside caster then leap in a clean arc!
            const baseOrigin = hasLiveCaster ? liveCasterTmp : startCarryPos;
            const autoArc = smooth01(Math.max(0, (cT - 0.24) / 0.76));
            const arcLift = Math.sin(autoArc * Math.PI) * 2.45 * clampedSc;
            const sideAmt = (1 - autoArc) * 0.32 * clampedSc;
            aimGroup.position.set(
              THREE.MathUtils.lerp(baseOrigin.x + perpX * sideAmt, strikePivot.x, autoArc),
              THREE.MathUtils.lerp(baseOrigin.y + 0.32 * clampedSc, strikePivot.y + 0.85 * clampedSc, autoArc) + arcLift,
              THREE.MathUtils.lerp(baseOrigin.z + perpZ * sideAmt, strikePivot.z, autoArc),
            );
          }
          carrySnapPos.copy(aimGroup.position);

          // Cock weapon heroically overhead & slightly back as the Pokémon sails toward target!
          const cockT = smooth01(cT);
          swingArm.rotation.set(THREE.MathUtils.lerp(-0.22, -1.08, cockT), 0, Math.sin(cT * Math.PI) * 0.14);
          swingArm.scale.setScalar(propScale * (0.22 + 0.88 * popT));
          if (crabUpperJaw && crabLowerJaw) {
            crabUpperJaw.rotation.z = Math.PI * 0.5 - 0.46 * cockT;
            crabLowerJaw.rotation.z = Math.PI * 0.5 + 0.46 * cockT;
          }
          smearArc.visible = false;
          ctx.addFovPunch(-0.12 * cockT);
        } else if (age < slamEndSec) {
          // Phase 2: Descending arrival & high-velocity anime arc smash straight down onto target!
          summonHalo.visible = false;
          const sp = smooth01((age - carryEndSec) / Math.max(0.06, slamEndSec - carryEndSec));
          const whip = sp * sp * (3 - 2 * sp);
          const endPitch = isBone || isCrab ? 1.24 : 1.42;

          // Smoothly converge from live descending caster position onto exact strike pivot right at touchdown!
          if (casterIsLeaping) {
            const lockT = smooth01(sp);
            aimGroup.position.set(
              THREE.MathUtils.lerp(liveCasterTmp.x, strikePivot.x, lockT),
              THREE.MathUtils.lerp(liveCasterTmp.y + 0.18 * clampedSc, strikePivot.y, lockT),
              THREE.MathUtils.lerp(liveCasterTmp.z, strikePivot.z, lockT),
            );
          } else {
            aimGroup.position.lerpVectors(carrySnapPos, strikePivot, smooth01(sp));
          }

          swingArm.rotation.set(THREE.MathUtils.lerp(-1.08, endPitch, whip), 0, 0);
          swingArm.scale.setScalar(propScale * (1.1 + 0.08 * Math.sin(sp * Math.PI)));
          if (crabUpperJaw && crabLowerJaw) {
            // Pincer snaps violently shut right onto the target!
            const snap = Math.max(0.05, 0.46 * (1 - whip));
            crabUpperJaw.rotation.z = Math.PI * 0.5 - snap;
            crabLowerJaw.rotation.z = Math.PI * 0.5 + snap;
          }

          // Vertical beveled swing motion smear flashes along the downswing arc
          const smearEnv = Math.sin(sp * Math.PI);
          smearArc.visible = smearEnv > 0.05;
          smearArc.rotation.set(THREE.MathUtils.lerp(-0.4, 0.75, whip), Math.PI * 0.5, 0);
          smearArc.scale.set(propScale * 1.95 * smearEnv, propScale * 1.45, propScale * 1.95 * smearEnv);

          if (sp > 0.78 && !slammed) {
            slammed = true;
            ctx.addShake(isGigaton ? 0.92 : 0.76);
            ctx.addFovPunch(isGigaton ? 0.72 : 0.58);
            particles.spawnBurst({
              x: to.x,
              y: groundAtTo + 0.48,
              z: to.z,
              kind: impactParticlesKind,
              count: isGigaton ? 34 : 26,
              speedMin: 4.8,
              speedMax: 13.8,
              upBias: 4.0,
              spread: 2.0,
              radiusMin: 0.1,
              radiusMax: 0.22,
              lifeMin: 0.78,
              lifeMax: 1.72,
              palette: impactPalette,
            });
          }
        } else {
          // Phase 3: Heavy elastic ground rebound + sleek fast-fading shockwave flash & radial burst debris!
          summonHalo.visible = false;
          aimGroup.position.copy(strikePivot);
          const bp = Math.min(1, (age - slamEndSec) / Math.max(0.15, totalDur - slamEndSec));
          const endPitch = isBone || isCrab ? 1.24 : 1.42;
          const rebound = Math.sin(Math.min(1, bp * 3.8) * Math.PI) * -0.14 * Math.exp(-bp * 3.5);
          swingArm.rotation.set(endPitch + rebound, 0, 0);
          swingArm.scale.setScalar(propScale * 1.1 * (0.68 + 0.32 * fade));
          if (crabUpperJaw && crabLowerJaw) {
            crabUpperJaw.rotation.z = Math.PI * 0.5 - 0.05;
            crabLowerJaw.rotation.z = Math.PI * 0.5 + 0.05;
          }
          smearArc.visible = false;

          const bs = easeOutCubic(bp);
          const env = Math.sin(bp * Math.PI);
          const ringFade = Math.pow(Math.max(0, 1 - bp * 1.25), 1.35);
          shockRing.visible = ringFade > 0.03;
          ringMat.opacity = ringFade * 0.68;
          const ringR = (0.55 + bs * 2.25) * clampedSc;
          shockRing.scale.set(ringR, 0.24 * clampedSc * ringFade, ringR);
          shockRing.rotation.y = age * 2.4 * ctx.castSpinSign;

          for (const ib of impactBeads) {
            ib.mesh.visible = env > 0.04;
            const rr = (0.52 + bs * 2.65) * clampedSc;
            const gx = to.x + Math.cos(ib.a) * rr;
            const gz = to.z + Math.sin(ib.a) * rr;
            const gy = ctx.sampleGroundY(gx, gz);
            ib.mesh.position.set(gx, gy + 0.22 + Math.sin(bp * Math.PI) * ib.hPeak, gz);
            ib.mesh.rotation.set(age * 4.5, ib.a, age * 3.2);
            ib.mesh.scale.setScalar(ib.sc * (0.45 + 0.65 * env));
          }
        }
        if (lightIndex >= 0) {
          const lx = age < slamEndSec ? aimGroup.position.x : to.x;
          const ly = age < slamEndSec ? aimGroup.position.y + 1.2 : groundAtTo + 1.8;
          const lz = age < slamEndSec ? aimGroup.position.z : to.z;
          ctx.lights[lightIndex].position.set(lx, ly, lz);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * (isGigaton ? 4.8 : 3.9) * clampedSc;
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

  // F. TRI-ELEMENT BEAM (`tri_attack`, `psybeam`, `signal_beam`)
  //    3 intertwined true-3D braided sinusoidal energy tubes + glowing 3D elemental muzzle/impact orbs + prism ring!
  if (sub === 'tri_element_beam') {
    const duration = 1.7 * styleProfile.durationScale;
    const isTri = skillId.toLowerCase() === 'tri_attack';
    const triCols: readonly [number, number, number][] = isTri
      ? [
          [0xfff3b0, 0xff6b1a, 0xc92a2a], // Fire
          [0xffffff, 0x66e8ff, 0x0284c7], // Ice
          [0xffffff, 0xffe066, 0xeab308], // Electric
        ]
      : [
          [0xffffff, colBright, colDeep],
          [0xfff3bf, 0xf472b6, 0x9333ea],
          [0xe0f7ff, 0x22d3ee, 0x0284c7],
        ];
    const makeLitE = ctx.makeLitEnergyMat
      ? ctx.makeLitEnergyMat
      : (c: number, op = 0.92, _add = false, e = c, ei = 0.5) => ctx.makeLambertMat(c, e, ei, op);
    const makeGloss = ctx.makeGlossyMat
      ? ctx.makeGlossyMat
      : (c: number, e = 0, ei = 0, _sh = 96, _sp = 0xffffff, op = 1.0) => ctx.makeLambertMat(c, e, ei, op);

    const SEG_PTS = 12;
    const beams: {
      geo: THREE.BufferGeometry;
      mesh: THREE.Mesh;
      mat: THREE.MeshPhongMaterial | THREE.MeshLambertMaterial;
      orb: THREE.Mesh;
      pts: THREE.Vector3[];
      radii: number[];
      phase: number;
    }[] = [];
    for (let i = 0; i < 3; i++) {
      const m = makeLitE(triCols[i][1], 0.92, false, triCols[i][0], 0.55);
      const geo = ctx.allocBoltGeo(SEG_PTS, 6);
      const mesh = new THREE.Mesh(geo, m);
      const orb = new THREE.Mesh(geos.microOrbGeo, makeGloss(triCols[i][0], triCols[i][1], 0.6, 148, 0xffffff, 0.96));
      group.add(mesh, orb);
      beams.push({
        geo,
        mesh,
        mat: m,
        orb,
        pts: Array.from({ length: SEG_PTS }, () => new THREE.Vector3()),
        radii: Array.from({ length: SEG_PTS }, () => 0.12),
        phase: (i / 3) * Math.PI * 2,
      });
    }
    const burstRing = new THREE.Mesh(geos.sonicRingGeo ?? geos.raggedBandGeo, makeLitE(triCols[0][0], 0.9, false, triCols[1][1], 0.52));
    burstRing.position.set(to.x, groundAtTo + 0.95, to.z);
    group.add(burstRing);
    let emitAcc = 0;

    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        const fade = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
        const reach = smooth01(Math.min(1, p / 0.28));
        for (let i = 0; i < beams.length; i++) {
          const b = beams[i];
          b.mat.opacity = fade * 0.92;
          const orbMat = b.orb.material as THREE.MeshPhongMaterial;
          orbMat.opacity = fade * 0.96;
          for (let k = 0; k < SEG_PTS; k++) {
            const frac = (k / (SEG_PTS - 1)) * reach;
            const ang = b.phase + age * 11.5 - frac * 10.5;
            const braidR = (0.14 + Math.sin(frac * Math.PI) * 0.28) * scaleBoost;
            b.pts[k].set(
              THREE.MathUtils.lerp(muzzle.x, to.x, frac) + perpX * Math.cos(ang) * braidR,
              THREE.MathUtils.lerp(muzzle.y + 0.15, groundAtTo + 0.95, frac) + Math.sin(ang) * braidR,
              THREE.MathUtils.lerp(muzzle.z, to.z, frac) + perpZ * Math.cos(ang) * braidR,
            );
            b.radii[k] = Math.max(0.03, (0.13 + 0.06 * Math.sin(frac * Math.PI)) * scaleBoost * fade);
          }
          ctx.updateBoltGeo(b.geo, b.pts, b.radii, 6);
          const orbA = b.phase + age * 9.0;
          b.orb.position.set(
            muzzle.x + perpX * Math.cos(orbA) * 0.36 * scaleBoost,
            muzzle.y + 0.15 + Math.sin(orbA) * 0.36 * scaleBoost,
            muzzle.z + perpZ * Math.cos(orbA) * 0.36 * scaleBoost,
          );
          b.orb.scale.setScalar((0.48 + 0.14 * Math.sin(age * 20 + i)) * scaleBoost * fade);
        }
        burstRing.visible = reach > 0.65 && fade > 0.05;
        burstRing.rotation.set(0.15, yaw, age * 5.0);
        const brSc = (0.55 + Math.sin(p * Math.PI) * 1.35) * scaleBoost;
        burstRing.scale.set(brSc, brSc, brSc * 0.6);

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
            palette: [triCols[0][1], triCols[1][1], triCols[2][1], 0xffffff],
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
    const shockMat = ctx.makeLitEnergyMat
      ? ctx.makeLitEnergyMat(0x7dd3fc, 0.76, false, 0x38bdf8, 0.62)
      : ctx.makeLambertMat(0x7dd3fc, 0x38bdf8, 0.62, 0.76);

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
      const guardGeo = geos.diamondGemGeo ?? geos.spikeGeo;
      const guardL = new THREE.Mesh(guardGeo, lanceEdgeMat);
      guardL.position.set(0.32 * sizeMul, 0.15 * sizeMul, 0);
      guardL.rotation.z = -0.82;
      guardL.scale.set(0.22 * sizeMul, 0.65 * sizeMul, 0.22 * sizeMul);
      const guardR = new THREE.Mesh(guardGeo, lanceEdgeMat);
      guardR.position.set(-0.32 * sizeMul, 0.15 * sizeMul, 0);
      guardR.rotation.z = 0.82;
      guardR.scale.set(0.22 * sizeMul, 0.65 * sizeMul, 0.22 * sizeMul);
      // Main long razor-sharp beveled diamond glacial spearhead blade
      const blade = new THREE.Mesh(geos.beveledBladeGeo ?? geos.spikeGeo, lanceTipMat);
      blade.position.y = 0.08 * sizeMul;
      blade.scale.set(1.25 * sizeMul, 2.35 * sizeMul, 1.35 * sizeMul);
      // Contrasting deep-sapphire inner blade spine so the silhouette pops against white snow!
      const spine = new THREE.Mesh(geos.beveledBladeGeo ?? geos.spikeGeo, lanceBodyMat);
      spine.position.y = 0.05 * sizeMul;
      spine.scale.set(1.52 * sizeMul, 1.52 * sizeMul, 0.9 * sizeMul);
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

    // Crisp frost shock ring expanding at target impale point (sleek 3D lit ring, ZERO raggedBand sticker!)
    const frostRing = new THREE.Mesh(geos.ringArcGeo ?? geos.sonicRingGeo ?? geos.raggedBandGeo, shockMat);
    frostRing.position.set(to.x, groundAtTo + 0.16, to.z);
    frostRing.visible = false;
    group.add(frostRing);

    // 2 sleek translucent slipstream rings trailing around the hero lance
    const slipRings: { mesh: THREE.Mesh; offsetT: number }[] = [];
    for (let i = 0; i < 2; i++) {
      const rm = new THREE.Mesh(geos.ringArcGeo ?? geos.sonicRingGeo ?? geos.raggedBandGeo, shockMat);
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
        shockMat.opacity = fade * 0.72;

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

  // G. VOLUMETRIC COMET DASH / SPEED DASH / DRILL HORN (`flare_blitz`, `extreme_speed`, `megahorn`, `volt_tackle`, `quick_attack`, `horn_drill`)
  //    True 3D beveled Mach spearhead / gleaming helical drill + 3D sculpted slipstream tubes & sonic shock rings!
  if (sub === 'comet_dash' || sub === 'speed_dash' || sub === 'drill_horn') {
    const duration = 1.22 * styleProfile.durationScale;
    const isDrill = sub === 'drill_horn';
    const isComet = sub === 'comet_dash';
    const makeGloss = ctx.makeGlossyMat
      ? ctx.makeGlossyMat
      : (c: number, e = 0, ei = 0, _sh = 96, _sp = 0xffffff, op = 1.0) => ctx.makeLambertMat(c, e, ei, op);
    const makeLitE = ctx.makeLitEnergyMat
      ? ctx.makeLitEnergyMat
      : (c: number, op = 0.9, _add = false, e = c, ei = 0.48) => makeGloss(c, e, ei, 118, 0xffffff, op);

    const noseMat = isDrill
      ? makeGloss(0xf1f5f9, colBright, 0.36, 150, 0xffffff, 0.98)
      : makeLitE(colBright, 0.92, false, colMid, 0.52);
    const slipMat = makeLitE(colMid, 0.88, false, colBright, 0.5);
    const ringMat = makeLitE(0xffffff, 0.86, false, colBright, 0.55);

    let nose: THREE.Object3D;
    if (isDrill) {
      // Sculpted spiral metallic auger drill horn (beveled tapered tip + 3 escalating helical drill flanges!)
      const drillGrp = new THREE.Group();
      const core = new THREE.Mesh(geos.beveledBladeGeo ?? geos.spikeGeo, noseMat);
      core.position.set(0, -0.32, 0);
      core.scale.set(1.55, 1.35, 1.55);
      drillGrp.add(core);
      for (let i = 0; i < 3; i++) {
        const flange = new THREE.Mesh(geos.ringArcGeo ?? geos.sonicRingGeo ?? geos.unitCylGeo, i === 0 ? ringMat : slipMat);
        flange.position.set(0, -0.18 + i * 0.34, 0);
        flange.rotation.set(0.28, i * 1.1, 0.22);
        const rFl = 0.42 - i * 0.11;
        flange.scale.set(rFl, 0.26, rFl);
        drillGrp.add(flange);
      }
      nose = drillGrp;
    } else {
      nose = new THREE.Mesh(geos.shockConeGeo, noseMat);
    }
    const noseDir = TMP_DIR.subVectors(to, from).normalize().clone();
    const noseQuat = new THREE.Quaternion().setFromUnitVectors(UP_VEC, noseDir);
    nose.quaternion.copy(noseQuat);
    group.add(nose);

    // For Comet Dash: boiling 3D PIXEL_PUFF elemental cloak trailing right behind the nose!
    const cometOrbMats = isComet
      ? createPixelOrbPaletteMats(ctx.makeBasicMat, ctx.makeLambertMat, 0xffffff, colBright, colMid, colDeep)
      : null;
    const cometBeads: { mesh: THREE.Mesh; lag: number; ang: number; r: number; sc: number }[] = [];
    if (isComet && cometOrbMats) {
      for (let i = 0; i < 10; i++) {
        const bm = new THREE.Mesh(geos.microOrbGeo, i % 3 === 0 ? cometOrbMats.coreMat : i % 2 === 0 ? cometOrbMats.midMat : cometOrbMats.deepMat);
        bm.visible = false;
        group.add(bm);
        cometBeads.push({
          mesh: bm,
          lag: (i / 10) * 0.24,
          ang: i * 2.39996,
          r: rnd(0.2, 0.72) * scaleBoost,
          sc: rnd(0.55, 1.05) * scaleBoost * eSize,
        });
      }
    }

    // 3-4 true 3D streamlined slipstream / helical drill vortex tubes (`allocBoltGeo`)!
    const SEG_PTS = 9;
    const streamCount = isDrill ? 3 : 4;
    const streams: {
      geo: THREE.BufferGeometry;
      mesh: THREE.Mesh;
      pts: THREE.Vector3[];
      radii: number[];
      ang0: number;
      rad: number;
    }[] = [];
    for (let i = 0; i < streamCount; i++) {
      const geo = ctx.allocBoltGeo(SEG_PTS, 5);
      const mesh = new THREE.Mesh(geo, slipMat);
      group.add(mesh);
      streams.push({
        geo,
        mesh,
        pts: Array.from({ length: SEG_PTS }, () => new THREE.Vector3()),
        radii: Array.from({ length: SEG_PTS }, () => 0.08),
        ang0: (i / streamCount) * Math.PI * 2,
        rad: (isDrill ? 0.42 : 0.62) * scaleBoost,
      });
    }

    // 2 sculpted 3D Mach shock rings snapping open as the dashing Pokémon blasts past 24% & 58%!
    const machRings: { mesh: THREE.Mesh; tAt: number; triggerAge: number; pos: THREE.Vector3 }[] = [];
    for (let i = 0; i < 2; i++) {
      const rm = new THREE.Mesh(geos.sonicRingGeo ?? geos.raggedBandGeo, ringMat);
      rm.visible = false;
      group.add(rm);
      machRings.push({ mesh: rm, tAt: 0.24 + i * 0.34, triggerAge: -1, pos: new THREE.Vector3() });
    }
    const dashTracker = createForwardCasterTracker(ctx, {
      fallbackArrivalSec: 0.42,
      anticipationSec: 0.11,
      arriveProgress: 0.88,
    });
    const trailHistory: THREE.Vector3[] = Array.from({ length: SEG_PTS }, () => dashTracker.startPos.clone());
    let impacted = false;

    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        dashTracker.step(age);
        const fade = p > 0.68 ? Math.max(0, 1 - (p - 0.68) / 0.32) : 1;
        noseMat.opacity = fade * (isDrill ? 0.98 : 0.92);
        slipMat.opacity = fade * 0.88;
        ringMat.opacity = fade * 0.86;
        if (cometOrbMats) cometOrbMats.setFade(fade);

        const rush = dashTracker.progress;
        // Lead right on the charging Pokémon's prow (+0.45m forward so the drill/comet spearhead breaks the air ahead of Pikachu!)
        const leadOff = (isDrill ? 0.52 : 0.36) * scaleBoost;
        const headX = dashTracker.pos.x + dirX * leadOff;
        const headZ = dashTracker.pos.z + dirZ * leadOff;
        const headY = Math.max(dashTracker.pos.y + 0.12 * scaleBoost, ctx.sampleGroundY(headX, headZ) + 0.68);

        for (let k = 0; k < SEG_PTS - 1; k++) {
          trailHistory[k].copy(trailHistory[k + 1]);
        }
        trailHistory[SEG_PTS - 1].set(headX, headY, headZ);

        nose.visible = p < 0.84 && fade > 0.04;
        nose.position.set(headX, headY, headZ);
        if (isDrill) nose.rotateY(dt * 28);
        const env = Math.sin(Math.min(1, p / 0.84) * Math.PI);
        nose.scale.set(
          (isDrill ? 0.45 + env * 0.55 : 0.52 + env * 0.68) * scaleBoost * fade,
          (isDrill ? 1.65 + env * 1.65 : 1.65 + env * 1.85) * scaleBoost * fade,
          (isDrill ? 0.45 + env * 0.55 : 0.52 + env * 0.68) * scaleBoost * fade,
        );

        for (let idx = 0; idx < cometBeads.length; idx++) {
          const cb = cometBeads[idx];
          cb.mesh.visible = p < 0.86 && fade > 0.04;
          if (!cb.mesh.visible) continue;
          const a = cb.ang + age * 10.5 * castSpinSign;
          const histFrac = Math.max(0, Math.min(1, 1 - (idx / Math.max(1, cometBeads.length)) * 0.85));
          const fIdx = histFrac * (SEG_PTS - 1);
          const i0 = Math.floor(fIdx);
          const i1 = Math.min(SEG_PTS - 1, i0 + 1);
          const fr = fIdx - i0;
          const bx = THREE.MathUtils.lerp(trailHistory[i0].x, trailHistory[i1].x, fr);
          const by = THREE.MathUtils.lerp(trailHistory[i0].y, trailHistory[i1].y, fr);
          const bz = THREE.MathUtils.lerp(trailHistory[i0].z, trailHistory[i1].z, fr);
          cb.mesh.position.set(bx + perpX * Math.cos(a) * cb.r, by + Math.sin(a) * cb.r * 0.7, bz + perpZ * Math.cos(a) * cb.r);
          cb.mesh.scale.setScalar(cb.sc * (0.45 + 0.65 * env) * fade);
        }

        for (const st of streams) {
          st.mesh.visible = p < 0.86 && fade > 0.04;
          if (!st.mesh.visible) continue;
          for (let k = 0; k < SEG_PTS; k++) {
            const frac = k / (SEG_PTS - 1);
            const twist = isDrill ? frac * Math.PI * 3.6 + age * 22 : frac * Math.PI * 1.2 + age * 9;
            const rr = st.rad * (0.28 + (1 - frac) * 0.85);
            // Anchor stream spine directly to live trail history (smoothly stretching behind `dashTracker.pos`)
            const hp = trailHistory[k];
            const tailBack = (1 - frac) * (dashTracker.arrived ? 1.15 : 1.85) * scaleBoost;
            const sx = THREE.MathUtils.lerp(dashTracker.startPos.x, dashTracker.pos.x, Math.max(0, rush - (1 - frac) * 0.45));
            const sz = THREE.MathUtils.lerp(dashTracker.startPos.z, dashTracker.pos.z, Math.max(0, rush - (1 - frac) * 0.45));
            const px = (hp.x * 0.55 + (sx - dirX * tailBack * 0.25) * 0.45);
            const pz = (hp.z * 0.55 + (sz - dirZ * tailBack * 0.25) * 0.45);
            st.pts[k].set(
              px + perpX * Math.cos(st.ang0 + twist) * rr,
              Math.max(ctx.sampleGroundY(px, pz) + 0.35, hp.y + Math.sin(st.ang0 + twist) * rr * 0.75),
              pz + perpZ * Math.cos(st.ang0 + twist) * rr,
            );
            st.radii[k] = Math.max(0.02, (0.03 + Math.sin(frac * Math.PI) * (isDrill ? 0.08 : 0.11)) * scaleBoost * env * fade);
          }
          ctx.updateBoltGeo(st.geo, st.pts, st.radii, 5);
        }

        for (const mr of machRings) {
          if (mr.triggerAge < 0 && rush >= mr.tAt) {
            mr.triggerAge = age;
            mr.pos.set(headX, headY, headZ);
          }
          if (mr.triggerAge >= 0) {
            const mp = (age - mr.triggerAge) / 0.42;
            if (mp >= 0 && mp <= 1) {
              mr.mesh.visible = true;
              mr.mesh.position.copy(mr.pos);
              mr.mesh.rotation.set(0.08, yaw, age * 4.5);
              const rSc = (0.45 + easeOutCubic(mp) * 1.15) * scaleBoost;
              mr.mesh.scale.set(rSc, rSc, rSc * 0.55);
            } else {
              mr.mesh.visible = false;
            }
          } else {
            mr.mesh.visible = false;
          }
        }

        if (dashTracker.arrived && !impacted) {
          impacted = true;
          ctx.addShake(0.48);
          ctx.addFovPunch(0.44);
          particles.spawnBurst({
            x: dashTracker.pos.x,
            y: ctx.sampleGroundY(dashTracker.pos.x, dashTracker.pos.z) + 0.65,
            z: dashTracker.pos.z,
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
        const pm = new THREE.Mesh(
          geos.sculptedPetalGeo ?? geos.crescentSlashGeo,
          i % 2 === 0 ? orbMats.coreMat : orbMats.midMat,
        );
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

  // I. SCULPTED 3D VOLUMETRIC SLASH / SCISSOR / TOXIC STAB / SHADOW AMBUSH / RAPID FLURRY
  //    (`blade_cleave`, `x_scissor_cleave`, `toxic_stabs`, `shadow_ambush`, `rapid_flurry`)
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
    const isXScissor = sub === 'x_scissor_cleave';
    const isToxic = sub === 'toxic_stabs';
    const idLow = skillId.toLowerCase();
    const isDig = idLow === 'dig';
    const isAirBlade = idLow === 'air_slash' || idLow === 'air_cutter' || idLow === 'razor_wind';
    const isBoneFlurry = idLow === 'bone_rush';

    const makeGlossy = ctx.makeGlossyMat
      ? ctx.makeGlossyMat
      : (c: number, e = 0, ei = 0, _sh = 96, _sp = 0xffffff, op = 1.0) => ctx.makeLambertMat(c, e, ei, op);
    const makeLitEnergy = ctx.makeLitEnergyMat
      ? ctx.makeLitEnergyMat
      : (c: number, op = 0.92, _add = false, e = c, ei = 0.45) => makeGlossy(c, e, ei, 110, 0xffffff, op);

    // I1. SHADOW AMBUSH / DIG — Boiling 3D PIXEL_PUFF shadow pool + glossy hooked 3D talons (or 3D rock mound for Dig!)
    if (isAmbush) {
      const rockCount = isDig ? Math.max(5, Math.min(16, Math.round(9 * eCount))) : 0;
      const digRocks: { mesh: THREE.Mesh; ang: number; r: number; h: number; tilt: number; delay: number }[] = [];
      const earthMat = ctx.makeLambertMat(0x8b6743, 0x3b2a1a, 0.15, 0.98);
      for (let i = 0; i < rockCount; i++) {
        const rm = new THREE.Mesh(geos.rockSlabGeo, earthMat);
        rm.visible = false;
        group.add(rm);
        digRocks.push({
          mesh: rm,
          ang: (i / Math.max(1, rockCount)) * Math.PI * 2 + rnd(-0.25, 0.25),
          r: rnd(0.45, 1.55) * scaleBoost * eSpread,
          h: rnd(0.65, 1.65) * scaleBoost * eSize,
          tilt: rnd(0.18, 0.52),
          delay: rnd(0.06, 0.24),
        });
      }

      const voidOrbMats = createPixelOrbPaletteMats(
        ctx.makeBasicMat,
        ctx.makeLambertMat,
        isDig ? 0xe7d2b5 : colBright,
        isDig ? 0xa67c52 : colMid,
        isDig ? 0x5c4028 : colDeep,
        0x140d21,
      );
      const puffCount = Math.max(6, Math.min(18, Math.round(10 * eCount)));
      const voidPuffs: { mesh: THREE.Mesh; ang: number; r: number; ph: number; sc: number; isTrail: boolean }[] = [];
      for (let i = 0; i < puffCount; i++) {
        const pm = new THREE.Mesh(geos.microOrbGeo, i % 3 === 0 ? voidOrbMats.midMat : i % 2 === 0 ? voidOrbMats.deepMat : voidOrbMats.smokeMat);
        pm.visible = false;
        group.add(pm);
        voidPuffs.push({
          mesh: pm,
          ang: (i / puffCount) * Math.PI * 2,
          r: rnd(0.35, 1.45) * scaleBoost * eSpread,
          ph: rnd(0, Math.PI * 2),
          sc: rnd(0.75, 1.45) * scaleBoost * eSize,
          isTrail: i < 4,
        });
      }

      const clawMat = makeGlossy(isDig ? 0xc29b6e : colMid, isDig ? 0x5c4028 : colBright, 0.62, 138, 0xffffff, 0.98);
      const clawCount = isDig ? 3 : Math.max(4, Math.min(12, Math.round(6 * eCount)));
      const claws: { mesh: THREE.Mesh; ox: number; oz: number; yawA: number; delay: number; sc: number; dir: number; fired: boolean }[] = [];
      for (let i = 0; i < clawCount; i++) {
        const cm = new THREE.Mesh(geos.clawTendrilGeo, clawMat);
        cm.visible = false;
        group.add(cm);
        const a = (i / clawCount) * Math.PI * 2 + rnd(-0.3, 0.3);
        const rr = rnd(0.28, 1.05) * scaleBoost * eSpread;
        claws.push({
          mesh: cm,
          ox: Math.cos(a) * rr,
          oz: Math.sin(a) * rr,
          yawA: a + Math.PI,
          delay: 0.06 + (i / clawCount) * 0.2,
          sc: rnd(1.75, 2.65) * scaleBoost * eSize,
          dir: randSign(),
          fired: false,
        });
      }

      const ambushTracker = createForwardCasterTracker(ctx, {
        fallbackArrivalSec: 0.28,
        anticipationSec: 0,
      });

      return {
        duration,
        lightIndex,
        update: (_dt, age, p) => {
          ambushTracker.step(age);
          const fade = p > 0.74 ? Math.max(0, 1 - (p - 0.74) / 0.26) : 1;
          voidOrbMats.setFade(fade);
          clawMat.opacity = fade * 0.96;
          earthMat.opacity = fade * 0.98;

          for (let i = 0; i < voidPuffs.length; i++) {
            const vp = voidPuffs[i];
            vp.mesh.visible = fade > 0.04;
            if (vp.isTrail) {
              const frac = Math.max(0, Math.min(1, ambushTracker.progress - (i / 4) * 0.18));
              const px = THREE.MathUtils.lerp(ambushTracker.startPos.x, ambushTracker.pos.x, frac);
              const pz = THREE.MathUtils.lerp(ambushTracker.startPos.z, ambushTracker.pos.z, frac);
              const py = ctx.sampleGroundY(px, pz) + 0.26 + Math.sin(age * 9 + vp.ph) * 0.12;
              vp.mesh.position.set(px, py, pz);
              vp.mesh.scale.setScalar(vp.sc * 0.85 * Math.sin(Math.min(1, p * 1.4) * Math.PI) * fade);
            } else {
              const a = vp.ang + age * 2.2 * castSpinSign;
              const grow = smooth01(Math.min(1, p / 0.32));
              vp.mesh.position.set(
                to.x + Math.cos(a) * vp.r * grow,
                groundAtTo + 0.32 + Math.sin(age * 7 + vp.ph) * 0.24 + (isDig ? 0.15 : 0.35 * grow),
                to.z + Math.sin(a) * vp.r * grow,
              );
              vp.mesh.scale.setScalar(vp.sc * (0.45 + 0.65 * grow) * fade);
            }
          }

          for (const rk of digRocks) {
            const rp = (p - rk.delay) / 0.65;
            if (rp > 0 && fade > 0.04) {
              const pop = easeOutBack(Math.min(1, rp * 2.4));
              rk.mesh.visible = true;
              rk.mesh.position.set(to.x + Math.cos(rk.ang) * rk.r, groundAtTo - 0.12, to.z + Math.sin(rk.ang) * rk.r);
              rk.mesh.rotation.set(Math.sin(rk.ang) * rk.tilt, -rk.ang, Math.cos(rk.ang) * rk.tilt);
              rk.mesh.scale.set(0.45 * scaleBoost * pop * fade, rk.h * pop * fade, 0.45 * scaleBoost * pop * fade);
            } else {
              rk.mesh.visible = false;
            }
          }

          for (const cl of claws) {
            const sp = (p - cl.delay) / 0.44;
            if (sp >= 0 && sp <= 1) {
              const env = Math.sin(sp * Math.PI);
              cl.mesh.visible = true;
              cl.mesh.position.set(to.x + cl.ox, groundAtTo - 0.08, to.z + cl.oz);
              cl.mesh.rotation.set(0.24 * cl.dir - sp * 0.35, cl.yawA, 0.15 * cl.dir);
              cl.mesh.scale.set(0.58 * scaleBoost * env, cl.sc * env, 0.58 * scaleBoost * env);
              if (!cl.fired && sp > 0.25) {
                cl.fired = true;
                ctx.addShake(0.28);
                particles.spawnBurst({
                  x: to.x + cl.ox * 0.5,
                  y: groundAtTo + 0.75,
                  z: to.z + cl.oz * 0.5,
                  kind: isDig ? PARTICLE_KIND.EARTH : pKind,
                  count: 6,
                  speedMin: 3.2,
                  speedMax: 8.8,
                  upBias: 2.5,
                  spread: 1.3,
                  radiusMin: 0.08,
                  radiusMax: 0.16,
                  lifeMin: 0.5,
                  lifeMax: 1.1,
                  palette: isDig ? [0x8b6743, 0xb88c58, 0xe7d2b5] : [0xffffff, colBright, colMid, colDeep],
                });
              }
            } else {
              cl.mesh.visible = false;
            }
          }

          if (lightIndex >= 0) {
            ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.5, to.z);
            ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.2 * scaleBoost;
          }
        },
      };
    }

    // I2. TOXIC STABS (`poison_sting`, `poison_jab`, `cross_poison`, `dire_claw`, `barb_barrage`)
    //     3D sculpted beveled venom stingers + glossy dripping acid droplets!
    if (isToxic) {
      const needleGeo = geos.beveledBladeGeo ?? geos.spikeGeo;
      const needleMat = makeGlossy(colMid, colDeep, 0.42, 132, 0xffffff, 0.96);
      const venomMat = makeGlossy(colBright, colMid, 0.52, 140, 0xffffff, 0.92);
      const count = Math.max(4, Math.min(18, Math.round((idLow === 'barb_barrage' ? 11 : 6) * eCount)));
      const stingers: { mesh: THREE.Mesh; start: THREE.Vector3; end: THREE.Vector3; delay: number; len: number; w: number; fired: boolean }[] = [];
      for (let i = 0; i < count; i++) {
        const m = new THREE.Mesh(needleGeo, i % 3 === 0 ? venomMat : needleMat);
        m.visible = false;
        group.add(m);
        const lat = rnd(-1.1, 1.1) * scaleBoost * eSpread;
        const hOff = rnd(0.45, 1.75) * scaleBoost;
        const start = new THREE.Vector3(
          THREE.MathUtils.lerp(muzzle.x, to.x, 0.25) + perpX * lat,
          groundAtTo + hOff + rnd(-0.2, 0.35),
          THREE.MathUtils.lerp(muzzle.z, to.z, 0.25) + perpZ * lat,
        );
        const end = new THREE.Vector3(
          to.x + perpX * (lat * 0.28) + dirX * rnd(-0.15, 0.4),
          groundAtTo + hOff * 0.85,
          to.z + perpZ * (lat * 0.28) + dirZ * rnd(-0.15, 0.4),
        );
        stingers.push({
          mesh: m,
          start,
          end,
          delay: Math.min(0.45, (i / count) * 0.36 * eSpread),
          len: rnd(1.05, 1.75) * scaleBoost * eSize,
          w: rnd(0.55, 0.95) * scaleBoost * eSize,
          fired: false,
        });
      }
      const dropCount = Math.max(5, Math.min(16, Math.round(9 * eCount)));
      const drops: { mesh: THREE.Mesh; ox: number; oz: number; hPeak: number; delay: number; sc: number }[] = [];
      for (let i = 0; i < dropCount; i++) {
        const dm = new THREE.Mesh(geos.microOrbGeo, venomMat);
        dm.visible = false;
        group.add(dm);
        const a = (i / dropCount) * Math.PI * 2 + rnd(-0.3, 0.3);
        const rr = rnd(0.35, 1.45) * scaleBoost * eSpread;
        drops.push({
          mesh: dm,
          ox: Math.cos(a) * rr,
          oz: Math.sin(a) * rr,
          hPeak: rnd(1.1, 2.2) * scaleBoost,
          delay: 0.16 + rnd(0, 0.32),
          sc: rnd(0.36, 0.72) * scaleBoost * eSize,
        });
      }

      return {
        duration,
        lightIndex,
        update: (_dt, _age, p) => {
          const fade = p > 0.76 ? Math.max(0, 1 - (p - 0.76) / 0.24) : 1;
          needleMat.opacity = fade * 0.96;
          venomMat.opacity = fade * 0.92;

          for (const st of stingers) {
            const sp = (p - st.delay) / 0.42;
            if (sp >= 0 && sp <= 1) {
              const thrust = easeOutCubic(Math.min(1, sp * 1.8));
              const retract = sp > 0.65 ? 1 - (sp - 0.65) / 0.35 : 1;
              st.mesh.visible = true;
              TMP_A.lerpVectors(st.start, st.end, thrust);
              TMP_DIR.subVectors(st.end, st.start).normalize();
              st.mesh.position.copy(TMP_A);
              st.mesh.quaternion.setFromUnitVectors(UP_VEC, TMP_DIR);
              st.mesh.scale.set(st.w * retract, st.len * (0.45 + 0.55 * thrust) * retract, st.w * retract);
              if (!st.fired && sp > 0.38) {
                st.fired = true;
                ctx.addShake(0.24);
                particles.spawnBurst({
                  x: st.end.x,
                  y: st.end.y,
                  z: st.end.z,
                  kind: PARTICLE_KIND.POISON,
                  count: 6,
                  speedMin: 2.8,
                  speedMax: 7.4,
                  upBias: 2.4,
                  spread: 1.2,
                  radiusMin: 0.08,
                  radiusMax: 0.16,
                  lifeMin: 0.55,
                  lifeMax: 1.15,
                  palette: [0xffffff, colBright, colMid, colDeep],
                });
              }
            } else {
              st.mesh.visible = false;
            }
          }

          for (const dr of drops) {
            const dp = (p - dr.delay) / 0.52;
            if (dp >= 0 && dp <= 1) {
              dr.mesh.visible = true;
              const arcY = Math.sin(dp * Math.PI) * dr.hPeak;
              dr.mesh.position.set(to.x + dr.ox * dp, groundAtTo + 0.25 + arcY, to.z + dr.oz * dp);
              dr.mesh.scale.set(dr.sc * (1 - dp * 0.35), dr.sc * (1.25 - dp * 0.25), dr.sc * (1 - dp * 0.35));
            } else {
              dr.mesh.visible = false;
            }
          }

          if (lightIndex >= 0) {
            ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.4, to.z);
            ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.1 * scaleBoost;
          }
        },
      };
    }

    // I3. RAPID FLURRY (`mach_punch`, `bullet_punch`, `double_slap`, `fury_attack`, `fury_swipes`, `bone_rush`, `surging_strikes`)
    //     3D sculpted femur bones / armored fists / beveled claws + thick 3D sonic impact rings!
    if (isFlurry) {
      const hitGeo = isBoneFlurry
        ? (geos.sculptedBoneGeo ?? geos.taperedCylGeo)
        : idLow.includes('swipe') || idLow.includes('fury_attack')
          ? (geos.beveledBladeGeo ?? geos.crescentSlashGeo)
          : idLow.includes('punch')
            ? (geos.sculptedFistGeo ?? geos.microOrbGeo)
            : geos.microOrbGeo;
      const fistMat = isBoneFlurry
        ? makeGlossy(0xfaf3e3, 0xd4a373, 0.2, 95, 0xfffdf5, 0.98)
        : makeGlossy(colBright, colMid, 0.46, 128, 0xffffff, 0.96);
      const ringMat = makeLitEnergy(colMid, 0.88, false, colBright, 0.52);
      const ringGeo = geos.sonicRingGeo ?? geos.crescentSlashGeo;
      const hitCount = Math.max(5, Math.min(18, Math.round(Math.max(7, styleProfile.burstWaves * 2.5) * eCount)));
      // Carried hero bone/fist summoned beside caster during `melee_rush` approach (`0..0.24s`)!
      const carryProp = new THREE.Mesh(hitGeo, fistMat);
      carryProp.visible = false;
      group.add(carryProp);
      const liveCasterTmp = new THREE.Vector3();
      const rushApproachSec = Math.min(duration * 0.22, 0.24);
      const hits: {
        mesh: THREE.Mesh;
        ring: THREE.Mesh;
        ox: number;
        oy: number;
        oz: number;
        delay: number;
        sc: number;
        roll: number;
        fired: boolean;
      }[] = [];
      for (let i = 0; i < hitCount; i++) {
        const hm = new THREE.Mesh(hitGeo, fistMat);
        hm.visible = false;
        group.add(hm);
        const rm = new THREE.Mesh(ringGeo, ringMat);
        rm.visible = false;
        group.add(rm);
        hits.push({
          mesh: hm,
          ring: rm,
          ox: rnd(-0.95, 0.95) * scaleBoost * eSpread,
          oy: rnd(0.45, 1.75) * scaleBoost,
          oz: rnd(-0.95, 0.95) * scaleBoost * eSpread,
          delay: Math.min(0.62, 0.14 + (i / hitCount) * 0.44 * eSpread),
          sc: rnd(0.85, 1.45) * scaleBoost * eSize,
          roll: rnd(-0.85, 0.85),
          fired: false,
        });
      }

      return {
        duration,
        lightIndex,
        update: (_dt, age, p) => {
          const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
          fistMat.opacity = fade * (isBoneFlurry ? 0.98 : 0.96);
          ringMat.opacity = fade * 0.88;

          const hasLive = ctx.getCasterPos ? ctx.getCasterPos(liveCasterTmp) : false;
          if (age < rushApproachSec * 1.15) {
            const ct = Math.min(1, age / Math.max(0.06, rushApproachSec));
            const cEnv = Math.sin(Math.min(1, age / (rushApproachSec * 1.15)) * Math.PI);
            carryProp.visible = cEnv > 0.04;
            const cx = hasLive ? liveCasterTmp.x : THREE.MathUtils.lerp(from.x, to.x - dirX * 1.3 * scaleBoost, smooth01(ct));
            const cy = (hasLive ? liveCasterTmp.y : THREE.MathUtils.lerp(from.y, groundAtTo + 0.85 * scaleBoost, smooth01(ct))) + 0.55 * scaleBoost;
            const cz = hasLive ? liveCasterTmp.z : THREE.MathUtils.lerp(from.z, to.z - dirZ * 1.3 * scaleBoost, smooth01(ct));
            carryProp.position.set(cx + perpX * 0.42 * scaleBoost, cy, cz + perpZ * 0.42 * scaleBoost);
            carryProp.rotation.set(0.25, yaw + age * (isBoneFlurry ? 14 : 6), -0.35);
            carryProp.scale.setScalar((isBoneFlurry ? 0.82 : 0.68) * scaleBoost * eSize * (0.35 + 0.75 * cEnv));
          } else {
            carryProp.visible = false;
          }

          for (const h of hits) {
            const sp = (p - h.delay) / 0.28;
            if (sp >= 0 && sp <= 1) {
              const env = Math.sin(sp * Math.PI);
              const rush = easeOutCubic(Math.min(1, sp * 1.9));
              h.mesh.visible = true;
              const anchorX = hasLive ? liveCasterTmp.x : to.x - dirX * 1.5 * scaleBoost;
              const anchorZ = hasLive ? liveCasterTmp.z : to.z - dirZ * 1.5 * scaleBoost;
              const startX = anchorX + h.ox * 0.85;
              const startZ = anchorZ + h.oz * 0.85;
              h.mesh.position.set(
                THREE.MathUtils.lerp(startX, to.x + h.ox * 0.55, rush),
                groundAtTo + h.oy,
                THREE.MathUtils.lerp(startZ, to.z + h.oz * 0.55, rush),
              );
              if (isBoneFlurry) {
                h.mesh.rotation.set(Math.PI * 0.5 + h.roll * 0.35, yaw + rush * 1.6, h.roll);
                h.mesh.scale.setScalar(h.sc * 0.76 * env);
              } else if (hitGeo === geos.sculptedFistGeo) {
                h.mesh.rotation.set(h.roll * 0.25, yaw, h.roll * 0.45);
                h.mesh.scale.setScalar(h.sc * 0.72 * env);
              } else if (hitGeo === geos.microOrbGeo) {
                h.mesh.rotation.set(Math.PI * 0.5 + h.roll * 0.35, yaw, h.roll);
                h.mesh.scale.set(h.sc * 0.85 * env, h.sc * 1.35 * env, h.sc * 0.85 * env);
              } else {
                h.mesh.rotation.set(Math.PI * 0.5 + h.roll * 0.35, yaw, h.roll);
                h.mesh.scale.set(h.sc * 0.5 * env, h.sc * 1.25 * env, h.sc * 0.5 * env);
              }

              const rp = Math.max(0, (sp - 0.2) / 0.8);
              h.ring.visible = rp > 0 && rp < 1;
              if (h.ring.visible) {
                h.ring.position.set(to.x + h.ox * 0.55, groundAtTo + h.oy, to.z + h.oz * 0.55);
                h.ring.rotation.set(0.15, yaw, h.roll);
                const rSc = (0.35 + easeOutCubic(rp) * 0.95) * h.sc;
                h.ring.scale.set(rSc, rSc, rSc * 0.55);
              }

              if (!h.fired && sp > 0.28) {
                h.fired = true;
                ctx.addShake(0.22);
                particles.spawnBurst({
                  x: to.x + h.ox * 0.4,
                  y: groundAtTo + h.oy,
                  z: to.z + h.oz * 0.4,
                  kind: pKind,
                  count: 5,
                  speedMin: 4.0,
                  speedMax: 9.8,
                  upBias: 1.8,
                  spread: 1.3,
                  radiusMin: 0.08,
                  radiusMax: 0.15,
                  lifeMin: 0.4,
                  lifeMax: 0.9,
                  palette: [0xffffff, colBright, colMid, colDeep],
                });
              }
            } else {
              h.mesh.visible = false;
              h.ring.visible = false;
            }
          }

          if (lightIndex >= 0) {
            ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.4, to.z);
            ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.3 * scaleBoost;
          }
        },
      };
    }

    // I4a. PRECIPICE BLADES (`precipice_blades` — Groudon's colossal magma-veined obsidian cliff-blades erupting out of tectonic fissures!)
    if (idLow === 'precipice_blades') {
      const obsidianMat = makeGlossy(0x27191c, 0xdc2626, 0.45, 135, 0xff9f43, 1.0);
      const magmaMat = makeLitEnergy(0xff5400, 0.96, false, 0xfff3b0, 0.82);
      const basaltMat = makeGlossy(0x3f2421, 0x991b1b, 0.35, 80, 0xfdba74, 1.0);
      const bladeCount = Math.max(4, Math.min(9, Math.round(5 * eCount)));
      const cliffBlades: {
        root: THREE.Group;
        gx: number;
        gz: number;
        gy: number;
        tiltX: number;
        tiltZ: number;
        yawA: number;
        delay: number;
        hMax: number;
        wSc: number;
        fired: boolean;
      }[] = [];

      for (let i = 0; i < bladeCount; i++) {
        const isCenter = i === 0;
        const a = ((i - 1) / Math.max(1, bladeCount - 1)) * Math.PI * 2 + rnd(-0.22, 0.22);
        const rr = isCenter ? 0 : rnd(1.05, 2.25) * scaleBoost * eSpread;
        const gx = to.x + Math.cos(a) * rr;
        const gz = to.z + Math.sin(a) * rr;
        const gy = ctx.sampleGroundY(gx, gz);

        const root = new THREE.Group();
        // Main jagged colossal cliff-blade spire
        const mainBlade = new THREE.Mesh(geos.beveledBladeGeo ?? geos.spikeGeo, obsidianMat);
        mainBlade.scale.set(1.45, 2.85, 1.65);
        // Inner molten magma vein ridge shining along the blade spine
        const vein = new THREE.Mesh(geos.beveledBladeGeo ?? geos.spikeGeo, magmaMat);
        vein.position.set(0, 0.14, 0.06);
        vein.scale.set(0.55, 2.45, 1.82);
        // Jagged volcanic side crag shoulders at the root
        const flankL = new THREE.Mesh(geos.diamondGemGeo ?? geos.rockSlabGeo, basaltMat);
        flankL.position.set(-0.36, 0.55, 0);
        flankL.rotation.set(0.15, 0.2, 0.42);
        flankL.scale.set(0.45, 1.15, 0.42);
        const flankR = new THREE.Mesh(geos.diamondGemGeo ?? geos.rockSlabGeo, basaltMat);
        flankR.position.set(0.38, 0.48, 0);
        flankR.rotation.set(-0.1, -0.2, -0.45);
        flankR.scale.set(0.42, 0.95, 0.4);
        root.add(mainBlade, vein, flankL, flankR);
        root.visible = false;
        group.add(root);

        cliffBlades.push({
          root,
          gx,
          gz,
          gy,
          tiltX: isCenter ? 0.12 : -Math.sin(a) * 0.34,
          tiltZ: isCenter ? 0.08 : Math.cos(a) * 0.34,
          yawA: yaw + (isCenter ? 0 : a),
          delay: isCenter ? 0.06 : Math.min(0.32, (0.08 + i * 0.055) * eSpread),
          hMax: (isCenter ? 1.55 : rnd(1.05, 1.38)) * Math.min(1.65, scaleBoost) * eSize,
          wSc: (isCenter ? 1.35 : rnd(0.95, 1.25)) * Math.min(1.6, scaleBoost) * eSize,
          fired: false,
        });
      }

      const magmaRing = new THREE.Mesh(geos.sonicRingGeo ?? geos.ringArcGeo ?? geos.crescentSlashGeo, magmaMat);
      magmaRing.position.set(to.x, groundAtTo + 0.16, to.z);
      magmaRing.rotation.x = Math.PI * 0.5;
      magmaRing.visible = false;
      group.add(magmaRing);

      return {
        duration: 1.72 * styleProfile.durationScale,
        lightIndex,
        update: (_dt, age, p) => {
          const fade = p > 0.74 ? Math.max(0, 1 - (p - 0.74) / 0.26) : 1;
          obsidianMat.opacity = fade;
          basaltMat.opacity = fade;
          magmaMat.opacity = fade * 0.96;

          for (const cb of cliffBlades) {
            const ep = (p - cb.delay) / 0.68;
            if (ep < 0 || fade <= 0.02) {
              cb.root.visible = false;
              continue;
            }
            cb.root.visible = true;
            const thrust = easeOutCubic(Math.min(1, ep / 0.26));
            const sink = ep > 0.75 ? smooth01((ep - 0.75) / 0.25) : 0;
            const lift = thrust * (1 - sink * 0.65);
            cb.root.position.set(cb.gx, cb.gy - 0.45 + lift * 0.52 * scaleBoost, cb.gz);
            cb.root.rotation.set(cb.tiltX, cb.yawA, cb.tiltZ);
            cb.root.scale.set(cb.wSc * (0.45 + 0.55 * thrust) * fade, cb.hMax * Math.max(0.05, lift), cb.wSc * (0.45 + 0.55 * thrust) * fade);

            if (!cb.fired && ep > 0.12) {
              cb.fired = true;
              ctx.addShake(0.42);
              ctx.addFovPunch(0.28);
              particles.spawnBurst({
                x: cb.gx,
                y: cb.gy + 0.55,
                z: cb.gz,
                kind: PARTICLE_KIND.FIRE,
                count: 10,
                speedMin: 3.5,
                speedMax: 10.5,
                upBias: 4.8,
                spread: 1.3,
                radiusMin: 0.09,
                radiusMax: 0.19,
                lifeMin: 0.55,
                lifeMax: 1.25,
                palette: [0xfff3b0, 0xff7b1c, 0xdc2626, 0x27191c],
              });
            }
          }

          const rp = Math.max(0, Math.min(1, (p - 0.1) / 0.62));
          const rEnv = Math.sin(rp * Math.PI);
          magmaRing.visible = rEnv > 0.04;
          const rSc = (0.75 + easeOutCubic(rp) * 3.15) * scaleBoost;
          magmaRing.scale.set(rSc, rSc, (0.45 + 0.65 * rEnv) * scaleBoost);
          magmaRing.rotation.z = age * 1.8;

          if (lightIndex >= 0) {
            ctx.lights[lightIndex].position.set(to.x, groundAtTo + 2.2, to.z);
            ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 4.8 * scaleBoost;
          }
        },
      };
    }

    // I4b. STONE AXE & MIGHTY CLEAVE (`stone_axe`, `mighty_cleave` — Kleavor's sculpted double-bitted obsidian stone tomahawks!)
    //      Summoned on caster's flanks, carried forward during `melee_rush` sprint, then criss-cross cleaving on arrival!
    if (idLow === 'stone_axe' || idLow === 'mighty_cleave') {
      const obsidianHeadMat = makeGlossy(0x3f3734, 0xd97706, 0.34, 145, 0xfef3c7, 1.0);
      const haftMat = makeGlossy(0x7c4a27, 0x451a03, 0.16, 70, 0xfde68a, 1.0);
      const flintTrailMat = makeLitEnergy(colBright, 0.92, false, colMid, 0.58);
      const rockRingMat = makeLitEnergy(colBright, 0.72, false, colMid, 0.55);
      const axeCount = 2;
      const liveCasterTmp = new THREE.Vector3();
      const initCasterOk = ctx.getCasterPos ? ctx.getCasterPos(liveCasterTmp) : false;
      const startCarry = initCasterOk ? liveCasterTmp.clone() : from.clone();
      const strikePos = new THREE.Vector3(to.x - dirX * 1.38 * scaleBoost, groundAtTo + 0.95 * scaleBoost, to.z - dirZ * 1.38 * scaleBoost);
      const approachSec = 0.27;
      const axes: {
        pivot: THREE.Group;
        arm: THREE.Group;
        arc: THREE.Mesh;
        side: number;
        swingStart: number;
        swingDur: number;
        fired: boolean;
      }[] = [];

      for (let i = 0; i < axeCount; i++) {
        const side = i === 0 ? 1 : -1;
        const pivot = new THREE.Group();
        pivot.position.set(startCarry.x + perpX * side * 0.52 * scaleBoost, startCarry.y + 0.35 * scaleBoost, startCarry.z + perpZ * side * 0.52 * scaleBoost);
        pivot.rotation.y = yaw;
        group.add(pivot);

        const arm = new THREE.Group();
        const haft = new THREE.Mesh(geos.unitCylGeo, haftMat);
        haft.position.set(0, 1.0, 0);
        haft.scale.set(0.11, 2.0, 0.11);
        const axeHead = new THREE.Mesh(geos.beveledAxeHeadGeo ?? geos.beveledBladeGeo ?? geos.rockSlabGeo, obsidianHeadMat);
        axeHead.position.set(0, 1.78, 0);
        axeHead.rotation.y = Math.PI * 0.5; // flared cutting edges aligned with swing plane (±Z)!
        axeHead.scale.setScalar(0.86);
        const binding = new THREE.Mesh(geos.ringArcGeo ?? geos.sonicRingGeo ?? geos.unitCylGeo, flintTrailMat);
        binding.position.set(0, 1.42, 0);
        binding.scale.set(0.18, 0.22, 0.18);
        arm.add(haft, axeHead, binding);
        pivot.add(arm);

        const arc = new THREE.Mesh(geos.crescentSlashGeo, flintTrailMat);
        arc.visible = false;
        group.add(arc);

        axes.push({ pivot, arm, arc, side, swingStart: approachSec + i * 0.14, swingDur: 0.34, fired: false });
      }

      const rockRing = new THREE.Mesh(geos.ringArcGeo ?? geos.sonicRingGeo ?? geos.crescentSlashGeo, rockRingMat);
      rockRing.position.set(to.x, groundAtTo + 0.14, to.z);
      rockRing.visible = false;
      group.add(rockRing);

      const axeTotalDur = 1.56 * styleProfile.durationScale;
      return {
        duration: axeTotalDur,
        lightIndex,
        update: (_dt, age, p) => {
          const fade = p > 0.76 ? Math.max(0, 1 - (p - 0.76) / 0.24) : 1;
          obsidianHeadMat.opacity = fade;
          haftMat.opacity = fade;
          flintTrailMat.opacity = fade * 0.92;

          const hasLive = ctx.getCasterPos ? ctx.getCasterPos(liveCasterTmp) : false;
          const casterMoved = hasLive ? Math.hypot(liveCasterTmp.x - startCarry.x, liveCasterTmp.z - startCarry.z) : 0;

          for (const ax of axes) {
            if (age < ax.swingStart) {
              // Phase 1: Summoned right on caster's flank & carried forward during sprint-in!
              const ct = Math.min(1, age / Math.max(0.06, ax.swingStart));
              const pop = easeOutCubic(Math.min(1, age / 0.12));
              ax.arm.visible = true;
              ax.arc.visible = false;
              const flank = ax.side * 0.52 * scaleBoost * (1 - ct * 0.4);
              if (hasLive && (casterMoved > 0.2 || age < 0.14)) {
                ax.pivot.position.set(liveCasterTmp.x + perpX * flank, liveCasterTmp.y + 0.32 * scaleBoost, liveCasterTmp.z + perpZ * flank);
              } else {
                const origin = hasLive ? liveCasterTmp : startCarry;
                const rt = smooth01(ct);
                ax.pivot.position.set(
                  THREE.MathUtils.lerp(origin.x + perpX * flank, strikePos.x + perpX * flank * 0.5, rt),
                  THREE.MathUtils.lerp(origin.y + 0.32 * scaleBoost, strikePos.y, rt) + Math.sin(rt * Math.PI) * 0.45 * scaleBoost,
                  THREE.MathUtils.lerp(origin.z + perpZ * flank, strikePos.z + perpZ * flank * 0.5, rt),
                );
              }
              ax.arm.rotation.set(THREE.MathUtils.lerp(-0.35, -1.15, smooth01(ct)), 0, ax.side * 0.48);
              ax.arm.scale.setScalar(scaleBoost * eSize * (0.25 + 0.85 * pop));
            } else {
              // Phase 2: Arrived at target -> fierce criss-cross obsidian axe cleave!
              const sp = (age - ax.swingStart) / ax.swingDur;
              if (sp > 1.65 || fade <= 0.02) {
                ax.arm.visible = false;
                ax.arc.visible = false;
                continue;
              }
              const clampedSp = Math.min(1, sp);
              const swing = easeOutCubic(Math.min(1, clampedSp * 1.85));
              ax.pivot.position.lerp(strikePos, Math.min(1, clampedSp * 4));
              ax.arm.visible = true;
              ax.arm.rotation.set(THREE.MathUtils.lerp(-1.15, 1.38, swing), 0, ax.side * 0.42);
              ax.arm.scale.setScalar(scaleBoost * eSize * (0.72 + 0.38 * fade));

              ax.arc.visible = sp > 0.08 && sp < 0.78;
              if (ax.arc.visible) {
                const ap = (sp - 0.08) / 0.7;
                const aEnv = Math.sin(ap * Math.PI);
                ax.arc.position.set(to.x, groundAtTo + 1.12 * scaleBoost, to.z);
                ax.arc.rotation.set(ax.side * 0.48, yaw + (ap - 0.5) * 1.4 * ax.side, ax.side * 0.72);
                ax.arc.scale.set(1.95 * scaleBoost * eSize * (0.55 + 0.55 * aEnv), 1.25 * scaleBoost * eSize, 1.95 * scaleBoost * eSize * (0.55 + 0.55 * aEnv));
              }

              if (!ax.fired && sp > 0.26) {
                ax.fired = true;
                ctx.addShake(0.48);
                ctx.addFovPunch(0.32);
                particles.spawnBurst({
                  x: to.x,
                  y: groundAtTo + 0.85,
                  z: to.z,
                  kind: PARTICLE_KIND.ROCK,
                  count: 16,
                  speedMin: 4.0,
                  speedMax: 11.5,
                  upBias: 3.4,
                  spread: 1.6,
                  radiusMin: 0.08,
                  radiusMax: 0.18,
                  lifeMin: 0.55,
                  lifeMax: 1.2,
                  palette: [0xffffff, 0xfbbf24, 0xd97706, 0x57534e],
                });
              }
            }
          }

          const rp = Math.max(0, Math.min(1, (age - (approachSec + 0.08)) / 0.58));
          const rFade = rp > 0 ? Math.pow(Math.max(0, 1 - rp), 1.35) : 0;
          rockRing.visible = rFade > 0.03;
          rockRingMat.opacity = rFade * 0.68;
          const rSc = (0.55 + easeOutCubic(rp) * 2.35) * scaleBoost;
          rockRing.scale.set(rSc, 0.24 * scaleBoost * rFade, rSc);
          rockRing.rotation.y = age * 2.1;

          if (lightIndex >= 0) {
            const lx = age < approachSec ? (hasLive ? liveCasterTmp.x : startCarry.x) : to.x;
            const lz = age < approachSec ? (hasLive ? liveCasterTmp.z : startCarry.z) : to.z;
            ctx.lights[lightIndex].position.set(lx, groundAtTo + 1.6, lz);
            ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.8 * scaleBoost;
          }
        },
      };
    }

    // I4c. BLADE CLEAVE & X-SCISSOR CLEAVE (`air_slash`, `sacred_sword`, `secret_sword`, `psyblade`, `solar_blade`, `leaf_blade`, `psycho_cut`, `cut`, `x_scissor`, etc.)
    //      For melee sword moves, summons a gleaming carried broadsword beside the caster during `melee_rush`, then unleashes beveled crescent slashes on arrival!
    const coreBladeMat = makeGlossy(0xffffff, colBright, 0.52, 155, 0xffffff, 0.96);
    const hiltMat = makeGlossy(0xfbbf24, colMid, 0.38, 145, 0xffffff, 0.98);
    const edgeArcMat = makeLitEnergy(colMid, 0.92, false, colBright, 0.46);
    const isSwordProp =
      !isAirBlade &&
      (idLow.includes('sword') ||
        idLow.includes('blade') ||
        idLow.includes('cleave') ||
        idLow.includes('cutter') ||
        idLow.includes('strike') ||
        idLow === 'razor_shell');
    const bladeCount = isXScissor
      ? Math.max(2, Math.min(8, Math.round(4 * eCount)))
      : Math.max(3, Math.min(14, Math.round(5 * eCount)));
    const swordGeo = geos.beveledBladeGeo ?? geos.crescentSlashGeo;

    // Carried Hero Broadsword summoned beside the caster during melee sprint-in (`!isAirBlade`)!
    let carrySword: THREE.Object3D | null = null;
    if (!isAirBlade) {
      const swGroup = new THREE.Group();
      const bl = new THREE.Mesh(swordGeo, coreBladeMat);
      bl.scale.set(0.96, 1.48, 0.96);
      swGroup.add(bl);
      if (isSwordProp && geos.crossguardHiltGeo) {
        const hi = new THREE.Mesh(geos.crossguardHiltGeo, hiltMat);
        hi.scale.setScalar(0.94);
        swGroup.add(hi);
      }
      swGroup.visible = false;
      group.add(swGroup);
      carrySword = swGroup;
    }
    const meleeDelayOffset = isAirBlade ? 0 : 0.16;
    const liveBladeCaster = new THREE.Vector3();

    const cleaves: {
      arc: THREE.Mesh;
      sword: THREE.Object3D;
      ox: number;
      oy: number;
      oz: number;
      pitch: number;
      yawA: number;
      roll: number;
      delay: number;
      sc: number;
      dir: number;
      fired: boolean;
    }[] = [];

    for (let i = 0; i < bladeCount; i++) {
      const arc = new THREE.Mesh(geos.crescentSlashGeo, i % 2 === 0 ? coreBladeMat : edgeArcMat);
      arc.visible = false;
      group.add(arc);
      let sword: THREE.Object3D;
      if (isSwordProp && geos.crossguardHiltGeo) {
        const swGroup = new THREE.Group();
        const bl = new THREE.Mesh(swordGeo, coreBladeMat);
        bl.scale.set(0.92, 1.35, 0.92);
        const hi = new THREE.Mesh(geos.crossguardHiltGeo, hiltMat);
        hi.scale.setScalar(0.88);
        swGroup.add(bl, hi);
        sword = swGroup;
      } else {
        sword = new THREE.Mesh(swordGeo, coreBladeMat);
      }
      sword.visible = false;
      group.add(sword);
      const pairSide = i % 2 === 0 ? 1 : -1;
      cleaves.push({
        arc,
        sword,
        ox: isXScissor ? pairSide * 0.15 * scaleBoost : rnd(-0.85, 0.85) * scaleBoost * eSpread,
        oy: isXScissor ? 1.05 * scaleBoost : rnd(0.55, 1.75) * scaleBoost,
        oz: isXScissor ? 0 : rnd(-0.85, 0.85) * scaleBoost * eSpread,
        pitch: isXScissor ? pairSide * 0.55 : isAirBlade ? rnd(-0.22, 0.22) : rnd(-0.75, 0.75),
        yawA: yaw + (isXScissor ? pairSide * 0.22 : isAirBlade ? rnd(-0.18, 0.18) : rnd(-1.1, 1.1)),
        roll: isXScissor ? pairSide * 0.78 : isAirBlade ? pairSide * rnd(0.25, 0.65) : rnd(-1.1, 1.1),
        delay: Math.min(0.58, meleeDelayOffset + (isXScissor ? Math.floor(i / 2) * 0.16 : (i / bladeCount) * 0.38) * eSpread),
        sc: (isXScissor ? 1.85 : rnd(1.35, 2.2)) * scaleBoost * eSize,
        dir: isXScissor ? pairSide : randSign(),
        fired: false,
      });
    }

    return {
      duration,
      lightIndex,
      update: (_dt, _age, p) => {
        const fade = p > 0.76 ? Math.max(0, 1 - (p - 0.76) / 0.24) : 1;
        coreBladeMat.opacity = fade * 0.96;
        hiltMat.opacity = fade * 0.98;
        edgeArcMat.opacity = fade * 0.92;

        if (carrySword) {
          const carryEndP = 0.24;
          if (p < carryEndP) {
            const ct = p / carryEndP;
            const cEnv = Math.sin(Math.min(1, ct * 1.15) * Math.PI * 0.85);
            carrySword.visible = true;
            const hasLive = ctx.getCasterPos ? ctx.getCasterPos(liveBladeCaster) : false;
            const cx = hasLive ? liveBladeCaster.x : THREE.MathUtils.lerp(from.x, to.x - dirX * 1.3 * scaleBoost, smooth01(ct));
            const cy = (hasLive ? liveBladeCaster.y : THREE.MathUtils.lerp(from.y, groundAtTo + 0.8 * scaleBoost, smooth01(ct))) + 0.55 * scaleBoost;
            const cz = hasLive ? liveBladeCaster.z : THREE.MathUtils.lerp(from.z, to.z - dirZ * 1.3 * scaleBoost, smooth01(ct));
            carrySword.position.set(cx + perpX * 0.48 * scaleBoost, cy, cz + perpZ * 0.48 * scaleBoost);
            carrySword.rotation.set(-0.55 + ct * 0.35, yaw, -0.42);
            carrySword.scale.setScalar(1.08 * scaleBoost * eSize * (0.3 + 0.78 * cEnv));
          } else {
            carrySword.visible = false;
          }
        }

        for (const cl of cleaves) {
          const sp = (p - cl.delay) / (isAirBlade ? 0.46 : 0.36);
          if (sp >= 0 && sp <= 1) {
            const env = Math.sin(sp * Math.PI);
            cl.arc.visible = true;
            cl.sword.visible = !isAirBlade || sp < 0.85;
            if (isAirBlade) {
              // Sweeping 3D beveled air-crescent projectiles flying from muzzle -> target!
              const flight = smooth01(sp);
              cl.arc.position.lerpVectors(muzzle, to, flight);
              cl.arc.position.x += perpX * cl.ox * (0.4 + 0.6 * flight);
              cl.arc.position.z += perpZ * cl.ox * (0.4 + 0.6 * flight);
              cl.arc.position.y = Math.max(cl.arc.position.y, groundAtTo + cl.oy);
              cl.arc.rotation.set(cl.pitch, cl.yawA, cl.roll);
              cl.arc.scale.set(cl.sc * (0.65 + 0.55 * env), cl.sc * 0.95, cl.sc * (0.65 + 0.55 * env));
              cl.sword.position.copy(cl.arc.position);
              cl.sword.rotation.set(Math.PI * 0.5 + cl.pitch, cl.yawA, cl.roll);
              cl.sword.scale.set(cl.sc * 0.35 * env, cl.sc * 0.95 * env, cl.sc * 0.35 * env);
            } else {
              cl.arc.position.set(to.x + cl.ox, groundAtTo + cl.oy, to.z + cl.oz);
              cl.arc.rotation.set(cl.pitch, cl.yawA + (sp - 0.5) * 1.55 * cl.dir, cl.roll);
              cl.arc.scale.set(cl.sc * (0.55 + 0.55 * env), cl.sc * 1.15, cl.sc * (0.55 + 0.55 * env));
              cl.sword.position.set(to.x + cl.ox, groundAtTo + cl.oy, to.z + cl.oz);
              cl.sword.rotation.set(cl.pitch + Math.PI * 0.35, cl.yawA + (sp - 0.5) * 1.8 * cl.dir, cl.roll);
              if (isSwordProp) {
                cl.sword.scale.setScalar(cl.sc * 0.72 * env);
              } else {
                cl.sword.scale.set(cl.sc * 0.42 * env, cl.sc * 1.35 * env, cl.sc * 0.42 * env);
              }
            }
            if (!cl.fired && sp > 0.28) {
              cl.fired = true;
              ctx.addShake(0.28);
              particles.spawnBurst({
                x: to.x + cl.ox * 0.5,
                y: groundAtTo + cl.oy,
                z: to.z + cl.oz * 0.5,
                kind: pKind,
                count: 6,
                speedMin: 3.5,
                speedMax: 9.8,
                upBias: 2.2,
                spread: 1.3,
                radiusMin: 0.08,
                radiusMax: 0.16,
                lifeMin: 0.48,
                lifeMax: 1.1,
                palette: [0xffffff, colBright, colMid, colDeep],
              });
            }
          } else {
            cl.arc.visible = false;
            cl.sword.visible = false;
          }
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.6, to.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.4 * scaleBoost;
        }
      },
    };
  }

  // J0. V-EMBLEM DIVE (`v_create`) — Giant blazing 「V」 sculpted from bubbling SMALL flame orbs riding 1:1 on the dashing Pokémon into V-shockwave!
  if (sub === 'v_emblem_dive') {
    const duration = 1.42 * styleProfile.durationScale;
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
    const vTracker = createForwardCasterTracker(ctx, {
      fallbackArrivalSec: 0.42,
      anticipationSec: 0.11,
      arriveProgress: 0.88,
    });
    let impacted = false;
    let impactAge = 0.42;

    return {
      duration,
      lightIndex,
      update: (_dt, age, p) => {
        vTracker.step(age);
        const fade = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
        orbMats.setFade(fade);

        for (const vb of vBeads) {
          vb.mesh.scale.setScalar(vb.baseR * (0.85 + 0.22 * Math.sin(age * 16 + vb.ph)));
          vb.mesh.position.z = vb.basePos.z + Math.sin(age * 12 + vb.ph) * 0.08;
        }

        const prog = vTracker.progress;
        if (!vTracker.arrived) {
          const ign = easeOutCubic(Math.min(1, age / 0.12));
          const liftY = THREE.MathUtils.lerp(0.85, 0.25, prog) * scaleBoost;
          vGroup.position.set(vTracker.pos.x + dirX * 0.25 * scaleBoost, vTracker.pos.y + liftY, vTracker.pos.z + dirZ * 0.25 * scaleBoost);
          vGroup.rotation.set(THREE.MathUtils.lerp(-0.22, 0.52, prog), yaw, 0);
          vGroup.scale.setScalar((0.55 + ign * 0.65 + prog * 0.25) * scaleBoost);
          if (age < 0.12) ctx.addFovPunch(-0.18 * ign);
        } else {
          if (!impacted) {
            impacted = true;
            impactAge = age;
            ctx.addShake(0.82);
            ctx.addFovPunch(0.68);
            particles.spawnBurst({
              x: vTracker.pos.x,
              y: ctx.sampleGroundY(vTracker.pos.x, vTracker.pos.z) + 0.6,
              z: vTracker.pos.z,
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
          const bp = Math.min(1, (age - impactAge) / Math.max(0.25, duration - impactAge));
          const ix = vTracker.pos.x;
          const iz = vTracker.pos.z;
          const igy = ctx.sampleGroundY(ix, iz);
          vGroup.position.set(ix, igy + (0.55 + bp * 0.5) * scaleBoost, iz);
          vGroup.rotation.set(0.52, yaw, 0);
          vGroup.scale.setScalar((1.45 + bp * 0.25) * scaleBoost * fade);
          const sp = easeOutCubic(bp);
          const env = Math.sin(bp * Math.PI);
          for (const sb of shockBeads) {
            sb.mesh.visible = env > 0.04;
            const ang = yaw + sb.side * 0.55;
            const dist = sb.u * (1.2 + sp * 3.4) * scaleBoost;
            const sx = ix + Math.sin(ang) * dist;
            const sz = iz + Math.cos(ang) * dist;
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

  // J4. SCULPTED 3D ROLLING GYRO / BOULDER / ICE BALL / BLAZING WHEEL (`gyro_ball`, `rollout`, `ice_ball`, `flame_wheel`, `rapid_spin`, `steel_roller`, `ice_spinner`)
  //     Bespoke solid 3D rolling body per move theme (chrome gyroscope top / jagged craggy rock boulder / faceted ice sphere / blazing PIXEL_PUFF fire wheel!)
  if (sub === 'flame_wheel_roll') {
    const duration = 1.18 * styleProfile.durationScale;
    const idLowRoll = skillId.toLowerCase();
    const isRockRoll = skillType === 'rock' || skillType === 'ground' || idLowRoll === 'rollout' || idLowRoll === 'steamroller';
    const isIceRoll = skillType === 'ice' || idLowRoll === 'ice_ball' || idLowRoll === 'ice_spinner';
    const isGyroRoll =
      !isRockRoll &&
      !isIceRoll &&
      (skillType === 'steel' || skillType === 'normal' || idLowRoll === 'gyro_ball' || idLowRoll === 'rapid_spin' || idLowRoll === 'steel_roller' || idLowRoll === 'spin_out');
    const makeGloss = ctx.makeGlossyMat
      ? ctx.makeGlossyMat
      : (c: number, e = 0, ei = 0, _sh = 96, _sp = 0xffffff, op = 1.0) => ctx.makeLambertMat(c, e, ei, op);
    const makeLitE = ctx.makeLitEnergyMat
      ? ctx.makeLitEnergyMat
      : (c: number, op = 0.92, _add = false, e = c, ei = 0.5) => makeGloss(c, e, ei, 120, 0xffffff, op);

    const wheelGroup = new THREE.Group();
    const wheelSpin = new THREE.Group();
    let rollOrbMats: PixelOrbPaletteMats | null = null;
    const bodyMats: (THREE.MeshPhongMaterial | THREE.MeshLambertMaterial)[] = [];

    if (isRockRoll) {
      const rockMat = ctx.makeLambertMat(0x9b8264, 0x3b2a1a, 0.16, 0.98);
      const ridgeMat = makeGloss(0xc2a684, 0x5c4028, 0.22, 64, 0xffe8cc, 0.98);
      bodyMats.push(rockMat, ridgeMat);
      const boulder = new THREE.Mesh(geos.meteorGeo, rockMat);
      boulder.scale.setScalar(1.18);
      wheelSpin.add(boulder);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const plate = new THREE.Mesh(geos.rockSlabGeo, ridgeMat);
        plate.position.set(Math.cos(a) * 0.52, Math.sin(a) * 0.52, (i % 2 === 0 ? 1 : -1) * 0.25);
        plate.rotation.set(a, a * 0.7, a);
        plate.scale.setScalar(0.55);
        wheelSpin.add(plate);
      }
    } else if (isIceRoll) {
      const iceMat = makeGloss(0xb8f3ff, 0x38bdf8, 0.42, 155, 0xffffff, 0.96);
      const shardMat = makeGloss(0xffffff, 0x7dd3fc, 0.5, 165, 0xffffff, 0.94);
      bodyMats.push(iceMat, shardMat);
      const core = new THREE.Mesh(geos.meteorGeo, iceMat);
      core.scale.setScalar(1.08);
      wheelSpin.add(core);
      const frostRing = new THREE.Mesh(geos.sonicRingGeo ?? geos.raggedBandGeo, shardMat);
      frostRing.rotation.y = Math.PI * 0.5;
      frostRing.scale.setScalar(1.12);
      wheelSpin.add(frostRing);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const sp = new THREE.Mesh(geos.snowCrystalGeo ?? geos.diamondGemGeo ?? geos.spikeGeo, shardMat);
        sp.position.set(0, Math.cos(a) * 0.85, Math.sin(a) * 0.85);
        sp.rotation.set(a, Math.PI * 0.5, 0);
        sp.scale.setScalar(0.52);
        wheelSpin.add(sp);
      }
    } else if (isGyroRoll) {
      const chromeMat = makeGloss(0xdbeafe, 0x60a5fa, 0.36, 160, 0xffffff, 0.98);
      const rimMat = makeGloss(colBright, colMid, 0.48, 150, 0xffffff, 0.96);
      bodyMats.push(chromeMat, rimMat);
      const gyroBody = new THREE.Mesh(geos.gyroWheelGeo ?? geos.meteorGeo, chromeMat);
      gyroBody.scale.setScalar(1.42);
      wheelSpin.add(gyroBody);
      const flywheel = new THREE.Mesh(geos.sonicRingGeo ?? geos.raggedBandGeo, rimMat);
      flywheel.rotation.x = Math.PI * 0.5;
      flywheel.scale.setScalar(1.18);
      wheelSpin.add(flywheel);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        const fin = new THREE.Mesh(geos.beveledBladeGeo ?? geos.spikeGeo, rimMat);
        fin.position.set(Math.cos(a) * 0.72, 0, Math.sin(a) * 0.72);
        fin.rotation.set(0, -a, -Math.PI * 0.5);
        fin.scale.set(0.6, 0.72, 0.6);
        wheelSpin.add(fin);
      }
    } else {
      // Blazing 3D Flame Wheel / Torque Wheel: glossy metallic hub + thick glowing torus rim + 12 boiling PIXEL_PUFF flame orbs!
      const rimMat = makeLitE(colMid, 0.92, false, colBright, 0.58);
      const hubMat = makeGloss(colDeep, colMid, 0.45, 130, 0xffffff, 0.56);
      bodyMats.push(rimMat, hubMat);
      rollOrbMats = createPixelOrbPaletteMats(ctx.makeBasicMat, ctx.makeLambertMat, 0xffffff, colBright, colMid, colDeep);
      const wheelRing = new THREE.Mesh(geos.sonicRingGeo ?? geos.raggedBandGeo, rimMat);
      wheelRing.rotation.y = Math.PI * 0.5;
      wheelRing.scale.setScalar(1.08);
      wheelSpin.add(wheelRing);
      const hub = new THREE.Mesh(geos.gyroWheelGeo ?? geos.microOrbGeo, hubMat);
      hub.rotation.z = Math.PI * 0.5;
      hub.scale.setScalar(0.62);
      wheelSpin.add(hub);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const flameOrb = new THREE.Mesh(
          geos.microOrbGeo,
          i % 3 === 0 ? rollOrbMats.coreMat : i % 2 === 0 ? rollOrbMats.midMat : rollOrbMats.deepMat,
        );
        flameOrb.position.set(0, Math.cos(a) * 1.06, Math.sin(a) * 1.06);
        flameOrb.scale.setScalar(0.75 + (i % 2) * 0.22);
        wheelSpin.add(flameOrb);
      }
    }

    wheelGroup.add(wheelSpin);
    wheelGroup.rotation.y = yaw;
    group.add(wheelGroup);
    const bodyMatBaseOps = bodyMats.map((bm) => bm.opacity);
    const rollTracker = createForwardCasterTracker(ctx, {
      fallbackArrivalSec: 0.52,
      anticipationSec: 0,
      arriveProgress: 0.92,
    });
    let emitAcc = 0;
    let slammed = false;

    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        rollTracker.step(age);
        const fade = p > 0.68 ? Math.max(0, 1 - (p - 0.68) / 0.32) : 1;
        for (let bi = 0; bi < bodyMats.length; bi++) {
          bodyMats[bi].opacity = fade * bodyMatBaseOps[bi];
        }
        if (rollOrbMats) rollOrbMats.setFade(fade);

        // Lock 1:1 onto the rolling Pokémon forward; freeze cleanly at target apex during return hop!
        const wx = rollTracker.pos.x;
        const wz = rollTracker.pos.z;
        const wy = Math.max(rollTracker.pos.y + 0.16 * scaleBoost, ctx.sampleGroundY(wx, wz) + 0.82 * scaleBoost);
        wheelGroup.position.set(wx, wy, wz);
        wheelGroup.scale.setScalar((0.84 + Math.sin(Math.min(1, p / 0.88) * Math.PI) * 0.34) * scaleBoost * fade);
        if (isGyroRoll) {
          wheelSpin.rotation.y += dt * 30;
          wheelSpin.rotation.z = 0.22 * Math.sin(p * Math.PI * 3);
        } else {
          wheelSpin.rotation.x += dt * 26;
        }

        emitAcc += dt;
        if (!rollTracker.arrived && emitAcc >= 0.038) {
          emitAcc = 0;
          particles.spawnBurst({
            x: wx - dirX * 0.55,
            y: ctx.sampleGroundY(wx, wz) + 0.25,
            z: wz - dirZ * 0.55,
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
        if (rollTracker.arrived && !slammed) {
          slammed = true;
          ctx.addShake(0.45);
          ctx.addFovPunch(0.36);
          particles.spawnBurst({
            x: wx,
            y: ctx.sampleGroundY(wx, wz) + 0.65,
            z: wz,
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

  // J5. WHIP LASH (`vine_whip`, `fire_lash`, `bind`, `wrap`, `constrict`, `wring_out`)
  //     10-segment sinuous articulated 3D glossy elemental whip coiling wide & cracking forward in an S-wave snap!
  if (sub === 'whip_lash') {
    const duration = 1.48 * styleProfile.durationScale;
    const makeGloss = ctx.makeGlossyMat
      ? ctx.makeGlossyMat
      : (c: number, e = 0, ei = 0, _sh = 96, _sp = 0xffffff, op = 1.0) => ctx.makeLambertMat(c, e, ei, op);
    const whipMat = makeGloss(colMid, colBright, skillType === 'fire' ? 0.62 : 0.34, 118, 0xffffff, 0.96);
    const crackMat = ctx.makeLitEnergyMat
      ? ctx.makeLitEnergyMat(colBright, 0.92, false, 0xffffff, 0.56)
      : makeGloss(colBright, 0xffffff, 0.5, 140, 0xffffff, 0.92);
    const segCount = 10;
    const segs: THREE.Mesh[] = [];
    for (let i = 0; i < segCount; i++) {
      const sm = new THREE.Mesh(geos.taperedCylGeo, whipMat);
      group.add(sm);
      segs.push(sm);
    }
    const crackFlash = new THREE.Mesh(geos.beveledBladeGeo ?? geos.crescentSlashGeo, crackMat);
    crackFlash.visible = false;
    group.add(crackFlash);
    const pts = Array.from({ length: segCount + 1 }, () => new THREE.Vector3());
    let cracked = false;

    return {
      duration,
      lightIndex,
      update: (_dt, _age, p) => {
        const fade = p > 0.7 ? Math.max(0, 1 - (p - 0.7) / 0.3) : 1;
        whipMat.opacity = fade * 0.96;
        crackMat.opacity = fade * 0.92;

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
          crackFlash.scale.setScalar((1.1 + easeOutCubic(cp) * 1.6) * scaleBoost * Math.sin(cp * Math.PI));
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

  // J7. VOLUMETRIC ELEMENTAL HEAT / FROST / SAND SWEEP (`heat_wave`, `icy_wind`, `glaciate`, `incinerate`, `sandsear_storm`, `fiery_wrath`, `struggle_bug`, `chilling_water`)
  //     Surging crescent wall of 24 boiling 3D PIXEL_PUFF thermal/frost/sand billows + sculpted 3D snowflakes / glowing wave crests (ZERO flat plastic sheet!)
  if (sub === 'elemental_heat_sweep') {
    const duration = 1.72 * styleProfile.durationScale;
    const isIceSweep = skillType === 'ice';
    const isSandSweep = skillType === 'ground';
    const sweepOrbMats = createPixelOrbPaletteMats(
      ctx.makeBasicMat,
      ctx.makeLambertMat,
      isIceSweep ? 0xffffff : colBright,
      colMid,
      colDeep,
      isIceSweep ? 0x60a5fa : isSandSweep ? 0x78350f : 0x2c1b18,
    );
    const makeGloss = ctx.makeGlossyMat
      ? ctx.makeGlossyMat
      : (c: number, e = 0, ei = 0, _sh = 96, _sp = 0xffffff, op = 1.0) => ctx.makeLambertMat(c, e, ei, op);
    const accentMat = makeGloss(isIceSweep ? 0xe0f7ff : colBright, colMid, 0.48, 138, 0xffffff, 0.94);

    // 3 rolling crescent rows of boiling 3D volumetric puffs advancing across the terrain!
    const billowCount = Math.max(12, Math.min(32, Math.round(24 * eCount)));
    const billows: { mesh: THREE.Mesh; row: number; arcPos: number; hOff: number; sc: number; ph: number }[] = [];
    for (let i = 0; i < billowCount; i++) {
      const row = i % 3;
      const colMat = row === 0 ? sweepOrbMats.coreMat : row === 1 ? sweepOrbMats.midMat : i % 6 === 5 ? sweepOrbMats.smokeMat : sweepOrbMats.deepMat;
      const bm = new THREE.Mesh(geos.microOrbGeo, colMat);
      bm.visible = false;
      group.add(bm);
      billows.push({
        mesh: bm,
        row,
        arcPos: ((Math.floor(i / 3) + 0.5) / Math.ceil(billowCount / 3) - 0.5) * 2, // -1..+1 across fan
        hOff: rnd(0.28, 1.38) * scaleBoost * (1 - row * 0.12),
        sc: rnd(0.75, 1.42) * scaleBoost * eSize,
        ph: rnd(0, Math.PI * 2),
      });
    }

    // 8 sculpted 3D snowflakes (for icy_wind/glaciate) or thermal wave-crest fins (for heat_wave/sandsear) riding the front!
    const crestGeo = isIceSweep
      ? (geos.snowCrystalGeo ?? geos.diamondGemGeo ?? geos.spikeGeo)
      : (geos.sculptedPetalGeo ?? geos.crescentSlashGeo);
    const crests: { mesh: THREE.Mesh; arcPos: number; hOff: number; delay: number; sc: number; spin: number }[] = [];
    for (let i = 0; i < 8; i++) {
      const cm = new THREE.Mesh(crestGeo, accentMat);
      cm.visible = false;
      group.add(cm);
      crests.push({
        mesh: cm,
        arcPos: ((i + 0.5) / 8 - 0.5) * 2,
        hOff: rnd(0.55, 1.75) * scaleBoost,
        delay: (i % 3) * 0.08,
        sc: (isIceSweep ? rnd(0.45, 0.85) : rnd(0.65, 1.15)) * scaleBoost * eSize,
        spin: randSign() * rnd(3.5, 6.5),
      });
    }

    let emitAcc = 0;
    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        const fade = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
        sweepOrbMats.setFade(fade);
        accentMat.opacity = fade * 0.94;

        for (const bl of billows) {
          const cp = (p - bl.row * 0.11) / 0.7;
          if (cp >= 0 && cp <= 1) {
            const s = easeOutCubic(cp);
            const env = Math.sin(cp * Math.PI);
            const fanHalfW = (1.1 + s * (2.6 + bl.row * 0.45)) * scaleBoost;
            const bowBack = -bl.arcPos * bl.arcPos * 0.95 * scaleBoost;
            const bx = THREE.MathUtils.lerp(muzzle.x, to.x + dirX * 2.0 * scaleBoost, s) + perpX * (bl.arcPos * fanHalfW) + dirX * bowBack;
            const bz = THREE.MathUtils.lerp(muzzle.z, to.z + dirZ * 2.0 * scaleBoost, s) + perpZ * (bl.arcPos * fanHalfW) + dirZ * bowBack;
            const by = ctx.sampleGroundY(bx, bz) + bl.hOff * (0.45 + 0.65 * env) + Math.sin(age * 9 + bl.ph) * 0.22;
            bl.mesh.visible = true;
            bl.mesh.position.set(bx, by, bz);
            bl.mesh.scale.setScalar(bl.sc * (0.45 + 0.75 * env) * fade);
          } else {
            bl.mesh.visible = false;
          }
        }

        for (const cr of crests) {
          const cp = (p - cr.delay) / 0.72;
          if (cp >= 0 && cp <= 1) {
            const s = easeOutCubic(cp);
            const env = Math.sin(cp * Math.PI);
            const fanHalfW = (1.2 + s * 2.9) * scaleBoost;
            const cx = THREE.MathUtils.lerp(muzzle.x, to.x + dirX * 2.2 * scaleBoost, s) + perpX * (cr.arcPos * fanHalfW);
            const cz = THREE.MathUtils.lerp(muzzle.z, to.z + dirZ * 2.2 * scaleBoost, s) + perpZ * (cr.arcPos * fanHalfW);
            const cy = ctx.sampleGroundY(cx, cz) + cr.hOff * (0.6 + 0.4 * env);
            cr.mesh.visible = true;
            cr.mesh.position.set(cx, cy, cz);
            cr.mesh.rotation.set(age * cr.spin * 0.6, yaw + age * cr.spin, age * 2.5);
            cr.mesh.scale.setScalar(cr.sc * env);
          } else {
            cr.mesh.visible = false;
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

  // J8. FIERY ORBIT DANCE / MYSTICAL SIGIL (`fiery_dance`, `mystical_fire`, `hidden_power`, `ancient_power`, `extrasensory`, `aqua_step`)
  //     8 orbiting glossy 3D gems/orbs + sculpted 3D cupped petals spiraling outward in a sunlit double-helix constellation!
  if (sub === 'fiery_orbit_dance') {
    const duration = 1.92 * styleProfile.durationScale;
    const makeGloss = ctx.makeGlossyMat
      ? ctx.makeGlossyMat
      : (c: number, e = 0, ei = 0, _sh = 96, _sp = 0xffffff, op = 1.0) => ctx.makeLambertMat(c, e, ei, op);
    const petalMat = makeGloss(colMid, colBright, 0.48, 128, 0xffffff, 0.94);
    const orbMat = makeGloss(colBright, 0xffffff, 0.56, 152, 0xffffff, 0.98);
    const dancerCount = Math.max(4, Math.min(24, Math.round(8 * eCount)));
    const orbGeo = skillType === 'rock' || skillType === 'psychic' || skillType === 'normal'
      ? (geos.diamondGemGeo ?? geos.microOrbGeo)
      : geos.microOrbGeo;
    const wingGeo = geos.sculptedPetalGeo ?? geos.crescentSlashGeo;
    const dancers: { orb: THREE.Mesh; wing: THREE.Mesh; phase: number; tier: number }[] = [];
    for (let i = 0; i < dancerCount; i++) {
      const orb = new THREE.Mesh(orbGeo, orbMat);
      const wing = new THREE.Mesh(wingGeo, petalMat);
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
        petalMat.opacity = fade * 0.94;
        orbMat.opacity = fade * 0.98;

        for (const d of dancers) {
          const dirSign = d.tier === 0 ? 1 : -1;
          const ang = d.phase + age * (3.8 + d.tier * 1.4) * dirSign * ctx.castSpinSign;
          const rad = (0.55 + bloom * (1.85 + d.tier * 0.95)) * scaleBoost * eSpread;
          const h = groundAtTo + (0.65 + d.tier * 0.95 + Math.sin(age * 5.2 + d.phase) * 0.45 + p * 0.9) * scaleBoost;
          const ox = to.x + Math.cos(ang) * rad;
          const oz = to.z + Math.sin(ang) * rad;
          d.orb.position.set(ox, h, oz);
          d.orb.rotation.set(age * 3, -ang, age * 2);
          d.orb.scale.setScalar((0.36 + 0.24 * bloom) * scaleBoost * eSize * fade);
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

  // J9. LANDMINE & BEAR-TRAP DETONATE (`shell_trap` vs `snap_trap`)
  //     - `snap_trap`: Hinged twin toothed steel bear-trap jaws snapping violently shut onto target!
  //     - `shell_trap`: Domed hexagonal volcanic turtle-shell mine with magma vents -> billowing flame pillar!
  if (sub === 'landmine_trap_detonate') {
    const idLow = ctx.skillId.toLowerCase();
    const isSnapTrap = idLow === 'snap_trap';
    const makeGloss = (c: number, e = 0x000000, ei = 0.25, sh = 135, sp = 0xffffff, op = 1.0) =>
      ctx.makeGlossyMat ? ctx.makeGlossyMat(c, e, ei, sh, sp, op) : ctx.makeLambertMat(c, e, ei, op);
    const makeEnergy = (c: number, op = 0.9, add = false, e = c, ei = 0.55) =>
      ctx.makeLitEnergyMat ? ctx.makeLitEnergyMat(c, op, add, e, ei) : ctx.makeLambertMat(c, e, ei, op);

    if (isSnapTrap) {
      const duration = 1.85 * styleProfile.durationScale;
      const steelMat = makeGloss(0x64748b, 0x334155, 0.24, 165, 0xffffff, 1.0);
      const trimMat = makeGloss(0x4d7c0f, 0x22c55e, 0.35, 110, 0xd9f99d, 1.0);
      const padMat = makeGloss(0xef4444, 0xf97316, 0.52, 130, 0xfef08a, 1.0);
      const ringMat = makeEnergy(0x84cc16, 0.9, false, 0xd9f99d, 0.55);

      const trapRoot = new THREE.Group();
      trapRoot.position.set(to.x, groundAtTo + 0.08, to.z);
      trapRoot.rotation.y = yaw;
      group.add(trapRoot);

      // Central round pressure-pad trigger disc & axle hinge bar
      const baseRing = new THREE.Mesh(geos.ringArcGeo ?? geos.sonicRingGeo ?? geos.unitCylGeo, trimMat);
      baseRing.scale.set(0.82, 0.35, 0.82);
      const pad = new THREE.Mesh(geos.unitCylGeo, padMat);
      pad.position.set(0, 0.08, 0);
      pad.scale.set(0.38, 0.14, 0.38);
      const axle = new THREE.Mesh(geos.unitCylGeo, steelMat);
      axle.rotation.z = Math.PI * 0.5;
      axle.position.set(0, 0.08, 0);
      axle.scale.set(0.09, 2.05, 0.09);
      trapRoot.add(baseRing, pad, axle);

      // Twin opposing hinged toothed steel jaws!
      const jawGeo = geos.bearTrapJawGeo ?? geos.crescentSlashGeo;
      const jawFront = new THREE.Mesh(jawGeo, steelMat);
      jawFront.position.set(0, 0.08, 0);
      const jawBack = new THREE.Mesh(jawGeo, steelMat);
      jawBack.position.set(0, 0.08, 0);
      jawBack.rotation.y = Math.PI;
      trapRoot.add(jawFront, jawBack);

      const snapRing = new THREE.Mesh(geos.sonicRingGeo ?? geos.ringArcGeo ?? geos.crescentSlashGeo, ringMat);
      snapRing.position.set(to.x, groundAtTo + 0.22, to.z);
      snapRing.rotation.x = Math.PI * 0.5;
      snapRing.visible = false;
      group.add(snapRing);

      let snapped = false;
      return {
        duration,
        lightIndex,
        update: (_dt, age, p) => {
          const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
          (steelMat as THREE.MeshLambertMaterial).opacity = fade;
          (trimMat as THREE.MeshLambertMaterial).opacity = fade;
          (padMat as THREE.MeshLambertMaterial).opacity = fade;
          ringMat.opacity = fade * 0.9;

          const clampedSc = Math.min(2.15, scaleBoost) * eSize;
          if (p < 0.3) {
            // Trap slams flat onto the battlefield open & armed!
            const drop = easeOutCubic(Math.min(1, p / 0.14));
            const blink = 0.5 + 0.5 * Math.sin(p * Math.PI * 18);
            trapRoot.position.set(to.x, THREE.MathUtils.lerp(groundAtTo + 1.8 * scaleBoost, groundAtTo + 0.08, drop), to.z);
            trapRoot.scale.setScalar(1.25 * clampedSc);
            jawFront.rotation.x = 0.04;
            jawBack.rotation.x = 0.04;
            (padMat as THREE.MeshLambertMaterial).emissiveIntensity = 0.4 + blink * 1.1;
            snapRing.visible = false;
          } else if (p < 0.42) {
            // SNAP SHUT! Both steel toothed jaws clamp violently upward together!
            const sp = smooth01((p - 0.3) / 0.12);
            const clampA = THREE.MathUtils.lerp(0.04, 1.32, sp * sp);
            trapRoot.position.set(to.x, groundAtTo + 0.08 + Math.sin(sp * Math.PI) * 0.28 * scaleBoost, to.z);
            trapRoot.scale.setScalar(1.25 * clampedSc);
            jawFront.rotation.x = -clampA;
            jawBack.rotation.x = -clampA;
            if (sp > 0.75 && !snapped) {
              snapped = true;
              ctx.addShake(0.74);
              ctx.addFovPunch(0.52);
              particles.spawnBurst({
                x: to.x,
                y: groundAtTo + 0.72 * scaleBoost,
                z: to.z,
                kind: PARTICLE_KIND.ELECTRIC,
                count: 26,
                speedMin: 4.5,
                speedMax: 12.0,
                upBias: 4.2,
                spread: 1.6,
                radiusMin: 0.08,
                radiusMax: 0.18,
                lifeMin: 0.55,
                lifeMax: 1.25,
                palette: [0xffffff, 0xfef08a, 0x84cc16, 0x94a3b8],
              });
            }
          } else {
            // Clamped shut with fierce shudder & expanding snap shockwave!
            const bp = Math.min(1, (p - 0.42) / 0.58);
            const shudder = Math.sin(age * 46) * 0.06 * Math.exp(-bp * 4.0);
            trapRoot.position.set(to.x, groundAtTo + 0.08, to.z);
            trapRoot.scale.setScalar(1.25 * clampedSc * (0.72 + 0.28 * fade));
            jawFront.rotation.x = -1.32 + shudder;
            jawBack.rotation.x = -1.32 + shudder;

            const env = Math.sin(bp * Math.PI);
            snapRing.visible = env > 0.04;
            const r = (0.55 + easeOutCubic(bp) * 2.55) * scaleBoost;
            snapRing.scale.set(r, r, (0.4 + 0.55 * env) * scaleBoost);
          }

          if (lightIndex >= 0) {
            ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.4, to.z);
            ctx.lights[lightIndex].intensity = (p < 0.3 ? 1.5 : Math.sin(Math.min(1, (p - 0.3) / 0.7) * Math.PI) * 3.8) * scaleBoost;
          }
        },
      };
    }

    // `shell_trap` — Sculpted Domed Hexagonal Volcanic Turtle-Shell Mine + Erupting Magma Pillar!
    const duration = 2.05 * styleProfile.durationScale;
    const shellMat = makeGloss(0x451a1a, 0xdc2626, 0.42, 115, 0xfca5a5, 1.0);
    const plateRimMat = makeGloss(0x1f2937, 0x991b1b, 0.28, 130, 0xfdba74, 1.0);
    const glowMat = makeEnergy(0xff7b1c, 1.0, false, 0xfff3b0, 0.85);
    const orbMats = createPixelOrbPaletteMats(ctx.makeBasicMat, ctx.makeLambertMat, 0xffffff, colMid, colDeep, 0x292524);

    const mineGrp = new THREE.Group();
    const dome = new THREE.Mesh(geos.shellMineDomeGeo ?? geos.hexShieldGeo ?? geos.rockSlabGeo, shellMat);
    dome.scale.set(1.18, 1.08, 1.18);
    const rimRing = new THREE.Mesh(geos.ringArcGeo ?? geos.sonicRingGeo ?? geos.unitCylGeo, plateRimMat);
    rimRing.position.set(0, 0.14, 0);
    rimRing.scale.set(1.14, 0.52, 1.14);
    const magmaCore = new THREE.Mesh(geos.diamondGemGeo ?? geos.microOrbGeo, glowMat);
    magmaCore.position.set(0, 0.78, 0);
    magmaCore.scale.set(0.45, 0.26, 0.45);
    mineGrp.add(dome, rimRing, magmaCore);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const horn = new THREE.Mesh(geos.diamondGemGeo ?? geos.spikeGeo, i % 2 === 0 ? glowMat : plateRimMat);
      horn.position.set(Math.cos(a) * 0.86, 0.42, Math.sin(a) * 0.86);
      horn.rotation.set(Math.sin(a) * 0.72, a, -Math.cos(a) * 0.72);
      horn.scale.set(0.24, 0.56, 0.24);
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
          mineGrp.position.set(to.x, THREE.MathUtils.lerp(groundAtTo + 2.4 * scaleBoost, groundAtTo + 0.04, drop), to.z);
          mineGrp.rotation.y = age * (1.2 + p * 7.5);
          mineGrp.scale.setScalar((0.88 + pulse * 0.18) * scaleBoost * eSize);
          (shellMat as THREE.MeshLambertMaterial).emissiveIntensity = 0.35 + pulse * 1.25;
          glowMat.opacity = 0.65 + pulse * 0.35;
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
    const fistMat = ctx.makeGlossyMat
      ? ctx.makeGlossyMat(colMid, colBright, 0.56, 128, 0xffffff, 0.96)
      : ctx.makeLambertMat(colMid, colBright, 0.72);
    const trailMat = ctx.makeLitEnergyMat
      ? ctx.makeLitEnergyMat(colBright, 0.9, false, colMid, 0.52)
      : ctx.makeLambertMat(colBright, colMid, 0.55, 0.9);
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
      const knuckle = new THREE.Mesh(geos.sculptedFistGeo ?? geos.beveledCubeGeo ?? geos.rockSlabGeo, fistMat);
      knuckle.scale.set(1.08, 1.05, 1.12);
      const cuff = new THREE.Mesh(geos.ringArcGeo ?? geos.sonicRingGeo ?? geos.unitCylGeo, trailMat);
      cuff.rotation.x = Math.PI * 0.5;
      cuff.position.z = -0.46;
      cuff.scale.set(0.42, 0.42, 0.42);
      const sleeve = new THREE.Mesh(geos.shockConeGeo, trailMat);
      sleeve.rotation.x = -Math.PI * 0.5;
      sleeve.position.z = -1.15;
      sleeve.scale.set(0.72, 1.85, 0.72);
      grp.add(knuckle, cuff, sleeve);
      grp.visible = false;
      const ring = new THREE.Mesh(geos.sonicRingGeo ?? geos.raggedBandGeo, trailMat);
      ring.visible = false;
      group.add(grp, ring);
      fists.push({
        grp,
        ring,
        side: i % 2 === 0 ? -1 : 1,
        hOff: 0.85 + (i % 3) * 0.42,
        delay: Math.min(0.58, 0.15 + (i / fistCount) * 0.36 * eSpread),
        hit: false,
      });
    }

    // Carried charging elemental gauntlet riding beside the caster during melee rush approach (`0..0.24s`)!
    const carryFist = new THREE.Mesh(geos.sculptedFistGeo ?? geos.beveledCubeGeo ?? geos.microOrbGeo, fistMat);
    carryFist.visible = false;
    group.add(carryFist);
    const liveFistCaster = new THREE.Vector3();

    return {
      duration,
      lightIndex,
      update: (_dt, age, p) => {
        const fade = p > 0.74 ? Math.max(0, 1 - (p - 0.74) / 0.26) : 1;
        fistMat.opacity = fade;
        ctx.syncStreamMat(trailMat, age * 2.5, fade * 0.92);

        const hasLive = ctx.getCasterPos ? ctx.getCasterPos(liveFistCaster) : false;
        if (p < 0.22) {
          const ct = p / 0.22;
          const cEnv = Math.sin(Math.min(1, ct * 1.15) * Math.PI * 0.85);
          carryFist.visible = true;
          const cx = hasLive ? liveFistCaster.x : THREE.MathUtils.lerp(from.x, to.x - dirX * 1.4 * scaleBoost, smooth01(ct));
          const cy = (hasLive ? liveFistCaster.y : THREE.MathUtils.lerp(from.y, groundAtTo + 0.85 * scaleBoost, smooth01(ct))) + 0.48 * scaleBoost;
          const cz = hasLive ? liveFistCaster.z : THREE.MathUtils.lerp(from.z, to.z - dirZ * 1.4 * scaleBoost, smooth01(ct));
          carryFist.position.set(cx + perpX * 0.45 * scaleBoost, cy, cz + perpZ * 0.45 * scaleBoost);
          carryFist.rotation.set(0, yaw, 0);
          carryFist.scale.setScalar(0.88 * scaleBoost * eSize * (0.35 + 0.75 * cEnv));
        } else {
          carryFist.visible = false;
        }

        for (const f of fists) {
          const fp = (p - f.delay) / 0.42;
          if (fp >= 0 && fp <= 1) {
            const punch = smooth01(Math.min(1, fp / 0.45));
            const originX = hasLive ? liveFistCaster.x : to.x - dirX * 2.4 * scaleBoost;
            const originZ = hasLive ? liveFistCaster.z : to.z - dirZ * 2.4 * scaleBoost;
            const startX = originX + perpX * f.side * 0.95 * scaleBoost;
            const startZ = originZ + perpZ * f.side * 0.95 * scaleBoost;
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

  // J. BESPOKE 3D VOLUMETRIC SPECIALTY BUILDERS (REPLACES LEGACY FLAT FALLBACK!):
  //    J1: `melody_wave` & `abyssal_pulse` (3D sculpted concentric sonic/pulse torus rings + vibrating orb core!)
  //    J2: `prism_starburst` (Refractive CRYSTAL_BARRIER faceted 3D diamonds & prism spikes!)
  //    J3: `scald_steam` (Boiling 3D PIXEL_PUFF pressurized steam clouds + glossy scalding droplets!)
  //    J4: `play_rough_tumble` (3D boiling cartoon brawl cloud + popping 3D glossy stars & kinetic punch arcs!)
  //    J5: `acid_mist` (Boiling 3D PIXEL_PUFF draconic breath / caustic fume stream + glossy toxic bubbles!)
  //    J6: `petal_storm` & `pollen_burst` (3D faceted diamonds for Diamond Storm, 3D snowflakes for Powder Snow,
  //        3D cupped sculpted petals/leaves & glowing 3D pollen orbs!)
  const duration = 1.85 * styleProfile.durationScale;
  const idLowJ = skillId.toLowerCase();
  const makeGlossyJ = ctx.makeGlossyMat
    ? ctx.makeGlossyMat
    : (c: number, e = 0, ei = 0, _sh = 96, _sp = 0xffffff, op = 1.0) => ctx.makeLambertMat(c, e, ei, op);
  const makeLitEnergyJ = ctx.makeLitEnergyMat
    ? ctx.makeLitEnergyMat
    : (c: number, op = 0.92, _add = false, e = c, ei = 0.45) => makeGlossyJ(c, e, ei, 112, 0xffffff, op);

  // J1. MELODY WAVE & ABYSSAL PULSE — Expanding 3D sculpted torus sonic/pulse rings + vibrating 3D core!
  if (sub === 'melody_wave' || sub === 'abyssal_pulse') {
    const isPulse = sub === 'abyssal_pulse';
    const ringGeo = geos.sonicRingGeo ?? geos.crescentSlashGeo;
    const outerRingMat = makeGlossyJ(colMid, colBright, 0.46, 128, 0xffffff, 0.94);
    const innerRingMat = makeLitEnergyJ(colBright, 0.9, false, 0xffffff, 0.52);
    const ringCount = Math.max(4, Math.min(12, Math.round((isPulse ? 6 : 7) * eCount)));
    const rings: { mesh: THREE.Mesh; delay: number; maxSc: number; tiltX: number; tiltZ: number; spin: number }[] = [];
    for (let i = 0; i < ringCount; i++) {
      const m = new THREE.Mesh(ringGeo, i % 2 === 0 ? outerRingMat : innerRingMat);
      m.visible = false;
      group.add(m);
      rings.push({
        mesh: m,
        delay: Math.min(0.46, (i / ringCount) * 0.44 * eSpread),
        maxSc: (isPulse ? 1.55 : 1.75) * (0.85 + (i % 3) * 0.14) * scaleBoost * eSize,
        tiltX: rnd(-0.18, 0.18),
        tiltZ: rnd(-0.22, 0.22),
        spin: randSign() * rnd(2.2, 4.4),
      });
    }
    const coreOrbMats = createPixelOrbPaletteMats(
      ctx.makeBasicMat,
      ctx.makeLambertMat,
      0xffffff,
      colBright,
      colMid,
      colDeep,
    );
    const coreOrb = new THREE.Mesh(geos.microOrbGeo, coreOrbMats.coreMat);
    const orbitBeads: { mesh: THREE.Mesh; ph: number; r: number; spd: number }[] = [];
    group.add(coreOrb);
    const beadN = Math.max(4, Math.min(12, Math.round(6 * eCount)));
    for (let i = 0; i < beadN; i++) {
      const bm = new THREE.Mesh(
        isPulse ? geos.microOrbGeo : (geos.diamondGemGeo ?? geos.microOrbGeo),
        i % 2 === 0 ? outerRingMat : innerRingMat,
      );
      bm.visible = false;
      group.add(bm);
      orbitBeads.push({
        mesh: bm,
        ph: (i / beadN) * Math.PI * 2,
        r: rnd(0.55, 1.35) * scaleBoost * eSpread,
        spd: randSign() * rnd(4.5, 7.8),
      });
    }
    let emitAcc = 0;
    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        const fade = p > 0.74 ? Math.max(0, 1 - (p - 0.74) / 0.26) : 1;
        outerRingMat.opacity = fade * 0.94;
        innerRingMat.opacity = fade * 0.9;
        coreOrbMats.setFade(fade);

        const leadT = smooth01(Math.min(1, p * 1.45));
        coreOrb.visible = fade > 0.04;
        coreOrb.position.lerpVectors(muzzle, to, leadT);
        coreOrb.position.y = Math.max(coreOrb.position.y, groundAtTo + 0.95);
        const pulseSc = (0.72 + 0.28 * Math.sin(age * 24)) * scaleBoost * fade;
        coreOrb.scale.setScalar(pulseSc);

        for (const rg of rings) {
          const ep = (p - rg.delay) / 0.56;
          if (ep >= 0 && ep <= 1) {
            const env = Math.sin(ep * Math.PI);
            rg.mesh.visible = true;
            rg.mesh.position.lerpVectors(muzzle, to, smooth01(ep));
            rg.mesh.position.y = Math.max(rg.mesh.position.y, groundAtTo + 0.95);
            rg.mesh.rotation.set(rg.tiltX, yaw, rg.tiltZ + age * rg.spin);
            const rSc = (0.32 + easeOutCubic(ep) * rg.maxSc) * (0.65 + 0.35 * env);
            rg.mesh.scale.set(rSc, rSc, rSc * 0.65);
          } else {
            rg.mesh.visible = false;
          }
        }

        for (const ob of orbitBeads) {
          ob.mesh.visible = p > 0.06 && fade > 0.04;
          const a = ob.ph + age * ob.spd;
          const rr = ob.r * (0.4 + 0.6 * leadT);
          ob.mesh.position.set(
            coreOrb.position.x + Math.cos(a) * rr,
            coreOrb.position.y + Math.sin(a * 1.5) * 0.55 * scaleBoost,
            coreOrb.position.z + Math.sin(a) * rr,
          );
          ob.mesh.rotation.set(age * 3.5, a, age * 2.5);
          ob.mesh.scale.setScalar(0.38 * scaleBoost * eSize * fade);
        }

        emitAcc += dt;
        if (p < 0.8 && emitAcc >= 0.065) {
          emitAcc = 0;
          particles.spawnBurst({
            x: coreOrb.position.x + rnd(-0.6, 0.6) * scaleBoost,
            y: coreOrb.position.y + rnd(-0.2, 0.4),
            z: coreOrb.position.z + rnd(-0.6, 0.6) * scaleBoost,
            kind: pKind,
            count: 5,
            speedMin: 2.2,
            speedMax: 6.4,
            upBias: 1.8,
            spread: 1.4,
            radiusMin: 0.08,
            radiusMax: 0.16,
            lifeMin: 0.6,
            lifeMax: 1.25,
            palette: [0xffffff, colBright, colMid, colDeep],
          });
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.copy(coreOrb.position);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.8 * scaleBoost;
        }
      },
    };
  }

  // J2. PRISM STARBURST (`dazzling_gleam`, `power_gem`, `judgment`, `tera_blast`, `expanding_force`, `freeze_dry`, etc.)
  //     True refractive CRYSTAL_BARRIER faceted 3D prism shards + brilliant-cut diamond core!
  if (sub === 'prism_starburst') {
    const gemGeo = geos.diamondGemGeo ?? geos.spikeGeo;
    const crystalMat = ctx.makeCrystalBarrierMat
      ? ctx.makeCrystalBarrierMat({
          variant: 1,
          coreHex: 0xffffff,
          midHex: colBright,
          deepHex: colDeep,
          additive: false,
          opacity: 0.94,
        })
      : makeGlossyJ(colBright, colMid, 0.48, 150, 0xffffff, 0.94);
    const facetMat = makeGlossyJ(colBright, colMid, 0.52, 160, 0xffffff, 0.94);
    const coreGem = new THREE.Mesh(gemGeo, facetMat);
    group.add(coreGem);

    const shardCount = Math.max(6, Math.min(20, Math.round(11 * eCount)));
    const shards: { mesh: THREE.Mesh; yawA: number; pitch: number; roll: number; delay: number; sc: number; isGem: boolean }[] = [];
    for (let i = 0; i < shardCount; i++) {
      const isGem = i % 3 === 0;
      const m = new THREE.Mesh(isGem ? gemGeo : geos.spikeGeo, i % 2 === 0 ? crystalMat : facetMat);
      m.visible = false;
      group.add(m);
      shards.push({
        mesh: m,
        yawA: (i / shardCount) * Math.PI * 2 + rnd(-0.2, 0.2),
        pitch: rnd(0.32, 1.12),
        roll: rnd(-0.6, 0.6),
        delay: Math.min(0.34, (i / shardCount) * 0.26 * eSpread),
        sc: rnd(1.0, 2.05) * scaleBoost * eSize,
        isGem,
      });
    }
    let emitAcc = 0;
    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        const fade = p > 0.74 ? Math.max(0, 1 - (p - 0.74) / 0.26) : 1;
        if (ctx.syncCrystalBarrierMat) {
          ctx.syncCrystalBarrierMat(crystalMat, age * 1.8, fade * 0.94, Math.min(1, p * 3.2), age * 1.4);
        } else {
          ctx.syncStreamMat(crystalMat, age * 1.8, fade * 0.94);
        }
        facetMat.opacity = fade * 0.94;

        const corePop = easeOutBack(Math.min(1, p * 3.0)) * fade;
        coreGem.visible = fade > 0.04;
        coreGem.position.set(to.x, groundAtTo + 1.1 * scaleBoost, to.z);
        coreGem.rotation.set(age * 1.8, age * 3.2 * castSpinSign, age * 1.1);
        coreGem.scale.setScalar(1.15 * scaleBoost * eSize * corePop);

        for (const sh of shards) {
          const ep = (p - sh.delay) / 0.62;
          if (ep >= 0 && ep <= 1) {
            const env = Math.sin(ep * Math.PI);
            sh.mesh.visible = true;
            const spreadR = (0.35 + easeOutCubic(ep) * 1.45) * scaleBoost;
            const a = sh.yawA + age * 1.15 * castSpinSign;
            sh.mesh.position.set(
              to.x + Math.cos(a) * spreadR * (sh.isGem ? 1.15 : 0.45),
              groundAtTo + 0.95 * scaleBoost + (sh.isGem ? Math.sin(ep * Math.PI) * 0.75 : 0),
              to.z + Math.sin(a) * spreadR * (sh.isGem ? 1.15 : 0.45),
            );
            sh.mesh.rotation.set(sh.pitch, a, sh.roll + age * 1.8);
            if (sh.isGem) {
              sh.mesh.scale.setScalar(sh.sc * 0.55 * env);
            } else {
              sh.mesh.scale.set(0.38 * scaleBoost * env, sh.sc * 1.85 * env, 0.38 * scaleBoost * env);
            }
          } else {
            sh.mesh.visible = false;
          }
        }

        emitAcc += dt;
        if (p < 0.8 && emitAcc >= 0.065) {
          emitAcc = 0;
          particles.spawnBurst({
            x: to.x + rnd(-1.4, 1.4) * scaleBoost,
            y: groundAtTo + rnd(0.5, 1.6),
            z: to.z + rnd(-1.4, 1.4) * scaleBoost,
            kind: PARTICLE_KIND.ENERGY,
            count: 6,
            speedMin: 2.8,
            speedMax: 8.0,
            upBias: 2.6,
            spread: 1.5,
            radiusMin: 0.08,
            radiusMax: 0.16,
            lifeMin: 0.6,
            lifeMax: 1.4,
            palette: [0xffffff, colBright, colMid, colDeep],
          });
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.6, to.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 4.2 * scaleBoost;
        }
      },
    };
  }

  // J3. SCALD STEAM (`scald`, `steam_eruption`, `hydro_steam`, `brine`, `strange_steam`)
  //     Boiling 3D PIXEL_PUFF pressurized steam clouds + glossy scalding water orbs!
  if (sub === 'scald_steam') {
    const isFairySteam = idLowJ === 'strange_steam';
    const steamOrbMats = createPixelOrbPaletteMats(
      ctx.makeBasicMat,
      ctx.makeLambertMat,
      0xffffff,
      isFairySteam ? 0xffd6ec : 0xe0f2fe,
      isFairySteam ? 0xf472b6 : 0x7dd3fc,
      isFairySteam ? 0x9d174d : 0x64748b,
    );
    const dropletMat = makeGlossyJ(isFairySteam ? 0xf9a8d4 : 0x38bdf8, isFairySteam ? 0xf472b6 : 0x0ea5e9, 0.42, 136, 0xffffff, 0.92);
    const puffCount = Math.max(10, Math.min(26, Math.round(16 * eCount)));
    const puffs: { mesh: THREE.Mesh; u0: number; lat: number; rise: number; sc: number; ph: number; isJet: boolean }[] = [];
    for (let i = 0; i < puffCount; i++) {
      const isJet = i < Math.floor(puffCount * 0.45);
      const pm = new THREE.Mesh(
        geos.microOrbGeo,
        i % 4 === 0 ? steamOrbMats.coreMat : i % 3 === 0 ? steamOrbMats.deepMat : steamOrbMats.midMat,
      );
      pm.visible = false;
      group.add(pm);
      puffs.push({
        mesh: pm,
        u0: i / puffCount,
        lat: rnd(-1.45, 1.45) * scaleBoost * eSpread,
        rise: rnd(0.65, 2.45) * scaleBoost,
        sc: rnd(0.85, 1.75) * scaleBoost * eSize,
        ph: rnd(0, Math.PI * 2),
        isJet,
      });
    }
    const dropCount = Math.max(5, Math.min(14, Math.round(8 * eCount)));
    const drops: { mesh: THREE.Mesh; u0: number; lat: number; arcH: number; sc: number }[] = [];
    for (let i = 0; i < dropCount; i++) {
      const dm = new THREE.Mesh(geos.microOrbGeo, dropletMat);
      dm.visible = false;
      group.add(dm);
      drops.push({
        mesh: dm,
        u0: (i / dropCount) * 0.45,
        lat: rnd(-0.85, 0.85) * scaleBoost * eSpread,
        arcH: rnd(0.6, 1.5) * scaleBoost,
        sc: rnd(0.42, 0.78) * scaleBoost * eSize,
      });
    }
    let emitAcc = 0;
    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        const fade = p > 0.74 ? Math.max(0, 1 - (p - 0.74) / 0.26) : 1;
        steamOrbMats.setFade(fade);
        dropletMat.opacity = fade * 0.92;

        for (const pf of puffs) {
          if (pf.isJet) {
            const ep = (p - pf.u0 * 0.4) / 0.56;
            if (ep >= 0 && ep <= 1) {
              const s = smooth01(ep);
              pf.mesh.visible = true;
              pf.mesh.position.lerpVectors(muzzle, to, s);
              pf.mesh.position.x += perpX * pf.lat * s;
              pf.mesh.position.z += perpZ * pf.lat * s;
              pf.mesh.position.y = Math.max(pf.mesh.position.y, groundAtTo + 0.55) + s * pf.rise * 0.45;
              pf.mesh.scale.setScalar(pf.sc * (0.45 + 0.85 * Math.sin(ep * Math.PI)) * fade);
            } else {
              pf.mesh.visible = false;
            }
          } else {
            const ep = (p - pf.u0 * 0.35) / 0.72;
            if (ep >= 0 && ep <= 1) {
              const ang = pf.ph + age * 1.9 * castSpinSign;
              const rr = (0.35 + easeOutCubic(ep) * 1.55) * scaleBoost * eSpread;
              pf.mesh.visible = true;
              pf.mesh.position.set(
                to.x + Math.cos(ang) * rr,
                groundAtTo + 0.35 + ep * pf.rise,
                to.z + Math.sin(ang) * rr,
              );
              pf.mesh.scale.setScalar(pf.sc * (0.55 + 0.75 * Math.sin(ep * Math.PI)) * fade);
            } else {
              pf.mesh.visible = false;
            }
          }
        }

        for (const dr of drops) {
          const dp = (p - dr.u0) / 0.48;
          if (dp >= 0 && dp <= 1) {
            dr.mesh.visible = true;
            dr.mesh.position.lerpVectors(muzzle, to, dp);
            dr.mesh.position.x += perpX * dr.lat * dp;
            dr.mesh.position.z += perpZ * dr.lat * dp;
            dr.mesh.position.y = Math.max(dr.mesh.position.y, groundAtTo + 0.35) + Math.sin(dp * Math.PI) * dr.arcH;
            dr.mesh.scale.setScalar(dr.sc * Math.sin(dp * Math.PI));
          } else {
            dr.mesh.visible = false;
          }
        }

        emitAcc += dt;
        if (p < 0.82 && emitAcc >= 0.055) {
          emitAcc = 0;
          particles.spawnBurst({
            x: to.x + rnd(-1.4, 1.4) * scaleBoost,
            y: groundAtTo + rnd(0.4, 1.2),
            z: to.z + rnd(-1.4, 1.4) * scaleBoost,
            kind: PARTICLE_KIND.STEAM,
            count: 7,
            speedMin: 1.6,
            speedMax: 4.8,
            upBias: 4.6,
            spread: 1.4,
            radiusMin: 0.16,
            radiusMax: 0.3,
            lifeMin: 0.9,
            lifeMax: 1.85,
            palette: isFairySteam ? [0xffffff, 0xffd6ec, 0xf472b6] : [0xffffff, 0xe0f2fe, 0xbae6fd],
          });
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.6, to.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.4 * scaleBoost;
        }
      },
    };
  }

  // J4. PLAY ROUGH TUMBLE (`play_rough`, `thrash`, `rage`, `struggle`, `flail`, `nuzzle`, `spirit_break`, etc.)
  //     3D boiling cartoon brawl cloud (PIXEL_PUFF) + popping 3D glossy stars & kinetic punch rings!
  if (sub === 'play_rough_tumble') {
    const cloudOrbMats = createPixelOrbPaletteMats(
      ctx.makeBasicMat,
      ctx.makeLambertMat,
      0xfffbeb,
      colBright,
      colMid,
      colDeep,
    );
    const starMat = makeGlossyJ(0xffe066, 0xf59e0b, 0.52, 130, 0xffffff, 0.96);
    const popArcMat = makeLitEnergyJ(colBright, 0.92, false, colMid, 0.48);
    const cloudCount = Math.max(9, Math.min(20, Math.round(13 * eCount)));
    const clouds: { mesh: THREE.Mesh; ang: number; r: number; oy: number; ph: number; sc: number; spd: number }[] = [];
    for (let i = 0; i < cloudCount; i++) {
      const cm = new THREE.Mesh(
        geos.microOrbGeo,
        i % 3 === 0 ? cloudOrbMats.coreMat : i % 2 === 0 ? cloudOrbMats.midMat : cloudOrbMats.deepMat,
      );
      group.add(cm);
      clouds.push({
        mesh: cm,
        ang: (i / cloudCount) * Math.PI * 2,
        r: rnd(0.35, 1.35) * scaleBoost * eSpread,
        oy: rnd(0.45, 1.55) * scaleBoost,
        ph: rnd(0, Math.PI * 2),
        sc: rnd(0.9, 1.65) * scaleBoost * eSize,
        spd: randSign() * rnd(3.2, 6.2),
      });
    }
    const starGeo = geos.snowCrystalGeo ?? geos.diamondGemGeo ?? geos.microOrbGeo;
    const starCount = Math.max(5, Math.min(14, Math.round(8 * eCount)));
    const stars: { mesh: THREE.Mesh; ang: number; r: number; oy: number; delay: number; sc: number }[] = [];
    for (let i = 0; i < starCount; i++) {
      const sm = new THREE.Mesh(starGeo, i % 2 === 0 ? starMat : popArcMat);
      sm.visible = false;
      group.add(sm);
      stars.push({
        mesh: sm,
        ang: (i / starCount) * Math.PI * 2 + rnd(-0.3, 0.3),
        r: rnd(1.0, 2.2) * scaleBoost * eSpread,
        oy: rnd(0.8, 2.2) * scaleBoost,
        delay: (i / starCount) * 0.42,
        sc: rnd(0.45, 0.85) * scaleBoost * eSize,
      });
    }
    const tumbleTracker = createForwardCasterTracker(ctx, {
      fallbackArrivalSec: 0.52,
      anticipationSec: 0,
      arriveProgress: 0.9,
    });
    let emitAcc = 0;
    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        tumbleTracker.step(age);
        const fade = p > 0.76 ? Math.max(0, 1 - (p - 0.76) / 0.24) : 1;
        const env = Math.sin(Math.min(1, p / 0.88) * Math.PI * 0.92);
        cloudOrbMats.setFade(fade);
        starMat.opacity = fade * 0.96;
        popArcMat.opacity = fade * 0.92;

        // Roll swirling brawl cloud 1:1 with the tumbling Pokémon, then puff open wide upon impact!
        const cx = tumbleTracker.pos.x;
        const cz = tumbleTracker.pos.z;
        const baseY = ctx.sampleGroundY(cx, cz);
        const radiusScale = tumbleTracker.arrived ? 1.0 : 0.45 + tumbleTracker.progress * 0.32;

        for (const cl of clouds) {
          cl.mesh.visible = fade > 0.04;
          const a = cl.ang + age * cl.spd;
          const wobble = 0.78 + 0.28 * Math.sin(age * 11 + cl.ph);
          cl.mesh.position.set(
            cx + Math.cos(a) * cl.r * wobble * radiusScale,
            baseY + cl.oy * (tumbleTracker.arrived ? 1.0 : 0.72) + Math.sin(age * 9 + cl.ph) * 0.32,
            cz + Math.sin(a) * cl.r * wobble * radiusScale,
          );
          cl.mesh.scale.setScalar(cl.sc * (tumbleTracker.arrived ? 0.5 + 0.6 * env : 0.58) * fade);
        }

        const postT = tumbleTracker.arrived
          ? Math.max(0, (age - tumbleTracker.arrivedAge) / Math.max(0.25, duration - tumbleTracker.arrivedAge))
          : 0;
        for (const st of stars) {
          const sp = tumbleTracker.arrived ? (postT - st.delay * 0.65) / 0.52 : -1;
          if (sp >= 0 && sp <= 1) {
            const pop = Math.sin(sp * Math.PI);
            st.mesh.visible = true;
            const rr = 0.45 + easeOutCubic(sp) * st.r;
            st.mesh.position.set(
              cx + Math.cos(st.ang) * rr,
              baseY + 0.65 + st.oy * pop,
              cz + Math.sin(st.ang) * rr,
            );
            st.mesh.rotation.set(age * 5, st.ang, age * 6);
            st.mesh.scale.setScalar(st.sc * pop);
          } else {
            st.mesh.visible = false;
          }
        }

        emitAcc += dt;
        if (p < 0.78 && emitAcc >= 0.07) {
          emitAcc = 0;
          if (tumbleTracker.arrived) ctx.addShake(0.2);
          particles.spawnBurst({
            x: cx + rnd(-0.9, 0.9) * scaleBoost * radiusScale,
            y: baseY + rnd(0.45, 1.15),
            z: cz + rnd(-0.9, 0.9) * scaleBoost * radiusScale,
            kind: pKind,
            count: 6,
            speedMin: 3.0,
            speedMax: 8.5,
            upBias: 2.8,
            spread: 1.5,
            radiusMin: 0.09,
            radiusMax: 0.17,
            lifeMin: 0.55,
            lifeMax: 1.25,
            palette: [0xffffff, 0xffe066, colBright, colMid],
          });
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(cx, baseY + 1.5, cz);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.4 * scaleBoost;
        }
      },
    };
  }

  // J5. ACID MIST / DRAGON BREATH / LAVA PLUME / SMOG (`acid_mist`)
  //     Boiling 3D PIXEL_PUFF breath/fume plume erupting from muzzle -> target + glossy bubbling droplets!
  if (sub === 'acid_mist') {
    const isDirectionalBreath =
      idLowJ === 'dragon_breath' || idLowJ === 'frost_breath' || idLowJ === 'acid' || idLowJ === 'acid_spray' || idLowJ === 'belch';
    const breathOrbMats = createPixelOrbPaletteMats(
      ctx.makeBasicMat,
      ctx.makeLambertMat,
      0xffffff,
      colBright,
      colMid,
      colDeep,
    );
    const globMat = makeGlossyJ(colBright, colMid, 0.48, 136, 0xffffff, 0.94);
    const puffCount = Math.max(12, Math.min(28, Math.round(18 * eCount)));
    const puffs: {
      mesh: THREE.Mesh;
      u0: number;
      travelDur: number;
      swirlA: number;
      swirlSpd: number;
      spreadFrac: number;
      rise: number;
      sc: number;
    }[] = [];
    for (let i = 0; i < puffCount; i++) {
      const mat = i % 4 === 0 ? breathOrbMats.coreMat : i % 3 === 0 ? breathOrbMats.deepMat : breathOrbMats.midMat;
      const pm = new THREE.Mesh(geos.microOrbGeo, mat);
      pm.visible = false;
      group.add(pm);
      puffs.push({
        mesh: pm,
        u0: i / puffCount,
        travelDur: rnd(0.46, 0.68),
        swirlA: i * 2.39996,
        swirlSpd: randSign() * rnd(4.2, 8.2),
        spreadFrac: rnd(0.25, 1.0),
        rise: rnd(0.55, 1.85) * scaleBoost,
        sc: rnd(0.75, 1.48) * scaleBoost * eSize,
      });
    }
    const globCount = Math.max(5, Math.min(14, Math.round(8 * eCount)));
    const globs: { mesh: THREE.Mesh; u0: number; lat: number; arcH: number; sc: number }[] = [];
    for (let i = 0; i < globCount; i++) {
      const gm = new THREE.Mesh(geos.microOrbGeo, globMat);
      gm.visible = false;
      group.add(gm);
      globs.push({
        mesh: gm,
        u0: (i / globCount) * 0.45,
        lat: rnd(-1.1, 1.1) * scaleBoost * eSpread,
        arcH: rnd(0.7, 1.8) * scaleBoost,
        sc: rnd(0.36, 0.68) * scaleBoost * eSize,
      });
    }
    let emitAcc = 0;
    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        const fade = p > 0.74 ? Math.max(0, 1 - (p - 0.74) / 0.26) : 1;
        breathOrbMats.setFade(fade);
        globMat.opacity = fade * 0.94;

        for (const pf of puffs) {
          if (isDirectionalBreath) {
            const rawPhase = age / pf.travelDur + pf.u0;
            const u = rawPhase - Math.floor(rawPhase);
            if (age < pf.u0 * 0.26 || fade <= 0.04) {
              pf.mesh.visible = false;
              continue;
            }
            pf.mesh.visible = true;
            const coneR = (0.14 + Math.pow(u, 1.15) * 1.35 * pf.spreadFrac) * scaleBoost * eSpread;
            const ang = pf.swirlA + age * pf.swirlSpd;
            const bx = THREE.MathUtils.lerp(muzzle.x, to.x, u);
            const bz = THREE.MathUtils.lerp(muzzle.z, to.z, u);
            const by = THREE.MathUtils.lerp(muzzle.y, groundAtTo + 0.75, u);
            pf.mesh.position.set(
              bx + perpX * Math.cos(ang) * coneR,
              Math.max(groundAtTo + 0.25, by + Math.sin(ang) * coneR * 0.65 + u * u * pf.rise * 0.45),
              bz + perpZ * Math.cos(ang) * coneR,
            );
            const scEnv = (0.45 + Math.sin(u * Math.PI) * 0.85) * pf.sc * fade;
            pf.mesh.scale.setScalar(scEnv);
          } else {
            // Billowing caustic fume / lava-plume eruption cloud around target!
            const ep = (p - pf.u0 * 0.34) / 0.72;
            if (ep >= 0 && ep <= 1) {
              const a = pf.swirlA + age * (pf.swirlSpd * 0.35);
              const rr = (0.3 + easeOutCubic(ep) * 1.75 * pf.spreadFrac) * scaleBoost * eSpread;
              pf.mesh.visible = true;
              pf.mesh.position.set(
                to.x + Math.cos(a) * rr,
                groundAtTo + 0.35 + ep * pf.rise,
                to.z + Math.sin(a) * rr,
              );
              pf.mesh.scale.setScalar(pf.sc * (0.48 + 0.75 * Math.sin(ep * Math.PI)) * fade);
            } else {
              pf.mesh.visible = false;
            }
          }
        }

        for (const gl of globs) {
          const gp = (p - gl.u0) / 0.5;
          if (gp >= 0 && gp <= 1) {
            gl.mesh.visible = true;
            if (isDirectionalBreath) {
              gl.mesh.position.lerpVectors(muzzle, to, gp);
              gl.mesh.position.x += perpX * gl.lat * gp;
              gl.mesh.position.z += perpZ * gl.lat * gp;
              gl.mesh.position.y = Math.max(gl.mesh.position.y, groundAtTo + 0.35) + Math.sin(gp * Math.PI) * gl.arcH * 0.6;
            } else {
              const a = gl.u0 * 14 + age * 2.2;
              gl.mesh.position.set(
                to.x + Math.cos(a) * Math.abs(gl.lat) * gp,
                groundAtTo + 0.3 + Math.sin(gp * Math.PI) * gl.arcH,
                to.z + Math.sin(a) * Math.abs(gl.lat) * gp,
              );
            }
            gl.mesh.scale.setScalar(gl.sc * Math.sin(gp * Math.PI));
          } else {
            gl.mesh.visible = false;
          }
        }

        emitAcc += dt;
        if (p < 0.82 && emitAcc >= 0.06) {
          emitAcc = 0;
          particles.spawnBurst({
            x: to.x + rnd(-1.4, 1.4) * scaleBoost,
            y: groundAtTo + rnd(0.45, 1.25),
            z: to.z + rnd(-1.4, 1.4) * scaleBoost,
            kind: pKind,
            count: 6,
            speedMin: 2.0,
            speedMax: 6.2,
            upBias: 3.0,
            spread: 1.4,
            radiusMin: 0.09,
            radiusMax: 0.18,
            lifeMin: 0.85,
            lifeMax: 1.75,
            palette: [0xffffff, colBright, colMid, colDeep],
          });
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.6, to.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.6 * scaleBoost;
        }
      },
    };
  }

  // J6. PETAL STORM & POLLEN BURST (`bleakwind_storm`, `springtide_storm`, `petal_blizzard`, `petal_dance`, `diamond_storm`, `powder_snow`, `magical_leaf`, `pollen_puff`, `silver_wind`, `flower_trick`, `seed_flare`)
  //     Bespoke sculpted 3D geometry per move theme: Autumn Withered-Leaf Gale Funnel (`bleakwind_storm`) / Sakura Spring Gale (`springtide_storm`) /
  //     3D Diamonds (`diamond_storm`) / 3D Snowflakes (`powder_snow`) / Cupped 3D Petals & Leaves / Glowing 3D Pollen Orbs!
  const isDiamondStorm = idLowJ === 'diamond_storm';
  const isSnowStorm = idLowJ === 'powder_snow';
  const isBleakwind = idLowJ === 'bleakwind_storm';
  const isSpringtide = idLowJ === 'springtide_storm';
  const isGaleLeafStorm = isBleakwind || isSpringtide;
  const isPollen = sub === 'pollen_burst';
  const itemGeo = isDiamondStorm
    ? (geos.diamondGemGeo ?? geos.spikeGeo)
    : isSnowStorm
      ? (geos.snowCrystalGeo ?? geos.diamondGemGeo ?? geos.spikeGeo)
      : (geos.sculptedPetalGeo ?? geos.crescentSlashGeo);
  const itemMatA = isDiamondStorm && ctx.makeCrystalBarrierMat
    ? ctx.makeCrystalBarrierMat({
        variant: 1,
        coreHex: 0xffffff,
        midHex: 0xfbcfe8,
        deepHex: 0xec4899,
        additive: false,
        opacity: 0.95,
      })
    : isBleakwind
      ? makeGlossyJ(0xea580c, 0x9a3412, 0.24, 78, 0xfef3c7, 0.98)
      : makeGlossyJ(colBright, colMid, 0.36, isDiamondStorm || isSnowStorm ? 155 : 92, 0xffffff, 0.96);
  const itemMatB = makeGlossyJ(
    isDiamondStorm ? 0xffffff : isSnowStorm ? 0xe0f7ff : isBleakwind ? 0xd97706 : colMid,
    isBleakwind ? 0x78350f : colBright,
    isBleakwind ? 0.22 : 0.42,
    isDiamondStorm || isSnowStorm ? 160 : 88,
    0xffffff,
    0.95,
  );
  const itemMatC = isBleakwind
    ? makeGlossyJ(0x7c2d12, 0x451a03, 0.16, 60, 0xfde68a, 0.98)
    : null;
  const galeRibbonMat = isGaleLeafStorm
    ? makeLitEnergyJ(isBleakwind ? 0x5eead4 : 0xfbcfe8, 0.86, false, isBleakwind ? 0x0f766e : 0xf472b6, 0.52)
    : null;
  const galeRibbons: { geo: THREE.BufferGeometry; mesh: THREE.Mesh; pts: THREE.Vector3[]; rads: number[]; phase: number }[] = [];
  if (isGaleLeafStorm && galeRibbonMat) {
    for (let i = 0; i < 3; i++) {
      const geo = ctx.allocBoltGeo(18, 4);
      const mesh = new THREE.Mesh(geo, galeRibbonMat);
      group.add(mesh);
      galeRibbons.push({
        geo,
        mesh,
        pts: Array.from({ length: 18 }, () => new THREE.Vector3()),
        rads: new Array<number>(18).fill(0.08),
        phase: (i / 3) * Math.PI * 2,
      });
    }
  }
  const coreOrbMatsJ = createPixelOrbPaletteMats(
    ctx.makeBasicMat,
    ctx.makeLambertMat,
    0xffffff,
    colBright,
    colMid,
    colDeep,
  );
  const centerCore = isPollen || idLowJ === 'seed_flare' || idLowJ === 'flower_trick'
    ? new THREE.Mesh(geos.microOrbGeo, coreOrbMatsJ.coreMat)
    : null;
  if (centerCore) group.add(centerCore);

  const baseItemCount = isBleakwind ? 32 : isSpringtide ? 28 : isDiamondStorm ? 18 : isSnowStorm ? 18 : isPollen ? 16 : 26;
  const itemCount = Math.max(6, Math.min(36, Math.round(baseItemCount * eCount)));
  const items: {
    mesh: THREE.Mesh;
    ang0: number;
    rMin: number;
    rMax: number;
    h0: number;
    h1: number;
    spin: number;
    tumbleX: number;
    tumbleZ: number;
    delay: number;
    sc: number;
  }[] = [];
  for (let i = 0; i < itemCount; i++) {
    const matPick = itemMatC && i % 3 === 2 ? itemMatC : i % 2 === 0 ? itemMatA : itemMatB;
    const mesh = new THREE.Mesh(itemGeo, matPick);
    mesh.visible = false;
    group.add(mesh);
    items.push({
      mesh,
      ang0: (i / itemCount) * Math.PI * 2 + rnd(-0.25, 0.25),
      rMin: (isGaleLeafStorm ? rnd(0.45, 1.1) : rnd(0.35, 0.9)) * scaleBoost * eSpread,
      rMax: (isGaleLeafStorm ? rnd(1.85, 3.35) : rnd(1.4, 2.75)) * scaleBoost * eSpread,
      h0: rnd(0.18, 1.25) * scaleBoost,
      h1: (isGaleLeafStorm ? rnd(2.2, 4.4) : rnd(1.5, 3.2)) * scaleBoost,
      spin: (isGaleLeafStorm ? ctx.castSpinSign : randSign()) * rnd(3.6, 6.8),
      tumbleX: rnd(2.4, 6.2) * randSign(),
      tumbleZ: rnd(2.4, 6.2) * randSign(),
      delay: Math.min(0.36, (i / itemCount) * 0.28 * eSpread),
      sc: (isBleakwind ? rnd(0.48, 0.86) : isDiamondStorm ? rnd(0.42, 0.78) : isSnowStorm ? rnd(0.44, 0.82) : rnd(0.38, 0.72)) * scaleBoost * eSize,
    });
  }

  let emitAcc = 0;
  return {
    duration,
    lightIndex,
    update: (dt, age, p) => {
      const fade = p > 0.74 ? Math.max(0, 1 - (p - 0.74) / 0.26) : 1;
      if (isDiamondStorm && ctx.syncCrystalBarrierMat) {
        ctx.syncCrystalBarrierMat(itemMatA, age * 2.0, fade * 0.95, Math.min(1, p * 3.0), age * 1.6);
      } else if (itemMatA instanceof THREE.MeshPhongMaterial) {
        itemMatA.opacity = fade * 0.96;
      }
      itemMatB.opacity = fade * 0.94;
      if (itemMatC) itemMatC.opacity = fade * 0.98;
      if (galeRibbonMat) galeRibbonMat.opacity = fade * 0.82;
      coreOrbMatsJ.setFade(fade);

      // Sweeping freezing autumn / spring gale tornado wind ribbons (`bleakwind_storm` & `springtide_storm`)!
      if (galeRibbons.length > 0) {
        const galeGrow = easeOutCubic(Math.min(1, p / 0.28));
        const stormSweep = smooth01(Math.min(1, p * 1.55));
        const cx = THREE.MathUtils.lerp(muzzle.x, to.x, stormSweep);
        const cz = THREE.MathUtils.lerp(muzzle.z, to.z, stormSweep);
        const cGround = ctx.sampleGroundY(cx, cz);
        for (const gr of galeRibbons) {
          gr.mesh.visible = fade > 0.03;
          for (let k = 0; k < gr.pts.length; k++) {
            const u = (k / (gr.pts.length - 1)) * galeGrow;
            const ang = gr.phase + age * 7.8 * ctx.castSpinSign + u * Math.PI * 3.8 * ctx.castSpinSign;
            const rr = (0.65 + u * 2.35) * scaleBoost * eSpread;
            const yy = cGround + 0.16 + u * 4.2 * scaleBoost;
            gr.pts[k].set(cx + Math.cos(ang) * rr, yy, cz + Math.sin(ang) * rr);
            gr.rads[k] = (0.045 + Math.sin(u * Math.PI) * 0.11) * scaleBoost * eSize * fade;
          }
          ctx.updateBoltGeo(gr.geo, gr.pts, gr.rads, 4);
        }
      }

      if (centerCore) {
        const flight = isPollen ? smooth01(Math.min(1, p * 1.9)) : 1;
        centerCore.visible = fade > 0.04;
        if (isPollen) {
          centerCore.position.lerpVectors(muzzle, to, flight);
          centerCore.position.y = Math.max(centerCore.position.y, groundAtTo + 0.95) + Math.sin(flight * Math.PI) * 0.9;
        } else {
          centerCore.position.set(to.x, groundAtTo + 1.05 * scaleBoost, to.z);
        }
        centerCore.scale.setScalar((0.7 + Math.sin(p * Math.PI) * 0.75) * scaleBoost * fade);
      }

      const leafCenterSweep = isGaleLeafStorm ? smooth01(Math.min(1, p * 1.55)) : 1;
      const leafOriginX = isGaleLeafStorm ? THREE.MathUtils.lerp(muzzle.x, to.x, leafCenterSweep) : to.x;
      const leafOriginZ = isGaleLeafStorm ? THREE.MathUtils.lerp(muzzle.z, to.z, leafCenterSweep) : to.z;
      const leafBaseY = isGaleLeafStorm ? ctx.sampleGroundY(leafOriginX, leafOriginZ) : groundAtTo;

      for (const it of items) {
        const ep = (p - it.delay) / 0.68;
        if (ep >= 0 && ep <= 1) {
          const env = Math.sin(ep * Math.PI);
          it.mesh.visible = true;
          const a = it.ang0 + age * it.spin;
          const rr = THREE.MathUtils.lerp(it.rMin, it.rMax, easeOutCubic(ep));
          const cy = THREE.MathUtils.lerp(it.h0, it.h1, ep);
          it.mesh.position.set(leafOriginX + Math.cos(a) * rr, leafBaseY + cy, leafOriginZ + Math.sin(a) * rr);
          it.mesh.rotation.set(age * it.tumbleX, -a, age * it.tumbleZ);
          it.mesh.scale.setScalar(it.sc * (0.45 + 0.65 * env));
        } else {
          it.mesh.visible = false;
        }
      }

      emitAcc += dt;
      if (p < 0.82 && emitAcc >= 0.06) {
        emitAcc = 0;
        particles.spawnBurst({
          x: leafOriginX + rnd(-1.7, 1.7) * scaleBoost,
          y: leafBaseY + rnd(0.45, 1.5),
          z: leafOriginZ + rnd(-1.7, 1.7) * scaleBoost,
          kind: isSnowStorm ? PARTICLE_KIND.ICE : isDiamondStorm ? PARTICLE_KIND.ENERGY : isBleakwind || isSpringtide ? PARTICLE_KIND.LEAF : pKind,
          count: 6,
          speedMin: 2.0,
          speedMax: 6.4,
          upBias: 3.0,
          spread: 1.5,
          radiusMin: 0.08,
          radiusMax: 0.16,
          lifeMin: 0.85,
          lifeMax: 1.75,
          palette: isBleakwind
            ? [0xfde68a, 0xea580c, 0xd97706, 0x7c2d12, 0x5eead4]
            : isSpringtide
              ? [0xffffff, 0xfbcfe8, 0xf472b6, 0xec4899]
              : isDiamondStorm
                ? [0xffffff, 0xfbcfe8, 0xf472b6, 0xbae6fd]
                : isSnowStorm
                  ? [0xffffff, 0xe0f7ff, 0x7dd3fc]
                  : [0xffffff, colBright, colMid, colDeep],
        });
      }
      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.8, to.z);
        ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.8 * scaleBoost;
      }
    },
  };
}
