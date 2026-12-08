import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildCombatDestructionShowcase } from './combatDestructionShowcase';
import {
  DEFAULT_MIN_CAM_GROUND_CLEARANCE,
  DEFAULT_RAY_CLEARANCE,
  checkTerrainRayOcclusion3D,
  computeUltimateCutInPose3D,
  createWorldTerrainHeightSampler,
  findContinuousPursuitCorridor3D,
  findOpenBattleAmphitheater3D,
  solveUnobstructedCamera3D,
} from './trailerCameraSolver';

describe('trailerCameraSolver', () => {
  it('leaves camera untouched on flat terrain with zero lift, zero azimuth shift, and occludedOriginally=false', () => {
    const flatTerrain = () => 1.5;
    const desiredPos = new THREE.Vector3(0, 6.2, 16);
    const lookAt = new THREE.Vector3(0, 3.0, 0);

    const solved = solveUnobstructedCamera3D({
      desiredPos,
      lookAt,
      getTerrainHeight: flatTerrain,
    });

    expect(solved.occludedOriginally).toBe(false);
    expect(solved.stillOccluded).toBe(false);
    expect(solved.appliedLiftY).toBe(0);
    expect(solved.appliedAzimuthDeg).toBe(0);
    expect(solved.appliedDistanceScale).toBe(1.0);
    expect(solved.position.distanceTo(desiredPos)).toBeCloseTo(0, 6);
    expect(solved.lookAt.distanceTo(lookAt)).toBeCloseTo(0, 6);
    expect(solved.maxRayClearanceMargin).toBeGreaterThanOrEqual(DEFAULT_RAY_CLEARANCE);

    const verify = checkTerrainRayOcclusion3D(solved.position, solved.lookAt, flatTerrain);
    expect(verify.occluded).toBe(false);
    expect(verify.worstDeficit).toBe(0);
  });

  it('computes exact single-pass projective elevation lift for one or multiple terrain crests', () => {
    // Two mounds along z from 20 -> 0:
    // Near-camera mound at z=15 (t=0.25) height=4.0; near-target mound at z=5.6 (t=0.72) height=3.8.
    const twoMounds = (wx: number, wz: number): number => {
      if (Math.abs(wx) > 3) return 0;
      const m1 = 4.0 * Math.exp(-Math.pow(wz - 15, 2) / 1.2);
      const m2 = 3.8 * Math.exp(-Math.pow(wz - 5.6, 2) / 1.2);
      return Math.max(m1, m2);
    };

    const camPos = new THREE.Vector3(0, 3.2, 20);
    const lookAt = new THREE.Vector3(0, 2.2, 0);

    const checkBefore = checkTerrainRayOcclusion3D(camPos, lookAt, twoMounds, 24, 0.95);
    expect(checkBefore.occluded).toBe(true);
    expect(checkBefore.worstDeficit).toBeGreaterThan(1.5);
    expect(checkBefore.requiredLiftY).toBeGreaterThan(checkBefore.worstDeficit * 2);

    // A single projective lift of camPos.y by requiredLiftY must clear EVERY crest simultaneously!
    const liftedPos = camPos.clone();
    liftedPos.y += checkBefore.requiredLiftY;
    const checkAfter = checkTerrainRayOcclusion3D(liftedPos, lookAt, twoMounds, 24, 0.95);
    expect(checkAfter.occluded).toBe(false);
    expect(checkAfter.worstDeficit).toBe(0);
    expect(checkAfter.minClearanceMargin).toBeGreaterThanOrEqual(0.95);
  });

  it('detects a tall dirt mound between camera and subject and detours cleanly via azimuth search with zero occlusion', () => {
    // Tall 7.5m dirt mound directly between camera (0, 3.6, 14) and target (0, 2.4, 0) around (0, 7).
    const moundTerrain = (wx: number, wz: number): number => {
      const distSq = wx * wx + (wz - 7) * (wz - 7);
      return 7.5 * Math.exp(-distSq / 5.5);
    };

    const desiredPos = new THREE.Vector3(0, 3.6, 14);
    const lookAt = new THREE.Vector3(0, 2.4, 0);

    const solved = solveUnobstructedCamera3D({
      desiredPos,
      lookAt,
      getTerrainHeight: moundTerrain,
      allowAzimuthSearch: true,
    });

    expect(solved.occludedOriginally).toBe(true);
    expect(solved.stillOccluded).toBe(false);
    expect(solved.appliedAzimuthDeg).not.toBe(0);
    // Lateral detour avoids having to crane way up over the 7.5m mound!
    expect(solved.appliedLiftY).toBeLessThan(1.5);
    expect(solved.maxRayClearanceMargin).toBeGreaterThanOrEqual(DEFAULT_RAY_CLEARANCE);

    const verify = checkTerrainRayOcclusion3D(solved.position, solved.lookAt, moundTerrain);
    expect(verify.occluded).toBe(false);
    expect(solved.position.y).toBeGreaterThanOrEqual(
      moundTerrain(solved.position.x, solved.position.z) + DEFAULT_MIN_CAM_GROUND_CLEARANCE - 1e-6,
    );
  });

  it('falls back to projective vertical lift when surrounded by a 360-degree ridge ring', () => {
    // Full 360° circular volcanic caldera rim at radius 7m with height 5.0m around lookAt (0, 2.2, 0).
    const ringRidgeTerrain = (wx: number, wz: number): number => {
      const r = Math.hypot(wx, wz);
      return 5.0 * Math.exp(-Math.pow(r - 7, 2) / 3.0);
    };

    const desiredPos = new THREE.Vector3(0, 3.4, 14);
    const lookAt = new THREE.Vector3(0, 2.2, 0);

    const solved = solveUnobstructedCamera3D({
      desiredPos,
      lookAt,
      getTerrainHeight: ringRidgeTerrain,
      allowAzimuthSearch: true,
      maxLift: 14.0,
    });

    expect(solved.occludedOriginally).toBe(true);
    expect(solved.stillOccluded).toBe(false);
    expect(solved.appliedLiftY).toBeGreaterThan(4.0);
    expect(solved.appliedLiftY).toBeLessThanOrEqual(14.0);
    expect(solved.maxRayClearanceMargin).toBeGreaterThanOrEqual(DEFAULT_RAY_CLEARANCE);

    const verify = checkTerrainRayOcclusion3D(solved.position, solved.lookAt, ringRidgeTerrain);
    expect(verify.occluded).toBe(false);
  });

  it('shifts azimuth smoothly around a crater rim in front of a low-angle close-up while preserving dramatic low framing', () => {
    // Fresh meteor crater rim directly in front of Eevee (0, 1.25, 0) along +Z (z=2.6, height=2.5m).
    const craterRimTerrain = (wx: number, wz: number): number => {
      const dSq = (wx * wx) / 3.4 + Math.pow(wz - 2.6, 2) / 1.1;
      return 2.5 * Math.exp(-dSq);
    };

    const desiredPos = new THREE.Vector3(0, 2.1, 5.8);
    const lookAt = new THREE.Vector3(0, 1.25, 0);

    const solved = solveUnobstructedCamera3D({
      desiredPos,
      lookAt,
      getTerrainHeight: craterRimTerrain,
      isCloseUp: true,
      allowAzimuthSearch: true,
    });

    expect(solved.occludedOriginally).toBe(true);
    expect(solved.stillOccluded).toBe(false);
    expect(solved.appliedAzimuthDeg).not.toBe(0);
    // Keeps dramatic low-angle close-up instead of popping overhead!
    expect(solved.appliedLiftY).toBeLessThan(0.5);
    expect(solved.maxRayClearanceMargin).toBeGreaterThanOrEqual(DEFAULT_RAY_CLEARANCE);

    const verify = checkTerrainRayOcclusion3D(solved.position, solved.lookAt, craterRimTerrain);
    expect(verify.occluded).toBe(false);

    // Verify temporal continuity: passing preferredAzimuthDeg keeps the camera on the chosen side.
    const nextFrame = solveUnobstructedCamera3D({
      desiredPos: new THREE.Vector3(-0.05, 2.1, 5.75),
      lookAt,
      getTerrainHeight: craterRimTerrain,
      isCloseUp: true,
      preferredAzimuthDeg: solved.appliedAzimuthDeg,
    });
    expect(Math.sign(nextFrame.appliedAzimuthDeg)).toBe(Math.sign(solved.appliedAzimuthDeg));
    expect(checkTerrainRayOcclusion3D(nextFrame.position, nextFrame.lookAt, craterRimTerrain).occluded).toBe(false);
  });

  it('handles low-height close-up targets (groundY + 0.70m) without false sky-crane lift on flat or gentle-slope terrain while still clearing mounds', () => {
    // 1. Flat terrain with small Pokémon target (e.g. Eevee at groundY + 0.70m < rayClearance 0.95m)
    const flatTerrain = () => 1.2;
    const flatSolved = solveUnobstructedCamera3D({
      desiredPos: new THREE.Vector3(0, 1.2 + 1.85, 5.6),
      lookAt: new THREE.Vector3(0, 1.2 + 0.7, 0),
      getTerrainHeight: flatTerrain,
      isCloseUp: true,
    });
    expect(flatSolved.occludedOriginally).toBe(false);
    expect(flatSolved.stillOccluded).toBe(false);
    expect(flatSolved.appliedLiftY).toBe(0);
    expect(flatSolved.appliedAzimuthDeg).toBe(0);
    expect(checkTerrainRayOcclusion3D(flatSolved.position, flatSolved.lookAt, flatTerrain).occluded).toBe(false);

    // 2. Gentle-slope terrain (including laterally shifted lookAt across the slope)
    const gentleSlope = (wx: number, wz: number) => 1.5 + 0.14 * wx - 0.12 * wz;
    const lookX = 1.8;
    const lookZ = -1.2;
    const camX = 1.8;
    const camZ = 4.6;
    const slopeSolved = solveUnobstructedCamera3D({
      desiredPos: new THREE.Vector3(camX, gentleSlope(camX, camZ) + 1.85, camZ),
      lookAt: new THREE.Vector3(lookX, gentleSlope(lookX, lookZ) + 0.7, lookZ),
      getTerrainHeight: gentleSlope,
      isCloseUp: true,
    });
    expect(slopeSolved.occludedOriginally).toBe(false);
    expect(slopeSolved.stillOccluded).toBe(false);
    expect(slopeSolved.appliedLiftY).toBe(0);
    expect(slopeSolved.appliedAzimuthDeg).toBe(0);
    expect(checkTerrainRayOcclusion3D(slopeSolved.position, slopeSolved.lookAt, gentleSlope).occluded).toBe(false);

    // 3. Same low target on gentle slope WITH a dirt mound placed directly in front -> detects & detours cleanly!
    const slopeWithMound = (wx: number, wz: number) => {
      const base = gentleSlope(wx, wz);
      const dSq = Math.pow(wx - lookX, 2) / 2.2 + Math.pow(wz - (lookZ + 2.6), 2) / 1.1;
      return base + 2.4 * Math.exp(-dSq);
    };
    const moundSolved = solveUnobstructedCamera3D({
      desiredPos: new THREE.Vector3(camX, gentleSlope(camX, camZ) + 1.85, camZ),
      lookAt: new THREE.Vector3(lookX, gentleSlope(lookX, lookZ) + 0.7, lookZ),
      getTerrainHeight: slopeWithMound,
      isCloseUp: true,
    });
    expect(moundSolved.occludedOriginally).toBe(true);
    expect(moundSolved.stillOccluded).toBe(false);
    expect(moundSolved.appliedAzimuthDeg).not.toBe(0);
    expect(moundSolved.appliedLiftY).toBeLessThan(0.6);
    expect(checkTerrainRayOcclusion3D(moundSolved.position, moundSolved.lookAt, slopeWithMound).occluded).toBe(false);
  });

  it('uses slight close-up pullback over steep vertical lift when azimuth search is disabled and a bump sits under the lens', () => {
    // Localized mound right beneath the desired close-up lens at (0, 5.8) — flat everywhere else.
    const underLensBump = (wx: number, wz: number): number => {
      const dSq = wx * wx + Math.pow(wz - 5.8, 2);
      return 1.65 * Math.exp(-dSq / 0.55);
    };

    const desiredPos = new THREE.Vector3(0, 2.0, 5.8);
    const lookAt = new THREE.Vector3(0, 1.25, 0);

    const solved = solveUnobstructedCamera3D({
      desiredPos,
      lookAt,
      getTerrainHeight: underLensBump,
      isCloseUp: true,
      allowAzimuthSearch: false,
    });

    expect(solved.stillOccluded).toBe(false);
    expect(solved.appliedDistanceScale).toBeGreaterThan(1.0);
    expect(solved.position.y).toBeGreaterThanOrEqual(
      underLensBump(solved.position.x, solved.position.z) + DEFAULT_MIN_CAM_GROUND_CLEARANCE - 1e-6,
    );
    expect(checkTerrainRayOcclusion3D(solved.position, solved.lookAt, underLensBump).occluded).toBe(false);
  });

  it('enforces minCamGroundClearance when camera spawns underground or inside a steep hillside', () => {
    // 1. Underground on flat terrain
    const flatTerrain = () => 3.0;
    const undergroundRes = solveUnobstructedCamera3D({
      desiredPos: new THREE.Vector3(0, -1.5, 12),
      lookAt: new THREE.Vector3(0, 4.5, 0),
      getTerrainHeight: flatTerrain,
      minCamGroundClearance: 1.8,
    });

    expect(undergroundRes.occludedOriginally).toBe(true);
    expect(undergroundRes.position.y).toBeGreaterThanOrEqual(3.0 + 1.8 - 1e-6);
    expect(undergroundRes.appliedAzimuthDeg).toBe(0);
    expect(checkTerrainRayOcclusion3D(undergroundRes.position, undergroundRes.lookAt, flatTerrain).occluded).toBe(
      false,
    );

    // 2. Steep hillside where camera sits inside rising cliff behind it (both azimuth disabled & enabled)
    const steepSlopeTerrain = (_wx: number, wz: number): number => Math.max(0, (wz - 4) * 1.15);
    const steepDesired = new THREE.Vector3(0, 4.0, 14); // ground at z=14 is 11.5!
    const valleyLookAt = new THREE.Vector3(0, 2.2, 0);

    const steepFixedAz = solveUnobstructedCamera3D({
      desiredPos: steepDesired,
      lookAt: valleyLookAt,
      getTerrainHeight: steepSlopeTerrain,
      allowAzimuthSearch: false,
      minCamGroundClearance: 1.6,
    });
    expect(steepFixedAz.position.y).toBeGreaterThanOrEqual(
      steepSlopeTerrain(steepFixedAz.position.x, steepFixedAz.position.z) + 1.6 - 1e-6,
    );
    expect(checkTerrainRayOcclusion3D(steepFixedAz.position, steepFixedAz.lookAt, steepSlopeTerrain).occluded).toBe(
      false,
    );

    const steepWithAz = solveUnobstructedCamera3D({
      desiredPos: steepDesired,
      lookAt: valleyLookAt,
      getTerrainHeight: steepSlopeTerrain,
      allowAzimuthSearch: true,
      minCamGroundClearance: 1.6,
    });
    expect(steepWithAz.position.y).toBeGreaterThanOrEqual(
      steepSlopeTerrain(steepWithAz.position.x, steepWithAz.position.z) + 1.6 - 1e-6,
    );
    expect(checkTerrainRayOcclusion3D(steepWithAz.position, steepWithAz.lookAt, steepSlopeTerrain).occluded).toBe(
      false,
    );
    // Rotating off the cliff slope reduces needed vertical climb dramatically!
    expect(steepWithAz.appliedLiftY).toBeLessThan(steepFixedAz.appliedLiftY);
  });

  it('supports zero-allocation aliased outPosition/outLookAt and modelScale terrain wrapping', () => {
    const moundLocal = (lx: number, lz: number) => 4.5 * Math.exp(-(lx * lx + (lz - 5) * (lz - 5)) / 4);
    const scaledSampler = createWorldTerrainHeightSampler(moundLocal, 1.5);
    expect(scaledSampler(0, 7.5)).toBeCloseTo(4.5 * 1.5, 5);

    const posInPlace = new THREE.Vector3(0, 3.0, 15);
    const lookInPlace = new THREE.Vector3(0, 2.5, 0);
    const expected = solveUnobstructedCamera3D({
      desiredPos: posInPlace.clone(),
      lookAt: lookInPlace.clone(),
      getTerrainHeight: scaledSampler,
    });
    const inPlace = solveUnobstructedCamera3D({
      desiredPos: posInPlace,
      lookAt: lookInPlace,
      getTerrainHeight: scaledSampler,
      outPosition: posInPlace,
      outLookAt: lookInPlace,
    });

    expect(inPlace.position).toBe(posInPlace);
    expect(inPlace.lookAt).toBe(lookInPlace);
    expect(inPlace.position.distanceTo(expected.position)).toBeCloseTo(0, 6);
    expect(inPlace.appliedAzimuthDeg).toBe(expected.appliedAzimuthDeg);
  });

  it('findOpenBattleAmphitheater3D avoids a sharp steep mountain spike and submerged water to select an open valley flat', () => {
    // Steep 18m mountain spike right at (0, 0), deep lake for x < -8, clean flat valley at x >= 12.
    const spikeAndLakeTerrain = (wx: number, wz: number): number => {
      if (wx < -8) return -3.2;
      const spike = 18.0 * Math.exp(-(wx * wx + wz * wz) / 28);
      return 1.4 + spike;
    };

    const arena = findOpenBattleAmphitheater3D({
      originX: 0,
      originZ: 0,
      getTerrainHeight: spikeAndLakeTerrain,
      searchRadius: 28,
    });

    // Must move well away from the (0,0) mountain spike and stay strictly out of the x < -8 lake!
    expect(Math.hypot(arena.x, arena.z)).toBeGreaterThanOrEqual(12);
    expect(arena.x).toBeGreaterThan(2);
    expect(arena.y).toBeGreaterThanOrEqual(0.45);
    expect(arena.y).toBeLessThan(3.0);
    expect(arena.heightStdDev).toBeLessThan(0.5);
    expect(arena.maxSlope).toBeLessThan(0.2);

    // On completely flat terrain, stays anchored cleanly at origin.
    const flatArena = findOpenBattleAmphitheater3D({
      originX: 12,
      originZ: -8,
      getTerrainHeight: () => 2.0,
      searchRadius: 24,
    });
    expect(flatArena.x).toBe(12);
    expect(flatArena.z).toBe(-8);
    expect(flatArena.heightStdDev).toBe(0);
  });

  it('guarantees zero terrain occlusion on real multi-biome combat-lab terrain even after Rock Slide / Earthquake craters', () => {
    const biomes = ['verdant_forest', 'rocky_desert', 'cinnabar_isle', 'sky_glacier'] as const;
    const seeds = [
      { ox: 1427, oz: -883 },
      { ox: 2611, oz: 719 },
      { ox: -1943, oz: 1289 },
      { ox: 3321, oz: 1947 },
    ];

    const lab = buildCombatDestructionShowcase({ biome: biomes[0], seed: seeds[0] });
    const cam = new THREE.PerspectiveCamera();

    try {
      for (let i = 0; i < biomes.length; i++) {
        if (i > 0) {
          lab.rerollWorld(biomes[i], seeds[i]);
        }
        const spawn = lab.getSpawnOrigin();
        const modelScale = i % 2 === 0 ? 1.0 : 1.25;

        // 1. Find an open battle amphitheater around spawn in local combat-lab coords.
        const amphitheater = findOpenBattleAmphitheater3D({
          originX: spawn[0],
          originZ: spawn[2],
          getTerrainHeight: lab.getTerrainHeightAt,
          searchRadius: 28,
        });
        expect(amphitheater.y).toBeGreaterThanOrEqual(0.0);

        // 2. Stack Rock Slide mounds + Earthquake fault directly in front of the amphitheater!
        const heroPos = new THREE.Vector3(amphitheater.x, amphitheater.y, amphitheater.z);
        const moundSpot = { x: amphitheater.x, z: amphitheater.z + 5.5 };
        for (let k = 0; k < 3; k++) {
          lab.castRealSkill('rock_slide', moundSpot);
        }
        lab.castRealSkill('earthquake', { x: amphitheater.x + 1.5, z: amphitheater.z + 4.0 });
        for (let s = 0; s < 26; s++) {
          lab.tick(0.05, 0.05 * (s + 1), heroPos, cam);
        }

        const worldTerrain = createWorldTerrainHeightSampler(lab.getTerrainHeightAt, modelScale);
        const ax = amphitheater.x * modelScale;
        const az = amphitheater.z * modelScale;
        const ay = worldTerrain(ax, az);

        // 3. Test both a low-angle close-up AND a wide tactical battle shot looking across the fresh mound!
        const closeUpSolved = solveUnobstructedCamera3D({
          desiredPos: new THREE.Vector3(ax, ay + 1.4 * modelScale, az + 6.5 * modelScale),
          lookAt: new THREE.Vector3(ax, ay + 1.25 * modelScale, az),
          getTerrainHeight: worldTerrain,
          minCamGroundClearance: 1.6 * modelScale,
          rayClearance: 0.95 * modelScale,
          maxLift: 14.0 * modelScale,
          isCloseUp: true,
        });
        expect(closeUpSolved.stillOccluded).toBe(false);
        expect(closeUpSolved.position.y).toBeGreaterThanOrEqual(
          worldTerrain(closeUpSolved.position.x, closeUpSolved.position.z) + 1.6 * modelScale - 1e-5,
        );
        expect(
          checkTerrainRayOcclusion3D(
            closeUpSolved.position,
            closeUpSolved.lookAt,
            worldTerrain,
            24,
            0.95 * modelScale,
          ).occluded,
        ).toBe(false);

        const wideSolved = solveUnobstructedCamera3D({
          desiredPos: new THREE.Vector3(ax - 3 * modelScale, ay + 5.0 * modelScale, az + 24 * modelScale),
          lookAt: new THREE.Vector3(ax, ay + 2.2 * modelScale, az),
          getTerrainHeight: worldTerrain,
          minCamGroundClearance: 1.6 * modelScale,
          rayClearance: 0.95 * modelScale,
          maxLift: 14.0 * modelScale,
          isCloseUp: false,
        });
        expect(wideSolved.stillOccluded).toBe(false);
        expect(wideSolved.position.y).toBeGreaterThanOrEqual(
          worldTerrain(wideSolved.position.x, wideSolved.position.z) + 1.6 * modelScale - 1e-5,
        );
        expect(
          checkTerrainRayOcclusion3D(wideSolved.position, wideSolved.lookAt, worldTerrain, 24, 0.95 * modelScale)
            .occluded,
        ).toBe(false);
      }
    } finally {
      lab.dispose();
    }
  });

  it('findContinuousPursuitCorridor3D avoids rivers and sheer cliffs to find one unbroken dry valley trail', () => {
    const chaseWaypoints: readonly (readonly [number, number])[] = [
      [0, 0],
      [4, -3],
      [6, -4],
      [26, -18],
      [44, -30],
      [60, -42],
      [72, -50],
      [78, -54],
    ];

    // Synthetic terrain:
    // - Diagonal river cutting directly across the default origin (0,0) trail (around u = wx + 1.4*wz in [-14, 14])
    // - Sheer vertical 24m cliff band to the southeast (u > 56)
    // - Clean gently rolling dry valley band to the northwest (u in [-58, -18])
    const canyonAndRiverTerrain = (wx: number, wz: number): number => {
      const crossTrack = wx + 1.44 * wz; // constant along the northeast [78, -54] corridor direction!
      if (crossTrack > -14 && crossTrack < 14) {
        return -2.4; // submerged river channel right along origin (0,0)'s trail!
      }
      if (crossTrack > 52) {
        return 2.0 + Math.min(24, (crossTrack - 52) * 3.5); // sheer cliff wall!
      }
      // Clean rolling dry valley floor (height 1.8m..3.2m)
      return 2.4 + 0.55 * Math.sin(wx * 0.05) + 0.35 * Math.cos(wz * 0.05);
    };

    const corridor = findContinuousPursuitCorridor3D({
      originX: 0,
      originZ: 0,
      searchRadius: 42,
      step: 6,
      waypoints: chaseWaypoints,
      waterLevel: 0.0,
      terrainHeight: canyonAndRiverTerrain,
    });

    expect(corridor.wetSampleCount).toBe(0);
    expect(corridor.minWaypointY).toBeGreaterThan(0.35);
    expect(corridor.maxCorridorSlope).toBeLessThan(0.35);
    // Every single continuous waypoint along the 85m trail is dry and walkable from ONE base origin!
    for (const [ox, oz] of chaseWaypoints) {
      const wy = canyonAndRiverTerrain(corridor.x + ox, corridor.z + oz);
      expect(wy).toBeGreaterThan(0.35);
      expect(wy).toBeLessThan(6.0);
    }

    // Flat dry terrain stays anchored at origin.
    const flatCorridor = findContinuousPursuitCorridor3D({
      originX: 10,
      originZ: -15,
      searchRadius: 30,
      step: 6,
      waypoints: chaseWaypoints,
      waterLevel: 0.0,
      terrainHeight: () => 2.0,
    });
    expect(flatCorridor.x).toBe(10);
    expect(flatCorridor.z).toBe(-15);
    expect(flatCorridor.wetSampleCount).toBe(0);

    // Real combat-lab verdant_forest world finds a continuous dry corridor across all 8 trail waypoints!
    const lab = buildCombatDestructionShowcase({ biome: 'verdant_forest', seed: { ox: 1427, oz: -883 } });
    try {
      const spawn = lab.getSpawnOrigin();
      const realCorridor = findContinuousPursuitCorridor3D({
        originX: spawn[0],
        originZ: spawn[2],
        searchRadius: 48,
        step: 6,
        waypoints: chaseWaypoints,
        waterLevel: 0.0,
        terrainHeight: lab.getTerrainHeightAt,
      });
      expect(Number.isFinite(realCorridor.score)).toBe(true);
      for (const [ox, oz] of chaseWaypoints) {
        expect(lab.getTerrainHeightAt(realCorridor.x + ox, realCorridor.z + oz)).toBeGreaterThan(0.35);
      }
    } finally {
      lab.dispose();
    }
  });

  it('computeUltimateCutInPose3D delivers anime whip-zoom FOV, Dutch roll ramp, caster-locked DoF, and 0 occlusion even with a mound behind the caster', () => {
    const flatTerrain = () => 1.5;
    const casterPos = new THREE.Vector3(10, 1.5, -8);
    const targetPos = new THREE.Vector3(24, 5.0, -18); // airborne Rayquaza northeast

    const p00 = computeUltimateCutInPose3D({
      casterPos,
      targetPos,
      progress01: 0.0,
      getTerrainHeight: flatTerrain,
      casterHeight: 4.81,
      baseFov: 46,
      fovPeak: 27,
      rollDeg: -9,
    });
    const p18 = computeUltimateCutInPose3D({
      casterPos,
      targetPos,
      progress01: 0.18,
      getTerrainHeight: flatTerrain,
      casterHeight: 4.81,
      baseFov: 46,
      fovPeak: 27,
      rollDeg: -9,
    });
    const p45 = computeUltimateCutInPose3D({
      casterPos,
      targetPos,
      progress01: 0.45,
      getTerrainHeight: flatTerrain,
      casterHeight: 4.81,
      baseFov: 46,
      fovPeak: 27,
      rollDeg: -9,
    });
    const pPeak = computeUltimateCutInPose3D({
      casterPos,
      targetPos,
      progress01: 0.525,
      getTerrainHeight: flatTerrain,
      casterHeight: 4.81,
      baseFov: 46,
      fovPeak: 27,
      rollDeg: -9,
    });
    const p60 = computeUltimateCutInPose3D({
      casterPos,
      targetPos,
      progress01: 0.6,
      getTerrainHeight: flatTerrain,
      casterHeight: 4.81,
      baseFov: 46,
      fovPeak: 27,
      rollDeg: -9,
    });
    const p80 = computeUltimateCutInPose3D({
      casterPos,
      targetPos,
      progress01: 0.8,
      getTerrainHeight: flatTerrain,
      casterHeight: 4.81,
      baseFov: 46,
      fovPeak: 27,
      rollDeg: -9,
    });
    const p100 = computeUltimateCutInPose3D({
      casterPos,
      targetPos,
      progress01: 1.0,
      getTerrainHeight: flatTerrain,
      casterHeight: 4.81,
      baseFov: 46,
      fovPeak: 27,
      rollDeg: -9,
    });

    // 1. Whip-zoom FOV curve with HD-2D >= 33° floor: rapid snap-in (0.0->0.45) -> peak squeeze (0.45->0.60) -> explosive widen (0.60->1.0)
    expect(p00.fov).toBeCloseTo(46, 3);
    expect(p18.fov).toBeLessThan(p00.fov - 8);
    expect(p45.fov).toBeLessThan(p18.fov);
    // Low fovPeak=27 is cleanly floored to 33° so 48x48 pixel sprites stay crisp!
    expect(pPeak.fov).toBeCloseTo(33, 3);
    expect(pPeak.fov).toBeGreaterThanOrEqual(33);
    expect(pPeak.fov).toBeLessThan(p45.fov);
    expect(pPeak.fov).toBeLessThan(p60.fov);
    expect(p80.fov).toBeGreaterThan(p60.fov + 12);
    expect(p100.fov).toBeGreaterThan(46);

    // 2. Moderated HD-2D DoF boost (<= 1.15 peak) + wide crisp focusRange (>= 0.45 * dist)
    expect(pPeak.dofBoost).toBeLessThanOrEqual(1.15 + 1e-6);
    expect(p00.dofBoost).toBeLessThanOrEqual(1.15 + 1e-6);
    expect(p100.dofBoost).toBeLessThanOrEqual(1.15 + 1e-6);
    expect(pPeak.focusRange).toBeGreaterThanOrEqual(pPeak.position.distanceTo(casterPos) * 0.44);

    // 3. Dramatic Dutch tilt roll peaks at charge climax & eases on release
    expect(Math.abs(pPeak.rollZ)).toBeCloseTo((9 * Math.PI) / 180, 4);
    expect(Math.abs(pPeak.rollZ)).toBeGreaterThan(Math.abs(p00.rollZ) * 2);
    expect(Math.abs(pPeak.rollZ)).toBeGreaterThan(Math.abs(p100.rollZ) * 3);

    // 4. Low heroic upward angle looking slightly past caster toward target + HD-2D distance floor + DoF locked onto caster
    expect(pPeak.position.y).toBeLessThan(pPeak.lookAt.y);
    expect(Math.hypot(pPeak.position.x - casterPos.x, pPeak.position.z - casterPos.z)).toBeGreaterThanOrEqual(10.0);
    const toTarget = new THREE.Vector2(targetPos.x - casterPos.x, targetPos.z - casterPos.z).normalize();
    const toLook = new THREE.Vector2(pPeak.lookAt.x - casterPos.x, pPeak.lookAt.z - casterPos.z);
    expect(toLook.dot(toTarget)).toBeGreaterThan(0.5);

    const casterCenter = new THREE.Vector3(casterPos.x, casterPos.y + 4.81 * 0.48, casterPos.z);
    expect(pPeak.focusDist).toBeCloseTo(pPeak.position.distanceTo(casterCenter), 5);
    expect(pPeak.stillOccluded).toBe(false);

    // 4. Tall dirt mound placed directly at/around the desired rear-flank cut-in camera behind the caster!
    const moundX = pPeak.position.x;
    const moundZ = pPeak.position.z;
    const moundBehindCaster = (wx: number, wz: number): number => {
      const dSq = Math.pow(wx - moundX, 2) + Math.pow(wz - moundZ, 2);
      const midX = (moundX + casterPos.x) * 0.5;
      const midZ = (moundZ + casterPos.z) * 0.5;
      const dMidSq = Math.pow(wx - midX, 2) + Math.pow(wz - midZ, 2);
      return 1.5 + 7.5 * Math.exp(-dSq / 7.5) + 5.5 * Math.exp(-dMidSq / 4.5);
    };

    const detoured = computeUltimateCutInPose3D({
      casterPos,
      targetPos,
      progress01: 0.525,
      getTerrainHeight: moundBehindCaster,
      casterHeight: 4.81,
      baseFov: 46,
      fovPeak: 27,
      rollDeg: -9,
    });

    expect(detoured.occludedOriginally).toBe(true);
    expect(detoured.stillOccluded).toBe(false);
    expect(detoured.appliedAzimuthDeg).not.toBe(0);
    // Lateral detour keeps heroic low-angle framing instead of sky-craning onto the 7.5m mound!
    expect(detoured.appliedLiftY).toBeLessThan(2.0);
    expect(detoured.position.y).toBeGreaterThanOrEqual(
      moundBehindCaster(detoured.position.x, detoured.position.z) + DEFAULT_MIN_CAM_GROUND_CLEARANCE - 1e-5,
    );
    expect(checkTerrainRayOcclusion3D(detoured.position, detoured.lookAt, moundBehindCaster).occluded).toBe(false);
    // Focus distance still locks strictly onto the casting Pokémon from the detoured camera!
    expect(detoured.focusDist).toBeCloseTo(detoured.position.distanceTo(casterCenter), 5);
  });

  it('keeps small casters (airborne Pikachu 1.85m & grounded Bulbasaur 2.15m) framed inside the 2.35:1 letterbox at fovPeak while preserving upward hero angle', () => {
    const flatTerrain = () => 1.5;

    // 1. Airborne leaping Pikachu (1.85m) aiming Thunderbolt up at high airborne Rayquaza (+5.5m above Pikachu)
    const pikaHeight = 1.85;
    const pikaPos = new THREE.Vector3(20, 4.2, -14); // 2.7m above ground
    const highRayquazaPos = new THREE.Vector3(34, 9.7, -24);
    const pikaPose = computeUltimateCutInPose3D({
      casterPos: pikaPos,
      targetPos: highRayquazaPos,
      progress01: 0.525,
      getTerrainHeight: flatTerrain,
      casterHeight: pikaHeight,
      baseFov: 46,
      fovPeak: 27,
    });
    expect(pikaPose.lookAt.y).toBeGreaterThanOrEqual(pikaPos.y + 0.35 * pikaHeight);
    expect(pikaPose.lookAt.y).toBeLessThanOrEqual(pikaPos.y + 0.88 * pikaHeight);
    expect(pikaPose.position.y).toBeLessThan(pikaPose.lookAt.y);
    expect(pikaPose.fov).toBeGreaterThanOrEqual(33);
    expect(Math.hypot(pikaPose.position.x - pikaPos.x, pikaPose.position.z - pikaPos.z)).toBeGreaterThanOrEqual(7.8 - 1e-4);
    expect(pikaPose.dofBoost).toBeLessThanOrEqual(1.15 + 1e-6);
    expect(pikaPose.stillOccluded).toBe(false);
    // Verify Pikachu's body center sits well inside the 2.35:1 cinema letterbox half-height at fovPeak=27°
    const pikaHalfH235 = pikaPose.focusDist * Math.tan(((pikaPose.fov * Math.PI) / 180) * 0.5) * (16 / 9 / 2.35);
    const pikaMidY = pikaPos.y + 0.5 * pikaHeight;
    expect(Math.abs(pikaPose.lookAt.y - pikaMidY)).toBeLessThan(pikaHalfH235 * 0.65);

    // 2. Grounded Bulbasaur (2.15m) casting Protect against high Rayquaza
    const bulbaHeight = 2.15;
    const bulbaPos = new THREE.Vector3(6, 1.5, -4);
    const bulbaPose = computeUltimateCutInPose3D({
      casterPos: bulbaPos,
      targetPos: new THREE.Vector3(18, 7.0, -12),
      progress01: 0.525,
      getTerrainHeight: flatTerrain,
      casterHeight: bulbaHeight,
      baseFov: 46,
      fovPeak: 27,
    });
    expect(bulbaPose.lookAt.y).toBeGreaterThanOrEqual(bulbaPos.y + 0.35 * bulbaHeight);
    expect(bulbaPose.lookAt.y).toBeLessThanOrEqual(bulbaPos.y + 0.88 * bulbaHeight);
    expect(bulbaPose.position.y).toBeLessThan(bulbaPose.lookAt.y);
    expect(bulbaPose.position.y).toBeGreaterThanOrEqual(1.5 + 1.0);
    expect(bulbaPose.stillOccluded).toBe(false);

    // 3. Grounded Pikachu (1.85m) against grounded enemy (zero upward target delta)
    const groundedPikaPos = new THREE.Vector3(6, 1.5, -4);
    const groundedPikaPose = computeUltimateCutInPose3D({
      casterPos: groundedPikaPos,
      targetPos: new THREE.Vector3(18, 1.5, -12),
      progress01: 0.525,
      getTerrainHeight: flatTerrain,
      casterHeight: pikaHeight,
      baseFov: 46,
      fovPeak: 27,
    });
    expect(groundedPikaPose.lookAt.y).toBeGreaterThanOrEqual(groundedPikaPos.y + 0.35 * pikaHeight);
    expect(groundedPikaPose.lookAt.y).toBeLessThanOrEqual(groundedPikaPos.y + 0.88 * pikaHeight);
    expect(groundedPikaPose.position.y).toBeLessThan(groundedPikaPose.lookAt.y);
    expect(groundedPikaPose.stillOccluded).toBe(false);
  });

  it('backs off colossal 12.5m boss casters (dist >= 20m, fov >= 33°, lookY ~0.52*effH) and enforces minDistMeters + maxDofBoost outside rescue domes', () => {
    const flatTerrain = () => 1.5;

    // 1. Colossal 12.5m airborne Rayquaza casting Draco Meteor down toward Eevee
    const rayHeight = 12.5;
    const rayPos = new THREE.Vector3(14, 5.5, -10);
    const eeveePos = new THREE.Vector3(2, 1.5, -2);
    for (const p of [0.0, 0.35, 0.525, 0.75, 1.0]) {
      const rayPose = computeUltimateCutInPose3D({
        casterPos: rayPos,
        targetPos: eeveePos,
        progress01: p,
        getTerrainHeight: flatTerrain,
        casterHeight: rayHeight,
        baseFov: 44,
        fovPeak: 29,
      });
      const horizDist = Math.hypot(rayPose.position.x - rayPos.x, rayPose.position.z - rayPos.z);
      expect(horizDist).toBeGreaterThanOrEqual(20.5);
      expect(rayPose.position.distanceTo(rayPos)).toBeGreaterThanOrEqual(20.5);
      expect(rayPose.fov).toBeGreaterThanOrEqual(33);
      expect(rayPose.dofBoost).toBeLessThanOrEqual(1.15 + 1e-6);
      expect(rayPose.focusRange).toBeGreaterThanOrEqual(horizDist * 0.45 - 1e-4);
      expect(rayPose.lookAt.y).toBeCloseTo(rayPos.y + 0.52 * rayHeight, 1);
      expect(rayPose.position.y).toBeLessThan(rayPose.lookAt.y);
      expect(rayPose.stillOccluded).toBe(false);
    }

    // 2. Small 2.15m Bulbasaur rescue cut-in with minDistMeters: 12.5 + maxDofBoost: 0.72 (outside Protect dome!)
    const bulbaPos = new THREE.Vector3(4, 1.5, -3);
    const rescuePose = computeUltimateCutInPose3D({
      casterPos: bulbaPos,
      targetPos: rayPos,
      progress01: 0.525,
      getTerrainHeight: flatTerrain,
      casterHeight: 2.15,
      minDistMeters: 12.5,
      maxDofBoost: 0.72,
    });
    expect(rescuePose.position.distanceTo(bulbaPos)).toBeGreaterThanOrEqual(12.0);
    expect(Math.hypot(rescuePose.position.x - bulbaPos.x, rescuePose.position.z - bulbaPos.z)).toBeGreaterThanOrEqual(
      12.0,
    );
    expect(rescuePose.dofBoost).toBeLessThanOrEqual(0.72);
    expect(rescuePose.focusRange).toBeGreaterThanOrEqual(5.5);
    expect(rescuePose.stillOccluded).toBe(false);
    expect(checkTerrainRayOcclusion3D(rescuePose.position, rescuePose.lookAt, flatTerrain).occluded).toBe(false);

    // 3. Even with a tall dirt mound sitting right at the desired rescue camera, detour stays >= 12.0m & unobstructed!
    const moundX = rescuePose.position.x;
    const moundZ = rescuePose.position.z;
    const rescueMound = (wx: number, wz: number): number => {
      const dSq = Math.pow(wx - moundX, 2) + Math.pow(wz - moundZ, 2);
      return 1.5 + 7.0 * Math.exp(-dSq / 9.0);
    };
    const rescueDetoured = computeUltimateCutInPose3D({
      casterPos: bulbaPos,
      targetPos: rayPos,
      progress01: 0.525,
      getTerrainHeight: rescueMound,
      casterHeight: 2.15,
      minDistMeters: 12.5,
      maxDofBoost: 0.72,
    });
    expect(rescueDetoured.occludedOriginally).toBe(true);
    expect(rescueDetoured.stillOccluded).toBe(false);
    expect(rescueDetoured.position.distanceTo(bulbaPos)).toBeGreaterThanOrEqual(12.0);
    expect(rescueDetoured.dofBoost).toBeLessThanOrEqual(0.72);
    expect(checkTerrainRayOcclusion3D(rescueDetoured.position, rescueDetoured.lookAt, rescueMound).occluded).toBe(
      false,
    );
  });
});
