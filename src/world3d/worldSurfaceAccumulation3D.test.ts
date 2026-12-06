import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createPhysicalParticleField3D } from './physicalParticleField3D';
import { PIXEL_STYLE_CAT_KEY } from './pixelStylePipeline3D';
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

describe('WorldSurfaceAccumulation3D — Real 3D Snowdrifts & Physically Accurate Liquid Water', () => {
  it('tags snow/water as terrain (never VFX overlay), keeps flat water thin (<=10cm), pools deeply inside craters, and stacks walkable snow', () => {
    const scene = new THREE.Scene();
    const particles = createPhysicalParticleField3D(scene);
    // Flat terrain everywhere EXCEPT a 1.6m deep crater bowl centered at (-10, 6)
    const groundY = (x: number, z: number) => {
      const d = Math.hypot(x + 10, z - 6);
      return d < 4.0 ? 1.0 - Math.cos((d / 4.0) * Math.PI * 0.5) * 1.6 : 1.0;
    };

    const accum = createWorldSurfaceAccumulation3D({
      root: scene,
      particles,
      getTerrainHeight: groundY,
      span: 80,
      segs: 40,
    });
    accum.setCenter(0, 0);

    // 1. All 3 accumulation layers stay excluded from solid ground raycasting AND tagged 'terrain' so they never paint over characters!
    expect(accum.snowMesh.userData.noGround).toBe(true);
    expect(accum.waterMesh.userData.noGround).toBe(true);
    expect(accum.sludgeMesh.userData.noGround).toBe(true);
    expect(accum.snowMesh.userData[PIXEL_STYLE_CAT_KEY]).toBe('terrain');
    expect(accum.waterMesh.userData[PIXEL_STYLE_CAT_KEY]).toBe('terrain');
    expect(accum.sludgeMesh.userData[PIXEL_STYLE_CAT_KEY]).toBe('terrain');

    // 2. Water on FLAT ground NEVER bulges into a floating dome even after 6 casts (stays realistic ankle-deep <= 0.10m!)
    for (let i = 0; i < 6; i++) {
      accum.addDeposit({
        kind: 'water',
        x: 12,
        z: 12,
        radius: 4.0,
        thickness: 0.55,
        instant: true,
      });
    }
    const flatWater = accum.sampleDepthAt(12, 12).water;
    expect(flatWater).toBeGreaterThan(0.05);
    expect(flatWater).toBeLessThanOrEqual(0.1);

    // 3. Water inside a REAL CRATER BOWL at (-10, 6) pools deeply & horizontally (> 0.45m deep pond!)
    accum.addDeposit({
      kind: 'water',
      x: -10,
      z: 6,
      radius: 4.5,
      thickness: 0.65,
      instant: true,
    });
    const craterWater = accum.sampleDepthAt(-10, 6).water;
    expect(craterWater).toBeGreaterThan(0.45);

    // 4. Stack Blizzard snowdrifts 8 times at (4, -4): spreads outward via Angle-of-Repose (no sharp needle!) & stays smoothly walkable!
    for (let i = 0; i < 8; i++) {
      accum.addDeposit({
        kind: 'snow',
        x: 4,
        z: -4,
        radius: 4.0,
        thickness: 0.65,
        instant: true,
      });
    }
    const peakSnow = accum.sampleDepthAt(4, -4).snow;
    const flankSnow = accum.sampleDepthAt(4 + 6.0, -4).snow;
    expect(peakSnow).toBeGreaterThan(1.3);
    // Outward spreading reaches well beyond original 4m radius!
    expect(flankSnow).toBeGreaterThan(0.2);
    // Slope from peak to 6m flank stays naturally bounded (never a vertical 70°+ spire!)
    expect((peakSnow - flankSnow) / 6.0).toBeLessThan(0.75);
    expect(accum.sampleWalkableSnowOffset(4, -4)).toBeCloseTo(peakSnow - 0.06, 2);
    expect(accum.snowMesh.visible).toBe(true);

    // 5. Fire melts snowdrift into real meltwater + steam!
    const meltRes = accum.applyElementalReaction({
      kind: 'fire',
      x: 4,
      z: -4,
      radius: 4.5,
      power: 90,
    });
    expect(meltRes.meltedSnow).toBeGreaterThan(0.2);
    accum.tick(0.6, 1.0, COLD_WEATHER, 'permanent');
    expect(accum.sampleDepthAt(4, -4).water).toBeGreaterThan(0.03);

    // 6. Ice flash-freezes pooled crater water straight into a raised snow/ice layer!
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

    // 7. Hot sun weather melts accumulation during recovery
    const beforeHotSnow = accum.sampleDepthAt(-10, 6).snow;
    for (let s = 0; s < 40; s++) accum.tick(0.25, 3 + s * 0.25, HOT_SUN, 'fast');
    expect(accum.sampleDepthAt(-10, 6).snow).toBeLessThan(beforeHotSnow);

    // 8. Poison deposits real 3D toxic sludge pools that react with Fire (ignition) & Fairy (purification)!
    accum.addDeposit({ kind: 'sludge', x: 0, z: 18, radius: 4.0, thickness: 0.55, instant: true });
    accum.addDeposit({ kind: 'sludge', x: 18, z: 0, radius: 4.0, thickness: 0.55, instant: true });
    expect(accum.sludgeMesh.visible).toBe(true);
    expect(accum.sampleDepthAt(0, 18).sludge).toBeGreaterThan(0.04);

    const igniteRes = accum.applyElementalReaction({ kind: 'fire', x: 0, z: 18, radius: 5.0, power: 90 });
    expect(igniteRes.ignitedSludge).toBeGreaterThan(0.2);
    expect(accum.sampleDepthAt(0, 18).sludge).toBe(0);

    const pureRes = accum.applyElementalReaction({ kind: 'fairy', x: 18, z: 0, radius: 5.0, power: 95 });
    expect(pureRes.purifiedSludge).toBeGreaterThan(0.2);
    expect(accum.sampleDepthAt(18, 0).sludge).toBe(0);

    accum.dispose();
    particles.dispose();
  });
});
