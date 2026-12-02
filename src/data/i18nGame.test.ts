import { describe, expect, it } from 'vitest';
import {
  trDraftTag,
  trItemLabel,
  trMoveName,
  trMoveTag,
  trSpeciesName,
  trTrainerName,
  trWorldOverlayText,
} from './i18nGame';

describe('i18nGame runtime translators', () => {
  it('translates Pokemon species names from SPECIES_CATALOG automatically', () => {
    expect(trSpeciesName('en', '伊布')).toBe('Eevee');
    expect(trSpeciesName('en', '皮卡丘')).toBe('Pikachu');
    expect(trSpeciesName('en', '皮皮')).toBe('Clefairy');
    expect(trSpeciesName('en', '皮可西')).toBe('Clefable');
    expect(trSpeciesName('zh', '伊布')).toBe('伊布');
  });

  it('translates moves, move tags, and boss title prefixes cleanly', () => {
    expect(trMoveName('en', 'x_scissor', '十字剪')).toBe('X-Scissor');
    expect(trMoveName('en', 'thunderbolt', '十万伏特')).toBe('Thunderbolt');
    expect(trMoveName('zh', 'thunderbolt', '十万伏特')).toBe('十万伏特');
    expect(trMoveTag('en', '落雷')).toBe('Bolt');
    expect(trMoveTag('en', '物理')).toBe('Phys');
    expect(trWorldOverlayText('en', '火山终极Boss·超梦')).toBe('Volcano Apex · Mewtwo');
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

describe('trItemLabel', () => {
  it('derives official English item names from sprite slugs and leaves zh untouched', () => {
    expect(trItemLabel('en', '橙橙果', '/sprites/items/oran-berry.png')).toBe('Oran Berry');
    expect(trItemLabel('en', '安抚铃', '/sprites/items/soothe-bell.png')).toBe('Soothe Bell');
    expect(trItemLabel('en', '精灵球', '/sprites/items/poke-ball.png')).toBe('Poké Ball');
    expect(trItemLabel('en', '王者之证', '/sprites/items/kings-rock.png')).toBe("King's Rock");
    expect(trItemLabel('en', '某道具', undefined, 'life_orb')).toBe('Life Orb');
    expect(trItemLabel('en', '未知')).toBe('未知');
    expect(trItemLabel('zh', '橙橙果', '/sprites/items/oran-berry.png')).toBe('橙橙果');
  });
});
