import { describe, expect, it } from 'vitest';
import {
  computeParkGreenerySize3D,
  computeWildBoulderScale3D,
  computeWildPropScale3D,
  computeWildTreeScale3D,
  type WildTreeSizeTier,
} from './floraSizing3D';

describe('Multi-tier 3D flora, boulder, and park greenery sizing', () => {
  it('generates rich deterministic multi-tier wild tree sizes from saplings to towering ancient giants', () => {
    const tiers = new Set<WildTreeSizeTier>();
    let minH = Infinity;
    let maxH = -Infinity;
    let minSwayAtAncient = Infinity;
    let maxSwayAtSapling = -Infinity;

    for (let gx = -20; gx <= 20; gx++) {
      for (let gz = -20; gz <= 20; gz++) {
        const res = computeWildTreeScale3D({
          gx,
          gz,
          gy: 4,
          biome: 'verdant_forest',
          groveNoise: 0.55,
        });
        // Deterministic check
        const resRepeat = computeWildTreeScale3D({
          gx,
          gz,
          gy: 4,
          biome: 'verdant_forest',
          groveNoise: 0.55,
        });
        expect(res).toEqual(resRepeat);

        tiers.add(res.tier);
        minH = Math.min(minH, res.scaleY);
        maxH = Math.max(maxH, res.scaleY);
        if (res.tier === 'ancient') minSwayAtAncient = Math.min(minSwayAtAncient, res.swayAmp);
        if (res.tier === 'sapling') maxSwayAtSapling = Math.max(maxSwayAtSapling, res.swayAmp);
      }
    }

    expect(tiers).toEqual(new Set(['sapling', 'young', 'mature', 'tall', 'ancient']));
    expect(minH).toBeLessThan(0.68);
    expect(maxH).toBeGreaterThan(2.2);
    expect(maxH / minH).toBeGreaterThan(3.5);
    // Ancient giants sway more heavily and slowly than young saplings
    expect(minSwayAtAncient).toBeLessThan(maxSwayAtSapling * 0.6);
  });

  it('adapts tree scale ecologically across rainforest, desert, and high alpine treeline slopes', () => {
    let rainforestAvg = 0;
    let desertAvg = 0;
    let lowlandAvg = 0;
    let alpineAvg = 0;
    const count = 120;

    for (let i = 0; i < count; i++) {
      const gx = i * 3 - 150;
      const gz = i * 5 - 200;
      rainforestAvg += computeWildTreeScale3D({
        gx,
        gz,
        gy: 4,
        biome: 'verdant_forest',
        physicalBiome: 'tropical_rainforest',
        isRogueWorld: true,
      }).scaleY;
      desertAvg += computeWildTreeScale3D({
        gx,
        gz,
        gy: 4,
        biome: 'rocky_desert',
        physicalBiome: 'desert',
        isRogueWorld: true,
      }).scaleY;
      lowlandAvg += computeWildTreeScale3D({
        gx,
        gz,
        gy: 6,
        biome: 'verdant_forest',
        physicalBiome: 'taiga',
        isRogueWorld: true,
      }).scaleY;
      alpineAvg += computeWildTreeScale3D({
        gx,
        gz,
        gy: 34,
        biome: 'verdant_forest',
        physicalBiome: 'taiga',
        isRogueWorld: true,
      }).scaleY;
    }

    expect(rainforestAvg / count).toBeGreaterThan((desertAvg / count) * 1.4);
    expect(lowlandAvg / count).toBeGreaterThan((alpineAvg / count) * 1.2);
  });

  it('produces varied 3D boulder crags and diverse understory/shoreline prop sizes', () => {
    const rockTiers = new Set<string>();
    let minRock = Infinity;
    let maxRock = -Infinity;
    let nonUniformCount = 0;

    for (let i = 0; i < 160; i++) {
      const r = computeWildBoulderScale3D({
        gx: i * 7 - 500,
        gz: i * 11 - 400,
        gy: 10,
        slope: (i % 5) * 0.1,
        isMineable: i % 4 === 0,
      });
      rockTiers.add(r.tier);
      minRock = Math.min(minRock, r.scaleY);
      maxRock = Math.max(maxRock, r.scaleY);
      if (Math.abs(r.scaleX - r.scaleY) > 0.05 || Math.abs(r.scaleY - r.scaleZ) > 0.05) {
        nonUniformCount++;
      }
    }
    expect(rockTiers.size).toBe(4);
    expect(maxRock / minRock).toBeGreaterThan(3.0);
    expect(nonUniformCount).toBeGreaterThan(100);

    for (const kind of ['bush', 'stump', 'tall_grass', 'grass_tuft', 'flower', 'mushroom', 'lily_pad', 'reed'] as const) {
      let lo = Infinity;
      let hi = -Infinity;
      for (let i = 0; i < 100; i++) {
        const s = computeWildPropScale3D(kind, i * 13, i * 17, i % 3);
        lo = Math.min(lo, s.height);
        hi = Math.max(hi, s.height);
      }
      expect(hi / lo).toBeGreaterThan(1.8);
    }
  });

  it('varies urban park greenery sizes harmoniously with park footprint', () => {
    let minH = Infinity;
    let maxH = -Infinity;
    let companionBushes = 0;

    for (let p = 0; p < 12; p++) {
      for (let q = 0; q < 4; q++) {
        const res = computeParkGreenerySize3D({
          parkIndex: p,
          cornerIndex: q,
          styleIdx: p % 5,
          parkWidth: 28 + (p % 4) * 10,
          parkDepth: 28 + ((p + 1) % 4) * 10,
        });
        minH = Math.min(minH, res.treeH);
        maxH = Math.max(maxH, res.treeH);
        if (res.showCompanionBush) companionBushes++;
      }
    }

    expect(minH).toBeGreaterThanOrEqual(4.4);
    expect(maxH).toBeLessThanOrEqual(13.6);
    expect(maxH - minH).toBeGreaterThan(4.5);
    expect(companionBushes).toBeGreaterThan(10);
  });
});
