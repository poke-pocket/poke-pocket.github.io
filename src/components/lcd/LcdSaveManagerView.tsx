import React, { useMemo, useRef, useState } from 'react';
import { SPECIES_CATALOG } from '../../data/catalog';
import type { GameSave } from '../../types/pet';
import { useDevMode } from '../../utils/devMode';
import {
  SAVE_SLOT_IDS,
  buildSaveBundle,
  createAutoBackupSnapshot,
  deleteSaveSlot,
  downloadSaveBundleFile,
  encodeSaveCode,
  formatByteSize,
  formatSaveTimestamp,
  loadSaveSlotsVault,
  markActiveSaveSlot,
  parseImportedSaveText,
  renameSaveSlot,
  saveCurrentToSlot,
  summarizeSaveBundle,
  type SaveBundleV1,
  type SaveSlotId,
  type SaveSlotsVault,
} from '../../utils/saveManager';
import { sound } from '../../utils/sound';
import { loadWorldCheckpoint } from '../../utils/worldCheckpoint';
import { PixelIcon, PixelItemImg } from '../PixelSprite';
import type { LcdSharedCtx } from './lcdViewTypes';

export interface SaveManagerPanelProps {
  save: GameSave;
  onApplySaveBundle?: (bundle: SaveBundleV1, feedbackLabel?: string) => void;
  onResetSave: () => void;
}

type PendingConfirm =
  | { kind: 'load_slot'; slotId: SaveSlotId }
  | { kind: 'overwrite_slot'; slotId: SaveSlotId }
  | { kind: 'delete_slot'; slotId: SaveSlotId }
  | { kind: 'restore_backup' }
  | { kind: 'reset_current' }
  | null;

