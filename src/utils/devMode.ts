import { useEffect, useState } from 'react';
import {
  ACCESSORY_CATALOG,
  FOOD_CATALOG,
  POKEDEX_ORDER,
  ROOM_CATALOG,
  SPECIES_CATALOG,
} from '../data/catalog';
import {
  GYM_BADGE_CATALOG,
  HERO_ROSTER,
  LAB_UPGRADES,
  POKEMON_SKIN_CATALOG,
  ensureFreshMetaProgress,
  type LabUpgradeId,
} from '../data/metaProgression';
import { ALL_SURVIVOR_SKILL_IDS } from '../data/survivorsTactics';
import type {
  AccessoryId,
  FoodId,
  GameSave,
  PetRecord,
  RoomThemeId,
  SpeciesId,
} from '../types/pet';

const DEV_MODE_STORAGE_KEY = 'poke_pocket_dev_mode';
const DEV_GRANTS_STORAGE_KEY = 'poke_pocket_dev_grants';
export const DEV_VIRTUAL_PET_PREFIX = 'devpet_';
export const DEV_GRANT_FILL_COUNT = 99;
export const DEV_GRANT_CURRENCY_LEVEL = 99999;
export const DEV_INFINITE_CURRENCY_DISPLAY = 999999;

export interface DevGrantsState {
  allPets: boolean;
  allPokedex: boolean;
  allItems: boolean;
  allPokeballs: boolean;
  allLabUpgrades: boolean;
  allBadges: boolean;
  infiniteStardust: boolean;
  infiniteCoins: boolean;
  mapTeleport: boolean;
  trainerInvincible: boolean;
  petInvincible: boolean;
  oneHitKill: boolean;
  zeroCooldown: boolean;
  superSpeed: boolean;
  xpBoost10x: boolean;
  alwaysCatch: boolean;
  alwaysShiny: boolean;
  allSkillsUnlocked: boolean;
  allSkinsUnlocked: boolean;
  freeFlight: boolean;
  freeWater: boolean;
  infiniteStamina: boolean;
}

const DEFAULT_DEV_GRANTS: DevGrantsState = {
  allPets: false,
  allPokedex: false,
  allItems: false,
  allPokeballs: false,
  allLabUpgrades: false,
  allBadges: false,
  infiniteStardust: false,
  infiniteCoins: false,
  mapTeleport: false,
  trainerInvincible: false,
  petInvincible: false,
  oneHitKill: false,
  zeroCooldown: false,
  superSpeed: false,
  xpBoost10x: false,
  alwaysCatch: false,
  alwaysShiny: false,
  allSkillsUnlocked: false,
  allSkinsUnlocked: false,
  freeFlight: false,
  freeWater: false,
  infiniteStamina: false,
};

type DevModeListener = (enabled: boolean) => void;
type DevGrantsListener = (grants: DevGrantsState) => void;
const listeners = new Set<DevModeListener>();
const grantsListeners = new Set<DevGrantsListener>();

// Ephemeral in-memory state for debug-only edits/bonuses (never written to real save!)
let devActiveVirtualPetId: string | null = null;
const devVirtualPetPatches = new Map<string, Partial<PetRecord>>();
let devVirtualPetBulkPatch: Partial<PetRecord> = {};
const devFoodUsedCounts = new Map<FoodId, number>();

export function isDevVirtualPetId(petId: string | null | undefined): boolean {
  return Boolean(petId && petId.startsWith(DEV_VIRTUAL_PET_PREFIX));
}

