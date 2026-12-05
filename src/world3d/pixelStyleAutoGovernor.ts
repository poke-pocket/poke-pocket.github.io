import type { PixelStyleBenchmarkResult, PixelStyleTierId } from '../types/pet';

export const AUTO_TIER_LADDER: readonly PixelStyleTierId[] = ['off', 'light', 'standard', 'ultra'] as const;

export interface AutoGovernorStatus {
  tier: PixelStyleTierId;
  smoothedFps: number;
  cooldownRemainingSec: number;
  lastChangeReason: 'init' | 'downgrade' | 'upgrade' | 'emergency' | 'manual_seed';
}

let latestLiveAutoStatus: AutoGovernorStatus | null = null;
const autoStatusListeners = new Set<(s: AutoGovernorStatus) => void>();

export function publishPixelStyleAutoStatus(status: AutoGovernorStatus): void {
  latestLiveAutoStatus = status;
  autoStatusListeners.forEach((cb) => cb(status));
}

export function getLatestPixelStyleAutoStatus(): AutoGovernorStatus | null {
  return latestLiveAutoStatus;
}

export function subscribePixelStyleAutoStatus(cb: (s: AutoGovernorStatus) => void): () => void {
  autoStatusListeners.add(cb);
  if (latestLiveAutoStatus) cb(latestLiveAutoStatus);
  return () => {
    autoStatusListeners.delete(cb);
  };
}

export interface AutoGovernorOptions {
  initialTier?: PixelStyleTierId;
  /** Sustained seconds below lowFpsThreshold before downgrading one rung (default: 6s) */
  downgradeHoldSec?: number;
  /** Sustained seconds above highFpsThreshold before upgrading one rung (default: 18s) */
  upgradeHoldSec?: number;
  /** Cooldown seconds after a downgrade before any further adjustment (default: 25s) */
  downgradeCooldownSec?: number;
  /** Cooldown seconds after an upgrade before any further adjustment (default: 35s) */
  upgradeCooldownSec?: number;
  /** Extra lock duration preventing immediate re-upgrade to a rung we just failed (default: 60s) */
  ceilingLockSec?: number;
}

/**
 * Lightweight hardware heuristic used only when no Benchmark has been run yet.
 * Prevents weak phones from stuttering on frame 1 before the FPS window fills.
 */
export function estimateInitialAutoTier(
  lastBenchmark?: PixelStyleBenchmarkResult | null,
  powerSaver?: boolean,
  graphicsQuality?: 'high' | 'medium' | 'low',
): PixelStyleTierId {
  if (powerSaver) return 'light';
  if (lastBenchmark) return lastBenchmark.recommendedTier;

  if (typeof navigator !== 'undefined') {
    const ua = navigator.userAgent || '';
    const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
    const cores = navigator.hardwareConcurrency || 4;
    const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory || 4;
    if (isMobile) {
      if (cores <= 4 || mem <= 3 || graphicsQuality === 'low') return 'light';
      return 'standard';
    }
    if (graphicsQuality === 'low') return 'light';
    if (cores >= 8 && mem >= 8 && graphicsQuality === 'high') return 'standard';
  }
  return graphicsQuality === 'low' ? 'light' : 'standard';
}

/**
 * Hysteresis & Cooldown Anti-Thrashing Adaptive Quality Governor for PixelStyle `'auto'` mode.
 *
 * Guarantees smooth visual stability (no rapid flickering between quality levels):
 * - Ignores background-tab frame spikes (`dt > 0.25s`)
 * - Asymmetric hold windows: 6s sustained low FPS to downgrade vs 18s sustained high FPS to upgrade
 * - Long post-switch cooldowns (25s after downgrade, 35s after upgrade)
 * - 60s ceiling lock on a tier that caused frame drops so it never oscillates!
 */
export class PixelStyleAutoGovernor {
  private rungIndex: number;
  private emaFrameMs = 16.67;
  private lowHoldSec = 0;
  private highHoldSec = 0;
  private emergencyHoldSec = 0;
  private cooldownSec = 8; // Brief warmup grace after entering 3D world
  private ceilingRung = AUTO_TIER_LADDER.length - 1;
  private ceilingLockSec = 0;
  private lastReason: AutoGovernorStatus['lastChangeReason'] = 'init';

  private readonly downgradeHoldSec: number;
  private readonly upgradeHoldSec: number;
  private readonly downgradeCooldownSec: number;
  private readonly upgradeCooldownSec: number;
  private readonly ceilingLockDurationSec: number;

  constructor(opts: AutoGovernorOptions = {}) {
    const initTier = opts.initialTier ?? 'standard';
    const idx = AUTO_TIER_LADDER.indexOf(initTier);
    this.rungIndex = idx >= 0 ? idx : 2;
    this.downgradeHoldSec = opts.downgradeHoldSec ?? 6;
    this.upgradeHoldSec = opts.upgradeHoldSec ?? 18;
    this.downgradeCooldownSec = opts.downgradeCooldownSec ?? 25;
    this.upgradeCooldownSec = opts.upgradeCooldownSec ?? 35;
    this.ceilingLockDurationSec = opts.ceilingLockSec ?? 60;
  }

