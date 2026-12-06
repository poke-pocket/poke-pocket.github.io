import { POKEDEX_ORDER, SPECIES_CATALOG, getGrowthStage } from '../data/catalog';
import { ensureFreshMetaProgress } from '../data/metaProgression';
import { WORLD_CITIES } from '../data/worldTour';
import { DEFAULT_TRAINER_PROFILE, type GameSave, type GrowthStage, type SpeciesId } from '../types/pet';
import { isDevVirtualPetId } from './devMode';
import {
  SAVE_STORAGE_KEY,
  adoptPet,
  createInitialSave,
  getActivePet,
  normalizeGameSave,
} from './petEngine';
import {
  clearWorldCheckpointForSlot,
  loadWorldCheckpointForSlot,
  saveWorldCheckpointForSlot,
  type WorldCheckpointData,
} from './worldCheckpoint';
import {
  clearWorldDestructionForSlot,
  getCachedWorldDestructionSnapshot,
  saveWorldDestructionForSlot,
} from './worldDestructionStore';
import type { WorldDestructionSnapshotV1 } from '../world3d/worldDestructionState3D';

export type SaveSlotId = string;

export const SAVE_SLOTS_STORAGE_KEY = 'pocket_paw_save_slots_v1';
export const SAVE_CODE_PREFIX = 'PKP1:';

const SLOT_SAVE_PREFIX = 'pocket_paw_slot_save_v2:';
const SLOT_META_PREFIX = 'pocket_paw_slot_meta_v2:';
const AUTO_BACKUP_KEY = 'pocket_paw_auto_backup_v2';
const ACTIVE_SLOT_META_KEY = 'pocket_paw_active_slot_v2';

export interface SaveBundleV1 {
  format: 'poke-pocket-save';
  schemaVersion: 1;
  exportedAt: number;
  label?: string;
  save: GameSave;
  worldCheckpoint: WorldCheckpointData | null;
  worldDestruction?: WorldDestructionSnapshotV1 | null;
}

export interface SaveSlotRecord {
  slotId: SaveSlotId;
  label: string;
  savedAt: number;
  bundle: SaveBundleV1;
}

export interface AutoBackupRecord {
  reason: string;
  savedAt: number;
  bundle: SaveBundleV1;
}

export interface SaveSlotsVault {
  version: 1;
  activeSlotId: SaveSlotId | null;
  slotIds: SaveSlotId[];
  slots: Record<SaveSlotId, SaveSlotRecord | null>;
  autoBackup: AutoBackupRecord | null;
}

export interface SaveBundleSummary {
  trainerName: string;
  trainerTitle: string;
  leadSpecies: SpeciesId | null;
  leadName: string;
  leadLevel: number;
  leadStage: GrowthStage;
  partyCount: number;
  storedCount: number;
  totalPets: number;
  pokedexCount: number;
  pokedexTotal: number;
  coins: number;
  stardust: number;
  badgeCount: number;
  achievementCount: number;
  cityName: string;
  savedAt: number;
  byteSize: number;
}

export type ParseImportResult =
  | { ok: true; bundle: SaveBundleV1; summary: SaveBundleSummary }
  | { ok: false; error: string };

interface SlotMetaEntry {
  label: string;
  savedAt: number;
}

const NUMERIC_SLOT_RE = /^slot_([1-9]\d*)$/;
const NAMED_SLOT_RE = /^[a-z][a-z0-9_-]{0,23}$/;
const RESERVED_SLOT_NAMES = new Set(['new', 'auto', 'default', 'null', 'undefined']);

export function isNumericSlotId(id: string): boolean {
  return NUMERIC_SLOT_RE.test(id);
}

export function isNamedSaveProfile(id: string): boolean {
  return !NUMERIC_SLOT_RE.test(id) && NAMED_SLOT_RE.test(id) && !RESERVED_SLOT_NAMES.has(id);
}

export function isValidSlotId(id: string): boolean {
  return isNumericSlotId(id) || isNamedSaveProfile(id);
}

