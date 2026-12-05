import type { ArenaSharedCtx } from './arenaTypesAndProps';
import React from 'react';
import { SPECIES_CATALOG } from '../../data/catalog';
import { SURVIVOR_SKILLS } from '../../data/survivorsTactics';
import { sound } from '../../utils/sound';
import { PixelIcon, PixelItemImg } from '../PixelSprite';
import { TrimmedSpriteImg } from '../TrimmedSpriteImg';
import { type AppLang, trDifficultyLabel, trRegionName } from '../../data/i18n';
import { trDifficultyMeta } from '../../data/i18nAchievements';
import { trDraftTag, trMoveName, trSpeciesName, trWorldOverlayText } from '../../data/i18nGame';
import { H, trGuardianName } from '../../data/i18nHub';
import '../../styles/hub/120-hub-i18n.css';

/* eslint-disable @typescript-eslint/no-explicit-any */
export const ArenaRunModalsOverlay: React.FC<{ ctx: Record<string, any> }> = ({ ctx: rawCtx }) => {
  const ctx = rawCtx as ArenaSharedCtx;
  const { activeRoom, banishMode, banishedIdsRef, buySafeShopItem, captureOffer, closeResultAndRun, closeShopModal, closingCapture, closingLevelUp, closingResult, closingShop, diffMeta, endedRef, followersView, gameMode, handleCaptureBossConfirm, handleChooseUpgrade, hud, levelChoices, onFinish, pausedRef, pet, rebuildChoicesRef, regionMeta, rerollsLeft, resultModal, resultSummary, save, setBanishMode, setClosingLevelUp, setLevelChoices, setPhase, setRerollsLeft, setRunNonce, shopOpen, simRef, totalSpendableCoins, tryRestorePointerLock } = ctx;
  const lang: AppLang = save?.prefs?.language ?? 'zh';
  const isEn = lang === 'en';
  const isJa = lang === 'ja';
  return (
    <>
          {/* Horizontal 3-Card Neo-Brutalist Pixel Level-Up Draft (Hotkeys [1/2/3], [F] Reroll, [X] Skip, [Z] Banish!) */}
          {levelChoices && !resultModal && (
            <div className={`surv-modal-backdrop ${closingLevelUp ? 'is-closing' : ''}`}>
              <div className="surv-draft-stage">
                <div className="surv-draft-ribbon">
                  {(() => {
                    const liveLv = simRef.current?.runLevel ?? hud.runLevel;
                    const showAwakenSlots = liveLv >= 5 || (hud.awakeningSlotsUsed ?? 0) > 0;
                    return (
                      <>
                        <span>{isEn ? `LEVEL ${liveLv}!` : isJa ? `レベル ${liveLv}！` : `等级 ${liveLv}！`}</span>
                        {showAwakenSlots && (
                          <span
                            style={{
                              marginLeft: 10,
                              padding: '2px 7px',
                              fontSize: 11,
                              fontWeight: 900,
                              background: '#161420',
                              color: '#ffe066',
                              border: '2px solid #ffe066',
                              letterSpacing: 0.4,
                            }}
                          >
                            {isEn
                              ? `AWAKEN SLOTS ${hud.awakeningSlotsUsed ?? 0}/${hud.awakeningSlotsMax ?? 1}`
                              : isJa
                                ? `常駐覚醒枠 ${hud.awakeningSlotsUsed ?? 0}/${hud.awakeningSlotsMax ?? 1}`
                                : `常驻觉醒席位 ${hud.awakeningSlotsUsed ?? 0}/${hud.awakeningSlotsMax ?? 1}`}
                          </span>
                        )}
                      </>
                    );
                  })()}
                </div>

                <div className="surv-draft-grid">
                  {levelChoices.map((opt, idx) => {
                    const isNativeLocalizedAwake =
                      opt.kind === 'awaken_follower' ||
                      opt.kind === 'awakening_overload' ||
                      opt.kind === 'awakening_pact';
                    const kindLabel = isNativeLocalizedAwake
                      ? (opt.kindTag ?? '')
                      : trDraftTag(
                          lang,
                          opt.kindTag ??
                            (opt.kind === 'learn_skill'
                              ? '领悟新招'
                              : opt.kind === 'upgrade_skill'
                                ? '招式强化'
                                : opt.kind === 'upgrade_follower'
                                  ? '体能特训'
                                  : opt.kind === 'item'
                                    ? '实战道具'
                                    : opt.badge === '新被动'
                                      ? '获取被动'
                                      : '提升被动'),
                        );
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        className={`surv-draft-card ${banishMode ? 'is-banish-target' : ''}`}
                        style={
                          isNativeLocalizedAwake
                            ? { outline: `2px solid ${opt.color}`, outlineOffset: -2 }
                            : undefined
                        }
                        onClick={() => {
                          if (banishMode) {
                            banishedIdsRef.current.add(opt.id);
                            setBanishMode(false);
                            sound.play('cancel');
                            if (rebuildChoicesRef.current) setLevelChoices(rebuildChoicesRef.current());
                          } else {
                            handleChooseUpgrade(opt);
                          }
                        }}
                      >
                        <div className="draft-card-banner" style={{ '--card-col': opt.color } as React.CSSProperties}>
                          <span className={`draft-tl-tag ${opt.kind === 'learn_skill' || isNativeLocalizedAwake ? 'is-new-skill' : ''}`}>
                            {kindLabel}
                          </span>
                          <span className="draft-tr-tag">
                            {isNativeLocalizedAwake ? opt.badge : trDraftTag(lang, opt.badge)}
                          </span>
                          <div className="draft-hero-art">
                            <TrimmedSpriteImg
                              src={opt.sprite}
                              alt={opt.title}
                              size={104}
                              fillRatio={0.84}
                            />
                          </div>
                          {opt.skillSprite && (
                            <span className="draft-skill-pip" title={opt.title}>
                              <PixelItemImg src={opt.skillSprite} size={22} />
                            </span>
                          )}
                        </div>
                        <div className="draft-card-body">
                          <strong>{isNativeLocalizedAwake ? opt.title : trWorldOverlayText(lang, opt.title)}</strong>
                          <p>{isNativeLocalizedAwake ? opt.desc : trWorldOverlayText(lang, opt.desc)}</p>
                          <div className="draft-card-foot">
                            <span className="draft-action-hint">
                              {banishMode
                                ? isEn ? 'Tap to banish' : isJa ? 'タップして除外' : '点击放逐此选项'
                                : isEn ? 'Tap or press key' : isJa ? 'タップ・キーで選択' : '点击或按键选择'}
                            </span>
                            <kbd className="px-keycap is-lg">{idx + 1}</kbd>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Bottom Draft Utility Action Bar ([F] Reroll / [X] Skip / [Z] Banish) */}
                <div className="surv-draft-utils">
                  <button
                    type="button"
                    className="draft-util-btn is-reroll"
                    disabled={rerollsLeft <= 0}
                    onClick={() => {
                      if (rerollsLeft <= 0 || !rebuildChoicesRef.current) return;
                      sound.play('confirm');
                      setRerollsLeft((r) => Math.max(0, r - 1));
                      setLevelChoices(rebuildChoicesRef.current());
                    }}
                  >
                    <PixelIcon name="replay" size={12} />
                    <span>{isEn ? `Reroll (${rerollsLeft})` : isJa ? `更新 (${rerollsLeft})` : `刷新 (${rerollsLeft})`}</span>
                    <kbd className="px-keycap">F</kbd>
                  </button>
                  <button
                    type="button"
                    className="draft-util-btn is-skip"
                    onClick={() => {
                      sound.play('coin');
                      if (simRef.current) simRef.current.coins += 15;
                      setClosingLevelUp(true);
                      tryRestorePointerLock();
                      window.setTimeout(() => {
                        setClosingLevelUp(false);
                        setLevelChoices(null);
                        pausedRef.current = false;
                      }, 155);
                    }}
                  >
                    <span>{isEn ? 'Skip (+15G)' : isJa ? 'スキップ (+15G)' : '跳过 (+15 金币)'}</span>
                    <kbd className="px-keycap">X</kbd>
                  </button>
                  <button
                    type="button"
                    className={`draft-util-btn is-banish ${banishMode ? 'is-armed' : ''}`}
                    onClick={() => {
                      sound.play('cursor');
                      setBanishMode((b) => !b);
                    }}
                  >
                    <span>
                      {banishMode
                        ? isEn ? 'Cancel' : isJa ? 'キャンセル' : '取消放逐'
                        : isEn ? 'Banish' : isJa ? '除外' : '放逐'}
                    </span>
                    <kbd className="px-keycap">Z</kbd>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Boss Defeat -> Pokéball Capture Offer (Hotkeys [1] Catch / [2] Skip + Bidirectional Animation!) */}
          {captureOffer && !resultModal && (
            <div className={`surv-modal-backdrop ${closingCapture ? 'is-closing' : ''}`}>
              <div className="surv-upgrade-box is-result">
                <div className="surv-upgrade-head">
                  {isEn ? 'Guardian Defeated! Throw Poké Ball?' : isJa ? '守護者撃破！ボールを投げる？' : '击败区域守护者！投掷精灵球收服？'}
                </div>
                <div className="capture-offer-body">
                  <img
                    src={SPECIES_CATALOG[captureOffer.species].stageSprites.adult.animated}
                    alt={captureOffer.name}
                    className="capture-boss-img"
                    draggable={false}
                  />
                  <strong>{trWorldOverlayText(lang, captureOffer.name)} (Lv.{captureOffer.level})</strong>
                  <small>
                    {isEn ? 'Joins your Poké Box permanently and fights alongside your squad!' : isJa ? 'ボックスに加わり、すぐに一緒に戦えます！' : '收服后将永久加入你的精灵球盒，并立刻并肩作战！'}
                  </small>
                </div>
                <div className="capture-btn-row">
                  <button
                    type="button"
                    className="lcd-inline-cta full inline-icon-row"
                    onClick={() => handleCaptureBossConfirm(true)}
                  >
                    <kbd className="px-keycap">1</kbd>
                    <span>{isEn ? 'Throw Poké Ball!' : isJa ? 'ボールを投げる！' : '投掷精灵球收服！'}</span>
                  </button>
                  <button
                    type="button"
                    className="lcd-mini-close inline-icon-row"
                    onClick={() => handleCaptureBossConfirm(false)}
                  >
                    <kbd className="px-keycap">2</kbd>
                    <span>{isEn ? 'Skip' : isJa ? 'スキップ' : '跳过'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Safe Zone Poké Mart Modal (Bidirectional Open + Close Animation!) */}
          {shopOpen && !resultModal && (
            <div className={`surv-modal-backdrop ${closingShop ? 'is-closing' : ''}`}>
              <div className="surv-upgrade-box is-shop-modal is-wide-modal">
                <div className="surv-upgrade-head shop-head-row">
                  <span>{isEn ? 'Safe Zone · Poké Mart' : isJa ? '安全区・フレンドリィショップ' : '3D 安全区 · 友好商店'}</span>
                  <span className="shop-coin-badge">{isEn ? `Coins: ${totalSpendableCoins}` : isJa ? `コイン: ${totalSpendableCoins}` : `金币：${totalSpendableCoins}`}</span>
                  <button
                    type="button"
                    className="lcd-mini-close inline-icon-row"
                    onClick={closeShopModal}
                  >
                    <kbd className="px-keycap">ESC</kbd>
                    <span>{isEn ? 'Resume' : isJa ? '続ける' : '继续'}</span>
                  </button>
                </div>
                <div className="surv-choice-list">
                  <button
                    type="button"
                    className="surv-choice-card"
                    disabled={totalSpendableCoins < 15 || hud.hp >= hud.maxHp}
                    onClick={() => buySafeShopItem('potion', 15)}
                  >
                    <kbd className="px-keycap is-lg">1</kbd>
                    <div className="surv-choice-icon"><PixelItemImg src="/sprites/items/potion.png" size={20} /></div>
                    <div className="surv-choice-info">
                      <div className="inline-icon-row"><strong>{H(lang, '超级伤药')}</strong><span className="surv-price-tag">{H(lang, '{n} 金币', { n: 15 })}</span></div>
                      <small>{H(lang, '立刻回复主角 65% HP')}</small>
                    </div>
                  </button>
                  <button
                    type="button"
                    className="surv-choice-card"
                    disabled={totalSpendableCoins < 35}
                    onClick={() => buySafeShopItem('summon', 35)}
                  >
                    <kbd className="px-keycap is-lg">2</kbd>
                    <div className="surv-choice-icon"><PixelItemImg src="/sprites/items/great-ball.png" size={20} /></div>
                    <div className="surv-choice-info">
                      <div className="inline-icon-row">
                        <strong>{H(lang, '全体出战精灵 Lv+1')}</strong>
                        <span className="surv-price-tag">{H(lang, '{n} 金币', { n: 35 })}</span>
                      </div>
                      <small>{H(lang, '立刻强化当前全队 {n} 只宝可梦的所有招式', { n: followersView.length })}</small>
                    </div>
                  </button>
                  <button
                    type="button"
                    className="surv-choice-card"
                    disabled={totalSpendableCoins < 30}
                    onClick={() => buySafeShopItem('tome', 30)}
                  >
                    <kbd className="px-keycap is-lg">3</kbd>
                    <div className="surv-choice-icon"><PixelItemImg src="/sprites/items/exp-share.png" size={20} /></div>
                    <div className="surv-choice-info">
                      <div className="inline-icon-row"><strong>{H(lang, '招式特训秘籍')}</strong><span className="surv-price-tag">{H(lang, '{n} 金币', { n: 30 })}</span></div>
                      <small>{H(lang, '全队伤害 +25% · 冷却 -10%')}</small>
                    </div>
                  </button>
                  <button
                    type="button"
                    className="surv-choice-card"
                    disabled={totalSpendableCoins < 25}
                    onClick={() => buySafeShopItem('berry', 25)}
                  >
                    <kbd className="px-keycap is-lg">4</kbd>
                    <div className="surv-choice-icon"><PixelItemImg src="/sprites/items/sitrus-berry.png" size={20} /></div>
                    <div className="surv-choice-info">
                      <div className="inline-icon-row"><strong>{H(lang, '元气树果补给')}</strong><span className="surv-price-tag">{H(lang, '{n} 金币', { n: 25 })}</span></div>
                      <small>{H(lang, '最大 HP +25% 并回复 35% 血量')}</small>
                    </div>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* FULL-SCREEN ZERO-SCROLL NEO-BRUTALIST PIXEL VICTORY / SETTLEMENT DASHBOARD */}
          {resultSummary && (() => {
            const mvpRow = resultSummary.squadReport[0] ?? null;
            const maxDmg = Math.max(1, ...resultSummary.squadReport.map((r) => r.damageDealt));
            const teamDmg = Math.max(1, resultSummary.totalDamage);
            return (
              <div className={`surv-result-fullscreen ${closingResult ? 'is-closing' : ''}`}>
                {/* Full-Width Top Hero Ribbon */}
                <header className={`res-fs-head ${resultSummary.payload.cleared ? 'is-win' : 'is-over'}`}>
                  <div className="res-hero-left">
                    <div className="res-title-row">
                      <PixelIcon
                        name={resultSummary.payload.cleared ? 'trophy' : 'sword'}
                        size={26}
                      />
                      <h3>
                        {resultSummary.payload.cleared
                          ? isEn
                            ? `${trRegionName(lang, regionMeta.name)} · Victory!`
                            : isJa
                              ? `${trRegionName(lang, regionMeta.name)}・勝利！`
                              : `${regionMeta.name} · 守护者讨伐胜利！`
                          : gameMode === 'endless'
                            ? isEn ? 'Endless · Run Summary' : isJa ? 'エンドレス・結果' : '无尽征途 · 战绩结算'
                            : isEn
                              ? `${trRegionName(lang, regionMeta.name)} · Run Summary`
                              : isJa
                                ? `${trRegionName(lang, regionMeta.name)}・探検結果`
                                : `${regionMeta.name} · 探索战绩结算`}
                      </h3>
                    </div>
                    <div className="res-badge-strip">
                      <span className="res-meta-pill">
                        {gameMode === 'story'
                          ? isEn ? 'Adventure' : isJa ? 'ストーリー' : '剧情模式'
                          : isEn ? 'Endless' : isJa ? 'エンドレス' : '无尽模式'}
                      </span>
                      <span className="res-meta-pill is-diff">
                        {trDifficultyLabel(lang, diffMeta.id, diffMeta.label)} {trDifficultyMeta(lang, diffMeta).badgeText}
                      </span>
                      <span className="res-meta-pill is-lv">Lv.{resultSummary.payload.runLevel}</span>
                      {resultSummary.trainersDefeated > 0 && (
                        <span className="res-meta-pill is-tr">
                          {isEn ? `Trainers ×${resultSummary.trainersDefeated}` : isJa ? `トレーナー撃破 ×${resultSummary.trainersDefeated}` : `击败训练师 ×${resultSummary.trainersDefeated}`}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="res-boss-box">
                    <img
                      src={SPECIES_CATALOG[regionMeta.bossSpecies].stageSprites.adult.animated}
                      alt={trGuardianName(lang, regionMeta.bossName)}
                      className="res-boss-sprite"
                      draggable={false}
                    />
                    <em className={`res-boss-stamp ${resultSummary.capturedBoss ? 'is-caught' : resultSummary.payload.cleared ? 'is-ko' : ''}`}>
                      {resultSummary.capturedBoss
                        ? isEn ? 'Caught!' : isJa ? 'ゲット！' : '已收服!'
                        : resultSummary.payload.cleared
                          ? isEn ? 'Defeated' : isJa ? '撃破済' : '已讨伐'
                          : trGuardianName(lang, regionMeta.bossName)}
                    </em>
                  </div>
                </header>

                {/* Middle Zero-Scroll 2-Column Widescreen Body */}
                <div className="res-fs-body">
                  {/* LEFT COLUMN: 2x2 KPI Cards + MVP Spotlight + Captured Boss Banner */}
                  <div className="res-fs-left">
                    <div className="res-kpi-grid-2x2">
                      <div className="res-kpi-card">
                        <div className="res-kpi-ico"><PixelIcon name="clock" size={18} /></div>
                        <div className="res-kpi-val">
                          <strong>
                            {Math.floor(resultSummary.payload.survivedSec / 60)}:
                            {String(resultSummary.payload.survivedSec % 60).padStart(2, '0')}
                          </strong>
                          <small>{isEn ? 'Duration' : isJa ? '探検時間' : '探索时长'}</small>
                        </div>
                      </div>
                      <div className="res-kpi-card">
                        <div className="res-kpi-ico"><PixelIcon name="sword" size={18} /></div>
                        <div className="res-kpi-val">
                          <strong>{resultSummary.payload.kills}</strong>
                          <small>{isEn ? 'Defeated' : isJa ? '撃破数' : '击败对手'}</small>
                        </div>
                      </div>
                      <div className="res-kpi-card">
                        <div className="res-kpi-ico"><PixelIcon name="bolt" size={18} /></div>
                        <div className="res-kpi-val">
                          <strong>{resultSummary.totalDamage.toLocaleString()}</strong>
                          <small>{isEn ? `Damage · ${resultSummary.dps}/s` : isJa ? `総ダメ・${resultSummary.dps}/s` : `总伤害 · ${resultSummary.dps}/秒`}</small>
                        </div>
                      </div>
                      <div className="res-kpi-card is-gold">
                        <div className="res-kpi-ico">
                          <PixelItemImg src="/sprites/items/amulet-coin.png" size={20} />
                        </div>
                        <div className="res-kpi-val">
                          <strong>+{resultSummary.payload.coinsCollected}</strong>
                          <small>{isEn ? 'Coins Earned' : isJa ? '獲得コイン' : '获得金币'}</small>
                        </div>
                      </div>
                    </div>

                    {/* MVP Spotlight Hero Card */}
                    {mvpRow && (
                      <div className="res-mvp-spotlight">
                        <div className="res-mvp-head">
                          <PixelIcon name="crown" size={14} />
                          <span>{isEn ? 'Run MVP' : isJa ? '本戦MVP' : '本局输出 MVP'}</span>
                          <em>{Math.round((mvpRow.damageDealt / teamDmg) * 100)}% {isEn ? 'Team Share' : isJa ? '貢献' : '团队贡献'}</em>
                        </div>
                        <div className="res-mvp-body">
                          <div className="res-mvp-img-wrap">
                            <img src={mvpRow.sprite} alt={mvpRow.name} draggable={false} />
                          </div>
                          <div className="res-mvp-meta">
                            <strong>{trSpeciesName(lang, mvpRow.name)} <small>Lv.{mvpRow.level}</small></strong>
                            <div className="res-mvp-nums">
                              <span>{isEn ? 'DMG' : isJa ? 'ダメージ' : '总伤害'} <b>{mvpRow.damageDealt.toLocaleString()}</b></span>
                              <span>{isEn ? 'KOs' : isJa ? '撃破' : '击败'} <b>{mvpRow.kills}</b></span>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Captured Boss Showcase Card */}
                    {resultSummary.capturedBoss && (
                      <div className="res-capture-banner is-fs">
                        <PixelItemImg src="/sprites/items/poke-ball.png" size={22} />
                        <img
                          src={SPECIES_CATALOG[resultSummary.capturedBoss.species].stageSprites.adult.animated}
                          alt={trGuardianName(lang, resultSummary.capturedBoss.name)}
                          className="res-cap-ico"
                          draggable={false}
                        />
                        <span>
                          {H(lang, '成功收服守护者 {name} (Lv.{lv}) 已入球盒！', { name: trGuardianName(lang, resultSummary.capturedBoss.name), lv: resultSummary.capturedBoss.level })}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* RIGHT COLUMN: 2x3 Zero-Scroll Squad Damage Grid (Fits all 6 Pokémon cleanly!) */}
                  <div className="res-fs-right">
                    <div className="res-sec-head">
                      <span className="inline-icon-row">
                        <PixelIcon name="chart" size={14} />
                        <span>{isEn ? `Squad Damage (${resultSummary.squadReport.length}/6)` : isJa ? `パーティ貢献 (${resultSummary.squadReport.length}/6)` : `出战精灵伤害贡献 (${resultSummary.squadReport.length}/6)`}</span>
                      </span>
                      <small>{isEn ? 'Sorted by DMG' : isJa ? 'ダメージ順' : '按总输出排序'}</small>
                    </div>
                    <div className="res-squad-grid-2x3">
                      {resultSummary.squadReport.map((row, idx) => {
                        const pctBar = Math.max(4, Math.round((row.damageDealt / maxDmg) * 100));
                        const pctShare = Math.round((row.damageDealt / teamDmg) * 100);
                        const learnedSkills = Array.from(new Set(row.skills))
                          .map((sid) => SURVIVOR_SKILLS[sid])
                          .filter(Boolean)
                          .slice(0, 4);
                        const sk0 = learnedSkills[0] ?? SURVIVOR_SKILLS.swift_volley;
                        const isMvp = idx === 0 && row.damageDealt > 0;
                        return (
                          <div key={row.id} className={`res-poke-card ${isMvp ? 'is-mvp' : ''}`}>
                            <div className="res-poke-card-top">
                              <div className="res-poke-avatar">
                                <img src={row.sprite} alt={row.name} draggable={false} />
                                {isMvp && (
                                  <span className="res-mvp-tag">
                                    <PixelIcon name="crown" size={10} />
                                    MVP
                                  </span>
                                )}
                              </div>
                              <div className="res-poke-card-info">
                                <div className="inline-icon-row">
                                  <strong>{trSpeciesName(lang, row.name)}</strong>
                                  <em className="res-poke-lv">Lv.{row.level}</em>
                                </div>
                                <div className="res-poke-skills">
                                  {learnedSkills.map((sk) => (
                                    <span key={sk.id} style={{ borderColor: sk.color }}>
                                      <PixelItemImg src={sk.sprite} size={11} />
                                      {trMoveName(lang, sk.id, sk.name)}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            </div>
                            <div className="res-dmg-bar-row">
                              <div className="res-dmg-track">
                                <div
                                  className="res-dmg-fill"
                                  style={{ width: `${pctBar}%`, backgroundColor: sk0.color }}
                                />
                              </div>
                              <span className="res-dmg-num">
                                <b>{row.damageDealt.toLocaleString()}</b> ({pctShare}%) · {H(lang, '击{n}', { n: row.kills })}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Full-Width Bottom Action Footer with Keycaps + Smooth Closing Animation */}
                <footer className="res-fs-footer">
                  <button
                    type="button"
                    className="res-btn is-replay"
                    onClick={() =>
                      closeResultAndRun(() => {
                        onFinish(pet.id, resultSummary.payload, false);
                        endedRef.current = false;
                        pausedRef.current = false;
                        setRunNonce((n) => n + 1);
                      })
                    }
                  >
                    <kbd className="px-keycap">1</kbd>
                    <PixelIcon name="replay" size={14} />
                    <span>{isEn ? 'Play Again' : isJa ? 'もう一度' : '再来一局'}</span>
                  </button>
                  <button
                    type="button"
                    className="res-btn is-primary"
                    onClick={() =>
                      closeResultAndRun(() => {
                        onFinish(pet.id, resultSummary.payload, false);
                        setPhase('hub');
                      })
                    }
                  >
                    <kbd className="px-keycap">2</kbd>
                    <PixelIcon name="trophy" size={14} />
                    <span>{isEn ? 'Claim & Hub' : isJa ? '報酬を受取り戻る' : '领奖并返回 3D 大厅'}</span>
                  </button>
                  <button
                    type="button"
                    className="res-btn is-manage"
                    onClick={() =>
                      closeResultAndRun(() => {
                        onFinish(pet.id, resultSummary.payload, true);
                      })
                    }
                  >
                    <kbd className="px-keycap">3</kbd>
                    <PixelItemImg src={activeRoom.ballSprite} size={16} />
                    <span>{isEn ? 'Handheld' : isJa ? '携帯機へ' : '前往宝可梦管理'}</span>
                  </button>
                </footer>
              </div>
            );
          })()}
    </>
  );
};
