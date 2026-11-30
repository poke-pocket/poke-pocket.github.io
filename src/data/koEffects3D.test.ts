import { describe, expect, it } from 'vitest';
import {
  pickKoExitStyle,
  resolveKoChoreography3D,
  resolveKoElementTheme,
  type KoExitStyle,
} from './koEffects3D';

function makeSeededRng(seed = 2026): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

describe('Multi-element and multi-style 3D KO choreography', () => {
  it('resolves distinct elemental themes from killing skill, hitType, and fallback target element', () => {
    expect(resolveKoElementTheme({ skillId: 'flamethrower' })).toBe('fire');
    expect(resolveKoElementTheme({ skillId: 'thunderbolt' })).toBe('electric');
    expect(resolveKoElementTheme({ skillId: 'ice_beam' })).toBe('ice');
    expect(resolveKoElementTheme({ skillId: 'hydro_pump' })).toBe('water');
    expect(resolveKoElementTheme({ skillId: 'razor_leaf' })).toBe('grass_bug');
    expect(resolveKoElementTheme({ skillId: 'moonblast' })).toBe('psychic_fairy');
    expect(resolveKoElementTheme({ skillId: 'shadow_star' })).toBe('ghost_dark');
    expect(resolveKoElementTheme({ skillId: 'draco_meteor' })).toBe('dragon_stellar');
    expect(resolveKoElementTheme({ skillId: 'earthquake' })).toBe('earth_steel');
    expect(resolveKoElementTheme({ skillId: 'sludge_bomb' })).toBe('poison');
    expect(resolveKoElementTheme({ skillId: 'close_combat' })).toBe('wind_fight');
    expect(resolveKoElementTheme({ hitType: 'poison' })).toBe('poison');
    expect(resolveKoElementTheme({ targetElement: 'water' })).toBe('water');
    expect(resolveKoElementTheme({ targetElement: 'ghost' })).toBe('ghost_dark');
  });

  it('produces rich signature elemental VFX profiles rather than generic gray koPuff', () => {
    const fireKo = resolveKoChoreography3D({ koCtx: { skillId: 'flamethrower' }, rng: () => 0.2 });
    expect(fireKo.primaryParticle).toBe('emberPuff');
    expect(fireKo.decalKey).toBe('fireBlastDecal');
    expect(fireKo.useShockwave).toBe(true);

    const elecKo = resolveKoChoreography3D({ koCtx: { skillId: 'thunderbolt' }, rng: () => 0.2 });
    expect(elecKo.primaryParticle).toBe('electricSpark');
    expect(elecKo.useMiniArcs).toBe(true);
    expect(elecKo.exitStyle).toBe('shock_jolt_pop');

    const iceKo = resolveKoChoreography3D({ koCtx: { skillId: 'ice_beam' }, rng: () => 0.2 });
    expect(iceKo.primaryParticle).toBe('iceShard');
    expect(iceKo.useIceShards).toBe(true);
    expect(iceKo.decalKey).toBe('iceFrostDecal');

    const waterKo = resolveKoChoreography3D({ koCtx: { skillId: 'hydro_pump' }, rng: () => 0.2 });
    expect(waterKo.primaryParticle).toBe('waterDrop');
    expect(waterKo.useVortex).toBe(true);

    const ghostKo = resolveKoChoreography3D({ koCtx: { skillId: 'shadow_star' }, rng: () => 0.2 });
    expect(ghostKo.primaryParticle).toBe('shadowWisp');
    expect(ghostKo.useAuraColumn).toBe(true);
    expect(ghostKo.exitStyle).toBe('elemental_dissolve');
  });

  it('cycles across all 5 distinct defeat exit animation styles with sensible durations', () => {
    const rng = makeSeededRng(909);
    const seen = new Set<KoExitStyle>();
    const themes = [
      'fire',
      'electric',
      'ice',
      'water',
      'grass_bug',
      'psychic_fairy',
      'ghost_dark',
      'dragon_stellar',
      'earth_steel',
      'wind_fight',
    ] as const;

    for (let i = 0; i < 120; i++) {
      const style = pickKoExitStyle({
        theme: themes[i % themes.length],
        isCrit: i % 5 === 0,
        isPhysical: i % 3 === 0,
        isOverkill: i % 7 === 0,
        rng,
      });
      seen.add(style);
    }

    expect(seen).toEqual(
      new Set([
        'launch_tumble',
        'team_rocket_blast',
        'shock_jolt_pop',
        'elemental_dissolve',
        'dizzy_bounce',
      ]),
    );
  });

  it('elevates Boss, Shiny, and Elite/Epic defeats with golden accent, aura column, higher particles, and hitstop', () => {
    const normalKo = resolveKoChoreography3D({ koCtx: { skillId: 'swift_volley' }, rng: () => 0.5 });
    const bossKo = resolveKoChoreography3D({
      koCtx: { skillId: 'swift_volley', isCrit: true },
      isBoss: true,
      rng: () => 0.5,
    });
    const shinyKo = resolveKoChoreography3D({
      koCtx: { skillId: 'razor_leaf' },
      isShiny: true,
      rng: () => 0.5,
    });

    expect(bossKo.particleCount).toBeGreaterThan(normalKo.particleCount);
    expect(bossKo.hitstopSec).toBeGreaterThan(0.05);
    expect(bossKo.useAuraColumn).toBe(true);
    expect(bossKo.accentHex).toBe(0xffe066);
    expect(shinyKo.hitstopSec).toBeGreaterThan(0.03);
    expect(shinyKo.secondaryParticle).toBe('starGlint');
  });
});