/**
 * Normalizes a raw URL `?save=...` / `?slot=...` value into a canonical SaveSlotId.
 * - `"1"`, `"2"`, `"slot_2"`, `"slot-2"` -> `"slot_1"`, `"slot_2"`
 * - `"debug"`, `"qa_card"`, `"agent-1"` -> `"debug"`, `"qa_card"`, `"agent-1"`
 * - `"new"` -> allocates next unused numeric slot (`slot_N`)
 */
export function normalizeUrlSlotParam(raw: string | null | undefined): SaveSlotId | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;
  if (trimmed === 'new') {
    return allocateNextEmptySlotId();
  }
  if (/^[1-9]\d*$/.test(trimmed)) {
    return `slot_${Number.parseInt(trimmed, 10)}`;
  }
  const dashNumeric = /^slot[-_]([1-9]\d*)$/.exec(trimmed);
  if (dashNumeric) {
    return `slot_${Number.parseInt(dashNumeric[1], 10)}`;
  }
  const cleaned = trimmed.replace(/[^a-z0-9_-]/g, '').slice(0, 24);
  if (isValidSlotId(cleaned)) {
    return cleaned;
  }
  return null;
}

export function getUrlSavePresetParam(search?: string): 'debug' | 'starter' | null {
  const qs =
    search !== undefined
      ? search
      : typeof window !== 'undefined' && window.location
        ? window.location.search
        : '';
  if (!qs) return null;
  try {
    const params = new URLSearchParams(qs);
    const preset = (params.get('preset') || params.get('seed') || '').trim().toLowerCase();
    if (preset === 'debug' || preset === 'rich') return 'debug';
    if (preset === 'starter') return 'starter';
  } catch {
    // ignore
  }
  return null;
}

/** Creates a ready-to-test isolated debug save (used ONLY when `?save=<name>&preset=debug` opens an empty slot) */
export function createPresetDebugSave(
  preset: 'debug' | 'starter' = 'debug',
  now = Date.now(),
): GameSave {
  let s = createInitialSave(now);
  s = adoptPet(s, 'pikachu', '皮卡丘', now).save;
  if (preset === 'starter') {
    return {
      ...s,
      trainerProfile: {
        name: '测试训练家',
        title: '调试体验官',
        bio: '通过 URL 参数启动的独立测试存档。',
        badge: 'sparkle',
      },
      meta: ensureFreshMetaProgress(s.meta, now),
    };
  }

  s = adoptPet(s, 'bulbasaur', '妙蛙种子', now + 10).save;
  s = adoptPet(s, 'charmander', '小火龙', now + 20).save;
  s = adoptPet(s, 'squirtle', '杰尼龟', now + 30).save;
  const leveledPets = s.pets.map((p, idx) => ({
    ...p,
    level: idx === 0 ? 28 : idx === 1 ? 16 : 20,
    xp: 220,
    happiness: 95,
    hunger: 92,
    cleanliness: 95,
    energy: 95,
    health: 100,
  }));
  const meta = ensureFreshMetaProgress(s.meta, now);
  return {
    ...s,
    coins: 8888,
    pets: leveledPets,
    activePetId: leveledPets[0]?.id ?? null,
    discoveredSpecies: Array.from(
      new Set<SpeciesId>([
        ...s.discoveredSpecies,
        'pikachu',
        'bulbasaur',
        'charmander',
        'squirtle',
        'eevee',
        'gastly',
        'dratini',
        'mew',
      ]),
    ),
    trainerProfile: {
      name: '调试训练家',
      title: '独立测试专员',
      bio: '通过 URL 参数隔离运行的调试存档，不会干扰正式进度。',
      badge: 'sparkle',
    },
    meta: {
      ...meta,
      stardust: 1200,
    },
  };
}

export function getSlotIndex(slotId: SaveSlotId): number {
  const m = NUMERIC_SLOT_RE.exec(slotId);
  return m ? Number.parseInt(m[1], 10) : 0;
}

export function formatSlotCode(slotId: SaveSlotId): string {
  const num = getSlotIndex(slotId);
  if (num > 0) {
    return `SLOT ${String(num).padStart(2, '0')}`;
  }
  return `URL · ${slotId.toUpperCase()}`;
}

