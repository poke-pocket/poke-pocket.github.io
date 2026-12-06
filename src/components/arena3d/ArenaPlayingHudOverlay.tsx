import { MONSTER_QUALITY_META } from './arenaTypesAndProps';
import type { ArenaSharedCtx } from './arenaTypesAndProps';
import React, { useEffect, useRef, useState } from 'react';
import { POKEBALL_CATCH_STATS, ROOM_CATALOG, getGrowthStage } from '../../data/catalog';
import { POKEMON_COMBAT_ROLES, SURVIVOR_SKILLS, WORLD_TOWNS_3D, type PokemonCombatRole } from '../../data/survivorsTactics';
import { listRideableMountOptions3D, type ActiveMountSpec3D } from '../../data/pokemonMounts3D';
import {
  QUICK_BATTLE_ITEMS_3D,
  resolvePokemonAbility3D,
  resolvePokemonDeathrattle3D,
  resolveWeatherSkillForFollower3D,
  type QuickBattleItemId,
} from '../../data/buffAndStatus3D';
import { resolveNatureBehavior3D } from '../../data/pokemonNatureAI3D';
import { GYM_BADGE_CATALOG, getActiveTrainerTagDef, getShowcaseBadgeIds } from '../../data/metaProgression';
import type { RoomThemeId } from '../../types/pet';
import { getBallAvailability } from '../../utils/petEngine';
import { isDevCheatActive } from '../../utils/devMode';
import { ShopOverlay } from '../ShopOverlay';
import { WorldMapHud } from '../WorldMapHud';
import { BGM_PLAY_MODE_LABELS, sound, type BgmPlayMode, type BgmPlayerState } from '../../utils/sound';
import { PixelGrid, PixelIcon, PixelItemImg } from '../PixelSprite';
import { TrimmedSpriteImg } from '../TrimmedSpriteImg';
import { ArenaTownSocialAndBusOverlay } from './ArenaTownSocialAndBusOverlay';
import { HudKeycapBadge, MOBA_CIRCLE_GRID, MOBA_CIRCLE_PALETTES, WorldStatusMain, WorldMenuButton, WorldJumpButton, worldWeatherIcon, worldPhaseIcon } from './ArenaHudParts';
import { resolveShortcutBadgeSpec, useActiveInputPromptState, type HudShortcutAction } from '../../utils/inputPromptBadges';
import {
  createInitialMobileReadyPromptState,
  dismissMobileReadyPrompt,
  stepMobileReadyPrompts,
  type MobileReadyCandidate,
  type MobileReadyPromptState,
} from './mobileReadyPrompts';
import {
  type AppLang,
  tr,
  trBattleBannerMsg,
  trBgmTrackLabel,
  trCombatRoleTag,
  trHeroName,
  trHudBuffLabel,
  trLocationLabel,
  trRegionName,
} from '../../data/i18n';
import { trSpeciesName, trWorldOverlayText } from '../../data/i18nGame';
import { H, trHudFloatText } from '../../data/i18nHub';
import { trGymBadgeMeta, trTrainerTagMeta } from '../../data/i18nMeta';

const POKEBALL_RING_PALETTE: Record<string, string> = {
  K: '#12101a',
  R: '#e03131',
  H: '#ff8787',
  D: '#b02020',
  W: '#fffdf5',
  S: '#ced4da',
};

const POKEBALL_RING_GRID: string[] = [
  '.......KKKKKKKK.......',
  '.....KKHHHHHHHHKK.....',
  '...KKHHHRRRRRRRDDKK...',
  '..KHHRRKKKKKKKKRRDDK..',
  '..KHRKK........KKRDK..',
  '.KHRK............KRDK.',
  '.KRK..............KDK.',
  'KRK................KDK',
  'KRK................KDK',
  'KRK................KDK',
  'KKKK..............KKKK',
  'KKKK..............KKKK',
  'KWK................KSK',
  'KWK................KSK',
  'KWK................KSK',
  '.KWK..............KSK.',
  '.KWWK............KSSK.',
  '..KWWKK........KKSSK..',
  '..KWWWWKKKKKKKKSSSSK..',
  '...KKWWWWWWWWSSSSKK...',
  '.....KKWWWWSSSSKK.....',
  '.......KKKKKKKK.......',
];

/**
 * 24x24 8-way symmetric stepped pixel-art circular medallion for bottom-right MOBA wheel buttons
 * (Authentic stepped 1-pixel GBA/NDS outline matching the top-left Poké Ball ring aesthetic!)
 */
/**
 * 7x24 stepped pixel-art curved switcher arc matching MOBA_CIRCLE_GRID's exact 24-row pixel pitch
 * (1 grid unit = 82/24 px), hugging the left edge of the Poké Ball medallion with a uniform 2-pixel gap.
 */
const MOBA_BALL_ARC_GRID: string[] = [
  '.......',
  '.....K.',
  '....KHK',
  '...KHK.',
  '..KHK..',
  '..KHK..',
  '.KFK...',
  '.KFK...',
  'KFK....',
  'KFK....',
  'KFK....',
  'KFK....',
  'KFK....',
  'KFK....',
  'KFK....',
  'KFK....',
  '.KFK...',
  '.KFK...',
  '..KSK..',
  '..KSK..',
  '...KSK.',
  '....KSK',
  '.....K.',
  '.......',
];

const MOBA_BALL_ARC_PATHS = (() => {
  const byKey: Record<'K' | 'H' | 'F' | 'S', string[]> = { K: [], H: [], F: [], S: [] };
  const hitSegs: string[] = [];
  for (let y = 0; y < MOBA_BALL_ARC_GRID.length; y++) {
    const row = MOBA_BALL_ARC_GRID[y];
    let firstCol = -1;
    let lastCol = -1;
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch === '.') {
        x++;
        continue;
      }
      let end = x + 1;
      while (end < row.length && row[end] === ch) end++;
      if (firstCol === -1) firstCol = x;
      lastCol = end - 1;
      if (ch === 'K' || ch === 'H' || ch === 'F' || ch === 'S') {
        byKey[ch].push(`M${x} ${y}h${end - x}v1h-${end - x}z`);
      }
      x = end;
    }
    if (firstCol !== -1) {
      // Generous ~20px hit band extending 2 grid px outward left and 1 grid px inward,
      // stopping 1 full grid px clear of the Poké Ball medallion's outer outline.
      const hitX = firstCol - 2;
      const hitW = lastCol - firstCol + 4;
      hitSegs.push(`M${hitX} ${y}h${hitW}v1h-${hitW}z`);
    }
  }
  return {
    hit: hitSegs.join(''),
    K: byKey.K.join(''),
    H: byKey.H.join(''),
    F: byKey.F.join(''),
    S: byKey.S.join(''),
  };
})();

const TRAINER_EMBLEM_GRID: string[] = [
  '.KKKKKKKKKK.',
  'KHHHHHHHHHHK',
  'KCCCCCCCCCCK',
  'KCCCYYYYCCCK',
  'KCCYYWWYYCCK',
  'KCCKKKKKKCCK',
  '.KCCWWWWCCK.',
  '.KCCCCCCCCK.',
  '..KCCCCCCK..',
  '...KCCCCK...',
  '....KKKK....',
  '............',
];

const GYM_BADGE_PIXEL_ART: Record<
  string,
  { grid: string[]; palette: Record<string, string> }
> = {
  boulder_badge: {
    palette: { K: '#161420', W: '#ffffff', L: '#dee2e6', G: '#adb5bd', D: '#6c757d' },
    grid: [
      '...KKKKKK...',
      '..KLLLLLLK..',
      '.KLWWWWLLGK.',
      'KLWWGGGGGGDK',
      'KLWGGGGGGGGK',
      'KLGGGGGGGGDK',
      'KGGGGGGGGDDK',
      'KGGGGGGGDDDK',
      '.KGGGGGDDDK.',
      '..KDDDDDDK..',
      '...KKKKKK...',
      '............',
    ],
  },
  cascade_badge: {
    palette: { K: '#10233b', W: '#ffffff', L: '#74c0fc', B: '#228be6', D: '#1864ab' },
    grid: [
      '.....KK.....',
      '....KLLK....',
      '...KLWWLK...',
      '..KLWBBBLK..',
      '.KLWBBBBBLK.',
      '.KLBBBBBBBK.',
      'KLBBBBBBBBBK',
      'KBBBBBBBBBDK',
      '.KBBBBBBBDK.',
      '..KDDDDDDK..',
      '...KKKKKK...',
      '............',
    ],
  },
  thunder_badge: {
    palette: { K: '#3b2200', W: '#fff9db', Y: '#ffd43b', O: '#f08c00' },
    grid: [
      '.....KK.....',
      '.KK..YY..KK.',
      '.KYYKYYKYYK.',
      '..KYYYYYYK..',
      '.KYYWWWWYYK.',
      'KYYWWOOOWYYK',
      'KYYWOOOOYYYK',
      '.KYYOOOOYYK.',
      '..KYYYYYYK..',
      '.KYYKYYKYYK.',
      '.KK..KK..KK.',
      '............',
    ],
  },
  rainbow_badge: {
    palette: { K: '#162818', R: '#ff6b6b', B: '#4dabf7', G: '#51cf66', P: '#cc5de8', Y: '#ffe066' },
    grid: [
      '....KKKK....',
      '...KRRRRK...',
      '.KKRRRRRRKK.',
      'KBBBBYYGGGGK',
      'KBBBYYYYGGGK',
      'KBBBYYYYGGGK',
      '.KKBYYYYGKK.',
      '..KPPPPPPK..',
      '..KPPPPPPK..',
      '...KKKKKK...',
      '............',
      '............',
    ],
  },
  volcano_badge: {
    palette: { K: '#2b0b0e', W: '#fff9db', Y: '#ffd43b', R: '#fa5252' },
    grid: [
      '.....KK.....',
      '....KRRK....',
      '..KKRRRRKK..',
      '.KRRRYYRRRK.',
      'KRRRYWWYRRRK',
      'KRRRYYYYRRRK',
      'KRRRRYYRRRRK',
      '.KRRRRRRRRK.',
      '..KRRRRRRK..',
      '...KKKKKK...',
      '............',
      '............',
    ],
  },
  earth_badge: {
    palette: { K: '#122618', L: '#8ce99a', G: '#2f9e44', Y: '#fcc419' },
    grid: [
      '.....KK.....',
      '....KLLK....',
      '..KKLLLLKK..',
      '.KLLGGGGLLK.',
      'KLLGGYYGGLLK',
      '.KLLGYYGLLK.',
      '..KLGYYGLK..',
      '...KGYYGK...',
      '....KYYK....',
      '...KKKKKK...',
      '............',
      '............',
    ],
  },
};

const LOCKED_BADGE_PALETTE: Record<string, string> = {
  K: '#141522',
  W: '#6c738a',
  L: '#5c6278',
  G: '#494f63',
  B: '#494f63',
  R: '#494f63',
  P: '#43485c',
  Y: '#5c6278',
  O: '#43485c',
  D: '#363b4d',
};

/** Bespoke 10x10 crisp GBA-style pixel-art icons for the per-Pokémon dock buttons & Focus Lock (zero blurry OS emoji!) */
const DOCK_PIXEL_ICONS: Record<
  'tera' | 'bolt' | 'sun' | 'rain' | 'snow' | 'sand' | 'target',
  { grid: string[]; palette: Record<string, string> }
> = {
  tera: {
    palette: { K: '#12101a', W: '#ffffff', C: '#66d9e8', B: '#22b8cf', P: '#b197fc' },
    grid: [
      '..KKKKKK..',
      '.KWWCCPPK.',
      'KWWCCCCPPK',
      'KCCCCCCCCK',
      '.KCCBBPPK.',
      '..KCBPPK..',
      '...KBPK...',
      '....KK....',
      '..........',
      '..........',
    ],
  },
  bolt: {
    palette: { K: '#12101a', W: '#fff9db', Y: '#ffe066', O: '#f08c00' },
    grid: [
      '....KKKK..',
      '...KWWYK..',
      '..KWWYK...',
      '.KWWYYKKK.',
      'KYYYYYYOK.',
      '.KKKYYOK..',
      '...KYYK...',
      '..KYOK....',
      '..KKK.....',
      '..........',
    ],
  },
  sun: {
    palette: { K: '#12101a', W: '#fff9db', Y: '#ffe066', O: '#ff922b' },
    grid: [
      '....KK....',
      '.K.KYYK.K.',
      '..KKWWKK..',
      '.KYWWWWYK.',
      'KYWYYYYOYK',
      'KYWYYYYOYK',
      '.KYYYYOYK.',
      '..KKOOKK..',
      '.K.KOO.K..',
      '....KK....',
    ],
  },
  rain: {
    palette: { K: '#12101a', W: '#f1f3f5', G: '#adb5bd', B: '#4dabf7', D: '#1c7ed6' },
    grid: [
      '..KKKKKK..',
      '.KWWWWGGK.',
      'KWWWWWGGGK',
      '.KKKKKKKK.',
      '..KB..KB..',
      '.KBD.KBD..',
      '..K...K...',
      '...KB.KB..',
      '..KBD.KD..',
      '...K..K...',
    ],
  },
  snow: {
    palette: { K: '#12101a', W: '#ffffff', C: '#a5d8ff', B: '#4dabf7' },
    grid: [
      '....KK....',
      '.K.KWWK.K.',
      '..KCWWCK..',
      '.KCCWWCCK.',
      'KWWWWWWWWK',
      '.KCCWWCCK.',
      '..KCWWCK..',
      '.K.KBBK.K.',
      '....KK....',
      '..........',
    ],
  },
  sand: {
    palette: { K: '#12101a', L: '#ffe8a3', Y: '#fcc419', O: '#d9822b' },
    grid: [
      '..KKKKKK..',
      '.KLLLYYYK.',
      'KLYKKKYYOK',
      '.KK...KOO.',
      '..KKKKYOK.',
      '.KLLYYYKK.',
      'KLYYKKK...',
      '.KK.KKKK..',
      '....KYYOK.',
      '.....KKK..',
    ],
  },
  target: {
    palette: { K: '#12101a', W: '#ffffff', R: '#ff5c5c', D: '#c92a2a' },
    grid: [
      '....KK....',
      '..KKRRKK..',
      '.KRWWWWKK.',
      '.KRWRRWRK.',
      'KRWWRRWWKK',
      'KRWWRRWWKK',
      '.KRWRRWRK.',
      '.KKWWWWKK.',
      '..KKDDKK..',
      '....KK....',
    ],
  },
};

function formatHudDistance(distM: number): string {
  if (!Number.isFinite(distM) || distM <= 0) return '0 m';
  if (distM < 1000) return `${Math.max(1, Math.round(distM))} m`;
  if (distM < 10000) return `${(distM / 1000).toFixed(2)} km`;
  if (distM < 100000) return `${(distM / 1000).toFixed(1)} km`;
  return `${Math.round(distM / 1000)} km`;
}

