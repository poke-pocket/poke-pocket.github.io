import React from 'react';
import * as THREE from 'three';
import type { AppLang } from '../../data/i18n';
import type { MetaProgressState } from '../../data/metaProgression';
import type { Pmd8DirSheet3D } from '../../data/pmdSprites3D';
import type { LiveRunTacticsBridge, PokemonCombatRole, PokemonType18, SafeZone3D, SurvivorSkillId } from '../../data/survivorsTactics';
import type { ElementalPrimeState, PledgeFieldKind, TacticalHazardKind } from '../../data/combatEnhancements3D';
import type { DynamicLevelChoice, SkillUpgradeState } from '../../data/runSkillUpgrades3D';
import type { KoExitStyle } from '../../data/koEffects3D';
import type { EnemyLungeStyle, EnemyTelegraphKind } from '../../data/enemyCombatProfiles3D';
import type { AnimatedSpriteSheet3D, BiomeId } from '../../data/worldTextures3D';
import type { AccessoryId, FoodId, GachaBoxId, GamePrefs, GameSave, LcdMode, PetRecord, PetSkinId, RoomThemeId, SpeciesId, TrainerProfile } from '../../types/pet';
import type { GachaOutcome, GachaTenOutcome, SurvivorsResultPayload } from '../../utils/petEngine';
import type { WorldMapData } from '../WorldMapHud';
import { createFloraSilhouetteShadowMesh3D } from '../../world3d/dynamicSpriteShadow3D';

// Shared bottom-anchored unit quad (y: 0 -> 1) so EVERY standing character, Pokémon, tree & flora prop
// stands upright as a cylindrical Y-billboard with authentic 3D top-down foreshortening (压缩感) and feet locked to the ground!
export const UPRIGHT_QUAD_GEO = (() => {
  const g = new THREE.PlaneGeometry(1, 1);
  g.translate(0, 0.5, 0);
  return g;
})();
export const UNIT_SHADOW_GEO = new THREE.CircleGeometry(1, 14);
export const SHARED_TREE_SHADOW_MAT = new THREE.MeshBasicMaterial({
  color: 0x0e1c10,
  transparent: true,
  opacity: 0.36,
});
export const SHARED_ENTITY_SHADOW_MAT = new THREE.MeshBasicMaterial({
  color: 0x101c12,
  transparent: true,
  opacity: 0.45,
});
export const MAX_CAM_PITCH = 1.48; // ~84.8° (near top-down, strictly < 90° so view compresses naturally without flipping!)
export const BILLBOARD_PITCH_TILT = 0.18; // Gentle 18% tilt so 85° top-down yields crisp ~65% vertical compression without disappearing!

export type MonsterQuality = 'normal' | 'uncommon' | 'elite' | 'epic';
export const MONSTER_QUALITY_META: Record<
  MonsterQuality,
  { label: string; color: string; hex: number; hpMult: number; dmgMult: number; scaleMult: number; lootMult: number }
> = {
  normal: { label: '', color: '#ffffff', hex: 0xffffff, hpMult: 1.0, dmgMult: 1.0, scaleMult: 1.0, lootMult: 1.0 },
  uncommon: { label: '精良', color: '#51cf66', hex: 0x51cf66, hpMult: 1.75, dmgMult: 1.25, scaleMult: 1.12, lootMult: 1.4 },
  elite: { label: '稀有', color: '#748ffc', hex: 0x748ffc, hpMult: 3.1, dmgMult: 1.5, scaleMult: 1.24, lootMult: 2.0 },
  epic: { label: '史诗', color: '#ffd43b', hex: 0xffd43b, hpMult: 5.2, dmgMult: 1.85, scaleMult: 1.38, lootMult: 3.2 },
};

export function rollMonsterQuality(elapsedSec: number): MonsterQuality {
  const r = Math.random();
  // Keep Epic (0.4%->2.5%) & Elite (2.5%->7.5%) genuinely special instead of flooding the screen!
  const epicChance = Math.min(0.025, 0.004 + elapsedSec * 0.00004);
  const eliteChance = Math.min(0.075, 0.025 + elapsedSec * 0.00012);
  const uncommonChance = 0.14;
  if (r < epicChance) return 'epic';
  if (r < epicChance + eliteChance) return 'elite';
  if (r < epicChance + eliteChance + uncommonChance) return 'uncommon';
  return 'normal';
}