export function getDefaultSlotLabel(slotId: SaveSlotId): string {
  const num = getSlotIndex(slotId);
  if (num > 0) {
    return `卡带存档 ${String(num).padStart(2, '0')}`;
  }
  const isDebugName = /(debug|dev|test|qa|agent)/i.test(slotId);
  return isDebugName ? `调试存档 · ${slotId}` : `独立存档 · ${slotId}`;
}

export function buildSaveSlotUrl(slotId: SaveSlotId, preset?: 'debug' | 'starter'): string {
  if (typeof window === 'undefined' || !window.location) {
    return `?save=${encodeURIComponent(slotId)}${preset ? `&preset=${preset}` : ''}`;
  }
  const url = new URL(window.location.href);
  url.searchParams.delete('slot');
  url.searchParams.delete('profile');
  url.searchParams.set('save', slotId);
  if (preset) {
    url.searchParams.set('preset', preset);
  } else {
    url.searchParams.delete('preset');
    url.searchParams.delete('seed');
  }
  return url.toString();
}

function getSlotSaveKey(slotId: SaveSlotId): string {
  return `${SLOT_SAVE_PREFIX}${slotId}`;
}

function getSlotMetaKey(slotId: SaveSlotId): string {
  return `${SLOT_META_PREFIX}${slotId}`;
}

function getAllLocalStorageKeys(): string[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  const ls = window.localStorage;
  if (typeof ls.length === 'number' && typeof ls.key === 'function') {
    const keys: string[] = [];
    for (let i = 0; i < ls.length; i++) {
      const k = ls.key(i);
      if (k) keys.push(k);
    }
    return keys;
  }
  // Fallback for simple mock localStorage objects
  return Object.keys(ls);
}

function sanitizeCheckpoint(raw: unknown): WorldCheckpointData | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const parsed = raw as Partial<WorldCheckpointData>;
  if (
    typeof parsed.x !== 'number' ||
    typeof parsed.z !== 'number' ||
    !Number.isFinite(parsed.x) ||
    !Number.isFinite(parsed.z)
  ) {
    return null;
  }
  return {
    mode: parsed.mode === 'procedural' ? 'procedural' : 'geo',
    cityId: typeof parsed.cityId === 'string' && parsed.cityId ? parsed.cityId : 'shanghai',
    cityName: typeof parsed.cityName === 'string' ? parsed.cityName : undefined,
    lat: typeof parsed.lat === 'number' && Number.isFinite(parsed.lat) ? parsed.lat : undefined,
    lng: typeof parsed.lng === 'number' && Number.isFinite(parsed.lng) ? parsed.lng : undefined,
    x: parsed.x,
    z: parsed.z,
    facingAngle:
      typeof parsed.facingAngle === 'number' && Number.isFinite(parsed.facingAngle)
        ? parsed.facingAngle
        : 0,
    updatedAt:
      typeof parsed.updatedAt === 'number' && Number.isFinite(parsed.updatedAt)
        ? parsed.updatedAt
        : Date.now(),
  };
}

function stripDevPets(save: GameSave): GameSave {
  const realPets = save.pets.filter((p) => !isDevVirtualPetId(p.id));
  const realStored = (save.storedPets ?? []).filter((p) => !isDevVirtualPetId(p.id));
  const nextActive =
    save.activePetId && realPets.some((p) => p.id === save.activePetId)
      ? save.activePetId
      : realPets[0]?.id ?? null;
  return {
    ...save,
    pets: realPets,
    ...(realStored.length > 0 ? { storedPets: realStored } : { storedPets: undefined }),
    activePetId: nextActive,
  };
}

function looksLikeRawGameSave(obj: Record<string, unknown>): boolean {
  return (
    Array.isArray(obj.pets) &&
    (typeof obj.coins === 'number' ||
      typeof obj.version === 'number' ||
      Array.isArray(obj.discoveredSpecies) ||
      typeof obj.inventory === 'object')
  );
}

