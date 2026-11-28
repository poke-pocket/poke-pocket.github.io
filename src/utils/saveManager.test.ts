import { beforeEach, describe, expect, it } from 'vitest';
import { ensureFreshMetaProgress } from '../data/metaProgression';
import { adoptPet, createInitialSave, depositPetToStorage, normalizeGameSave } from './petEngine';
import {
  SAVE_CODE_PREFIX,
  allocateNextEmptySlotId,
  buildSaveBundle,
  createAutoBackupSnapshot,
  createPresetDebugSave,
  deleteSaveSlot,
  encodeSaveCode,
  formatSlotCode,
  getUrlSavePresetParam,
  isNamedSaveProfile,
  listPopulatedSlotIds,
  loadSaveSlotsVault,
  loadSlotSave,
  normalizeUrlSlotParam,
  parseImportedSaveText,
  persistSlotSave,
  renameSaveSlot,
  saveCurrentToSlot,
  summarizeSaveBundle,
} from './saveManager';
import {
  SaveSlotLockController,
  getLastUsedSlotId,
  getUrlSaveSlotId,
  resolveInitialPreferredSlotId,
  setLastUsedSlotId,
} from './saveSlotLock';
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
    get length() {
      return map.size;
    },
    key: (i: number) => Array.from(map.keys())[i] ?? null,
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
  // Reset any mocked navigator.locks between tests
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {},
  });
  return { localMap, sessionMap };
}

function installMockWebLocks() {
  const held = new Map<string, { abort: (err: Error) => void }>();
  const mockLocks = {
    async query() {
      return {
        held: Array.from(held.keys()).map((name) => ({ name, mode: 'exclusive' })),
        pending: [],
      };
    },
    request(
      name: string,
      opts: { ifAvailable?: boolean; steal?: boolean },
      cb: (lock: { name: string } | null) => Promise<void> | void,
    ): Promise<void> {
      return new Promise<void>((resolve, reject) => {
        // Defer microtask/macrotask like real Chrome navigator.locks to catch StrictMode dispose races!
        queueMicrotask(() => {
          if (held.has(name)) {
            if (opts.steal) {
              const prev = held.get(name)!;
              held.delete(name);
              prev.abort(Object.assign(new Error('Lock broken by another request with the steal option.'), { name: 'AbortError' }));
            } else if (opts.ifAvailable) {
              Promise.resolve(cb(null)).then(() => resolve(), reject);
              return;
            }
          }
          let broken = false;
          const entry = {
            abort: (err: Error) => {
              broken = true;
              reject(err);
            },
          };
          held.set(name, entry);
          Promise.resolve(cb({ name })).then(
            () => {
              if (held.get(name) === entry) held.delete(name);
              if (!broken) resolve();
            },
            (err) => {
              if (held.get(name) === entry) held.delete(name);
              if (!broken) reject(err);
            },
          );
        });
      });
    },
  };
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { locks: mockLocks },
  });
  return held;
}