export interface Survivors3DArenaProps {
  save: GameSave;
  pet: PetRecord;
  analogVecRef: React.MutableRefObject<{ x: number; y: number }>;
  externalPaused?: boolean;
  onFinish: (petId: string, payload: SurvivorsResultPayload, returnToRoom?: boolean) => void;
  onHealParty: () => void;
  onSpendCoinsInRun: (cost: number) => boolean;
  onCaptureBoss?: (species: SpeciesId, level: number, skin?: PetSkinId, isAlpha?: boolean) => void;
  onShowCaptureInHandheld?: (
    info: import('../../types/pet').CaptureRevealPayload,
    onClosed?: () => void,
  ) => void;
  onSyncWorldMapData?: (data: WorldMapData | null) => void;
  onOpenPokemonManager: (subMode?: LcdMode, fromBattle?: boolean, focusPetId?: string) => void;
  onSyncTacticsBridge?: (bridge: LiveRunTacticsBridge | null) => void;
  onUpdateProfile?: (patch: Partial<TrainerProfile>) => void;
  onUpdatePrefs?: (patch: Partial<GamePrefs>) => void;
  onUpdateMeta?: (updater: (prev: MetaProgressState) => MetaProgressState, coinDelta?: number) => void;
  onBuyFood?: (foodId: FoodId) => void;
  onBuyAccessory?: (id: AccessoryId) => void;
  onBuyPokeball?: (roomId: RoomThemeId) => void;
  onPullGacha?: (boxId: GachaBoxId) => GachaOutcome;
  onPullGachaTen?: (boxId: GachaBoxId) => GachaTenOutcome;
  onUpdatePetConfig?: (
    petId: string,
    patch: {
      skin?: PetSkinId;
      skinCost?: number;
      unlockSkin?: string;
      preferredAwakeningForm?: string;
    },
  ) => boolean;
  onBackLayerActiveChange?: (active: boolean) => void;
  onRegisterBackHandler?: (handler: (() => boolean) | null) => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  onToggleBgm?: () => void;
}

export interface ActiveFollower {
  id: string;
  sourcePetId?: string;
  species: SpeciesId;
  name: string;
  stage: 'baby' | 'teen' | 'adult';
  level: number;
  skin?: PetSkinId;
  role: PokemonCombatRole;
  hp: number;
  maxHp: number;
  invuln: number;
  hitFlash: number;
  fainted: boolean;
  reviveTimer: number;
  tauntCd: number;
  shieldTimer?: number;
  tauntRing?: THREE.Mesh;
  skills: SurvivorSkillId[];
  /** Skills actually unlocked during this run (starter + level-up rewards); restricts Tactics pool in Random Adventure */
  unlockedSkills: SurvivorSkillId[];
  skillUpgrades: Partial<Record<SurvivorSkillId, SkillUpgradeState>>;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  wanderX: number;
  wanderZ: number;
  wanderTimer: number;
  castAnim: number;
  castHex?: number;
  lastCalloutAt?: number;
  castLungeX?: number;
  castLungeZ?: number;
  animTime: number;
  animSheet?: AnimatedSpriteSheet3D;
  backAnimSheet?: AnimatedSpriteSheet3D;
  pmdSheet?: Pmd8DirSheet3D;
  faceX?: number;
  faceZ?: number;
  damageDealt: number;
  kills: number;
  casts: number;
  cds: number[];
  orbitAngle: number;
  facingLeft: boolean;
  dashTimer?: number;
  dashCd?: number;
  dashVx?: number;
  dashVz?: number;
  dashHitIds?: Set<number>;
  /** Brief invulnerable tactical-whistle sprint back to trainer */
  evadeTimer?: number;
  evadeSlotAng?: number;
  /** Follower status ailments (cured by Heal Bell, Lum Berry cure, Nurse Joy, or Healer ability!) */
  burnTimer?: number;
  burnTick?: number;
  poisonTimer?: number;
  poisonTick?: number;
  paralyzeTimer?: number;
  sleepTimer?: number;
  /** Cooldown for periodic signature ability auras (Healer / Intimidate) */
  abilityCd?: number;
  /** Individual cooldown for per-Pokémon dock quick-command / weather icon button */
  manualCmdCd?: number;
  /** Authentic Pokémon Nature driving real-time 3D movement, spacing, quirks & combat flair */
  nature?: import('../../types/pet').NatureId;
  natureQuirkCd?: number;
  natureQuirkAnim?: number;
  flyAlt?: number;
  sprite?: THREE.Mesh;
  shadow?: THREE.Mesh;
  leafMeshes?: THREE.Sprite[];
  /** True if this companion was captured as a towering Alpha wild Pokémon */
  isAlpha?: boolean;
  /** User-selected preferred awakening formKey (Mega X/Y, G-Max, Terastal, etc.) */
  preferredAwakeningForm?: string;
  /** Partner Bond level (1..10) synced from PetRecord for authentic Awakening gating */
  bondLevel?: number;
  /** Live battle transformation (Mega Evolution / Primal / Battle Bond / Gigantamax / Terastal) */
  awakeningForm?: import('../../data/awakeningForms').AwakeningFormDef | null;
  /** Permanently unlocked form for the entire current run via Trainer Level-Up Draft Card */
  permanentAwakeningForm?: import('../../data/awakeningForms').AwakeningFormDef | null;
  /** Awakening Overclock stacks (+1..+3) drafted during the run */
  awakeningOverclockLv?: number;
  /** Cast counter used to trigger Mega Keystone Nova shockwaves */
  awakeningCastCounter?: number;
  /** Cooldown timer for Gigantamax periodic tremor stomp */
  gmaxStompCd?: number;
  /** Cooldown timer for owned Alpha intimidation slow pulse */
  alphaPresenceCd?: number;
  awakeningTimer?: number;
  awakeningTex?: THREE.Texture;
  awakeningCrown?: import('../../data/awakeningVfx3D').AwakeningCrownHandle3D;
  alphaCrown?: import('../../data/awakeningVfx3D').AwakeningCrownHandle3D;
}

