import type { ArenaSharedCtx } from './arenaTypesAndProps';
import * as THREE from 'three';
import { POKEBALL_CATCH_STATS, ROOM_CATALOG, SPECIES_CATALOG, getPokemonPhysicalMetrics, getPokemonWorldScale3D } from '../../data/catalog';
import { HANDCRAFTED_SKILL_IDS, POKEMON_COMBAT_ROLES, SURVIVOR_SKILLS, WATER_LEVEL_3D, getTerrainHeight3D, type PokemonType18, type SkillAilmentKind, type SurvivorSkillId, type SurvivorSkillMeta, type TargetPriority } from '../../data/survivorsTactics';
import { MAX_PET_SLOTS } from '../../utils/petEngine';
import { getSkillVfxAtlas } from '../../data/skillVfx3D';
import { type PetSkinId, type SpeciesId } from '../../types/pet';
import { GYM_BADGE_CATALOG, getElementalSynergyBonus, getSkinDef, type GymBadgeId } from '../../data/metaProgression';
import { sound } from '../../utils/sound';
import { getSolarEcologicalSpeciesPool } from '../TimeEcologyModal';
import { getWeatherCombatBonus } from '../../utils/weatherSystem';
import { BILLBOARD_PITCH_TILT, SHARED_ENTITY_SHADOW_MAT, UNIT_SHADOW_GEO, createClearZoneBoundaryRing3D, isCombatTargetableEnemy3D, removeEnemyClearZoneRing3D, rollMonsterQuality, MONSTER_QUALITY_META, type ActiveFollower, type MonsterQuality, type Enemy3D, type Loot3D, type TacticalHazardNode3D, type Vfx3D } from './arenaTypesAndProps';
import { disposeDynamicSpriteShadowMesh, updateDynamicSpriteShadow3D } from '../../world3d/dynamicSpriteShadow3D';
import { isDevCheatActive } from '../../utils/devMode';
import {
  getLightningChainCountForUpgrade,
  getSkillUpgradeState,
  isElectricLightningSkill,
} from '../../data/runSkillUpgrades3D';
import { resolveKoChoreography3D, type KoHitContext } from '../../data/koEffects3D';
import { getSharedPixelVfxGeometries } from '../../world3d/pixelVfxGeometries3D';
import { resolveSkillCastTrajectory3D } from '../../world3d/worldSkillInteraction3D';
import { isAerialSpecies3D } from '../../data/ecologicalWildSpawns3D';
import { resolveSpecialPokemonVfx3D } from '../../data/specialPokemonVfx3D';
import { SANCTUARY_AURA_RADIUS_3D } from '../../data/sanctuaryPokemon3D';
import {
  PLEDGE_FIELD_META,
  TACTICAL_HAZARD_META,
  applyShieldShred3D,
  computeMercyClampedDamage3D,
  computeTerrainCombatBonus3D,
  evaluateElementalReaction3D,
  evaluatePledgeCombo3D,
  initEnemyShield3D,
} from '../../data/combatEnhancements3D';
import {
  BATTLE_WEATHER_SKILLS_3D,
  FOLLOWER_AILMENT_META,
  QUICK_BATTLE_ITEMS_3D,
  TRAVEL_MEAL_BUFFS,
  clampStatStage3D,
  getStatStageMultiplier3D,
  resolvePokemonAbility3D,
  resolvePokemonDeathrattle3D,
  resolveWeatherSkillForFollower3D,
  resolveWeatherSkillForMove3D,
  rollEnemyInflictedAilment3D,
  type BattleWeatherSkillId,
  type QuickBattleItemId,
  type TravelMealBuffId,
} from '../../data/buffAndStatus3D';
import { getNpcWalkSpriteFrames } from '../../data/worldTextures3D';
import { resolveNatureBehavior3D, rollWildPokemonNature3D } from '../../data/pokemonNatureAI3D';
import {
  getAwakeningFormSpriteUrl,
  resolveActiveAwakeningForm,
  type AwakeningFormDef,
} from '../../data/awakeningForms';
import { createAwakeningCrown3D, disposeAwakeningCrown3D } from '../../data/awakeningVfx3D';
import { evaluateAwakeningSynergies } from '../../data/awakeningSynergies';
import { disposeOrganicAreaField3D } from '../../world3d/organicAreaField3D';
import { resolveMoveCasterMotion3D, resolveMoveStyleProfile3D } from '../../world3d/moveVisualSignature3D';