function computeInitialDevMode(): boolean {
  const metaEnv = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env;
  if (metaEnv?.VITE_DEBUG_MODE === '1') {
    return true;
  }
  if (typeof window !== 'undefined') {
    try {
      const params = new URLSearchParams(window.location.search);
      const q = params.get('debug') ?? params.get('dev');
      if (q === '1' || q === 'true') {
        window.localStorage.setItem(DEV_MODE_STORAGE_KEY, '1');
        return true;
      }
      if (q === '0' || q === 'false') {
        window.localStorage.removeItem(DEV_MODE_STORAGE_KEY);
        return false;
      }
      return window.localStorage.getItem(DEV_MODE_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  }
  return false;
}

function loadInitialDevGrants(): DevGrantsState {
  if (typeof window === 'undefined') return { ...DEFAULT_DEV_GRANTS };
  try {
    const raw = window.localStorage.getItem(DEV_GRANTS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_DEV_GRANTS };
    const parsed = JSON.parse(raw) as Partial<DevGrantsState>;
    return {
      allPets: Boolean(parsed.allPets),
      allPokedex: Boolean(parsed.allPokedex),
      allItems: Boolean(parsed.allItems),
      allPokeballs: Boolean(parsed.allPokeballs),
      allLabUpgrades: Boolean(parsed.allLabUpgrades),
      allBadges: Boolean(parsed.allBadges),
      infiniteStardust: Boolean(parsed.infiniteStardust),
      infiniteCoins: Boolean(parsed.infiniteCoins),
      mapTeleport: Boolean(parsed.mapTeleport),
      trainerInvincible: Boolean(parsed.trainerInvincible),
      petInvincible: Boolean(parsed.petInvincible),
      oneHitKill: Boolean(parsed.oneHitKill),
      zeroCooldown: Boolean(parsed.zeroCooldown),
      superSpeed: Boolean(parsed.superSpeed),
      xpBoost10x: Boolean(parsed.xpBoost10x),
      alwaysCatch: Boolean(parsed.alwaysCatch),
      alwaysShiny: Boolean(parsed.alwaysShiny),
      allSkillsUnlocked: Boolean(parsed.allSkillsUnlocked),
      allSkinsUnlocked: Boolean(parsed.allSkinsUnlocked),
      freeFlight: Boolean(parsed.freeFlight),
      freeWater: Boolean(parsed.freeWater),
      infiniteStamina: Boolean(parsed.infiniteStamina),
    };
  } catch {
    return { ...DEFAULT_DEV_GRANTS };
  }
}

let devModeState = computeInitialDevMode();
let devGrantsState: DevGrantsState = loadInitialDevGrants();
let devOverlayVersion = 0;

function notifyListeners() {
  listeners.forEach((fn) => fn(devModeState));
}

function notifyGrantsListeners() {
  const snap = { ...devGrantsState };
  grantsListeners.forEach((fn) => fn(snap));
}

function persistDevGrants() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DEV_GRANTS_STORAGE_KEY, JSON.stringify(devGrantsState));
  } catch {
    // ignore storage failures
  }
}

export function isDevModeEnabled(): boolean {
  return devModeState;
}

/** True when running on local dev server / localhost / LAN debug host */
export function isLocalDebugEnvironment(
  opts?: { isViteDev?: boolean; hostname?: string },
): boolean {
  const metaEnv = (import.meta as ImportMeta & { env?: Record<string, unknown> }).env;
  const isViteDev = opts?.isViteDev ?? Boolean(metaEnv?.DEV);
  if (isViteDev) return true;
  const host = (
    opts?.hostname ?? (typeof window !== 'undefined' ? window.location.hostname : '')
  ).toLowerCase();
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '[::1]' ||
    host === '0.0.0.0' ||
    host.endsWith('.local') ||
    host.startsWith('192.168.') ||
    host.startsWith('10.')
  );
}

/** Open-world Real-Earth Adventure (`大世界冒险 / 开始冒险`) is gated to Debug Mode or Local Dev only! */
export function canAccessOpenWorldAdventure(
  opts?: { devMode?: boolean; isViteDev?: boolean; hostname?: string },
): boolean {
  const devOn = opts?.devMode ?? devModeState;
  return devOn || isLocalDebugEnvironment(opts);
}

export function useCanAccessOpenWorldAdventure(): boolean {
  const [devMode] = useDevMode();
  return devMode || isLocalDebugEnvironment();
}

export function setDevModeEnabled(next: boolean): boolean {
  devModeState = Boolean(next);
  if (!devModeState) {
    // Turning off developer mode cleanly drops ephemeral debug session overrides
    devActiveVirtualPetId = null;
    devVirtualPetPatches.clear();
    devVirtualPetBulkPatch = {};
    devFoodUsedCounts.clear();
  }
  if (typeof window !== 'undefined') {
    try {
      if (devModeState) window.localStorage.setItem(DEV_MODE_STORAGE_KEY, '1');
      else window.localStorage.removeItem(DEV_MODE_STORAGE_KEY);
    } catch {
      // ignore storage failures
    }
  }
  notifyListeners();
  notifyGrantsListeners();
  return devModeState;
}

