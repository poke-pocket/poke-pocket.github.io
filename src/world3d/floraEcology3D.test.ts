import { describe, expect, it } from 'vitest';
import {
  PHYSICAL_BIOME_FLORA_RECIPES,
  pickEcologicalTreeSpriteIdx3D,
  resolveFloraAltitudeZone3D,
  resolveFloraEcologyAt3D,
} from './floraEcology3D';
import type { RoguePhysicalBiomeId } from './rogueWorldGen3D';

describe('Ecological 3D plant community generation (floraEcology3D)', () => {
  it('defines finite multi-layer plant recipes for all 17 physical biomes', () => {
    const biomes = Object.keys(PHYSICAL_BIOME_FLORA_RECIPES) as RoguePhysicalBiomeId[];
    expect(biomes).toHaveLength(17);
    for (const pb of biomes) {
      const r = PHYSICAL_BIOME_FLORA_RECIPES[pb];
      for (const v of [r.tree, r.shrub, r.tallGrass, r.grassTuft, r.flower, r.mushroom, r.stump, r.rock, r.aquatic]) {
        expect(Number.isFinite(v)).toBe(true);
        expect(v).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('produces ultra-sparse trees and lush alpine grass/wildflowers in alpine meadows (both Rogue & Care worlds)', () => {
    // Rogue World alpine meadow (gy = 26)
    expect(resolveFloraAltitudeZone3D(26, true)).toBe('alpine_meadow');
    const rogueAlpine = resolveFloraEcologyAt3D({
      gy: 26,
      slope: 0.14,
      biome: 'verdant_forest',
      physicalBiome: 'temperate_grassland',
      isRogueWorld: true,
      moisture: 0.55,
      temperature: 0.35,
    });
    expect(rogueAlpine.altitudeZone).toBe('alpine_meadow');
    expect(rogueAlpine.tree).toBeLessThanOrEqual(0.08);
    expect(rogueAlpine.tallGrass).toBeGreaterThan(0.8);
    expect(rogueAlpine.flower).toBeGreaterThan(0.8);
    expect(rogueAlpine.treeGuild).toBe('conifer_hardy');
    expect(rogueAlpine.allowBerryTree).toBe(false);

    // Care/Real World alpine meadow (gy = 230)
    expect(resolveFloraAltitudeZone3D(230, false)).toBe('alpine_meadow');
    const careAlpine = resolveFloraEcologyAt3D({
      gy: 230,
      slope: 0.16,
      biome: 'verdant_forest',
      isRogueWorld: false,
    });
    expect(careAlpine.tree).toBeLessThanOrEqual(0.08);
    expect(careAlpine.grassTuft).toBeGreaterThan(0.9);
    expect(careAlpine.flower).toBeGreaterThan(0.85);
    expect(careAlpine.treeGuild).toBe('conifer_hardy');
  });

  it('strictly forbids soft greenery and trees on polar ice, snow peaks, and nival barren altitudes', () => {
    for (const pb of ['polar_ice', 'alpine_snow'] as const) {
      const eco = resolveFloraEcologyAt3D({
        gy: 12,
        slope: 0.1,
        biome: 'sky_glacier',
        physicalBiome: pb,
        isRogueWorld: true,
        moisture: 0.5,
        temperature: 0.05,
      });
      expect(eco.tree).toBe(0);
      expect(eco.shrub).toBe(0);
      expect(eco.tallGrass).toBe(0);
      expect(eco.flower).toBe(0);
      expect(eco.mushroom).toBe(0);
      expect(eco.stump).toBe(0);
      expect(eco.aquatic).toBe(0);
      expect(eco.rock).toBeGreaterThan(1.0);
    }

    const nivalPeak = resolveFloraEcologyAt3D({
      gy: 42,
      slope: 0.2,
      biome: 'verdant_forest',
      physicalBiome: 'temperate_forest',
      isRogueWorld: true,
    });
    expect(nivalPeak.altitudeZone).toBe('nival_barren');
    expect(nivalPeak.tree).toBe(0);
    expect(nivalPeak.flower).toBe(0);
    expect(nivalPeak.shrub).toBe(0);
  });

  it('strongly contrasts rainforests vs open grasslands vs deserts & volcanoes across all vegetation layers', () => {
    const rainforest = resolveFloraEcologyAt3D({
      gy: 4,
      slope: 0.08,
      biome: 'verdant_forest',
      physicalBiome: 'tropical_rainforest',
      isRogueWorld: true,
      moisture: 0.85,
      temperature: 0.85,
    });
    const grassland = resolveFloraEcologyAt3D({
      gy: 4,
      slope: 0.06,
      biome: 'verdant_forest',
      physicalBiome: 'temperate_grassland',
      isRogueWorld: true,
      moisture: 0.48,
      temperature: 0.55,
    });
    const desert = resolveFloraEcologyAt3D({
      gy: 4,
      slope: 0.08,
      biome: 'rocky_desert',
      physicalBiome: 'desert',
      isRogueWorld: true,
      moisture: 0.1,
      temperature: 0.9,
    });
    const caldera = resolveFloraEcologyAt3D({
      gy: 10,
      slope: 0.25,
      biome: 'cinnabar_isle',
      physicalBiome: 'volcanic_caldera',
      isRogueWorld: true,
      moisture: 0.15,
      temperature: 0.95,
    });

    // Rainforest has dramatically denser canopy & mushrooms than open grassland
    expect(rainforest.tree).toBeGreaterThan(grassland.tree * 8);
    expect(rainforest.mushroom).toBeGreaterThan(grassland.mushroom * 6);
    // Open grassland excels in tall grass & wildflowers while keeping trees very sparse
    expect(grassland.tree).toBeLessThan(0.2);
    expect(grassland.tallGrass).toBeGreaterThan(1.3);
    expect(grassland.flower).toBeGreaterThan(1.2);
    // Desert & volcano forbid wildflowers, mushrooms, stumps & aquatic lilies
    expect(desert.flower).toBe(0);
    expect(desert.mushroom).toBe(0);
    expect(desert.aquatic).toBe(0);
    expect(desert.treeGuild).toBe('arid_cactus');
    expect(caldera.shrub).toBe(0);
    expect(caldera.tallGrass).toBe(0);
    expect(caldera.rock).toBeGreaterThan(1.8);
  });

  it('selects hardy conifers/birches for subalpine guilds instead of cherry blossoms or willows', () => {
    const allowedConiferIndices = new Set([1, 4, 8]);
    for (let h2 = 0; h2 < 100; h2 += 7) {
      const idx = pickEcologicalTreeSpriteIdx3D('verdant_forest', 'conifer_hardy', 10, 0.3, h2);
      expect(allowedConiferIndices.has(idx)).toBe(true);
    }
    const allowedCactusIndices = new Set([0, 1, 3]);
    for (let h2 = 0; h2 < 100; h2 += 7) {
      const idx = pickEcologicalTreeSpriteIdx3D('rocky_desert', 'arid_cactus', 5, -0.4, h2);
      expect(allowedCactusIndices.has(idx)).toBe(true);
    }
  });
});
