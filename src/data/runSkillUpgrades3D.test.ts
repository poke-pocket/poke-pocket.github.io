import { describe, expect, it } from 'vitest';
import {
  MAX_FOLLOWER_SKILLS,
  applySkillUpgradeAspect,
  buildDynamicLevelChoices,
  createInitialSkillUpgradeState,
  describeSkillUpgradeChoice,
  formatSkillUpgradeSummary,
  getEligibleAspectsForSkill,
  getLightningChainCountForUpgrade,
  getStarterSkillForFollower,
  isElectricLightningSkill,
  pickNewLearnableSkillForFollower,
  type DraftFollowerInput,
  type SkillUpgradeAspectId,
} from './runSkillUpgrades3D';
import { SURVIVOR_SKILLS, type SurvivorSkillId } from './survivorsTactics';

function makeSeededRng(seed = 12345): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

describe('Progressive skill unlocking & multi-aspect single-skill upgrades', () => {
  it('starts followers with a single authentic attack skill and respects pinned/banned skills', () => {
    const pikachuStart = getStarterSkillForFollower({
      species: 'pikachu',
      role: 'dps',
    });
    expect(SURVIVOR_SKILLS[pikachuStart]).toBeDefined();
    expect(SURVIVOR_SKILLS[pikachuStart].category).toBe('attack');

    const pinnedStart = getStarterSkillForFollower({
      species: 'pikachu',
      role: 'dps',
      pinnedSkills: ['volt_tackle'],
    });
    expect(pinnedStart).toBe('volt_tackle');

    const bannedStart = getStarterSkillForFollower({
      species: 'pikachu',
      role: 'dps',
      bannedSkills: [pikachuStart],
    });
    expect(bannedStart).not.toBe(pikachuStart);
  });

  it('progressively unlocks new learnable moves up to 4 and stops once full', () => {
    const rng = makeSeededRng(42);
    const follower: DraftFollowerInput = {
      id: 'f1',
      species: 'pikachu',
      name: '皮卡丘',
      stage: 'teen',
      level: 1,
      role: 'dps',
      skills: ['thunderbolt'],
      skillUpgrades: { thunderbolt: createInitialSkillUpgradeState() },
    };

    while (follower.skills.length < MAX_FOLLOWER_SKILLS) {
      const nextSkill = pickNewLearnableSkillForFollower(follower, new Set(), rng);
      expect(nextSkill).not.toBeNull();
      expect(follower.skills).not.toContain(nextSkill);
      follower.skills.push(nextSkill!);
    }
    expect(follower.skills).toHaveLength(4);
    expect(pickNewLearnableSkillForFollower(follower, new Set(), rng)).toBeNull();

    // When reserve unlocking is enabled (e.g. Random Adventure reserve pool), up to 8 total moves can be unlocked without duplicates
    follower.unlockedSkills = [...follower.skills];
    const reserveMove = pickNewLearnableSkillForFollower(follower, new Set(), rng, true);
    expect(reserveMove).not.toBeNull();
    expect(follower.unlockedSkills).not.toContain(reserveMove);

    // Randomized starter rolls varied STAB attacks across runs when not pinned
    const rolledStarters = new Set<SurvivorSkillId>();
    for (let i = 0; i < 20; i++) {
      rolledStarters.add(
        getStarterSkillForFollower({
          species: 'pikachu',
          role: 'dps',
          randomize: true,
          rng: makeSeededRng(100 + i * 7919),
        }),
      );
    }
    expect(rolledStarters.size).toBeGreaterThanOrEqual(2);
  });

  it('applies distinct single-skill upgrade aspects independently (power, haste, multishot, area, pierce, crit, homing, vamp)', () => {
    let state = createInitialSkillUpgradeState();
    expect(state.level).toBe(1);

    state = applySkillUpgradeAspect(state, 'power');
    expect(state.level).toBe(2);
    expect(state.dmgBonus).toBeCloseTo(0.28, 3);
    expect(state.cdMult).toBe(1);
    expect(state.extraCount).toBe(0);

    state = applySkillUpgradeAspect(state, 'haste');
    expect(state.level).toBe(3);
    expect(state.cdMult).toBeCloseTo(0.84, 3);

    state = applySkillUpgradeAspect(state, 'multishot');
    expect(state.extraCount).toBe(1);

    state = applySkillUpgradeAspect(state, 'area');
    expect(state.areaBonus).toBeCloseTo(0.26, 3);

    state = applySkillUpgradeAspect(state, 'pierce');
    expect(state.extraPierce).toBe(2);
    expect(state.speedBonus).toBeGreaterThan(0);

    state = applySkillUpgradeAspect(state, 'crit');
    expect(state.critBonus).toBeCloseTo(0.18, 3);

    state = applySkillUpgradeAspect(state, 'homing');
    expect(state.homingBoost).toBe(true);

    state = applySkillUpgradeAspect(state, 'vamp');
    expect(state.lifestealBonus).toBeCloseTo(0.08, 3);

    const summary = formatSkillUpgradeSummary(state);
    expect(summary).toContain('Lv.9');
    expect(summary).toContain('弹+1');
    expect(summary).toContain('追踪');
  });

  it('tailors eligible upgrade aspects to support vs attack skills', () => {
    const base = createInitialSkillUpgradeState();
    const supportAspects = getEligibleAspectsForSkill('heal_bell', base);
    expect(supportAspects).toContain('support_amp');
    expect(supportAspects).toContain('haste');
    expect(supportAspects).not.toContain('multishot');

    const projAspects = getEligibleAspectsForSkill('flamethrower', base);
    expect(projAspects).toContain('power');
    expect(projAspects).toContain('haste');
    expect(projAspects).toContain('multishot');
    expect(projAspects).toContain('pierce');
    expect(projAspects).toContain('area');
    expect(projAspects).toContain('homing');

    // Once homingBoost is applied, homing is no longer rolled again for that skill
    const afterHoming = applySkillUpgradeAspect(base, 'homing');
    expect(getEligibleAspectsForSkill('flamethrower', afterHoming)).not.toContain('homing');
  });

  it('generates varied 3-card drafts with both new skill unlocks and diverse single-skill upgrade scenarios (never blanket 4-skill upgrades)', () => {
    const rng = makeSeededRng(777);
    const followers: DraftFollowerInput[] = [
      {
        id: 'f_spearow',
        species: 'pidgey',
        name: '烈雀',
        stage: 'baby',
        level: 1,
        role: 'dps',
        skills: ['brave_bird'],
        skillUpgrades: { brave_bird: createInitialSkillUpgradeState() },
      },
      {
        id: 'f_pika',
        species: 'pikachu',
        name: '皮卡丘',
        stage: 'teen',
        level: 2,
        role: 'dps',
        skills: ['thunderbolt', 'volt_tackle'],
        skillUpgrades: {
          thunderbolt: createInitialSkillUpgradeState(),
          volt_tackle: createInitialSkillUpgradeState(),
        },
      },
    ];

    let sawLearnSkill = 0;
    const seenAspects = new Set<SkillUpgradeAspectId>();
    const seenKinds = new Set<string>();

    for (let i = 0; i < 40; i++) {
      const cards = buildDynamicLevelChoices({
        followers,
        passiveLevels: {},
        banishedIds: new Set(),
        rng,
      });
      expect(cards).toHaveLength(3);
      for (const c of cards) {
        expect(c.desc).not.toContain('4 个技能');
        seenKinds.add(c.kind);
        if (c.kind === 'learn_skill') {
          sawLearnSkill += 1;
          expect(c.skillId).toBeDefined();
          expect(c.skillSprite).toBeTruthy();
        }
        if (c.kind === 'upgrade_skill') {
          expect(c.skillId).toBeDefined();
          expect(c.upgradeAspect).toBeDefined();
          if (c.upgradeAspect) seenAspects.add(c.upgradeAspect);
        }
      }
    }

    expect(sawLearnSkill).toBeGreaterThan(15);
    expect(seenKinds.has('learn_skill')).toBe(true);
    expect(seenKinds.has('upgrade_skill')).toBe(true);
    expect(seenAspects.size).toBeGreaterThanOrEqual(6);

    // Once all followers have 4 moves, learn_skill cards stop appearing cleanly
    const fullFollowers: DraftFollowerInput[] = followers.map((f) => ({
      ...f,
      skills: ['thunderbolt', 'volt_tackle', 'swift_volley', 'iron_tail'] as SurvivorSkillId[],
    }));
    for (let i = 0; i < 15; i++) {
      const cards = buildDynamicLevelChoices({
        followers: fullFollowers,
        passiveLevels: {},
        banishedIds: new Set(),
        rng,
      });
      expect(cards.every((c) => c.kind !== 'learn_skill')).toBe(true);
    }
  });

  it('strictly enforces hard upper caps across repeated upgrades to prevent late-run stat/FPS overflow', () => {
    let s = createInitialSkillUpgradeState();
    const aspects: SkillUpgradeAspectId[] = [
      'power', 'haste', 'multishot', 'area', 'pierce', 'crit', 'vamp', 'impact', 'ailment',
    ];
    for (const aspect of aspects) {
      for (let i = 0; i < 25; i++) {
        s = applySkillUpgradeAspect(s, aspect);
      }
    }
    expect(s.dmgBonus).toBeLessThanOrEqual(3.5);
    expect(s.cdMult).toBeGreaterThanOrEqual(0.42);
    expect(s.extraCount).toBeLessThanOrEqual(6);
    expect(s.areaBonus).toBeLessThanOrEqual(1.5);
    expect(s.extraPierce).toBeLessThanOrEqual(10);
    expect(s.speedBonus).toBeLessThanOrEqual(1.0);
    expect(s.critBonus).toBeLessThanOrEqual(0.7);
    expect(s.lifestealBonus).toBeLessThanOrEqual(0.28);
    expect(s.knockbackBonus).toBeLessThanOrEqual(5.0);
    expect(s.ailmentBonus).toBeLessThanOrEqual(72);
  });

  it('unlocks extra chain-lightning combos progressively as electric skills level up', () => {
    expect(isElectricLightningSkill('thunderbolt')).toBe(true);
    expect(isElectricLightningSkill('thunder')).toBe(true);
    expect(isElectricLightningSkill('flamethrower')).toBe(false);

    let st = createInitialSkillUpgradeState();
    expect(getLightningChainCountForUpgrade(st)).toBe(1); // Lv.1 -> 1 strike

    const lv2Preview = describeSkillUpgradeChoice('皮卡丘', 'thunderbolt', st, 'power');
    expect(lv2Preview.desc).toContain('解锁 2 连击');
    st = applySkillUpgradeAspect(st, 'power'); // Lv.2 -> 2 chains
    expect(getLightningChainCountForUpgrade(st)).toBe(2);

    st = applySkillUpgradeAspect(st, 'haste'); // Lv.3 -> still 2 chains
    expect(getLightningChainCountForUpgrade(st)).toBe(2);

    st = applySkillUpgradeAspect(st, 'crit'); // Lv.4 -> unlocks 3 chains!
    expect(getLightningChainCountForUpgrade(st)).toBe(3);

    const multiDesc = describeSkillUpgradeChoice('皮卡丘', 'thunderbolt', st, 'multishot');
    expect(multiDesc.kindTag).toContain('闪电连击');
    st = applySkillUpgradeAspect(st, 'multishot'); // Lv.5 + extraCount 1 -> 4 chains!
    expect(getLightningChainCountForUpgrade(st)).toBe(4);
    expect(formatSkillUpgradeSummary(st, 'thunderbolt')).toContain('4连击');
  });
});
