import { SPECIES_CATALOG } from './catalog';
import { resolveEnemyCombatProfile3D } from './enemyCombatProfiles3D';
import { resolveNatureBehavior3D } from './pokemonNatureAI3D';
import type { NatureId, SpeciesId } from '../types/pet';

/**
 * 8 Species-Authentic Real-Time 3D Combat Movement Behaviors
 * Replaces generic "run to 1.4m and orbit forever" with natural, readable Pokémon personalities!
 */
export type EnemyMovementBehavior3D =
  | 'turret_sniper'       // Keeps 7.5-10.5m, plants feet & fires ranged skills, retreats if rushed
  | 'kite_skirmisher'     // Keeps 6.2-8.8m, alternates standing cast pauses + lateral repositions + backpedal
  | 'hit_and_run_striker' // Closes in, dashes/strikes, pauses briefly, then leaps/retreats back out to 6.5m!
  | 'heavy_juggernaut'    // Slow deliberate march, stops at 3.2m to brace/slam, never orbits nervously
  | 'ghost_blinker'       // Floats at 6.5-9.5m, casts calmly, periodically blink-teleports to a fresh flank!
  | 'flank_ambusher'      // Approaches on a 45° curved flank arc, strikes, then sidesteps diagonally out
  | 'aerial_swooper'      // High glide at 7.5-10m, swoop-dives in, then climbs & pulls away
  | 'shell_guard';        // Holds steady 4.6-6.4m, plants shell to fire pulses, occasional short dash then halts

export type EnemyMovePhase3D =
  | 'advance'
  | 'hold_cast'
  | 'reposition'
  | 'post_hit_pause'
  | 'retreat_backstep'
  | 'flank_arc';

export interface EnemyMovementProfile3D {
  behavior: EnemyMovementBehavior3D;
  minRange: number;
  maxRange: number;
  /** Preferred pause/stand duration when casting or bracing */
  holdSec: number;
  /** Retreat / backstep duration after a hit-and-run strike */
  retreatSec: number;
  /** Brief dramatic pause right after a strike before backing off */
  postHitPauseSec: number;
  /** Speed multiplier during combat movement */
  moveSpeedMult: number;
  /** Whether this behavior can blink-teleport around the target */
  canBlink?: boolean;
}

const BEHAVIOR_OVERRIDES: Partial<Record<SpeciesId, EnemyMovementBehavior3D>> = {
  // Turret snipers (stationary/calm ranged casters)
  bulbasaur: 'turret_sniper',
  oddish: 'turret_sniper',
  bellsprout: 'turret_sniper',
  magnemite: 'turret_sniper',
  staryu: 'turret_sniper',
  horsea: 'turret_sniper',
  tentacool: 'turret_sniper',
  porygon: 'turret_sniper',
  voltorb: 'turret_sniper',
  snover: 'turret_sniper',

  // Shell guards (steady mid-range defensive stance)
  squirtle: 'shell_guard',
  shellder: 'shell_guard',
  krabby: 'shell_guard',
  aron: 'shell_guard',
  tangela: 'shell_guard',
  chikorita: 'shell_guard',
  lapras: 'shell_guard',

  // Hit-and-run strikers (rush in -> strike -> pause -> leap back out!)
  rattata: 'hit_and_run_striker',
  meowth: 'hit_and_run_striker',
  eevee: 'hit_and_run_striker',
  growlithe: 'hit_and_run_striker',
  houndour: 'hit_and_run_striker',
  sneasel: 'hit_and_run_striker',
  scyther: 'hit_and_run_striker',
  riolu: 'hit_and_run_striker',
  absol: 'hit_and_run_striker',
  shinx: 'hit_and_run_striker',
  ponyta: 'hit_and_run_striker',
  buneary: 'hit_and_run_striker',
  nidoran: 'hit_and_run_striker',
  gible: 'hit_and_run_striker',
  bagon: 'hit_and_run_striker',

  // Heavy juggernauts (deliberate advance -> brace -> heavy strike, ZERO circling!)
  munchlax: 'heavy_juggernaut',
  geodude: 'heavy_juggernaut',
  onix: 'heavy_juggernaut',
  rhyhorn: 'heavy_juggernaut',
  machop: 'heavy_juggernaut',
  larvitar: 'heavy_juggernaut',
  beldum: 'heavy_juggernaut',
  lickitung: 'heavy_juggernaut',
  grimer: 'heavy_juggernaut',
  koffing: 'heavy_juggernaut',
  pinsir: 'heavy_juggernaut',
  heracross: 'heavy_juggernaut',

  // Ghost / Psychic blinkers (float calmly + periodic blink teleport to fresh flank!)
  gastly: 'ghost_blinker',
  abra: 'ghost_blinker',
  drowzee: 'ghost_blinker',
  ralts: 'ghost_blinker',
  bronzor: 'ghost_blinker',
  rotom: 'ghost_blinker',
  mew: 'ghost_blinker',
  celebi: 'ghost_blinker',
  jirachi: 'ghost_blinker',

  // Flank ambushers (curved approach + diagonal disengage)
  ekans: 'flank_ambusher',
  mankey: 'flank_ambusher',
  venonat: 'flank_ambusher',
  caterpie: 'flank_ambusher',
  weedle: 'flank_ambusher',
  murkrow: 'flank_ambusher',
  zubat: 'flank_ambusher',

  // Kite skirmishers (agile ranged weavers with pause-to-fire)
  pikachu: 'kite_skirmisher',
  vulpix: 'kite_skirmisher',
  charmander: 'kite_skirmisher',
  psyduck: 'kite_skirmisher',
  poliwag: 'kite_skirmisher',
  electabuzz: 'kite_skirmisher',
  magmar: 'kite_skirmisher',
  snorunt: 'kite_skirmisher',
  clefairy: 'kite_skirmisher',
  jigglypuff: 'kite_skirmisher',
  sylveon: 'kite_skirmisher',

  // Aerial swoopers
  pidgey: 'aerial_swooper',
  spearow: 'aerial_swooper',
  swablu: 'aerial_swooper',
  dratini: 'aerial_swooper',
};

