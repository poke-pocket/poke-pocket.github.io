import type { FacingDir } from '../../data/overworldTiles';
import { createClearZoneBoundaryRing3D, removeEnemyClearZoneRing3D, type ArenaSharedCtx, type Enemy3D } from './arenaTypesAndProps';
import * as THREE from 'three';
import { sampleHumanWalkFrame } from '../../data/worldTextures3D';
import { LAKE_BASINS_3D, WATER_LEVEL_3D, getTerrainHeight3D, getWalkableSurfaceHeight3D } from '../../data/survivorsTactics';
import { SPECIES_CATALOG, getPokemonCryId } from '../../data/catalog';
import {
  DUEL_CLEAR_ZONE_RADIUS_3D,
  SANCTUARY_AURA_RADIUS_3D,
  findClearZoneDispelTargets3D,
  getSanctuaryLines3D,
  getVillainDefeatedDialogues3D,
  getVillainSlackingDialogues3D,
} from '../../data/sanctuaryPokemon3D';
import { disposeDynamicSpriteShadowMesh } from '../../world3d/dynamicSpriteShadow3D';
import {
  TRAVEL_MEAL_BUFFS,
  type TravelMealBuffId,
} from '../../data/buffAndStatus3D';
import { getActiveGeoTerrainOrigin, worldToGeo } from '../../data/geoTerrain3D';
import type { SpeciesId } from '../../types/pet';
import { orientDoorSwingAwayFromActor, updateProximityAutoDoors3D } from '../../utils/architecturalBuildings3D';
import { isInsideBuildingInterior, resolveTownWallCollisions, type EnterableBuildingInterior, type ProceduralTownInstance, type TownInteractPoint, type TownStrollingCitizen } from '../../utils/townBuilder3D';
import { getHeldHotelKeycard, setHeldHotelKeycard } from '../../world3d/townTypes';
import { sound } from '../../utils/sound';
import { saveWorldCheckpoint } from '../../utils/worldCheckpoint';
import { buildInteractActionsForTarget, pushWorldSpeechBubble, type LiveWorldBubble } from './ArenaTownSocialAndBusOverlay';
import { entranceFacingRelative } from './arenaNpcFacing3D';
import { updateDynamicSpriteShadow3D } from '../../world3d/dynamicSpriteShadow3D';
import { TOWN_NIGHT_UNIFORM } from '../../world3d/townAssetLoader';
import { syncVehicleDrivers3D, VEHICLE_DRIVER_CONFIGS } from '../../world3d/vehicleDrivers3D';
import {
  FACILITY_ACTION_LINES,
  SPECIAL_SERVICE_COACH_TIPS,
  SPECIAL_SERVICE_FORTUNES,
  SPECIAL_SERVICE_PHOTOS,
  SPECIAL_SERVICE_SNACKS,
  pickIndoorWelcomeGreeting,
  pickNpcAskDirectionLine,
  pickNpcBattleLine,
  pickNpcChatLine,
  pickRandomFacilityLine,
  pickSoloMusing,
  pickStreetPairBanter,
  type DialogueWorldContext,
  type IndoorFacilityKind,
} from '../../data/npcDialogues3D';
import { stepWalkerInteraction } from '../../world3d/walkerInteraction';
import { pickPmdDirIndex, samplePmd8DirFrame } from '../../data/pmdSprites3D';

const NPC_CHAT_GIFTED = new Set<string>();
const NPC_CHAT_TURN_MAP = new Map<string, number>();
const NPC_SPECIAL_COOLDOWN_MAP = new Map<string, number>();

