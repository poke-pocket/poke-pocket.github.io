import React, { useEffect, useMemo, useRef, useState } from 'react';
import { SPECIES_CATALOG } from '../../data/catalog';
import type { GameSave } from '../../types/pet';
import { useDevMode } from '../../utils/devMode';
import {
  allocateNextEmptySlotId,
  buildSaveBundle,
  buildSaveSlotUrl,
  createAutoBackupSnapshot,
  deleteSaveSlot,
  downloadSaveBundleFile,
  encodeSaveCode,
  formatByteSize,
  formatSaveTimestamp,
  formatSaveTimestampFull,
  formatSlotCode,
  getDefaultSlotLabel,
  isNamedSaveProfile,
  loadSaveSlotsVault,
  parseImportedSaveText,
  renameSaveSlot,
  saveCurrentToSlot,
  summarizeSaveBundle,
  type SaveBundleV1,
  type SaveSlotId,
  type SaveSlotsVault,
} from '../../utils/saveManager';
import type { SlotLockMap } from '../../utils/saveSlotLock';
import { sound } from '../../utils/sound';
import { loadWorldCheckpoint } from '../../utils/worldCheckpoint';
import { PixelIcon, PixelItemImg } from '../PixelSprite';
import type { LcdSharedCtx } from './lcdViewTypes';

export interface SaveManagerPanelProps {
  save: GameSave;
  activeSlotId?: SaveSlotId;
  slotLocks?: SlotLockMap;
  onSwitchSlot?: (slotId: SaveSlotId, forceTakeover?: boolean) => Promise<{ ok: boolean; error?: string }>;
  onApplySaveBundle?: (bundle: SaveBundleV1, feedbackLabel?: string) => void;
  onResetSave: () => void;
}

type PendingConfirm =
  | { kind: 'switch_slot'; slotId: SaveSlotId; takeover?: boolean }
  | { kind: 'overwrite_slot'; slotId: SaveSlotId }
  | { kind: 'delete_slot'; slotId: SaveSlotId }
  | { kind: 'new_in_slot'; slotId: SaveSlotId }
  | { kind: 'restore_backup' }
  | { kind: 'reset_current' }
  | null;

function collectLockedOtherIds(slotLocks: SlotLockMap | undefined, excludeMine?: SaveSlotId): SaveSlotId[] {
  if (!slotLocks) return [];
  const out: SaveSlotId[] = [];
  for (const [sid, info] of Object.entries(slotLocks)) {
    if (info?.owner === 'other' && sid !== excludeMine) {
      out.push(sid);
    }
  }
  return out;
}

