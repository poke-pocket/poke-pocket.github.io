import type { ArenaSharedCtx } from './arenaTypesAndProps';
import * as THREE from 'three';
import { POKEBALL_CATCH_STATS, ROOM_CATALOG, SPECIES_CATALOG, getPokemonPhysicalMetrics, getPokemonWorldScale3D } from '../../data/catalog';
import { HANDCRAFTED_SKILL_IDS, POKEMON_COMBAT_ROLES, SURVIVOR_SKILLS, getTerrainHeight3D, type PokemonType18, type SkillAilmentKind, type SurvivorSkillId, type SurvivorSkillMeta, type TargetPriority } from '../../data/survivorsTactics';
import { MAX_PET_SLOTS } from '../../utils/petEngine';
import { getSkillVfxAtlas } from '../../data/skillVfx3D';
import { type PetSkinId, type SpeciesId } from '../../types/pet';
import { GYM_BADGE_CATALOG, getElementalSynergyBonus, getSkinDef, type GymBadgeId } from '../../data/metaProgression';
import { sound } from '../../utils/sound';
import { getSolarEcologicalSpeciesPool } from '../TimeEcologyModal';
import { getWeatherCombatBonus } from '../../utils/weatherSystem';
import { BILLBOARD_PITCH_TILT, SHARED_ENTITY_SHADOW_MAT, UNIT_SHADOW_GEO, rollMonsterQuality, MONSTER_QUALITY_META, type ActiveFollower, type MonsterQuality, type Enemy3D, type Loot3D } from './arenaTypesAndProps';
import { disposeDynamicSpriteShadowMesh, updateDynamicSpriteShadow3D } from '../../world3d/dynamicSpriteShadow3D';
import { isDevCheatActive } from '../../utils/devMode';

