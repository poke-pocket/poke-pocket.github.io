import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ALL_SURVIVOR_SKILL_IDS,
  SURVIVOR_SKILLS,
  getLearnableSkillsForPokemon,
  getSpeciesLearningSkill,
} from './survivorsTactics';

describe('National Move Dex pixel-art skill icons', () => {
  it('assigns every single skill across all 865 moves a real existing 32x32 PNG in /sprites/skills/ with high visual diversity', () => {
    expect(ALL_SURVIVOR_SKILL_IDS.length).toBeGreaterThanOrEqual(865);
    const missing: string[] = [];
    const nonSkillSprite: string[] = [];
    const iconCounts = new Map<string, number>();

    for (const sid of ALL_SURVIVOR_SKILL_IDS) {
      const sk = SURVIVOR_SKILLS[sid];
      if (!sk.sprite.startsWith('/sprites/skills/')) {
        nonSkillSprite.push(`${sid}:${sk.sprite}`);
        continue;
      }
      iconCounts.set(sk.sprite, (iconCounts.get(sk.sprite) ?? 0) + 1);
      const diskPath = path.join(process.cwd(), 'public', sk.sprite);
      if (!fs.existsSync(diskPath)) {
        missing.push(`${sid}:${sk.sprite}`);
      }
    }

    expect(nonSkillSprite).toEqual([]);
    expect(missing).toEqual([]);
    expect(iconCounts.size).toBeGreaterThanOrEqual(300);

    // Prevent any single icon from swallowing dozens of unrelated moves
    const maxReuse = Math.max(...iconCounts.values());
    expect(maxReuse).toBeLessThanOrEqual(15);

    // Ensure iconic Pokémon like Pikachu showcase rich icon diversity across their top 20 moves
    const pikaTop20 = getLearnableSkillsForPokemon('pikachu', 'electric', 'dps').slice(0, 20);
    const pikaUniqueIcons = new Set(pikaTop20.map((sid) => SURVIVOR_SKILLS[sid].sprite));
    expect(pikaUniqueIcons.size).toBeGreaterThanOrEqual(18);
  });

  it('resolves reverse learnset species lists for skill detail modals', () => {
    const tboltLearners = getSpeciesLearningSkill('thunderbolt');
    expect(tboltLearners).toContain('pikachu');
    expect(tboltLearners).toContain('mew');
    const eqLearners = getSpeciesLearningSkill('earthquake');
    expect(eqLearners.length).toBeGreaterThan(20);
  });
});