/**
 * One-time automatic migration from legacy single-key save (`pocket_paw_save_v1`)
 * and v1 vault (`pocket_paw_save_slots_v1`) into isolated per-slot keys so multiple tabs
 * playing different slots NEVER touch the same localStorage key!
 */
export function ensurePerSlotStorageMigrated(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const existingKeys = getAllLocalStorageKeys();
    const hasAnyV2Slot = existingKeys.some((k) => k.startsWith(SLOT_SAVE_PREFIX));

    // 1. Migrate legacy v1 vault slots if present and v2 keys aren't populated yet
    const legacyVaultRaw = window.localStorage.getItem(SAVE_SLOTS_STORAGE_KEY);
    if (!hasAnyV2Slot && legacyVaultRaw) {
      const parsed = JSON.parse(legacyVaultRaw) as Partial<SaveSlotsVault>;
      if (parsed.slots && typeof parsed.slots === 'object') {
        for (const [sid, rec] of Object.entries(parsed.slots)) {
          if (
            isValidSlotId(sid) &&
            rec &&
            rec.bundle &&
            rec.bundle.save &&
            looksLikeRawGameSave(rec.bundle.save as unknown as Record<string, unknown>)
          ) {
            const cleanSave = stripDevPets(normalizeGameSave(rec.bundle.save));
            window.localStorage.setItem(getSlotSaveKey(sid), JSON.stringify(cleanSave));
            window.localStorage.setItem(
              getSlotMetaKey(sid),
              JSON.stringify({
                label: (rec.label || getDefaultSlotLabel(sid)).slice(0, 24),
                savedAt: rec.savedAt || rec.bundle.exportedAt || Date.now(),
              } satisfies SlotMetaEntry),
            );
            const cp = sanitizeCheckpoint(rec.bundle.worldCheckpoint);
            if (cp) saveWorldCheckpointForSlot(sid, cp);
          }
        }
      }
      if (parsed.autoBackup && parsed.autoBackup.bundle && !window.localStorage.getItem(AUTO_BACKUP_KEY)) {
        window.localStorage.setItem(AUTO_BACKUP_KEY, JSON.stringify(parsed.autoBackup));
      }
    }

    // 2. If slot_1 still has no v2 key, seamlessly adopt legacy single-key `pocket_paw_save_v1`
    if (window.localStorage.getItem(getSlotSaveKey('slot_1')) === null) {
      const legacySingle = window.localStorage.getItem(SAVE_STORAGE_KEY);
      if (legacySingle) {
        const parsed = JSON.parse(legacySingle) as Record<string, unknown>;
        if (looksLikeRawGameSave(parsed)) {
          const cleanSave = stripDevPets(normalizeGameSave(parsed));
          window.localStorage.setItem(getSlotSaveKey('slot_1'), JSON.stringify(cleanSave));
          window.localStorage.setItem(
            getSlotMetaKey('slot_1'),
            JSON.stringify({
              label: getDefaultSlotLabel('slot_1'),
              savedAt: Date.now(),
            } satisfies SlotMetaEntry),
          );
          const legacyCp = loadWorldCheckpointForSlot('slot_1');
          if (legacyCp) saveWorldCheckpointForSlot('slot_1', legacyCp);
        }
      }
    }
  } catch {
    // Ignore corrupt legacy data gracefully
  }
}

/** Returns all currently populated slot IDs, sorted by last saved time descending (newest first) */
export function listPopulatedSlotIds(): SaveSlotId[] {
  ensurePerSlotStorageMigrated();
  const ids: SaveSlotId[] = [];
  for (const k of getAllLocalStorageKeys()) {
    if (k.startsWith(SLOT_SAVE_PREFIX)) {
      const sid = k.slice(SLOT_SAVE_PREFIX.length);
      if (isValidSlotId(sid)) ids.push(sid);
    }
  }
  ids.sort((a, b) => {
    const ma = readSlotMeta(a)?.savedAt ?? 0;
    const mb = readSlotMeta(b)?.savedAt ?? 0;
    if (mb !== ma) return mb - ma;
    return getSlotIndex(a) - getSlotIndex(b);
  });
  return ids;
}