const PROFILE_BY_BEHAVIOR: Record<EnemyMovementBehavior3D, EnemyMovementProfile3D> = {
  turret_sniper: {
    behavior: 'turret_sniper',
    minRange: 6.2,
    maxRange: 10.2,
    holdSec: 2.6,
    retreatSec: 1.1,
    postHitPauseSec: 0.4,
    moveSpeedMult: 0.85,
  },
  kite_skirmisher: {
    behavior: 'kite_skirmisher',
    minRange: 5.4,
    maxRange: 8.6,
    holdSec: 1.35,
    retreatSec: 1.15,
    postHitPauseSec: 0.35,
    moveSpeedMult: 1.0,
  },
  hit_and_run_striker: {
    behavior: 'hit_and_run_striker',
    minRange: 2.3,
    maxRange: 7.4,
    holdSec: 0.55,
    retreatSec: 1.55,
    postHitPauseSec: 0.48,
    moveSpeedMult: 1.12,
  },
  heavy_juggernaut: {
    behavior: 'heavy_juggernaut',
    minRange: 2.9,
    maxRange: 4.4,
    holdSec: 1.75,
    retreatSec: 0.45,
    postHitPauseSec: 0.85,
    moveSpeedMult: 0.78,
  },
  ghost_blinker: {
    behavior: 'ghost_blinker',
    minRange: 5.8,
    maxRange: 9.4,
    holdSec: 2.1,
    retreatSec: 1.0,
    postHitPauseSec: 0.3,
    moveSpeedMult: 0.92,
    canBlink: true,
  },
  flank_ambusher: {
    behavior: 'flank_ambusher',
    minRange: 2.6,
    maxRange: 6.4,
    holdSec: 0.75,
    retreatSec: 1.25,
    postHitPauseSec: 0.4,
    moveSpeedMult: 1.06,
  },
  aerial_swooper: {
    behavior: 'aerial_swooper',
    minRange: 6.4,
    maxRange: 10.0,
    holdSec: 1.4,
    retreatSec: 1.5,
    postHitPauseSec: 0.35,
    moveSpeedMult: 1.08,
  },
  shell_guard: {
    behavior: 'shell_guard',
    minRange: 4.6,
    maxRange: 6.8,
    holdSec: 2.1,
    retreatSec: 0.9,
    postHitPauseSec: 0.55,
    moveSpeedMult: 0.84,
  },
};

export function resolveEnemyMovementProfile3D(
  species: SpeciesId,
  stage: 'baby' | 'teen' | 'adult',
  isAerial = false,
): EnemyMovementProfile3D {
  if (isAerial) return PROFILE_BY_BEHAVIOR.aerial_swooper;
  const override = BEHAVIOR_OVERRIDES[species];
  if (override) return PROFILE_BY_BEHAVIOR[override];

  const combatProf = resolveEnemyCombatProfile3D(species, stage);
  const el = SPECIES_CATALOG[species]?.element ?? 'normal';
  if (el === 'ghost' || el === 'psychic') return PROFILE_BY_BEHAVIOR.ghost_blinker;
  if (combatProf.archetype === 'lob_artillery') return PROFILE_BY_BEHAVIOR.turret_sniper;
  if (combatProf.archetype === 'ranged_barrage' || combatProf.archetype === 'telegraph_caster') {
    return el === 'grass' || el === 'water'
      ? PROFILE_BY_BEHAVIOR.turret_sniper
      : PROFILE_BY_BEHAVIOR.kite_skirmisher;
  }
  if (combatProf.archetype === 'heavy_ram') return PROFILE_BY_BEHAVIOR.heavy_juggernaut;
  if (combatProf.archetype === 'striker_lunge') return PROFILE_BY_BEHAVIOR.hit_and_run_striker;
  return PROFILE_BY_BEHAVIOR.flank_ambusher;
}

