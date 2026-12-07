import type { AppSettingsPatch } from '../components/HandheldConsole';
import {
  DEFAULT_GAME_PREFS,
  PIXEL_STYLE_DEFAULT_SCHEMA_VER,
  migrateLegacyPixelStylePrefs,
  normalizePixelStylePrefs,
  type GamePrefs,
  type GameSave,
} from '../types/pet';
import { loadSave, SAVE_STORAGE_KEY } from './petEngine';

export const SETTINGS_CHANNEL = 'poke-pocket:demo-settings';
export const SHARED_SETTINGS_STORAGE_KEY = 'poke_pocket_shared_settings_v1';

const SLOT_SAVE_PREFIX = 'pocket_paw_slot_save_v2:';
const ACTIVE_SLOT_META_KEY = 'pocket_paw_active_slot_v2';

const TOP_LEVEL_SETTING_KEYS = [
  'muted',
  'sfxVolume',
  'bgmEnabled',
  'bgmVolume',
  'cryEnabled',
  'cryVolume',
  'combatSfxEnabled',
  'shellTheme',
  'showShell',
  'keyBindings',
] as const;

function mergePrefsDeep(
  basePrefs: Partial<GamePrefs> | undefined,
  patchPrefs: Partial<GamePrefs> | undefined,
): Partial<GamePrefs> | undefined {
  if (!patchPrefs) return basePrefs;
  const merged: Partial<GamePrefs> = { ...(basePrefs ?? {}), ...patchPrefs };
  if (patchPrefs.pixelStyle !== undefined) {
    const prevPs = basePrefs?.pixelStyle;
    merged.pixelStyle = {
      ...normalizePixelStylePrefs({
        ...(prevPs ?? {}),
        ...patchPrefs.pixelStyle,
        targets: {
          ...(prevPs?.targets ?? {}),
          ...(patchPrefs.pixelStyle.targets ?? {}),
        },
      }),
      schemaVer: PIXEL_STYLE_DEFAULT_SCHEMA_VER,
    };
  }
  return merged;
}

/** Merge only settings fields; all Pokémon and progress stay on the current save. */
export function mergeGameSettings(save: GameSave, patch: AppSettingsPatch): GameSave {
  const safe = Object.fromEntries(
    TOP_LEVEL_SETTING_KEYS.filter((key) => patch[key] !== undefined).map((key) => [key, patch[key]]),
  );
  return {
    ...save,
    ...safe,
    prefs: mergePrefsDeep(save.prefs, patch.prefs),
    trainerProfile: patch.trainerProfile
      ? { ...save.trainerProfile, ...patch.trainerProfile }
      : save.trainerProfile,
  };
}

function mergeSettingsPatch(
  prev: AppSettingsPatch | null,
  patch: AppSettingsPatch,
): AppSettingsPatch {
  const next: AppSettingsPatch = { ...(prev ?? {}) };
  for (const key of TOP_LEVEL_SETTING_KEYS) {
    if (patch[key] !== undefined) {
      (next as Record<string, unknown>)[key] = patch[key];
    }
  }
  if (patch.prefs) {
    next.prefs = mergePrefsDeep(prev?.prefs, patch.prefs);
  }
  if (patch.trainerProfile) {
    next.trainerProfile = { ...(prev?.trainerProfile ?? {}), ...patch.trainerProfile };
  }
  return next;
}

/** Read shared device/user settings (graphics, Ink-Style pixel pipeline, audio, camera, keybindings). */
export function loadSharedSettingsPatch(): AppSettingsPatch | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SHARED_SETTINGS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AppSettingsPatch | null;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    if (parsed.prefs?.pixelStyle) {
      parsed.prefs = {
        ...parsed.prefs,
        pixelStyle: migrateLegacyPixelStylePrefs(parsed.prefs.pixelStyle),
      };
    }
    return parsed;
  } catch {
    return null;
  }
}