export interface Enemy3D {
  id: number;
  x: number;
  y: number;
  z: number;
  hp: number;
  maxHp: number;
  speed: number;
  radius: number;
  species: SpeciesId;
  stage: 'baby' | 'teen' | 'adult';
  worldScale: number;
  quality: MonsterQuality;
  isShiny: boolean;
  isAlpha?: boolean;
  alphaCrown?: import('../../data/awakeningVfx3D').AwakeningCrownHandle3D;
  regionalSkin?: PetSkinId;
  isBoss: boolean;
  isTrainer: boolean;
  /** 'rocket' attacks on sight (unless slacking!); 'friendly' is peaceful until interacted via Tab+E and projects a clear duel zone! */
  trainerFaction?: 'rocket' | 'friendly';
  /** Villain organization display name (e.g. '火箭队' | '火岩队' | '水舰队' | '银河队') */
  trainerTeamLabel?: string;
  /** 'slacking' villains are burned-out corporate drones who complain via Tab+E instead of attacking on sight! */
  trainerMood?: 'aggressive' | 'slacking';
  trainerIsLeader?: boolean;
  /** True once a wild trainer has actively engaged in battle (Rocket triggers on sight; Friendly triggers via Tab+E) */
  trainerBattleActive?: boolean;
  /** Tracks whether a friendly or slacking wild trainer has already shared their one-time aid/supplies */
  trainerInteracted?: boolean;
  /** Defeated villain stays on the field temporarily so the player can interrogate/comfort/dismiss them via Tab+E! */
  trainerDefeatedStay?: boolean;
  trainerDefeatedTimer?: number;
  trainerDefeatedInteracted?: boolean;
  trainerSlackingSpokenCd?: number;
  trainerFriendlyChatQuote?: string;
  trainerFriendlyAidQuote?: string;
  isStreetDuel?: boolean;
  trainerSprite?: string;
  trainerName?: string;
  trainerWalkFrames?: Record<string, THREE.CanvasTexture>;
  /** Authentic NPC Trainer Pokémon squad queue & command state (trainers throw Poké Balls instead of firing orbs!) */
  trainerPartyQueue?: { species: SpeciesId; stage: 'baby' | 'teen' | 'adult' }[];
  trainerPartyTotal?: number;
  trainerMaxActive?: number;
  trainerSummonCd?: number;
  trainerPendingSummons?: number;
  trainerSummonedCount?: number;
  trainerUnitHp?: number;
  trainerUnitDmg?: number;
  trainerSendOutQuote?: string;
  trainerDefeatQuote?: string;
  trainerConceding?: boolean;
  /** Ownership metadata for Pokémon summoned by an NPC Trainer or Street Duelist */
  ownerTrainerId?: number;
  ownerTrainerName?: string;
  isTrainerPet?: boolean;
  shootCd: number;
  skillTelegraph?: {
    x: number;
    z: number;
    timer: number;
    dmg: number;
    radius: number;
    kind?: EnemyTelegraphKind;
    colorHex?: number;
  };
  /** Optional queued extra telegraphs for multi-strike Boss/Elite patterns */
  extraTelegraphs?: {
    x: number;
    z: number;
    timer: number;
    dmg: number;
    radius: number;
    kind: EnemyTelegraphKind;
    colorHex: number;
  }[];
  /** Species-authentic lunge / ram / dive-charge state (readable windup -> fast collision dash -> recovery!) */
  lungeState?: {
    phase: 'windup' | 'dash' | 'recover';
    timer: number;
    maxTimer: number;
    dirX: number;
    dirZ: number;
    speed: number;
    dmg: number;
    colorHex: number;
    style: EnemyLungeStyle;
    hitTrainer?: boolean;
    hitFollowerIds?: Set<string>;
    trailTick?: number;
  };
  slowTimer?: number;
  poisonTimer?: number;
  poisonTick?: number;
  paralyzeTimer?: number;
  burnTimer?: number;
  burnTick?: number;
  sleepTimer?: number;
  vulnerableTimer?: number;
  statusVfxTick?: number;
  forcedTargetId?: string;
  forcedTargetTimer?: number;
  hitFlash: number;
  hitFlashHex?: number;
  hitRecoilTilt?: number;
  kbVx?: number;
  kbVz?: number;
  dmg: number;
  hopPhase: number;
  animTime: number;
  animSheet?: AnimatedSpriteSheet3D;
  backAnimSheet?: AnimatedSpriteSheet3D;
  pmdSheet?: Pmd8DirSheet3D;
  faceX?: number;
  faceZ?: number;
  sprite?: THREE.Mesh;
  shadow?: THREE.Mesh;
  auraRing?: THREE.Mesh;
  shinyTimer?: number;
  knockedOut?: boolean;
  koTimer?: number;
  /** Authentic Pokémon Nature rolled per wild spawn to diversify aggro, speed, hop & safe-zone reaction */
  nature?: import('../../types/pet').NatureId;
  /** Organic per-Pokémon randomized boundary reaction when player enters a safe zone / town / sanctuary */
  safeZoneReaction?: import('../../data/enemyMovementAI3D').SafeZoneReactionState3D;
  beingCaptured?: boolean;
  bossPhase2?: boolean;
  attackCount?: number;
  temperament?: 'docile' | 'territorial' | 'aggressive';
  aggroed?: boolean;
  homeX?: number;
  homeZ?: number;
  isAquatic?: boolean;
  waterJumpTimer?: number;
  /** True when this Pokémon flies/levitates in 3D airspace with autonomous combat mode switching */
  isAerial?: boolean;
  flyAlt?: number;
  targetFlyAlt?: number;
  flightMode?: 'soar_hover' | 'swoop_dive' | 'ground_skirmish';
  flightModeTimer?: number;
  /** Peaceful interactive wild sanctuary Pokémon: non-hostile unless provoked via Tab+E, projects an aggro-clearing aura! */
  isSanctuaryFriendly?: boolean;
  sanctuaryHostile?: boolean;
  sanctuaryRadius?: number;
  sanctuaryInteracted?: boolean;
  sanctuaryPulseCd?: number;
  sanctuaryRingMesh?: THREE.Object3D;
  /** Temporary retreat state when dispelled by a sanctuary Pokémon or honorable trainer duel clear-zone */
  fleeTimer?: number;
  fleeFromX?: number;
  fleeFromZ?: number;
  /** Species-authentic combat movement state machine (prevents mindless circling!) */
  movePhase?: import('../../data/enemyMovementAI3D').EnemyMovePhase3D;
  movePhaseTimer?: number;
  blinkCd?: number;
  /** Elemental reaction priming aura & Boss/Epic/Ace weakness-shield break gauge */
  elementalPrime?: ElementalPrimeState;
  /** Classic Pokémon attack stat stage (-4..+6, e.g. lowered by Intimidate!) */
  atkStage?: number;
  shieldMax?: number;
  shieldHp?: number;
  shieldWeakTypes?: PokemonType18[];
  breakTimer?: number;
  shieldRegenTimer?: number;
  /** Rocket Poaching Rescue event flags */
  isRescueTarget?: boolean;
  rescueSaved?: boolean;
  rescueEventId?: number;
  rescueAmbusherForEventId?: number;
  rescueTimer?: number;
}