export interface EnemyMovementStepInput {
  profile: EnemyMovementProfile3D;
  phase: EnemyMovePhase3D;
  phaseTimer: number;
  dx: number;
  dz: number;
  dist: number;
  speed: number;
  entityId: number;
  dt: number;
  /** Optional flight mode for aerial species */
  flightMode?: 'soar_hover' | 'swoop_dive' | 'ground_skirmish';
}

export interface EnemyMovementStepOutput {
  vx: number;
  vz: number;
  nextPhase: EnemyMovePhase3D;
  nextPhaseTimer: number;
  /** True if this frame should trigger a ghost/psychic blink-teleport to a new flank! */
  shouldBlink?: boolean;
}

/**
 * Pure per-tick species-authentic movement stepper.
 * Eliminates monotonous player-circling by alternating purposeful standing/casting,
 * hit-and-run retreats, flank arcs, heavy bracing, and ghost/psychic blinks!
 */
export function stepEnemyCombatMovement3D(input: EnemyMovementStepInput): EnemyMovementStepOutput {
  const { profile, dx, dz, dist, speed, entityId, dt, flightMode } = input;
  const safeDist = Math.max(0.001, dist);
  const nx = dx / safeDist;
  const nz = dz / safeDist;
  // Sideways unit vector
  const sideSign = entityId % 2 === 0 ? 1 : -1;
  const sx = -nz * sideSign;
  const sz = nx * sideSign;
  const effSpd = speed * profile.moveSpeedMult;

  let phase: EnemyMovePhase3D = input.phase;
  let timer = input.phaseTimer - dt;

  // 1. Post-hit dramatic pause (stands still briefly after striking, then kicks into retreat!)
  if (phase === 'post_hit_pause') {
    if (timer <= 0) {
      if (profile.behavior === 'hit_and_run_striker' || profile.behavior === 'flank_ambusher') {
        return { vx: 0, vz: 0, nextPhase: 'retreat_backstep', nextPhaseTimer: profile.retreatSec };
      }
      return { vx: 0, vz: 0, nextPhase: 'hold_cast', nextPhaseTimer: profile.holdSec };
    }
    return { vx: 0, vz: 0, nextPhase: 'post_hit_pause', nextPhaseTimer: timer };
  }

  // 2. Active retreat / backstep away from target (used by hit-and-run strikers & rushed snipers!)
  if (phase === 'retreat_backstep') {
    const awaySpd = effSpd * (profile.behavior === 'hit_and_run_striker' ? 1.18 : 0.85);
    const vx = (-nx * 0.88 + sx * 0.28) * awaySpd;
    const vz = (-nz * 0.88 + sz * 0.28) * awaySpd;
    if (timer <= 0 || dist >= profile.maxRange) {
      return { vx: 0, vz: 0, nextPhase: 'hold_cast', nextPhaseTimer: profile.holdSec * 0.85 };
    }
    return { vx, vz, nextPhase: 'retreat_backstep', nextPhaseTimer: timer };
  }

  // 3. Heavy Juggernaut: marches straight in, plants feet & braces when in range — NEVER circles!
  if (profile.behavior === 'heavy_juggernaut') {
    if (dist > profile.maxRange) {
      return { vx: nx * effSpd, vz: nz * effSpd, nextPhase: 'advance', nextPhaseTimer: 0.6 };
    }
    if (dist > profile.minRange && phase !== 'hold_cast') {
      return { vx: nx * effSpd * 0.55, vz: nz * effSpd * 0.55, nextPhase: 'advance', nextPhaseTimer: 0.5 };
    }
    if (timer <= 0) {
      return { vx: 0, vz: 0, nextPhase: 'hold_cast', nextPhaseTimer: profile.holdSec };
    }
    return { vx: 0, vz: 0, nextPhase: 'hold_cast', nextPhaseTimer: timer };
  }

  // 4. Turret Sniper & Shell Guard: walks into sweet spot, then STOPS STILL to fire; backs away only if rushed!
  if (profile.behavior === 'turret_sniper' || profile.behavior === 'shell_guard') {
    if (dist < profile.minRange * 0.74) {
      return {
        vx: -nx * effSpd * 0.78,
        vz: -nz * effSpd * 0.78,
        nextPhase: 'retreat_backstep',
        nextPhaseTimer: profile.retreatSec,
      };
    }
    if (dist > profile.maxRange) {
      return { vx: nx * effSpd, vz: nz * effSpd, nextPhase: 'advance', nextPhaseTimer: 0.6 };
    }
    if (phase === 'reposition') {
      if (timer <= 0) {
        return { vx: 0, vz: 0, nextPhase: 'hold_cast', nextPhaseTimer: profile.holdSec };
      }
      return { vx: sx * effSpd * 0.42, vz: sz * effSpd * 0.42, nextPhase: 'reposition', nextPhaseTimer: timer };
    }
    if (timer <= 0) {
      // Brief small step reposition only ~35% of the time, otherwise stays planted!
      const shouldStep = ((entityId + Math.floor(dist * 10)) % 3) === 0;
      return {
        vx: 0,
        vz: 0,
        nextPhase: shouldStep ? 'reposition' : 'hold_cast',
        nextPhaseTimer: shouldStep ? 0.85 : profile.holdSec,
      };
    }
    return { vx: 0, vz: 0, nextPhase: 'hold_cast', nextPhaseTimer: timer };
  }

  // 5. Ghost / Psychic Blinker: floats calmly at range, occasionally blinks to a fresh flank!
  if (profile.behavior === 'ghost_blinker') {
    if (dist < profile.minRange * 0.72) {
      return {
        vx: -nx * effSpd * 0.85,
        vz: -nz * effSpd * 0.85,
        nextPhase: 'retreat_backstep',
        nextPhaseTimer: 0.85,
        shouldBlink: timer <= 0,
      };
    }
    if (dist > profile.maxRange + 1.5) {
      return { vx: nx * effSpd * 0.9, vz: nz * effSpd * 0.9, nextPhase: 'advance', nextPhaseTimer: 0.6 };
    }
    if (timer <= 0) {
      return {
        vx: 0,
        vz: 0,
        nextPhase: 'hold_cast',
        nextPhaseTimer: profile.holdSec + 1.2,
        shouldBlink: true,
      };
    }
    // Gentle drift (very slow, mostly hovering in place rather than circling!)
    return { vx: sx * effSpd * 0.16, vz: sz * effSpd * 0.16, nextPhase: 'hold_cast', nextPhaseTimer: timer };
  }

  // 6. Kite Skirmisher: pause to fire -> short lateral weave -> backpedal if too close
  if (profile.behavior === 'kite_skirmisher') {
    if (dist < profile.minRange * 0.78) {
      return {
        vx: (-nx * 0.82 + sx * 0.38) * effSpd * 0.92,
        vz: (-nz * 0.82 + sz * 0.38) * effSpd * 0.92,
        nextPhase: 'retreat_backstep',
        nextPhaseTimer: profile.retreatSec,
      };
    }
    if (dist > profile.maxRange) {
      return { vx: nx * effSpd, vz: nz * effSpd, nextPhase: 'advance', nextPhaseTimer: 0.5 };
    }
    if (phase === 'hold_cast') {
      if (timer <= 0) {
        return { vx: sx * effSpd * 0.58, vz: sz * effSpd * 0.58, nextPhase: 'reposition', nextPhaseTimer: 1.05 };
      }
      return { vx: 0, vz: 0, nextPhase: 'hold_cast', nextPhaseTimer: timer };
    }
    if (timer <= 0) {
      return { vx: 0, vz: 0, nextPhase: 'hold_cast', nextPhaseTimer: profile.holdSec };
    }
    return { vx: sx * effSpd * 0.52, vz: sz * effSpd * 0.52, nextPhase: 'reposition', nextPhaseTimer: timer };
  }

  // 7. Aerial Swooper: high hover glides wide, swoop_dive plunges in, then pulls away!
  if (profile.behavior === 'aerial_swooper') {
    if (flightMode === 'swoop_dive') {
      if (dist <= 3.0) {
        return { vx: -nx * effSpd * 1.1, vz: -nz * effSpd * 1.1, nextPhase: 'retreat_backstep', nextPhaseTimer: 1.4 };
      }
      return { vx: nx * effSpd * 1.15, vz: nz * effSpd * 1.15, nextPhase: 'advance', nextPhaseTimer: 0.4 };
    }
    if (dist < profile.minRange * 0.8) {
      return { vx: -nx * effSpd * 0.85, vz: -nz * effSpd * 0.85, nextPhase: 'retreat_backstep', nextPhaseTimer: 1.1 };
    }
    if (dist > profile.maxRange) {
      return { vx: nx * effSpd * 0.95, vz: nz * effSpd * 0.95, nextPhase: 'advance', nextPhaseTimer: 0.5 };
    }
    // Calm wide glide with intermittent hover pauses
    if (phase === 'hold_cast' && timer > 0) {
      return { vx: 0, vz: 0, nextPhase: 'hold_cast', nextPhaseTimer: timer };
    }
    if (timer <= 0) {
      return {
        vx: 0,
        vz: 0,
        nextPhase: phase === 'hold_cast' ? 'reposition' : 'hold_cast',
        nextPhaseTimer: phase === 'hold_cast' ? 1.4 : 1.2,
      };
    }
    return { vx: sx * effSpd * 0.56, vz: sz * effSpd * 0.56, nextPhase: 'reposition', nextPhaseTimer: timer };
  }

  // 8. Hit-and-Run Striker & Flank Ambusher:
  // Approach (curved flank arc for ambushers, brisk stalk for strikers) -> close strike -> pause -> leap back out!
  if (dist <= profile.minRange) {
    return {
      vx: 0,
      vz: 0,
      nextPhase: 'post_hit_pause',
      nextPhaseTimer: profile.postHitPauseSec,
    };
  }
  const flankWeight = profile.behavior === 'flank_ambusher' && dist > 3.8 ? 0.52 : 0.14;
  const fwdWeight = Math.sqrt(Math.max(0.1, 1 - flankWeight * flankWeight));
  return {
    vx: (nx * fwdWeight + sx * flankWeight) * effSpd,
    vz: (nz * fwdWeight + sz * flankWeight) * effSpd,
    nextPhase: profile.behavior === 'flank_ambusher' ? 'flank_arc' : 'advance',
    nextPhaseTimer: Math.max(0.25, timer),
  };
}

