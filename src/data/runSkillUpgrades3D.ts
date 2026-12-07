import { SPECIES_CATALOG } from './catalog';
import {
  SURVIVOR_SKILLS,
  getDefaultSkillsForElement,
  getLearnableSkillsForPokemon,
  type PokemonCombatRole,
  type SurvivorSkillId,
} from './survivorsTactics';
import type { AppLanguage, PetSkinId, SpeciesId } from '../types/pet';
import {
  evaluateAwakeningEligibility,
  getAvailableAwakeningForms,
  getAwakeningFormSpriteUrl,
  getAwakeningKindLabel,
  type AwakeningFormDef,
  type AwakeningKind,
} from './awakeningForms';
import { AWAKENING_PACT_CATALOG, type AwakeningPactId } from './awakeningSynergies';

export type SkillUpgradeAspectId =
  | 'power'
  | 'haste'
  | 'multishot'
  | 'area'
  | 'pierce'
  | 'crit'
  | 'homing'
  | 'vamp'
  | 'impact'
  | 'ailment'
  | 'support_amp';

export interface SkillUpgradeState {
  level: number;
  dmgBonus: number;
  cdMult: number;
  extraCount: number;
  areaBonus: number;
  extraPierce: number;
  critBonus: number;
  speedBonus: number;
  ailmentBonus: number;
  lifestealBonus: number;
  knockbackBonus: number;
  homingBoost: boolean;
  supportPower: number;
  history: SkillUpgradeAspectId[];
}

export interface DraftFollowerInput {
  id: string;
  species: SpeciesId;
  name: string;
  stage: 'baby' | 'teen' | 'adult';
  level: number;
  role: PokemonCombatRole;
  skills: SurvivorSkillId[];
  unlockedSkills?: SurvivorSkillId[];
  skillUpgrades?: Partial<Record<SurvivorSkillId, SkillUpgradeState>>;
  pinnedSkills?: SurvivorSkillId[];
  bannedSkills?: SurvivorSkillId[];
  skin?: PetSkinId;
  preferredAwakeningForm?: string;
  permanentAwakeningFormKey?: string | null;
  awakeningOverclockLv?: number;
  /** Partner Bond level (1..10); defaults to 1 if omitted */
  bondLevel?: number;
}

export interface DynamicLevelChoice {
  kind:
    | 'learn_skill'
    | 'upgrade_skill'
    | 'upgrade_follower'
    | 'awaken_follower'
    | 'awakening_overload'
    | 'awakening_pact'
    | 'passive'
    | 'item';
  id: string;
  title: string;
  desc: string;
  sprite: string;
  skillSprite?: string;
  kindTag?: string;
  badge: string;
  color: string;
  followerId?: string;
  skillId?: SurvivorSkillId;
  upgradeAspect?: SkillUpgradeAspectId;
  awakeningFormKey?: string;
  awakeningKind?: AwakeningKind;
  awakeningForm?: AwakeningFormDef;
  awakeningPactId?: AwakeningPactId;
  passiveId?: 'speed' | 'vitality' | 'atk' | 'haste' | 'greed';
  itemId?: 'super_potion' | 'rare_candy_boost' | 'salvo_charge' | 'coin_pouch';
}

export const MAX_FOLLOWER_SKILLS = 4;
export const MAX_RUN_UNLOCKED_SKILLS = 8;

export function createInitialSkillUpgradeState(): SkillUpgradeState {
  return {
    level: 1,
    dmgBonus: 0,
    cdMult: 1,
    extraCount: 0,
    areaBonus: 0,
    extraPierce: 0,
    critBonus: 0,
    speedBonus: 0,
    ailmentBonus: 0,
    lifestealBonus: 0,
    knockbackBonus: 0,
    homingBoost: false,
    supportPower: 0,
    history: [],
  };
}

export function getSkillUpgradeState(
  upgrades: Partial<Record<SurvivorSkillId, SkillUpgradeState>> | undefined,
  skillId: SurvivorSkillId,
): SkillUpgradeState {
  return upgrades?.[skillId] ?? createInitialSkillUpgradeState();
}

/**
 * Picks the single authentic starter move a Pokémon begins a run with.
 * Respects player-pinned moves first; when `randomize` is true (Random Adventure Mode),
 * rolls randomly from the species' top STAB attack pool so every run starts fresh!
 */
export function getStarterSkillForFollower(params: {
  species: SpeciesId;
  role: PokemonCombatRole;
  pinnedSkills?: SurvivorSkillId[];
  bannedSkills?: SurvivorSkillId[];
  randomize?: boolean;
  rng?: () => number;
}): SurvivorSkillId {
  const { species, role, pinnedSkills = [], bannedSkills = [], randomize = false, rng = Math.random } = params;
  const metaSp = SPECIES_CATALOG[species];
  const element = metaSp?.element ?? 'normal';
  const defaults = getDefaultSkillsForElement(element, role);
  const learnable = getLearnableSkillsForPokemon(species, element, role);
  const learnableSet = new Set<SurvivorSkillId>(learnable);
  const bannedSet = new Set<SurvivorSkillId>(bannedSkills);

  for (const s of pinnedSkills) {
    if (s in SURVIVOR_SKILLS && learnableSet.has(s) && !bannedSet.has(s)) {
      return s;
    }
  }
  if (randomize) {
    const starterPool: SurvivorSkillId[] = [];
    const seen = new Set<SurvivorSkillId>();
    for (const s of [...defaults, ...learnable]) {
      const sk = SURVIVOR_SKILLS[s];
      if (!sk || bannedSet.has(s) || seen.has(s) || sk.category !== 'attack') continue;
      if (sk.element === element || defaults.includes(s)) {
        seen.add(s);
        starterPool.push(s);
        if (starterPool.length >= 8) break;
      }
    }
    if (starterPool.length > 0) {
      return starterPool[Math.floor(rng() * starterPool.length)];
    }
  }
  for (const s of defaults) {
    if (!bannedSet.has(s) && SURVIVOR_SKILLS[s]?.category === 'attack') return s;
  }
  for (const s of learnable) {
    if (!bannedSet.has(s) && SURVIVOR_SKILLS[s]?.category === 'attack') return s;
  }
  for (const s of [...defaults, ...learnable]) {
    if (!bannedSet.has(s)) return s;
  }
  return defaults[0] ?? 'swift_volley';
}