export function toggleDevMode(): boolean {
  return setDevModeEnabled(!devModeState);
}

export function useDevMode(): [boolean, (next: boolean) => boolean] {
  const [enabled, setEnabled] = useState<boolean>(() => devModeState);
  useEffect(() => {
    const onChange: DevModeListener = (val) => setEnabled(val);
    listeners.add(onChange);
    setEnabled(devModeState);
    return () => {
      listeners.delete(onChange);
    };
  }, []);
  return [enabled, setDevModeEnabled];
}

export function getDevGrants(): DevGrantsState {
  return { ...devGrantsState };
}

/** True ONLY when Developer Mode is active AND the given debug cheat toggle is enabled. */
export function isDevCheatActive(key: keyof DevGrantsState): boolean {
  return devModeState && Boolean(devGrantsState[key]);
}

export function setDevGrants(patch: Partial<DevGrantsState>): DevGrantsState {
  const prev = devGrantsState;
  devGrantsState = { ...devGrantsState, ...patch };
  if (prev.allPets && !devGrantsState.allPets) {
    devActiveVirtualPetId = null;
    devVirtualPetPatches.clear();
    devVirtualPetBulkPatch = {};
  }
  if (!prev.allItems && devGrantsState.allItems) {
    devFoodUsedCounts.clear();
  }
  if (prev.allItems && !devGrantsState.allItems) {
    devFoodUsedCounts.clear();
  }
  devOverlayVersion += 1;
  persistDevGrants();
  notifyGrantsListeners();
  return { ...devGrantsState };
}

export function resetDevGrants(): DevGrantsState {
  return setDevGrants({ ...DEFAULT_DEV_GRANTS });
}

export function setDevActiveVirtualPetId(petId: string | null) {
  devActiveVirtualPetId = petId && isDevVirtualPetId(petId) ? petId : null;
  devOverlayVersion += 1;
  notifyGrantsListeners();
}

export function patchDevVirtualPet(petId: string, patch: Partial<PetRecord>) {
  if (!isDevVirtualPetId(petId)) return;
  const cur = devVirtualPetPatches.get(petId) ?? {};
  devVirtualPetPatches.set(petId, { ...cur, ...patch });
  devOverlayVersion += 1;
  notifyGrantsListeners();
}

/** Apply a bulk ephemeral patch (e.g. Lv.100 / Bond Lv.10 / Enhance +10) to all debug virtual pets */
export function patchAllDevVirtualPets(patch: Partial<PetRecord>) {
  devVirtualPetBulkPatch = { ...devVirtualPetBulkPatch, ...patch };
  for (const [id, cur] of devVirtualPetPatches.entries()) {
    devVirtualPetPatches.set(id, { ...cur, ...patch });
  }
  devOverlayVersion += 1;
  notifyGrantsListeners();
}

export function consumeDevVirtualFood(foodId: FoodId): boolean {
  if (!devModeState || !devGrantsState.allItems) return false;
  const used = devFoodUsedCounts.get(foodId) ?? 0;
  if (used >= DEV_GRANT_FILL_COUNT) return false;
  devFoodUsedCounts.set(foodId, used + 1);
  devOverlayVersion += 1;
  notifyGrantsListeners();
  return true;
}

export function getDevFoodRemaining(foodId: FoodId, realStock: number): number {
  if (!devModeState || !devGrantsState.allItems) return realStock;
  const used = devFoodUsedCounts.get(foodId) ?? 0;
  const virtualMin = Math.max(0, DEV_GRANT_FILL_COUNT - used);
  return Math.max(realStock, virtualMin);
}

