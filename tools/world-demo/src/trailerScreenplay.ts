import type { BiomeId } from '../../../src/data/worldTextures3D';
import type { SurvivorSkillId } from '../../../src/data/survivorsTactics';
import type { WeatherKind } from '../../../src/utils/weatherSystem';
import type { CinemaGradePresetId } from '../../../src/world3d/cinemaOpticsPost3D';
import { DEFAULT_COMBAT_LAB_SEED } from './combatDestructionShowcase';
import type { TrailerBgmMood, TrailerFoleyKind } from './trailerAudioEngine';

export type ActorId =
  | 'red'
  | 'pikachu'
  | 'charizard'
  | 'venusaur'
  | 'rayquaza'
  | 'eevee'
  | 'bulbasaur'
  | 'snorlax'
  | 'altaria'
  | 'psyduck'
  | 'butterfree';

export type ActorStance =
  | 'idle'
  | 'command'
  | 'sprint'
  | 'evade'
  | 'brace'
  | 'shield'
  | 'windup'
  | 'strike_dash'
  | 'fly_strafe'
  | 'swoop_dive'
  | 'stagger'
  | 'evacuate'
  | 'celebrate';

export type CameraFramingKind =
  | 'wide_tactical'
  | 'medium_commander'
  | 'closeup_rescue'
  | 'closeup_ultimate'
  | 'dawn_crane';

export type ScreenplayLightingPresetId =
  | 'verdant_sun'
  | 'dusk_amber'
  | 'volcanic_dusk'
  | 'storm_night'
  | 'dawn_glory';

export type CinemaTransitionKind = 'hard_cut' | 'beat_flash' | 'whip_pan' | 'slash_cut' | 'dawn_bloom';

export type CinemaSkillCutInTheme = 'dragon' | 'fire' | 'solar' | 'electric' | 'protect';

export interface ActorCanonicalMeta {
  id: ActorId;
  /** National Dex ID for 8-dir PMD sheet lookup ('red' is controlled by player trainer rig). */
  dexId: string | null;
  /** Canonical visual scale in meters matching main-game world proportions. */
  scale: number;
  /** Default ground-to-origin altitude hint (meters) for aerial fliers vs ground actors. */
  defaultAirAlt: number;
  /** True for wild ecosystem Pokémon (stay safe in the meadow once Red lures Rayquaza away). */
  isWild: boolean;
  /** Default cast-origin height offset above actor feet/origin (meters). */
  castHeightOffset: number;
}

export const WILD_ACTOR_IDS: readonly ActorId[] = [
  'eevee',
  'bulbasaur',
  'snorlax',
  'altaria',
  'psyduck',
  'butterfree',
];

/** Actors whose PMD sheets depict genuine 8-direction wing-spread / sky-hovering flight (zero air-walking!). */
export const TRUE_FLYING_ACTOR_IDS: readonly ActorId[] = [
  'altaria',
  'butterfree',
  'charizard',
  'rayquaza',
];

export const HERO_SQUAD_ACTOR_IDS: readonly ActorId[] = ['red', 'pikachu', 'charizard', 'venusaur'];

export const ACTOR_CANONICAL_META: Record<ActorId, ActorCanonicalMeta> = {
  red: { id: 'red', dexId: null, scale: 1.9, defaultAirAlt: 0, isWild: false, castHeightOffset: 1.2 },
  pikachu: { id: 'pikachu', dexId: '25', scale: 1.85, defaultAirAlt: 0, isWild: false, castHeightOffset: 0.9 },
  charizard: { id: 'charizard', dexId: '6', scale: 4.81, defaultAirAlt: 2.8, isWild: false, castHeightOffset: 1.8 },
  venusaur: { id: 'venusaur', dexId: '3', scale: 5.28, defaultAirAlt: 0, isWild: false, castHeightOffset: 1.6 },
  rayquaza: { id: 'rayquaza', dexId: '384', scale: 12.5, defaultAirAlt: 4.2, isWild: false, castHeightOffset: 5.2 },
  eevee: { id: 'eevee', dexId: '133', scale: 1.75, defaultAirAlt: 0, isWild: true, castHeightOffset: 0.8 },
  bulbasaur: { id: 'bulbasaur', dexId: '1', scale: 2.15, defaultAirAlt: 0, isWild: true, castHeightOffset: 1.0 },
  snorlax: { id: 'snorlax', dexId: '143', scale: 5.4, defaultAirAlt: 0, isWild: true, castHeightOffset: 2.0 },
  altaria: { id: 'altaria', dexId: '334', scale: 3.8, defaultAirAlt: 4.6, isWild: true, castHeightOffset: 1.4 },
  psyduck: { id: 'psyduck', dexId: '54', scale: 2.2, defaultAirAlt: 0, isWild: true, castHeightOffset: 0.9 },
  butterfree: { id: 'butterfree', dexId: '12', scale: 2.6, defaultAirAlt: 3.0, isWild: true, castHeightOffset: 1.0 },
};

/** Single seamless infinite world seed shared across all 8 continuous shots (ZERO `rerollWorld` stutter!). */
export const SCREENPLAY_SEAMLESS_WORLD_BIOME: BiomeId = 'verdant_forest';
export const SCREENPLAY_SEAMLESS_WORLD_SEED: { readonly ox: number; readonly oz: number } = {
  ox: DEFAULT_COMBAT_LAB_SEED.ox,
  oz: DEFAULT_COMBAT_LAB_SEED.oz,
};

export interface ActorKeyframe {
  /** Shot-local timestamp in seconds (strictly monotonic per actor track). */
  t: number;
  /** Offset east (+X) / west (-X) in meters relative to shot battle stage origin. */
  dx: number;
  /** Height offset (+Y) in meters above local terrain surface at (dx, dz). */
  dy: number;
  /** Offset south (+Z, toward camera) / north (-Z) in meters relative to stage origin. */
  dz: number;
  stance: ActorStance;
  /** Explicit facing override: another ActorId or world-space XZ vector; omitted -> follows travel velocity (vx, vz). */
  faceTarget?: ActorId | { dx: number; dz: number };
  /** Roll lean angle in radians (e.g. dash banking or stagger recoil). */
  tiltZ?: number;
  /** Vertical squash-and-stretch factor (1.0 = neutral). */
  stretchY?: number;
  /** Optional additive afterimage trail color hex during high-speed strike_dash / swoop_dive segments. */
  afterimageHex?: number;
}

export interface EvaluatedActorState {
  dx: number;
  dy: number;
  dz: number;
  /** Analytical world-space horizontal travel velocity along X (meters/sec). */
  vx: number;
  /** Analytical world-space horizontal travel velocity along Z (meters/sec). */
  vz: number;
  stance: ActorStance;
  faceTarget?: ActorId | { dx: number; dz: number };
  tiltZ: number;
  stretchY: number;
  afterimageHex?: number;
}

export interface CameraBeatCutInBanner {
  eyebrow: string;
  skillZh: string;
  skillEn: string;
  accentHex: string;
  /** Elemental visual styling theme for the full-screen anime kinetic typography overlay. */
  theme?: CinemaSkillCutInTheme;
}

export interface CameraBeatPunch {
  /** Tightest FOV peak during dramatic anime whip-zoom squeeze (degrees). */
  fovPeak: number;
  /** Dramatic Dutch roll tilt peak (degrees). */
  rollDeg: number;
  /** Extra cinema letterbox squeeze intensity (0..0.45) during ultimate cut-in peak. */
  letterboxBoost: number;
}

export interface CameraBeat {
  id: string;
  startAt: number;
  endAt: number;
  framing: CameraFramingKind;
  camOffsetFromAnchor?: [number, number, number];
  lookOffsetFromAnchor?: [number, number, number];
  /** Optional end-of-beat anchor offset for smooth cinematic tracking / crane motion within the beat. */
  camEndOffsetFromAnchor?: [number, number, number];
  lookEndOffsetFromAnchor?: [number, number, number];
  focusActor?: ActorId;
  closeUpOffset?: [number, number, number];
  /** Optional end-of-beat close-up offset for smooth push-in / pull-back during close-up cut-ins. */
  closeUpEndOffset?: [number, number, number];
  closeUpLookOffset?: [number, number, number];
  /** Minimum camera distance (meters) from focusActor (keeps shield/rescue cut-ins strictly outside dome VFX!). */
  minDistMeters?: number;
  fov: number;
  endFov?: number;
  rollZ: number;
  dofBoost?: number;
  focusRange?: number;
  cutInBanner?: CameraBeatCutInBanner;
  /** Anime whip-zoom, Dutch roll, and letterbox squeeze tuning for ultimate/rescue cut-ins. */
  cameraPunch?: CameraBeatPunch;
}

export interface EvaluatedCameraBeat {
  beat: CameraBeat;
  /** Normalized progress [0, 1] inside the active beat. */
  u: number;
  camOffset?: [number, number, number];
  lookOffset?: [number, number, number];
  closeUpOffset?: [number, number, number];
  closeUpLookOffset?: [number, number, number];
  fov: number;
  rollZ: number;
  cutInAlpha: number;
  cutInSlide01: number;
}

export interface SkillEventImpactFx {
  hitstopSec?: number;
  slowMoScale?: number;
  slowMoDurSec?: number;
  flash?: number;
  flashHex?: string;
  speedlines?: number;
  bassBoom?: boolean;
}

export interface SkillFollowUpImpact {
  /** Delay in seconds after the parent SkillEvent.at when projectile/strike connects. */
  delaySec: number;
  impactFx?: SkillEventImpactFx;
  foley?: TrailerFoleyKind;
  rimHex?: number;
  rimStrength?: number;
  hitRayquaza?: { intensity: number; calmDown?: boolean };
  spawnDust?: { offset: [number, number, number]; count: number; tintHex: number };
}

export interface SkillEvent {
  at: number;
  caster: ActorId;
  skillId: SurvivorSkillId;
  targetActor?: ActorId;
  targetOffset?: [number, number, number];
  chargeMult: number;
  impactFx?: SkillEventImpactFx;
  foley?: TrailerFoleyKind;
  rimHex?: number;
  rimStrength?: number;
  hitRayquaza?: { intensity: number; calmDown?: boolean };
  triggerShield?: { offset: [number, number, number]; durSec: number; colorHex: number };
  spawnDust?: { offset: [number, number, number]; count: number; tintHex: number };
  deployTeam?: boolean;
  /**
   * When true, fires only the theatrical cue (custom translucent `triggerShield` dome, dust, rim,
   * impactFx, foley) WITHOUT spawning default `lab.castRealSkill` world construct/boulder geometry.
   */
  skipWorldSkillVfx?: boolean;
  /** Optional delayed connect beat (hitstop, recoil, dust, calmDown) timed to actual strike impact. */
  followUpImpact?: SkillFollowUpImpact;
}

/** Timed 3D Pokéball summon throw arc from a trainer (`thrower`) to an entering ally (`targetActor`). */
export interface SummonThrowEvent {
  /** Shot-local timestamp when `thrower` releases the Pokéball. */
  at: number;
  /** Shot-local timestamp when the Pokéball lands and deploys `targetActor` (matches `actorPresence.enterAt`). */
  landAt: number;
  thrower: ActorId;
  targetActor: ActorId;
}

export interface ActorPresenceWindow {
  /** Shot-local timestamp when actor enters visibility (e.g. Rayquaza arrival or Pokéball deploy burst). */
  enterAt?: number;
  /** Shot-local timestamp when actor cleanly exits visibility (e.g. left safely behind or absorbed into Pokéball). */
  exitAt?: number;
}

export interface ShotMoodShift {
  /** Shot-local timestamp when serene lighting/weather shifts into dramatic storm tone. */
  at: number;
  lighting: ScreenplayLightingPresetId;
  opticsPreset: CinemaGradePresetId;
  weather: WeatherKind;
  tempC?: number;
  bgmMood?: TrailerBgmMood;
}

