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
  loadSlotSave,
  parseImportedSaveText,
  persistSlotSave,
  renameSaveSlot,
  saveCurrentToSlot,
  summarizeSaveBundle,
} from './saveManager';
import { SaveSlotLockController } from './saveSlotLock';
import {
  loadWorldCheckpoint,
  loadWorldCheckpointForSlot,
  saveWorldCheckpoint,
  setActiveWorldCheckpointSlot,
  setWorldCheckpointWriteAllowed,
  type WorldCheckpointData,
} from './worldCheckpoint';

function installMemoryBrowserEnv() {
  const localMap = new Map<string, string>();
  const sessionMap = new Map<string, string>();
  const listeners = new Map<string, Set<(...args: unknown[]) => void>>();

  const makeStorage = (map: Map<string, string>) => ({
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
  });

  const mockWindow = {
    localStorage: makeStorage(localMap),
    sessionStorage: makeStorage(sessionMap),
    setInterval: globalThis.setInterval.bind(globalThis),
    clearInterval: globalThis.clearInterval.bind(globalThis),
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
    addEventListener: (ev: string, fn: (...args: unknown[]) => void) => {
      const set = listeners.get(ev) ?? new Set();
      set.add(fn);
      listeners.set(ev, set);
    },
    removeEventListener: (ev: string, fn: (...args: unknown[]) => void) => {
      listeners.get(ev)?.delete(fn);
    },
  };

  // In-memory BroadcastChannel hub so two SaveSlotLockController instances can talk like two real tabs
  const channels = new Set<MockBroadcastChannel>();
  class MockBroadcastChannel {
    public onmessage: ((ev: { data: unknown }) => void) | null = null;
    constructor(public readonly name: string) {
      channels.add(this);
    }
    postMessage(data: unknown) {
      for (const ch of channels) {
        if (ch !== this && ch.name === this.name) {
          ch.onmessage?.({ data });
        }
      }
    }
    close() {
      channels.delete(this);
    }
  }

  (globalThis as unknown as { window: typeof mockWindow }).window = mockWindow;
  (globalThis as unknown as { BroadcastChannel: typeof MockBroadcastChannel }).BroadcastChannel =
    MockBroadcastChannel;
  return { localMap, sessionMap };
}