/** Allocates the next unused slot ID (unlimited expansion: slot_1, slot_2, slot_3, slot_4, ...) */
export function allocateNextEmptySlotId(extraExcludedIds: SaveSlotId[] = []): SaveSlotId {
  ensurePerSlotStorageMigrated();
  const occupied = new Set<string>([...listPopulatedSlotIds(), ...extraExcludedIds]);
  let idx = 1;
  while (occupied.has(`slot_${idx}`)) {
    idx++;
  }
  return `slot_${idx}`;
}

export function buildSaveBundle(
  save: GameSave,
  worldCheckpoint: WorldCheckpointData | null,
  label?: string,
  now = Date.now(),
  worldDestruction?: WorldDestructionSnapshotV1 | null,
): SaveBundleV1 {
  const cleanSave = stripDevPets(normalizeGameSave(JSON.parse(JSON.stringify(save)), now));
  const cleanCp = worldCheckpoint
    ? sanitizeCheckpoint(JSON.parse(JSON.stringify(worldCheckpoint)))
    : null;
  const activeSlotForExport =
    (typeof window !== 'undefined' && window.localStorage?.getItem(ACTIVE_SLOT_META_KEY)) || 'slot_1';
  const activeDestruction =
    worldDestruction !== undefined
      ? worldDestruction
      : getCachedWorldDestructionSnapshot(activeSlotForExport, 'overland');
  return {
    format: 'poke-pocket-save',
    schemaVersion: 1,
    exportedAt: now,
    ...(label && label.trim() ? { label: label.trim().slice(0, 24) } : {}),
    save: cleanSave,
    worldCheckpoint: cleanCp,
    ...(activeDestruction ? { worldDestruction: activeDestruction } : {}),
  };
}

function resolveCityLabel(save: GameSave, cp: WorldCheckpointData | null): string {
  if (cp?.cityName && cp.cityName.trim()) {
    return cp.cityName.trim();
  }
  const cityId = cp?.cityId || save.meta?.worldTour?.currentCityId || 'shanghai';
  const found = WORLD_CITIES.find((c) => c.id === cityId);
  if (found) return found.name;
  return '上海';
}

export function summarizeSaveBundle(bundle: SaveBundleV1): SaveBundleSummary {
  const save = bundle.save;
  const activePet = getActivePet(save);
  const leadSpecies = activePet && activePet.species in SPECIES_CATALOG ? activePet.species : null;
  const leadLevel = activePet?.level ?? 0;
  const leadStage: GrowthStage = leadSpecies ? getGrowthStage(leadLevel, leadSpecies) : 'baby';
  const partyCount = save.pets.length;
  const storedCount = save.storedPets?.length ?? 0;
  const trainerName = save.trainerProfile?.name?.trim() || DEFAULT_TRAINER_PROFILE.name;
  const trainerTitle = save.trainerProfile?.title?.trim() || DEFAULT_TRAINER_PROFILE.title;
  const stardust = save.meta?.stardust ?? 0;
  const badgeCount =
    (save.meta?.worldTour?.clearedCityGyms?.length ?? 0) +
    (save.meta?.unlockedBadges?.length ?? 0);
  const jsonText = JSON.stringify(bundle);
  const byteSize =
    typeof TextEncoder !== 'undefined'
      ? new TextEncoder().encode(jsonText).length
      : jsonText.length;

  return {
    trainerName,
    trainerTitle,
    leadSpecies,
    leadName: activePet?.name || '暂无领队',
    leadLevel,
    leadStage,
    partyCount,
    storedCount,
    totalPets: partyCount + storedCount,
    pokedexCount: save.discoveredSpecies.length,
    pokedexTotal: POKEDEX_ORDER.length,
    coins: save.coins,
    stardust,
    badgeCount,
    achievementCount: save.unlockedAchievements.length,
    cityName: resolveCityLabel(save, bundle.worldCheckpoint),
    savedAt: bundle.exportedAt,
    byteSize,
  };
}

function utf8ToBase64(str: string): string {
  if (typeof TextEncoder !== 'undefined' && typeof btoa === 'function') {
    const bytes = new TextEncoder().encode(str);
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
  }
  return Buffer.from(str, 'utf8').toString('base64');
}

