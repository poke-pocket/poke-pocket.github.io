import {
  isNamedSaveProfile,
  isValidSlotId,
  listPopulatedSlotIds,
  normalizeUrlSlotParam,
  type SaveSlotId,
} from './saveManager';

export interface SlotLockLease {
  slotId: SaveSlotId;
  tabId: string;
  acquiredAt: number;
  heartbeatAt: number;
  trainerName?: string;
}

export type SlotLockOwnerKind = 'free' | 'mine' | 'other';

export interface SlotLockStatusInfo {
  slotId: SaveSlotId;
  owner: SlotLockOwnerKind;
  lease: SlotLockLease | null;
}

export type SlotLockMap = Record<SaveSlotId, SlotLockStatusInfo>;

export interface AcquireSlotLockResult {
  ok: boolean;
  slotId: SaveSlotId;
  conflictLease?: SlotLockLease | null;
}

type LockChannelMsg =
  | { type: 'LOCK_ACQUIRED'; slotId: SaveSlotId; tabId: string }
  | { type: 'LOCK_RELEASED'; slotId: SaveSlotId; tabId: string }
  | { type: 'TAKEOVER_REQUEST'; slotId: SaveSlotId; fromTabId: string }
  | { type: 'TAKEOVER_RELEASED'; slotId: SaveSlotId; toTabId: string; fromTabId: string };

const LOCK_LEASE_PREFIX = 'poke_pocket_slot_lock_v1:';
const WEB_LOCK_PREFIX = 'poke_pocket_save_slot_lock:';
const LOCK_CHANNEL_NAME = 'poke_pocket_save_lock_bc_v1';
const TAB_SESSION_SLOT_KEY = 'poke_pocket_tab_active_slot_v1';
const LAST_USED_SLOT_KEY = 'poke_pocket_last_used_slot_v1';

export const LOCK_HEARTBEAT_MS = 2000;
export const LOCK_STALE_TTL_MS = 7500;

/** Global HMR cleanup handle so Vite module reloads never leave zombie Web Locks in this tab */
const HMR_CLEANUP_KEY = '__POKE_POCKET_SAVE_LOCK_CLEANUP_V2__';
/** Global in-tab Web Lock promise registry so React StrictMode & Vite HMR await dying locks before re-acquiring */
const IN_TAB_LOCK_REGISTRY_KEY = '__POKE_POCKET_IN_TAB_LOCKS_V3__';

interface InTabLockRecord {
  controller: SaveSlotLockController;
  slotId: SaveSlotId;
  done: Promise<void>;
  releasing: boolean;
}

function getInTabLockRegistry(): Set<InTabLockRecord> {
  const g = globalThis as Record<string, unknown>;
  if (!(g[IN_TAB_LOCK_REGISTRY_KEY] instanceof Set)) {
    g[IN_TAB_LOCK_REGISTRY_KEY] = new Set<InTabLockRecord>();
  }
  return g[IN_TAB_LOCK_REGISTRY_KEY] as Set<InTabLockRecord>;
}

function sleepMs(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && typeof window.setTimeout === 'function') {
      window.setTimeout(resolve, ms);
    } else {
      globalThis.setTimeout(resolve, ms);
    }
  });
}