const HANDCRAFTED_MULTISHOT_SKILLS = new Set<SurvivorSkillId>([
  'thunderbolt',
  'shadow_star',
  'sacred_fire',
  'dark_ruin',
  'psychic_nova',
  'moonblast',
  'draco_meteor',
  'stone_edge',
  'volt_tackle',
  'flamethrower',
  'swift_volley',
  'fireball',
  'hydro_pump',
  'hyper_beam',
  'solar_beam',
  'ice_beam',
  'sludge_bomb',
  'giga_drain',
  'brave_bird',
  'aura_sphere',
  'dragon_pulse',
  'flash_cannon',
  'close_combat',
  'razor_leaf',
]);

const HANDCRAFTED_PROJECTILE_SKILLS = new Set<SurvivorSkillId>([
  'shadow_star',
  'dark_ruin',
  'psychic_nova',
  'moonblast',
  'flamethrower',
  'swift_volley',
  'fireball',
  'hydro_pump',
  'hyper_beam',
  'solar_beam',
  'ice_beam',
  'sludge_bomb',
  'giga_drain',
  'brave_bird',
  'aura_sphere',
  'dragon_pulse',
  'flash_cannon',
]);

const HANDCRAFTED_AREA_SKILLS = new Set<SurvivorSkillId>([
  'water_pulse',
  'earthquake',
  'sacred_fire',
  'moonblast',
  'blizzard',
  'dazzling_gleam',
  'bug_buzz',
  'draco_meteor',
  'volt_tackle',
  'close_combat',
  'flamethrower',
  'sludge_bomb',
  'brave_bird',
  'hyper_beam',
  'razor_leaf',
]);

const HANDCRAFTED_AILMENT_SKILLS = new Set<SurvivorSkillId>([
  'ice_beam',
  'sludge_bomb',
  'blizzard',
  'bug_buzz',
  'thunder_wave',
  'will_o_wisp',
  'sleep_powder',
  'leech_seed',
]);

/** Returns true for electric lightning attack moves that unlock extra chain-lightning combos as they level up. */
export function isElectricLightningSkill(skillId: SurvivorSkillId): boolean {
  const meta = SURVIVOR_SKILLS[skillId];
  if (!meta || meta.category === 'support' || meta.damageClass === 'status') return false;
  return meta.pokemonType === 'electric' || meta.element === 'electric';
}

/**
 * Computes the total chain-lightning combo count for an electric move based on its skill level
 * milestones (`Lv.1→1`, `Lv.2→2`, `Lv.4→3`, `Lv.6→4`, `Lv.8+→5`) plus explicit `multishot` cards & charged mode!
 */
export function getLightningChainCountForUpgrade(
  state: SkillUpgradeState | undefined,
  charged = false,
): number {
  const lv = Math.max(1, state?.level ?? 1);
  const levelUnlocks = lv >= 8 ? 4 : lv >= 6 ? 3 : lv >= 4 ? 2 : lv >= 2 ? 1 : 0;
  const extra = Math.max(0, state?.extraCount ?? 0);
  return Math.min(8, 1 + levelUnlocks + extra + (charged ? 1 : 0));
}

/**
 * Returns the tailored set of meaningful upgrade aspects for a specific skill.
 */
export function getEligibleAspectsForSkill(
  skillId: SurvivorSkillId,
  cur: SkillUpgradeState,
): SkillUpgradeAspectId[] {
  const meta = SURVIVOR_SKILLS[skillId];
  if (!meta) return ['power', 'haste'];

  if (meta.category === 'support') {
    const out: SkillUpgradeAspectId[] = ['haste', 'support_amp', 'area'];
    if (meta.powerMult > 0) out.push('power');
    if (meta.ailment || HANDCRAFTED_AILMENT_SKILLS.has(skillId)) out.push('ailment');
    return out;
  }

  const beh = meta.behavior;
  const out: SkillUpgradeAspectId[] = ['power', 'haste', 'crit'];

  const supportsMultishot =
    HANDCRAFTED_MULTISHOT_SKILLS.has(skillId) ||
    isElectricLightningSkill(skillId) ||
    beh === 'homing_orb' ||
    beh === 'piercing_beam' ||
    beh === 'multi_hit_burst' ||
    beh === 'fan_cone' ||
    beh === 'splash_bomb' ||
    beh === 'sky_strike' ||
    beh === 'drain_siphon' ||
    beh === 'orbit_guard' ||
    beh === 'dash_strike';
  if (supportsMultishot && cur.extraCount < 6) {
    out.push('multishot');
  }

  const isProjectileLike =
    HANDCRAFTED_PROJECTILE_SKILLS.has(skillId) ||
    beh === 'homing_orb' ||
    beh === 'piercing_beam' ||
    beh === 'multi_hit_burst' ||
    beh === 'fan_cone' ||
    beh === 'splash_bomb' ||
    beh === 'drain_siphon' ||
    beh === 'orbit_guard';
  if (isProjectileLike) {
    if (cur.extraPierce < 8) out.push('pierce');
    if (!cur.homingBoost && beh !== 'splash_bomb' && skillId !== 'sludge_bomb') {
      out.push('homing');
    }
  }

  const supportsArea =
    HANDCRAFTED_AREA_SKILLS.has(skillId) ||
    beh === 'nova_ring' ||
    beh === 'orbit_guard' ||
    beh === 'splash_bomb' ||
    beh === 'piercing_beam' ||
    beh === 'sky_strike' ||
    beh === 'fan_cone' ||
    beh === 'dash_strike';
  if (supportsArea && cur.areaBonus < 1.35) {
    out.push('area');
  }

  if (cur.lifestealBonus < 0.24) {
    out.push('vamp');
  }

  if (meta.ailment || HANDCRAFTED_AILMENT_SKILLS.has(skillId)) {
    if (cur.ailmentBonus < 60) out.push('ailment');
  } else if (cur.knockbackBonus < 4.5) {
    out.push('impact');
  }

  return out;
}

