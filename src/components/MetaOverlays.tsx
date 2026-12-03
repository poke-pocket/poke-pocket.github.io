import React, { useEffect, useState } from 'react';
import {
  GYM_BADGE_CATALOG,
  HERO_ROSTER,
  LAB_UPGRADES,
  MAX_SHOWCASE_BADGES,
  TRAINER_TAG_CATALOG,
  getActiveTrainerTagDef,
  getDailyResetCountdown,
  getHeroEvolutionStage,
  getLabUpgradeCost,
  getLabUpgradeEffectSummary,
  getShowcaseBadgeIds,
  getUnlockedTrainerTags,
  getWeeklyResetCountdown,
  type GymBadgeCategory,
  type GymBadgeId,
  type HeroId,
  type LabUpgradeId,
  type MetaProgressState,
  type TrainerTagId,
} from '../data/metaProgression';
import { PixelIcon, PixelItemImg } from './PixelSprite';
import { sound } from '../utils/sound';
import type { AppLang } from '../data/i18n';
import { trNewsEdition } from '../data/i18nNews';
import {
  trBountySlot,
  trCountdown,
  trGymBadgeMeta,
  trHeroMeta,
  trHeroSkillMeta,
  trLabEffectSummary,
  trLabUpgrade,
  trTrainerTagMeta,
} from '../data/i18nMeta';
import {
  DEFAULT_ANNOUNCEMENTS,
  LATEST_TICKER_ANNOUNCEMENTS,
  NEWS_EDITIONS,
  type NewsCardLayout,
  type NewsEdition,
  type NewsPhotoItem,
  type ServerAnnouncement,
} from '../data/newsEditions';

export {
  DEFAULT_ANNOUNCEMENTS,
  LATEST_TICKER_ANNOUNCEMENTS,
  NEWS_EDITIONS,
  type NewsCardLayout,
  type NewsEdition,
  type NewsPhotoItem,
  type ServerAnnouncement,
};

/* =========================================================================
   1. RESEARCH LAB OVERLAY (Universal Permanent Upgrades + Switchable Heroes!)
   ========================================================================= */
interface LabOverlayProps {
  lang?: AppLang;
  meta: MetaProgressState;
  closing: boolean;
  initialTab?: 'universal' | 'heroes' | 'badges';
  onClose: () => void;
  onBuyLabUpgrade: (id: LabUpgradeId) => void;
  onUnlockOrSelectHero: (heroId: HeroId) => void;
  onUpgradeHeroSkill: (heroId: HeroId, skillId: string) => void;
  onSelectTrainerTag?: (tagId: TrainerTagId) => void;
  onToggleShowcaseBadge?: (badgeId: GymBadgeId) => void;
  onOpenTrainerCard?: () => void;
  onOpenAchievements?: () => void;
  achievementsLabel?: string;
}