export interface SeparationEntity {
  id: number;
  x: number;
  z: number;
  radius: number;
  hp: number;
  knockedOut?: boolean;
  isTrainer?: boolean;
}

/**
 * Computes soft Boids crowd-separation push so enemies NEVER stack into one giant overlapping ball!
 */
export function computeEnemySeparation3D(
  self: SeparationEntity,
  neighbors: SeparationEntity[],
  targetX: number,
  targetZ: number,
  isDashing = false,
): { sepX: number; sepZ: number } {
  let sepX = 0;
  let sepZ = 0;
  for (const other of neighbors) {
    if (other.id === self.id || other.hp <= 0 || other.knockedOut) continue;
    const dx = self.x - other.x;
    const dz = self.z - other.z;
    const minSep = self.radius + other.radius + 1.15;
    const dSq = dx * dx + dz * dz;
    if (dSq < minSep * minSep) {
      const d = Math.sqrt(dSq);
      const push = (minSep - d) / Math.max(0.2, minSep);
      if (d > 0.01) {
        sepX += (dx / d) * push * 3.8;
        sepZ += (dz / d) * push * 3.8;
      } else {
        const ang = ((self.id * 1.618) % 1) * Math.PI * 2;
        sepX += Math.cos(ang) * 2.5;
        sepZ += Math.sin(ang) * 2.5;
      }
    }
  }
  // Personal-space buffer from player/target unless actively in a lunge dash
  if (!isDashing) {
    const tdx = self.x - targetX;
    const tdz = self.z - targetZ;
    const td = Math.hypot(tdx, tdz);
    const minTargetBuf = self.radius + 1.35;
    if (td < minTargetBuf && td > 0.01) {
      const push = (minTargetBuf - td) / minTargetBuf;
      sepX += (tdx / td) * push * 4.4;
      sepZ += (tdz / td) * push * 4.4;
    }
  }
  // Clamp max separation speed so movement stays smooth and natural
  const mag = Math.hypot(sepX, sepZ);
  if (mag > 6.5) {
    sepX = (sepX / mag) * 6.5;
    sepZ = (sepZ / mag) * 6.5;
  }
  return { sepX, sepZ };
}

