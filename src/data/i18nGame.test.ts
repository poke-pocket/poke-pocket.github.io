import { describe, expect, it } from 'vitest';
import { trDraftTag, trSpeciesName, trTrainerName, trWorldOverlayText } from './i18nGame';

describe('i18nGame runtime translators', () => {
  it('translates Pokemon species names from SPECIES_CATALOG automatically', () => {
    expect(trSpeciesName('en', '伊布')).toBe('Eevee');
    expect(trSpeciesName('en', '皮卡丘')).toBe('Pikachu');
    expect(trSpeciesName('en', '皮可西')).toBe('Clefairy');
    expect(trSpeciesName('zh', '伊布')).toBe('伊布');
  });

  it('translates trainers, off-screen edge pills, and combat callouts', () => {
    expect(trTrainerName('en', '登山男')).toBe('Hiker');
    expect(trTrainerName('en', '野餐少女')).toBe('Picnicker');
    expect(trWorldOverlayText('en', '温和·伊布')).toBe('Gentle · Eevee');
    expect(trWorldOverlayText('en', '登山男')).toBe('Hiker');
    expect(trWorldOverlayText('en', '🌿 温和·伊布 [E交互]')).toBe('🌿 Gentle · Eevee [E] Talk');
    expect(trWorldOverlayText('en', '重击')).toBe('CRIT!');
    expect(trWorldOverlayText('en', '蹭蹭你~')).toBe('Nuzzle~');
    expect(trWorldOverlayText('en', '✦ 大字爆炎!')).toBe('✦ Fire Blast!');
    expect(trWorldOverlayText('en', '🍄 催眠孢子菇 [打爆引爆]')).toBe('🍄 Sleep Spore [Detonate]');
    expect(trWorldOverlayText('en', '守护者 妙蛙种子')).toBe('Guardian Bulbasaur');
    expect(trDraftTag('en', '领悟新招')).toBe('New Move');
    expect(trDraftTag('en', '新招式 2/4')).toBe('NEW 2/4');
  });
});