export const SaveManagerPanel: React.FC<SaveManagerPanelProps> = ({
  save,
  onApplySaveBundle,
  onResetSave,
}) => {
  const [devMode] = useDevMode();
  const [vault, setVault] = useState<SaveSlotsVault>(() => loadSaveSlotsVault());
  const [statusMsg, setStatusMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm>(null);
  const [editingSlotId, setEditingSlotId] = useState<SaveSlotId | null>(null);
  const [editingLabel, setEditingLabel] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const statusTimerRef = useRef<number | null>(null);

  const flashStatus = (kind: 'ok' | 'err', text: string) => {
    setStatusMsg({ kind, text });
    if (statusTimerRef.current) window.clearTimeout(statusTimerRef.current);
    statusTimerRef.current = window.setTimeout(() => setStatusMsg(null), 3800);
  };

  const liveBundle = useMemo(
    () => buildSaveBundle(save, loadWorldCheckpoint(), '当前实时存档'),
    [save],
  );
  const liveSummary = useMemo(() => summarizeSaveBundle(liveBundle), [liveBundle]);

  const parsedImport = useMemo(() => {
    if (!importText.trim()) return null;
    return parseImportedSaveText(importText);
  }, [importText]);

  const handleSaveToSlot = (slotId: SaveSlotId) => {
    const res = saveCurrentToSlot(slotId, save, loadWorldCheckpoint());
    setVault(res.vault);
    setPendingConfirm(null);
    if (res.ok) {
      sound.play('confirm');
      const idx = SAVE_SLOT_IDS.indexOf(slotId) + 1;
      flashStatus('ok', `已将当前进度与 3D 坐标保存到「卡带槽 0${idx}」！`);
    } else {
      sound.play('cancel');
      flashStatus('err', res.error ?? '保存失败');
    }
  };

  const handleLoadSlot = (slotId: SaveSlotId) => {
    const rec = vault.slots[slotId];
    if (!rec || !onApplySaveBundle) return;
    const nextVault = createAutoBackupSnapshot(
      `读取「${rec.label}」前自动备份`,
      save,
      loadWorldCheckpoint(),
    );
    markActiveSaveSlot(slotId);
    setVault({ ...nextVault, activeSlotId: slotId });
    setPendingConfirm(null);
    sound.play('confirm');
    onApplySaveBundle(rec.bundle, `已读取存档「${rec.label}」！`);
    flashStatus('ok', `已读取「${rec.label}」（原进度已自动备份）`);
  };

  const handleDeleteSlot = (slotId: SaveSlotId) => {
    const label = vault.slots[slotId]?.label ?? slotId;
    const res = deleteSaveSlot(slotId);
    setVault(res.vault);
    setPendingConfirm(null);
    sound.play('cancel');
    flashStatus('ok', `已清空「${label}」`);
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
    const fresh = buildSaveBundle(save, loadWorldCheckpoint(), liveSummary.trainerName);
    downloadSaveBundleFile(fresh);
    sound.play('confirm');
    flashStatus('ok', '已导出完整 .json 存档文件（含 3D 位置与图鉴）');
  };

  const handleCopySaveCode = async () => {
    const fresh = buildSaveBundle(save, loadWorldCheckpoint(), liveSummary.trainerName);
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
      '导入外部存档前自动备份',
      save,
      loadWorldCheckpoint(),
    );
    markActiveSaveSlot(null);
    setVault({ ...nextVault, activeSlotId: null });
    setImportText('');
    setImportOpen(false);
    sound.play('confirm');
    onApplySaveBundle(parsedImport.bundle, '已导入并切换至外部存档！');
    flashStatus('ok', '外部存档已生效（原进度已自动备份）');
  };

  const handleImportToSlot = (slotId: SaveSlotId) => {
    if (!parsedImport || !parsedImport.ok) return;
    const label =
      parsedImport.bundle.label ||
      `导入·${parsedImport.summary.trainerName}`.slice(0, 24);
    const res = saveCurrentToSlot(
      slotId,
      parsedImport.bundle.save,
      parsedImport.bundle.worldCheckpoint,
      label,
      parsedImport.bundle.exportedAt,
    );
    setVault(res.vault);
    if (res.ok) {
      sound.play('confirm');
      const idx = SAVE_SLOT_IDS.indexOf(slotId) + 1;
      setImportText('');
      setImportOpen(false);
      flashStatus('ok', `已将外部存档存入「卡带槽 0${idx}」，当前进度未受影响`);
    } else {
      sound.play('cancel');
      flashStatus('err', res.error ?? '存入槽位失败');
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
    const nextVault = createAutoBackupSnapshot('重置存档前自动备份', save, loadWorldCheckpoint());
    markActiveSaveSlot(null);
    setVault({ ...nextVault, activeSlotId: null });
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
          <PixelItemImg src="/sprites/items/poke-ball.png" size={26} />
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

  return (
    <div className="savemgr-stack">
      {statusMsg && (
        <div className={`savemgr-toast ${statusMsg.kind === 'err' ? 'is-err' : 'is-ok'}`} role="status">
          <PixelIcon name={statusMsg.kind === 'err' ? 'bomb' : 'sparkle'} size={12} />
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* 1. CURRENT ACTIVE SAVE BANNER */}
      <div className="savemgr-live-card">
        <div className="savemgr-live-top">
          <div className="savemgr-live-id">
            {renderLeadThumb(liveSummary.leadSpecies, liveSummary.leadStage)}
            <div className="savemgr-live-meta">
              <div className="savemgr-title-line">
                <span className="savemgr-tag is-live">LIVE</span>
                <strong>{liveSummary.trainerName}</strong>
                {devMode && <span className="savemgr-tag is-dev">仅存真实数据</span>}
              </div>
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
                    立即加载此存档
                  </button>
                  {SAVE_SLOT_IDS.map((sid, idx) => (
                    <button
                      key={sid}
                      type="button"
                      className="savemgr-btn is-compact"
                      onClick={() => handleImportToSlot(sid)}
                    >
                      存入槽 0{idx + 1}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 2. THREE CARTRIDGE SAVE SLOTS */}
      <div className="savemgr-section-label">
        <span>卡带多槽位存档（自动记录队伍、图鉴、研究所与 3D 坐标）</span>
      </div>
      <div className="savemgr-slots-list">
        {SAVE_SLOT_IDS.map((slotId, idx) => {
          const rec = vault.slots[slotId];
          const isLinked = vault.activeSlotId === slotId;
          const isEditing = editingSlotId === slotId;

          if (!rec) {
            return (
              <div key={slotId} className="savemgr-slot-card is-empty">
                <div className="savemgr-slot-empty-left">
                  <span className="savemgr-slot-num">SLOT 0{idx + 1}</span>
                  <span className="savemgr-empty-hint">空卡带槽位 · 可保存一份独立冒险快照</span>
                </div>
                <button
                  type="button"
                  className="savemgr-btn is-gold"
                  onClick={() => handleSaveToSlot(slotId)}
                >
                  保存到此槽位
                </button>
              </div>
            );
          }

          const summary = summarizeSaveBundle(rec.bundle);
          const confirmingLoad =
            pendingConfirm?.kind === 'load_slot' && pendingConfirm.slotId === slotId;
          const confirmingOverwrite =
            pendingConfirm?.kind === 'overwrite_slot' && pendingConfirm.slotId === slotId;
          const confirmingDelete =
            pendingConfirm?.kind === 'delete_slot' && pendingConfirm.slotId === slotId;

          return (
            <div key={slotId} className={`savemgr-slot-card ${isLinked ? 'is-linked' : ''}`}>
              <div className="savemgr-slot-head">
                <div className="savemgr-slot-title-wrap">
                  <span className="savemgr-slot-num">SLOT 0{idx + 1}</span>
                  {isLinked && <span className="savemgr-tag is-live">最近同步</span>}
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
                      <strong className="savemgr-slot-name">{rec.label}</strong>
                      <button
                        type="button"
                        className="savemgr-inline-link"
                        onClick={() => {
                          setEditingSlotId(slotId);
                          setEditingLabel(rec.label);
                        }}
                      >
                        改名
                      </button>
                    </>
                  )}
                </div>
                <span className="savemgr-slot-time">{formatSaveTimestamp(rec.savedAt)}</span>
              </div>

              <div className="savemgr-slot-body">
                {renderLeadThumb(summary.leadSpecies, summary.leadStage)}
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
              </div>

              <div className="savemgr-slot-actions">
                {confirmingLoad ? (
                  <>
                    <button
                      type="button"
                      className="savemgr-btn is-primary"
                      onClick={() => handleLoadSlot(slotId)}
                    >
                      确认读取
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
                      onClick={() => handleSaveToSlot(slotId)}
                    >
                      确认覆盖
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
                      onClick={() => setPendingConfirm({ kind: 'load_slot', slotId })}
                    >
                      读取
                    </button>
                    <button
                      type="button"
                      className="savemgr-btn"
                      onClick={() => setPendingConfirm({ kind: 'overwrite_slot', slotId })}
                    >
                      覆盖保存
                    </button>
                    <button
                      type="button"
                      className="savemgr-btn is-compact"
                      onClick={() => {
                        downloadSaveBundleFile(rec.bundle);
                        sound.play('confirm');
                        flashStatus('ok', `已导出「${rec.label}」`);
                      }}
                    >
                      导出
                    </button>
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
              <span className="savemgr-slot-time">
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
                      恢复备份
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

      {/* 4. DANGER ZONE: RESET CURRENT SAVE */}
      <div className="savemgr-danger-card">
        <div className="savemgr-danger-info">
          <strong>重新开局（重置当前实时存档）</strong>
          <small>清空当前实时进度并重新挑选初始伙伴；重置前会自动保留一份可恢复备份，不影响卡带槽位。</small>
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
              重置存档
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export const LcdSaveManagerView: React.FC<{ ctx: LcdSharedCtx }> = ({ ctx }) => {
  const { mode, onApplySaveBundle, onGoBack, onResetSave, realSave, save } = ctx;

  if (mode !== 'saves') return null;

  return (
    <div className="lcd-submenu">
      <div className="lcd-submenu-head">
        <span className="inline-icon-row">
          <PixelItemImg src="/sprites/items/poke-radar.png" size={15} />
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
          onApplySaveBundle={onApplySaveBundle}
          onResetSave={onResetSave}
        />
      </div>
    </div>
  );
};