export type IdleMovementStyle3D = 'still_rest' | 'intermittent_stroll' | 'sky_glide';
export type TrainerIdleStyle3D = 'stand_calm' | 'intermittent_patrol';

const SEDENTARY_IDLE_SPECIES = new Set<SpeciesId>([
  'munchlax',
  'slowpoke',
  'shellder',
  'geodude',
  'onix',
  'abra',
  'psyduck',
  'chansey',
  'oddish',
  'bellsprout',
  'bulbasaur',
  'wooloo',
  'togepi',
  'koffing',
  'grimer',
  'bronzor',
  'tangela',
  'lickitung',
  'lapras',
  'snover',
  'ralts',
  'clefairy',
  'jigglypuff',
]);

/** Species-authentic idle movement temperament: sedentary species rest calmly instead of pacing nonstop! */
export function resolveIdleMovementStyle3D(species: SpeciesId, isAerial = false): IdleMovementStyle3D {
  if (isAerial) return 'sky_glide';
  if (SEDENTARY_IDLE_SPECIES.has(species)) return 'still_rest';
  return 'intermittent_stroll';
}

const CALM_STANDING_TRAINER_RE = /(垂钓者|野餐少女|超能力者|小刚|莉佳|娜姿|夏伯|冠军|坂木|赤焰松|赤日)/;

