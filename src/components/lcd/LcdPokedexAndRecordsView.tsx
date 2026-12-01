import type { LcdSharedCtx } from './lcdViewTypes';
import React, { useMemo, useState } from 'react';
import { ACCESSORY_CATALOG, ACHIEVEMENTS, FOOD_CATALOG, POKEDEX_ORDER, ROOM_CATALOG, SPECIES_CATALOG, getDexGenerationByNo, getGrowthStage, getIvRank, getPokemonCryId } from '../../data/catalog';
import { GYM_BADGE_CATALOG, POKEMON_SKIN_CATALOG, ensureFreshMetaProgress } from '../../data/metaProgression';
import { resolveBadgeIconName } from '../../data/pixelIcons';
import { ALL_SURVIVOR_SKILL_IDS, DIFFICULTIES, POKEMON_TYPE_18_META, SURVIVOR_SKILLS, TYPE_ID_ORDER, type PokemonType18, type SurvivorSkillId } from '../../data/survivorsTactics';
import { POKEMON_TYPE_PIXEL_GRIDS, getPokemonTypePixelPalette } from '../../data/pokemonTypeIcons';
import type { SpeciesId } from '../../types/pet';
import { getAccessoryAvailability, getBallAvailability, getPetIVs } from '../../utils/petEngine';
import { sound } from '../../utils/sound';
import { type AppLang } from '../../data/i18n';
import { trSpeciesName } from '../../data/i18nGame';
import { PixelGrid, PixelIcon, PixelItemImg, PixelPetPortrait, PixelPetSprite } from '../PixelSprite';
import { SkillDetailModal } from './SkillDetailModal';

const DEX_GEN_TABS: { gen: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9; zh: string; en: string; ja: string }[] = [
  { gen: 0, zh: '全部', en: 'All', ja: 'すべて' },
  { gen: 1, zh: '关都', en: 'Kanto', ja: 'カントー' },
  { gen: 2, zh: '城都', en: 'Johto', ja: 'ジョウト' },
  { gen: 3, zh: '丰缘', en: 'Hoenn', ja: 'ホウエン' },
  { gen: 4, zh: '神奥', en: 'Sinnoh', ja: 'シンオウ' },
  { gen: 5, zh: '合众', en: 'Unova', ja: 'イッシュ' },
  { gen: 6, zh: '卡洛斯', en: 'Kalos', ja: 'カロス' },
  { gen: 7, zh: '阿罗拉', en: 'Alola', ja: 'アローラ' },
  { gen: 8, zh: '伽勒尔', en: 'Galar', ja: 'ガラル' },
  { gen: 9, zh: '帕底亚', en: 'Paldea', ja: 'パルデア' },
];