describe('save normalization, per-slot isolation & multi-tab exclusive locks', () => {
  beforeEach(() => {
    installMemoryBrowserEnv();
    setActiveWorldCheckpointSlot('slot_1');
    setWorldCheckpointWriteAllowed(true);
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

    const parsedCode = parseImportedSaveText(`  ${code.slice(0, 30)}\n${code.slice(30)}  `, now + 1000);
    expect(parsedCode.ok).toBe(true);
    if (parsedCode.ok) {
      expect(parsedCode.bundle.save.coins).toBe(888);
      expect(parsedCode.bundle.save.pets[0].name).toBe('小火龙');
      expect(parsedCode.bundle.worldCheckpoint?.cityId).toBe('tokyo');
      expect(parsedCode.summary.trainerName).toBe('旅行者小霞');
      expect(parsedCode.summary.cityName).toBe('东京市');
    }

    const rawRes = parseImportedSaveText(JSON.stringify(bundle.save), now + 2000);
    expect(rawRes.ok).toBe(true);
    if (rawRes.ok) {
      expect(rawRes.bundle.save.coins).toBe(888);
    }

    const badRes = parseImportedSaveText('{"hello": "world"}');
    expect(badRes.ok).toBe(false);
  });

  it('isolates per-slot saves and world checkpoints cleanly across slots', () => {
    const now = 1_750_000_000_000;
    const save1 = { ...adoptPet(createInitialSave(now), 'squirtle', '杰尼龟', now).save, coins: 500 };
    const save2 = { ...adoptPet(createInitialSave(now), 'pikachu', '皮卡丘', now).save, coins: 999 };

    const cp1: WorldCheckpointData = { mode: 'geo', cityId: 'shanghai', x: 10, z: 20, facingAngle: 0, updatedAt: now };
    const cp2: WorldCheckpointData = { mode: 'geo', cityId: 'beijing', x: -30, z: 45, facingAngle: 1, updatedAt: now };

    const res1 = saveCurrentToSlot('slot_1', save1, cp1, '上海档', now);
    const res2 = saveCurrentToSlot('slot_2', save2, cp2, '北京档', now);
    expect(res1.ok).toBe(true);
    expect(res2.ok).toBe(true);

    expect(loadSlotSave('slot_1')?.coins).toBe(500);
    expect(loadSlotSave('slot_2')?.coins).toBe(999);
    expect(loadWorldCheckpointForSlot('slot_1')?.cityId).toBe('shanghai');
    expect(loadWorldCheckpointForSlot('slot_2')?.cityId).toBe('beijing');

    // Conflicted tab write-gate blocks checkpoint overwrites
    setActiveWorldCheckpointSlot('slot_1');
    setWorldCheckpointWriteAllowed(false);
    saveWorldCheckpoint({ ...cp1, cityId: 'tokyo', x: 999, z: 999 });
    expect(loadWorldCheckpoint()?.cityId).toBe('shanghai');

    // Renaming, auto-backup & deletion affect only target slot
    const renamed = renameSaveSlot('slot_1', '水系通关档');
    expect(renamed.ok).toBe(true);
    expect(loadSaveSlotsVault().slots.slot_1?.label).toBe('水系通关档');
    expect(summarizeSaveBundle(renamed.vault.slots.slot_1!.bundle).leadSpecies).toBe('squirtle');

    createAutoBackupSnapshot('切换槽位前自动备份', save1, cp1, now + 500);
    expect(loadSaveSlotsVault().autoBackup?.reason).toBe('切换槽位前自动备份');

    deleteSaveSlot('slot_1');
    expect(loadSaveSlotsVault().slots.slot_1).toBeNull();
    expect(loadSaveSlotsVault().slots.slot_2?.bundle.save.coins).toBe(999);
  });

  it('enforces strict mutual exclusion across two tabs and supports clean flush-and-takeover', async () => {
    const now = 1_750_000_000_000;
    const tab1Save = { ...adoptPet(createInitialSave(now), 'bulbasaur', '妙蛙种子', now).save, coins: 777 };
    let tab1Flushed = false;
    let tab1LostReason: string | null = null;

    const tab1 = new SaveSlotLockController({
      tabId: 'tab_A',
      onBeforeYieldLock: (slotId) => {
        tab1Flushed = true;
        persistSlotSave(slotId, { ...tab1Save, coins: 888 });
      },
      onLockLost: (_slotId, reason) => {
        tab1LostReason = reason;
      },
    });
    const tab2 = new SaveSlotLockController({ tabId: 'tab_B' });

    try {
      // Tab A acquires slot_1
      const a1 = await tab1.acquireSlotLock('slot_1', '训练家A');
      expect(a1.ok).toBe(true);
      expect(tab1.getHeldSlotId()).toBe('slot_1');

      // Tab B trying slot_1 is immediately rejected with conflict!
      const b1 = await tab2.acquireSlotLock('slot_1', '训练家B');
      expect(b1.ok).toBe(false);
      expect(b1.conflictLease?.tabId).toBe('tab_A');

      // Tab B sees slot_1 as 'other' and slot_2 as 'free'
      const locksFromB = await tab2.queryAllSlotLocks();
      expect(locksFromB.slot_1.owner).toBe('other');
      expect(locksFromB.slot_2.owner).toBe('free');

      // Tab B switches cleanly to slot_2 -> BOTH tabs run simultaneously without conflict!
      const b2 = await tab2.acquireSlotLock('slot_2', '训练家B');
      expect(b2.ok).toBe(true);
      expect(tab1.getHeldSlotId()).toBe('slot_1');
      expect(tab2.getHeldSlotId()).toBe('slot_2');

      // Tab B requests takeover of slot_1 -> Tab A flushes latest state (888 coins), yields lock, and receives taken_over event!
      const bTake = await tab2.requestTakeoverSlotLock('slot_1', '训练家B');
      expect(bTake.ok).toBe(true);
      expect(tab1Flushed).toBe(true);
      expect(tab1LostReason).toBe('taken_over');
      expect(tab1.getHeldSlotId()).toBeNull();
      expect(tab2.getHeldSlotId()).toBe('slot_1');
      expect(loadSlotSave('slot_1')?.coins).toBe(888);
    } finally {
      tab1.dispose();
      tab2.dispose();
    }
  });
});