export const SaveManagerPanel: React.FC<SaveManagerPanelProps> = ({
  save,
  activeSlotId = 'slot_1',
  slotLocks,
  onSwitchSlot,
  onApplySaveBundle,
  onResetSave,
}) => {
  const [devMode] = useDevMode();
  const [vault, setVault] = useState<SaveSlotsVault>(() => loadSaveSlotsVault());
  const [statusMsg, setStatusMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm>(null);
  const [switchingBusy, setSwitchingBusy] = useState(false);
  const [editingSlotId, setEditingSlotId] = useState<SaveSlotId | null>(null);
  const [editingLabel, setEditingLabel] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const statusTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setVault(loadSaveSlotsVault());
  }, [save, activeSlotId, slotLocks]);

  const flashStatus = (kind: 'ok' | 'err', text: string) => {
    setStatusMsg({ kind, text });
    if (statusTimerRef.current) window.clearTimeout(statusTimerRef.current);
    statusTimerRef.current = window.setTimeout(() => setStatusMsg(null), 3800);
  };

  const activeSlotLabel =
    vault.slots[activeSlotId]?.label || getDefaultSlotLabel(activeSlotId);

  const liveBundle = useMemo(
    () => buildSaveBundle(save, loadWorldCheckpoint(), activeSlotLabel),
    [save, activeSlotLabel],
  );
  const liveSummary = useMemo(() => summarizeSaveBundle(liveBundle), [liveBundle]);

  const parsedImport = useMemo(() => {
    if (!importText.trim()) return null;
    return parseImportedSaveText(importText);
  }, [importText]);

  const isSlotLockedByOther = (slotId: SaveSlotId): boolean => {
    if (slotId === activeSlotId) return false;
    return slotLocks?.[slotId]?.owner === 'other';
  };

  // All populated slots (+ current active slot if newly initialized), ordered: current running slot first, then newest savedAt
  const existingSlotIds = useMemo(() => {
    const lockedOthers = collectLockedOtherIds(slotLocks, activeSlotId);
    const set = new Set<SaveSlotId>([activeSlotId, ...vault.slotIds, ...lockedOthers]);
    const list = Array.from(set).filter(
      (sid) => sid === activeSlotId || Boolean(vault.slots[sid]) || slotLocks?.[sid]?.owner === 'other',
    );
    list.sort((a, b) => {
      if (a === activeSlotId) return -1;
      if (b === activeSlotId) return 1;
      const ta = vault.slots[a]?.savedAt ?? 0;
      const tb = vault.slots[b]?.savedAt ?? 0;
      return tb - ta;
    });
    return list;
  }, [activeSlotId, vault.slotIds, vault.slots, slotLocks]);

  // Always reserve ONE fresh empty slot at the very top (infinitely expandable!)
  const topEmptySlotId = useMemo(
    () => allocateNextEmptySlotId(existingSlotIds),
    [existingSlotIds],
  );

  const handleBackupToSlot = (slotId: SaveSlotId) => {
    if (isSlotLockedByOther(slotId)) {
      sound.play('cancel');
      flashStatus('err', '该槽位正被其他窗口独占运行中，无法覆盖写入');
      setPendingConfirm(null);
      return;
    }
    const res = saveCurrentToSlot(slotId, save, loadWorldCheckpoint());
    setVault(res.vault);
    setPendingConfirm(null);
    if (res.ok) {
      sound.play('confirm');
      flashStatus('ok', `已将当前进度与 3D 坐标保存到「${formatSlotCode(slotId)}」！`);
    } else {
      sound.play('cancel');
      flashStatus('err', res.error ?? '保存失败');
    }
  };

  const handleSwitchActiveSlot = async (slotId: SaveSlotId, forceTakeover = false) => {
    if (!onSwitchSlot) return;
    setSwitchingBusy(true);
    setPendingConfirm(null);
    const res = await onSwitchSlot(slotId, forceTakeover);
    setSwitchingBusy(false);
    setVault(loadSaveSlotsVault());
    if (res.ok) {
      sound.play('confirm');
      flashStatus('ok', `已切换至「${formatSlotCode(slotId)}」并独占锁定！`);
    } else {
      sound.play('cancel');
      flashStatus('err', res.error ?? '切换存档失败，该槽位可能正被其他窗口占用');
    }
  };

  const handleDeleteSlot = (slotId: SaveSlotId) => {
    if (slotId === activeSlotId || isSlotLockedByOther(slotId)) {
      sound.play('cancel');
      flashStatus('err', '运行中的存档槽位无法直接删除，请先切换槽位或使用下方重置');
      setPendingConfirm(null);
      return;
    }
    const label = vault.slots[slotId]?.label ?? getDefaultSlotLabel(slotId);
    const res = deleteSaveSlot(slotId);
    setVault(res.vault);
    setPendingConfirm(null);
    sound.play('cancel');
    flashStatus('ok', `已删除「${label}」`);
  };

  const handleCommitRename = (slotId: SaveSlotId) => {
    const res = renameSaveSlot(slotId, editingLabel);
    setVault(res.vault);
    setEditingSlotId(null);
    setEditingLabel('');
    if (res.ok) {
      sound.play('confirm');
      flashStatus('ok', '存档备注已更新');
    }
  };

  const handleExportLiveJson = () => {
    const fresh = buildSaveBundle(save, loadWorldCheckpoint(), activeSlotLabel);
    downloadSaveBundleFile(fresh);
    sound.play('confirm');
    flashStatus('ok', '已导出完整 .json 存档文件（含 3D 位置与图鉴）');
  };

  const handleCopySlotDirectUrl = async (slotId: SaveSlotId) => {
    const url = buildSaveSlotUrl(slotId);
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(url);
        sound.play('confirm');
        flashStatus('ok', `已复制「${formatSlotCode(slotId)}」直达链接，可粘贴到新窗口独立游玩`);
        return;
      }
    } catch {
      // fallback
    }
    flashStatus('ok', `直达链接：?save=${slotId}`);
  };

  const handleCopySaveCode = async () => {
    const fresh = buildSaveBundle(save, loadWorldCheckpoint(), activeSlotLabel);
    const code = encodeSaveCode(fresh);
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(code);
        sound.play('confirm');
        flashStatus('ok', `已复制便携存档码（${formatByteSize(code.length)}），可跨设备粘贴导入`);
        return;
      }
    } catch {
      // Fall through to legacy textarea copy
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = code;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      sound.play('confirm');
      flashStatus('ok', '已复制便携存档码（PKP1），可跨设备粘贴导入');
    } catch {
      sound.play('cancel');
      flashStatus('err', '浏览器阻止了剪贴板写入，请改用「导出 .json」');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      sound.play('cancel');
      flashStatus('err', '文件过大（超过 4MB），不是有效的 POKé POCKET 存档');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setImportText(content);
      setImportOpen(true);
      const check = parseImportedSaveText(content);
      if (check.ok) {
        sound.play('confirm');
        flashStatus('ok', `已解析文件「${file.name}」，请确认导入方式`);
      } else {
        sound.play('cancel');
        flashStatus('err', check.error);
      }
    };
    reader.onerror = () => {
      sound.play('cancel');
      flashStatus('err', '读取文件失败，请重试');
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleImportApplyLive = () => {
    if (!parsedImport || !parsedImport.ok || !onApplySaveBundle) return;
    const nextVault = createAutoBackupSnapshot(
      `导入外部存档至「${activeSlotLabel}」前自动备份`,
      save,
      loadWorldCheckpoint(),
    );
    setVault(nextVault);
    setImportText('');
    setImportOpen(false);
    sound.play('confirm');
    onApplySaveBundle(parsedImport.bundle, '已导入外部存档到当前运行槽位！');
    flashStatus('ok', '外部存档已生效（原进度已自动备份）');
  };

  const handleImportAsNewSlot = () => {
    if (!parsedImport || !parsedImport.ok) return;
    const nextId = allocateNextEmptySlotId(existingSlotIds);
    const label =
      parsedImport.bundle.label ||
      `导入·${parsedImport.summary.trainerName}`.slice(0, 24);
    const res = saveCurrentToSlot(
      nextId,
      parsedImport.bundle.save,
      parsedImport.bundle.worldCheckpoint,
      label,
      parsedImport.bundle.exportedAt,
    );
    setVault(res.vault);
    if (res.ok) {
      sound.play('confirm');
      setImportText('');
      setImportOpen(false);
      flashStatus('ok', `已导入为新存档「${formatSlotCode(nextId)}」，当前进度未受影响`);
    } else {
      sound.play('cancel');
      flashStatus('err', res.error ?? '存入新槽位失败');
    }
  };

  const handleRestoreAutoBackup = () => {
    const backup = vault.autoBackup;
    if (!backup || !onApplySaveBundle) return;
    const prevBundle = backup.bundle;
    const nextVault = createAutoBackupSnapshot('恢复备份前快照', save, loadWorldCheckpoint());
    setVault(nextVault);
    setPendingConfirm(null);
    sound.play('confirm');
    onApplySaveBundle(prevBundle, '已从自动备份恢复进度！');
    flashStatus('ok', '已成功恢复上次自动备份！');
  };

  const handleConfirmResetCurrent = () => {
    const nextVault = createAutoBackupSnapshot(
      `重置「${activeSlotLabel}」前自动备份`,
      save,
      loadWorldCheckpoint(),
    );
    setVault(nextVault);
    setPendingConfirm(null);
    sound.play('cancel');
    onResetSave();
  };

  const renderLeadThumb = (
    species: SaveBundleV1['save']['pets'][number]['species'] | null,
    stage: 'baby' | 'teen' | 'adult',
  ) => {
    if (!species || !(species in SPECIES_CATALOG)) {
      return (
        <div className="savemgr-avatar is-empty">
          <PixelItemImg src="/sprites/items/save-cartridge.png" size={26} />
        </div>
      );
    }
    const meta = SPECIES_CATALOG[species];
    return (
      <div className="savemgr-avatar">
        <img
          src={meta.stageSprites[stage].static}
          alt={meta.title}
          draggable={false}
        />
      </div>
    );
  };

  const activeSlotCode = formatSlotCode(activeSlotId);
  const activeSavedAt = vault.slots[activeSlotId]?.savedAt ?? liveBundle.exportedAt;
  const confirmingTopNew =
    pendingConfirm?.kind === 'new_in_slot' && pendingConfirm.slotId === topEmptySlotId;

  return (
    <div className="savemgr-stack">
      {statusMsg && (
        <div className={`savemgr-toast ${statusMsg.kind === 'err' ? 'is-err' : 'is-ok'}`} role="status">
          <PixelIcon name={statusMsg.kind === 'err' ? 'bomb' : 'sparkle'} size={12} />
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* 1. CURRENT ACTIVE LIVE CARTRIDGE BANNER */}
      <div className="savemgr-live-card">
        <div className="savemgr-slot-head">
          <div className="savemgr-title-line">
            <span className="savemgr-slot-num">{activeSlotCode}</span>
            <span className="savemgr-tag is-live">独占运行中</span>
            {isNamedSaveProfile(activeSlotId) && (
              <span className="savemgr-tag is-backup">URL 隔离档</span>
            )}
            <strong>{liveSummary.trainerName}</strong>
            {devMode && <span className="savemgr-tag is-dev">仅存真实数据</span>}
          </div>
          <span className="savemgr-slot-time" title={`最后保存：${formatSaveTimestampFull(activeSavedAt)}`}>
            {formatSaveTimestamp(activeSavedAt)}
          </span>
        </div>

        <div className="savemgr-live-id">
          {renderLeadThumb(liveSummary.leadSpecies, liveSummary.leadStage)}
          <div className="savemgr-live-meta">
            <small className="savemgr-subline">
              领队 {liveSummary.leadName}
              {liveSummary.leadLevel > 0 ? ` Lv.${liveSummary.leadLevel}` : ''} · {liveSummary.cityName} · {formatByteSize(liveSummary.byteSize)}
            </small>
            <div className="savemgr-kpis">
              <span>伙伴 {liveSummary.totalPets}</span>
              <span>图鉴 {liveSummary.pokedexCount}/{liveSummary.pokedexTotal}</span>
              <span>金币 {liveSummary.coins}</span>
              <span>星沙 {liveSummary.stardust}</span>
            </div>
          </div>
        </div>

        <div className="savemgr-toolbar">
          <button type="button" className="savemgr-btn is-gold" onClick={handleExportLiveJson}>
            <PixelIcon name="book" size={11} />
            <span>导出 .json</span>
          </button>
          <button type="button" className="savemgr-btn" onClick={handleCopySaveCode}>
            <PixelIcon name="sparkle" size={11} />
            <span>复制存档码</span>
          </button>
          <button
            type="button"
            className="savemgr-btn"
            onClick={() => handleCopySlotDirectUrl(activeSlotId)}
            title={`复制直达此存档的链接（?save=${activeSlotId}）`}
          >
            <PixelIcon name="house" size={11} />
            <span>复制直达链接</span>
          </button>
          <button
            type="button"
            className={`savemgr-btn ${importOpen ? 'is-active' : ''}`}
            onClick={() => {
              sound.play('cursor');
              setImportOpen((v) => !v);
            }}
          >
            <PixelIcon name="arrow_up" size={11} />
            <span>{importOpen ? '收起导入' : '导入存档'}</span>
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,.txt,application/json,text/plain"
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />

        {importOpen && (
          <div className="savemgr-import-drawer">
            <div className="savemgr-import-head">
              <strong>导入外部存档（支持 .json 文件或 PKP1 存档码）</strong>
              <button
                type="button"
                className="savemgr-btn is-compact"
                onClick={() => fileInputRef.current?.click()}
              >
                选择本地文件
              </button>
            </div>
            <textarea
              className="savemgr-import-input"
              rows={3}
              placeholder="在此粘贴 PKP1:... 存档码或 .json 存档文本..."
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
            />
            {parsedImport && !parsedImport.ok && (
              <div className="savemgr-import-err">{parsedImport.error}</div>
            )}
            {parsedImport && parsedImport.ok && (
              <div className="savemgr-import-preview">
                <div className="savemgr-preview-row">
                  {renderLeadThumb(
                    parsedImport.summary.leadSpecies,
                    parsedImport.summary.leadStage,
                  )}
                  <div className="savemgr-live-meta">
                    <div className="savemgr-title-line">
                      <span className="savemgr-tag is-valid">校验通过</span>
                      <strong>{parsedImport.summary.trainerName}</strong>
                    </div>
                    <small className="savemgr-subline">
                      {parsedImport.summary.leadName} Lv.{parsedImport.summary.leadLevel} · 伙伴 {parsedImport.summary.totalPets} · 图鉴 {parsedImport.summary.pokedexCount}/{parsedImport.summary.pokedexTotal} · 金币 {parsedImport.summary.coins} · {parsedImport.summary.cityName}
                    </small>
                  </div>
                </div>
                <div className="savemgr-import-actions">
                  <button
                    type="button"
                    className="savemgr-btn is-primary"
                    onClick={handleImportApplyLive}
                  >
                    覆盖导入到 {activeSlotCode}
                  </button>
                  <button
                    type="button"
                    className="savemgr-btn is-gold is-compact"
                    onClick={handleImportAsNewSlot}
                  >
                    导入为新存档（{formatSlotCode(topEmptySlotId)}）
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 2. UNLIMITED CARTRIDGE SAVE SLOTS (ALWAYS 1 EMPTY SLOT PINNED AT TOP!) */}
      <div className="savemgr-section-label">
        <span>卡带存档列表（共 {existingSlotIds.length} 个 · 无限扩展 · 支持 URL `?save=slot_2` / `?save=debug`）</span>
      </div>
      <div className="savemgr-slots-list">
        {/* ALWAYS-ON-TOP EMPTY SLOT FOR UNLIMITED EXPANSION */}
        <div className="savemgr-slot-card is-empty is-conflict-empty">
          <div className="savemgr-slot-head">
            <div className="savemgr-slot-title-wrap">
              <span className="savemgr-slot-num">{formatSlotCode(topEmptySlotId)}</span>
              <strong className="savemgr-slot-name">空白新存档</strong>
              <span className="savemgr-tag is-empty-slot">空槽位</span>
            </div>
            <span className="savemgr-slot-time">未保存</span>
          </div>
          <div className="savemgr-slot-actions">
            {confirmingTopNew ? (
              <>
                <button
                  type="button"
                  className="savemgr-btn is-primary is-compact"
                  disabled={switchingBusy}
                  onClick={() => handleSwitchActiveSlot(topEmptySlotId, false)}
                >
                  确认开启全新存档
                </button>
                <button
                  type="button"
                  className="savemgr-btn is-compact"
                  onClick={() => setPendingConfirm(null)}
                >
                  取消
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="savemgr-btn is-gold is-compact"
                  onClick={() => handleBackupToSlot(topEmptySlotId)}
                >
                  复制当前存档到此槽
                </button>
                <button
                  type="button"
                  className="savemgr-btn is-primary is-compact"
                  onClick={() => setPendingConfirm({ kind: 'new_in_slot', slotId: topEmptySlotId })}
                >
                  新建独立存档并切换
                </button>
              </>
            )}
          </div>
        </div>

        {/* EXISTING POPULATED SAVE CARDS */}
        {existingSlotIds.map((slotId) => {
          const rec = vault.slots[slotId];
          const isMine = slotId === activeSlotId;
          const isLockedOther = isSlotLockedByOther(slotId);
          const isEditing = editingSlotId === slotId;

          const displayBundle = isMine ? liveBundle : rec?.bundle ?? null;
          const displayLabel = rec?.label || getDefaultSlotLabel(slotId);
          const displaySavedAt = rec?.savedAt ?? (isMine ? liveBundle.exportedAt : null);
          const summary = displayBundle ? summarizeSaveBundle(displayBundle) : null;
          const confirmingSwitch =
            pendingConfirm?.kind === 'switch_slot' && pendingConfirm.slotId === slotId;
          const confirmingOverwrite =
            pendingConfirm?.kind === 'overwrite_slot' && pendingConfirm.slotId === slotId;
          const confirmingDelete =
            pendingConfirm?.kind === 'delete_slot' && pendingConfirm.slotId === slotId;

          return (
            <div
              key={slotId}
              className={`savemgr-slot-card ${isMine ? 'is-linked' : ''} ${isLockedOther ? 'is-locked-other' : ''}`}
            >
              <div className="savemgr-slot-head">
                <div className="savemgr-slot-title-wrap">
                  <span className="savemgr-slot-num">{formatSlotCode(slotId)}</span>
                  {isMine && <span className="savemgr-tag is-live">当前窗口运行</span>}
                  {isLockedOther && <span className="savemgr-tag is-locked-other">另一窗口占用中</span>}
                  {!isMine && !isLockedOther && <span className="savemgr-tag is-empty-slot">空闲</span>}
                  {isEditing ? (
                    <div className="savemgr-rename-row">
                      <input
                        type="text"
                        className="savemgr-rename-input"
                        maxLength={24}
                        value={editingLabel}
                        onChange={(e) => setEditingLabel(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleCommitRename(slotId);
                          if (e.key === 'Escape') setEditingSlotId(null);
                        }}
                        autoFocus
                      />
                      <button
                        type="button"
                        className="savemgr-btn is-compact is-primary"
                        onClick={() => handleCommitRename(slotId)}
                      >
                        保存
                      </button>
                    </div>
                  ) : (
                    <>
                      <strong className="savemgr-slot-name">{displayLabel}</strong>
                      {!isLockedOther && (
                        <button
                          type="button"
                          className="savemgr-inline-link"
                          onClick={() => {
                            setEditingSlotId(slotId);
                            setEditingLabel(displayLabel);
                          }}
                        >
                          改名
                        </button>
                      )}
                    </>
                  )}
                </div>
                <span
                  className="savemgr-slot-time"
                  title={displaySavedAt ? `最后保存：${formatSaveTimestampFull(displaySavedAt)}` : undefined}
                >
                  {displaySavedAt ? formatSaveTimestamp(displaySavedAt) : '新建中'}
                </span>
              </div>

              <div className="savemgr-slot-body">
                {renderLeadThumb(summary?.leadSpecies ?? null, summary?.leadStage ?? 'baby')}
                {summary ? (
                  <div className="savemgr-live-meta">
                    <small className="savemgr-subline">
                      {summary.trainerName} · {summary.leadName}
                      {summary.leadLevel > 0 ? ` Lv.${summary.leadLevel}` : ''} · {summary.cityName}
                    </small>
                    <div className="savemgr-kpis">
                      <span>伙伴 {summary.totalPets}</span>
                      <span>图鉴 {summary.pokedexCount}/{summary.pokedexTotal}</span>
                      <span>金币 {summary.coins}</span>
                      <span>星沙 {summary.stardust}</span>
                    </div>
                  </div>
                ) : (
                  <div className="savemgr-live-meta">
                    <small className="savemgr-subline">另一窗口正在初始化此新存档</small>
                  </div>
                )}
              </div>

              <div className="savemgr-slot-actions">
                {isMine ? (
                  <span className="savemgr-running-note">自动实时保存中 · 不会与其他窗口冲突</span>
                ) : isLockedOther ? (
                  confirmingSwitch ? (
                    <>
                      <button
                        type="button"
                        className="savemgr-btn is-danger"
                        disabled={switchingBusy}
                        onClick={() => handleSwitchActiveSlot(slotId, true)}
                      >
                        确认接管并切换
                      </button>
                      <button
                        type="button"
                        className="savemgr-btn is-compact"
                        onClick={() => setPendingConfirm(null)}
                      >
                        取消
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="savemgr-btn is-danger-ghost is-compact"
                        onClick={() =>
                          setPendingConfirm({ kind: 'switch_slot', slotId, takeover: true })
                        }
                      >
                        接管并切换
                      </button>
                      {displayBundle && (
                        <button
                          type="button"
                          className="savemgr-btn is-compact"
                          onClick={() => {
                            downloadSaveBundleFile(displayBundle);
                            sound.play('confirm');
                            flashStatus('ok', `已导出「${displayLabel}」`);
                          }}
                        >
                          导出
                        </button>
                      )}
                    </>
                  )
                ) : confirmingSwitch ? (
                  <>
                    <button
                      type="button"
                      className="savemgr-btn is-primary"
                      disabled={switchingBusy}
                      onClick={() => handleSwitchActiveSlot(slotId, false)}
                    >
                      确认切换运行
                    </button>
                    <button
                      type="button"
                      className="savemgr-btn is-compact"
                      onClick={() => setPendingConfirm(null)}
                    >
                      取消
                    </button>
                  </>
                ) : confirmingOverwrite ? (
                  <>
                    <button
                      type="button"
                      className="savemgr-btn is-gold"
                      onClick={() => handleBackupToSlot(slotId)}
                    >
                      确认覆盖备份
                    </button>
                    <button
                      type="button"
                      className="savemgr-btn is-compact"
                      onClick={() => setPendingConfirm(null)}
                    >
                      取消
                    </button>
                  </>
                ) : confirmingDelete ? (
                  <>
                    <button
                      type="button"
                      className="savemgr-btn is-danger"
                      onClick={() => handleDeleteSlot(slotId)}
                    >
                      确认删除
                    </button>
                    <button
                      type="button"
                      className="savemgr-btn is-compact"
                      onClick={() => setPendingConfirm(null)}
                    >
                      取消
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className="savemgr-btn is-primary"
                      disabled={switchingBusy}
                      onClick={() => setPendingConfirm({ kind: 'switch_slot', slotId })}
                    >
                      切换运行
                    </button>
                    <button
                      type="button"
                      className="savemgr-btn"
                      onClick={() => setPendingConfirm({ kind: 'overwrite_slot', slotId })}
                    >
                      覆盖备份
                    </button>
                    {displayBundle && (
                      <button
                        type="button"
                        className="savemgr-btn is-compact"
                        onClick={() => {
                          downloadSaveBundleFile(displayBundle);
                          sound.play('confirm');
                          flashStatus('ok', `已导出「${displayLabel}」`);
                        }}
                      >
                        导出
                      </button>
                    )}
                    <button
                      type="button"
                      className="savemgr-btn is-compact is-danger-ghost"
                      onClick={() => setPendingConfirm({ kind: 'delete_slot', slotId })}
                    >
                      删除
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* 3. AUTOMATIC SAFETY BACKUP CARD */}
      {vault.autoBackup && (() => {
        const bSum = summarizeSaveBundle(vault.autoBackup.bundle);
        const confirmingRestore = pendingConfirm?.kind === 'restore_backup';
        return (
          <div className="savemgr-backup-card">
            <div className="savemgr-slot-head">
              <div className="savemgr-slot-title-wrap">
                <span className="savemgr-tag is-backup">自动备份</span>
                <strong>{vault.autoBackup.reason}</strong>
              </div>
              <span
                className="savemgr-slot-time"
                title={`备份时间：${formatSaveTimestampFull(vault.autoBackup.savedAt)}`}
              >
                {formatSaveTimestamp(vault.autoBackup.savedAt)}
              </span>
            </div>
            <div className="savemgr-backup-row">
              <small className="savemgr-subline">
                {bSum.trainerName} · {bSum.leadName} Lv.{bSum.leadLevel} · 伙伴 {bSum.totalPets} · 图鉴 {bSum.pokedexCount}/{bSum.pokedexTotal} · 金币 {bSum.coins}
              </small>
              <div className="savemgr-slot-actions">
                {confirmingRestore ? (
                  <>
                    <button
                      type="button"
                      className="savemgr-btn is-primary"
                      onClick={handleRestoreAutoBackup}
                    >
                      确认恢复
                    </button>
                    <button
                      type="button"
                      className="savemgr-btn is-compact"
                      onClick={() => setPendingConfirm(null)}
                    >
                      取消
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className="savemgr-btn is-gold is-compact"
                      onClick={() => setPendingConfirm({ kind: 'restore_backup' })}
                    >
                      恢复到当前槽位
                    </button>
                    <button
                      type="button"
                      className="savemgr-btn is-compact"
                      onClick={() => {
                        downloadSaveBundleFile(vault.autoBackup!.bundle, 'poke-pocket-backup');
                        sound.play('confirm');
                      }}
                    >
                      导出
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* 4. DANGER ZONE: RESET CURRENT SLOT */}
      <div className="savemgr-danger-card">
        <div className="savemgr-danger-info">
          <strong>重置当前槽位（{activeSlotCode}）</strong>
          <small>清空当前运行槽位并重新挑选初始伙伴；重置前会自动保留一份可恢复备份，不影响其他卡带槽位。</small>
        </div>
        <div className="savemgr-slot-actions">
          {pendingConfirm?.kind === 'reset_current' ? (
            <>
              <button
                type="button"
                className="savemgr-btn is-danger"
                onClick={handleConfirmResetCurrent}
              >
                确认重置
              </button>
              <button
                type="button"
                className="savemgr-btn is-compact"
                onClick={() => setPendingConfirm(null)}
              >
                取消
              </button>
            </>
          ) : (
            <button
              type="button"
              className="savemgr-btn is-danger-ghost"
              onClick={() => setPendingConfirm({ kind: 'reset_current' })}
            >
              重置此槽
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export interface SaveConflictInfo {
  conflictSlotId: SaveSlotId;
  conflictReason: 'already_open' | 'taken_over' | 'external_conflict';
  busy?: boolean;
  errorText?: string | null;
  onSwitchToSlot: (slotId: SaveSlotId) => void;
  onCloneConflictToSlot: (targetSlotId: SaveSlotId) => void;
  onTakeoverSlot: (slotId: SaveSlotId) => void;
  onRefreshLocks: () => void;
}

export const LcdSaveManagerView: React.FC<{ ctx: LcdSharedCtx }> = ({ ctx }) => {
  const {
    activeSlotId,
    mode,
    onApplySaveBundle,
    onGoBack,
    onResetSave,
    onSwitchSlot,
    realSave,
    save,
    saveConflictInfo,
    slotLocks,
  } = ctx;

  const [conflictVault, setConflictVault] = useState<SaveSlotsVault>(() => loadSaveSlotsVault());

  useEffect(() => {
    if (mode === 'save_conflict') {
      setConflictVault(loadSaveSlotsVault());
    }
  }, [mode, slotLocks, saveConflictInfo?.conflictSlotId]);

  if (mode === 'save_conflict' && saveConflictInfo) {
    const {
      conflictSlotId,
      conflictReason,
      busy = false,
      errorText = null,
      onSwitchToSlot,
      onCloneConflictToSlot,
      onTakeoverSlot,
      onRefreshLocks,
    } = saveConflictInfo as SaveConflictInfo;

    const conflictRec = conflictVault.slots[conflictSlotId];
    const conflictLabel = conflictRec?.label || getDefaultSlotLabel(conflictSlotId);
    const canCloneFromConflict = Boolean(
      conflictRec &&
        (conflictRec.bundle.save.pets.length > 0 ||
          (conflictRec.bundle.save.storedPets?.length ?? 0) > 0),
    );

    // Collect all existing populated or currently locked slots (sorted newest first, conflict slot first)
    const lockedOthers = collectLockedOtherIds(slotLocks);
    const existingIds = Array.from(
      new Set<SaveSlotId>([conflictSlotId, ...conflictVault.slotIds, ...lockedOthers]),
    ).filter(
      (sid) =>
        sid === conflictSlotId ||
        Boolean(conflictVault.slots[sid]) ||
        slotLocks?.[sid]?.owner === 'other',
    );
    existingIds.sort((a, b) => {
      if (a === conflictSlotId) return -1;
      if (b === conflictSlotId) return 1;
      return (conflictVault.slots[b]?.savedAt ?? 0) - (conflictVault.slots[a]?.savedAt ?? 0);
    });

    // Always pin ONE empty slot at the VERY TOP for infinite expansion!
    const topEmptyId = allocateNextEmptySlotId(existingIds);

    return (
      <div className="lcd-submenu is-conflict-screen" role="dialog" aria-label="存档互斥冲突提示">
        <div className="lcd-submenu-head is-conflict-head">
          <span className="inline-icon-row lcd-conflict-title">
            <PixelIcon name="lock" size={14} />
            <span>
              {conflictReason === 'taken_over'
                ? '存档已被另一窗口接管'
                : '检测到多窗口打开同一存档'}
            </span>
          </span>
          <button
            type="button"
            className="savemgr-btn is-compact"
            disabled={busy}
            onClick={() => {
              sound.play('cursor');
              setConflictVault(loadSaveSlotsVault());
              onRefreshLocks();
            }}
          >
            刷新状态
          </button>
        </div>

        <div className="settings-stack scroll-y">
          <div className="lcd-conflict-banner">
            {conflictReason === 'taken_over' ? (
              <>
                存档 <b>「{conflictLabel}」</b> 已在另一窗口接管运行，当前窗口已自动保存并暂停写入。你可以从上方新建空白存档、切换到空闲槽位，或在此窗口重新接管。
              </>
            ) : (
              <>
                另一窗口正在运行 <b>「{conflictLabel}」</b>。为避免多窗口同时写入覆盖，同一存档仅允许单窗口独占，请选择新建空白存档或切换槽位：
              </>
            )}
          </div>

          {errorText && (
            <div className="savemgr-toast is-err" role="alert">
              <PixelIcon name="bomb" size={12} />
              <span>{errorText}</span>
            </div>
          )}

          <div className="savemgr-slots-list">
            {/* ALWAYS-ON-TOP EMPTY SLOT */}
            <div className="savemgr-slot-card is-empty is-conflict-empty">
              <div className="savemgr-slot-head">
                <div className="savemgr-slot-title-wrap">
                  <span className="savemgr-slot-num">{formatSlotCode(topEmptyId)}</span>
                  <strong className="savemgr-slot-name">空白新存档</strong>
                  <span className="savemgr-tag is-empty-slot">空槽位</span>
                </div>
                <span className="savemgr-slot-time">未保存</span>
              </div>

              <div className="savemgr-slot-body">
                <div className="savemgr-avatar is-empty">
                  <PixelItemImg src="/sprites/items/save-cartridge.png" size={24} />
                </div>
                <div className="savemgr-live-meta">
                  <small className="savemgr-subline">
                    无限扩展空槽位 · 可开启独立新档或复制当前进度作为分支游玩
                  </small>
                </div>
              </div>

              <div className="savemgr-slot-actions">
                <button
                  type="button"
                  className="savemgr-btn is-primary"
                  disabled={busy}
                  onClick={() => onSwitchToSlot(topEmptyId)}
                >
                  开启全新存档
                </button>
                {canCloneFromConflict && (
                  <button
                    type="button"
                    className="savemgr-btn is-gold"
                    disabled={busy}
                    onClick={() => onCloneConflictToSlot(topEmptyId)}
                  >
                    复制「{conflictLabel}」到此槽并游玩
                  </button>
                )}
              </div>
            </div>

            {/* ALL EXISTING POPULATED SAVE CARDS WITH LAST-SAVED TIME IN TOP-RIGHT */}
            {existingIds.map((sid) => {
              const rec = conflictVault.slots[sid];
              const isLockedOther = slotLocks?.[sid]?.owner === 'other';
              const summary = rec ? summarizeSaveBundle(rec.bundle) : null;
              const leadMeta =
                summary?.leadSpecies && summary.leadSpecies in SPECIES_CATALOG
                  ? SPECIES_CATALOG[summary.leadSpecies]
                  : null;
              const savedAt = rec?.savedAt ?? null;

              return (
                <div
                  key={sid}
                  className={`savemgr-slot-card ${isLockedOther ? 'is-locked-other' : 'is-linked'}`}
                >
                  <div className="savemgr-slot-head">
                    <div className="savemgr-slot-title-wrap">
                      <span className="savemgr-slot-num">{formatSlotCode(sid)}</span>
                      <strong className="savemgr-slot-name">
                        {rec ? rec.label : getDefaultSlotLabel(sid)}
                      </strong>
                      {isLockedOther ? (
                        <span className="savemgr-tag is-locked-other">另一窗口运行中</span>
                      ) : (
                        <span className="savemgr-tag is-live">空闲可切换</span>
                      )}
                    </div>
                    <span
                      className="savemgr-slot-time"
                      title={savedAt ? `最后保存：${formatSaveTimestampFull(savedAt)}` : undefined}
                    >
                      {savedAt ? formatSaveTimestamp(savedAt) : '未保存'}
                    </span>
                  </div>

                  <div className="savemgr-slot-body">
                    <div className={`savemgr-avatar ${leadMeta ? '' : 'is-empty'}`}>
                      {leadMeta && summary ? (
                        <img
                          src={leadMeta.stageSprites[summary.leadStage].static}
                          alt={leadMeta.title}
                          draggable={false}
                        />
                      ) : (
                        <PixelItemImg src="/sprites/items/save-cartridge.png" size={24} />
                      )}
                    </div>

                    {summary ? (
                      <div className="savemgr-live-meta">
                        <small className="savemgr-subline">
                          {summary.trainerName} · {summary.leadName}
                          {summary.leadLevel > 0 ? ` Lv.${summary.leadLevel}` : ''} · {summary.cityName}
                        </small>
                        <div className="savemgr-kpis">
                          <span>伙伴 {summary.totalPets}</span>
                          <span>图鉴 {summary.pokedexCount}/{summary.pokedexTotal}</span>
                          <span>金币 {summary.coins}</span>
                          <span>星沙 {summary.stardust}</span>
                        </div>
                      </div>
                    ) : (
                      <div className="savemgr-live-meta">
                        <small className="savemgr-subline">该槽位尚未保存伙伴进度</small>
                      </div>
                    )}
                  </div>

                  <div className="savemgr-slot-actions">
                    {isLockedOther ? (
                      <button
                        type="button"
                        className="savemgr-btn is-danger-ghost"
                        disabled={busy}
                        onClick={() => onTakeoverSlot(sid)}
                      >
                        {busy ? '正在接管...' : '在此窗口接管此存档'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="savemgr-btn is-primary"
                        disabled={busy}
                        onClick={() => onSwitchToSlot(sid)}
                      >
                        切换到此存档游玩
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="lcd-conflict-foot">
            提示：选择顶部空白新存档或任意空闲槽位后，多个窗口将完全独立、互不干扰；点击「在此窗口接管此存档」则会让原窗口安全保存并让出占用。
          </div>
        </div>
      </div>
    );
  }

  if (mode !== 'saves') return null;

  return (
    <div className="lcd-submenu">
      <div className="lcd-submenu-head">
        <span className="inline-icon-row">
          <PixelItemImg src="/sprites/items/save-cartridge.png" size={16} />
          <span>存档管理</span>
        </span>
        <button
          type="button"
          className="lcd-mini-close"
          onClick={() => {
            sound.play('cancel');
            onGoBack();
          }}
        >
          返回
        </button>
      </div>
      <div className="settings-stack scroll-y">
        <SaveManagerPanel
          save={realSave ?? save}
          activeSlotId={activeSlotId}
          slotLocks={slotLocks}
          onSwitchSlot={onSwitchSlot}
          onApplySaveBundle={onApplySaveBundle}
          onResetSave={onResetSave}
        />
      </div>
    </div>
  );
};
