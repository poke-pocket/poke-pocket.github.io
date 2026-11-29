import { afterEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_GEO_ORIGIN,
  getActiveGeoTerrainOrigin,
  sampleGeoTerrainHeight3D,
  setActiveGeoTerrainOrigin,
} from '../data/geoTerrain3D';
import {
  getTerrainHeight3D,
  isNearAnyRoadOrRailForFlora3D,
  isRogueWildernessMode3D,
  registerActiveTownRoadLayouts3D,
  setRogueWildernessSeed3D,
} from '../data/survivorsTactics';

describe('Random Adventure Mode pure wilderness isolation', () => {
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
    setRogueWildernessSeed3D({ ox: 1200, oz: -840 });

    expect(isRogueWildernessMode3D()).toBe(true);
    // Point directly on old Shanghai South Gate expressway must NOT be flagged as a paved road
    expect(isNearAnyRoadOrRailForFlora3D(0, -20)).toBe(false);

    const hSeedA = getTerrainHeight3D(64, -140);
    setRogueWildernessSeed3D({ ox: -2450, oz: 1710 });
    const hSeedB = getTerrainHeight3D(64, -140);

    expect(hSeedA).not.toBe(hSeedB);
  });
});