export function useDevGrants(): [DevGrantsState, number] {
  const [state, setState] = useState<{ grants: DevGrantsState; ver: number }>(() => ({
    grants: { ...devGrantsState },
    ver: devOverlayVersion,
  }));
  useEffect(() => {
    const onChange: DevGrantsListener = (next) => {
      setState({ grants: { ...next }, ver: devOverlayVersion });
    };
    grantsListeners.add(onChange);
    setState({ grants: { ...devGrantsState }, ver: devOverlayVersion });
    return () => {
      grantsListeners.delete(onChange);
    };
  }, []);
  return [state.grants, state.ver];
}

function buildVirtualDebugPet(species: SpeciesId, idx: number, baseLevel: number): PetRecord {
  const meta = SPECIES_CATALOG[species];
  const id = `${DEV_VIRTUAL_PET_PREFIX}${species}`;
  const patch = devVirtualPetPatches.get(id);
  const level = Math.max(12, Math.min(50, baseLevel));
  const base: PetRecord = {
    id,
    species,
    name: meta.defaultName,
    createdAt: 1700000000000 + idx * 1000,
    lastTickAt: Date.now(),
    level,
    xp: 0,
    hunger: 92,
    happiness: 94,
    cleanliness: 95,
    energy: 96,
    health: 100,
    poopCount: 0,
    isSleeping: false,
    isSick: false,
    accessory: 'none',
    ballRoom: 'pokeball_room',
    nature: 'adamant',
    talent: 'prodigy',
    ivs: { atk: 29, def: 27, spd: 28, charm: 28 },
    bondExp: 160,
    totalFeeds: 0,
    totalPats: 0,
    totalBaths: 0,
    totalPlays: 0,
    totalCleans: 0,
    enhanceLevel: 0,
  };
  return { ...base, ...devVirtualPetBulkPatch, ...(patch ?? {}) };
}

/**
 * Pure non-destructive overlay applied on top of real `save` for UI and gameplay.
 * Real `save` in React state & localStorage is NEVER polluted by temporary debug grants:
 * - Turning OFF any grant immediately restores the exact real state.
 * - Any Pokémon, item, or Poké Ball legitimately acquired while grants are ON
 *   continues to be persisted in real `save` and remains unlocked after turning OFF!
 */
