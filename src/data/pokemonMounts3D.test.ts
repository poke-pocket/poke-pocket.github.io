import { describe, expect, it } from 'vitest';
import {
  FATIGUED_MOUNT_SPEED_MULT,
  canPokemonFlyMount3D,
  canPokemonJetCruise3D,
  canPokemonLandMount3D,
  canPokemonSurfMount3D,
  computeMaxMountStamina3D,
  evaluateMountRamImpact3D,
  evaluateMountTerrainAffinity3D,
  getMountFatigueSpeedMult3D,
  isPokemonRideableSize3D,
  listRideableMountOptions3D,
  resolveBestMountForDomain3D,
  resolveMountTerrainKind3D,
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
    expect(charizard.mountScale).toBeGreaterThanOrEqual(5.5);
    expect(lapras.mountScale).toBeGreaterThanOrEqual(6.0);
    expect(rapidash.mountScale).toBeGreaterThanOrEqual(4.8);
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

    // Without allowFreeRental and without any large rideable Pokémon, returns null (no fake horse!)
    const noLargeMount = resolveBestMountForDomain3D({
      domain: 'land',
      followers: [{ id: 'f_pika', species: 'pikachu', stage: 'baby', name: '皮卡丘' }],
    });
    expect(noLargeMount).toBeNull();

    // Explicit debug rental still works when authorized
    const rental = resolveBestMountForDomain3D({
      domain: 'land',
      followers: [],
      allowFreeRental: true,
    });
    expect(rental?.isRental).toBe(true);
    expect(rental?.species).toBe('ponyta');
  });

  it('strictly filters out small Pokémon (Pikachu, Eevee, Charmander, Pidgey, Munchlax) and only permits large rideable species', () => {
    expect(isPokemonRideableSize3D('pikachu', 'baby')).toBe(false);
    expect(isPokemonRideableSize3D('pikachu', 'teen')).toBe(false);
    expect(isPokemonRideableSize3D('pikachu', 'adult')).toBe(false);
    expect(isPokemonRideableSize3D('eevee', 'baby')).toBe(false);
    expect(isPokemonRideableSize3D('charmander', 'baby')).toBe(false);
    expect(isPokemonRideableSize3D('munchlax', 'baby')).toBe(false);
    expect(isPokemonRideableSize3D('gastly', 'baby')).toBe(false);
    expect(canPokemonFlyMount3D('pidgey', 'baby')).toBe(false);
    expect(canPokemonSurfMount3D('squirtle', 'baby')).toBe(false);

    // Large / evolved species ARE rideable
    expect(canPokemonLandMount3D('ponyta', 'adult')).toBe(true);
    expect(canPokemonLandMount3D('growlithe', 'adult')).toBe(true);
    expect(canPokemonLandMount3D('munchlax', 'adult')).toBe(true);
    expect(canPokemonLandMount3D('riolu', 'adult')).toBe(true);
    expect(canPokemonSurfMount3D('lapras', 'adult')).toBe(true);
    expect(canPokemonSurfMount3D('squirtle', 'adult')).toBe(true);
    expect(canPokemonFlyMount3D('charmander', 'adult')).toBe(true);
    expect(canPokemonFlyMount3D('pidgey', 'adult')).toBe(true);
    expect(canPokemonFlyMount3D('dratini', 'adult')).toBe(true);

    // Mount picker completely excludes Pikachu & Eevee, returning only large Pokémon
    const picker = listRideableMountOptions3D({
      followers: [
        { id: 'f_1', species: 'pikachu', stage: 'teen', name: '皮卡丘' },
        { id: 'f_2', species: 'eevee', stage: 'baby', name: '伊布' },
        { id: 'f_3', species: 'riolu', stage: 'adult', name: '路卡利欧' },
        { id: 'f_4', species: 'charmander', stage: 'adult', name: '喷火龙' },
      ],
    });
    expect(picker.map((m) => m.species)).toEqual(['riolu', 'charmander']);
    expect(picker.find((m) => m.species === 'riolu')?.maxJumps).toBe(2);
    expect(picker.find((m) => m.species === 'riolu')?.longJumpBoost).toBeGreaterThan(7);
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

    // Ordinary large mounts stay grounded (~0.9..1.1x) while ONLY select elite speedsters & supersonic adult fliers excel
    const normalVenusaur = resolveBestMountForDomain3D({
      domain: 'land',
      followers: [{ id: 'f_venu', species: 'bulbasaur', stage: 'adult', level: 36, nature: 'serious', spdIv: 15 }],
    })!;
    expect(normalVenusaur.speedMult).toBeLessThan(1.2);
    expect(jollyRapidash.speedMult).toBeGreaterThan(normalVenusaur.speedMult + 0.3);
    expect(jollyRapidash.maxJumps).toBe(2);
    expect(jollyRapidash.longJumpBoost).toBeGreaterThan(8);
    expect(canPokemonJetCruise3D('dratini', 'adult')).toBe(true);
    expect(canPokemonJetCruise3D('pidgey', 'adult')).toBe(true);
    expect(canPokemonJetCruise3D('pidgey', 'baby')).toBe(false);
    expect(canPokemonJetCruise3D('zubat', 'adult')).toBe(false);
  });

  it('drains stamina over time while mounted, slows mount on 0 stamina instead of force-dismounting, and supports infiniteStamina lock', () => {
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
    expect(exhausted.isFatigued).toBe(true);

    // Exhausted mount slows down smoothly instead of forcing walk mode
    expect(getMountFatigueSpeedMult3D({ stamina: 0, rideMode: 'dash', isSurfing: false })).toBe(FATIGUED_MOUNT_SPEED_MULT);
    expect(getMountFatigueSpeedMult3D({ stamina: 0, rideMode: 'dash', isSurfing: false, infiniteStamina: true })).toBe(1.0);

    // Infinite stamina debug lock keeps stamina locked at max with zero fatigue
    const locked = stepMountStamina3D({
      stamina: 10, maxStamina: 150, rideMode: 'fly', isSurfing: false,
      isMoving: true, isSprinting: true, altitudeAboveGround: 80, inSafeArea: false, infiniteStamina: true, dt: 1,
    });
    expect(locked.stamina).toBe(150);
    expect(locked.isFatigued).toBe(false);

    const recover = stepMountStamina3D({
      stamina: 40, maxStamina: 100, rideMode: 'walk', isSurfing: false,
      isMoving: false, isSprinting: false, altitudeAboveGround: 0, inSafeArea: true, dt: 1,
    });
    expect(recover.stamina).toBeGreaterThan(60);
  });

  it('applies authentic per-terrain speed bonuses (snow, desert, grassland, road) and amphibious faster-on-sea surges', () => {
    // Terrain classification priority: sky > water > snow > desert > road > mountain > grassland
    expect(resolveMountTerrainKind3D({ isFlying: false, isSurfing: true, biome: 'verdant_forest', isOnRoad: false, isSnowWeather: false, groundElevation: -1 })).toBe('water');
    expect(resolveMountTerrainKind3D({ isFlying: false, isSurfing: false, biome: 'sky_glacier', isOnRoad: false, isSnowWeather: false, groundElevation: 2 })).toBe('snow');
    expect(resolveMountTerrainKind3D({ isFlying: false, isSurfing: false, biome: 'verdant_forest', isOnRoad: false, isSnowWeather: true, groundElevation: 2 })).toBe('snow');
    expect(resolveMountTerrainKind3D({ isFlying: false, isSurfing: false, biome: 'rocky_desert', isOnRoad: false, isSnowWeather: false, groundElevation: 2 })).toBe('desert');
    expect(resolveMountTerrainKind3D({ isFlying: false, isSurfing: false, biome: 'verdant_forest', isOnRoad: true, isSnowWeather: false, groundElevation: 2 })).toBe('road');

    // Amphibious Lapras & Blastoise can ride on BOTH land & sea, and move dramatically faster on water!
    const laprasLand = resolveBestMountForDomain3D({
      domain: 'land',
      followers: [{ id: 'f_lap', species: 'lapras', stage: 'adult', name: '拉普拉斯' }],
    })!;
    expect(laprasLand.isAmphibious).toBe(true);
    expect(laprasLand.favoredTerrainSummary).toContain('水陆两栖');

    const laprasOnSea = evaluateMountTerrainAffinity3D({ species: 'lapras', stage: 'adult', terrain: 'water' });
    const laprasOnLand = evaluateMountTerrainAffinity3D({ species: 'lapras', stage: 'adult', terrain: 'grassland' });
    const laprasOnSnow = evaluateMountTerrainAffinity3D({ species: 'lapras', stage: 'adult', terrain: 'snow' });
    expect(laprasOnSea.mult).toBeGreaterThan(1.3);
    expect(laprasOnSea.mult).toBeGreaterThan(laprasOnLand.mult + 0.4);
    expect(laprasOnSnow.mult).toBeGreaterThan(1.25); // Water/Ice also glides fast on snow!

    const blastoiseSea = evaluateMountTerrainAffinity3D({ species: 'squirtle', stage: 'adult', terrain: 'water' });
    const blastoiseLand = evaluateMountTerrainAffinity3D({ species: 'squirtle', stage: 'adult', terrain: 'grassland' });
    expect(blastoiseSea.mult).toBeGreaterThan(blastoiseLand.mult + 0.2);

    // Snow specialists beat regular plains mounts on snow, while plains runners excel on roads/grassland
    const weavileSnow = evaluateMountTerrainAffinity3D({ species: 'sneasel', stage: 'adult', terrain: 'snow' });
    const venusaurSnow = evaluateMountTerrainAffinity3D({ species: 'bulbasaur', stage: 'adult', terrain: 'snow' });
    const venusaurGrass = evaluateMountTerrainAffinity3D({ species: 'bulbasaur', stage: 'adult', terrain: 'grassland' });
    expect(weavileSnow.mult).toBeGreaterThan(venusaurSnow.mult + 0.2);
    expect(venusaurGrass.mult).toBeGreaterThan(1.2);

    // Ground/Rock titans excel in desert & mountain terrain
    const tyranitarDesert = evaluateMountTerrainAffinity3D({ species: 'larvitar', stage: 'adult', terrain: 'desert' });
    const onixMountain = evaluateMountTerrainAffinity3D({ species: 'onix', stage: 'adult', terrain: 'mountain' });
    expect(tyranitarDesert.mult).toBeGreaterThan(1.2);
    expect(onixMountain.mult).toBeGreaterThan(1.2);
  });
});