/* eslint-disable @typescript-eslint/no-explicit-any */
export function createArenaCombatActions3D(rawCtx: Record<string, any>) {
  const { activateFollowerAwakeningRef, activeWorldRun, adventureStyleRef, buildResultSummary, camOrbitRef, captureFinishRef, comboRef, createSpriteEntity, diffMeta, endedRef, fovPunchRef, gameMode, getPixelTexture, liveOverlandCityRef, liveWeatherRef, metaBonusesRef, metaRef, onSkillWorldImpact, onUpdateMeta, pausedRef, pet, pixelSplatVfx, prefsRef, regionMeta, save, savePetsCountRef, scene, selectedBallIdRef, selectedQuickItemIdRef, setCaptureCutscene, setNearbyKoTarget, setResultSummary, setTactics, shakeRef, showBanner, simRef, solarInfoRef, tacticsRef, triggerBattleActionRef } = rawCtx as ArenaSharedCtx & { activateFollowerAwakeningRef?: { current: any }; onSkillWorldImpact?: (opts: { skill?: Pick<import('../../data/survivorsTactics').SurvivorSkillMeta, 'id' | 'pokemonType' | 'behavior' | 'hex' | 'rawPower' | 'powerMult'> & Partial<Pick<import('../../data/survivorsTactics').SurvivorSkillMeta, 'damageClass' | 'category' | 'hitCount' | 'drainPct' | 'healPct' | 'ailment' | 'priority'>>; skillId?: string; skillType: PokemonType18; fromX: number; fromY: number; fromZ: number; targetX: number; targetY: number; targetZ: number; rawPower: number; areaMult?: number; levelScale?: number; sizeScale?: number; ownerFollowerId?: string; ownerEnemyId?: number; targetEnemyId?: number; chainTargets?: { x: number; y: number; z: number }[]; enemyTier?: 'boss' | 'elite' | 'common'; cameraWeight?: number; allowTerrain?: boolean; allowAtmosphere?: boolean; heavyImpact?: boolean }) => void; pixelSplatVfx?: import('../../world3d/pixelSplatVfx3D').PixelSplatVfx3D; selectedQuickItemIdRef?: { current: QuickBattleItemId }; setTactics?: (updater: (t: any) => any) => void };
    const triggerFovPunch = (deltaDeg: number) => {
      if (!fovPunchRef || !prefsRef.current.screenShake) return;
      if (Math.abs(deltaDeg) > Math.abs(fovPunchRef.current)) {
        fovPunchRef.current = deltaDeg;
      }
    };
    const spawnLoot3D = (x: number, z: number, kind: Loot3D['kind'], value: number) => {
      const sim = simRef.current;
      if (!sim) return;
      const geo =
        kind === 'xp'
          ? new THREE.OctahedronGeometry(0.3)
          : kind === 'coin'
            ? new THREE.CylinderGeometry(0.28, 0.28, 0.1, 8)
            : kind === 'berry'
              ? new THREE.DodecahedronGeometry(0.34)
              : new THREE.BoxGeometry(0.42, 0.42, 0.42);
      const color =
        kind === 'xp'
          ? value >= 20
            ? 0xae3ec9
            : 0x339af0
          : kind === 'coin'
            ? 0xffd43b
            : kind === 'berry'
              ? 0xff6b6b
              : 0x4dabf7;
      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.38 }),
      );
      mesh.position.set(x, getTerrainHeight3D(x, z) + 0.5, z);
      scene.add(mesh);
      sim.loots.push({ x, z, kind, value, phase: Math.random() * 6, mesh });
    };

    // Procedural HD-2D Pixel-Art Skill VFX Texture Atlas (Zero raw untextured primitives!)
    const vfxAtlas = getSkillVfxAtlas();
    const decalPlaneGeo = new THREE.PlaneGeometry(2, 2);

    // Pooled Dynamic 3D Elemental Impact PointLights (ZERO runtime shader recompiles — lights added once!)
    const VFX_LIGHT_COUNT = prefsRef.current.powerSaver ? 2 : 3;
    const vfxLightPool = Array.from({ length: VFX_LIGHT_COUNT }, () => {
      const light = new THREE.PointLight(0xffffff, 0, 16, 1.6);
      light.castShadow = false;
      light.position.set(0, -100, 0);
      scene.add(light);
      return { light, life: 0, maxLife: 0.3, peakIntensity: 0 };
    });

    const spawnVfxLight3D = (
      x: number,
      y: number,
      z: number,
      hex: number,
      peakIntensity = 2.6,
      distance = 15,
      maxLife = 0.34,
    ) => {
      if (prefsRef.current.vfxOpacity <= 5) return;
      let slot = vfxLightPool[0];
      for (let i = 1; i < vfxLightPool.length; i++) {
        if (vfxLightPool[i].life < slot.life) slot = vfxLightPool[i];
      }
      slot.light.color.setHex(hex);
      slot.light.distance = distance;
      slot.light.position.set(x, y + 1.45, z);
      slot.life = maxLife;
      slot.maxLife = maxLife;
      slot.peakIntensity = peakIntensity;
      const alphaMul = prefsRef.current.vfxOpacity / 100;
      const flashMul = prefsRef.current.reduceFlashes ? 0.42 : 1.0;
      slot.light.intensity = peakIntensity * alphaMul * flashMul;
    };

    const tickVfxLights3D = (dt: number) => {
      const alphaMul = prefsRef.current.vfxOpacity / 100;
      const flashMul = prefsRef.current.reduceFlashes ? 0.42 : 1.0;
      for (let i = 0; i < vfxLightPool.length; i++) {
        const slot = vfxLightPool[i];
        if (slot.life <= 0) {
          if (slot.light.intensity !== 0) slot.light.intensity = 0;
          continue;
        }
        slot.life = Math.max(0, slot.life - dt);
        if (slot.life <= 0) {
          slot.light.intensity = 0;
        } else {
          const r = slot.life / slot.maxLife;
          slot.light.intensity = slot.peakIntensity * r * r * alphaMul * flashMul;
        }
      }
    };

    /** Evicts oldest low-priority particle VFX when full so hero 3D skill animations NEVER silently drop in swarms! */
    const ensureHeroVfxSlot = (sim: NonNullable<typeof simRef.current>, cap = 180): boolean => {
      if (sim.vfxs.length < cap) return true;
      const evictIdx = sim.vfxs.findIndex((v) => v.kind === 'particle');
      if (evictIdx === -1) return false;
      const old = sim.vfxs[evictIdx];
      scene.remove(old.mesh);
      old.mesh.traverse((child: any) => {
        if (child.material) {
          if (Array.isArray(child.material)) {
            for (const m of child.material) m?.dispose?.();
          } else {
            child.material.dispose?.();
          }
        }
      });
      sim.vfxs.splice(evictIdx, 1);
      return true;
    };

    const spawnPixelParticles = (
      x: number,
      y: number,
      z: number,
      tex: THREE.CanvasTexture,
      count = 6,
      speed = 4.6,
      scale = 0.72,
      rise = 3.2,
      gravity = 11.5,
    ) => {
      const sim = simRef.current;
      if (!sim || sim.vfxs.length > 150) return;
      const floorY = getTerrainHeight3D(x, z) + 0.16;
      for (let i = 0; i < count; i++) {
        const ang = (i * Math.PI * 2) / Math.max(1, count) + (Math.random() - 0.5) * 0.65;
        const spd = speed * (0.45 + Math.random() * 0.75);
        const sp = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: tex,
            transparent: true,
            opacity: 0.96,
            depthWrite: false,
          }),
        );
        const s = scale * (0.75 + Math.random() * 0.45);
        sp.scale.set(s, s, 1);
        sp.position.set(x, Math.max(floorY, y + 0.75), z);
        scene.add(sp);
        const life = 0.28 + Math.random() * 0.24;
        sim.vfxs.push({
          kind: 'particle',
          life,
          maxLife: life,
          baseScale: s,
          vx: Math.cos(ang) * spd,
          vy: rise * (0.65 + Math.random() * 0.7),
          vz: Math.sin(ang) * spd,
          targetY: floorY,
          gravity,
          mesh: sp,
        });
      }
    };

    const spawnGroundDecalWave = (
      x: number,
      y: number,
      z: number,
      tex: THREE.CanvasTexture,
      maxRadius: number,
      maxLife: number,
    ) => {
      const sim = simRef.current;
      if (!sim) return;
      const m = new THREE.Mesh(
        decalPlaneGeo,
        new THREE.MeshBasicMaterial({
          map: tex,
          transparent: true,
          opacity: 0.92,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, y + 0.16, z);
      m.scale.setScalar(0.35);
      scene.add(m);
      sim.vfxs.push({ kind: 'decal_wave', life: maxLife, maxLife, maxRadius, mesh: m });
    };

    const spawnGlowFlash = (
      x: number,
      y: number,
      z: number,
      hex: number,
      maxRadius: number,
      maxLife: number,
    ) => {
      const sim = simRef.current;
      if (!sim) return;
      const m = new THREE.Mesh(
        decalPlaneGeo,
        new THREE.MeshBasicMaterial({
          map: vfxAtlas.softGlow,
          color: hex,
          transparent: true,
          opacity: 0.82,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, y + 0.14, z);
      m.scale.setScalar(maxRadius * 0.6);
      scene.add(m);
      sim.vfxs.push({ kind: 'glow_flash', life: maxLife, maxLife, maxRadius, mesh: m });
    };

    const spawnSpriteBurst = (
      x: number,
      y: number,
      z: number,
      frames: THREE.CanvasTexture[],
      scale: number,
      maxLife: number,
      riseSpeed = 0,
    ) => {
      const sim = simRef.current;
      if (!sim) return;
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: frames[0],
          transparent: true,
          opacity: 1,
          depthWrite: false,
        }),
      );
      sp.scale.set(scale, scale, 1);
      sp.position.set(x, y, z);
      scene.add(sp);
      sim.vfxs.push({
        kind: 'sprite_burst',
        life: maxLife,
        maxLife,
        baseScale: scale,
        vy: riseSpeed,
        frames,
        mesh: sp,
      });
    };

    const spawnLightningBolt3D = (x: number, y: number, z: number, hex: number) => {
      const sim = simRef.current;
      if (!sim) return;
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: vfxAtlas.thunderbolt[0],
          transparent: true,
          opacity: 1,
          depthWrite: false,
        }),
      );
      sp.scale.set(3.2, 8.6, 1);
      sp.position.set(x, y + 4.2, z);
      scene.add(sp);
      sim.vfxs.push({
        kind: 'lightning',
        life: 0.34,
        maxLife: 0.34,
        frames: vfxAtlas.thunderbolt,
        mesh: sp,
      });
      spawnGroundDecalWave(x, y, z, vfxAtlas.electricRingDecal, 2.7, 0.34);
      spawnGlowFlash(x, y, z, hex, 2.8, 0.28);
      spawnVfxLight3D(x, y, z, hex, 3.4, 16, 0.32);
      spawnPixelParticles(x, y, z, vfxAtlas.electricSpark, 6, 5.4, 0.85, 4.2, 12);
    };

    // Shared HD-2D Pixel-Art & MagicaVoxel 3D VFX geometries (replaces all smooth Three.js primitives!)
    const pxGeos = getSharedPixelVfxGeometries();
    const pickVfxVar = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
    const BEAM_UP_VEC = new THREE.Vector3(0, 1, 0);

    const spawnBeam3D = (
      x0: number,
      y0: number,
      z0: number,
      x1: number,
      y1: number,
      z1: number,
      hex: number,
      radius = 0.36,
      maxLife = 0.36,
    ) => {
      const sim = simRef.current;
      if (!sim || !ensureHeroVfxSlot(sim)) return;
      const dx = x1 - x0;
      const dy = y1 - y0;
      const dz = z1 - z0;
      const len = Math.max(2.5, Math.min(26, Math.hypot(dx, dy, dz)));
      const dir = new THREE.Vector3(dx, dy, dz).normalize();
      const group = new THREE.Group();
      const frameOff = Math.floor(Math.random() * vfxAtlas.pixelBeamRibbons.length);
      const outer = new THREE.Mesh(
        pxGeos.crossBeamGeo,
        new THREE.MeshBasicMaterial({
          map: vfxAtlas.pixelBeamRibbons[frameOff],
          color: hex,
          transparent: true,
          opacity: 0.82,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      outer.scale.set(radius * 1.45, len, radius * 1.45);
      outer.rotation.y = Math.random() * Math.PI;
      const core = new THREE.Mesh(
        pxGeos.crossBeamGeo,
        new THREE.MeshBasicMaterial({
          map: vfxAtlas.pixelBeamRibbons[(frameOff + 1) % vfxAtlas.pixelBeamRibbons.length],
          color: 0xffffff,
          transparent: true,
          opacity: 0.96,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      core.scale.set(radius * 0.68, len, radius * 0.68);
      core.rotation.y = outer.rotation.y + Math.PI * 0.25;
      group.add(outer, core);
      // 3 traveling organic pixel shock-rings surging along the beam shaft!
      for (let rIdx = 0; rIdx < 3; rIdx++) {
        const bRing = new THREE.Mesh(
          pxGeos.unitDiscGeo,
          new THREE.MeshBasicMaterial({
            map: vfxAtlas.pixelShockwaveRings[(rIdx + frameOff) % vfxAtlas.pixelShockwaveRings.length],
            color: rIdx === 1 ? 0xffffff : hex,
            transparent: true,
            opacity: 0.9,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          }),
        );
        bRing.rotation.x = Math.PI / 2;
        bRing.rotation.z = Math.random() * Math.PI * 2;
        const rRad = radius * (2.1 + rIdx * 0.3);
        bRing.scale.set(rRad, rRad, 1);
        bRing.position.y = -len * 0.42 + rIdx * (len * 0.24);
        group.add(bRing);
      }
      group.position.set(x0 + dir.x * len * 0.5, y0 + dir.y * len * 0.5, z0 + dir.z * len * 0.5);
      group.quaternion.setFromUnitVectors(BEAM_UP_VEC, dir);
      scene.add(group);
      sim.vfxs.push({
        kind: 'beam_3d',
        life: maxLife,
        maxLife,
        baseScale: len,
        colorHex: hex,
        frames: vfxAtlas.pixelBeamRibbons,
        mesh: group,
      });
      // Sizzling sparks + dynamic elemental illumination + terminus flare along the volumetric beam axis
      spawnVfxLight3D(
        x0 + dir.x * len * 0.45,
        y0 + dir.y * len * 0.45,
        z0 + dir.z * len * 0.45,
        hex,
        2.9,
        17,
        maxLife,
      );
      const endX = x0 + dir.x * len;
      const endZ = z0 + dir.z * len;
      const endY = getTerrainHeight3D(endX, endZ);
      spawnGlowFlash(endX, endY, endZ, hex, Math.max(2.6, radius * 6.8), maxLife * 0.95);
      spawnGroundDecalWave(endX, endY, endZ, vfxAtlas.arcaneRingDecal, Math.max(2.2, radius * 5.2), maxLife * 0.85);
      spawnPixelParticles(endX, endY + 0.8, endZ, vfxAtlas.starGlint, 4, 4.8, 0.72, 3.0, 8.0);
      // Glowing terrain footprint flashes & sizzling sparks along the beam path!
      for (let s = 1; s <= 3; s++) {
        const u = s * 0.28;
        const bx = x0 + dir.x * len * u;
        const bz = z0 + dir.z * len * u;
        const bGy = getTerrainHeight3D(bx, bz);
        spawnGlowFlash(bx, bGy, bz, hex, Math.max(1.5, radius * 4.2), maxLife * 0.82);
        spawnPixelParticles(
          bx,
          y0 + dir.y * len * u,
          bz,
          vfxAtlas.starGlint,
          1,
          2.6,
          0.54,
          1.8,
          6.0,
        );
      }
    };

    const spawnShieldDome3D = (x: number, y: number, z: number, hex: number, radius = 2.6, maxLife = 0.72) => {
      const sim = simRef.current;
      if (!sim || !ensureHeroVfxSlot(sim)) return;
      const group = new THREE.Group();
      const shell = new THREE.Mesh(
        pxGeos.facetedDomeGeo,
        new THREE.MeshBasicMaterial({
          map: vfxAtlas.pixelBarrierDome,
          color: hex,
          transparent: true,
          opacity: 0.58,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      const baseRing = new THREE.Mesh(
        pxGeos.unitDiscGeo,
        new THREE.MeshBasicMaterial({
          map: pickVfxVar(vfxAtlas.pixelRuneRings),
          color: 0xffffff,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      baseRing.rotation.x = -Math.PI / 2;
      baseRing.rotation.z = Math.random() * Math.PI * 2;
      baseRing.position.y = 0.04;
      group.add(shell, baseRing);
      group.position.set(x, y + 0.08, z);
      group.rotation.y = Math.random() * Math.PI * 2;
      group.scale.setScalar(radius * 0.45);
      scene.add(group);
      sim.vfxs.push({
        kind: 'dome_shield',
        life: maxLife,
        maxLife,
        maxRadius: radius,
        colorHex: hex,
        mesh: group,
      });
    };

    const spawnAuraColumn3D = (x: number, y: number, z: number, hex: number, radius = 1.45, height = 4.6, maxLife = 0.62) => {
      const sim = simRef.current;
      if (!sim || !ensureHeroVfxSlot(sim)) return;
      const group = new THREE.Group();
      const varIdx = Math.floor(Math.random() * vfxAtlas.pixelAuraColumns.length);
      const outer = new THREE.Mesh(
        pxGeos.auraPrismGeo,
        new THREE.MeshBasicMaterial({
          map: vfxAtlas.pixelAuraColumns[varIdx],
          color: hex,
          transparent: true,
          opacity: 0.68,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      outer.scale.set(radius, height, radius);
      const inner = new THREE.Mesh(
        pxGeos.auraPrismGeo,
        new THREE.MeshBasicMaterial({
          map: vfxAtlas.pixelAuraColumns[(varIdx + 1) % vfxAtlas.pixelAuraColumns.length],
          color: 0xffffff,
          transparent: true,
          opacity: 0.62,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      inner.scale.set(radius * 0.56, height * 1.12, radius * 0.56);
      inner.rotation.y = Math.PI * 0.35;
      group.add(outer, inner);
      group.position.set(x, y + 0.05, z);
      group.rotation.y = Math.random() * Math.PI * 2;
      scene.add(group);
      sim.vfxs.push({
        kind: 'aura_column',
        life: maxLife,
        maxLife,
        maxRadius: radius,
        baseScale: height,
        colorHex: hex,
        frames: vfxAtlas.pixelAuraColumns,
        mesh: group,
      });
    };

    const spawnSkyMeteor3D = (
      tx: number,
      ty: number,
      tz: number,
      hex: number,
      frames: THREE.CanvasTexture[] = vfxAtlas.fireball,
      scale = 2.6,
      maxLife = 0.26,
    ) => {
      const sim = simRef.current;
      if (!sim || !ensureHeroVfxSlot(sim)) return;
      const sx = tx - 4.4 + (Math.random() - 0.5) * 1.6;
      const sy = ty + 10.5;
      const sz = tz - 3.2 + (Math.random() - 0.5) * 1.6;
      const fallDir = new THREE.Vector3(tx - sx, ty + 0.65 - sy, tz - sz).normalize();
      const group = new THREE.Group();
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: frames[0],
          color: frames === vfxAtlas.fireball ? 0xffffff : hex,
          transparent: true,
          opacity: 1,
          depthWrite: false,
        }),
      );
      sp.scale.set(scale, scale, 1);
      // Organic crackling pixel comet streak trailing behind the plummeting meteor!
      const tailLen = scale * 2.25;
      const tailIdx = Math.floor(Math.random() * vfxAtlas.pixelCometTails.length);
      const tailOuter = new THREE.Mesh(
        pxGeos.crossBeamGeo,
        new THREE.MeshBasicMaterial({
          map: vfxAtlas.pixelCometTails[tailIdx],
          color: hex,
          transparent: true,
          opacity: 0.82,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      tailOuter.scale.set(scale * 0.44, tailLen, scale * 0.44);
      tailOuter.position.set(-fallDir.x * tailLen * 0.46, -fallDir.y * tailLen * 0.46, -fallDir.z * tailLen * 0.46);
      tailOuter.quaternion.setFromUnitVectors(BEAM_UP_VEC, fallDir);
      const tailCore = new THREE.Mesh(
        pxGeos.crossBeamGeo,
        new THREE.MeshBasicMaterial({
          map: vfxAtlas.pixelCometTails[(tailIdx + 1) % vfxAtlas.pixelCometTails.length],
          color: 0xffffff,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      tailCore.scale.set(scale * 0.2, tailLen * 0.82, scale * 0.2);
      tailCore.position.set(-fallDir.x * tailLen * 0.38, -fallDir.y * tailLen * 0.38, -fallDir.z * tailLen * 0.38);
      tailCore.quaternion.copy(tailOuter.quaternion);
      group.add(sp, tailOuter, tailCore);
      group.position.set(sx, sy, sz);
      scene.add(group);
      // Ground landing lock glow warming up beneath the meteor before touchdown!
      spawnGlowFlash(tx, ty, tz, hex, scale * 1.05, maxLife + 0.06);
      sim.vfxs.push({
        kind: 'sky_meteor',
        life: maxLife,
        maxLife,
        baseScale: scale,
        startX: sx,
        startY: sy,
        startZ: sz,
        targetX: tx,
        targetY: ty + 0.65,
        targetZ: tz,
        colorHex: hex,
        frames,
        mesh: group,
      });
    };

    const spawnTrainerSummonBall3D = (
      sx: number,
      sy: number,
      sz: number,
      tx: number,
      ty: number,
      tz: number,
      summonPayload: NonNullable<Vfx3D['summonPayload']>,
      duration = 0.52,
    ) => {
      const sim = simRef.current;
      if (!sim) return;
      const ballUrl = ROOM_CATALOG[0]?.ballSprite ?? '/sprites/items/poke-ball.png';
      const ballSp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: getPixelTexture(ballUrl),
          transparent: true,
          alphaTest: 0.1,
        }),
      );
      ballSp.scale.set(1.08, 1.08, 1);
      ballSp.position.set(sx, sy, sz);
      scene.add(ballSp);
      sound.play('pokeball');
      spawnGlowFlash(tx, ty, tz, 0xff8787, 1.85, duration + 0.08);
      spawnGroundDecalWave(tx, ty, tz, vfxAtlas.arcaneRingDecal, 2.2, duration + 0.06);
      sim.vfxs.push({
        kind: 'trainer_summon_ball',
        life: duration,
        maxLife: duration,
        startX: sx,
        startY: sy,
        startZ: sz,
        targetX: tx,
        targetY: ty + 0.55,
        targetZ: tz,
        arcHeight: 3.1,
        summonPayload,
        mesh: ballSp,
      });
    };

    const spawnGroundPillar3D = (x: number, y: number, z: number, hex: number, radius = 0.62, height = 3.1, maxLife = 0.46) => {
      const sim = simRef.current;
      if (!sim || !ensureHeroVfxSlot(sim)) return;
      const group = new THREE.Group();
      const baseVar = Math.floor(Math.random() * 3);
      const baseYaw = Math.random() * Math.PI * 2;
      for (let k = 0; k < 3; k++) {
        const ang = (k * Math.PI * 2) / 3 + baseYaw + (Math.random() - 0.5) * 0.55;
        const m = new THREE.Mesh(
          pxGeos.voxelSpikeGeos[(baseVar + k) % 3],
          new THREE.MeshBasicMaterial({
            color: k === 0 ? hex : 0xe9ecef,
            vertexColors: true,
            transparent: true,
            opacity: k === 0 ? 0.95 : 0.82,
            depthWrite: false,
          }),
        );
        const hMul = (k === 0 ? 1.0 : 0.62 + Math.random() * 0.22) * (0.9 + Math.random() * 0.22);
        const rMul = (k === 0 ? 1.0 : 0.56 + Math.random() * 0.2) * (0.88 + Math.random() * 0.24);
        m.scale.set(radius * rMul, height * hMul, radius * rMul * (0.88 + Math.random() * 0.24));
        m.rotation.y = Math.random() * Math.PI * 2;
        if (k > 0) {
          m.position.set(Math.cos(ang) * radius * (0.68 + Math.random() * 0.25), 0, Math.sin(ang) * radius * (0.68 + Math.random() * 0.25));
          m.rotation.z = (k === 1 ? 1 : -1) * (0.18 + Math.random() * 0.14);
          m.rotation.x = (Math.random() - 0.5) * 0.26;
        }
        group.add(m);
      }
      group.position.set(x, y - 0.1, z);
      group.scale.set(1, 0.08, 1);
      scene.add(group);
      sim.vfxs.push({
        kind: 'ground_pillar',
        life: maxLife,
        maxLife,
        baseScale: 1,
        colorHex: hex,
        mesh: group,
      });
    };

    /** Sweeping 3D hand-pixelated GBA/SNES crescent blade/claw slash ribbon oriented toward the target! */
    const spawnSlashArc3D = (
      x: number,
      y: number,
      z: number,
      aimYaw: number,
      hex: number,
      radius = 1.85,
      tilt = 0.24,
      spinSign = 1,
      maxLife = 0.24,
    ) => {
      const sim = simRef.current;
      if (!sim || !ensureHeroVfxSlot(sim)) return;
      const group = new THREE.Group();
      const sIdx = Math.floor(Math.random() * vfxAtlas.pixelSlashArcs.length);
      const flipY = Math.random() < 0.5 ? -1 : 1;
      const outer = new THREE.Mesh(
        pxGeos.unitDiscGeo,
        new THREE.MeshBasicMaterial({
          map: vfxAtlas.pixelSlashArcs[sIdx],
          color: hex,
          transparent: true,
          opacity: 0.94,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      const core = new THREE.Mesh(
        pxGeos.unitDiscGeo,
        new THREE.MeshBasicMaterial({
          map: vfxAtlas.pixelSlashArcs[(sIdx + 1) % vfxAtlas.pixelSlashArcs.length],
          color: 0xffffff,
          transparent: true,
          opacity: 0.96,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      outer.rotation.x = -Math.PI / 2;
      outer.scale.set(1.48, 1.48 * flipY, 1);
      core.rotation.x = -Math.PI / 2;
      core.scale.set(1.38, 1.38 * flipY, 1);
      core.position.y = 0.03;
      group.add(outer, core);
      group.position.set(x, y + 0.95, z);
      group.rotation.order = 'YXZ';
      group.rotation.y = aimYaw - spinSign * (0.82 + Math.random() * 0.24);
      group.rotation.z = tilt + (Math.random() - 0.5) * 0.14;
      group.scale.setScalar(radius * 0.74);
      scene.add(group);
      sim.vfxs.push({
        kind: 'slash_arc_3d',
        life: maxLife,
        maxLife,
        maxRadius: radius,
        spinSign,
        colorHex: hex,
        mesh: group,
      });
    };

    /** Jagged 3D multi-segment pixel chain lightning bolt leaping between two world points! */
    const spawnChainArc3D = (
      x0: number,
      y0: number,
      z0: number,
      x1: number,
      y1: number,
      z1: number,
      hex = 0xffe066,
      maxLife = 0.24,
    ) => {
      const sim = simRef.current;
      if (!sim || !ensureHeroVfxSlot(sim)) return;
      const segs = 6;
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= segs; s++) {
        const u = s / segs;
        const jitter = s === 0 || s === segs ? 0 : 0.72 * Math.sin(u * Math.PI);
        pts.push(
          new THREE.Vector3(
            x0 + (x1 - x0) * u + (Math.random() - 0.5) * jitter,
            y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * 0.45 + (Math.random() - 0.5) * jitter * 0.5,
            z0 + (z1 - z0) * u + (Math.random() - 0.5) * jitter,
          ),
        );
      }
      const group = new THREE.Group();
      const baseVar = Math.floor(Math.random() * vfxAtlas.pixelLightningSegs.length);
      for (let s = 0; s < segs; s++) {
        const a = pts[s];
        const b = pts[s + 1];
        const diff = b.clone().sub(a);
        const len = Math.max(0.2, diff.length());
        const dir = diff.normalize();
        const midU = (s + 0.5) / segs;
        // Smooth continuous thickness taper & plasma undulation along the chain lightning arc!
        const widthProfile = (1.28 - midU * 0.72) * (1 + 0.16 * Math.sin(midU * Math.PI * 2));
        const segTex = vfxAtlas.pixelLightningSegs[(baseVar + s) % vfxAtlas.pixelLightningSegs.length];
        const outer = new THREE.Mesh(
          pxGeos.crossBeamGeo,
          new THREE.MeshBasicMaterial({
            map: segTex,
            color: hex,
            transparent: true,
            opacity: 0.9,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          }),
        );
        outer.scale.set(0.32 * widthProfile, len, 0.32 * widthProfile);
        outer.position.copy(a).addScaledVector(dir, len * 0.5);
        outer.quaternion.setFromUnitVectors(BEAM_UP_VEC, dir);
        const core = new THREE.Mesh(
          pxGeos.crossBeamGeo,
          new THREE.MeshBasicMaterial({
            map: vfxAtlas.pixelLightningSegs[(baseVar + s + 1) % vfxAtlas.pixelLightningSegs.length],
            color: 0xffffff,
            transparent: true,
            opacity: 0.98,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          }),
        );
        core.scale.set(0.15 * widthProfile, len, 0.15 * widthProfile);
        core.position.copy(outer.position);
        core.quaternion.copy(outer.quaternion);
        group.add(outer, core);
      }
      scene.add(group);
      sim.vfxs.push({
        kind: 'chain_arc_3d',
        life: maxLife,
        maxLife,
        colorHex: hex,
        frames: vfxAtlas.pixelLightningSegs,
        mesh: group,
      });
    };

    /** Stepped pixel-art expanding shockwave ring sweeping above the terrain (ZERO smooth donuts!) */
    const spawnShockwaveTorus3D = (
      x: number,
      y: number,
      z: number,
      hex: number,
      maxRadius = 5.4,
      maxLife = 0.42,
    ) => {
      const sim = simRef.current;
      if (!sim || !ensureHeroVfxSlot(sim)) return;
      const group = new THREE.Group();
      const v0 = Math.floor(Math.random() * vfxAtlas.pixelShockwaveRings.length);
      const outer = new THREE.Mesh(
        pxGeos.unitDiscGeo,
        new THREE.MeshBasicMaterial({
          map: vfxAtlas.pixelShockwaveRings[v0],
          color: hex,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      outer.rotation.x = -Math.PI / 2;
      outer.rotation.z = Math.random() * Math.PI * 2;
      if (Math.random() < 0.5) outer.scale.x = -1;
      const core = new THREE.Mesh(
        pxGeos.unitDiscGeo,
        new THREE.MeshBasicMaterial({
          map: vfxAtlas.pixelShockwaveRings[(v0 + 1) % vfxAtlas.pixelShockwaveRings.length],
          color: 0xffffff,
          transparent: true,
          opacity: 0.86,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      core.rotation.x = -Math.PI / 2;
      core.rotation.z = Math.random() * Math.PI * 2;
      core.position.y = 0.04;
      core.scale.set(0.88, 0.88, 1);
      group.add(outer, core);
      group.position.set(x, y + 0.24, z);
      group.scale.set(0.55, 1.0, 0.55);
      scene.add(group);
      sim.vfxs.push({
        kind: 'shockwave_3d',
        life: maxLife,
        maxLife,
        maxRadius,
        colorHex: hex,
        mesh: group,
      });
      if (maxRadius >= 4.2) {
        spawnVfxLight3D(x, y, z, hex, 2.5, Math.min(20, maxRadius * 2.8), maxLife * 0.85);
      }
    };

    /** 3-tier organic pixel-art spiraling vortex / cyclone (each tier uses a distinct hand-pixelated swirl!) */
    const spawnVortex3D = (
      x: number,
      y: number,
      z: number,
      hex: number,
      radius = 3.2,
      height = 3.4,
      maxLife = 0.56,
      spinSign = 1,
    ) => {
      const sim = simRef.current;
      if (!sim || !ensureHeroVfxSlot(sim)) return;
      const group = new THREE.Group();
      const baseOff = Math.floor(Math.random() * vfxAtlas.pixelVortexSwirls.length);
      for (let tier = 0; tier < 3; tier++) {
        const tierFrac = tier / 2;
        const flip = Math.random() < 0.5 ? -1 : 1;
        const ring = new THREE.Mesh(
          pxGeos.unitDiscGeo,
          new THREE.MeshBasicMaterial({
            map: vfxAtlas.pixelVortexSwirls[(baseOff + tier) % vfxAtlas.pixelVortexSwirls.length],
            color: tier === 1 ? 0xffffff : hex,
            transparent: true,
            opacity: tier === 1 ? 0.84 : 0.76,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          }),
        );
        ring.rotation.x = -Math.PI / 2 + (tier - 1) * 0.14;
        ring.rotation.z = Math.random() * Math.PI * 2;
        ring.position.y = 0.25 + tierFrac * height * 0.55;
        const rScale = 0.56 + tierFrac * 0.54;
        ring.scale.set(rScale * flip, rScale, 1);
        group.add(ring);
      }
      group.position.set(x, y + 0.12, z);
      group.scale.set(radius * 0.42, 0.65, radius * 0.42);
      scene.add(group);
      sim.vfxs.push({
        kind: 'vortex_3d',
        life: maxLife,
        maxLife,
        maxRadius: radius,
        baseScale: height,
        spinSign,
        colorHex: hex,
        mesh: group,
      });
    };

    /** Curving 3D life-siphon orbs flowing back from a hit enemy to the casting Pokémon! */
    const spawnDrainOrbs3D = (
      x0: number,
      y0: number,
      z0: number,
      ownerId: string | undefined,
      tx: number,
      ty: number,
      tz: number,
      hex = 0x51cf66,
      count = 3,
    ) => {
      const sim = simRef.current;
      if (!sim || !ensureHeroVfxSlot(sim)) return;
      for (let k = 0; k < count; k++) {
        const sp = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: k === 0 ? vfxAtlas.healPlus : vfxAtlas.starGlint,
            color: hex,
            transparent: true,
            opacity: 0.96,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        );
        const startX = x0 + (Math.random() - 0.5) * 0.9;
        const startY = y0 + 0.7 + Math.random() * 0.5;
        const startZ = z0 + (Math.random() - 0.5) * 0.9;
        sp.position.set(startX, startY, startZ);
        sp.scale.set(0.68, 0.68, 1);
        scene.add(sp);
        const life = 0.44 + k * 0.08;
        sim.vfxs.push({
          kind: 'drain_orb',
          life,
          maxLife: life,
          baseScale: 0.68,
          startX,
          startY,
          startZ,
          targetX: tx,
          targetY: ty + 0.95,
          targetZ: tz,
          followOwnerId: ownerId,
          arcHeight: 1.45 + k * 0.55,
          vx: (Math.random() - 0.5) * 2.2,
          vz: (Math.random() - 0.5) * 2.2,
          colorHex: hex,
          mesh: sp,
        });
      }
    };

    /** Lingering 3D elemental aftermath ground pool (Toxic Sludge / Frost Sheet / Scorched Crater / Spore Field)! */
    const spawnHazardPool3D = (
      x: number,
      y: number,
      z: number,
      decalTex: THREE.CanvasTexture,
      hex: number,
      radius = 3.2,
      maxLife = 2.4,
      particleTex?: THREE.CanvasTexture,
    ) => {
      const sim = simRef.current;
      if (!sim || !ensureHeroVfxSlot(sim)) return;
      const mesh = new THREE.Mesh(
        decalPlaneGeo,
        new THREE.MeshBasicMaterial({
          map: decalTex,
          color: hex,
          transparent: true,
          opacity: 0.56,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.rotation.z = Math.random() * Math.PI * 2;
      mesh.position.set(x, y + 0.11, z);
      mesh.scale.setScalar(radius * 1.4);
      scene.add(mesh);
      sim.vfxs.push({
        kind: 'hazard_pool_3d',
        life: maxLife,
        maxLife,
        maxRadius: radius,
        colorHex: hex,
        particleTex,
        tickAccum: 0.15,
        mesh,
      });
    };

    /** Oriented 3D pixel rune focus ring popping in front of the caster on heavy beams & orbs! */
    const spawnCastHalo3D = (
      x: number,
      y: number,
      z: number,
      dirX: number,
      dirZ: number,
      hex: number,
      radius = 1.15,
      maxLife = 0.28,
    ) => {
      const sim = simRef.current;
      if (!sim || !ensureHeroVfxSlot(sim)) return;
      const len = Math.hypot(dirX, dirZ) || 1;
      const nx = dirX / len;
      const nz = dirZ / len;
      const group = new THREE.Group();
      const rIdx = Math.floor(Math.random() * vfxAtlas.pixelRuneRings.length);
      const outer = new THREE.Mesh(
        pxGeos.unitDiscGeo,
        new THREE.MeshBasicMaterial({
          map: vfxAtlas.pixelRuneRings[rIdx],
          color: hex,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      outer.rotation.z = Math.random() * Math.PI * 2;
      const inner = new THREE.Mesh(
        pxGeos.unitDiscGeo,
        new THREE.MeshBasicMaterial({
          map: vfxAtlas.pixelRuneRings[(rIdx + 1) % vfxAtlas.pixelRuneRings.length],
          color: 0xffffff,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      inner.rotation.z = Math.random() * Math.PI * 2;
      inner.scale.setScalar(0.68);
      group.add(outer, inner);
      group.position.set(x + nx * 0.85, y + 1.02, z + nz * 0.85);
      group.lookAt(x + nx * 5, y + 1.02, z + nz * 5);
      group.scale.setScalar(radius * 0.45);
      scene.add(group);
      sim.vfxs.push({
        kind: 'cast_halo_3d',
        life: maxLife,
        maxLife,
        maxRadius: radius,
        colorHex: hex,
        mesh: group,
      });
    };

    /** 3 fading element-tinted pixel ghost clones trailing along a high-speed dash/rush strike! */
    const spawnAfterimageTrail3D = (
      f: ActiveFollower,
      tx: number,
      tz: number,
      hex: number,
      steps = 3,
    ) => {
      const sim = simRef.current;
      if (!sim || !f.sprite || sim.vfxs.length > 180) return;
      const srcMat = f.sprite.material as THREE.MeshBasicMaterial;
      if (!srcMat?.map) return;
      const dx = tx - f.x;
      const dz = tz - f.z;
      const dist = Math.hypot(dx, dz) || 1;
      const reach = Math.min(3.2, dist * 0.65);
      const fScale = getPokemonWorldScale3D(f.species, f.stage, 1.0);
      for (let k = 0; k < steps; k++) {
        const frac = (k + 1) / (steps + 1);
        const gx = f.x + (dx / dist) * reach * frac;
        const gz = f.z + (dz / dist) * reach * frac;
        const gy = getTerrainHeight3D(gx, gz);
        const ghost = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: srcMat.map,
            color: hex,
            transparent: true,
            opacity: 0.56 - k * 0.1,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        );
        ghost.position.set(gx, gy + fScale * 0.48, gz);
        ghost.scale.set(fScale * 0.94, fScale * 0.94, 1);
        scene.add(ghost);
        const life = 0.22 + k * 0.06;
        sim.vfxs.push({
          kind: 'afterimage_3d',
          life,
          maxLife: life,
          baseScale: fScale * 0.94,
          colorHex: hex,
          mesh: ghost,
        });
      }
    };

    /** Frame-synchronized delayed combat choreography queue (safe across pauses & run resets!). */
    const scheduleCombatBeat = (delaySec: number, run: () => void) => {
      const sim = simRef.current;
      if (!sim) return;
      const q = (sim.delayedEvents ??= []);
      if (q.length > 140) return;
      q.push({ delay: Math.max(0, delaySec), run });
    };

    /** Blends a CSS hex color (#rrggbb) halfway toward bright white for crisp elemental hit flashes! */
    const blendHitFlashHex = (cssColor: string): number => {
      const m = /^#?([0-9a-f]{6})$/i.exec(cssColor.trim());
      if (!m) return 0xffb3b3;
      const n = parseInt(m[1], 16);
      const r = Math.min(255, Math.round(((n >> 16) & 255) * 0.55 + 255 * 0.45));
      const g = Math.min(255, Math.round(((n >> 8) & 255) * 0.55 + 255 * 0.45));
      const b = Math.min(255, Math.round((n & 255) * 0.55 + 255 * 0.45));
      return (r << 16) | (g << 8) | b;
    };

    /** Hand-pixelated manga starburst flash popping on critical hits & heavy finishers! */
    const spawnCritStar3D = (x: number, y: number, z: number, hex = 0xffe066, scale = 1.9, maxLife = 0.24) => {
      const sim = simRef.current;
      if (!sim || !ensureHeroVfxSlot(sim)) return;
      const group = new THREE.Group();
      const sIdx = Math.floor(Math.random() * vfxAtlas.pixelCritStars.length);
      const outer = new THREE.Mesh(
        pxGeos.unitDiscGeo,
        new THREE.MeshBasicMaterial({
          map: vfxAtlas.pixelCritStars[sIdx],
          color: hex,
          transparent: true,
          opacity: 0.94,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      const halfSc = scale * 0.62;
      outer.scale.set(halfSc * (Math.random() < 0.5 ? -1 : 1), halfSc, 1);
      outer.rotation.z = (Math.random() - 0.5) * 0.5;
      const core = new THREE.Mesh(
        pxGeos.unitDiscGeo,
        new THREE.MeshBasicMaterial({
          map: vfxAtlas.pixelCritStars[(sIdx + 1) % vfxAtlas.pixelCritStars.length],
          color: 0xffffff,
          transparent: true,
          opacity: 0.98,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      core.scale.setScalar(halfSc * 0.66);
      core.rotation.z = outer.rotation.z + 0.22;
      core.position.z = 0.02;
      group.add(outer, core);
      group.position.set(x, y + 1.05, z);
      group.rotation.y = camOrbitRef.current.yaw;
      scene.add(group);
      sim.vfxs.push({
        kind: 'crit_star_3d',
        life: maxLife,
        maxLife,
        baseScale: 1,
        colorHex: hex,
        mesh: group,
      });
    };

    /** Converging pixel-art danger / landing reticle counting down to strike impact! */
    const spawnTelegraphRing3D = (x: number, y: number, z: number, radius = 1.85, maxLife = 0.72, hex = 0xff5924) => {
      const sim = simRef.current;
      if (!sim || !ensureHeroVfxSlot(sim)) return;
      const group = new THREE.Group();
      const outer = new THREE.Mesh(
        pxGeos.unitDiscGeo,
        new THREE.MeshBasicMaterial({
          map: vfxAtlas.pixelReticleRing,
          color: hex,
          transparent: true,
          opacity: 0.88,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      outer.rotation.x = -Math.PI / 2;
      outer.rotation.z = Math.random() * Math.PI * 2;
      outer.scale.setScalar(radius);
      const inner = new THREE.Mesh(
        pxGeos.unitDiscGeo,
        new THREE.MeshBasicMaterial({
          map: pickVfxVar(vfxAtlas.pixelRuneRings),
          color: 0xffe066,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      inner.rotation.x = -Math.PI / 2;
      inner.scale.setScalar(radius * 0.2);
      inner.position.y = 0.03;
      group.add(outer, inner);
      group.position.set(x, y + 0.14, z);
      scene.add(group);
      sim.vfxs.push({
        kind: 'telegraph_ring_3d',
        life: maxLife,
        maxLife,
        maxRadius: radius,
        colorHex: hex,
        mesh: group,
      });
    };

    /** Computes exact parabolic impact point & duration for lobbed bomb projectiles and spawns a glowing ground landing reticle! */
    const spawnLobLandingReticle3D = (
      startX: number,
      startY: number,
      startZ: number,
      vx: number,
      vy: number,
      vz: number,
      gravity: number,
      splashRadius: number,
      hex: number,
    ) => {
      if (prefsRef.current.hidePlayerAttacks || gravity <= 0) return;
      const t0 = (vy + Math.sqrt(Math.max(0, vy * vy + 2 * gravity * 0.7))) / gravity;
      const gy0 = getTerrainHeight3D(startX + vx * t0, startZ + vz * t0);
      const dropH = Math.max(0.05, startY - (gy0 + 0.35));
      const tLand = Math.max(0.24, Math.min(1.18, (vy + Math.sqrt(Math.max(0, vy * vy + 2 * gravity * dropH))) / gravity));
      const landX = startX + vx * tLand;
      const landZ = startZ + vz * tLand;
      const gyLand = getTerrainHeight3D(landX, landZ);
      spawnTelegraphRing3D(landX, gyLand, landZ, splashRadius * 0.88, tLand, hex);
    };

    /** Graceful 3-segment lifted 3D energy tether arc linking a healer/supporter to an empowered ally! */
    const spawnSupportLink3D = (
      x0: number,
      y0: number,
      z0: number,
      x1: number,
      y1: number,
      z1: number,
      hex = 0x69db7c,
      maxLife = 0.42,
    ) => {
      const sim = simRef.current;
      if (!sim || !ensureHeroVfxSlot(sim)) return;
      const dist = Math.hypot(x1 - x0, z1 - z0);
      if (dist < 0.35 || dist > 26) return;
      const segs = 4;
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= segs; s++) {
        const u = s / segs;
        pts.push(
          new THREE.Vector3(
            x0 + (x1 - x0) * u,
            y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * Math.min(2.2, 0.75 + dist * 0.14),
            z0 + (z1 - z0) * u,
          ),
        );
      }
      const group = new THREE.Group();
      const ribBase = Math.floor(Math.random() * vfxAtlas.pixelBeamRibbons.length);
      for (let s = 0; s < segs; s++) {
        const a = pts[s];
        const b = pts[s + 1];
        const diff = b.clone().sub(a);
        const len = Math.max(0.15, diff.length());
        const dir = diff.normalize();
        const outer = new THREE.Mesh(
          pxGeos.crossBeamGeo,
          new THREE.MeshBasicMaterial({
            map: vfxAtlas.pixelBeamRibbons[(ribBase + s) % vfxAtlas.pixelBeamRibbons.length],
            color: hex,
            transparent: true,
            opacity: 0.78,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          }),
        );
        outer.scale.set(0.24, len, 0.24);
        outer.position.copy(a).addScaledVector(dir, len * 0.5);
        outer.quaternion.setFromUnitVectors(BEAM_UP_VEC, dir);
        const core = new THREE.Mesh(
          pxGeos.crossBeamGeo,
          new THREE.MeshBasicMaterial({
            map: vfxAtlas.pixelBeamRibbons[(ribBase + s + 1) % vfxAtlas.pixelBeamRibbons.length],
            color: 0xffffff,
            transparent: true,
            opacity: 0.9,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          }),
        );
        core.scale.set(0.11, len, 0.11);
        core.position.copy(outer.position);
        core.quaternion.copy(outer.quaternion);
        group.add(outer, core);
      }
      scene.add(group);
      sim.vfxs.push({
        kind: 'support_link_3d',
        life: maxLife,
        maxLife,
        colorHex: hex,
        frames: vfxAtlas.pixelBeamRibbons,
        mesh: group,
      });
    };

    /** Iconic Pokémon orbiting ascending chunky GBA pixel energy blades (Swords Dance / Dragon Dance / Boost)! */
    const spawnOrbitBlades3D = (
      x: number,
      y: number,
      z: number,
      hex: number,
      count = 4,
      radius = 1.55,
      maxLife = 0.68,
    ) => {
      const sim = simRef.current;
      if (!sim || !ensureHeroVfxSlot(sim)) return;
      const group = new THREE.Group();
      const bOff = Math.floor(Math.random() * vfxAtlas.pixelEnergyBlades.length);
      for (let k = 0; k < count; k++) {
        const ang = (k * Math.PI * 2) / count + (Math.random() - 0.5) * 0.18;
        const bladeHolder = new THREE.Group();
        bladeHolder.position.set(Math.cos(ang) * radius, 0.35 + (k % 2) * 0.16, Math.sin(ang) * radius);
        bladeHolder.rotation.y = -ang;
        bladeHolder.rotation.z = 0.14 + (Math.random() - 0.5) * 0.1;
        const bladeMesh = new THREE.Mesh(
          pxGeos.crossBottomGeo,
          new THREE.MeshBasicMaterial({
            map: vfxAtlas.pixelEnergyBlades[(bOff + k) % vfxAtlas.pixelEnergyBlades.length],
            color: k % 2 === 0 ? hex : 0xffffff,
            transparent: true,
            opacity: 0.95,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          }),
        );
        bladeMesh.scale.set(0.42, 1.55 + (k % 2) * 0.18, 0.42);
        bladeHolder.add(bladeMesh);
        group.add(bladeHolder);
      }
      group.position.set(x, y + 0.15, z);
      scene.add(group);
      sim.vfxs.push({
        kind: 'orbit_blades_3d',
        life: maxLife,
        maxLife,
        maxRadius: radius,
        startY: y + 0.15,
        colorHex: hex,
        mesh: group,
      });
      spawnVfxLight3D(x, y, z, hex, 2.4, 13, maxLife * 0.75);
    };

    /** Stepped MagicaVoxel 3D glacial crystal cage (3 asymmetric shard sculpts) encasing a frozen enemy! */
    const spawnIceCage3D = (en: Enemy3D, maxLife = 1.55) => {
      const sim = simRef.current;
      if (!sim || en.hp <= 0 || sim.vfxs.length > 180) return;
      if (sim.vfxs.some((v) => v.kind === 'ice_cage_3d' && v.followEnemyId === en.id)) return;
      const group = new THREE.Group();
      const sc = Math.max(0.85, en.worldScale * 0.56);
      const baseOff = Math.floor(Math.random() * 3);
      const baseAng = Math.random() * Math.PI * 2;
      for (let k = 0; k < 4; k++) {
        const ang = (k * Math.PI) / 2 + baseAng + (Math.random() - 0.5) * 0.35;
        const shard = new THREE.Mesh(
          pxGeos.voxelIceShardGeos[(baseOff + k) % 3],
          new THREE.MeshBasicMaterial({
            color: k % 2 === 0 ? 0x66d9e8 : 0xe3fafc,
            vertexColors: true,
            transparent: true,
            opacity: 0.66,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        );
        const hJit = 0.88 + Math.random() * 0.28;
        shard.scale.set(sc * 0.44, sc * (1.3 + (k % 2) * 0.32) * hJit, sc * 0.44);
        shard.position.set(Math.cos(ang) * sc * (0.44 + Math.random() * 0.12), 0, Math.sin(ang) * sc * (0.44 + Math.random() * 0.12));
        shard.rotation.y = Math.random() * Math.PI * 2;
        shard.rotation.z = Math.cos(ang) * (0.24 + Math.random() * 0.1);
        shard.rotation.x = Math.sin(ang) * (0.24 + Math.random() * 0.1);
        group.add(shard);
      }
      group.position.set(en.x, en.y + 0.04, en.z);
      group.scale.set(1, 0.1, 1);
      scene.add(group);
      sim.vfxs.push({
        kind: 'ice_cage_3d',
        life: maxLife,
        maxLife,
        followEnemyId: en.id,
        colorHex: 0x99e9f2,
        mesh: group,
      });
    };

    /** Twin counter-tilted organic pixel rune rings tightening around a debuffed or status-afflicted enemy! */
    const spawnStatusRing3D = (en: Enemy3D, hex: number, maxLife = 0.7) => {
      const sim = simRef.current;
      if (!sim || en.hp <= 0 || sim.vfxs.length > 180) return;
      if (sim.vfxs.some((v) => v.kind === 'status_ring_3d' && v.followEnemyId === en.id)) return;
      const group = new THREE.Group();
      const rad = Math.max(0.75, en.worldScale * 0.56);
      const rOff = Math.floor(Math.random() * vfxAtlas.pixelRuneRings.length);
      for (let k = 0; k < 2; k++) {
        const ring = new THREE.Mesh(
          pxGeos.unitDiscGeo,
          new THREE.MeshBasicMaterial({
            map: vfxAtlas.pixelRuneRings[(rOff + k) % vfxAtlas.pixelRuneRings.length],
            color: k === 0 ? hex : 0xffffff,
            transparent: true,
            opacity: k === 0 ? 0.88 : 0.74,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          }),
        );
        ring.rotation.x = Math.PI * (k === 0 ? 0.36 : -0.36);
        ring.rotation.y = k * 1.1 + Math.random() * 1.5;
        ring.rotation.z = Math.random() * Math.PI * 2;
        ring.scale.setScalar(rad * (k === 0 ? 1.04 : 0.82));
        group.add(ring);
      }
      group.position.set(en.x, en.y + en.worldScale * 0.45, en.z);
      scene.add(group);
      sim.vfxs.push({
        kind: 'status_ring_3d',
        life: maxLife,
        maxLife,
        followEnemyId: en.id,
        colorHex: hex,
        mesh: group,
      });
    };

    /** Flickering pixel-art converging energy charge orb gathering in front of muzzle before Ultimate Beams! */
    const spawnChargeSphere3D = (
      f: ActiveFollower,
      dirX: number,
      dirZ: number,
      hex: number,
      radius = 0.72,
      maxLife = 0.16,
    ) => {
      const sim = simRef.current;
      if (!sim || !ensureHeroVfxSlot(sim)) return;
      const len = Math.hypot(dirX, dirZ) || 1;
      const nx = dirX / len;
      const nz = dirZ / len;
      const group = new THREE.Group();
      const cOff = Math.floor(Math.random() * vfxAtlas.pixelChargeOrbs.length);
      const outer = new THREE.Mesh(
        pxGeos.unitDiscGeo,
        new THREE.MeshBasicMaterial({
          map: vfxAtlas.pixelChargeOrbs[cOff],
          color: hex,
          transparent: true,
          opacity: 0.84,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      const core = new THREE.Mesh(
        pxGeos.unitDiscGeo,
        new THREE.MeshBasicMaterial({
          map: vfxAtlas.pixelChargeOrbs[(cOff + 1) % vfxAtlas.pixelChargeOrbs.length],
          color: 0xffffff,
          transparent: true,
          opacity: 0.98,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      core.scale.setScalar(0.62);
      core.position.z = 0.03;
      const ring = new THREE.Mesh(
        pxGeos.unitDiscGeo,
        new THREE.MeshBasicMaterial({
          map: pickVfxVar(vfxAtlas.pixelRuneRings),
          color: hex,
          transparent: true,
          opacity: 0.88,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      ring.scale.setScalar(1.65);
      group.add(outer, core, ring);
      const mx = f.x + nx * 0.95;
      const my = f.y + 1.05;
      const mz = f.z + nz * 0.95;
      group.position.set(mx, my, mz);
      group.lookAt(mx + nx * 4, my, mz + nz * 4);
      group.scale.setScalar(radius * 0.35);
      scene.add(group);
      sim.vfxs.push({
        kind: 'charge_sphere_3d',
        life: maxLife,
        maxLife,
        maxRadius: radius,
        followOwnerId: f.id,
        vx: nx * 0.95,
        vz: nz * 0.95,
        colorHex: hex,
        frames: vfxAtlas.pixelChargeOrbs,
        mesh: group,
      });
      spawnVfxLight3D(mx, f.y, mz, hex, 2.2, 11, maxLife + 0.05);
      spawnPixelParticles(mx, my, mz, vfxAtlas.starGlint, 4, 2.6, 0.56, 1.4, 3.0);
    };

    /** Wide 3D Pixel-Art Elemental Terrain / Weather / Room Field Perimeter Ring + Rising Sky Motes! */
    const spawnFieldZone3D = (
      x: number,
      y: number,
      z: number,
      hex: number,
      radius = 8.4,
      maxLife = 2.6,
      particleTex?: THREE.CanvasTexture,
    ) => {
      const sim = simRef.current;
      if (!sim || !ensureHeroVfxSlot(sim)) return;
      const group = new THREE.Group();
      const outer = new THREE.Mesh(
        pxGeos.unitDiscGeo,
        new THREE.MeshBasicMaterial({
          map: pickVfxVar(vfxAtlas.pixelShockwaveRings),
          color: hex,
          transparent: true,
          opacity: 0.68,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      outer.rotation.x = -Math.PI / 2;
      outer.rotation.z = Math.random() * Math.PI * 2;
      outer.scale.set(radius, radius, 1);
      const inner = new THREE.Mesh(
        pxGeos.unitDiscGeo,
        new THREE.MeshBasicMaterial({
          map: pickVfxVar(vfxAtlas.pixelVortexSwirls),
          color: 0xffffff,
          transparent: true,
          opacity: 0.46,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      inner.rotation.x = -Math.PI / 2;
      inner.rotation.z = Math.random() * Math.PI * 2;
      inner.scale.setScalar(radius * 0.72);
      inner.position.y = 0.06;
      group.add(outer, inner);
      group.position.set(x, y + 0.14, z);
      scene.add(group);
      sim.vfxs.push({
        kind: 'field_zone_3d',
        life: maxLife,
        maxLife,
        maxRadius: radius,
        colorHex: hex,
        particleTex: particleTex ?? vfxAtlas.starGlint,
        tickAccum: 0.16,
        mesh: group,
      });
      spawnVfxLight3D(x, y, z, hex, 2.8, 20, 0.52);
    };

    /** Applies smooth kinetic knockback velocity & recoil jolt to a non-Boss enemy! */
    const applyEnemyKnockback = (en: Enemy3D, dirX: number, dirZ: number, strength: number) => {
      if (en.isBoss || strength <= 0) return;
      const len = Math.hypot(dirX, dirZ) || 1;
      const nx = dirX / len;
      const nz = dirZ / len;
      en.kbVx = Math.max(-22, Math.min(22, (en.kbVx ?? 0) + nx * strength * 5.6));
      en.kbVz = Math.max(-22, Math.min(22, (en.kbVz ?? 0) + nz * strength * 5.6));
      en.hitRecoilTilt = (nx >= 0 ? -1 : 1) * Math.min(0.28, 0.14 + strength * 0.04);
    };

    const spawnSkillProjectile3D = (opts: {
      x: number;
      y: number;
      z: number;
      vx: number;
      vy?: number;
      vz: number;
      gravity?: number;
      homing?: boolean;
      homingTurnRate?: number;
      spiralRate?: number;
      dmg: number;
      radius: number;
      pierce: number;
      life: number;
      colorHex: number;
      scale: number;
      frames: THREE.CanvasTexture[];
      ownerId?: string;
      skillId?: SurvivorSkillId;
      fromEnemy?: boolean;
      splashRadius?: number;
      slowsEnemy?: boolean;
      poisonsEnemy?: boolean;
      burnsEnemy?: boolean;
      ailment?: SkillAilmentKind;
      ailmentChance?: number;
      lifestealPct?: number;
      knockback?: number;
    }) => {
      const sim = simRef.current;
      if (!sim) return;
      const shouldTintProj =
        Boolean(opts.skillId) &&
        !opts.fromEnemy &&
        (opts.skillId === 'hyper_beam' ||
          opts.skillId === 'solar_beam' ||
          opts.skillId === 'will_o_wisp');
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: opts.frames[0],
          color: shouldTintProj ? opts.colorHex : 0xffffff,
          transparent: true,
          opacity: 1,
          depthWrite: false,
        }),
      );
      sprite.scale.set(opts.scale, opts.scale, 1);
      sprite.position.set(opts.x, opts.y, opts.z);

      // Additive ground light pool gliding under every flying skill!
      const glow = new THREE.Mesh(
        decalPlaneGeo,
        new THREE.MeshBasicMaterial({
          map: vfxAtlas.softGlow,
          color: opts.colorHex,
          transparent: true,
          opacity: 0.55,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      glow.rotation.x = -Math.PI / 2;
      glow.scale.setScalar(opts.scale * 0.72);
      glow.position.set(opts.x, getTerrainHeight3D(opts.x, opts.z) + 0.14, opts.z);

      // Organic flickering pixel-art comet tail streaking behind flying player & enemy/Boss projectiles!
      const spdLen = Math.hypot(opts.vx, opts.vy ?? 0, opts.vz) || 1;
      const tailLen = opts.fromEnemy
        ? Math.max(0.85, Math.min(1.75, opts.scale * 0.9))
        : Math.max(0.95, Math.min(2.7, opts.scale * 1.0));
      const tailRad = opts.fromEnemy
        ? Math.max(0.14, Math.min(0.32, opts.scale * 0.16))
        : Math.max(0.18, Math.min(0.46, opts.scale * 0.2));
      const tail = new THREE.Mesh(
        pxGeos.crossBeamGeo,
        new THREE.MeshBasicMaterial({
          map: pickVfxVar(vfxAtlas.pixelCometTails),
          color: opts.colorHex,
          transparent: true,
          opacity: opts.fromEnemy ? 0.56 : 0.68,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      const velDir = new THREE.Vector3(opts.vx / spdLen, (opts.vy ?? 0) / spdLen, opts.vz / spdLen);
      tail.scale.set(tailRad, tailLen, tailRad);
      tail.position.set(
        opts.x - velDir.x * tailLen * 0.52,
        opts.y - velDir.y * tailLen * 0.52,
        opts.z - velDir.z * tailLen * 0.52,
      );
      tail.quaternion.setFromUnitVectors(BEAM_UP_VEC, velDir);
      scene.add(tail);

      scene.add(sprite, glow);
      sim.projectiles.push({
        x: opts.x,
        y: opts.y,
        z: opts.z,
        vx: opts.vx,
        vy: opts.vy ?? 0,
        vz: opts.vz,
        gravity: opts.gravity,
        homing: opts.homing,
        homingTurnRate: opts.homingTurnRate,
        spiralRate: opts.spiralRate,
        dmg: opts.dmg,
        radius: opts.radius,
        pierce: opts.pierce,
        life: opts.life,
        animTime: Math.random() * 0.5,
        fromEnemy: opts.fromEnemy,
        ownerId: opts.ownerId,
        skillId: opts.skillId,
        splashRadius: opts.splashRadius,
        slowsEnemy: opts.slowsEnemy,
        poisonsEnemy: opts.poisonsEnemy,
        burnsEnemy: opts.burnsEnemy,
        ailment: opts.ailment,
        ailmentChance: opts.ailmentChance,
        lifestealPct: opts.lifestealPct,
        knockback: opts.knockback,
        colorHex: opts.colorHex,
        trailTimer: 0.04,
        frames: opts.frames,
        sprite,
        glow,
        tail,
      });
    };

    let inElementalReactionPass = false;

    const addBondEnergy = (sim: NonNullable<typeof simRef.current>, gain: number) => {
      if ((sim.teraBurstTimer ?? 0) > 0 || gain <= 0) return;
      const prev = sim.bondEnergy ?? 0;
      const scaledGain = gain * (metaBonusesRef.current.bondChargeMult ?? 1);
      const next = Math.min(100, prev + scaledGain);
      sim.bondEnergy = next;
      if (prev < 100 && next >= 100) {
        sound.play('levelup');
        showBanner('羁绊能量已满 100%！按 [Y] 或点击「太晶爆气」发动 18 秒全队太晶结晶化！', 3400);
      }
    };

    const getLiveSynergy = (sim: NonNullable<typeof simRef.current>) =>
      evaluateAwakeningSynergies(
        sim.followers.map((fl) => {
          const activeForm = fl.permanentAwakeningForm ?? ((fl.awakeningTimer ?? 0) > 0 ? fl.awakeningForm : null);
          return {
            fainted: fl.fainted,
            isAlpha: fl.isAlpha,
            awakeningKind: activeForm?.kind ?? null,
            permanentAwakened: Boolean(fl.permanentAwakeningForm),
          };
        }),
        sim.activePacts ?? [],
        (prefsRef.current.language ?? 'zh') as 'zh' | 'en' | 'ja',
      );

    const damageEnemy3D = (
      en: Enemy3D,
      rawAmount: number,
      color = '#ffe066',
      sourceFollowerId?: string,
      koCtx?: KoHitContext,
    ) => {
      const sim = simRef.current;
      if (!sim || en.hp <= 0) return;
      // Backline NPC Trainers, Peaceful Sanctuary Pokémon & Rescue Targets cannot be directly harmed!
      if (en.isTrainer && !en.trainerConceding) return;
      if (en.isSanctuaryFriendly && !en.sanctuaryHostile) return;
      if (en.isRescueTarget) return;

      const srcFollower = sourceFollowerId
        ? sim.followers.find((f) => f.id === sourceFollowerId)
        : undefined;
      const skMeta = koCtx?.skillId ? SURVIVOR_SKILLS[koCtx.skillId] : undefined;
      const incomingType: PokemonType18 =
        (skMeta?.element ?? (srcFollower ? SPECIES_CATALOG[srcFollower.species]?.element : 'normal')) as PokemonType18;

      const isRainOrNearWater =
        liveWeatherRef.current.kind === 'rain' ||
        liveWeatherRef.current.kind === 'storm' ||
        en.y <= WATER_LEVEL_3D + 0.35;
      const terrainMod = computeTerrainCombatBonus3D({
        attackerY: srcFollower ? srcFollower.y + (srcFollower.flyAlt ?? 0) : sim.py,
        targetY: en.y + (en.flyAlt ?? 0),
        skillType: incomingType,
        isRainOrNearWater,
      });
      const vulnMult = (en.vulnerableTimer ?? 0) > 0 ? 1.28 : 1.0;
      const breakMult = (en.breakTimer ?? 0) > 0 ? 1.38 : 1.0;
      const teraMult = (sim.teraBurstTimer ?? 0) > 0 ? 1.55 : 1.0;
      const pledgeMult = sim.activePledge?.kind === 'rainbow_pledge' ? 1.22 : 1.0;
      const srcActiveAwake = srcFollower
        ? (srcFollower.permanentAwakeningForm ?? ((srcFollower.awakeningTimer ?? 0) > 0 ? srcFollower.awakeningForm : null))
        : null;
      const megaExecMult =
        sim.activePacts?.has('mega_execute') &&
        srcActiveAwake &&
        (srcActiveAwake.kind === 'mega' || srcActiveAwake.kind === 'primal' || srcActiveAwake.kind === 'bond') &&
        (en.hp / Math.max(1, en.maxHp) <= 0.35 || (en.breakTimer ?? 0) > 0)
          ? 1.35
          : 1.0;
      const alphaDomBossMult =
        (en.isBoss || en.quality === 'epic' || en.quality === 'elite') && sim.followers.some((fl) => !fl.fainted && fl.isAlpha)
          ? 1.12
          : 1.0;
      const scaledAmount = Math.max(
        1,
        Math.round(rawAmount * vulnMult * breakMult * teraMult * pledgeMult * terrainMod.dmgMult * megaExecMult * alphaDomBossMult),
      );
      const rawFinalAmount = isDevCheatActive('oneHitKill')
        ? Math.max(scaledAmount * 99, Math.ceil(en.hp) + 999)
        : scaledAmount;
      const mercy = computeMercyClampedDamage3D({
        mercyMode: Boolean(sim.mercyMode || tacticsRef.current.mercyMode),
        currentHp: en.hp,
        incomingDmg: rawFinalAmount,
        isBoss: en.isBoss,
        isTrainer: en.isTrainer,
        isTrainerPet: en.isTrainerPet,
        isStreetDuel: en.isStreetDuel,
        isRescueTarget: en.isRescueTarget,
        knockedOut: en.knockedOut,
      });
      const amount = mercy.dmg;
      const actualDmg = Math.min(en.hp, amount);
      en.hp -= amount;
      en.aggroed = true;
      sim.totalDamage += actualDmg;
      if (srcFollower) {
        srcFollower.damageDealt += actualDmg;
      }
      if (!en.isTrainer && actualDmg > 0) {
        addBondEnergy(sim, en.isBoss ? 2.2 : 1.2);
      }
      en.hitFlash = 0.14;
      en.hitFlashHex = blendHitFlashHex(color);
      const isHeavyCritHit = Boolean(koCtx?.isCrit) || actualDmg >= en.maxHp * 0.28 || color === '#ffe066';
      if (isHeavyCritHit) {
        spawnCritStar3D(en.x, en.y, en.z, en.hitFlashHex, en.isBoss ? 2.5 : 1.75, 0.22);
        sound.play('crit');
      } else {
        sound.play('impact');
      }
      if (mercy.clampedToOne) {
        if (Math.random() < 0.35 || actualDmg > 0) {
          sim.dmgPops.push({
            id: sim.nextId++,
            wx: en.x,
            wy: en.y + 2.15,
            wz: en.z,
            text: '🤝 留情 1HP',
            color: '#69db7c',
            life: 0.72,
          });
        }
      } else if (prefsRef.current.showDamageNumbers) {
        sim.dmgPops.push({
          id: sim.nextId++,
          wx: en.x + (Math.random() - 0.5) * 0.6,
          wy: en.y + (en.isBoss ? 2.7 : 1.8),
          wz: en.z,
          text: `-${amount}`,
          color,
          life: 0.55,
        });
      }

      // Weakness Shield Shred & BREAK Stagger! (Boss / Epic / Ace Trainer Pokémon)
      if (!en.isTrainer && en.hp > 0 && (en.shieldHp ?? 0) > 0 && en.shieldWeakTypes && en.shieldWeakTypes.length > 0) {
        const isTelegraphInterrupt = Boolean(en.skillTelegraph || en.lungeState?.phase === 'windup');
        const shredRes = applyShieldShred3D({
          shieldHp: en.shieldHp!,
          weakTypes: en.shieldWeakTypes,
          incomingType,
          isTelegraphInterrupt,
        });
        en.shieldHp = shredRes.nextShieldHp;
        if (shredRes.broken) {
          en.breakTimer = 4.6;
          en.vulnerableTimer = Math.max(en.vulnerableTimer ?? 0, 6.0);
          en.shieldRegenTimer = 15.0;
          en.skillTelegraph = undefined;
          en.extraTelegraphs = undefined;
          en.lungeState = undefined;
          addBondEnergy(sim, 16);
          sound.play('levelup');
          spawnShockwaveTorus3D(en.x, en.y + 0.16, en.z, 0xffe066, Math.max(4.6, en.worldScale * 1.65), 0.48);
          spawnCritStar3D(en.x, en.y + 0.6, en.z, 0xffe066, 2.8, 0.34);
          spawnPixelParticles(en.x, en.y + 1.0, en.z, vfxAtlas.starGlint, 12, 5.2, 0.85, 4.6, 5.5);
          spawnLoot3D(en.x + 0.8, en.z, 'berry', 14);
          spawnLoot3D(en.x - 0.8, en.z, 'xp', 12);
          if ((sim.hitstopCooldown ?? 0) <= 0) {
            sim.hitstopTimer = Math.max(sim.hitstopTimer ?? 0, 0.055);
            sim.hitstopCooldown = 0.45;
          }
          sim.dmgPops.push({
            id: sim.nextId++,
            wx: en.x,
            wy: en.y + (en.isBoss ? 3.2 : 2.3),
            wz: en.z,
            text: shredRes.wasInterrupt ? '💥 打断破防 BREAK!' : '💥 弱点破防 BREAK!',
            color: '#ffe066',
            life: 1.15,
          });
          const spLabel = SPECIES_CATALOG[en.species]?.stageNames[en.stage] ?? SPECIES_CATALOG[en.species]?.defaultName ?? en.species;
          showBanner(`💥 【${spLabel}】护盾击破 BREAK！陷入 4.6 秒眩晕易伤并爆出补给球！`, 2600);
        }
      }

      // Real-Time Elemental Reactions (感电连锁 / 碎冰重击 / 燃爆火海)!
      if (!inElementalReactionPass && !en.isTrainer && en.hp > 0) {
        const reactRes = evaluateElementalReaction3D(
          en.elementalPrime,
          incomingType,
          (en.slowTimer ?? 0) > 0,
        );
        en.elementalPrime = reactRes.nextPrime;
        if (reactRes.reaction) {
          const rx = reactRes.reaction;
          addBondEnergy(sim, rx.bondGain);
          sim.dmgPops.push({
            id: sim.nextId++,
            wx: en.x,
            wy: en.y + (en.isBoss ? 3.1 : 2.2),
            wz: en.z,
            text: rx.label,
            color: rx.color,
            life: 0.95,
          });
          const rxBonusDmg = Math.max(6, Math.round(amount * rx.bonusMult));
          inElementalReactionPass = true;
          try {
            if (rx.kind === 'electro_charged') {
              en.paralyzeTimer = Math.max(en.paralyzeTimer ?? 0, rx.paralyzeSec ?? 1.8);
              spawnShockwaveTorus3D(en.x, en.y + 0.14, en.z, rx.colorHex, 4.2, 0.36);
              const chainFoes = sim.enemies
                .filter((o) => o.id !== en.id && isCombatTargetableEnemy3D(o) && Math.hypot(o.x - en.x, o.z - en.z) <= 7.2)
                .slice(0, rx.chainTargets ?? 3);
              for (const cf of chainFoes) {
                spawnLightningBolt3D(cf.x, cf.y, cf.z, rx.colorHex);
                cf.paralyzeTimer = Math.max(cf.paralyzeTimer ?? 0, 1.2);
                damageEnemy3D(cf, rxBonusDmg, rx.color, sourceFollowerId);
              }
            } else if (rx.kind === 'shatter_crit') {
              en.vulnerableTimer = Math.max(en.vulnerableTimer ?? 0, rx.vulnerableSec ?? 4.0);
              spawnCritStar3D(en.x, en.y + 0.4, en.z, rx.colorHex, 2.4, 0.28);
              spawnPixelParticles(en.x, en.y + 0.9, en.z, vfxAtlas.iceShard, 8, 4.6, 0.72, 3.8, 7.5);
              damageEnemy3D(en, rxBonusDmg, rx.color, sourceFollowerId, { isCrit: true });
            } else if (rx.kind === 'wildfire_burst') {
              const rad = rx.aoeRadius ?? 5.2;
              en.burnTimer = Math.max(en.burnTimer ?? 0, rx.burnSec ?? 3.6);
              spawnShockwaveTorus3D(en.x, en.y + 0.14, en.z, rx.colorHex, rad, 0.42);
              spawnGroundDecalWave(en.x, en.y, en.z, vfxAtlas.fireBlastDecal, rad, 0.45);
              spawnPixelParticles(en.x, en.y + 0.8, en.z, vfxAtlas.emberPuff, 10, 4.8, 0.78, 4.2, 6.2);
              for (const ofoe of sim.enemies) {
                if (isCombatTargetableEnemy3D(ofoe) && Math.hypot(ofoe.x - en.x, ofoe.z - en.z) <= rad) {
                  ofoe.burnTimer = Math.max(ofoe.burnTimer ?? 0, 2.8);
                  damageEnemy3D(ofoe, rxBonusDmg, rx.color, sourceFollowerId);
                }
              }
            }
          } finally {
            inElementalReactionPass = false;
          }
        }
      }

      if (en.hp <= 0) {
        sim.kills += 1;
        addBondEnergy(sim, en.isBoss ? 24 : en.isAlpha ? 18 : en.quality === 'epic' ? 10 : 3.5);
        // Alpha Hunter Build Pact: defeating any wild Alpha drops bonus XP/coins + massive Bond surge!
        if (en.isAlpha && sim.activePacts?.has('alpha_hunter')) {
          addBondEnergy(sim, 35);
          for (let li = 0; li < 4; li++) {
            const ang = (li * Math.PI) / 2;
            spawnLoot3D(en.x + Math.cos(ang) * 1.1, en.z + Math.sin(ang) * 1.1, 'xp', 18);
            spawnLoot3D(en.x - Math.cos(ang) * 0.9, en.z - Math.sin(ang) * 0.9, 'coin', 14);
          }
        }
        // Terastal Combat Proc: Tera Prism Shatter (refracts crystal damage onto nearby enemies & shreds shields!)
        if (
          !inElementalReactionPass &&
          srcFollower &&
          (srcActiveAwake?.kind === 'terastal' || (sim.teraBurstTimer ?? 0) > 0)
        ) {
          const liveSyn = getLiveSynergy(sim);
          if (Math.random() < liveSyn.teraShatterChance) {
            const shatterRadius = sim.activePacts?.has('tera_prism_chain') ? 7.8 : 6.0;
            const shatterTargets = sim.enemies
              .filter((o) => o.id !== en.id && isCombatTargetableEnemy3D(o) && Math.hypot(o.x - en.x, o.z - en.z) <= shatterRadius)
              .slice(0, liveSyn.teraShatterTargets);
            if (shatterTargets.length > 0) {
              const shatterHex = srcActiveAwake?.auraHex ?? 0x66d9e8;
              const shatterColor = srcActiveAwake?.auraColor ?? '#66d9e8';
              const ovMult = 1 + (srcFollower.awakeningOverclockLv ?? 0) * 0.25;
              const procMult = metaBonusesRef.current.awakeningProcDmgMult ?? 1;
              const shatterDmg = Math.max(10, Math.round(amount * 0.52 * ovMult * procMult));
              spawnShockwaveTorus3D(en.x, en.y + 0.16, en.z, shatterHex, shatterRadius * 0.72, 0.34);
              spawnPixelParticles(en.x, en.y + 0.9, en.z, vfxAtlas.iceShard, 6, 4.8, 0.7, 3.6, 6.2);
              addBondEnergy(sim, sim.activePacts?.has('tera_prism_chain') ? 11 : 6);
              inElementalReactionPass = true;
              try {
                for (const st of shatterTargets) {
                  if ((st.shieldHp ?? 0) > 0) st.shieldHp = Math.max(0, st.shieldHp! - 2);
                  damageEnemy3D(st, shatterDmg, shatterColor, srcFollower.id);
                }
              } finally {
                inElementalReactionPass = false;
              }
            }
          }
        }
        if (sim.focusedEnemyId === en.id) {
          sim.focusedEnemyId = null;
        }
        comboRef.current.count += 1;
        comboRef.current.timer = 4.2;
        if (srcFollower) srcFollower.kills += 1;
        if (en.isTrainer) sim.trainersDefeated += 1;
        if (en.isStreetDuel) {
          sim.coins += 95;
          sim.xp += 20;
          sound.play('levelup');
          showBanner(`🏆 街头切磋获胜！赢得 ${en.trainerName ?? '对手'} 的赞赏与 +95 金币对战奖金！`, 3400);
        }

        const qMeta = MONSTER_QUALITY_META[en.quality];
        const mealCoinMult = sim.mealBuff ? TRAVEL_MEAL_BUFFS[sim.mealBuff.id as TravelMealBuffId]?.coinMult ?? 1.0 : 1.0;
        const lootMult = qMeta.lootMult * (en.isShiny ? 2.2 : 1.0) * mealCoinMult;
        const isEliteOrEpic = en.quality === 'elite' || en.quality === 'epic';
        const isSpecialTarget = en.isBoss || en.isShiny || isEliteOrEpic;
        const ko = resolveKoChoreography3D({
          koCtx: { ...koCtx, isCrit: Boolean(koCtx?.isCrit) || color === '#ffe066' },
          targetElement: SPECIES_CATALOG[en.species]?.element,
          isBoss: en.isBoss,
          isShiny: en.isShiny,
          isEliteOrEpic,
          isOverkill: amount >= en.maxHp * 0.72,
        });

        // Brief arcade slow-mo hitstop + camera punch on Boss / Elite / Shiny / Crit finishers (throttled so crowds never stutter!)
        if (ko.hitstopSec > 0 && (sim.hitstopCooldown ?? 0) <= 0) {
          sim.hitstopTimer = Math.max(sim.hitstopTimer ?? 0, ko.hitstopSec);
          sim.hitstopCooldown = en.isBoss ? 0.25 : 0.42;
        }
        if (en.isBoss && prefsRef.current.screenShake) {
          shakeRef.current = Math.max(shakeRef.current, 0.55);
          triggerFovPunch(-3.4);
        } else if ((en.isShiny || isEliteOrEpic) && prefsRef.current.screenShake) {
          shakeRef.current = Math.max(shakeRef.current, 0.24);
          triggerFovPunch(-1.8);
        }

        const koScale = en.isBoss ? 1.55 : Math.max(0.95, Math.min(1.65, en.worldScale * 0.48));
        const burstFrames = ko.useSlashBurst ? vfxAtlas.slashSpark : vfxAtlas.explosionBurst;
        const primaryParticleTex = vfxAtlas[ko.primaryParticle];
        const secondaryParticleTex = vfxAtlas[ko.secondaryParticle];
        const decalTex = vfxAtlas[ko.decalKey];

        // 1. Layered Elemental KO Impact Burst + Ground Decal + Dynamic Flash/Light
        spawnSpriteBurst(
          en.x,
          en.y + en.worldScale * 0.52,
          en.z,
          burstFrames,
          en.isBoss ? 4.4 : Math.max(2.0, en.worldScale * 0.92),
          0.34,
          0.55,
        );
        spawnGroundDecalWave(en.x, en.y, en.z, decalTex, 2.5 * koScale, 0.44);
        spawnGlowFlash(en.x, en.y, en.z, ko.primaryHex, 2.4 * koScale, 0.36);
        // 3D Pixel Point-Cloud Shatter Burst on KO (richer on Boss/Alpha/Shiny/Epic, crisp splash on regular wilds!)
        if (pixelSplatVfx) {
          const enSpriteUrl = SPECIES_CATALOG[en.species]?.stageSprites?.[en.stage]?.static;
          if (isSpecialTarget || en.isAlpha) {
            pixelSplatVfx.spawnKoShatter(en.x, en.y, en.z, enSpriteUrl, ko.primaryHex, koScale);
          } else {
            pixelSplatVfx.spawnImpactSplat(en.x, en.y, en.z, ko.primaryHex, 28);
          }
        }
        if (isSpecialTarget || sim.vfxs.length < 130) {
          spawnVfxLight3D(en.x, en.y + 0.6, en.z, ko.primaryHex, isSpecialTarget ? 3.2 : 1.9, 13 * koScale, 0.34);
        }

        // 2. Signature Elemental 3D Geometry (Shockwave / Vortex / Electric Mini-Arcs / Shattering Ice / Ascending Aura Column!)
        if (ko.useShockwave) {
          spawnShockwaveTorus3D(en.x, en.y + 0.12, en.z, ko.primaryHex, 2.8 * koScale, 0.38);
        }
        if (ko.useVortex) {
          spawnVortex3D(en.x, en.y, en.z, ko.primaryHex, 1.85 * koScale, 2.4 * koScale, 0.44, Math.random() < 0.5 ? 1 : -1);
        }
        if (ko.useMiniArcs && sim.vfxs.length < 165) {
          for (let ai = 0; ai < (isSpecialTarget ? 4 : 2); ai++) {
            const ang = (ai / (isSpecialTarget ? 4 : 2)) * Math.PI * 2 + Math.random() * 0.9;
            const dist = (1.8 + Math.random() * 1.4) * koScale;
            const tx = en.x + Math.cos(ang) * dist;
            const tz = en.z + Math.sin(ang) * dist;
            spawnChainArc3D(en.x, en.y + en.worldScale * 0.45, en.z, tx, getTerrainHeight3D(tx, tz) + 0.35, tz, ko.accentHex, 0.28);
          }
        }
        if (ko.useIceShards && sim.vfxs.length < 165) {
          for (let ii = 0; ii < (isSpecialTarget ? 3 : 2); ii++) {
            const ang = ii * 2.2 + Math.random() * 0.8;
            const dist = 0.75 * koScale;
            const sx = en.x + Math.cos(ang) * dist;
            const sz = en.z + Math.sin(ang) * dist;
            spawnGroundPillar3D(sx, getTerrainHeight3D(sx, sz), sz, ko.primaryHex, 0.34 * koScale, 1.75 * koScale, 0.36);
          }
        }
        if (ko.useAuraColumn) {
          spawnAuraColumn3D(en.x, en.y, en.z, ko.primaryHex, (en.isBoss ? 1.55 : 0.92) * koScale, (en.isBoss ? 5.6 : 3.6) * koScale, isSpecialTarget ? 0.56 : 0.42);
        }
        if (isSpecialTarget) {
          spawnCritStar3D(en.x, en.y + en.worldScale * 0.4, en.z, 0xffe066, en.isBoss ? 3.2 : 2.3, 0.36);
          spawnShockwaveTorus3D(en.x, en.y + 0.28, en.z, 0xffe066, 3.6 * koScale, 0.46);
        }

        // 3. Layered Elemental Pixel Particles (primary elemental motes + secondary glints!)
        spawnPixelParticles(
          en.x,
          en.y + en.worldScale * 0.28,
          en.z,
          primaryParticleTex,
          ko.particleCount,
          (en.isBoss ? 6.4 : 4.6) * Math.min(1.35, koScale),
          en.isBoss ? 1.05 : 0.84,
          4.2,
          9.2,
        );
        spawnPixelParticles(
          en.x,
          en.y + en.worldScale * 0.35,
          en.z,
          secondaryParticleTex,
          Math.max(3, Math.round(ko.particleCount * 0.5)),
          (en.isBoss ? 5.4 : 3.6) * Math.min(1.25, koScale),
          en.isBoss ? 0.92 : 0.68,
          5.2,
          6.8,
        );
        spawnLoot3D(
          en.x,
          en.z,
          'xp',
          Math.round((en.isBoss ? 55 : en.isTrainer ? 18 : 3 + Math.floor(sim.elapsed / 75)) * lootMult),
        );
        if (en.isBoss || en.isTrainer || en.quality !== 'normal' || en.isShiny || Math.random() < 0.36) {
          spawnLoot3D(
            en.x + 0.6,
            en.z + 0.4,
            'coin',
            Math.round(
              (en.isBoss
                ? 36 * diffMeta.rewardMult
                : en.isTrainer
                  ? 15 * sim.greedMult
                  : Math.max(2, 3 * sim.greedMult)) * lootMult,
            ),
          );
        }
        if (en.isTrainer) {
          sound.play('ko');
          spawnLoot3D(en.x - 0.6, en.z, 'berry', 20);
          // Award corresponding Kanto Gym Badge or League Champion Badge when defeating a Gym Leader / Champion!
          const leaderToBadge: Record<string, GymBadgeId> = {
            '馆主 小刚': 'boulder_badge',
            '馆主 小霞': 'cascade_badge',
            '馆主 马志士': 'thunder_badge',
            '馆主 莉佳': 'rainbow_badge',
            '馆主 阿桔': 'soul_badge',
            '馆主 娜姿': 'marsh_badge',
            '馆主 夏伯': 'volcano_badge',
            '劲敌 小茂': 'earth_badge',
            '关都冠军 渡': 'league_champion_badge',
            '丰缘冠军 大吾': 'league_champion_badge',
            '神奥冠军 竹兰': 'league_champion_badge',
          };
          const wonBadgeId = en.trainerName ? leaderToBadge[en.trainerName] : undefined;
          const alreadyOwned = wonBadgeId ? (metaRef.current.unlockedBadges ?? []).includes(wonBadgeId) : true;
          if (wonBadgeId && !alreadyOwned) {
            const bDef = GYM_BADGE_CATALOG.find((b) => b.id === wonBadgeId);
            onUpdateMeta?.((prev) => ({
              ...prev,
              unlockedBadges: Array.from(new Set([...(prev.unlockedBadges ?? []), wonBadgeId])),
            }));
            sound.play('levelup');
            showBanner(`🏅 击败「${en.trainerName}」全队获得【${bDef?.name}】！${bDef?.perkText}！`, 4400);
          } else {
            const quoteTail = en.trainerDefeatQuote ? `「${en.trainerDefeatQuote}」` : '爆出丰厚金币与树果！';
            if (en.trainerFaction === 'rocket') {
              showBanner(`🏳️ 击败「${en.trainerName}」全队！${quoteTail}（靠近按 [E] 可审问或劝退交互）`, 4200);
            } else {
              showBanner(`🏆 战胜训练师「${en.trainerName}」全队！${quoteTail}`, 3600);
            }
          }
        } else if (en.quality === 'epic' || Math.random() < 0.022) {
          spawnLoot3D(en.x - 0.5, en.z, 'berry', 18);
        } else if (Math.random() < 0.02) {
          spawnLoot3D(en.x - 0.5, en.z, 'magnet', 1);
        }

        // Defeated Boss / Shiny / Regional-Skin / Elite / Epic WILD Pokémon fall knocked-out on the grass (trainer-owned & street-duel Pokémon are NEVER wild-catchable!)
        const activeKoNonBoss = sim.enemies.filter((e) => e.knockedOut && !e.isBoss).length;
        const isCatchableKo =
          !en.isTrainer &&
          !en.isTrainerPet &&
          !en.isStreetDuel &&
          (en.isBoss ||
            en.isAlpha ||
            (activeKoNonBoss < 2 &&
              (en.isShiny || Boolean(en.regionalSkin) || Boolean(en.isSanctuaryFriendly) || en.quality === 'elite' || en.quality === 'epic')));
        if (isCatchableKo) {
          en.knockedOut = true;
          const koMult = metaBonusesRef.current.koDurationMult;
          en.koTimer = en.isBoss
            ? 999999
            : Math.round(
                (en.isShiny ? 45 : en.isAlpha ? 42 : en.regionalSkin ? 38 : en.quality === 'epic' ? 32 : 18) * koMult,
              );
          en.hp = 0;
          if (en.sprite) {
            en.sprite.rotation.z = Math.PI * 0.45; // lying knocked-out on its side on the grass!
            (en.sprite.material as THREE.MeshBasicMaterial).color.setHex(0xd0d6e6);
          }
          if (!en.auraRing) {
            const ring = new THREE.Mesh(
              pxGeos.unitDiscGeo,
              new THREE.MeshBasicMaterial({
                map: pickVfxVar(vfxAtlas.pixelRuneRings),
                color: 0xffe066,
                transparent: true,
                opacity: 0.88,
                blending: THREE.AdditiveBlending,
                side: THREE.DoubleSide,
                depthWrite: false,
              }),
            );
            ring.rotation.x = -Math.PI / 2;
            ring.scale.setScalar(en.worldScale * 0.52);
            ring.position.set(en.x, en.y + 0.1, en.z);
            scene.add(ring);
            en.auraRing = ring;
          } else {
            (en.auraRing.material as THREE.MeshBasicMaterial).color.setHex(0xffe066);
          }
          sound.play(en.isBoss ? 'levelup' : 'ko');
          const spTitle = SPECIES_CATALOG[en.species].stageNames[en.stage] ?? SPECIES_CATALOG[en.species].defaultName;
          const rSkinTag = en.regionalSkin ? `🏮[${getSkinDef(en.regionalSkin).name}] ` : '';
          const alphaTag = en.isAlpha ? '[头目] ' : '';
          const tagPrefix = `${en.isShiny ? '★异色 ' : ''}${alphaTag}${!en.isShiny && !en.isAlpha ? (rSkinTag || (qMeta.label ? `[${qMeta.label}] ` : '')) : ''}`;
          showBanner(`✨ ${tagPrefix}${spTitle} 倒地昏迷！走近它即可投掷精灵球收服！`, 3600);
        } else if (en.isTrainer && en.trainerFaction === 'rocket') {
          // Defeated Villain stays on-field temporarily so the player can interrogate, comfort, or dismiss them via Tab+E!
          en.trainerDefeatedStay = true;
          en.trainerBattleActive = false;
          en.aggroed = false;
          en.hp = 1;
          en.trainerDefeatedTimer = 48;
          en.trainerDefeatedInteracted = false;
          removeEnemyClearZoneRing3D(scene, en);
          if (en.auraRing) {
            (en.auraRing.material as THREE.MeshBasicMaterial).color.setHex(0xffd43b);
          }
          if (en.sprite) {
            (en.sprite.material as THREE.MeshBasicMaterial).color.setHex(0xd8dce8);
          }
          sim.dmgPops.push({
            id: sim.nextId++,
            wx: en.x,
            wy: en.y + 2.55,
            wz: en.z,
            text: '🏳️ 战败求饶 [E]',
            color: '#ffd43b',
            life: 1.4,
          });
        } else {
          // Expressive 5-style anime/GBA defeat exit choreography (launch tumble / Team-Rocket sky star / electric-ice jolt shatter / elemental dissolve / dizzy bounce!)
          if (en.sprite) {
            const srcMap = (en.sprite.material as THREE.MeshBasicMaterial)?.map;
            if (srcMap && sim.vfxs.length <= 185) {
              const koGhost = new THREE.Sprite(
                new THREE.SpriteMaterial({
                  map: srcMap,
                  color: 0xffffff,
                  transparent: true,
                  opacity: 0.98,
                  depthWrite: false,
                }),
              );
              const startY = en.y + en.worldScale * 0.48;
              koGhost.position.set(en.x, startY, en.z);
              koGhost.scale.set(en.worldScale, en.worldScale, 1);
              scene.add(koGhost);

              // Compute outward knockback direction from hit context -> follower -> trainer
              const rawKbX =
                koCtx?.kbDirX !== undefined
                  ? koCtx.kbDirX
                  : srcFollower
                    ? en.x - srcFollower.x
                    : en.x - sim.px;
              const rawKbZ =
                koCtx?.kbDirZ !== undefined
                  ? koCtx.kbDirZ
                  : srcFollower
                    ? en.z - srcFollower.z
                    : en.z - sim.pz;
              const kbLen = Math.hypot(rawKbX, rawKbZ);
              const randAng = Math.random() * Math.PI * 2;
              const dirX = kbLen > 0.05 ? rawKbX / kbLen : Math.cos(randAng);
              const dirZ = kbLen > 0.05 ? rawKbZ / kbLen : Math.sin(randAng);

              let kvx = 0;
              let kvy = 0;
              let kvz = 0;
              let kGrav = 0;
              if (ko.exitStyle === 'launch_tumble') {
                const hSpd = 8.6 + Math.random() * 3.8;
                kvx = dirX * hSpd;
                kvz = dirZ * hSpd;
                kvy = 6.8 + Math.random() * 2.2;
                kGrav = 22.5;
              } else if (ko.exitStyle === 'team_rocket_blast') {
                const hSpd = 7.4 + Math.random() * 4.0;
                kvx = dirX * hSpd;
                kvz = dirZ * hSpd;
                kvy = 14.5 + Math.random() * 3.5;
                kGrav = 4.2;
              } else if (ko.exitStyle === 'elemental_dissolve') {
                kvx = dirX * 1.4;
                kvz = dirZ * 1.4;
                kvy = 3.2;
              } else if (ko.exitStyle === 'dizzy_bounce') {
                kvx = dirX * 2.8;
                kvz = dirZ * 2.8;
              }

              sim.vfxs.push({
                kind: 'ko_pop_3d',
                life: ko.exitDuration,
                maxLife: ko.exitDuration,
                baseScale: en.worldScale,
                startX: en.x,
                startY,
                startZ: en.z,
                vx: kvx,
                vy: kvy,
                vz: kvz,
                gravity: kGrav,
                spinSign: Math.random() < 0.5 ? 1 : -1,
                colorHex: ko.primaryHex,
                koAccentHex: ko.accentHex,
                koStyle: ko.exitStyle,
                koFloorY: en.y + en.worldScale * 0.36,
                particleTex: primaryParticleTex,
                tickAccum: 0.05,
                mesh: koGhost,
              });
            }
            scene.remove(en.sprite);
          }
          if (en.shadow) { scene.remove(en.shadow); disposeDynamicSpriteShadowMesh(en.shadow); }
          if (en.auraRing) scene.remove(en.auraRing);
          if (en.alphaCrown) { disposeAwakeningCrown3D(en.alphaCrown, scene); en.alphaCrown = undefined; }
          removeEnemyClearZoneRing3D(scene, en);
        }
      }
    };

    const damageFollower3D = (f: ActiveFollower, rawDmg: number, isProjectile = false, attacker?: Enemy3D) => {
      const sim = simRef.current;
      if (!sim || f.fainted || f.invuln > 0) return;
      const roleMeta = POKEMON_COMBAT_ROLES[f.role];
      const shieldBonus = (f.shieldTimer ?? 0) > 0 ? 0.28 : 0;
      const screenBonus = (sim.screenTimer ?? 0) > 0 ? 0.35 : 0;
      const calmBonus = (sim.calmMindTimer ?? 0) > 0 ? 0.18 : 0;
      const teraBurstBonus = (sim.teraBurstTimer ?? 0) > 0 ? 0.25 : 0;
      const snowWeatherBonus =
        sim.battleWeatherOverride?.id === 'snowscape' && (sim.battleWeatherOverride.timer ?? 0) > 0 ? 0.18 : 0;
      const defStageBonus = Math.max(0, (sim.defStage ?? 0) * 0.06);
      const mealDefBonus = sim.mealBuff ? TRAVEL_MEAL_BUFFS[sim.mealBuff.id as TravelMealBuffId]?.dmgReduction ?? 0 : 0;
      const followerAbility = resolvePokemonAbility3D(f.species);
      const thickFatBonus = followerAbility.id === 'thick_fat' ? 0.22 : 0;
      const srcPet = f.sourcePetId ? save.pets.find((p: any) => p.id === f.sourcePetId) : undefined;
      const itemArmorBonus =
        srcPet?.accessory === 'assault_vest' || srcPet?.accessory === 'eviolite'
          ? 0.12
          : srcPet?.accessory === 'metal_coat' || srcPet?.accessory === 'rocky_helmet'
            ? 0.08
            : 0;
      const totalMitigation = Math.min(
        0.84,
        roleMeta.armorReduction +
          shieldBonus +
          screenBonus +
          calmBonus +
          teraBurstBonus +
          snowWeatherBonus +
          defStageBonus +
          mealDefBonus +
          thickFatBonus +
          itemArmorBonus +
          metaBonusesRef.current.dmgReduction * 0.5,
      );
      const burnAttackerMult = attacker && (attacker.burnTimer ?? 0) > 0 ? 0.6 : 1.0;
      const enemyAtkStageMult = attacker ? getStatStageMultiplier3D(attacker.atkStage ?? 0) : 1.0;
      const takenDmg = Math.max(1, Math.round(rawDmg * burnAttackerMult * enemyAtkStageMult * (1 - totalMitigation)));
      // Static Ability: 35% chance to paralyze melee attackers!
      if (!isProjectile && attacker && attacker.hp > 0 && followerAbility.id === 'static' && Math.random() < 0.35) {
        attacker.paralyzeTimer = Math.max(attacker.paralyzeTimer ?? 0, 2.8);
        spawnStatusRing3D?.(attacker, 0xffd43b, 0.72);
        sim.dmgPops.push({
          id: sim.nextId++,
          wx: attacker.x,
          wy: attacker.y + 2.1,
          wz: attacker.z,
          text: '⚡ 静电反麻!',
          color: '#ffe066',
          life: 0.85,
        });
      }
      // Enemy elemental attacks can inflict status ailments on followers (resisted by Magic Guard / Thick Fat / Herb Tea)!
      if (attacker && attacker.hp > 0 && !f.fainted) {
        const atkEl = SPECIES_CATALOG[attacker.species]?.element ?? 'normal';
        const resistAilment = sim.mealBuff?.id === 'herb_tea' && Math.random() < 0.55;
        const inflicted = resistAilment ? null : rollEnemyInflictedAilment3D(atkEl);
        if (inflicted) {
          const immuneBurn = inflicted === 'burn' && (followerAbility.id === 'thick_fat' || followerAbility.id === 'magic_guard');
          const immunePoison = inflicted === 'poison' && followerAbility.id === 'magic_guard';
          if (!immuneBurn && !immunePoison) {
            const aMeta = FOLLOWER_AILMENT_META[inflicted];
            if (inflicted === 'burn') {
              f.burnTimer = Math.max(f.burnTimer ?? 0, aMeta.defaultDurationSec);
              f.burnTick = f.burnTick ?? 1.1;
            } else if (inflicted === 'poison') {
              f.poisonTimer = Math.max(f.poisonTimer ?? 0, aMeta.defaultDurationSec);
              f.poisonTick = f.poisonTick ?? 1.1;
            } else if (inflicted === 'paralyze') {
              f.paralyzeTimer = Math.max(f.paralyzeTimer ?? 0, aMeta.defaultDurationSec);
            } else if (inflicted === 'sleep') {
              f.sleepTimer = Math.max(f.sleepTimer ?? 0, aMeta.defaultDurationSec);
            }
            sim.dmgPops.push({
              id: sim.nextId++,
              wx: f.x,
              wy: f.y + 2.1,
              wz: f.z,
              text: `${aMeta.shortIcon} ${aMeta.label}!`,
              color: aMeta.color,
              life: 0.9,
            });
          }
        }
      }
      // Rocky Helmet melee thorns reflect!
      if (!isProjectile && attacker && attacker.hp > 0 && srcPet?.accessory === 'rocky_helmet') {
        const reflectDmg = Math.max(4, Math.round(rawDmg * 0.45));
        damageEnemy3D(attacker, reflectDmg, '#adb5bd', f.id);
      }
      if (isDevCheatActive('petInvincible')) {
        f.hp = f.maxHp;
        f.invuln = 0.45;
        if (prefsRef.current.showDamageNumbers) {
          sim.dmgPops.push({ id: sim.nextId++, wx: f.x, wy: f.y + 1.85, wz: f.z, text: '🛡️锁血', color: '#63e6be', life: 0.45 });
        }
        return;
      }
      f.hp = Math.max(0, f.hp - takenDmg);
      f.invuln = f.role === 'tank' ? 0.56 : 0.44;
      f.hitFlash = 0.18;
      if (f.sprite) {
        (f.sprite.material as THREE.MeshBasicMaterial).color.setHex(f.role === 'tank' ? 0x74c0fc : 0xff9999);
      }
      if (f.role === 'tank') {
        if (isProjectile) {
          spawnGlowFlash(f.x, f.y, f.z, 0x339af0, 1.9, 0.22);
        }
        spawnPixelParticles(f.x, f.y + 0.85, f.z, vfxAtlas.electricSpark, 3, 2.8, 0.54, 2.0, 8.0);
      }
      sound.play('impact');
      if (prefsRef.current.showDamageNumbers) {
        sim.dmgPops.push({
          id: sim.nextId++,
          wx: f.x + (Math.random() - 0.5) * 0.45,
          wy: f.y + 1.85,
          wz: f.z,
          text: f.role === 'tank' ? `🛡️-${takenDmg}` : `-${takenDmg}`,
          color: f.role === 'tank' ? '#74c0fc' : '#ffa94d',
          life: 0.52,
        });
      }
      if (f.hp <= 0) {
        f.fainted = true;
        f.reviveTimer = 16.0;
        f.vx = 0;
        f.vz = 0;
        f.dashTimer = 0;
        if (f.sprite) f.sprite.visible = false;
        if (f.shadow) f.shadow.visible = false;
        if (f.tauntRing) f.tauntRing.visible = false;
        if (f.leafMeshes) {
          for (const bm of f.leafMeshes) bm.visible = false;
        }
        spawnSpriteBurst(f.x, f.y + 1.0, f.z, vfxAtlas.explosionBurst, 2.2, 0.3, 0.4);
        spawnPixelParticles(f.x, f.y + 0.4, f.z, vfxAtlas.koPuff, 8, 4.2, 0.8, 3.0, 7.5);
        sound.play('ko');

        // ==================== POKÉMON DEATHRATTLE / 亡语 TRIGGER ====================
        const dr = resolvePokemonDeathrattle3D(f.species, f.role, f.skills);
        const drPower = Math.max(36, Math.round(sim.baseAtk * sim.atkMult * 2.55));
        spawnShockwaveTorus3D(f.x, f.y + 0.16, f.z, dr.hex, 7.6, 0.56);
        spawnAuraColumn3D(f.x, f.y, f.z, dr.hex, 1.8, 5.6, 0.65);
        spawnVfxLight3D(f.x, f.y, f.z, dr.hex, 3.8, 18, 0.5);
        sim.dmgPops.push({
          id: sim.nextId++,
          wx: f.x,
          wy: f.y + 2.4,
          wz: f.z,
          text: `${dr.icon} 亡语·${dr.name}!`,
          color: dr.color,
          life: 1.25,
        });

        let drNote = '';
        if (dr.id === 'destiny_bond') {
          const nearestThreat = sim.enemies
            .filter((e) => isCombatTargetableEnemy3D(e) && Math.hypot(e.x - f.x, e.z - f.z) <= 16.5)
            .sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z))[0];
          if (nearestThreat) {
            const curseDmg = Math.max(
              drPower,
              Math.round(nearestThreat.maxHp * (nearestThreat.isBoss ? 0.15 : 0.42)),
            );
            spawnLightningBolt3D(nearestThreat.x, nearestThreat.y, nearestThreat.z, dr.hex);
            damageEnemy3D(nearestThreat, curseDmg, dr.color, f.id);
            drNote = `触发亡语【${dr.icon}${dr.name}】反噬强敌 -${curseDmg}！`;
          }
        } else if (dr.id === 'aftermath') {
          spawnSpriteBurst(f.x, f.y + 1.2, f.z, vfxAtlas.explosionBurst, 4.2, 0.44, 0.52);
          spawnPixelParticles(f.x, f.y + 0.8, f.z, vfxAtlas.emberPuff, 16, 6.2, 0.9, 5.2, 5.4);
          let hitCnt = 0;
          for (const e of sim.enemies) {
            if (!isCombatTargetableEnemy3D(e)) continue;
            const d = Math.hypot(e.x - f.x, e.z - f.z);
            if (d <= 8.5) {
              damageEnemy3D(e, Math.round(drPower * 1.15), dr.color, f.id);
              const nx = (e.x - f.x) / Math.max(0.2, d);
              const nz = (e.z - f.z) / Math.max(0.2, d);
              e.x += nx * 2.2;
              e.z += nz * 2.2;
              hitCnt++;
            }
          }
          drNote = `触发亡语【${dr.icon}${dr.name}】爆破 ${hitCnt} 个敌人！`;
        } else if (dr.id === 'healing_wish') {
          sim.hp = Math.min(sim.maxHp, sim.hp + Math.round(sim.maxHp * 0.35));
          for (const ally of sim.followers) {
            if (ally.fainted) continue;
            ally.hp = Math.min(ally.maxHp, ally.hp + Math.round(ally.maxHp * 0.35));
            ally.burnTimer = 0;
            ally.poisonTimer = 0;
            ally.paralyzeTimer = 0;
            ally.sleepTimer = 0;
            spawnSupportLink3D(f.x, f.y, f.z, ally.x, ally.y, ally.z, dr.hex, 0.55);
          }
          drNote = `触发亡语【${dr.icon}${dr.name}】全队回复 35% 生命并净化异常！`;
        } else if (dr.id === 'memento') {
          sim.screenTimer = Math.max(sim.screenTimer ?? 0, 10.0);
          sim.atkStage = clampStatStage3D((sim.atkStage ?? 0) + 2);
          sim.stageDecayTimer = 20.0;
          spawnShieldDome3D(sim.px, sim.py, sim.pz, dr.hex, 3.2, 0.85);
          drNote = `触发亡语【${dr.icon}${dr.name}】留下 10 秒反射壁与攻击 +2 阶！`;
        } else if (dr.id === 'frost_shatter') {
          spawnPixelParticles(f.x, f.y + 0.9, f.z, vfxAtlas.iceShard, 14, 5.6, 0.9, 4.8, 5.2);
          let hitCnt = 0;
          for (const e of sim.enemies) {
            if (!isCombatTargetableEnemy3D(e)) continue;
            if (Math.hypot(e.x - f.x, e.z - f.z) <= 9.0) {
              damageEnemy3D(e, Math.round(drPower * 0.9), dr.color, f.id);
              e.slowTimer = Math.max(e.slowTimer ?? 0, 3.5);
              spawnIceCage3D(e, 1.5);
              hitCnt++;
            }
          }
          drNote = `触发亡语【${dr.icon}${dr.name}】冻结 ${hitCnt} 个周围敌人！`;
        } else {
          sim.tailwindTimer = Math.max(sim.tailwindTimer ?? 0, 10.0);
          sim.spdStage = clampStatStage3D((sim.spdStage ?? 0) + 2);
          sim.stageDecayTimer = 20.0;
          for (const ally of sim.followers) {
            if (ally.fainted) continue;
            ally.cds = ally.cds.map(() => 0);
          }
          drNote = `触发亡语【${dr.icon}${dr.name}】10 秒顺风并刷新存活队友冷却！`;
        }
        showBanner(`💫 ${f.name} 倒下休整（16s）！${drNote}`, 3200);
      }
    };

    const detonateTacticalHazard3D = (hazardId: number, sourceFollowerId?: string) => {
      const sim = simRef.current;
      if (!sim || !sim.tacticalHazards) return;
      const hazards = sim.tacticalHazards as TacticalHazardNode3D[];
      const idx = hazards.findIndex((h: TacticalHazardNode3D) => h.id === hazardId);
      if (idx === -1) return;
      const hz = hazards[idx];
      hazards.splice(idx, 1);
      scene.remove(hz.mesh, hz.ring);
      hz.mesh.traverse((child: any) => {
        child.geometry?.dispose?.();
        if (Array.isArray(child.material)) child.material.forEach((m: any) => m?.dispose?.());
        else child.material?.dispose?.();
      });
      disposeOrganicAreaField3D(hz.ring);

      const hMeta = TACTICAL_HAZARD_META[hz.kind];
      const baseDmg = Math.max(26, Math.round(sim.baseAtk * sim.atkMult * 1.9));
      sound.play('crit');
      addBondEnergy(sim, 10);
      spawnShockwaveTorus3D(hz.x, hz.y + 0.16, hz.z, hMeta.colorHex, hz.radius, 0.48);
      spawnVfxLight3D(hz.x, hz.y, hz.z, hMeta.colorHex, 3.6, 18, 0.45);
      sim.dmgPops.push({
        id: sim.nextId++,
        wx: hz.x,
        wy: hz.y + 2.2,
        wz: hz.z,
        text: `${hMeta.label} 引爆!`,
        color: hMeta.color,
        life: 1.05,
      });

      const affected = sim.enemies.filter(
        (e) => isCombatTargetableEnemy3D(e) && Math.hypot(e.x - hz.x, e.z - hz.z) <= hz.radius,
      );
      if (hz.kind === 'thunder_crystal') {
        spawnPixelParticles(hz.x, hz.y + 0.9, hz.z, vfxAtlas.electricSpark, 14, 5.4, 0.85, 4.6, 5.8);
        for (const e of affected) {
          spawnLightningBolt3D(e.x, e.y, e.z, 0xffe066);
          e.paralyzeTimer = Math.max(e.paralyzeTimer ?? 0, 3.0);
          damageEnemy3D(e, baseDmg, '#ffe066', sourceFollowerId);
        }
      } else if (hz.kind === 'blazing_resin') {
        spawnGroundDecalWave(hz.x, hz.y, hz.z, vfxAtlas.fireBlastDecal, hz.radius, 0.52);
        spawnPixelParticles(hz.x, hz.y + 0.9, hz.z, vfxAtlas.emberPuff, 14, 5.6, 0.88, 4.8, 6.2);
        for (const e of affected) {
          e.burnTimer = Math.max(e.burnTimer ?? 0, 4.2);
          damageEnemy3D(e, Math.round(baseDmg * 1.18), '#ff6b35', sourceFollowerId);
        }
      } else {
        spawnGroundDecalWave(hz.x, hz.y, hz.z, vfxAtlas.arcaneRingDecal, hz.radius, 0.56);
        spawnPixelParticles(hz.x, hz.y + 0.9, hz.z, vfxAtlas.starGlint, 14, 4.2, 0.78, 3.8, 3.8);
        for (const e of affected) {
          e.sleepTimer = Math.max(e.sleepTimer ?? 0, 4.0);
          e.vulnerableTimer = Math.max(e.vulnerableTimer ?? 0, 4.5);
          damageEnemy3D(e, Math.round(baseDmg * 0.55), '#cc5de8', sourceFollowerId);
        }
      }
      showBanner(`${hMeta.label} 被引爆！波及 ${affected.length} 只野生敌群！`, 2200);
    };

    const pickTargetForFollower = (f: ActiveFollower, enemies: Enemy3D[], priority: TargetPriority): Enemy3D[] => {
      const sim = simRef.current;
      const alive = enemies.filter((e) => isCombatTargetableEnemy3D(e) && Math.hypot(e.x - f.x, e.z - f.z) < 23);
      if (alive.length === 0) return [];
      const sorted =
        priority === 'highest_hp'
          ? [...alive].sort((a, b) => (b.isBoss ? 99999 : b.hp) - (a.isBoss ? 99999 : a.hp))
          : priority === 'lowest_hp'
            ? [...alive].sort((a, b) => a.hp - b.hp)
            : priority === 'random'
              ? [...alive].sort(() => Math.random() - 0.5)
              : [...alive].sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z));
      if (sim?.focusedEnemyId) {
        const focusIdx = sorted.findIndex((e) => e.id === sim.focusedEnemyId);
        if (focusIdx > 0) {
          const [locked] = sorted.splice(focusIdx, 1);
          sorted.unshift(locked);
        } else if (focusIdx === -1) {
          const farLocked = enemies.find(
            (e) => e.id === sim.focusedEnemyId && isCombatTargetableEnemy3D(e) && Math.hypot(e.x - f.x, e.z - f.z) < 28,
          );
          if (farLocked) sorted.unshift(farLocked);
        }
      }
      return sorted;
    };

    const rawSpawnSkillProjectile3D = spawnSkillProjectile3D;
    const rawDamageEnemy3D = damageEnemy3D;
    const rawApplyEnemyKnockback = applyEnemyKnockback;

    const activateBattleWeather3D = (
      weatherSkillId: BattleWeatherSkillId,
      casterName: string,
      cx: number,
      cy: number,
      cz: number,
    ) => {
      const sim = simRef.current;
      if (!sim) return;
      const wDef = BATTLE_WEATHER_SKILLS_3D[weatherSkillId];
      sim.battleWeatherOverride = {
        id: wDef.id,
        kind: wDef.weatherKind,
        label: wDef.name,
        shortLabel: wDef.shortLabel,
        color: wDef.color,
        hex: wDef.hex,
        tempC: wDef.tempC,
        intensity: wDef.intensity,
        timer: wDef.durationSec,
        casterName,
        sandTickAcc: 0,
      };
      sound.play('levelup');
      spawnAuraColumn3D(cx, cy, cz, wDef.hex, 2.2, 7.6, 0.85);
      spawnShockwaveTorus3D(cx, cy + 0.16, cz, wDef.hex, 9.2, 0.65);
      spawnVfxLight3D(cx, cy, cz, wDef.hex, 4.0, 24, 0.68);
      spawnPixelParticles(
        cx,
        cy + 1.2,
        cz,
        weatherSkillId === 'snowscape'
          ? vfxAtlas.iceShard
          : weatherSkillId === 'sunny_day'
            ? vfxAtlas.emberPuff
            : vfxAtlas.starGlint,
        14,
        5.8,
        0.92,
        5.0,
        4.6,
      );
      sim.dmgPops.push({
        id: sim.nextId++,
        wx: cx,
        wy: cy + 2.55,
        wz: cz,
        text: `${wDef.icon} ${wDef.name}!`,
        color: wDef.color,
        life: 1.15,
      });
      showBanner(`${wDef.icon} ${casterName} 发动天气招式【${wDef.name}】！${wDef.desc}`, 3000);
    };

    const fireSkill = (f: ActiveFollower, skillId: SurvivorSkillId, salvoBonus: boolean) => {
      const sim = simRef.current;
      if (!sim) return;
      const meta = SURVIVOR_SKILLS[skillId];
      if (!meta) return;
      const skUp = getSkillUpgradeState(f.skillUpgrades, skillId);
      const skAreaMult = 1 + skUp.areaBonus;
      const skSpeedMult = 1 + skUp.speedBonus;
      const skExtraCount = skUp.extraCount;
      const skExtraPierce = skUp.extraPierce;
      const skExtraKb = skUp.knockbackBonus;
      const skSupportMult = 1 + skUp.supportPower;
      const skAilmentBonus = skUp.ailmentBonus;
      const skLv = skUp.level;

      // Per-skill scoped wrappers so ALL 865+ moves automatically honor projectile speed, area, pierce, homing, lifesteal & knockback upgrades!
      const spawnSkillProjectile3D: typeof rawSpawnSkillProjectile3D = (opts) =>
        rawSpawnSkillProjectile3D({
          ...opts,
          vx: opts.vx * skSpeedMult,
          vy: opts.vy !== undefined && !opts.gravity ? opts.vy * skSpeedMult : opts.vy,
          vz: opts.vz * skSpeedMult,
          radius: opts.radius * skAreaMult,
          scale: opts.scale * (1 + skUp.areaBonus * 0.58),
          pierce: opts.pierce + skExtraPierce,
          homing: opts.homing || skUp.homingBoost,
          homingTurnRate: skUp.homingBoost
            ? Math.max(opts.homingTurnRate ?? 3.8, 5.4)
            : opts.homingTurnRate,
          lifestealPct: ((opts.lifestealPct ?? 0) + skUp.lifestealBonus) || undefined,
          ailmentChance: opts.ailment
            ? Math.min(95, (opts.ailmentChance ?? 25) + skAilmentBonus)
            : opts.ailmentChance,
          knockback: ((opts.knockback ?? 0) + skExtraKb) || undefined,
          splashRadius: opts.splashRadius
            ? opts.splashRadius * skAreaMult
            : skUp.areaBonus >= 0.25
              ? 1.55 * skAreaMult
              : undefined,
        });
      const damageEnemy3D: typeof rawDamageEnemy3D = (en, rawAmount, color, sourceFollowerId, koCtx) => {
        rawDamageEnemy3D(en, rawAmount, color, sourceFollowerId, {
          skillId,
          isPhysical: meta.damageClass === 'physical',
          kbDirX: en.x - f.x,
          kbDirZ: en.z - f.z,
          ...koCtx,
        });
        if (skUp.lifestealBonus > 0 && rawAmount > 0 && !f.fainted) {
          const drain = Math.max(1, Math.round(rawAmount * skUp.lifestealBonus));
          f.hp = Math.min(f.maxHp, f.hp + drain);
          if (sim.hp < sim.maxHp) {
            sim.hp = Math.min(sim.maxHp, sim.hp + Math.max(1, Math.round(drain * 0.55)));
          }
        }
      };
      const applyEnemyKnockback: typeof rawApplyEnemyKnockback = (en, dirX, dirZ, strength) => {
        rawApplyEnemyKnockback(en, dirX, dirZ, strength + skExtraKb);
      };

      f.castHex = blendHitFlashHex(meta.color);
      const tac = tacticsRef.current;
      const activeAwakeForm = f.permanentAwakeningForm ?? ((f.awakeningTimer ?? 0) > 0 ? f.awakeningForm : null);
      const liveSyn = getLiveSynergy(sim);
      const awakeFormDmgMult = activeAwakeForm
        ? activeAwakeForm.dmgMult +
          (metaBonusesRef.current.awakeningDmgBonus ?? 0) +
          (f.awakeningOverclockLv ?? 0) * 0.18 +
          (f.permanentAwakeningForm && (f.awakeningTimer ?? 0) > 0 ? 0.18 : 0)
        : sim.boostTimer > 0
          ? 1.35
          : 1.0;
      const alphaAllyMult = f.isAlpha ? 1.15 + (metaBonusesRef.current.alphaAllyDmgBonus ?? 0) : 1.0;
      const modeMult =
        (tac.castMode === 'charged' ? 1.32 : salvoBonus && tac.castMode === 'salvo' ? 1.2 : 1.0) *
        awakeFormDmgMult *
        liveSyn.dmgMult *
        alphaAllyMult *
        ((sim.atkBuffTimer ?? 0) > 0 ? 1.35 : 1.0) *
        ((sim.calmMindTimer ?? 0) > 0 ? 1.24 : 1.0) *
        ((sim.helpingHandTimer ?? 0) > 0 ? 1.28 : 1.0);

      // Mega / Primal / Bond Combat Proc: Keystone Nova every 2-3 casts!
      if (
        !inElementalReactionPass &&
        activeAwakeForm &&
        (activeAwakeForm.kind === 'mega' || activeAwakeForm.kind === 'primal' || activeAwakeForm.kind === 'bond')
      ) {
        f.awakeningCastCounter = (f.awakeningCastCounter ?? 0) + 1;
        if (f.awakeningCastCounter >= liveSyn.keystoneNovaEvery) {
          f.awakeningCastCounter = 0;
          const novaTarget = pickTargetForFollower(f, sim.enemies, tacticsRef.current.priority)[0];
          const nx = novaTarget ? novaTarget.x : f.x;
          const ny = novaTarget ? novaTarget.y : f.y;
          const nz = novaTarget ? novaTarget.z : f.z;
          const novaRad = 5.4;
          const ovMult = 1 + (f.awakeningOverclockLv ?? 0) * 0.25;
          const procMult = metaBonusesRef.current.awakeningProcDmgMult ?? 1;
          const novaDmg = Math.max(
            18,
            Math.round(sim.baseAtk * sim.atkMult * 1.15 * awakeFormDmgMult * ovMult * procMult),
          );
          spawnShockwaveTorus3D(nx, ny + 0.16, nz, activeAwakeForm.auraHex, novaRad, 0.36);
          spawnPixelParticles(nx, ny + 0.85, nz, vfxAtlas.starGlint, 6, 4.4, 0.68, 3.6, 5.2);
          addBondEnergy(sim, 4);
          inElementalReactionPass = true;
          try {
            for (const en of sim.enemies) {
              if (isCombatTargetableEnemy3D(en) && Math.hypot(en.x - nx, en.z - nz) <= novaRad) {
                damageEnemy3D(en, novaDmg, activeAwakeForm.auraColor, f.id, { isCrit: true });
              }
            }
          } finally {
            inElementalReactionPass = false;
          }
        }
      }
      const syn = getElementalSynergyBonus(SPECIES_CATALOG[f.species].element, metaRef.current);
      const effWeather =
        sim.battleWeatherOverride && sim.battleWeatherOverride.timer > 0
          ? sim.battleWeatherOverride
          : liveWeatherRef.current;
      const wMod = getWeatherCombatBonus(
        effWeather.kind,
        SPECIES_CATALOG[f.species].element,
        effWeather.intensity,
        effWeather.tempC,
      );
      const teraFocusBonus =
        (sim.teraBurstTimer ?? 0) > 0 && sim.teraFocusFollowerId === f.id ? 1.16 : 1.0;
      const fAbility = resolvePokemonAbility3D(f.species);
      const lowHpPinch = f.hp / Math.max(1, f.maxHp) <= 0.45;
      const abilityPinchMult =
        lowHpPinch && (fAbility.id === 'blaze' || fAbility.id === 'torrent' || fAbility.id === 'overgrow')
          ? 1.38
          : 1.0;
      const stabMult =
        meta.element === SPECIES_CATALOG[f.species].element
          ? fAbility.id === 'adaptability'
            ? 1.26
            : 1.12
          : 1.0;
      const mealDef = sim.mealBuff ? TRAVEL_MEAL_BUFFS[sim.mealBuff.id as TravelMealBuffId] : null;
      const atkStageMult = getStatStageMultiplier3D(sim.atkStage ?? 0);
      const followerBurnMult = (f.burnTimer ?? 0) > 0 ? 0.75 : 1.0;
      const fNature = resolveNatureBehavior3D(f.nature);
      const natureBraveMult =
        fNature.lowHpBraveDmgBonus > 0 && f.hp / Math.max(1, f.maxHp) <= 0.55
          ? 1 + fNature.lowHpBraveDmgBonus
          : 1.0;
      const critChance =
        ((sim.atkBuffTimer ?? 0) > 0 ? 0.25 : 0) +
        (mealDef?.critBonus ?? 0) +
        (meta.critBonus ?? 0) +
        fNature.focusCritBonus +
        skUp.critBonus;
      const isCrit = critChance > 0 && Math.random() < Math.min(0.82, critChance);
      const dmg = Math.round(
        sim.baseAtk *
          sim.atkMult *
          syn.atkMult *
          wMod.atkMult *
          stabMult *
          abilityPinchMult *
          natureBraveMult *
          atkStageMult *
          (mealDef?.atkMult ?? 1.0) *
          followerBurnMult *
          teraFocusBonus *
          meta.powerMult *
          (0.94 + Math.max(0, f.level - 1) * 0.04) *
          (1 + skUp.dmgBonus) *
          modeMult *
          (isCrit ? 1.48 : 1.0),
      );
      const targets = pickTargetForFollower(
        f,
        sim.enemies.some((e) => e.isStreetDuel && e.hp > 0)
          ? sim.enemies.filter((e) => e.isStreetDuel)
          : sim.enemies,
        tac.targetPriority,
      );

      // Dual-Pokémon Pledge Field Combo (Water+Fire => Rainbow, Fire+Grass => Fire Sea, Grass+Water => Swamp)!
      const castType18: PokemonType18 = meta.element as PokemonType18;

      // True 3D airborne elevation helpers so attacks against flying Pokémon connect UP INTO THE SKY!
      const followerAirY = f.y + (f.flyAlt ?? 0);
      const getEnemyAirY = (en: Enemy3D) => en.y + (en.flyAlt ?? 0);
      const isLightningMove = isElectricLightningSkill(skillId);
      const lightningComboCount = isLightningMove
        ? getLightningChainCountForUpgrade(skUp, tac.castMode === 'charged')
        : 0;
      const pickLightningChainSequence = (maxHits: number): Enemy3D[] => {
        if (targets.length === 0 || maxHits <= 0) return [];
        const picked: Enemy3D[] = [targets[0]];
        const used = new Set<number>([targets[0].id]);
        while (picked.length < maxHits) {
          const last = picked[picked.length - 1];
          let bestNext: Enemy3D | null = null;
          let bestD = Infinity;
          for (const cand of targets) {
            if (used.has(cand.id) || cand.hp <= 0) continue;
            const d = Math.hypot(cand.x - last.x, cand.z - last.z);
            if (d < bestD && d <= 16.5) {
              bestD = d;
              bestNext = cand;
            }
          }
          if (bestNext) {
            picked.push(bestNext);
            used.add(bestNext.id);
          } else {
            break;
          }
        }
        return picked;
      };
      const lightningChainTargets = isLightningMove ? pickLightningChainSequence(lightningComboCount) : [];

      // Unified Physical Particle Skill Manipulation & Real Destructible Terrain/Flora Impact (Attacks + Status Rituals!)
      const isStatusCast = meta.category !== 'attack' || meta.damageClass === 'status' || meta.rawPower <= 0;
      if (onSkillWorldImpact && (targets.length > 0 || isStatusCast)) {
        const phys = getPokemonPhysicalMetrics(f.species, f.stage);
        const levelScale = Math.min(1.5, 0.92 + Math.sqrt(Math.max(1, f.level)) * 0.06);
        const sizeScale = Math.max(
          0.9,
          Math.min(1.5, 0.9 + Math.min(0.42, Math.sqrt(Math.max(0.2, phys.heightM)) * 0.2) + (phys.weightKg >= 200 ? 0.14 : 0)),
        );
        if (isStatusCast) {
          // Status / Support rituals (`剑舞`, `守住`, `求雨`, `治愈铃声`, `鬼火`, `电磁波`, etc.):
          // Hex/ailment moves target the enemy (including airborne elevation!); buffs/heals/barriers/weather cast right around the Pokémon!
          const hexTarget = Boolean(meta.ailment && targets.length > 0) ? targets[0] : null;
          const stX = hexTarget ? hexTarget.x : f.x;
          const stY = hexTarget ? getEnemyAirY(hexTarget) : followerAirY;
          const stZ = hexTarget ? hexTarget.z : f.z;
          onSkillWorldImpact({
            skill: meta,
            skillId: meta.id,
            skillType: castType18,
            fromX: f.x,
            fromY: followerAirY,
            fromZ: f.z,
            targetX: stX,
            targetY: stY,
            targetZ: stZ,
            targetEnemyId: hexTarget?.id,
            rawPower: 0,
            areaMult: skAreaMult,
            levelScale,
            sizeScale,
            ownerFollowerId: f.id,
            heavyImpact: false,
          });
        } else if (targets.length > 0) {
          const primaryT = targets[0];
          const primaryAirY = getEnemyAirY(primaryT) + 0.75;
          const worldTraj = resolveSkillCastTrajectory3D({
            skillId: meta.id,
            skillType: castType18,
            fromX: f.x,
            fromY: followerAirY + 0.65,
            fromZ: f.z,
            aimX: primaryT.x,
            aimY: primaryAirY,
            aimZ: primaryT.z,
            scaleBoost: skAreaMult * levelScale,
            getTerrainHeight: getTerrainHeight3D,
          });
          const chainPts =
            lightningChainTargets.length > 1
              ? lightningChainTargets.slice(1).map((ct) => ({
                  x: ct.x,
                  y: getEnemyAirY(ct) + 0.75,
                  z: ct.z,
                }))
              : undefined;
          onSkillWorldImpact({
            skill: meta,
            skillId: meta.id,
            skillType: castType18,
            fromX: f.x,
            fromY: followerAirY,
            fromZ: f.z,
            targetX: worldTraj.endX,
            targetY: worldTraj.endY,
            targetZ: worldTraj.endZ,
            targetEnemyId: primaryT.id,
            chainTargets: chainPts,
            rawPower: Math.max(18, dmg * 0.65),
            areaMult: skAreaMult,
            levelScale,
            sizeScale,
            ownerFollowerId: f.id,
            heavyImpact: Boolean(salvoBonus || meta.powerMult >= 1.35 || activeAwakeForm),
          });
        }
      }
      if (
        targets.length > 0 &&
        (castType18 === 'water' || castType18 === 'fire' || castType18 === 'grass')
      ) {
        const pledgeKind = evaluatePledgeCombo3D(sim.lastSquadElementCast, f.id, castType18, sim.elapsed);
        sim.lastSquadElementCast = { followerId: f.id, type: castType18, atSec: sim.elapsed };
        if (pledgeKind) {
          const pMeta = PLEDGE_FIELD_META[pledgeKind];
          const pxCenter = targets[0].x;
          const pzCenter = targets[0].z;
          const pyCenter = getTerrainHeight3D(pxCenter, pzCenter);
          if (sim.activePledge?.ringMesh) {
            scene.remove(sim.activePledge.ringMesh);
          }
          const ringMesh = createClearZoneBoundaryRing3D(
            pxCenter,
            pyCenter,
            pzCenter,
            pMeta.radius,
            pMeta.colorHex,
            0.12,
            0.72,
          );
          scene.add(ringMesh);
          sim.activePledge = {
            kind: pledgeKind,
            x: pxCenter,
            y: pyCenter,
            z: pzCenter,
            radius: pMeta.radius,
            timer: pMeta.durationSec,
            tickCd: 0.75,
            ringMesh,
          };
          addBondEnergy(sim, 14);
          sound.play('levelup');
          spawnShockwaveTorus3D(pxCenter, pyCenter + 0.16, pzCenter, pMeta.colorHex, pMeta.radius, 0.56);
          spawnPixelParticles(pxCenter, pyCenter + 1.0, pzCenter, vfxAtlas.starGlint, 14, 5.2, 0.86, 4.8, 5.0);
          showBanner(`${pMeta.label} 发动（${pMeta.durationSec}秒）！${pMeta.desc}！`, 3000);
        }
      }

      // If a tactical hazard sits right next to the target being struck, detonate it for extra tactical chaos!
      if (targets.length > 0 && sim.tacticalHazards && sim.tacticalHazards.length > 0) {
        const nearbyHz = (sim.tacticalHazards as TacticalHazardNode3D[]).find(
          (hz: TacticalHazardNode3D) => Math.hypot(hz.x - targets[0].x, hz.z - targets[0].z) <= 3.6,
        );
        if (nearbyHz) {
          detonateTacticalHazard3D(nearbyHz.id, f.id);
        }
      }

      if (skillId === 'heal_bell') {
        // Cure all follower status ailments immediately!
        for (const fl of sim.followers) {
          if (!fl.fainted) {
            fl.burnTimer = 0;
            fl.poisonTimer = 0;
            fl.paralyzeTimer = 0;
            fl.sleepTimer = 0;
          }
        }
        const missingHp = Math.max(0, Math.round(sim.maxHp - sim.hp));
        const injuredFollowers = sim.followers.filter((fl) => !fl.fainted && fl.hp < fl.maxHp);
        const faintedFollowers = sim.followers.filter((fl) => fl.fainted);
        const rad = (4.8 + skLv * 0.45) * skAreaMult;
        const nearbyEnemies = sim.enemies.filter((en) => en.hp > 0 && Math.hypot(en.x - sim.px, en.z - sim.pz) < rad);
        // Never spam bell icon / green +++ / fake +HP text when everyone is full HP and no enemy is in range!
        if (missingHp <= 0 && injuredFollowers.length === 0 && faintedFollowers.length === 0 && nearbyEnemies.length === 0) {
          return;
        }
        const rawHeal = Math.round(sim.maxHp * Math.min(0.14, (0.042 + skLv * 0.006) * skSupportMult));
        const actualHeal = Math.min(missingHp, rawHeal);
        if (actualHeal > 0) {
          sim.hp = Math.min(sim.maxHp, sim.hp + actualHeal);
        }
        let squadHealedTotal = 0;
        const fHealPct = Math.min(0.28, (0.09 + skLv * 0.012) * skSupportMult);
        for (const fl of injuredFollowers) {
          const fAmt = Math.min(fl.maxHp - fl.hp, Math.max(4, Math.round(fl.maxHp * fHealPct)));
          if (fAmt > 0) {
            fl.hp = Math.min(fl.maxHp, fl.hp + fAmt);
            squadHealedTotal += fAmt;
            spawnSupportLink3D(f.x, f.y + 0.9, f.z, fl.x, fl.y + 0.9, fl.z, 0x63e6be, 0.44);
            spawnPixelParticles(fl.x, fl.y + 0.5, fl.z, vfxAtlas.healPlus, 3, 1.8, 0.55, 3.6, 3.8);
          }
        }
        if (actualHeal > 0) {
          spawnSupportLink3D(f.x, f.y + 0.9, f.z, sim.px, sim.py + 1.0, sim.pz, 0x69db7c, 0.44);
        }
        for (const fl of faintedFollowers) {
          fl.reviveTimer = Math.max(0.5, fl.reviveTimer - 2.5);
        }
        f.casts += 1;
        f.castAnim = 0.28;
        spawnGroundDecalWave(sim.px, sim.py, sim.pz, vfxAtlas.healCircleDecal, rad, 0.5);
        spawnAuraColumn3D(sim.px, sim.py, sim.pz, 0x63e6be, 1.55, 4.5, 0.56);
        spawnGlowFlash(sim.px, sim.py, sim.pz, 0x69db7c, rad * 0.62, 0.38);
        spawnVfxLight3D(sim.px, sim.py, sim.pz, 0x63e6be, 2.5, 14, 0.42);
        if (actualHeal > 0 || squadHealedTotal > 0) {
          spawnSpriteBurst(sim.px, sim.py + 2.75, sim.pz, vfxAtlas.healBell, 0.72, 0.42, 0.85);
          spawnPixelParticles(sim.px, sim.py + 0.5, sim.pz, vfxAtlas.healPlus, 5, 2.2, 0.65, 4.4, 3.8);
          if (actualHeal > 0) {
            sim.dmgPops.push({
              id: sim.nextId++,
              wx: sim.px,
              wy: sim.py + 2.6,
              wz: sim.pz,
              text: `+${actualHeal} HP`,
              color: '#69db7c',
              life: 0.72,
            });
          }
          sound.play('happy');
        }
        for (const en of nearbyEnemies) {
          const d = Math.hypot(en.x - sim.px, en.z - sim.pz);
          damageEnemy3D(en, dmg, meta.color, f.id);
          if (!en.isBoss && d > 0.1) {
            applyEnemyKnockback(en, en.x - sim.px, en.z - sim.pz, 2.4);
          }
        }
        return;
      }

      if (skillId === 'iron_defense') {
        const nearbyEnemies = sim.enemies.filter((en) => en.hp > 0 && Math.hypot(en.x - f.x, en.z - f.z) < 9.5);
        if (nearbyEnemies.length === 0 && f.hp >= f.maxHp) return;
        f.casts += 1;
        f.castAnim = 0.28;
        f.shieldTimer = Math.max(f.shieldTimer ?? 0, 4.2 * skSupportMult);
        f.invuln = Math.max(f.invuln, 0.85 * skSupportMult);
        const selfHeal = Math.max(8, Math.round(f.maxHp * Math.min(0.28, 0.12 * skSupportMult)));
        f.hp = Math.min(f.maxHp, f.hp + selfHeal);
        spawnGroundDecalWave(f.x, f.y, f.z, vfxAtlas.waterWaveDecal, 5.2, 0.48);
        spawnShieldDome3D(f.x, f.y, f.z, 0x4dabf7, 2.1, 0.68);
        spawnGroundDecalWave(f.x, f.y + 0.08, f.z, vfxAtlas.arcaneRingDecal, 3.8, 0.42);
        spawnGlowFlash(f.x, f.y, f.z, 0x4dabf7, 3.6, 0.36);
        spawnVfxLight3D(f.x, f.y, f.z, 0x4dabf7, 2.4, 13, 0.36);
        spawnPixelParticles(f.x, f.y + 0.7, f.z, vfxAtlas.electricSpark, 8, 4.0, 0.68, 3.2, 8.0);
        if (prefsRef.current.showDamageNumbers) {
          sim.dmgPops.push({ id: sim.nextId++, wx: f.x, wy: f.y + 2.3, wz: f.z, text: `🛡️铁壁 +${selfHeal}`, color: '#74c0fc', life: 0.7 });
        }
        sound.play('confirm');
        for (const en of nearbyEnemies) {
          en.aggroed = true;
          const d = Math.hypot(en.x - f.x, en.z - f.z);
          if (d < 4.8) {
            damageEnemy3D(en, dmg, meta.color, f.id);
            if (!en.isBoss && d > 0.1) {
              applyEnemyKnockback(en, en.x - f.x, en.z - f.z, 2.2);
            }
          }
        }
        return;
      }

      if (skillId === 'protect_barrier') {
        const enemyProjsNear = sim.projectiles.filter(
          (pr) => pr.fromEnemy && (Math.hypot(pr.x - f.x, pr.z - f.z) < 6.4 || Math.hypot(pr.x - sim.px, pr.z - sim.pz) < 6.4),
        );
        const nearbyEnemies = sim.enemies.filter((en) => en.hp > 0 && Math.hypot(en.x - sim.px, en.z - sim.pz) < 6.2);
        const anyHurt = sim.hp < sim.maxHp || sim.followers.some((fl) => !fl.fainted && fl.hp < fl.maxHp);
        if (enemyProjsNear.length === 0 && nearbyEnemies.length === 0 && !anyHurt) return;
        f.casts += 1;
        f.castAnim = 0.28;
        f.shieldTimer = Math.max(f.shieldTimer ?? 0, 3.5 * skSupportMult);
        sim.invuln = Math.max(sim.invuln, Math.min(2.2, 0.85 * skSupportMult));
        let clearedShots = 0;
        for (let pi = sim.projectiles.length - 1; pi >= 0; pi--) {
          const pr = sim.projectiles[pi];
          if (
            pr.fromEnemy &&
            (Math.hypot(pr.x - f.x, pr.z - f.z) < 6.4 || Math.hypot(pr.x - sim.px, pr.z - sim.pz) < 6.4)
          ) {
            spawnPixelParticles(pr.x, pr.y, pr.z, vfxAtlas.starGlint, 3, 2.6, 0.55, 2.2, 6.0);
            scene.remove(pr.sprite);
            scene.remove(pr.glow);
            (pr.sprite.material as THREE.Material).dispose();
            (pr.glow.material as THREE.Material).dispose();
            if (pr.tail) { scene.remove(pr.tail); (pr.tail.material as THREE.Material).dispose(); }
            sim.projectiles.splice(pi, 1);
            clearedShots += 1;
          }
        }
        const lowestAlly = sim.followers
          .filter((fl) => !fl.fainted && fl.hp < fl.maxHp)
          .sort((a, b) => a.hp / Math.max(1, a.maxHp) - b.hp / Math.max(1, b.maxHp))[0];
        if (lowestAlly) {
          lowestAlly.hp = Math.min(lowestAlly.maxHp, lowestAlly.hp + Math.max(6, Math.round(lowestAlly.maxHp * 0.1)));
          spawnSupportLink3D(f.x, f.y + 0.9, f.z, lowestAlly.x, lowestAlly.y + 0.9, lowestAlly.z, 0x20c997, 0.44);
          spawnPixelParticles(lowestAlly.x, lowestAlly.y + 0.6, lowestAlly.z, vfxAtlas.healPlus, 4, 2.0, 0.6, 3.6, 4.0);
        }
        spawnSupportLink3D(f.x, f.y + 0.9, f.z, sim.px, sim.py + 1.0, sim.pz, 0x20c997, 0.44);
        spawnGroundDecalWave(sim.px, sim.py, sim.pz, vfxAtlas.arcaneRingDecal, 6.0, 0.52);
        spawnShieldDome3D(sim.px, sim.py, sim.pz, 0x20c997, 3.1, 0.78);
        if (clearedShots > 0) {
          spawnShockwaveTorus3D(sim.px, sim.py + 0.3, sim.pz, 0x20c997, 5.2, 0.38);
        }
        spawnGlowFlash(sim.px, sim.py, sim.pz, 0x20c997, 4.8, 0.42);
        spawnVfxLight3D(sim.px, sim.py, sim.pz, 0x20c997, 2.8, 15, 0.42);
        if (prefsRef.current.showDamageNumbers) {
          sim.dmgPops.push({
            id: sim.nextId++,
            wx: sim.px,
            wy: sim.py + 2.5,
            wz: sim.pz,
            text: clearedShots > 0 ? `🛡️守住 挡弹×${clearedShots}` : '🛡️守住光墙',
            color: '#63e6be',
            life: 0.72,
          });
        }
        sound.play('happy');
        for (const en of nearbyEnemies) {
          const d = Math.hypot(en.x - sim.px, en.z - sim.pz);
          if (d < 4.8) {
            damageEnemy3D(en, dmg, meta.color, f.id);
            if (!en.isBoss && d > 0.1) {
              applyEnemyKnockback(en, en.x - sim.px, en.z - sim.pz, 2.8);
            }
          }
        }
        return;
      }

      // === 12 Iconic Pokémon Status / Buff / Debuff / Field Support Skills ===
      if (skillId === 'thunder_wave') {
        const nearbyEnemies = sim.enemies
          .filter((en) => en.hp > 0 && Math.hypot(en.x - f.x, en.z - f.z) < 8.4)
          .sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z))
          .slice(0, 6);
        if (nearbyEnemies.length === 0) return;
        f.casts += 1;
        f.castAnim = 0.26;
        spawnGroundDecalWave(f.x, f.y, f.z, vfxAtlas.electricRingDecal, 8.2, 0.44);
        spawnGlowFlash(f.x, f.y, f.z, 0xffe066, 4.8, 0.34);
        spawnVfxLight3D(f.x, f.y, f.z, 0xffe066, 2.8, 15, 0.34);
        sound.play('thunder');
        for (const en of nearbyEnemies) {
          en.paralyzeTimer = Math.max(en.paralyzeTimer ?? 0, en.isBoss ? 2.1 : 3.6);
          en.shootCd = Math.max(en.shootCd, 0) + (en.isBoss ? 0.6 : 1.4);
          spawnChainArc3D(f.x, f.y + 1.0, f.z, en.x, en.y + 1.0, en.z, 0xffe066, 0.26);
          spawnStatusRing3D(en, 0xffe066, 0.68);
          spawnPixelParticles(en.x, en.y + 0.8, en.z, vfxAtlas.electricSpark, 4, 3.8, 0.68, 2.8, 9.0);
          if (prefsRef.current.showDamageNumbers) {
            sim.dmgPops.push({ id: sim.nextId++, wx: en.x, wy: en.y + 2.0, wz: en.z, text: '⚡麻痹!', color: '#ffe066', life: 0.65 });
          }
        }
        return;
      }

      if (skillId === 'tailwind') {
        const hasThreat = sim.enemies.some((en) => en.hp > 0 && Math.hypot(en.x - sim.px, en.z - sim.pz) < 22);
        if (!hasThreat && (sim.tailwindTimer ?? 0) > 1.0) return;
        f.casts += 1;
        f.castAnim = 0.28;
        sim.tailwindTimer = Math.max(sim.tailwindTimer ?? 0, 5.5);
        sim.spdStage = clampStatStage3D((sim.spdStage ?? 0) + 1);
        sim.stageDecayTimer = 18.0;
        spawnAuraColumn3D(sim.px, sim.py, sim.pz, 0x66d9e8, 1.75, 4.8, 0.58);
        spawnFieldZone3D(sim.px, sim.py, sim.pz, 0x66d9e8, 8.2, 2.4, vfxAtlas.starGlint);
        spawnVortex3D(sim.px, sim.py, sim.pz, 0x66d9e8, 2.5, 3.8, 0.64, 1);
        spawnGroundDecalWave(sim.px, sim.py, sim.pz, vfxAtlas.waterWaveDecal, 6.2, 0.48);
        spawnGlowFlash(sim.px, sim.py, sim.pz, 0x66d9e8, 4.4, 0.36);
        spawnVfxLight3D(sim.px, sim.py, sim.pz, 0x66d9e8, 2.5, 15, 0.38);
        spawnPixelParticles(sim.px, sim.py + 0.6, sim.pz, vfxAtlas.starGlint, 10, 6.0, 0.72, 4.2, 6.0);
        for (const fl of sim.followers) {
          if (!fl.fainted) {
            spawnPixelParticles(fl.x, fl.y + 0.5, fl.z, vfxAtlas.starGlint, 3, 3.5, 0.52, 3.2, 5.0);
          }
        }
        if (prefsRef.current.showDamageNumbers) {
          sim.dmgPops.push({ id: sim.nextId++, wx: sim.px, wy: sim.py + 2.5, wz: sim.pz, text: '💨顺风 移速/攻速↑', color: '#66d9e8', life: 0.8 });
        }
        sound.play('confirm');
        return;
      }

      if (skillId === 'swords_dance') {
        const hasThreat = sim.enemies.some((en) => en.hp > 0 && Math.hypot(en.x - sim.px, en.z - sim.pz) < 22);
        if (!hasThreat) return;
        f.casts += 1;
        f.castAnim = 0.3;
        sim.atkBuffTimer = Math.max(sim.atkBuffTimer ?? 0, 5.8);
        sim.atkStage = clampStatStage3D((sim.atkStage ?? 0) + 2);
        sim.stageDecayTimer = 18.0;
        spawnAuraColumn3D(f.x, f.y, f.z, 0xff6b6b, 1.5, 4.8, 0.6);
        spawnOrbitBlades3D(f.x, f.y, f.z, 0xff6b6b, 5, 1.65, 0.72);
        spawnVortex3D(f.x, f.y, f.z, 0xff6b6b, 2.15, 3.2, 0.56, -1);
        spawnGroundDecalWave(f.x, f.y, f.z, vfxAtlas.fireBlastDecal, 4.4, 0.42);
        spawnGroundDecalWave(sim.px, sim.py, sim.pz, vfxAtlas.arcaneRingDecal, 5.0, 0.46);
        spawnGlowFlash(f.x, f.y, f.z, 0xff6b6b, 3.8, 0.36);
        spawnVfxLight3D(f.x, f.y, f.z, 0xff6b6b, 2.6, 14, 0.38);
        spawnPixelParticles(f.x, f.y + 0.7, f.z, vfxAtlas.emberPuff, 9, 5.2, 0.74, 4.5, 7.5);
        if (prefsRef.current.showDamageNumbers) {
          sim.dmgPops.push({ id: sim.nextId++, wx: f.x, wy: f.y + 2.4, wz: f.z, text: '⚔️剑舞 攻击+35%!', color: '#ff8787', life: 0.8 });
        }
        sound.play('levelup');
        return;
      }

      if (skillId === 'calm_mind') {
        const hasThreat = sim.enemies.some((en) => en.hp > 0 && Math.hypot(en.x - sim.px, en.z - sim.pz) < 22);
        if (!hasThreat) return;
        f.casts += 1;
        f.castAnim = 0.28;
        sim.calmMindTimer = Math.max(sim.calmMindTimer ?? 0, 6.0);
        sim.atkStage = clampStatStage3D((sim.atkStage ?? 0) + 1);
        sim.defStage = clampStatStage3D((sim.defStage ?? 0) + 1);
        sim.stageDecayTimer = 18.0;
        f.shieldTimer = Math.max(f.shieldTimer ?? 0, 3.6);
        spawnAuraColumn3D(sim.px, sim.py, sim.pz, 0xda77f2, 1.65, 5.0, 0.64);
        spawnFieldZone3D(sim.px, sim.py, sim.pz, 0xda77f2, 7.6, 2.2, vfxAtlas.heartSpark);
        spawnOrbitBlades3D(f.x, f.y, f.z, 0xda77f2, 4, 1.5, 0.68);
        spawnGroundDecalWave(sim.px, sim.py, sim.pz, vfxAtlas.arcaneRingDecal, 5.8, 0.5);
        spawnGlowFlash(sim.px, sim.py, sim.pz, 0xda77f2, 4.4, 0.4);
        spawnPixelParticles(f.x, f.y + 0.8, f.z, vfxAtlas.starGlint, 8, 4.0, 0.68, 3.8, 5.0);
        if (prefsRef.current.showDamageNumbers) {
          sim.dmgPops.push({ id: sim.nextId++, wx: sim.px, wy: sim.py + 2.5, wz: sim.pz, text: '🔮冥想 威力/减伤↑', color: '#da77f2', life: 0.8 });
        }
        sound.play('psychic');
        return;
      }

      if (skillId === 'will_o_wisp') {
        if (targets.length === 0) return;
        f.facingLeft = targets[0].x < f.x;
        f.casts += 1;
        f.castAnim = 0.26;
        const wispCount = Math.min(3, Math.max(1, targets.length));
        for (let k = 0; k < wispCount; k++) {
          const t = targets[k % targets.length];
          const a = Math.atan2(t.z - f.z, t.x - f.x) + (k - (wispCount - 1) / 2) * 0.16;
          spawnSkillProjectile3D({
            x: f.x,
            y: f.y + 1.1,
            z: f.z,
            vx: Math.cos(a) * 14.2,
            vz: Math.sin(a) * 14.2,
            homing: true,
            homingTurnRate: 3.4,
            spiralRate: k % 2 === 0 ? 1.25 : -1.25,
            dmg: Math.max(4, dmg),
            radius: 0.58,
            pierce: 2,
            life: 1.65,
            colorHex: 0x748ffc,
            scale: 1.32,
            frames: vfxAtlas.shadowStar,
            ownerId: f.id,
            skillId,
            burnsEnemy: true,
          });
        }
        spawnVortex3D(f.x, f.y, f.z, 0x748ffc, 1.9, 2.6, 0.42, -1);
        spawnGlowFlash(f.x, f.y, f.z, 0x748ffc, 2.6, 0.28);
        spawnVfxLight3D(f.x, f.y, f.z, 0x748ffc, 2.1, 11, 0.3);
        spawnPixelParticles(f.x, f.y + 0.85, f.z, vfxAtlas.shadowWisp, 5, 3.2, 0.65, 2.4, 3.5);
        sound.play('psychic');
        return;
      }

      if (skillId === 'synthesis') {
        const missingHp = Math.max(0, Math.round(sim.maxHp - sim.hp));
        const injuredFollowers = sim.followers.filter((fl) => !fl.fainted && fl.hp < fl.maxHp);
        const hasThreat = sim.enemies.some((en) => en.hp > 0 && Math.hypot(en.x - sim.px, en.z - sim.pz) < 18);
        if (missingHp <= 0 && injuredFollowers.length === 0 && !hasThreat) return;
        f.casts += 1;
        f.castAnim = 0.28;
        const isSunnyDay =
          (solarInfoRef.current?.sunElev ?? 0.5) > 0.08 &&
          (liveWeatherRef.current.kind === 'clear' || liveWeatherRef.current.kind === 'cloudy');
        const sunBonus = isSunnyDay ? 1.4 : 1.0;
        const healAmt = Math.min(missingHp, Math.max(6, Math.round(sim.maxHp * 0.075 * sunBonus)));
        if (healAmt > 0) sim.hp = Math.min(sim.maxHp, sim.hp + healAmt);
        for (const fl of injuredFollowers) {
          const fHeal = Math.max(6, Math.round(fl.maxHp * 0.14 * sunBonus));
          fl.hp = Math.min(fl.maxHp, fl.hp + fHeal);
          spawnSupportLink3D(f.x, f.y + 0.9, f.z, fl.x, fl.y + 0.9, fl.z, 0x8ce99a, 0.44);
          spawnPixelParticles(fl.x, fl.y + 0.5, fl.z, vfxAtlas.healPlus, 3, 2.0, 0.58, 3.6, 3.6);
        }
        if (healAmt > 0) spawnSupportLink3D(f.x, f.y + 0.9, f.z, sim.px, sim.py + 1.0, sim.pz, 0x8ce99a, 0.44);
        sim.regenTimer = Math.max(sim.regenTimer ?? 0, 5.0);
        spawnAuraColumn3D(sim.px, sim.py, sim.pz, 0x8ce99a, 1.75, 5.4, 0.65);
        spawnGroundDecalWave(sim.px, sim.py, sim.pz, vfxAtlas.healCircleDecal, 5.8, 0.5);
        spawnGlowFlash(sim.px, sim.py, sim.pz, 0x8ce99a, 4.6, 0.42);
        spawnPixelParticles(sim.px, sim.py + 0.6, sim.pz, vfxAtlas.healPlus, 6, 2.4, 0.68, 4.4, 3.5);
        if (prefsRef.current.showDamageNumbers) {
          sim.dmgPops.push({
            id: sim.nextId++,
            wx: sim.px,
            wy: sim.py + 2.6,
            wz: sim.pz,
            text: healAmt > 0 ? `🌿光合 +${healAmt} & 再生` : '🌿光合再生 5s',
            color: '#69db7c',
            life: 0.78,
          });
        }
        sound.play('happy');
        return;
      }

      if (skillId === 'aqua_ring') {
        const missingHp = Math.max(0, Math.round(sim.maxHp - sim.hp));
        const injuredFollowers = sim.followers.filter((fl) => !fl.fainted && fl.hp < fl.maxHp);
        const nearbyEnemies = sim.enemies.filter((en) => en.hp > 0 && Math.hypot(en.x - sim.px, en.z - sim.pz) < 6.0);
        if (missingHp <= 0 && injuredFollowers.length === 0 && nearbyEnemies.length === 0) return;
        f.casts += 1;
        f.castAnim = 0.28;
        sim.regenTimer = Math.max(sim.regenTimer ?? 0, 6.0);
        for (const fl of sim.followers) {
          if (!fl.fainted) {
            fl.shieldTimer = Math.max(fl.shieldTimer ?? 0, 3.2);
            if (fl.id !== f.id) {
              spawnSupportLink3D(f.x, f.y + 0.9, f.z, fl.x, fl.y + 0.9, fl.z, 0x74c0fc, 0.44);
            }
            spawnPixelParticles(fl.x, fl.y + 0.5, fl.z, vfxAtlas.waterDrop, 3, 2.6, 0.56, 3.0, 7.0);
          }
        }
        spawnGroundDecalWave(sim.px, sim.py, sim.pz, vfxAtlas.waterWaveDecal, 5.6, 0.5);
        spawnShieldDome3D(sim.px, sim.py, sim.pz, 0x74c0fc, 2.5, 0.68);
        spawnGlowFlash(sim.px, sim.py, sim.pz, 0x74c0fc, 4.4, 0.4);
        spawnVfxLight3D(sim.px, sim.py, sim.pz, 0x74c0fc, 2.5, 14, 0.38);
        if (prefsRef.current.showDamageNumbers) {
          sim.dmgPops.push({ id: sim.nextId++, wx: sim.px, wy: sim.py + 2.5, wz: sim.pz, text: '💧水流环 护盾+再生', color: '#74c0fc', life: 0.78 });
        }
        for (const en of nearbyEnemies) {
          const d = Math.hypot(en.x - sim.px, en.z - sim.pz);
          if (!en.isBoss && d > 0.1) {
            applyEnemyKnockback(en, en.x - sim.px, en.z - sim.pz, 2.2);
          }
        }
        sound.play('water');
        return;
      }

      if (skillId === 'reflect_screen') {
        const hasThreat = sim.enemies.some((en) => en.hp > 0 && Math.hypot(en.x - sim.px, en.z - sim.pz) < 20);
        if (!hasThreat) return;
        f.casts += 1;
        f.castAnim = 0.28;
        sim.screenTimer = Math.max(sim.screenTimer ?? 0, 6.5);
        sim.defStage = clampStatStage3D((sim.defStage ?? 0) + 2);
        sim.stageDecayTimer = 18.0;
        for (const fl of sim.followers) {
          if (!fl.fainted) {
            fl.shieldTimer = Math.max(fl.shieldTimer ?? 0, 4.5);
            if (fl.id !== f.id) {
              spawnSupportLink3D(f.x, f.y + 0.9, f.z, fl.x, fl.y + 0.9, fl.z, 0x748ffc, 0.44);
            }
          }
        }
        spawnGroundDecalWave(sim.px, sim.py, sim.pz, vfxAtlas.arcaneRingDecal, 6.4, 0.52);
        spawnShieldDome3D(sim.px, sim.py, sim.pz, 0x748ffc, 3.2, 0.82);
        spawnGlowFlash(sim.px, sim.py, sim.pz, 0x748ffc, 5.2, 0.44);
        spawnVfxLight3D(sim.px, sim.py, sim.pz, 0x748ffc, 2.8, 16, 0.44);
        spawnPixelParticles(sim.px, sim.py + 0.8, sim.pz, vfxAtlas.starGlint, 10, 4.6, 0.72, 3.8, 5.5);
        if (prefsRef.current.showDamageNumbers) {
          sim.dmgPops.push({ id: sim.nextId++, wx: sim.px, wy: sim.py + 2.55, wz: sim.pz, text: '🔷反射壁 全队-35%伤!', color: '#91a7ff', life: 0.82 });
        }
        sound.play('confirm');
        return;
      }

      if (skillId === 'sleep_powder') {
        if (targets.length === 0) return;
        const center = targets[0];
        const cluster = sim.enemies.filter((en) => en.hp > 0 && Math.hypot(en.x - center.x, en.z - center.z) < 6.4);
        if (cluster.length === 0) return;
        f.facingLeft = center.x < f.x;
        f.casts += 1;
        f.castAnim = 0.28;
        spawnGroundDecalWave(center.x, center.y, center.z, vfxAtlas.healCircleDecal, 6.4, 0.52);
        spawnHazardPool3D(center.x, center.y, center.z, vfxAtlas.healCircleDecal, 0xc0eb75, 4.4, 2.6, vfxAtlas.sleepZzz);
        spawnGlowFlash(center.x, center.y, center.z, 0xc0eb75, 4.8, 0.42);
        spawnVfxLight3D(center.x, center.y, center.z, 0xc0eb75, 2.4, 14, 0.38);
        spawnPixelParticles(center.x, center.y + 0.8, center.z, vfxAtlas.sleepZzz, 8, 2.8, 0.82, 3.6, 2.5);
        spawnPixelParticles(center.x, center.y + 0.8, center.z, vfxAtlas.leafPetal, 6, 4.2, 0.68, 2.8, 5.0);
        for (const en of cluster) {
          if (en.isBoss) {
            en.slowTimer = Math.max(en.slowTimer ?? 0, 2.2);
          } else {
            en.sleepTimer = Math.max(en.sleepTimer ?? 0, 3.2);
          }
          spawnStatusRing3D(en, 0xc0eb75, 0.72);
          if (prefsRef.current.showDamageNumbers) {
            sim.dmgPops.push({
              id: sim.nextId++,
              wx: en.x,
              wy: en.y + 2.1,
              wz: en.z,
              text: en.isBoss ? '💤困倦减速' : '💤沉睡!',
              color: '#c0eb75',
              life: 0.72,
            });
          }
        }
        sound.play('happy');
        return;
      }

      if (skillId === 'helping_hand') {
        const hasThreat = sim.enemies.some((en) => en.hp > 0 && Math.hypot(en.x - sim.px, en.z - sim.pz) < 22);
        const hasFainted = sim.followers.some((fl) => fl.fainted);
        if (!hasThreat && !hasFainted) return;
        f.casts += 1;
        f.castAnim = 0.28;
        sim.helpingHandTimer = Math.max(sim.helpingHandTimer ?? 0, 4.2);
        for (const fl of sim.followers) {
          if (fl.id === f.id) continue;
          if (fl.fainted) {
            fl.reviveTimer = Math.max(0.5, fl.reviveTimer - 3.5);
          } else {
            fl.cds = fl.cds.map((cd) => cd * 0.5);
            spawnSupportLink3D(f.x, f.y + 0.9, f.z, fl.x, fl.y + 0.9, fl.z, 0xf06595, 0.46);
            spawnPixelParticles(fl.x, fl.y + 0.7, fl.z, vfxAtlas.starGlint, 5, 3.6, 0.65, 3.8, 5.0);
          }
        }
        spawnGroundDecalWave(f.x, f.y, f.z, vfxAtlas.arcaneRingDecal, 5.6, 0.46);
        spawnAuraColumn3D(f.x, f.y, f.z, 0xf06595, 1.5, 4.6, 0.58);
        spawnPixelParticles(f.x, f.y + 0.9, f.z, vfxAtlas.heartSpark, 7, 3.8, 0.68, 4.2, 4.5);
        spawnGlowFlash(f.x, f.y, f.z, 0xffdeeb, 4.4, 0.38);
        if (prefsRef.current.showDamageNumbers) {
          sim.dmgPops.push({ id: sim.nextId++, wx: f.x, wy: f.y + 2.4, wz: f.z, text: '🙌帮助 队友冷却减半!', color: '#faa2c1', life: 0.8 });
        }
        sound.play('happy');
        return;
      }

      if (skillId === 'dragon_dance') {
        const hasThreat = sim.enemies.some((en) => en.hp > 0 && Math.hypot(en.x - sim.px, en.z - sim.pz) < 22);
        if (!hasThreat) return;
        f.casts += 1;
        f.castAnim = 0.3;
        sim.atkBuffTimer = Math.max(sim.atkBuffTimer ?? 0, 5.2);
        sim.tailwindTimer = Math.max(sim.tailwindTimer ?? 0, 4.8);
        spawnGroundDecalWave(f.x, f.y, f.z, vfxAtlas.arcaneRingDecal, 5.4, 0.48);
        spawnAuraColumn3D(f.x, f.y, f.z, 0x7950f2, 1.6, 5.2, 0.64);
        spawnOrbitBlades3D(f.x, f.y, f.z, 0x9775fa, 5, 1.7, 0.72);
        spawnVortex3D(f.x, f.y, f.z, 0x9775fa, 2.55, 4.0, 0.64, 1);
        spawnGlowFlash(f.x, f.y, f.z, 0x7950f2, 4.5, 0.38);
        spawnVfxLight3D(f.x, f.y, f.z, 0x7950f2, 2.8, 15, 0.42);
        spawnPixelParticles(f.x, f.y + 0.7, f.z, vfxAtlas.starGlint, 10, 5.4, 0.78, 4.4, 6.5);
        for (const en of sim.enemies) {
          const d = Math.hypot(en.x - f.x, en.z - f.z);
          if (en.hp > 0 && !en.isBoss && d < 5.2 && d > 0.1) {
            applyEnemyKnockback(en, en.x - f.x, en.z - f.z, 2.6);
          }
        }
        if (prefsRef.current.showDamageNumbers) {
          sim.dmgPops.push({ id: sim.nextId++, wx: f.x, wy: f.y + 2.45, wz: f.z, text: '🐉龙之舞 攻速双升!', color: '#b197fc', life: 0.82 });
        }
        sound.play('levelup');
        return;
      }

      if (skillId === 'follow_me') {
        const nearbyEnemies = sim.enemies.filter((en) => en.hp > 0 && Math.hypot(en.x - f.x, en.z - f.z) < 12.5);
        if (nearbyEnemies.length === 0) return;
        f.casts += 1;
        f.castAnim = 0.3;
        f.shieldTimer = Math.max(f.shieldTimer ?? 0, 4.8);
        f.invuln = Math.max(f.invuln, 1.2);
        const selfHeal = Math.max(8, Math.round(f.maxHp * 0.16));
        f.hp = Math.min(f.maxHp, f.hp + selfHeal);
        spawnGroundDecalWave(f.x, f.y, f.z, vfxAtlas.arcaneRingDecal, 7.6, 0.5);
        spawnAuraColumn3D(f.x, f.y, f.z, 0xf06595, 1.55, 5.2, 0.64);
        spawnShieldDome3D(f.x, f.y, f.z, 0xf06595, 2.2, 0.68);
        spawnGlowFlash(f.x, f.y, f.z, 0xf06595, 5.0, 0.42);
        spawnPixelParticles(f.x, f.y + 0.8, f.z, vfxAtlas.heartSpark, 7, 3.8, 0.72, 4.2, 4.5);
        for (const en of nearbyEnemies) {
          en.aggroed = true;
          en.forcedTargetId = f.id;
          en.forcedTargetTimer = 4.5;
        }
        if (prefsRef.current.showDamageNumbers) {
          sim.dmgPops.push({ id: sim.nextId++, wx: f.x, wy: f.y + 2.45, wz: f.z, text: `🎯看我嘛 嘲讽×${nearbyEnemies.length}`, color: '#faa2c1', life: 0.82 });
        }
        sound.play('confirm');
        return;
      }

      // === Unified Data-Driven 3D Engine for ALL 821 Migrated Official National Dex Moves ===
      const pickTypeVfx = (pt: PokemonType18, damageClass?: string) => {
        if (pt === 'electric') {
          return { frames: vfxAtlas.electricOrb, decal: vfxAtlas.electricRingDecal, particle: vfxAtlas.electricSpark, sfx: 'thunder' as const };
        }
        if (pt === 'fire') {
          return { frames: vfxAtlas.fireball, decal: vfxAtlas.fireBlastDecal, particle: vfxAtlas.emberPuff, sfx: 'fireball' as const };
        }
        if (pt === 'water') {
          return { frames: vfxAtlas.waterWave, decal: vfxAtlas.waterWaveDecal, particle: vfxAtlas.waterDrop, sfx: 'water' as const };
        }
        if (pt === 'ice') {
          return { frames: vfxAtlas.iceCrystal, decal: vfxAtlas.iceFrostDecal, particle: vfxAtlas.iceShard, sfx: 'ice' as const };
        }
        if (pt === 'grass') {
          return { frames: vfxAtlas.razorLeaf, decal: vfxAtlas.healCircleDecal, particle: vfxAtlas.leafPetal, sfx: 'slash' as const };
        }
        if (pt === 'bug') {
          return { frames: vfxAtlas.bugPulse, decal: vfxAtlas.healCircleDecal, particle: vfxAtlas.leafPetal, sfx: 'thunder' as const };
        }
        if (pt === 'flying') {
          return { frames: vfxAtlas.windCrescent, decal: vfxAtlas.waterWaveDecal, particle: vfxAtlas.starGlint, sfx: 'slash' as const };
        }
        if (pt === 'steel') {
          return { frames: vfxAtlas.steelGear, decal: vfxAtlas.arcaneRingDecal, particle: vfxAtlas.electricSpark, sfx: 'slash' as const };
        }
        if (pt === 'poison') {
          return { frames: vfxAtlas.poisonGlob, decal: vfxAtlas.poisonPoolDecal, particle: vfxAtlas.shadowWisp, sfx: 'psychic' as const };
        }
        if (pt === 'ghost' || pt === 'dark') {
          return { frames: vfxAtlas.shadowStar, decal: vfxAtlas.arcaneRingDecal, particle: vfxAtlas.shadowWisp, sfx: 'psychic' as const };
        }
        if (pt === 'rock' || pt === 'ground') {
          return { frames: vfxAtlas.rockBoulder, decal: vfxAtlas.groundCraterDecal, particle: vfxAtlas.koPuff, sfx: 'quake' as const };
        }
        if (pt === 'fighting') {
          if (damageClass === 'special') {
            return { frames: vfxAtlas.auraSphere, decal: vfxAtlas.arcaneRingDecal, particle: vfxAtlas.electricSpark, sfx: 'beam' as const };
          }
          return { frames: vfxAtlas.fightingFist, decal: vfxAtlas.fireBlastDecal, particle: vfxAtlas.emberPuff, sfx: 'hit' as const };
        }
        if (pt === 'psychic') {
          return { frames: vfxAtlas.psychicRing, decal: vfxAtlas.arcaneRingDecal, particle: vfxAtlas.heartSpark, sfx: 'psychic' as const };
        }
        if (pt === 'fairy') {
          return { frames: vfxAtlas.fairyHeart, decal: vfxAtlas.arcaneRingDecal, particle: vfxAtlas.heartSpark, sfx: 'fairy' as const };
        }
        if (pt === 'dragon' || pt === 'stellar') {
          return { frames: vfxAtlas.dragonPulse, decal: vfxAtlas.arcaneRingDecal, particle: vfxAtlas.electricSpark, sfx: 'beam' as const };
        }
        return { frames: vfxAtlas.swiftStar, decal: vfxAtlas.waterWaveDecal, particle: vfxAtlas.starGlint, sfx: 'hit' as const };
      };

      const applyEnemyAilment3D = (en: Enemy3D, ail: SkillAilmentKind | undefined, chancePct = 100, srcX = f.x, srcZ = f.z) => {
        if (!ail || en.hp <= 0) return;
        const effChance = chancePct >= 100 ? 100 : Math.min(98, chancePct + skAilmentBonus);
        if (effChance < 100 && Math.random() * 100 > effChance) return;
        if (ail === 'paralyze') {
          en.paralyzeTimer = Math.max(en.paralyzeTimer ?? 0, en.isBoss ? 1.8 : 3.4);
          en.shootCd = Math.max(en.shootCd, 0) + (en.isBoss ? 0.5 : 1.2);
          if (prefsRef.current.showDamageNumbers) {
            sim.dmgPops.push({ id: sim.nextId++, wx: en.x, wy: en.y + 2.0, wz: en.z, text: '⚡麻痹', color: '#ffe066', life: 0.62 });
          }
        } else if (ail === 'burn') {
          en.burnTimer = Math.max(en.burnTimer ?? 0, 4.8);
          en.burnTick = en.burnTick ?? 0.7;
          if (prefsRef.current.showDamageNumbers) {
            sim.dmgPops.push({ id: sim.nextId++, wx: en.x, wy: en.y + 2.0, wz: en.z, text: '🔥灼伤', color: '#ff922b', life: 0.62 });
          }
        } else if (ail === 'poison') {
          en.poisonTimer = Math.max(en.poisonTimer ?? 0, 4.5);
          en.poisonTick = en.poisonTick ?? 0.65;
          if (prefsRef.current.showDamageNumbers) {
            sim.dmgPops.push({ id: sim.nextId++, wx: en.x, wy: en.y + 2.0, wz: en.z, text: '☠️中毒', color: '#da77f2', life: 0.62 });
          }
        } else if (ail === 'sleep') {
          if (en.isBoss) {
            en.slowTimer = Math.max(en.slowTimer ?? 0, 2.2);
          } else {
            en.sleepTimer = Math.max(en.sleepTimer ?? 0, 3.0);
          }
          if (prefsRef.current.showDamageNumbers) {
            sim.dmgPops.push({ id: sim.nextId++, wx: en.x, wy: en.y + 2.0, wz: en.z, text: en.isBoss ? '💤减速' : '💤沉睡', color: '#c5b3ff', life: 0.65 });
          }
        } else if (ail === 'freeze') {
          en.slowTimer = Math.max(en.slowTimer ?? 0, 3.2);
          spawnIceCage3D(en, 1.55);
          if (prefsRef.current.showDamageNumbers) {
            sim.dmgPops.push({ id: sim.nextId++, wx: en.x, wy: en.y + 2.0, wz: en.z, text: '❄️冰冻减速', color: '#99e9f2', life: 0.62 });
          }
        } else if (ail === 'weaken') {
          en.vulnerableTimer = Math.max(en.vulnerableTimer ?? 0, 5.2);
          en.slowTimer = Math.max(en.slowTimer ?? 0, 2.4);
          spawnStatusRing3D(en, 0xffa94d, 0.72);
          if (prefsRef.current.showDamageNumbers) {
            sim.dmgPops.push({ id: sim.nextId++, wx: en.x, wy: en.y + 2.0, wz: en.z, text: '🔻破防+28%', color: '#ffa94d', life: 0.64 });
          }
        } else if (ail === 'flinch' || ail === 'confuse') {
          en.slowTimer = Math.max(en.slowTimer ?? 0, 2.0);
          spawnStatusRing3D(en, 0xffd43b, 0.56);
          if (!en.isBoss) {
            applyEnemyKnockback(en, en.x - srcX, en.z - srcZ, 2.2);
          }
        }
      };

      const executeNationalSupportSkill3D = (m: SurvivorSkillMeta) => {
        const tv = pickTypeVfx(m.pokemonType);
        const nearbyEnemies = sim.enemies.filter((en) => en.hp > 0 && Math.hypot(en.x - sim.px, en.z - sim.pz) < 20);
        const missingHp = Math.max(0, Math.round(sim.maxHp - sim.hp));
        const injuredFollowers = sim.followers.filter((fl) => !fl.fainted && fl.hp < fl.maxHp);

        if (m.behavior === 'team_heal') {
          if (missingHp <= 0 && injuredFollowers.length === 0 && nearbyEnemies.length === 0) return;
          f.casts += 1;
          f.castAnim = 0.28;
          const pct = m.healPct ?? 0.12;
          const pHeal = Math.min(missingHp, Math.max(5, Math.round(sim.maxHp * pct * 0.65)));
          if (pHeal > 0) sim.hp = Math.min(sim.maxHp, sim.hp + pHeal);
          for (const fl of injuredFollowers) {
            fl.hp = Math.min(fl.maxHp, fl.hp + Math.max(6, Math.round(fl.maxHp * pct)));
            spawnSupportLink3D(f.x, f.y + 0.9, f.z, fl.x, fl.y + 0.9, fl.z, m.hex, 0.44);
            spawnPixelParticles(fl.x, fl.y + 0.5, fl.z, vfxAtlas.healPlus, 3, 1.8, 0.55, 3.4, 3.8);
          }
          sim.regenTimer = Math.max(sim.regenTimer ?? 0, 4.5);
          spawnAuraColumn3D(sim.px, sim.py, sim.pz, m.hex, 1.55, 4.8, 0.6);
          spawnGroundDecalWave(sim.px, sim.py, sim.pz, vfxAtlas.healCircleDecal, 5.4, 0.48);
          spawnGlowFlash(sim.px, sim.py, sim.pz, m.hex, 4.2, 0.38);
          spawnPixelParticles(sim.px, sim.py + 0.6, sim.pz, vfxAtlas.healPlus, 5, 2.2, 0.64, 4.2, 3.6);
          if (prefsRef.current.showDamageNumbers) {
            sim.dmgPops.push({ id: sim.nextId++, wx: sim.px, wy: sim.py + 2.5, wz: sim.pz, text: `🌿${m.name} 回复`, color: '#69db7c', life: 0.76 });
          }
          sound.play('happy');
          return;
        }
        if (m.behavior === 'team_atk_buff') {
          if (nearbyEnemies.length === 0) return;
          f.casts += 1;
          f.castAnim = 0.28;
          sim.atkBuffTimer = Math.max(sim.atkBuffTimer ?? 0, 5.4);
          spawnAuraColumn3D(f.x, f.y, f.z, m.hex, 1.45, 4.6, 0.56);
          spawnOrbitBlades3D(f.x, f.y, f.z, m.hex, 4, 1.55, 0.66);
          spawnVortex3D(f.x, f.y, f.z, m.hex, 2.0, 3.0, 0.52, -1);
          spawnGroundDecalWave(f.x, f.y, f.z, tv.decal, 4.8, 0.44);
          spawnGlowFlash(f.x, f.y, f.z, m.hex, 3.8, 0.36);
          spawnPixelParticles(f.x, f.y + 0.7, f.z, tv.particle, 8, 4.8, 0.7, 4.2, 6.5);
          if (prefsRef.current.showDamageNumbers) {
            sim.dmgPops.push({ id: sim.nextId++, wx: f.x, wy: f.y + 2.4, wz: f.z, text: `⚔️${m.name} 攻↑`, color: m.color, life: 0.76 });
          }
          sound.play('levelup');
          return;
        }
        if (m.behavior === 'team_speed_buff') {
          if (nearbyEnemies.length === 0 && (sim.tailwindTimer ?? 0) > 1.0) return;
          f.casts += 1;
          f.castAnim = 0.28;
          sim.tailwindTimer = Math.max(sim.tailwindTimer ?? 0, 5.2);
          spawnAuraColumn3D(sim.px, sim.py, sim.pz, m.hex, 1.65, 4.6, 0.56);
          spawnVortex3D(sim.px, sim.py, sim.pz, m.hex, 2.35, 3.6, 0.58, 1);
          spawnGroundDecalWave(sim.px, sim.py, sim.pz, vfxAtlas.waterWaveDecal, 5.6, 0.46);
          spawnGlowFlash(sim.px, sim.py, sim.pz, m.hex, 4.0, 0.36);
          spawnPixelParticles(sim.px, sim.py + 0.6, sim.pz, vfxAtlas.starGlint, 8, 5.4, 0.68, 4.0, 6.0);
          if (prefsRef.current.showDamageNumbers) {
            sim.dmgPops.push({ id: sim.nextId++, wx: sim.px, wy: sim.py + 2.5, wz: sim.pz, text: `💨${m.name} 速↑`, color: m.color, life: 0.76 });
          }
          sound.play('confirm');
          return;
        }
        if (m.behavior === 'team_def_screen') {
          if (nearbyEnemies.length === 0 && missingHp <= 0) return;
          f.casts += 1;
          f.castAnim = 0.28;
          sim.screenTimer = Math.max(sim.screenTimer ?? 0, 5.8);
          for (const fl of sim.followers) {
            if (!fl.fainted) {
              fl.shieldTimer = Math.max(fl.shieldTimer ?? 0, 4.2);
              if (fl.id !== f.id) {
                spawnSupportLink3D(f.x, f.y + 0.9, f.z, fl.x, fl.y + 0.9, fl.z, m.hex, 0.42);
              }
            }
          }
          for (let pi = sim.projectiles.length - 1; pi >= 0; pi--) {
            const pr = sim.projectiles[pi];
            if (pr.fromEnemy && Math.hypot(pr.x - sim.px, pr.z - sim.pz) < 5.5) {
              scene.remove(pr.sprite);
              scene.remove(pr.glow);
              if (pr.tail) { scene.remove(pr.tail); (pr.tail.material as THREE.Material).dispose(); }
              sim.projectiles.splice(pi, 1);
            }
          }
          spawnGroundDecalWave(sim.px, sim.py, sim.pz, vfxAtlas.arcaneRingDecal, 5.8, 0.48);
          spawnShieldDome3D(sim.px, sim.py, sim.pz, m.hex, 2.9, 0.72);
          spawnGlowFlash(sim.px, sim.py, sim.pz, m.hex, 4.5, 0.4);
          if (prefsRef.current.showDamageNumbers) {
            sim.dmgPops.push({ id: sim.nextId++, wx: sim.px, wy: sim.py + 2.5, wz: sim.pz, text: `🛡️${m.name} 减伤`, color: m.color, life: 0.76 });
          }
          sound.play('confirm');
          return;
        }
        if (m.behavior === 'taunt_guard') {
          const nearF = sim.enemies.filter((en) => en.hp > 0 && Math.hypot(en.x - f.x, en.z - f.z) < 11.5);
          if (nearF.length === 0) return;
          f.casts += 1;
          f.castAnim = 0.28;
          f.shieldTimer = Math.max(f.shieldTimer ?? 0, 4.5);
          f.invuln = Math.max(f.invuln, 1.0);
          f.hp = Math.min(f.maxHp, f.hp + Math.max(6, Math.round(f.maxHp * 0.14)));
          for (const en of nearF) {
            en.aggroed = true;
            en.forcedTargetId = f.id;
            en.forcedTargetTimer = 4.2;
          }
          spawnGroundDecalWave(f.x, f.y, f.z, vfxAtlas.arcaneRingDecal, 6.8, 0.48);
          spawnShieldDome3D(f.x, f.y, f.z, m.hex, 2.1, 0.66);
          spawnAuraColumn3D(f.x, f.y, f.z, m.hex, 1.4, 4.4, 0.56);
          spawnGlowFlash(f.x, f.y, f.z, m.hex, 4.4, 0.38);
          if (prefsRef.current.showDamageNumbers) {
            sim.dmgPops.push({ id: sim.nextId++, wx: f.x, wy: f.y + 2.4, wz: f.z, text: `🎯${m.name} ×${nearF.length}`, color: m.color, life: 0.78 });
          }
          sound.play('confirm');
          return;
        }
        if (m.behavior === 'status_control') {
          const cluster = sim.enemies
            .filter((en) => en.hp > 0 && Math.hypot(en.x - f.x, en.z - f.z) < 8.5)
            .sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z))
            .slice(0, 5);
          if (cluster.length === 0) return;
          f.casts += 1;
          f.castAnim = 0.26;
          spawnGroundDecalWave(f.x, f.y, f.z, tv.decal, 7.6, 0.46);
          spawnGlowFlash(f.x, f.y, f.z, m.hex, 4.2, 0.36);
          for (const en of cluster) {
            applyEnemyAilment3D(en, m.ailment ?? 'weaken', 100, f.x, f.z);
            spawnStatusRing3D(en, m.hex, 0.7);
            spawnPixelParticles(
              en.x,
              en.y + 0.8,
              en.z,
              m.ailment === 'sleep' ? vfxAtlas.sleepZzz : tv.particle,
              4,
              m.ailment === 'sleep' ? 2.2 : 3.2,
              0.66,
              3.0,
              m.ailment === 'sleep' ? 2.8 : 7.0,
            );
          }
          sound.play(tv.sfx);
          return;
        }
        if (m.behavior === 'debuff_wave') {
          const affected = sim.enemies.filter((en) => en.hp > 0 && Math.hypot(en.x - f.x, en.z - f.z) < 8.6);
          if (affected.length === 0) return;
          f.casts += 1;
          f.castAnim = 0.26;
          spawnGroundDecalWave(f.x, f.y, f.z, tv.decal, 8.2, 0.46);
          spawnShockwaveTorus3D(f.x, f.y, f.z, m.hex, 7.6, 0.44);
          spawnGlowFlash(f.x, f.y, f.z, m.hex, 4.6, 0.36);
          for (const en of affected) {
            en.vulnerableTimer = Math.max(en.vulnerableTimer ?? 0, 5.5);
            en.slowTimer = Math.max(en.slowTimer ?? 0, 2.8);
            spawnStatusRing3D(en, m.hex, 0.72);
            if (m.ailment) applyEnemyAilment3D(en, m.ailment, 65, f.x, f.z);
          }
          if (prefsRef.current.showDamageNumbers) {
            sim.dmgPops.push({ id: sim.nextId++, wx: f.x, wy: f.y + 2.4, wz: f.z, text: `🔻${m.name} 削弱×${affected.length}`, color: m.color, life: 0.76 });
          }
          sound.play('confirm');
          return;
        }
        // ally_boost (Terrains, Weathers, Room, Ally cheer)
        if (nearbyEnemies.length === 0) return;
        f.casts += 1;
        f.castAnim = 0.28;
        sim.calmMindTimer = Math.max(sim.calmMindTimer ?? 0, 5.0 * skSupportMult);
        sim.helpingHandTimer = Math.max(sim.helpingHandTimer ?? 0, 4.0 * skSupportMult);
        for (const fl of sim.followers) {
          if (fl.id !== f.id && !fl.fainted) {
            fl.cds = fl.cds.map((cd) => cd * 0.62);
            spawnSupportLink3D(f.x, f.y + 0.9, f.z, fl.x, fl.y + 0.9, fl.z, m.hex, 0.44);
            spawnPixelParticles(fl.x, fl.y + 0.6, fl.z, vfxAtlas.starGlint, 3, 2.8, 0.55, 3.2, 5.0);
          }
        }
        spawnGroundDecalWave(sim.px, sim.py, sim.pz, tv.decal, 6.4, 0.5);
        spawnFieldZone3D(sim.px, sim.py, sim.pz, m.hex, 8.8, 2.7, tv.particle);
        spawnAuraColumn3D(sim.px, sim.py, sim.pz, m.hex, 1.65, 4.8, 0.6);
        spawnOrbitBlades3D(f.x, f.y, f.z, m.hex, 4, 1.45, 0.62);
        spawnGlowFlash(sim.px, sim.py, sim.pz, m.hex, 4.8, 0.4);
        if (prefsRef.current.showDamageNumbers) {
          sim.dmgPops.push({ id: sim.nextId++, wx: sim.px, wy: sim.py + 2.55, wz: sim.pz, text: `✨${m.name} 全队增幅`, color: m.color, life: 0.78 });
        }
        sound.play('happy');
      };

      if (!HANDCRAFTED_SKILL_IDS.has(skillId) && meta.category === 'support') {
        const wMove = resolveWeatherSkillForMove3D(meta.id);
        if (wMove) {
          activateBattleWeather3D(wMove, f.name, f.x, f.y, f.z);
          return;
        }
        executeNationalSupportSkill3D(meta);
        return;
      }

      if (targets.length === 0) return;

      // Face primary target & trigger directional cast lunge + real physical dash/leap/melee motion!
      f.facingLeft = targets[0].x < f.x;
      {
        const ldx = targets[0].x - f.x;
        const ldz = targets[0].z - f.z;
        const ld = Math.hypot(ldx, ldz) || 1;
        f.castLungeX = (ldx / ld) * 0.46;
        f.castLungeZ = (ldz / ld) * 0.46;
        const motionKind = resolveMoveCasterMotion3D(meta);
        if (motionKind !== 'none' && ld > 0.6 && ld <= 16.5 && (f.dashTimer ?? 0) <= 0) {
          const clampedD = Math.min(12.5, Math.max(1.4, ld));
          const nx = ldx / ld;
          const nz = ldz / ld;
          const reachD =
            motionKind === 'melee_rush'
              ? Math.max(0.9, clampedD - 1.15)
              : motionKind === 'dash_through'
                ? clampedD + 1.1
                : clampedD;
          const dur =
            motionKind === 'leap_slam'
              ? 0.78
              : motionKind === 'dash_through'
                ? 0.66
                : motionKind === 'spin_roll'
                  ? 0.72
                  : 0.74;
          f.skillMotion = {
            kind: motionKind,
            age: 0,
            duration: dur,
            startX: f.x,
            startZ: f.z,
            targetX: f.x + nx * reachD,
            targetZ: f.z + nz * reachD,
            peakY: motionKind === 'leap_slam' ? Math.min(4.4, 2.6 + clampedD * 0.14) : motionKind === 'dash_through' ? 0.55 : 0.36,
            spinDir: Math.random() < 0.5 ? -1 : 1,
          };
          f.faceX = nx;
          f.faceZ = nz;
        }
      }
      f.castAnim = 0.24;
      f.casts += 1;
      if (
        prefsRef.current.showDamageNumbers &&
        (meta.rawPower >= 100 || salvoBonus) &&
        sim.elapsed - (f.lastCalloutAt ?? -99) >= 3.6
      ) {
        f.lastCalloutAt = sim.elapsed;
        sim.dmgPops.push({
          id: sim.nextId++,
          wx: f.x,
          wy: f.y + 2.38,
          wz: f.z,
          text: `✦ ${meta.name}!`,
          color: meta.color,
          life: 0.85,
        });
      }

      if (!HANDCRAFTED_SKILL_IDS.has(skillId)) {
        const tv = pickTypeVfx(meta.pokemonType, meta.damageClass);
        const charged = tac.castMode === 'charged';
        const beh = meta.behavior;
        const moveSfxStyle = resolveMoveStyleProfile3D(meta);
        const playMoveSfx = () => {
          sound.playSkillSfx({
            skillId: meta.id,
            skillType: meta.pokemonType,
            behavior: meta.behavior,
            audioVariant: moveSfxStyle.audioVariant,
            subStyle: moveSfxStyle.subStyle,
            burstWaves: moveSfxStyle.burstWaves,
            durationSec: 0.92,
            strength: 0.72,
          });
        };

        if (beh === 'sky_strike') {
          const isElecSky = meta.pokemonType === 'electric';
          const desiredHits = isElecSky
            ? Math.max(1, lightningComboCount)
            : Math.min(targets.length, 1 + skExtraCount + (charged ? 1 : 0));
          const strikePool = isElecSky && lightningChainTargets.length > 0 ? lightningChainTargets : targets;
          for (let i = 0; i < desiredHits; i++) {
            const t = strikePool[i % strikePool.length];
            const prev = i > 0 ? strikePool[(i - 1) % strikePool.length] : undefined;
            const runSkyBeat = () => {
              if (t.hp <= 0) return;
              const tAirY = getEnemyAirY(t);
              if (meta.pokemonType === 'electric' || meta.pokemonType === 'flying' || meta.pokemonType === 'stellar') {
                spawnLightningBolt3D(t.x, tAirY, t.z, meta.hex);
                if (prev && prev !== t) {
                  spawnChainArc3D(prev.x, getEnemyAirY(prev) + 1.1, prev.z, t.x, tAirY + 1.1, t.z, meta.hex, 0.24);
                }
                const hitDmg = i >= strikePool.length ? Math.max(1, Math.round(dmg * 0.65)) : dmg;
                damageEnemy3D(t, hitDmg, meta.color, f.id);
                applyEnemyAilment3D(t, meta.ailment, meta.ailmentChance ?? 25, t.x, t.z);
                if (i > 0) sound.play(tv.sfx);
              } else if (meta.pokemonType === 'rock' || meta.pokemonType === 'ground' || meta.pokemonType === 'ice') {
                spawnGroundPillar3D(t.x, t.y, t.z, meta.hex, 0.66, 3.2, 0.48);
                spawnGroundDecalWave(t.x, t.y, t.z, tv.decal, 3.0, 0.38);
                spawnVfxLight3D(t.x, t.y, t.z, meta.hex, 2.2, 13, 0.3);
                spawnPixelParticles(t.x, tAirY + 0.6, t.z, tv.particle, 6, 4.8, 0.74, 4.2, 11);
                damageEnemy3D(t, dmg, meta.color, f.id);
                applyEnemyAilment3D(t, meta.ailment, meta.ailmentChance ?? 25, t.x, t.z);
                if (i > 0) sound.play(tv.sfx);
              } else {
                // Launch plummeting meteor first, then sync blast, shockwave, lighting & damage to touchdown!
                const tx = t.x;
                const ty = tAirY;
                const tz = t.z;
                spawnSkyMeteor3D(tx, ty, tz, meta.hex, tv.frames, charged ? 3.0 : 2.4, 0.25);
                scheduleCombatBeat(0.24, () => {
                  spawnSpriteBurst(tx, ty + 1.3, tz, vfxAtlas.explosionBurst, charged ? 3.0 : 2.3, 0.34, 0.45);
                  spawnShockwaveTorus3D(tx, ty, tz, meta.hex, charged ? 3.6 : 2.9, 0.34);
                  spawnGroundDecalWave(tx, t.y, tz, tv.decal, 3.1, 0.4);
                  spawnGlowFlash(tx, ty, tz, meta.hex, 2.8, 0.3);
                  spawnVfxLight3D(tx, ty, tz, meta.hex, 3.0, 16, 0.34);
                  spawnPixelParticles(tx, ty + 0.6, tz, tv.particle, 6, 4.8, 0.74, 3.8, 10);
                  if (t.hp > 0) {
                    damageEnemy3D(t, dmg, meta.color, f.id);
                    applyEnemyAilment3D(t, meta.ailment, meta.ailmentChance ?? 25, tx, tz);
                  }
                  for (const en of sim.enemies) {
                    if (en !== t && en.hp > 0 && Math.hypot(en.x - tx, en.z - tz) < 2.6) {
                      damageEnemy3D(en, Math.round(dmg * 0.55), meta.color, f.id);
                    }
                  }
                  sound.play(tv.sfx);
                });
              }
            };
            if (i === 0) runSkyBeat();
            else scheduleCombatBeat(i * 0.09, runSkyBeat);
          }
          playMoveSfx();
          return;
        }
        if (beh === 'nova_ring' || beh === 'orbit_guard') {
          const rad = (beh === 'orbit_guard' ? 4.8 : 5.6 + skLv * 0.35) * skAreaMult * (charged ? 1.22 : 1.0);
          spawnGroundDecalWave(f.x, f.y, f.z, tv.decal, rad, 0.46);
          spawnShockwaveTorus3D(f.x, f.y, f.z, meta.hex, rad, 0.44);
          if (
            meta.pokemonType === 'ice' ||
            meta.pokemonType === 'water' ||
            meta.pokemonType === 'flying' ||
            meta.pokemonType === 'dragon' ||
            meta.pokemonType === 'psychic'
          ) {
            spawnVortex3D(f.x, f.y, f.z, meta.hex, rad * 0.68, 3.4, 0.56, 1);
          } else {
            spawnGroundDecalWave(f.x, f.y + 0.08, f.z, tv.decal, rad * 0.68, 0.34);
          }
          spawnGlowFlash(f.x, f.y, f.z, meta.hex, rad * 0.65, 0.36);
          spawnPixelParticles(f.x, f.y + 0.5, f.z, tv.particle, 9, 5.4, 0.74, 4.0, 10.5);
          for (const en of sim.enemies) {
            const d = Math.hypot(en.x - f.x, en.z - f.z);
            if (d < rad && en.hp > 0) {
              damageEnemy3D(en, dmg, meta.color, f.id);
              applyEnemyAilment3D(en, meta.ailment, meta.ailmentChance ?? 25, f.x, f.z);
              if (!en.isBoss && d > 0.1) {
                applyEnemyKnockback(en, en.x - f.x, en.z - f.z, 2.1);
              }
            }
          }
          if (beh === 'orbit_guard') {
            spawnSlashArc3D(f.x, f.y, f.z, Math.atan2(targets[0].x - f.x, targets[0].z - f.z), meta.hex, 2.45, 0.16, 1, 0.28);
            spawnSlashArc3D(f.x, f.y + 0.18, f.z, Math.atan2(targets[0].x - f.x, targets[0].z - f.z) + Math.PI, meta.hex, 2.2, -0.16, -1, 0.28);
            const orbBlades = 4 + skExtraCount;
            for (let k = 0; k < orbBlades; k++) {
              const a = (k * Math.PI * 2) / orbBlades + sim.elapsed * 2.5;
              spawnSkillProjectile3D({
                x: f.x, y: f.y + 1.0, z: f.z,
                vx: Math.cos(a) * 14.5, vz: Math.sin(a) * 14.5,
                spiralRate: 2.35,
                dmg: Math.max(4, Math.round(dmg * 0.55)),
                radius: 0.52, pierce: 3, life: 0.88,
                colorHex: meta.hex, scale: 1.25, frames: tv.frames,
                ownerId: f.id, skillId,
                ailment: meta.ailment, ailmentChance: meta.ailmentChance,
              });
            }
          }
          playMoveSfx();
          return;
        }
        if (beh === 'dash_strike') {
          const t = targets[0];
          const distT = Math.hypot(t.x - f.x, t.z - f.z);
          const isHeavyDash = meta.rawPower >= 90;
          if (isHeavyDash && f.castLungeX !== undefined && f.castLungeZ !== undefined) {
            f.castLungeX *= 1.85;
            f.castLungeZ *= 1.85;
          }
          spawnAfterimageTrail3D(f, t.x, t.z, meta.hex, isHeavyDash ? 4 : 3);
          if (distT < 4.8) {
            const slashYaw = Math.atan2(t.x - f.x, t.z - f.z);
            spawnSlashArc3D(t.x, t.y, t.z, slashYaw, meta.hex, isHeavyDash ? 2.3 : 1.95, 0.3, 1, 0.24);
            if (isHeavyDash) {
              // 2-beat X-Cross double anime slash + flash burst for heavy rush moves (Outrage / Flare Blitz / Wild Charge!)
              scheduleCombatBeat(0.07, () => {
                if (t.hp > 0) {
                  spawnSlashArc3D(t.x, t.y + 0.18, t.z, slashYaw, 0xffe066, 2.2, -0.3, -1, 0.24);
                  spawnCritStar3D(t.x, t.y, t.z, meta.hex, 2.1, 0.22);
                }
              });
              spawnVfxLight3D(t.x, t.y, t.z, meta.hex, 2.6, 13, 0.28);
            }
            spawnSpriteBurst(
              t.x,
              t.y + 1.0,
              t.z,
              meta.pokemonType === 'fighting' ? vfxAtlas.fightingFist : vfxAtlas.slashSpark,
              2.2,
              0.28,
              0.35,
            );
            if (meta.pokemonType === 'rock' || meta.pokemonType === 'ground' || meta.pokemonType === 'ice') {
              spawnGroundPillar3D(t.x, t.y, t.z, meta.hex, 0.56, 2.6, 0.42);
            }
            spawnGroundDecalWave(t.x, t.y, t.z, tv.decal, 2.6, 0.32);
            spawnPixelParticles(t.x, t.y + 0.6, t.z, tv.particle, 6, 4.6, 0.68, 3.2, 9.5);
            damageEnemy3D(t, dmg, meta.color, f.id);
            applyEnemyAilment3D(t, meta.ailment, meta.ailmentChance ?? 25, f.x, f.z);
            if (!t.isBoss && distT > 0.1) {
              applyEnemyKnockback(t, t.x - f.x, t.z - f.z, 2.4);
            }
          } else {
            const a = Math.atan2(t.z - f.z, t.x - f.x);
            const spd = meta.priority > 0 ? 25.0 : 20.5;
            spawnSkillProjectile3D({
              x: f.x, y: f.y + 1.05, z: f.z,
              vx: Math.cos(a) * spd, vz: Math.sin(a) * spd,
              dmg, radius: 0.65, pierce: meta.rawPower >= 100 ? 3 : 2, life: 1.1,
              colorHex: meta.hex, scale: meta.rawPower >= 100 ? 1.85 : 1.48, frames: tv.frames,
              ownerId: f.id, skillId, knockback: 2.2,
              ailment: meta.ailment, ailmentChance: meta.ailmentChance,
              lifestealPct: meta.drainPct,
            });
          }
          playMoveSfx();
          return;
        }
        if (beh === 'multi_hit_burst' || beh === 'fan_cone') {
          const t0 = targets[0];
          const baseAng = Math.atan2(t0.z - f.z, t0.x - f.x);
          const shots =
            (beh === 'multi_hit_burst' ? Math.min(5, Math.max(2, meta.hitCount ?? 3)) : charged ? 5 : 3) +
            skExtraCount;
          const spread = beh === 'multi_hit_burst' ? 0.1 : 0.22;
          const perShotDmg = Math.max(4, Math.round(dmg / (shots * 0.52)));
          for (let k = 0; k < shots; k++) {
            const a = baseAng + (k - (shots - 1) / 2) * spread;
            const fireOne = () => {
              if (f.fainted) return;
              const liveAng =
                beh === 'multi_hit_burst' && t0.hp > 0
                  ? Math.atan2(t0.z - f.z, t0.x - f.x) + (k - (shots - 1) / 2) * 0.06
                  : a;
              spawnSkillProjectile3D({
                x: f.x, y: f.y + 1.02, z: f.z,
                vx: Math.cos(liveAng) * 18.4, vz: Math.sin(liveAng) * 18.4,
                dmg: perShotDmg, radius: 0.5, pierce: 2, life: 1.25,
                colorHex: meta.hex, scale: 1.32, frames: tv.frames,
                ownerId: f.id, skillId,
                ailment: meta.ailment, ailmentChance: meta.ailmentChance,
                lifestealPct: meta.drainPct,
              });
              if (k > 0) f.castAnim = Math.max(f.castAnim, 0.12);
            };
            if (beh === 'multi_hit_burst' && k > 0) {
              scheduleCombatBeat(k * 0.072, fireOne);
            } else {
              fireOne();
            }
          }
          spawnGlowFlash(f.x, f.y, f.z, meta.hex, 1.8, 0.22);
          playMoveSfx();
          return;
        }
        // piercing_beam / drain_siphon / splash_bomb / homing_orb
        const isBeam = beh === 'piercing_beam';
        const isUltBeam = isBeam && meta.rawPower >= 110;
        const isBomb = beh === 'splash_bomb';
        const isDrain = beh === 'drain_siphon';
        const count = Math.min(targets.length, 1 + skExtraCount);
        for (let i = 0; i < count; i++) {
          const t = targets[i];
          const dx = t.x - f.x;
          const dy = t.y - f.y;
          const dz = t.z - f.z;
          const spd = isBeam ? 23.0 : isBomb ? 15.0 : 19.2;
          const sc = (isBeam ? 2.2 : isBomb ? 1.8 : 1.48) * (charged ? 1.24 : 1.0);
          const launchShot = () => {
            if (f.fainted) return;
            const ldx = t.hp > 0 ? t.x - f.x : dx;
            const ldy = t.hp > 0 ? (getEnemyAirY(t) + 0.75) - (followerAirY + 1.05) : dy;
            const ldz = t.hp > 0 ? t.z - f.z : dz;
            const ld3 = Math.hypot(ldx, ldy, ldz) || 1;
            if (isBeam) {
              const beamLen = Math.max(8, Math.min(20, ld3 + 4.5));
              spawnCastHalo3D(f.x, followerAirY, f.z, ldx, ldz, meta.hex, charged || isUltBeam ? 1.45 : 1.12, 0.3);
              spawnBeam3D(
                f.x,
                followerAirY + 1.05,
                f.z,
                f.x + (ldx / ld3) * beamLen,
                followerAirY + 1.05 + (ldy / ld3) * beamLen,
                f.z + (ldz / ld3) * beamLen,
                meta.hex,
                charged || isUltBeam ? 0.45 : 0.32,
                isUltBeam ? 0.4 : 0.36,
              );
              if (isUltBeam) {
                triggerFovPunch(-2.1);
                sound.play('beam');
              }
            }
            const lobGravity = isBomb ? 15.0 : undefined;
            const lobVy = isBomb ? Math.min(8.2, 4.0 + Math.hypot(ldx, ldz) * 0.28) : (ldy / ld3) * spd;
            const projVx = (ldx / ld3) * spd;
            const projVz = (ldz / ld3) * spd;
            const isHomingOrb = !isBeam && !isBomb;
            if (isBomb && lobGravity) {
              spawnLobLandingReticle3D(f.x, followerAirY + 1.05, f.z, projVx, lobVy, projVz, lobGravity, 2.6, meta.hex);
            }
            spawnSkillProjectile3D({
              x: f.x, y: followerAirY + 1.05, z: f.z,
              vx: projVx, vy: lobVy, vz: projVz,
              gravity: lobGravity,
              homing: isHomingOrb,
              homingTurnRate: isDrain ? 4.4 : 3.6,
              dmg, radius: sc * 0.42,
              pierce: isBeam ? 6 : isDrain ? 3 : 2,
              life: 1.45, colorHex: meta.hex, scale: sc, frames: tv.frames,
              ownerId: f.id, skillId,
              splashRadius: isBomb ? 2.6 : undefined,
              lifestealPct: isDrain ? (meta.drainPct ?? 0.28) : meta.drainPct,
              knockback: isBeam ? 2.2 : isBomb ? 1.8 : undefined,
              ailment: meta.ailment, ailmentChance: meta.ailmentChance,
            });
          };
          if (isUltBeam) {
            spawnChargeSphere3D(f, dx, dz, meta.hex, charged ? 0.85 : 0.68, 0.15);
            scheduleCombatBeat(0.14, launchShot);
          } else {
            launchShot();
          }
        }
        spawnGlowFlash(f.x, f.y, f.z, meta.hex, 1.7, 0.22);
        if (!isUltBeam) sound.play(isBeam ? 'beam' : tv.sfx);
        return;
      }

      if (skillId === 'thunderbolt') {
        // Level-up unlocks progressively more chain-lightning combo jumps (`Lv.1→1, Lv.2→2, Lv.4→3, Lv.6→4, Lv.8→5` + multishot)!
        const totalCombos = Math.max(1, lightningComboCount);
        const strikePool = lightningChainTargets.length > 0 ? lightningChainTargets : targets;
        for (let i = 0; i < totalCombos; i++) {
          const t = strikePool[i % strikePool.length];
          const prev = i > 0 ? strikePool[(i - 1) % strikePool.length] : undefined;
          const runBolt = () => {
            if (t.hp <= 0) return;
            const tAirY = getEnemyAirY(t);
            spawnLightningBolt3D(t.x, tAirY, t.z, meta.hex);
            if (prev && prev !== t) {
              spawnChainArc3D(prev.x, getEnemyAirY(prev) + 1.1, prev.z, t.x, tAirY + 1.1, t.z, meta.hex, 0.26);
            }
            const hitDmg = i >= strikePool.length ? Math.max(1, Math.round(dmg * 0.65)) : dmg;
            damageEnemy3D(t, hitDmg, meta.color, f.id);
            if (i > 0) sound.play('thunder');
          };
          if (i === 0) runBolt();
          else scheduleCombatBeat(i * 0.095, runBolt);
        }
        sound.play('thunder');
      } else if (skillId === 'water_pulse') {
        const rad = (5.6 + skLv * 0.45) * skAreaMult * (tac.castMode === 'charged' ? 1.25 : 1.0);
        spawnGroundDecalWave(f.x, f.y, f.z, vfxAtlas.waterWaveDecal, rad, 0.46);
        spawnShockwaveTorus3D(f.x, f.y, f.z, 0x4dabf7, rad, 0.44);
        scheduleCombatBeat(0.095, () => {
          spawnShockwaveTorus3D(f.x, f.y + 0.25, f.z, 0xa5d8ff, rad * 0.88, 0.38);
          spawnGroundDecalWave(f.x, f.y + 0.06, f.z, vfxAtlas.waterWaveDecal, rad * 0.86, 0.36);
        });
        spawnVortex3D(f.x, f.y, f.z, 0x339af0, rad * 0.68, 3.2, 0.54, -1);
        spawnGlowFlash(f.x, f.y, f.z, 0x339af0, rad * 0.68, 0.38);
        spawnVfxLight3D(f.x, f.y, f.z, 0x339af0, 2.7, 15, 0.36);
        spawnPixelParticles(f.x, f.y, f.z, vfxAtlas.waterDrop, 10, 6.2, 0.82, 4.8, 12.5);
        for (const en of sim.enemies) {
          const d = Math.hypot(en.x - f.x, en.z - f.z);
          if (d < rad && en.hp > 0) {
            damageEnemy3D(en, dmg, meta.color, f.id);
            if (!en.isBoss && d > 0.1) {
              applyEnemyKnockback(en, en.x - f.x, en.z - f.z, 2.6);
            }
          }
        }
        sound.play('water');
      } else if (skillId === 'shadow_star') {
        const rays = 6 + skExtraCount * 2;
        const sc = tac.castMode === 'charged' ? 1.85 : 1.45;
        const baseSpin = sim.elapsed;
        spawnGroundDecalWave(f.x, f.y, f.z, vfxAtlas.arcaneRingDecal, 2.8, 0.36);
        spawnShockwaveTorus3D(f.x, f.y, f.z, meta.hex, 3.6, 0.36);
        const halfN = Math.max(3, Math.ceil(rays / 2));
        const fireRing = (waveIdx: number) => {
          if (f.fainted) return;
          const phaseOff = waveIdx === 0 ? 0 : Math.PI / halfN;
          for (let i = 0; i < halfN; i++) {
            const a = (i * Math.PI * 2) / halfN + baseSpin + phaseOff;
            spawnSkillProjectile3D({
              x: f.x,
              y: f.y + 1.05,
              z: f.z,
              vx: Math.cos(a) * (waveIdx === 0 ? 14.4 : 15.6),
              vz: Math.sin(a) * (waveIdx === 0 ? 14.4 : 15.6),
              spiralRate: waveIdx === 0 ? 1.55 : -1.55,
              dmg,
              radius: tac.castMode === 'charged' ? 0.72 : 0.56,
              pierce: 3,
              life: 1.25,
              colorHex: meta.hex,
              scale: sc,
              frames: vfxAtlas.shadowStar,
              ownerId: f.id,
              skillId: 'shadow_star',
            });
          }
        };
        fireRing(0);
        scheduleCombatBeat(0.095, () => fireRing(1));
        sound.play('psychic');
      } else if (skillId === 'earthquake') {
        const rad = (6.2 + skLv * 0.45) * skAreaMult * (tac.castMode === 'charged' ? 1.25 : 1.0);
        const eqX = f.x;
        const eqY = f.y;
        const eqZ = f.z;
        const baseRot = sim.elapsed * 0.7;
        spawnGroundDecalWave(eqX, eqY, eqZ, vfxAtlas.groundCraterDecal, rad, 0.56);
        spawnHazardPool3D(eqX, eqY, eqZ, vfxAtlas.groundCraterDecal, 0xb07d3b, rad * 0.84, 2.6, vfxAtlas.koPuff);
        spawnShockwaveTorus3D(eqX, eqY + 0.22, eqZ, 0xf59f00, rad * 0.64, 0.36);
        // Stage 1 (0ms): Inner 4-pillar seismic eruption!
        for (let k = 0; k < 4; k++) {
          const pa = (k * Math.PI) / 2 + baseRot;
          const px = eqX + Math.cos(pa) * Math.min(rad * 0.42, 2.8);
          const pz = eqZ + Math.sin(pa) * Math.min(rad * 0.42, 2.8);
          spawnGroundPillar3D(px, getTerrainHeight3D(px, pz), pz, 0xb07d3b, 0.58, 2.5, 0.46);
        }
        // Stage 2 (110ms): Outward-propagating outer 6-pillar seismic shockwave!
        scheduleCombatBeat(0.11, () => {
          spawnShockwaveTorus3D(eqX, eqY, eqZ, meta.hex, rad, 0.48);
          spawnVfxLight3D(eqX, eqY, eqZ, 0xd9822b, 3.0, 18, 0.36);
          for (let k = 0; k < 6; k++) {
            const pa = (k * Math.PI) / 3 + baseRot + 0.35;
            const px = eqX + Math.cos(pa) * Math.min(rad * 0.78, 5.2);
            const pz = eqZ + Math.sin(pa) * Math.min(rad * 0.78, 5.2);
            spawnGroundPillar3D(px, getTerrainHeight3D(px, pz), pz, 0xd9822b, 0.68, 3.15, 0.5);
          }
          spawnPixelParticles(eqX, eqY + 0.4, eqZ, vfxAtlas.koPuff, 8, 7.6, 0.9, 5.0, 13.5);
        });
        spawnGlowFlash(eqX, eqY, eqZ, meta.hex, rad * 0.65, 0.4);
        spawnPixelParticles(eqX, eqY + 0.35, eqZ, vfxAtlas.koPuff, 10, 6.4, 0.84, 5.2, 14.0);
        if (prefsRef.current.screenShake) {
          shakeRef.current = Math.max(shakeRef.current, 0.16);
          triggerFovPunch(2.2);
        }
        for (const en of sim.enemies) {
          const d = Math.hypot(en.x - f.x, en.z - f.z);
          if (d < rad && en.hp > 0) {
            damageEnemy3D(en, dmg, meta.color, f.id);
            if (!en.isBoss && d > 0.1) {
              applyEnemyKnockback(en, en.x - f.x, en.z - f.z, 3.1);
            }
          }
        }
        sound.play('quake');
      } else if (skillId === 'sacred_fire') {
        const count = Math.min(targets.length, 1 + skExtraCount);
        for (let i = 0; i < count; i++) {
          const t = targets[i];
          const runFlame = () => {
            const tx = t.x;
            const ty = t.y;
            const tz = t.z;
            spawnSkyMeteor3D(tx, ty, tz, 0xff6b2b, vfxAtlas.fireball, 2.9, 0.25);
            scheduleCombatBeat(0.24, () => {
              spawnAuraColumn3D(tx, ty, tz, 0xff5924, 1.45, 5.2, 0.54);
              spawnShockwaveTorus3D(tx, ty, tz, 0xff922b, 3.5, 0.4);
              spawnSpriteBurst(tx, ty + 1.3, tz, vfxAtlas.explosionBurst, 3.2, 0.36, 0.45);
              spawnGroundDecalWave(tx, ty, tz, vfxAtlas.fireBlastDecal, 3.6, 0.46);
              spawnHazardPool3D(tx, ty, tz, vfxAtlas.fireBlastDecal, 0xff5924, 3.1, 2.6, vfxAtlas.emberPuff);
              spawnGlowFlash(tx, ty, tz, 0xff922b, 3.8, 0.42);
              spawnVfxLight3D(tx, ty, tz, 0xff6b2b, 3.4, 18, 0.38);
              spawnPixelParticles(tx, ty + 0.6, tz, vfxAtlas.emberPuff, 11, 5.8, 0.84, 5.0, 9.0);
              for (const en of sim.enemies) {
                if (en.hp > 0 && Math.hypot(en.x - tx, en.z - tz) < 3.4) {
                  damageEnemy3D(en, en === t ? dmg : Math.round(dmg * 0.62), meta.color, f.id);
                }
              }
              sound.play('fireball');
            });
          };
          if (i === 0) runFlame();
          else scheduleCombatBeat(i * 0.1, runFlame);
        }
        sound.play('fireball');
      } else if (skillId === 'dark_ruin') {
        const t = targets[0];
        const baseAng = Math.atan2(t.z - f.z, t.x - f.x);
        const darkYaw = Math.atan2(t.x - f.x, t.z - f.z);
        const rays = 3 + skExtraCount;
        const sc = 1.9 * (tac.castMode === 'charged' ? 1.25 : 1.0);
        spawnCastHalo3D(f.x, f.y, f.z, Math.cos(baseAng), Math.sin(baseAng), 0x7950f2, 1.25, 0.28);
        spawnVortex3D(f.x, f.y, f.z, 0x5f3dc4, 2.35, 3.0, 0.44, -1);
        spawnVfxLight3D(f.x, f.y, f.z, 0x7950f2, 2.8, 15, 0.34);
        if (Math.hypot(t.x - f.x, t.z - f.z) < 8.0) {
          // Twin crossed obsidian shadow claws ripping through the primary target!
          spawnSlashArc3D(t.x, t.y, t.z, darkYaw, 0x7950f2, 2.35, 0.34, 1, 0.24);
          scheduleCombatBeat(0.075, () => {
            if (t.hp > 0) {
              spawnSlashArc3D(t.x, t.y + 0.2, t.z, darkYaw, 0xe599f7, 2.15, -0.34, -1, 0.24);
            }
          });
        }
        for (let i = 0; i < rays; i++) {
          const offset = (i - (rays - 1) / 2) * 0.24;
          const a = baseAng + offset;
          spawnSkillProjectile3D({
            x: f.x,
            y: f.y + 1.05,
            z: f.z,
            vx: Math.cos(a) * 16.8,
            vz: Math.sin(a) * 16.8,
            dmg,
            radius: sc * 0.42,
            pierce: 4,
            life: 1.35,
            colorHex: meta.hex,
            scale: sc,
            frames: vfxAtlas.shadowStar,
            ownerId: f.id,
            skillId,
          });
        }
        spawnGlowFlash(f.x, f.y, f.z, meta.hex, 2.4, 0.26);
        sound.play('slash');
      } else if (skillId === 'psychic_nova') {
        const t = targets[0];
        const baseAng = Math.atan2(t.z - f.z, t.x - f.x);
        const rays = 4 + skExtraCount;
        const sc = 1.65 * (tac.castMode === 'charged' ? 1.25 : 1.0);
        spawnCastHalo3D(f.x, f.y, f.z, Math.cos(baseAng), Math.sin(baseAng), 0xf06595, 1.35, 0.3);
        spawnShockwaveTorus3D(f.x, f.y, f.z, 0xf06595, 4.4, 0.38);
        spawnVfxLight3D(f.x, f.y, f.z, 0xf06595, 2.8, 15, 0.34);
        const halfRays = Math.max(2, Math.ceil(rays / 2));
        const emitPsiWave = (waveIdx: number) => {
          if (f.fainted) return;
          const waveShift = waveIdx === 0 ? 0 : 0.11;
          for (let i = 0; i < halfRays; i++) {
            const offset = (i - (halfRays - 1) / 2) * 0.26 + waveShift;
            const a = baseAng + offset;
            spawnSkillProjectile3D({
              x: f.x,
              y: f.y + 1.05,
              z: f.z,
              vx: Math.cos(a) * (waveIdx === 0 ? 16.2 : 17.6),
              vz: Math.sin(a) * (waveIdx === 0 ? 16.2 : 17.6),
              dmg,
              radius: sc * 0.42,
              pierce: 4,
              life: 1.35,
              colorHex: meta.hex,
              scale: sc,
              frames: vfxAtlas.psychicRing,
              ownerId: f.id,
              skillId,
            });
          }
        };
        emitPsiWave(0);
        scheduleCombatBeat(0.085, () => emitPsiWave(1));
        spawnGlowFlash(f.x, f.y, f.z, meta.hex, 2.2, 0.26);
        sound.play('psychic');
      } else if (skillId === 'moonblast') {
        const moonCount = Math.min(targets.length, 1 + skExtraCount);
        spawnAuraColumn3D(f.x, f.y, f.z, 0xffdeeb, 1.2, 4.4, 0.42);
        spawnVfxLight3D(f.x, f.y, f.z, 0xff85c0, 2.8, 15, 0.34);
        for (let mi = 0; mi < moonCount; mi++) {
          const t = targets[mi];
          const dx = t.x - f.x;
          const dy = t.y - f.y;
          const dz = t.z - f.z;
          const d3 = Math.hypot(dx, dy, dz) || 1;
          if (mi === 0) spawnCastHalo3D(f.x, f.y, f.z, dx, dz, 0xff85c0, 1.35, 0.3);
          spawnSkillProjectile3D({
            x: f.x,
            y: f.y + 1.15,
            z: f.z,
            vx: (dx / d3) * 15.5,
            vy: (dy / d3) * 15.5,
            vz: (dz / d3) * 15.5,
            homing: true,
            homingTurnRate: 3.6,
            dmg,
            radius: 1.05,
            pierce: 2,
            life: 1.45,
            colorHex: meta.hex,
            scale: 2.15,
            frames: vfxAtlas.fairyHeart,
            ownerId: f.id,
            skillId,
            splashRadius: 2.2,
          });
        }
        if (sim.hp < sim.maxHp) {
          sim.hp = Math.min(sim.maxHp, sim.hp + Math.max(1, Math.round(sim.maxHp * 0.012)));
        }
        const lowestAlly = sim.followers
          .filter((fl) => !fl.fainted && fl.hp < fl.maxHp)
          .sort((a, b) => a.hp / Math.max(1, a.maxHp) - b.hp / Math.max(1, b.maxHp))[0];
        if (lowestAlly) {
          lowestAlly.hp = Math.min(lowestAlly.maxHp, lowestAlly.hp + Math.max(3, Math.round(lowestAlly.maxHp * 0.03)));
          spawnSupportLink3D(f.x, f.y + 0.9, f.z, lowestAlly.x, lowestAlly.y + 0.9, lowestAlly.z, 0xff85c0, 0.42);
        }
        spawnGlowFlash(f.x, f.y, f.z, meta.hex, 2.2, 0.28);
        spawnPixelParticles(f.x, f.y + 0.8, f.z, vfxAtlas.heartSpark, 6, 3.4, 0.68, 3.6, 5.0);
        sound.play('fairy');
      } else if (skillId === 'blizzard') {
        const rad = (6.2 + skLv * 0.45) * skAreaMult * (tac.castMode === 'charged' ? 1.25 : 1.0);
        spawnGroundDecalWave(f.x, f.y, f.z, vfxAtlas.iceFrostDecal, rad, 0.54);
        spawnHazardPool3D(f.x, f.y, f.z, vfxAtlas.iceFrostDecal, 0x99e9f2, rad * 0.82, 2.8, vfxAtlas.iceShard);
        spawnVortex3D(f.x, f.y, f.z, 0x99e9f2, rad * 0.72, 3.8, 0.62, 1);
        spawnShockwaveTorus3D(f.x, f.y, f.z, 0x74c0fc, rad, 0.44);
        spawnGlowFlash(f.x, f.y, f.z, 0x99e9f2, rad * 0.72, 0.42);
        spawnVfxLight3D(f.x, f.y, f.z, 0x74c0fc, 3.0, 17, 0.42);
        triggerFovPunch(1.5);
        spawnPixelParticles(f.x, f.y + 0.4, f.z, vfxAtlas.iceShard, 14, 6.8, 0.84, 4.6, 8.5);
        let iceCageBudget = 6;
        for (const en of sim.enemies) {
          const d = Math.hypot(en.x - f.x, en.z - f.z);
          if (d < rad && en.hp > 0) {
            damageEnemy3D(en, dmg, meta.color, f.id);
            en.slowTimer = Math.max(en.slowTimer ?? 0, 3.2);
            if (iceCageBudget > 0 && en.hp > 0) {
              spawnIceCage3D(en, 1.65);
              iceCageBudget -= 1;
            }
            if (!en.isBoss && d > 0.1) {
              applyEnemyKnockback(en, en.x - f.x, en.z - f.z, 1.6);
            }
          }
        }
        sound.play('ice');
      } else if (skillId === 'dazzling_gleam') {
        const rad = (6.5 + skLv * 0.42) * skAreaMult * (tac.castMode === 'charged' ? 1.25 : 1.0);
        spawnGroundDecalWave(f.x, f.y, f.z, vfxAtlas.arcaneRingDecal, rad, 0.48);
        spawnShockwaveTorus3D(f.x, f.y, f.z, 0xf06595, rad, 0.46);
        spawnAuraColumn3D(f.x, f.y, f.z, 0xffdeeb, 1.5, 4.4, 0.46);
        // 3 radiant prism fairy starbursts sparkling around caster + staggered second fairy wave!
        for (let k = 0; k < 3; k++) {
          const ga = (k * Math.PI * 2) / 3 + sim.elapsed;
          const gx = f.x + Math.cos(ga) * 2.1;
          const gz = f.z + Math.sin(ga) * 2.1;
          scheduleCombatBeat(k * 0.055, () => {
            spawnCritStar3D(gx, getTerrainHeight3D(gx, gz) + 0.5, gz, k % 2 === 0 ? 0xff85c0 : 0xffe066, 2.2, 0.28);
          });
        }
        scheduleCombatBeat(0.1, () => {
          spawnShockwaveTorus3D(f.x, f.y + 0.22, f.z, 0xffdeeb, rad * 0.92, 0.4);
        });
        spawnGlowFlash(f.x, f.y, f.z, 0xf06595, rad * 0.75, 0.38);
        spawnVfxLight3D(f.x, f.y, f.z, 0xf06595, 3.1, 17, 0.38);
        spawnPixelParticles(f.x, f.y + 0.7, f.z, vfxAtlas.heartSpark, 12, 7.2, 0.86, 4.2, 6.5);
        for (const en of sim.enemies) {
          const d = Math.hypot(en.x - f.x, en.z - f.z);
          if (d < rad && en.hp > 0) {
            damageEnemy3D(en, dmg, meta.color, f.id);
            if (!en.isBoss && d > 0.1) {
              applyEnemyKnockback(en, en.x - f.x, en.z - f.z, 2.5);
            }
          }
        }
        for (const fl of sim.followers) {
          if (!fl.fainted && fl.hp < fl.maxHp && Math.hypot(fl.x - f.x, fl.z - f.z) < 7.5) {
            fl.hp = Math.min(fl.maxHp, fl.hp + Math.max(3, Math.round(fl.maxHp * 0.045)));
            if (fl.id !== f.id) {
              spawnSupportLink3D(f.x, f.y + 0.9, f.z, fl.x, fl.y + 0.9, fl.z, 0xff85c0, 0.4);
            }
          }
        }
        sound.play('fairy');
      } else if (skillId === 'bug_buzz') {
        const rad = (5.8 + skLv * 0.42) * skAreaMult * (tac.castMode === 'charged' ? 1.25 : 1.0);
        spawnGroundDecalWave(f.x, f.y, f.z, vfxAtlas.healCircleDecal, rad, 0.46);
        spawnShockwaveTorus3D(f.x, f.y, f.z, 0x94d82d, rad, 0.42);
        // 3-beat concentric lime acoustic sonic ripple!
        scheduleCombatBeat(0.075, () => {
          spawnShockwaveTorus3D(f.x, f.y + 0.25, f.z, 0xd8f5a2, rad * 0.88, 0.36);
        });
        scheduleCombatBeat(0.15, () => {
          spawnShockwaveTorus3D(f.x, f.y + 0.48, f.z, 0x94d82d, rad * 0.76, 0.34);
        });
        spawnGlowFlash(f.x, f.y, f.z, 0x94d82d, rad * 0.65, 0.36);
        spawnVfxLight3D(f.x, f.y, f.z, 0x94d82d, 2.6, 15, 0.36);
        spawnPixelParticles(f.x, f.y + 0.5, f.z, vfxAtlas.leafPetal, 10, 6.4, 0.74, 3.6, 8.0);
        for (const en of sim.enemies) {
          const d = Math.hypot(en.x - f.x, en.z - f.z);
          if (d < rad && en.hp > 0) {
            damageEnemy3D(en, dmg, meta.color, f.id);
            en.slowTimer = Math.max(en.slowTimer ?? 0, 1.6);
            if (!en.isBoss && d > 0.1) {
              applyEnemyKnockback(en, en.x - f.x, en.z - f.z, 2.2);
            }
          }
        }
        sound.play('thunder');
      } else if (skillId === 'draco_meteor') {
        const count = Math.min(targets.length, 2 + skExtraCount);
        for (let i = 0; i < count; i++) {
          const t = targets[i];
          const runMeteor = () => {
            const tx = t.x;
            const ty = t.y;
            const tz = t.z;
            spawnSkyMeteor3D(tx, ty, tz, 0x748ffc, vfxAtlas.fireball, 3.0, 0.25);
            scheduleCombatBeat(0.24, () => {
              spawnShockwaveTorus3D(tx, ty, tz, 0x748ffc, 3.8, 0.38);
              spawnSpriteBurst(tx, ty + 1.4, tz, vfxAtlas.explosionBurst, 3.4, 0.38, 0.45);
              spawnGroundDecalWave(tx, ty, tz, vfxAtlas.fireBlastDecal, 3.8, 0.46);
              spawnHazardPool3D(tx, ty, tz, vfxAtlas.fireBlastDecal, 0x748ffc, 3.2, 2.4, vfxAtlas.emberPuff);
              spawnGlowFlash(tx, ty, tz, 0x748ffc, 3.8, 0.38);
              spawnVfxLight3D(tx, ty, tz, 0x748ffc, 3.5, 19, 0.4);
              spawnPixelParticles(tx, ty + 1.2, tz, vfxAtlas.emberPuff, 10, 6.2, 0.9, 5.2, 11.5);
              for (const en of sim.enemies) {
                if (en.hp > 0 && Math.hypot(en.x - tx, en.z - tz) < 3.6) {
                  damageEnemy3D(en, en === t ? dmg : Math.round(dmg * 0.68), meta.color, f.id);
                }
              }
              if (prefsRef.current.screenShake) {
                shakeRef.current = Math.max(shakeRef.current, 0.18);
                triggerFovPunch(2.0);
              }
              sound.play('fireball');
            });
          };
          if (i === 0) runMeteor();
          else scheduleCombatBeat(i * 0.11, runMeteor);
        }
        sound.play('fireball');
      } else if (skillId === 'stone_edge') {
        const count = Math.min(targets.length, 2 + skExtraCount);
        for (let i = 0; i < count; i++) {
          const t = targets[i];
          const runPillar = () => {
            if (t.hp <= 0) return;
            const isCrit = Math.random() < 0.45;
            const hitDmg = isCrit ? Math.round(dmg * 1.55) : dmg;
            spawnGroundPillar3D(t.x, t.y, t.z, isCrit ? 0xffd43b : 0xb07d3b, isCrit ? 0.78 : 0.62, isCrit ? 3.8 : 3.0, 0.5);
            if (isCrit) {
              spawnCritStar3D(t.x, t.y, t.z, 0xffd43b, 2.35, 0.24);
              spawnShockwaveTorus3D(t.x, t.y, t.z, 0xd9822b, 2.9, 0.3);
              spawnVfxLight3D(t.x, t.y, t.z, 0xffd43b, 2.8, 14, 0.28);
            }
            spawnSpriteBurst(t.x, t.y + 1.1, t.z, vfxAtlas.slashSpark, isCrit ? 2.6 : 2.0, 0.28);
            spawnGroundDecalWave(t.x, t.y, t.z, vfxAtlas.groundCraterDecal, 2.6, 0.36);
            spawnPixelParticles(t.x, t.y + 0.5, t.z, vfxAtlas.koPuff, 7, 5.0, 0.78, 4.6, 13.0);
            damageEnemy3D(t, hitDmg, isCrit ? '#ffe066' : meta.color, f.id);
            if (isCrit && prefsRef.current.showDamageNumbers) {
              sim.dmgPops.push({ id: sim.nextId++, wx: t.x, wy: t.y + 2.4, wz: t.z, text: '💥要害!', color: '#ffe066', life: 0.55 });
            }
            if (!t.isBoss) {
              applyEnemyKnockback(t, t.x - f.x, t.z - f.z, 2.1);
            }
            if (isCrit) sound.play('crit');
            else if (i > 0) sound.play('quake');
          };
          if (i === 0) runPillar();
          else scheduleCombatBeat(i * 0.085, runPillar);
        }
        sound.play('quake');
      } else if (skillId === 'volt_tackle') {
        const count = Math.min(targets.length, 2 + skExtraCount);
        if (targets[0]) spawnAfterimageTrail3D(f, targets[0].x, targets[0].z, 0xffe066, 3);
        for (let i = 0; i < count; i++) {
          const t = targets[i];
          const prev = i > 0 ? targets[i - 1] : undefined;
          const runChain = () => {
            if (t.hp <= 0) return;
            spawnLightningBolt3D(t.x, t.y, t.z, 0xffec99);
            if (!prev) {
              spawnChainArc3D(f.x, f.y + 1.0, f.z, t.x, t.y + 1.1, t.z, 0xffd43b, 0.26);
            } else {
              spawnChainArc3D(prev.x, prev.y + 1.1, prev.z, t.x, t.y + 1.1, t.z, 0xffe066, 0.24);
            }
            damageEnemy3D(t, dmg, meta.color, f.id);
          };
          if (i === 0) runChain();
          else scheduleCombatBeat(i * 0.07, runChain);
        }
        spawnGroundDecalWave(f.x, f.y, f.z, vfxAtlas.electricRingDecal, 4.6, 0.38);
        spawnShockwaveTorus3D(f.x, f.y, f.z, 0xffd43b, 4.4, 0.36);
        spawnGlowFlash(f.x, f.y, f.z, 0xfab005, 3.6, 0.32);
        spawnVfxLight3D(f.x, f.y, f.z, 0xffd43b, 3.0, 16, 0.34);
        for (const en of sim.enemies) {
          const d = Math.hypot(en.x - f.x, en.z - f.z);
          if (en.hp > 0 && d < 4.6 && Math.abs(en.y - f.y) <= 3.0) {
            damageEnemy3D(en, Math.round(dmg * 0.6), meta.color, f.id);
          }
        }
        sound.play('thunder');
      } else if (skillId === 'close_combat') {
        const t = targets[0];
        const hitDmg = Math.round(dmg * 0.42);
        const ccYaw = Math.atan2(t.x - f.x, t.z - f.z);
        spawnAfterimageTrail3D(f, t.x, t.z, 0xff6b6b, 3);
        const ccHits = 3 + skExtraCount;
        for (let h = 0; h < ccHits; h++) {
          const runComboBeat = () => {
            if (t.hp <= 0) return;
            const ox = (Math.random() - 0.5) * 0.9;
            const oz = (Math.random() - 0.5) * 0.9;
            if (h === 0) {
              spawnSlashArc3D(t.x, t.y, t.z, ccYaw, 0xff6b6b, 2.2, 0.32, 1, 0.24);
            } else if (h === 1) {
              spawnSlashArc3D(t.x, t.y + 0.25, t.z, ccYaw, 0xffa94d, 2.0, -0.32, -1, 0.24);
            } else {
              spawnSlashArc3D(t.x, t.y + 0.15, t.z, ccYaw, 0xffe066, 2.45, 0.08, 1, 0.26);
              spawnCritStar3D(t.x, t.y, t.z, 0xffa94d, 2.2, 0.24);
              triggerFovPunch(-2.0);
              spawnGroundDecalWave(t.x, t.y, t.z, vfxAtlas.fireBlastDecal, 3.2, 0.34);
              if (!t.isBoss) applyEnemyKnockback(t, t.x - f.x, t.z - f.z, 3.0);
            }
            spawnSpriteBurst(
              t.x + ox,
              t.y + 0.95 + h * 0.24,
              t.z + oz,
              h === 1 ? vfxAtlas.fightingFist : vfxAtlas.slashSpark,
              h === 2 ? 2.4 : 2.0,
              0.25,
            );
            damageEnemy3D(t, hitDmg, h === 2 ? '#ffe066' : meta.color, f.id);
            if (h > 0) sound.play('slash');
          };
          if (h === 0) runComboBeat();
          else scheduleCombatBeat(h * 0.085, runComboBeat);
        }
        for (const en of sim.enemies) {
          const d = Math.hypot(en.x - t.x, en.z - t.z);
          if (en !== t && en.hp > 0 && d < 3.2 && Math.abs(en.y - t.y) <= 2.6) {
            damageEnemy3D(en, Math.round(dmg * 0.55), meta.color, f.id);
            if (!en.isBoss && d > 0.1) {
              applyEnemyKnockback(en, en.x - f.x, en.z - f.z, 2.5);
            }
          }
        }
        sound.play('slash');
      } else if (skillId === 'flamethrower') {
        const t = targets[0];
        const baseAng = Math.atan2(t.z - f.z, t.x - f.x);
        const jets = 4 + skExtraCount;
        for (let i = 0; i < jets; i++) {
          const offset = (i - (jets - 1) / 2) * 0.14;
          const a = baseAng + offset;
          const emitJet = () => {
            if (f.fainted) return;
            spawnSkillProjectile3D({
              x: f.x,
              y: f.y + 1.0,
              z: f.z,
              vx: Math.cos(a) * 16.0,
              vz: Math.sin(a) * 16.0,
              dmg: Math.round(dmg * 0.72),
              radius: 0.72,
              pierce: 2,
              life: 0.95,
              colorHex: meta.hex,
              scale: 1.65,
              frames: vfxAtlas.fireball,
              ownerId: f.id,
              skillId,
              splashRadius: 1.4,
            });
          };
          const wave = i % 3;
          if (wave === 0) emitJet();
          else scheduleCombatBeat(wave * 0.065, emitJet);
        }
        spawnCastHalo3D(f.x, f.y, f.z, Math.cos(baseAng), Math.sin(baseAng), 0xff6b2b, 1.0, 0.28);
        spawnGlowFlash(f.x, f.y, f.z, 0xff6b2b, 2.0, 0.25);
        spawnVfxLight3D(f.x, f.y, f.z, 0xff6b2b, 2.4, 13, 0.3);
        spawnPixelParticles(f.x, f.y + 0.8, f.z, vfxAtlas.emberPuff, 6, 4.4, 0.72, 2.4, 7.0);
        sound.play('fireball');
      } else {
        const count =
          skillId === 'swift_volley' || skillId === 'giga_drain'
            ? Math.min(targets.length, 2 + skExtraCount)
            : Math.min(targets.length, 1 + skExtraCount);
        const speed =
          skillId === 'flash_cannon' || skillId === 'brave_bird'
            ? 24.0
            : skillId === 'hyper_beam' || skillId === 'hydro_pump'
              ? 22.5
              : skillId === 'swift_volley' || skillId === 'solar_beam'
                ? 21.0
                : skillId === 'ice_beam' || skillId === 'aura_sphere'
                  ? 18.0
                  : skillId === 'sludge_bomb' || skillId === 'giga_drain'
                    ? 14.5
                    : skillId === 'dragon_pulse'
                      ? 14.2
                      : 16.2;
        const sc =
          (skillId === 'hyper_beam'
            ? 2.85
            : skillId === 'dragon_pulse' || skillId === 'solar_beam' || skillId === 'hydro_pump'
              ? 2.4
              : skillId === 'flash_cannon' || skillId === 'brave_bird' || skillId === 'aura_sphere' || skillId === 'ice_beam'
                ? 2.0
                : skillId === 'fireball' || skillId === 'sludge_bomb'
                  ? 1.72
                  : 1.42) * (tac.castMode === 'charged' ? 1.28 : 1.0);
        const frames =
          skillId === 'ice_beam'
            ? vfxAtlas.iceCrystal
            : skillId === 'sludge_bomb'
              ? vfxAtlas.poisonGlob
              : skillId === 'hydro_pump'
                ? vfxAtlas.waterWave
                : skillId === 'flash_cannon'
                  ? vfxAtlas.steelGear
                  : skillId === 'brave_bird'
                    ? vfxAtlas.windCrescent
                    : skillId === 'aura_sphere'
                      ? vfxAtlas.auraSphere
                      : skillId === 'dragon_pulse' ||
                          skillId === 'solar_beam' ||
                          skillId === 'hyper_beam'
                        ? vfxAtlas.dragonPulse
                        : skillId === 'fireball'
                          ? vfxAtlas.fireball
                          : skillId === 'giga_drain'
                            ? vfxAtlas.razorLeaf
                            : vfxAtlas.swiftStar;
        const isVolumetricBeamSkill =
          skillId === 'solar_beam' ||
          skillId === 'hyper_beam' ||
          skillId === 'ice_beam' ||
          skillId === 'hydro_pump' ||
          skillId === 'flash_cannon';
        const pierceCount =
          skillId === 'hyper_beam'
            ? 8
            : skillId === 'flash_cannon'
              ? 7
              : skillId === 'hydro_pump'
                ? 6
                : skillId === 'dragon_pulse' || skillId === 'solar_beam' || skillId === 'ice_beam' || skillId === 'brave_bird'
                  ? 5
                  : f.level >= 3
                    ? 2
                    : 1;
        const isChargedUltimateBeam = skillId === 'hyper_beam' || skillId === 'solar_beam';
        for (let i = 0; i < count; i++) {
          const t = targets[i];
          const dx = t.x - f.x;
          const dy = t.y - f.y;
          const dz = t.z - f.z;
          const isSludgeLob = skillId === 'sludge_bomb';
          const isHomingHandcrafted =
            skillId === 'fireball' || skillId === 'aura_sphere' || skillId === 'giga_drain' || skillId === 'swift_volley';
          const fireProj = () => {
            if (f.fainted) return;
            const liveDx = t.hp > 0 ? t.x - f.x : dx;
            const liveDy = t.hp > 0 ? t.y - f.y : dy;
            const liveDz = t.hp > 0 ? t.z - f.z : dz;
            const liveD3 = Math.hypot(liveDx, liveDy, liveDz) || 1;
            if (isVolumetricBeamSkill) {
              const beamTraj = resolveSkillCastTrajectory3D({
                skillId,
                skillType: castType18,
                fromX: f.x,
                fromY: f.y + 1.05,
                fromZ: f.z,
                aimX: f.x + liveDx,
                aimY: f.y + 1.05 + liveDy,
                aimZ: f.z + liveDz,
                scaleBoost: skAreaMult,
                getTerrainHeight: getTerrainHeight3D,
              });
              const beamLen = beamTraj.rangeM;
              spawnCastHalo3D(
                f.x,
                f.y,
                f.z,
                liveDx,
                liveDz,
                meta.hex,
                isChargedUltimateBeam ? 1.55 : 1.15,
                0.32,
              );
              spawnBeam3D(
                f.x,
                f.y + 1.05,
                f.z,
                beamTraj.endX,
                beamTraj.endY,
                beamTraj.endZ,
                meta.hex,
                isChargedUltimateBeam ? 0.5 : 0.34,
                skillId === 'hyper_beam' ? 0.42 : 0.36,
              );
              // Fixed-range full-line 3D collision: EVERY enemy collided along the entire beam length takes a direct hit!
              for (const foe of sim.enemies) {
                if (!isCombatTargetableEnemy3D(foe)) continue;
                const ex = foe.x - f.x;
                const ez = foe.z - f.z;
                const proj = ex * beamTraj.dirX + ez * beamTraj.dirZ;
                if (proj < 0.25 || proj > beamLen + foe.worldScale * 0.6) continue;
                const perp = Math.hypot(ex - beamTraj.dirX * proj, ez - beamTraj.dirZ * proj);
                const rayT = Math.max(0, Math.min(1, proj / Math.max(0.25, beamLen)));
                const rayY = f.y + 1.05 + (beamTraj.endY - (f.y + 1.05)) * rayT;
                if (perp <= beamTraj.hitWidthM + foe.worldScale * 0.55 && Math.abs(rayY - (foe.y + 0.8)) <= 2.4) {
                  damageEnemy3D(foe, Math.round(dmg * 0.72), meta.color, f.id);
                }
              }
              if (isChargedUltimateBeam) {
                if (prefsRef.current.screenShake) shakeRef.current = Math.max(shakeRef.current, 0.2);
                triggerFovPunch(skillId === 'hyper_beam' ? -2.6 : -2.0);
                sound.play('beam');
              }
            } else if (skillId === 'aura_sphere') {
              spawnCastHalo3D(f.x, f.y, f.z, liveDx, liveDz, 0x339af0, 1.15, 0.28);
              if (i === 0) {
                spawnVfxLight3D(f.x, f.y, f.z, 0x339af0, 2.3, 12, 0.26);
                spawnPixelParticles(f.x, f.y + 0.95, f.z, vfxAtlas.electricSpark, 4, 3.6, 0.58, 2.6, 5.0);
              }
            } else if (skillId === 'dragon_pulse') {
              spawnCastHalo3D(f.x, f.y, f.z, liveDx, liveDz, meta.hex, 1.35, 0.3);
              if (i === 0) {
                spawnShockwaveTorus3D(f.x, f.y, f.z, 0x7950f2, 3.6, 0.34);
                spawnVortex3D(f.x, f.y, f.z, 0x9775fa, 1.85, 2.8, 0.38, 1);
                spawnVfxLight3D(f.x, f.y, f.z, 0x7950f2, 2.5, 14, 0.3);
              }
            } else if (skillId === 'brave_bird' && i === 0) {
              spawnAfterimageTrail3D(f, t.x, t.z, 0x66d9e8, 3);
            }
            const projVx = (liveDx / liveD3) * speed;
            const projVy = isSludgeLob
              ? Math.min(7.8, 3.8 + Math.hypot(liveDx, liveDz) * 0.28)
              : (liveDy / liveD3) * speed;
            const projVz = (liveDz / liveD3) * speed;
            if (isSludgeLob) {
              spawnLobLandingReticle3D(f.x, f.y + 1.05, f.z, projVx, projVy, projVz, 15.0, 2.8, meta.hex);
            }
            spawnSkillProjectile3D({
              x: f.x,
              y: f.y + 1.05,
              z: f.z,
              vx: projVx,
              vy: projVy,
              vz: projVz,
              gravity: isSludgeLob ? 15.0 : undefined,
              homing: isHomingHandcrafted,
              homingTurnRate: skillId === 'aura_sphere' ? 5.2 : skillId === 'swift_volley' ? 4.6 : 3.8,
              dmg,
              radius: sc * 0.42,
              pierce: pierceCount,
              life: 1.45,
              colorHex: meta.hex,
              scale: sc,
              frames,
              ownerId: f.id,
              skillId,
              slowsEnemy: skillId === 'ice_beam' || skillId === 'sludge_bomb',
              poisonsEnemy: skillId === 'sludge_bomb',
              lifestealPct: skillId === 'giga_drain' ? 0.28 : undefined,
              splashRadius:
                skillId === 'sludge_bomb'
                  ? 2.8
                  : skillId === 'brave_bird'
                    ? 2.6
                    : skillId === 'hyper_beam'
                      ? 2.2
                      : undefined,
              knockback:
                skillId === 'hyper_beam'
                  ? 3.0
                  : skillId === 'hydro_pump'
                    ? 2.8
                    : skillId === 'brave_bird'
                      ? 2.4
                      : skillId === 'flash_cannon'
                        ? 1.6
                        : undefined,
            });
            if (skillId === 'swift_volley' && i > 0) {
              spawnPixelParticles(f.x, f.y + 0.9, f.z, vfxAtlas.starGlint, 2, 3.2, 0.54, 2.2, 5.5);
            }
          };
          if (isChargedUltimateBeam) {
            spawnChargeSphere3D(f, dx, dz, meta.hex, skillId === 'hyper_beam' ? 0.85 : 0.72, 0.15);
            scheduleCombatBeat(0.14, fireProj);
          } else if (skillId === 'swift_volley' && i > 0) {
            scheduleCombatBeat(i * 0.055, fireProj);
          } else {
            fireProj();
          }
        }
        if (skillId === 'hydro_pump') {
          spawnGroundDecalWave(f.x, f.y, f.z, vfxAtlas.waterWaveDecal, 3.2, 0.32);
        }
        spawnGlowFlash(f.x, f.y, f.z, meta.hex, 1.6, 0.22);
        if (!isChargedUltimateBeam) {
          sound.play(
            skillId === 'ice_beam'
              ? 'ice'
              : skillId === 'hydro_pump'
                ? 'water'
                : skillId === 'flash_cannon' || skillId === 'dragon_pulse'
                  ? 'beam'
                  : skillId === 'brave_bird'
                    ? 'slash'
                    : skillId === 'sludge_bomb'
                      ? 'psychic'
                      : skillId === 'giga_drain'
                        ? 'happy'
                        : 'fireball',
          );
        }
      }
    };

    const spawnEnemy3D = (
      x: number,
      z: number,
      rawSpecies: SpeciesId,
      hp: number,
      speed: number,
      dmg: number,
      opts?: {
        isBoss?: boolean;
        isTrainer?: boolean;
        trainerFaction?: 'rocket' | 'friendly';
        trainerTeamLabel?: string;
        trainerMood?: 'aggressive' | 'slacking';
        trainerIsLeader?: boolean;
        trainerFriendlyChatQuote?: string;
        trainerFriendlyAidQuote?: string;
        isStreetDuel?: boolean;
        trainerSprite?: string;
        trainerName?: string;
        trainerSquad?: { species: SpeciesId; stage?: 'baby' | 'teen' | 'adult' }[];
        trainerMaxActive?: number;
        trainerUnitHp?: number;
        trainerUnitDmg?: number;
        trainerSendOutQuote?: string;
        trainerDefeatQuote?: string;
        ownerTrainerId?: number;
        ownerTrainerName?: string;
        isTrainerPet?: boolean;
        forcedStage?: 'baby' | 'teen' | 'adult';
        forcedQuality?: MonsterQuality;
        isAquatic?: boolean;
        isAerial?: boolean;
        isSanctuaryFriendly?: boolean;
        sanctuaryRadius?: number;
        isRescueTarget?: boolean;
        rescueEventId?: number;
        rescueAmbusherForEventId?: number;
        isAlpha?: boolean;
      },
    ) => {
      const sim = simRef.current;
      if (!sim) return;
      const isBoss = Boolean(opts?.isBoss);
      const isTrainer = Boolean(opts?.isTrainer);
      const trainerFaction: 'rocket' | 'friendly' | undefined = isTrainer
        ? (opts?.trainerFaction ?? 'friendly')
        : undefined;
      const trainerMood: 'aggressive' | 'slacking' | undefined =
        isTrainer && trainerFaction === 'rocket' ? (opts?.trainerMood ?? 'aggressive') : undefined;
      const isStreetDuel = Boolean(opts?.isStreetDuel);
      const isTrainerPet = Boolean(opts?.isTrainerPet);
      const isAquatic = Boolean(opts?.isAquatic);
      const isRescueTarget = Boolean(opts?.isRescueTarget);
      const isSanctuaryFriendly = Boolean(opts?.isSanctuaryFriendly) && !isBoss && !isTrainer && !isTrainerPet && !isStreetDuel && !isRescueTarget;
      const activeAlphaCount = sim.enemies.filter((e: Enemy3D) => e.isAlpha && e.hp > 0 && !e.knockedOut).length;
      const baseAlphaChance =
        (0.055 + (metaBonusesRef.current.alphaSpawnRateBonus ?? 0)) *
        (sim.activePacts?.has('alpha_hunter') ? 2.5 : 1.0);
      const isAlpha =
        !isBoss &&
        !isTrainer &&
        !isTrainerPet &&
        !isStreetDuel &&
        !isSanctuaryFriendly &&
        !isRescueTarget &&
        (opts?.isAlpha !== undefined
          ? Boolean(opts.isAlpha)
          : activeAlphaCount < (sim.activePacts?.has('alpha_hunter') ? 3 : 2) &&
            sim.elapsed >= 8 &&
            Math.random() < Math.min(0.36, baseAlphaChance));
      let species: SpeciesId = rawSpecies;
      if (!isBoss && !isAlpha && !isTrainer && !isTrainerPet && !isStreetDuel && !isAquatic && !isSanctuaryFriendly && !opts?.forcedStage && !opts?.forcedQuality && adventureStyleRef.current === 'care_world' && Math.random() < 0.62) {
        const ecoPool = getSolarEcologicalSpeciesPool(solarInfoRef.current.phase);
        if (ecoPool.length > 0) {
          species = ecoPool[Math.floor(Math.random() * ecoPool.length)];
        }
      }
      const quality: MonsterQuality = opts?.forcedQuality
        ? opts.forcedQuality
        : isBoss || isAlpha
          ? 'epic'
          : isTrainer || isTrainerPet
            ? 'elite'
            : rollMonsterQuality(sim.elapsed);
      // Keep Shiny & Regional Skins genuinely rare and exciting! (Boosted ×2 while Lucky Dessert meal buff is active!)
      const mealShinyMult = sim.mealBuff ? TRAVEL_MEAL_BUFFS[sim.mealBuff.id as TravelMealBuffId]?.shinyRateMult ?? 1.0 : 1.0;
      const isShiny = !isTrainer && !isTrainerPet && !isStreetDuel && (isDevCheatActive('alwaysShiny') || Math.random() < (isBoss ? 0.015 : 0.0035) * mealShinyMult);
      const cityRegionalSkin =
        !isTrainer && !isTrainerPet && !isStreetDuel && !isShiny && activeWorldRun
          ? (liveOverlandCityRef.current?.regionalSkinId ?? activeWorldRun.regionalSkinId)
          : undefined;
      const regionalSkin: PetSkinId | undefined =
        cityRegionalSkin && Math.random() < (isBoss ? 0.18 : 0.06) ? cityRegionalSkin : undefined;
      const regionalSkinDef = regionalSkin ? getSkinDef(regionalSkin) : undefined;
      const docileSpecies = new Set<SpeciesId>(['munchlax', 'jigglypuff', 'mew', 'psyduck', 'eevee']);
      const territorialSpecies = new Set<SpeciesId>(['bulbasaur', 'squirtle', 'pikachu', 'meowth']);
      const temperament: 'docile' | 'territorial' | 'aggressive' =
        isSanctuaryFriendly
          ? 'docile'
          : isBoss || isAlpha || isTrainer || isTrainerPet || isStreetDuel
            ? 'aggressive'
            : docileSpecies.has(species)
              ? 'docile'
              : territorialSpecies.has(species)
                ? 'territorial'
                : 'aggressive';
      const qMeta = MONSTER_QUALITY_META[quality];
      const stage: 'baby' | 'teen' | 'adult' = opts?.forcedStage
        ? opts.forcedStage
        : isBoss || isAlpha
          ? 'adult'
          : quality === 'epic'
            ? 'adult'
            : quality === 'elite'
              ? 'teen'
              : 'baby';
      const stageAsset = SPECIES_CATALOG[species].stageSprites[stage];
      const url = isTrainer ? opts!.trainerSprite! : stageAsset.static;
      const animGif = isTrainer ? undefined : stageAsset.animated;
      const worldScale = isTrainer
        ? 2.35
        : getPokemonWorldScale3D(species, stage, qMeta.scaleMult * (isBoss ? 1.2 : isAlpha ? 1.42 : 1.0));
      const { sprite, shadow, animSheet, backAnimSheet, pmdSheet } = createSpriteEntity(
        url,
        worldScale,
        animGif,
        isShiny,
      );
      let initTrainerWalkFrames: Record<string, THREE.CanvasTexture> | undefined;
      if (isTrainer && opts?.trainerSprite && typeof document !== 'undefined') {
        initTrainerWalkFrames = getNpcWalkSpriteFrames(opts.trainerSprite);
        if (initTrainerWalkFrames.down_idle0) {
          (sprite.material as THREE.MeshBasicMaterial).map = initTrainerWalkFrames.down_idle0;
          (sprite.material as THREE.MeshBasicMaterial).needsUpdate = true;
        }
      }
      if (regionalSkinDef && regionalSkinDef.id !== 'classic') {
        (sprite.material as THREE.MeshBasicMaterial).color.setHex(regionalSkinDef.tintHex3D);
      }
      const gy = getTerrainHeight3D(x, z);
      sprite.position.set(x, gy - 0.04, z);
      sprite.rotation.set(-camOrbitRef.current.pitch * BILLBOARD_PITCH_TILT, camOrbitRef.current.yaw, 0);
      updateDynamicSpriteShadow3D(shadow, sprite, { worldX: x, worldY: gy, worldZ: z });
      scene.add(sprite, shadow);

      const specialVfx = !isTrainer
        ? resolveSpecialPokemonVfx3D({ species, isShiny, skinId: regionalSkin, quality, isBoss })
        : null;
      let auraRing: THREE.Mesh | undefined;
      if (isTrainer || isSanctuaryFriendly || isTrainerPet || isStreetDuel || quality !== 'normal' || isShiny || isBoss || isAlpha || Boolean(regionalSkinDef) || Boolean(specialVfx)) {
        const ringColor = isTrainer
          ? trainerFaction === 'rocket'
            ? trainerMood === 'slacking'
              ? 0xfcc419
              : 0xff4d4f
            : 0x4dabf7
          : isSanctuaryFriendly
            ? 0x69db7c
            : isAlpha
              ? 0xff2a4b
              : isTrainerPet || isStreetDuel
                ? 0xff6b6b
                : isShiny
                  ? 0xffe066
                  : regionalSkinDef
                    ? regionalSkinDef.tintHex3D
                    : specialVfx
                      ? specialVfx.accentHex
                      : qMeta.hex;
        auraRing = new THREE.Mesh(
          pxGeos.unitDiscGeo,
          new THREE.MeshBasicMaterial({
            map: pickVfxVar(vfxAtlas.pixelRuneRings),
            color: ringColor,
            transparent: true,
            opacity: isAlpha ? 0.92 : isTrainer || isSanctuaryFriendly ? 0.78 : isShiny || isBoss || isTrainerPet ? 0.84 : regionalSkinDef ? 0.72 : 0.6,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        );
        auraRing.rotation.x = -Math.PI / 2;
        auraRing.scale.setScalar(worldScale * (isAlpha ? 0.56 : 0.5));
        auraRing.position.set(x, gy + 0.09, z);
        scene.add(auraRing);
      }
      const sanctuaryRadius = isSanctuaryFriendly ? (opts?.sanctuaryRadius ?? SANCTUARY_AURA_RADIUS_3D) : undefined;
      let sanctuaryRingMesh: THREE.Object3D | undefined;
      if (isSanctuaryFriendly && sanctuaryRadius) {
        sanctuaryRingMesh = createClearZoneBoundaryRing3D(x, gy, z, sanctuaryRadius, 0x69db7c, 0.06, 0.52);
        scene.add(sanctuaryRingMesh);
      }

      const finalHp = Math.round(hp * (isBoss || isTrainer || isTrainerPet || isStreetDuel ? 1 : qMeta.hpMult) * (isShiny ? 1.25 : 1) * (isAlpha ? 1.9 : 1));
      const finalDmg = Math.round(dmg * (isBoss || isTrainer || isTrainerPet || isStreetDuel ? 1 : qMeta.dmgMult) * (isAlpha ? 1.25 : 1));
      const trainerPartyQueue = isTrainer
        ? (opts?.trainerSquad && opts.trainerSquad.length > 0
            ? opts.trainerSquad.map((m) => ({
                species: m.species,
                stage: (m.stage ?? 'teen') as 'baby' | 'teen' | 'adult',
              }))
            : [{ species, stage: 'teen' as const }])
        : undefined;
      const initIsAerial = !isTrainer && (opts?.isAerial ?? isAerialSpecies3D(species, stage));
      const initFlyAlt = initIsAerial ? 2.2 + Math.random() * 2.2 : 0;
      const alphaCrown = isAlpha ? createAwakeningCrown3D({ kind: 'alpha', auraHex: 0xff2a4b }) : undefined;
      if (alphaCrown) {
        alphaCrown.group.position.set(x, gy, z);
        scene.add(alphaCrown.group);
      }
      if (isAlpha && !isBoss) {
        const spName = SPECIES_CATALOG[species].stageNames[stage] ?? SPECIES_CATALOG[species].defaultName;
        const lang = (prefsRef.current.language ?? 'zh') as 'zh' | 'en' | 'ja';
        spawnShockwaveTorus3D(x, gy + 0.16, z, 0xff2a4b, Math.max(3.4, worldScale * 1.25), 0.52);
        spawnAuraColumn3D(x, gy, z, 0xff2a4b, Math.max(1.3, worldScale * 0.5), 5.2, 0.65);
        showBanner(
          lang === 'en'
            ? `[ALPHA] Wild ${spName} appeared! Catch it to permanently keep its giant Alpha stature & elite IVs!`
            : lang === 'ja'
              ? `[オヤブン] 野生の${spName}が出現！捕獲すると巨大なオヤブン体格と高個体値を永久継承！`
              : `[头目] 发现野生头目【${spName}】！击败后投球收服，永久保留头目巨躯与高个体值！`,
          3600,
        );
      }
      if (isShiny && !isBoss) {
        sound.play('levelup');
        showBanner(
          `✨ 发现【★异色】${SPECIES_CATALOG[species].stageNames[stage] ?? SPECIES_CATALOG[species].defaultName}！削弱或击败后可靠近投球收服！`,
          3400,
        );
      }
      if (specialVfx?.entryBurst && !isBoss) {
        const burstY = gy + initFlyAlt + worldScale * 0.42;
        spawnShockwaveTorus3D(x, gy + 0.14, z, specialVfx.accentHex, Math.max(2.6, worldScale * 1.15), 0.42);
        if (specialVfx.entryColumn) {
          spawnAuraColumn3D(x, gy, z, specialVfx.accentHex, Math.max(1.1, worldScale * 0.45), 4.4, 0.56);
        }
        spawnPixelParticles(
          x,
          burstY,
          z,
          vfxAtlas[specialVfx.primaryParticle],
          8,
          specialVfx.spreadSpeed * 1.65,
          specialVfx.size * 1.12,
          specialVfx.liftSpeed * 1.25,
          specialVfx.gravity,
        );
        if (specialVfx.secondaryParticle) {
          spawnPixelParticles(
            x,
            burstY,
            z,
            vfxAtlas[specialVfx.secondaryParticle],
            4,
            specialVfx.spreadSpeed * 1.35,
            specialVfx.size * 0.96,
            specialVfx.liftSpeed * 1.1,
            specialVfx.gravity,
          );
        }
      }
      const shieldInit =
        !isTrainer && !isSanctuaryFriendly && !isRescueTarget
          ? isBoss
            ? initEnemyShield3D(species, 'boss')
            : quality === 'epic'
              ? initEnemyShield3D(species, 'epic')
              : isTrainerPet && opts?.ownerTrainerName && /(馆主|冠军|老大|首领|劲敌)/.test(opts.ownerTrainerName)
                ? initEnemyShield3D(species, 'ace')
                : undefined
          : undefined;
      sim.enemies.push({
        id: sim.nextId++,
        x,
        y: gy,
        z,
        hp: finalHp,
        maxHp: finalHp,
        speed,
        radius: Math.min(3.5, Math.max(0.82, worldScale * 0.34)),
        species,
        stage,
        nature: !isTrainer ? rollWildPokemonNature3D(temperament) : undefined,
        worldScale,
        quality,
        isShiny,
        isAlpha,
        alphaCrown,
        regionalSkin,
        isBoss,
        isTrainer,
        trainerFaction,
        trainerTeamLabel: opts?.trainerTeamLabel,
        trainerMood,
        trainerIsLeader: opts?.trainerIsLeader,
        trainerBattleActive: false,
        trainerInteracted: false,
        trainerDefeatedStay: false,
        trainerSlackingSpokenCd: trainerMood === 'slacking' ? 4.5 + Math.random() * 4.5 : undefined,
        trainerFriendlyChatQuote: opts?.trainerFriendlyChatQuote,
        trainerFriendlyAidQuote: opts?.trainerFriendlyAidQuote,
        isStreetDuel,
        trainerSprite: opts?.trainerSprite,
        trainerName: opts?.trainerName,
        trainerWalkFrames: initTrainerWalkFrames,
        trainerPartyQueue,
        trainerPartyTotal: trainerPartyQueue?.length,
        trainerMaxActive: isTrainer ? Math.max(1, opts?.trainerMaxActive ?? 1) : undefined,
        trainerSummonCd: isTrainer ? 0.35 : undefined,
        trainerPendingSummons: isTrainer ? 0 : undefined,
        trainerSummonedCount: isTrainer ? 0 : undefined,
        trainerUnitHp: isTrainer ? (opts?.trainerUnitHp ?? Math.max(140, Math.round(finalHp * 0.48))) : undefined,
        trainerUnitDmg: isTrainer ? (opts?.trainerUnitDmg ?? finalDmg) : undefined,
        trainerSendOutQuote: opts?.trainerSendOutQuote,
        trainerDefeatQuote: opts?.trainerDefeatQuote,
        ownerTrainerId: opts?.ownerTrainerId,
        ownerTrainerName: opts?.ownerTrainerName,
        isTrainerPet,
        shootCd: isBoss ? 1.55 : isTrainerPet || isStreetDuel ? 1.15 + Math.random() * 0.6 : 1.5 + Math.random() * 1.8,
        hitFlash: 0,
        dmg: finalDmg,
        hopPhase: Math.random() * 6,
        animTime: Math.random() * 2,
        animSheet,
        backAnimSheet,
        pmdSheet,
        sprite,
        shadow,
        auraRing,
        shinyTimer: specialVfx ? specialVfx.intervalSec * (0.4 + Math.random() * 0.6) : 0.35,
        temperament,
        aggroed: !isSanctuaryFriendly && (isBoss || (isTrainer && trainerFaction === 'rocket' && trainerMood !== 'slacking') || isTrainerPet || isStreetDuel),
        homeX: x,
        homeZ: z,
        isAquatic: isAquatic && !initIsAerial,
        waterJumpTimer: isAquatic ? 1.2 + Math.random() * 2.5 : undefined,
        isAerial: initIsAerial,
        flyAlt: initFlyAlt,
        targetFlyAlt: initIsAerial ? 2.6 + Math.random() * 1.8 : 0,
        flightMode: initIsAerial ? 'soar_hover' : undefined,
        flightModeTimer: initIsAerial ? 4.2 + Math.random() * 4.0 : undefined,
        isSanctuaryFriendly,
        sanctuaryHostile: false,
        sanctuaryRadius,
        sanctuaryInteracted: false,
        sanctuaryPulseCd: 0,
        sanctuaryRingMesh,
        shieldMax: shieldInit?.shieldMax,
        shieldHp: shieldInit?.shieldHp,
        shieldWeakTypes: shieldInit?.weakTypes,
        isRescueTarget,
        rescueSaved: false,
        rescueEventId: opts?.rescueEventId,
        rescueAmbusherForEventId: opts?.rescueAmbusherForEventId,
        rescueTimer: isRescueTarget ? 65 : undefined,
      });
    };

    // Launch real-time 3D Cinematic Poké Ball Capture Animation (Arc -> Crimson Absorb -> 3 Wobbles -> Starburst!)
    const startCaptureAnim3D = (target: Enemy3D, guaranteedFree = false) => {
      const sim = simRef.current;
      if (!sim || target.beingCaptured) return;
      if (savePetsCountRef.current >= MAX_PET_SLOTS) {
        sound.play('error');
        showBanner(
          `📦 精灵球盒已满 (${MAX_PET_SLOTS}/${MAX_PET_SLOTS})，无法继续捕捉！请先放生多余精灵，或结束本局战斗后寄存到大木博士处！`,
          4000,
        );
        return;
      }
      target.beingCaptured = true;
      if (target.alphaCrown) target.alphaCrown.group.visible = false;
      if (pixelSplatVfx) {
        const capSpriteUrl = SPECIES_CATALOG[target.species]?.stageSprites?.[target.stage]?.static;
        pixelSplatVfx.spawnCaptureVortex(target.x, target.y, target.z, sim.px, sim.py + 1.2, sim.pz, capSpriteUrl, 0xff5a6e);
      }
      const activeBallId = selectedBallIdRef?.current ?? 'pokeball_room';
      const selectedBallMeta =
        ROOM_CATALOG.find((r) => r.id === activeBallId) ?? ROOM_CATALOG[0];
      const ballStat =
        POKEBALL_CATCH_STATS[selectedBallMeta.id] ?? POKEBALL_CATCH_STATS.pokeball_room;
      const ballUrl = selectedBallMeta.ballSprite;
      const ballSprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: getPixelTexture(ballUrl),
          transparent: true,
          alphaTest: 0.1,
        }),
      );
      ballSprite.scale.set(1.2, 1.2, 1);
      ballSprite.position.set(sim.px, sim.py + 1.6, sim.pz);
      const ballShadow = new THREE.Mesh(UNIT_SHADOW_GEO, SHARED_ENTITY_SHADOW_MAT);
      ballShadow.rotation.x = -Math.PI / 2;
      ballShadow.scale.setScalar(0.45);
      ballShadow.position.set(sim.px, sim.py + 0.06, sim.pz);
      scene.add(ballSprite, ballShadow);

      const hpFrac = Math.max(0, target.hp) / Math.max(1, target.maxHp);
      const catchBonus = metaBonusesRef.current.catchRateBonus;
      const spMeta = SPECIES_CATALOG[target.species];
      let situationalBallBonus = 0;
      if (selectedBallMeta.id === 'diveball_room' && (target.isAquatic || spMeta.element === 'water')) {
        situationalBallBonus = 0.14;
      } else if (selectedBallMeta.id === 'netball_room' && (target.isAquatic || spMeta.element === 'water' || spMeta.element === 'grass')) {
        situationalBallBonus = 0.14;
      } else if (
        selectedBallMeta.id === 'duskball_room' &&
        (solarInfoRef.current.phase === 'night' || solarInfoRef.current.phase === 'dusk')
      ) {
        situationalBallBonus = 0.12;
      } else if (
        selectedBallMeta.id === 'moonball_room' &&
        (solarInfoRef.current.phase === 'night' || spMeta.element === 'fairy' || spMeta.element === 'ghost' || spMeta.element === 'psychic')
      ) {
        situationalBallBonus = 0.15;
      } else if (selectedBallMeta.id === 'nestball_room' && target.stage === 'baby') {
        situationalBallBonus = 0.1;
      } else if (selectedBallMeta.id === 'premierball_room' && target.isShiny) {
        situationalBallBonus = 0.14;
      } else if (selectedBallMeta.id === 'repeatball_room' && save.discoveredSpecies.includes(target.species)) {
        situationalBallBonus = 0.18;
      } else if (selectedBallMeta.id === 'quickball_room' && hpFrac >= 0.72) {
        situationalBallBonus = 0.18;
      } else if (selectedBallMeta.id === 'timerball_room') {
        situationalBallBonus = Math.min(0.18, sim.elapsed / 320);
      }
      const catchChance = Math.min(
        0.99,
        0.74 - hpFrac * 0.44 + catchBonus + ballStat.catchBonus + situationalBallBonus,
      );
      const willCatch =
        guaranteedFree ||
        isDevCheatActive('alwaysCatch') ||
        Boolean(ballStat.guaranteed) ||
        Boolean(target.knockedOut) ||
        Math.random() < catchChance;
      const phys = getPokemonPhysicalMetrics(target.species, target.stage);
      const spName = spMeta.stageNames[target.stage] ?? spMeta.defaultName;
      const catchLv = target.isBoss
        ? Math.min(32, pet.level + 4)
        : Math.min(28, Math.max(4, pet.level + (target.quality === 'epic' ? 2 : target.isShiny ? 2 : 0)));
      const isNewSpecies = !save.discoveredSpecies.includes(target.species);

      // REAL 3D CLOSE-UP CINEMATIC CAPTURE (Pauses combat enemies while Three.js camera tracks the real flying 3D Poké Ball -> impact -> 3 wobbles -> Handheld Pokédex Reveal!)
      pausedRef.current = true;
      sound.play('pokeball');
      const gyStart = getTerrainHeight3D(sim.px, sim.pz);
      const gyTarget = getTerrainHeight3D(target.x, target.z);
      ballSprite.position.set(sim.px, Math.max(sim.py, gyStart) + 1.5, sim.pz);
      ballSprite.scale.set(1.35, 1.35, 1);
      sim.activeCaptures = [
        {
          id: sim.nextId++,
          enemy: target,
          startX: sim.px,
          startY: Math.max(sim.py, gyStart) + 1.55,
          startZ: sim.pz,
          targetX: target.x,
          targetY: Math.max(target.y, gyTarget) + Math.min(3.6, target.worldScale * 0.42),
          targetZ: target.z,
          t: 0,
          willCatch,
          wobbleClicks: 0,
          absorbed: false,
          resolved: false,
          ballSprite,
          ballShadow,
        },
      ];
      setCaptureCutscene({
        species: target.species,
        name: spName,
        sprite: spMeta.stageSprites[target.stage].animated,
        ballSprite: ballUrl,
        ballName: selectedBallMeta.shortName,
        level: catchLv,
        isShiny: target.isShiny,
        isNewSpecies,
        dexNo: spMeta.dexNo,
        typeLabel: spMeta.typeLabel,
        typeColor: spMeta.typeColor,
        lore: spMeta.description,
        quality: target.quality,
        heightM: phys.heightM,
        weightKg: phys.weightKg,
        phase: 'throw',
        wobbleCount: 0,
      });

      const finishCaptureModal = () => {
        for (const c of sim.activeCaptures) {
          scene.remove(c.ballSprite, c.ballShadow);
        }
        sim.activeCaptures = [];
        setCaptureCutscene(null);
        captureFinishRef.current = null;
        if (willCatch && target.isBoss && gameMode === 'story' && !endedRef.current) {
          sim.coins += Math.round(regionMeta.rewardCoins * diffMeta.rewardMult);
          endedRef.current = true;
          pausedRef.current = true;
          setResultSummary(buildResultSummary(true, sim.capturedBoss));
        } else {
          pausedRef.current = false;
        }
      };
      captureFinishRef.current = finishCaptureModal;
    };

    const activateFollowerAwakening3D = (
      f: ActiveFollower,
      durationSec: number,
      opts?: { forceTerastal?: boolean; permanent?: boolean; explicitForm?: AwakeningFormDef },
    ) => {
      const simNow = simRef.current;
      if (!simNow) return null;
      const lang = (prefsRef.current.language ?? 'zh') as 'zh' | 'en' | 'ja';
      const forceTerastal = Boolean(opts?.forceTerastal);
      const isPermanent = Boolean(opts?.permanent);
      // If follower already permanently awakened via Trainer Level-Up Draft, preserve their permanent Mega/G-Max form during [U]/Tera Overdrive!
      const form =
        opts?.explicitForm ??
        (f.permanentAwakeningForm && !isPermanent
          ? f.permanentAwakeningForm
          : resolveActiveAwakeningForm(
              f.species,
              isPermanent ? 'adult' : f.stage,
              forceTerastal ? 'terastal' : f.preferredAwakeningForm,
              isPermanent ? undefined : (f.bondLevel ?? 1),
            ));

      const alreadySamePermanent = Boolean(
        f.permanentAwakeningForm && !isPermanent && f.awakeningForm?.formKey === form.formKey && f.awakeningCrown,
      );
      if (isPermanent) {
        f.permanentAwakeningForm = form;
      }
      f.awakeningForm = form;
      if (!isPermanent && durationSec > 0) {
        f.awakeningTimer = Math.max(f.awakeningTimer ?? 0, durationSec);
      }

      if (!alreadySamePermanent) {
        if (f.awakeningCrown) {
          disposeAwakeningCrown3D(f.awakeningCrown, scene);
          f.awakeningCrown = undefined;
        }
        const sUrl = getAwakeningFormSpriteUrl(form, f.skin === 'shiny');
        f.awakeningTex = sUrl ? getPixelTexture(sUrl) : undefined;
        f.awakeningCrown = createAwakeningCrown3D({
          kind: form.kind,
          teraType: form.teraType,
          auraHex: form.auraHex,
        });
        f.awakeningCrown.group.position.set(f.x, f.y, f.z);
        scene.add(f.awakeningCrown.group);
        if (f.alphaCrown) {
          f.alphaCrown.group.visible = false;
        }
      }

      // Primal Reversion signature weather override!
      if (form.kind === 'primal') {
        if (f.species === 'groudon') {
          activateBattleWeather3D('sunny_day', form.name[lang], f.x, f.y, f.z);
        } else if (f.species === 'kyogre') {
          activateBattleWeather3D('rain_dance', form.name[lang], f.x, f.y, f.z);
        }
      }

      // Signature per-system transformation VFX burst!
      if (form.kind === 'gmax') {
        spawnAuraColumn3D(f.x, f.y, f.z, 0xff2a6d, 2.1, 7.6, 0.82);
        spawnVortex3D(f.x, f.y, f.z, 0xff2a6d, 3.2, 5.4, 0.72, -1);
        spawnShockwaveTorus3D(f.x, f.y + 0.16, f.z, 0xff2a6d, 6.2, 0.55);
        spawnPixelParticles(f.x, f.y + 1.1, f.z, vfxAtlas.emberPuff, 8, 4.6, 0.82, 4.4, 3.5);
      } else if (form.kind === 'terastal' || forceTerastal) {
        spawnAuraColumn3D(f.x, f.y, f.z, form.auraHex, 1.5, 5.8, 0.72);
        spawnShockwaveTorus3D(f.x, f.y + 0.14, f.z, form.auraHex, 4.8, 0.45);
        spawnPixelParticles(f.x, f.y + 1.0, f.z, vfxAtlas.iceShard, 6, 4.2, 0.74, 4.2, 4.0);
        spawnPixelParticles(f.x, f.y + 1.0, f.z, vfxAtlas.starGlint, 6, 4.6, 0.78, 4.6, 3.8);
      } else {
        spawnAuraColumn3D(f.x, f.y, f.z, form.auraHex, 1.75, 6.4, 0.78);
        spawnOrbitBlades3D(f.x, f.y, f.z, form.auraHex, 5, 1.9, 0.72);
        spawnShockwaveTorus3D(f.x, f.y + 0.15, f.z, form.auraHex, 5.4, 0.48);
        spawnPixelParticles(f.x, f.y + 0.9, f.z, vfxAtlas.starGlint, 8, 4.8, 0.8, 4.8, 4.5);
      }
      if (pixelSplatVfx) {
        const awkSpriteUrl =
          getAwakeningFormSpriteUrl(form, f.skin === 'shiny') ??
          SPECIES_CATALOG[f.species]?.stageSprites?.[f.stage]?.static;
        pixelSplatVfx.spawnAwakeningSwirl(f.x, f.y, f.z, awkSpriteUrl, form.auraHex);
      }

      // Apply form-specific team sustain/shield synergy perks!
      if (form.teamShieldSec && form.teamShieldSec > 0) {
        for (const ally of simNow.followers) {
          if (!ally.fainted) {
            ally.shieldTimer = Math.max(ally.shieldTimer ?? 0, form.teamShieldSec);
          }
        }
      }
      if (form.teamHealPct && form.teamHealPct > 0) {
        const heroHeal = Math.max(4, Math.round(simNow.maxHp * form.teamHealPct));
        simNow.hp = Math.min(simNow.maxHp, simNow.hp + heroHeal);
        for (const ally of simNow.followers) {
          if (!ally.fainted) {
            ally.hp = Math.min(ally.maxHp, ally.hp + Math.max(4, Math.round(ally.maxHp * form.teamHealPct)));
          }
        }
      }

      simNow.dmgPops.push({
        id: simNow.nextId++,
        wx: f.x,
        wy: f.y + 2.6,
        wz: f.z,
        text: alreadySamePermanent ? `${form.name[lang]} OVERDRIVE!` : `${form.name[lang]}!`,
        color: form.auraColor,
        life: 1.45,
      });
      return form;
    };
    if (activateFollowerAwakeningRef) {
      activateFollowerAwakeningRef.current = activateFollowerAwakening3D;
    }

    // Wire Active Combat Commands (Throw Ball / Heal Potion / Boost Candy / Team Salvo / Per-Pokémon Commands!)
    triggerBattleActionRef.current = (kind, enemyId, followerId) => {
      const sim = simRef.current;
      if (!sim || pausedRef.current || endedRef.current) return;

      if (kind === 'dismiss_ko') {
        const idx = sim.enemies.findIndex((e) => e.id === enemyId && e.knockedOut);
        if (idx !== -1) {
          const en = sim.enemies[idx];
          if (en.sprite) scene.remove(en.sprite);
          if (en.shadow) { scene.remove(en.shadow); disposeDynamicSpriteShadowMesh(en.shadow); }
          if (en.auraRing) scene.remove(en.auraRing);
          if (en.alphaCrown) { disposeAwakeningCrown3D(en.alphaCrown, scene); en.alphaCrown = undefined; }
          removeEnemyClearZoneRing3D(scene, en);
          sim.enemies.splice(idx, 1);
          setNearbyKoTarget(null);
          sound.play('cancel');
          if (en.isBoss && gameMode === 'story') {
            sim.coins += Math.round(regionMeta.rewardCoins * diffMeta.rewardMult);
            endedRef.current = true;
            pausedRef.current = true;
            setResultSummary(buildResultSummary(true, sim.capturedBoss));
          }
        }
        return;
      }

      if (kind === 'capture_ko') {
        if (savePetsCountRef.current >= MAX_PET_SLOTS) {
          sound.play('error');
          showBanner(
            `📦 精灵球盒已满 (${MAX_PET_SLOTS}/${MAX_PET_SLOTS})，无法捕捉！请先放生精灵，或结束战斗后再寄存！`,
            4000,
          );
          return;
        }
        const en = sim.enemies.find((e) => e.id === enemyId && e.knockedOut && !e.beingCaptured);
        if (en) {
          setNearbyKoTarget(null);
          startCaptureAnim3D(en);
        }
        return;
      }

      if (kind === 'ball') {
        if (savePetsCountRef.current >= MAX_PET_SLOTS) {
          sound.play('error');
          showBanner(
            `📦 精灵球盒已满 (${MAX_PET_SLOTS}/${MAX_PET_SLOTS})，无法投球捕捉！请先放生多余精灵，或结束战斗后寄存！`,
            4000,
          );
          return;
        }
        if (sim.actionCds.ball > 0) {
          sound.play('error');
          return;
        }
        // Prioritize knocked-out Pokémon first, then explicitly focus-locked target, then Shiny/Epic/Elite/weakened wild Pokémon within 18m!
        const ko = sim.enemies
          .filter((e) => e.knockedOut && !e.beingCaptured && Math.hypot(e.x - sim.px, e.z - sim.pz) < 16)
          .sort((a, b) => Math.hypot(a.x - sim.px, a.z - sim.pz) - Math.hypot(b.x - sim.px, b.z - sim.pz))[0];
        const lockedCatchable = sim.focusedEnemyId
          ? sim.enemies.find(
              (e) =>
                e.id === sim.focusedEnemyId &&
                !e.isTrainer &&
                !e.isTrainerPet &&
                !e.isStreetDuel &&
                !e.isBoss &&
                !e.isRescueTarget &&
                !e.knockedOut &&
                !e.beingCaptured &&
                e.hp > 0 &&
                Math.hypot(e.x - sim.px, e.z - sim.pz) < 20,
            )
          : undefined;
        const liveWild = sim.enemies
          .filter(
            (e) =>
              !e.isTrainer &&
              !e.isTrainerPet &&
              !e.isStreetDuel &&
              !e.isBoss &&
              !e.isRescueTarget &&
              !(e.isSanctuaryFriendly && !e.sanctuaryHostile) &&
              !e.knockedOut &&
              !e.beingCaptured &&
              e.hp > 0 &&
              Math.hypot(e.x - sim.px, e.z - sim.pz) < 18,
          )
          .sort((a, b) => {
            const score = (e: Enemy3D) =>
              (e.isShiny ? 200 : 0) +
              (e.quality === 'epic' ? 120 : e.quality === 'elite' ? 80 : e.quality === 'uncommon' ? 30 : 0) +
              (1 - e.hp / Math.max(1, e.maxHp)) * 90 -
              Math.hypot(e.x - sim.px, e.z - sim.pz) * 2;
            return score(b) - score(a);
          })[0];
        const chosen = ko ?? lockedCatchable ?? liveWild;
        if (!chosen) {
          sound.play('error');
          showBanner('附近没有可投球捕捉的野生宝可梦！', 1800);
          return;
        }
        sim.actionCds.ball = isDevCheatActive('zeroCooldown') ? 0 : ko ? 2.5 : 5.5;
        setNearbyKoTarget(null);
        startCaptureAnim3D(chosen);
        return;
      }

      if (kind === 'use_quick_item') {
        const chosenItemId: QuickBattleItemId = selectedQuickItemIdRef?.current ?? 'super_potion';
        if (chosenItemId === 'super_potion') {
          triggerBattleActionRef.current?.('heal');
          return;
        }
        if (chosenItemId === 'power_candy') {
          triggerBattleActionRef.current?.('boost');
          return;
        }
        const itemDef = QUICK_BATTLE_ITEMS_3D.find((x) => x.id === chosenItemId);
        if (!itemDef) return;
        const zeroCd = isDevCheatActive('zeroCooldown');
        if (!zeroCd && (sim.actionCds.item ?? 0) > 0) {
          sound.play('error');
          return;
        }
        if (!zeroCd && itemDef.coinCost && sim.coins < itemDef.coinCost) {
          sound.play('error');
          showBanner(`💰 金币不足！使用【${itemDef.shortName}】需要 ${itemDef.coinCost}G（当前 ${sim.coins}G）`, 2200);
          return;
        }
        if (!zeroCd && itemDef.coinCost) {
          sim.coins -= itemDef.coinCost;
        }
        sim.actionCds.item = zeroCd ? 0 : itemDef.cdSec;
        if (chosenItemId === 'lum_cure') {
          let curedCount = 0;
          const healAmt = Math.round(sim.maxHp * 0.18);
          sim.hp = Math.min(sim.maxHp, sim.hp + healAmt);
          for (const fl of sim.followers) {
            if (fl.fainted) continue;
            const hadAilment =
              (fl.burnTimer ?? 0) > 0 ||
              (fl.poisonTimer ?? 0) > 0 ||
              (fl.paralyzeTimer ?? 0) > 0 ||
              (fl.sleepTimer ?? 0) > 0;
            if (hadAilment) curedCount++;
            fl.burnTimer = 0;
            fl.poisonTimer = 0;
            fl.paralyzeTimer = 0;
            fl.sleepTimer = 0;
            fl.hp = Math.min(fl.maxHp, fl.hp + Math.round(fl.maxHp * 0.2));
          }
          sound.play('heal_jingle');
          spawnGroundDecalWave(sim.px, sim.py, sim.pz, vfxAtlas.healCircleDecal, 5.4, 0.56);
          spawnPixelParticles(sim.px, sim.py + 0.9, sim.pz, vfxAtlas.healPlus, 10, 3.2, 0.72, 4.4, 4.2);
          showBanner(
            curedCount > 0
              ? `🫐 服用木子果解药！净化 ${curedCount} 只伙伴的全部异常状态并回复体力！`
              : '🫐 服用木子果解药！全队状态清新并回复 18% 体力！',
            2400,
          );
          return;
        }
        if (chosenItemId === 'spicy_meal' || chosenItemId === 'lucky_meal') {
          const mealId: TravelMealBuffId = chosenItemId === 'spicy_meal' ? 'spicy_curry' : 'lucky_dessert';
          const mealDef = TRAVEL_MEAL_BUFFS[mealId];
          sim.mealBuff = { id: mealId, timer: mealDef.durationSec, regenAccum: 0 };
          sound.play('levelup');
          spawnShockwaveTorus3D(sim.px, sim.py + 0.16, sim.pz, chosenItemId === 'spicy_meal' ? 0xff6b35 : 0xffd43b, 5.2, 0.48);
          spawnPixelParticles(sim.px, sim.py + 0.9, sim.pz, vfxAtlas.starGlint, 12, 4.2, 0.78, 4.6, 4.6);
          showBanner(`${mealDef.label} 生效（5分钟）！${mealDef.desc}！`, 3000);
          return;
        }
        return;
      }

      if (kind === 'heal') {
        const zeroCd = isDevCheatActive('zeroCooldown');
        if ((!zeroCd && sim.actionCds.heal > 0) || (!zeroCd && sim.healCharges <= 0)) {
          sound.play('error');
          return;
        }
        if (!zeroCd) {
          sim.healCharges -= 1;
          sim.actionCds.heal = 14;
        } else {
          sim.actionCds.heal = 0;
        }
        const healAmt = Math.round(sim.maxHp * 0.35);
        sim.hp = Math.min(sim.maxHp, sim.hp + healAmt);
        for (const fl of sim.followers) {
          if (fl.fainted) {
            fl.reviveTimer = Math.max(0, fl.reviveTimer - 8.0);
            if (fl.reviveTimer <= 0) {
              fl.fainted = false;
              fl.hp = Math.round(fl.maxHp * 0.55);
              fl.x = sim.px + (Math.random() - 0.5) * 2.2;
              fl.z = sim.pz + (Math.random() - 0.5) * 2.2;
              fl.y = sim.py;
              if (fl.sprite) fl.sprite.visible = true;
              if (fl.shadow) fl.shadow.visible = true;
              if (fl.tauntRing) fl.tauntRing.visible = true;
            }
          } else {
            fl.hp = Math.min(fl.maxHp, fl.hp + Math.round(fl.maxHp * 0.48));
            spawnSupportLink3D(sim.px, sim.py + 1.0, sim.pz, fl.x, fl.y + 0.9, fl.z, 0x69db7c, 0.48);
            spawnPixelParticles(fl.x, fl.y + 0.5, fl.z, vfxAtlas.healPlus, 4, 2.2, 0.62, 4.2, 4.0);
          }
        }
        sound.play('heal_jingle');
        spawnGroundDecalWave(sim.px, sim.py, sim.pz, vfxAtlas.healCircleDecal, 5.2, 0.55);
        spawnAuraColumn3D(sim.px, sim.py, sim.pz, 0x69db7c, 1.75, 5.2, 0.65);
        spawnShockwaveTorus3D(sim.px, sim.py, sim.pz, 0x63e6be, 4.8, 0.44);
        spawnVfxLight3D(sim.px, sim.py, sim.pz, 0x51cf66, 3.0, 16, 0.46);
        spawnGlowFlash(sim.px, sim.py, sim.pz, 0x51cf66, 4.2, 0.42);
        spawnPixelParticles(sim.px, sim.py + 0.5, sim.pz, vfxAtlas.healPlus, 10, 3.2, 0.82, 5.2, 4.2);
        sim.dmgPops.push({
          id: sim.nextId++,
          wx: sim.px,
          wy: sim.py + 2.7,
          wz: sim.pz,
          text: `+${healAmt} HP`,
          color: '#69db7c',
          life: 0.78,
        });
        showBanner(`使用好伤药！主角 +${healAmt} HP，全队宝可梦同步恢复（剩余 ${sim.healCharges} 瓶）`, 2200);
        return;
      }

      if (kind === 'boost') {
        if (sim.actionCds.boost > 0) {
          sound.play('error');
          return;
        }
        sim.actionCds.boost = 26;
        sim.boostTimer = 8.0;
        sim.atkStage = clampStatStage3D((sim.atkStage ?? 0) + 1);
        sim.stageDecayTimer = 18.0;
        sound.play('levelup');
        spawnGroundDecalWave(sim.px, sim.py, sim.pz, vfxAtlas.electricRingDecal, 5.6, 0.52);
        spawnAuraColumn3D(sim.px, sim.py, sim.pz, 0xffd43b, 1.85, 5.4, 0.62);
        spawnOrbitBlades3D(sim.px, sim.py, sim.pz, 0xffd43b, 6, 2.1, 0.75);
        spawnVortex3D(sim.px, sim.py, sim.pz, 0xffd43b, 2.8, 4.2, 0.62, 1);
        spawnShockwaveTorus3D(sim.px, sim.py, sim.pz, 0xffd43b, 5.4, 0.46);
        spawnVfxLight3D(sim.px, sim.py, sim.pz, 0xffd43b, 3.6, 20, 0.52);
        spawnGlowFlash(sim.px, sim.py, sim.pz, 0xffd43b, 4.6, 0.46);
        spawnPixelParticles(sim.px, sim.py + 0.8, sim.pz, vfxAtlas.starGlint, 12, 5.4, 0.88, 5.0, 6.0);
        showBanner('力量强化激活！6秒内全队攻击 +35%、技能充能加速！', 2600);
        return;
      }

      if (kind === 'salvo') {
        if (sim.actionCds.salvo > 0) {
          sound.play('error');
          return;
        }
        const salvoDur = metaBonusesRef.current.awakeningDurationSec ?? 12.0;
        const salvoCd = Math.max(
          9,
          Math.round(
            22 *
              (metaBonusesRef.current.awakeningSalvoCdMult ?? 1.0) *
              (sim.activePacts?.has('keystone_overclock') ? 0.7 : 1.0),
          ),
        );
        sim.actionCds.salvo = salvoCd;
        sim.boostTimer = Math.max(sim.boostTimer, salvoDur);
        sound.play('levelup');
        triggerFovPunch(-3.8);
        spawnGroundDecalWave(sim.px, sim.py, sim.pz, vfxAtlas.arcaneRingDecal, 7.6, 0.62);
        spawnAuraColumn3D(sim.px, sim.py, sim.pz, 0xda77f2, 2.4, 6.8, 0.78);
        spawnOrbitBlades3D(sim.px, sim.py, sim.pz, 0xff6b9d, 6, 2.6, 0.85);
        spawnVortex3D(sim.px, sim.py, sim.pz, 0xff6b9d, 3.8, 5.4, 0.75, -1);
        spawnShockwaveTorus3D(sim.px, sim.py, sim.pz, 0xda77f2, 7.8, 0.56);
        spawnVfxLight3D(sim.px, sim.py, sim.pz, 0xda77f2, 4.4, 24, 0.65);
        spawnPixelParticles(sim.px, sim.py + 1.0, sim.pz, vfxAtlas.starGlint, 18, 6.8, 0.94, 5.6, 7.5);
        const lang = (prefsRef.current.language ?? 'zh') as 'zh' | 'en' | 'ja';
        const doubleCast = Boolean(sim.activePacts?.has('keystone_overclock'));
        const awakenedLabels: string[] = [];
        for (const f of sim.followers) {
          if (f.fainted) continue;
          const form = activateFollowerAwakening3D(f, salvoDur, { forceTerastal: false });
          if (form) awakenedLabels.push(form.name[lang]);
          f.cds = f.cds.map(() => 0);
          fireSkill(f, f.skills[0], true);
          if (doubleCast && f.skills[0]) {
            fireSkill(f, f.skills[1] ?? f.skills[0], true);
          }
        }
        const preview = awakenedLabels.slice(0, 3).join(' · ') + (awakenedLabels.length > 3 ? ` +${awakenedLabels.length - 3}` : '');
        const durTxt = `${Math.round(salvoDur)}s`;
        showBanner(
          lang === 'en'
            ? `SQUAD AWAKENING (${durTxt})! ${preview || 'Mega · G-Max · Terastal Unleashed!'}`
            : lang === 'ja'
              ? `全隊真形態覚醒（${Math.round(salvoDur)}秒）！${preview || 'メガ・キョダイ・テラス解放！'}`
              : `全队真形态觉醒（${Math.round(salvoDur)}秒）！${preview || '超级进化 · 超极巨 · 太晶化爆发！'}`,
          3400,
        );
        return;
      }

      if (kind === 'rescue_capture') {
        if (savePetsCountRef.current >= MAX_PET_SLOTS) {
          sound.play('error');
          showBanner(`📦 精灵球盒已满 (${MAX_PET_SLOTS}/${MAX_PET_SLOTS})，暂时无法接纳新伙伴！`, 3400);
          return;
        }
        const target = sim.enemies.find((e) => e.id === enemyId && e.isRescueTarget && e.rescueSaved && !e.beingCaptured);
        if (target) {
          startCaptureAnim3D(target, true);
        }
        return;
      }

      if (kind === 'recall_dodge') {
        const zeroCd = isDevCheatActive('zeroCooldown');
        if (!zeroCd && (sim.actionCds.whistle ?? 0) > 0) {
          sound.play('error');
          return;
        }
        sim.actionCds.whistle = zeroCd ? 0 : 7.5;
        // Check if any enemy telegraph or windup lunge was actively threatening the player or followers -> PERFECT DODGE!
        const hasActiveDanger = sim.enemies.some((e) => {
          if (e.hp <= 0 || e.knockedOut || e.isTrainer) return false;
          const tgs = [
            ...(e.skillTelegraph ? [e.skillTelegraph] : []),
            ...(e.extraTelegraphs ?? []),
          ];
          const tgNear = tgs.some((tg) => {
            if (Math.hypot(tg.x - sim.px, tg.z - sim.pz) <= tg.radius + 4.5) return true;
            return sim.followers.some((f) => !f.fainted && Math.hypot(tg.x - f.x, tg.z - f.z) <= tg.radius + 4.5);
          });
          const lungeNear =
            Boolean(e.lungeState) &&
            (Math.hypot(e.x - sim.px, e.z - sim.pz) <= 11.5 ||
              sim.followers.some((f) => !f.fainted && Math.hypot(e.x - f.x, e.z - f.z) <= 10.5));
          return tgNear || lungeNear;
        });
        for (let fi = 0; fi < sim.followers.length; fi++) {
          const fl = sim.followers[fi];
          if (fl.fainted) continue;
          const ang = (fi * Math.PI * 2) / Math.max(1, sim.followers.length);
          fl.evadeTimer = 1.25;
          fl.evadeSlotAng = ang;
          fl.dashTimer = 0;
          fl.invuln = Math.max(fl.invuln, 1.25);
          if (hasActiveDanger) {
            fl.cds = fl.cds.map((c) => Math.max(0, c - 2.5));
          }
          spawnPixelParticles(fl.x, fl.y + 0.8, fl.z, vfxAtlas.starGlint, 5, 3.0, 0.62, 3.2, 4.0);
        }
        sim.invuln = Math.max(sim.invuln, 0.75);
        if (hasActiveDanger) {
          addBondEnergy(sim, 22);
          sim.hp = Math.min(sim.maxHp, sim.hp + Math.round(sim.maxHp * 0.08));
          sound.play('levelup');
          spawnShockwaveTorus3D(sim.px, sim.py + 0.16, sim.pz, 0x3bc9db, 6.2, 0.44);
          sim.dmgPops.push({
            id: sim.nextId++,
            wx: sim.px,
            wy: sim.py + 2.8,
            wz: sim.pz,
            text: '✨ 完美闪避! -2.5s CD +22羁绊',
            color: '#66d9e8',
            life: 1.25,
          });
          showBanner('✨ 吹哨完美闪避！全队技能冷却 -2.5 秒、羁绊 +22%、恢复 8% 体力！', 2800);
        } else {
          sound.play('confirm');
          spawnShockwaveTorus3D(sim.px, sim.py + 0.14, sim.pz, 0x74c0fc, 4.6, 0.36);
          showBanner('🚨 吹响战术口哨！全队紧急回撤贴身并获得短暂闪避无敌！', 2000);
        }
        return;
      }

      if (kind === 'focus_target') {
        const candidates = sim.enemies
          .filter((e) => isCombatTargetableEnemy3D(e) && Math.hypot(e.x - sim.px, e.z - sim.pz) < 26)
          .sort((a, b) => {
            const score = (e: Enemy3D) =>
              (e.isShiny ? 400 : 0) +
              (e.isAlpha ? 260 : 0) +
              (!save.discoveredSpecies.includes(e.species) ? 220 : 0) +
              (e.isBoss ? 180 : 0) +
              (e.quality === 'epic' ? 120 : e.quality === 'elite' ? 75 : 0) -
              Math.hypot(e.x - sim.px, e.z - sim.pz) * 2.5;
            return score(b) - score(a);
          });
        if (candidates.length === 0) {
          sim.focusedEnemyId = null;
          sound.play('cancel');
          showBanner('🎯 附近没有可锁定的战斗目标，已解除集火标记。', 1600);
          return;
        }
        const curIdx = candidates.findIndex((e) => e.id === sim.focusedEnemyId);
        const nextTarget = curIdx === -1 ? candidates[0] : curIdx + 1 < candidates.length ? candidates[curIdx + 1] : null;
        if (!nextTarget) {
          sim.focusedEnemyId = null;
          sound.play('cancel');
          showBanner('🎯 已取消集火锁定，恢复自由索敌。', 1600);
          return;
        }
        sim.focusedEnemyId = nextTarget.id;
        sound.play('cursor');
        const spName =
          SPECIES_CATALOG[nextTarget.species]?.stageNames[nextTarget.stage] ??
          SPECIES_CATALOG[nextTarget.species]?.defaultName ??
          nextTarget.species;
        const tag = nextTarget.isShiny
          ? '★异色 '
          : nextTarget.isAlpha
            ? '[头目] '
            : !save.discoveredSpecies.includes(nextTarget.species)
              ? '🆕新图鉴 '
              : '';
        showBanner(`🎯 集火锁定：【${tag}${spName}】！全队优先攻击，投球也会优先捕捉它！`, 2400);
        return;
      }

      if (kind === 'mercy_toggle') {
        const nextMercy = !Boolean(sim.mercyMode || tacticsRef.current.mercyMode);
        sim.mercyMode = nextMercy;
        setTactics?.((t: any) => ({ ...t, mercyMode: nextMercy }));
        sound.play(nextMercy ? 'confirm' : 'cancel');
        showBanner(
          nextMercy
            ? '🤝 已开启【手下留情模式】！普通/新图鉴/异色野生怪最低保留 1 HP，绝不误杀！'
            : '⚔️ 已关闭【手下留情模式】，恢复全力输出！',
          2600,
        );
        return;
      }

      if (kind === 'bond_burst') {
        const zeroCd = isDevCheatActive('zeroCooldown');
        if (!zeroCd && (sim.bondEnergy ?? 0) < 100) {
          sound.play('error');
          showBanner(`💎 羁绊能量尚需蓄满（当前 ${Math.floor(sim.bondEnergy ?? 0)}%）！`, 1800);
          return;
        }
        const focusFollower =
          (followerId ? sim.followers.find((fl) => fl.id === followerId && !fl.fainted) : null) ??
          sim.followers.find((fl) => !fl.fainted) ??
          null;
        sim.bondEnergy = 0;
        sim.teraBurstTimer = 18.0;
        sim.teraFocusFollowerId = focusFollower?.id ?? '';
        sound.play('levelup');
        triggerFovPunch(-3.8);
        const bx = focusFollower?.x ?? sim.px;
        const by = focusFollower?.y ?? sim.py;
        const bz = focusFollower?.z ?? sim.pz;
        spawnAuraColumn3D(bx, by, bz, 0x66d9e8, 2.6, 8.2, 0.92);
        spawnShockwaveTorus3D(bx, by + 0.16, bz, 0x9775fa, 8.6, 0.65);
        spawnVfxLight3D(bx, by, bz, 0x66d9e8, 4.6, 26, 0.78);
        spawnPixelParticles(bx, by + 1.0, bz, vfxAtlas.iceShard, 14, 5.8, 0.92, 5.4, 4.6);
        spawnPixelParticles(bx, by + 1.0, bz, vfxAtlas.starGlint, 14, 6.2, 0.96, 5.8, 4.2);
        for (const fl of sim.followers) {
          if (fl.fainted) continue;
          activateFollowerAwakening3D(fl, 18.0, { forceTerastal: true });
          fl.cds = fl.cds.map(() => 0);
        }
        showBanner(
          focusFollower
            ? `💎 【${focusFollower.name}】太晶结晶化发动（18秒）！本体威力额外强化 + 全队招式 +55%、冷却 -30%！`
            : '💎 太晶结晶爆气发动（18秒）！全队招式威力 +55%、冷却 -30%、减伤 25%！',
          3400,
        );
        return;
      }

      if (kind === 'follower_cmd' && followerId) {
        const fl = sim.followers.find((x) => x.id === followerId);
        if (!fl || fl.fainted) {
          sound.play('error');
          showBanner('💫 该宝可梦正在精灵球内休整，暂时无法响应指令！', 1600);
          return;
        }
        const zeroCd = isDevCheatActive('zeroCooldown');
        if (!zeroCd && (fl.manualCmdCd ?? 0) > 0.1) {
          sound.play('error');
          showBanner(`⏱ ${fl.name} 专属号令冷却中（剩余 ${Math.ceil(fl.manualCmdCd ?? 0)}s）`, 1400);
          return;
        }
        fl.manualCmdCd = zeroCd ? 0 : 7.0;
        fl.cds = fl.cds.map(() => 0);
        const weatherDef = resolveWeatherSkillForFollower3D(fl.species, fl.skills);
        const needWeatherChange =
          weatherDef &&
          (!sim.battleWeatherOverride ||
            sim.battleWeatherOverride.timer <= 4.0 ||
            sim.battleWeatherOverride.id !== weatherDef.id);
        if (weatherDef && needWeatherChange) {
          activateBattleWeather3D(weatherDef.id, fl.name, fl.x, fl.y, fl.z);
          if (fl.skills[0]) {
            fireSkill(fl, fl.skills[0], true);
          }
          return;
        }
        // Otherwise unleash an empowered signature burst from THIS Pokémon immediately!
        sound.play('confirm');
        spawnAuraColumn3D(fl.x, fl.y, fl.z, 0xffd43b, 1.35, 4.4, 0.55);
        spawnPixelParticles(fl.x, fl.y + 0.8, fl.z, vfxAtlas.starGlint, 8, 4.4, 0.72, 3.8, 5.0);
        if (fl.skills[0]) {
          fireSkill(fl, fl.skills[0], true);
        }
        if (fl.skills[1]) {
          fireSkill(fl, fl.skills[1], false);
        }
        sim.dmgPops.push({
          id: sim.nextId++,
          wx: fl.x,
          wy: fl.y + 2.35,
          wz: fl.z,
          text: `⚡ ${fl.name} 立即出招!`,
          color: '#ffd43b',
          life: 0.9,
        });
        showBanner(`⚡ 号令【${fl.name}】立刻发动强力连招！`, 1800);
      }
    };

  return { vfxAtlas, spawnLoot3D, spawnPixelParticles, spawnGroundDecalWave, spawnGlowFlash, spawnSpriteBurst, spawnLightningBolt3D, spawnShockwaveTorus3D, spawnVortex3D, spawnDrainOrbs3D, spawnHazardPool3D, spawnTelegraphRing3D, spawnCritStar3D, spawnSlashArc3D, spawnIceCage3D, spawnStatusRing3D, spawnSupportLink3D, spawnAuraColumn3D, spawnShieldDome3D, spawnGroundPillar3D, spawnSkyMeteor3D, spawnTrainerSummonBall3D, spawnVfxLight3D, tickVfxLights3D, spawnSkillProjectile3D, damageEnemy3D, damageFollower3D, pickTargetForFollower, fireSkill, spawnEnemy3D, startCaptureAnim3D, detonateTacticalHazard3D };
}
