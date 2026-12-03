import { describe, expect, it } from 'vitest';
import {
  GYM_BADGE_CATALOG,
  HERO_ROSTER,
  LAB_UPGRADES,
  TRAINER_TAG_CATALOG,
  createInitialMetaProgress,
  getDailyResetCountdown,
  getLabUpgradeEffectSummary,
  getWeeklyResetCountdown,
  rerollBountySlot,
  type BountySlot,
} from './metaProgression';
import {
  trBountySlot,
  trCountdown,
  trGymBadgeMeta,
  trHeroMeta,
  trHeroSkillMeta,
  trLabEffectSummary,
  trLabUpgrade,
  trTrainerTagMeta,
} from './i18nMeta';

const CJK = /[\u3400-\u9fff]/;
// Simplified-only Chinese glyphs that must never leak into Japanese copy.
const SIMPLIFIED_ONLY = /[级获击个这们时强访驱满进]/;

function expectEn(s: string) {
  expect(s, s).not.toMatch(CJK);
  expect(s.trim().length).toBeGreaterThan(0);
}
function expectJa(s: string, zh: string) {
  expect(s, s).not.toBe(zh);
  expect(s, s).not.toMatch(SIMPLIFIED_ONLY);
}

function collectBounties(): BountySlot[] {
  const out: BountySlot[] = [];
  const base = createInitialMetaProgress(Date.UTC(2026, 0, 1));
  for (let day = 0; day < 40; day++) {
    const m = createInitialMetaProgress(Date.UTC(2026, 0, 1 + day * 3));
    out.push(...m.dailyBounties, ...m.weeklyBounties);
  }
  for (let i = 0; i < 80; i++) {
    for (const kind of ['daily', 'weekly'] as const) {
      for (let s = 0; s < 3; s++) {
        const next = rerollBountySlot(base, kind, s);
        out.push(...(kind === 'daily' ? next.dailyBounties : next.weeklyBounties));
      }
    }
  }
  return out;
}

describe('i18nMeta: Lab upgrades', () => {
  it('translates every upgrade name / description / per-level / current effect', () => {
    for (const u of LAB_UPGRADES) {
      const en = trLabUpgrade('en', u);
      const ja = trLabUpgrade('ja', u);
      for (const v of Object.values(en)) expectEn(v);
      expectJa(ja.name, u.name);
      expectJa(ja.desc, u.desc);
      expectJa(ja.perLevelLabel, u.perLevelLabel);
      for (const lv of [0, 1, u.maxLevel]) {
        const zh = getLabUpgradeEffectSummary(u.id, lv);
        expectEn(trLabEffectSummary('en', u.id, lv, zh));
        expect(trLabEffectSummary('ja', u.id, lv, zh)).not.toMatch(SIMPLIFIED_ONLY);
        expect(trLabEffectSummary('zh', u.id, lv, zh)).toBe(zh);
      }
    }
  });

  it('keeps zh untouched', () => {
    const u = LAB_UPGRADES[0];
    expect(trLabUpgrade('zh', u)).toEqual({ name: u.name, desc: u.desc, perLevelLabel: u.perLevelLabel });
  });
});

describe('i18nMeta: heroes, tags, badges', () => {
  it('covers heroes and their skills in every tier', () => {
    for (const h of HERO_ROSTER) {
      for (const tier of [0, 1, 2] as const) {
        const fb = { name: h.name, bio: h.bio, evoTitle: h.evolutionTitles[tier] };
        const en = trHeroMeta('en', h.id, tier, fb);
        for (const v of Object.values(en)) expectEn(v);
        const ja = trHeroMeta('ja', h.id, tier, fb);
        expectJa(ja.bio, h.bio);
        expectJa(ja.evoTitle, h.evolutionTitles[tier]);
      }
      for (const sk of h.skills) {
        const en = trHeroSkillMeta('en', sk);
        for (const v of [en.name, en.desc, en.evolvedName, en.evolvedDesc]) expectEn(v);
        const ja = trHeroSkillMeta('ja', sk);
        expectJa(ja.desc, sk.desc);
        expectJa(ja.evolvedDesc, sk.evolvedDesc);
      }
    }
  });

  it('covers trainer tags', () => {
    for (const t of TRAINER_TAG_CATALOG) {
      const en = trTrainerTagMeta('en', t);
      for (const v of [en.name, en.unlockText, en.perkText]) expectEn(v);
      const ja = trTrainerTagMeta('ja', t);
      expectJa(ja.name, t.name);
      expectJa(ja.perkText, t.perkText);
    }
  });

  it('covers gym badges', () => {
    for (const b of GYM_BADGE_CATALOG) {
      const en = trGymBadgeMeta('en', b);
      for (const v of [en.name, en.gymName, en.unlockHint, en.perkText]) expectEn(v);
      const ja = trGymBadgeMeta('ja', b);
      expectJa(ja.name, b.name);
      expectJa(ja.perkText, b.perkText);
    }
  });
});

describe('i18nMeta: bounties & countdown', () => {
  it('translates every bounty template reachable by seeding and rerolls', () => {
    const slots = collectBounties();
    expect(slots.length).toBeGreaterThan(30);
    const titles = new Set<string>();
    for (const b of slots) {
      titles.add(b.title);
      const en = trBountySlot('en', b);
      for (const v of Object.values(en)) expectEn(v);
      const ja = trBountySlot('ja', b);
      expectJa(ja.title, b.title);
      expectJa(ja.desc, b.desc);
      expect(trBountySlot('zh', b).title).toBe(b.title);
    }
    // 9 daily + 6 weekly templates
    expect(titles.size).toBeGreaterThanOrEqual(12);
  });

  it('formats daily and weekly countdowns without CJK', () => {
    const now = Date.UTC(2026, 5, 10, 22, 20);
    const daily = getDailyResetCountdown(now);
    const weekly = getWeeklyResetCountdown(now);
    expect(trCountdown('en', daily)).toMatch(/^\d+h \d+m$/);
    expect(trCountdown('en', weekly)).toMatch(/^\d+d \d+h$/);
    expect(trCountdown('ja', daily)).toMatch(/^\d+時間 \d+分$/);
    expect(trCountdown('ja', weekly)).toMatch(/^\d+日 \d+時間$/);
    expect(trCountdown('zh', daily)).toBe(daily);
  });
});
