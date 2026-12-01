export type MobileReadyPromptKind = 'tera' | 'cmd';
export type MobileReadyPromptIcon = 'tera' | 'sun' | 'rain' | 'snow' | 'sand' | 'bolt';

export interface MobileReadyCandidate {
  followerId: string;
  name: string;
  sprite: string;
  fainted: boolean;
  teraReady: boolean;
  cmdReady: boolean;
  hasWeatherSkill: boolean;
  cmdIcon: Exclude<MobileReadyPromptIcon, 'tera'>;
  accentColor: string;
}

export interface MobileReadyPromptItem {
  key: string;
  followerId: string;
  kind: MobileReadyPromptKind;
  name: string;
  sprite: string;
  icon: MobileReadyPromptIcon;
  accentColor: string;
  priority: number;
  createdAt: number;
  phase: 'visible' | 'hiding';
}

export interface MobileReadyPromptState {
  items: MobileReadyPromptItem[];
  dismissedWhileReady: string[];
}

export const MOBILE_PROMPT_VISIBLE_MS = 5500;
export const MOBILE_PROMPT_HIDE_ANIM_MS = 380;
export const MOBILE_PROMPT_MAX_ITEMS = 2;

export function createInitialMobileReadyPromptState(): MobileReadyPromptState {
  return { items: [], dismissedWhileReady: [] };
}

export function dismissMobileReadyPrompt(
  state: MobileReadyPromptState,
  key: string,
): MobileReadyPromptState {
  const dismissed = state.dismissedWhileReady.includes(key)
    ? state.dismissedWhileReady
    : [...state.dismissedWhileReady, key];
  return {
    items: state.items.filter((it) => it.key !== key),
    dismissedWhileReady: dismissed,
  };
}

/**
 * Pure state transition for mobile right-edge ready-skill slide-in prompts:
 * - Surfaces up to 2 crisp thumb-sized prompts when Tera Burst (100% bond) or a follower's
 *   signature Weather/Command skill is ready.
 * - Priority: Tera Burst (3) > Weather Skill (2) > Instant Command (1).
 * - Only one Tera prompt is surfaced at a time (shared party bond gauge -> lead ready Pokémon).
 * - If untouched for 5.5s, transitions to `hiding` (slide right out) and removes cleanly at 5.88s,
 *   staying suppressed until the skill is spent / cooled down and charges up again.
 */
export function stepMobileReadyPrompts(
  state: MobileReadyPromptState,
  candidates: MobileReadyCandidate[],
  nowMs: number,
): MobileReadyPromptState {
  const readyMap = new Map<
    string,
    {
      followerId: string;
      kind: MobileReadyPromptKind;
      name: string;
      sprite: string;
      icon: MobileReadyPromptIcon;
      accentColor: string;
      priority: number;
    }
  >();

  let teraAdded = false;
  for (const c of candidates) {
    if (c.fainted) continue;
    if (c.teraReady && !teraAdded) {
      teraAdded = true;
      readyMap.set(`${c.followerId}:tera`, {
        followerId: c.followerId,
        kind: 'tera',
        name: c.name,
        sprite: c.sprite,
        icon: 'tera',
        accentColor: '#3bc9db',
        priority: 3,
      });
    }
    if (c.cmdReady) {
      readyMap.set(`${c.followerId}:cmd`, {
        followerId: c.followerId,
        kind: 'cmd',
        name: c.name,
        sprite: c.sprite,
        icon: c.cmdIcon,
        accentColor: c.accentColor,
        priority: c.hasWeatherSkill ? 2 : 1,
      });
    }
  }

  // Keep dismissal suppression ONLY while that exact skill remains continuously ready;
  // once it goes on cooldown / is cast / faints, clear suppression so the next charge re-prompts!
  const nextDismissed = new Set<string>(
    state.dismissedWhileReady.filter((k) => readyMap.has(k)),
  );

  // Advance existing prompts (drop no-longer-ready or finished-hiding items)
  const keptItems: MobileReadyPromptItem[] = [];
  for (const item of state.items) {
    const fresh = readyMap.get(item.key);
    if (!fresh) continue;
    const age = nowMs - item.createdAt;
    if (age >= MOBILE_PROMPT_VISIBLE_MS + MOBILE_PROMPT_HIDE_ANIM_MS) {
      nextDismissed.add(item.key);
      continue;
    }
    keptItems.push({
      ...item,
      name: fresh.name,
      sprite: fresh.sprite,
      icon: fresh.icon,
      accentColor: fresh.accentColor,
      priority: fresh.priority,
      phase: age >= MOBILE_PROMPT_VISIBLE_MS ? 'hiding' : 'visible',
    });
  }

  // Gather eligible newly-ready prompts sorted by priority (Tera > Weather > Cmd)
  const existingKeys = new Set(keptItems.map((it) => it.key));
  const incoming = Array.from(readyMap.entries())
    .filter(([key]) => !existingKeys.has(key) && !nextDismissed.has(key))
    .sort((a, b) => b[1].priority - a[1].priority);

  const nextItems = [...keptItems];
  for (const [key, meta] of incoming) {
    if (nextItems.length < MOBILE_PROMPT_MAX_ITEMS) {
      nextItems.push({
        key,
        ...meta,
        createdAt: nowMs,
        phase: 'visible',
      });
      continue;
    }
    // Allow higher-priority Tera Burst to displace a lower-priority command prompt
    const lowestIdx = nextItems.reduce(
      (minIdx, it, idx) => (it.priority < nextItems[minIdx].priority ? idx : minIdx),
      0,
    );
    if (meta.priority > nextItems[lowestIdx].priority) {
      nextItems.splice(lowestIdx, 1, {
        key,
        ...meta,
        createdAt: nowMs,
        phase: 'visible',
      });
    }
  }

  nextItems.sort((a, b) => b.priority - a.priority || a.createdAt - b.createdAt);

  return {
    items: nextItems,
    dismissedWhileReady: Array.from(nextDismissed),
  };
}