describe('save normalization, unlimited per-slot isolation & multi-tab Web Locks', () => {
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
      { ...base, coins: 888, trainerProfile: { name: '旅行者小霞' } },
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
    expect(parseImportedSaveText('{"hello": "world"}').ok).toBe(false);
  });

  it('supports unlimited dynamic save slots, isolated checkpoints, and top empty slot allocation', () => {
    const now = 1_750_000_000_000;
    expect(allocateNextEmptySlotId()).toBe('slot_1');

    // Create 5 distinct slots cleanly beyond any 3-slot limit
    for (let i = 1; i <= 5; i++) {
      const nextId = allocateNextEmptySlotId();
      expect(nextId).toBe(`slot_${i}`);
      const s = { ...adoptPet(createInitialSave(now + i), 'squirtle', `伙伴${i}`, now + i).save, coins: i * 100 };
      const cp: WorldCheckpointData = {
        mode: 'geo',
        cityId: i % 2 === 0 ? 'beijing' : 'shanghai',
        x: i * 10,
        z: i * 20,
        facingAngle: 0,
        updatedAt: now + i * 1000,
      };
      const res = saveCurrentToSlot(nextId, s, cp, `冒险档0${i}`, now + i * 1000);
      expect(res.ok).toBe(true);
    }

    expect(listPopulatedSlotIds()).toHaveLength(5);
    expect(allocateNextEmptySlotId()).toBe('slot_6');
    expect(loadSlotSave('slot_5')?.coins).toBe(500);
    expect(loadWorldCheckpointForSlot('slot_4')?.cityId).toBe('beijing');

    // Conflicted tab write-gate blocks checkpoint overwrites
    setActiveWorldCheckpointSlot('slot_1');
    setWorldCheckpointWriteAllowed(false);
    saveWorldCheckpoint({ mode: 'geo', cityId: 'tokyo', x: 999, z: 999, facingAngle: 0, updatedAt: now });
    expect(loadWorldCheckpoint()?.cityId).toBe('shanghai');

    // Deleting slot_2 lets allocateNextEmptySlotId cleanly recycle slot_2
    deleteSaveSlot('slot_2');
    expect(listPopulatedSlotIds()).toHaveLength(4);
    expect(allocateNextEmptySlotId()).toBe('slot_2');

    const renamed = renameSaveSlot('slot_1', '水系通关档');
    expect(renamed.ok).toBe(true);
    expect(loadSaveSlotsVault().slots.slot_1?.label).toBe('水系通关档');
    expect(summarizeSaveBundle(renamed.vault.slots.slot_1!.bundle).leadSpecies).toBe('squirtle');

    createAutoBackupSnapshot('切换槽位前自动备份', loadSlotSave('slot_1')!, null, now + 9000);
    expect(loadSaveSlotsVault().autoBackup?.reason).toBe('切换槽位前自动备份');
  });

  it('prevents React StrictMode async-dispose Web Lock leaks and guarantees force steal takeover', async () => {
    const heldWebLocks = installMockWebLocks();
    const now = 1_750_000_000_000;
    const baseSave = adoptPet(createInitialSave(now), 'bulbasaur', '妙蛙种子', now).save;

    // 1. Simulate React StrictMode mount -> immediate dispose before async Web Lock grant -> 2nd mount!
    const strictCtrl1 = new SaveSlotLockController({ tabId: 'strict_1' });
    const pendingAcquire1 = strictCtrl1.acquireSlotLock('slot_1', '训练家');
    strictCtrl1.dispose(); // Disposed BEFORE queueMicrotask fires!
    const res1 = await pendingAcquire1;
    expect(res1.ok).toBe(false);
    expect(heldWebLocks.size).toBe(0); // ZERO leaked Web Lock!

    const strictCtrl2 = new SaveSlotLockController({ tabId: 'strict_2' });
    const res2 = await strictCtrl2.acquireSlotLock('slot_1', '训练家');
    expect(res2.ok).toBe(true);
    expect(heldWebLocks.size).toBe(1);

    // 2. Simulate an unresponsive/zombie lock holder (closed channel) — takeover MUST still succeed via { steal: true }!
    let stolenReason: string | null = null;
    const zombieCtrl = new SaveSlotLockController({
      tabId: 'zombie_tab',
      onLockLost: (_sid, reason) => {
        stolenReason = reason;
      },
    });
    const zRes = await zombieCtrl.acquireSlotLock('slot_2', '僵尸窗口');
    expect(zRes.ok).toBe(true);
    persistSlotSave('slot_2', { ...baseSave, coins: 4321 });

    // Break zombieCtrl's BroadcastChannel so polite takeover cannot reach it
    (zombieCtrl as unknown as { channel: { close: () => void } | null }).channel?.close();
    (zombieCtrl as unknown as { channel: null }).channel = null;

    const rescuer = new SaveSlotLockController({ tabId: 'rescuer_tab' });
    // Polite acquire sees conflict
    const blocked = await rescuer.acquireSlotLock('slot_2', '新窗口');
    expect(blocked.ok).toBe(false);

    // Force takeover breaks zombie Web Lock with { steal: true } and succeeds!
    const taken = await rescuer.requestTakeoverSlotLock('slot_2', '新窗口', 30);
    expect(taken.ok).toBe(true);
    expect(rescuer.getHeldSlotId()).toBe('slot_2');
    expect(stolenReason).toBe('taken_over');
    expect(loadSlotSave('slot_2')?.coins).toBe(4321);

    strictCtrl2.dispose();
    zombieCtrl.dispose();
    rescuer.dispose();
    await Promise.resolve();
    await Promise.resolve();
    expect(heldWebLocks.size).toBe(0);
  });

  it('eliminates synchronous React StrictMode & Vite HMR self-conflict races while strictly detecting real 2-tab conflicts', async () => {
    const heldWebLocks = installMockWebLocks();

    // 1. Exact React <StrictMode> synchronous Mount #1 -> Unmount #1 -> Mount #2 (NO await between them!)
    const strict1 = new SaveSlotLockController({ tabId: 'sm_1' });
    const p1 = strict1.acquireSlotLock('slot_1', '训练家', false, []);
    strict1.dispose();
    const strict2 = new SaveSlotLockController({ tabId: 'sm_2' });
    const p2 = strict2.acquireSlotLock('slot_1', '训练家', false, []);
    const [r1, r2] = await Promise.all([p1, p2]);
    expect(r1.ok).toBe(false);
    expect(r2.ok).toBe(true); // Mount #2 MUST succeed with ZERO false conflict!
    expect(strict2.getHeldSlotId()).toBe('slot_1');

    // 2. Exact Vite HMR reload: strict2 ALREADY holds slot_1 -> synchronous dispose() -> immediate hmrCtrl acquire (NO await!)
    strict2.dispose();
    const hmrCtrl = new SaveSlotLockController({ tabId: 'hmr_3' });
    const hmrRes = await hmrCtrl.acquireSlotLock('slot_1', '训练家', false, []);
    expect(hmrRes.ok).toBe(true); // MUST await dying in-tab lock release and succeed with ZERO false conflict!
    expect(hmrCtrl.getHeldSlotId()).toBe('slot_1');

    // 3. Genuine 2-tab conflict: hmrCtrl stays alive on slot_1, another live tab tries slot_1 -> MUST detect conflict!
    const otherTab = new SaveSlotLockController({ tabId: 'other_live_tab' });
    const conflictRes = await otherTab.acquireSlotLock('slot_1', '另一窗口', false, [10, 10]);
    expect(conflictRes.ok).toBe(false);
    const snap = await otherTab.queryAllSlotLocks(['slot_1']);
    expect(snap.slot_1?.owner).toBe('other'); // MUST accurately report 'other' (NOT 'free'!)

    // 4. Separate slot on otherTab works simultaneously with ZERO conflict
    const slot2Res = await otherTab.acquireSlotLock('slot_2', '另一窗口', false, []);
    expect(slot2Res.ok).toBe(true);
    const snapBoth = await otherTab.queryAllSlotLocks(['slot_1', 'slot_2']);
    expect(snapBoth.slot_1?.owner).toBe('other');
    expect(snapBoth.slot_2?.owner).toBe('mine');

    hmrCtrl.dispose();
    otherTab.dispose();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    expect(heldWebLocks.size).toBe(0);
  });

  it('supports isolated URL save parameters (?save=debug, ?save=2, ?preset=debug) without colliding with default slot_1', async () => {
    expect(normalizeUrlSlotParam('2')).toBe('slot_2');
    expect(normalizeUrlSlotParam('slot-3')).toBe('slot_3');
    expect(normalizeUrlSlotParam('debug')).toBe('debug');
    expect(isNamedSaveProfile('debug')).toBe(true);
    expect(formatSlotCode('debug')).toBe('URL · DEBUG');

    expect(getUrlSaveSlotId('?save=debug&preset=debug')).toBe('debug');
    expect(getUrlSavePresetParam('?save=debug&preset=debug')).toBe('debug');
    expect(resolveInitialPreferredSlotId('?slot=qa_map')).toEqual({
      slotId: 'qa_map',
      fromUrlParam: true,
    });

    // Acquiring a named URL debug slot must NEVER overwrite the user's default lastUsedSlotId (`slot_1`)
    setLastUsedSlotId('slot_1');
    const userTab = new SaveSlotLockController({ tabId: 'user_tab' });
    const debugTab = new SaveSlotLockController({ tabId: 'debug_tab' });

    const uLock = await userTab.acquireSlotLock('slot_1', '用户主档');
    const dLock = await debugTab.acquireSlotLock('debug', '调试档');
    expect(uLock.ok).toBe(true);
    expect(dLock.ok).toBe(true);
    expect(getLastUsedSlotId()).toBe('slot_1');

    const presetSave = createPresetDebugSave('debug');
    expect(presetSave.pets.length).toBe(4);
    expect(presetSave.coins).toBe(8888);
    persistSlotSave('debug', presetSave);
    expect(loadSlotSave('debug')?.coins).toBe(8888);
    expect(loadSlotSave('slot_1')).toBeNull();

    userTab.dispose();
    debugTab.dispose();
  });
});