/** Persist shared device/user settings immediately (works across all save slots AND Demo World without creating fake saves!). */
export function saveSharedSettingsPatch(patch: AppSettingsPatch, broadcast = false): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const prev = loadSharedSettingsPatch();
    const merged = mergeSettingsPatch(prev, patch);
    window.localStorage.setItem(SHARED_SETTINGS_STORAGE_KEY, JSON.stringify(merged));
    if (broadcast && 'BroadcastChannel' in window) {
      const channel = new BroadcastChannel(SETTINGS_CHANNEL);
      channel.postMessage(patch);
      channel.close();
    }
    return true;
  } catch {
    return false;
  }
}

/** Overlay persisted shared device settings cleanly on top of any loaded GameSave. */
export function applySharedSettingsToSave(save: GameSave): GameSave {
  const shared = loadSharedSettingsPatch();
  if (!shared) return save;
  return mergeGameSettings(save, shared);
}

function getActiveV2SlotKey(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const activeSlot = window.localStorage.getItem(ACTIVE_SLOT_META_KEY) || 'slot_1';
    const key = `${SLOT_SAVE_PREFIX}${activeSlot}`;
    if (window.localStorage.getItem(key) !== null) return key;
    if (activeSlot !== 'slot_1' && window.localStorage.getItem(`${SLOT_SAVE_PREFIX}slot_1`) !== null) {
      return `${SLOT_SAVE_PREFIX}slot_1`;
    }
    return null;
  } catch {
    return null;
  }
}

function patchExistingSaveAtKey(storageKey: string, patch: AppSettingsPatch): boolean {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return false;
    const save = JSON.parse(raw) as GameSave;
    if (!save || !Array.isArray(save.pets)) return false;
    window.localStorage.setItem(storageKey, JSON.stringify(mergeGameSettings(save, patch)));
    return true;
  } catch {
    return false;
  }
}

/**
 * Load the latest settings-merged GameSave for Demo World (checks active v2 slot save first,
 * falls back to legacy single-key save, then overlays SHARED_SETTINGS_STORAGE_KEY).
 */
export function loadSharedSaveForDemo(): GameSave {
  let base: GameSave = loadSave();
  if (typeof window !== 'undefined') {
    try {
      const v2Key = getActiveV2SlotKey();
      if (v2Key) {
        const raw = window.localStorage.getItem(v2Key);
        if (raw) {
          const parsed = JSON.parse(raw) as GameSave;
          if (parsed && Array.isArray(parsed.pets)) {
            base = { ...base, ...parsed };
          }
        }
      }
    } catch {
      // fall back cleanly to loadSave()
    }
  }
  const merged = applySharedSettingsToSave(base);
  return {
    ...merged,
    prefs: {
      ...DEFAULT_GAME_PREFS,
      ...(merged.prefs ?? {}),
      pixelStyle: migrateLegacyPixelStylePrefs(merged.prefs?.pixelStyle),
    },
  };
}

/**
 * Persist settings edited in Demo World:
 * - ALWAYS saves device/graphics/audio preferences into `SHARED_SETTINGS_STORAGE_KEY` so reload NEVER loses settings!
 * - Mirrors into active v2 save slot & legacy save ONLY if those saves already exist (never fabricates a fake game save!).
 */
export function persistDemoSettings(patch: AppSettingsPatch): boolean {
  if (typeof window === 'undefined') return false;
  const savedShared = saveSharedSettingsPatch(patch, false);
  let patchedAnySave = false;
  const v2Key = getActiveV2SlotKey();
  if (v2Key && patchExistingSaveAtKey(v2Key, patch)) {
    patchedAnySave = true;
  }
  if (patchExistingSaveAtKey(SAVE_STORAGE_KEY, patch)) {
    patchedAnySave = true;
  }
  try {
    if ('BroadcastChannel' in window) {
      const channel = new BroadcastChannel(SETTINGS_CHANNEL);
      channel.postMessage(patch);
      channel.close();
    }
  } catch {
    // ignore BroadcastChannel failures in restricted contexts
  }
  return savedShared || patchedAnySave;
}