/** Wild trainer idle posture matching character lore (anglers/picnickers/champions/slacking grunts stand calmly!). */
export function resolveWildTrainerIdleStyle3D(
  trainerName: string | undefined,
  faction: 'rocket' | 'friendly' | undefined,
  mood: 'aggressive' | 'slacking' | undefined,
): TrainerIdleStyle3D {
  if (faction === 'rocket' && mood === 'slacking') return 'stand_calm';
  if (trainerName && CALM_STANDING_TRAINER_RE.test(trainerName)) return 'stand_calm';
  return 'intermittent_patrol';
}

/**
 * Returns true if an interactive Pokémon or wild trainer should stop moving and politely face the player
 * so the player can easily interact via Tab+E without chasing a moving target!
 */
export function shouldPauseForPlayerInteraction3D(params: {
  isInteractive: boolean;
  distToPlayer: number;
}): boolean {
  return params.isInteractive && params.distToPlayer <= 6.2;
}

/** Natural intermittent walk/pause rhythm (walks ~3.0s, pauses calmly ~3.5s instead of nonstop mechanical looping). */
export function isIntermittentStrollMoving3D(animTime: number, entityId: number): boolean {
  const cycle = (animTime + (entityId % 11) * 0.9) % 6.5;
  return cycle < 3.0;
}

// ==================== RANDOMIZED SAFE-ZONE BOUNDARY REACTIONS ====================
/**
 * Organic, per-Pokémon randomized reactions when the player enters a Safe Camp / Town / Sanctuary Aura / Duel Clear-Zone.
 * Prevents robotic "every enemy instantly runs 180° away on the same frame"!
 */
export type SafeZoneReactionKind3D =
  | 'stare_outside'    // Stubbornly waits outside the boundary staring at the player
  | 'impatient_linger' // Waits a random few seconds outside, loses patience, then drifts away
  | 'hop_and_scurry'   // Looks at player, does 2-3 lively hops, then scurries off
  | 'curious_tilt'     // Curious playful watching from just outside before wandering off
  | 'taunt_pace'       // Paces back-and-forth along the outer edge daring the player to step out
  | 'skittish_bolt';   // Brief startled pause (staggered), then bolts away

export interface SafeZoneReactionState3D {
  kind: SafeZoneReactionKind3D;
  zoneKind: 'safe_camp' | 'town' | 'sanctuary' | 'trainer_duel';
  zoneCenterX: number;
  zoneCenterZ: number;
  zoneRadius: number;
  phase: 'react_delay' | 'linger' | 'hop' | 'leave';
  timer: number;
  hopsRemaining: number;
  hopAnim: number;
  paceDir: 1 | -1;
  paceFlipTimer: number;
  standOffset: number;
  leaveAngle: number;
  leaveSpeedMult: number;
  announced?: boolean;
}

const TIMID_SPECIES_SET = new Set<string>([
  'abra', 'caterpie', 'weedle', 'magikarp', 'pidgey', 'ralts', 'togepi', 'wooloo', 'skitty',
]);

const CURIOUS_SPECIES_SET = new Set<string>([
  'pikachu', 'eevee', 'bulbasaur', 'charmander', 'squirtle', 'jigglypuff', 'clefairy', 'psyduck', 'mew', 'marill',
]);

const PROUD_AGGRESSIVE_SPECIES_SET = new Set<string>([
  'mankey', 'ekans', 'houndour', 'growlithe', 'scyther', 'sneasel', 'gible', 'bagon', 'larvitar', 'absol', 'zubat',
]);

