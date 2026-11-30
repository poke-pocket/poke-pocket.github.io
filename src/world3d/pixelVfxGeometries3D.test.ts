import { describe, expect, it } from 'vitest';
import {
  createCrossedPixelRibbonGeometry,
  createVoxelIceShardVariants3D,
  createVoxelSpikeVariants3D,
  getSharedPixelVfxGeometries,
} from './pixelVfxGeometries3D';

describe('Pixel-art and MagicaVoxel 3D attack VFX geometries', () => {
  it('builds a lightweight 4-triangle crossed pixel ribbon with unit extents', () => {
    const geo = createCrossedPixelRibbonGeometry(2, 1, false);
    const pos = geo.attributes.position;
    expect(pos.count).toBe(8);
    expect(geo.index?.count).toBe(12); // 4 triangles
    geo.computeBoundingBox();
    expect(geo.boundingBox!.min.x).toBeCloseTo(-1, 3);
    expect(geo.boundingBox!.max.x).toBeCloseTo(1, 3);
    expect(geo.boundingBox!.min.y).toBeCloseTo(-0.5, 3);
    expect(geo.boundingBox!.max.y).toBeCloseTo(0.5, 3);
    expect(geo.boundingBox!.min.z).toBeCloseTo(-1, 3);
    expect(geo.boundingBox!.max.z).toBeCloseTo(1, 3);

    const botGeo = createCrossedPixelRibbonGeometry(2, 1, true);
    botGeo.computeBoundingBox();
    expect(botGeo.boundingBox!.min.y).toBeCloseTo(0, 3);
    expect(botGeo.boundingBox!.max.y).toBeCloseTo(1, 3);
  });

  it('sculpts 3 distinct asymmetric MagicaVoxel crag spikes and 3 glacial ice shards with vertex colors', () => {
    const spikes = createVoxelSpikeVariants3D();
    expect(spikes).toHaveLength(3);
    const spikeCounts = spikes.map((g) => {
      expect(g.attributes.position.count).toBeGreaterThan(24);
      expect(g.attributes.color).toBeDefined();
      g.computeBoundingBox();
      expect(g.boundingBox!.min.y).toBeGreaterThanOrEqual(-0.01);
      expect(g.boundingBox!.max.y).toBeGreaterThan(0.85);
      return g.attributes.position.count;
    });
    // Distinct asymmetric sculpts (not identical cloned copies)
    expect(new Set(spikeCounts).size).toBeGreaterThanOrEqual(2);

    const shards = createVoxelIceShardVariants3D();
    expect(shards).toHaveLength(3);
    for (const g of shards) {
      expect(g.attributes.position.count).toBeGreaterThan(24);
      expect(g.attributes.color).toBeDefined();
    }
  });

  it('caches shared pixel VFX geometry bundle cleanly', () => {
    const a = getSharedPixelVfxGeometries();
    const b = getSharedPixelVfxGeometries();
    expect(a).toBe(b);
    expect(a.voxelSpikeGeos).toHaveLength(3);
    expect(a.voxelIceShardGeos).toHaveLength(3);
  });
});
