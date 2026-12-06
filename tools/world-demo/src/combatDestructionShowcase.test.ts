import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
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

  it('carves real walkable craters and seeps below groundwater level on eastern lowland quake', () => {
    const lab = buildCombatDestructionShowcase();
    const spot = { x: 14.5, z: -2.8 };
    const beforeY = lab.getTerrainHeightAt(spot.x, spot.z);
    expect(beforeY).toBeCloseTo(sampleCombatLabBaseHeight(spot.x, spot.z), 4);

    lab.castSkill('ground', spot, true);
    lab.tick(0.05, 1.0, new THREE.Vector3(0, 0.4, 14), new THREE.PerspectiveCamera());
    const afterOneY = lab.getTerrainHeightAt(spot.x, spot.z);
    expect(afterOneY).toBeLessThan(beforeY - 0.5);
    expect(lab.getTelemetry().craters).toBe(1);
    expect(lab.getTelemetry().activeParticles).toBeGreaterThan(0);

    // Second quake deepens the crater below the -0.34m groundwater plane
    lab.castSkill('ground', spot, true);
    const afterTwoY = lab.getTerrainHeightAt(spot.x, spot.z);
    expect(afterTwoY).toBeLessThan(-0.34);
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
});
