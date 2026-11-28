import { SAVE_SLOT_IDS, type SaveSlotId } from './saveManager';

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

export function getTabSessionSlotId(): SaveSlotId | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage?.getItem(TAB_SESSION_SLOT_KEY);
    if (raw && SAVE_SLOT_IDS.includes(raw as SaveSlotId)) {
      return raw as SaveSlotId;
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
    if (raw && SAVE_SLOT_IDS.includes(raw as SaveSlotId)) {
      return raw as SaveSlotId;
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

export function resolveInitialPreferredSlotId(): SaveSlotId {
  return getTabSessionSlotId() ?? getLastUsedSlotId();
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
    }
  }

  public getHeldSlotId(): SaveSlotId | null {
    return this.heldSlotId;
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
      const current = readSlotLockLease(slotId);
      if (current && current.tabId !== this.tabId && isLeaseFresh(current)) {
        // Another tab forcefully wrote its lease in fallback mode
        const lost = this.heldSlotId;
        this.releaseLock(true);
        if (lost) this.opts.onLockLost?.(lost, 'external_conflict');
        return;
      }
      this.writeOwnLease(slotId);
    }, LOCK_HEARTBEAT_MS);
  }

  private handlePageUnload = (): void => {
    this.releaseLock(false);
  };

  private handleStorageEvent = (e: StorageEvent): void => {
    if (!e.key || !e.key.startsWith(LOCK_LEASE_PREFIX)) return;
    const slotId = e.key.slice(LOCK_LEASE_PREFIX.length) as SaveSlotId;
    if (!SAVE_SLOT_IDS.includes(slotId)) return;

    // Detect external lease write on our currently held slot (fallback mode protection)
    if (this.heldSlotId === slotId && e.newValue) {
      try {
        const nextLease = JSON.parse(e.newValue) as Partial<SlotLockLease>;
        if (nextLease.tabId && nextLease.tabId !== this.tabId) {
          this.releaseLock(true);
          this.opts.onLockLost?.(slotId, 'external_conflict');
        }
      } catch {
        // ignore
      }
    }
    void this.emitLockSnapshot();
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

  public async emitLockSnapshot(): Promise<SlotLockMap> {
    const map = await this.queryAllSlotLocks();
    if (!this.disposed) {
      this.opts.onLocksChanged?.(map);
    }
    return map;
  }

  /** Queries exact live mutual-exclusion status for all 3 slots using Web Locks API + localStorage lease metadata */
  public async queryAllSlotLocks(now = Date.now()): Promise<SlotLockMap> {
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
            const sid = item.name.slice(WEB_LOCK_PREFIX.length) as SaveSlotId;
            if (SAVE_SLOT_IDS.includes(sid)) {
              webHeldSlots.add(sid);
            }
          }
        }
      } catch {
        usedWebLocksQuery = false;
      }
    }

    const result = {} as SlotLockMap;
    for (const sid of SAVE_SLOT_IDS) {
      const lease = readSlotLockLease(sid);
      if (this.heldSlotId === sid) {
        result[sid] = { slotId: sid, owner: 'mine', lease };
      } else if (usedWebLocksQuery) {
        if (webHeldSlots.has(sid)) {
          result[sid] = { slotId: sid, owner: 'other', lease };
        } else {
          // Clean up stale localStorage lease from a crashed tab if Web Lock is no longer held
          if (lease && lease.tabId !== this.tabId && !isLeaseFresh(lease, now)) {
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

  /** Attempts to acquire an exclusive lock on `slotId` without blocking; fails immediately if another window owns it */
  public async acquireSlotLock(
    slotId: SaveSlotId,
    trainerName?: string,
  ): Promise<AcquireSlotLockResult> {
    if (trainerName !== undefined) {
      this.heldTrainerName = trainerName;
    }

    if (this.heldSlotId === slotId) {
      this.writeOwnLease(slotId);
      setTabSessionSlotId(slotId);
      setLastUsedSlotId(slotId);
      void this.emitLockSnapshot();
      return { ok: true, slotId };
    }

    const prevSlot = this.heldSlotId;
    const prevRelease = this.heldWebLockRelease;

    // Try Web Locks API first (authoritative OS-managed lock immune to background-tab timer throttling!)
    if (
      typeof navigator !== 'undefined' &&
      navigator.locks &&
      typeof navigator.locks.request === 'function'
    ) {
      const acquired = await new Promise<boolean>((resolveAcquire) => {
        let settled = false;
        const finish = (ok: boolean) => {
          if (!settled) {
            settled = true;
            resolveAcquire(ok);
          }
        };

        navigator.locks
          .request(
            getWebLockName(slotId),
            { mode: 'exclusive', ifAvailable: true },
            (lock) => {
              if (!lock) {
                finish(false);
                return;
              }
              return new Promise<void>((releaseWebLock) => {
                // Release previous slot ONLY after we successfully hold the new slot lock
                if (prevSlot && prevSlot !== slotId) {
                  this.clearOwnLease(prevSlot);
                  this.postMsg({ type: 'LOCK_RELEASED', slotId: prevSlot, tabId: this.tabId });
                }
                if (prevRelease) {
                  prevRelease();
                }

                this.heldSlotId = slotId;
                this.heldWebLockRelease = releaseWebLock;
                this.writeOwnLease(slotId);
                this.startHeartbeat(slotId);
                setTabSessionSlotId(slotId);
                setLastUsedSlotId(slotId);
                this.postMsg({ type: 'LOCK_ACQUIRED', slotId, tabId: this.tabId });
                finish(true);
              });
            },
          )
          .catch(() => finish(false));
      });

      if (!acquired) {
        const conflictLease = readSlotLockLease(slotId);
        void this.emitLockSnapshot();
        return { ok: false, slotId, conflictLease };
      }

      void this.emitLockSnapshot();
      return { ok: true, slotId };
    }

    // Fallback (Vitest / non-Web-Locks environments): localStorage lease check + heartbeat
    const existing = readSlotLockLease(slotId);
    if (existing && existing.tabId !== this.tabId && isLeaseFresh(existing)) {
      void this.emitLockSnapshot();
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
    setLastUsedSlotId(slotId);
    this.postMsg({ type: 'LOCK_ACQUIRED', slotId, tabId: this.tabId });
    void this.emitLockSnapshot();
    return { ok: true, slotId };
  }

  /** Politely asks the other open window holding `slotId` to flush & release its lock, then acquires it cleanly */
  public async requestTakeoverSlotLock(
    slotId: SaveSlotId,
    trainerName?: string,
    timeoutMs = 1200,
  ): Promise<AcquireSlotLockResult> {
    // First try direct acquire in case the other tab already closed
    const direct = await this.acquireSlotLock(slotId, trainerName);
    if (direct.ok) return direct;

    // Ask the current holder to flush and yield via BroadcastChannel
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
      window.setTimeout(finish, timeoutMs);
    });

    // Retry acquire a couple of short intervals to let Web Lock release settle
    for (let attempt = 0; attempt < 5; attempt++) {
      const res = await this.acquireSlotLock(slotId, trainerName);
      if (res.ok) return res;
      await new Promise((r) => window.setTimeout(r, 70));
    }

    // Fallback takeover when BroadcastChannel isn't supported (no Web Lock held or non-BC browser)
    if (typeof navigator === 'undefined' || !navigator.locks) {
      try {
        window.localStorage?.removeItem(getLockLeaseKey(slotId));
      } catch {
        // ignore
      }
      return this.acquireSlotLock(slotId, trainerName);
    }

    return { ok: false, slotId, conflictLease: readSlotLockLease(slotId) };
  }

  public releaseLock(broadcast = true): void {
    const prevSlot = this.heldSlotId;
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