export interface TacticalHazardNode3D {
  id: number;
  kind: TacticalHazardKind;
  x: number;
  y: number;
  z: number;
  radius: number;
  life: number;
  mesh: THREE.Object3D;
  ring: THREE.Mesh;
}

export interface ActivePledgeField3D {
  kind: PledgeFieldKind;
  x: number;
  y: number;
  z: number;
  radius: number;
  timer: number;
  tickCd: number;
  ringMesh: THREE.Object3D;
}

export interface ActiveCapture3D {
  id: number;
  enemy: Enemy3D;
  startX: number;
  startY: number;
  startZ: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  t: number;
  willCatch: boolean;
  wobbleClicks: number;
  absorbed: boolean;
  resolved: boolean;
  ballSprite: THREE.Sprite;
  ballShadow: THREE.Mesh;
}

export interface Projectile3D {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  gravity?: number;
  homing?: boolean;
  homingTurnRate?: number;
  spiralRate?: number;
  dmg: number;
  radius: number;
  pierce: number;
  life: number;
  animTime: number;
  fromEnemy?: boolean;
  ownerId?: string;
  skillId?: SurvivorSkillId;
  splashRadius?: number;
  slowsEnemy?: boolean;
  poisonsEnemy?: boolean;
  burnsEnemy?: boolean;
  ailment?: import('../../data/survivorsTactics').SkillAilmentKind;
  ailmentChance?: number;
  lifestealPct?: number;
  knockback?: number;
  colorHex: number;
  trailTimer: number;
  frames: THREE.CanvasTexture[];
  sprite: THREE.Sprite;
  glow: THREE.Mesh;
  tail?: THREE.Mesh;
}

