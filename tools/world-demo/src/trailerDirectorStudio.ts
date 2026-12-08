import * as THREE from 'three';
import { SURVIVOR_SKILLS, WATER_LEVEL_3D, type SurvivorSkillId } from '../../../src/data/survivorsTactics';
import { tagSceneCategory3D } from '../../../src/world3d/pixelStylePipeline3D';
import {
  createCinemaOpticsConfig,
  type CinemaGradePresetId,
  type CinemaOpticsConfig,
} from '../../../src/world3d/cinemaOpticsPost3D';
import {
  createDynamicSpriteShadowMesh,
  disposeDynamicSpriteShadowMesh,
  syncGlobalSpriteShadowEnvironment3D,
  updateDynamicSpriteShadow3D,
} from '../../../src/world3d/dynamicSpriteShadow3D';
import {
  getPmd8DirSheet,
  pickPmdDirIndex,
  samplePmd8DirFrame,
  type Pmd8DirSheet3D,
} from '../../../src/data/pmdSprites3D';
import { type CombatLabCastOptions, type CombatLabController } from './combatDestructionShowcase';
import {
  TRAILER_CRY_DEX_IDS,
  createTrailerAudioEngine,
  quantizeShotDurationToBeats,
} from './trailerAudioEngine';
import {
  ACTOR_CANONICAL_META,
  TRUE_FLYING_ACTOR_IDS,
  buildBattleScreenplay,
  evaluateActorTrack,
  evaluateCameraBeat,
  isActorVisibleAt,
  type ActorId,
  type ActorStance,
  type CinemaTransitionKind,
  type EvaluatedActorState,
  type EvaluatedCameraBeat,
  type ScreenplayLightingPresetId,
  type ScreenplayShot,
  type ShotCaptureTimeline,
  type SkillEventImpactFx,
  type SummonThrowEvent,
} from './trailerScreenplay';
import {
  computeUltimateCutInPose3D,
  createWorldTerrainHeightSampler,
  findContinuousPursuitCorridor3D,
  solveUnobstructedCamera3D,
  type ContinuousPursuitCorridorResult,
  type SolveUnobstructedCameraResult,
  type TerrainHeightSampler3D,
} from './trailerCameraSolver';
import {
  createTrailerCinemaFxOverlay,
  drawCinemaOverlay2D,
} from './trailerCinemaFxOverlay';

export type TrailerLightingPresetId = 'auto' | ScreenplayLightingPresetId;

export type TrailerCameraPresetId = 'free' | 'wide_battle' | 'orbit' | 'closeup' | 'dutch_action' | 'aerial_reveal';

export type BattleShotSpec = ScreenplayShot;

export interface TrailerCameraOverride {
  position: THREE.Vector3;
  lookAt: THREE.Vector3;
  fov: number;
  rollZ: number;
}

export interface TrailerLightingOverride {
  sunIntensity: number;
  sunColorHex: number;
  sunDir: readonly [number, number, number];
  ambientIntensity: number;
  skyColorHex: number;
  skyMidHex: number;
  skyHorizonHex: number;
  fogColorHex: number;
  fogNear: number;
  fogFar: number;
  cloudCover: number;
  cloudDarkness: number;
  windStretch: number;
  daylightFactor: number;
  groundLightScale: number;
  lampGlow: number;
  flashBoost: number;
  spriteEnvTintHex: number;
  spriteEnvTintMix: number;
}

export interface TrailerHeroOverride {
  visible?: boolean;
  x: number;
  y: number;
  z: number;
  moveX: number;
  moveZ: number;
}

export interface TrailerDirectorFrame {
  active: boolean;
  cleanStage: boolean;
  timeScale: number;
  cameraOverride: TrailerCameraOverride | null;
  lightingOverride: TrailerLightingOverride | null;
  heroOverride: TrailerHeroOverride | null;
  cinemaOptics: CinemaOpticsConfig | null;
}

export interface TrailerDirectorStudioHandle {
  open: (opts?: { autoplayReel?: boolean }) => void;
  close: () => void;
  isOpen: () => boolean;
  isCleanStage: () => boolean;
  isDockCollapsed: () => boolean;
  isRecording: () => boolean;
  isOfflineRendering: () => boolean;
  playFullReel: (recordAndDownload?: boolean) => void;
  playSingleShot: (shotIndex: number) => void;
  startOfflineRender60fps: () => Promise<void>;
  notifyManualSkillCast: (skillId: SurvivorSkillId) => void;
  tick: (
    rawDt: number,
    nowSec: number,
    combatLab: CombatLabController | null,
    heroPos: THREE.Vector3,
    camera: THREE.PerspectiveCamera,
    modelScale: number,
    ultraOptics?: boolean,
  ) => TrailerDirectorFrame;
  afterRender: (webglCanvas: HTMLCanvasElement) => void;
  dispose: () => void;
}

export type StagePmdActorId = Exclude<ActorId, 'red'>;

const ALL_ACTOR_IDS: readonly ActorId[] = [
  'red',
  'pikachu',
  'charizard',
  'venusaur',
  'rayquaza',
  'eevee',
  'bulbasaur',
  'snorlax',
  'altaria',
  'psyduck',
  'butterfree',
];

export const STAGE_PMD_ACTOR_IDS: readonly StagePmdActorId[] = [
  'pikachu',
  'charizard',
  'venusaur',
  'rayquaza',
  'eevee',
  'bulbasaur',
  'snorlax',
  'altaria',
  'psyduck',
  'butterfree',
];

export interface StageActorVisualMetric {
  canonicalScale: number;
  inkFillWidth: number;
  inkFillHeight: number;
  scaleCompensation: number;
  renderScale: number;
  visibleWidthMeters: number;
  visibleHeightMeters: number;
  shadowFootprintX: number;
  shadowFootprintZ: number;
  isAirborneSprite: boolean;
  pmdSheetFile: string;
}

const TRUE_FLYING_SET: ReadonlySet<ActorId> = new Set(TRUE_FLYING_ACTOR_IDS);

function buildVisualMetric(
  id: StagePmdActorId,
  inkFillWidth: number,
  inkFillHeight: number,
  scaleCompensation: number,
  shadowFootprintX: number,
  shadowFootprintZ: number,
  pmdSheetFile: string,
): StageActorVisualMetric {
  const canonicalScale = ACTOR_CANONICAL_META[id].scale;
  const renderScale = Number((canonicalScale * scaleCompensation).toFixed(3));
  return {
    canonicalScale,
    inkFillWidth,
    inkFillHeight,
    scaleCompensation,
    renderScale,
    visibleWidthMeters: Number((renderScale * inkFillWidth).toFixed(3)),
    visibleHeightMeters: Number((renderScale * inkFillHeight).toFixed(3)),
    shadowFootprintX,
    shadowFootprintZ,
    isAirborneSprite: TRUE_FLYING_SET.has(id),
    pmdSheetFile,
  };
}

/**
 * Exact PMD sprite-sheet ink-fill compensated render scales & ground contact-shadow footprints
 * (measured directly from `public/sprites/pmd/` normalized through `pmdSprites3D.ts`):
 * - `charizard` (`6-fly.png`, wide horizontal wingspan, 0.63 vertical fill) is calibrated to `6.15m`
 *   (`visibleHeightMeters: 3.875m`, `visibleWidthMeters: 4.367m`) — proud and heroic alongside Venusaur
 *   (`4.013m` tall / `4.330m` wide) while staying clearly sleeker than colossal `12.5m` Rayquaza (`10.125m`)!
 * - `altaria` (`334-walk.png`, authentic cloud-wing flight, 0.51 vertical fill) is compensated 1.36x -> 5.168m quad
 *   so it soars with lush cloud wings across the golden morning meadow!
 */
export const STAGE_ACTOR_VISUAL_METRICS: Record<StagePmdActorId, StageActorVisualMetric> = {
  pikachu: buildVisualMetric('pikachu', 0.69, 0.78, 1.05, 1.72, 1.32, '/sprites/pmd/25-walk.png'),
  charizard: buildVisualMetric('charizard', 0.71, 0.63, 6.15 / 4.81, 4.3, 2.9, '/sprites/pmd/6-fly.png'),
  venusaur: buildVisualMetric('venusaur', 0.82, 0.76, 1.0, 4.68, 3.45, '/sprites/pmd/3-walk.png'),
  rayquaza: buildVisualMetric('rayquaza', 0.67, 0.81, 1.0, 7.8, 5.2, '/sprites/pmd/384-walk.png'),
  eevee: buildVisualMetric('eevee', 0.68, 0.67, 1.16, 1.82, 1.38, '/sprites/pmd/133-walk.png'),
  bulbasaur: buildVisualMetric('bulbasaur', 0.75, 0.73, 1.1, 2.12, 1.62, '/sprites/pmd/1-walk.png'),
  snorlax: buildVisualMetric('snorlax', 0.63, 0.79, 1.0, 4.78, 3.65, '/sprites/pmd/143-walk.png'),
  altaria: buildVisualMetric('altaria', 0.67, 0.51, 1.36, 3.3, 2.3, '/sprites/pmd/334-walk.png'),
  psyduck: buildVisualMetric('psyduck', 0.67, 0.81, 1.04, 2.04, 1.56, '/sprites/pmd/54-walk.png'),
  butterfree: buildVisualMetric('butterfree', 0.65, 0.7, 1.12, 2.0, 1.5, '/sprites/pmd/12-walk.png'),
};

export interface StageActorHandle {
  id: StagePmdActorId;
  root: THREE.Group;
  sprite: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  shadow: THREE.Mesh;
  contactShadow: THREE.Mesh;
  contactShadowMat: THREE.MeshBasicMaterial;
  pmdSheet?: Pmd8DirSheet3D;
  baseScale: number;
  hitFlash: number;
  rimTintHex: number;
  rimTintStrength: number;
  setVisible: (v: boolean) => void;
  updatePose: (opts: {
    camPos: THREE.Vector3;
    nowSec: number;
    faceX: number;
    faceZ: number;
    animTime: number;
    bobAmp?: number;
    tiltZ?: number;
    stretchY?: number;
    scaleXMult?: number;
    scaleYMult?: number;
    scaleMult?: number;
    allowAbsorbRim?: boolean;
    groundY: number;
    terrainNormal?: THREE.Vector3;
    modelScale?: number;
    envTintHex?: number;
    envTintMix?: number;
  }) => void;
  dispose: () => void;
}

/** Strict ceiling on elemental rim-light exposure so pixel outlines & yellow Pikachu faces never blow out. */
export const MAX_SPRITE_RIM_STRENGTH = 0.3;

/** Strict ceiling on transient impact-flash additive bloom so HDR beams shine without washing out sprites. */
export const MAX_IMPACT_BLOOM_BOOST = 0.16;

export interface TrailerCryCueSpec {
  at: number;
  dexId: string;
  volume?: number;
  playbackRate?: number;
}

/**
 * Pure narrative Pokémon cry cue schedule mapped to exact `ScreenplayShot.id` strings so
 * Shots 1–7 fire authentic `/cries/<dexId>.mp3` audio cleanly via `masterGain` (speakers + WebM)!
 */
export function getTrailerCryCuesForShot(shotId: string): readonly TrailerCryCueSpec[] {
  switch (shotId) {
    case 'shot01_peaceful_valley_prelude':
      return [{ at: 2.45, dexId: '384', playbackRate: 0.9, volume: 0.55 }];
    case 'shot02_meteor_rescue_closeup':
      return [
        { at: 0.55, dexId: '384', playbackRate: 0.9, volume: 0.52 },
        { at: 2.25, dexId: '1', volume: 0.45 },
      ];
    case 'shot03_hero_lure_and_escape':
      return [{ at: 1.15, dexId: '25', volume: 0.48 }];
    case 'shot04_ambush_counterattack_clash':
      return [
        { at: 1.15, dexId: '6', volume: 0.44 },
        { at: 1.27, dexId: '3', volume: 0.44 },
      ];
    case 'shot05_flare_blitz_pursuit_clash':
      return [{ at: 2.05, dexId: '6', volume: 0.48 }];
    case 'shot06_solar_beam_guard_break':
      return [{ at: 2.15, dexId: '3', volume: 0.48 }];
    case 'shot07_thunderbolt_finisher':
      return [{ at: 2.1, dexId: '25', volume: 0.5 }];
    default:
      return [];
  }
}

export interface KineticStanceMotion {
  hopY: number;
  shudderX: number;
  scaleXMult: number;
  scaleYMult: number;
  extraTiltZ: number;
  emitFootDust: boolean;
}

/**
 * Pure HD-2D kinetic sprite stance solver giving every actor tactile weight, bounce,
 * anticipation crouch-squash, dash stretch, impact recoil shudder, and wing-beat hover bob!
 */
export function computeKineticStanceMotion(opts: {
  stance: ActorStance;
  animTime: number;
  isAerial: boolean;
  speed: number;
  baseScale: number;
  modelScale: number;
}): KineticStanceMotion {
  const { stance, animTime, isAerial, speed, baseScale, modelScale: s } = opts;
  switch (stance) {
    case 'sprint':
    case 'evacuate':
    case 'evade':
      if (!isAerial && speed > 0.35) {
        const phase = animTime * 11.5 + baseScale * 0.4;
        return {
          hopY: Math.abs(Math.sin(phase)) * 0.24 * s,
          shudderX: 0,
          scaleXMult: 1.0,
          scaleYMult: 1.0 + Math.abs(Math.sin(phase)) * 0.04,
          extraTiltZ: Math.sin(phase) * 0.045,
          emitFootDust: true,
        };
      }
      return {
        hopY: isAerial ? Math.sin(animTime * 5.2 + baseScale * 0.7) * 0.16 * s : 0,
        shudderX: 0,
        scaleXMult: 1.0,
        scaleYMult: 1.0,
        extraTiltZ: isAerial ? Math.sin(animTime * 2.6 + baseScale) * 0.035 : 0,
        emitFootDust: false,
      };
    case 'windup':
      return {
        hopY: isAerial ? Math.sin(animTime * 5.2 + baseScale * 0.7) * 0.12 * s : 0,
        shudderX: 0,
        scaleXMult: 1.1,
        scaleYMult: 0.9,
        extraTiltZ: 0,
        emitFootDust: false,
      };
    case 'strike_dash':
      return {
        hopY: isAerial ? Math.sin(animTime * 6.0 + baseScale * 0.7) * 0.14 * s : 0.08 * s,
        shudderX: 0,
        scaleXMult: 0.92,
        scaleYMult: 1.12,
        extraTiltZ: 0,
        emitFootDust: !isAerial,
      };
    case 'stagger':
      return {
        hopY: 0,
        shudderX: Math.sin(animTime * 48 + baseScale) * 0.14 * s,
        scaleXMult: 1.04,
        scaleYMult: 0.96,
        extraTiltZ: Math.sin(animTime * 38 + baseScale) * 0.085,
        emitFootDust: false,
      };
    case 'celebrate':
      if (!isAerial) {
        const cyc = (animTime * 2.1 + baseScale * 0.13) % 1;
        const hopEnv =
          cyc < 0.34
            ? Math.sin((cyc / 0.34) * Math.PI)
            : cyc < 0.64
              ? Math.sin(((cyc - 0.34) / 0.3) * Math.PI) * 0.74
              : 0;
        return {
          hopY: hopEnv * 0.34 * s,
          shudderX: 0,
          scaleXMult: 1.0 - hopEnv * 0.04,
          scaleYMult: 1.0 + hopEnv * 0.08,
          extraTiltZ: 0,
          emitFootDust: false,
        };
      }
      return {
        hopY: Math.sin(animTime * 5.6 + baseScale * 0.7) * 0.18 * s,
        shudderX: 0,
        scaleXMult: 1.0,
        scaleYMult: 1.0,
        extraTiltZ: Math.sin(animTime * 3.0 + baseScale) * 0.04,
        emitFootDust: false,
      };
    case 'fly_strafe':
    case 'swoop_dive':
      return {
        hopY: Math.sin(animTime * 5.2 + baseScale * 0.7) * 0.16 * s,
        shudderX: 0,
        scaleXMult: 1.0,
        scaleYMult: 1.0,
        extraTiltZ: Math.sin(animTime * 2.6 + baseScale) * 0.038,
        emitFootDust: false,
      };
    default:
      return {
        hopY: isAerial ? Math.sin(animTime * 4.8 + baseScale * 0.7) * 0.14 * s : 0,
        shudderX: 0,
        scaleXMult: 1.0,
        scaleYMult: 1.0,
        extraTiltZ: 0,
        emitFootDust: false,
      };
  }
}

interface ScheduledCue {
  at: number;
  fired: boolean;
  run: () => void;
}

interface BossBannerState {
  alpha: number;
  slide01: number;
  eyebrow: string;
  titleZh: string;
  subEn: string;
}

interface CinemaTransitionState {
  kind: CinemaTransitionKind;
  phase: 'in' | 'hold' | 'out';
  t: number;
  accentHex: string;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - (1 - c) * (1 - c) * (1 - c);
}

/**
 * Pure helper returning the 8-shot single-world continuous pursuit screenplay.
 * Preserved under `buildHd2dMontageShots` for backward compatibility with existing callers/tests.
 */
export function buildHd2dMontageShots(): ScreenplayShot[] {
  return buildBattleScreenplay();
}

export const TRAILER_STAGE_CLEARING = { dx: 1.0, dz: 0.5, radius: 24.5 } as const;

/** Local offset inside Shot 8 where subdued Rayquaza is absorbed & the Pokéball lands/wobbles. */
export const CAPTURE_BALL_REST_OFFSET: readonly [number, number] = [2.6, -1.2];

/**
 * Resolves ONE single unbroken `reelBaseOrigin` around `(originX, originZ)` where EVERY shot's
 * `pursuitOffset` along the continuous 8-shot trail stays on dry, rolling walkable ground —
 * ZERO `rerollWorld` stutter and ZERO disconnected per-shot amphitheater jumps!
 */
export function resolveContinuousTrailOrigin3D(opts: {
  originX: number;
  originZ: number;
  shots: readonly ScreenplayShot[];
  getTerrainHeight: TerrainHeightSampler3D;
}): ContinuousPursuitCorridorResult {
  return findContinuousPursuitCorridor3D({
    originX: opts.originX,
    originZ: opts.originZ,
    searchRadius: 40,
    step: 6,
    waypoints: opts.shots.map((s) => s.pursuitOffset),
    waterLevel: WATER_LEVEL_3D,
    terrainHeight: opts.getTerrainHeight,
  });
}

/**
 * Computes a shot's exact continuous world anchor directly from the single `reelBaseOrigin`
 * plus the shot's `pursuitOffset` — guaranteeing physical continuity across shot cuts.
 */
export function getShotContinuousAnchorXZ(
  reelBaseOrigin: { x: number; z: number },
  pursuitOffset: readonly [number, number],
): { x: number; z: number } {
  return {
    x: reelBaseOrigin.x + pursuitOffset[0],
    z: reelBaseOrigin.z + pursuitOffset[1],
  };
}

/**
 * Resolves an actor's XZ facing vector from its evaluated screenplay state:
 * - explicit `faceTarget` (`ActorId` or `{ dx, dz }` vector) takes priority,
 * - otherwise follows analytical travel velocity `(vx, vz)`,
 * - otherwise preserves the actor's previous non-zero facing direction.
 */
export function resolveActorFacingVector(
  actorId: ActorId,
  state: EvaluatedActorState,
  livePositions: Partial<Record<ActorId, THREE.Vector3>>,
  fallbackFacing: { x: number; z: number },
): { x: number; z: number } {
  const ft = state.faceTarget;
  if (typeof ft === 'string') {
    const selfPos = livePositions[actorId];
    const targetPos = livePositions[ft];
    if (selfPos && targetPos) {
      const dx = targetPos.x - selfPos.x;
      const dz = targetPos.z - selfPos.z;
      const len = Math.hypot(dx, dz);
      if (len > 1e-3) return { x: dx / len, z: dz / len };
    }
  } else if (ft && typeof ft === 'object') {
    const len = Math.hypot(ft.dx, ft.dz);
    if (len > 1e-3) return { x: ft.dx / len, z: ft.dz / len };
  }

  const vLen = Math.hypot(state.vx, state.vz);
  if (vLen > 0.14) {
    return { x: state.vx / vLen, z: state.vz / vLen };
  }

  const fbLen = Math.hypot(fallbackFacing.x, fallbackFacing.z);
  if (fbLen > 1e-3) {
    return { x: fallbackFacing.x / fbLen, z: fallbackFacing.z / fbLen };
  }
  return { x: 1, z: 0 };
}

/**
 * Computes the unobstructed 3D camera pose for an evaluated screenplay `CameraBeat`:
 * - Ultimate skill cut-ins (`closeup_ultimate`) & punched hero-rescue cut-ins (`closeup_rescue` + `cameraPunch`)
 *   route through `computeUltimateCutInPose3D` (low heroic angle, whip-zoom FOV curve, Dutch tilt roll ramp,
 *   tight caster-locked shallow DoF, and 100% terrain anti-occlusion).
 * - Wide tactical, crane, and non-punched close-up beats route through `solveUnobstructedCamera3D`.
 */