export function applyDevGrantsOverlay(
  realSave: GameSave,
  devEnabled: boolean,
  grants: DevGrantsState,
): GameSave {
  if (!devEnabled) return realSave;
  if (
    !grants.allPets &&
    !grants.allPokedex &&
    !grants.allItems &&
    !grants.allPokeballs &&
    !grants.allLabUpgrades &&
    !grants.allBadges &&
    !grants.infiniteStardust &&
    !grants.infiniteCoins &&
    !grants.petInvincible &&
    !grants.allSkillsUnlocked &&
    !grants.allSkinsUnlocked
  ) {
    return realSave;
  }

  let pets = realSave.pets;
  let activePetId = realSave.activePetId;
  let discoveredSpecies = realSave.discoveredSpecies;
  let inventory = realSave.inventory;
  let unlockedAccessories = realSave.unlockedAccessories;
  let accessoryStock = realSave.accessoryStock;
  let unlockedRooms = realSave.unlockedRooms;
  let ballStock = realSave.ballStock;
  let coins = realSave.coins;
  let meta = realSave.meta;

  if (grants.allPets) {
    const ownedSpecies = new Set<SpeciesId>(realSave.pets.map((p) => p.species));
    const avgLv =
      realSave.pets.length > 0
        ? Math.round(realSave.pets.reduce((acc, p) => acc + p.level, 0) / realSave.pets.length)
        : 20;
    const virtualPets: PetRecord[] = [];
    POKEDEX_ORDER.forEach((sp, idx) => {
      if (!ownedSpecies.has(sp)) {
        virtualPets.push(buildVirtualDebugPet(sp, idx, avgLv));
      }
    });
    pets = [...realSave.pets, ...virtualPets];
    if (devActiveVirtualPetId && pets.some((p) => p.id === devActiveVirtualPetId)) {
      activePetId = devActiveVirtualPetId;
    }
  }

  if (grants.allPokedex || grants.allPets) {
    discoveredSpecies = Array.from(new Set([...realSave.discoveredSpecies, ...POKEDEX_ORDER]));
  }

  if (grants.allItems) {
    const nextInv = { ...realSave.inventory };
    for (const food of FOOD_CATALOG) {
      nextInv[food.id] = Math.max(DEV_GRANT_FILL_COUNT, nextInv[food.id] ?? 0);
    }
    inventory = nextInv;

    const nextAccStock = { ...realSave.accessoryStock };
    const allAccIds: AccessoryId[] = [];
    for (const acc of ACCESSORY_CATALOG) {
      allAccIds.push(acc.id);
      if (acc.id !== 'none') {
        nextAccStock[acc.id] = Math.max(nextAccStock[acc.id] ?? 0, DEV_GRANT_FILL_COUNT);
      }
    }
    accessoryStock = nextAccStock;
    unlockedAccessories = Array.from(new Set([...realSave.unlockedAccessories, ...allAccIds]));
  }

  if (grants.allPokeballs) {
    const nextBallStock = { ...realSave.ballStock };
    const allRoomIds: RoomThemeId[] = [];
    for (const rm of ROOM_CATALOG) {
      allRoomIds.push(rm.id);
      if (rm.id !== 'pokeball_room') {
        nextBallStock[rm.id] = Math.max(nextBallStock[rm.id] ?? 0, DEV_GRANT_FILL_COUNT);
      }
    }
    ballStock = nextBallStock;
    unlockedRooms = Array.from(new Set([...realSave.unlockedRooms, ...allRoomIds]));
  }

  if (grants.infiniteCoins) {
    coins = Math.max(coins, DEV_INFINITE_CURRENCY_DISPLAY);
  }

  if (grants.petInvincible) {
    pets = pets.map((p) => (p.health < 100 || p.isSick ? { ...p, health: 100, isSick: false } : p));
  }

  if (
    grants.allLabUpgrades ||
    grants.allBadges ||
    grants.infiniteStardust ||
    grants.allSkillsUnlocked ||
    grants.allSkinsUnlocked
  ) {
    const curMeta = ensureFreshMetaProgress(realSave.meta);
    let nextLabLevels = curMeta.labLevels;
    let nextUnlockedHeroes = curMeta.unlockedHeroes;
    let nextHeroSkills = curMeta.heroSkillLevels;
    let nextBadges = curMeta.unlockedBadges ?? [];
    let nextStardust = curMeta.stardust;
    let nextSeenSkills = curMeta.seenSkills;
    let nextMaxedSkills = curMeta.maxedSkills;
    let nextUnlockedSkins = curMeta.unlockedSkins ?? [];

    if (grants.allLabUpgrades) {
      const maxedLab: Partial<Record<LabUpgradeId, number>> = { ...curMeta.labLevels };
      for (const u of LAB_UPGRADES) {
        maxedLab[u.id] = Math.max(maxedLab[u.id] ?? 0, u.maxLevel);
      }
      nextLabLevels = maxedLab;
      nextUnlockedHeroes = HERO_ROSTER.map((h) => h.id);
      const maxedSkills: Record<string, number> = { ...curMeta.heroSkillLevels };
      for (const h of HERO_ROSTER) {
        for (const sk of h.skills) {
          maxedSkills[sk.id] = Math.max(maxedSkills[sk.id] ?? 0, sk.maxLevel);
        }
      }
      nextHeroSkills = maxedSkills;
    }

    if (grants.allBadges) {
      nextBadges = Array.from(new Set([...nextBadges, ...GYM_BADGE_CATALOG.map((b) => b.id)]));
    }

    if (grants.infiniteStardust) {
      nextStardust = Math.max(nextStardust, DEV_INFINITE_CURRENCY_DISPLAY);
    }

    if (grants.allSkillsUnlocked) {
      nextSeenSkills = Array.from(new Set([...curMeta.seenSkills, ...ALL_SURVIVOR_SKILL_IDS]));
      nextMaxedSkills = Array.from(new Set([...curMeta.maxedSkills, ...ALL_SURVIVOR_SKILL_IDS]));
    }

    if (grants.allSkinsUnlocked) {
      nextUnlockedSkins = Array.from(
        new Set([...nextUnlockedSkins, ...POKEMON_SKIN_CATALOG.map((s) => s.id)]),
      );
    }

    meta = {
      ...curMeta,
      stardust: nextStardust,
      labLevels: nextLabLevels,
      unlockedHeroes: nextUnlockedHeroes,
      heroSkillLevels: nextHeroSkills,
      unlockedBadges: nextBadges,
      seenSkills: nextSeenSkills,
      maxedSkills: nextMaxedSkills,
      unlockedSkins: nextUnlockedSkins,
    };
  }

  return {
    ...realSave,
    coins,
    pets,
    activePetId,
    discoveredSpecies,
    inventory,
    unlockedAccessories,
    accessoryStock,
    unlockedRooms,
    ballStock,
    meta,
  };
}