function formatHudEta(sec: number, lang: AppLang = 'zh'): string {
  if (!Number.isFinite(sec) || sec <= 0) {
    return lang === 'en' ? 'Arriving' : lang === 'ja' ? 'まもなく到着' : '即将抵达';
  }
  const s = Math.max(1, Math.round(sec));
  if (s < 60) return lang === 'en' ? `~${s}s` : lang === 'ja' ? `約 ${s}秒` : `约 ${s}秒`;
  if (s < 3600) {
    const m = Math.floor(s / 60);
    const rem = s % 60;
    if (lang === 'en') return rem > 0 ? `~${m}m ${rem}s` : `~${m}m`;
    if (lang === 'ja') return rem > 0 ? `約 ${m}分${String(rem).padStart(2, '0')}秒` : `約 ${m}分`;
    return rem > 0 ? `约 ${m}分${String(rem).padStart(2, '0')}秒` : `约 ${m}分钟`;
  }
  const h = Math.floor(s / 3600);
  const m = Math.round((s % 3600) / 60);
  if (lang === 'en') return m > 0 ? `~${h}h ${m}m` : `~${h}h`;
  if (lang === 'ja') return m > 0 ? `約 ${h}時間${m}分` : `約 ${h}時間`;
  return m > 0 ? `约 ${h}小时${m}分` : `约 ${h}小时`;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export const ArenaPlayingHudOverlay: React.FC<{ ctx: Record<string, any> }> = ({ ctx: rawCtx }) => {
  const ctx = rawCtx as ArenaSharedCtx;
  const { activeHeroDef, activeMountLabel, activeRoom, activeWorldRun, adventureStyle, autoNavActiveLabel, autoNavDistM, autoNavEtaSec, ballPickerOpen, bannerMsg, bgmState, bgmTrackLabel, bindMultiTouchAction, captureCutscene, captureOffer, diffMeta, difficultyId, dragFollowerIdxRef, dragOverFollowerIdx, edgeIndicators, externalPaused, floatingTags, followersView, handleBgmCycleMode, handleBgmNext, handleBgmPlayPause, handleBgmPrev, hpPct, hud, inRunTownShopOpen, isSurfing, itemPickerOpen, jumpQueuedRef, levelChoices, liveOverlandCity, liveWeather, mapSnapshot, meta, minStr, mobilePartyOpen, nearbyKoTarget, onBuyAccessory, onBuyFood, onBuyPokeball, onOpenPokemonManager, onPullGacha, onPullGachaTen, onToggleBgm, onUpdatePetConfig, openHeroOrBadgeOverlay, pet, prefs, regionMeta, removeBattleFollower, reorderBattleFollowers, resetVirtualPad, resultModal, save, selectedBallId, selectedBiome, selectedQuickItemId, setBallPickerOpen, setDragOverFollowerIdx, setInRunTownShopOpen, setItemPickerOpen, setMobilePartyOpen, setSelectedBallId, setSelectedQuickItemId, setTimeAlmanacOpen, setWorldMapOpen, shopOpen, showBanner, solarInfo, startVirtualPad, stopAutoNavRef, toggleWorldMap, triggerBattleActionRef, tryRestorePointerLock, updateVirtualPad, vPad, vPadPointerRef, xpPct } = ctx as ArenaSharedCtx & { activeMountLabel?: string; itemPickerOpen?: boolean; setItemPickerOpen?: React.Dispatch<React.SetStateAction<boolean>>; selectedQuickItemId?: QuickBattleItemId; setSelectedQuickItemId?: React.Dispatch<React.SetStateAction<QuickBattleItemId>> };

  // Owned Poké Ball types + Long-press left-side Poké Ball & Mount switcher refs
  const ballAnchorRef = useRef<HTMLDivElement | null>(null);
  const itemAnchorRef = useRef<HTMLDivElement | null>(null);
  const jumpAnchorRef = useRef<HTMLDivElement | null>(null);
  const ballPressTimerRef = useRef<number | null>(null);
  const ballLongPressedRef = useRef(false);
  const ballPointerDownRef = useRef<number | null>(null);
  const [mountPickerOpen, setMountPickerOpen] = useState(false);
  const inputPrompt = useActiveInputPromptState();
  const badgeFor = (action: HudShortcutAction) =>
    resolveShortcutBadgeSpec(action, inputPrompt.mode, inputPrompt.family);
  const [mobileStatusExpanded, setMobileStatusExpanded] = useState(false);
  const statusDeckRef = useRef<HTMLDivElement | null>(null);
  const [mobileReadyState, setMobileReadyState] = useState<MobileReadyPromptState>(() =>
    createInitialMobileReadyPromptState(),
  );
  const mobileReadyCandidatesRef = useRef<MobileReadyCandidate[]>([]);
  const jumpPressTimerRef = useRef<number | null>(null);
  const jumpLongPressedRef = useRef(false);
  const jumpPointerDownRef = useRef<number | null>(null);

  const rideableMountOptions = listRideableMountOptions3D({
    followers: followersView.map((f) => {
      const srcPet = f.sourcePetId ? save.pets.find((p) => p.id === f.sourcePetId) : undefined;
      return {
        id: f.id,
        species: f.species,
        stage: getGrowthStage(srcPet?.level ?? f.level, f.species),
        name: f.name,
        level: srcPet?.level ?? f.level,
        nature: f.nature ?? srcPet?.nature,
        spdIv: srcPet?.ivs?.spd,
        isShiny: srcPet?.skin === 'shiny',
        fainted: Boolean(hud.followerVitals[f.id]?.fainted),
      };
    }),
    ownedPets: save.pets.filter((p) => !p.isSleeping),
    maxCount: 6,
    allowFreeFlight: isDevCheatActive('freeFlight'),
    allowFreeWater: isDevCheatActive('freeWater'),
  });

  useEffect(() => {
    if (!mobileStatusExpanded) return;
    const onDocDown = (ev: PointerEvent) => {
      if (statusDeckRef.current && !statusDeckRef.current.contains(ev.target as Node)) {
        setMobileStatusExpanded(false);
      }
    };
    window.addEventListener('pointerdown', onDocDown, true);
    return () => window.removeEventListener('pointerdown', onDocDown, true);
  }, [mobileStatusExpanded]);

  // Keep right-edge mobile ready-action slide-in prompts synchronized with cooldowns/bond energy & auto-hide timer
  const bondPctNow = Math.min(100, Math.max(0, hud.bondEnergy ?? 0));
  const isTeraActiveNow = (hud.teraBurstLeft ?? 0) > 0;
  mobileReadyCandidatesRef.current = followersView.map((f) => {
    const vit = hud.followerVitals[f.id];
    const isFainted = Boolean(vit?.fainted);
    const ws = resolveWeatherSkillForFollower3D(f.species, f.skills);
    const cmdIcon: 'sun' | 'rain' | 'snow' | 'sand' | 'bolt' =
      ws?.id === 'sunny_day'
        ? 'sun'
        : ws?.id === 'rain_dance'
          ? 'rain'
          : ws?.id === 'snowscape'
            ? 'snow'
            : ws?.id === 'sandstorm'
              ? 'sand'
              : 'bolt';
    return {
      followerId: f.id,
      name: f.name,
      sprite: f.staticSprite ?? f.sprite,
      fainted: isFainted,
      teraReady: !isFainted && bondPctNow >= 100 && !isTeraActiveNow,
      cmdReady: !isFainted && (vit?.manualCmdCd ?? 0) <= 0,
      hasWeatherSkill: Boolean(ws),
      cmdIcon,
      accentColor: ws?.color ?? '#fcc419',
    };
  });

  useEffect(() => {
    const tickPrompts = () => {
      setMobileReadyState((prev) =>
        stepMobileReadyPrompts(prev, mobileReadyCandidatesRef.current, Date.now()),
      );
    };
    tickPrompts();
    const timer = window.setInterval(tickPrompts, 250);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!mountPickerOpen) return;
    const onDocDown = (ev: PointerEvent) => {
      if (jumpAnchorRef.current && !jumpAnchorRef.current.contains(ev.target as Node)) {
        setMountPickerOpen(false);
      }
    };
    window.addEventListener('pointerdown', onDocDown, true);
    return () => window.removeEventListener('pointerdown', onDocDown, true);
  }, [mountPickerOpen]);

  useEffect(() => {
    return () => {
      if (jumpPressTimerRef.current !== null) {
        window.clearTimeout(jumpPressTimerRef.current);
      }
    };
  }, []);

  const chooseMountFromPicker = (opt: ActiveMountSpec3D | null) => {
    setMountPickerOpen(false);
    (rawCtx as any).selectMountOption?.(opt);
  };

  const handleJumpBtnPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      e.preventDefault();
    }
    jumpPointerDownRef.current = e.pointerId;
    jumpLongPressedRef.current = false;
    if (jumpPressTimerRef.current !== null) {
      window.clearTimeout(jumpPressTimerRef.current);
    }
    jumpPressTimerRef.current = window.setTimeout(() => {
      jumpPressTimerRef.current = null;
      jumpLongPressedRef.current = true;
      setBallPickerOpen(false);
      setItemPickerOpen?.(false);
      sound.play('cursor');
      setMountPickerOpen(true);
    }, 280);
  };

  const handleJumpBtnPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (jumpPointerDownRef.current !== e.pointerId) return;
    jumpPointerDownRef.current = null;
    if (jumpPressTimerRef.current !== null) {
      window.clearTimeout(jumpPressTimerRef.current);
      jumpPressTimerRef.current = null;
    }
    if (jumpLongPressedRef.current) {
      // Allow press-hold-slide-release directly onto a rideable Pokémon on the left!
      const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
      const optEl = el?.closest?.('[data-mount-idx]') as HTMLElement | null;
      if (optEl) {
        const idxStr = optEl.dataset.mountIdx;
        if (idxStr === 'walk') {
          chooseMountFromPicker(null);
        } else {
          const picked = rideableMountOptions[Number(idxStr)];
          if (picked) chooseMountFromPicker(picked);
        }
      }
      return;
    }
    if (mountPickerOpen) {
      sound.play('cancel');
      setMountPickerOpen(false);
      return;
    }
    if (typeof (rawCtx as any).handleJumpTap === 'function') {
      (rawCtx as any).handleJumpTap();
    } else {
      jumpQueuedRef.current = true;
    }
  };

  const handleJumpBtnPointerCancel = () => {
    jumpPointerDownRef.current = null;
    if (jumpPressTimerRef.current !== null) {
      window.clearTimeout(jumpPressTimerRef.current);
      jumpPressTimerRef.current = null;
    }
  };

  const activeQuickItem =
    QUICK_BATTLE_ITEMS_3D.find((it) => it.id === (selectedQuickItemId ?? 'super_potion')) ??
    QUICK_BATTLE_ITEMS_3D[0];
  const activeItemCd =
    activeQuickItem.id === 'super_potion'
      ? hud.actionCds.heal
      : activeQuickItem.id === 'power_candy'
        ? hud.actionCds.boost
        : (hud.actionCds.item ?? 0);
  const activeItemDisabled =
    activeItemCd > 0 || (Boolean(activeQuickItem.usesHealCharge) && hud.healCharges <= 0);

  useEffect(() => {
    if (!itemPickerOpen) return;
    const onDocDown = (ev: PointerEvent) => {
      if (itemAnchorRef.current && !itemAnchorRef.current.contains(ev.target as Node)) {
        setItemPickerOpen?.(false);
      }
    };
    window.addEventListener('pointerdown', onDocDown);
    return () => window.removeEventListener('pointerdown', onDocDown);
  }, [itemPickerOpen, setItemPickerOpen]);

  const ownedBalls = ROOM_CATALOG.filter(
    (rm) =>
      rm.id === 'pokeball_room' ||
      save.unlockedRooms.includes(rm.id) ||
      (save.ballStock?.[rm.id] ?? 0) > 0,
  );
  const activeBallMeta =
    ownedBalls.find((b) => b.id === selectedBallId) ??
    ROOM_CATALOG.find((b) => b.id === 'pokeball_room') ??
    ROOM_CATALOG[0];
  const activeBallStat =
    POKEBALL_CATCH_STATS[activeBallMeta.id] ?? POKEBALL_CATCH_STATS.pokeball_room;

  useEffect(() => {
    if (!ballPickerOpen) return;
    const onDocDown = (e: PointerEvent) => {
      if (ballAnchorRef.current && !ballAnchorRef.current.contains(e.target as Node)) {
        setBallPickerOpen(false);
      }
    };
    window.addEventListener('pointerdown', onDocDown, true);
    return () => window.removeEventListener('pointerdown', onDocDown, true);
  }, [ballPickerOpen]);

  useEffect(() => {
    return () => {
      if (ballPressTimerRef.current !== null) {
        window.clearTimeout(ballPressTimerRef.current);
      }
    };
  }, []);

  const choosePokeball = (roomId: RoomThemeId) => {
    const rm = ROOM_CATALOG.find((r) => r.id === roomId) ?? ROOM_CATALOG[0];
    const st = POKEBALL_CATCH_STATS[rm.id] ?? POKEBALL_CATCH_STATS.pokeball_room;
    sound.play('confirm');
    setSelectedBallId?.(rm.id);
    setBallPickerOpen(false);
    showBanner?.(H(lang, '已切换为「{name}」（{desc}）', { name: H(lang, rm.shortName), desc: H(lang, st.desc) }), 2000);
  };

  const handleBallBtnPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      e.preventDefault();
    }
    ballPointerDownRef.current = e.pointerId;
    ballLongPressedRef.current = false;
    if (ballPressTimerRef.current !== null) {
      window.clearTimeout(ballPressTimerRef.current);
    }
    ballPressTimerRef.current = window.setTimeout(() => {
      ballPressTimerRef.current = null;
      ballLongPressedRef.current = true;
      sound.play('cursor');
      setBallPickerOpen(true);
    }, 280);
  };

  const handleBallBtnPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (ballPointerDownRef.current !== e.pointerId) return;
    ballPointerDownRef.current = null;
    if (ballPressTimerRef.current !== null) {
      window.clearTimeout(ballPressTimerRef.current);
      ballPressTimerRef.current = null;
    }
    if (ballLongPressedRef.current) {
      // Allow press-hold-slide-release directly onto a ball option on the left!
      const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
      const optionEl = el?.closest?.('[data-ball-id]') as HTMLElement | null;
      const pickedId = optionEl?.dataset?.ballId as RoomThemeId | undefined;
      if (pickedId) {
        choosePokeball(pickedId);
      }
      return;
    }
    // Short tap: toggle off if picker is open, otherwise throw equipped Poké Ball!
    if (ballPickerOpen) {
      sound.play('cancel');
      setBallPickerOpen(false);
      return;
    }
    if (hud.actionCds.ball <= 0) {
      triggerBattleActionRef.current?.('ball');
    } else {
      sound.play('error');
    }
  };

  const handleBallBtnPointerCancel = () => {
    ballPointerDownRef.current = null;
    if (ballPressTimerRef.current !== null) {
      window.clearTimeout(ballPressTimerRef.current);
      ballPressTimerRef.current = null;
    }
  };
  const lang: AppLang = save.prefs?.language ?? 'zh';
  const isBgmOn = Boolean(save.bgmEnabled && !save.muted && save.bgmVolume > 0 && (prefs.masterVolume ?? 80) > 0);
  const locationLabel =
    adventureStyle === 'vampire_rogue'
      ? activeWorldRun?.isGymChallenge
        ? trRegionName(lang, regionMeta.name)
        : lang === 'en'
          ? `Wilds · ${trRegionName(lang, regionMeta.name)}`
          : lang === 'ja'
            ? `秘境・${trRegionName(lang, regionMeta.name)}`
            : `随机秘境 · ${regionMeta.name}`
      : liveOverlandCity?.name ??
        activeWorldRun?.cityName ??
        WORLD_TOWNS_3D.find(
          (t) => Math.hypot(mapSnapshot.px - t.x, mapSnapshot.pz - t.z) < t.plazaRadius + 6,
        )?.name ??
        (lang === 'en' ? 'Open Wilds' : lang === 'ja' ? '野外探索' : '野外探索');
  const weatherPixelIcon = worldWeatherIcon(liveWeather.kind,solarInfo.phase);
  const weatherChipBg =
    liveWeather.kind === 'clear' && solarInfo.phase === 'night'
      ? '#364fc7'
      : liveWeather.accentColor;
  const phasePixelIcon = worldPhaseIcon(solarInfo.phase);
  // When the full-screen Town Poké Mart shop covers the viewport, don't render the entire combat HUD & minimap behind it!
  if (inRunTownShopOpen) {
    return (
      <ShopOverlay
        save={save}
        pet={pet}
        closing={false}
        initialTab="berries"
        cityName={liveOverlandCity?.name}
        onClose={() => {
          sound.play('cancel');
          setInRunTownShopOpen(false);
          tryRestorePointerLock();
        }}
        onBuyFood={(fid) => onBuyFood?.(fid)}
        onBuyAccessory={(aid) => onBuyAccessory?.(aid)}
        onBuyPokeball={(rid) => onBuyPokeball?.(rid)}
        onPullGacha={(bid) =>
          onPullGacha?.(bid) ?? { ok: false, save, message: H(lang, '暂不可用') }
        }
        onPullGachaTen={(bid) =>
          onPullGachaTen?.(bid) ?? { ok: false, save, results: [], message: H(lang, '暂不可用') }
        }
        onUpdatePetConfig={onUpdatePetConfig}
      />
    );
  }

  return (
    <>
          {/* 2D Projected Floating Damage & Enemy Trainer Nameplates */}
          {!externalPaused && floatingTags.length > 0 && (
            <div className="surv-tags-layer">
              {floatingTags.map((t) => {
                const isCallout = !t.isHpBar && !t.text.startsWith('-');
                return (
                <div
                  key={t.id}
                  className={`surv-float-tag ${t.isHpBar ? 'is-trainer-tag' : ''} ${isCallout ? 'is-callout' : ''}`}
                  style={{ left: `${t.sx}%`, top: `${t.sy}%`, color: t.color }}
                >
                  <span>{trHudFloatText(lang, t.text)}</span>
                  {t.isHpBar && (
                    <div className="tag-hp-track">
                      <div className="tag-hp-fill" style={{ width: `${t.hpPct ?? 100}%` }} />
                    </div>
                  )}
                </div>
                );
              })}
            </div>
          )}

          {/* Screen-Perimeter Directional Arrows for Off-Screen Priority Targets (Boss / Knocked-Out Catchable / ★Shiny / Gym Leader!) */}
          {!externalPaused && !resultModal && edgeIndicators.length > 0 && (
            <div className="surv-edge-layer" aria-hidden="true">
              {edgeIndicators.map((ind) => (
                <div
                  key={ind.id}
                  className={`surv-edge-pill is-${ind.kind}`}
                  style={{ left: `${ind.sx}%`, top: `${ind.sy}%` }}
                >
                  <span
                    className="edge-arrow"
                    style={{ transform: `rotate(${ind.angleDeg.toFixed(1)}deg)` }}
                  >
                    ▶
                  </span>
                  <PixelItemImg src={ind.icon} size={15} />
                  <strong>{trWorldOverlayText(lang, ind.label)}</strong>
                  <em>{formatHudDistance(ind.distM)}</em>
                </div>
              ))}
            </div>
          )}

          {/* Clean Sleek Combat Top HUD (EXP Bar integrated directly into Top-Left Hero Card!) */}
          <div
            className="surv-hud-row is-wide is-no-top-xp"
            style={{
              opacity: prefs.hudOpacity / 100,
              transform: prefs.hudScale !== 100 ? `scale(${prefs.hudScale / 100})` : undefined,
              transformOrigin: 'top center',
            }}
          >
            {/* Top-Left: Protagonist Avatar Card + Trainer Title/Badges + HP & EXP Bars */}
            <div className="hud-col-left">
              {(() => {
                const activeTag = getActiveTrainerTagDef(meta);
                const earnedSet = new Set(meta.unlockedBadges ?? []);
                const trainerPalette: Record<string, string> = {
                  K: '#12101a',
                  C: activeTag.color,
                  H: '#ffffff',
                  Y: '#ffe066',
                  W: '#fffdf5',
                };
                const heroLocName = trHeroName(lang, activeHeroDef.id, activeHeroDef.name);
                const locActiveTag = trTrainerTagMeta(lang, activeTag);
                return (
                  <div
                    className="surv-hero-card is-clickable"
                    role="button"
                    tabIndex={0}
                    title={
                      lang === 'en'
                        ? `View ${heroLocName} details & awakening skills`
                        : lang === 'ja'
                          ? `「${heroLocName}」の詳細＆覚醒技を見る`
                          : `点击查看「${activeHeroDef.name}」角色详情与专属觉醒技`
                    }
                    onClick={() => openHeroOrBadgeOverlay?.('heroes')}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        openHeroOrBadgeOverlay?.('heroes');
                      }
                    }}
                  >
                    <div className="surv-hero-avatar">
                      <img
                        src={activeHeroDef.avatarSprite}
                        alt={heroLocName}
                        draggable={false}
                      />
                      <em>LV.{hud.runLevel}</em>
                    </div>
                    <div className="surv-hero-info">
                      <div className="surv-hero-top">
                        <strong>{heroLocName}</strong>
                        {activeMountLabel ? (
                          <span className="surv-surf-pill" title={lang === 'en' ? 'Mount' : lang === 'ja' ? 'ライド' : '骑乘'}>
                            {trWorldOverlayText(lang, activeMountLabel)}
                            {hud.staminaExhausted && !isDevCheatActive('infiniteStamina') ? ` · ${tr(lang, 'mountFatigued')}` : ''}
                          </span>
                        ) : isSurfing ? (
                          <span className="surv-surf-pill">
                            {isDevCheatActive('freeWater') ? tr(lang, 'surfFreeWater') : tr(lang, 'surfWater')}
                          </span>
                        ) : hud.boostLeft > 0 ? (
                          <span className="surv-boost-pill">{tr(lang, 'boostTag')} {Math.ceil(hud.boostLeft)}s</span>
                        ) : (
                          <span className="surv-hero-hp-num">{hud.hp}/{hud.maxHp}</span>
                        )}
                      </div>
                      <div className="surv-hero-hp-track">
                        <div
                          className="surv-hero-hp-fill"
                          style={{
                            width: `${hpPct}%`,
                            backgroundColor: hpPct > 35 ? '#48d167' : '#ff4d4d',
                          }}
                        />
                      </div>
                      <div
                        className="surv-hero-xp-track"
                        title={lang === 'en' ? `EXP ${hud.xp}/${hud.xpNeed}` : lang === 'ja' ? `経験値 ${hud.xp}/${hud.xpNeed}` : `经验 ${hud.xp}/${hud.xpNeed}`}
                      >
                        <div className="surv-hero-xp-fill" style={{ width: `${xpPct}%` }} />
                      </div>
                      {(() => {
                        const staminaLocked = isDevCheatActive('infiniteStamina');
                        const curStam = staminaLocked ? (hud.maxStamina ?? 100) : (hud.stamina ?? 100);
                        const maxStam = Math.max(1, hud.maxStamina ?? 100);
                        const stamPct = staminaLocked ? 100 : Math.max(0, Math.min(100, Math.round((curStam / maxStam) * 100)));
                        const isExh = !staminaLocked && Boolean(hud.staminaExhausted);
                        return (
                          <div
                            style={{
                              position: 'relative',
                              height: 5,
                              marginTop: 2,
                              background: '#161420',
                              border: `1px solid ${staminaLocked ? '#3bc9db' : '#0c0b12'}`,
                              overflow: 'hidden',
                            }}
                            title={
                              staminaLocked
                                ? lang === 'en'
                                  ? 'Mount Stamina ∞ (Dev Infinite Stamina)'
                                  : lang === 'ja'
                                    ? 'ライド体力 ∞（デバッグ無限ロック中）'
                                    : '骑乘体力 ∞（调试无限体力锁已开启）'
                                : lang === 'en'
                                  ? `Mount Stamina ${curStam}/${maxStam}${isExh ? ' (Fatigued · Walk or rest to recover)' : ''} · Upgrade cap at Oak's Lab`
                                  : lang === 'ja'
                                    ? `ライド体力 ${curStam}/${maxStam}${isExh ? '（疲労中・徒歩や安全区で回復）' : ''}・研究所で上限強化可`
                                    : `骑乘体力 ${curStam}/${maxStam}${isExh ? '（力竭减速中 · 徒步或安全区休整可恢复）' : ''} · 骑乘奔跑与高空飞行会持续消耗体力，可在研究所「耐力特训」提升上限`
                            }
                          >
                            <div
                              style={{
                                width: `${stamPct}%`,
                                height: '100%',
                                backgroundColor: staminaLocked
                                  ? '#22b8cf'
                                  : isExh
                                    ? '#ff5c5c'
                                    : stamPct > 35
                                      ? '#fcc419'
                                      : '#ff922b',
                                transition: 'width 0.12s linear',
                              }}
                            />
                          </div>
                        );
                      })()}
                      <div
                        className="surv-hero-sub-badges"
                        role="button"
                        tabIndex={0}
                        title={
                          lang === 'en'
                            ? 'View Trainer Ranks & Gym Badges'
                            : lang === 'ja'
                              ? 'トレーナーランク＆ジムバッジを見る'
                              : '点击查看训练师等级与道馆徽章成就'
                        }
                        onClick={(e) => {
                          e.stopPropagation();
                          openHeroOrBadgeOverlay?.('badges');
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            e.stopPropagation();
                            openHeroOrBadgeOverlay?.('badges');
                          }
                        }}
                      >
                        <span
                          className="hero-badge-slot is-trainer-emblem is-earned"
                          style={{ borderColor: activeTag.color }}
                          title={
                            lang === 'en'
                              ? `Rank: ${locActiveTag.name}\nBonus: ${locActiveTag.perkText}\nTap to view Ranks & Badges`
                              : lang === 'ja'
                                ? `ランク：${locActiveTag.name}\n効果：${locActiveTag.perkText}\nタップで一覧を見る`
                                : `训练师头衔：${activeTag.name}\n加成：${activeTag.perkText}\n点击查看头衔与徽章成就`
                          }
                        >
                          <PixelGrid
                            grid={TRAINER_EMBLEM_GRID}
                            palette={trainerPalette}
                            size={15}
                          />
                        </span>
                        <span className="hero-badge-divider" aria-hidden="true" />
                        {getShowcaseBadgeIds(meta).map((bid) => {
                          const rawBadge = GYM_BADGE_CATALOG.find((x) => x.id === bid);
                          if (!rawBadge) return null;
                          const badge = trGymBadgeMeta(lang, rawBadge);
                          const isEarned = earnedSet.has(badge.id);
                          const art = GYM_BADGE_PIXEL_ART[badge.id];
                          return (
                            <span
                              key={badge.id}
                              className={`hero-badge-slot ${isEarned ? 'is-earned' : 'is-unearned is-target-badge'}`}
                              style={isEarned ? { borderColor: badge.color } : undefined}
                              title={
                                isEarned
                                  ? lang === 'en'
                                    ? `Badge: ${badge.name} (${badge.gymName} · ${badge.leaderName})\nBonus: ${badge.perkText}`
                                    : lang === 'ja'
                                      ? `バッジ：${badge.name}（${badge.gymName}・${badge.leaderName}）\n効果：${badge.perkText}`
                                      : `展示徽章：${badge.name}（${badge.gymName} · ${badge.leaderName}）\n加成：${badge.perkText}\n点击管理展示与目标徽章`
                                  : lang === 'en'
                                    ? `Goal Badge: ${badge.name} (${badge.gymName})\nUnlock: ${badge.unlockHint}`
                                    : lang === 'ja'
                                      ? `目標バッジ：${badge.name}（${badge.gymName}）\n解放条件：${badge.unlockHint}`
                                      : `目标徽章：${badge.name}（${badge.gymName}）\n获取条件：${badge.unlockHint}\n点击管理展示与目标徽章`
                              }
                            >
                              {art ? (
                                <PixelGrid
                                  grid={art.grid}
                                  palette={isEarned ? art.palette : LOCKED_BADGE_PALETTE}
                                  size={15}
                                />
                              ) : (
                                <PixelItemImg
                                  src={badge.icon}
                                  size={14}
                                  className={isEarned ? '' : 'hero-badge-item-locked'}
                                />
                              )}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Party Dock directly beneath Hero Card: Default = Compact Poké Ball Avatar Row; Expanded = Full Party Cards */}
              {!resultModal && followersView.length > 0 && (
                <div className={`surv-party-dock ${mobilePartyOpen ? 'is-expanded' : 'is-compact'}`}>
                  {!mobilePartyOpen ? (
                    <div className="surv-party-compact-row">
                      {followersView.map((f, fIdx) => {
                        const vitals = hud.followerVitals[f.id] ?? {
                          hp: Math.round(120 + f.level * 28),
                          maxHp: 120 + f.level * 28,
                          mp: 100,
                          maxMp: 100,
                          role: f.role ?? 'dps',
                          fainted: false,
                          reviveSec: 0,
                        };
                        const roleKey = (vitals.role ?? f.role ?? 'dps') as PokemonCombatRole;
                        const roleInfo = POKEMON_COMBAT_ROLES[roleKey] ?? POKEMON_COMBAT_ROLES.dps;
                        const isFainted = Boolean(vitals.fainted);
                        const fHpPct = isFainted
                          ? 0
                          : Math.max(0, Math.min(100, Math.round((vitals.hp / Math.max(1, vitals.maxHp)) * 100)));
                        const fMpPct = isFainted
                          ? 0
                          : Math.max(0, Math.min(100, Math.round((vitals.mp / Math.max(1, vitals.maxMp)) * 100)));
                        const abilityInfo = resolvePokemonAbility3D(f.species);
                        const deathrattleInfo = resolvePokemonDeathrattle3D(f.species, roleKey, f.skills);
                        const weatherSkillInfo = resolveWeatherSkillForFollower3D(f.species, f.skills);
                        const weatherSkillName = weatherSkillInfo
                          ? lang === 'zh'
                            ? weatherSkillInfo.name
                            : ({
                                sunny_day: lang === 'ja' ? 'にほんばれ' : 'Sunny Day',
                                rain_dance: lang === 'ja' ? 'あまごい' : 'Rain Dance',
                                snowscape: lang === 'ja' ? 'ゆきげしき' : 'Snowscape',
                                sandstorm: lang === 'ja' ? 'すなあらし' : 'Sandstorm',
                              } as Record<string, string>)[weatherSkillInfo.id] ?? weatherSkillInfo.name
                          : '';
                        const natureInfo = resolveNatureBehavior3D(f.nature);
                        const bondPct = Math.min(100, Math.max(0, hud.bondEnergy ?? 0));
                        const isTeraActive = (hud.teraBurstLeft ?? 0) > 0;
                        const isThisTeraStar = isTeraActive && hud.teraFocusFollowerId === f.id;
                        const teraReady = !isFainted && bondPct >= 100 && !isTeraActive;
                        const cmdCdSec = vitals.manualCmdCd ?? 0;
                        const cmdDisabled = isFainted || cmdCdSec > 0;
                        return (
                          <div
                            key={f.id}
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              gap: 3,
                            }}
                          >
                            <button
                              type="button"
                              draggable
                              onDragStart={(e) => {
                                dragFollowerIdxRef.current = fIdx;
                                e.dataTransfer.effectAllowed = 'move';
                              }}
                              onDragOver={(e) => {
                                e.preventDefault();
                                e.dataTransfer.dropEffect = 'move';
                                if (dragOverFollowerIdx !== fIdx) setDragOverFollowerIdx(fIdx);
                              }}
                              onDragLeave={() => {
                                if (dragOverFollowerIdx === fIdx) setDragOverFollowerIdx(null);
                              }}
                              onDrop={(e) => {
                                e.preventDefault();
                                const from = dragFollowerIdxRef.current;
                                dragFollowerIdxRef.current = null;
                                setDragOverFollowerIdx(null);
                                if (from !== null && from !== fIdx) {
                                  reorderBattleFollowers(from, fIdx);
                                }
                              }}
                              onDragEnd={() => {
                                dragFollowerIdxRef.current = null;
                                setDragOverFollowerIdx(null);
                              }}
                              className={`party-ball-slot ${dragOverFollowerIdx === fIdx ? 'is-drag-over' : ''}`}
                              style={{ opacity: isFainted ? 0.56 : 1 }}
                              title={
                                lang === 'zh'
                                  ? `${f.name} [${roleInfo.label} · ${natureInfo.shortTag}] Lv.${f.level} · ${isFainted ? `球内休整中 (${vitals.reviveSec}s)` : `HP ${vitals.hp}/${vitals.maxHp}`}\n特性：${abilityInfo.icon}${abilityInfo.name}（${abilityInfo.desc}）\n亡语：${deathrattleInfo.icon}${deathrattleInfo.name}（${deathrattleInfo.desc}）\n（点击头像查看详情与技能）`
                                  : lang === 'ja'
                                    ? `${trSpeciesName(lang, f.name)} [${trCombatRoleTag(lang, roleInfo.shortTag)}] Lv.${f.level} · ${isFainted ? `ボールで回復中 (${vitals.reviveSec}s)` : `HP ${vitals.hp}/${vitals.maxHp}`}`
                                    : `${trSpeciesName(lang, f.name)} [${trCombatRoleTag(lang, roleInfo.shortTag)}] Lv.${f.level} · ${isFainted ? `Resting in Ball (${vitals.reviveSec}s)` : `HP ${vitals.hp}/${vitals.maxHp}`} (Tap to inspect)`
                              }
                              onClick={() => {
                                if (f.sourcePetId) {
                                  onOpenPokemonManager('party_detail', true, f.sourcePetId);
                                } else {
                                  onOpenPokemonManager('tactics', true);
                                }
                              }}
                            >
                              <span className="party-ball-avatar-wrap" style={{ position: 'relative' }}>
                                <span
                                  className="party-ball-well"
                                  style={{
                                    filter: isFainted ? 'grayscale(0.95)' : undefined,
                                    outline:
                                      !isFainted && vitals.awakeningKind
                                        ? vitals.awakeningKind === 'gmax'
                                          ? '2px solid #ff2a6d'
                                          : vitals.awakeningKind === 'terastal'
                                            ? '2px solid #22b8cf'
                                            : '2px solid #da77f2'
                                        : !isFainted && vitals.isAlpha
                                          ? '2px solid #e03131'
                                          : undefined,
                                  }}
                                >
                                  <TrimmedSpriteImg
                                    src={
                                      !isFainted && vitals.awakeningSprite
                                        ? vitals.awakeningSprite
                                        : (f.staticSprite ?? f.sprite)
                                    }
                                    alt={trSpeciesName(lang, f.name)}
                                    size={32}
                                    fillRatio={0.88}
                                  />
                                </span>
                                <PixelGrid
                                  grid={POKEBALL_RING_GRID}
                                  palette={POKEBALL_RING_PALETTE}
                                  size={46}
                                  className="party-ball-ring-svg"
                                />
                                {!isFainted && vitals.isAlpha && !vitals.awakeningKind && (
                                  <span
                                    title={lang === 'en' ? 'Alpha Pokémon' : lang === 'ja' ? 'オヤブンポケモン' : '头目宝可梦'}
                                    style={{
                                      position: 'absolute',
                                      left: -2,
                                      top: -2,
                                      fontSize: 8,
                                      lineHeight: '11px',
                                      padding: '0 3px',
                                      borderRadius: 0,
                                      fontWeight: 900,
                                      background: '#e03131',
                                      color: '#ffffff',
                                      border: '1px solid #141522',
                                      zIndex: 5,
                                      pointerEvents: 'none',
                                    }}
                                  >
                                    {lang === 'en' ? 'α' : lang === 'ja' ? '親' : '头'}
                                  </span>
                                )}
                                {!isFainted && vitals.awakeningKind && (
                                  <span
                                    style={{
                                      position: 'absolute',
                                      left: '50%',
                                      bottom: -3,
                                      transform: 'translateX(-50%)',
                                      fontSize: 8,
                                      lineHeight: '11px',
                                      padding: '0 3px',
                                      borderRadius: 0,
                                      fontWeight: 900,
                                      whiteSpace: 'nowrap',
                                      background:
                                        vitals.awakeningKind === 'gmax'
                                          ? '#e03131'
                                          : vitals.awakeningKind === 'terastal'
                                            ? '#1098ad'
                                            : '#9c36b5',
                                      color: '#ffffff',
                                      border: '1px solid #141522',
                                      zIndex: 6,
                                      pointerEvents: 'none',
                                    }}
                                  >
                                    {vitals.awakeningKind === 'gmax'
                                      ? (lang === 'en' ? 'G' : lang === 'ja' ? '巨' : '巨')
                                      : vitals.awakeningKind === 'terastal'
                                        ? (lang === 'en' ? 'T' : lang === 'ja' ? '晶' : '晶')
                                        : (lang === 'en' ? 'M' : lang === 'ja' ? 'M' : '超')}
                                    {(vitals.awakeningLeft ?? 0) > 0
                                      ? `${vitals.awakeningLeft}s`
                                      : (vitals.awakeningOverclockLv ?? 0) > 0
                                        ? `+${vitals.awakeningOverclockLv}`
                                        : ''}
                                  </span>
                                )}
                                <span
                                  className="party-ball-role-badge"
                                  style={{
                                    position: 'absolute',
                                    right: -2,
                                    top: -2,
                                    fontSize: 9,
                                    lineHeight: '13px',
                                    padding: '0 3px',
                                    borderRadius: 3,
                                    fontWeight: 800,
                                    background: isFainted ? '#495057' : roleInfo.color,
                                    color: '#ffffff',
                                    border: '1px solid #141522',
                                    zIndex: 4,
                                    pointerEvents: 'none',
                                  }}
                                >
                                  {isFainted ? `${vitals.reviveSec}s` : trCombatRoleTag(lang, roleInfo.shortTag)}
                                </span>
                                {!isFainted && vitals.ailments && vitals.ailments.length > 0 && (
                                  <span
                                    style={{
                                      position: 'absolute',
                                      left: -3,
                                      bottom: -2,
                                      fontSize: 10,
                                      lineHeight: '12px',
                                      padding: '0 2px',
                                      borderRadius: 3,
                                      background: 'rgba(18,16,26,0.9)',
                                      border: '1px solid #ffd43b',
                                      zIndex: 5,
                                      pointerEvents: 'none',
                                    }}
                                  >
                                    {vitals.ailments.join('')}
                                  </span>
                                )}
                              </span>
                              <span className="party-ball-bars">
                                <span className="party-ball-bar-track is-hp">
                                  <span
                                    className="party-ball-bar-fill"
                                    style={{
                                      width: `${fHpPct}%`,
                                      backgroundColor:
                                        fHpPct > 40 ? '#48d167' : fHpPct > 20 ? '#fcc419' : '#ff5c5c',
                                    }}
                                  />
                                </span>
                                <span className="party-ball-bar-track is-mp">
                                  <span
                                    className={`party-ball-bar-fill is-mp ${fMpPct >= 96 ? 'is-ready' : ''}`}
                                    style={{ width: `${fMpPct}%` }}
                                  />
                                </span>
                              </span>
                            </button>

                            {/* Per-Pokémon Clickable Pixel-Art Micro Action Buttons: Tera Burst + Weather/Instant Command */}
                            <div className="party-micro-px-row">
                              <button
                                type="button"
                                className={`party-micro-px-btn ${isThisTeraStar ? 'is-tera-active' : teraReady ? 'is-tera-ready' : ''}`}
                                disabled={isFainted || (!teraReady && !isThisTeraStar)}
                                {...bindMultiTouchAction(
                                  () => triggerBattleActionRef.current?.('bond_burst', undefined, f.id),
                                  isFainted || !teraReady,
                                )}
                                aria-label={lang === 'zh' ? `${f.name} 太晶爆气` : lang === 'ja' ? `${trSpeciesName(lang, f.name)} テラバースト` : `${trSpeciesName(lang, f.name)} Tera Burst`}
                                title={
                                  isThisTeraStar
                                    ? lang === 'zh'
                                      ? `${f.name} 太晶结晶化激活中（剩余 ${Math.ceil(hud.teraBurstLeft ?? 0)}s）`
                                      : lang === 'ja'
                                        ? `${trSpeciesName(lang, f.name)} テラスタル発動中（残り ${Math.ceil(hud.teraBurstLeft ?? 0)}秒）`
                                        : `${trSpeciesName(lang, f.name)} Tera Burst active (${Math.ceil(hud.teraBurstLeft ?? 0)}s left)`
                                    : lang === 'zh'
                                      ? `为「${f.name}」发动太晶结晶爆气（当前羁绊 ${bondPct}%，蓄满 100% 可点选激活，[Y] 快捷触发）`
                                      : lang === 'ja'
                                        ? `「${trSpeciesName(lang, f.name)}」のテラバースト（きずな ${bondPct}%・100%で発動可・[Y]キー）`
                                        : `Tera Burst for ${trSpeciesName(lang, f.name)} (Bond ${bondPct}% · tap at 100% · hotkey [Y])`
                                }
                                style={{ opacity: isFainted ? 0.45 : undefined }}
                              >
                                {!isTeraActive && bondPct < 100 && (
                                  <span
                                    style={{
                                      position: 'absolute',
                                      left: 0,
                                      right: 0,
                                      bottom: 0,
                                      height: `${bondPct}%`,
                                      background: 'rgba(51, 154, 240, 0.46)',
                                      pointerEvents: 'none',
                                    }}
                                  />
                                )}
                                <span style={{ position: 'relative', zIndex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                                  <PixelGrid
                                    grid={DOCK_PIXEL_ICONS.tera.grid}
                                    palette={DOCK_PIXEL_ICONS.tera.palette}
                                    size={13}
                                  />
                                </span>
                              </button>

                              <button
                                type="button"
                                className="party-micro-px-btn"
                                disabled={cmdDisabled}
                                {...bindMultiTouchAction(
                                  () => triggerBattleActionRef.current?.('follower_cmd', undefined, f.id),
                                  cmdDisabled,
                                )}
                                aria-label={
                                  weatherSkillInfo
                                    ? lang === 'zh'
                                      ? `${f.name} 施放${weatherSkillInfo.name}`
                                      : lang === 'ja'
                                        ? `${trSpeciesName(lang, f.name)} が${weatherSkillName}を使う`
                                        : `${trSpeciesName(lang, f.name)} casts ${weatherSkillName}`
                                    : lang === 'zh'
                                      ? `${f.name} 立即出招`
                                      : lang === 'ja'
                                        ? `${trSpeciesName(lang, f.name)} に即コマンド`
                                        : `Command ${trSpeciesName(lang, f.name)} now`
                                }
                                title={
                                  weatherSkillInfo
                                    ? lang === 'zh'
                                      ? `号令「${f.name}」发动天气招式【${weatherSkillInfo.name}】并立即连击！\n${weatherSkillInfo.desc}`
                                      : lang === 'ja'
                                        ? `「${trSpeciesName(lang, f.name)}」に天候技【${weatherSkillName}】を指示し、すぐ連撃！`
                                        : `Order ${trSpeciesName(lang, f.name)} to use weather move [${weatherSkillName}] and combo instantly!`
                                    : lang === 'zh'
                                      ? `号令「${f.name}」立即刷新冷却并发动强力连招！（7s 独立冷却）`
                                      : lang === 'ja'
                                        ? `「${trSpeciesName(lang, f.name)}」のクールダウンを更新し強力コンボを発動！（個別7秒CD）`
                                        : `Order ${trSpeciesName(lang, f.name)}: refresh cooldown & unleash a power combo! (7s own cooldown)`
                                }
                                style={{
                                  borderColor: !cmdDisabled && weatherSkillInfo ? weatherSkillInfo.color : undefined,
                                  color: cmdDisabled ? '#adb5bd' : '#fffdf5',
                                  opacity: isFainted ? 0.45 : undefined,
                                }}
                              >
                                {cmdCdSec > 0 ? (
                                  cmdCdSec
                                ) : (
                                  (() => {
                                    const icoKey =
                                      weatherSkillInfo?.id === 'sunny_day'
                                        ? 'sun'
                                        : weatherSkillInfo?.id === 'rain_dance'
                                          ? 'rain'
                                          : weatherSkillInfo?.id === 'snowscape'
                                            ? 'snow'
                                            : weatherSkillInfo?.id === 'sandstorm'
                                              ? 'sand'
                                              : 'bolt';
                                    const ico = DOCK_PIXEL_ICONS[icoKey];
                                    return <PixelGrid grid={ico.grid} palette={ico.palette} size={13} />;
                                  })()
                                )}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: 3,
                        }}
                      >
                        <button
                          type="button"
                          className="party-compact-expand-btn"
                          aria-label={lang === 'en' ? 'Expand squad list' : lang === 'ja' ? 'パーティ一覧を展開' : '向下展开队伍详情列表'}
                          title={lang === 'en' ? 'Expand squad list' : lang === 'ja' ? 'パーティ一覧を展開' : '展开完整队伍列表'}
                          onClick={() => {
                            sound.play('confirm');
                            setMobilePartyOpen(true);
                          }}
                        >
                          <span>▼</span>
                        </button>
                        <button
                          type="button"
                          className={`party-micro-px-btn is-wide-focus ${hud.focusedTargetName ? 'is-focus-locked' : ''}`}
                          {...bindMultiTouchAction(() => triggerBattleActionRef.current?.('focus_target'))}
                          aria-label={lang === 'en' ? 'Focus Target' : lang === 'ja' ? 'ターゲットロック' : '集火锁敌'}
                          title={
                            hud.focusedTargetName
                              ? lang === 'en'
                                ? `Locked: ${trWorldOverlayText(lang, hud.focusedTargetName)} · Tap to cycle [I]`
                                : lang === 'ja'
                                  ? `ロック中：${hud.focusedTargetName}・タップで切替 [I]`
                                  : `当前锁定：【${hud.focusedTargetName}】· 点击切换下一个目标 [I]`
                              : lang === 'en'
                                ? 'Focus Target [I]: Lock nearest priority foe (Shiny / New / Boss)'
                                : lang === 'ja'
                                  ? 'ターゲットロック [I]：近くの優先目標をロック'
                                  : '集火锁敌 [I]：循环锁定附近目标（优先异色/新图鉴/Boss），投球也优先捕捉锁定怪！'
                          }
                        >
                          <PixelGrid
                            grid={DOCK_PIXEL_ICONS.target.grid}
                            palette={DOCK_PIXEL_ICONS.target.palette}
                            size={13}
                          />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="surv-party-expanded-panel">
                      <button
                        type="button"
                        className="party-collapse-top-btn"
                        aria-label={lang === 'en' ? 'Collapse squad' : lang === 'ja' ? 'パーティを折りたたむ' : '收起队伍列表'}
                        title={lang === 'en' ? 'Collapse to compact Poké Ball view' : lang === 'ja' ? 'コンパクト表示に戻す' : '收起为精灵球精简视图'}
                        onClick={() => {
                          sound.play('cancel');
                          setMobilePartyOpen(false);
                        }}
                      >
                        <span>▲</span>
                        <strong>{lang === 'en' ? 'Collapse' : lang === 'ja' ? '閉じる' : '收起队伍'}</strong>
                      </button>
                      <div className="surv-party-cards-wrap">
                        {followersView.map((f, fIdx) => {
                          const vitals = hud.followerVitals[f.id] ?? {
                            hp: Math.round(120 + f.level * 28),
                            maxHp: 120 + f.level * 28,
                            mp: 100,
                            maxMp: 100,
                            role: f.role ?? 'dps',
                            fainted: false,
                            reviveSec: 0,
                          };
                          const roleKey = (vitals.role ?? f.role ?? 'dps') as PokemonCombatRole;
                        const roleInfo = POKEMON_COMBAT_ROLES[roleKey] ?? POKEMON_COMBAT_ROLES.dps;
                          const isFainted = Boolean(vitals.fainted);
                          const fHpPct = isFainted
                            ? 0
                            : Math.max(0, Math.min(100, Math.round((vitals.hp / Math.max(1, vitals.maxHp)) * 100)));
                          const fMpPct = isFainted
                            ? 0
                            : Math.max(0, Math.min(100, Math.round((vitals.mp / Math.max(1, vitals.maxMp)) * 100)));
                          const uniqueSkills = Array.from(new Set(f.skills)).slice(0, 4);
                          const accentCol = roleInfo.color;
                          return (
                            <div
                              key={f.id}
                              draggable
                              onDragStart={(e) => {
                                dragFollowerIdxRef.current = fIdx;
                                e.dataTransfer.effectAllowed = 'move';
                              }}
                              onDragOver={(e) => {
                                e.preventDefault();
                                e.dataTransfer.dropEffect = 'move';
                                if (dragOverFollowerIdx !== fIdx) setDragOverFollowerIdx(fIdx);
                              }}
                              onDragLeave={() => {
                                if (dragOverFollowerIdx === fIdx) setDragOverFollowerIdx(null);
                              }}
                              onDrop={(e) => {
                                e.preventDefault();
                                const from = dragFollowerIdxRef.current;
                                dragFollowerIdxRef.current = null;
                                setDragOverFollowerIdx(null);
                                if (from !== null && from !== fIdx) {
                                  reorderBattleFollowers(from, fIdx);
                                }
                              }}
                              onDragEnd={() => {
                                dragFollowerIdxRef.current = null;
                                setDragOverFollowerIdx(null);
                              }}
                              className={`surv-party-card ${dragOverFollowerIdx === fIdx ? 'is-drag-over' : ''}`}
                              style={{ '--unit-accent': accentCol, opacity: isFainted ? 0.62 : 1 } as React.CSSProperties}
                              title={H(lang, '{name} [{role}] Lv.{lv} · {state} · 右侧可调序或移出队伍', { name: trSpeciesName(lang, f.name), role: lang === 'zh' ? roleInfo.label : trCombatRoleTag(lang, roleInfo.shortTag), lv: f.level, state: isFainted ? H(lang, '休整中 ({n}s)', { n: vitals.reviveSec }) : `HP ${vitals.hp}/${vitals.maxHp}` })}
                              onClick={() => {
                                if (f.sourcePetId) {
                                  onOpenPokemonManager('party_detail', true, f.sourcePetId);
                                } else {
                                  onOpenPokemonManager('tactics', true);
                                }
                              }}
                            >
                              <div className="party-portrait" style={{ filter: isFainted ? 'grayscale(0.95)' : undefined }}>
                                <TrimmedSpriteImg
                                  src={f.sprite}
                                  alt={trSpeciesName(lang, f.name)}
                                  size={38}
                                  fillRatio={0.86}
                                />
                                <em className="party-lv-tag">Lv.{f.level}</em>
                              </div>
                              <div className="party-info">
                                <div className="party-head-line">
                                  <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                    <span>{trSpeciesName(lang, f.name)}</span>
                                    <span
                                      style={{
                                        fontSize: 10,
                                        lineHeight: '14px',
                                        padding: '0 4px',
                                        borderRadius: 3,
                                        background: isFainted ? '#495057' : roleInfo.color,
                                        color: '#ffffff',
                                        fontWeight: 800,
                                      }}
                                    >
                                      {isFainted
                                        ? lang === 'en'
                                          ? `Rest ${vitals.reviveSec}s`
                                          : lang === 'ja'
                                            ? `休養 ${vitals.reviveSec}s`
                                            : `休整 ${vitals.reviveSec}s`
                                        : trCombatRoleTag(lang, roleInfo.shortTag)}
                                    </span>
                                  </strong>
                                  <div className="party-skill-icons">
                                    {uniqueSkills.map((sid) => {
                                      const sk = SURVIVOR_SKILLS[sid];
                                      const upInfo = f.skillUpgrades?.[sid];
                                      return (
                                        <span
                                          key={sid}
                                          className="party-sk-dot"
                                          title={upInfo ? `${sk.name} · ${upInfo.summary}` : `${sk.name} · Lv.1`}
                                        >
                                          <PixelItemImg src={sk.sprite} size={12} />
                                        </span>
                                      );
                                    })}
                                  </div>
                                </div>
                                <div className="party-bar-track is-hp">
                                  <div
                                    className="party-bar-fill is-hp"
                                    style={{
                                      width: `${fHpPct}%`,
                                      backgroundColor:
                                        fHpPct > 40 ? '#48d167' : fHpPct > 20 ? '#fcc419' : '#ff5c5c',
                                    }}
                                  />
                                </div>
                                <div className="party-bar-track is-mp">
                                  <div
                                    className={`party-bar-fill is-mp ${fMpPct >= 96 ? 'is-ready' : ''}`}
                                    style={{ width: `${fMpPct}%` }}
                                  />
                                </div>
                              </div>
                              {followersView.length > 1 && (
                                <div className="party-side-actions" onClick={(e) => e.stopPropagation()}>
                                  <div className="party-reorder-col">
                                    <button
                                      type="button"
                                      className="party-reorder-btn"
                                      disabled={fIdx === 0}
                                      aria-label={lang === 'en' ? 'Move up' : lang === 'ja' ? '上へ移動' : '上移出战顺序'}
                                      title={lang === 'en' ? 'Move up' : lang === 'ja' ? '上へ' : '上移顺序'}
                                      onClick={() => reorderBattleFollowers(fIdx, fIdx - 1)}
                                    >
                                      ▲
                                    </button>
                                    <button
                                      type="button"
                                      className="party-reorder-btn"
                                      disabled={fIdx === followersView.length - 1}
                                      aria-label={lang === 'en' ? 'Move down' : lang === 'ja' ? '下へ移動' : '下移出战顺序'}
                                      title={lang === 'en' ? 'Move down' : lang === 'ja' ? '下へ' : '下移顺序'}
                                      onClick={() => reorderBattleFollowers(fIdx, fIdx + 1)}
                                    >
                                      ▼
                                    </button>
                                  </div>
                                  <button
                                    type="button"
                                    className="party-remove-btn"
                                    aria-label={lang === 'en' ? `Remove ${trSpeciesName(lang, f.name)}` : lang === 'ja' ? `${trSpeciesName(lang, f.name)}を外す` : `将 ${f.name} 移出队伍`}
                                    title={lang === 'en' ? `Remove ${trSpeciesName(lang, f.name)} from squad` : lang === 'ja' ? `パーティから外す` : `将「${f.name}」移出当前队伍`}
                                    onClick={() => removeBattleFollower(f.id)}
                                  >
                                    <span>{lang === 'en' ? 'Drop' : lang === 'ja' ? '外す' : '移出'}</span>
                                    {lang === 'zh' && <span>队伍</span>}
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Top-Center: Left = Location & Pixel Weather (Map); Center = Now Playing BGM; Right = Time & Day/Night Almanac */}
            <div className="hud-col-center" ref={statusDeckRef}>
              <div className={`surv-top-status-deck ${mobileStatusExpanded ? 'is-mobile-expanded' : 'is-mobile-collapsed'}`}>
                {/* Mobile-Only Slim 1-Line Top Status Bar (Tap to drop down full Status Deck!) */}
                <button
                  type="button"
                  className="surv-mobile-status-strip"
                  aria-expanded={mobileStatusExpanded}
                  onClick={() => {
                    sound.play('cursor');
                    setMobileStatusExpanded((v) => !v);
                  }}
                >
                  <span className={`mstat-loc ${bannerMsg ? 'is-ticker-msg' : ''}`}>
                    {bannerMsg ? (
                      <span key={bannerMsg} className="mstat-marquee-track">
                        {trBattleBannerMsg(lang, bannerMsg)}
                      </span>
                    ) : (
                      trLocationLabel(lang, locationLabel)
                    )}
                  </span>
                  <span className="mstat-sep" aria-hidden="true">·</span>
                  <span className="mstat-weather" style={{ color: '#ffe066' }}>
                    <PixelIcon name={weatherPixelIcon} size={11} />
                    <span>{liveWeather.tempC}°C</span>
                  </span>
                  <span className="mstat-sep" aria-hidden="true">·</span>
                  <span className="mstat-bgm">
                    <PixelIcon name={isBgmOn ? 'music_note' : 'sound_off'} size={10} />
                    <span>{isBgmOn ? trBgmTrackLabel(lang, bgmTrackLabel) : tr(lang, 'bgmMuted')}</span>
                  </span>
                  <span className="mstat-clock">
                    {adventureStyle === 'vampire_rogue' ? minStr : solarInfo.localTimeStr}
                  </span>
                  <em className="mstat-caret" aria-hidden="true">{mobileStatusExpanded ? '▴' : '▾'}</em>
                </button>

                <div className="surv-status-expand-body">
                <WorldStatusMain
                  lang={lang}
                  locationLabel={locationLabel} weather={liveWeather} weatherIcon={weatherPixelIcon} weatherColor={weatherChipBg}
                  difficultyId={difficultyId} difficultyLabel={diffMeta.label} isBgmOn={isBgmOn} bgmTrackLabel={bgmTrackLabel}
                  clock={adventureStyle === 'vampire_rogue' ? minStr : solarInfo.localTimeStr} phase={solarInfo.phase} phaseLabel={solarInfo.phaseLabel}
                  phaseIcon={phasePixelIcon} sunrise={solarInfo.sunriseStr} sunset={solarInfo.sunsetStr}
                  onLocation={() => { sound.play('confirm'); if (adventureStyle === 'vampire_rogue') toggleWorldMap(); else setWorldMapOpen(true); }}
                  onMusic={() => onToggleBgm?.()} onTime={() => { sound.play('confirm'); setTimeAlmanacOpen(true); }}
                  musicContent={(() => {
                    const playerState: BgmPlayerState = bgmState ?? sound.getBgmState();
                    const isConfigMuted = !isBgmOn;
                    const isPlayingNow = isBgmOn && !playerState.paused;
                    const modeNow: BgmPlayMode = playerState.playMode;
                    const modeShortLabel =
                      modeNow === 'single_loop'
                        ? tr(lang, 'bgmModeSingle')
                        : modeNow === 'shuffle'
                          ? tr(lang, 'bgmModeShuffle')
                          : tr(lang, 'bgmModeLoop');
                    const bgmDisplayLabel = trBgmTrackLabel(lang, bgmTrackLabel);
                    const modeTitle =
                      lang === 'zh'
                        ? `${BGM_PLAY_MODE_LABELS[modeNow]}`
                        : modeShortLabel;
                    return (
                      <div
                        className={`top-deck-center is-bgm-deck ${isPlayingNow ? 'is-playing' : 'is-muted'}`}
                        style={{ borderRight: '2px solid #2b2d44' }}
                      >
                        <div
                          className="top-bgm-title-row"
                          onClick={(e) => {
                            e.stopPropagation();
                            (handleBgmPlayPause ?? onToggleBgm)?.();
                          }}
                          title={
                            isPlayingNow
                              ? `${tr(lang, 'nowPlaying')}: ${bgmDisplayLabel} (${playerState.songIndex + 1}/${playerState.playlistLength})`
                              : isConfigMuted
                                ? tr(lang, 'bgmMuted')
                                : bgmDisplayLabel
                          }
                        >
                          {isPlayingNow ? (
                            <span className="top-bgm-eq" aria-hidden="true">
                              <i />
                              <i />
                              <i />
                            </span>
                          ) : (
                            <PixelIcon name={isConfigMuted ? 'sound_off' : 'music_note'} size={11} />
                          )}
                          <strong className="top-bgm-title">
                            {isConfigMuted ? tr(lang, 'clickToPlayBgm') : bgmDisplayLabel}
                          </strong>
                          {playerState.playlistLength > 1 && (
                            <span className="top-bgm-idx">
                              {playerState.songIndex + 1}/{playerState.playlistLength}
                            </span>
                          )}
                        </div>

                        <div className="top-bgm-controls" role="group" aria-label={lang === 'en' ? 'Music Controls' : lang === 'ja' ? 'BGMコントロール' : '区域音乐播放控制'}>
                          <button
                            type="button"
                            className="top-bgm-btn"
                            aria-label={lang === 'en' ? 'Previous Track' : lang === 'ja' ? '前の曲' : '上一首'}
                            title={lang === 'en' ? 'Previous Track' : lang === 'ja' ? '前の曲' : '上一首'}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleBgmPrev?.();
                            }}
                          >
                            <svg width="10" height="10" viewBox="0 0 10 10" shapeRendering="crispEdges" aria-hidden="true">
                              <rect x="1" y="2" width="1.5" height="6" fill="currentColor" />
                              <rect x="7" y="2" width="2" height="6" fill="currentColor" />
                              <rect x="5" y="3" width="2" height="4" fill="currentColor" />
                              <rect x="3" y="4" width="2" height="2" fill="currentColor" />
                            </svg>
                          </button>

                          <button
                            type="button"
                            className={`top-bgm-btn is-play-toggle ${isPlayingNow ? 'is-active' : ''}`}
                            aria-label={isPlayingNow ? (lang === 'en' ? 'Pause Music' : lang === 'ja' ? '一時停止' : '暂停音乐') : (lang === 'en' ? 'Play Music' : lang === 'ja' ? '再生' : '播放音乐')}
                            title={isPlayingNow ? (lang === 'en' ? 'Pause Music' : lang === 'ja' ? '一時停止' : '暂停音乐') : (lang === 'en' ? 'Play Music' : lang === 'ja' ? '再生' : '播放音乐')}
                            onClick={(e) => {
                              e.stopPropagation();
                              (handleBgmPlayPause ?? onToggleBgm)?.();
                            }}
                          >
                            {isPlayingNow ? (
                              <svg width="10" height="10" viewBox="0 0 10 10" shapeRendering="crispEdges" aria-hidden="true">
                                <rect x="2" y="2" width="2" height="6" fill="currentColor" />
                                <rect x="6" y="2" width="2" height="6" fill="currentColor" />
                              </svg>
                            ) : (
                              <svg width="10" height="10" viewBox="0 0 10 10" shapeRendering="crispEdges" aria-hidden="true">
                                <rect x="2" y="1" width="2" height="8" fill="currentColor" />
                                <rect x="4" y="2" width="2" height="6" fill="currentColor" />
                                <rect x="6" y="3" width="2" height="4" fill="currentColor" />
                                <rect x="8" y="4" width="1" height="2" fill="currentColor" />
                              </svg>
                            )}
                          </button>

                          <button
                            type="button"
                            className="top-bgm-btn"
                            aria-label={lang === 'en' ? 'Next Track' : lang === 'ja' ? '次の曲' : '下一首'}
                            title={lang === 'en' ? 'Next Track' : lang === 'ja' ? '次の曲' : '下一首'}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleBgmNext?.();
                            }}
                          >
                            <svg width="10" height="10" viewBox="0 0 10 10" shapeRendering="crispEdges" aria-hidden="true">
                              <rect x="1" y="2" width="2" height="6" fill="currentColor" />
                              <rect x="3" y="3" width="2" height="4" fill="currentColor" />
                              <rect x="5" y="4" width="2" height="2" fill="currentColor" />
                              <rect x="7.5" y="2" width="1.5" height="6" fill="currentColor" />
                            </svg>
                          </button>

                          <button
                            type="button"
                            className={`top-bgm-btn is-mode-btn is-mode-${modeNow}`}
                            aria-label={modeTitle}
                            title={modeTitle}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleBgmCycleMode?.();
                            }}
                          >
                            {modeNow === 'shuffle' ? (
                              <svg width="10" height="10" viewBox="0 0 10 10" shapeRendering="crispEdges" aria-hidden="true">
                                <rect x="1" y="2" width="2" height="1" fill="currentColor" />
                                <rect x="3" y="3" width="1" height="1" fill="currentColor" />
                                <rect x="4" y="4" width="2" height="2" fill="currentColor" />
                                <rect x="6" y="6" width="1" height="1" fill="currentColor" />
                                <rect x="7" y="7" width="2" height="1" fill="currentColor" />
                                <rect x="1" y="7" width="2" height="1" fill="currentColor" />
                                <rect x="3" y="6" width="1" height="1" fill="currentColor" />
                                <rect x="6" y="3" width="1" height="1" fill="currentColor" />
                                <rect x="7" y="2" width="2" height="1" fill="currentColor" />
                                <rect x="8" y="1" width="1" height="3" fill="currentColor" />
                                <rect x="8" y="6" width="1" height="3" fill="currentColor" />
                              </svg>
                            ) : (
                              <svg width="10" height="10" viewBox="0 0 10 10" shapeRendering="crispEdges" aria-hidden="true">
                                <rect x="2" y="2" width="6" height="1" fill="currentColor" />
                                <rect x="7" y="1" width="1" height="3" fill="currentColor" />
                                <rect x="1" y="3" width="1" height="3" fill="currentColor" />
                                <rect x="2" y="7" width="6" height="1" fill="currentColor" />
                                <rect x="2" y="6" width="1" height="3" fill="currentColor" />
                                <rect x="8" y="4" width="1" height="3" fill="currentColor" />
                                {modeNow === 'single_loop' && (
                                  <rect x="4.5" y="4" width="1" height="2" fill="currentColor" />
                                )}
                              </svg>
                            )}
                            <span>{modeShortLabel}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })()}
                />
                </div>
                {autoNavActiveLabel && (
                  <div className="surv-top-nav-strip">
                    <div
                      className="surv-top-nav-target"
                      onClick={() => {
                        sound.play('confirm');
                        toggleWorldMap();
                      }}
                      title={H(lang, '正在前往：{name}（点击打开地图）', { name: lang === 'zh' ? autoNavActiveLabel : trWorldOverlayText(lang, autoNavActiveLabel) })}
                    >
                      <span className="surv-top-nav-compass">🧭</span>
                      <span className="surv-top-nav-name">{tr(lang, 'navGoingTo')} {autoNavActiveLabel}</span>
                    </div>
                    <div className="surv-top-nav-right">
                      {autoNavDistM !== null && autoNavDistM !== undefined && (
                        <strong className="surv-top-nav-dist" title={tr(lang, 'navDist')}>
                          {tr(lang, 'navDist')} {formatHudDistance(autoNavDistM)}
                        </strong>
                      )}
                      {autoNavEtaSec !== null && autoNavEtaSec !== undefined && (
                        <span
                          className="surv-top-nav-eta"
                          title="ETA"
                        >
                          ⏱ {formatHudEta(autoNavEtaSec, lang)}
                        </span>
                      )}
                      <button
                        type="button"
                        className="surv-top-nav-cancel"
                        onClick={() => stopAutoNavRef.current(false)}
                        title={tr(lang, 'navCancel')}
                      >
                        {tr(lang, 'navCancel')}
                      </button>
                    </div>
                  </div>
                )}
                {hud.anomalyHazard && (
                  <div
                    role="status"
                    style={{
                      marginTop: 6,
                      padding: '4px 10px',
                      background: 'rgba(130, 18, 28, 0.92)',
                      border: `2px solid ${hud.anomalyHazard.accentColor || '#ff6b6b'}`,
                      color: '#fff5f5',
                      fontSize: 11,
                      fontWeight: 800,
                      letterSpacing: '0.02em',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                      boxShadow: '0 2px 0 #161420',
                    }}
                  >
                    <span>⚠️ {tr(lang, 'hazardZonePrefix')} · {hud.anomalyHazard.zoneName}</span>
                    <span style={{ color: '#ffe066' }}>
                      {hud.anomalyHazard.shortTag} {hud.anomalyHazard.causeLabel} ({tr(lang, 'hazardHpLoss')})
                    </span>
                  </div>
                )}
              </div>

              {/* Relocated Centered Active Buff, Weather Override, Focus Target & Mercy Status Strip directly beneath Top-Center Header */}
              {((hud.activeBuffs && hud.activeBuffs.length > 0) || hud.focusedTargetName || hud.mercyMode) && (
                <div
                  className="surv-center-buff-strip"
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'center',
                    alignItems: 'center',
                    gap: 4,
                    marginTop: 5,
                    pointerEvents: 'none',
                  }}
                >
                  {hud.focusedTargetName && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 3,
                        padding: '1.5px 7px',
                        fontSize: 10,
                        fontWeight: 900,
                        color: '#fff',
                        backgroundColor: '#e03131',
                        border: '1.5px solid #161420',
                        boxShadow: '1.5px 1.5px 0 #161420',
                        lineHeight: 1.25,
                      }}
                    >
                      🎯 {lang === 'en' ? 'Target:' : lang === 'ja' ? 'ロック:' : '锁定：'}{hud.focusedTargetName}
                    </span>
                  )}
                  {hud.mercyMode && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 3,
                        padding: '1.5px 7px',
                        fontSize: 10,
                        fontWeight: 900,
                        color: '#0b1320',
                        backgroundColor: '#69db7c',
                        border: '1.5px solid #161420',
                        boxShadow: '1.5px 1.5px 0 #161420',
                        lineHeight: 1.25,
                      }}
                    >
                      🤝 {lang === 'en' ? 'Mercy' : lang === 'ja' ? 'みねうち' : '手下留情'}
                    </span>
                  )}
                  {(hud.activeBuffs ?? []).map((bf: { label: string; sec: number; color: string }) => (
                    <span
                      key={bf.label}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 3,
                        padding: '1.5px 7px',
                        fontSize: 10,
                        fontWeight: 900,
                        color: bf.color === '#ffd43b' || bf.color === '#66d9e8' ? '#161420' : '#ffffff',
                        backgroundColor: bf.color,
                        border: '1.5px solid #161420',
                        boxShadow: '1.5px 1.5px 0 #161420',
                        lineHeight: 1.25,
                      }}
                    >
                      {trHudBuffLabel(lang, bf.label)}
                      {bf.sec > 0 ? ` ${bf.sec}s` : ''}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Top-Right: Large Bare Pixel-Art Icon Action Buttons (No Box Background!) */}
            <div className="hud-col-right">
              <div className="surv-right-stats">
                <button
                  type="button"
                  className="surv-top-btn is-lg is-tactics"
                  onClick={() => onOpenPokemonManager('tactics', true)}
                  aria-label={lang === 'en' ? 'Tactics Terminal' : lang === 'ja' ? '戦術ターミナル' : '战术终端'}
                  title={lang === 'en' ? 'Tactics (formation, targeting & moves)' : lang === 'ja' ? '戦術設定（陣形・ターゲット・技）' : '战术终端（调整阵型、目标策略与随从技能）'}
                >
                  <PixelIcon name="tactics_command" size={64} className="top-hud-bare-svg" />
                  <HudKeycapBadge spec={badgeFor('tactics')} variant="top" />
                </button>
                <button
                  type="button"
                  className="surv-top-btn is-lg is-care-btn"
                  onClick={() => onOpenPokemonManager('home', true)}
                  aria-label={lang === 'en' ? 'Handheld Care & Box' : lang === 'ja' ? '携帯機ケア＆ボックス' : '掌机球舱'}
                  title={lang === 'en' ? 'Handheld Care & Poké Box' : lang === 'ja' ? '携帯機ケア＆ボックス管理' : '掌机球舱与球盒管理'}
                >
                  <TrimmedSpriteImg
                    src={activeRoom.ballSprite}
                    alt={lang === 'en' ? 'Handheld' : lang === 'ja' ? '携帯機' : '掌机球舱'}
                    size={70}
                    fillRatio={0.9}
                    className="top-hud-bare-icon"
                  />
                  <HudKeycapBadge spec={badgeFor('care')} variant="top" />
                </button>
                <WorldMenuButton
                  onClick={() => onOpenPokemonManager('menu', true)}
                  label={lang === 'en' ? 'Trainer Menu & Settings' : lang === 'ja' ? 'メニュー＆設定' : '训练家菜单与设置'}
                  title={lang === 'en' ? 'Trainer Menu & Settings (Camera view in Settings)' : lang === 'ja' ? 'メニュー＆システム設定（視点切替可）' : '训练家菜单与系统设置（镜头视角可在设置中切换）'}
                  hotkeyBadge={badgeFor('menu')}
                />
              </div>

              {!resultModal && !externalPaused && (
                <WorldMapHud
                  lang={lang}
                  biome={selectedBiome}
                  regionName={regionMeta.name}
                  snapshot={mapSnapshot}
                  onToggleExpand={toggleWorldMap}
                />
              )}
            </div>
          </div>

          {/* Unified Top-Center Overlay Stack: Boss HP Bar + Event Toast Banner never overlap! */}
          {(hud.bossAliveName ||
            (bannerMsg && !externalPaused && !levelChoices && !shopOpen && !resultModal && !captureOffer)) && (
            <div
              className={`surv-top-center-stack ${
                autoNavActiveLabel ||
                hud.anomalyHazard ||
                (hud.activeBuffs && hud.activeBuffs.length > 0) ||
                hud.focusedTargetName ||
                hud.mercyMode
                  ? 'has-extra-top-row'
                  : ''
              }`}
            >
              {hud.bossAliveName && (
                <div
                  className="surv-boss-bar is-wide"
                  style={{ opacity: prefs.bossBarOpacity / 100 }}
                >
                  <div className="surv-boss-bar-head">
                    <span>{trWorldOverlayText(lang, hud.bossAliveName)}</span>
                    <em>
                      {prefs.bossHpMode === 'hp'
                        ? `${hud.bossHp.toLocaleString()} / ${hud.bossMaxHp.toLocaleString()}`
                        : `${hud.bossHpPct}%`}
                    </em>
                  </div>
                  <div className="boss-hp-track">
                    <div className="boss-hp-fill" style={{ width: `${hud.bossHpPct}%` }} />
                  </div>
                </div>
              )}

              {bannerMsg && !externalPaused && !levelChoices && !shopOpen && !resultModal && !captureOffer && (
                <div className={`surv-event-banner is-wide is-top-banner ${!prefs.largeBanners ? 'is-compact' : ''}`}>
                  {trBattleBannerMsg(lang, bannerMsg)}
                </div>
              )}
            </div>
          )}

          {/* Optional Live FPS Counter & Kill Combo Streak Badges */}
          {prefs.showFps && (
            <div className="surv-fps-badge">{hud.fps} FPS</div>
          )}
          <div className="surv-right-center-stack">
            {prefs.showComboCounter && hud.combo >= 1 && (
              <div className="surv-combo-badge">
                <em>{tr(lang, 'comboStreak')}</em>
                <strong>×{hud.combo}</strong>
              </div>
            )}

            {/* Mobile-Only Right-Edge Ready-Action Slide-In Prompts (Tera Burst / Weather / Instant Skill -> Tap to Cast, Auto-Slide Right to Hide!) */}
            {!externalPaused && !levelChoices && !shopOpen && !resultModal && !captureOffer && mobileReadyState.items.length > 0 && (
              <div className="surv-mobile-ready-rail" aria-live="polite">
                {mobileReadyState.items.map((item) => {
                  const ico = DOCK_PIXEL_ICONS[item.icon];
                  const isTera = item.kind === 'tera';
                  return (
                    <button
                      key={item.key}
                      type="button"
                      className={`mobile-ready-pill ${isTera ? 'is-tera' : 'is-cmd'} ${item.phase === 'hiding' ? 'is-hiding' : ''}`}
                      style={{ '--ready-accent': item.accentColor } as React.CSSProperties}
                      aria-label={isTera ? `${item.name} Tera Burst` : `${item.name} Skill`}
                      onClick={(e) => {
                        e.stopPropagation();
                        triggerBattleActionRef.current?.(
                          isTera ? 'bond_burst' : 'follower_cmd',
                          undefined,
                          item.followerId,
                        );
                        setMobileReadyState((prev) => dismissMobileReadyPrompt(prev, item.key));
                      }}
                    >
                      <span className="mobile-ready-ava">
                        <TrimmedSpriteImg src={item.sprite} alt={trSpeciesName(lang, item.name)} size={24} fillRatio={0.9} />
                      </span>
                      <span className="mobile-ready-ico">
                        <PixelGrid grid={ico.grid} palette={ico.palette} size={15} />
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Interactive World & NPC Prompts now render directly beside the target in 3D space via ArenaTownSocialAndBusOverlay! */}

          {/* Mobile-Only Floating Dynamic Left-Area 360° Joystick (Hidden when idle & hidden on Desktop!) */}
          {!externalPaused && !levelChoices && !shopOpen && !resultModal && !captureOffer && (
            <div
              className="vpad-touch-zone"
              aria-label={lang === 'en' ? 'Left Touch Movement Joystick' : lang === 'ja' ? '左タッチ移動スティック' : '左侧触控移动区域'}
              onPointerDown={(e) => {
                e.stopPropagation();
                if (vPadPointerRef.current !== null) return;
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {}
                vPadPointerRef.current = e.pointerId;
                startVirtualPad(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());
              }}
              onPointerMove={(e) => {
                if (vPadPointerRef.current === e.pointerId) {
                  e.stopPropagation();
                  updateVirtualPad(e.clientX, e.clientY);
                }
              }}
              onPointerUp={(e) => {
                if (vPadPointerRef.current === e.pointerId) {
                  e.stopPropagation();
                  try {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  } catch {}
                  resetVirtualPad();
                }
              }}
              onPointerCancel={(e) => {
                if (vPadPointerRef.current === e.pointerId) {
                  resetVirtualPad();
                }
              }}
              onLostPointerCapture={(e) => {
                if (vPadPointerRef.current === e.pointerId) {
                  resetVirtualPad();
                }
              }}
            >
              {vPad.active && (
                <div
                  className="vpad-360 is-active is-floating"
                  style={{
                    left: `${vPad.originX}px`,
                    top: `${vPad.originY}px`,
                  }}
                >
                  <span className="omni-cross-v" aria-hidden="true" />
                  <span className="omni-cross-h" aria-hidden="true" />
                  <span className="omni-diag omni-ul" aria-hidden="true" />
                  <span className="omni-diag omni-ur" aria-hidden="true" />
                  <span className="omni-diag omni-dl" aria-hidden="true" />
                  <span className="omni-diag omni-dr" aria-hidden="true" />
                  <div
                    className="omni-puck"
                    style={{ transform: `translate(${vPad.x}px, ${vPad.y}px)` }}
                  >
                    <span className="omni-puck-dimple" />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Proximity Knocked-Out Monster Capture Bar (Walk near downed Boss / Rare / Shiny on the grass!) */}
          {nearbyKoTarget && !externalPaused && !levelChoices && !shopOpen && !resultModal && (
            <div className="surv-ko-prompt">
              <div className="ko-prompt-left">
                <div className="ko-prompt-thumb">
                  <TrimmedSpriteImg src={nearbyKoTarget.sprite} alt={trSpeciesName(lang, nearbyKoTarget.name)} size={46} fillRatio={0.86} />
                </div>
                <div className="ko-prompt-meta">
                  <div className="ko-prompt-title">
                    {nearbyKoTarget.isShiny && (
                      <span className="ko-badge is-shiny">
                        {lang === 'zh' ? '★异色' : lang === 'ja' ? '★色違い' : '★SHINY'}
                      </span>
                    )}
                    {MONSTER_QUALITY_META[nearbyKoTarget.quality].label && (
                      <span
                        className="ko-badge"
                        style={{ backgroundColor: MONSTER_QUALITY_META[nearbyKoTarget.quality].color }}
                      >
                        {trWorldOverlayText(lang, MONSTER_QUALITY_META[nearbyKoTarget.quality].label)}
                      </span>
                    )}
                    <strong>{trWorldOverlayText(lang, nearbyKoTarget.name)}</strong>
                    <em>Lv.{nearbyKoTarget.level}</em>
                  </div>
                  <small>
                    {lang === 'zh'
                      ? `倒地昏迷 · 身高 ${nearbyKoTarget.heightM}m · 体重 ${nearbyKoTarget.weightKg}kg`
                      : lang === 'ja'
                        ? `気絶中 · 高さ ${nearbyKoTarget.heightM}m · 重さ ${nearbyKoTarget.weightKg}kg`
                        : `KO’d · HT ${nearbyKoTarget.heightM}m · WT ${nearbyKoTarget.weightKg}kg`}
                  </small>
                </div>
              </div>
              <div className="ko-prompt-actions">
                <button
                  type="button"
                  className="ko-btn is-catch"
                  {...bindMultiTouchAction(() => triggerBattleActionRef.current?.('capture_ko', nearbyKoTarget.enemyId))}
                >
                  <PixelItemImg src={activeBallMeta.ballSprite} size={18} />
                  <span>{lang === 'zh' ? `${activeBallMeta.shortName}收服` : lang === 'ja' ? 'ゲット' : 'Catch'}</span>
                  <span className="surv-interact-key">E</span>
                </button>
                <button
                  type="button"
                  className="ko-btn is-pass"
                  {...bindMultiTouchAction(() => triggerBattleActionRef.current?.('dismiss_ko', nearbyKoTarget.enemyId))}
                >
                  <PixelIcon name="paw" size={12} />
                  <span>{lang === 'en' ? 'Pass' : lang === 'ja' ? '見送る' : '放走'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Bottom-Right MOBA-Style Radial Action Wheel (1.4x Large Tight-Fill Pixel Buttons!) */}
          {!externalPaused && !levelChoices && !shopOpen && !resultModal && !captureOffer && (
            <div className="surv-moba-wheel">
              {!mountPickerOpen && (
                <>
              {/* Outer Left Satellite (82x82): Throw Poké Ball + Long-Press Left Ball Switcher */}
              <div ref={ballAnchorRef} className="moba-ball-anchor">
                {ballPickerOpen && (
                  <div
                    className="moba-ball-picker is-icon-only"
                    role="listbox"
                    aria-label={H(lang, '切换持有的精灵球')}
                    onPointerDown={(e) => e.stopPropagation()}
                  >
                    {ownedBalls.map((rm) => {
                      const stat = POKEBALL_CATCH_STATS[rm.id] ?? POKEBALL_CATCH_STATS.pokeball_room;
                      const avail = getBallAvailability(save, rm.id);
                      const isCur = rm.id === activeBallMeta.id;
                      const qtyText = rm.id === 'pokeball_room' ? '∞' : `×${avail.total}`;
                      return (
                        <button
                          key={rm.id}
                          type="button"
                          role="option"
                          aria-selected={isCur}
                          aria-label={`${H(lang, rm.shortName)}（${H(lang, stat.desc)}，${qtyText}）`}
                          data-ball-id={rm.id}
                          className={`moba-ball-opt is-icon-only ${isCur ? 'is-active' : ''} ${stat.guaranteed ? 'is-master' : ''}`}
                          style={{ '--ball-accent': stat.accent } as React.CSSProperties}
                          onClick={(e) => {
                            e.stopPropagation();
                            choosePokeball(rm.id);
                          }}
                          title={`${H(lang, rm.shortName)} · ${H(lang, stat.desc)} · ${qtyText}`}
                        >
                          <TrimmedSpriteImg src={rm.ballSprite} alt={H(lang, rm.shortName)} size={38} fillRatio={0.9} />
                        </button>
                      );
                    })}
                  </div>
                )}

                {ownedBalls.length > 1 && (
                  <button
                    type="button"
                    className={`moba-ball-switch-arc ${ballPickerOpen ? 'is-open' : ''}`}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      sound.play(ballPickerOpen ? 'cancel' : 'cursor');
                      setBallPickerOpen((v) => !v);
                    }}
                    aria-label={
                      ballPickerOpen
                        ? lang === 'en' ? 'Collapse Poké Ball Picker' : lang === 'ja' ? 'ボール一覧を閉じる' : '收起精灵球切换栏'
                        : lang === 'en' ? 'Open Poké Ball Picker' : lang === 'ja' ? 'ボール一覧を開く' : '展开精灵球切换栏'
                    }
                    aria-expanded={ballPickerOpen}
                    title={
                      ballPickerOpen
                        ? lang === 'en' ? 'Collapse Poké Ball Picker' : lang === 'ja' ? 'ボール一覧を閉じる' : '收起精灵球切换栏'
                        : lang === 'en' ? 'Switch active Poké Ball' : lang === 'ja' ? 'ボール切替' : '切换持有的精灵球'
                    }
                  >
                    <svg
                      viewBox="0 0 7 24"
                      shapeRendering="crispEdges"
                      aria-hidden="true"
                    >
                      <path
                        className="moba-ball-arc-hit"
                        d={MOBA_BALL_ARC_PATHS.hit}
                        fill="transparent"
                      />
                      <path
                        className="moba-ball-arc-k"
                        d={MOBA_BALL_ARC_PATHS.K}
                        fill="#12101a"
                      />
                      <path
                        className="moba-ball-arc-h"
                        d={MOBA_BALL_ARC_PATHS.H}
                        fill="#fff9db"
                      />
                      <path
                        className="moba-ball-arc-f"
                        d={MOBA_BALL_ARC_PATHS.F}
                        fill="#ffe066"
                      />
                      <path
                        className="moba-ball-arc-s"
                        d={MOBA_BALL_ARC_PATHS.S}
                        fill="#f0b429"
                      />
                    </svg>
                  </button>
                )}

                <button
                  type="button"
                  className={`moba-btn is-pixel-circle is-aux-jump is-ball ${hud.actionCds.ball > 0 ? 'is-cd' : ''} ${nearbyKoTarget ? 'is-pulse' : ''} ${ballPickerOpen ? 'is-picker-open' : ''}`}
                  style={{ '--ball-accent': activeBallStat.accent } as React.CSSProperties}
                  onPointerDown={handleBallBtnPointerDown}
                  onPointerUp={handleBallBtnPointerUp}
                  onPointerCancel={handleBallBtnPointerCancel}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    sound.play('cursor');
                    setBallPickerOpen((v) => !v);
                  }}
                  aria-label={lang === 'en' ? 'Throw Poké Ball' : lang === 'ja' ? 'ボールを投げる' : '投球'}
                  title={lang === 'en' ? 'Tap to throw Poké Ball · Hold to switch ball' : lang === 'ja' ? 'タップで投球・長押しでボール切替' : `${activeBallMeta.shortName}（${activeBallStat.desc}）· 点按投球，长按或点左侧弧线切换精灵球`}
                >
                  <PixelGrid
                    grid={MOBA_CIRCLE_GRID}
                    palette={MOBA_CIRCLE_PALETTES.ball}
                    size={82}
                    className="moba-circle-bg"
                  />
                  <TrimmedSpriteImg
                    src={activeBallMeta.ballSprite}
                    alt={H(lang, activeBallMeta.shortName)}
                    size={54}
                    fillRatio={0.9}
                    className="moba-icon-fill"
                  />
                  {hud.actionCds.ball > 0 ? (
                    <em className="moba-badge">{Math.ceil(hud.actionCds.ball)}s</em>
                  ) : (
                    activeBallMeta.id !== 'pokeball_room' && (
                      <em className="moba-badge is-ball-tag">{activeBallStat.tag}</em>
                    )
                  )}
                  <HudKeycapBadge spec={badgeFor('ball')} variant="wheel" />
                </button>
              </div>

              {/* Arc Satellite 1 (0° Inner-Left): Full-MP Team Salvo */}
              <button
                type="button"
                className={`moba-btn is-pixel-circle is-sat is-sat-0 is-salvo ${hud.actionCds.salvo > 0 ? 'is-cd' : ''}`}
                disabled={hud.actionCds.salvo > 0}
                {...bindMultiTouchAction(() => triggerBattleActionRef.current?.('salvo'), hud.actionCds.salvo > 0)}
                aria-label={
                  lang === 'en'
                    ? 'Squad Awakening (Mega / G-Max / Tera)'
                    : lang === 'ja'
                      ? '全隊真形態覚醒（メガ・キョダイ・テラス）'
                      : '真形态觉醒齐射（Mega / 超极巨 / 太晶）'
                }
                title={
                  lang === 'en'
                    ? 'Squad Awakening (12s): Mega Evolution, Gigantamax & Terastallization + instant signature salvo!'
                    : lang === 'ja'
                      ? '全隊真形態覚醒（12秒）：メガシンカ・キョダイマックス・テラスタル解放＆必殺技一斉発射！'
                      : '真形态觉醒齐射（12秒）：全队变身官方 Mega / 超极巨 / 太晶真形态并同步释放招牌绝招！'
                }
              >
                <PixelGrid
                  grid={MOBA_CIRCLE_GRID}
                  palette={MOBA_CIRCLE_PALETTES.salvo}
                  size={82}
                  className="moba-circle-bg"
                />
                <PixelIcon name="salvo_barrage" size={50} className="moba-icon-fill" />
                {hud.actionCds.salvo > 0 && (
                  <em className="moba-badge">{Math.ceil(hud.actionCds.salvo)}s</em>
                )}
                <HudKeycapBadge spec={badgeFor('salvo')} variant="wheel" />
              </button>

              {/* Arc Satellite 2 (45° Upper-Left): Expandable Quick Battle Item Picker (Super Potion / Lum Cure / Power Candy / Meals!) */}
              <div ref={itemAnchorRef} className="moba-item-anchor">
                {itemPickerOpen && (
                  <div
                    className="moba-ball-picker is-icon-only"
                    role="listbox"
                    aria-label={H(lang, '切换快捷战斗物品')}
                    onPointerDown={(e) => e.stopPropagation()}
                  >
                    {QUICK_BATTLE_ITEMS_3D.map((item) => {
                      const isCur = item.id === activeQuickItem.id;
                      const qtyBadge = item.usesHealCharge
                        ? `×${hud.healCharges}`
                        : item.coinCost
                          ? `${item.coinCost}G`
                          : H(lang, '免费');
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="option"
                          aria-selected={isCur}
                          aria-label={`${H(lang, item.shortName)}（${H(lang, item.desc)}，${qtyBadge}）`}
                          className={`moba-ball-opt is-icon-only ${isCur ? 'is-active' : ''}`}
                          style={{ '--ball-accent': item.accent } as React.CSSProperties}
                          onClick={(e) => {
                            e.stopPropagation();
                            sound.play('confirm');
                            setSelectedQuickItemId?.(item.id);
                            setItemPickerOpen?.(false);
                            showBanner(H(lang, '🎒 已切换默认快捷物品为【{name}】（{desc}）', { name: H(lang, item.shortName), desc: H(lang, item.desc) }), 2200);
                          }}
                          title={H(lang, '{name}（{qty}）· {desc}', { name: H(lang, item.shortName), qty: qtyBadge, desc: H(lang, item.desc) })}
                        >
                          <TrimmedSpriteImg src={item.sprite} alt={H(lang, item.shortName)} size={38} fillRatio={0.9} />
                        </button>
                      );
                    })}
                  </div>
                )}

                <button
                  type="button"
                  className={`moba-ball-switch-arc ${itemPickerOpen ? 'is-open' : ''}`}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    sound.play(itemPickerOpen ? 'cancel' : 'cursor');
                    setItemPickerOpen?.((v) => !v);
                  }}
                  aria-label={
                    itemPickerOpen
                      ? lang === 'en' ? 'Collapse Quick Item Picker' : lang === 'ja' ? 'アイテム一覧を閉じる' : '收起快捷物品切换栏'
                      : lang === 'en' ? 'Open Quick Item Picker' : lang === 'ja' ? 'アイテム一覧を開く' : '展开快捷物品切换栏'
                  }
                  aria-expanded={Boolean(itemPickerOpen)}
                  title={
                    itemPickerOpen
                      ? lang === 'en' ? 'Collapse Quick Item Picker' : lang === 'ja' ? 'アイテム一覧を閉じる' : '收起快捷物品切换栏'
                      : lang === 'en' ? 'Switch quick battle item' : lang === 'ja' ? 'クイックアイテム切替' : '切换默认战斗物品（伤药/解药/强化糖/料理）'
                  }
                >
                  <svg viewBox="0 0 7 24" shapeRendering="crispEdges" aria-hidden="true">
                    <path className="moba-ball-arc-hit" d={MOBA_BALL_ARC_PATHS.hit} fill="transparent" />
                    <path className="moba-ball-arc-k" d={MOBA_BALL_ARC_PATHS.K} fill="#12101a" />
                    <path className="moba-ball-arc-h" d={MOBA_BALL_ARC_PATHS.H} fill="#d3f9d8" />
                    <path className="moba-ball-arc-f" d={MOBA_BALL_ARC_PATHS.F} fill="#69db7c" />
                    <path className="moba-ball-arc-s" d={MOBA_BALL_ARC_PATHS.S} fill="#2f9e44" />
                  </svg>
                </button>

                <button
                  type="button"
                  className={`moba-btn is-pixel-circle is-sat is-sat-45 is-heal ${activeItemDisabled ? 'is-cd' : ''} ${itemPickerOpen ? 'is-picker-open' : ''}`}
                  disabled={activeItemDisabled}
                  {...bindMultiTouchAction(
                    () => triggerBattleActionRef.current?.('use_quick_item'),
                    activeItemDisabled,
                  )}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    sound.play('cursor');
                    setItemPickerOpen?.((v) => !v);
                  }}
                  aria-label={lang === 'en' ? 'Quick Item' : lang === 'ja' ? 'クイックアイテム' : '伤药'}
                  title={lang === 'en' ? 'Use quick battle item (tap left arc to swap)' : lang === 'ja' ? 'バトルアイテム使用（左弧で切替）' : `${activeQuickItem.shortName}：${activeQuickItem.desc}（点左侧弧线切换其他物品）`}
                >
                  <PixelGrid
                    grid={MOBA_CIRCLE_GRID}
                    palette={MOBA_CIRCLE_PALETTES.heal}
                    size={82}
                    className="moba-circle-bg"
                  />
                  <TrimmedSpriteImg
                    src={activeQuickItem.sprite}
                    alt={H(lang, activeQuickItem.shortName)}
                    size={54}
                    fillRatio={0.9}
                    className="moba-icon-fill"
                  />
                  <em className="moba-badge">
                    {activeItemCd > 0
                      ? `${Math.ceil(activeItemCd)}s`
                      : activeQuickItem.usesHealCharge
                        ? `×${hud.healCharges}`
                        : activeQuickItem.coinCost
                          ? `${activeQuickItem.coinCost}G`
                          : activeQuickItem.tag}
                  </em>
                  <HudKeycapBadge spec={badgeFor('quick_item')} variant="wheel" />
                </button>
              </div>

              {/* Arc Satellite 3 (90° Top): Tactical Whistle Recall & Perfect Dodge (replaces old Boost button!) */}
              <button
                type="button"
                className={`moba-btn is-pixel-circle is-sat is-sat-90 is-boost ${(hud.actionCds.whistle ?? 0) > 0 ? 'is-cd' : ''}`}
                disabled={(hud.actionCds.whistle ?? 0) > 0}
                {...bindMultiTouchAction(
                  () => triggerBattleActionRef.current?.('recall_dodge'),
                  (hud.actionCds.whistle ?? 0) > 0,
                )}
                aria-label={tr(lang, 'whistleAria')}
                title={tr(lang, 'whistleAria')}
              >
                <PixelGrid
                  grid={MOBA_CIRCLE_GRID}
                  palette={MOBA_CIRCLE_PALETTES.boost}
                  size={82}
                  className="moba-circle-bg"
                />
                <TrimmedSpriteImg
                  src="/sprites/items/soothe-bell.png"
                  alt={tr(lang, 'whistleAria')}
                  size={50}
                  fillRatio={0.88}
                  className="moba-icon-fill"
                />
                <em className="moba-badge">
                  {(hud.actionCds.whistle ?? 0) > 0 ? `${Math.ceil(hud.actionCds.whistle ?? 0)}s` : tr(lang, 'whistleBtn')}
                </em>
                <HudKeycapBadge spec={badgeFor('whistle')} variant="wheel" />
              </button>
                </>
              )}

              {/* Primary Corner Main Button (112x112): Jump / Double-Tap Flight + Long-Press Left Rideable Mount Picker! */}
              <div ref={jumpAnchorRef} style={{ position: 'static' }}>
                {mountPickerOpen && (
                  <div
                    className="moba-ball-picker is-icon-only"
                    role="listbox"
                    aria-label={H(lang, '选择可骑乘的宝可梦')}
                    style={{
                      position: 'absolute',
                      right: 122,
                      bottom: 24,
                      top: 'auto',
                      transform: 'none',
                      zIndex: 24,
                    }}
                    onPointerDown={(e) => e.stopPropagation()}
                  >
                    {(rawCtx as any).rideMode !== 'walk' && (
                      <button
                        type="button"
                        role="option"
                        data-mount-idx="walk"
                        aria-selected={false}
                        aria-label={H(lang, '收起坐骑恢复徒步')}
                        className="moba-ball-opt is-icon-only"
                        style={{ '--ball-accent': '#adb5bd', fontSize: 11, fontWeight: 900, color: '#fffdf5' } as React.CSSProperties}
                        onClick={(e) => {
                          e.stopPropagation();
                          chooseMountFromPicker(null);
                        }}
                        title={tr(lang, 'walkBtn')}
                      >
                        {tr(lang, 'walkBtn')}
                      </button>
                    )}
                    {rideableMountOptions.length === 0 && (
                      <div
                        style={{
                          padding: '6px 10px',
                          background: 'rgba(18,16,26,0.92)',
                          border: '2px solid #495057',
                          color: '#dee2e6',
                          fontSize: 11,
                          fontWeight: 800,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {tr(lang, 'noRideableMounts')}
                      </div>
                    )}
                    {rideableMountOptions.map((opt, mIdx) => {
                      const isCurMount =
                        (rawCtx as any).rideMode !== 'walk' &&
                        (rawCtx as any).preferredMountSpecies === opt.species;
                      const domTag =
                        opt.domain === 'sky'
                          ? tr(lang, 'mountDomSky')
                          : opt.isAmphibious
                            ? tr(lang, 'mountDomAmphib')
                            : opt.domain === 'water'
                              ? tr(lang, 'mountDomWater')
                              : tr(lang, 'mountDomLand');
                      const domColor =
                        opt.domain === 'sky'
                          ? '#22b8cf'
                          : opt.isAmphibious
                            ? '#0ca678'
                            : opt.domain === 'water'
                              ? '#339af0'
                              : '#f76707';
                      const hasDoubleJump = opt.domain === 'land' && opt.maxJumps >= 2;
                      return (
                        <button
                          key={`${opt.species}-${opt.stage}-${opt.domain}`}
                          type="button"
                          role="option"
                          data-mount-idx={String(mIdx)}
                          aria-selected={isCurMount}
                          aria-label={lang === 'zh' ? `骑乘 ${opt.name}（${opt.favoredTerrainSummary} · ${opt.speedSummary}）` : H(lang, '骑乘 {name}（{tag}）', { name: trSpeciesName(lang, opt.name), tag: domTag })}
                          className={`moba-ball-opt is-icon-only ${isCurMount ? 'is-active' : ''}`}
                          style={{ '--ball-accent': domColor, position: 'relative' } as React.CSSProperties}
                          onClick={(e) => {
                            e.stopPropagation();
                            chooseMountFromPicker(opt);
                          }}
                          title={lang === 'zh' ? `骑乘「${opt.name}」[${domTag}] · ${opt.favoredTerrainSummary} · ${opt.mobilityTags.join(' / ')} · ${opt.speedSummary}` : H(lang, '骑乘「{name}」[{tag}]', { name: trSpeciesName(lang, opt.name), tag: domTag })}
                        >
                          <TrimmedSpriteImg src={opt.spriteUrl} alt={trSpeciesName(lang, opt.name)} size={40} fillRatio={0.9} />
                          {hasDoubleJump && (
                            <span
                              style={{
                                position: 'absolute',
                                left: 1,
                                top: 1,
                                fontSize: 8,
                                fontWeight: 900,
                                lineHeight: '10px',
                                padding: '0 2px',
                                background: '#1c1926',
                                color: '#ffd43b',
                                border: '1px solid #ffd43b',
                                pointerEvents: 'none',
                              }}
                            >
                              {tr(lang, 'doubleJumpTag')}
                            </span>
                          )}
                          <span
                            style={{
                              position: 'absolute',
                              right: 1,
                              bottom: 1,
                              fontSize: 9,
                              fontWeight: 900,
                              lineHeight: '11px',
                              padding: '0 2px',
                              background: domColor,
                              color: '#fff',
                              border: '1px solid #12101a',
                              pointerEvents: 'none',
                            }}
                          >
                            {domTag}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                <WorldJumpButton
                  lang={lang}
                  isFlying={(rawCtx as any).rideMode === 'fly' || (rawCtx as any).rideMode === 'jet'}
                  hotkeyBadge={badgeFor('jump')}
                  handlers={{
                    onPointerDown: handleJumpBtnPointerDown,
                    onPointerUp: handleJumpBtnPointerUp,
                    onPointerCancel: handleJumpBtnPointerCancel,
                    onContextMenu: (e) => {
                      e.preventDefault();
                      setBallPickerOpen(false);
                      setItemPickerOpen?.(false);
                      sound.play('cursor');
                      setMountPickerOpen((v) => !v);
                    },
                  }}
                />
              </div>
            </div>
          )}

          {/* Cinematic Close-Up Poké Ball Capture Cutscene Overlay (Throw -> Crimson Absorb -> 3 Wobbles -> Starburst!) */}
          {/* Pure 3D Close-Up Capture Cinema Bars (Zero popup box! After 3D ball catches, opens our REAL MAIN HandheldConsole!) */}
          {captureCutscene && !resultModal && (() => {
            const capTargetName = trSpeciesName(lang, captureCutscene.name);
            const capBallName = captureCutscene.ballName
              ? trWorldOverlayText(lang, captureCutscene.ballName)
              : lang === 'en' ? 'Poké Ball' : lang === 'ja' ? 'モンスターボール' : '精灵球';
            return (
            <div className={`surv-capture-cutscene is-phase-${captureCutscene.phase}`}>
              <div className="cap-letterbox is-top" />
              <div className="cap-cinema-subtitle">
                {captureCutscene.phase === 'throw' &&
                  (lang === 'en'
                    ? `Go! ${capBallName}! Aiming at ${capTargetName}!`
                    : lang === 'ja'
                      ? `ゆけっ！${capBallName}！${capTargetName}をねらえ！`
                      : `去吧！${captureCutscene.ballName ?? '精灵球'}！瞄准 ${captureCutscene.name}！`)}
                {captureCutscene.phase === 'absorb' &&
                  (lang === 'en'
                    ? `Hit! Capturing ${capTargetName}...`
                    : lang === 'ja'
                      ? `ヒット！${capTargetName}をボールに収容中...`
                      : `命中！正在将 ${captureCutscene.name} 收入球中...`)}
                {captureCutscene.phase === 'wobble' &&
                  `${lang === 'en' ? 'Wobbling ' : lang === 'ja' ? 'ゆれちゅう ' : '摇晃中 '}${'● '.repeat(Math.max(1, captureCutscene.wobbleCount))}${'○ '.repeat(Math.max(0, 3 - captureCutscene.wobbleCount))}`}
                {captureCutscene.phase === 'caught' &&
                  (lang === 'en'
                    ? `★ Gotcha! ${capTargetName} was caught!`
                    : lang === 'ja'
                      ? `★ やったー！${capTargetName}をゲットした！`
                      : `★ 叮咚！成功收服了 ${captureCutscene.name}！正在同步图鉴...`)}
                {captureCutscene.phase === 'escaped' && tr(lang, 'captureEscaped')}
              </div>
              <div className="cap-letterbox is-bottom" />
            </div>
            );
          })()}

          {/* Street & Indoor NPC Social/Ask/Battle Modal + Intra-City & Overland Bus Stop Terminal */}
          <ArenaTownSocialAndBusOverlay ctx={ctx} />

    </>
  );
};
