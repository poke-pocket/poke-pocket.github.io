import { MONSTER_QUALITY_META, createClearZoneBoundaryRing3D, isCombatTargetableEnemy3D, removeEnemyClearZoneRing3D, type ActiveFollower, type ArenaSharedCtx, type Enemy3D, type TacticalHazardNode3D } from './arenaTypesAndProps';
import * as THREE from 'three';
import { SPECIES_CATALOG, canPokemonFly, canPokemonSurf, getPokemonCryId, getPokemonWorldScale3D } from '../../data/catalog';
import { ENEMY_TRAINER_ROSTER, MAP_REGIONS, POKEMON_COMBAT_ROLES, SURVIVOR_SKILLS, WATER_LEVEL_3D, getTerrainHeight3D, getWalkableSurfaceHeight3D, type SurvivorSkillId } from '../../data/survivorsTactics';
import { getSkillUpgradeState } from '../../data/runSkillUpgrades3D';
import { pickBossPattern3D, pickEnemyAttackStyle3D, resolveEnemyCombatProfile3D, resolveEnemySkillVfxSpec3D, type EnemyCombatProfile3D, type EnemyTelegraphKind, type EnemyVfxAttackMode3D } from '../../data/enemyCombatProfiles3D';
import { resolveSkillCastTrajectory3D } from '../../world3d/worldSkillInteraction3D';
import { isAerialSpecies3D, mapFallbackBiomeToPhysical, planEcologicalSpawnBatch3D } from '../../data/ecologicalWildSpawns3D';
import { resolveSpecialPokemonVfx3D } from '../../data/specialPokemonVfx3D';
import { disposeAwakeningCrown3D, updateAwakeningCrown3D } from '../../data/awakeningVfx3D';
import { createOrganicAreaField3D, disposeOrganicAreaField3D, setOrganicAreaFieldOpacity3D } from '../../world3d/organicAreaField3D';
import { evaluateAwakeningSynergies } from '../../data/awakeningSynergies';
const _tmpAwakeWhite = new THREE.Color(0xffffff);
const _tmpAwakeTint = new THREE.Color();
import {
  DUEL_CLEAR_ZONE_RADIUS_3D,
  SANCTUARY_AURA_RADIUS_3D,
  VILLAIN_SLACKING_AMBIENT_SIGHS,
  findClearZoneDispelTargets3D,
  pickNextWildTrainer3D,
  pickSanctuarySpecies3D,
  rollVillainMood3D,
  type ActiveClearZone3D,
} from '../../data/sanctuaryPokemon3D';
import {
  TACTICAL_HAZARD_META,
  pickRescueTargetSpecies3D,
  type TacticalHazardKind,
} from '../../data/combatEnhancements3D';
import {
  TRAVEL_MEAL_BUFFS,
  clampStatStage3D,
  resolvePokemonAbility3D,
  type TravelMealBuffId,
} from '../../data/buffAndStatus3D';
import {
  computeEnemySeparation3D,
  isIntermittentStrollMoving3D,
  resolveEnemyMovementProfile3D,
  resolveIdleMovementStyle3D,
  resolveWildTrainerIdleStyle3D,
  rollSafeZoneReaction3D,
  shouldPauseForPlayerInteraction3D,
  stepEnemyCombatMovement3D,
  stepSafeZoneReaction3D,
} from '../../data/enemyMovementAI3D';
import { resolveNatureBehavior3D } from '../../data/pokemonNatureAI3D';
import { getActiveRogueWorldMap3D, sampleRogueGeography3D } from '../../world3d/rogueWorldGen3D';
import { getNpcWalkSpriteFrames, getSeamlessBiomeAt3D, sampleAnimatedFrame, sampleHumanWalkFrame } from '../../data/worldTextures3D';
import { pickPmdDirIndex, samplePmd8DirFrame } from '../../data/pmdSprites3D';
import { type PetSkinId, type SpeciesId } from '../../types/pet';
import { getElementalSynergyBonus, getSkinDef } from '../../data/metaProgression';
import { getActiveGeoTerrainOrigin, worldToGeo } from '../../data/geoTerrain3D';
import { saveWorldCheckpoint } from '../../utils/worldCheckpoint';
import { sound } from '../../utils/sound';
import { resolveTownWallCollisions } from '../../utils/townBuilder3D';
import { getWeatherCombatBonus } from '../../utils/weatherSystem';
import { computeDynamicDifficultyCurve3D } from '../../data/dynamicDifficulty3D';
import { findLockedAnomalyZoneAtLatLng, getAnomalyHazardProfile } from '../../utils/worldMapAnomalies';
import { disposeDynamicSpriteShadowMesh, updateDynamicSpriteShadow3D } from '../../world3d/dynamicSpriteShadow3D';
import { isDevCheatActive } from '../../utils/devMode';

const TAIL_UP_VEC = new THREE.Vector3(0, 1, 0);
const TAIL_DIR_VEC = new THREE.Vector3();