function base64ToUtf8(b64: string): string {
  const normalized = b64.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
  if (typeof TextDecoder !== 'undefined' && typeof atob === 'function') {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  }
  return Buffer.from(padded, 'base64').toString('utf8');
}

export function encodeSaveCode(bundle: SaveBundleV1): string {
  return `${SAVE_CODE_PREFIX}${utf8ToBase64(JSON.stringify(bundle))}`;
}

export function parseImportedSaveText(rawInput: string, now = Date.now()): ParseImportResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, error: '请先粘贴存档码或选择 .json 存档文件。' };
  }

  let jsonText = trimmed;
  if (trimmed.startsWith(SAVE_CODE_PREFIX)) {
    try {
      jsonText = base64ToUtf8(trimmed.slice(SAVE_CODE_PREFIX.length));
    } catch {
      return { ok: false, error: '存档码解码失败，请确认是否完整复制了整段 PKP1: 字符。' };
    }
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: '存档格式无法解析（非有效 JSON 或 PKP1 存档码）。' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: '存档内容结构异常，无法导入。' };
  }

  const rec = parsed as Record<string, unknown>;

  if (rec.format === 'poke-pocket-save' && rec.save && typeof rec.save === 'object') {
    const rawSaveObj = rec.save as Record<string, unknown>;
    if (!looksLikeRawGameSave(rawSaveObj)) {
      return { ok: false, error: '存档包内的训练家数据不完整，无法导入。' };
    }
    const normalizedSave = normalizeGameSave(rawSaveObj, now);
    const cp = sanitizeCheckpoint(rec.worldCheckpoint);
    const rawDestruct =
      rec.worldDestruction &&
      typeof rec.worldDestruction === 'object' &&
      (rec.worldDestruction as WorldDestructionSnapshotV1).version === 1
        ? (rec.worldDestruction as WorldDestructionSnapshotV1)
        : null;
    const bundle: SaveBundleV1 = {
      format: 'poke-pocket-save',
      schemaVersion: 1,
      exportedAt:
        typeof rec.exportedAt === 'number' && Number.isFinite(rec.exportedAt)
          ? rec.exportedAt
          : now,
      ...(typeof rec.label === 'string' && rec.label.trim()
        ? { label: rec.label.trim().slice(0, 24) }
        : {}),
      save: stripDevPets(normalizedSave),
      worldCheckpoint: cp,
      ...(rawDestruct ? { worldDestruction: rawDestruct } : {}),
    };
    return { ok: true, bundle, summary: summarizeSaveBundle(bundle) };
  }

  if (looksLikeRawGameSave(rec)) {
    const normalizedSave = normalizeGameSave(rec, now);
    const bundle: SaveBundleV1 = {
      format: 'poke-pocket-save',
      schemaVersion: 1,
      exportedAt: now,
      save: stripDevPets(normalizedSave),
      worldCheckpoint: null,
    };
    return { ok: true, bundle, summary: summarizeSaveBundle(bundle) };
  }

  return { ok: false, error: '未识别到 POKé POCKET 宝可梦存档数据，请检查文件内容。' };
}

function readSlotMeta(slotId: SaveSlotId): SlotMetaEntry | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(getSlotMetaKey(slotId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SlotMetaEntry>;
    return {
      label:
        typeof parsed.label === 'string' && parsed.label.trim()
          ? parsed.label.trim().slice(0, 24)
          : getDefaultSlotLabel(slotId),
      savedAt:
        typeof parsed.savedAt === 'number' && Number.isFinite(parsed.savedAt)
          ? parsed.savedAt
          : Date.now(),
    };
  } catch {
    return null;
  }
}

/** Loads a single slot's live GameSave (returns null if the slot is empty) */
export function loadSlotSave(slotId: SaveSlotId, now = Date.now()): GameSave | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  ensurePerSlotStorageMigrated();
  try {
    const raw = window.localStorage.getItem(getSlotSaveKey(slotId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || !looksLikeRawGameSave(parsed)) return null;
    return stripDevPets(normalizeGameSave(parsed, now));
  } catch {
    return null;
  }
}