/* eslint-disable @typescript-eslint/no-explicit-any */
export function stepArenaTownAndWorldNodes3D(rawCtx: Record<string, any>) {
  const {
    activeTownIdRef,
    applyLiveSolarAtmosphere,
    autoNavTargetsRef,
    bbTiltX,
    camFwdX,
    camFwdZ,
    camRightX,
    camRightZ,
    camYawNow,
    damageEnemy3D,
    dt,
    executeInteractActionRef,
    groundY,
    heroFrames,
    interactionDismissalsRef,
    interactOptionIdxRef,
    lastEnteredInteriorIdRef,
    liveWeatherRef,
    mLen,
    metaBonusesRef,
    metaRef,
    mountRuntime,
    mountShadow,
    mountSprite,
    mountSpriteMat,
    now,
    npcSocialTimerRef,
    onHealParty,
    onUpdateMeta,
    persistState,
    playerShadow,
    playerSprite,
    playerSpriteMat,
    prefsRef,
    proceduralTowns,
    scene,
    setActiveBusStopModal,
    setAskQuickNavOpen,
    setInRunTownShopOpen,
    setWorldMapOpen,
    showBanner,
    sim,
    spawnGroundDecalWave,
    spawnPixelParticles,
    spawnShockwaveTorus3D,
    startStreetDuelRef,
    surfingNow,
    teleportIntraCityBusRef,
    triggerBattleActionRef,
    triggerInteractRef,
    updateWorldAround,
    vfxAtlas,
    windClock,
    worldBubblesRef,
    worldInteractNodes,
  } = rawCtx as ArenaSharedCtx;

  void windClock;

  // Stream & re-center the 288m heightfield terrain & water sheets dynamically around the player so ground NEVER ends past ±144m!
  updateWorldAround(sim.px, sim.pz);

  const liveGeo = worldToGeo(sim.px, sim.pz);
  const tourCoords = metaRef.current.worldTour?.homeCoords;
  applyLiveSolarAtmosphere(
    liveGeo?.lat ?? tourCoords?.lat ?? 31.23,
    liveGeo?.lng ?? tourCoords?.lng ?? 121.47,
    sim.px,
    sim.py,
    sim.pz,
    dt,
    Date.now(),
  );

  if (now - persistState.lastAt > 1000) {
    persistState.lastAt = now;
    const geoOrg = getActiveGeoTerrainOrigin();
    saveWorldCheckpoint({
      mode: geoOrg ? 'geo' : 'procedural',
      cityId: geoOrg?.startCityId ?? 'shanghai',
      cityName: geoOrg?.startCityName,
      lat: liveGeo?.lat,
      lng: liveGeo?.lng,
      x: sim.px,
      z: sim.pz,
      facingAngle: sim.facingAngle,
      updatedAt: Date.now(),
    });
  }

  let closestTownPoint: TownInteractPoint | null = null;
  let closestTownDist = 999;
  let activeTownNow: ProceduralTownInstance | null = null;
  let activeInteriorNow: EnterableBuildingInterior | null = null;
  const nearPlayerWalkers: { walker: TownStrollingCitizen; wyWorld: number }[] = [];

  for (const town of proceduralTowns) {
    town.updateRoadKit?.(sim.px,sim.pz);
    if (town.trainGroup && town.trainBaseX !== undefined) {
      town.trainGroup.position.x = town.trainBaseX + Math.sin(windClock * 0.28) * 6.5;
    }
    if (town.animatedParts) {
      for (const sp of town.animatedParts.spinners) {
        sp.rotation.y = windClock * 1.1;
      }
      for (const ft of town.animatedParts.fountains) {
        ft.scale.y = 0.85 + Math.sin(windClock * 5.2) * 0.22;
      }
      for (const bb of town.animatedParts.billboards) {
        bb.rotation.set(bbTiltX, camYawNow, 0, 'YXZ');
      }
      for (const v of town.animatedParts.vehicles) {
        v.coord += v.dir * v.speed * dt;
        if (v.dir > 0 && v.coord > v.maxCoord) v.coord = v.minCoord;
        else if (v.dir < 0 && v.coord < v.minCoord) v.coord = v.maxCoord;
        if (v.axis === 'z') {
          v.group.position.x = v.laneOffset;
          v.group.position.z = v.coord;
        } else {
          v.group.position.x = v.coord;
          v.group.position.z = v.laneOffset;
        }
        const wy = getWalkableSurfaceHeight3D(town.centerX + v.group.position.x, town.centerZ + v.group.position.z);
        v.group.position.y = wy - town.group.position.y + 0.02;
      }

      for (const w of town.animatedParts.walkers) {
        const prevWx = w.worldX ?? town.centerX + w.cx;
        const prevWz = w.worldZ ?? town.centerZ + w.cz;
        const distPlayerToWalker = Math.hypot(prevWx - sim.px, prevWz - sim.pz);
        const walkerHeightDifference = Math.abs(town.group.position.y + w.baseY - sim.py);
        const { dismissed, isTalkingProximity, isPaused } = stepWalkerInteraction(w, interactionDismissalsRef.current, distPlayerToWalker, walkerHeightDifference, dt);
        let wxLocal: number;
        let wzLocal: number;
        let wDirX: number;
        let wDirZ: number;
        if (
          w.mode === 'sidewalk_patrol' &&
          w.x1 !== undefined &&
          w.z1 !== undefined &&
          w.x2 !== undefined &&
          w.z2 !== undefined
        ) {
          const t = 0.5 + 0.5 * Math.sin(w.angle);
          wxLocal = w.x1 + (w.x2 - w.x1) * t;
          wzLocal = w.z1 + (w.z2 - w.z1) * t;
          const dirSign = Math.cos(w.angle) * w.speed >= 0 ? 1 : -1;
          const segDx = w.x2 - w.x1;
          const segDz = w.z2 - w.z1;
          const segLen = Math.hypot(segDx, segDz) || 1;
          wDirX = (segDx / segLen) * dirSign;
          wDirZ = (segDz / segLen) * dirSign;
        } else {
          wxLocal = w.cx + Math.cos(w.angle) * w.radius;
          wzLocal = w.cz + Math.sin(w.angle) * w.radius;
          const sgn = w.speed >= 0 ? 1 : -1;
          wDirX = -Math.sin(w.angle) * sgn;
          wDirZ = Math.cos(w.angle) * sgn;
        }
        w.worldX = town.centerX + wxLocal;
        w.worldZ = town.centerZ + wzLocal;
        const wyWorld = getWalkableSurfaceHeight3D(w.worldX, w.worldZ, town.group.position.y+w.mesh.position.y) + 0.06;
        const wy = wyWorld - town.group.position.y;

        // Keep any active overhead speech bubble locked onto this walking NPC's live 3D head position!
        const liveBubbles = worldBubblesRef?.current;
        if (liveBubbles && liveBubbles.length > 0) {
          for (let bi = 0; bi < liveBubbles.length; bi++) {
            const lb = liveBubbles[bi];
            if (lb.speakerId === w.id) {
              lb.wx = w.worldX;
              lb.wy = wyWorld + 2.65;
              lb.wz = w.worldZ;
            }
          }
        }

        if (!dismissed && distPlayerToWalker < 28) {
          nearPlayerWalkers.push({ walker: w, wyWorld });
        }

        if (isTalkingProximity) {
          const toPx = sim.px - w.worldX;
          const toPz = sim.pz - w.worldZ;
          const toLen = Math.hypot(toPx, toPz) || 1;
          wDirX = toPx / toLen;
          wDirZ = toPz / toLen;
          const dNow = Math.hypot(w.worldX - sim.px, w.worldZ - sim.pz);
          if (dNow < closestTownDist) {
            closestTownDist = dNow;
            closestTownPoint = {
              id: w.id,
              townName: town.name,
              kind: 'npc_chat',
              label: `💬 ${w.npcProfile.name}`,
              hint: '沟通 / 询问指路 / 切磋对战',
              npcProfile: w.npcProfile,
              x: w.worldX,
              y: wyWorld,
              z: w.worldZ,
              radius: 3.25,
            };
          }
        }
        const wRelFwd = wDirX * camFwdX + wDirZ * camFwdZ;
        const wRelRight = wDirX * camRightX + wDirZ * camRightZ;
        if (w.walkFrames) {
          (w.mesh.material as THREE.MeshBasicMaterial).map = sampleHumanWalkFrame(
            w.walkFrames,
            wRelFwd,
            wRelRight,
            w.phase,
            !isPaused && Math.abs(w.speed) > 0.005,
          );
        }
        w.mesh.position.set(wxLocal, wy, wzLocal);
        w.mesh.rotation.set(bbTiltX * 0.22, camYawNow, 0, 'YXZ');
        if (distPlayerToWalker < 125) {
          updateDynamicSpriteShadow3D(w.shadow, w.mesh, {
            worldX: w.worldX,
            worldY: wyWorld,
            worldZ: w.worldZ,
            localX: wxLocal,
            localY: wy,
            localZ: wzLocal,
            width: 2.45 * 0.86,
            height: 2.45,
          });
        } else {
          w.shadow.visible = false;
        }
      }
    }

    const distToTown = Math.hypot(sim.px - town.centerX, sim.pz - town.centerZ);
    const collisionRadius = town.collisionRadius ?? Math.max(town.safeRadius + 60, 740);
    if (distToTown < town.safeRadius) {
      activeTownNow = town;
    }
    if (distToTown < collisionRadius) {
      const pPos = { x: sim.px, z: sim.pz };
      resolveTownWallCollisions(pPos, 0.88, town.colliders, sim.py);
      sim.px = pPos.x;
      sim.pz = pPos.z;
      const postColFloorY = getWalkableSurfaceHeight3D(sim.px, sim.pz, sim.py);
      if (!surfingNow && sim.vy <= 0 && Math.abs(postColFloorY - sim.py) < 0.85) {
        sim.py = postColFloorY;
      }

      const doorActors: { x: number; y: number; z: number }[] = [{ x: sim.px, y: sim.py, z: sim.pz }];
      if (sim.followers[0]) {
        doorActors.push({ x: sim.followers[0].x, y: sim.followers[0].y, z: sim.followers[0].z });
      }
      updateProximityAutoDoors3D(town.autoDoors, doorActors, dt);

      for (const bInt of town.interiors) {
        const inside = isInsideBuildingInterior(sim.px, sim.pz, bInt);
        if (inside) activeInteriorNow = bInt;
        bInt.exteriorGroup.visible = true;
        bInt.interiorGroup.visible = true;
        for (let ni = 0; ni < bInt.npcSprites.length; ni++) {
          const npc = bInt.npcSprites[ni];
          npc.rotation.set(bbTiltX * 0.22, camYawNow - bInt.rotY, 0, 'YXZ');
          if (npc.userData?.walkFrames) {
            if (ni > 0 && !npc.userData.stationary) {
              if (npc.userData.baseX === undefined) {
                npc.userData.baseX = npc.position.x;
                npc.userData.baseZ = npc.position.z;
              }
              const sAng = windClock * 0.95 + ni * 2.1;
              const paceAmp = (npc.userData.paceAmp as number | undefined) ?? 1.45;
              const offsetX = Math.sin(sAng) * paceAmp;
              const velSign = Math.cos(sAng) >= 0 ? 1 : -1;
              npc.position.x = (npc.userData.baseX as number) + offsetX;
              const wDirX = Math.cos(bInt.rotY) * velSign;
              const wDirZ = -Math.sin(bInt.rotY) * velSign;
              const nRelFwd = wDirX * camFwdX + wDirZ * camFwdZ;
              const nRelRight = wDirX * camRightX + wDirZ * camRightZ;
              (npc.material as THREE.MeshBasicMaterial).map = sampleHumanWalkFrame(
                npc.userData.walkFrames as Record<string, THREE.CanvasTexture>,
                nRelFwd,
                nRelRight,
                windClock * 5.8 + ni,
                true,
              );
            } else {
              // The entrance is local +Z. Transform that direction to world
              // space before selecting the camera-relative sprite frame.
              const [relativeForward,relativeRight]=entranceFacingRelative(bInt.rotY,camFwdX,camFwdZ,camRightX,camRightZ);
              (npc.material as THREE.MeshBasicMaterial).map = sampleHumanWalkFrame(
                npc.userData.walkFrames as Record<string, THREE.CanvasTexture>,
                relativeForward,
                relativeRight,
                windClock * 1.5,
                false,
              );
            }
          }
        }
      }

      for (const en of sim.enemies) {
        if (en.hp <= 0) continue;
        const ePos = { x: en.x, z: en.z };
        resolveTownWallCollisions(ePos, en.radius + 0.5, town.colliders);
        en.x = ePos.x;
        en.z = ePos.z;
        if (!en.isBoss && !en.isStreetDuel && Math.hypot(en.x - town.centerX, en.z - town.centerZ) < town.safeRadius + 0.5) {
          // Gently keep unaggroed wild Pokémon outside the central plaza without snapping aggroed boundary watchers off instantaneously
          if (!en.safeZoneReaction) {
            const outAng = Math.atan2(en.z - town.centerZ, en.x - town.centerX);
            en.x = town.centerX + Math.cos(outAng) * (town.safeRadius + 0.6);
            en.z = town.centerZ + Math.sin(outAng) * (town.safeRadius + 0.6);
          }
        }
      }
      for (const pt of town.interactPoints) {
        const d = Math.hypot(pt.x - sim.px, pt.z - sim.pz);
        const heightDifference = pt.y === undefined ? 0 : Math.abs(sim.py - pt.y);
        if (interactionDismissalsRef.current.isDismissed(pt.id, d < pt.radius + 1 && heightDifference < 3.25)) continue;
        if (pt.y !== undefined && Math.abs(sim.py - pt.y) > 2.25) continue;
        if (d < pt.radius && d < closestTownDist) {
          closestTownDist = d;
          closestTownPoint = pt;
        }
      }
    }
  }

  // ==================== LIVING WORLD BUBBLES A: SHOPKEEPER DOORWAY WELCOME GREETING ====================
  const bubblesList: LiveWorldBubble[] = worldBubblesRef?.current ?? [];
  const dialogueCtx: DialogueWorldContext = {
    nightGlow: TOWN_NIGHT_UNIFORM.value,
    weatherKind: liveWeatherRef?.current?.kind,
    townName: activeTownNow?.name,
  };
  const curIntId = activeInteriorNow?.id ?? null;
  if (lastEnteredInteriorIdRef && curIntId !== lastEnteredInteriorIdRef.current) {
    lastEnteredInteriorIdRef.current = curIntId;
    if (activeInteriorNow && activeInteriorNow.npcSprites.length > 0) {
      const hostMesh = activeInteriorNow.npcSprites[0];
      const cosR = Math.cos(activeInteriorNow.rotY);
      const sinR = Math.sin(activeInteriorNow.rotY);
      const hostWx = activeInteriorNow.cx + hostMesh.position.x * cosR + hostMesh.position.z * sinR;
      const hostWz = activeInteriorNow.cz - hostMesh.position.x * sinR + hostMesh.position.z * cosR;
      const hostWy = activeInteriorNow.baseY + hostMesh.position.y + 2.75;

      const greetKind: IndoorFacilityKind =
        activeInteriorNow.kind === 'pokemon_center' ||
        activeInteriorNow.kind === 'restaurant' ||
        activeInteriorNow.kind === 'poke_mart' ||
        activeInteriorNow.kind === 'hotel'
          ? activeInteriorNow.kind
          : 'house';
      const greetSpec = pickIndoorWelcomeGreeting(greetKind, TOWN_NIGHT_UNIFORM.value);

      pushWorldSpeechBubble(bubblesList, {
        speakerId: `greet_${activeInteriorNow.id}`,
        speakerName: greetSpec.name,
        emote: greetSpec.emote,
        text: greetSpec.text,
        wx: hostWx,
        wy: hostWy,
        wz: hostWz,
      });
    }
  }

  // ==================== LIVING WORLD BUBBLES B: SPONTANEOUS NPC-TO-NPC STREET BANTER & EMOTES ====================
  if (npcSocialTimerRef && !activeInteriorNow) {
    npcSocialTimerRef.current -= dt;
    if (npcSocialTimerRef.current <= 0) {
      npcSocialTimerRef.current = 4.6 + Math.random() * 3.2;
      let paired = false;
      for (let i = 0; i < nearPlayerWalkers.length && !paired; i++) {
        for (let j = i + 1; j < nearPlayerWalkers.length; j++) {
          const a = nearPlayerWalkers[i];
          const b = nearPlayerWalkers[j];
          const ax = a.walker.worldX ?? 0;
          const az = a.walker.worldZ ?? 0;
          const bx = b.walker.worldX ?? 0;
          const bz = b.walker.worldZ ?? 0;
          const dPair = Math.hypot(ax - bx, az - bz);
          if (dPair > 1.6 && dPair < 6.4) {
            a.walker.pauseTimer = 3.8;
            b.walker.pauseTimer = 4.2;
            const script = pickStreetPairBanter(a.walker.npcProfile, b.walker.npcProfile, dialogueCtx);
            pushWorldSpeechBubble(bubblesList, {
              speakerId: a.walker.id,
              speakerName: a.walker.npcProfile.name.split(' ')[0],
              emote: script[0].emote,
              text: script[0].text,
              wx: ax,
              wy: a.wyWorld + 2.65,
              wz: az,
            });
            pushWorldSpeechBubble(bubblesList, {
              speakerId: b.walker.id,
              speakerName: b.walker.npcProfile.name.split(' ')[0],
              emote: script[1].emote,
              text: script[1].text,
              wx: bx,
              wy: b.wyWorld + 2.65,
              wz: bz,
              delayMs: 1350,
            });
            paired = true;
            break;
          }
        }
      }
      if (!paired && nearPlayerWalkers.length > 0 && Math.random() < 0.65) {
        const solo = nearPlayerWalkers[Math.floor(Math.random() * nearPlayerWalkers.length)];
        const m = pickSoloMusing(solo.walker.npcProfile, dialogueCtx);
        pushWorldSpeechBubble(bubblesList, {
          speakerId: solo.walker.id,
          speakerName: solo.walker.npcProfile.name.split(' ')[0],
          emote: m.emote,
          text: m.text,
          wx: solo.walker.worldX ?? sim.px,
          wy: solo.wyWorld + 2.65,
          wz: solo.walker.worldZ ?? sim.pz,
        });
      }
    }
  }

  const inTownPeaceZone = Boolean(activeTownNow && (prefsRef.current.townPeaceMode ?? true));
  if ((activeTownNow?.id ?? null) !== activeTownIdRef.current) {
    const prevTown = activeTownIdRef.current;
    activeTownIdRef.current = activeTownNow?.id ?? null;
    if (activeTownNow && (prefsRef.current.townPeaceMode ?? true)) {
      showBanner(
        `🏘️ 进入「${activeTownNow.name}」和平区 · 随从已暂收球中，仅领队同行（全员停火）`,
        3000,
      );
    } else if (prevTown && !activeTownNow) {
      showBanner('🌿 已离开城镇 · 全队随从展开出战阵型！', 2200);
    }
  }

  let closestNode: any = null;
  let closestNodeDist = 4.1;
  for (const node of worldInteractNodes.values()) {
    const nd = Math.hypot(node.x - sim.px, node.z - sim.pz);
    const dismissed = interactionDismissalsRef.current.isDismissed(node.id, nd < 5.1);
    const st = (node.mesh.userData.shakeTimer as number | undefined) ?? 0;
    if (st > 0) node.mesh.userData.shakeTimer = Math.max(0, st - dt * 2.8);
    if (node.cooldown > 0) {
      node.cooldown = Math.max(0, node.cooldown - dt);
      if (node.cooldown <= 0) {
        node.hp = node.maxHp;
        if (node.kind === 'berry_tree' && node.extraMesh) {
          node.extraMesh.visible = true;
        } else {
          node.mesh.visible = true;
          if (node.kind === 'ore_rock' || node.kind === 'road_supply' || node.kind === 'signpost') {
            node.mesh.scale.set(
              node.baseScaleX,
              node.baseScaleY,
              node.baseScaleZ ?? node.baseScaleX,
            );
          } else {
            node.mesh.scale.set(node.baseScaleX, node.baseScaleY, 1);
          }
        }
      }
      continue;
    }
    if (!dismissed && nd < closestNodeDist) {
      closestNodeDist = nd;
      closestNode = node;
    }
  }

  // Also detect nearby Peaceful Sanctuary Pokémon, Friendly Wild Trainers, Slacking Villains & Defeated Villains via the exact universal `Tab + E` pipeline!
  for (const en of sim.enemies as Enemy3D[]) {
    if (en.hp <= 0 || en.knockedOut || en.beingCaptured) continue;
    const isDefeatedVillain = Boolean(en.isTrainer && en.trainerDefeatedStay);
    if (!isDefeatedVillain && en.trainerConceding) continue;
    const isRescuedWild = Boolean(en.isRescueTarget && en.rescueSaved);
    const isPeacefulSanctuary = Boolean(en.isSanctuaryFriendly && !en.sanctuaryHostile);
    const isPeacefulFriendlyTrainer = Boolean(
      en.isTrainer && en.trainerFaction === 'friendly' && !en.trainerBattleActive,
    );
    const isSlackingVillain = Boolean(
      en.isTrainer &&
        en.trainerFaction === 'rocket' &&
        en.trainerMood === 'slacking' &&
        !en.trainerBattleActive &&
        !en.trainerDefeatedStay,
    );
    if (!isRescuedWild && !isPeacefulSanctuary && !isPeacefulFriendlyTrainer && !isSlackingVillain && !isDefeatedVillain) continue;
    const ed = Math.hypot(en.x - sim.px, en.z - sim.pz);
    const nodeId = isRescuedWild
      ? `rescued_${en.id}`
      : isPeacefulSanctuary
        ? `sanctuary_${en.id}`
        : isDefeatedVillain
          ? `defeated_villain_${en.id}`
          : isSlackingVillain
            ? `slacking_villain_${en.id}`
            : `wild_trainer_${en.id}`;
    const dismissed = interactionDismissalsRef.current.isDismissed(nodeId, ed < 5.6);
    if (!dismissed && ed < Math.min(4.9, closestNodeDist + 0.8)) {
      closestNodeDist = ed;
      if (isRescuedWild) {
        const spName = SPECIES_CATALOG[en.species]?.stageNames[en.stage] ?? SPECIES_CATALOG[en.species]?.defaultName ?? en.species;
        closestNode = {
          id: nodeId,
          kind: 'rescued_pokemon',
          enemy: en,
          x: en.x,
          y: en.y,
          z: en.z,
          cooldown: 0,
          hp: 1,
          maxHp: 1,
          label: spName,
          icon: '/sprites/items/friend-ball.png',
        };
      } else if (isPeacefulSanctuary) {
        const spName = SPECIES_CATALOG[en.species]?.stageNames[en.stage] ?? SPECIES_CATALOG[en.species]?.defaultName ?? en.species;
        closestNode = {
          id: nodeId,
          kind: 'sanctuary_pokemon',
          enemy: en,
          x: en.x,
          y: en.y,
          z: en.z,
          cooldown: 0,
          hp: 1,
          maxHp: 1,
          label: spName,
          interacted: Boolean(en.sanctuaryInteracted),
          icon: '/sprites/items/soothe-bell.png',
        };
      } else if (isDefeatedVillain) {
        closestNode = {
          id: nodeId,
          kind: 'defeated_villain_trainer',
          enemy: en,
          x: en.x,
          y: en.y,
          z: en.z,
          cooldown: 0,
          hp: 1,
          maxHp: 1,
          label: en.trainerName ?? '战败反派',
          interacted: Boolean(en.trainerDefeatedInteracted),
          icon: '/sprites/items/amulet-coin.png',
        };
      } else if (isSlackingVillain) {
        closestNode = {
          id: nodeId,
          kind: 'slacking_villain_trainer',
          enemy: en,
          x: en.x,
          y: en.y,
          z: en.z,
          cooldown: 0,
          hp: 1,
          maxHp: 1,
          label: en.trainerName ?? '摸鱼队员',
          squadCount: en.trainerPartyTotal ?? en.trainerPartyQueue?.length ?? 3,
          interacted: Boolean(en.trainerInteracted),
          icon: '/sprites/items/soothe-bell.png',
        };
      } else {
        closestNode = {
          id: nodeId,
          kind: 'friendly_wild_trainer',
          enemy: en,
          x: en.x,
          y: en.y,
          z: en.z,
          cooldown: 0,
          hp: 1,
          maxHp: 1,
          label: en.trainerName ?? '野外训练家',
          squadCount: en.trainerPartyTotal ?? en.trainerPartyQueue?.length ?? 2,
          interacted: Boolean(en.trainerInteracted),
          icon: '/sprites/items/vs-seeker.png',
        };
      }
    }
  }

  // ==================== MULTI-OPTION BESIDE-CHARACTER ACTION DISPATCHER (`Tab` + `E` / Click) ====================
  const runActionAtIndex = (overrideIdx?: number) => {
    const { actions } = buildInteractActionsForTarget(closestTownPoint, closestNode);
    if (actions.length === 0) return;
    const rawIdx = overrideIdx !== undefined ? overrideIdx : (interactOptionIdxRef?.current ?? 0);
    const chosen = actions[((rawIdx % actions.length) + actions.length) % actions.length];

    if (closestTownPoint) {
      const tp = closestTownPoint;
      const bubbleY = (tp.y ?? sim.py) + 2.75;
      const shortSpeaker = (tp.npcProfile?.name ?? tp.label.replace(/^[^\s]+\s*/, '')).split('·')[0].trim();

      if (chosen.id === 'heal') {
        sim.hp = sim.maxHp;
        sim.healCharges = Math.max(sim.healCharges, 4);
        for (const fl of sim.followers) {
          fl.burnTimer = 0;
          fl.poisonTimer = 0;
          fl.paralyzeTimer = 0;
          fl.sleepTimer = 0;
        }
        onHealParty();
        sound.play('levelup');
        spawnPixelParticles(sim.px, sim.py + 1.2, sim.pz, vfxAtlas.starGlint, 16, 3.6, 0.85, 5.2, 6.2);
        pushWorldSpeechBubble(bubblesList, {
          speakerId: tp.id,
          speakerName: '乔伊小姐',
          emote: 'heart',
          text: pickRandomFacilityLine(FACILITY_ACTION_LINES.heal),
          wx: tp.x,
          wy: bubbleY,
          wz: tp.z,
          isPlayerDialog: true,
        });
        return;
      }
      if (chosen.id === 'dine') {
        sim.hp = Math.min(sim.maxHp, sim.hp + Math.round(sim.maxHp * 0.45));
        sim.boostTimer = Math.max(sim.boostTimer, 28);
        const mealPool: TravelMealBuffId[] = ['spicy_curry', 'lucky_dessert', 'herb_tea'];
        const chosenMealId = mealPool[Math.floor(Math.random() * mealPool.length)];
        const mealDef = TRAVEL_MEAL_BUFFS[chosenMealId];
        sim.mealBuff = { id: chosenMealId, timer: mealDef.durationSec, regenAccum: 0 };
        sound.play('happy');
        showBanner(`🍽️ 享用了招牌套餐！获得 5 分钟旅途料理 Buff：${mealDef.label}（${mealDef.desc}）！`, 3400);
        pushWorldSpeechBubble(bubblesList, {
          speakerId: tp.id,
          speakerName: '树果饭店店员',
          emote: 'music',
          text: pickRandomFacilityLine(FACILITY_ACTION_LINES.dine),
          wx: tp.x,
          wy: bubbleY,
          wz: tp.z,
          isPlayerDialog: true,
        });
        return;
      }
      if (chosen.id === 'shop') {
        if (document.pointerLockElement) {
          try { document.exitPointerLock(); } catch {}
        }
        sound.play('confirm');
        pushWorldSpeechBubble(bubblesList, {
          speakerId: tp.id,
          speakerName: '百货收银员',
          emote: 'sparkle',
          text: pickRandomFacilityLine(FACILITY_ACTION_LINES.shop),
          wx: tp.x,
          wy: bubbleY,
          wz: tp.z,
          isPlayerDialog: true,
        });
        setInRunTownShopOpen(true);
        return;
      }
      if (chosen.id === 'hotel_checkin' && tp.hotelId) {
        const curCard = getHeldHotelKeycard(tp.hotelId);
        const rooms = ['201', '202', '203'];
        const nextRoom = curCard ? rooms[(rooms.indexOf(curCard) + 1) % rooms.length] : '201';
        if (!curCard) {
          const roomFee = 60;
          const paidCoins = sim.coins >= roomFee;
          if (paidCoins) {
            sim.coins -= roomFee;
          }
          setHeldHotelKeycard(tp.hotelId, nextRoom);
          sound.play('coin');
          showBanner(
            paidCoins
              ? `🪪 已支付 ¥${roomFee} 办理入住，获得【${nextRoom} 号豪华客房房卡】！`
              : `🪪 联盟新人礼遇免房费，获得【${nextRoom} 号豪华客房房卡】！`,
            3200,
          );
          pushWorldSpeechBubble(bubblesList, {
            speakerId: tp.id,
            speakerName: '大堂总管',
            emote: 'sparkle',
            text: pickRandomFacilityLine(FACILITY_ACTION_LINES.hotelCheckin(nextRoom)),
            wx: tp.x,
            wy: bubbleY,
            wz: tp.z,
            isPlayerDialog: true,
          });
        } else {
          setHeldHotelKeycard(tp.hotelId, nextRoom);
          sound.play('confirm');
          showBanner(`🪪 已为您免费调换至【${nextRoom} 号豪华客房房卡】！`, 2600);
          pushWorldSpeechBubble(bubblesList, {
            speakerId: tp.id,
            speakerName: '大堂总管',
            emote: 'happy',
            text: pickRandomFacilityLine(FACILITY_ACTION_LINES.hotelSwap(nextRoom)),
            wx: tp.x,
            wy: bubbleY,
            wz: tp.z,
            isPlayerDialog: true,
          });
        }
        return;
      }
      if (chosen.id === 'hotel_checkout' && tp.hotelId) {
        const prevCard = getHeldHotelKeycard(tp.hotelId);
        setHeldHotelKeycard(tp.hotelId, null);
        for (const t of proceduralTowns) {
          for (const d of t.autoDoors) {
            if (d.hotelId === tp.hotelId) d.isOpen = false;
          }
        }
        sound.play('cancel');
        showBanner(`🔑 已归还【${prevCard ?? '客房'}】房卡并完成退房！`, 2400);
        pushWorldSpeechBubble(bubblesList, {
          speakerId: tp.id,
          speakerName: '大堂总管',
          emote: 'heart',
          text: pickRandomFacilityLine(FACILITY_ACTION_LINES.hotelCheckout),
          wx: tp.x,
          wy: bubbleY,
          wz: tp.z,
          isPlayerDialog: true,
        });
        return;
      }
      if (chosen.id === 'door_inspect' && tp.doorRef) {
        const d = tp.doorRef;
        sound.play('cursor');
        const heldCard = getHeldHotelKeycard(d.hotelId);
        const statusSuffix =
          d.mode === 'hotel_keycard'
            ? heldCard === d.roomNumber
              ? `您持有匹配的【${heldCard} 房卡】，可随时刷卡开门！`
              : heldCard
                ? `您当前持有的是【${heldCard} 房卡】，与这间房号不匹配。`
                : '您尚未持有房卡，需先到一楼前台办理入住。'
            : d.isOpen
              ? '当前门处于敞开状态。'
              : d.mechanism === 'sliding' ? '当前门处于关闭状态，可按 E 滑动打开。' : '当前门处于关闭状态，可按 E 手动推开。';
        pushWorldSpeechBubble(bubblesList, {
          speakerId: tp.id,
          speakerName: d.label?.replace(/^[🔒🚪]\s*/, '') ?? '门禁检查',
          emote: 'question',
          text: `${d.inspectNote ?? '一扇结实的体素门。'}${statusSuffix}`,
          wx: tp.x,
          wy: (tp.y ?? sim.py) + 2.35,
          wz: tp.z,
          isPlayerDialog: true,
        });
        return;
      }
      if (chosen.id === 'door_toggle' && tp.doorRef) {
        const d = tp.doorRef;
        if (d.mode === 'hotel_keycard' && !d.isOpen) {
          const heldCard = getHeldHotelKeycard(d.hotelId);
          if (!heldCard) {
            sound.play('error');
            showBanner('🔒 客房门已锁！请先前往一楼前台办理入住领取房卡！', 2800);
            pushWorldSpeechBubble(bubblesList, {
              speakerId: tp.id,
              speakerName: `${d.roomNumber ?? ''} 电子门禁`,
              emote: 'exclaim',
              text: `嘀——门禁红灯闪烁！${d.roomNumber ?? ''} 号豪华客房已上锁，请先到一楼前台总管处领取房卡后再来刷卡进入！`,
              wx: tp.x,
              wy: (tp.y ?? sim.py) + 2.35,
              wz: tp.z,
              isPlayerDialog: true,
            });
            return;
          }
          if (heldCard !== d.roomNumber) {
            sound.play('error');
            showBanner(`🔒 房卡不匹配！您持有的是【${heldCard} 房卡】，无法打开 ${d.roomNumber} 号房！`, 2800);
            pushWorldSpeechBubble(bubblesList, {
              speakerId: tp.id,
              speakerName: `${d.roomNumber ?? ''} 电子门禁`,
              emote: 'exclaim',
              text: `嘀——房号不符！这里是 ${d.roomNumber} 号客房，请前往二楼【${heldCard} 号客房】刷卡开门哦！`,
              wx: tp.x,
              wy: (tp.y ?? sim.py) + 2.35,
              wz: tp.z,
              isPlayerDialog: true,
            });
            return;
          }
          orientDoorSwingAwayFromActor(d, sim.px, sim.pz);
          d.isOpen = true;
          if (d.collider) d.collider.disabled = true;
          sound.play('confirm');
          showBanner(`🔓 嘀♪【${heldCard} 房卡】验证通过，客房门已向内推开！`, 2400);
          pushWorldSpeechBubble(bubblesList, {
            speakerId: tp.id,
            speakerName: `${d.roomNumber} 电子门禁`,
            emote: 'sparkle',
            text: `嘀♪ 房卡验证通过！欢迎入住 ${d.roomNumber} 号豪华客房，快进屋在柔软大床上睡一觉吧！`,
            wx: tp.x,
            wy: (tp.y ?? sim.py) + 2.35,
            wz: tp.z,
            isPlayerDialog: true,
          });
          return;
        }
        const willOpen = !d.isOpen;
        if (willOpen) {
          orientDoorSwingAwayFromActor(d, sim.px, sim.pz);
        }
        d.isOpen = willOpen;
        if (d.collider) d.collider.disabled = d.isOpen;
        sound.play(d.isOpen ? 'confirm' : 'cancel');
        pushWorldSpeechBubble(bubblesList, {
          speakerId: tp.id,
          speakerName: d.label?.replace(/^[🔒🚪]\s*/, '') ?? '房门',
          emote: 'happy',
          text: d.isOpen ? '咔嗒——推开了门！' : '咔嗒——随手关上了门。',
          wx: tp.x,
          wy: (tp.y ?? sim.py) + 2.25,
          wz: tp.z,
          isPlayerDialog: true,
        });
        return;
      }
      if (chosen.id === 'rest') {
        if (tp.hotelId && tp.roomNumber) {
          const heldCard = getHeldHotelKeycard(tp.hotelId);
          if (heldCard !== tp.roomNumber) {
            sound.play('error');
            pushWorldSpeechBubble(bubblesList, {
              speakerId: tp.id,
              speakerName: tp.label.replace(/^🛏️\s*/, ''),
              emote: 'exclaim',
              text: '您还没有办理这间客房的入住登记哦！请先去一楼前台领取房卡。',
              wx: tp.x,
              wy: bubbleY,
              wz: tp.z,
              isPlayerDialog: true,
            });
            return;
          }
        }
        sim.hp = sim.maxHp;
        sim.healCharges = Math.max(sim.healCharges, 4);
        sim.boostTimer = Math.max(sim.boostTimer, 35);
        onHealParty();
        sound.play('heal_jingle');
        spawnPixelParticles(sim.px, sim.py + 1.1, sim.pz, vfxAtlas.starGlint, 16, 3.6, 0.85, 5.0, 6.0);
        pushWorldSpeechBubble(bubblesList, {
          speakerId: tp.id,
          speakerName: shortSpeaker,
          emote: 'heart',
          text: pickRandomFacilityLine(FACILITY_ACTION_LINES.rest),
          wx: tp.x,
          wy: bubbleY,
          wz: tp.z,
          isPlayerDialog: true,
        });
        return;
      }
      if (chosen.id === 'hsr_map') {
        if (document.pointerLockElement) {
          try { document.exitPointerLock(); } catch {}
        }
        sound.play('confirm');
        const hsrDriver = VEHICLE_DRIVER_CONFIGS.hsr_train;
        pushWorldSpeechBubble(bubblesList, {
          speakerId: tp.id,
          speakerName: hsrDriver.displayName,
          emote: 'sparkle',
          text: pickRandomFacilityLine(hsrDriver.greetings),
          wx: tp.x,
          wy: bubbleY,
          wz: tp.z,
          isPlayerDialog: true,
        });
        setWorldMapOpen(true);
        return;
      }
      if (chosen.id === 'bus_hsr' || chosen.id === 'bus_pc' || chosen.id === 'bus_hub') {
        const navs: { id: string; label: string; subLabel?: string; x: number; z: number }[] =
          autoNavTargetsRef?.current ?? [];
        const busStopsOnly = navs.filter(
          (n) => n.id.includes('_bus_') && Math.hypot(n.x - tp.x, n.z - tp.z) < 3400,
        );
        const match =
          chosen.id === 'bus_hsr'
            ? busStopsOnly.find((n) => n.id.endsWith('_bus_hsr'))
            : chosen.id === 'bus_hub'
              ? busStopsOnly.find((n) => n.id.endsWith('_bus_hub')) ?? busStopsOnly[0]
              : busStopsOnly.find(
                  (n) => n.id.endsWith('_bus_pc') || Boolean(n.subLabel?.includes('宝可梦中心')),
                ) ?? busStopsOnly.find((n) => n.id.endsWith('_bus_hub'));
        if (match) {
          teleportIntraCityBusRef?.current?.(match.x, match.z, match.label);
        }
        return;
      }
      if (chosen.id === 'bus_board') {
        if (document.pointerLockElement) {
          try { document.exitPointerLock(); } catch {}
        }
        sound.play('confirm');
        const busDriver = VEHICLE_DRIVER_CONFIGS.city_bus;
        pushWorldSpeechBubble(bubblesList, {
          speakerId: tp.id,
          speakerName: busDriver.displayName,
          emote: 'happy',
          text: pickRandomFacilityLine(busDriver.greetings),
          wx: tp.x,
          wy: bubbleY,
          wz: tp.z,
          isPlayerDialog: true,
        });
        setActiveBusStopModal?.({ townName: tp.townName, busX: tp.x, busZ: tp.z });
        return;
      }
      if (chosen.id === 'chat') {
        sound.play('cursor');
        const turn = NPC_CHAT_TURN_MAP.get(tp.id) ?? 0;
        NPC_CHAT_TURN_MAP.set(tp.id, turn + 1);
        const facilityKind =
          tp.kind === 'pokemon_center' ||
          tp.kind === 'restaurant' ||
          tp.kind === 'poke_mart' ||
          tp.kind === 'hotel_desk'
            ? tp.kind
            : undefined;
        const picked = pickNpcChatLine(tp.npcProfile, facilityKind, turn);
        if (!NPC_CHAT_GIFTED.has(tp.id)) {
          NPC_CHAT_GIFTED.add(tp.id);
          sim.coins += 18;
          showBanner(`🎁 与「${shortSpeaker}」相谈甚欢，获赠友好纪念 +18 金币！`, 2400);
        }
        pushWorldSpeechBubble(bubblesList, {
          speakerId: tp.id,
          speakerName: shortSpeaker,
          emote: 'happy',
          text: picked,
          wx: tp.x,
          wy: bubbleY,
          wz: tp.z,
          isPlayerDialog: true,
        });
        return;
      }
      if (chosen.id === 'ask') {
        sound.play('confirm');
        setAskQuickNavOpen?.(true);
        const navs: { id: string; label: string; x: number; z: number }[] = (autoNavTargetsRef?.current ?? []).filter(
          (n: { id: string }) => !n.id.includes('suite_bed'),
        );
        const nearestFacility = navs
          .filter((n) => Math.hypot(n.x - sim.px, n.z - sim.pz) > 8)
          .sort((a, b) => Math.hypot(a.x - sim.px, a.z - sim.pz) - Math.hypot(b.x - sim.px, b.z - sim.pz))[0];
        const tipText = pickNpcAskDirectionLine(
          tp.npcProfile,
          nearestFacility
            ? { label: nearestFacility.label, distM: Math.round(Math.hypot(nearestFacility.x - sim.px, nearestFacility.z - sim.pz)) }
            : null,
        );
        pushWorldSpeechBubble(bubblesList, {
          speakerId: tp.id,
          speakerName: shortSpeaker,
          emote: 'question',
          text: tipText,
          wx: tp.x,
          wy: bubbleY,
          wz: tp.z,
          isPlayerDialog: true,
        });
        return;
      }
      if (chosen.id.startsWith('svc_')) {
        const nowMs = Date.now();
        const cdUntil = NPC_SPECIAL_COOLDOWN_MAP.get(tp.id) ?? 0;
        const onCooldown = nowMs < cdUntil;
        const setCd = (sec: number) => NPC_SPECIAL_COOLDOWN_MAP.set(tp.id, nowMs + sec * 1000);

        if (chosen.id === 'svc_transit_guide') {
          if (document.pointerLockElement) {
            try { document.exitPointerLock(); } catch {}
          }
          sound.play('confirm');
          pushWorldSpeechBubble(bubblesList, {
            speakerId: tp.id,
            speakerName: shortSpeaker,
            emote: 'sparkle',
            text: '全球城际高铁与航线导览已为您展开！随时挑选下一座名城出发吧！',
            wx: tp.x,
            wy: bubbleY,
            wz: tp.z,
            isPlayerDialog: true,
          });
          setWorldMapOpen(true);
          return;
        }

        if (chosen.id === 'svc_field_heal') {
          if (onCooldown) {
            sound.play('cursor');
            pushWorldSpeechBubble(bubblesList, {
              speakerId: tp.id,
              speakerName: shortSpeaker,
              emote: 'heart',
              text: '刚刚才为你包扎补给过哦～如果还很疲惫，去宝可梦中心找乔伊小姐全满恢复吧！',
              wx: tp.x,
              wy: bubbleY,
              wz: tp.z,
              isPlayerDialog: true,
            });
            return;
          }
          setCd(45);
          sim.hp = Math.min(sim.maxHp, sim.hp + Math.round(sim.maxHp * 0.45));
          sim.healCharges = Math.min(9, sim.healCharges + 1);
          sound.play('heal_jingle');
          spawnPixelParticles(sim.px, sim.py + 1.1, sim.pz, vfxAtlas.starGlint, 12, 3.2, 0.75, 4.6, 5.8);
          showBanner(`💚 「${shortSpeaker}」为你免费疗愈：恢复 45% 体力并获赠 +1 伤药！`, 2600);
          pushWorldSpeechBubble(bubblesList, {
            speakerId: tp.id,
            speakerName: shortSpeaker,
            emote: 'heart',
            text: '来，敷上温和草药并收好这瓶便携伤药！恢复 45% 体力，旅途注意保重哦～',
            wx: tp.x,
            wy: bubbleY,
            wz: tp.z,
            isPlayerDialog: true,
          });
          return;
        }

        if (chosen.id === 'svc_team_analyze') {
          const wInfo = liveWeatherRef?.current;
          const teamSize = 1 + (sim.followers?.length ?? 0);
          const wSummary = wInfo ? `${wInfo.label}（${Math.round(wInfo.tempC)}°C）` : '晴朗微风';
          if (!onCooldown) {
            setCd(60);
            sim.xp += 8;
            sim.coins += 25;
            sound.play('levelup');
            spawnPixelParticles(sim.px, sim.py + 1.2, sim.pz, vfxAtlas.starGlint, 10, 3.0, 0.7, 4.4, 5.5);
            showBanner(`🔬 「${shortSpeaker}」完成生态与队伍鉴定：+8 EXP、+25 金币！`, 2800);
          } else {
            sound.play('cursor');
          }
          pushWorldSpeechBubble(bubblesList, {
            speakerId: tp.id,
            speakerName: shortSpeaker,
            emote: 'sparkle',
            text: `鉴定完毕！当前小队共 ${teamSize} 位伙伴出战，实况气象为${wSummary}，生态数据已同步记录！`,
            wx: tp.x,
            wy: bubbleY,
            wz: tp.z,
            isPlayerDialog: true,
          });
          return;
        }

        if (chosen.id === 'svc_tactics_coach') {
          sim.boostTimer = Math.max(sim.boostTimer, 25);
          sound.play('confirm');
          spawnPixelParticles(sim.px, sim.py + 1.1, sim.pz, vfxAtlas.starGlint, 10, 3.0, 0.7, 4.5, 5.4);
          const tip = pickRandomFacilityLine(SPECIAL_SERVICE_COACH_TIPS);
          showBanner(`⚡ 听取「${shortSpeaker}」实战特训：全队斗志强化 25 秒！`, 2500);
          pushWorldSpeechBubble(bubblesList, {
            speakerId: tp.id,
            speakerName: shortSpeaker,
            emote: 'exclaim',
            text: tip,
            wx: tp.x,
            wy: bubbleY,
            wz: tp.z,
            isPlayerDialog: true,
          });
          return;
        }

        if (chosen.id === 'svc_mystery_delivery') {
          if (onCooldown) {
            sound.play('cursor');
            pushWorldSpeechBubble(bubblesList, {
              speakerId: tp.id,
              speakerName: shortSpeaker,
              emote: 'happy',
              text: '今天的联盟快件已经签收完毕啦！下批跨城包裹正由复兴号高铁快运过来呢！',
              wx: tp.x,
              wy: bubbleY,
              wz: tp.z,
              isPlayerDialog: true,
            });
            return;
          }
          setCd(90);
          const roll = Math.random();
          let msg: string;
          if (roll < 0.34) {
            sim.coins += 55;
            msg = '请签收联盟神秘快递！里面装有旅行补给金 +55 金币，祝你采购精灵球顺利！';
            showBanner('📦 签收联盟神秘快递：获得 +55 金币！', 2600);
          } else if (roll < 0.68) {
            sim.healCharges = Math.min(9, sim.healCharges + 2);
            msg = '请签收联盟神秘快递！内含高浓缩应急伤药 ×2，野外探险更有底气啦！';
            showBanner('📦 签收联盟神秘快递：获得 伤药 ×2！', 2600);
          } else {
            sim.xp += 12;
            sim.boostTimer = Math.max(sim.boostTimer, 14);
            msg = '请签收联盟神秘快递！打开是闪亮特训星沙（+12 EXP）与 14 秒斗志加成！';
            showBanner('📦 签收联盟神秘快递：获得 +12 EXP 与 14 秒斗志！', 2600);
          }
          sound.play('coin');
          spawnPixelParticles(sim.px, sim.py + 1.2, sim.pz, vfxAtlas.starGlint, 14, 3.4, 0.8, 4.8, 6.0);
          pushWorldSpeechBubble(bubblesList, {
            speakerId: tp.id,
            speakerName: shortSpeaker,
            emote: 'sparkle',
            text: msg,
            wx: tp.x,
            wy: bubbleY,
            wz: tp.z,
            isPlayerDialog: true,
          });
          return;
        }

        if (chosen.id === 'svc_street_snack') {
          if (onCooldown) {
            sound.play('cursor');
            pushWorldSpeechBubble(bubblesList, {
              speakerId: tp.id,
              speakerName: shortSpeaker,
              emote: 'music',
              text: '刚尝过美味树果点心啦，消化一会儿再来，或者去树果饭店吃正餐大碗拉面！',
              wx: tp.x,
              wy: bubbleY,
              wz: tp.z,
              isPlayerDialog: true,
            });
            return;
          }
          setCd(40);
          sim.hp = Math.min(sim.maxHp, sim.hp + Math.round(sim.maxHp * 0.35));
          sim.boostTimer = Math.max(sim.boostTimer, 18);
          sound.play('happy');
          const snackMsg = pickRandomFacilityLine(SPECIAL_SERVICE_SNACKS);
          showBanner(`🍡 品尝「${shortSpeaker}」的街头小吃：恢复 35% 体力 + 18 秒斗志！`, 2500);
          pushWorldSpeechBubble(bubblesList, {
            speakerId: tp.id,
            speakerName: shortSpeaker,
            emote: 'heart',
            text: snackMsg,
            wx: tp.x,
            wy: bubbleY,
            wz: tp.z,
            isPlayerDialog: true,
          });
          return;
        }

        if (chosen.id === 'svc_star_fortune') {
          const f = SPECIAL_SERVICE_FORTUNES[Math.floor(Math.random() * SPECIAL_SERVICE_FORTUNES.length)];
          if (!onCooldown) {
            setCd(75);
            sim.coins += f.coins;
            sim.boostTimer = Math.max(sim.boostTimer, f.boostSec);
            sound.play('levelup');
            spawnPixelParticles(sim.px, sim.py + 1.2, sim.pz, vfxAtlas.starGlint, 12, 3.2, 0.8, 4.6, 5.8);
            showBanner(`🔮 星象占卜结果：${f.label}（+${f.coins}G · 斗志 ${f.boostSec}s）`, 2800);
          } else {
            sound.play('cursor');
          }
          pushWorldSpeechBubble(bubblesList, {
            speakerId: tp.id,
            speakerName: shortSpeaker,
            emote: 'sparkle',
            text: onCooldown ? '今日星象已然显现，顺应吉运稳步前行便好～' : f.text,
            wx: tp.x,
            wy: bubbleY,
            wz: tp.z,
            isPlayerDialog: true,
          });
          return;
        }

        if (chosen.id === 'svc_vip_sponsor') {
          if (onCooldown) {
            sound.play('cursor');
            pushWorldSpeechBubble(bubblesList, {
              speakerId: tp.id,
              speakerName: shortSpeaker,
              emote: 'happy',
              text: '赞助金已经拨付给你啦，拿去友好百货置办些体面的高级球吧！',
              wx: tp.x,
              wy: bubbleY,
              wz: tp.z,
              isPlayerDialog: true,
            });
            return;
          }
          setCd(180);
          sim.coins += 65;
          sound.play('coin');
          spawnPixelParticles(sim.px, sim.py + 1.2, sim.pz, vfxAtlas.starGlint, 14, 3.4, 0.8, 4.8, 6.0);
          showBanner(`💰 获得「${shortSpeaker}」慷慨旅行赞助：+65 金币！`, 2600);
          pushWorldSpeechBubble(bubblesList, {
            speakerId: tp.id,
            speakerName: shortSpeaker,
            emote: 'sparkle',
            text: '欣赏你的胆识与风采！这 +65 金币旅行赞助请收下，期待你成为下一位冠军！',
            wx: tp.x,
            wy: bubbleY,
            wz: tp.z,
            isPlayerDialog: true,
          });
          return;
        }

        if (chosen.id === 'svc_street_photo') {
          sound.play('confirm');
          spawnPixelParticles(sim.px, sim.py + 1.3, sim.pz, vfxAtlas.starGlint, 16, 3.8, 0.65, 5.0, 6.4);
          if (!onCooldown) {
            setCd(60);
            sim.coins += 28;
            showBanner(`📸 与「${shortSpeaker}」完成街头特写拍摄：获赠答谢金 +28 金币！`, 2500);
          }
          pushWorldSpeechBubble(bubblesList, {
            speakerId: tp.id,
            speakerName: shortSpeaker,
            emote: 'sparkle',
            text: pickRandomFacilityLine(SPECIAL_SERVICE_PHOTOS),
            wx: tp.x,
            wy: bubbleY,
            wz: tp.z,
            isPlayerDialog: true,
          });
          return;
        }

        if (chosen.id === 'svc_union_checkin') {
          const visitedCount = metaRef?.current?.worldTour?.visitedCities?.length ?? 1;
          if (!onCooldown) {
            setCd(120);
            const bonus = 25 + Math.min(60, visitedCount * 8);
            sim.coins += bonus;
            sim.xp += 8;
            sound.play('levelup');
            spawnPixelParticles(sim.px, sim.py + 1.2, sim.pz, vfxAtlas.starGlint, 14, 3.4, 0.8, 4.8, 6.0);
            showBanner(`🌐 联机沙龙打卡成功（已访 ${visitedCount} 城）：+${bonus}G、+8 EXP！`, 2800);
            pushWorldSpeechBubble(bubblesList, {
              speakerId: tp.id,
              speakerName: shortSpeaker,
              emote: 'sparkle',
              text: `联机打卡认证通过！你已造访 ${visitedCount} 座名城，送上巡礼鼓励金 +${bonus}G 与 +30 EXP！`,
              wx: tp.x,
              wy: bubbleY,
              wz: tp.z,
              isPlayerDialog: true,
            });
          } else {
            sound.play('cursor');
            pushWorldSpeechBubble(bubblesList, {
              speakerId: tp.id,
              speakerName: shortSpeaker,
              emote: 'happy',
              text: `当前巡礼档案已同步（累计 ${visitedCount} 城）！坐高铁解锁新城市再来打卡吧～`,
              wx: tp.x,
              wy: bubbleY,
              wz: tp.z,
              isPlayerDialog: true,
            });
          }
          return;
        }
      }
      if (chosen.id === 'battle' && tp.npcProfile) {
        sound.play('confirm');
        pushWorldSpeechBubble(bubblesList, {
          speakerId: tp.id,
          speakerName: tp.npcProfile.name,
          emote: 'exclaim',
          text: pickNpcBattleLine(tp.npcProfile),
          wx: tp.x,
          wy: bubbleY,
          wz: tp.z,
          isPlayerDialog: true,
        });
        startStreetDuelRef?.current?.({
          npcName: tp.npcProfile.name,
          npcSprite: tp.npcProfile.sprite,
          species: (tp.npcProfile.battleSpecies || 'pikachu') as SpeciesId,
          x: tp.x,
          z: tp.z,
        });
        return;
      }
    }

    if (closestNode) {
      const target = closestNode;
      if (target.cooldown > 0) return;
      if (target.kind === 'rescued_pokemon') {
        const en = target.enemy as Enemy3D;
        if (!en || !en.isRescueTarget || !en.rescueSaved) return;
        const spName = target.label as string;
        if (chosen.id === 'rescue_recruit') {
          sound.playCry(getPokemonCryId(en.species, 25));
          triggerBattleActionRef?.current?.('rescue_capture', en.id);
          return;
        }
        // `rescue_gift`
        sim.coins += 85;
        sim.healCharges = Math.min(9, sim.healCharges + 2);
        onUpdateMeta?.((prev) => ({ ...prev, stardust: prev.stardust + 15 }));
        sound.play('levelup');
        sound.playCry(getPokemonCryId(en.species, 25));
        spawnPixelParticles(en.x, en.y + 1.0, en.z, vfxAtlas.heartSpark, 14, 3.8, 0.78, 4.6, 4.4);
        showBanner(`🎁 获救的【${spName}】留下谢礼后欢快地回归自然！获得 +85G、伤药 +2、星沙 +15！`, 3200);
        if (scene) {
          if (en.sprite) scene.remove(en.sprite);
          if (en.shadow) {
            scene.remove(en.shadow);
            disposeDynamicSpriteShadowMesh(en.shadow);
          }
          if (en.auraRing) scene.remove(en.auraRing);
          removeEnemyClearZoneRing3D(scene, en);
        }
        const rIdx = (sim.enemies as Enemy3D[]).indexOf(en);
        if (rIdx !== -1) sim.enemies.splice(rIdx, 1);
        return;
      }
      if (target.kind === 'sanctuary_pokemon') {
        const en = target.enemy as Enemy3D;
        if (!en || en.hp <= 0 || en.sanctuaryHostile) return;
        const spName = target.label as string;
        const lines = getSanctuaryLines3D(en.species, en.stage, spName);
        const bubbleY = en.y + Math.max(2.1, en.worldScale * 0.95);
        if (chosen.id === 'sanctuary_attack') {
          en.sanctuaryHostile = true;
          en.aggroed = true;
          en.temperament = 'aggressive';
          if (scene) removeEnemyClearZoneRing3D(scene, en);
          if (en.auraRing) {
            (en.auraRing.material as THREE.MeshBasicMaterial).color.setHex(0xff6b6b);
          }
          sound.play('confirm');
          sound.playCry(getPokemonCryId(en.species, 25));
          spawnShockwaveTorus3D?.(en.x, en.y + 0.14, en.z, 0xff6b6b, 4.2, 0.36);
          pushWorldSpeechBubble(bubblesList, {
            speakerId: target.id,
            speakerName: spName,
            emote: 'exclaim',
            text: lines.attackLine,
            wx: en.x,
            wy: bubbleY,
            wz: en.z,
            isPlayerDialog: true,
          });
          showBanner(`⚔️ 已向温和的【${spName}】发起野生对战！削弱后可投球收服！`, 2800);
          return;
        }
        if (chosen.id === 'sanctuary_observe') {
          sound.playCry(getPokemonCryId(en.species, 25));
          spawnPixelParticles(en.x, en.y + 1.0, en.z, vfxAtlas.heartSpark, 6, 2.2, 0.65, 3.4, 4.0);
          pushWorldSpeechBubble(bubblesList, {
            speakerId: target.id,
            speakerName: `🌿 ${spName}`,
            emote: 'music',
            text: lines.observeLine,
            wx: en.x,
            wy: bubbleY,
            wz: en.z,
            isPlayerDialog: true,
          });
          return;
        }
        // Default: `sanctuary_soothe` — strictly one-shot healing + wide soothing dispel pulse per wild sanctuary Pokémon!
        if (en.sanctuaryInteracted) {
          sound.play('cursor');
          pushWorldSpeechBubble(bubblesList, {
            speakerId: target.id,
            speakerName: `🌿 ${spName}`,
            emote: 'music',
            text: lines.observeLine,
            wx: en.x,
            wy: bubbleY,
            wz: en.z,
            isPlayerDialog: true,
          });
          return;
        }
        en.sanctuaryInteracted = true;
        const healPct = 0.32;
        const trainerHeal = Math.min(Math.round(sim.maxHp - sim.hp), Math.max(12, Math.round(sim.maxHp * healPct)));
        if (trainerHeal > 0) sim.hp = Math.min(sim.maxHp, sim.hp + trainerHeal);
        for (const fl of sim.followers) {
          if (!fl.fainted) {
            fl.hp = Math.min(fl.maxHp, fl.hp + Math.round(fl.maxHp * healPct));
          }
        }
        sim.healCharges = Math.min(9, sim.healCharges + 1);
        sim.coins += 35;
        const dispelOrders = findClearZoneDispelTargets3D(
          [
            {
              ownerId: en.id,
              kind: 'sanctuary',
              x: en.x,
              z: en.z,
              radius: (en.sanctuaryRadius ?? SANCTUARY_AURA_RADIUS_3D) + 5.0,
              ownerName: spName,
            },
          ],
          sim.px,
          sim.pz,
          sim.enemies,
        );
        for (const ord of dispelOrders) {
          const foe = (sim.enemies as Enemy3D[]).find((e) => e.id === ord.enemyId);
          if (!foe) continue;
          foe.aggroed = false;
          foe.lungeState = undefined;
          foe.skillTelegraph = undefined;
          foe.extraTelegraphs = undefined;
          foe.fleeTimer = Math.max(foe.fleeTimer ?? 0, 5.2);
          foe.fleeFromX = ord.fleeFromX;
          foe.fleeFromZ = ord.fleeFromZ;
          sim.dmgPops.push({
            id: sim.nextId++,
            wx: foe.x,
            wy: foe.y + 1.9,
            wz: foe.z,
            text: '💨 退散',
            color: '#69db7c',
            life: 0.9,
          });
        }
        sound.play('happy');
        sound.playCry(getPokemonCryId(en.species, 25));
        spawnShockwaveTorus3D?.(en.x, en.y + 0.14, en.z, 0x69db7c, en.sanctuaryRadius ?? SANCTUARY_AURA_RADIUS_3D, 0.58);
        spawnGroundDecalWave(en.x, en.y, en.z, vfxAtlas.healCircleDecal, 5.2, 0.6);
        spawnPixelParticles(en.x, en.y + 1.0, en.z, vfxAtlas.heartSpark, 10, 3.2, 0.72, 4.2, 4.5);
        spawnPixelParticles(sim.px, sim.py + 1.0, sim.pz, vfxAtlas.healPlus, 8, 2.6, 0.65, 4.0, 4.2);
        pushWorldSpeechBubble(bubblesList, {
          speakerId: target.id,
          speakerName: `🌿 ${spName}`,
          emote: 'heart',
          text: lines.sootheLine,
          wx: en.x,
          wy: bubbleY,
          wz: en.z,
          isPlayerDialog: true,
        });
        showBanner(
          `🌿 轻抚【${spName}】！全队恢复体力、伤药 +1、金币 +35${dispelOrders.length > 0 ? `，并驱散了 ${dispelOrders.length} 只追击野怪` : ''}！`,
          2800,
        );
        return;
      }
      if (target.kind === 'friendly_wild_trainer') {
        const en = target.enemy as Enemy3D;
        if (!en || en.hp <= 0 || en.trainerBattleActive || en.trainerConceding) return;
        const trName = en.trainerName ?? '野外训练家';
        const bubbleY = en.y + 2.65;
        if (chosen.id === 'wild_trainer_duel') {
          en.trainerBattleActive = true;
          en.aggroed = true;
          en.trainerSummonCd = 0.25;
          en.sanctuaryRadius = DUEL_CLEAR_ZONE_RADIUS_3D;
          if (scene) {
            removeEnemyClearZoneRing3D(scene, en);
            const duelRing = createClearZoneBoundaryRing3D(
              en.x,
              en.y,
              en.z,
              DUEL_CLEAR_ZONE_RADIUS_3D,
              0x4dabf7,
              0.07,
              0.6,
            );
            scene.add(duelRing);
            en.sanctuaryRingMesh = duelRing;
          }
          const dispelOrders = findClearZoneDispelTargets3D(
            [
              {
                ownerId: en.id,
                kind: 'trainer_duel',
                x: en.x,
                z: en.z,
                radius: DUEL_CLEAR_ZONE_RADIUS_3D,
                ownerName: trName,
              },
            ],
            sim.px,
            sim.pz,
            sim.enemies,
          );
          for (const ord of dispelOrders) {
            const foe = (sim.enemies as Enemy3D[]).find((e) => e.id === ord.enemyId);
            if (!foe) continue;
            foe.aggroed = false;
            foe.lungeState = undefined;
            foe.skillTelegraph = undefined;
            foe.extraTelegraphs = undefined;
            foe.fleeTimer = Math.max(foe.fleeTimer ?? 0, 5.2);
            foe.fleeFromX = ord.fleeFromX;
            foe.fleeFromZ = ord.fleeFromZ;
            sim.dmgPops.push({
              id: sim.nextId++,
              wx: foe.x,
              wy: foe.y + 1.9,
              wz: foe.z,
              text: '💨 避让对战',
              color: '#74c0fc',
              life: 0.9,
            });
          }
          sound.play('confirm');
          spawnShockwaveTorus3D?.(en.x, en.y + 0.14, en.z, 0x4dabf7, DUEL_CLEAR_ZONE_RADIUS_3D, 0.56);
          pushWorldSpeechBubble(bubblesList, {
            speakerId: target.id,
            speakerName: trName,
            emote: 'exclaim',
            text: en.trainerSendOutQuote ?? '太好了！我们来堂堂正正比一场吧！',
            wx: en.x,
            wy: bubbleY,
            wz: en.z,
            isPlayerDialog: true,
          });
          showBanner(
            `⚔️ 与野外训练家「${trName}」展开正式对战！清场结界已开启${dispelOrders.length > 0 ? `，${dispelOrders.length} 只野生宝可梦退散避让` : ''}！`,
            3400,
          );
          return;
        }
        if (chosen.id === 'wild_trainer_aid') {
          if (en.trainerInteracted) {
            sound.play('cursor');
            pushWorldSpeechBubble(bubblesList, {
              speakerId: target.id,
              speakerName: trName,
              emote: 'music',
              text: '多余的补给刚才都分给你啦，要补充状态记得回城镇的宝可梦中心哦！',
              wx: en.x,
              wy: bubbleY,
              wz: en.z,
              isPlayerDialog: true,
            });
            return;
          }
          en.trainerInteracted = true;
          const healPct = 0.36;
          sim.hp = Math.min(sim.maxHp, sim.hp + Math.round(sim.maxHp * healPct));
          for (const fl of sim.followers) {
            if (!fl.fainted) {
              fl.hp = Math.min(fl.maxHp, fl.hp + Math.round(fl.maxHp * healPct));
            }
          }
          sim.healCharges = Math.min(9, sim.healCharges + 1);
          sim.coins += 30;
          sound.play('happy');
          spawnPixelParticles(sim.px, sim.py + 1.0, sim.pz, vfxAtlas.healPlus, 9, 2.8, 0.68, 4.2, 4.4);
          pushWorldSpeechBubble(bubblesList, {
            speakerId: target.id,
            speakerName: trName,
            emote: 'heart',
            text:
              en.trainerFriendlyAidQuote ??
              '出门在外互相照应！帮你恢复一下体力，随时欢迎找我切磋哦！',
            wx: en.x,
            wy: bubbleY,
            wz: en.z,
            isPlayerDialog: true,
          });
          showBanner(`🎒 「${trName}」热心分享旅途补给！全队恢复体力、伤药 +1、金币 +30！`, 2600);
          return;
        }
        // `wild_trainer_chat`
        sound.play('cursor');
        spawnPixelParticles(en.x, en.y + 1.4, en.z, vfxAtlas.starGlint, 5, 2.0, 0.56, 3.2, 4.2);
        pushWorldSpeechBubble(bubblesList, {
          speakerId: target.id,
          speakerName: trName,
          emote: 'music',
          text:
            en.trainerFriendlyChatQuote ??
            '你好呀！在这片原野旅行真畅快，想切磋的话随时选「发起正式对战」吧！',
          wx: en.x,
          wy: bubbleY,
          wz: en.z,
          isPlayerDialog: true,
        });
        return;
      }
      if (target.kind === 'slacking_villain_trainer') {
        const en = target.enemy as Enemy3D;
        if (!en || en.hp <= 0 || en.trainerBattleActive || en.trainerDefeatedStay) return;
        const trName = en.trainerName ?? '摸鱼队员';
        const bubbleY = en.y + 2.65;
        const lines = getVillainSlackingDialogues3D(en.trainerTeamLabel, trName, en.id);
        if (chosen.id === 'villain_force_duel') {
          en.trainerMood = 'aggressive';
          en.trainerBattleActive = true;
          en.aggroed = true;
          en.trainerSummonCd = 0.25;
          if (en.auraRing) {
            (en.auraRing.material as THREE.MeshBasicMaterial).color.setHex(0xff4d4f);
          }
          sound.play('confirm');
          spawnShockwaveTorus3D?.(en.x, en.y + 0.14, en.z, 0xff4d4f, 4.6, 0.4);
          pushWorldSpeechBubble(bubblesList, {
            speakerId: target.id,
            speakerName: trName,
            emote: 'exclaim',
            text: lines.forceDuelLine,
            wx: en.x,
            wy: bubbleY,
            wz: en.z,
            isPlayerDialog: true,
          });
          showBanner(`⚔️ 戳穿了「${trName}」摸鱼！他被迫掏出精灵球加班迎战！`, 3000);
          return;
        }
        if (chosen.id === 'villain_cover') {
          const firstCover = !en.trainerInteracted;
          en.trainerInteracted = true;
          if (firstCover) {
            sim.coins += 28;
            sim.hp = Math.min(sim.maxHp, sim.hp + Math.round(sim.maxHp * 0.14));
          }
          sound.play('happy');
          spawnPixelParticles(en.x, en.y + 1.3, en.z, vfxAtlas.heartSpark, 7, 2.2, 0.62, 3.6, 4.2);
          pushWorldSpeechBubble(bubblesList, {
            speakerId: target.id,
            speakerName: `😮‍💨 ${trName}`,
            emote: 'music',
            text: lines.coverLine,
            wx: en.x,
            wy: bubbleY,
            wz: en.z,
            isPlayerDialog: true,
          });
          showBanner(
            firstCover
              ? `🤝 帮摸鱼的「${trName}」打了掩护！收获打工人答谢 +28 金币与少量体力恢复！`
              : `🤝 「${trName}」向你比了个大拇指，继续安心摸鱼。`,
            2600,
          );
          return;
        }
        // Default: `villain_vent` — listen to corporate-drone grievances & pocket company-funded supplies!
        const firstVent = !en.trainerInteracted;
        en.trainerInteracted = true;
        if (firstVent) {
          sim.healCharges = Math.min(9, sim.healCharges + 1);
          sim.coins += 42;
        }
        sound.play('confirm');
        spawnPixelParticles(en.x, en.y + 1.3, en.z, vfxAtlas.starGlint, 8, 2.4, 0.62, 3.8, 4.4);
        pushWorldSpeechBubble(bubblesList, {
          speakerId: target.id,
          speakerName: `😮‍💨 ${trName}`,
          emote: 'sweat',
          text: lines.ventLine,
          wx: en.x,
          wy: bubbleY,
          wz: en.z,
          isPlayerDialog: true,
        });
        showBanner(
          firstVent
            ? `😮‍💨 听完「${trName}」一通上班怨气吐槽！顺手白嫖公费伤药 +1、组织备用金 +42G！`
            : `😮‍💨 「${trName}」长叹一口气，仍在怀念双休日……`,
          3000,
        );
        return;
      }
      if (target.kind === 'defeated_villain_trainer') {
        const en = target.enemy as Enemy3D;
        if (!en || !en.trainerDefeatedStay) return;
        const trName = en.trainerName ?? '战败反派';
        const bubbleY = en.y + 2.65;
        const lines = getVillainDefeatedDialogues3D(
          en.trainerTeamLabel,
          trName,
          Boolean(en.trainerIsLeader),
          en.id,
        );
        if (chosen.id === 'villain_dismiss') {
          sound.play('cursor');
          spawnPixelParticles(en.x, en.y + 1.1, en.z, vfxAtlas.starGlint, 10, 3.6, 0.68, 4.8, 5.2);
          sim.dmgPops.push({
            id: sim.nextId++,
            wx: en.x,
            wy: en.y + 2.35,
            wz: en.z,
            text: '💨 溜了溜了！',
            color: '#ffe066',
            life: 1.1,
          });
          showBanner(`💨 放走了战败的「${trName}」：「${lines.dismissLine}」`, 2600);
          if (scene) {
            if (en.sprite) scene.remove(en.sprite);
            if (en.shadow) {
              scene.remove(en.shadow);
              disposeDynamicSpriteShadowMesh(en.shadow);
            }
            if (en.auraRing) scene.remove(en.auraRing);
            removeEnemyClearZoneRing3D(scene, en);
          }
          const idx = (sim.enemies as Enemy3D[]).indexOf(en);
          if (idx !== -1) sim.enemies.splice(idx, 1);
          return;
        }
        if (chosen.id === 'villain_comfort') {
          if (en.trainerDefeatedInteracted) {
            sound.play('cursor');
            pushWorldSpeechBubble(bubblesList, {
              speakerId: target.id,
              speakerName: `🏳️ ${trName}`,
              emote: 'sweat',
              text: lines.comfortLine,
              wx: en.x,
              wy: bubbleY,
              wz: en.z,
              isPlayerDialog: true,
            });
            return;
          }
          en.trainerDefeatedInteracted = true;
          const healPct = 0.18;
          sim.hp = Math.min(sim.maxHp, sim.hp + Math.round(sim.maxHp * healPct));
          for (const fl of sim.followers) {
            if (!fl.fainted) {
              fl.hp = Math.min(fl.maxHp, fl.hp + Math.round(fl.maxHp * healPct));
            }
          }
          sound.play('happy');
          spawnPixelParticles(en.x, en.y + 1.3, en.z, vfxAtlas.heartSpark, 9, 2.4, 0.65, 3.8, 4.2);
          pushWorldSpeechBubble(bubblesList, {
            speakerId: target.id,
            speakerName: `🏳️ ${trName}`,
            emote: 'heart',
            text: lines.comfortLine,
            wx: en.x,
            wy: bubbleY,
            wz: en.z,
            isPlayerDialog: true,
          });
          showBanner(`💬 暖心劝导了「${trName}」！心情舒畅，全队恢复少许体力！`, 2600);
          return;
        }
        // Default: `villain_interrogate`
        const firstInterrogate = !en.trainerDefeatedInteracted;
        en.trainerDefeatedInteracted = true;
        if (firstInterrogate) {
          const bonusCoins = en.trainerIsLeader ? 90 : 55;
          sim.coins += bonusCoins;
          sim.healCharges = Math.min(9, sim.healCharges + 1);
          onUpdateMeta?.((prev) => ({ ...prev, stardust: prev.stardust + (en.trainerIsLeader ? 15 : 8) }));
          sound.play('levelup');
          spawnPixelParticles(en.x, en.y + 1.2, en.z, vfxAtlas.starGlint, 12, 3.2, 0.72, 4.6, 5.0);
          showBanner(
            `💰 审问「${trName}」收获组织报销款 +${bonusCoins} 金币、伤药 +1、星沙 +${en.trainerIsLeader ? 15 : 8}！`,
            3000,
          );
        } else {
          sound.play('cursor');
        }
        pushWorldSpeechBubble(bubblesList, {
          speakerId: target.id,
          speakerName: `🏳️ ${trName}`,
          emote: en.trainerIsLeader ? 'sparkle' : 'sweat',
          text: lines.interrogateLine,
          wx: en.x,
          wy: bubbleY,
          wz: en.z,
          isPlayerDialog: true,
        });
        return;
      }
      if (target.kind === 'signpost') {
        sound.play('cursor');
        let bestLk = LAKE_BASINS_3D[0];
        let bestD = 1e9;
        for (const lk of LAKE_BASINS_3D) {
          const d = Math.hypot(lk.cx - target.x, lk.cz - target.z);
          if (d < bestD) {
            bestD = d;
            bestLk = lk;
          }
        }
        const dxL = bestLk.cx - target.x;
        const dzL = bestLk.cz - target.z;
        const dirTxt = `${dzL < -6 ? '北' : dzL > 6 ? '南' : ''}${dxL > 6 ? '东' : dxL < -6 ? '西' : ''}` || '前方';
        pushWorldSpeechBubble(bubblesList, {
          speakerId: target.id,
          speakerName: '木制路牌',
          emote: 'sparkle',
          text: `向${dirTxt} ${Math.round(bestD)}m 处有清澈湖泊！按 M 或 ~ 键可随时打开掌机地形地图哦！`,
          wx: target.x,
          wy: target.y + 2.2,
          wz: target.z,
          isPlayerDialog: true,
        });
        return;
      }
      if (target.kind === 'mushroom') {
        target.cooldown = 38;
        target.mesh.visible = false;
        const healAmt = Math.min(Math.round(sim.maxHp - sim.hp), Math.round(sim.maxHp * 0.14));
        if (healAmt > 0) sim.hp = Math.min(sim.maxHp, sim.hp + healAmt);
        sim.coins += 22;
        sim.xp += 4;
        sound.play('confirm');
        spawnPixelParticles(target.x, target.y + 0.4, target.z, vfxAtlas.starGlint, 8, 2.4, 0.55, 4.2, 5.0);
        sim.dmgPops.push({
          id: sim.nextId++,
          wx: target.x,
          wy: target.y + 1.4,
          wz: target.z,
          text: healAmt > 0 ? `+22G +${healAmt}HP` : '+22G +4EXP',
          color: '#ffe066',
          life: 0.85,
        });
        showBanner('🍄 采摘了新鲜野生蘑菇！获得 +22 金币与活力补给！', 2000);
        return;
      }
      if (target.kind === 'berry_tree') {
        target.cooldown = 48;
        target.mesh.userData.shakeTimer = 1.0;
        if (target.extraMesh) target.extraMesh.visible = false;
        sim.healCharges = Math.min(9, sim.healCharges + 1);
        sim.coins += 26;
        sim.xp += 6;
        sound.play('happy');
        const canopyY = target.extraMesh ? target.extraMesh.position.y : target.y + 2.1;
        spawnPixelParticles(target.x, canopyY, target.z, vfxAtlas.starGlint, 10, 3.0, 0.72, 4.5, 6.2);
        sim.dmgPops.push({
          id: sim.nextId++,
          wx: target.x,
          wy: Math.min(canopyY + 0.3, target.y + 4.2),
          wz: target.z,
          text: '+1 树果伤药 +26G',
          color: '#69db7c',
          life: 0.9,
        });
        showBanner('🍎 摇落树上树果！伤药补给 +1，金币 +26！', 2200);
        return;
      }
      if (target.kind === 'road_supply') {
        target.cooldown = 75;
        target.mesh.visible = false;
        sim.healCharges = Math.min(9, sim.healCharges + 1);
        sim.coins += 45;
        sim.xp += 10;
        onUpdateMeta?.((prev) => ({ ...prev, stardust: prev.stardust + 8 }));
        sound.play('levelup');
        spawnPixelParticles(target.x, target.y + 0.85, target.z, vfxAtlas.starGlint, 14, 3.4, 0.72, 5.2, 6.4);
        sim.dmgPops.push({
          id: sim.nextId++,
          wx: target.x,
          wy: target.y + 1.6,
          wz: target.z,
          text: '+1 伤药 +45G +8星沙',
          color: '#ffd43b',
          life: 0.95,
        });
        showBanner('🧰 开启公路专属补给箱！获得 应急伤药 +1、金币 +45、星沙 +8！', 2400);
        return;
      }
      if (target.kind === 'ore_rock') {
        target.hp -= 1;
        target.mesh.userData.shakeTimer = 1.0;
        sound.play('hit');
        spawnPixelParticles(target.x, target.y + 0.6, target.z, vfxAtlas.starGlint, 7, 2.6, 0.5, 4.8, 6.0);
        if (target.hp > 0) {
          const shrink = 0.82 + (target.hp / target.maxHp) * 0.18;
          target.mesh.scale.set(
            target.baseScaleX * shrink,
            target.baseScaleY * shrink,
            (target.baseScaleZ ?? target.baseScaleX) * shrink,
          );
          sim.dmgPops.push({
            id: sim.nextId++,
            wx: target.x,
            wy: target.y + 1.3,
            wz: target.z,
            text: `敲击体素矿石 (${target.hp}/${target.maxHp})`,
            color: '#74c0fc',
            life: 0.65,
          });
        } else {
          target.cooldown = 65;
          target.mesh.visible = false;
          sim.coins += 55;
          sim.xp += 12;
          onUpdateMeta?.((prev) => ({ ...prev, stardust: prev.stardust + 10 }));
          sound.play('levelup');
          spawnPixelParticles(target.x, target.y + 0.7, target.z, vfxAtlas.starGlint, 14, 3.8, 0.75, 5.8, 7.0);
          sim.dmgPops.push({
            id: sim.nextId++,
            wx: target.x,
            wy: target.y + 1.6,
            wz: target.z,
            text: '+10 星沙 +55G!',
            color: '#ffe066',
            life: 0.95,
          });
          showBanner('⛏️ 敲碎体素晶簇矿石！收获 星星沙子 +10、金币 +55！', 2400);
        }
      }
    }
  };

  if (executeInteractActionRef) {
    executeInteractActionRef.current = (idx: number) => runActionAtIndex(idx);
  }
  triggerInteractRef.current = closestTownPoint || closestNode ? () => runActionAtIndex() : null;

  const pFaceX = Math.sin(sim.facingAngle);
  const pFaceZ = Math.cos(sim.facingAngle);
  const pRelFwd = pFaceX * camFwdX + pFaceZ * camFwdZ;
  const pRelRight = pFaceX * camRightX + pFaceZ * camRightZ;
  const dirKey: FacingDir =
    Math.abs(pRelRight) > Math.abs(pRelFwd)
      ? pRelRight >= 0
        ? 'right'
        : 'left'
      : pRelFwd >= 0
        ? 'up'
        : 'down';
  const strideFrame = Math.floor(sim.walkDist * 1.6) % 2;
  const idleFrame = Math.floor(sim.elapsed * 2.2) % 2;
  const isAirborne = sim.py > groundY + 0.22;
  const frameKey = isAirborne
    ? `${dirKey}_jump`
    : mLen > 0.08
      ? `${dirKey}_${strideFrame}`
      : `${dirKey}_idle${idleFrame}`;
  const activeMount = !activeInteriorNow ? mountRuntime?.spec ?? null : null;
  if (activeMount && mountSprite && mountSpriteMat) {
    // 1. Sample Mount's 8-direction PMD walking/galloping/swimming/flying sprite frame!
    const pmdDirIdx = pickPmdDirIndex(pRelFwd, pRelRight);
    const mountMoving = mLen > 0.08 || activeMount.domain === 'sky' || activeMount.domain === 'water';
    if (mountRuntime.pmdSheet?.ready) {
      const mTex = samplePmd8DirFrame(
        mountRuntime.pmdSheet,
        pmdDirIdx,
        mountMoving ? sim.elapsed * (mLen > 0.08 ? 1.45 : 0.8) : 0,
      );
      if (mTex) mountSpriteMat.map = mTex;
    } else if (mountRuntime.fallbackTex) {
      mountSpriteMat.map = mountRuntime.fallbackTex;
    }

    // 2. Elastic Poké Ball summon pop-in scale + lively gallop / surf / wing-beat motion!
    const summonProg = mountRuntime.summonAnim > 0 ? 1 - mountRuntime.summonAnim / 0.28 : 1;
    const summonPop = summonProg < 1 ? 0.35 + Math.sin(summonProg * Math.PI * 0.7) * 0.78 : 1;
    const baseMs = activeMount.mountScale * summonPop;
    const flipMountX = !mountRuntime.pmdSheet?.ready && pRelRight < -0.1 ? -1 : 1;
    const mountBob =
      activeMount.domain === 'sky'
        ? Math.sin(sim.elapsed * 5.2) * 0.24
        : activeMount.domain === 'water'
          ? Math.sin(sim.elapsed * 4.0) * 0.14
          : mLen > 0.08 && !isAirborne
            ? Math.abs(Math.sin(sim.walkDist * 2.2)) * 0.22
            : Math.sin(sim.elapsed * 2.8) * 0.04;
    const mountTiltZ =
      mLen > 0.08
        ? Math.sin(sim.walkDist * 2.2) * (activeMount.domain === 'sky' ? 0.055 : 0.048)
        : 0;
    const mountBaseY = activeMount.domain === 'water' ? sim.py - 0.22 : sim.py - 0.04;

    mountSprite.visible = true;
    mountSprite.scale.set(baseMs * flipMountX, baseMs, 1);
    mountSprite.position.set(sim.px, mountBaseY + mountBob, sim.pz);
    mountSprite.rotation.set(bbTiltX * 0.35, camYawNow, mountTiltZ, 'YXZ');

    // 3. Seat the Trainer directly ON the Pokémon's saddle / shell / belly / crest!
    const seatFrame = heroFrames[`${dirKey}_idle0`] ?? heroFrames[`${dirKey}_0`] ?? heroFrames.down_idle0;
    playerSpriteMat.map = seatFrame;
    const riderPopY = summonProg < 1 ? (1 - summonProg) * 0.9 : 0;
    // Slight camera-forward bias (0.12m) guarantees the rider cleanly layers IN FRONT of the mount without z-fighting!
    const seatX = sim.px - camFwdX * 0.12;
    const seatZ = sim.pz - camFwdZ * 0.12;
    playerSprite.scale.set(2.22, 2.48, 1);
    playerSprite.position.set(seatX, mountBaseY + mountBob + activeMount.riderOffsetY + riderPopY, seatZ);
    playerSprite.rotation.set(bbTiltX * 0.35, camYawNow, mountTiltZ * 0.85, 'YXZ');

    // 4. Mount casts the dynamic shadow; hide standalone player shadow while seated!
    if (playerShadow) playerShadow.visible = false;
    if (mountShadow) {
      mountShadow.visible = true;
      updateDynamicSpriteShadow3D(mountShadow, mountSprite, {
        worldX: sim.px,
        worldY: groundY,
        worldZ: sim.pz,
        airHeight: Math.max(0, sim.py - groundY + mountBob),
        indoor: false,
      });
    }

    // 5. Species-authentic Mount Trail Particles (Flame embers / Water foam / Electric sparks / Rock dust / Sky wind)!
    if (mLen > 0.1) {
      mountRuntime.trailAcc = (mountRuntime.trailAcc ?? 0) + dt;
      const trailInterval = activeMount.domain === 'sky' ? 0.09 : 0.11;
      if (mountRuntime.trailAcc >= trailInterval) {
        mountRuntime.trailAcc = 0;
        const backX = sim.px - pFaceX * 1.1;
        const backZ = sim.pz - pFaceZ * 1.1;
        const trailTex =
          activeMount.trailKind === 'flame'
            ? vfxAtlas.emberPuff
            : activeMount.trailKind === 'spark'
              ? vfxAtlas.electricSpark
              : activeMount.trailKind === 'water' || activeMount.trailKind === 'wind'
                ? vfxAtlas.starGlint
                : vfxAtlas.koPuff;
        spawnPixelParticles(
          backX,
          mountBaseY + (activeMount.domain === 'sky' ? 0.8 : 0.25),
          backZ,
          trailTex,
          activeMount.trailKind === 'flame' ? 2 : 1,
          activeMount.domain === 'sky' ? 3.2 : 2.4,
          0.52,
          2.2,
          4.8,
        );
      }
    }
  } else {
    if (mountSprite) mountSprite.visible = false;
    if (mountShadow) mountShadow.visible = false;
    playerSprite.scale.set(2.55, 2.85, 1);
    playerSpriteMat.map = heroFrames[frameKey] ?? heroFrames[`${dirKey}_0`] ?? heroFrames.down_idle0;
    const walkBob = mLen > 0.08 && !isAirborne ? Math.abs(Math.sin(sim.walkDist * 2.8)) * 0.16 : 0;
    const walkTiltZ = mLen > 0.08 && !isAirborne ? Math.sin(sim.walkDist * 2.8) * 0.042 : 0;
    playerSprite.position.set(sim.px, sim.py + walkBob + 0.02, sim.pz);
    playerSprite.rotation.set(bbTiltX * 0.35, camYawNow, walkTiltZ, 'YXZ');
    if (playerShadow) {
      playerShadow.visible = true;
      updateDynamicSpriteShadow3D(playerShadow, playerSprite, {
        worldX: sim.px,
        worldY: groundY,
        worldZ: sim.pz,
        airHeight: Math.max(0, sim.py - groundY + walkBob),
        indoor: Boolean(activeInteriorNow),
      });
    }
  }
  syncVehicleDrivers3D(camYawNow, bbTiltX, camFwdX, camFwdZ, camRightX, camRightZ, sim.elapsed);

  if (mLen > 0.12 && !isAirborne) {
    const prevStepIdx = Math.floor((sim.walkDist - mLen) * 0.42);
    const curStepIdx = Math.floor(sim.walkDist * 0.42);
    if (curStepIdx > prevStepIdx) {
      const terrainBelow = getTerrainHeight3D(sim.px, sim.pz);
      if (terrainBelow < WATER_LEVEL_3D + 0.06 && sim.py <= WATER_LEVEL_3D + 0.6) {
        spawnPixelParticles(sim.px, sim.py - 0.55, sim.pz, vfxAtlas.waterDrop, 3, 2.2, 0.42, 1.8, 9.5);
        spawnGroundDecalWave(sim.px, Math.max(WATER_LEVEL_3D + 0.04, sim.py), sim.pz, vfxAtlas.waterWaveDecal, 2.1, 0.34);
      } else {
        spawnPixelParticles(sim.px, sim.py - 0.62, sim.pz, vfxAtlas.koPuff, 2, 1.35, 0.36, 0.9, 4.2);
      }
    }
  }

  // Directional sun/moon position & shadow target are authoritatively maintained by
  // `applyLiveSolarAtmosphere` above; do not overwrite them with a hardcoded direction here.

  const cb = metaBonusesRef.current;
  if (cb.regenPerSec > 0 && sim.hp > 0 && sim.hp < sim.maxHp) {
    sim.hp = Math.min(sim.maxHp, sim.hp + cb.regenPerSec * dt);
  }
  if (cb.mistyHealLv > 0 && sim.hp > 0 && sim.hp < sim.maxHp && Math.floor(sim.elapsed / 12) > Math.floor((sim.elapsed - dt) / 12)) {
    const healAmt = Math.round(sim.maxHp * (cb.mistyHealLv * 0.018 * (cb.mistyHealLv >= 5 ? 1.5 : 1)));
    sim.hp = Math.min(sim.maxHp, sim.hp + healAmt);
    spawnGroundDecalWave(sim.px, sim.py, sim.pz, vfxAtlas.healCircleDecal, 3.6, 0.5);
  }
  if (!inTownPeaceZone && cb.mistyTideLv > 0 && Math.floor(sim.elapsed / (cb.mistyTideLv >= 5 ? 4.2 : 6.0)) > Math.floor((sim.elapsed - dt) / (cb.mistyTideLv >= 5 ? 4.2 : 6.0))) {
    const rad = cb.mistyTideLv >= 5 ? 8.2 : 5.2;
    const dmg = Math.round((40 + cb.mistyTideLv * 18) * sim.atkMult);
    spawnGroundDecalWave(sim.px, sim.py, sim.pz, vfxAtlas.waterWaveDecal, rad * 1.4, 0.45);
    sound.play('water');
    for (const en of sim.enemies) {
      if (en.hp > 0 && Math.hypot(en.x - sim.px, en.z - sim.pz) < rad) {
        damageEnemy3D(en, dmg, '#4dabf7');
      }
    }
  }
  return { closestTownPoint, activeTownNow, activeInteriorNow, closestNode, inTownPeaceZone };
}