export const LabOverlay: React.FC<LabOverlayProps> = ({
  lang = 'zh',
  meta,
  closing,
  initialTab = 'universal',
  onClose,
  onBuyLabUpgrade,
  onUnlockOrSelectHero,
  onUpgradeHeroSkill,
  onSelectTrainerTag,
  onToggleShowcaseBadge,
  onOpenTrainerCard,
  onOpenAchievements,
  achievementsLabel,
}) => {
  const l = (zh: string, en: string, ja: string) => (lang === 'en' ? en : lang === 'ja' ? ja : zh);
  const [tab, setTab] = useState<'universal' | 'heroes' | 'badges'>(initialTab);
  const [selectedHeroId, setSelectedHeroId] = useState<HeroId>(meta.activeHero);
  const [badgeCat, setBadgeCat] = useState<'all' | GymBadgeCategory>('all');

  useEffect(() => {
    setTab(initialTab);
    if (initialTab === 'heroes') {
      setSelectedHeroId(meta.activeHero);
    }
  }, [initialTab, meta.activeHero]);
  const unlockedTags = getUnlockedTrainerTags(meta);
  const activeTagDef = trTrainerTagMeta(lang, getActiveTrainerTagDef(meta));
  const earnedBadges = meta.unlockedBadges ?? [];
  const showcaseIds = getShowcaseBadgeIds(meta);
  const showcaseSet = new Set(showcaseIds);

  const totalLabLv = LAB_UPGRADES.reduce((acc, u) => acc + (meta.labLevels[u.id] ?? 0), 0);
  const maxLabLv = LAB_UPGRADES.reduce((acc, u) => acc + u.maxLevel, 0);
  const inspectedHero = HERO_ROSTER.find((h) => h.id === selectedHeroId) ?? HERO_ROSTER[0];
  const heroUnlocked = meta.unlockedHeroes.includes(inspectedHero.id);
  const isActiveHero = meta.activeHero === inspectedHero.id;
  const heroEvo = getHeroEvolutionStage(inspectedHero.id, meta.heroSkillLevels);
  const inspectedHeroText = trHeroMeta(lang, inspectedHero.id, heroEvo.tier, {
    name: inspectedHero.name,
    bio: inspectedHero.bio,
    evoTitle: heroEvo.title,
  });

  return (
    <div
      className={`meta-fullscreen-overlay ${closing ? 'is-closing' : ''}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="meta-panel is-lab">
        <header className="meta-head">
          <button type="button" className="pkb-esc-btn" onClick={onClose}>
            <PixelIcon name="arrow_left" size={13} />
            <span>{l('返回', 'Back', '戻る')}</span>
          </button>
          <div className="meta-ribbon is-orange">
            <PixelItemImg src="/sprites/items/exp-share.png" size={18} />
            <h2>{l('研究所 · 永久强化与主角觉醒', 'Oak’s Lab · Upgrades & Heroes', 'オーキド研究所 · 強化＆覚醒')}</h2>
          </div>
          <div className="meta-head-right">
            <div className="stardust-pill" title={l('星星沙子 · 通过 3D 讨伐、首领与委托获取', 'Star Sand · Earned from 3D runs, bosses & quests', 'ほしのすな · 3Dバトル・ボス・依頼で獲得')}>
              <PixelItemImg src="/sprites/items/bright-powder.png" size={18} />
              <strong>{meta.stardust.toLocaleString()}</strong>
              <small>{l('星沙', 'Star Sand', 'ほしのすな')}</small>
            </div>
          </div>
        </header>

        <div className="meta-split-shell">
          <nav className="meta-side-rail" aria-label={l('研究所分类', 'Lab categories', '研究所カテゴリ')}>
            <button
              type="button"
              className={`meta-rail-tab ${tab === 'universal' ? 'active' : ''}`}
              title={`${l('通用强化', 'Upgrades', '全体強化')} (${totalLabLv}/${maxLabLv})`}
              aria-label={`${l('通用强化', 'Upgrades', '全体強化')} ${totalLabLv}/${maxLabLv}`}
              onClick={() => {
                sound.play('cursor');
                setTab('universal');
              }}
            >
              <PixelItemImg src="/sprites/items/life-orb.png" size={32} />
              <em>{totalLabLv}/{maxLabLv}</em>
            </button>
            <button
              type="button"
              className={`meta-rail-tab ${tab === 'heroes' ? 'active' : ''}`}
              title={`${l('主角与专属技能', 'Heroes & Skills', '主人公＆スキル')} (${meta.unlockedHeroes.length}/${HERO_ROSTER.length})`}
              aria-label={`${l('主角与专属技能', 'Heroes & Skills', '主人公＆スキル')} ${meta.unlockedHeroes.length}/${HERO_ROSTER.length}`}
              onClick={() => {
                sound.play('cursor');
                setTab('heroes');
              }}
            >
              <PixelItemImg src={inspectedHero.avatarSprite} size={32} />
              <em>{meta.unlockedHeroes.length}/{HERO_ROSTER.length}</em>
            </button>
            <button
              type="button"
              className={`meta-rail-tab ${tab === 'badges' ? 'active' : ''}`}
              title={`${l('道馆徽章与标签', 'Badges & Ranks', 'バッジ＆称号')} (${earnedBadges.length}/${GYM_BADGE_CATALOG.length})`}
              aria-label={`${l('道馆徽章与标签', 'Badges & Ranks', 'バッジ＆称号')} ${earnedBadges.length}/${GYM_BADGE_CATALOG.length}`}
              onClick={() => {
                sound.play('cursor');
                setTab('badges');
              }}
            >
              <PixelItemImg src="/sprites/items/kings-rock.png" size={32} />
              <em>{earnedBadges.length}/{GYM_BADGE_CATALOG.length}</em>
            </button>
          </nav>

          {tab === 'universal' ? (
          <div className="meta-body scroll-y">
            <div className="meta-section-label">
              <strong>{l('全局永久属性强化', 'Permanent Global Upgrades', '全体永続ステータス強化')}</strong>
              <span>{l('对所有出战主角与随从永久生效', 'Applies permanently to all heroes and squad Pokémon', '全主人公と味方ポケモンに永続適用')}</span>
            </div>
            <div className="lab-upgrade-grid">
              {LAB_UPGRADES.map((u) => {
                const lv = meta.labLevels[u.id] ?? 0;
                const maxed = lv >= u.maxLevel;
                const cost = getLabUpgradeCost(u, lv);
                const canBuy = !maxed && meta.stardust >= cost;
                const curEffect = trLabEffectSummary(lang, u.id, lv, getLabUpgradeEffectSummary(u.id, lv));
                const uText = trLabUpgrade(lang, u);
                return (
                  <div key={u.id} className={`lab-card ${maxed ? 'is-maxed' : ''}`}>
                    <div className="lab-card-stripe" style={{ backgroundColor: u.accent }}>
                      <span className="lab-lv-tag">
                        Lv.{lv}/{u.maxLevel}
                      </span>
                    </div>
                    <div className="lab-card-ico">
                      <PixelItemImg src={u.icon} size={32} />
                    </div>
                    <strong>{uText.name}</strong>
                    <span className={`lab-cur-effect ${lv > 0 ? 'is-active' : 'is-zero'}`}>
                      {l('当前：', 'Now: ', '現在：')}{curEffect}
                    </span>
                    <small>{uText.perLevelLabel}</small>
                    <p>{uText.desc}</p>
                    <div className="lab-pip-bar">
                      {Array.from({ length: u.maxLevel }).map((_, i) => (
                        <i
                          key={i}
                          className={i < lv ? 'is-filled' : ''}
                          style={i < lv ? { backgroundColor: u.accent } : undefined}
                        />
                      ))}
                    </div>
                    <button
                      type="button"
                      className="lab-buy-btn"
                      disabled={!canBuy}
                      onClick={() => onBuyLabUpgrade(u.id)}
                    >
                      {maxed ? (
                        <span>{l('已满级', 'MAX', 'MAX')}</span>
                      ) : (
                        <>
                          <PixelItemImg src="/sprites/items/bright-powder.png" size={14} />
                          <span>{cost.toLocaleString()}</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ) : tab === 'heroes' ? (
          <div className="meta-body hero-lab-layout">
            {/* Left: 4 Switchable Protagonists */}
            <div className="hero-roster-col">
              {HERO_ROSTER.map((h) => {
                const unlocked = meta.unlockedHeroes.includes(h.id);
                const active = meta.activeHero === h.id;
                const evo = getHeroEvolutionStage(h.id, meta.heroSkillLevels);
                const hText = trHeroMeta(lang, h.id, evo.tier, {
                  name: h.name,
                  bio: h.bio,
                  evoTitle: evo.title,
                });
                return (
                  <button
                    key={h.id}
                    type="button"
                    className={`hero-pick-card ${selectedHeroId === h.id ? 'is-selected' : ''} ${active ? 'is-active' : ''}`}
                    style={{ '--hero-accent': h.accentColor } as React.CSSProperties}
                    onClick={() => {
                      sound.play('cursor');
                      setSelectedHeroId(h.id);
                    }}
                  >
                    <div className="hero-pick-avatar">
                      <PixelItemImg src={h.avatarSprite} size={36} />
                    </div>
                    <div className="hero-pick-info">
                      <div className="inline-icon-row">
                        <strong>{hText.name}</strong>
                        {active && <em className="hero-tag is-on">{l('出战中', 'Active', '出撃中')}</em>}
                        {!unlocked && <em className="hero-tag is-lock">{l('待解锁', 'Locked', '未解放')}</em>}
                      </div>
                      <small>{hText.evoTitle}</small>
                      <div className="hero-mini-bar">
                        <div style={{ width: `${(evo.totalSkillLv / evo.maxSkillLv) * 100}%`, backgroundColor: h.accentColor }} />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Right: Selected Protagonist Details, Awakening Evolution & Exclusive Skills */}
            <div className="hero-detail-col">
              <div className="hero-banner-card" style={{ borderLeftColor: inspectedHero.accentColor }}>
                <div className="hero-banner-left">
                  <div className="hero-lg-frame" style={{ borderColor: inspectedHero.accentColor }}>
                    <PixelItemImg src={inspectedHero.avatarSprite} size={52} />
                  </div>
                  <div>
                    <div className="inline-icon-row">
                      <h3>{inspectedHeroText.name}</h3>
                      <span className="hero-evo-pill" style={{ backgroundColor: inspectedHero.accentColor }}>
                        {heroEvo.tier === 2
                          ? l('★ 觉醒形态', '★ Awakened', '★ 覚醒形態')
                          : heroEvo.tier === 1
                            ? l('◆ 进阶形态', '◆ Ascended', '◆ 上級形態')
                            : l('● 初始形态', '● Base Form', '● 初期形態')}{' '}
                        · {inspectedHeroText.evoTitle}
                      </span>
                    </div>
                    <p>{inspectedHeroText.bio}</p>
                    <div className="hero-base-chips">
                      <span>HP {inspectedHero.baseHpBonus >= 0 ? `+${inspectedHero.baseHpBonus}` : inspectedHero.baseHpBonus}</span>
                      <span>{l('伤害', 'DMG', '攻撃')} +{Math.round(inspectedHero.baseAtkBonus * 100)}%</span>
                      <span>{l('移速', 'SPD', '速度')} {inspectedHero.baseSpeedBonus >= 0 ? `+${Math.round(inspectedHero.baseSpeedBonus * 100)}%` : `${Math.round(inspectedHero.baseSpeedBonus * 100)}%`}</span>
                      <span>{l('觉醒进度', 'Awaken', '覚醒')} {heroEvo.totalSkillLv}/{heroEvo.maxSkillLv}</span>
                    </div>
                  </div>
                </div>
                <div className="hero-banner-cta">
                  {heroUnlocked ? (
                    <button
                      type="button"
                      className={`hero-deploy-btn ${isActiveHero ? 'is-on' : ''}`}
                      disabled={isActiveHero}
                      onClick={() => onUnlockOrSelectHero(inspectedHero.id)}
                    >
                      {isActiveHero ? l('当前出战主角', 'Active Hero', '出撃中') : l('切换为出战主角', 'Deploy Hero', '出撃にする')}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="hero-deploy-btn is-unlock"
                      disabled={meta.stardust < inspectedHero.unlockCost}
                      onClick={() => onUnlockOrSelectHero(inspectedHero.id)}
                    >
                      <PixelItemImg src="/sprites/items/bright-powder.png" size={14} />
                      <span>{inspectedHero.unlockCost} {l('解锁主角', 'Unlock', '解放')}</span>
                    </button>
                  )}
                  {onOpenTrainerCard && (
                    <button
                      type="button"
                      className="hero-deploy-btn"
                      style={{ marginTop: 6 }}
                      onClick={() => {
                        sound.play('confirm');
                        onOpenTrainerCard();
                      }}
                    >
                      {l('编辑训练家名片', 'Trainer Card', '名刺を編集')}
                    </button>
                  )}
                </div>
              </div>

              <div className="hero-skills-grid">
                {inspectedHero.skills.map((rawSk) => {
                  const sk = trHeroSkillMeta(lang, rawSk);
                  const skLv = meta.heroSkillLevels[sk.id] ?? 0;
                  const evolved = skLv >= sk.maxLevel;
                  const cost = sk.baseCost + skLv * sk.costStep;
                  const canUpgrade = heroUnlocked && !evolved && meta.stardust >= cost;
                  return (
                    <div key={sk.id} className={`hero-skill-card ${evolved ? 'is-evolved' : ''}`}>
                      <div className="hero-sk-top">
                        <div className="hero-sk-ico">
                          <PixelItemImg src={sk.icon} size={32} />
                        </div>
                        <div className="hero-sk-title">
                          <div className="inline-icon-row">
                            <strong>{evolved ? sk.evolvedName : sk.name}</strong>
                            <em className="hero-sk-lv">Lv.{skLv}/{sk.maxLevel}</em>
                          </div>
                          <small>{evolved ? sk.evolvedDesc : sk.desc}</small>
                        </div>
                      </div>
                      <div className="lab-pip-bar">
                        {Array.from({ length: sk.maxLevel }).map((_, i) => (
                          <i
                            key={i}
                            className={i < skLv ? 'is-filled' : ''}
                            style={i < skLv ? { backgroundColor: inspectedHero.accentColor } : undefined}
                          />
                        ))}
                      </div>
                      <button
                        type="button"
                        className="lab-buy-btn"
                        disabled={!canUpgrade}
                        onClick={() => onUpgradeHeroSkill(inspectedHero.id, sk.id)}
                      >
                        {!heroUnlocked ? (
                          <span>{l('请先解锁主角', 'Unlock Hero First', '先に主人公を解放')}</span>
                        ) : evolved ? (
                          <span>{l('★ 已觉醒满级', '★ Awakened MAX', '★ 覚醒MAX')}</span>
                        ) : (
                          <>
                            <PixelItemImg src="/sprites/items/bright-powder.png" size={14} />
                            <span>{cost} {l('强化专属技', 'Upgrade Skill', 'スキル強化')}</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="meta-body scroll-y">
            <div className="meta-section-label">
              <strong>{l(`训练师等级体系（当前：${activeTagDef.name}）`, `Trainer Ranks (Active: ${activeTagDef.name})`, `トレーナーランク（現在：${activeTagDef.name}）`)}</strong>
              <div className="inline-icon-row" style={{ gap: 8 }}>
                <span>{l('切换已解锁的训练师等级，为出战宝可梦提供战力光环', 'Equip unlocked Trainer Ranks for squad combat auras', '解放済みランクを装備してバトルオーラ発動')}</span>
                {onOpenAchievements && (
                  <button
                    type="button"
                    className="lcd-subtab inline-icon-btn"
                    onClick={() => {
                      sound.play('confirm');
                      onOpenAchievements();
                    }}
                  >
                    <PixelIcon name="trophy" size={11} />
                    <span>{l('全部成就', 'All Badges', '全実績')}{achievementsLabel ? ` (${achievementsLabel})` : ''}</span>
                  </button>
                )}
              </div>
            </div>
            <div className="lab-tags-grid">
              {TRAINER_TAG_CATALOG.map((rawTag) => {
                const tag = trTrainerTagMeta(lang, rawTag);
                const isUnlocked = unlockedTags.includes(tag.id);
                const isActive = activeTagDef.id === tag.id;
                return (
                  <button
                    key={tag.id}
                    type="button"
                    disabled={!isUnlocked}
                    className={`lab-tag-card ${isActive ? 'is-active' : ''} ${!isUnlocked ? 'is-locked' : ''}`}
                    style={{ '--tag-col': tag.color } as React.CSSProperties}
                    onClick={() => {
                      if (!isUnlocked) return;
                      sound.play('confirm');
                      onSelectTrainerTag?.(tag.id);
                    }}
                  >
                    <div className="lab-tag-head">
                      <PixelItemImg src={tag.icon} size={22} />
                      <div className="lab-tag-title">
                        <strong>{tag.name}</strong>
                        <em style={{ backgroundColor: tag.color }}>{tag.tierLabel}</em>
                      </div>
                      {isActive && <span className="lab-tag-equipped">{l('生效中', 'Active', '適用中')}</span>}
                    </div>
                    <p className="lab-tag-perk">{tag.perkText}</p>
                    <small className="lab-tag-unlock">{isUnlocked ? l('✓ 已解锁 · 点击切换', '✓ Unlocked · Tap to equip', '✓ 解放済 · タップで切替') : `${l('解锁条件：', 'Unlock: ', '解放条件：')}${tag.unlockText}`}</small>
                  </button>
                );
              })}
            </div>

            <div className="meta-section-label" style={{ marginTop: 14 }}>
              <strong>
                {l(
                  `展示与目标徽章位（${showcaseIds.length}/${MAX_SHOWCASE_BADGES} · 已收集 ${earnedBadges.length}/${GYM_BADGE_CATALOG.length}）`,
                  `Showcase & Goal Badges (${showcaseIds.length}/${MAX_SHOWCASE_BADGES} · Earned ${earnedBadges.length}/${GYM_BADGE_CATALOG.length})`,
                  `展示＆目標バッジ枠（${showcaseIds.length}/${MAX_SHOWCASE_BADGES} · 獲得 ${earnedBadges.length}/${GYM_BADGE_CATALOG.length}）`,
                )}
              </strong>
              <span>{l(`徽章库持续扩展，最多任选 ${MAX_SHOWCASE_BADGES} 枚在顶部展示或设为追逐目标！`, `Pin up to ${MAX_SHOWCASE_BADGES} badges to showcase or track as goals!`, `最大${MAX_SHOWCASE_BADGES}個まで上部に展示・目標追跡できます！`)}</span>
            </div>

            {/* 6-Slot Showcase & Target Badge Dock */}
            <div className="lab-showcase-dock">
              {Array.from({ length: MAX_SHOWCASE_BADGES }).map((_, slotIdx) => {
                const bid = showcaseIds[slotIdx];
                const rawDef = bid ? GYM_BADGE_CATALOG.find((x) => x.id === bid) : null;
                if (!rawDef) {
                  return (
                    <div key={`empty_slot_${slotIdx}`} className="lab-showcase-slot is-empty">
                      <span>{l(`空位 ${slotIdx + 1}`, `Slot ${slotIdx + 1}`, `枠 ${slotIdx + 1}`)}</span>
                    </div>
                  );
                }
                const bDef = trGymBadgeMeta(lang, rawDef);
                const owned = earnedBadges.includes(bDef.id);
                return (
                  <button
                    key={bDef.id}
                    type="button"
                    className={`lab-showcase-slot ${owned ? 'is-owned' : 'is-target'}`}
                    style={{ '--badge-col': bDef.color } as React.CSSProperties}
                    title={l(`${bDef.name}（${owned ? '展示中' : '目标追踪中'}）· 点击移出展示位`, `${bDef.name} (${owned ? 'Pinned' : 'Goal'}) · Tap to remove`, `${bDef.name}（${owned ? '展示中' : '目標中'}）· タップで外す`)}
                    onClick={() => {
                      sound.play('cursor');
                      onToggleShowcaseBadge?.(bDef.id);
                    }}
                  >
                    <PixelItemImg src={bDef.icon} size={22} />
                    <div className="lab-showcase-meta">
                      <strong>{bDef.name}</strong>
                      <small>{owned ? l('展示中', 'Pinned', '展示中') : l('目标徽章', 'Goal', '目標')}</small>
                    </div>
                    <em className="lab-showcase-rm" aria-hidden="true">×</em>
                  </button>
                );
              })}
            </div>

            {/* Badge Category Filter Tabs */}
            <div className="lab-badge-filter-row">
              {(
                [
                  { id: 'all', label: `${l('全部徽章', 'All', 'すべて')} (${GYM_BADGE_CATALOG.length})` },
                  { id: 'kanto', label: `${l('关都道馆', 'Kanto', 'カントー')} (${GYM_BADGE_CATALOG.filter((b) => b.category === 'kanto').length})` },
                  { id: 'tour', label: `${l('东亚巡礼', 'Tour', 'ツアー')} (${GYM_BADGE_CATALOG.filter((b) => b.category === 'tour').length})` },
                  { id: 'master', label: `${l('大师荣誉', 'Master', 'マスター')} (${GYM_BADGE_CATALOG.filter((b) => b.category === 'master').length})` },
                ] as { id: 'all' | GymBadgeCategory; label: string }[]
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`party-mini-pill ${badgeCat === c.id ? 'active' : ''}`}
                  onClick={() => {
                    sound.play('cursor');
                    setBadgeCat(c.id);
                  }}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div className="lab-badges-grid">
              {GYM_BADGE_CATALOG.filter((b) => badgeCat === 'all' || b.category === badgeCat).map((rawB) => {
                const b = trGymBadgeMeta(lang, rawB);
                const owned = earnedBadges.includes(b.id);
                const inShowcase = showcaseSet.has(b.id);
                return (
                  <div
                    key={b.id}
                    className={`lab-badge-card ${owned ? 'is-owned' : 'is-locked'} ${inShowcase ? 'is-pinned' : ''}`}
                    style={{ '--badge-col': b.color } as React.CSSProperties}
                  >
                    <div className="lab-badge-ico">
                      <PixelItemImg src={b.icon} size={30} />
                    </div>
                    <div className="lab-badge-info">
                      <div className="lab-badge-top">
                        <strong>{b.name}</strong>
                        <small>{b.gymName}</small>
                        {onToggleShowcaseBadge && (
                          <button
                            type="button"
                            className={`lab-badge-pin-btn ${inShowcase ? 'is-on' : ''} ${!owned && inShowcase ? 'is-target' : ''}`}
                            onClick={() => {
                              sound.play('confirm');
                              onToggleShowcaseBadge(b.id);
                            }}
                            title={
                              inShowcase
                                ? l('点击取消展示 / 取消目标', 'Unpin badge / clear goal', '展示・目標を解除')
                                : owned
                                  ? l('设为顶部展示徽章（最多6枚）', 'Pin to showcase (max 6)', '上部に展示（最大6個）')
                                  : l('设为目标徽章并追踪进度（最多6枚）', 'Track as goal badge (max 6)', '目標バッジに設定（最大6個）')
                            }
                          >
                            {inShowcase
                              ? owned
                                ? l('★ 展示中', '★ Pinned', '★ 展示中')
                                : l('◎ 目标中', '◎ Goal', '◎ 目標中')
                              : owned
                                ? l('+ 展示', '+ Pin', '+ 展示')
                                : l('+ 设为目标', '+ Goal', '+ 目標')}
                          </button>
                        )}
                      </div>
                      <p>{b.perkText}</p>
                      <span className="lab-badge-cond">{owned ? l('★ 已点亮生效', '★ Active Bonus', '★ 有効') : b.unlockHint}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
   2. DAILY & WEEKLY BOUNTIES OVERLAY (任务委托)
   ========================================================================= */
interface BountiesOverlayProps {
  lang?: AppLang;
  meta: MetaProgressState;
  closing: boolean;
  onClose: () => void;
  onClaimBounty: (kind: 'daily' | 'weekly', slotIdx: number) => void;
  onRerollBounty: (kind: 'daily' | 'weekly', slotIdx: number) => void;
  onClaimBonusChest: (kind: 'daily' | 'weekly') => void;
}

export const BountiesOverlay: React.FC<BountiesOverlayProps> = ({
  lang = 'zh',
  meta,
  closing,
  onClose,
  onClaimBounty,
  onRerollBounty,
  onClaimBonusChest,
}) => {
  const l = (zh: string, en: string, ja: string) => (lang === 'en' ? en : lang === 'ja' ? ja : zh);
  const dailyDone = meta.dailyBounties.filter((b) => b.claimed).length;
  const weeklyDone = meta.weeklyBounties.filter((b) => b.claimed).length;

  const renderColumn = (kind: 'daily' | 'weekly') => {
    const isDaily = kind === 'daily';
    const list = isDaily ? meta.dailyBounties : meta.weeklyBounties;
    const doneCnt = isDaily ? dailyDone : weeklyDone;
    const bonusClaimed = isDaily ? meta.dailyBonusClaimed : meta.weeklyBonusClaimed;
    const canClaimBonus = !bonusClaimed && doneCnt >= 3;

    return (
      <section className={`bounty-col ${isDaily ? 'is-daily' : 'is-weekly'}`}>
        <div className="bounty-col-head">
          <div>
            <small>{isDaily ? l('每日委托 · UTC 00:00 刷新', 'Daily · Resets UTC 00:00', 'デイリー · UTC 00:00更新') : l('本周委托 · 每周一刷新', 'Weekly · Resets Monday', 'ウィークリー · 月曜更新')}</small>
            <h3>{isDaily ? l('今日委托', 'Daily Quests', '本日の依頼') : l('本周委托', 'Weekly Quests', '今週の依頼')}</h3>
            <span className="bounty-countdown">
              {l('距下次刷新：', 'Resets in: ', '更新まで：')}
              {trCountdown(lang, isDaily ? getDailyResetCountdown() : getWeeklyResetCountdown())}
            </span>
          </div>
          {isDaily && (
            <span className="bounty-streak-pill">
              {l(`连续 ${meta.dailyStreak} 天`, `${meta.dailyStreak}d Streak`, `連続 ${meta.dailyStreak}日`)}
            </span>
          )}
        </div>

        {/* 3-Step Milestone Track */}
        <div className="bounty-steps">
          {[1, 2, 3].map((step) => (
            <span key={step} className={doneCnt >= step ? 'is-done' : ''}>
              {step}
            </span>
          ))}
        </div>

        <div className="bounty-list">
          {list.map((b, idx) => {
            const pct = Math.min(100, Math.round((b.progress / b.target) * 100));
            const ready = !b.claimed && b.progress >= b.target;
            const bt = trBountySlot(lang, b);
            return (
              <div key={b.id} className={`bounty-card ${ready ? 'is-ready' : ''} ${b.claimed ? 'is-claimed' : ''}`}>
                <div className="bounty-ico">
                  <PixelItemImg src={b.icon} size={28} />
                </div>
                <div className="bounty-info">
                  <div className="inline-icon-row">
                    <span className={`bounty-tier tier-${b.tier}`}>{bt.tierLabel}</span>
                    <strong>{bt.title}</strong>
                  </div>
                  <small>{bt.desc}</small>
                  <div className="bounty-prog-row">
                    <div className="bounty-prog-track">
                      <div className="bounty-prog-fill" style={{ width: `${pct}%` }} />
                    </div>
                    <em>
                      {b.progress.toLocaleString()} / {b.target.toLocaleString()}
                    </em>
                  </div>
                </div>
                <div className="bounty-actions">
                  {b.claimed ? (
                    <span className="bounty-done-tag">{l('✓ 已领', '✓ Done', '✓ 済')}</span>
                  ) : ready ? (
                    <button
                      type="button"
                      className="bounty-claim-btn"
                      onClick={() => onClaimBounty(kind, idx)}
                    >
                      {l('领取', 'Claim', '受取')} +{b.rewardStardust}
                    </button>
                  ) : (
                    <>
                      <span className="bounty-reward-chip">
                        <PixelItemImg src="/sprites/items/bright-powder.png" size={12} />+{b.rewardStardust}
                      </span>
                      <button
                        type="button"
                        className="bounty-reroll-btn"
                        onClick={() => onRerollBounty(kind, idx)}
                        title={l('免费更换一条委托', 'Reroll quest for free', '無料で依頼を変更')}
                      >
                        {l('更换', 'Swap', '変更')}
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Grand Completion Chest */}
        <div className={`bounty-chest-box ${canClaimBonus ? 'is-ready' : ''}`}>
          <div>
            <strong>{isDaily ? l('每日全勤大奖', 'Daily Bonus Chest', 'デイリー皆勤宝箱') : l('每周全勤大奖', 'Weekly Bonus Chest', 'ウィークリー皆勤宝箱')}</strong>
            <small>
              {isDaily
                ? l(`领取全部 3 条委托解锁 (${doneCnt}/3) · 奖励 +80 星沙 +120 金币`, `Claim all 3 quests (${doneCnt}/3) · +80 Star Sand +120G`, `3件達成で解放 (${doneCnt}/3) · +80 ほしのすな +120G`)
                : l(`领取全部 3 条委托解锁 (${doneCnt}/3) · 奖励 +450 星沙 +500 金币`, `Claim all 3 quests (${doneCnt}/3) · +450 Star Sand +500G`, `3件達成で解放 (${doneCnt}/3) · +450 ほしのすな +500G`)}
            </small>
          </div>
          <button
            type="button"
            className="bounty-chest-btn"
            disabled={!canClaimBonus}
            onClick={() => onClaimBonusChest(kind)}
          >
            {bonusClaimed
              ? l('✓ 已领取', '✓ Claimed', '✓ 受取済')
              : canClaimBonus
                ? l('立即开启宝箱！', 'Open Chest!', '宝箱を開ける！')
                : l('未达成', 'Locked', '未達成')}
          </button>
        </div>
      </section>
    );
  };

  return (
    <div
      className={`meta-fullscreen-overlay ${closing ? 'is-closing' : ''}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="meta-panel is-bounties">
        <header className="meta-head">
          <button type="button" className="pkb-esc-btn" onClick={onClose}>
            <PixelIcon name="arrow_left" size={13} />
            <span>{l('返回', 'Back', '戻る')}</span>
          </button>
          <div className="meta-ribbon is-purple">
            <PixelItemImg src="/sprites/items/vs-seeker.png" size={18} />
            <h2>{l('任务委托 · 赚取星星沙子', 'Quests · Earn Star Sand', '依頼クエスト · ほしのすな獲得')}</h2>
          </div>
          <div className="stardust-pill">
            <PixelItemImg src="/sprites/items/bright-powder.png" size={18} />
            <strong>{meta.stardust}</strong>
            <small>{l('星沙', 'Star Sand', 'ほしのすな')}</small>
          </div>
        </header>
        <div className="bounties-grid-2 scroll-y">
          {renderColumn('daily')}
          {renderColumn('weekly')}
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
   3. NEWS / GUIDE / FEEDBACK MODALS
   ========================================================================= */
interface InfoModalProps {
  lang?: AppLang;
  kind: 'news' | 'guide' | 'feedback';
  closing: boolean;
  onClose: () => void;
}

export const HubInfoModal: React.FC<InfoModalProps> = ({ lang = 'zh', kind, closing, onClose }) => {
  const l = (zh: string, en: string, ja: string) => (lang === 'en' ? en : lang === 'ja' ? ja : zh);
  const [fbText, setFbText] = useState('');
  const [fbSent, setFbSent] = useState(false);

  return (
    <div
      className={`surv-modal-backdrop ${closing ? 'is-closing' : ''}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="surv-upgrade-box pkb-info-modal">
        <div className="surv-upgrade-head shop-head-row">
          <span>
            {kind === 'news'
              ? l('全球宝可梦中心新闻 · 历期日报', 'Poké Center News · Archives', 'ポケモンセンター日報アーカイブ')
              : kind === 'guide'
                ? l('POKé POCKET 3D 冒险操作指南', 'POKé POCKET 3D Field Guide', 'POKé POCKET 3D 冒険ガイド')
                : l('问题反馈与建议提交', 'Feedback & Suggestions', 'ご意見・不具合報告')}
          </span>
          <button type="button" className="lcd-mini-close" onClick={onClose}>
            {l('关闭', 'Close', '閉じる')}
          </button>
        </div>

        {kind === 'news' && (
          <div className="info-modal-body scroll-y">
            {NEWS_EDITIONS.map((rawEd) => {
              const ed = trNewsEdition(lang, rawEd);
              return (
                <article key={ed.id} className="news-card">
                  <div className="news-card-head">
                    <span className="news-tag">{l(`第 ${ed.issueNo} 期`, `Issue #${ed.issueNo}`, `第${ed.issueNo}号`)}</span>
                    <strong>{ed.title}</strong>
                    <em>{ed.shortDate}</em>
                  </div>
                  <p>{ed.subtitle}</p>
                </article>
              );
            })}
          </div>
        )}

        {kind === 'guide' && (
          <div className="info-modal-body scroll-y">
            <div className="guide-grid">
              <div className="guide-box">
                <strong>{l('3D 移动与视角控制', '3D Movement & Camera', '3D移動・カメラ操作')}</strong>
                <p>{l(
                  'WASD / 方向键移动，空格跳跃登上 2m 阶梯崖壁。点击 3D 画面锁定自由鼠标视角（ESC/Alt 释放），也可直接按住左/右键拖拽转向，滚轮缩放，R 复位。',
                  'Use WASD / Arrow keys (or touch joystick) to move and Space to jump ledges. Drag to orbit the camera, scroll to zoom, and press R to reset.',
                  'WASD/矢印キーまたは仮想スティックで移動、Spaceでジャンプ。ドラッグでカメラ回転、ホイールでズーム、Rでリセット。',
                )}</p>
              </div>
              <div className="guide-box">
                <strong>{l('随从战斗与战术切换', 'Squad Combat & Tactics', '味方バトル・戦術切替')}</strong>
                <p>{l(
                  '所有非休眠的随从会自主游走并释放双招式！按 Q 打开战术终端切换招式/阵型，按 E 掏出掌机照顾宝可梦，升级时按 1/2/3 极速选卡。',
                  'Your active 6-Pokémon squad fights autonomously! Press Q for Tactics, E for Handheld Care, and 1/2/3 to draft upgrades mid-battle.',
                  '出撃中の仲間は自動で技を放ちます！Qで戦術パネル、Eで携帯機ケア、レベルアップ時は1/2/3で即座に強化を選択。',
                )}</p>
              </div>
              <div className="guide-box">
                <strong>{l('研究所、主角觉醒与委托', 'Oak’s Lab, Heroes & Quests', '研究所・主人公覚醒・依頼')}</strong>
                <p>{l(
                  '击败首领和完成每日/每周委托可赚取「星星沙子」，在研究所强化全局属性、解锁切换赤红/小霞/小刚/小茂并觉醒满级专属技能！',
                  'Earn Star Sand from bosses and Daily/Weekly Quests to unlock permanent stat upgrades, deploy Red/Misty/Brock/Blue, and awaken their signature skills!',
                  'ボス撃破や依頼でほしのすなを集め、研究所で永続強化や主人公の解放・覚醒スキルを強化しよう！',
                )}</p>
              </div>
              <div className="guide-box">
                <strong>{l('3D 实体掌机彩蛋', '3D Handheld Mode', '3D携帯機ギミック')}</strong>
                <p>{l(
                  '按住掌机非按钮外壳区域可自由 3D 倾斜把玩，双击外壳区域一键放平回正，右侧挂件支持全屏大视野模式！',
                  'Drag the Game Boy shell bezel to tilt it in 3D, double-tap to level it back, and tap FULL for expanded view!',
                  '携帯機の外枠をドラッグで3D傾斜、ダブルタップで水平リセット、FULLボタンで拡大表示できます！',
                )}</p>
              </div>
            </div>
          </div>
        )}

        {kind === 'feedback' && (
          <div className="info-modal-body">
            {fbSent ? (
              <div className="fb-done-box">
                <PixelIcon name="heart" size={24} />
                <strong>{l('感谢你的宝贵反馈！', 'Thanks for your feedback!', 'ご意見ありがとうございます！')}</strong>
                <p>{l('反馈记录已保存至本地日志，后续接入后端服务器后将自动同步给开发团队。', 'Saved locally for our dev log. Thank you for helping improve POKé POCKET 3D!', 'ローカルログに保存されました。改善にご協力ありがとうございます！')}</p>
                <button type="button" className="lcd-inline-cta" onClick={onClose}>
                  {l('返回', 'Back', '戻る')}
                </button>
              </div>
            ) : (
              <div className="pkb-prof-form">
                <label>
                  <span>{l('描述你遇到的问题或想新增的宝可梦/玩法建议', 'Share bugs, Pokémon requests, or feature ideas', '不具合報告や追加してほしいポケモン・機能の提案')}</span>
                  <textarea
                    rows={4}
                    value={fbText}
                    onChange={(e) => setFbText(e.target.value)}
                    placeholder={l('例如：希望增加某个地图、优化某个技能特效、或报告画面异常...', 'e.g. Suggest a new region, Pokémon, move VFX, or report a UI bug...', '例：新しいエリアやポケモンの提案、画面の不具合報告など...')}
                  />
                </label>
                <button
                  type="button"
                  className="lcd-inline-cta full"
                  disabled={!fbText.trim()}
                  onClick={() => {
                    sound.play('confirm');
                    try {
                      const prev = JSON.parse(localStorage.getItem('pokepocket_feedback') || '[]');
                      prev.push({ at: new Date().toISOString(), text: fbText.trim() });
                      localStorage.setItem('pokepocket_feedback', JSON.stringify(prev));
                    } catch {
                      // ignore
                    }
                    setFbSent(true);
                  }}
                >
                  {l('提交反馈', 'Submit Feedback', '送信する')}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