export function resolveDirectorBeatCamera3D(opts: {
  evalBeat: EvaluatedCameraBeat;
  anchorWorld: THREE.Vector3;
  actorWorldPos: Partial<Record<ActorId, THREE.Vector3>>;
  getWorldTerrainHeight: TerrainHeightSampler3D;
  modelScale: number;
  preferredAzimuthDeg?: number;
  outCamPos?: THREE.Vector3;
  outLookAt?: THREE.Vector3;
}): {
  solved: SolveUnobstructedCameraResult;
  isCloseUp: boolean;
  usedUltimateCutInPose: boolean;
  fov: number;
  rollZ: number;
  dofBoost?: number;
  focusRange?: number;
  focusDistOverride?: number;
  letterboxBoost: number;
} {
  const { evalBeat, anchorWorld, actorWorldPos, getWorldTerrainHeight, modelScale, preferredAzimuthDeg } = opts;
  const s = Math.max(1e-4, modelScale);
  const beat = evalBeat.beat;
  const outCam = opts.outCamPos ?? new THREE.Vector3();
  const outLook = opts.outLookAt ?? new THREE.Vector3();

  const useUltimateCutInPose =
    Boolean(beat.focusActor) &&
    (beat.framing === 'closeup_ultimate' ||
      (beat.framing === 'closeup_rescue' && Boolean(beat.cameraPunch)));

  if (useUltimateCutInPose && beat.focusActor) {
    const casterId = beat.focusActor;
    const casterPos = actorWorldPos[casterId] ?? anchorWorld;
    const targetId: ActorId = casterId === 'rayquaza' ? 'eevee' : 'rayquaza';
    const targetPos = actorWorldPos[targetId] ?? anchorWorld;
    const casterMeta = ACTOR_CANONICAL_META[casterId];
    const casterHeight =
      casterId === 'red'
        ? casterMeta.scale
        : Math.max(casterMeta.scale, STAGE_ACTOR_VISUAL_METRICS[casterId].renderScale * 0.78);
    const rollDeg = beat.cameraPunch?.rollDeg;
    const sideSign: 1 | -1 = (rollDeg ?? -1) >= 0 ? -1 : 1;

    const isRescueCutIn = beat.framing === 'closeup_rescue';
    const cutIn = computeUltimateCutInPose3D({
      casterPos,
      targetPos,
      progress01: evalBeat.u,
      getTerrainHeight: getWorldTerrainHeight,
      modelScale: s,
      casterHeight,
      sideSign,
      baseFov: Math.max(40, beat.fov + 4),
      fovPeak: beat.cameraPunch?.fovPeak ?? Math.min(31, beat.fov - 4),
      rollDeg,
      minDistMeters: beat.minDistMeters,
      maxDofBoost: isRescueCutIn ? 0.72 : undefined,
      preferredAzimuthDeg,
      outPosition: outCam,
      outLookAt: outLook,
    });

    const solved: SolveUnobstructedCameraResult = {
      position: cutIn.position,
      lookAt: cutIn.lookAt,
      occludedOriginally: cutIn.occludedOriginally,
      appliedLiftY: cutIn.appliedLiftY,
      appliedAzimuthDeg: cutIn.appliedAzimuthDeg,
      maxRayClearanceMargin: cutIn.maxRayClearanceMargin,
      appliedDistanceScale: 1.0,
      stillOccluded: cutIn.stillOccluded,
    };

    return {
      solved,
      isCloseUp: true,
      usedUltimateCutInPose: true,
      fov: cutIn.fov,
      rollZ: cutIn.rollZ,
      dofBoost: cutIn.dofBoost,
      focusRange: cutIn.focusRange,
      focusDistOverride: cutIn.focusDist,
      letterboxBoost: cutIn.letterboxBoost * (beat.cameraPunch?.letterboxBoost ?? 0.3),
    };
  }

  const isCloseUp =
    beat.framing === 'closeup_rescue' ||
    beat.framing === 'closeup_ultimate' ||
    beat.framing === 'medium_commander';

  if (beat.focusActor && evalBeat.closeUpOffset) {
    const focusPos = actorWorldPos[beat.focusActor] ?? anchorWorld;
    const [ox, oy, oz] = evalBeat.closeUpOffset;
    const [lx, ly, lz] = evalBeat.closeUpLookOffset ?? [0, 1.4, 0];
    const lookX = focusPos.x + lx * s;
    const lookZ = focusPos.z + lz * s;
    const lookGroundY = getWorldTerrainHeight(lookX, lookZ);
    const lookY = Math.max(focusPos.y + ly * s, lookGroundY + Math.max(0.55, ly * 0.7) * s);
    outCam.set(focusPos.x + ox * s, focusPos.y + oy * s, focusPos.z + oz * s);
    outLook.set(lookX, lookY, lookZ);
  } else {
    const [cx, cy, cz] = evalBeat.camOffset ?? [0, 15.0, 36.0];
    const [lx, ly, lz] = evalBeat.lookOffset ?? [0, 3.0, 0];
    const lookX = anchorWorld.x + lx * s;
    const lookZ = anchorWorld.z + lz * s;
    const lookGroundY = getWorldTerrainHeight(lookX, lookZ);
    const camX = anchorWorld.x + cx * s;
    const camZ = anchorWorld.z + cz * s;
    outLook.set(lookX, lookGroundY + ly * s, lookZ);
    outCam.set(camX, Math.max(anchorWorld.y, lookGroundY) + cy * s, camZ);
  }

  const solved = solveUnobstructedCamera3D({
    desiredPos: outCam,
    lookAt: outLook,
    getTerrainHeight: getWorldTerrainHeight,
    minCamGroundClearance: (isCloseUp ? 1.4 : 1.8) * s,
    rayClearance: (isCloseUp ? 0.85 : 1.05) * s,
    samples: 24,
    allowAzimuthSearch: true,
    maxLift: 16.0 * s,
    isCloseUp,
    preferredAzimuthDeg,
    outPosition: outCam,
    outLookAt: outLook,
  });

  return {
    solved,
    isCloseUp,
    usedUltimateCutInPose: false,
    fov: evalBeat.fov,
    rollZ: evalBeat.rollZ,
    dofBoost: beat.dofBoost,
    focusRange: beat.focusRange,
    letterboxBoost: 0,
  };
}

type LightingPresetSpec = Omit<TrailerLightingOverride, 'flashBoost'>;

const LIGHTING_PRESETS: Record<ScreenplayLightingPresetId, LightingPresetSpec> = {
  verdant_sun: {
    sunIntensity: 1.38,
    sunColorHex: 0xfff2d6,
    sunDir: [0.68, 0.54, -0.49],
    ambientIntensity: 1.2,
    skyColorHex: 0x428ef2,
    skyMidHex: 0x7bc2ff,
    skyHorizonHex: 0xd8f1ff,
    fogColorHex: 0xc5e4f8,
    fogNear: 78,
    fogFar: 660,
    cloudCover: 0.26,
    cloudDarkness: 0.02,
    windStretch: 0.14,
    daylightFactor: 0.98,
    groundLightScale: 1.06,
    lampGlow: 0.0,
    spriteEnvTintHex: 0xfff9eb,
    spriteEnvTintMix: 0.08,
  },
  dusk_amber: {
    sunIntensity: 1.08,
    sunColorHex: 0xffa65e,
    sunDir: [0.76, 0.34, -0.55],
    ambientIntensity: 0.78,
    skyColorHex: 0x1d1c42,
    skyMidHex: 0x563258,
    skyHorizonHex: 0xe27e58,
    fogColorHex: 0x7d4c5c,
    fogNear: 74,
    fogFar: 460,
    cloudCover: 0.54,
    cloudDarkness: 0.38,
    windStretch: 0.45,
    daylightFactor: 0.54,
    groundLightScale: 0.82,
    lampGlow: 0.65,
    spriteEnvTintHex: 0xffc999,
    spriteEnvTintMix: 0.2,
  },
  volcanic_dusk: {
    sunIntensity: 0.92,
    sunColorHex: 0xff8947,
    sunDir: [0.72, 0.36, -0.59],
    ambientIntensity: 0.66,
    skyColorHex: 0x161024,
    skyMidHex: 0x431e30,
    skyHorizonHex: 0xb24a36,
    fogColorHex: 0x562b33,
    fogNear: 64,
    fogFar: 420,
    cloudCover: 0.76,
    cloudDarkness: 0.68,
    windStretch: 0.62,
    daylightFactor: 0.42,
    groundLightScale: 0.7,
    lampGlow: 0.7,
    spriteEnvTintHex: 0xffb380,
    spriteEnvTintMix: 0.22,
  },
  storm_night: {
    sunIntensity: 0.56,
    sunColorHex: 0x8cc2ff,
    sunDir: [0.62, 0.52, -0.59],
    ambientIntensity: 0.58,
    skyColorHex: 0x0a1328,
    skyMidHex: 0x172b4f,
    skyHorizonHex: 0x2c446e,
    fogColorHex: 0x1d3152,
    fogNear: 62,
    fogFar: 460,
    cloudCover: 0.9,
    cloudDarkness: 0.84,
    windStretch: 0.92,
    daylightFactor: 0.34,
    groundLightScale: 0.64,
    lampGlow: 0.75,
    spriteEnvTintHex: 0x9fc2ff,
    spriteEnvTintMix: 0.22,
  },
  dawn_glory: {
    sunIntensity: 1.46,
    sunColorHex: 0xffe4a3,
    sunDir: [0.74, 0.38, -0.55],
    ambientIntensity: 1.24,
    skyColorHex: 0x458ef0,
    skyMidHex: 0x8bc6ff,
    skyHorizonHex: 0xffe9bf,
    fogColorHex: 0xe6e8da,
    fogNear: 78,
    fogFar: 660,
    cloudCover: 0.26,
    cloudDarkness: 0.02,
    windStretch: 0.14,
    daylightFactor: 0.98,
    groundLightScale: 1.09,
    lampGlow: 0.05,
    spriteEnvTintHex: 0xfff3d4,
    spriteEnvTintMix: 0.14,
  },
};

const _lerpColorA = new THREE.Color();
const _lerpColorB = new THREE.Color();

function lerpHexColor(hexA: number, hexB: number, t: number): number {
  return _lerpColorA.setHex(hexA).lerp(_lerpColorB.setHex(hexB), clamp01(t)).getHex();
}

function blendLightingPreset(a: LightingPresetSpec, b: LightingPresetSpec, t: number): LightingPresetSpec {
  const k = clamp01(t);
  if (k <= 1e-4) return a;
  if (k >= 1 - 1e-4) return b;
  return {
    sunIntensity: THREE.MathUtils.lerp(a.sunIntensity, b.sunIntensity, k),
    sunColorHex: lerpHexColor(a.sunColorHex, b.sunColorHex, k),
    sunDir: [
      THREE.MathUtils.lerp(a.sunDir[0], b.sunDir[0], k),
      THREE.MathUtils.lerp(a.sunDir[1], b.sunDir[1], k),
      THREE.MathUtils.lerp(a.sunDir[2], b.sunDir[2], k),
    ],
    ambientIntensity: THREE.MathUtils.lerp(a.ambientIntensity, b.ambientIntensity, k),
    skyColorHex: lerpHexColor(a.skyColorHex, b.skyColorHex, k),
    skyMidHex: lerpHexColor(a.skyMidHex, b.skyMidHex, k),
    skyHorizonHex: lerpHexColor(a.skyHorizonHex, b.skyHorizonHex, k),
    fogColorHex: lerpHexColor(a.fogColorHex, b.fogColorHex, k),
    fogNear: THREE.MathUtils.lerp(a.fogNear, b.fogNear, k),
    fogFar: THREE.MathUtils.lerp(a.fogFar, b.fogFar, k),
    cloudCover: THREE.MathUtils.lerp(a.cloudCover, b.cloudCover, k),
    cloudDarkness: THREE.MathUtils.lerp(a.cloudDarkness, b.cloudDarkness, k),
    windStretch: THREE.MathUtils.lerp(a.windStretch, b.windStretch, k),
    daylightFactor: THREE.MathUtils.lerp(a.daylightFactor, b.daylightFactor, k),
    groundLightScale: THREE.MathUtils.lerp(a.groundLightScale, b.groundLightScale, k),
    lampGlow: THREE.MathUtils.lerp(a.lampGlow, b.lampGlow, k),
    spriteEnvTintHex: lerpHexColor(a.spriteEnvTintHex, b.spriteEnvTintHex, k),
    spriteEnvTintMix: THREE.MathUtils.lerp(a.spriteEnvTintMix, b.spriteEnvTintMix, k),
  };
}

type StormElementFlashKind = 'fire' | 'solar' | 'electric';

function applyStormElementFlashToLighting(
  base: LightingPresetSpec,
  kind: StormElementFlashKind,
  intensity01: number,
): LightingPresetSpec {
  const k = clamp01(intensity01);
  if (k <= 0.005) return base;
  if (kind === 'fire') {
    return {
      ...base,
      sunIntensity: base.sunIntensity + 0.52 * k,
      sunColorHex: lerpHexColor(base.sunColorHex, 0xff922b, k * 0.72),
      ambientIntensity: base.ambientIntensity + 0.24 * k,
      skyHorizonHex: lerpHexColor(base.skyHorizonHex, 0xff9b54, k * 0.48),
      fogColorHex: lerpHexColor(base.fogColorHex, 0x8f4634, k * 0.42),
      groundLightScale: base.groundLightScale + 0.22 * k,
      spriteEnvTintHex: lerpHexColor(base.spriteEnvTintHex, 0xffc078, k * 0.45),
      spriteEnvTintMix: Math.min(0.28, base.spriteEnvTintMix + 0.06 * k),
    };
  }
  if (kind === 'solar') {
    return {
      ...base,
      sunIntensity: base.sunIntensity + 0.58 * k,
      sunColorHex: lerpHexColor(base.sunColorHex, 0xd8f5a2, k * 0.75),
      ambientIntensity: base.ambientIntensity + 0.28 * k,
      skyMidHex: lerpHexColor(base.skyMidHex, 0x37b24d, k * 0.32),
      skyHorizonHex: lerpHexColor(base.skyHorizonHex, 0x8ce99a, k * 0.54),
      fogColorHex: lerpHexColor(base.fogColorHex, 0x5c946e, k * 0.4),
      groundLightScale: base.groundLightScale + 0.28 * k,
      spriteEnvTintHex: lerpHexColor(base.spriteEnvTintHex, 0xd3f9d8, k * 0.42),
      spriteEnvTintMix: Math.min(0.26, base.spriteEnvTintMix + 0.05 * k),
    };
  }
  // Crisp high-contrast electric blue-white storm lightning flash illuminating silhouettes!
  return {
    ...base,
    sunIntensity: base.sunIntensity + 1.25 * k,
    sunColorHex: lerpHexColor(base.sunColorHex, 0xe7f5ff, k * 0.9),
    ambientIntensity: base.ambientIntensity + 0.62 * k,
    skyColorHex: lerpHexColor(base.skyColorHex, 0x4dabf7, k * 0.6),
    skyMidHex: lerpHexColor(base.skyMidHex, 0xa5d8ff, k * 0.72),
    skyHorizonHex: lerpHexColor(base.skyHorizonHex, 0xe7f5ff, k * 0.85),
    fogColorHex: lerpHexColor(base.fogColorHex, 0xa5d8ff, k * 0.65),
    groundLightScale: base.groundLightScale + 0.45 * k,
    daylightFactor: Math.min(1, base.daylightFactor + 0.48 * k),
    spriteEnvTintHex: lerpHexColor(base.spriteEnvTintHex, 0xe7f5ff, k * 0.4),
    spriteEnvTintMix: Math.min(0.26, base.spriteEnvTintMix + 0.04 * k),
  };
}

