import type { LcdSharedCtx } from './lcdViewTypes';
import React, { useState } from 'react';
import { ACCESSORY_CATALOG, FOOD_CATALOG, NATURE_CATALOG, ROOM_CATALOG, SPECIES_CATALOG, TALENT_CATALOG, getGrowthStage, getIvRank, getNextEvolutionHint, getPokemonCryId, getPokemonDexNo, getPokemonStageName, getXpForNextLevel } from '../../data/catalog';
import { BOND_MILESTONES, POKEMON_SKIN_CATALOG, SPECIES_MEGA_FORMS, computePetBondBonuses, ensureFreshMetaProgress, getSkinDef, getUnlockedTrainerTags } from '../../data/metaProgression';
import {
  evaluateAwakeningEligibility,
  formatAwakeningConditionsShort,
  getAvailableAwakeningForms,
  getAwakeningFormSpriteUrl,
  getAwakeningKindLabel,
  resolveActiveAwakeningForm,
  type AwakeningKind,
} from '../../data/awakeningForms';
import { resolvePokemonDisplayVisual } from '../../data/shinySprites';
import { ALL_SURVIVOR_SKILL_IDS, POKEMON_TYPE_18_META, SURVIVOR_SKILLS, TYPE_ID_ORDER, getLearnableSkillsForPokemon, getPokemonCombatRole, isOmniLearnPokemon, type PokemonType18, type SurvivorSkillId } from '../../data/survivorsTactics';
import { POKEMON_TYPE_PIXEL_GRIDS, getPokemonTypePixelPalette } from '../../data/pokemonTypeIcons';
import type { SpeciesId } from '../../types/pet';
import { isDevVirtualPetId } from '../../utils/devMode';
import { MAX_BOND_LEVEL, MAX_PET_SLOTS, getAccessoryAvailability, getBallAvailability, getPetBondInfo, getPetIVs, getPetNature, getPetTalent, getReleaseReward } from '../../utils/petEngine';
import { sound } from '../../utils/sound';
import { type AppLang, trTypeLabel } from '../../data/i18n';
import { trItemLabel, trMoveName, trMoveTag, trSpeciesName, trSpeciesSummary, trStageName } from '../../data/i18nGame';
import { trSkinMeta } from '../../data/i18nAchievements';
import {
  trBondMilestone,
  trBondXpLabel,
  trEvoHint,
  trMegaFormMeta,
  trNature,
  trStatBarLabel,
  trTalent,
} from '../../data/i18nHandheld';
import { PixelGrid, PixelIcon, PixelItemImg, PixelPetPortrait } from '../PixelSprite';
import { SkillDetailModal } from './SkillDetailModal';

