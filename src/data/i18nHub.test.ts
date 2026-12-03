import { describe, expect, it } from 'vitest';
import { H, HUB_DICT, detectBrowserLang, fillHubParams, hasHan, hasSimplifiedChinese, trGuardianName, trHudFloatText } from './i18nHub';
import { MAP_REGIONS } from './survivorsTactics';

describe('i18nHub', () => {
  it('keeps zh output identical and fills params', () => {
    expect(H('zh', '{n} 金币', { n: 15 })).toBe('15 金币');
    expect(fillHubParams('a {x} b {y}', { x: 1 })).toBe('a 1 b {y}');
  });

  it('every EN entry is Han-free and every JA entry is non-empty', () => {
    for (const [zh, v] of Object.entries(HUB_DICT)) {
      expect(hasHan(v.en), `en for "${zh}"`).toBe(false);
      expect(v.ja.length, `ja for "${zh}"`).toBeGreaterThan(0);
      const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');
      expect(placeholders(v.en), `en placeholders for "${zh}"`).toBe(placeholders(zh));
      expect(placeholders(v.ja), `ja placeholders for "${zh}"`).toBe(placeholders(zh));
    }
  });

  it('detects the browser language only from navigator-like input', () => {
    expect(detectBrowserLang({ language: 'zh-CN', languages: ['zh-CN', 'zh'] })).toBe('zh');
    expect(detectBrowserLang({ language: 'zh-TW' })).toBe('zh');
    expect(detectBrowserLang({ language: 'ja-JP', languages: ['ja-JP'] })).toBe('ja');
    expect(detectBrowserLang({ language: 'en-US', languages: ['en-US'] })).toBe('en');
    expect(detectBrowserLang({ language: 'fr-FR' })).toBe('en');
    expect(detectBrowserLang({})).toBe('en');
  });

  it('translates every region guardian name without leaving Han in EN', () => {
    for (const r of MAP_REGIONS) {
      expect(hasHan(trGuardianName('en', r.bossName)), r.bossName).toBe(false);
    }
    expect(trGuardianName('en', '沙丘守护者·喷火龙')).toBe('Dune Guardian · Charizard');
    expect(trGuardianName('zh', '沙丘守护者·喷火龙')).toBe('沙丘守护者·喷火龙');
  });

  it('translates deathrattle floating callouts', () => {
    expect(trHudFloatText('en', '💥 亡语·终焉引爆!')).toBe('💥 Deathrattle · Final Blast!');
    expect(trHudFloatText('ja', '💀 亡语·同命诅咒!')).toBe('💀 ラストワード · 道連れの呪い!');
    expect(hasSimplifiedChinese(trHudFloatText('ja', '✦ 皮卡皮卡必杀击!'))).toBe(false);
    expect(trHudFloatText('zh', '💥 亡语·终焉引爆!')).toBe('💥 亡语·终焉引爆!');
  });
});