/* eslint-disable @typescript-eslint/no-explicit-any */
export function stepArenaCombatSimulation3D(rawCtx: Record<string, any>): void {
  const { activeInteriorNow, activeTownNow, activeZone, addFollowerToRun, adventureStyleRef, bbTiltX, buildLevelChoices, buildResultSummary, camFwdX, camFwdZ, camRightX, camRightZ, camYawNow, camera, damageEnemy3D, damageFollower3D, detonateTacticalHazard3D, diffMeta, difficultyId, dt, endedRef, fireSkill, gameMode, groundY, inTownPeaceZone, isFlyingNow, isInsideAnyTownPlaza, liveOverlandCityRef, liveWeatherRef, mLen, maxFollowersRef, metaBonusesRef, metaRef, nearbyZones, onCaptureBoss, onHealParty, onSkillWorldImpact, onUpdateMeta, pausedRef, pet, pickTargetForFollower, prefsRef, regionMeta, scene, selectedBiome, setCaptureCutscene, setLevelChoices, setResultSummary, shakeRef, showBanner, sim, solarInfoRef, spawnAuraColumn3D, spawnCritStar3D, spawnDrainOrbs3D, spawnEnemy3D, spawnGlowFlash, spawnGroundDecalWave, spawnGroundPillar3D, spawnHazardPool3D, spawnIceCage3D, spawnLightningBolt3D, spawnPixelParticles, spawnShieldDome3D, spawnShockwaveTorus3D, spawnSkillProjectile3D, spawnSkyMeteor3D, spawnSlashArc3D, spawnSpriteBurst, spawnStatusRing3D, spawnSupportLink3D, spawnTelegraphRing3D, spawnTrainerSummonBall3D, spawnVfxLight3D, spawnVortex3D, tacticsRef, tickVfxLights3D, vfxAtlas } = rawCtx as ArenaSharedCtx & {
    onSkillWorldImpact?: (opts: {
      skill?: Pick<import('../../data/survivorsTactics').SurvivorSkillMeta, 'id' | 'pokemonType' | 'behavior' | 'hex' | 'rawPower' | 'powerMult'> &
        Partial<Pick<import('../../data/survivorsTactics').SurvivorSkillMeta, 'damageClass' | 'category' | 'hitCount' | 'drainPct' | 'healPct' | 'ailment' | 'priority'>>;
      skillId?: string;
      skillType: import('../../data/survivorsTactics').PokemonType18;
      fromX: number;
      fromY: number;
      fromZ: number;
      targetX: number;
      targetY: number;
      targetZ: number;
      rawPower: number;
      areaMult?: number;
      levelScale?: number;
      sizeScale?: number;
      ownerEnemyId?: number;
      enemyTier?: 'boss' | 'elite' | 'common';
      cameraWeight?: number;
      allowTerrain?: boolean;
      allowAtmosphere?: boolean;
      heavyImpact?: boolean;
    }) => void;
  };

          // 0. Dynamic Pooled 3D Skill Impact Lights + Frame-Synchronized Rhythmic Combat Beat Queue!
          tickVfxLights3D?.(dt);
          if (sim.delayedEvents && sim.delayedEvents.length > 0) {
            for (let di = sim.delayedEvents.length - 1; di >= 0; di--) {
              const ev = sim.delayedEvents[di];
              ev.delay -= dt;
              if (ev.delay <= 0) {
                sim.delayedEvents.splice(di, 1);
                ev.run();
              }
            }
          }
          // Unified Trainer damage helper (fair 0.62s i-frames + Focus Sash / Story Respawn / Defeat!)
          const damageTrainer3D = (rawDmg: number, shakeAmp = 0.24): boolean => {
            if (sim.invuln > 0 || endedRef.current) return false;
            if (isDevCheatActive('trainerInvincible')) {
              sim.hp = sim.maxHp;
              sim.invuln = 0.45;
              if (prefsRef.current.showDamageNumbers) {
                sim.dmgPops.push({ id: sim.nextId++, wx: sim.px, wy: sim.py + 2.3, wz: sim.pz, text: '🛡️锁血', color: '#63e6be', life: 0.45 });
              }
              return false;
            }
            const screenMit = (sim.screenTimer ?? 0) > 0 ? 0.35 : 0;
            const calmMit = (sim.calmMindTimer ?? 0) > 0 ? 0.18 : 0;
            const totalTrainerMit = Math.min(0.78, metaBonusesRef.current.dmgReduction + screenMit + calmMit);
            const takenDmg = Math.max(1, Math.round(rawDmg * (1 - totalTrainerMit)));
            sim.hp = Math.max(0, sim.hp - takenDmg);
            sim.invuln = difficultyId === 'easy' ? 0.85 : 0.62;
            if (shakeAmp > 0 && prefsRef.current.screenShake) {
              shakeRef.current = Math.max(shakeRef.current, shakeAmp);
            }
            sound.play('hit');
            if (prefsRef.current.showDamageNumbers) {
              sim.dmgPops.push({ id: sim.nextId++, wx: sim.px, wy: sim.py + 2.3, wz: sim.pz, text: `-${takenDmg}`, color: '#ff6b6b', life: 0.55 });
            }
            if (sim.hp <= 0) {
              if (sim.revivesLeft > 0) {
                sim.revivesLeft -= 1;
                sim.hp = Math.round(sim.maxHp * 0.65);
                sim.invuln = 2.6;
                sound.play('levelup');
                spawnGroundDecalWave(sim.px, sim.py, sim.pz, vfxAtlas.arcaneRingDecal, 7.0, 0.55);
                spawnPixelParticles(sim.px, sim.py + 1.0, sim.pz, vfxAtlas.starGlint, 16, 7.5, 0.9, 4.5, 9);
                for (const e2 of sim.enemies) {
                  const d2 = Math.hypot(e2.x - sim.px, e2.z - sim.pz);
                  if (d2 < 8.0 && d2 > 0.1) {
                    e2.x += ((e2.x - sim.px) / d2) * 5.2;
                    e2.z += ((e2.z - sim.pz) / d2) * 5.2;
                  }
                }
                showBanner(`⚡ 气势披带发动！原地复活（剩余 ${sim.revivesLeft} 次）！`, 3400);
              } else if (gameMode === 'story') {
                sim.px = -22;
                sim.pz = 12;
                sim.py = getTerrainHeight3D(-22, 12) + 0.16;
                sim.hp = sim.maxHp;
                sim.invuln = 3.0;
                for (const fl of sim.followers) {
                  fl.fainted = false;
                  fl.reviveTimer = 0;
                  fl.hp = fl.maxHp;
                  if (fl.sprite) fl.sprite.visible = true;
                  if (fl.shadow) fl.shadow.visible = true;
                  if (fl.tauntRing) fl.tauntRing.visible = true;
                }
                onHealParty();
                sound.play('levelup');
                const geoOrg = getActiveGeoTerrainOrigin();
                const spawnGeo = worldToGeo(-22, 12);
                saveWorldCheckpoint({
                  mode: geoOrg ? 'geo' : 'procedural',
                  cityId: geoOrg?.startCityId ?? 'shanghai',
                  cityName: geoOrg?.startCityName,
                  lat: spawnGeo?.lat,
                  lng: spawnGeo?.lng,
                  x: -22,
                  z: 12,
                  facingAngle: 0,
                  updatedAt: Date.now(),
                });
                showBanner('🏥 体力与血量耗尽！已紧急护送回出生点休整，全队恢复满血！', 3800);
                return true;
              } else {
                endedRef.current = true;
                pausedRef.current = true;
                setResultSummary(buildResultSummary(false));
                return true;
              }
            }
            return false;
          };

          // Gentle difficulty-scaled passive recovery so Easy/Normal runs feel welcoming and fair!
          if (!endedRef.current && diffMeta.playerRegenPerSec > 0) {
            if (sim.hp > 0 && sim.hp < sim.maxHp) {
              sim.hp = Math.min(sim.maxHp, sim.hp + diffMeta.playerRegenPerSec * dt);
            }
            for (const fl of sim.followers) {
              if (!fl.fainted && fl.hp > 0 && fl.hp < fl.maxHp) {
                fl.hp = Math.min(fl.maxHp, fl.hp + diffMeta.playerRegenPerSec * 1.15 * dt);
              }
            }
          }

          // 2. Mode-Specific Spawning:
          //    - 'vampire_rogue' (随机冒险模式): Classic Vampire-Survivors monster waves, ring surges, XP gem rain & fast Bosses!
          //    - 'care_world' (默认开始冒险 · 养成实景模式): Peaceful cities + calm, sparse natural wild encounters outside town!
          const isRogueMode = adventureStyleRef.current === 'vampire_rogue';
          const regionIdx = Math.max(0, MAP_REGIONS.findIndex((r) => r.id === selectedBiome));
          const regionMult = 1 + regionIdx * 0.18;
          // Squad-Adaptive Dynamic Difficulty Curve:
          // Anchors the starting point of spawn cap, spawn pace, HP/ATK & trainer/boss cadence to the player's actual squad size & strength!
          const dynDiff = computeDynamicDifficultyCurve3D({
            followers: sim.followers.map((f) => ({
              level: f.level,
              stage: f.stage,
              skillsCount: f.skills.length,
              skillUpgradeTotal: Object.values(f.skillUpgrades ?? {}).reduce(
                (acc, st) => acc + Math.max(0, (st?.level ?? 1) - 1),
                0,
              ),
              isAlpha: Boolean(f.isAlpha),
              isAwakened: Boolean(f.permanentAwakeningForm || f.awakeningForm),
              fainted: f.fainted,
            })),
            baseAtk: sim.baseAtk,
            runLevel: sim.runLevel,
            atkMult: sim.atkMult,
            elapsedSec: sim.elapsed,
            regionIdx,
            diffMeta,
            difficultyId,
            isRogueMode,
          });
          const timeCurve = dynDiff.timeCurve;
          sim.timers.spawn -= dt;
          const spawnRate = dynDiff.spawnIntervalSec;
          const maxWildCap = dynDiff.maxWildCap;
          const activeWildCount = sim.enemies.filter((e) => !e.knockedOut && !e.isBoss).length;
          if (sim.timers.spawn <= 0 && activeWildCount < maxWildCap) {
            sim.timers.spawn = spawnRate;
            const isRogueSurge =
              isRogueMode && sim.elapsed >= dynDiff.surgeUnlockSec && Math.floor(sim.elapsed) % 30 === 0;
            const surgeCount = dynDiff.surgeBatchSize;
            const normalBatch = dynDiff.normalBatchSize;
            const batch = Math.max(1, Math.min(maxWildCap - activeWildCount, isRogueSurge ? surgeCount : normalBatch));
            const anchorAng = Math.random() * Math.PI * 2;
            const anchorDist = isRogueMode ? 15 + Math.random() * 6 : 19 + Math.random() * 8;
            const anchorX = sim.px + Math.cos(anchorAng) * anchorDist;
            const anchorZ = sim.pz + Math.sin(anchorAng) * anchorDist;
            const gAnchor = getTerrainHeight3D(anchorX, anchorZ);
            const anchorInWater = gAnchor < WATER_LEVEL_3D - 0.1;
            const localBiomeAtAnchor = isRogueMode
              ? getSeamlessBiomeAt3D(anchorX, anchorZ, gAnchor, selectedBiome)
              : selectedBiome;
            const localRegionPool =
              MAP_REGIONS.find((r) => r.id === localBiomeAtAnchor)?.wildPool ?? regionMeta.wildPool;
            const activeWildPool = liveOverlandCityRef.current?.wildPool ?? localRegionPool;
            const activeRogueMap = isRogueMode ? getActiveRogueWorldMap3D() : null;
            const rogueGeoAtAnchor = activeRogueMap
              ? sampleRogueGeography3D(activeRogueMap, anchorX, anchorZ)
              : null;
            const physicalBiome = rogueGeoAtAnchor
              ? rogueGeoAtAnchor.physicalBiome
              : mapFallbackBiomeToPhysical(localBiomeAtAnchor, anchorInWater);
            const curWeatherKind = liveWeatherRef?.current?.kind ?? 'clear';
            const curDayPhase = solarInfoRef?.current?.phase ?? 'day';

            const ecoPlan = planEcologicalSpawnBatch3D({
              physicalBiome,
              weather: curWeatherKind,
              dayPhase: curDayPhase,
              elapsedSec: sim.elapsed,
              runLevel: sim.runLevel,
              inWater: anchorInWater,
              count: batch,
              isSurge: isRogueSurge,
              fallbackWildPool: activeWildPool,
            });

            if (isRogueMode && ecoPlan.stageMeta.stage > (sim.ecologyStage ?? 1)) {
              sim.ecologyStage = ecoPlan.stageMeta.stage;
              showBanner(ecoPlan.stageMeta.announcement, 3800);
            }

            const hpScale = dynDiff.enemyHpScale;
            const dmgBase = isRogueMode
              ? 10 + sim.elapsed / 24 + (sim.runLevel - 1) * 0.7
              : 9 + (sim.runLevel - 1) * 0.55;

            const remainingWildRoom = Math.max(1, maxWildCap - activeWildCount);
            const spawnLimit = Math.min(ecoPlan.spawns.length, remainingWildRoom);
            for (let b = 0; b < spawnLimit; b++) {
              const planItem = ecoPlan.spawns[b];
              let ex = anchorX + planItem.offsetX;
              let ez = anchorZ + planItem.offsetZ;
              if (isRogueSurge) {
                const ringAng = (b / Math.max(1, ecoPlan.spawns.length)) * Math.PI * 2 + Math.random() * 0.3;
                const ringDist = 14.5 + Math.random() * 6;
                ex = sim.px + Math.cos(ringAng) * ringDist;
                ez = sim.pz + Math.sin(ringAng) * ringDist;
              }
              if (
                nearbyZones.some((z) => Math.hypot(ex - z.x, ez - z.z) < z.radius + 1.5) ||
                (!isRogueMode && isInsideAnyTownPlaza(ex, ez, 8))
              ) {
                continue;
              }
              let gSpawn = getTerrainHeight3D(ex, ez);
              let itemInWater = gSpawn < WATER_LEVEL_3D - 0.1;
              // Never spawn a non-flying land pack member swimming in deep water or an aquatic member stranded on dry hills!
              if (!planItem.isAerial && itemInWater !== anchorInWater) {
                ex = anchorX + (Math.random() - 0.5) * 1.6;
                ez = anchorZ + (Math.random() - 0.5) * 1.6;
                gSpawn = getTerrainHeight3D(ex, ez);
                itemInWater = gSpawn < WATER_LEVEL_3D - 0.1;
                if (itemInWater !== anchorInWater) {
                  continue;
                }
              }
              spawnEnemy3D(
                ex,
                ez,
                planItem.species,
                Math.round((isRogueMode ? 104 : 132) * hpScale),
                (isRogueMode ? 3.55 + Math.min(1.65, sim.elapsed * 0.012) : 3.0) * dynDiff.enemySpeedScale,
                Math.round(dmgBase * dynDiff.enemyDmgScale),
                {
                  isAquatic: !planItem.isAerial && anchorInWater && itemInWater,
                  isAerial: planItem.isAerial,
                  forcedStage: planItem.forcedStage,
                  forcedQuality: planItem.forcedQuality,
                },
              );
              if (isRogueMode && sim.enemies.length > 0) {
                sim.enemies[sim.enemies.length - 1].aggroed = true;
              }
            }
          }

          // 2B. Spawn Dual Wild Trainers: Team Rocket (attacks on sight!) & Friendly Wild Trainers (Tab+E interactive + clear-zone duel!)
          const activeRocketCount = sim.enemies.filter(
            (e: Enemy3D) =>
              e.isTrainer &&
              e.trainerFaction === 'rocket' &&
              e.hp > 0 &&
              !e.trainerConceding &&
              !e.trainerDefeatedStay,
          ).length;
          const activeFriendlyTrainerCount = sim.enemies.filter(
            (e: Enemy3D) =>
              e.isTrainer &&
              e.trainerFaction !== 'rocket' &&
              e.hp > 0 &&
              !e.trainerConceding &&
              !e.trainerDefeatedStay,
          ).length;
          const activeTrainerCount = activeRocketCount + activeFriendlyTrainerCount;
          if ((isRogueMode || !inTownPeaceZone) && activeTrainerCount < 2) {
            sim.timers.trainer -= dt * (isRogueMode ? 1.0 : 0.72);
          }
          if (sim.timers.trainer <= 0 && activeTrainerCount < 2 && (isRogueMode || !inTownPeaceZone)) {
            const baseTrainerCd = isRogueMode
              ? difficultyId === 'nightmare'
                ? 54
                : difficultyId === 'hard'
                  ? 66
                  : difficultyId === 'easy'
                    ? 92
                    : 78
              : 105;
            sim.timers.trainer = Math.round(baseTrainerCd * dynDiff.trainerIntervalMult);
            const preferFaction =
              activeFriendlyTrainerCount === 0 && activeRocketCount > 0
                ? 'friendly'
                : activeRocketCount === 0 && activeFriendlyTrainerCount > 0
                  ? 'rocket'
                  : undefined;
            const curBiomeForTrainer = getSeamlessBiomeAt3D(sim.px, sim.pz, sim.py, selectedBiome);
            const activeTrainerNames = sim.enemies
              .filter((e: Enemy3D) => e.isTrainer && e.hp > 0 && !e.trainerConceding && e.trainerName)
              .map((e: Enemy3D) => e.trainerName as string);
            const tr = pickNextWildTrainer3D(ENEMY_TRAINER_ROSTER, sim.trainerWaveIdx, preferFaction, {
              elapsedSec: sim.elapsed,
              biome: curBiomeForTrainer,
              excludeNames: activeTrainerNames,
            });
            sim.trainerWaveIdx += 1;
            let tx = 0;
            let tz = 0;
            let foundDrySpot = false;
            const baseAng = Math.random() * Math.PI * 2;
            for (let attempt = 0; attempt < 10; attempt++) {
              const ang = baseAng + (attempt * Math.PI * 2) / 10;
              const candX = sim.px + Math.cos(ang) * (20 + (attempt % 2) * 6);
              const candZ = sim.pz + Math.sin(ang) * (20 + (attempt % 2) * 6);
              const gy = getTerrainHeight3D(candX, candZ);
              const gyGuard = getTerrainHeight3D(candX + 2.2, candZ + 1.4);
              if (
                gy >= WATER_LEVEL_3D + 0.45 &&
                gyGuard >= WATER_LEVEL_3D + 0.45 &&
                !nearbyZones.some((z) => Math.hypot(candX - z.x, candZ - z.z) < z.radius + 2)
              ) {
                tx = candX;
                tz = candZ;
                foundDrySpot = true;
                break;
              }
            }
            if (foundDrySpot) {
              const trScale = dynDiff.enemyHpScale;
              const unitHp = Math.round((tr.isGymLeader ? 350 : 275) * trScale);
              const trDmg = Math.round((15 + sim.elapsed / 22 + (sim.runLevel - 1) * 0.9) * dynDiff.enemyDmgScale);
              const maxActiveForSquad = Math.max(1, Math.min(tr.maxActive, dynDiff.trainerMaxActiveCap));
              const villainMood =
                tr.faction === 'rocket' ? rollVillainMood3D(Boolean(tr.isGymLeader)) : undefined;
              spawnEnemy3D(
                tx,
                tz,
                tr.guardSpecies,
                Math.round(unitHp * tr.squad.length),
                4.1,
                trDmg,
                {
                  isTrainer: true,
                  trainerFaction: tr.faction,
                  trainerTeamLabel: tr.teamLabel,
                  trainerMood: villainMood,
                  trainerIsLeader: Boolean(tr.isGymLeader),
                  trainerSprite: tr.sprite,
                  trainerName: tr.name,
                  trainerSquad: tr.squad,
                  trainerMaxActive: maxActiveForSquad,
                  trainerUnitHp: unitHp,
                  trainerUnitDmg: Math.round(trDmg * 0.92),
                  trainerSendOutQuote: tr.sendOutQuote,
                  trainerDefeatQuote: tr.defeatQuote,
                  trainerFriendlyChatQuote: tr.friendlyChatQuote,
                  trainerFriendlyAidQuote: tr.friendlyAidQuote,
                },
              );
              sound.play('confirm');
              if (tr.faction === 'rocket') {
                const orgName = tr.teamLabel ?? '火箭队';
                if (villainMood === 'slacking') {
                  showBanner(`😮‍💨 附近发现一名在偷懒摸鱼的${orgName}成员「${tr.name}」！似乎完全不想上班，靠近按 [E] 可以听他吐槽！`, 3600);
                } else {
                  showBanner(`🚀 警告！${orgName}成员「${tr.name}」（携 ${tr.squad.length} 只宝可梦）正在附近巡逻！被看到会立刻发动袭击！`, 3600);
                }
              } else {
                showBanner(`🎒 野外训练家「${tr.name}」出现在附近原野！靠近按 [E] 可发起清场对战或友好补给。`, 3400);
              }
            }
          }

          // 2B-2. Spawn Peaceful Interactive Sanctuary Wild Pokémon (Tab+E interactive / optional battle + aggro-clearing aura!)
          const activeSanctuaryCount = sim.enemies.filter(
            (e: Enemy3D) => e.isSanctuaryFriendly && !e.sanctuaryHostile && e.hp > 0 && !e.knockedOut && !e.beingCaptured,
          ).length;
          if (!inTownPeaceZone && activeSanctuaryCount === 0) {
            sim.timers.sanctuary = (sim.timers.sanctuary ?? 16) - dt;
          }
          if (!inTownPeaceZone && activeSanctuaryCount === 0 && (sim.timers.sanctuary ?? 16) <= 0) {
            sim.timers.sanctuary = isRogueMode ? 48 : 56;
            const curBiomeForSanctuary = getSeamlessBiomeAt3D(sim.px, sim.pz, sim.py, selectedBiome);
            const sPick = pickSanctuarySpecies3D(sim.elapsed, curBiomeForSanctuary);
            let sx = 0;
            let sz = 0;
            let foundSpot = false;
            const sBaseAng = Math.random() * Math.PI * 2;
            for (let attempt = 0; attempt < 10; attempt++) {
              const ang = sBaseAng + (attempt * Math.PI * 2) / 10;
              const candX = sim.px + Math.cos(ang) * (18 + (attempt % 2) * 6);
              const candZ = sim.pz + Math.sin(ang) * (18 + (attempt % 2) * 6);
              const gy = getTerrainHeight3D(candX, candZ);
              const gyGuard = getTerrainHeight3D(candX + 2.0, candZ + 1.5);
              if (
                gy >= WATER_LEVEL_3D + 0.35 &&
                gyGuard >= WATER_LEVEL_3D + 0.35 &&
                !nearbyZones.some((z) => Math.hypot(candX - z.x, candZ - z.z) < z.radius + 3)
              ) {
                sx = candX;
                sz = candZ;
                foundSpot = true;
                break;
              }
            }
            if (foundSpot) {
              const sancScale = dynDiff.enemyHpScale;
              const sancHp = Math.round(135 * sancScale);
              const sancDmg = Math.round((10 + sim.elapsed / 26 + (sim.runLevel - 1) * 0.65) * dynDiff.enemyDmgScale);
              spawnEnemy3D(sx, sz, sPick.species, sancHp, 3.8, sancDmg, {
                isSanctuaryFriendly: true,
                sanctuaryRadius: SANCTUARY_AURA_RADIUS_3D,
                forcedStage: sPick.stage,
                forcedQuality: sPick.minElapsedSec >= 120 ? 'elite' : 'uncommon',
              });
              const spLabel =
                SPECIES_CATALOG[sPick.species]?.stageNames[sPick.stage] ??
                SPECIES_CATALOG[sPick.species]?.defaultName ??
                sPick.species;
              showBanner(`🌿 附近原野出现了一只温和的【${spLabel}】！靠近按 [E] 可互动或挑战，走入翠绿庇护圈可驱散追击敌群。`, 3400);
            }
          }

          // 2B-3. Spawn Interactive Battlefield Tactical Hazards (Thunder Crystal / Blazing Resin / Sleep Spore, max 3)!
          sim.tacticalHazards ??= [];
          if (!inTownPeaceZone && sim.tacticalHazards.length < 3) {
            sim.timers.hazard = (sim.timers.hazard ?? 14) - dt;
            if (sim.timers.hazard <= 0) {
              sim.timers.hazard = 18 + Math.random() * 8;
              const kinds: TacticalHazardKind[] = ['thunder_crystal', 'blazing_resin', 'sleep_spore'];
              const hKind = kinds[Math.floor(Math.random() * kinds.length)];
              const hMeta = TACTICAL_HAZARD_META[hKind];
              const hAng = Math.random() * Math.PI * 2;
              const hDist = 14 + Math.random() * 14;
              const hx = sim.px + Math.cos(hAng) * hDist;
              const hz = sim.pz + Math.sin(hAng) * hDist;
              const hy = getTerrainHeight3D(hx, hz);
              if (hy >= WATER_LEVEL_3D + 0.25 && !nearbyZones.some((z) => Math.hypot(hx - z.x, hz - z.z) < z.radius + 4)) {
                const hGeo =
                  hKind === 'thunder_crystal'
                    ? new THREE.OctahedronGeometry(0.68, 0)
                    : hKind === 'blazing_resin'
                      ? new THREE.DodecahedronGeometry(0.65, 0)
                      : new THREE.CylinderGeometry(0.68, 0.36, 0.85, 7);
                const hMesh = new THREE.Mesh(
                  hGeo,
                  new THREE.MeshLambertMaterial({
                    color: hMeta.colorHex,
                    emissive: hMeta.colorHex,
                    emissiveIntensity: 0.45,
                  }),
                );
                hMesh.position.set(hx, hy + 0.72, hz);
                const hRing = createOrganicAreaField3D({
                  x: hx,
                  y: hy,
                  z: hz,
                  radius: 1.55,
                  colorHex: hMeta.colorHex,
                  veilOpacity: 0.34,
                  particleCount: 18,
                  pointScale: 0.92,
                });
                scene.add(hMesh, hRing);
                (sim.tacticalHazards as TacticalHazardNode3D[]).push({
                  id: sim.nextId++,
                  kind: hKind,
                  x: hx,
                  y: hy,
                  z: hz,
                  radius: hMeta.radius,
                  life: 65,
                  mesh: hMesh,
                  ring: hRing,
                });
              }
            }
          }
          // Update & expire tactical hazards
          for (let hi = sim.tacticalHazards.length - 1; hi >= 0; hi--) {
            const hz = sim.tacticalHazards[hi];
            hz.life -= dt;
            const hd = Math.hypot(hz.x - sim.px, hz.z - sim.pz);
            if (hz.life <= 0 || hd > 72) {
              scene.remove(hz.mesh, hz.ring);
              disposeOrganicAreaField3D(hz.ring);
              sim.tacticalHazards.splice(hi, 1);
              continue;
            }
            hz.mesh.position.y = hz.y + 0.72 + Math.sin(sim.elapsed * 3.0 + hz.id) * 0.14;
            hz.mesh.rotation.y += dt * 1.4;
            const rp = 0.92 + Math.sin(sim.elapsed * 4.2 + hz.id) * 0.1;
            hz.ring.scale.setScalar(rp);
          }

          // 2B-4. Dynamic Rocket Poaching Rescue Events (Save a rare wild Pokémon from Team Rocket ambushers!)
          const hasActiveRescue = sim.enemies.some(
            (e: Enemy3D) => e.isRescueTarget && e.hp > 0 && !e.beingCaptured,
          );
          if (!inTownPeaceZone && !hasActiveRescue) {
            sim.timers.rescue = (sim.timers.rescue ?? 54) - dt;
            if (sim.timers.rescue <= 0) {
              sim.timers.rescue = Math.round((isRogueMode ? 78 : 94) * dynDiff.rescueDelayMult);
              const rAng = Math.random() * Math.PI * 2;
              const rx = sim.px + Math.cos(rAng) * 23;
              const rz = sim.pz + Math.sin(rAng) * 23;
              const ry = getTerrainHeight3D(rx, rz);
              if (ry >= WATER_LEVEL_3D + 0.4 && !nearbyZones.some((z) => Math.hypot(rx - z.x, rz - z.z) < z.radius + 5)) {
                const rescueId = sim.nextId++;
                const rescueSp = pickRescueTargetSpecies3D();
                const rScale = dynDiff.enemyHpScale;
                spawnEnemy3D(rx, rz, rescueSp, Math.round(140 * rScale), 3.2, 8, {
                  isRescueTarget: true,
                  rescueEventId: rescueId,
                  forcedStage: 'baby',
                  forcedQuality: 'elite',
                });
                const poachers: SpeciesId[] = ['ekans', 'zubat', 'koffing', 'houndour'];
                for (let pi = 0; pi < dynDiff.rescuePoacherCount; pi++) {
                  const pa = pi * Math.PI + 0.5;
                  const pSp = poachers[(rescueId + pi) % poachers.length];
                  spawnEnemy3D(
                    rx + Math.cos(pa) * 3.4,
                    rz + Math.sin(pa) * 3.4,
                    pSp,
                    Math.round(158 * rScale),
                    4.0 * dynDiff.enemySpeedScale,
                    Math.round((13 + sim.elapsed / 24) * dynDiff.enemyDmgScale),
                    {
                      isTrainerPet: true,
                      ownerTrainerName: '火箭队偷猎小队',
                      rescueAmbusherForEventId: rescueId,
                      forcedStage: 'teen',
                    },
                  );
                }
                const rName = SPECIES_CATALOG[rescueSp]?.stageNames.baby ?? SPECIES_CATALOG[rescueSp]?.defaultName ?? rescueSp;
                sound.play('confirm');
                showBanner(`🆘 突发解围事件！火箭队偷猎小队正在围攻野生的【${rName}】！击败偷猎宝可梦即可解救它！`, 3800);
              }
            }
          }

          // 2C. Wilderness Escalating Guardians!
          // Rogue Mode: persistent escalating Guardian bosses every 90s -> 120s -> 150s regardless of roaming!
          // Care Mode: staying in a wilderness area long enough summons progressively stronger guardians.
          const GUARDIAN_WAIT_SCHEDULE_SEC = isRogueMode
            ? [90, 120, 140, 160, 180, 210, 240]
            : [180, 360, 540, 900, 1320, 1800, 2400, 3000, 3600];
          if (inTownPeaceZone) {
            // In peaceful city: cool down wilderness stay timer & reset anchor
            sim.wildStaySec = Math.max(0, sim.wildStaySec - dt * 1.5);
            sim.wildZoneAnchorX = sim.px;
            sim.wildZoneAnchorZ = sim.pz;
          } else {
            const driftFromAnchor = Math.hypot(sim.px - sim.wildZoneAnchorX, sim.pz - sim.wildZoneAnchorZ);
            if (!isRogueMode && driftFromAnchor > 72) {
              // Moved into a brand-new wilderness area in Care mode: re-anchor local zone stay!
              sim.wildZoneAnchorX = sim.px;
              sim.wildZoneAnchorZ = sim.pz;
              sim.wildStaySec = Math.max(0, sim.wildStaySec * 0.35);
            } else {
              sim.wildStaySec += dt;
            }
            const nextWaitSec =
              GUARDIAN_WAIT_SCHEDULE_SEC[Math.min(sim.guardianWaveCount, GUARDIAN_WAIT_SCHEDULE_SEC.length - 1)] *
              dynDiff.guardianDelayMult;
            if (sim.wildStaySec >= nextWaitSec) {
              sim.wildStaySec = 0;
              sim.guardianWaveCount += 1;
              const tier = sim.guardianWaveCount;
              const curBiomeNow = getSeamlessBiomeAt3D(sim.px, sim.pz, sim.py, selectedBiome);
              const curBiomeMeta = MAP_REGIONS.find((r) => r.id === curBiomeNow) ?? regionMeta;
              const pool: SpeciesId[] = [...curBiomeMeta.guardians, curBiomeMeta.bossSpecies];
              const bossSp = pool[(tier - 1) % pool.length];
              const tierScale = 1 + (tier - 1) * 0.65;
              sound.playCry(getPokemonCryId(bossSp, 25));
              if (prefsRef.current.screenShake) shakeRef.current = Math.max(shakeRef.current, 0.5);
              const spawnAng = Math.random() * Math.PI * 2;
              const bx = sim.px + Math.cos(spawnAng) * 18;
              const bz = sim.pz + Math.sin(spawnAng) * 18;
              const guardianHp = Math.round(
                (2900 + sim.baseAtk * 20 + sim.followers.length * 560) *
                  tierScale *
                  Math.max(1, timeCurve * 0.45) *
                  dynDiff.guardianHpScale,
              );
              const guardianDmg = Math.round(
                (22 + (sim.runLevel - 1) * 1.35) * (1 + (tier - 1) * 0.30) * dynDiff.enemyDmgScale,
              );
              spawnEnemy3D(
                bx,
                bz,
                bossSp,
                guardianHp,
                Math.min(5.6, (4.2 + tier * 0.2) * dynDiff.enemySpeedScale),
                guardianDmg,
                { isBoss: true },
              );
              const bossGy = getTerrainHeight3D(bx, bz);
              spawnGroundDecalWave(bx, bossGy, bz, vfxAtlas.arcaneRingDecal, 6.8, 0.65);
              spawnShockwaveTorus3D?.(bx, bossGy, bz, 0xe03131, 7.2, 0.56);
              spawnVortex3D?.(bx, bossGy, bz, 0xff5924, 3.8, 5.4, 0.78, 1);
              spawnVfxLight3D?.(bx, bossGy, bz, 0xe03131, 4.0, 22, 0.6);
              spawnPixelParticles(bx, bossGy + 1.0, bz, vfxAtlas.starGlint, 14, 6.4, 0.96, 5.2, 7.0);
              const nextMins = Math.round(
                GUARDIAN_WAIT_SCHEDULE_SEC[Math.min(tier, GUARDIAN_WAIT_SCHEDULE_SEC.length - 1)] / 60,
              );
              if (prefsRef.current.bossAlerts) {
                showBanner(
                  `⚠️ 野外深度停留触发 · 第 ${tier} 阶守护者【${SPECIES_CATALOG[bossSp].defaultName}】现身！（击败可收服，下一阶间隔 ${nextMins} 分钟）`,
                  4500,
                );
              }
            }
          }

          // 2D. Unopened Real-World Anomaly Zone Overland Hazards!
          // Walking on foot into any locked regional anomaly zone triggers:
          //  1) Continuous environmental HP drain (-5% maxHp / sec from extreme cold, scorching heat, plateau or storm)
          //  2) Intercepting ambush swarms of enraged regional wild Pokémon blocking the player's path!
          const geoOriginNow = getActiveGeoTerrainOrigin();
          if (geoOriginNow && !inTownPeaceZone && !activeZone && !endedRef.current) {
            sim.anomalyCheckTimer = (sim.anomalyCheckTimer ?? 0) - dt;
            if (sim.anomalyCheckTimer <= 0) {
              sim.anomalyCheckTimer = 0.45;
              const pGeo = worldToGeo(sim.px, sim.pz, geoOriginNow);
              const lockedZone = pGeo ? findLockedAnomalyZoneAtLatLng(pGeo.lat, pGeo.lng) : null;
              if (lockedZone && lockedZone.anomaly) {
                const hazard = getAnomalyHazardProfile(lockedZone);
                const prevZoneId = sim.anomalyHazard?.zoneId ?? null;
                sim.anomalyHazard = {
                  zoneId: lockedZone.id,
                  zoneName: lockedZone.name,
                  title: lockedZone.anomaly.title,
                  causeLabel: hazard.causeLabel,
                  shortTag: hazard.shortTag,
                  accentColor: lockedZone.anomaly.accentColor,
                  teaserSpecies: lockedZone.teaserSpecies,
                  duelSpecies: lockedZone.anomaly.duelSpecies,
                  hazardKind: hazard.kind,
                  colorHex: hazard.colorHex,
                };
                if (prevZoneId !== lockedZone.id) {
                  sim.anomalyDrainTimer = 0.9;
                  sim.anomalyAmbushTimer = 1.2;
                  sound.play('error');
                  if (prefsRef.current.screenShake) shakeRef.current = Math.max(shakeRef.current, 0.35);
                  showBanner(
                    `⚠️ 警告：已闯入未开放异象禁区【${lockedZone.name} · ${lockedZone.anomaly.title}】！${hazard.causeLabel}（每秒损失 5% HP），大批野生精灵正在围堵！`,
                    5200,
                  );
                }
              } else if (sim.anomalyHazard) {
                showBanner(`✅ 已撤离未开放禁区【${sim.anomalyHazard.zoneName}】，极端环境侵袭停止。`, 2600);
                sim.anomalyHazard = null;
              }
            }

            if (sim.anomalyHazard && sim.hp > 0) {
              const hz = sim.anomalyHazard;
              // (1) Environmental 5% Max-HP Drain per second (Extreme Cold / Heat / Storm!)
              sim.anomalyDrainTimer = (sim.anomalyDrainTimer ?? 1.0) - dt;
              if (sim.anomalyDrainTimer <= 0) {
                sim.anomalyDrainTimer = 1.0;
                if (isDevCheatActive('trainerInvincible') || (isDevCheatActive('freeFlight') && isFlyingNow)) {
                  if (isDevCheatActive('trainerInvincible')) sim.hp = sim.maxHp;
                } else {
                const envDmg = Math.max(1, Math.round(sim.maxHp * 0.05));
                sim.hp = Math.max(0, sim.hp - envDmg);
                sim.dmgPops.push({
                  id: Math.random(),
                  wx: sim.px + (Math.random() - 0.5) * 0.8,
                  wy: sim.py + 2.1,
                  wz: sim.pz + (Math.random() - 0.5) * 0.8,
                  text: `-${envDmg} ${hz.shortTag}`,
                  color: hz.colorHex,
                  life: 0.95,
                });
                const vfxFrame =
                  hz.hazardKind === 'heat'
                    ? vfxAtlas.fireSpark
                    : hz.hazardKind === 'cold'
                      ? vfxAtlas.starGlint
                      : vfxAtlas.electricSpark;
                spawnPixelParticles(sim.px, sim.py + 0.9, sim.pz, vfxFrame, 6, 3.6, 0.72, 2.2, 4.0);
                sound.play('hit');
                if (prefsRef.current.screenShake) shakeRef.current = Math.max(shakeRef.current, 0.16);

                if (sim.hp <= 0) {
                  if (adventureStyleRef.current === 'care_world') {
                    sim.hp = sim.maxHp;
                    sim.invuln = 3.0;
                    sim.px = -22;
                    sim.pz = 12;
                    sim.py = Math.max(WATER_LEVEL_3D + 0.2, getWalkableSurfaceHeight3D(-22, 12));
                    sim.anomalyHazard = null;
                    sim.followers.forEach((f, idx) => {
                      const a = (idx * Math.PI * 2) / Math.max(1, sim.followers.length);
                      f.x = sim.px + Math.cos(a) * 1.8;
                      f.z = sim.pz + Math.sin(a) * 1.8;
                      f.y = sim.py;
                    });
                    for (let ei = sim.enemies.length - 1; ei >= 0; ei--) {
                      const en = sim.enemies[ei];
                      if (en.sprite) scene.remove(en.sprite);
                      if (en.shadow) { scene.remove(en.shadow); disposeDynamicSpriteShadowMesh(en.shadow); }
                      if (en.auraRing) scene.remove(en.auraRing);
                      if (en.alphaCrown) { disposeAwakeningCrown3D(en.alphaCrown, scene); en.alphaCrown = undefined; }
                      removeEnemyClearZoneRing3D(scene, en);
                      sim.enemies.splice(ei, 1);
                    }
                    onHealParty();
                    sound.play('heal_jingle');
                    const spawnGeo = worldToGeo(-22, 12);
                    saveWorldCheckpoint({
                      mode: 'geo',
                      cityId: geoOriginNow.startCityId ?? 'shanghai',
                      cityName: geoOriginNow.startCityName,
                      lat: spawnGeo?.lat,
                      lng: spawnGeo?.lng,
                      x: -22,
                      z: 12,
                      facingAngle: 0,
                      updatedAt: Date.now(),
                    });
                    showBanner(
                      `🏥 在未开放禁区【${hz.zoneName}】因${hz.causeLabel}体力耗尽！救援队已紧急护送回主城休整，全队恢复满血！`,
                      4800,
                    );
                  } else {
                    endedRef.current = true;
                    pausedRef.current = true;
                    setResultSummary(buildResultSummary(false));
                  }
                }
                }
              }

              // (2) Ambush Interception Swarms of Enraged Regional Wild Pokémon blocking the path!
              sim.anomalyAmbushTimer = (sim.anomalyAmbushTimer ?? 1.2) - dt;
              const liveAmbushCount = sim.enemies.filter((e: Enemy3D) => !e.knockedOut && !e.isBoss).length;
              if (sim.anomalyAmbushTimer <= 0 && liveAmbushCount < 18 && sim.hp > 0) {
                sim.anomalyAmbushTimer = 7.5;
                const pool: SpeciesId[] =
                  hz.teaserSpecies && hz.teaserSpecies.length > 0 ? hz.teaserSpecies : regionMeta.wildPool;
                const waveCount = Math.min(6, Math.max(3, 18 - liveAmbushCount));
                const fwdAng = Math.atan2(-Math.cos(sim.facingAngle), Math.sin(sim.facingAngle));
                for (let k = 0; k < waveCount; k++) {
                  const spread = ((k / Math.max(1, waveCount - 1)) - 0.5) * Math.PI * 1.25;
                  const ang = fwdAng + spread + (Math.random() - 0.5) * 0.25;
                  const dist = 10.5 + Math.random() * 5.5;
                  const ex = sim.px + Math.cos(ang) * dist;
                  const ez = sim.pz + Math.sin(ang) * dist;
                  const sp = pool[Math.floor(Math.random() * pool.length)];
                  const gSpawn = getTerrainHeight3D(ex, ez);
                  const inWater = gSpawn < WATER_LEVEL_3D - 0.1;
                  const hpScale = (1.55 + sim.elapsed / 70) * regionMult * diffMeta.enemyHpMult;
                  spawnEnemy3D(
                    ex,
                    ez,
                    sp,
                    Math.round(145 * hpScale),
                    3.95 + Math.random() * 0.65,
                    Math.round(12 * regionMult * diffMeta.enemyDmgMult),
                    { isAquatic: inWater },
                  );
                  if (sim.enemies.length > 0) {
                    const spawned = sim.enemies[sim.enemies.length - 1];
                    spawned.aggroed = true;
                    spawned.temperament = 'aggressive';
                  }
                }
                sound.playCry(getPokemonCryId(pool[0], 25));
                showBanner(`🚨 禁区拦路！大批受异象激怒的【${hz.zoneName}】野生精灵蜂拥围堵！`, 3400);
              }
            }
          } else if (sim.anomalyHazard) {
            sim.anomalyHazard = null;
          }

          // 3. Update Following Pokémon Squad + Active Battle Action Cooldowns & Team Boost!
          const zeroCdCheat = isDevCheatActive('zeroCooldown');
          if (zeroCdCheat) {
            sim.actionCds.ball = 0;
            sim.actionCds.heal = 0;
            sim.actionCds.boost = 0;
            sim.actionCds.salvo = 0;
            sim.actionCds.whistle = 0;
            sim.actionCds.item = 0;
          } else {
            sim.actionCds.ball = Math.max(0, sim.actionCds.ball - dt);
            sim.actionCds.heal = Math.max(0, sim.actionCds.heal - dt);
            sim.actionCds.boost = Math.max(0, sim.actionCds.boost - dt);
            sim.actionCds.salvo = Math.max(0, sim.actionCds.salvo - dt);
            sim.actionCds.whistle = Math.max(0, (sim.actionCds.whistle ?? 0) - dt);
            sim.actionCds.item = Math.max(0, (sim.actionCds.item ?? 0) - dt);
          }
          // Tick stackable Pokémon Stat Stages decay (-4..+6 smoothly step toward 0 every 16s!)
          if ((sim.atkStage ?? 0) !== 0 || (sim.defStage ?? 0) !== 0 || (sim.spdStage ?? 0) !== 0) {
            sim.stageDecayTimer = (sim.stageDecayTimer ?? 16) - dt;
            if (sim.stageDecayTimer <= 0) {
              sim.stageDecayTimer = 16;
              if ((sim.atkStage ?? 0) > 0) sim.atkStage -= 1;
              else if ((sim.atkStage ?? 0) < 0) sim.atkStage += 1;
              if ((sim.defStage ?? 0) > 0) sim.defStage -= 1;
              else if ((sim.defStage ?? 0) < 0) sim.defStage += 1;
              if ((sim.spdStage ?? 0) > 0) sim.spdStage -= 1;
              else if ((sim.spdStage ?? 0) < 0) sim.spdStage += 1;
            }
          }
          // Tick 5-minute Travel Meal Buff (passive HP regen + expiration)
          if (sim.mealBuff) {
            sim.mealBuff.timer -= dt;
            const mealDef = TRAVEL_MEAL_BUFFS[sim.mealBuff.id as TravelMealBuffId];
            if (mealDef && mealDef.regenPerSec > 0 && sim.hp < sim.maxHp) {
              sim.hp = Math.min(sim.maxHp, sim.hp + mealDef.regenPerSec * dt);
            }
            if (sim.mealBuff.timer <= 0) {
              sim.mealBuff = null;
            }
          }
          // Tick Follower Status Ailments (Burn/Poison DoT, Paralyze, Sleep) & Periodic Signature Ability Auras (Healer / Intimidate / Speed Boost)!
          const spdStageBonus = Math.max(0, (sim.spdStage ?? 0) * 0.08);
          for (const fl of sim.followers) {
            if (fl.fainted) continue;
            const ab = resolvePokemonAbility3D(fl.species);
            if ((fl.burnTimer ?? 0) > 0) {
              fl.burnTimer = Math.max(0, (fl.burnTimer ?? 0) - dt);
              fl.burnTick = (fl.burnTick ?? 1.1) - dt;
              if (fl.burnTick <= 0 && ab.id !== 'magic_guard') {
                fl.burnTick = 1.25;
                fl.hp = Math.max(1, fl.hp - Math.max(1, Math.round(fl.maxHp * 0.028)));
              }
            }
            if ((fl.poisonTimer ?? 0) > 0) {
              fl.poisonTimer = Math.max(0, (fl.poisonTimer ?? 0) - dt);
              fl.poisonTick = (fl.poisonTick ?? 1.1) - dt;
              if (fl.poisonTick <= 0 && ab.id !== 'magic_guard') {
                fl.poisonTick = 1.25;
                fl.hp = Math.max(1, fl.hp - Math.max(1, Math.round(fl.maxHp * 0.032)));
              }
            }
            if ((fl.paralyzeTimer ?? 0) > 0) {
              fl.paralyzeTimer = Math.max(0, (fl.paralyzeTimer ?? 0) - dt);
            }
            if ((fl.sleepTimer ?? 0) > 0) {
              fl.sleepTimer = Math.max(0, (fl.sleepTimer ?? 0) - dt);
              // Pause skill cooldown recovery while asleep
              fl.cds = fl.cds.map((c: number) => c + dt * 0.85);
            } else {
              const cdAccel =
                ((fl.paralyzeTimer ?? 0) > 0 ? -0.35 : 0) +
                (ab.id === 'speed_boost' ? 0.12 : 0) +
                spdStageBonus;
              if (cdAccel !== 0) {
                fl.cds = fl.cds.map((c: number) => Math.max(0, c - dt * cdAccel));
              }
            }
            // Periodic signature auras: Healer & Intimidate!
            if (ab.id === 'healer' || ab.id === 'intimidate') {
              fl.abilityCd = (fl.abilityCd ?? (ab.id === 'healer' ? 5.5 : 7.0)) - dt;
              if (fl.abilityCd <= 0) {
                if (ab.id === 'healer') {
                  fl.abilityCd = 7.0;
                  const needCure = sim.followers.find(
                    (ally: ActiveFollower) =>
                      !ally.fainted &&
                      ((ally.burnTimer ?? 0) > 0 ||
                        (ally.poisonTimer ?? 0) > 0 ||
                        (ally.paralyzeTimer ?? 0) > 0 ||
                        (ally.sleepTimer ?? 0) > 0 ||
                        ally.hp < ally.maxHp * 0.72),
                  );
                  if (needCure) {
                    needCure.burnTimer = 0;
                    needCure.poisonTimer = 0;
                    needCure.paralyzeTimer = 0;
                    needCure.sleepTimer = 0;
                    needCure.hp = Math.min(needCure.maxHp, needCure.hp + Math.round(needCure.maxHp * 0.14));
                    spawnPixelParticles(needCure.x, needCure.y + 0.9, needCure.z, vfxAtlas.heartSpark, 4, 2.2, 0.56, 3.0, 4.0);
                    sim.dmgPops.push({
                      id: sim.nextId++,
                      wx: needCure.x,
                      wy: needCure.y + 2.0,
                      wz: needCure.z,
                      text: '💗 治愈之心!',
                      color: '#f783ac',
                      life: 0.85,
                    });
                  }
                } else if (ab.id === 'intimidate') {
                  fl.abilityCd = 9.0;
                  const nearFoes = (sim.enemies as Enemy3D[])
                    .filter((e) => isCombatTargetableEnemy3D(e) && Math.hypot(e.x - fl.x, e.z - fl.z) <= 12.5)
                    .slice(0, 5);
                  if (nearFoes.length > 0) {
                    for (const nf of nearFoes) {
                      nf.atkStage = clampStatStage3D((nf.atkStage ?? 0) - 1);
                    }
                    sim.dmgPops.push({
                      id: sim.nextId++,
                      wx: fl.x,
                      wy: fl.y + 2.1,
                      wz: fl.z,
                      text: `🦁 威吓 (${nearFoes.length}敌攻-1)`,
                      color: '#ffa94d',
                      life: 0.95,
                    });
                  }
                }
              }
            }
          }
          if ((sim.teraBurstTimer ?? 0) > 0) {
            sim.teraBurstTimer = Math.max(0, sim.teraBurstTimer - dt);
            if (sim.teraBurstTimer <= 0) {
              sim.teraFocusFollowerId = '';
            }
            for (const fl of sim.followers) {
              if (!fl.fainted) {
                fl.cds = fl.cds.map((c: number) => Math.max(0, c - dt * 0.32));
              }
            }
          }
          // Tick Battle Weather Skill Override (大晴天 / 求雨 / 雪景 / 沙暴) + Sandstorm Periodic Chip!
          if (sim.battleWeatherOverride && sim.battleWeatherOverride.timer > 0) {
            sim.battleWeatherOverride.timer = Math.max(0, sim.battleWeatherOverride.timer - dt);
            if (sim.battleWeatherOverride.id === 'sandstorm') {
              sim.battleWeatherOverride.sandTickAcc = (sim.battleWeatherOverride.sandTickAcc ?? 0) + dt;
              if (sim.battleWeatherOverride.sandTickAcc >= 1.45) {
                sim.battleWeatherOverride.sandTickAcc = 0;
                const sandDmg = Math.max(6, Math.round(sim.baseAtk * sim.atkMult * 0.34));
                for (const en of sim.enemies as Enemy3D[]) {
                  if (!isCombatTargetableEnemy3D(en)) continue;
                  if (Math.hypot(en.x - sim.px, en.z - sim.pz) > 18) continue;
                  const el: string = SPECIES_CATALOG[en.species]?.element ?? 'normal';
                  if (el === 'rock' || el === 'ground' || el === 'steel') continue;
                  damageEnemy3D(en, sandDmg, '#e6a23c');
                  spawnPixelParticles(en.x, en.y + 0.7, en.z, vfxAtlas.koPuff, 2, 2.4, 0.45, 2.5, 4.0);
                }
              }
            }
            if (sim.battleWeatherOverride.timer <= 0) {
              sim.battleWeatherOverride = null;
            }
          }
          for (const fl of sim.followers) {
            if ((fl.evadeTimer ?? 0) > 0) fl.evadeTimer = Math.max(0, (fl.evadeTimer ?? 0) - dt);
            if ((fl.manualCmdCd ?? 0) > 0) fl.manualCmdCd = Math.max(0, (fl.manualCmdCd ?? 0) - dt);
          }
          // Update 3D Focus Target Reticle Ring!
          const focusEn = sim.focusedEnemyId
            ? (sim.enemies as Enemy3D[]).find((e) => e.id === sim.focusedEnemyId && isCombatTargetableEnemy3D(e))
            : undefined;
          if (focusEn) {
            if (!sim.focusRingMesh) {
              const fRing = createClearZoneBoundaryRing3D(focusEn.x, focusEn.y, focusEn.z, Math.max(1.35, focusEn.radius + 0.55), 0xff4d4f, 0.14, 0.92);
              scene.add(fRing);
              sim.focusRingMesh = fRing;
            }
            const fPulse = 0.9 + Math.sin(sim.elapsed * 9.0) * 0.12;
            sim.focusRingMesh.position.set(focusEn.x, focusEn.y + 0.12, focusEn.z);
            sim.focusRingMesh.scale.set(fPulse, 1, fPulse);
            sim.focusRingMesh.rotation.y += dt * 3.2;
          } else if (sim.focusRingMesh) {
            scene.remove(sim.focusRingMesh);
            sim.focusRingMesh = undefined;
            if (sim.focusedEnemyId) sim.focusedEnemyId = null;
          }
          // Update Active Dual-Pokémon Pledge Field (`rainbow_pledge` / `fire_sea_pledge` / `swamp_pledge`)!
          if (sim.activePledge) {
            const pl = sim.activePledge;
            pl.timer -= dt;
            pl.tickCd -= dt;
            const pScale = 0.98 + Math.sin(sim.elapsed * 3.2) * 0.03;
            pl.ringMesh.scale.set(pScale, 1, pScale);
            if (pl.tickCd <= 0) {
              pl.tickCd = 0.85;
              if (pl.kind === 'fire_sea_pledge') {
                const tickDmg = Math.max(10, Math.round(sim.baseAtk * sim.atkMult * 0.42));
                spawnPixelParticles(pl.x, pl.y + 0.6, pl.z, vfxAtlas.emberPuff, 5, 3.8, 0.68, 3.0, 5.0);
                for (const e of sim.enemies as Enemy3D[]) {
                  if (isCombatTargetableEnemy3D(e) && Math.hypot(e.x - pl.x, e.z - pl.z) <= pl.radius) {
                    e.burnTimer = Math.max(e.burnTimer ?? 0, 2.4);
                    damageEnemy3D(e, tickDmg, '#ff922b');
                  }
                }
              } else if (pl.kind === 'swamp_pledge') {
                spawnPixelParticles(pl.x, pl.y + 0.5, pl.z, vfxAtlas.healPlus, 4, 2.8, 0.58, 2.2, 4.0);
                for (const e of sim.enemies as Enemy3D[]) {
                  if (isCombatTargetableEnemy3D(e) && Math.hypot(e.x - pl.x, e.z - pl.z) <= pl.radius) {
                    e.slowTimer = Math.max(e.slowTimer ?? 0, 2.2);
                    e.vulnerableTimer = Math.max(e.vulnerableTimer ?? 0, 2.2);
                  }
                }
              } else if (pl.kind === 'rainbow_pledge') {
                spawnPixelParticles(sim.px, sim.py + 0.8, sim.pz, vfxAtlas.starGlint, 3, 2.6, 0.6, 3.2, 3.5);
              }
            }
            if (pl.timer <= 0) {
              scene.remove(pl.ringMesh);
              sim.activePledge = null;
            }
          }
          if (isDevCheatActive('trainerInvincible') && sim.hp < sim.maxHp) {
            sim.hp = sim.maxHp;
          }
          if (sim.boostTimer > 0) sim.boostTimer = Math.max(0, sim.boostTimer - dt);
          if ((sim.tailwindTimer ?? 0) > 0) sim.tailwindTimer = Math.max(0, (sim.tailwindTimer ?? 0) - dt);
          if ((sim.atkBuffTimer ?? 0) > 0) sim.atkBuffTimer = Math.max(0, (sim.atkBuffTimer ?? 0) - dt);
          if ((sim.calmMindTimer ?? 0) > 0) sim.calmMindTimer = Math.max(0, (sim.calmMindTimer ?? 0) - dt);
          if ((sim.screenTimer ?? 0) > 0) sim.screenTimer = Math.max(0, (sim.screenTimer ?? 0) - dt);
          if ((sim.helpingHandTimer ?? 0) > 0) sim.helpingHandTimer = Math.max(0, (sim.helpingHandTimer ?? 0) - dt);
          // Subtle live ambient 3D particles while squad support buffs are active!
          sim.timers.buffVfx = (sim.timers.buffVfx ?? 0.32) - dt;
          if (sim.timers.buffVfx <= 0) {
            sim.timers.buffVfx = 0.34;
            if ((sim.tailwindTimer ?? 0) > 0) {
              spawnPixelParticles(sim.px, sim.py + 0.5, sim.pz, vfxAtlas.starGlint, 1, 2.4, 0.48, 1.8, 3.0);
            }
            if ((sim.atkBuffTimer ?? 0) > 0) {
              spawnPixelParticles(sim.px, sim.py + 0.6, sim.pz, vfxAtlas.emberPuff, 1, 1.6, 0.46, 2.8, 2.5);
            }
            if ((sim.screenTimer ?? 0) > 0 || (sim.calmMindTimer ?? 0) > 0) {
              spawnPixelParticles(sim.px, sim.py + 0.8, sim.pz, vfxAtlas.electricSpark, 1, 1.4, 0.44, 2.2, 2.2);
            }
            if ((sim.teraBurstTimer ?? 0) > 0) {
              spawnPixelParticles(sim.px, sim.py + 1.0, sim.pz, vfxAtlas.iceShard, 2, 2.2, 0.54, 3.0, 2.6);
              for (const fl of sim.followers) {
                if (!fl.fainted && Math.random() < 0.65) {
                  spawnPixelParticles(fl.x, fl.y + 0.9, fl.z, vfxAtlas.starGlint, 1, 1.8, 0.52, 2.8, 2.4);
                }
              }
            }
          }
          if ((sim.regenTimer ?? 0) > 0) {
            sim.regenTimer = Math.max(0, (sim.regenTimer ?? 0) - dt);
            sim.regenTick = (sim.regenTick ?? 0.9) - dt;
            if (sim.regenTick <= 0) {
              sim.regenTick = 0.9;
              if (sim.hp > 0 && sim.hp < sim.maxHp) {
                const tickHeal = Math.max(2, Math.round(sim.maxHp * 0.024));
                sim.hp = Math.min(sim.maxHp, sim.hp + tickHeal);
                spawnPixelParticles(sim.px, sim.py + 0.6, sim.pz, vfxAtlas.healPlus, 2, 1.4, 0.5, 3.0, 3.5);
              }
              for (const fl of sim.followers) {
                if (!fl.fainted && fl.hp < fl.maxHp) {
                  fl.hp = Math.min(fl.maxHp, fl.hp + Math.max(3, Math.round(fl.maxHp * 0.036)));
                  spawnPixelParticles(fl.x, fl.y + 0.5, fl.z, vfxAtlas.healPlus, 1, 1.2, 0.45, 2.8, 3.5);
                }
              }
            }
          }
          // Cross-System Awakening Squad Synergies (Dual Mega / Twin G-Max / Prism Choir / Hidden Trinity Resonance / Alpha Dominion!)
          const liveSyn = evaluateAwakeningSynergies(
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
          if (liveSyn.regenPctPerSec > 0) {
            sim.synergyRegenAccum = (sim.synergyRegenAccum ?? 0) + dt;
            if (sim.synergyRegenAccum >= 1.0) {
              sim.synergyRegenAccum -= 1.0;
              sim.hp = Math.min(sim.maxHp, sim.hp + Math.max(2, Math.round(sim.maxHp * liveSyn.regenPctPerSec)));
              for (const fl of sim.followers) {
                if (!fl.fainted && fl.hp < fl.maxHp) {
                  fl.hp = Math.min(fl.maxHp, fl.hp + Math.max(2, Math.round(fl.maxHp * liveSyn.regenPctPerSec)));
                }
              }
            }
          }
          if (liveSyn.hasTrinity) {
            if (!sim.trinityBadgeAwarded) {
              sim.trinityBadgeAwarded = true;
              sound.play('levelup');
              const tl = (prefsRef.current.language ?? 'zh') as 'zh' | 'en' | 'ja';
              showBanner(
                tl === 'en'
                  ? '[TRINITY RESONANCE] Mega + G-Max + Terastal united! Squad DMG +28%, CD -18%, auto Sky Meteors!'
                  : tl === 'ja'
                    ? '[三位一体共鳴] メガ・キョダイ・テラス集結！全隊ダメ+28%・CD-18%・星隕自動発動！'
                    : '[三位一体共鸣] Mega + 超极巨 + 太晶同台！全队伤 +28%、冷却 -18%，每 6 秒天降星陨！',
                4200,
              );
              onUpdateMeta?.((prev) => {
                const cur = prev.unlockedBadges ?? [];
                if (cur.includes('trinity_resonance_badge')) return prev;
                return { ...prev, unlockedBadges: [...cur, 'trinity_resonance_badge'] };
              });
            }
            sim.trinityMeteorCd = (sim.trinityMeteorCd ?? 4.0) - dt;
            if (sim.trinityMeteorCd <= 0 && !inTownPeaceZone) {
              sim.trinityMeteorCd = 6.0;
              const liveFoes = sim.enemies.filter((e) => isCombatTargetableEnemy3D(e) && Math.hypot(e.x - sim.px, e.z - sim.pz) <= 24);
              if (liveFoes.length > 0) {
                const target = liveFoes[Math.floor(Math.random() * liveFoes.length)];
                const meteorRad = 6.8;
                const procMult = metaBonusesRef.current.awakeningProcDmgMult ?? 1;
                const meteorDmg = Math.max(36, Math.round(sim.baseAtk * sim.atkMult * 2.1 * procMult));
                spawnSkyMeteor3D?.(target.x, target.y, target.z, 0xffd43b, meteorRad, 0.52);
                spawnShockwaveTorus3D?.(target.x, target.y + 0.18, target.z, 0xda77f2, meteorRad, 0.48);
                spawnPixelParticles(target.x, target.y + 1.0, target.z, vfxAtlas.starGlint, 10, 5.4, 0.85, 4.8, 5.0);
                for (const en of liveFoes) {
                  if (Math.hypot(en.x - target.x, en.z - target.z) <= meteorRad) {
                    damageEnemy3D(en, meteorDmg, '#ffe066', undefined, { isCrit: true });
                  }
                }
                // Pull nearby XP/coins on Trinity Starfall!
                for (const lt of sim.loots) {
                  if ((lt.kind === 'xp' || lt.kind === 'coin') && Math.hypot(lt.x - sim.px, lt.z - sim.pz) <= 22) {
                    lt.x = sim.px + (Math.random() - 0.5) * 1.4;
                    lt.z = sim.pz + (Math.random() - 0.5) * 1.4;
                  }
                }
              }
            }
          }
          const tac = tacticsRef.current;
          const cdFactor =
            sim.cdMult *
            liveSyn.cdMult *
            (tac.castMode === 'charged' ? 1.3 : 1.0) *
            (sim.boostTimer > 0 ? 0.65 : 1.0) *
            ((sim.tailwindTimer ?? 0) > 0 ? 0.78 : 1.0) *
            ((sim.calmMindTimer ?? 0) > 0 ? 0.82 : 1.0);
          let triggerSalvo = false;
          if (tac.castMode === 'salvo') {
            sim.salvoTimer -= dt;
            if (sim.salvoTimer <= 0 && sim.enemies.length > 0) {
              sim.salvoTimer = Math.max(0.95, 1.75 * sim.cdMult);
              triggerSalvo = true;
            }
          }

          const fCount = sim.followers.length;
          let tankSlotCounter = 0;
          for (let i = 0; i < fCount; i++) {
            const f = sim.followers[i];
            if (f.castAnim > 0) f.castAnim = Math.max(0, f.castAnim - dt);
            if (f.invuln > 0) f.invuln = Math.max(0, f.invuln - dt);
            if ((f.shieldTimer ?? 0) > 0) f.shieldTimer = Math.max(0, (f.shieldTimer ?? 0) - dt);
            if ((f.awakeningTimer ?? 0) > 0) {
              f.awakeningTimer = Math.max(0, (f.awakeningTimer ?? 0) - dt);
              if (f.awakeningTimer <= 0 && !f.permanentAwakeningForm) {
                if (f.awakeningCrown) {
                  disposeAwakeningCrown3D(f.awakeningCrown, scene);
                  f.awakeningCrown = undefined;
                }
                f.awakeningForm = null;
                f.awakeningTex = undefined;
                if (f.alphaCrown && !f.fainted) {
                  f.alphaCrown.group.visible = true;
                }
                if (f.sprite) {
                  const skinDef = f.skin ? getSkinDef(f.skin) : undefined;
                  const baseTint = skinDef && skinDef.id !== 'classic' && !skinDef.usesOfficialShiny ? skinDef.tintHex3D : 0xffffff;
                  (f.sprite.material as THREE.MeshBasicMaterial).color.setHex(baseTint);
                }
              }
            }
            // Gigantamax Periodic Combat Proc: G-Max Stomp (crimson knockback shockwave + shield shred + team shield!)
            const activeFollowerForm = f.permanentAwakeningForm ?? ((f.awakeningTimer ?? 0) > 0 ? f.awakeningForm : null);
            if (!f.fainted && !inTownPeaceZone && activeFollowerForm?.kind === 'gmax') {
              f.gmaxStompCd = (f.gmaxStompCd ?? 1.8) - dt;
              if (f.gmaxStompCd <= 0) {
                f.gmaxStompCd = liveSyn.gmaxStompIntervalSec;
                const stompRad = 5.8 * liveSyn.gmaxStompRadiusMult;
                const nearFoes = sim.enemies.filter(
                  (e) => isCombatTargetableEnemy3D(e) && Math.hypot(e.x - f.x, e.z - f.z) <= stompRad + 4.5,
                );
                if (nearFoes.length > 0) {
                  const ovMult = 1 + (f.awakeningOverclockLv ?? 0) * 0.25;
                  const procMult = metaBonusesRef.current.awakeningProcDmgMult ?? 1;
                  const stompDmg = Math.max(22, Math.round(sim.baseAtk * sim.atkMult * 1.1 * ovMult * procMult));
                  spawnShockwaveTorus3D?.(f.x, f.y + 0.14, f.z, 0xff2a6d, stompRad, 0.42);
                  spawnPixelParticles(f.x, f.y + 0.65, f.z, vfxAtlas.emberPuff, 6, 4.2, 0.72, 3.2, 4.5);
                  for (const en of nearFoes) {
                    const distEn = Math.hypot(en.x - f.x, en.z - f.z);
                    if (distEn <= stompRad) {
                      if ((en.shieldHp ?? 0) > 0) en.shieldHp = Math.max(0, en.shieldHp! - 1.5);
                      en.slowTimer = Math.max(en.slowTimer ?? 0, 1.8);
                      damageEnemy3D(en, stompDmg, '#ff4d6d', f.id, {
                        kbDirX: en.x - f.x,
                        kbDirZ: en.z - f.z,
                      });
                    }
                  }
                  const hasFortressPact = Boolean(sim.activePacts?.has('gmax_fortress'));
                  for (const ally of sim.followers) {
                    if (!ally.fainted) {
                      ally.shieldTimer = Math.max(ally.shieldTimer ?? 0, 3.2);
                      if (hasFortressPact) {
                        ally.hp = Math.min(ally.maxHp, ally.hp + Math.max(3, Math.round(ally.maxHp * 0.04)));
                      }
                    }
                  }
                  if (hasFortressPact) {
                    sim.hp = Math.min(sim.maxHp, sim.hp + Math.max(3, Math.round(sim.maxHp * 0.04)));
                  }
                }
              }
            }
            // Owned Alpha Presence: intimidating red-ring slow aura on nearby wild foes!
            if (!f.fainted && f.isAlpha && !inTownPeaceZone) {
              f.alphaPresenceCd = (f.alphaPresenceCd ?? 0.6) - dt;
              if (f.alphaPresenceCd <= 0) {
                f.alphaPresenceCd = 1.2;
                for (const en of sim.enemies) {
                  if (isCombatTargetableEnemy3D(en) && !en.isBoss && Math.hypot(en.x - f.x, en.z - f.z) <= 6.5) {
                    en.slowTimer = Math.max(en.slowTimer ?? 0, 1.5);
                  }
                }
              }
            }
            if (f.hitFlash > 0) {
              f.hitFlash = Math.max(0, f.hitFlash - dt);
              if (f.hitFlash <= 0 && f.sprite) {
                const skinDef = f.skin ? getSkinDef(f.skin) : undefined;
                const baseTint = skinDef && skinDef.id !== 'classic' && !skinDef.usesOfficialShiny ? skinDef.tintHex3D : 0xffffff;
                (f.sprite.material as THREE.MeshBasicMaterial).color.setHex(baseTint);
              }
            } else if (f.sprite && f.castHex) {
              if (f.castAnim > 0.08) {
                (f.sprite.material as THREE.MeshBasicMaterial).color.setHex(f.castHex);
              } else {
                const skinDef = f.skin ? getSkinDef(f.skin) : undefined;
                const baseTint = skinDef && skinDef.id !== 'classic' && !skinDef.usesOfficialShiny ? skinDef.tintHex3D : 0xffffff;
                (f.sprite.material as THREE.MeshBasicMaterial).color.setHex(baseTint);
                f.castHex = undefined;
              }
            }

            // Fainted Pokémon recover inside their Pokéball and rejoin automatically after 16s (2.5x faster in Safe Zone / Town)!
            if (isDevCheatActive('petInvincible')) {
              if (f.fainted) {
                f.fainted = false;
                f.reviveTimer = 0;
                f.hp = f.maxHp;
                if (f.sprite) f.sprite.visible = true;
                if (f.shadow) f.shadow.visible = true;
                if (f.tauntRing) f.tauntRing.visible = true;
              } else if (f.hp < f.maxHp) {
                f.hp = f.maxHp;
              }
            }
            if (f.fainted) {
              if (f.sprite) f.sprite.visible = false;
              if (f.shadow) f.shadow.visible = false;
              if (f.tauntRing) f.tauntRing.visible = false;
              if (f.awakeningCrown) f.awakeningCrown.group.visible = false;
              if (f.alphaCrown) f.alphaCrown.group.visible = false;
              if (f.leafMeshes) {
                for (const bm of f.leafMeshes) bm.visible = false;
              }
              f.x = sim.px;
              f.z = sim.pz;
              f.y = sim.py;
              const recoverRate = inTownPeaceZone || activeZone ? 2.5 : 1.0;
              f.reviveTimer -= dt * recoverRate;
              if (f.reviveTimer <= 0) {
                f.fainted = false;
                f.reviveTimer = 0;
                f.hp = Math.round(f.maxHp * 0.68);
                f.invuln = 1.6;
                const angRev = (i * Math.PI * 2) / Math.max(1, fCount) + 0.5;
                f.x = sim.px + Math.cos(angRev) * 2.2;
                f.z = sim.pz + Math.sin(angRev) * 2.2;
                f.y = Math.max(WATER_LEVEL_3D + 0.1, getWalkableSurfaceHeight3D(f.x, f.z));
                if (f.sprite) f.sprite.visible = true;
                if (f.shadow) f.shadow.visible = true;
                if (f.alphaCrown && !((f.awakeningTimer ?? 0) > 0)) f.alphaCrown.group.visible = true;
                if (f.tauntRing) f.tauntRing.visible = true;
                spawnGroundDecalWave(f.x, f.y, f.z, vfxAtlas.healCircleDecal, 2.8, 0.42);
                spawnPixelParticles(f.x, f.y + 0.6, f.z, vfxAtlas.starGlint, 8, 3.8, 0.72, 3.4, 6.0);
                sound.play('pokeball');
                showBanner(`✨ ${f.name} 休整完毕，重返战场！`, 2200);
              }
              continue;
            }

            // Mounted Follower Merge: while this squad Pokémon is carrying the protagonist, hide its standalone twin mesh!
            if (sim.mountedFollowerId && sim.mountedFollowerId === f.id) {
              if (f.sprite) f.sprite.visible = false;
              if (f.shadow) f.shadow.visible = false;
              if (f.tauntRing) f.tauntRing.visible = false;
              if (f.leafMeshes) {
                for (const bm of f.leafMeshes) bm.visible = false;
              }
              f.x = sim.px;
              f.y = sim.py;
              f.z = sim.pz;
              continue;
            }

            // Peaceful Town Mode: recall extra followers (i > 0) cleanly into Pokéballs, keeping ONLY lead partner!
            if (inTownPeaceZone && i > 0) {
              if (f.sprite) f.sprite.visible = false;
              if (f.shadow) f.shadow.visible = false;
              if (f.tauntRing) f.tauntRing.visible = false;
              if (f.leafMeshes) {
                for (const bm of f.leafMeshes) bm.visible = false;
              }
              f.x = sim.px;
              f.z = sim.pz;
              continue;
            }
            if (f.sprite) f.sprite.visible = true;
            if (f.shadow) f.shadow.visible = true;
            if (f.tauntRing) f.tauntRing.visible = true;
            if (f.leafMeshes) {
              for (const bm of f.leafMeshes) bm.visible = !inTownPeaceZone;
            }

            const isTankRole = f.role === 'tank';
            const myTankIdx = isTankRole ? tankSlotCounter++ : 0;
            const hasCloseSkill = f.skills.some((s) => s === 'razor_leaf' || s === 'water_pulse');

            // Authentic Natural AI + Physical Contact Charge/Tackle Attacks (No nervous pacing around Hero!)
            const isMeleeCharger =
              isTankRole ||
              f.role === 'bruiser' ||
              f.species === 'munchlax' ||
              f.species === 'eevee' ||
              f.species === 'meowth' ||
              f.species === 'squirtle' ||
              f.species === 'bulbasaur' ||
              f.species === 'dratini' ||
              hasCloseSkill;
            f.dashCd = Math.max(0, (f.dashCd ?? 1.5) - dt);
            const leashMax = isTankRole ? 8.2 : tac.formation === 'hunt' ? 14.5 : tac.formation === 'vanguard' ? 11.5 : 10.5;
            const engageRadius = tac.formation === 'hunt' ? 16.5 : tac.formation === 'vanguard' ? 13.0 : 12.0;
            const distToRed = Math.hypot(f.x - sim.px, f.z - sim.pz);

            const duelEnemies = sim.enemies.filter((en: Enemy3D) => en.isStreetDuel && en.hp > 0);
            const hasStreetDuel = duelEnemies.length > 0;
            // Pick nearest / priority enemy inside engagement range around Hero (engages consenting street duelists even inside peaceful towns!)
            const candidates =
              inTownPeaceZone && !hasStreetDuel
                ? []
                : pickTargetForFollower(f, inTownPeaceZone ? duelEnemies : sim.enemies, tac.targetPriority);
            const engageTarget =
              inTownPeaceZone && !hasStreetDuel
                ? undefined
                : candidates.find((en: Enemy3D) => Math.hypot(en.x - sim.px, en.z - sim.pz) < engageRadius);

            // Pure Tank Taunt Shield Pulse: periodically draws enemy aggro & emits a crisp blue protective pulse!
            if (isTankRole && !inTownPeaceZone && !activeZone) {
              f.tauntCd = Math.max(0, f.tauntCd - dt);
              if (f.tauntCd <= 0) {
                const tauntR = POKEMON_COMBAT_ROLES.tank.tauntRadius;
                const nearbyThreats = sim.enemies.filter(
                  (en: Enemy3D) => en.hp > 0 && !en.knockedOut && Math.hypot(en.x - f.x, en.z - f.z) < tauntR,
                );
                if (nearbyThreats.length > 0) {
                  f.tauntCd = 4.6;
                  f.castAnim = 0.24;
                  spawnGroundDecalWave(f.x, f.y, f.z, vfxAtlas.waterWaveDecal, 4.4, 0.44);
                  spawnShieldDome3D?.(f.x, f.y, f.z, 0x339af0, 2.05, 0.56);
                  spawnShockwaveTorus3D?.(f.x, f.y, f.z, 0x4dabf7, 4.4, 0.38);
                  spawnGlowFlash(f.x, f.y, f.z, 0x339af0, 3.0, 0.34);
                  spawnPixelParticles(f.x, f.y + 0.8, f.z, vfxAtlas.electricSpark, 5, 3.2, 0.6, 2.2, 7.0);
                  for (const th of nearbyThreats) {
                    th.aggroed = true;
                    if (!th.isBoss) {
                      const td = Math.hypot(f.x - th.x, f.z - th.z) || 1;
                      if (td > 2.2) {
                        th.x += ((f.x - th.x) / td) * 0.65;
                        th.z += ((f.z - th.z) / td) * 0.65;
                      }
                    }
                  }
                }
              }
            }

            // Trigger real physical Contact Charge / Body Slam lunge for melee/bruiser Pokémon!
            // Tanks only perform short guard-slams near the Trainer so they never abandon the frontline!
            if (
              isMeleeCharger &&
              (f.dashTimer ?? 0) <= 0 &&
              (f.dashCd ?? 0) <= 0 &&
              engageTarget &&
              distToRed < (isTankRole ? 5.6 : leashMax) &&
              (!isTankRole || Math.hypot(engageTarget.x - sim.px, engageTarget.z - sim.pz) < 7.5)
            ) {
              const dEn = Math.hypot(engageTarget.x - f.x, engageTarget.z - f.z);
              if (dEn > 1.2 && dEn < 9.5) {
                const lungeSpd = f.species === 'munchlax' ? 16.5 : 20.5;
                f.dashVx = ((engageTarget.x - f.x) / dEn) * lungeSpd;
                f.dashVz = ((engageTarget.z - f.z) / dEn) * lungeSpd;
                f.dashTimer = 0.28;
                f.dashCd = f.species === 'munchlax' ? 3.4 : 3.8;
                f.dashHitIds = new Set<number>();
                f.castAnim = 0.26;
                spawnGroundDecalWave(f.x, f.y, f.z, vfxAtlas.waterWaveDecal, 2.2, 0.24);
                spawnShockwaveTorus3D?.(f.x, f.y, f.z, f.species === 'munchlax' ? 0xffd43b : 0xffa94d, 2.4, 0.26);
                spawnPixelParticles(f.x, f.y + 0.3, f.z, vfxAtlas.koPuff, 6, 4.2, 0.78, 2.2, 6.5);
              }
            }

            let skillMotionAirY = 0;
            let skillMotionRollZ = 0;
            if (f.skillMotion && (f.dashTimer ?? 0) <= 0) {
              const sm = f.skillMotion;
              sm.age += dt;
              const u = Math.min(1, sm.age / Math.max(0.12, sm.duration));
              let interp = 0;
              if (sm.kind === 'dash_through') {
                if (u < 0.14) {
                  interp = -0.05 * Math.sin((u / 0.14) * Math.PI);
                } else if (u < 0.56) {
                  const d = (u - 0.14) / 0.42;
                  interp = 1 - Math.pow(1 - d, 2.5);
                  skillMotionAirY = Math.sin(d * Math.PI) * sm.peakY;
                  skillMotionRollZ = -0.22 * sm.spinDir;
                } else if (u < 0.72) {
                  interp = 1.0;
                } else {
                  const b = (u - 0.72) / 0.28;
                  interp = 1 - (b * b * (3 - 2 * b));
                  skillMotionAirY = Math.sin(b * Math.PI) * 0.65;
                }
              } else if (sm.kind === 'leap_slam') {
                if (u < 0.14) {
                  interp = 0;
                } else if (u < 0.58) {
                  const l = (u - 0.14) / 0.44;
                  interp = l * l * (3 - 2 * l);
                  skillMotionAirY = Math.sin(Math.pow(l, 0.82) * Math.PI) * sm.peakY;
                } else if (u < 0.74) {
                  interp = 1.0;
                } else {
                  const b = (u - 0.74) / 0.26;
                  interp = 1 - (b * b * (3 - 2 * b));
                  skillMotionAirY = Math.sin(b * Math.PI) * 0.85;
                }
              } else if (sm.kind === 'spin_roll') {
                if (u < 0.62) {
                  const r = u / 0.62;
                  interp = Math.sin(r * Math.PI * 0.5);
                  skillMotionAirY = Math.sin(r * Math.PI) * 0.6;
                  skillMotionRollZ = r * Math.PI * 6 * sm.spinDir;
                } else {
                  const b = (u - 0.62) / 0.38;
                  interp = 1 - (b * b * (3 - 2 * b));
                  skillMotionAirY = Math.sin(b * Math.PI) * 0.5;
                }
              } else {
                // melee_rush
                if (u < 0.32) {
                  const a = u / 0.32;
                  interp = 1 - Math.pow(1 - a, 2.2);
                  skillMotionAirY = Math.sin(a * Math.PI) * 0.36;
                } else if (u < 0.72) {
                  const fl = (u - 0.32) / 0.4;
                  const jab = Math.sin(fl * Math.PI * 4);
                  interp = 1.0 + jab * 0.08;
                  skillMotionAirY = Math.abs(jab) * 0.24;
                } else {
                  const b = (u - 0.72) / 0.28;
                  interp = 1 - (b * b * (3 - 2 * b));
                  skillMotionAirY = Math.sin(b * Math.PI) * 0.5;
                }
              }
              const nextFx = sm.startX + (sm.targetX - sm.startX) * interp;
              const nextFz = sm.startZ + (sm.targetZ - sm.startZ) * interp;
              f.vx = dt > 1e-4 ? (nextFx - f.x) / dt : 0;
              f.vz = dt > 1e-4 ? (nextFz - f.z) / dt : 0;
              f.x = nextFx;
              f.z = nextFz;
              if (activeTownNow) {
                const fPos = { x: f.x, z: f.z };
                resolveTownWallCollisions(fPos, 0.72, activeTownNow.colliders, f.y);
                f.x = fPos.x;
                f.z = fPos.z;
              }
              f.y = getWalkableSurfaceHeight3D(f.x, f.z, f.y);
              if (u >= 1) {
                f.skillMotion = undefined;
              }
            } else if ((f.dashTimer ?? 0) > 0) {
              // Active physical contact tackle/charge straight through enemies!
              f.dashTimer = Math.max(0, (f.dashTimer ?? 0) - dt);
              f.vx = f.dashVx ?? 0;
              f.vz = f.dashVz ?? 0;
              // Water-loving / Flying companions glide over rivers & lakes freely; Land companions DISLIKE water (steer toward dry shore unless actively forced across, and wade slower if in water!)
              const isWaterOrFly =
                isDevCheatActive('freeWater') ||
                isDevCheatActive('freeFlight') ||
                canPokemonSurf(f.species) ||
                canPokemonFly(f.species, f.stage);
              const candFx = f.x + f.vx * dt;
              const candFz = f.z + f.vz * dt;
              const candFy = getWalkableSurfaceHeight3D(candFx, candFz);
              const inWaterNow = getWalkableSurfaceHeight3D(f.x, f.z) < WATER_LEVEL_3D - 0.08;
              const candInWater = candFy < WATER_LEVEL_3D - 0.08;
              if (!isWaterOrFly && candInWater && !inWaterNow && distToRed < leashMax * 0.85) {
                // Land Pokémon prefers to stay dry along the bank instead of casually stepping into the lake!
                f.vx *= 0.22;
                f.vz *= 0.22;
              } else {
                const wadeMult = !isWaterOrFly && (inWaterNow || candInWater) ? 0.56 : 1.0;
                f.x += f.vx * dt * wadeMult;
                f.z += f.vz * dt * wadeMult;
              }
              // Keep followers from clipping through town walls & buildings!
              if (activeTownNow) {
                const fPos = { x: f.x, z: f.z };
                resolveTownWallCollisions(fPos, 0.72, activeTownNow.colliders, f.y);
                f.x = fPos.x;
                f.z = fPos.z;
              }
              const rawFy = getWalkableSurfaceHeight3D(f.x, f.z, f.y);
              f.y =
                rawFy < WATER_LEVEL_3D - 0.05
                  ? isWaterOrFly
                    ? WATER_LEVEL_3D + 0.14
                    : WATER_LEVEL_3D - 0.08
                  : rawFy;
              const contactR = Math.min(3.6, Math.max(1.25, getPokemonWorldScale3D(f.species, f.stage, 1.0) * 0.42));
              for (const en of sim.enemies) {
                if (en.hp > 0 && !f.dashHitIds?.has(en.id) && Math.hypot(en.x - f.x, en.z - f.z) < en.radius + contactR) {
                  f.dashHitIds?.add(en.id);
                  const syn = getElementalSynergyBonus(SPECIES_CATALOG[f.species].element, metaRef.current);
                  const wMod = getWeatherCombatBonus(
                    liveWeatherRef.current.kind,
                    SPECIES_CATALOG[f.species].element,
                    liveWeatherRef.current.intensity,
                    liveWeatherRef.current.tempC,
                  );
                  const slamDmg = Math.round(
                    sim.baseAtk * sim.atkMult * syn.atkMult * wMod.atkMult * (f.species === 'munchlax' ? 1.35 : 1.0) * (0.82 + f.level * 0.14),
                  );
                  damageEnemy3D(en, slamDmg, f.species === 'munchlax' ? '#ffd43b' : '#ffa94d', f.id, {
                    hitType: 'fighting',
                    isPhysical: true,
                    kbDirX: en.x - f.x,
                    kbDirZ: en.z - f.z,
                  });
                  spawnSpriteBurst(en.x, en.y + 1.0, en.z, vfxAtlas.explosionBurst, f.species === 'munchlax' ? 2.4 : 1.65, 0.26);
                  if (f.species === 'munchlax') {
                    spawnGroundDecalWave(en.x, en.y, en.z, vfxAtlas.fireBlastDecal, 3.2, 0.34);
                    if (prefsRef.current.screenShake) shakeRef.current = Math.max(shakeRef.current, 0.16);
                  }
                  if (!en.isBoss) {
                    const kd = Math.hypot(en.x - f.x, en.z - f.z) || 1;
                    en.x += ((en.x - f.x) / kd) * (f.species === 'munchlax' ? 2.8 : 1.8);
                    en.z += ((en.z - f.z) / kd) * (f.species === 'munchlax' ? 2.8 : 1.8);
                  }
                }
              }
            } else {
              // Nature-driven escort formation & combat positioning (Adamant leads ahead, Timid tucks behind, Gentle clings close, Naive scouts loot, Relaxed naps!)
              const natProf = resolveNatureBehavior3D(f.nature);
              const slotAng = sim.facingAngle + Math.PI + ((i - (fCount - 1) / 2) * 0.65);
              const escortScale = getPokemonWorldScale3D(f.species, f.stage, 1.0);
              const escortR = (2.6 + (i % 2) * 1.15 + Math.max(0, (escortScale - 3.2) * 0.34)) * natProf.followDistMul;
              const leadFwdX = Math.sin(sim.facingAngle) * natProf.forwardLeadBias;
              const leadFwdZ = Math.cos(sim.facingAngle) * natProf.forwardLeadBias;
              let goalX = sim.px + Math.sin(slotAng) * escortR + leadFwdX + f.wanderX * 0.35;
              let goalZ = sim.pz + Math.cos(slotAng) * escortR + leadFwdZ + f.wanderZ * 0.35;
              let maxSpd = 7.4 * sim.speedMult * natProf.speedMul;

              if ((f.evadeTimer ?? 0) > 0) {
                // Tactical Whistle Recall: sprint swiftly back to Trainer's side (physical dash, ZERO teleport!)
                const evAng = f.evadeSlotAng ?? slotAng;
                goalX = sim.px + Math.cos(evAng) * 2.15;
                goalZ = sim.pz + Math.sin(evAng) * 2.15;
                maxSpd = 19.0 * sim.speedMult;
                if (Math.hypot(goalX - f.x, goalZ - f.z) > 1.2 && Math.random() < 0.45) {
                  spawnPixelParticles(f.x, f.y + 0.6, f.z, vfxAtlas.starGlint, 1, 1.8, 0.5, 1.8, 4.0);
                }
              } else if (distToRed > leashMax) {
                const backAng = Math.atan2(f.z - sim.pz, f.x - sim.px);
                goalX = sim.px + Math.cos(backAng) * 3.4;
                goalZ = sim.pz + Math.sin(backAng) * 3.4;
                maxSpd = 10.8 * sim.speedMult * Math.max(0.92, natProf.speedMul);
              } else if (isTankRole && !inTownPeaceZone && engageTarget) {
                // Pure Tank Frontline Interpose: physically step BETWEEN the Trainer and the incoming enemy wave to block shots & hold aggro!
                const nearby = sim.enemies
                  .filter((en: Enemy3D) => en.hp > 0 && !en.knockedOut && Math.hypot(en.x - sim.px, en.z - sim.pz) < 16)
                  .sort((a: Enemy3D, b: Enemy3D) => Math.hypot(a.x - sim.px, a.z - sim.pz) - Math.hypot(b.x - sim.px, b.z - sim.pz))
                  .slice(0, 5);
                let txSum = 0;
                let tzSum = 0;
                for (const th of nearby) {
                  const d = Math.hypot(th.x - sim.px, th.z - sim.pz) || 1;
                  const w = 1 / Math.max(2.0, d);
                  txSum += ((th.x - sim.px) / d) * w;
                  tzSum += ((th.z - sim.pz) / d) * w;
                }
                const tLen = Math.hypot(txSum, tzSum) || 1;
                const baseThreatAng = Math.atan2(tzSum / tLen, txSum / tLen);
                const fanOffset = myTankIdx === 0 ? 0 : (myTankIdx % 2 === 1 ? 1 : -1) * 0.55 * Math.ceil(myTankIdx / 2);
                const guardAng = baseThreatAng + fanOffset;
                const nearestDist = nearby[0] ? Math.hypot(nearby[0].x - sim.px, nearby[0].z - sim.pz) : 5.0;
                const guardDist = Math.max(2.2, Math.min(4.0, nearestDist * 0.58));
                goalX = sim.px + Math.cos(guardAng) * guardDist;
                goalZ = sim.pz + Math.sin(guardAng) * guardDist;
                f.faceX = Math.cos(baseThreatAng);
                f.faceZ = Math.sin(baseThreatAng);
                maxSpd = 9.2 * sim.speedMult * natProf.speedMul;
              } else if (engageTarget) {
                const baseIdeal = isMeleeCharger ? 2.2 : tac.formation === 'hunt' ? 5.0 : 6.4;
                const idealDist = Math.max(1.8, baseIdeal * natProf.idealCombatDistMul);
                const toEnX = engageTarget.x - f.x;
                const toEnZ = engageTarget.z - f.z;
                const dEn = Math.hypot(toEnX, toEnZ) || 1;
                if (natProf.skittishBackpedalDist > 0 && dEn < natProf.skittishBackpedalDist && !isMeleeCharger) {
                  // Timid / Gentle natures instinctively scurry back behind the Trainer when an enemy rushes close!
                  goalX = f.x - (toEnX / dEn) * 3.0;
                  goalZ = f.z - (toEnZ / dEn) * 3.0;
                  maxSpd = 8.4 * sim.speedMult * natProf.speedMul;
                } else if (dEn > idealDist + 1.4) {
                  // Purposefully advance toward enemy
                  goalX = engageTarget.x - (toEnX / dEn) * idealDist;
                  goalZ = engageTarget.z - (toEnZ / dEn) * idealDist;
                  maxSpd = 8.6 * sim.speedMult * natProf.speedMul;
                } else if (dEn < idealDist - 1.5 && !isMeleeCharger) {
                  // Ranged caster steps back smoothly out of melee reach
                  goalX = f.x - (toEnX / dEn) * 2.2;
                  goalZ = f.z - (toEnZ / dEn) * 2.2;
                  maxSpd = 5.8 * sim.speedMult * natProf.speedMul;
                } else {
                  // Hold steady tactical firing stance facing the enemy (no jittery side-to-side pacing!)
                  goalX = f.x;
                  goalZ = f.z;
                  f.faceX = toEnX / dEn;
                  f.faceZ = toEnZ / dEn;
                  maxSpd = 0;
                }
                const gDx = goalX - sim.px;
                const gDz = goalZ - sim.pz;
                const gDist = Math.hypot(gDx, gDz);
                if (gDist > leashMax - 0.6) {
                  goalX = sim.px + (gDx / gDist) * (leashMax - 0.6);
                  goalZ = sim.pz + (gDz / gDist) * (leashMax - 0.6);
                }
              } else {
                // Out of combat: Nature-authentic curiosity, wandering, resting & periodic charming personality quirks!
                f.wanderTimer -= dt;
                if (f.wanderTimer <= 0) {
                  f.wanderTimer = natProf.wanderIntervalSec * (0.75 + Math.random() * 0.5);
                  const a = Math.random() * Math.PI * 2;
                  f.wanderX = Math.cos(a) * natProf.wanderRadius;
                  f.wanderZ = Math.sin(a) * natProf.wanderRadius;
                }
                // Naive / Naughty / Jolly followers excitedly detour to sniff & scoop nearby dropped loot!
                let curiousLoot: { x: number; z: number } | null = null;
                if (natProf.lootCuriosityRadius > 0 && sim.loots.length > 0) {
                  let bestLD = natProf.lootCuriosityRadius;
                  for (const lt of sim.loots) {
                    const ld = Math.hypot(lt.x - f.x, lt.z - f.z);
                    if (ld < bestLD && Math.hypot(lt.x - sim.px, lt.z - sim.pz) < leashMax * 0.85) {
                      bestLD = ld;
                      curiousLoot = lt;
                    }
                  }
                }
                if (curiousLoot) {
                  goalX = curiousLoot.x;
                  goalZ = curiousLoot.z;
                  maxSpd = 7.6 * sim.speedMult * natProf.speedMul;
                } else {
                  const restZoneR = natProf.id === 'relaxed' || natProf.id === 'serious' ? 3.2 : 2.1;
                  if (mLen < 0.08 && Math.hypot(goalX - f.x, goalZ - f.z) < restZoneR) {
                    goalX = f.x;
                    goalZ = f.z;
                  }
                  maxSpd = 6.2 * sim.speedMult * natProf.speedMul;
                }
                // Periodic expressive Nature idle quirks (every 15-26s when calmly exploring!)
                f.natureQuirkCd = (f.natureQuirkCd ?? 9 + i * 4.5) - dt;
                if (f.natureQuirkCd <= 0 && mLen < 0.35) {
                  f.natureQuirkCd = 16 + Math.random() * 11;
                  f.natureQuirkAnim = 0.9;
                  if (natProf.idleVfx === 'heart') {
                    spawnPixelParticles(f.x, f.y + 1.0, f.z, vfxAtlas.heartSpark, 3, 2.0, 0.54, 2.8, 3.6);
                  } else if (natProf.idleVfx === 'star') {
                    spawnPixelParticles(f.x, f.y + 0.9, f.z, vfxAtlas.starGlint, 3, 2.4, 0.5, 3.0, 4.2);
                  } else if (natProf.idleVfx === 'spark') {
                    spawnPixelParticles(f.x, f.y + 0.85, f.z, vfxAtlas.electricSpark, 3, 2.2, 0.48, 2.6, 5.0);
                  }
                  if (prefsRef.current.showDamageNumbers && natProf.idleLines.length > 0 && Math.random() < 0.72) {
                    const line = natProf.idleLines[Math.floor(Math.random() * natProf.idleLines.length)];
                    sim.dmgPops.push({
                      id: sim.nextId++,
                      wx: f.x,
                      wy: f.y + 2.05,
                      wz: f.z,
                      text: `${natProf.idleVfx === 'sleep' ? '💤 ' : ''}${line}`,
                      color: natProf.calloutColor,
                      life: 1.15,
                    });
                  }
                }
              }
              if ((f.natureQuirkAnim ?? 0) > 0) {
                f.natureQuirkAnim = Math.max(0, (f.natureQuirkAnim ?? 0) - dt);
              }

              // Gentle separation between companion Pokémon
              let sepX = 0;
              let sepZ = 0;
              for (let j = 0; j < fCount; j++) {
                if (i === j) continue;
                const o = sim.followers[j];
                const sdx = f.x - o.x;
                const sdz = f.z - o.z;
                const sd = Math.hypot(sdx, sdz);
                if (sd > 0.01 && sd < 2.1) {
                  const push = (2.1 - sd) * 1.9;
                  sepX += (sdx / sd) * push;
                  sepZ += (sdz / sd) * push;
                }
              }

              if ((f.castRootTimer ?? 0) > 0) {
                f.castRootTimer = Math.max(0, (f.castRootTimer ?? 0) - dt);
              }
              const isRootedCast = (f.castRootTimer ?? 0) > 0 && (f.evadeTimer ?? 0) <= 0;

              const toGX = goalX - f.x + sepX;
              const toGZ = goalZ - f.z + sepZ;
              const toGDist = Math.hypot(toGX, toGZ);
              const desiredVx = !isRootedCast && toGDist > 0.55 && maxSpd > 0 ? (toGX / toGDist) * Math.min(maxSpd, toGDist * 3.2) : 0;
              const desiredVz = !isRootedCast && toGDist > 0.55 && maxSpd > 0 ? (toGZ / toGDist) * Math.min(maxSpd, toGDist * 3.2) : 0;
              f.vx += (desiredVx - f.vx) * Math.min(1, dt * (isRootedCast ? 24.0 : 8.0));
              f.vz += (desiredVz - f.vz) * Math.min(1, dt * (isRootedCast ? 24.0 : 8.0));
              if (isRootedCast || (desiredVx === 0 && desiredVz === 0 && Math.hypot(f.vx, f.vz) < 0.45)) {
                f.vx = 0;
                f.vz = 0;
              }

              // Water-loving / Flying companions glide over rivers & lakes freely; Land companions DISLIKE water (steer toward dry shore unless actively forced across, and wade slower if in water!)
              const isWaterOrFly =
                isDevCheatActive('freeWater') ||
                isDevCheatActive('freeFlight') ||
                canPokemonSurf(f.species) ||
                canPokemonFly(f.species, f.stage);
              const candFx = f.x + f.vx * dt;
              const candFz = f.z + f.vz * dt;
              const candFy = getWalkableSurfaceHeight3D(candFx, candFz);
              const inWaterNow = getWalkableSurfaceHeight3D(f.x, f.z) < WATER_LEVEL_3D - 0.08;
              const candInWater = candFy < WATER_LEVEL_3D - 0.08;
              if (!isWaterOrFly && candInWater && !inWaterNow && distToRed < leashMax * 0.85) {
                // Land Pokémon prefers to stay dry along the bank instead of casually stepping into the lake!
                f.vx *= 0.22;
                f.vz *= 0.22;
              } else {
                const wadeMult = !isWaterOrFly && (inWaterNow || candInWater) ? 0.56 : 1.0;
                f.x += f.vx * dt * wadeMult;
                f.z += f.vz * dt * wadeMult;
              }
              // Keep followers from clipping through town walls & buildings!
              if (activeTownNow) {
                const fPos = { x: f.x, z: f.z };
                resolveTownWallCollisions(fPos, 0.72, activeTownNow.colliders, f.y);
                f.x = fPos.x;
                f.z = fPos.z;
              }
              const rawFy = getWalkableSurfaceHeight3D(f.x, f.z, f.y);
              f.y =
                rawFy < WATER_LEVEL_3D - 0.05
                  ? isWaterOrFly
                    ? WATER_LEVEL_3D + 0.14
                    : WATER_LEVEL_3D - 0.08
                  : rawFy;
            }

            const spdNow = Math.hypot(f.vx, f.vz);
            if (spdNow > 0.38) {
              f.faceX = f.vx / spdNow;
              f.faceZ = f.vz / spdNow;
            }
            const castPhase = f.castAnim > 0 ? Math.min(1, f.castAnim / 0.26) : 0;
            const castLungeEnv = f.skillMotion ? 0 : Math.sin(castPhase * Math.PI);
            const castJump = skillMotionAirY + castLungeEnv * 0.44;
            const lungeOffX = castLungeEnv * (f.castLungeX ?? 0);
            const lungeOffZ = castLungeEnv * (f.castLungeZ ?? 0);
            if (f.castAnim <= 0 && (f.castLungeX || f.castLungeZ)) {
              f.castLungeX = 0;
              f.castLungeZ = 0;
            }
            const isFlightForm = isAerialSpecies3D(f.species, f.stage);
            const isFollowerWalking = spdNow > 0.45;
            if (isFollowerWalking || f.castAnim > 0 || isFlightForm) {
              f.animTime += dt;
            }
            if (isFlightForm) {
              // Friendly flying companions hover/soar autonomously and swoop low during melee charge dashes!
              const goalFlyAlt = (f.dashTimer ?? 0) > 0 ? 0.35 : f.castAnim > 0 ? 1.85 : 1.35;
              f.flyAlt = (f.flyAlt ?? goalFlyAlt) + (goalFlyAlt - (f.flyAlt ?? goalFlyAlt)) * Math.min(1, dt * 5.0);
            } else {
              f.flyAlt = 0;
            }
            const fNatStep = resolveNatureBehavior3D(f.nature);
            const quirkHop =
              (f.natureQuirkAnim ?? 0) > 0 &&
              (fNatStep.idleQuirk === 'happy_hop' ||
                fNatStep.idleQuirk === 'prank_spin' ||
                fNatStep.idleQuirk === 'sniff_wander' ||
                fNatStep.idleQuirk === 'flex_stomp')
                ? Math.abs(Math.sin((f.natureQuirkAnim ?? 0) * Math.PI * 2.2)) * 0.42
                : 0;
            const stepBob = isFlightForm
              ? (f.flyAlt ?? 1.2) + Math.sin(f.animTime * 5.0) * 0.22
              : quirkHop > 0.01
                ? quirkHop
                : isFollowerWalking
                  ? Math.abs(Math.sin(f.animTime * 9)) * 0.14 * fNatStep.hopMul
                  : 0;
            if (f.sprite) {
              // Authentic 8-Direction PMD Overworld / Flight Sprite (Hold neutral standing frame 0 when idle — NEVER walk in place!)
              const fxDir = f.faceX ?? Math.sin(sim.facingAngle);
              const fzDir = f.faceZ ?? Math.cos(sim.facingAngle);
              const fRelFwd = fxDir * camFwdX + fzDir * camFwdZ;
              const fRelRight = fxDir * camRightX + fzDir * camRightZ;
              // Crisp anime squash-and-stretch impulse on skill cast + Real Mega / Primal / G-Max / Terastal & Alpha Stature!
              const boostEnv = sim.boostTimer > 0 ? Math.min(1, sim.boostTimer / 0.55) : 0;
              const boostScaleMult = boostEnv > 0 ? 1 + boostEnv * (0.22 + Math.sin(sim.elapsed * 9 + i) * 0.03) : 1.0;
              const renderAwakeForm = f.permanentAwakeningForm ?? ((f.awakeningTimer ?? 0) > 0 ? f.awakeningForm : null);
              const awakeEnv = f.permanentAwakeningForm
                ? 1.0
                : (f.awakeningTimer ?? 0) > 0 && renderAwakeForm
                  ? Math.min(1, f.awakeningTimer! / 0.55)
                  : 0;
              const awakeScaleMult =
                awakeEnv > 0 && renderAwakeForm
                  ? 1 + awakeEnv * (renderAwakeForm.scaleMult - 1 + Math.sin(sim.elapsed * 8.5 + i) * 0.03)
                  : boostScaleMult;
              const alphaScaleMult = f.isAlpha ? 1.24 : 1.0;
              const stretchX = f.castAnim > 0 ? 1 + Math.sin(castPhase * Math.PI * 2) * 0.13 + castLungeEnv * 0.06 : 1.0;
              const stretchY = f.castAnim > 0 ? 1 - Math.sin(castPhase * Math.PI * 2) * 0.09 + castLungeEnv * 0.15 : 1.0;
              const rawFScale = getPokemonWorldScale3D(f.species, f.stage, alphaScaleMult) * awakeScaleMult;
              const fScale = activeInteriorNow ? Math.min(3.4, rawFScale) : Math.min(4.65, rawFScale);
              const flightBank = (isFlightForm ? Math.max(-0.14, Math.min(0.14, -fRelRight * 0.12)) : 0) + skillMotionRollZ;
              f.sprite.position.set(f.x + lungeOffX, f.y + stepBob + castJump + 0.02, f.z + lungeOffZ);
              f.sprite.rotation.set(bbTiltX * 0.45, camYawNow, flightBank, 'YXZ');
              const awakeImg = f.awakeningTex?.image as HTMLImageElement | undefined;
              const useAwakenedTex = Boolean(
                awakeEnv > 0 && f.awakeningForm && f.awakeningTex && awakeImg?.complete && awakeImg.naturalWidth > 0,
              );
              if (useAwakenedTex && f.awakeningTex) {
                (f.sprite.material as THREE.MeshBasicMaterial).map = f.awakeningTex;
                if (Math.abs(fRelRight) > 0.12) {
                  f.facingLeft = fRelRight > 0;
                }
                f.sprite.scale.set(
                  (f.facingLeft ? -fScale : fScale) * stretchX,
                  fScale * stretchY,
                  1,
                );
              } else if (f.pmdSheet?.ready) {
                const dirIdx = pickPmdDirIndex(fRelFwd, fRelRight);
                const walkAnimT =
                  isFollowerWalking || f.castAnim > 0 || isFlightForm
                    ? f.animTime * (spdNow > 1.0 || f.castAnim > 0 ? 1.35 : 0.95)
                    : 0;
                (f.sprite.material as THREE.MeshBasicMaterial).map = samplePmd8DirFrame(
                  f.pmdSheet,
                  dirIdx,
                  walkAnimT,
                );
                f.sprite.scale.set(
                  fScale * stretchX,
                  fScale * stretchY,
                  1,
                );
              } else {
                const useBack = fRelFwd > 0.25 && Boolean(f.backAnimSheet);
                const activeSheet = useBack ? f.backAnimSheet : f.animSheet;
                if (activeSheet) {
                  const walkAnimT =
                    isFollowerWalking || f.castAnim > 0 || isFlightForm
                      ? f.animTime * (spdNow > 1.2 || f.castAnim > 0 ? 1.25 : 0.9)
                      : 0;
                  (f.sprite.material as THREE.MeshBasicMaterial).map = sampleAnimatedFrame(
                    activeSheet,
                    walkAnimT,
                  );
                }
                if (Math.abs(fRelRight) > 0.12) {
                  f.facingLeft = useBack ? fRelRight < 0 : fRelRight > 0;
                }
                f.sprite.scale.set(
                  (f.facingLeft ? -fScale : fScale) * stretchX,
                  fScale * stretchY,
                  1,
                );
              }
              // Crystalline Terastal shimmer & G-Max crimson glow pulse when awakened!
              if (awakeEnv > 0 && f.awakeningForm && f.hitFlash <= 0 && !f.castHex) {
                const sMat = f.sprite.material as THREE.MeshBasicMaterial;
                if (f.awakeningForm.kind === 'terastal') {
                  _tmpAwakeTint.setHex(f.awakeningForm.auraHex);
                  sMat.color.copy(_tmpAwakeWhite).lerp(_tmpAwakeTint, 0.24 + 0.16 * Math.sin(sim.elapsed * 7.2 + i));
                } else if (f.awakeningForm.kind === 'gmax') {
                  _tmpAwakeTint.setHex(0xff4d79);
                  sMat.color.copy(_tmpAwakeWhite).lerp(_tmpAwakeTint, 0.14 + 0.08 * Math.sin(sim.elapsed * 6.0 + i));
                }
              }
              if (f.awakeningCrown && awakeEnv > 0) {
                f.awakeningCrown.group.visible = true;
                updateAwakeningCrown3D(
                  f.awakeningCrown,
                  sim.elapsed,
                  f.x + lungeOffX,
                  f.y,
                  f.z + lungeOffZ,
                  fScale,
                  i * 1.3,
                );
              } else if (f.alphaCrown) {
                f.alphaCrown.group.visible = true;
                updateAwakeningCrown3D(
                  f.alphaCrown,
                  sim.elapsed,
                  f.x + lungeOffX,
                  f.y,
                  f.z + lungeOffZ,
                  fScale,
                  i * 1.3,
                );
              }
              if (awakeEnv > 0 && f.awakeningForm && Math.random() < dt * 3.0) {
                const aTex =
                  f.awakeningForm.kind === 'terastal'
                    ? (Math.random() < 0.55 ? vfxAtlas.iceShard : vfxAtlas.starGlint)
                    : f.awakeningForm.kind === 'gmax'
                      ? (Math.random() < 0.65 ? vfxAtlas.emberPuff : vfxAtlas.starGlint)
                      : vfxAtlas.starGlint;
                spawnPixelParticles(f.x, f.y + fScale * 0.55, f.z, aTex, 1, 2.0, 0.52, 2.8, 2.4);
              }
            }
            if (f.shadow) {
              updateDynamicSpriteShadow3D(f.shadow, f.sprite, {
                worldX: f.x,
                worldY: f.y,
                worldZ: f.z,
                airHeight: Math.max(0, (f.sprite?.position.y ?? f.y) - f.y),
                indoor: Boolean(activeInteriorNow),
              });
            }
            if (f.tauntRing) {
              const pulse = 0.94 + Math.sin(sim.elapsed * 3.6 + i) * 0.08 + (f.tauntCd > 4.1 ? 0.25 : 0);
              f.tauntRing.scale.setScalar(pulse);
              f.tauntRing.position.set(f.x, f.y + 0.08, f.z);
              setOrganicAreaFieldOpacity3D(f.tauntRing, f.tauntCd > 4.1 ? 0.56 : 0.28);
            }
            // Live protective shield, Mega/Attack surge, Tailwind speed & Regen buff sparkles while empowered!
            if (((f.shieldTimer ?? 0) > 0 || (sim.screenTimer ?? 0) > 0) && Math.random() < dt * 2.2) {
              spawnPixelParticles(f.x, f.y + 0.72, f.z, vfxAtlas.starGlint, 1, 1.35, 0.44, 1.8, 2.2);
            }
            if ((sim.boostTimer > 0 || (sim.atkBuffTimer ?? 0) > 0) && Math.random() < dt * 2.8) {
              spawnPixelParticles(f.x, f.y + 0.55, f.z, vfxAtlas.emberPuff, 1, 1.6, 0.48, 3.0, 2.0);
            }
            if ((sim.tailwindTimer ?? 0) > 0 && spdNow > 1.2 && Math.random() < dt * 3.2) {
              spawnPixelParticles(f.x, f.y + 0.42, f.z, vfxAtlas.starGlint, 1, 1.8, 0.42, 1.1, 2.6);
            }
            if ((sim.regenTimer ?? 0) > 0 && Math.random() < dt * 1.35) {
              spawnPixelParticles(f.x, f.y + 0.55, f.z, vfxAtlas.healPlus, 1, 0.9, 0.48, 2.8, 2.4);
            }
            // Tailored ambient aura particles for special squad companions (Shiny, Regional/Mythic Skins, SSR Legendaries, UBs, Paradox, Mega)!
            const fSpecialVfx = resolveSpecialPokemonVfx3D({
              species: f.species,
              skinId: f.skin,
              isMega: sim.boostTimer > 0,
            });
            if (fSpecialVfx && Math.random() < dt / Math.max(0.28, fSpecialVfx.intervalSec * 1.25)) {
              const fyEmit = f.y + (f.flyAlt ?? 0) + 0.58;
              const useSec = Boolean(fSpecialVfx.secondaryParticle) && Math.random() < 0.4;
              const pTex = vfxAtlas[useSec ? fSpecialVfx.secondaryParticle! : fSpecialVfx.primaryParticle];
              spawnPixelParticles(
                f.x,
                fyEmit,
                f.z,
                pTex,
                1,
                fSpecialVfx.spreadSpeed * 0.72,
                fSpecialVfx.size * 0.85,
                fSpecialVfx.liftSpeed * 0.85,
                fSpecialVfx.gravity,
              );
            }

            const hasLeaf = f.skills.includes('razor_leaf');
            if (hasLeaf) {
              const leafUp = getSkillUpgradeState(f.skillUpgrades, 'razor_leaf');
              const bladeCount = Math.min(8, 2 + leafUp.extraCount + Math.floor((leafUp.level - 1) / 3));
              if (!f.leafMeshes) f.leafMeshes = [];
              while (f.leafMeshes.length < bladeCount) {
                const blade = new THREE.Sprite(
                  new THREE.SpriteMaterial({
                    map: vfxAtlas.razorLeaf[0],
                    transparent: true,
                    depthWrite: false,
                  }),
                );
                blade.scale.set(1.25, 1.25, 1);
                scene.add(blade);
                f.leafMeshes.push(blade);
              }
              const leafAreaMult = 1 + leafUp.areaBonus * 0.55;
              const bladeScale = 1.25 * (1 + leafUp.areaBonus * 0.45);
              f.orbitAngle += dt * (3.6 / Math.max(0.45, leafUp.cdMult));
              const orbitR = (3.0 + Math.min(1.0, (leafUp.level - 1) * 0.14)) * leafAreaMult;
              const leafFrame = vfxAtlas.razorLeaf[Math.floor(sim.elapsed * 10) % vfxAtlas.razorLeaf.length];
              for (let b = 0; b < f.leafMeshes.length; b++) {
                const a = f.orbitAngle + (b * Math.PI * 2) / f.leafMeshes.length;
                const bx = f.x + Math.cos(a) * orbitR;
                const bz = f.z + Math.sin(a) * orbitR;
                const blade = f.leafMeshes[b];
                blade.scale.set(bladeScale, bladeScale, 1);
                blade.position.set(bx, getTerrainHeight3D(bx, bz) + 0.95, bz);
                (blade.material as THREE.SpriteMaterial).map = leafFrame;
                (blade.material as THREE.SpriteMaterial).rotation = -a;
                if (b === 0 && Math.random() < dt * 3.8) {
                  spawnPixelParticles(bx, blade.position.y - 0.15, bz, vfxAtlas.leafPetal, 1, 0.9, 0.42, 0.8, 2.4);
                }
                for (const en of sim.enemies) {
                  if (en.hp > 0 && en.hitFlash <= 0 && Math.hypot(en.x - bx, en.z - bz) < en.radius + 0.78 * leafAreaMult) {
                    const isLeafCrit = leafUp.critBonus > 0 && Math.random() < Math.min(0.75, leafUp.critBonus);
                    const leafDmg = Math.round(
                      sim.baseAtk *
                        sim.atkMult *
                        (0.64 + Math.max(0, f.level - 1) * 0.03) *
                        (1 + leafUp.dmgBonus) *
                        (isLeafCrit ? 1.48 : 1.0),
                    );
                    damageEnemy3D(en, leafDmg, isLeafCrit ? '#ffe066' : '#69db7c', f.id, {
                      skillId: 'razor_leaf',
                      isCrit: isLeafCrit,
                      kbDirX: en.x - f.x,
                      kbDirZ: en.z - f.z,
                    });
                    if (leafUp.lifestealBonus > 0 && !f.fainted) {
                      const drain = Math.max(1, Math.round(leafDmg * leafUp.lifestealBonus));
                      f.hp = Math.min(f.maxHp, f.hp + drain);
                      sim.hp = Math.min(sim.maxHp, sim.hp + Math.max(1, Math.round(drain * 0.5)));
                    }
                    if (!prefsRef.current.hidePlayerAttacks) {
                      spawnSlashArc3D?.(en.x, en.y, en.z, -a, 0x51cf66, 1.65 * leafAreaMult, 0.18, 1, 0.2);
                      spawnSpriteBurst(en.x, en.y + 1.0, en.z, vfxAtlas.slashSpark, 1.55, 0.22);
                      spawnPixelParticles(en.x, en.y + 0.8, en.z, vfxAtlas.leafPetal, 3, 4.2, 0.62, 3.0, 8.5);
                    }
                  }
                }
              }
            }

            const activeSlotCount = f.skills.length;
            if (inTownPeaceZone && !hasStreetDuel) {
              // Complete ceasefire inside peaceful towns unless in a friendly street duel!
            } else if (tac.castMode === 'salvo') {
              if (!triggerSalvo && sim.salvoTimer > 0 && sim.salvoTimer <= 0.36 && engageTarget && Math.random() < dt * 9.0) {
                spawnPixelParticles(f.x, f.y + 0.78, f.z, vfxAtlas.starGlint, 1, 1.8, 0.48, 2.2, 2.0);
              }
              if (triggerSalvo) {
                const fired = new Set<SurvivorSkillId>();
                for (let sIdx = 0; sIdx < activeSlotCount; sIdx++) {
                  const sk = f.skills[sIdx];
                  if (sk && !fired.has(sk)) {
                    fired.add(sk);
                    fireSkill(f, sk, true);
                  }
                }
              }
            } else {
              for (let sIdx = 0; sIdx < activeSlotCount; sIdx++) {
                const sid = f.skills[sIdx];
                f.cds[sIdx] = (f.cds[sIdx] ?? 0.5) - dt;
                if (
                  tac.castMode === 'charged' &&
                  engageTarget &&
                  f.cds[sIdx] > 0 &&
                  f.cds[sIdx] <= 0.34 &&
                  Math.random() < dt * 8.5
                ) {
                  spawnPixelParticles(f.x, f.y + 0.8, f.z, vfxAtlas.electricSpark, 1, 1.5, 0.46, 2.0, 2.2);
                }
                if (f.cds[sIdx] <= 0) {
                  const slotPace = 1 + sIdx * 0.14;
                  const effWeatherCd =
                    sim.battleWeatherOverride && sim.battleWeatherOverride.timer > 0
                      ? sim.battleWeatherOverride
                      : liveWeatherRef.current;
                  const wModCd = getWeatherCombatBonus(
                    effWeatherCd.kind,
                    SPECIES_CATALOG[f.species].element,
                    effWeatherCd.intensity,
                    effWeatherCd.tempC,
                  ).cdMult;
                  const skUp = getSkillUpgradeState(f.skillUpgrades, sid);
                  const awakeCdForm = f.permanentAwakeningForm ?? ((f.awakeningTimer ?? 0) > 0 ? f.awakeningForm : null);
                  const awakeCdAdjust = awakeCdForm
                    ? awakeCdForm.cdMult / (sim.boostTimer > 0 ? 0.65 : 1.0)
                    : 1.0;
                  f.cds[sIdx] = zeroCdCheat
                    ? 0.16
                    : Math.max(
                        0.34,
                        SURVIVOR_SKILLS[sid].baseCd *
                          cdFactor *
                          awakeCdAdjust *
                          wModCd *
                          slotPace *
                          skUp.cdMult *
                          Math.max(0.86, 1 - Math.max(0, f.level - 1) * 0.015),
                      );
                  fireSkill(f, sid, false);
                }
              }
            }
          }

          // 4. HD-2D Pixel-Art Projectiles (True 3D homing curve, parabolic lob ballistics, ground glow & 18-type pixel trails!)
          for (let i = sim.projectiles.length - 1; i >= 0; i--) {
            const p = sim.projectiles[i];
            if (p.homing && !p.fromEnemy && !p.gravity) {
              // Gentle mid-air homing curve toward nearest living target within 15m!
              let bestT: Enemy3D | undefined;
              let bestD = 15.0;
              for (const cand of sim.enemies) {
                if (cand.hp <= 0 || cand.knockedOut) continue;
                const cd = Math.hypot(cand.x - p.x, cand.z - p.z);
                if (cd < bestD) {
                  bestD = cd;
                  bestT = cand;
                }
              }
              if (bestT && bestD > 0.35) {
                const curSpd = Math.hypot(p.vx, p.vz) || 14;
                const desiredVx = ((bestT.x - p.x) / bestD) * curSpd;
                const desiredVz = ((bestT.z - p.z) / bestD) * curSpd;
                const steer = Math.min(1, dt * (p.homingTurnRate ?? 3.8));
                p.vx += (desiredVx - p.vx) * steer;
                p.vz += (desiredVz - p.vz) * steer;
                const newSpd = Math.hypot(p.vx, p.vz) || 1;
                p.vx = (p.vx / newSpd) * curSpd;
                p.vz = (p.vz / newSpd) * curSpd;
              }
            }
            if (p.spiralRate && !p.gravity) {
              // Graceful 3D galaxy-spiral tangential curve for orbital/cyclone, shadow_star, will_o_wisp & Boss Phase 2 spiral barrage!
              const angStep = p.spiralRate * dt;
              const cs = Math.cos(angStep);
              const sn = Math.sin(angStep);
              const nvx = p.vx * cs - p.vz * sn;
              const nvz = p.vx * sn + p.vz * cs;
              p.vx = nvx;
              p.vz = nvz;
            }
            if (p.gravity) {
              p.vy -= p.gravity * dt;
            } else if (!p.fromEnemy) {
              // Friendly ranged projectiles smoothly tilt upward toward airborne Pokémon in their flight path!
              let airTargetY: number | null = null;
              let bestAirD = 12.0;
              for (const en of sim.enemies) {
                if (!en.isAerial || !isCombatTargetableEnemy3D(en) || (en.flyAlt ?? 0) < 0.5) continue;
                const ed = Math.hypot(en.x - p.x, en.z - p.z);
                if (ed < bestAirD) {
                  bestAirD = ed;
                  airTargetY = en.y + (en.flyAlt ?? 0) + 0.85;
                }
              }
              if (airTargetY !== null) {
                p.y += (airTargetY - p.y) * Math.min(1, dt * 6.5);
              }
            }
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.z += p.vz * dt;
            p.life -= dt;
            p.animTime += dt;
            const gyP = getTerrainHeight3D(p.x, p.z);
            const hitGroundLob = Boolean(p.gravity && p.vy < 0 && p.y <= gyP + 0.35);
            const py = Math.max(p.y, gyP + 0.45);
            p.sprite.position.set(p.x, py, p.z);
            const pCamDist = p.sprite.position.distanceTo(camera.position);
            const baseNear = pCamDist < 3.6 ? Math.max(0, (pCamDist - 1.8) / 1.8) : 1;
            const hidePlayer = !p.fromEnemy && prefsRef.current.hidePlayerAttacks;
            const projAlpha = p.fromEnemy
              ? prefsRef.current.vfxOpacity / 100
              : prefsRef.current.playerAttackOpacity / 100;
            p.sprite.visible = !hidePlayer;
            p.glow.visible = !hidePlayer;
            (p.sprite.material as THREE.SpriteMaterial).opacity = baseNear * projAlpha;
            p.glow.position.set(p.x, gyP + 0.14, p.z);
            if (p.tail) {
              p.tail.visible = !hidePlayer;
              const spd3 = Math.hypot(p.vx, p.vy, p.vz) || 1;
              const tLen = p.tail.scale.y;
              const vdx = p.vx / spd3;
              const vdy = p.vy / spd3;
              const vdz = p.vz / spd3;
              p.tail.position.set(p.x - vdx * tLen * 0.52, py - vdy * tLen * 0.52, p.z - vdz * tLen * 0.52);
              TAIL_DIR_VEC.set(vdx, vdy, vdz);
              p.tail.quaternion.setFromUnitVectors(TAIL_UP_VEC, TAIL_DIR_VEC);
              const tMat = p.tail.material as THREE.MeshBasicMaterial;
              if (vfxAtlas.pixelCometTails.length > 0) {
                tMat.map = vfxAtlas.pixelCometTails[Math.floor(p.animTime * 16) % vfxAtlas.pixelCometTails.length];
              }
              tMat.opacity = (p.fromEnemy ? 0.56 : 0.68) * baseNear * projAlpha;
            }
            if (p.frames.length > 1) {
              const fIdx = Math.floor(p.animTime * 11) % p.frames.length;
              (p.sprite.material as THREE.SpriteMaterial).map = p.frames[fIdx];
            }
            const pSkillMeta = p.skillId ? SURVIVOR_SKILLS[p.skillId] : undefined;
            if (
              p.frames === vfxAtlas.swiftStar ||
              p.frames === vfxAtlas.shadowStar ||
              p.frames === vfxAtlas.razorLeaf ||
              p.frames === vfxAtlas.psychicRing ||
              p.frames === vfxAtlas.rockBoulder ||
              p.frames === vfxAtlas.iceCrystal ||
              p.frames === vfxAtlas.waterWave ||
              p.frames === vfxAtlas.electricOrb ||
              p.frames === vfxAtlas.windCrescent ||
              p.frames === vfxAtlas.steelGear ||
              p.frames === vfxAtlas.bugPulse ||
              p.frames === vfxAtlas.auraSphere
            ) {
              (p.sprite.material as THREE.SpriteMaterial).rotation += dt * (p.frames === vfxAtlas.windCrescent || p.frames === vfxAtlas.steelGear ? 12.5 : p.frames === vfxAtlas.auraSphere ? 9.6 : 7.8);
            }
            // Crisp 18-type elemental pixel trail puffs behind ALL flying skills!
            p.trailTimer -= dt;
            if (p.trailTimer <= 0) {
              p.trailTimer = p.fromEnemy ? 0.11 : pSkillMeta?.behavior === 'piercing_beam' ? 0.045 : 0.068;
              const pt = pSkillMeta?.pokemonType;
              const trailTex =
                pt === 'fire'
                  ? vfxAtlas.emberPuff
                  : pt === 'water'
                    ? vfxAtlas.waterDrop
                    : pt === 'ice'
                      ? vfxAtlas.iceShard
                      : pt === 'electric' || pt === 'dragon' || pt === 'steel'
                        ? vfxAtlas.electricSpark
                        : pt === 'grass' || pt === 'bug'
                          ? vfxAtlas.leafPetal
                          : pt === 'ghost' || pt === 'dark' || pt === 'poison'
                            ? vfxAtlas.shadowWisp
                            : pt === 'fairy' || pt === 'psychic'
                              ? vfxAtlas.heartSpark
                              : vfxAtlas.starGlint;
              if (!p.fromEnemy || p.skillId) {
                spawnPixelParticles(p.x, py - 0.55, p.z, trailTex, 1, 0.85, p.fromEnemy ? 0.52 : 0.62, 1.0, 2.5);
              }
            }
            const removeProj = () => {
              scene.remove(p.sprite);
              scene.remove(p.glow);
              (p.sprite.material as THREE.Material).dispose();
              (p.glow.material as THREE.Material).dispose();
              if (p.tail) {
                scene.remove(p.tail);
                (p.tail.material as THREE.Material).dispose();
              }
              sim.projectiles.splice(i, 1);
            };
            if (p.life <= 0 || hitGroundLob) {
              if (hitGroundLob && !p.fromEnemy && p.splashRadius && p.splashRadius > 0) {
                const ptLob = pSkillMeta?.pokemonType;
                const lobDecal =
                  ptLob === 'poison'
                    ? vfxAtlas.poisonPoolDecal
                    : ptLob === 'ghost' || ptLob === 'dark'
                      ? vfxAtlas.arcaneRingDecal
                      : ptLob === 'rock' || ptLob === 'ground'
                        ? vfxAtlas.groundCraterDecal
                        : ptLob === 'water'
                          ? vfxAtlas.waterWaveDecal
                          : ptLob === 'ice'
                            ? vfxAtlas.iceFrostDecal
                            : vfxAtlas.fireBlastDecal;
                const lobPart =
                  ptLob === 'poison' || ptLob === 'ghost' || ptLob === 'dark'
                    ? vfxAtlas.shadowWisp
                    : ptLob === 'ice'
                      ? vfxAtlas.iceShard
                      : ptLob === 'water'
                        ? vfxAtlas.waterDrop
                        : ptLob === 'grass' || ptLob === 'bug'
                          ? vfxAtlas.leafPetal
                          : ptLob === 'rock' || ptLob === 'ground'
                            ? vfxAtlas.koPuff
                            : vfxAtlas.emberPuff;
                spawnGroundDecalWave(p.x, gyP, p.z, lobDecal, p.splashRadius, 0.38);
                spawnShockwaveTorus3D?.(p.x, gyP, p.z, p.colorHex, Math.max(2.6, p.splashRadius * 1.15), 0.36);
                spawnVfxLight3D?.(p.x, gyP, p.z, p.colorHex, 2.7, 15, 0.32);
                spawnHazardPool3D?.(
                  p.x,
                  gyP,
                  p.z,
                  lobDecal,
                  p.colorHex,
                  p.splashRadius * 0.92,
                  2.4,
                  lobPart,
                );
                spawnSpriteBurst(p.x, gyP + 0.9, p.z, vfxAtlas.explosionBurst, 2.35, 0.3, 0.42);
                spawnGlowFlash(p.x, gyP, p.z, p.colorHex, p.splashRadius * 0.88, 0.28);
                spawnPixelParticles(p.x, gyP + 0.45, p.z, lobPart, 6, 5.2, 0.72, 3.8, 10.5);
                for (const en of sim.enemies) {
                  const dLob = Math.hypot(en.x - p.x, en.z - p.z);
                  if (en.hp > 0 && dLob < p.splashRadius) {
                    damageEnemy3D(en, Math.max(4, Math.round(p.dmg * 0.78)), pSkillMeta?.color ?? '#ffe066', p.ownerId, {
                      skillId: p.skillId,
                      kbDirX: en.x - p.x,
                      kbDirZ: en.z - p.z,
                    });
                    if (!en.isBoss && dLob > 0.08) {
                      const nx = (en.x - p.x) / dLob;
                      const nz = (en.z - p.z) / dLob;
                      en.kbVx = Math.max(-18, Math.min(18, (en.kbVx ?? 0) + nx * 9.5));
                      en.kbVz = Math.max(-18, Math.min(18, (en.kbVz ?? 0) + nz * 9.5));
                      en.hitRecoilTilt = (nx >= 0 ? -1 : 1) * 0.2;
                    }
                    if (p.poisonsEnemy) {
                      const wasClear = (en.poisonTimer ?? 0) <= 0;
                      en.poisonTimer = Math.max(en.poisonTimer ?? 0, 3.8);
                      en.poisonTick = en.poisonTick ?? 0.6;
                      if (wasClear) spawnStatusRing3D?.(en, 0xae3ec9, 0.7);
                    }
                    if (p.slowsEnemy) en.slowTimer = Math.max(en.slowTimer ?? 0, 2.2);
                    if (p.ailment && Math.random() * 100 <= (p.ailmentChance ?? 25)) {
                      if (p.ailment === 'poison') {
                        en.poisonTimer = Math.max(en.poisonTimer ?? 0, 4.0);
                        en.poisonTick = en.poisonTick ?? 0.65;
                        spawnStatusRing3D?.(en, 0xae3ec9, 0.7);
                      } else if (p.ailment === 'burn') {
                        en.burnTimer = Math.max(en.burnTimer ?? 0, 4.2);
                        en.burnTick = en.burnTick ?? 0.7;
                        spawnStatusRing3D?.(en, 0xff6b2b, 0.7);
                      } else if (p.ailment === 'freeze') {
                        en.slowTimer = Math.max(en.slowTimer ?? 0, 2.8);
                        spawnIceCage3D?.(en, 1.45);
                      } else if (p.ailment === 'paralyze') {
                        en.paralyzeTimer = Math.max(en.paralyzeTimer ?? 0, en.isBoss ? 1.6 : 3.0);
                        spawnStatusRing3D?.(en, 0xffd43b, 0.7);
                      } else if (p.ailment === 'weaken') {
                        en.vulnerableTimer = Math.max(en.vulnerableTimer ?? 0, 4.8);
                        spawnStatusRing3D?.(en, 0xffa94d, 0.7);
                      }
                    }
                  }
                }
              } else if (hitGroundLob && p.fromEnemy && p.splashRadius && p.splashRadius > 0) {
                // Enemy lobbed boulder / poison glob / fire blast ground splash!
                const ptLob = pSkillMeta?.pokemonType;
                const lobDecal =
                  ptLob === 'poison'
                    ? vfxAtlas.poisonPoolDecal
                    : ptLob === 'rock' || ptLob === 'ground'
                      ? vfxAtlas.groundCraterDecal
                      : ptLob === 'ice'
                        ? vfxAtlas.iceFrostDecal
                        : vfxAtlas.fireBlastDecal;
                const lobPart =
                  ptLob === 'poison'
                    ? vfxAtlas.shadowWisp
                    : ptLob === 'rock' || ptLob === 'ground'
                      ? vfxAtlas.koPuff
                      : vfxAtlas.emberPuff;
                spawnGroundDecalWave(p.x, gyP, p.z, lobDecal, p.splashRadius, 0.36);
                spawnShockwaveTorus3D?.(p.x, gyP, p.z, p.colorHex, Math.max(2.1, p.splashRadius * 1.05), 0.32);
                spawnPixelParticles(p.x, gyP + 0.4, p.z, lobPart, 5, 4.4, 0.65, 3.2, 9.5);
                const hasDuelNow = sim.enemies.some((e: Enemy3D) => e.isStreetDuel && e.hp > 0);
                if (!activeZone && (!inTownPeaceZone || hasDuelNow)) {
                  let splashHitFl = false;
                  for (const fl of sim.followers) {
                    if (!fl.fainted && fl.invuln <= 0 && Math.hypot(fl.x - p.x, fl.z - p.z) < p.splashRadius + 0.45) {
                      damageFollower3D(fl, p.dmg, true);
                      splashHitFl = true;
                    }
                  }
                  if (
                    !splashHitFl &&
                    sim.invuln <= 0 &&
                    sim.py - groundY < 1.25 &&
                    Math.hypot(sim.px - p.x, sim.pz - p.z) < p.splashRadius + 0.3
                  ) {
                    damageTrainer3D(p.dmg, 0.24);
                  }
                }
              }
              removeProj();
              continue;
            }
            if (p.fromEnemy) {
              const hasActiveDuelProj = sim.enemies.some((e: Enemy3D) => e.isStreetDuel && e.hp > 0);
              if (
                (inTownPeaceZone && !hasActiveDuelProj) ||
                nearbyZones.some((z) => Math.hypot(p.x - z.x, p.z - z.z) < z.radius)
              ) {
                removeProj();
                continue;
              }
              // Body-Blocking & Squad Interception: check living Pokémon FIRST (Pure Tanks have wider shield-intercept radius!)
              let blockedByFollower = false;
              const interceptOrder = [...sim.followers].sort(
                (a: ActiveFollower, b: ActiveFollower) => (a.role === 'tank' ? 0 : 1) - (b.role === 'tank' ? 0 : 1),
              );
              for (const fl of interceptOrder) {
                if (fl.fainted) continue;
                const blockR = fl.role === 'tank' ? 1.18 : 0.76;
                if (Math.hypot(p.x - fl.x, p.z - fl.z) < p.radius + blockR) {
                  if (fl.role === 'tank') {
                    // Frontline Tank barrier interception burst!
                    spawnShockwaveTorus3D?.(fl.x, fl.y + 0.35, fl.z, 0x339af0, 1.9, 0.24);
                    spawnGlowFlash(fl.x, fl.y, fl.z, 0x74c0fc, 1.8, 0.2);
                    spawnPixelParticles(p.x, py, p.z, vfxAtlas.electricSpark, 4, 3.6, 0.56, 2.2, 8.0);
                    if (fl.invuln <= 0) {
                      damageFollower3D(fl, p.dmg, true);
                    }
                  } else {
                    spawnGlowFlash(p.x, gyP, p.z, p.colorHex, 1.85, 0.22);
                    spawnPixelParticles(p.x, py, p.z, vfxAtlas.starGlint, 4, 3.6, 0.58, 2.2, 8.0);
                    if (fl.invuln <= 0) {
                      damageFollower3D(fl, p.dmg, true);
                    }
                  }
                  removeProj();
                  blockedByFollower = true;
                  break;
                }
              }
              if (blockedByFollower) continue;

              if (sim.py - groundY < 1.15 && Math.hypot(p.x - sim.px, p.z - sim.pz) < p.radius + 0.65 && sim.invuln <= 0) {
                spawnGlowFlash(sim.px, groundY, sim.pz, p.colorHex, 2.1, 0.24);
                spawnPixelParticles(sim.px, sim.py + 0.85, sim.pz, vfxAtlas.starGlint, 5, 4.0, 0.62, 2.6, 8.5);
                removeProj();
                damageTrainer3D(p.dmg, 0.24);
              }
            } else {
              // Player projectiles can also detonate Wild Tactical Hazards (Thunder Crystal / Blazing Resin / Sleep Spore)!
              if (sim.tacticalHazards && sim.tacticalHazards.length > 0) {
                const hitHz = (sim.tacticalHazards as TacticalHazardNode3D[]).find(
                  (hz) => Math.hypot(hz.x - p.x, hz.z - p.z) <= p.radius + 1.35,
                );
                if (hitHz) {
                  detonateTacticalHazard3D?.(hitHz.id, p.ownerId);
                  removeProj();
                  continue;
                }
              }
              for (const en of sim.enemies) {
                if (isCombatTargetableEnemy3D(en) && Math.hypot(en.x - p.x, en.z - p.z) < en.radius + p.radius) {
                  const skColor = p.skillId ? SURVIVOR_SKILLS[p.skillId].color : '#ffe066';
                  damageEnemy3D(en, p.dmg, skColor, p.ownerId, {
                    skillId: p.skillId,
                    kbDirX: p.vx,
                    kbDirZ: p.vz,
                  });
                  if (p.slowsEnemy) {
                    en.slowTimer = Math.max(en.slowTimer ?? 0, 2.6);
                  }
                  if (p.poisonsEnemy) {
                    const wasClear = (en.poisonTimer ?? 0) <= 0;
                    en.poisonTimer = Math.max(en.poisonTimer ?? 0, 4.0);
                    en.poisonTick = en.poisonTick ?? 0.55;
                    if (wasClear) spawnStatusRing3D?.(en, 0xae3ec9, 0.72);
                  }
                  if (p.burnsEnemy) {
                    const wasClear = (en.burnTimer ?? 0) <= 0;
                    en.burnTimer = Math.max(en.burnTimer ?? 0, 5.0);
                    en.burnTick = en.burnTick ?? 0.65;
                    if (wasClear) spawnStatusRing3D?.(en, 0xff6b2b, 0.72);
                    spawnPixelParticles(en.x, en.y + 0.8, en.z, vfxAtlas.emberPuff, 4, 3.4, 0.62, 3.0, 6.0);
                    if (prefsRef.current.showDamageNumbers) {
                      sim.dmgPops.push({ id: sim.nextId++, wx: en.x, wy: en.y + 2.1, wz: en.z, text: '🔥灼伤 -40%攻', color: '#ff922b', life: 0.68 });
                    }
                  }
                  if (p.ailment && Math.random() * 100 <= (p.ailmentChance ?? 25)) {
                    if (p.ailment === 'paralyze') {
                      const wasClear = (en.paralyzeTimer ?? 0) <= 0;
                      en.paralyzeTimer = Math.max(en.paralyzeTimer ?? 0, en.isBoss ? 1.8 : 3.2);
                      spawnStatusRing3D?.(en, 0xffd43b, 0.72);
                      if (wasClear && prefsRef.current.showDamageNumbers) {
                        sim.dmgPops.push({ id: sim.nextId++, wx: en.x, wy: en.y + 2.05, wz: en.z, text: '⚡麻痹', color: '#ffe066', life: 0.6 });
                      }
                    } else if (p.ailment === 'burn') {
                      const wasClear = (en.burnTimer ?? 0) <= 0;
                      en.burnTimer = Math.max(en.burnTimer ?? 0, 4.5);
                      en.burnTick = en.burnTick ?? 0.7;
                      spawnStatusRing3D?.(en, 0xff6b2b, 0.72);
                      if (wasClear && prefsRef.current.showDamageNumbers) {
                        sim.dmgPops.push({ id: sim.nextId++, wx: en.x, wy: en.y + 2.05, wz: en.z, text: '🔥灼伤', color: '#ff922b', life: 0.6 });
                      }
                    } else if (p.ailment === 'poison') {
                      const wasClear = (en.poisonTimer ?? 0) <= 0;
                      en.poisonTimer = Math.max(en.poisonTimer ?? 0, 4.2);
                      en.poisonTick = en.poisonTick ?? 0.65;
                      spawnStatusRing3D?.(en, 0xae3ec9, 0.72);
                      if (wasClear && prefsRef.current.showDamageNumbers) {
                        sim.dmgPops.push({ id: sim.nextId++, wx: en.x, wy: en.y + 2.05, wz: en.z, text: '☠️中毒', color: '#da77f2', life: 0.6 });
                      }
                    } else if (p.ailment === 'sleep') {
                      const wasClear = (en.sleepTimer ?? 0) <= 0;
                      if (en.isBoss) en.slowTimer = Math.max(en.slowTimer ?? 0, 2.0);
                      else en.sleepTimer = Math.max(en.sleepTimer ?? 0, 2.8);
                      spawnStatusRing3D?.(en, 0x74c0fc, 0.78);
                      if (wasClear && !en.isBoss && prefsRef.current.showDamageNumbers) {
                        sim.dmgPops.push({ id: sim.nextId++, wx: en.x, wy: en.y + 2.05, wz: en.z, text: '💤催眠', color: '#a5d8ff', life: 0.65 });
                      }
                    } else if (p.ailment === 'freeze') {
                      const wasClear = (en.slowTimer ?? 0) <= 0;
                      en.slowTimer = Math.max(en.slowTimer ?? 0, 3.0);
                      spawnIceCage3D?.(en, 1.55);
                      if (wasClear && prefsRef.current.showDamageNumbers) {
                        sim.dmgPops.push({ id: sim.nextId++, wx: en.x, wy: en.y + 2.05, wz: en.z, text: '❄️冰冻减速', color: '#99e9f2', life: 0.6 });
                      }
                    } else if (p.ailment === 'weaken') {
                      const wasClear = (en.vulnerableTimer ?? 0) <= 0;
                      en.vulnerableTimer = Math.max(en.vulnerableTimer ?? 0, 5.0);
                      spawnStatusRing3D?.(en, 0xffa94d, 0.72);
                      if (wasClear && prefsRef.current.showDamageNumbers) {
                        sim.dmgPops.push({ id: sim.nextId++, wx: en.x, wy: en.y + 2.05, wz: en.z, text: '🔻破防+28%', color: '#ffa94d', life: 0.62 });
                      }
                    } else if (p.ailment === 'flinch' || p.ailment === 'confuse') {
                      en.slowTimer = Math.max(en.slowTimer ?? 0, 1.8);
                      spawnStatusRing3D?.(en, 0xffd43b, 0.56);
                    }
                  }
                  if (p.knockback && !en.isBoss) {
                    const pSpd = Math.hypot(p.vx, p.vz) || 1;
                    const nx = p.vx / pSpd;
                    const nz = p.vz / pSpd;
                    en.kbVx = Math.max(-22, Math.min(22, (en.kbVx ?? 0) + nx * p.knockback * 5.6));
                    en.kbVz = Math.max(-22, Math.min(22, (en.kbVz ?? 0) + nz * p.knockback * 5.6));
                    en.hitRecoilTilt = (nx >= 0 ? -1 : 1) * Math.min(0.28, 0.14 + p.knockback * 0.04);
                  }
                  if (p.lifestealPct && p.lifestealPct > 0) {
                    const caster = p.ownerId ? sim.followers.find((fl: ActiveFollower) => fl.id === p.ownerId) : undefined;
                    const drainAmt = Math.max(3, Math.round(p.dmg * p.lifestealPct));
                    if (caster && !caster.fainted) {
                      if (caster.hp < caster.maxHp) {
                        caster.hp = Math.min(caster.maxHp, caster.hp + drainAmt);
                      }
                      const siphonHex = pSkillMeta?.pokemonType === 'fairy' || pSkillMeta?.pokemonType === 'psychic' ? 0xf06595 : 0x51cf66;
                      spawnSupportLink3D?.(en.x, en.y + 0.85, en.z, caster.x, caster.y + 0.9, caster.z, siphonHex, 0.38);
                      spawnDrainOrbs3D?.(
                        en.x,
                        en.y,
                        en.z,
                        caster.id,
                        caster.x,
                        caster.y,
                        caster.z,
                        siphonHex,
                        3,
                      );
                    }
                    if (sim.hp < sim.maxHp) {
                      sim.hp = Math.min(sim.maxHp, sim.hp + Math.max(1, Math.round(drainAmt * 0.45)));
                    }
                  }
                  if (p.splashRadius && p.splashRadius > 0) {
                    const splashDmg = Math.max(4, Math.round(p.dmg * 0.62));
                    const splashDecal =
                      p.skillId === 'flamethrower' || p.skillId === 'hyper_beam'
                        ? vfxAtlas.fireBlastDecal
                        : p.skillId === 'sludge_bomb' || pSkillMeta?.pokemonType === 'poison'
                          ? vfxAtlas.poisonPoolDecal
                          : pSkillMeta?.pokemonType === 'ground' || pSkillMeta?.pokemonType === 'rock'
                            ? vfxAtlas.groundCraterDecal
                            : vfxAtlas.waterWaveDecal;
                    spawnGroundDecalWave(en.x, en.y, en.z, splashDecal, p.splashRadius, 0.34);
                    spawnShockwaveTorus3D?.(en.x, en.y, en.z, p.colorHex, Math.max(2.6, p.splashRadius * 1.15), 0.36);
                    spawnVfxLight3D?.(en.x, en.y, en.z, p.colorHex, 2.7, 15, 0.32);
                    if (p.gravity || p.skillId === 'sludge_bomb') {
                      const ptS = pSkillMeta?.pokemonType;
                      spawnHazardPool3D?.(
                        en.x,
                        en.y,
                        en.z,
                        splashDecal,
                        p.colorHex,
                        p.splashRadius * 0.9,
                        2.3,
                        ptS === 'poison' || ptS === 'ghost' || ptS === 'dark'
                          ? vfxAtlas.shadowWisp
                          : ptS === 'ice'
                            ? vfxAtlas.iceShard
                            : ptS === 'water'
                              ? vfxAtlas.waterDrop
                              : vfxAtlas.emberPuff,
                      );
                    }
                    for (const other of sim.enemies) {
                      if (other !== en && other.hp > 0 && Math.hypot(other.x - en.x, other.z - en.z) < p.splashRadius) {
                        damageEnemy3D(other, splashDmg, skColor, p.ownerId, {
                          skillId: p.skillId,
                          kbDirX: other.x - en.x,
                          kbDirZ: other.z - en.z,
                        });
                        if (p.slowsEnemy) other.slowTimer = Math.max(other.slowTimer ?? 0, 2.2);
                        if (p.poisonsEnemy) {
                          other.poisonTimer = Math.max(other.poisonTimer ?? 0, 3.6);
                          other.poisonTick = other.poisonTick ?? 0.6;
                        }
                      }
                    }
                  }
                  // Authentic 18-Type Elemental Impact Bursts across ALL 865 Moves!
                  const hitType = pSkillMeta?.pokemonType;
                  if (hitType === 'fire' || p.skillId === 'hyper_beam') {
                    spawnSpriteBurst(en.x, en.y + 1.1, en.z, vfxAtlas.explosionBurst, p.skillId === 'hyper_beam' ? 3.2 : 2.2, 0.3, 0.5);
                    spawnGroundDecalWave(en.x, en.y, en.z, vfxAtlas.fireBlastDecal, p.skillId === 'hyper_beam' ? 3.2 : 2.2, 0.3);
                    if (p.skillId === 'hyper_beam') {
                      spawnShockwaveTorus3D?.(en.x, en.y, en.z, p.colorHex, 3.8, 0.38);
                      spawnVfxLight3D?.(en.x, en.y, en.z, p.colorHex, 3.2, 16, 0.32);
                    }
                    spawnGlowFlash(en.x, en.y, en.z, p.colorHex, 2.2, 0.24);
                    spawnPixelParticles(en.x, en.y, en.z, vfxAtlas.emberPuff, 5, 4.8, 0.72, 3.6, 10);
                  } else if (hitType === 'ice') {
                    spawnGroundDecalWave(en.x, en.y, en.z, vfxAtlas.iceFrostDecal, 2.4, 0.34);
                    spawnIceCage3D?.(en, 1.45);
                    spawnGlowFlash(en.x, en.y, en.z, 0x99e9f2, 2.4, 0.26);
                    spawnPixelParticles(en.x, en.y + 0.5, en.z, vfxAtlas.iceShard, 6, 4.8, 0.76, 3.6, 10);
                  } else if (hitType === 'water') {
                    spawnGroundDecalWave(en.x, en.y, en.z, vfxAtlas.waterWaveDecal, 2.6, 0.32);
                    if (p.skillId === 'hydro_pump') {
                      spawnShockwaveTorus3D?.(en.x, en.y, en.z, 0x4dabf7, 3.4, 0.34);
                      spawnVfxLight3D?.(en.x, en.y, en.z, 0x4dabf7, 2.5, 14, 0.28);
                    }
                    spawnGlowFlash(en.x, en.y, en.z, 0x339af0, 2.4, 0.24);
                    spawnPixelParticles(en.x, en.y + 0.4, en.z, vfxAtlas.waterDrop, 6, 5.2, 0.78, 4.0, 11);
                  } else if (hitType === 'flying' || p.skillId === 'brave_bird') {
                    const hitYaw = Math.atan2(p.vx, p.vz);
                    spawnSlashArc3D?.(en.x, en.y, en.z, hitYaw, p.colorHex, p.skillId === 'brave_bird' ? 2.4 : 1.75, 0.24, 1, 0.24);
                    if (p.skillId === 'brave_bird') {
                      spawnShockwaveTorus3D?.(en.x, en.y, en.z, 0x66d9e8, 3.4, 0.32);
                      spawnVfxLight3D?.(en.x, en.y, en.z, 0x66d9e8, 2.6, 14, 0.28);
                    }
                    spawnGlowFlash(en.x, en.y, en.z, p.colorHex, 2.2, 0.24);
                    spawnPixelParticles(en.x, en.y + 0.5, en.z, vfxAtlas.starGlint, 5, 5.0, 0.72, 3.6, 8);
                  } else if (hitType === 'electric' || hitType === 'dragon' || hitType === 'steel') {
                    spawnSpriteBurst(en.x, en.y + 1.1, en.z, vfxAtlas.explosionBurst, 2.3, 0.28, 0.38);
                    spawnGroundDecalWave(en.x, en.y, en.z, hitType === 'electric' ? vfxAtlas.electricRingDecal : vfxAtlas.arcaneRingDecal, 2.5, 0.32);
                    spawnGlowFlash(en.x, en.y, en.z, p.colorHex, 2.5, 0.26);
                    spawnPixelParticles(en.x, en.y + 0.5, en.z, vfxAtlas.electricSpark, 5, 5.0, 0.74, 3.6, 10);
                  } else if (hitType === 'grass' || hitType === 'bug') {
                    spawnSpriteBurst(en.x, en.y + 1.0, en.z, vfxAtlas.slashSpark, 1.9, 0.24, 0.3);
                    spawnGlowFlash(en.x, en.y, en.z, p.colorHex, 2.0, 0.22);
                    spawnPixelParticles(en.x, en.y + 0.5, en.z, vfxAtlas.leafPetal, 5, 4.4, 0.68, 3.2, 8);
                  } else if (hitType === 'poison' || hitType === 'ghost' || hitType === 'dark') {
                    spawnGroundDecalWave(en.x, en.y, en.z, hitType === 'poison' ? vfxAtlas.poisonPoolDecal : vfxAtlas.arcaneRingDecal, 2.3, 0.3);
                    spawnGlowFlash(en.x, en.y, en.z, p.colorHex, 2.2, 0.24);
                    spawnPixelParticles(en.x, en.y + 0.5, en.z, vfxAtlas.shadowWisp, 5, 4.2, 0.74, 2.8, 7);
                  } else if (hitType === 'fairy' || hitType === 'psychic') {
                    spawnGlowFlash(en.x, en.y, en.z, p.colorHex, 2.3, 0.25);
                    spawnPixelParticles(en.x, en.y + 0.6, en.z, vfxAtlas.heartSpark, 5, 4.2, 0.7, 3.4, 6);
                  } else if (p.skillId === 'aura_sphere' || p.frames === vfxAtlas.auraSphere) {
                    spawnShockwaveTorus3D?.(en.x, en.y, en.z, 0x339af0, 2.6, 0.28);
                    spawnGroundDecalWave(en.x, en.y, en.z, vfxAtlas.arcaneRingDecal, 2.4, 0.3);
                    spawnGlowFlash(en.x, en.y, en.z, 0x74c0fc, 2.5, 0.25);
                    spawnVfxLight3D?.(en.x, en.y, en.z, 0x339af0, 2.2, 12, 0.25);
                    spawnPixelParticles(en.x, en.y + 0.55, en.z, vfxAtlas.electricSpark, 6, 4.8, 0.7, 3.4, 9);
                  } else if (hitType === 'fighting' || hitType === 'rock' || hitType === 'ground') {
                    spawnSpriteBurst(en.x, en.y + 1.0, en.z, hitType === 'fighting' ? vfxAtlas.fightingFist : vfxAtlas.slashSpark, 2.0, 0.24, 0.3);
                    if (hitType === 'rock' || hitType === 'ground') {
                      spawnGroundDecalWave(en.x, en.y, en.z, vfxAtlas.groundCraterDecal, 2.1, 0.28);
                    }
                    spawnPixelParticles(en.x, en.y + 0.4, en.z, vfxAtlas.koPuff, 5, 4.4, 0.68, 3.4, 11);
                  } else {
                    spawnPixelParticles(en.x, en.y, en.z, vfxAtlas.starGlint, 4, 4.2, 0.68, 3.0, 9);
                  }
                  p.pierce -= 1;
                  if (p.pierce <= 0) {
                    removeProj();
                    break;
                  }
                }
              }
            }
          }

          // 5. Enemies + Multi-Target Aggro AI + Wild Pokémon Elemental Skill Casting + Knocked-Out Catchables!
          const livingFollowers: ActiveFollower[] = sim.followers.filter(
            (fl: ActiveFollower, idx: number) => !fl.fainted && !(inTownPeaceZone && idx > 0),
          );
          let activeEnemyProjCount = sim.projectiles.reduce((acc: number, pr: any) => acc + (pr.fromEnemy ? 1 : 0), 0);

          const pickEnemyCombatTarget = (en: Enemy3D): {
            kind: 'trainer' | 'follower';
            follower?: ActiveFollower;
            x: number;
            y: number;
            z: number;
            dist: number;
          } => {
            if ((en.forcedTargetTimer ?? 0) > 0 && en.forcedTargetId) {
              const forcedFl = livingFollowers.find((fl) => fl.id === en.forcedTargetId);
              if (forcedFl) {
                return {
                  kind: 'follower',
                  follower: forcedFl,
                  x: forcedFl.x,
                  y: forcedFl.y,
                  z: forcedFl.z,
                  dist: Math.hypot(forcedFl.x - en.x, forcedFl.z - en.z) || 0.5,
                };
              }
            }
            const distPlayer = Math.hypot(sim.px - en.x, sim.pz - en.z) || 1;
            let best: {
              kind: 'trainer' | 'follower';
              follower?: ActiveFollower;
              x: number;
              y: number;
              z: number;
              dist: number;
            } = { kind: 'trainer', x: sim.px, y: sim.py, z: sim.pz, dist: distPlayer };
            // Trainer base aggro score: higher effective distance means lower priority when a Tank/Bruiser is nearby!
            let bestScore = distPlayer * (livingFollowers.length > 0 ? 1.18 : 1.0);
            for (const fl of livingFollowers) {
              const roleMeta = POKEMON_COMBAT_ROLES[fl.role];
              const df = Math.hypot(fl.x - en.x, fl.z - en.z) || 0.5;
              let score = df / roleMeta.aggroWeight;
              if (fl.role === 'tank' && df < roleMeta.tauntRadius) {
                score *= 0.75; // Pure Tanks strongly pull & lock aggro inside their Taunt aura!
              }
              if (score < bestScore) {
                bestScore = score;
                best = { kind: 'follower', follower: fl, x: fl.x, y: fl.y, z: fl.z, dist: df };
              }
            }
            return best;
          };

          /** Dispatches a Wild / Elite / Boss / Rival Trainer Pokémon's skill through the EXACT SAME unified 3D physical VFX, weather & terrain pipeline as the player's squad! */
          const emitEnemyUnifiedSkillVfx = (
            en: Enemy3D,
            profile: EnemyCombatProfile3D,
            mode: EnemyVfxAttackMode3D,
            aimX: number,
            aimY: number,
            aimZ: number,
            telegraphKind?: EnemyTelegraphKind,
          ) => {
            if (!onSkillWorldImpact) return;
            const distToPlayer = Math.hypot(en.x - sim.px, en.z - sim.pz);
            const spec = resolveEnemySkillVfxSpec3D({
              species: en.species,
              stage: en.stage,
              profile,
              mode,
              telegraphKind,
              lungeStyle: en.lungeState?.style ?? profile.lungeStyle,
              isBoss: en.isBoss,
              isAlpha: en.isAlpha,
              isTrainerPet: en.isTrainerPet,
              isStreetDuel: en.isStreetDuel,
              quality: en.quality,
              bossPhase2: en.bossPhase2,
              distToPlayer,
            });
            const casterY = en.y + (en.flyAlt ?? 0);
            const useDirectTarget = mode === 'telegraph';
            const traj = useDirectTarget
              ? null
              : resolveSkillCastTrajectory3D({
                  skillId: spec.skillId,
                  skillType: spec.skillType,
                  fromX: en.x,
                  fromY: casterY + 0.65,
                  fromZ: en.z,
                  aimX,
                  aimY: aimY + 0.45,
                  aimZ,
                  scaleBoost: spec.areaMult,
                  getTerrainHeight: getTerrainHeight3D,
                });
            onSkillWorldImpact({
              skill: spec.skillMeta,
              skillId: spec.skillId,
              skillType: spec.skillType,
              fromX: en.x,
              fromY: casterY,
              fromZ: en.z,
              targetX: traj ? traj.endX : aimX,
              targetY: traj ? traj.endY : aimY,
              targetZ: traj ? traj.endZ : aimZ,
              rawPower: spec.rawPower,
              areaMult: spec.areaMult,
              sizeScale: Math.max(0.75, Math.min(1.4, (en.worldScale ?? 1.5) * 0.48)),
              ownerEnemyId: en.id,
              enemyTier: spec.enemyTier,
              cameraWeight: spec.cameraWeight,
              allowTerrain: spec.allowTerrain,
              allowAtmosphere: spec.allowAtmosphere,
              heavyImpact: spec.heavyImpact,
            });
          };

          const resolveTelegraphStrike = (
            tg: {
              x: number;
              z: number;
              timer: number;
              dmg: number;
              radius: number;
              kind?: EnemyTelegraphKind;
              colorHex?: number;
            },
            allowInTown: boolean,
            casterEn?: Enemy3D,
          ) => {
            if (activeZone || (inTownPeaceZone && !allowInTown)) return;
            const gyStrike = getTerrainHeight3D(tg.x, tg.z);
            const kind: EnemyTelegraphKind = tg.kind ?? 'thunderbolt';
            const hex = tg.colorHex ?? 0xffe066;
            if (onSkillWorldImpact && casterEn) {
              // Unified 3D physical VFX + real terrain/weather reaction matching player squad skills 1:1!
              const casterProf = resolveEnemyCombatProfile3D(casterEn.species, casterEn.stage);
              emitEnemyUnifiedSkillVfx(casterEn, casterProf, 'telegraph', tg.x, gyStrike, tg.z, kind);
              sound.play(kind === 'thunderbolt' ? 'thunder' : kind === 'draco_meteor' ? 'crit' : 'impact');
            } else if (kind === 'thunderbolt') {
              spawnLightningBolt3D(tg.x, gyStrike, tg.z, 0xffe066);
              spawnGroundDecalWave(tg.x, gyStrike, tg.z, vfxAtlas.electricRingDecal, tg.radius * 1.15, 0.34);
              sound.play('thunder');
            } else if (kind === 'crag_slam') {
              spawnGroundPillar3D?.(tg.x, gyStrike, tg.z, 0xc28b42, 0.56, 2.75, 0.46);
              spawnGroundDecalWave(tg.x, gyStrike, tg.z, vfxAtlas.groundCraterDecal, tg.radius * 1.2, 0.42);
              spawnShockwaveTorus3D?.(tg.x, gyStrike + 0.1, tg.z, 0xc28b42, tg.radius * 1.35, 0.36);
              spawnPixelParticles(tg.x, gyStrike + 0.5, tg.z, vfxAtlas.koPuff, 6, 4.6, 0.72, 3.6, 9.5);
              sound.play('impact');
            } else if (kind === 'ice_burst') {
              spawnGroundPillar3D?.(tg.x, gyStrike, tg.z, 0x74c0fc, 0.48, 2.5, 0.44);
              spawnGroundDecalWave(tg.x, gyStrike, tg.z, vfxAtlas.iceFrostDecal, tg.radius * 1.2, 0.42);
              spawnShockwaveTorus3D?.(tg.x, gyStrike + 0.1, tg.z, 0x99e9f2, tg.radius * 1.3, 0.34);
              spawnPixelParticles(tg.x, gyStrike + 0.6, tg.z, vfxAtlas.iceShard, 7, 4.8, 0.7, 3.8, 9.0);
              sound.play('impact');
            } else if (kind === 'fire_meteor') {
              spawnSkyMeteor3D?.(tg.x, gyStrike, tg.z, 0xff5924, vfxAtlas.fireball, 2.35, 0.24);
              spawnGroundDecalWave(tg.x, gyStrike, tg.z, vfxAtlas.fireBlastDecal, tg.radius * 1.25, 0.42);
              spawnShockwaveTorus3D?.(tg.x, gyStrike + 0.12, tg.z, 0xff6b2b, tg.radius * 1.4, 0.36);
              spawnPixelParticles(tg.x, gyStrike + 0.5, tg.z, vfxAtlas.emberPuff, 7, 5.0, 0.74, 4.0, 9.0);
              sound.play('impact');
            } else if (kind === 'draco_meteor') {
              spawnSkyMeteor3D?.(tg.x, gyStrike, tg.z, 0x5c7cfa, vfxAtlas.dragonPulse, 2.6, 0.26);
              spawnGroundDecalWave(tg.x, gyStrike, tg.z, vfxAtlas.arcaneRingDecal, tg.radius * 1.3, 0.44);
              spawnShockwaveTorus3D?.(tg.x, gyStrike + 0.12, tg.z, 0x5c7cfa, tg.radius * 1.5, 0.38);
              spawnVortex3D?.(tg.x, gyStrike, tg.z, 0x5c7cfa, tg.radius * 0.9, 2.8, 0.42, 1);
              sound.play('crit');
            } else {
              // psychic_nova / dazzling gleam burst
              spawnGroundDecalWave(tg.x, gyStrike, tg.z, vfxAtlas.arcaneRingDecal, tg.radius * 1.25, 0.38);
              spawnShockwaveTorus3D?.(tg.x, gyStrike + 0.14, tg.z, hex, tg.radius * 1.4, 0.36);
              spawnCritStar3D?.(tg.x, gyStrike + 0.7, tg.z, hex, tg.radius * 1.1, 0.32);
              spawnPixelParticles(tg.x, gyStrike + 0.6, tg.z, vfxAtlas.heartSpark, 6, 4.4, 0.68, 3.2, 7.5);
              sound.play('impact');
            }
            let hitAnyFollower = false;
            for (const fl of livingFollowers) {
              if (!fl.fainted && Math.hypot(fl.x - tg.x, fl.z - tg.z) < tg.radius + 0.45) {
                damageFollower3D(fl, tg.dmg, true);
                hitAnyFollower = true;
              }
            }
            if (!hitAnyFollower && Math.hypot(sim.px - tg.x, sim.pz - tg.z) < tg.radius + 0.35 && sim.py - groundY < 1.2) {
              damageTrainer3D(tg.dmg, 0.28);
            }
          };

          const startEnemyLunge = (
            en: Enemy3D,
            profile: EnemyCombatProfile3D,
            tx: number,
            tz: number,
            dmgScale = 1.0,
          ) => {
            const ldx = tx - en.x;
            const ldz = tz - en.z;
            const lDist = Math.hypot(ldx, ldz) || 1;
            const dirX = ldx / lDist;
            const dirZ = ldz / lDist;
            const burnMult = (en.burnTimer ?? 0) > 0 ? 0.6 : 1.0;
            const windup = en.isBoss ? profile.lungeWindupSec * 1.08 : profile.lungeWindupSec;
            en.lungeState = {
              phase: 'windup',
              timer: windup,
              maxTimer: windup,
              dirX,
              dirZ,
              speed: Math.max(9.5, en.speed * profile.lungeSpeedMult * (en.isBoss ? 1.15 : 1.0)),
              dmg: Math.max(4, Math.round(en.dmg * profile.lungeDmgMult * dmgScale * burnMult)),
              colorHex: profile.projColorHex,
              style: profile.lungeStyle,
              hitTrainer: false,
              hitFollowerIds: new Set<string>(),
              trailTick: 0,
            };
            en.faceX = dirX;
            en.faceZ = dirZ;
            // Clear visual wind-up glint so players can read & dodge incoming lunges/tackles!
            spawnGlowFlash(en.x, en.y, en.z, profile.projColorHex, Math.max(1.8, en.worldScale * 0.72), windup + 0.06);
            spawnPixelParticles(
              en.x,
              en.y + en.worldScale * 0.35,
              en.z,
              vfxAtlas[profile.particleKey],
              4,
              3.4,
              0.55,
              2.6,
              6.5,
            );
            if (en.isBoss) {
              spawnShockwaveTorus3D?.(en.x, en.y + 0.1, en.z, profile.projColorHex, 3.2, windup);
            }
          };

          const castPokemonSignatureAttack = (
            en: Enemy3D,
            tx: number,
            _ty: number,
            tz: number,
            distToTarget: number,
          ) => {
            const profile = resolveEnemyCombatProfile3D(en.species, en.stage);
            const style = pickEnemyAttackStyle3D(profile, distToTarget, Math.random(), Boolean(en.skillTelegraph));
            const baseAng = Math.atan2(tz - en.z, tx - en.x);
            const burnDmgMult = (en.burnTimer ?? 0) > 0 ? 0.6 : 1.0;
            const skillDmg = Math.max(3, Math.round(en.dmg * 0.9 * burnDmgMult));

            if (style === 'lunge') {
              startEnemyLunge(en, profile, tx, tz, en.isTrainerPet || en.isStreetDuel ? 1.08 : 1.0);
              return;
            }

            if (style === 'telegraph' && profile.telegraphKind && !en.skillTelegraph) {
              const gyT = getTerrainHeight3D(tx, tz);
              const tgDelay = profile.telegraphDelaySec ?? 0.72;
              const tgRad = profile.telegraphRadius ?? 1.85;
              en.skillTelegraph = {
                x: tx,
                z: tz,
                timer: tgDelay,
                dmg: Math.max(4, Math.round(en.dmg * 1.02 * burnDmgMult)),
                radius: tgRad,
                kind: profile.telegraphKind,
                colorHex: profile.projColorHex,
              };
              spawnTelegraphRing3D?.(tx, gyT, tz, tgRad + 0.12, tgDelay, profile.projColorHex);
              spawnGlowFlash(en.x, en.y, en.z, profile.projColorHex, 1.65, 0.26);
              return;
            }

            // Cap active enemy skill projectiles at 24 so battles stay crisp, readable & responsive!
            if (activeEnemyProjCount >= 24) return;

            const enAirY = en.y + (en.flyAlt ?? 0);
            const frames = vfxAtlas[profile.projFramesKey];
            const spdMult = en.quality === 'epic' ? 1.12 : en.quality === 'elite' || en.isTrainerPet ? 1.06 : 1.0;
            spawnGlowFlash(en.x, enAirY, en.z, profile.projColorHex, 1.5, 0.22);
            if (!en.isAerial && (profile.decalKey === 'waterWaveDecal' || profile.decalKey === 'fireBlastDecal')) {
              spawnGroundDecalWave(en.x, en.y, en.z, vfxAtlas[profile.decalKey], 2.1, 0.28);
            }

            if (style === 'lob') {
              emitEnemyUnifiedSkillVfx(en, profile, 'lob', tx, _ty, tz);
              const lobShots = en.quality === 'epic' ? 2 : 1;
              for (let k = 0; k < lobShots; k++) {
                if (activeEnemyProjCount >= 24) break;
                const a = baseAng + (k - (lobShots - 1) / 2) * 0.28;
                const spd = profile.projSpeed * spdMult;
                const grav = profile.projGravity ?? 12.5;
                const travelTime = Math.max(0.55, Math.min(1.45, distToTarget / Math.max(5.5, spd)));
                const vyLob = 0.5 * grav * travelTime + ((_ty + 0.6) - (enAirY + 1.05)) / travelTime;
                spawnSkillProjectile3D({
                  x: en.x,
                  y: enAirY + 1.05,
                  z: en.z,
                  vx: Math.cos(a) * spd,
                  vy: vyLob,
                  vz: Math.sin(a) * spd,
                  gravity: grav,
                  splashRadius: 2.0,
                  dmg: skillDmg,
                  radius: 0.44,
                  pierce: 1,
                  life: travelTime + 0.55,
                  colorHex: profile.projColorHex,
                  scale: en.quality === 'epic' ? profile.projScale * 1.12 : profile.projScale,
                  frames,
                  skillId: profile.projSkillId,
                  fromEnemy: true,
                });
                activeEnemyProjCount += 1;
              }
              return;
            }

            // Species-signature elemental barrage (angled downward from true 3D sky altitude when aerial!)
            emitEnemyUnifiedSkillVfx(en, profile, 'barrage', tx, _ty, tz);
            const shots =
              en.quality === 'epic'
                ? Math.max(3, profile.baseShots + 1)
                : en.quality === 'elite' || en.isTrainerPet
                  ? Math.max(2, profile.baseShots)
                  : profile.baseShots;
            const spiralSign = (en.attackCount ?? 0) % 2 === 0 ? 1 : -1;
            en.attackCount = (en.attackCount ?? 0) + 1;
            const barrageSpd = profile.projSpeed * spdMult;
            const barrageTravel = Math.max(0.32, distToTarget / Math.max(4.5, barrageSpd));
            const barrageVy = ((_ty + 0.85) - (enAirY + 0.95)) / barrageTravel;
            for (let k = 0; k < shots; k++) {
              if (activeEnemyProjCount >= 24) break;
              const a = baseAng + (k - (shots - 1) / 2) * profile.spreadRad;
              spawnSkillProjectile3D({
                x: en.x,
                y: enAirY + 0.95,
                z: en.z,
                vx: Math.cos(a) * barrageSpd,
                vy: barrageVy,
                vz: Math.sin(a) * barrageSpd,
                spiralRate: profile.projSpiralRate ? profile.projSpiralRate * spiralSign : undefined,
                dmg: skillDmg,
                radius: 0.42,
                pierce: 1,
                life: 2.1,
                colorHex: profile.projColorHex,
                scale: en.quality === 'epic' ? profile.projScale * 1.14 : profile.projScale,
                frames,
                skillId: profile.projSkillId,
                fromEnemy: true,
              });
              activeEnemyProjCount += 1;
            }
          };

          // 4Z. Sanctuary Aura & Honorable Wild Trainer Duel Clear-Zone Dispel Pass!
          // Walking into a peaceful Sanctuary Pokémon's radius OR battling a Friendly Wild Trainer automatically
          // clears aggro and drives away chasing regular wild Pokémon!
          const activeClearZones: ActiveClearZone3D[] = [];
          for (const en of sim.enemies as Enemy3D[]) {
            if ((en.sanctuaryPulseCd ?? 0) > 0) {
              en.sanctuaryPulseCd = Math.max(0, (en.sanctuaryPulseCd ?? 0) - dt);
            }
            if (en.hp <= 0 || en.knockedOut || en.beingCaptured || en.trainerConceding) continue;
            if (en.isSanctuaryFriendly && !en.sanctuaryHostile) {
              const spName =
                SPECIES_CATALOG[en.species]?.stageNames[en.stage] ??
                SPECIES_CATALOG[en.species]?.defaultName ??
                en.species;
              activeClearZones.push({
                ownerId: en.id,
                kind: 'sanctuary',
                x: en.x,
                z: en.z,
                radius: en.sanctuaryRadius ?? SANCTUARY_AURA_RADIUS_3D,
                ownerName: spName,
              });
            } else if (en.isTrainer && en.trainerFaction === 'friendly' && en.trainerBattleActive) {
              activeClearZones.push({
                ownerId: en.id,
                kind: 'trainer_duel',
                x: en.x,
                z: en.z,
                radius: en.sanctuaryRadius ?? DUEL_CLEAR_ZONE_RADIUS_3D,
                ownerName: en.trainerName ?? '野外训练家',
              });
            }
          }
          if (activeClearZones.length > 0) {
            const dispelOrders = findClearZoneDispelTargets3D(activeClearZones, sim.px, sim.pz, sim.enemies);
            if (dispelOrders.length > 0) {
              const newlyDispelledByZone = new Map<number, { count: number; kind: 'sanctuary' | 'trainer_duel'; ownerName: string }>();
              for (const ord of dispelOrders) {
                const foe = (sim.enemies as Enemy3D[]).find((e) => e.id === ord.enemyId);
                if (!foe) continue;
                const zoneMeta = activeClearZones.find((z) => z.ownerId === ord.zoneOwnerId);
                const hadReaction = Boolean(foe.safeZoneReaction) || (foe.fleeTimer ?? 0) > 0.1;
                foe.lungeState = undefined;
                foe.skillTelegraph = undefined;
                foe.extraTelegraphs = undefined;
                foe.forcedTargetId = undefined;
                if (!foe.safeZoneReaction) {
                  foe.safeZoneReaction = rollSafeZoneReaction3D({
                    species: foe.species,
                    temperament: foe.temperament,
                    nature: foe.nature,
                    zoneKind: ord.zoneKind,
                    zoneCenterX: ord.fleeFromX,
                    zoneCenterZ: ord.fleeFromZ,
                    zoneRadius: zoneMeta?.radius ?? (ord.zoneKind === 'sanctuary' ? SANCTUARY_AURA_RADIUS_3D : DUEL_CLEAR_ZONE_RADIUS_3D),
                    enemyX: foe.x,
                    enemyZ: foe.z,
                  });
                }
                if (!hadReaction) {
                  const cur = newlyDispelledByZone.get(ord.zoneOwnerId) ?? {
                    count: 0,
                    kind: ord.zoneKind,
                    ownerName: ord.zoneOwnerName,
                  };
                  cur.count += 1;
                  newlyDispelledByZone.set(ord.zoneOwnerId, cur);
                }
              }
              for (const [ownerId, info] of newlyDispelledByZone.entries()) {
                const owner = (sim.enemies as Enemy3D[]).find((e) => e.id === ownerId);
                if (!owner || (owner.sanctuaryPulseCd ?? 0) > 0) continue;
                owner.sanctuaryPulseCd = 3.4;
                const waveHex = info.kind === 'sanctuary' ? 0x69db7c : 0x4dabf7;
                spawnShockwaveTorus3D?.(
                  owner.x,
                  owner.y + 0.14,
                  owner.z,
                  waveHex,
                  owner.sanctuaryRadius ?? (info.kind === 'sanctuary' ? SANCTUARY_AURA_RADIUS_3D : DUEL_CLEAR_ZONE_RADIUS_3D),
                  0.54,
                );
                spawnPixelParticles(
                  owner.x,
                  owner.y + 1.0,
                  owner.z,
                  info.kind === 'sanctuary' ? vfxAtlas.healPlus : vfxAtlas.starGlint,
                  7,
                  2.8,
                  0.65,
                  3.8,
                  4.5,
                );
                showBanner(
                  info.kind === 'sanctuary'
                    ? `🌿 进入【${info.ownerName}】的温和庇护圈！追击的 ${info.count} 只野生宝可梦纷纷离开！`
                    : `⚔️ 正规对战清场结界生效！${info.count} 只周边野生宝可梦退散避让！`,
                  2600,
                );
              }
            }
          }

          for (let i = sim.enemies.length - 1; i >= 0; i--) {
            const en = sim.enemies[i];
            if (en.beingCaptured) continue;
            if (en.knockedOut) {
              en.animTime += dt;
              if (!en.isBoss) {
                en.koTimer = (en.koTimer ?? 18) - dt;
                if (en.koTimer <= 0) {
                  if (en.sprite) scene.remove(en.sprite);
                  if (en.shadow) { scene.remove(en.shadow); disposeDynamicSpriteShadowMesh(en.shadow); }
                  if (en.auraRing) scene.remove(en.auraRing);
                  if (en.alphaCrown) { disposeAwakeningCrown3D(en.alphaCrown, scene); en.alphaCrown = undefined; }
                  removeEnemyClearZoneRing3D(scene, en);
                  sim.enemies.splice(i, 1);
                  continue;
                }
              }
              if (en.sprite) {
                en.sprite.position.set(en.x, en.y + 0.12, en.z);
                en.sprite.rotation.set(bbTiltX * 0.45, camYawNow, Math.PI * 0.44, 'YXZ');
                // Blink warning in final 3.5s before uncaptured wild Pokémon slips away!
                en.sprite.visible = en.isBoss || (en.koTimer ?? 10) > 3.5 || Math.floor((en.koTimer ?? 0) * 8) % 2 === 0;
              }
              if (en.auraRing) {
                const pulse = 0.92 + Math.sin(en.animTime * 6) * 0.14;
                en.auraRing.scale.setScalar(pulse);
                en.auraRing.position.set(en.x, en.y + 0.1, en.z);
              }
              if (en.alphaCrown) {
                en.alphaCrown.group.visible = !en.beingCaptured;
                updateAwakeningCrown3D(en.alphaCrown, sim.elapsed, en.x, en.y, en.z, en.worldScale * 0.78, en.id);
              }
              en.shinyTimer = (en.shinyTimer ?? 0.5) - dt;
              if (en.shinyTimer <= 0) {
                const koVfx = resolveSpecialPokemonVfx3D({
                  species: en.species,
                  isShiny: en.isShiny,
                  skinId: en.regionalSkin,
                  quality: en.quality,
                  isBoss: en.isBoss,
                });
                en.shinyTimer = koVfx ? Math.max(0.45, koVfx.intervalSec * 1.25) : 0.55;
                const koTex = vfxAtlas[koVfx ? koVfx.primaryParticle : 'starGlint'];
                spawnPixelParticles(en.x, en.y + 0.5, en.z, koTex, 2, 1.6, 0.65, 2.4, 3.0);
              }
              continue;
            }
            if (en.hp <= 0) {
              if (en.auraRing) scene.remove(en.auraRing);
              if (en.alphaCrown) { disposeAwakeningCrown3D(en.alphaCrown, scene); en.alphaCrown = undefined; }
              removeEnemyClearZoneRing3D(scene, en);
              sim.enemies.splice(i, 1);
              continue;
            }
            en.animTime += dt;
            if ((en.slowTimer ?? 0) > 0) en.slowTimer = Math.max(0, (en.slowTimer ?? 0) - dt);
            if ((en.paralyzeTimer ?? 0) > 0) en.paralyzeTimer = Math.max(0, (en.paralyzeTimer ?? 0) - dt);
            if ((en.sleepTimer ?? 0) > 0) en.sleepTimer = Math.max(0, (en.sleepTimer ?? 0) - dt);
            if ((en.vulnerableTimer ?? 0) > 0) en.vulnerableTimer = Math.max(0, (en.vulnerableTimer ?? 0) - dt);
            if ((en.forcedTargetTimer ?? 0) > 0) {
              en.forcedTargetTimer = Math.max(0, (en.forcedTargetTimer ?? 0) - dt);
              if (en.forcedTargetTimer <= 0) en.forcedTargetId = undefined;
            }
            if ((en.poisonTimer ?? 0) > 0) {
              en.poisonTimer = Math.max(0, (en.poisonTimer ?? 0) - dt);
              en.poisonTick = (en.poisonTick ?? 0.75) - dt;
              if (en.poisonTick <= 0 && en.hp > 0) {
                en.poisonTick = 0.75;
                const pDmg = Math.max(5, Math.round(en.maxHp * 0.045));
                damageEnemy3D(en, pDmg, '#da77f2', undefined, { hitType: 'poison' });
                spawnPixelParticles(en.x, en.y + 0.8, en.z, vfxAtlas.shadowWisp, 2, 1.8, 0.55, 2.2, 4.0);
              }
            }
            if ((en.burnTimer ?? 0) > 0) {
              en.burnTimer = Math.max(0, (en.burnTimer ?? 0) - dt);
              en.burnTick = (en.burnTick ?? 0.8) - dt;
              if (en.burnTick <= 0 && en.hp > 0) {
                en.burnTick = 0.8;
                const bDmg = Math.max(5, Math.round(en.maxHp * 0.045));
                damageEnemy3D(en, bDmg, '#ff922b', undefined, { hitType: 'fire' });
                spawnPixelParticles(en.x, en.y + 0.85, en.z, vfxAtlas.emberPuff, 2, 2.2, 0.54, 2.8, 5.5);
              }
            }
            if (en.hitFlash > 0) {
              en.hitFlash -= dt;
            }
            // Live continuous 3D status particles on afflicted enemies (Sleep Zzz / Paralyze sparks / Frost shards / Armor Break glints!)
            if (
              (en.sleepTimer ?? 0) > 0 ||
              (en.paralyzeTimer ?? 0) > 0 ||
              (en.slowTimer ?? 0) > 0 ||
              (en.vulnerableTimer ?? 0) > 0
            ) {
              en.statusVfxTick = (en.statusVfxTick ?? 0.45) - dt;
              if (en.statusVfxTick <= 0) {
                en.statusVfxTick = 0.55;
                if ((en.sleepTimer ?? 0) > 0) {
                  spawnPixelParticles(en.x, en.y + en.worldScale * 0.72, en.z, vfxAtlas.sleepZzz, 1, 0.8, 0.68, 2.4, 1.2);
                } else if ((en.paralyzeTimer ?? 0) > 0) {
                  spawnPixelParticles(en.x, en.y + 0.7, en.z, vfxAtlas.electricSpark, 1, 2.2, 0.56, 2.0, 6.0);
                } else if ((en.slowTimer ?? 0) > 0) {
                  spawnPixelParticles(en.x, en.y + 0.75, en.z, vfxAtlas.iceShard, 1, 1.4, 0.52, 1.4, 5.5);
                } else if ((en.vulnerableTimer ?? 0) > 0) {
                  spawnPixelParticles(en.x, en.y + en.worldScale * 0.55, en.z, vfxAtlas.starGlint, 1, 1.6, 0.5, 2.2, 4.5);
                }
              }
            }
            if (en.sprite) {
              const baseTint = en.regionalSkin ? getSkinDef(en.regionalSkin).tintHex3D : 0xffffff;
              const lungeTint =
                en.lungeState?.phase === 'windup' && Math.floor(en.animTime * 18) % 2 === 0
                  ? en.lungeState.colorHex
                  : undefined;
              const statusTint =
                en.hitFlash > 0
                  ? (en.hitFlashHex ?? 0xff9999)
                  : lungeTint !== undefined
                    ? lungeTint
                    : (en.sleepTimer ?? 0) > 0
                      ? 0xc5b3ff
                      : (en.paralyzeTimer ?? 0) > 0
                        ? 0xffe066
                        : (en.burnTimer ?? 0) > 0
                          ? 0xff922b
                          : (en.slowTimer ?? 0) > 0
                            ? 0x99e9f2
                            : (en.poisonTimer ?? 0) > 0
                              ? 0xd0bfff
                              : (en.vulnerableTimer ?? 0) > 0
                                ? 0xffc078
                                : baseTint;
              (en.sprite.material as THREE.MeshBasicMaterial).color.setHex(statusTint);
            }
            if (en.elementalPrime) {
              en.elementalPrime.timer -= dt;
              if (en.elementalPrime.timer <= 0) en.elementalPrime = undefined;
            }
            if ((en.breakTimer ?? 0) > 0) {
              en.breakTimer = Math.max(0, (en.breakTimer ?? 0) - dt);
            }
            if ((en.shieldMax ?? 0) > 0 && (en.shieldHp ?? 0) <= 0 && (en.shieldRegenTimer ?? 0) > 0) {
              en.shieldRegenTimer = Math.max(0, (en.shieldRegenTimer ?? 0) - dt);
              if (en.shieldRegenTimer <= 0) {
                en.shieldHp = en.shieldMax;
              }
            }
            if (en.isRescueTarget) {
              en.rescueTimer = (en.rescueTimer ?? 60) - dt;
              const remainingAmbushers = (sim.enemies as Enemy3D[]).filter(
                (o) => o.rescueAmbusherForEventId === en.rescueEventId && o.hp > 0 && !o.knockedOut,
              ).length;
              if (!en.rescueSaved && remainingAmbushers === 0) {
                en.rescueSaved = true;
                en.rescueTimer = 50;
                sim.hp = Math.min(sim.maxHp, sim.hp + Math.round(sim.maxHp * 0.15));
                sim.bondEnergy = Math.min(100, (sim.bondEnergy ?? 0) + 15);
                sound.play('levelup');
                spawnShockwaveTorus3D?.(en.x, en.y + 0.14, en.z, 0xffe066, 5.2, 0.48);
                spawnPixelParticles(en.x, en.y + 1.0, en.z, vfxAtlas.heartSpark, 12, 3.6, 0.78, 4.4, 4.2);
                const rName = SPECIES_CATALOG[en.species]?.stageNames[en.stage] ?? SPECIES_CATALOG[en.species]?.defaultName ?? en.species;
                showBanner(`🎉 成功解救【${rName}】！它正感激地看着你，靠近按 [E] 可免费必中邀请入队或领取谢礼！`, 3800);
              }
              if (en.rescueTimer <= 0 || Math.hypot(en.x - sim.px, en.z - sim.pz) > 76) {
                if (en.sprite) scene.remove(en.sprite);
                if (en.shadow) { scene.remove(en.shadow); disposeDynamicSpriteShadowMesh(en.shadow); }
                if (en.auraRing) scene.remove(en.auraRing);
                if (en.alphaCrown) { disposeAwakeningCrown3D(en.alphaCrown, scene); en.alphaCrown = undefined; }
                removeEnemyClearZoneRing3D(scene, en);
                sim.enemies.splice(i, 1);
                continue;
              }
              if (en.sprite) {
                en.sprite.position.set(en.x, en.y + (en.rescueSaved ? Math.abs(Math.sin(en.animTime * 6)) * 0.25 : 0), en.z);
                en.sprite.rotation.set(bbTiltX * 0.45, camYawNow, 0, 'YXZ');
              }
              if (en.auraRing) {
                en.auraRing.position.set(en.x, en.y + 0.09, en.z);
              }
              continue;
            }
            const isAsleep = ((en.sleepTimer ?? 0) > 0 && !en.isBoss) || (en.breakTimer ?? 0) > 0;
            const enNat = en.nature ? resolveNatureBehavior3D(en.nature) : null;
            const effEnSpeed = isAsleep
              ? 0
              : en.speed *
                (enNat ? enNat.wildSpeedMul : 1.0) *
                ((en.paralyzeTimer ?? 0) > 0 ? 0.3 : 1.0) *
                ((en.slowTimer ?? 0) > 0 ? 0.52 : 1.0);
            // Resolve telegraphed species strikes (Thunderbolt / Crag Slam / Ice Burst / Fire Meteor / Draco Meteor / Psychic Nova!)
            if (en.skillTelegraph) {
              en.skillTelegraph.timer -= dt;
              if (en.skillTelegraph.timer <= 0) {
                const tg = en.skillTelegraph;
                en.skillTelegraph = undefined;
                resolveTelegraphStrike(tg, Boolean(en.isStreetDuel), en);
              }
            }
            if (en.extraTelegraphs && en.extraTelegraphs.length > 0) {
              for (let ti = en.extraTelegraphs.length - 1; ti >= 0; ti--) {
                const tg = en.extraTelegraphs[ti];
                tg.timer -= dt;
                if (tg.timer <= 0) {
                  en.extraTelegraphs.splice(ti, 1);
                  resolveTelegraphStrike(tg, Boolean(en.isStreetDuel), en);
                }
              }
            }

            const distToPlayer = Math.hypot(sim.px - en.x, sim.pz - en.z) || 1;
            const combatTarget = pickEnemyCombatTarget(en);
            const dx = combatTarget.x - en.x;
            const dz = combatTarget.z - en.z;
            const dist = combatTarget.dist;
            if ((en.fleeTimer ?? 0) > 0) {
              en.fleeTimer = Math.max(0, (en.fleeTimer ?? 0) - dt);
              en.aggroed = false;
            }
            const isPeacefulSanctuary = Boolean(en.isSanctuaryFriendly && !en.sanctuaryHostile);
            const isPeacefulFriendlyTrainer = Boolean(
              en.isTrainer &&
                ((en.trainerFaction === 'friendly' && !en.trainerBattleActive) ||
                  (en.trainerFaction === 'rocket' && en.trainerMood === 'slacking' && !en.trainerBattleActive) ||
                  en.trainerDefeatedStay),
            );
            // Despawn peaceful Sanctuary Pokémon if the player wanders far away so fresh encounters can spawn ahead!
            if (isPeacefulSanctuary && distToPlayer > 82) {
              if (en.sprite) scene.remove(en.sprite);
              if (en.shadow) { scene.remove(en.shadow); disposeDynamicSpriteShadowMesh(en.shadow); }
              if (en.auraRing) scene.remove(en.auraRing);
              if (en.alphaCrown) { disposeAwakeningCrown3D(en.alphaCrown, scene); en.alphaCrown = undefined; }
              removeEnemyClearZoneRing3D(scene, en);
              sim.enemies.splice(i, 1);
              continue;
            }
            // Species Temperament + Individual Nature AI: Docile/Relaxed/Timid wild Pokémon stay calm longer; Adamant/Naughty aggro wider!
            const baseAggroRange =
              en.temperament === 'docile'
                ? 4.8
                : en.temperament === 'territorial'
                  ? 11.5
                  : 26.0;
            const aggroRange = baseAggroRange * (enNat ? enNat.wildAggroRangeMul : 1.0);
            if (
              !en.aggroed &&
              !inTownPeaceZone &&
              !activeZone &&
              !isPeacefulSanctuary &&
              !isPeacefulFriendlyTrainer &&
              !en.safeZoneReaction &&
              (en.fleeTimer ?? 0) <= 0 &&
              Math.min(distToPlayer, dist) < aggroRange
            ) {
              en.aggroed = true;
            }
            if (isPeacefulSanctuary || isPeacefulFriendlyTrainer) {
              en.aggroed = false;
            }
            // When the player steps into a Safe Camp or Town Peace Zone while wild Pokémon are aggroed nearby,
            // give EACH Pokémon an individualized, randomized boundary reaction (stare / lose patience / hop twice & scurry / curious / taunt / bolt)!
            if (
              (activeZone || (inTownPeaceZone && activeTownNow)) &&
              !en.isTrainer &&
              !en.isBoss &&
              !en.isStreetDuel &&
              !isPeacefulSanctuary &&
              en.aggroed &&
              !en.safeZoneReaction
            ) {
              en.lungeState = undefined;
              en.skillTelegraph = undefined;
              en.extraTelegraphs = undefined;
              const zKind = activeZone ? 'safe_camp' : 'town';
              const zCx = activeZone ? activeZone.x : activeTownNow!.centerX;
              const zCz = activeZone ? activeZone.z : activeTownNow!.centerZ;
              const zRad = activeZone ? activeZone.radius : activeTownNow!.safeRadius;
              en.safeZoneReaction = rollSafeZoneReaction3D({
                species: en.species,
                temperament: en.temperament,
                nature: en.nature,
                zoneKind: zKind,
                zoneCenterX: zCx,
                zoneCenterZ: zCz,
                zoneRadius: zRad,
                enemyX: en.x,
                enemyZ: en.z,
              });
            }
            // If the player stepped BACK OUT while a Pokémon was still watching/lingering outside (not yet leaving), seamlessly resume engagement!
            if (en.safeZoneReaction && en.safeZoneReaction.phase !== 'leave') {
              const playerStillInThisZone =
                (en.safeZoneReaction.zoneKind === 'safe_camp' && Boolean(activeZone)) ||
                (en.safeZoneReaction.zoneKind === 'town' && Boolean(inTownPeaceZone)) ||
                ((en.safeZoneReaction.zoneKind === 'sanctuary' || en.safeZoneReaction.zoneKind === 'trainer_duel') &&
                  Math.hypot(sim.px - en.safeZoneReaction.zoneCenterX, sim.pz - en.safeZoneReaction.zoneCenterZ) <=
                    en.safeZoneReaction.zoneRadius + 1.2);
              if (!playerStillInThisZone) {
                en.safeZoneReaction = undefined;
              }
            }
            const prevEnX = en.x;
            const prevEnZ = en.z;

            // Species-Authentic Lunge / Ram / Aerial-Dive State Machine!
            let lungeScaleMulX = 1;
            let lungeScaleMulY = 1;
            let lungeLeanTilt = 0;
            let safeZoneHopY = 0;
            const canFightHere = !activeZone && (!inTownPeaceZone || Boolean(en.isStreetDuel));
            if (en.lungeState && !en.isTrainer) {
              const ls = en.lungeState;
              if (isAsleep) {
                en.lungeState = undefined;
              } else {
                ls.timer -= dt;
                if (ls.phase === 'windup') {
                  // Crouch & coil before surging forward!
                  const wp = 1 - Math.max(0, ls.timer / Math.max(0.05, ls.maxTimer));
                  lungeScaleMulX = 1 + wp * 0.2;
                  lungeScaleMulY = 1 - wp * 0.24;
                  lungeLeanTilt = -0.18 * wp;
                    if (ls.timer <= 0) {
                    const prof = resolveEnemyCombatProfile3D(en.species, en.stage);
                    ls.phase = 'dash';
                    ls.maxTimer = prof.lungeDashSec;
                    ls.timer = prof.lungeDashSec;
                    ls.trailTick = 0;
                    const dashReach = Math.max(4.5, ls.speed * prof.lungeDashSec);
                    const dashEndX = en.x + ls.dirX * dashReach;
                    const dashEndZ = en.z + ls.dirZ * dashReach;
                    emitEnemyUnifiedSkillVfx(
                      en,
                      prof,
                      'lunge',
                      dashEndX,
                      getTerrainHeight3D(dashEndX, dashEndZ),
                      dashEndZ,
                    );
                    if (ls.style === 'volt') {
                      sound.play('thunder');
                    }
                  }
                } else if (ls.phase === 'dash') {
                  lungeScaleMulX = 1.22;
                  lungeScaleMulY = 0.88;
                  lungeLeanTilt = 0.22;
                  const candX = en.x + ls.dirX * ls.speed * dt;
                  const candZ = en.z + ls.dirZ * ls.speed * dt;
                  const candSurfY = getWalkableSurfaceHeight3D(candX, candZ);
                  const canCrossWater =
                    en.isAquatic ||
                    en.isAerial ||
                    en.isBoss ||
                    SPECIES_CATALOG[en.species].element === 'water' ||
                    en.species === 'gastly' ||
                    en.species === 'dratini' ||
                    ls.style === 'aerial';
                  if (!canCrossWater && candSurfY < WATER_LEVEL_3D - 0.12) {
                    // Stop land lunges cleanly at the shoreline instead of launching into deep water!
                    ls.timer = 0;
                  } else if (activeTownNow) {
                    const posObj = { x: candX, z: candZ };
                    resolveTownWallCollisions(posObj, en.radius, activeTownNow.colliders);
                    en.x = posObj.x;
                    en.z = posObj.z;
                  } else {
                    en.x = candX;
                    en.z = candZ;
                  }
                  ls.trailTick = (ls.trailTick ?? 0) - dt;
                  if (ls.trailTick <= 0) {
                    ls.trailTick = 0.065;
                    const trailTex =
                      ls.style === 'flame'
                        ? vfxAtlas.emberPuff
                        : ls.style === 'volt'
                          ? vfxAtlas.electricSpark
                          : ls.style === 'dragon'
                            ? vfxAtlas.shadowWisp
                            : ls.style === 'slam' || ls.style === 'tackle'
                              ? vfxAtlas.koPuff
                              : vfxAtlas.starGlint;
                    spawnPixelParticles(en.x, en.y + 0.5, en.z, trailTex, 2, 2.8, 0.56, 2.2, 6.0);
                  }
                  // Lunge collision check against followers & player (single punchy hit per target per lunge!)
                  if (canFightHere) {
                    const lungeHitRad = en.radius + (ls.style === 'slam' ? 0.65 : 0.45);
                    for (const fl of livingFollowers) {
                      if (fl.fainted || ls.hitFollowerIds?.has(fl.id)) continue;
                      const flHitR = fl.role === 'tank' ? 1.05 : 0.76;
                      if (Math.hypot(fl.x - en.x, fl.z - en.z) < lungeHitRad + flHitR) {
                        ls.hitFollowerIds?.add(fl.id);
                        damageFollower3D(fl, ls.dmg, false, en);
                        if (ls.style === 'claw' || ls.style === 'aerial') {
                          spawnSlashArc3D?.(fl.x, fl.y + 0.5, fl.z, Math.atan2(ls.dirZ, ls.dirX), ls.colorHex, 2.3, 0.24);
                        } else {
                          spawnShockwaveTorus3D?.(fl.x, fl.y + 0.15, fl.z, ls.colorHex, 2.4, 0.26);
                        }
                        spawnPixelParticles(fl.x, fl.y + 0.6, fl.z, vfxAtlas.starGlint, 5, 4.2, 0.65, 3.0, 8.0);
                        break;
                      }
                    }
                    if (
                      !ls.hitTrainer &&
                      sim.invuln <= 0 &&
                      sim.py - groundY < 1.3 &&
                      Math.hypot(sim.px - en.x, sim.pz - en.z) < lungeHitRad + 0.65
                    ) {
                      ls.hitTrainer = true;
                      if (ls.style === 'claw' || ls.style === 'aerial') {
                        spawnSlashArc3D?.(sim.px, sim.py + 0.6, sim.pz, Math.atan2(ls.dirZ, ls.dirX), ls.colorHex, 2.5, 0.26);
                      } else {
                        spawnShockwaveTorus3D?.(sim.px, groundY + 0.15, sim.pz, ls.colorHex, 2.8, 0.28);
                      }
                      const endedNow = damageTrainer3D(ls.dmg, ls.style === 'slam' ? 0.42 : 0.34);
                      if (endedNow) break;
                    }
                  }
                  if (ls.timer <= 0) {
                    if (ls.style === 'slam' || en.isBoss) {
                      spawnShockwaveTorus3D?.(en.x, en.y + 0.12, en.z, ls.colorHex, en.isBoss ? 4.4 : 2.9, 0.34);
                      spawnGroundDecalWave(en.x, en.y, en.z, vfxAtlas.groundCraterDecal, en.isBoss ? 3.8 : 2.5, 0.36);
                    }
                    ls.phase = 'recover';
                    ls.maxTimer = 0.34;
                    ls.timer = 0.34;
                  }
                } else {
                  // Brief recovery pause after lunge so dodging feels crisp & fair!
                  if (ls.timer <= 0) {
                    en.lungeState = undefined;
                    const lungeProfile = resolveEnemyMovementProfile3D(en.species, en.stage, !!en.isBoss);
                    if (lungeProfile.behavior === 'hit_and_run_striker' || lungeProfile.behavior === 'flank_ambusher') {
                      en.movePhase = 'post_hit_pause';
                      en.movePhaseTimer = lungeProfile.postHitPauseSec;
                    }
                  }
                }
              }
            } else if (en.safeZoneReaction && !en.isTrainer && !en.isBoss) {
              // Organic per-Pokémon randomized safe-zone reaction (stare / impatient / hop twice & scurry / curious / taunt / staggered bolt!)
              const rxOut = stepSafeZoneReaction3D({
                state: en.safeZoneReaction,
                enemyX: en.x,
                enemyZ: en.z,
                playerX: sim.px,
                playerZ: sim.pz,
                speed: effEnSpeed,
                dt,
              });
              safeZoneHopY = rxOut.hopHeight;
              if (rxOut.shouldClearAggro) {
                en.aggroed = false;
              }
              if (rxOut.bubbleText && prefsRef.current.showDamageNumbers) {
                sim.dmgPops.push({
                  id: sim.nextId++,
                  wx: en.x,
                  wy: en.y + 2.0,
                  wz: en.z,
                  text: rxOut.bubbleText,
                  color: rxOut.bubbleColor ?? '#ffe066',
                  life: 1.05,
                });
              }
              // Blend soft Boids separation so watching Pokémon fan out organically along the perimeter!
              const { sepX, sepZ } = computeEnemySeparation3D(en, sim.enemies, sim.px, sim.pz, false);
              const mx = rxOut.vx + sepX * 0.45;
              const mz = rxOut.vz + sepZ * 0.45;
              if (Math.abs(mx) > 0.02 || Math.abs(mz) > 0.02) {
                const candX = en.x + mx * dt;
                const candZ = en.z + mz * dt;
                if (en.isAerial || en.isAquatic || getWalkableSurfaceHeight3D(candX, candZ) >= WATER_LEVEL_3D - 0.08) {
                  en.x = candX;
                  en.z = candZ;
                }
              }
              if (rxOut.facePlayer) {
                en.faceX = sim.px - en.x;
                en.faceZ = sim.pz - en.z;
              }
              if (rxOut.done) {
                en.safeZoneReaction = undefined;
                en.homeX = en.x;
                en.homeZ = en.z;
              }
            } else if ((en.fleeTimer ?? 0) > 0 && !en.isTrainer && !en.isBoss) {
              // Dispelled by a Sanctuary Pokémon or Honorable Trainer Duel Clear-Zone: briskly retreat away!
              const fx = en.x - (en.fleeFromX ?? sim.px);
              const fz = en.z - (en.fleeFromZ ?? sim.pz);
              const fLen = Math.hypot(fx, fz) || 1;
              const fleeSpd = Math.max(3.8, effEnSpeed * 1.28);
              const candX = en.x + (fx / fLen) * fleeSpd * dt;
              const candZ = en.z + (fz / fLen) * fleeSpd * dt;
              if (en.isAerial || en.isAquatic || getWalkableSurfaceHeight3D(candX, candZ) >= WATER_LEVEL_3D - 0.08) {
                en.x = candX;
                en.z = candZ;
                en.homeX = en.x;
                en.homeZ = en.z;
              }
            } else if (isPeacefulSanctuary) {
              // Stop & face player immediately when approached so Tab+E interaction never misses!
              if (shouldPauseForPlayerInteraction3D({ isInteractive: true, distToPlayer })) {
                en.faceX = sim.px - en.x;
                en.faceZ = sim.pz - en.z;
              } else {
                const idleStyle = resolveIdleMovementStyle3D(en.species, Boolean(en.isAerial));
                if (idleStyle !== 'still_rest' && isIntermittentStrollMoving3D(en.animTime, en.id)) {
                  const patrolR = 2.4;
                  const pxT = (en.homeX ?? en.x) + Math.sin(en.animTime * 0.46 + en.id) * patrolR;
                  const pzT = (en.homeZ ?? en.z) + Math.cos(en.animTime * 0.38 + en.id) * patrolR;
                  const pdx = pxT - en.x;
                  const pdz = pzT - en.z;
                  const pDist = Math.hypot(pdx, pdz) || 1;
                  if (pDist > 0.25) {
                    const nX = en.x + (pdx / pDist) * en.speed * 0.34 * dt;
                    const nZ = en.z + (pdz / pDist) * en.speed * 0.34 * dt;
                    if (en.isAerial || getWalkableSurfaceHeight3D(nX, nZ) >= WATER_LEVEL_3D + 0.06) {
                      en.x = nX;
                      en.z = nZ;
                    }
                  }
                }
              }
            } else if (en.isTrainer) {
              // Defeated Villain stays on-field temporarily so player can interrogate/comfort/dismiss via Tab+E!
              if (en.trainerDefeatedStay) {
                en.trainerDefeatedTimer = (en.trainerDefeatedTimer ?? 48) - dt;
                if (en.trainerDefeatedTimer <= 0 || distToPlayer > 58) {
                  if (en.sprite) scene.remove(en.sprite);
                  if (en.shadow) { scene.remove(en.shadow); disposeDynamicSpriteShadowMesh(en.shadow); }
                  if (en.auraRing) scene.remove(en.auraRing);
                  removeEnemyClearZoneRing3D(scene, en);
                  sim.enemies.splice(i, 1);
                  continue;
                }
              }
              // Dual Wild Trainer AI:
              // - Aggressive Villain ('rocket' + mood !== 'slacking'): spots the player automatically on sight (<= 24m) and immediately attacks!
              // - Slacking Villain ('rocket' + mood === 'slacking'): refuses to work, sighs overhead, and waits for Tab+E corporate-drone banter!
              // - Friendly Wild Trainer ('friendly'): strolls peacefully until the player chooses Duel via Tab+E!
              if (
                en.trainerFaction === 'rocket' &&
                en.trainerMood !== 'slacking' &&
                !en.trainerDefeatedStay &&
                !en.trainerBattleActive &&
                !inTownPeaceZone &&
                !activeZone &&
                distToPlayer <= 24
              ) {
                en.trainerBattleActive = true;
                en.aggroed = true;
                en.trainerSummonCd = 0.22;
                sound.play('confirm');
                sim.dmgPops.push({
                  id: sim.nextId++,
                  wx: en.x,
                  wy: en.y + 2.55,
                  wz: en.z,
                  text: '！发现目标！',
                  color: '#ff6b6b',
                  life: 1.05,
                });
                showBanner(
                  `🚀 ${en.trainerName ?? '火箭队'}发现了你！立刻掏出精灵球发动袭击！`,
                  2600,
                );
              }
              if (
                en.trainerFaction === 'rocket' &&
                en.trainerMood === 'slacking' &&
                !en.trainerBattleActive &&
                !en.trainerDefeatedStay &&
                distToPlayer < 26
              ) {
                en.trainerSlackingSpokenCd = (en.trainerSlackingSpokenCd ?? 6) - dt;
                if (en.trainerSlackingSpokenCd <= 0) {
                  en.trainerSlackingSpokenCd = 9.5 + Math.random() * 5.0;
                  const sigh =
                    VILLAIN_SLACKING_AMBIENT_SIGHS[
                      Math.floor(en.animTime + en.id) % VILLAIN_SLACKING_AMBIENT_SIGHS.length
                    ];
                  sim.dmgPops.push({
                    id: sim.nextId++,
                    wx: en.x,
                    wy: en.y + 2.55,
                    wz: en.z,
                    text: sigh,
                    color: '#ffd43b',
                    life: 1.55,
                  });
                }
              }
              const toPlayerX = sim.px - en.x;
              const toPlayerZ = sim.pz - en.z;
              const pLen = Math.hypot(toPlayerX, toPlayerZ) || 1;
              let moveX = 0;
              let moveZ = 0;
              let moveSpd = 0;
              if (en.trainerDefeatedStay) {
                // Defeated villain stays put and faces player awaiting post-battle interaction or dismissal
                moveSpd = 0;
                en.faceX = toPlayerX;
                en.faceZ = toPlayerZ;
              } else if (inTownPeaceZone || !en.trainerBattleActive) {
                const isInteractiveTrainer =
                  en.trainerFaction === 'friendly' ||
                  (en.trainerFaction === 'rocket' && en.trainerMood === 'slacking');
                const idlePosture = resolveWildTrainerIdleStyle3D(
                  en.trainerName,
                  en.trainerFaction,
                  en.trainerMood,
                );
                if (shouldPauseForPlayerInteraction3D({ isInteractive: isInteractiveTrainer, distToPlayer })) {
                  // Stop cleanly & face player when within interaction distance!
                  moveSpd = 0;
                  en.faceX = toPlayerX;
                  en.faceZ = toPlayerZ;
                } else if (idlePosture === 'stand_calm') {
                  // Anglers, picnickers, champions, stoic leaders & slacking grunts stand calmly in place!
                  moveSpd = 0;
                } else if (isIntermittentStrollMoving3D(en.animTime, en.id)) {
                  // Active travelers & patrolling grunts walk a few steps then pause to look around!
                  const patrolR = en.trainerFaction === 'rocket' && en.trainerMood !== 'slacking' ? 4.4 : 2.3;
                  const pxT = (en.homeX ?? en.x) + Math.sin(en.animTime * 0.45 + en.id) * patrolR;
                  const pzT = (en.homeZ ?? en.z) + Math.cos(en.animTime * 0.38 + en.id) * patrolR;
                  const pdx = pxT - en.x;
                  const pdz = pzT - en.z;
                  const pDist = Math.hypot(pdx, pdz) || 1;
                  if (pDist > 0.35) {
                    moveX = pdx / pDist;
                    moveZ = pdz / pDist;
                    moveSpd = en.speed * (en.trainerFaction === 'rocket' && en.trainerMood !== 'slacking' ? 0.52 : 0.32);
                  }
                }
              } else if (distToPlayer < 9.5) {
                // Kite back to safe command range while facing the battle!
                moveX = -toPlayerX / pLen;
                moveZ = -toPlayerZ / pLen;
                moveSpd = en.speed * 0.82;
              } else if (distToPlayer > 17.5) {
                // Advance to keep active Pokémon within command radius
                moveX = toPlayerX / pLen;
                moveZ = toPlayerZ / pLen;
                moveSpd = en.speed * 0.72;
              } else {
                // Tactical sideways strafe along the backline
                const strafeSign = en.id % 2 === 0 ? 1 : -1;
                moveX = (-toPlayerZ / pLen) * strafeSign;
                moveZ = (toPlayerX / pLen) * strafeSign;
                moveSpd = en.speed * 0.36;
              }
              if (moveSpd > 0) {
                const nX = en.x + moveX * moveSpd * dt;
                const nZ = en.z + moveZ * moveSpd * dt;
                if (getWalkableSurfaceHeight3D(nX, nZ) >= WATER_LEVEL_3D + 0.08) {
                  const posObj = { x: nX, z: nZ };
                  if (activeTownNow) {
                    resolveTownWallCollisions(posObj, 0.85, activeTownNow.colliders);
                  }
                  en.x = posObj.x;
                  en.z = posObj.z;
                }
              }
            } else if (en.isAquatic && !en.aggroed) {
              // Unaggroed Amphibious Water Pokémon swim & stroll calmly near their home lake/bank
              const enRawY = getWalkableSurfaceHeight3D(en.x, en.z);
              const currentlyInWater = enRawY < WATER_LEVEL_3D + 0.05;
              if (currentlyInWater) {
                en.waterJumpTimer = (en.waterJumpTimer ?? 2.2) - dt;
                if (en.waterJumpTimer <= 0) {
                  en.waterJumpTimer = 2.6 + Math.random() * 2.2;
                  spawnPixelParticles(en.x, WATER_LEVEL_3D + 0.15, en.z, vfxAtlas.starGlint, 5, 3.6, 0.55, 4.2, 10);
                }
              }
              const swimSpeed = effEnSpeed * 0.48;
              const targetX = (en.homeX ?? en.x) + Math.sin(en.animTime * 0.7) * 4.0;
              const targetZ = (en.homeZ ?? en.z) + Math.cos(en.animTime * 0.6) * 4.0;
              const sdx = targetX - en.x;
              const sdz = targetZ - en.z;
              const sDist = Math.hypot(sdx, sdz) || 1;
              if (sDist > 0.2) {
                en.x += (sdx / sDist) * swimSpeed * dt;
                en.z += (sdz / sDist) * swimSpeed * dt;
              }
            } else if (en.aggroed) {
              // 8 Species-Authentic Combat Movement Behaviors (Turret Sniper / Kite Skirmisher / Hit-and-Run / Heavy Juggernaut / Ghost Blinker / Flank Ambusher / Aerial Swooper / Shell Guard!)
              if (en.isAquatic && getWalkableSurfaceHeight3D(en.x, en.z) < WATER_LEVEL_3D + 0.05) {
                en.waterJumpTimer = (en.waterJumpTimer ?? 2.2) - dt;
                if (en.waterJumpTimer <= 0) {
                  en.waterJumpTimer = 2.8 + Math.random() * 2.0;
                  spawnPixelParticles(en.x, WATER_LEVEL_3D + 0.15, en.z, vfxAtlas.starGlint, 4, 3.2, 0.5, 3.8, 10);
                }
              }
              if ((en.blinkCd ?? 0) > 0) en.blinkCd = Math.max(0, (en.blinkCd ?? 0) - dt);
              const moveProf = resolveEnemyMovementProfile3D(en.species, en.stage, Boolean(en.isAerial));
              const stepOut = stepEnemyCombatMovement3D({
                profile: moveProf,
                phase: en.movePhase ?? 'advance',
                phaseTimer: en.movePhaseTimer ?? 0.5,
                dx,
                dz,
                dist,
                speed: effEnSpeed,
                entityId: en.id,
                dt,
                flightMode: en.flightMode,
              });
              en.movePhase = stepOut.nextPhase;
              en.movePhaseTimer = stepOut.nextPhaseTimer;

              // Ghost / Psychic Blink-Teleport to a fresh flank angle!
              if (stepOut.shouldBlink && (en.blinkCd ?? 0) <= 0 && !isAsleep && canFightHere) {
                const curAng = Math.atan2(en.z - combatTarget.z, en.x - combatTarget.x);
                const newAng = curAng + (Math.random() < 0.5 ? 1 : -1) * (1.25 + Math.random() * 1.1);
                const blinkDist = 6.8 + Math.random() * 2.2;
                const bx = combatTarget.x + Math.cos(newAng) * blinkDist;
                const bz = combatTarget.z + Math.sin(newAng) * blinkDist;
                if (en.isAerial || en.isAquatic || getWalkableSurfaceHeight3D(bx, bz) >= WATER_LEVEL_3D + 0.06) {
                  spawnPixelParticles(en.x, en.y + 0.9, en.z, vfxAtlas.starGlint, 7, 3.2, 0.65, 2.8, 3.5);
                  en.x = bx;
                  en.z = bz;
                  en.blinkCd = 5.4;
                  spawnPixelParticles(en.x, en.y + 0.9, en.z, vfxAtlas.starGlint, 7, 3.2, 0.65, 3.2, 3.5);
                  sim.dmgPops.push({
                    id: sim.nextId++,
                    wx: en.x,
                    wy: en.y + 2.0,
                    wz: en.z,
                    text: '✨ 瞬移换位',
                    color: '#d0bfff',
                    life: 0.72,
                  });
                }
              } else {
                const isWaterOrFlyEn =
                  Boolean(en.isAerial) ||
                  Boolean(en.isAquatic) ||
                  SPECIES_CATALOG[en.species].element === 'water' ||
                  en.species === 'gastly' ||
                  en.species === 'dratini' ||
                  (en.species === 'charmander' && en.stage === 'adult');
                // Soft Boids crowd separation so enemies fan out naturally instead of clumping on top of each other!
                const { sepX, sepZ } = computeEnemySeparation3D(
                  en,
                  sim.enemies,
                  combatTarget.x,
                  combatTarget.z,
                  en.lungeState?.phase === 'dash',
                );
                const vxTotal = stepOut.vx + sepX;
                const vzTotal = stepOut.vz + sepZ;
                if (Math.abs(vxTotal) > 0.02 || Math.abs(vzTotal) > 0.02) {
                  const candX = en.x + vxTotal * dt;
                  const candZ = en.z + vzTotal * dt;
                  const candY = getWalkableSurfaceHeight3D(candX, candZ);
                  const wadeFactor = !isWaterOrFlyEn && candY < WATER_LEVEL_3D - 0.08 ? 0.45 : 1.0;
                  if (isWaterOrFlyEn || en.isBoss || candY >= WATER_LEVEL_3D - 0.08 || dist < 7.5) {
                    en.x += vxTotal * wadeFactor * dt;
                    en.z += vzTotal * wadeFactor * dt;
                  }
                }
              }
            } else if (en.isAerial) {
              // Unaggroed wild flying Pokémon soar gracefully in wide sky circles overhead!
              const patrolR = 6.2;
              const pxT = (en.homeX ?? en.x) + Math.sin(en.animTime * 0.58 + en.id) * patrolR;
              const pzT = (en.homeZ ?? en.z) + Math.cos(en.animTime * 0.48 + en.id) * patrolR;
              const pdx = pxT - en.x;
              const pdz = pzT - en.z;
              const pDist = Math.hypot(pdx, pdz) || 1;
              if (pDist > 0.25) {
                en.x += (pdx / pDist) * en.speed * 0.62 * dt;
                en.z += (pdz / pDist) * en.speed * 0.62 * dt;
              }
            } else if (en.temperament === 'territorial') {
              // Species + Nature idle behavior: sedentary or relaxed/gentle/serious Pokémon rest still; lively natures stroll intermittently!
              const idleStyle = resolveIdleMovementStyle3D(en.species, Boolean(en.isAerial));
              if (idleStyle !== 'still_rest' && !enNat?.wildPreferStill && isIntermittentStrollMoving3D(en.animTime, en.id)) {
                const patrolR = 2.6;
                const patrolSpd = 0.35;
                const pxT = (en.homeX ?? en.x) + Math.sin(en.animTime * 0.52 + en.id) * patrolR;
                const pzT = (en.homeZ ?? en.z) + Math.cos(en.animTime * 0.44 + en.id) * patrolR;
                const pdx = pxT - en.x;
                const pdz = pzT - en.z;
                const pDist = Math.hypot(pdx, pdz) || 1;
                if (pDist > 0.25) {
                  const nX = en.x + (pdx / pDist) * en.speed * patrolSpd * dt;
                  const nZ = en.z + (pdz / pDist) * en.speed * patrolSpd * dt;
                  if (getWalkableSurfaceHeight3D(nX, nZ) >= WATER_LEVEL_3D + 0.06) {
                    const posObj = { x: nX, z: nZ };
                    if (activeTownNow) {
                      resolveTownWallCollisions(posObj, 0.85, activeTownNow.colliders);
                    }
                    en.x = posObj.x;
                    en.z = posObj.z;
                  }
                }
              }
            }

            for (const z of nearbyZones) {
              const zd = Math.hypot(en.x - z.x, en.z - z.z);
              const minR = z.radius + en.radius + 0.25;
              if (zd < minR) {
                const a = zd > 0.05 ? Math.atan2(en.z - z.z, en.x - z.x) : Math.random() * Math.PI * 2;
                en.x = z.x + Math.cos(a) * minR;
                en.z = z.z + Math.sin(a) * minR;
              }
            }

            // Smooth kinetic knockback slide & exponential damping (replaces single-frame snaps!)
            if ((en.kbVx && Math.abs(en.kbVx) > 0.08) || (en.kbVz && Math.abs(en.kbVz) > 0.08)) {
              const kbCandX = en.x + (en.kbVx ?? 0) * dt;
              const kbCandZ = en.z + (en.kbVz ?? 0) * dt;
              if (activeTownNow) {
                const posObj = { x: kbCandX, z: kbCandZ };
                resolveTownWallCollisions(posObj, en.radius, activeTownNow.colliders);
                en.x = posObj.x;
                en.z = posObj.z;
              } else {
                en.x = kbCandX;
                en.z = kbCandZ;
              }
              const kbDecay = Math.exp(-dt * 7.5);
              en.kbVx = (en.kbVx ?? 0) * kbDecay;
              en.kbVz = (en.kbVz ?? 0) * kbDecay;
            }
            if (en.hitRecoilTilt && Math.abs(en.hitRecoilTilt) > 0.005) {
              en.hitRecoilTilt *= Math.exp(-dt * 12.0);
            } else {
              en.hitRecoilTilt = 0;
            }

            const rawEnY = getWalkableSurfaceHeight3D(en.x, en.z, en.y);
            const enInLake = rawEnY < WATER_LEVEL_3D + 0.05;
            const jumpArc =
              en.isAquatic && enInLake && (en.waterJumpTimer ?? 3) > 2.0
                ? Math.sin(((en.waterJumpTimer! - 2.0) / 0.85) * Math.PI) * 2.15
                : 0;
            en.y = en.isAerial
              ? Math.max(WATER_LEVEL_3D + 0.05, rawEnY)
              : en.isAquatic && enInLake
                ? WATER_LEVEL_3D + 0.08 + Math.max(0, jumpArc)
                : rawEnY;

            // Autonomous Aerial Flight Mode State Machine (Soar & Kite / Dive-Bomb Swoop / Low Skirmish!)
            let aerialLiftY = 0;
            if (en.isAerial && !en.isTrainer) {
              en.flightModeTimer = (en.flightModeTimer ?? 5.0) - dt;
              if (isAsleep || (en.paralyzeTimer ?? 0) > 0) {
                en.targetFlyAlt = 0.25;
              } else if (en.lungeState) {
                en.flightMode = 'swoop_dive';
                if (en.lungeState.phase === 'windup') {
                  en.targetFlyAlt = Math.max(2.9, (en.flyAlt ?? 2.4) + 0.7);
                } else if (en.lungeState.phase === 'dash') {
                  en.targetFlyAlt = 0.35;
                } else {
                  en.targetFlyAlt = 2.75;
                }
              } else {
                if (!en.aggroed) {
                  en.flightMode = 'soar_hover';
                  if ((en.targetFlyAlt ?? 0) < 2.2) {
                    en.targetFlyAlt = 2.8 + (en.id % 5) * 0.42;
                  }
                } else if (en.flightModeTimer <= 0) {
                  // Autonomously pick between high aerial kiting ('soar_hover') and low-skimming close skirmish ('ground_skirmish')!
                  en.flightModeTimer = 4.4 + Math.random() * 4.2;
                  const preferHigh = en.flightMode === 'ground_skirmish' ? Math.random() < 0.76 : Math.random() < 0.56;
                  en.flightMode = preferHigh ? 'soar_hover' : 'ground_skirmish';
                  en.targetFlyAlt = preferHigh
                    ? 2.5 + Math.random() * 1.9
                    : 0.35 + Math.random() * 0.55;
                } else if (en.flightMode === 'swoop_dive') {
                  en.flightMode = 'soar_hover';
                  en.targetFlyAlt = 2.7 + Math.random() * 1.4;
                }
              }
              const altRate = en.lungeState?.phase === 'dash' ? 9.5 : 3.2;
              en.flyAlt = (en.flyAlt ?? 2.4) + ((en.targetFlyAlt ?? 2.6) - (en.flyAlt ?? 2.4)) * Math.min(1, dt * altRate);
              const wingBob = isAsleep ? 0 : Math.sin(en.animTime * 5.2 + en.id) * (en.flyAlt > 1.2 ? 0.24 : 0.1);
              aerialLiftY = Math.max(0, en.flyAlt + wingBob);
            }

            const enStepDist = Math.hypot(en.x - prevEnX, en.z - prevEnZ);
            const enMoving = enStepDist > dt * 0.35;
            if (enMoving && !en.lungeState) {
              en.faceX = (en.x - prevEnX) / (enStepDist || 1);
              en.faceZ = (en.z - prevEnZ) / (enStepDist || 1);
              en.hopPhase += dt * 7;
            }
            const hop = en.isTrainer || en.isAerial
              ? 0
              : safeZoneHopY > 0.01
                ? safeZoneHopY
                : en.lungeState?.phase === 'dash'
                  ? 0.24
                  : enMoving || en.isAquatic
                    ? Math.abs(Math.sin(en.hopPhase)) * 0.11 * (enNat ? enNat.hopMul : 1.0)
                    : 0;
            const sc = en.worldScale;
            const hitPulse = en.hitFlash > 0 ? Math.sin((en.hitFlash / 0.14) * Math.PI) : 0;
            const scHitX = sc * (1 + hitPulse * 0.15) * lungeScaleMulX;
            const scHitY = sc * (1 - hitPulse * 0.11) * lungeScaleMulY;
            if (en.sprite) {
              const edm = prefsRef.current.enemyDisplayMode;
              const showSprite =
                en.isBoss ||
                en.isTrainer ||
                en.isTrainerPet ||
                en.isStreetDuel ||
                en.isShiny ||
                en.quality !== 'normal' ||
                edm === 'all' ||
                (edm === 'near' && dist < 24) ||
                (edm === 'very_near' && dist < 14);
              en.sprite.visible = showSprite;
              const eFaceX = en.isTrainer
                ? dx / dist
                : enMoving && en.faceX !== undefined
                  ? en.faceX
                  : dx / dist;
              const eFaceZ = en.isTrainer
                ? dz / dist
                : enMoving && en.faceZ !== undefined
                  ? en.faceZ
                  : dz / dist;
              const eRelFwd = eFaceX * camFwdX + eFaceZ * camFwdZ;
              const eRelRight = eFaceX * camRightX + eFaceZ * camRightZ;
              const paraJitter = (en.paralyzeTimer ?? 0) > 0 ? Math.sin(en.animTime * 48) * 0.09 : 0;
              const sleepSway = (en.sleepTimer ?? 0) > 0 && !en.isBoss ? Math.sin(en.animTime * 3.2) * 0.16 : 0;
              const recoilTilt = (en.hitRecoilTilt ?? 0) + (eRelRight >= 0 ? -lungeLeanTilt : lungeLeanTilt);
              en.sprite.position.set(en.x + paraJitter, en.y + aerialLiftY + hop + 0.02, en.z);
              en.sprite.rotation.set(en.isTrainer ? bbTiltX * 0.22 : bbTiltX * 0.45, camYawNow, sleepSway + recoilTilt, 'YXZ');
              if (en.isTrainer) {
                if (showSprite) {
                  en.trainerWalkFrames ??= getNpcWalkSpriteFrames(en.trainerSprite ?? 'youngster');
                  (en.sprite.material as THREE.MeshBasicMaterial).map = sampleHumanWalkFrame(
                    en.trainerWalkFrames,
                    eRelFwd,
                    eRelRight,
                    en.animTime * 6.0,
                    enMoving,
                  );
                }
                en.sprite.scale.set(scHitX, scHitY, 1);
              } else if (en.pmdSheet?.ready) {
                if (showSprite) {
                  const dirIdx = pickPmdDirIndex(eRelFwd, eRelRight);
                  const enAnimT = enMoving || en.isAquatic || en.isAerial ? en.animTime * 1.15 : 0;
                  (en.sprite.material as THREE.MeshBasicMaterial).map = samplePmd8DirFrame(
                    en.pmdSheet,
                    dirIdx,
                    enAnimT,
                  );
                }
                en.sprite.scale.set(scHitX, scHitY, 1);
              } else {
                const useBack = eRelFwd > 0.28 && Boolean(en.backAnimSheet);
                const activeSheet = useBack ? en.backAnimSheet : en.animSheet;
                if (showSprite && activeSheet) {
                  const enAnimT = enMoving || en.isAquatic || en.isAerial ? en.animTime * 1.15 : 0;
                  (en.sprite.material as THREE.MeshBasicMaterial).map = sampleAnimatedFrame(
                    activeSheet,
                    enAnimT,
                  );
                }
                const flipX = useBack ? eRelRight < 0 : eRelRight > 0;
                en.sprite.scale.set(flipX ? -scHitX : scHitX, scHitY, 1);
              }
            }
            if (en.shadow) {
              updateDynamicSpriteShadow3D(en.shadow, en.sprite, {
                worldX: en.x,
                worldY: en.y,
                worldZ: en.z,
                airHeight: Math.max(0, (en.sprite?.position.y ?? en.y) - en.y),
              });
            }
            if (en.auraRing) {
              const pulse = 0.94 + Math.sin(en.animTime * (en.isShiny || en.isAlpha ? 7 : 4)) * 0.1;
              en.auraRing.scale.setScalar(pulse);
              en.auraRing.position.set(en.x, en.y + 0.09, en.z);
            }
            if (en.alphaCrown) {
              en.alphaCrown.group.visible = !en.beingCaptured;
              updateAwakeningCrown3D(en.alphaCrown, sim.elapsed, en.x, en.y + aerialLiftY, en.z, sc, en.id);
            }
            if (en.sanctuaryRingMesh) {
              const ringPulse = 0.985 + Math.sin(en.animTime * 2.4) * 0.022;
              en.sanctuaryRingMesh.scale.set(ringPulse, 1, ringPulse);
              en.sanctuaryRingMesh.position.set(en.x, en.y + 0.09, en.z);
            }
            if (isPeacefulSanctuary && distToPlayer < 36) {
              en.shinyTimer = (en.shinyTimer ?? 0.65) - dt;
              if (en.shinyTimer <= 0) {
                en.shinyTimer = 0.75 + Math.random() * 0.35;
                spawnPixelParticles(
                  en.x + (Math.random() - 0.5) * 1.1,
                  en.y + aerialLiftY + sc * 0.45,
                  en.z + (Math.random() - 0.5) * 1.1,
                  Math.random() < 0.55 ? vfxAtlas.healPlus : vfxAtlas.heartSpark,
                  1,
                  1.1,
                  0.58,
                  2.1,
                  1.8,
                );
              }
            }
            if (!en.isTrainer && dist < 38) {
              const enSpecialVfx = resolveSpecialPokemonVfx3D({
                species: en.species,
                isShiny: en.isShiny,
                skinId: en.regionalSkin,
                quality: en.quality,
                isBoss: en.isBoss,
                bossPhase2: en.bossPhase2,
              });
              if (enSpecialVfx) {
                en.shinyTimer = (en.shinyTimer ?? enSpecialVfx.intervalSec) - dt;
                if (en.shinyTimer <= 0) {
                  en.shinyTimer = enSpecialVfx.intervalSec;
                  const emitY = en.y + aerialLiftY + sc * 0.42;
                  const useSec = Boolean(enSpecialVfx.secondaryParticle) && Math.random() < 0.42;
                  const pKey = useSec ? enSpecialVfx.secondaryParticle! : enSpecialVfx.primaryParticle;
                  spawnPixelParticles(
                    en.x,
                    emitY,
                    en.z,
                    vfxAtlas[pKey],
                    enSpecialVfx.count,
                    enSpecialVfx.spreadSpeed,
                    enSpecialVfx.size,
                    enSpecialVfx.liftSpeed,
                    enSpecialVfx.gravity,
                  );
                }
              }
            }

            // Boss Phase 2 Enrage Trigger (HP <= 50%)!
            if (en.isBoss && !en.bossPhase2 && en.hp <= en.maxHp * 0.5) {
              en.bossPhase2 = true;
              en.speed *= 1.24;
              const bossProf = resolveEnemyCombatProfile3D(en.species, 'adult');
              sound.playCry(getPokemonCryId(en.species, 25));
              spawnAuraColumn3D?.(en.x, en.y, en.z, bossProf.projColorHex, 2.2, 6.4, 0.78);
              spawnShockwaveTorus3D?.(en.x, en.y, en.z, bossProf.projColorHex, 7.6, 0.56);
              spawnVortex3D?.(en.x, en.y, en.z, bossProf.projColorHex, 4.2, 5.4, 0.78, 1);
              spawnVfxLight3D?.(en.x, en.y, en.z, bossProf.projColorHex, 4.2, 22, 0.65);
              if (prefsRef.current.screenShake) shakeRef.current = Math.max(shakeRef.current, 0.48);
              if (prefsRef.current.bossAlerts) {
                showBanner('！守护者进入狂暴二阶段！全属性必杀连段开启！', 3200);
              }
              // Call 2 non-legendary wild reinforcements once
              const minionPool = regionMeta.wildPool.filter((sid: SpeciesId) => SPECIES_CATALOG[sid]?.rarity !== 'SSR');
              const safeMinionPool = minionPool.length > 0 ? minionPool : regionMeta.wildPool;
              for (let ri = 0; ri < 2; ri++) {
                const ra = ri * Math.PI + Math.random();
                const sp = safeMinionPool[Math.floor(Math.random() * safeMinionPool.length)];
                spawnEnemy3D(
                  en.x + Math.cos(ra) * 3.5,
                  en.z + Math.sin(ra) * 3.5,
                  sp,
                  Math.round(80 * diffMeta.enemyHpMult),
                  4.5,
                  Math.round(14 * diffMeta.enemyDmgMult),
                );
              }
            }

            // NPC Trainer Summoning & Defeat Management (Throws 3D Poké Balls instead of firing orbs!)
            if (en.isTrainer) {
              // If player travels far away from an undefeated trainer, cleanly despawn them & their pets so future encounters stay fresh
              if (distToPlayer > 72) {
                for (let pi = sim.enemies.length - 1; pi >= 0; pi--) {
                  const pEn = sim.enemies[pi];
                  if (pEn.ownerTrainerId === en.id) {
                    if (pEn.sprite) scene.remove(pEn.sprite);
                    if (pEn.shadow) { scene.remove(pEn.shadow); disposeDynamicSpriteShadowMesh(pEn.shadow); }
                    if (pEn.auraRing) scene.remove(pEn.auraRing);
                    pEn.hp = 0;
                  }
                }
                if (en.sprite) scene.remove(en.sprite);
                if (en.shadow) { scene.remove(en.shadow); disposeDynamicSpriteShadowMesh(en.shadow); }
                if (en.auraRing) scene.remove(en.auraRing);
                removeEnemyClearZoneRing3D(scene, en);
                en.hp = 0;
                sim.enemies.splice(i, 1);
                continue;
              }
              const activePets = sim.enemies.filter(
                (pEn: Enemy3D) => pEn.ownerTrainerId === en.id && pEn.hp > 0 && !pEn.knockedOut,
              );
              const activePetCount = activePets.length;
              const pendingCount = en.trainerPendingSummons ?? 0;
              const queueLen = en.trainerPartyQueue?.length ?? 0;
              const totalBalls = Math.max(1, en.trainerPartyTotal ?? 1);
              const remainingBalls = Math.min(totalBalls, activePetCount + pendingCount + queueLen);
              // Keep trainer nameplate HP bar visually synced to their remaining Pokémon team!
              if (remainingBalls > 0) {
                const activeHpFrac = activePets.reduce(
                  (sum: number, pEn: Enemy3D) => sum + Math.max(0, pEn.hp) / Math.max(1, pEn.maxHp),
                  0,
                );
                const teamFrac = Math.min(1, (queueLen + pendingCount + activeHpFrac) / totalBalls);
                en.hp = Math.max(1, Math.round(en.maxHp * teamFrac));
              }

              if (en.trainerDefeatedStay) {
                continue;
              }
              if (en.trainerBattleActive && !activeZone && !inTownPeaceZone) {
                if (activePetCount + pendingCount < (en.trainerMaxActive ?? 1) && queueLen > 0) {
                  en.trainerSummonCd = (en.trainerSummonCd ?? 0.35) - dt;
                  if (en.trainerSummonCd <= 0 && distToPlayer < 32) {
                    const nextMember = en.trainerPartyQueue!.shift()!;
                    const throwBaseAng = Math.atan2(sim.pz - en.z, sim.px - en.x);
                    let landX = en.x + Math.cos(throwBaseAng) * 5.2;
                    let landZ = en.z + Math.sin(throwBaseAng) * 5.2;
                    for (let attempt = 0; attempt < 6; attempt++) {
                      const jitter = (attempt === 0 ? 0 : (attempt % 2 === 1 ? 1 : -1) * Math.ceil(attempt / 2) * 0.45) + (Math.random() - 0.5) * 0.25;
                      const candX = en.x + Math.cos(throwBaseAng + jitter) * (4.6 + Math.random() * 1.8);
                      const candZ = en.z + Math.sin(throwBaseAng + jitter) * (4.6 + Math.random() * 1.8);
                      if (getWalkableSurfaceHeight3D(candX, candZ) >= WATER_LEVEL_3D + 0.08) {
                        landX = candX;
                        landZ = candZ;
                        break;
                      }
                    }
                    const landY = getTerrainHeight3D(landX, landZ);
                    en.trainerPendingSummons = pendingCount + 1;
                    en.trainerSummonedCount = (en.trainerSummonedCount ?? 0) + 1;
                    en.trainerSummonCd = 1.05;
                    const petHp = Math.max(120, en.trainerUnitHp ?? Math.round(en.maxHp / totalBalls));
                    const petDmg = Math.max(8, en.trainerUnitDmg ?? en.dmg);
                    spawnTrainerSummonBall3D?.(
                      en.x,
                      en.y + 1.55,
                      en.z,
                      landX,
                      landY,
                      landZ,
                      {
                        trainerId: en.id,
                        trainerName: en.trainerName ?? '训练师',
                        species: nextMember.species,
                        stage: nextMember.stage,
                        hp: petHp,
                        dmg: petDmg,
                        speed: 4.35,
                      },
                      0.5,
                    );
                    const spLabel =
                      SPECIES_CATALOG[nextMember.species].stageNames[nextMember.stage] ??
                      SPECIES_CATALOG[nextMember.species].defaultName;
                    sim.dmgPops.push({
                      id: sim.nextId++,
                      wx: en.x,
                      wy: en.y + 2.45,
                      wz: en.z,
                      text: `去吧！${spLabel}！`,
                      color: '#ffd43b',
                      life: 1.05,
                    });
                    if (en.trainerSummonedCount === 1 && en.trainerSendOutQuote) {
                      showBanner(`🔴 ${en.trainerName}：「${en.trainerSendOutQuote}」派出 ${spLabel}！`, 2800);
                    }
                  }
                } else if (
                  (en.trainerSummonedCount ?? 0) > 0 &&
                  activePetCount === 0 &&
                  pendingCount === 0 &&
                  queueLen === 0
                ) {
                  // Trainer's entire Pokémon squad has been defeated — trainer concedes & drops rewards/badges!
                  en.trainerConceding = true;
                  removeEnemyClearZoneRing3D(scene, en);
                  damageEnemy3D(en, en.hp + 999, '#ffe066');
                  if (en.hp <= 0) {
                    if (en.auraRing) scene.remove(en.auraRing);
                    removeEnemyClearZoneRing3D(scene, en);
                    sim.enemies.splice(i, 1);
                  }
                }
              }
              // NPC Trainers NEVER fire orbs and NEVER melee body-slam the player!
              continue;
            }

            const enemyBurnMult = (en.burnTimer ?? 0) > 0 ? 0.6 : 1.0;
            const enemyCastRate = isAsleep ? 0 : (en.paralyzeTimer ?? 0) > 0 ? 0.35 : 1.0;
            if (en.isBoss && !activeZone && !inTownPeaceZone && !en.lungeState) {
              en.shootCd -= dt * enemyCastRate;
              if (en.shootCd <= 0 && dist < 24) {
                const baseAng = Math.atan2(combatTarget.z - en.z, combatTarget.x - en.x);
                const bossProfile = resolveEnemyCombatProfile3D(en.species, 'adult');
                const bossFrames = vfxAtlas[bossProfile.projFramesKey];
                const bossHex = bossProfile.projColorHex;
                const p2 = Boolean(en.bossPhase2);
                en.attackCount = (en.attackCount ?? 0) + 1;
                const pattern = pickBossPattern3D(bossProfile, en.attackCount, dist, p2);
                en.shootCd = (p2 ? 1.38 : 1.8) * bossProfile.cadenceMult * diffMeta.enemyAttackCdMult;

                if (pattern === 'signature_fan') {
                  // Boss Signature Elemental Fan Salvo (unified with player 3D physical skill VFX + terrain/weather!)
                  emitEnemyUnifiedSkillVfx(en, bossProfile, 'boss_fan', combatTarget.x, combatTarget.y, combatTarget.z);
                  spawnVfxLight3D?.(en.x, en.y, en.z, bossHex, 3.0, 16, 0.32);
                  spawnPixelParticles(en.x, en.y + 1.0, en.z, vfxAtlas[bossProfile.particleKey], 6, 4.8, 0.78, 3.2, 7.0);
                  const count = p2 ? 7 : 5;
                  const spread = p2 ? 0.19 : 0.22;
                  const fanSpd = Math.max(9.6, bossProfile.projSpeed * (p2 ? 1.18 : 1.04));
                  for (let k = 0; k < count; k++) {
                    const a = baseAng + (k - (count - 1) / 2) * spread;
                    spawnSkillProjectile3D({
                      x: en.x,
                      y: en.y + 1.15,
                      z: en.z,
                      vx: Math.cos(a) * fanSpd,
                      vz: Math.sin(a) * fanSpd,
                      spiralRate: bossProfile.projSpiralRate ? bossProfile.projSpiralRate * 0.65 : undefined,
                      dmg: Math.max(4, Math.round(en.dmg * enemyBurnMult)),
                      radius: 0.52,
                      pierce: 1,
                      life: 2.5,
                      colorHex: bossHex,
                      scale: bossProfile.projScale * (p2 ? 1.2 : 1.1),
                      frames: bossFrames,
                      skillId: bossProfile.projSkillId,
                      fromEnemy: true,
                    });
                  }
                } else if (pattern === 'signature_lunge') {
                  // Boss Telegraphed Heavy Charge / Dive / Ram!
                  startEnemyLunge(en, bossProfile, combatTarget.x, combatTarget.z, p2 ? 1.22 : 1.08);
                  en.shootCd = (p2 ? 1.65 : 2.1) * diffMeta.enemyAttackCdMult;
                } else if (pattern === 'telegraph_cluster' && bossProfile.telegraphKind) {
                  // Boss Staggered Elemental Strike Cluster (2 P1 / 3 P2 ground warning reticles!)
                  spawnAuraColumn3D?.(en.x, en.y, en.z, bossHex, 1.4, 4.2, 0.48);
                  const strikeCount = p2 ? 3 : 2;
                  en.extraTelegraphs ??= [];
                  for (let si = 0; si < strikeCount; si++) {
                    const jitterAng = Math.random() * Math.PI * 2;
                    const jitterR = si === 0 ? 0.4 : 2.1 + Math.random() * 1.8;
                    const sx = combatTarget.x + Math.cos(jitterAng) * jitterR;
                    const sz = combatTarget.z + Math.sin(jitterAng) * jitterR;
                    const gyT = getTerrainHeight3D(sx, sz);
                    const baseTgDelay = bossProfile.telegraphDelaySec ?? 0.72;
                    const baseTgRad = bossProfile.telegraphRadius ?? 1.9;
                    const delay = baseTgDelay + si * 0.24;
                    en.extraTelegraphs.push({
                      x: sx,
                      z: sz,
                      timer: delay,
                      dmg: Math.max(5, Math.round(en.dmg * 1.05 * enemyBurnMult)),
                      radius: baseTgRad * 1.15,
                      kind: bossProfile.telegraphKind,
                      colorHex: bossHex,
                    });
                    spawnTelegraphRing3D?.(sx, gyT, sz, baseTgRad * 1.2, delay, bossHex);
                  }
                } else {
                  // Pattern: 360° Signature Elemental Spiral Nova (unified with player 3D physical skill VFX!)
                  emitEnemyUnifiedSkillVfx(en, bossProfile, 'boss_nova', combatTarget.x, combatTarget.y, combatTarget.z);
                  spawnVfxLight3D?.(en.x, en.y, en.z, bossHex, 3.4, 18, 0.38);
                  const count = p2 ? 14 : 10;
                  const offset = (en.attackCount * 0.35) % (Math.PI * 2);
                  const novaSpd = Math.max(8.8, bossProfile.projSpeed * (p2 ? 1.08 : 0.94));
                  for (let k = 0; k < count; k++) {
                    const a = offset + (k * Math.PI * 2) / count;
                    spawnSkillProjectile3D({
                      x: en.x,
                      y: en.y + 1.15,
                      z: en.z,
                      vx: Math.cos(a) * novaSpd,
                      vz: Math.sin(a) * novaSpd,
                      spiralRate: p2
                        ? (en.attackCount % 4 === 0 ? 0.5 : -0.5)
                        : bossProfile.projSpiralRate
                          ? bossProfile.projSpiralRate * 0.55
                          : undefined,
                      dmg: Math.max(4, Math.round(en.dmg * 0.9 * enemyBurnMult)),
                      radius: 0.48,
                      pierce: 1,
                      life: 2.5,
                      colorHex: bossHex,
                      scale: bossProfile.projScale * 1.06,
                      frames: bossFrames,
                      skillId: bossProfile.projSkillId,
                      fromEnemy: true,
                    });
                  }
                }
              }
            } else if (en.aggroed && canFightHere && !en.lungeState && !isPeacefulSanctuary && (en.fleeTimer ?? 0) <= 0) {
              // Authentic Species-Signature Combat! Every Wild, Trainer-Summoned & Street-Duel Pokémon fights using its species traits!
              const prof = resolveEnemyCombatProfile3D(en.species, en.stage);
              en.shootCd -= dt * enemyCastRate;
              if (en.shootCd <= 0 && dist > 1.8 && dist < prof.attackRange) {
                const baseCd =
                  en.isTrainerPet || en.isStreetDuel
                    ? 2.25 + Math.random() * 0.55
                    : en.quality === 'epic'
                      ? 2.35
                      : en.quality === 'elite'
                        ? 2.95
                        : en.quality === 'uncommon'
                          ? 3.55
                          : 4.1 + Math.random() * 1.1;
                en.shootCd = baseCd * prof.cadenceMult * diffMeta.enemyAttackCdMult;
                castPokemonSignatureAttack(en, combatTarget.x, combatTarget.y, combatTarget.z, dist);
              }
            }

            // Melee Contact Check: living squad Pokémon (especially frontline Tanks!) take melee hits FIRST!
            // High-soaring aerial Pokémon overhead (>1.35m above ground), peaceful sanctuary Pokémon & fleeing wild Pokémon do not deal contact damage!
            if (
              canFightHere &&
              !isAsleep &&
              !en.isTrainer &&
              !isPeacefulSanctuary &&
              (en.fleeTimer ?? 0) <= 0 &&
              en.lungeState?.phase !== 'dash' &&
              (en.flyAlt ?? 0) <= 1.35
            ) {
              const effMeleeDmg = Math.max(1, Math.round(en.dmg * enemyBurnMult));
              for (const fl of livingFollowers) {
                if (fl.fainted || fl.invuln > 0) continue;
                const flHitR = fl.role === 'tank' ? 1.05 : 0.72;
                if (Math.hypot(fl.x - en.x, fl.z - en.z) < en.radius + flHitR) {
                  damageFollower3D(fl, effMeleeDmg, false, en);
                  break;
                }
              }
              if (distToPlayer < en.radius + 0.65 && sim.py - groundY < 1.15 && sim.invuln <= 0) {
                const endedNow = damageTrainer3D(effMeleeDmg, 0.3);
                if (endedNow) break;
              }
            }
          }

          // 5B. Real-Time 3D Cinematic Poké Ball Capture Animation (Arc -> Crimson Absorb -> 3 Wobbles -> Golden Starburst!)
          for (let ci = sim.activeCaptures.length - 1; ci >= 0; ci--) {
            const cap = sim.activeCaptures[ci];
            cap.t += dt;
            const en = cap.enemy;
            const gyT = getTerrainHeight3D(cap.targetX, cap.targetZ);
            if (cap.t < 0.46) {
              // Phase 1: High spinning 3D parabolic throw arc
              const u = cap.t / 0.46;
              const bx = cap.startX + (cap.targetX - cap.startX) * u;
              const bz = cap.startZ + (cap.targetZ - cap.startZ) * u;
              const by = cap.startY + (cap.targetY - cap.startY) * u + Math.sin(u * Math.PI) * 3.8;
              cap.ballSprite.position.set(bx, by, bz);
              (cap.ballSprite.material as THREE.SpriteMaterial).rotation -= dt * 16;
              cap.ballShadow.position.set(bx, getTerrainHeight3D(bx, bz) + 0.06, bz);
              if (Math.random() < 0.45) {
                spawnPixelParticles(bx, by - 0.3, bz, vfxAtlas.starGlint, 1, 0.9, 0.55, 0.8, 2.5);
              }
            } else if (cap.t < 0.92) {
              // Phase 2: Crimson digitizing laser absorb flash!
              const u = (cap.t - 0.46) / 0.46;
              if (!cap.absorbed) {
                cap.absorbed = true;
                sound.play('pokeball');
                setCaptureCutscene((prev: any) => (prev ? { ...prev, phase: 'absorb' } : null));
                spawnAuraColumn3D?.(cap.targetX, gyT, cap.targetZ, 0xff3b3b, 1.35, 3.8, 0.5);
                spawnShockwaveTorus3D?.(cap.targetX, gyT, cap.targetZ, 0xff5252, Math.max(3.2, en.worldScale * 1.3), 0.42);
                spawnVfxLight3D?.(cap.targetX, gyT, cap.targetZ, 0xff3b3b, 3.4, 16, 0.46);
                spawnGlowFlash(cap.targetX, gyT, cap.targetZ, 0xff3b3b, Math.max(3.2, en.worldScale * 1.15), 0.48);
                spawnGroundDecalWave(cap.targetX, gyT, cap.targetZ, vfxAtlas.fireBlastDecal, Math.max(2.8, en.worldScale), 0.42);
                spawnPixelParticles(cap.targetX, gyT + 0.8, cap.targetZ, vfxAtlas.starGlint, 8, 4.8, 0.85, 4.0, 5.5);
              }
              const hoverY = gyT + 1.9 + Math.sin(u * Math.PI) * 0.65;
              cap.ballSprite.position.set(cap.targetX, hoverY, cap.targetZ);
              (cap.ballSprite.material as THREE.SpriteMaterial).rotation = Math.sin(u * Math.PI * 3) * 0.25;
              cap.ballShadow.position.set(cap.targetX, gyT + 0.06, cap.targetZ);
              if (en.sprite) {
                const shrink = Math.max(0.05, 1 - u);
                en.sprite.scale.set(en.worldScale * shrink, en.worldScale * shrink, 1);
                en.sprite.position.set(cap.targetX, gyT + u * 1.75, cap.targetZ);
                (en.sprite.material as THREE.MeshBasicMaterial).color.setHex(0xff5252);
              }
            } else if (cap.t < 2.25) {
              // Phase 3: Ball bounces onto grass & performs 3 suspenseful wobbles!
              if (en.sprite) en.sprite.visible = false;
              if (en.shadow) en.shadow.visible = false;
              const u = cap.t - 0.92; // 0..1.33s
              const dropBounce = u < 0.22 ? Math.abs(Math.sin((u / 0.22) * Math.PI)) * 0.75 : 0;
              const wobbleIdx = Math.floor((u - 0.22) / 0.36);
              if (u >= 0.22 && wobbleIdx >= 0 && wobbleIdx < 3 && wobbleIdx >= cap.wobbleClicks) {
                cap.wobbleClicks = wobbleIdx + 1;
                sound.play('pokeball');
                setCaptureCutscene((prev: any) =>
                  prev ? { ...prev, phase: 'wobble', wobbleCount: wobbleIdx + 1 } : null,
                );
                spawnPixelParticles(cap.targetX, gyT + 0.6, cap.targetZ, vfxAtlas.electricSpark, 3, 2.2, 0.55, 2.4, 7.0);
              }
              const wobbleAngle =
                u >= 0.22 && u < 1.28
                  ? Math.sin(((u - 0.22) % 0.36) / 0.36 * Math.PI * 2) * 0.55 * (wobbleIdx % 2 === 0 ? 1 : -1)
                  : 0;
              cap.ballSprite.position.set(cap.targetX, gyT + 0.56 + dropBounce, cap.targetZ);
              (cap.ballSprite.material as THREE.SpriteMaterial).rotation = wobbleAngle;
              cap.ballShadow.position.set(cap.targetX, gyT + 0.06, cap.targetZ);
            } else {
              // Phase 4: Resolution — CLICK! Golden Starburst Catch OR Break-Free!
              if (!cap.resolved) {
                cap.resolved = true;
                (cap.ballSprite.material as THREE.SpriteMaterial).rotation = 0;
                if (cap.willCatch) {
                  setCaptureCutscene((prev: any) => (prev ? { ...prev, phase: 'caught' } : null));
                  sound.play('hatch');
                  window.setTimeout(() => sound.play('levelup'), 220);
                  spawnAuraColumn3D?.(cap.targetX, gyT, cap.targetZ, 0xffe066, 1.65, 5.2, 0.65);
                  spawnShockwaveTorus3D?.(cap.targetX, gyT, cap.targetZ, 0xffd43b, 5.2, 0.5);
                  spawnVfxLight3D?.(cap.targetX, gyT, cap.targetZ, 0xffe066, 3.8, 18, 0.56);
                  spawnGroundDecalWave(cap.targetX, gyT, cap.targetZ, vfxAtlas.healCircleDecal, 4.6, 0.62);
                  spawnGlowFlash(cap.targetX, gyT, cap.targetZ, 0xffe066, 4.4, 0.55);
                  spawnPixelParticles(cap.targetX, gyT + 0.9, cap.targetZ, vfxAtlas.starGlint, 16, 6.2, 1.05, 5.8, 5.5);
                  const catchLv = en.isBoss
                    ? Math.min(32, pet.level + 4)
                    : Math.min(28, Math.max(4, pet.level + (en.quality === 'epic' ? 2 : en.isShiny ? 2 : 0)));
                  const spName = SPECIES_CATALOG[en.species].stageNames[en.stage] ?? SPECIES_CATALOG[en.species].defaultName;
                  const rSkinLabel = en.regionalSkin ? `🏮[${getSkinDef(en.regionalSkin).name}] ` : '';
                  const alphaLabel = en.isAlpha ? '[头目] ' : '';
                  const tagTxt = `${en.isShiny ? '★异色 ' : ''}${alphaLabel}${!en.isShiny && !en.isAlpha ? (rSkinLabel || (MONSTER_QUALITY_META[en.quality].label ? `[${MONSTER_QUALITY_META[en.quality].label}] ` : '')) : ''}`;
                  const caughtSkin: PetSkinId | undefined = en.isShiny ? 'shiny' : en.regionalSkin;
                  onCaptureBoss?.(en.species, catchLv, caughtSkin, en.isAlpha);
                  if (sim.followers.length < maxFollowersRef.current) {
                    addFollowerToRun(en.species, `${en.isShiny ? '★' : ''}${spName}`, en.stage, undefined, caughtSkin, en.isAlpha);
                  }
                  if (en.isBoss) {
                    sim.capturedBoss = { species: en.species, name: spName, level: catchLv };
                  }
                  showBanner(`叮咚！成功收服了 ${tagTxt}${spName} (Lv.${catchLv})！已加入精灵球盒！`, 3800);
                  if (en.sprite) scene.remove(en.sprite);
                  if (en.shadow) { scene.remove(en.shadow); disposeDynamicSpriteShadowMesh(en.shadow); }
                  if (en.auraRing) scene.remove(en.auraRing);
                  if (en.alphaCrown) { disposeAwakeningCrown3D(en.alphaCrown, scene); en.alphaCrown = undefined; }
                  removeEnemyClearZoneRing3D(scene, en);
                  const eIdx = sim.enemies.indexOf(en);
                  if (eIdx !== -1) sim.enemies.splice(eIdx, 1);
                } else {
                  setCaptureCutscene((prev: any) => (prev ? { ...prev, phase: 'escaped' } : null));
                  // Live wild Pokémon broke free — pops back out with burst & chunk of damage!
                  sound.play('hit');
                  spawnShockwaveTorus3D?.(cap.targetX, gyT, cap.targetZ, 0xff6b6b, 3.6, 0.34);
                  spawnVfxLight3D?.(cap.targetX, gyT, cap.targetZ, 0xff6b6b, 2.8, 13, 0.34);
                  spawnGlowFlash(cap.targetX, gyT, cap.targetZ, 0xff6b6b, 3.0, 0.35);
                  en.beingCaptured = false;
                  if (en.alphaCrown) en.alphaCrown.group.visible = true;
                  if (en.sprite) {
                    en.sprite.visible = true;
                    en.sprite.scale.set(en.worldScale, en.worldScale, 1);
                    const baseTint = en.regionalSkin ? getSkinDef(en.regionalSkin).tintHex3D : 0xffffff;
                    (en.sprite.material as THREE.MeshBasicMaterial).color.setHex(baseTint);
                  }
                  if (en.shadow) en.shadow.visible = true;
                  damageEnemy3D(en, Math.round(en.maxHp * 0.28), '#ff922b');
                  showBanner('哎呀！野生宝可梦挣脱了精灵球！先削弱它再投球吧！', 2200);
                }
              }
              if (cap.t >= 3.25) {
                scene.remove(cap.ballSprite, cap.ballShadow);
                sim.activeCaptures.splice(ci, 1);
                setCaptureCutscene(null);
                if (cap.willCatch && en.isBoss && gameMode === 'story' && !endedRef.current) {
                  sim.coins += Math.round(regionMeta.rewardCoins * diffMeta.rewardMult);
                  endedRef.current = true;
                  pausedRef.current = true;
                  setResultSummary(buildResultSummary(true, sim.capturedBoss));
                }
              }
            }
          }

          // 6. Magnetic Loot (plus physical knockback/bounce scatter when hit by nearby skill shockwaves!)
          const effPickupRadius = sim.pickupRadius + (isDevCheatActive('superSpeed') ? 40 : 0);
          for (let i = sim.loots.length - 1; i >= 0; i--) {
            const g = sim.loots[i];
            g.phase += dt * 4;
            if ((g.vx && Math.abs(g.vx) > 0.05) || (g.vz && Math.abs(g.vz) > 0.05) || (g.airY && g.airY > 0.01) || (g.vy && g.vy > 0.01)) {
              g.x += (g.vx ?? 0) * dt;
              g.z += (g.vz ?? 0) * dt;
              const lDrag = Math.exp(-((g.airY ?? 0) > 0.05 ? 1.8 : 5.4) * dt);
              g.vx = (g.vx ?? 0) * lDrag;
              g.vz = (g.vz ?? 0) * lDrag;
              g.airY = (g.airY ?? 0) + (g.vy ?? 0) * dt;
              g.vy = (g.vy ?? 0) - 18.5 * dt;
              if (g.airY <= 0) {
                g.airY = 0;
                g.vy = g.vy < -2.0 ? -g.vy * 0.46 : 0;
              }
            }
            const dx = sim.px - g.x;
            const dz = sim.pz - g.z;
            const dist = Math.hypot(dx, dz) || 1;
            if (dist < effPickupRadius) {
              const pullSpd = isDevCheatActive('superSpeed') ? 32 : 16;
              g.x += (dx / dist) * pullSpd * dt;
              g.z += (dz / dist) * pullSpd * dt;
            }
            g.mesh.position.set(g.x, getTerrainHeight3D(g.x, g.z) + 0.48 + (g.airY ?? 0) + Math.sin(g.phase) * 0.14, g.z);
            g.mesh.rotation.y += dt * 3.5;

            if (dist < 1.1) {
              if (g.kind === 'xp') {
                const xpGain = isDevCheatActive('xpBoost10x') ? g.value * 10 : g.value;
                sim.xp += xpGain;
                if (sim.xp >= sim.xpNeed) {
                  sim.xp -= sim.xpNeed;
                  sim.runLevel += 1;
                  sim.xpNeed = Math.round(sim.xpNeed * 1.48 + 55);
                  spawnAuraColumn3D?.(sim.px, sim.py, sim.pz, 0xffe066, 2.0, 6.0, 0.72);
                  spawnShockwaveTorus3D?.(sim.px, sim.py, sim.pz, 0xffd43b, 6.2, 0.5);
                  spawnVfxLight3D?.(sim.px, sim.py, sim.pz, 0xffe066, 3.8, 20, 0.55);
                  spawnPixelParticles(sim.px, sim.py + 0.8, sim.pz, vfxAtlas.starGlint, 14, 5.8, 0.9, 5.4, 6.0);
                  pausedRef.current = true;
                  sound.play('levelup');
                  setLevelChoices(buildLevelChoices());
                }
              } else if (g.kind === 'coin') {
                sim.coins += g.value;
                sound.play('coin');
              } else if (g.kind === 'berry') {
                sim.hp = Math.min(sim.maxHp, sim.hp + g.value);
                for (const fl of sim.followers) {
                  if (fl.fainted) {
                    fl.reviveTimer = Math.max(0.5, fl.reviveTimer - 3.0);
                  } else {
                    fl.hp = Math.min(fl.maxHp, fl.hp + Math.round(fl.maxHp * 0.22));
                  }
                }
                sound.play('eat');
              } else if (g.kind === 'magnet') {
                for (const o of sim.loots) {
                  if (o.kind === 'xp' || o.kind === 'coin') {
                    o.x = sim.px + (Math.random() - 0.5) * 1.2;
                    o.z = sim.pz + (Math.random() - 0.5) * 1.2;
                  }
                }
                sound.play('happy');
              }
              scene.remove(g.mesh);
              sim.loots.splice(i, 1);
            }
          }

          // 7. HD-2D Pixel-Art & Volumetric 3D VFX Loop (Beams, Domes, Meteors, Pillars, Aura Columns & Clean Material Disposal!)
          const vfxAlphaPref = prefsRef.current.vfxOpacity / 100;
          const flashSafetyMul = prefsRef.current.reduceFlashes ? 0.52 : 1.0;
          const disposeVfxMaterials = (obj: THREE.Object3D) => {
            obj.traverse((child: any) => {
              if (child.material) {
                if (Array.isArray(child.material)) {
                  for (const mat of child.material) mat?.dispose?.();
                } else {
                  child.material.dispose?.();
                }
              }
            });
          };
          for (let i = sim.vfxs.length - 1; i >= 0; i--) {
            const v = sim.vfxs[i];
            v.life -= dt;
            if (v.life <= 0) {
              if (v.kind === 'trainer_summon_ball' && v.summonPayload) {
                const sp = v.summonPayload;
                const landX = v.targetX ?? v.mesh.position.x;
                const landZ = v.targetZ ?? v.mesh.position.z;
                const landY = getTerrainHeight3D(landX, landZ);
                const ownerTr = sp.trainerId >= 0 ? sim.enemies.find((e: Enemy3D) => e.id === sp.trainerId) : undefined;
                if (sp.trainerId >= 0 && ownerTr) {
                  ownerTr.trainerPendingSummons = Math.max(0, (ownerTr.trainerPendingSummons ?? 1) - 1);
                }
                const canSummon = sp.trainerId < 0 || (Boolean(ownerTr) && (ownerTr?.hp ?? 0) > 0 && !ownerTr?.trainerConceding);
                if (canSummon) {
                  spawnGlowFlash(landX, landY, landZ, 0xff6b6b, 3.0, 0.36);
                  spawnShockwaveTorus3D?.(landX, landY + 0.12, landZ, 0xff8787, 3.4, 0.38);
                  spawnPixelParticles(landX, landY + 0.7, landZ, vfxAtlas.starGlint, 10, 5.2, 0.85, 4.0, 8.5);
                  sound.playCry(getPokemonCryId(sp.species, 20));
                  spawnEnemy3D(landX, landZ, sp.species, sp.hp, sp.speed, sp.dmg, {
                    isTrainerPet: true,
                    isStreetDuel: sp.isStreetDuel,
                    ownerTrainerId: sp.trainerId >= 0 ? sp.trainerId : undefined,
                    ownerTrainerName: sp.trainerName,
                    forcedStage: sp.stage,
                    forcedQuality: 'elite',
                  });
                }
              }
              scene.remove(v.mesh);
              disposeVfxMaterials(v.mesh);
              sim.vfxs.splice(i, 1);
            } else {
              const ratio = Math.max(0, v.life / v.maxLife);
              const prog = 1 - ratio;
              if (v.kind === 'trainer_summon_ball') {
                const bx = (v.startX ?? 0) + ((v.targetX ?? 0) - (v.startX ?? 0)) * prog;
                const bz = (v.startZ ?? 0) + ((v.targetZ ?? 0) - (v.startZ ?? 0)) * prog;
                const by =
                  (v.startY ?? 1.5) +
                  ((v.targetY ?? 0.5) - (v.startY ?? 1.5)) * prog +
                  Math.sin(prog * Math.PI) * (v.arcHeight ?? 3.1);
                v.mesh.position.set(bx, by, bz);
                const sMat = (v.mesh as THREE.Sprite).material as THREE.SpriteMaterial;
                if (sMat) sMat.rotation -= dt * 18;
              } else if (v.kind === 'decal_wave') {
                const eased = 1 - Math.pow(1 - prog, 2.2);
                const s = Math.max(0.3, eased * (v.maxRadius ?? 5));
                v.mesh.scale.set(s, s, 1);
                const m = (v.mesh as THREE.Mesh).material as THREE.MeshBasicMaterial;
                m.opacity = ratio * 0.92 * vfxAlphaPref;
              } else if (v.kind === 'glow_flash') {
                const s = (0.55 + prog * 0.7) * (v.maxRadius ?? 2.4);
                v.mesh.scale.set(s, s, 1);
                const m = (v.mesh as THREE.Mesh).material as THREE.MeshBasicMaterial;
                m.opacity = ratio * 0.78 * vfxAlphaPref * flashSafetyMul;
              } else if (v.kind === 'beam_3d') {
                // Punchy ignition swell + organic 3-frame crackling pixel beam + 3 pixel shock-rings surging along shaft!
                const beamWidthEnv = prog < 0.18 ? 0.75 + (prog / 0.18) * 0.65 : Math.max(0.08, (1 - (prog - 0.18) / 0.82) * 1.35);
                v.mesh.scale.set(beamWidthEnv, 1, beamWidthEnv);
                const beamLen = v.baseScale ?? 10;
                const bFrames = v.frames;
                const bTick = Math.floor(prog * 18);
                v.mesh.children.forEach((child, ci) => {
                  const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
                  if (ci < 2) {
                    if (bFrames && bFrames.length > 0) {
                      mat.map = bFrames[(bTick + ci) % bFrames.length];
                    }
                    mat.opacity = (ci === 0 ? 0.82 : 0.96) * Math.min(1, ratio * 1.4) * vfxAlphaPref * flashSafetyMul;
                  } else {
                    const ringIdx = ci - 2;
                    const travel = ((prog * 1.45 + ringIdx * 0.31) % 1.0) - 0.5;
                    child.position.y = travel * beamLen * 0.92;
                    child.rotation.z += dt * (4.5 + ringIdx * 1.5);
                    mat.opacity = 0.88 * Math.min(1, ratio * 1.6) * vfxAlphaPref * flashSafetyMul;
                  }
                });
              } else if (v.kind === 'dome_shield') {
                const openEase = 1 - Math.pow(1 - Math.min(1, prog * 3.2), 2.4);
                const radNow = (v.maxRadius ?? 2.6) * (0.45 + 0.55 * openEase + Math.sin(prog * 14) * 0.025);
                v.mesh.scale.setScalar(radNow);
                v.mesh.rotation.y += dt * 1.25;
                v.mesh.children.forEach((child, ci) => {
                  const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
                  mat.opacity = (ci === 0 ? 0.56 : 0.74) * Math.min(1, ratio * 1.6) * vfxAlphaPref;
                });
              } else if (v.kind === 'aura_column') {
                const riseEase = 1 - Math.pow(1 - Math.min(1, prog * 2.5), 2);
                v.mesh.scale.set(0.85 + prog * 0.32, 0.35 + riseEase * 0.8, 0.85 + prog * 0.32);
                v.mesh.rotation.y += dt * 3.8;
                v.mesh.position.y += dt * 0.45;
                const aFrames = v.frames;
                const aTick = Math.floor(prog * 12);
                v.mesh.children.forEach((child, ci) => {
                  const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
                  if (aFrames && aFrames.length > 0) {
                    mat.map = aFrames[(aTick + ci) % aFrames.length];
                  }
                  mat.opacity = (ci === 0 ? 0.68 : 0.62) * Math.min(1, ratio * 1.5) * vfxAlphaPref * flashSafetyMul;
                });
              } else if (v.kind === 'sky_meteor') {
                // Gravity-accelerated diagonal streak from sky (Group: spinning meteor sprite + glowing re-entry plasma tail!)
                const fallT = prog * prog;
                const mx = (v.startX ?? 0) + ((v.targetX ?? 0) - (v.startX ?? 0)) * fallT;
                const my = (v.startY ?? 10) + ((v.targetY ?? 0) - (v.startY ?? 10)) * fallT;
                const mz = (v.startZ ?? 0) + ((v.targetZ ?? 0) - (v.startZ ?? 0)) * fallT;
                v.mesh.position.set(mx, my, mz);
                const gScale = 0.78 + prog * 0.38;
                v.mesh.scale.setScalar(gScale);
                const spCore = v.mesh.children[0] as THREE.Sprite | undefined;
                if (spCore && spCore.isSprite) {
                  const sMat = spCore.material as THREE.SpriteMaterial;
                  sMat.rotation += dt * 13;
                  if (v.frames && v.frames.length > 0) {
                    const fIdx = Math.floor(prog * v.frames.length * 3) % v.frames.length;
                    sMat.map = v.frames[fIdx];
                  }
                  sMat.opacity = vfxAlphaPref;
                }
                const mtTick = Math.floor(prog * 22);
                for (let ci = 1; ci < v.mesh.children.length; ci++) {
                  const tMat = (v.mesh.children[ci] as THREE.Mesh).material as THREE.MeshBasicMaterial;
                  if (tMat) {
                    if (vfxAtlas.pixelCometTails.length > 0) {
                      tMat.map = vfxAtlas.pixelCometTails[(mtTick + ci) % vfxAtlas.pixelCometTails.length];
                    }
                    tMat.opacity = (ci === 1 ? 0.82 : 0.94) * (0.65 + prog * 0.35) * vfxAlphaPref * flashSafetyMul;
                  }
                }
                if (Math.random() < 0.65) {
                  spawnPixelParticles(mx, my, mz, vfxAtlas.emberPuff, 1, 1.4, 0.58, 0.8, 3.0);
                }
              } else if (v.kind === 'ground_pillar') {
                // Violent upward rock/ice eruption -> brief hold -> crisp retract!
                const eruptY =
                  prog < 0.25
                    ? 0.08 + (prog / 0.25) * 1.18
                    : prog < 0.65
                      ? 1.26 - ((prog - 0.25) / 0.4) * 0.14
                      : Math.max(0.05, 1.12 * (1 - (prog - 0.65) / 0.35));
                v.mesh.scale.set(1, eruptY, 1);
                v.mesh.children.forEach((child, ci) => {
                  const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
                  mat.opacity = (ci === 0 ? 0.92 : 0.72) * Math.min(1, ratio * 2.2) * vfxAlphaPref;
                });
              } else if (v.kind === 'slash_arc_3d') {
                // Rapid 110° anime crescent sword/claw whip-sweep!
                const sweepEase = 1 - Math.pow(1 - prog, 2.4);
                const radNow = (v.maxRadius ?? 1.85) * (0.72 + sweepEase * 0.45);
                v.mesh.scale.setScalar(radNow);
                v.mesh.rotation.y += dt * 9.5 * (v.spinSign ?? 1);
                v.mesh.children.forEach((child, ci) => {
                  const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
                  mat.opacity = (ci === 0 ? 0.9 : 0.96) * Math.min(1, ratio * 1.8) * vfxAlphaPref * flashSafetyMul;
                });
              } else if (v.kind === 'chain_arc_3d') {
                // Crackling multi-segment organic pixel lightning flickering across 3 hand-jagged bolt variants!
                const flicker = Math.sin(prog * 38) > -0.35 ? 1.0 : 0.48;
                const lFrames = v.frames;
                const lTick = Math.floor(prog * 22);
                v.mesh.children.forEach((child, ci) => {
                  const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
                  if (lFrames && lFrames.length > 0) {
                    mat.map = lFrames[(lTick + ci) % lFrames.length];
                  }
                  mat.opacity = (ci % 2 === 0 ? 0.9 : 0.98) * ratio * flicker * vfxAlphaPref * flashSafetyMul;
                });
              } else if (v.kind === 'shockwave_3d') {
                // Rapid volumetric 3D torus shockwave sweeping outward above the terrain!
                const ease = 1 - Math.pow(1 - prog, 2.3);
                const rNow = 0.55 + ease * ((v.maxRadius ?? 5.4) - 0.55);
                v.mesh.scale.set(rNow, Math.max(0.28, 1.0 - prog * 0.65), rNow);
                v.mesh.children.forEach((child, ci) => {
                  const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
                  mat.opacity = (ci === 0 ? 0.82 : 0.9) * Math.pow(ratio, 1.35) * vfxAlphaPref * flashSafetyMul;
                });
              } else if (v.kind === 'vortex_3d') {
                // 3-tier spiraling cyclone rotating at staggered speeds while surging upward!
                const ease = 1 - Math.pow(1 - prog, 1.9);
                const rNow = (v.maxRadius ?? 3.2) * (0.42 + ease * 0.68);
                v.mesh.scale.set(rNow, 0.65 + ease * 0.58, rNow);
                const spinDir = v.spinSign ?? 1;
                v.mesh.children.forEach((child, ci) => {
                  child.rotation.z += dt * (7.5 + ci * 2.8) * spinDir * (ci === 1 ? -1 : 1);
                  const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
                  mat.opacity = (ci === 1 ? 0.78 : 0.66) * Math.sin(Math.min(1, prog * 1.15) * Math.PI) * vfxAlphaPref;
                });
              } else if (v.kind === 'drain_orb') {
                // Curving 3D life-siphon orb flowing smoothly from hit target back to the caster!
                const sp = v.mesh as THREE.Sprite;
                const liveOwner = v.followOwnerId
                  ? sim.followers.find((fl: ActiveFollower) => fl.id === v.followOwnerId && !fl.fainted)
                  : undefined;
                const tx = liveOwner ? liveOwner.x : (v.targetX ?? v.startX ?? 0);
                const ty = liveOwner ? liveOwner.y + 0.95 : (v.targetY ?? (v.startY ?? 1));
                const tz = liveOwner ? liveOwner.z : (v.targetZ ?? v.startZ ?? 0);
                const sx = v.startX ?? tx;
                const sy = v.startY ?? ty;
                const sz = v.startZ ?? tz;
                const u = prog * prog * (3 - 2 * prog); // smoothstep acceleration into caster
                const arc = Math.sin(prog * Math.PI);
                sp.position.set(
                  sx + (tx - sx) * u + (v.vx ?? 0) * arc * 0.45,
                  sy + (ty - sy) * u + arc * (v.arcHeight ?? 1.6),
                  sz + (tz - sz) * u + (v.vz ?? 0) * arc * 0.45,
                );
                const s = (v.baseScale ?? 0.68) * (0.7 + arc * 0.55);
                sp.scale.set(s, s, 1);
                (sp.material as THREE.SpriteMaterial).opacity = Math.min(1, ratio * 2.2) * vfxAlphaPref;
                if (v.life <= dt * 1.2 && liveOwner) {
                  spawnPixelParticles(liveOwner.x, liveOwner.y + 0.7, liveOwner.z, vfxAtlas.healPlus, 1, 1.4, 0.46, 2.6, 3.8);
                }
              } else if (v.kind === 'hazard_pool_3d') {
                // Pulsing lingering elemental aftermath pool + periodic rising ambient motes!
                const pulse = 0.94 + Math.sin(prog * 14) * 0.06;
                const scPool = (v.maxRadius ?? 3.2) * 1.4 * pulse;
                v.mesh.scale.setScalar(scPool);
                const fadeIn = Math.min(1, prog * 8);
                const fadeOut = Math.min(1, ratio * 2.8);
                ((v.mesh as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity =
                  0.46 * fadeIn * fadeOut * vfxAlphaPref;
                if (v.particleTex) {
                  v.tickAccum = (v.tickAccum ?? 0.28) - dt;
                  if (v.tickAccum <= 0) {
                    v.tickAccum = 0.34;
                    const rr = (v.maxRadius ?? 3.0) * 0.62 * Math.sqrt(Math.random());
                    const aa = Math.random() * Math.PI * 2;
                    spawnPixelParticles(
                      v.mesh.position.x + Math.cos(aa) * rr,
                      v.mesh.position.y + 0.15,
                      v.mesh.position.z + Math.sin(aa) * rr,
                      v.particleTex,
                      1,
                      0.7,
                      0.52,
                      2.0,
                      2.2,
                    );
                  }
                }
              } else if (v.kind === 'cast_halo_3d') {
                // Snappy muzzle focus halo expanding & flashing in front of heavy beams/orbs!
                const ease = 1 - Math.pow(1 - prog, 2.5);
                v.mesh.scale.setScalar((v.maxRadius ?? 1.15) * (0.45 + ease * 0.95));
                v.mesh.children.forEach((child, ci) => {
                  const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
                  mat.opacity = (ci === 0 ? 0.85 : 0.95) * Math.pow(ratio, 1.2) * vfxAlphaPref * flashSafetyMul;
                });
              } else if (v.kind === 'afterimage_3d') {
                // Fading element-tinted pixel speed ghost trail!
                const sp = v.mesh as THREE.Sprite;
                const s = (v.baseScale ?? 1.6) * (0.94 + prog * 0.14);
                sp.scale.set(s, s, 1);
                (sp.material as THREE.SpriteMaterial).opacity = 0.56 * Math.pow(ratio, 1.35) * vfxAlphaPref;
              } else if (v.kind === 'crit_star_3d') {
                // Snappy twin-blade 3D anime critical hit starburst X-flash!
                const scStar = 0.65 + Math.sin(Math.min(1, prog * 1.4) * Math.PI) * 0.85;
                v.mesh.scale.setScalar(scStar);
                v.mesh.rotation.y = camYawNow;
                v.mesh.children.forEach((child, ci) => {
                  const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
                  mat.opacity = (ci % 2 === 0 ? 0.9 : 0.98) * Math.pow(ratio, 1.1) * vfxAlphaPref * flashSafetyMul;
                });
              } else if (v.kind === 'telegraph_ring_3d') {
                // Converging danger reticle: outer ring pulses warning, inner ring fills toward outer edge!
                const maxR = v.maxRadius ?? 1.85;
                const outer = v.mesh.children[0] as THREE.Mesh | undefined;
                const inner = v.mesh.children[1] as THREE.Mesh | undefined;
                if (outer) {
                  const pulse = 1 + Math.sin(prog * 22) * 0.04;
                  outer.scale.setScalar(maxR * pulse);
                  (outer.material as THREE.MeshBasicMaterial).opacity = (0.72 + prog * 0.25) * vfxAlphaPref;
                }
                if (inner) {
                  inner.scale.setScalar(maxR * (0.18 + prog * 0.82));
                  const iMat = inner.material as THREE.MeshBasicMaterial;
                  const isEnemyDanger = v.colorHex === 0xff5924;
                  iMat.color.setHex(
                    isEnemyDanger
                      ? prog > 0.72
                        ? 0xff3b3b
                        : 0xffe066
                      : prog > 0.78
                        ? 0xffffff
                        : (v.colorHex ?? 0xffe066),
                  );
                  iMat.opacity = (0.55 + prog * 0.42) * vfxAlphaPref;
                }
              } else if (v.kind === 'support_link_3d') {
                // Shimmering glowing pixel healer/support tether arc!
                const env = Math.sin(Math.min(1, prog) * Math.PI);
                const sFrames = v.frames;
                const sTick = Math.floor(prog * 14);
                v.mesh.children.forEach((child, ci) => {
                  const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
                  if (sFrames && sFrames.length > 0) {
                    mat.map = sFrames[(sTick + ci) % sFrames.length];
                  }
                  mat.opacity = (ci % 2 === 0 ? 0.78 : 0.92) * env * vfxAlphaPref;
                });
              } else if (v.kind === 'ko_pop_3d') {
                // 5 Distinct Anime / GBA-Style Defeat Exit Animations!
                const sp = v.mesh as THREE.Sprite;
                const mat = sp.material as THREE.SpriteMaterial;
                const baseSc = v.baseScale ?? 1.8;
                const style = v.koStyle ?? 'dizzy_bounce';
                const spinDir = v.spinSign ?? 1;
                const accentHex = v.koAccentHex ?? v.colorHex ?? 0xffe066;

                if (style === 'launch_tumble') {
                  // Parabolic knockback launch + tumbling spin + elastic ground bounce + star pop!
                  sp.position.x += (v.vx ?? 0) * dt;
                  sp.position.y += (v.vy ?? 0) * dt;
                  sp.position.z += (v.vz ?? 0) * dt;
                  v.vy = (v.vy ?? 0) - (v.gravity ?? 22.5) * dt;
                  const floorY = v.koFloorY ?? getTerrainHeight3D(sp.position.x, sp.position.z) + baseSc * 0.35;
                  if (sp.position.y < floorY && (v.vy ?? 0) < 0) {
                    sp.position.y = floorY;
                    v.vy = -(v.vy ?? 0) * 0.44;
                    v.vx = (v.vx ?? 0) * 0.62;
                    v.vz = (v.vz ?? 0) * 0.62;
                    if (!v.koBounceDone) {
                      v.koBounceDone = true;
                      spawnPixelParticles(
                        sp.position.x,
                        floorY - baseSc * 0.2,
                        sp.position.z,
                        v.particleTex ?? vfxAtlas.koPuff,
                        4,
                        3.2,
                        0.48,
                        2.6,
                        8.5,
                      );
                    }
                  }
                  const fadeSc = baseSc * (prog < 0.72 ? 1.0 - prog * 0.25 : Math.max(0.08, (1 - prog) * 2.9));
                  sp.scale.set(fadeSc, fadeSc, 1);
                  mat.rotation += dt * 11.5 * spinDir;
                  mat.color.setHex(prog < 0.14 ? accentHex : 0xffffff);
                  mat.opacity = Math.min(1, ratio * 2.4) * vfxAlphaPref;
                  if (!v.koPeakBurstDone && prog >= 0.84) {
                    v.koPeakBurstDone = true;
                    spawnPixelParticles(sp.position.x, sp.position.y, sp.position.z, vfxAtlas.starGlint, 4, 3.0, 0.5, 3.0, 5.5);
                  }
                } else if (style === 'team_rocket_blast') {
                  // Iconic Pokémon skyward blasting-off spiral + twinkling star flash at the peak!
                  sp.position.x += (v.vx ?? 0) * dt;
                  sp.position.y += (v.vy ?? 0) * dt;
                  sp.position.z += (v.vz ?? 0) * dt;
                  v.vy = (v.vy ?? 0) - (v.gravity ?? 4.2) * dt;
                  const shrink = Math.max(0.05, Math.pow(Math.max(0, 1 - prog), 1.35));
                  sp.scale.set(baseSc * shrink, baseSc * shrink, 1);
                  mat.rotation += dt * 16.5 * spinDir;
                  mat.color.setHex(prog > 0.7 ? 0xffe066 : 0xffffff);
                  mat.opacity = Math.min(1, ratio * 3.0) * vfxAlphaPref;
                  v.tickAccum = (v.tickAccum ?? 0.05) - dt;
                  if (v.tickAccum <= 0 && prog < 0.78) {
                    v.tickAccum = 0.085;
                    spawnPixelParticles(
                      sp.position.x,
                      sp.position.y,
                      sp.position.z,
                      v.particleTex ?? vfxAtlas.starGlint,
                      1,
                      1.4,
                      0.38,
                      1.2,
                      3.5,
                    );
                  }
                  if (!v.koPeakBurstDone && prog >= 0.8) {
                    v.koPeakBurstDone = true;
                    spawnCritStar3D?.(sp.position.x, sp.position.y, sp.position.z, 0xffe066, Math.max(1.8, baseSc * 0.85), 0.34);
                    spawnPixelParticles(sp.position.x, sp.position.y, sp.position.z, vfxAtlas.starGlint, 5, 3.2, 0.52, 2.2, 4.0);
                  }
                } else if (style === 'shock_jolt_pop') {
                  // Electric jolt / Glacial freeze comedic tremble -> sudden elemental shatter pop!
                  const sx0 = v.startX ?? sp.position.x;
                  const sy0 = v.startY ?? sp.position.y;
                  const sz0 = v.startZ ?? sp.position.z;
                  if (prog < 0.42) {
                    const jitter = Math.sin(prog * 95) * 0.22;
                    sp.position.set(sx0 + jitter, sy0 + Math.abs(jitter) * 0.45, sz0 - jitter * 0.7);
                    const pulse = 1 + Math.sin(prog * 60) * 0.08;
                    sp.scale.set(baseSc * pulse, baseSc * (2 - pulse), 1);
                    mat.color.setHex(Math.floor(prog * 34) % 2 === 0 ? accentHex : v.colorHex ?? 0x66d9e8);
                    mat.rotation = Math.sin(prog * 75) * 0.14;
                    mat.opacity = 0.98 * vfxAlphaPref;
                  } else {
                    if (!v.koPeakBurstDone) {
                      v.koPeakBurstDone = true;
                      spawnPixelParticles(
                        sx0,
                        sy0,
                        sz0,
                        v.particleTex ?? vfxAtlas.electricSpark,
                        7,
                        5.2,
                        0.68,
                        4.2,
                        9.5,
                      );
                      spawnGlowFlash(sx0, sy0 - baseSc * 0.3, sz0, v.colorHex ?? 0xffd43b, baseSc * 1.15, 0.24);
                    }
                    const p2 = (prog - 0.42) / 0.58;
                    const popSc = baseSc * (1.28 - p2 * 1.2);
                    sp.position.set(sx0, sy0 + p2 * 0.9, sz0);
                    sp.scale.set(Math.max(0.06, popSc), Math.max(0.06, popSc), 1);
                    mat.color.setHex(accentHex);
                    mat.opacity = Math.max(0, (1 - p2) * 1.15) * vfxAlphaPref;
                  }
                } else if (style === 'elemental_dissolve') {
                  // Glowing upward spectral / elemental aura stretch & particle dissolution!
                  sp.position.x += (v.vx ?? 0) * dt;
                  sp.position.y += (v.vy ?? 3.2) * dt;
                  sp.position.z += (v.vz ?? 0) * dt;
                  const stretchX = Math.max(0.12, 1.0 - prog * 0.78);
                  const stretchY = 1.0 + prog * 0.65;
                  sp.scale.set(baseSc * stretchX, baseSc * stretchY, 1);
                  mat.rotation = Math.sin(prog * Math.PI * 2.5) * 0.16 * spinDir;
                  mat.color.setHex(prog < 0.25 ? 0xffffff : (v.colorHex ?? 0x9775fa));
                  mat.opacity = Math.pow(Math.max(0, ratio), 1.15) * vfxAlphaPref;
                  v.tickAccum = (v.tickAccum ?? 0.06) - dt;
                  if (v.tickAccum <= 0 && prog < 0.85) {
                    v.tickAccum = 0.08;
                    spawnPixelParticles(
                      sp.position.x,
                      sp.position.y,
                      sp.position.z,
                      v.particleTex ?? vfxAtlas.starGlint,
                      2,
                      2.0,
                      0.55,
                      2.8,
                      2.5,
                    );
                  }
                } else {
                  // 'dizzy_bounce': Classic playful GBA/PMD rubbery double hop + dizzy wobble + pop!
                  sp.position.x += (v.vx ?? 0) * dt;
                  sp.position.z += (v.vz ?? 0) * dt;
                  const hopWave = Math.abs(Math.sin(prog * Math.PI * 2.0));
                  const hopHeight = (1.15 * (1 - prog * 0.35)) * hopWave;
                  sp.position.y = (v.startY ?? sp.position.y) + hopHeight;
                  const squash = hopWave < 0.18 ? 1.2 : 0.94;
                  const shrink = prog < 0.72 ? 1.0 : Math.max(0.06, (1 - prog) / 0.28);
                  sp.scale.set(baseSc * squash * shrink, baseSc * (2 - squash) * shrink, 1);
                  mat.rotation = Math.sin(prog * Math.PI * 4.5) * 0.42 * spinDir;
                  mat.color.setHex(prog > 0.78 ? accentHex : 0xffffff);
                  mat.opacity = Math.min(1, ratio * 2.6) * vfxAlphaPref;
                  if (!v.koPeakBurstDone && prog >= 0.84) {
                    v.koPeakBurstDone = true;
                    spawnPixelParticles(sp.position.x, sp.position.y, sp.position.z, vfxAtlas.starGlint, 4, 2.8, 0.5, 3.0, 5.5);
                  }
                }
              } else if (v.kind === 'orbit_blades_3d') {
                // Iconic Pokémon Swords Dance / Dragon Dance orbiting ascending energy blades!
                const ease = 1 - Math.pow(1 - prog, 2.0);
                v.mesh.rotation.y += dt * (8.5 + prog * 4.5);
                v.mesh.position.y = (v.startY ?? v.mesh.position.y) + ease * 1.45;
                const radScale = 0.72 + Math.sin(Math.min(1, prog * 1.25) * Math.PI) * 0.42;
                v.mesh.scale.set(radScale, 0.8 + ease * 0.35, radScale);
                const bladeOpacity = Math.sin(Math.min(1, prog * 1.05) * Math.PI) * vfxAlphaPref * flashSafetyMul;
                v.mesh.traverse((child: any) => {
                  if (child.isMesh && child.material) {
                    (child.material as THREE.MeshBasicMaterial).opacity = Math.min(0.95, bladeOpacity * 1.15);
                  }
                });
              } else if (v.kind === 'ice_cage_3d') {
                // Translucent glacial crystal cage tracking chilled enemy & shattering on expiry!
                const liveEn = v.followEnemyId !== undefined
                  ? sim.enemies.find((e: Enemy3D) => e.id === v.followEnemyId && e.hp > 0 && !e.knockedOut)
                  : undefined;
                if (liveEn) {
                  v.mesh.position.set(liveEn.x, liveEn.y + 0.04, liveEn.z);
                } else {
                  v.life = Math.min(v.life, dt * 0.5);
                }
                const eruptY = prog < 0.12 ? 0.1 + (prog / 0.12) * 0.98 : 1.0 + Math.sin(prog * 18) * 0.03;
                v.mesh.scale.set(1, eruptY, 1);
                v.mesh.rotation.y += dt * 0.45;
                v.mesh.children.forEach((child, ci) => {
                  const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
                  mat.opacity = (ci % 2 === 0 ? 0.58 : 0.72) * Math.min(1, ratio * 2.4) * vfxAlphaPref;
                });
                if (v.life <= dt * 1.2) {
                  spawnPixelParticles(v.mesh.position.x, v.mesh.position.y + 0.85, v.mesh.position.z, vfxAtlas.iceShard, 5, 4.6, 0.68, 3.2, 10.0);
                }
              } else if (v.kind === 'status_ring_3d') {
                // Counter-rotating tightening 3D rune rings wrapping afflicted/debuffed enemies!
                const liveEn = v.followEnemyId !== undefined
                  ? sim.enemies.find((e: Enemy3D) => e.id === v.followEnemyId && e.hp > 0 && !e.knockedOut)
                  : undefined;
                if (liveEn) {
                  v.mesh.position.set(liveEn.x, liveEn.y + liveEn.worldScale * 0.46, liveEn.z);
                }
                const tightScale = 1.38 - prog * 0.56;
                v.mesh.scale.setScalar(Math.max(0.75, tightScale));
                v.mesh.children.forEach((child, ci) => {
                  child.rotation.z += dt * (ci === 0 ? 5.6 : -6.8);
                  const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
                  mat.opacity = (ci === 0 ? 0.85 : 0.72) * Math.sin(Math.min(1, prog * 1.05) * Math.PI) * vfxAlphaPref;
                });
              } else if (v.kind === 'charge_sphere_3d') {
                // Iconic anime muzzle charge-sphere swelling rapidly then imploding sharply right into the beam blast!
                const liveOwner = v.followOwnerId
                  ? sim.followers.find((fl: ActiveFollower) => fl.id === v.followOwnerId && !fl.fainted)
                  : undefined;
                if (liveOwner) {
                  v.mesh.position.set(liveOwner.x + (v.vx ?? 0), liveOwner.y + 1.05, liveOwner.z + (v.vz ?? 0));
                }
                const maxR = v.maxRadius ?? 0.72;
                const env = prog < 0.72 ? 0.35 + (prog / 0.72) * 0.85 : Math.max(0.1, 1.2 * (1 - (prog - 0.72) / 0.28));
                v.mesh.scale.setScalar(maxR * env);
                v.mesh.rotation.z += dt * 16;
                const cFrames = v.frames;
                const cTick = Math.floor(prog * 20);
                v.mesh.children.forEach((child, ci) => {
                  const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
                  if (ci < 2 && cFrames && cFrames.length > 0) {
                    mat.map = cFrames[(cTick + ci) % cFrames.length];
                  }
                  if (ci === 2) {
                    const ringShrink = Math.max(0.45, 1.75 - prog * 1.25);
                    child.scale.setScalar(ringShrink);
                  }
                  mat.opacity = (ci === 1 ? 0.98 : 0.86) * vfxAlphaPref * flashSafetyMul;
                });
              } else if (v.kind === 'field_zone_3d') {
                // Wide 3D Elemental Terrain / Weather / Room Field Ring + gently rising ambient motes!
                const fadeIn = Math.min(1, prog * 5.0);
                const fadeOut = Math.min(1, ratio * 3.0);
                const pulse = 0.96 + Math.sin(prog * 12) * 0.04;
                v.mesh.scale.set(pulse, 1, pulse);
                const innerRing = v.mesh.children[1];
                if (innerRing) innerRing.rotation.z += dt * 1.65;
                v.mesh.children.forEach((child, ci) => {
                  const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
                  mat.opacity = (ci === 0 ? 0.56 : 0.36) * fadeIn * fadeOut * vfxAlphaPref;
                });
                if (v.particleTex) {
                  v.tickAccum = (v.tickAccum ?? 0.2) - dt;
                  if (v.tickAccum <= 0) {
                    v.tickAccum = 0.24;
                    const rr = (v.maxRadius ?? 8.0) * 0.85 * Math.sqrt(Math.random());
                    const aa = Math.random() * Math.PI * 2;
                    spawnPixelParticles(
                      v.mesh.position.x + Math.cos(aa) * rr,
                      v.mesh.position.y + 0.2,
                      v.mesh.position.z + Math.sin(aa) * rr,
                      v.particleTex,
                      1,
                      0.9,
                      0.56,
                      2.6,
                      1.8,
                    );
                  }
                }
              } else if (v.kind === 'lightning') {
                const sp = v.mesh as THREE.Sprite;
                if (v.frames && v.frames.length > 0) {
                  const fIdx = Math.min(v.frames.length - 1, Math.floor(prog * v.frames.length * 2) % v.frames.length);
                  (sp.material as THREE.SpriteMaterial).map = v.frames[fIdx];
                }
                (sp.material as THREE.SpriteMaterial).opacity = (ratio > 0.25 ? 1 : ratio * 4) * vfxAlphaPref * flashSafetyMul;
              } else if (v.kind === 'sprite_burst') {
                const sp = v.mesh as THREE.Sprite;
                if (v.vy) sp.position.y += v.vy * dt;
                if (v.frames && v.frames.length > 0) {
                  const fIdx = Math.min(v.frames.length - 1, Math.floor(prog * v.frames.length));
                  (sp.material as THREE.SpriteMaterial).map = v.frames[fIdx];
                }
                const s = (v.baseScale ?? 1.8) * (0.85 + prog * 0.4);
                sp.scale.set(s, s, 1);
                (sp.material as THREE.SpriteMaterial).opacity = (ratio > 0.2 ? 1 : ratio * 5) * vfxAlphaPref;
              } else if (v.kind === 'particle') {
                const sp = v.mesh as THREE.Sprite;
                sp.position.x += (v.vx ?? 0) * dt;
                sp.position.y += (v.vy ?? 0) * dt;
                sp.position.z += (v.vz ?? 0) * dt;
                v.vy = (v.vy ?? 0) - (v.gravity ?? 10) * dt;
                // Elastic 1-bounce terrain collision so embers, sparks, ice shards & droplets skitter on the ground!
                const floorY = v.targetY;
                if (floorY !== undefined && sp.position.y < floorY && (v.vy ?? 0) < 0) {
                  sp.position.y = floorY;
                  v.vy = -(v.vy ?? 0) * 0.42;
                  v.vx = (v.vx ?? 0) * 0.65;
                  v.vz = (v.vz ?? 0) * 0.65;
                }
                const s = (v.baseScale ?? 0.7) * Math.max(0.25, ratio);
                sp.scale.set(s, s, 1);
                const camDist = sp.position.distanceTo(camera.position);
                const nearFade = camDist < 6 ? Math.max(0, (camDist - 3.5) / 2.5) : 1;
                (sp.material as THREE.SpriteMaterial).opacity = Math.min(1, ratio * 1.4) * nearFade * vfxAlphaPref;
              }
            }
          }

          for (let i = sim.dmgPops.length - 1; i >= 0; i--) {
            sim.dmgPops[i].life -= dt;
            sim.dmgPops[i].wy += dt * 1.6;
            if (sim.dmgPops[i].life <= 0) sim.dmgPops.splice(i, 1);
          }

}
