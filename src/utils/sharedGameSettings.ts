import type { AppSettingsPatch } from '../components/HandheldConsole';
import type { GameSave } from '../types/pet';
import { SAVE_STORAGE_KEY } from './petEngine';

export const SETTINGS_CHANNEL = 'poke-pocket:demo-settings';

/** Merge only settings fields; all Pokémon and progress stay on the current save. */
export function mergeGameSettings(save: GameSave, patch: AppSettingsPatch): GameSave {
  const keys = ['muted', 'sfxVolume', 'bgmEnabled', 'bgmVolume', 'cryEnabled', 'cryVolume', 'combatSfxEnabled', 'shellTheme', 'showShell', 'keyBindings'] as const;
  const safe = Object.fromEntries(keys.filter((key) => patch[key] !== undefined).map((key) => [key, patch[key]]));
  return {
    ...save,
    ...safe,
    prefs: patch.prefs ? { ...save.prefs, ...patch.prefs } : save.prefs,
    trainerProfile: patch.trainerProfile ? { ...save.trainerProfile, ...patch.trainerProfile } : save.trainerProfile,
  };
}

/** Never create a game save simply because a user opened the demo. */
export function persistDemoSettings(patch: AppSettingsPatch): boolean {
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return false;
    const save = JSON.parse(raw) as GameSave;
    if (!save || !Array.isArray(save.pets)) return false;
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(mergeGameSettings(save, patch)));
    if ('BroadcastChannel' in window) {
      const channel = new BroadcastChannel(SETTINGS_CHANNEL);
      channel.postMessage(patch);
      channel.close();
    }
    return true;
  } catch {
    return false;
  }
}
