import { describe, expect, it } from 'vitest';
import {
  canPokemonJetCruise3D,
  computeMaxMountStamina3D,
  evaluateMountRamImpact3D,
  resolveBestMountForDomain3D,
  resolveMountVisualAndTrait3D,
  stepMountStamina3D,
} from './pokemonMounts3D';
import { LAB_UPGRADES } from './metaProgression';

describe('pokemonMounts3D', () => {
  it('assigns iconic mount traits, saddle poses, and trail VFX across land, water, and sky', () => {
    const rapidash = resolveMountVisualAndTrait3D('ponyta', 'adult', 'land');
    expect(rapidash.trait).toBe('blaze_gallop');
    expect(rapidash.trailKind).toBe('flame');
    expect(rapidash.speedMult).toBeGreaterThan(1.12);

    const snorlax = resolveMountVisualAndTrait3D('munchlax', 'adult', 'land');
    expect(snorlax.trait).toBe('heavy_ram');
    expect(snorlax.pose).toBe('belly_cling');
    expect(snorlax.ramPower).toBeGreaterThan(2.0);

    const onix = resolveMountVisualAndTrait3D('onix', 'adult', 'land');
    expect(onix.pose).toBe('head_crest');
    expect(onix.riderOffsetY).toBeGreaterThan(1.4);

    const lapras = resolveMountVisualAndTrait3D('lapras', 'adult', 'water');
    expect(lapras.trait).toBe('tidal_surf');
    expect(lapras.pose).toBe('surf_shell');

    const charizard = resolveMountVisualAndTrait3D('charmander', 'adult', 'sky');
    expect(charizard.trait).toBe('sky_soar');
    expect(charizard.trailKind).toBe('flame');
  });

  it('prefers active squad followers (binding sourceFollowerId to prevent twins) and falls back cleanly', () => {
    const landMount = resolveBestMountForDomain3D({
      domain: 'land',
      followers: [
        { id: 'f_1', species: 'pikachu', stage: 'teen', name: '皮卡丘' },
        { id: 'f_2', species: 'growlithe', stage: 'adult', name: '风速狗' },
      ],
    });
    expect(landMount?.species).toBe('growlithe');
    expect(landMount?.sourceFollowerId).toBe('f_2');
    expect(landMount?.isRental).toBe(false);

    const waterMount = resolveBestMountForDomain3D({
      domain: 'water',
      followers: [{ id: 'f_1', species: 'pikachu', stage: 'adult' }],
      ownedPets: [
        { id: 'box_lapras', species: 'lapras', stage: 'adult', name: '拉普拉斯', level: 28 } as never,
      ],
    });
    expect(waterMount?.species).toBe('lapras');
    expect(waterMount?.sourceFollowerId).toBeUndefined();

    // Rental fallback for land when no eligible follower/pet exists
    const rental = resolveBestMountForDomain3D({
      domain: 'land',
      followers: [],
    });
    expect(rental?.isRental).toBe(true);
    expect(rental?.species).toBe('ponyta');
  });

  it('triggers bulldozer ram hits on regular wild Pokémon at high gallop speed but never on Boss/Trainers', () => {
    const snorlax = resolveBestMountForDomain3D({
      domain: 'land',
      followers: [{ id: 'f_snor', species: 'munchlax', stage: 'adult', name: '卡比兽' }],
    })!;
    const hit = evaluateMountRamImpact3D({
      mount: snorlax,
      moveSpeed: 32,
      baseAtk: 40,
      isTargetBoss: false,
      isTargetTrainer: false,
    });
    expect(hit.canRam).toBe(true);
    expect(hit.dmg).toBeGreaterThan(70);
    expect(hit.knockback).toBeGreaterThan(12);
    expect(hit.stunSec).toBeGreaterThanOrEqual(1.5);

    const bossNoRam = evaluateMountRamImpact3D({
      mount: snorlax,
      moveSpeed: 32,
      baseAtk: 40,
      isTargetBoss: true,
      isTargetTrainer: false,
    });
    expect(bossNoRam.canRam).toBe(false);
  });

  it('scales individual mount speed & ram cleanly by species build, growth stage, nature, level, and speed IV', () => {
    const jollyRapidash = resolveBestMountForDomain3D({
      domain: 'land',
      followers: [{ id: 'f_1', species: 'ponyta', stage: 'adult', level: 30, nature: 'jolly', spdIv: 31 }],
    })!;
    const relaxedSnorlax = resolveBestMountForDomain3D({
      domain: 'land',
      followers: [{ id: 'f_2', species: 'munchlax', stage: 'adult', level: 30, nature: 'relaxed', spdIv: 10 }],
    })!;
    const babyPonyta = resolveBestMountForDomain3D({
      domain: 'land',
      followers: [{ id: 'f_3', species: 'ponyta', stage: 'baby', level: 5, nature: 'jolly', spdIv: 15 }],
    })!;
    const adamantSnorlax = resolveBestMountForDomain3D({
      domain: 'land',
      followers: [{ id: 'f_4', species: 'munchlax', stage: 'adult', level: 30, nature: 'adamant', spdIv: 10 }],
    })!;

    // Speed hierarchy: adult Jolly max-IV Rapidash >> baby Ponyta > relaxed Snorlax
    expect(jollyRapidash.speedMult).toBeGreaterThan(babyPonyta.speedMult);
    expect(babyPonyta.speedMult).toBeGreaterThan(relaxedSnorlax.speedMult);
    expect(jollyRapidash.speedSummary).toContain('爽朗');
    expect(jollyRapidash.speedSummary).toContain('速');
    // Adamant boosts ram power above Relaxed on the same species
    expect(adamantSnorlax.ramPower).toBeGreaterThan(relaxedSnorlax.ramPower);

    // Ordinary mounts stay grounded (~0.9..1.1x) while ONLY select elite speedsters & supersonic adult fliers excel
    const normalPikachu = resolveBestMountForDomain3D({
      domain: 'land',
      followers: [{ id: 'f_pika', species: 'pikachu', stage: 'teen', level: 10, nature: 'serious', spdIv: 15 }],
    })!;
    expect(normalPikachu.speedMult).toBeLessThan(1.15);
    expect(jollyRapidash.speedMult).toBeGreaterThan(normalPikachu.speedMult + 0.3);
    expect(canPokemonJetCruise3D('dratini', 'adult')).toBe(true);
    expect(canPokemonJetCruise3D('pidgey', 'adult')).toBe(true);
    expect(canPokemonJetCruise3D('pidgey', 'baby')).toBe(false);
    expect(canPokemonJetCruise3D('zubat', 'adult')).toBe(false);
  });

  it('drains stamina over time while mounted, faster when moving, faster at higher flight altitude, and scales cap via Lab upgrade', () => {
    expect(LAB_UPGRADES.some((u) => u.id === 'stamina_max')).toBe(true);
    expect(computeMaxMountStamina3D(0)).toBe(100);
    expect(computeMaxMountStamina3D(100)).toBe(200);

    const idleMount = stepMountStamina3D({
      stamina: 100, maxStamina: 100, rideMode: 'dash', isSurfing: false,
      isMoving: false, isSprinting: false, altitudeAboveGround: 0, inSafeArea: false, dt: 1,
    });
    const moveMount = stepMountStamina3D({
      stamina: 100, maxStamina: 100, rideMode: 'dash', isSurfing: false,
      isMoving: true, isSprinting: false, altitudeAboveGround: 0, inSafeArea: false, dt: 1,
    });
    expect(idleMount.drainPerSec).toBeGreaterThan(0);
    expect(moveMount.drainPerSec).toBeGreaterThan(idleMount.drainPerSec * 2);

    const lowFly = stepMountStamina3D({
      stamina: 100, maxStamina: 100, rideMode: 'fly', isSurfing: false,
      isMoving: true, isSprinting: false, altitudeAboveGround: 5, inSafeArea: false, dt: 1,
    });
    const highFly = stepMountStamina3D({
      stamina: 100, maxStamina: 100, rideMode: 'fly', isSurfing: false,
      isMoving: true, isSprinting: false, altitudeAboveGround: 50, inSafeArea: false, dt: 1,
    });
    expect(highFly.drainPerSec).toBeGreaterThan(lowFly.drainPerSec + 6);

    const exhausted = stepMountStamina3D({
      stamina: 2, maxStamina: 100, rideMode: 'fly', isSurfing: false,
      isMoving: true, isSprinting: false, altitudeAboveGround: 20, inSafeArea: false, dt: 1,
    });
    expect(exhausted.stamina).toBe(0);
    expect(exhausted.exhaustedNow).toBe(true);

    const recover = stepMountStamina3D({
      stamina: 40, maxStamina: 100, rideMode: 'walk', isSurfing: false,
      isMoving: false, isSprinting: false, altitudeAboveGround: 0, inSafeArea: true, dt: 1,
    });
    expect(recover.stamina).toBeGreaterThan(60);
  });
});
