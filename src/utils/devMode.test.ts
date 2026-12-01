import { describe, expect, it } from 'vitest';
import { ACCESSORY_CATALOG, FOOD_CATALOG, POKEDEX_ORDER, ROOM_CATALOG, canPokemonFly, canPokemonSurf, getPokemonWorldScale3D } from '../data/catalog';
import { GYM_BADGE_CATALOG, HERO_ROSTER, LAB_UPGRADES, POKEMON_SKIN_CATALOG } from '../data/metaProgression';
import { ALL_SURVIVOR_SKILL_IDS } from '../data/survivorsTactics';
import {
  DEV_GRANT_FILL_COUNT,
  DEV_INFINITE_CURRENCY_DISPLAY,
  applyDevGrantsOverlay,
  canAccessOpenWorldAdventure,
  isDevCheatActive,
  isDevVirtualPetId,
  patchAllDevVirtualPets,
  resetDevGrants,
  sanitizeRealSaveAfterDevRollback,
  setDevGrants,
  setDevModeEnabled,
  type DevGrantsState,
} from './devMode';
import {
  adoptPet,
  captureBossPet,
  careAllSquadPets,
  cleanSquadPets,
  createInitialSave,
  feedSquadPets,
  patSquadPets,
  restSquadPets,
} from './petEngine';

