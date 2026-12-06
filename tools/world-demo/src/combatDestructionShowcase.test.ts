import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { SURVIVOR_SKILLS } from '../../../src/data/survivorsTactics';
import { PIXEL_STYLE_CAT_KEY } from '../../../src/world3d/pixelStylePipeline3D';
import {
  buildCombatDestructionShowcase,
  sampleCombatLabBaseHeight,
} from './combatDestructionShowcase';

describe('combatDestructionShowcase', () => {
  it('initializes on a real procedural random world with rich trees, boulders, 0 craters & walkable ground', () => {
    const lab = buildCombatDestructionShowcase({ seed: { ox: 1427, oz: -883 }, biome: 'verdant_forest' });
    const t = lab.getTelemetry();
    expect(t.totalTrees).toBeGreaterThanOrEqual(16);
    expect(t.intactTrees).toBe(t.totalTrees);
    expect(t.totalRocks).toBeGreaterThanOrEqual(12);
    expect(t.intactRocks).toBe(t.totalRocks);
    expect(t.craters).toBe(0);
    expect(t.worldSeedLabel.startsWith('#')).toBe(true);
    expect(Array.isArray(lab.root.userData.groundSurfaces)).toBe(true);
    expect(lab.root.userData.groundSurfaces.length).toBe(2);
    lab.dispose();
  });

  it('deforms solid bedrock on Earthquake/Rock Slide (stacking infinitely!) while keeping ground untouched for Blizzard/Surf 3D accumulation layers', () => {
    const lab = buildCombatDestructionShowcase({ seed: { ox: 1427, oz: -883 }, biome: 'verdant_forest' });
    const spawn = lab.getSpawnOrigin();
    const spot = { x: spawn[0], z: spawn[2] - 12 };
    const beforeY = lab.getTerrainHeightAt(spot.x, spot.z);
    expect(beforeY).toBeCloseTo(sampleCombatLabBaseHeight(spot.x, spot.z), 4);

    const heroPos = new THREE.Vector3(spawn[0], spawn[1], spawn[2]);
    const cam = new THREE.PerspectiveCamera();

    // 1. Real move 'earthquake' plays VFX first (t=0: 0 craters!), then impacts terrain on arrival!
    lab.castRealSkill('earthquake', spot);
    expect(lab.getTelemetry().craters).toBe(0);
    expect(Math.abs(lab.getTerrainHeightAt(spot.x, spot.z) - beforeY)).toBeLessThan(0.05);
    lab.tick(0.25, 0.25, heroPos, cam);
    expect(lab.getTelemetry().craters).toBe(1);
    expect(lab.getTelemetry().activeParticles).toBeGreaterThan(0);
    expect(lab.getTelemetry().lastLog).toContain(SURVIVOR_SKILLS.earthquake.name);

    lab.castRealSkill('earthquake', spot);
    for (let s = 0; s < 22; s++) lab.tick(0.05, 0.3 + s * 0.05, heroPos, cam);

    let minDelta = Infinity;
    let maxDelta = -Infinity;
    for (let dx = -4.5; dx <= 4.5; dx += 0.6) {
      for (let dz = -4.5; dz <= 4.5; dz += 0.6) {
        const baseY = sampleCombatLabBaseHeight(spot.x + dx, spot.z + dz);
        const y = lab.getWalkableHeightAt(spot.x + dx, spot.z + dz, baseY + 4.0);
        const d = y - baseY;
        if (d < minDelta) minDelta = d;
        if (d > maxDelta) maxDelta = d;
      }
    }
    expect(maxDelta).toBeGreaterThan(0.2); // uplifted tectonic plates!
    expect(minDelta).toBeLessThan(-0.7); // deep jagged fault rift!

    // 2. Repeated Rock Slide casts on the same spot stack infinitely higher (outside the wide earthquake fault)!
    const rockSpot = { x: spawn[0] - 18, z: spawn[2] - 12 };
    for (let k = 0; k < 4; k++) {
      lab.castRealSkill('rock_slide', rockSpot);
    }
    for (let s = 0; s < 26; s++) lab.tick(0.05, 1.5 + s * 0.05, heroPos, cam);
    let maxRockLift = -Infinity;
    for (let dx = -3; dx <= 3; dx += 0.5) {
      for (let dz = -3; dz <= 3; dz += 0.5) {
        const d =
          lab.getTerrainHeightAt(rockSpot.x + dx, rockSpot.z + dz) -
          sampleCombatLabBaseHeight(rockSpot.x + dx, rockSpot.z + dz);
        if (d > maxRockLift) maxRockLift = d;
      }
    }
    expect(maxRockLift).toBeGreaterThan(2.0);

    // 3. Blizzard & Surf accumulate separate real 3D snow/water layers WITHOUT warping solid bedrock!
    const snowSpot = { x: spawn[0] + 26, z: spawn[2] - 10 };
    const beforeSnowGroundY = lab.getTerrainHeightAt(snowSpot.x, snowSpot.z);
    const cratersBeforeSnow = lab.getTelemetry().craters;
    lab.castRealSkill('blizzard', snowSpot);
    lab.castRealSkill('surf', { x: spawn[0] + 32, z: spawn[2] - 10 });
    for (let s = 0; s < 28; s++) lab.tick(0.05, 2.5 + s * 0.05, heroPos, cam);
    expect(lab.getTelemetry().craters).toBe(cratersBeforeSnow);
    expect(lab.getTerrainHeightAt(snowSpot.x, snowSpot.z)).toBeCloseTo(beforeSnowGroundY, 4);
    expect(lab.getWalkableHeightAt(snowSpot.x, snowSpot.z)).toBeGreaterThan(beforeSnowGroundY + 0.08);
    expect(lab.getTelemetry().stamps).toBeGreaterThanOrEqual(2);

    lab.dispose();
  });

  it('protects the wilderness camp overlook from crater collapse while still stamping scorch', () => {
    const lab = buildCombatDestructionShowcase({ seed: { ox: 1427, oz: -883 }, biome: 'verdant_forest' });
    const deck = lab.getDeckCenter();
    const spawn = lab.getSpawnOrigin();
    const beforeY = lab.getTerrainHeightAt(deck.x, deck.z);

    lab.castSkill('ground', deck, true);
    lab.tick(0.25, 0.25, new THREE.Vector3(spawn[0], spawn[1], spawn[2]), new THREE.PerspectiveCamera());
    expect(lab.getTelemetry().craters).toBe(0);
    expect(lab.getTerrainHeightAt(deck.x, deck.z)).toBeCloseTo(beforeY, 4);
    expect(lab.getTelemetry().stamps).toBeGreaterThan(0);
    lab.dispose();
  });

  it('supports rerolling brand-new random procedural worlds, weather recovery, and clean reset', () => {
    const lab = buildCombatDestructionShowcase({ seed: { ox: 1427, oz: -883 }, biome: 'verdant_forest' });
    const firstSeed = lab.getTelemetry().worldSeedLabel;

    // Reroll to a new Glacier/Desert random world seed!
    lab.rerollWorld('sky_glacier', { ox: 3321, oz: 1947 });
    expect(lab.getTelemetry().worldSeedLabel).not.toBe(firstSeed);
    expect(lab.getTerrainVisualState().biome).toBe('sky_glacier');
    expect(lab.getWaypoints().length).toBeGreaterThanOrEqual(5);

    // Cast & reset arena restores 100% baseline state
    const spawn = lab.getSpawnOrigin();
    lab.castSkill('ground', { x: spawn[0], z: spawn[2] - 10 }, true);
    lab.tick(0.25, 0.25, new THREE.Vector3(spawn[0], spawn[1], spawn[2]), new THREE.PerspectiveCamera());
    expect(lab.getTelemetry().craters).toBeGreaterThan(0);
    lab.resetArena();
    expect(lab.getTelemetry().craters).toBe(0);
    expect(lab.getTelemetry().stamps).toBe(0);
    expect(lab.getTelemetry().intactTrees).toBe(lab.getTelemetry().totalTrees);
    expect(lab.getTelemetry().intactRocks).toBe(lab.getTelemetry().totalRocks);
    lab.dispose();
  });

  it('tags every Combat Lab subsystem with Ink-Style PixelStyle categories and volumetric tree anchors', () => {
    const lab = buildCombatDestructionShowcase({ seed: { ox: 1427, oz: -883 }, biome: 'verdant_forest' });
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
    expect(treeAnchorCount).toBe(lab.getTelemetry().totalTrees);
    lab.dispose();
  });

  it('streams infinite terrain & chunked flora as Red roams far away and uses a true hollow horizon with zero inner lid over deep craters', () => {
    const lab = buildCombatDestructionShowcase({ seed: { ox: 1427, oz: -883 }, biome: 'verdant_forest' });
    const cam = new THREE.PerspectiveCamera();

    // 1. Hollow horizon mesh has ZERO triangles inside the inner deformable arena (cannot poke through deep craters!)
    const horizon = lab.root.getObjectByName('CombatLab_Horizon_Terrain') as THREE.Mesh;
    expect(horizon).toBeDefined();
    const hPos = horizon.geometry.attributes.position as THREE.BufferAttribute;
    const hIdx = horizon.geometry.index!;
    for (let i = 0; i < hIdx.count; i += 3) {
      const cx = (hPos.getX(hIdx.getX(i)) + hPos.getX(hIdx.getX(i + 1)) + hPos.getX(hIdx.getX(i + 2))) / 3;
      const cz = (hPos.getZ(hIdx.getX(i)) + hPos.getZ(hIdx.getX(i + 1)) + hPos.getZ(hIdx.getX(i + 2))) / 3;
      expect(Math.abs(cx) < 70 && Math.abs(cz) < 70).toBe(false);
    }

    // 2. Walking 260m away smoothly slides the terrain & streams fresh flora with NO artificial boundary cutoff!
    const farPos = new THREE.Vector3(260, 2, -240);
    lab.tick(0.05, 1.0, farPos, cam);
    const terrain = lab.root.getObjectByName('CombatLab_Terrain') as THREE.Mesh;
    expect(Math.hypot(terrain.position.x - farPos.x, terrain.position.z - farPos.z)).toBeLessThan(12);
    expect(lab.getTerrainVisualState().isExcluded(farPos.x, farPos.z)).toBe(false);
    expect(lab.getTelemetry().totalTrees + lab.getTelemetry().totalRocks).toBeGreaterThan(0);

    lab.dispose();
  });

  it('supports scaleMultiplier slider, chargeMult casts, Hurricane downwind gust & persistent Twister suction', () => {
    const lab = buildCombatDestructionShowcase({ seed: { ox: 1427, oz: -883 }, biome: 'verdant_forest' });
    const spawn = lab.getSpawnOrigin();
    const heroPos = new THREE.Vector3(spawn[0], spawn[1], spawn[2]);
    const cam = new THREE.PerspectiveCamera();

    lab.setScaleMultiplier(2.0);
    expect(lab.getScaleMultiplier()).toBe(2.0);
    expect(lab.getTelemetry().scaleMultiplier).toBe(2.0);

    lab.castRealSkill('hurricane', { x: spawn[0], z: spawn[2] - 10 }, 1.2);
    expect(lab.getTelemetry().lastLog).toContain('暴风');

    lab.castRealSkill('twister', { x: spawn[0] + 4, z: spawn[2] - 10 }, 1.0);
    expect(lab.getTelemetry().lastLog).toContain('龙卷风');
    for (let s = 0; s < 10; s++) lab.tick(0.05, 1.0 + s * 0.05, heroPos, cam);
    expect(lab.getTelemetry().activeParticles).toBeGreaterThan(0);

    lab.dispose();
  });
});