/** Loads a slot's live GameSave, or returns a fresh initial save if empty */
export function loadSlotSaveOrInitial(slotId: SaveSlotId, now = Date.now()): GameSave {
  return loadSlotSave(slotId, now) ?? createInitialSave(now);
}

/** Persists live GameSave strictly into its own isolated slot key (zero cross-tab interference!) */
export function persistSlotSave(
  slotId: SaveSlotId,
  save: GameSave,
  customLabel?: string,
  now = Date.now(),
): { ok: boolean; error?: string } {
  if (typeof window === 'undefined' || !window.localStorage) return { ok: true };
  try {
    const cleanSave = stripDevPets(save);
    window.localStorage.setItem(getSlotSaveKey(slotId), JSON.stringify(cleanSave));
    const existingMeta = readSlotMeta(slotId);
    const nextMeta: SlotMetaEntry = {
      label: (customLabel?.trim() || existingMeta?.label || getDefaultSlotLabel(slotId)).slice(0, 24),
      savedAt: now,
    };
    window.localStorage.setItem(getSlotMetaKey(slotId), JSON.stringify(nextMeta));
    return { ok: true };
  } catch {
    return { ok: false, error: '浏览器本地存储空间不足，请先清理旧存档后再试。' };
  }
}

/** Reads a single slot's complete SaveSlotRecord (save + checkpoint + label + timestamp) */
export function readSlotRecord(slotId: SaveSlotId): SaveSlotRecord | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  ensurePerSlotStorageMigrated();
  const save = loadSlotSave(slotId);
  if (!save) return null;
  const meta = readSlotMeta(slotId);
  const label = meta?.label || getDefaultSlotLabel(slotId);
  const savedAt = meta?.savedAt || Date.now();
  const cp = loadWorldCheckpointForSlot(slotId);
  return {
    slotId,
    label,
    savedAt,
    bundle: {
      format: 'poke-pocket-save',
      schemaVersion: 1,
      exportedAt: savedAt,
      label,
      save,
      worldCheckpoint: cp,
    },
  };
}

export function loadAutoBackupRecord(): AutoBackupRecord | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  ensurePerSlotStorageMigrated();
  try {
    const raw = window.localStorage.getItem(AUTO_BACKUP_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AutoBackupRecord>;
    if (
      !parsed.bundle ||
      !parsed.bundle.save ||
      !looksLikeRawGameSave(parsed.bundle.save as unknown as Record<string, unknown>)
    ) {
      return null;
    }
    return {
      reason: typeof parsed.reason === 'string' ? parsed.reason : '上次操作前自动备份',
      savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : Date.now(),
      bundle: {
        format: 'poke-pocket-save',
        schemaVersion: 1,
        exportedAt: parsed.bundle.exportedAt ?? Date.now(),
        save: stripDevPets(normalizeGameSave(parsed.bundle.save)),
        worldCheckpoint: sanitizeCheckpoint(parsed.bundle.worldCheckpoint),
      },
    };
  } catch {
    return null;
  }
}

export function loadSaveSlotsVault(): SaveSlotsVault {
  ensurePerSlotStorageMigrated();
  let activeSlotId: SaveSlotId | null = null;
  if (typeof window !== 'undefined' && window.localStorage) {
    const rawActive = window.localStorage.getItem(ACTIVE_SLOT_META_KEY);
    if (rawActive && isValidSlotId(rawActive)) {
      activeSlotId = rawActive;
    }
  }
  const slotIds = listPopulatedSlotIds();
  const slots: Record<SaveSlotId, SaveSlotRecord | null> = {};
  for (const sid of slotIds) {
    slots[sid] = readSlotRecord(sid);
  }
  return {
    version: 1,
    activeSlotId,
    slotIds,
    slots,
    autoBackup: loadAutoBackupRecord(),
  };
}

