import { afterEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_GEO_ORIGIN,
  getActiveGeoTerrainOrigin,
  sampleGeoTerrainHeight3D,
  setActiveGeoTerrainOrigin,
} from '../data/geoTerrain3D';
import {
  ALL_SURVIVOR_SKILL_IDS,
  POKEMON_COMBAT_ROLES,
  SURVIVOR_SKILLS,
  WATER_LEVEL_3D,
  getDefaultSkillsForElement,
  getLearnableSkillsForPokemon,
  getPokemonCombatRole,
  getTerrainHeight3D,
  getUnlockedSkillSlotCount,
  isNearAnyRoadOrRailForFlora3D,
  isOmniLearnPokemon,
  isRogueWildernessMode3D,
  registerActiveTownRoadLayouts3D,
  setRogueWildernessSeed3D,
} from '../data/survivorsTactics';
import {
  ROGUE_TILE_CORE_SPAN,
  generateRogueWorldMap,
  getActiveRogueWorldMap3D,
  getRogueRiversInRect3D,
  sampleRogueGeography3D,
  sampleRogueHeight3D,
  setActiveRogueWorldMap3D,
  syncRogueClimateWindow3D,
} from './rogueWorldGen3D';
import {
  ACCESSORY_CATALOG,
  FOOD_CATALOG,
  POKEBALL_CATCH_STATS,
  ROOM_CATALOG,
  SHELL_THEMES,
  SPECIES_CATALOG,
  getXpForNextLevel,
} from '../data/catalog';
import { computeBattleStats, generateWildOpponent } from '../data/battleMoves';
import type { PetRecord } from '../types/pet';

