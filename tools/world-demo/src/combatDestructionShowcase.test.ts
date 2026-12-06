import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { SURVIVOR_SKILLS } from '../../../src/data/survivorsTactics';
import { PIXEL_STYLE_CAT_KEY } from '../../../src/world3d/pixelStylePipeline3D';
import {
  buildCombatDestructionShowcase,
  sampleCombatLabBaseHeight,
} from './combatDestructionShowcase';

describe('combatDestructionShowcase', () => {
  it('initializes with 12 trees, 10 boulders, 0 craters and walkable ground surfaces', () => {
    const lab = buildCombatDestructionShowcase();
    const t = lab.getTelemetry();
    expect(t.totalTrees).toBe(12);
    expect(t.intactTrees).toBe(12);
    expect(t.totalRocks).toBe(10);
    expect(t.intactRocks).toBe(10);
    expect(t.craters).toBe(0);
    expect(Array.isArray(lab.root.userData.groundSurfaces)).toBe(true);
    expect(lab.root.userData.groundSurfaces.length).toBe(2);
    lab.dispose();
  });

  it('creates tectonic plate uplift + fault rift seepage on quake, rock mounds on rock, and NO fake craters on fire/electric', () => {
    const lab = buildCombatDestructionShowcase();
    const spot = { x: 14.5, z: -2.8 };
    const beforeY = lab.getTerrainHeightAt(spot.x, spot.z);
    expect(beforeY).toBeCloseTo(sampleCombatLabBaseHeight(spot.x, spot.z), 4);

    // Real move 'earthquake' animates smoothly over ~0.72s (NOT instant pop!), producing plate uplift + fault rift seepage!
    const heroPos = new THREE.Vector3(0, 0.4, 14);
    const cam = new THREE.PerspectiveCamera();
    lab.castRealSkill('earthquake', spot);
    expect(Math.abs(lab.getTerrainHeightAt(spot.x, spot.z) - beforeY)).toBeLessThan(0.05);
    lab.tick(0.25, 0.25, heroPos, cam);
    expect(lab.getTelemetry().craters).toBe(1);
    expect(lab.getTelemetry().activeParticles).toBeGreaterThan(0);
    expect(lab.getTelemetry().lastLog).toContain(SURVIVOR_SKILLS.earthquake.name);

    lab.castRealSkill('earthquake', spot);
    // Step animation smoothly to full settlement (0.85s)
    for (let s = 0; s < 17; s++) lab.tick(0.05, 0.3 + s * 0.05, heroPos, cam);

    let minDelta = Infinity;
    let maxDelta = -Infinity;
    let minAbsY = Infinity;
    for (let dx = -4.5; dx <= 4.5; dx += 0.6) {
      for (let dz = -4.5; dz <= 4.5; dz += 0.6) {
        const y = lab.getTerrainHeightAt(spot.x + dx, spot.z + dz);
        const d = y - sampleCombatLabBaseHeight(spot.x + dx, spot.z + dz);
        if (d < minDelta) minDelta = d;
        if (d > maxDelta) maxDelta = d;
        if (y < minAbsY) minAbsY = y;
      }
    }
    expect(maxDelta).toBeGreaterThan(0.2); // uplifted tectonic plates!
    expect(minDelta).toBeLessThan(-0.7); // deep jagged fault rift!
    expect(minAbsY).toBeLessThan(-0.34); // seeps groundwater along fault line!

    // Real move 'rock_slide' piles UP jagged rock mounds smoothly rather than digging a hole!
    const rockSpot = { x: -4, z: -2 };
    lab.castRealSkill('rock_slide', rockSpot);
    for (let s = 0; s < 14; s++) lab.tick(0.05, 1.5 + s * 0.05, heroPos, cam);
    let maxRockLift = -Infinity;
    for (let dx = -3; dx <= 3; dx += 0.5) {
      for (let dz = -3; dz <= 3; dz += 0.5) {
        const d =
          lab.getTerrainHeightAt(rockSpot.x + dx, rockSpot.z + dz) -
          sampleCombatLabBaseHeight(rockSpot.x + dx, rockSpot.z + dz);
        if (d > maxRockLift) maxRockLift = d;
      }
    }
    expect(maxRockLift).toBeGreaterThan(0.45);

    // Real moves 'flamethrower' & 'thunderbolt' scorch/ignite without carving fake terrain holes!
    const beforeFireCount = lab.getTelemetry().craters;
    lab.castRealSkill('flamethrower', { x: 4, z: 2 });
    lab.castRealSkill('thunderbolt', { x: 6, z: 2 });
    expect(lab.getTelemetry().craters).toBe(beforeFireCount);
    expect(lab.getTelemetry().stamps).toBeGreaterThanOrEqual(2);
    lab.dispose();
  });

  it('protects the stone observation deck from crater collapse while still stamping scorch', () => {
    const lab = buildCombatDestructionShowcase();
    const deckSpot = { x: 0, z: 15 };
    const beforeY = lab.getTerrainHeightAt(deckSpot.x, deckSpot.z);

    lab.castSkill('ground', deckSpot, true);
    expect(lab.getTelemetry().craters).toBe(0);
    expect(lab.getTerrainHeightAt(deckSpot.x, deckSpot.z)).toBeCloseTo(beforeY, 4);
    expect(lab.getTelemetry().stamps).toBeGreaterThan(0);
    lab.dispose();
  });

  it('applies dynamic weather resistance, collides with intact props, fast-forwards recovery, and resets cleanly', () => {
    const lab = buildCombatDestructionShowcase();

    // Solid collision against intact northern tree at (-8, -12)
    const walker = { x: -7.9, z: -12 };
    const hit = lab.resolveActorCollisions(walker, 0.54, sampleCombatLabBaseHeight(-8, -12));
    expect(hit).toBe(true);
    expect(Math.hypot(walker.x - -8, walker.z - -12)).toBeGreaterThan(0.95);

    // Hot sunny weather boosts Fire destruction on northern trees
    lab.setEnvWeather('clear', 36);
    lab.castSkill('fire', { x: -8, z: -12 }, true);
    lab.castSkill('fire', { x: -8, z: -12 }, true);
    expect(lab.getTelemetry().intactTrees).toBeLessThan(12);
    expect(lab.getTelemetry().stamps).toBeGreaterThan(0);

    // Fast-forward natural recovery under rain heals scorches & regrows trees
    lab.setEnvWeather('rain', 18);
    lab.setRecoverySpeed('fast');
    lab.fastForwardRecovery(240);
    expect(lab.getTelemetry().intactTrees).toBe(12);

    // Reset arena restores 100% baseline state
    lab.castSkill('ground', { x: 0, z: -2 }, true);
    expect(lab.getTelemetry().craters).toBeGreaterThan(0);
    lab.resetArena();
    expect(lab.getTelemetry().craters).toBe(0);
    expect(lab.getTelemetry().stamps).toBe(0);
    expect(lab.getTelemetry().intactTrees).toBe(12);
    expect(lab.getTelemetry().intactRocks).toBe(10);
    lab.dispose();
  });

  it('tags every Combat Lab subsystem with Ink-Style PixelStyle categories and volumetric tree anchors', () => {
    const lab = buildCombatDestructionShowcase();
    const seenCats = new Set<string>();
    let treeAnchorCount = 0;
    lab.root.traverse((obj) => {
      const cat = obj.userData?.[PIXEL_STYLE_CAT_KEY];
      if (typeof cat === 'string') seenCats.add(cat);
      if (obj.userData?.splatTreeAnchor) treeAnchorCount++;
    });
    expect(seenCats.has('terrain')).toBe(true);
    expect(seenCats.has('buildings')).toBe(true);
    expect(seenCats.has('flora')).toBe(true);
    expect(seenCats.has('vfx')).toBe(true);
    expect(seenCats.has('characters')).toBe(true);
    expect(treeAnchorCount).toBe(12);
    lab.dispose();
  });
});
