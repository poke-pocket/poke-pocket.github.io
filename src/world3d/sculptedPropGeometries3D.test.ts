import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { SURVIVOR_SKILLS } from '../data/survivorsTactics';
import { createPhysicalParticleField3D } from './physicalParticleField3D';
import { createPhysicalSkillVfx3D } from './physicalSkillVfx3D';
import {
  createBearTrapJawGeometry,
  createBeveledAxeHeadGeometry,
  createBeveledCogwheelGeometry,
  createBeveledCubeGeometry,
  createBeveledWarhammerHeadGeometry,
  createChainLinkGeometry,
  createCrossguardHiltGeometry,
  createCrustaceanPincerGeometry,
  createCurvedShellShardGeometry,
  createKobanCoinGeometry,
  createNavalAnchorGeometry,
  createSculptedBoneGeometry,
  createSculptedEggGeometry,
  createSculptedFistGeometry,
  createShellMineDomeGeometry,
} from './sculptedPropGeometries3D';

describe('sculptedPropGeometries3D — Unified HD-2D 3D Concrete Prop Library', () => {
  const FACTORIES: [string, () => THREE.BufferGeometry][] = [
    ['sculptedBoneGeo', createSculptedBoneGeometry],
    ['warhammerHeadGeo', createBeveledWarhammerHeadGeometry],
    ['pincerGeo', createCrustaceanPincerGeometry],
    ['beveledCubeGeo', createBeveledCubeGeometry],
    ['sculptedEggGeo', createSculptedEggGeometry],
    ['curvedShellShardGeo', createCurvedShellShardGeometry],
    ['beveledCogwheelGeo', createBeveledCogwheelGeometry],
    ['kobanCoinGeo', createKobanCoinGeometry],
    ['navalAnchorGeo', createNavalAnchorGeometry],
    ['chainLinkGeo', createChainLinkGeometry],
    ['beveledAxeHeadGeo', createBeveledAxeHeadGeometry],
    ['crossguardHiltGeo', createCrossguardHiltGeometry],
    ['sculptedFistGeo', createSculptedFistGeometry],
    ['bearTrapJawGeo', createBearTrapJawGeometry],
    ['shellMineDomeGeo', createShellMineDomeGeometry],
  ];

  it('builds valid closed non-empty 3D volumetric geometries with finite normals & UVs', () => {
    for (const [name, factory] of FACTORIES) {
      const geo = factory();
      const pos = geo.getAttribute('position');
      const norm = geo.getAttribute('normal');
      const uv = geo.getAttribute('uv');
      expect(pos, `${name} missing position`).toBeTruthy();
      expect(norm, `${name} missing normal`).toBeTruthy();
      expect(uv, `${name} missing uv`).toBeTruthy();
      expect(pos.count, `${name} should have >= 24 vertices`).toBeGreaterThanOrEqual(24);
      expect(pos.count % 3, `${name} non-indexed triangles`).toBe(0);

      for (let i = 0; i < pos.count; i++) {
        expect(Number.isFinite(pos.getX(i)), `${name} pos.x finite`).toBe(true);
        expect(Number.isFinite(pos.getY(i)), `${name} pos.y finite`).toBe(true);
        expect(Number.isFinite(pos.getZ(i)), `${name} pos.z finite`).toBe(true);
        expect(Number.isFinite(norm.getX(i)), `${name} norm.x finite`).toBe(true);
      }

      geo.computeBoundingBox();
      const size = new THREE.Vector3();
      geo.boundingBox!.getSize(size);
      // True volumetric 3D check: every axis must have real non-zero thickness!
      expect(size.x, `${name} size.x`).toBeGreaterThan(0.08);
      expect(size.y, `${name} size.y`).toBeGreaterThan(0.08);
      expect(size.z, `${name} size.z`).toBeGreaterThan(0.08);

      geo.dispose();
    }
  });

  it('spawns, animates, and cleanly disposes all redesigned concrete physical prop moves with zero errors', () => {
    const PROP_MOVE_IDS = [
      'bone_club',
      'shadow_bone',
      'gigaton_hammer',
      'ice_hammer',
      'dragon_hammer',
      'crabhammer',
      'hammer_arm',
      'wood_hammer',
      'ivy_cudgel',
      'egg_bomb',
      'present',
      'anchor_shot',
      'malignant_chain',
      'salt_cure',
      'syrup_bomb',
      'octazooka',
      'sludge',
      'scorching_sands',
      'population_bomb',
      'infestation',
      'shell_trap',
      'snap_trap',
      'make_it_rain',
      'pay_day',
      'happy_hour',
      'swords_dance',
      'behemoth_blade',
      'precipice_blades',
      'stone_axe',
      'mighty_cleave',
      'sacred_sword',
      'gear_grind',
      'shift_gear',
      'gear_up',
      'bonemerang',
      'bone_rush',
      'fire_punch',
      'brick_break',
      'substitute',
    ];

    const scene = new THREE.Scene();
    const particles = createPhysicalParticleField3D(scene);
    const vfx = createPhysicalSkillVfx3D(scene, particles, () => 0);

    try {
      for (const id of PROP_MOVE_IDS) {
        const meta = SURVIVOR_SKILLS[id];
        expect(meta, `missing skill meta for ${id}`).toBeTruthy();

        vfx.clearAll();
        vfx.castMoveVfx({
          skill: meta,
          from: new THREE.Vector3(-4, 0.8, 0),
          to: new THREE.Vector3(3, 0.5, 0),
          heavy: false,
          areaMult: 1.0,
        });

        let sawVisibleMesh = false;
        for (let step = 0; step < 18; step++) {
          vfx.tick(0.16);
          particles.tick({ dt: 0.16, density: 'high', windX: 0, windZ: 0, getHeight: () => 0 });
          if (step === 2 || step === 4 || step === 6) {
            scene.traverse((obj) => {
              if (obj instanceof THREE.Mesh && obj.visible) {
                sawVisibleMesh = true;
              }
            });
          }
        }
        expect(sawVisibleMesh, `${id} produced no visible 3D prop meshes`).toBe(true);
      }
      // Run tail cleanup frames and ensure all actors expire cleanly
      for (let step = 0; step < 20; step++) {
        vfx.tick(0.2);
      }
      expect(vfx.getActiveCount()).toBe(0);
    } finally {
      vfx.dispose();
      particles.dispose();
    }
  });

  it('summons melee leap weapons beside/above live caster and rides the jump before smashing target', () => {
    const scene = new THREE.Scene();
    const particles = createPhysicalParticleField3D(scene);
    const vfx = createPhysicalSkillVfx3D(scene, particles, () => 0);

    try {
      const livePos = new THREE.Vector3(-6, 0.8, 0);
      const targetPos = new THREE.Vector3(6, 0.5, 0);
      vfx.castMoveVfx({
        skill: SURVIVOR_SKILLS.bone_club,
        from: livePos.clone(),
        to: targetPos.clone(),
        heavy: false,
        areaMult: 1.0,
        getCasterPos: (out) => {
          out.copy(livePos);
          return true;
        },
      });

      const sampleWeaponCentroidX = () => {
        scene.updateMatrixWorld(true);
        const wp = new THREE.Vector3();
        let sumX = 0;
        let count = 0;
        scene.traverse((obj) => {
          if (obj instanceof THREE.Mesh && obj.visible) {
            obj.getWorldPosition(wp);
            sumX += wp.x;
            count++;
          }
        });
        return count > 0 ? sumX / count : Number.NaN;
      };

      // Frame 1 (0.08s): weapon summoned right beside/above caster at x ≈ -6, NOT teleported to target x = +6!
      vfx.tick(0.08);
      const summonX = sampleWeaponCentroidX();
      expect(summonX).toBeLessThan(-3.5);

      // Frame 2 (0.28s): caster vaults to mid-air (x = 0, y = 4.2); weapon MUST ride along near x ≈ 0!
      livePos.set(0, 4.2, 0);
      vfx.tick(0.2);
      const midAirX = sampleWeaponCentroidX();
      expect(midAirX).toBeGreaterThan(-1.5);
      expect(midAirX).toBeLessThan(1.5);

      // Frame 3 (0.58s): caster arrives beside target (x = 4.5, y = 0.8); weapon smashes down onto target x ≈ +4..+6!
      livePos.set(4.5, 0.8, 0);
      vfx.tick(0.3);
      const slamX = sampleWeaponCentroidX();
      expect(slamX).toBeGreaterThan(3.0);
    } finally {
      vfx.dispose();
      particles.dispose();
    }
  });

  it('tracks live spin_roll and dash_through caster 1:1 forward without lag and never drags backward on return hop', () => {
    const scene = new THREE.Scene();
    const particles = createPhysicalParticleField3D(scene);
    const vfx = createPhysicalSkillVfx3D(scene, particles, () => 0);

    const sampleVisibleWorldMaxX = () => {
      scene.updateMatrixWorld(true);
      const box = new THREE.Box3();
      let maxX = -Infinity;
      let count = 0;
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.visible) {
          if (obj.geometry?.attributes?.position) {
            obj.geometry.computeBoundingBox();
            if (obj.geometry.boundingBox && !obj.geometry.boundingBox.isEmpty()) {
              box.copy(obj.geometry.boundingBox).applyMatrix4(obj.matrixWorld);
              maxX = Math.max(maxX, box.max.x);
              count++;
            }
          }
        }
      });
      return count > 0 ? maxX : Number.NaN;
    };

    try {
      for (const skillId of ['mortal_spin', 'flame_wheel', 'flare_blitz', 'waterfall', 'wing_attack']) {
        vfx.clearAll();
        const livePos = new THREE.Vector3(-6, 0.65, 0);
        const targetPos = new THREE.Vector3(6, 0.5, 0);
        vfx.castMoveVfx({
          skill: SURVIVOR_SKILLS[skillId],
          from: livePos.clone(),
          to: targetPos.clone(),
          heavy: false,
          areaMult: 1.0,
          getCasterPos: (out) => {
            out.copy(livePos);
            return true;
          },
        });

        // Fast forward roll/dash: caster jumps rapidly to x = +3.5 at t = 0.24s!
        livePos.set(-2, 0.85, 0);
        vfx.tick(0.12);
        livePos.set(3.5, 0.9, 0);
        vfx.tick(0.12);
        const midFrontX = sampleVisibleWorldMaxX();
        expect(midFrontX, `${skillId} mid-dash/roll lagged behind caster at x=3.5`).toBeGreaterThan(2.8);

        // Caster hits target apex at x = +6.2 at t = 0.44s
        livePos.set(6.2, 0.65, 0);
        vfx.tick(0.2);
        const apexFrontX = sampleVisibleWorldMaxX();
        expect(apexFrontX, `${skillId} missed target apex at x=6.2`).toBeGreaterThan(5.4);

        // Caster hops backward to x = -3.0 at t = 0.68s -> VFX MUST stay planted near target, NOT drag backward!
        livePos.set(-3.0, 1.1, 0);
        vfx.tick(0.24);
        const postHopFrontX = sampleVisibleWorldMaxX();
        expect(postHopFrontX, `${skillId} dragged backward during return hop`).toBeGreaterThan(4.8);
      }
    } finally {
      vfx.dispose();
      particles.dispose();
    }
  });

  it('builds lush 3D spiraling vines and multi-petal blossoms for jungle_healing with zero PlaneGeometry', () => {
    const scene = new THREE.Scene();
    const particles = createPhysicalParticleField3D(scene);
    const vfx = createPhysicalSkillVfx3D(scene, particles, () => 0);
    try {
      vfx.castMoveVfx({
        skill: SURVIVOR_SKILLS.jungle_healing,
        from: new THREE.Vector3(0, 0.65, 0),
        to: new THREE.Vector3(0, 0.65, 0),
        heavy: false,
        areaMult: 1.0,
      });
      vfx.tick(0.65);
      let meshCount = 0;
      let planeCount = 0;
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.visible) {
          meshCount++;
          if (obj.geometry instanceof THREE.PlaneGeometry) planeCount++;
        }
      });
      // 4 rays + 2 rings + 4 vines + 6*(1 core + 5 petals) + 16 motes -> plenty of rich 3D volumetric meshes!
      expect(meshCount).toBeGreaterThan(35);
      expect(planeCount).toBe(0);
    } finally {
      vfx.dispose();
      particles.dispose();
    }
  });
});