export interface Loot3D {
  x: number;
  z: number;
  kind: 'xp' | 'coin' | 'berry' | 'magnet';
  value: number;
  phase: number;
  mesh: THREE.Mesh;
}

export interface Vfx3D {
  kind:
    | 'decal_wave'
    | 'sprite_burst'
    | 'particle'
    | 'lightning'
    | 'glow_flash'
    | 'beam_3d'
    | 'dome_shield'
    | 'aura_column'
    | 'sky_meteor'
    | 'ground_pillar'
    | 'slash_arc_3d'
    | 'chain_arc_3d'
    | 'vortex_3d'
    | 'shockwave_3d'
    | 'drain_orb'
    | 'hazard_pool_3d'
    | 'cast_halo_3d'
    | 'afterimage_3d'
    | 'crit_star_3d'
    | 'telegraph_ring_3d'
    | 'support_link_3d'
    | 'ko_pop_3d'
    | 'orbit_blades_3d'
    | 'ice_cage_3d'
    | 'status_ring_3d'
    | 'charge_sphere_3d'
    | 'field_zone_3d'
    | 'trainer_summon_ball';
  life: number;
  maxLife: number;
  maxRadius?: number;
  baseScale?: number;
  spinSign?: number;
  followOwnerId?: string;
  followEnemyId?: number;
  arcHeight?: number;
  particleTex?: THREE.CanvasTexture;
  tickAccum?: number;
  vx?: number;
  vy?: number;
  vz?: number;
  gravity?: number;
  startX?: number;
  startY?: number;
  startZ?: number;
  targetX?: number;
  targetY?: number;
  targetZ?: number;
  colorHex?: number;
  koStyle?: KoExitStyle;
  koAccentHex?: number;
  koFloorY?: number;
  koBounceDone?: boolean;
  koPeakBurstDone?: boolean;
  summonPayload?: {
    trainerId: number;
    trainerName: string;
    species: SpeciesId;
    stage: 'baby' | 'teen' | 'adult';
    hp: number;
    dmg: number;
    speed: number;
    isStreetDuel?: boolean;
  };
  frames?: THREE.CanvasTexture[];
  mesh: THREE.Object3D;
}

/** Whether an Enemy3D entity can currently be targeted & hit by player Pokémon skills / projectiles. */
export function isCombatTargetableEnemy3D(en: Enemy3D): boolean {
  if (en.hp <= 0 || en.knockedOut || en.beingCaptured) return false;
  if (en.isTrainer) return false;
  if (en.isSanctuaryFriendly && !en.sanctuaryHostile) return false;
  if (en.isRescueTarget) return false;
  return true;
}

