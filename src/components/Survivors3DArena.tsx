import { stepArenaCombatSimulation3D } from './arena3d/arenaCombatTick3D';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { computeBattleStats } from '../data/battleMoves';
import { ROOM_CATALOG, SPECIES_CATALOG, getGrowthStage, getPokemonCryId, getPokemonWorldScale3D } from '../data/catalog';
import { DEFAULT_TACTICAL_CONFIG, DIFFICULTIES, MAP_REGIONS, POKEMON_COMBAT_ROLES, SURVIVOR_SKILLS, WATER_LEVEL_3D, WORLD_SECTOR_SIZE, WORLD_TOWNS_3D, clearTerrainHeightCache3D, getLearnableSkillsForPokemon, getPokemonCombatRole, getRawNaturalTerrainHeight3D, getTerrainHeight3D, getUrbanRegions3D, getWalkableSurfaceHeight3D, isNearAnyRoadOrRailForFlora3D, isRogueWildernessMode3D, registerActiveTownRoadLayouts3D, setRogueWildernessSeed3D, setWalkableBuildingFloorZones3D, type DifficultyId, type PokemonCombatRole, type SafeZone3D, type SurvivorSkillId, type SurvivorsGameMode, type TacticalConfig } from '../data/survivorsTactics';
import { computeSquadStrength3D } from '../data/dynamicDifficulty3D';
import { MAX_FOLLOWER_SKILLS, applySkillUpgradeAspect, buildDynamicLevelChoices, createInitialSkillUpgradeState, describeSkillUpgradeChoice, formatSkillUpgradeSummary, getSkillUpgradeState, getStarterSkillForFollower } from '../data/runSkillUpgrades3D';
import { BIOME_PALETTES, createHorizonBackdropMesh, createPixelWaterMaterial, createSculptedTerrainMaterial, getAnimatedGifTextures, getBiomeTextures, getHeroSpriteFrames, markAllCharacterTexturesNeedsUpdate, syncTerrainDestructionUniforms3D, syncTerrainGeoUniforms3D, syncTerrainSkillLights3D, syncTerrainTunnelUniforms3D, syncUrbanTerrainUniforms3D, type AnimatedSpriteSheet3D, type BiomeId } from '../data/worldTextures3D';
import { getSeamlessBiomeAt3D } from '../data/textures3d/terrainShader3D';
import { computeInstantKickoffWaypoints3D, createAutoWalkPathJob3D, findForwardSpliceIndex3D, type AutoNavBuildingPortalInfo, type AutoNavWaypoint, type IncrementalAutoPathJob3D } from '../utils/autoPathfinder3D';
import { CAM_MODE_LIST, CAM_MODE_SPECS, createCameraRigSmoothState, updatePhysicalCameraRig3D } from '../utils/cameraRig3D';
import { advanceGroundJump, cameraRelativeMovement, GAME_JUMP_VELOCITY } from '../utils/cameraRigShared3D';
import { solarKeyDirection, computeAcceleratedDayMinutes, computeSolarDayNight, type SolarDayNightState } from '../utils/solarDayNight3D';
import { ROGUE_WEATHER_CYCLE_REAL_SEC, resolveRogueDynamicWeather3D } from '../utils/rogueDynamicWeather3D';
import { PHYSICAL_BIOME_LABELS_ZH, getActiveRogueWorldMap3D, sampleRogueGeography3D } from '../world3d/rogueWorldGen3D';
import { extractDexIdFromSpriteUrl, getPmd8DirSheet, markAllPmdTexturesNeedsUpdate, type Pmd8DirSheet3D } from '../data/pmdSprites3D';
import { DEFAULT_GEO_ORIGIN, GEO_UNITS_PER_KM, geoToWorld, getActiveGeoTerrainOrigin, getProjectedGeoCities, hasLocalDemCoverage, prefetchGeoDetailAround, setActiveGeoTerrainOrigin, subscribeGeoDemLoaded, worldToGeo, worldYToRealMeters3D } from '../data/geoTerrain3D';
import { getCompiledInterCityNetwork } from '../utils/interCityHighwayGraph';
import { clearWorldCheckpoint, getActiveWorldCheckpointSlot, loadWorldCheckpoint, saveWorldCheckpoint, setActiveCareSessionFlag, wasActiveCareSessionOpen } from '../utils/worldCheckpoint';
import { clearWorldDestructionForSlot, loadWorldDestructionForSlot, saveWorldDestructionForSlot } from '../utils/worldDestructionStore';
import { createInterCityHighwayStreamer3D } from '../world3d/interCityHighway3D';
import { createWeatherVisuals3D } from '../world3d/weatherVisuals3D';
import { InteractionDismissals } from '../world3d/interactionDismissals';
import { DEFAULT_WORLD_TOUR_STATE, WORLD_CITIES, getDefaultHomeByLanguage, type WorldCityDef } from '../data/worldTour';
import { type WorldLaunchPayload } from './WorldMapOverlay';
import { DEFAULT_GAME_PREFS, DEFAULT_TRAINER_PROFILE, type CameraFollowMode, type GamePrefs, type PetRecord, type PetSkinId, type RoomThemeId, type SpeciesId, type TrainerProfile } from '../types/pet';
import { tagSceneCategory3D } from '../world3d/pixelStylePipeline3D';
import { createPixelStyleRuntime3D } from '../world3d/pixelStyleRuntime3D';
import { createPixelSplatVfx3D } from '../world3d/pixelSplatVfx3D';
import { createWorldDestructionManager3D, setActiveWorldDestructionManager3D, type DestructionWeatherContext } from '../world3d/worldDestructionState3D';
import { createPhysicalParticleField3D, PARTICLE_KIND, type ParticleEnemyTarget } from '../world3d/physicalParticleField3D';
import {
  createPhysicalSkillVfx3D,
  getSkillCastRootDurationSec3D,
  resolveSkillWorldImpactDelaySec3D,
} from '../world3d/physicalSkillVfx3D';
import { createWorldSurfaceAccumulation3D, setActiveWorldSurfaceAccumulation3D } from '../world3d/worldSurfaceAccumulation3D';
import { createTerrainTunnelManager3D, setActiveTerrainTunnelManager3D } from '../world3d/terrainTunnelCarve3D';
import { applySkillToWorldDestruction3D, resolveSkillScaleTier3D } from '../world3d/worldSkillInteraction3D';
import { resolveMoveImpactImpulse3D } from '../world3d/moveVisualSignature3D';
import { createDestructibleSkillConstructManager3D } from '../world3d/destructibleSkillConstructs3D';
import { createOrganicAreaField3D, disposeOrganicAreaField3D } from '../world3d/organicAreaField3D';
import { canAccessOpenWorldAdventure, getDevGrants, isDevCheatActive, isDevModeEnabled, isDevVirtualPetId } from '../utils/devMode';
import { HERO_ROSTER, LAB_UPGRADES, computeMetaCombatBonuses, countClaimableBounties, ensureFreshMetaProgress, getHeroDef, getLabUpgradeCost, getSkinDef, getUnlockedTrainerTags, rerollBountySlot, type HeroId, type LabUpgradeId, type MetaProgressState } from '../data/metaProgression';
import { type AppLang } from '../data/i18n';
import { LATEST_TICKER_ANNOUNCEMENTS } from './MetaOverlays';
import { PokeballShutterOverlay, dismissInitialBootPokeballCurtain, setBootCurtainProgress, type PokeballShutterState } from './PokeballShutterOverlay';
import { type LiveMapSnapshot, type ScenicMountainSpot } from './WorldMapHud';
import { getPetBondInfo, type SurvivorsResultPayload } from '../utils/petEngine';
import { getRegionalBgmPlaylist, sound, type BgmPlayerState, type BgmTrackId } from '../utils/sound';
import { clearTownLayoutCache, hashCitySeed } from '../utils/townStreetGen';
import { buildInterTownRoadNetwork3D, buildProceduralTown3D, clearNightReactiveHooks, resolveTownWallCollisions, setGlobalNightLampGlow3D, type ProceduralTownInstance } from '../utils/townBuilder3D';
import { createRenderedTerrainSampler, setRenderedTerrainSampler } from '../world3d/renderedTerrain3D';
import { setRoadTerrainGrid } from '../world3d/roadKitSurface';
import { urbanGroundWeight } from '../world3d/urbanGround3D';
import { createWeatherFloraMaterial3D, syncGlobalFloraWeather3D } from '../world3d/weatherFloraMaterial3D';
import { buildFallbackWeather, buildWeatherInfo, fetchLiveWeatherAt, getWeatherAtmosphereProfile, resolveGeoSeason, type GeoSeasonInfo, type LiveWeatherInfo, type WeatherIntensity, type WeatherKind } from '../utils/weatherSystem';
import { BILLBOARD_PITCH_TILT, MAX_CAM_PITCH, MAX_FOLLOWERS, UPRIGHT_QUAD_GEO, createSafeZone3DMesh, isCombatTargetableEnemy3D, removeEnemyClearZoneRing3D, type ActiveCapture3D, type ActiveFollower, type ArenaScreenPhase, type Enemy3D, type FloatingTag2D, type FollowerReportRow, type LevelChoice, type Loot3D, type MonsterQuality, type Projectile3D, type RunResultSummary, type Survivors3DArenaProps, type Vfx3D } from './arena3d/arenaTypesAndProps';
import { canPokemonFlyMount3D, canPokemonJetCruise3D, canPokemonLandMount3D, canPokemonSurfMount3D, computeMaxMountStamina3D, evaluateMountRamImpact3D, evaluateMountTerrainAffinity3D, getMountFatigueSpeedMult3D, resolveBestMountForDomain3D, resolveMountTerrainKind3D, stepMountStamina3D, type ActiveMountSpec3D, type MountDomain3D } from '../data/pokemonMounts3D';
import { createDynamicSpriteShadowMesh, disposeDynamicSpriteShadowMesh, syncGlobalShadowActiveLamps3D, syncGlobalSpriteShadowEnvironment3D } from '../world3d/dynamicSpriteShadow3D';
import { createSkillAtmosphereController3D } from '../world3d/skillAtmosphereWeather3D';
import { setGlobalVehicleInteriorLight3D, setVehicleInteriorLightMode3D } from '../world3d/vehicleInteriorLights3D';
import { setupHubWildlifeDiorama3D } from './arena3d/arenaWildlifeDiorama3D';
import { createAwakeningCrown3D, disposeAwakeningCrown3D } from '../data/awakeningVfx3D';
import { AWAKENING_PACT_CATALOG, type AwakeningPactId } from '../data/awakeningSynergies';
import type { AwakeningFormDef } from '../data/awakeningForms';
import { createArenaCombatActions3D } from './arena3d/arenaCombatActions3D';
import { ArenaHubAndMapOverlay } from './arena3d/ArenaHubAndMapOverlay';
import { ArenaPlayingHudOverlay } from './arena3d/ArenaPlayingHudOverlay';
import { ArenaRunModalsOverlay } from './arena3d/ArenaRunModalsOverlay';
import {
  type ActiveBusStopModalState,
  type LiveWorldBubble,
  type NearbyActionMenuState,
  type ProjectedBubble2D,
} from './arena3d/ArenaTownSocialAndBusOverlay';
import { useArenaKeyboardHotkeys } from './arena3d/useArenaHotkeys';
import { createArenaFloraStreamer3D } from './arena3d/arenaFloraStreamer3D';
import { renderHubDioramaFrame3D } from './arena3d/arenaHubIdleLoop3D';
import { stepArenaTownAndWorldNodes3D } from './arena3d/arenaTownAndWorldStep3D';
import { stepArenaCaptureCinema3D, stepArenaHudProjection3D } from './arena3d/arenaHudAndCinemaStep3D';
/**
 * Whether the Homepage / Hub (`phase !== 'playing'`) loads the Real-Earth live city map by default.
 * Kept `false` while cities / Open World are not yet open to players — displays a fast-loading
 * 3D pixel wilderness meadow diorama instead. Flip to `true` when real-time cities open!
 */
export const HUB_USE_LIVE_CITY_MAP = false;

export const Survivors3DArena: React.FC<Survivors3DArenaProps> = ({
  save,
  pet,
  analogVecRef,
  externalPaused = false,
  onFinish,
  onHealParty,
  onSpendCoinsInRun,
  onCaptureBoss,
  onShowCaptureInHandheld,
  onSyncWorldMapData,
  onOpenPokemonManager,
  onSyncTacticsBridge,
  onUpdateProfile,
  onUpdatePrefs,
  onUpdateMeta,
  onBuyFood,
  onBuyAccessory,
  onBuyPokeball,
  onPullGacha,
  onPullGachaTen,
  onUpdatePetConfig,
  onBackLayerActiveChange,
  onRegisterBackHandler,
  isFullscreen = false,
  onToggleFullscreen,
  onToggleBgm,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const meta = ensureFreshMetaProgress(save.meta);
  const metaRef = useRef<MetaProgressState>(meta);
  metaRef.current = meta;
  const realPetsCount = save.pets.filter((p) => !isDevVirtualPetId(p.id)).length;
  const savePetsCountRef = useRef(realPetsCount);
  savePetsCountRef.current = realPetsCount;
  const [selectedBallId, setSelectedBallId] = useState<RoomThemeId>('pokeball_room');
  const [ballPickerOpen, setBallPickerOpen] = useState(false);
  const selectedBallIdRef = useRef<RoomThemeId>('pokeball_room');
  selectedBallIdRef.current = selectedBallId;
  const [selectedQuickItemId, setSelectedQuickItemId] = useState<import('../data/buffAndStatus3D').QuickBattleItemId>('super_potion');
  const [itemPickerOpen, setItemPickerOpen] = useState(false);
  const selectedQuickItemIdRef = useRef<import('../data/buffAndStatus3D').QuickBattleItemId>('super_potion');
  selectedQuickItemIdRef.current = selectedQuickItemId;
  useEffect(() => {
    if (selectedBallId === 'pokeball_room') return;
    const stillHeld =
      save.unlockedRooms.includes(selectedBallId) || (save.ballStock?.[selectedBallId] ?? 0) > 0;
    if (!stillHeld) {
      setSelectedBallId('pokeball_room');
    }
  }, [selectedBallId, save.unlockedRooms, save.ballStock]);
  const dockRowRef = useRef<HTMLDivElement | null>(null);
  const [visibleDockCount, setVisibleDockCount] = useState(8);
  const metaBonuses = computeMetaCombatBonuses(meta);
  const metaBonusesRef = useRef(metaBonuses);
  metaBonusesRef.current = metaBonuses;
  const maxFollowers = MAX_FOLLOWERS + metaBonuses.extraSquadSlots;
  const maxFollowersRef = useRef(maxFollowers);
  maxFollowersRef.current = maxFollowers;
  const activeHeroDef = getHeroDef(meta.activeHero);
  const claimableBountyCount = countClaimableBounties(meta);

  const lang: AppLang = (save.prefs?.language ?? 'zh') as AppLang;
  const cycleLanguage = () => {
    const order: AppLang[] = ['zh', 'en', 'ja'];
    const next = order[(order.indexOf(lang) + 1) % order.length];
    sound.play('cursor');
    onUpdatePrefs?.({ language: next });
  };

  // Hub Meta Overlays (Shop, Lab, Bounties, News, Guide, Feedback) with Bidirectional Close Animations!
  const [hubModal, setHubModal] = useState<'none' | 'shop' | 'lab' | 'bounties' | 'news' | 'guide' | 'feedback' | 'more'>('none');
  const hubModalRef = useRef(hubModal);
  hubModalRef.current = hubModal;
  const [labInitialTab, setLabInitialTab] = useState<'universal' | 'heroes' | 'badges'>('universal');
  const openHeroOrBadgeOverlay = (targetTab: 'heroes' | 'badges' | 'universal') => {
    if (document.pointerLockElement) {
      try {
        document.exitPointerLock?.();
      } catch {
        // ignore
      }
    }
    sound.play('confirm');
    setLabInitialTab(targetTab);
    setHubModal('lab');
  };

  useEffect(() => {
    const onOpenLabEvt = (e: Event) => {
      const detail = (e as CustomEvent<{ tab?: 'heroes' | 'badges' | 'universal' }>).detail;
      const targetTab = detail?.tab ?? 'universal';
      setLabInitialTab(targetTab);
      setHubModal('lab');
    };
    window.addEventListener('poke-pocket:open-lab', onOpenLabEvt);
    return () => window.removeEventListener('poke-pocket:open-lab', onOpenLabEvt);
  }, []);
  const [inRunTownShopOpen, setInRunTownShopOpen] = useState(false);
  const inRunTownShopOpenRef = useRef(false);
  inRunTownShopOpenRef.current = inRunTownShopOpen;
  const [liveWeather, setLiveWeather] = useState<LiveWeatherInfo>(() =>
    buildFallbackWeather(31.23, 121.47, '上海'),
  );
  const liveWeatherRef = useRef<LiveWeatherInfo>(liveWeather);
  liveWeatherRef.current = liveWeather;
  const [mobilePartyOpen, setMobilePartyOpen] = useState(false);
  const [closingHubModal, setClosingHubModal] = useState(false);
  const [newsTickerIdx, setNewsTickerIdx] = useState(0);
  const closeHubModal = () => {
    if (hubModal === 'none' || closingHubModal) return;
    sound.play('cancel');
    setClosingHubModal(true);
    window.setTimeout(() => {
      setClosingHubModal(false);
      setHubModal('none');
    }, 175);
  };

  const handleBuyLabUpgrade = (id: LabUpgradeId) => {
    const def = LAB_UPGRADES.find((u) => u.id === id);
    if (!def) return;
    const curLv = meta.labLevels[id] ?? 0;
    if (curLv >= def.maxLevel) return;
    const cost = getLabUpgradeCost(def, curLv);
    const freeStardust = isDevModeEnabled() && getDevGrants().infiniteStardust;
    if (!freeStardust && meta.stardust < cost) {
      sound.play('error');
      return;
    }
    sound.play('levelup');
    onUpdateMeta?.((prev) => ({
      ...prev,
      stardust: freeStardust ? prev.stardust : Math.max(0, prev.stardust - cost),
      labLevels: { ...prev.labLevels, [id]: curLv + 1 },
    }));
  };

  const handleUnlockOrSelectHero = (heroId: HeroId) => {
    const def = HERO_ROSTER.find((h) => h.id === heroId);
    if (!def) return;
    if (meta.unlockedHeroes.includes(heroId)) {
      sound.play('confirm');
      onUpdateMeta?.((prev) => ({ ...prev, activeHero: heroId }));
      return;
    }
    const freeStardust = isDevModeEnabled() && getDevGrants().infiniteStardust;
    if (!freeStardust && meta.stardust < def.unlockCost) {
      sound.play('error');
      return;
    }
    sound.play('hatch');
    onUpdateMeta?.((prev) => ({
      ...prev,
      stardust: freeStardust ? prev.stardust : Math.max(0, prev.stardust - def.unlockCost),
      unlockedHeroes: [...prev.unlockedHeroes, heroId],
      activeHero: heroId,
    }));
  };

  const handleUpgradeHeroSkill = (heroId: HeroId, skillId: string) => {
    const def = HERO_ROSTER.find((h) => h.id === heroId);
    const sk = def?.skills.find((s) => s.id === skillId);
    if (!def || !sk || !meta.unlockedHeroes.includes(heroId)) return;
    const curLv = meta.heroSkillLevels[skillId] ?? 0;
    if (curLv >= sk.maxLevel) return;
    const cost = sk.baseCost + curLv * sk.costStep;
    const freeStardust = isDevModeEnabled() && getDevGrants().infiniteStardust;
    if (!freeStardust && meta.stardust < cost) {
      sound.play('error');
      return;
    }
    sound.play(curLv + 1 >= sk.maxLevel ? 'hatch' : 'levelup');
    onUpdateMeta?.((prev) => ({
      ...prev,
      stardust: freeStardust ? prev.stardust : Math.max(0, prev.stardust - cost),
      heroSkillLevels: { ...prev.heroSkillLevels, [skillId]: curLv + 1 },
    }));
  };

  const handleClaimBounty = (kind: 'daily' | 'weekly', slotIdx: number) => {
    const list = kind === 'daily' ? meta.dailyBounties : meta.weeklyBounties;
    const b = list[slotIdx];
    if (!b || b.claimed || b.progress < b.target) return;
    sound.play('coin');
    onUpdateMeta?.((prev) => {
      const nextList = (kind === 'daily' ? prev.dailyBounties : prev.weeklyBounties).map((it, idx) =>
        idx === slotIdx ? { ...it, claimed: true } : it,
      );
      return kind === 'daily'
        ? { ...prev, stardust: prev.stardust + b.rewardStardust, dailyBounties: nextList }
        : { ...prev, stardust: prev.stardust + b.rewardStardust, weeklyBounties: nextList };
    });
  };

  const handleRerollBounty = (kind: 'daily' | 'weekly', slotIdx: number) => {
    sound.play('cursor');
    onUpdateMeta?.((prev) => rerollBountySlot(prev, kind, slotIdx));
  };

  const handleClaimBonusChest = (kind: 'daily' | 'weekly') => {
    sound.play('hatch');
    if (kind === 'daily') {
      onUpdateMeta?.(
        (prev) => ({
          ...prev,
          stardust: prev.stardust + 80,
          dailyStreak: prev.dailyStreak + 1,
          dailyBonusClaimed: true,
        }),
        120,
      );
    } else {
      onUpdateMeta?.(
        (prev) => ({
          ...prev,
          stardust: prev.stardust + 450,
          weeklyBonusClaimed: true,
        }),
        500,
      );
    }
  };

  // Saved Battle Squad Presets (3 Saveable Teams — Replaces single "Starter" concept!)
  const defaultTeamIds = save.pets.filter((p) => !p.isSleeping).slice(0, 6).map((p) => p.id);
  const squadPresets =
    meta.squadPresets && meta.squadPresets.length >= 3
      ? meta.squadPresets
      : [
          { id: 'sq_1', name: '队伍 1', petIds: defaultTeamIds },
          { id: 'sq_2', name: '队伍 2', petIds: defaultTeamIds.slice(0, 3) },
          { id: 'sq_3', name: '队伍 3', petIds: defaultTeamIds.slice(0, 3) },
        ];
  const activeSquadIdx = Math.min(squadPresets.length - 1, Math.max(0, meta.activeSquadIdx ?? 0));
  const activeSquadPreset = squadPresets[activeSquadIdx] ?? squadPresets[0];
  const activeSquadPets = activeSquadPreset.petIds
    .map((id) => save.pets.find((p) => p.id === id))
    .filter((p): p is PetRecord => p !== undefined && !p.isSleeping);
  const effectiveSquadPets =
    activeSquadPets.length > 0
      ? activeSquadPets
      : save.pets.filter((p) => !p.isSleeping).slice(0, 6);
  const [squadEditorOpen, setSquadEditorOpen] = useState(false);
  const [closingSquadEditor, setClosingSquadEditor] = useState(false);
  const closeSquadEditor = () => {
    if (!squadEditorOpen || closingSquadEditor) return;
    sound.play('cancel');
    setClosingSquadEditor(true);
    window.setTimeout(() => {
      setClosingSquadEditor(false);
      setSquadEditorOpen(false);
    }, 165);
  };
  const selectSquadPreset = (idx: number) => {
    sound.play('cursor');
    onUpdateMeta?.((prev) => ({
      ...prev,
      squadPresets,
      activeSquadIdx: idx,
    }));
  };
  const togglePetInActiveSquad = (petId: string) => {
    const curIds = activeSquadPreset.petIds.filter((id) => save.pets.some((p) => p.id === id));
    const exists = curIds.includes(petId);
    if (exists && curIds.length <= 1) {
      sound.play('error');
      return;
    }
    if (!exists && curIds.length >= maxFollowers) {
      sound.play('error');
      return;
    }
    sound.play('confirm');
    const nextIds = exists ? curIds.filter((id) => id !== petId) : [...curIds, petId];
    const nextPresets = squadPresets.map((sq, i) =>
      i === activeSquadIdx ? { ...sq, petIds: nextIds } : sq,
    );
    onUpdateMeta?.((prev) => ({
      ...prev,
      squadPresets: nextPresets,
      activeSquadIdx,
    }));
  };

  // Level-up Draft Reroll / Skip / Banish Controls
  const [rerollsLeft, setRerollsLeft] = useState(0);
  const [banishMode, setBanishMode] = useState(false);
  const banishedIdsRef = useRef<Set<string>>(new Set());
  const passiveLevelsRef = useRef<Record<string, number>>({});
  const activeAwakeningPactsRef = useRef<Set<AwakeningPactId>>(new Set());
  const activateFollowerAwakeningRef = useRef<
    | ((
        f: ActiveFollower,
        durationSec: number,
        opts?: { forceTerastal?: boolean; permanent?: boolean; explicitForm?: AwakeningFormDef },
      ) => AwakeningFormDef | null)
    | null
  >(null);
  const rebuildChoicesRef = useRef<(() => LevelChoice[]) | null>(null);

  const trainerProfile: TrainerProfile = {
    ...DEFAULT_TRAINER_PROFILE,
    ...(save.trainerProfile ?? {}),
  };
  const [profileOpen, setProfileOpen] = useState(false);
  const [closingProfile, setClosingProfile] = useState(false);
  const [profileDraft, setProfileDraft] = useState<TrainerProfile>(trainerProfile);
  const closeProfileModal = () => {
    if (!profileOpen || closingProfile) return;
    sound.play('cancel');
    setClosingProfile(true);
    window.setTimeout(() => {
      setClosingProfile(false);
      setProfileOpen(false);
    }, 165);
  };

  // Scenic wilderness clearing seed for the Homepage Hub diorama when real-time cities are not open yet
  const [hubWildernessSeed] = useState(() => ({
    ox: Math.round((Math.random() - 0.5) * 40000),
    oz: Math.round((Math.random() - 0.5) * 40000),
    preferredBiome: 'verdant_forest' as BiomeId,
  }));

  // Multi-Layer Flow: Main Hub -> Map Select -> Live 3D Playing (Auto-resumes directly into Playing on F5 without double-building Hub!)
  const [initialAutoResumePayload] = useState<WorldLaunchPayload | null>(() => {
    if (!HUB_USE_LIVE_CITY_MAP || !canAccessOpenWorldAdventure()) return null;
    if (!wasActiveCareSessionOpen()) return null;
    const savedCp = loadWorldCheckpoint();
    if (!savedCp) return null;
    const wt = meta.worldTour ?? DEFAULT_WORLD_TOUR_STATE;
    const activeId = (savedCp.mode === 'geo' && savedCp.cityId) || wt.currentCityId || 'shanghai';
    const city =
      WORLD_CITIES.find((c) => c.id === activeId) ??
      WORLD_CITIES.find((c) => c.id === 'shanghai') ??
      WORLD_CITIES[0];
    const cityName = `${city.name}市`.replace(/市市$/, '市');
    setActiveGeoTerrainOrigin({
      originLat: city.lat,
      originLng: city.lng,
      startCityId: city.id,
      startCityName: cityName,
      unitsPerKm: GEO_UNITS_PER_KM,
    });
    return {
      cityId: city.id,
      cityName,
      gymName: city.gymName,
      gymBadgeName: city.gymBadgeName,
      biome: city.biome,
      wildPool: city.wildPool,
      bossSpecies: city.gymBossSpecies,
      bossName: city.gymBossTitle,
      bossTrainerKey: city.gymTrainerKey,
      bossTrainerName: city.gymLeaderName,
      regionalSkinId: city.regionalSkinId,
      rewardCoins: city.rewardCoins,
      originLat: city.lat,
      originLng: city.lng,
      isGymChallenge: false,
      isHomeTurf: true,
      hotelTier: wt.stayHotelTier ?? null,
    };
  });

  const [phase, setPhase] = useState<ArenaScreenPhase>(() => (initialAutoResumePayload ? 'playing' : 'hub'));
  const [worldMapOpen, setWorldMapOpen] = useState(false);
  const worldMapOpenRef = useRef(false);
  worldMapOpenRef.current = worldMapOpen;
  const [timeAlmanacOpen, setTimeAlmanacOpen] = useState(false);
  const timeAlmanacOpenRef = useRef(false);
  timeAlmanacOpenRef.current = timeAlmanacOpen;
  const [adventureStyle, setAdventureStyle] = useState<'care_world' | 'vampire_rogue'>('care_world');
  const adventureStyleRef = useRef<'care_world' | 'vampire_rogue'>('care_world');
  adventureStyleRef.current = adventureStyle;
  const [solarInfo, setSolarInfo] = useState<SolarDayNightState>(() =>
    computeSolarDayNight(31.23, 121.47, Date.now(), save.prefs?.worldTimeMode ?? 'auto', save.prefs?.worldTimeMinutes),
  );
  const solarInfoRef = useRef<SolarDayNightState>(solarInfo);
  solarInfoRef.current = solarInfo;
  const [activeWorldRun, setActiveWorldRun] = useState<WorldLaunchPayload | null>(initialAutoResumePayload);
  const [liveOverlandCity, setLiveOverlandCity] = useState<WorldCityDef | null>(null);
  const liveOverlandCityRef = useRef<WorldCityDef | null>(null);
  const overlandCityIdRef = useRef<string | null>(initialAutoResumePayload?.cityId ?? null);
  const [selectedBiome, setSelectedBiome] = useState<BiomeId>(initialAutoResumePayload?.biome ?? 'verdant_forest');
  const [gameMode, setGameMode] = useState<SurvivorsGameMode>('story');
  const [difficultyId, setDifficultyId] = useState<DifficultyId>('normal');
  const [camPreset, setCamPreset] = useState<'wide' | 'close'>('wide');
  const camPresetRef = useRef<'wide' | 'close'>('wide');
  const CAM_MODE_META = CAM_MODE_SPECS;
  const CAM_MODE_ORDER = CAM_MODE_LIST;
  const [camFollowMode, setCamFollowMode] = useState<CameraFollowMode>(
    save.prefs?.cameraFollowMode ?? 'hd2d',
  );
  const camFollowModeRef = useRef<CameraFollowMode>(save.prefs?.cameraFollowMode ?? 'hd2d');
  // 1-Click A* Auto-Pathfinding State & Quick Destination Directory (Exposed inside 2D World Map!)
  interface AutoNavTargetItem {
    id: string;
    label: string;
    subLabel: string;
    icon: string;
    x: number;
    z: number;
  }
  const [autoNavActiveLabel, setAutoNavActiveLabel] = useState<string | null>(null);
  const [autoNavDistM, setAutoNavDistM] = useState<number | null>(null);
  const [autoNavEtaSec, setAutoNavEtaSec] = useState<number | null>(null);
  const lastNavDistSyncMsRef = useRef(0);
  const [autoNavTargets, setAutoNavTargets] = useState<AutoNavTargetItem[]>([]);
  const autoNavTargetsRef = useRef<AutoNavTargetItem[]>([]);
  autoNavTargetsRef.current = autoNavTargets;
  const autoNavRef = useRef<{
    label: string;
    goalX: number;
    goalZ: number;
    waypoints: AutoNavWaypoint[];
    idx: number;
    stuckTimer: number;
    lastCheckX: number;
    lastCheckZ: number;
    planningJob?: IncrementalAutoPathJob3D | null;
    hasRemainingHorizon?: boolean;
  } | null>(null);
  const startAutoNavRef = useRef<(target: { label: string; x: number; z: number }) => void>(() => {});
  const stopAutoNavRef = useRef<(silent?: boolean) => void>(() => {});
  // Standard PC 3D Third-Person Camera (Click-to-Pointer-Lock Mouse Look + Left/Right-Drag Orbit Fallback + Wheel Zoom + Physical Wall/Viaduct/Room Zoom!)
  const [pointerLocked, setPointerLocked] = useState(false);
  const restorePointerLockRef = useRef(false);
  const programmaticUnlockRef = useRef(false);
  const phaseRef = useRef<ArenaScreenPhase>(phase);
  phaseRef.current = phase;
  const camOrbitRef = useRef({ yaw: 0, pitch: 0.58, zoom: 1.0 });
  const camPivotRef = useRef(new THREE.Vector3(0, 1.55, 0));
  const camSmoothRef = useRef(createCameraRigSmoothState());
  const camDragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    dragged: boolean;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    dragged: false,
  });
  useEffect(() => {
    camPresetRef.current = camPreset;
  }, [camPreset]);
  useEffect(() => {
    camFollowModeRef.current = camFollowMode;
  }, [camFollowMode]);
  useEffect(() => {
    const prefCam = save.prefs?.cameraFollowMode;
    if (prefCam && prefCam !== camFollowModeRef.current) {
      camFollowModeRef.current = prefCam;
      setCamFollowMode(prefCam);
      camOrbitRef.current.pitch = CAM_MODE_META[prefCam].pitch;
      camOrbitRef.current.zoom = 1.0;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [save.prefs?.cameraFollowMode]);

  const applyCameraFollowMode = (nextMode: CameraFollowMode, announce = true) => {
    const metaCam = CAM_MODE_META[nextMode];
    camFollowModeRef.current = nextMode;
    setCamFollowMode(nextMode);
    onUpdatePrefs?.({ cameraFollowMode: nextMode });
    camOrbitRef.current.pitch = metaCam.pitch;
    camOrbitRef.current.zoom = 1.0;
    const mappedPreset = nextMode === 'chase' || nextMode === 'free' ? 'close' : 'wide';
    camPresetRef.current = mappedPreset;
    setCamPreset(mappedPreset);
    if (announce) {
      sound.play('cursor');
      showBanner(`🎥 镜头模式：${metaCam.label} — ${metaCam.desc}`, 2400);
    }
  };
  const cycleCameraFollowMode = () => {
    const curIdx = CAM_MODE_ORDER.indexOf(camFollowModeRef.current);
    const nextMode = CAM_MODE_ORDER[(curIdx + 1) % CAM_MODE_ORDER.length];
    applyCameraFollowMode(nextMode, true);
  };

  // Floating Dynamic 360° Mobile Joystick (appears where touched on left zone; hidden when idle & hidden on desktop!)
  const [vPad, setVPad] = useState({ originX: 0, originY: 0, x: 0, y: 0, active: false });
  const vPadOriginRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const vPadPointerRef = useRef<number | null>(null);
  const camDragPointerRef = useRef<number | null>(null);
  const lastTouchBtnMsRef = useRef<number>(0);

  const resetVirtualPad = () => {
    vPadPointerRef.current = null;
    analogVecRef.current = { x: 0, y: 0 };
    setVPad((prev) =>
      prev.active || prev.x !== 0 || prev.y !== 0 ? { ...prev, x: 0, y: 0, active: false } : prev,
    );
  };

  // Global mobile safety net: catch missed pointerup/pointercancel/edge-swipe/blur so joystick NEVER sticks!
  useEffect(() => {
    const onWinPointerEnd = (e: PointerEvent) => {
      if (vPadPointerRef.current === e.pointerId) {
        resetVirtualPad();
      }
      if (camDragPointerRef.current === e.pointerId) {
        camDragPointerRef.current = null;
        camDragRef.current.active = false;
      }
    };
    const onWinTouchEnd = (e: TouchEvent) => {
      if (e.touches.length === 0) {
        resetVirtualPad();
        camDragPointerRef.current = null;
        camDragRef.current.active = false;
      }
    };
    const onWinBlur = () => {
      resetVirtualPad();
      camDragPointerRef.current = null;
      camDragRef.current.active = false;
    };
    window.addEventListener('pointerup', onWinPointerEnd, { passive: true });
    window.addEventListener('pointercancel', onWinPointerEnd, { passive: true });
    window.addEventListener('touchend', onWinTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onWinTouchEnd, { passive: true });
    window.addEventListener('blur', onWinBlur);
    return () => {
      window.removeEventListener('pointerup', onWinPointerEnd);
      window.removeEventListener('pointercancel', onWinPointerEnd);
      window.removeEventListener('touchend', onWinTouchEnd);
      window.removeEventListener('touchcancel', onWinTouchEnd);
      window.removeEventListener('blur', onWinBlur);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * Multi-touch safe button handler:
   * - On touch/pen: fires IMMEDIATELY on pointerdown even while Finger #1 is dragging the left joystick!
   * - On mouse/keyboard: fires cleanly via onClick with dedupe so nothing ever double-triggers.
   */
  const bindMultiTouchAction = (action: () => void, isDisabled = false) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      if (isDisabled) return;
      if (e.pointerType === 'touch' || e.pointerType === 'pen') {
        e.preventDefault();
        lastTouchBtnMsRef.current = performance.now();
        action();
      }
    },
    onClick: (e: React.MouseEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      if (isDisabled) return;
      if (performance.now() - lastTouchBtnMsRef.current < 420) return;
      action();
    },
  });

  // Live Tactical Configuration (Editable anytime during Pause!)
  const [tactics, setTactics] = useState<TacticalConfig>({ ...DEFAULT_TACTICAL_CONFIG });
  const tacticsRef = useRef<TacticalConfig>({ ...DEFAULT_TACTICAL_CONFIG });
  useEffect(() => {
    tacticsRef.current = tactics;
  }, [tactics]);

  // Sync external Handheld Console popup pause cleanly with the 3D loop
  const externalPausedRef = useRef(externalPaused);
  useEffect(() => {
    externalPausedRef.current = externalPaused;
  }, [externalPaused]);

  // Live merged Game Preferences (Audio, HUD Scale/Opacity, Boss Bar, Graphics Quality, FPS Cap, VFX Opacity!)
  const prefs: GamePrefs = { ...DEFAULT_GAME_PREFS, ...(save.prefs ?? {}) };
  const prefsRef = useRef<GamePrefs>(prefs);
  prefsRef.current = prefs;
  useEffect(() => {
    setVehicleInteriorLightMode3D(prefs.vehicleInteriorLights ?? 'auto');
  }, [prefs.vehicleInteriorLights]);
  const shakeRef = useRef(0);
  const fovPunchRef = useRef(0);
  const comboRef = useRef({ count: 0, timer: 0 });

  // HUD & Modals
  const [hud, setHud] = useState<{
    hp: number;
    maxHp: number;
    xp: number;
    xpNeed: number;
    runLevel: number;
    kills: number;
    coins: number;
    totalDamage: number;
    elapsedSec: number;
    inSafeZone: boolean;
    safeDirArrow: string;
    safeDistM: number;
    bossAliveName: string;
    bossHpPct: number;
    bossHp: number;
    bossMaxHp: number;
    fps: number;
    combo: number;
    followerVitals: Record<
      string,
      {
        hp: number;
        maxHp: number;
        mp: number;
        maxMp: number;
        role: PokemonCombatRole;
        fainted: boolean;
        reviveSec: number;
        ailments?: string[];
        manualCmdCd?: number;
        awakeningKind?: import('../data/awakeningForms').AwakeningKind;
        awakeningSprite?: string;
        awakeningLabel?: string;
        awakeningLeft?: number;
        awakeningPermanent?: boolean;
        awakeningOverclockLv?: number;
        isAlpha?: boolean;
      }
    >;
    actionCds: { ball: number; heal: number; boost: number; salvo: number; whistle?: number; item?: number };
    healCharges: number;
    boostLeft: number;
    bondEnergy?: number;
    teraBurstLeft?: number;
    teraFocusFollowerId?: string;
    awakeningSlotsUsed?: number;
    awakeningSlotsMax?: number;
    stamina?: number;
    maxStamina?: number;
    staminaExhausted?: boolean;
    mercyMode?: boolean;
    focusedTargetName?: string;
    activePledgeLabel?: string;
    activeBuffs: { label: string; sec: number; color: string }[];
  }>({
    hp: 120,
    maxHp: 120,
    xp: 0,
    xpNeed: 110,
    runLevel: 1,
    kills: 0,
    coins: 0,
    totalDamage: 0,
    elapsedSec: 0,
    inSafeZone: false,
    safeDirArrow: '↗',
    safeDistM: 22,
    bossAliveName: '',
    bossHpPct: 0,
    bossHp: 0,
    bossMaxHp: 0,
    fps: 60,
    combo: 0,
    followerVitals: {},
    actionCds: { ball: 0, heal: 0, boost: 0, salvo: 0, whistle: 0, item: 0 },
    healCharges: 3,
    boostLeft: 0,
    bondEnergy: 0,
    teraBurstLeft: 0,
    mercyMode: false,
    focusedTargetName: '',
    activePledgeLabel: '',
    activeBuffs: [],
  });
  const [nearbyKoTarget, setNearbyKoTarget] = useState<{
    enemyId: number;
    species: SpeciesId;
    name: string;
    stage: 'baby' | 'teen' | 'adult';
    level: number;
    isBoss: boolean;
    isShiny: boolean;
    quality: MonsterQuality;
    heightM: number;
    weightKg: number;
    sprite: string;
  } | null>(null);
  const [captureCutscene, setCaptureCutscene] = useState<{
    species: SpeciesId;
    name: string;
    sprite: string;
    ballSprite: string;
    ballName?: string;
    level: number;
    isShiny: boolean;
    isNewSpecies: boolean;
    dexNo: string;
    typeLabel: string;
    typeColor: string;
    lore: string;
    quality: MonsterQuality;
    heightM: number;
    weightKg: number;
    phase: 'throw' | 'absorb' | 'wobble' | 'who_is_it' | 'pokedex_new' | 'caught' | 'escaped';
    wobbleCount: number;
  } | null>(null);
  const captureFinishRef = useRef<(() => void) | null>(null);
  const [isSurfing, setIsSurfing] = useState(false);
  const [activeMountLabel, setActiveMountLabel] = useState('');
  const [preferredMountSpecies, setPreferredMountSpecies] = useState<SpeciesId | null>(null);
  const preferredMountSpeciesRef = useRef<SpeciesId | null>(null);
  preferredMountSpeciesRef.current = preferredMountSpecies;
  type RideGearId = 'walk' | 'dash' | 'fly' | 'jet';
  const [rideMode, setRideMode] = useState<RideGearId>('walk');
  const rideModeRef = useRef<RideGearId>('walk');
  rideModeRef.current = rideMode;
  const [playerAltitudeM, setPlayerAltitudeM] = useState(2);
  const lastAltSyncMsRef = useRef(0);

  // Sync live preferredAwakeningForm & isAlpha changes from Handheld Party Detail drawer into active 3D followers
  useEffect(() => {
    const sim = simRef.current;
    if (!sim) return;
    for (const f of sim.followers) {
      if (!f.sourcePetId) continue;
      const bp = save.pets.find((p) => p.id === f.sourcePetId);
      if (!bp) continue;
      f.preferredAwakeningForm = bp.preferredAwakeningForm;
      if (bp.isAlpha) f.isAlpha = true;
    }
  }, [save.pets]);

  const cycleRideMode = () => {
    const sim = simRef.current;
    const freeFlightOn = isDevCheatActive('freeFlight');
    const hasLandMount =
      Boolean(sim?.followers.some((f) => !f.fainted && canPokemonLandMount3D(f.species, f.stage))) ||
      Boolean(save.pets.some((p) => !p.isSleeping && canPokemonLandMount3D(p.species, getGrowthStage(p.level, p.species))));
    const hasFlier =
      freeFlightOn ||
      Boolean(sim?.followers.some((f) => !f.fainted && canPokemonFlyMount3D(f.species, f.stage))) ||
      Boolean(save.pets.some((p) => !p.isSleeping && canPokemonFlyMount3D(p.species, getGrowthStage(p.level, p.species))));
    const hasJetFlier =
      freeFlightOn ||
      Boolean(sim?.followers.some((f) => !f.fainted && canPokemonJetCruise3D(f.species, f.stage))) ||
      Boolean(save.pets.some((p) => !p.isSleeping && canPokemonJetCruise3D(p.species, getGrowthStage(p.level, p.species))));
    const cur = rideModeRef.current;
    let next: RideGearId;
    if (!hasFlier) {
      if (cur === 'walk') {
        if (!hasLandMount) {
          sound.play('error');
          showBanner('🐴 队伍中还没有体型足够大的可骑乘宝可梦！（需进化或收服大型宝可梦，如烈焰马、风速狗、喷火龙、卡比兽等）', 3200);
          return;
        }
        next = 'dash';
      } else {
        if (cur === 'fly' || cur === 'jet') {
          landRideMode();
          return;
        }
        next = 'walk';
        rideModeRef.current = next;
        setRideMode(next);
        lastNavDistSyncMsRef.current = 0;
        sound.play('cursor');
        showBanner('🚶 已收起坐骑，切换为【徒步探索】（收服大型飞行宝可梦后可升空）', 2600);
        return;
      }
    } else {
      const order: RideGearId[] = hasLandMount
        ? hasJetFlier
          ? ['walk', 'dash', 'fly', 'jet']
          : ['walk', 'dash', 'fly']
        : hasJetFlier
          ? ['walk', 'fly', 'jet']
          : ['walk', 'fly'];
      next = order[(order.indexOf(cur) + 1) % order.length];
    }
    rideModeRef.current = next;
    setRideMode(next);
    lastNavDistSyncMsRef.current = 0;
    if (sim && (next === 'fly' || next === 'jet')) {
      const floorNow = getWalkableSurfaceHeight3D(sim.px, sim.pz, sim.py);
      if (sim.py < floorNow + 14) {
        sim.py = floorNow + 18;
      }
      sim.vy = 0;
    }
    sound.play(next === 'walk' ? 'cursor' : 'pokeball');
    const resolvedPreview =
      next === 'walk'
        ? null
        : resolveBestMountForDomain3D({
            domain: next === 'dash' ? 'land' : 'sky',
            followers: (sim?.followers ?? []).map((f) => {
              const srcPet = f.sourcePetId ? save.pets.find((p) => p.id === f.sourcePetId) : undefined;
              return {
                id: f.id,
                species: f.species,
                stage: f.stage,
                name: f.name,
                level: srcPet?.level ?? f.level,
                nature: f.nature ?? srcPet?.nature,
                spdIv: srcPet?.ivs?.spd,
                isShiny: f.skin === 'shiny',
                fainted: f.fainted,
              };
            }),
            ownedPets: save.pets.filter((p) => !p.isSleeping),
            preferredSpecies: preferredMountSpeciesRef.current,
            allowFreeRental: next !== 'dash' && freeFlightOn,
          });
    const labels: Record<RideGearId, string> = {
      walk: '🚶 已收起坐骑，切换为【徒步探索】',
      dash: resolvedPreview
        ? `🐎 唤出陆地坐骑【${resolvedPreview.name} · ${resolvedPreview.traitLabel} · ${resolvedPreview.speedSummary}】！${resolvedPreview.maxJumps >= 2 ? '支持空中二段跳与远跳！' : '疾驰冲撞可撞飞拦路小野怪！'}`
        : '🐎 召唤陆地坐骑！【疾驰模式】轻松翻越山坡与城际大道！',
      fly: resolvedPreview
        ? `🦅 唤出苍穹坐骑【${resolvedPreview.name} · ${resolvedPreview.traitLabel} · ${resolvedPreview.speedSummary}】！（空格拔高 / X键下降）`
        : '🦅 召唤苍穹飞骑！【高空飞行】（空格拔高 / X键下降）',
      jet: resolvedPreview
        ? `⚡ 【${resolvedPreview.name} · ${resolvedPreview.speedSummary}】超音速极速巡航！数十秒跨越城市与名山！`
        : '⚡ 进入超音速云端！【极速巡航】数十秒跨越邻近城市与名山！',
    };
    showBanner(labels[next], 2800);
  };

  const landRideMode = () => {
    rideModeRef.current = 'walk';
    setRideMode('walk');
    lastNavDistSyncMsRef.current = 0;
    const sim = simRef.current;
    if (sim) {
      sim.py = Math.max(WATER_LEVEL_3D + 0.14, getWalkableSurfaceHeight3D(sim.px, sim.pz));
      sim.vy = 0;
    }
    sound.play('confirm');
    showBanner('🛬 已平稳降落至地面！', 1600);
  };
  const selectMountOption = (opt: ActiveMountSpec3D | null) => {
    const sim = simRef.current;
    if (!opt) {
      setPreferredMountSpecies(null);
      preferredMountSpeciesRef.current = null;
      if (rideModeRef.current === 'fly' || rideModeRef.current === 'jet') {
        rideModeRef.current = 'walk';
        setRideMode('walk');
        if (sim) sim.vy = Math.min(sim.vy, -1.2);
      } else {
        rideModeRef.current = 'walk';
        setRideMode('walk');
      }
      setActiveMountLabel('');
      sound.play('cancel');
      showBanner('已收起坐骑，恢复徒步探索！', 1800);
      return;
    }
    setPreferredMountSpecies(opt.species);
    preferredMountSpeciesRef.current = opt.species;
    const nextGear: RideGearId = opt.domain === 'sky' ? 'fly' : 'dash';
    rideModeRef.current = nextGear;
    setRideMode(nextGear);
    lastNavDistSyncMsRef.current = 0;
    if (sim && nextGear === 'fly') {
      const floorNow = getWalkableSurfaceHeight3D(sim.px, sim.pz, sim.py);
      sim.py = Math.max(sim.py + 1.8, floorNow + 5.2);
      sim.vy = 0;
    }
    sound.play('pokeball');
    const perkParts = [opt.favoredTerrainSummary, ...opt.mobilityTags].filter(Boolean);
    const perkHint = perkParts.length > 0 ? `（${perkParts.join(' · ')}）` : '';
    showBanner(`已切换骑乘【${opt.name} · ${opt.traitLabel}】${perkHint}！`, 2800);
  };
  const lastJumpTapMsRef = useRef(0);
  const flightExitGraceUntilRef = useRef(0);
  const handleJumpTap = () => {
    const sim = simRef.current;
    if (!sim || pausedRef.current || endedRef.current) return;
    const nowMs = performance.now();
    const cur = rideModeRef.current;

    // Ground mounts with Double Jump (maxJumps >= 2): pressing Jump while airborne performs mid-air Double Jump instead of hijacking into Flight!
    if (cur === 'dash' && (sim.activeMountMaxJumps ?? 1) >= 2) {
      const floorNow = Math.max(WATER_LEVEL_3D + 0.12, getWalkableSurfaceHeight3D(sim.px, sim.pz, sim.py));
      const isAirborne = sim.py > floorNow + 0.18 || sim.vy > 0.5;
      if (isAirborne && (sim.airJumpsUsed ?? 0) < (sim.activeMountMaxJumps ?? 1) - 1) {
        lastJumpTapMsRef.current = 0;
        jumpQueuedRef.current = true;
        return;
      }
    }

    const isDoubleTap = nowMs - lastJumpTapMsRef.current <= 360;
    if (!isDoubleTap) {
      lastJumpTapMsRef.current = nowMs;
      jumpQueuedRef.current = true;
      return;
    }
    lastJumpTapMsRef.current = 0;
    if (cur === 'fly' || cur === 'jet') {
      // Double-tap while airborne: exit flight & descend smoothly under gravity (no sudden snap!)
      rideModeRef.current = 'walk';
      setRideMode('walk');
      lastNavDistSyncMsRef.current = 0;
      flightExitGraceUntilRef.current = nowMs + 950;
      sim.vy = Math.min(sim.vy, -1.2);
      jumpQueuedRef.current = false;
      sound.play('cancel');
      showBanner('🪂 已退出飞行，开始自然下落！（空中再次双击跳跃可重新展翼）', 2200);
      return;
    }
    const freeFlightOn = isDevCheatActive('freeFlight');
    const hasFlier =
      freeFlightOn ||
      Boolean(sim.followers.some((f) => !f.fainted && canPokemonFlyMount3D(f.species, f.stage))) ||
      Boolean(save.pets.some((p) => !p.isSleeping && canPokemonFlyMount3D(p.species, getGrowthStage(p.level, p.species))));
    if (!hasFlier) {
      jumpQueuedRef.current = true;
      sound.play('error');
      showBanner('🦅 需收服体型足够大的可飞行宝可梦（如喷火龙、大比鸟、快龙）才能双击起飞！（可在调试作弊开启【自由飞行】）', 2800);
      return;
    }
    // Double-tap on ground/mid-jump: smoothly launch into Flight right from your jump arc!
    const floorNow = getWalkableSurfaceHeight3D(sim.px, sim.pz, sim.py);
    rideModeRef.current = 'fly';
    setRideMode('fly');
    lastNavDistSyncMsRef.current = 0;
    jumpQueuedRef.current = false;
    sim.py = Math.max(sim.py + 1.6, floorNow + 4.4);
    sim.vy = 0;
    sound.play('pokeball');
    const flyMount = resolveBestMountForDomain3D({
      domain: 'sky',
      followers: sim.followers.map((f) => {
        const srcPet = f.sourcePetId ? save.pets.find((p) => p.id === f.sourcePetId) : undefined;
        return {
          id: f.id,
          species: f.species,
          stage: f.stage,
          name: f.name,
          level: srcPet?.level ?? f.level,
          nature: f.nature ?? srcPet?.nature,
          spdIv: srcPet?.ivs?.spd,
          isShiny: f.skin === 'shiny',
          fainted: f.fainted,
        };
      }),
      ownedPets: save.pets.filter((p) => !p.isSleeping),
      preferredSpecies: preferredMountSpeciesRef.current,
      allowFreeRental: freeFlightOn,
    });
    showBanner(
      flyMount
        ? `🦅 双击起飞！【${flyMount.name} · ${flyMount.speedSummary}】展翼升空！（再次双击跳跃退出飞行下降）`
        : '🦅 双击起飞！已进入飞行模式（再次双击跳跃即可退出飞行并下落）',
      2600,
    );
  };
  const surfWarnCdRef = useRef(0);
  const triggerBattleActionRef = useRef<
    ((
      kind:
        | 'ball'
        | 'heal'
        | 'boost'
        | 'salvo'
        | 'capture_ko'
        | 'dismiss_ko'
        | 'recall_dodge'
        | 'focus_target'
        | 'mercy_toggle'
        | 'bond_burst'
        | 'rescue_capture'
        | 'use_quick_item'
        | 'follower_cmd',
      enemyId?: number,
      followerId?: string,
    ) => void) | null
  >(null);
  const [followersView, setFollowersView] = useState<
    {
      id: string;
      sourcePetId?: string;
      species: SpeciesId;
      name: string;
      level: number;
      role: PokemonCombatRole;
      sprite: string;
      staticSprite: string;
      skills: SurvivorSkillId[];
      skillUpgrades?: Partial<Record<SurvivorSkillId, { level: number; summary: string }>>;
    }[]
  >([]);
  const [floatingTags, setFloatingTags] = useState<FloatingTag2D[]>([]);
  const [edgeIndicators, setEdgeIndicators] = useState<
    {
      id: number;
      sx: number;
      sy: number;
      angleDeg: number;
      label: string;
      distM: number;
      kind: 'boss' | 'shiny' | 'ko' | 'trainer';
      icon: string;
    }[]
  >([]);
  const [levelChoices, setLevelChoices] = useState<LevelChoice[] | null>(null);
  const [shopOpen, setShopOpen] = useState(false);
  const shopOpenRef = useRef(false);
  shopOpenRef.current = shopOpen;
  const [activeBgmTrack, setActiveBgmTrack] = useState<BgmTrackId>('hub');
  const activeBgmTrackRef = useRef<BgmTrackId>('hub');
  const [bgmState, setBgmState] = useState<BgmPlayerState>(() => sound.getBgmState());
  useEffect(() => sound.subscribeBgmState(setBgmState), []);
  useEffect(() => {
    if (phase !== 'playing') {
      const hubTrack: BgmTrackId = hubModal === 'shop' ? 'poke_mart' : 'hub';
      activeBgmTrackRef.current = hubTrack;
      setActiveBgmTrack(hubTrack);
      sound.setTrack(hubTrack);
    } else if (inRunTownShopOpen || shopOpen) {
      activeBgmTrackRef.current = 'poke_mart';
      setActiveBgmTrack('poke_mart');
      sound.setTrack('poke_mart');
    }
  }, [phase, hubModal, inRunTownShopOpen, shopOpen]);

  const ensureBgmEnabledForTransport = () => {
    const isBgmConfigMuted = !save.bgmEnabled || save.muted || save.bgmVolume <= 0;
    if (isBgmConfigMuted) {
      onToggleBgm?.();
    }
  };
  const handleBgmPlayPause = () => {
    sound.unlock();
    const isBgmConfigMuted = !save.bgmEnabled || save.muted || save.bgmVolume <= 0;
    if (isBgmConfigMuted) {
      sound.setBgmPaused(false);
      onToggleBgm?.();
      return;
    }
    const nowPaused = sound.toggleBgmPause();
    sound.play(nowPaused ? 'cancel' : 'confirm');
  };
  const handleBgmPrev = () => {
    sound.unlock();
    ensureBgmEnabledForTransport();
    sound.prevBgmSong();
    sound.play('cursor');
  };
  const handleBgmNext = () => {
    sound.unlock();
    ensureBgmEnabledForTransport();
    sound.nextBgmSong();
    sound.play('cursor');
  };
  const handleBgmCycleMode = () => {
    sound.cycleBgmPlayMode();
    sound.play('cursor');
  };
  const [captureOffer, setCaptureOffer] = useState<{ species: SpeciesId; name: string; level: number } | null>(null);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [resultSummary, setResultSummary] = useState<RunResultSummary | null>(null);

  // Prevent stuck joystick whenever a modal/level-up/capture/pause interrupts an active touch!
  useEffect(() => {
    if (
      phase !== 'playing' ||
      externalPaused ||
      Boolean(levelChoices) ||
      shopOpen ||
      Boolean(resultSummary) ||
      Boolean(captureOffer) ||
      Boolean(captureCutscene)
    ) {
      resetVirtualPad();
      camDragPointerRef.current = null;
      camDragRef.current.active = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, externalPaused, levelChoices, shopOpen, resultSummary, captureOffer, captureCutscene]);
  const [runNonce, setRunNonce] = useState(0);
  const [pokeballShutter, setPokeballShutter] = useState<PokeballShutterState>({
    stage: 'idle',
    label: '',
  });
  const shutterBusyRef = useRef(false);
  const on3DSceneReadyRef = useRef<(() => void) | null>(null);

  /**
   * Closes the Red-and-White Poké Ball shutter at locked 60fps FIRST, runs heavy 3D scene construction
   * strictly behind the closed shutter, waits for live WebGL frames to paint, then smoothly slides open!
   */
  const runWithPokeballShutter = (label: string, performHeavyWork: () => void) => {
    if (shutterBusyRef.current) return;
    shutterBusyRef.current = true;
    setPokeballShutter({ stage: 'closing', label });

    window.setTimeout(() => {
      setPokeballShutter({ stage: 'holding', label });
      // Wait 2 paint frames so the fully closed Poké Ball is guaranteed on-screen before heavy JS runs!
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          const holdStartedAt = performance.now();
          let opened = false;
          const finishOpen = () => {
            if (opened) return;
            opened = true;
            on3DSceneReadyRef.current = null;
            const elapsedHold = performance.now() - holdStartedAt;
            const remainHold = Math.max(80, 220 - elapsedHold);
            window.setTimeout(() => {
              sound.play('cursor');
              setPokeballShutter({ stage: 'opening', label });
              window.setTimeout(() => {
                shutterBusyRef.current = false;
                setPokeballShutter({ stage: 'idle', label: '' });
              }, 540);
            }, remainHold);
          };
          on3DSceneReadyRef.current = finishOpen;
          // Safety fallback in case tab is backgrounded or external overlay pauses rendering
          window.setTimeout(finishOpen, 1100);
          performHeavyWork();
        });
      });
    }, 285);
  };
  // Bidirectional exit animation flags so modals & overlays animate OUT cleanly before unmounting!
  const [closingMapSelect, setClosingMapSelect] = useState(false);
  const [closingShop, setClosingShop] = useState(false);
  const [closingCapture, setClosingCapture] = useState(false);
  const [closingLevelUp, setClosingLevelUp] = useState(false);
  const [closingResult, setClosingResult] = useState(false);
  const [mapSnapshot, setMapSnapshot] = useState<LiveMapSnapshot>({
    px: 0,
    pz: 0,
    facingAngle: 0,
    camYaw: 0,
    dots: [],
  });
  const latestMapSnapshotRef = useRef<LiveMapSnapshot>(mapSnapshot);
  latestMapSnapshotRef.current = mapSnapshot;
  const [nearbyInteract, setNearbyInteract] = useState<NearbyActionMenuState | null>(null);
  const [interactOptionIdx, setInteractOptionIdx] = useState(0);
  const interactOptionIdxRef = useRef(0);
  interactOptionIdxRef.current = interactOptionIdx;
  const interactActionCountRef = useRef(0);
  const cycleInteractOptionRef = useRef<((delta: number) => void) | null>(null);
  cycleInteractOptionRef.current = (delta: number) => {
    const count = interactActionCountRef.current;
    if (count <= 1) return;
    sound.play('cursor');
    setInteractOptionIdx((prev) => {
      const next = (((prev + delta) % count) + count) % count;
      interactOptionIdxRef.current = next;
      return next;
    });
  };
  const executeInteractActionRef = useRef<((idx: number) => void) | null>(null);
  const worldBubblesRef = useRef<LiveWorldBubble[]>([]);
  const [projectedBubbles, setProjectedBubbles] = useState<ProjectedBubble2D[]>([]);
  const [askQuickNavOpen, setAskQuickNavOpen] = useState(false);
  const lastEnteredInteriorIdRef = useRef<string | null>(null);
  const npcSocialTimerRef = useRef<number>(2.0);
  const [activeBusStopModal, setActiveBusStopModal] = useState<ActiveBusStopModalState | null>(null);
  const startStreetDuelRef = useRef<
    ((opts: { npcName: string; npcSprite: string; species: SpeciesId; x: number; z: number }) => void) | null
  >(null);
  const teleportIntraCityBusRef = useRef<((x: number, z: number, label: string) => void) | null>(null);
  const triggerInteractRef = useRef<(() => void) | null>(null);
  const interactionDismissalsRef = useRef(new InteractionDismissals());
  const dismissInteractionRef = useRef<(() => boolean) | null>(null);
  dismissInteractionRef.current = () => {
    const id = nearbyInteract?.targetId;
    const hasDialog = worldBubblesRef.current.some(bubble => bubble.isPlayerDialog);
    if (!id && !hasDialog) return false;
    if (id) interactionDismissalsRef.current.dismiss(id);
    worldBubblesRef.current = worldBubblesRef.current.filter(bubble => !bubble.isPlayerDialog);
    setProjectedBubbles(previous => previous.filter(bubble => !bubble.isPlayerDialog));
    setNearbyInteract(null);
    setAskQuickNavOpen(false);
    interactActionCountRef.current = 0;
    triggerInteractRef.current = null;
    return true;
  };
  const nearbyKoIdRef = useRef<number | null>(null);
  const dragFollowerIdxRef = useRef<number | null>(null);
  const [dragOverFollowerIdx, setDragOverFollowerIdx] = useState<number | null>(null);
  const [pwaInstallPrompt, setPwaInstallPrompt] = useState<
    (Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }) | null
  >(null);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setPwaInstallPrompt(
        e as Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> },
      );
    };
    const onInstalled = () => setPwaInstallPrompt(null);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const persistSimFollowersToSquad = (followers: ActiveFollower[]) => {
    if (!onUpdateMeta) return;
    const nextPetIds = followers
      .map((f) => f.sourcePetId)
      .filter((id): id is string => Boolean(id));
    if (nextPetIds.length === 0) return;
    onUpdateMeta((prev) => {
      const list = prev.squadPresets && prev.squadPresets.length > 0 ? prev.squadPresets : squadPresets;
      const idx = Math.min(list.length - 1, Math.max(0, prev.activeSquadIdx ?? activeSquadIdx));
      const nextList = list.map((pr, i) => (i === idx ? { ...pr, petIds: nextPetIds } : pr));
      return { ...prev, squadPresets: nextList, activeSquadIdx: idx };
    });
  };

  const reorderBattleFollowers = (fromIdx: number, toIdx: number) => {
    const sim = simRef.current;
    if (!sim) return;
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= sim.followers.length || toIdx >= sim.followers.length) {
      return;
    }
    const [moved] = sim.followers.splice(fromIdx, 1);
    sim.followers.splice(toIdx, 0, moved);
    // Reassign clean radial formation orbit slots matching the new tactical order
    sim.followers.forEach((f, idx) => {
      f.orbitAngle = (idx * Math.PI * 2) / Math.max(1, sim.followers.length);
    });
    sound.play('cursor');
    syncFollowersView();
    // Persist reordered petIds back into active squad preset
    persistSimFollowersToSquad(sim.followers);
  };

  const removeBattleFollower = (followerId: string) => {
    const sim = simRef.current;
    if (!sim) return;
    const idx = sim.followers.findIndex((f) => f.id === followerId);
    if (idx === -1) return;
    if (sim.followers.length <= 1) {
      sound.play('error');
      showBanner('至少保留 1 只宝可梦在当前队伍中！');
      return;
    }
    const [removed] = sim.followers.splice(idx, 1);
    detachFollowerMeshes(removed);
    sim.followers.forEach((f, i) => {
      f.orbitAngle = (i * Math.PI * 2) / Math.max(1, sim.followers.length);
    });
    sound.play('cancel');
    syncFollowersView();
    persistSimFollowersToSquad(sim.followers);
    showBanner(`已将「${removed.name}」移出当前队伍（可在编队或精灵球盒随时重新上阵）`, 2200);
  };
  const fastTravelCityRef = useRef<(cityId: string) => void>(() => {});
  const teleportGeoSpotRef = useRef<(spot: ScenicMountainSpot) => void>(() => {});
  const teleportDirectRef = useRef<(tx: number, tz: number, label: string) => void>(() => {});
  const returnToHubCityRef = useRef<(dest: 'plaza' | 'home') => void>(() => {});
  const handleFastTravelCity = (cityId: string) => {
    fastTravelCityRef.current(cityId);
  };
  const toggleWorldMap = () => {
    sound.play('confirm');
    const curSim = simRef.current;
    const baseSnap = latestMapSnapshotRef.current;
    const liveSnap: LiveMapSnapshot = curSim
      ? {
          ...baseSnap,
          px: curSim.px,
          pz: curSim.pz,
          facingAngle: curSim.facingAngle,
          camYaw: camOrbitRef.current.yaw,
        }
      : baseSnap;
    setMapSnapshot(liveSnap);
    const curGeo = getActiveGeoTerrainOrigin();
    onSyncWorldMapData?.({
      biome: liveOverlandCityRef.current?.biome ?? selectedBiome,
      regionName: liveOverlandCityRef.current?.name ?? regionMeta.name,
      hubCityName: activeWorldRun?.cityName ?? curGeo?.startCityName ?? regionMeta.name,
      snapshot: liveSnap,
      onReturnToHubCity: (dest) => returnToHubCityRef.current(dest),
      navTargets: autoNavTargetsRef.current,
      onAutoWalkTo: (x, z, label) => startAutoNavRef.current({ label, x, z }),
      onTeleportTo: (x, z, label) => teleportDirectRef.current(x, z, label),
      onOpenGlobalWorldMap: () => setWorldMapOpen(true),
    });
    onOpenPokemonManager('map', true);
  };
  const resultModal = resultSummary?.payload ?? null;

  const closeMapSelect = () => {
    if (closingMapSelect) return;
    sound.play('cancel');
    setClosingMapSelect(true);
    window.setTimeout(() => {
      setClosingMapSelect(false);
      setPhase('hub');
    }, 175);
  };

  const tryRestorePointerLock = () => {
    if (!restorePointerLockRef.current) return;
    if (phase !== 'playing') {
      restorePointerLockRef.current = false;
      return;
    }
    const isDesktopMouse =
      typeof window !== 'undefined' &&
      window.matchMedia('(pointer: fine)').matches &&
      window.innerWidth > 768 &&
      window.innerHeight > 560;
    if (!isDesktopMouse || !canvasRef.current) {
      restorePointerLockRef.current = false;
      return;
    }
    if (document.pointerLockElement === canvasRef.current) {
      restorePointerLockRef.current = false;
      return;
    }
    try {
      const maybePromise = canvasRef.current.requestPointerLock?.() as unknown as Promise<void> | undefined;
      if (maybePromise && typeof maybePromise.then === 'function') {
        maybePromise
          .then(() => {
            restorePointerLockRef.current = false;
          })
          .catch(() => {
            // Keep restorePointerLockRef armed so next movement key or click restores lock seamlessly
          });
      } else {
        restorePointerLockRef.current = false;
      }
    } catch {
      // Keep armed for next gesture
    }
  };

  const closeShopModal = () => {
    if (!shopOpen || closingShop) return;
    sound.play('cancel');
    setClosingShop(true);
    if (!levelChoices) tryRestorePointerLock();
    window.setTimeout(() => {
      setClosingShop(false);
      setShopOpen(false);
      if (!levelChoices) pausedRef.current = false;
    }, 165);
  };

  // Standard PC 3D Free-Look Camera: Pointer Lock listener + Mouse Look + Auto-Unlock on Modals/Pause
  useEffect(() => {
    let wasLocked = false;
    const onLockChange = () => {
      const nowLocked = document.pointerLockElement === canvasRef.current;
      setPointerLocked(nowLocked);
      if (wasLocked && !nowLocked) {
        if (programmaticUnlockRef.current) {
          programmaticUnlockRef.current = false;
        } else if (phaseRef.current === 'playing' && !externalPausedRef.current && !worldMapOpenRef.current) {
          // User pressed ESC while in 3D pointer-lock -> immediately open Top-Right Trainer Menu & Settings!
          sound.play('cursor');
          onOpenPokemonManager('menu', true);
        }
      }
      wasLocked = nowLocked;
    };
    const onGamepadConnect = (e: GamepadEvent) => {
      showBanner(`🎮 已连接游戏手柄「${e.gamepad.id.slice(0, 26)}」！支持双摇杆与全快捷键操作`, 3200);
    };
    const onMouseMove = (e: MouseEvent) => {
      if (document.pointerLockElement !== canvasRef.current) return;
      if (pausedRef.current || externalPausedRef.current) return;
      camOrbitRef.current.yaw -= e.movementX * 0.0028;
      camOrbitRef.current.pitch = Math.max(
        0.1,
        Math.min(MAX_CAM_PITCH, camOrbitRef.current.pitch + e.movementY * 0.0024),
      );
    };
    document.addEventListener('pointerlockchange', onLockChange);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('gamepadconnected', onGamepadConnect);
    return () => {
      document.removeEventListener('pointerlockchange', onLockChange);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('gamepadconnected', onGamepadConnect);
    };
  }, []);

  useEffect(() => {
    const isTerminalEnd = phase !== 'playing' || Boolean(resultSummary);
    const isTempInterrupt =
      externalPaused ||
      Boolean(levelChoices && !closingLevelUp) ||
      (shopOpen && !closingShop) ||
      Boolean(captureOffer && !closingCapture);
    const shouldUnlock = isTerminalEnd || isTempInterrupt;

    if (isTerminalEnd) {
      restorePointerLockRef.current = false;
    }

    if (shouldUnlock && document.pointerLockElement === canvasRef.current) {
      if (isTempInterrupt && !isTerminalEnd) {
        restorePointerLockRef.current = true;
      }
      programmaticUnlockRef.current = true;
      try {
        document.exitPointerLock?.();
      } catch {
        // ignore
      }
    } else if (!shouldUnlock && restorePointerLockRef.current) {
      // Attempt restoration when temporary modal/handheld closes
      tryRestorePointerLock();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    phase,
    externalPaused,
    levelChoices,
    closingLevelUp,
    shopOpen,
    closingShop,
    resultSummary,
    captureOffer,
    closingCapture,
  ]);

  const pausedRef = useRef(!initialAutoResumePayload);
  const endedRef = useRef(false);
  const keysRef = useRef<Set<string>>(new Set());
  const jumpQueuedRef = useRef(false);
  const pointerSteerRef = useRef<{ active: boolean; nx: number; nz: number }>({
    active: false,
    nx: 0,
    nz: 0,
  });
  const bannerTimerRef = useRef<number | null>(null);

  const baseRegionMeta = MAP_REGIONS.find((m) => m.id === selectedBiome) ?? MAP_REGIONS[0];
  const regionMeta = activeWorldRun
    ? {
        ...baseRegionMeta,
        name: liveOverlandCity
          ? `${liveOverlandCity.name}`
          : activeWorldRun.isGymChallenge && activeWorldRun.gymName
            ? `${activeWorldRun.cityName} · ${activeWorldRun.gymName}`
            : `${activeWorldRun.cityName}`,
        wildPool: liveOverlandCity?.wildPool ?? activeWorldRun.wildPool,
        bossSpecies: activeWorldRun.bossSpecies ?? baseRegionMeta.bossSpecies,
        bossName: activeWorldRun.bossName ?? baseRegionMeta.bossName,
        bossTrainerKey: activeWorldRun.bossTrainerKey ?? baseRegionMeta.bossTrainerKey,
        bossTrainerName: activeWorldRun.bossTrainerName ?? baseRegionMeta.bossTrainerName,
        targetSec: activeWorldRun.isGymChallenge ? 95 : 135,
        rewardCoins: activeWorldRun.rewardCoins,
      }
    : baseRegionMeta;
  const diffMeta = DIFFICULTIES.find((d) => d.id === difficultyId) ?? DIFFICULTIES[0];

  const showBanner = (msg: string, ms = 2800) => {
    setBannerMsg(msg);
    if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = window.setTimeout(() => setBannerMsg(null), ms);
  };

  // Three.js + Simulation Refs
  const sceneRef = useRef<THREE.Scene | null>(null);
  const texCacheRef = useRef<Map<string, THREE.Texture>>(new Map());
  const simRef = useRef<{
    px: number;
    py: number;
    pz: number;
    vy: number;
    facingAngle: number;
    walkDist: number;
    hp: number;
    maxHp: number;
    invuln: number;
    xp: number;
    xpNeed: number;
    runLevel: number;
    kills: number;
    coins: number;
    totalDamage: number;
    elapsed: number;
    lastSeamlessBiome?: string;
    speedMult: number;
    pickupRadius: number;
    cdMult: number;
    atkMult: number;
    greedMult: number;
    baseAtk: number;
    salvoTimer: number;
    followers: ActiveFollower[];
    enemies: Enemy3D[];
    projectiles: Projectile3D[];
    loots: Loot3D[];
    vfxs: Vfx3D[];
    delayedEvents?: { delay: number; run: () => void }[];
    activeCaptures: ActiveCapture3D[];
    actionCds: { ball: number; heal: number; boost: number; salvo: number; whistle: number; item: number };
    healCharges: number;
    revivesLeft: number;
    boostTimer: number;
    bondEnergy: number;
    teraBurstTimer: number;
    teraFocusFollowerId?: string;
    mountedFollowerId?: string;
    stamina?: number;
    maxStamina?: number;
    staminaExhaustedTimer?: number;
    jumpVx?: number;
    jumpVz?: number;
    airJumpsUsed?: number;
    activeMountMaxJumps?: number;
    battleWeatherOverride?: {
      id: string;
      kind: 'clear' | 'rain' | 'snow' | 'windy';
      label: string;
      shortLabel: string;
      color: string;
      hex: number;
      tempC: number;
      intensity: 'heavy';
      timer: number;
      casterName: string;
      sandTickAcc?: number;
    } | null;
    mercyMode: boolean;
    atkStage: number;
    defStage: number;
    spdStage: number;
    stageDecayTimer: number;
    mealBuff: { id: import('../data/buffAndStatus3D').TravelMealBuffId; timer: number; regenAccum?: number } | null;
    focusedEnemyId: number | null;
    focusRingMesh?: THREE.Object3D;
    activePledge?: import('./arena3d/arenaTypesAndProps').ActivePledgeField3D | null;
    lastSquadElementCast?: { followerId: string; type: import('../data/survivorsTactics').PokemonType18; atSec: number };
    tacticalHazards: import('./arena3d/arenaTypesAndProps').TacticalHazardNode3D[];
    tailwindTimer: number;
    atkBuffTimer: number;
    calmMindTimer: number;
    screenTimer: number;
    regenTimer: number;
    regenTick: number;
    helpingHandTimer: number;
    hitstopTimer?: number;
    hitstopCooldown?: number;
    ecologyStage?: number;
    activePacts?: Set<AwakeningPactId>;
    trinityMeteorCd?: number;
    trinityBadgeAwarded?: boolean;
    synergyRegenAccum?: number;
    timers: {
      spawn: number;
      trainer: number;
      sanctuary: number;
      hazard: number;
      rescue: number;
      safeHealCd: number;
      hudSync: number;
    };
    trainerWaveIdx: number;
    trainersDefeated: number;
    capturedBoss: { species: SpeciesId; name: string; level: number } | null;
    storyBossSpawned: boolean;
    endlessBossTimer: number;
    wildStaySec: number;
    wildZoneAnchorX: number;
    wildZoneAnchorZ: number;
    guardianWaveCount: number;
    nextId: number;
    dmgPops: { id: number; wx: number; wy: number; wz: number; text: string; color: string; life: number }[];
  } | null>(null);

  const buildResultSummary = (cleared: boolean, capturedOverride?: { species: SpeciesId; name: string; level: number } | null): RunResultSummary => {
    const sim = simRef.current;
    const survivedSec = Math.max(1, Math.round(sim?.elapsed ?? 1));
    const totalDamage = sim?.totalDamage ?? 0;
    const payload: SurvivorsResultPayload = {
      survivedSec,
      kills: sim?.kills ?? 0,
      runLevel: sim?.runLevel ?? 1,
      coinsCollected: sim?.coins ?? 0,
      cleared,
      remainingHpPct: sim ? Math.max(cleared ? 20 : 15, Math.round((Math.max(0, sim.hp) / sim.maxHp) * 100)) : 20,
    };
    const squadReport: FollowerReportRow[] = (sim?.followers ?? [])
      .map((f) => ({
        id: f.id,
        species: f.species,
        name: f.name,
        level: f.level,
        sprite: SPECIES_CATALOG[f.species].stageSprites[f.stage].animated,
        skills: [...f.skills],
        damageDealt: f.damageDealt,
        kills: f.kills,
        casts: f.casts,
      }))
      .sort((a, b) => b.damageDealt - a.damageDealt || b.kills - a.kills);
    if (cleared && activeWorldRun?.isGymChallenge && activeWorldRun.cityId && onUpdateMeta) {
      const wonCityId = activeWorldRun.cityId;
      onUpdateMeta?.((prev) => {
        const curTour = prev.worldTour ?? DEFAULT_WORLD_TOUR_STATE;
        if (curTour.clearedCityGyms.includes(wonCityId)) return prev;
        return {
          ...prev,
          worldTour: {
            ...curTour,
            clearedCityGyms: [...curTour.clearedCityGyms, wonCityId],
          },
        };
      });
    }
    return {
      payload,
      totalDamage,
      dps: Math.round(totalDamage / survivedSec),
      trainersDefeated: sim?.trainersDefeated ?? 0,
      capturedBoss: capturedOverride !== undefined ? capturedOverride : (sim?.capturedBoss ?? null),
      squadReport,
    };
  };

  const getPixelTexture = (url: string): THREE.Texture => {
    const cached = texCacheRef.current.get(url);
    if (cached) return cached;
    const loader = new THREE.TextureLoader();
    const tex = loader.load(url);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    texCacheRef.current.set(url, tex);
    return tex;
  };

  const createSpriteEntity = (
    url: string,
    scale: number,
    animGifUrl?: string,
    isShiny = false,
  ): {
    sprite: THREE.Mesh;
    shadow: THREE.Mesh;
    animSheet?: AnimatedSpriteSheet3D;
    backAnimSheet?: AnimatedSpriteSheet3D;
    pmdSheet?: Pmd8DirSheet3D;
  } => {
    const dexId = extractDexIdFromSpriteUrl(animGifUrl ?? url);
    const pmdSheet = dexId ? getPmd8DirSheet(dexId, url, isShiny) : undefined;
    const animSheet = !pmdSheet && animGifUrl ? getAnimatedGifTextures(animGifUrl, url, isShiny, dexId ?? undefined) : undefined;
    const backGifUrl =
      !pmdSheet && animGifUrl && animGifUrl.includes('/sprites/pokemon/')
        ? animGifUrl.replace('/sprites/pokemon/', '/sprites/pokemon/back/')
        : undefined;
    const backAnimSheet = backGifUrl ? getAnimatedGifTextures(backGifUrl, url, isShiny, dexId ?? undefined) : undefined;
    const mat = new THREE.MeshBasicMaterial({
      map: pmdSheet ? pmdSheet.rows[0][0] : animSheet ? animSheet.frames[0] : getPixelTexture(url),
      transparent: false,
      alphaTest: 0.35,
      depthWrite: true,
      side: THREE.DoubleSide,
    });
    const sprite = new THREE.Mesh(UPRIGHT_QUAD_GEO, mat);
    sprite.rotation.order = 'YXZ';
    sprite.scale.set(scale, scale, 1);
    const shadow = createDynamicSpriteShadowMesh(mat);
    tagSceneCategory3D(sprite, 'characters');
    tagSceneCategory3D(shadow, 'characters');
    return { sprite, shadow, animSheet, backAnimSheet, pmdSheet };
  };

  const computeFollowerMaxHp3D = (
    trainerMaxHp: number,
    role: PokemonCombatRole,
    level: number,
    stage: 'baby' | 'teen' | 'adult',
  ) => {
    const roleMeta = POKEMON_COMBAT_ROLES[role];
    const stageMult = stage === 'adult' ? 1.18 : stage === 'teen' ? 1.08 : 1.0;
    const base = Math.max(95, Math.round(trainerMaxHp * 0.92));
    return Math.round(base * roleMeta.hpMult * stageMult * (1 + (Math.max(1, level) - 1) * 0.16));
  };

  const syncFollowersView = () => {
    const sim = simRef.current;
    if (!sim) return;
    setFollowersView(
      sim.followers.map((f) => {
        const upSummary: Partial<Record<SurvivorSkillId, { level: number; summary: string }>> = {};
        for (const sid of f.skills) {
          const st = getSkillUpgradeState(f.skillUpgrades, sid);
          upSummary[sid] = {
            level: st.level,
            summary: formatSkillUpgradeSummary(st),
          };
        }
        return {
          id: f.id,
          sourcePetId: f.sourcePetId,
          species: f.species,
          name: f.name,
          level: f.level,
          role: f.role,
          nature: f.nature,
          sprite: SPECIES_CATALOG[f.species].stageSprites[f.stage].animated,
          staticSprite: SPECIES_CATALOG[f.species].stageSprites[f.stage].static,
          skills: [...f.skills],
          unlockedSkills: [...(f.unlockedSkills ?? f.skills)],
          skillUpgrades: upSummary,
        };
      }),
    );
  };

  const attachFollowerMeshes = (f: ActiveFollower) => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (f.sprite) scene.remove(f.sprite);
    if (f.shadow) {
      scene.remove(f.shadow);
      disposeDynamicSpriteShadowMesh(f.shadow);
    }
    if (f.tauntRing) {
      scene.remove(f.tauntRing);
      disposeOrganicAreaField3D(f.tauntRing);
    }
    if (f.leafMeshes) f.leafMeshes.forEach((m) => scene.remove(m));
    if (f.awakeningCrown) {
      disposeAwakeningCrown3D(f.awakeningCrown, scene);
      f.awakeningCrown = undefined;
    }
    if (f.alphaCrown) {
      disposeAwakeningCrown3D(f.alphaCrown, scene);
      f.alphaCrown = undefined;
    }

    const stageAsset = SPECIES_CATALOG[f.species].stageSprites[f.stage];
    const worldScale = getPokemonWorldScale3D(f.species, f.stage, f.isAlpha ? 1.24 : 1.0);
    const skinDef = f.skin ? getSkinDef(f.skin) : undefined;
    const { sprite, shadow, animSheet, backAnimSheet, pmdSheet } = createSpriteEntity(
      stageAsset.static,
      worldScale,
      stageAsset.animated,
      Boolean(skinDef?.usesOfficialShiny),
    );
    if (skinDef && skinDef.id !== 'classic' && !skinDef.usesOfficialShiny) {
      (sprite.material as THREE.MeshBasicMaterial).color.setHex(skinDef.tintHex3D);
    }
    sprite.position.set(f.x, f.y - 0.04, f.z);
    shadow.position.set(f.x, f.y + 0.06, f.z);
    scene.add(sprite, shadow);
    if (f.role === 'tank') {
      const tankAura = createOrganicAreaField3D({
        x: f.x,
        y: f.y,
        z: f.z,
        radius: Math.max(1.05, worldScale * 0.56),
        colorHex: 0x4dabf7,
        veilOpacity: 0.28,
        particleCount: 16,
        pointScale: 0.9,
      });
      tagSceneCategory3D(tankAura, 'vfx');
      scene.add(tankAura);
      f.tauntRing = tankAura;
    } else {
      f.tauntRing = undefined;
    }
    f.sprite = sprite;
    f.shadow = shadow;
    f.animSheet = animSheet;
    f.backAnimSheet = backAnimSheet;
    f.pmdSheet = pmdSheet;
    f.leafMeshes = [];
    if (f.isAlpha) {
      const aCrown = createAwakeningCrown3D({ kind: 'alpha', auraHex: 0xff2a4b });
      aCrown.group.position.set(f.x, f.y, f.z);
      tagSceneCategory3D(aCrown.group, 'vfx');
      scene.add(aCrown.group);
      f.alphaCrown = aCrown;
    }
  };

  const detachFollowerMeshes = (f: ActiveFollower) => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (f.sprite) scene.remove(f.sprite);
    if (f.shadow) {
      scene.remove(f.shadow);
      disposeDynamicSpriteShadowMesh(f.shadow);
    }
    if (f.tauntRing) {
      scene.remove(f.tauntRing);
      disposeOrganicAreaField3D(f.tauntRing);
    }
    if (f.leafMeshes) f.leafMeshes.forEach((m) => scene.remove(m));
    if (f.awakeningCrown) {
      disposeAwakeningCrown3D(f.awakeningCrown, scene);
      f.awakeningCrown = undefined;
    }
    if (f.alphaCrown) {
      disposeAwakeningCrown3D(f.alphaCrown, scene);
      f.alphaCrown = undefined;
    }
  };

  const addFollowerToRun = (
    species: SpeciesId,
    name?: string,
    stage: 'baby' | 'teen' | 'adult' = 'baby',
    sourcePetId?: string,
    skin?: PetSkinId,
    isAlpha?: boolean,
  ): boolean => {
    const sim = simRef.current;
    if (!sim || sim.followers.length >= maxFollowersRef.current) return false;
    const meta = SPECIES_CATALOG[species];
    const ang = (sim.followers.length * Math.PI * 2) / Math.max(1, sim.followers.length + 1);
    const fx = sim.px + Math.cos(ang) * 2.8;
    const fz = sim.pz + Math.sin(ang) * 2.8;
    const role = getPokemonCombatRole(species, meta.element);
    const boxSrc = sourcePetId ? save.pets.find((bp) => bp.id === sourcePetId) : undefined;
    const starterSkill = getStarterSkillForFollower({
      species,
      role,
      pinnedSkills: boxSrc?.pinnedSkills as SurvivorSkillId[] | undefined,
      bannedSkills: boxSrc?.bannedSkills as SurvivorSkillId[] | undefined,
      randomize: adventureStyleRef.current === 'vampire_rogue',
    });
    const fMaxHp = Math.round(computeFollowerMaxHp3D(sim.maxHp, role, 1, stage) * (isAlpha ? 1.2 : 1.0));
    const f: ActiveFollower = {
      id: sourcePetId ? `box_${sourcePetId}` : `rec_${Date.now()}_${sim.nextId++}`,
      sourcePetId,
      species,
      name: name ?? meta.defaultName,
      stage,
      level: 1,
      skin,
      role,
      hp: fMaxHp,
      maxHp: fMaxHp,
      invuln: 0,
      hitFlash: 0,
      fainted: false,
      reviveTimer: 0,
      tauntCd: role === 'tank' ? 1.2 : 0,
      skills: [starterSkill],
      unlockedSkills: [starterSkill],
      skillUpgrades: { [starterSkill]: createInitialSkillUpgradeState() },
      x: fx,
      y: getTerrainHeight3D(fx, fz),
      z: fz,
      vx: 0,
      vz: 0,
      wanderX: Math.cos(ang) * 3.0,
      wanderZ: Math.sin(ang) * 3.0,
      wanderTimer: 0.8 + Math.random() * 1.4,
      castAnim: 0,
      animTime: Math.random() * 2,
      damageDealt: 0,
      kills: 0,
      casts: 0,
      cds: [0.25],
      orbitAngle: ang,
      facingLeft: false,
      isAlpha: Boolean(isAlpha || boxSrc?.isAlpha),
      preferredAwakeningForm: boxSrc?.preferredAwakeningForm,
      bondLevel: boxSrc ? getPetBondInfo(boxSrc).level : 1,
    };
    sim.followers.push(f);
    attachFollowerMeshes(f);
    sound.playCry(getPokemonCryId(species, stage === 'adult' ? 20 : stage === 'teen' ? 10 : 5));
    syncFollowersView();
    return true;
  };

  const toggleFollowerInPause = (boxPet: PetRecord) => {
    const sim = simRef.current;
    if (!sim) return;
    const idx = sim.followers.findIndex((f) => f.sourcePetId === boxPet.id);
    if (idx !== -1) {
      if (sim.followers.length <= 1) {
        sound.play('error');
        showBanner('至少保留 1 只宝可梦跟随主角！');
        return;
      }
      sound.play('cancel');
      detachFollowerMeshes(sim.followers[idx]);
      sim.followers.splice(idx, 1);
      sim.followers.forEach((f, i) => {
        f.orbitAngle = (i * Math.PI * 2) / Math.max(1, sim.followers.length);
      });
      syncFollowersView();
      persistSimFollowersToSquad(sim.followers);
    } else {
      if (sim.followers.length >= maxFollowersRef.current) {
        sound.play('error');
        showBanner(`最多同时携带 ${maxFollowersRef.current} 只跟随宝可梦！`);
        return;
      }
      addFollowerToRun(
        boxPet.species,
        boxPet.name,
        getGrowthStage(boxPet.level, boxPet.species),
        boxPet.id,
        boxPet.skin,
      );
      persistSimFollowersToSquad(sim.followers);
    }
  };

  const setFollowerSkillSlot = (followerId: string, slot: number, skillId: SurvivorSkillId) => {
    const sim = simRef.current;
    if (!sim || slot < 0 || slot >= MAX_FOLLOWER_SKILLS) return;
    const target = sim.followers.find((f) => f.id === followerId);
    if (!target) return;
    if (slot >= target.skills.length) {
      sound.play('error');
      showBanner('该招式槽尚未解锁，升级时可随机领悟新招式！', 2200);
      return;
    }
    const restrictToUnlocked =
      adventureStyleRef.current === 'vampire_rogue' && !isDevCheatActive('allSkillsUnlocked');
    const unlockedPool = target.unlockedSkills ?? target.skills;
    if (restrictToUnlocked && !unlockedPool.includes(skillId)) {
      sound.play('error');
      showBanner('随机冒险模式仅可装配本局升级随机领悟的招式！', 2200);
      return;
    }
    const spEl = SPECIES_CATALOG[target.species]?.element ?? 'normal';
    const learnable = getLearnableSkillsForPokemon(target.species, spEl, target.role);
    if (!learnable.includes(skillId)) {
      sound.play('error');
      return;
    }
    sound.play('confirm');
    const prevSkillId = target.skills[slot];
    const nextSkills = [...target.skills];
    const existingIdx = nextSkills.indexOf(skillId);
    if (existingIdx !== -1 && existingIdx !== slot && prevSkillId) {
      // Swap two already-equipped slots cleanly instead of duplicating!
      nextSkills[existingIdx] = prevSkillId;
    }
    nextSkills[slot] = skillId;
    if (!nextSkills.includes('razor_leaf') && target.leafMeshes && sceneRef.current) {
      target.leafMeshes.forEach((m) => sceneRef.current?.remove(m));
      target.leafMeshes = [];
    }
    target.skills = nextSkills;
    if (!target.unlockedSkills.includes(skillId)) {
      target.unlockedSkills = [...target.unlockedSkills, skillId];
    }
    if (!target.skillUpgrades[skillId]) {
      target.skillUpgrades[skillId] = prevSkillId && target.skillUpgrades[prevSkillId]
        ? { ...target.skillUpgrades[prevSkillId] }
        : createInitialSkillUpgradeState();
    }
    syncFollowersView();
  };

  // Live-sync 3D combat followers whenever the user switches or edits their active Squad preset mid-battle!
  const activeSquadIdsKey = activeSquadPreset.petIds.join(',');
  useEffect(() => {
    if (phase !== 'playing') return;
    const sim = simRef.current;
    if (!sim) return;

    const desiredPets = effectiveSquadPets.slice(0, maxFollowers);
    if (desiredPets.length === 0) return;

    const desiredIds = desiredPets.map((p) => p.id);
    const currentBoxFollowers = sim.followers.filter((f) => Boolean(f.sourcePetId));
    const currentIds = currentBoxFollowers.map((f) => f.sourcePetId as string);
    if (
      currentIds.length === desiredIds.length &&
      currentIds.every((id, i) => id === desiredIds[i])
    ) {
      return;
    }

    const desiredSet = new Set(desiredIds);
    const reusedByPetId = new Map<string, ActiveFollower>();
    const keptWild: ActiveFollower[] = [];
    for (const f of sim.followers) {
      if (f.sourcePetId) {
        if (desiredSet.has(f.sourcePetId)) {
          reusedByPetId.set(f.sourcePetId, f);
        } else {
          detachFollowerMeshes(f);
        }
      } else {
        keptWild.push(f);
      }
    }

    const nextFollowers: ActiveFollower[] = [];
    desiredPets.forEach((boxPet, idx) => {
      const existing = reusedByPetId.get(boxPet.id);
      if (existing) {
        existing.name = boxPet.name;
        existing.level = Math.max(existing.level, boxPet.level);
        nextFollowers.push(existing);
      } else {
        // Adopt a freshly-captured wild follower of the same species/skin/alpha instead of spawning a 2nd duplicate copy!
        const wildMatchIdx = keptWild.findIndex(
          (wf) =>
            wf.species === boxPet.species &&
            (wf.skin ?? 'classic') === (boxPet.skin ?? 'classic') &&
            Boolean(wf.isAlpha) === Boolean(boxPet.isAlpha),
        );
        if (wildMatchIdx !== -1) {
          const [adopted] = keptWild.splice(wildMatchIdx, 1);
          adopted.id = `box_${boxPet.id}`;
          adopted.sourcePetId = boxPet.id;
          adopted.name = boxPet.name;
          adopted.level = Math.max(adopted.level, boxPet.level);
          adopted.nature = boxPet.nature;
          adopted.preferredAwakeningForm = boxPet.preferredAwakeningForm;
          adopted.bondLevel = getPetBondInfo(boxPet).level;
          nextFollowers.push(adopted);
          return;
        }
        const spMeta = SPECIES_CATALOG[boxPet.species];
        const stage = getGrowthStage(boxPet.level, boxPet.species);
        const ang = (idx * Math.PI * 2) / Math.max(1, desiredPets.length);
        const fx = sim.px + Math.cos(ang) * 2.8;
        const fz = sim.pz + Math.sin(ang) * 2.8;
        const role = getPokemonCombatRole(boxPet.species, spMeta.element);
        const starterSkill = getStarterSkillForFollower({
          species: boxPet.species,
          role,
          pinnedSkills: boxPet.pinnedSkills as SurvivorSkillId[] | undefined,
          bannedSkills: boxPet.bannedSkills as SurvivorSkillId[] | undefined,
          randomize: adventureStyleRef.current === 'vampire_rogue',
        });
        const fMaxHp = Math.round(computeFollowerMaxHp3D(sim.maxHp, role, 1, stage) * (boxPet.isAlpha ? 1.2 : 1.0));
        const fresh: ActiveFollower = {
          id: `box_${boxPet.id}`,
          sourcePetId: boxPet.id,
          species: boxPet.species,
          name: boxPet.name,
          stage,
          level: 1,
          skin: boxPet.skin,
          isAlpha: Boolean(boxPet.isAlpha),
          preferredAwakeningForm: boxPet.preferredAwakeningForm,
          bondLevel: getPetBondInfo(boxPet).level,
          nature: boxPet.nature,
          role,
          hp: fMaxHp,
          maxHp: fMaxHp,
          invuln: 0,
          hitFlash: 0,
          fainted: false,
          reviveTimer: 0,
          tauntCd: role === 'tank' ? 1.2 : 0,
          skills: [starterSkill],
          unlockedSkills: [starterSkill],
          skillUpgrades: { [starterSkill]: createInitialSkillUpgradeState() },
          x: fx,
          y: getTerrainHeight3D(fx, fz),
          z: fz,
          vx: 0,
          vz: 0,
          wanderX: Math.cos(ang) * 3.0,
          wanderZ: Math.sin(ang) * 3.0,
          wanderTimer: 0.8 + Math.random() * 1.4,
          castAnim: 0,
          animTime: Math.random() * 2,
          damageDealt: 0,
          kills: 0,
          casts: 0,
          cds: [0.25],
          orbitAngle: ang,
          facingLeft: false,
        };
        attachFollowerMeshes(fresh);
        nextFollowers.push(fresh);
      }
    });

    // Keep wild-recruited followers only while within maxFollowers cap
    for (const wf of keptWild) {
      if (nextFollowers.length < maxFollowers) {
        nextFollowers.push(wf);
      } else {
        detachFollowerMeshes(wf);
      }
    }

    nextFollowers.forEach((f, i) => {
      f.orbitAngle = (i * Math.PI * 2) / Math.max(1, nextFollowers.length);
    });
    sim.followers = nextFollowers;
    syncFollowersView();
  }, [phase, activeSquadIdx, activeSquadIdsKey, maxFollowers, save.pets]);

  // Dynamic BGM: only set hub/title track here; while 'playing', the single authoritative 3D zone tracker
  // controls town/night/indoor/safezone/adventure/battle BGM so two callers never fight!
  useEffect(() => {
    if (phase !== 'playing') {
      sound.setTrack('town');
    }
  }, [phase]);
  // Hub announcement marquee rotation (cycles across the latest Pokémon Center Daily editions!)
  useEffect(() => {
    if (phase !== 'hub') return;
    const timer = window.setInterval(() => {
      setNewsTickerIdx((i) => (i + 1) % LATEST_TICKER_ANNOUNCEMENTS.length);
    }, 4600);
    return () => window.clearInterval(timer);
  }, [phase]);

  // Responsive Priority+ single-row Hub dock measurement (packs as many tiles as fit in 1 row, overflows the rest into "More")
  useEffect(() => {
    if (phase !== 'hub' || worldMapOpen || externalPaused) return;
    const el = dockRowRef.current;
    if (!el) return;
    const recalc = () => {
      const w = el.clientWidth || window.innerWidth - 24;
      if (w <= 0) return;
      const TILE_MIN_W = 88;
      const GAP = 8;
      const maxSingleRow = w <= 560 ? 4 : 8;
      const fit = Math.max(3, Math.min(maxSingleRow, Math.floor((w + GAP) / (TILE_MIN_W + GAP))));
      setVisibleDockCount(fit);
    };
    recalc();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(recalc) : null;
    ro?.observe(el);
    window.addEventListener('resize', recalc);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', recalc);
    };
  }, [phase, worldMapOpen, externalPaused]);

  // Sync Difficulty, Mode & Weather Override cleanly with Minecraft-style World Settings!
  useEffect(() => {
    const prefDiff = save.prefs?.worldDifficulty;
    if (prefDiff && prefDiff !== difficultyId) setDifficultyId(prefDiff);
  }, [save.prefs?.worldDifficulty, difficultyId]);

  // Live Real-Time Weather & Independent Temperature Sync (Open-Meteo or manual Debug/World overrides!)
  useEffect(() => {
    let cancelled = false;
    const override = save.prefs?.worldWeatherMode;
    const manualIntensity: WeatherIntensity = save.prefs?.worldWeatherIntensity ?? 'moderate';
    const tempMode = save.prefs?.worldTempMode ?? 'auto';
    const manualTempC = save.prefs?.worldTempC ?? 22;

    if (override && override !== 'auto') {
      const tempByKind: Record<WeatherKind, number> = {
        clear: 25,
        cloudy: 19,
        rain: 17,
        storm: 16,
        hail: 2,
        snow: -2,
        windy: 18,
      };
      const windByIntensity: Record<WeatherIntensity, number> = {
        light: override === 'windy' ? 28 : 8,
        moderate: override === 'windy' ? 40 : 14,
        heavy: override === 'windy' ? 56 : 24,
      };
      const finalTemp = tempMode === 'manual' ? manualTempC : tempByKind[override];
      setLiveWeather(
        buildWeatherInfo(
          override,
          finalTemp,
          windByIntensity[manualIntensity],
          'fallback',
          '世界设置指定',
          override === 'clear' ? 'moderate' : manualIntensity,
        ),
      );
      return;
    }
    const tour = meta.worldTour ?? DEFAULT_WORLD_TOUR_STATE;
    const curCity = tour.currentCityId ? WORLD_CITIES.find((c) => c.id === tour.currentCityId) : null;
    const defHome = getDefaultHomeByLanguage(lang);
    const lat = curCity ? curCity.lat : (tour.homeCoords?.lat ?? defHome.lat);
    const lng = curCity ? curCity.lng : (tour.homeCoords?.lng ?? defHome.lng);
    const label = curCity ? curCity.name : (tour.homeCoords?.label ?? defHome.label);
    fetchLiveWeatherAt(lat, lng, label).then((info) => {
      if (cancelled) return;
      if (tempMode === 'manual') {
        setLiveWeather(
          buildWeatherInfo(
            info.kind,
            manualTempC,
            info.windKmh,
            info.source,
            info.locationLabel,
            info.intensity,
          ),
        );
      } else {
        setLiveWeather(info);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [
    save.prefs?.worldWeatherMode,
    save.prefs?.worldWeatherIntensity,
    save.prefs?.worldTempMode,
    save.prefs?.worldTempC,
    meta.worldTour?.currentCityId,
    meta.worldTour?.homeCoords?.lat,
    meta.worldTour?.homeCoords?.lng,
    lang,
  ]);

  // Live Geo-Latitude Season & Climate Zone (tracks northern/southern hemisphere & tropical/temperate/polar belts!)
  const [activeSeasonLat, setActiveSeasonLat] = useState<number>(() => {
    const tour = meta.worldTour ?? DEFAULT_WORLD_TOUR_STATE;
    const curCity = tour.currentCityId ? WORLD_CITIES.find((c) => c.id === tour.currentCityId) : null;
    const defHome = getDefaultHomeByLanguage(lang);
    return curCity ? curCity.lat : (tour.homeCoords?.lat ?? defHome.lat);
  });
  const activeSeasonLatRef = useRef<number>(activeSeasonLat);
  activeSeasonLatRef.current = activeSeasonLat;

  useEffect(() => {
    const tour = meta.worldTour ?? DEFAULT_WORLD_TOUR_STATE;
    const curCity = tour.currentCityId ? WORLD_CITIES.find((c) => c.id === tour.currentCityId) : null;
    const defHome = getDefaultHomeByLanguage(lang);
    const nextLat = curCity ? curCity.lat : (tour.homeCoords?.lat ?? defHome.lat);
    setActiveSeasonLat(nextLat);
  }, [meta.worldTour?.currentCityId, meta.worldTour?.homeCoords?.lat, lang]);

  const liveGeoSeason: GeoSeasonInfo = useMemo(
    () => resolveGeoSeason(activeSeasonLat, Date.now(), save.prefs?.worldSeasonMode ?? 'auto'),
    [activeSeasonLat, save.prefs?.worldSeasonMode],
  );
  const liveGeoSeasonRef = useRef<GeoSeasonInfo>(liveGeoSeason);
  liveGeoSeasonRef.current = liveGeoSeason;

  // Procedural Non-Looping Weather & Latitude-Seasonal Wildlife Ambience Sync
  const activeInteriorAudioRef = useRef(false);
  useEffect(() => {
    const isNightNow = solarInfo.phase === 'night' || solarInfo.phase === 'dusk';
    sound.setWeatherAmbience(liveWeather.kind, {
      indoor: phase === 'hub' ? false : activeInteriorAudioRef.current,
      isNight: isNightNow,
      dayPhase: solarInfo.phase,
      intensity: liveWeather.intensity,
      season: liveGeoSeason.season,
      climateZone: liveGeoSeason.climateZone,
      seasonManual: (save.prefs?.worldSeasonMode ?? 'auto') !== 'auto',
      tempC: liveWeather.tempC,
    });
  }, [
    liveWeather.kind,
    liveWeather.intensity,
    liveWeather.tempC,
    liveGeoSeason.season,
    liveGeoSeason.climateZone,
    save.prefs?.worldSeasonMode,
    solarInfo.phase,
    phase,
  ]);

  useEffect(() => {
    return () => {
      sound.setWeatherAmbience(null);
    };
  }, []);

  // Close transient in-HUD popovers whenever leaving live play or opening the pause/trainer menu
  useEffect(() => {
    if (phase !== 'playing' || externalPaused) {
      setBallPickerOpen(false);
    }
  }, [phase, externalPaused]);

  // Mobile Back / Swipe-Back coordination with App.tsx
  const arenaHasCloseableLayer =
    phase !== 'hub' ||
    worldMapOpen ||
    hubModal !== 'none' ||
    profileOpen ||
    squadEditorOpen ||
    shopOpen ||
    inRunTownShopOpen ||
    Boolean(activeBusStopModal) ||
    ballPickerOpen ||
    askQuickNavOpen ||
    mobilePartyOpen;

  useEffect(() => {
    onBackLayerActiveChange?.(arenaHasCloseableLayer);
  }, [arenaHasCloseableLayer, onBackLayerActiveChange]);

  useEffect(() => {
    if (!onRegisterBackHandler) return;
    const handler = (): boolean => {
      if (timeAlmanacOpen) {
        sound.play('cancel');
        setTimeAlmanacOpen(false);
        return phase !== 'hub';
      }
      if (worldMapOpen) {
        sound.play('cancel');
        setWorldMapOpen(false);
        return phase !== 'hub';
      }
      if (activeBusStopModal) {
        sound.play('cancel');
        setActiveBusStopModal(null);
        return true;
      }
      if (inRunTownShopOpen) {
        sound.play('cancel');
        setInRunTownShopOpen(false);
        return true;
      }
      if (shopOpen) {
        closeShopModal();
        return phase !== 'hub';
      }
      if (squadEditorOpen) {
        closeSquadEditor();
        return phase !== 'hub';
      }
      if (hubModal !== 'none') {
        closeHubModal();
        return phase !== 'hub' || profileOpen;
      }
      if (profileOpen) {
        closeProfileModal();
        return phase !== 'hub';
      }
      if (phase === 'world_map') {
        sound.play('cancel');
        setPhase('hub');
        return false;
      }
      if (phase === 'map_select') {
        closeMapSelect();
        return false;
      }
      if (phase === 'playing') {
        if (ballPickerOpen) {
          sound.play('cancel');
          setBallPickerOpen(false);
          return true;
        }
        if (askQuickNavOpen) {
          sound.play('cancel');
          setAskQuickNavOpen(false);
          return true;
        }
        if (mobilePartyOpen) {
          sound.play('cancel');
          setMobilePartyOpen(false);
          return true;
        }
        if (resultSummary) {
          closeResultAndRun(() => {
            onFinish(pet.id, resultSummary.payload, false);
            setPhase('hub');
          });
          return false;
        }
        // In live 3D adventure, pressing mobile Back opens the Trainer Menu & Settings
        // (matching desktop ESC) instead of accidentally abandoning the run!
        sound.play('cursor');
        onOpenPokemonManager('menu', true);
        return true;
      }
      return false;
    };
    onRegisterBackHandler(handler);
    return () => onRegisterBackHandler(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    onRegisterBackHandler,
    phase,
    hubModal,
    profileOpen,
    squadEditorOpen,
    shopOpen,
    inRunTownShopOpen,
    activeBusStopModal,
    ballPickerOpen,
    askQuickNavOpen,
    mobilePartyOpen,
    resultSummary,
    pet.id,
  ]);

  // =========================================================================
  // HIGH-CRAFT PIXEL-TEXTURED STEPPED VOXEL-TERRACED 3D WORLD ENGINE
  // =========================================================================
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    let disposed = false;
    const pal = BIOME_PALETTES[selectedBiome];
    const tex = getBiomeTextures(selectedBiome);

    // Reuse a single WebGLRenderer per live <canvas> across phase switches & Vite HMR Fast Refresh
    // so GLSL shader programs & WebGL2 contexts NEVER pile up across hot-reloads; if the canvas
    // actually detaches from DOM on unmount, we immediately dispose + forceContextLoss!
    const gWin = globalThis as unknown as {
      __POKE_POCKET_CANVAS_RENDERERS__?: WeakMap<HTMLCanvasElement, THREE.WebGLRenderer>;
    };
    if (!gWin.__POKE_POCKET_CANVAS_RENDERERS__) {
      gWin.__POKE_POCKET_CANVAS_RENDERERS__ = new WeakMap<HTMLCanvasElement, THREE.WebGLRenderer>();
    }
    const rendererRegistry = gWin.__POKE_POCKET_CANVAS_RENDERERS__;
    let renderer = rendererRegistry.get(canvas);
    if (!renderer || renderer.getContext().isContextLost()) {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: false,
        alpha: false,
        powerPreference: 'high-performance',
      });
      rendererRegistry.set(canvas, renderer);
    }
    const initW = Math.max(1, container.clientWidth || window.innerWidth);
    const initH = Math.max(1, container.clientHeight || window.innerHeight);
    // Pixel-art (NearestFilter, antialias: false) looks razor-sharp at <=1.5x DPR while slashing Retina GPU fill-rate by ~44%!
    const maxDpr = prefsRef.current.powerSaver
      ? 1.0
      : prefsRef.current.graphicsQuality === 'low'
        ? 1.0
        : prefsRef.current.graphicsQuality === 'medium'
          ? 1.2
          : 1.5;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.setSize(initW, initH, false);
    const enableShadows = !prefsRef.current.powerSaver;
    renderer.shadowMap.enabled = enableShadows;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = enableShadows;

    const scene = new THREE.Scene();
    sceneRef.current = scene;
    scene.background = new THREE.Color(pal.skyHex);
    scene.fog = new THREE.Fog(pal.fogHex, 64, 720);

    // Unified Ink-Studio 3D Pixel Pipeline + Volumetric Foliage + 3D Turf + Auto Governor Runtime (shared with Demo World!)
    const pixelStyleRuntime = createPixelStyleRuntime3D(scene, prefsRef.current);
    const pixelSplatVfx = createPixelSplatVfx3D(scene);

    // Persistent World Destruction Engine (Dynamic Material × Type × Weather Resistance, Real Terrain Craters, Surface State Map & Natural Recovery)
    // + Unified 7,000-Particle Physical Matter & Elemental Emergence Engine!
    const destructionSlotId = getActiveWorldCheckpointSlot();
    const isWildernessHub = phase !== 'playing' && !HUB_USE_LIVE_CITY_MAP;
    const destructionWorldScope = isWildernessHub
      ? 'hub_wilderness'
      : adventureStyleRef.current === 'vampire_rogue'
        ? `rogue:${selectedBiome}:${runNonce}`
        : 'overland';
    const worldDestruction = createWorldDestructionManager3D(destructionWorldScope);
    setActiveWorldDestructionManager3D(worldDestruction);
    const physicalParticles = createPhysicalParticleField3D(scene);
    const physicalSkillVfx = createPhysicalSkillVfx3D(scene, physicalParticles, getTerrainHeight3D);
    const skillConstructs = createDestructibleSkillConstructManager3D(scene, physicalParticles, {
      onShatter: (kind, intensity) => {
        sound.playShatterSfx(kind === 'ice_spire' ? 'ice' : 'stone', intensity);
      },
    });
    const skillAtmosphere = createSkillAtmosphereController3D(scene);
    const terrainTunnels = createTerrainTunnelManager3D({
      root: scene,
      getTerrainHeight: getTerrainHeight3D,
      particles: physicalParticles,
    });
    setActiveTerrainTunnelManager3D(terrainTunnels);
    const surfaceAccumulation = createWorldSurfaceAccumulation3D({
      root: scene,
      particles: physicalParticles,
      getTerrainHeight: getTerrainHeight3D,
      span: 120,
      segs: 84,
    });
    setActiveWorldSurfaceAccumulation3D(surfaceAccumulation);
    let accumCenterX = 0;
    let accumCenterZ = 0;
    let lastPhysicalSkillVfxMs = 0;
    let lastEnemyEliteVfxMs = 0;
    let lastEnemyCommonVfxMs = 0;
    const pendingSkillWorldImpacts: { remainSec: number; run: () => void }[] = [];
    let destructionSaveAcc = 0;
    let burningEmitAcc = 0;
    let reactionBannerCd = 0;

    // WebGL Context-Loss / Restore Self-Healing (prevents invisible sprite textures after OS sleep/wake or GPU reset!)
    const onWebglContextLost = (e: Event) => {
      e.preventDefault();
    };
    const onWebglContextRestored = () => {
      if (disposed) return;
      pixelStyleRuntime.invalidateTargets();
      markAllPmdTexturesNeedsUpdate();
      markAllCharacterTexturesNeedsUpdate();
      for (const t of texCacheRef.current.values()) {
        if (t) t.needsUpdate = true;
      }
      worldDestruction.surfaceMapTex.needsUpdate = true;
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            const bm = m as THREE.MeshBasicMaterial | THREE.MeshStandardMaterial | THREE.ShaderMaterial | null;
            if (!bm) continue;
            if ('map' in bm && bm.map) bm.map.needsUpdate = true;
            bm.needsUpdate = true;
          }
        }
      });
      pixelStyleRuntime.invalidateCaches();
      renderer.shadowMap.needsUpdate = enableShadows;
    };
    canvas.addEventListener('webglcontextlost', onWebglContextLost, false);
    canvas.addEventListener('webglcontextrestored', onWebglContextRestored, false);

    const camera = new THREE.PerspectiveCamera(64, initW / initH, 0.5, 22000);
    camera.position.set(0, 4.8, 10.5);

    const onResize = () => {
      if (disposed || !container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if(w<=0||h<=0)return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
      renderer.setSize(w, h, false);
    };
    window.addEventListener('resize', onResize);
    const canvasResizeObserver=typeof ResizeObserver==='undefined'?undefined:new ResizeObserver(onResize);
    canvasResizeObserver?.observe(container);

    // Rich HD-2D Sunlit 3D Lighting with Real-Time Directional Building & Bridge Shadows (Zero PointLight fragment overhead = locked 60fps!)
    const hemi = new THREE.HemisphereLight(pal.ambientHex, 0x3b7a42, 1.18);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(pal.sunHex, 1.24);
    sun.position.set(34, 50, 28);
    if (enableShadows) {
      const smSize =
        prefsRef.current.graphicsQuality === 'low'
          ? 768
          : prefsRef.current.graphicsQuality === 'medium'
            ? 1024
            : 1280;
      sun.castShadow = true;
      sun.shadow.mapSize.set(smSize, smSize);
      sun.shadow.camera.near = 6;
      sun.shadow.camera.far = 165;
      sun.shadow.camera.left = -74;
      sun.shadow.camera.right = 74;
      sun.shadow.camera.top = 74;
      sun.shadow.camera.bottom = -74;
      sun.shadow.bias = -0.0008;
      sun.shadow.normalBias = 0.045;
    }
    scene.add(sun);
    scene.add(sun.target);

    // 6 pooled dynamic nocturnal streetlight PointLights (attached to the nearest 3-story streetlamps around player at night!)
    // Gives continuous real 3D warm illumination on asphalt roads, curbs, vehicles, bus shelters & nearby building walls at negligible GPU cost!
    const NEAR_LAMP_LIGHT_COUNT = prefsRef.current.powerSaver ? 3 : 6;
    const nearbyLampLights: THREE.PointLight[] = Array.from({ length: NEAR_LAMP_LIGHT_COUNT }, () => {
      const pl = new THREE.PointLight(0xffc76e, 0, 42, 1.32);
      pl.castShadow = false;
      pl.position.set(0, -100, 0);
      scene.add(pl);
      return pl;
    });
    let lastLampPoolSyncX = Number.NaN;
    let lastLampPoolSyncZ = Number.NaN;
    let lastLampPoolGlow = -1;

    // 0. 360° Sunny Sky + Pixel Clouds + Layered Distant Mountain Skyline Ring!
    const horizonBackdrop = createHorizonBackdropMesh(selectedBiome);
    tagSceneCategory3D(horizonBackdrop, 'sky');
    scene.add(horizonBackdrop);

    // Configure Hub / non-playing scene terrain origin BEFORE terrain material & heightfield initialize:
    // While cities are closed (`HUB_USE_LIVE_CITY_MAP = false`), render a pure sunlit wilderness meadow instead of a city!
    if (phase !== 'playing') {
      if (HUB_USE_LIVE_CITY_MAP) {
        setRogueWildernessSeed3D(null);
        if (getActiveGeoTerrainOrigin() === null) {
          setActiveGeoTerrainOrigin(DEFAULT_GEO_ORIGIN);
        }
      } else {
        setActiveGeoTerrainOrigin(null);
        setRogueWildernessSeed3D(hubWildernessSeed);
      }
    }
    clearTerrainHeightCache3D();

    // 1. 3-RING NESTED CLIPMAP TERRAIN LOD (Fine 544u + Mid 4,400u/44km + Far 18,000u/180km = grand 1:10 horizons at 60fps!)
    const TERRAIN_SIZE = 544;
    const TERRAIN_SEGS = prefsRef.current.graphicsQuality === 'low' ? 84 : 112;
    const terrainGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, TERRAIN_SEGS, TERRAIN_SEGS);
    terrainGeo.rotateX(-Math.PI / 2);
    const terrainPosAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
    const unregisterRoadTerrainGrid=setRoadTerrainGrid({originX:terrainPosAttr.getX(0),originZ:terrainPosAttr.getZ(0),stepX:terrainPosAttr.getX(1)-terrainPosAttr.getX(0),stepZ:terrainPosAttr.getZ(TERRAIN_SEGS+1)-terrainPosAttr.getZ(0)});
    const terrainMat = createSculptedTerrainMaterial(selectedBiome, tex, WORLD_SECTOR_SIZE);
    terrainTunnels.setTerrainMaterial(terrainMat);
    const initAtm = getWeatherAtmosphereProfile(
      liveWeatherRef.current.kind,
      liveWeatherRef.current.intensity,
      liveWeatherRef.current.tempC,
    );
    syncTerrainGeoUniforms3D(
      terrainMat,
      !isWildernessHub && adventureStyleRef.current !== 'vampire_rogue',
      initAtm.snowCover,
      {
        wetness: initAtm.wetness,
        lightScale: initAtm.groundLightScale,
        hailSpecks: initAtm.hailSpecks,
        heatDry: initAtm.heatDry,
        timeSec: 0,
      },
    );
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = true;
    tagSceneCategory3D(terrainMesh, 'terrain');
    scene.add(terrainMesh);

    const midSegs = prefsRef.current.graphicsQuality === 'low' ? 64 : 88;
    const midTerrainGeo = new THREE.PlaneGeometry(4400, 4400, midSegs, midSegs);
    midTerrainGeo.rotateX(-Math.PI / 2);
    const midTerrainMesh = new THREE.Mesh(midTerrainGeo, terrainMat);
    tagSceneCategory3D(midTerrainMesh, 'terrain');
    scene.add(midTerrainMesh);

    const farSegs = prefsRef.current.graphicsQuality === 'low' ? 72 : 96;
    const farTerrainGeo = new THREE.PlaneGeometry(18000, 18000, farSegs, farSegs);
    farTerrainGeo.rotateX(-Math.PI / 2);
    const farTerrainMesh = new THREE.Mesh(farTerrainGeo, terrainMat);
    tagSceneCategory3D(farTerrainMesh, 'terrain');
    scene.add(farTerrainMesh);

    // 1B. Terrain-Clipped Organic Water Sheet (Subdivided near sheet with per-vertex river flowmap + Far 18,000u Horizon Ocean!)
    const waterMat = createPixelWaterMaterial(selectedBiome);
    const waterSegs = prefsRef.current.graphicsQuality === 'low' ? 24 : 44;
    const waterPlaneGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, waterSegs, waterSegs);
    waterPlaneGeo.rotateX(-Math.PI / 2);
    {
      const wCount = waterPlaneGeo.attributes.position.count;
      const wFlow = new Float32Array(wCount * 4);
      for (let i = 0; i < wCount; i++) {
        wFlow[i * 4] = 0.82;
        wFlow[i * 4 + 1] = 0.57;
        wFlow[i * 4 + 2] = 0.55;
        wFlow[i * 4 + 3] = 0.0;
      }
      waterPlaneGeo.setAttribute('aWaterFlow', new THREE.BufferAttribute(wFlow, 4));
    }
    const waterPlaneMesh = new THREE.Mesh(waterPlaneGeo, waterMat);
    waterPlaneMesh.position.set(0, WATER_LEVEL_3D, 0);
    tagSceneCategory3D(waterPlaneMesh, 'terrain');
    scene.add(waterPlaneMesh);

    const farWaterGeo = new THREE.PlaneGeometry(18000, 18000);
    farWaterGeo.rotateX(-Math.PI / 2);
    {
      const fwCount = farWaterGeo.attributes.position.count;
      const fwFlow = new Float32Array(fwCount * 4);
      for (let i = 0; i < fwCount; i++) {
        fwFlow[i * 4] = 0.82;
        fwFlow[i * 4 + 1] = 0.57;
        fwFlow[i * 4 + 2] = 0.55;
        fwFlow[i * 4 + 3] = 0.0;
      }
      farWaterGeo.setAttribute('aWaterFlow', new THREE.BufferAttribute(fwFlow, 4));
    }
    const farWaterPlaneMesh = new THREE.Mesh(farWaterGeo, waterMat);
    farWaterPlaneMesh.position.set(0, WATER_LEVEL_3D - 0.12, 0);
    tagSceneCategory3D(farWaterPlaneMesh, 'terrain');
    scene.add(farWaterPlaneMesh);

    const floatingLilyPads = new Set<{ mesh: THREE.Mesh; baseY: number; phase: number }>();
    const lilyMat = createWeatherFloraMaterial3D(tex.lilyPad, 0.15);
    const lotusMat = createWeatherFloraMaterial3D(tex.lilyLotus, 0.15);
    const cattailMat = createWeatherFloraMaterial3D(tex.cattail, 0.15);
    const lilyGeo = new THREE.PlaneGeometry(1, 1);
    lilyGeo.rotateX(-Math.PI / 2);

    // Sparkling organic Surf Mount mist & water droplets under Hero when riding a Water-type Pokémon!
    const surfRingMesh = createOrganicAreaField3D({
      x: 0,
      y: 0,
      z: 0,
      radius: 1.48,
      colorHex: 0x74c0fc,
      veilOpacity: 0.42,
      particleCount: 20,
    });
    surfRingMesh.visible = false;
    tagSceneCategory3D(surfRingMesh, 'vfx');
    scene.add(surfRingMesh);

    const chunkState = { x: 99999, z: 99999 };

    // 2. Rich Organic Pixel-Art Flora, Toadstool Mushrooms, Flowers, Bushes & Tapered Pixel Trees!
    // Uses Shared Upright Y-Billboard MeshBasicMaterials (authentic 3D top-down foreshortening!) + 2-Tier LOD Streaming + Far Culling!
    const floraGroup = new THREE.Group();
    tagSceneCategory3D(floraGroup, 'flora');
    scene.add(floraGroup);

    // 2B. Real-Earth Metropolis at Active GPS City Origin (0, 0) — OR Pure Random Wilderness in Roguelike Adventure Mode!
    const townsGroup = new THREE.Group();
    tagSceneCategory3D(townsGroup, 'buildings');
    scene.add(townsGroup);
    const activeGeoNow = getActiveGeoTerrainOrigin();
    const isPureRogueWilderness =
      isWildernessHub ||
      (phase === 'playing' &&
        (adventureStyleRef.current === 'vampire_rogue' || isRogueWildernessMode3D()) &&
        !activeGeoNow);
    let geoHighwayStreamer: ReturnType<typeof createInterCityHighwayStreamer3D> | null = null;
    if (!activeGeoNow && !isPureRogueWilderness) {
      const roadNetGroup = buildInterTownRoadNetwork3D(
        (x, z) => getTerrainHeight3D(x, z),
        (x, z) => getRawNaturalTerrainHeight3D(x, z),
      );
      tagSceneCategory3D(roadNetGroup, 'terrain');
      townsGroup.add(roadNetGroup);
    } else if (activeGeoNow) {
      geoHighwayStreamer = createInterCityHighwayStreamer3D({
        scene,
        getGroundHeight: (x, z) => getTerrainHeight3D(x, z),
      });
      geoHighwayStreamer.updateAround(0, 0, true);
    }
    const mountedGeoCityIds = new Set<string>();
    const townSpecs = isPureRogueWilderness
      ? []
      : activeGeoNow
        ? [
            {
              id: `geo_city_${activeGeoNow.startCityId ?? 'shanghai'}`,
              name: activeGeoNow.startCityName || '上海市',
              x: 0,
              z: 0,
              seed: hashCitySeed(activeGeoNow.startCityId ?? 'shanghai'),
              plazaRadius: 185,
              plateauY: 1.65,
              landmarkCityId: activeGeoNow.startCityId ?? 'shanghai',
            },
          ]
        : WORLD_TOWNS_3D;
    if (activeGeoNow) {
      mountedGeoCityIds.add(activeGeoNow.startCityId ?? 'shanghai');
    }
    const activeTownLayoutSpecs = [...townSpecs];
    // Register active city streets & rails BEFORE building 3D meshes so terrain roadbeds grade 100% flat!
    registerActiveTownRoadLayouts3D(activeTownLayoutSpecs);
    let urbanSyncX=Infinity,urbanSyncZ=Infinity;
    const syncUrbanAt=(x:number,z:number,force=false)=>{if(!force&&Math.hypot(x-urbanSyncX,z-urbanSyncZ)<128)return;urbanSyncX=x;urbanSyncZ=z;syncUrbanTerrainUniforms3D(terrainMat,getUrbanRegions3D(),x,z)};
    syncUrbanAt(0,0,true);
    if (geoHighwayStreamer) {
      geoHighwayStreamer.updateAround(0, 0, true);
    }
    const proceduralTowns: ProceduralTownInstance[] = townSpecs.map((spec) => {
      const t = buildProceduralTown3D(
        spec.id,
        spec.x,
        spec.z,
        spec.seed,
        (x, z) => getTerrainHeight3D(x, z),
        spec.name,
        spec.plazaRadius,
        spec.landmarkCityId,
      );
      townsGroup.add(t.group);
      return t;
    });
    const syncUpperFloors = () => {
      setWalkableBuildingFloorZones3D(proceduralTowns.flatMap((t) => t.upperFloorZones));
    };
    const getBuildingPortals = (): AutoNavBuildingPortalInfo[] =>
      proceduralTowns.flatMap((t) =>
        t.interiors.map((b) => ({
          id: b.id,
          cx: b.cx,
          cz: b.cz,
          halfW: b.halfW,
          halfD: b.halfD,
          rotY: b.rotY,
          dualDoors: b.dualDoors,
        })),
      );
    syncUpperFloors();
    const activeTownIdRef = { current: null as string | null };
    const persistState = { lastAt: 0 };
    let hubClearingX = 0;
    let hubClearingZ = 0;
    const isInsideAnyTownPlaza = (wx: number, wz: number, pad = 2.5) =>
      (isWildernessHub && Math.hypot(wx - hubClearingX, wz - hubClearingZ) < 23.0) ||
      proceduralTowns.some((t) => Math.hypot(wx - t.centerX, wz - t.centerZ) < t.safeRadius + pad) ||
      urbanGroundWeight([...getUrbanRegions3D()], wx, wz) > 0.2;

    // 2B-Nav. 3D Golden Breadcrumb Trail & Destination Beacon for 1-Click A* Auto-Pathfinding!
    const autoNavTrailGroup = new THREE.Group();
    autoNavTrailGroup.visible = false;
    tagSceneCategory3D(autoNavTrailGroup, 'vfx');
    scene.add(autoNavTrailGroup);
    const autoNavLineMat = new THREE.LineBasicMaterial({
      color: 0xffd43b,
      transparent: true,
      opacity: 0.92,
      depthTest: false,
    });
    const autoNavLineGeo = new THREE.BufferGeometry();
    const autoNavLine = new THREE.Line(autoNavLineGeo, autoNavLineMat);
    autoNavLine.renderOrder = 26;
    autoNavTrailGroup.add(autoNavLine);
    const autoNavBeaconRing = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.92, 24),
      new THREE.MeshBasicMaterial({
        color: 0xffd43b,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.92,
        depthTest: false,
      }),
    );
    autoNavBeaconRing.rotation.x = -Math.PI / 2;
    autoNavBeaconRing.renderOrder = 26;
    autoNavTrailGroup.add(autoNavBeaconRing);

    const rebuildAutoNavTrailVisuals = (fromX: number, fromZ: number, waypoints: AutoNavWaypoint[], fromIdx: number) => {
      const pts: THREE.Vector3[] = [
        new THREE.Vector3(fromX, getWalkableSurfaceHeight3D(fromX, fromZ) + 0.26, fromZ),
      ];
      for (let wi = fromIdx; wi < waypoints.length; wi++) {
        const wp = waypoints[wi];
        const prev = pts[pts.length - 1];
        const segDist = Math.hypot(wp.x - prev.x, wp.z - prev.z);
        const subSteps = Math.max(1, Math.min(24, Math.ceil(segDist / 3.5)));
        for (let s = 1; s <= subSteps; s++) {
          const t = s / subSteps;
          const ix = prev.x + (wp.x - prev.x) * t;
          const iz = prev.z + (wp.z - prev.z) * t;
          pts.push(new THREE.Vector3(ix, getWalkableSurfaceHeight3D(ix, iz) + 0.26, iz));
        }
      }
      autoNavLineGeo.setFromPoints(pts);
      const goalWp = waypoints[waypoints.length - 1];
      if (goalWp) {
        autoNavBeaconRing.position.set(
          goalWp.x,
          getWalkableSurfaceHeight3D(goalWp.x, goalWp.z) + 0.24,
          goalWp.z,
        );
      }
      autoNavTrailGroup.visible = pts.length >= 2;
    };

    const syncAutoNavTargets = () => {
      const items: AutoNavTargetItem[] = [];
      const iconByKind: Record<string, { icon: string; sub: string; order: number }> = {
        pokemon_center: { icon: '/sprites/items/potion.png', sub: '室内 · 乔伊恢复柜台', order: 1 },
        poke_mart: { icon: '/sprites/items/poke-ball.png', sub: '室内 · 四层货架超市收银台', order: 2 },
        hotel_desk: { icon: '/sprites/items/luxury-ball.png', sub: '室内 · 前台办理房卡入住', order: 3 },
        hotel_rest: { icon: '/sprites/items/luxury-ball.png', sub: '室内 · 豪华休息大厅', order: 3 },
        restaurant: { icon: '/sprites/items/sitrus-berry.png', sub: '室内 · 树果料理吧台', order: 4 },
        city_bus_stop: { icon: '/sprites/items/town-map.png', sub: '室外 · 市内公交与城际巴士站', order: 5 },
        transit_station: { icon: '/sprites/items/vs-seeker.png', sub: '城郊 · 虹桥高铁站枢纽', order: 6 },
        npc_chat: { icon: '/sprites/items/poke-radar.png', sub: '街区居民交谈点', order: 7 },
      };
      for (const town of proceduralTowns) {
        for (const pt of town.interactPoints) {
          // Skip generic NPC chat points, interactive doors & upstairs locked beds in city-wide Auto-Nav list
          if (
            pt.kind === 'npc_chat' ||
            pt.kind === 'building_door' ||
            pt.kind === 'hotel_bed' ||
            pt.id.includes('suite_bed')
          ) {
            continue;
          }
          const meta = iconByKind[pt.kind] ?? { icon: '/sprites/items/poke-ball.png', sub: town.name, order: 8 };
          items.push({
            id: pt.id,
            label: pt.label,
            subLabel: pt.kind === 'city_bus_stop' && pt.hint ? pt.hint : `${town.name} · ${meta.sub}`,
            icon: meta.icon,
            x: pt.x,
            z: pt.z,
          });
        }
        const houses = town.interiors.filter((b) => b.kind === 'house').slice(0, 3);
        houses.forEach((h, hi) => {
          const foyerX = h.cx + Math.sin(h.rotY) * (h.halfD * 0.28);
          const foyerZ = h.cz + Math.cos(h.rotY) * (h.halfD * 0.28);
          items.push({
            id: `nav_house_${town.id}_${h.id}`,
            label: `🏠 ${h.name || `${town.name}·训练家公寓 ${hi + 1}号`}`,
            subLabel: '可步入精装四区公寓室内',
            icon: '/sprites/items/soothe-bell.png',
            x: foyerX,
            z: foyerZ,
          });
        });
      }
      // Also surface active city's Outer-Ring Inter-City Highway Portals (`出城立交口`) so players can walk straight onto inter-city roads!
      const hwyNet = isPureRogueWilderness ? null : getCompiledInterCityNetwork();
      if (hwyNet) {
        const startId = activeGeoNow?.startCityId ?? 'shanghai';
        for (const p of hwyNet.exitPortals) {
          if (p.cityId !== startId) continue;
          items.push({
            id: `nav_${p.id}`,
            label: `🛣️ ${p.highwayLabel}出城口（往${p.destCityName}）`,
            subLabel: `顺着市内主干道直通${p.destCityName}（约 ${p.distKm}km）`,
            icon: '/sprites/items/town-map.png',
            x: p.x,
            z: p.z,
          });
        }
      }
      const priorityOf = (id: string) =>
        id.includes('center')
          ? 1
          : id.includes('mart')
            ? 2
            : id.includes('hotel')
              ? 3
              : id.includes('rest')
                ? 4
                : id.includes('house')
                  ? 5
                  : id.includes('station')
                    ? 6
                    : id.includes('plaza')
                      ? 7
                      : 8;
      items.sort((a, b) => priorityOf(a.id) - priorityOf(b.id));
      setAutoNavTargets(items);
    };
    syncAutoNavTargets();

    const formatNavMeterDist = (dM: number) =>
      dM < 1000
        ? `${Math.max(1, Math.round(dM))} m`
        : dM < 10000
          ? `${(dM / 1000).toFixed(2)} km`
          : dM < 100000
            ? `${(dM / 1000).toFixed(1)} km`
            : `${Math.round(dM / 1000)} km`;

    const getCurrentGearBaseSpeed = () => {
      const r = rideModeRef.current;
      if (r === 'jet') return 320;
      if (r === 'fly') return 115;
      if (r === 'dash') return 38;
      return keysRef.current.has('shift') ? 22 : 8.2;
    };

    stopAutoNavRef.current = (silent = false) => {
      if (autoNavRef.current) {
        autoNavRef.current = null;
        setAutoNavActiveLabel(null);
        setAutoNavDistM(null);
        setAutoNavEtaSec(null);
        autoNavTrailGroup.visible = false;
        if (!silent) {
          sound.play('cancel');
          showBanner('🧭 已停止自动寻路', 1500);
        }
      }
    };

    startAutoNavRef.current = ({ label, x, z }) => {
      const curSim = simRef.current;
      if (!curSim) return;
      const allCols = proceduralTowns.flatMap((t) => t.colliders);
      const portals = getBuildingPortals();
      const canSurf =
        isDevCheatActive('freeWater') || curSim.followers.some((f) => canPokemonSurfMount3D(f.species, f.stage));
      // 1. Instant `< 0.15ms` macro-heading kickoff so protagonist starts walking on Frame 1!
      const kickoffWaypoints = computeInstantKickoffWaypoints3D(
        curSim.px,
        curSim.pz,
        x,
        z,
        allCols,
        canSurf,
        portals,
      );
      // 2. Frame-budgeted (`2.2ms/frame`) detailed A* job refines obstacles/doorways/bridges in the background!
      const planningJob = createAutoWalkPathJob3D(
        curSim.px,
        curSim.pz,
        x,
        z,
        allCols,
        canSurf,
        portals,
      );
      autoNavRef.current = {
        label,
        goalX: x,
        goalZ: z,
        waypoints: kickoffWaypoints,
        idx: 0,
        stuckTimer: 0,
        lastCheckX: curSim.px,
        lastCheckZ: curSim.pz,
        planningJob,
        hasRemainingHorizon: false,
      };
      const rawWorldDist = Math.hypot(x - curSim.px, z - curSim.pz);
      const metersPerUnit = getActiveGeoTerrainOrigin() ? 1000 / GEO_UNITS_PER_KM : 1;
      const initDistM = Math.max(1, Math.round(rawWorldDist * metersPerUnit));
      const curSpd = Math.max(1, getCurrentGearBaseSpeed() * curSim.speedMult);
      const initEtaSec = Math.max(1, Math.ceil(rawWorldDist / curSpd));
      lastNavDistSyncMsRef.current = performance.now();
      setAutoNavDistM(initDistM);
      setAutoNavEtaSec(initEtaSec);
      setAutoNavActiveLabel(`${label} · 路线规划中…`);
      rebuildAutoNavTrailVisuals(curSim.px, curSim.pz, kickoffWaypoints, 0);
      showBanner(`🧭 已出发前往「${label}」· 距目标 ${formatNavMeterDist(initDistM)}（按 WASD 可随时接管）`, 2400);
    };

    // 2C. Rich HD-2D 3D Weather Visuals (680 Slanted Rain Streaks, Ground Splashes, Snow, Bouncing Hail & Forked Storm Lightning!)
    const weatherVisuals3D = createWeatherVisuals3D(scene);
    let windClock = 0;
    const { syncFloraBillboards, worldInteractNodes, destructibleProps, resolveWorldFloraCollisions, syncDestructiblePropVisual, syncAllDestructibleProps, refreshTerrainVerticesLocal, placedFloraCells, updateWorldAround, refreshUrbanFlora } = createArenaFloraStreamer3D({ chunkState, cattailMat, farTerrainGeo, farTerrainMesh, farWaterPlaneMesh, floatingLilyPads, floraGroup, isInsideAnyTownPlaza, lilyGeo, lilyMat, lotusMat, midTerrainGeo, midTerrainMesh, prefsRef, selectedBiome, terrainGeo, terrainMesh, terrainPosAttr, tex, waterPlaneMesh });

    const getLiveDestructionWeather = (): DestructionWeatherContext => {
      const lw = liveWeatherRef.current;
      const atm = getWeatherAtmosphereProfile(lw.kind, lw.intensity, lw.tempC);
      return {
        weatherKind: lw.kind,
        wetness: atm.wetness,
        snowCover: atm.snowCover,
        heatDry: atm.heatDry,
        tempC: lw.tempC,
      };
    };

    // Async load persisted world destruction deltas from IndexedDB & apply weather/time healing retroactively!
    if (destructionWorldScope === 'overland') {
      void loadWorldDestructionForSlot(destructionSlotId, destructionWorldScope).then((snap) => {
        if (disposed || !snap) return;
        const recoveryMode = prefsRef.current.worldDestructionRecovery ?? 'normal';
        worldDestruction.importSnapshot(snap, getLiveDestructionWeather(), recoveryMode);
        clearTerrainHeightCache3D();
        refreshTerrainVerticesLocal();
        syncAllDestructibleProps();
        pixelStyleRuntime.invalidateCaches();
        const curSim = simRef.current;
        worldDestruction.syncSurfaceMapAround(curSim?.px ?? 0, curSim?.pz ?? 0, true, getRawNaturalTerrainHeight3D);
        syncTerrainDestructionUniforms3D(terrainMat, worldDestruction.surfaceMapTex, worldDestruction.surfaceMapBounds);
      });
    }

    // Listen for manual "Restore World Terrain" reset button from Settings -> World!
    const onResetWorldDestruction = () => {
      if (disposed) return;
      worldDestruction.resetAll();
      physicalParticles.clearAll();
      physicalSkillVfx.clearAll();
      skillConstructs.clearAll();
      skillAtmosphere.clearAll();
      pendingSkillWorldImpacts.length = 0;
      terrainTunnels.clearAll();
      surfaceAccumulation.clearAll();
      void clearWorldDestructionForSlot(destructionSlotId, destructionWorldScope);
      clearTerrainHeightCache3D();
      refreshTerrainVerticesLocal();
      syncAllDestructibleProps();
      pixelStyleRuntime.invalidateCaches();
      syncTerrainDestructionUniforms3D(terrainMat, worldDestruction.surfaceMapTex, worldDestruction.surfaceMapBounds);
      syncTerrainTunnelUniforms3D(terrainMat, terrainTunnels.getPortalUniformPayload(null));
      showBanner('🌿 已恢复当前世界原始地貌与植被！', 2400);
    };
    window.addEventListener('poke-pocket:reset-world-destruction', onResetWorldDestruction);
    // 4. 3D Roadside Safe Zones (Boxy placeholder buildings temporarily removed pending custom pixel-art redesign!)
    const safeZoneMeshes = new Map<string, { group: THREE.Group; ring: THREE.Mesh }>();
    const syncSafeZones3D = (_cx: number, _cz: number) => {
      void createSafeZone3DMesh;
      void safeZoneMeshes;
    };

    // 5. High-Craft 48x56 Animated 4-Direction x 5-Pose Upright Y-Billboard Hero (Switchable Red/Misty/Brock/Blue!)
    const heroFrames = getHeroSpriteFrames(metaRef.current.activeHero);
    const playerSpriteMat = new THREE.MeshBasicMaterial({
      map: heroFrames.down_idle0 ?? heroFrames.down_0,
      transparent: false,
      alphaTest: 0.35,
      depthWrite: true,
      side: THREE.DoubleSide,
    });
    const playerSprite = new THREE.Mesh(UPRIGHT_QUAD_GEO, playerSpriteMat);
    playerSprite.rotation.order = 'YXZ';
    playerSprite.scale.set(2.55, 2.85, 1);
    playerSprite.position.set(0, -0.04, 0);
    tagSceneCategory3D(playerSprite, 'characters');
    scene.add(playerSprite);
    const playerShadow = createDynamicSpriteShadowMesh(playerSpriteMat);
    tagSceneCategory3D(playerShadow, 'characters');
    scene.add(playerShadow);

    // 5B. Real 3D Pokémon Mount Sprite + Shadow (rendered directly underneath Protagonist with saddle offset & PMD 8-dir animation!)
    const mountSpriteMat = new THREE.MeshBasicMaterial({
      map: heroFrames.down_idle0 ?? heroFrames.down_0,
      transparent: false,
      alphaTest: 0.35,
      depthWrite: true,
      side: THREE.DoubleSide,
    });
    const mountSprite = new THREE.Mesh(UPRIGHT_QUAD_GEO, mountSpriteMat);
    mountSprite.rotation.order = 'YXZ';
    mountSprite.visible = false;
    tagSceneCategory3D(mountSprite, 'characters');
    scene.add(mountSprite);
    const mountShadow = createDynamicSpriteShadowMesh(mountSpriteMat);
    mountShadow.visible = false;
    tagSceneCategory3D(mountShadow, 'characters');
    scene.add(mountShadow);
    const mountRuntime: {
      spec: ActiveMountSpec3D | null;
      key: string;
      pmdSheet?: Pmd8DirSheet3D;
      fallbackTex?: THREE.Texture;
      summonAnim: number;
      trailAcc: number;
      ramHitCds: Map<number, number>;
    } = {
      spec: null,
      key: '',
      summonAnim: 0,
      trailAcc: 0,
      ramHitCds: new Map<number, number>(),
    };

    // Initialize Active Simulation State (Integrating Lab Upgrades + Active Hero + Pet Enhance/Pinned Skills!)
    const mb = metaBonusesRef.current;
    setRerollsLeft(1 + mb.rerolls);
    setBanishMode(false);
    banishedIdsRef.current.clear();

    const stats = computeBattleStats(pet);
    const petEnhMult = 1 + (pet.enhanceLevel ?? 0) * 0.06;
    const maxHp = Math.max(125, Math.round(stats.maxHp * 1.25 * petEnhMult + mb.maxHpFlat));
    // Every fresh adventure/rogue run MUST start at 100% full HP (never carry over 25% defeat health from a previous run!)
    const startHp = maxHp;
    // Use the currently selected Saved Battle Squad Preset (non-sleeping Pokémon only!)
    const presetIds = activeSquadPreset.petIds;
    const presetAwake = presetIds
      .map((id) => save.pets.find((p) => p.id === id))
      .filter((p): p is PetRecord => p !== undefined && !p.isSleeping);
    const awakePets =
      presetAwake.length > 0
        ? presetAwake
        : [pet, ...save.pets.filter((p) => p.id !== pet.id)].filter((p) => !p.isSleeping);
    const squadSource = (awakePets.length > 0 ? awakePets : [pet]).slice(0, maxFollowersRef.current);
    const initialFollowers: ActiveFollower[] = [];
    squadSource.forEach((p, idx) => {
      const metaSp = SPECIES_CATALOG[p.species];
      const stage = getGrowthStage(p.level, p.species);
      const ang = (idx * Math.PI * 2) / squadSource.length + 0.5;
      const fx = Math.cos(ang) * 2.9;
      const fz = Math.sin(ang) * 2.9;
      const role = getPokemonCombatRole(p.species, metaSp.element);
      const starterSkill = getStarterSkillForFollower({
        species: p.species,
        role,
        pinnedSkills: p.pinnedSkills as SurvivorSkillId[] | undefined,
        bannedSkills: p.bannedSkills as SurvivorSkillId[] | undefined,
        randomize: adventureStyleRef.current === 'vampire_rogue',
      });
      const fMaxHp = computeFollowerMaxHp3D(maxHp, role, 1, stage);
      const f: ActiveFollower = {
        id: `box_${p.id}`,
        sourcePetId: p.id,
        species: p.species,
        name: p.name,
        stage,
        level: 1,
        skin: p.skin,
        nature: p.nature,
        role,
        hp: fMaxHp,
        maxHp: fMaxHp,
        invuln: 0,
        hitFlash: 0,
        fainted: false,
        reviveTimer: 0,
        tauntCd: role === 'tank' ? 1.2 : 0,
        skills: [starterSkill],
        unlockedSkills: [starterSkill],
        skillUpgrades: { [starterSkill]: createInitialSkillUpgradeState() },
        x: fx,
        y: getTerrainHeight3D(fx, fz),
        z: fz,
        vx: 0,
        vz: 0,
        wanderX: Math.cos(ang) * 3.1,
        wanderZ: Math.sin(ang) * 3.1,
        wanderTimer: 0.7 + idx * 0.55,
        castAnim: 0,
        animTime: idx * 0.35,
        damageDealt: 0,
        kills: 0,
        casts: 0,
        cds: [0.25 + idx * 0.1],
        orbitAngle: ang,
        facingLeft: false,
        isAlpha: Boolean(p.isAlpha),
        preferredAwakeningForm: p.preferredAwakeningForm,
        bondLevel: getPetBondInfo(p).level,
      };
      initialFollowers.push(f);
      attachFollowerMeshes(f);
    });

    // Resume the player's exact last saved world coordinates (`lat, lng` / `x, z`) in Care World / Hub — but ALWAYS drop cleanly at (0, 0) of the freshly randomized wilderness in Random Adventure Mode!
    let startPx = isPureRogueWilderness ? 0 : -22;
    let startPz = isPureRogueWilderness ? 0 : 12;
    let startFacing = 0;
    const hasInitialWaterSurfer =
      isDevCheatActive('freeWater') || initialFollowers.some((f) => canPokemonSurfMount3D(f.species, f.stage));
    if (!isPureRogueWilderness) {
      const cp = loadWorldCheckpoint();
      const geoOrigin = getActiveGeoTerrainOrigin();
      if (cp) {
        if (geoOrigin && cp.mode === 'geo') {
          if (cp.lat !== undefined && cp.lng !== undefined) {
            prefetchGeoDetailAround(cp.lat, cp.lng);
            const wp = geoToWorld(cp.lat, cp.lng, geoOrigin);
            if (wp) {
              startPx = wp.x;
              startPz = wp.z;
              startFacing = cp.facingAngle;
            }
          } else if (cp.cityId === (geoOrigin.startCityId ?? 'shanghai')) {
            startPx = cp.x;
            startPz = cp.z;
            startFacing = cp.facingAngle;
          }
        } else if (!geoOrigin && cp.mode === 'procedural') {
          startPx = cp.x;
          startPz = cp.z;
          startFacing = cp.facingAngle;
        }
      }
    }
    // Guarantee spawn is not trapped inside a solid building wall or deep water without a Water surfer (preserves bridges, highways & hills!)
    const isSafeDrySpawn = (cxTest: number, czTest: number) => {
      const walkSurfY = getWalkableSurfaceHeight3D(cxTest, czTest);
      if (!hasInitialWaterSurfer && walkSurfY < WATER_LEVEL_3D + 0.05) return false;
      for (const t of proceduralTowns) {
        if (Math.hypot(cxTest - t.centerX, czTest - t.centerZ) > t.safeRadius + 60) continue;
        const probe = { x: cxTest, z: czTest };
        resolveTownWallCollisions(probe, 1.1, t.colliders);
        if (Math.hypot(probe.x - cxTest, probe.z - czTest) > 0.06) return false;
      }
      return true;
    };
    if (!isSafeDrySpawn(startPx, startPz)) {
      let rescued = false;
      for (let rad = 6; rad <= 120 && !rescued; rad += 8) {
        for (let ai = 0; ai < 16; ai++) {
          const ang = (ai / 16) * Math.PI * 2;
          const candX = startPx + Math.cos(ang) * rad;
          const candZ = startPz + Math.sin(ang) * rad;
          if (isSafeDrySpawn(candX, candZ)) {
            startPx = candX;
            startPz = candZ;
            rescued = true;
            break;
          }
        }
      }
    }
    hubClearingX = startPx;
    hubClearingZ = startPz;
    const startPy = Math.max(WATER_LEVEL_3D + 0.12, getWalkableSurfaceHeight3D(startPx, startPz));
    const { emoteKinds, heroEmoteSprite, petEmoteSprite, previewSprites } = setupHubWildlifeDiorama3D({
      anchorX: startPx,
      anchorZ: startPz,
      createSpriteEntity,
      phase,
      proceduralTowns,
      regionMeta,
      scene,
      selectedBiome,
    });
    tagSceneCategory3D(heroEmoteSprite, 'characters');
    tagSceneCategory3D(petEmoteSprite, 'characters');
    playerSprite.position.set(startPx, startPy - 0.04, startPz);
    playerShadow.position.set(startPx, startPy + 0.06, startPz);
    camPivotRef.current.set(startPx, startPy + 1.52, startPz);
    initialFollowers.forEach((f, idx) => {
      const ang = (idx * Math.PI * 2) / Math.max(1, initialFollowers.length) + 0.6;
      f.x = startPx + Math.cos(ang) * 2.4;
      f.z = startPz + Math.sin(ang) * 2.4;
      f.y = Math.max(WATER_LEVEL_3D + 0.12, getWalkableSurfaceHeight3D(f.x, f.z));
      f.sprite?.position.set(f.x, f.y - 0.04, f.z);
      f.shadow?.position.set(f.x, f.y + 0.06, f.z);
      f.tauntRing?.position.set(f.x, f.y + 0.08, f.z);
    });
    if (phase === 'playing') {
      updatePhysicalCameraRig3D({
        camera,
        pivot: camPivotRef.current,
        orbit: camOrbitRef.current,
        smooth: camSmoothRef.current,
        mode: camFollowModeRef.current,
        px: startPx,
        py: startPy,
        pz: startPz,
        worldMx: 0,
        worldMz: 0,
        mLen: 0,
        mzInput: 0,
        isDragging: false,
        pointerLocked: false,
        autoNavActive: false,
        occludeTown: proceduralTowns[0] ?? null,
        activeInterior: null,
        shakeAmp: 0,
        dt: 0.016,
      });
    }

    const initSquadStr = computeSquadStrength3D({
      followers: initialFollowers.map((f) => ({
        level: f.level,
        stage: f.stage,
        skillsCount: f.skills.length,
        isAlpha: Boolean(f.isAlpha),
      })),
      baseAtk: stats.atk,
      runLevel: 1,
      atkMult: mb.dmgMult * petEnhMult,
    });
    const initPaceDelay = Math.max(0.85, Math.min(2.1, 2.25 - initSquadStr.curveStartFactor * 1.1));
    simRef.current = {
      px: startPx,
      py: startPy,
      pz: startPz,
      vy: 0,
      facingAngle: startFacing,
      walkDist: 0,
      hp: startHp,
      maxHp,
      invuln: 0,
      xp: 0,
      xpNeed: 110,
      runLevel: 1,
      kills: 0,
      coins: 0,
      totalDamage: 0,
      elapsed: 0,
      speedMult: (pet.accessory === 'scarf' || pet.accessory === 'quick_claw' ? 1.15 : 1.0) * mb.speedMult,
      pickupRadius: 4.8 + mb.pickupAdd,
      cdMult: mb.cdMult * (pet.accessory === 'choice_specs' ? 0.92 : 1.0),
      atkMult:
        (pet.accessory === 'life_orb'
          ? 1.25
          : pet.accessory === 'choice_band' || pet.accessory === 'choice_specs'
            ? 1.2
            : pet.accessory === 'expert_belt' || pet.accessory === 'weakness_policy'
              ? 1.14
              : 1.0) *
        mb.dmgMult *
        petEnhMult,
      greedMult: (pet.accessory === 'amulet_coin' ? 1.35 : 1.0) * diffMeta.rewardMult * mb.coinMult,
      baseAtk: stats.atk,
      salvoTimer: 1.35,
      followers: initialFollowers,
      enemies: [],
      projectiles: [],
      loots: [],
      vfxs: [],
      activeCaptures: [],
      actionCds: { ball: 0, heal: 0, boost: 0, salvo: 0, whistle: 0, item: 0 },
      healCharges: 2 + mb.extraHealCharges + Math.min(2, (save.inventory?.oran_berry ?? 0) + (save.inventory?.sitrus_berry ?? 0)),
      revivesLeft: mb.revives,
      activePacts: activeAwakeningPactsRef.current,
      trinityMeteorCd: 3.5,
      trinityBadgeAwarded: false,
      synergyRegenAccum: 0,
      boostTimer: 0,
      bondEnergy: 0,
      teraBurstTimer: 0,
      mercyMode: Boolean(tacticsRef.current.mercyMode),
      atkStage: 0,
      defStage: 0,
      spdStage: 0,
      stageDecayTimer: 0,
      mealBuff: null,
      focusedEnemyId: null,
      activePledge: null,
      tacticalHazards: [],
      tailwindTimer: 0,
      atkBuffTimer: 0,
      calmMindTimer: 0,
      screenTimer: 0,
      regenTimer: 0,
      regenTick: 0.9,
      helpingHandTimer: 0,
      timers: {
        spawn: Math.max(0.65, 1.35 * (initSquadStr.curveStartFactor < 0.6 ? 1.15 : 0.7)),
        trainer: Math.round(32 * initPaceDelay),
        sanctuary: 16,
        hazard: 14,
        rescue: Math.round(54 * initPaceDelay),
        safeHealCd: 0,
        hudSync: 0,
      },
      trainerWaveIdx: 0,
      trainersDefeated: 0,
      capturedBoss: null,
      storyBossSpawned: false,
      endlessBossTimer: 180,
      wildStaySec: 0,
      wildZoneAnchorX: startPx,
      wildZoneAnchorZ: startPz,
      guardianWaveCount: 0,
      nextId: 1,
      dmgPops: [],
    };
    const initVitals: Record<
      string,
      { hp: number; maxHp: number; mp: number; maxMp: number; role: PokemonCombatRole; fainted: boolean; reviveSec: number }
    > = {};
    for (const f of initialFollowers) {
      initVitals[f.id] = {
        hp: f.hp,
        maxHp: f.maxHp,
        mp: 100,
        maxMp: 100,
        role: f.role,
        fainted: false,
        reviveSec: 0,
      };
    }
    setHud((prev) => ({
      ...prev,
      hp: startHp,
      maxHp,
      xp: 0,
      xpNeed: 110,
      runLevel: 1,
      kills: 0,
      coins: 0,
      totalDamage: 0,
      elapsedSec: 0,
      bossAliveName: '',
      bossHpPct: 0,
      bossHp: 0,
      bossMaxHp: 0,
      combo: 0,
      followerVitals: initVitals,
      healCharges: simRef.current?.healCharges ?? prev.healCharges,
      boostLeft: 0,
      activeBuffs: [],
    }));
    syncFollowersView();
    updateWorldAround(startPx, startPz);
    syncUrbanAt(startPx, startPz, true);
    for (const town of proceduralTowns) {
      town.updateRoadKit?.(startPx, startPz, 32, 60);
    }
    const unregisterRenderedTerrain=setRenderedTerrainSampler(createRenderedTerrainSampler(terrainPosAttr,terrainMesh));
    geoHighwayStreamer?.updateAround(startPx, startPz, true);

    // Snapshot local ground elevation across inner & outer rings so incoming DEM tiles
    // always update hilly/mountainous cities accurately while skipping no-op redraws on flat cities!
    const sampleElevSignature = (cxS: number, czS: number) => [
      getTerrainHeight3D(cxS, czS),
      getTerrainHeight3D(cxS + 40, czS),
      getTerrainHeight3D(cxS - 40, czS),
      getTerrainHeight3D(cxS, czS + 40),
      getTerrainHeight3D(cxS, czS - 40),
      getTerrainHeight3D(cxS + 120, czS + 120),
      getTerrainHeight3D(cxS - 120, czS + 120),
      getTerrainHeight3D(cxS + 120, czS - 120),
      getTerrainHeight3D(cxS - 120, czS - 120),
      getTerrainHeight3D(cxS + 240, czS),
      getTerrainHeight3D(cxS - 240, czS),
      getTerrainHeight3D(cxS, czS + 240),
      getTerrainHeight3D(cxS, czS - 240),
    ];
    const lastTownElevSigs = new Map<string, number[]>();
    for (const town of proceduralTowns) {
      lastTownElevSigs.set(town.id, sampleElevSignature(town.centerX, town.centerZ));
    }
    let lastPlayerElevSig = sampleElevSignature(startPx, startPz);
    const sigChanged = (prev: number[] | undefined, next: number[]) => {
      if (!prev || prev.length !== next.length) return true;
      for (let i = 0; i < prev.length; i++) {
        if (Math.abs(prev[i] - next[i]) > 0.015) return true;
      }
      return false;
    };

    // When real-Earth NASA/SRTM DEM elevation tiles finish streaming, rebuild coast-clipped coastal city AT MOST ONCE (and never wipe unchanged local roads!)
    const startCityClean = activeGeoNow?.startCityId ?? 'shanghai';
    const hadLocalDemAtBuild = activeGeoNow
      ? hasLocalDemCoverage(activeGeoNow.originLat, activeGeoNow.originLng) || startCityClean === 'shanghai'
      : true;
    let rebuiltCoastClippedTown = hadLocalDemAtBuild;
    const unsubGeoDem = subscribeGeoDemLoaded(() => {
      if (disposed) return;
      const needsCoastRebuild=Boolean(
        !rebuiltCoastClippedTown &&
        activeGeoNow &&
        hasLocalDemCoverage(activeGeoNow.originLat, activeGeoNow.originLng)
      );
      if(needsCoastRebuild){
        rebuiltCoastClippedTown = true;
        clearTownLayoutCache();
      }
      const curSimProbe = simRef.current;
      const pX = curSimProbe?.px ?? startPx;
      const pZ = curSimProbe?.pz ?? startPz;
      const nextPlayerSig = sampleElevSignature(pX, pZ);
      const localTerrainShifted = sigChanged(lastPlayerElevSig, nextPlayerSig);
      let anyTownElevShifted = false;
      for (const town of proceduralTowns) {
        const nextSig = sampleElevSignature(town.centerX, town.centerZ);
        if (sigChanged(lastTownElevSigs.get(town.id), nextSig)) {
          anyTownElevShifted = true;
          lastTownElevSigs.set(town.id, nextSig);
        }
      }
      if (!needsCoastRebuild && !localTerrainShifted && !anyTownElevShifted) {
        return;
      }
      lastPlayerElevSig = nextPlayerSig;
      // Building platforms depend on local elevations, so re-evaluate their
      // mode and height when DEM data changes before rebuilding any meshes.
      const foundationsChanged=registerActiveTownRoadLayouts3D(activeTownLayoutSpecs);
      refreshUrbanFlora();
      syncUrbanAt(pX,pZ,true);
      if(needsCoastRebuild||foundationsChanged){
        for (const oldT of proceduralTowns) {
          oldT.disposeRoadKit?.();
          townsGroup.remove(oldT.group);
        }
        proceduralTowns.length = 0;
        for (const spec of activeTownLayoutSpecs) {
          const rebuilt = buildProceduralTown3D(
            spec.id,
            spec.x,
            spec.z,
            spec.seed,
            (x, z) => getTerrainHeight3D(x, z),
            spec.name,
            spec.plazaRadius,
            spec.landmarkCityId,
          );
          townsGroup.add(rebuilt.group);
          proceduralTowns.push(rebuilt);
          lastTownElevSigs.set(rebuilt.id, sampleElevSignature(rebuilt.centerX, rebuilt.centerZ));
        }
        syncUpperFloors();
        syncAutoNavTargets();
        const curSimNow = simRef.current;
        if (curSimNow && !isSafeDrySpawn(curSimNow.px, curSimNow.pz)) {
          for (let rad = 10; rad <= 120; rad += 12) {
            let escaped = false;
            for (let ai = 0; ai < 16; ai++) {
              const ang = (ai / 16) * Math.PI * 2;
              const cxCand = curSimNow.px + Math.cos(ang) * rad;
              const czCand = curSimNow.pz + Math.sin(ang) * rad;
              if (isSafeDrySpawn(cxCand, czCand)) {
                curSimNow.px = cxCand;
                curSimNow.pz = czCand;
                escaped = true;
                break;
              }
            }
            if (escaped) break;
          }
        }
        const warmX = curSimNow?.px ?? 0;
        const warmZ = curSimNow?.pz ?? 0;
        for (const town of proceduralTowns) {
          town.updateRoadKit?.(warmX, warmZ, 24, 35);
        }
      } else if (anyTownElevShifted) {
        for (const town of proceduralTowns) {
          const newBaseY=getTerrainHeight3D(town.centerX, town.centerZ);
          town.group.position.y = newBaseY;
          town.refreshRoadKit?.(newBaseY,pX,pZ);
        }
      }
      // Re-seat existing flora Y heights in ~0.2ms instead of destroying & re-creating 2,200+ flora cells!
      for (const [, entry] of placedFloraCells) {
        for (const obj of entry.objs) {
          obj.position.y = getTerrainHeight3D(obj.position.x, obj.position.z) - 0.04;
        }
      }
      const curSim = simRef.current;
      chunkState.x = 999999;
      chunkState.z = 999999;
      if (curSim) {
        updateWorldAround(curSim.px, curSim.pz);
        geoHighwayStreamer?.updateAround(curSim.px, curSim.pz, true);
        const newFloor = getWalkableSurfaceHeight3D(curSim.px, curSim.pz, curSim.py);
        curSim.py = Math.max(WATER_LEVEL_3D - 0.15, newFloor);
        curSim.followers.forEach((f) => {
          f.y = Math.max(WATER_LEVEL_3D + 0.08, getWalkableSurfaceHeight3D(f.x, f.z, f.y));
        });
      } else {
        updateWorldAround(0, 0);
        geoHighwayStreamer?.updateAround(0, 0, true);
      }
    }, { localOnly: true });
    syncSafeZones3D(0, 0);

    const onSkillWorldImpact = (impact: {
      skill?: Pick<import('../data/survivorsTactics').SurvivorSkillMeta, 'id' | 'pokemonType' | 'behavior' | 'hex' | 'rawPower' | 'powerMult'> &
        Partial<
          Pick<
            import('../data/survivorsTactics').SurvivorSkillMeta,
            'damageClass' | 'category' | 'hitCount' | 'drainPct' | 'healPct' | 'ailment' | 'priority'
          >
        >;
      skillId?: string;
      skillType: import('../data/survivorsTactics').PokemonType18;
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
      ownerFollowerId?: string;
      ownerEnemyId?: number;
      targetEnemyId?: number;
      chainTargets?: { x: number; y: number; z: number }[];
      enemyTier?: 'boss' | 'elite' | 'common';
      cameraWeight?: number;
      allowTerrain?: boolean;
      allowAtmosphere?: boolean;
      heavyImpact?: boolean;
    }) => {
      if (disposed || activeInteriorAudioRef.current) return;
      const nowMs = performance.now();
      const resolvedSkillId = impact.skillId ?? impact.skill?.id;
      const tier = resolveSkillScaleTier3D(resolvedSkillId, impact.skillType);
      const isEnemyCast = Boolean(impact.ownerEnemyId !== undefined || impact.enemyTier);
      const isCommonEnemy = impact.enemyTier === 'common';
      const curSimNow = simRef.current;
      // Cull distant common wild mob VFX (> 38m from player) so nearby battles stay crisp & 60fps!
      if (isCommonEnemy && curSimNow) {
        const distP = Math.hypot(impact.fromX - curSimNow.px, impact.fromZ - curSimNow.pz);
        if (distP > 38) return;
      }

      const vfxAreaMult = Math.max(
        isCommonEnemy ? 0.52 : 0.65,
        Math.min(
          isCommonEnemy ? 1.1 : 2.6,
          (impact.areaMult ?? 1.0) * (impact.levelScale ?? 1.0) * (impact.sizeScale ?? 1.0) * tier.rangeMult,
        ),
      );

      let allowVfxNow = false;
      if (!isEnemyCast) {
        if (impact.heavyImpact || impact.rawPower <= 0 || nowMs - lastPhysicalSkillVfxMs >= 185) {
          lastPhysicalSkillVfxMs = nowMs;
          allowVfxNow = true;
        }
      } else if (impact.enemyTier === 'boss' || impact.enemyTier === 'elite') {
        if (impact.enemyTier === 'boss' || impact.heavyImpact || nowMs - lastEnemyEliteVfxMs >= 150) {
          lastEnemyEliteVfxMs = nowMs;
          allowVfxNow = true;
        }
      } else {
        if (nowMs - lastEnemyCommonVfxMs >= 320) {
          lastEnemyCommonVfxMs = nowMs;
          allowVfxNow = true;
        }
      }

      if (allowVfxNow) {
        const ownerId = impact.ownerFollowerId;
        const enemyId = impact.ownerEnemyId;
        if (ownerId && impact.rawPower > 0) {
          const rootDur = getSkillCastRootDurationSec3D(resolvedSkillId, impact.skillType);
          if (rootDur > 0) {
            const casterFl = simRef.current?.followers.find((f) => f.id === ownerId && !f.fainted);
            if (casterFl) {
              casterFl.castRootTimer = Math.max(casterFl.castRootTimer ?? 0, rootDur);
              const fDx = impact.targetX - casterFl.x;
              const fDz = impact.targetZ - casterFl.z;
              const fDist = Math.hypot(fDx, fDz);
              if (fDist > 0.1) {
                casterFl.faceX = fDx / fDist;
                casterFl.faceZ = fDz / fDist;
              }
            }
          }
        }
        const getLiveCasterPos = ownerId
          ? (out: THREE.Vector3): boolean => {
              const curSim = simRef.current;
              const fl = curSim?.followers.find((f) => f.id === ownerId && !f.fainted);
              if (!fl) return false;
              out.set(fl.x, fl.y + (fl.flyAlt ?? 0) + 0.6, fl.z);
              return true;
            }
          : enemyId !== undefined
            ? (out: THREE.Vector3): boolean => {
                const curSim = simRef.current;
                const en = curSim?.enemies.find((e) => e.id === enemyId && e.hp > 0 && !e.knockedOut);
                if (!en) return false;
                out.set(en.x, en.y + (en.flyAlt ?? 0) + 0.6, en.z);
                return true;
              }
            : undefined;
        const targetEnemyId = impact.targetEnemyId;
        const getLiveTargetPos =
          targetEnemyId !== undefined
            ? (out: THREE.Vector3): boolean => {
                const curSim = simRef.current;
                const en = curSim?.enemies.find((e) => e.id === targetEnemyId && e.hp > 0 && !e.knockedOut);
                if (!en) return false;
                out.set(en.x, en.y + (en.flyAlt ?? 0) + 0.75, en.z);
                return true;
              }
            : undefined;
        let subImpactFired = false;
        const wCtxForSub = impact.allowTerrain === false ? null : getLiveDestructionWeather();
        const spawnedArch = physicalSkillVfx.castMoveVfx({
          skill: impact.skill,
          skillType: impact.skillType,
          skillId: resolvedSkillId,
          from: new THREE.Vector3(impact.fromX, impact.fromY + 0.6, impact.fromZ),
          to: new THREE.Vector3(
            impact.targetX,
            targetEnemyId !== undefined ? impact.targetY : impact.targetY + 0.35,
            impact.targetZ,
          ),
          heavy: impact.heavyImpact,
          areaMult: vfxAreaMult,
          cameraWeight: impact.cameraWeight ?? (isEnemyCast ? 0 : 1.0),
          biome: selectedBiome,
          getCasterPos: getLiveCasterPos,
          getTargetPos: getLiveTargetPos,
          chainTargets: impact.chainTargets?.map((pt) => new THREE.Vector3(pt.x, pt.y, pt.z)),
          getSurfaceHeight: (wx, wz) => getWalkableSurfaceHeight3D(wx, wz, impact.fromY),
          onSubImpact:
            !wCtxForSub
              ? undefined
              : (hit) => {
                  if (disposed) return;
                  subImpactFired = true;
                  applySkillToWorldDestruction3D(
                    {
                      worldDestruction,
                      physicalParticles,
                      surfaceAccumulation,
                      terrainTunnels,
                      destructibleProps,
                      syncDestructiblePropVisual,
                      refreshTerrainVerticesLocal: (bounds) => {
                        refreshTerrainVerticesLocal(bounds);
                        terrainTunnels.refreshChunksInBounds(bounds);
                      },
                      invalidateSplatWorld: () => pixelStyleRuntime.invalidateFoliageCache(),
                      invalidateSplatTerrain: () => pixelStyleRuntime.invalidateTerrainCache(),
                      isInsideAnyTownPlaza,
                      getBaseTerrainHeight: getRawNaturalTerrainHeight3D,
                      weather: wCtxForSub,
                      biome: selectedBiome,
                      snowCover: wCtxForSub.snowCover,
                    },
                    {
                      ...impact,
                      skillId: resolvedSkillId,
                      fromX: hit.x - hit.dirX * 8,
                      fromY: hit.y + 8,
                      fromZ: hit.z - hit.dirZ * 8,
                      targetX: hit.x,
                      targetY: hit.y,
                      targetZ: hit.z,
                      rawPower: hit.isFinal
                        ? impact.rawPower
                        : Math.max(48, Math.round(impact.rawPower * 0.56)),
                      areaMult: hit.isFinal ? impact.areaMult : (impact.areaMult ?? 1) * 0.56,
                      heavyImpact: hit.isFinal ? impact.heavyImpact : false,
                    },
                  );
                },
        });
        if (impact.allowAtmosphere !== false) {
          skillAtmosphere.triggerFromSkill({
            skillId: resolvedSkillId,
            skillType: impact.skillType,
            rawPower: impact.rawPower,
            x: impact.targetX,
            y: impact.targetY,
            z: impact.targetZ,
            dirX: impact.targetX - impact.fromX,
            dirZ: impact.targetZ - impact.fromZ,
            scaleBoost: vfxAreaMult,
          });
        }
        if (spawnedArch === 'draco_meteor' && !subImpactFired && impact.allowTerrain !== false) {
          return;
        }
      }

      if (impact.allowTerrain === false) {
        return;
      }
      const wCtx = getLiveDestructionWeather();
      const applyImpactNow = () => {
        if (disposed) return;
        const destRes = applySkillToWorldDestruction3D(
          {
            worldDestruction,
            physicalParticles,
            surfaceAccumulation,
            terrainTunnels,
            destructibleProps,
            syncDestructiblePropVisual,
            refreshTerrainVerticesLocal: (bounds) => {
              refreshTerrainVerticesLocal(bounds);
              terrainTunnels.refreshChunksInBounds(bounds);
            },
            invalidateSplatWorld: () => pixelStyleRuntime.invalidateFoliageCache(),
            invalidateSplatTerrain: () => pixelStyleRuntime.invalidateTerrainCache(),
            isInsideAnyTownPlaza,
            getBaseTerrainHeight: getRawNaturalTerrainHeight3D,
            weather: wCtx,
            biome: selectedBiome,
            snowCover: wCtx.snowCover,
          },
          {
            ...impact,
            skillId: resolvedSkillId,
          },
        );
        if (destRes.bouldersShattered > 0) {
          sound.playShatterSfx('stone', Math.min(1.4, 0.9 + destRes.bouldersShattered * 0.18));
        }
        // Apply skill shatter damage against existing fragile ice/stone barriers, then erupt new sculpted colliding constructs!
        skillConstructs.applySkillDamage({
          x: impact.targetX,
          z: impact.targetZ,
          radius: Math.max(3.2, (impact.areaMult ?? 1.0) * 3.8),
          damage: Math.max(28, impact.rawPower * 0.65),
          skillType: impact.skillType,
          dirX: impact.targetX - impact.fromX,
          dirZ: impact.targetZ - impact.fromZ,
        });
        if (!impact.ownerEnemyId) {
          skillConstructs.spawnForSkill({
            skillId: resolvedSkillId,
            skillType: impact.skillType,
            rawPower: impact.rawPower,
            fromX: impact.fromX,
            fromZ: impact.fromZ,
            targetX: impact.targetX,
            targetZ: impact.targetZ,
            scaleBoost: impact.areaMult ?? 1.0,
            getGroundY: (wx, wz) => getWalkableSurfaceHeight3D(wx, wz),
            isBlocked: isInsideAnyTownPlaza,
          });
        }
        // Apply authentic physical shockwave & knockback impulses to nearby particles, dropped orbs, wild Pokémon & NPCs!
        const impProf = resolveMoveImpactImpulse3D(
          impact.skill ?? {
            skillId: resolvedSkillId,
            skillType: impact.skillType,
            rawPower: impact.rawPower,
          },
        );
        if (impProf.mode !== 'none') {
          const castDx = impact.targetX - impact.fromX;
          const castDz = impact.targetZ - impact.fromZ;
          const castLen = Math.hypot(castDx, castDz);
          const dirX = castLen > 0.05 ? castDx / castLen : 0;
          const dirZ = castLen > 0.05 ? castDz / castLen : -1;
          const areaBoost = Math.max(0.7, Math.min(2.2, impact.areaMult ?? 1.0));
          const rad = Math.max(3.4, impProf.radius * areaBoost);
          const str = impProf.strength * Math.min(1.8, 0.75 + areaBoost * 0.35);
          if (impProf.affectsOrbs) {
            physicalParticles.applyImpulse({
              x: impact.targetX,
              y: impact.targetY,
              z: impact.targetZ,
              radius: rad * 1.15,
              strength: str,
              lift: impProf.lift,
              dirX,
              dirZ,
              mode: impProf.mode,
            });
            pixelSplatVfx.applyImpulse({
              x: impact.targetX,
              y: impact.targetY,
              z: impact.targetZ,
              radius: rad * 1.1,
              strength: str * 0.9,
              lift: impProf.lift * 0.85,
              dirX,
              dirZ,
              mode: impProf.mode,
            });
            const liveSim = simRef.current;
            if (liveSim) {
              for (let li = 0; li < liveSim.loots.length; li++) {
                const lt = liveSim.loots[li];
                const ldx = lt.x - impact.targetX;
                const ldz = lt.z - impact.targetZ;
                const ld = Math.hypot(ldx, ldz);
                if (ld > rad) continue;
                const falloff = Math.max(0.2, 1 - ld / rad);
                const rx = ld > 0.08 ? ldx / ld : dirX;
                const rz = ld > 0.08 ? ldz / ld : dirZ;
                if (impProf.mode === 'vortex_pull') {
                  lt.vx = (lt.vx ?? 0) + (-rz * str * 0.7 - rx * str * 0.45) * falloff;
                  lt.vz = (lt.vz ?? 0) + (rx * str * 0.7 - rz * str * 0.45) * falloff;
                } else if (impProf.mode === 'directional_push') {
                  lt.vx = (lt.vx ?? 0) + (dirX * 0.8 + rx * 0.3) * str * 0.85 * falloff;
                  lt.vz = (lt.vz ?? 0) + (dirZ * 0.8 + rz * 0.3) * str * 0.85 * falloff;
                } else {
                  lt.vx = (lt.vx ?? 0) + rx * str * 0.85 * falloff;
                  lt.vz = (lt.vz ?? 0) + rz * str * 0.85 * falloff;
                }
                lt.vy = Math.max(lt.vy ?? 0, (impProf.lift + 1.8) * 0.65 * falloff);
              }
            }
          }
          if (impProf.affectsActors && !impact.ownerEnemyId) {
            const liveSim = simRef.current;
            if (liveSim) {
              for (let ei = 0; ei < liveSim.enemies.length; ei++) {
                const en = liveSim.enemies[ei];
                if (en.hp <= 0 || en.knockedOut || en.beingCaptured || en.isBoss) continue;
                const edx = en.x - impact.targetX;
                const edz = en.z - impact.targetZ;
                const ed = Math.hypot(edx, edz);
                if (ed > rad + en.radius) continue;
                const falloff = Math.max(0.2, 1 - ed / (rad + en.radius));
                const rx = ed > 0.08 ? edx / ed : dirX;
                const rz = ed > 0.08 ? edz / ed : dirZ;
                // Invulnerable NPC Trainers still feel gentle shockwave stagger without taking damage!
                const actorMul = en.isTrainer ? 0.52 : 0.92;
                let kvx = 0;
                let kvz = 0;
                if (impProf.mode === 'vortex_pull') {
                  kvx = (-rz * str * 0.7 - rx * str * 0.45) * falloff * actorMul;
                  kvz = (rx * str * 0.7 - rz * str * 0.45) * falloff * actorMul;
                } else if (impProf.mode === 'directional_push') {
                  kvx = (dirX * 0.82 + rx * 0.25) * str * falloff * actorMul;
                  kvz = (dirZ * 0.82 + rz * 0.25) * str * falloff * actorMul;
                } else {
                  kvx = rx * str * falloff * actorMul;
                  kvz = rz * str * falloff * actorMul;
                }
                en.kbVx = Math.max(-22, Math.min(22, (en.kbVx ?? 0) + kvx));
                en.kbVz = Math.max(-22, Math.min(22, (en.kbVz ?? 0) + kvz));
                en.hitRecoilTilt = (rx >= 0 ? -1 : 1) * Math.min(0.32, 0.14 + falloff * 0.18);
              }
            }
          }
        }
      };
      const delaySec = resolveSkillWorldImpactDelaySec3D({
        skillId: resolvedSkillId,
        skillType: impact.skillType,
        behavior: impact.skill?.behavior,
        distM: Math.hypot(impact.targetX - impact.fromX, impact.targetZ - impact.fromZ),
      });
      if (delaySec <= 0.01) {
        applyImpactNow();
      } else {
        pendingSkillWorldImpacts.push({ remainSec: delaySec, run: applyImpactNow });
        if (pendingSkillWorldImpacts.length > 32) {
          pendingSkillWorldImpacts.shift();
        }
      }
    };

    const { vfxAtlas, spawnPixelParticles, spawnGroundDecalWave, spawnGlowFlash, spawnSpriteBurst, spawnLightningBolt3D, spawnShockwaveTorus3D, spawnVortex3D, spawnDrainOrbs3D, spawnHazardPool3D, spawnTelegraphRing3D, spawnCritStar3D, spawnSlashArc3D, spawnIceCage3D, spawnStatusRing3D, spawnSupportLink3D, spawnAuraColumn3D, spawnShieldDome3D, spawnGroundPillar3D, spawnSkyMeteor3D, spawnTrainerSummonBall3D, spawnVfxLight3D, tickVfxLights3D, spawnSkillProjectile3D, damageEnemy3D, damageFollower3D, pickTargetForFollower, fireSkill, spawnEnemy3D, detonateTacticalHazard3D } = createArenaCombatActions3D({ activateFollowerAwakeningRef, activeWorldRun, adventureStyleRef, buildResultSummary, camOrbitRef, captureFinishRef, comboRef, createSpriteEntity, diffMeta, endedRef, fovPunchRef, gameMode, getPixelTexture, liveOverlandCityRef, liveWeatherRef, metaBonusesRef, metaRef, onSkillWorldImpact, onUpdateMeta, pausedRef, pet, pixelSplatVfx, prefsRef, regionMeta, save, savePetsCountRef, scene, selectedBallIdRef, selectedQuickItemIdRef, setCaptureCutscene, setNearbyKoTarget, setResultSummary, setTactics, shakeRef, showBanner, simRef, solarInfoRef, tacticsRef, triggerBattleActionRef });

    startStreetDuelRef.current = ({ npcName, species, x, z }) => {
      const curSim = simRef.current;
      if (!curSim) return;
      const ang = Math.atan2(z - curSim.pz, x - curSim.px);
      const sx = curSim.px + Math.cos(ang) * 4.2;
      const sz = curSim.pz + Math.sin(ang) * 4.2;
      const duelHp = Math.round((185 + curSim.runLevel * 45) * diffMeta.enemyHpMult);
      const duelDmg = Math.round((14 + curSim.runLevel * 2) * diffMeta.enemyDmgMult);
      const npcY = getTerrainHeight3D(x, z);
      const landY = getTerrainHeight3D(sx, sz);
      spawnTrainerSummonBall3D(
        x,
        npcY + 1.5,
        z,
        sx,
        landY,
        sz,
        {
          trainerId: -1,
          trainerName: npcName,
          species,
          stage: curSim.runLevel >= 6 ? 'teen' : 'baby',
          hp: duelHp,
          dmg: duelDmg,
          speed: 5.2,
          isStreetDuel: true,
        },
        0.48,
      );
      showBanner(`⚔️ 「${npcName}」抛出精灵球接受切磋！派出搭档宝可梦上场较量！`, 3400);
    };

    teleportGeoSpotRef.current = (spot) => {
      const curSim = simRef.current;
      const curOrg = getActiveGeoTerrainOrigin();
      if (!curSim || !curOrg) return;
      stopAutoNavRef.current(true);
      worldBubblesRef.current = [];
      setProjectedBubbles([]);
      for (let ei = curSim.enemies.length - 1; ei >= 0; ei--) {
        const en = curSim.enemies[ei];
        if (!en.isBoss) {
          if (en.sprite) scene.remove(en.sprite);
          if (en.shadow) { scene.remove(en.shadow); disposeDynamicSpriteShadowMesh(en.shadow); }
          if (en.auraRing) scene.remove(en.auraRing);
          removeEnemyClearZoneRing3D(scene, en);
          curSim.enemies.splice(ei, 1);
        }
      }
      prefetchGeoDetailAround(spot.lat, spot.lng);
      const wp = geoToWorld(spot.lat, spot.lng, curOrg);
      if (!wp) return;
      const destX = wp.x;
      const destZ = wp.z;
      chunkState.x = 999999;
      chunkState.z = 999999;
      updateWorldAround(destX, destZ);
      syncUrbanAt(destX, destZ, true);
      for (const town of proceduralTowns) {
        town.updateRoadKit?.(destX, destZ, 20);
      }
      geoHighwayStreamer?.updateAround(destX, destZ, true);
      const gy = Math.max(WATER_LEVEL_3D + 0.18, getWalkableSurfaceHeight3D(destX, destZ));
      curSim.px = destX;
      curSim.pz = destZ;
      curSim.py = gy;
      curSim.vy = 0;
      const faceFwdAngle = Math.atan2(-Math.sin(spot.yaw), -Math.cos(spot.yaw));
      curSim.facingAngle = faceFwdAngle;
      camOrbitRef.current.yaw = spot.yaw;
      camOrbitRef.current.pitch = spot.pitch ?? 0.17;
      camOrbitRef.current.zoom = 1.12;
      camPivotRef.current.set(destX, gy + 1.52, destZ);
      curSim.followers.forEach((f, idx) => {
        const side = idx % 2 === 0 ? 1 : -1;
        const row = Math.floor(idx / 2) + 1;
        f.x = destX + Math.cos(spot.yaw) * side * (1.5 + row * 0.4) + Math.sin(spot.yaw) * (row * 1.4);
        f.z = destZ - Math.sin(spot.yaw) * side * (1.5 + row * 0.4) + Math.cos(spot.yaw) * (row * 1.4);
        f.y = Math.max(WATER_LEVEL_3D + 0.15, getWalkableSurfaceHeight3D(f.x, f.z));
      });
      saveWorldCheckpoint({
        mode: 'geo',
        cityId: curOrg.startCityId ?? 'shanghai',
        cityName: spot.label,
        lat: spot.lat,
        lng: spot.lng,
        x: destX,
        z: destZ,
        facingAngle: faceFwdAngle,
        updatedAt: Date.now(),
      });
      sound.play('levelup');
      showBanner(`🛠️ [调试传送] 已前往「${spot.label}」（${spot.subLabel}）`, 3200);
    };

    // Developer-only console debug teleport hook (`window.__POKE_DEBUG_TELEPORT__(lat, lng, label)`)
    const winDebug = window as unknown as Record<string, unknown>;
    winDebug.__POKE_DEBUG_TELEPORT__ = (lat: number, lng: number, label = '调试坐标', yaw = 0, pitch = 0.2) => {
      teleportGeoSpotRef.current({
        id: 'debug_spot',
        label,
        subLabel: `${lat.toFixed(3)}, ${lng.toFixed(3)}`,
        lat,
        lng,
        yaw,
        pitch,
      });
    };

    returnToHubCityRef.current = (dest: 'plaza' | 'home') => {
      const curSim = simRef.current;
      if (!curSim) return;
      const curOrg = getActiveGeoTerrainOrigin();
      const hubTown = proceduralTowns[0] ?? null;
      const hubName = activeWorldRun?.cityName ?? curOrg?.startCityName ?? hubTown?.name ?? '主城';

      stopAutoNavRef.current(true);
      rideModeRef.current = 'walk';
      setRideMode('walk');
      worldBubblesRef.current = [];
      setProjectedBubbles([]);
      for (let ei = curSim.enemies.length - 1; ei >= 0; ei--) {
        const en = curSim.enemies[ei];
        if (!en.isBoss) {
          if (en.sprite) scene.remove(en.sprite);
          if (en.shadow) { scene.remove(en.shadow); disposeDynamicSpriteShadowMesh(en.shadow); }
          if (en.auraRing) scene.remove(en.auraRing);
          removeEnemyClearZoneRing3D(scene, en);
          curSim.enemies.splice(ei, 1);
        }
      }

      let destX = hubTown ? hubTown.centerX - 18 : 0;
      let destZ = hubTown ? hubTown.centerZ + 12 : 0;
      let destY = 1.8;
      let faceAngle = 0;
      let camYaw = 0;
      let camPitch = 0.24;
      let camZoom = 1.0;

      const homeInt = dest === 'home' ? hubTown?.interiors.find((b) => b.kind === 'house') : undefined;
      if (dest === 'home' && homeInt) {
        // Place player right inside the warm furnished 1F living room of their active Hub City Duplex Home!
        destX = homeInt.cx + Math.sin(homeInt.rotY) * (homeInt.halfD * 0.24);
        destZ = homeInt.cz + Math.cos(homeInt.rotY) * (homeInt.halfD * 0.24);
        destY = homeInt.baseY + 0.16;
        faceAngle = homeInt.rotY + Math.PI;
        camYaw = homeInt.rotY;
        camPitch = 0.34;
        camZoom = 0.88;
      } else {
        const baseCx = hubTown ? hubTown.centerX : 0;
        const baseCz = hubTown ? hubTown.centerZ : 0;
        let foundSafe = isSafeDrySpawn(destX, destZ);
        if (!foundSafe) {
          for (let rad = 8; rad <= 96 && !foundSafe; rad += 10) {
            for (let ai = 0; ai < 16; ai++) {
              const ang = (ai / 16) * Math.PI * 2;
              const cxCand = baseCx + Math.cos(ang) * rad;
              const czCand = baseCz + Math.sin(ang) * rad;
              if (isSafeDrySpawn(cxCand, czCand)) {
                destX = cxCand;
                destZ = czCand;
                foundSafe = true;
                break;
              }
            }
          }
        }
        chunkState.x = 999999;
        chunkState.z = 999999;
        updateWorldAround(destX, destZ);
        geoHighwayStreamer?.updateAround(destX, destZ, true);
        destY = Math.max(WATER_LEVEL_3D + 0.18, getWalkableSurfaceHeight3D(destX, destZ));
        camYaw = -1.15;
        faceAngle = Math.atan2(-Math.sin(camYaw), -Math.cos(camYaw));
      }

      chunkState.x = 999999;
      chunkState.z = 999999;
      updateWorldAround(destX, destZ);
      syncUrbanAt(destX, destZ, true);
      for (const town of proceduralTowns) {
        town.updateRoadKit?.(destX, destZ, 20);
      }
      geoHighwayStreamer?.updateAround(destX, destZ, true);

      curSim.px = destX;
      curSim.pz = destZ;
      curSim.py = destY;
      curSim.vy = 0;
      curSim.facingAngle = faceAngle;
      camOrbitRef.current.yaw = camYaw;
      camOrbitRef.current.pitch = camPitch;
      camOrbitRef.current.zoom = camZoom;
      camPivotRef.current.set(destX, destY + 1.52, destZ);

      curSim.followers.forEach((f, idx) => {
        const spread = dest === 'home' ? 1.15 : 1.8;
        const ang = (idx * Math.PI * 2) / Math.max(1, curSim.followers.length) + 0.5;
        f.x = destX + Math.cos(ang) * spread;
        f.z = destZ + Math.sin(ang) * spread;
        f.y = dest === 'home' ? destY : Math.max(WATER_LEVEL_3D + 0.15, getWalkableSurfaceHeight3D(f.x, f.z));
      });

      if (curOrg) {
        const g = worldToGeo(destX, destZ, curOrg);
        overlandCityIdRef.current = curOrg.startCityId;
        const originWorldCity = WORLD_CITIES.find((c) => c.id === curOrg.startCityId) ?? null;
        liveOverlandCityRef.current = originWorldCity;
        setLiveOverlandCity(originWorldCity);
        saveWorldCheckpoint({
          mode: 'geo',
          cityId: curOrg.startCityId ?? 'shanghai',
          cityName: hubName,
          lat: g?.lat ?? curOrg.originLat,
          lng: g?.lng ?? curOrg.originLng,
          x: destX,
          z: destZ,
          facingAngle: faceAngle,
          updatedAt: Date.now(),
        });
      } else {
        saveWorldCheckpoint({
          mode: 'procedural',
          cityId: hubTown?.id ?? 'pallet',
          cityName: hubName,
          x: destX,
          z: destZ,
          facingAngle: faceAngle,
          updatedAt: Date.now(),
        });
      }

      sound.play(dest === 'home' ? 'heal_jingle' : 'confirm');
      showBanner(
        dest === 'home'
          ? `🏠 已传送回主城「${hubName}」的家中！`
          : `🏙️ 已传送回主城「${hubName}」中心广场！`,
        2800,
      );
    };

    teleportDirectRef.current = (tx, tz, label) => {
      const curSim = simRef.current;
      if (!curSim) return;
      stopAutoNavRef.current(true);
      worldBubblesRef.current = [];
      setProjectedBubbles([]);
      const destGeo = worldToGeo(tx, tz);
      if (destGeo) {
        prefetchGeoDetailAround(destGeo.lat, destGeo.lng);
      }
      chunkState.x = 999999;
      chunkState.z = 999999;
      updateWorldAround(tx, tz);
      geoHighwayStreamer?.updateAround(tx, tz, true);
      const gy = Math.max(WATER_LEVEL_3D + 0.16, getWalkableSurfaceHeight3D(tx, tz));
      curSim.px = tx;
      curSim.pz = tz;
      curSim.py = gy;
      curSim.vy = 0;
      camPivotRef.current.set(tx, gy + 1.52, tz);
      curSim.followers.forEach((f, idx) => {
        const ang = (idx * Math.PI * 2) / Math.max(1, curSim.followers.length) + 0.4;
        f.x = tx + Math.cos(ang) * 1.85;
        f.z = tz + Math.sin(ang) * 1.85;
        f.y = Math.max(WATER_LEVEL_3D + 0.14, getWalkableSurfaceHeight3D(f.x, f.z));
      });
      const curOrg = getActiveGeoTerrainOrigin();
      saveWorldCheckpoint({
        mode: curOrg ? 'geo' : 'procedural',
        cityId: curOrg?.startCityId ?? 'shanghai',
        cityName: curOrg?.startCityName,
        lat: destGeo?.lat,
        lng: destGeo?.lng,
        x: tx,
        z: tz,
        facingAngle: curSim.facingAngle,
        updatedAt: Date.now(),
      });
      sound.play('levelup');
      showBanner(`⚡ 已传送至「${label}」`, 2200);
    };

    teleportIntraCityBusRef.current = (tx, tz, label) => {
      const curSim = simRef.current;
      if (!curSim) return;
      stopAutoNavRef.current(true);
      rideModeRef.current = 'walk';
      setRideMode('walk');
      let destX = tx;
      let destZ = tz;
      // If a non-bus-stop interior point was passed, snap to its nearest physical `city_bus_stop` first so EVERY ride ends at an actual 3D Bus Stop!
      let nearestStopPt: { x: number; z: number; label: string } | null = null;
      let nearestStopDist = Infinity;
      for (const t of proceduralTowns) {
        for (const pt of t.interactPoints) {
          if (pt.kind !== 'city_bus_stop') continue;
          const d = Math.hypot(pt.x - tx, pt.z - tz);
          if (d < nearestStopDist) {
            nearestStopDist = d;
            nearestStopPt = pt;
          }
        }
      }
      let finalStopLabel = label;
      if (nearestStopPt && nearestStopDist <= 140) {
        destX = nearestStopPt.x;
        destZ = nearestStopPt.z;
        finalStopLabel = nearestStopPt.label;
      }
      chunkState.x = 999999;
      chunkState.z = 999999;
      updateWorldAround(destX, destZ);
      syncUrbanAt(destX, destZ, true);
      for (const town of proceduralTowns) {
        town.updateRoadKit?.(destX, destZ, 20);
      }
      geoHighwayStreamer?.updateAround(destX, destZ, true);
      const gy = Math.max(WATER_LEVEL_3D + 0.16, getWalkableSurfaceHeight3D(destX, destZ));
      curSim.px = destX;
      curSim.pz = destZ;
      curSim.py = gy;
      curSim.vy = 0;
      camPivotRef.current.set(destX, gy + 1.52, destZ);
      curSim.followers.forEach((f, idx) => {
        const ang = (idx * Math.PI * 2) / Math.max(1, curSim.followers.length) + 0.4;
        f.x = destX + Math.cos(ang) * 1.85;
        f.z = destZ + Math.sin(ang) * 1.85;
        f.y = Math.max(WATER_LEVEL_3D + 0.14, getWalkableSurfaceHeight3D(f.x, f.z));
      });
      const destGeo = worldToGeo(destX, destZ);
      const curOrg = getActiveGeoTerrainOrigin();
      saveWorldCheckpoint({
        mode: curOrg ? 'geo' : 'procedural',
        cityId: curOrg?.startCityId ?? 'shanghai',
        cityName: curOrg?.startCityName,
        lat: destGeo?.lat,
        lng: destGeo?.lng,
        x: destX,
        z: destZ,
        facingAngle: curSim.facingAngle,
        updatedAt: Date.now(),
      });
      sound.play('levelup');
      showBanner(`🚌 叮咚！公交已抵达「${finalStopLabel}」候车亭，站旁可随时乘车返程或换乘其他站点！`, 3200);
    };
    const buildLevelChoices = (): LevelChoice[] => {
      const sim = simRef.current;
      if (!sim) return [];
      const petById = new Map(save.pets.map((p) => [p.id, p]));
      const metaNow = metaRef.current;
      const trainerRankLevel = Math.max(1, getUnlockedTrainerTags(metaNow).length);
      const badgeCount = (metaNow.unlockedBadges ?? []).length;
      const megaResonanceLv = metaNow.labLevels?.mega_resonance ?? 0;
      const bossesDefeated = (sim.trainersDefeated ?? 0) + (sim.guardianWaveCount ?? 0);
      return buildDynamicLevelChoices({
        followers: sim.followers.map((f) => {
          const srcPet = f.sourcePetId ? petById.get(f.sourcePetId) : undefined;
          const bondLevel = srcPet ? getPetBondInfo(srcPet).level : (f.bondLevel ?? 1);
          return {
            id: f.id,
            species: f.species,
            name: f.name,
            stage: f.stage,
            level: f.level,
            role: f.role,
            skills: f.skills,
            unlockedSkills: f.unlockedSkills,
            skillUpgrades: f.skillUpgrades,
            pinnedSkills: srcPet?.pinnedSkills as SurvivorSkillId[] | undefined,
            bannedSkills: srcPet?.bannedSkills as SurvivorSkillId[] | undefined,
            skin: f.skin,
            preferredAwakeningForm: f.preferredAwakeningForm,
            permanentAwakeningFormKey: f.permanentAwakeningForm?.formKey ?? null,
            awakeningOverclockLv: f.awakeningOverclockLv ?? 0,
            bondLevel,
          };
        }),
        passiveLevels: passiveLevelsRef.current,
        banishedIds: banishedIdsRef.current,
        allowReserveLearn: adventureStyleRef.current === 'vampire_rogue',
        runLevel: sim.runLevel,
        maxAwakeningSlots: metaBonusesRef.current.awakeningSlots,
        activePacts: activeAwakeningPactsRef.current,
        pactRollChanceBonus: metaBonusesRef.current.pactRollChanceBonus,
        trainerRankLevel,
        badgeCount,
        megaResonanceLv,
        bossesDefeated,
        lang: (prefsRef.current.language ?? 'zh') as 'zh' | 'en' | 'ja',
      });
    };
    rebuildChoicesRef.current = buildLevelChoices;

    let rafId = 0;
    let lastTs = performance.now();
    let lastRenderTs = performance.now();
    let fpsSmooth = 60;
    let lastSolarUiSyncMs = 0;
    const projVec = new THREE.Vector3();
    const tmpSkyCol = new THREE.Color();
    const tmpMidCol = new THREE.Color();
    const tmpHorCol = new THREE.Color();
    const tmpFogCol = new THREE.Color();
    const tmpFogSrgb = { r: 0.78, g: 0.91, b: 0.98 };
    const tmpCloudLit = new THREE.Color();
    const tmpCloudShade = new THREE.Color();
    const tmpOvercastCol = new THREE.Color();
    const tmpTempTintCol = new THREE.Color();
    const tmpFloraLightCol = new THREE.Color(1, 1, 1);
    let smoothSnowCover = initAtm.snowCover;
    let smoothWetness = initAtm.wetness;
    let smoothHailSpecks = initAtm.hailSpecks;
    let smoothHeatDry = initAtm.heatDry;
    let smoothGroundLight = initAtm.groundLightScale;
    let smoothWindSway = initAtm.windSwayMult;

    let lastRogueWeatherSlotKey = '';
    const applyLiveSolarAtmosphere = (
      lat: number,
      lng: number,
      focusX: number,
      focusY: number,
      focusZ: number,
      dtSec: number,
      nowMs: number,
    ) => {
      const rawTimeMode = prefsRef.current.worldTimeMode ?? 'auto';
      const isRogueRunNow = adventureStyleRef.current === 'vampire_rogue';
      const useAcceleratedCycle = rawTimeMode === 'cycle' || (rawTimeMode === 'auto' && isRogueRunNow);
      const effectiveTimeMode = useAcceleratedCycle
        ? 'cycle'
        : rawTimeMode === 'realtime'
          ? 'auto'
          : rawTimeMode;
      const effectiveTimeMinutes = useAcceleratedCycle
        ? computeAcceleratedDayMinutes(simRef.current?.elapsed ?? 0)
        : prefsRef.current.worldTimeMinutes;
      const solar = computeSolarDayNight(
        lat,
        lng,
        nowMs,
        effectiveTimeMode,
        effectiveTimeMinutes,
      );
      solarInfoRef.current = solar;
      if (nowMs - lastSolarUiSyncMs > 1800) {
        lastSolarUiSyncMs = nowMs;
        setSolarInfo(solar);
        if (Math.abs(lat - activeSeasonLatRef.current) >= 1.5) {
          setActiveSeasonLat(lat);
        }
        // Dynamic biome-aware weather rotation in Random Adventure World (when weather is on 'auto'!)
        if (isRogueRunNow && (prefsRef.current.worldWeatherMode ?? 'auto') === 'auto' && simRef.current) {
          const activeRogue = getActiveRogueWorldMap3D();
          const rg = activeRogue ? sampleRogueGeography3D(activeRogue, focusX, focusZ) : null;
          const physBiome = rg?.physicalBiome ?? 'temperate_forest';
          const seedKey = activeRogue?.seedKey ?? 'rogue_default';
          const slotIdx = Math.max(0, Math.floor(Math.max(0, simRef.current.elapsed) / ROGUE_WEATHER_CYCLE_REAL_SEC));
          const climateBucket =
            physBiome === 'polar_ice' || physBiome === 'alpine_snow'
              ? 'cold'
              : physBiome === 'desert' || physBiome === 'volcanic_caldera'
                ? 'arid'
                : 'mild';
          const slotKey = `${seedKey}:${slotIdx}:${climateBucket}`;
          if (slotKey !== lastRogueWeatherSlotKey) {
            const hadPrevSlot = lastRogueWeatherSlotKey.length > 0;
            const prevKind = liveWeatherRef.current.kind;
            lastRogueWeatherSlotKey = slotKey;
            const locLabel = rg ? PHYSICAL_BIOME_LABELS_ZH[rg.physicalBiome] : '随机荒野';
            const manualTemp =
              prefsRef.current.worldTempMode === 'manual' ? (prefsRef.current.worldTempC ?? 22) : undefined;
            const res = resolveRogueDynamicWeather3D({
              seedKey,
              elapsedSec: simRef.current.elapsed,
              physicalBiome: physBiome,
              phase: solar.phase,
              locationLabel: locLabel,
              prevKind: hadPrevSlot ? prevKind : undefined,
              manualTempC: manualTemp,
            });
            liveWeatherRef.current = res.info;
            setLiveWeather(res.info);
            if (hadPrevSlot && res.info.kind !== prevKind) {
              showBanner(res.changeBanner, 3600);
            }
          }
        }
      }

      const wNow = liveWeatherRef.current;
      const atm = getWeatherAtmosphereProfile(wNow.kind, wNow.intensity, wNow.tempC);
      const skAtm = skillAtmosphere.getSnapshot();
      const wantSunInt =
        Math.max(0.25, solar.sunIntensity * atm.sunDim * skAtm.sunIntensityMult + skAtm.skyFlashBoost * 1.15);
      const wantHemiInt =
        Math.max(0.42, solar.hemiIntensity * atm.hemiMult * skAtm.hemiIntensityMult + skAtm.skyFlashBoost * 0.48);
      const kLerp = Math.min(1, dtSec * 3.8);

      sun.intensity += (wantSunInt - sun.intensity) * kLerp;
      hemi.intensity += (wantHemiInt - hemi.intensity) * kLerp;
      tmpSkyCol.setHex(solar.sunHex);
      if (atm.tempTintStrength > 0.005) {
        tmpSkyCol.lerp(tmpTempTintCol.setHex(atm.tempTintHex), atm.tempTintStrength * 0.7);
      }
      if (skAtm.lightTintStrength > 0.01) {
        tmpSkyCol.lerp(tmpTempTintCol.setHex(skAtm.lightTintHex), skAtm.lightTintStrength);
      }
      sun.color.lerp(tmpSkyCol, kLerp);
      hemi.color.lerp(tmpSkyCol.setHex(solar.hemiSkyHex), kLerp);
      hemi.groundColor.lerp(tmpSkyCol.setHex(solar.hemiGroundHex), kLerp);

      tmpSkyCol.setHex(solar.skyHex);
      tmpHorCol.setHex(solar.horizonHex);
      tmpFogCol.setHex(solar.fogHex);

      if (atm.overcastTintStrength > 0.005) {
        const overcastNightScale = 0.28 + solar.daylightFactor * 0.72;
        tmpOvercastCol.setHex(atm.overcastTintHex).multiplyScalar(overcastNightScale);
        tmpSkyCol.lerp(tmpOvercastCol, atm.overcastTintStrength);
        tmpHorCol.lerp(tmpOvercastCol, atm.overcastTintStrength * 0.88);
        tmpFogCol.lerp(tmpOvercastCol, atm.overcastTintStrength * 0.80);
      }
      if (atm.tempTintStrength > 0.005) {
        tmpTempTintCol.setHex(atm.tempTintHex);
        tmpHorCol.lerp(tmpTempTintCol, atm.tempTintStrength * (0.45 + solar.daylightFactor * 0.55));
        tmpFogCol.lerp(tmpTempTintCol, atm.tempTintStrength * 0.55);
      }
      if (skAtm.active) {
        if (skAtm.skyTintStrength > 0.01) {
          tmpTempTintCol.setHex(skAtm.skyTintHex);
          tmpSkyCol.lerp(tmpTempTintCol, skAtm.skyTintStrength);
          tmpHorCol.lerp(tmpTempTintCol, skAtm.skyTintStrength * 0.9);
        }
        if (skAtm.fogTintStrength > 0.01) {
          tmpFogCol.lerp(tmpTempTintCol.setHex(skAtm.fogTintHex), skAtm.fogTintStrength);
        }
        if (skAtm.skyFlashBoost > 0.02) {
          tmpTempTintCol.setHex(skAtm.skyFlashHex);
          tmpSkyCol.lerp(tmpTempTintCol, Math.min(0.68, skAtm.skyFlashBoost * 0.58));
          tmpFogCol.lerp(tmpTempTintCol, Math.min(0.58, skAtm.skyFlashBoost * 0.48));
        }
      }
      tmpMidCol.copy(tmpHorCol).lerp(tmpSkyCol, 0.52);

      if (scene.background instanceof THREE.Color) {
        scene.background.lerp(tmpSkyCol, kLerp);
      }
      if (scene.fog instanceof THREE.Fog) {
        scene.fog.color.lerp(tmpFogCol, kLerp);
        const wantNear = 56 * skAtm.fogRangeMult;
        const wantFar = 3800 * skAtm.fogRangeMult;
        scene.fog.near += (wantNear - scene.fog.near) * kLerp;
        scene.fog.far += (wantFar - scene.fog.far) * kLerp;
        // Sync exact sRGB-encoded mist color to custom Terrain & Water ShaderMaterials so Sky, Ground, Water & Buildings dissolve with ZERO seam!
        scene.fog.color.getRGB(tmpFogSrgb, THREE.SRGBColorSpace);
        if (terrainMat.uniforms?.uFogColor?.value instanceof THREE.Color) {
          terrainMat.uniforms.uFogColor.value.setRGB(tmpFogSrgb.r, tmpFogSrgb.g, tmpFogSrgb.b);
        }
        if (waterMat.uniforms?.uFogColor?.value instanceof THREE.Color) {
          waterMat.uniforms.uFogColor.value.setRGB(tmpFogSrgb.r, tmpFogSrgb.g, tmpFogSrgb.b);
        }
        if (waterMat.uniforms?.uSkyColor?.value instanceof THREE.Color) {
          tmpSkyCol.getRGB(tmpFogSrgb, THREE.SRGBColorSpace);
          waterMat.uniforms.uSkyColor.value.setRGB(tmpFogSrgb.r, tmpFogSrgb.g, tmpFogSrgb.b);
        }
        if (waterMat.uniforms?.uSunColor?.value instanceof THREE.Color) {
          sun.color.getRGB(tmpFogSrgb, THREE.SRGBColorSpace);
          waterMat.uniforms.uSunColor.value.setRGB(tmpFogSrgb.r, tmpFogSrgb.g, tmpFogSrgb.b);
        }
        if (waterMat.uniforms?.uSunDir?.value instanceof THREE.Vector3 && terrainMat.uniforms?.uSunDir?.value instanceof THREE.Vector3) {
          waterMat.uniforms.uSunDir.value.copy(terrainMat.uniforms.uSunDir.value);
        }
        if (waterMat.uniforms?.uDaylight) {
          waterMat.uniforms.uDaylight.value = solar.daylightFactor;
        }
        if (waterMat.uniforms?.uWindChop) {
          const wantChop = Math.min(1.0, 0.22 + (atm.windStretch ?? 0) * 0.55 + (atm.wetness ?? 0) * 0.28 + skAtm.waterChopBoost * 0.7);
          waterMat.uniforms.uWindChop.value += (wantChop - waterMat.uniforms.uWindChop.value) * kLerp;
        }
        if (waterMat.uniforms?.uRainRipples) {
          const wK = liveWeatherRef.current.kind;
          const wantRainRip = Math.min(
            1.0,
            Math.max(wK === 'rain' ? 0.85 : wK === 'storm' ? 1.0 : wK === 'hail' ? 0.65 : 0.0, skAtm.wetnessBoost * 0.85),
          );
          waterMat.uniforms.uRainRipples.value += (wantRainRip - waterMat.uniforms.uRainRipples.value) * kLerp;
        }
      }

      const surfLerp = Math.min(1, dtSec * 2.8);
      const targetSnow = Math.min(1, Math.max(atm.snowCover, skAtm.snowCoverBoost));
      const targetWet = Math.min(1, Math.max(atm.wetness, skAtm.wetnessBoost));
      const targetHail = Math.min(1, Math.max(atm.hailSpecks, skAtm.hailSpecksBoost));
      const targetHeat = Math.min(1, Math.max(atm.heatDry, skAtm.heatDryBoost));
      smoothSnowCover += (targetSnow - smoothSnowCover) * surfLerp;
      smoothWetness += (targetWet - smoothWetness) * surfLerp;
      smoothHailSpecks += (targetHail - smoothHailSpecks) * surfLerp;
      smoothHeatDry += (targetHeat - smoothHeatDry) * surfLerp;
      const targetGroundLight =
        Math.max(0.36, Math.min(1.2, atm.groundLightScale * skAtm.sunIntensityMult + skAtm.skyFlashBoost * 0.35)) *
        (0.48 + solar.daylightFactor * 0.52);
      smoothGroundLight += (targetGroundLight - smoothGroundLight) * surfLerp;
      const targetWindSway = Math.min(4.2, atm.windSwayMult + skAtm.windSwayBoost);
      smoothWindSway += (targetWindSway - smoothWindSway) * surfLerp;

      const timeSec = nowMs * 0.001;
      syncTerrainGeoUniforms3D(
        terrainMat,
        adventureStyleRef.current !== 'vampire_rogue',
        smoothSnowCover,
        {
          wetness: smoothWetness,
          lightScale: smoothGroundLight,
          hailSpecks: smoothHailSpecks,
          heatDry: smoothHeatDry,
          timeSec,
        },
      );

      // Sync ALL 3D Pixel Plants (wild trees, bushes, flowers, grass, cattails, lily pads & city trees!)
      const floraBright = 0.56 + 0.44 * Math.min(1.12, smoothGroundLight);
      tmpFloraLightCol.setRGB(floraBright, floraBright, floraBright);
      if (atm.overcastTintStrength > 0.05) {
        tmpFloraLightCol.lerp(
          tmpOvercastCol.setHex(0xc8d8ee).multiplyScalar(floraBright),
          atm.overcastTintStrength * 0.28,
        );
      }
      if (atm.tempTintStrength > 0.05) {
        tmpFloraLightCol.lerp(
          tmpTempTintCol.setHex(atm.tempTintHex).multiplyScalar(floraBright),
          atm.tempTintStrength * 0.32,
        );
      }
      syncGlobalFloraWeather3D({
        snowCover: smoothSnowCover,
        wetness: smoothWetness,
        heatDry: smoothHeatDry,
        windSwayMult: smoothWindSway,
        lightTint: tmpFloraLightCol,
        fogColor: scene.fog instanceof THREE.Fog ? scene.fog.color : tmpFogCol,
        timeSec,
      });

      const skyU = horizonBackdrop.userData?.skyUniforms;
      if (skyU) {
        skyU.uZenith?.value?.lerp?.(tmpSkyCol, kLerp);
        skyU.uMid?.value?.lerp?.(tmpMidCol, kLerp);
        skyU.uHorizon?.value?.lerp?.(tmpHorCol, kLerp);
        skyU.uFogColor?.value?.lerp?.(tmpFogCol, kLerp);
        if (skyU.uCloudCover) {
          const wantCloud = Math.max(0, Math.min(1, atm.cloudCover + skAtm.cloudCoverBoost));
          skyU.uCloudCover.value += (wantCloud - skyU.uCloudCover.value) * kLerp;
        }
        if (skyU.uCloudDarkness) {
          const wantDark = Math.max(0, Math.min(1, atm.cloudDarkness + skAtm.cloudDarknessBoost));
          skyU.uCloudDarkness.value += (wantDark - skyU.uCloudDarkness.value) * kLerp;
        }
        if (skyU.uWindStretch) {
          skyU.uWindStretch.value += (atm.windStretch - skyU.uWindStretch.value) * kLerp;
        }
        if (skyU.uCloudScroll) {
          skyU.uCloudScroll.value += dtSec * atm.cloudSpeed;
        }
        const df = solar.daylightFactor;
        const dark = atm.cloudDarkness;
        const litScale = 1.0 - dark * 0.62;
        const shadeScale = 1.0 - dark * 0.72;
        tmpCloudLit.setRGB(
          (0.28 + df * 0.72) * litScale,
          (0.32 + df * 0.67) * litScale,
          (0.46 + df * 0.54) * (litScale + dark * 0.08),
        );
        tmpCloudShade.setRGB(
          (0.16 + df * 0.58) * shadeScale,
          (0.21 + df * 0.61) * shadeScale,
          (0.34 + df * 0.58) * (shadeScale + dark * 0.08),
        );
        skyU.uCloudLit?.value?.lerp?.(tmpCloudLit, kLerp);
        skyU.uCloudShade?.value?.lerp?.(tmpCloudShade, kLerp);
      }

      // Position DirectionalLight along real solar azimuth & altitude (with crisp elevated moonlight angle at night!)
      const sDist = 62;
      const sSnapX = Math.round(focusX * 0.5) * 2;
      const sSnapY = Math.round(focusY * 0.5) * 2;
      const sSnapZ = Math.round(focusZ * 0.5) * 2;
      const targetMoved =
        sun.target.position.x !== sSnapX ||
        sun.target.position.y !== sSnapY ||
        sun.target.position.z !== sSnapZ;
      const {x:sunDirX,y:sunDirY,z:sunDirZ}=solarKeyDirection(solar,sun.position);
      sun.position.set(
        sSnapX + sunDirX * sDist,
        sSnapY + sunDirY * sDist,
        sSnapZ + sunDirZ * sDist,
      );
      sun.target.position.set(sSnapX, sSnapY, sSnapZ);
      sun.target.updateMatrixWorld();
      if (targetMoved && enableShadows) {
        renderer.shadowMap.needsUpdate = true;
      }

      // Sync global light vector & weather softness for all character/Pokémon/NPC silhouette shadows!
      syncGlobalSpriteShadowEnvironment3D({
        sunDirX,
        sunDirY,
        sunDirZ,
        daylightFactor: solar.daylightFactor,
        overcastSoftness: Math.max(atm.cloudDarkness, atm.overcastTintStrength),
        lampGlow: solar.lampGlow,
      });

      // Synchronize city-wide night building windows, ground pools, volumetric cones, vehicle cabin lights, dynamic PointLights & streetlight shadows!
      setGlobalNightLampGlow3D(solar.lampGlow);
      setGlobalVehicleInteriorLight3D(prefsRef.current.vehicleInteriorLights ?? 'auto', solar.lampGlow);
      if (nearbyLampLights.length > 0) {
        const gGlow = solar.lampGlow;
        if (gGlow < 0.02) {
          if (lastLampPoolGlow >= 0.02) {
            for (let i = 0; i < nearbyLampLights.length; i++) nearbyLampLights[i].intensity = 0;
            syncGlobalShadowActiveLamps3D([]);
            lastLampPoolGlow = 0;
          }
        } else {
          const movedSq = Number.isFinite(lastLampPoolSyncX)
            ? (focusX - lastLampPoolSyncX) ** 2 + (focusZ - lastLampPoolSyncZ) ** 2
            : Infinity;
          if (movedSq > 6.25 || Math.abs(gGlow - lastLampPoolGlow) > 0.03) {
            lastLampPoolSyncX = focusX;
            lastLampPoolSyncZ = focusZ;
            lastLampPoolGlow = gGlow;
            const maxDistSq = 92 * 92;
            const maxShadowCandidates = Math.max(16, nearbyLampLights.length);
            const best: { x: number; y: number; z: number; dSq: number }[] = [];
            for (let ti = 0; ti < proceduralTowns.length; ti++) {
              const t = proceduralTowns[ti];
              const lamps = t.streetLampPositions;
              if (!lamps || lamps.length === 0) continue;
              if (Math.hypot(focusX - t.centerX, focusZ - t.centerZ) > Math.max(1080, (t.safeRadius ?? 420) + 120)) continue;
              for (let li = 0; li < lamps.length; li++) {
                const lp = lamps[li];
                const dx = lp.x - focusX;
                const dz = lp.z - focusZ;
                const dSq = dx * dx + dz * dz;
                if (dSq > maxDistSq) continue;
                if (best.length < maxShadowCandidates) {
                  best.push({ x: lp.x, y: lp.y, z: lp.z, dSq });
                  best.sort((a, b) => a.dSq - b.dSq);
                } else if (dSq < best[best.length - 1].dSq) {
                  best[best.length - 1] = { x: lp.x, y: lp.y, z: lp.z, dSq };
                  best.sort((a, b) => a.dSq - b.dSq);
                }
              }
            }
            syncGlobalShadowActiveLamps3D(best);
            for (let i = 0; i < nearbyLampLights.length; i++) {
              const pl = nearbyLampLights[i];
              const hit = best[i];
              if (hit && hit.dSq <= 72 * 72) {
                const dist = Math.sqrt(hit.dSq);
                const fade = dist < 44 ? 1 : Math.max(0, 1 - (dist - 44) / 28);
                pl.position.set(hit.x, hit.y, hit.z);
                pl.intensity = 34.0 * gGlow * fade;
              } else {
                pl.intensity = 0;
              }
            }
          }
        }
      }
    };

    // Pre-compile shaders once up front behind the Poké Ball curtain so Frame 1 never stutters on shader link!
    setBootCurtainProgress(80);
    try {
      renderer.compile(scene, camera);
    } catch {
      // ignore shader precompile warning
    }
    setBootCurtainProgress(94);
    let scenePaintedFrames = 0;
    const mark3DFramePainted = () => {
      scenePaintedFrames += 1;
      if (scenePaintedFrames === 2) {
        dismissInitialBootPokeballCurtain();
        on3DSceneReadyRef.current?.();
      }
    };

    let lastShadowRefreshMs = 0;
    let lastShadowFocusX = Number.NaN;
    let lastShadowFocusZ = Number.NaN;
    const maybeRefreshShadowMap = (nowMs: number, fx: number, fz: number, minIntervalMs: number) => {
      if (!enableShadows) return;
      const movedSq =
        Number.isFinite(lastShadowFocusX)
          ? (fx - lastShadowFocusX) ** 2 + (fz - lastShadowFocusZ) ** 2
          : Infinity;
      if (movedSq > 0.12 || nowMs - lastShadowRefreshMs >= minIntervalMs) {
        renderer.shadowMap.needsUpdate = true;
        lastShadowRefreshMs = nowMs;
        lastShadowFocusX = fx;
        lastShadowFocusZ = fz;
      }
    };

    const animate = (now: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const sim = simRef.current;

      // Completely skip 3D scene, weather particle simulation & GPU draw whenever tab is hidden
      // or a full-screen overlay (Global World Map, Handheld Console, Town Shop) covers the viewport!
      if (
        (typeof document !== 'undefined' && document.hidden) ||
        externalPausedRef.current ||
        worldMapOpenRef.current ||
        inRunTownShopOpenRef.current
      ) {
        rafId = window.requestAnimationFrame(animate);
        return;
      }

      if (sim) {
        // Safe Zones disabled in this version (clean open terraced wilderness!)
        const nearbyZones: SafeZone3D[] = [];
        const activeZone = null as SafeZone3D | null;
        const nearestZone: SafeZone3D = { id: 'none', x: 0, z: 0, radius: 0 };
        const nearestDist = 999;

        // Respect FPS Cap & Power Saver Mode on BOTH Hub Diorama AND Playing modes!
        const activeFpsCap = prefsRef.current.powerSaver ? 30 : prefsRef.current.fpsLimit;
        if (activeFpsCap > 0 && now - lastRenderTs < 1000 / activeFpsCap - 1) {
          rafId = window.requestAnimationFrame(animate);
          return;
        }
        const renderGap = Math.max(1, now - lastRenderTs);
        lastRenderTs = now;
        fpsSmooth = fpsSmooth * 0.88 + (1000 / renderGap) * 0.12;

        const renderStyledSceneFrame = () => {
          const frameSec = renderGap / 1000;
          worldDestruction.syncSurfaceMapAround(sim.px, sim.pz, false, getRawNaturalTerrainHeight3D);
          syncTerrainDestructionUniforms3D(
            terrainMat,
            worldDestruction.surfaceMapTex,
            worldDestruction.surfaceMapBounds,
          );
          syncTerrainTunnelUniforms3D(
            terrainMat,
            terrainTunnels.getPortalUniformPayload({ x: sim.px, y: sim.py, z: sim.pz }, camera.position),
          );
          pixelStyleRuntime.renderFrame({
            renderer,
            scene,
            camera,
            frameSec,
            timeSec: now * 0.001,
            fpsCap: activeFpsCap,
            prefs: prefsRef.current,
            playerX: sim.px,
            playerY: sim.py,
            playerZ: sim.pz,
            solarPhase: solarInfoRef.current.phase,
            floraGroup,
            townsGroup,
            terrain: {
              enabled: true,
              snowCover: smoothSnowCover,
              windSway: smoothWindSway,
              groundLightScale: smoothGroundLight,
              biome: selectedBiome,
              isIndoor: phase === 'playing' && activeInteriorAudioRef.current,
              getHeight: getTerrainHeight3D,
              isExcluded: (wx, wz) =>
                isInsideAnyTownPlaza(wx, wz, 1.8) ||
                isNearAnyRoadOrRailForFlora3D(wx, wz, 0.9) ||
                terrainTunnels.isInsideAnyTunnelOpenCut(wx, wz, 0.45),
              destructionMap: worldDestruction.surfaceMapTex,
              destructionBounds: worldDestruction.surfaceMapBounds,
            },
            onEffectiveConfig: (effectivePixelStyle) => {
              pixelSplatVfx.tick(
                frameSec,
                effectivePixelStyle.preset === 'off' ? 'off' : effectivePixelStyle.splatVfxDensity,
              );
            },
          });
        };

        // Scenic Elevated Panoramic 3D Diorama Overlook during Hub & Map Select (Living Hero, Camera-Facing Squad, Meadow & Flying Wild Pokémon!)
        if (phase !== 'playing') {
          maybeRefreshShadowMap(now, sim.px, sim.pz, 66);
          weatherVisuals3D.update({
            dt,
            kind: liveWeatherRef.current.kind,
            intensity: liveWeatherRef.current.intensity,
            centerX: sim.px,
            centerY: sim.py,
            centerZ: sim.pz,
            camFwdX: -Math.sin(camOrbitRef.current.yaw),
            camFwdZ: -Math.cos(camOrbitRef.current.yaw),
            isIndoor: false,
            reduceFlashes: Boolean(prefsRef.current.reduceFlashes),
            sun,
            hemi,
            scene,
            onLightningStrike: (isNear) => sound.triggerStormThunder(isNear),
          });
          renderHubDioramaFrame3D({ applyLiveSolarAtmosphere, camera, dt, emoteKinds, externalPausedRef, geoHighwayStreamer, heroEmoteSprite, heroFrames, horizonBackdrop, metaRef, now, petEmoteSprite, phase, playerShadow, playerSprite, playerSpriteMat, previewSprites, proceduralTowns, renderSceneFrame: renderStyledSceneFrame, renderer, scene, sim, syncFloraBillboards, syncUrbanAt, updateWorldAround, waterMat, worldMapOpenRef });
          mark3DFramePainted();
          rafId = window.requestAnimationFrame(animate);
          return;
        }
        heroEmoteSprite.visible = false;
        petEmoteSprite.visible = false;
        syncTerrainGeoUniforms3D(
          terrainMat,
          adventureStyleRef.current !== 'vampire_rogue',
          smoothSnowCover,
          undefined,
          sim.px,
          sim.pz,
        );
        syncUrbanAt(sim.px,sim.pz);

        if (!pausedRef.current && !externalPausedRef.current && !worldMapOpenRef.current && !inRunTownShopOpenRef.current && hubModalRef.current === 'none' && !endedRef.current) {
          sim.elapsed += dt;
          if (sim.invuln > 0) sim.invuln = Math.max(0, sim.invuln - dt);
          if (sim.timers.safeHealCd > 0) sim.timers.safeHealCd = Math.max(0, sim.timers.safeHealCd - dt);
          if (comboRef.current.timer > 0) {
            comboRef.current.timer -= dt;
            if (comboRef.current.timer <= 0) comboRef.current.count = 0;
          }
          if (shakeRef.current > 0) shakeRef.current = Math.max(0, shakeRef.current - dt * 1.9);
          if (Math.abs(fovPunchRef.current) > 0.015) {
            fovPunchRef.current *= Math.exp(-dt * 11.5);
            const effPunch = prefsRef.current.screenShake
              ? fovPunchRef.current * (prefsRef.current.shakeIntensity / 100)
              : 0;
            const targetFov = 64 + effPunch;
            if (Math.abs(camera.fov - targetFov) > 0.02) {
              camera.fov = targetFov;
              camera.updateProjectionMatrix();
            }
          } else if (camera.fov !== 64) {
            fovPunchRef.current = 0;
            camera.fov = 64;
            camera.updateProjectionMatrix();
          }

          // 1. 360° Movement (Handheld/Virtual Analog Pad + Keyboard Diagonals + Canvas Drag)
          let mx = 0;
          let mz = 0;
          const ks = keysRef.current;
          const kb = save.keyBindings;
          const norm = (k?: string) => (k && k.length === 1 ? k.toLowerCase() : k ?? '');
          if (ks.has('ArrowLeft') || ks.has('a') || ks.has(norm(kb?.left))) mx -= 1;
          if (ks.has('ArrowRight') || ks.has('d') || ks.has(norm(kb?.right))) mx += 1;
          if (ks.has('ArrowUp') || ks.has('w') || ks.has(norm(kb?.up))) mz -= 1;
          if (ks.has('ArrowDown') || ks.has('s') || ks.has(norm(kb?.down))) mz += 1;

          const padV = analogVecRef.current;
          if (mx === 0 && mz === 0 && (Math.abs(padV.x) > 0.08 || Math.abs(padV.y) > 0.08)) {
            mx = padV.x;
            mz = padV.y;
          }
          // Native Web Gamepad API Support (Xbox / PlayStation / Switch Pro / 8BitDo — Left Stick Move, Right Stick Camera, Face/Shoulder Buttons!)
          const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
          const gp = pads ? Array.from(pads).find((g): g is Gamepad => Boolean(g && g.connected)) : undefined;
          if (gp) {
            const dead = (v: number) => (Math.abs(v) > 0.16 ? v : 0);
            const lx = dead(gp.axes[0] ?? 0);
            const ly = dead(gp.axes[1] ?? 0);
            const dpadX = (gp.buttons[15]?.pressed ? 1 : 0) - (gp.buttons[14]?.pressed ? 1 : 0);
            const dpadY = (gp.buttons[13]?.pressed ? 1 : 0) - (gp.buttons[12]?.pressed ? 1 : 0);
            if (mx === 0 && mz === 0 && (lx !== 0 || ly !== 0 || dpadX !== 0 || dpadY !== 0)) {
              mx = lx || dpadX;
              mz = ly || dpadY;
            }
            const rx = dead(gp.axes[2] ?? 0);
            const ry = dead(gp.axes[3] ?? 0);
            if (rx !== 0) camOrbitRef.current.yaw -= rx * dt * 2.4;
            if (ry !== 0) {
              camOrbitRef.current.pitch = Math.max(
                0.1,
                Math.min(MAX_CAM_PITCH, camOrbitRef.current.pitch + ry * dt * 1.8),
              );
            }
            const gpPrev = (sim as unknown as { _gpPrev?: boolean[] })._gpPrev ?? [];
            const pressedOnce = (idx: number) => Boolean(gp.buttons[idx]?.pressed) && !gpPrev[idx];
            if (pressedOnce(0)) jumpQueuedRef.current = true; // A / Cross -> Jump
            if (pressedOnce(2)) triggerBattleActionRef.current?.('ball'); // X / Square -> Throw Ball
            if (pressedOnce(1)) triggerBattleActionRef.current?.('use_quick_item'); // B / Circle -> Quick Item / Heal
            if (pressedOnce(3)) triggerBattleActionRef.current?.('recall_dodge'); // Y / Triangle -> Whistle Recall / Dodge
            if (pressedOnce(5)) triggerBattleActionRef.current?.('salvo'); // RB / R1 -> Team Salvo
            if (pressedOnce(4)) toggleWorldMap(); // LB / L1 -> World Map
            if (pressedOnce(6)) onOpenPokemonManager('tactics', true); // LT / L2 -> Tactics Terminal
            if (pressedOnce(7)) onOpenPokemonManager('home', true); // RT / R2 -> Handheld Care & Box
            if (pressedOnce(10)) triggerBattleActionRef.current?.('bond_burst'); // L3 -> Tera Burst
            if (pressedOnce(9)) onOpenPokemonManager('menu', true); // Start -> Menu
            if (pressedOnce(8)) camOrbitRef.current = { yaw: 0, pitch: 0.24, zoom: 1.0 }; // Select -> Reset Cam
            (sim as unknown as { _gpPrev?: boolean[] })._gpPrev = gp.buttons.map((b) => b.pressed);
          }
          if (mx === 0 && mz === 0 && pointerSteerRef.current.active) {
            mx = pointerSteerRef.current.nx;
            mz = pointerSteerRef.current.nz;
          }

          let mLen = Math.hypot(mx, mz);
          if (mLen > 1) {
            mx /= mLen;
            mz /= mLen;
            mLen = 1;
          }

          // Camera-yaw rotation keys (Z/[ left, C/] right) + align movement to active 3D camera yaw!
          if (ks.has('z') || ks.has('[')) camOrbitRef.current.yaw -= dt * 1.9;
          if (ks.has('c') || ks.has(']')) camOrbitRef.current.yaw += dt * 1.9;
          const cameraMove=cameraRelativeMovement(mx,mz,camOrbitRef.current.yaw);
          let worldMx = cameraMove.x;
          let worldMz = cameraMove.z;

          // 1B. A* Auto-Pathfinding Steering (Cancels instantly on manual input; threads cleanly through building doorways!)
          const navNow = autoNavRef.current;
          if (mLen > 0.08 && navNow) {
            autoNavRef.current = null;
            setAutoNavActiveLabel(null);
            setAutoNavDistM(null);
            setAutoNavEtaSec(null);
            autoNavTrailGroup.visible = false;
            showBanner('🕹️ 已切换为手动移动控制', 1400);
          } else if (navNow && mLen <= 0.08) {
            const airNav = rideModeRef.current === 'fly' || rideModeRef.current === 'jet';
            // Advance background time-sliced A* pathfinder (~2.2ms budget, 60fps zero-stutter!) while walking!
            if (navNow.planningJob) {
              const planned = navNow.planningJob.step(2.2);
              if (planned) {
                navNow.planningJob = null;
                navNow.waypoints = planned.waypoints;
                navNow.hasRemainingHorizon = planned.hasRemainingHorizon;
                navNow.idx = findForwardSpliceIndex3D(sim.px, sim.pz, planned.waypoints);
                setAutoNavActiveLabel(navNow.label);
                rebuildAutoNavTrailVisuals(sim.px, sim.pz, navNow.waypoints, navNow.idx);
              }
            } else if (!airNav && navNow.hasRemainingHorizon && navNow.waypoints.length >= 2) {
              // Rolling-Horizon Refresh for multi-km journeys: seamlessly plan next 500m ahead before reaching horizon end!
              const horizonWp = navNow.waypoints[navNow.waypoints.length - 2];
              const finalGoalDist = Math.hypot(navNow.goalX - sim.px, navNow.goalZ - sim.pz);
              if (horizonWp && Math.hypot(horizonWp.x - sim.px, horizonWp.z - sim.pz) < 175 && finalGoalDist > 210) {
                const allCols = proceduralTowns.flatMap((t) => t.colliders);
                const portals = getBuildingPortals();
                const canSurf =
                  isDevCheatActive('freeWater') || sim.followers.some((f) => canPokemonSurfMount3D(f.species, f.stage));
                navNow.planningJob = createAutoWalkPathJob3D(
                  sim.px,
                  sim.pz,
                  navNow.goalX,
                  navNow.goalZ,
                  allCols,
                  canSurf,
                  portals,
                );
              }
            }

            while (
              navNow.idx < navNow.waypoints.length - 1 &&
              Math.hypot(navNow.waypoints[navNow.idx].x - sim.px, navNow.waypoints[navNow.idx].z - sim.pz) < 1.55
            ) {
              navNow.idx += 1;
              rebuildAutoNavTrailVisuals(sim.px, sim.pz, navNow.waypoints, navNow.idx);
            }
            const curWp = navNow.waypoints[navNow.idx];
            const distToFinal = Math.hypot(navNow.goalX - sim.px, navNow.goalZ - sim.pz);
            if (now - lastNavDistSyncMsRef.current >= 120) {
              lastNavDistSyncMsRef.current = now;
              const metersPerUnit = activeGeoNow ? 1000 / GEO_UNITS_PER_KM : 1;
              const roundedDist = Math.max(0, Math.round(distToFinal * metersPerUnit));
              const effMoveSpeed = Math.max(1, getCurrentGearBaseSpeed() * sim.speedMult);
              const etaSecNow = Math.max(1, Math.ceil(distToFinal / effMoveSpeed));
              setAutoNavDistM((prev) => (prev === roundedDist ? prev : roundedDist));
              setAutoNavEtaSec((prev) => (prev === etaSecNow ? prev : etaSecNow));
            }
            const arriveRadius = airNav ? 8 : 1.45;
            if ((!airNav && !curWp) || distToFinal < arriveRadius) {
              const arrivedLabel = navNow.label;
              autoNavRef.current = null;
              setAutoNavActiveLabel(null);
              setAutoNavDistM(null);
              setAutoNavEtaSec(null);
              autoNavTrailGroup.visible = false;
              sound.play('confirm');
              showBanner(`✅ 已抵达「${arrivedLabel}」！`, 2400);
            } else {
              const steerX = airNav || !curWp ? navNow.goalX : curWp.x;
              const steerZ = airNav || !curWp ? navNow.goalZ : curWp.z;
              const ndx = steerX - sim.px;
              const ndz = steerZ - sim.pz;
              const nd = Math.hypot(ndx, ndz) || 1;
              worldMx = ndx / nd;
              worldMz = ndz / nd;
              mLen = 1.0;
              autoNavBeaconRing.scale.setScalar(0.92 + Math.sin(sim.elapsed * 6.5) * 0.14);
              navNow.stuckTimer += dt;
              if (!airNav && navNow.stuckTimer >= 0.9) {
                const moved = Math.hypot(sim.px - navNow.lastCheckX, sim.pz - navNow.lastCheckZ);
                navNow.lastCheckX = sim.px;
                navNow.lastCheckZ = sim.pz;
                navNow.stuckTimer = 0;
                if (moved < 0.25 && !navNow.planningJob) {
                  const allCols = proceduralTowns.flatMap((t) => t.colliders);
                  const portals = getBuildingPortals();
                  const canSurf =
                  isDevCheatActive('freeWater') || sim.followers.some((f) => canPokemonSurfMount3D(f.species, f.stage));
                  navNow.waypoints = computeInstantKickoffWaypoints3D(
                    sim.px,
                    sim.pz,
                    navNow.goalX,
                    navNow.goalZ,
                    allCols,
                    canSurf,
                    portals,
                  );
                  navNow.idx = 0;
                  navNow.planningJob = createAutoWalkPathJob3D(
                    sim.px,
                    sim.pz,
                    navNow.goalX,
                    navNow.goalZ,
                    allCols,
                    canSurf,
                    portals,
                  );
                  rebuildAutoNavTrailVisuals(sim.px, sim.pz, navNow.waypoints, 0);
                }
              }
            }
          }

          // Animate 3D pixel wave swells & sparkling crests on localized scenic lakes!
          waterMat.uniforms.uTime.value = sim.elapsed;
          if (surfWarnCdRef.current > 0) surfWarnCdRef.current = Math.max(0, surfWarnCdRef.current - dt);

          const freeFlightOn = isDevCheatActive('freeFlight');
          const freeWaterOn = isDevCheatActive('freeWater');
          const infiniteStaminaOn = isDevCheatActive('infiniteStamina');
          const ownedAwakePets = save.pets.filter((p) => !p.isSleeping);
          const hasLandMountNow =
            sim.followers.some((f) => !f.fainted && canPokemonLandMount3D(f.species, f.stage)) ||
            ownedAwakePets.some((p) => canPokemonLandMount3D(p.species, getGrowthStage(p.level, p.species)));
          const hasFlierNow =
            freeFlightOn ||
            sim.followers.some((f) => !f.fainted && canPokemonFlyMount3D(f.species, f.stage)) ||
            ownedAwakePets.some((p) => canPokemonFlyMount3D(p.species, getGrowthStage(p.level, p.species)));
          let curRide = rideModeRef.current;
          if ((curRide === 'fly' || curRide === 'jet') && !hasFlierNow) {
            curRide = 'walk';
            rideModeRef.current = 'walk';
            setRideMode('walk');
            sim.vy = 0;
          } else if (curRide === 'dash' && !hasLandMountNow) {
            curRide = 'walk';
            rideModeRef.current = 'walk';
            setRideMode('walk');
          }
          let isFlyingNow = curRide === 'fly' || curRide === 'jet';
          const isStaminaLockedNow = infiniteStaminaOn || (freeFlightOn && isFlyingNow);
          const isFatiguedNow = !isStaminaLockedNow && (sim.stamina ?? 100) <= 0;
          if (isFatiguedNow && curRide === 'jet') {
            curRide = 'fly';
            rideModeRef.current = 'fly';
            setRideMode('fly');
          }
          const isShiftSprint = ks.has('shift') && !isFatiguedNow;
          const hasWaterSurfer =
            freeWaterOn ||
            sim.followers.some((f) => !f.fainted && canPokemonSurfMount3D(f.species, f.stage)) ||
            ownedAwakePets.some((p) => canPokemonSurfMount3D(p.species, getGrowthStage(p.level, p.species)));
          const preRawGroundY = getWalkableSurfaceHeight3D(sim.px, sim.pz, sim.py);
          const preSurfingNow = !isFlyingNow && preRawGroundY < WATER_LEVEL_3D - 0.1 && hasWaterSurfer;
          const desiredMountDomain: MountDomain3D | null = isFlyingNow
            ? 'sky'
            : preSurfingNow
              ? 'water'
              : curRide === 'dash'
                ? 'land'
                : null;
          const resolvedMountNow = desiredMountDomain
            ? resolveBestMountForDomain3D({
                domain: desiredMountDomain,
                followers: sim.followers.map((f) => {
                  const srcPet = f.sourcePetId ? save.pets.find((p) => p.id === f.sourcePetId) : undefined;
                  return {
                    id: f.id,
                    species: f.species,
                    stage: f.stage,
                    name: f.name,
                    level: srcPet?.level ?? f.level,
                    nature: f.nature ?? srcPet?.nature,
                    spdIv: srcPet?.ivs?.spd,
                    isShiny: f.skin === 'shiny',
                    fainted: f.fainted,
                  };
                }),
                ownedPets: ownedAwakePets,
                preferredSpecies: preferredMountSpeciesRef.current,
                allowFreeRental:
                  (desiredMountDomain === 'water' && freeWaterOn) ||
                  (desiredMountDomain === 'sky' && freeFlightOn),
              })
            : null;
          const nextMountKey = resolvedMountNow
            ? `${resolvedMountNow.domain}:${resolvedMountNow.species}:${resolvedMountNow.stage}:${resolvedMountNow.isShiny ? 1 : 0}:${resolvedMountNow.sourceFollowerId ?? ''}`
            : '';
          if (nextMountKey !== mountRuntime.key) {
            mountRuntime.key = nextMountKey;
            mountRuntime.spec = resolvedMountNow;
            if (resolvedMountNow) {
              mountRuntime.pmdSheet = getPmd8DirSheet(
                resolvedMountNow.dexId,
                resolvedMountNow.spriteUrl,
                resolvedMountNow.isShiny,
              );
              mountRuntime.fallbackTex = getPixelTexture(resolvedMountNow.spriteUrl);
              mountRuntime.summonAnim = 0.28;
              spawnGlowFlash(sim.px, sim.py + 0.6, sim.pz, resolvedMountNow.trailColorHex, 2.8, 0.28);
              spawnShockwaveTorus3D(sim.px, sim.py + 0.14, sim.pz, resolvedMountNow.trailColorHex, 3.2, 0.32);
              spawnPixelParticles(sim.px, sim.py + 0.7, sim.pz, vfxAtlas.starGlint, 8, 4.0, 0.68, 3.4, 5.5);
              setActiveMountLabel(`${resolvedMountNow.name} · ${resolvedMountNow.speedSummary}`);
            } else {
              mountRuntime.pmdSheet = undefined;
              mountRuntime.fallbackTex = undefined;
              mountRuntime.summonAnim = 0;
              setActiveMountLabel('');
            }
          } else if (resolvedMountNow) {
            mountRuntime.spec = resolvedMountNow;
          }
          if (mountRuntime.summonAnim > 0) {
            mountRuntime.summonAnim = Math.max(0, mountRuntime.summonAnim - dt);
          }
          sim.mountedFollowerId = mountRuntime.spec?.sourceFollowerId ?? '';
          sim.activeMountMaxJumps = mountRuntime.spec && !isFlyingNow ? mountRuntime.spec.maxJumps : 1;

          const mountRainBonus =
            mountRuntime.spec?.domain === 'water' &&
            (liveWeatherRef.current.kind === 'rain' || liveWeatherRef.current.kind === 'storm')
              ? 1.2
              : 1.0;
          const fatigueSpeedMult = getMountFatigueSpeedMult3D({
            stamina: sim.stamina ?? 100,
            rideMode: curRide,
            isSurfing: preSurfingNow,
            infiniteStamina: isStaminaLockedNow,
          });
          let terrainSpeedMult = 1.0;
          if (mountRuntime.spec) {
            const onRoadNow = !isFlyingNow && !preSurfingNow && isNearAnyRoadOrRailForFlora3D(sim.px, sim.pz);
            const curBiome = getSeamlessBiomeAt3D(sim.px, sim.pz, preRawGroundY, selectedBiome);
            const localSlope =
              !isFlyingNow && !preSurfingNow && !onRoadNow
                ? Math.max(
                    Math.abs(getTerrainHeight3D(sim.px + 2.5, sim.pz) - preRawGroundY),
                    Math.abs(getTerrainHeight3D(sim.px, sim.pz + 2.5) - preRawGroundY),
                  ) / 2.5
                : 0;
            const terrainKind = resolveMountTerrainKind3D({
              isFlying: isFlyingNow,
              isSurfing: preSurfingNow,
              biome: curBiome,
              isOnRoad: onRoadNow,
              isSnowWeather: liveWeatherRef.current.kind === 'snow' || liveWeatherRef.current.kind === 'hail',
              groundElevation: preRawGroundY,
              slope: localSlope,
            });
            const terrainAff = evaluateMountTerrainAffinity3D({
              species: mountRuntime.spec.species,
              stage: mountRuntime.spec.stage,
              terrain: terrainKind,
              weatherKind: liveWeatherRef.current.kind,
            });
            terrainSpeedMult = terrainAff.mult;
            const liveMountLabel =
              terrainAff.isBonus || terrainAff.isPenalty
                ? `${mountRuntime.spec.name} · ${terrainAff.label}`
                : `${mountRuntime.spec.name} · ${mountRuntime.spec.speedSummary}`;
            setActiveMountLabel((prev) => (prev === liveMountLabel ? prev : liveMountLabel));
          }
          const mountSpeedFactor =
            (mountRuntime.spec?.speedMult ?? 1.0) * mountRainBonus * fatigueSpeedMult * terrainSpeedMult;
          const baseGearSpeed =
            curRide === 'jet'
              ? isShiftSprint
                ? 240
                : 165
              : curRide === 'fly'
                ? isShiftSprint
                  ? 34
                  : 19.0
                : curRide === 'dash'
                  ? isShiftSprint
                    ? 21.5
                    : 14.5
                  : isShiftSprint
                    ? 13.5
                    : 8.2;
          const moveSpeed =
            baseGearSpeed *
            mountSpeedFactor *
            sim.speedMult *
            (sim.tailwindTimer > 0 ? 1.35 : 1.0) *
            (isDevCheatActive('superSpeed') ? 2.0 : 1.0);
          const jumpVxNow = isFlyingNow ? 0 : (sim.jumpVx ?? 0);
          const jumpVzNow = isFlyingNow ? 0 : (sim.jumpVz ?? 0);
          const nextPx = sim.px + (worldMx * moveSpeed + jumpVxNow) * dt;
          const nextPz = sim.pz + (worldMz * moveSpeed + jumpVzNow) * dt;
          const nextGroundY = getWalkableSurfaceHeight3D(nextPx, nextPz, sim.py);
          const enteringDeepWater = nextGroundY < WATER_LEVEL_3D - 0.14;
          const climbLimit =
            (curRide === 'dash' || isShiftSprint
              ? 5.5
              : isNearAnyRoadOrRailForFlora3D(nextPx, nextPz)
                ? 2.4
                : 1.85) + (mountRuntime.spec ? mountRuntime.spec.climbBonus * 0.45 : 0);
          if (!isFlyingNow && enteringDeepWater && !hasWaterSurfer) {
            if (surfWarnCdRef.current <= 0 && mLen > 0.1) {
              surfWarnCdRef.current = 3.5;
              sound.play('error');
              showBanner('🌊 前方是深水！走桥梁、收服大型水系宝可梦（如拉普拉斯、暴鲤龙、水箭龟）冲浪，或按 T 飞越！', 3200);
            }
          } else if (isFlyingNow || nextGroundY <= sim.py + climbLimit) {
            sim.px = nextPx;
            sim.pz = nextPz;
          }
          // Smooth circle-slide collision against intact solid wild tree trunks & voxel boulders
          // (automatically clears the instant a skill fells a tree or shatters a boulder; flying/jumping clears overhead!)
          if (!isFlyingNow && !activeInteriorAudioRef.current) {
            const pFloraPos = { x: sim.px, z: sim.pz };
            if (resolveWorldFloraCollisions(pFloraPos, 0.54, sim.py)) {
              sim.px = pFloraPos.x;
              sim.pz = pFloraPos.z;
            }
          }
          const rawGroundY = getWalkableSurfaceHeight3D(sim.px, sim.pz, sim.py);
          const surfingNow = !isFlyingNow && rawGroundY < WATER_LEVEL_3D - 0.1 && hasWaterSurfer;
          const groundY = surfingNow ? WATER_LEVEL_3D + 0.12 : rawGroundY;
          surfRingMesh.visible = surfingNow;
          if (surfingNow) {
            surfRingMesh.position.set(sim.px, WATER_LEVEL_3D + 0.09, sim.pz);
            const spPulse = 0.94 + Math.sin(sim.elapsed * 6.5) * 0.12;
            surfRingMesh.scale.setScalar(spPulse);
            if (mLen > 0.1 && Math.random() < 0.25) {
              spawnPixelParticles(sim.px, WATER_LEVEL_3D + 0.12, sim.pz, vfxAtlas.starGlint, 1, 2.2, 0.45, 2.4, 8);
            }
          }
          setIsSurfing((prev) => (prev === surfingNow ? prev : surfingNow));

          // Cliff-jump auto-glide: dropping > 3.6m off a ridge while holding Space auto-deploys Sky Mount (respecting voluntary double-tap exit grace)!
          if (
            !isFlyingNow &&
            hasFlierNow &&
            now > flightExitGraceUntilRef.current &&
            sim.py - groundY > 3.6 &&
            sim.vy < -2.4 &&
            ks.has(' ')
          ) {
            curRide = 'fly';
            isFlyingNow = true;
            rideModeRef.current = 'fly';
            setRideMode('fly');
            sim.vy = 0;
            sound.play('pokeball');
            showBanner('🦅 腾空滑翔！飞行坐骑自动展开护航！', 2200);
          }

          if (isFlyingNow) {
            jumpQueuedRef.current = false;
            sim.jumpVx = 0;
            sim.jumpVz = 0;
            sim.airJumpsUsed = 0;
            const climbSpeed = (curRide === 'jet' ? 52 : isShiftSprint ? 21 : 12.0) * (isFatiguedNow ? 0.38 : 1.0);
            let vertVel = 0;
            if (ks.has(' ')) vertVel += climbSpeed;
            if (ks.has('x') || ks.has('control')) vertVel -= climbSpeed;
            // Gentle fatigue glide sink when flying with 0 stamina (stays mounted, never abruptly kicks player off!)
            if (isFatiguedNow && !ks.has(' ') && sim.py > groundY + 4.5) {
              vertVel -= 2.6;
            }
            // Pitch-assisted glide when pressing forward (`W` / Up)
            if (mLen > 0.12 && mz < -0.1) {
              vertVel += (0.22 - camOrbitRef.current.pitch) * moveSpeed * 0.65;
            }
            sim.vy = 0;
            const minAirY = Math.max(WATER_LEVEL_3D + 2.2, groundY + 2.4);
            const maxAirY = freeFlightOn ? 2400 : 1250;
            sim.py = Math.max(minAirY, Math.min(maxAirY, sim.py + vertVel * dt));
            // Keep squad companions soaring gracefully beside protagonist while airborne!
            sim.followers.forEach((f, idx) => {
              const ang = sim.facingAngle + Math.PI + (idx % 2 === 0 ? 1 : -1) * (0.55 + Math.floor(idx / 2) * 0.28);
              const dist = 2.8 + Math.floor(idx / 2) * 1.6;
              f.x += (sim.px + Math.sin(ang) * dist - f.x) * Math.min(1, dt * 10);
              f.z += (sim.pz + Math.cos(ang) * dist - f.z) * Math.min(1, dt * 10);
              f.y += (sim.py - 0.35 + Math.sin(sim.elapsed * 4 + idx) * 0.28 - f.y) * Math.min(1, dt * 12);
            });
          } else {
            // 3D Ground, Long-Jump & Mid-Air Double-Jump physics!
            const groundedNow = sim.py <= groundY + 0.18;
            if (groundedNow && sim.vy <= 0) {
              sim.airJumpsUsed = 0;
            }
            if (jumpQueuedRef.current) {
              jumpQueuedRef.current = false;
              const fatigueJumpScale = isFatiguedNow ? 0.76 : 1.0;
              if (groundedNow) {
                sim.vy = GAME_JUMP_VELOCITY * (mountRuntime.spec?.jumpMult ?? 1.0) * fatigueJumpScale;
                sim.airJumpsUsed = 0;
                const ljBoost = (mountRuntime.spec?.longJumpBoost ?? 0) * fatigueJumpScale;
                if (ljBoost > 0.5 && mLen > 0.08) {
                  sim.jumpVx = worldMx * ljBoost;
                  sim.jumpVz = worldMz * ljBoost;
                  spawnShockwaveTorus3D(sim.px, groundY + 0.16, sim.pz, mountRuntime.spec?.trailColorHex ?? 0xffe066, 2.3, 0.28);
                }
                sound.play('jump');
              } else if (
                mountRuntime.spec &&
                mountRuntime.spec.domain === 'land' &&
                (sim.airJumpsUsed ?? 0) < Math.max(0, mountRuntime.spec.maxJumps - 1)
              ) {
                // Mid-air Double Jump (二段跳) for agile/galloping ground mounts!
                sim.airJumpsUsed = (sim.airJumpsUsed ?? 0) + 1;
                sim.vy = GAME_JUMP_VELOCITY * mountRuntime.spec.jumpMult * 0.94 * fatigueJumpScale;
                const jDirX = mLen > 0.08 ? worldMx : Math.sin(sim.facingAngle);
                const jDirZ = mLen > 0.08 ? worldMz : Math.cos(sim.facingAngle);
                const ljBoost = Math.max(4.5, mountRuntime.spec.longJumpBoost * 0.92) * fatigueJumpScale;
                sim.jumpVx = jDirX * ljBoost;
                sim.jumpVz = jDirZ * ljBoost;
                if (!isStaminaLockedNow) {
                  sim.stamina = Math.max(0, (sim.stamina ?? 100) - 4.5);
                }
                spawnShockwaveTorus3D(sim.px, sim.py + 0.12, sim.pz, mountRuntime.spec.trailColorHex, 2.9, 0.34);
                spawnPixelParticles(sim.px, sim.py + 0.2, sim.pz, vfxAtlas.starGlint, 8, 4.2, 0.55, 2.8, 6.0);
                sound.play('jump');
              }
            }
            const jump = advanceGroundJump(sim.py - groundY, sim.vy, dt);
            sim.py = groundY + jump.height;
            sim.vy = jump.velocity;
            const jumpDrag = jump.height > 0.04 ? Math.exp(-2.1 * dt) : Math.exp(-14.0 * dt);
            sim.jumpVx = (sim.jumpVx ?? 0) * jumpDrag;
            sim.jumpVz = (sim.jumpVz ?? 0) * jumpDrag;
            if (Math.hypot(sim.jumpVx, sim.jumpVz) < 0.08) {
              sim.jumpVx = 0;
              sim.jumpVz = 0;
            }
            if (jump.height <= 0.01 && jump.velocity <= 0) {
              sim.airJumpsUsed = 0;
            }
          }

          // Mounted Bulldozer Ram: galloping/surfing fast into regular wild Pokémon knocks them aside with trait VFX!
          for (const [eid, cd] of mountRuntime.ramHitCds.entries()) {
            if (cd - dt <= 0) mountRuntime.ramHitCds.delete(eid);
            else mountRuntime.ramHitCds.set(eid, cd - dt);
          }
          if (
            mountRuntime.spec &&
            (mountRuntime.spec.domain === 'land' || mountRuntime.spec.domain === 'water') &&
            mLen > 0.15 &&
            moveSpeed >= 13.5 &&
            !activeZone
          ) {
            for (const en of sim.enemies) {
              if (!isCombatTargetableEnemy3D(en) || mountRuntime.ramHitCds.has(en.id)) continue;
              const rDist = Math.hypot(en.x - sim.px, en.z - sim.pz);
              if (rDist > 2.45 + en.radius * 0.5) continue;
              const ramRes = evaluateMountRamImpact3D({
                mount: mountRuntime.spec,
                moveSpeed,
                baseAtk: sim.baseAtk * sim.atkMult,
                isTargetBoss: Boolean(en.isBoss),
                isTargetTrainer: Boolean(en.isTrainer),
              });
              if (!ramRes.canRam) continue;
              mountRuntime.ramHitCds.set(en.id, 1.15);
              const kdx = (en.x - sim.px) / Math.max(0.2, rDist);
              const kdz = (en.z - sim.pz) / Math.max(0.2, rDist);
              en.kbVx = kdx * ramRes.knockback;
              en.kbVz = kdz * ramRes.knockback;
              en.slowTimer = Math.max(en.slowTimer ?? 0, ramRes.stunSec);
              if (mountRuntime.spec.trait === 'blaze_gallop') {
                en.burnTimer = Math.max(en.burnTimer ?? 0, 3.5);
              }
              damageEnemy3D(en, ramRes.dmg, ramRes.color);
              spawnShockwaveTorus3D(en.x, en.y + 0.18, en.z, mountRuntime.spec.trailColorHex, 2.8, 0.3);
              spawnPixelParticles(
                en.x,
                en.y + 0.8,
                en.z,
                mountRuntime.spec.trait === 'blaze_gallop' ? vfxAtlas.emberPuff : vfxAtlas.koPuff,
                7,
                4.8,
                0.72,
                3.6,
                6.0,
              );
              sound.play('impact');
              if (prefsRef.current.showDamageNumbers) {
                sim.dmgPops.push({
                  id: sim.nextId++,
                  wx: en.x,
                  wy: en.y + 2.15,
                  wz: en.z,
                  text: ramRes.callout,
                  color: ramRes.color,
                  life: 0.9,
                });
              }
            }
          }

          if (now - lastAltSyncMsRef.current > 220) {
            lastAltSyncMsRef.current = now;
            const altMeters = activeGeoNow
              ? worldYToRealMeters3D(sim.py)
              : isPureRogueWilderness
                ? sim.py * 38
                : sim.py;
            setPlayerAltitudeM(Math.max(0, Math.round(altMeters)));
          }

          if (mLen > 0.08) {
            sim.facingAngle = Math.atan2(worldMx, worldMz);
            sim.walkDist += mLen * moveSpeed * dt;
          }

          // Camera-Relative 360° Directional Sprite Selection for Protagonist, Citizens & Trainers + Upright Y-Billboard Foreshortening!
          const camYawNow = camOrbitRef.current.yaw;
          const camPitchNow = camOrbitRef.current.pitch;
          const bbTiltX = -camPitchNow * BILLBOARD_PITCH_TILT;
          const camFwdX = -Math.sin(camYawNow);
          const camFwdZ = -Math.cos(camYawNow);
          const camRightX = Math.cos(camYawNow);
          const camRightZ = -Math.sin(camYawNow);
          windClock += dt;
          syncFloraBillboards(camYawNow, camPitchNow, windClock);
          if (geoHighwayStreamer) {
            geoHighwayStreamer.updateAround(sim.px, sim.pz);
            // Lazily mount neighboring real-world 3D cities when walking overland along an inter-city highway!
            if (Math.floor(sim.elapsed * 2) > Math.floor((sim.elapsed - dt) * 2)) {
              for (const gc of getProjectedGeoCities()) {
                if (mountedGeoCityIds.has(gc.city.id)) continue;
                if (Math.hypot(sim.px - gc.x, sim.pz - gc.z) < 3800) {
                  mountedGeoCityIds.add(gc.city.id);
                  const neighborId = `geo_city_${gc.city.id}_${Math.round(gc.x)}_${Math.round(gc.z)}`;
                  const neighborName = `${gc.city.name}市`.replace(/市市$/, '市');
                  const neighborSeed = hashCitySeed(gc.city.id);
                  activeTownLayoutSpecs.push({
                    id: neighborId,
                    name: neighborName,
                    x: gc.x,
                    z: gc.z,
                    seed: neighborSeed,
                    plazaRadius: 185,
                    plateauY: 1.65,
                    landmarkCityId: gc.city.id,
                  });
                  const existingFoundationsChanged=registerActiveTownRoadLayouts3D(activeTownLayoutSpecs);
                  refreshUrbanFlora();
                  syncUrbanAt(sim.px,sim.pz,true);
                  if(existingFoundationsChanged){
                    for(const town of proceduralTowns){town.disposeRoadKit?.();townsGroup.remove(town.group)}
                    proceduralTowns.length=0;
                    for(const spec of activeTownLayoutSpecs.slice(0,-1)){
                      const rebuilt=buildProceduralTown3D(spec.id,spec.x,spec.z,spec.seed,(x,z)=>getTerrainHeight3D(x,z),spec.name,spec.plazaRadius,spec.landmarkCityId);
                      proceduralTowns.push(rebuilt);townsGroup.add(rebuilt.group);
                    }
                  }else for(const town of proceduralTowns){const newBaseY=getTerrainHeight3D(town.centerX,town.centerZ);town.group.position.y=newBaseY;town.refreshRoadKit?.(newBaseY,sim.px,sim.pz)}
                  const neighborTown = buildProceduralTown3D(
                    neighborId,
                    gc.x,
                    gc.z,
                    neighborSeed,
                    (x, z) => getTerrainHeight3D(x, z),
                    neighborName,
                    185,
                    gc.city.id,
                  );
                  proceduralTowns.push(neighborTown);
                  townsGroup.add(neighborTown.group);
                  chunkState.x = 999999; // Refresh local terrain chunk normals & roadbed grading
                  geoHighwayStreamer.updateAround(sim.px, sim.pz, true);
                  syncUpperFloors();
                  syncAutoNavTargets();
                }
              }
            }
          }
          const { closestTownPoint, activeTownNow, activeInteriorNow, closestNode, inTownPeaceZone } = stepArenaTownAndWorldNodes3D({ activeTownIdRef, activeZone, applyLiveSolarAtmosphere, autoNavTargetsRef, bbTiltX, camFwdX, camFwdZ, camRightX, camRightZ, camYawNow, damageEnemy3D, dt, executeInteractActionRef, groundY, heroFrames, interactionDismissalsRef, interactOptionIdxRef, lastEnteredInteriorIdRef, liveWeatherRef, mLen, metaBonusesRef, metaRef, mountRuntime, mountShadow, mountSprite, mountSpriteMat, now, npcSocialTimerRef, onHealParty, onUpdateMeta, persistState, playerShadow, playerSprite, playerSpriteMat, prefsRef, proceduralTowns, safeZoneMeshes, scene, setActiveBusStopModal, setAskQuickNavOpen, setInRunTownShopOpen, setWorldMapOpen, showBanner, sim, spawnGroundDecalWave, spawnPixelParticles, spawnShockwaveTorus3D, spawnSkillProjectile3D, startStreetDuelRef, sun, surfingNow, syncSafeZones3D, teleportIntraCityBusRef, triggerBattleActionRef, triggerInteractRef, updateWorldAround, vfxAtlas, windClock, worldBubblesRef, worldInteractNodes });
          if (activeInteriorNow && rideModeRef.current !== 'walk') {
            rideModeRef.current = 'walk';
            setRideMode('walk');
            setActiveMountLabel('');
          }

          // Mount & Flight Stamina Tick (drains over time while mounted; hitting 0 slows mount speed instead of force-dismounting! Debug 'infiniteStamina' locks full!)
          {
            const targetMaxStam = computeMaxMountStamina3D(metaBonusesRef.current.maxStaminaBonus);
            if ((sim.maxStamina ?? 0) !== targetMaxStam) {
              const prevMax = sim.maxStamina ?? targetMaxStam;
              sim.maxStamina = targetMaxStam;
              sim.stamina = Math.min(targetMaxStam, (sim.stamina ?? targetMaxStam) + Math.max(0, targetMaxStam - prevMax));
            }
            const stamOut = stepMountStamina3D({
              stamina: sim.stamina ?? targetMaxStam,
              maxStamina: targetMaxStam,
              rideMode: curRide,
              isSurfing: surfingNow,
              isMoving: mLen > 0.08,
              isSprinting: ks.has('shift'),
              altitudeAboveGround: Math.max(0, sim.py - groundY),
              inSafeArea: Boolean(activeZone || inTownPeaceZone),
              infiniteStamina: infiniteStaminaOn || (freeFlightOn && isFlyingNow),
              dt,
            });
            sim.stamina = stamOut.stamina;
            sim.staminaExhaustedTimer = stamOut.isFatigued ? 1 : 0;
            if (stamOut.exhaustedNow && (curRide !== 'walk' || surfingNow)) {
              if (curRide === 'jet') {
                rideModeRef.current = 'fly';
                setRideMode('fly');
              }
              sound.play('error');
              showBanner(
                '😮‍💨 坐骑体力耗尽，速度大幅降低！（徒步休整或进入城镇安全区可恢复体力，调试面板可开【无限体力】）',
                3200,
              );
            }
          }
          // Dynamic Zone & Walk-In Building BGM Switching (Town Day/Night, Wilderness, Pokémon Center, Poké Mart, Restaurant, Hotel, House, Boss/Duel!)
          {
            let desiredBgm: BgmTrackId = 'adventure';
            if (inRunTownShopOpenRef.current || shopOpenRef.current) {
              desiredBgm = 'poke_mart';
            } else if (
              sim.enemies.some((e) => !e.knockedOut && e.hp > 0 && (e.isBoss || e.isStreetDuel || (e.isTrainer && e.trainerBattleActive)))
            ) {
              desiredBgm = 'battle';
            } else if (activeInteriorNow) {
              switch (activeInteriorNow.kind) {
                case 'pokemon_center':
                  desiredBgm = 'pokemon_center';
                  break;
                case 'poke_mart':
                  desiredBgm = 'poke_mart';
                  break;
                case 'restaurant':
                  desiredBgm = 'restaurant';
                  break;
                case 'hotel':
                  desiredBgm = 'hotel';
                  break;
                case 'house':
                default:
                  desiredBgm = 'house';
                  break;
              }
            } else if (activeTownNow || inTownPeaceZone) {
              desiredBgm = solarInfoRef.current.lampGlow > 0.45 ? 'town_night' : 'town';
            } else {
              desiredBgm = 'adventure';
            }
            if (desiredBgm !== activeBgmTrackRef.current) {
              activeBgmTrackRef.current = desiredBgm;
              const playlistLen = getRegionalBgmPlaylist(desiredBgm).length;
              const citySeedIdx =
                activeTownNow && (desiredBgm === 'town' || desiredBgm === 'town_night')
                  ? hashCitySeed(activeTownNow.id) % Math.max(1, playlistLen)
                  : undefined;
              sound.setTrack(desiredBgm, citySeedIdx);
              setActiveBgmTrack(desiredBgm);
            }
            const isIndoorNow = Boolean(activeInteriorNow);
            if (isIndoorNow !== activeInteriorAudioRef.current) {
              activeInteriorAudioRef.current = isIndoorNow;
              sound.setWeatherAmbience(liveWeatherRef.current.kind, {
                indoor: isIndoorNow,
                isNight: solarInfoRef.current.lampGlow > 0.45,
                dayPhase: solarInfoRef.current.phase,
                intensity: liveWeatherRef.current.intensity,
                season: liveGeoSeasonRef.current.season,
                climateZone: liveGeoSeasonRef.current.climateZone,
                seasonManual: (prefsRef.current.worldSeasonMode ?? 'auto') !== 'auto',
                tempC: liveWeatherRef.current.tempC,
              });
            }
          }
          if ((sim.hitstopCooldown ?? 0) > 0) {
            sim.hitstopCooldown = Math.max(0, (sim.hitstopCooldown ?? 0) - dt);
          }
          let combatDt = dt;
          if ((sim.hitstopTimer ?? 0) > 0) {
            sim.hitstopTimer = Math.max(0, (sim.hitstopTimer ?? 0) - dt);
            combatDt = dt * 0.16;
          }
          stepArenaCombatSimulation3D({ activeInteriorNow, activeTownNow, activeZone, addFollowerToRun, adventureStyleRef, bbTiltX, buildLevelChoices, buildResultSummary, camFwdX, camFwdZ, camRightX, camRightZ, camYawNow, camera, damageEnemy3D, damageFollower3D, detonateTacticalHazard3D, diffMeta, difficultyId, dt: combatDt, endedRef, fireSkill, gameMode, groundY, inTownPeaceZone, isFlyingNow, isInsideAnyTownPlaza, liveOverlandCityRef, liveWeatherRef, mLen, maxFollowersRef, metaBonusesRef, metaRef, nearbyZones, onCaptureBoss, onHealParty, onSkillWorldImpact, onUpdateMeta, pausedRef, pet, pickTargetForFollower, prefsRef, regionMeta, scene, selectedBiome, setCaptureCutscene, setLevelChoices, setResultSummary, shakeRef, showBanner, sim, solarInfoRef, spawnAuraColumn3D, spawnCritStar3D, spawnDrainOrbs3D, spawnEnemy3D, spawnGlowFlash, spawnGroundDecalWave, spawnGroundPillar3D, spawnHazardPool3D, spawnIceCage3D, spawnLightningBolt3D, spawnPixelParticles, spawnShieldDome3D, spawnShockwaveTorus3D, spawnSkillProjectile3D, spawnSkyMeteor3D, spawnSlashArc3D, spawnSpriteBurst, spawnStatusRing3D, spawnSupportLink3D, spawnTelegraphRing3D, spawnTrainerSummonBall3D, spawnVfxLight3D, spawnVortex3D, tacticsRef, tickVfxLights3D, vfxAtlas });
          // Keep grounded followers & grounded wild Pokémon cleanly colliding around intact tree trunks & voxel boulders!
          if (!activeInteriorNow) {
            const tmpCol = { x: 0, z: 0 };
            for (let fi = 0; fi < sim.followers.length; fi++) {
              const fl = sim.followers[fi];
              if (fl.fainted || isFlyingNow) continue;
              tmpCol.x = fl.x;
              tmpCol.z = fl.z;
              let hitCol = false;
              for (let pass = 0; pass < 2; pass++) {
                if (resolveWorldFloraCollisions(tmpCol, 0.58, fl.y)) hitCol = true;
                if (terrainTunnels.resolveTunnelWallCollisions(tmpCol, 0.52, fl.y)) hitCol = true;
              }
              if (hitCol) {
                fl.x = tmpCol.x;
                fl.z = tmpCol.z;
                if (fl.sprite) {
                  fl.sprite.position.x = fl.x;
                  fl.sprite.position.z = fl.z;
                }
              }
            }
            for (let ei = 0; ei < sim.enemies.length; ei++) {
              const en = sim.enemies[ei];
              if (en.hp <= 0) continue;
              tmpCol.x = en.x;
              tmpCol.z = en.z;
              const enColR = Math.min(1.05, Math.max(0.56, en.radius * 0.78));
              const hitFlora = !en.isBoss && resolveWorldFloraCollisions(tmpCol, enColR, en.y);
              const hitSpire = skillConstructs.resolveCollisions(tmpCol, enColR, en.y, {
                damageOnBump: en.isBoss ? 48 : 14,
                impactSpeed: Math.hypot(en.kbVx ?? 0, en.kbVz ?? 0),
              }).hit;
              if (hitFlora || hitSpire) {
                en.x = tmpCol.x;
                en.z = tmpCol.z;
                if (en.sprite) {
                  en.sprite.position.x = en.x;
                  en.sprite.position.z = en.z;
                }
              }
            }
          }
          // Unified Physical 3D Camera Rig (Spring-Arm Wall Zoom-In + Under-Viaduct Ducking + 1F/2F Room Zoom — ZERO Wall Piercing!)
          const occludeTown =
            activeTownNow ??
            proceduralTowns.find(
              (t) => Math.hypot(sim.px - t.centerX, sim.pz - t.centerZ) < Math.max(t.safeRadius + 60, 2100),
            ) ??
            null;
          const shakeAmp =
            prefsRef.current.screenShake && shakeRef.current > 0
              ? shakeRef.current * (prefsRef.current.shakeIntensity / 100) * 0.55
              : 0;
          updatePhysicalCameraRig3D({
            camera,
            pivot: camPivotRef.current,
            orbit: camOrbitRef.current,
            smooth: camSmoothRef.current,
            mode: camFollowModeRef.current,
            px: sim.px,
            py: sim.py,
            pz: sim.pz,
            worldMx,
            worldMz,
            mLen,
            mzInput: mz,
            isDragging: camDragRef.current.active,
            pointerLocked,
            autoNavActive: Boolean(autoNavRef.current),
            occludeTown,
            activeInterior: activeInteriorNow,
            shakeAmp,
            dt,
          });
          horizonBackdrop.position.set(camPivotRef.current.x, 0, camPivotRef.current.z);
          if (horizonBackdrop.userData?.skyUniforms?.uTime) {
            horizonBackdrop.userData.skyUniforms.uTime.value = now * 0.001;
          }

          stepArenaHudProjection3D({ activeInteriorNow, activeTownNow, activeWorldRun, activeZone, autoNavTargetsRef, camOrbitRef, camera, closestNode, closestTownPoint, comboRef, dt, externalPausedRef, fpsSmooth, gameMode, handleFastTravelCity, interactActionCountRef, interactOptionIdxRef, latestMapSnapshotRef, liveOverlandCityRef, metaBonusesRef, nearbyKoIdRef, nearestDist, nearestZone, occludeTown, onSyncWorldMapData, onUpdateMeta, overlandCityIdRef, pet, phase, prefsRef, projVec, regionMeta, returnToHubCityRef, scene, selectedBiome, setAskQuickNavOpen, setEdgeIndicators, setFloatingTags, setHud, setInteractOptionIdx, setLiveOverlandCity, setMapSnapshot, setNearbyInteract, setNearbyKoTarget, setProjectedBubbles, setWorldMapOpen, showBanner, sim, startAutoNavRef, teleportDirectRef, terrainMat, worldBubblesRef });
        } else if (sim.activeCaptures.length > 0 && !externalPausedRef.current && !endedRef.current) {
          stepArenaCaptureCinema3D({ addFollowerToRun, buildResultSummary, camera, captureFinishRef, damageEnemy3D, diffMeta, dt, endedRef, gameMode, horizonBackdrop, maxFollowersRef, now, onCaptureBoss, onShowCaptureInHandheld, pausedRef, pet, prefsRef, regionMeta, save, scene, setCaptureCutscene, setResultSummary, sim, spawnAuraColumn3D, spawnGlowFlash, spawnGroundDecalWave, spawnPixelParticles, spawnShockwaveTorus3D, spawnVfxLight3D, syncFloraBillboards, tickVfxLights3D, vfxAtlas, waterMat });
        }
        const activeWeatherOverride =
          sim.battleWeatherOverride && sim.battleWeatherOverride.timer > 0
            ? sim.battleWeatherOverride
            : null;
        weatherVisuals3D.update({
          dt,
          kind: activeWeatherOverride ? activeWeatherOverride.kind : liveWeatherRef.current.kind,
          intensity: activeWeatherOverride ? activeWeatherOverride.intensity : liveWeatherRef.current.intensity,
          centerX: sim.px,
          centerY: sim.py,
          centerZ: sim.pz,
          camFwdX: -Math.sin(camOrbitRef.current.yaw),
          camFwdZ: -Math.cos(camOrbitRef.current.yaw),
          isIndoor: activeInteriorAudioRef.current,
          reduceFlashes: Boolean(prefsRef.current.reduceFlashes),
          sun,
          hemi,
          scene,
          onLightningStrike: (isNear) => sound.triggerStormThunder(isNear),
        });
        // Step Unified Physical Particle Field (Real Terrain Bounce, Crater Rolling, Force Fields, Elemental Emergence & Enemy Hits!)
        if (!pausedRef.current && !externalPausedRef.current) {
          const liveEnemiesForParticles: ParticleEnemyTarget[] = [];
          for (let ei = 0; ei < sim.enemies.length; ei++) {
            const en = sim.enemies[ei];
            if (isCombatTargetableEnemy3D(en)) {
              liveEnemiesForParticles.push({ id: en.id, x: en.x, y: en.y, z: en.z, radius: en.radius });
            }
          }
          const psDens =
            prefsRef.current.pixelStyle?.splatVfxDensity ??
            (prefsRef.current.graphicsQuality === 'low' ? 'low' : 'medium');
          // Flush pending skill world impacts BEFORE particles.tick() so ejecta & force fields render immediately on impact frame!
          for (let wi = pendingSkillWorldImpacts.length - 1; wi >= 0; wi--) {
            const item = pendingSkillWorldImpacts[wi];
            item.remainSec -= dt;
            if (item.remainSec <= 0) {
              pendingSkillWorldImpacts.splice(wi, 1);
              item.run();
            }
          }
          const pRes = physicalParticles.tick({
            dt,
            density: psDens,
            windX: Math.cos(now * 0.0004) * smoothWindSway * 1.4,
            windZ: Math.sin(now * 0.00033) * smoothWindSway * 1.4,
            getHeight: getTerrainHeight3D,
            enemies: liveEnemiesForParticles,
            lightGain: Math.max(0.55, Math.min(1.15, 0.62 + 0.42 * smoothGroundLight)),
          });
          physicalSkillVfx.tick(dt, camera);
          syncTerrainSkillLights3D(terrainMat, physicalSkillVfx.getActiveSkillLights());
          skillConstructs.tick(dt, (wx, wz) => getWalkableSurfaceHeight3D(wx, wz), liveWeatherRef.current.tempC);
          skillAtmosphere.tick(dt, now * 0.001, { x: sim.px, y: sim.py, z: sim.pz });
          terrainTunnels.tick(dt, now * 0.001, { x: sim.px, y: sim.py, z: sim.pz }, smoothGroundLight, camera.position);
          const pPos = { x: sim.px, z: sim.pz };
          if (terrainTunnels.resolveTunnelWallCollisions(pPos, 0.56, sim.py)) {
            sim.px = pPos.x;
            sim.pz = pPos.z;
          }
          const skillVfxShake = physicalSkillVfx.consumeCameraShake();
          const skillVfxFov = physicalSkillVfx.consumeCameraFovPunch();
          physicalSkillVfx.consumeCameraPose();
          const tunnelShakeFx = terrainTunnels.getActiveDeformationShake();
          const combinedShake = Math.max(skillVfxShake * 0.45, tunnelShakeFx.shake * 0.65);
          if (combinedShake > 0) {
            shakeRef.current = Math.max(shakeRef.current, combinedShake);
          }
          const combinedFov =
            Math.abs(tunnelShakeFx.fovPunch) >= Math.abs(skillVfxFov)
              ? tunnelShakeFx.fovPunch
              : skillVfxFov;
          if (Math.abs(combinedFov) > 0.04) {
            if (Math.abs(combinedFov * 2.2) > Math.abs(fovPunchRef.current)) {
              fovPunchRef.current = combinedFov * 2.2;
            }
          }

          // Apply Twister suction pull & Hurricane downwind push directly to combat enemies!
          if (pRes.actorImpulses.length > 0) {
            for (let ai = 0; ai < pRes.actorImpulses.length; ai++) {
              const imp = pRes.actorImpulses[ai];
              const en = sim.enemies.find((e) => e.id === imp.enemyId);
              if (en && isCombatTargetableEnemy3D(en)) {
                const resist = en.isBoss ? 0.25 : 1.0;
                en.x += imp.dx * resist;
                en.z += imp.dz * resist;
                en.y = Math.max(WATER_LEVEL_3D + 0.08, getWalkableSurfaceHeight3D(en.x, en.z, en.y));
              }
            }
          }

          if (pRes.hits.length > 0) {
            for (let hi = 0; hi < pRes.hits.length; hi++) {
              const h = pRes.hits[hi];
              const en = sim.enemies.find((e) => e.id === h.enemyId);
              if (en && isCombatTargetableEnemy3D(en)) {
                const hitCol =
                  h.kind === PARTICLE_KIND.FIRE
                    ? '#ff7a33'
                    : h.kind === PARTICLE_KIND.ICE
                      ? '#7ce8ff'
                      : h.kind === PARTICLE_KIND.ELECTRIC
                        ? '#ffe066'
                        : h.kind === PARTICLE_KIND.WATER
                          ? '#4dabf7'
                          : '#e8d4b0';
                damageEnemy3D(en, h.damage, hitCol, h.ownerFollowerId, {
                  isPhysical: h.kind === PARTICLE_KIND.ROCK || h.kind === PARTICLE_KIND.EARTH,
                  kbDirX: h.vx,
                  kbDirZ: h.vz,
                });
              }
            }
          }

          if (reactionBannerCd > 0) reactionBannerCd = Math.max(0, reactionBannerCd - dt);
          if (pRes.reactions.length > 0) {
            const firstR = pRes.reactions[0];
            for (let ri = 0; ri < Math.min(2, pRes.reactions.length); ri++) {
              const rx = pRes.reactions[ri];
              const aoERad = rx.kind === 'fire_tornado' ? 5.2 : 3.8;
              const rxCol =
                rx.kind === 'fire_tornado'
                  ? '#ff6b24'
                  : rx.kind === 'steam_burst'
                    ? '#e2f0ff'
                    : rx.kind === 'flash_freeze'
                      ? '#72e6ff'
                      : '#ffe438';
              for (const en of sim.enemies) {
                if (isCombatTargetableEnemy3D(en) && Math.hypot(en.x - rx.x, en.z - rx.z) <= aoERad) {
                  damageEnemy3D(en, Math.max(6, Math.round(rx.power)), rxCol);
                }
              }
            }
            if (reactionBannerCd <= 0) {
              reactionBannerCd = 4.5;
              const msg =
                firstR.kind === 'fire_tornado'
                  ? '🌪️🔥 物理元素涌现：龙卷风卷起火焰形成【火龙卷】！'
                  : firstR.kind === 'steam_burst'
                    ? '💨 水火粒子碰撞触发【高温蒸汽爆裂】！'
                    : firstR.kind === 'flash_freeze'
                      ? '❄️ 冰霜粒子瞬间冻结水滴形成【急冻冰晶】！'
                      : '⚡ 雷电沿湿地水粒子触发【感电连锁】！';
              showBanner(msg, 2200);
            }
          }

          // Natural Weather & Time Recovery + Real 3D Snow/Water Accumulation + Live Burning Trees!
          const recMode = prefsRef.current.worldDestructionRecovery ?? 'normal';
          const liveDestructWeather = getLiveDestructionWeather();
          if (Math.hypot(sim.px - accumCenterX, sim.pz - accumCenterZ) > 34) {
            accumCenterX = Math.round(sim.px / 8) * 8;
            accumCenterZ = Math.round(sim.pz / 8) * 8;
            surfaceAccumulation.setCenter(accumCenterX, accumCenterZ);
          }
          const recRes = worldDestruction.tickRecovery(dt, liveDestructWeather, recMode);
          if (recRes.activeDeformationShake > 0.04) {
            shakeRef.current = Math.max(shakeRef.current, recRes.activeDeformationShake * 0.55);
          }
          surfaceAccumulation.tick(dt, now * 0.001, liveDestructWeather, recMode);
          const voxelHealed = terrainTunnels.tickRecovery(dt, liveDestructWeather, recMode);
          if (voxelHealed) {
            clearTerrainHeightCache3D();
            pixelStyleRuntime.invalidateTerrainCache();
          }
          if (recRes.terrainChanged) {
            clearTerrainHeightCache3D();
            refreshTerrainVerticesLocal(recRes.changedBounds);
            terrainTunnels.refreshChunksInBounds(recRes.changedBounds);
            surfaceAccumulation.syncToTerrain(recRes.changedBounds);
            if (!recRes.changedBounds || recRes.animationSettled) {
              pixelStyleRuntime.invalidateTerrainCache();
            }
          }
          if (recRes.propsChanged.length > 0) {
            for (let pi = 0; pi < recRes.propsChanged.length; pi++) {
              syncDestructiblePropVisual(recRes.propsChanged[pi]);
            }
            pixelStyleRuntime.invalidateFoliageCache();
          }
          if (recRes.burningProps.length > 0) {
            burningEmitAcc += dt;
            if (burningEmitAcc >= 0.22) {
              burningEmitAcc = 0;
              for (let bi = 0; bi < Math.min(4, recRes.burningProps.length); bi++) {
                const bp = recRes.burningProps[bi];
                const by = getTerrainHeight3D(bp.x, bp.z);
                physicalParticles.spawnBurst({
                  x: bp.x,
                  y: by + 1.8,
                  z: bp.z,
                  kind: PARTICLE_KIND.FIRE,
                  count: 4,
                  speedMin: 0.6,
                  speedMax: 2.0,
                  upBias: 3.4,
                  lifeMin: 0.7,
                  lifeMax: 1.4,
                  palette: [0xff4d1a, 0xff922b, 0xffd43b],
                });
              }
            }
          }
          if (worldDestruction.dirtyForSave && destructionWorldScope === 'overland') {
            destructionSaveAcc += dt;
            if (destructionSaveAcc >= 2.5) {
              destructionSaveAcc = 0;
              worldDestruction.dirtyForSave = false;
              void saveWorldDestructionForSlot(destructionSlotId, worldDestruction.exportSnapshot());
            }
          }
        }

        maybeRefreshShadowMap(now, sim.px, sim.pz, 33);
        renderStyledSceneFrame();
        mark3DFramePainted();
      }
      rafId = window.requestAnimationFrame(animate);
    };

    rafId = window.requestAnimationFrame(animate);
    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      unsubGeoDem();
      clearNightReactiveHooks();
      pixelStyleRuntime.dispose();
      pixelSplatVfx.dispose();
      pendingSkillWorldImpacts.length = 0;
      physicalSkillVfx.dispose();
      skillConstructs.dispose();
      skillAtmosphere.dispose();
      terrainTunnels.dispose();
      surfaceAccumulation.dispose();
      physicalParticles.dispose();
      if (worldDestruction.dirtyForSave && destructionWorldScope === 'overland') {
        void saveWorldDestructionForSlot(destructionSlotId, worldDestruction.exportSnapshot());
      }
      worldDestruction.dispose();
      clearTerrainHeightCache3D();
      canvas.removeEventListener('webglcontextlost', onWebglContextLost);
      canvas.removeEventListener('webglcontextrestored', onWebglContextRestored);
      window.removeEventListener('poke-pocket:reset-world-destruction', onResetWorldDestruction);
      weatherVisuals3D.dispose();
      geoHighwayStreamer?.dispose();
      setWalkableBuildingFloorZones3D([]);
      unregisterRenderedTerrain();
      unregisterRoadTerrainGrid();
      window.removeEventListener('resize', onResize);
      canvasResizeObserver?.disconnect();

      // Explicitly release ALL per-mount GPU VBOs, InstancedMesh instanceMatrix buffers,
      // RoadKit chunk geometries, merged building batches & shadow map FBOs so repeated
      // phase transitions or Vite HMR hot-reloads NEVER leak VRAM or degrade FPS!
      for (const town of proceduralTowns) {
        town.disposeRoadKit?.();
      }
      sun.shadow.dispose();
      terrainGeo.dispose();
      midTerrainGeo.dispose();
      farTerrainGeo.dispose();
      terrainMat.dispose();
      waterPlaneGeo.dispose();
      farWaterGeo.dispose();
      waterMat.dispose();
      lilyGeo.dispose();
      autoNavLineGeo.dispose();
      autoNavLineMat.dispose();
      disposeOrganicAreaField3D(surfRingMesh);
      scene.traverse((obj) => {
        if (obj instanceof THREE.InstancedMesh) {
          obj.dispose();
        }
        if (obj instanceof THREE.Mesh && obj.geometry?.userData?.ownedByScene) {
          obj.geometry.dispose();
        }
      });
      horizonBackdrop.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material?.dispose();
        }
      });
      scene.clear();
      renderer.renderLists.dispose();

      // If React unmounted the DOM <canvas> (e.g. full Vite HMR remount or route exit),
      // immediately destroy the WebGLRenderer & force WebGL2 context loss so zero GPU contexts accumulate!
      queueMicrotask(() => {
        if (!canvas.isConnected && rendererRegistry.get(canvas) === renderer) {
          renderer.dispose();
          renderer.forceContextLoss();
          rendererRegistry.delete(canvas);
        }
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, selectedBiome, gameMode, difficultyId, runNonce]);

  const flushLiveWorldCheckpointNow = () => {
    const curSim = simRef.current;
    if (!curSim || endedRef.current || curSim.hp <= 0) return;
    if (adventureStyleRef.current !== 'care_world') return;
    const curOrg = getActiveGeoTerrainOrigin();
    const curGeo = worldToGeo(curSim.px, curSim.pz);
    saveWorldCheckpoint({
      mode: curOrg ? 'geo' : 'procedural',
      cityId: curOrg?.startCityId ?? 'shanghai',
      cityName: curOrg?.startCityName,
      lat: curGeo?.lat,
      lng: curGeo?.lng,
      x: curSim.px,
      z: curSim.pz,
      facingAngle: curSim.facingAngle,
      updatedAt: Date.now(),
    });
  };

  useEffect(() => {
    const isCarePlaying = phase === 'playing' && adventureStyle === 'care_world';
    setActiveCareSessionFlag(isCarePlaying);
    if (!isCarePlaying) return;
    const onUnload = () => flushLiveWorldCheckpointNow();
    window.addEventListener('beforeunload', onUnload);
    window.addEventListener('pagehide', onUnload);
    return () => {
      flushLiveWorldCheckpointNow();
      window.removeEventListener('beforeunload', onUnload);
      window.removeEventListener('pagehide', onUnload);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, adventureStyle]);

  useEffect(() => {
    if (phase !== 'playing') {
      if (HUB_USE_LIVE_CITY_MAP) {
        setRogueWildernessSeed3D(null);
        if (getActiveGeoTerrainOrigin() === null) {
          setActiveGeoTerrainOrigin(DEFAULT_GEO_ORIGIN);
        }
      } else {
        setActiveGeoTerrainOrigin(null);
        setRogueWildernessSeed3D(hubWildernessSeed);
        setSelectedBiome('verdant_forest');
      }
      setLiveOverlandCity(null);
      liveOverlandCityRef.current = null;
      overlandCityIdRef.current = null;
      passiveLevelsRef.current = {};
      activeAwakeningPactsRef.current = new Set();
    }
  }, [phase]);

  // 1) Debug/Local-only Entry「开始冒险」: Real-Earth City Care & Open Exploration Mode (大世界冒险)
  const handleLaunchRun = () => {
    if (!canAccessOpenWorldAdventure()) {
      sound.play('error');
      showBanner('🚧 大世界冒险暂未对外开放，仅限调试模式或本地调试进入！', 3000);
      return;
    }
    setRogueWildernessSeed3D(null);
    setAdventureStyle('care_world');
    adventureStyleRef.current = 'care_world';
    setWorldMapOpen(false);
    const savedCp = loadWorldCheckpoint();
    const wt = meta.worldTour ?? DEFAULT_WORLD_TOUR_STATE;
    const activeId = (savedCp?.mode === 'geo' && savedCp.cityId) || wt.currentCityId || 'shanghai';
    const city = WORLD_CITIES.find((c) => c.id === activeId) ?? WORLD_CITIES.find((c) => c.id === 'shanghai') ?? WORLD_CITIES[0];
    handleLaunchWorldRun(
      {
        cityId: city.id,
        cityName: `${city.name}市`.replace(/市市$/, '市'),
        gymName: city.gymName,
        gymBadgeName: city.gymBadgeName,
        biome: city.biome,
        wildPool: city.wildPool,
        bossSpecies: city.gymBossSpecies,
        bossName: city.gymBossTitle,
        bossTrainerKey: city.gymTrainerKey,
        bossTrainerName: city.gymLeaderName,
        regionalSkinId: city.regionalSkinId,
        rewardCoins: city.rewardCoins,
        originLat: city.lat,
        originLng: city.lng,
        isGymChallenge: false,
        isHomeTurf: true,
        hotelTier: wt.stayHotelTier ?? null,
      },
      false,
    );
  };

  // Show resume toast once if initial mount auto-resumed into Playing
  const didAutoResumeRef = useRef(false);
  useEffect(() => {
    if (didAutoResumeRef.current) return;
    didAutoResumeRef.current = true;
    if (initialAutoResumePayload) {
      const cp = loadWorldCheckpoint();
      if (cp?.lat !== undefined && cp?.lng !== undefined) {
        showBanner(
          `📍 已继续回到上次探索位置（${cp.lat.toFixed(2)}°N, ${cp.lng.toFixed(2)}°E）！`,
          3600,
        );
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 2) Secondary Entry「随机冒险模式」: Pure Random Procedural Wilderness Biome & Vampire-Survivors Roguelike Mode (ZERO real-world cities/roads!)
  const handleLaunchRandomRogueRun = (explicitBiome?: BiomeId) => {
    sound.play('confirm');
    setWorldMapOpen(false);
    const otherRegions = MAP_REGIONS.filter((r) => r.id !== selectedBiome);
    const pool = otherRegions.length > 0 ? otherRegions : MAP_REGIONS;
    const pickedRegion = explicitBiome
      ? MAP_REGIONS.find((r) => r.id === explicitBiome) ?? MAP_REGIONS[0]
      : pool[Math.floor(Math.random() * pool.length)];
    runWithPokeballShutter(`拨开齐腰深的草丛，深入随机秘境「${pickedRegion.name}」…`, () => {
      setAdventureStyle('vampire_rogue');
      adventureStyleRef.current = 'vampire_rogue';
      setActiveGeoTerrainOrigin(null);
      setRogueWildernessSeed3D({
        ox: Math.round((Math.random() - 0.5) * 60000),
        oz: Math.round((Math.random() - 0.5) * 60000),
        preferredBiome: pickedRegion.id,
      });
      setActiveWorldRun(null);
      setLiveOverlandCity(null);
      liveOverlandCityRef.current = null;
      overlandCityIdRef.current = null;
      setSelectedBiome(pickedRegion.id);
      setGameMode('endless');
      pausedRef.current = false;
      endedRef.current = false;
      setRunNonce((n) => n + 1);
      setPhase('playing');
      showBanner(
        `🎲 随机秘境 · 已降临全新【${pickedRegion.name}】！迎战潮水般涌来的宝可梦群，拾取经验结晶升级进化！`,
        4200,
      );
    });
  };

  const handleLaunchWorldRun = (payload: WorldLaunchPayload, resetCheckpointToCity = false) => {
    if (!canAccessOpenWorldAdventure()) {
      sound.play('error');
      showBanner('🚧 大世界冒险暂未对外开放，仅限调试模式或本地调试进入！', 3000);
      return;
    }
    sound.play('confirm');
    setWorldMapOpen(false);
    const shutterTitle = payload.isGymChallenge
      ? `馆主已在场内等候，步入「${payload.gymName}」…`
      : `列车缓缓进站，即将抵达「${payload.cityName}」…`;
    runWithPokeballShutter(shutterTitle, () => {
      setRogueWildernessSeed3D(null);
      if (resetCheckpointToCity || payload.isGymChallenge) {
        clearWorldCheckpoint();
      }
      const resumedCp = !resetCheckpointToCity && !payload.isGymChallenge ? loadWorldCheckpoint() : null;
      const nextStyle = payload.isGymChallenge ? 'vampire_rogue' : 'care_world';
      setAdventureStyle(nextStyle);
      adventureStyleRef.current = nextStyle;
      setActiveGeoTerrainOrigin({
        originLat: payload.originLat,
        originLng: payload.originLng,
        startCityId: payload.cityId,
        startCityName: payload.cityName,
        unitsPerKm: GEO_UNITS_PER_KM,
      });
      setActiveWorldRun(payload);
      setLiveOverlandCity(null);
      liveOverlandCityRef.current = null;
      overlandCityIdRef.current = payload.cityId;
      setSelectedBiome(payload.biome);
      setGameMode('story');
      pausedRef.current = false;
      endedRef.current = false;
      setRunNonce((n) => n + 1);
      setPhase('playing');
      const buffNote =
        payload.hotelTier === 'grand'
          ? ' · 五星增益生效'
          : payload.isHomeTurf
            ? ' · 主场共鸣生效'
            : '';
      showBanner(
        payload.isGymChallenge
          ? `✈ ${payload.cityName} · 挑战「${payload.gymName}」：击败 ${payload.bossName} 赢取 ${payload.gymBadgeName}！${buffNote}`
          : resumedCp?.lat !== undefined && resumedCp?.lng !== undefined
            ? `📍 已继续回到上次探索位置（${resumedCp.lat.toFixed(2)}°N, ${resumedCp.lng.toFixed(2)}°E）！${buffNote}`
            : `🌍 ${payload.cityName} 真实地形已加载：可沿主干道与丘陵探索，甚至徒步跨越邻城！${buffNote}`,
        4200,
      );
    });
  };

  fastTravelCityRef.current = (cityId: string) => {
    const city = WORLD_CITIES.find((c) => c.id === cityId);
    if (!city) return;
    clearWorldCheckpoint();
    const wt = meta.worldTour ?? DEFAULT_WORLD_TOUR_STATE;
    onUpdateMeta?.((prev) => {
      const prevTour = prev.worldTour ?? DEFAULT_WORLD_TOUR_STATE;
      const visited = prevTour.visitedCities.includes(city.id)
        ? prevTour.visitedCities
        : [...prevTour.visitedCities, city.id];
      return {
        ...prev,
        worldTour: {
          ...prevTour,
          currentCityId: city.id,
          visitedCities: visited,
        },
      };
    });
    handleLaunchWorldRun(
      {
        cityId: city.id,
        cityName: `${city.name}市`.replace(/市市$/, '市'),
        gymName: city.gymName,
        gymBadgeName: city.gymBadgeName,
        biome: city.biome,
        wildPool: city.wildPool,
        bossSpecies: city.gymBossSpecies,
        bossName: city.gymBossTitle,
        bossTrainerKey: city.gymTrainerKey,
        bossTrainerName: city.gymLeaderName,
        regionalSkinId: city.regionalSkinId,
        rewardCoins: city.rewardCoins,
        originLat: city.lat,
        originLng: city.lng,
        isGymChallenge: false,
        isHomeTurf: false,
        hotelTier: wt.stayHotelTier ?? null,
      },
      true,
    );
  };

  const handleChooseUpgrade = (choice: LevelChoice) => {
    const sim = simRef.current;
    if (!sim) return;
    sound.play('confirm');
    if (choice.kind === 'learn_skill' && choice.followerId && choice.skillId) {
      const f = sim.followers.find((x) => x.id === choice.followerId);
      if (f && !(f.unlockedSkills ?? f.skills).includes(choice.skillId)) {
        const prevMaxHp = f.maxHp;
        f.level += 1;
        f.maxHp = computeFollowerMaxHp3D(sim.maxHp, f.role, f.level, f.stage);
        const hpGain = Math.max(12, f.maxHp - prevMaxHp + Math.round(f.maxHp * 0.14));
        if (f.fainted) {
          f.reviveTimer = Math.max(0.5, f.reviveTimer - 4.0);
        } else {
          f.hp = Math.min(f.maxHp, f.hp + hpGain);
        }
        f.unlockedSkills = [...(f.unlockedSkills ?? f.skills), choice.skillId];
        f.skillUpgrades[choice.skillId] = createInitialSkillUpgradeState();
        const learned = SURVIVOR_SKILLS[choice.skillId];
        if (f.skills.length < MAX_FOLLOWER_SKILLS) {
          f.skills = [...f.skills, choice.skillId];
          f.cds.push(0.2);
          if (learned) {
            showBanner(
              `✨ ${f.name} 领悟第 ${f.skills.length} 个新招式【${learned.name}】（${learned.typeLabel}）！`,
              3400,
            );
          }
        } else if (learned) {
          showBanner(
            `✨ ${f.name} 领悟【${learned.name}】并收入本局招式库（可在掌机战术面板自由替换）！`,
            3600,
          );
        }
        syncFollowersView();
      }
    } else if (choice.kind === 'upgrade_skill' && choice.followerId && choice.skillId && choice.upgradeAspect) {
      const f = sim.followers.find((x) => x.id === choice.followerId);
      if (f) {
        const prevMaxHp = f.maxHp;
        f.level += 1;
        f.maxHp = computeFollowerMaxHp3D(sim.maxHp, f.role, f.level, f.stage);
        const hpGain = Math.max(10, f.maxHp - prevMaxHp + Math.round(f.maxHp * 0.12));
        if (f.fainted) {
          f.reviveTimer = Math.max(0.5, f.reviveTimer - 3.5);
        } else {
          f.hp = Math.min(f.maxHp, f.hp + hpGain);
        }
        const prevState = getSkillUpgradeState(f.skillUpgrades, choice.skillId);
        const nextState = applySkillUpgradeAspect(prevState, choice.upgradeAspect);
        f.skillUpgrades[choice.skillId] = nextState;
        const copy = describeSkillUpgradeChoice(f.name, choice.skillId, prevState, choice.upgradeAspect);
        const skMeta = SURVIVOR_SKILLS[choice.skillId];
        showBanner(
          `⚡ ${f.name} 的【${skMeta?.name ?? choice.skillId}】升至 Lv.${nextState.level}（${copy.shortEffect}）！`,
          3000,
        );
        syncFollowersView();
      }
    } else if (choice.kind === 'awaken_follower' && choice.followerId && choice.awakeningForm) {
      const f = sim.followers.find((x) => x.id === choice.followerId);
      if (f) {
        sound.play('hatch');
        const applied = activateFollowerAwakeningRef.current?.(f, 0, {
          permanent: true,
          explicitForm: choice.awakeningForm,
        });
        const ul = (prefsRef.current.language ?? 'zh') as 'zh' | 'en' | 'ja';
        const formLabel = (applied ?? choice.awakeningForm).name[ul];
        showBanner(
          ul === 'en'
            ? `[RUN AWAKENED] ${f.name} permanently transformed into ${formLabel} for this run!`
            : ul === 'ja'
              ? `[常駐覚醒] ${f.name}が「${formLabel}」へ本戦常駐覚醒！`
              : `[本局常驻觉醒] ${f.name} 已永久进化为【${formLabel}】！`,
          3600,
        );
        // Auto-unlock Keystone Awakener Honor Badge!
        onUpdateMeta?.((prev) => {
          const cur = prev.unlockedBadges ?? [];
          if (cur.includes('mega_awakener_badge')) return prev;
          return { ...prev, unlockedBadges: [...cur, 'mega_awakener_badge'] };
        });
        syncFollowersView();
      }
    } else if (choice.kind === 'awakening_overload' && choice.followerId) {
      const f = sim.followers.find((x) => x.id === choice.followerId);
      if (f) {
        sound.play('levelup');
        f.awakeningOverclockLv = (f.awakeningOverclockLv ?? 0) + 1;
        sim.bondEnergy = Math.min(100, (sim.bondEnergy ?? 0) + 30);
        if (!f.fainted) {
          f.hp = Math.min(f.maxHp, f.hp + Math.round(f.maxHp * 0.2));
        }
        const ul = (prefsRef.current.language ?? 'zh') as 'zh' | 'en' | 'ja';
        showBanner(
          ul === 'en'
            ? `[OVERCLOCK +${f.awakeningOverclockLv}] ${f.name} True-Form DMG +18%, Proc +25%, Bond +30%!`
            : ul === 'ja'
              ? `[覚醒超頻 +${f.awakeningOverclockLv}] ${f.name}の真形態火力+18%・形態技+25%・絆+30%！`
              : `[觉醒超频 +${f.awakeningOverclockLv}] ${f.name} 真形态伤害 +18%、专属触发 +25%、羁绊 +30%！`,
          3200,
        );
        syncFollowersView();
      }
    } else if (choice.kind === 'awakening_pact' && choice.awakeningPactId) {
      sound.play('levelup');
      activeAwakeningPactsRef.current.add(choice.awakeningPactId);
      sim.activePacts = activeAwakeningPactsRef.current;
      if (choice.awakeningPactId === 'keystone_overclock') {
        sim.actionCds.salvo = 0;
      }
      const pactDef = AWAKENING_PACT_CATALOG.find((p) => p.id === choice.awakeningPactId);
      const ul = (prefsRef.current.language ?? 'zh') as 'zh' | 'en' | 'ja';
      if (pactDef) {
        showBanner(
          ul === 'en'
            ? `[BUILD PACT] ${pactDef.title.en} active! ${pactDef.desc.en}`
            : ul === 'ja'
              ? `[流派契約] ${pactDef.title.ja} 発動！${pactDef.desc.ja}`
              : `[流派契约] 「${pactDef.title.zh}」生效！${pactDef.desc.zh}`,
          3600,
        );
      }
    } else if (choice.kind === 'upgrade_follower' && choice.followerId) {
      const f = sim.followers.find((x) => x.id === choice.followerId);
      if (f) {
        f.level += 1;
        f.maxHp = Math.round(f.maxHp * 1.24);
        const healAmt = Math.max(24, Math.round(f.maxHp * 0.35));
        if (f.fainted) {
          f.reviveTimer = Math.max(0.25, f.reviveTimer - 8.0);
        } else {
          f.hp = Math.min(f.maxHp, f.hp + healAmt);
        }
        showBanner(`💪 ${f.name} 完成体能特训！最大 HP +24% 并恢复 ${healAmt} 体力！`, 2800);
        syncFollowersView();
      }
    } else if (choice.kind === 'passive' && choice.passiveId) {
      passiveLevelsRef.current[choice.passiveId] = (passiveLevelsRef.current[choice.passiveId] ?? 0) + 1;
      if (choice.passiveId === 'speed') {
        sim.speedMult += 0.10;
        sim.pickupRadius += 1.1;
      } else if (choice.passiveId === 'vitality') {
        sim.maxHp = Math.round(sim.maxHp * 1.14);
        sim.hp = Math.min(sim.maxHp, sim.hp + Math.round(sim.maxHp * 0.18));
        for (const f of sim.followers) {
          const oldMax = f.maxHp;
          f.maxHp = Math.round(f.maxHp * 1.14);
          if (!f.fainted) {
            f.hp = Math.min(f.maxHp, f.hp + (f.maxHp - oldMax) + Math.round(f.maxHp * 0.16));
          }
        }
      } else if (choice.passiveId === 'atk') {
        sim.atkMult += 0.12;
      } else if (choice.passiveId === 'haste') {
        sim.cdMult = Math.max(0.55, sim.cdMult * 0.92);
      } else if (choice.passiveId === 'greed') {
        sim.greedMult += 0.22;
        sim.pickupRadius += 1.0;
      }
    } else if (choice.kind === 'item' && choice.itemId) {
      if (choice.itemId === 'super_potion') {
        sim.healCharges += 1;
        sim.hp = Math.min(sim.maxHp, sim.hp + Math.round(sim.maxHp * 0.18));
        for (const f of sim.followers) {
          if (f.fainted) {
            f.reviveTimer = Math.max(0.5, f.reviveTimer - 4.0);
          } else {
            f.hp = Math.min(f.maxHp, f.hp + Math.round(f.maxHp * 0.25));
          }
        }
      } else if (choice.itemId === 'rare_candy_boost') {
        sim.boostTimer = Math.max(sim.boostTimer, 6);
        sim.actionCds.boost = 0;
      } else if (choice.itemId === 'salvo_charge') {
        sim.actionCds.salvo = 0;
        sim.actionCds.ball = 0;
      } else if (choice.itemId === 'coin_pouch') {
        sim.coins += 45;
        for (const lt of sim.loots) {
          if (lt.kind === 'xp' || lt.kind === 'coin') {
            lt.x = sim.px;
            lt.z = sim.pz;
          }
        }
      }
    }
    setClosingLevelUp(true);
    tryRestorePointerLock();
    window.setTimeout(() => {
      setClosingLevelUp(false);
      setLevelChoices(null);
      pausedRef.current = false;
    }, 155);
  };

  const closeResultAndRun = (afterClose: () => void) => {
    if (closingResult) return;
    setClosingResult(true);
    window.setTimeout(() => {
      setClosingResult(false);
      setResultSummary(null);
      afterClose();
    }, 185);
  };

  const handleCaptureBossConfirm = (capture: boolean) => {
    const sim = simRef.current;
    if (!captureOffer || !sim || closingCapture) return;
    let caughtInfo: { species: SpeciesId; name: string; level: number } | null = sim.capturedBoss;
    if (capture) {
      sound.play('hatch');
      onCaptureBoss?.(captureOffer.species, captureOffer.level);
      addFollowerToRun(captureOffer.species, captureOffer.name, 'adult');
      caughtInfo = { ...captureOffer };
      sim.capturedBoss = caughtInfo;
      showBanner(`叮咚！成功收服了【${captureOffer.name}】，已加入精灵球盒与当前战队！`, 3400);
    } else {
      sound.play('cancel');
    }
    setClosingCapture(true);
    window.setTimeout(() => {
      setClosingCapture(false);
      setCaptureOffer(null);
      if (gameMode === 'story') {
        sim.coins += Math.round(regionMeta.rewardCoins * diffMeta.rewardMult);
        endedRef.current = true;
        pausedRef.current = true;
        setResultSummary(buildResultSummary(true, caughtInfo));
      } else {
        pausedRef.current = false;
      }
    }, 165);
  };

  const triggerSafeHeal = () => {
    const sim = simRef.current;
    if (!sim) return;
    sim.hp = sim.maxHp;
    for (const f of sim.followers) {
      f.fainted = false;
      f.reviveTimer = 0;
      f.hp = f.maxHp;
      if (f.sprite) f.sprite.visible = true;
      if (f.shadow) f.shadow.visible = true;
      if (f.tauntRing) f.tauntRing.visible = true;
    }
    onHealParty();
    sound.play('heal_jingle');
    showBanner('乔伊小姐：叮咚叮咚～主角与全队随从已恢复满 HP！');
  };

  const totalSpendableCoins = save.coins + hud.coins;
  const buySafeShopItem = (kind: 'potion' | 'summon' | 'tome' | 'berry', cost: number) => {
    const sim = simRef.current;
    if (!sim) return;
    if (sim.coins + save.coins < cost) {
      sound.play('error');
      return;
    }
    if (sim.coins >= cost) sim.coins -= cost;
    else {
      const rem = cost - sim.coins;
      if (!onSpendCoinsInRun(rem)) return;
      sim.coins = 0;
    }
    sound.play('coin');
    if (kind === 'potion') {
      sim.hp = Math.min(sim.maxHp, sim.hp + Math.round(sim.maxHp * 0.45));
      for (const f of sim.followers) {
        if (f.fainted) {
          f.reviveTimer = Math.max(0.5, f.reviveTimer * 0.4);
        } else {
          f.hp = Math.min(f.maxHp, f.hp + Math.round(f.maxHp * 0.5));
        }
      }
    } else if (kind === 'summon') {
      // Strictly upgrade existing squad Pokémon instead of summoning new ones!
      sim.followers.forEach((f) => {
        const oldMax = f.maxHp;
        f.level += 1;
        f.maxHp = computeFollowerMaxHp3D(sim.maxHp, f.role, f.level, f.stage);
        if (!f.fainted) {
          f.hp = Math.min(f.maxHp, f.hp + Math.max(15, f.maxHp - oldMax) + Math.round(f.maxHp * 0.2));
        }
      });
      syncFollowersView();
    } else if (kind === 'tome') {
      sim.atkMult += 0.14;
      sim.cdMult = Math.max(0.55, sim.cdMult * 0.93);
    } else if (kind === 'berry') {
      sim.maxHp = Math.round(sim.maxHp * 1.15);
      sim.hp = Math.min(sim.maxHp, sim.hp + Math.round(sim.maxHp * 0.2));
      for (const f of sim.followers) {
        const oldMax = f.maxHp;
        f.maxHp = Math.round(f.maxHp * 1.15);
        if (!f.fainted) {
          f.hp = Math.min(f.maxHp, f.hp + (f.maxHp - oldMax) + Math.round(f.maxHp * 0.2));
        }
      }
    }
    setHud((prev) => ({ ...prev, hp: Math.ceil(sim.hp), maxHp: sim.maxHp, coins: sim.coins }));
  };

  const buildPayload = (cleared: boolean): SurvivorsResultPayload => {
    const sim = simRef.current;
    return {
      survivedSec: Math.round(sim?.elapsed ?? 0),
      kills: sim?.kills ?? 0,
      runLevel: sim?.runLevel ?? 1,
      coinsCollected: sim?.coins ?? 0,
      cleared,
      remainingHpPct: sim ? Math.round((Math.max(0, sim.hp) / sim.maxHp) * 100) : 100,
    };
  };

  // Floating Dynamic 360° Mobile Joystick handler (spawns right where the player touches on left side!)
  const startVirtualPad = (clientX: number, clientY: number, zoneRect: DOMRect) => {
    const padHalf = 46;
    const localX = Math.max(padHalf, Math.min(zoneRect.width - padHalf, clientX - zoneRect.left));
    const localY = Math.max(padHalf, Math.min(zoneRect.height - padHalf, clientY - zoneRect.top));
    vPadOriginRef.current = { x: zoneRect.left + localX, y: zoneRect.top + localY };
    analogVecRef.current = { x: 0, y: 0 };
    setVPad({ originX: localX, originY: localY, x: 0, y: 0, active: true });
  };

  const updateVirtualPad = (clientX: number, clientY: number) => {
    const origin = vPadOriginRef.current;
    const dx = clientX - origin.x;
    const dy = clientY - origin.y;
    const d = Math.hypot(dx, dy);
    if (d < 5) {
      analogVecRef.current = { x: 0, y: 0 };
      setVPad((prev) => ({ ...prev, x: 0, y: 0, active: true }));
      return;
    }
    const nx = dx / d;
    const ny = dy / d;
    const mag = Math.min(1, d / 44);
    analogVecRef.current = { x: nx * mag, y: ny * mag };
    setVPad((prev) => ({
      ...prev,
      x: Math.round(nx * Math.min(26, d * 0.55)),
      y: Math.round(ny * Math.min(26, d * 0.55)),
      active: true,
    }));
  };

  const activeRoom = ROOM_CATALOG.find((r) => r.id === pet.ballRoom) ?? ROOM_CATALOG[0];
  const petStage = getGrowthStage(pet.level, pet.species);
  const petMeta = SPECIES_CATALOG[pet.species];
  const xpPct = Math.min(100, Math.round((hud.xp / hud.xpNeed) * 100));
  const hpPct = Math.min(100, Math.round((hud.hp / hud.maxHp) * 100));
  const minStr = `${Math.floor(hud.elapsedSec / 60)}:${String(hud.elapsedSec % 60).padStart(2, '0')}`;

  // Publish live tactics bridge ONLY when the Handheld Console is open (`externalPaused`) or leaving play!
  // Previously firing on every 160ms/1s `hud` tick caused a FULL <App /> top-to-bottom React re-render storm
  // during 3D gameplay, stalling frames & starving WebAudio BGM!
  useEffect(() => {
    if (!onSyncTacticsBridge) return;
    if (phase !== 'playing') {
      onSyncTacticsBridge(null);
      return;
    }
    if (!externalPaused) return;
    onSyncTacticsBridge({
      inBattle: true,
      restrictSkillsToUnlocked:
        adventureStyleRef.current === 'vampire_rogue' && !isDevCheatActive('allSkillsUnlocked'),
      regionName: regionMeta.name,
      diffLabel: diffMeta.label,
      hp: hud.hp,
      maxHp: hud.maxHp,
      xp: hud.xp,
      xpNeed: hud.xpNeed,
      runLevel: hud.runLevel,
      elapsedSec: hud.elapsedSec,
      kills: hud.kills,
      totalDamage: hud.totalDamage,
      coins: hud.coins,
      baseAtk: simRef.current?.baseAtk ?? 20,
      atkMult: simRef.current?.atkMult ?? 1,
      followers: followersView,
      tactics,
      camPreset,
      onToggleFollower: (boxPetId: string) => {
        const bp = save.pets.find((p) => p.id === boxPetId);
        if (bp) toggleFollowerInPause(bp);
      },
      onSetFollowerSkill: (fid, slot, sid) => setFollowerSkillSlot(fid, slot, sid),
      onChangeTactics: (patch) => {
        sound.play('cursor');
        setTactics((t) => ({ ...t, ...patch }));
        if (patch.mercyMode !== undefined && simRef.current) {
          simRef.current.mercyMode = Boolean(patch.mercyMode);
        }
      },
      onChangeCamPreset: (preset) => {
        applyCameraFollowMode(preset === 'close' ? 'chase' : 'hd2d', true);
      },
      onResumeBattle: () => {
        pausedRef.current = false;
      },
      onSettleAndExit: () => {
        onFinish(pet.id, buildPayload(false), false);
        setPhase('hub');
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, externalPaused, externalPaused ? hud : null, followersView, tactics, camPreset, regionMeta.name, diffMeta.label, save.pets]);

  useArenaKeyboardHotkeys({ CAM_MODE_META, activeBusStopModal, askQuickNavOpen, ballPickerOpen, banishMode, banishedIdsRef, buySafeShopItem, camFollowModeRef, camOrbitRef, canvasRef, captureOffer, closeHubModal, closeMapSelect, closeProfileModal, closeResultAndRun, closeShopModal, closeSquadEditor, cycleCameraFollowMode, cycleInteractOptionRef, cycleRideMode, dismissInteractionRef, endedRef, externalPausedRef, handleCaptureBossConfirm, handleChooseUpgrade, handleJumpTap, handleLaunchRandomRogueRun, handleLaunchRun, hubModal, hud, inRunTownShopOpen, jumpQueuedRef, keysRef, levelChoices, mobilePartyOpen, nearbyKoIdRef, onFinish, onOpenPokemonManager, pausedRef, pet, phase, profileOpen, programmaticUnlockRef, rebuildChoicesRef, rerollsLeft, restorePointerLockRef, resultSummary, save, setActiveBusStopModal, setAskQuickNavOpen, setBallPickerOpen, setBanishMode, setClosingLevelUp, setInRunTownShopOpen, setLevelChoices, setMobilePartyOpen, setPhase, setRerollsLeft, setRunNonce, setShopOpen, setTimeAlmanacOpen, setWorldMapOpen, shopOpen, showBanner, simRef, squadEditorOpen, timeAlmanacOpenRef, toggleWorldMap, triggerBattleActionRef, triggerInteractRef, triggerSafeHeal, tryRestorePointerLock, worldMapOpenRef });
  const bgmTrackLabel = bgmState.songTitle || '晴空微风 · 城镇漫步';
  const arenaUiCtx = { activeBgmTrack, activeBusStopModal, activeHeroDef, activeMountLabel, activeRoom, activeSquadIdx, activeSquadPreset, activeWorldRun, adventureStyle, askQuickNavOpen, autoNavActiveLabel, autoNavDistM, autoNavEtaSec, autoNavTargetsRef, ballPickerOpen, banishMode, banishedIdsRef, bannerMsg, bgmState, bgmTrackLabel, bindMultiTouchAction, buySafeShopItem, captureCutscene, captureOffer, claimableBountyCount, closeHubModal, closeMapSelect, closeProfileModal, closeResultAndRun, closeShopModal, closeSquadEditor, closingCapture, closingHubModal, closingLevelUp, closingMapSelect, closingProfile, closingResult, closingShop, closingSquadEditor, cycleLanguage, cycleRideMode, diffMeta, difficultyId, dockRowRef, dragFollowerIdxRef, dragOverFollowerIdx, edgeIndicators, effectiveSquadPets, endedRef, executeInteractActionRef, externalPaused, floatingTags, followersView, gameMode, handleBgmCycleMode, handleBgmNext, handleBgmPlayPause, handleBgmPrev, handleBuyLabUpgrade, handleCaptureBossConfirm, handleChooseUpgrade, handleClaimBonusChest, handleClaimBounty, handleFastTravelCity, handleJumpTap, handleLaunchRandomRogueRun, handleLaunchRun, handleLaunchWorldRun, handleRerollBounty, handleUnlockOrSelectHero, handleUpgradeHeroSkill, hpPct, hubModal, hud, inRunTownShopOpen, interactOptionIdx, isFullscreen, isSurfing, itemPickerOpen, jumpQueuedRef, labInitialTab, landRideMode, lang, levelChoices, liveOverlandCity, liveWeather, mapSnapshot, maxFollowers, meta, minStr, mobilePartyOpen, nearbyInteract, nearbyKoTarget, newsTickerIdx, onBuyAccessory, onBuyFood, onBuyPokeball, onFinish, onOpenPokemonManager, onPullGacha, onPullGachaTen, onToggleBgm, onToggleFullscreen, onUpdateMeta, onUpdatePetConfig, onUpdatePrefs, onUpdateProfile, openHeroOrBadgeOverlay, pausedRef, pet, petMeta, petStage, phase, playerAltitudeM, preferredMountSpecies, prefs, profileDraft, profileOpen, projectedBubbles, pwaInstallPrompt, rebuildChoicesRef, regionMeta, removeBattleFollower, reorderBattleFollowers, rerollsLeft, resetVirtualPad, resultModal, resultSummary, rideMode, save, selectMountOption, selectSquadPreset, selectedBallId, selectedBiome, selectedQuickItemId, setActiveBusStopModal, setAskQuickNavOpen, setBallPickerOpen, setBanishMode, setClosingLevelUp, setDifficultyId, setDragOverFollowerIdx, setGameMode, setHubModal, setInRunTownShopOpen, setInteractOptionIdx, setItemPickerOpen, setLabInitialTab, setLevelChoices, setMobilePartyOpen, setPhase, setProfileDraft, setPwaInstallPrompt, setRerollsLeft, setRunNonce, setSelectedBallId, setSelectedQuickItemId, setSquadEditorOpen, setTimeAlmanacOpen, setWorldMapOpen, shopOpen, showBanner, simRef, solarInfo, squadEditorOpen, squadPresets, startAutoNavRef, startStreetDuelRef, startVirtualPad, stopAutoNavRef, teleportIntraCityBusRef, timeAlmanacOpen, togglePetInActiveSquad, toggleWorldMap, totalSpendableCoins, trainerProfile, triggerBattleActionRef, triggerInteractRef, tryRestorePointerLock, updateVirtualPad, vPad, vPadPointerRef, visibleDockCount, worldBubblesRef, worldMapOpen, xpPct };

  const hide3dViewport =
    worldMapOpen || inRunTownShopOpen || (externalPaused && !save.showShell);

  return (
    <div ref={containerRef} className="world3d-stage">
      {/* FULL-VIEWPORT LIVE 3D PIXEL-ART TERRACED WORLD CANVAS (Click-to-Pointer-Lock Mouse Look + Left/Right-Drag Orbit + Wheel Zoom!) */}
      <canvas
        ref={canvasRef}
        className={`world3d-canvas ${pointerLocked ? 'is-pointer-locked' : ''}`}
        style={hide3dViewport ? { visibility: 'hidden' } : undefined}
        onContextMenu={(e) => {
          if (phase === 'playing') e.preventDefault();
        }}
        onWheel={(e) => {
          // Trackpad pinch is a browser zoom gesture, not a camera wheel.
          if (e.ctrlKey || e.metaKey || phase !== 'playing' || pausedRef.current) return;
          const nextZoom = Math.max(0.52, Math.min(2.85, camOrbitRef.current.zoom + e.deltaY * 0.00115));
          camOrbitRef.current.zoom = nextZoom;
        }}
        onPointerDown={(e) => {
          if (phase !== 'playing' || pausedRef.current) return;
          if (document.pointerLockElement === canvasRef.current) return;
          // Never steal pointer while left-hand joystick owns this pointerId or camera drag is already active
          if (vPadPointerRef.current === e.pointerId || camDragPointerRef.current !== null) return;
          if (e.button === 2) e.preventDefault();
          camDragPointerRef.current = e.pointerId;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
          camDragRef.current = {
            active: true,
            startX: e.clientX,
            startY: e.clientY,
            lastX: e.clientX,
            lastY: e.clientY,
            dragged: false,
          };
        }}
        onPointerMove={(e) => {
          if (phase !== 'playing' || pausedRef.current) return;
          if (document.pointerLockElement === canvasRef.current) return;
          if (!camDragRef.current.active || camDragPointerRef.current !== e.pointerId) return;
          const dx = e.clientX - camDragRef.current.lastX;
          const dy = e.clientY - camDragRef.current.lastY;
          camDragRef.current.lastX = e.clientX;
          camDragRef.current.lastY = e.clientY;
          if (
            Math.hypot(
              e.clientX - camDragRef.current.startX,
              e.clientY - camDragRef.current.startY,
            ) > 4
          ) {
            camDragRef.current.dragged = true;
          }
          camOrbitRef.current.yaw -= dx * 0.0055;
          camOrbitRef.current.pitch = Math.max(
            0.1,
            Math.min(MAX_CAM_PITCH, camOrbitRef.current.pitch + dy * 0.0045),
          );
        }}
        onPointerUp={(e) => {
          if (camDragPointerRef.current !== e.pointerId) return;
          camDragPointerRef.current = null;
          const wasClick = camDragRef.current.active && !camDragRef.current.dragged;
          if (camDragRef.current.active) {
            camDragRef.current.active = false;
            try {
              e.currentTarget.releasePointerCapture(e.pointerId);
            } catch {
              // already released
            }
          }
          pointerSteerRef.current.active = false;
          // Standard PC 3D Free-Look ONLY (Desktop mouse): never enter pointer-lock focus mode on touch/mobile!
          const isDesktopMouse =
            e.pointerType === 'mouse' &&
            !window.matchMedia?.('(pointer: coarse)').matches &&
            window.innerWidth > 960 &&
            window.innerHeight > 560;
          if (
            isDesktopMouse &&
            wasClick &&
            e.button === 0 &&
            phase === 'playing' &&
            !pausedRef.current &&
            !externalPausedRef.current &&
            document.pointerLockElement !== canvasRef.current
          ) {
            try {
              const plRes = canvasRef.current?.requestPointerLock?.() as unknown as Promise<void> | undefined;
              if (plRes && typeof plRes.catch === 'function') {
                plRes.catch(() => {
                  // fallback drag orbit remains active seamlessly
                });
              }
            } catch {
              // fallback drag orbit remains active seamlessly
            }
          }
        }}
        onPointerLeave={() => {
          pointerSteerRef.current.active = false;
        }}
      />

      <ArenaHubAndMapOverlay ctx={arenaUiCtx} />
      {phase === 'playing' && !worldMapOpen && !(externalPaused && !save.showShell) && (
        <>
          <ArenaPlayingHudOverlay ctx={arenaUiCtx} />
          <ArenaRunModalsOverlay ctx={arenaUiCtx} />
        </>
      )}

      {/* Iconic Red-and-White Poké Ball Clasp Shutter Loading Transition! */}
      <PokeballShutterOverlay state={pokeballShutter} save={save} />
    </div>
  );
};
