import { describe, expect, it } from 'vitest';
import type { SpeciesId } from '../types/pet';
import { resolveSpecialPokemonVfx3D } from './specialPokemonVfx3D';

describe('Special Pokémon 3D particle VFX profiles (specialPokemonVfx3D)', () => {
  it('returns null for ordinary normal-quality wild Pokémon to keep the 3D scene uncluttered', () => {
    expect(resolveSpecialPokemonVfx3D({ species: 'pidgey', quality: 'normal' })).toBeNull();
    expect(resolveSpecialPokemonVfx3D({ species: 'rattata', quality: 'uncommon' })).toBeNull();
  });

  it('assigns distinctive particle signatures to Shiny, Ultra Beast, Paradox, Legendary, Skin, Boss, Epic & Elite Pokémon', () => {
    const shiny = resolveSpecialPokemonVfx3D({ species: 'pikachu', isShiny: true });
    expect(shiny?.kind).toBe('shiny');
    expect(shiny?.primaryParticle).toBe('starGlint');
    expect(shiny?.secondaryParticle).toBe('electricSpark');
    expect(shiny?.entryBurst).toBe(true);

    const ub = resolveSpecialPokemonVfx3D({ species: 'kartana' as SpeciesId });
    expect(ub?.kind).toBe('ultra_beast');
    expect(ub?.primaryParticle).toBe('shadowWisp');
    expect(ub?.entryColumn).toBe(true);

    const futurePx = resolveSpecialPokemonVfx3D({ species: 'ironvaliant' as SpeciesId });
    expect(futurePx?.kind).toBe('paradox_future');
    expect(futurePx?.primaryParticle).toBe('electricSpark');
    expect(futurePx?.secondaryParticle).toBe('iceShard');

    const pastPx = resolveSpecialPokemonVfx3D({ species: 'screamtail' as SpeciesId });
    expect(pastPx?.kind).toBe('paradox_past');
    expect(pastPx?.primaryParticle).toBe('emberPuff');

    const legend = resolveSpecialPokemonVfx3D({ species: 'arceus' as SpeciesId });
    expect(legend?.kind).toBe('legendary');
    expect(legend?.primaryParticle).toBe('starGlint');
    expect(legend?.entryColumn).toBe(true);

    const skin = resolveSpecialPokemonVfx3D({ species: 'pikachu', skinId: 'ice_glaze' });
    expect(skin?.kind).toBe('regional_skin');
    expect(skin?.primaryParticle).toBe('iceShard');

    const bossP1 = resolveSpecialPokemonVfx3D({ species: 'charmander', isBoss: true, bossPhase2: false });
    const bossP2 = resolveSpecialPokemonVfx3D({ species: 'charmander', isBoss: true, bossPhase2: true });
    expect(bossP1?.kind).toBe('boss');
    expect(bossP1?.primaryParticle).toBe('emberPuff');
    expect(bossP2!.intervalSec).toBeLessThan(bossP1!.intervalSec);

    const epic = resolveSpecialPokemonVfx3D({ species: 'squirtle', quality: 'epic' });
    expect(epic?.kind).toBe('epic');
    expect(epic?.primaryParticle).toBe('waterDrop');
    expect(epic?.secondaryParticle).toBe('starGlint');

    const elite = resolveSpecialPokemonVfx3D({ species: 'bulbasaur', quality: 'elite' });
    expect(elite?.kind).toBe('elite');
    expect(elite?.primaryParticle).toBe('leafPetal');
  });
});
