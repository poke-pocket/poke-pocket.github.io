import { beforeEach, describe, expect, it } from 'vitest';
import { ensureFreshMetaProgress } from '../data/metaProgression';
import { adoptPet, createInitialSave, depositPetToStorage, normalizeGameSave } from './petEngine';
import {
  SAVE_CODE_PREFIX,
  buildSaveBundle,
  createAutoBackupSnapshot,
  deleteSaveSlot,
  encodeSaveCode,
  loadSaveSlotsVault,
  parseImportedSaveText,
  renameSaveSlot,
  saveCurrentToSlot,
  summarizeSaveBundle,
} from './saveManager';
import type { WorldCheckpointData } from './worldCheckpoint';

function installMemoryLocalStorage() {
  const map = new Map<string, string>();
  const storage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, String(v));
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
    clear: () => {
      map.clear();
    },
  };
  (globalThis as unknown as { window: { localStorage: typeof storage } }).window = {
    localStorage: storage,
  };
  return map;
}

describe('save normalization & saveManager vault', () => {
  beforeEach(() => {
    installMemoryLocalStorage();
  });

  it('preserves storedPets, meta, prefs, trainerProfile, and audio extras in normalizeGameSave', () => {
    const now = 1_750_000_000_000;
    let save = adoptPet(createInitialSave(now), 'pikachu', '皮卡丘', now).save;
    save = adoptPet(save, 'bulbasaur', '妙蛙种子', now + 100).save;
    const storedRes = depositPetToStorage(save, save.pets[1].id, now + 200);
    expect(storedRes.ok).toBe(true);
    save = {
      ...storedRes.save,
      cryEnabled: false,
      cryVolume: 45,
      combatSfxEnabled: false,
      prefs: { masterVolume: 65, worldDifficulty: 'hard' },
      trainerProfile: { name: '小智', title: '关都冠军', bio: '冲向世界！', badge: 'crown' },
      meta: {
        ...ensureFreshMetaProgress(undefined, now),
        stardust: 1234,
        activeHero: 'blue',
      },
    };

    const roundTripped = normalizeGameSave(JSON.parse(JSON.stringify(save)), now + 500);
    expect(roundTripped.pets).toHaveLength(1);
    expect(roundTripped.storedPets).toHaveLength(1);
    expect(roundTripped.storedPets![0].species).toBe('bulbasaur');
    expect(roundTripped.meta?.stardust).toBe(1234);
    expect(roundTripped.meta?.activeHero).toBe('blue');
    expect(roundTripped.trainerProfile?.name).toBe('小智');
    expect(roundTripped.prefs?.worldDifficulty).toBe('hard');
    expect(roundTripped.cryEnabled).toBe(false);
    expect(roundTripped.cryVolume).toBe(45);
    expect(roundTripped.combatSfxEnabled).toBe(false);
  });

  it('encodes & decodes UTF-8 PKP1 save codes and raw JSON cleanly with world checkpoints', () => {
    const now = 1_750_000_000_000;
    const base = adoptPet(createInitialSave(now), 'charmander', '小火龙', now).save;
    const cp: WorldCheckpointData = {
      mode: 'geo',
      cityId: 'tokyo',
      cityName: '东京市',
      lat: 35.6762,
      lng: 139.6503,
      x: 42,
      z: -18,
      facingAngle: 1.2,
      updatedAt: now,
    };
    const bundle = buildSaveBundle(
      {
        ...base,
        coins: 888,
        trainerProfile: { name: '旅行者小霞' },
      },
      cp,
      '东京冒险',
      now,
    );

    const code = encodeSaveCode(bundle);
    expect(code.startsWith(SAVE_CODE_PREFIX)).toBe(true);

    // Tolerates whitespace / line breaks from chat copy-paste
    const parsedCode = parseImportedSaveText(`  ${code.slice(0, 30)}\n${code.slice(30)}  `, now + 1000);
    expect(parsedCode.ok).toBe(true);
    if (parsedCode.ok) {
      expect(parsedCode.bundle.save.coins).toBe(888);
      expect(parsedCode.bundle.save.pets[0].name).toBe('小火龙');
      expect(parsedCode.bundle.worldCheckpoint?.cityId).toBe('tokyo');
      expect(parsedCode.summary.trainerName).toBe('旅行者小霞');
      expect(parsedCode.summary.cityName).toBe('东京市');
    }

    // Raw GameSave JSON also imports cleanly
    const rawRes = parseImportedSaveText(JSON.stringify(bundle.save), now + 2000);
    expect(rawRes.ok).toBe(true);
    if (rawRes.ok) {
      expect(rawRes.bundle.save.coins).toBe(888);
    }

    // Invalid input produces clear Chinese error
    const badRes = parseImportedSaveText('{"hello": "world"}');
    expect(badRes.ok).toBe(false);
  });

  it('manages 3 cartridge slots, renaming, deletion, and automatic safety backups', () => {
    const now = 1_750_000_000_000;
    const save1 = { ...adoptPet(createInitialSave(now), 'squirtle', '杰尼龟', now).save, coins: 500 };
    const res1 = saveCurrentToSlot('slot_1', save1, null, '主力存档', now);
    expect(res1.ok).toBe(true);
    expect(res1.vault.activeSlotId).toBe('slot_1');
    expect(res1.vault.slots.slot_1?.label).toBe('主力存档');

    const renamed = renameSaveSlot('slot_1', '水系通关档');
    expect(renamed.ok).toBe(true);
    expect(loadSaveSlotsVault().slots.slot_1?.label).toBe('水系通关档');

    const summary = summarizeSaveBundle(renamed.vault.slots.slot_1!.bundle);
    expect(summary.leadSpecies).toBe('squirtle');
    expect(summary.coins).toBe(500);

    createAutoBackupSnapshot('切换槽位前自动备份', save1, null, now + 500);
    const loadedVault = loadSaveSlotsVault();
    expect(loadedVault.autoBackup?.reason).toBe('切换槽位前自动备份');
    expect(loadedVault.autoBackup?.bundle.save.coins).toBe(500);

    deleteSaveSlot('slot_1');
    const afterDel = loadSaveSlotsVault();
    expect(afterDel.slots.slot_1).toBeNull();
    expect(afterDel.activeSlotId).toBeNull();
  });
});