export function applySkillUpgradeAspect(
  cur: SkillUpgradeState,
  aspect: SkillUpgradeAspectId,
): SkillUpgradeState {
  const next: SkillUpgradeState = {
    ...cur,
    level: cur.level + 1,
    history: [...cur.history, aspect],
  };

  switch (aspect) {
    case 'power':
      next.dmgBonus = +Math.min(3.5, cur.dmgBonus + 0.28).toFixed(3);
      break;
    case 'haste':
      next.cdMult = +Math.max(0.42, cur.cdMult * 0.84).toFixed(3);
      break;
    case 'multishot':
      next.extraCount = Math.min(6, cur.extraCount + 1);
      break;
    case 'area':
      next.areaBonus = +Math.min(1.5, cur.areaBonus + 0.26).toFixed(3);
      break;
    case 'pierce':
      next.extraPierce = Math.min(10, cur.extraPierce + 2);
      next.speedBonus = +Math.min(1.0, cur.speedBonus + 0.18).toFixed(3);
      break;
    case 'crit':
      next.critBonus = +Math.min(0.7, cur.critBonus + 0.18).toFixed(3);
      next.dmgBonus = +Math.min(3.5, cur.dmgBonus + 0.12).toFixed(3);
      break;
    case 'homing':
      next.homingBoost = true;
      next.speedBonus = +Math.min(1.0, cur.speedBonus + 0.22).toFixed(3);
      break;
    case 'vamp':
      next.lifestealBonus = +Math.min(0.28, cur.lifestealBonus + 0.08).toFixed(3);
      next.dmgBonus = +Math.min(3.5, cur.dmgBonus + 0.10).toFixed(3);
      break;
    case 'impact':
      next.knockbackBonus = +Math.min(5.0, cur.knockbackBonus + 1.4).toFixed(3);
      next.areaBonus = +Math.min(1.5, cur.areaBonus + 0.15).toFixed(3);
      next.dmgBonus = +Math.min(3.5, cur.dmgBonus + 0.12).toFixed(3);
      break;
    case 'ailment':
      next.ailmentBonus = Math.min(72, cur.ailmentBonus + 24);
      next.areaBonus = +Math.min(1.5, cur.areaBonus + 0.14).toFixed(3);
      break;
    case 'support_amp':
      next.supportPower = +Math.min(1.8, cur.supportPower + 0.28).toFixed(3);
      next.areaBonus = +Math.min(1.5, cur.areaBonus + 0.20).toFixed(3);
      break;
  }

  return next;
}

export function describeSkillUpgradeChoice(
  followerName: string,
  skillId: SurvivorSkillId,
  cur: SkillUpgradeState,
  aspect: SkillUpgradeAspectId,
): { title: string; desc: string; kindTag: string; badge: string; shortEffect: string } {
  const meta = SURVIVOR_SKILLS[skillId];
  const skName = meta?.name ?? skillId;
  const nextLv = cur.level + 1;
  const badge = `Lv.${cur.level}→${nextLv}`;
  const isLightning = isElectricLightningSkill(skillId);
  const curChains = isLightning ? getLightningChainCountForUpgrade(cur, false) : 0;
  const previewNext = isLightning ? applySkillUpgradeAspect(cur, aspect) : null;
  const nextChains = isLightning && previewNext ? getLightningChainCountForUpgrade(previewNext, false) : 0;
  const unlockedMilestone = isLightning && aspect !== 'multishot' && nextChains > curChains;
  const milestoneSuffixDesc = unlockedMilestone ? ` 🔓 升级解锁 ${nextChains} 连击连锁闪电！` : '';
  const milestoneSuffixShort = unlockedMilestone ? ` / 🔓${nextChains}连击` : '';

  switch (aspect) {
    case 'power':
      return {
        title: `${followerName} · 【${skName}】`,
        desc: `仅强化【${skName}】：技能伤害 +28%，单发爆发力显著提升！${milestoneSuffixDesc}`,
        kindTag: unlockedMilestone ? `连击解锁×${nextChains}` : '威力强化',
        badge,
        shortEffect: `威力 +28%${milestoneSuffixShort}`,
      };
    case 'haste':
      return {
        title: `${followerName} · 【${skName}】`,
        desc: `仅强化【${skName}】：技能冷却 -16%，出手攻速大幅加快！${milestoneSuffixDesc}`,
        kindTag: unlockedMilestone ? `连击解锁×${nextChains}` : '攻速强化',
        badge,
        shortEffect: `冷却 -16%${milestoneSuffixShort}`,
      };
    case 'multishot': {
      if (isLightning) {
        const delta = Math.max(1, nextChains - curChains);
        return {
          title: `${followerName} · 【${skName}】`,
          desc: `仅强化【${skName}】：闪电连击数 +${delta}（升级至 ${nextChains} 连击），电弧在更多目标间连锁弹跳！`,
          kindTag: `闪电连击×${nextChains}`,
          badge,
          shortEffect: `连击 ${curChains}→${nextChains}`,
        };
      }
      const noun =
        meta?.behavior === 'sky_strike' || skillId === 'thunderbolt' || skillId === 'volt_tackle'
          ? '打击目标'
          : skillId === 'close_combat'
            ? '连击段数'
            : skillId === 'razor_leaf'
              ? '环绕飞叶'
              : '攻击弹幕';
      return {
        title: `${followerName} · 【${skName}】`,
        desc: `仅强化【${skName}】：每次释放额外 +1 ${noun}，火力覆盖倍增！`,
        kindTag: '弹幕 +1',
        badge,
        shortEffect: `${noun} +1`,
      };
    }
    case 'area':
      return {
        title: `${followerName} · 【${skName}】`,
        desc: `仅强化【${skName}】：攻击范围与爆炸/判定体积 +26%，清怪更轻松！${milestoneSuffixDesc}`,
        kindTag: unlockedMilestone ? `连击解锁×${nextChains}` : '范围扩张',
        badge,
        shortEffect: `范围 +26%${milestoneSuffixShort}`,
      };
    case 'pierce':
      return {
        title: `${followerName} · 【${skName}】`,
        desc: `仅强化【${skName}】：弹幕穿透目标 +2，且飞行速度提升 +18%！${milestoneSuffixDesc}`,
        kindTag: unlockedMilestone ? `连击解锁×${nextChains}` : '穿透贯穿',
        badge,
        shortEffect: `穿透 +2 / 弹速 +18%${milestoneSuffixShort}`,
      };
    case 'crit':
      return {
        title: `${followerName} · 【${skName}】`,
        desc: `仅强化【${skName}】：要害暴击率 +18%，并额外提升 +12% 技能伤害！${milestoneSuffixDesc}`,
        kindTag: unlockedMilestone ? `连击解锁×${nextChains}` : '会心要害',
        badge,
        shortEffect: `暴击 +18% / 威力 +12%${milestoneSuffixShort}`,
      };
    case 'homing':
      return {
        title: `${followerName} · 【${skName}】`,
        desc: `仅强化【${skName}】：赋予弹幕智能追踪制导，并提升 +22% 弹道速度！${milestoneSuffixDesc}`,
        kindTag: unlockedMilestone ? `连击解锁×${nextChains}` : '追踪制导',
        badge,
        shortEffect: `追踪制导 / 弹速 +22%${milestoneSuffixShort}`,
      };
    case 'vamp':
      return {
        title: `${followerName} · 【${skName}】`,
        desc: `仅强化【${skName}】：命中附带 +8% 生命汲取续航，伤害 +10%！${milestoneSuffixDesc}`,
        kindTag: unlockedMilestone ? `连击解锁×${nextChains}` : '生命汲取',
        badge,
        shortEffect: `汲取 +8% / 威力 +10%${milestoneSuffixShort}`,
      };
    case 'impact':
      return {
        title: `${followerName} · 【${skName}】`,
        desc: `仅强化【${skName}】：大幅增强击退冲击，范围 +15% 且威力 +12%！${milestoneSuffixDesc}`,
        kindTag: unlockedMilestone ? `连击解锁×${nextChains}` : '重击震退',
        badge,
        shortEffect: `强力击退 / 范围 +15%${milestoneSuffixShort}`,
      };
    case 'ailment':
      return {
        title: `${followerName} · 【${skName}】`,
        desc: `仅强化【${skName}】：异常状态触发率 +24%，影响范围 +14%！${milestoneSuffixDesc}`,
        kindTag: unlockedMilestone ? `连击解锁×${nextChains}` : '异常增幅',
        badge,
        shortEffect: `异常率 +24% / 范围 +14%${milestoneSuffixShort}`,
      };
    case 'support_amp':
      return {
        title: `${followerName} · 【${skName}】`,
        desc: `仅强化【${skName}】：治疗、护盾或增益强度 +28%，波及范围 +20%！`,
        kindTag: '辅助增幅',
        badge,
        shortEffect: '效果 +28% / 范围 +20%',
      };
  }
}

