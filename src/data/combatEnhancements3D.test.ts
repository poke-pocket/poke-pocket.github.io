import { describe, expect, it } from 'vitest';
import { SPECIES_CATALOG } from './catalog';
import {
  PLEDGE_FIELD_META,
  RESCUE_EVENT_SPECIES_POOL,
  TACTICAL_HAZARD_META,
  applyShieldShred3D,
  computeMercyClampedDamage3D,
  computeTerrainCombatBonus3D,
  evaluateElementalReaction3D,
  evaluatePledgeCombo3D,
  formatWeakTypesBadge3D,
  initEnemyShield3D,
  pickRescueTargetSpecies3D,
} from './combatEnhancements3D';
import { isCombatTargetableEnemy3D, type Enemy3D } from '../components/arena3d/arenaTypesAndProps';
import { buildInteractActionsForTarget } from '../components/arena3d/ArenaTownSocialAndBusOverlay';

describe('combatEnhancements3D', () => {
  it('triggers all 3 elemental reactions (Electro-Charged, Shatter Crit, Wildfire Burst)', () => {
    // 1. Water prime + Electric hit -> Electro-Charged
    const waterPrime = evaluateElementalReaction3D(undefined, 'water');
    expect(waterPrime.reaction).toBeNull();
    expect(waterPrime.nextPrime?.element).toBe('water');

    const electro = evaluateElementalReaction3D(waterPrime.nextPrime, 'electric');
    expect(electro.reaction?.kind).toBe('electro_charged');
    expect(electro.nextPrime).toBeUndefined();

    // 2. Ice/slow + Fighting hit -> Shatter Crit
    const shatter = evaluateElementalReaction3D(undefined, 'fighting', true);
    expect(shatter.reaction?.kind).toBe('shatter_crit');
    expect(shatter.reaction?.vulnerableSec).toBeGreaterThan(0);

    // 3. Grass/Poison prime + Fire hit -> Wildfire Burst
    const grassPrime = evaluateElementalReaction3D(undefined, 'grass');
    const wildfire = evaluateElementalReaction3D(grassPrime.nextPrime, 'fire');
    expect(wildfire.reaction?.kind).toBe('wildfire_burst');
    expect(wildfire.reaction?.aoeRadius).toBeGreaterThan(4);
  });

  it('triggers all 3 dual-Pokémon Pledge field combos only for distinct followers within 4.5s', () => {
    expect(
      evaluatePledgeCombo3D({ followerId: 'f1', type: 'water', atSec: 10 }, 'f2', 'fire', 12),
    ).toBe('rainbow_pledge');
    expect(
      evaluatePledgeCombo3D({ followerId: 'f1', type: 'fire', atSec: 10 }, 'f2', 'grass', 13),
    ).toBe('fire_sea_pledge');
    expect(
      evaluatePledgeCombo3D({ followerId: 'f1', type: 'grass', atSec: 10 }, 'f2', 'water', 14),
    ).toBe('swamp_pledge');
    // Same follower or expired window -> no pledge combo
    expect(
      evaluatePledgeCombo3D({ followerId: 'f1', type: 'water', atSec: 10 }, 'f1', 'fire', 11),
    ).toBeNull();
    expect(
      evaluatePledgeCombo3D({ followerId: 'f1', type: 'water', atSec: 10 }, 'f2', 'fire', 16),
    ).toBeNull();
    expect(Object.keys(PLEDGE_FIELD_META)).toEqual(['rainbow_pledge', 'fire_sea_pledge', 'swamp_pledge']);
  });

  it('computes authentic weakness shields and triggers BREAK faster on weakness & telegraph interrupts', () => {
    const bossShield = initEnemyShield3D('charmander', 'boss');
    expect(bossShield.shieldMax).toBe(6);
    expect(bossShield.weakTypes).toContain('water');
    expect(formatWeakTypesBadge3D(bossShield.weakTypes)).toContain('水');

    // Non-weakness hit barely chips shield
    const chip = applyShieldShred3D({
      shieldHp: 6,
      weakTypes: bossShield.weakTypes,
      incomingType: 'normal',
    });
    expect(chip.broken).toBe(false);
    expect(chip.nextShieldHp).toBeGreaterThan(5);

    // Weakness + telegraph interrupt shreds 3 pips at once -> breaks remaining 2.5 HP!
    const brk = applyShieldShred3D({
      shieldHp: 2.5,
      weakTypes: bossShield.weakTypes,
      incomingType: 'water',
      isTelegraphInterrupt: true,
    });
    expect(brk.broken).toBe(true);
    expect(brk.wasWeakness).toBe(true);
    expect(brk.wasInterrupt).toBe(true);
    expect(brk.nextShieldHp).toBe(0);
  });

  it('applies high-ground elevation, aerial dive, and rain/water combat bonuses', () => {
    const highGround = computeTerrainCombatBonus3D({
      attackerY: 5.0,
      targetY: 2.0,
      skillType: 'rock',
      isRainOrNearWater: false,
    });
    expect(highGround.dmgMult).toBeCloseTo(1.15, 2);
    expect(highGround.critBonus).toBeCloseTo(0.12, 2);

    const rainWater = computeTerrainCombatBonus3D({
      attackerY: 1.0,
      targetY: 1.0,
      skillType: 'water',
      isRainOrNearWater: true,
    });
    expect(rainWater.dmgMult).toBeCloseTo(1.15, 2);
  });

  it('clamps lethal damage to 1 HP on catchable wild Pokémon when Mercy Mode is active, without protecting Bosses/Trainer Pets', () => {
    const clamped = computeMercyClampedDamage3D({
      mercyMode: true,
      currentHp: 25,
      incomingDmg: 80,
    });
    expect(clamped.clampedToOne).toBe(true);
    expect(clamped.dmg).toBe(24); // leaves exactly 1 HP!

    const alreadyOne = computeMercyClampedDamage3D({
      mercyMode: true,
      currentHp: 1,
      incomingDmg: 50,
    });
    expect(alreadyOne.dmg).toBe(0);

    // Boss & Trainer Pets still take full lethal damage even in Mercy Mode
    const bossHit = computeMercyClampedDamage3D({
      mercyMode: true,
      currentHp: 25,
      incomingDmg: 80,
      isBoss: true,
    });
    expect(bossHit.clampedToOne).toBe(false);
    expect(bossHit.dmg).toBe(80);
  });

  it('validates tactical hazards, rescue species pool, rescue target protection, and Tab+E rescued menu', () => {
    expect(Object.keys(TACTICAL_HAZARD_META)).toEqual(['thunder_crystal', 'blazing_resin', 'sleep_spore']);
    for (const sp of RESCUE_EVENT_SPECIES_POOL) {
      expect(SPECIES_CATALOG[sp], `Invalid rescue species ${sp}`).toBeDefined();
    }
    expect(SPECIES_CATALOG[pickRescueTargetSpecies3D(() => 0.42)]).toBeDefined();

    const rescueTarget = {
      id: 99,
      hp: 100,
      maxHp: 100,
      isTrainer: false,
      isRescueTarget: true,
    } as Enemy3D;
    expect(isCombatTargetableEnemy3D(rescueTarget)).toBe(false);

    const rescueMenu = buildInteractActionsForTarget(null, {
      id: 'rescued_99',
      kind: 'rescued_pokemon',
      label: '伊布',
      hp: 1,
      maxHp: 1,
      icon: '/sprites/items/friend-ball.png',
    });
    expect(rescueMenu.actions.map((a) => a.id)).toEqual(['rescue_recruit', 'rescue_gift']);
  });
});