export function saveCurrentToSlot(
  slotId: SaveSlotId,
  save: GameSave,
  worldCheckpoint: WorldCheckpointData | null,
  customLabel?: string,
  now = Date.now(),
): { ok: boolean; vault: SaveSlotsVault; error?: string } {
  const existingMeta = readSlotMeta(slotId);
  const label = (customLabel?.trim() || existingMeta?.label || getDefaultSlotLabel(slotId)).slice(0, 24);
  const bundle = buildSaveBundle(save, worldCheckpoint, label, now);
  const saveRes = persistSlotSave(slotId, bundle.save, label, now);
  if (!saveRes.ok) {
    return { ok: false, vault: loadSaveSlotsVault(), error: saveRes.error };
  }
  if (bundle.worldCheckpoint) {
    saveWorldCheckpointForSlot(slotId, bundle.worldCheckpoint);
  } else {
    clearWorldCheckpointForSlot(slotId);
  }
  if (bundle.worldDestruction) {
    void saveWorldDestructionForSlot(slotId, bundle.worldDestruction);
  }
  markActiveSaveSlot(slotId);
  return { ok: true, vault: loadSaveSlotsVault() };
}

export function renameSaveSlot(
  slotId: SaveSlotId,
  nextLabel: string,
): { ok: boolean; vault: SaveSlotsVault; error?: string } {
  const existing = readSlotRecord(slotId);
  if (!existing) {
    return { ok: false, vault: loadSaveSlotsVault(), error: '该槽位为空，无法重命名。' };
  }
  const clean = nextLabel.trim().slice(0, 24) || getDefaultSlotLabel(slotId);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(
        getSlotMetaKey(slotId),
        JSON.stringify({ label: clean, savedAt: existing.savedAt } satisfies SlotMetaEntry),
      );
    } catch {
      return { ok: false, vault: loadSaveSlotsVault(), error: '重命名保存失败。' };
    }
  }
  return { ok: true, vault: loadSaveSlotsVault() };
}

export function deleteSaveSlot(slotId: SaveSlotId): { ok: boolean; vault: SaveSlotsVault } {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(getSlotSaveKey(slotId));
      window.localStorage.removeItem(getSlotMetaKey(slotId));
      clearWorldCheckpointForSlot(slotId);
      void clearWorldDestructionForSlot(slotId);
      if (window.localStorage.getItem(ACTIVE_SLOT_META_KEY) === slotId) {
        window.localStorage.removeItem(ACTIVE_SLOT_META_KEY);
      }
    } catch {
      return { ok: false, vault: loadSaveSlotsVault() };
    }
  }
  return { ok: true, vault: loadSaveSlotsVault() };
}

export function markActiveSaveSlot(slotId: SaveSlotId | null): SaveSlotsVault {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      if (slotId) {
        window.localStorage.setItem(ACTIVE_SLOT_META_KEY, slotId);
      } else {
        window.localStorage.removeItem(ACTIVE_SLOT_META_KEY);
      }
    } catch {
      // ignore
    }
  }
  return loadSaveSlotsVault();
}

export function createAutoBackupSnapshot(
  reason: string,
  save: GameSave,
  worldCheckpoint: WorldCheckpointData | null,
  now = Date.now(),
): SaveSlotsVault {
  if (save.pets.length > 0 || (save.storedPets?.length ?? 0) > 0) {
    const rec: AutoBackupRecord = {
      reason,
      savedAt: now,
      bundle: buildSaveBundle(save, worldCheckpoint, reason, now),
    };
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(AUTO_BACKUP_KEY, JSON.stringify(rec));
      } catch {
        // ignore quota errors
      }
    }
  }
  return loadSaveSlotsVault();
}

export function downloadSaveBundleFile(bundle: SaveBundleV1, prefix = 'poke-pocket-save'): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const d = new Date(bundle.exportedAt || Date.now());
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
  const safeSuffix = bundle.label
    ? `-${bundle.label.replace(/[^a-zA-Z0-9\u4e00-\u9fa5_-]+/g, '').slice(0, 14)}`
    : '';
  const filename = `${prefix}${safeSuffix}-${stamp}.json`;
  const json = JSON.stringify(bundle, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function formatSaveTimestamp(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatSaveTimestampFull(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}