export function formatSkillUpgradeSummary(
  state: SkillUpgradeState | undefined,
  skillId?: SurvivorSkillId,
): string {
  if (!state || state.level <= 1) {
    return skillId && isElectricLightningSkill(skillId) ? 'Lv.1 · 1连击' : 'Lv.1 基础';
  }
  const tags: string[] = [`Lv.${state.level}`];
  if (skillId && isElectricLightningSkill(skillId)) {
    tags.push(`⚡${getLightningChainCountForUpgrade(state, false)}连击`);
  } else if (state.extraCount > 0) {
    tags.push(`弹+${state.extraCount}`);
  }
  if (state.dmgBonus > 0) tags.push(`威+${Math.round(state.dmgBonus * 100)}%`);
  if (state.cdMult < 0.99) tags.push(`速+${Math.round((1 - state.cdMult) * 100)}%`);
  if (state.areaBonus > 0) tags.push(`范+${Math.round(state.areaBonus * 100)}%`);
  if (state.extraPierce > 0) tags.push(`穿+${state.extraPierce}`);
  if (state.critBonus > 0) tags.push(`暴+${Math.round(state.critBonus * 100)}%`);
  if (state.homingBoost) tags.push('追踪');
  if (state.lifestealBonus > 0) tags.push(`吸${Math.round(state.lifestealBonus * 100)}%`);
  if (state.ailmentBonus > 0) tags.push(`异+${state.ailmentBonus}%`);
  if (state.knockbackBonus > 0) tags.push('击退');
  if (state.supportPower > 0) tags.push(`辅+${Math.round(state.supportPower * 100)}%`);
  return tags.join(' · ');
}

/**
 * Picks a fresh, species-authentic unlearned move for a follower during level-up.
 * Balances pinned favorites, iconic STAB moves, and attack/support variety.
 */
export function pickNewLearnableSkillForFollower(
  follower: DraftFollowerInput,
  excludeSkills: Set<SurvivorSkillId>,
  rng: () => number = Math.random,
  allowReserve = false,
): SurvivorSkillId | null {
  const totalUnlocked = new Set<SurvivorSkillId>([
    ...follower.skills,
    ...(follower.unlockedSkills ?? []),
  ]);
  if (!allowReserve && follower.skills.length >= MAX_FOLLOWER_SKILLS) return null;
  if (allowReserve && totalUnlocked.size >= MAX_RUN_UNLOCKED_SKILLS) return null;
  const spMeta = SPECIES_CATALOG[follower.species];
  const element = spMeta?.element ?? 'normal';
  const defaults = getDefaultSkillsForElement(element, follower.role);
  const learnable = getLearnableSkillsForPokemon(follower.species, element, follower.role);
  const known = new Set<SurvivorSkillId>([...totalUnlocked, ...excludeSkills]);
  const banned = new Set<SurvivorSkillId>(follower.bannedSkills ?? []);
  const pinned = (follower.pinnedSkills ?? []).filter((s) => s in SURVIVOR_SKILLS);

  const valid = (sid: SurvivorSkillId) =>
    Boolean(SURVIVOR_SKILLS[sid]) && !known.has(sid) && !banned.has(sid);

  const candidates: { id: SurvivorSkillId; weight: number }[] = [];
  const seen = new Set<SurvivorSkillId>();
  const addCand = (sid: SurvivorSkillId, weight: number) => {
    if (!valid(sid) || seen.has(sid)) return;
    seen.add(sid);
    candidates.push({ id: sid, weight });
  };

  // High priority for player-pinned moves and iconic role defaults
  for (const s of pinned) {
    if (learnable.includes(s)) addCand(s, 7.5);
  }
  for (const s of defaults) {
    addCand(s, 5.2);
  }

  // Diverse sample from authentic official species learnset (prioritizing STAB & varied behaviors)
  const ownedBehaviors = new Set(follower.skills.map((s) => SURVIVOR_SKILLS[s]?.behavior));
  const hasSupport = follower.skills.some((s) => SURVIVOR_SKILLS[s]?.category === 'support');
  const poolSlice = learnable.filter(valid);
  // Consider top 28 iconic learnset moves plus random wildcard picks from the entire species learnset
  const topSlice = poolSlice.slice(0, 28);
  for (const s of topSlice) {
    const sk = SURVIVOR_SKILLS[s];
    let w = sk.element === element ? 2.6 : 1.4;
    if (!ownedBehaviors.has(sk.behavior)) w *= 1.35;
    if (sk.category === 'support' && !hasSupport && follower.skills.length >= 1) w *= 1.25;
    if (sk.category === 'support' && hasSupport) w *= 0.45;
    addCand(s, w);
  }
  // Wildcard exploration across deeper learnset moves so runs stay fresh & surprising
  for (let k = 0; k < 8 && poolSlice.length > 28; k++) {
    const pickIdx = 28 + Math.floor(rng() * (poolSlice.length - 28));
    const s = poolSlice[pickIdx];
    const sk = SURVIVOR_SKILLS[s];
    if (sk) {
      addCand(s, sk.element === element ? 1.8 : 1.0);
    }
  }

  if (candidates.length === 0) return null;
  const totalW = candidates.reduce((acc, c) => acc + c.weight, 0);
  let r = rng() * totalW;
  for (const c of candidates) {
    r -= c.weight;
    if (r <= 0) return c.id;
  }
  return candidates[candidates.length - 1].id;
}