/* eslint-disable @typescript-eslint/no-explicit-any */
export const LcdPartyDetailView: React.FC<{ ctx: LcdSharedCtx }> = ({ ctx }) => {
  const { STAT_BAR_ROWS, confirmReleaseId, mode, onAssignPetRoom, onDepositPet, onEquipAccessory, onGoBack, onHealPet, onNavigateMode, onQuickCarePet, onReleasePet, onReleaseStoredPet, onSwitchPet, onUpdatePetConfig, onWithdrawPet, openedFromBattle, partyDetailIsStored, partyDetailPet, partyDetailTab, pet, petActionMenuOpen, save, setConfirmReleaseId, setPartyDetailTab, setPetActionMenuOpen } = ctx;
  const lang: AppLang = save.prefs?.language ?? 'zh';
  const l = (zh: string, en: string, ja: string) => (lang === 'en' ? en : lang === 'ja' ? ja : zh);
  const [quickFeedOpen, setQuickFeedOpen] = useState(false);
  const [skillPoolFilter, setSkillPoolFilter] = useState<'all' | 'attack' | 'support'>('all');
  const [skillPoolType, setSkillPoolType] = useState<'all' | PokemonType18>('all');
  const [skillPoolSort, setSkillPoolSort] = useState<'default' | 'power' | 'cd' | 'stab'>('default');
  const [skillPoolSearch, setSkillPoolSearch] = useState('');
  const [skillPoolLimit, setSkillPoolLimit] = useState(36);
  const [selectedPoolSkillId, setSelectedPoolSkillId] = useState<SurvivorSkillId | null>(null);
  return (
    <>
        {/* PARTY 2ND-LEVEL DETAIL (Actions moved cleanly to top-right with icons + secondary dropdown!) */}
        {mode === 'party_detail' && (() => {
          const p = partyDetailPet;
          const isStored = partyDetailIsStored;
          const st = getGrowthStage(p.level, p.species);
          const meta = SPECIES_CATALOG[p.species];
          const pDex = getPokemonDexNo(p.species, p.level);
          const formName = lang === 'zh' ? getPokemonStageName(p.species, p.level) : trStageName(lang, meta, st);
          const petDisplayName = trSpeciesName(lang, p.name);
          const bond = getPetBondInfo(p);
          const bondXpText = trBondXpLabel(lang, bond.xpMultLabel);
          const evoHint = bond.evoBlockedByBond
            ? l(
                `🔒 需亲密 Lv.${bond.evoBlockedByBond.requiredBondLv} 进化为${bond.evoBlockedByBond.nextFormName}`,
                `🔒 Bond Lv.${bond.evoBlockedByBond.requiredBondLv} → ${trSpeciesName(lang, bond.evoBlockedByBond.nextFormName)}`,
                `🔒 なつきLv.${bond.evoBlockedByBond.requiredBondLv}で${trSpeciesName(lang, bond.evoBlockedByBond.nextFormName)}に進化`,
              )
            : trEvoHint(lang, getNextEvolutionHint(p.species, p.level));
          const isCur = !isStored && p.id === pet.id;
          const pXpNeed = getXpForNextLevel(p.level);
          const pXpPct = Math.min(100, Math.round((p.xp / pXpNeed) * 100));
          const natureMeta = trNature(lang, NATURE_CATALOG[getPetNature(p)]);
          const talentMeta = trTalent(lang, TALENT_CATALOG[getPetTalent(p)]);
          const ivs = getPetIVs(p);
          const ivRank = getIvRank(ivs);
          const relReward = getReleaseReward(p);
          const favFoodMeta =
            FOOD_CATALOG.find((f) => f.id === meta.favoriteFood) ?? FOOD_CATALOG[0];
          const curAccMeta =
            ACCESSORY_CATALOG.find((a) => a.id === p.accessory) ?? ACCESSORY_CATALOG[0];
          const isVirtualPet = isDevVirtualPetId(p.id);
          const realBoxCount = save.pets.filter((x) => !isDevVirtualPetId(x.id)).length;
          const canHeal = !isStored && (p.isSick || p.health < 100);
          const canBath = !isStored && !p.isSleeping && (p.cleanliness < 100 || p.poopCount > 0);
          const canPat = !isStored && !p.isSleeping && !(bond.level >= MAX_BOND_LEVEL && p.happiness >= 100);
          const availableFoods = FOOD_CATALOG.filter(
            (f) => f.unlimited || (save.inventory[f.id] ?? 0) > 0,
          );

          return (
            <div className="lcd-submenu">
              <div className="lcd-submenu-head">
                <span className="inline-icon-row">
                  <PixelItemImg src="/sprites/items/poke-ball.png" size={14} />
                  <span>{petDisplayName}</span>
                  {p.isAlpha && (
                    <em className="alpha-pixel-badge">
                      {l('头目', 'ALPHA', 'オヤブン')}
                    </em>
                  )}
                  {isVirtualPet && <em className="dev-pet-chip">{l('调试', 'DEV', 'DEV')}</em>}
                </span>
                {/* Top-Right Pokémon Actions: Status/Lead + Quick Care (Feed/Heal/Bath/Pat) + More + Back */}
                <div className="lcd-head-actions detail-top-actions">
                  {isStored ? (
                    <button
                      type="button"
                      className="lcd-subtab detail-act-btn is-primary"
                      disabled={Boolean(openedFromBattle) || realBoxCount >= MAX_PET_SLOTS}
                      onClick={() => {
                        setPetActionMenuOpen(false);
                        setQuickFeedOpen(false);
                        if (onWithdrawPet?.(p.id)) {
                          onNavigateMode('party');
                        }
                      }}
                      title={
                        openedFromBattle
                          ? l('战斗进行中无法取出', 'Cannot withdraw during combat', 'バトル中は引き出せません')
                          : realBoxCount >= MAX_PET_SLOTS
                            ? l(`随身球盒已满 (${MAX_PET_SLOTS}/${MAX_PET_SLOTS})`, `Poké Box full (${MAX_PET_SLOTS}/${MAX_PET_SLOTS})`, `ボックス満タン (${MAX_PET_SLOTS}/${MAX_PET_SLOTS})`)
                            : l(`将 ${p.name} 放回随身球盒`, `Withdraw ${petDisplayName} to Box`, `${petDisplayName}をボックスへ戻す`)
                      }
                    >
                      <PixelItemImg src="/sprites/items/poke-ball.png" size={12} />
                      <span>
                        {openedFromBattle
                          ? l('战后可取', 'Post-Run', '戦後可')
                          : realBoxCount >= MAX_PET_SLOTS
                            ? l('球盒满', 'Full', '満タン')
                            : l('放回球盒', 'Withdraw', '引き出す')}
                      </span>
                    </button>
                  ) : isCur ? (
                    <span className="cur-ball-pill" title={l('当前正在球舱与队列首位的宝可梦', 'Active lead Pokémon', '現在先頭のパートナー')}>
                      <PixelIcon name="star" size={10} />
                      <span>{l('当前', 'Lead', '先頭')}</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="lcd-subtab detail-act-btn is-primary"
                      onClick={() => {
                        setPetActionMenuOpen(false);
                        setQuickFeedOpen(false);
                        onSwitchPet(p.id);
                      }}
                      title={l(`将 ${p.name} 设为当前主力宝可梦`, `Set ${petDisplayName} as lead Pokémon`, `${petDisplayName}を先頭にする`)}
                    >
                      <PixelItemImg src="/sprites/items/poke-ball.png" size={12} />
                      <span>{l('出战', 'Lead', '先頭')}</span>
                    </button>
                  )}

                  {/* Quick Feed Berry Dropdown (In-place quick feeding for ANY inspected Pokémon!) */}
                  {!isStored && (
                    <div className="detail-more-wrap">
                      <button
                        type="button"
                        className={`lcd-subtab detail-icon-only-btn ${quickFeedOpen ? 'active' : p.hunger < 80 ? 'is-feed-ready' : ''}`}
                        disabled={p.isSleeping}
                        onClick={() => {
                          setPetActionMenuOpen(false);
                          sound.play('cursor');
                          setQuickFeedOpen((o) => !o);
                        }}
                        title={
                          p.isSleeping
                            ? l('睡眠中无法喂食', 'Cannot feed while sleeping', '睡眠中はごはんをあげられません')
                            : l(`快速喂食树果（当前饱食 ${Math.round(p.hunger)}%）`, `Quick Feed (Fullness ${Math.round(p.hunger)}%)`, `クイックごはん（満腹 ${Math.round(p.hunger)}%）`)
                        }
                        aria-label={l('快速喂食', 'Quick Feed', 'クイックごはん')}
                      >
                        <PixelItemImg src="/sprites/items/oran-berry.png" size={13} />
                      </button>
                      {quickFeedOpen && (
                        <div className="detail-action-dropdown detail-feed-popover">
                          <div className="detail-feed-head">
                            <span>{l(`快速喂食 · 饱食 ${Math.round(p.hunger)}%`, `Quick Feed · Fullness ${Math.round(p.hunger)}%`, `ごはん · 満腹 ${Math.round(p.hunger)}%`)}</span>
                          </div>
                          {availableFoods.map((food) => {
                            const isFav = meta.favoriteFood === food.id;
                            const stockLabel = food.unlimited ? '∞' : `×${save.inventory[food.id] ?? 0}`;
                            const fName = trItemLabel(lang, food.name, food.itemSprite, food.id);
                            const canEat =
                              !p.isSleeping &&
                              (Boolean(food.levelUp && p.level < 100) ||
                                Boolean(food.curesSick && p.isSick) ||
                                Boolean(food.health && p.health < 100) ||
                                p.hunger < 100);
                            return (
                              <button
                                key={food.id}
                                type="button"
                                className={`detail-dd-item ${isFav ? 'is-fav-food' : ''}`}
                                disabled={!canEat}
                                onClick={() => {
                                  onQuickCarePet?.(p.id, 'feed', food.id);
                                }}
                                title={lang === 'zh' ? food.description : fName}
                              >
                                <PixelItemImg src={food.itemSprite} size={14} />
                                <span className="detail-food-name">
                                  {fName}
                                  {isFav ? ' ★' : ''}
                                </span>
                                <em className="detail-food-qty">{stockLabel}</em>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Quick Heal Potion (Works on ANY inspected Pokémon in-place!) */}
                  {!isStored && (
                    <button
                      type="button"
                      className={`lcd-subtab detail-icon-only-btn ${canHeal ? 'is-heal-ready' : ''}`}
                      disabled={!canHeal}
                      onClick={() => {
                        setPetActionMenuOpen(false);
                        setQuickFeedOpen(false);
                        if (onQuickCarePet) {
                          onQuickCarePet(p.id, 'heal');
                        } else {
                          onHealPet();
                        }
                      }}
                      title={
                        canHeal
                          ? l(`给 ${p.name} 使用伤药回满 HP 并治愈生病`, `Use Potion to heal ${petDisplayName}`, `${petDisplayName}にきずぐすりを使う`)
                          : l(`${p.name} 当前 HP 已满`, `${petDisplayName} is at full HP`, `${petDisplayName}のHPは満タンです`)
                      }
                      aria-label={l('使用伤药', 'Use Potion', 'きずぐすり')}
                    >
                      <PixelItemImg src="/sprites/items/potion.png" size={13} />
                    </button>
                  )}

                  {/* Quick Bath / Clean */}
                  {!isStored && (
                    <button
                      type="button"
                      className={`lcd-subtab detail-icon-only-btn ${canBath ? 'is-bath-ready' : ''}`}
                      disabled={!canBath}
                      onClick={() => {
                        setPetActionMenuOpen(false);
                        setQuickFeedOpen(false);
                        onQuickCarePet?.(p.id, 'bath');
                      }}
                      title={
                        canBath
                          ? l(`给 ${p.name} 快速洗澡清理（当前清洁 ${Math.round(p.cleanliness)}%）`, `Quick Bath for ${petDisplayName} (Clean ${Math.round(p.cleanliness)}%)`, `${petDisplayName}をお風呂で洗う（清潔 ${Math.round(p.cleanliness)}%）`)
                          : l(`${p.name} 已经干干净净啦`, `${petDisplayName} is already squeaky clean`, `${petDisplayName}はもうピカピカです`)
                      }
                      aria-label={l('快速洗澡', 'Quick Bath', 'お風呂')}
                    >
                      <PixelItemImg src="/sprites/items/fresh-water.png" size={13} />
                    </button>
                  )}

                  {/* Quick Pat / Bond */}
                  {!isStored && (
                    <button
                      type="button"
                      className={`lcd-subtab detail-icon-only-btn ${canPat ? 'is-pat-ready' : ''}`}
                      disabled={!canPat}
                      onClick={() => {
                        setPetActionMenuOpen(false);
                        setQuickFeedOpen(false);
                        onQuickCarePet?.(p.id, 'pat');
                      }}
                      title={
                        canPat
                          ? l(`抚摸 ${p.name} 提升亲密度与心情`, `Pet ${petDisplayName} to boost Bond & Mood`, `${petDisplayName}をなでてなつきUP`)
                          : l(`${p.name} 亲密度已达满级`, `${petDisplayName} has max Bond`, `${petDisplayName}のなつきは最大です`)
                      }
                      aria-label={l('快速抚摸', 'Pet Partner', 'なでる')}
                    >
                      <PixelIcon name="heart" size={11} />
                    </button>
                  )}

                  {/* Secondary Dropdown Menu for Infrequent Actions (Care Room / Cry / Deposit / Release) */}
                  <div className="detail-more-wrap">
                    <button
                      type="button"
                      className={`lcd-subtab detail-icon-only-btn ${petActionMenuOpen ? 'active' : ''}`}
                      onClick={() => {
                        setQuickFeedOpen(false);
                        setConfirmReleaseId(null);
                        setPetActionMenuOpen((o) => !o);
                      }}
                      title={l('更多操作（进球舱 / 寄存 / 放生）', 'More actions (Care Room / Deposit / Release)', 'その他（ケア／預ける／逃がす）')}
                      aria-label={l('更多操作', 'More actions', 'その他')}
                    >
                      <PixelIcon name="menu" size={11} />
                    </button>
                    {petActionMenuOpen && (
                      <div className="detail-action-dropdown">
                        {!isStored && (
                          <button
                            type="button"
                            className="detail-dd-item"
                            onClick={() => {
                              setPetActionMenuOpen(false);
                              if (!isCur) onSwitchPet(p.id);
                              onNavigateMode('home');
                            }}
                          >
                            <PixelIcon name="house" size={11} />
                            <span>{l('进球舱照顾', 'Care Room', 'ボールルームへ')}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          className="detail-dd-item"
                          onClick={() => {
                            sound.playCry(getPokemonCryId(p.species, p.level));
                            setPetActionMenuOpen(false);
                          }}
                        >
                          <PixelIcon name="sound_on" size={11} />
                          <span>{l('播放叫声', 'Play Cry', '鳴き声再生')}</span>
                        </button>
                        {!isStored && !isVirtualPet && realBoxCount > 1 && onDepositPet && (
                          <button
                            type="button"
                            className="detail-dd-item"
                            disabled={Boolean(openedFromBattle)}
                            title={
                              openedFromBattle
                                ? l('战斗进行中不可寄存，请等本局结束后再寄存', 'Cannot deposit mid-battle — wait until run ends', 'バトル中は預けられません')
                                : l('寄存至大木博士寄放箱，释放随身球盒名额', 'Deposit to Prof. Oak PC Box to free a slot', 'オーキド博士のボックスへ預ける')
                            }
                            onClick={() => {
                              setPetActionMenuOpen(false);
                              if (onDepositPet(p.id)) {
                                onNavigateMode('party');
                              }
                            }}
                          >
                            <span>📦</span>
                            <span>{openedFromBattle ? l('寄存 (战后开放)', 'Deposit (Post-Run)', '預ける (戦後)') : l('寄存到大木处', 'Deposit to PC', '博士に預ける')}</span>
                          </button>
                        )}
                        {!isVirtualPet && (isStored || realBoxCount > 1) &&
                          (confirmReleaseId === p.id ? (
                            <button
                              type="button"
                              className="detail-dd-item is-danger-confirm"
                              onClick={() => {
                                setConfirmReleaseId(null);
                                setPetActionMenuOpen(false);
                                const ok = isStored
                                  ? onReleaseStoredPet?.(p.id)
                                  : onReleasePet(p.id);
                                if (ok) {
                                  onNavigateMode('party');
                                }
                              }}
                            >
                              <PixelIcon name="coin" size={11} />
                              <span>{l(`确认放生 (+${relReward.coins})`, `Confirm Release (+${relReward.coins})`, `逃がす確定 (+${relReward.coins})`)}</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="detail-dd-item is-danger"
                              onClick={() => setConfirmReleaseId(p.id)}
                              title={l(`放生返还 +${relReward.coins} 金币与 +${relReward.xp} EXP`, `Release for +${relReward.coins} Coins & +${relReward.xp} EXP`, `逃がすと +${relReward.coins} コイン & +${relReward.xp} EXP`)}
                            >
                              <PixelIcon name="paw" size={11} />
                              <span>{l('放生伙伴', 'Release', '逃がす')}</span>
                            </button>
                          ))}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    className="lcd-mini-close"
                    onClick={() => {
                      sound.play('cancel');
                      setPetActionMenuOpen(false);
                      setQuickFeedOpen(false);
                      onGoBack();
                    }}
                  >
                    {l('返回', 'Back', '戻る')}
                  </button>
                </div>
              </div>

              <div className="detail-stack">
                  {/* Top Hero Card: Square Headshot + Summary + Embedded Pokeball Strip */}
                  <div className="lcd-detail-hero-card">
                    <div className="hero-card-main">
                      <div className="dex-sprite-box square">
                        <PixelPetPortrait species={p.species} stage={st} size={50} />
                      </div>
                      <div className="lcd-dex-meta">
                        <div className="inline-icon-row">
                          <strong>{petDisplayName}</strong>
                          <span
                            className="poke-type-pill mini"
                            style={{ backgroundColor: meta.typeColor }}
                          >
                            <PixelIcon name={meta.typeIcon} size={9} />
                            <span>{trTypeLabel(lang, meta.typeLabel)}</span>
                          </span>
                          <span className={`iv-rank-pill mini iv-${ivRank}`}>{ivRank}</span>
                          <button
                            type="button"
                            className="cry-play-btn"
                            onClick={() => sound.playCry(getPokemonCryId(p.species, p.level))}
                            title={l(`播放「${p.name}」的叫声`, `Play ${petDisplayName}'s cry`, `${petDisplayName}の鳴き声を再生`)}
                            aria-label={l('播放叫声', 'Play cry', '鳴き声再生')}
                          >
                            <PixelIcon name="sound_on" size={11} />
                          </button>
                          <span className="dex-lv-inline">Lv.{p.level}</span>
                        </div>
                        <small>
                          {pDex} {formName} · {evoHint}
                        </small>
                        <div className="lcd-mini-xp">
                          <span>EXP {p.xp}/{pXpNeed}</span>
                          <div className="gba-exp-track">
                            <div className="gba-exp-fill" style={{ width: `${pXpPct}%` }} />
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="hero-card-ball-strip">
                      <span className="ball-bar-lbl">{l('精灵球:', 'Ball:', 'ボール:')}</span>
                      <div className="ball-chip-row">
                        {ROOM_CATALOG.map((rm) => {
                          const assigned = (p.ballRoom ?? 'pokeball_room') === rm.id;
                          const avail = getBallAvailability(save, rm.id);
                          const canSelect = assigned || rm.id === 'pokeball_room' || avail.available > 0;
                          const ballName = trItemLabel(lang, rm.shortName, rm.ballSprite, rm.id);
                          return (
                            <button
                              key={rm.id}
                              type="button"
                              disabled={!canSelect}
                              className={`ball-chip ${assigned ? 'active' : ''}`}
                              onClick={() => onAssignPetRoom(p.id, rm.id)}
                              title={
                                canSelect
                                  ? l(`切换为 ${rm.name}`, `Switch to ${ballName}`, `${ballName}に変更`)
                                  : l(`无空闲${rm.shortName}（余0），请去市场购买`, `No spare ${ballName} — buy more in Mart`, `空き${ballName}なし・ショップで購入`)
                              }
                            >
                              <PixelItemImg src={rm.ballSprite} size={14} />
                              <span>{ballName}</span>
                              <em className="chip-qty">
                                {rm.id === 'pokeball_room' ? '∞' : `×${avail.available}`}
                              </em>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Detail Tabs Below Hero Card */}
                  <div className="detail-tabs-row">
                    <div className="lcd-subtabs">
                      <button
                        type="button"
                        className={`lcd-subtab inline-icon-btn ${partyDetailTab === 'stats' ? 'active' : ''}`}
                        title={l('状态数值', 'Stats', 'ステータス')}
                        aria-label={l('状态数值', 'Stats', 'ステータス')}
                        onClick={() => setPartyDetailTab('stats')}
                      >
                        <PixelIcon name="heart" size={12} />
                        <span>{l('状态数值', 'Stats', '状態')}</span>
                      </button>
                      <button
                        type="button"
                        className={`lcd-subtab inline-icon-btn ${partyDetailTab === 'profile' ? 'active' : ''}`}
                        title={l('性格档案', 'Profile', 'プロフィール')}
                        aria-label={l('性格档案', 'Profile', 'プロフィール')}
                        onClick={() => setPartyDetailTab('profile')}
                      >
                        <PixelIcon name="star" size={12} />
                        <span>{l('性格档案', 'Profile', '性格')}</span>
                      </button>
                      <button
                        type="button"
                        className={`lcd-subtab inline-icon-btn ${partyDetailTab === 'gear' ? 'active' : ''}`}
                        title={l('携带道具', 'Held Item', 'もちもの')}
                        aria-label={l('携带道具', 'Held Item', 'もちもの')}
                        onClick={() => setPartyDetailTab('gear')}
                      >
                        <PixelItemImg src="/sprites/items/kings-rock.png" size={13} />
                        <span>{l('携带道具', 'Gear', '道具')}</span>
                      </button>
                      <button
                        type="button"
                        className={`lcd-subtab inline-icon-btn ${partyDetailTab === 'train' ? 'active' : ''}`}
                        title={l('强化招式', 'Moves & Power', '技・強化')}
                        aria-label={l('强化招式', 'Moves & Power', '技・強化')}
                        onClick={() => setPartyDetailTab('train')}
                      >
                        <PixelIcon name="sword" size={12} />
                        <span>{l('强化招式', 'Moves', 'わざ')}</span>
                      </button>
                      <button
                        type="button"
                        className={`lcd-subtab inline-icon-btn ${partyDetailTab === 'bond_mega' ? 'active' : ''}`}
                        title={l('亲密·外观', 'Bond & Skins', '絆・スキン')}
                        aria-label={l('亲密·外观', 'Bond & Skins', '絆・スキン')}
                        onClick={() => setPartyDetailTab('bond_mega')}
                      >
                        <PixelIcon name="sparkle" size={12} />
                        <span>{l('亲密·外观', 'Bond', '絆・姿')}</span>
                      </button>
                    </div>
                  </div>

                  {partyDetailTab === 'bond_mega' && (() => {
                    const bondInfo = computePetBondBonuses(bond.bondScore100);
                    const rawMegaDef = SPECIES_MEGA_FORMS[p.species] ?? SPECIES_MEGA_FORMS.pikachu;
                    const megaLoc = trMegaFormMeta(lang, rawMegaDef, trSpeciesName(lang, meta.title));
                    const curMeta = ensureFreshMetaProgress(save.meta);
                    const ownedSkins = new Set(curMeta.unlockedSkins ?? ['classic']);
                    const pDexId = getPokemonCryId(p.species, p.level);
                    const curSkin = trSkinMeta(lang, getSkinDef(p.skin));
                    const availableForms = getAvailableAwakeningForms(p.species);
                    const selectedForm =
                      (p.preferredAwakeningForm
                        ? availableForms.find((f) => f.formKey === p.preferredAwakeningForm)
                        : null) ?? availableForms[0];
                    const activeBattleForm = resolveActiveAwakeningForm(p.species, st, p.preferredAwakeningForm, bond.level);
                    const previewUrl = getAwakeningFormSpriteUrl(selectedForm, p.skin === 'shiny');
                    const fallbackVis = resolvePokemonDisplayVisual({
                      normalSprite: meta.stageSprites[st].static,
                      dexId: pDexId,
                      skinId: p.skin,
                    });
                    const trainerRankLv = Math.max(1, getUnlockedTrainerTags(curMeta).length);
                    const badgeCnt = (curMeta.unlockedBadges ?? []).length;
                    const resonanceLv = curMeta.labLevels?.mega_resonance ?? 0;
                    const formGate = evaluateAwakeningEligibility(selectedForm, {
                      species: p.species,
                      stage: st,
                      petLevel: p.level,
                      bondLevel: bond.level,
                      runLevel: 99,
                      skillsCount: 4,
                      skillUpgradeTotal: 4,
                      trainerRankLevel: trainerRankLv,
                      badgeCount: badgeCnt,
                      megaResonanceLv: resonanceLv,
                      bossesDefeatedInRun: 1,
                    });
                    const condSummary = formatAwakeningConditionsShort(lang, selectedForm.kind);
                    const needsMetaUnlock = !formGate.metaReady;
                    const kindPixelIcon = (kind: AwakeningKind) =>
                      kind === 'gmax' ? 'fire' : kind === 'terastal' ? 'star' : kind === 'primal' || kind === 'bond' ? 'crown' : 'sparkle';
                    return (
                      <div className="bond-mega-wrap scroll-y">
                        {/* 0. Crisp Pixel-Art 3D Awakening Form Selector (Mega / Primal / Bond / G-Max / Terastal) */}
                        <div className="awakening-studio-card">
                          <div className="awakening-studio-top">
                            <div
                              className="awakening-sprite-box"
                              style={{ '--awake-accent': selectedForm.auraColor } as React.CSSProperties}
                            >
                              <img
                                src={previewUrl ?? fallbackVis.src}
                                alt={selectedForm.name[lang]}
                              />
                            </div>
                            <div className="awakening-studio-info">
                              <div className="awakening-studio-title">
                                <PixelIcon name={kindPixelIcon(selectedForm.kind)} size={12} />
                                <strong>{selectedForm.name[lang]}</strong>
                                <span
                                  className="awakening-kind-tag"
                                  style={{ backgroundColor: selectedForm.auraColor }}
                                >
                                  {getAwakeningKindLabel(lang, selectedForm.kind)}
                                </span>
                              </div>
                              <div className="awakening-studio-perk">
                                {selectedForm.perk[lang]}
                              </div>
                              <div className="awakening-stat-row">
                                <span className="awakening-stat-chip">
                                  ATK x{selectedForm.dmgMult.toFixed(2)}
                                </span>
                                <span className="awakening-stat-chip is-cd">
                                  CD -{Math.round((1 - selectedForm.cdMult) * 100)}%
                                </span>
                                <span className="awakening-stat-chip is-size">
                                  {l('体型', 'SIZE', '体格')} x{selectedForm.scaleMult.toFixed(2)}
                                </span>
                              </div>
                            </div>
                          </div>
                          <div className="awakening-form-bar">
                            {availableForms.map((formOpt) => {
                              const isSelected = selectedForm.formKey === formOpt.formKey;
                              return (
                                <button
                                  key={formOpt.formKey}
                                  type="button"
                                  className={`awakening-form-btn ${isSelected ? 'is-active' : ''}`}
                                  onClick={() => {
                                    sound.play('confirm');
                                    onUpdatePetConfig?.(p.id, { preferredAwakeningForm: formOpt.formKey });
                                  }}
                                >
                                  <PixelIcon name={kindPixelIcon(formOpt.kind)} size={10} />
                                  <span>{formOpt.shortLabel[lang]}</span>
                                </button>
                              );
                            })}
                          </div>
                          <small className={`awakening-studio-hint ${needsMetaUnlock ? 'is-warn' : ''}`}>
                            {needsMetaUnlock
                              ? l(
                                  `尚未满足常驻/真形态条件（需：${condSummary}；当前以「${activeBattleForm.name.zh}」出战）`,
                                  `Locked (${condSummary}; currently uses ${activeBattleForm.name.en})`,
                                  `解放条件未達（${condSummary}・現在は「${activeBattleForm.name.ja}」）`,
                                )
                              : l(
                                  `已达成养成资格！局内满足条件即可刷出（${condSummary}）`,
                                  `Meta ready! Appears in-run once unlocked (${condSummary})`,
                                  `育成条件達成！バトル中に条件達成で出現（${condSummary}）`,
                                )}
                          </small>
                        </div>

                        {/* 1. Bond Progress & Mega Evolution Banner */}
                        <div className="bond-hero-banner">
                          <div className="bond-heart-badge">
                            <PixelIcon name="heart" size={14} />
                            <strong>Lv.{bond.level}/{MAX_BOND_LEVEL}</strong>
                          </div>
                          <div className="bond-hero-meta">
                            <div className="inline-icon-row">
                              <strong>
                                {l(
                                  `与${p.name}的亲密 Lv.${bond.level}`,
                                  `${petDisplayName} Bond Lv.${bond.level}`,
                                  `${petDisplayName} との絆 Lv.${bond.level}`,
                                )} ({bond.level >= MAX_BOND_LEVEL ? 'MAX' : `${bond.progressPct}%`})
                              </strong>
                              <span
                                className="mega-status-pill"
                                style={{ backgroundColor: bondInfo.megaUnlocked ? rawMegaDef.auraColor : '#868e96' }}
                              >
                                {bondInfo.megaUnlocked
                                  ? l(`★ ${megaLoc.formName} 已解锁`, `★ ${megaLoc.formName} Ready`, `★ ${megaLoc.formName} 解放済`)
                                  : l(`Lv.5 解锁 ${megaLoc.badgeLabel}`, `Lv.5 Unlocks ${megaLoc.badgeLabel}`, `Lv.5で${megaLoc.badgeLabel}解放`)}
                              </span>
                            </div>
                            <small>
                              {bondXpText} · {l('Lv.2 解锁一阶进化 · Lv.4 解锁最终进化', 'Lv.2 Stage 2 Evo · Lv.4 Final Evo', 'Lv.2 1段進化 · Lv.4 最終進化')}
                            </small>
                            <div className="gba-exp-track">
                              <div className="gba-exp-fill" style={{ width: `${bond.progressPct}%`, background: '#f06595' }} />
                            </div>
                          </div>
                        </div>

                        {/* 2. Bond Milestone Ladder (Lv.2 -> Lv.10) */}
                        <div className="bond-section-title">{l('亲密度等级奖励', 'Bond Level Rewards', 'なつき度レベル報酬')}</div>
                        <div className="bond-ladder-grid">
                          {BOND_MILESTONES.map((rawM) => {
                            const m = trBondMilestone(lang, rawM);
                            const reached = bond.level >= m.level;
                            return (
                              <div key={m.level} className={`bond-ms-card ${reached ? 'is-reached' : ''}`}>
                                <div className="bond-ms-head">
                                  <b>Lv.{m.level}</b>
                                  <span>{m.title}</span>
                                  {reached && <em>✓</em>}
                                </div>
                                <small>{m.perkText}</small>
                              </div>
                            );
                          })}
                        </div>

                        {/* 3. Shiny & Mythic Skin Wardrobe */}
                        <div className="bond-section-title">
                          {l(`异色与外观皮肤（当前：${curSkin.name}）`, `Shiny & Skins (Active: ${curSkin.name})`, `色違い・スキン（現在：${curSkin.name}）`)}
                        </div>
                        <div className="skin-wardrobe-grid is-compact">
                          {POKEMON_SKIN_CATALOG.map((rawSk) => {
                            const sk = trSkinMeta(lang, rawSk);
                            const owned = sk.priceCoins === 0 || ownedSkins.has(sk.id);
                            const eq = (p.skin ?? 'classic') === sk.id;
                            const sVis = resolvePokemonDisplayVisual({
                              normalSprite: meta.stageSprites[st].animated,
                              dexId: pDexId,
                              skinId: sk.id,
                            });
                            return (
                              <button
                                key={sk.id}
                                type="button"
                                className={`skin-mini-tile ${eq ? 'is-equipped' : ''}`}
                                disabled={!owned && save.coins < sk.priceCoins}
                                onClick={() => {
                                  if (owned) {
                                    onUpdatePetConfig?.(p.id, { skin: sk.id });
                                  } else {
                                    onUpdatePetConfig?.(p.id, {
                                      skin: sk.id,
                                      skinCost: sk.priceCoins,
                                      unlockSkin: sk.id,
                                    });
                                  }
                                }}
                                title={`${sk.name} · ${sk.desc}`}
                              >
                                <span className="skin-rarity-tag" style={{ backgroundColor: sk.rarityColor }}>
                                  {sk.rarityLabel}
                                </span>
                                <img
                                  src={sVis.src}
                                  alt={sk.name}
                                  style={{ filter: sVis.cssFilter }}
                                  className="skin-mini-img"
                                  draggable={false}
                                />
                                <strong>{sk.name}</strong>
                                <small>
                                  {eq
                                    ? l('✓ 穿戴中', '✓ Active', '✓ 装備中')
                                    : owned
                                      ? l('点击换装', 'Equip', '着替える')
                                      : l(`${sk.priceCoins} 金币`, `${sk.priceCoins} G`, `${sk.priceCoins} G`)}
                                </small>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}

                  {partyDetailTab === 'stats' && (
                    <div className="lcd-bars-grid">
                      {STAT_BAR_ROWS.map((row) => {
                        const isBond = row.key === 'happiness';
                        const valPct = isBond ? bond.progressPct : p[row.key];
                        const barColor = isBond
                          ? bond.level <= 1
                            ? '#ff6b6b'
                            : row.color
                          : p[row.key] < 25
                            ? '#ff4d6d'
                            : row.color;
                        return (
                          <div key={row.key} className="lcd-bar-cell">
                            <div className="lcd-bar-head">
                              <span className="inline-icon-row">
                                <PixelIcon name={row.icon} size={11} />
                                <span>
                                  {isBond
                                    ? l(`亲密 Lv.${bond.level}`, `Bond Lv.${bond.level}`, `絆 Lv.${bond.level}`)
                                    : trStatBarLabel(lang, row.key, row.label)}
                                </span>
                              </span>
                              <strong>{isBond && bond.level >= MAX_BOND_LEVEL ? 'MAX' : `${valPct}%`}</strong>
                            </div>
                            <div className="lcd-bar-track">
                              <div
                                className="lcd-bar-fill"
                                style={{
                                  width: `${valPct}%`,
                                  backgroundColor: barColor,
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                      <div className="lcd-bar-cell meta-cell">
                        <div className="detail-stat-note">
                          <PixelIcon name="sparkle" size={11} />
                          <span>
                            {bondXpText} · {l('性格', 'Nature', '性格')} {natureMeta.name} · {l('资质', 'IV', '個体値')} {ivRank}
                            {bond.evoBlockedByBond
                              ? l(` · 🔒进化需亲密Lv.${bond.evoBlockedByBond.requiredBondLv}`, ` · 🔒Evo Bond Lv.${bond.evoBlockedByBond.requiredBondLv}`, ` · 🔒進化に絆Lv.${bond.evoBlockedByBond.requiredBondLv}`)
                              : ''}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {partyDetailTab === 'profile' && (
                    <div className="detail-profile-panel">
                      <div className="profile-kv-grid">
                        <div className="profile-kv-box">
                          <span>{l('性格', 'Nature', '性格')}</span>
                          <strong>{natureMeta.name}</strong>
                          <small>{natureMeta.perk}</small>
                        </div>
                        <div className="profile-kv-box">
                          <span>{l('个体天分', 'Talent', '素質')}</span>
                          <div className="inline-icon-row">
                            <span
                              className="talent-chip"
                              style={{ backgroundColor: talentMeta.color }}
                            >
                              {talentMeta.name}
                            </span>
                          </div>
                          <small>{talentMeta.perk}</small>
                        </div>
                        <div className="profile-kv-box">
                          <span>{l(`个体资质 (${ivRank}级)`, `IV Grade (${ivRank})`, `個体値 (${ivRank}ランク)`)}</span>
                          <div className="profile-iv-line">
                            <span>{l('攻', 'ATK ', '攻')}{ivs.atk}</span>
                            <span>{l('防', 'DEF ', '防')}{ivs.def}</span>
                            <span>{l('速', 'SPD ', '速')}{ivs.spd}</span>
                            <span>{l('魅', 'CHM ', '魅')}{ivs.charm}</span>
                          </div>
                        </div>
                        <div className="profile-kv-box">
                          <span>{l('最爱树果 / 道具', 'Fav Berry / Gear', '好物・持ち物')}</span>
                          <div className="inline-icon-row">
                            <PixelItemImg src={favFoodMeta.itemSprite} size={15} />
                            <strong>{trItemLabel(lang, favFoodMeta.name, favFoodMeta.itemSprite, favFoodMeta.id)}</strong>
                            <PixelItemImg src={curAccMeta.itemSprite} size={15} />
                          </div>
                        </div>
                      </div>
                      <div className="profile-desc-box">
                        {trSpeciesSummary(lang, meta).trait} · {l(`喂${p.totalFeeds} 摸${p.totalPats} 洗${p.totalBaths} 训${p.totalPlays}`, `Fed ${p.totalFeeds} · Pat ${p.totalPats} · Bath ${p.totalBaths} · Play ${p.totalPlays}`, `食${p.totalFeeds} 撫${p.totalPats} 浴${p.totalBaths} 遊${p.totalPlays}`)}
                      </div>
                    </div>
                  )}

                  {partyDetailTab === 'gear' && (
                    <div className="lcd-grid-3 compact-grid scroll-y">
                      {ACCESSORY_CATALOG.filter(
                        (a) => a.id === 'none' || getAccessoryAvailability(save, a.id).total > 0,
                      ).map((acc) => {
                        const equipped = p.accessory === acc.id;
                        const avail = getAccessoryAvailability(save, acc.id);
                        const noSpare = acc.id !== 'none' && !equipped && avail.available <= 0;
                        const accName =
                          acc.id === 'none'
                            ? l('不携带', 'None', 'なし')
                            : trItemLabel(lang, acc.name, acc.itemSprite, acc.id);
                        return (
                          <button
                            key={acc.id}
                            type="button"
                            disabled={noSpare}
                            className={`lcd-grid-tile compact ${equipped ? 'is-selected' : ''}`}
                            onClick={() => onEquipAccessory(p.id, acc.id)}
                            title={lang === 'zh' ? acc.description : accName}
                          >
                            {acc.id !== 'none' && (
                              <span className="tile-stock">{l(`余${avail.available}`, `×${avail.available}`, `残${avail.available}`)}</span>
                            )}
                            <PixelItemImg src={acc.itemSprite} size={28} />
                            <strong>{accName}</strong>
                            <small>
                              {equipped
                                ? l('✓ 携带中', '✓ Equipped', '✓ 装備中')
                                : noSpare
                                  ? l('已全装备', 'In Use', '使用中')
                                  : l('点击携带', 'Equip', '持たせる')}
                            </small>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {partyDetailTab === 'train' && (() => {
                    const enhanceLv = p.enhanceLevel ?? 0;
                    const isMaxEnhance = enhanceLv >= 10;
                    const enhanceCost = 45 + enhanceLv * 35;
                    const canAffordEnhance = !isMaxEnhance && save.coins >= enhanceCost;
                    const maxPins = ivRank === 'SS' || ivRank === 'S' || p.level >= 20 ? 2 : 1;
                    const maxBans = Math.min(
                      5,
                      (ivRank === 'SS' ? 4 : ivRank === 'S' ? 3 : ivRank === 'A' ? 2 : 1) +
                        Math.floor(p.level / 15),
                    );
                    const pinnedSkills = p.pinnedSkills ?? [];
                    const bannedSkills = p.bannedSkills ?? [];

                    const handleTogglePin = (sid: SurvivorSkillId) => {
                      if (!onUpdatePetConfig) return;
                      const isPinned = pinnedSkills.includes(sid);
                      if (isPinned) {
                        onUpdatePetConfig(p.id, {
                          pinnedSkills: pinnedSkills.filter((id) => id !== sid),
                        });
                      } else if (pinnedSkills.length < maxPins) {
                        onUpdatePetConfig(p.id, {
                          pinnedSkills: [...pinnedSkills, sid],
                          bannedSkills: bannedSkills.filter((id) => id !== sid),
                        });
                      }
                    };

                    const handleToggleBan = (sid: SurvivorSkillId) => {
                      if (!onUpdatePetConfig) return;
                      const isBanned = bannedSkills.includes(sid);
                      if (isBanned) {
                        onUpdatePetConfig(p.id, {
                          bannedSkills: bannedSkills.filter((id) => id !== sid),
                        });
                      } else if (bannedSkills.length < maxBans) {
                        onUpdatePetConfig(p.id, {
                          bannedSkills: [...bannedSkills, sid],
                          pinnedSkills: pinnedSkills.filter((id) => id !== sid),
                        });
                      }
                    };

                    return (
                      <div className="train-tab-wrap scroll-y">
                        {/* 1. Direct Pokémon Enhancement Card */}
                        <div className="train-enhance-card">
                          <div className="train-enhance-info">
                            <div className="inline-icon-row">
                              <PixelIcon name="bolt" size={12} />
                              <strong>{l('强化', 'Power', '強化')} +{enhanceLv}</strong>
                              <span className="train-tier-cap">/ +10</span>
                            </div>
                            <small>
                              {l(
                                `3D 战斗加成：攻 +${enhanceLv * 6}% · 血 +${enhanceLv * 8}%（每级 +6% 攻 / +8% 血）`,
                                `3D Bonus: ATK +${enhanceLv * 6}% · HP +${enhanceLv * 8}% (+6% ATK / +8% HP per Lv)`,
                                `3Dボーナス：攻撃 +${enhanceLv * 6}%・HP +${enhanceLv * 8}%（Lv毎 +6% / +8%）`,
                              )}
                            </small>
                          </div>
                          <button
                            type="button"
                            className="train-enhance-btn inline-icon-btn"
                            disabled={!canAffordEnhance || !onUpdatePetConfig}
                            onClick={() =>
                              onUpdatePetConfig?.(p.id, {
                                enhanceCost,
                                enhanceDelta: 1,
                              })
                            }
                            title={
                              isMaxEnhance
                                ? l('已达最高强化等级 (+10)', 'Max enhancement reached (+10)', '最大強化レベル (+10)')
                                : canAffordEnhance
                                  ? l(`消耗 ${enhanceCost} 宝可币提升 1 级强化`, `Spend ${enhanceCost} Coins for +1 Power`, `${enhanceCost}コインで+1強化`)
                                  : l(`宝可币不足（需要 ${enhanceCost}，当前 ${save.coins}）`, `Not enough coins (need ${enhanceCost}, have ${save.coins})`, `コイン不足（必要 ${enhanceCost} / 所持 ${save.coins}）`)
                            }
                          >
                            {isMaxEnhance ? (
                              <span>{l('已满级', 'MAX', '最大')}</span>
                            ) : (
                              <>
                                <span>{l('金币强化 (+1)', 'Upgrade (+1)', '強化 (+1)')}</span>
                                <span className="inline-icon-row">
                                  <PixelItemImg src="/sprites/items/amulet-coin.png" size={12} />
                                  <em>{enhanceCost}</em>
                                </span>
                              </>
                            )}
                          </button>
                        </div>

                        {/* 2. Skill Loadout Pool (Official National Dex Per-Species Learnset!) */}
                        {(() => {
                          const petRole = getPokemonCombatRole(p.species, meta.element);
                          const learnableSkills = getLearnableSkillsForPokemon(p.species, meta.element, petRole);
                          const supportCount = learnableSkills.filter((sid) => SURVIVOR_SKILLS[sid].category === 'support').length;
                          const attackCount = learnableSkills.length - supportCount;
                          const availableTypes = TYPE_ID_ORDER.filter(
                            (tk) => tk !== 'stellar' && learnableSkills.some((sid) => SURVIVOR_SKILLS[sid].pokemonType === tk),
                          );
                          const effPoolType: 'all' | PokemonType18 =
                            skillPoolType === 'all' || availableTypes.includes(skillPoolType) ? skillPoolType : 'all';
                          const sq = skillPoolSearch.trim().toLowerCase();
                          const filteredSkills = learnableSkills
                            .filter((sid) => {
                              const sk = SURVIVOR_SKILLS[sid];
                              if (skillPoolFilter !== 'all' && sk.category !== skillPoolFilter) return false;
                              if (effPoolType !== 'all' && sk.pokemonType !== effPoolType) return false;
                              if (!sq) return true;
                              return (
                                sk.name.toLowerCase().includes(sq) ||
                                trMoveName('en', sid, sk.name).toLowerCase().includes(sq) ||
                                sk.typeLabel.toLowerCase().includes(sq) ||
                                trTypeLabel('en', sk.typeLabel).toLowerCase().includes(sq) ||
                                sk.tag.toLowerCase().includes(sq) ||
                                sk.desc.toLowerCase().includes(sq)
                              );
                            })
                            .sort((a, b) => {
                              const sa = SURVIVOR_SKILLS[a];
                              const sb = SURVIVOR_SKILLS[b];
                              const ap = pinnedSkills.includes(a) ? 0 : 1;
                              const bp = pinnedSkills.includes(b) ? 0 : 1;
                              if (skillPoolSort === 'default') {
                                return ap - bp;
                              }
                              if (skillPoolSort === 'power') {
                                const pa = sa.rawPower > 0 ? sa.rawPower : sa.category === 'support' ? -1 : 0;
                                const pb = sb.rawPower > 0 ? sb.rawPower : sb.category === 'support' ? -1 : 0;
                                if (pb !== pa) return pb - pa;
                                return sb.powerMult - sa.powerMult;
                              }
                              if (skillPoolSort === 'cd') {
                                if (sa.baseCd !== sb.baseCd) return sa.baseCd - sb.baseCd;
                                return ap - bp;
                              }
                              // stab
                              const ast = sa.element === meta.element ? 0 : 1;
                              const bst = sb.element === meta.element ? 0 : 1;
                              if (ast !== bst) return ast - bst;
                              if (ap !== bp) return ap - bp;
                              return sb.rawPower - sa.rawPower;
                            });
                          const visibleSkills = filteredSkills.slice(0, skillPoolLimit);
                          const morePoolCount = Math.max(0, filteredSkills.length - visibleSkills.length);
                          const isOmni = isOmniLearnPokemon(p.species);
                          const activePoolIdx = selectedPoolSkillId ? filteredSkills.indexOf(selectedPoolSkillId) : -1;
                          const ownedSpeciesSet = new Set<SpeciesId>([
                            ...save.pets.map((x) => x.species),
                            ...(save.storedPets ?? []).map((x) => x.species),
                          ]);
                          return (
                            <>
                              <div className="train-pool-head">
                                <span className="inline-icon-row">
                                  <PixelIcon name="sword" size={11} />
                                  <strong>
                                    {isOmni
                                      ? l(`全招式兼容 (${learnableSkills.length})`, `All Moves (${learnableSkills.length})`, `全技習得可能 (${learnableSkills.length})`)
                                      : l(`原作可习得招式 (${learnableSkills.length}/${ALL_SURVIVOR_SKILL_IDS.length})`, `Learnset (${learnableSkills.length}/${ALL_SURVIVOR_SKILL_IDS.length})`, `習得可能技 (${learnableSkills.length}/${ALL_SURVIVOR_SKILL_IDS.length})`)}
                                  </strong>
                                </span>
                                <small className="train-pool-quota">
                                  {l(`已锁定 ${pinnedSkills.length}/${maxPins} · 已屏蔽 ${bannedSkills.length}/${maxBans}`, `Pinned ${pinnedSkills.length}/${maxPins} · Banned ${bannedSkills.length}/${maxBans}`, `固定 ${pinnedSkills.length}/${maxPins} · 封印 ${bannedSkills.length}/${maxBans}`)}
                                </small>
                              </div>
                              {/* Active Pinned Skills Summary Strip */}
                              {pinnedSkills.length > 0 && (
                                <div className="train-pinned-strip">
                                  <span className="train-pinned-label">{l('必带招式：', 'Pinned:', '必須技：')}</span>
                                  {pinnedSkills.map((psid) => {
                                    const psk = SURVIVOR_SKILLS[psid];
                                    if (!psk) return null;
                                    const pskName = trMoveName(lang, psid, psk.name);
                                    return (
                                      <span
                                        key={psid}
                                        className="train-pinned-chip"
                                        style={{ borderColor: psk.color }}
                                      >
                                        <button
                                          type="button"
                                          className="train-pinned-chip-open"
                                          onClick={() => {
                                            sound.play('cursor');
                                            setSelectedPoolSkillId(psid);
                                          }}
                                        >
                                          <PixelItemImg src={psk.sprite} size={14} />
                                          <span>{pskName}</span>
                                        </button>
                                        {onUpdatePetConfig && (
                                          <button
                                            type="button"
                                            className="train-pinned-chip-x"
                                            aria-label={l(`取消锁定 ${psk.name}`, `Unpin ${pskName}`, `${pskName}の固定解除`)}
                                            onClick={() => handleTogglePin(psid)}
                                          >
                                            ×
                                          </button>
                                        )}
                                      </span>
                                    );
                                  })}
                                </div>
                              )}
                              <div className="party-tool-bar" style={{ marginBottom: 4 }}>
                                <div className="party-search-wrap">
                                  <input
                                    type="text"
                                    className="party-search-input"
                                    placeholder={l('搜索本精灵可学招式名 / 属性 / 效果...', 'Search learnable moves by name or type...', '習得技を名前・タイプで検索...')}
                                    value={skillPoolSearch}
                                    onChange={(e) => {
                                      setSkillPoolSearch(e.target.value);
                                      setSkillPoolLimit(36);
                                    }}
                                  />
                                  {skillPoolSearch && (
                                    <button
                                      type="button"
                                      className="party-search-clear"
                                      aria-label={l('清空招式搜索', 'Clear move search', '技検索をクリア')}
                                      onClick={() => {
                                        setSkillPoolSearch('');
                                        setSkillPoolLimit(36);
                                      }}
                                    >
                                      ×
                                    </button>
                                  )}
                                </div>
                                <div className="party-filter-pills">
                                  {([
                                    ['all', l(`全部 ${learnableSkills.length}`, `All ${learnableSkills.length}`, `全て ${learnableSkills.length}`)],
                                    ['attack', l(`攻击 ${attackCount}`, `ATK ${attackCount}`, `攻撃 ${attackCount}`)],
                                    ['support', l(`辅助 ${supportCount}`, `Supp ${supportCount}`, `補助 ${supportCount}`)],
                                  ] as const).map(([cat, label]) => (
                                    <button
                                      key={cat}
                                      type="button"
                                      className={`party-mini-pill ${skillPoolFilter === cat ? 'active' : ''}`}
                                      onClick={() => {
                                        sound.play('cursor');
                                        setSkillPoolFilter(cat);
                                        setSkillPoolLimit(36);
                                      }}
                                    >
                                      {label}
                                    </button>
                                  ))}
                                </div>
                              </div>
                              {/* Compact Type Pixel Filter & Sort Strip */}
                              {availableTypes.length > 1 && (
                                <div className="train-type-sort-row">
                                  <div className="train-type-icons">
                                    <button
                                      type="button"
                                      title={l('全部属性', 'All Types', '全タイプ')}
                                      className={`train-type-btn ${effPoolType === 'all' ? 'active' : ''}`}
                                      style={{ backgroundColor: effPoolType === 'all' ? '#ffe066' : '#f4f0e4' }}
                                      onClick={() => {
                                        sound.play('cursor');
                                        setSkillPoolType('all');
                                        setSkillPoolLimit(36);
                                      }}
                                    >
                                      <PixelGrid
                                        grid={POKEMON_TYPE_PIXEL_GRIDS.all}
                                        palette={getPokemonTypePixelPalette('all', '#ffe066', effPoolType === 'all')}
                                        size={12}
                                      />
                                    </button>
                                    {availableTypes.map((tk) => {
                                      const tm = POKEMON_TYPE_18_META[tk];
                                      const isAct = effPoolType === tk;
                                      const tLoc = trTypeLabel(lang, tm.label);
                                      return (
                                        <button
                                          key={tk}
                                          type="button"
                                          title={lang === 'zh' ? `${tm.label}系` : tLoc}
                                          className={`train-type-btn ${isAct ? 'active' : ''}`}
                                          style={{ backgroundColor: isAct ? tm.color : '#f4f0e4' }}
                                          onClick={() => {
                                            sound.play('cursor');
                                            setSkillPoolType(tk);
                                            setSkillPoolLimit(36);
                                          }}
                                        >
                                          <PixelGrid
                                            grid={POKEMON_TYPE_PIXEL_GRIDS[tk]}
                                            palette={getPokemonTypePixelPalette(tk, tm.color, isAct)}
                                            size={12}
                                          />
                                        </button>
                                      );
                                    })}
                                  </div>
                                  <div className="skill-sort-pills">
                                    {([
                                      ['default', l('默认', 'Def', '標準')],
                                      ['stab', l('本系', 'STAB', '一致')],
                                      ['power', l('威力↓', 'PWR↓', '威力↓')],
                                      ['cd', l('冷却↑', 'CD↑', 'CD↑')],
                                    ] as const).map(([sKey, sLab]) => (
                                      <button
                                        key={sKey}
                                        type="button"
                                        className={`skill-sort-pill ${skillPoolSort === sKey ? 'active' : ''}`}
                                        onClick={() => {
                                          sound.play('cursor');
                                          setSkillPoolSort(sKey);
                                          setSkillPoolLimit(36);
                                        }}
                                      >
                                        {sLab}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              )}
                              <div className="train-skill-grid">
                                {visibleSkills.length === 0 ? (
                                  <div className="party-empty-hint" style={{ gridColumn: '1 / -1' }}>
                                    {l('没有匹配的招式，试试清空筛选条件', 'No matching moves — try clearing filters.', '一致する技がありません')}
                                  </div>
                                ) : (
                                  visibleSkills.map((sid) => {
                                    const sk = SURVIVOR_SKILLS[sid];
                                    const skName = trMoveName(lang, sid, sk.name);
                                    const isStab = sk.element === meta.element;
                                    const isSupport = sk.category === 'support';
                                    const isPinned = pinnedSkills.includes(sid);
                                    const isBanned = bannedSkills.includes(sid);
                                    const pinDisabled = !onUpdatePetConfig || (!isPinned && pinnedSkills.length >= maxPins);
                                    const banDisabled = !onUpdatePetConfig || (!isBanned && bannedSkills.length >= maxBans);
                                    return (
                                      <div
                                        key={sid}
                                        className={`train-skill-row ${isPinned ? 'is-pinned' : ''} ${isBanned ? 'is-banned' : ''}`}
                                        style={{ borderLeftColor: sk.color }}
                                      >
                                        <div
                                          className="train-skill-meta is-clickable"
                                          role="button"
                                          tabIndex={0}
                                          title={l(`点击查看「${sk.name}」招式详情`, `Inspect ${skName}`, `「${skName}」の詳細を見る`)}
                                          onClick={() => {
                                            sound.play('cursor');
                                            setSelectedPoolSkillId(sid);
                                          }}
                                          onKeyDown={(e) => {
                                            if (e.key === 'Enter' || e.key === ' ') {
                                              e.preventDefault();
                                              sound.play('cursor');
                                              setSelectedPoolSkillId(sid);
                                            }
                                          }}
                                        >
                                          <div
                                            className="train-skill-ico-well"
                                            style={{ borderColor: sk.color, background: `${sk.color}18` }}
                                          >
                                            <PixelItemImg src={sk.sprite} size={22} />
                                          </div>
                                          <div className="train-skill-txt">
                                            <div className="train-skill-name-row">
                                              <strong>{skName}</strong>
                                              <span className="train-skill-stat-mini">
                                                {isSupport && sk.powerMult === 0
                                                  ? `${l('辅助', 'Supp', '補助')} · ${sk.baseCd}s`
                                                  : `${l('威', 'PWR ', '威')}${sk.rawPower > 0 ? sk.rawPower : l('变', 'Var', '変')} · ${sk.baseCd}s`}
                                              </span>
                                            </div>
                                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, flexWrap: 'wrap' }}>
                                              <span className="sk-tag skill-type-pill" style={{ backgroundColor: sk.color }}>
                                                <PixelGrid
                                                  grid={POKEMON_TYPE_PIXEL_GRIDS[sk.pokemonType]}
                                                  palette={getPokemonTypePixelPalette(sk.pokemonType, sk.color, true)}
                                                  size={8}
                                                />
                                                <span>{trTypeLabel(lang, sk.typeLabel)}</span>
                                              </span>
                                              <span
                                                className="sk-tag"
                                                style={{
                                                  backgroundColor: isSupport
                                                    ? '#12b886'
                                                    : sk.damageClass === 'physical'
                                                      ? '#e8590c'
                                                      : '#3b5bdb',
                                                  fontSize: 8.5,
                                                }}
                                              >
                                                {isSupport ? l('辅助', 'Supp', '補助') : trMoveTag(lang, sk.tag)}
                                              </span>
                                              {isStab && (
                                                <span
                                                  className="sk-tag"
                                                  style={{ backgroundColor: '#f59f00', color: '#161420', fontSize: 8.5 }}
                                                >
                                                  {l('本系', 'STAB', '一致')}
                                                </span>
                                              )}
                                            </span>
                                          </div>
                                        </div>
                                        <div className="train-skill-ops">
                                          <button
                                            type="button"
                                            className="train-op-btn is-info"
                                            onClick={() => {
                                              sound.play('cursor');
                                              setSelectedPoolSkillId(sid);
                                            }}
                                            title={l(`查看 ${sk.name} 详情`, `Inspect ${skName}`, `${skName}の詳細`)}
                                          >
                                            {l('详', 'i', '詳')}
                                          </button>
                                          <button
                                            type="button"
                                            className={`train-op-btn is-pin ${isPinned ? 'active' : ''}`}
                                            disabled={pinDisabled}
                                            onClick={() => handleTogglePin(sid)}
                                            title={isPinned ? l('取消锁定', 'Unpin move', '固定解除') : l('锁定招式（3D 冒险必定携带）', 'Pin move (always equipped in 3D runs)', '技を固定（3D冒険で必ず装備）')}
                                          >
                                            {isPinned ? l('已锁', 'Pin✓', '固定') : l('锁', 'Pin', '固')}
                                          </button>
                                          <button
                                            type="button"
                                            className={`train-op-btn is-ban ${isBanned ? 'active' : ''}`}
                                            disabled={banDisabled}
                                            onClick={() => handleToggleBan(sid)}
                                            title={isBanned ? l('取消屏蔽', 'Unban move', '封印解除') : l('屏蔽招式（排除出 3D 招式池）', 'Ban move from 3D move pool', '技を封印（3Dプールから除外）')}
                                          >
                                            {isBanned ? l('已蔽', 'Ban✓', '封印') : l('蔽', 'Ban', '封')}
                                          </button>
                                        </div>
                                      </div>
                                    );
                                  })
                                )}
                                {morePoolCount > 0 && (
                                  <button
                                    type="button"
                                    className="squad-quick-btn is-auto"
                                    style={{ gridColumn: '1 / -1', height: 28 }}
                                    onClick={() => {
                                      sound.play('cursor');
                                      setSkillPoolLimit((n) => n + 48);
                                    }}
                                  >
                                    {l(
                                      `展开更多招式（已显示 ${visibleSkills.length}/${filteredSkills.length}，还有 ${morePoolCount} 招）`,
                                      `Show More Moves (${visibleSkills.length}/${filteredSkills.length} · ${morePoolCount} left)`,
                                      `さらに表示（${visibleSkills.length}/${filteredSkills.length}・残り ${morePoolCount}）`,
                                    )}
                                  </button>
                                )}
                              </div>
                              {selectedPoolSkillId && SURVIVOR_SKILLS[selectedPoolSkillId] && (
                                <SkillDetailModal
                                  skillId={selectedPoolSkillId}
                                  lang={lang}
                                  onClose={() => setSelectedPoolSkillId(null)}
                                  onPrev={
                                    activePoolIdx > 0
                                      ? () => setSelectedPoolSkillId(filteredSkills[activePoolIdx - 1])
                                      : undefined
                                  }
                                  onNext={
                                    activePoolIdx >= 0 && activePoolIdx < filteredSkills.length - 1
                                      ? () => setSelectedPoolSkillId(filteredSkills[activePoolIdx + 1])
                                      : undefined
                                  }
                                  positionLabel={
                                    activePoolIdx >= 0
                                      ? `${activePoolIdx + 1} / ${filteredSkills.length}`
                                      : undefined
                                  }
                                  ownedSpeciesSet={ownedSpeciesSet}
                                  petContext={{
                                    name: petDisplayName,
                                    species: p.species,
                                    element: meta.element,
                                    isPinned: pinnedSkills.includes(selectedPoolSkillId),
                                    isBanned: bannedSkills.includes(selectedPoolSkillId),
                                    pinDisabled:
                                      !onUpdatePetConfig ||
                                      (!pinnedSkills.includes(selectedPoolSkillId) && pinnedSkills.length >= maxPins),
                                    banDisabled:
                                      !onUpdatePetConfig ||
                                      (!bannedSkills.includes(selectedPoolSkillId) && bannedSkills.length >= maxBans),
                                    onTogglePin: () => handleTogglePin(selectedPoolSkillId),
                                    onToggleBan: () => handleToggleBan(selectedPoolSkillId),
                                  }}
                                />
                              )}
                            </>
                          );
                        })()}
                      </div>
                    );
                  })()}
                </div>
              </div>
            );
          })()}

    </>
  );
};
