import { describe, expect, it } from 'vitest';
import {
  BATTLE_WEATHER_SKILLS_3D,
  FOLLOWER_AILMENT_META,
  POKEMON_ABILITIES_3D,
  POKEMON_DEATHRATTLES_3D,
  QUICK_BATTLE_ITEMS_3D,
  TRAVEL_MEAL_BUFFS,
  clampStatStage3D,
  formatStatStageBadge3D,
  getStatStageMultiplier3D,
  resolvePokemonAbility3D,
  resolvePokemonDeathrattle3D,
  resolveWeatherSkillForFollower3D,
  resolveWeatherSkillForMove3D,
  rollEnemyInflictedAilment3D,
} from './buffAndStatus3D';
import { DEFAULT_TACTICAL_CONFIG } from './survivorsTactics';

describe('buffAndStatus3D', () => {
  it('computes classic stackable stat stages (-4..+6) cleanly and formats HUD badges', () => {
    expect(clampStatStage3D(9)).toBe(6);
    expect(clampStatStage3D(-9)).toBe(-4);
    expect(getStatStageMultiplier3D(0)).toBe(1);
    expect(getStatStageMultiplier3D(2)).toBeCloseTo(1.3, 2);
    expect(getStatStageMultiplier3D(6)).toBeCloseTo(1.9, 2);
    expect(getStatStageMultiplier3D(-2)).toBeLessThan(0.8);
    expect(formatStatStageBadge3D('⚔️攻', 3)).toBe('⚔️攻+3');
    expect(formatStatStageBadge3D('⚔️攻', -1)).toBe('⚔️攻-1');
  });

  it('inflicts authentic elemental status ailments on followers when rolled', () => {
    expect(Object.keys(FOLLOWER_AILMENT_META)).toEqual(['burn', 'poison', 'paralyze', 'sleep']);
    expect(rollEnemyInflictedAilment3D('fire', () => 0.01)).toBe('burn');
    expect(rollEnemyInflictedAilment3D('poison', () => 0.01)).toBe('poison');
    expect(rollEnemyInflictedAilment3D('electric', () => 0.01)).toBe('paralyze');
    expect(rollEnemyInflictedAilment3D('grass', () => 0.01)).toBe('sleep');
    expect(rollEnemyInflictedAilment3D('fire', () => 0.99)).toBeNull();
    expect(rollEnemyInflictedAilment3D('normal', () => 0.0)).toBeNull();
  });

  it('provides 5-minute travel meal buffs and all 5 expandable quick battle items', () => {
    expect(TRAVEL_MEAL_BUFFS.spicy_curry.durationSec).toBe(300);
    expect(TRAVEL_MEAL_BUFFS.spicy_curry.atkMult).toBeGreaterThan(1.1);
    expect(TRAVEL_MEAL_BUFFS.lucky_dessert.shinyRateMult).toBeGreaterThanOrEqual(2);
    expect(TRAVEL_MEAL_BUFFS.herb_tea.dmgReduction).toBeGreaterThan(0);

    expect(QUICK_BATTLE_ITEMS_3D.map((x) => x.id)).toEqual([
      'super_potion',
      'lum_cure',
      'power_candy',
      'spicy_meal',
      'lucky_meal',
    ]);
    for (const item of QUICK_BATTLE_ITEMS_3D) {
      expect(item.sprite.startsWith('/sprites/items/')).toBe(true);
    }
  });

  it('resolves iconic signature Pokémon abilities and elemental fallbacks cleanly', () => {
    expect(resolvePokemonAbility3D('pikachu').id).toBe('static');
    expect(resolvePokemonAbility3D('charmander').id).toBe('blaze');
    expect(resolvePokemonAbility3D('squirtle').id).toBe('torrent');
    expect(resolvePokemonAbility3D('bulbasaur').id).toBe('overgrow');
    expect(resolvePokemonAbility3D('chansey').id).toBe('healer');
    expect(resolvePokemonAbility3D('munchlax').id).toBe('thick_fat');
    expect(resolvePokemonAbility3D('growlithe').id).toBe('intimidate');
    expect(resolvePokemonAbility3D('mew').id).toBe('magic_guard');
    expect(Object.keys(POKEMON_ABILITIES_3D).length).toBe(10);
  });

  it('includes mercyMode inside TacticalConfig defaults', () => {
    expect(DEFAULT_TACTICAL_CONFIG.mercyMode).toBe(false);
  });

  it('resolves all 4 weather-changing moves and per-species weather affinities', () => {
    expect(Object.keys(BATTLE_WEATHER_SKILLS_3D)).toEqual(['sunny_day', 'rain_dance', 'snowscape', 'sandstorm']);
    expect(resolveWeatherSkillForMove3D('sunny_day')).toBe('sunny_day');
    expect(resolveWeatherSkillForMove3D('rain_dance')).toBe('rain_dance');
    expect(resolveWeatherSkillForMove3D('hail')).toBe('snowscape');
    expect(resolveWeatherSkillForMove3D('snowscape')).toBe('snowscape');
    expect(resolveWeatherSkillForMove3D('sandstorm')).toBe('sandstorm');
    expect(resolveWeatherSkillForMove3D('thunderbolt')).toBeNull();

    expect(resolveWeatherSkillForFollower3D('charmander')?.id).toBe('sunny_day');
    expect(resolveWeatherSkillForFollower3D('squirtle')?.id).toBe('rain_dance');
    expect(resolveWeatherSkillForFollower3D('lapras')?.id).toBe('snowscape');
    expect(resolveWeatherSkillForFollower3D('onix')?.id).toBe('sandstorm');
    expect(resolveWeatherSkillForFollower3D('pikachu', ['rain_dance'])?.id).toBe('rain_dance');
    expect(resolveWeatherSkillForFollower3D('pikachu', ['thunderbolt'])).toBeNull();
  });

  it('resolves 6 distinct Pokémon deathrattle triggers from moves, roles, and species', () => {
    expect(Object.keys(POKEMON_DEATHRATTLES_3D).length).toBe(6);
    expect(resolvePokemonDeathrattle3D('pikachu', 'dps', ['destiny_bond']).id).toBe('destiny_bond');
    expect(resolvePokemonDeathrattle3D('pikachu', 'dps', ['healing_wish']).id).toBe('healing_wish');
    expect(resolvePokemonDeathrattle3D('pikachu', 'dps', ['memento']).id).toBe('memento');
    expect(resolvePokemonDeathrattle3D('chansey', 'support', []).id).toBe('healing_wish');
    expect(resolvePokemonDeathrattle3D('gastly', 'dps', []).id).toBe('destiny_bond');
    expect(resolvePokemonDeathrattle3D('munchlax', 'tank', []).id).toBe('memento');
    expect(resolvePokemonDeathrattle3D('squirtle', 'dps', []).id).toBe('frost_shatter');
    expect(resolvePokemonDeathrattle3D('pidgey', 'dps', []).id).toBe('final_tailwind');
    expect(resolvePokemonDeathrattle3D('charmander', 'dps', []).id).toBe('aftermath');
  });
});