export function rollSafeZoneReaction3D(opts: {
  species: SpeciesId;
  temperament?: 'docile' | 'territorial' | 'aggressive';
  nature?: NatureId;
  zoneKind: 'safe_camp' | 'town' | 'sanctuary' | 'trainer_duel';
  zoneCenterX: number;
  zoneCenterZ: number;
  zoneRadius: number;
  enemyX: number;
  enemyZ: number;
  rng?: () => number;
}): SafeZoneReactionState3D {
  const rng = opts.rng ?? Math.random;
  const weights: Record<SafeZoneReactionKind3D, number> = {
    stare_outside: 24,
    impatient_linger: 24,
    hop_and_scurry: 22,
    curious_tilt: 12,
    taunt_pace: 11,
    skittish_bolt: 7,
  };

  // Blend authentic Pokémon Nature bias directly into safe-zone reaction weights!
  if (opts.nature) {
    const bias = resolveNatureBehavior3D(opts.nature).safeZoneWeightBias;
    for (const [k, delta] of Object.entries(bias) as [SafeZoneReactionKind3D, number][]) {
      weights[k] = Math.max(2, weights[k] + delta);
    }
  }

  // Personality & species nuances while keeping strong genuine variety!
  if (TIMID_SPECIES_SET.has(opts.species)) {
    weights.skittish_bolt += 16;
    weights.hop_and_scurry += 12;
    weights.taunt_pace = Math.max(2, weights.taunt_pace - 8);
  } else if (CURIOUS_SPECIES_SET.has(opts.species) || opts.temperament === 'docile') {
    weights.curious_tilt += 18;
    weights.hop_and_scurry += 10;
    weights.stare_outside += 4;
  } else if (PROUD_AGGRESSIVE_SPECIES_SET.has(opts.species) || opts.temperament === 'aggressive') {
    weights.stare_outside += 14;
    weights.taunt_pace += 14;
    weights.skittish_bolt = Math.max(2, weights.skittish_bolt - 4);
  }

  if (opts.zoneKind === 'sanctuary') {
    // Sanctuary calming aura gently encourages wandering off, yet still staggered & playful!
    weights.stare_outside = Math.round(weights.stare_outside * 0.55);
    weights.taunt_pace = Math.round(weights.taunt_pace * 0.45);
    weights.curious_tilt += 10;
    weights.hop_and_scurry += 12;
    weights.impatient_linger += 10;
  } else if (opts.zoneKind === 'trainer_duel') {
    // Respect honorable duels: most yield cleanly (staggered), a few spectate outside the ring!
    weights.stare_outside = 14;
    weights.curious_tilt = 14;
    weights.taunt_pace = 4;
    weights.impatient_linger = 20;
    weights.hop_and_scurry = 26;
    weights.skittish_bolt = 22;
  }

  const entries = Object.entries(weights) as [SafeZoneReactionKind3D, number][];
  const total = entries.reduce((acc, [, w]) => acc + w, 0);
  let pick = rng() * total;
  let kind: SafeZoneReactionKind3D = 'impatient_linger';
  for (const [k, w] of entries) {
    pick -= w;
    if (pick <= 0) {
      kind = k;
      break;
    }
  }

  const outAng = Math.atan2(opts.enemyZ - opts.zoneCenterZ, opts.enemyX - opts.zoneCenterX);
  const leaveAngle = outAng + (rng() - 0.5) * 1.15;
  const reactDelay = 0.22 + rng() * 0.85;
  const standOffset = 0.9 + rng() * 2.4;
  const paceDir: 1 | -1 = rng() < 0.5 ? 1 : -1;

  return {
    kind,
    zoneKind: opts.zoneKind,
    zoneCenterX: opts.zoneCenterX,
    zoneCenterZ: opts.zoneCenterZ,
    zoneRadius: opts.zoneRadius,
    phase: 'react_delay',
    timer: reactDelay,
    hopsRemaining: kind === 'hop_and_scurry' ? (rng() < 0.65 ? 2 : 3) : 0,
    hopAnim: 0,
    paceDir,
    paceFlipTimer: 1.8 + rng() * 1.6,
    standOffset,
    leaveAngle,
    leaveSpeedMult:
      kind === 'skittish_bolt'
        ? 1.08 + rng() * 0.24
        : kind === 'hop_and_scurry'
          ? 0.92 + rng() * 0.22
          : 0.58 + rng() * 0.28,
    announced: false,
  };
}

export interface SafeZoneStepOutput3D {
  vx: number;
  vz: number;
  facePlayer: boolean;
  hopHeight: number;
  bubbleText?: string;
  bubbleColor?: string;
  done: boolean;
  shouldClearAggro: boolean;
}

