import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  createWorldDestructionManager3D,
  evalSingleCraterOffset,
  evaluateObjectDestruction3D,
  type DestructionWeatherContext,
} from './worldDestructionState3D';
import { resolveSkillLandformProfile3D } from './worldSkillInteraction3D';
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

    // Wilderness crater animates smoothly over time (never snaps abruptly on frame 0!)
    const carved = mgr.addCrater({
      x: 40,
      z: -20,
      radius: 3.2,
      depth: 1.6,
      biome: 'verdant_forest',
      urbanProtection: 0,
    });
    expect(carved.applied).toBe(true);
    // At t=0 before stepping animation, terrain starts flat (smooth transition from 0 -> 1)
    expect(Math.abs(mgr.sampleCraterOffset(40, -20))).toBeLessThan(0.05);
    // Mid-animation (0.18s): partially deformed with localized changedBounds
    const midTick = mgr.tickRecovery(0.18, CLEAR_WEATHER, 'permanent');
    expect(midTick.terrainChanged).toBe(true);
    expect(midTick.changedBounds).toBeDefined();
    const midDepth = mgr.sampleCraterOffset(40, -20);
    expect(midDepth).toBeLessThan(-0.2);
    expect(midDepth).toBeGreaterThan(-1.55);
    // Settled (after +0.6s): reaches full depression at center & subtle raised rim around ~1.0R!
    const endTick = mgr.tickRecovery(0.6, CLEAR_WEATHER, 'permanent');
    expect(endTick.animationSettled).toBe(true);
    expect(mgr.sampleCraterOffset(40, -20)).toBeLessThan(-1.2);
    let maxRim = -Infinity;
    for (let r = 2.6; r <= 4.1; r += 0.15) {
      maxRim = Math.max(maxRim, mgr.sampleCraterOffset(40 + r, -20));
    }
    expect(maxRim).toBeGreaterThan(0.05);
    expect(mgr.sampleCraterOffset(100, 100)).toBe(0);

    // Paint ice & scorch stamps and bake 128x128 GPU surface map (after stamp spread animation settles)
    mgr.addSurfaceStamp({ x: 40, z: -20, radius: 3.0, kind: 'ice', intensity: 0.9 });
    mgr.tickRecovery(0.5, CLEAR_WEATHER, 'permanent');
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
    const treeHit1 = mgr.damageProp({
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
    // Progressive 2-stage destruction: Hit 1 strips leaves off leaving a bare burning trunk; Hit 2 fells the trunk!
    expect(treeHit1.justDefoliated).toBe(true);
    expect(mgr.getPropRecord('tree_1_2')?.leafIntegrity).toBe(0);
    expect(mgr.getPropRecord('tree_1_2')?.status).not.toBe('destroyed');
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
      nowMs: t0 + 100,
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

  it('generates distinct skill-authentic landforms (tectonic plates, rock mounds, ice ridges, water trenches, star cracks, oblique gouges) instead of generic round craters', () => {
    const sampleMinMax = (kind: Parameters<typeof evalSingleCraterOffset>[0]['kind'], dirAngle = 0) => {
      const rec = {
        id: 'test',
        x: 0,
        z: 0,
        radius: 4.2,
        depth: 1.4,
        originalDepth: 1.4,
        rimHeight: 0.32,
        kind,
        biome: 'verdant_forest' as const,
        dirAngle,
        seed: 13.5,
        createdAtMs: 1,
        updatedAtMs: 1,
      };
      let minV = Infinity;
      let maxV = -Infinity;
      for (let gx = -5.5; gx <= 5.5; gx += 0.5) {
        for (let gz = -5.5; gz <= 5.5; gz += 0.5) {
          const v = evalSingleCraterOffset(rec, gx, gz);
          if (v < minV) minV = v;
          if (v > maxV) maxV = v;
        }
      }
      return { minV, maxV, rec };
    };

    // 1. Earthquake (tectonic_quake): BOTH uplifted tectonic plates (+>0.25m) AND deep jagged fault rift (<-0.65m)!
    const quake = sampleMinMax('tectonic_quake', 0.4);
    expect(quake.maxV).toBeGreaterThan(0.25);
    expect(quake.minV).toBeLessThan(-0.65);

    // 2. Rock Slide (rock_mound): RAISES terrain into jagged rock mounds (+>0.55m), NOT a deep bowl!
    const rock = sampleMinMax('rock_mound');
    expect(rock.maxV).toBeGreaterThan(0.55);
    expect(rock.minV).toBeGreaterThan(-0.25);

    // 3. Ice Beam (ice_glacier): RAISES frost ridges (+>0.35m), never digs down!
    const ice = sampleMinMax('ice_glacier', 0);
    expect(ice.maxV).toBeGreaterThan(0.35);
    expect(ice.minV).toBeGreaterThanOrEqual(0);

    // 4. Water Hydro Pump (water_trench): directional channel along X axis (elongated vs Z!) + silted banks
    const water = sampleMinMax('water_trench', 0);
    expect(water.minV).toBeLessThan(-0.45);
    expect(water.maxV).toBeGreaterThan(0.08);
    expect(Math.abs(evalSingleCraterOffset(water.rec, 4.5, 0))).toBeGreaterThan(
      Math.abs(evalSingleCraterOffset(water.rec, 0, 4.5)),
    );

    // 5. Fighting (shock_crack): star-shaped radial cracks + buckled lips
    const fight = sampleMinMax('shock_crack');
    expect(fight.minV).toBeLessThan(-0.5);
    expect(fight.maxV).toBeGreaterThan(0.08);

    // 6. Dragon (meteor_gouge): oblique trench + asymmetric forward plow mound ahead along +X!
    const dragon = sampleMinMax('meteor_gouge', 0);
    expect(dragon.minV).toBeLessThan(-0.8);
    expect(evalSingleCraterOffset(dragon.rec, 3.6, 0)).toBeGreaterThan(0.25); // forward plow mound
    expect(evalSingleCraterOffset(dragon.rec, -3.6, 0)).toBeLessThan(0.15); // asymmetric rear

    // 7. Fire, Electric, Flying do NOT carve terrain craters (scorch / ignite / shock / vortex only!)
    for (const noDigType of ['fire', 'electric', 'flying'] as const) {
      const prof = resolveSkillLandformProfile3D({
        skillType: noDigType,
        rawPower: 90,
        areaMult: 1.3,
        heavyImpact: true,
        soilEffectiveDamage: 90,
        weather: CLEAR_WEATHER,
      });
      expect(prof).toBeNull();
    }
  });

  it('supports unlimited additive terrain stacking when skills are repeatedly cast on the exact same spot', () => {
    const mgr = createWorldDestructionManager3D('overland');

    // 1. Repeated Rock Slide mounds on the same coordinate stack higher every single cast (far beyond old +1.2m cap!)
    let prevPeak = 0;
    for (let i = 0; i < 8; i++) {
      mgr.addCrater({
        x: 0,
        z: 0,
        radius: 3.4,
        depth: 1.2,
        kind: 'rock_mound',
        biome: 'verdant_forest',
        instant: true,
      });
      const peak = mgr.sampleCraterOffset(0, 0);
      expect(peak).toBeGreaterThan(prevPeak + 0.25);
      prevPeak = peak;
    }
    expect(prevPeak).toBeGreaterThan(4.5);
    expect(mgr.getCraterCount()).toBe(8);

    // 2. Repeated Meteor Gouges on another spot keep carving deeper past old -3.6m cap!
    let prevDepth = 0;
    for (let i = 0; i < 8; i++) {
      mgr.addCrater({
        x: 24,
        z: 0,
        radius: 3.6,
        depth: 1.35,
        kind: 'meteor_gouge',
        biome: 'verdant_forest',
        dirAngle: 0,
        instant: true,
      });
      const pit = mgr.sampleCraterOffset(24, 0);
      expect(pit).toBeLessThan(prevDepth - 0.35);
      prevDepth = pit;
    }
    expect(prevDepth).toBeLessThan(-6.0);

    // 3. Cross-skill stacking: carving a meteor gouge on top of the stacked rock mound lowers it cleanly!
    mgr.addCrater({
      x: 0,
      z: 0,
      radius: 3.4,
      depth: 1.8,
      kind: 'meteor_gouge',
      biome: 'verdant_forest',
      instant: true,
    });
    expect(mgr.sampleCraterOffset(0, 0)).toBeLessThan(prevPeak - 0.8);

    mgr.dispose();
  });

  it('supports root_heave, slash_gouge & abyss_scar landforms and Grass flora nurture regrowth', () => {
    const mgr = createWorldDestructionManager3D('overland');

    // Grass root_heave lifts soil UPWARD!
    mgr.addCrater({ x: 0, z: 0, radius: 4.0, depth: 1.1, kind: 'root_heave', biome: 'verdant_forest', instant: true });
    expect(mgr.sampleCraterOffset(0, 0)).toBeGreaterThan(0.35);

    // Steel/Bug slash_gouge cuts sharp trenches DOWNWARD!
    mgr.addCrater({ x: 14, z: 0, radius: 4.0, depth: 1.2, kind: 'slash_gouge', biome: 'verdant_forest', dirAngle: 0, instant: true });
    expect(mgr.sampleCraterOffset(14, 0)).toBeLessThan(-0.5);

    // Dark abyss_scar carves jagged void depression!
    mgr.addCrater({ x: 28, z: 0, radius: 4.0, depth: 1.2, kind: 'abyss_scar', biome: 'verdant_forest', instant: true });
    expect(mgr.sampleCraterOffset(28, 0)).toBeLessThan(-0.6);

    // Grass nurture extinguishes burning tree & boosts regrowProgress of felled tree!
    mgr.damageProp({
      id: 'tree_burn',
      kind: 'tree',
      material: 'tree_wood',
      x: 2,
      z: 2,
      scale: 1,
      rawPower: 90,
      skillType: 'fire',
      weather: HOT_SUN_WEATHER,
    });
    expect(mgr.getPropRecord('tree_burn')?.status).toBe('burning');

    const nur = mgr.nurtureFloraNear({ x: 2, z: 2, radius: 5, boost: 0.6 });
    expect(nur.extinguishedIds).toContain('tree_burn');
    expect(nur.revivedIds).toContain('tree_burn');
    expect(mgr.getPropRecord('tree_burn')?.status).not.toBe('burning');

    mgr.dispose();
  });

  it('punches meteor_gouge craters impulsively (>80% depth within 80ms) while tectonic_quake stays gradual', () => {
    const mgr = createWorldDestructionManager3D('overland');
    mgr.addCrater({ x: 0, z: 0, radius: 4.5, depth: 2.2, kind: 'meteor_gouge', biome: 'verdant_forest', dirAngle: 0 });
    mgr.addCrater({ x: 30, z: 0, radius: 4.5, depth: 2.2, kind: 'tectonic_quake', biome: 'verdant_forest', dirAngle: 0 });

    // After just 0.08s, meteor_gouge has already slammed deep under its impact flash, while tectonic_quake is barely trembling!
    mgr.tickRecovery(0.08, CLEAR_WEATHER, 'permanent');
    const meteorAt80ms = mgr.sampleCraterOffset(-0.4, 0);
    const quakeAt80ms = Math.abs(mgr.sampleCraterOffset(30, 0));

    // Settle both completely to compare against final settled depth
    mgr.tickRecovery(1.5, CLEAR_WEATHER, 'permanent');
    const meteorFinal = mgr.sampleCraterOffset(-0.4, 0);
    expect(meteorFinal).toBeLessThan(-1.5);
    expect(meteorAt80ms / meteorFinal).toBeGreaterThan(0.8);
    expect(quakeAt80ms).toBeLessThan(0.35);

    mgr.dispose();
  });
});