describe('Random Adventure Mode physical geography & combat balance', () => {
  afterEach(() => {
    setRogueWildernessSeed3D(null);
    setActiveGeoTerrainOrigin(DEFAULT_GEO_ORIGIN);
  });

  it('truly clears geo origin when setActiveGeoTerrainOrigin(null) is called', () => {
    setActiveGeoTerrainOrigin(null);
    expect(getActiveGeoTerrainOrigin()).toBeNull();
    expect(sampleGeoTerrainHeight3D(0, 0)).toBeNull();
  });

  it('disables Shanghai roads/plateaus and produces distinct terrain per random seed', () => {
    setActiveGeoTerrainOrigin(null);
    registerActiveTownRoadLayouts3D([]);
    setRogueWildernessSeed3D({ ox: 1200, oz: -840, preferredBiome: 'verdant_forest' });

    expect(isRogueWildernessMode3D()).toBe(true);
    expect(getActiveRogueWorldMap3D()).not.toBeNull();
    expect(isNearAnyRoadOrRailForFlora3D(0, -20)).toBe(false);

    // Spawn at (0, 0) must be comfortable dry land!
    expect(getTerrainHeight3D(0, 0)).toBeGreaterThan(WATER_LEVEL_3D + 0.3);

    const hSeedA = getTerrainHeight3D(180, -240);
    setRogueWildernessSeed3D({ ox: -2450, oz: 1710, preferredBiome: 'rocky_desert' });
    const hSeedB = getTerrainHeight3D(180, -240);

    expect(hSeedA).not.toBe(hSeedB);
  });

  it('generates genuine oceans, meandering hydrological rivers, towering mountain ranges, and latitude/altitude climate biomes', () => {
    const seeds: [number, number][] = [
      [1042, -731],
      [-5120, 3890],
      [9210, 4412],
    ];

    for (const [ox, oz] of seeds) {
      const world = generateRogueWorldMap(ox, oz, 'verdant_forest');

      // 1. Real Oceans + Continents (neither all water nor tiny ponds!)
      expect(world.stats.oceanFraction).toBeGreaterThan(0.22);
      expect(world.stats.oceanFraction).toBeLessThan(0.78);
      expect(world.stats.minElevation).toBeLessThan(-6.0);

      // 2. Real Tectonic Mountain Ranges (true alpine elevation, not 6m bumps!)
      expect(world.stats.maxElevation).toBeGreaterThan(42.0);
      expect(world.stats.mountainFraction).toBeGreaterThan(0.015);

      // 3. Real Hydrological Rivers flowing downhill to the ocean + carved below water level!
      expect(world.riverSegments.length).toBeGreaterThan(40);
      const midSeg = world.riverSegments[Math.floor(world.riverSegments.length / 2)];
      const midRiverX = (midSeg.x1 + midSeg.x2) * 0.5;
      const midRiverZ = (midSeg.z1 + midSeg.z2) * 0.5;
      expect(sampleRogueHeight3D(world, midRiverX, midRiverZ)).toBeLessThan(WATER_LEVEL_3D);

      // 4. Physical Geography Climate Laws:
      //    (a) North latitude is colder than South latitude across lowland cells!
      const N = world.gridN;
      let northTempSum = 0;
      let northCount = 0;
      let southTempSum = 0;
      let southCount = 0;
      for (let ix = 0; ix < N; ix++) {
        for (let iz = 12; iz < 48; iz++) {
          const i = iz * N + ix;
          if (world.elev[i] > 0 && world.elev[i] < 14) {
            northTempSum += world.temp[i];
            northCount++;
          }
        }
        for (let iz = N - 48; iz < N - 12; iz++) {
          const i = iz * N + ix;
          if (world.elev[i] > 0 && world.elev[i] < 14) {
            southTempSum += world.temp[i];
            southCount++;
          }
        }
      }
      if (northCount > 10 && southCount > 10) {
        expect(southTempSum / southCount).toBeGreaterThan(northTempSum / northCount + 0.25);
      }

      //    (b) Multiple authentic Whittaker physical biomes exist in the same world!
      const distinctBiomes = Object.keys(world.stats.biomeCounts);
      expect(distinctBiomes.length).toBeGreaterThanOrEqual(7);

      //    (c) Spawn point (0, 0) is dry land!
      const spawnSample = sampleRogueGeography3D(world, 0, 0);
      expect(spawnSample.elev).toBeGreaterThan(WATER_LEVEL_3D + 0.3);
    }
  });

  it('rebalances sustain, skill unlock curve, pet XP curve, and wild opponent difficulty', () => {
    // Heal Bell is no longer a 3.4s immortality spam skill
    expect(SURVIVOR_SKILLS.heal_bell.baseCd).toBeGreaterThanOrEqual(6.0);

    // Progressive skill unlock spans Lv.1 / 3 / 5 / 8
    expect(getUnlockedSkillSlotCount(1)).toBe(1);
    expect(getUnlockedSkillSlotCount(2)).toBe(1);
    expect(getUnlockedSkillSlotCount(3)).toBe(2);
    expect(getUnlockedSkillSlotCount(5)).toBe(3);
    expect(getUnlockedSkillSlotCount(8)).toBe(4);

    // Steeper permanent XP curve so Pokémon don't max out in 1 run
    expect(getXpForNextLevel(10)).toBeGreaterThan(650);
    expect(getXpForNextLevel(25)).toBeGreaterThan(2200);

    // Wild & Trainer turn-based opponents pose real challenge vs a Lv.15 starter
    const samplePet = {
      id: 'p1',
      name: '皮卡丘',
      species: 'pikachu',
      level: 15,
      xp: 0,
      hunger: 80,
      happiness: 80,
      energy: 80,
      cleanliness: 80,
      health: 100,
      isSleeping: false,
      isSick: false,
      poopCount: 0,
      adoptedAt: 0,
      totalPats: 0,
      totalFeeds: 0,
      totalPlays: 0,
      wins: 0,
      roomTheme: 'pokeball_room',
      accessory: 'none',
    } as unknown as PetRecord;
    const pStats = computeBattleStats(samplePet);
    const wild = generateWildOpponent(15, false);
    const trainer = generateWildOpponent(15, true);
    expect(wild.maxHp).toBeGreaterThanOrEqual(Math.round(pStats.maxHp * 0.85));
    expect(trainer.maxHp).toBeGreaterThan(pStats.maxHp);
  });

  it('assigns authentic Pokémon tank roles, expanded 32 moves, and complete item/Poké Ball catalogs', () => {
    // Pure tank species draw high aggro and have >2x HP scaling
    const iconicTanks = ['munchlax', 'squirtle', 'onix', 'lapras', 'chansey', 'bulbasaur', 'tinglu'] as const;
    for (const sp of iconicTanks) {
      const role = getPokemonCombatRole(sp, SPECIES_CATALOG[sp].element);
      expect(role).toBe('tank');
    }
    expect(POKEMON_COMBAT_ROLES.tank.hpMult).toBeGreaterThanOrEqual(2.0);
    expect(POKEMON_COMBAT_ROLES.tank.aggroWeight).toBeGreaterThan(2.0);
    expect(getDefaultSkillsForElement('water', 'tank')).toContain('iron_defense');
    expect(getDefaultSkillsForElement('fairy', 'tank')).toContain('protect_barrier');

    // Complete National Move Dex: all 865 distinct official Gen 1–Gen 9 Pokémon moves (Physical / Special / Status)!
    expect(ALL_SURVIVOR_SKILL_IDS.length).toBeGreaterThanOrEqual(865);
    const physMoves = ALL_SURVIVOR_SKILL_IDS.filter((id) => SURVIVOR_SKILLS[id].damageClass === 'physical');
    const specMoves = ALL_SURVIVOR_SKILL_IDS.filter((id) => SURVIVOR_SKILLS[id].damageClass === 'special');
    const supportSkills = ALL_SURVIVOR_SKILL_IDS.filter((id) => SURVIVOR_SKILLS[id].category === 'support');
    expect(physMoves.length).toBeGreaterThanOrEqual(350);
    expect(specMoves.length).toBeGreaterThanOrEqual(240);
    expect(supportSkills.length).toBeGreaterThanOrEqual(270);
    const seenNames = new Set<string>();
    for (const sid of ALL_SURVIVOR_SKILL_IDS) {
      const sk = SURVIVOR_SKILLS[sid];
      expect(sk.name.length).toBeGreaterThan(0);
      expect(seenNames.has(sk.name)).toBe(false);
      seenNames.add(sk.name);
      expect(sk.desc.length).toBeGreaterThan(0);
      expect(sk.baseCd).toBeGreaterThan(0);
      expect(sk.behavior).toBeTruthy();
      expect(sk.typeLabel.length).toBeGreaterThan(0);
      if (sk.category === 'attack') {
        expect(sk.powerMult).toBeGreaterThan(0);
      } else {
        expect(sk.powerMult).toBeGreaterThanOrEqual(0);
      }
      expect(sk.sprite.startsWith('/sprites/')).toBe(true);
    }

    // Expanded foods (24), held items (36 + none = 37), Poké Balls (16), and shells (8)
    expect(FOOD_CATALOG.length).toBeGreaterThanOrEqual(24);
    expect(ACCESSORY_CATALOG.length).toBeGreaterThanOrEqual(37);
    expect(ROOM_CATALOG.length).toBeGreaterThanOrEqual(16);
    expect(Object.keys(SHELL_THEMES).length).toBeGreaterThanOrEqual(8);
    for (const rm of ROOM_CATALOG) {
      expect(POKEBALL_CATCH_STATS[rm.id]).toBeDefined();
    }

    // Steeper permanent XP curve requires genuine effort
    expect(getXpForNextLevel(5)).toBeGreaterThan(750);
    expect(getXpForNextLevel(10)).toBeGreaterThan(1500);
    expect(getXpForNextLevel(20)).toBeGreaterThan(4500);
  });

  it('extends seamlessly into a true infinite world (continents, oceans, mountains & rivers at ±20km+ with zero island border)', () => {
    const world = generateRogueWorldMap(2048, -1536, 'verdant_forest');

    // Sample far outside the initial ±4,096u box (e.g. 16,000u .. 24,000u east/west/north/south)
    // Must contain BOTH dry continents/mountains AND oceans — NOT an endless deep-ocean island wall!
    let farLandCount = 0;
    let farOceanCount = 0;
    let farMaxElev = -999;
    const farCenters: [number, number][] = [
      [18000, 0],
      [-18000, 0],
      [0, 18000],
      [0, -18000],
      [42000, -36000],
    ];
    for (const [cx, cz] of farCenters) {
      for (let dz = -2000; dz <= 2000; dz += 500) {
        for (let dx = -2000; dx <= 2000; dx += 500) {
          const s = sampleRogueGeography3D(world, cx + dx, cz + dz, false);
          if (s.elev > 0.5) farLandCount++;
          if (s.elev < -1.0) farOceanCount++;
          if (s.elev > farMaxElev) farMaxElev = s.elev;
        }
      }
    }
    expect(farLandCount).toBeGreaterThan(40);
    expect(farOceanCount).toBeGreaterThan(30);
    expect(farMaxElev).toBeGreaterThan(22.0);

    // Streamed distant region around (20000, 20000) generates fresh hydrological rivers!
    const farRivers = getRogueRiversInRect3D(world, 16000, 16000, 24000, 24000, 4);
    expect(farRivers.length).toBeGreaterThan(10);

    // Sliding GPU climate window re-centers cleanly when player travels far away
    expect(syncRogueClimateWindow3D(world, 20000, -16000)).toBe(true);
    expect(Math.hypot(world.texCenterX - 20000, world.texCenterZ + 16000)).toBeLessThan(200);

    // Tile boundary continuity: height across a 4,096u tile seam has zero cliff discontinuity!
    const seamWx = ROGUE_TILE_CORE_SPAN - world.anchorX;
    const hLeft = sampleRogueHeight3D(world, seamWx - 0.5, 400);
    const hRight = sampleRogueHeight3D(world, seamWx + 0.5, 400);
    expect(Math.abs(hLeft - hRight)).toBeLessThan(1.5);
  });

  it('restricts Pokémon learnable skill pools to own element + canonical TMs while letting omni-learners (Mew/Arceus/Mewtwo) learn all 32 moves', () => {
    // Every skill defines an authentic PokemonElement for STAB & compatibility checks
    for (const sid of ALL_SURVIVOR_SKILL_IDS) {
      expect(SURVIVOR_SKILLS[sid].element).toBeTruthy();
    }

    const pikachuPool = getLearnableSkillsForPokemon('pikachu', 'electric');
    expect(pikachuPool).toContain('thunderbolt');
    expect(pikachuPool).toContain('volt_tackle');
    expect(pikachuPool).toContain('swift_volley'); // Universal TM
    expect(pikachuPool).not.toContain('fireball');
    expect(pikachuPool).not.toContain('hydro_pump');
    expect(pikachuPool).not.toContain('razor_leaf');
    // Own-element STAB moves appear first in the sorted learnset
    expect(SURVIVOR_SKILLS[pikachuPool[0]].element).toBe('electric');

    const charmanderPool = getLearnableSkillsForPokemon('charmander', 'fire');
    expect(charmanderPool).toContain('flamethrower');
    expect(charmanderPool).toContain('solar_beam'); // Authentic Fire TM coverage
    expect(charmanderPool).not.toContain('water_pulse');
    expect(charmanderPool).not.toContain('blizzard');

    const bulbasaurPool = getLearnableSkillsForPokemon('bulbasaur', 'grass');
    expect(bulbasaurPool).toContain('razor_leaf');
    expect(bulbasaurPool).toContain('giga_drain');
    expect(bulbasaurPool).toContain('sludge_bomb');
    expect(bulbasaurPool).not.toContain('flamethrower');
    expect(bulbasaurPool).not.toContain('hydro_pump');

    // Mythical omni-learners can learn all skills (attack + support)
    expect(isOmniLearnPokemon('mew')).toBe(true);
    expect(isOmniLearnPokemon('pikachu')).toBe(false);
    const mewPool = getLearnableSkillsForPokemon('mew', 'psychic');
    expect(mewPool.length).toBe(ALL_SURVIVOR_SKILL_IDS.length);

    // Every Pokémon gets its authentic official Gen 1–Gen 9 evolutionary learnset (attacks + support + iconic moves!)
    expect(pikachuPool).toContain('thunder_wave');
    expect(pikachuPool).toContain('agility');
    expect(pikachuPool).toContain('iron_tail');
    expect(pikachuPool).toContain('nasty_plot');
    expect(pikachuPool).toContain('m_10_000_000_volt_thunderbolt');
    expect(charmanderPool).toContain('will_o_wisp');
    expect(charmanderPool).toContain('swords_dance');
    expect(charmanderPool).toContain('fire_blast');
    expect(charmanderPool).toContain('dragon_dance');
    expect(charmanderPool).toContain('roost');
    expect(bulbasaurPool).toContain('synthesis');
    expect(bulbasaurPool).toContain('sleep_powder');
    expect(bulbasaurPool).toContain('leech_seed');
    expect(bulbasaurPool).toContain('frenzy_plant');
    const snorlaxPool = getLearnableSkillsForPokemon('munchlax', 'normal', 'tank');
    expect(snorlaxPool).toContain('body_slam');
    expect(snorlaxPool).toContain('belly_drum');
    expect(snorlaxPool).toContain('rest');
    expect(snorlaxPool).toContain('pulverizing_pancake');
    const squirtlePool = getLearnableSkillsForPokemon('squirtle', 'water', 'tank');
    expect(squirtlePool).toContain('aqua_ring');
    expect(squirtlePool).toContain('follow_me');
    expect(squirtlePool).toContain('shell_smash');
    const clefairyPool = getLearnableSkillsForPokemon('clefairy', 'fairy', 'support');
    expect(clefairyPool).toContain('heal_bell');
    expect(clefairyPool).toContain('helping_hand');
    expect(clefairyPool).toContain('reflect_screen');
    expect(clefairyPool).toContain('cosmic_power');
    const dratiniPool = getLearnableSkillsForPokemon('dratini', 'dragon');
    expect(dratiniPool).toContain('dragon_dance');
    expect(dratiniPool).toContain('extreme_speed');
  });

  it('keeps isRogueWildernessMode3D true even if activeRogueWorldMap outlives seed state across HMR', () => {
    setActiveGeoTerrainOrigin(null);
    setRogueWildernessSeed3D(null);
    expect(isRogueWildernessMode3D()).toBe(false);

    // Simulate Vite HMR reloading survivorsTactics while rogueWorldGen3D keeps activeRogueWorldMap
    const world = generateRogueWorldMap(333, -777, 'verdant_forest');
    setActiveRogueWorldMap3D(world);
    expect(isRogueWildernessMode3D()).toBe(true);
    expect(isNearAnyRoadOrRailForFlora3D(0, -20)).toBe(false);

    // Clearing via setRogueWildernessSeed3D(null) resets both cleanly
    setRogueWildernessSeed3D(null);
    expect(isRogueWildernessMode3D()).toBe(false);
    expect(getActiveRogueWorldMap3D()).toBeNull();
  });
});
