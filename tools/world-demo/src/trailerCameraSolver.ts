import * as THREE from 'three';

export const DEFAULT_MIN_CAM_GROUND_CLEARANCE = 1.6;
export const DEFAULT_RAY_CLEARANCE = 0.95;
export const DEFAULT_RAY_SAMPLES = 24;
export const DEFAULT_RAY_T_MIN = 0.04;
export const DEFAULT_RAY_T_MAX = 0.96;
export const DEFAULT_MAX_CAMERA_LIFT = 14.0;

/**
 * Candidate azimuth rotations (in degrees) around `lookAt`, ordered from smallest
 * framing deviation outward so lateral detours stay faithful to the director's intent.
 */
export const DEFAULT_AZIMUTH_CANDIDATES_DEG: readonly number[] = [
  0, 18, -18, 34, -34, 52, -52, 75, -75, 110, -110,
];

const SINGLE_AZIMUTH_ZERO: readonly number[] = [0];
const WIDE_DISTANCE_SCALES: readonly number[] = [1.0];
const CLOSEUP_DISTANCE_SCALES: readonly number[] = [1.0, 1.18, 1.35];

export const DEFAULT_AMPHITHEATER_SEARCH_RADIUS = 28;
export const DEFAULT_AMPHITHEATER_STEP = 4;
export const DEFAULT_AMPHITHEATER_ARENA_RADIUS = 10;

const LIFT_EPS = 1e-4;
const DEG_TO_RAD = Math.PI / 180;

// Reusable scratch buffer to avoid heap allocations during per-frame ray-marches.
let scratchTerrainHeights = new Float64Array(64);

function ensureScratchCapacity(n: number): Float64Array {
  if (scratchTerrainHeights.length < n) {
    scratchTerrainHeights = new Float64Array(Math.max(n, scratchTerrainHeights.length * 2));
  }
  return scratchTerrainHeights;
}