function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function buildLearnSkillChoice(
  f: DraftFollowerInput,
  skillId: SurvivorSkillId,
): DynamicLevelChoice {
  const sk = SURVIVOR_SKILLS[skillId];
  const spSprite = SPECIES_CATALOG[f.species].stageSprites[f.stage].static;
  const isReserveLearn = f.skills.length >= MAX_FOLLOWER_SKILLS;
  const nextSlotNum = f.skills.length + 1;
  const catLabel =
    sk.category === 'support'
      ? '变化辅助'
      : sk.damageClass === 'physical'
        ? '物理招式'
        : '特殊招式';
  return {
    kind: 'learn_skill',
    id: `learn_${f.id}_${skillId}`,
    title: `${f.name} 领悟【${sk.name}】`,
    desc: isReserveLearn
      ? `收入本局招式库（${sk.typeLabel}·${catLabel}），可在战术面板随时替换装配：${sk.desc}`
      : `解锁第 ${nextSlotNum} 个招式（${sk.typeLabel}·${catLabel}）：${sk.desc}`,
    sprite: spSprite,
    skillSprite: sk.sprite,
    kindTag: isReserveLearn ? '新招入库' : '领悟新招',
    badge: isReserveLearn ? '招式库 +1' : `新招式 ${nextSlotNum}/${MAX_FOLLOWER_SKILLS}`,
    color: sk.color,
    followerId: f.id,
    skillId,
  };
}

function buildUpgradeSkillChoice(
  f: DraftFollowerInput,
  skillId: SurvivorSkillId,
  aspect: SkillUpgradeAspectId,
): DynamicLevelChoice {
  const sk = SURVIVOR_SKILLS[skillId];
  const cur = getSkillUpgradeState(f.skillUpgrades, skillId);
  const copy = describeSkillUpgradeChoice(f.name, skillId, cur, aspect);
  const spSprite = SPECIES_CATALOG[f.species].stageSprites[f.stage].static;
  return {
    kind: 'upgrade_skill',
    id: `upsk_${f.id}_${skillId}_${aspect}`,
    title: copy.title,
    desc: copy.desc,
    sprite: spSprite,
    skillSprite: sk.sprite,
    kindTag: copy.kindTag,
    badge: copy.badge,
    color: sk.color,
    followerId: f.id,
    skillId,
    upgradeAspect: aspect,
  };
}

/**
 * Generates a rich, varied 3-card roguelike level-up draft:
 * - Mixes unlocking brand-new moves (`learn_skill`), upgrading ONE specific existing skill along
 *   a specific scenario (`power` / `haste` / `multishot` / `area` / `pierce` / `crit` / `homing` /
 *   `vamp` / `impact` / `ailment` / `support_amp`), follower vitality training, passives, and items.
 * - Never generates a monolithic "all 4 skills upgraded at once" card.
 */