/** Creates a wide translucent ground halo ring visualizing a sanctuary aura or honorable trainer duel clear-zone. */
export function createClearZoneBoundaryRing3D(
  x: number,
  y: number,
  z: number,
  radius: number,
  colorHex: number,
  fillOpacity = 0.08,
  rimOpacity = 0.62,
): THREE.Group {
  const group = new THREE.Group();
  const outerRim = new THREE.Mesh(
    new THREE.RingGeometry(Math.max(0.4, radius - 0.36), radius, 48),
    new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: rimOpacity,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  outerRim.rotation.x = -Math.PI / 2;
  group.add(outerRim);

  const innerFill = new THREE.Mesh(
    new THREE.CircleGeometry(Math.max(0.4, radius - 0.36), 40),
    new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: fillOpacity,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  innerFill.rotation.x = -Math.PI / 2;
  innerFill.position.y = -0.01;
  group.add(innerFill);

  group.position.set(x, y + 0.09, z);
  return group;
}

/** Cleanly removes and disposes any sanctuary / duel clear-zone boundary ring attached to an Enemy3D. */
export function removeEnemyClearZoneRing3D(scene: THREE.Scene, en: Enemy3D): void {
  if (!en.sanctuaryRingMesh) return;
  scene.remove(en.sanctuaryRingMesh);
  en.sanctuaryRingMesh.traverse((child) => {
    const mesh = child as THREE.Mesh;
    mesh.geometry?.dispose?.();
    if (Array.isArray(mesh.material)) {
      mesh.material.forEach((m) => m?.dispose?.());
    } else {
      mesh.material?.dispose?.();
    }
  });
  en.sanctuaryRingMesh = undefined;
}

export interface FollowerReportRow {
  id: string;
  species: SpeciesId;
  name: string;
  level: number;
  sprite: string;
  skills: SurvivorSkillId[];
  damageDealt: number;
  kills: number;
  casts: number;
}

export interface RunResultSummary {
  payload: SurvivorsResultPayload;
  totalDamage: number;
  dps: number;
  trainersDefeated: number;
  capturedBoss: { species: SpeciesId; name: string; level: number } | null;
  squadReport: FollowerReportRow[];
}

export interface FloatingTag2D {
  id: number;
  sx: number;
  sy: number;
  text: string;
  color: string;
  isHpBar?: boolean;
  hpPct?: number;
}

export type LevelChoice = DynamicLevelChoice;

export type ArenaScreenPhase = 'hub' | 'map_select' | 'world_map' | 'playing';

export const MAX_FOLLOWERS = 6;

/** Builds a textured 3D Roadside Safe Zone (Pixel Cobblestone Plaza + Emerald Barrier + PokeCenter + PokeMart) */
export function createSafeZone3DMesh(zone: SafeZone3D, plazaTex: THREE.CanvasTexture): {
  group: THREE.Group;
  ring: THREE.Mesh;
} {
  const group = new THREE.Group();
  group.position.set(zone.x, 0, zone.z);
  const mat = (hex: number, emissive = 0x000000) =>
    new THREE.MeshLambertMaterial({ color: hex, emissive });

  const plaza = new THREE.Mesh(
    new THREE.CylinderGeometry(zone.radius - 0.2, zone.radius, 0.22, 32),
    new THREE.MeshLambertMaterial({ map: plazaTex }),
  );
  plaza.position.y = 0.05;
  group.add(plaza);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(zone.radius - 0.45, zone.radius + 0.12, 40),
    new THREE.MeshBasicMaterial({
      color: 0x40c057,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.2;
  group.add(ring);

  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 1.8, 8), mat(0x2b8a3e, 0x164a22));
    pylon.position.set(Math.cos(a) * (zone.radius - 0.4), 0.9, Math.sin(a) * (zone.radius - 0.4));
    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.42),
      new THREE.MeshBasicMaterial({ color: 0x8ce99a }),
    );
    crystal.position.set(pylon.position.x, 2.15, pylon.position.z);
    group.add(pylon, crystal);
  }

  // Sculpted 3D Red-Roofed Pokémon Center (Rounded Dome Roof + Clean Facade)
  const pc = new THREE.Group();
  pc.position.set(-4.1, 0.16, -3.5);
  const pcWall = new THREE.Mesh(new THREE.BoxGeometry(5.4, 2.5, 3.6), mat(0xf8f8f0));
  pcWall.position.y = 1.25;
  const pcRoof = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 3.6, 1.5, 4),
    mat(0xe03131),
  );
  pcRoof.rotation.y = Math.PI / 4;
  pcRoof.scale.set(1.25, 1, 0.92);
  pcRoof.position.y = 3.2;
  const pcSign = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.05, 0.24), mat(0xffffff, 0x222222));
  pcSign.position.set(0, 3.1, 2.02);
  const pcBallTop = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.38, 0.26), mat(0xe03131));
  pcBallTop.position.set(0, 3.28, 2.05);
  const pcDoor = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.65, 0.14), mat(0x3888d8, 0x0d3666));
  pcDoor.position.set(0, 0.82, 1.82);
  const pcWinL = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.9, 0.14), mat(0x74c0fc, 0x164a78));
  pcWinL.position.set(-1.68, 1.32, 1.82);
  const pcWinR = pcWinL.clone();
  pcWinR.position.x = 1.68;
  pc.add(pcWall, pcRoof, pcSign, pcBallTop, pcDoor, pcWinL, pcWinR);
  group.add(pc);

  // Sculpted 3D Blue-Roofed Poké Mart
  const mart = new THREE.Group();
  mart.position.set(4.1, 0.16, -3.5);
  const mWall = new THREE.Mesh(new THREE.BoxGeometry(4.5, 2.35, 3.5), mat(0xf4f8fc));
  mWall.position.y = 1.18;
  const mRoof = new THREE.Mesh(
    new THREE.CylinderGeometry(2.2, 3.1, 1.4, 4),
    mat(0x228be6),
  );
  mRoof.rotation.y = Math.PI / 4;
  mRoof.scale.set(1.2, 1, 0.92);
  mRoof.position.y = 3.0;
  const mSign = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.98, 0.24), mat(0xffffff, 0x222222));
  mSign.position.set(0, 2.95, 1.92);
  const mBadge = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.58, 0.26), mat(0x228be6));
  mBadge.position.set(0, 2.95, 1.95);
  const mDoor = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.6, 0.14), mat(0x3b5bdb, 0x102266));
  mDoor.position.set(0, 0.8, 1.76);
  mart.add(mWall, mRoof, mSign, mBadge, mDoor);
  group.add(mart);

  return { group, ring };
}