/* eslint-disable @typescript-eslint/no-explicit-any */
export function createArenaCombatActions3D(rawCtx: Record<string, any>) {
  const { activeWorldRun, adventureStyleRef, buildResultSummary, camOrbitRef, captureFinishRef, comboRef, createSpriteEntity, diffMeta, endedRef, gameMode, getPixelTexture, liveOverlandCityRef, liveWeatherRef, metaBonusesRef, metaRef, onUpdateMeta, pausedRef, pet, prefsRef, regionMeta, save, savePetsCountRef, scene, selectedBallIdRef, setCaptureCutscene, setNearbyKoTarget, setResultSummary, shakeRef, showBanner, simRef, solarInfoRef, tacticsRef, triggerBattleActionRef } = rawCtx as ArenaSharedCtx;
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
        sp.position.set(x, y + 0.75, z);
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
      spawnPixelParticles(x, y, z, vfxAtlas.electricSpark, 6, 5.4, 0.85, 4.2, 12);
    };

    const spawnSkillProjectile3D = (opts: {
      x: number;
      y: number;
      z: number;
      vx: number;
      vy?: number;
      vz: number;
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
        (!HANDCRAFTED_SKILL_IDS.has(opts.skillId!) ||
          opts.skillId === 'hydro_pump' ||
          opts.skillId === 'flash_cannon' ||
          opts.skillId === 'sludge_bomb' ||
          opts.skillId === 'giga_drain' ||
          opts.skillId === 'brave_bird' ||
          opts.skillId === 'hyper_beam' ||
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

      scene.add(sprite, glow);
      sim.projectiles.push({
        x: opts.x,
        y: opts.y,
        z: opts.z,
        vx: opts.vx,
        vy: opts.vy ?? 0,
        vz: opts.vz,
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
      });
    };

    const damageEnemy3D = (
      en: Enemy3D,
      rawAmount: number,
      color = '#ffe066',
      sourceFollowerId?: string,
    ) => {
      const sim = simRef.current;
      if (!sim || en.hp <= 0) return;
      const vulnMult = (en.vulnerableTimer ?? 0) > 0 ? 1.28 : 1.0;
      const scaledAmount = Math.max(1, Math.round(rawAmount * vulnMult));
      const amount = isDevCheatActive('oneHitKill')
        ? Math.max(scaledAmount * 99, Math.ceil(en.hp) + 999)
        : scaledAmount;
      const actualDmg = Math.min(en.hp, amount);
      en.hp -= amount;
      en.aggroed = true;
      sim.totalDamage += actualDmg;
      const srcFollower = sourceFollowerId
        ? sim.followers.find((f) => f.id === sourceFollowerId)
        : undefined;
      if (srcFollower) {
        srcFollower.damageDealt += actualDmg;
      }
      en.hitFlash = 0.14;
      sound.play('impact');
      if (prefsRef.current.showDamageNumbers) {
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

      if (en.hp <= 0) {
        sim.kills += 1;
        comboRef.current.count += 1;
        comboRef.current.timer = 4.2;
        if (en.isBoss && prefsRef.current.screenShake) {
          shakeRef.current = Math.max(shakeRef.current, 0.55);
        }
        if (srcFollower) srcFollower.kills += 1;
        if (en.isTrainer) sim.trainersDefeated += 1;
        if (en.isStreetDuel) {
          sim.coins += 95;
          sim.xp += 20;
          sound.play('levelup');
          showBanner(`🏆 街头切磋获胜！赢得 ${en.trainerName ?? '对手'} 的赞赏与 +95 金币对战奖金！`, 3400);
        }

        const qMeta = MONSTER_QUALITY_META[en.quality];
        const lootMult = qMeta.lootMult * (en.isShiny ? 2.2 : 1.0);
        spawnSpriteBurst(
          en.x,
          en.y + en.worldScale * 0.55,
          en.z,
          vfxAtlas.explosionBurst,
          en.isBoss ? 4.2 : Math.max(1.9, en.worldScale * 0.95),
          0.32,
          0.6,
        );
        spawnPixelParticles(
          en.x,
          en.y,
          en.z,
          en.isBoss || en.isShiny || en.quality === 'epic' ? vfxAtlas.starGlint : vfxAtlas.koPuff,
          en.isBoss ? 12 : en.isShiny ? 10 : 5,
          en.isBoss ? 6.2 : 3.8,
          en.isBoss ? 1.1 : 0.8,
          3.4,
          7.5,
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
          // Award corresponding Kanto Gym Badge when defeating a Gym Leader!
          const leaderToBadge: Record<string, GymBadgeId> = {
            '馆主 小刚': 'boulder_badge',
            '馆主 小霞': 'cascade_badge',
            '馆主 马志士': 'thunder_badge',
            '馆主 莉佳': 'rainbow_badge',
            '劲敌 小茂': 'earth_badge',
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
            showBanner(`🏅 击败「${en.trainerName}」获得【${bDef?.name}】！${bDef?.perkText}！`, 4200);
          } else {
            showBanner(`击败敌方训练师「${en.trainerName}」！爆出丰厚金币与树果！`);
          }
        } else if (en.quality === 'epic' || Math.random() < 0.022) {
          spawnLoot3D(en.x - 0.5, en.z, 'berry', 18);
        } else if (Math.random() < 0.02) {
          spawnLoot3D(en.x - 0.5, en.z, 'magnet', 1);
        }

        // Defeated Boss / Shiny / Regional-Skin / Elite / Epic Pokémon fall knocked-out on the grass (capped at 2 simultaneous non-Boss catchables so encounters stay special!)
        const activeKoNonBoss = sim.enemies.filter((e) => e.knockedOut && !e.isBoss).length;
        const isCatchableKo =
          !en.isTrainer &&
          (en.isBoss ||
            (activeKoNonBoss < 2 &&
              (en.isShiny || Boolean(en.regionalSkin) || en.quality === 'elite' || en.quality === 'epic')));
        if (isCatchableKo) {
          en.knockedOut = true;
          const koMult = metaBonusesRef.current.koDurationMult;
          en.koTimer = en.isBoss
            ? 999999
            : Math.round(
                (en.isShiny ? 45 : en.regionalSkin ? 38 : en.quality === 'epic' ? 32 : 18) * koMult,
              );
          en.hp = 0;
          if (en.sprite) {
            en.sprite.rotation.z = Math.PI * 0.45; // lying knocked-out on its side on the grass!
            (en.sprite.material as THREE.MeshBasicMaterial).color.setHex(0xd0d6e6);
          }
          if (!en.auraRing) {
            const ring = new THREE.Mesh(
              new THREE.RingGeometry(en.worldScale * 0.34, en.worldScale * 0.5, 24),
              new THREE.MeshBasicMaterial({
                color: 0xffe066,
                transparent: true,
                opacity: 0.82,
                side: THREE.DoubleSide,
                depthWrite: false,
              }),
            );
            ring.rotation.x = -Math.PI / 2;
            ring.position.set(en.x, en.y + 0.1, en.z);
            scene.add(ring);
            en.auraRing = ring;
          } else {
            (en.auraRing.material as THREE.MeshBasicMaterial).color.setHex(0xffe066);
          }
          sound.play(en.isBoss ? 'levelup' : 'ko');
          const spTitle = SPECIES_CATALOG[en.species].stageNames[en.stage] ?? SPECIES_CATALOG[en.species].defaultName;
          const rSkinTag = en.regionalSkin ? `🏮[${getSkinDef(en.regionalSkin).name}] ` : '';
          const tagPrefix = en.isShiny ? '★异色 ' : rSkinTag || (qMeta.label ? `[${qMeta.label}] ` : '');
          showBanner(`✨ ${tagPrefix}${spTitle} 倒地昏迷！走近它即可投掷精灵球收服！`, 3600);
        } else {
          if (en.sprite) scene.remove(en.sprite);
          if (en.shadow) { scene.remove(en.shadow); disposeDynamicSpriteShadowMesh(en.shadow); }
          if (en.auraRing) scene.remove(en.auraRing);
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
      const srcPet = f.sourcePetId ? save.pets.find((p: any) => p.id === f.sourcePetId) : undefined;
      const itemArmorBonus =
        srcPet?.accessory === 'assault_vest' || srcPet?.accessory === 'eviolite'
          ? 0.12
          : srcPet?.accessory === 'metal_coat' || srcPet?.accessory === 'rocky_helmet'
            ? 0.08
            : 0;
      const totalMitigation = Math.min(
        0.82,
        roleMeta.armorReduction +
          shieldBonus +
          screenBonus +
          calmBonus +
          itemArmorBonus +
          metaBonusesRef.current.dmgReduction * 0.5,
      );
      const burnAttackerMult = attacker && (attacker.burnTimer ?? 0) > 0 ? 0.6 : 1.0;
      const takenDmg = Math.max(1, Math.round(rawDmg * burnAttackerMult * (1 - totalMitigation)));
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
        showBanner(`💫 ${f.name} 体力耗尽，返回精灵球休整（16秒后重返战场）！`, 2800);
      }
    };

    const pickTargetForFollower = (f: ActiveFollower, enemies: Enemy3D[], priority: TargetPriority): Enemy3D[] => {
      const alive = enemies.filter((e) => e.hp > 0 && Math.hypot(e.x - f.x, e.z - f.z) < 23);
      if (alive.length === 0) return [];
      if (priority === 'highest_hp') {
        return [...alive].sort((a, b) => (b.isBoss ? 99999 : b.hp) - (a.isBoss ? 99999 : a.hp));
      }
      if (priority === 'lowest_hp') return [...alive].sort((a, b) => a.hp - b.hp);
      if (priority === 'random') return [...alive].sort(() => Math.random() - 0.5);
      return [...alive].sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z));
    };

    const fireSkill = (f: ActiveFollower, skillId: SurvivorSkillId, salvoBonus: boolean) => {
      const sim = simRef.current;
      if (!sim) return;
      const meta = SURVIVOR_SKILLS[skillId];
      if (!meta) return;
      const tac = tacticsRef.current;
      const modeMult =
        (tac.castMode === 'charged' ? 1.32 : salvoBonus && tac.castMode === 'salvo' ? 1.2 : 1.0) *
        (sim.boostTimer > 0 ? 1.35 : 1.0) *
        ((sim.atkBuffTimer ?? 0) > 0 ? 1.35 : 1.0) *
        ((sim.calmMindTimer ?? 0) > 0 ? 1.24 : 1.0) *
        ((sim.helpingHandTimer ?? 0) > 0 ? 1.28 : 1.0);
      const syn = getElementalSynergyBonus(SPECIES_CATALOG[f.species].element, metaRef.current);
      const wMod = getWeatherCombatBonus(
        liveWeatherRef.current.kind,
        SPECIES_CATALOG[f.species].element,
        liveWeatherRef.current.intensity,
        liveWeatherRef.current.tempC,
      );
      const stabMult = meta.element === SPECIES_CATALOG[f.species].element ? 1.12 : 1.0;
      const critChance = ((sim.atkBuffTimer ?? 0) > 0 ? 0.25 : 0) + (meta.critBonus ?? 0);
      const isCrit = critChance > 0 && Math.random() < Math.min(0.75, critChance);
      const dmg = Math.round(
        sim.baseAtk *
          sim.atkMult *
          syn.atkMult *
          wMod.atkMult *
          stabMult *
          meta.powerMult *
          (0.82 + f.level * 0.14) *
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

      if (skillId === 'heal_bell') {
        const missingHp = Math.max(0, Math.round(sim.maxHp - sim.hp));
        const injuredFollowers = sim.followers.filter((fl) => !fl.fainted && fl.hp < fl.maxHp);
        const faintedFollowers = sim.followers.filter((fl) => fl.fainted);
        const rad = 4.8 + f.level * 0.65;
        const nearbyEnemies = sim.enemies.filter((en) => en.hp > 0 && Math.hypot(en.x - sim.px, en.z - sim.pz) < rad);
        // Never spam bell icon / green +++ / fake +HP text when everyone is full HP and no enemy is in range!
        if (missingHp <= 0 && injuredFollowers.length === 0 && faintedFollowers.length === 0 && nearbyEnemies.length === 0) {
          return;
        }
        const rawHeal = Math.round(sim.maxHp * Math.min(0.08, 0.036 + f.level * 0.007));
        const actualHeal = Math.min(missingHp, rawHeal);
        if (actualHeal > 0) {
          sim.hp = Math.min(sim.maxHp, sim.hp + actualHeal);
        }
        let squadHealedTotal = 0;
        const fHealPct = Math.min(0.16, 0.08 + f.level * 0.015);
        for (const fl of injuredFollowers) {
          const fAmt = Math.min(fl.maxHp - fl.hp, Math.max(4, Math.round(fl.maxHp * fHealPct)));
          if (fAmt > 0) {
            fl.hp = Math.min(fl.maxHp, fl.hp + fAmt);
            squadHealedTotal += fAmt;
            spawnPixelParticles(fl.x, fl.y + 0.5, fl.z, vfxAtlas.healPlus, 3, 1.8, 0.55, 3.6, 3.8);
          }
        }
        for (const fl of faintedFollowers) {
          fl.reviveTimer = Math.max(0.5, fl.reviveTimer - 2.5);
        }
        f.casts += 1;
        f.castAnim = 0.28;
        spawnGroundDecalWave(sim.px, sim.py, sim.pz, vfxAtlas.healCircleDecal, rad, 0.5);
        spawnGlowFlash(sim.px, sim.py, sim.pz, 0x69db7c, rad * 0.62, 0.38);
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
            en.x += ((en.x - sim.px) / d) * 2.4;
            en.z += ((en.z - sim.pz) / d) * 2.4;
          }
        }
        return;
      }

      if (skillId === 'iron_defense') {
        const nearbyEnemies = sim.enemies.filter((en) => en.hp > 0 && Math.hypot(en.x - f.x, en.z - f.z) < 9.5);
        if (nearbyEnemies.length === 0 && f.hp >= f.maxHp) return;
        f.casts += 1;
        f.castAnim = 0.28;
        f.shieldTimer = Math.max(f.shieldTimer ?? 0, 4.2);
        f.invuln = Math.max(f.invuln, 0.85);
        const selfHeal = Math.max(8, Math.round(f.maxHp * 0.12));
        f.hp = Math.min(f.maxHp, f.hp + selfHeal);
        spawnGroundDecalWave(f.x, f.y, f.z, vfxAtlas.waterWaveDecal, 5.2, 0.48);
        spawnGroundDecalWave(f.x, f.y + 0.08, f.z, vfxAtlas.arcaneRingDecal, 3.8, 0.42);
        spawnGlowFlash(f.x, f.y, f.z, 0x4dabf7, 3.6, 0.36);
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
              en.x += ((en.x - f.x) / d) * 2.2;
              en.z += ((en.z - f.z) / d) * 2.2;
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
        f.shieldTimer = Math.max(f.shieldTimer ?? 0, 3.5);
        sim.invuln = Math.max(sim.invuln, 0.85);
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
            sim.projectiles.splice(pi, 1);
            clearedShots += 1;
          }
        }
        const lowestAlly = sim.followers
          .filter((fl) => !fl.fainted && fl.hp < fl.maxHp)
          .sort((a, b) => a.hp / Math.max(1, a.maxHp) - b.hp / Math.max(1, b.maxHp))[0];
        if (lowestAlly) {
          lowestAlly.hp = Math.min(lowestAlly.maxHp, lowestAlly.hp + Math.max(6, Math.round(lowestAlly.maxHp * 0.1)));
          spawnPixelParticles(lowestAlly.x, lowestAlly.y + 0.6, lowestAlly.z, vfxAtlas.healPlus, 4, 2.0, 0.6, 3.6, 4.0);
        }
        spawnGroundDecalWave(sim.px, sim.py, sim.pz, vfxAtlas.arcaneRingDecal, 6.0, 0.52);
        spawnGlowFlash(sim.px, sim.py, sim.pz, 0x20c997, 4.8, 0.42);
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
              en.x += ((en.x - sim.px) / d) * 2.8;
              en.z += ((en.z - sim.pz) / d) * 2.8;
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
        sound.play('thunder');
        for (const en of nearbyEnemies) {
          en.paralyzeTimer = Math.max(en.paralyzeTimer ?? 0, en.isBoss ? 2.1 : 3.6);
          en.shootCd = Math.max(en.shootCd, 0) + (en.isBoss ? 0.6 : 1.4);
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
        spawnGroundDecalWave(sim.px, sim.py, sim.pz, vfxAtlas.waterWaveDecal, 6.2, 0.48);
        spawnGlowFlash(sim.px, sim.py, sim.pz, 0x66d9e8, 4.4, 0.36);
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
        spawnGroundDecalWave(f.x, f.y, f.z, vfxAtlas.fireBlastDecal, 4.4, 0.42);
        spawnGroundDecalWave(sim.px, sim.py, sim.pz, vfxAtlas.arcaneRingDecal, 5.0, 0.46);
        spawnGlowFlash(f.x, f.y, f.z, 0xff6b6b, 3.8, 0.36);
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
        f.shieldTimer = Math.max(f.shieldTimer ?? 0, 3.6);
        spawnGroundDecalWave(sim.px, sim.py, sim.pz, vfxAtlas.arcaneRingDecal, 5.8, 0.5);
        spawnGlowFlash(sim.px, sim.py, sim.pz, 0xda77f2, 4.4, 0.4);
        spawnPixelParticles(f.x, f.y + 0.8, f.z, vfxAtlas.starGlint, 8, 4.0, 0.68, 3.8, 5.0);
        if (prefsRef.current.showDamageNumbers) {
          sim.dmgPops.push({ id: sim.nextId++, wx: sim.px, wy: sim.py + 2.5, wz: sim.pz, text: '🔮冥想 威力/减伤↑', color: '#da77f2', life: 0.8 });
        }
        sound.play('happy');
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
          const a = Math.atan2(t.z - f.z, t.x - f.x) + (k - (wispCount - 1) / 2) * 0.14;
          spawnSkillProjectile3D({
            x: f.x,
            y: f.y + 1.1,
            z: f.z,
            vx: Math.cos(a) * 14.2,
            vz: Math.sin(a) * 14.2,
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
        spawnGlowFlash(f.x, f.y, f.z, 0x748ffc, 2.4, 0.26);
        sound.play('fireball');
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
          spawnPixelParticles(fl.x, fl.y + 0.5, fl.z, vfxAtlas.healPlus, 3, 2.0, 0.58, 3.6, 3.6);
        }
        sim.regenTimer = Math.max(sim.regenTimer ?? 0, 5.0);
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
            spawnPixelParticles(fl.x, fl.y + 0.5, fl.z, vfxAtlas.waterDrop, 3, 2.6, 0.56, 3.0, 7.0);
          }
        }
        spawnGroundDecalWave(sim.px, sim.py, sim.pz, vfxAtlas.waterWaveDecal, 5.6, 0.5);
        spawnGlowFlash(sim.px, sim.py, sim.pz, 0x74c0fc, 4.4, 0.4);
        if (prefsRef.current.showDamageNumbers) {
          sim.dmgPops.push({ id: sim.nextId++, wx: sim.px, wy: sim.py + 2.5, wz: sim.pz, text: '💧水流环 护盾+再生', color: '#74c0fc', life: 0.78 });
        }
        for (const en of nearbyEnemies) {
          const d = Math.hypot(en.x - sim.px, en.z - sim.pz);
          if (!en.isBoss && d > 0.1) {
            en.x += ((en.x - sim.px) / d) * 2.2;
            en.z += ((en.z - sim.pz) / d) * 2.2;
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
        for (const fl of sim.followers) {
          if (!fl.fainted) fl.shieldTimer = Math.max(fl.shieldTimer ?? 0, 4.5);
        }
        spawnGroundDecalWave(sim.px, sim.py, sim.pz, vfxAtlas.arcaneRingDecal, 6.4, 0.52);
        spawnGlowFlash(sim.px, sim.py, sim.pz, 0x748ffc, 5.2, 0.44);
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
        spawnGlowFlash(center.x, center.y, center.z, 0xc0eb75, 4.8, 0.42);
        spawnPixelParticles(center.x, center.y + 0.8, center.z, vfxAtlas.shadowWisp, 10, 4.4, 0.78, 3.2, 4.5);
        for (const en of cluster) {
          if (en.isBoss) {
            en.slowTimer = Math.max(en.slowTimer ?? 0, 2.2);
          } else {
            en.sleepTimer = Math.max(en.sleepTimer ?? 0, 3.2);
          }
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
            spawnPixelParticles(fl.x, fl.y + 0.7, fl.z, vfxAtlas.starGlint, 5, 3.6, 0.65, 3.8, 5.0);
          }
        }
        spawnGroundDecalWave(f.x, f.y, f.z, vfxAtlas.arcaneRingDecal, 5.6, 0.46);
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
        spawnGlowFlash(f.x, f.y, f.z, 0x7950f2, 4.5, 0.38);
        spawnPixelParticles(f.x, f.y + 0.7, f.z, vfxAtlas.starGlint, 10, 5.4, 0.78, 4.4, 6.5);
        for (const en of sim.enemies) {
          const d = Math.hypot(en.x - f.x, en.z - f.z);
          if (en.hp > 0 && !en.isBoss && d < 5.2 && d > 0.1) {
            en.x += ((en.x - f.x) / d) * 2.6;
            en.z += ((en.z - f.z) / d) * 2.6;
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
        spawnGlowFlash(f.x, f.y, f.z, 0xf06595, 5.0, 0.42);
        spawnPixelParticles(f.x, f.y + 0.8, f.z, vfxAtlas.healPlus, 7, 3.8, 0.68, 4.0, 5.0);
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
      const pickTypeVfx = (pt: PokemonType18) => {
        if (pt === 'electric') {
          return { frames: vfxAtlas.swiftStar, decal: vfxAtlas.electricRingDecal, particle: vfxAtlas.electricSpark, sfx: 'thunder' as const };
        }
        if (pt === 'fire') {
          return { frames: vfxAtlas.fireball, decal: vfxAtlas.fireBlastDecal, particle: vfxAtlas.emberPuff, sfx: 'fireball' as const };
        }
        if (pt === 'water' || pt === 'ice') {
          return { frames: vfxAtlas.dragonPulse, decal: vfxAtlas.waterWaveDecal, particle: vfxAtlas.waterDrop, sfx: 'water' as const };
        }
        if (pt === 'grass' || pt === 'bug') {
          return { frames: vfxAtlas.razorLeaf, decal: vfxAtlas.healCircleDecal, particle: vfxAtlas.starGlint, sfx: 'happy' as const };
        }
        if (pt === 'ghost' || pt === 'dark' || pt === 'poison') {
          return { frames: vfxAtlas.shadowStar, decal: vfxAtlas.arcaneRingDecal, particle: vfxAtlas.shadowWisp, sfx: 'fireball' as const };
        }
        if (pt === 'dragon' || pt === 'psychic' || pt === 'steel' || pt === 'stellar') {
          return { frames: vfxAtlas.dragonPulse, decal: vfxAtlas.arcaneRingDecal, particle: vfxAtlas.electricSpark, sfx: 'fireball' as const };
        }
        if (pt === 'fairy') {
          return { frames: vfxAtlas.swiftStar, decal: vfxAtlas.arcaneRingDecal, particle: vfxAtlas.starGlint, sfx: 'happy' as const };
        }
        return { frames: vfxAtlas.swiftStar, decal: vfxAtlas.fireBlastDecal, particle: vfxAtlas.starGlint, sfx: 'hit' as const };
      };

      const applyEnemyAilment3D = (en: Enemy3D, ail: SkillAilmentKind | undefined, chancePct = 100, srcX = f.x, srcZ = f.z) => {
        if (!ail || en.hp <= 0) return;
        if (chancePct < 100 && Math.random() * 100 > chancePct) return;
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
          if (prefsRef.current.showDamageNumbers) {
            sim.dmgPops.push({ id: sim.nextId++, wx: en.x, wy: en.y + 2.0, wz: en.z, text: '❄️冰冻减速', color: '#99e9f2', life: 0.62 });
          }
        } else if (ail === 'weaken') {
          en.vulnerableTimer = Math.max(en.vulnerableTimer ?? 0, 5.2);
          en.slowTimer = Math.max(en.slowTimer ?? 0, 2.4);
          if (prefsRef.current.showDamageNumbers) {
            sim.dmgPops.push({ id: sim.nextId++, wx: en.x, wy: en.y + 2.0, wz: en.z, text: '🔻破防+28%', color: '#ffa94d', life: 0.64 });
          }
        } else if (ail === 'flinch' || ail === 'confuse') {
          en.slowTimer = Math.max(en.slowTimer ?? 0, 2.0);
          if (!en.isBoss) {
            const d = Math.hypot(en.x - srcX, en.z - srcZ) || 1;
            en.x += ((en.x - srcX) / d) * 2.2;
            en.z += ((en.z - srcZ) / d) * 2.2;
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
            spawnPixelParticles(fl.x, fl.y + 0.5, fl.z, vfxAtlas.healPlus, 3, 1.8, 0.55, 3.4, 3.8);
          }
          sim.regenTimer = Math.max(sim.regenTimer ?? 0, 4.5);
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
            if (!fl.fainted) fl.shieldTimer = Math.max(fl.shieldTimer ?? 0, 4.2);
          }
          for (let pi = sim.projectiles.length - 1; pi >= 0; pi--) {
            const pr = sim.projectiles[pi];
            if (pr.fromEnemy && Math.hypot(pr.x - sim.px, pr.z - sim.pz) < 5.5) {
              scene.remove(pr.sprite);
              scene.remove(pr.glow);
              sim.projectiles.splice(pi, 1);
            }
          }
          spawnGroundDecalWave(sim.px, sim.py, sim.pz, vfxAtlas.arcaneRingDecal, 5.8, 0.48);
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
            spawnPixelParticles(en.x, en.y + 0.8, en.z, tv.particle, 4, 3.2, 0.62, 2.8, 7.0);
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
          spawnGlowFlash(f.x, f.y, f.z, m.hex, 4.6, 0.36);
          for (const en of affected) {
            en.vulnerableTimer = Math.max(en.vulnerableTimer ?? 0, 5.5);
            en.slowTimer = Math.max(en.slowTimer ?? 0, 2.8);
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
        sim.calmMindTimer = Math.max(sim.calmMindTimer ?? 0, 5.0);
        sim.helpingHandTimer = Math.max(sim.helpingHandTimer ?? 0, 4.0);
        for (const fl of sim.followers) {
          if (fl.id !== f.id && !fl.fainted) {
            fl.cds = fl.cds.map((cd) => cd * 0.62);
            spawnPixelParticles(fl.x, fl.y + 0.6, fl.z, vfxAtlas.starGlint, 3, 2.8, 0.55, 3.2, 5.0);
          }
        }
        spawnGroundDecalWave(sim.px, sim.py, sim.pz, tv.decal, 6.4, 0.5);
        spawnGlowFlash(sim.px, sim.py, sim.pz, m.hex, 4.8, 0.4);
        if (prefsRef.current.showDamageNumbers) {
          sim.dmgPops.push({ id: sim.nextId++, wx: sim.px, wy: sim.py + 2.55, wz: sim.pz, text: `✨${m.name} 全队增幅`, color: m.color, life: 0.78 });
        }
        sound.play('happy');
      };

      if (!HANDCRAFTED_SKILL_IDS.has(skillId) && meta.category === 'support') {
        executeNationalSupportSkill3D(meta);
        return;
      }

      if (targets.length === 0) return;

      // Face primary target & trigger lively cast bounce!
      f.facingLeft = targets[0].x < f.x;
      f.castAnim = 0.24;
      f.casts += 1;

      if (!HANDCRAFTED_SKILL_IDS.has(skillId)) {
        const tv = pickTypeVfx(meta.pokemonType);
        const charged = tac.castMode === 'charged';
        const beh = meta.behavior;

        if (beh === 'sky_strike') {
          const strikeCount = Math.min(targets.length, 1 + Math.floor(f.level / 2) + (charged ? 1 : 0));
          for (let i = 0; i < strikeCount; i++) {
            const t = targets[i];
            if (meta.pokemonType === 'electric' || meta.pokemonType === 'flying' || meta.pokemonType === 'stellar') {
              spawnLightningBolt3D(t.x, t.y, t.z, meta.hex);
            } else {
              spawnSpriteBurst(t.x, t.y + 1.5, t.z, vfxAtlas.explosionBurst, charged ? 3.2 : 2.5, 0.34, 0.45);
              spawnGroundDecalWave(t.x, t.y, t.z, tv.decal, 3.1, 0.4);
              spawnGlowFlash(t.x, t.y, t.z, meta.hex, 2.8, 0.3);
              spawnPixelParticles(t.x, t.y + 0.6, t.z, tv.particle, 6, 4.8, 0.74, 3.8, 10);
            }
            damageEnemy3D(t, dmg, meta.color, f.id);
            applyEnemyAilment3D(t, meta.ailment, meta.ailmentChance ?? 25, t.x, t.z);
          }
          sound.play(tv.sfx);
          return;
        }
        if (beh === 'nova_ring' || beh === 'orbit_guard') {
          const rad = (beh === 'orbit_guard' ? 4.8 : 5.6 + f.level * 0.65) * (charged ? 1.22 : 1.0);
          spawnGroundDecalWave(f.x, f.y, f.z, tv.decal, rad, 0.46);
          spawnGroundDecalWave(f.x, f.y + 0.08, f.z, tv.decal, rad * 0.68, 0.34);
          spawnGlowFlash(f.x, f.y, f.z, meta.hex, rad * 0.65, 0.36);
          spawnPixelParticles(f.x, f.y + 0.5, f.z, tv.particle, 9, 5.4, 0.74, 4.0, 10.5);
          for (const en of sim.enemies) {
            const d = Math.hypot(en.x - f.x, en.z - f.z);
            if (d < rad && en.hp > 0) {
              damageEnemy3D(en, dmg, meta.color, f.id);
              applyEnemyAilment3D(en, meta.ailment, meta.ailmentChance ?? 25, f.x, f.z);
              if (!en.isBoss && d > 0.1) {
                en.x += ((en.x - f.x) / d) * 2.1;
                en.z += ((en.z - f.z) / d) * 2.1;
              }
            }
          }
          if (beh === 'orbit_guard') {
            for (let k = 0; k < 4; k++) {
              const a = (k * Math.PI) / 2 + sim.elapsed * 2.5;
              spawnSkillProjectile3D({
                x: f.x, y: f.y + 1.0, z: f.z,
                vx: Math.cos(a) * 14.5, vz: Math.sin(a) * 14.5,
                dmg: Math.max(4, Math.round(dmg * 0.55)),
                radius: 0.52, pierce: 2, life: 0.75,
                colorHex: meta.hex, scale: 1.25, frames: tv.frames,
                ownerId: f.id, skillId,
                ailment: meta.ailment, ailmentChance: meta.ailmentChance,
              });
            }
          }
          sound.play(tv.sfx);
          return;
        }
        if (beh === 'dash_strike') {
          const t = targets[0];
          const distT = Math.hypot(t.x - f.x, t.z - f.z);
          if (distT < 4.8) {
            spawnSpriteBurst(t.x, t.y + 1.0, t.z, vfxAtlas.explosionBurst, 2.1, 0.28, 0.35);
            spawnGroundDecalWave(t.x, t.y, t.z, tv.decal, 2.6, 0.32);
            spawnPixelParticles(t.x, t.y + 0.6, t.z, tv.particle, 6, 4.6, 0.68, 3.2, 9.5);
            damageEnemy3D(t, dmg, meta.color, f.id);
            applyEnemyAilment3D(t, meta.ailment, meta.ailmentChance ?? 25, f.x, f.z);
            if (!t.isBoss && distT > 0.1) {
              t.x += ((t.x - f.x) / distT) * 2.4;
              t.z += ((t.z - f.z) / distT) * 2.4;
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
          sound.play(tv.sfx);
          return;
        }
        if (beh === 'multi_hit_burst' || beh === 'fan_cone') {
          const t0 = targets[0];
          const baseAng = Math.atan2(t0.z - f.z, t0.x - f.x);
          const shots = beh === 'multi_hit_burst' ? Math.min(5, Math.max(2, meta.hitCount ?? 3)) : charged ? 5 : 3;
          const spread = beh === 'multi_hit_burst' ? 0.12 : 0.22;
          const perShotDmg = Math.max(4, Math.round(dmg / (shots * 0.52)));
          for (let k = 0; k < shots; k++) {
            const a = baseAng + (k - (shots - 1) / 2) * spread;
            spawnSkillProjectile3D({
              x: f.x, y: f.y + 1.02, z: f.z,
              vx: Math.cos(a) * 18.2, vz: Math.sin(a) * 18.2,
              dmg: perShotDmg, radius: 0.5, pierce: 2, life: 1.25,
              colorHex: meta.hex, scale: 1.32, frames: tv.frames,
              ownerId: f.id, skillId,
              ailment: meta.ailment, ailmentChance: meta.ailmentChance,
              lifestealPct: meta.drainPct,
            });
          }
          spawnGlowFlash(f.x, f.y, f.z, meta.hex, 1.8, 0.22);
          sound.play(tv.sfx);
          return;
        }
        // piercing_beam / drain_siphon / splash_bomb / homing_orb
        const isBeam = beh === 'piercing_beam';
        const isBomb = beh === 'splash_bomb';
        const isDrain = beh === 'drain_siphon';
        const count = Math.min(targets.length, isBeam || isBomb ? 1 + Math.floor(f.level / 4) : 1 + Math.floor(f.level / 2));
        for (let i = 0; i < count; i++) {
          const t = targets[i];
          const dx = t.x - f.x;
          const dy = t.y - f.y;
          const dz = t.z - f.z;
          const d3 = Math.hypot(dx, dy, dz) || 1;
          const spd = isBeam ? 23.0 : isBomb ? 15.0 : 19.2;
          const sc = (isBeam ? 2.2 : isBomb ? 1.8 : 1.48) * (charged ? 1.24 : 1.0);
          spawnSkillProjectile3D({
            x: f.x, y: f.y + 1.05, z: f.z,
            vx: (dx / d3) * spd, vy: (dy / d3) * spd, vz: (dz / d3) * spd,
            dmg, radius: sc * 0.42,
            pierce: isBeam ? 6 : isDrain ? 3 : 2,
            life: 1.45, colorHex: meta.hex, scale: sc, frames: tv.frames,
            ownerId: f.id, skillId,
            splashRadius: isBomb ? 2.6 : undefined,
            lifestealPct: isDrain ? (meta.drainPct ?? 0.28) : meta.drainPct,
            knockback: isBeam ? 2.2 : isBomb ? 1.8 : undefined,
            ailment: meta.ailment, ailmentChance: meta.ailmentChance,
          });
        }
        spawnGlowFlash(f.x, f.y, f.z, meta.hex, 1.7, 0.22);
        sound.play(tv.sfx);
        return;
      }

      if (skillId === 'thunderbolt') {
        const count = Math.min(targets.length, f.level + (tac.castMode === 'charged' ? 2 : 1));
        for (let i = 0; i < count; i++) {
          const t = targets[i];
          spawnLightningBolt3D(t.x, t.y, t.z, meta.hex);
          damageEnemy3D(t, dmg, meta.color, f.id);
        }
        sound.play('thunder');
      } else if (skillId === 'water_pulse') {
        const rad = (5.4 + f.level * 0.85) * (tac.castMode === 'charged' ? 1.25 : 1.0);
        spawnGroundDecalWave(f.x, f.y, f.z, vfxAtlas.waterWaveDecal, rad, 0.46);
        spawnGroundDecalWave(f.x, f.y + 0.08, f.z, vfxAtlas.waterWaveDecal, rad * 0.72, 0.34);
        spawnGlowFlash(f.x, f.y, f.z, 0x339af0, rad * 0.68, 0.38);
        spawnPixelParticles(f.x, f.y, f.z, vfxAtlas.waterDrop, 10, 6.2, 0.82, 4.8, 12.5);
        for (const en of sim.enemies) {
          const d = Math.hypot(en.x - f.x, en.z - f.z);
          if (d < rad && en.hp > 0) {
            damageEnemy3D(en, dmg, meta.color, f.id);
            if (!en.isBoss && d > 0.1) {
              en.x += ((en.x - f.x) / d) * 2.6;
              en.z += ((en.z - f.z) / d) * 2.6;
            }
          }
        }
        sound.play('water');
      } else if (skillId === 'shadow_star') {
        const rays = 4 + f.level * 2;
        const sc = tac.castMode === 'charged' ? 1.85 : 1.45;
        spawnGroundDecalWave(f.x, f.y, f.z, vfxAtlas.arcaneRingDecal, 2.3, 0.32);
        for (let i = 0; i < rays; i++) {
          const a = (i * Math.PI * 2) / rays + sim.elapsed;
          spawnSkillProjectile3D({
            x: f.x,
            y: f.y + 1.05,
            z: f.z,
            vx: Math.cos(a) * 14.2,
            vz: Math.sin(a) * 14.2,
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
        sound.play('water');
      } else if (skillId === 'earthquake') {
        const rad = (6.0 + f.level * 0.9) * (tac.castMode === 'charged' ? 1.25 : 1.0);
        spawnGroundDecalWave(f.x, f.y, f.z, vfxAtlas.waterWaveDecal, rad, 0.5);
        spawnGlowFlash(f.x, f.y, f.z, meta.hex, rad * 0.65, 0.4);
        spawnPixelParticles(f.x, f.y + 0.3, f.z, vfxAtlas.electricSpark, 12, 6.8, 0.72, 5.2, 13.5);
        for (const en of sim.enemies) {
          const d = Math.hypot(en.x - f.x, en.z - f.z);
          if (d < rad && en.hp > 0) {
            damageEnemy3D(en, dmg, meta.color, f.id);
            if (!en.isBoss && d > 0.1) {
              en.x += ((en.x - f.x) / d) * 3.1;
              en.z += ((en.z - f.z) / d) * 3.1;
            }
          }
        }
        sound.play('hit');
      } else if (skillId === 'sacred_fire') {
        const count = Math.min(targets.length, 1 + Math.floor((f.level + 1) / 2));
        for (let i = 0; i < count; i++) {
          const t = targets[i];
          spawnLightningBolt3D(t.x, t.y, t.z, 0xff6b6b);
          spawnGlowFlash(t.x, t.y, t.z, 0xff922b, 3.6, 0.42);
          spawnPixelParticles(t.x, t.y + 0.6, t.z, vfxAtlas.electricSpark, 10, 5.5, 0.75, 4.8, 9.0);
          for (const en of sim.enemies) {
            if (en.hp > 0 && Math.hypot(en.x - t.x, en.z - t.z) < 3.4) {
              damageEnemy3D(en, en === t ? dmg : Math.round(dmg * 0.62), meta.color, f.id);
            }
          }
        }
        sound.play('fireball');
      } else if (skillId === 'dark_ruin' || skillId === 'psychic_nova') {
        const t = targets[0];
        const baseAng = Math.atan2(t.z - f.z, t.x - f.x);
        const rays = skillId === 'dark_ruin' ? 3 + Math.floor(f.level / 2) : 4 + Math.floor(f.level / 2);
        const spread = skillId === 'dark_ruin' ? 0.24 : 0.2;
        const sc = (skillId === 'dark_ruin' ? 1.9 : 1.65) * (tac.castMode === 'charged' ? 1.25 : 1.0);
        for (let i = 0; i < rays; i++) {
          const offset = (i - (rays - 1) / 2) * spread;
          const a = baseAng + offset;
          spawnSkillProjectile3D({
            x: f.x,
            y: f.y + 1.05,
            z: f.z,
            vx: Math.cos(a) * 16.5,
            vz: Math.sin(a) * 16.5,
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
        spawnGlowFlash(f.x, f.y, f.z, meta.hex, 1.8, 0.24);
        sound.play('thunder');
      } else if (skillId === 'moonblast') {
        const t = targets[0];
        const dx = t.x - f.x;
        const dy = t.y - f.y;
        const dz = t.z - f.z;
        const d3 = Math.hypot(dx, dy, dz) || 1;
        spawnSkillProjectile3D({
          x: f.x,
          y: f.y + 1.15,
          z: f.z,
          vx: (dx / d3) * 15.5,
          vy: (dy / d3) * 15.5,
          vz: (dz / d3) * 15.5,
          dmg,
          radius: 1.05,
          pierce: 2,
          life: 1.45,
          colorHex: meta.hex,
          scale: 2.15,
          frames: vfxAtlas.swiftStar,
          ownerId: f.id,
          skillId,
        });
        if (sim.hp < sim.maxHp) {
          sim.hp = Math.min(sim.maxHp, sim.hp + Math.max(1, Math.round(sim.maxHp * 0.012)));
        }
        const lowestAlly = sim.followers
          .filter((fl) => !fl.fainted && fl.hp < fl.maxHp)
          .sort((a, b) => a.hp / Math.max(1, a.maxHp) - b.hp / Math.max(1, b.maxHp))[0];
        if (lowestAlly) {
          lowestAlly.hp = Math.min(lowestAlly.maxHp, lowestAlly.hp + Math.max(3, Math.round(lowestAlly.maxHp * 0.03)));
        }
        spawnGlowFlash(f.x, f.y, f.z, meta.hex, 1.7, 0.26);
        sound.play('happy');
      } else if (skillId === 'blizzard') {
        const rad = (6.2 + f.level * 0.85) * (tac.castMode === 'charged' ? 1.25 : 1.0);
        spawnGroundDecalWave(f.x, f.y, f.z, vfxAtlas.waterWaveDecal, rad, 0.52);
        spawnGroundDecalWave(f.x, f.y + 0.08, f.z, vfxAtlas.arcaneRingDecal, rad * 0.78, 0.42);
        spawnGlowFlash(f.x, f.y, f.z, 0x99e9f2, rad * 0.72, 0.42);
        spawnPixelParticles(f.x, f.y + 0.4, f.z, vfxAtlas.starGlint, 14, 6.8, 0.82, 4.6, 8.5);
        for (const en of sim.enemies) {
          const d = Math.hypot(en.x - f.x, en.z - f.z);
          if (d < rad && en.hp > 0) {
            damageEnemy3D(en, dmg, meta.color, f.id);
            en.slowTimer = Math.max(en.slowTimer ?? 0, 3.2);
            if (!en.isBoss && d > 0.1) {
              en.x += ((en.x - f.x) / d) * 1.6;
              en.z += ((en.z - f.z) / d) * 1.6;
            }
          }
        }
        sound.play('water');
      } else if (skillId === 'dazzling_gleam') {
        const rad = (6.5 + f.level * 0.75) * (tac.castMode === 'charged' ? 1.25 : 1.0);
        spawnGroundDecalWave(f.x, f.y, f.z, vfxAtlas.arcaneRingDecal, rad, 0.48);
        spawnGlowFlash(f.x, f.y, f.z, 0xf06595, rad * 0.75, 0.38);
        spawnPixelParticles(f.x, f.y + 0.7, f.z, vfxAtlas.starGlint, 14, 7.2, 0.88, 4.2, 6.5);
        for (const en of sim.enemies) {
          const d = Math.hypot(en.x - f.x, en.z - f.z);
          if (d < rad && en.hp > 0) {
            damageEnemy3D(en, dmg, meta.color, f.id);
            if (!en.isBoss && d > 0.1) {
              en.x += ((en.x - f.x) / d) * 2.5;
              en.z += ((en.z - f.z) / d) * 2.5;
            }
          }
        }
        for (const fl of sim.followers) {
          if (!fl.fainted && fl.hp < fl.maxHp && Math.hypot(fl.x - f.x, fl.z - f.z) < 7.5) {
            fl.hp = Math.min(fl.maxHp, fl.hp + Math.max(3, Math.round(fl.maxHp * 0.045)));
          }
        }
        sound.play('happy');
      } else if (skillId === 'bug_buzz') {
        const rad = (5.8 + f.level * 0.8) * (tac.castMode === 'charged' ? 1.25 : 1.0);
        spawnGroundDecalWave(f.x, f.y, f.z, vfxAtlas.healCircleDecal, rad, 0.46);
        spawnGroundDecalWave(f.x, f.y + 0.08, f.z, vfxAtlas.waterWaveDecal, rad * 0.68, 0.34);
        spawnGlowFlash(f.x, f.y, f.z, 0x94d82d, rad * 0.65, 0.36);
        spawnPixelParticles(f.x, f.y + 0.5, f.z, vfxAtlas.electricSpark, 10, 6.4, 0.72, 3.6, 8.0);
        for (const en of sim.enemies) {
          const d = Math.hypot(en.x - f.x, en.z - f.z);
          if (d < rad && en.hp > 0) {
            damageEnemy3D(en, dmg, meta.color, f.id);
            en.slowTimer = Math.max(en.slowTimer ?? 0, 1.6);
            if (!en.isBoss && d > 0.1) {
              en.x += ((en.x - f.x) / d) * 2.2;
              en.z += ((en.z - f.z) / d) * 2.2;
            }
          }
        }
        sound.play('thunder');
      } else if (skillId === 'draco_meteor') {
        const count = Math.min(targets.length, 2 + Math.min(3, Math.floor((f.level + 1) / 2)));
        for (let i = 0; i < count; i++) {
          const t = targets[i];
          spawnSpriteBurst(t.x, t.y + 1.5, t.z, vfxAtlas.explosionBurst, 3.4, 0.38, 0.45);
          spawnGroundDecalWave(t.x, t.y, t.z, vfxAtlas.fireBlastDecal, 3.8, 0.46);
          spawnGlowFlash(t.x, t.y, t.z, 0x748ffc, 3.8, 0.38);
          spawnPixelParticles(t.x, t.y + 1.2, t.z, vfxAtlas.emberPuff, 10, 6.2, 0.9, 5.2, 11.5);
          for (const en of sim.enemies) {
            if (en.hp > 0 && Math.hypot(en.x - t.x, en.z - t.z) < 3.6) {
              damageEnemy3D(en, en === t ? dmg : Math.round(dmg * 0.68), meta.color, f.id);
            }
          }
        }
        if (prefsRef.current.screenShake) shakeRef.current = Math.max(shakeRef.current, 0.22);
        sound.play('fireball');
      } else if (skillId === 'stone_edge') {
        const count = Math.min(targets.length, 2 + Math.floor(f.level / 2));
        for (let i = 0; i < count; i++) {
          const t = targets[i];
          const isCrit = Math.random() < 0.45;
          const hitDmg = isCrit ? Math.round(dmg * 1.55) : dmg;
          spawnSpriteBurst(t.x, t.y + 1.0, t.z, vfxAtlas.slashSpark, isCrit ? 2.6 : 2.0, 0.28);
          spawnGroundDecalWave(t.x, t.y, t.z, vfxAtlas.fireBlastDecal, 2.4, 0.32);
          spawnPixelParticles(t.x, t.y + 0.5, t.z, vfxAtlas.koPuff, 7, 5.0, 0.78, 4.6, 13.0);
          damageEnemy3D(t, hitDmg, isCrit ? '#ffe066' : meta.color, f.id);
          if (isCrit && prefsRef.current.showDamageNumbers) {
            sim.dmgPops.push({ id: sim.nextId++, wx: t.x, wy: t.y + 2.4, wz: t.z, text: '💥要害!', color: '#ffe066', life: 0.55 });
          }
          if (!t.isBoss) {
            const kd = Math.hypot(t.x - f.x, t.z - f.z) || 1;
            t.x += ((t.x - f.x) / kd) * 2.1;
            t.z += ((t.z - f.z) / kd) * 2.1;
          }
        }
        sound.play('hit');
      } else if (skillId === 'volt_tackle') {
        const count = Math.min(targets.length, 2 + Math.min(4, f.level));
        for (let i = 0; i < count; i++) {
          const t = targets[i];
          spawnLightningBolt3D(t.x, t.y, t.z, 0xffec99);
          damageEnemy3D(t, dmg, meta.color, f.id);
        }
        spawnGroundDecalWave(f.x, f.y, f.z, vfxAtlas.electricRingDecal, 4.6, 0.38);
        spawnGlowFlash(f.x, f.y, f.z, 0xfab005, 3.6, 0.32);
        for (const en of sim.enemies) {
          const d = Math.hypot(en.x - f.x, en.z - f.z);
          if (en.hp > 0 && d < 4.6) {
            damageEnemy3D(en, Math.round(dmg * 0.6), meta.color, f.id);
          }
        }
        sound.play('thunder');
      } else if (skillId === 'close_combat') {
        const t = targets[0];
        const hitDmg = Math.round(dmg * 0.42);
        for (let h = 0; h < 3; h++) {
          const ox = (Math.random() - 0.5) * 1.1;
          const oz = (Math.random() - 0.5) * 1.1;
          spawnSpriteBurst(t.x + ox, t.y + 0.9 + h * 0.25, t.z + oz, vfxAtlas.slashSpark, 1.9, 0.24);
          if (t.hp > 0) damageEnemy3D(t, hitDmg, meta.color, f.id);
        }
        spawnGroundDecalWave(t.x, t.y, t.z, vfxAtlas.fireBlastDecal, 3.2, 0.34);
        for (const en of sim.enemies) {
          const d = Math.hypot(en.x - t.x, en.z - t.z);
          if (en !== t && en.hp > 0 && d < 3.2) {
            damageEnemy3D(en, Math.round(dmg * 0.55), meta.color, f.id);
            if (!en.isBoss && d > 0.1) {
              en.x += ((en.x - f.x) / d) * 2.5;
              en.z += ((en.z - f.z) / d) * 2.5;
            }
          }
        }
        if (!t.isBoss) {
          const kd = Math.hypot(t.x - f.x, t.z - f.z) || 1;
          t.x += ((t.x - f.x) / kd) * 3.0;
          t.z += ((t.z - f.z) / kd) * 3.0;
        }
        sound.play('hit');
      } else if (skillId === 'flamethrower') {
        const t = targets[0];
        const baseAng = Math.atan2(t.z - f.z, t.x - f.x);
        const jets = 4 + Math.min(3, Math.floor(f.level / 2));
        for (let i = 0; i < jets; i++) {
          const offset = (i - (jets - 1) / 2) * 0.16;
          const a = baseAng + offset;
          spawnSkillProjectile3D({
            x: f.x,
            y: f.y + 1.0,
            z: f.z,
            vx: Math.cos(a) * 15.8,
            vz: Math.sin(a) * 15.8,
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
        }
        spawnGlowFlash(f.x, f.y, f.z, 0xff6b2b, 2.0, 0.25);
        spawnPixelParticles(f.x, f.y + 0.8, f.z, vfxAtlas.emberPuff, 6, 4.4, 0.72, 2.4, 7.0);
        sound.play('fireball');
      } else {
        const count =
          skillId === 'swift_volley' || skillId === 'giga_drain'
            ? Math.min(targets.length, 2 + Math.floor(f.level / 2))
            : skillId === 'hyper_beam' || skillId === 'hydro_pump' || skillId === 'flash_cannon'
              ? Math.min(targets.length, 1 + Math.floor(f.level / 4))
              : Math.min(targets.length, 1 + Math.floor((f.level + 1) / 2));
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
          skillId === 'dragon_pulse' ||
          skillId === 'solar_beam' ||
          skillId === 'ice_beam' ||
          skillId === 'hydro_pump' ||
          skillId === 'flash_cannon' ||
          skillId === 'hyper_beam'
            ? vfxAtlas.dragonPulse
            : skillId === 'fireball'
              ? vfxAtlas.fireball
              : skillId === 'sludge_bomb'
                ? vfxAtlas.shadowStar
                : skillId === 'giga_drain'
                  ? vfxAtlas.razorLeaf
                  : vfxAtlas.swiftStar;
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
        for (let i = 0; i < count; i++) {
          const t = targets[i];
          const dx = t.x - f.x;
          const dy = t.y - f.y;
          const dz = t.z - f.z;
          const d3 = Math.hypot(dx, dy, dz) || 1;
          spawnSkillProjectile3D({
            x: f.x,
            y: f.y + 1.05,
            z: f.z,
            vx: (dx / d3) * speed,
            vy: (dy / d3) * speed,
            vz: (dz / d3) * speed,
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
        }
        if (skillId === 'hydro_pump') {
          spawnGroundDecalWave(f.x, f.y, f.z, vfxAtlas.waterWaveDecal, 3.2, 0.32);
        } else if (skillId === 'hyper_beam' && prefsRef.current.screenShake) {
          shakeRef.current = Math.max(shakeRef.current, 0.2);
        }
        spawnGlowFlash(f.x, f.y, f.z, meta.hex, 1.6, 0.22);
        sound.play(skillId === 'ice_beam' || skillId === 'hydro_pump' ? 'water' : skillId === 'giga_drain' ? 'happy' : 'fireball');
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
        isStreetDuel?: boolean;
        trainerSprite?: string;
        trainerName?: string;
        isAquatic?: boolean;
      },
    ) => {
      const sim = simRef.current;
      if (!sim) return;
      const isBoss = Boolean(opts?.isBoss);
      const isTrainer = Boolean(opts?.isTrainer);
      const isStreetDuel = Boolean(opts?.isStreetDuel);
      const isAquatic = Boolean(opts?.isAquatic);
      let species: SpeciesId = rawSpecies;
      if (!isBoss && !isTrainer && !isAquatic && adventureStyleRef.current === 'care_world' && Math.random() < 0.62) {
        const ecoPool = getSolarEcologicalSpeciesPool(solarInfoRef.current.phase);
        if (ecoPool.length > 0) {
          species = ecoPool[Math.floor(Math.random() * ecoPool.length)];
        }
      }
      const rawQ: MonsterQuality = isBoss
        ? 'epic'
        : isTrainer
          ? 'elite'
          : rollMonsterQuality(sim.elapsed);
      // Keep Elite/Epic genuinely special & rare!
      const quality: MonsterQuality =
        !isBoss && !isTrainer && (rawQ === 'elite' || rawQ === 'epic') && Math.random() < 0.55
          ? 'normal'
          : rawQ;
      const isShiny = !isTrainer && (isDevCheatActive('alwaysShiny') || Math.random() < (isBoss ? 0.06 : 0.02));
      const cityRegionalSkin =
        !isTrainer && !isShiny && activeWorldRun
          ? (liveOverlandCityRef.current?.regionalSkinId ?? activeWorldRun.regionalSkinId)
          : undefined;
      const regionalSkin: PetSkinId | undefined =
        cityRegionalSkin && Math.random() < (isBoss ? 0.5 : 0.3) ? cityRegionalSkin : undefined;
      const regionalSkinDef = regionalSkin ? getSkinDef(regionalSkin) : undefined;
      const docileSpecies = new Set<SpeciesId>(['munchlax', 'jigglypuff', 'mew', 'psyduck', 'eevee']);
      const territorialSpecies = new Set<SpeciesId>(['bulbasaur', 'squirtle', 'pikachu', 'meowth']);
      const temperament: 'docile' | 'territorial' | 'aggressive' =
        isBoss || isTrainer
          ? 'aggressive'
          : docileSpecies.has(species)
            ? 'docile'
            : territorialSpecies.has(species)
              ? 'territorial'
              : 'aggressive';
      const qMeta = MONSTER_QUALITY_META[quality];
      const stage: 'baby' | 'teen' | 'adult' = isBoss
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
        : getPokemonWorldScale3D(species, stage, qMeta.scaleMult * (isBoss ? 1.2 : 1.0));
      const { sprite, shadow, animSheet, backAnimSheet, pmdSheet } = createSpriteEntity(
        url,
        worldScale,
        animGif,
        isShiny,
      );
      if (regionalSkinDef && regionalSkinDef.id !== 'classic') {
        (sprite.material as THREE.MeshBasicMaterial).color.setHex(regionalSkinDef.tintHex3D);
      }
      const gy = getTerrainHeight3D(x, z);
      sprite.position.set(x, gy - 0.04, z);
      sprite.rotation.set(-camOrbitRef.current.pitch * BILLBOARD_PITCH_TILT, camOrbitRef.current.yaw, 0);
      updateDynamicSpriteShadow3D(shadow, sprite, { worldX: x, worldY: gy, worldZ: z });
      scene.add(sprite, shadow);

      let auraRing: THREE.Mesh | undefined;
      if (!isTrainer && (quality !== 'normal' || isShiny || isBoss || Boolean(regionalSkinDef))) {
        const ringColor = isShiny
          ? 0xffe066
          : regionalSkinDef
            ? regionalSkinDef.tintHex3D
            : qMeta.hex;
        auraRing = new THREE.Mesh(
          new THREE.RingGeometry(worldScale * 0.34, worldScale * 0.48, 22),
          new THREE.MeshBasicMaterial({
            color: ringColor,
            transparent: true,
            opacity: isShiny || isBoss ? 0.78 : regionalSkinDef ? 0.68 : 0.56,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        );
        auraRing.rotation.x = -Math.PI / 2;
        auraRing.position.set(x, gy + 0.09, z);
        scene.add(auraRing);
      }

      const finalHp = Math.round(hp * (isBoss || isTrainer ? 1 : qMeta.hpMult) * (isShiny ? 1.25 : 1));
      const finalDmg = Math.round(dmg * (isBoss || isTrainer ? 1 : qMeta.dmgMult));
      if (isShiny && !isBoss) {
        sound.play('levelup');
        showBanner(
          `✨ 发现【★异色】${SPECIES_CATALOG[species].stageNames[stage] ?? SPECIES_CATALOG[species].defaultName}！削弱或击败后可靠近投球收服！`,
          3400,
        );
      }
      sim.enemies.push({
        id: sim.nextId++,
        x,
        y: gy,
        z,
        hp: finalHp,
        maxHp: finalHp,
        speed,
        radius: Math.max(0.82, worldScale * 0.38),
        species,
        stage,
        worldScale,
        quality,
        isShiny,
        regionalSkin,
        isBoss,
        isTrainer,
        isStreetDuel,
        trainerSprite: opts?.trainerSprite,
        trainerName: opts?.trainerName,
        shootCd: isBoss || isTrainer ? 1.8 : 1.7 + Math.random() * 2.4,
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
        shinyTimer: 0.35,
        temperament,
        aggroed: isBoss || isTrainer || isStreetDuel,
        homeX: x,
        homeZ: z,
        isAquatic,
        waterJumpTimer: isAquatic ? 1.2 + Math.random() * 2.5 : undefined,
      });
    };

    // Launch real-time 3D Cinematic Poké Ball Capture Animation (Arc -> Crimson Absorb -> 3 Wobbles -> Starburst!)
    const startCaptureAnim3D = (target: Enemy3D) => {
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
          targetY: Math.max(target.y, gyTarget) + Math.min(1.5, target.worldScale * 0.45),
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

    // Wire Active Combat Commands (Throw Ball / Heal Potion / Boost Candy / Team Salvo / Proximity Capture!)
    triggerBattleActionRef.current = (kind, enemyId) => {
      const sim = simRef.current;
      if (!sim || pausedRef.current || endedRef.current) return;

      if (kind === 'dismiss_ko') {
        const idx = sim.enemies.findIndex((e) => e.id === enemyId && e.knockedOut);
        if (idx !== -1) {
          const en = sim.enemies[idx];
          if (en.sprite) scene.remove(en.sprite);
          if (en.shadow) { scene.remove(en.shadow); disposeDynamicSpriteShadowMesh(en.shadow); }
          if (en.auraRing) scene.remove(en.auraRing);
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
        // Prioritize knocked-out Pokémon first, then Shiny/Epic/Elite/weakened wild Pokémon within 18m!
        const ko = sim.enemies
          .filter((e) => e.knockedOut && !e.beingCaptured && Math.hypot(e.x - sim.px, e.z - sim.pz) < 16)
          .sort((a, b) => Math.hypot(a.x - sim.px, a.z - sim.pz) - Math.hypot(b.x - sim.px, b.z - sim.pz))[0];
        const liveWild = sim.enemies
          .filter((e) => !e.isTrainer && !e.isBoss && !e.knockedOut && !e.beingCaptured && e.hp > 0 && Math.hypot(e.x - sim.px, e.z - sim.pz) < 18)
          .sort((a, b) => {
            const score = (e: Enemy3D) =>
              (e.isShiny ? 200 : 0) +
              (e.quality === 'epic' ? 120 : e.quality === 'elite' ? 80 : e.quality === 'uncommon' ? 30 : 0) +
              (1 - e.hp / Math.max(1, e.maxHp)) * 90 -
              Math.hypot(e.x - sim.px, e.z - sim.pz) * 2;
            return score(b) - score(a);
          })[0];
        const chosen = ko ?? liveWild;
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
            spawnPixelParticles(fl.x, fl.y + 0.5, fl.z, vfxAtlas.healPlus, 4, 2.2, 0.62, 4.2, 4.0);
          }
        }
        sound.play('heal_jingle');
        spawnGroundDecalWave(sim.px, sim.py, sim.pz, vfxAtlas.healCircleDecal, 5.2, 0.55);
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
        sim.boostTimer = 6.0;
        sound.play('levelup');
        spawnGroundDecalWave(sim.px, sim.py, sim.pz, vfxAtlas.electricRingDecal, 5.6, 0.52);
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
        sim.actionCds.salvo = 22;
        sim.boostTimer = Math.max(sim.boostTimer, 5.0); // Triggers 5s Mega / Gigantamax Surge!
        sound.play('levelup');
        spawnGroundDecalWave(sim.px, sim.py, sim.pz, vfxAtlas.arcaneRingDecal, 6.8, 0.56);
        spawnPixelParticles(sim.px, sim.py + 1.0, sim.pz, vfxAtlas.starGlint, 16, 6.4, 0.9, 5.2, 8.0);
        for (const f of sim.followers) {
          if (f.fainted) continue;
          f.cds = f.cds.map(() => 0);
          fireSkill(f, f.skills[0], true);
          if (f.sprite) {
            const megaSc = getPokemonWorldScale3D(f.species, f.stage) * 1.38;
            f.sprite.scale.set(megaSc, megaSc, 1);
          }
        }
        showBanner('✨ 超进化 / 极巨齐射爆发！全队进入 5 秒高能形态并释放招牌绝招！', 2800);
      }
    };

  return { vfxAtlas, spawnLoot3D, spawnPixelParticles, spawnGroundDecalWave, spawnGlowFlash, spawnSpriteBurst, spawnLightningBolt3D, spawnSkillProjectile3D, damageEnemy3D, damageFollower3D, pickTargetForFollower, fireSkill, spawnEnemy3D, startCaptureAnim3D };
}
