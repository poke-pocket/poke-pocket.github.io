import type { LcdSharedCtx } from './lcdViewTypes';
import React, { useMemo, useState } from 'react';
import { ACCESSORY_CATALOG, ACHIEVEMENTS, FOOD_CATALOG, POKEDEX_ORDER, ROOM_CATALOG, SPECIES_CATALOG, getDexGenerationByNo, getGrowthStage, getIvRank, getPokemonCryId } from '../../data/catalog';
import { GYM_BADGE_CATALOG, POKEMON_SKIN_CATALOG, ensureFreshMetaProgress } from '../../data/metaProgression';
import {
  getAvailableAwakeningForms,
  getAwakeningFormSpriteUrl,
  getAwakeningKindLabel,
} from '../../data/awakeningForms';
import { resolveBadgeIconName } from '../../data/pixelIcons';
import { ALL_SURVIVOR_SKILL_IDS, DIFFICULTIES, POKEMON_TYPE_18_META, SURVIVOR_SKILLS, TYPE_ID_ORDER, type PokemonType18, type SurvivorSkillId } from '../../data/survivorsTactics';
import { POKEMON_TYPE_PIXEL_GRIDS, getPokemonTypePixelPalette } from '../../data/pokemonTypeIcons';
import type { SpeciesId } from '../../types/pet';
import { getAccessoryAvailability, getBallAvailability, getPetIVs } from '../../utils/petEngine';
import { sound } from '../../utils/sound';
import { type AppLang, trTypeLabel } from '../../data/i18n';
import {
  trItemLabel,
  trMoveDesc,
  trMoveName,
  trSpeciesName,
  trSpeciesSummary,
  trStageName,
} from '../../data/i18nGame';
import {
  trAchievement,
  trCollectorRank,
  trDifficultyMeta,
  trSkinMeta,
} from '../../data/i18nAchievements';
import { trDiaryText } from '../../data/i18nHandheld';
import { trGymBadgeMeta } from '../../data/i18nMeta';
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
  const [dexFormShinyPreview, setDexFormShinyPreview] = useState(false);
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

          const collectorRank = trCollectorRank(lang, overallPct);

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
              title: l('宝可梦', 'Pokémon', 'ポケモン'),
              owned: pokeOwned,
              total: pokeTotal,
              color: '#ff6b6b',
              sprite: '/sprites/items/poke-ball.png',
            },
            {
              tab: 'skills',
              title: l('招式', 'Moves', 'わざ'),
              owned: skillsOwned,
              total: skillsTotal,
              color: '#f59f00',
              sprite: '/sprites/items/magnet.png',
            },
            {
              tab: 'items',
              title: l('道具与球舱', 'Items & Balls', 'どうぐ・ボール'),
              owned: itemsOwned,
              total: itemsTotal,
              color: '#339af0',
              sprite: '/sprites/items/berry-pouch.png',
            },
            {
              tab: 'journey',
              title: l('成就与历程', 'Journey Log', '実績・記録'),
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
                      aria-label={l(`总收集完成度 ${overallPct}%`, `Total completion ${overallPct}%`, `総合達成度 ${overallPct}%`)}
                    >
                      <div className="dex-donut-inner">
                        <strong>{overallPct}%</strong>
                        <small>{l('完成度', 'Done', '達成度')}</small>
                      </div>
                    </div>
                    <div className="dex-rank-meta">
                      <span className="dex-rank-kicker inline-icon-row">
                        <PixelIcon name="crown" size={11} />
                        <span>{l('宝可梦图鉴+', 'POKéDEX+', 'ポケモン図鑑+')}</span>
                      </span>
                      <strong className="dex-rank-title">{collectorRank}</strong>
                      <small>
                        {l(
                          `全图鉴收录 ${totalCollected} / ${totalPossible} 项`,
                          `Collected ${totalCollected} / ${totalPossible}`,
                          `登録数 ${totalCollected} / ${totalPossible}`,
                        )}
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
                            <small>{l(`${pct}% 已收录`, `${pct}% Collected`, `${pct}% 登録済`)}</small>
                            <span>{l('查看 ›', 'View ›', '見る ›')}</span>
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
                    <div className="dex-gen-pills" role="tablist" aria-label={l('世代筛选', 'Generation Filter', '世代フィルター')}>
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
                          aria-label={l('清除搜索', 'Clear search', '検索をクリア')}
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
                        <span>{l('未找到匹配的宝可梦，试试切换世代或更换关键词', 'No matching Pokémon found — try another generation or keyword.', '一致するポケモンが見つかりません。')}</span>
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
                    trMoveName('en', id, sk.name).toLowerCase().includes(sq) ||
                    sk.desc.toLowerCase().includes(sq) ||
                    sk.typeLabel.toLowerCase().includes(sq) ||
                    trTypeLabel('en', sk.typeLabel).toLowerCase().includes(sq) ||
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
                          placeholder={l(
                            '搜索 865 招式名 / 属性 / 编号 / 效果...',
                            'Search 865 moves by name, type, or #No...',
                            '865技を名前・タイプ・番号で検索...',
                          )}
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
                            aria-label={l('清空招式搜索', 'Clear move search', '技検索をクリア')}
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
                          ['all', l(`全部 ${ALL_SURVIVOR_SKILL_IDS.length}`, `All ${ALL_SURVIVOR_SKILL_IDS.length}`, `全て ${ALL_SURVIVOR_SKILL_IDS.length}`)],
                          ['physical', l(`物理 ${physTotal}`, `Phys ${physTotal}`, `物理 ${physTotal}`)],
                          ['special', l(`特殊 ${specTotal}`, `Spec ${specTotal}`, `特殊 ${specTotal}`)],
                          ['status', l(`变化 ${statusTotal}`, `Stat ${statusTotal}`, `変化 ${statusTotal}`)],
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
                      aria-label={l('按 18 种宝可梦属性筛选招式', 'Filter moves by 18 Pokémon types', '18タイプで技を絞り込み')}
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
                        title={l(`全属性（${ALL_SURVIVOR_SKILL_IDS.length} 招）`, `All Types (${ALL_SURVIVOR_SKILL_IDS.length} moves)`, `全タイプ（${ALL_SURVIVOR_SKILL_IDS.length}技）`)}
                        aria-label={l('全属性', 'All Types', '全タイプ')}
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
                        const tLoc = trTypeLabel(lang, tm.label);
                        return (
                          <button
                            key={tKey}
                            type="button"
                            title={l(`${tm.label}属性`, `${tLoc} Type`, `${tLoc}タイプ`)}
                            aria-label={l(`${tm.label}属性`, `${tLoc} Type`, `${tLoc}タイプ`)}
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
                        {l('共', 'Total', '計')} <strong>{filteredSkillIds.length}</strong> {l('招 · 已收录', '· Seen', '技 · 登録')} {seenInFiltered}
                        {dexSkillType !== 'all' && ` · ${lang === 'zh' ? `${POKEMON_TYPE_18_META[dexSkillType].label}系` : trTypeLabel(lang, POKEMON_TYPE_18_META[dexSkillType].label)}`}
                      </span>
                      <div className="skill-sort-pills">
                        {([
                          ['dex', l('编号', '#No', '番号')],
                          ['power', l('威力↓', 'PWR↓', '威力↓')],
                          ['cd', l('冷却↑', 'CD↑', 'CD↑')],
                          ['unlocked', l('已收录', 'Seen', '登録')],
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
                          {l('仅已解锁', 'Unlocked', '解放済')}
                        </button>
                      </div>
                    </div>
                    <div className="dex-skill-grid scroll-y">
                      {visibleSkillIds.length === 0 ? (
                        <div className="party-empty-hint" style={{ gridColumn: '1 / -1' }}>
                          {l('未找到匹配的招式，试试更换关键词或属性筛选', 'No matching moves found — try another keyword or type.', '一致する技が見つかりません。')}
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
                                ? l('变化', 'Stat', '変化')
                                : sk.damageClass === 'physical'
                                  ? l('物理', 'Phys', '物理')
                                  : l('特殊', 'Spec', '特殊');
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
                                      <strong>{trMoveName(lang, sid, sk.name)}</strong>
                                      <span className="dex-skill-no">#{String(sk.moveNo).padStart(3, '0')}</span>
                                      <em
                                        className={`dex-mastery-badge ${
                                          isMaxed ? 'is-maxed' : isSeen ? 'is-seen' : 'is-unseen'
                                        }`}
                                      >
                                        {isMaxed ? l('★满级', '★MAX', '★MAX') : isSeen ? l('已解锁', 'Seen', '解放済') : l('未收录', 'New', '未登録')}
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
                                        <span>{trTypeLabel(lang, sk.typeLabel)}</span>
                                      </span>
                                      <span className="sk-tag" style={{ backgroundColor: clsBg, fontSize: 9 }}>
                                        {clsLabel}
                                      </span>
                                      <span className="dex-skill-stat-chip">
                                        {isSupport && sk.powerMult === 0
                                          ? `${l('辅助', 'Supp', '補助')} · ${sk.baseCd}s`
                                          : `${l('威', 'PWR ', '威')}${sk.rawPower > 0 ? sk.rawPower : l('变', 'Var', '変')} · ${sk.baseCd}s`}
                                      </span>
                                      {sk.priority > 0 && (
                                        <span className="sk-tag" style={{ backgroundColor: '#f59f00', color: '#161420', fontSize: 8 }}>
                                          {l(`先+${sk.priority}`, `Prio+${sk.priority}`, `先+${sk.priority}`)}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                                <div className="dex-skill-foot">
                                  <p className="dex-skill-desc">{trMoveDesc(lang, sk)}</p>
                                  <span className="dex-skill-more-cue">{l('详情 ›', 'Info ›', '詳細 ›')}</span>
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
                              {l(
                                `加载更多招式（已显示 ${visibleSkillIds.length}/${filteredSkillIds.length}，还有 ${remainingSkills} 招）`,
                                `Load More Moves (${visibleSkillIds.length}/${filteredSkillIds.length} shown · ${remainingSkills} left)`,
                                `さらに読み込む（${visibleSkillIds.length}/${filteredSkillIds.length} 表示・残り ${remainingSkills}）`,
                              )}
                            </button>
                          )}
                        </>
                      )}
                    </div>
                    {selectedSkillId && SURVIVOR_SKILLS[selectedSkillId] && (
                      <SkillDetailModal
                        skillId={selectedSkillId}
                        lang={lang}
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
                    <span>{l('树果与美食', 'Berries & Treats', 'きのみ・おやつ')}</span>
                    <em>
                      {ownedFoodsCount}/{FOOD_CATALOG.length}
                    </em>
                  </div>
                  <div className="dex-item-grid">
                    {FOOD_CATALOG.map((food) => {
                      const owned = food.unlimited || (save.inventory[food.id] ?? 0) > 0;
                      const fName = trItemLabel(lang, food.name, food.itemSprite, food.id);
                      return (
                        <div
                          key={food.id}
                          className={`dex-item-card ${owned ? 'is-owned' : 'is-missing'}`}
                          title={lang === 'zh' ? `${food.name} · ${food.description}` : fName}
                        >
                          <div className={`dex-item-ico ${owned ? '' : 'is-dim'}`}>
                            <PixelItemImg src={food.itemSprite} size={28} />
                          </div>
                          <strong>{fName}</strong>
                          <em className={`dex-item-state ${owned ? 'is-owned' : ''}`}>
                            {owned ? l('已收录', 'Owned', '登録済') : l('未获得', 'Locked', '未獲得')}
                          </em>
                        </div>
                      );
                    })}
                  </div>

                  <div className="dex-section-bar">
                    <span>{l('携带道具', 'Held Items', 'もちもの')}</span>
                    <em>
                      {ownedAccCount}/{realAccessories.length}
                    </em>
                  </div>
                  <div className="dex-item-grid">
                    {realAccessories.map((acc) => {
                      const owned =
                        save.unlockedAccessories.includes(acc.id) ||
                        getAccessoryAvailability(save, acc.id).total > 0;
                      const aName = trItemLabel(lang, acc.name, acc.itemSprite, acc.id);
                      return (
                        <div
                          key={acc.id}
                          className={`dex-item-card ${owned ? 'is-owned' : 'is-missing'}`}
                          title={lang === 'zh' ? `${acc.name} · ${acc.description}` : aName}
                        >
                          <div className={`dex-item-ico ${owned ? '' : 'is-dim'}`}>
                            <PixelItemImg src={acc.itemSprite} size={28} />
                          </div>
                          <strong>{aName}</strong>
                          <em className={`dex-item-state ${owned ? 'is-owned' : ''}`}>
                            {owned ? l('已收录', 'Owned', '登録済') : l('未获得', 'Locked', '未獲得')}
                          </em>
                        </div>
                      );
                    })}
                  </div>

                  <div className="dex-section-bar">
                    <span>{l('精灵球舱', 'Poké Ball Capsules', 'ボールルーム')}</span>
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
                      const rName = trItemLabel(lang, rm.shortName, rm.ballSprite, rm.id);
                      return (
                        <div
                          key={rm.id}
                          className={`dex-item-card ${owned ? 'is-owned' : 'is-missing'}`}
                          title={lang === 'zh' ? `${rm.shortName} · ${rm.description}` : rName}
                        >
                          <div className={`dex-item-ico ${owned ? '' : 'is-dim'}`}>
                            <PixelItemImg src={rm.ballSprite} size={28} />
                          </div>
                          <strong>{rName}</strong>
                          <em className={`dex-item-state ${owned ? 'is-owned' : ''}`}>
                            {owned ? l('已收录', 'Owned', '登録済') : l('未获得', 'Locked', '未獲得')}
                          </em>
                        </div>
                      );
                    })}
                  </div>

                  <div className="dex-section-bar">
                    <span>{l('精灵外观涂装', 'Pokémon Skins', 'ポケモンスキン')}</span>
                    <em>
                      {ownedSkinsCount}/{collectibleSkins.length}
                    </em>
                  </div>
                  <div className="dex-item-grid">
                    {collectibleSkins.map((rawSk) => {
                      const sk = trSkinMeta(lang, rawSk);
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
                            {owned ? l('已收录', 'Owned', '登録済') : l('未获得', 'Locked', '未獲得')}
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
                    <span>{l('难度制霸印记', 'Difficulty Clear Seals', '難易度制覇スタンプ')}</span>
                    <em>
                      {meta.clearedDifficulties.length}/{DIFFICULTIES.length}
                    </em>
                  </div>
                  <div className="dex-medal-row is-diff-row">
                    {DIFFICULTIES.map((rawDiff) => {
                      const diff = trDifficultyMeta(lang, rawDiff);
                      const cleared = meta.clearedDifficulties.includes(diff.id);
                      return (
                        <div
                          key={diff.id}
                          className={`dex-diff-badge ${cleared ? 'is-cleared' : 'is-locked'}`}
                          title={diff.desc}
                        >
                          <PixelIcon name={cleared ? 'trophy' : 'lock'} size={13} />
                          <strong>{diff.label}</strong>
                          <small>{cleared ? l('已通关', 'Cleared', '制覇済') : l('未征服', 'Locked', '未制覇')}</small>
                        </div>
                      );
                    })}
                  </div>

                  <div className="dex-section-bar">
                    <span>{l('联盟道馆徽章', 'League Gym Badges', 'リーグ・ジムバッジ')}</span>
                    <em>
                      {earnedBadgesCount}/{GYM_BADGE_CATALOG.length}
                    </em>
                  </div>
                  <div className="dex-medal-row">
                    {GYM_BADGE_CATALOG.map((rawBadge) => {
                      const badge = trGymBadgeMeta(lang, rawBadge);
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
                            {earned ? l('已获得', 'Earned', '獲得済') : l('未挑战', 'Locked', '未獲得')}
                          </em>
                        </div>
                      );
                    })}
                  </div>

                  <div className="dex-section-bar">
                    <span>{l('冒险生涯档案', 'Adventure Career Stats', '冒険キャリア記録')}</span>
                  </div>
                  <div className="dex-kpi-row">
                    <div className="dex-kpi-card">
                      <span>{l('总击败', 'Total KOs', '総撃破')}</span>
                      <strong>{meta.totalKills}</strong>
                    </div>
                    <div className="dex-kpi-card">
                      <span>{l('击败首领', 'Boss KOs', 'ボス撃破')}</span>
                      <strong>{meta.totalBossesDefeated}</strong>
                    </div>
                    <div className="dex-kpi-card">
                      <span>{l('探索局数', 'Runs', '冒険回数')}</span>
                      <strong>{meta.totalRuns}</strong>
                    </div>
                    <div className="dex-kpi-card">
                      <span>{l('累计金币', 'Coins Earned', '累計コイン')}</span>
                      <strong>{meta.totalCoinsEarned}</strong>
                    </div>
                    <div className="dex-kpi-card">
                      <span>{l('已解锁徽章', 'Achievements', '実績バッジ')}</span>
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
          const spDisplayName = trSpeciesName(lang, dexSpeciesMeta.title);
          const spSummary = trSpeciesSummary(lang, dexSpeciesMeta);
          return (
            <div className="lcd-submenu">
              <div className="lcd-submenu-head">
                <span className="inline-icon-row">
                  <PixelItemImg src="/sprites/items/town-map.png" size={15} />
                  <span>
                    {l('图鉴', 'Dex', '図鑑')} · {dexSpeciesMeta.dexNo}{' '}
                    {dexDiscovered ? spDisplayName : l('未发现', 'Unknown', '未発見')}
                  </span>
                </span>
                <div className="dex-head-actions">
                  <button
                    type="button"
                    className={`dex-card-btn ${dexCardOpen ? 'is-active' : ''}`}
                    onClick={() => onToggleDexCard?.(selectedDexSpecies, 'baby', dexDiscovered)}
                    title={dexCardOpen ? l('收起珍藏实体闪卡', 'Hide 3D Holo Card', 'ホロカードを閉じる') : l('展开 3D 实体全息珍藏卡', 'View 3D Holo Card', '3Dホロカードを見る')}
                  >
                    <PixelIcon name="sparkle" size={11} />
                    <span>{dexCardOpen ? l('收起卡片', 'Hide Card', '閉じる') : l('珍藏卡', 'Holo Card', 'カード')}</span>
                  </button>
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
              </div>

              <div className="detail-stack">
                <div className="lcd-dex-top">
                  <div className={`dex-sprite-box square lg ${dexDiscovered ? '' : 'silhouette-wrap'}`}>
                    <PixelPetPortrait species={selectedDexSpecies} stage="baby" size={56} />
                  </div>
                  <div className="lcd-dex-meta">
                    <div className="inline-icon-row">
                      <strong>{dexDiscovered ? spDisplayName : '???'}</strong>
                      <span className={`rarity-pill r-${dexSpeciesMeta.rarity}`}>
                        {dexSpeciesMeta.rarity}
                      </span>
                      <span
                        className="poke-type-pill mini"
                        style={{ backgroundColor: dexSpeciesMeta.typeColor }}
                      >
                        <PixelIcon name={dexSpeciesMeta.typeIcon} size={9} />
                        <span>{trTypeLabel(lang, dexSpeciesMeta.typeLabel)}</span>
                      </span>
                      {dexDiscovered && (
                        <button
                          type="button"
                          className="cry-play-btn"
                          onClick={() => sound.playCry(getPokemonCryId(selectedDexSpecies, 5))}
                          title={l(`聆听 ${dexSpeciesMeta.title} 的叫声`, `Play ${spDisplayName}'s cry`, `${spDisplayName} の鳴き声を聞く`)}
                          aria-label={l('聆听叫声', 'Play cry', '鳴き声を再生')}
                        >
                          <PixelIcon name="sound_on" size={11} />
                          <span>{l('叫声', 'Cry', '鳴き声')}</span>
                        </button>
                      )}
                    </div>
                    <small>{spSummary.trait}</small>
                    <small>
                      {dexDiscovered
                        ? spSummary.description
                        : l(
                            '尚未收录此宝可梦，可前往「市场盲盒」抽取解锁！',
                            'Not yet registered — catch it in 3D wilds or draw from the Mart Gacha!',
                            '未登録です。3D冒険で捕獲するかショップガチャで仲間にしよう！',
                          )}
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
                      <span>{l('进化路线', 'Evolution', '進化ルート')}</span>
                    </button>
                    <button
                      type="button"
                      className={`lcd-subtab inline-icon-btn ${dexDetailTab === 'owned' ? 'active' : ''}`}
                      onClick={() => setDexDetailTab('owned')}
                    >
                      <PixelItemImg src="/sprites/items/poke-ball.png" size={12} />
                      <span>{l('已拥有', 'Owned', '所持中')} ({ownedOfSpecies.length})</span>
                    </button>
                  </div>
                </div>

                {dexDetailTab === 'evo' && (() => {
                  const dexAwakeForms = getAvailableAwakeningForms(selectedDexSpecies);
                  return (
                  <div className="dex-evo-forms-stack scroll-y">
                    <div className="lcd-evo-chain compact">
                      {(dexSpeciesMeta.id === 'mew'
                        ? (['baby'] as const)
                        : dexSpeciesMeta.evoLevels.adult === dexSpeciesMeta.evoLevels.teen
                          ? (['baby', 'teen'] as const)
                          : (['baby', 'teen', 'adult'] as const)
                      ).map((st, idx) => {
                        const stageLabel = dexDiscovered ? trStageName(lang, dexSpeciesMeta, st) : '???';
                        return (
                          <React.Fragment key={st}>
                            {idx > 0 && <span className="evo-next">→</span>}
                            <div
                              className={`lcd-evo-node is-card-clickable ${dexDiscovered ? 'reached' : 'locked'} ${dexCardOpen && dexCardStage === st ? 'is-card-focused' : ''}`}
                              role="button"
                              tabIndex={0}
                              title={l(`点击查看「${stageLabel}」实体珍藏闪卡`, `Inspect ${stageLabel} Holo Card`, `「${stageLabel}」ホロカードを見る`)}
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
                              <strong>{stageLabel}</strong>
                              <small>
                                {st === 'baby'
                                  ? `${dexSpeciesMeta.stageDexNos[st]} · ${l('初始', 'Base', '初期')}`
                                  : `${dexSpeciesMeta.stageDexNos[st]} · Lv.${dexSpeciesMeta.evoLevels[st]}`}
                              </small>
                            </div>
                          </React.Fragment>
                        );
                      })}
                    </div>

                    {/* True-Form Awakening Encyclopedia (Official Mega / Primal / Bond / G-Max / 18-Type Terastal) */}
                    {dexAwakeForms.length > 0 && (
                      <div className="dex-true-forms-box">
                        <div className="dex-true-forms-head">
                          <span className="inline-icon-row">
                            <PixelIcon name="sparkle" size={11} />
                            <strong>
                              {l(
                                `真形态图谱 (${dexAwakeForms.length})`,
                                `True Forms (${dexAwakeForms.length})`,
                                `真形態図譜 (${dexAwakeForms.length})`,
                              )}
                            </strong>
                          </span>
                          <button
                            type="button"
                            className={`awakening-form-btn ${dexFormShinyPreview ? 'is-active' : ''}`}
                            onClick={() => {
                              sound.play('cursor');
                              setDexFormShinyPreview((v) => !v);
                            }}
                          >
                            <PixelIcon name="star" size={9} />
                            <span>{dexFormShinyPreview ? l('异色预览', 'Shiny', '色違い') : l('原色预览', 'Normal', '通常色')}</span>
                          </button>
                        </div>
                        <div className="dex-true-forms-grid">
                          {dexAwakeForms.map((fm) => {
                            const formUrl =
                              getAwakeningFormSpriteUrl(fm, dexFormShinyPreview) ??
                              dexSpeciesMeta.stageSprites.adult.static;
                            return (
                              <button
                                key={fm.formKey}
                                type="button"
                                className="dex-true-form-card"
                                style={{ '--awake-accent': fm.auraColor } as React.CSSProperties}
                                onClick={() => sound.playCry(getPokemonCryId(selectedDexSpecies, 50))}
                                title={`${fm.name[lang]} · ${fm.perk[lang]}`}
                              >
                                <span
                                  className="awakening-kind-tag"
                                  style={{ backgroundColor: fm.auraColor }}
                                >
                                  {getAwakeningKindLabel(lang, fm.kind)}
                                </span>
                                <div className={dexDiscovered ? 'dex-true-form-img-wrap' : 'dex-true-form-img-wrap silhouette-wrap'}>
                                  <img src={formUrl} alt={dexDiscovered ? fm.name[lang] : '???'} />
                                </div>
                                <strong>{dexDiscovered ? fm.shortLabel[lang] : '???'}</strong>
                                <small>ATK x{fm.dmgMult.toFixed(2)}</small>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                  );
                })()}

                {dexDetailTab === 'owned' && (
                  ownedOfSpecies.length === 0 ? (
                    <div className="dex-owned-empty">
                      <PixelItemImg src="/sprites/items/poke-ball.png" size={24} />
                      <span>
                        {l(
                          '球盒中暂无该品种宝可梦，去盲盒商店或 3D 野外收服吧！',
                          'None in your Poké Box yet — catch one in 3D wilds or Mart Gacha!',
                          'ボックスにこのポケモンはいません。3D冒険やガチャで仲間にしよう！',
                        )}
                      </span>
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
                              {op.isAlpha && (
                                <em className="tile-tl-badge" style={{ background: '#e03131', color: '#fff' }}>
                                  {l('头目', 'α', '親')}
                                </em>
                              )}
                              {isActive ? (
                                <em className="tile-tl-badge is-cur">{l('当前', 'Active', '現在')}</em>
                              ) : (
                                <em className={`tile-tl-badge iv-${oRank}`}>{oRank}</em>
                              )}
                            </div>
                            <em className="tile-tr-lv">Lv.{op.level}</em>
                            <div className="party-sprite-hero">
                              <PixelPetSprite species={op.species} stage={ost} size={56} pose="idle0" useStatic />
                            </div>
                            <span className="tile-corner-name">{trSpeciesName(lang, op.name)}</span>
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
                <span>{l('选择特训小游戏', 'Choose Training Mini-Game', '特訓ミニゲーム選択')}</span>
              </span>
              <button type="button" className="lcd-mini-close" onClick={onExitMode}>
                {l('返回', 'Back', '戻る')}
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
                <strong>{l('接树果大作战', 'Berry Catch', 'きのみキャッチ')}</strong>
                <small>{l('接住树果与星星，躲避炸弹赢金币！', 'Catch berries & stars, dodge bombs for coins!', 'きのみと星をキャッチ、爆弾を避けてコイン獲得！')}</small>
                <span className="game-tile-tag">
                  <PixelIcon name="coin" size={10} />
                  {l('金币 & 亲密', 'Coins & Bond', 'コイン＆絆')}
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
                <strong>{l('草丛猜方向', 'Bush Peekaboo', '草むら方向当て')}</strong>
                <small>
                  {l(
                    `5 轮直觉对决，猜中 ${pet.name} 会扑向哪边！`,
                    `5-round intuition duel — guess where ${trSpeciesName(lang, pet.name)} leaps!`,
                    `5ラウンド勝負！${trSpeciesName(lang, pet.name)}の飛び出す方向を当てよう！`,
                  )}
                </small>
                <span className="game-tile-tag">
                  <PixelIcon name="star" size={10} />
                  {l('直觉特训', 'Intuition Drill', '直感トレーニング')}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* ACHIEVEMENTS */}
        {mode === 'achievements' && (() => {
          const ACH_TABS: { id: 'all' | 'care' | 'dex' | 'battle' | 'collect' | 'legend'; label: string }[] = [
            { id: 'all', label: l('全部', 'All', '全て') },
            { id: 'care', label: l('养成', 'Care', '育成') },
            { id: 'dex', label: l('图鉴', 'Dex', '図鑑') },
            { id: 'battle', label: l('战斗', 'Battle', '戦闘') },
            { id: 'collect', label: l('收藏', 'Collect', '収集') },
            { id: 'legend', label: l('传说', 'Legend', '伝説') },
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
                  <span>{l('成就徽章', 'Achievements', '実績バッジ')} ({save.unlockedAchievements.length}/{ACHIEVEMENTS.length})</span>
                </span>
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
                  const trAch = trAchievement(lang, ach);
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
                          <strong>{trAch.title}</strong>
                        </div>
                        <span className={`ach-reward-pill ${done ? 'is-done' : ''}`}>
                          {done ? l('✓ 已达成', '✓ Done', '✓ 達成') : `+${ach.rewardCoins}${l('币', '¢', '¢')}`}
                        </span>
                      </div>
                      <small className="ach-card-desc">{trAch.description}</small>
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
                <span>{l('冒险日记', 'Adventure Diary', '冒険日記')}</span>
              </span>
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
            <div className="lcd-diary-wrap">
              <div className="lcd-submenu-list">
                {save.diary.slice(0, 14).map((entry) => (
                  <div key={entry.id} className="lcd-menu-row static">
                    <span className="row-left">
                      <PixelIcon name={resolveBadgeIconName(entry.badge)} size={13} />
                      <span className="diary-snippet">
                        {trSpeciesName(lang, entry.petName)}: {trDiaryText(lang, entry.text)}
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
                  {l('存档管理', 'Save Manager', 'セーブ管理')}
                </button>
                {!confirmReset ? (
                  <button
                    type="button"
                    className="lcd-mini-close"
                    onClick={() => setConfirmReset(true)}
                  >
                    {l('重置存档', 'Reset Save', 'データ初期化')}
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
                      {l('确认清空', 'Confirm Wipe', '初期化確定')}
                    </button>
                    <button
                      type="button"
                      className="lcd-mini-close"
                      onClick={() => setConfirmReset(false)}
                    >
                      {l('取消', 'Cancel', 'キャンセル')}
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