/** Builds an upright Y-billboard HD-2D pixel-art tree with shared geometry/material & GPU sun-projected silhouette shadow */
export function createLushTreeSprite3D(
  treeMat: THREE.Material,
  variantIdx: number,
  flipX: boolean,
  biome?: BiomeId,
): { group: THREE.Group; billboard: THREE.Mesh; shadow: THREE.Mesh; baseW: number; baseH: number } {
  const g = new THREE.Group();
  const billboard = new THREE.Mesh(UPRIGHT_QUAD_GEO, treeMat);
  billboard.rotation.order = 'YXZ';
  // Distinct proportions tailored per biome & species silhouette
  const dimsByBiome: Record<BiomeId, [number, number][]> = {
    verdant_forest: [
      [5.2, 6.4], // Oak
      [4.5, 7.2], // Tall Pine
      [5.4, 6.4], // Berry Tree
      [6.0, 6.9], // Wide Twin Elder
      [3.5, 4.4], // Compact Sapling
      [5.4, 6.3], // Cherry Blossom
      [5.6, 6.7], // Autumn Maple
      [5.9, 6.8], // Weeping Willow
      [4.3, 7.3], // Tall Silver Birch
      [5.8, 6.5], // Lavender Wisteria
    ],
    rocky_desert: [
      [4.4, 6.2], // Tall Saguaro Cactus
      [4.9, 5.6], // Wide Multi-Arm Cactus
      [5.2, 6.2], // Dryland Maple
      [4.1, 5.8], // Slender Saguaro
      [3.4, 4.3], // Desert Scrub Sapling
    ],
    storm_coast: [
      [5.1, 7.4], // Leaning Coastal Palm R
      [5.1, 7.1], // Leaning Coastal Palm L
      [5.8, 6.7], // Coastal Weeping Willow
      [4.8, 7.6], // Towering Coconut Palm
      [4.5, 7.0], // Sea Pine
      [4.3, 7.1], // Wind-Swept Birch
    ],
    sky_glacier: [
      [4.6, 7.4], // Alpine Frost Pine
      [4.7, 7.2], // Tall Ice Crystal Spire
      [4.2, 6.9], // Frost Silver Birch
      [5.2, 6.5], // Broad Crystal Cluster
      [4.4, 7.1], // Snow Spruce
      [3.4, 4.4], // Hardy Alpine Sapling
    ],
    cinnabar_isle: [
      [5.1, 7.2], // Magma Basalt Spire
      [5.5, 6.6], // Obsidian Monolith
      [5.4, 6.5], // Ashland Maple
      [5.2, 6.1], // Ember Blossom
      [4.8, 7.4], // Towering Lava Spire
    ],
  };
  const dims = biome ? dimsByBiome[biome] : dimsByBiome.verdant_forest;
  const [w, h] = dims[variantIdx % dims.length];
  billboard.scale.set(flipX ? -w : w, h, 1);
  billboard.position.y = -0.06;
  const spriteTex =
    ((treeMat as THREE.ShaderMaterial).uniforms?.uMap?.value as THREE.Texture | undefined) ??
    ((treeMat as THREE.MeshBasicMaterial).map ?? null);
  const shadow = spriteTex
    ? createFloraSilhouetteShadowMesh3D(spriteTex, w, h, flipX)
    : (() => {
        const fallback = new THREE.Mesh(UNIT_SHADOW_GEO, SHARED_TREE_SHADOW_MAT);
        fallback.rotation.x = -Math.PI / 2;
        fallback.scale.setScalar(w * 0.36);
        return fallback;
      })();
  shadow.position.y = 0.04;
  g.add(shadow, billboard);
  return { group: g, billboard, shadow, baseW: w, baseH: h };
}