  public seedFromTier(tier: PixelStyleTierId): void {
    const idx = AUTO_TIER_LADDER.indexOf(tier);
    if (idx < 0) return;
    this.rungIndex = idx;
    this.ceilingRung = AUTO_TIER_LADDER.length - 1;
    this.ceilingLockSec = 0;
    this.lowHoldSec = 0;
    this.highHoldSec = 0;
    this.emergencyHoldSec = 0;
    this.cooldownSec = 10;
    this.lastReason = 'manual_seed';
  }

  public getStatus(): AutoGovernorStatus {
    return {
      tier: AUTO_TIER_LADDER[this.rungIndex],
      smoothedFps: Math.round(1000 / Math.max(4, this.emaFrameMs)),
      cooldownRemainingSec: Math.max(0, Math.round(this.cooldownSec)),
      lastChangeReason: this.lastReason,
    };
  }

  public getTier(): PixelStyleTierId {
    return AUTO_TIER_LADDER[this.rungIndex];
  }

  /**
   * Feed real wall-clock frame delta in seconds. Returns `true` if the active tier changed.
   */
  public sample(rawFrameSec: number, fpsLimit: 0 | 30 | 60 | 90 | 120 = 0): boolean {
    // Ignore tab-switch / modal-pause spikes completely and grant a short grace period
    if (!Number.isFinite(rawFrameSec) || rawFrameSec <= 0.001 || rawFrameSec > 0.25) {
      this.lowHoldSec = 0;
      this.emergencyHoldSec = 0;
      this.cooldownSec = Math.max(this.cooldownSec, 4);
      return false;
    }

    const frameMs = rawFrameSec * 1000;
    // Smooth EMA (~1.2s time constant) so single GC pauses don't spook the governor
    const alpha = Math.min(0.25, rawFrameSec * 1.4);
    this.emaFrameMs = this.emaFrameMs * (1 - alpha) + frameMs * alpha;
    const fps = 1000 / Math.max(4, this.emaFrameMs);

    if (this.ceilingLockSec > 0) {
      this.ceilingLockSec = Math.max(0, this.ceilingLockSec - rawFrameSec);
      if (this.ceilingLockSec === 0) {
        this.ceilingRung = AUTO_TIER_LADDER.length - 1;
      }
    }

    if (this.cooldownSec > 0) {
      this.cooldownSec = Math.max(0, this.cooldownSec - rawFrameSec);
      return false;
    }

    const targetCap = fpsLimit > 0 ? Math.min(60, fpsLimit) : 60;
    const lowThreshold = targetCap <= 30 ? 23 : 38;
    const highThreshold = targetCap <= 30 ? 28.5 : 55;
    const emergencyThreshold = targetCap <= 30 ? 15 : 19;

    // Emergency severe stutter drop (2s below 19fps) -> drop up to 2 rungs immediately
    if (fps < emergencyThreshold && this.rungIndex > 0) {
      this.emergencyHoldSec += rawFrameSec;
      this.highHoldSec = 0;
      if (this.emergencyHoldSec >= 2.2) {
        this.ceilingRung = Math.max(0, this.rungIndex - 1);
        this.ceilingLockSec = this.ceilingLockDurationSec;
        this.rungIndex = Math.max(0, this.rungIndex - 2);
        this.cooldownSec = this.downgradeCooldownSec;
        this.lowHoldSec = 0;
        this.emergencyHoldSec = 0;
        this.lastReason = 'emergency';
        return true;
      }
    } else {
      this.emergencyHoldSec = Math.max(0, this.emergencyHoldSec - rawFrameSec * 2);
    }

    // Sustained low FPS -> step down 1 rung
    if (fps < lowThreshold && this.rungIndex > 0) {
      this.lowHoldSec += rawFrameSec;
      this.highHoldSec = 0;
      if (this.lowHoldSec >= this.downgradeHoldSec) {
        this.ceilingRung = Math.max(0, this.rungIndex - 1);
        this.ceilingLockSec = this.ceilingLockDurationSec;
        this.rungIndex -= 1;
        this.cooldownSec = this.downgradeCooldownSec;
        this.lowHoldSec = 0;
        this.lastReason = 'downgrade';
        return true;
      }
      return false;
    }

    // Sustained smooth high FPS -> gently step up 1 rung (respecting ceiling lock!)
    if (fps >= highThreshold && this.rungIndex < this.ceilingRung) {
      this.highHoldSec += rawFrameSec;
      this.lowHoldSec = Math.max(0, this.lowHoldSec - rawFrameSec * 2);
      if (this.highHoldSec >= this.upgradeHoldSec) {
        this.rungIndex += 1;
        this.cooldownSec = this.upgradeCooldownSec;
        this.highHoldSec = 0;
        this.lastReason = 'upgrade';
        return true;
      }
      return false;
    }

    // Comfort zone: decay both accumulators cleanly
    this.lowHoldSec = Math.max(0, this.lowHoldSec - rawFrameSec);
    this.highHoldSec = Math.max(0, this.highHoldSec - rawFrameSec * 0.5);
    return false;
  }
}