export function stepSafeZoneReaction3D(opts: {
  state: SafeZoneReactionState3D;
  enemyX: number;
  enemyZ: number;
  playerX: number;
  playerZ: number;
  speed: number;
  dt: number;
  rng?: () => number;
}): SafeZoneStepOutput3D {
  const { state, enemyX, enemyZ, speed, dt } = opts;
  const rng = opts.rng ?? Math.random;
  const rx = enemyX - state.zoneCenterX;
  const rz = enemyZ - state.zoneCenterZ;
  const distFromCenter = Math.hypot(rx, rz) || 0.001;
  const outX = rx / distFromCenter;
  const outZ = rz / distFromCenter;
  const targetMinR = state.zoneRadius + state.standOffset;

  let vx = 0;
  let vz = 0;
  let facePlayer = true;
  let hopHeight = 0;
  let bubbleText: string | undefined;
  let bubbleColor: string | undefined;

  // Softly step outside the safe-zone perimeter if currently inside it (no instant teleport snap!)
  const insideMargin = distFromCenter < targetMinR - 0.15;
  if (insideMargin && state.phase !== 'leave') {
    const pushSpd = Math.max(2.2, speed * 0.85);
    vx = outX * pushSpd;
    vz = outZ * pushSpd;
  }

  if (state.phase === 'react_delay') {
    state.timer -= dt;
    if (state.timer <= 0) {
      if (state.kind === 'skittish_bolt') {
        state.phase = 'leave';
        state.timer = 2.6 + rng() * 1.5;
        if (!state.announced) {
          state.announced = true;
          bubbleText = '💦 溜了!';
          bubbleColor = '#74c0fc';
        }
      } else if (state.kind === 'hop_and_scurry') {
        state.phase = 'linger';
        state.timer = 0.85 + rng() * 1.2;
      } else if (state.kind === 'stare_outside') {
        state.phase = 'linger';
        state.timer = 15 + rng() * 16;
        if (!state.announced && rng() < 0.65) {
          state.announced = true;
          bubbleText = state.zoneKind === 'trainer_duel' ? '👀 围观中' : '👀 死死盯着';
          bubbleColor = '#ffe066';
        }
      } else if (state.kind === 'impatient_linger') {
        state.phase = 'linger';
        state.timer = 3.2 + rng() * 5.2;
      } else if (state.kind === 'curious_tilt') {
        state.phase = 'linger';
        state.timer = 5.0 + rng() * 6.0;
        if (!state.announced && rng() < 0.7) {
          state.announced = true;
          bubbleText = '❓ 歪头张望';
          bubbleColor = '#69db7c';
        }
      } else {
        // taunt_pace
        state.phase = 'linger';
        state.timer = 7.0 + rng() * 8.0;
        if (!state.announced && rng() < 0.65) {
          state.announced = true;
          bubbleText = '💢 徘徊挑衅';
          bubbleColor = '#ffa94d';
        }
      }
    }
    return { vx, vz, facePlayer: true, hopHeight: 0, bubbleText, bubbleColor, done: false, shouldClearAggro: false };
  }

  if (state.phase === 'linger') {
    state.timer -= dt;
    if (!insideMargin) {
      // Tangential axis around zone perimeter
      const tanX = -outZ * state.paceDir;
      const tanZ = outX * state.paceDir;
      if (state.kind === 'taunt_pace') {
        state.paceFlipTimer -= dt;
        if (state.paceFlipTimer <= 0) {
          state.paceDir = state.paceDir === 1 ? -1 : 1;
          state.paceFlipTimer = 1.6 + rng() * 1.8;
        }
        vx = tanX * speed * 0.52;
        vz = tanZ * speed * 0.52;
        hopHeight = Math.abs(Math.sin(state.timer * 4.2)) * 0.14;
      } else if (state.kind === 'impatient_linger') {
        state.paceFlipTimer -= dt;
        if (state.paceFlipTimer <= 0) {
          state.paceDir = state.paceDir === 1 ? -1 : 1;
          state.paceFlipTimer = 1.2 + rng() * 1.4;
        }
        vx = tanX * speed * 0.24;
        vz = tanZ * speed * 0.24;
      } else if (state.kind === 'curious_tilt') {
        // Mostly stands & gently bobs curiously
        hopHeight = Math.max(0, Math.sin(state.timer * 3.4)) * 0.08;
      }
      // stare_outside & hop_and_scurry linger stand still staring at the player!
    }

    if (state.timer <= 0) {
      if (state.kind === 'hop_and_scurry') {
        state.phase = 'hop';
        state.hopAnim = 0;
        if (!state.announced) {
          state.announced = true;
          bubbleText = '💨 蹦两下溜了!';
          bubbleColor = '#ffd43b';
        }
      } else {
        state.phase = 'leave';
        state.timer = 2.5 + rng() * 2.0;
        if (state.kind === 'impatient_linger' && !state.announced && rng() < 0.7) {
          state.announced = true;
          bubbleText = '😤 懒得等了';
          bubbleColor = '#adb5bd';
        }
      }
    }
    return { vx, vz, facePlayer, hopHeight, bubbleText, bubbleColor, done: false, shouldClearAggro: false };
  }

  if (state.phase === 'hop') {
    // Perform 2-3 distinct lively hops in place while facing the player, then scurry away!
    state.hopAnim += dt * 3.4;
    hopHeight = Math.abs(Math.sin(Math.min(1, state.hopAnim) * Math.PI)) * 0.64;
    if (state.hopAnim >= 1) {
      state.hopAnim = 0;
      state.hopsRemaining -= 1;
      if (state.hopsRemaining <= 0) {
        state.phase = 'leave';
        state.timer = 2.6 + rng() * 1.6;
      }
    }
    return { vx, vz, facePlayer: true, hopHeight, bubbleText, bubbleColor, done: false, shouldClearAggro: false };
  }

  // phase === 'leave': turn away and stroll/scurry out at individualized speed!
  state.timer -= dt;
  facePlayer = false;
  const leaveSpd = Math.max(2.1, speed * state.leaveSpeedMult);
  vx = Math.cos(state.leaveAngle) * leaveSpd;
  vz = Math.sin(state.leaveAngle) * leaveSpd;
  const done = state.timer <= 0;
  return {
    vx,
    vz,
    facePlayer,
    hopHeight: 0,
    bubbleText,
    bubbleColor,
    done,
    shouldClearAggro: true,
  };
}
