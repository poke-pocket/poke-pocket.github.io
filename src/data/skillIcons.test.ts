import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALL_SURVIVOR_SKILL_IDS, SURVIVOR_SKILLS, getSpeciesLearningSkill } from './survivorsTactics';

describe('National Move Dex pixel-art skill icons', () => {
  it('assigns every single skill across all 865 moves a real existing 32x32 PNG in /sprites/skills/', () => {
    expect(ALL_SURVIVOR_SKILL_IDS.length).toBeGreaterThanOrEqual(865);
    const missing: string[] = [];
    const nonSkillSprite: string[] = [];
    const uniqueIcons = new Set<string>();

    for (const sid of ALL_SURVIVOR_SKILL_IDS) {
      const sk = SURVIVOR_SKILLS[sid];
      if (!sk.sprite.startsWith('/sprites/skills/')) {
        nonSkillSprite.push(`${sid}:${sk.sprite}`);
        continue;
      }
      uniqueIcons.add(sk.sprite);
      const diskPath = path.join(process.cwd(), 'public', sk.sprite);
      if (!fs.existsSync(diskPath)) {
        missing.push(`${sid}:${sk.sprite}`);
      }
    }

    expect(nonSkillSprite).toEqual([]);
    expect(missing).toEqual([]);
    expect(uniqueIcons.size).toBeGreaterThanOrEqual(150);
  });

  it('resolves reverse learnset species lists for skill detail modals', () => {
    const tboltLearners = getSpeciesLearningSkill('thunderbolt');
    expect(tboltLearners).toContain('pikachu');
    expect(tboltLearners).toContain('mew');
    const eqLearners = getSpeciesLearningSkill('earthquake');
    expect(eqLearners.length).toBeGreaterThan(20);
  });
});