/* eslint-disable @typescript-eslint/no-explicit-any */
export const LcdPokedexAndRecordsView: React.FC<{ ctx: LcdSharedCtx }> = ({ ctx }) => {
  const { achCategory, confirmReset, dexCardOpen, dexCardStage, dexDetailTab, dexDiscovered, dexSpeciesMeta, dexTab, menuCursor, mode, onExitMode, onGoBack, onNavigateMode, onResetSave, onStartGame, onToggleDexCard, pet, save, selectedDexSpecies, setAchCategory, setConfirmReleaseId, setConfirmReset, setDetailReturnMode, setDexDetailTab, setDexTab, setPartyDetailTab, setPetActionMenuOpen, setSelectedDexSpecies, setSelectedPartyPetId } = ctx;
  const lang: AppLang = save.prefs?.language ?? 'zh';
  const isEn = lang === 'en';
  const isJa = lang === 'ja';
  const l = (zh: string, en: string, ja: string) => (isEn ? en : isJa ? ja : zh);
  const [dexGenFilter, setDexGenFilter] = useState<0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9>(0);
  const [dexSearch, setDexSearch] = useState('');
  const [dexSkillFilter, setDexSkillFilter] = useState<'all' | 'physical' | 'special' | 'status'>('all');
  const [dexSkillType, setDexSkillType] = useState<'all' | PokemonType18>('all');
  const [dexSkillSearch, setDexSkillSearch] = useState('');
  const [dexSkillSort, setDexSkillSort] = useState<'dex' | 'power' | 'cd' | 'unlocked'>('dex');
  const [dexSkillOnlySeen, setDexSkillOnlySeen] = useState(false);
  const [dexSkillLimit, setDexSkillLimit] = useState(48);
  const [selectedSkillId, setSelectedSkillId] = useState<SurvivorSkillId | null>(null);

  const discoveredSet = useMemo(() => new Set(save.discoveredSpecies), [save.discoveredSpecies]);
  const ownedSpeciesSet = useMemo(() => {
    const set = new Set<SpeciesId>();
    for (const p of save.pets) set.add(p.species);
    for (const p of save.storedPets ?? []) set.add(p.species);
    return set;
  }, [save.pets, save.storedPets]);
  const ownedCountBySpecies = useMemo(() => {
    const map = new Map<SpeciesId, number>();
    for (const p of save.pets) {
      map.set(p.species, (map.get(p.species) ?? 0) + 1);
    }
    return map;
  }, [save.pets]);

  const filteredDexSpecies = useMemo(() => {
    const q = dexSearch.trim().toLowerCase();
    return POKEDEX_ORDER.filter((sp) => {
      const m = SPECIES_CATALOG[sp];
      if (dexGenFilter !== 0 && getDexGenerationByNo(m.dexNo) !== dexGenFilter) {
        return false;
      }
      if (!q) return true;
      const unlocked = discoveredSet.has(sp);
      if (
        m.dexNo.toLowerCase().includes(q) ||
        m.stageDexNos.teen.toLowerCase().includes(q) ||
        m.stageDexNos.adult.toLowerCase().includes(q)
      ) {
        return true;
      }
      if (!unlocked) return false;
      return (
        m.title.toLowerCase().includes(q) ||
        m.stageNames.teen.toLowerCase().includes(q) ||
        m.stageNames.adult.toLowerCase().includes(q) ||
        m.english.toLowerCase().includes(q) ||
        m.typeLabel.toLowerCase().includes(q)
      );
    });
  }, [dexGenFilter, dexSearch, discoveredSet]);
  return (
    <>
        {/* POKEDEX+ MULTI-CATEGORY COLLECTION ENCYCLOPEDIA (总览 | 宝可梦 | 招式 | 道具 | 历程) */}
        {mode === 'pokedex' && (() => {
          const meta = ensureFreshMetaProgress(save.meta);
          const pokeOwned = save.discoveredSpecies.length;
          const pokeTotal = POKEDEX_ORDER.length;

          const seenSkillsSet = new Set(meta.seenSkills);
          const maxedSkillsSet = new Set(meta.maxedSkills);
          const skillsOwned = ALL_SURVIVOR_SKILL_IDS.filter((id) => seenSkillsSet.has(id)).length;
          const skillsTotal = ALL_SURVIVOR_SKILL_IDS.length;

          const realAccessories = ACCESSORY_CATALOG.filter((a) => a.id !== 'none');
          const ownedFoodsCount = FOOD_CATALOG.filter(
            (f) => f.unlimited || (save.inventory[f.id] ?? 0) > 0,
          ).length;
          const ownedAccCount = realAccessories.filter(
            (a) => save.unlockedAccessories.includes(a.id) || getAccessoryAvailability(save, a.id).total > 0,
          ).length;
          const ownedRoomsCount = ROOM_CATALOG.filter(
            (r) => r.id === 'pokeball_room' || save.unlockedRooms.includes(r.id) || getBallAvailability(save, r.id).total > 0,
          ).length;
          const collectibleSkins = POKEMON_SKIN_CATALOG.filter((sk) => sk.id !== 'classic');
          const ownedSkinsCount = collectibleSkins.filter(
            (sk) => (meta.unlockedSkins ?? []).includes(sk.id) || save.pets.some((p) => p.skin === sk.id),
          ).length;
          const itemsOwned = ownedFoodsCount + ownedAccCount + ownedRoomsCount + ownedSkinsCount;
          const itemsTotal =
            FOOD_CATALOG.length + realAccessories.length + ROOM_CATALOG.length + collectibleSkins.length;

          const earnedBadgesCount = (meta.unlockedBadges ?? []).length;
          const journeyOwned =
            save.unlockedAchievements.length + meta.clearedDifficulties.length + earnedBadgesCount;
          const journeyTotal =
            ACHIEVEMENTS.length + DIFFICULTIES.length + GYM_BADGE_CATALOG.length;

          const totalCollected = pokeOwned + skillsOwned + itemsOwned + journeyOwned;
          const totalPossible = Math.max(1, pokeTotal + skillsTotal + itemsTotal + journeyTotal);
          const overallPct = Math.min(100, Math.round((totalCollected / totalPossible) * 100));

          const collectorRank =
            overallPct >= 95
              ? '传说收藏家'
              : overallPct >= 70
                ? '关都大师'
                : overallPct >= 45
                  ? '资深图鉴专家'
                  : overallPct >= 20
                    ? '见习研究员'
                    : '新手收藏家';

          const categoryCards: {
            tab: 'pokemon' | 'skills' | 'items' | 'journey';
            title: string;
            owned: number;
            total: number;
            color: string;
            sprite: string;
          }[] = [
            {
              tab: 'pokemon',
              title: '宝可梦',
              owned: pokeOwned,
              total: pokeTotal,
              color: '#ff6b6b',
              sprite: '/sprites/items/poke-ball.png',
            },
            {
              tab: 'skills',
              title: '招式',
              owned: skillsOwned,
              total: skillsTotal,
              color: '#f59f00',
              sprite: '/sprites/items/magnet.png',
            },
            {
              tab: 'items',
              title: '道具与球舱',
              owned: itemsOwned,
              total: itemsTotal,
              color: '#339af0',
              sprite: '/sprites/items/berry-pouch.png',
            },
            {
              tab: 'journey',
              title: '成就与历程',
              owned: journeyOwned,
              total: journeyTotal,
              color: '#40c057',
              sprite: '/sprites/items/kings-rock.png',
            },
          ];

          return (
            <div className="lcd-submenu">
              <div className="lcd-submenu-head">
                <div className="lcd-subtabs is-dex-tabs">
                  <button
                    type="button"
                    className={`lcd-subtab inline-icon-btn ${dexTab === 'overview' ? 'active' : ''}`}
                    title={l('总览', 'Overview', '概要')}
                    aria-label={l('总览', 'Overview', '概要')}
                    onClick={() => setDexTab('overview')}
                  >
                    <PixelIcon name="chart" size={12} />
                    <span>{l('总览', 'Hub', '概要')}</span>
                  </button>
                  <button
                    type="button"
                    className={`lcd-subtab inline-icon-btn ${dexTab === 'pokemon' ? 'active' : ''}`}
                    title={l('宝可梦图鉴', 'Pokédex', 'ポケモン図鑑')}
                    aria-label={l('宝可梦图鉴', 'Pokédex', 'ポケモン図鑑')}
                    onClick={() => setDexTab('pokemon')}
                  >
                    <PixelItemImg src="/sprites/items/poke-ball.png" size={13} />
                    <span>{l('宝可梦', 'Dex', '図鑑')}</span>
                  </button>
                  <button
                    type="button"
                    className={`lcd-subtab inline-icon-btn ${dexTab === 'skills' ? 'active' : ''}`}
                    title={l('招式图鉴', 'Move Dex', 'わざ図鑑')}
                    aria-label={l('招式图鉴', 'Move Dex', 'わざ図鑑')}
                    onClick={() => setDexTab('skills')}
                  >
                    <PixelIcon name="bolt" size={12} />
                    <span>{l('招式', 'Moves', 'わざ')}</span>
                  </button>
                  <button
                    type="button"
                    className={`lcd-subtab inline-icon-btn ${dexTab === 'items' ? 'active' : ''}`}
                    title={l('道具图鉴', 'Items', 'どうぐ')}
                    aria-label={l('道具图鉴', 'Items', 'どうぐ')}
                    onClick={() => setDexTab('items')}
                  >
                    <PixelItemImg src="/sprites/items/berry-pouch.png" size={13} />
                    <span>{l('道具', 'Items', '道具')}</span>
                  </button>
                  <button
                    type="button"
                    className={`lcd-subtab inline-icon-btn ${dexTab === 'journey' ? 'active' : ''}`}
                    title={l('成就与历程', 'Journey & Achievements', '記録')}
                    aria-label={l('成就与历程', 'Journey & Achievements', '記録')}
                    onClick={() => setDexTab('journey')}
                  >
                    <PixelIcon name="trophy" size={12} />
                    <span>{l('历程', 'Log', '記録')}</span>
                  </button>
                </div>
                <button
                  type="button"
                  className="lcd-mini-close"
                  onClick={() => {
                    sound.play('cancel');
                    onGoBack();
                  }}
                >
                  {l('返回', 'Back', '戻る')}
                </button>
              </div>

              {/* TAB 1: OVERVIEW */}
              {dexTab === 'overview' && (
                <div className="dex-overview-wrap scroll-y">
                  <div className="dex-overview-hero">
                    <div
                      className="dex-donut"
                      style={{
                        background: `conic-gradient(#f59f00 0% ${overallPct}%, rgba(22, 20, 32, 0.14) ${overallPct}% 100%)`,
                      }}
                      aria-label={`总收集完成度 ${overallPct}%`}
                    >
                      <div className="dex-donut-inner">
                        <strong>{overallPct}%</strong>
                        <small>完成度</small>
                      </div>
                    </div>
                    <div className="dex-rank-meta">
                      <span className="dex-rank-kicker inline-icon-row">
                        <PixelIcon name="crown" size={11} />
                        <span>宝可梦图鉴+</span>
                      </span>
                      <strong className="dex-rank-title">{collectorRank}</strong>
                      <small>
                        全图鉴收录 {totalCollected} / {totalPossible} 项
                      </small>
                    </div>
                  </div>

                  <div className="dex-cat-grid">
                    {categoryCards.map((cat) => {
                      const pct = Math.min(100, Math.round((cat.owned / Math.max(1, cat.total)) * 100));
                      return (
                        <button
                          key={cat.tab}
                          type="button"
                          className="dex-cat-card"
                          onClick={() => setDexTab(cat.tab)}
                        >
                          <div className="dex-cat-head">
                            <span className="inline-icon-row">
                              <PixelItemImg src={cat.sprite} size={18} />
                              <strong>{cat.title}</strong>
                            </span>
                            <em className="dex-cat-count">
                              {cat.owned}/{cat.total}
                            </em>
                          </div>
                          <div className="dex-cat-bar">
                            <div
                              className="dex-cat-fill"
                              style={{ width: `${pct}%`, backgroundColor: cat.color }}
                            />
                          </div>
                          <div className="dex-cat-foot">
                            <small>{pct}% 已收录</small>
                            <span>查看 ›</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 2: POKEMON (Full National Dex 1..1025 with Generation Filter + Instant Search!) */}
              {dexTab === 'pokemon' && (
                <div className="dex-pokemon-panel">
                  <div className="dex-filter-bar">
                    <div className="dex-gen-pills" role="tablist" aria-label="世代筛选">
                      {DEX_GEN_TABS.map((t) => (
                        <button
                          key={t.gen}
                          type="button"
                          role="tab"
                          aria-selected={dexGenFilter === t.gen}
                          className={`dex-gen-pill ${dexGenFilter === t.gen ? 'is-active' : ''}`}
                          onClick={() => setDexGenFilter(t.gen)}
                        >
                          {l(t.zh, t.en, t.ja)}
                        </button>
                      ))}
                    </div>
                    <div className="dex-search-row">
                      <input
                        type="text"
                        className="dex-search-input"
                        value={dexSearch}
                        onChange={(e) => setDexSearch(e.target.value)}
                        placeholder={l('搜宝可梦名 / 属性 / 编号 (如 384 / 阿尔宙斯)', 'Search Pokémon, type, or #No...', 'ポケモン名・タイプ・図鑑番号で検索...')}
                        aria-label={l('搜索宝可梦图鉴', 'Search Pokédex', '図鑑検索')}
                      />
                      {dexSearch && (
                        <button
                          type="button"
                          className="dex-search-clear"
                          onClick={() => setDexSearch('')}
                          aria-label="清除搜索"
                        >
                          ×
                        </button>
                      )}
                      <span className="dex-count-chip">
                        {filteredDexSpecies.length}/{POKEDEX_ORDER.length}
                      </span>
                    </div>
                  </div>
                  <div className="lcd-grid-4 dex-compact-grid scroll-y">
                    {filteredDexSpecies.length === 0 ? (
                      <div className="dex-owned-empty" style={{ gridColumn: '1 / -1' }}>
                        <span>未找到匹配的宝可梦，试试切换世代或更换关键词</span>
                      </div>
                    ) : (
                      filteredDexSpecies.map((sp) => {
                        const spMeta = SPECIES_CATALOG[sp];
                        const unlocked = discoveredSet.has(sp);
                        const ownedCnt = ownedCountBySpecies.get(sp) ?? 0;
                        return (
                          <button
                            key={sp}
                            type="button"
                            className={`lcd-dex-tile ${unlocked ? 'unlocked' : 'locked'}`}
                            onClick={() => {
                              setSelectedDexSpecies(sp);
                              setDexDetailTab('evo');
                              if (unlocked) {
                                sound.playCry(getPokemonCryId(sp, 5));
                              }
                              onNavigateMode('pokedex_detail');
                            }}
                          >
                            <span className="dex-tile-no">{spMeta.dexNo}</span>
                            {ownedCnt > 0 && <em className="dex-owned-pin">×{ownedCnt}</em>}
                            <div className={`dex-sprite-hero ${unlocked ? '' : 'silhouette-wrap'}`}>
                              <PixelPetSprite species={sp} stage="baby" size={56} pose="idle0" useStatic />
                            </div>
                            <span className="tile-corner-name">{unlocked ? trSpeciesName(lang, spMeta.title) : '???'}</span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* TAB 3: SKILLS (Full National Move Dex — 865 Official Gen 1–Gen 9 Moves!) */}
              {dexTab === 'skills' && (() => {
                const physTotal = ALL_SURVIVOR_SKILL_IDS.filter((id) => SURVIVOR_SKILLS[id].damageClass === 'physical').length;
                const specTotal = ALL_SURVIVOR_SKILL_IDS.filter((id) => SURVIVOR_SKILLS[id].damageClass === 'special').length;
                const statusTotal = ALL_SURVIVOR_SKILL_IDS.filter((id) => SURVIVOR_SKILLS[id].damageClass === 'status').length;
                const sq = dexSkillSearch.trim().toLowerCase();
                const filteredSkillIds = ALL_SURVIVOR_SKILL_IDS.filter((id) => {
                  const sk = SURVIVOR_SKILLS[id];
                  if (dexSkillFilter !== 'all' && sk.damageClass !== dexSkillFilter) return false;
                  if (dexSkillType !== 'all' && sk.pokemonType !== dexSkillType) return false;
                  if (dexSkillOnlySeen && !seenSkillsSet.has(id)) return false;
                  if (!sq) return true;
                  return (
                    sk.name.toLowerCase().includes(sq) ||
                    sk.desc.toLowerCase().includes(sq) ||
                    sk.typeLabel.toLowerCase().includes(sq) ||
                    sk.tag.toLowerCase().includes(sq) ||
                    String(sk.moveNo).includes(sq)
                  );
                }).sort((a, b) => {
                  const sa = SURVIVOR_SKILLS[a];
                  const sb = SURVIVOR_SKILLS[b];
                  if (dexSkillSort === 'power') {
                    const pa = sa.rawPower > 0 ? sa.rawPower : sa.category === 'support' ? -1 : 0;
                    const pb = sb.rawPower > 0 ? sb.rawPower : sb.category === 'support' ? -1 : 0;
                    if (pb !== pa) return pb - pa;
                    return sb.powerMult - sa.powerMult;
                  }
                  if (dexSkillSort === 'cd') {
                    if (sa.baseCd !== sb.baseCd) return sa.baseCd - sb.baseCd;
                    return sa.moveNo - sb.moveNo;
                  }
                  if (dexSkillSort === 'unlocked') {
                    const ra = maxedSkillsSet.has(a) ? 0 : seenSkillsSet.has(a) ? 1 : 2;
                    const rb = maxedSkillsSet.has(b) ? 0 : seenSkillsSet.has(b) ? 1 : 2;
                    if (ra !== rb) return ra - rb;
                    return sa.moveNo - sb.moveNo;
                  }
                  return sa.moveNo - sb.moveNo;
                });
                const seenInFiltered = filteredSkillIds.filter((id) => seenSkillsSet.has(id)).length;
                const visibleSkillIds = filteredSkillIds.slice(0, dexSkillLimit);
                const remainingSkills = Math.max(0, filteredSkillIds.length - visibleSkillIds.length);
                const activeSkillIdx = selectedSkillId ? filteredSkillIds.indexOf(selectedSkillId) : -1;
                return (
                  <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, gap: 5 }}>
                    <div className="party-tool-bar" style={{ marginBottom: 0 }}>
                      <div className="party-search-wrap">
                        <input
                          type="text"
                          className="party-search-input"
                          placeholder="搜索 865 招式名 / 属性 / 编号 / 效果..."
                          value={dexSkillSearch}
                          onChange={(e) => {
                            setDexSkillSearch(e.target.value);
                            setDexSkillLimit(48);
                          }}
                        />
                        {dexSkillSearch && (
                          <button
                            type="button"
                            className="party-search-clear"
                            aria-label="清空招式搜索"
                            onClick={() => {
                              setDexSkillSearch('');
                              setDexSkillLimit(48);
                            }}
                          >
                            ×
                          </button>
                        )}
                      </div>
                      <div className="party-filter-pills">
                        {([
                          ['all', `全部 ${ALL_SURVIVOR_SKILL_IDS.length}`],
                          ['physical', `物理 ${physTotal}`],
                          ['special', `特殊 ${specTotal}`],
                          ['status', `变化 ${statusTotal}`],
                        ] as const).map(([cat, label]) => (
                          <button
                            key={cat}
                            type="button"
                            className={`party-mini-pill ${dexSkillFilter === cat ? 'active' : ''}`}
                            onClick={() => {
                              sound.play('cursor');
                              setDexSkillFilter(cat);
                              setDexSkillLimit(48);
                            }}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div
                      className="dex-type-icon-bar"
                      role="tablist"
                      aria-label="按 18 种宝可梦属性筛选招式"
                      style={{
                        display: 'flex',
                        flexWrap: 'nowrap',
                        alignItems: 'center',
                        gap: 3,
                        overflowX: 'auto',
                        flexShrink: 0,
                        padding: '1px 1px 3px',
                      }}
                    >
                      <button
                        type="button"
                        title={`全属性（${ALL_SURVIVOR_SKILL_IDS.length} 招）`}
                        aria-label="全属性"
                        style={{
                          flex: '0 0 24px',
                          width: 24,
                          height: 24,
                          padding: 0,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: dexSkillType === 'all' ? '#ffe066' : '#f4f0e4',
                          border: '2px solid #161420',
                          boxShadow: dexSkillType === 'all' ? '0 0 0 #161420' : '1.5px 1.5px 0 #161420',
                          transform: dexSkillType === 'all' ? 'translate(1px, 1px)' : undefined,
                          cursor: 'pointer',
                        }}
                        onClick={() => {
                          sound.play('cursor');
                          setDexSkillType('all');
                          setDexSkillLimit(48);
                        }}
                      >
                        <PixelGrid
                          grid={POKEMON_TYPE_PIXEL_GRIDS.all}
                          palette={getPokemonTypePixelPalette('all', '#ffe066', dexSkillType === 'all')}
                          size={15}
                        />
                      </button>
                      {TYPE_ID_ORDER.filter((t) => t !== 'stellar').map((tKey) => {
                        const tm = POKEMON_TYPE_18_META[tKey];
                        const isAct = dexSkillType === tKey;
                        return (
                          <button
                            key={tKey}
                            type="button"
                            title={`${tm.label}属性`}
                            aria-label={`${tm.label}属性`}
                            style={{
                              flex: '0 0 24px',
                              width: 24,
                              height: 24,
                              padding: 0,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              backgroundColor: isAct ? tm.color : '#f4f0e4',
                              border: '2px solid #161420',
                              boxShadow: isAct ? '0 0 0 #161420' : '1.5px 1.5px 0 #161420',
                              transform: isAct ? 'translate(1px, 1px)' : undefined,
                              cursor: 'pointer',
                            }}
                            onClick={() => {
                              sound.play('cursor');
                              setDexSkillType(tKey);
                              setDexSkillLimit(48);
                            }}
                          >
                            <PixelGrid
                              grid={POKEMON_TYPE_PIXEL_GRIDS[tKey]}
                              palette={getPokemonTypePixelPalette(tKey, tm.color, isAct)}
                              size={15}
                            />
                          </button>
                        );
                      })}
                    </div>
                    {/* Compact Summary & Sort Strip */}
                    <div className="skill-list-subbar">
                      <span className="skill-list-count">
                        共 <strong>{filteredSkillIds.length}</strong> 招 · 已收录 {seenInFiltered}
                        {dexSkillType !== 'all' && ` · ${POKEMON_TYPE_18_META[dexSkillType].label}系`}
                      </span>
                      <div className="skill-sort-pills">
                        {([
                          ['dex', '编号'],
                          ['power', '威力↓'],
                          ['cd', '冷却↑'],
                          ['unlocked', '已收录'],
                        ] as const).map(([sKey, sLab]) => (
                          <button
                            key={sKey}
                            type="button"
                            className={`skill-sort-pill ${dexSkillSort === sKey ? 'active' : ''}`}
                            onClick={() => {
                              sound.play('cursor');
                              setDexSkillSort(sKey);
                              setDexSkillLimit(48);
                            }}
                          >
                            {sLab}
                          </button>
                        ))}
                        <button
                          type="button"
                          className={`skill-sort-pill is-filter ${dexSkillOnlySeen ? 'active' : ''}`}
                          onClick={() => {
                            sound.play('cursor');
                            setDexSkillOnlySeen((v) => !v);
                            setDexSkillLimit(48);
                          }}
                        >
                          仅已解锁
                        </button>
                      </div>
                    </div>
                    <div className="dex-skill-grid scroll-y">
                      {visibleSkillIds.length === 0 ? (
                        <div className="party-empty-hint" style={{ gridColumn: '1 / -1' }}>
                          未找到匹配的招式，试试更换关键词或属性筛选
                        </div>
                      ) : (
                        <>
                          {visibleSkillIds.map((sid) => {
                            const sk = SURVIVOR_SKILLS[sid];
                            const isSeen = seenSkillsSet.has(sid);
                            const isMaxed = maxedSkillsSet.has(sid);
                            const isSupport = sk.category === 'support';
                            const clsLabel =
                              sk.damageClass === 'status'
                                ? '变化'
                                : sk.damageClass === 'physical'
                                  ? '物理'
                                  : '特殊';
                            const clsBg =
                              sk.damageClass === 'status'
                                ? '#12b886'
                                : sk.damageClass === 'physical'
                                  ? '#e8590c'
                                  : '#3b5bdb';
                            return (
                              <div
                                key={sid}
                                role="button"
                                tabIndex={0}
                                className={`dex-skill-card ${isMaxed ? 'is-maxed' : isSeen ? 'is-unlocked' : 'is-locked'}`}
                                style={{ borderLeftColor: sk.color }}
                                onClick={() => {
                                  sound.play('cursor');
                                  setSelectedSkillId(sid);
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    sound.play('cursor');
                                    setSelectedSkillId(sid);
                                  }
                                }}
                              >
                                <div className="dex-skill-top">
                                  <div
                                    className="dex-skill-ico"
                                    style={{
                                      borderColor: sk.color,
                                      background: `${sk.color}18`,
                                    }}
                                  >
                                    <PixelItemImg src={sk.sprite} size={28} />
                                  </div>
                                  <div className="dex-skill-head-meta">
                                    <div className="dex-skill-name-line">
                                      <strong>{sk.name}</strong>
                                      <span className="dex-skill-no">#{String(sk.moveNo).padStart(3, '0')}</span>
                                      <em
                                        className={`dex-mastery-badge ${
                                          isMaxed ? 'is-maxed' : isSeen ? 'is-seen' : 'is-unseen'
                                        }`}
                                      >
                                        {isMaxed ? '★满级' : isSeen ? '已解锁' : '未收录'}
                                      </em>
                                    </div>
                                    <div className="dex-skill-chip-line">
                                      <span
                                        className="sk-tag skill-type-pill"
                                        style={{ backgroundColor: sk.color }}
                                      >
                                        <PixelGrid
                                          grid={POKEMON_TYPE_PIXEL_GRIDS[sk.pokemonType]}
                                          palette={getPokemonTypePixelPalette(sk.pokemonType, sk.color, true)}
                                          size={9}
                                        />
                                        <span>{sk.typeLabel}</span>
                                      </span>
                                      <span className="sk-tag" style={{ backgroundColor: clsBg, fontSize: 9 }}>
                                        {clsLabel}
                                      </span>
                                      <span className="dex-skill-stat-chip">
                                        {isSupport && sk.powerMult === 0
                                          ? `辅助 · ${sk.baseCd}s`
                                          : `威${sk.rawPower > 0 ? sk.rawPower : '变'} · ${sk.baseCd}s`}
                                      </span>
                                      {sk.priority > 0 && (
                                        <span className="sk-tag" style={{ backgroundColor: '#f59f00', color: '#161420', fontSize: 8 }}>
                                          先+{sk.priority}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                                <div className="dex-skill-foot">
                                  <p className="dex-skill-desc">{sk.desc}</p>
                                  <span className="dex-skill-more-cue">详情 ›</span>
                                </div>
                              </div>
                            );
                          })}
                          {remainingSkills > 0 && (
                            <button
                              type="button"
                              className="squad-quick-btn is-auto"
                              style={{ gridColumn: '1 / -1', height: 30 }}
                              onClick={() => {
                                sound.play('cursor');
                                setDexSkillLimit((n) => n + 60);
                              }}
                            >
                              加载更多招式（已显示 {visibleSkillIds.length}/{filteredSkillIds.length}，还有 {remainingSkills} 招）
                            </button>
                          )}
                        </>
                      )}
                    </div>
                    {selectedSkillId && SURVIVOR_SKILLS[selectedSkillId] && (
                      <SkillDetailModal
                        skillId={selectedSkillId}
                        onClose={() => setSelectedSkillId(null)}
                        onPrev={
                          activeSkillIdx > 0
                            ? () => setSelectedSkillId(filteredSkillIds[activeSkillIdx - 1])
                            : undefined
                        }
                        onNext={
                          activeSkillIdx >= 0 && activeSkillIdx < filteredSkillIds.length - 1
                            ? () => setSelectedSkillId(filteredSkillIds[activeSkillIdx + 1])
                            : undefined
                        }
                        positionLabel={
                          activeSkillIdx >= 0
                            ? `${activeSkillIdx + 1} / ${filteredSkillIds.length}`
                            : undefined
                        }
                        masteryState={
                          maxedSkillsSet.has(selectedSkillId)
                            ? 'maxed'
                            : seenSkillsSet.has(selectedSkillId)
                              ? 'seen'
                              : 'unseen'
                        }
                        ownedSpeciesSet={ownedSpeciesSet}
                        onSelectSpecies={(sp) => {
                          setSelectedSkillId(null);
                          setSelectedDexSpecies(sp);
                          setDexDetailTab('evo');
                          onNavigateMode('dex_detail');
                        }}
                      />
                    )}
                  </div>
                );
              })()}

              {/* TAB 4: ITEMS (Berries + Held Accessories + Pokeball Capsules) */}
              {dexTab === 'items' && (
                <div className="dex-items-wrap scroll-y">
                  <div className="dex-section-bar">
                    <span>树果与美食</span>
                    <em>
                      {ownedFoodsCount}/{FOOD_CATALOG.length}
                    </em>
                  </div>
                  <div className="dex-item-grid">
                    {FOOD_CATALOG.map((food) => {
                      const owned = food.unlimited || (save.inventory[food.id] ?? 0) > 0;
                      return (
                        <div
                          key={food.id}
                          className={`dex-item-card ${owned ? 'is-owned' : 'is-missing'}`}
                          title={`${food.name} · ${food.description}`}
                        >
                          <div className={`dex-item-ico ${owned ? '' : 'is-dim'}`}>
                            <PixelItemImg src={food.itemSprite} size={28} />
                          </div>
                          <strong>{food.name}</strong>
                          <em className={`dex-item-state ${owned ? 'is-owned' : ''}`}>
                            {owned ? '已收录' : '未获得'}
                          </em>
                        </div>
                      );
                    })}
                  </div>

                  <div className="dex-section-bar">
                    <span>携带道具</span>
                    <em>
                      {ownedAccCount}/{realAccessories.length}
                    </em>
                  </div>
                  <div className="dex-item-grid">
                    {realAccessories.map((acc) => {
                      const owned =
                        save.unlockedAccessories.includes(acc.id) ||
                        getAccessoryAvailability(save, acc.id).total > 0;
                      return (
                        <div
                          key={acc.id}
                          className={`dex-item-card ${owned ? 'is-owned' : 'is-missing'}`}
                          title={`${acc.name} · ${acc.description}`}
                        >
                          <div className={`dex-item-ico ${owned ? '' : 'is-dim'}`}>
                            <PixelItemImg src={acc.itemSprite} size={28} />
                          </div>
                          <strong>{acc.name}</strong>
                          <em className={`dex-item-state ${owned ? 'is-owned' : ''}`}>
                            {owned ? '已收录' : '未获得'}
                          </em>
                        </div>
                      );
                    })}
                  </div>

                  <div className="dex-section-bar">
                    <span>精灵球舱</span>
                    <em>
                      {ownedRoomsCount}/{ROOM_CATALOG.length}
                    </em>
                  </div>
                  <div className="dex-item-grid">
                    {ROOM_CATALOG.map((rm) => {
                      const owned =
                        rm.id === 'pokeball_room' ||
                        save.unlockedRooms.includes(rm.id) ||
                        getBallAvailability(save, rm.id).total > 0;
                      return (
                        <div
                          key={rm.id}
                          className={`dex-item-card ${owned ? 'is-owned' : 'is-missing'}`}
                          title={`${rm.shortName} · ${rm.description}`}
                        >
                          <div className={`dex-item-ico ${owned ? '' : 'is-dim'}`}>
                            <PixelItemImg src={rm.ballSprite} size={28} />
                          </div>
                          <strong>{rm.shortName}</strong>
                          <em className={`dex-item-state ${owned ? 'is-owned' : ''}`}>
                            {owned ? '已收录' : '未获得'}
                          </em>
                        </div>
                      );
                    })}
                  </div>

                  <div className="dex-section-bar">
                    <span>精灵外观涂装</span>
                    <em>
                      {ownedSkinsCount}/{collectibleSkins.length}
                    </em>
                  </div>
                  <div className="dex-item-grid">
                    {collectibleSkins.map((sk) => {
                      const owned =
                        (meta.unlockedSkins ?? []).includes(sk.id) ||
                        save.pets.some((p) => p.skin === sk.id);
                      return (
                        <div
                          key={sk.id}
                          className={`dex-item-card ${owned ? 'is-owned' : 'is-missing'}`}
                          title={`${sk.name} (${sk.rarityLabel}) · ${sk.desc}`}
                        >
                          <div
                            className={`dex-item-ico ${owned ? '' : 'is-dim'}`}
                            style={{ filter: owned ? sk.cssFilter : undefined }}
                          >
                            <PixelPetSprite
                              species={sk.showcaseSpecies}
                              stage={sk.showcaseStage}
                              size={30}
                              pose="idle0"
                              useStatic
                            />
                          </div>
                          <strong>{sk.name}</strong>
                          <em className={`dex-item-state ${owned ? 'is-owned' : ''}`}>
                            {owned ? '已收录' : '未获得'}
                          </em>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 5: JOURNEY */}
              {dexTab === 'journey' && (
                <div className="dex-journey-wrap scroll-y">
                  <div className="dex-section-bar">
                    <span>难度制霸印记</span>
                    <em>
                      {meta.clearedDifficulties.length}/{DIFFICULTIES.length}
                    </em>
                  </div>
                  <div className="dex-medal-row is-diff-row">
                    {DIFFICULTIES.map((diff) => {
                      const cleared = meta.clearedDifficulties.includes(diff.id);
                      return (
                        <div
                          key={diff.id}
                          className={`dex-diff-badge ${cleared ? 'is-cleared' : 'is-locked'}`}
                          title={diff.desc}
                        >
                          <PixelIcon name={cleared ? 'trophy' : 'lock'} size={13} />
                          <strong>{diff.label}</strong>
                          <small>{cleared ? '已通关' : '未征服'}</small>
                        </div>
                      );
                    })}
                  </div>

                  <div className="dex-section-bar">
                    <span>联盟道馆徽章</span>
                    <em>
                      {earnedBadgesCount}/{GYM_BADGE_CATALOG.length}
                    </em>
                  </div>
                  <div className="dex-medal-row">
                    {GYM_BADGE_CATALOG.map((badge) => {
                      const earned = (meta.unlockedBadges ?? []).includes(badge.id);
                      return (
                        <div
                          key={badge.id}
                          className={`dex-medal-card ${earned ? 'is-cleared' : 'is-unexplored'}`}
                          style={{ borderTopColor: badge.color }}
                          title={`${badge.name} · ${badge.perkText}`}
                        >
                          <div className={earned ? '' : 'silhouette-wrap'}>
                            <PixelItemImg src={badge.icon} size={22} />
                          </div>
                          <strong>{badge.name}</strong>
                          <em className={`dex-medal-state ${earned ? 'is-cleared' : ''}`}>
                            {earned ? '已获得' : '未挑战'}
                          </em>
                        </div>
                      );
                    })}
                  </div>

                  <div className="dex-section-bar">
                    <span>冒险生涯档案</span>
                  </div>
                  <div className="dex-kpi-row">
                    <div className="dex-kpi-card">
                      <span>总击败</span>
                      <strong>{meta.totalKills}</strong>
                    </div>
                    <div className="dex-kpi-card">
                      <span>击败首领</span>
                      <strong>{meta.totalBossesDefeated}</strong>
                    </div>
                    <div className="dex-kpi-card">
                      <span>探索局数</span>
                      <strong>{meta.totalRuns}</strong>
                    </div>
                    <div className="dex-kpi-card">
                      <span>累计金币</span>
                      <strong>{meta.totalCoinsEarned}</strong>
                    </div>
                    <div className="dex-kpi-card">
                      <span>已解锁徽章</span>
                      <strong>
                        {save.unlockedAchievements.length}/{ACHIEVEMENTS.length}
                      </strong>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {/* POKEDEX 2ND-LEVEL DETAIL (With Tabs: 进化路线 | 已拥有伙伴!) */}
        {mode === 'pokedex_detail' && (() => {
          const ownedOfSpecies = save.pets.filter((x) => x.species === selectedDexSpecies);
          return (
            <div className="lcd-submenu">
              <div className="lcd-submenu-head">
                <span className="inline-icon-row">
                  <PixelItemImg src="/sprites/items/town-map.png" size={15} />
                  <span>
                    图鉴 · {dexSpeciesMeta.dexNo}{' '}
                    {dexDiscovered ? dexSpeciesMeta.title : '未发现'}
                  </span>
                </span>
                <div className="dex-head-actions">
                  <button
                    type="button"
                    className={`dex-card-btn ${dexCardOpen ? 'is-active' : ''}`}
                    onClick={() => onToggleDexCard?.(selectedDexSpecies, 'baby', dexDiscovered)}
                    title={dexCardOpen ? '收起珍藏实体闪卡' : '展开 3D 实体全息珍藏卡'}
                  >
                    <PixelIcon name="sparkle" size={11} />
                    <span>{dexCardOpen ? '收起卡片' : '珍藏卡'}</span>
                  </button>
                  <button
                    type="button"
                    className="lcd-mini-close"
                    onClick={() => {
                      sound.play('cancel');
                      onGoBack();
                    }}
                  >
                    返回
                  </button>
                </div>
              </div>

              <div className="detail-stack">
                <div className="lcd-dex-top">
                  <div className={`dex-sprite-box square lg ${dexDiscovered ? '' : 'silhouette-wrap'}`}>
                    <PixelPetPortrait species={selectedDexSpecies} stage="baby" size={56} />
                  </div>
                  <div className="lcd-dex-meta">
                    <div className="inline-icon-row">
                      <strong>{dexDiscovered ? dexSpeciesMeta.title : '???'}</strong>
                      <span className={`rarity-pill r-${dexSpeciesMeta.rarity}`}>
                        {dexSpeciesMeta.rarity}
                      </span>
                      <span
                        className="poke-type-pill mini"
                        style={{ backgroundColor: dexSpeciesMeta.typeColor }}
                      >
                        <PixelIcon name={dexSpeciesMeta.typeIcon} size={9} />
                        <span>{dexSpeciesMeta.typeLabel}</span>
                      </span>
                      {dexDiscovered && (
                        <button
                          type="button"
                          className="cry-play-btn"
                          onClick={() => sound.playCry(getPokemonCryId(selectedDexSpecies, 5))}
                          title={`聆听 ${dexSpeciesMeta.title} 的叫声`}
                          aria-label="聆听叫声"
                        >
                          <PixelIcon name="sound_on" size={11} />
                          <span>叫声</span>
                        </button>
                      )}
                    </div>
                    <small>{dexSpeciesMeta.trait}</small>
                    <small>
                      {dexDiscovered
                        ? dexSpeciesMeta.description
                        : '尚未收录此宝可梦，可前往「市场盲盒」抽取解锁！'}
                    </small>
                  </div>
                </div>

                {/* Pokédex Detail Tabs: Evolution Chain vs Owned Pokémon of this Species */}
                <div className="detail-tabs-row">
                  <div className="lcd-subtabs">
                    <button
                      type="button"
                      className={`lcd-subtab inline-icon-btn ${dexDetailTab === 'evo' ? 'active' : ''}`}
                      onClick={() => setDexDetailTab('evo')}
                    >
                      <PixelIcon name="sparkle" size={11} />
                      <span>进化路线</span>
                    </button>
                    <button
                      type="button"
                      className={`lcd-subtab inline-icon-btn ${dexDetailTab === 'owned' ? 'active' : ''}`}
                      onClick={() => setDexDetailTab('owned')}
                    >
                      <PixelItemImg src="/sprites/items/poke-ball.png" size={12} />
                      <span>已拥有 ({ownedOfSpecies.length})</span>
                    </button>
                  </div>
                </div>

                {dexDetailTab === 'evo' && (
                  <div className="lcd-evo-chain compact">
                    {(dexSpeciesMeta.id === 'mew'
                      ? (['baby'] as const)
                      : dexSpeciesMeta.evoLevels.adult === dexSpeciesMeta.evoLevels.teen
                        ? (['baby', 'teen'] as const)
                        : (['baby', 'teen', 'adult'] as const)
                    ).map((st, idx) => (
                      <React.Fragment key={st}>
                        {idx > 0 && <span className="evo-next">→</span>}
                        <div
                          className={`lcd-evo-node is-card-clickable ${dexDiscovered ? 'reached' : 'locked'} ${dexCardOpen && dexCardStage === st ? 'is-card-focused' : ''}`}
                          role="button"
                          tabIndex={0}
                          title={`点击查看「${dexDiscovered ? dexSpeciesMeta.stageNames[st] : '???'}」实体珍藏闪卡`}
                          onClick={() => onToggleDexCard?.(selectedDexSpecies, st, dexDiscovered, true)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onToggleDexCard?.(selectedDexSpecies, st, dexDiscovered, true);
                            }
                          }}
                        >
                          <div className={dexDiscovered ? '' : 'silhouette-wrap'}>
                            <PixelPetSprite
                              species={selectedDexSpecies}
                              stage={st}
                              size={58}
                              pose="idle0"
                              useStatic={!dexDiscovered}
                            />
                          </div>
                          <strong>
                            {dexDiscovered ? dexSpeciesMeta.stageNames[st] : '???'}
                          </strong>
                          <small>
                            {st === 'baby'
                              ? `${dexSpeciesMeta.stageDexNos[st]} · 初始`
                              : `${dexSpeciesMeta.stageDexNos[st]} · Lv.${dexSpeciesMeta.evoLevels[st]}`}
                          </small>
                        </div>
                      </React.Fragment>
                    ))}
                  </div>
                )}

                {dexDetailTab === 'owned' && (
                  ownedOfSpecies.length === 0 ? (
                    <div className="dex-owned-empty">
                      <PixelItemImg src="/sprites/items/poke-ball.png" size={24} />
                      <span>球盒中暂无该品种宝可梦，去盲盒商店或 3D 野外收服吧！</span>
                    </div>
                  ) : (
                    <div className="lcd-grid-3 dex-owned-grid scroll-y">
                      {ownedOfSpecies.map((op) => {
                        const ost = getGrowthStage(op.level, op.species);
                        const oRank = getIvRank(getPetIVs(op));
                        const oBall =
                          ROOM_CATALOG.find((r) => r.id === op.ballRoom) ?? ROOM_CATALOG[0];
                        const isActive = op.id === pet.id;
                        return (
                          <button
                            key={op.id}
                            type="button"
                            className={`lcd-grid-tile compact party-compact-tile ${isActive ? 'is-selected' : ''}`}
                            onClick={() => {
                              setSelectedPartyPetId(op.id);
                              setConfirmReleaseId(null);
                              setPetActionMenuOpen(false);
                              setPartyDetailTab('stats');
                              setDetailReturnMode('party');
                              onNavigateMode('party_detail');
                            }}
                          >
                            <div className="tile-tl-group">
                              <PixelItemImg src={oBall.ballSprite} size={18} />
                              {isActive ? (
                                <em className="tile-tl-badge is-cur">当前</em>
                              ) : (
                                <em className={`tile-tl-badge iv-${oRank}`}>{oRank}</em>
                              )}
                            </div>
                            <em className="tile-tr-lv">Lv.{op.level}</em>
                            <div className="party-sprite-hero">
                              <PixelPetSprite species={op.species} stage={ost} size={56} pose="idle0" useStatic />
                            </div>
                            <span className="tile-corner-name">{op.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  )
                )}
              </div>
            </div>
          );
        })()}

        {/* MINI-GAME SELECTOR (2-Column Neo-Brutalist Pixel Grid!) */}
        {mode === 'play_menu' && (
          <div className="lcd-submenu">
            <div className="lcd-submenu-head">
              <span className="inline-icon-row">
                <PixelItemImg src="/sprites/items/vs-seeker.png" size={15} />
                <span>选择特训小游戏</span>
              </span>
              <button type="button" className="lcd-mini-close" onClick={onExitMode}>
                返回
              </button>
            </div>
            <div className="lcd-grid-2 play-menu-grid">
              <button
                type="button"
                className={`lcd-game-tile ${menuCursor % 2 === 0 ? 'is-selected' : ''}`}
                onClick={() => onStartGame('game_catch')}
              >
                <div className="game-tile-ico">
                  <PixelItemImg src="/sprites/items/oran-berry.png" size={32} />
                </div>
                <strong>接树果大作战</strong>
                <small>接住树果与星星，躲避炸弹赢金币！</small>
                <span className="game-tile-tag">
                  <PixelIcon name="coin" size={10} />
                  金币 & 亲密
                </span>
              </button>
              <button
                type="button"
                className={`lcd-game-tile ${menuCursor % 2 === 1 ? 'is-selected' : ''}`}
                onClick={() => onStartGame('game_peekaboo')}
              >
                <div className="game-tile-ico">
                  <PixelItemImg src="/sprites/items/poke-ball.png" size={32} />
                </div>
                <strong>草丛猜方向</strong>
                <small>5 轮直觉对决，猜中 {pet.name} 会扑向哪边！</small>
                <span className="game-tile-tag">
                  <PixelIcon name="star" size={10} />
                  直觉特训
                </span>
              </button>
            </div>
          </div>
        )}

        {/* ACHIEVEMENTS */}
        {mode === 'achievements' && (() => {
          const ACH_TABS: { id: 'all' | 'care' | 'dex' | 'battle' | 'collect' | 'legend'; label: string }[] = [
            { id: 'all', label: '全部' },
            { id: 'care', label: '养成' },
            { id: 'dex', label: '图鉴' },
            { id: 'battle', label: '战斗' },
            { id: 'collect', label: '收藏' },
            { id: 'legend', label: '传说' },
          ];
          const filteredAchs = ACHIEVEMENTS.filter(
            (a) => achCategory === 'all' || a.category === achCategory,
          ).sort((a, b) => {
            const ad = save.unlockedAchievements.includes(a.id) ? 1 : 0;
            const bd = save.unlockedAchievements.includes(b.id) ? 1 : 0;
            return bd - ad;
          });
          return (
            <div className="lcd-submenu">
              <div className="lcd-submenu-head">
                <span className="inline-icon-row">
                  <PixelItemImg src="/sprites/items/kings-rock.png" size={15} />
                  <span>成就徽章 ({save.unlockedAchievements.length}/{ACHIEVEMENTS.length})</span>
                </span>
                <button
                  type="button"
                  className="lcd-mini-close"
                  onClick={() => {
                    sound.play('cancel');
                    onGoBack();
                  }}
                >
                  返回
                </button>
              </div>
              <div className="ach-cat-bar">
                {ACH_TABS.map((tab) => {
                  const tabAll = tab.id === 'all'
                    ? ACHIEVEMENTS
                    : ACHIEVEMENTS.filter((a) => a.category === tab.id);
                  const tabDone = tabAll.filter((a) => save.unlockedAchievements.includes(a.id)).length;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      className={`party-mini-pill ${achCategory === tab.id ? 'active' : ''}`}
                      onClick={() => {
                        sound.play('cursor');
                        setAchCategory(tab.id);
                      }}
                    >
                      {tab.label} {tabDone}/{tabAll.length}
                    </button>
                  );
                })}
              </div>
              <div className="lcd-grid-2 compact-grid scroll-y">
                {filteredAchs.map((ach) => {
                  const done = save.unlockedAchievements.includes(ach.id);
                  return (
                    <div
                      key={ach.id}
                      className={`lcd-room-tile compact ach-badge-card ${done ? 'is-selected' : ''}`}
                    >
                      <div className="ach-card-top">
                        <div className="inline-icon-row">
                          <PixelIcon
                            name={done ? resolveBadgeIconName(ach.badge) : 'lock'}
                            size={14}
                          />
                          <strong>{ach.title}</strong>
                        </div>
                        <span className={`ach-reward-pill ${done ? 'is-done' : ''}`}>
                          {done ? '✓ 已达成' : `+${ach.rewardCoins}币`}
                        </span>
                      </div>
                      <small className="ach-card-desc">{ach.description}</small>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {/* DIARY & RESET */}
        {mode === 'diary' && (
          <div className="lcd-submenu">
            <div className="lcd-submenu-head">
              <span className="inline-icon-row">
                <PixelItemImg src="/sprites/items/adventure-diary.png" size={16} />
                <span>冒险日记</span>
              </span>
              <button
                type="button"
                className="lcd-mini-close"
                onClick={() => {
                  sound.play('cancel');
                  onGoBack();
                }}
              >
                返回
              </button>
            </div>
            <div className="lcd-diary-wrap">
              <div className="lcd-submenu-list">
                {save.diary.slice(0, 14).map((entry) => (
                  <div key={entry.id} className="lcd-menu-row static">
                    <span className="row-left">
                      <PixelIcon name={resolveBadgeIconName(entry.badge)} size={13} />
                      <span className="diary-snippet">
                        {entry.petName}: {entry.text}
                      </span>
                    </span>
                  </div>
                ))}
              </div>
              <div className="lcd-reset-row">
                <button
                  type="button"
                  className="dex-card-btn"
                  onClick={() => {
                    sound.play('confirm');
                    onNavigateMode('saves');
                  }}
                >
                  存档管理
                </button>
                {!confirmReset ? (
                  <button
                    type="button"
                    className="lcd-mini-close"
                    onClick={() => setConfirmReset(true)}
                  >
                    重置存档
                  </button>
                ) : (
                  <div className="inline-icon-row">
                    <button
                      type="button"
                      className="lcd-mini-close danger"
                      onClick={() => {
                        setConfirmReset(false);
                        onResetSave();
                      }}
                    >
                      确认清空
                    </button>
                    <button
                      type="button"
                      className="lcd-mini-close"
                      onClick={() => setConfirmReset(false)}
                    >
                      取消
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

    </>
  );
};
