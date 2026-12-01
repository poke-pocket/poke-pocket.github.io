import { describe, expect, it } from 'vitest';
import { SPECIES_CATALOG } from './catalog';
import {
  PHYSICAL_BIOME_HABITATS,
  SOLAR_FEATURED_SPECIES,
  SYMBIOTIC_COMPANION_GROUPS,
  WEATHER_FEATURED_SPECIES,
  buildEcologicalSpawnPool3D,
  classifySpeciesMinEcologyTier3D,
  classifySpeciesSocialEcology3D,
  getSymbioticPartners3D,
  isAerialSpecies3D,
  planEcologicalSpawnBatch3D,
  resolveWildEcologyStage3D,
} from './ecologicalWildSpawns3D';
import type { RoguePhysicalBiomeId } from '../world3d/rogueWorldGen3D';
import type { SpeciesId } from '../types/pet';
import {
  GAME_DAY_CYCLE_REAL_SECONDS,
  computeAcceleratedDayMinutes,
  computeSolarDayNight,
} from '../utils/solarDayNight3D';
import { resolveRogueDynamicWeather3D } from '../utils/rogueDynamicWeather3D';

describe('12-minute day cycle, dynamic rogue weather & multi-dimensional wild spawning', () => {
  it('runs a 1:120 accelerated day-night cycle (12 real minutes = 24 in-game hours)', () => {
    expect(GAME_DAY_CYCLE_REAL_SECONDS).toBe(720);
    // Start at 08:00 (480 min)
    expect(computeAcceleratedDayMinutes(0, 480)).toBe(480);
    // +3 real minutes (180s) -> +6 in-game hours -> 14:00 (840 min)
    expect(computeAcceleratedDayMinutes(180, 480)).toBe(840);
    // +6 real minutes (360s) -> +12 in-game hours -> 20:00 (1200 min)
    expect(computeAcceleratedDayMinutes(360, 480)).toBe(1200);
    // +12 real minutes (720s) -> wraps cleanly back to 08:00 (480 min)
    expect(computeAcceleratedDayMinutes(720, 480)).toBe(480);

    const noon = computeSolarDayNight(31.23, 121.47, Date.UTC(2026, 5, 15, 0, 0, 0), 'cycle', 720);
    const midnight = computeSolarDayNight(31.23, 121.47, Date.UTC(2026, 5, 15, 0, 0, 0), 'cycle', 60);
    expect(noon.phase).toBe('day');
    expect(midnight.phase).toBe('night');
  });

  it('rotates biome-authentic dynamic weather across slots in Random World', () => {
    const snowSlot = resolveRogueDynamicWeather3D({
      seedKey: 'seed-alpha',
      elapsedSec: 0,
      physicalBiome: 'polar_ice',
      phase: 'day',
      locationLabel: '极地冰原',
    });
    expect(snowSlot.info.kind).toBe('snow');
    expect(snowSlot.info.tempC).toBeLessThan(2);

    const seenKinds = new Set<string>();
    let prev = undefined;
    for (let s = 0; s < 8; s++) {
      const res = resolveRogueDynamicWeather3D({
        seedKey: 'seed-temp-forest',
        elapsedSec: s * 110,
        physicalBiome: 'temperate_forest',
        phase: s % 2 === 0 ? 'day' : 'night',
        locationLabel: '温带林海',
        prevKind: prev,
      });
      seenKinds.add(res.info.kind);
      prev = res.info.kind;
    }
    expect(seenKinds.size).toBeGreaterThanOrEqual(3);
  });

  it('progresses wild ecology across 4 stages as time and level advance', () => {
    expect(resolveWildEcologyStage3D(20, 1).stage).toBe(1);
    expect(resolveWildEcologyStage3D(200, 2).stage).toBe(2);
    expect(resolveWildEcologyStage3D(420, 3).stage).toBe(3);
    expect(resolveWildEcologyStage3D(700, 6).stage).toBe(4);
  });

  it('strongly shifts wild spawn weights by terrain, weather, and day-night phase', () => {
    const stormPool = buildEcologicalSpawnPool3D({
      physicalBiome: 'temperate_grassland',
      weather: 'storm',
      dayPhase: 'day',
      stage: 2,
      inWater: false,
    });
    const clearPool = buildEcologicalSpawnPool3D({
      physicalBiome: 'temperate_grassland',
      weather: 'clear',
      dayPhase: 'day',
      stage: 2,
      inWater: false,
    });
    const elecShare = (pool: typeof stormPool) => {
      const total = pool.reduce((s, e) => s + e.weight, 0);
      const elec = pool
        .filter((e) => SPECIES_CATALOG[e.species].element === 'electric')
        .reduce((s, e) => s + e.weight, 0);
      return elec / total;
    };
    expect(elecShare(stormPool)).toBeGreaterThan(elecShare(clearPool) * 2.2);

    const nightPool = buildEcologicalSpawnPool3D({
      physicalBiome: 'temperate_forest',
      weather: 'cloudy',
      dayPhase: 'night',
      stage: 2,
      inWater: false,
    });
    const dayPool = buildEcologicalSpawnPool3D({
      physicalBiome: 'temperate_forest',
      weather: 'clear',
      dayPhase: 'day',
      stage: 2,
      inWater: false,
    });
    const ghostShare = (pool: typeof nightPool) => {
      const total = pool.reduce((s, e) => s + e.weight, 0);
      const ghost = pool
        .filter((e) => SPECIES_CATALOG[e.species].element === 'ghost')
        .reduce((s, e) => s + e.weight, 0);
      return ghost / total;
    };
    expect(ghostShare(nightPool)).toBeGreaterThan(ghostShare(dayPool) * 3.0);

    const snowPool = buildEcologicalSpawnPool3D({
      physicalBiome: 'polar_ice',
      weather: 'snow',
      dayPhase: 'day',
      stage: 3,
      inWater: false,
    });
    expect(snowPool.some((e) => e.species === 'lapras' || e.species === 'swinub' || e.species === 'seel')).toBe(true);
  });

  it('plans cohesive same-species packs with optional Alpha leaders in later stages', () => {
    // Fixed low-roll deterministic RNG triggers pack + alpha leader cleanly
    let step = 0;
    const seq = [0.05, 0.1, 0.05, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8];
    const rng = () => seq[step++ % seq.length];
    const plan = planEcologicalSpawnBatch3D({
      physicalBiome: 'temperate_forest',
      weather: 'rain',
      dayPhase: 'dusk',
      elapsedSec: 390,
      runLevel: 4,
      inWater: false,
      count: 3,
      isSurge: false,
      rng,
    });
    expect(plan.stageMeta.stage).toBe(3);
    expect(plan.spawns.length).toBe(3);
    // All 3 members of a cohesive pack share the same species
    expect(new Set(plan.spawns.map((s) => s.species)).size).toBe(1);
    expect(plan.spawns[0].isPackLeader).toBe(true);
    expect(plan.spawns.every((s) => Boolean(SPECIES_CATALOG[s.species]))).toBe(true);
  });

  it('strictly blocks SSR legendaries/mythicals (e.g. Arceus) and Paradox Pokemon from early stages', () => {
    const allSpecies = Object.keys(SPECIES_CATALOG) as SpeciesId[];
    if (SPECIES_CATALOG['arceus' as SpeciesId]) {
      expect(classifySpeciesMinEcologyTier3D('arceus' as SpeciesId)).toBe(4);
    }
    if (SPECIES_CATALOG['screamtail' as SpeciesId]) {
      expect(classifySpeciesMinEcologyTier3D('screamtail' as SpeciesId)).toBe(3);
    }

    // Even when fallbackWildPool contains ALL 1,025 National Dex species:
    // Stage 1 must ONLY spawn Tier 1 common 'R' wild Pokémon (ZERO SSR, ZERO SR, ZERO Paradox!)
    const s1Pool = buildEcologicalSpawnPool3D({
      physicalBiome: 'temperate_forest',
      weather: 'clear',
      dayPhase: 'day',
      stage: 1,
      inWater: false,
      fallbackWildPool: allSpecies,
    });
    expect(s1Pool.length).toBeGreaterThan(5);
    for (const entry of s1Pool) {
      const m = SPECIES_CATALOG[entry.species];
      expect(m.rarity).toBe('R');
      expect(m.trait?.includes('悖谬')).toBeFalsy();
      expect(classifySpeciesMinEcologyTier3D(entry.species)).toBe(1);
    }

    // Stage 2 & Stage 3 must STILL contain ZERO SSR legendaries/mythicals!
    for (const st of [2, 3] as const) {
      const pool = buildEcologicalSpawnPool3D({
        physicalBiome: 'temperate_grassland',
        weather: 'storm',
        dayPhase: 'night',
        stage: st,
        inWater: false,
        fallbackWildPool: allSpecies,
      });
      for (const entry of pool) {
        expect(SPECIES_CATALOG[entry.species].rarity).not.toBe('SSR');
        expect(classifySpeciesMinEcologyTier3D(entry.species)).toBeLessThanOrEqual(st);
      }
    }
  });

  it('validates 100% of habitat/weather/solar species IDs and Stage 1 tier balance across all 17 biomes', () => {
    const allBiomes = Object.keys(PHYSICAL_BIOME_HABITATS) as RoguePhysicalBiomeId[];
    expect(allBiomes.length).toBe(17);

    // 1. Every curated species ID across all tables must exist in SPECIES_CATALOG (zero dead IDs!)
    const checkTable = (table: Record<string, { tier1: string[]; tier2: string[]; tier3: string[]; tier4: string[] }>) => {
      for (const [key, entry] of Object.entries(table)) {
        for (const id of [...entry.tier1, ...entry.tier2, ...entry.tier3, ...entry.tier4]) {
          expect(SPECIES_CATALOG[id as SpeciesId], `Invalid species ID "${id}" in "${key}"`).toBeDefined();
        }
      }
    };
    checkTable(PHYSICAL_BIOME_HABITATS);
    checkTable(WEATHER_FEATURED_SPECIES);
    checkTable(SOLAR_FEATURED_SPECIES);

    // 2. Ultra Beasts (including 'R'-rarity ones) strictly tier 4; Paradox strictly tier 3; standalone final evos >= tier 2
    for (const ub of ['nihilego', 'buzzwole', 'pheromosa', 'xurkitree', 'celesteela', 'kartana', 'guzzlord', 'poipole', 'stakataka', 'blacephalon']) {
      if (SPECIES_CATALOG[ub as SpeciesId]) {
        expect(classifySpeciesMinEcologyTier3D(ub as SpeciesId), `UB ${ub} must be tier 4`).toBe(4);
      }
    }
    for (const px of ['screamtail', 'brutebonnet', 'fluttermane', 'ironbundle', 'ironmoth', 'ironvaliant']) {
      if (SPECIES_CATALOG[px as SpeciesId]) {
        expect(classifySpeciesMinEcologyTier3D(px as SpeciesId), `Paradox ${px} must be tier 3`).toBe(3);
      }
    }
    for (const ev of ['crobat', 'steelix', 'scizor', 'sneasler', 'perrserker', 'appletun']) {
      if (SPECIES_CATALOG[ev as SpeciesId]) {
        expect(classifySpeciesMinEcologyTier3D(ev as SpeciesId), `Standalone evo ${ev} must be >= tier 2`).toBeGreaterThanOrEqual(2);
      }
    }

    // 3. Every single one of the 17 biomes must yield >= 4 pure-'R' Tier 1 species in Stage 1
    const allSpecies = Object.keys(SPECIES_CATALOG) as SpeciesId[];
    for (const biome of allBiomes) {
      const inWater = biome === 'deep_ocean' || biome === 'shallow_ocean' || biome === 'river' || biome === 'inland_lake';
      const s1Pool = buildEcologicalSpawnPool3D({
        physicalBiome: biome,
        weather: 'clear',
        dayPhase: 'day',
        stage: 1,
        inWater,
        fallbackWildPool: allSpecies,
      });
      expect(s1Pool.length, `Biome "${biome}" Stage 1 pool too small`).toBeGreaterThanOrEqual(4);
      for (const entry of s1Pool) {
        expect(SPECIES_CATALOG[entry.species].rarity, `Non-R species "${entry.species}" in "${biome}" Stage 1`).toBe('R');
        expect(classifySpeciesMinEcologyTier3D(entry.species)).toBe(1);
      }

      // Dynamic weather across all 17 biomes × 4 phases must produce finite temps & valid info
      for (const phase of ['dawn', 'day', 'dusk', 'night'] as const) {
        const w = resolveRogueDynamicWeather3D({
          seedKey: `audit-${biome}`,
          elapsedSec: 120,
          physicalBiome: biome,
          phase,
          locationLabel: biome,
        });
        expect(Number.isFinite(w.info.tempC)).toBe(true);
        expect(w.info.label.length).toBeGreaterThan(0);
      }
    }
  });

  it('caps Stage 1 quality at uncommon (zero elite/epic spawns in the opening 2.5 minutes)', () => {
    let s = 9001;
    const rng = () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
    let sawLeader = false;
    for (let i = 0; i < 120; i++) {
      const plan = planEcologicalSpawnBatch3D({
        physicalBiome: 'temperate_grassland',
        weather: 'clear',
        dayPhase: 'day',
        elapsedSec: 15,
        runLevel: 1,
        inWater: false,
        count: 4,
        isSurge: i % 10 === 0,
        rng,
      });
      expect(plan.stageMeta.stage).toBe(1);
      for (const sp of plan.spawns) {
        expect(['normal', 'uncommon']).toContain(sp.forcedQuality);
        if (sp.isPackLeader) {
          sawLeader = true;
          expect(sp.forcedQuality).toBe('uncommon');
        }
      }
    }
    expect(sawLeader).toBe(true);
  });

  it('classifies gregarious herds, symbiotic companions, solitary apexes, and aerial sky species accurately', () => {
    // 1. Every species in SYMBIOTIC_COMPANION_GROUPS must exist in SPECIES_CATALOG
    for (const grp of SYMBIOTIC_COMPANION_GROUPS) {
      for (const id of grp) {
        expect(SPECIES_CATALOG[id as SpeciesId], `Dead symbiotic species ID "${id}"`).toBeDefined();
      }
    }

    // 2. Social grouping instincts
    expect(classifySpeciesSocialEcology3D('tauros')).toBe('herd');
    expect(classifySpeciesSocialEcology3D('pidgey')).toBe('herd');
    expect(classifySpeciesSocialEcology3D('scyther')).toBe('solitary');
    expect(classifySpeciesSocialEcology3D('plusle' as SpeciesId)).toBe('symbiotic');
    expect(getSymbioticPartners3D('tauros', 3)).toContain('miltank');
    expect(getSymbioticPartners3D('caterpie', 1)).toContain('weedle');
    expect(getSymbioticPartners3D('nidoran', 2)).toContain('nidoranf');

    // 3. Aerial flight detection (birds, levitators, winged adult evolutions; excludes flightless Doduo)
    expect(isAerialSpecies3D('pidgey', 'baby')).toBe(true);
    expect(isAerialSpecies3D('zubat', 'baby')).toBe(true);
    expect(isAerialSpecies3D('gastly', 'baby')).toBe(true);
    expect(isAerialSpecies3D('charmander', 'baby')).toBe(false);
    expect(isAerialSpecies3D('charmander', 'adult')).toBe(true);
    expect(isAerialSpecies3D('doduo', 'baby')).toBe(false);

    // 4. Open-sky biomes naturally spawn both aerial flocks & symbiotic mixed communities over repeated batches
    let s = 20261201;
    const rng = () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
    let sawAerial = 0;
    let sawSymbiotic = 0;
    let sawHerd = 0;
    for (let i = 0; i < 120; i++) {
      const plan = planEcologicalSpawnBatch3D({
        physicalBiome: 'temperate_grassland',
        weather: i % 3 === 0 ? 'windy' : 'clear',
        dayPhase: i % 4 === 0 ? 'night' : 'day',
        elapsedSec: 260,
        runLevel: 3,
        inWater: false,
        count: 4,
        isSurge: false,
        rng,
      });
      for (const sp of plan.spawns) {
        if (sp.isAerial) sawAerial += 1;
        if (sp.socialGroupKind === 'symbiotic') sawSymbiotic += 1;
        if (sp.socialGroupKind === 'herd') sawHerd += 1;
      }
    }
    expect(sawAerial).toBeGreaterThan(25);
    expect(sawSymbiotic).toBeGreaterThan(5);
    expect(sawHerd).toBeGreaterThan(25);
  });
});