export interface ShotCaptureTimeline {
  /** Red releases Pokéball toward subdued Rayquaza. */
  throwAt: number;
  /** Pokéball strikes Rayquaza and opens crimson absorption beam. */
  impactAt: number;
  /** Rayquaza finishes shrinking into the Pokéball (`actorPresence.rayquaza.exitAt`). */
  absorbEndAt: number;
  /** Three dramatic side-to-side wobble start timestamps on the sunlit grass. */
  wobbleStarts: readonly [number, number, number];
  /** Capture click + golden star-burst + GOTCHA celebration banner! */
  gotchaAt: number;
  /** 3D spinning, zooming POKé POCKET handheld game console begins revealing over live WebGL canvas. */
  consoleRevealStartAt: number;
  /** Handheld console settles crisply at full scale with authentic original capture UI. */
  consoleRevealEndAt: number;
}

export interface ScreenplayShot {
  id: string;
  shortLabel: string;
  titleZh: string;
  scene: 'combat-lab';
  biome: BiomeId;
  seed: { ox: number; oz: number };
  /**
   * Continuous world-space origin offset `[ox, oz]` (meters relative to single `reelBaseOrigin`).
   * Every shot picks up seamlessly where the previous shot's active actors ended — ZERO teleportation!
   */
  pursuitOffset: readonly [number, number];
  /** False in Opening Acts 1-2 before protagonist Red intervenes; true from Shot 3 onward. */
  heroParticipates: boolean;
  resetLabArena?: boolean;
  /** Fast-forwards terrain & flora recovery on shot start (used for sunlit finale). */
  fastForwardRecoverySec?: number;
  baseDurationSec: number;
  minBeats: number;
  lighting: ScreenplayLightingPresetId;
  opticsPreset: CinemaGradePresetId;
  /** Optional mid-shot lighting/weather mood shift (e.g. Shot 1 peaceful golden morning -> storm arrival). */
  moodShift?: ShotMoodShift;
  dofBoost?: number;
  bloomBoost?: number;
  godRayBoost?: number;
  weather: WeatherKind;
  tempC: number;
  bgmMood: TrailerBgmMood;
  transitionIn?: {
    kind: CinemaTransitionKind;
    accentHex?: string;
  };
  /** Ultra-minimal natural dialogue line (null/undefined on pure visual/action shots — zero cringe essays!). */
  subtitle?: string | null;
  /** Optional shot-local cutoff time when the subtitle fades cleanly away (e.g. before wobbles & console reveal). */
  subtitleEndAt?: number;
  bossBanner?: {
    startAt: number;
    endAt: number;
    eyebrow: string;
    titleZh: string;
    subEn: string;
  };
  titleCard?: {
    startAt: number;
    eyebrow: string;
    mainTitle: string;
    subTitle: string;
    tagline: string;
  };
  /** Structured 3D Pokéball summon throw arcs (Shot 4 twin Pokéball deployment). */
  summonThrows?: readonly SummonThrowEvent[];
  /** Structured Finale Pokéball capture & 3D Handheld Console Reveal timeline (Shot 8). */
  captureTimeline?: ShotCaptureTimeline;
  /** Optional enter/exit windows for mid-shot arrivals, Pokéball deploys, wild safety exits, or capture absorption. */
  actorPresence?: Partial<Record<ActorId, ActorPresenceWindow>>;
  actors: Partial<Record<ActorId, ActorKeyframe[]>>;
  cameraBeats: CameraBeat[];
  skillEvents: SkillEvent[];
}

const FLOWING_ENTRY_STANCES: ReadonlySet<ActorStance> = new Set<ActorStance>([
  'sprint',
  'evade',
  'strike_dash',
  'fly_strafe',
  'swoop_dive',
  'evacuate',
]);

const PAUSE_OR_PIVOT_STANCES: ReadonlySet<ActorStance> = new Set<ActorStance>([
  'idle',
  'command',
  'brace',
  'shield',
  'windup',
  'stagger',
  'celebrate',
]);

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

function easeOutCubic(t: number): number {
  const c = clamp01(t);
  const inv = 1 - c;
  return 1 - inv * inv * inv;
}

