import { describe, expect, it } from 'vitest';
import { SPECIES_CATALOG } from './catalog';
import {
  buildEcologicalSpawnPool3D,
  classifySpeciesMinEcologyTier3D,
  planEcologicalSpawnBatch3D,
  resolveWildEcologyStage3D,
} from './ecologicalWildSpawns3D';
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
});