const ALL_OFF: DevGrantsState = {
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

describe('devMode reversible grants & rollback safety', () => {
  it('unlocks all Pokédex entries as a temporary condition and keeps naturally caught species on rollback', () => {
    const base = adoptPet(createInitialSave(), 'pikachu', '皮卡丘').save;
    expect(base.discoveredSpecies).toEqual(['pikachu']);

    const withAllDex = applyDevGrantsOverlay(base, true, { ...ALL_OFF, allPokedex: true });
    expect(withAllDex.discoveredSpecies.length).toBe(POKEDEX_ORDER.length);
    expect(withAllDex.discoveredSpecies).toContain('mew');

    // Player legitimately catches Eevee while debug Pokédex unlock is active
    const afterRealCatch = captureBossPet(base, 'eevee', 10).save;
    expect(afterRealCatch.discoveredSpecies).toContain('eevee');

    // Turning OFF allPokedex restores exact real discovered species (keeping both Pikachu & newly caught Eevee!)
    const afterOff = applyDevGrantsOverlay(afterRealCatch, true, ALL_OFF);
    expect(afterOff.discoveredSpecies).toEqual(['pikachu', 'eevee']);
    expect(afterOff.discoveredSpecies).not.toContain('mew');
  });

  it('fills items and Poké Balls to 99 without capping stocks above 99, and rolls back cleanly', () => {
    const base = adoptPet(createInitialSave(), 'pikachu', '皮卡丘').save;
    base.inventory.sitrus_berry = 135;
    base.ballStock.ultraball_room = 120;

    const granted = applyDevGrantsOverlay(base, true, {
      ...ALL_OFF,
      allItems: true,
      allPokeballs: true,
    });
    for (const f of FOOD_CATALOG) {
      expect(granted.inventory[f.id]).toBeGreaterThanOrEqual(DEV_GRANT_FILL_COUNT);
    }
    expect(granted.inventory.sitrus_berry).toBe(135);
    for (const a of ACCESSORY_CATALOG) {
      if (a.id !== 'none') {
        expect(granted.accessoryStock[a.id]).toBeGreaterThanOrEqual(DEV_GRANT_FILL_COUNT);
      }
    }
    for (const rm of ROOM_CATALOG) {
      if (rm.id !== 'pokeball_room') {
        expect(granted.ballStock[rm.id]).toBeGreaterThanOrEqual(DEV_GRANT_FILL_COUNT);
      }
    }
    expect(granted.ballStock.ultraball_room).toBe(120);

    // Turning OFF reverts to real save
    const reverted = applyDevGrantsOverlay(base, true, ALL_OFF);
    expect(reverted.ballStock.masterball_room ?? 0).toBe(0);
    expect(reverted.inventory.sitrus_berry).toBe(135);
  });

  it('grants all species with virtual IDs and sanitizes virtual squad/gear/ball references on rollback', () => {
    const base = adoptPet(createInitialSave(), 'pikachu', '皮卡丘').save;
    const withAllPets = applyDevGrantsOverlay(base, true, { ...ALL_OFF, allPets: true });
    expect(withAllPets.pets.length).toBe(POKEDEX_ORDER.length);
    const virtualMew = withAllPets.pets.find((p) => p.species === 'mew');
    expect(virtualMew).toBeDefined();
    expect(isDevVirtualPetId(virtualMew?.id)).toBe(true);

    const sampleAcc = ACCESSORY_CATALOG.find((a) => a.id !== 'none')!.id;
    // Simulate equipping a debug-only accessory/ball on real Pikachu and adding virtual Mew to squad preset
    const pollutedReal = {
      ...base,
      pets: base.pets.map((p) => ({
        ...p,
        accessory: sampleAcc,
        ballRoom: 'masterball_room' as const,
      })),
      meta: {
        ...base.meta!,
        squadPresets: [
          { id: 'sq_1', name: '队伍 1', petIds: [base.pets[0].id, virtualMew!.id] },
        ],
      },
    };

    const sanitized = sanitizeRealSaveAfterDevRollback(pollutedReal, ALL_OFF, true);
    expect(sanitized.pets[0].accessory).toBe('none');
    expect(sanitized.pets[0].ballRoom).toBe('pokeball_room');
    expect(sanitized.meta?.squadPresets?.[0].petIds).toEqual([base.pets[0].id]);
  });

  it('supports reversible allLabUpgrades, allBadges, infiniteStardust, infiniteCoins and activeHero rollback', () => {
    const base = adoptPet(createInitialSave(), 'pikachu', '皮卡丘').save;
    base.coins = 250;
    base.meta = {
      ...base.meta!,
      stardust: 80,
      unlockedBadges: ['boulder_badge'],
      unlockedHeroes: ['red'],
      activeHero: 'red',
    };

    const granted = applyDevGrantsOverlay(base, true, {
      ...ALL_OFF,
      allLabUpgrades: true,
      allBadges: true,
      infiniteStardust: true,
      infiniteCoins: true,
    });

    expect(granted.coins).toBe(DEV_INFINITE_CURRENCY_DISPLAY);
    expect(granted.meta?.stardust).toBe(DEV_INFINITE_CURRENCY_DISPLAY);
    expect(granted.meta?.unlockedBadges?.length).toBe(GYM_BADGE_CATALOG.length);
    expect(granted.meta?.unlockedHeroes).toEqual(HERO_ROSTER.map((h) => h.id));
    for (const u of LAB_UPGRADES) {
      expect(granted.meta?.labLevels[u.id]).toBe(u.maxLevel);
    }
    for (const h of HERO_ROSTER) {
      for (const sk of h.skills) {
        expect(granted.meta?.heroSkillLevels[sk.id]).toBe(sk.maxLevel);
      }
    }

    // Turning OFF restores exact real balances & earned badges
    const reverted = applyDevGrantsOverlay(base, true, ALL_OFF);
    expect(reverted.coins).toBe(250);
    expect(reverted.meta?.stardust).toBe(80);
    expect(reverted.meta?.unlockedBadges).toEqual(['boulder_badge']);

    // If user switched to a debug-unlocked hero while allLabUpgrades was ON, rollback resets activeHero
    const pollutedHeroSave = {
      ...base,
      meta: {
        ...base.meta!,
        activeHero: 'blue' as const,
      },
    };
    const sanitized = sanitizeRealSaveAfterDevRollback(pollutedHeroSave, ALL_OFF, true);
    expect(sanitized.meta?.activeHero).toBe('red');
  });

  it('gates Open World Adventure strictly to Debug Mode or Local Dev environments', () => {
    // Public production site with devMode OFF -> blocked
    expect(
      canAccessOpenWorldAdventure({ devMode: false, isViteDev: false, hostname: 'poke-pocket.github.io' }),
    ).toBe(false);
    // Public production site with devMode ON -> allowed
    expect(
      canAccessOpenWorldAdventure({ devMode: true, isViteDev: false, hostname: 'poke-pocket.github.io' }),
    ).toBe(true);
    // Local dev server / localhost -> allowed even when devMode OFF
    expect(
      canAccessOpenWorldAdventure({ devMode: false, isViteDev: true, hostname: 'poke-pocket.github.io' }),
    ).toBe(true);
    expect(
      canAccessOpenWorldAdventure({ devMode: false, isViteDev: false, hostname: 'localhost' }),
    ).toBe(true);
    expect(
      canAccessOpenWorldAdventure({ devMode: false, isViteDev: false, hostname: '127.0.0.1' }),
    ).toBe(true);
  });

  it('supports reversible combat/progression cheats (trainerInvincible, petInvincible, oneHitKill, allSkillsUnlocked, allSkinsUnlocked) strictly in dev mode', () => {
    const base = adoptPet(createInitialSave(), 'pikachu', '皮卡丘').save;
    base.pets[0] = { ...base.pets[0], health: 35, isSick: true };

    const withCheats = applyDevGrantsOverlay(base, true, {
      ...ALL_OFF,
      petInvincible: true,
      allSkillsUnlocked: true,
      allSkinsUnlocked: true,
    });
    expect(withCheats.pets[0].health).toBe(100);
    expect(withCheats.pets[0].isSick).toBe(false);
    expect(withCheats.meta?.seenSkills.length).toBe(ALL_SURVIVOR_SKILL_IDS.length);
    expect(withCheats.meta?.unlockedSkins?.length).toBe(POKEMON_SKIN_CATALOG.length);

    setDevModeEnabled(true);
    setDevGrants({ trainerInvincible: true, petInvincible: true, oneHitKill: true });
    expect(isDevCheatActive('trainerInvincible')).toBe(true);
    expect(isDevCheatActive('petInvincible')).toBe(true);
    expect(isDevCheatActive('oneHitKill')).toBe(true);

    // Turning off dev mode immediately deactivates every cheat!
    setDevModeEnabled(false);
    expect(isDevCheatActive('trainerInvincible')).toBe(false);
    expect(isDevCheatActive('petInvincible')).toBe(false);
    resetDevGrants();
  });

  it('supports one-click squad care (feed, clean, pat, rest, full-care) and bulk virtual pet max-level boost with clean rollback', () => {
    let save = adoptPet(createInitialSave(), 'pikachu', '皮卡丘').save;
    save = adoptPet(save, 'squirtle', '杰尼龟').save;
    const ids = save.pets.map((p) => p.id);

    // Dirty, hungry, unhappy, tired, and injured squad
    save = {
      ...save,
      pets: save.pets.map((p) => ({
        ...p,
        health: 55,
        isSick: true,
        hunger: 30,
        cleanliness: 25,
        poopCount: 2,
        happiness: 40,
        energy: 20,
        isSleeping: false,
      })),
    };

    const cleanRes = cleanSquadPets(save, ids);
    expect(cleanRes.ok).toBe(true);
    expect(cleanRes.save.pets.every((p) => p.cleanliness === 100 && p.poopCount === 0)).toBe(true);

    const patRes = patSquadPets(cleanRes.save, ids);
    expect(patRes.ok).toBe(true);
    expect(patRes.save.pets.every((p) => p.happiness === 100)).toBe(true);

    const feedRes = feedSquadPets(patRes.save, ids);
    expect(feedRes.ok).toBe(true);
    expect(feedRes.save.pets.every((p) => p.hunger === 100)).toBe(true);

    const restRes = restSquadPets(feedRes.save, ids);
    expect(restRes.ok).toBe(true);
    expect(restRes.save.pets.every((p) => p.energy === 100 && !p.isSleeping)).toBe(true);

    // Full one-click care restores every care metric in a single call (including sleeping pets)
    const messySave = {
      ...save,
      pets: save.pets.map((p) => ({ ...p, isSleeping: true })),
    };
    const allRes = careAllSquadPets(messySave, ids);
    expect(allRes.ok).toBe(true);
    expect(
      allRes.save.pets.every(
        (p) =>
          !p.isSick &&
          p.health === 100 &&
          p.hunger === 100 &&
          p.cleanliness === 100 &&
          p.poopCount === 0 &&
          p.happiness === 100 &&
          p.energy === 100 &&
          !p.isSleeping,
      ),
    ).toBe(true);

    // Bulk debug max-level patch boosts all virtual pets to Lv.100 and clears cleanly on rollback
    setDevModeEnabled(true);
    setDevGrants({ allPets: true });
    patchAllDevVirtualPets({ level: 100, xp: 0, enhanceLevel: 10 });
    const boosted = applyDevGrantsOverlay(save, true, { ...ALL_OFF, allPets: true });
    const virtualPet = boosted.pets.find((p) => isDevVirtualPetId(p.id));
    expect(virtualPet).toBeDefined();
    expect(virtualPet?.level).toBe(100);
    expect(virtualPet?.enhanceLevel).toBe(10);

    // Rollback clears ephemeral bulk patch
    resetDevGrants();
    setDevModeEnabled(false);
    const afterReset = applyDevGrantsOverlay(save, true, { ...ALL_OFF, allPets: true });
    const freshVirtual = afterReset.pets.find((p) => isDevVirtualPetId(p.id));
    expect(freshVirtual?.level).toBeLessThan(100);
  });

  it('toggles freeFlight, freeWater, and infiniteStamina cheat switches cleanly and resets them on rollback', () => {
    setDevModeEnabled(true);
    resetDevGrants();
    expect(isDevCheatActive('freeFlight')).toBe(false);
    expect(isDevCheatActive('freeWater')).toBe(false);
    expect(isDevCheatActive('infiniteStamina')).toBe(false);

    setDevGrants({ freeFlight: true, freeWater: true, infiniteStamina: true });
    expect(isDevCheatActive('freeFlight')).toBe(true);
    expect(isDevCheatActive('freeWater')).toBe(true);
    expect(isDevCheatActive('infiniteStamina')).toBe(true);

    // Disabling devMode suppresses cheats immediately
    setDevModeEnabled(false);
    expect(isDevCheatActive('freeFlight')).toBe(false);
    expect(isDevCheatActive('freeWater')).toBe(false);
    expect(isDevCheatActive('infiniteStamina')).toBe(false);

    // Re-enabling + resetDevGrants clears persisted switches
    setDevModeEnabled(true);
    resetDevGrants();
    expect(isDevCheatActive('freeFlight')).toBe(false);
    expect(isDevCheatActive('freeWater')).toBe(false);
    expect(isDevCheatActive('infiniteStamina')).toBe(false);
    setDevModeEnabled(false);
  });

  it('scales giant Pokémon like Gyarados, Rayquaza, and Wailord majestically over small species and checks surf/fly eligibility', () => {
    const pikachu = getPokemonWorldScale3D('pikachu', 'baby');
    const charizard = getPokemonWorldScale3D('charmander', 'adult');
    const snorlax = getPokemonWorldScale3D('munchlax', 'adult');
    const gyarados = getPokemonWorldScale3D('magikarp', 'adult');
    const wailord = getPokemonWorldScale3D('wailmer', 'adult');

    expect(pikachu).toBeGreaterThanOrEqual(1.8);
    expect(pikachu).toBeLessThan(2.3);
    expect(charizard).toBeGreaterThan(4.5);
    expect(snorlax).toBeGreaterThan(charizard);
    expect(gyarados).toBeGreaterThan(9.0);
    expect(wailord).toBeGreaterThan(gyarados);

    expect(canPokemonSurf('squirtle')).toBe(true);
    expect(canPokemonSurf('pikachu')).toBe(false);
    expect(canPokemonFly('pidgey', 'baby')).toBe(true);
    expect(canPokemonFly('magikarp', 'baby')).toBe(false);
    expect(canPokemonFly('magikarp', 'adult')).toBe(true);
    expect(canPokemonFly('pikachu', 'baby')).toBe(false);
  });
});