/**
 * Cleanly sanitizes real `save` whenever debug grants are turned OFF or debug mode is exited:
 * - Drops any leftover virtual pet IDs from `meta.squadPresets`
 * - Unequips any accessory beyond real owned `accessoryStock`
 * - Resets any `ballRoom` beyond real owned `ballStock`
 * Never deletes real pets, real discoveredSpecies, or real purchased items!
 */
export function sanitizeRealSaveAfterDevRollback(
  realSave: GameSave,
  activeGrants: DevGrantsState,
  devEnabled: boolean,
): GameSave {
  const allowPets = devEnabled && activeGrants.allPets;
  const allowItems = devEnabled && activeGrants.allItems;
  const allowBalls = devEnabled && activeGrants.allPokeballs;

  let changed = false;
  let nextPets = realSave.pets;
  let nextMeta = realSave.meta;

  if (!allowItems) {
    const usedAcc: Partial<Record<AccessoryId, number>> = {};
    nextPets = nextPets.map((p) => {
      if (!p.accessory || p.accessory === 'none') return p;
      const owned = realSave.accessoryStock?.[p.accessory] ?? 0;
      const used = usedAcc[p.accessory] ?? 0;
      if (used < owned) {
        usedAcc[p.accessory] = used + 1;
        return p;
      }
      changed = true;
      return { ...p, accessory: 'none' };
    });
  }

  if (!allowBalls) {
    const usedBall: Partial<Record<RoomThemeId, number>> = {};
    nextPets = nextPets.map((p) => {
      const rm = p.ballRoom ?? 'pokeball_room';
      if (rm === 'pokeball_room') return p;
      const owned = realSave.ballStock?.[rm] ?? 0;
      const used = usedBall[rm] ?? 0;
      if (used < owned) {
        usedBall[rm] = used + 1;
        return p;
      }
      changed = true;
      return { ...p, ballRoom: 'pokeball_room' };
    });
  }

  if (!allowPets && realSave.meta?.squadPresets) {
    const hasVirtual = realSave.meta.squadPresets.some((pr) =>
      pr.petIds.some((id) => isDevVirtualPetId(id)),
    );
    if (hasVirtual) {
      changed = true;
      nextMeta = {
        ...realSave.meta,
        squadPresets: realSave.meta.squadPresets.map((pr) => ({
          ...pr,
          petIds: pr.petIds.filter((id) => !isDevVirtualPetId(id)),
        })),
      };
    }
  }

  const allowLab = devEnabled && activeGrants.allLabUpgrades;
  if (!allowLab && nextMeta) {
    const unlockedH = nextMeta.unlockedHeroes ?? ['red'];
    if (nextMeta.activeHero && !unlockedH.includes(nextMeta.activeHero)) {
      changed = true;
      nextMeta = {
        ...nextMeta,
        activeHero: unlockedH[0] ?? 'red',
      };
    }
  }

  if (!changed) return realSave;
  return {
    ...realSave,
    pets: nextPets,
    meta: nextMeta,
  };
}

// Expose scriptable global hook for AI / developer verification tools
if (typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).__POKE_POCKET_DEBUG__ = {
    enable: () => setDevModeEnabled(true),
    disable: () => setDevModeEnabled(false),
    toggle: () => toggleDevMode(),
    isEnabled: () => isDevModeEnabled(),
    getGrants: () => getDevGrants(),
    setGrants: (patch: Partial<DevGrantsState>) => setDevGrants(patch),
    resetGrants: () => resetDevGrants(),
  };
}