export interface Vec3Like {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export type TerrainHeightSampler3D = (wx: number, wz: number) => number;

export interface TerrainRayOcclusionResult {
  /** True if any ray sample between `t = 0.04` and `t = 0.96` violates `rayY >= terrainY + rayClearance`. */
  occluded: boolean;
  /** Largest positive `(terrainY + rayClearance) - rayY` deficit along the ray (0 when unobstructed). */
  worstDeficit: number;
  /** Ray fraction `t` in `[0.04, 0.96]` of the worst occlusion (or tightest clearance when unobstructed). */
  worstT: number;
  /** World X coordinate at `worstT`. */
  worstPointX: number;
  /** World Z coordinate at `worstT`. */
  worstPointZ: number;
  /** Minimum `rayY - terrainY` across all sampled steps along the sightline. */
  minClearanceMargin: number;
  /** Exact single-pass projective camera Y lift needed to clear every crest along the ray. */
  requiredLiftY: number;
}

export interface SolveUnobstructedCameraInput {
  /** Desired camera world position before terrain anti-occlusion adjustment. */
  desiredPos: THREE.Vector3;
  /** World-space focus target the camera looks at. */
  lookAt: THREE.Vector3;
  /** World-scaled terrain height sampler `(wx, wz) => worldY`. */
  getTerrainHeight: TerrainHeightSampler3D;
  /** Minimum vertical clearance kept between camera lens and ground directly beneath it (default `1.6`). */
  minCamGroundClearance?: number;
  /** Vertical clearance required above terrain at every ray sample from camera to `lookAt` (default `0.95`). */
  rayClearance?: number;
  /** Number of evenly spaced ray-march steps across `t in [0.04, 0.96]` (default `24`). */
  samples?: number;
  /** Search rotated azimuths around `lookAt` before resorting to steep vertical lift (default `true`). */
  allowAzimuthSearch?: boolean;
  /** Maximum fallback vertical lift above terrain-cleared camera elevation (default `14.0`). */
  maxLift?: number;
  /**
   * When `true`, strongly prefers lateral azimuth shifts or slight distance pullback
   * over high vertical lifts so low-angle hero close-ups preserve their dramatic feel
   * while still guaranteeing zero terrain occlusion.
   */
  isCloseUp?: boolean;
  /**
   * Optional previous frame's `appliedAzimuthDeg` within the same continuous camera beat
   * to prevent left/right side-flipping when passing a symmetrical mound.
   */
  preferredAzimuthDeg?: number;
  /** Optional pre-allocated vector written with the solved camera position (safe even if aliased to `desiredPos`). */
  outPosition?: THREE.Vector3;
  /** Optional pre-allocated vector written with `lookAt` (safe even if aliased to `lookAt`). */
  outLookAt?: THREE.Vector3;
}

export interface SolveUnobstructedCameraResult {
  position: THREE.Vector3;
  lookAt: THREE.Vector3;
  occludedOriginally: boolean;
  appliedLiftY: number;
  appliedAzimuthDeg: number;
  /** Minimum `rayY - terrainY` across all samples along the solved ray (`>= rayClearance` or maximal achievable). */
  maxRayClearanceMargin: number;
  /** Horizontal distance scale applied relative to `desiredPos -> lookAt` (`1.0` unless close-up pullback won). */
  appliedDistanceScale: number;
  /** False whenever terrain sightline is completely clear; true only if blocked beyond `maxLift` at every candidate. */
  stillOccluded: boolean;
}

export interface FindOpenBattleAmphitheaterInput {
  originX: number;
  originZ: number;
  getTerrainHeight: TerrainHeightSampler3D;
  /** Search radius around `(originX, originZ)` in matching terrain units (default `28`). */
  searchRadius?: number;
  /** Grid step size (default `4`). */
  step?: number;
  /** Inner battle stage radius checked for flatness & openness (default `10`). */
  arenaRadius?: number;
  /** Water table elevation reference (default `0.0`, matching `WATER_LEVEL_3D`). */
  waterLevel?: number;
  /** Preferred dry margin above `waterLevel` (default `0.45`). */
  minDryClearance?: number;
  /** Soft upper elevation limit to avoid sheer mountaintop spires (default `22`). */
  maxElevation?: number;
}

export interface BattleAmphitheaterResult {
  x: number;
  y: number;
  z: number;
  /** RMS height standard deviation across the inner arena ring (lower = flatter). */
  heightStdDev: number;
  /** `maxH - minH` elevation spread across the inner arena ring. */
  innerRelief: number;
  /** Steepest local slope `|dh| / dist` from center across the inner arena ring. */
  maxSlope: number;
  /** Composite amphitheater suitability score (higher = cleaner, flatter, drier stage). */
  score: number;
}

export interface FindContinuousPursuitCorridorInput {
  originX: number;
  originZ: number;
  /** Radial search radius around `(originX, originZ)` in terrain units (default `40`). */
  searchRadius?: number;
  /** Grid step size (default `6`). */
  step?: number;
  /** Ordered `[ox, oz]` offsets relative to the candidate base origin forming the continuous chase route. */
  waypoints: readonly (readonly [number, number])[];
  /** Water table elevation reference (default `0.0`, matching `WATER_LEVEL_3D`). */
  waterLevel?: number;
  /** Terrain height sampler `(wx, wz) => y`. */
  terrainHeight: TerrainHeightSampler3D;
}

export interface ContinuousPursuitCorridorResult {
  x: number;
  z: number;
  score: number;
  /** Lowest terrain sample observed anywhere along the corridor waypoints and connecting trail. */
  minWaypointY: number;
  /** Highest terrain sample observed anywhere along the corridor waypoints and connecting trail. */
  maxWaypointY: number;
  /** Number of waypoint / trail samples that fell below `waterLevel + 0.35m`. */
  wetSampleCount: number;
  /** Steepest local or inter-waypoint slope observed along the corridor. */
  maxCorridorSlope: number;
}

export interface ComputeUltimateCutInPoseInput {
  /** World-space position of the casting Pokémon (base/feet or airborne position). */
  casterPos: THREE.Vector3;
  /** World-space position of the enemy/target defining strike direction & heroic composition axis. */
  targetPos: THREE.Vector3;
  /** Normalized progress within the ultimate cut-in beat (`[0, 1]`). */
  progress01: number;
  /** World-scaled terrain height sampler `(wx, wz) => worldY`. */
  getTerrainHeight: TerrainHeightSampler3D;
  /** World scale multiplier (default `1.0`). */
  modelScale?: number;
  /** Approximate caster height in unscaled meters (default `2.6`). */
  casterHeight?: number;
  /** Flank side relative to caster->target axis (`1` = right flank, `-1` = left flank; default `1`). */
  sideSign?: 1 | -1;
  /** Entry FOV before whip-zoom modulation in degrees (default `46`). */
  baseFov?: number;
  /** Tightest telephoto FOV at charge climax (`0.45–0.60`) in degrees (default `33`, floored to `>= 33` for HD-2D pixel clarity). */
  fovPeak?: number;
  /** Peak Dutch tilt roll in degrees (default `-8.5 * sideSign`). */
  rollDeg?: number;
  /** Optional override for minimum camera ground clearance (default `1.6 * modelScale`). */
  minCamGroundClearance?: number;
  /** Optional override for sightline ray clearance (default `0.95 * modelScale`). */
  rayClearance?: number;
  /** Optional override for max vertical anti-occlusion lift (default `14.0 * modelScale`). */
  maxLift?: number;
  /**
   * Optional minimum horizontal camera distance from caster in unscaled meters (scaled by `modelScale`),
   * keeping rescue/shield cut-ins strictly outside barriers such as Protect domes.
   */
  minDistMeters?: number;
  /**
   * Optional upper cap on returned `dofBoost` so rescue/barrier cut-ins keep translucent VFX
   * and protected allies crisp instead of bokeh-washed.
   */
  maxDofBoost?: number;
  /** Optional previous frame azimuth (deg) within the same cut-in for temporal stability. */
  preferredAzimuthDeg?: number;
  /** Optional pre-allocated output vector for solved camera position. */
  outPosition?: THREE.Vector3;
  /** Optional pre-allocated output vector for solved camera lookAt. */
  outLookAt?: THREE.Vector3;
}

export interface UltimateCutInPoseResult {
  position: THREE.Vector3;
  lookAt: THREE.Vector3;
  /** Whip-zoom camera FOV in degrees (snap-in windup -> tight climax peak -> explosive release widen). */
  fov: number;
  /** Dramatic Dutch-tilt camera roll in radians. */
  rollZ: number;
  /** Tight shallow-DoF focus distance locked strictly onto the casting Pokémon from the solved camera position. */
  focusDist: number;
  /** Recommended tight DoF focus band width in world units. */
  focusRange: number;
  /** Recommended DoF strength multiplier (moderated to `<= 1.15` peak for crisp HD-2D sprites). */
  dofBoost: number;
  /** Cinema letterbox intensification envelope (`[0, 1]`). */
  letterboxBoost: number;
  occludedOriginally: boolean;
  appliedLiftY: number;
  appliedAzimuthDeg: number;
  maxRayClearanceMargin: number;
  stillOccluded: boolean;
}

/**
 * Wraps a `combat-lab` local-space height sampler (`lab.getTerrainHeightAt`) into a world-space
 * sampler scaled by `modelScale`, matching `trailerDirectorStudio` / `main.ts` conventions.
 */
export function createWorldTerrainHeightSampler(
  getLocalTerrainHeight: TerrainHeightSampler3D,
  modelScale: number,
): TerrainHeightSampler3D {
  const safeScale = Number.isFinite(modelScale) && modelScale > 1e-4 ? modelScale : 1;
  if (Math.abs(safeScale - 1) < 1e-6) return getLocalTerrainHeight;
  const invScale = 1 / safeScale;
  return (wx: number, wz: number): number => getLocalTerrainHeight(wx * invScale, wz * invScale) * safeScale;
}

function resolveEndRayClearance(
  lookX: number,
  lookY: number,
  lookZ: number,
  getTerrainHeight: TerrainHeightSampler3D,
  rayClearance: number,
): number {
  const targetMargin = lookY - getTerrainHeight(lookX, lookZ);
  if (targetMargin >= rayClearance) return rayClearance;
  return Math.min(rayClearance, Math.max(0.08, targetMargin * 0.85));
}

/**
 * Ray-marches `samples` steps along `t in [0.04, 0.96]` from `camPos` to `lookAt` and tests
 * whether procedural terrain, hills, or crater rims intrude within `rayClearance` of the sightline.
 *
 * When `lookAt` itself sits below `terrain(lookAt) + rayClearance` (e.g. a low-angle close-up on a
 * small Pokémon like Eevee at `groundY + 0.70m`, or a framed offset over a gentle slope), the
 * required clearance tapers linearly toward `Math.max(0.08, targetMargin * 0.85)` as `t -> 1` so
 * flat and uniformly sloped terrain never triggers false sky-crane lifts while mounds along the
 * sightline are still caught and cleared.
 *
 * Projective lift math:
 * Raising `camPos.y` by `deltaY` elevates the ray at fraction `t` by `deltaY * (1 - t)`,
 * so clearing a terrain crest with deficit `d` at `t` requires exactly `d / (1 - t)` lift.
 * Taking the max across all occluded samples computes the exact unobstructed lift in one pass.
 */
export function checkTerrainRayOcclusion3D(
  camPos: Vec3Like,
  lookAt: Vec3Like,
  getTerrainHeight: TerrainHeightSampler3D,
  samples = DEFAULT_RAY_SAMPLES,
  rayClearance = DEFAULT_RAY_CLEARANCE,
): TerrainRayOcclusionResult {
  const stepCount = Math.max(2, Math.floor(samples));
  const clearance = Math.max(0, rayClearance);
  const cx = camPos.x;
  const cy = camPos.y;
  const cz = camPos.z;
  const dx = lookAt.x - cx;
  const dy = lookAt.y - cy;
  const dz = lookAt.z - cz;
  const endClearance = resolveEndRayClearance(lookAt.x, lookAt.y, lookAt.z, getTerrainHeight, clearance);
  const taperClearance = endClearance < clearance;

  let occluded = false;
  let worstDeficit = 0;
  let minClearanceMargin = Infinity;
  let requiredLiftY = 0;
  let worstT = DEFAULT_RAY_T_MIN;
  let worstPointX = cx + dx * DEFAULT_RAY_T_MIN;
  let worstPointZ = cz + dz * DEFAULT_RAY_T_MIN;

  const invDenom = 1 / (stepCount - 1);
  const tSpan = DEFAULT_RAY_T_MAX - DEFAULT_RAY_T_MIN;

  for (let i = 0; i < stepCount; i++) {
    const t = DEFAULT_RAY_T_MIN + tSpan * (i * invDenom);
    const sx = cx + dx * t;
    const sy = cy + dy * t;
    const sz = cz + dz * t;
    const terrainY = getTerrainHeight(sx, sz);
    const margin = sy - terrainY;
    const effClearance = taperClearance ? clearance + (endClearance - clearance) * t : clearance;
    const deficit = effClearance - margin;

    if (deficit > 0) {
      occluded = true;
      if (deficit > worstDeficit) {
        worstDeficit = deficit;
        worstT = t;
        worstPointX = sx;
        worstPointZ = sz;
      }
      // Exact projective lift: ray(t) rises by deltaY * (1 - t); t <= 0.96 guarantees (1 - t) >= 0.04.
      const projLift = (deficit + LIFT_EPS) / Math.max(0.04, 1 - t);
      if (projLift > requiredLiftY) {
        requiredLiftY = projLift;
      }
    }

    if (margin < minClearanceMargin) {
      minClearanceMargin = margin;
      if (!occluded) {
        worstT = t;
        worstPointX = sx;
        worstPointZ = sz;
      }
    }
  }

  return {
    occluded,
    worstDeficit,
    worstT,
    worstPointX,
    worstPointZ,
    minClearanceMargin,
    requiredLiftY,
  };
}

interface CandidateEval {
  x: number;
  y: number;
  z: number;
  azDeg: number;
  distScale: number;
  liftY: number;
  occluded: boolean;
  worstDeficit: number;
  minClearanceMargin: number;
  cost: number;
}

function evaluateCandidate(
  cx: number,
  cz: number,
  desiredY: number,
  lookX: number,
  lookY: number,
  lookZ: number,
  desiredPitchRad: number,
  azDeg: number,
  distScale: number,
  getTerrainHeight: TerrainHeightSampler3D,
  minCamGroundClearance: number,
  rayClearance: number,
  endClearance: number,
  stepCount: number,
  maxLift: number,
  isCloseUp: boolean,
  preferredAzimuthDeg: number | undefined,
  terrainBuf: Float64Array,
  out: CandidateEval,
): void {
  const groundAtCam = getTerrainHeight(cx, cz);
  const minAllowedCamY = groundAtCam + minCamGroundClearance;
  const baseY = desiredY >= minAllowedCamY ? desiredY : minAllowedCamY;

  const dx = lookX - cx;
  const dz = lookZ - cz;
  const dyBase = lookY - baseY;
  const invDenom = 1 / (stepCount - 1);
  const tSpan = DEFAULT_RAY_T_MAX - DEFAULT_RAY_T_MIN;
  const taperClearance = endClearance < rayClearance;

  let requiredRayLift = 0;
  let minMarginBase = Infinity;
  let baseWorstDeficit = 0;

  for (let i = 0; i < stepCount; i++) {
    const t = DEFAULT_RAY_T_MIN + tSpan * (i * invDenom);
    const sx = cx + dx * t;
    const sz = cz + dz * t;
    const terrainY = getTerrainHeight(sx, sz);
    terrainBuf[i] = terrainY;

    const sy = baseY + dyBase * t;
    const margin = sy - terrainY;
    if (margin < minMarginBase) minMarginBase = margin;

    const effClearance = taperClearance ? rayClearance + (endClearance - rayClearance) * t : rayClearance;
    const deficit = effClearance - margin;
    if (deficit > 0) {
      if (deficit > baseWorstDeficit) baseWorstDeficit = deficit;
      const projLift = (deficit + LIFT_EPS) / Math.max(0.04, 1 - t);
      if (projLift > requiredRayLift) {
        requiredRayLift = projLift;
      }
    }
  }

  const appliedRayLift = requiredRayLift > 0 ? Math.min(maxLift, requiredRayLift) : 0;
  const finalY = baseY + appliedRayLift;

  // Compute exact post-lift minimum clearance margin and deficit against effClearance(t) without re-sampling terrain.
  let finalMinMargin = minMarginBase;
  let finalWorstDeficit = baseWorstDeficit;
  if (appliedRayLift > 0) {
    finalMinMargin = Infinity;
    finalWorstDeficit = 0;
    const dyFinal = lookY - finalY;
    for (let i = 0; i < stepCount; i++) {
      const t = DEFAULT_RAY_T_MIN + tSpan * (i * invDenom);
      const sy = finalY + dyFinal * t;
      const margin = sy - terrainBuf[i];
      if (margin < finalMinMargin) finalMinMargin = margin;
      const effClearance = taperClearance ? rayClearance + (endClearance - rayClearance) * t : rayClearance;
      const deficit = effClearance - margin;
      if (deficit > finalWorstDeficit) finalWorstDeficit = deficit;
    }
  }

  const finalOccluded = finalWorstDeficit > 0;
  const totalLiftY = Math.max(0, finalY - desiredY);
  const horizDist = Math.hypot(dx, dz);
  const candPitchRad = Math.atan2(finalY - lookY, Math.max(0.25, horizDist));
  const pitchIncreaseRad = Math.max(0, candPitchRad - desiredPitchRad);
  const absAz = Math.abs(azDeg);
  const pullbackDelta = Math.abs(distScale - 1);

  let cost: number;
  if (isCloseUp) {
    // Strongly protect dramatic low-angle framing: prefer lateral azimuth shift or slight pullback over steep lift.
    cost = totalLiftY * 4.2 + pitchIncreaseRad * 6.5 + absAz * 0.024 + pullbackDelta * 2.2;
  } else {
    // Prefer small azimuth detours around mounds/ridges over steep top-down elevation jumps.
    cost = totalLiftY * 1.8 + pitchIncreaseRad * 2.0 + absAz * 0.035 + pullbackDelta * 3.0;
  }

  if (preferredAzimuthDeg !== undefined && Number.isFinite(preferredAzimuthDeg)) {
    cost += Math.abs(azDeg - preferredAzimuthDeg) * 0.008;
  }

  out.x = cx;
  out.y = finalY;
  out.z = cz;
  out.azDeg = azDeg;
  out.distScale = distScale;
  out.liftY = finalY - desiredY;
  out.occluded = finalOccluded;
  out.worstDeficit = finalWorstDeficit;
  out.minClearanceMargin = finalMinMargin;
  out.cost = cost;
}

function isCandidateBetter(cand: CandidateEval, best: CandidateEval): boolean {
  // 1. Completely unobstructed sightline ALWAYS beats an occluded one.
  if (cand.occluded !== best.occluded) {
    return !cand.occluded;
  }
  // 2. If both remain occluded (blocked beyond maxLift), minimize remaining deficit against effClearance(t).
  if (cand.occluded) {
    if (Math.abs(cand.worstDeficit - best.worstDeficit) > 1e-4) {
      return cand.worstDeficit < best.worstDeficit;
    }
    if (Math.abs(cand.minClearanceMargin - best.minClearanceMargin) > 1e-4) {
      return cand.minClearanceMargin > best.minClearanceMargin;
    }
    return cand.cost < best.cost;
  }
  // 3. Both unobstructed: minimize cinematographic framing deviation cost.
  if (Math.abs(cand.cost - best.cost) > 1e-5) {
    return cand.cost < best.cost;
  }
  const absAzDiff = Math.abs(cand.azDeg) - Math.abs(best.azDeg);
  if (Math.abs(absAzDiff) > 1e-5) {
    return absAzDiff < 0;
  }
  return cand.minClearanceMargin > best.minClearanceMargin;
}

/**
 * Solves an unobstructed 3D camera position from `desiredPos` looking at `lookAt` over
 * arbitrary procedural terrain and freshly carved battle craters.
 *
 * Guarantees:
 * - Camera lens stays at least `minCamGroundClearance` above ground at its solved `(x, z)`.
 * - Searches candidate azimuths around `lookAt` (and slight pullback when `isCloseUp` is true)
 *   before falling back to steep vertical lifts.
 * - Uses exact single-pass projective elevation lift (`deficit / (1 - t)`) to clear every crest
 *   along `t in [0.04, 0.96]` up to `maxLift`.
 * - Pure & allocation-light (zero per-candidate allocations; pass `outPosition`/`outLookAt`
 *   for zero-allocation per-frame usage).
 */
export function solveUnobstructedCamera3D(input: SolveUnobstructedCameraInput): SolveUnobstructedCameraResult {
  const desX = input.desiredPos.x;
  const desY = input.desiredPos.y;
  const desZ = input.desiredPos.z;
  const lookX = input.lookAt.x;
  const lookY = input.lookAt.y;
  const lookZ = input.lookAt.z;

  const getTerrainHeight = input.getTerrainHeight;
  const minCamGroundClearance = Math.max(0, input.minCamGroundClearance ?? DEFAULT_MIN_CAM_GROUND_CLEARANCE);
  const rayClearance = Math.max(0, input.rayClearance ?? DEFAULT_RAY_CLEARANCE);
  const stepCount = Math.max(2, Math.floor(input.samples ?? DEFAULT_RAY_SAMPLES));
  const allowAzimuthSearch = input.allowAzimuthSearch ?? true;
  const maxLift = Math.max(0, input.maxLift ?? DEFAULT_MAX_CAMERA_LIFT);
  const isCloseUp = input.isCloseUp ?? false;
  const preferredAzimuthDeg = input.preferredAzimuthDeg;

  const outPos = input.outPosition ?? new THREE.Vector3();
  const outLook = input.outLookAt ?? new THREE.Vector3();
  outLook.set(lookX, lookY, lookZ);

  const origGroundY = getTerrainHeight(desX, desZ);
  const origRay = checkTerrainRayOcclusion3D(
    { x: desX, y: desY, z: desZ },
    { x: lookX, y: lookY, z: lookZ },
    getTerrainHeight,
    stepCount,
    rayClearance,
  );

  const camGroundClipped = desY < origGroundY + minCamGroundClearance;
  const occludedOriginally =
    origRay.occluded || desY < origGroundY + Math.min(minCamGroundClearance, rayClearance);

  // Fast path: desired pose is completely clear of ground & sightline obstacles -> zero change!
  if (!origRay.occluded && !camGroundClipped) {
    outPos.set(desX, desY, desZ);
    return {
      position: outPos,
      lookAt: outLook,
      occludedOriginally: false,
      appliedLiftY: 0,
      appliedAzimuthDeg: 0,
      maxRayClearanceMargin: origRay.minClearanceMargin,
      appliedDistanceScale: 1.0,
      stillOccluded: false,
    };
  }

  const endClearance = resolveEndRayClearance(lookX, lookY, lookZ, getTerrainHeight, rayClearance);
  const hx = desX - lookX;
  const hz = desZ - lookZ;
  const horizDist = Math.hypot(hx, hz);
  const desiredPitchRad = Math.atan2(desY - lookY, Math.max(0.25, horizDist));

  const azimuths = allowAzimuthSearch && horizDist > 1e-3 ? DEFAULT_AZIMUTH_CANDIDATES_DEG : SINGLE_AZIMUTH_ZERO;
  const distScales = isCloseUp && horizDist > 1e-3 ? CLOSEUP_DISTANCE_SCALES : WIDE_DISTANCE_SCALES;
  const terrainBuf = ensureScratchCapacity(stepCount);

  const best: CandidateEval = {
    x: desX,
    y: desY,
    z: desZ,
    azDeg: 0,
    distScale: 1,
    liftY: 0,
    occluded: true,
    worstDeficit: Infinity,
    minClearanceMargin: -Infinity,
    cost: Infinity,
  };
  const probe: CandidateEval = {
    x: desX,
    y: desY,
    z: desZ,
    azDeg: 0,
    distScale: 1,
    liftY: 0,
    occluded: true,
    worstDeficit: Infinity,
    minClearanceMargin: -Infinity,
    cost: Infinity,
  };

  let hasBest = false;

  for (let dIdx = 0; dIdx < distScales.length; dIdx++) {
    const distScale = distScales[dIdx];
    for (let aIdx = 0; aIdx < azimuths.length; aIdx++) {
      const azDeg = azimuths[aIdx];
      let cx = desX;
      let cz = desZ;
      if (azDeg !== 0 || distScale !== 1) {
        const rad = azDeg * DEG_TO_RAD;
        const cosA = Math.cos(rad);
        const sinA = Math.sin(rad);
        // Right-handed Y-axis rotation matching THREE.Vector3.applyAxisAngle((0,1,0), rad).
        cx = lookX + (hx * cosA + hz * sinA) * distScale;
        cz = lookZ + (-hx * sinA + hz * cosA) * distScale;
      }

      evaluateCandidate(
        cx,
        cz,
        desY,
        lookX,
        lookY,
        lookZ,
        desiredPitchRad,
        azDeg,
        distScale,
        getTerrainHeight,
        minCamGroundClearance,
        rayClearance,
        endClearance,
        stepCount,
        maxLift,
        isCloseUp,
        preferredAzimuthDeg,
        terrainBuf,
        probe,
      );

      if (!hasBest || isCandidateBetter(probe, best)) {
        hasBest = true;
        best.x = probe.x;
        best.y = probe.y;
        best.z = probe.z;
        best.azDeg = probe.azDeg;
        best.distScale = probe.distScale;
        best.liftY = probe.liftY;
        best.occluded = probe.occluded;
        best.worstDeficit = probe.worstDeficit;
        best.minClearanceMargin = probe.minClearanceMargin;
        best.cost = probe.cost;
      }
    }
  }

  outPos.set(best.x, best.y, best.z);
  return {
    position: outPos,
    lookAt: outLook,
    occludedOriginally,
    appliedLiftY: best.liftY,
    appliedAzimuthDeg: best.azDeg,
    maxRayClearanceMargin: best.minClearanceMargin,
    appliedDistanceScale: best.distScale,
    stillOccluded: best.occluded,
  };
}

// Precomputed unit-circle directions for fast, allocation-free amphitheater scanning.
const RING1_DIRS: readonly (readonly [number, number])[] = Array.from({ length: 8 }, (_, i) => {
  const a = (i / 8) * Math.PI * 2;
  return [Math.cos(a), Math.sin(a)] as const;
});
const RING2_DIRS: readonly (readonly [number, number])[] = Array.from({ length: 8 }, (_, i) => {
  const a = ((i + 0.5) / 8) * Math.PI * 2;
  return [Math.cos(a), Math.sin(a)] as const;
});

/**
 * Scans a clean radial grid around `(originX, originZ)` to locate the flattest, driest,
 * most open natural valley / battle amphitheater center.
 *
 * Avoids vertical cliff faces, narrow mountain spikes right in the middle of the stage,
 * and submerged water basins so multi-biome transitions always stage battles on readable terrain.
 */
export function findOpenBattleAmphitheater3D(input: FindOpenBattleAmphitheaterInput): BattleAmphitheaterResult {
  const originX = input.originX;
  const originZ = input.originZ;
  const getTerrainHeight = input.getTerrainHeight;
  const searchRadius = Math.max(0, input.searchRadius ?? DEFAULT_AMPHITHEATER_SEARCH_RADIUS);
  const step = Math.max(0.5, input.step ?? DEFAULT_AMPHITHEATER_STEP);
  const arenaRadius = Math.max(2, input.arenaRadius ?? DEFAULT_AMPHITHEATER_ARENA_RADIUS);
  const waterLevel = input.waterLevel ?? 0.0;
  const minDryClearance = Math.max(0, input.minDryClearance ?? 0.45);
  const maxElevation = input.maxElevation ?? 22.0;

  const r1 = arenaRadius * 0.45;
  const r2 = arenaRadius;
  const rOuter = arenaRadius * 1.8;
  const searchRadiusSq = searchRadius * searchRadius + 1e-6;
  const gridSteps = Math.floor(searchRadius / step);

  let bestX = originX;
  let bestY = getTerrainHeight(originX, originZ);
  let bestZ = originZ;
  let bestStdDev = Infinity;
  let bestRelief = Infinity;
  let bestMaxSlope = Infinity;
  let bestScore = -Infinity;

  const sampleHeights = new Float64Array(17);

  for (let gz = -gridSteps; gz <= gridSteps; gz++) {
    const dz = gz * step;
    for (let gx = -gridSteps; gx <= gridSteps; gx++) {
      const dx = gx * step;
      const distSq = dx * dx + dz * dz;
      if (distSq > searchRadiusSq) continue;

      const cx = originX + dx;
      const cz = originZ + dz;
      const h0 = getTerrainHeight(cx, cz);

      sampleHeights[0] = h0;
      let sumH = h0;
      let minH = h0;
      let maxH = h0;
      let ring1Sum = 0;
      let maxSlope = 0;
      let submergedCount = h0 < waterLevel - 0.02 ? 1 : 0;

      for (let i = 0; i < 8; i++) {
        const [ux, uz] = RING1_DIRS[i];
        const h = getTerrainHeight(cx + ux * r1, cz + uz * r1);
        sampleHeights[1 + i] = h;
        sumH += h;
        ring1Sum += h;
        if (h < minH) minH = h;
        if (h > maxH) maxH = h;
        const slope = Math.abs(h - h0) / r1;
        if (slope > maxSlope) maxSlope = slope;
        if (h < waterLevel - 0.02) submergedCount++;
      }

      for (let i = 0; i < 8; i++) {
        const [ux, uz] = RING2_DIRS[i];
        const h = getTerrainHeight(cx + ux * r2, cz + uz * r2);
        sampleHeights[9 + i] = h;
        sumH += h;
        if (h < minH) minH = h;
        if (h > maxH) maxH = h;
        const slope = Math.abs(h - h0) / r2;
        if (slope > maxSlope) maxSlope = slope;
        if (h < waterLevel - 0.02) submergedCount++;
      }

      const meanH = sumH / 17;
      let varSum = 0;
      for (let i = 0; i < 17; i++) {
        const diff = sampleHeights[i] - meanH;
        varSum += diff * diff;
      }
      const heightStdDev = Math.sqrt(varSum / 17);
      const innerRelief = maxH - minH;
      const ring1Mean = ring1Sum / 8;
      // Positive when center is a sharp spike sticking above its immediate neighbors.
      const centerProminence = h0 - ring1Mean;

      // Outer camera-ring openness check: avoid sheer vertical cliffs right around the arena,
      // while lightly rewarding gentle amphitheater hills with wide open camera corridors.
      let outerCliffPenalty = 0;
      let outerMaxRise = -Infinity;
      let openSightlineDirs = 0;
      for (let i = 0; i < 8; i++) {
        const [ux, uz] = RING1_DIRS[i];
        const ho = getTerrainHeight(cx + ux * rOuter, cz + uz * rOuter);
        const rise = ho - h0;
        if (rise > outerMaxRise) outerMaxRise = rise;
        if (rise <= 4.0) openSightlineDirs++;
        if (rise > 10.0) {
          outerCliffPenalty += (rise - 10.0) * 1.4;
        }
      }

      let score = 0;
      // 1. Flatness & readability of the active battle floor.
      score -= heightStdDev * 14.0;
      score -= innerRelief * 2.8;
      score -= maxSlope * 28.0;

      // 2. Strongly penalize center spikes/domes so battles never perch on a sharp peak.
      if (centerProminence > 0.25) {
        score -= (centerProminence - 0.25) * 10.0;
      } else if (centerProminence < -0.15 && centerProminence >= -2.5) {
        // Gentle concave bowl / natural valley amphitheater bonus.
        score += 1.2;
      }

      // 3. Water & dry-land preference (strictly avoids lakes/oceans while still working on y=0 flats).
      if (h0 < waterLevel - 0.02) {
        score -= 90.0 + (waterLevel - h0) * 45.0;
      } else if (minDryClearance > 0 && h0 < waterLevel + minDryClearance) {
        const wetFrac = 1 - (h0 - waterLevel) / minDryClearance;
        score -= wetFrac * 4.0;
      }
      score -= submergedCount * 20.0;

      // 4. Excessive altitude & surrounding sheer cliff walls.
      if (h0 > maxElevation) {
        score -= (h0 - maxElevation) * 3.5;
      }
      score -= outerCliffPenalty;
      if (openSightlineDirs >= 5 && outerMaxRise >= 1.2 && outerMaxRise <= 8.5) {
        score += 1.8;
      } else if (openSightlineDirs < 4) {
        score -= (4 - openSightlineDirs) * 5.0;
      }

      // 5. Mild origin proximity preference so flat terrain stays anchored at origin.
      score -= Math.sqrt(distSq) * 0.08;

      if (score > bestScore) {
        bestScore = score;
        bestX = cx;
        bestY = h0;
        bestZ = cz;
        bestStdDev = heightStdDev;
        bestRelief = innerRelief;
        bestMaxSlope = maxSlope;
      }
    }
  }

  return {
    x: bestX,
    y: bestY,
    z: bestZ,
    heightStdDev: bestStdDev,
    innerRelief: bestRelief,
    maxSlope: bestMaxSlope,
    score: bestScore,
  };
}

const CORRIDOR_CARDINAL_DIRS: readonly (readonly [number, number])[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

const DEFAULT_CORRIDOR_WAYPOINTS: readonly (readonly [number, number])[] = [[0, 0]];
const scratchCutInDesiredPos = new THREE.Vector3();
const scratchCutInLookAt = new THREE.Vector3();

/**
 * Scans a radial grid around `(originX, originZ)` to locate ONE single continuous base origin
 * where EVERY ordered pursuit waypoint (`waypoints: [ox, oz][]`) and the connecting chase trail
 * stay on dry (`> waterLevel + 0.35m`), walkable, rolling terrain with clean camera sightlines
 * and no sheer vertical cliff walls.
 *
 * Eliminates shot-to-shot terrain teleportation so an entire multi-shot pursuit sequence runs
 * seamlessly along one unbroken open-world corridor.
 */
export function findContinuousPursuitCorridor3D(
  opts: FindContinuousPursuitCorridorInput,
): ContinuousPursuitCorridorResult {
  const originX = opts.originX;
  const originZ = opts.originZ;
  const searchRadius = Math.max(0, opts.searchRadius ?? 40);
  const step = Math.max(1, opts.step ?? 6);
  const waterLevel = opts.waterLevel ?? 0.0;
  const dryFloor = waterLevel + 0.35;
  const terrainHeight = opts.terrainHeight;
  const rawWaypoints = opts.waypoints.length > 0 ? opts.waypoints : DEFAULT_CORRIDOR_WAYPOINTS;

  // Deduplicate waypoints that sit within 2m of the previous one so repeated hold-shot anchors
  // (e.g. Shot 7 -> Shot 8 capture overlook) don't skew average roughness metrics.
  const waypoints: (readonly [number, number])[] = [];
  for (let i = 0; i < rawWaypoints.length; i++) {
    const wp = rawWaypoints[i];
    if (i === 0) {
      waypoints.push(wp);
    } else {
      const prev = waypoints[waypoints.length - 1];
      if (Math.hypot(wp[0] - prev[0], wp[1] - prev[1]) >= 2.0) {
        waypoints.push(wp);
      }
    }
  }

  const footprintRadius = 7.0;
  const searchRadiusSq = searchRadius * searchRadius + 1e-6;
  const gridSteps = Math.floor(searchRadius / step);

  let bestX = originX;
  let bestZ = originZ;
  let bestScore = -Infinity;
  let bestMinY = Infinity;
  let bestMaxY = -Infinity;
  let bestWetCount = 0;
  let bestMaxSlope = 0;

  for (let gz = -gridSteps; gz <= gridSteps; gz++) {
    const dz = gz * step;
    for (let gx = -gridSteps; gx <= gridSteps; gx++) {
      const dx = gx * step;
      const distSq = dx * dx + dz * dz;
      if (distSq > searchRadiusSq) continue;

      const bx = originX + dx;
      const bz = originZ + dz;

      let score = 0;
      let minY = Infinity;
      let maxY = -Infinity;
      let wetSampleCount = 0;
      let maxCorridorSlope = 0;
      let localSlopeSum = 0;
      let localReliefSum = 0;
      let prevWx = 0;
      let prevWz = 0;
      let prevH = 0;

      for (let i = 0; i < waypoints.length; i++) {
        const wx = bx + waypoints[i][0];
        const wz = bz + waypoints[i][1];
        const h0 = terrainHeight(wx, wz);

        if (h0 < minY) minY = h0;
        if (h0 > maxY) maxY = h0;

        // 1. Strict dry-land check on waypoint center.
        if (h0 < waterLevel) {
          wetSampleCount++;
          score -= 140.0 + (waterLevel - h0) * 80.0;
        } else if (h0 <= dryFloor) {
          wetSampleCount++;
          score -= 48.0 + (dryFloor - h0) * 90.0;
        }

        // 2. Local battle pocket footprint check (4 cardinals at r = 7m).
        let localMin = h0;
        let localMax = h0;
        let localSlope = 0;
        let cardinalSum = 0;
        for (let d = 0; d < 4; d++) {
          const [ux, uz] = CORRIDOR_CARDINAL_DIRS[d];
          const hc = terrainHeight(wx + ux * footprintRadius, wz + uz * footprintRadius);
          cardinalSum += hc;
          if (hc < localMin) localMin = hc;
          if (hc > localMax) localMax = hc;
          const sl = Math.abs(hc - h0) / footprintRadius;
          if (sl > localSlope) localSlope = sl;
          if (hc < waterLevel) {
            wetSampleCount++;
            score -= 55.0 + (waterLevel - hc) * 35.0;
          } else if (hc <= dryFloor) {
            wetSampleCount++;
            score -= 18.0 + (dryFloor - hc) * 35.0;
          }
        }

        const localRelief = localMax - localMin;
        const centerProminence = h0 - cardinalSum * 0.25;
        localSlopeSum += localSlope;
        localReliefSum += localRelief;
        if (localSlope > maxCorridorSlope) maxCorridorSlope = localSlope;

        if (localSlope > 0.45) {
          score -= (localSlope - 0.45) * 95.0;
        }
        if (centerProminence > 1.2) {
          score -= (centerProminence - 1.2) * 8.0;
        }
        if (h0 > 20.0) {
          score -= (h0 - 20.0) * 4.0;
        }

        // 3. Camera-side sightline openness probes (south & southeast of the trail).
        const hSouth = terrainHeight(wx, wz + 14.0);
        const hSouthEast = terrainHeight(wx + 10.0, wz + 10.0);
        const southWall = Math.max(hSouth - h0, hSouthEast - h0);
        if (southWall > 9.0) {
          score -= (southWall - 9.0) * 4.2;
        }

        // 4. Inter-waypoint connecting trail walkability & cliff/river avoidance.
        if (i > 0) {
          const segDist = Math.hypot(wx - prevWx, wz - prevWz);
          if (segDist >= 2.0) {
            const segSlope = Math.abs(h0 - prevH) / segDist;
            if (segSlope > maxCorridorSlope) maxCorridorSlope = segSlope;
            if (segSlope > 0.4) {
              score -= (segSlope - 0.4) * 80.0;
            }
            const subSteps = Math.max(1, Math.min(4, Math.round(segDist / 8.0)));
            let lastSubH = prevH;
            const subStepLen = segDist / (subSteps + 1);
            for (let s = 1; s <= subSteps; s++) {
              const frac = s / (subSteps + 1);
              const mx = prevWx + (wx - prevWx) * frac;
              const mz = prevWz + (wz - prevWz) * frac;
              const hm = terrainHeight(mx, mz);
              if (hm < minY) minY = hm;
              if (hm > maxY) maxY = hm;
              if (hm < waterLevel) {
                wetSampleCount++;
                score -= 110.0 + (waterLevel - hm) * 65.0;
              } else if (hm <= dryFloor) {
                wetSampleCount++;
                score -= 36.0 + (dryFloor - hm) * 70.0;
              }
              const subSlope = Math.abs(hm - lastSubH) / Math.max(1.0, subStepLen);
              if (subSlope > maxCorridorSlope) maxCorridorSlope = subSlope;
              if (subSlope > 0.45) {
                score -= (subSlope - 0.45) * 60.0;
              }
              lastSubH = hm;
            }
          }
        }

        prevWx = wx;
        prevWz = wz;
        prevH = h0;
      }

      const wpCount = waypoints.length;
      const avgLocalSlope = localSlopeSum / wpCount;
      const avgLocalRelief = localReliefSum / wpCount;

      score -= avgLocalSlope * 36.0;
      score -= avgLocalRelief * 2.2;
      if (maxCorridorSlope > 0.6) {
        score -= (maxCorridorSlope - 0.6) * 65.0;
      }

      // Mild bonus for a scenic, gently rolling, 100% dry valley corridor.
      const totalSpread = maxY - minY;
      if (wetSampleCount === 0 && maxCorridorSlope <= 0.38 && totalSpread >= 1.0 && totalSpread <= 9.0) {
        score += 3.0;
      }

      // Origin proximity tie-breaker so flat terrain stays anchored at origin.
      score -= Math.sqrt(distSq) * 0.04;

      if (score > bestScore) {
        bestScore = score;
        bestX = bx;
        bestZ = bz;
        bestMinY = minY;
        bestMaxY = maxY;
        bestWetCount = wetSampleCount;
        bestMaxSlope = maxCorridorSlope;
      }
    }
  }

  return {
    x: bestX,
    z: bestZ,
    score: bestScore,
    minWaypointY: bestMinY,
    maxWaypointY: bestMaxY,
    wetSampleCount: bestWetCount,
    maxCorridorSlope: bestMaxSlope,
  };
}

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function easeOutCubic(t: number): number {
  const inv = 1 - t;
  return 1 - inv * inv * inv;
}

function easeOutQuart(t: number): number {
  const inv = 1 - t;
  const inv2 = inv * inv;
  return 1 - inv2 * inv2;
}

/**
 * Computes an anime/fighting-game ultimate skill cut-in camera pose while guaranteeing 100%
 * 3D terrain anti-occlusion via `solveUnobstructedCamera3D`:
 *
 * - **Heroic low upward angle**: sits behind-and-flank of the casting Pokémon looking slightly
 *   past the caster toward the enemy/skyline so both the heroic windup and strike line read cleanly.
 * - **Dynamic whip-zoom FOV curve** over `progress01`:
 *   - `0.00–0.45`: rapid snap-in tight FOV during windup
 *   - `0.45–0.60`: peak telephoto squeeze at charge climax (`fovPeak`)
 *   - `0.60–1.00`: explosive widen on strike release (`> baseFov`)
 * - **Dramatic Dutch tilt roll ramp** (`rollZ`) + **tight shallow-DoF `focusDist`** locked
 *   strictly onto the casting Pokémon from the final unobstructed camera position.
 */
export function computeUltimateCutInPose3D(input: ComputeUltimateCutInPoseInput): UltimateCutInPoseResult {
  const s = Number.isFinite(input.modelScale) && (input.modelScale ?? 1) > 1e-4 ? (input.modelScale ?? 1) : 1;
  const p = clamp01(input.progress01);
  const sideSign: 1 | -1 = input.sideSign === -1 ? -1 : 1;
  const effH = Math.max(1.1, Math.min(13.0, input.casterHeight ?? 2.6));
  // Smoothly pull back & lower framing center for colossal boss casters (>= 7.5m, e.g. 12.5m Rayquaza)
  // so head crests and lower coils stay cleanly between the top 2.35:1 letterbox bar and bottom banner.
  const colossalT = clamp01((effH - 7.5) / 5.0);

  const casterX = input.casterPos.x;
  const casterY = input.casterPos.y;
  const casterZ = input.casterPos.z;
  const targetX = input.targetPos.x;
  const targetY = input.targetPos.y;
  const targetZ = input.targetPos.z;

  const getTerrainHeight = input.getTerrainHeight;
  // Scale default lens ground clearance cleanly with caster height so small casters (e.g. 1.85m Pikachu)
  // still get a true low upward hero angle while keeping >1m above ground and >= rayClearance.
  const defaultCutInGroundClearance =
    Math.min(DEFAULT_MIN_CAM_GROUND_CLEARANCE, Math.max(1.02, effH * 0.42)) * s;
  const minCamGroundClearance = input.minCamGroundClearance ?? defaultCutInGroundClearance;
  const rayClearance = input.rayClearance ?? DEFAULT_RAY_CLEARANCE * s;
  const maxLift = input.maxLift ?? DEFAULT_MAX_CAMERA_LIFT * s;

  // 1. Horizontal strike axis (caster -> target) and right-handed flank basis.
  const tx = targetX - casterX;
  const tz = targetZ - casterZ;
  const tDist = Math.hypot(tx, tz);
  const fwdX = tDist > 1e-3 ? tx / tDist : 0.82;
  const fwdZ = tDist > 1e-3 ? tz / tDist : -0.57;
  // Right-hand cross product: forward × up = (-fwdZ, 0, fwdX).
  const rightX = -fwdZ;
  const rightZ = fwdX;

  // 2. HD-2D pixel-crisp whip-zoom FOV curve (>= 33° floor so 48x48 sprites never look blocky),
  //    dramatic Dutch tilt roll ramp, gentle dolly scale, and moderated DoF boost (<= 1.15 peak).
  const effectiveFovPeak = Math.max(33, input.fovPeak ?? 33);
  const baseFov = Math.max(effectiveFovPeak + 5, input.baseFov ?? 46);
  const climaxShoulderFov = effectiveFovPeak + 1.5;
  const releaseFov = Math.min(60, baseFov + 4);
  const signedRollDeg = input.rollDeg !== undefined ? input.rollDeg : -8.5 * sideSign;
  const peakRollRad = signedRollDeg * DEG_TO_RAD;

  let fov: number;
  let rollZ: number;
  let distMult: number;
  let panDeg: number;
  let dofBoost: number;
  let focusRangeScale: number;

  if (p < 0.45) {
    const u = p / 0.45;
    const snap = easeOutQuart(u);
    const ramp = easeOutCubic(u);
    fov = baseFov + (climaxShoulderFov - baseFov) * snap;
    rollZ = peakRollRad * (0.28 + 0.64 * ramp);
    distMult = 1.1 - 0.16 * snap;
    panDeg = (-5 + 6 * ramp) * sideSign;
    dofBoost = 0.95 + 0.14 * ramp;
    focusRangeScale = 1.0 - 0.1 * ramp;
  } else if (p <= 0.6) {
    const u = (p - 0.45) / 0.15;
    const peakPulse = Math.sin(u * Math.PI);
    fov = climaxShoulderFov - 1.5 * peakPulse;
    rollZ = peakRollRad * (0.92 + 0.08 * peakPulse);
    distMult = 0.94 - 0.04 * peakPulse;
    panDeg = (1 + 2 * u) * sideSign;
    dofBoost = 1.09 + 0.06 * peakPulse;
    focusRangeScale = 0.9 - 0.04 * peakPulse;
  } else {
    const u = (p - 0.6) / 0.4;
    const burst = easeOutCubic(u);
    fov = climaxShoulderFov + (releaseFov - climaxShoulderFov) * burst;
    rollZ = peakRollRad * (0.92 - 0.74 * burst);
    distMult = 0.94 + 0.18 * burst;
    panDeg = (3 + 7 * burst) * sideSign;
    dofBoost = 1.09 - 0.14 * burst;
    focusRangeScale = 0.9 + 0.16 * burst;
  }

  if (input.maxDofBoost !== undefined && Number.isFinite(input.maxDofBoost)) {
    dofBoost = Math.min(dofBoost, Math.max(0, input.maxDofBoost));
  }

  const letterboxBoost =
    p < 0.12
      ? easeOutCubic(p / 0.12)
      : p <= 0.78
        ? 1.0
        : 1.0 - easeOutCubic((p - 0.78) / 0.22);

  // 3. Low heroic 3/4 rear-flank camera placement at HD-2D crisp distances framing BOTH caster & attack/opponent.
  const nominalUnscaledDist =
    effH <= 7.5
      ? Math.max(effH * 2.45, 7.8)
      : 7.5 * 2.45 + (effH - 7.5) * 1.15;
  const hd2dFloorDist = (effH >= 7.5 ? 16.5 + 4.0 * colossalT : 7.8) * s;
  const rawBaseDist = Math.max(nominalUnscaledDist * s * distMult, hd2dFloorDist);
  const minDistWorld =
    input.minDistMeters !== undefined && Number.isFinite(input.minDistMeters) && input.minDistMeters > 0
      ? input.minDistMeters * s
      : 0;
  const baseDist = minDistWorld > 0 ? Math.max(rawBaseDist, minDistWorld) : rawBaseDist;
  const rawOffX = (-0.56 * fwdX + 0.83 * sideSign * rightX) * baseDist;
  const rawOffZ = (-0.56 * fwdZ + 0.83 * sideSign * rightZ) * baseDist;
  const panRad = panDeg * DEG_TO_RAD;
  const cosP = Math.cos(panRad);
  const sinP = Math.sin(panRad);
  const desiredCamX = casterX + (rawOffX * cosP + rawOffZ * sinP);
  const desiredCamZ = casterZ + (-rawOffX * sinP + rawOffZ * cosP);

  const casterGroundY = getTerrainHeight(casterX, casterZ);
  const isAirborneCaster = casterY - casterGroundY > 1.0 * s;
  const desiredLowCamY = isAirborneCaster
    ? casterY - Math.min(0.85, effH * 0.35) * s
    : casterY + Math.min(1.45, effH * 0.25) * s;
  // Reference desired height to the caster's ground plane rather than pre-clamping to a mound
  // directly behind the caster so solveUnobstructedCamera3D can laterally detour around mounds!
  const desiredCamY = Math.max(casterGroundY + minCamGroundClearance, desiredLowCamY);

  // Look slightly past the caster along the strike vector & anchor vertically on the caster's
  // upper chest/face (proportional to effH; ~0.52*effH for colossal bosses) so casters stay cleanly framed.
  const leadForward = tDist > 1e-3 ? Math.min(tDist * 0.22, (0.85 + effH * 0.28) * s) : (0.9 + effH * 0.2) * s;
  const airborneLookFactor = 0.54 - 0.02 * colossalT;
  const airborneBiasFrac = 0.16 - 0.12 * colossalT;
  const groundedLookBase = Math.min(effH * 0.74, Math.max(effH * (0.56 - 0.04 * colossalT), 1.24));
  const groundedBiasFrac = 0.14 - 0.1 * colossalT;
  const lookY = isAirborneCaster
    ? casterY +
      effH * airborneLookFactor * s +
      Math.min(effH * airborneBiasFrac * s, Math.max(0, (targetY - casterY) * 0.055))
    : casterY +
      groundedLookBase * s +
      Math.min(effH * groundedBiasFrac * s, Math.max(0, (targetY - casterY) * 0.055));
  const lookX = casterX + fwdX * leadForward;
  const lookZ = casterZ + fwdZ * leadForward;

  scratchCutInDesiredPos.set(desiredCamX, desiredCamY, desiredCamZ);
  scratchCutInLookAt.set(lookX, lookY, lookZ);

  const solved = solveUnobstructedCamera3D({
    desiredPos: scratchCutInDesiredPos,
    lookAt: scratchCutInLookAt,
    getTerrainHeight,
    minCamGroundClearance,
    rayClearance,
    maxLift,
    allowAzimuthSearch: true,
    isCloseUp: true,
    preferredAzimuthDeg: input.preferredAzimuthDeg,
    outPosition: input.outPosition,
    outLookAt: input.outLookAt,
  });

  // 4. Lock tight shallow-DoF focus strictly onto the casting Pokémon from the solved unobstructed lens.
  const casterCenterY = casterY + effH * 0.48 * s;
  const fdx = solved.position.x - casterX;
  const fdy = solved.position.y - casterCenterY;
  const fdz = solved.position.z - casterZ;
  const focusDist = Math.max(1.5 * s, Math.hypot(fdx, fdy, fdz));
  const baseFocusRange = Math.max(3.6, effH * 1.5) * s * focusRangeScale;
  const focusRange = Math.max(baseFocusRange, baseDist * 0.45);

  return {
    position: solved.position,
    lookAt: solved.lookAt,
    fov,
    rollZ,
    focusDist,
    focusRange,
    dofBoost,
    letterboxBoost,
    occludedOriginally: solved.occludedOriginally,
    appliedLiftY: solved.appliedLiftY,
    appliedAzimuthDeg: solved.appliedAzimuthDeg,
    maxRayClearanceMargin: solved.maxRayClearanceMargin,
    stillOccluded: solved.stillOccluded,
  };
}
