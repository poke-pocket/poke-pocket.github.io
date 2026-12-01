import { describe, expect, it } from 'vitest';
import {
  tr,
  trBattleBannerMsg,
  trBgmTrackLabel,
  trCombatRoleTag,
  trDifficultyLabel,
  trHeroName,
  trHudBuffLabel,
  trLocationLabel,
  trPhaseLabel,
  trTrainerNameDisplay,
  trTrainerTitleDisplay,
  trTypeLabel,
  trWeatherLabel,
} from './i18n';

describe('i18n helpers', () => {
  it('translates weather, phase, difficulty, and combat role tags cleanly', () => {
    expect(trWeatherLabel('en', 'clear')).toBe('Clear');
    expect(trWeatherLabel('ja', 'rain')).toBe('あめ');
    expect(trPhaseLabel('en', 'night')).toBe('Night');
    expect(trDifficultyLabel('en', 'normal')).toBe('Normal');
    expect(trCombatRoleTag('en', '盾')).toBe('DEF');
    expect(trCombatRoleTag('en', '攻')).toBe('DPS');
  });

  it('translates single and dual Pokemon types without breaking Chinese fallback', () => {
    expect(trTypeLabel('en', '火系')).toBe('Fire');
    expect(trTypeLabel('ja', '火系')).toBe('ほのお');
    expect(trTypeLabel('en', '格斗/钢')).toBe('Fight/Steel');
    expect(trTypeLabel('en', '火/飞行')).toBe('Fire/Flying');
    expect(trTypeLabel('ja', '水/冰')).toBe('みず/こおり');
    expect(trTypeLabel('zh', '格斗/钢')).toBe('格斗/钢');
    expect(trHudBuffLabel('en', '🌈 彩虹誓约场')).toBe('🌈 Rainbow Pledge');
  });

  it('translates heroes, locations, BGM tracks, and default trainer profile labels', () => {
    expect(trHeroName('en', 'red', '赤红')).toBe('Red');
    expect(trHeroName('ja', 'misty', '小霞')).toBe('カスミ');
    expect(trLocationLabel('en', '随机秘境 · 岩石沙漠')).toBe('Wilds · Rocky Desert');
    expect(trLocationLabel('en', '上海市')).toBe('Shanghai');
    expect(trBgmTrackLabel('en', '翠绿原野 · 郊外远征')).toBe('Verdant Wilds');
    expect(trBgmTrackLabel('en', '碧海晴岚 · 环海公路')).toBe('Coastal Highway');
    expect(trBattleBannerMsg('en', '🌈 彩虹誓约场 发动（10秒）！全队伤害 +22%')).toContain('Rainbow Pledge');
    expect(trTrainerNameDisplay('en', '训练家赤红')).toBe('Trainer Red');
    expect(trTrainerNameDisplay('en', 'Ash')).toBe('Ash');
    expect(trTrainerTitleDisplay('en', '关都新锐训练家')).toBe('Kanto Rising Ace');
    expect(tr('en', 'staminaLabel')).toBe('STA');
    expect(tr('en', 'comboStreak')).toBe('KO STREAK');
  });
});
