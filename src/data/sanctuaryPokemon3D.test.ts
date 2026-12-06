import { describe, expect, it } from 'vitest';
import { SPECIES_CATALOG } from './catalog';
import { ENEMY_TRAINER_ROSTER } from './survivorsTactics';
import {
  DUEL_CLEAR_ZONE_RADIUS_3D,
  SANCTUARY_AURA_RADIUS_3D,
  SANCTUARY_SPECIES_POOL,
  findClearZoneDispelTargets3D,
  getSanctuaryLines3D,
  getVillainDefeatedDialogues3D,
  getVillainSlackingDialogues3D,
  pickNextWildTrainer3D,
  pickSanctuarySpecies3D,
  rollVillainMood3D,
} from './sanctuaryPokemon3D';
import { isCombatTargetableEnemy3D, type Enemy3D } from '../components/arena3d/arenaTypesAndProps';
import { buildInteractActionsForTarget } from '../components/arena3d/ArenaTownSocialAndBusOverlay';

describe('sanctuaryPokemon3D & dual wild trainer factions', () => {
  it('ensures every species in SANCTUARY_SPECIES_POOL exists in SPECIES_CATALOG with valid lines', () => {
    expect(SANCTUARY_SPECIES_POOL.length).toBeGreaterThanOrEqual(18);
    for (const entry of SANCTUARY_SPECIES_POOL) {
      expect(SPECIES_CATALOG[entry.species], `Missing species ${entry.species}`).toBeDefined();
      expect(entry.weight).toBeGreaterThan(0);
      const lines = getSanctuaryLines3D(entry.species, entry.stage, entry.species);
      expect(lines.sootheLine.length).toBeGreaterThan(8);
      expect(lines.observeLine.length).toBeGreaterThan(8);
      expect(lines.attackLine.length).toBeGreaterThan(8);
    }
  });

  it('gates late-game mythical sanctuary visitors until elapsed >= 360s', () => {
    for (let i = 0; i < 40; i++) {
      const earlyPick = pickSanctuarySpecies3D(30, 'verdant_forest', () => (i + 0.5) / 40);
      expect(earlyPick.minElapsedSec).toBeLessThanOrEqual(30);
    }
    const lateMythicals = SANCTUARY_SPECIES_POOL.filter((e) => e.minElapsedSec >= 360);
    expect(lateMythicals.length).toBeGreaterThanOrEqual(2);
  });

  it('protects peaceful sanctuary Pokémon from auto-targeting until player chooses to attack', () => {
    const baseEnemy = {
      id: 42,
      x: 0,
      y: 0,
      z: 0,
      hp: 200,
      maxHp: 200,
      speed: 3.8,
      radius: 1.0,
      species: 'chansey',
      stage: 'teen',
      worldScale: 2.0,
      quality: 'uncommon',
      isShiny: false,
      isBoss: false,
      isTrainer: false,
      shootCd: 2,
      hitFlash: 0,
      dmg: 12,
      hopPhase: 0,
      animTime: 0,
      isSanctuaryFriendly: true,
      sanctuaryHostile: false,
    } as Enemy3D;

    expect(isCombatTargetableEnemy3D(baseEnemy)).toBe(false);
    baseEnemy.sanctuaryHostile = true;
    expect(isCombatTargetableEnemy3D(baseEnemy)).toBe(true);
  });

  it('dispels aggroed regular wild Pokémon when player enters a sanctuary radius while ignoring Bosses/Trainers/Pets', () => {
    const zones = [
      {
        ownerId: 100,
        kind: 'sanctuary' as const,
        x: 10,
        z: 10,
        radius: SANCTUARY_AURA_RADIUS_3D,
        ownerName: '吉利蛋',
      },
    ];
    const candidates = [
      { id: 1, x: 25, z: 10, hp: 100, aggroed: true }, // chasing wild mob -> MUST flee!
      { id: 2, x: 40, z: 40, hp: 100, aggroed: false }, // unaggroed far wild mob -> untouched
      { id: 3, x: 14, z: 12, hp: 100, aggroed: false }, // wild mob encroaching inside sanctuary -> MUST back off!
      { id: 4, x: 15, z: 10, hp: 900, aggroed: true, isBoss: true }, // Boss -> NEVER dispelled
      { id: 5, x: 16, z: 10, hp: 200, aggroed: true, isTrainerPet: true }, // Trainer pet -> NEVER dispelled
      { id: 6, x: 12, z: 10, hp: 200, aggroed: false, isSanctuaryFriendly: true }, // Sanctuary itself -> NEVER dispelled
    ];

    // Player outside sanctuary (far away at 100, 100): sanctuary does NOT dispel yet
    expect(findClearZoneDispelTargets3D(zones, 100, 100, candidates)).toEqual([]);

    // Player steps inside sanctuary (at 12, 12): aggroed wild & encroaching wild flee!
    const orders = findClearZoneDispelTargets3D(zones, 12, 12, candidates);
    expect(orders.map((o) => o.enemyId).sort()).toEqual([1, 3]);
    expect(orders[0].zoneKind).toBe('sanctuary');
  });

  it('projects an active clear-zone during honorable friendly wild trainer duels', () => {
    const duelZone = [
      {
        ownerId: 200,
        kind: 'trainer_duel' as const,
        x: 0,
        z: 0,
        radius: DUEL_CLEAR_ZONE_RADIUS_3D,
        ownerName: '短裤小子',
      },
    ];
    const candidates = [
      { id: 11, x: 18, z: 0, hp: 80, aggroed: true }, // wild mob interrupting duel -> dispelled!
      { id: 12, x: 6, z: 2, hp: 180, aggroed: true, isTrainerPet: true }, // trainer's own summoned Pokémon -> stays in duel!
      { id: 13, x: 0, z: 0, hp: 500, aggroed: true, isTrainer: true }, // trainer -> stays!
    ];
    const orders = findClearZoneDispelTargets3D(duelZone, 5, 0, candidates);
    expect(orders.map((o) => o.enemyId)).toEqual([11]);
    expect(orders[0].zoneKind).toBe('trainer_duel');
  });

  it('splits wild trainers cleanly into Villain organizations (aggressive) and Friendly Wild Trainers (interactive)', () => {
    const villains = ENEMY_TRAINER_ROSTER.filter((t) => t.faction === 'rocket');
    const friendlies = ENEMY_TRAINER_ROSTER.filter((t) => t.faction === 'friendly');
    expect(villains.length).toBeGreaterThanOrEqual(13);
    expect(friendlies.length).toBeGreaterThanOrEqual(20);
    // Covers all 4 classic villain organizations (Team Rocket, Team Magma, Team Aqua, Team Galactic)
    const villainTeams = new Set(villains.map((v) => v.teamLabel));
    expect(villainTeams).toEqual(new Set(['火箭队', '火岩队', '水舰队', '银河队']));
    // Covers all 8 Kanto Gym Leaders + 3 Regional Champions
    const friendlyNames = new Set(friendlies.map((f) => f.name));
    for (const leader of ['馆主 小刚', '馆主 小霞', '馆主 马志士', '馆主 莉佳', '馆主 阿桔', '馆主 娜姿', '馆主 夏伯', '劲敌 小茂', '关都冠军 渡', '丰缘冠军 大吾', '神奥冠军 竹兰']) {
      expect(friendlyNames.has(leader), `Missing leader/champion ${leader}`).toBe(true);
    }
    // Alternates factions naturally by wave index
    expect(pickNextWildTrainer3D(ENEMY_TRAINER_ROSTER, 0).faction).toBe('friendly');
    expect(pickNextWildTrainer3D(ENEMY_TRAINER_ROSTER, 1).faction).toBe('rocket');
    expect(pickNextWildTrainer3D(ENEMY_TRAINER_ROSTER, 2, 'rocket').faction).toBe('rocket');
    expect(pickNextWildTrainer3D(ENEMY_TRAINER_ROSTER, 3, 'friendly').faction).toBe('friendly');

    // Stage gating prevents Champions & Villain Bosses from ambushing at elapsed=10s
    for (let i = 0; i < 30; i++) {
      const earlyVillain = pickNextWildTrainer3D(ENEMY_TRAINER_ROSTER, i, 'rocket', {
        elapsedSec: 10,
        biome: 'verdant_forest',
        rng: () => (i + 0.5) / 30,
      });
      expect(earlyVillain.minElapsedSec ?? 0).toBeLessThanOrEqual(10);
      const earlyFriendly = pickNextWildTrainer3D(ENEMY_TRAINER_ROSTER, i, 'friendly', {
        elapsedSec: 10,
        biome: 'verdant_forest',
        rng: () => (i + 0.5) / 30,
      });
      expect(earlyFriendly.minElapsedSec ?? 0).toBeLessThanOrEqual(10);
    }

    // Biome weighting favors Team Aqua on storm_coast and Team Magma on cinnabar_isle
    let aquaOnCoast = 0;
    let magmaOnVolcano = 0;
    for (let i = 0; i < 40; i++) {
      const coastPick = pickNextWildTrainer3D(ENEMY_TRAINER_ROSTER, i, 'rocket', {
        elapsedSec: 300,
        biome: 'storm_coast',
        rng: () => (i + 0.5) / 40,
      });
      if (coastPick.teamLabel === '水舰队') aquaOnCoast++;
      const volcanoPick = pickNextWildTrainer3D(ENEMY_TRAINER_ROSTER, i, 'rocket', {
        elapsedSec: 300,
        biome: 'cinnabar_isle',
        rng: () => (i + 0.5) / 40,
      });
      if (volcanoPick.teamLabel === '火岩队') magmaOnVolcano++;
    }
    expect(aquaOnCoast).toBeGreaterThanOrEqual(12);
    expect(magmaOnVolcano).toBeGreaterThanOrEqual(12);
  });

  it('builds universal Tab+E menu options for both peaceful Sanctuary Pokémon and Friendly Wild Trainers', () => {
    const sanctuaryMenu = buildInteractActionsForTarget(null, {
      id: 'sanctuary_1',
      kind: 'sanctuary_pokemon',
      label: '吉利蛋',
      interacted: false,
      hp: 1,
      maxHp: 1,
      icon: '/sprites/items/soothe-bell.png',
    });
    expect(sanctuaryMenu.actions.map((a) => a.id)).toEqual([
      'sanctuary_soothe',
      'sanctuary_observe',
      'sanctuary_attack',
    ]);

    const trainerMenu = buildInteractActionsForTarget(null, {
      id: 'wild_trainer_2',
      kind: 'friendly_wild_trainer',
      label: '短裤小子',
      squadCount: 2,
      interacted: false,
      hp: 1,
      maxHp: 1,
      icon: '/sprites/items/vs-seeker.png',
    });
    expect(trainerMenu.actions.map((a) => a.id)).toEqual([
      'wild_trainer_duel',
      'wild_trainer_aid',
      'wild_trainer_chat',
    ]);

    const slackingMenu = buildInteractActionsForTarget(null, {
      id: 'slacking_villain_3',
      kind: 'slacking_villain_trainer',
      label: '火箭队手下',
      interacted: false,
      hp: 1,
      maxHp: 1,
      icon: '/sprites/items/soothe-bell.png',
    });
    expect(slackingMenu.actions.map((a) => a.id)).toEqual([
      'villain_vent',
      'villain_cover',
      'villain_force_duel',
    ]);

    const defeatedMenu = buildInteractActionsForTarget(null, {
      id: 'defeated_villain_4',
      kind: 'defeated_villain_trainer',
      label: '火箭队女队员',
      interacted: false,
      hp: 1,
      maxHp: 1,
      icon: '/sprites/items/amulet-coin.png',
    });
    expect(defeatedMenu.actions.map((a) => a.id)).toEqual([
      'villain_interrogate',
      'villain_comfort',
      'villain_dismiss',
    ]);

    // After one-shot heal/supply interaction, heal/supply actions are removed from the menu to prevent infinite farming!
    const usedTrainerMenu = buildInteractActionsForTarget(null, {
      id: 'wild_trainer_2',
      kind: 'friendly_wild_trainer',
      label: '登山男',
      squadCount: 2,
      interacted: true,
      hp: 1,
      maxHp: 1,
      icon: '/sprites/items/vs-seeker.png',
    });
    expect(usedTrainerMenu.actions.map((a) => a.id)).toEqual([
      'wild_trainer_duel',
      'wild_trainer_chat',
    ]);

    const usedSanctuaryMenu = buildInteractActionsForTarget(null, {
      id: 'sanctuary_1',
      kind: 'sanctuary_pokemon',
      label: '吉利蛋',
      interacted: true,
      hp: 1,
      maxHp: 1,
      icon: '/sprites/items/soothe-bell.png',
    });
    expect(usedSanctuaryMenu.actions.map((a) => a.id)).toEqual([
      'sanctuary_observe',
      'sanctuary_attack',
    ]);

    const usedSlackingMenu = buildInteractActionsForTarget(null, {
      id: 'slacking_villain_3',
      kind: 'slacking_villain_trainer',
      label: '火箭队手下',
      interacted: true,
      hp: 1,
      maxHp: 1,
      icon: '/sprites/items/soothe-bell.png',
    });
    expect(usedSlackingMenu.actions.map((a) => a.id)).toEqual(['villain_force_duel']);

    const usedDefeatedMenu = buildInteractActionsForTarget(null, {
      id: 'defeated_villain_4',
      kind: 'defeated_villain_trainer',
      label: '火箭队女队员',
      interacted: true,
      hp: 1,
      maxHp: 1,
      icon: '/sprites/items/amulet-coin.png',
    });
    expect(usedDefeatedMenu.actions.map((a) => a.id)).toEqual(['villain_dismiss']);
  });

  it('rolls slacking mood for grunts while keeping villain bosses aggressive and generates org-specific dialogues', () => {
    expect(rollVillainMood3D(true, () => 0.01)).toBe('aggressive');
    expect(rollVillainMood3D(false, () => 0.1)).toBe('slacking');
    expect(rollVillainMood3D(false, () => 0.8)).toBe('aggressive');

    for (const org of ['火箭队', '火岩队', '水舰队', '银河队']) {
      const slack = getVillainSlackingDialogues3D(org, `${org}手下`, 1);
      expect(slack.ventLine.length).toBeGreaterThan(15);
      expect(slack.coverLine.length).toBeGreaterThan(10);
      expect(slack.forceDuelLine.length).toBeGreaterThan(10);

      const gruntDefeat = getVillainDefeatedDialogues3D(org, `${org}手下`, false, 2);
      expect(gruntDefeat.interrogateLine.length).toBeGreaterThan(12);
      expect(gruntDefeat.comfortLine.length).toBeGreaterThan(12);
      expect(gruntDefeat.dismissLine.length).toBeGreaterThan(6);

      const bossDefeat = getVillainDefeatedDialogues3D(org, `${org}老大`, true, 0);
      expect(bossDefeat.interrogateLine.length).toBeGreaterThan(12);
      expect(bossDefeat.comfortLine.length).toBeGreaterThan(12);
    }
  });
});
