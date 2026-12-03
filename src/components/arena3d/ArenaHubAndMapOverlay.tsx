import type { ArenaSharedCtx } from './arenaTypesAndProps';
import React, { useEffect, useRef, useState } from 'react';
import { ACHIEVEMENTS, POKEDEX_ORDER, SPECIES_CATALOG, getGrowthStage } from '../../data/catalog';
import { DIFFICULTIES, WORLD_TOWNS_3D } from '../../data/survivorsTactics';
import { MAX_PET_SLOTS } from '../../utils/petEngine';
import { WorldMapOverlay } from '../WorldMapOverlay';
import { DEFAULT_TRAINER_PROFILE, type PetRecord } from '../../types/pet';
import { type TrainerTagId } from '../../data/metaProgression';
import {
  LANG_LABELS,
  tr,
  trPhaseLabel,
  trRegionName,
  trTrainerNameDisplay,
  trTrainerTitleDisplay,
  trTypeLabel,
  trWeatherLabel,
} from '../../data/i18n';
import { trDifficultyMeta } from '../../data/i18nAchievements';
import { trSpeciesName } from '../../data/i18nGame';
import { trDefaultTrainerProfile } from '../../data/i18nHandheld';
import { trHeroMeta } from '../../data/i18nMeta';
import { trNewsArticle } from '../../data/i18nNews';
import { trHomeEcologyLabel } from '../../data/i18nWorldMap';
import { BountiesOverlay, HubInfoModal, LATEST_TICKER_ANNOUNCEMENTS, LabOverlay } from '../MetaOverlays';
import { ShopOverlay } from '../ShopOverlay';
import { sound } from '../../utils/sound';
import { TimeEcologyModal } from '../TimeEcologyModal';
import { PixelIcon, PixelItemImg } from '../PixelSprite';
import type { PixelIconName } from '../../data/pixelIcons';
import { TrimmedSpriteImg } from '../TrimmedSpriteImg';
import { useCanAccessOpenWorldAdventure } from '../../utils/devMode';
import { useDevMode } from '../../utils/devMode';

