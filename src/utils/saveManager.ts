import { POKEDEX_ORDER, SPECIES_CATALOG, getGrowthStage } from '../data/catalog';
import { WORLD_CITIES } from '../data/worldTour';
import { DEFAULT_TRAINER_PROFILE, type GameSave, type GrowthStage, type SpeciesId } from '../types/pet';
import { isDevVirtualPetId } from './devMode';
import { getActivePet, normalizeGameSave } from './petEngine';
import type { WorldCheckpointData } from './worldCheckpoint';

export type SaveSlotId = 'slot_1' | 'slot_2' | 'slot_3';

export const SAVE_SLOT_IDS: SaveSlotId[] = ['slot_1', 'slot_2', 'slot_3'];
export const SAVE_SLOTS_STORAGE_KEY = 'pocket_paw_save_slots_v1';
export const SAVE_CODE_PREFIX = 'PKP1:';

export interface SaveBundleV1 {
  format: 'poke-pocket-save';
  schemaVersion: 1;
  exportedAt: number;
  label?: string;
  save: GameSave;
  worldCheckpoint: WorldCheckpointData | null;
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

function createEmptyVault(): SaveSlotsVault {
  return {
    version: 1,
    activeSlotId: null,
    slots: {
      slot_1: null,
      slot_2: null,
      slot_3: null,
    },
    autoBackup: null,
  };
}

function getDefaultSlotLabel(slotId: SaveSlotId): string {
  if (slotId === 'slot_1') return '卡带存档 01';
  if (slotId === 'slot_2') return '卡带存档 02';
  return '卡带存档 03';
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

export function buildSaveBundle(
  save: GameSave,
  worldCheckpoint: WorldCheckpointData | null,
  label?: string,
  now = Date.now(),
): SaveBundleV1 {
  const cleanSave = stripDevPets(normalizeGameSave(JSON.parse(JSON.stringify(save)), now));
  const cleanCp = worldCheckpoint ? sanitizeCheckpoint(JSON.parse(JSON.stringify(worldCheckpoint))) : null;
  return {
    format: 'poke-pocket-save',
    schemaVersion: 1,
    exportedAt: now,
    ...(label && label.trim() ? { label: label.trim().slice(0, 24) } : {}),
    save: cleanSave,
    worldCheckpoint: cleanCp,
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
  // Node / Vitest fallback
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

function looksLikeRawGameSave(obj: Record<string, unknown>): boolean {
  return (
    Array.isArray(obj.pets) &&
    (typeof obj.coins === 'number' ||
      typeof obj.version === 'number' ||
      Array.isArray(obj.discoveredSpecies) ||
      typeof obj.inventory === 'object')
  );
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

export function loadSaveSlotsVault(): SaveSlotsVault {
  if (typeof window === 'undefined') return createEmptyVault();
  try {
    const raw = window.localStorage.getItem(SAVE_SLOTS_STORAGE_KEY);
    if (!raw) return createEmptyVault();
    const parsed = JSON.parse(raw) as Partial<SaveSlotsVault>;
    const vault = createEmptyVault();
    if (
      parsed.activeSlotId &&
      SAVE_SLOT_IDS.includes(parsed.activeSlotId)
    ) {
      vault.activeSlotId = parsed.activeSlotId;
    }
    if (parsed.slots && typeof parsed.slots === 'object') {
      for (const id of SAVE_SLOT_IDS) {
        const entry = parsed.slots[id];
        if (entry && entry.bundle && entry.bundle.save && looksLikeRawGameSave(entry.bundle.save as unknown as Record<string, unknown>)) {
          const normalized = normalizeGameSave(entry.bundle.save);
          vault.slots[id] = {
            slotId: id,
            label: typeof entry.label === 'string' && entry.label.trim() ? entry.label.trim().slice(0, 24) : getDefaultSlotLabel(id),
            savedAt: typeof entry.savedAt === 'number' ? entry.savedAt : entry.bundle.exportedAt ?? Date.now(),
            bundle: {
              format: 'poke-pocket-save',
              schemaVersion: 1,
              exportedAt: typeof entry.bundle.exportedAt === 'number' ? entry.bundle.exportedAt : Date.now(),
              label: typeof entry.label === 'string' ? entry.label.trim().slice(0, 24) : undefined,
              save: stripDevPets(normalized),
              worldCheckpoint: sanitizeCheckpoint(entry.bundle.worldCheckpoint),
            },
          };
        }
      }
    }
    if (
      parsed.autoBackup &&
      parsed.autoBackup.bundle &&
      parsed.autoBackup.bundle.save &&
      looksLikeRawGameSave(parsed.autoBackup.bundle.save as unknown as Record<string, unknown>)
    ) {
      vault.autoBackup = {
        reason: typeof parsed.autoBackup.reason === 'string' ? parsed.autoBackup.reason : '上次操作前自动备份',
        savedAt: typeof parsed.autoBackup.savedAt === 'number' ? parsed.autoBackup.savedAt : Date.now(),
        bundle: {
          format: 'poke-pocket-save',
          schemaVersion: 1,
          exportedAt: parsed.autoBackup.bundle.exportedAt ?? Date.now(),
          save: stripDevPets(normalizeGameSave(parsed.autoBackup.bundle.save)),
          worldCheckpoint: sanitizeCheckpoint(parsed.autoBackup.bundle.worldCheckpoint),
        },
      };
    }
    return vault;
  } catch {
    return createEmptyVault();
  }
}

export function persistSaveSlotsVault(vault: SaveSlotsVault): { ok: boolean; error?: string } {
  if (typeof window === 'undefined') return { ok: true };
  try {
    window.localStorage.setItem(SAVE_SLOTS_STORAGE_KEY, JSON.stringify(vault));
    return { ok: true };
  } catch {
    return { ok: false, error: '浏览器本地存储空间不足，请先清理旧槽位后再试。' };
  }
}

export function saveCurrentToSlot(
  slotId: SaveSlotId,
  save: GameSave,
  worldCheckpoint: WorldCheckpointData | null,
  customLabel?: string,
  now = Date.now(),
): { ok: boolean; vault: SaveSlotsVault; error?: string } {
  const vault = loadSaveSlotsVault();
  const existingLabel = vault.slots[slotId]?.label;
  const label = (customLabel?.trim() || existingLabel || getDefaultSlotLabel(slotId)).slice(0, 24);
  const bundle = buildSaveBundle(save, worldCheckpoint, label, now);
  vault.slots[slotId] = {
    slotId,
    label,
    savedAt: now,
    bundle,
  };
  vault.activeSlotId = slotId;
  const res = persistSaveSlotsVault(vault);
  return { ok: res.ok, vault, error: res.error };
}

export function renameSaveSlot(
  slotId: SaveSlotId,
  nextLabel: string,
): { ok: boolean; vault: SaveSlotsVault; error?: string } {
  const vault = loadSaveSlotsVault();
  const target = vault.slots[slotId];
  if (!target) {
    return { ok: false, vault, error: '该槽位为空，无法重命名。' };
  }
  const clean = nextLabel.trim().slice(0, 24) || getDefaultSlotLabel(slotId);
  target.label = clean;
  target.bundle.label = clean;
  const res = persistSaveSlotsVault(vault);
  return { ok: res.ok, vault, error: res.error };
}

export function deleteSaveSlot(slotId: SaveSlotId): { ok: boolean; vault: SaveSlotsVault } {
  const vault = loadSaveSlotsVault();
  vault.slots[slotId] = null;
  if (vault.activeSlotId === slotId) {
    vault.activeSlotId = null;
  }
  const res = persistSaveSlotsVault(vault);
  return { ok: res.ok, vault };
}

export function markActiveSaveSlot(slotId: SaveSlotId | null): SaveSlotsVault {
  const vault = loadSaveSlotsVault();
  vault.activeSlotId = slotId;
  persistSaveSlotsVault(vault);
  return vault;
}

export function createAutoBackupSnapshot(
  reason: string,
  save: GameSave,
  worldCheckpoint: WorldCheckpointData | null,
  now = Date.now(),
): SaveSlotsVault {
  const vault = loadSaveSlotsVault();
  // Skip creating an empty backup if there are no pets yet
  if (save.pets.length > 0 || (save.storedPets?.length ?? 0) > 0) {
    vault.autoBackup = {
      reason,
      savedAt: now,
      bundle: buildSaveBundle(save, worldCheckpoint, reason, now),
    };
    persistSaveSlotsVault(vault);
  }
  return vault;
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

export function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}
