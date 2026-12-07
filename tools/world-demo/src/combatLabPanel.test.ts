import { describe, expect, it } from 'vitest';
import { DEFAULT_SKILL_EFFECT_INTENSITY_CONFIG_3D } from '../../../src/world3d/worldSkillInteraction3D';
import { DEFAULT_MAX_VFX_ORBS } from '../../../src/world3d/physicalSkillVfx3D';
import { DEFAULT_COMBAT_LAB_SEED } from './combatDestructionShowcase';
import {
  applyCombatLabUrlStateToParams,
  clearCombatLabUrlParams,
  parseCombatLabUrlState,
  type CombatLabUrlState,
} from './combatLabPanel';

describe('Combat Lab panel URL query persistence', () => {
  it('omits all Combat Lab params when state matches defaults', () => {
    const defaults = parseCombatLabUrlState('');
    expect(defaults.skill).toBe('earthquake');
    expect(defaults.filter).toBe('featured');
    expect(defaults.q).toBe('');
    expect(defaults.tab).toBe('skills');
    expect(defaults.aim).toBe(true);
    expect(defaults.collapsed).toBe(false);
    expect(defaults.drawer).toBe(true);
    expect(defaults.biome).toBe('auto');
    expect(defaults.seed).toBeNull();
    expect(defaults.rec).toBe('normal');
    expect(defaults.maxOrbs).toBe(DEFAULT_MAX_VFX_ORBS);
    expect(defaults.effectConfig).toEqual(DEFAULT_SKILL_EFFECT_INTENSITY_CONFIG_3D);

    const params = new URLSearchParams('scene=combat-lab');
    applyCombatLabUrlStateToParams(params, {
      ...defaults,
      seed: { ox: DEFAULT_COMBAT_LAB_SEED.ox, oz: DEFAULT_COMBAT_LAB_SEED.oz },
    });
    expect(params.toString()).toBe('scene=combat-lab');
  });

  it('round-trips every bottom-left deck & intensity drawer parameter cleanly', () => {
    const custom: CombatLabUrlState = {
      skill: 'flamethrower',
      filter: 'fire',
      q: '烈火',
      tab: 'world',
      aim: false,
      collapsed: true,
      drawer: false,
      biome: 'cinnabar_isle',
      seed: { ox: 2040, oz: -1374 },
      rec: 'fast',
      maxOrbs: 420,
      effectConfig: {
        terrainIntensity: 0,
        scaleMultiplier: 1.8,
        particleIntensity: 2.5,
        weatherIntensity: 0.4,
        propDamageMultiplier: 3,
        chargeMultiplier: 2.2,
        entityCountMultiplier: 3.5,
        entityDensityMultiplier: 1.6,
        entitySizeMultiplier: 2.4,
      },
    };

    const params = new URLSearchParams('scene=combat-lab');
    applyCombatLabUrlStateToParams(params, custom);

    expect(params.get('scene')).toBe('combat-lab');
    expect(params.get('skill')).toBe('flamethrower');
    expect(params.get('filter')).toBe('fire');
    expect(params.get('q')).toBe('烈火');
    expect(params.get('tab')).toBe('world');
    expect(params.get('aim')).toBe('0');
    expect(params.get('collapsed')).toBe('1');
    expect(params.get('drawer')).toBe('0');
    expect(params.get('biome')).toBe('cinnabar_isle');
    expect(params.get('seed')).toBe('2040,-1374');
    expect(params.get('rec')).toBe('fast');
    expect(params.get('maxOrbs')).toBe('420');
    expect(params.get('terrain')).toBe('0');
    expect(params.get('scale')).toBe('1.8');
    expect(params.get('particle')).toBe('2.5');
    expect(params.get('weather')).toBe('0.4');
    expect(params.get('prop')).toBe('3');
    expect(params.get('charge')).toBe('2.2');
    expect(params.get('ecount')).toBe('3.5');
    expect(params.get('edensity')).toBe('1.6');
    expect(params.get('esize')).toBe('2.4');

    const restored = parseCombatLabUrlState(params);
    expect(restored).toEqual(custom);

    clearCombatLabUrlParams(params);
    expect(params.toString()).toBe('scene=combat-lab');
  });

  it('safely falls back to defaults for invalid or malformed query values', () => {
    const restored = parseCombatLabUrlState(
      '?scene=combat-lab&skill=not_a_move&filter=invalid&tab=bogus&biome=mars&seed=abc,def&rec=warp&maxOrbs=5&scale=-5&terrain=NaN&ecount=0&edensity=-2&esize=NaN',
    );
    expect(restored.skill).toBe('earthquake');
    expect(restored.filter).toBe('featured');
    expect(restored.tab).toBe('skills');
    expect(restored.biome).toBe('auto');
    expect(restored.seed).toBeNull();
    expect(restored.rec).toBe('normal');
    expect(restored.maxOrbs).toBe(DEFAULT_MAX_VFX_ORBS);
    expect(restored.effectConfig).toEqual(DEFAULT_SKILL_EFFECT_INTENSITY_CONFIG_3D);
  });
});
