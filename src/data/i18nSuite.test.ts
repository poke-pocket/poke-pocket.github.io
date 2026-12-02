import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS } from './achievements';
import { trBattleBannerMsg } from './i18n';
import { trAchievement, trCollectorRank, trDifficultyMeta, trSkinMeta } from './i18nAchievements';
import { trDefaultTrainerProfile, trDiaryText, trSaveSlotLabel } from './i18nHandheld';
import { H, detectBrowserLang, hasHan } from './i18nHub';
import { trGymBadgeMeta, trHeroMeta, trLabUpgrade, trTrainerTagMeta } from './i18nMeta';
import { trNewsArticle, trNewsEdition } from './i18nNews';
import { trSettings } from './i18nSettings';
import { trHotelTier, trWorldCity, trWorldZone } from './i18nWorldMap';
import {
  GYM_BADGE_CATALOG,
  HERO_ROSTER,
  LAB_UPGRADES,
  POKEMON_SKIN_CATALOG,
  TRAINER_TAG_CATALOG,
} from './metaProgression';
import { DEFAULT_ANNOUNCEMENTS, NEWS_EDITIONS } from './newsEditions';
import { DIFFICULTIES } from './survivorsTactics';
import { HOTEL_TIERS, WORLD_CITIES, WORLD_ZONES } from './worldTour';

describe('Complete EN/JA i18n coverage regression guard', () => {
  it('translates all 120 achievements with zero Han characters in EN', () => {
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(120);
    for (const ach of ACHIEVEMENTS) {
      const en = trAchievement('en', ach);
      expect(hasHan(en.title), `ach title ${ach.id}: ${en.title}`).toBe(false);
      expect(hasHan(en.description), `ach desc ${ach.id}: ${en.description}`).toBe(false);
      const ja = trAchievement('ja', ach);
      expect(ja.title.length).toBeGreaterThan(0);
    }
    expect(hasHan(trCollectorRank('en', 85))).toBe(false);
  });

  it('translates all Lab upgrades, heroes, ranks, badges, skins, and difficulties in EN', () => {
    for (const u of LAB_UPGRADES) {
      const en = trLabUpgrade('en', u);
      expect(hasHan(en.name), `lab ${u.id}`).toBe(false);
      expect(hasHan(en.desc), `lab desc ${u.id}`).toBe(false);
    }
    for (const h of HERO_ROSTER) {
      const en = trHeroMeta('en', h.id, 0, { name: h.name, bio: h.bio, evoTitle: h.title });
      expect(hasHan(en.name), `hero ${h.id}`).toBe(false);
      expect(hasHan(en.bio), `hero bio ${h.id}`).toBe(false);
      expect(hasHan(en.evoTitle), `hero evo ${h.id}`).toBe(false);
    }
    for (const t of TRAINER_TAG_CATALOG) {
      const en = trTrainerTagMeta('en', t);
      expect(hasHan(en.name), `tag ${t.id}`).toBe(false);
      expect(hasHan(en.perkText), `tag perk ${t.id}`).toBe(false);
    }
    for (const b of GYM_BADGE_CATALOG) {
      const en = trGymBadgeMeta('en', b);
      expect(hasHan(en.name), `badge ${b.id}`).toBe(false);
      expect(hasHan(en.gymName), `badge gym ${b.id}`).toBe(false);
    }
    for (const sk of POKEMON_SKIN_CATALOG) {
      const en = trSkinMeta('en', sk);
      expect(hasHan(en.name), `skin ${sk.id}`).toBe(false);
    }
    for (const d of DIFFICULTIES) {
      const en = trDifficultyMeta('en', d);
      expect(hasHan(en.label), `diff ${d.id}`).toBe(false);
      expect(hasHan(en.desc), `diff desc ${d.id}`).toBe(false);
      expect(hasHan(en.badgeText), `diff badge ${d.id}`).toBe(false);
    }
  });

  it('translates all News editions and articles (including tags) with zero Han in EN', () => {
    for (const ed of NEWS_EDITIONS) {
      const en = trNewsEdition('en', ed);
      expect(hasHan(en.title), `edition ${ed.id}`).toBe(false);
      expect(hasHan(en.subtitle), `edition sub ${ed.id}`).toBe(false);
    }
    for (const art of DEFAULT_ANNOUNCEMENTS) {
      const en = trNewsArticle('en', art);
      expect(hasHan(en.tag), `news tag ${art.id}: ${en.tag}`).toBe(false);
      expect(hasHan(en.title), `news title ${art.id}: ${en.title}`).toBe(false);
      expect(hasHan(en.body), `news body ${art.id}: ${en.body}`).toBe(false);
    }
  });

  it('translates all 14 World Tour cities, 18 zones, and 3 hotel tiers with zero Han in EN', () => {
    for (const city of WORLD_CITIES) {
      const en = trWorldCity('en', city);
      expect(hasHan(en.name), `city ${city.id}`).toBe(false);
      expect(hasHan(en.gymName), `gym ${city.id}`).toBe(false);
      expect(hasHan(en.description), `desc ${city.id}`).toBe(false);
      expect(hasHan(en.hotelNames.grand), `hotel ${city.id}`).toBe(false);
    }
    for (const zone of WORLD_ZONES) {
      const en = trWorldZone('en', zone);
      expect(hasHan(en.name), `zone ${zone.id}`).toBe(false);
      expect(hasHan(en.teaserText), `zone teaser ${zone.id}`).toBe(false);
      if (en.anomaly) {
        expect(hasHan(en.anomaly.title), `zone anom ${zone.id}`).toBe(false);
        expect(hasHan(en.anomaly.travelBlockReason), `zone reason ${zone.id}`).toBe(false);
      }
    }
    for (const tier of HOTEL_TIERS) {
      const en = trHotelTier('en', tier);
      expect(hasHan(en.name)).toBe(false);
      expect(hasHan(en.perkLabel)).toBe(false);
    }
  });

  it('translates settings, diary entries, save slots, hub modals, banners, and detects browser language', () => {
    expect(trSettings('en', '总音量')).toBe('Master Volume');
    expect(hasHan(trSettings('en', '3D 镜头视角模式'))).toBe(false);
    expect(trSaveSlotLabel('en', '卡带存档 01')).toBe('Cartridge 01');
    expect(trSaveSlotLabel('ja', '卡带存档 01')).toBe('カートリッジ 01');
    expect(trDefaultTrainerProfile('en', { name: '训练家赤红', title: '关都新锐训练家', bio: '带上伙伴，在阶梯原野开启像素冒险！' }).name).toBe('Trainer Red');
    expect(hasHan(trDiaryText('en', '解锁成就「真新镇启程」! 获得 +30 金币'))).toBe(false);
    expect(hasHan(trDiaryText('en', '幸存者秘境结算：存活 13秒，击败 5 只野生宝可梦，获 +12 金币 / +22 EXP！'))).toBe(false);
    expect(H('en', '超级伤药')).toBe('Super Potion');
    expect(H('en', '击{n}', { n: 4 })).toBe('KO 4');
    expect(hasHan(trBattleBannerMsg('en', '精灵球盒已满！已自动转入寄存箱'))).toBe(false);
    expect(detectBrowserLang({ languages: ['en-US'] })).toBe('en');
    expect(detectBrowserLang({ languages: ['ja-JP'] })).toBe('ja');
    expect(detectBrowserLang({ languages: ['zh-CN'] })).toBe('zh');
  });
});