/* eslint-disable @typescript-eslint/no-explicit-any */
export interface ArenaSimState3D {
  px: number;
  py: number;
  pz: number;
  vy: number;
  hp: number;
  maxHp: number;
  elapsed: number;
  invuln: number;
  facingAngle: number;
  walkDist: number;
  enemies: Enemy3D[];
  followers: ActiveFollower[];
  projectiles: Projectile3D[];
  loots: Loot3D[];
  vfxs: Vfx3D[];
  delayedEvents?: { delay: number; run: () => void }[];
  activeCaptures: ActiveCapture3D[];
  dmgPops: { id: number; wx: number; wy: number; wz: number; text: string; color: string; life: number }[];
  timers: Record<string, number>;
  hitstopTimer?: number;
  hitstopCooldown?: number;
  lastSeamlessBiome?: string;
  [key: string]: any;
}

export interface ArenaSharedCtx {
  save: GameSave;
  pet: PetRecord;
  prefs: GamePrefs;
  meta: MetaProgressState;
  trainerProfile: TrainerProfile;
  profileDraft: TrainerProfile;
  lang: AppLang;
  selectedBiome: BiomeId;
  sim: ArenaSimState3D;
  simRef: { current: ArenaSimState3D | null };
  effectiveSquadPets: PetRecord[];
  squadPresets: { id: string; name: string; petIds: string[] }[];
  followersView: {
    id: string;
    name: string;
    species: SpeciesId;
    level: number;
    hp: number;
    maxHp: number;
    mp: number;
    maxMp: number;
    skills: SurvivorSkillId[];
    skin?: PetSkinId;
    isShiny?: boolean;
    [key: string]: any;
  }[];
  nearbyZones: SafeZone3D[];
  floatingTags: FloatingTag2D[];
  levelChoices: LevelChoice[] | null;
  resultSummary: RunResultSummary | null;
  onUpdateMeta?: (updater: (prev: MetaProgressState) => MetaProgressState, coinDelta?: number) => void;
  setProfileDraft: (updater: TrainerProfile | ((prev: TrainerProfile) => TrainerProfile)) => void;
  triggerBattleActionRef: {
    current:
      | ((
          kind:
            | 'ball'
            | 'heal'
            | 'boost'
            | 'salvo'
            | 'capture_ko'
            | 'dismiss_ko'
            | 'recall_dodge'
            | 'focus_target'
            | 'mercy_toggle'
            | 'bond_burst'
            | 'rescue_capture'
            | 'use_quick_item'
            | 'follower_cmd',
          enemyId?: number,
          followerId?: string,
        ) => void)
      | null;
  };
  hudSyncState: { acc: number };
  edgeIndicators: { id: number; sx: number; sy: number; angleDeg: number; label: string; distM: number; kind: "boss" | "shiny" | "ko" | "trainer"; icon: string }[];
  regionMeta: { id: BiomeId; name: string; subtitle: string; wildPool: SpeciesId[]; guardians: SpeciesId[]; bossSpecies: SpeciesId; [k: string]: any };
  nearbyKoTarget: { id: number; name: string; species: SpeciesId; quality: MonsterQuality; isShiny?: boolean; [k: string]: any } | null;
  captureOffer: { species: SpeciesId; name: string; level: number; [k: string]: any } | null;
  ballPickerOpen: boolean;
  setBallPickerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  askQuickNavOpen: boolean;
  setAskQuickNavOpen: React.Dispatch<React.SetStateAction<boolean>>;
  mobilePartyOpen: boolean;
  setMobilePartyOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setRerollsLeft: React.Dispatch<React.SetStateAction<number>>;
  setBanishMode: React.Dispatch<React.SetStateAction<boolean>>;
  setRunNonce: React.Dispatch<React.SetStateAction<number>>;
  pickTargetForFollower: (f: ActiveFollower, enemies: Enemy3D[], priority: any) => Enemy3D[];
  reorderBattleFollowers: (fromIdx: number, toIdx: number) => void;
  removeBattleFollower: (followerId: string) => void;
  setHud: (updater: any) => void;
  setCaptureCutscene: (updater: any) => void;
  closeHubModal: () => void;
  [key: string]: any;
}