function generateTabId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `tab_${crypto.randomUUID()}`;
  }
  return `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function getLockLeaseKey(slotId: SaveSlotId): string {
  return `${LOCK_LEASE_PREFIX}${slotId}`;
}

function getWebLockName(slotId: SaveSlotId): string {
  return `${WEB_LOCK_PREFIX}${slotId}`;
}

function getAllLockLeaseSlotIds(): SaveSlotId[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  const ls = window.localStorage;
  const keys =
    typeof ls.length === 'number' && typeof ls.key === 'function'
      ? Array.from({ length: ls.length }, (_, i) => ls.key(i)).filter((k): k is string => Boolean(k))
      : Object.keys(ls);
  const out: SaveSlotId[] = [];
  for (const k of keys) {
    if (k.startsWith(LOCK_LEASE_PREFIX)) {
      const sid = k.slice(LOCK_LEASE_PREFIX.length);
      if (isValidSlotId(sid)) out.push(sid);
    }
  }
  return out;
}

export function getTabSessionSlotId(): SaveSlotId | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage?.getItem(TAB_SESSION_SLOT_KEY);
    if (raw && isValidSlotId(raw)) {
      return raw;
    }
  } catch {
    // ignore
  }
  return null;
}

export function setTabSessionSlotId(slotId: SaveSlotId): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage?.setItem(TAB_SESSION_SLOT_KEY, slotId);
  } catch {
    // ignore
  }
}

export function getLastUsedSlotId(): SaveSlotId {
  if (typeof window === 'undefined') return 'slot_1';
  try {
    const raw = window.localStorage?.getItem(LAST_USED_SLOT_KEY);
    if (raw && isValidSlotId(raw)) {
      return raw;
    }
  } catch {
    // ignore
  }
  return 'slot_1';
}

export function setLastUsedSlotId(slotId: SaveSlotId): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage?.setItem(LAST_USED_SLOT_KEY, slotId);
  } catch {
    // ignore
  }
}

/**
 * Reads explicit save slot/profile from URL query params (`?save=...`, `?slot=...`, or `?profile=...`).
 * Supports numeric slots (`?save=2`, `?save=slot_2`), named isolated debug profiles (`?save=debug`),
 * or `?save=new` (auto-allocates a fresh slot and updates the URL).
 */
export function getUrlSaveSlotId(search?: string): SaveSlotId | null {
  const qs =
    search !== undefined
      ? search
      : typeof window !== 'undefined' && window.location
        ? window.location.search
        : '';
  if (!qs) return null;
  try {
    const params = new URLSearchParams(qs);
    const raw = params.get('save') ?? params.get('slot') ?? params.get('profile');
    return normalizeUrlSlotParam(raw);
  } catch {
    return null;
  }
}

export function hasExplicitUrlSaveParam(search?: string): boolean {
  const qs =
    search !== undefined
      ? search
      : typeof window !== 'undefined' && window.location
        ? window.location.search
        : '';
  if (!qs) return false;
  try {
    const params = new URLSearchParams(qs);
    return params.has('save') || params.has('slot') || params.has('profile');
  } catch {
    return false;
  }
}

export function syncUrlSaveSlotParam(slotId: SaveSlotId): void {
  if (typeof window === 'undefined' || !window.location || !window.history?.replaceState) return;
  try {
    const url = new URL(window.location.href);
    const hadExplicit =
      url.searchParams.has('save') ||
      url.searchParams.has('slot') ||
      url.searchParams.has('profile');
    if (!hadExplicit && !isNamedSaveProfile(slotId)) return;
    url.searchParams.delete('slot');
    url.searchParams.delete('profile');
    url.searchParams.set('save', slotId);
    window.history.replaceState(window.history.state, '', url.toString());
  } catch {
    // ignore history errors in sandboxed frames
  }
}

export function resolveInitialPreferredSlotId(search?: string): {
  slotId: SaveSlotId;
  fromUrlParam: boolean;
} {
  const urlSlot = getUrlSaveSlotId(search);
  if (urlSlot) {
    return { slotId: urlSlot, fromUrlParam: true };
  }
  const sessionSlot = getTabSessionSlotId();
  if (sessionSlot) {
    return { slotId: sessionSlot, fromUrlParam: false };
  }
  return { slotId: getLastUsedSlotId(), fromUrlParam: false };
}

export function readSlotLockLease(slotId: SaveSlotId): SlotLockLease | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(getLockLeaseKey(slotId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SlotLockLease>;
    if (
      typeof parsed.tabId === 'string' &&
      parsed.tabId.length > 0 &&
      typeof parsed.heartbeatAt === 'number' &&
      Number.isFinite(parsed.heartbeatAt)
    ) {
      return {
        slotId,
        tabId: parsed.tabId,
        acquiredAt: typeof parsed.acquiredAt === 'number' ? parsed.acquiredAt : parsed.heartbeatAt,
        heartbeatAt: parsed.heartbeatAt,
        trainerName: typeof parsed.trainerName === 'string' ? parsed.trainerName : undefined,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function isLeaseFresh(lease: SlotLockLease | null, now = Date.now()): boolean {
  if (!lease) return false;
  return now - lease.heartbeatAt < LOCK_STALE_TTL_MS;
}

export interface SaveSlotLockControllerOptions {
  tabId?: string;
  onLocksChanged?: (locks: SlotLockMap) => void;
  /** Called synchronously when another window asks to take over our held slot so we flush latest save before yielding */
  onBeforeYieldLock?: (slotId: SaveSlotId) => void;
  /** Called after our tab loses its lock (e.g. taken over by another window) */
  onLockLost?: (slotId: SaveSlotId, reason: 'taken_over' | 'external_conflict') => void;
}

export class SaveSlotLockController {
  public readonly tabId: string;
  private heldSlotId: SaveSlotId | null = null;
  private heldTrainerName = '';
  private heldWebLockRelease: (() => void) | null = null;
  private acquireSeq = 0;
  private heartbeatTimer: number | null = null;
  private channel: BroadcastChannel | null = null;
  private takeoverResolvers = new Map<SaveSlotId, Array<() => void>>();
  private opts: SaveSlotLockControllerOptions;
  private disposed = false;

  constructor(opts: SaveSlotLockControllerOptions = {}) {
    this.tabId = opts.tabId ?? generateTabId();
    this.opts = opts;

    if (typeof window !== 'undefined') {
      if (typeof BroadcastChannel !== 'undefined') {
        try {
          this.channel = new BroadcastChannel(LOCK_CHANNEL_NAME);
          this.channel.onmessage = (ev: MessageEvent<LockChannelMsg>) => {
            this.handleChannelMessage(ev.data);
          };
        } catch {
          this.channel = null;
        }
      }
      window.addEventListener('storage', this.handleStorageEvent);
      window.addEventListener('pagehide', this.handlePageUnload);
      window.addEventListener('beforeunload', this.handlePageUnload);

      // Register for clean HMR teardown in dev mode
      if (!opts.tabId) {
        const g = globalThis as Record<string, unknown>;
        const prevCleanup = g[HMR_CLEANUP_KEY];
        if (typeof prevCleanup === 'function') {
          try {
            (prevCleanup as () => void)();
          } catch {
            // ignore
          }
        }
        g[HMR_CLEANUP_KEY] = () => this.dispose();
      }
    }
  }

  public getHeldSlotId(): SaveSlotId | null {
    return this.heldSlotId;
  }

  public isDisposed(): boolean {
    return this.disposed;
  }

  private markOwnInTabLocksReleasing(): void {
    const registry = getInTabLockRegistry();
    for (const rec of registry) {
      if (rec.controller === this) {
        rec.releasing = true;
      }
    }
  }

  private async waitForDyingInTabLocks(slotId: SaveSlotId): Promise<void> {
    // Loop in case multiple StrictMode/HMR cleanups settle sequentially
    for (let round = 0; round < 4; round++) {
      const registry = getInTabLockRegistry();
      const dying: Promise<void>[] = [];
      for (const rec of registry) {
        if (
          rec.slotId === slotId &&
          rec.controller !== this &&
          (rec.releasing || rec.controller.isDisposed())
        ) {
          dying.push(rec.done);
        }
      }
      if (dying.length === 0) return;
      await Promise.allSettled(dying);
    }
  }

  public updateTrainerName(name: string): void {
    this.heldTrainerName = name;
    if (this.heldSlotId) {
      this.writeOwnLease(this.heldSlotId);
    }
  }

  private postMsg(msg: LockChannelMsg): void {
    try {
      this.channel?.postMessage(msg);
    } catch {
      // ignore closed channel
    }
  }

  private writeOwnLease(slotId: SaveSlotId): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const now = Date.now();
    const existing = readSlotLockLease(slotId);
    const lease: SlotLockLease = {
      slotId,
      tabId: this.tabId,
      acquiredAt: existing?.tabId === this.tabId ? existing.acquiredAt : now,
      heartbeatAt: now,
      trainerName: this.heldTrainerName || undefined,
    };
    try {
      window.localStorage.setItem(getLockLeaseKey(slotId), JSON.stringify(lease));
    } catch {
      // ignore quota error
    }
  }

  private clearOwnLease(slotId: SaveSlotId): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      const current = readSlotLockLease(slotId);
      if (current && current.tabId === this.tabId) {
        window.localStorage.removeItem(getLockLeaseKey(slotId));
      }
    } catch {
      // ignore
    }
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private startHeartbeat(slotId: SaveSlotId): void {
    this.stopHeartbeat();
    if (typeof window === 'undefined') return;
    this.heartbeatTimer = window.setInterval(() => {
      if (this.disposed || this.heldSlotId !== slotId) return;
      // Only use localStorage lease polling for conflict detection in environments without W3C Web Locks.
      // When holding an exclusive Web Lock, navigator.locks itself guarantees single-tab ownership.
      if (!this.heldWebLockRelease) {
        const current = readSlotLockLease(slotId);
        if (current && current.tabId !== this.tabId && isLeaseFresh(current)) {
          const lost = this.heldSlotId;
          this.releaseLock(true);
          if (lost) this.opts.onLockLost?.(lost, 'external_conflict');
          return;
        }
      }
      this.writeOwnLease(slotId);
    }, LOCK_HEARTBEAT_MS);
  }

  private handlePageUnload = (): void => {
    this.releaseLock(false);
  };

  private handleStorageEvent = (e: StorageEvent): void => {
    if (!e.key) return;
    if (e.key.startsWith(LOCK_LEASE_PREFIX)) {
      const slotId = e.key.slice(LOCK_LEASE_PREFIX.length);
      if (!isValidSlotId(slotId)) return;

      // Detect another window taking over / stealing our active slot lease
      if (this.heldSlotId === slotId && e.newValue) {
        try {
          const nextLease = JSON.parse(e.newValue) as Partial<SlotLockLease>;
          if (nextLease.tabId && nextLease.tabId !== this.tabId) {
            this.releaseLock(false);
            this.opts.onLockLost?.(slotId, 'taken_over');
          }
        } catch {
          // ignore
        }
      }
      void this.emitLockSnapshot();
      return;
    }

    // Refresh slot lists when another tab creates/renames/deletes a slot
    if (
      e.key.startsWith('pocket_paw_slot_save_v2:') ||
      e.key.startsWith('pocket_paw_slot_meta_v2:')
    ) {
      void this.emitLockSnapshot();
    }
  };

  private handleChannelMessage(msg: LockChannelMsg | null | undefined): void {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'TAKEOVER_REQUEST') {
      if (msg.fromTabId === this.tabId) return;
      if (this.heldSlotId === msg.slotId) {
        const lostSlot = this.heldSlotId;
        try {
          this.opts.onBeforeYieldLock?.(lostSlot);
        } catch {
          // ensure lock still yields cleanly
        }
        this.releaseLock(true);
        this.postMsg({
          type: 'TAKEOVER_RELEASED',
          slotId: lostSlot,
          toTabId: msg.fromTabId,
          fromTabId: this.tabId,
        });
        this.opts.onLockLost?.(lostSlot, 'taken_over');
        void this.emitLockSnapshot();
      }
      return;
    }

    if (msg.type === 'TAKEOVER_RELEASED') {
      const waiting = this.takeoverResolvers.get(msg.slotId);
      if (waiting && waiting.length > 0) {
        this.takeoverResolvers.delete(msg.slotId);
        waiting.forEach((fn) => fn());
      }
      void this.emitLockSnapshot();
      return;
    }

    if (msg.type === 'LOCK_ACQUIRED' || msg.type === 'LOCK_RELEASED') {
      if (msg.tabId !== this.tabId) {
        void this.emitLockSnapshot();
      }
    }
  }

  public async emitLockSnapshot(extraSlotIds: SaveSlotId[] = []): Promise<SlotLockMap> {
    const map = await this.queryAllSlotLocks(extraSlotIds);
    if (!this.disposed) {
      this.opts.onLocksChanged?.(map);
    }
    return map;
  }

  /** Queries exact live mutual-exclusion status across ALL populated and active slots dynamically */
  public async queryAllSlotLocks(
    extraSlotIds: SaveSlotId[] = [],
    now = Date.now(),
  ): Promise<SlotLockMap> {
    const webHeldSlots = new Set<SaveSlotId>();
    let usedWebLocksQuery = false;

    if (
      typeof navigator !== 'undefined' &&
      navigator.locks &&
      typeof navigator.locks.query === 'function'
    ) {
      try {
        const snapshot = await navigator.locks.query();
        usedWebLocksQuery = true;
        for (const item of snapshot.held ?? []) {
          if (item.name && item.name.startsWith(WEB_LOCK_PREFIX)) {
            const sid = item.name.slice(WEB_LOCK_PREFIX.length);
            if (isValidSlotId(sid)) {
              webHeldSlots.add(sid);
            }
          }
        }
      } catch {
        usedWebLocksQuery = false;
      }
    }

    const allKnown = new Set<SaveSlotId>([
      'slot_1',
      ...listPopulatedSlotIds(),
      ...getAllLockLeaseSlotIds(),
      ...webHeldSlots,
      ...extraSlotIds,
    ]);
    if (this.heldSlotId) allKnown.add(this.heldSlotId);

    const result: SlotLockMap = {};
    for (const sid of allKnown) {
      const lease = readSlotLockLease(sid);
      if (this.heldSlotId === sid) {
        result[sid] = { slotId: sid, owner: 'mine', lease };
      } else if (usedWebLocksQuery) {
        if (webHeldSlots.has(sid)) {
          result[sid] = { slotId: sid, owner: 'other', lease };
        } else {
          if (lease && lease.tabId !== this.tabId) {
            try {
              window.localStorage?.removeItem(getLockLeaseKey(sid));
            } catch {
              // ignore
            }
          }
          result[sid] = { slotId: sid, owner: 'free', lease: null };
        }
      } else {
        if (lease && lease.tabId !== this.tabId && isLeaseFresh(lease, now)) {
          result[sid] = { slotId: sid, owner: 'other', lease };
        } else {
          result[sid] = { slotId: sid, owner: 'free', lease: null };
        }
      }
    }
    return result;
  }

  /**
   * Acquires an exclusive lock on `slotId`.
   * - Awaits any dying/disposed same-tab Web Locks first (fixes React StrictMode & Vite HMR self-conflict races!).
   * - `steal = false` (default): uses `ifAvailable: true` with short transient retries (handles rapid F5 reload IPC teardown).
   * - `steal = true`: uses W3C Web Locks `{ steal: true }` to forcibly break any live/zombie lock after polite flush.
   */
  public async acquireSlotLock(
    slotId: SaveSlotId,
    trainerName?: string,
    steal = false,
    transientRetryDelaysMs: number[] = [80, 160],
  ): Promise<AcquireSlotLockResult> {
    if (this.disposed) {
      return { ok: false, slotId };
    }
    if (trainerName !== undefined) {
      this.heldTrainerName = trainerName;
    }

    if (this.heldSlotId === slotId) {
      this.writeOwnLease(slotId);
      setTabSessionSlotId(slotId);
      if (!hasExplicitUrlSaveParam() && !isNamedSaveProfile(slotId)) {
        setLastUsedSlotId(slotId);
      }
      void this.emitLockSnapshot([slotId]);
      return { ok: true, slotId };
    }

    const mySeq = ++this.acquireSeq;

    if (
      typeof navigator !== 'undefined' &&
      navigator.locks &&
      typeof navigator.locks.request === 'function'
    ) {
      const attemptOnce = async (): Promise<boolean> => {
        await this.waitForDyingInTabLocks(slotId);
        if (this.disposed || mySeq !== this.acquireSeq) {
          return false;
        }

        const prevSlot = this.heldSlotId;
        const prevRelease = this.heldWebLockRelease;
        const lockOpts: LockOptions = steal
          ? { mode: 'exclusive', steal: true }
          : { mode: 'exclusive', ifAvailable: true };

        return new Promise<boolean>((resolveAcquire) => {
          let settled = false;
          const finish = (ok: boolean) => {
            if (!settled) {
              settled = true;
              resolveAcquire(ok);
            }
          };

          const registry = getInTabLockRegistry();
          let record: InTabLockRecord | null = null;

          const reqPromise = navigator.locks
            .request(getWebLockName(slotId), lockOpts, (lock) => {
              // CRITICAL StrictMode / HMR leak guard: if disposed or superseded before grant, NEVER hold the lock!
              if (!lock || this.disposed || mySeq !== this.acquireSeq) {
                if (record) record.releasing = true;
                finish(false);
                return;
              }
              return new Promise<void>((releaseWebLock) => {
                if (this.disposed || mySeq !== this.acquireSeq) {
                  if (record) record.releasing = true;
                  releaseWebLock();
                  finish(false);
                  return;
                }
                if (prevSlot && prevSlot !== slotId) {
                  this.clearOwnLease(prevSlot);
                  this.postMsg({ type: 'LOCK_RELEASED', slotId: prevSlot, tabId: this.tabId });
                }
                if (prevRelease) {
                  prevRelease();
                }

                this.heldSlotId = slotId;
                this.heldWebLockRelease = () => {
                  if (record) record.releasing = true;
                  releaseWebLock();
                };
                this.writeOwnLease(slotId);
                this.startHeartbeat(slotId);
                setTabSessionSlotId(slotId);
                if (!hasExplicitUrlSaveParam() && !isNamedSaveProfile(slotId)) {
                  setLastUsedSlotId(slotId);
                }
                this.postMsg({ type: 'LOCK_ACQUIRED', slotId, tabId: this.tabId });
                finish(true);
              });
            })
            .catch((err: unknown) => {
              if (record) record.releasing = true;
              // If another window stole our Web Lock with { steal: true }, AbortError fires here!
              const isAbort =
                err instanceof Error && (err.name === 'AbortError' || /broken|stolen/i.test(err.message));
              if (isAbort && !this.disposed && this.heldSlotId === slotId) {
                this.releaseLock(false);
                this.opts.onLockLost?.(slotId, 'taken_over');
              }
              finish(false);
            });

          const donePromise = reqPromise.then(
            () => undefined,
            () => undefined,
          );
          record = {
            controller: this,
            slotId,
            done: donePromise,
            releasing: this.disposed,
          };
          registry.add(record);
          void donePromise.finally(() => {
            if (record) registry.delete(record);
          });
        });
      };

      let acquired = await attemptOnce();
      if (!acquired && !steal && !this.disposed && mySeq === this.acquireSeq) {
        for (const delayMs of transientRetryDelaysMs) {
          await sleepMs(delayMs);
          if (this.disposed || mySeq !== this.acquireSeq) break;
          acquired = await attemptOnce();
          if (acquired) break;
        }
      }

      if (!acquired) {
        const conflictLease = readSlotLockLease(slotId);
        void this.emitLockSnapshot([slotId]);
        return { ok: false, slotId, conflictLease };
      }

      void this.emitLockSnapshot([slotId]);
      return { ok: true, slotId };
    }

    const prevSlot = this.heldSlotId;

    // Fallback (Vitest / environments without navigator.locks)
    const existing = readSlotLockLease(slotId);
    if (!steal && existing && existing.tabId !== this.tabId && isLeaseFresh(existing)) {
      void this.emitLockSnapshot([slotId]);
      return { ok: false, slotId, conflictLease: existing };
    }

    if (prevSlot && prevSlot !== slotId) {
      this.clearOwnLease(prevSlot);
      this.postMsg({ type: 'LOCK_RELEASED', slotId: prevSlot, tabId: this.tabId });
    }
    this.heldSlotId = slotId;
    this.writeOwnLease(slotId);
    this.startHeartbeat(slotId);
    setTabSessionSlotId(slotId);
    if (!hasExplicitUrlSaveParam() && !isNamedSaveProfile(slotId)) {
      setLastUsedSlotId(slotId);
    }
    this.postMsg({ type: 'LOCK_ACQUIRED', slotId, tabId: this.tabId });
    void this.emitLockSnapshot([slotId]);
    return { ok: true, slotId };
  }

  /**
   * Takeover flow:
   * 1. Try polite acquire first (instant if other tab already closed).
   * 2. Send TAKEOVER_REQUEST over BroadcastChannel so a live other tab flushes its latest save and yields cleanly.
   * 3. If still held (e.g. zombie / throttled / non-responding lock), use Web Locks `{ steal: true }` so takeover ALWAYS succeeds!
   */
  public async requestTakeoverSlotLock(
    slotId: SaveSlotId,
    trainerName?: string,
    politeTimeoutMs = 450,
  ): Promise<AcquireSlotLockResult> {
    const direct = await this.acquireSlotLock(slotId, trainerName, false, []);
    if (direct.ok) return direct;

    // Ask any live holder tab to flush latest progress & yield gracefully
    await new Promise<void>((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        resolve();
      };
      const list = this.takeoverResolvers.get(slotId) ?? [];
      list.push(finish);
      this.takeoverResolvers.set(slotId, list);
      this.postMsg({ type: 'TAKEOVER_REQUEST', slotId, fromTabId: this.tabId });
      window.setTimeout(finish, politeTimeoutMs);
    });

    const politeRetry = await this.acquireSlotLock(slotId, trainerName, false, [40]);
    if (politeRetry.ok) return politeRetry;

    // Guaranteed takeover via W3C Web Locks `{ steal: true }` (or lease overwrite in fallback mode)
    return this.acquireSlotLock(slotId, trainerName, true, []);
  }

  public releaseLock(broadcast = true): void {
    const prevSlot = this.heldSlotId;
    this.acquireSeq++;
    this.markOwnInTabLocksReleasing();
    this.stopHeartbeat();
    this.heldSlotId = null;

    if (prevSlot) {
      this.clearOwnLease(prevSlot);
    }
    if (this.heldWebLockRelease) {
      const rel = this.heldWebLockRelease;
      this.heldWebLockRelease = null;
      rel();
    }
    if (prevSlot && broadcast) {
      this.postMsg({ type: 'LOCK_RELEASED', slotId: prevSlot, tabId: this.tabId });
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.markOwnInTabLocksReleasing();
    this.releaseLock(true);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', this.handleStorageEvent);
      window.removeEventListener('pagehide', this.handlePageUnload);
      window.removeEventListener('beforeunload', this.handlePageUnload);
    }
    try {
      this.channel?.close();
    } catch {
      // ignore
    }
    this.channel = null;
  }
}

const viteHot = (import.meta as unknown as { hot?: { dispose: (cb: () => void) => void } }).hot;
if (viteHot) {
  viteHot.dispose(() => {
    const g = globalThis as Record<string, unknown>;
    const cleanup = g[HMR_CLEANUP_KEY];
    if (typeof cleanup === 'function') {
      try {
        (cleanup as () => void)();
      } catch {
        // ignore
      }
      g[HMR_CLEANUP_KEY] = null;
    }
  });
}
