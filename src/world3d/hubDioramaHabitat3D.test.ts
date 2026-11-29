import { describe, expect, it } from 'vitest';
import { classifyHubDioramaHabitat3D, selectHabitatSpeciesPool } from './hubDioramaHabitat3D';
import { buildUrbanRegion } from './urbanGround3D';
import type { SpeciesId } from '../types/pet';

const SAMPLE_URBAN_REGION = buildUrbanRegion(
  {
    centerX: 0,
    centerZ: 0,
    lots: [
      { x: 40, z: 40 },
      { x: -120, z: 90 },
      { x: 240, z: -180 },
      { x: -320, z: -260 },
      { x: 420, z: 310 },
    ],
    parks: [{ x: 110, z: -80, w: 44, d: 36 }],
  },
  340,
);

const SHANGHAI_POOL: SpeciesId[] = [
  'pikachu',
  'charmander',
  'squirtle',
  'chimchar',
  'bronzor',
  'magnemite',
  'electabuzz',
  'porygon',
  'eevee',
];

describe('Hub diorama location-aware habitat ecology', () => {
  it('suppresses wild swarms & burrowing Pokémon inside dense downtown city streets', () => {
    const profile = classifyHubDioramaHabitat3D({
      anchorX: -22,
      anchorZ: 12,
      biome: 'verdant_forest',
      realElevationM: 8,
      nearbyWaterCount: 0,
      urbanRegions: [SAMPLE_URBAN_REGION],
      insideTownSafeZone: true,
    });

    expect(profile.id).toBe('urban_core');
    expect(profile.roadStrollCount).toBe(0);
    expect(profile.meadowGrazeCount).toBe(0);
    expect(profile.burrowCount).toBe(0);
    expect(profile.urbanStrayCount).toBeLessThanOrEqual(1);
    expect(profile.aquaticMaxCount).toBe(0);
    // Any sky flyer over downtown stays high above skyscrapers (no low giant dragons clipping buildings)
    expect(profile.flybys.length).toBeLessThanOrEqual(1);
    expect(profile.flybys[0]?.alt).toBeGreaterThanOrEqual(24);
    expect(profile.flybys[0]?.sc).toBeLessThan(2.5);

    const pool = selectHabitatSpeciesPool(profile, SHANGHAI_POOL);
    expect(pool).toContain('pikachu');
    expect(pool).toContain('eevee');
  });

  it('allows a single aquatic Pokémon on an urban waterfront only when real water is nearby', () => {
    const profile = classifyHubDioramaHabitat3D({
      anchorX: 25,
      anchorZ: -15,
      biome: 'storm_coast',
      realElevationM: 4,
      nearbyWaterCount: 5,
      urbanRegions: [SAMPLE_URBAN_REGION],
      insideTownSafeZone: true,
    });

    expect(profile.id).toBe('urban_core');
    expect(profile.aquaticMaxCount).toBe(1);
    expect(profile.burrowCount).toBe(0);
  });

  it('hosts a small cozy group of park Pokémon inside a city park lawn', () => {
    const profile = classifyHubDioramaHabitat3D({
      anchorX: 112,
      anchorZ: -78,
      biome: 'verdant_forest',
      realElevationM: 6,
      nearbyWaterCount: 0,
      urbanRegions: [SAMPLE_URBAN_REGION],
      insideTownSafeZone: true,
    });

    expect(profile.id).toBe('urban_park');
    expect(profile.meadowGrazeCount).toBe(3);
    expect(profile.roadStrollCount).toBe(0);
    expect(profile.burrowCount).toBe(0);
    expect(profile.preferParkBounds).toBe(true);
    expect(profile.parkBounds).toBeDefined();
  });

  it('transitions cleanly at suburban edges between urban core and deep wilderness', () => {
    const edgeDist = SAMPLE_URBAN_REGION.outerRadius + 25;
    const profile = classifyHubDioramaHabitat3D({
      anchorX: edgeDist,
      anchorZ: 0,
      biome: 'verdant_forest',
      realElevationM: 12,
      nearbyWaterCount: 2,
      urbanRegions: [SAMPLE_URBAN_REGION],
      insideTownSafeZone: false,
    });

    expect(profile.id).toBe('suburb_edge');
    expect(profile.roadStrollCount + profile.meadowGrazeCount).toBeGreaterThan(2);
    expect(profile.burrowCount).toBe(1);
  });

  it('matches coastal, desert, alpine snowfield, volcanic, and forest wild habitats outside cities', () => {
    const coast = classifyHubDioramaHabitat3D({
      anchorX: 2500,
      anchorZ: 0,
      biome: 'storm_coast',
      realElevationM: 2,
      nearbyWaterCount: 10,
      urbanRegions: [SAMPLE_URBAN_REGION],
      insideTownSafeZone: false,
    });
    expect(coast.id).toBe('coastal_water');
    expect(coast.aquaticMaxCount).toBe(4);
    expect(coast.burrowCount).toBe(0);

    const desert = classifyHubDioramaHabitat3D({
      anchorX: 3000,
      anchorZ: 3000,
      biome: 'rocky_desert',
      realElevationM: 650,
      nearbyWaterCount: 0,
      urbanRegions: [SAMPLE_URBAN_REGION],
      insideTownSafeZone: false,
    });
    expect(desert.id).toBe('rocky_desert');
    expect(desert.burrowCount).toBeGreaterThanOrEqual(3);
    expect(desert.aquaticMaxCount).toBe(0);

    const alpine = classifyHubDioramaHabitat3D({
      anchorX: -3500,
      anchorZ: 1200,
      biome: 'sky_glacier',
      realElevationM: 2900,
      nearbyWaterCount: 0,
      urbanRegions: [SAMPLE_URBAN_REGION],
      insideTownSafeZone: false,
    });
    expect(alpine.id).toBe('sky_glacier');
    expect(alpine.burrowCount).toBe(0);
    expect(alpine.flybys.length).toBeGreaterThanOrEqual(2);

    const volcano = classifyHubDioramaHabitat3D({
      anchorX: 4000,
      anchorZ: -2000,
      biome: 'cinnabar_isle',
      realElevationM: 800,
      nearbyWaterCount: 0,
      urbanRegions: [SAMPLE_URBAN_REGION],
      insideTownSafeZone: false,
    });
    expect(volcano.id).toBe('cinnabar_isle');
    expect(volcano.aquaticMaxCount).toBe(0);

    const forest = classifyHubDioramaHabitat3D({
      anchorX: -2400,
      anchorZ: -1800,
      biome: 'verdant_forest',
      realElevationM: 120,
      nearbyWaterCount: 2,
      urbanRegions: [SAMPLE_URBAN_REGION],
      insideTownSafeZone: false,
    });
    expect(forest.id).toBe('verdant_forest');
    expect(forest.roadStrollCount + forest.meadowGrazeCount).toBeGreaterThanOrEqual(7);
    expect(forest.burrowCount).toBeGreaterThanOrEqual(2);
  });
});