export function buildDynamicLevelChoices(params: {
  followers: DraftFollowerInput[];
  passiveLevels: Record<string, number>;
  banishedIds: Set<string>;
  allowReserveLearn?: boolean;
  runLevel?: number;
  maxAwakeningSlots?: number;
  activePacts?: Set<AwakeningPactId> | AwakeningPactId[];
  pactRollChanceBonus?: number;
  trainerRankLevel?: number;
  badgeCount?: number;
  megaResonanceLv?: number;
  bossesDefeated?: number;
  lang?: AppLanguage;
  rng?: () => number;
}): DynamicLevelChoice[] {
  const {
    followers,
    passiveLevels,
    banishedIds,
    allowReserveLearn = false,
    runLevel = 1,
    maxAwakeningSlots = 1,
    activePacts = [],
    pactRollChanceBonus = 0,
    trainerRankLevel = 1,
    badgeCount = 0,
    megaResonanceLv = 0,
    bossesDefeated = 0,
    lang = 'zh',
    rng = Math.random,
  } = params;

  const activePactSet = activePacts instanceof Set ? activePacts : new Set(activePacts);
  const learnCandidates: DynamicLevelChoice[] = [];
  const upgradeCandidates: DynamicLevelChoice[] = [];
  const bodyCandidates: DynamicLevelChoice[] = [];
  const awakenCandidates: DynamicLevelChoice[] = [];
  const overloadCandidates: DynamicLevelChoice[] = [];
  const pactCandidates: DynamicLevelChoice[] = [];

  const permanentAwakenedCount = followers.filter((f) => Boolean(f.permanentAwakeningFormKey)).length;
  const remainingAwakeningSlots = Math.max(0, maxAwakeningSlots - permanentAwakenedCount);
  // Awakening cards only start rolling once a follower passes full multi-condition gates (earliest Terastal at Run Lv.5,
  // Mega at Run Lv.7, Primal at Run Lv.8, Gigantamax at Run Lv.9+ with Boss/Lv.12). No more Lv.2/3 free handouts!
  const canRollAwakening = remainingAwakeningSlots > 0 && runLevel >= 5;
  const isAwakenMilestone =
    canRollAwakening && (runLevel === 7 || runLevel === 10 || runLevel === 14 || runLevel === 18);

  const buildAwakeningChoice = (f: DraftFollowerInput, form: AwakeningFormDef): DynamicLevelChoice => {
    const formSprite =
      getAwakeningFormSpriteUrl(form, f.skin === 'shiny') ??
      SPECIES_CATALOG[f.species].stageSprites[f.stage].static;
    const kindLabel = getAwakeningKindLabel(lang, form.kind);
    const badgeLabel =
      lang === 'en' ? 'RUN FORM' : lang === 'ja' ? '本戦常駐' : '本局常驻';
    const atkTxt = `ATK x${form.dmgMult.toFixed(2)}`;
    const cdTxt = `CD -${Math.round((1 - form.cdMult) * 100)}%`;
    const title =
      lang === 'en'
        ? `${f.name} → ${form.name.en}`
        : lang === 'ja'
          ? `${f.name} → ${form.name.ja}`
          : `${f.name} → ${form.name.zh}`;
    const desc =
      lang === 'en'
        ? `Permanently awaken for this run! ${atkTxt} · ${cdTxt} · ${form.perk.en}`
        : lang === 'ja'
          ? `本戦中ずっと真形態を維持！${atkTxt}・${cdTxt}・${form.perk.ja}`
          : `本局永久保持真形态！${atkTxt} · ${cdTxt} · ${form.perk.zh}`;
    const skillSprite =
      form.kind === 'gmax'
        ? '/sprites/items/life-orb.png'
        : form.kind === 'terastal'
          ? '/sprites/items/bright-powder.png'
          : '/sprites/items/kings-rock.png';
    return {
      kind: 'awaken_follower',
      id: `awake_${f.id}_${form.formKey}`,
      title,
      desc,
      sprite: formSprite,
      skillSprite,
      kindTag: kindLabel,
      badge: badgeLabel,
      color: form.auraColor,
      followerId: f.id,
      awakeningFormKey: form.formKey,
      awakeningKind: form.kind,
      awakeningForm: form,
    };
  };

  for (const f of followers) {
    // 0. Trainer Level-Up True Form Awakening Cards (strictly gated by Pet Lv, Stage, Bond Lv, Badges/Rank, Run Lv & Moves!)
    if (canRollAwakening && !f.permanentAwakeningFormKey) {
      const forms = getAvailableAwakeningForms(f.species);
      if (forms.length > 0) {
        const upgradeTotal = Object.values(f.skillUpgrades ?? {}).reduce(
          (sum, st) => sum + Math.max(0, (st?.level ?? 1) - 1),
          0,
        );
        const eligibilityCtx = {
          species: f.species,
          stage: f.stage,
          petLevel: f.level,
          bondLevel: f.bondLevel ?? 1,
          runLevel,
          skillsCount: f.skills.length,
          skillUpgradeTotal: upgradeTotal,
          trainerRankLevel,
          badgeCount,
          megaResonanceLv,
          bossesDefeatedInRun: bossesDefeated,
        };
        const eligibleForms = forms.filter((fm) => evaluateAwakeningEligibility(fm, eligibilityCtx).eligible);
        if (eligibleForms.length > 0) {
          const preferred =
            (f.preferredAwakeningForm
              ? eligibleForms.find((fm) => fm.formKey === f.preferredAwakeningForm)
              : null) ?? eligibleForms[0];
          const primaryCard = buildAwakeningChoice(f, preferred);
          if (!banishedIds.has(primaryCard.id)) {
            awakenCandidates.push(primaryCard);
          }
          // For multi-form species (e.g. Charizard X/Y/G-Max), occasionally offer an alternate eligible official branch too!
          const altForms = eligibleForms.filter(
            (fm) => fm.formKey !== preferred.formKey && fm.kind !== 'terastal',
          );
          if (altForms.length > 0 && rng() < 0.35) {
            const alt = altForms[Math.floor(rng() * altForms.length)];
            const altCard = buildAwakeningChoice(f, alt);
            if (!banishedIds.has(altCard.id)) {
              awakenCandidates.push(altCard);
            }
          }
        }
      }
    } else if (f.permanentAwakeningFormKey && (f.awakeningOverclockLv ?? 0) < 3) {
      // 0b. Awakening Overclock (+1) for already-awakened followers!
      const forms = getAvailableAwakeningForms(f.species);
      const curForm = forms.find((fm) => fm.formKey === f.permanentAwakeningFormKey) ?? forms[0];
      if (curForm) {
        const curOv = f.awakeningOverclockLv ?? 0;
        const nextOv = curOv + 1;
        const formSprite =
          getAwakeningFormSpriteUrl(curForm, f.skin === 'shiny') ??
          SPECIES_CATALOG[f.species].stageSprites[f.stage].static;
        const procLabel =
          curForm.kind === 'gmax'
            ? (lang === 'en' ? 'G-Max Stomp' : lang === 'ja' ? 'キョダイ震地' : '极巨震地波')
            : curForm.kind === 'terastal'
              ? (lang === 'en' ? 'Tera Shatter' : lang === 'ja' ? 'テラス砕晶' : '太晶碎晶折光')
              : (lang === 'en' ? 'Keystone Nova' : lang === 'ja' ? '鍵石余震' : '键石余震冲击');
        const ovCard: DynamicLevelChoice = {
          kind: 'awakening_overload',
          id: `awake_ov_${f.id}_${nextOv}`,
          title:
            lang === 'en'
              ? `${curForm.name.en} · Overclock +${nextOv}`
              : lang === 'ja'
                ? `${curForm.name.ja}・共鳴超頻 +${nextOv}`
                : `${curForm.name.zh} · 共鸣超频 +${nextOv}`,
          desc:
            lang === 'en'
              ? `Boosts awakened DMG +18% & ${procLabel} power +25%, plus +30% Bond Energy!`
              : lang === 'ja'
                ? `真形態ダメージ+18%＆${procLabel}威力+25%、さらに絆エネルギー+30%！`
                : `该真形态伤害再 +18%、「${procLabel}」威力 +25%，并立刻回复 +30% 羁绊能量！`,
          sprite: formSprite,
          skillSprite: '/sprites/items/kings-rock.png',
          kindTag: lang === 'en' ? 'OVERCLOCK' : lang === 'ja' ? '覚醒超頻' : '觉醒超频',
          badge: `Lv.${curOv}→${nextOv}`,
          color: curForm.auraColor,
          followerId: f.id,
          awakeningKind: curForm.kind,
          awakeningFormKey: curForm.formKey,
        };
        if (!banishedIds.has(ovCard.id)) {
          overloadCandidates.push(ovCard);
        }
      }
    }
    // A. Chance to unlock a brand-new move (direct slot when < 4, or reserve pool up to 8 when `allowReserveLearn` is active!)
    const unlockedCount = new Set<SurvivorSkillId>([...f.skills, ...(f.unlockedSkills ?? [])]).size;
    const canUnlockReserve =
      allowReserveLearn &&
      f.skills.length >= MAX_FOLLOWER_SKILLS &&
      unlockedCount < MAX_RUN_UNLOCKED_SKILLS &&
      rng() < 0.38;
    if (f.skills.length < MAX_FOLLOWER_SKILLS || canUnlockReserve) {
      const picked = new Set<SurvivorSkillId>();
      const newSkill = pickNewLearnableSkillForFollower(f, picked, rng, canUnlockReserve);
      if (newSkill) {
        const card = buildLearnSkillChoice(f, newSkill);
        if (!banishedIds.has(card.id)) {
          learnCandidates.push(card);
        }
      }
    }

    // B. Per-skill single-aspect upgrades for each currently unlocked move
    for (const sid of f.skills) {
      const cur = getSkillUpgradeState(f.skillUpgrades, sid);
      const aspects = getEligibleAspectsForSkill(sid, cur);
      if (aspects.length === 0) continue;
      // Pick up to 2 distinct random aspects per skill for strong variety across rerolls
      const shuffledAspects = shuffleWithRng(aspects, rng);
      let addedForSkill = 0;
      for (const asp of shuffledAspects) {
        const card = buildUpgradeSkillChoice(f, sid, asp);
        if (!banishedIds.has(card.id)) {
          upgradeCandidates.push(card);
          addedForSkill += 1;
          if (addedForSkill >= 2) break;
        }
      }
    }

    // C. Distinct physical training card (HP + heal only — NOT a blanket skill upgrade!)
    const bodyCard: DynamicLevelChoice = {
      kind: 'upgrade_follower',
      id: `body_${f.id}`,
      title: `${f.name} · 体能特训`,
      desc: `最大生命值 +24% 并立刻恢复 35% 体力，前排承伤更稳健！`,
      sprite: SPECIES_CATALOG[f.species].stageSprites[f.stage].static,
      kindTag: '体能特训',
      badge: `HP +24%`,
      color: '#51cf66',
      followerId: f.id,
    };
    if (!banishedIds.has(bodyCard.id)) {
      bodyCandidates.push(bodyCard);
    }
  }

  // Passives (team-wide equipment buffs)
  const passiveDefs: {
    id: string;
    passiveId: NonNullable<DynamicLevelChoice['passiveId']>;
    title: string;
    desc: string;
    sprite: string;
    color: string;
  }[] = [
    {
      id: 'p_atk',
      passiveId: 'atk',
      title: '力量头带',
      desc: '全体出战精灵伤害 +12%（可叠加升级）',
      sprite: '/sprites/items/life-orb.png',
      color: '#ff5924',
    },
    {
      id: 'p_haste',
      passiveId: 'haste',
      title: '疾风护符',
      desc: '全体精灵技能冷却 -8%（攻速更快）',
      sprite: '/sprites/items/light-ball.png',
      color: '#f59f00',
    },
    {
      id: 'p_spd',
      passiveId: 'speed',
      title: '迅捷之靴',
      desc: '主角移速 +10% · 战利品吸取范围 +22%',
      sprite: '/sprites/items/choice-scarf.png',
      color: '#22b8cf',
    },
    {
      id: 'p_vit',
      passiveId: 'vitality',
      title: '元气护甲',
      desc: '最大 HP +14% 并立刻回复 18% 生命值',
      sprite: '/sprites/items/sitrus-berry.png',
      color: '#51cf66',
    },
    {
      id: 'p_greed',
      passiveId: 'greed',
      title: '护符招财',
      desc: '本局金币收益 +22% · 拾取磁力 +20%',
      sprite: '/sprites/items/amulet-coin.png',
      color: '#fab005',
    },
  ];
  const passiveCards: DynamicLevelChoice[] = [];
  for (const pd of passiveDefs) {
    if (banishedIds.has(pd.id)) continue;
    const cur = passiveLevels[pd.passiveId] ?? 0;
    passiveCards.push({
      kind: 'passive',
      id: pd.id,
      title: cur > 0 ? `${pd.title} Lv.${cur + 1}` : pd.title,
      desc: pd.desc,
      sprite: pd.sprite,
      kindTag: cur > 0 ? '提升被动' : '获取被动',
      badge: cur > 0 ? `Lv.${cur}→${cur + 1}` : '新被动',
      color: pd.color,
      passiveId: pd.passiveId,
    });
  }

  // Tactical items
  const allItemCards: DynamicLevelChoice[] = [
    {
      kind: 'item',
      id: 'it_potion',
      title: '好伤药补给箱',
      desc: '获得 +1 瓶实战好伤药，并立刻回复 18% HP！',
      sprite: '/sprites/items/super-potion.png',
      kindTag: '实战道具',
      badge: '道具 +1',
      color: '#20c997',
      itemId: 'super_potion',
    },
    {
      kind: 'item',
      id: 'it_candy',
      title: '能量糖果罐',
      desc: '立刻触发 6 秒全队力量强化（攻击 +35%）并刷新冷却！',
      sprite: '/sprites/items/rare-candy.png',
      kindTag: '实战道具',
      badge: '强化道具',
      color: '#7950f2',
      itemId: 'rare_candy_boost',
    },
    {
      kind: 'item',
      id: 'it_salvo',
      title: '全队战术充能仪',
      desc: '立刻重置「齐射」与「投球」冷却，随时爆发！',
      sprite: '/sprites/items/vs-seeker.png',
      kindTag: '实战道具',
      badge: '战术道具',
      color: '#339af0',
      itemId: 'salvo_charge',
    },
    {
      kind: 'item',
      id: 'it_coins',
      title: '宝可币锦囊',
      desc: '立刻获得 +45 宝可币，并吸取全场掉落经验与金币！',
      sprite: '/sprites/items/amulet-coin.png',
      kindTag: '实战道具',
      badge: '+45 币',
      color: '#f08c00',
      itemId: 'coin_pouch',
    },
  ];
  const itemCards: DynamicLevelChoice[] = allItemCards.filter((c) => !banishedIds.has(c.id));

  // Compose 3 distinct, exciting cards with smart slot diversity:
  const chosen: DynamicLevelChoice[] = [];
  const usedIds = new Set<string>();
  const usedSkillPair = new Set<string>(); // Avoid showing 2 cards for the exact same (follower, skill)
  const usedAspects = new Set<SkillUpgradeAspectId>();

  const tryPick = (list: DynamicLevelChoice[], preferUniqueAspect = false): boolean => {
    const shuffled = shuffleWithRng(list, rng);
    // First pass: prefer unique (follower, skill) AND unique upgrade aspect for maximum diversity
    for (const c of shuffled) {
      if (usedIds.has(c.id)) continue;
      const pairKey = c.followerId && c.skillId ? `${c.followerId}:${c.skillId}` : null;
      if (pairKey && usedSkillPair.has(pairKey)) continue;
      if (preferUniqueAspect && c.upgradeAspect && usedAspects.has(c.upgradeAspect)) continue;
      chosen.push(c);
      usedIds.add(c.id);
      if (pairKey) usedSkillPair.add(pairKey);
      if (c.upgradeAspect) usedAspects.add(c.upgradeAspect);
      return true;
    }
    // Second pass: relax aspect uniqueness if needed
    for (const c of shuffled) {
      if (usedIds.has(c.id)) continue;
      const pairKey = c.followerId && c.skillId ? `${c.followerId}:${c.skillId}` : null;
      if (pairKey && usedSkillPair.has(pairKey)) continue;
      chosen.push(c);
      usedIds.add(c.id);
      if (pairKey) usedSkillPair.add(pairKey);
      if (c.upgradeAspect) usedAspects.add(c.upgradeAspect);
      return true;
    }
    return false;
  };

  // Build horizontal Awakening Build Pact candidates (unlocked once Awakening tier starts at Run Lv.5+)
  if (runLevel >= 5) {
    for (const pact of AWAKENING_PACT_CATALOG) {
      if (activePactSet.has(pact.id)) continue;
      const cid = `pact_${pact.id}`;
      if (banishedIds.has(cid)) continue;
      pactCandidates.push({
        kind: 'awakening_pact',
        id: cid,
        title: pact.title[lang],
        desc: pact.desc[lang],
        sprite: pact.icon,
        kindTag: pact.badge[lang],
        badge: lang === 'en' ? 'BUILD PACT' : lang === 'ja' ? '流派契約' : '流派契约',
        color: pact.color,
        awakeningPactId: pact.id,
      });
    }
  }

  // Slot 0 (Earned True-Form Awakening): Rolls ONLY when a partner meets full level/bond/rank/run prerequisites;
  // elevated chance on late milestones (Lv.7/10/14/18 -> 62%) and rare drop (24%) on other eligible levels.
  if (awakenCandidates.length > 0 && rng() < (isAwakenMilestone ? 0.62 : 0.24)) {
    tryPick(awakenCandidates);
  } else if (overloadCandidates.length > 0 && rng() < 0.30) {
    tryPick(overloadCandidates);
  }

  // Slot 1: Strong chance to offer unlocking a brand-new move when any follower has < 4 skills!
  // Higher probability (78%) when some follower still only has 1 skill, 58% when 2-3 skills.
  const minSkillsOwned = followers.reduce((m, f) => Math.min(m, f.skills.length), MAX_FOLLOWER_SKILLS);
  const learnChance = minSkillsOwned <= 1 ? 0.78 : minSkillsOwned === 2 ? 0.62 : 0.48;
  if (chosen.length < 3 && learnCandidates.length > 0 && rng() < learnChance) {
    tryPick(learnCandidates);
  }

  // Slot 2 (and Slot 1 fallback): Specific single-skill upgrade card!
  if (chosen.length < 3) {
    tryPick(upgradeCandidates, true);
  }
  if (chosen.length < 2) {
    // Either a second distinct single-skill upgrade or a new skill unlock
    if (rng() < 0.65 || learnCandidates.length === 0) {
      tryPick(upgradeCandidates, true);
    } else {
      tryPick(learnCandidates);
    }
  }

  // Slot 3: Dynamic wildcard — mixes Awakening Pact / Overclock / skill upgrade / body training / passive / item!
  if (chosen.length < 3) {
    const pactChance = Math.min(0.45, 0.22 + pactRollChanceBonus);
    const slot3Roll = rng();
    if (pactCandidates.length > 0 && slot3Roll < pactChance) {
      tryPick(pactCandidates);
    } else if (overloadCandidates.length > 0 && slot3Roll < pactChance + 0.14) {
      tryPick(overloadCandidates);
    } else if (slot3Roll < 0.56 && upgradeCandidates.length > 0) {
      tryPick(upgradeCandidates, true);
    } else if (slot3Roll < 0.66 && learnCandidates.length > 0) {
      tryPick(learnCandidates);
    } else if (slot3Roll < 0.76 && bodyCandidates.length > 0) {
      tryPick(bodyCandidates);
    } else if (slot3Roll < 0.90 && passiveCards.length > 0) {
      tryPick(passiveCards);
    } else if (itemCards.length > 0) {
      tryPick(itemCards);
    }
  }

  // Backfill up to 3 cards cleanly if any bucket was empty or banished
  const fallbackPool = shuffleWithRng(
    [...upgradeCandidates, ...learnCandidates, ...awakenCandidates, ...overloadCandidates, ...pactCandidates, ...passiveCards, ...itemCards, ...bodyCandidates],
    rng,
  );
  for (const c of fallbackPool) {
    if (chosen.length >= 3) break;
    if (usedIds.has(c.id)) continue;
    chosen.push(c);
    usedIds.add(c.id);
  }

  return shuffleWithRng(chosen, rng);
}