/** Crystal-Clear Translucent Emerald Protect Shield Dome (native translucent pass so heroes inside stay razor-sharp!) */
export function createProtectShieldDome(): {
  root: THREE.Group;
  trigger: (pos: THREE.Vector3, durSec: number, colorHex?: number) => void;
  tick: (dt: number, nowSec: number) => void;
  clear: () => void;
  dispose: () => void;
} {
  const root = new THREE.Group();
  root.visible = false;
  const domeGeo = new THREE.IcosahedronGeometry(3.2, 1);
  const innerMat = new THREE.MeshBasicMaterial({
    color: 0x51cf66,
    transparent: true,
    opacity: 0.18,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  const wireMat = new THREE.MeshBasicMaterial({
    color: 0xc3fae8,
    wireframe: true,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const ringGeo = new THREE.RingGeometry(2.85, 3.3, 28);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xd3f9d8,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const innerMesh = new THREE.Mesh(domeGeo, innerMat);
  const wireMesh = new THREE.Mesh(domeGeo, wireMat);
  const baseRing = new THREE.Mesh(ringGeo, ringMat);
  innerMesh.position.y = 1.6;
  wireMesh.position.y = 1.6;
  wireMesh.scale.setScalar(1.02);
  baseRing.position.y = 0.16;
  for (const m of [innerMesh, wireMesh, baseRing]) {
    m.userData.noGround = true;
    m.userData.pixelStyleAlwaysNative = true;
    tagSceneCategory3D(m, 'vfx');
  }
  root.add(innerMesh, wireMesh, baseRing);

  let active = false;
  let age = 0;
  let dur = 1.2;

  return {
    root,
    trigger: (pos, durSec, colorHex = 0x51cf66) => {
      active = true;
      age = 0;
      dur = Math.max(0.25, durSec);
      root.position.copy(pos);
      innerMat.color.setHex(colorHex);
      wireMat.color.setHex(0xc3fae8);
      root.visible = true;
    },
    tick: (dt, nowSec) => {
      if (!active) return;
      age += dt;
      if (age >= dur) {
        active = false;
        root.visible = false;
        return;
      }
      const u = age / dur;
      const pop = u < 0.14 ? easeOutCubic(u / 0.14) : 1.0;
      const fade = u > 0.72 ? clamp01((1 - u) / 0.28) : 1.0;
      const pulse = 1.0 + Math.sin(nowSec * 22) * 0.03;
      root.scale.setScalar(pop * pulse);
      wireMesh.rotation.y += dt * 0.95;
      innerMat.opacity = 0.19 * fade;
      wireMat.opacity = 0.78 * fade;
      ringMat.opacity = 0.72 * fade;
    },
    clear: () => {
      active = false;
      root.visible = false;
    },
    dispose: () => {
      domeGeo.dispose();
      ringGeo.dispose();
      innerMat.dispose();
      wireMat.dispose();
      ringMat.dispose();
    },
  };
}

/**
 * Real 3D Pixel-Crisp Pokéball Capture Prop (Shot 8 Finale):
 * - Parabolic throw arc from Red's hand to subdued Rayquaza
 * - Translucent layered crimson energy stream (bright inner core + soft outer aura + 3 rising capture rings)
 *   rendered via native translucent pass (`pixelStyleAlwaysNative = true`) — never a solid opaque pink cone!
 * - Ground drop bounce + 3 dramatic wobble tilts with crisp glossy red/white seam & pulsing crimson LED button
 * - GOTCHA gold click + 16 rising golden 3D star-burst sparks!
 */
export function createCapturePokeballRig(): {
  root: THREE.Group;
  update: (opts: {
    shotAge: number;
    simDt: number;
    timeline: ShotCaptureTimeline;
    redHandPos: THREE.Vector3;
    rayquazaPos: THREE.Vector3;
    restPos: THREE.Vector3;
    restGroundY: number;
    modelScale: number;
    onImpact?: () => void;
    onWobble?: (wobbleIndex: number) => void;
    onGotcha?: () => void;
  }) => {
    rayquazaAbsorbScale: number;
    rayquazaAbsorbTint: number;
    bannerPhase: 'none' | 'throw' | 'wobble' | 'gotcha';
    bannerProgress01: number;
  };
  reset: () => void;
  dispose: () => void;
} {
  const root = new THREE.Group();
  root.name = 'Trailer_Capture_Pokeball_Rig';
  root.visible = false;

  const ballRadius = 0.58;
  const ballPivot = new THREE.Group();
  const ballCenter = new THREE.Group();
  ballCenter.position.y = ballRadius;
  ballPivot.add(ballCenter);

  const topGeo = new THREE.SphereGeometry(ballRadius, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.47);
  const botGeo = new THREE.SphereGeometry(ballRadius, 18, 12, 0, Math.PI * 2, Math.PI * 0.53, Math.PI * 0.47);
  const bandGeo = new THREE.CylinderGeometry(ballRadius * 1.018, ballRadius * 1.018, ballRadius * 0.21, 20);
  const bezelGeo = new THREE.CylinderGeometry(ballRadius * 0.31, ballRadius * 0.31, ballRadius * 0.16, 16);
  bezelGeo.rotateX(Math.PI * 0.5);
  const ledGeo = new THREE.SphereGeometry(ballRadius * 0.2, 12, 10);
  const shadowGeo = new THREE.CircleGeometry(ballRadius * 1.32, 18);
  shadowGeo.rotateX(-Math.PI * 0.5);
  const beamCoreGeo = new THREE.CylinderGeometry(0.11, 0.72, 1.0, 14, 1, true);
  beamCoreGeo.translate(0, -0.5, 0);
  const beamAuraGeo = new THREE.CylinderGeometry(0.24, 1.85, 1.0, 16, 1, true);
  beamAuraGeo.translate(0, -0.5, 0);
  const beamRingGeo = new THREE.TorusGeometry(1.0, 0.055, 8, 24);
  beamRingGeo.rotateX(Math.PI * 0.5);
  const starGeo = new THREE.OctahedronGeometry(0.22, 0);

  const topMat = new THREE.MeshLambertMaterial({ color: 0xe03131, flatShading: true });
  const botMat = new THREE.MeshLambertMaterial({ color: 0xf8f9fa, flatShading: true });
  const bandMat = new THREE.MeshLambertMaterial({ color: 0x161822, flatShading: true });
  const ledMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x090b14,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const beamCoreMat = new THREE.MeshBasicMaterial({
    color: 0xffc2d1,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  const beamAuraMat = new THREE.MeshBasicMaterial({
    color: 0xff4d6d,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  const beamRingMats = [0, 1, 2].map(
    () =>
      new THREE.MeshBasicMaterial({
        color: 0xff8fa3,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
  );
  const starMat = new THREE.MeshBasicMaterial({
    color: 0xffe066,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const topMesh = new THREE.Mesh(topGeo, topMat);
  const botMesh = new THREE.Mesh(botGeo, botMat);
  const bandMesh = new THREE.Mesh(bandGeo, bandMat);
  const bezelMesh = new THREE.Mesh(bezelGeo, bandMat);
  bezelMesh.position.z = ballRadius * 0.94;
  const ledMesh = new THREE.Mesh(ledGeo, ledMat);
  ledMesh.position.z = ballRadius * 1.02;
  ballCenter.add(topMesh, botMesh, bandMesh, bezelMesh, ledMesh);

  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.userData.noGround = true;
  shadowMesh.userData.pixelStyleAlwaysNative = true;

  const beamGroup = new THREE.Group();
  beamGroup.visible = false;
  const beamCoreMesh = new THREE.Mesh(beamCoreGeo, beamCoreMat);
  const beamAuraMesh = new THREE.Mesh(beamAuraGeo, beamAuraMat);
  const beamRings = beamRingMats.map((m) => new THREE.Mesh(beamRingGeo, m));
  for (const m of [beamCoreMesh, beamAuraMesh, ...beamRings]) {
    m.userData.noGround = true;
    m.userData.pixelStyleAlwaysNative = true;
    tagSceneCategory3D(m, 'vfx');
  }
  beamGroup.add(beamCoreMesh, beamAuraMesh, ...beamRings);

  const starGroup = new THREE.Group();
  starGroup.visible = false;
  interface StarParticle {
    mesh: THREE.Mesh;
    vx: number;
    vy: number;
    vz: number;
    age: number;
    life: number;
  }
  const stars: StarParticle[] = [];
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(starGeo, starMat);
    m.userData.noGround = true;
    m.userData.pixelStyleAlwaysNative = true;
    tagSceneCategory3D(m, 'vfx');
    starGroup.add(m);
    stars.push({ mesh: m, vx: 0, vy: 0, vz: 0, age: 10, life: 1.0 });
  }

  for (const obj of [topMesh, botMesh, bandMesh, bezelMesh, ledMesh, shadowMesh]) {
    obj.userData.noGround = true;
    tagSceneCategory3D(obj, 'vfx');
  }

  root.add(ballPivot, shadowMesh, beamGroup, starGroup);

  let impactFired = false;
  let wobblesFired = [false, false, false];
  let gotchaFired = false;

  const launchStars = (origin: THREE.Vector3, s: number) => {
    starGroup.visible = true;
    starMat.opacity = 1.0;
    for (let i = 0; i < stars.length; i++) {
      const st = stars[i];
      const ang = (i / stars.length) * Math.PI * 2 + (i % 2) * 0.25;
      const spd = (2.4 + (i % 4) * 0.95) * s;
      st.mesh.position.set(origin.x, origin.y + ballRadius * s, origin.z);
      st.vx = Math.cos(ang) * spd;
      st.vy = (3.4 + (i % 3) * 1.4) * s;
      st.vz = Math.sin(ang) * spd;
      st.age = 0;
      st.life = 0.85 + (i % 3) * 0.22;
      st.mesh.visible = true;
    }
  };

  return {
    root,
    reset: () => {
      root.visible = false;
      beamGroup.visible = false;
      starGroup.visible = false;
      impactFired = false;
      wobblesFired = [false, false, false];
      gotchaFired = false;
      ballPivot.rotation.set(0, 0, 0);
      ballCenter.rotation.set(0, 0, 0);
      ledMat.color.setHex(0xffffff);
    },
    update: ({
      shotAge,
      simDt,
      timeline,
      redHandPos,
      rayquazaPos,
      restPos,
      restGroundY,
      modelScale: s,
      onImpact,
      onWobble,
      onGotcha,
    }) => {
      // Advance golden star-burst particles if active
      if (starGroup.visible) {
        let anyAlive = false;
        let maxAlpha = 0;
        for (const st of stars) {
          if (st.age >= st.life) {
            st.mesh.visible = false;
            continue;
          }
          st.age += simDt;
          const u = clamp01(st.age / st.life);
          if (u >= 1) {
            st.mesh.visible = false;
            continue;
          }
          anyAlive = true;
          st.mesh.position.x += st.vx * simDt;
          st.mesh.position.y += st.vy * simDt;
          st.mesh.position.z += st.vz * simDt;
          st.vy -= 5.8 * s * simDt;
          st.mesh.rotation.y += simDt * 7.5;
          st.mesh.rotation.x += simDt * 5.2;
          const sc = Math.max(0.01, (1 - u) * 1.45 * s);
          st.mesh.scale.setScalar(sc);
          maxAlpha = Math.max(maxAlpha, 1 - u);
        }
        starMat.opacity = maxAlpha;
        if (!anyAlive) starGroup.visible = false;
      }

      if (shotAge < timeline.throwAt) {
        root.visible = false;
        return {
          rayquazaAbsorbScale: 1.0,
          rayquazaAbsorbTint: 0,
          bannerPhase: 'none',
          bannerProgress01: 0,
        };
      }

      root.visible = true;
      ballPivot.scale.setScalar(s);
      beamGroup.visible = false;

      let rayquazaAbsorbScale = 1.0;
      let rayquazaAbsorbTint = 0;
      let bannerPhase: 'none' | 'throw' | 'wobble' | 'gotcha' = 'none';
      let bannerProgress01 = 0;

      if (shotAge < timeline.impactAt) {
        // Phase 1: Parabolic Pokéball throw arc from Red's hand to Rayquaza!
        const u = clamp01((shotAge - timeline.throwAt) / Math.max(0.1, timeline.impactAt - timeline.throwAt));
        const tx = restPos.x;
        const tz = restPos.z;
        const ty = restGroundY + 3.2 * s;
        const bx = THREE.MathUtils.lerp(redHandPos.x, tx, u);
        const bz = THREE.MathUtils.lerp(redHandPos.z, tz, u);
        const by = THREE.MathUtils.lerp(redHandPos.y, ty, u) + Math.sin(u * Math.PI) * 5.4 * s;
        ballPivot.position.set(bx, by, bz);
        ballPivot.rotation.set(0, Math.atan2(tx - redHandPos.x, tz - redHandPos.z), 0);
        ballCenter.rotation.set(u * Math.PI * 6, 0, 0);
        ledMat.color.setHex(0xfff3bf);
        shadowMesh.position.set(bx, restGroundY + 0.08 * s, bz);
        shadowMesh.scale.setScalar(Math.max(0.35, 1 - Math.sin(u * Math.PI) * 0.55) * s);
        bannerPhase = 'throw';
        bannerProgress01 = u;
      } else if (shotAge < timeline.absorbEndAt) {
        // Phase 2: Translucent layered crimson energy stream + 3 rising capture rings pulling Rayquaza into the Pokéball!
        if (!impactFired) {
          impactFired = true;
          onImpact?.();
        }
        const u = clamp01((shotAge - timeline.impactAt) / Math.max(0.1, timeline.absorbEndAt - timeline.impactAt));
        const hoverY = restGroundY + THREE.MathUtils.lerp(3.6, 2.5, u) * s;
        ballPivot.position.set(restPos.x, hoverY, restPos.z);
        ballPivot.rotation.set(0, 0.72, 0);
        ballCenter.rotation.set(0.32, 0, 0);
        ledMat.color.setHex(0xff3b5c);

        const beamH = Math.max(0.6 * s, hoverY - rayquazaPos.y + 0.4 * s);
        const env = Math.sin(u * Math.PI);
        const radialScale = (1.05 - u * 0.48) * s;
        beamGroup.visible = true;
        beamGroup.position.set(restPos.x, hoverY, restPos.z);

        beamCoreMesh.scale.set(radialScale, beamH, radialScale);
        beamCoreMat.opacity = 0.56 * (0.28 + 0.72 * env);

        beamAuraMesh.scale.set(radialScale, beamH, radialScale);
        beamAuraMat.opacity = 0.22 * (0.25 + 0.75 * env);

        // 3 rising glowing capture rings ascending from subdued Rayquaza up into the hovering Pokéball
        for (let ri = 0; ri < beamRings.length; ri++) {
          const phase = (u * 2.1 + ri / beamRings.length) % 1;
          const ringY = -beamH * (1 - phase);
          const ringR = THREE.MathUtils.lerp(1.55, 0.22, phase) * radialScale;
          const ringMesh = beamRings[ri];
          ringMesh.position.set(0, ringY, 0);
          ringMesh.scale.set(ringR, ringR, ringR);
          beamRingMats[ri].opacity = Math.sin(phase * Math.PI) * 0.72 * (0.35 + 0.65 * env);
        }

        rayquazaAbsorbScale = Math.max(0.06, 1 - easeOutCubic(u) * 0.94);
        rayquazaAbsorbTint = Math.min(1, 0.35 + u * 0.85);

        shadowMesh.position.set(restPos.x, restGroundY + 0.08 * s, restPos.z);
        shadowMesh.scale.setScalar(0.68 * s);
        bannerPhase = 'throw';
        bannerProgress01 = 1.0;
      } else if (shotAge < timeline.wobbleStarts[0]) {
        // Phase 3: Pokéball drops onto sunlit grass with crisp damped bounce
        const u = clamp01(
          (shotAge - timeline.absorbEndAt) / Math.max(0.08, timeline.wobbleStarts[0] - timeline.absorbEndAt),
        );
        const dropY =
          u < 0.58
            ? THREE.MathUtils.lerp(2.5, 0, u / 0.58)
            : Math.sin(((u - 0.58) / 0.42) * Math.PI) * 0.58;
        ballPivot.position.set(restPos.x, restGroundY + dropY * s, restPos.z);
        ballPivot.rotation.set(0, 0.72, 0);
        ballCenter.rotation.set(0, 0, 0);
        ledMat.color.setHex(0xffffff);
        shadowMesh.position.set(restPos.x, restGroundY + 0.08 * s, restPos.z);
        shadowMesh.scale.setScalar(Math.max(0.65, 1.0 - dropY * 0.12) * s);
        bannerPhase = 'wobble';
        bannerProgress01 = 0.06;
      } else if (shotAge < timeline.gotchaAt) {
        // Phase 4: Three dramatic iconic side-to-side wobble tilts with crimson LED pulse (facing east-southeast wobble camera)!
        ballPivot.position.set(restPos.x, restGroundY, restPos.z);
        ballCenter.rotation.set(0, 0, 0);
        let wobbleTiltZ = 0;
        let pulseRed = false;
        for (let wi = 0; wi < 3; wi++) {
          const wStart = timeline.wobbleStarts[wi];
          if (shotAge >= wStart) {
            if (!wobblesFired[wi]) {
              wobblesFired[wi] = true;
              onWobble?.(wi);
            }
            const dtW = shotAge - wStart;
            if (dtW >= 0 && dtW <= 0.44) {
              const wu = dtW / 0.44;
              const dir = wi % 2 === 0 ? 1 : -1;
              wobbleTiltZ = Math.sin(wu * Math.PI * 2) * (1 - wu * 0.35) * 0.54 * dir;
              pulseRed = wu < 0.72;
            }
          }
        }
        ballPivot.rotation.set(0, 0.72, wobbleTiltZ);
        ledMat.color.setHex(pulseRed ? 0xff3b5c : 0xffffff);
        shadowMesh.position.set(restPos.x, restGroundY + 0.08 * s, restPos.z);
        shadowMesh.scale.setScalar(1.0 * s);
        bannerPhase = 'wobble';
        bannerProgress01 = clamp01(
          (shotAge - timeline.wobbleStarts[0]) / Math.max(0.2, timeline.gotchaAt - timeline.wobbleStarts[0]),
        );
      } else {
        // Phase 5+: GOTCHA! Golden click lock + 3D star-burst sparks + gleaming trophy on grass!
        if (!gotchaFired) {
          gotchaFired = true;
          launchStars(new THREE.Vector3(restPos.x, restGroundY, restPos.z), s);
          onGotcha?.();
        }
        ballPivot.position.set(restPos.x, restGroundY, restPos.z);
        ballPivot.rotation.set(0, 0.72, 0);
        ballCenter.rotation.set(0, 0, 0);
        const afterGotcha = shotAge - timeline.gotchaAt;
        ledMat.color.setHex(afterGotcha < 0.75 ? 0xffe066 : 0xd8f5a2);
        shadowMesh.position.set(restPos.x, restGroundY + 0.08 * s, restPos.z);
        shadowMesh.scale.setScalar(1.0 * s);

        if (shotAge < timeline.consoleRevealStartAt + 0.35) {
          bannerPhase = 'gotcha';
          bannerProgress01 = clamp01(afterGotcha / Math.max(0.45, timeline.consoleRevealStartAt - timeline.gotchaAt));
        } else {
          bannerPhase = 'none';
          bannerProgress01 = 0;
        }
      }

      return {
        rayquazaAbsorbScale,
        rayquazaAbsorbTint,
        bannerPhase,
        bannerProgress01,
      };
    },
    dispose: () => {
      topGeo.dispose();
      botGeo.dispose();
      bandGeo.dispose();
      bezelGeo.dispose();
      ledGeo.dispose();
      shadowGeo.dispose();
      beamCoreGeo.dispose();
      beamAuraGeo.dispose();
      beamRingGeo.dispose();
      starGeo.dispose();
      topMat.dispose();
      botMat.dispose();
      bandMat.dispose();
      ledMat.dispose();
      shadowMat.dispose();
      beamCoreMat.dispose();
      beamAuraMat.dispose();
      for (const m of beamRingMats) m.dispose();
      starMat.dispose();
    },
  };
}

/**
 * Real 3D Twin Pokéball Summon Throw Rig (Shot 4 Valley Ambush):
 * - Drives each `SummonThrowEvent` (`0.25s -> 1.15s`) with a crisp realistic 3D Pokéball (`radius: 0.42m`)
 *   arcing parabolically from Red's hand straight to Charizard & Venusaur's spawn positions!
 * - Sleek translucent crimson-gold additive trail orbs (`pixelStyleAlwaysNative = true`).
 * - Compact, snappy, translucent landing burst rings + brief luminous flashes (`radius <= 1.65m`, `<= 0.34s`)!
 */
export function createSummonPokeballThrowRig(): {
  root: THREE.Group;
  update: (opts: {
    shotAge: number;
    throws: readonly SummonThrowEvent[];
    livePositions: Record<ActorId, THREE.Vector3>;
    getGroundY: (wx: number, wz: number) => number;
    modelScale: number;
    onThrowStart?: (ev: SummonThrowEvent, idx: number) => void;
    onLand?: (ev: SummonThrowEvent, idx: number, landPos: THREE.Vector3) => void;
  }) => void;
  reset: () => void;
  dispose: () => void;
} {
  const root = new THREE.Group();
  root.name = 'Trailer_Summon_Pokeball_Throw_Rig';
  root.visible = false;

  const ballRadius = 0.42;
  const topGeo = new THREE.SphereGeometry(ballRadius, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.47);
  const botGeo = new THREE.SphereGeometry(ballRadius, 14, 10, 0, Math.PI * 2, Math.PI * 0.53, Math.PI * 0.47);
  const bandGeo = new THREE.CylinderGeometry(ballRadius * 1.02, ballRadius * 1.02, ballRadius * 0.2, 16);
  const ledGeo = new THREE.SphereGeometry(ballRadius * 0.2, 10, 8);
  const trailGeo = new THREE.SphereGeometry(0.18, 8, 8);
  const burstSphereGeo = new THREE.SphereGeometry(1.0, 14, 10);
  const burstRingGeo = new THREE.RingGeometry(0.72, 1.0, 24);
  burstRingGeo.rotateX(-Math.PI / 2);
  const shadowGeo = new THREE.CircleGeometry(ballRadius * 1.35, 14);
  shadowGeo.rotateX(-Math.PI / 2);

  const topMat = new THREE.MeshLambertMaterial({ color: 0xe03131, flatShading: true });
  const botMat = new THREE.MeshLambertMaterial({ color: 0xf8f9fa, flatShading: true });
  const bandMat = new THREE.MeshLambertMaterial({ color: 0x161822, flatShading: true });
  const ledMat = new THREE.MeshBasicMaterial({ color: 0xfff3bf });
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x090b14,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });

  interface SummonSlot {
    ballGroup: THREE.Group;
    ballSpin: THREE.Group;
    shadow: THREE.Mesh;
    trailOrbs: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[];
    burstSphere: THREE.Mesh;
    burstSphereMat: THREE.MeshBasicMaterial;
    burstRing: THREE.Mesh;
    burstRingMat: THREE.MeshBasicMaterial;
    throwFired: boolean;
    landFired: boolean;
  }

  const slots: SummonSlot[] = [];
  const TRAIL_COUNT = 8;
  for (let i = 0; i < 2; i++) {
    const ballGroup = new THREE.Group();
    const ballSpin = new THREE.Group();
    const topM = new THREE.Mesh(topGeo, topMat);
    const botM = new THREE.Mesh(botGeo, botMat);
    const bandM = new THREE.Mesh(bandGeo, bandMat);
    const ledM = new THREE.Mesh(ledGeo, ledMat);
    ledM.position.z = ballRadius * 1.01;
    ballSpin.add(topM, botM, bandM, ledM);
    ballGroup.add(ballSpin);
    ballGroup.visible = false;

    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.visible = false;
    shadow.userData.pixelStyleAlwaysNative = true;

    const trailOrbs: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
    for (let t = 0; t < TRAIL_COUNT; t++) {
      const tMat = new THREE.MeshBasicMaterial({
        color: t % 2 === 0 ? 0xff6b6b : 0xffe066,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const tMesh = new THREE.Mesh(trailGeo, tMat);
      tMesh.visible = false;
      tMesh.userData.noGround = true;
      tMesh.userData.pixelStyleAlwaysNative = true;
      tagSceneCategory3D(tMesh, 'vfx');
      root.add(tMesh);
      trailOrbs.push({ mesh: tMesh, mat: tMat });
    }

    const burstSphereMat = new THREE.MeshBasicMaterial({
      color: i === 0 ? 0xffe8cc : 0xd3f9d8,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    const burstSphere = new THREE.Mesh(burstSphereGeo, burstSphereMat);
    burstSphere.visible = false;
    burstSphere.userData.pixelStyleAlwaysNative = true;

    const burstRingMat = new THREE.MeshBasicMaterial({
      color: i === 0 ? 0xff8787 : 0x69ff88,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const burstRing = new THREE.Mesh(burstRingGeo, burstRingMat);
    burstRing.visible = false;
    burstRing.userData.pixelStyleAlwaysNative = true;

    for (const obj of [topM, botM, bandM, ledM, shadow, burstSphere, burstRing]) {
      obj.userData.noGround = true;
      tagSceneCategory3D(obj, 'vfx');
    }

    root.add(ballGroup, shadow, burstSphere, burstRing);
    slots.push({
      ballGroup,
      ballSpin,
      shadow,
      trailOrbs,
      burstSphere,
      burstSphereMat,
      burstRing,
      burstRingMat,
      throwFired: false,
      landFired: false,
    });
  }

  const landPosTmp = new THREE.Vector3();

  const hideSlot = (slot: SummonSlot) => {
    slot.ballGroup.visible = false;
    slot.shadow.visible = false;
    slot.burstSphere.visible = false;
    slot.burstRing.visible = false;
    for (const orb of slot.trailOrbs) orb.mesh.visible = false;
  };

  return {
    root,
    reset: () => {
      root.visible = false;
      for (const slot of slots) {
        hideSlot(slot);
        slot.throwFired = false;
        slot.landFired = false;
      }
    },
    update: ({ shotAge, throws, livePositions, getGroundY, modelScale: s, onThrowStart, onLand }) => {
      if (!throws.length) {
        root.visible = false;
        return;
      }

      let anyVisible = false;
      const BURST_DUR = 0.34;

      for (let i = 0; i < slots.length; i++) {
        const slot = slots[i];
        const ev = throws[i];
        if (!ev) {
          hideSlot(slot);
          continue;
        }

        const throwerPos = livePositions[ev.thrower];
        const targetPos = livePositions[ev.targetActor];
        if (!throwerPos || !targetPos) {
          hideSlot(slot);
          continue;
        }

        const startX = throwerPos.x + (i === 0 ? -0.35 : 0.35) * s;
        const startY = throwerPos.y + 1.55 * s;
        const startZ = throwerPos.z;

        const targetGroundY = getGroundY(targetPos.x, targetPos.z);
        const endX = targetPos.x;
        const endY = Math.max(targetGroundY + 0.9 * s, targetPos.y + 0.8 * s);
        const endZ = targetPos.z;
        const apexH = (i === 0 ? 5.2 : 4.2) * s;

        if (shotAge >= ev.at && shotAge < ev.landAt) {
          if (!slot.throwFired) {
            slot.throwFired = true;
            onThrowStart?.(ev, i);
          }
          anyVisible = true;
          const dur = Math.max(0.1, ev.landAt - ev.at);
          const u = clamp01((shotAge - ev.at) / dur);

          const bx = THREE.MathUtils.lerp(startX, endX, u);
          const bz = THREE.MathUtils.lerp(startZ, endZ, u);
          const by = THREE.MathUtils.lerp(startY, endY, u) + Math.sin(u * Math.PI) * apexH;

          slot.ballGroup.visible = true;
          slot.ballGroup.position.set(bx, by, bz);
          slot.ballGroup.scale.setScalar(s);
          slot.ballGroup.rotation.set(0, Math.atan2(endX - startX, endZ - startZ), 0);
          slot.ballSpin.rotation.set(u * Math.PI * 6.5, 0, i === 0 ? 0.2 : -0.2);

          const curGroundY = getGroundY(bx, bz);
          slot.shadow.visible = true;
          slot.shadow.position.set(bx, curGroundY + 0.1 * s, bz);
          slot.shadow.scale.setScalar(Math.max(0.45, 1.0 - Math.sin(u * Math.PI) * 0.45) * s);

          // Sleek translucent crimson-gold arc trail behind each spinning Pokéball
          for (let t = 0; t < slot.trailOrbs.length; t++) {
            const lag = (t + 1) * 0.048;
            const tu = u - lag;
            const orb = slot.trailOrbs[t];
            if (tu < 0) {
              orb.mesh.visible = false;
              continue;
            }
            const tx = THREE.MathUtils.lerp(startX, endX, tu);
            const tz = THREE.MathUtils.lerp(startZ, endZ, tu);
            const ty = THREE.MathUtils.lerp(startY, endY, tu) + Math.sin(tu * Math.PI) * apexH;
            const fade = clamp01(1 - t / slot.trailOrbs.length);
            orb.mesh.visible = true;
            orb.mesh.position.set(tx, ty, tz);
            orb.mesh.scale.setScalar((0.45 + fade * 0.85) * s);
            orb.mat.opacity = fade * 0.62;
          }

          slot.burstSphere.visible = false;
          slot.burstRing.visible = false;
        } else if (shotAge >= ev.landAt && shotAge < ev.landAt + BURST_DUR) {
          if (!slot.landFired) {
            slot.landFired = true;
            landPosTmp.set(endX, targetGroundY, endZ);
            onLand?.(ev, i, landPosTmp);
          }
          anyVisible = true;
          slot.ballGroup.visible = false;
          slot.shadow.visible = false;
          for (const orb of slot.trailOrbs) orb.mesh.visible = false;

          const bu = clamp01((shotAge - ev.landAt) / BURST_DUR);
          const expand = easeOutCubic(bu);
          const fade = clamp01(1 - bu);

          // Compact snappy translucent flash (radius <= 1.65m, <= 0.34s fade — never blots out Rayquaza!)
          slot.burstSphere.visible = true;
          slot.burstSphere.position.set(endX, endY + 0.35 * s, endZ);
          slot.burstSphere.scale.setScalar((0.52 + expand * 1.08) * s);
          slot.burstSphereMat.opacity = fade * fade * 0.42;

          slot.burstRing.visible = true;
          slot.burstRing.position.set(endX, targetGroundY + 0.14 * s, endZ);
          slot.burstRing.scale.setScalar((0.62 + expand * 1.05) * s);
          slot.burstRingMat.opacity = fade * 0.78;
        } else {
          hideSlot(slot);
        }
      }

      root.visible = anyVisible;
    },
    dispose: () => {
      topGeo.dispose();
      botGeo.dispose();
      bandGeo.dispose();
      ledGeo.dispose();
      trailGeo.dispose();
      burstSphereGeo.dispose();
      burstRingGeo.dispose();
      shadowGeo.dispose();
      topMat.dispose();
      botMat.dispose();
      bandMat.dispose();
      ledMat.dispose();
      shadowMat.dispose();
      for (const slot of slots) {
        slot.burstSphereMat.dispose();
        slot.burstRingMat.dispose();
        for (const orb of slot.trailOrbs) orb.mat.dispose();
      }
    },
  };
}

/**
 * Act 2 Beat 2B Emerald Guardian Casting Aura Rings directly under Bulbasaur & Snorlax
 * so viewers immediately see WHO is channeling the Protect barrier against Draco Meteor!
 */
function createGuardianCastAuraRig(): {
  root: THREE.Group;
  update: (opts: {
    active: boolean;
    nowSec: number;
    intensity: number;
    bulbasaurPos: THREE.Vector3;
    bulbasaurGroundY: number;
    snorlaxPos: THREE.Vector3;
    snorlaxGroundY: number;
    modelScale: number;
  }) => void;
  clear: () => void;
  dispose: () => void;
} {
  const root = new THREE.Group();
  root.name = 'Trailer_Guardian_Cast_Aura_Rig';
  root.visible = false;

  const ringGeo = new THREE.RingGeometry(0.74, 1.0, 28);
  ringGeo.rotateX(-Math.PI / 2);
  const haloGeo = new THREE.CylinderGeometry(0.88, 1.02, 1.65, 20, 1, true);
  haloGeo.translate(0, 0.825, 0);

  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x69ff88,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xb2f2bb,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const makeCasterNode = () => {
    const g = new THREE.Group();
    const outerRing = new THREE.Mesh(ringGeo, ringMat);
    const innerRing = new THREE.Mesh(ringGeo, haloMat);
    innerRing.scale.setScalar(0.66);
    innerRing.position.y = 0.04;
    const halo = new THREE.Mesh(haloGeo, haloMat);
    for (const m of [outerRing, innerRing, halo]) {
      m.userData.noGround = true;
      m.userData.pixelStyleAlwaysNative = true;
      tagSceneCategory3D(m, 'vfx');
    }
    g.add(outerRing, innerRing, halo);
    return { g, outerRing, innerRing, halo };
  };

  const bulbNode = makeCasterNode();
  const snorNode = makeCasterNode();
  root.add(bulbNode.g, snorNode.g);

  return {
    root,
    update: ({ active, nowSec, intensity, bulbasaurPos, bulbasaurGroundY, snorlaxPos, snorlaxGroundY, modelScale: s }) => {
      if (!active || intensity <= 0.01) {
        root.visible = false;
        return;
      }
      root.visible = true;
      const pulse = 1.0 + Math.sin(nowSec * 16.0) * 0.09;
      ringMat.opacity = clamp01(intensity) * 0.86;
      haloMat.opacity = clamp01(intensity) * 0.42;

      bulbNode.g.position.set(bulbasaurPos.x, bulbasaurGroundY + 0.12 * s, bulbasaurPos.z);
      bulbNode.g.scale.set(1.95 * pulse * s, (1.05 + (pulse - 1) * 1.4) * s, 1.95 * pulse * s);
      bulbNode.outerRing.rotation.y = nowSec * 2.4;

      snorNode.g.position.set(snorlaxPos.x, snorlaxGroundY + 0.12 * s, snorlaxPos.z);
      snorNode.g.scale.set(3.2 * pulse * s, (1.45 + (pulse - 1) * 1.4) * s, 3.2 * pulse * s);
      snorNode.outerRing.rotation.y = -nowSec * 2.1;
    },
    clear: () => {
      root.visible = false;
    },
    dispose: () => {
      ringGeo.dispose();
      haloGeo.dispose();
      ringMat.dispose();
      haloMat.dispose();
    },
  };
}

/** Organic Swirling Storm Particle Vortex VFX around Colossal Berserk Rayquaza */
function createRayquazaStormAura(): {
  root: THREE.Group;
  update: (nowSec: number, pos: THREE.Vector3, scale: number, visible: boolean) => void;
  dispose: () => void;
} {
  const root = new THREE.Group();
  const emberGeo = new THREE.OctahedronGeometry(0.34, 0);
  const shardGeo = new THREE.DodecahedronGeometry(0.24, 0);
  const emberRedMat = new THREE.MeshBasicMaterial({
    color: 0xff5a5f,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const emberJadeMat = new THREE.MeshBasicMaterial({
    color: 0x69ff88,
    transparent: true,
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const mistMat = new THREE.MeshBasicMaterial({
    color: 0x261a3b,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });

  const embers: { mesh: THREE.Mesh; ang: number; rad: number; ph: number; spd: number; maxH: number }[] = [];
  for (let i = 0; i < 30; i++) {
    const isMist = i % 4 === 0;
    const mat = isMist ? mistMat : i % 2 === 0 ? emberRedMat : emberJadeMat;
    const m = new THREE.Mesh(isMist ? shardGeo : emberGeo, mat);
    m.userData.noGround = true;
    m.userData.pixelStyleAlwaysNative = true;
    tagSceneCategory3D(m, 'vfx');
    root.add(m);
    embers.push({
      mesh: m,
      ang: (i / 30) * Math.PI * 2,
      rad: isMist ? 4.4 + (i % 3) * 0.9 : 3.3 + (i % 5) * 0.72,
      ph: (i * 0.29) % 1,
      spd: (isMist ? 1.15 : 1.85) + (i % 3) * 0.45,
      maxH: isMist ? 5.2 : 10.6,
    });
  }

  return {
    root,
    update: (nowSec, pos, scale, visible) => {
      root.visible = visible;
      if (!visible) return;
      root.position.set(pos.x, pos.y + 0.35 * scale, pos.z);
      for (const e of embers) {
        const cycle = (nowSec * 0.62 + e.ph) % 1;
        const a = e.ang + nowSec * e.spd;
        const r = e.rad * (1.18 - cycle * 0.36) * scale;
        e.mesh.position.set(Math.cos(a) * r, cycle * e.maxH * scale, Math.sin(a) * r);
        e.mesh.rotation.set(nowSec * 3.8, a, nowSec * 2.6);
        e.mesh.scale.setScalar(Math.max(0.01, Math.sin(cycle * Math.PI) * scale));
      }
    },
    dispose: () => {
      emberGeo.dispose();
      shardGeo.dispose();
      emberRedMat.dispose();
      emberJadeMat.dispose();
      mistMat.dispose();
    },
  };
}

/** Reusable additive-tinted PMD Sprite Afterimage Pool for high-speed dashes & swoops */
function createAfterimageTrailPool(parent: THREE.Group, count = 24) {
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.translate(0, 0.5, 0);
  interface GhostSlot {
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    age: number;
    life: number;
    initOpacity: number;
  }
  const slots: GhostSlot[] = [];
  let cursor = 0;

  for (let i = 0; i < count; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffa94d,
      transparent: true,
      opacity: 0,
      alphaTest: 0.15,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    mesh.rotation.order = 'YXZ';
    mesh.userData.noGround = true;
    tagSceneCategory3D(mesh, 'vfx');
    parent.add(mesh);
    slots.push({ mesh, mat, age: 0, life: 0.25, initOpacity: 0.68 });
  }

  return {
    spawn: (sourceSprite: THREE.Mesh, tintHex: number, lifeSec = 0.28, initOpacity = 0.72) => {
      const srcMat = sourceSprite.material as THREE.MeshBasicMaterial;
      if (!srcMat?.map) return;
      const slot = slots[cursor++ % slots.length];
      slot.mat.map = srcMat.map;
      slot.mat.color.setHex(tintHex);
      slot.mat.opacity = initOpacity;
      slot.mat.needsUpdate = true;
      sourceSprite.getWorldPosition(slot.mesh.position);
      slot.mesh.rotation.copy(sourceSprite.rotation);
      slot.mesh.scale.copy(sourceSprite.scale);
      slot.age = 0;
      slot.life = lifeSec;
      slot.initOpacity = initOpacity;
      slot.mesh.visible = true;
    },
    tick: (dt: number) => {
      for (const s of slots) {
        if (!s.mesh.visible) continue;
        s.age += dt;
        if (s.age >= s.life) {
          s.mesh.visible = false;
          continue;
        }
        const k = 1 - s.age / s.life;
        s.mat.opacity = s.initOpacity * k * k;
      }
    },
    clear: () => {
      for (const s of slots) s.mesh.visible = false;
    },
    dispose: () => {
      geo.dispose();
      for (const s of slots) {
        parent.remove(s.mesh);
        s.mat.dispose();
      }
    },
  };
}

/** Lightweight 3D ground dust & spark puff bursts on dash takeoffs, shield blocks, impacts & landings */
function createGroundDustPool(parent: THREE.Group, count = 36) {
  const geo = new THREE.DodecahedronGeometry(0.32, 0);
  interface DustSlot {
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    vx: number;
    vy: number;
    vz: number;
    age: number;
    life: number;
    baseScale: number;
  }
  const slots: DustSlot[] = [];
  let cursor = 0;
  for (let i = 0; i < count; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xe9ecef,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    mesh.userData.noGround = true;
    tagSceneCategory3D(mesh, 'vfx');
    parent.add(mesh);
    slots.push({ mesh, mat, vx: 0, vy: 0, vz: 0, age: 0, life: 0.45, baseScale: 1 });
  }

  return {
    spawnBurst: (pos: THREE.Vector3, n = 8, tintHex = 0xfff0d4) => {
      for (let i = 0; i < n; i++) {
        const s = slots[cursor++ % slots.length];
        const ang = (i / Math.max(1, n)) * Math.PI * 2 + Math.random() * 0.5;
        const spd = 2.4 + Math.random() * 4.6;
        s.mesh.position.set(pos.x + Math.cos(ang) * 0.45, pos.y + 0.35, pos.z + Math.sin(ang) * 0.45);
        s.vx = Math.cos(ang) * spd;
        s.vy = 1.5 + Math.random() * 2.8;
        s.vz = Math.sin(ang) * spd;
        s.age = 0;
        s.life = 0.36 + Math.random() * 0.3;
        s.baseScale = 0.72 + Math.random() * 0.92;
        s.mat.color.setHex(tintHex);
        s.mat.opacity = 0.75;
        s.mesh.visible = true;
      }
    },
    tick: (dt: number) => {
      for (const s of slots) {
        if (!s.mesh.visible) continue;
        s.age += dt;
        if (s.age >= s.life) {
          s.mesh.visible = false;
          continue;
        }
        const t = s.age / s.life;
        s.mesh.position.x += s.vx * dt;
        s.mesh.position.y += s.vy * dt;
        s.mesh.position.z += s.vz * dt;
        s.vx *= Math.exp(-3.4 * dt);
        s.vz *= Math.exp(-3.4 * dt);
        s.vy -= 4.2 * dt;
        s.mesh.scale.setScalar(s.baseScale * (0.65 + t * 1.15));
        s.mat.opacity = (1 - t) * 0.75;
      }
    },
    clear: () => {
      for (const s of slots) s.mesh.visible = false;
    },
    dispose: () => {
      geo.dispose();
      for (const s of slots) {
        parent.remove(s.mesh);
        s.mat.dispose();
      }
    },
  };
}

const _tmpEnvTint = new THREE.Color();
const _tmpRimTint = new THREE.Color();
const _contactShadowUp = new THREE.Vector3(0, 1, 0);
const _tmpTerrainNormal = new THREE.Vector3(0, 1, 0);

let cachedContactShadowTex: THREE.Texture | null = null;

function getSharedContactShadowTexture(): THREE.Texture {
  if (cachedContactShadowTex) return cachedContactShadowTex;
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
      grad.addColorStop(0, 'rgba(6, 9, 20, 0.92)');
      grad.addColorStop(0.45, 'rgba(8, 12, 24, 0.7)');
      grad.addColorStop(0.75, 'rgba(10, 14, 28, 0.28)');
      grad.addColorStop(1, 'rgba(10, 14, 28, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 64);
      const tex = new THREE.CanvasTexture(canvas);
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      tex.needsUpdate = true;
      cachedContactShadowTex = tex;
      return tex;
    }
  }
  // Headless Node/Vitest fallback: real 32x32 soft radial RGBA DataTexture
  const size = 32;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x + 0.5) / size * 2 - 1;
      const ny = (y + 0.5) / size * 2 - 1;
      const r = Math.min(1, Math.hypot(nx, ny));
      const a = Math.max(0, 1 - r * r);
      const idx = (y * size + x) * 4;
      data[idx] = 10;
      data[idx + 1] = 14;
      data[idx + 2] = 26;
      data[idx + 3] = Math.round(a * a * 214);
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  cachedContactShadowTex = tex;
  return tex;
}

/** Creates a true 1:1 Main-Game 8-Dir PMD Pokémon Actor with dynamic environment/rim lighting, silhouette & grounded contact shadow */
export function createPmdStageActor(
  id: StagePmdActorId,
  dexId: string,
  baseScale: number = STAGE_ACTOR_VISUAL_METRICS[id].renderScale,
): StageActorHandle {
  const root = new THREE.Group();
  root.visible = false;
  const hasDom = typeof document !== 'undefined';
  const fallbackUrl = `/sprites/pokemon/${dexId}.png`;
  const pmdSheet = hasDom ? getPmd8DirSheet(dexId, fallbackUrl, false) : undefined;
  const initialMap = hasDom
    ? pmdSheet
      ? pmdSheet.rows[0][0]
      : new THREE.TextureLoader().load(fallbackUrl)
    : null;
  if (initialMap) {
    initialMap.magFilter = THREE.NearestFilter;
    initialMap.minFilter = THREE.NearestFilter;
    initialMap.colorSpace = THREE.SRGBColorSpace;
  }
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.translate(0, 0.5, 0);
  const mat = new THREE.MeshBasicMaterial({
    map: initialMap,
    transparent: false,
    alphaTest: 0.35,
    depthWrite: true,
    side: THREE.DoubleSide,
  });
  const sprite = new THREE.Mesh(geo, mat);
  sprite.scale.set(baseScale, baseScale, 1);
  sprite.rotation.order = 'YXZ';
  sprite.userData.noGround = true;
  tagSceneCategory3D(sprite, 'characters');
  root.add(sprite);

  const shadow = createDynamicSpriteShadowMesh(mat);
  shadow.userData.noGround = true;
  shadow.visible = false;
  tagSceneCategory3D(shadow, 'characters');

  // Dedicated high-contrast soft radial-gradient ground contact shadow seated cleanly above grass & slopes!
  const visualMetric = STAGE_ACTOR_VISUAL_METRICS[id];
  const contactShadowGeo = new THREE.PlaneGeometry(1, 1);
  contactShadowGeo.rotateX(-Math.PI / 2);
  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: getSharedContactShadowTexture(),
    color: 0xffffff,
    transparent: true,
    opacity: 0.64,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const contactShadow = new THREE.Mesh(contactShadowGeo, contactShadowMat);
  contactShadow.name = `Trailer_ContactShadow_${id}`;
  contactShadow.renderOrder = 14;
  contactShadow.userData.noGround = true;
  contactShadow.userData.pixelStyleAlwaysNative = true;
  contactShadow.visible = false;
  tagSceneCategory3D(contactShadow, 'characters');

  const actor: StageActorHandle = {
    id,
    root,
    sprite,
    mat,
    shadow,
    contactShadow,
    contactShadowMat,
    pmdSheet,
    baseScale,
    hitFlash: 0,
    rimTintHex: 0xffffff,
    rimTintStrength: 0,
    setVisible: (v: boolean) => {
      root.visible = v;
      shadow.visible = v;
      contactShadow.visible = v;
    },
    updatePose: ({
      camPos,
      nowSec,
      faceX,
      faceZ,
      animTime,
      bobAmp = 0.04,
      tiltZ = 0,
      stretchY = 1.0,
      scaleXMult = 1.0,
      scaleYMult = 1.0,
      scaleMult = 1.0,
      allowAbsorbRim = false,
      groundY,
      terrainNormal,
      modelScale = 1.0,
      envTintHex = 0xffffff,
      envTintMix = 0,
    }) => {
      const dx = camPos.x - root.position.x;
      const dy = camPos.y - (root.position.y + baseScale * scaleMult * 0.45);
      const dz = camPos.z - root.position.z;
      const horiz = Math.max(0.001, Math.hypot(dx, dz));
      const yaw = Math.atan2(dx, dz);
      const pitch = Math.atan2(dy, horiz);
      const bbTiltX = -Math.max(-0.22, Math.min(0.45, pitch)) * 0.24;
      sprite.rotation.set(bbTiltX, yaw, tiltZ, 'YXZ');

      const camFwdX = -dx / horiz;
      const camFwdZ = -dz / horiz;
      const camRightX = -camFwdZ;
      const camRightZ = camFwdX;
      const fLen = Math.hypot(faceX, faceZ) || 1;
      const fx = faceX / fLen;
      const fz = faceZ / fLen;
      const relFwd = fx * camFwdX + fz * camFwdZ;
      const relRight = fx * camRightX + fz * camRightZ;

      let flipSign = 1;
      if (pmdSheet?.ready) {
        const dirIdx = pickPmdDirIndex(relFwd, relRight);
        mat.map = samplePmd8DirFrame(pmdSheet, dirIdx, animTime);
      } else {
        flipSign = relRight < 0 ? -1 : 1;
      }

      const clampedScaleMult = Math.max(0.05, scaleMult);
      const effScale = baseScale * clampedScaleMult;
      const breathe = 1 + Math.sin(nowSec * 3.8 + baseScale) * 0.014;
      const sy = effScale * breathe * stretchY * scaleYMult;
      const sx = ((flipSign * effScale) / (breathe * Math.sqrt(Math.max(0.5, stretchY)))) * scaleXMult;
      sprite.scale.set(sx, sy, 1);
      sprite.position.y = Math.max(0, Math.sin(nowSec * 4.6 + baseScale) * bobAmp);

      mat.color.setHex(0xffffff);
      if (envTintMix > 0.005) {
        mat.color.lerp(_tmpEnvTint.setHex(envTintHex), Math.min(0.36, envTintMix));
      }
      const rimCap = allowAbsorbRim ? 0.65 : MAX_SPRITE_RIM_STRENGTH;
      const clampedRim = Math.min(rimCap, Math.max(0, actor.rimTintStrength));
      if (clampedRim > 0.015) {
        mat.color.lerp(_tmpRimTint.setHex(actor.rimTintHex), clampedRim * 0.58);
        mat.color.multiplyScalar(1 + clampedRim * 0.28);
      }
      if (actor.hitFlash > 0.02) {
        mat.color.setHex(0xffffff).multiplyScalar(1 + Math.min(0.7, actor.hitFlash) * 1.45);
      }

      shadow.visible = root.visible;
      contactShadow.visible = root.visible;
      if (root.visible) {
        const curW = Math.abs(sprite.scale.x);
        const curH = Math.abs(sprite.scale.y);
        const safeModelScale = Math.max(1e-4, modelScale);
        const airH = Math.max(0, root.position.y + sprite.position.y - groundY);
        const airMeters = airH / safeModelScale;

        updateDynamicSpriteShadow3D(shadow, sprite, {
          worldX: root.position.x,
          worldY: groundY,
          worldZ: root.position.z,
          width: curW,
          height: curH,
          airHeight: airH,
          indoor: false,
        });

        // High-contrast terrain-hugging oval contact shadow seated at groundY + 0.14 (radius >= scale * 0.44)
        // so grass blades & riverbank slopes never swallow grounded Pokémon shadows!
        const altFactor = clamp01(1 / (1 + airMeters * 0.15));
        const footScale = (0.56 + 0.44 * altFactor) * clampedScaleMult * safeModelScale;
        const diamX = Math.max(visualMetric.shadowFootprintX, baseScale * 0.88);
        const diamZ = Math.max(visualMetric.shadowFootprintZ, baseScale * 0.68);
        contactShadow.position.set(root.position.x, groundY + 0.14 * safeModelScale, root.position.z);
        if (terrainNormal && terrainNormal.lengthSq() > 1e-4) {
          contactShadow.quaternion.setFromUnitVectors(_contactShadowUp, terrainNormal);
        } else {
          contactShadow.quaternion.identity();
        }
        contactShadow.scale.set(diamX * footScale, 1, diamZ * footScale);
        contactShadowMat.opacity = 0.64 * (0.36 + 0.64 * altFactor) * Math.min(1, clampedScaleMult);
      }
    },
    dispose: () => {
      geo.dispose();
      mat.dispose();
      disposeDynamicSpriteShadowMesh(shadow);
      contactShadowGeo.dispose();
      contactShadowMat.dispose();
    },
  };
  return actor;
}

function getStanceVisualParams(
  stance: ActorStance,
  speed: number,
  isAerial: boolean,
): { animSpeed: number; bobAmp: number; afterimageInterval: number } {
  switch (stance) {
    case 'strike_dash':
    case 'swoop_dive':
      return { animSpeed: 2.8, bobAmp: isAerial ? 0.1 : 0.06, afterimageInterval: 0.036 };
    case 'sprint':
    case 'evade':
    case 'evacuate':
      return {
        animSpeed: Math.max(1.3, Math.min(2.7, speed * 0.32)),
        bobAmp: isAerial ? 0.1 : 0.055,
        afterimageInterval: 0.05,
      };
    case 'fly_strafe':
      return { animSpeed: 1.65, bobAmp: 0.11, afterimageInterval: 0.065 };
    case 'windup':
      return { animSpeed: 1.75, bobAmp: isAerial ? 0.08 : 0.03, afterimageInterval: 0.08 };
    case 'shield':
    case 'brace':
      return { animSpeed: 0.9, bobAmp: 0.02, afterimageInterval: 0.09 };
    case 'stagger':
      return { animSpeed: 1.4, bobAmp: 0.03, afterimageInterval: 0.09 };
    case 'celebrate':
      return { animSpeed: 1.45, bobAmp: isAerial ? 0.09 : 0.085, afterimageInterval: 0.09 };
    case 'command':
    case 'idle':
    default:
      return { animSpeed: 0.85, bobAmp: isAerial ? 0.08 : 0.025, afterimageInterval: 0.09 };
  }
}

export function createTrailerDirectorStudio(opts: {
  viewport: HTMLElement;
  scene: THREE.Scene;
  getCurrentScene: () => string;
  getCombatLab?: () => CombatLabController | null;
  onSelectScene: (sceneKey: string) => Promise<void>;
  getSurfaceY: (x: number, z: number, hint: number) => number;
  onStepOfflineFrame?: (dtSec: number, simTimeSec: number) => void;
}): TrailerDirectorStudioHandle {
  const { viewport, scene, getCurrentScene, getCombatLab, onSelectScene, onStepOfflineFrame } = opts;
  const SHOTS = buildBattleScreenplay();
  const audio = createTrailerAudioEngine();
  const cinemaFx = createTrailerCinemaFxOverlay(viewport);

  // ---- Authored Stage Cast & VFX Pools (All 10 PMD Screenplay Actors + Shield + Pokéball Rig + Dust) ----
  const stageGroup = new THREE.Group();
  stageGroup.name = 'Trailer_HD2D_Battle_Stage';
  stageGroup.visible = false;
  scene.add(stageGroup);

  const afterimagePool = createAfterimageTrailPool(stageGroup, 24);
  const dustPool = createGroundDustPool(stageGroup, 36);
  const protectShield = createProtectShieldDome();
  const guardianCastAura = createGuardianCastAuraRig();
  const summonPokeballs = createSummonPokeballThrowRig();
  const capturePokeball = createCapturePokeballRig();
  const rayquazaStormAura = createRayquazaStormAura();
  stageGroup.add(
    protectShield.root,
    guardianCastAura.root,
    summonPokeballs.root,
    capturePokeball.root,
    rayquazaStormAura.root,
  );

  const stageActors = {} as Record<StagePmdActorId, StageActorHandle>;
  for (const id of STAGE_PMD_ACTOR_IDS) {
    const meta = ACTOR_CANONICAL_META[id];
    const visualMetric = STAGE_ACTOR_VISUAL_METRICS[id];
    const actor = createPmdStageActor(id, meta.dexId ?? '25', visualMetric.renderScale);
    stageActors[id] = actor;
    stageGroup.add(actor.root, actor.shadow, actor.contactShadow);
  }

  // Compact translucent Pokéball deployment release accents (native translucent pass, radius <= 1.65m!)
  const releaseGeo = new THREE.SphereGeometry(1, 14, 10);
  const releaseMatA = new THREE.MeshBasicMaterial({
    color: 0xffec99,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  const releaseMatB = new THREE.MeshBasicMaterial({
    color: 0xb2f2bb,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  const releaseFlashA = new THREE.Mesh(releaseGeo, releaseMatA);
  const releaseFlashB = new THREE.Mesh(releaseGeo, releaseMatB);
  releaseFlashA.userData.noGround = true;
  releaseFlashB.userData.noGround = true;
  releaseFlashA.userData.pixelStyleAlwaysNative = true;
  releaseFlashB.userData.pixelStyleAlwaysNative = true;
  tagSceneCategory3D(releaseFlashA, 'vfx');
  tagSceneCategory3D(releaseFlashB, 'vfx');
  releaseFlashA.visible = false;
  releaseFlashB.visible = false;
  stageGroup.add(releaseFlashA, releaseFlashB);

  // ---- Per-Actor Runtime Buffers (Zero-Allocation Per-Frame Evaluation) ----
  const liveActorPos = {} as Record<ActorId, THREE.Vector3>;
  const liveActorFacing = {} as Record<ActorId, { x: number; z: number }>;
  const afterimageAccByActor = {} as Record<ActorId, number>;
  const footDustAccByActor = {} as Record<ActorId, number>;
  for (const id of ALL_ACTOR_IDS) {
    liveActorPos[id] = new THREE.Vector3();
    liveActorFacing[id] = { x: id === 'rayquaza' ? -1 : 1, z: 0.25 };
    afterimageAccByActor[id] = 0;
    footDustAccByActor[id] = 0;
  }

  // ---- Screenplay Playback Runtime State ----
  let deployBurst = 0;
  let rayquazaCalmed = false;
  let rayquazaRecoil = 0;
  let globalRimHex = 0xffffff;
  let globalRimStrength = 0;
  let redNeedsFaceSync = true;
  let moodShiftApplied = false;
  let cutInLetterboxBoost = 0;
  let openingFadeBlackAlpha = 0;
  let stormElementFlash: { kind: StormElementFlashKind; remaining: number; duration: number } | null = null;

  const battleAnchor = new THREE.Vector3();
  let battleAnchorReady = false;
  let reelBaseOrigin: { x: number; z: number } | null = null;
  let reelBaseLabRef: CombatLabController | null = null;
  let lastStageClearingX = NaN;
  let lastStageClearingZ = NaN;

  // ---- Cinema Overlay Canvas (Live + Composited 60fps Video Recorder) ----
  const overlayCanvas = document.createElement('canvas');
  overlayCanvas.className = 'trailer-cinema-overlay';
  overlayCanvas.style.cssText =
    'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:26;display:none';
  viewport.appendChild(overlayCanvas);
  const overlayCtx = overlayCanvas.getContext('2d');

  const recordCanvas = document.createElement('canvas');
  const recordCtx = recordCanvas.getContext('2d');
  let mediaRecorder: MediaRecorder | null = null;
  let recordedChunks: Blob[] = [];
  let isRecordingFlag = false;
  let stopRecordWhenReelEnds = false;
  let isOfflineRenderingFlag = false;
  let offlineCancelRequested = false;

  // ---- Studio State ----
  let isOpenFlag = false;
  let cleanStageFlag = true;
  let dockCollapsed = false;
  let hd2dOpticsEnabled = true;
  let dofIntensityScale = 1.0;
  let letterboxEnabled = true;
  let subtitlesEnabled = true;
  let autoImpactFxEnabled = true;
  let manualCamPreset: TrailerCameraPresetId = 'wide_battle';
  let manualLightingPreset: TrailerLightingPresetId = 'auto';

  let playbackMode: 'idle' | 'reel' | 'single' = 'idle';
  let activeShotIdx = -1;
  let activeSubCutId = '';
  let lastSolvedAzimuthDeg: number | undefined = undefined;
  let shotAge = 0;
  let shotCues: ScheduledCue[] = [];
  let switchingScene = false;
  let sceneSettleFrames = 0;
  let activeTransition: CinemaTransitionState | null = null;
  let pendingTransitionTargetIdx = -1;
  let activeBossBanner: BossBannerState | null = null;
  let manualSkillCutIn: {
    age: number;
    dur: number;
    skillId: SurvivorSkillId;
    skillZh: string;
    skillEn: string;
    accentHex: string;
  } | null = null;
  let activeTitleCard: {
    alpha: number;
    eyebrow: string;
    mainTitle: string;
    subTitle: string;
    tagline: string;
  } | null = null;

  let letterboxAnim = 0;
  let hitstopRemaining = 0;
  let slowMoRemaining = 0;
  let slowMoScale = 1.0;
  let impactFlashAlpha = 0;
  let impactFlashHex = '#ffffff';
  let speedlinesAlpha = 0;
  let beatPulse = 0;
  let totalReelElapsed = 0;
  let uiElapsedClock = 0;

  const getEffectiveShotDuration = (spec: ScreenplayShot): number => {
    if (!audio.isBeatSyncEnabled()) return spec.baseDurationSec;
    return quantizeShotDurationToBeats(spec.baseDurationSec, audio.getBpm(), 2, spec.minBeats ?? 6);
  };

  const getTotalReelDuration = (): number => SHOTS.reduce((acc, s) => acc + getEffectiveShotDuration(s), 0);

  const tmpCompPos = new THREE.Vector3();
  const anchorWorldTmp = new THREE.Vector3();
  const redHandTmp = new THREE.Vector3();
  const captureRestTmp = new THREE.Vector3();
  const manualTargetTmp = new THREE.Vector3();
  const camPosOut = new THREE.Vector3();
  const camLookOut = new THREE.Vector3();
  const smoothCamPos = new THREE.Vector3();
  const smoothCamLook = new THREE.Vector3();
  let camSmoothedInit = false;

  // ---- Floating HD-2D Battle Cinema Director Dock ----
  const dock = document.createElement('section');
  dock.className = 'trailer-director-dock';
  dock.setAttribute('aria-label', 'HD-2D 无缝大世界追逐战斗导演棚');
  dock.hidden = true;
  dock.innerHTML = `
    <div class="td-top">
      <div class="td-brand">
        <span class="td-badge">🎬 HD-2D 电影级战斗导演棚 · 8幕剧场版</span>
        <span class="td-status" id="td-status">就绪 · 宁静晨曦 → 流星护友 → 主角引走裂空座 → 谷地伏击奥义特写 → 精灵球收服与掌机展现</span>
      </div>
      <div class="td-top-actions">
        <button type="button" class="td-btn is-gold" id="td-play-reel">▶ 播放完整战斗片 (${Math.round(getTotalReelDuration())}s)</button>
        <button type="button" class="td-btn is-offline" id="td-render-offline" title="固定 1/60s 逐帧高画质渲染导出零丢帧 60fps WebM">🎞️ 60fps逐帧高画质渲染</button>
        <button type="button" class="td-btn is-rec" id="td-rec-reel">🔴 实时录制 (.webm)</button>
        <button type="button" class="td-btn" id="td-rec-manual">⏺ 手动录屏</button>
        <button type="button" class="td-btn" id="td-stop" hidden>⏹ 停止</button>
        <button type="button" class="td-btn is-collapse" id="td-collapse-dock" title="收起导演底栏，进入 100% 无遮挡全屏 2.35:1 观影模式">▾ 收起底栏</button>
        <button type="button" class="td-btn" id="td-toggle-ui" title="按 H 键快速切换隐藏/显示周围调试面板">👁️ 隐藏UI:开</button>
        <button type="button" class="td-btn is-close" id="td-close">✕ 退出片场</button>
      </div>
    </div>
    <div class="td-progress-wrap"><div class="td-progress-bar" id="td-progress-bar"></div></div>
    <div class="td-row">
      <span class="td-lbl">战斗分幕</span>
      <div class="td-pills" id="td-shots">
        ${SHOTS.map((s, i) => `<button type="button" class="td-pill" data-shot="${i}" title="${s.titleZh}">${s.shortLabel}</button>`).join('')}
      </div>
    </div>
    <div class="td-row is-controls">
      <label class="td-chk"><input type="checkbox" id="td-chk-optics" checked /> HD-2D光学(景深/泛光/丁达尔)</label>
      <div class="td-group">
        <span class="td-lbl">景深</span>
        <input type="range" id="td-dof-range" class="td-range" min="0" max="150" value="100" />
      </div>
      <div class="td-group">
        <input type="file" id="td-bgm-file" accept="audio/*" hidden />
        <button type="button" class="td-pill" id="td-bgm-upload" title="导入本地 MP3 / OGG / WAV 配乐并随视频同步混音导出">🎵 导入配乐</button>
        <button type="button" class="td-pill" id="td-bgm-clear" hidden title="清除自定义配乐，恢复内置电影鼓点配乐">✕</button>
        <span class="td-lbl" id="td-bgm-name">内置史诗鼓点</span>
      </div>
      <div class="td-group">
        <span class="td-lbl">BPM</span>
        <input type="number" id="td-bpm-input" class="td-bpm" min="60" max="200" value="128" />
        <label class="td-chk"><input type="checkbox" id="td-chk-beatsync" checked /> 节拍对齐</label>
      </div>
      <div class="td-group">
        <span class="td-lbl">布光</span>
        <select id="td-light-preset" class="td-select">
          <option value="auto" selected>随分幕自动</option>
          <option value="storm_night">⛈️ 雷暴激战</option>
          <option value="volcanic_dusk">🔥 陨石火光</option>
          <option value="dusk_amber">🌅 琥珀黄昏</option>
          <option value="verdant_sun">☀️ 阳光原野</option>
          <option value="dawn_glory">✨ 破晓晨曦</option>
        </select>
      </div>
      <div class="td-group">
        <span class="td-lbl">自由机位</span>
        <select id="td-cam-preset" class="td-select">
          <option value="wide_battle" selected>大远景战斗视角</option>
          <option value="orbit">缓慢环绕</option>
          <option value="closeup">奥义特写镜</option>
          <option value="dutch_action">斜角动作</option>
          <option value="aerial_reveal">高空微缩</option>
          <option value="free">自由鼠标</option>
        </select>
      </div>
      <label class="td-chk"><input type="checkbox" id="td-chk-letterbox" checked /> 2.35:1</label>
      <label class="td-chk"><input type="checkbox" id="td-chk-subs" checked /> 字幕</label>
      <label class="td-chk"><input type="checkbox" id="td-chk-sfx" checked /> 音效</label>
    </div>
  `;
  viewport.appendChild(dock);

  // Sleek corner pill shown only when dock is collapsed during full-viewport 2.35:1 cinema premiere!
  const miniControls = document.createElement('div');
  miniControls.className = 'trailer-mini-controls';
  miniControls.setAttribute('aria-label', '精简剧场控制条');
  miniControls.hidden = true;
  miniControls.innerHTML = `
    <button type="button" class="trailer-mini-btn is-stop" id="td-mini-stop">⏹ 停止</button>
    <span class="trailer-mini-sep" aria-hidden="true"></span>
    <button type="button" class="trailer-mini-btn" id="td-mini-expand">🎛 展开导演栏</button>
  `;
  viewport.appendChild(miniControls);

  const statusEl = dock.querySelector('#td-status') as HTMLElement;
  const progressBarEl = dock.querySelector('#td-progress-bar') as HTMLElement;
  const playReelBtn = dock.querySelector('#td-play-reel') as HTMLButtonElement;
  const offlineBtn = dock.querySelector('#td-render-offline') as HTMLButtonElement;
  const recReelBtn = dock.querySelector('#td-rec-reel') as HTMLButtonElement;
  const recManualBtn = dock.querySelector('#td-rec-manual') as HTMLButtonElement;
  const stopBtn = dock.querySelector('#td-stop') as HTMLButtonElement;
  const collapseDockBtn = dock.querySelector('#td-collapse-dock') as HTMLButtonElement;
  const toggleUiBtn = dock.querySelector('#td-toggle-ui') as HTMLButtonElement;
  const closeBtn = dock.querySelector('#td-close') as HTMLButtonElement;
  const miniStopBtn = miniControls.querySelector('#td-mini-stop') as HTMLButtonElement;
  const miniExpandBtn = miniControls.querySelector('#td-mini-expand') as HTMLButtonElement;
  const camSelect = dock.querySelector('#td-cam-preset') as HTMLSelectElement;
  const lightSelect = dock.querySelector('#td-light-preset') as HTMLSelectElement;
  const chkOptics = dock.querySelector('#td-chk-optics') as HTMLInputElement;
  const dofRange = dock.querySelector('#td-dof-range') as HTMLInputElement;
  const bgmFileInput = dock.querySelector('#td-bgm-file') as HTMLInputElement;
  const bgmUploadBtn = dock.querySelector('#td-bgm-upload') as HTMLButtonElement;
  const bgmClearBtn = dock.querySelector('#td-bgm-clear') as HTMLButtonElement;
  const bgmNameEl = dock.querySelector('#td-bgm-name') as HTMLElement;
  const bpmInput = dock.querySelector('#td-bpm-input') as HTMLInputElement;
  const chkBeatSync = dock.querySelector('#td-chk-beatsync') as HTMLInputElement;
  const chkLetterbox = dock.querySelector('#td-chk-letterbox') as HTMLInputElement;
  const chkSubs = dock.querySelector('#td-chk-subs') as HTMLInputElement;
  const chkSfx = dock.querySelector('#td-chk-sfx') as HTMLInputElement;
  const shotBtns = Array.from(dock.querySelectorAll<HTMLButtonElement>('#td-shots [data-shot]'));

  const refreshDurationLabel = () => {
    playReelBtn.textContent = `▶ 播放完整战斗片 (${Math.round(getTotalReelDuration())}s)`;
  };

  const syncBodyClasses = () => {
    const isCollapsedNow = isOpenFlag && dockCollapsed;
    const hideChromeForRec = (isRecordingFlag && stopRecordWhenReelEnds) || isOfflineRenderingFlag;
    document.body.classList.toggle('trailer-studio-open', isOpenFlag);
    document.body.classList.toggle('trailer-clean-stage', isOpenFlag && cleanStageFlag);
    document.body.classList.toggle('trailer-dock-collapsed', isCollapsedNow);
    document.body.classList.toggle('trailer-is-recording', isRecordingFlag || isOfflineRenderingFlag);
    toggleUiBtn.textContent = cleanStageFlag ? '👁️ 隐藏UI:开' : '👁️ 隐藏UI:关';
    overlayCanvas.style.display = isOpenFlag ? 'block' : 'none';
    cinemaFx.setVisible(isOpenFlag);
    dock.hidden = !isOpenFlag || (isRecordingFlag && stopRecordWhenReelEnds && !isOfflineRenderingFlag);
    miniControls.hidden = !isCollapsedNow || hideChromeForRec;
    miniStopBtn.hidden = playbackMode === 'idle' && !isOfflineRenderingFlag;
  };

  const syncShotHighlights = () => {
    for (let i = 0; i < shotBtns.length; i++) {
      shotBtns[i].classList.toggle('active', i === activeShotIdx && playbackMode !== 'idle');
    }
    stopBtn.hidden = playbackMode === 'idle' && !isOfflineRenderingFlag;
    miniStopBtn.hidden = playbackMode === 'idle' && !isOfflineRenderingFlag;
    dock.classList.toggle('is-playing', playbackMode !== 'idle' || isOfflineRenderingFlag);
  };

  let lastLabRef: CombatLabController | null = null;
  let lastModelScale = 1;

  const hideAllStageActors = () => {
    stageGroup.visible = false;
    for (const id of STAGE_PMD_ACTOR_IDS) {
      stageActors[id].setVisible(false);
    }
    rayquazaStormAura.root.visible = false;
    releaseFlashA.visible = false;
    releaseFlashB.visible = false;
    protectShield.clear();
    guardianCastAura.clear();
    summonPokeballs.reset();
    capturePokeball.reset();
    afterimagePool.clear();
    dustPool.clear();
  };

  const triggerImpactFx = (params: SkillEventImpactFx) => {
    if (params.hitstopSec && params.hitstopSec > 0 && autoImpactFxEnabled) {
      hitstopRemaining = Math.max(hitstopRemaining, params.hitstopSec);
    }
    if (params.slowMoScale && params.slowMoDurSec && autoImpactFxEnabled) {
      slowMoScale = params.slowMoScale;
      slowMoRemaining = Math.max(slowMoRemaining, params.slowMoDurSec);
    }
    if (params.flash && params.flash > 0) {
      impactFlashAlpha = Math.max(impactFlashAlpha, params.flash);
      impactFlashHex = params.flashHex ?? '#ffffff';
    }
    if (params.speedlines && params.speedlines > 0) {
      speedlinesAlpha = Math.max(speedlinesAlpha, params.speedlines);
    }
    if (params.bassBoom) audio.playBassBoom(1.1);
  };

  const resolveStageOffsetWorld = (
    lab: CombatLabController,
    offset: readonly [number, number, number],
    s: number,
  ): THREE.Vector3 => {
    const wx = (battleAnchor.x + offset[0]) * s;
    const wz = (battleAnchor.z + offset[2]) * s;
    const wy = lab.getTerrainHeightAt(wx / s, wz / s) * s + offset[1] * s;
    return new THREE.Vector3(wx, wy, wz);
  };

  const applyHitRayquaza = (intensity: number, calmDown?: boolean) => {
    const rq = stageActors.rayquaza;
    rq.hitFlash = Math.max(rq.hitFlash, intensity);
    rayquazaRecoil = Math.max(rayquazaRecoil, intensity);
    dustPool.spawnBurst(liveActorPos.rayquaza, 12, 0xfff3bf);
    if (calmDown) {
      rayquazaCalmed = true;
    }
  };

  const buildScheduledCuesForShot = (spec: ScreenplayShot): ScheduledCue[] => {
    const cues: ScheduledCue[] = [];

    for (const ev of spec.skillEvents) {
      cues.push({
        at: ev.at,
        fired: false,
        run: () => {
          const lab = getCombatLab?.() ?? lastLabRef;
          const s = lastModelScale;
          if (lab) {
            const casterMeta = ACTOR_CANONICAL_META[ev.caster];
            const casterLive = liveActorPos[ev.caster];
            const castH = casterMeta.castHeightOffset * s;
            const originX = casterLive.x;
            const originY = casterLive.y + castH;
            const originZ = casterLive.z;

            let targetWorld: THREE.Vector3;
            if (ev.targetActor) {
              const targetLive = liveActorPos[ev.targetActor];
              const targetMeta = ACTOR_CANONICAL_META[ev.targetActor];
              targetWorld = new THREE.Vector3(
                targetLive.x,
                targetLive.y + targetMeta.scale * 0.36 * s,
                targetLive.z,
              );
            } else if (ev.targetOffset) {
              targetWorld = resolveStageOffsetWorld(lab, ev.targetOffset, s);
            } else {
              targetWorld = new THREE.Vector3(originX, originY, originZ);
            }

            const castOpts: CombatLabCastOptions = {
              fromPos: { x: originX / s, y: originY / s, z: originZ / s },
              getCasterPos: (out: THREE.Vector3) => {
                const live = liveActorPos[ev.caster];
                out.set(live.x / s, (live.y + castH) / s, live.z / s);
                return true;
              },
              skipCompanionMotion: true,
            };

            if (!ev.skipWorldSkillVfx) {
              lab.castRealSkill(
                ev.skillId,
                { x: targetWorld.x / s, y: targetWorld.y / s, z: targetWorld.z / s },
                ev.chargeMult,
                castOpts,
              );
            }

            if (ev.triggerShield) {
              const shieldPos = resolveStageOffsetWorld(lab, ev.triggerShield.offset, s);
              protectShield.trigger(shieldPos, ev.triggerShield.durSec, ev.triggerShield.colorHex);
            }
            if (ev.spawnDust) {
              const dustPos = resolveStageOffsetWorld(lab, ev.spawnDust.offset, s);
              dustPool.spawnBurst(dustPos, ev.spawnDust.count, ev.spawnDust.tintHex);
            }
          }

          // Dynamic storm-sky elemental flashes when iconic moves fire during unified Tempest Storm (Shots 2–7)!
          if (ev.skillId === 'flamethrower' || ev.skillId === 'flare_blitz') {
            stormElementFlash = { kind: 'fire', remaining: 0.55, duration: 0.55 };
          } else if (ev.skillId === 'solar_beam') {
            stormElementFlash = { kind: 'solar', remaining: 0.65, duration: 0.65 };
          } else if (ev.skillId === 'thunderbolt') {
            stormElementFlash = { kind: 'electric', remaining: 0.16, duration: 0.16 };
          }

          if (ev.deployTeam) {
            deployBurst = 1.0;
          }
          if (ev.rimHex !== undefined && ev.rimStrength) {
            globalRimHex = ev.rimHex;
            globalRimStrength = Math.min(MAX_SPRITE_RIM_STRENGTH, Math.max(globalRimStrength, ev.rimStrength));
          }
          if (ev.hitRayquaza) {
            applyHitRayquaza(ev.hitRayquaza.intensity, ev.hitRayquaza.calmDown);
          }
          if (ev.impactFx) {
            triggerImpactFx(ev.impactFx);
          }
          if (ev.foley) {
            audio.playFoley(ev.foley);
          }
        },
      });

      if (ev.followUpImpact) {
        const fu = ev.followUpImpact;
        cues.push({
          at: ev.at + fu.delaySec,
          fired: false,
          run: () => {
            const lab = getCombatLab?.() ?? lastLabRef;
            const s = lastModelScale;
            if (lab && fu.spawnDust) {
              const dustPos = resolveStageOffsetWorld(lab, fu.spawnDust.offset, s);
              dustPool.spawnBurst(dustPos, fu.spawnDust.count, fu.spawnDust.tintHex);
            }
            if (fu.rimHex !== undefined && fu.rimStrength) {
              globalRimHex = fu.rimHex;
              globalRimStrength = Math.min(MAX_SPRITE_RIM_STRENGTH, Math.max(globalRimStrength, fu.rimStrength));
            }
            if (fu.hitRayquaza) {
              applyHitRayquaza(fu.hitRayquaza.intensity, fu.hitRayquaza.calmDown);
            }
            if (fu.impactFx) {
              triggerImpactFx(fu.impactFx);
            }
            if (fu.foley) {
              audio.playFoley(fu.foley);
            }
          },
        });
      }
    }

    // Authentic Pokémon cries from `public/cries/<dexId>.mp3` routed through masterGain (speakers + WebM)!
    for (const cry of getTrailerCryCuesForShot(spec.id)) {
      cues.push({
        at: cry.at,
        fired: false,
        run: () => {
          audio.playPokemonCry(cry.dexId, {
            volume: cry.volume,
            playbackRate: cry.playbackRate,
          });
        },
      });
    }

    cues.sort((a, b) => a.at - b.at);
    return cues;
  };

  /**
   * Computes `battleAnchor` directly along ONE unbroken continuous physical trail (`reelBaseOrigin + pursuitOffset`),
   * calling `findContinuousPursuitCorridor3D` ONCE per reel — ZERO per-shot terrain pocket hops!
   */
  const resolveShotContinuousAnchor = (lab: CombatLabController, spec: ScreenplayShot) => {
    if (!reelBaseOrigin || reelBaseLabRef !== lab) {
      const sp = lab.getSpawnOrigin();
      const corridor = resolveContinuousTrailOrigin3D({
        originX: sp[0],
        originZ: sp[2],
        shots: SHOTS,
        getTerrainHeight: lab.getTerrainHeightAt,
      });
      reelBaseOrigin = { x: corridor.x, z: corridor.z };
      reelBaseLabRef = lab;
    }
    const xz = getShotContinuousAnchorXZ(reelBaseOrigin, spec.pursuitOffset);
    const y = lab.getTerrainHeightAt(xz.x, xz.z);
    battleAnchor.set(xz.x, y, xz.z);
    battleAnchorReady = true;
  };

  const syncStageClearingAt = (lab: CombatLabController, cx: number, cz: number, force = false) => {
    if (
      !force &&
      Number.isFinite(lastStageClearingX) &&
      Number.isFinite(lastStageClearingZ) &&
      Math.hypot(cx - lastStageClearingX, cz - lastStageClearingZ) < 2.5
    ) {
      return;
    }
    lastStageClearingX = cx;
    lastStageClearingZ = cz;
    lab.setStageClearing({ x: cx, z: cz }, TRAILER_STAGE_CLEARING.radius);
  };

  const beginShotNow = (index: number, lab: CombatLabController | null) => {
    const spec = SHOTS[index];
    if (!spec) return;
    activeShotIdx = index;
    activeSubCutId = '';
    lastSolvedAzimuthDeg = undefined;
    redNeedsFaceSync = true;
    moodShiftApplied = false;
    cutInLetterboxBoost = 0;
    shotAge = 0;
    camSmoothedInit = false;
    audio.setMood(spec.bgmMood);
    activeBossBanner = null;
    activeTitleCard = null;
    hitstopRemaining = 0;
    slowMoRemaining = 0;
    slowMoScale = 1.0;
    globalRimStrength = 0;
    deployBurst = 0;
    stormElementFlash = null;
    openingFadeBlackAlpha = index === 0 ? 1 : 0;
    rayquazaCalmed = Boolean(spec.captureTimeline) || !spec.actors.rayquaza;
    rayquazaRecoil = 0;
    protectShield.clear();
    guardianCastAura.clear();
    summonPokeballs.reset();
    capturePokeball.reset();
    afterimagePool.clear();
    dustPool.clear();
    cinemaFx.clearAll();
    cinemaFx.setSubtitle(null);

    for (const id of ALL_ACTOR_IDS) {
      afterimageAccByActor[id] = 0;
      footDustAccByActor[id] = 0;
      liveActorFacing[id] = { x: id === 'rayquaza' ? -1 : 1, z: 0.25 };
    }
    for (const id of STAGE_PMD_ACTOR_IDS) {
      stageActors[id].hitFlash = 0;
    }

    shotCues = buildScheduledCuesForShot(spec);

    const resolvedLab = lab ?? getCombatLab?.() ?? lastLabRef;
    if (resolvedLab) {
      lastLabRef = resolvedLab;
      // ALWAYS hide grey test deck, static practice dummies, colored balls & aura rings!
      resolvedLab.setPracticeActorsHidden(true);
      // ALWAYS hide auto-following companion Pikachu during screenplay playback so stagePikachu executes
      // independent tactical choreography while Red directs from flank vantage!
      resolvedLab.setCompanionHidden(true);

      // SINGLE SEAMLESS INFINITE WORLD: ZERO `lab.rerollWorld(...)` calls & ZERO disconnected pocket jumps!
      if (spec.resetLabArena) {
        resolvedLab.resetArena();
      }
      resolveShotContinuousAnchor(resolvedLab, spec);
      sceneSettleFrames = Math.max(sceneSettleFrames, 1);

      if (spec.fastForwardRecoverySec && spec.fastForwardRecoverySec > 0) {
        resolvedLab.fastForwardRecovery(spec.fastForwardRecoverySec);
      }

      resolvedLab.clearActiveVfx();
      resolvedLab.setPracticeActorsHidden(true);
      resolvedLab.setCompanionHidden(true);
      resolvedLab.setEnvWeather(spec.weather, spec.tempC);
      syncStageClearingAt(
        resolvedLab,
        battleAnchor.x + TRAILER_STAGE_CLEARING.dx,
        battleAnchor.z + TRAILER_STAGE_CLEARING.dz,
        true,
      );
    }

    statusEl.textContent = `🎬 [${index + 1}/${SHOTS.length}] ${spec.titleZh}`;
    syncShotHighlights();
  };

  const performSceneAndBegin = (index: number) => {
    const spec = SHOTS[index];
    if (!spec) return;
    if (getCurrentScene() !== 'combat-lab') {
      switchingScene = true;
      hideAllStageActors();
      statusEl.textContent = '🎬 正在进入 3D 像素旷野战场…';
      void onSelectScene('combat-lab').then(() => {
        sceneSettleFrames = 2;
        switchingScene = false;
        beginShotNow(index, getCombatLab?.() ?? lastLabRef);
      });
    } else {
      beginShotNow(index, getCombatLab?.() ?? lastLabRef);
    }
  };

  const requestShotTransition = (index: number, useWipe: boolean) => {
    const spec = SHOTS[index];
    if (!spec) return;
    const tr = useWipe ? spec.transitionIn : undefined;
    // Crisp filmic `hard_cut` transitions jump immediately with zero colored flash / wipe delay!
    if (tr && tr.kind !== 'hard_cut') {
      activeTransition = {
        kind: tr.kind,
        phase: 'in',
        t: 0,
        accentHex: tr.accentHex ?? '#ffe066',
      };
      pendingTransitionTargetIdx = index;
      audio.playFoley(tr.kind === 'slash_cut' ? 'slash' : 'whoosh');
      return;
    }
    performSceneAndBegin(index);
  };

  const stopPlayback = () => {
    offlineCancelRequested = true;
    playbackMode = 'idle';
    dockCollapsed = false;
    activeShotIdx = -1;
    activeSubCutId = '';
    lastSolvedAzimuthDeg = undefined;
    redNeedsFaceSync = true;
    moodShiftApplied = false;
    cutInLetterboxBoost = 0;
    openingFadeBlackAlpha = 0;
    stormElementFlash = null;
    lastStageClearingX = NaN;
    lastStageClearingZ = NaN;
    audio.setMood('none');
    audio.stopCustomTrack();
    shotAge = 0;
    shotCues = [];
    switchingScene = false;
    sceneSettleFrames = 0;
    activeTransition = null;
    pendingTransitionTargetIdx = -1;
    activeBossBanner = null;
    manualSkillCutIn = null;
    activeTitleCard = null;
    hitstopRemaining = 0;
    slowMoRemaining = 0;
    slowMoScale = 1.0;
    hideAllStageActors();
    cinemaFx.clearAll();
    cinemaFx.setSubtitle(null);
    const labNow = getCombatLab?.() ?? lastLabRef;
    labNow?.setCompanionHidden(false);
    // Keep test deck & static dummies hidden while still inside Director Studio!
    labNow?.setPracticeActorsHidden(isOpenFlag);
    labNow?.setStageClearing(null);
    labNow?.setCameraSightlineClearance(null);
    progressBarEl.style.width = '0%';
    statusEl.textContent = `就绪 · 点击「播放完整战斗片」观看 ${SHOTS.length} 幕零卡顿大世界追逐与掌机定版！`;
    syncBodyClasses();
    syncShotHighlights();
    if (isRecordingFlag && stopRecordWhenReelEnds && !isOfflineRenderingFlag) stopRecording();
  };

  const downloadRecordedBlob = (blob: Blob, prefix: string) => {
    const url = URL.createObjectURL(blob);
    const aEl = document.createElement('a');
    aEl.href = url;
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    aEl.download = `${prefix}-${stamp}.webm`;
    document.body.appendChild(aEl);
    aEl.click();
    aEl.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const startRecording = (autoStopAtReelEnd: boolean) => {
    if (isRecordingFlag || isOfflineRenderingFlag) return;
    if (typeof MediaRecorder === 'undefined' || typeof recordCanvas.captureStream !== 'function') {
      statusEl.textContent = '⚠️ 当前浏览器不支持 Canvas MediaRecorder 录屏，请使用 Chrome / Edge';
      return;
    }
    const w = Math.max(640, Math.min(1920, viewport.clientWidth || 1280));
    const h = Math.max(360, Math.min(1080, viewport.clientHeight || 720));
    recordCanvas.width = w;
    recordCanvas.height = h;
    recordedChunks = [];
    stopRecordWhenReelEnds = autoStopAtReelEnd;

    const videoStream = recordCanvas.captureStream(60);
    const dest = audio.getMediaStreamDestination();
    const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
    if (dest) tracks.push(...dest.stream.getAudioTracks());
    const combined = new MediaStream(tracks);
    const mimeCandidates = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm;codecs=vp9',
      'video/webm',
    ];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? '';
    try {
      mediaRecorder = mimeType
        ? new MediaRecorder(combined, { mimeType, videoBitsPerSecond: 14_000_000 })
        : new MediaRecorder(combined, { videoBitsPerSecond: 14_000_000 });
    } catch {
      mediaRecorder = new MediaRecorder(videoStream);
    }
    mediaRecorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) recordedChunks.push(ev.data);
    };
    mediaRecorder.onstop = () => {
      isRecordingFlag = false;
      stopRecordWhenReelEnds = false;
      recManualBtn.textContent = '⏺ 手动录屏';
      recManualBtn.classList.remove('is-recording');
      recReelBtn.disabled = false;
      offlineBtn.disabled = false;
      syncBodyClasses();
      if (recordedChunks.length > 0) {
        const blob = new Blob(recordedChunks, { type: mediaRecorder?.mimeType || 'video/webm' });
        downloadRecordedBlob(blob, 'poke-pocket-hd2d-battle-trailer');
        statusEl.textContent = `✅ 宣传片实时录制完成 (${(blob.size / (1024 * 1024)).toFixed(1)} MB .webm)！`;
      }
      mediaRecorder = null;
      recordedChunks = [];
    };

    mediaRecorder.start(200);
    isRecordingFlag = true;
    recManualBtn.textContent = '⏹ 停止并导出 (.webm)';
    recManualBtn.classList.add('is-recording');
    recReelBtn.disabled = true;
    offlineBtn.disabled = true;
    syncBodyClasses();
    statusEl.textContent = autoStopAtReelEnd
      ? '🔴 正在实时录制 8 幕无缝追逐与掌机定版宣传片 (60fps + 音频)…'
      : '🔴 正在手动录制 60fps 战斗宣传片素材…';
  };

  const stopRecording = () => {
    if (!isRecordingFlag || !mediaRecorder) return;
    if (mediaRecorder.state !== 'inactive') mediaRecorder.stop();
  };

  const startOfflineRender60fps = async () => {
    if (isOfflineRenderingFlag || isRecordingFlag) return;
    if (!onStepOfflineFrame || typeof MediaRecorder === 'undefined' || typeof recordCanvas.captureStream !== 'function') {
      statusEl.textContent = '⚠️ 当前环境不支持 60fps 逐帧离线渲染导出';
      return;
    }
    if (!isOpenFlag) open();
    cleanStageFlag = true;
    isOfflineRenderingFlag = true;
    offlineCancelRequested = false;
    recReelBtn.disabled = true;
    recManualBtn.disabled = true;
    offlineBtn.disabled = true;
    playReelBtn.disabled = true;

    const w = Math.max(960, Math.min(1920, viewport.clientWidth || 1280));
    const h = Math.max(540, Math.min(1080, viewport.clientHeight || 720));
    recordCanvas.width = w;
    recordCanvas.height = h;

    const videoStream = recordCanvas.captureStream(0);
    const vTrack = videoStream.getVideoTracks()[0] as (MediaStreamTrack & { requestFrame?: () => void }) | undefined;
    const dest = audio.getMediaStreamDestination();
    const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
    if (dest) tracks.push(...dest.stream.getAudioTracks());
    const combined = new MediaStream(tracks);
    const mimeCandidates = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp9', 'video/webm'];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? '';

    const chunks: Blob[] = [];
    let rec: MediaRecorder;
    try {
      rec = mimeType
        ? new MediaRecorder(combined, { mimeType, videoBitsPerSecond: 18_000_000 })
        : new MediaRecorder(combined, { videoBitsPerSecond: 18_000_000 });
    } catch {
      rec = new MediaRecorder(videoStream);
    }
    rec.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    const donePromise = new Promise<void>((resolve) => {
      rec.onstop = () => resolve();
    });

    totalReelElapsed = 0;
    reelBaseOrigin = null;
    reelBaseLabRef = null;
    dockCollapsed = true;
    playbackMode = 'reel';
    isRecordingFlag = true;
    stopRecordWhenReelEnds = false;
    void audio.preloadCries(TRAILER_CRY_DEX_IDS);
    syncBodyClasses();
    syncShotHighlights();

    performSceneAndBegin(0);
    while (switchingScene && !offlineCancelRequested) {
      await new Promise((r) => window.setTimeout(r, 12));
    }

    audio.startCustomTrack(0);
    rec.start(250);

    const fixedDt = 1 / 60;
    const estTotalFrames = Math.ceil((getTotalReelDuration() + 2.5) * 60);
    let renderedFrames = 0;
    let simTimeSec = performance.now() * 0.001;

    try {
      while (playbackMode === 'reel' && !offlineCancelRequested && renderedFrames < estTotalFrames + 360) {
        if (switchingScene) {
          await new Promise((r) => window.setTimeout(r, 10));
          continue;
        }
        simTimeSec += fixedDt;
        onStepOfflineFrame(fixedDt, simTimeSec);
        vTrack?.requestFrame?.();
        renderedFrames++;

        if (renderedFrames % 12 === 0) {
          const pct = Math.min(99, Math.round((renderedFrames / Math.max(1, estTotalFrames)) * 100));
          statusEl.textContent = `🎞️ 60fps 逐帧高画质渲染中 ${pct}% (${renderedFrames}/${estTotalFrames} 帧) · 点击停止可取消`;
        }
        await new Promise((r) => window.setTimeout(r, 16));
      }
    } finally {
      audio.stopCustomTrack();
      if (rec.state !== 'inactive') rec.stop();
      await donePromise;
      isRecordingFlag = false;
      isOfflineRenderingFlag = false;
      recReelBtn.disabled = false;
      recManualBtn.disabled = false;
      offlineBtn.disabled = false;
      playReelBtn.disabled = false;
      const wasCancelled = offlineCancelRequested;
      offlineCancelRequested = false;
      syncBodyClasses();
      syncShotHighlights();

      if (!wasCancelled && chunks.length > 0) {
        const blob = new Blob(chunks, { type: rec.mimeType || 'video/webm' });
        downloadRecordedBlob(blob, 'poke-pocket-hd2d-battle-60fps');
        statusEl.textContent = `✅ 60fps 逐帧高画质成片导出完成 (${renderedFrames} 帧 · ${(blob.size / (1024 * 1024)).toFixed(1)} MB .webm)！`;
      } else if (wasCancelled) {
        statusEl.textContent = '⏹ 已取消逐帧渲染导出';
      }
    }
  };

  const playFullReel = (recordAndDownload = false) => {
    if (isOfflineRenderingFlag) return;
    if (!isOpenFlag) open();
    cleanStageFlag = true;
    // Auto-collapse dock on full-reel premiere so the user gets a 100% unobstructed 2.35:1 cinema frame!
    dockCollapsed = true;
    void audio.preloadCries(TRAILER_CRY_DEX_IDS);
    syncBodyClasses();
    totalReelElapsed = 0;
    reelBaseOrigin = null;
    reelBaseLabRef = null;
    playbackMode = 'reel';
    if (recordAndDownload) startRecording(true);
    audio.startCustomTrack(0);
    requestShotTransition(0, false);
  };

  const playSingleShot = (shotIndex: number) => {
    if (isOfflineRenderingFlag) return;
    if (!isOpenFlag) open();
    const clamped = Math.max(0, Math.min(SHOTS.length - 1, shotIndex));
    playbackMode = 'single';
    void audio.preloadCries(TRAILER_CRY_DEX_IDS);
    audio.stopCustomTrack();
    requestShotTransition(clamped, false);
  };

  const open = (openOpts?: { autoplayReel?: boolean }) => {
    isOpenFlag = true;
    cleanStageFlag = true;
    dockCollapsed = false;
    void audio.preloadCries(TRAILER_CRY_DEX_IDS);
    const labNow = getCombatLab?.() ?? lastLabRef;
    labNow?.setPracticeActorsHidden(true);
    syncBodyClasses();
    if (openOpts?.autoplayReel) playFullReel(false);
  };

  const close = () => {
    offlineCancelRequested = true;
    isOpenFlag = false;
    dockCollapsed = false;
    reelBaseOrigin = null;
    reelBaseLabRef = null;
    if (isRecordingFlag) stopRecording();
    stopPlayback();
    cinemaFx.reset();
    const labNow = getCombatLab?.() ?? lastLabRef;
    labNow?.setCompanionHidden(false);
    labNow?.setPracticeActorsHidden(false);
    syncBodyClasses();
  };

  // ---- Wire Controls ----
  playReelBtn.addEventListener('click', () => playFullReel(false));
  offlineBtn.addEventListener('click', () => void startOfflineRender60fps());
  recReelBtn.addEventListener('click', () => playFullReel(true));
  recManualBtn.addEventListener('click', () => {
    if (isRecordingFlag) stopRecording();
    else startRecording(false);
  });
  stopBtn.addEventListener('click', () => stopPlayback());
  collapseDockBtn.addEventListener('click', () => {
    dockCollapsed = true;
    syncBodyClasses();
  });
  miniExpandBtn.addEventListener('click', () => {
    dockCollapsed = false;
    syncBodyClasses();
  });
  miniStopBtn.addEventListener('click', () => stopPlayback());
  toggleUiBtn.addEventListener('click', () => {
    cleanStageFlag = !cleanStageFlag;
    syncBodyClasses();
  });
  closeBtn.addEventListener('click', () => close());
  shotBtns.forEach((btn) => {
    btn.addEventListener('click', () => playSingleShot(Number(btn.dataset.shot ?? 0)));
  });
  camSelect.addEventListener('change', () => {
    manualCamPreset = camSelect.value as TrailerCameraPresetId;
    camSmoothedInit = false;
    lastSolvedAzimuthDeg = undefined;
  });
  lightSelect.addEventListener('change', () => {
    manualLightingPreset = lightSelect.value as TrailerLightingPresetId;
  });
  chkOptics.addEventListener('change', () => {
    hd2dOpticsEnabled = chkOptics.checked;
  });
  dofRange.addEventListener('input', () => {
    dofIntensityScale = Number(dofRange.value) / 100;
  });
  bgmUploadBtn.addEventListener('click', () => bgmFileInput.click());
  bgmFileInput.addEventListener('change', () => {
    const file = bgmFileInput.files?.[0];
    if (!file) return;
    statusEl.textContent = `🎵 正在解码配乐 ${file.name}…`;
    void audio
      .loadCustomAudioFile(file)
      .then((info) => {
        bgmNameEl.textContent = `🎵 ${info.name.slice(0, 16)} (${Math.round(info.durationSec)}s)`;
        bgmClearBtn.hidden = false;
        statusEl.textContent = `✅ 已加载自定义配乐：${info.name}（将随预览和 .webm 同步播放与混音！）`;
      })
      .catch((err) => {
        statusEl.textContent = `⚠️ 配乐解码失败：${err instanceof Error ? err.message : '不支持的音频格式'}`;
      });
    bgmFileInput.value = '';
  });
  bgmClearBtn.addEventListener('click', () => {
    audio.clearCustomAudio();
    bgmNameEl.textContent = '内置史诗鼓点';
    bgmClearBtn.hidden = true;
    statusEl.textContent = '已切换回内置史诗打击乐与管弦配乐';
  });
  bpmInput.addEventListener('change', () => {
    audio.setBpm(Number(bpmInput.value) || 128);
    bpmInput.value = String(audio.getBpm());
    refreshDurationLabel();
  });
  chkBeatSync.addEventListener('change', () => {
    audio.setBeatSyncEnabled(chkBeatSync.checked);
    refreshDurationLabel();
  });
  chkLetterbox.addEventListener('change', () => {
    letterboxEnabled = chkLetterbox.checked;
  });
  chkSubs.addEventListener('change', () => {
    subtitlesEnabled = chkSubs.checked;
  });
  chkSfx.addEventListener('change', () => {
    audio.setEnabled(chkSfx.checked);
  });

  const onKeyDown = (e: KeyboardEvent) => {
    if (!isOpenFlag) return;
    if (e.target instanceof Element && e.target.matches('input,select,textarea')) return;
    const k = e.key.toLowerCase();
    if (k === 'h') {
      cleanStageFlag = !cleanStageFlag;
      syncBodyClasses();
    } else if (k === 'escape') {
      if (isOfflineRenderingFlag) offlineCancelRequested = true;
      else if (isRecordingFlag) stopRecording();
      else if (playbackMode !== 'idle') stopPlayback();
      else close();
    }
  };
  window.addEventListener('keydown', onKeyDown);

  // ---- Draw Base Cinema Canvas Overlay (Speedlines, Flash, Transitions, Letterbox, Boss Card, Captions) ----
  // Full-screen anime skill cut-ins, capture FX, and 3D handheld console reveal are rendered by `trailerCinemaFxOverlay`!
  const drawCinemaOverlay = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    const barFrac = 0.108 + cutInLetterboxBoost * 0.032;
    const barH = Math.round(h * barFrac * letterboxAnim);
    const safeTop = barH;
    const safeBottom = h - barH;
    const safeH = Math.max(120, safeBottom - safeTop);

    // 1. Anime Radial Speedlines
    if (speedlinesAlpha > 0.02) {
      ctx.save();
      ctx.translate(w * 0.5, h * 0.5);
      const maxR = Math.hypot(w, h) * 0.62;
      const innerR = Math.min(w, h) * 0.27;
      ctx.strokeStyle = `rgba(255, 253, 240, ${(speedlinesAlpha * 0.62).toFixed(3)})`;
      for (let i = 0; i < 44; i++) {
        const a = (i / 44) * Math.PI * 2 + Math.sin(uiElapsedClock * 18 + i * 2.1) * 0.03;
        const r0 = innerR * (0.86 + ((i * 37) % 10) * 0.045);
        ctx.lineWidth = i % 3 === 0 ? 3.2 : 1.6;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
        ctx.lineTo(Math.cos(a) * maxR, Math.sin(a) * maxR);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. Impact Flash
    if (impactFlashAlpha > 0.015) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.84, impactFlashAlpha);
      ctx.fillStyle = impactFlashHex;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    // 3. Pro Cinema Beat-Synced Transitions
    if (activeTransition) {
      const tr = activeTransition;
      const cov = tr.phase === 'in' ? easeOutCubic(tr.t) : tr.phase === 'hold' ? 1 : 1 - easeOutCubic(tr.t);
      ctx.save();
      if (tr.kind === 'beat_flash') {
        ctx.fillStyle = tr.accentHex;
        ctx.globalAlpha = cov * 0.92;
        ctx.fillRect(0, safeTop, w, safeH);
      } else if (tr.kind === 'slash_cut') {
        const pSlash = tr.phase === 'in' ? easeOutCubic(tr.t) : tr.phase === 'hold' ? 1.0 : 1 + easeOutCubic(tr.t);
        const cx = (pSlash - 0.16) * w * 1.24;
        const slashW = w * 1.15;
        const slant = w * 0.22;
        ctx.beginPath();
        ctx.moveTo(cx - slashW + slant, safeTop);
        ctx.lineTo(cx + slant, safeTop);
        ctx.lineTo(cx - slant, safeBottom);
        ctx.lineTo(cx - slashW - slant, safeBottom);
        ctx.closePath();
        ctx.fillStyle = 'rgba(8, 10, 18, 0.96)';
        ctx.fill();
        ctx.strokeStyle = tr.accentHex;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(cx + slant, safeTop);
        ctx.lineTo(cx - slant, safeBottom);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(cx + slant - 5, safeTop);
        ctx.lineTo(cx - slant - 5, safeBottom);
        ctx.stroke();
      } else if (tr.kind === 'dawn_bloom') {
        const rMax = Math.hypot(w, h) * (0.38 + cov * 0.58);
        const bg = ctx.createRadialGradient(w * 0.5, h * 0.44, 10, w * 0.5, h * 0.44, rMax);
        bg.addColorStop(0, `rgba(255, 253, 238, ${(cov * 0.98).toFixed(3)})`);
        bg.addColorStop(0.55, `rgba(255, 228, 150, ${(cov * 0.9).toFixed(3)})`);
        bg.addColorStop(1, `rgba(255, 195, 110, ${(cov * 0.55).toFixed(3)})`);
        ctx.fillStyle = bg;
        ctx.fillRect(0, safeTop, w, safeH);
      } else {
        const sweep = tr.phase === 'in' ? easeOutCubic(tr.t) : tr.phase === 'hold' ? 1.0 : 1 + easeOutCubic(tr.t);
        const leadX = (sweep - 0.08) * w * 1.18;
        const bandW = w * 1.35;
        const grad = ctx.createLinearGradient(leadX - bandW, 0, leadX, 0);
        grad.addColorStop(0, 'rgba(12, 16, 26, 0)');
        grad.addColorStop(0.25, 'rgba(14, 18, 30, 0.96)');
        grad.addColorStop(0.75, 'rgba(255, 238, 185, 0.94)');
        grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, safeTop, w, safeH);
      }
      ctx.restore();
    }

    // 4. 2.35:1 Matte Cinema Letterbox Bars (with extra anime cut-in squeeze)
    if (barH > 0) {
      ctx.fillStyle = '#05060b';
      ctx.fillRect(0, 0, w, barH);
      ctx.fillRect(0, h - barH, w, barH);
      ctx.fillStyle = 'rgba(255, 224, 102, 0.2)';
      ctx.fillRect(0, barH, w, 1);
      ctx.fillRect(0, h - barH - 1, w, 1);
    }

    // 5. Boss Warning Slash Card
    if (activeBossBanner && activeBossBanner.alpha > 0.02 && subtitlesEnabled) {
      const bb = activeBossBanner;
      ctx.save();
      ctx.globalAlpha = bb.alpha;
      const bx = Math.round(32 - (1 - bb.slide01) * 90);
      const by = Math.round(safeTop + 30);
      const bw = 418;
      const bh = 96;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + bw, by);
      ctx.lineTo(bx + bw - 26, by + bh);
      ctx.lineTo(bx, by + bh);
      ctx.closePath();
      ctx.fillStyle = 'rgba(12, 8, 18, 0.88)';
      ctx.fill();
      ctx.fillStyle = '#e03131';
      ctx.fillRect(bx, by, 8, bh);
      ctx.fillStyle = 'rgba(255, 107, 107, 0.85)';
      ctx.fillRect(bx + 8, by, bw - 14, 3);
      ctx.fillStyle = 'rgba(81, 207, 102, 0.85)';
      ctx.fillRect(bx + 8, by + bh - 3, bw - 36, 3);
      ctx.font = '700 12px "Fusion Pixel", monospace';
      ctx.fillStyle = '#ff8787';
      ctx.fillText(bb.eyebrow, bx + 22, by + 24);
      ctx.font = '900 34px "Fusion Pixel", monospace';
      ctx.fillStyle = '#fffdf5';
      ctx.fillText(bb.titleZh, bx + 22, by + 63);
      ctx.font = '700 12px "Fusion Pixel", monospace';
      ctx.fillStyle = '#8ce99a';
      ctx.fillText(bb.subEn, bx + 22, by + 84);
      ctx.restore();
    }

    // 6. Fallback Title Slate (suppressed whenever the 3D POKé POCKET Handheld Console Reveal handles the title!)
    //    Film-grade floating subtitles (zero grey box!) are rendered exclusively via `cinemaFx.setSubtitle(...)`.
    const consoleActive = cinemaFx.getState().consoleReveal.progress01 > 0.04;
    if (activeTitleCard && activeTitleCard.alpha > 0.02 && subtitlesEnabled && !consoleActive) {
      const tc = activeTitleCard;
      ctx.save();
      ctx.globalAlpha = tc.alpha;
      const midY = h * 0.46;
      const halo = ctx.createRadialGradient(w * 0.5, midY + 16, 20, w * 0.5, midY + 16, Math.max(w, h) * 0.44);
      halo.addColorStop(0, 'rgba(7, 12, 24, 0.56)');
      halo.addColorStop(0.55, 'rgba(7, 12, 24, 0.22)');
      halo.addColorStop(1, 'rgba(7, 12, 24, 0.0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, safeTop, w, safeH);
      ctx.textAlign = 'center';
      ctx.font = '700 13px "Fusion Pixel", monospace';
      ctx.fillStyle = '#8ce99a';
      ctx.fillText(tc.eyebrow, w * 0.5, midY - 40);
      ctx.font = '900 58px "Fusion Pixel", monospace';
      ctx.fillStyle = '#090b12';
      ctx.fillText(tc.mainTitle, w * 0.5 + 4, midY + 18);
      const grad = ctx.createLinearGradient(0, midY - 30, 0, midY + 22);
      grad.addColorStop(0, '#fffdf5');
      grad.addColorStop(0.55, '#ffe066');
      grad.addColorStop(1, '#ff922b');
      ctx.fillStyle = grad;
      ctx.fillText(tc.mainTitle, w * 0.5, midY + 14);
      ctx.font = '700 24px "Fusion Pixel", monospace';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(tc.subTitle, w * 0.5, midY + 56);
      ctx.fillStyle = 'rgba(255, 224, 102, 0.8)';
      ctx.fillRect(w * 0.5 - 125, midY + 72, 250, 2);
      ctx.font = '700 14px "Fusion Pixel", monospace';
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(tc.tagline, w * 0.5, midY + 98);
      ctx.restore();
    }

    // 7. Theatrical Opening Fade-In from Pure Cinema Black (0.0–0.75s on Shot 1)
    if (openingFadeBlackAlpha > 0.005) {
      ctx.save();
      ctx.fillStyle = `rgba(5, 6, 11, ${clamp01(openingFadeBlackAlpha).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  };

  // ---- Main Per-Frame Authored Screenplay & Anti-Occlusion Cinema Tick ----
  const tick: TrailerDirectorStudioHandle['tick'] = (
    rawDt,
    nowSec,
    lab,
    heroPos,
    camera,
    modelScale,
    ultraOptics = false,
  ) => {
    lastLabRef = lab;
    lastModelScale = Math.max(1e-4, modelScale);
    uiElapsedClock += rawDt;

    if (!isOpenFlag) {
      letterboxAnim = Math.max(0, letterboxAnim - rawDt * 4.5);
      hideAllStageActors();
      cinemaFx.setVisible(false);
      return {
        active: false,
        cleanStage: false,
        timeScale: 1.0,
        cameraOverride: null,
        lightingOverride: null,
        heroOverride: null,
        cinemaOptics: null,
      };
    }

    // ALWAYS keep test deck, static practice dummies, colored balls & aura rings hidden while Director Studio is open!
    lab?.setPracticeActorsHidden(true);

    if (audio.step(rawDt)) beatPulse = 1.0;
    beatPulse = Math.max(0, beatPulse - rawDt * 5.2);

    const inConsoleReveal = cinemaFx.getState().consoleReveal.progress01 > 0.02;
    const targetBar = letterboxEnabled && !inConsoleReveal ? 1 : 0;
    letterboxAnim += (targetBar - letterboxAnim) * Math.min(1, rawDt * 9);
    impactFlashAlpha = Math.max(0, impactFlashAlpha - rawDt * 3.8);
    speedlinesAlpha = Math.max(0, speedlinesAlpha - rawDt * 1.9);
    globalRimStrength = Math.max(0, globalRimStrength - rawDt * 2.2);
    if (stormElementFlash) {
      stormElementFlash.remaining = Math.max(0, stormElementFlash.remaining - rawDt);
      if (stormElementFlash.remaining <= 0) stormElementFlash = null;
    }

    if (activeTransition) {
      const tr = activeTransition;
      const inDur = tr.kind === 'dawn_bloom' ? 0.34 : tr.kind === 'beat_flash' ? 0.11 : 0.15;
      const holdDur = tr.kind === 'dawn_bloom' ? 0.1 : 0.04;
      const outDur = tr.kind === 'dawn_bloom' ? 0.44 : tr.kind === 'beat_flash' ? 0.15 : 0.17;
      if (tr.phase === 'in') {
        tr.t += rawDt / inDur;
        if (tr.t >= 1) {
          tr.t = 0;
          tr.phase = 'hold';
          const targetIdx = pendingTransitionTargetIdx;
          if (targetIdx >= 0 && targetIdx < SHOTS.length) {
            pendingTransitionTargetIdx = -1;
            performSceneAndBegin(targetIdx);
          }
        }
      } else if (tr.phase === 'hold') {
        if (!switchingScene) {
          if (sceneSettleFrames > 0) sceneSettleFrames--;
          else {
            tr.t += rawDt / Math.max(0.02, holdDur);
            if (tr.t >= 1) {
              tr.t = 0;
              tr.phase = 'out';
            }
          }
        }
      } else {
        tr.t += rawDt / outDur;
        if (tr.t >= 1) activeTransition = null;
      }
    }

    let timeScale = 1.0;
    if (hitstopRemaining > 0) {
      hitstopRemaining = Math.max(0, hitstopRemaining - rawDt);
      timeScale = 0.015;
    } else if (slowMoRemaining > 0) {
      slowMoRemaining = Math.max(0, slowMoRemaining - rawDt);
      timeScale = Math.min(timeScale, slowMoScale);
    }
    const simDt = rawDt * timeScale;
    afterimagePool.tick(simDt);
    dustPool.tick(simDt);
    protectShield.tick(simDt, nowSec);

    if (lab) {
      lab.getCompanionPos(tmpCompPos);
      tmpCompPos.multiplyScalar(modelScale);
    } else {
      tmpCompPos.copy(heroPos);
    }

    const s = Math.max(1e-4, modelScale);
    const worldTerrainHeight: TerrainHeightSampler3D | null = lab
      ? createWorldTerrainHeightSampler(lab.getTerrainHeightAt, s)
      : null;

    let cameraOverride: TrailerCameraOverride | null = null;
    let heroOverride: TrailerHeroOverride | null = null;
    let resolvedLightingSpec: LightingPresetSpec | null =
      manualLightingPreset !== 'auto' ? LIGHTING_PRESETS[manualLightingPreset] : null;
    let activeOpticsPreset: CinemaGradePresetId = 'storm_kaiju';
    let focusDistance = 26;
    let focusRangeOverride: number | undefined = 22;
    let dofBoost = 1.0;
    let consoleSharpFactor = 1.0;
    let bloomBoost = 1.0;
    let godRayBoost = 1.0;
    cutInLetterboxBoost = 0;

    if (playbackMode !== 'idle' && !switchingScene && activeShotIdx >= 0 && activeShotIdx < SHOTS.length && lab) {
      const spec = SHOTS[activeShotIdx];
      const shotDur = getEffectiveShotDuration(spec);
      const holdNewShot = Boolean(activeTransition && activeTransition.phase === 'hold' && pendingTransitionTargetIdx < 0);
      if (!holdNewShot) {
        shotAge += rawDt;
        if (playbackMode === 'reel') {
          totalReelElapsed += rawDt;
          progressBarEl.style.width = `${Math.min(100, (totalReelElapsed / Math.max(1, getTotalReelDuration())) * 100).toFixed(1)}%`;
        } else {
          progressBarEl.style.width = `${Math.min(100, (shotAge / shotDur) * 100).toFixed(1)}%`;
        }
      }

      // Theatrical Opening Fade-In from Pure Cinema Black over 0.75s on Shot 1
      openingFadeBlackAlpha = activeShotIdx === 0 && shotAge < 0.75 ? 1 - smoothstep(shotAge / 0.75) : 0;

      // Apply mid-shot `moodShift` (Shot 1 morning -> storm at 2.4s; Shot 8 smooth 1.6s storm -> golden sunbreak!)
      const ms = spec.moodShift;
      if (ms && shotAge >= ms.at) {
        if (!moodShiftApplied) {
          moodShiftApplied = true;
          lab.setEnvWeather(ms.weather, ms.tempC ?? spec.tempC);
          if (ms.bgmMood) audio.setMood(ms.bgmMood);
        }
        activeOpticsPreset = ms.opticsPreset;
        if (manualLightingPreset === 'auto') {
          const blendDur = spec.captureTimeline ? 1.6 : 0.72;
          const blendT = smoothstep((shotAge - ms.at) / blendDur);
          resolvedLightingSpec = blendLightingPreset(
            LIGHTING_PRESETS[spec.lighting],
            LIGHTING_PRESETS[ms.lighting],
            blendT,
          );
        }
      } else {
        activeOpticsPreset = spec.opticsPreset;
        if (manualLightingPreset === 'auto') {
          resolvedLightingSpec = LIGHTING_PRESETS[spec.lighting];
        }
      }

      // Layer brief dynamic storm-sky elemental flashes (Fire / Solar / Electric lightning) onto unified Tempest Storm!
      if (resolvedLightingSpec && stormElementFlash) {
        const flashK = clamp01(stormElementFlash.remaining / Math.max(0.05, stormElementFlash.duration));
        const flashCurve = stormElementFlash.kind === 'electric' ? Math.pow(flashK, 0.7) : flashK * flashK;
        resolvedLightingSpec = applyStormElementFlashToLighting(
          resolvedLightingSpec,
          stormElementFlash.kind,
          flashCurve,
        );
      }

      dofBoost = spec.dofBoost ?? 1.0;
      bloomBoost = spec.bloomBoost ?? 1.0;
      godRayBoost = spec.godRayBoost ?? 1.0;
      const activeLightSpec = resolvedLightingSpec ?? LIGHTING_PRESETS[spec.lighting];

      syncGlobalSpriteShadowEnvironment3D({
        sunDirX: activeLightSpec.sunDir[0],
        sunDirY: Math.max(0.28, activeLightSpec.sunDir[1]),
        sunDirZ: activeLightSpec.sunDir[2],
        daylightFactor: activeLightSpec.daylightFactor,
        overcastSoftness: activeLightSpec.cloudDarkness * 0.42,
        lampGlow: activeLightSpec.lampGlow,
      });

      stageGroup.visible = true;
      lab.setCompanionHidden(true);

      if (!battleAnchorReady) {
        resolveShotContinuousAnchor(lab, spec);
      }

      const ax = battleAnchor.x * s;
      const az = battleAnchor.z * s;
      const ay = lab.getTerrainHeightAt(battleAnchor.x, battleAnchor.z) * s;
      anchorWorldTmp.set(ax, ay, az);

      rayquazaRecoil = Math.max(0, rayquazaRecoil - rawDt * 2.6);

      // ---- 1. Pass 1: Evaluate ALL Authored Screenplay Actor Tracks (ZERO sin/cos circular orbits!) ----
      const evaluatedStates: Partial<Record<ActorId, EvaluatedActorState>> = {};
      const actorGroundY: Partial<Record<ActorId, number>> = {};
      let centroidSumX = 0;
      let centroidSumZ = 0;
      let centroidCount = 0;

      for (const id of ALL_ACTOR_IDS) {
        const track = spec.actors[id];
        if (!track || track.length === 0) continue;
        const st = evaluateActorTrack(track, shotAge);
        evaluatedStates[id] = st;

        let wx = ax + st.dx * s;
        let wz = az + st.dz * s;
        let extraY = 0;
        if (id === 'rayquaza' && rayquazaRecoil > 0.01) {
          wx += rayquazaRecoil * 1.45 * s;
          wz -= rayquazaRecoil * 0.85 * s;
          extraY += rayquazaRecoil * 0.65 * s;
        }
        const gy = lab.getTerrainHeightAt(wx / s, wz / s) * s;
        actorGroundY[id] = gy;
        liveActorPos[id].set(wx, gy + st.dy * s + extraY, wz);

        if (isActorVisibleAt(spec, id, shotAge)) {
          centroidSumX += wx / s;
          centroidSumZ += wz / s;
          centroidCount++;
        }
      }

      // Smoothly roll stage clearing along the live battle centroid so flora never blocks running chases!
      if (centroidCount > 0) {
        syncStageClearingAt(lab, centroidSumX / centroidCount, centroidSumZ / centroidCount, false);
      }

      // ---- 2. Update Protagonist Commander Red (`heroOverride`) ----
      const redState = evaluatedStates.red;
      const redVisible = isActorVisibleAt(spec, 'red', shotAge);
      if (redState && redVisible) {
        const redPos = liveActorPos.red;
        const face = resolveActorFacingVector('red', redState, liveActorPos, liveActorFacing.red);
        liveActorFacing.red = face;
        const moveSpeed = Math.hypot(redState.vx, redState.vz);
        let moveX = 0;
        let moveZ = 0;
        if (moveSpeed > 0.25) {
          moveX = redState.vx / moveSpeed;
          moveZ = redState.vz / moveSpeed;
          redNeedsFaceSync = true;
        } else if (redNeedsFaceSync) {
          // One-frame heading sync whenever Red enters a stationary command/celebrate stance!
          moveX = face.x;
          moveZ = face.z;
          redNeedsFaceSync = false;
        }
        heroOverride = {
          visible: true,
          x: redPos.x,
          y: redPos.y + 0.02,
          z: redPos.z,
          moveX,
          moveZ,
        };
      } else {
        // Keep invisible hero anchored at live meadow centroid so sliding terrain & sun shadows stay dead-center!
        const cx = centroidCount > 0 ? (centroidSumX / centroidCount) * s : ax;
        const cz = centroidCount > 0 ? (centroidSumZ / centroidCount) * s : az;
        const cy = lab.getTerrainHeightAt(cx / s, cz / s) * s;
        heroOverride = {
          visible: false,
          x: cx,
          y: cy + 0.02,
          z: cz,
          moveX: 0,
          moveZ: 0,
        };
      }

      // ---- 3A. Shot 4 Real 3D Twin Pokéball Summon Throws (`spec.summonThrows`) ----
      if (spec.summonThrows && spec.summonThrows.length > 0) {
        summonPokeballs.update({
          shotAge,
          throws: spec.summonThrows,
          livePositions: liveActorPos,
          getGroundY: (wx, wz) => lab.getTerrainHeightAt(wx / s, wz / s) * s,
          modelScale: s,
          onThrowStart: (_ev, idx) => {
            if (idx === 0) audio.playFoley('whoosh');
          },
          onLand: (_ev, idx, landPos) => {
            dustPool.spawnBurst(landPos, 5, idx === 0 ? 0xffd8a8 : 0xb2f2bb);
          },
        });
      } else {
        summonPokeballs.reset();
      }

      // ---- 3B. Shot 8 Real 3D Pokéball Capture & 3D Handheld Console Reveal ----
      let rayquazaAbsorbScale = 1.0;
      let rayquazaAbsorbTint = 0;
      if (spec.captureTimeline) {
        const tl = spec.captureTimeline;
        const restX = ax + CAPTURE_BALL_REST_OFFSET[0] * s;
        const restZ = az + CAPTURE_BALL_REST_OFFSET[1] * s;
        const restGroundY = lab.getTerrainHeightAt(restX / s, restZ / s) * s;
        captureRestTmp.set(restX, restGroundY, restZ);
        redHandTmp.set(liveActorPos.red.x, liveActorPos.red.y + 1.55 * s, liveActorPos.red.z);

        const capRes = capturePokeball.update({
          shotAge,
          simDt,
          timeline: tl,
          redHandPos: redHandTmp,
          rayquazaPos: liveActorPos.rayquaza,
          restPos: captureRestTmp,
          restGroundY,
          modelScale: s,
          onImpact: () => {
            audio.playFoley('slash');
            triggerImpactFx({ flash: 0.44, flashHex: '#ffd8e4', speedlines: 0.65, bassBoom: true });
          },
          onWobble: () => {
            // Iconic tactile wobble shell thud + spring-latch click (zero opaque dust puffs obscuring ball!)
            audio.playFoley('pokeball_wobble');
          },
          onGotcha: () => {
            audio.playFoley('pokeball_gotcha');
            triggerImpactFx({ flash: 0.62, flashHex: '#fff9db', bassBoom: true });
          },
        });
        rayquazaAbsorbScale = capRes.rayquazaAbsorbScale;
        rayquazaAbsorbTint = capRes.rayquazaAbsorbTint;
        cinemaFx.setCaptureBanner(capRes.bannerPhase, capRes.bannerProgress01);

        if (shotAge >= tl.consoleRevealStartAt) {
          const revealP = clamp01(
            (shotAge - tl.consoleRevealStartAt) / Math.max(0.5, tl.consoleRevealEndAt - tl.consoleRevealStartAt),
          );
          // Smoothly eliminate DoF & tilt-shift blur as the handheld console spins forward so both backdrop & LCD stay razor-sharp!
          consoleSharpFactor = 1 - smoothstep(revealP / 0.25);
          cinemaFx.setConsoleReveal(revealP, {
            title: spec.titleCard?.mainTitle ?? 'POKé POCKET',
            subtitle: spec.titleCard?.subTitle ?? '掌上像素宝可梦',
            elapsedSec: uiElapsedClock,
          });
        } else {
          cinemaFx.setConsoleReveal(0);
        }
      } else {
        capturePokeball.reset();
        cinemaFx.setCaptureBanner('none', 0);
        cinemaFx.setConsoleReveal(0);
      }

      // ---- 4. Solve Authored Camera Beat + Anime Ultimate Whip-Zoom + 3D Terrain Anti-Occlusion ----
      const evalBeat = evaluateCameraBeat(spec.cameraBeats, shotAge);
      if (evalBeat && worldTerrainHeight) {
        const wantedSubCutId = evalBeat.beat.id;
        const isNewCut = !camSmoothedInit || wantedSubCutId !== activeSubCutId;
        if (isNewCut) {
          lastSolvedAzimuthDeg = undefined;
        }

        const resolvedCam = resolveDirectorBeatCamera3D({
          evalBeat,
          anchorWorld: anchorWorldTmp,
          actorWorldPos: liveActorPos,
          getWorldTerrainHeight: worldTerrainHeight,
          modelScale: s,
          preferredAzimuthDeg: isNewCut ? undefined : lastSolvedAzimuthDeg,
          outCamPos: camPosOut,
          outLookAt: camLookOut,
        });
        lastSolvedAzimuthDeg = resolvedCam.solved.appliedAzimuthDeg;
        cutInLetterboxBoost = resolvedCam.letterboxBoost;

        if (isNewCut || resolvedCam.usedUltimateCutInPose) {
          activeSubCutId = wantedSubCutId;
          camSmoothedInit = true;
          smoothCamPos.copy(camPosOut);
          smoothCamLook.copy(camLookOut);
        } else {
          const alpha = Math.min(1, rawDt * 11.5);
          smoothCamPos.lerp(camPosOut, alpha);
          smoothCamLook.lerp(camLookOut, alpha);
          // Guard the smoothed camera against dipping into crests/mounds during continuous pans!
          solveUnobstructedCamera3D({
            desiredPos: smoothCamPos,
            lookAt: smoothCamLook,
            getTerrainHeight: worldTerrainHeight,
            minCamGroundClearance: (resolvedCam.isCloseUp ? 1.4 : 1.8) * s,
            rayClearance: (resolvedCam.isCloseUp ? 0.85 : 1.05) * s,
            samples: 24,
            allowAzimuthSearch: false,
            maxLift: 16.0 * s,
            isCloseUp: resolvedCam.isCloseUp,
            outPosition: smoothCamPos,
            outLookAt: smoothCamLook,
          });
        }

        cameraOverride = {
          position: smoothCamPos,
          lookAt: smoothCamLook,
          fov: resolvedCam.fov - beatPulse * 0.35,
          rollZ: resolvedCam.rollZ,
        };
        focusDistance = resolvedCam.focusDistOverride ?? smoothCamPos.distanceTo(smoothCamLook);
        focusRangeOverride = resolvedCam.focusRange ?? (resolvedCam.isCloseUp ? 8.0 : 25.0);
        if (resolvedCam.dofBoost !== undefined) {
          dofBoost = resolvedCam.dofBoost;
        }

        // Full-Screen Anime Ultimate Skill Cut-In Overlay (replaces tiny bottom-left card!)
        if (evalBeat.beat.cutInBanner && evalBeat.cutInAlpha > 0.01 && subtitlesEnabled) {
          const banner = evalBeat.beat.cutInBanner;
          cinemaFx.setSkillCutIn({
            eyebrow: banner.eyebrow,
            skillZh: banner.skillZh,
            skillEn: banner.skillEn,
            accentHex: banner.accentHex,
            theme: banner.theme,
            alpha: evalBeat.cutInAlpha,
            progress01: evalBeat.u,
            casterLabel: evalBeat.beat.focusActor?.toUpperCase(),
            letterboxBoost:
              evalBeat.beat.cameraPunch?.letterboxBoost !== undefined
                ? clamp01(evalBeat.beat.cameraPunch.letterboxBoost / 0.32)
                : 1,
          });
        } else {
          cinemaFx.setSkillCutIn(null);
        }

        // ZERO SIGHTLINE OCCLUSION GUARANTEE (Terrain Anti-Occlusion + Flora Corridor Clearance)!
        lab.setCameraSightlineClearance({
          camX: smoothCamPos.x / s,
          camZ: smoothCamPos.z / s,
          lookX: smoothCamLook.x / s,
          lookZ: smoothCamLook.z / s,
          lensRadius: resolvedCam.isCloseUp ? 6.4 : 8.2,
          corridorRadius: resolvedCam.isCloseUp ? 4.4 : 6.0,
        });
      } else {
        cinemaFx.setSkillCutIn(null);
      }

      // ---- 5. Pass 2: Orient ALL 10 PMD Stage Actors, Kinetic HD-2D Motion, Contact Shadows & Capped Rim Lighting ----
      const isAct2RescueShot = spec.id === 'shot02_meteor_rescue_closeup';
      const rayquazaWindupGlow =
        isAct2RescueShot && shotAge < 1.55
          ? MAX_SPRITE_RIM_STRENGTH * Math.sin(clamp01(shotAge / 1.55) * Math.PI) * (1 - clamp01((shotAge - 1.1) / 0.45))
          : 0;
      const guardianShieldAuraIntensity =
        isAct2RescueShot && shotAge >= 2.02 && shotAge <= 3.78
          ? Math.min(easeOutCubic(clamp01((shotAge - 2.02) / 0.24)), clamp01((3.78 - shotAge) / 0.35))
          : 0;

      const eyeRef = cameraOverride ? cameraOverride.position : camera.position;
      for (const id of STAGE_PMD_ACTOR_IDS) {
        const actor = stageActors[id];
        const st = evaluatedStates[id];
        const visible = Boolean(st) && isActorVisibleAt(spec, id, shotAge);

        actor.hitFlash = Math.max(0, actor.hitFlash - rawDt * 3.0);
        actor.setVisible(visible);
        if (!visible || !st) continue;

        const pos = liveActorPos[id];
        const meta = ACTOR_CANONICAL_META[id];
        const isAerial = meta.defaultAirAlt > 0.5 || st.dy > 0.8;
        const speed = Math.hypot(st.vx, st.vz);
        const stanceVis = getStanceVisualParams(st.stance, speed, isAerial);

        const face = resolveActorFacingVector(id, st, liveActorPos, liveActorFacing[id]);
        liveActorFacing[id] = face;

        const kinetic = computeKineticStanceMotion({
          stance: st.stance,
          animTime: nowSec,
          isAerial,
          speed,
          baseScale: actor.baseScale,
          modelScale: s,
        });
        const recoilTilt = id === 'rayquaza' ? rayquazaRecoil * 0.24 : 0;

        actor.root.position.set(pos.x + kinetic.shudderX, pos.y + kinetic.hopY, pos.z);
        let allowAbsorbRim = false;
        if (id === 'rayquaza' && rayquazaAbsorbTint > 0.02) {
          allowAbsorbRim = true;
          actor.rimTintHex = 0xff4d6d;
          actor.rimTintStrength = Math.min(0.65, Math.max(globalRimStrength, rayquazaAbsorbTint * 0.65));
        } else if (id === 'rayquaza' && rayquazaWindupGlow > 0.02) {
          // Act 2 Beat 2A: Crisp crimson dragon windup rim on Rayquaza (capped <= 0.30 so sprite detail stays sharp!)
          actor.rimTintHex = 0xff4d6d;
          actor.rimTintStrength = Math.min(MAX_SPRITE_RIM_STRENGTH, Math.max(globalRimStrength, rayquazaWindupGlow));
        } else if ((id === 'bulbasaur' || id === 'snorlax') && guardianShieldAuraIntensity > 0.02) {
          // Act 2 Beat 2B: Subtle emerald casting rim on Bulbasaur & Snorlax (capped <= 0.30!)
          actor.rimTintHex = 0x69ff88;
          actor.rimTintStrength = Math.min(
            MAX_SPRITE_RIM_STRENGTH,
            Math.max(globalRimStrength, guardianShieldAuraIntensity * MAX_SPRITE_RIM_STRENGTH),
          );
        } else {
          actor.rimTintHex =
            st.afterimageHex !== undefined && globalRimStrength < 0.2 ? st.afterimageHex : globalRimHex;
          actor.rimTintStrength = Math.min(
            MAX_SPRITE_RIM_STRENGTH,
            st.afterimageHex !== undefined ? Math.max(globalRimStrength, 0.26) : globalRimStrength,
          );
        }

        // Compute exact local 3D terrain normal via 4-point finite differences so ground contact shadows hug slopes!
        const eps = 0.55;
        const gx = pos.x / s;
        const gz = pos.z / s;
        const hL = lab.getTerrainHeightAt(gx - eps, gz);
        const hR = lab.getTerrainHeightAt(gx + eps, gz);
        const hD = lab.getTerrainHeightAt(gx, gz - eps);
        const hU = lab.getTerrainHeightAt(gx, gz + eps);
        _tmpTerrainNormal.set(hL - hR, 2 * eps, hD - hU).normalize();

        actor.updatePose({
          camPos: eyeRef,
          nowSec,
          faceX: face.x,
          faceZ: face.z,
          animTime: nowSec * stanceVis.animSpeed + meta.scale * 0.7,
          bobAmp: stanceVis.bobAmp,
          tiltZ: st.tiltZ + kinetic.extraTiltZ + recoilTilt,
          stretchY: st.stretchY,
          scaleXMult: kinetic.scaleXMult,
          scaleYMult: kinetic.scaleYMult,
          scaleMult: id === 'rayquaza' ? rayquazaAbsorbScale : 1.0,
          allowAbsorbRim,
          groundY: actorGroundY[id] ?? ay,
          terrainNormal: _tmpTerrainNormal,
          modelScale: s,
          envTintHex: activeLightSpec.spriteEnvTintHex,
          envTintMix: activeLightSpec.spriteEnvTintMix,
        });

        // Lightweight grounded grass foot-tap dust puffs during energetic sprints (~every 0.35s)
        if (kinetic.emitFootDust && simDt > 0) {
          footDustAccByActor[id] += simDt;
          if (footDustAccByActor[id] >= 0.35) {
            footDustAccByActor[id] = 0;
            dustPool.spawnBurst(pos, 2, 0xd8f5a2);
          }
        } else {
          footDustAccByActor[id] = 0;
        }

        if (st.afterimageHex !== undefined && simDt > 0) {
          afterimageAccByActor[id] += simDt;
          if (afterimageAccByActor[id] >= stanceVis.afterimageInterval) {
            afterimageAccByActor[id] = 0;
            afterimagePool.spawn(actor.sprite, st.afterimageHex, 0.32, 0.78);
          }
        } else {
          afterimageAccByActor[id] = 0;
        }
      }

      // Act 2 Beat 2B: Twin pulsing emerald casting aura rings directly beneath Bulbasaur & Snorlax!
      guardianCastAura.update({
        active:
          guardianShieldAuraIntensity > 0.02 &&
          isActorVisibleAt(spec, 'bulbasaur', shotAge) &&
          isActorVisibleAt(spec, 'snorlax', shotAge),
        nowSec,
        intensity: guardianShieldAuraIntensity,
        bulbasaurPos: liveActorPos.bulbasaur,
        bulbasaurGroundY: actorGroundY.bulbasaur ?? ay,
        snorlaxPos: liveActorPos.snorlax,
        snorlaxGroundY: actorGroundY.snorlax ?? ay,
        modelScale: s,
      });

      // Berserk Storm Aura around Rayquaza (cleanly vanishes once calmed down, subdued for capture, or absent)
      const showRayquazaAura = isActorVisibleAt(spec, 'rayquaza', shotAge) && !rayquazaCalmed;
      rayquazaStormAura.update(nowSec, liveActorPos.rayquaza, s, showRayquazaAura);

      // Compact translucent Pokéball deployment flash accents on Charizard & Venusaur (<= 1.65m, <= 0.30s fade)
      if (deployBurst > 0) {
        deployBurst = Math.max(0, deployBurst - rawDt * 3.4);
        const showFlash = deployBurst > 0.02;
        releaseFlashA.visible = showFlash;
        releaseFlashA.position.set(liveActorPos.charizard.x, liveActorPos.charizard.y + 1.4 * s, liveActorPos.charizard.z);
        releaseFlashA.scale.setScalar((0.55 + (1 - deployBurst) * 1.05) * s);
        releaseMatA.opacity = deployBurst * deployBurst * 0.38;
        releaseFlashB.visible = showFlash;
        releaseFlashB.position.set(liveActorPos.venusaur.x, liveActorPos.venusaur.y + 1.2 * s, liveActorPos.venusaur.z);
        releaseFlashB.scale.setScalar((0.52 + (1 - deployBurst) * 1.0) * s);
        releaseMatB.opacity = deployBurst * deployBurst * 0.38;
      } else {
        releaseFlashA.visible = false;
        releaseFlashB.visible = false;
      }

      // ---- 6. Execute Timed Authored Skill Events & Delayed Follow-Up Impacts ----
      for (const cue of shotCues) {
        if (!cue.fired && shotAge >= cue.at) {
          cue.fired = true;
          cue.run();
        }
      }

      // ---- 7. Boss Banner & Fallback Title Card ----
      if (spec.bossBanner && shotAge >= spec.bossBanner.startAt && shotAge <= spec.bossBanner.endAt) {
        const bb = spec.bossBanner;
        const enterT = easeOutCubic(clamp01((shotAge - bb.startAt) / 0.24));
        const exitT = clamp01((bb.endAt - shotAge) / 0.28);
        activeBossBanner = {
          alpha: Math.min(enterT, exitT),
          slide01: enterT,
          eyebrow: bb.eyebrow,
          titleZh: bb.titleZh,
          subEn: bb.subEn,
        };
      } else {
        activeBossBanner = null;
      }

      if (spec.titleCard && !spec.captureTimeline && shotAge >= spec.titleCard.startAt) {
        activeTitleCard = {
          alpha: smoothstep((shotAge - spec.titleCard.startAt) / 0.72),
          eyebrow: spec.titleCard.eyebrow,
          mainTitle: spec.titleCard.mainTitle,
          subTitle: spec.titleCard.subTitle,
          tagline: spec.titleCard.tagline,
        };
      } else {
        activeTitleCard = null;
      }

      // Film-grade floating subtitles (pure crisp text via cinemaFx, strictly honoring subtitleEndAt & console reveal!)
      const showFilmSubtitle =
        subtitlesEnabled &&
        Boolean(spec.subtitle) &&
        (spec.subtitleEndAt === undefined || shotAge < spec.subtitleEndAt) &&
        cinemaFx.getState().consoleReveal.progress01 <= 0.04 &&
        (!activeTitleCard || activeTitleCard.alpha < 0.25);
      cinemaFx.setSubtitle(showFilmSubtitle ? (spec.subtitle ?? null) : null);

      if (shotAge >= shotDur && !activeTransition) {
        if (playbackMode === 'reel' && activeShotIdx + 1 < SHOTS.length) {
          requestShotTransition(activeShotIdx + 1, true);
        } else {
          stopPlayback();
        }
      }
    } else if (playbackMode === 'idle') {
      openingFadeBlackAlpha = 0;
      audio.setMood('none');
      hideAllStageActors();
      activeOpticsPreset = 'golden_diorama';
      lab?.setCompanionHidden(false);
      cinemaFx.setCaptureBanner('none', 0);
      cinemaFx.setConsoleReveal(0);
      cinemaFx.setSubtitle(null);

      if (manualSkillCutIn) {
        manualSkillCutIn.age += rawDt;
        const cuT = clamp01(manualSkillCutIn.age / manualSkillCutIn.dur);
        const cutInAlpha = Math.min(easeOutCubic(cuT / 0.22), clamp01((1 - cuT) / 0.24));
        manualTargetTmp.set(tmpCompPos.x + 12 * s, tmpCompPos.y + 2.0 * s, tmpCompPos.z - 8 * s);
        if (worldTerrainHeight) {
          const cutIn = computeUltimateCutInPose3D({
            casterPos: tmpCompPos,
            targetPos: manualTargetTmp,
            progress01: cuT,
            getTerrainHeight: worldTerrainHeight,
            modelScale: s,
            casterHeight: ACTOR_CANONICAL_META.pikachu.scale,
            sideSign: 1,
            baseFov: 44,
            fovPeak: 29,
            rollDeg: -8.0,
            preferredAzimuthDeg: lastSolvedAzimuthDeg,
            outPosition: camPosOut,
            outLookAt: camLookOut,
          });
          lastSolvedAzimuthDeg = cutIn.appliedAzimuthDeg;
          cameraOverride = { position: camPosOut, lookAt: camLookOut, fov: cutIn.fov, rollZ: cutIn.rollZ };
          focusDistance = cutIn.focusDist;
          focusRangeOverride = cutIn.focusRange;
          dofBoost = cutIn.dofBoost;
          cutInLetterboxBoost = cutIn.letterboxBoost * 0.3;
        } else {
          camPosOut.set(tmpCompPos.x + 3.8 * s, tmpCompPos.y + 1.5 * s, tmpCompPos.z + 4.8 * s);
          camLookOut.set(tmpCompPos.x, tmpCompPos.y + 1.05 * s, tmpCompPos.z);
          cameraOverride = { position: camPosOut, lookAt: camLookOut, fov: 34, rollZ: -0.06 };
          focusDistance = camPosOut.distanceTo(camLookOut);
          focusRangeOverride = 6.5;
          dofBoost = 1.55;
        }
        cinemaFx.setSkillCutIn({
          eyebrow: '⚡ 奥义特写 // ULTIMATE SKILL',
          skillZh: manualSkillCutIn.skillZh,
          skillEn: manualSkillCutIn.skillEn,
          accentHex: manualSkillCutIn.accentHex,
          skillId: manualSkillCutIn.skillId,
          alpha: cutInAlpha,
          progress01: cuT,
          casterLabel: 'PIKACHU',
          letterboxBoost: 1,
        });
        if (lab) {
          lab.setCameraSightlineClearance({
            camX: camPosOut.x / s,
            camZ: camPosOut.z / s,
            lookX: camLookOut.x / s,
            lookZ: camLookOut.z / s,
            lensRadius: 6.2,
            corridorRadius: 4.4,
          });
        }
        if (manualSkillCutIn.age >= manualSkillCutIn.dur) {
          manualSkillCutIn = null;
          camSmoothedInit = false;
          lastSolvedAzimuthDeg = undefined;
          cinemaFx.setSkillCutIn(null);
        }
      } else {
        cinemaFx.setSkillCutIn(null);
        if (manualCamPreset !== 'free') {
          const focusX = tmpCompPos.x;
          const focusY = tmpCompPos.y;
          const focusZ = tmpCompPos.z;
          let fov = 54;
          let rollZ = 0;
          const isManualClose = manualCamPreset === 'closeup';
          if (manualCamPreset === 'wide_battle') {
            camPosOut.set(focusX - 5.5 * s, focusY + 13.5 * s, focusZ + 32.0 * s);
            camLookOut.set(focusX + 3.0 * s, focusY + 2.0 * s, focusZ - 2.5 * s);
          } else if (manualCamPreset === 'orbit') {
            const ang = nowSec * 0.36;
            camPosOut.set(focusX + Math.sin(ang) * 28.0 * s, focusY + 12.5 * s, focusZ + Math.cos(ang) * 28.0 * s);
            camLookOut.set(focusX, focusY + 1.6 * s, focusZ);
          } else if (manualCamPreset === 'closeup') {
            camPosOut.set(focusX + 3.4 * s, focusY + 2.2 * s, focusZ + 6.2 * s);
            camLookOut.set(focusX, focusY + 1.1 * s, focusZ);
            fov = 38;
          } else if (manualCamPreset === 'dutch_action') {
            camPosOut.set(focusX - 9.5 * s, focusY + 12.5 * s, focusZ + 30.0 * s);
            camLookOut.set(focusX + 3.5 * s, focusY + 1.8 * s, focusZ - 2.0 * s);
            rollZ = 0.036;
          } else {
            const ang = nowSec * 0.18;
            camPosOut.set(focusX + Math.sin(ang) * 35.0 * s, focusY + 19.5 * s, focusZ + Math.cos(ang) * 35.0 * s);
            camLookOut.set(focusX, focusY + 1.2 * s, focusZ);
            fov = 56;
          }

          if (worldTerrainHeight) {
            const solved = solveUnobstructedCamera3D({
              desiredPos: camPosOut,
              lookAt: camLookOut,
              getTerrainHeight: worldTerrainHeight,
              minCamGroundClearance: (isManualClose ? 1.4 : 1.8) * s,
              rayClearance: (isManualClose ? 0.85 : 1.0) * s,
              samples: 24,
              allowAzimuthSearch: manualCamPreset !== 'orbit' && manualCamPreset !== 'aerial_reveal',
              maxLift: 16.0 * s,
              isCloseUp: isManualClose,
              preferredAzimuthDeg: camSmoothedInit ? lastSolvedAzimuthDeg : undefined,
              outPosition: camPosOut,
              outLookAt: camLookOut,
            });
            lastSolvedAzimuthDeg = solved.appliedAzimuthDeg;
          }

          if (!camSmoothedInit) {
            camSmoothedInit = true;
            smoothCamPos.copy(camPosOut);
            smoothCamLook.copy(camLookOut);
          } else {
            const alpha = Math.min(1, rawDt * 8.5);
            smoothCamPos.lerp(camPosOut, alpha);
            smoothCamLook.lerp(camLookOut, alpha);
            if (worldTerrainHeight) {
              solveUnobstructedCamera3D({
                desiredPos: smoothCamPos,
                lookAt: smoothCamLook,
                getTerrainHeight: worldTerrainHeight,
                minCamGroundClearance: (isManualClose ? 1.4 : 1.8) * s,
                rayClearance: (isManualClose ? 0.85 : 1.0) * s,
                samples: 24,
                allowAzimuthSearch: false,
                maxLift: 16.0 * s,
                isCloseUp: isManualClose,
                outPosition: smoothCamPos,
                outLookAt: smoothCamLook,
              });
            }
          }
          cameraOverride = { position: smoothCamPos, lookAt: smoothCamLook, fov, rollZ };
          focusDistance = smoothCamPos.distanceTo(smoothCamLook);
          focusRangeOverride = isManualClose ? 7.0 : 24.0;
          if (lab) {
            lab.setCameraSightlineClearance({
              camX: smoothCamPos.x / s,
              camZ: smoothCamPos.z / s,
              lookX: smoothCamLook.x / s,
              lookZ: smoothCamLook.z / s,
              lensRadius: 7.0,
              corridorRadius: 5.0,
            });
          }
        } else {
          focusDistance = Math.max(8, camera.position.distanceTo(heroPos));
          lab?.setCameraSightlineClearance(null);
        }
      }
    }

    const lightingOverride: TrailerLightingOverride | null = resolvedLightingSpec
      ? { ...resolvedLightingSpec, flashBoost: impactFlashAlpha }
      : null;

    const sunDirForOptics: readonly [number, number, number] = lightingOverride?.sunDir ?? [0.68, 0.54, -0.49];
    const baseOptics = createCinemaOpticsConfig(activeOpticsPreset);
    const cinemaOptics: CinemaOpticsConfig | null = hd2dOpticsEnabled
      ? createCinemaOpticsConfig(activeOpticsPreset, {
          focusDistance: Math.max(5, focusDistance),
          ...(focusRangeOverride !== undefined ? { focusRange: focusRangeOverride } : {}),
          dofStrength: baseOptics.dofStrength * dofBoost * dofIntensityScale * consoleSharpFactor,
          tiltShiftBias: baseOptics.tiltShiftBias * Math.min(1.25, dofIntensityScale) * consoleSharpFactor,
          bloomStrength:
            baseOptics.bloomStrength * bloomBoost + Math.min(MAX_IMPACT_BLOOM_BOOST, impactFlashAlpha * 0.16),
          godRayStrength: baseOptics.godRayStrength * godRayBoost,
          sunDir: sunDirForOptics,
          timeSec: nowSec,
          ultraQuality: ultraOptics || isOfflineRenderingFlag,
        })
      : null;

    return {
      active: true,
      cleanStage: cleanStageFlag,
      timeScale,
      cameraOverride,
      lightingOverride,
      heroOverride,
      cinemaOptics,
    };
  };

  // ---- Post-Render Overlay & Composite 60fps Recorder ----
  const afterRender = (webglCanvas: HTMLCanvasElement) => {
    if (!isOpenFlag && letterboxAnim <= 0.005) return;
    const vw = Math.max(1, viewport.clientWidth || webglCanvas.width);
    const vh = Math.max(1, viewport.clientHeight || webglCanvas.height);

    if (overlayCanvas.width !== vw || overlayCanvas.height !== vh) {
      overlayCanvas.width = vw;
      overlayCanvas.height = vh;
    }
    if (overlayCtx) {
      overlayCtx.clearRect(0, 0, vw, vh);
      drawCinemaOverlay(overlayCtx, vw, vh);
      if (isRecordingFlag && !stopRecordWhenReelEnds && !isOfflineRenderingFlag) {
        const blink = Math.sin(uiElapsedClock * 8) > 0;
        overlayCtx.save();
        overlayCtx.fillStyle = 'rgba(10, 12, 20, 0.72)';
        overlayCtx.fillRect(18, 16, 114, 28);
        overlayCtx.fillStyle = blink ? '#ff4d4f' : '#9c1c1e';
        overlayCtx.beginPath();
        overlayCtx.arc(32, 30, 5.5, 0, Math.PI * 2);
        overlayCtx.fill();
        overlayCtx.font = '700 13px "Fusion Pixel", monospace';
        overlayCtx.fillStyle = '#ffffff';
        overlayCtx.fillText('REC 60fps', 45, 35);
        overlayCtx.restore();
      }
    }

    const fxState = cinemaFx.getState();
    const consoleMirrorOpts = {
      sourceCanvas: webglCanvas,
      elapsedSec: uiElapsedClock,
      badgeText: 'Lv.70 裂空座 · GOTCHA ★',
    };
    if (fxState.consoleReveal.progress01 > 0.005) {
      cinemaFx.mirrorConsoleLcdFromCanvas(webglCanvas, consoleMirrorOpts);
    }

    if ((isRecordingFlag || isOfflineRenderingFlag) && recordCtx) {
      const rw = recordCanvas.width;
      const rh = recordCanvas.height;
      recordCtx.clearRect(0, 0, rw, rh);
      recordCtx.drawImage(webglCanvas, 0, 0, rw, rh);
      drawCinemaOverlay(recordCtx, rw, rh);
      drawCinemaOverlay2D(recordCtx, rw, rh, fxState, consoleMirrorOpts);
    }
  };

  const notifyManualSkillCast = (skillId: SurvivorSkillId) => {
    if (!isOpenFlag || playbackMode !== 'idle' || !autoImpactFxEnabled) return;
    const meta = SURVIVOR_SKILLS[skillId];
    const isHeavyUltimate =
      !meta ||
      (meta.rawPower ?? 0) >= 90 ||
      /meteor|ascent|blitz|blast|cannon|thunderbolt|blizzard|earthquake|storm|hurricane|beam|blade|impact|frenzy|hydro/i.test(
        skillId,
      );
    if (isHeavyUltimate) {
      const accentHex = meta?.hex ? `#${meta.hex.toString(16).padStart(6, '0')}` : '#ffe066';
      manualSkillCutIn = {
        age: 0,
        dur: 0.78,
        skillId,
        skillZh: meta?.name ?? skillId,
        skillEn: skillId.replace(/_/g, ' ').toUpperCase(),
        accentHex,
      };
      lastSolvedAzimuthDeg = undefined;
      audio.playFoley('riser');
    }
    triggerImpactFx({
      hitstopSec: 0.045,
      slowMoScale: 0.35,
      slowMoDurSec: 0.38,
      flash: 0.38,
      flashHex: '#fff3bf',
      speedlines: isHeavyUltimate ? 0.85 : 0.55,
      bassBoom: true,
    });
  };

  const dispose = () => {
    window.removeEventListener('keydown', onKeyDown);
    close();
    cinemaFx.dispose();
    audio.dispose();
    scene.remove(stageGroup);
    for (const id of STAGE_PMD_ACTOR_IDS) {
      stageActors[id].dispose();
    }
    rayquazaStormAura.dispose();
    protectShield.dispose();
    guardianCastAura.dispose();
    summonPokeballs.dispose();
    capturePokeball.dispose();
    afterimagePool.dispose();
    dustPool.dispose();
    releaseGeo.dispose();
    releaseMatA.dispose();
    releaseMatB.dispose();
    overlayCanvas.remove();
    dock.remove();
    miniControls.remove();
  };

  return {
    open,
    close,
    isOpen: () => isOpenFlag,
    isCleanStage: () => isOpenFlag && cleanStageFlag,
    isDockCollapsed: () => isOpenFlag && dockCollapsed,
    isRecording: () => isRecordingFlag || isOfflineRenderingFlag,
    isOfflineRendering: () => isOfflineRenderingFlag,
    playFullReel,
    playSingleShot,
    startOfflineRender60fps,
    notifyManualSkillCast,
    tick,
    afterRender,
    dispose,
  };
}
