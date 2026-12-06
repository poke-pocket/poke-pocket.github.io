import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createPhysicalParticleField3D } from './physicalParticleField3D';
import { createWorldSurfaceAccumulation3D } from './worldSurfaceAccumulation3D';
import type { DestructionWeatherContext } from './worldDestructionState3D';

const COLD_WEATHER: DestructionWeatherContext = {
  weatherKind: 'snow',
  wetness: 0.1,
  snowCover: 0.8,
  heatDry: 0,
  tempC: -5,
};

const HOT_SUN: DestructionWeatherContext = {
  weatherKind: 'clear',
  wetness: 0,
  snowCover: 0,
  heatDry: 0.9,
  tempC: 36,
};

describe('WorldSurfaceAccumulation3D — Separate Real 3D Snowdrifts & Pooled Water Sheets', () => {
  it('stacks snowdrifts & pooled water infinitely ON TOP of untouched ground, melts snow with fire, and freezes water with ice', () => {
    const scene = new THREE.Scene();
    const particles = createPhysicalParticleField3D(scene);
    const groundY = (x: number, z: number) => 0.5 + Math.sin(x * 0.1) * Math.cos(z * 0.1) * 0.4;

    const accum = createWorldSurfaceAccumulation3D({
      root: scene,
      particles,
      getTerrainHeight: groundY,
      span: 80,
      segs: 40,
    });
    accum.setCenter(0, 0);

    // 1. Both layers stay excluded from solid ground raycasting so characters wade naturally!
    expect(accum.snowMesh.userData.noGround).toBe(true);
    expect(accum.waterMesh.userData.noGround).toBe(true);

    // 2. Stack Blizzard snowdrifts 5 times at (4, -4): accumulates smoothly & stacks past 1.5m!
    let prevSnow = 0;
    for (let i = 0; i < 5; i++) {
      accum.addDeposit({
        kind: 'snow',
        x: 4,
        z: -4,
        radius: 4.5,
        thickness: 0.45,
        instant: true,
      });
      const depth = accum.sampleDepthAt(4, -4).snow;
      expect(depth).toBeGreaterThan(prevSnow + 0.2);
      prevSnow = depth;
    }
    expect(prevSnow).toBeGreaterThan(1.5);
    expect(accum.snowMesh.visible).toBe(true);

    // 3. Fire melts snowdrift into real pooled meltwater + steam!
    const meltRes = accum.applyElementalReaction({
      kind: 'fire',
      x: 4,
      z: -4,
      radius: 4.5,
      power: 90,
    });
    expect(meltRes.meltedSnow).toBeGreaterThan(0.2);
    accum.tick(0.6, 1.0, COLD_WEATHER, 'permanent');
    expect(accum.sampleDepthAt(4, -4).water).toBeGreaterThan(0.05);
    expect(accum.waterMesh.visible).toBe(true);

    // 4. Pooled Surf / Hydro Pump water freezes into snow/ice layer when hit by Ice!
    accum.addDeposit({
      kind: 'water',
      x: -10,
      z: 6,
      radius: 5.0,
      thickness: 0.45,
      instant: true,
    });
    expect(accum.sampleDepthAt(-10, 6).water).toBeGreaterThan(0.3);
    const freezeRes = accum.applyElementalReaction({
      kind: 'ice',
      x: -10,
      z: 6,
      radius: 5.0,
      power: 90,
    });
    expect(freezeRes.frozenWater).toBeGreaterThan(0.3);
    accum.tick(0.7, 2.0, COLD_WEATHER, 'permanent');
    expect(accum.sampleDepthAt(-10, 6).snow).toBeGreaterThan(0.3);
    expect(accum.sampleDepthAt(-10, 6).water).toBe(0);

    // 5. Hot sun weather melts & evaporates accumulation layers cleanly during fast-forward recovery!
    const beforeHotSnow = accum.sampleDepthAt(-10, 6).snow;
    for (let s = 0; s < 40; s++) accum.tick(0.25, 3 + s * 0.25, HOT_SUN, 'fast');
    expect(accum.sampleDepthAt(-10, 6).snow).toBeLessThan(beforeHotSnow);

    accum.dispose();
    particles.dispose();
  });
});
