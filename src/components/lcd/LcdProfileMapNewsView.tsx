import type { LcdSharedCtx } from './lcdViewTypes';
import React from 'react';
import { POKEDEX_ORDER } from '../../data/catalog';
import { ensureFreshMetaProgress, getHeroDef } from '../../data/metaProgression';
import { DEFAULT_TRAINER_PROFILE } from '../../types/pet';
import { sound } from '../../utils/sound';
import { DEFAULT_ANNOUNCEMENTS, NEWS_EDITIONS } from '../../data/newsEditions';
import { type AppLang } from '../../data/i18n';
import { trDefaultTrainerProfile } from '../../data/i18nHandheld';
import { trNewsArticle, trNewsEdition } from '../../data/i18nNews';
import { HandheldWorldMapView } from '../WorldMapHud';
import { PixelIcon, PixelItemImg } from '../PixelSprite';

/* eslint-disable @typescript-eslint/no-explicit-any */
export const LcdProfileMapNewsView: React.FC<{ ctx: LcdSharedCtx }> = ({ ctx }) => {
  const {
    feedbackSent,
    feedbackText,
    mode,
    newsPhotoIdx,
    onCloseHandheldTo3D,
    onGoBack,
    onUpdateSettings,
    save,
    selectedNewsEditionId,
    selectedNewsId,
    setFeedbackSent,
    setFeedbackText,
    setNewsPhotoIdx,
    setSelectedNewsEditionId,
    setSelectedNewsId,
    worldMapData,
  } = ctx;
  const lang: AppLang = save.prefs?.language ?? 'zh';
  const l = (zh: string, en: string, ja: string) => (lang === 'en' ? en : lang === 'ja' ? ja : zh);
  return (
    <>
        {/* TRAINER PROFILE & SOCIAL CARD INSIDE HANDHELD */}
        {mode === 'profile' && (() => {
          const prof = { ...DEFAULT_TRAINER_PROFILE, ...(save.trainerProfile ?? {}) };
          const displayProf = trDefaultTrainerProfile(lang, prof);
          const curMeta = ensureFreshMetaProgress(save.meta);
          return (
            <div className="lcd-submenu">
              <div className="lcd-submenu-head">
                <div className="inline-icon-row">
                  <PixelIcon name="crown" size={14} />
                  <span>{l('训练家名片与档案', 'Trainer Card & Profile', 'トレーナーカード')}</span>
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
              <div className="pkb-prof-body scroll-y">
                <div className="pkb-prof-preview">
                  <div className="pkb-prof-avatar-lg">
                    <PixelItemImg src={getHeroDef(curMeta.activeHero).avatarSprite} size={56} />
                  </div>
                  <div className="pkb-prof-stats">
                    <strong>{displayProf.name}</strong>
                    <span className="pkb-prof-title-badge">{displayProf.title}</span>
                    <p>{displayProf.bio}</p>
                    <div className="pkb-prof-kpis">
                      <span>{l('图鉴', 'Dex', '図鑑')} {save.discoveredSpecies.length}/{POKEDEX_ORDER.length}</span>
                      <span>{l(`伙伴 ${save.pets.length} 只`, `Pets ${save.pets.length}`, `仲間 ${save.pets.length}`)}</span>
                      <span>{l('道馆徽章', 'Badges', 'バッジ')} {(curMeta.unlockedBadges ?? []).length}/6</span>
                    </div>
                  </div>
                </div>
                <div className="pkb-prof-form">
                  <label>
                    <span>{l('训练家昵称', 'Trainer Name', 'トレーナー名')}</span>
                    <input
                      type="text"
                      maxLength={14}
                      value={displayProf.name}
                      onChange={(e) =>
                        onUpdateSettings({
                          trainerProfile: { ...prof, name: e.target.value },
                        })
                      }
                    />
                  </label>
                  <label>
                    <span>{l('展示称号', 'Display Title', '称号')}</span>
                    <input
                      type="text"
                      maxLength={16}
                      value={displayProf.title}
                      onChange={(e) =>
                        onUpdateSettings({
                          trainerProfile: { ...prof, title: e.target.value },
                        })
                      }
                    />
                  </label>
                  <label>
                    <span>{l('个人展示签名', 'Bio / Motto', 'プロフィール一言')}</span>
                    <input
                      type="text"
                      maxLength={36}
                      value={displayProf.bio}
                      onChange={(e) =>
                        onUpdateSettings({
                          trainerProfile: { ...prof, bio: e.target.value },
                        })
                      }
                    />
                  </label>
                </div>
              </div>
            </div>
          );
        })()}

        {/* NATIVE HANDHELD TOWN MAP / FULL-BLEED REGIONAL TOPOGRAPHIC MAP (Zero top bar, floating drawer!) */}
        {mode === 'map' && (
          <div className="lcd-submenu is-fullbleed-map">
            {worldMapData ? (
              <HandheldWorldMapView
                key={worldMapData.localMap?.key}
                data={worldMapData}
                lang={lang}
                closeLabel={l('返回', 'Back', '戻る')}
                onDismissTo3D={onCloseHandheldTo3D}
                onClose={() => onGoBack()}
              />
            ) : (
              <div className="lcd-news-list scroll-y" style={{ padding: 12 }}>
                <div className="lcd-news-card">
                  <p>{l('进入 3D 冒险原野后即可查看实时地形、湖泊水域与地点坐标！', 'Enter the 3D Wilds to inspect live topography, lakes, and waypoints!', '3D原野に入るとリアルタイム地形・水域・座標を確認できます！')}</p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* GLOBAL POKÉMON CENTER DAILY — VERSIONED NEWSPAPER ARCHIVE LIST -> EDITION FRONT PAGE -> FULL ARTICLE */}
        {mode === 'news' && (() => {
          const rawActiveNews = selectedNewsId
            ? DEFAULT_ANNOUNCEMENTS.find((n) => n.id === selectedNewsId) ?? null
            : null;
          const activeNews = rawActiveNews ? trNewsArticle(lang, rawActiveNews) : null;
          const rawActiveEdition = selectedNewsEditionId
            ? NEWS_EDITIONS.find((ed) => ed.id === selectedNewsEditionId) ?? null
            : rawActiveNews
              ? NEWS_EDITIONS.find((ed) => ed.id === rawActiveNews.editionId) ?? null
              : null;
          const activeEdition = rawActiveEdition ? trNewsEdition(lang, rawActiveEdition) : null;
          const activeEditionIdx = rawActiveEdition
            ? NEWS_EDITIONS.findIndex((ed) => ed.id === rawActiveEdition.id)
            : -1;
          const newerEdition = activeEditionIdx > 0 ? NEWS_EDITIONS[activeEditionIdx - 1] : null;
          const olderEdition =
            activeEditionIdx >= 0 && activeEditionIdx < NEWS_EDITIONS.length - 1
              ? NEWS_EDITIONS[activeEditionIdx + 1]
              : null;

          const activePhotos = activeNews
            ? (activeNews.photos && activeNews.photos.length > 0
                ? activeNews.photos
                : activeNews.photo
                  ? [{ src: activeNews.photo, caption: activeNews.photoCaption ?? activeNews.title }]
                  : [])
            : [];
          const safePhotoIdx = activePhotos.length > 0 ? Math.min(newsPhotoIdx, activePhotos.length - 1) : 0;
          const curPhoto = activePhotos[safePhotoIdx] ?? null;

          const headerTitle = activeNews
            ? activeNews.title
            : activeEdition
              ? l(`第 ${activeEdition.issueNo} 期 · 宝可梦中心日报`, `Issue #${activeEdition.issueNo} · Poké Center Daily`, `第${activeEdition.issueNo}号 · ポケモンセンター日報`)
              : l('全球宝可梦中心新闻', 'Pokémon Center News', 'ポケモンセンター日報');

          return (
            <div className="lcd-submenu">
              <div className="lcd-submenu-head">
                <div className="inline-icon-row">
                  <PixelItemImg src="/sprites/items/poke-radar.png" size={16} />
                  <span className="lcd-submenu-head-title" title={headerTitle}>
                    {headerTitle}
                  </span>
                </div>
                <button
                  type="button"
                  className="lcd-mini-close"
                  onClick={() => {
                    sound.play('cancel');
                    if (activeNews) {
                      setSelectedNewsId(null);
                      setNewsPhotoIdx(0);
                    } else if (activeEdition) {
                      setSelectedNewsEditionId(null);
                    } else {
                      onGoBack();
                    }
                  }}
                >
                  {l('返回', 'Back', '戻る')}
                </button>
              </div>
              {activeNews ? (
                <div className="lcd-news-detail scroll-y">
                  <div className="lcd-news-head">
                    {activeEdition && <span className="news-edition-ver">{l(`第 ${activeEdition.issueNo} 期`, `Issue #${activeEdition.issueNo}`, `第${activeEdition.issueNo}号`)}</span>}
                    <span className="lcd-news-tag">{activeNews.tag}</span>
                    {activeNews.reporter && <span className="lcd-news-reporter">{activeNews.reporter}</span>}
                    <em>{activeNews.date}</em>
                  </div>
                  {curPhoto && (
                    <figure className="lcd-news-photo-frame">
                      <img
                        src={curPhoto.src}
                        alt={curPhoto.caption}
                        className="lcd-news-photo-img"
                        draggable={false}
                      />
                      <span className="lcd-photo-stamp">
                        LIVE · PRESS {activePhotos.length > 1 ? `${safePhotoIdx + 1}/${activePhotos.length}` : ''}
                      </span>
                      <figcaption>📷 {curPhoto.caption}</figcaption>
                    </figure>
                  )}
                  {activePhotos.length > 1 && (
                    <div className="lcd-news-gallery-bar">
                      <div className="lcd-news-gallery-thumbs">
                        {activePhotos.map((ph, idx) => (
                          <button
                            key={ph.src}
                            type="button"
                            className={`lcd-news-thumb-btn ${idx === safePhotoIdx ? 'active' : ''}`}
                            title={l(`查看现场图 ${idx + 1}：${ph.caption}`, `Photo ${idx + 1}: ${ph.caption}`, `現地写真 ${idx + 1}：${ph.caption}`)}
                            onClick={() => {
                              sound.play('cursor');
                              setNewsPhotoIdx(idx);
                            }}
                          >
                            <img src={ph.src} alt={ph.caption} draggable={false} />
                          </button>
                        ))}
                      </div>
                      <div className="lcd-news-nav-btns">
                        <span className="lcd-news-photo-counter">
                          {l('现场图', 'Photo', '写真')} {safePhotoIdx + 1}/{activePhotos.length}
                        </span>
                        <button
                          type="button"
                          className="lcd-news-nav-btn"
                          aria-label={l('上一张现场照片', 'Previous photo', '前の写真')}
                          onClick={() => {
                            sound.play('cursor');
                            setNewsPhotoIdx((prev) => (prev - 1 + activePhotos.length) % activePhotos.length);
                          }}
                        >
                          ‹
                        </button>
                        <button
                          type="button"
                          className="lcd-news-nav-btn"
                          aria-label={l('下一张现场照片', 'Next photo', '次の写真')}
                          onClick={() => {
                            sound.play('cursor');
                            setNewsPhotoIdx((prev) => (prev + 1) % activePhotos.length);
                          }}
                        >
                          ›
                        </button>
                      </div>
                    </div>
                  )}
                  <p className="lcd-news-detail-lead">{activeNews.body}</p>
                  {activeNews.details && activeNews.details.length > 0 && (
                    <ul className="lcd-news-bullets">
                      {activeNews.details.map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : activeEdition ? (
                <div className="kanto-paper scroll-y">
                  {/* Global Pokémon Center Newspaper Masthead (报头) */}
                  <header className="paper-masthead">
                    <div className="paper-masthead-top">
                      <span>{l('全球宝可梦中心联合通讯社', 'GLOBAL POKéMON CENTER WIRE', '世界ポケモンセンター通信社')}</span>
                      <strong>{l('宝 可 梦 中 心 日 报', 'POKéMON CENTER DAILY', 'ポケモンセンター日報')}</strong>
                      <span>POKÉMON CENTER DAILY</span>
                    </div>
                    <div className="paper-masthead-meta">
                      <span>{activeEdition.date} · {l(`第 ${activeEdition.issueNo} 期`, `Issue #${activeEdition.issueNo}`, `第${activeEdition.issueNo}号`)}</span>
                      <span>{activeEdition.subtitle}</span>
                      <span>{l('点击任意报道阅读全文', 'Tap any story to read', '記事タップで全文を読む')}</span>
                    </div>
                  </header>

                  {/* Lead Front-Page Story (头版头条) */}
                  {activeEdition.articles[0] && (() => {
                    const lead = activeEdition.articles[0];
                    const photoCount = lead.photos?.length ?? (lead.photo ? 1 : 0);
                    return (
                      <article
                        className="paper-lead-story"
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          sound.play('cursor');
                          setSelectedNewsId(lead.id);
                          setNewsPhotoIdx(0);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            sound.play('cursor');
                            setSelectedNewsId(lead.id);
                            setNewsPhotoIdx(0);
                          }
                        }}
                      >
                        <div className="paper-kicker-row">
                          <span className="paper-kicker is-red">{l('头版头条', 'LEAD', 'トップ')} · {lead.tag}</span>
                          <span className="paper-byline">{lead.reporter ?? l('宝可梦中心记者', 'Poké Center Press', 'センター記者')}</span>
                          <time>{lead.date}</time>
                        </div>
                        <h3 className="paper-lead-headline">{lead.title}</h3>
                        <div className="paper-lead-grid">
                          {lead.photo && (
                            <figure className="paper-lead-photo">
                              <img src={lead.photo} alt={lead.title} draggable={false} />
                              {photoCount > 1 && <span className="paper-photo-badge">📷 {photoCount}{l('图', '', '枚')}</span>}
                            </figure>
                          )}
                          <div className="paper-lead-copy">
                            <p>{lead.body}</p>
                            <span className="paper-read-more">{l('阅读头版全文 ›', 'Read Full Story ›', '記事を読む ›')}</span>
                          </div>
                        </div>
                      </article>
                    );
                  })()}

                  {/* Asymmetric Broadsheet Editorial Mosaic (本期其余报道) */}
                  {activeEdition.articles.length > 1 && (
                    <div className="paper-bento-grid">
                      {activeEdition.articles.slice(1).map((a) => {
                        const photoCount = a.photos?.length ?? (a.photo ? 1 : 0);
                        const layout = a.layout ?? 'feature_tall';
                        const fullCls = a.fullWidth ? ' is-full-width' : '';
                        const openArticle = () => {
                          sound.play('cursor');
                          setSelectedNewsId(a.id);
                          setNewsPhotoIdx(0);
                        };
                        const onKey = (e: React.KeyboardEvent) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            openArticle();
                          }
                        };

                        if (layout === 'photo_spotlight') {
                          return (
                            <article
                              key={a.id}
                              className={`paper-bento-card is-photo-spotlight${fullCls}`}
                              role="button"
                              tabIndex={0}
                              onClick={openArticle}
                              onKeyDown={onKey}
                            >
                              {a.photo && (
                                <img
                                  className="paper-spotlight-img"
                                  src={a.photo}
                                  alt={a.title}
                                  draggable={false}
                                />
                              )}
                              <span className="paper-spotlight-tag">{a.tag}</span>
                              {photoCount > 1 && (
                                <span className="paper-spotlight-count">📷 {photoCount}{l('图', '', '枚')}</span>
                              )}
                              <div className="paper-spotlight-overlay">
                                <time>{a.date}</time>
                                <h4>{a.title}</h4>
                              </div>
                            </article>
                          );
                        }

                        if (layout === 'wide_horizontal') {
                          return (
                            <article
                              key={a.id}
                              className={`paper-bento-card is-wide-horizontal${fullCls}`}
                              role="button"
                              tabIndex={0}
                              onClick={openArticle}
                              onKeyDown={onKey}
                            >
                              {a.photo && (
                                <figure className="paper-wide-photo">
                                  <img src={a.photo} alt={a.title} draggable={false} />
                                  {photoCount > 1 && <span className="paper-photo-badge">📷 {photoCount}{l('图', '', '枚')}</span>}
                                </figure>
                              )}
                              <div className="paper-wide-body">
                                <div className="paper-col-kicker">
                                  <span className="paper-kicker is-teal">{a.tag}</span>
                                  <time>{a.date}</time>
                                </div>
                                <h4 className="paper-col-headline is-lg">{a.title}</h4>
                                <p className="paper-col-excerpt">{a.body}</p>
                                <div className="paper-col-foot">
                                  <span>{a.reporter?.split('·')[1]?.trim() ?? l('中心专报', 'Special Desk', '特報')}</span>
                                  <em>{l('阅读全文 ›', 'Read ›', '読む ›')}</em>
                                </div>
                              </div>
                            </article>
                          );
                        }

                        if (layout === 'text_wire') {
                          return (
                            <article
                              key={a.id}
                              className={`paper-bento-card is-text-wire${fullCls}`}
                              role="button"
                              tabIndex={0}
                              onClick={openArticle}
                              onKeyDown={onKey}
                            >
                              <div className="paper-col-kicker">
                                <span className="paper-kicker is-amber">⚡ {a.tag}</span>
                                <time>{a.date}</time>
                              </div>
                              <h4 className="paper-wire-headline">{a.title}</h4>
                              <p className="paper-wire-excerpt">{a.body}</p>
                              <div className="paper-col-foot">
                                <span>{photoCount > 0 ? l(`含 ${photoCount} 张现场图`, `${photoCount} photos`, `写真${photoCount}枚`) : l('中心快讯', 'Wire Brief', '速報')}</span>
                                <em>{l('详情 ›', 'More ›', '詳細 ›')}</em>
                              </div>
                            </article>
                          );
                        }

                        if (layout === 'photo_title') {
                          return (
                            <article
                              key={a.id}
                              className={`paper-bento-card is-photo-title${fullCls}`}
                              role="button"
                              tabIndex={0}
                              onClick={openArticle}
                              onKeyDown={onKey}
                            >
                              <div className="paper-col-kicker">
                                <span className="paper-kicker">{a.tag}</span>
                                <time>{a.date}</time>
                              </div>
                              {a.photo && (
                                <figure className="paper-col-photo is-compact">
                                  <img src={a.photo} alt={a.title} draggable={false} />
                                  {photoCount > 1 && <span className="paper-photo-badge">📷 {photoCount}{l('图', '', '枚')}</span>}
                                </figure>
                              )}
                              <h4 className="paper-col-headline">{a.title}</h4>
                            </article>
                          );
                        }

                        if (layout === 'archive_right_thumb') {
                          return (
                            <article
                              key={a.id}
                              className={`paper-bento-card is-archive-right${fullCls}`}
                              role="button"
                              tabIndex={0}
                              onClick={openArticle}
                              onKeyDown={onKey}
                            >
                              <div className="paper-archive-copy">
                                <div className="paper-col-kicker">
                                  <span className="paper-kicker is-purple">{a.tag}</span>
                                  <time>{a.date}</time>
                                </div>
                                <h4 className="paper-col-headline">{a.title}</h4>
                                <p className="paper-col-excerpt is-two-line">{a.body}</p>
                              </div>
                              {a.photo && (
                                <figure className="paper-archive-thumb">
                                  <img src={a.photo} alt={a.title} draggable={false} />
                                  {photoCount > 1 && <span className="paper-photo-badge">📷 {photoCount}</span>}
                                </figure>
                              )}
                            </article>
                          );
                        }

                        return (
                          <article
                            key={a.id}
                            className={`paper-bento-card is-feature-tall${fullCls}`}
                            role="button"
                            tabIndex={0}
                            onClick={openArticle}
                            onKeyDown={onKey}
                          >
                            <div className="paper-col-kicker">
                              <span className="paper-kicker is-red">{a.tag}</span>
                              <time>{a.date}</time>
                            </div>
                            <h4 className="paper-col-headline is-lg">{a.title}</h4>
                            {a.photo && (
                              <figure className="paper-col-photo is-tall">
                                <img src={a.photo} alt={a.title} draggable={false} />
                                {photoCount > 1 && <span className="paper-photo-badge">📷 {photoCount}{l('图', '', '枚')}</span>}
                              </figure>
                            )}
                            <p className="paper-col-excerpt">{a.body}</p>
                            <div className="paper-col-foot">
                              <span>{a.reporter?.split('·')[1]?.trim() ?? l('中心快讯', 'Wire Brief', '速報')}</span>
                              <em>{l('全文 ›', 'Read ›', '全文 ›')}</em>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}

                  {/* Bottom Global Center Weather Strip */}
                  <footer className="paper-brief-strip">
                    <strong>{l('【全球中心气象】', '[WEATHER]', '【気象速報】')}</strong>
                    <span>{activeEdition.weatherBrief}</span>
                  </footer>

                  {/* Prev / Next Issue Switcher */}
                  <div className="paper-edition-pager">
                    <button
                      type="button"
                      className="paper-pager-btn"
                      disabled={!olderEdition}
                      onClick={() => {
                        if (!olderEdition) return;
                        sound.play('cursor');
                        setSelectedNewsEditionId(olderEdition.id);
                      }}
                    >
                      {olderEdition
                        ? l(`‹ 第 ${olderEdition.issueNo} 期`, `‹ Issue #${olderEdition.issueNo}`, `‹ 第${olderEdition.issueNo}号`)
                        : l('‹ 最早期刊', '‹ Oldest', '‹ 最古号')}
                    </button>
                    <span className="paper-pager-mid">
                      {l(`第 ${activeEdition.issueNo} 期 · 共 ${NEWS_EDITIONS.length} 期`, `Issue #${activeEdition.issueNo} · ${NEWS_EDITIONS.length} Total`, `第${activeEdition.issueNo}号・全${NEWS_EDITIONS.length}号`)}
                    </span>
                    <button
                      type="button"
                      className="paper-pager-btn"
                      disabled={!newerEdition}
                      onClick={() => {
                        if (!newerEdition) return;
                        sound.play('cursor');
                        setSelectedNewsEditionId(newerEdition.id);
                      }}
                    >
                      {newerEdition
                        ? l(`第 ${newerEdition.issueNo} 期 ›`, `Issue #${newerEdition.issueNo} ›`, `第${newerEdition.issueNo}号 ›`)
                        : l('已是最新 ›', 'Latest ›', '最新号 ›')}
                    </button>
                  </div>
                </div>
              ) : (
                /* Level 1: Newspaper Archive List (历期宝可梦中心日报列表) */
                <div className="news-archive-wrap scroll-y">
                  <header className="paper-masthead">
                    <div className="paper-masthead-top">
                      <span>{l('全球宝可梦中心联合通讯社', 'GLOBAL POKéMON CENTER WIRE', '世界ポケモンセンター通信社')}</span>
                      <strong>{l('宝 可 梦 中 心 日 报', 'POKéMON CENTER DAILY', 'ポケモンセンター日報')}</strong>
                      <span>POKÉMON CENTER DAILY</span>
                    </div>
                    <div className="paper-masthead-meta">
                      <span>{l(`往期合订 · 共 ${NEWS_EDITIONS.length} 期`, `Archive · ${NEWS_EDITIONS.length} Issues`, `アーカイブ・全${NEWS_EDITIONS.length}号`)}</span>
                      <span>
                        {NEWS_EDITIONS[0] &&
                          l(
                            `最新发行：第 ${NEWS_EDITIONS[0].issueNo} 期 · ${NEWS_EDITIONS[0].date}`,
                            `Latest: Issue #${NEWS_EDITIONS[0].issueNo} · ${trNewsEdition(lang, NEWS_EDITIONS[0]).date}`,
                            `最新号：第${NEWS_EDITIONS[0].issueNo}号・${trNewsEdition(lang, NEWS_EDITIONS[0]).date}`,
                          )}
                      </span>
                      <span>{l('点击任一期号翻阅本期日报', 'Tap any issue to read', '号をタップして閲覧')}</span>
                    </div>
                  </header>

                  <div className="news-archive-list">
                    {NEWS_EDITIONS.map((rawEd) => {
                      const ed = trNewsEdition(lang, rawEd);
                      return (
                        <button
                          key={ed.id}
                          type="button"
                          className={`news-edition-card ${ed.isLatest ? 'is-latest' : ''}`}
                          onClick={() => {
                            sound.play('cursor');
                            setSelectedNewsEditionId(ed.id);
                            setSelectedNewsId(null);
                            setNewsPhotoIdx(0);
                          }}
                        >
                          <div className="news-edition-cover">
                            <img src={ed.coverPhoto} alt={ed.title} draggable={false} />
                            {ed.isLatest && <span className="news-edition-latest-badge">{l('最新', 'NEW', '最新')}</span>}
                          </div>
                          <div className="news-edition-body">
                            <div className="news-edition-meta">
                              <span className="news-edition-ver">{l(`第 ${ed.issueNo} 期`, `Issue #${ed.issueNo}`, `第${ed.issueNo}号`)}</span>
                              <time>{ed.shortDate}</time>
                            </div>
                            <h3 className="news-edition-title">{ed.title}</h3>
                            <p className="news-edition-sub">{ed.subtitle}</p>
                            <div className="news-edition-foot">
                              <span>{l(`收录 ${ed.articles.length} 篇专题报道`, `${ed.articles.length} stories`, `特集 ${ed.articles.length} 本`)}</span>
                              <span>·</span>
                              <span>{ed.articles.map((a) => a.tag).join(' / ')}</span>
                            </div>
                          </div>
                          <span className="news-edition-arrow">{l('翻阅 ›', 'Read ›', '読む ›')}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {/* ADVENTURE GUIDE INSIDE HANDHELD */}
        {mode === 'guide' && (
          <div className="lcd-submenu">
            <div className="lcd-submenu-head">
              <div className="inline-icon-row">
                <PixelItemImg src="/sprites/items/light-ball.png" size={16} />
                <span>{l('3D 冒险操作指南', '3D Field Guide', '3D冒険ガイド')}</span>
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
            <div className="lcd-news-list scroll-y">
              <div className="lcd-news-card">
                <div className="lcd-news-head">
                  <span className="lcd-news-tag">{l('移动与视角', 'Move & Cam', '移動・視点')}</span>
                  <strong>{l('自由探索阶梯原野', 'Explore the 3D Voxel Wilds', '立体原野を自由探索')}</strong>
                </div>
                <p>{l(
                  'WASD / 方向键 / 手柄左摇杆 360° 移动；鼠标拖动或右摇杆旋转视角，滚轮缩放，空格 / 手柄 A 键跳跃跨越崖壁。',
                  'Move 360° with WASD / Arrows / Touch Joystick; drag to orbit camera, scroll to zoom, and press Space / Jump to climb ledges.',
                  'WASD/矢印キー/仮想スティックで360°移動、ドラッグで視点回転、Spaceで段差ジャンプ。',
                )}</p>
              </div>
              <div className="lcd-news-card">
                <div className="lcd-news-head">
                  <span className="lcd-news-tag">{l('战斗与战术', 'Combat', 'バトル戦術')}</span>
                  <strong>{l('4 招式配置 & 近战冲撞', '4-Move Loadouts & Melee Rush', '4技編成＆近接突進')}</strong>
                </div>
                <p>{l(
                  '随从自动施放 4 个自由配置的像素招式，近战体格精灵会主动发起冲撞突袭！点击左侧精灵卡片可随时打开掌机调整招式与携带道具。',
                  'Your squad auto-casts up to 4 custom moves while bruisers dash into melee! Tap any squad card on the left to swap moves or held items.',
                  '味方は最大4つの技を自動発動！左のカードをタップすれば携帯機で技や持ち物をいつでも変更できます。',
                )}</p>
              </div>
              <div className="lcd-news-card">
                <div className="lcd-news-head">
                  <span className="lcd-news-tag">{l('收服与徽章', 'Catch & Gyms', '捕獲・バッジ')}</span>
                  <strong>{l('击晕收服 & 挑战道馆馆主', 'KO Catch & Gym Challenges', '気絶捕獲＆ジム挑戦')}</strong>
                </div>
                <p>{l(
                  '击败精英、异色或区域守护者后可靠近或按投球键触发特写收服！击败野外道馆馆主收集关都 6 大徽章，解锁强力属性加成。',
                  'Defeat wild elites, Shinies, or Guardians and throw a Poké Ball to catch them! Beat roaming Gym Leaders for permanent badge synergies.',
                  '精鋭や色違い・守護者を倒したらボールを投げて捕獲！巡回ジムリーダーに勝利して強力なバッジを集めよう。',
                )}</p>
              </div>
            </div>
          </div>
        )}

        {/* PLAYER FEEDBACK INSIDE HANDHELD */}
        {mode === 'feedback' && (
          <div className="lcd-submenu">
            <div className="lcd-submenu-head">
              <div className="inline-icon-row">
                <PixelItemImg src="/sprites/items/potion.png" size={16} />
                <span>{l('问题反馈与建议箱', 'Feedback & Suggestions', 'ご意見・フィードバック')}</span>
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
            <div className="lcd-news-list scroll-y">
              <div className="lcd-news-card">
                <div className="lcd-news-head">
                  <span className="lcd-news-tag">{l('训练家留言', 'Trainer Note', 'メッセージ')}</span>
                  <strong>{l('欢迎提交宝可梦平衡、美术或新玩法建议', 'Share balance, art, or feature ideas!', 'バランスや新機能のアイデア募集中')}</strong>
                </div>
                <p>{l(
                  '你的每一条建议都会帮助我们把掌上像素宝可梦世界打磨得更生动有趣！',
                  'Every suggestion helps make the POKé POCKET 3D world even more fun!',
                  'あなたのアイデアがポケット世界をさらに面白くします！',
                )}</p>
              </div>
              <textarea
                className="lcd-fb-textarea"
                rows={4}
                placeholder={l('在这里输入你想新增的宝可梦、招式、地区或体验建议...', 'Suggest a Pokémon, move, region, or UX improvement...', '追加してほしいポケモン・技・機能を入力...')}
                value={feedbackText}
                onChange={(e) => {
                  setFeedbackText(e.target.value);
                  setFeedbackSent(false);
                }}
              />
              <button
                type="button"
                className="lcd-inline-cta full"
                disabled={!feedbackText.trim()}
                onClick={() => {
                  sound.play('confirm');
                  setFeedbackSent(true);
                  setFeedbackText('');
                }}
              >
                {feedbackSent
                  ? l('✓ 感谢反馈！已收录至训练家意见箱', '✓ Thanks! Suggestion saved locally.', '✓ ありがとうございます！記録しました。')
                  : l('提交建议', 'Submit Feedback', '送信する')}
              </button>
            </div>
          </div>
        )}

    </>
  );
};
