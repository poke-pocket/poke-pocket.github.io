import type { WorldDestructionSnapshotV1 } from '../world3d/worldDestructionState3D';

/**
 * Async IndexedDB persistence for per-slot, per-world sparse terrain destruction deltas
 * (craters, scorched/frozen/wet stamps, felled trees & shattered boulders).
 *
 * - Isolated by `${slotId}::${worldScope}` (e.g. `slot_1::overland` or `slot_1::rogue:123_456`)
 * - Zero main-thread blocking during 120 FPS gameplay; also caches latest snapshot in memory
 *   so synchronous save exports (`SaveBundleV1`) can include world scars cleanly!
 * - Safe fallback in Node/Vitest/private-mode environments where `indexedDB` is unavailable.
 */

const DB_NAME = 'poke_pocket_world_destruction_v1';
const DB_VERSION = 1;
const STORE_NAME = 'world_deltas';

interface StoredDeltaEntry {
  key: string;
  slotId: string;
  worldScope: string;
  snapshot: WorldDestructionSnapshotV1;
  updatedAtMs: number;
}

const memoryMirror = new Map<string, WorldDestructionSnapshotV1>();
let dbPromise: Promise<IDBDatabase | null> | null = null;

function makeDeltaKey(slotId: string, worldScope: string): string {
  return `${slotId.trim() || 'slot_1'}::${worldScope.trim() || 'overland'}`;
}

function openDestructionDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'key' });
          store.createIndex('bySlot', 'slotId', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

/** Synchronous cache lookup used by SaveBundleV1 export (always up to date for active world) */
export function getCachedWorldDestructionSnapshot(
  slotId: string,
  worldScope = 'overland',
): WorldDestructionSnapshotV1 | null {
  return memoryMirror.get(makeDeltaKey(slotId, worldScope)) ?? null;
}

export async function loadWorldDestructionForSlot(
  slotId: string,
  worldScope = 'overland',
): Promise<WorldDestructionSnapshotV1 | null> {
  const key = makeDeltaKey(slotId, worldScope);
  const db = await openDestructionDb();
  if (!db) {
    return memoryMirror.get(key) ?? null;
  }
  return new Promise<WorldDestructionSnapshotV1 | null>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => {
        const entry = req.result as StoredDeltaEntry | undefined;
        const snap = entry?.snapshot ?? memoryMirror.get(key) ?? null;
        if (snap) memoryMirror.set(key, snap);
        resolve(snap);
      };
      req.onerror = () => resolve(memoryMirror.get(key) ?? null);
    } catch {
      resolve(memoryMirror.get(key) ?? null);
    }
  });
}

export async function saveWorldDestructionForSlot(
  slotId: string,
  snapshot: WorldDestructionSnapshotV1,
): Promise<boolean> {
  const scope = snapshot.worldScope || 'overland';
  const key = makeDeltaKey(slotId, scope);
  memoryMirror.set(key, snapshot);

  const db = await openDestructionDb();
  if (!db) return true;

  return new Promise<boolean>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const entry: StoredDeltaEntry = {
        key,
        slotId: slotId.trim() || 'slot_1',
        worldScope: scope,
        snapshot,
        updatedAtMs: snapshot.savedAtMs || Date.now(),
      };
      store.put(entry);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function clearWorldDestructionForSlot(
  slotId: string,
  worldScope?: string,
): Promise<void> {
  const cleanSlot = slotId.trim() || 'slot_1';
  if (worldScope) {
    const key = makeDeltaKey(cleanSlot, worldScope);
    memoryMirror.delete(key);
    const db = await openDestructionDb();
    if (!db) return;
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
    return;
  }

  for (const k of Array.from(memoryMirror.keys())) {
    if (k.startsWith(`${cleanSlot}::`)) memoryMirror.delete(k);
  }
  const db = await openDestructionDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const idx = store.index('bySlot');
      const cursorReq = idx.openCursor(IDBKeyRange.only(cleanSlot));
      cursorReq.onsuccess = () => {
        const cursor = cursorReq.result;
        if (cursor) {
          cursor.delete();
          cursor.continue();
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
