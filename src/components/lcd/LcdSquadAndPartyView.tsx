import type { LcdSharedCtx } from './lcdViewTypes';
import React from 'react';
import { NATURE_CATALOG, ROOM_CATALOG, SPECIES_CATALOG, getGrowthStage, getIvRank, getXpForNextLevel } from '../../data/catalog';
import { ensureFreshMetaProgress } from '../../data/metaProgression';
import { type PetRecord } from '../../types/pet';
import { isDevVirtualPetId } from '../../utils/devMode';
import { MAX_PET_SLOTS, getPetIVs, getPetNature, getReleaseReward } from '../../utils/petEngine';
import { sound } from '../../utils/sound';
import { type AppLang, trTypeLabel } from '../../data/i18n';
import { trSpeciesName } from '../../data/i18nGame';
import { trNature } from '../../data/i18nHandheld';
import { PixelIcon, PixelItemImg, PixelPetSprite } from '../PixelSprite';

/* eslint-disable @typescript-eslint/no-explicit-any */
export const LcdSquadAndPartyView: React.FC<{ ctx: LcdSharedCtx }> = ({ ctx }) => {
  const { batchFeedback, batchSelectedIds, confirmBatchDeposit, confirmBatchRelease, confirmBatchWithdraw, mode, onCareSquad, onDepositPetsBatch, onFeedSquad, onGoBack, onHealParty, onNavigateMode, onReleasePetsBatch, onReleaseStoredPetsBatch, onSwitchPet, onUpdateMeta, onWithdrawPetsBatch, openedFromBattle, partyBatchMode, partyBoxTab, partyGradeFilter, partySearch, partySortBy, pet, save, setBatchFeedback, setBatchSelectedIds, setConfirmBatchDeposit, setConfirmBatchRelease, setConfirmBatchWithdraw, setConfirmReleaseId, setDetailReturnMode, setPartyBatchMode, setPartyBoxTab, setPartyDetailTab, setPartyGradeFilter, setPartySearch, setPartySortBy, setPetActionMenuOpen, setSelectedPartyPetId, setSquadPickerSlot, squadPickerSlot } = ctx;
  const lang: AppLang = save.prefs?.language ?? 'zh';
  const isEn = lang === 'en';
  const isJa = lang === 'ja';
  const l = (zh: string, en: string, ja: string) => (isEn ? en : isJa ? ja : zh);
  const gradeFilterLabel = (g: 'all' | 'S' | 'A' | 'B') =>
    g === 'all' ? (
      l('全部', 'All', 'すべて')
    ) : (
      <>
        {g}
        <span className="party-pill-sfx">{l('级', '-Rank', 'ランク')}</span>
      </>
    );
  const sortModeLabel = (s: string) =>
    s === 'default' ? l('排序', 'Sort', '並替') : s === 'level' ? l('等级↓', 'Lv ↓', 'Lv ↓') : l('评级↓', 'Rank ↓', 'ランク ↓');
  const [batchToastKind, setBatchToastKind] = React.useState<'ok' | 'warn'>('ok');
  const batchToastTimerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    return () => {
      if (batchToastTimerRef.current !== null) {
        window.clearTimeout(batchToastTimerRef.current);
      }
    };
  }, []);

  const showBatchToast = (message: string, kind: 'ok' | 'warn' = 'ok', durationMs = 2800) => {
    setBatchToastKind(kind);
    setBatchFeedback(message);
    if (batchToastTimerRef.current !== null) {
      window.clearTimeout(batchToastTimerRef.current);
    }
    batchToastTimerRef.current = window.setTimeout(() => {
      batchToastTimerRef.current = null;
      setBatchFeedback(null);
    }, durationMs);
  };
  return (
    <>
        {/* CURRENT ACTIVE SQUAD MANAGER (支持多编队增删、全部移出、空槽位 '+' 卡片进入第二页球盒选人!) */}
        {mode === 'squad' && (() => {
          const curMeta = ensureFreshMetaProgress(save.meta);
          const extraCap = curMeta.labLevels.squad_cap ?? 0;
          const maxSquadSize = Math.min(8, 6 + extraCap);
          const defaultTeamIds = save.pets.filter((p) => !p.isSleeping).slice(0, maxSquadSize).map((p) => p.id);
          const presets =
            curMeta.squadPresets && curMeta.squadPresets.length > 0
              ? curMeta.squadPresets
              : [
                  { id: 'sq_1', name: '队伍 1', petIds: defaultTeamIds },
                  { id: 'sq_2', name: '队伍 2', petIds: defaultTeamIds.slice(0, 3) },
                  { id: 'sq_3', name: '队伍 3', petIds: [] },
                  { id: 'sq_4', name: '队伍 4', petIds: [] },
                  { id: 'sq_5', name: '队伍 5', petIds: [] },
                ];
          const activeIdx = Math.min(presets.length - 1, Math.max(0, curMeta.activeSquadIdx ?? 0));
          const curPreset = presets[activeIdx] ?? presets[0];
          const curIds = curPreset.petIds.filter((id) => save.pets.some((p) => p.id === id));
          const activeTeamPets = curIds
            .map((id) => save.pets.find((p) => p.id === id))
            .filter((p): p is PetRecord => Boolean(p));
          const inSquadSet = new Set(curIds);

          const savePresets = (nextPresets: typeof presets, nextIdx: number) => {
            onUpdateMeta?.((prev) => ({ ...prev, squadPresets: nextPresets, activeSquadIdx: nextIdx }));
          };

          const selectPreset = (idx: number) => {
            sound.play('cursor');
            setSquadPickerSlot(null);
            savePresets(presets, idx);
          };

          const addNewPreset = () => {
            if (presets.length >= 8) {
              sound.play('error');
              return;
            }
            sound.play('confirm');
            const nextNum = presets.length + 1;
            const nextPresets = [...presets, { id: `sq_${Date.now()}`, name: `队伍 ${nextNum}`, petIds: [] }];
            setSquadPickerSlot(null);
            savePresets(nextPresets, nextPresets.length - 1);
          };

          const deleteCurrentPreset = () => {
            if (presets.length <= 1) {
              // On last remaining squad, clearing removes all members
              sound.play('cancel');
              const cleared = presets.map((pr, i) => (i === activeIdx ? { ...pr, petIds: [] } : pr));
              savePresets(cleared, 0);
              return;
            }
            sound.play('cancel');
            const nextPresets = presets.filter((_, i) => i !== activeIdx);
            const nextIdx = Math.min(activeIdx, nextPresets.length - 1);
            setSquadPickerSlot(null);
            savePresets(nextPresets, nextIdx);
          };

          const removeMemberAt = (petId: string) => {
            sound.play('cancel');
            const nextIds = curIds.filter((id) => id !== petId);
            const nextPresets = presets.map((pr, i) => (i === activeIdx ? { ...pr, petIds: nextIds } : pr));
            savePresets(nextPresets, activeIdx);
          };

          const clearAllMembers = () => {
            sound.play('cancel');
            const nextPresets = presets.map((pr, i) => (i === activeIdx ? { ...pr, petIds: [] } : pr));
            savePresets(nextPresets, activeIdx);
          };

          const pickPetForSlot = (petId: string) => {
            if (squadPickerSlot === null) return;
            const exists = inSquadSet.has(petId);
            let nextIds = [...curIds];
            if (squadPickerSlot < curIds.length) {
              // Replacing an existing slot
              const oldId = curIds[squadPickerSlot];
              if (oldId === petId) {
                setSquadPickerSlot(null);
                return;
              }
              if (exists) {
                // Swap positions cleanly!
                const otherIdx = curIds.indexOf(petId);
                nextIds[otherIdx] = oldId;
                nextIds[squadPickerSlot] = petId;
              } else {
                nextIds[squadPickerSlot] = petId;
              }
            } else {
              // Adding into an empty '+' slot
              if (exists) {
                sound.play('cancel');
                nextIds = curIds.filter((id) => id !== petId);
              } else if (curIds.length < maxSquadSize) {
                nextIds.push(petId);
              } else {
                sound.play('error');
                return;
              }
            }
            sound.play('confirm');
            const nextPresets = presets.map((pr, i) => (i === activeIdx ? { ...pr, petIds: nextIds } : pr));
            savePresets(nextPresets, activeIdx);
            setSquadPickerSlot(null);
          };

          // PAGE 2: Poké Box Picker for the clicked '+' / Replace slot!
          if (squadPickerSlot !== null) {
            const q = partySearch.trim().toLowerCase();
            const rankWeight = (r: string) => (r === 'S' ? 3 : r === 'A' ? 2 : 1);
            const pickerPets = save.pets
              .filter((p) => {
                const sp = SPECIES_CATALOG[p.species];
                const ivRank = getIvRank(getPetIVs(p));
                if (partyGradeFilter !== 'all' && ivRank !== partyGradeFilter) return false;
                if (!q) return true;
                const stName = sp.stageNames[getGrowthStage(p.level, p.species)] ?? sp.defaultName;
                return (
                  p.name.toLowerCase().includes(q) ||
                  sp.defaultName.toLowerCase().includes(q) ||
                  stName.toLowerCase().includes(q) ||
                  sp.typeLabel.toLowerCase().includes(q)
                );
              })
              .sort((a, b) => {
                if (partySortBy === 'level') return b.level - a.level;
                if (partySortBy === 'grade') {
                  const diff = rankWeight(getIvRank(getPetIVs(b))) - rankWeight(getIvRank(getPetIVs(a)));
                  return diff !== 0 ? diff : b.level - a.level;
                }
                return 0;
              });

            const replacingPet = squadPickerSlot < activeTeamPets.length ? activeTeamPets[squadPickerSlot] : null;
            return (
              <div className="lcd-submenu">
                <div className="lcd-submenu-head">
                  <span className="inline-icon-row">
                    <PixelItemImg src="/sprites/items/poke-ball.png" size={15} />
                    <span>
                      {replacingPet
                        ? `替换「${replacingPet.name}」· 选择伙伴`
                        : `为「${curPreset.name}」选择入队宝可梦 (${curIds.length}/${maxSquadSize})`}
                    </span>
                  </span>
                  <button
                    type="button"
                    className="lcd-mini-close"
                    onClick={() => {
                      sound.play('cancel');
                      setSquadPickerSlot(null);
                    }}
                  >
                    返回
                  </button>
                </div>

                {/* Compact Search + Grade Filter + Sort Toolbar */}
                <div className="party-tool-bar">
                  <div className="party-search-wrap">
                    <input
                      type="text"
                      className="party-search-input"
                      placeholder={l('搜索...', 'Search...', '検索...')}
                    title={l('搜索昵称 / 种族 / 属性', 'Search nickname / species / type', 'ニックネーム・種族・タイプで検索')}
                      value={partySearch}
                      onChange={(e) => setPartySearch(e.target.value)}
                    />
                    {partySearch && (
                      <button
                        type="button"
                        className="party-search-clear"
                        aria-label={l('清空搜索', 'Clear search', '検索をクリア')}
                        onClick={() => setPartySearch('')}
                      >
                        ×
                      </button>
                    )}
                  </div>
                  <div className="party-filter-pills">
                    {(['all', 'S', 'A', 'B'] as const).map((g) => (
                      <button
                        key={g}
                        type="button"
                        className={`party-mini-pill ${partyGradeFilter === g ? 'active' : ''}`}
                        onClick={() => {
                          sound.play('cursor');
                          setPartyGradeFilter(g);
                        }}
                      >
                        {gradeFilterLabel(g)}
                      </button>
                    ))}
                    <button
                      type="button"
                      className={`party-mini-pill ${partySortBy !== 'default' ? 'active' : ''}`}
                      onClick={() => {
                        sound.play('cursor');
                        setPartySortBy((s) => (s === 'default' ? 'level' : s === 'level' ? 'grade' : 'default'));
                      }}
                    >
                      {sortModeLabel(partySortBy)}
                    </button>
                  </div>
                </div>

                <div className="lcd-grid-4 party-compact-grid scroll-y">
                  {pickerPets.length === 0 ? (
                    <div className="party-empty-hint">{l('未找到匹配的宝可梦，试试更换筛选条件', 'No matching Pokémon — try other filters', '該当するポケモンがいません')}</div>
                  ) : (
                    pickerPets.map((p) => {
                      const inTeam = inSquadSet.has(p.id);
                      const st = getGrowthStage(p.level, p.species);
                      const ivRank = getIvRank(getPetIVs(p));
                      return (
                        <button
                          key={p.id}
                          type="button"
                          className={`lcd-grid-tile compact party-compact-tile ${inTeam ? 'is-selected' : ''}`}
                          onClick={() => pickPetForSlot(p.id)}
                        >
                          <div className="tile-tl-group">
                            {inTeam && <em className="tile-tl-badge is-lock">{l('在队', 'Squad', '編成中')}</em>}
                            {p.isAlpha && (
                              <em className="tile-tl-badge" style={{ background: '#d61f47', color: '#fff' }}>
                                {l('头目', 'α', '親')}
                              </em>
                            )}
                            <em className={`tile-tl-badge iv-${ivRank}`}>{ivRank}</em>
                          </div>
                          <em className="tile-tr-lv">Lv.{p.level}</em>
                          <div className="party-sprite-hero">
                            <PixelPetSprite species={p.species} pose="idle0" stage={st} size={56} useStatic />
                          </div>
                          <span className="tile-corner-name">{trSpeciesName(lang, p.name)}</span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            );
          }

          const autoFillBestSquad = () => {
            const rankScore = (p: PetRecord) => {
              const r = getIvRank(getPetIVs(p));
              const rw = r === 'SS' ? 40 : r === 'S' ? 28 : r === 'A' ? 16 : 6;
              return p.level * 100 + rw + p.health * 0.2;
            };
            const bestIds = [...save.pets]
              .filter((p) => !p.isSleeping)
              .sort((a, b) => rankScore(b) - rankScore(a))
              .slice(0, maxSquadSize)
              .map((p) => p.id);
            if (bestIds.length === 0) {
              sound.play('error');
              return;
            }
            sound.play('confirm');
            const nextPresets = presets.map((pr, i) => (i === activeIdx ? { ...pr, petIds: bestIds } : pr));
            savePresets(nextPresets, activeIdx);
            if (bestIds[0] && bestIds[0] !== pet.id) onSwitchPet(bestIds[0]);
          };

          const sortSquadByLevel = () => {
            if (activeTeamPets.length <= 1) {
              sound.play('cursor');
              return;
            }
            const sortedIds = [...activeTeamPets]
              .sort((a, b) => b.level - a.level || b.health - a.health)
              .map((p) => p.id);
            sound.play('confirm');
            const nextPresets = presets.map((pr, i) => (i === activeIdx ? { ...pr, petIds: sortedIds } : pr));
            savePresets(nextPresets, activeIdx);
            if (sortedIds[0] && sortedIds[0] !== pet.id) onSwitchPet(sortedIds[0]);
          };

          const injuredCount = activeTeamPets.filter((p) => p.isSick || p.health < 100).length;
          const hungryCount = activeTeamPets.filter((p) => !p.isSleeping && p.hunger < 100).length;
          const dirtyCount = activeTeamPets.filter(
            (p) => !p.isSleeping && (p.cleanliness < 100 || p.poopCount > 0),
          ).length;
          const unhappyCount = activeTeamPets.filter((p) => !p.isSleeping && p.happiness < 100).length;
          const tiredCount = activeTeamPets.filter((p) => p.energy < 100 || p.isSleeping).length;
          const needAnyCareCount = activeTeamPets.filter(
            (p) =>
              p.isSick ||
              p.health < 100 ||
              p.hunger < 100 ||
              p.cleanliness < 100 ||
              p.poopCount > 0 ||
              p.happiness < 100 ||
              p.energy < 100 ||
              p.isSleeping,
          ).length;

          const runSquadCare = (kind: 'feed' | 'clean' | 'pat' | 'rest' | 'all') => {
            const res =
              onCareSquad?.(curIds, kind) ??
              (kind === 'feed' ? onFeedSquad?.(curIds) : undefined);
            if (res?.message) {
              showBatchToast(res.message, res.ok ? 'ok' : 'warn', 2600);
            }
          };

          // PAGE 1: Current Active Squad Slot Grid with '+' Cards + Status Bars + Bottom One-Click Operations!
          return (
            <div className="lcd-submenu">
              <div className="lcd-submenu-head">
                <div className="lcd-subtabs">
                  <button type="button" className="lcd-subtab active">
                    {l('当前队伍', 'Squad', 'パーティ')} ({activeTeamPets.length}/{maxSquadSize})
                  </button>
                  <button
                    type="button"
                    className="lcd-subtab"
                    onClick={() => {
                      sound.play('cursor');
                      onNavigateMode('party');
                    }}
                  >
                    {l('全部球盒', 'Box', 'ボックス')} ({save.pets.length})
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

              {/* Multi-Squad Preset Tabs (Icon + Index + Top-Right Count Badge) + Uniform Ops */}
              <div className="squad-preset-bar">
                <div className="squad-preset-scroll">
                  {presets.map((pr, idx) => {
                    const cnt = pr.petIds.filter((id) => save.pets.some((p) => p.id === id)).length;
                    const presetLabel = lang === 'zh' ? pr.name : l('', `Squad ${idx + 1}`, `パーティ ${idx + 1}`);
                    return (
                      <button
                        key={pr.id}
                        type="button"
                        className={`squad-preset-pill ${idx === activeIdx ? 'active' : ''}`}
                        title={l(`${pr.name}（${cnt}/${maxSquadSize} 只）`, `${presetLabel} (${cnt}/${maxSquadSize})`, `${presetLabel}（${cnt}/${maxSquadSize}匹）`)}
                        aria-label={l(`${pr.name}，当前 ${cnt} 只`, `${presetLabel}, ${cnt} Pokémon`, `${presetLabel}、${cnt}匹`)}
                        onClick={() => selectPreset(idx)}
                      >
                        <PixelItemImg src="/sprites/items/poke-ball.png" size={12} />
                        <span className="squad-preset-idx">{idx + 1}</span>
                        <em className={`squad-preset-cnt ${cnt > 0 ? 'has-members' : ''}`}>{cnt}</em>
                      </button>
                    );
                  })}
                  {presets.length < 8 && (
                    <button
                      type="button"
                      className="squad-preset-add is-icon-only"
                      title={l('新建编队方案', 'New Squad Preset', '新規パーティ作成')}
                      aria-label={l('新建编队方案', 'New Squad Preset', '新規パーティ作成')}
                      onClick={addNewPreset}
                    >
                      +
                    </button>
                  )}
                </div>
                <div className="squad-preset-ops">
                  {activeTeamPets.length > 0 && (
                    <button
                      type="button"
                      className="squad-op-btn"
                      title={l('一键移出当前队伍全部成员', 'Remove all squad members', '全員を外す')}
                      onClick={clearAllMembers}
                    >
                      {l('清空成员', 'Clear', 'クリア')}
                    </button>
                  )}
                  {presets.length > 1 && (
                    <button
                      type="button"
                      className="squad-op-btn is-danger"
                      title={l(`删除「${curPreset.name}」`, `Delete preset`, `プリセット削除`)}
                      onClick={deleteCurrentPreset}
                    >
                      {l('删队', 'Del', '削除')}
                    </button>
                  )}
                </div>
              </div>

              {/* Spacious Squad Slot Grid: Filled Cards with Status Attributes & Progress Bars + Empty '+' Cards */}
              <div className="squad-slots-stage scroll-y">
                <div className="squad-active-grid is-spacious">
                  {Array.from({ length: maxSquadSize }).map((_, slotIdx) => {
                    const p = activeTeamPets[slotIdx] ?? null;
                    if (!p) {
                      return (
                        <button
                          key={`empty_${slotIdx}`}
                          type="button"
                          className="squad-add-card"
                          title={l('点击从精灵球盒选择宝可梦加入队伍', 'Pick a Pokémon from Box to join squad', 'ボックスからパーティに加えるポケモンを選択')}
                          onClick={() => {
                            sound.play('cursor');
                            setSquadPickerSlot(slotIdx);
                          }}
                        >
                          <span className="squad-add-plus">+</span>
                          <small>{l('选择宝可梦', 'Add Pokémon', 'ポケモン選択')}</small>
                        </button>
                      );
                    }
                    const spMeta = SPECIES_CATALOG[p.species];
                    const st = getGrowthStage(p.level, p.species);
                    const ivRank = getIvRank(getPetIVs(p));
                    const isLead = p.id === pet.id;
                    const hpVal = Math.max(0, Math.min(100, Math.round(p.health)));
                    const hungerVal = Math.max(0, Math.min(100, Math.round(p.hunger)));
                    const cleanVal = Math.max(0, Math.min(100, Math.round(p.cleanliness)));
                    const happyVal = Math.max(0, Math.min(100, Math.round(p.happiness)));
                    const energyVal = Math.max(0, Math.min(100, Math.round(p.energy)));
                    const xpNeed = Math.max(1, getXpForNextLevel(p.level));
                    const xpPct = Math.max(0, Math.min(100, Math.round((p.xp / xpNeed) * 100)));
                    const alertTag = p.isSick
                      ? { text: l('生病', 'Sick', '病気'), cls: 'is-danger' }
                      : hpVal < 60
                        ? { text: l('残血', 'Low HP', '瀕死'), cls: 'is-danger' }
                        : p.poopCount > 0
                          ? { text: l('待清理', 'Clean', '掃除'), cls: 'is-info' }
                          : hungerVal < 45
                            ? { text: l('饥饿', 'Hungry', '空腹'), cls: 'is-warn' }
                            : cleanVal < 45
                              ? { text: l('待洗', 'Wash', '入浴'), cls: 'is-info' }
                              : happyVal < 45
                                ? { text: l('低落', 'Sad', '不機嫌'), cls: 'is-mood' }
                                : p.isSleeping
                                  ? { text: l('休眠', 'Sleep', '睡眠'), cls: 'is-sleep' }
                                  : energyVal < 35
                                    ? { text: l('困倦', 'Tired', '眠い'), cls: 'is-sleep' }
                                    : null;
                    return (
                      <div
                        key={p.id}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData('text/plain', String(slotIdx));
                          e.dataTransfer.effectAllowed = 'move';
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.dataTransfer.dropEffect = 'move';
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          const fromIdx = Number(e.dataTransfer.getData('text/plain'));
                          if (Number.isInteger(fromIdx) && fromIdx !== slotIdx && fromIdx >= 0 && fromIdx < curIds.length && slotIdx < curIds.length) {
                            sound.play('cursor');
                            const nextIds = [...curIds];
                            const [mv] = nextIds.splice(fromIdx, 1);
                            nextIds.splice(slotIdx, 0, mv);
                            const nextPresets = presets.map((pr, i) => (i === activeIdx ? { ...pr, petIds: nextIds } : pr));
                            savePresets(nextPresets, activeIdx);
                          }
                        }}
                        className={`squad-slot-card ${isLead ? 'is-lead' : ''} ${alertTag ? 'has-alert' : ''}`}
                      >
                        <button
                          type="button"
                          className="squad-slot-main"
                          title={l(
                            `查看「${p.name}」详情与快捷养护（HP ${hpVal}% · 饱食 ${hungerVal}% · 清洁 ${cleanVal}% · 心情 ${happyVal}% · 精力 ${energyVal}%）`,
                            `Inspect ${trSpeciesName(lang, p.name)} (HP ${hpVal}% · Full ${hungerVal}% · Clean ${cleanVal}% · Mood ${happyVal}% · Energy ${energyVal}%)`,
                            `${trSpeciesName(lang, p.name)}の詳細＆ケア（HP ${hpVal}%・満腹 ${hungerVal}%・清潔 ${cleanVal}%・機嫌 ${happyVal}%・元気 ${energyVal}%）`,
                          )}
                          onClick={() => {
                            setSelectedPartyPetId(p.id);
                            setPartyDetailTab('stats');
                            setDetailReturnMode('squad');
                            onNavigateMode('party_detail');
                          }}
                        >
                          <div className="squad-slot-top">
                            <span className="squad-slot-badges">
                              {p.isAlpha && (
                                <span className="tile-tl-badge" style={{ background: '#d61f47', color: '#fff' }}>
                                  {l('头目', 'α', '親')}
                                </span>
                              )}
                              <span className={`tile-tl-badge iv-${ivRank}`}>{ivRank}</span>
                              <span
                                className="squad-type-chip"
                                style={{ backgroundColor: spMeta.typeColor }}
                              >
                                {trTypeLabel(lang, spMeta.typeLabel)}
                              </span>
                            </span>
                            <em className="tile-tr-lv">Lv.{p.level}</em>
                          </div>
                          <div className="squad-slot-hero">
                            <PixelPetSprite species={p.species} pose="idle0" stage={st} size={46} />
                            {alertTag && (
                              <span className={`squad-alert-pill ${alertTag.cls}`}>{alertTag.text}</span>
                            )}
                          </div>
                          <strong className="squad-slot-name">
                            {isLead ? '★ ' : ''}{trSpeciesName(lang, p.name)}
                          </strong>
                          {/* Compact Attribute Progress Bars (HP / Hunger / EXP) */}
                          <div className="squad-slot-stats">
                            <div className="squad-stat-row">
                              <span>HP</span>
                              <div className="squad-stat-track">
                                <div
                                  className="squad-stat-fill"
                                  style={{
                                    width: `${hpVal}%`,
                                    backgroundColor:
                                      hpVal >= 60 ? '#40c057' : hpVal >= 30 ? '#fab005' : '#fa5252',
                                  }}
                                />
                              </div>
                              <em>{hpVal}</em>
                            </div>
                            <div className="squad-stat-row">
                              <span>{l('饱', 'FD', '腹')}</span>
                              <div className="squad-stat-track">
                                <div
                                  className="squad-stat-fill"
                                  style={{
                                    width: `${hungerVal}%`,
                                    backgroundColor: hungerVal >= 45 ? '#fd7e14' : '#fa5252',
                                  }}
                                />
                              </div>
                              <em>{hungerVal}</em>
                            </div>
                            <div className="squad-stat-pair">
                              <div className="squad-stat-mini">
                                <span>{l('洁', 'CL', '潔')}</span>
                                <div className="squad-stat-track">
                                  <div
                                    className="squad-stat-fill"
                                    style={{
                                      width: `${cleanVal}%`,
                                      backgroundColor:
                                        cleanVal >= 45 && p.poopCount <= 0 ? '#15aabf' : '#fa5252',
                                    }}
                                  />
                                </div>
                                <em>{cleanVal}</em>
                              </div>
                              <div className="squad-stat-mini">
                                <span>{l('心', 'MD', '心')}</span>
                                <div className="squad-stat-track">
                                  <div
                                    className="squad-stat-fill"
                                    style={{
                                      width: `${happyVal}%`,
                                      backgroundColor: happyVal >= 45 ? '#f06595' : '#fa5252',
                                    }}
                                  />
                                </div>
                                <em>{happyVal}</em>
                              </div>
                            </div>
                            <div className="squad-stat-row">
                              <span>XP</span>
                              <div className="squad-stat-track">
                                <div
                                  className="squad-stat-fill"
                                  style={{ width: `${xpPct}%`, backgroundColor: '#339af0' }}
                                />
                              </div>
                              <em>{xpPct}%</em>
                            </div>
                          </div>
                        </button>
                        <div className="squad-slot-actions">
                          {!isLead && (
                            <button
                              type="button"
                              className="squad-mini-btn"
                              title={l('设为领队主角伙伴', 'Set as Lead Partner', '先頭にする')}
                              onClick={() => onSwitchPet(p.id)}
                            >
                              {l('领队', 'Lead', '先頭')}
                            </button>
                          )}
                          <button
                            type="button"
                            className="squad-mini-btn"
                            title={l('从球盒替换此位置宝可梦', 'Swap Pokémon from Box', '入替')}
                            onClick={() => {
                              sound.play('cursor');
                              setSquadPickerSlot(slotIdx);
                            }}
                          >
                            {l('替换', 'Swap', '入替')}
                          </button>
                          <button
                            type="button"
                            className="squad-mini-btn is-rm"
                            title={l('移出当前队伍', 'Remove from Squad', '外す')}
                            onClick={() => removeMemberAt(p.id)}
                          >
                            {l('移出', 'Out', '外す')}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {batchFeedback && (
                <div className={`squad-quick-toast ${batchToastKind === 'warn' ? 'is-warn' : ''}`}>
                  {batchFeedback}
                </div>
              )}

              {/* Bottom Compact 1-Row Pixel-Icon Toolbar (Care + Auto-Fill + Sort) */}
              <div className="squad-quick-bar">
                <button
                  type="button"
                  className={`squad-quick-btn is-heal ${injuredCount > 0 ? 'is-needed' : ''}`}
                  disabled={activeTeamPets.length === 0 || injuredCount === 0}
                  onClick={() => {
                    onHealParty?.();
                    showBatchToast(
                      l('叮咚～全队宝可梦 HP 与异常状态已完全恢复！', 'All squad Pokémon HP & status fully restored!', 'パーティ全員を回復しました！'),
                      'ok',
                      2400,
                    );
                  }}
                  title={l('一键治愈全队生病并恢复满格 HP', 'Heal Squad HP & Status', '全員回復')}
                  aria-label={l('一键治疗', 'Heal Squad', '全員回復')}
                >
                  <PixelItemImg src="/sprites/items/potion.png" size={18} />
                  {injuredCount > 0 && <em className="squad-quick-cnt">{injuredCount}</em>}
                </button>
                <button
                  type="button"
                  className={`squad-quick-btn is-feed ${hungryCount > 0 ? 'is-needed' : ''}`}
                  disabled={activeTeamPets.length === 0 || hungryCount === 0}
                  onClick={() => runSquadCare('feed')}
                  title={l('一键喂食全部饥饿伙伴', 'Feed Hungry Squad', '全員にきのみ')}
                  aria-label={l('一键喂食', 'Feed Squad', '全員にきのみ')}
                >
                  <PixelItemImg src="/sprites/items/oran-berry.png" size={18} />
                  {hungryCount > 0 && <em className="squad-quick-cnt">{hungryCount}</em>}
                </button>
                <button
                  type="button"
                  className={`squad-quick-btn is-clean ${dirtyCount > 0 ? 'is-needed' : ''}`}
                  disabled={activeTeamPets.length === 0 || dirtyCount === 0}
                  onClick={() => runSquadCare('clean')}
                  title={l('一键清洁全部伙伴', 'Clean & Bathe Squad', '全員を清潔に')}
                  aria-label={l('一键清洁', 'Clean Squad', '全員を清潔に')}
                >
                  <PixelItemImg src="/sprites/items/fresh-water.png" size={18} />
                  {dirtyCount > 0 && <em className="squad-quick-cnt">{dirtyCount}</em>}
                </button>
                <button
                  type="button"
                  className={`squad-quick-btn is-pat ${unhappyCount > 0 ? 'is-needed' : ''}`}
                  disabled={activeTeamPets.length === 0 || unhappyCount === 0}
                  onClick={() => runSquadCare('pat')}
                  title={l('一键安抚全部伙伴', 'Soothe & Pat Squad', '全員をなでる')}
                  aria-label={l('一键安抚', 'Pat Squad', '全員をなでる')}
                >
                  <PixelItemImg src="/sprites/items/soothe-bell.png" size={18} />
                  {unhappyCount > 0 && <em className="squad-quick-cnt">{unhappyCount}</em>}
                </button>
                <button
                  type="button"
                  className={`squad-quick-btn is-rest ${tiredCount > 0 ? 'is-needed' : ''}`}
                  disabled={activeTeamPets.length === 0 || tiredCount === 0}
                  onClick={() => runSquadCare('rest')}
                  title={l('一键补能恢复体力', 'Restore Squad Energy', '全員の元気回復')}
                  aria-label={l('一键补能', 'Restore Energy', '元気回復')}
                >
                  <PixelItemImg src="/sprites/items/lemonade.png" size={18} />
                  {tiredCount > 0 && <em className="squad-quick-cnt">{tiredCount}</em>}
                </button>
                <button
                  type="button"
                  className={`squad-quick-btn is-care-all ${needAnyCareCount > 0 ? 'is-needed' : ''}`}
                  disabled={activeTeamPets.length === 0 || needAnyCareCount === 0}
                  onClick={() => runSquadCare('all')}
                  title={l('一键全套护理', 'Full Care All', '一括フルケア')}
                  aria-label={l('一键全护理', 'Full Care All', '一括フルケア')}
                >
                  <PixelItemImg src="/sprites/items/lum-berry.png" size={18} />
                  {needAnyCareCount > 0 && <em className="squad-quick-cnt">{needAnyCareCount}</em>}
                </button>
                <button
                  type="button"
                  className="squad-quick-btn is-auto"
                  onClick={autoFillBestSquad}
                  title={l('自动编入最强主力阵容', 'Auto-Fill Best Squad', '最強自動編成')}
                  aria-label={l('自动编队', 'Auto Squad', '自動編成')}
                >
                  <PixelIcon name="sparkle" size={14} />
                </button>
                <button
                  type="button"
                  className="squad-quick-btn is-sort"
                  disabled={activeTeamPets.length <= 1}
                  onClick={sortSquadByLevel}
                  title={l('按等级从高到低排序', 'Sort by Level', 'Lv順ソート')}
                  aria-label={l('按级排序', 'Sort by Level', 'Lv順')}
                >
                  <PixelIcon name="arrow_up" size={13} />
                </button>
              </div>
            </div>
          );
        })()}

        {/* PARTY GRID (精灵球盒 & 寄存箱 — 统一交互、搜索筛选排序与图标化批量管理!) */}
        {mode === 'party' && (() => {
          const isStorageTab = partyBoxTab === 'storage';
          const sourceList = isStorageTab ? (save.storedPets ?? []) : save.pets;
          const q = partySearch.trim().toLowerCase();
          const rankWeight = (r: string) => (r === 'SS' ? 4 : r === 'S' ? 3 : r === 'A' ? 2 : 1);
          const filteredPets = sourceList
            .filter((p) => {
              const sp = SPECIES_CATALOG[p.species];
              const ivRank = getIvRank(getPetIVs(p));
              if (partyGradeFilter !== 'all' && ivRank !== partyGradeFilter) return false;
              if (!q) return true;
              const stName = sp.stageNames[getGrowthStage(p.level, p.species)] ?? sp.defaultName;
              return (
                p.name.toLowerCase().includes(q) ||
                sp.defaultName.toLowerCase().includes(q) ||
                stName.toLowerCase().includes(q) ||
                sp.typeLabel.toLowerCase().includes(q)
              );
            })
            .sort((a, b) => {
              if (partySortBy === 'level') return b.level - a.level;
              if (partySortBy === 'grade') {
                const diff = rankWeight(getIvRank(getPetIVs(b))) - rankWeight(getIvRank(getPetIVs(a)));
                return diff !== 0 ? diff : b.level - a.level;
              }
              return 0;
            });

          const selectedSet = new Set(
            batchSelectedIds.filter((id) => {
              if (!isStorageTab && (id === pet.id || isDevVirtualPetId(id))) return false;
              return sourceList.some((p) => p.id === id);
            }),
          );
          const selectedPets = sourceList.filter((p) => selectedSet.has(p.id));
          const previewCoins = selectedPets.reduce((acc, p) => acc + getReleaseReward(p).coins, 0);
          const selectableVisible = isStorageTab
            ? filteredPets
            : filteredPets.filter((p) => p.id !== pet.id && !isDevVirtualPetId(p.id));
          const virtualVisibleCount = isStorageTab
            ? 0
            : filteredPets.filter((p) => isDevVirtualPetId(p.id)).length;
          const realPetsCount = save.pets.filter((p) => !isDevVirtualPetId(p.id)).length;
          const freeBoxSlots = Math.max(0, MAX_PET_SLOTS - realPetsCount);

          const toggleSelectPet = (id: string) => {
            if (!isStorageTab && id === pet.id) {
              sound.play('error');
              showBatchToast('当前出战伙伴不可批量寄存或放生，请先切换出战伙伴', 'warn', 2800);
              return;
            }
            if (!isStorageTab && isDevVirtualPetId(id)) {
              sound.play('error');
              showBatchToast(
                '调试「全精灵」体验精灵不计入真实存档，不可批量寄存或放生；关闭调试开关即可一键移除',
                'warn',
                3400,
              );
              return;
            }
            sound.play('cursor');
            setConfirmBatchRelease(false);
            setConfirmBatchDeposit(false);
            setConfirmBatchWithdraw(false);
            setBatchSelectedIds((prev) =>
              prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
            );
          };

          const resetBatchState = () => {
            setBatchSelectedIds([]);
            setConfirmBatchRelease(false);
            setConfirmBatchDeposit(false);
            setConfirmBatchWithdraw(false);
          };

          return (
            <div className="lcd-submenu">
              <div className="lcd-submenu-head">
                <div className="party-storage-bar">
                  <button
                    type="button"
                    className={`lcd-subtab inline-icon-btn party-tab-btn ${partyBoxTab === 'active' ? 'active' : ''}`}
                    title={l('随身球盒', 'Pokéball Box', 'もちあるきボックス')}
                    aria-label={l('随身球盒', 'Pokéball Box', 'もちあるきボックス')}
                    onClick={() => {
                      sound.play('cursor');
                      resetBatchState();
                      setPartyBoxTab('active');
                    }}
                  >
                    <PixelItemImg src="/sprites/items/poke-ball.png" size={13} />
                    <span className="party-tab-lbl">{l('球盒', 'Box', 'ボックス')}</span>
                    <em className="party-tab-cnt">
                      {realPetsCount}/{MAX_PET_SLOTS}
                      {save.pets.length > realPetsCount ? ` +${save.pets.length - realPetsCount}` : ''}
                    </em>
                  </button>
                  <button
                    type="button"
                    className={`lcd-subtab inline-icon-btn party-tab-btn ${partyBoxTab === 'storage' ? 'active' : ''}`}
                    title={l('寄存箱', 'Storage Box', 'あずかりボックス')}
                    aria-label={l('寄存箱', 'Storage Box', 'あずかりボックス')}
                    onClick={() => {
                      sound.play('cursor');
                      resetBatchState();
                      setPartyBoxTab('storage');
                    }}
                  >
                    <PixelIcon name="gift" size={13} />
                    <span className="party-tab-lbl">{l('寄存箱', 'Storage', 'あずかり')}</span>
                    <em className="party-tab-cnt">{(save.storedPets ?? []).length}</em>
                  </button>
                </div>
                <div className="lcd-head-actions">
                  {!isStorageTab && !partyBatchMode && (() => {
                    const boxCareIds = save.pets
                      .filter(
                        (p) =>
                          p.isSick ||
                          p.health < 100 ||
                          p.hunger < 100 ||
                          p.cleanliness < 100 ||
                          p.poopCount > 0 ||
                          p.happiness < 100 ||
                          p.energy < 100 ||
                          p.isSleeping,
                      )
                      .map((p) => p.id);
                    const careLabel = l('一键全盒护理', 'Care for the whole box', '全員をまとめてケア');
                    return (
                      <button
                        type="button"
                        className={`lcd-subtab inline-icon-btn party-act-btn ${boxCareIds.length > 0 ? 'is-care-ready' : ''}`}
                        disabled={boxCareIds.length === 0}
                        title={careLabel}
                        aria-label={careLabel}
                        onClick={() => {
                          const res = onCareSquad?.(boxCareIds, 'all');
                          if (res?.message) {
                            showBatchToast(res.message, res.ok ? 'ok' : 'warn', 2600);
                          }
                        }}
                      >
                        <PixelItemImg src="/sprites/items/lum-berry.png" size={13} />
                        <span className="party-act-lbl">
                          {boxCareIds.length > 0
                            ? l(`全盒护理 (${boxCareIds.length})`, `Care All (${boxCareIds.length})`, `全員ケア (${boxCareIds.length})`)
                            : l('全盒满态', 'All Good', '全員元気')}
                        </span>
                        {boxCareIds.length > 0 && <em className="party-act-cnt">{boxCareIds.length}</em>}
                      </button>
                    );
                  })()}
                  <button
                    type="button"
                    className={`lcd-subtab inline-icon-btn party-act-btn ${partyBatchMode ? 'active' : ''}`}
                    title={partyBatchMode ? l('完成管理', 'Done', '完了') : l('批量管理', 'Batch manage', 'まとめて管理')}
                    aria-label={partyBatchMode ? l('完成管理', 'Done', '完了') : l('批量管理', 'Batch manage', 'まとめて管理')}
                    onClick={() => {
                      sound.play('cursor');
                      setPartyBatchMode((v) => {
                        if (v) resetBatchState();
                        return !v;
                      });
                    }}
                  >
                    <PixelIcon name="menu" size={13} />
                    <span className="party-act-lbl">
                      {partyBatchMode ? l('完成管理', 'Done', '完了') : l('批量管理', 'Manage', '管理')}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="lcd-mini-close"
                    onClick={() => {
                      sound.play('cancel');
                      setPartyBatchMode(false);
                      resetBatchState();
                      onGoBack();
                    }}
                  >
                    {l('返回', 'Back', '戻る')}
                  </button>
                </div>
              </div>

              {/* Compact Search + Grade Filter + Sort Toolbar */}
              <div className="party-tool-bar">
                <div className="party-search-wrap">
                  <input
                    type="text"
                    className="party-search-input"
                    placeholder={l('搜索...', 'Search...', '検索...')}
                    title={l('搜索昵称 / 种族 / 属性', 'Search nickname / species / type', 'ニックネーム・種族・タイプで検索')}
                    value={partySearch}
                    onChange={(e) => setPartySearch(e.target.value)}
                  />
                  {partySearch && (
                    <button
                      type="button"
                      className="party-search-clear"
                      aria-label={l('清空搜索', 'Clear search', '検索をクリア')}
                      onClick={() => setPartySearch('')}
                    >
                      ×
                    </button>
                  )}
                </div>
                <div className="party-filter-pills">
                  {(['all', 'S', 'A', 'B'] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      className={`party-mini-pill ${partyGradeFilter === g ? 'active' : ''}`}
                      onClick={() => {
                        sound.play('cursor');
                        setPartyGradeFilter(g);
                      }}
                    >
                      {gradeFilterLabel(g)}
                    </button>
                  ))}
                  <button
                    type="button"
                    className={`party-mini-pill ${partySortBy !== 'default' ? 'active' : ''}`}
                    title={l('切换排序方式', 'Change sort order', '並び替えを切り替え')}
                    onClick={() => {
                      sound.play('cursor');
                      setPartySortBy((s) => (s === 'default' ? 'level' : s === 'level' ? 'grade' : 'default'));
                    }}
                  >
                    {sortModeLabel(partySortBy)}
                  </button>
                </div>
              </div>

              {/* Unified Batch Action Strip (Active Box: 寄存 + 放生 | Storage Box: 放回球盒 + 放生) */}
              {partyBatchMode && (
                <div className="party-batch-bar">
                  <div className="party-batch-quick">
                    <button
                      type="button"
                      className="party-mini-pill"
                      onClick={() => {
                        setConfirmBatchRelease(false);
                        setConfirmBatchDeposit(false);
                        setConfirmBatchWithdraw(false);
                        const bIds = selectableVisible
                          .filter((p) => getIvRank(getPetIVs(p)) === 'B')
                          .map((p) => p.id);
                        if (bIds.length === 0) {
                          sound.play('error');
                          showBatchToast(
                            virtualVisibleCount > 0
                              ? '当前列表没有可选的 B 级真实精灵（调试体验精灵已锁定）'
                              : '当前列表没有可选的 B 级精灵',
                            'warn',
                            2600,
                          );
                          return;
                        }
                        sound.play('cursor');
                        setBatchSelectedIds(bIds);
                      }}
                    >
                      {l('快选B级', 'Pick B-Rank', 'Bランク選択')}
                    </button>
                    <button
                      type="button"
                      className="party-mini-pill"
                      onClick={() => {
                        setConfirmBatchRelease(false);
                        setConfirmBatchDeposit(false);
                        setConfirmBatchWithdraw(false);
                        if (selectableVisible.length === 0) {
                          sound.play('error');
                          showBatchToast(
                            virtualVisibleCount > 0
                              ? '当前仅含出战伙伴或调试体验精灵，暂无可批量操作的真实精灵'
                              : '当前没有可批量选择的精灵',
                            'warn',
                            2800,
                          );
                          return;
                        }
                        sound.play('cursor');
                        if (selectedSet.size === selectableVisible.length) {
                          setBatchSelectedIds([]);
                        } else {
                          setBatchSelectedIds(selectableVisible.map((p) => p.id));
                        }
                      }}
                    >
                      {selectedSet.size === selectableVisible.length && selectableVisible.length > 0 ? l('取消全选', 'Deselect all', '全解除') : l('全选当前', 'Select all', '全選択')}
                    </button>
                    {selectedSet.size > 0 ? (
                      <span className="party-batch-count">
                        已选 {selectedSet.size}
                        {virtualVisibleCount > 0 ? `/${selectableVisible.length}` : ''} 只
                      </span>
                    ) : (
                      virtualVisibleCount > 0 && (
                        <span className="party-batch-hint">
                          可选 {selectableVisible.length} 只 · {virtualVisibleCount} 只调试已锁
                        </span>
                      )
                    )}
                  </div>
                  <div className="party-batch-actions" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    {isStorageTab ? (
                      onWithdrawPetsBatch && (
                        <button
                          type="button"
                          className={`party-batch-deposit-btn inline-icon-btn ${confirmBatchWithdraw ? 'is-confirm' : ''}`}
                          disabled={selectedSet.size === 0 || Boolean(openedFromBattle) || freeBoxSlots <= 0}
                          title={
                            openedFromBattle
                              ? '战斗进行中无法取出，请结束本局后再放回球盒'
                              : freeBoxSlots <= 0
                                ? `球盒已满 (${MAX_PET_SLOTS}/${MAX_PET_SLOTS})`
                                : '批量放回随身球盒'
                          }
                          aria-label="批量放回球盒"
                          onClick={() => {
                            if (selectedSet.size === 0 || openedFromBattle || freeBoxSlots <= 0) return;
                            if (!confirmBatchWithdraw) {
                              sound.play('cursor');
                              setConfirmBatchRelease(false);
                              setConfirmBatchWithdraw(true);
                              return;
                            }
                            const res = onWithdrawPetsBatch(Array.from(selectedSet));
                            resetBatchState();
                            if (res?.message) {
                              showBatchToast(res.message, res.ok ? 'ok' : 'warn', 2600);
                            }
                          }}
                        >
                          <PixelItemImg src="/sprites/items/poke-ball.png" size={14} />
                          {confirmBatchWithdraw ? (
                            <span>确认放回球盒 {Math.min(selectedSet.size, freeBoxSlots)} 只?</span>
                          ) : (
                            <span>{selectedSet.size > 0 ? selectedSet.size : '0'}</span>
                          )}
                        </button>
                      )
                    ) : (
                      onDepositPetsBatch && (
                        <button
                          type="button"
                          className={`party-batch-deposit-btn inline-icon-btn ${confirmBatchDeposit ? 'is-confirm' : ''}`}
                          disabled={selectedSet.size === 0 || Boolean(openedFromBattle)}
                          title={
                            openedFromBattle
                              ? '战斗进行中无法寄存，请结束本局后再寄存'
                              : '批量寄存至大木博士寄放箱'
                          }
                          aria-label="批量寄存"
                          onClick={() => {
                            if (selectedSet.size === 0 || openedFromBattle) return;
                            if (!confirmBatchDeposit) {
                              sound.play('cursor');
                              setConfirmBatchRelease(false);
                              setConfirmBatchDeposit(true);
                              return;
                            }
                            const res = onDepositPetsBatch(Array.from(selectedSet));
                            resetBatchState();
                            if (res?.message) {
                              showBatchToast(res.message, res.ok ? 'ok' : 'warn', 2600);
                            }
                          }}
                        >
                          <PixelItemImg src="/sprites/items/poke-ball.png" size={14} />
                          {confirmBatchDeposit ? (
                            <span>确认寄存 {selectedSet.size} 只?</span>
                          ) : (
                            <span>{selectedSet.size > 0 ? selectedSet.size : '0'}</span>
                          )}
                        </button>
                      )
                    )}
                    <button
                      type="button"
                      className={`party-batch-release-btn inline-icon-btn ${confirmBatchRelease ? 'is-confirm' : ''}`}
                      disabled={selectedSet.size === 0}
                      title="批量放生并返还金币"
                      aria-label="批量放生"
                      onClick={() => {
                        if (selectedSet.size === 0) return;
                        if (!confirmBatchRelease) {
                          sound.play('cursor');
                          setConfirmBatchDeposit(false);
                          setConfirmBatchWithdraw(false);
                          setConfirmBatchRelease(true);
                          return;
                        }
                        const res = isStorageTab
                          ? onReleaseStoredPetsBatch?.(Array.from(selectedSet))
                          : onReleasePetsBatch?.(Array.from(selectedSet));
                        resetBatchState();
                        if (res?.message) {
                          showBatchToast(res.message, res.ok ? 'ok' : 'warn', 2600);
                        }
                      }}
                    >
                      <PixelIcon name="paw" size={12} />
                      {confirmBatchRelease ? (
                        <span>确认放生 {selectedSet.size} 只 (+{previewCoins}G)?</span>
                      ) : (
                        <span>
                          {selectedSet.size > 0 ? `${selectedSet.size} · +${previewCoins}G` : '0'}
                        </span>
                      )}
                    </button>
                  </div>
                </div>
              )}

              {batchFeedback && (
                <div className={`party-batch-toast ${batchToastKind === 'warn' ? 'is-warn' : ''}`}>
                  {batchFeedback}
                </div>
              )}

              <div className="lcd-grid-4 party-compact-grid scroll-y">
                {filteredPets.length === 0 ? (
                  <div className="party-empty-hint">
                    {isStorageTab && sourceList.length === 0
                      ? l('寄存箱目前为空', 'The storage box is empty', 'あずかりボックスは空です')
                      : l('未找到匹配的宝可梦，试试更换关键词或评级筛选', 'No matching Pokémon — try another keyword or rank filter', '該当するポケモンがいません')}
                  </div>
                ) : (
                  filteredPets.map((p) => {
                    const isCur = !isStorageTab && p.id === pet.id;
                    const isVirtual = !isStorageTab && isDevVirtualPetId(p.id);
                    const isBatchLocked = isCur || isVirtual;
                    const isChecked = selectedSet.has(p.id);
                    const st = getGrowthStage(p.level, p.species);
                    const ballMeta =
                      ROOM_CATALOG.find((r) => r.id === p.ballRoom) ?? ROOM_CATALOG[0];
                    const ivRank = getIvRank(getPetIVs(p));
                    return (
                      <button
                        key={p.id}
                        type="button"
                        className={`lcd-grid-tile compact party-compact-tile ${isCur ? 'is-selected' : ''} ${partyBatchMode && isChecked ? 'is-batch-checked' : ''} ${partyBatchMode && isBatchLocked ? 'is-batch-locked' : ''}`}
                        title={
                          partyBatchMode
                            ? isCur
                              ? l('当前出战伙伴不可批量操作', 'Active lead Pokémon cannot be batch-edited', '先頭ポケモンは一括操作できません')
                              : isVirtual
                                ? l('调试「全精灵」体验精灵不可批量寄存/放生（关闭调试开关即可移除）', 'Dev preview Pokémon cannot be stored/released', 'デバッグ用ポケモンは操作不可')
                                : l(`点击${isChecked ? '取消' : '选中'}「${p.name}」`, `Tap to ${isChecked ? 'unselect' : 'select'} ${trSpeciesName(lang, p.name)}`, `タップで${trSpeciesName(lang, p.name)}を${isChecked ? '解除' : '選択'}`)
                            : `${trSpeciesName(lang, p.name)}${isVirtual ? l('（调试体验）', ' (Dev)', '（デバッグ）') : ''} · Lv.${p.level} · ${trNature(lang, NATURE_CATALOG[getPetNature(p)]).name} · ${ivRank}${l('级', '', '')}`
                        }
                        onClick={() => {
                          if (partyBatchMode) {
                            toggleSelectPet(p.id);
                            return;
                          }
                          setSelectedPartyPetId(p.id);
                          setConfirmReleaseId(null);
                          setPetActionMenuOpen(false);
                          setPartyDetailTab('stats');
                          setDetailReturnMode('party');
                          onNavigateMode('party_detail');
                        }}
                      >
                        <div className="tile-tl-group">
                          {partyBatchMode ? (
                            isCur ? (
                              <em className="tile-tl-badge is-lock">{l('出战', 'Lead', '先頭')}</em>
                            ) : isVirtual ? (
                              <em className="tile-tl-badge is-dev-lock">{l('调试', 'Dev', 'Dev')}</em>
                            ) : (
                              <span className={`party-batch-chk ${isChecked ? 'is-on' : ''}`}>
                                {isChecked ? '✓' : ''}
                              </span>
                            )
                          ) : (
                            <>
                              <PixelItemImg src={ballMeta.ballSprite} size={18} />
                              {isVirtual && <em className="tile-tl-badge is-dev-lock">{l('调试', 'Dev', 'Dev')}</em>}
                            </>
                          )}
                          <em className={`tile-tl-badge iv-${ivRank}`}>{ivRank}</em>
                          {p.isAlpha && (
                            <em className="tile-tl-badge" style={{ background: '#d61f47', color: '#fff' }}>
                              {l('头目', 'α', '親')}
                            </em>
                          )}
                          {p.isSleeping && <em className="tile-tl-badge is-sleep">{l('休眠', 'Zzz', '睡眠')}</em>}
                        </div>
                        <em className="tile-tr-lv">Lv.{p.level}</em>
                        <div className="party-sprite-hero">
                          <PixelPetSprite
                            species={p.species}
                            pose="idle0"
                            stage={st}
                            size={58}
                            useStatic
                          />
                        </div>
                        <span className="tile-corner-name">{trSpeciesName(lang, p.name)}</span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          );
        })()}

    </>
  );
};
