import { describe, expect, it } from 'vitest';
import {
  MOBILE_PROMPT_HIDE_ANIM_MS,
  MOBILE_PROMPT_VISIBLE_MS,
  createInitialMobileReadyPromptState,
  dismissMobileReadyPrompt,
  stepMobileReadyPrompts,
  type MobileReadyCandidate,
} from './mobileReadyPrompts';

const makeCand = (overrides: Partial<MobileReadyCandidate>): MobileReadyCandidate => ({
  followerId: 'f1',
  name: 'Charizard',
  sprite: '/sprites/charizard.png',
  fainted: false,
  teraReady: false,
  cmdReady: false,
  hasWeatherSkill: false,
  cmdIcon: 'bolt',
  accentColor: '#ff922b',
  ...overrides,
});

describe('mobileReadyPrompts', () => {
  it('surfaces up to 2 highest-priority ready prompts (Tera > Weather > Cmd)', () => {
    let st = createInitialMobileReadyPromptState();
    st = stepMobileReadyPrompts(
      st,
      [
        makeCand({ followerId: 'f1', name: 'Charizard', teraReady: true, cmdReady: true, hasWeatherSkill: true, cmdIcon: 'sun' }),
        makeCand({ followerId: 'f2', name: 'Pikachu', cmdReady: true, hasWeatherSkill: false, cmdIcon: 'bolt' }),
      ],
      1000,
    );
    expect(st.items).toHaveLength(2);
    expect(st.items[0].key).toBe('f1:tera');
    expect(st.items[1].key).toBe('f1:cmd');
    expect(st.items[0].phase).toBe('visible');
  });

  it('transitions to hiding after timeout, removes after slide-out, and re-prompts only after next recharge', () => {
    let st = createInitialMobileReadyPromptState();
    const readyList = [makeCand({ followerId: 'f1', teraReady: true })];

    st = stepMobileReadyPrompts(st, readyList, 1000);
    expect(st.items).toHaveLength(1);
    expect(st.items[0].phase).toBe('visible');

    // Starts sliding right at visible timeout
    st = stepMobileReadyPrompts(st, readyList, 1000 + MOBILE_PROMPT_VISIBLE_MS);
    expect(st.items).toHaveLength(1);
    expect(st.items[0].phase).toBe('hiding');

    // Removed after hide animation and stays suppressed while still continuously ready
    st = stepMobileReadyPrompts(st, readyList, 1000 + MOBILE_PROMPT_VISIBLE_MS + MOBILE_PROMPT_HIDE_ANIM_MS);
    expect(st.items).toHaveLength(0);
    st = stepMobileReadyPrompts(st, readyList, 10000);
    expect(st.items).toHaveLength(0);

    // Spent (not ready) -> clears suppression -> re-charges -> pops fresh!
    st = stepMobileReadyPrompts(st, [makeCand({ followerId: 'f1', teraReady: false })], 11000);
    expect(st.dismissedWhileReady).toHaveLength(0);
    st = stepMobileReadyPrompts(st, readyList, 15000);
    expect(st.items).toHaveLength(1);
    expect(st.items[0].phase).toBe('visible');
  });

  it('dismisses immediately when tapped without popping back until next cooldown cycle', () => {
    let st = createInitialMobileReadyPromptState();
    const readyList = [makeCand({ followerId: 'f2', cmdReady: true, hasWeatherSkill: true, cmdIcon: 'rain' })];
    st = stepMobileReadyPrompts(st, readyList, 500);
    expect(st.items).toHaveLength(1);

    st = dismissMobileReadyPrompt(st, 'f2:cmd');
    expect(st.items).toHaveLength(0);

    st = stepMobileReadyPrompts(st, readyList, 600);
    expect(st.items).toHaveLength(0);
  });
});
