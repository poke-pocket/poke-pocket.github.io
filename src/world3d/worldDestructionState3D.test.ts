import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  createWorldDestructionManager3D,
  evaluateObjectDestruction3D,
  type DestructionWeatherContext,
} from './worldDestructionState3D';
import { resolveFloraPropCollisions3D, type DestructibleWorldPropRef } from '../components/arena3d/arenaFloraStreamer3D';

const CLEAR_WEATHER: DestructionWeatherContext = {
  weatherKind: 'clear',
  wetness: 0,
  snowCover: 0,
  heatDry: 0.1,
  tempC: 24,
};

const HOT_SUN_WEATHER: DestructionWeatherContext = {
  weatherKind: 'clear',
  wetness: 0,
  snowCover: 0,
  heatDry: 0.9,
  tempC: 36,
};

const RAIN_WEATHER: DestructionWeatherContext = {
  weatherKind: 'rain',
  wetness: 0.85,
  snowCover: 0,
  heatDry: 0,
  tempC: 18,
};

const SNOW_WEATHER: DestructionWeatherContext = {
  weatherKind: 'snow',
  wetness: 0.1,
  snowCover: 0.85,
  heatDry: 0,
  tempC: -6,
};

describe('WorldDestructionState3D — Dynamic Resistance, Craters & Natural Weather-Time Recovery', () => {
  it('computes dynamic resistance from Material Tier × 18-Type × Weather × Prior Status (never fixed!)', () => {
    // 1. Fire burns trees vastly harder than Water; Hot Sun boosts Fire vs Wood while Rain suppresses it
    const fireWoodClear = evaluateObjectDestruction3D({
      rawPower: 40,
      skillType: 'fire',
      material: 'tree_wood',
      weather: CLEAR_WEATHER,
    });
    const waterWoodClear = evaluateObjectDestruction3D({
      rawPower: 40,
      skillType: 'water',
      material: 'tree_wood',
      weather: CLEAR_WEATHER,
    });
    const fireWoodHot = evaluateObjectDestruction3D({
      rawPower: 40,
      skillType: 'fire',
      material: 'tree_wood',
      weather: HOT_SUN_WEATHER,
    });
    const fireWoodRain = evaluateObjectDestruction3D({
      rawPower: 40,
      skillType: 'fire',
      material: 'tree_wood',
      weather: RAIN_WEATHER,
    });
    expect(fireWoodClear.effectiveDamage).toBeGreaterThan(waterWoodClear.effectiveDamage * 5);
    expect(fireWoodHot.effectiveDamage).toBeGreaterThan(fireWoodClear.effectiveDamage * 1.3);
    expect(fireWoodRain.effectiveDamage).toBeLessThan(fireWoodClear.effectiveDamage * 0.6);
    expect(fireWoodClear.ignites).toBe(true);
    expect(fireWoodRain.ignites).toBe(false);

    // 2. Boulders resist Fire/Normal, fall fast to Fighting/Ground, and take thermal-shock bonus when Brittle!
    const fightRockIntact = evaluateObjectDestruction3D({
      rawPower: 40,
      skillType: 'fighting',
      material: 'rock_weathered',
      weather: CLEAR_WEATHER,
      priorStatus: 'intact',
    });
    const fightRockBrittle = evaluateObjectDestruction3D({
      rawPower: 40,
      skillType: 'fighting',
      material: 'rock_weathered',
      weather: CLEAR_WEATHER,
      priorStatus: 'brittle',
    });
    const fireRockIntact = evaluateObjectDestruction3D({
      rawPower: 40,
      skillType: 'fire',
      material: 'rock_weathered',
      weather: CLEAR_WEATHER,
    });
    const fightBasalt = evaluateObjectDestruction3D({
      rawPower: 40,
      skillType: 'fighting',
      material: 'rock_basalt',
      weather: CLEAR_WEATHER,
    });
    expect(fightRockIntact.effectiveDamage).toBeGreaterThan(fireRockIntact.effectiveDamage * 4);
    expect(fightRockBrittle.effectiveDamage).toBeGreaterThan(fightRockIntact.effectiveDamage * 1.4);
    expect(fightRockBrittle.shatterBonus).toBe(true);
    expect(fightBasalt.effectiveDamage).toBeLessThan(fightRockIntact.effectiveDamage);

    // 3. Urban protected surfaces block structural collapse cleanly
    const urbanHit = evaluateObjectDestruction3D({
      rawPower: 200,
      skillType: 'ground',
      material: 'protected_urban',
      weather: CLEAR_WEATHER,
    });
    expect(urbanHit.effectiveDamage).toBe(0);
    expect(urbanHit.groundDigMult).toBe(0);
  });

  it('carves real terrain craters with bowl depression, raised rim, urban protection & GPU surface state map', () => {
    const mgr = createWorldDestructionManager3D('overland');

    // Urban road/foundation protection blocks geometry collapse (stamps surface scorch only)
    const blocked = mgr.addCrater({
      x: 10,
      z: 10,
      radius: 3.5,
      depth: 1.5,
      biome: 'verdant_forest',
      urbanProtection: 0.95,
    });
    expect(blocked.applied).toBe(false);
    expect(mgr.sampleCraterOffset(10, 10)).toBe(0);
    expect(mgr.getStampCount()).toBe(1);

    // Wilderness crater carves genuine depression at center & subtle raised rim at 1.05R!
    const carved = mgr.addCrater({
      x: 40,
      z: -20,
      radius: 3.2,
      depth: 1.6,
      biome: 'verdant_forest',
      urbanProtection: 0,
    });
    expect(carved.applied).toBe(true);
    expect(mgr.sampleCraterOffset(40, -20)).toBeLessThan(-1.2);
    expect(mgr.sampleCraterOffset(40 + 3.3, -20)).toBeGreaterThan(0.05);
    expect(mgr.sampleCraterOffset(100, 100)).toBe(0);

    // Paint ice & scorch stamps and bake 128x128 GPU surface map
    mgr.addSurfaceStamp({ x: 40, z: -20, radius: 3.0, kind: 'ice', intensity: 0.9 });
    const baked = mgr.syncSurfaceMapAround(40, -20, true);
    expect(baked).toBe(true);
    expect(mgr.surfaceMapBounds.w).toBe(1);
    const s = mgr.sampleSurfaceState(40, -20);
    expect(s.ice).toBeGreaterThan(0.7);
    expect(s.craterDepth).toBeGreaterThan(1.2);

    mgr.dispose();
  });

  it('recovers scorch, ice, craters & felled trees naturally with weather & time and roundtrips snapshots', () => {
    const mgr = createWorldDestructionManager3D('overland');
    const t0 = 1_700_000_000_000;

    mgr.addSurfaceStamp({ x: 0, z: 0, radius: 3, kind: 'scorch', intensity: 0.9, nowMs: t0 });
    mgr.addSurfaceStamp({ x: 8, z: 0, radius: 3, kind: 'ice', intensity: 0.9, nowMs: t0 });
    mgr.addCrater({ x: 16, z: 0, radius: 3, depth: 1.5, biome: 'verdant_forest', nowMs: t0 });
    mgr.damageProp({
      id: 'tree_1_2',
      kind: 'tree',
      material: 'tree_wood',
      x: 4,
      z: 4,
      scale: 1,
      rawPower: 200,
      skillType: 'fire',
      weather: HOT_SUN_WEATHER,
      nowMs: t0,
    });
    expect(mgr.getPropRecord('tree_1_2')?.status).toBe('destroyed');

    // Export snapshot & reload into a fresh manager 120s later during Rain -> rain washes scorch & regrows trees!
    const snap = mgr.exportSnapshot(t0);
    const mgrRain = createWorldDestructionManager3D('overland');
    mgrRain.importSnapshot(snap, RAIN_WEATHER, 'normal', t0 + 120_000);
    expect(mgrRain.sampleSurfaceState(0, 0).scorch).toBeLessThan(0.15);
    expect(mgrRain.getPropRecord('tree_1_2')?.regrowProgress ?? 1).toBeGreaterThan(0.8);

    // Hot sun melts ice much faster than snow weather!
    const mgrHot = createWorldDestructionManager3D('overland');
    mgrHot.importSnapshot(snap, HOT_SUN_WEATHER, 'normal', t0 + 60_000);
    const mgrSnow = createWorldDestructionManager3D('overland');
    mgrSnow.importSnapshot(snap, SNOW_WEATHER, 'normal', t0 + 60_000);
    expect(mgrHot.sampleSurfaceState(8, 0).ice).toBeLessThan(mgrSnow.sampleSurfaceState(8, 0).ice);

    // Permanent mode preserves everything intact across elapsed time
    const mgrPerm = createWorldDestructionManager3D('overland');
    mgrPerm.importSnapshot(snap, RAIN_WEATHER, 'permanent', t0 + 300_000);
    expect(mgrPerm.getCraterCount()).toBe(1);
    expect(mgrPerm.sampleSurfaceState(0, 0).scorch).toBeGreaterThan(0.85);

    mgr.dispose();
    mgrRain.dispose();
    mgrHot.dispose();
    mgrSnow.dispose();
    mgrPerm.dispose();
  });

  it('enforces smooth circle-slide collisions on intact trees/boulders and clears them once destroyed or jumped over', () => {
    const boulderObj = new THREE.Object3D();
    const boulder: DestructibleWorldPropRef = {
      id: 'rock_1_1',
      kind: 'rock',
      material: 'rock_weathered',
      biome: 'verdant_forest',
      x: 10,
      y: 0,
      z: 0,
      width: 2.2,
      height: 1.5,
      scale: 1.2,
      colliderRadius: 0.95,
      rootObj: boulderObj,
      baseScaleX: 1,
      baseScaleY: 1,
      baseScaleZ: 1,
    };

    // Walking into intact boulder pushes player smoothly back to radius sum (0.54 + 0.95 = 1.49)
    const p1 = { x: 9.2, z: 0 };
    expect(resolveFloraPropCollisions3D(p1, 0.54, 0, [boulder])).toBe(true);
    expect(Math.hypot(p1.x - boulder.x, p1.z - boulder.z)).toBeCloseTo(1.49, 2);

    // Jumping cleanly above low boulder passes freely overhead
    const pAir = { x: 9.8, z: 0 };
    expect(resolveFloraPropCollisions3D(pAir, 0.54, 1.4, [boulder])).toBe(false);

    // Destroying the boulder removes its collision immediately so players can blast new paths!
    boulderObj.visible = false;
    boulderObj.userData.destroyed = true;
    const pAfter = { x: 9.8, z: 0 };
    expect(resolveFloraPropCollisions3D(pAfter, 0.54, 0, [boulder])).toBe(false);
    expect(pAfter.x).toBe(9.8);
  });
});