/* eslint-disable @typescript-eslint/no-explicit-any */
export const ArenaHubAndMapOverlay: React.FC<{ ctx: Record<string, any> }> = ({ ctx: rawCtx }) => {
  const ctx = rawCtx as ArenaSharedCtx;
  const [devMode, setDevMode] = useDevMode();
  const titleTapCount = useRef(0);
  const [debugHint, setDebugHint] = useState('');
  useEffect(() => { if (!devMode) { titleTapCount.current = 0; setDebugHint(''); } }, [devMode]);
  const handleTitleTap = () => {
    if (devMode) { setDebugHint(tr(lang, 'debugModeOn')); return; }
    titleTapCount.current += 1;
    if (titleTapCount.current >= 10) {
      titleTapCount.current = 0;
      setDevMode(true);
      setDebugHint(tr(lang, 'debugModeOn'));
      sound.play('confirm');
    } else if (titleTapCount.current >= 6) {
      const rem = 10 - titleTapCount.current;
      setDebugHint(lang === 'en' ? `${rem} more taps for Debug Mode` : lang === 'ja' ? `あと ${rem} 回でデバッグON` : `再点 ${rem} 次开启调试模式`);
    }
  };
  const canAccessOpenWorld = useCanAccessOpenWorldAdventure();
  const { activeHeroDef, activeSquadIdx, activeSquadPreset, activeWorldRun, claimableBountyCount, closeHubModal, closeMapSelect, closeProfileModal, closeSquadEditor, closingHubModal, closingMapSelect, closingProfile, closingSquadEditor, cycleLanguage, diffMeta, difficultyId, dockRowRef, effectiveSquadPets, externalPaused, gameMode, handleBuyLabUpgrade, handleClaimBonusChest, handleClaimBounty, handleLaunchRandomRogueRun, handleLaunchRun, handleLaunchWorldRun, handleRerollBounty, handleUnlockOrSelectHero, handleUpgradeHeroSkill, hubModal, isFullscreen, labInitialTab, lang, liveOverlandCity, liveWeather, mapSnapshot, maxFollowers, meta, newsTickerIdx, onBuyAccessory, onBuyFood, onBuyPokeball, onOpenPokemonManager, onPullGacha, onPullGachaTen, onToggleFullscreen, onUpdateMeta, onUpdatePetConfig, onUpdatePrefs, onUpdateProfile, pet, petMeta, petStage, phase, profileDraft, profileOpen, pwaInstallPrompt, regionMeta, save, selectSquadPreset, setDifficultyId, setGameMode, setHubModal, setLabInitialTab, setProfileDraft, setPwaInstallPrompt, setSquadEditorOpen, setTimeAlmanacOpen, setWorldMapOpen, solarInfo, squadEditorOpen, squadPresets, timeAlmanacOpen, togglePetInActiveSquad, trainerProfile, visibleDockCount, worldMapOpen } = ctx;
  const l = (zh: string, en: string, ja: string) => (lang === 'en' ? en : lang === 'ja' ? ja : zh);
  const heroLocName = trHeroMeta(lang, activeHeroDef.id, 0, { name: activeHeroDef.name, bio: activeHeroDef.bio, evoTitle: '' }).name;
  const tickerArt = LATEST_TICKER_ANNOUNCEMENTS[newsTickerIdx % LATEST_TICKER_ANNOUNCEMENTS.length];
  const tickerArtLoc = tickerArt ? trNewsArticle(lang, tickerArt) : null;
  return (
    <>
      {/* =====================================================================
          LAYER 1: POKEBONK-STYLE PIXEL MAIN HUB (Top-Left Squad Avatars + Top-Right Trainer/Settings + Open 3D Vista!)
         ===================================================================== */}
      {phase === 'hub' && !worldMapOpen && !externalPaused && (
        <div className="pkb-hub-overlay">
          {/* Top Status Ribbon: Wide Desktop shows full 6-avatar squad strip; Mobile/Compact converges into Squad entry pill! */}
          <header className="pkb-topbar">
            <div className="pkb-top-squad" title={l(`当前出战队伍：${activeSquadPreset.name} · 点击管理当前队伍`, `Active Squad · Tap to manage`, `現在のパーティ・タップして編成`)}>
              {/* Wide-screen full squad avatar strip */}
              <div className="pkb-top-squad-wide">
                {effectiveSquadPets.slice(0, 6).map((p) => {
                  const stg = getGrowthStage(p.level, p.species);
                  const spMeta = SPECIES_CATALOG[p.species];
                  const isLead = p.id === pet.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className={`pkb-top-avatar-btn ${isLead ? 'is-lead' : ''}`}
                      onClick={() => onOpenPokemonManager('squad', false)}
                      title={l(`${p.name} (${spMeta.typeLabel}) · Lv.${p.level} · 点击管理当前队伍`, `${trSpeciesName(lang, p.name)} (${trTypeLabel(lang, spMeta.typeLabel)}) · Lv.${p.level}`, `${trSpeciesName(lang, p.name)} (${trTypeLabel(lang, spMeta.typeLabel)}) · Lv.${p.level}`)}
                    >
                      <TrimmedSpriteImg
                        src={spMeta.stageSprites[stg].animated}
                        alt={trSpeciesName(lang, p.name)}
                        size={36}
                        fillRatio={0.86}
                      />
                      <em>{p.level}</em>
                    </button>
                  );
                })}
                {save.pets.length < 6 && (
                  <button
                    type="button"
                    className="pkb-top-avatar-btn is-add"
                    onClick={() => {
                      sound.play('confirm');
                      setHubModal('shop');
                    }}
                    title={l('打开精品商店与精灵盲盒', 'Open Poké Mart & Gacha', 'ショップ＆ガチャを開く')}
                  >
                    <span>+</span>
                  </button>
                )}
              </div>

              {/* Compact / mobile converged Squad entry pill */}
              <button
                type="button"
                className="pkb-squad-entry-btn"
                onClick={() => onOpenPokemonManager('squad', false)}
                title={l(`管理出战队伍（${activeSquadPreset.name} · ${effectiveSquadPets.length}/${maxFollowers}）`, `Manage Squad (${effectiveSquadPets.length}/${maxFollowers})`, `パーティ編成（${effectiveSquadPets.length}/${maxFollowers}）`)}
              >
                <span className="pkb-squad-entry-ava">
                  <TrimmedSpriteImg
                    src={petMeta.stageSprites[petStage].static}
                    alt={pet.name}
                    size={26}
                    fillRatio={0.86}
                  />
                </span>
                <strong>{tr(lang, 'squadBtn')}</strong>
                <em className="pkb-squad-entry-count">{effectiveSquadPets.length}/{maxFollowers}</em>
              </button>
            </div>

            <div className="pkb-top-right">
              {(() => {
                const hubWeatherIcon: PixelIconName =
                  liveWeather.kind === 'cloudy'
                    ? 'weather_cloudy'
                    : liveWeather.kind === 'rain'
                      ? 'weather_rain'
                      : liveWeather.kind === 'storm'
                        ? 'weather_storm'
                        : liveWeather.kind === 'hail'
                          ? 'weather_hail'
                          : liveWeather.kind === 'snow'
                          ? 'weather_snow'
                          : liveWeather.kind === 'windy'
                            ? 'weather_windy'
                            : solarInfo.phase === 'night'
                              ? 'weather_night_clear'
                              : 'weather_clear';
                return (
                  <button
                    type="button"
                    className="pkb-weather-pill"
                    onClick={() => {
                      sound.play('confirm');
                      if (canAccessOpenWorld) {
                        setWorldMapOpen(true);
                      } else {
                        setTimeAlmanacOpen(true);
                      }
                    }}
                    title={
                      canAccessOpenWorld
                        ? `${trHomeEcologyLabel(lang, liveWeather.locationLabel ?? '')} ${trWeatherLabel(lang, liveWeather.kind, liveWeather.label)} ${liveWeather.tempC}°C · ${trPhaseLabel(lang, solarInfo.phase, solarInfo.phaseLabel)} (${solarInfo.sunriseStr} / ${solarInfo.sunsetStr})`
                        : `${trWeatherLabel(lang, liveWeather.kind, liveWeather.label)} ${liveWeather.tempC}°C · ${trPhaseLabel(lang, solarInfo.phase, solarInfo.phaseLabel)} (${solarInfo.sunriseStr} / ${solarInfo.sunsetStr})`
                    }
                  >
                    <PixelIcon name={hubWeatherIcon} size={15} />
                    <strong>{trWeatherLabel(lang, liveWeather.kind, liveWeather.label)} {liveWeather.tempC}°C</strong>
                  </button>
                );
              })()}

              <button
                type="button"
                className="pkb-profile-pill is-clickable"
                onClick={() => onOpenPokemonManager('profile', false)}
                title={tr(lang, 'trainerProfileTitle')}
              >
                <img
                  src={petMeta.stageSprites[petStage].static}
                  alt={pet.name}
                  className="pkb-avatar"
                  draggable={false}
                />
                <div className="pkb-trainer-meta">
                  <span className="pkb-trainer-name">{trTrainerNameDisplay(lang, trainerProfile.name)}</span>
                  <small className="pkb-trainer-sub">{trTrainerTitleDisplay(lang, trainerProfile.title)}</small>
                </div>
              </button>

              <button
                type="button"
                className="pkb-coin-standalone"
                onClick={() => {
                  sound.play('confirm');
                  setHubModal('shop');
                }}
                title={tr(lang, 'dockShop')}
              >
                <PixelItemImg src="/sprites/items/amulet-coin.png" size={18} />
                <span>{save.coins}</span>
              </button>

              <button
                type="button"
                className="pkb-icon-btn is-icon-only"
                onClick={() => onOpenPokemonManager('settings', false)}
                title={tr(lang, 'settingsTitle')}
                aria-label={tr(lang, 'settingsTitle')}
              >
                <PixelItemImg src="/sprites/items/settings-gear.png" size={24} />
              </button>
            </div>
          </header>

          {/* Trainer Profile Social Card Modal (Bidirectional Open + Close Animation!) */}
          {profileOpen && (
            <div
              className={`surv-modal-backdrop ${closingProfile ? 'is-closing' : ''}`}
              onClick={(e) => {
                if (e.target === e.currentTarget) closeProfileModal();
              }}
            >
              <div className="surv-upgrade-box pkb-profile-modal">
                <div className="surv-upgrade-head shop-head-row">
                  <span className="inline-icon-row">
                    <PixelIcon name="crown" size={15} />
                    <span>{tr(lang, 'trainerProfileTitle')}</span>
                  </span>
                  <button
                    type="button"
                    className="lcd-mini-close"
                    onClick={closeProfileModal}
                  >
                    {tr(lang, 'close')}
                  </button>
                </div>
                <div className="pkb-prof-body">
                  <div className="pkb-prof-preview">
                    <div className="pkb-prof-avatar-lg">
                      <img
                        src={petMeta.stageSprites[petStage].animated}
                        alt={pet.name}
                        draggable={false}
                      />
                    </div>
                    <div className="pkb-prof-stats">
                      <strong>{trTrainerNameDisplay(lang, profileDraft.name.trim() || DEFAULT_TRAINER_PROFILE.name)}</strong>
                      <span className="pkb-prof-title-badge">{trTrainerTitleDisplay(lang, profileDraft.title.trim() || DEFAULT_TRAINER_PROFILE.title)}</span>
                      <p>{trDefaultTrainerProfile(lang, profileDraft).bio.trim() || tr(lang, 'defaultTrainerBio')}</p>
                      <div className="pkb-prof-kpis">
                        <span>{tr(lang, 'dockDex')} {save.discoveredSpecies.length}/{POKEDEX_ORDER.length}</span>
                        <span>{tr(lang, 'squadBtn')} {save.pets.length}</span>
                        <span>{tr(lang, 'dockAchieve')} {save.unlockedAchievements.length}</span>
                      </div>
                    </div>
                  </div>

                  <div className="pkb-prof-form">
                    <label>
                      <span>{tr(lang, 'trainerNickname')}</span>
                      <input
                        type="text"
                        maxLength={14}
                        value={trDefaultTrainerProfile(lang, profileDraft).name}
                        onChange={(e) => setProfileDraft((d) => ({ ...d, name: e.target.value }))}
                        placeholder={tr(lang, 'defaultTrainerName')}
                      />
                    </label>
                    <label>
                      <span>{tr(lang, 'trainerTitleLabel')}</span>
                      <input
                        type="text"
                        maxLength={16}
                        value={trDefaultTrainerProfile(lang, profileDraft).title}
                        onChange={(e) => setProfileDraft((d) => ({ ...d, title: e.target.value }))}
                        placeholder={tr(lang, 'defaultTrainerTitle')}
                      />
                    </label>
                    <label>
                      <span>{tr(lang, 'trainerBioLabel')}</span>
                      <input
                        type="text"
                        maxLength={40}
                        value={trDefaultTrainerProfile(lang, profileDraft).bio}
                        onChange={(e) => setProfileDraft((d) => ({ ...d, bio: e.target.value }))}
                        placeholder={tr(lang, 'defaultTrainerBio')}
                      />
                    </label>
                  </div>

                  <div className="pkb-prof-actions">
                    <button
                      type="button"
                      className="lcd-inline-cta full"
                      onClick={() => {
                        sound.play('confirm');
                        onUpdateProfile?.({
                          name: profileDraft.name.trim() || DEFAULT_TRAINER_PROFILE.name,
                          title: profileDraft.title.trim() || DEFAULT_TRAINER_PROFILE.title,
                          bio: profileDraft.bio.trim() || DEFAULT_TRAINER_PROFILE.bio,
                        });
                        closeProfileModal();
                      }}
                    >
                      {tr(lang, 'saveTrainerProfile')}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Center-Left Hero Launch Deck (Clean Title + Co-Linear 60° Slanted Parallelogram Cards!) */}
          <div className="pkb-hub-body">
            <div className="pkb-hub-left">
              <div className="pkb-title-block">
                {debugHint && <span className="pkb-debug-hint" role="status">{debugHint}</span>}
                <h1>
                  <button type="button" className="pkb-title-trigger" onClick={handleTitleTap}>
                    POKé POCKET <span className="pkb-3d-tag">3D</span>
                  </button>
                </h1>
              </div>

              {/* Primary Co-Linear Slanted Parallelogram Arcade Mode Cards */}
              <div className="pkb-hero-grid is-slanted-deck">
                <button
                  type="button"
                  className="pkb-hero-cta is-story"
                  onClick={() => handleLaunchRandomRogueRun()}
                  title={l('随机生成海洋、山脉、河流与真实地理群系秘境，体验爽快肉鸽战斗与进化！', 'Generate a seamless procedural 3D world for roguelike combat, catching & evolutions!', '毎回変化するシームレス3D秘境へ出撃し、バトル・捕獲・進化を楽しもう！')}
                >
                  <div className="pkb-unskew-inner">
                    <div className="pkb-hero-ico-box is-lg">
                      <PixelItemImg src="/sprites/items/vs-seeker.png" size={58} />
                    </div>
                    <div className="pkb-cta-txt">
                      <strong>{tr(lang, 'randomAdventure')}</strong>
                      <small>{tr(lang, 'randomAdventureSub')}</small>
                    </div>
                  </div>
                  <kbd className="px-keycap on-hero">1</kbd>
                </button>

                <div className="pkb-hero-subcol">
                  {canAccessOpenWorld && (
                    <button
                      type="button"
                      className="pkb-sub-cta is-world"
                      onClick={() => {
                        const nextDiff = save.prefs?.worldDifficulty ?? 'normal';
                        setGameMode('story');
                        setDifficultyId(nextDiff);
                        handleLaunchRun();
                      }}
                      title={l('大世界冒险（仅限调试模式 / 本地调试开放）', 'Open World Adventure (Debug / Dev Mode)', 'オープンワールド冒険（デバッグ限定）')}
                    >
                      <div className="pkb-unskew-inner">
                        <div className="pkb-hero-ico-box">
                          <PixelItemImg src="/sprites/items/poke-ball.png" size={44} />
                        </div>
                        <div>
                          <strong>{tr(lang, 'startAdventure')}</strong>
                          <small>{tr(lang, 'startAdventureSub')}</small>
                        </div>
                      </div>
                      <kbd className="px-keycap on-hero">2</kbd>
                    </button>
                  )}
                  <button
                    type="button"
                    className="pkb-sub-cta is-care"
                    onClick={() => {
                      sound.play('confirm');
                      onOpenPokemonManager('home', false);
                    }}
                  >
                    <div className="pkb-unskew-inner">
                      <div className="pkb-hero-ico-box">
                        <PixelItemImg src="/sprites/items/soothe-bell.png" size={44} />
                      </div>
                      <div>
                        <strong>{tr(lang, 'pokemonManager')}</strong>
                        <small>{tr(lang, 'pokemonManagerSub')}</small>
                      </div>
                    </div>
                    <kbd className="px-keycap on-hero">{canAccessOpenWorld ? '3' : '2'}</kbd>
                  </button>
                </div>
              </div>

              {/* True Responsive Priority+ Single-Row Hub Dock: packs as many tiles as fit in 1 row, overflows ONLY the rest into "More"! */}
              {(() => {
                const allDockItems: {
                  id: string;
                  label: string;
                  icon: string;
                  title: string;
                  badge?: string | number;
                  badgeClass?: string;
                  onClick: () => void;
                }[] = [
                  {
                    id: 'box',
                    label: tr(lang, 'dockBox'),
                    icon: '/sprites/items/ball-box.png',
                    title: l(`精灵球盒 · 共 ${save.pets.length}/${MAX_PET_SLOTS} 只伙伴`, `Poké Box · ${save.pets.length}/${MAX_PET_SLOTS} Pokémon`, `ボックス · ${save.pets.length}/${MAX_PET_SLOTS} 匹`),
                    badge: save.pets.length,
                    onClick: () => onOpenPokemonManager('party', false),
                  },
                  {
                    id: 'bag',
                    label: tr(lang, 'dockBag'),
                    icon: '/sprites/items/berry-pouch.png',
                    title: l('训练家背包 · 树果补给与携带道具', 'Trainer Bag · Berries & Held Items', 'バッグ · きのみ＆もちもの'),
                    onClick: () => onOpenPokemonManager('bag', false),
                  },
                  {
                    id: 'dex',
                    label: tr(lang, 'dockDex'),
                    icon: '/sprites/items/town-map.png',
                    title: l(`宝可梦图鉴+ · 已收录 ${save.discoveredSpecies.length}/${POKEDEX_ORDER.length}`, `Pokédex+ · ${save.discoveredSpecies.length}/${POKEDEX_ORDER.length} Discovered`, `ポケモン図鑑+ · ${save.discoveredSpecies.length}/${POKEDEX_ORDER.length} 登録`),
                    badge: `${save.discoveredSpecies.length}/${POKEDEX_ORDER.length}`,
                    badgeClass: 'is-blue',
                    onClick: () => onOpenPokemonManager('pokedex', false),
                  },
                  {
                    id: 'lab',
                    label: tr(lang, 'dockLab'),
                    icon: '/sprites/items/bright-powder.png',
                    title: l(`研究所 · 星星沙子 ${meta.stardust} · 永久强化与切换主角 (${activeHeroDef.name})`, `Oak's Lab · ${meta.stardust} Star Sand · Upgrades & Hero (${heroLocName})`, `研究所 · ほしのすな ${meta.stardust} · 強化＆主人公 (${heroLocName})`),
                    badge: meta.stardust,
                    badgeClass: 'is-purple',
                    onClick: () => {
                      sound.play('confirm');
                      setHubModal('lab');
                    },
                  },
                  {
                    id: 'bounties',
                    label: tr(lang, 'dockBounties'),
                    icon: '/sprites/items/vs-seeker.png',
                    title: l('每日 & 每周任务委托 · 赚取星星沙子', 'Daily & Weekly Quests · Earn Star Sand', 'デイリー＆ウィークリー依頼 · 星砂獲得'),
                    badge: claimableBountyCount > 0 ? claimableBountyCount : undefined,
                    onClick: () => {
                      sound.play('confirm');
                      setHubModal('bounties');
                    },
                  },
                  {
                    id: 'achieve',
                    label: tr(lang, 'dockAchieve'),
                    icon: '/sprites/items/kings-rock.png',
                    title: l(`成就徽章 · 已解锁 ${save.unlockedAchievements.length}/${ACHIEVEMENTS.length} 枚`, `Achievements · ${save.unlockedAchievements.length}/${ACHIEVEMENTS.length} Unlocked`, `実績バッジ · ${save.unlockedAchievements.length}/${ACHIEVEMENTS.length} 達成`),
                    badge: save.unlockedAchievements.length,
                    badgeClass: 'is-green',
                    onClick: () => onOpenPokemonManager('achievements', false),
                  },
                  {
                    id: 'diary',
                    label: tr(lang, 'dockDiary'),
                    icon: '/sprites/items/adventure-diary.png',
                    title: l('冒险日记 · 成长与战绩', 'Adventure Diary · Milestones & Log', '冒険日記 · 成長と記録'),
                    onClick: () => onOpenPokemonManager('diary', false),
                  },
                  {
                    id: 'saves',
                    label: tr(lang, 'dockSaves'),
                    icon: '/sprites/items/save-cartridge.png',
                    title: l('存档管理 · 无限卡带存档 / 导入导出 / 自动备份', 'Save Manager · Unlimited Slots, Export & Auto-Backup', 'セーブ管理 · 無限スロット・書き出し・自動バックアップ'),
                    onClick: () => onOpenPokemonManager('saves', false),
                  },
                ];
                const visibleItems = allDockItems.slice(0, visibleDockCount);
                const overflowCount = Math.max(0, allDockItems.length - visibleItems.length);
                return (
                  <>
                    <div
                      ref={dockRowRef}
                      className="pkb-dock-row is-single-row"
                      style={{ gridTemplateColumns: `repeat(${visibleItems.length}, minmax(0, 1fr))` }}
                    >
                      {visibleItems.map((it) => (
                        <button
                          key={it.id}
                          type="button"
                          className="pkb-dock-tile"
                          onClick={it.onClick}
                          title={it.title}
                        >
                          {it.badge !== undefined && (
                            <em className={`pkb-dock-badge ${it.badgeClass ?? ''}`}>{it.badge}</em>
                          )}
                          <PixelItemImg src={it.icon} size={38} />
                          <strong>{it.label}</strong>
                        </button>
                      ))}
                    </div>

                    {/* Bottom Action Bar: Rolling Announcement Ticker + Adaptive "More" Button (shown only when items overflow or on compact screens!) */}
                    <div className="pkb-hub-bar">
                      <button
                        type="button"
                        className="pkb-news-ticker"
                        onClick={() => onOpenPokemonManager('news', false)}
                        title={l('点击在掌机中查看《宝可梦中心日报》', 'Open Pokémon Center Daily Newspaper', 'ポケモンセンター日報を読む')}
                      >
                        <PixelItemImg src="/sprites/items/poke-newspaper.png" size={16} />
                        <span className="pkb-news-pill">
                          {tickerArtLoc?.tag ?? tr(lang, 'newsTag')}
                        </span>
                        <span className="pkb-news-text">
                          {tickerArtLoc?.title ?? tr(lang, 'newsHeadline')}
                        </span>
                        <em>→</em>
                      </button>

                      {overflowCount > 0 && (
                        <button
                          type="button"
                          className="pkb-more-btn is-always-visible"
                          onClick={() => {
                            sound.play('confirm');
                            setHubModal('more');
                          }}
                          title={l('展开剩余功能', 'Open more features', 'その他のメニューを開く')}
                        >
                          <em className="pkb-dock-badge">{overflowCount}</em>
                          <PixelItemImg src="/sprites/items/town-map.png" size={18} />
                          <strong>{tr(lang, 'moreBtn')}</strong>
                        </button>
                      )}
                    </div>
                  </>
                );
              })()}
            </div>
          </div>

          {/* Corner Footer (Desktop shows Guide/Feedback/PWA/Lang/Fullscreen; Mobile folds Guide/Feedback into More!) */}
          <footer className="pkb-hub-footer">
            <button
              type="button"
              className="pkb-util-btn pkb-wide-footer-item"
              onClick={() => onOpenPokemonManager('guide', false)}
              title={tr(lang, 'guideBtn')}
            >
              <PixelItemImg src="/sprites/items/light-ball.png" size={15} />
              <span>{tr(lang, 'guideBtn')}</span>
            </button>
            <button
              type="button"
              className="pkb-util-btn pkb-wide-footer-item"
              onClick={() => onOpenPokemonManager('feedback', false)}
              title={tr(lang, 'feedbackBtn')}
            >
              <PixelItemImg src="/sprites/items/potion.png" size={15} />
              <span>{tr(lang, 'feedbackBtn')}</span>
            </button>
            {pwaInstallPrompt && (
              <button
                type="button"
                className="pkb-util-btn is-pwa"
                title={l('将 POKé POCKET 安装为桌面/手机独立应用 (PWA)', 'Install POKé POCKET as a standalone app (PWA)', 'アプリとしてホーム画面に追加 (PWA)')}
                onClick={async () => {
                  sound.play('confirm');
                  await pwaInstallPrompt.prompt();
                  const choice = await pwaInstallPrompt.userChoice;
                  if (choice.outcome === 'accepted') {
                    setPwaInstallPrompt(null);
                  }
                }}
              >
                <PixelItemImg src="/sprites/items/poke-ball.png" size={15} />
                <span>{l('安装应用', 'Install', 'アプリ追加')}</span>
              </button>
            )}
            <button
              type="button"
              className="pkb-util-btn is-lang"
              onClick={cycleLanguage}
              aria-label={l('语言', 'Language', '言語')}
              title={l('切换界面语言 (中文 / English / 日本語)', 'Switch Language (Chinese / English / Japanese)', '表示言語を切替 (中国語 / English / 日本語)')}
            >
              <PixelItemImg src="/sprites/items/town-map.png" size={15} />
              <span>{LANG_LABELS[lang]}</span>
            </button>
            {onToggleFullscreen && (
              <button
                type="button"
                className={`pkb-util-btn is-fs ${isFullscreen ? 'is-active' : ''}`}
                onClick={onToggleFullscreen}
                aria-label={isFullscreen ? tr(lang, 'exitFullscreenBtn') : tr(lang, 'fullscreenBtn')}
                title={isFullscreen ? l('退出浏览器全屏', 'Exit Fullscreen', '全画面を終了') : l('开启浏览器全屏模式', 'Enter Fullscreen', '全画面表示')}
              >
                <PixelIcon name={isFullscreen ? 'shrink' : 'fullscreen'} size={13} />
                <span>{isFullscreen ? tr(lang, 'exitFullscreenBtn') : tr(lang, 'fullscreenBtn')}</span>
              </button>
            )}
          </footer>

          {/* Clean "More" Hub Drawer Modal (All 7 Secondary Features + Guide/Feedback) */}
          {hubModal === 'more' && (
            <div
              className={`surv-modal-backdrop ${closingHubModal ? 'is-closing' : ''}`}
              onClick={(e) => {
                if (e.target === e.currentTarget) closeHubModal();
              }}
            >
              <div className="surv-upgrade-box pkb-more-modal">
                <div className="surv-upgrade-head shop-head-row">
                  <span className="inline-icon-row">
                    <PixelItemImg src="/sprites/items/town-map.png" size={18} />
                    <span>{tr(lang, 'moreBtn')}</span>
                  </span>
                  <button
                    type="button"
                    className="lcd-mini-close"
                    onClick={closeHubModal}
                  >
                    {tr(lang, 'close')}
                  </button>
                </div>

                <div className="pkb-more-grid">
                  {([
                    {
                      id: 'box',
                      label: tr(lang, 'dockBox'),
                      icon: '/sprites/items/great-ball.png',
                      badge: save.pets.length,
                      onClick: () => {
                        setHubModal('none');
                        onOpenPokemonManager('party', false);
                      },
                    },
                    {
                      id: 'bag',
                      label: tr(lang, 'dockBag'),
                      icon: '/sprites/items/berry-pouch.png',
                      onClick: () => {
                        setHubModal('none');
                        onOpenPokemonManager('bag', false);
                      },
                    },
                    {
                      id: 'dex',
                      label: tr(lang, 'dockDex'),
                      icon: '/sprites/items/town-map.png',
                      badge: `${save.discoveredSpecies.length}/${POKEDEX_ORDER.length}`,
                      badgeClass: 'is-blue',
                      onClick: () => {
                        setHubModal('none');
                        onOpenPokemonManager('pokedex', false);
                      },
                    },
                    {
                      id: 'lab',
                      label: tr(lang, 'dockLab'),
                      icon: '/sprites/items/bright-powder.png',
                      badge: meta.stardust,
                      badgeClass: 'is-purple',
                      onClick: () => {
                        sound.play('confirm');
                        setHubModal('lab');
                      },
                    },
                    {
                      id: 'bounties',
                      label: tr(lang, 'dockBounties'),
                      icon: '/sprites/items/vs-seeker.png',
                      badge: claimableBountyCount > 0 ? claimableBountyCount : undefined,
                      onClick: () => {
                        sound.play('confirm');
                        setHubModal('bounties');
                      },
                    },
                    {
                      id: 'achieve',
                      label: tr(lang, 'dockAchieve'),
                      icon: '/sprites/items/kings-rock.png',
                      badge: save.unlockedAchievements.length,
                      badgeClass: 'is-green',
                      onClick: () => {
                        setHubModal('none');
                        onOpenPokemonManager('achievements', false);
                      },
                    },
                    {
                      id: 'diary',
                      label: tr(lang, 'dockDiary'),
                      icon: '/sprites/items/adventure-diary.png',
                      onClick: () => {
                        setHubModal('none');
                        onOpenPokemonManager('diary', false);
                      },
                    },
                    {
                      id: 'saves',
                      label: tr(lang, 'dockSaves'),
                      icon: '/sprites/items/save-cartridge.png',
                      onClick: () => {
                        setHubModal('none');
                        onOpenPokemonManager('saves', false);
                      },
                    },
                  ] as const)
                    .slice(visibleDockCount)
                    .map((it) => (
                      <button
                        key={it.id}
                        type="button"
                        className="pkb-dock-tile"
                        onClick={it.onClick}
                      >
                        {'badge' in it && it.badge !== undefined && (
                          <em className={`pkb-dock-badge ${'badgeClass' in it && it.badgeClass ? it.badgeClass : ''}`}>
                            {it.badge}
                          </em>
                        )}
                        <PixelItemImg src={it.icon} size={34} />
                        <strong>{it.label}</strong>
                      </button>
                    ))}
                </div>

                <div className="pkb-more-footer">
                  <button
                    type="button"
                    className="pkb-util-btn"
                    onClick={() => {
                      setHubModal('none');
                      onOpenPokemonManager('guide', false);
                    }}
                  >
                    <PixelItemImg src="/sprites/items/light-ball.png" size={15} />
                    <span>{tr(lang, 'guideBtn')}</span>
                  </button>
                  <button
                    type="button"
                    className="pkb-util-btn"
                    onClick={() => {
                      setHubModal('none');
                      onOpenPokemonManager('feedback', false);
                    }}
                  >
                    <PixelItemImg src="/sprites/items/potion.png" size={15} />
                    <span>{tr(lang, 'feedbackBtn')}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Fullscreen Shop, Lab, Bounties & Info Modals */}
          {hubModal === 'shop' && (
            <ShopOverlay
              save={save}
              pet={pet}
              closing={closingHubModal}
              onClose={closeHubModal}
              onBuyFood={(fid) => onBuyFood?.(fid)}
              onBuyAccessory={(aid) => onBuyAccessory?.(aid)}
              onBuyPokeball={(rid) => onBuyPokeball?.(rid)}
              onPullGacha={(bid) =>
                onPullGacha?.(bid) ?? { ok: false, save, message: l('暂不可用', 'Unavailable right now', '現在利用できません') }
              }
              onPullGachaTen={(bid) =>
                onPullGachaTen?.(bid) ?? { ok: false, save, results: [], message: l('暂不可用', 'Unavailable right now', '現在利用できません') }
              }
              onUpdatePetConfig={onUpdatePetConfig}
            />
          )}
          {hubModal === 'bounties' && (
            <BountiesOverlay
              lang={lang}
              meta={meta}
              closing={closingHubModal}
              onClose={closeHubModal}
              onClaimBounty={handleClaimBounty}
              onRerollBounty={handleRerollBounty}
              onClaimBonusChest={handleClaimBonusChest}
            />
          )}
          {(hubModal === 'news' || hubModal === 'guide' || hubModal === 'feedback') && (
            <HubInfoModal
              lang={lang}
              kind={hubModal}
              closing={closingHubModal}
              onClose={closeHubModal}
            />
          )}
        </div>
      )}

      {/* =====================================================================
          NON-DESTRUCTIVE LAB / HERO DETAIL / BADGES OVERLAY (Works in Hub & Playing!)
         ===================================================================== */}
      {hubModal === 'lab' && (
        <LabOverlay
          lang={lang}
          meta={meta}
          closing={closingHubModal}
          initialTab={labInitialTab}
          onClose={() => {
            closeHubModal();
            setLabInitialTab('universal');
          }}
          onBuyLabUpgrade={handleBuyLabUpgrade}
          onUnlockOrSelectHero={handleUnlockOrSelectHero}
          onUpgradeHeroSkill={handleUpgradeHeroSkill}
          onSelectTrainerTag={(tagId: TrainerTagId) => {
            onUpdateMeta?.((prev) => ({ ...prev, activeTrainerTag: tagId }));
          }}
          onToggleShowcaseBadge={(badgeId) => {
            onUpdateMeta?.((prev) => {
              const cur =
                prev.showcaseBadgeIds && prev.showcaseBadgeIds.length > 0
                  ? [...prev.showcaseBadgeIds]
                  : ['boulder_badge', 'cascade_badge', 'thunder_badge', 'rainbow_badge', 'volcano_badge', 'earth_badge'];
              const idx = cur.indexOf(badgeId);
              if (idx >= 0) {
                if (cur.length <= 1) return prev;
                cur.splice(idx, 1);
              } else {
                if (cur.length >= 6) {
                  cur.shift();
                }
                cur.push(badgeId);
              }
              return { ...prev, showcaseBadgeIds: cur };
            });
          }}
          onOpenTrainerCard={() => {
            setHubModal('none');
            setLabInitialTab('universal');
            onOpenPokemonManager('profile', phase === 'playing');
          }}
          onOpenAchievements={() => {
            setHubModal('none');
            setLabInitialTab('universal');
            onOpenPokemonManager('achievements', phase === 'playing');
          }}
          achievementsLabel={`${save.unlockedAchievements.length}/${ACHIEVEMENTS.length}`}
        />
      )}

      {/* =====================================================================
          NON-DESTRUCTIVE GLOBAL WORLD MAP OVERLAY (Closes directly back to active Hub or Playing!)
         ===================================================================== */}
      {worldMapOpen && (
        <WorldMapOverlay
          coins={save.coins}
          lang={lang}
          meta={meta}
          onUpdateMeta={(updater, coinDelta) => onUpdateMeta?.(updater, coinDelta)}
          onLaunchWorldRun={(payload) => handleLaunchWorldRun(payload, true)}
          onClose={() => {
            sound.play('cancel');
            setWorldMapOpen(false);
          }}
        />
      )}

      {timeAlmanacOpen && (
        <TimeEcologyModal
          lang={lang}
          solar={solarInfo}
          locationName={
            liveOverlandCity?.name ??
            activeWorldRun?.cityName ??
            WORLD_TOWNS_3D.find((t) => Math.hypot(mapSnapshot.px - t.x, mapSnapshot.pz - t.z) < t.plazaRadius + 6)?.name ??
            l('真实地球', 'Open World', 'ワールド')
          }
          timeOverride={save.prefs?.worldTimeMode ?? 'auto'}
          onChangeTimeOverride={(mode) => {
            sound.play('confirm');
            onUpdatePrefs?.({ worldTimeMode: mode });
          }}
          onClose={() => {
            sound.play('cancel');
            setTimeAlmanacOpen(false);
          }}
        />
      )}

      {/* =====================================================================
          LAYER 2: POKEBONK-STYLE 2-COLUMN MAP SELECT & READY SCREEN
         ===================================================================== */}
      {phase === 'map_select' && (
        <div className={`pkb-mapselect-overlay ${closingMapSelect ? 'is-closing' : ''}`}>
          {/* Top Navigation Bar */}
          <div className="pkb-ms-header">
            <button
              type="button"
              className="pkb-esc-btn"
              onClick={closeMapSelect}
            >
              <PixelIcon name="arrow_left" size={13} />
              <span>{l('返回', 'Back', '戻る')}</span>
            </button>
            <div className="pkb-ms-ribbon">{l('冒险准备 · 无限大世界', 'Adventure Prep · Open World', '冒険準備・オープンワールド')}</div>
            <div className="pkb-gen-pill">
              <span>{liveWeather.emoji}</span>
              <span>{trWeatherLabel(lang, liveWeather.label)} {liveWeather.tempC}°C</span>
            </div>
          </div>

          {/* Main 2-Column Split: Left Live 3D Infinite World Showcase + Right Ready Panel */}
          <div className="pkb-ms-split">
            {/* LEFT: Transparent Frame Exposing the LIVE 3D Seamless Multi-Biome World! */}
            <div className="pkb-ms-showcase">
              <div className="pkb-ms-showcase-top">
                <div className="pkb-ms-title-card">
                  <small>{l('无界探索 · 剧情冒险', 'Seamless Exploration · Adventure', 'シームレス探索・冒険')}</small>
                  <h2>{l('关都无限大世界', 'Infinite Kanto Open World', 'カントー無限ワールド')}</h2>
                  <div className="pkb-type-row">
                    <span className="pkb-type-pill" style={{ backgroundColor: '#2f9e44' }}>{l('森林', 'Forest', '森')}</span>
                    <span className="pkb-type-pill" style={{ backgroundColor: '#d97724' }}>{l('沙漠', 'Desert', '砂漠')}</span>
                    <span className="pkb-type-pill" style={{ backgroundColor: '#1971c2' }}>{l('海岸', 'Coast', '海岸')}</span>
                    <span className="pkb-type-pill" style={{ backgroundColor: '#15aabf' }}>{l('冰川', 'Glacier', '氷河')}</span>
                    <span className="pkb-type-pill" style={{ backgroundColor: '#c92a2a' }}>{l('火山', 'Volcano', '火山')}</span>
                  </div>
                  <p>
                    {l(
                      `单一连续的无限大世界：默认出发点位于「上海市」南郊，向北即入上海市中心（含东方明珠、宝可梦中心、友好商店与高铁站），沿四方公路可跨桥穿洞远行至北京、广州、东京、京都。当前天气：${liveWeather.summary}（${liveWeather.buffText}）。`,
                      `One continuous seamless 3D world with cities, highways, Pokémon Centers, Gyms, and five wild biomes. Live Weather: ${trWeatherLabel(lang, liveWeather.label)} ${liveWeather.tempC}°C.`,
                      `都市・高速道路・ポケモンセンター・5大バイオームがつながるシームレス3Dワールド！現在の天気：${trWeatherLabel(lang, liveWeather.label)} ${liveWeather.tempC}°C。`,
                    )}
                  </p>
                </div>

                {/* Compact Vertically Stacked Squad Presets (Avatars Only!) */}
                <div className="pkb-squad-stack">
                  {squadPresets.map((sq, idx) => {
                    const isSelected = idx === activeSquadIdx;
                    const rowPets = sq.petIds
                      .map((id) => save.pets.find((p) => p.id === id))
                      .filter((p): p is PetRecord => p !== undefined && !p.isSleeping);
                    const shownPets =
                      rowPets.length > 0
                        ? rowPets.slice(0, maxFollowers)
                        : save.pets.filter((p) => !p.isSleeping).slice(0, Math.min(3, maxFollowers));
                    return (
                      <div
                        key={sq.id}
                        role="button"
                        tabIndex={0}
                        className={`pkb-squad-row ${isSelected ? 'is-active' : ''}`}
                        onClick={() => selectSquadPreset(idx)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            selectSquadPreset(idx);
                          }
                        }}
                      >
                        <span className="pkb-squad-row-label">{sq.name}</span>
                        <div className="pkb-squad-row-avatars">
                          <span className="pkb-squad-mini-ava is-hero" title={activeHeroDef.name}>
                            <PixelItemImg src={activeHeroDef.avatarSprite} size={20} />
                          </span>
                          {shownPets.map((p) => {
                            const stg = getGrowthStage(p.level, p.species);
                            return (
                              <span key={p.id} className="pkb-squad-mini-ava" title={p.name}>
                                <TrimmedSpriteImg
                                  src={SPECIES_CATALOG[p.species].stageSprites[stg].static}
                                  alt={p.name}
                                  size={22}
                                  fillRatio={0.86}
                                />
                              </span>
                            );
                          })}
                        </div>
                        {isSelected && (
                          <button
                            type="button"
                            className="pkb-squad-edit-mini"
                            onClick={(e) => {
                              e.stopPropagation();
                              sound.play('confirm');
                              setSquadEditorOpen(true);
                            }}
                          >
                            {l('编辑', 'Edit', '編集')}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Inline Saved Squad Editor Modal */}
                {squadEditorOpen && (
                  <div
                    className={`surv-modal-backdrop ${closingSquadEditor ? 'is-closing' : ''}`}
                    onClick={(e) => {
                      if (e.target === e.currentTarget) closeSquadEditor();
                    }}
                  >
                    <div className="surv-upgrade-box pkb-squad-editor-modal">
                      <div className="surv-upgrade-head shop-head-row">
                        <span>{l(`配置出战阵容 · ${activeSquadPreset.name}`, 'Edit Active Squad', '出撃パーティ編成')} ({effectiveSquadPets.length}/{maxFollowers})</span>
                        <button type="button" className="lcd-mini-close" onClick={closeSquadEditor}>
                          {l('完成', 'Done', '完了')}
                        </button>
                      </div>
                      <div className="squad-editor-grid scroll-y">
                        {save.pets.map((p) => {
                          const stg = getGrowthStage(p.level, p.species);
                          const inTeam = activeSquadPreset.petIds.includes(p.id) && !p.isSleeping;
                          return (
                            <button
                              key={p.id}
                              type="button"
                              disabled={p.isSleeping}
                              className={`sq-edit-tile ${inTeam ? 'is-in' : ''} ${p.isSleeping ? 'is-sleep' : ''}`}
                              onClick={() => togglePetInActiveSquad(p.id)}
                            >
                              <img
                                src={SPECIES_CATALOG[p.species].stageSprites[stg].static}
                                alt={trSpeciesName(lang, p.name)}
                                draggable={false}
                              />
                              <strong>{trSpeciesName(lang, p.name)}</strong>
                              <small>{p.isSleeping ? l('休眠中(不可出战)', 'Sleeping', '睡眠中') : inTeam ? l('✓ 已编入', '✓ Active', '✓ 編成中') : `Lv.${p.level}`}</small>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Bottom Guardians Preview Bar (Crisp single-row square backpack-style tiles, zero wrapping!) */}
              <div className="pkb-guardians-bar">
                <div className="pkb-guard-head">{l('区域守护者与安全圣地', 'Region Guardians & Safe Zone', 'エリア守護者＆安全区')}</div>
                <div className="pkb-guard-chain">
                  {regionMeta.guardians.map((sp, i) => {
                    const gName = trSpeciesName(lang, SPECIES_CATALOG[sp].defaultName);
                    return (
                      <React.Fragment key={`${sp}_${i}`}>
                        <div
                          className="pkb-guard-tile"
                          title={l(`区域 ${i + 1} · ${SPECIES_CATALOG[sp].defaultName}`, `Zone ${i + 1} · ${gName}`, `エリア ${i + 1}・${gName}`)}
                        >
                          <img
                            src={SPECIES_CATALOG[sp].stageSprites.adult.static}
                            alt={gName}
                            className="pkb-guard-tile-img"
                            draggable={false}
                          />
                          <span className="pkb-guard-tile-name">{gName}</span>
                        </div>
                        {i < 2 && <em className="pkb-guard-arrow">→</em>}
                      </React.Fragment>
                    );
                  })}
                  <div
                    className="pkb-guard-tile is-sanctuary"
                    title={l('安全区圣地 · 精灵中心 + 商店', 'Safe Zone · Pokémon Center & Mart', '安全区・ポケモンセンター＆ショップ')}
                  >
                    <PixelItemImg src="/sprites/items/potion.png" size={26} />
                    <span className="pkb-guard-tile-name">{l('安全区', 'Safe Zone', '安全区')}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT: Ready Panel (准备游戏 · 模式 · 难度 · 出发!) */}
            <aside className="pkb-ready-panel">
              <div
                className="pkb-ready-head"
                style={{ backgroundColor: regionMeta.headerColor }}
              >
                <strong>{l('准备游戏', 'Ready to Roll', '出撃準備')}</strong>
                <span>{trRegionName(lang, regionMeta.name)}</span>
              </div>

              <div className="pkb-ready-body">
                <div className="pkb-sec-lbl">{l('模式', 'Mode', 'モード')}</div>
                <div className="pkb-mode-pair">
                  <button
                    type="button"
                    className={`pkb-mode-card ${gameMode === 'story' ? 'is-story-on' : ''}`}
                    onClick={() => {
                      sound.play('cursor');
                      setGameMode('story');
                    }}
                  >
                    <PixelItemImg src="/sprites/items/poke-ball.png" size={18} />
                    <div>
                      <strong>{l('剧情模式', 'Adventure', 'ストーリー')}</strong>
                      <small>{l('区域、守护者与圣地', 'Biomes, Bosses & Safe Zones', 'エリア・守護者・安全区')}</small>
                    </div>
                  </button>
                  <button
                    type="button"
                    className={`pkb-mode-card ${gameMode === 'endless' ? 'is-endless-on' : ''}`}
                    onClick={() => {
                      sound.play('cursor');
                      setGameMode('endless');
                    }}
                  >
                    <PixelItemImg src="/sprites/items/vs-seeker.png" size={18} />
                    <div>
                      <strong>{l('无尽模式', 'Endless', 'エンドレス')}</strong>
                      <small>{l('无限宝可梦群与里程碑', 'Infinite waves & milestones', '無限ウェーブ＆記録挑戦')}</small>
                    </div>
                  </button>
                </div>

                <div className="pkb-sec-lbl">{l('难度', 'Difficulty', '難易度')}</div>
                <div className="pkb-diff-list">
                  {DIFFICULTIES.map((rawD) => {
                    const d = trDifficultyMeta(lang, rawD);
                    const active = d.id === difficultyId;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        className={`pkb-diff-btn ${active ? `is-on diff-${d.id}` : ''}`}
                        onClick={() => {
                          sound.play('cursor');
                          setDifficultyId(d.id);
                        }}
                      >
                        <strong>{d.label}</strong>
                        <small className="pkb-diff-full-desc">{d.badgeText} · {d.desc}</small>
                        <small className="pkb-diff-compact-badge">{d.badgeText}</small>
                      </button>
                    );
                  })}
                </div>
                <div className="pkb-diff-compact-note">
                  {trDifficultyMeta(lang, diffMeta).badgeText} · {trDifficultyMeta(lang, diffMeta).desc}
                </div>

                <div className="pkb-record-box">
                  <div className="pkb-record-row">
                    <span>{l('当前随从出战', 'Active Squad', '出撃パーティ')}</span>
                    <strong>{l(`${Math.min(save.pets.length, 3)} 只（局内可随时暂停调整）`, `${Math.min(save.pets.length, 3)} Pokémon (editable anytime)`, `${Math.min(save.pets.length, 3)} 体（いつでも変更可能）`)}</strong>
                  </div>
                  <div className="pkb-record-row">
                    <span>{l('通关守护者奖励', 'Boss Clear Reward', '守護者撃破報酬')}</span>
                    <strong className="is-gold">+{Math.round(regionMeta.rewardCoins * diffMeta.rewardMult)} {l('金币 + Boss收服', 'Coins + Boss Catch', 'コイン＋ボス捕獲')}</strong>
                  </div>
                </div>
              </div>

              <button
                type="button"
                className="pkb-launch-cta"
                onClick={handleLaunchRun}
              >
                <PixelItemImg src="/sprites/items/poke-ball.png" size={20} />
                <span>{l('出发！', 'Launch!', '出発！')}</span>
                <em>{l('回车', 'Enter', 'Enter')}</em>
              </button>
            </aside>
          </div>
        </div>
      )}

    </>
  );
};