function lerpScalar(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpVec3(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  t: number,
): [number, number, number] {
  return [lerpScalar(a[0], b[0], t), lerpScalar(a[1], b[1], t), lerpScalar(a[2], b[2], t)];
}

/**
 * Computes an overshoot-free Fritsch-Carlson monotone cubic Hermite tangent slope (units/sec)
 * at knot `idx` along a single spatial axis. Guarantees:
 * - Zero overshoot on stationary holds (windup / brace / shield) or sharp reversals
 * - Smooth C1 velocity continuity across multi-waypoint running / flying chase lanes
 * - Zero circular sin/cos oscillation
 */
function computeAxisKnotSlope(
  keyframes: readonly ActorKeyframe[],
  idx: number,
  pick: (k: ActorKeyframe) => number,
): number {
  const n = keyframes.length;
  if (n < 2) return 0;

  if (idx === 0) {
    const k0 = keyframes[0];
    const k1 = keyframes[1];
    const dt = k1.t - k0.t;
    if (dt <= 1e-6) return 0;
    const segSlope = (pick(k1) - pick(k0)) / dt;
    return FLOWING_ENTRY_STANCES.has(k0.stance) ? segSlope * 0.65 : 0;
  }

  if (idx === n - 1) {
    const kPrev = keyframes[n - 2];
    const kLast = keyframes[n - 1];
    const dt = kLast.t - kPrev.t;
    if (dt <= 1e-6) return 0;
    const segSlope = (pick(kLast) - pick(kPrev)) / dt;
    return FLOWING_ENTRY_STANCES.has(kLast.stance) ? segSlope * 0.55 : 0;
  }

  const kPrev = keyframes[idx - 1];
  const kCurr = keyframes[idx];
  const kNext = keyframes[idx + 1];

  if (PAUSE_OR_PIVOT_STANCES.has(kCurr.stance)) return 0;

  const dtPrev = kCurr.t - kPrev.t;
  const dtNext = kNext.t - kCurr.t;
  if (dtPrev <= 1e-6 || dtNext <= 1e-6) return 0;

  const sPrev = (pick(kCurr) - pick(kPrev)) / dtPrev;
  const sNext = (pick(kNext) - pick(kCurr)) / dtNext;

  if (sPrev * sNext <= 0) return 0;

  const w1 = 2 * dtNext + dtPrev;
  const w2 = dtNext + 2 * dtPrev;
  return (w1 + w2) / (w1 / sPrev + w2 / sNext);
}

/**
 * Evaluates a cubic Hermite segment on one axis, returning exact interpolated value and
 * exact analytical velocity `dp/dt` (meters/sec).
 */
function evalHermiteAxis(
  p0: number,
  p1: number,
  slope0: number,
  slope1: number,
  u: number,
  dt: number,
): { pos: number; vel: number } {
  const u2 = u * u;
  const u3 = u2 * u;
  const m0 = slope0 * dt;
  const m1 = slope1 * dt;

  const h00 = 2 * u3 - 3 * u2 + 1;
  const h10 = u3 - 2 * u2 + u;
  const h01 = -2 * u3 + 3 * u2;
  const h11 = u3 - u2;
  const pos = h00 * p0 + h10 * m0 + h01 * p1 + h11 * m1;

  const dh00 = 6 * u2 - 6 * u;
  const dh10 = 3 * u2 - 4 * u + 1;
  const dh01 = -6 * u2 + 6 * u;
  const dh11 = 3 * u2 - 2 * u;
  const vel = (dh00 * p0 + dh10 * m0 + dh01 * p1 + dh11 * m1) / dt;

  return { pos, vel };
}

/**
 * Pure, deterministic evaluator for authored tactical ActorKeyframe tracks.
 * Uses overshoot-free monotone cubic Hermite interpolation with exact analytical tangent velocity
 * `(vx, vz)` so 8-direction PMD sprites naturally face their exact direction of travel.
 */
export function evaluateActorTrack(
  keyframes: readonly ActorKeyframe[],
  shotAge: number,
): EvaluatedActorState {
  if (keyframes.length === 0) {
    return {
      dx: 0,
      dy: 0,
      dz: 0,
      vx: 0,
      vz: 0,
      stance: 'idle',
      tiltZ: 0,
      stretchY: 1,
    };
  }

  const first = keyframes[0];
  if (keyframes.length === 1 || shotAge <= first.t) {
    const vx0 = keyframes.length > 1 && shotAge === first.t ? computeAxisKnotSlope(keyframes, 0, (k) => k.dx) : 0;
    const vz0 = keyframes.length > 1 && shotAge === first.t ? computeAxisKnotSlope(keyframes, 0, (k) => k.dz) : 0;
    return {
      dx: first.dx,
      dy: first.dy,
      dz: first.dz,
      vx: vx0,
      vz: vz0,
      stance: first.stance,
      faceTarget: first.faceTarget,
      tiltZ: first.tiltZ ?? 0,
      stretchY: first.stretchY ?? 1,
      afterimageHex: first.afterimageHex,
    };
  }

  const last = keyframes[keyframes.length - 1];
  if (shotAge >= last.t) {
    return {
      dx: last.dx,
      dy: last.dy,
      dz: last.dz,
      vx: 0,
      vz: 0,
      stance: last.stance,
      faceTarget: last.faceTarget,
      tiltZ: last.tiltZ ?? 0,
      stretchY: last.stretchY ?? 1,
      afterimageHex: last.afterimageHex,
    };
  }

  let segIdx = 0;
  for (let i = 0; i < keyframes.length - 1; i++) {
    if (shotAge >= keyframes[i].t && shotAge <= keyframes[i + 1].t) {
      segIdx = i;
      break;
    }
  }

  const k0 = keyframes[segIdx];
  const k1 = keyframes[segIdx + 1];
  const dt = k1.t - k0.t;
  if (dt <= 1e-6) {
    return {
      dx: k1.dx,
      dy: k1.dy,
      dz: k1.dz,
      vx: 0,
      vz: 0,
      stance: k1.stance,
      faceTarget: k1.faceTarget,
      tiltZ: k1.tiltZ ?? 0,
      stretchY: k1.stretchY ?? 1,
      afterimageHex: k1.afterimageHex,
    };
  }

  const u = clamp01((shotAge - k0.t) / dt);
  const s = smoothstep(u);

  const sx0 = computeAxisKnotSlope(keyframes, segIdx, (k) => k.dx);
  const sx1 = computeAxisKnotSlope(keyframes, segIdx + 1, (k) => k.dx);
  const sy0 = computeAxisKnotSlope(keyframes, segIdx, (k) => k.dy);
  const sy1 = computeAxisKnotSlope(keyframes, segIdx + 1, (k) => k.dy);
  const sz0 = computeAxisKnotSlope(keyframes, segIdx, (k) => k.dz);
  const sz1 = computeAxisKnotSlope(keyframes, segIdx + 1, (k) => k.dz);

  const ex = evalHermiteAxis(k0.dx, k1.dx, sx0, sx1, u, dt);
  const ey = evalHermiteAxis(k0.dy, k1.dy, sy0, sy1, u, dt);
  const ez = evalHermiteAxis(k0.dz, k1.dz, sz0, sz1, u, dt);

  return {
    dx: ex.pos,
    dy: ey.pos,
    dz: ez.pos,
    vx: ex.vel,
    vz: ez.vel,
    stance: k0.stance,
    faceTarget: k0.faceTarget,
    tiltZ: lerpScalar(k0.tiltZ ?? 0, k1.tiltZ ?? 0, s),
    stretchY: lerpScalar(k0.stretchY ?? 1, k1.stretchY ?? 1, s),
    afterimageHex: k0.afterimageHex,
  };
}

/**
 * Checks whether an actor present in `shot.actors` should be visibly rendered at `shotAge`,
 * honoring mid-shot arrivals (`enterAt`) and safe exits / Pokéball absorption (`exitAt`).
 */
export function isActorVisibleAt(shot: ScreenplayShot, actorId: ActorId, shotAge: number): boolean {
  const track = shot.actors[actorId];
  if (!track || track.length === 0) return false;
  const win = shot.actorPresence?.[actorId];
  if (!win) return true;
  if (win.enterAt !== undefined && shotAge < win.enterAt) return false;
  if (win.exitAt !== undefined && shotAge > win.exitAt) return false;
  return true;
}

/**
 * Pure deterministic evaluator for `CameraBeat[]`: selects the active beat at `shotAge`
 * and computes smooth interpolated anchor/close-up offsets, FOV, and cut-in banner envelopes.
 */
export function evaluateCameraBeat(
  beats: readonly CameraBeat[],
  shotAge: number,
): EvaluatedCameraBeat | null {
  if (beats.length === 0) return null;

  let active = beats[beats.length - 1];
  for (let i = 0; i < beats.length; i++) {
    const b = beats[i];
    if (shotAge <= b.endAt || i === beats.length - 1) {
      active = b;
      break;
    }
  }

  const dur = Math.max(0.05, active.endAt - active.startAt);
  const u = clamp01((shotAge - active.startAt) / dur);
  const s = smoothstep(u);

  const camOffset = active.camOffsetFromAnchor
    ? active.camEndOffsetFromAnchor
      ? lerpVec3(active.camOffsetFromAnchor, active.camEndOffsetFromAnchor, s)
      : ([...active.camOffsetFromAnchor] as [number, number, number])
    : undefined;

  const lookOffset = active.lookOffsetFromAnchor
    ? active.lookEndOffsetFromAnchor
      ? lerpVec3(active.lookOffsetFromAnchor, active.lookEndOffsetFromAnchor, s)
      : ([...active.lookOffsetFromAnchor] as [number, number, number])
    : undefined;

  const closeUpOffset = active.closeUpOffset
    ? active.closeUpEndOffset
      ? lerpVec3(active.closeUpOffset, active.closeUpEndOffset, s)
      : ([...active.closeUpOffset] as [number, number, number])
    : undefined;

  const closeUpLookOffset = active.closeUpLookOffset
    ? ([...active.closeUpLookOffset] as [number, number, number])
    : undefined;

  const fov = active.endFov !== undefined ? lerpScalar(active.fov, active.endFov, s) : active.fov;

  const cutInAlpha = active.cutInBanner
    ? Math.min(easeOutCubic(u / 0.22), clamp01((1 - u) / 0.2))
    : 0;
  const cutInSlide01 = active.cutInBanner ? easeOutCubic(u / 0.25) : 0;

  return {
    beat: active,
    u,
    camOffset,
    lookOffset,
    closeUpOffset,
    closeUpLookOffset,
    fov,
    rollZ: active.rollZ,
    cutInAlpha,
    cutInSlide01,
  };
}

/**
 * Builds the 8-Shot Continuous Single-World Cinema Screenplay (~45.8s base):
 * - ONE unbroken infinite `verdant_forest` world (`DEFAULT_COMBAT_LAB_SEED`) — ZERO `rerollWorld` stutter,
 *   ZERO disconnected terrain jumps! Every shot hands off at exact `0.0m` world continuity:
 *   `[0,0] -> [4,-3] -> [6,-4] -> [26,-18] -> [44,-30] -> [60,-42] -> [72,-50] -> [78,-54]`.
 * - Shot 1: Living golden-morning meadow (`0–2.4s`, 6 peaceful well-spaced wild Pokémon: Eevee, Bulbasaur, Snorlax,
 *   Psyduck on grass + Altaria & Butterfree soaring overhead with true flapping wings, zero skills/chaos) -> Rayquaza descends at `2.4s`!
 * - Shot 2: Crystal-clear 2-beat cause-and-effect rescue on the SAME meadow (`[4,-3]`):
 *   Beat 2A (`0–2.0s`) frames Rayquaza casting Draco Meteor (`dragon`), Beat 2B (`2.0–4.8s`, `minDistMeters: 12.5`)
 *   frames Bulbasaur & Snorlax surging strictly between the incoming meteor & trembling Eevee raising Protect (`protect`).
 * - Shot 3: Red & Pikachu arrive (`[6,-4]`), taunt Rayquaza (`「喂——看这边！」`), and sprint `>20m` northeast
 *   with elevated wide framing keeping Red's full body clear above the bottom dock while wild trio stay safe behind!
 * - Shot 4: Picks up at exact `[26,-18]`; Beat 4A frames foreground-left Red (`dx: -11, dz: +6`) hurling twin Pokéballs
 *   (`summonThrows`, `「去吧，喷火龙、妙蛙花！」`) to well-separated left/center allies vs right-flank Rayquaza (`>= 9m` apart!).
 * - Shots 5–7: Clean left-vs-right running pursuit battles (`>= 8m` ally-boss spacing) with clear `1.7s` anime ultimate
 *   cut-in windows (`FLARE BLITZ`, `SOLAR BEAM`, `THUNDERBOLT`) knocking Rayquaza down from berserk rage!
 * - Shot 8 (`[78,-54]`): Pokéball capture (`「收服它！」`, `subtitleEndAt: 1.85`) with squad west of the ball `[2.6,-1.2]`
 *   and an unobstructed east-southeast wobble camera `[8.8, 3.2, 5.4]` -> GOTCHA -> real `HandheldConsole` reveal!
 */
export function buildBattleScreenplay(): ScreenplayShot[] {
  const seamlessSeed = { ...SCREENPLAY_SEAMLESS_WORLD_SEED };

  return [
    // =========================================================================
    // SHOT 1: Living Sunlit Meadow (0-2.4s, 6 harmonious wild Pokémon) ->
    //         Berserk Rayquaza Descends From Northeast (2.4-5.4s) — [0, 0]
    // =========================================================================
    {
      id: 'shot01_peaceful_valley_prelude',
      shortLabel: '☀️ 1·晨曦草甸·异变突至',
      titleZh: '第1幕 · 晨曦草甸：六只野生伙伴悠然栖息，暴走裂空座破云降临！',
      scene: 'combat-lab',
      biome: SCREENPLAY_SEAMLESS_WORLD_BIOME,
      seed: { ...seamlessSeed },
      pursuitOffset: [0, 0],
      heroParticipates: false,
      resetLabArena: true,
      baseDurationSec: 5.4,
      minBeats: 12,
      lighting: 'dawn_glory',
      opticsPreset: 'golden_diorama',
      moodShift: {
        at: 2.4,
        lighting: 'storm_night',
        opticsPreset: 'storm_kaiju',
        weather: 'storm',
        tempC: 14,
        bgmMood: 'kaiju_omen',
      },
      dofBoost: 1.05,
      bloomBoost: 1.24,
      godRayBoost: 1.28,
      weather: 'clear',
      tempC: 22,
      bgmMood: 'sunrise_diorama',
      subtitle: null,
      bossBanner: {
        startAt: 2.65,
        endAt: 4.55,
        eyebrow: '⚠ WARNING // 异常灾害级传说暴走',
        titleZh: '暴走 · 裂空座',
        subEn: 'BERSERK RAYQUAZA   ·   SKY HIGH CALAMITY',
      },
      actorPresence: {
        rayquaza: { enterAt: 2.4 },
      },
      actors: {
        // 6 harmonious, organically scattered peaceful wild Pokémon across the flat sunny meadow glade
        // (NO straight riverbank line-up: Eevee & Bulbasaur playfully near center-front, Snorlax lounging
        // back-left on flat grass, Psyduck waddling right-front, Altaria & Butterfree soaring overhead!)
        eevee: [
          { t: 0.0, dx: -0.8, dy: 0, dz: 2.4, stance: 'idle', faceTarget: 'butterfree' },
          { t: 1.2, dx: 0.6, dy: 0.25, dz: 0.6, stance: 'celebrate', faceTarget: 'butterfree', stretchY: 1.06 },
          { t: 2.4, dx: 1.4, dy: 0, dz: -0.6, stance: 'brace', faceTarget: 'rayquaza' },
          { t: 3.85, dx: 2.2, dy: 0, dz: -1.5, stance: 'evade', faceTarget: 'rayquaza' },
          { t: 5.4, dx: 2.6, dy: 0, dz: -2.0, stance: 'stagger', faceTarget: 'rayquaza', tiltZ: 0.14 },
        ],
        bulbasaur: [
          { t: 0.0, dx: -3.2, dy: 0, dz: -0.4, stance: 'idle', faceTarget: 'eevee' },
          { t: 1.35, dx: -1.2, dy: 0, dz: 1.4, stance: 'celebrate', faceTarget: 'eevee' },
          { t: 2.4, dx: -0.4, dy: 0, dz: 0.6, stance: 'brace', faceTarget: 'rayquaza' },
          { t: 3.9, dx: 1.2, dy: 0, dz: -1.0, stance: 'sprint', faceTarget: 'eevee' },
          { t: 5.4, dx: 2.2, dy: 0, dz: -2.6, stance: 'sprint', faceTarget: 'eevee' },
        ],
        // Comfortably lounging back-left on flat meadow grass (organic triangle with Eevee & Bulbasaur!)
        snorlax: [
          { t: 0.0, dx: -5.6, dy: 0, dz: -4.6, stance: 'idle', faceTarget: 'eevee' },
          { t: 1.4, dx: -4.8, dy: 0, dz: -4.2, stance: 'celebrate', faceTarget: 'eevee' },
          { t: 2.4, dx: -3.6, dy: 0, dz: -3.8, stance: 'brace', faceTarget: 'rayquaza' },
          { t: 3.9, dx: -1.2, dy: 0, dz: -3.5, stance: 'sprint', faceTarget: 'eevee' },
          { t: 5.4, dx: 1.4, dy: 0, dz: -3.4, stance: 'sprint', faceTarget: 'eevee' },
        ],
        psyduck: [
          { t: 0.0, dx: 5.2, dy: 0, dz: 3.2, stance: 'idle', faceTarget: 'eevee' },
          { t: 1.4, dx: 3.4, dy: 0, dz: 1.8, stance: 'celebrate', faceTarget: 'eevee' },
          { t: 2.4, dx: 2.6, dy: 0, dz: 2.6, stance: 'brace', faceTarget: 'rayquaza' },
          { t: 3.9, dx: -4.2, dy: 0, dz: 6.4, stance: 'evade' },
          { t: 5.4, dx: -12.2, dy: 0, dz: 9.6, stance: 'evacuate' },
        ],
        butterfree: [
          { t: 0.0, dx: -2.4, dy: 2.6, dz: -2.2, stance: 'fly_strafe', faceTarget: 'eevee' },
          { t: 1.3, dx: 1.8, dy: 3.2, dz: 0.8, stance: 'celebrate', faceTarget: 'eevee' },
          { t: 2.4, dx: 3.0, dy: 3.4, dz: -0.4, stance: 'evade' },
          { t: 4.0, dx: -5.5, dy: 4.4, dz: -5.8, stance: 'evacuate' },
          { t: 5.4, dx: -13.5, dy: 5.2, dz: -10.4, stance: 'evacuate' },
        ],
        altaria: [
          { t: 0.0, dx: -9.5, dy: 4.8, dz: -7.8, stance: 'fly_strafe' },
          { t: 1.4, dx: -0.5, dy: 5.4, dz: -5.2, stance: 'fly_strafe' },
          { t: 2.4, dx: 4.2, dy: 5.2, dz: -6.5, stance: 'evade' },
          { t: 4.0, dx: -4.5, dy: 6.2, dz: -9.8, stance: 'evacuate' },
          { t: 5.4, dx: -14.5, dy: 6.8, dz: -12.5, stance: 'evacuate' },
        ],
        // Enters at t=2.4s descending ominously from high northeast [22, -16] -> [11, -8]
        rayquaza: [
          { t: 2.4, dx: 22.0, dy: 14.0, dz: -16.0, stance: 'swoop_dive', faceTarget: 'eevee', tiltZ: 0.14 },
          { t: 3.9, dx: 15.5, dy: 6.2, dz: -11.2, stance: 'swoop_dive', faceTarget: 'eevee', tiltZ: 0.08 },
          { t: 5.4, dx: 11.0, dy: 5.4, dz: -8.0, stance: 'fly_strafe', faceTarget: 'eevee', tiltZ: -0.04 },
        ],
      },
      cameraBeats: [
        {
          id: 's01_peaceful_meadow_glide',
          startAt: 0.0,
          endAt: 2.4,
          framing: 'wide_tactical',
          camOffsetFromAnchor: [-10.5, 8.2, 20.5],
          camEndOffsetFromAnchor: [-4.5, 9.0, 21.0],
          lookOffsetFromAnchor: [-2.2, 2.0, 0.0],
          lookEndOffsetFromAnchor: [0.2, 2.2, -0.8],
          fov: 48,
          rollZ: 0,
          focusRange: 20,
        },
        {
          id: 's01_rayquaza_descent_wide',
          startAt: 2.4,
          endAt: 6.2,
          framing: 'wide_tactical',
          camOffsetFromAnchor: [-3.5, 11.5, 27.5],
          camEndOffsetFromAnchor: [3.6, 14.0, 29.0],
          lookOffsetFromAnchor: [8.0, 5.8, -6.5],
          lookEndOffsetFromAnchor: [7.0, 3.6, -5.2],
          fov: 54,
          rollZ: -0.018,
          focusRange: 25,
        },
      ],
      skillEvents: [
        // Single ominous arrival aura — zero twister spam washing out Eevee!
        {
          at: 2.85,
          caster: 'rayquaza',
          skillId: 'dragon_dance',
          targetOffset: [16.5, 7.0, -12.0],
          chargeMult: 1.15,
          foley: 'boss_roar',
          rimHex: 0x69ff88,
          rimStrength: 0.28,
          impactFx: { flash: 0.24, flashHex: '#d0f4ff', bassBoom: true },
        },
      ],
    },

    // =========================================================================
    // SHOT 2: Clear 2-Beat Visual Cause-and-Effect Rescue on SAME Meadow — [4, -3]
    //         Beat 2A (0-2.0s): Rayquaza casts Draco Meteor (crisp 21m HD-2D cut-in!)
    //         Beat 2B (2.0-4.8s): Eevee, Bulbasaur & Snorlax side-by-side in crystal Protect dome!
    // =========================================================================
    {
      id: 'shot02_meteor_rescue_closeup',
      shortLabel: '🛡️ 2·流星特写·舍身护友',
      titleZh: '第2幕 · 因果特写：裂空座轰下流星群，妙蛙种子与卡比兽舍身冲出撑起守住护盾！',
      scene: 'combat-lab',
      biome: SCREENPLAY_SEAMLESS_WORLD_BIOME,
      seed: { ...seamlessSeed },
      pursuitOffset: [4, -3],
      heroParticipates: false,
      baseDurationSec: 4.8,
      minBeats: 10,
      lighting: 'storm_night',
      opticsPreset: 'storm_kaiju',
      dofBoost: 1.05,
      bloomBoost: 1.26,
      weather: 'storm',
      tempC: 14,
      bgmMood: 'kaiju_omen',
      transitionIn: { kind: 'hard_cut' },
      subtitle: null,
      actors: {
        // Exact 0.0m world handoff from Shot 1! Side-by-side inside translucent dome in Beat 2B:
        // Eevee [-1.6, 0, +0.9], Bulbasaur [+0.3, 0, +0.1], Snorlax [+1.8, 0, -0.5]!
        eevee: [
          { t: 0.0, dx: -1.4, dy: 0, dz: 1.0, stance: 'stagger', faceTarget: 'rayquaza', tiltZ: 0.14 },
          { t: 1.95, dx: -0.4, dy: 0, dz: 0.2, stance: 'brace', faceTarget: 'rayquaza', tiltZ: -0.1, stretchY: 0.9 },
          { t: 2.25, dx: -1.6, dy: 0, dz: 0.9, stance: 'brace', faceTarget: 'rayquaza', tiltZ: -0.06 },
          { t: 3.1, dx: -1.6, dy: 0, dz: 0.9, stance: 'evade', faceTarget: 'bulbasaur', tiltZ: 0.06 },
          { t: 4.8, dx: -1.8, dy: 0, dz: 1.1, stance: 'brace', faceTarget: 'rayquaza' },
        ],
        bulbasaur: [
          { t: 0.0, dx: -1.8, dy: 0, dz: 0.4, stance: 'sprint', faceTarget: 'eevee', tiltZ: -0.1 },
          { t: 1.95, dx: -0.6, dy: 0, dz: 0.2, stance: 'sprint', faceTarget: 'rayquaza', tiltZ: -0.14 },
          { t: 2.25, dx: 0.3, dy: 0, dz: 0.1, stance: 'shield', faceTarget: 'rayquaza', stretchY: 1.08 },
          { t: 2.85, dx: 0.3, dy: 0, dz: 0.1, stance: 'brace', faceTarget: 'rayquaza', stretchY: 0.92 },
          { t: 4.8, dx: 0.2, dy: 0, dz: 0.0, stance: 'brace', faceTarget: 'rayquaza' },
        ],
        snorlax: [
          { t: 0.0, dx: -2.6, dy: 0, dz: -0.4, stance: 'sprint', faceTarget: 'eevee', tiltZ: -0.08 },
          { t: 1.95, dx: 0.4, dy: 0, dz: -0.4, stance: 'sprint', faceTarget: 'rayquaza', tiltZ: -0.1 },
          { t: 2.25, dx: 1.8, dy: 0, dz: -0.5, stance: 'shield', faceTarget: 'rayquaza', stretchY: 1.06 },
          { t: 2.85, dx: 1.8, dy: 0, dz: -0.5, stance: 'brace', faceTarget: 'rayquaza', stretchY: 0.92 },
          { t: 4.8, dx: 1.6, dy: 0, dz: -0.6, stance: 'brace', faceTarget: 'rayquaza' },
        ],
        rayquaza: [
          { t: 0.0, dx: 7.0, dy: 5.4, dz: -5.0, stance: 'windup', faceTarget: 'eevee', tiltZ: -0.1, stretchY: 1.08 },
          { t: 0.85, dx: 9.5, dy: 6.8, dz: -6.6, stance: 'fly_strafe', faceTarget: 'eevee', tiltZ: 0.06 },
          // Strictly high & northeast (dx >= +10, dz <= -7, dy >= 6.8) throughout Beat 2B (2.0-4.8s)
          // so Rayquaza looms behind/above the Protect dome and NEVER blocks southwest camera -> Bulbasaur!
          { t: 2.0, dx: 11.0, dy: 7.2, dz: -7.8, stance: 'fly_strafe', faceTarget: 'eevee' },
          { t: 3.5, dx: 11.8, dy: 7.6, dz: -8.4, stance: 'windup', faceTarget: 'eevee', tiltZ: -0.12 },
          {
            t: 3.75,
            dx: 11.4,
            dy: 7.4,
            dz: -8.0,
            stance: 'swoop_dive',
            faceTarget: 'eevee',
            tiltZ: -0.2,
            afterimageHex: 0x69ff88,
          },
          { t: 4.8, dx: 10.4, dy: 7.0, dz: -7.4, stance: 'swoop_dive', faceTarget: 'eevee', tiltZ: -0.16 },
        ],
      },
      cameraBeats: [
        {
          id: 's02_rayquaza_meteor_cast_ult',
          startAt: 0.0,
          endAt: 2.0,
          framing: 'closeup_ultimate',
          focusActor: 'rayquaza',
          closeUpOffset: [-15.5, 4.2, 18.5],
          closeUpEndOffset: [-14.2, 3.8, 17.0],
          closeUpLookOffset: [0, 6.2, 0],
          minDistMeters: 21.0,
          fov: 44,
          endFov: 36,
          rollZ: -0.052,
          dofBoost: 1.12,
          focusRange: 18.0,
          cameraPunch: { fovPeak: 35, rollDeg: -6.0, letterboxBoost: 0.24 },
          cutInBanner: {
            eyebrow: '☄️ 传说龙系奥义 // 暴走裂空座',
            skillZh: '流星群',
            skillEn: 'DRACO METEOR',
            accentHex: '#ff4d6d',
            theme: 'dragon',
          },
        },
        {
          // Explicit minDistMeters: 12.5 keeps camera strictly OUTSIDE the emerald Protect dome!
          id: 's02_guardian_shield_rescue',
          startAt: 2.0,
          endAt: 5.6,
          framing: 'closeup_rescue',
          focusActor: 'bulbasaur',
          minDistMeters: 12.5,
          closeUpOffset: [-6.5, 3.4, 11.2],
          closeUpEndOffset: [-5.2, 3.8, 12.8],
          closeUpLookOffset: [0.0, 1.5, 0.1],
          fov: 42,
          endFov: 44,
          rollZ: 0.032,
          dofBoost: 1.0,
          focusRange: 14.0,
          cameraPunch: { fovPeak: 38, rollDeg: 4.0, letterboxBoost: 0.18 },
          cutInBanner: {
            eyebrow: '🛡️ 舍身守护 // 妙蛙种子 × 卡比兽',
            skillZh: '守住光墙',
            skillEn: 'PROTECT BARRIER',
            accentHex: '#51cf66',
            theme: 'protect',
          },
        },
      ],
      skillEvents: [
        {
          at: 0.55,
          caster: 'rayquaza',
          skillId: 'draco_meteor',
          targetOffset: [0.8, 0, -0.2],
          chargeMult: 1.42,
          foley: 'boss_roar',
          rimHex: 0xff6b6b,
          rimStrength: 0.28,
          impactFx: { flash: 0.24, flashHex: '#ffe3e3', speedlines: 0.72 },
          followUpImpact: {
            delaySec: 1.9,
            spawnDust: { offset: [0.8, 0, -0.2], count: 16, tintHex: 0xffd8a8 },
            impactFx: {
              hitstopSec: 0.058,
              slowMoScale: 0.28,
              slowMoDurSec: 0.45,
              flash: 0.48,
              flashHex: '#fff3bf',
              speedlines: 0.85,
              bassBoom: true,
            },
          },
        },
        {
          // Crystal translucent `triggerShield` dome ONLY (`skipWorldSkillVfx: true`) — ZERO opaque green rocks
          // or giant vine pillars blocking Eevee, Bulbasaur, or Snorlax!
          at: 2.25,
          caster: 'bulbasaur',
          skillId: 'reflect_screen',
          skipWorldSkillVfx: true,
          targetOffset: [0.3, 0, 0.1],
          chargeMult: 1.15,
          foley: 'pokeball',
          rimHex: 0x8ce99a,
          rimStrength: 0.26,
          triggerShield: { offset: [0.3, 0, 0.1], durSec: 1.65, colorHex: 0x51cf66 },
          spawnDust: { offset: [0.6, 0, -0.2], count: 10, tintHex: 0xb2f2bb },
        },
      ],
    },

    // =========================================================================
    // SHOT 3: Hero Arrives on SAME Meadow [6, -4] -> Pikachu Taunts Rayquaza ->
    //         Red & Pikachu Sprint Northeast (>20m) With Elevated Full-Body Framing!
    // =========================================================================
    {
      id: 'shot03_hero_lure_and_escape',
      shortLabel: '⚡ 3·诱敌引离·东北突奔',
      titleZh: '第3幕 · 诱敌引离：主角与皮卡丘闪击吸引仇恨，向东北奔跑引开裂空座！',
      scene: 'combat-lab',
      biome: SCREENPLAY_SEAMLESS_WORLD_BIOME,
      seed: { ...seamlessSeed },
      pursuitOffset: [6, -4],
      heroParticipates: true,
      baseDurationSec: 5.8,
      minBeats: 12,
      lighting: 'storm_night',
      opticsPreset: 'storm_kaiju',
      dofBoost: 0.88,
      bloomBoost: 1.24,
      weather: 'storm',
      tempC: 14,
      bgmMood: 'boss_climax',
      transitionIn: { kind: 'hard_cut' },
      subtitle: '喂——看这边！',
      subtitleEndAt: 2.2,
      actorPresence: {
        eevee: { exitAt: 2.9 },
        bulbasaur: { exitAt: 2.95 },
        snorlax: { exitAt: 3.0 },
      },
      actors: {
        // Red arrives on south-west flank, shouts taunt, then sprints northeast >28m to world [20.0, -19.2]!
        red: [
          { t: 0.0, dx: -9.8, dy: 0, dz: 12.5, stance: 'sprint', faceTarget: 'rayquaza' },
          { t: 1.2, dx: -6.4, dy: 0, dz: 9.2, stance: 'command', faceTarget: 'rayquaza' },
          { t: 1.8, dx: -5.2, dy: 0, dz: 6.8, stance: 'sprint' },
          { t: 3.8, dx: 4.4, dy: 0, dz: -4.2, stance: 'sprint' },
          { t: 5.8, dx: 14.0, dy: 0, dz: -15.2, stance: 'sprint', faceTarget: 'rayquaza' },
        ],
        // Pikachu dashes in for crisp Volt Tackle taunt (1.15s), then sprints northeast >20m to world [26.8, -21.0]!
        pikachu: [
          { t: 0.0, dx: -7.2, dy: 0.2, dz: 9.5, stance: 'sprint', faceTarget: 'rayquaza' },
          {
            t: 0.55,
            dx: -2.4,
            dy: 0.3,
            dz: 4.0,
            stance: 'strike_dash',
            faceTarget: 'rayquaza',
            tiltZ: -0.22,
            stretchY: 1.12,
            afterimageHex: 0xffe066,
          },
          {
            t: 1.25,
            dx: 3.2,
            dy: 1.2,
            dz: -1.8,
            stance: 'evade',
            faceTarget: 'rayquaza',
            tiltZ: 0.14,
            stretchY: 1.05,
          },
          { t: 1.8, dx: 4.5, dy: 0, dz: -4.0, stance: 'sprint' },
          { t: 3.8, dx: 12.8, dy: 0, dz: -10.8, stance: 'sprint' },
          { t: 5.8, dx: 20.8, dy: 0, dz: -17.0, stance: 'sprint', faceTarget: 'rayquaza' },
        ],
        // Rayquaza world [14.4,-10.4] -> local [8.4,-6.4]; surges northeast to world [35.5, -23.8]!
        rayquaza: [
          { t: 0.0, dx: 8.4, dy: 7.0, dz: -6.4, stance: 'swoop_dive', faceTarget: 'eevee', tiltZ: -0.16 },
          { t: 1.6, dx: 7.2, dy: 4.8, dz: -5.4, stance: 'stagger', faceTarget: 'pikachu', tiltZ: 0.22 },
          { t: 2.3, dx: 10.2, dy: 5.2, dz: -7.5, stance: 'windup', faceTarget: 'pikachu' },
          { t: 3.8, dx: 19.5, dy: 5.4, dz: -13.5, stance: 'fly_strafe', faceTarget: 'pikachu' },
          { t: 5.8, dx: 29.5, dy: 5.2, dz: -19.8, stance: 'fly_strafe', faceTarget: 'pikachu' },
        ],
        // Exact 0.0m handoff from Shot 2! Wild trio retreat northwest into safe meadow shelter (>= 10m clear of Red!)
        eevee: [
          { t: 0.0, dx: -3.8, dy: 0, dz: 2.1, stance: 'brace', faceTarget: 'rayquaza' },
          { t: 1.1, dx: -6.8, dy: 0, dz: -0.4, stance: 'evacuate' },
          { t: 2.85, dx: -12.2, dy: 0, dz: -4.4, stance: 'evacuate' },
        ],
        bulbasaur: [
          { t: 0.0, dx: -1.8, dy: 0, dz: 1.0, stance: 'brace', faceTarget: 'rayquaza' },
          { t: 1.2, dx: -4.8, dy: 0, dz: -1.8, stance: 'evacuate' },
          { t: 2.9, dx: -10.2, dy: 0, dz: -6.2, stance: 'evacuate' },
        ],
        snorlax: [
          { t: 0.0, dx: -0.4, dy: 0, dz: 0.4, stance: 'brace', faceTarget: 'rayquaza' },
          { t: 1.3, dx: -4.0, dy: 0, dz: -3.6, stance: 'evacuate' },
          { t: 2.95, dx: -10.5, dy: 0, dz: -8.8, stance: 'evacuate' },
        ],
      },
      // Pulled ~16% wider & elevated so Red's full sprinting body stays clearly visible above the bottom dock!
      cameraBeats: [
        {
          id: 's03_taunt_intercept_wide',
          startAt: 0.0,
          endAt: 1.8,
          framing: 'wide_tactical',
          camOffsetFromAnchor: [-7.5, 16.2, 37.0],
          camEndOffsetFromAnchor: [1.8, 16.8, 34.5],
          lookOffsetFromAnchor: [0.8, 2.2, 3.0],
          lookEndOffsetFromAnchor: [3.8, 2.6, 0.5],
          fov: 55,
          rollZ: -0.016,
          focusRange: 28,
        },
        {
          id: 's03_lure_chase_run_wide',
          startAt: 1.8,
          endAt: 6.6,
          framing: 'wide_tactical',
          camOffsetFromAnchor: [4.2, 17.2, 32.5],
          camEndOffsetFromAnchor: [18.5, 18.2, 20.5],
          lookOffsetFromAnchor: [6.0, 2.8, -1.5],
          lookEndOffsetFromAnchor: [16.8, 3.2, -9.5],
          fov: 56,
          rollZ: 0.014,
          focusRange: 29,
        },
      ],
      skillEvents: [
        {
          at: 1.15,
          caster: 'pikachu',
          skillId: 'volt_tackle',
          targetActor: 'rayquaza',
          chargeMult: 1.38,
          foley: 'slash',
          rimHex: 0xffe066,
          rimStrength: 0.28,
          spawnDust: { offset: [2.5, 0, -1.2], count: 8, tintHex: 0xfff3bf },
          followUpImpact: {
            delaySec: 0.45,
            hitRayquaza: { intensity: 0.9, calmDown: false },
            impactFx: { flash: 0.34, flashHex: '#fff3bf', speedlines: 0.78, bassBoom: true },
          },
        },
        {
          at: 3.2,
          caster: 'rayquaza',
          skillId: 'dragon_pulse',
          targetOffset: [16.5, 0.8, -12.2],
          chargeMult: 1.25,
          foley: 'boss_roar',
          rimHex: 0xff6b6b,
          rimStrength: 0.25,
        },
      ],
    },

    // =========================================================================
    // SHOT 4: Heroic Over-the-Shoulder Twin Pokéball Throw (0-1.40s) + Crisp
    //         Fire-vs-Tornado Ambush Clash (>= 9m ally-boss spacing!) — [26, -18] -> [44, -30]
    // =========================================================================
    {
      id: 'shot04_ambush_counterattack_clash',
      shortLabel: '🌪️ 4·掷球伏击·烈焰龙卷',
      titleZh: '第4幕 · 掷球伏击：主角双球齐发召唤喷火龙与妙蛙花，烈焰龙卷正面反击！',
      scene: 'combat-lab',
      biome: SCREENPLAY_SEAMLESS_WORLD_BIOME,
      seed: { ...seamlessSeed },
      pursuitOffset: [26, -18],
      heroParticipates: true,
      baseDurationSec: 5.6,
      minBeats: 12,
      lighting: 'storm_night',
      opticsPreset: 'storm_kaiju',
      dofBoost: 0.86,
      bloomBoost: 1.28,
      weather: 'windy',
      tempC: 15,
      bgmMood: 'boss_climax',
      transitionIn: { kind: 'whip_pan', accentHex: '#ff922b' },
      subtitle: '去吧，喷火龙、妙蛙花！',
      subtitleEndAt: 1.4,
      summonThrows: [
        { at: 0.25, landAt: 1.15, thrower: 'red', targetActor: 'charizard' },
        { at: 0.25, landAt: 1.15, thrower: 'red', targetActor: 'venusaur' },
      ],
      actorPresence: {
        charizard: { enterAt: 1.15 },
        venusaur: { enterAt: 1.15 },
      },
      actors: {
        // Exact 0.0m world handoff from Shot 3: Red plants on flat midground-left meadow [-6.0, 0, -1.2]
        // during the heroic OTS twin Pokéball throw (0.0-0.95s), then shifts to flank vantage [-10.8, 0, +4.8]!
        red: [
          { t: 0.0, dx: -6.0, dy: 0, dz: -1.2, stance: 'command', faceTarget: 'rayquaza' },
          { t: 0.95, dx: -6.0, dy: 0, dz: -1.2, stance: 'command', faceTarget: 'rayquaza' },
          { t: 1.9, dx: -10.8, dy: 0, dz: 4.8, stance: 'evade', faceTarget: 'rayquaza' },
          { t: 3.6, dx: -4.8, dy: 0, dz: 2.6, stance: 'sprint', faceTarget: 'rayquaza' },
          { t: 5.6, dx: 2.2, dy: 0, dz: -2.2, stance: 'command', faceTarget: 'rayquaza' },
        ],
        // Charizard spawns cleanly on upper-left flank [-4, 4.5, -3] at landAt=1.15 (>= 13m left of Rayquaza!)
        charizard: [
          { t: 1.15, dx: -4.0, dy: 4.5, dz: -3.0, stance: 'fly_strafe', faceTarget: 'rayquaza', tiltZ: -0.1 },
          { t: 1.85, dx: -2.5, dy: 4.6, dz: -4.5, stance: 'windup', faceTarget: { dx: 7.5, dz: -5.8 }, tiltZ: -0.14 },
          { t: 3.6, dx: 1.5, dy: 5.2, dz: -7.2, stance: 'evade', faceTarget: 'rayquaza', tiltZ: 0.14 },
          { t: 5.6, dx: 7.5, dy: 5.0, dz: -10.5, stance: 'fly_strafe', faceTarget: 'rayquaza', tiltZ: -0.08 },
        ],
        // Venusaur spawns cleanly on lower-center grass [+1, 0, +4] at landAt=1.15 (>= 13m from Rayquaza!)
        venusaur: [
          { t: 1.15, dx: 1.0, dy: 0, dz: 4.0, stance: 'sprint', faceTarget: 'rayquaza' },
          { t: 2.2, dx: 2.2, dy: 0, dz: 2.2, stance: 'windup', faceTarget: 'rayquaza', stretchY: 1.05 },
          { t: 3.8, dx: 4.5, dy: 0, dz: -0.5, stance: 'brace', faceTarget: 'rayquaza' },
          { t: 5.6, dx: 8.5, dy: 0, dz: -3.8, stance: 'sprint', faceTarget: 'rayquaza' },
        ],
        // Pikachu exact 0.0m handoff from Shot 3: mid-center flank (>= 9m left of Rayquaza!)
        pikachu: [
          { t: 0.0, dx: 0.8, dy: 0, dz: -3.0, stance: 'sprint', faceTarget: 'rayquaza' },
          {
            t: 1.35,
            dx: 2.2,
            dy: 0.2,
            dz: -2.2,
            stance: 'strike_dash',
            faceTarget: { dx: 7.5, dz: -5.8 },
            tiltZ: -0.18,
            afterimageHex: 0xffe066,
          },
          { t: 2.05, dx: 3.0, dy: 0.4, dz: -3.6, stance: 'evade', faceTarget: 'rayquaza', tiltZ: 0.1 },
          { t: 3.8, dx: 6.2, dy: 0, dz: -5.8, stance: 'sprint', faceTarget: 'rayquaza' },
          { t: 5.6, dx: 10.8, dy: 0, dz: -8.8, stance: 'sprint', faceTarget: 'rayquaza' },
        ],
        // Rayquaza exact 0.0m handoff from Shot 3: right flank [+9.5 -> +20.5], ZERO overlap with allies!
        rayquaza: [
          { t: 0.0, dx: 9.5, dy: 5.2, dz: -5.8, stance: 'fly_strafe', faceTarget: 'pikachu' },
          { t: 1.45, dx: 11.8, dy: 5.4, dz: -6.8, stance: 'fly_strafe', faceTarget: 'charizard' },
          { t: 2.65, dx: 14.2, dy: 5.8, dz: -8.5, stance: 'stagger', faceTarget: 'pikachu', tiltZ: 0.16 },
          {
            t: 3.55,
            dx: 14.8,
            dy: 4.4,
            dz: -8.8,
            stance: 'swoop_dive',
            faceTarget: 'venusaur',
            tiltZ: -0.2,
            afterimageHex: 0x69ff88,
          },
          { t: 4.45, dx: 17.2, dy: 5.2, dz: -10.8, stance: 'fly_strafe', faceTarget: 'charizard' },
          { t: 5.6, dx: 20.5, dy: 5.6, dz: -13.2, stance: 'fly_strafe', faceTarget: 'charizard' },
        ],
      },
      // Beat 4A: Heroic over-the-shoulder action medium-wide from behind-left of Red hurling BOTH 3D Pokéballs
      // downrange toward looming Rayquaza; crisp cut at 1.40s to Beat 4B wide fire-vs-tornado clash!
      cameraBeats: [
        {
          id: 's04_twin_pokeball_throw_wide',
          startAt: 0.0,
          endAt: 1.4,
          framing: 'wide_tactical',
          camOffsetFromAnchor: [-11.8, 5.4, 8.6],
          camEndOffsetFromAnchor: [-11.5, 6.2, 9.6],
          lookOffsetFromAnchor: [4.0, 2.0, -3.5],
          lookEndOffsetFromAnchor: [4.8, 2.5, -4.2],
          fov: 56,
          rollZ: -0.014,
          focusRange: 22,
        },
        {
          id: 's04_fire_tornado_clash_wide',
          startAt: 1.4,
          endAt: 6.4,
          framing: 'wide_tactical',
          camOffsetFromAnchor: [-3.5, 15.8, 22.0],
          camEndOffsetFromAnchor: [9.5, 16.5, 14.0],
          lookOffsetFromAnchor: [5.4, 3.4, -5.0],
          lookEndOffsetFromAnchor: [13.8, 3.8, -9.8],
          fov: 56,
          rollZ: 0.014,
          focusRange: 28,
        },
      ],
      skillEvents: [
        // Pure iconic Fire-vs-Tornado clash — ZERO helping_hand / stone_edge / dragon_ascent clutter!
        {
          at: 2.05,
          caster: 'charizard',
          skillId: 'flamethrower',
          targetActor: 'rayquaza',
          chargeMult: 1.52,
          foley: 'whoosh',
          rimHex: 0xff922b,
          rimStrength: 0.28,
        },
        {
          at: 2.35,
          caster: 'rayquaza',
          skillId: 'twister',
          targetOffset: [7.5, 1.4, -5.2],
          chargeMult: 1.46,
          foley: 'boss_roar',
          rimHex: 0x69ff88,
          rimStrength: 0.26,
          impactFx: { flash: 0.32, flashHex: '#ffd8a8', bassBoom: true },
        },
      ],
    },

    // =========================================================================
    // SHOT 5: Valley Pursuit & Charizard FLARE BLITZ Cut-In (1.55-3.25s) — [44, -30] -> [60, -42]
    // =========================================================================
    {
      id: 'shot05_flare_blitz_pursuit_clash',
      shortLabel: '🔥 5·烈焰追截·闪焰冲锋',
      titleZh: '第5幕 · 疾驰追截：喷火龙奥义闪焰冲锋硬撼裂空座！',
      scene: 'combat-lab',
      biome: SCREENPLAY_SEAMLESS_WORLD_BIOME,
      seed: { ...seamlessSeed },
      pursuitOffset: [44, -30],
      heroParticipates: true,
      baseDurationSec: 5.2,
      minBeats: 10,
      lighting: 'storm_night',
      opticsPreset: 'storm_kaiju',
      dofBoost: 0.88,
      bloomBoost: 1.28,
      weather: 'windy',
      tempC: 15,
      bgmMood: 'boss_climax',
      transitionIn: { kind: 'hard_cut' },
      subtitle: null,
      actors: {
        // Exact 0.0m world handoff from Shot 4:
        red: [
          { t: 0.0, dx: -15.8, dy: 0, dz: 9.8, stance: 'sprint', faceTarget: 'rayquaza' },
          { t: 1.8, dx: -8.2, dy: 0, dz: 6.0, stance: 'command', faceTarget: 'rayquaza' },
          { t: 5.2, dx: -0.5, dy: 0, dz: 1.5, stance: 'command', faceTarget: 'rayquaza' },
        ],
        venusaur: [
          { t: 0.0, dx: -9.5, dy: 0, dz: 8.2, stance: 'sprint', faceTarget: 'rayquaza' },
          { t: 1.8, dx: -2.0, dy: 0, dz: 3.2, stance: 'brace', faceTarget: 'rayquaza' },
          { t: 5.2, dx: 5.5, dy: 0, dz: -2.5, stance: 'sprint', faceTarget: 'rayquaza' },
        ],
        pikachu: [
          { t: 0.0, dx: -7.2, dy: 0, dz: 3.2, stance: 'sprint', faceTarget: 'rayquaza' },
          { t: 2.5, dx: 1.2, dy: 0, dz: -1.8, stance: 'sprint', faceTarget: 'rayquaza' },
          { t: 5.2, dx: 7.8, dy: 0, dz: -6.2, stance: 'sprint', faceTarget: 'rayquaza' },
        ],
        // Clean upper-left flank (>= 10m left of Rayquaza in wide beats!) -> crisp 1.7s Flare Blitz cut-in!
        charizard: [
          { t: 0.0, dx: -10.5, dy: 5.0, dz: 1.5, stance: 'fly_strafe', faceTarget: 'rayquaza', tiltZ: -0.1 },
          { t: 1.55, dx: -2.5, dy: 5.2, dz: -3.5, stance: 'windup', faceTarget: 'rayquaza', tiltZ: -0.14, stretchY: 0.9 },
          {
            t: 2.1,
            dx: -1.8,
            dy: 5.3,
            dz: -4.0,
            stance: 'strike_dash',
            faceTarget: 'rayquaza',
            tiltZ: -0.26,
            stretchY: 1.18,
            afterimageHex: 0xff922b,
          },
          { t: 3.35, dx: 6.5, dy: 5.6, dz: -9.2, stance: 'evade', faceTarget: 'rayquaza', tiltZ: 0.14, stretchY: 1.04 },
          { t: 4.35, dx: 4.5, dy: 6.2, dz: -7.8, stance: 'fly_strafe', faceTarget: 'rayquaza', tiltZ: 0.08 },
          { t: 5.2, dx: 7.0, dy: 5.4, dz: -9.8, stance: 'fly_strafe', faceTarget: 'rayquaza' },
        ],
        // Right side (+2.5 -> +18.5), always cleanly separated from allies!
        rayquaza: [
          { t: 0.0, dx: 2.5, dy: 5.6, dz: -1.2, stance: 'fly_strafe', faceTarget: 'charizard' },
          { t: 1.55, dx: 10.0, dy: 5.4, dz: -7.5, stance: 'fly_strafe', faceTarget: 'charizard' },
          { t: 3.45, dx: 15.2, dy: 5.4, dz: -12.5, stance: 'brace', faceTarget: 'charizard' },
          { t: 4.25, dx: 19.5, dy: 6.4, dz: -15.5, stance: 'stagger', faceTarget: 'charizard', tiltZ: 0.28 },
          { t: 5.2, dx: 18.5, dy: 5.6, dz: -14.8, stance: 'evade', faceTarget: 'charizard', tiltZ: 0.12 },
        ],
      },
      cameraBeats: [
        {
          id: 's05_valley_pursuit_wide',
          startAt: 0.0,
          endAt: 1.55,
          framing: 'wide_tactical',
          camOffsetFromAnchor: [-9.5, 15.2, 26.5],
          camEndOffsetFromAnchor: [-0.5, 15.4, 22.5],
          lookOffsetFromAnchor: [-2.0, 4.0, -0.5],
          lookEndOffsetFromAnchor: [4.0, 4.4, -5.2],
          fov: 55,
          rollZ: -0.012,
          focusRange: 25,
        },
        {
          // Crisp HD-2D cut-in distance (14.0m, fovPeak 34°) — razor-sharp Charizard + fiery rush!
          id: 's05_flare_blitz_closeup',
          startAt: 1.55,
          endAt: 3.25,
          framing: 'closeup_ultimate',
          focusActor: 'charizard',
          closeUpOffset: [9.2, 2.4, 11.8],
          closeUpEndOffset: [8.4, 2.2, 11.2],
          closeUpLookOffset: [1.5, 2.2, -1.2],
          minDistMeters: 14.0,
          fov: 42,
          endFov: 35,
          rollZ: 0.048,
          dofBoost: 1.12,
          focusRange: 14.0,
          cameraPunch: { fovPeak: 34, rollDeg: 6.2, letterboxBoost: 0.24 },
          cutInBanner: {
            eyebrow: '🔥 火系奥义特写 // 喷火龙',
            skillZh: '闪焰冲锋',
            skillEn: 'FLARE BLITZ',
            accentHex: '#ff6b2b',
            theme: 'fire',
          },
        },
        {
          id: 's05_flare_collision_wide',
          startAt: 3.25,
          endAt: 6.0,
          framing: 'wide_tactical',
          camOffsetFromAnchor: [5.5, 16.0, 22.0],
          camEndOffsetFromAnchor: [14.5, 17.0, 15.0],
          lookOffsetFromAnchor: [10.0, 4.8, -8.5],
          lookEndOffsetFromAnchor: [13.8, 5.2, -11.8],
          fov: 58,
          rollZ: -0.02,
          focusRange: 27,
        },
      ],
      skillEvents: [
        // Single iconic Flare Blitz strike — ZERO rock_slide or swords_dance clutter!
        {
          at: 2.1,
          caster: 'charizard',
          skillId: 'flare_blitz',
          targetActor: 'rayquaza',
          chargeMult: 1.52,
          foley: 'whoosh',
          rimHex: 0xff922b,
          rimStrength: 0.28,
          spawnDust: { offset: [-1.8, 0, -4.0], count: 10, tintHex: 0xffd8a8 },
          followUpImpact: {
            delaySec: 1.2,
            hitRayquaza: { intensity: 1.32, calmDown: false },
            spawnDust: { offset: [15.2, 2.0, -12.5], count: 14, tintHex: 0xffd8a8 },
            impactFx: {
              hitstopSec: 0.056,
              slowMoScale: 0.28,
              slowMoDurSec: 0.45,
              flash: 0.46,
              flashHex: '#ffd8a8',
              speedlines: 0.86,
              bassBoom: true,
            },
          },
        },
      ],
    },

    // =========================================================================
    // SHOT 6: Earthquake Dodge & Venusaur SOLAR BEAM Cut-In (1.60-3.30s) — [60, -42] -> [72, -50]
    // =========================================================================
    {
      id: 'shot06_solar_beam_guard_break',
      shortLabel: '🌿 6·地震反打·日光束',
      titleZh: '第6幕 · 裂地反打：妙蛙花日光束联手加农光炮破防！',
      scene: 'combat-lab',
      biome: SCREENPLAY_SEAMLESS_WORLD_BIOME,
      seed: { ...seamlessSeed },
      pursuitOffset: [60, -42],
      heroParticipates: true,
      baseDurationSec: 5.2,
      minBeats: 10,
      lighting: 'storm_night',
      opticsPreset: 'storm_kaiju',
      dofBoost: 0.88,
      bloomBoost: 1.26,
      weather: 'storm',
      tempC: 14,
      bgmMood: 'boss_climax',
      transitionIn: { kind: 'hard_cut' },
      subtitle: null,
      actors: {
        // Exact 0.0m world handoff from Shot 5:
        red: [
          { t: 0.0, dx: -16.5, dy: 0, dz: 13.5, stance: 'evade', faceTarget: 'rayquaza' },
          { t: 1.6, dx: -9.2, dy: 0, dz: 9.0, stance: 'command', faceTarget: 'rayquaza' },
          { t: 5.2, dx: -3.2, dy: 0, dz: 5.2, stance: 'command', faceTarget: 'rayquaza' },
        ],
        charizard: [
          { t: 0.0, dx: -9.0, dy: 5.4, dz: 2.2, stance: 'evade', faceTarget: 'rayquaza', tiltZ: 0.14 },
          { t: 2.2, dx: -1.5, dy: 6.4, dz: -4.5, stance: 'fly_strafe', faceTarget: 'rayquaza' },
          { t: 5.2, dx: 3.5, dy: 6.0, dz: -7.8, stance: 'fly_strafe', faceTarget: 'rayquaza' },
        ],
        pikachu: [
          { t: 0.0, dx: -8.2, dy: 0, dz: 5.8, stance: 'evade', faceTarget: 'rayquaza' },
          { t: 2.5, dx: 0.5, dy: 0.2, dz: 0.2, stance: 'windup', faceTarget: 'rayquaza', stretchY: 1.08 },
          { t: 3.8, dx: 2.6, dy: 0, dz: -1.4, stance: 'sprint', faceTarget: 'rayquaza' },
          { t: 5.2, dx: 4.2, dy: 0, dz: -2.5, stance: 'sprint', faceTarget: 'rayquaza' },
        ],
        // Clean lower-left flank firing Solar Beam diagonally up-right into Rayquaza (>= 14m separation!)
        venusaur: [
          { t: 0.0, dx: -10.5, dy: 0, dz: 9.5, stance: 'sprint', faceTarget: 'rayquaza' },
          { t: 1.6, dx: -3.2, dy: 0, dz: 4.2, stance: 'windup', faceTarget: 'rayquaza', stretchY: 1.08 },
          { t: 2.9, dx: -2.6, dy: 0, dz: 3.8, stance: 'brace', faceTarget: 'rayquaza', stretchY: 1.04 },
          { t: 4.0, dx: -0.2, dy: 0, dz: 2.0, stance: 'sprint', faceTarget: 'rayquaza' },
          { t: 5.2, dx: 3.2, dy: 0, dz: -0.8, stance: 'sprint', faceTarget: 'rayquaza' },
        ],
        rayquaza: [
          { t: 0.0, dx: 2.5, dy: 5.6, dz: -2.8, stance: 'swoop_dive', faceTarget: 'venusaur' },
          { t: 0.85, dx: 6.0, dy: 2.2, dz: -5.2, stance: 'brace', faceTarget: 'venusaur', stretchY: 0.92 },
          { t: 2.2, dx: 11.2, dy: 4.6, dz: -8.2, stance: 'fly_strafe', faceTarget: 'venusaur' },
          { t: 3.4, dx: 14.5, dy: 4.8, dz: -10.5, stance: 'stagger', faceTarget: 'venusaur', tiltZ: 0.26 },
          { t: 5.2, dx: 15.5, dy: 4.4, dz: -11.2, stance: 'stagger', faceTarget: 'pikachu', tiltZ: 0.14 },
        ],
      },
      cameraBeats: [
        {
          id: 's06_quake_pursuit_wide',
          startAt: 0.0,
          endAt: 1.6,
          framing: 'wide_tactical',
          camOffsetFromAnchor: [-9.5, 15.6, 28.0],
          camEndOffsetFromAnchor: [-2.0, 15.4, 24.5],
          lookOffsetFromAnchor: [-1.5, 3.0, 1.0],
          lookEndOffsetFromAnchor: [4.5, 3.4, -3.2],
          fov: 55,
          rollZ: -0.016,
          focusRange: 26,
        },
        {
          // Crisp HD-2D distance (14.5m, fovPeak 35°) framing razor-sharp Venusaur + radiant Solar Beam!
          id: 's06_solar_beam_closeup',
          startAt: 1.6,
          endAt: 3.3,
          framing: 'closeup_ultimate',
          focusActor: 'venusaur',
          minDistMeters: 14.5,
          closeUpOffset: [9.4, 3.0, 11.6],
          closeUpEndOffset: [8.8, 2.8, 11.4],
          closeUpLookOffset: [2.2, 1.6, -1.6],
          fov: 42,
          endFov: 36,
          rollZ: -0.044,
          dofBoost: 1.1,
          focusRange: 14.5,
          cameraPunch: { fovPeak: 35, rollDeg: -5.5, letterboxBoost: 0.22 },
          cutInBanner: {
            eyebrow: '🌿 草系奥义特写 // 妙蛙花',
            skillZh: '日光束',
            skillEn: 'SOLAR BEAM',
            accentHex: '#69db7c',
            theme: 'solar',
          },
        },
        {
          id: 's06_guard_break_wide',
          startAt: 3.3,
          endAt: 6.0,
          framing: 'wide_tactical',
          camOffsetFromAnchor: [1.5, 16.0, 24.5],
          camEndOffsetFromAnchor: [9.5, 16.6, 18.5],
          lookOffsetFromAnchor: [6.5, 3.6, -4.5],
          lookEndOffsetFromAnchor: [10.2, 4.0, -7.2],
          fov: 56,
          rollZ: 0,
          focusRange: 26,
        },
      ],
      skillEvents: [
        // Clean Earthquake -> Solar Beam -> Flash Cannon chain (ZERO synthesis yellow-blob clutter!)
        {
          at: 0.85,
          caster: 'rayquaza',
          skillId: 'earthquake',
          targetOffset: [6.0, 0, -5.2],
          chargeMult: 1.42,
          foley: 'boss_roar',
          spawnDust: { offset: [6.0, 0, -5.2], count: 14, tintHex: 0xd0ebff },
          impactFx: { flash: 0.28, flashHex: '#e7f5ff', bassBoom: true },
        },
        {
          at: 2.2,
          caster: 'venusaur',
          skillId: 'solar_beam',
          targetActor: 'rayquaza',
          chargeMult: 1.62,
          foley: 'riser',
          rimHex: 0x69db7c,
          rimStrength: 0.28,
          followUpImpact: {
            delaySec: 0.65,
            hitRayquaza: { intensity: 1.22, calmDown: false },
            spawnDust: { offset: [14.5, 1.5, -10.5], count: 14, tintHex: 0xc5f6fa },
            impactFx: {
              hitstopSec: 0.052,
              flash: 0.48,
              flashHex: '#e7f5ff',
              speedlines: 0.84,
              bassBoom: true,
            },
          },
        },
        {
          at: 2.85,
          caster: 'pikachu',
          skillId: 'flash_cannon',
          targetActor: 'rayquaza',
          chargeMult: 1.55,
          foley: 'slash',
          rimHex: 0xffe066,
          rimStrength: 0.24,
        },
      ],
    },

    // =========================================================================
    // SHOT 7: Pikachu Left-Flank S-Cut & THUNDERBOLT Finisher (1.55-3.25s) — [72, -50] -> [78, -54]
    //         Pikachu stays >= 10m left of Rayquaza impact bloom -> Rayquaza knocked down for Capture!
    // =========================================================================
    {
      id: 'shot07_thunderbolt_finisher',
      shortLabel: '⚡ 7·终极特写·十万伏特',
      titleZh: '第7幕 · 终极绝杀：皮卡丘十万伏特击落暴走裂空座！',
      scene: 'combat-lab',
      biome: SCREENPLAY_SEAMLESS_WORLD_BIOME,
      seed: { ...seamlessSeed },
      pursuitOffset: [72, -50],
      heroParticipates: true,
      baseDurationSec: 4.8,
      minBeats: 10,
      lighting: 'storm_night',
      opticsPreset: 'storm_kaiju',
      dofBoost: 0.88,
      bloomBoost: 1.28,
      weather: 'storm',
      tempC: 14,
      bgmMood: 'boss_climax',
      transitionIn: { kind: 'hard_cut' },
      subtitle: null,
      actors: {
        // Exact 0.0m world handoff from Shot 6:
        red: [
          { t: 0.0, dx: -15.2, dy: 0, dz: 13.2, stance: 'sprint', faceTarget: 'rayquaza' },
          { t: 1.6, dx: -7.8, dy: 0, dz: 8.8, stance: 'command', faceTarget: 'rayquaza' },
          { t: 4.8, dx: -3.2, dy: 0, dz: 6.2, stance: 'command', faceTarget: 'rayquaza' },
        ],
        charizard: [
          { t: 0.0, dx: -8.5, dy: 6.0, dz: 0.2, stance: 'fly_strafe', faceTarget: 'rayquaza' },
          { t: 2.4, dx: -1.5, dy: 6.2, dz: -4.2, stance: 'fly_strafe', faceTarget: 'rayquaza' },
          { t: 4.8, dx: 0.8, dy: 3.4, dz: -2.2, stance: 'fly_strafe', faceTarget: 'rayquaza' },
        ],
        venusaur: [
          { t: 0.0, dx: -8.8, dy: 0, dz: 7.2, stance: 'sprint', faceTarget: 'rayquaza' },
          { t: 2.4, dx: -3.2, dy: 0, dz: 0.5, stance: 'brace', faceTarget: 'rayquaza' },
          { t: 4.8, dx: 0.0, dy: 0, dz: -6.5, stance: 'brace', faceTarget: 'rayquaza' },
        ],
        // Pikachu stays cleanly offset >= 10m left of Rayquaza's impact bloom during Thunderbolt!
        pikachu: [
          { t: 0.0, dx: -7.8, dy: 0.2, dz: 5.5, stance: 'sprint', faceTarget: 'rayquaza' },
          {
            t: 0.75,
            dx: -2.9,
            dy: 1.4,
            dz: 2.1,
            stance: 'strike_dash',
            faceTarget: 'rayquaza',
            tiltZ: -0.24,
            stretchY: 1.14,
            afterimageHex: 0xffe066,
          },
          { t: 1.55, dx: 0.6, dy: 2.6, dz: -0.5, stance: 'windup', faceTarget: 'rayquaza', tiltZ: -0.16, stretchY: 1.12 },
          { t: 2.85, dx: 1.2, dy: 3.0, dz: -1.0, stance: 'evade', faceTarget: 'rayquaza', tiltZ: 0.12, stretchY: 1.06 },
          { t: 3.85, dx: 2.0, dy: 0.0, dz: -1.6, stance: 'brace', faceTarget: 'rayquaza', tiltZ: 0.04 },
          { t: 4.8, dx: 2.4, dy: 0.0, dz: -2.0, stance: 'brace', faceTarget: 'rayquaza' },
        ],
        // Right flank, knocked down subdued onto the meadow grass for Shot 8 Pokéball capture!
        rayquaza: [
          { t: 0.0, dx: 3.5, dy: 4.4, dz: -3.2, stance: 'stagger', faceTarget: 'pikachu', tiltZ: 0.14 },
          { t: 2.85, dx: 10.2, dy: 4.6, dz: -7.2, stance: 'stagger', faceTarget: 'pikachu', tiltZ: 0.24 },
          { t: 3.85, dx: 10.4, dy: 2.0, dz: -6.6, stance: 'stagger', faceTarget: 'pikachu', tiltZ: 0.18 },
          { t: 4.8, dx: 9.8, dy: 0.6, dz: -5.8, stance: 'stagger', faceTarget: 'red', tiltZ: 0.08 },
        ],
      },
      cameraBeats: [
        {
          id: 's07_volttackle_wide',
          startAt: 0.0,
          endAt: 1.55,
          framing: 'wide_tactical',
          camOffsetFromAnchor: [-9.0, 14.8, 27.0],
          camEndOffsetFromAnchor: [-1.5, 14.6, 23.5],
          lookOffsetFromAnchor: [-1.5, 3.2, 0.8],
          lookEndOffsetFromAnchor: [4.2, 3.6, -3.2],
          fov: 55,
          rollZ: -0.018,
          focusRange: 25,
        },
        {
          // Crisp HD-2D distance (10.5m, fovPeak 34°) — razor-sharp Pikachu + crackling Thunderbolt!
          id: 's07_thunderbolt_closeup',
          startAt: 1.55,
          endAt: 3.25,
          framing: 'closeup_ultimate',
          focusActor: 'pikachu',
          minDistMeters: 10.5,
          closeUpOffset: [7.2, 1.8, 8.2],
          closeUpEndOffset: [6.8, 1.6, 8.0],
          closeUpLookOffset: [1.4, 1.2, -1.0],
          fov: 42,
          endFov: 35,
          rollZ: -0.052,
          dofBoost: 1.12,
          focusRange: 11.0,
          cameraPunch: { fovPeak: 34, rollDeg: -6.5, letterboxBoost: 0.26 },
          cutInBanner: {
            eyebrow: '⚡ 电系终极奥义 // 皮卡丘',
            skillZh: '十万伏特',
            skillEn: 'THUNDERBOLT',
            accentHex: '#ffe066',
            theme: 'electric',
          },
        },
        {
          id: 's07_thunderbolt_finisher_wide',
          startAt: 3.25,
          endAt: 5.6,
          framing: 'wide_tactical',
          camOffsetFromAnchor: [2.5, 15.6, 24.5],
          camEndOffsetFromAnchor: [7.5, 14.2, 21.0],
          lookOffsetFromAnchor: [6.2, 3.8, -4.4],
          lookEndOffsetFromAnchor: [7.8, 2.0, -5.2],
          fov: 56,
          rollZ: 0,
          focusRange: 26,
        },
      ],
      skillEvents: [
        // Pure Volt Tackle -> Thunderbolt finisher (ZERO thunder_wave clutter!)
        {
          at: 0.75,
          caster: 'pikachu',
          skillId: 'volt_tackle',
          targetActor: 'rayquaza',
          chargeMult: 1.42,
          foley: 'slash',
          rimHex: 0xffe066,
          rimStrength: 0.26,
          spawnDust: { offset: [-3.5, 0, 2.5], count: 10, tintHex: 0xfff3bf },
        },
        {
          at: 2.15,
          caster: 'pikachu',
          skillId: 'thunderbolt',
          targetActor: 'rayquaza',
          chargeMult: 1.85,
          foley: 'thunder',
          rimHex: 0xffe066,
          rimStrength: 0.3,
          followUpImpact: {
            delaySec: 0.55,
            hitRayquaza: { intensity: 1.6, calmDown: true },
            spawnDust: { offset: [10.2, 1.8, -7.2], count: 18, tintHex: 0xfff3bf },
            impactFx: {
              hitstopSec: 0.068,
              slowMoScale: 0.24,
              slowMoDurSec: 0.65,
              flash: 0.58,
              flashHex: '#e7f5ff',
              speedlines: 0.92,
              bassBoom: true,
            },
          },
        },
      ],
    },

    // =========================================================================
    // SHOT 8: Storm Clouds Parting Into Golden Dawn Sunbreak (moodShift at 0.35s) ->
    //         Pure Pokéball Capture & Real POKé POCKET Handheld Console Reveal — [78, -54] (~9.0s)
    // =========================================================================
    {
      id: 'shot08_capture_and_console_reveal',
      shortLabel: '🔴 8·收服裂空座·掌机定版',
      titleZh: '第8幕 · 传说收服与掌机展现：风暴散尽晨光破晓，掷球收服裂空座，掌机旋转放大！',
      scene: 'combat-lab',
      biome: SCREENPLAY_SEAMLESS_WORLD_BIOME,
      seed: { ...seamlessSeed },
      pursuitOffset: [78, -54],
      heroParticipates: true,
      fastForwardRecoverySec: 28,
      baseDurationSec: 9.0,
      minBeats: 18,
      lighting: 'storm_night',
      opticsPreset: 'storm_kaiju',
      moodShift: {
        at: 0.35,
        lighting: 'dawn_glory',
        opticsPreset: 'dawn_glory',
        weather: 'clear',
        tempC: 23,
        bgmMood: 'dawn_anthem',
      },
      dofBoost: 1.0,
      godRayBoost: 1.38,
      weather: 'windy',
      tempC: 16,
      bgmMood: 'dawn_anthem',
      transitionIn: { kind: 'dawn_bloom', accentHex: '#fff3bf' },
      subtitle: '收服它！',
      subtitleEndAt: 1.85,
      captureTimeline: {
        throwAt: 1.0,
        impactAt: 1.85,
        absorbEndAt: 2.55,
        wobbleStarts: [2.85, 3.45, 4.05],
        gotchaAt: 4.65,
        consoleRevealStartAt: 5.35,
        consoleRevealEndAt: 8.6,
      },
      titleCard: {
        startAt: 5.5,
        eyebrow: 'SEAMLESS 3D OPEN-WORLD ACTION POKéMON',
        mainTitle: 'POKé POCKET',
        subTitle: '掌 上 像 素 宝 可 梦',
        tagline: '无缝旷野追击激战 · 传说收服 · 尽在掌中',
      },
      actorPresence: {
        rayquaza: { exitAt: 2.55 },
      },
      actors: {
        // Exact 0.0m world handoff from Shot 7!
        // Rayquaza settles at [2.6, -1.2] (exact Pokéball rest spot), strictly EAST of the entire squad!
        rayquaza: [
          { t: 0.0, dx: 3.8, dy: 0.6, dz: -1.8, stance: 'stagger', faceTarget: 'red', tiltZ: 0.08 },
          { t: 1.2, dx: 3.1, dy: 0.3, dz: -1.4, stance: 'idle', faceTarget: 'red' },
          { t: 2.55, dx: 2.6, dy: 0.2, dz: -1.2, stance: 'idle', faceTarget: 'red' },
        ],
        // ALL 4 squad members stand cleanly WEST/BEHIND Pokéball [2.6, -1.2] with >= 2.6m pairwise separation
        // during throw/beam/wobbles (zero clumping!), then converge smoothly during consoleReveal!
        red: [
          { t: 0.0, dx: -9.2, dy: 0, dz: 10.2, stance: 'sprint', faceTarget: 'rayquaza' },
          { t: 0.95, dx: -3.0, dy: 0, dz: -0.4, stance: 'command', faceTarget: 'rayquaza' },
          { t: 2.6, dx: -3.0, dy: 0, dz: -0.4, stance: 'brace', faceTarget: { dx: 2.6, dz: -1.2 } },
          { t: 4.65, dx: -2.6, dy: 0, dz: -0.4, stance: 'celebrate', faceTarget: { dx: 0.4, dz: 0.9 } },
          { t: 5.35, dx: -1.6, dy: 0, dz: -0.2, stance: 'celebrate', faceTarget: { dx: 0.4, dz: 0.9 } },
          { t: 9.0, dx: -1.5, dy: 0, dz: -0.1, stance: 'celebrate', faceTarget: { dx: 0.4, dz: 0.9 } },
        ],
        pikachu: [
          { t: 0.0, dx: -3.6, dy: 0, dz: 2.0, stance: 'brace', faceTarget: 'rayquaza' },
          { t: 1.6, dx: -1.8, dy: 0, dz: 2.6, stance: 'idle', faceTarget: { dx: 2.6, dz: -1.2 } },
          { t: 2.6, dx: -1.8, dy: 0, dz: 2.6, stance: 'idle', faceTarget: { dx: 2.6, dz: -1.2 } },
          { t: 4.65, dx: -1.6, dy: 0.45, dz: 2.4, stance: 'celebrate', faceTarget: { dx: 0.3, dz: 0.9 }, stretchY: 1.12 },
          { t: 5.35, dx: -0.8, dy: 0.0, dz: 1.4, stance: 'celebrate', faceTarget: { dx: 0.3, dz: 0.9 } },
          { t: 9.0, dx: -0.7, dy: 0.0, dz: 1.3, stance: 'celebrate', faceTarget: { dx: 0.3, dz: 0.9 } },
        ],
        charizard: [
          { t: 0.0, dx: -5.2, dy: 3.4, dz: 1.8, stance: 'fly_strafe', faceTarget: 'rayquaza' },
          { t: 1.6, dx: -5.5, dy: 3.6, dz: 1.8, stance: 'fly_strafe', faceTarget: { dx: 2.6, dz: -1.2 } },
          { t: 2.6, dx: -5.2, dy: 1.8, dz: 1.8, stance: 'idle', faceTarget: { dx: 2.6, dz: -1.2 } },
          { t: 4.65, dx: -4.8, dy: 1.4, dz: 1.6, stance: 'celebrate', faceTarget: { dx: 0.4, dz: 0.9 } },
          { t: 5.35, dx: -3.2, dy: 0.8, dz: 1.0, stance: 'celebrate', faceTarget: { dx: 0.4, dz: 0.9 } },
          { t: 9.0, dx: -3.1, dy: 0.7, dz: 0.9, stance: 'celebrate', faceTarget: { dx: 0.4, dz: 0.9 } },
        ],
        venusaur: [
          { t: 0.0, dx: -6.0, dy: 0, dz: -2.5, stance: 'idle', faceTarget: 'rayquaza' },
          { t: 1.6, dx: -6.2, dy: 0, dz: -3.2, stance: 'idle', faceTarget: { dx: 2.6, dz: -1.2 } },
          { t: 2.6, dx: -6.2, dy: 0, dz: -3.2, stance: 'idle', faceTarget: { dx: 2.6, dz: -1.2 } },
          { t: 4.65, dx: -5.8, dy: 0, dz: -2.8, stance: 'celebrate', faceTarget: { dx: 0.4, dz: 0.9 } },
          { t: 5.35, dx: -3.6, dy: 0, dz: -1.6, stance: 'celebrate', faceTarget: { dx: 0.4, dz: 0.9 } },
          { t: 9.0, dx: -3.5, dy: 0, dz: -1.5, stance: 'celebrate', faceTarget: { dx: 0.4, dz: 0.9 } },
        ],
      },
      cameraBeats: [
        {
          id: 's08_pokeball_throw_wide',
          startAt: 0.0,
          endAt: 2.6,
          framing: 'wide_tactical',
          camOffsetFromAnchor: [-3.5, 5.8, 15.5],
          camEndOffsetFromAnchor: [3.5, 4.8, 11.2],
          lookOffsetFromAnchor: [-0.5, 2.0, -0.2],
          lookEndOffsetFromAnchor: [2.4, 1.2, -1.2],
          fov: 48,
          rollZ: 0,
          focusRange: 20,
        },
        {
          // Unobstructed EAST/SOUTHEAST flank looking straight at the wobbling Pokéball [2.6, -1.2]
          // with the eager squad visible cleanly behind it — ZERO actors between camera and ball!
          id: 's08_pokeball_wobble_tension',
          startAt: 2.6,
          endAt: 4.95,
          framing: 'closeup_rescue',
          camOffsetFromAnchor: [8.8, 3.2, 5.4],
          camEndOffsetFromAnchor: [8.2, 2.9, 4.8],
          lookOffsetFromAnchor: [2.6, 0.7, -1.2],
          lookEndOffsetFromAnchor: [2.6, 0.65, -1.2],
          fov: 38,
          endFov: 36,
          rollZ: 0,
          dofBoost: 1.05,
          focusRange: 10.5,
        },
        {
          id: 's08_console_reveal_crane',
          startAt: 4.95,
          endAt: 9.8,
          framing: 'dawn_crane',
          camOffsetFromAnchor: [1.2, 5.0, 12.2],
          camEndOffsetFromAnchor: [3.5, 6.2, 13.8],
          lookOffsetFromAnchor: [-0.8, 1.7, -0.2],
          lookEndOffsetFromAnchor: [-0.6, 1.9, -0.3],
          fov: 46,
          endFov: 48,
          rollZ: 0,
          dofBoost: 0.75,
          focusRange: 22,
        },
      ],
      // ZERO helping_hand or jungle_healing ring clutter — pure 3D Pokéball capture & Handheld Console reveal!
      skillEvents: [],
    },
  ];
}
