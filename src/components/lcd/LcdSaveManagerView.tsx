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
import { type AppLang } from '../../data/i18n';
import { trSpeciesName } from '../../data/i18nGame';
import {
  trCityName,
  trDefaultTrainerProfile,
  trSaveReason,
  trSaveSlotLabel,
  trSaveTimestamp,
} from '../../data/i18nHandheld';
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
  const lang: AppLang = save.prefs?.language ?? 'zh';
  const l = (zh: string, en: string, ja: string) => (lang === 'en' ? en : lang === 'ja' ? ja : zh);
  const trTrainer = (n: string) =>
    trDefaultTrainerProfile(lang, { name: n, title: '', bio: '' }).name;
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
      flashStatus('err', l('该槽位正被其他窗口独占运行中，无法覆盖写入', 'Slot is active in another tab and cannot be overwritten.', '他のタブで使用中のため上書きできません'));
      setPendingConfirm(null);
      return;
    }
    const res = saveCurrentToSlot(slotId, save, loadWorldCheckpoint());
    setVault(res.vault);
    setPendingConfirm(null);
    if (res.ok) {
      sound.play('confirm');
      flashStatus('ok', l(`已将当前进度与 3D 坐标保存到「${formatSlotCode(slotId)}」！`, `Saved current progress & 3D position to ${formatSlotCode(slotId)}!`, `${formatSlotCode(slotId)} に現在の進行と3D位置を保存しました！`));
    } else {
      sound.play('cancel');
      flashStatus('err', res.error ?? l('保存失败', 'Save failed', '保存に失敗しました'));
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
      flashStatus('ok', l(`已切换至「${formatSlotCode(slotId)}」并独占锁定！`, `Switched to ${formatSlotCode(slotId)} and locked exclusively!`, `${formatSlotCode(slotId)} に切替＆専有ロックしました！`));
    } else {
      sound.play('cancel');
      flashStatus('err', res.error ?? l('切换存档失败，该槽位可能正被其他窗口占用', 'Switch failed — slot may be open in another tab.', '切替失敗：他のタブで使用中の可能性があります'));
    }
  };

  const handleDeleteSlot = (slotId: SaveSlotId) => {
    if (slotId === activeSlotId || isSlotLockedByOther(slotId)) {
      sound.play('cancel');
      flashStatus('err', l('运行中的存档槽位无法直接删除，请先切换槽位或使用下方重置', 'Cannot delete an active slot — switch slots or use Reset below.', '実行中のスロットは削除できません。別スロットへ切替かリセットを使ってください'));
      setPendingConfirm(null);
      return;
    }
    const label = trSaveSlotLabel(lang, vault.slots[slotId]?.label ?? getDefaultSlotLabel(slotId));
    const res = deleteSaveSlot(slotId);
    setVault(res.vault);
    setPendingConfirm(null);
    sound.play('cancel');
    flashStatus('ok', l(`已删除「${label}」`, `Deleted "${label}"`, `「${label}」を削除しました`));
  };

  const handleCommitRename = (slotId: SaveSlotId) => {
    const res = renameSaveSlot(slotId, editingLabel);
    setVault(res.vault);
    setEditingSlotId(null);
    setEditingLabel('');
    if (res.ok) {
      sound.play('confirm');
      flashStatus('ok', l('存档备注已更新', 'Slot name updated', 'スロット名を更新しました'));
    }
  };

  const handleExportLiveJson = () => {
    const fresh = buildSaveBundle(save, loadWorldCheckpoint(), activeSlotLabel);
    downloadSaveBundleFile(fresh);
    sound.play('confirm');
    flashStatus('ok', l('已导出完整 .json 存档文件（含 3D 位置与图鉴）', 'Exported full .json save file (with 3D position & Pokédex)', '.json セーブファイルを書き出しました'));
  };

  const handleCopySlotDirectUrl = async (slotId: SaveSlotId) => {
    const url = buildSaveSlotUrl(slotId);
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(url);
        sound.play('confirm');
        flashStatus('ok', l(`已复制「${formatSlotCode(slotId)}」直达链接，可粘贴到新窗口独立游玩`, `Copied direct link for ${formatSlotCode(slotId)} — paste in a new tab!`, `${formatSlotCode(slotId)} の直リンクをコピーしました`));
        return;
      }
    } catch {
      // fallback
    }
    flashStatus('ok', l(`直达链接：?save=${slotId}`, `Direct URL: ?save=${slotId}`, `直リンク：?save=${slotId}`));
  };

  const handleCopySaveCode = async () => {
    const fresh = buildSaveBundle(save, loadWorldCheckpoint(), activeSlotLabel);
    const code = encodeSaveCode(fresh);
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(code);
        sound.play('confirm');
        flashStatus('ok', l(`已复制便携存档码（${formatByteSize(code.length)}），可跨设备粘贴导入`, `Copied portable save code (${formatByteSize(code.length)})!`, `移行コード（${formatByteSize(code.length)}）をコピーしました`));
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
      flashStatus('ok', l('已复制便携存档码（PKP1），可跨设备粘贴导入', 'Copied portable PKP1 save code!', 'PKP1移行コードをコピーしました'));
    } catch {
      sound.play('cancel');
      flashStatus('err', l('浏览器阻止了剪贴板写入，请改用「导出 .json」', 'Clipboard blocked — please use Export .json instead.', 'クリップボードがブロックされました。.json書き出しをご利用ください'));
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      sound.play('cancel');
      flashStatus('err', l('文件过大（超过 4MB），不是有效的 POKé POCKET 存档', 'File too large (>4MB) — not a valid POKé POCKET save.', 'ファイルが大きすぎます（4MB超）'));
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
        flashStatus('ok', l(`已解析文件「${file.name}」，请确认导入方式`, `Parsed "${file.name}" — choose how to import below.`, `「${file.name}」を読み込みました。インポート方法を選択してください`));
      } else {
        sound.play('cancel');
        flashStatus('err', check.error);
      }
    };
    reader.onerror = () => {
      sound.play('cancel');
      flashStatus('err', l('读取文件失败，请重试', 'Failed to read file — please try again.', 'ファイル読み込みに失敗しました'));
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
    onApplySaveBundle(parsedImport.bundle, l('已导入外部存档到当前运行槽位！', 'Imported save into active slot!', '外部セーブを現在スロットへ適用しました！'));
    flashStatus('ok', l('外部存档已生效（原进度已自动备份）', 'Save imported! (Previous save backed up automatically)', 'インポート完了（元データは自動バックアップ済）'));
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
      flashStatus('ok', l(`已导入为新存档「${formatSlotCode(nextId)}」，当前进度未受影响`, `Imported as new slot ${formatSlotCode(nextId)} (current save untouched)`, `新スロット ${formatSlotCode(nextId)} として保存しました`));
    } else {
      sound.play('cancel');
      flashStatus('err', res.error ?? l('存入新槽位失败', 'Failed to save new slot', '新スロット保存に失敗しました'));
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
    onApplySaveBundle(prevBundle, l('已从自动备份恢复进度！', 'Restored progress from Auto-Backup!', '自動バックアップから復元しました！'));
    flashStatus('ok', l('已成功恢复上次自动备份！', 'Auto-Backup restored successfully!', '自動バックアップを復元しました！'));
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
            <span className="savemgr-tag is-live">{l('独占运行中', 'Active', '実行中')}</span>
            {isNamedSaveProfile(activeSlotId) && (
              <span className="savemgr-tag is-backup">{l('URL 隔离档', 'URL Profile', 'URL分離')}</span>
            )}
            <strong>{trTrainer(liveSummary.trainerName)}</strong>
            {devMode && <span className="savemgr-tag is-dev">{l('仅存真实数据', 'Real Data Only', '実データのみ')}</span>}
          </div>
          <span className="savemgr-slot-time" title={`${l('最后保存：', 'Last saved: ', '最終保存：')}${formatSaveTimestampFull(activeSavedAt)}`}>
            {trSaveTimestamp(lang, formatSaveTimestamp(activeSavedAt))}
          </span>
        </div>

        <div className="savemgr-live-id">
          {renderLeadThumb(liveSummary.leadSpecies, liveSummary.leadStage)}
          <div className="savemgr-live-meta">
            <small className="savemgr-subline">
              {l('领队', 'Lead', '先頭')} {trSpeciesName(lang, liveSummary.leadName)}
              {liveSummary.leadLevel > 0 ? ` Lv.${liveSummary.leadLevel}` : ''} · {trCityName(lang, liveSummary.cityName)} · {formatByteSize(liveSummary.byteSize)}
            </small>
            <div className="savemgr-kpis">
              <span>{l('伙伴', 'Pets', '仲間')} {liveSummary.totalPets}</span>
              <span>{l('图鉴', 'Dex', '図鑑')} {liveSummary.pokedexCount}/{liveSummary.pokedexTotal}</span>
              <span>{l('金币', 'Coins', 'コイン')} {liveSummary.coins}</span>
              <span>{l('星沙', 'Sand', '星砂')} {liveSummary.stardust}</span>
            </div>
          </div>
        </div>

        <div className="savemgr-toolbar">
          <button type="button" className="savemgr-btn is-gold" onClick={handleExportLiveJson}>
            <PixelIcon name="book" size={11} />
            <span>{l('导出 .json', 'Export .json', '.json書出')}</span>
          </button>
          <button type="button" className="savemgr-btn" onClick={handleCopySaveCode}>
            <PixelIcon name="sparkle" size={11} />
            <span>{l('复制存档码', 'Copy Code', 'コード複製')}</span>
          </button>
          <button
            type="button"
            className="savemgr-btn"
            onClick={() => handleCopySlotDirectUrl(activeSlotId)}
            title={l(`复制直达此存档的链接（?save=${activeSlotId}）`, `Copy direct URL (?save=${activeSlotId})`, `直リンクをコピー（?save=${activeSlotId}）`)}
          >
            <PixelIcon name="house" size={11} />
            <span>{l('复制直达链接', 'Copy Link', '直リンク')}</span>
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
            <span>{importOpen ? l('收起导入', 'Close Import', '閉じる') : l('导入存档', 'Import Save', 'インポート')}</span>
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
              <strong>{l('导入外部存档（支持 .json 文件或 PKP1 存档码）', 'Import Save (.json file or PKP1 code)', '外部セーブ読込（.json / PKP1コード）')}</strong>
              <button
                type="button"
                className="savemgr-btn is-compact"
                onClick={() => fileInputRef.current?.click()}
              >
                {l('选择本地文件', 'Choose File', 'ファイル選択')}
              </button>
            </div>
            <textarea
              className="savemgr-import-input"
              rows={3}
              placeholder={l('在此粘贴 PKP1:... 存档码或 .json 存档文本...', 'Paste PKP1:... save code or .json text here...', 'PKP1:... コードまたは .json を貼り付け...')}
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
                      <span className="savemgr-tag is-valid">{l('校验通过', 'Valid', '検証OK')}</span>
                      <strong>{trTrainer(parsedImport.summary.trainerName)}</strong>
                    </div>
                    <small className="savemgr-subline">
                      {trSpeciesName(lang, parsedImport.summary.leadName)} Lv.{parsedImport.summary.leadLevel} · {l('伙伴', 'Pets', '仲間')} {parsedImport.summary.totalPets} · {l('图鉴', 'Dex', '図鑑')} {parsedImport.summary.pokedexCount}/{parsedImport.summary.pokedexTotal} · {l('金币', 'Coins', 'コイン')} {parsedImport.summary.coins} · {trCityName(lang, parsedImport.summary.cityName)}
                    </small>
                  </div>
                </div>
                <div className="savemgr-import-actions">
                  <button
                    type="button"
                    className="savemgr-btn is-primary"
                    onClick={handleImportApplyLive}
                  >
                    {l(`覆盖导入到 ${activeSlotCode}`, `Overwrite ${activeSlotCode}`, `${activeSlotCode} へ上書き`)}
                  </button>
                  <button
                    type="button"
                    className="savemgr-btn is-gold is-compact"
                    onClick={handleImportAsNewSlot}
                  >
                    {l(`导入为新存档（${formatSlotCode(topEmptySlotId)}）`, `Import as New (${formatSlotCode(topEmptySlotId)})`, `新規保存（${formatSlotCode(topEmptySlotId)}）`)}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 2. UNLIMITED CARTRIDGE SAVE SLOTS (ALWAYS 1 EMPTY SLOT PINNED AT TOP!) */}
      <div className="savemgr-section-label">
        <span>
          {l(
            `卡带存档列表（共 ${existingSlotIds.length} 个 · 无限扩展 · 支持 URL ?save=slot_2 / ?save=debug）`,
            `Cartridge Slots (${existingSlotIds.length} saved · Unlimited · URL ?save=slot_2)`,
            `カートリッジスロット（全 ${existingSlotIds.length} 件・無制限拡張・?save=slot_2対応）`,
          )}
        </span>
      </div>
      <div className="savemgr-slots-list">
        {/* ALWAYS-ON-TOP EMPTY SLOT FOR UNLIMITED EXPANSION */}
        <div className="savemgr-slot-card is-empty is-conflict-empty">
          <div className="savemgr-slot-head">
            <div className="savemgr-slot-title-wrap">
              <span className="savemgr-slot-num">{formatSlotCode(topEmptySlotId)}</span>
              <strong className="savemgr-slot-name">{l('空白新存档', 'New Empty Save', '空きスロット')}</strong>
              <span className="savemgr-tag is-empty-slot">{l('空槽位', 'Empty', '空き')}</span>
            </div>
            <span className="savemgr-slot-time">{l('未保存', 'Unsaved', '未保存')}</span>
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
                  {l('确认开启全新存档', 'Confirm New Save', '新規データ開始')}
                </button>
                <button
                  type="button"
                  className="savemgr-btn is-compact"
                  onClick={() => setPendingConfirm(null)}
                >
                  {l('取消', 'Cancel', 'キャンセル')}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="savemgr-btn is-gold is-compact"
                  onClick={() => handleBackupToSlot(topEmptySlotId)}
                >
                  {l('复制当前存档到此槽', 'Copy Current Here', '現在データを複製')}
                </button>
                <button
                  type="button"
                  className="savemgr-btn is-primary is-compact"
                  onClick={() => setPendingConfirm({ kind: 'new_in_slot', slotId: topEmptySlotId })}
                >
                  {l('新建独立存档并切换', 'Start New Save', '新規作成して切替')}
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
          const displayLabel = trSaveSlotLabel(lang, rec?.label || getDefaultSlotLabel(slotId));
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
                  {isMine && <span className="savemgr-tag is-live">{l('当前窗口运行', 'Running Here', '現在タブ実行')}</span>}
                  {isLockedOther && <span className="savemgr-tag is-locked-other">{l('另一窗口占用中', 'Open in Another Tab', '別タブ使用中')}</span>}
                  {!isMine && !isLockedOther && <span className="savemgr-tag is-empty-slot">{l('空闲', 'Idle', '待機中')}</span>}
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
                        {l('保存', 'Save', '保存')}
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
                          {l('改名', 'Rename', '名前変更')}
                        </button>
                      )}
                    </>
                  )}
                </div>
                <span
                  className="savemgr-slot-time"
                  title={displaySavedAt ? `${l('最后保存：', 'Last saved: ', '最終保存：')}${formatSaveTimestampFull(displaySavedAt)}` : undefined}
                >
                  {displaySavedAt ? trSaveTimestamp(lang, formatSaveTimestamp(displaySavedAt)) : l('新建中', 'Creating', '作成中')}
                </span>
              </div>

              <div className="savemgr-slot-body">
                {renderLeadThumb(summary?.leadSpecies ?? null, summary?.leadStage ?? 'baby')}
                {summary ? (
                  <div className="savemgr-live-meta">
                    <small className="savemgr-subline">
                      {trTrainer(summary.trainerName)} · {trSpeciesName(lang, summary.leadName)}
                      {summary.leadLevel > 0 ? ` Lv.${summary.leadLevel}` : ''} · {trCityName(lang, summary.cityName)}
                    </small>
                    <div className="savemgr-kpis">
                      <span>{l('伙伴', 'Pets', '仲間')} {summary.totalPets}</span>
                      <span>{l('图鉴', 'Dex', '図鑑')} {summary.pokedexCount}/{summary.pokedexTotal}</span>
                      <span>{l('金币', 'Coins', 'コイン')} {summary.coins}</span>
                      <span>{l('星沙', 'Sand', '星砂')} {summary.stardust}</span>
                    </div>
                  </div>
                ) : (
                  <div className="savemgr-live-meta">
                    <small className="savemgr-subline">{l('另一窗口正在初始化此新存档', 'Another tab is initializing this save', '別タブで新規セーブを初期化中')}</small>
                  </div>
                )}
              </div>

              <div className="savemgr-slot-actions">
                {isMine ? (
                  <span className="savemgr-running-note">{l('自动实时保存中 · 不会与其他窗口冲突', 'Auto-saving live · Isolated from other tabs', 'リアルタイム自動保存中・他タブと競合しません')}</span>
                ) : isLockedOther ? (
                  confirmingSwitch ? (
                    <>
                      <button
                        type="button"
                        className="savemgr-btn is-danger"
                        disabled={switchingBusy}
                        onClick={() => handleSwitchActiveSlot(slotId, true)}
                      >
                        {l('确认接管并切换', 'Confirm Takeover', '引き継いで切替')}
                      </button>
                      <button
                        type="button"
                        className="savemgr-btn is-compact"
                        onClick={() => setPendingConfirm(null)}
                      >
                        {l('取消', 'Cancel', 'キャンセル')}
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
                        {l('接管并切换', 'Take Over', '引き継ぐ')}
                      </button>
                      {displayBundle && (
                        <button
                          type="button"
                          className="savemgr-btn is-compact"
                          onClick={() => {
                            downloadSaveBundleFile(displayBundle);
                            sound.play('confirm');
                            flashStatus('ok', l(`已导出「${displayLabel}」`, `Exported "${displayLabel}"`, `「${displayLabel}」を書き出しました`));
                          }}
                        >
                          {l('导出', 'Export', '書出')}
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
                      {l('确认切换运行', 'Confirm Switch', '切替を確定')}
                    </button>
                    <button
                      type="button"
                      className="savemgr-btn is-compact"
                      onClick={() => setPendingConfirm(null)}
                    >
                      {l('取消', 'Cancel', 'キャンセル')}
                    </button>
                  </>
                ) : confirmingOverwrite ? (
                  <>
                    <button
                      type="button"
                      className="savemgr-btn is-gold"
                      onClick={() => handleBackupToSlot(slotId)}
                    >
                      {l('确认覆盖备份', 'Confirm Overwrite', '上書きを確定')}
                    </button>
                    <button
                      type="button"
                      className="savemgr-btn is-compact"
                      onClick={() => setPendingConfirm(null)}
                    >
                      {l('取消', 'Cancel', 'キャンセル')}
                    </button>
                  </>
                ) : confirmingDelete ? (
                  <>
                    <button
                      type="button"
                      className="savemgr-btn is-danger"
                      onClick={() => handleDeleteSlot(slotId)}
                    >
                      {l('确认删除', 'Confirm Delete', '削除を確定')}
                    </button>
                    <button
                      type="button"
                      className="savemgr-btn is-compact"
                      onClick={() => setPendingConfirm(null)}
                    >
                      {l('取消', 'Cancel', 'キャンセル')}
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
                      {l('切换运行', 'Load Slot', '切替')}
                    </button>
                    <button
                      type="button"
                      className="savemgr-btn"
                      onClick={() => setPendingConfirm({ kind: 'overwrite_slot', slotId })}
                    >
                      {l('覆盖备份', 'Overwrite', '上書き')}
                    </button>
                    {displayBundle && (
                      <button
                        type="button"
                        className="savemgr-btn is-compact"
                        onClick={() => {
                          downloadSaveBundleFile(displayBundle);
                          sound.play('confirm');
                          flashStatus('ok', l(`已导出「${displayLabel}」`, `Exported "${displayLabel}"`, `「${displayLabel}」を書き出しました`));
                        }}
                      >
                        {l('导出', 'Export', '書出')}
                      </button>
                    )}
                    <button
                      type="button"
                      className="savemgr-btn is-compact is-danger-ghost"
                      onClick={() => setPendingConfirm({ kind: 'delete_slot', slotId })}
                    >
                      {l('删除', 'Delete', '削除')}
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
                <span className="savemgr-tag is-backup">{l('自动备份', 'Auto-Backup', '自動バックアップ')}</span>
                <strong>{trSaveReason(lang, vault.autoBackup.reason)}</strong>
              </div>
              <span
                className="savemgr-slot-time"
                title={`${l('备份时间：', 'Backed up: ', 'バックアップ時刻：')}${formatSaveTimestampFull(vault.autoBackup.savedAt)}`}
              >
                {trSaveTimestamp(lang, formatSaveTimestamp(vault.autoBackup.savedAt))}
              </span>
            </div>
            <div className="savemgr-backup-row">
              <small className="savemgr-subline">
                {trTrainer(bSum.trainerName)} · {trSpeciesName(lang, bSum.leadName)} Lv.{bSum.leadLevel} · {l('伙伴', 'Pets', '仲間')} {bSum.totalPets} · {l('图鉴', 'Dex', '図鑑')} {bSum.pokedexCount}/{bSum.pokedexTotal} · {l('金币', 'Coins', 'コイン')} {bSum.coins}
              </small>
              <div className="savemgr-slot-actions">
                {confirmingRestore ? (
                  <>
                    <button
                      type="button"
                      className="savemgr-btn is-primary"
                      onClick={handleRestoreAutoBackup}
                    >
                      {l('确认恢复', 'Confirm Restore', '復元を確定')}
                    </button>
                    <button
                      type="button"
                      className="savemgr-btn is-compact"
                      onClick={() => setPendingConfirm(null)}
                    >
                      {l('取消', 'Cancel', 'キャンセル')}
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className="savemgr-btn is-gold is-compact"
                      onClick={() => setPendingConfirm({ kind: 'restore_backup' })}
                    >
                      {l('恢复到当前槽位', 'Restore Here', '現在スロットへ復元')}
                    </button>
                    <button
                      type="button"
                      className="savemgr-btn is-compact"
                      onClick={() => {
                        downloadSaveBundleFile(vault.autoBackup!.bundle, 'poke-pocket-backup');
                        sound.play('confirm');
                      }}
                    >
                      {l('导出', 'Export', '書出')}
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
          <strong>{l(`重置当前槽位（${activeSlotCode}）`, `Reset Active Slot (${activeSlotCode})`, `現在スロット初期化（${activeSlotCode}）`)}</strong>
          <small>{l('清空当前运行槽位并重新挑选初始伙伴；重置前会自动保留一份可恢复备份，不影响其他卡带槽位。', 'Clear this slot and pick a new starter; an auto-backup is saved beforehand without affecting other slots.', '現在スロットを初期化して最初のパートナーを選び直します（事前に自動バックアップ作成、他スロットは安全です）。')}</small>
        </div>
        <div className="savemgr-slot-actions">
          {pendingConfirm?.kind === 'reset_current' ? (
            <>
              <button
                type="button"
                className="savemgr-btn is-danger"
                onClick={handleConfirmResetCurrent}
              >
                {l('确认重置', 'Confirm Reset', '初期化を確定')}
              </button>
              <button
                type="button"
                className="savemgr-btn is-compact"
                onClick={() => setPendingConfirm(null)}
              >
                {l('取消', 'Cancel', 'キャンセル')}
              </button>
            </>
          ) : (
            <button
              type="button"
              className="savemgr-btn is-danger-ghost"
              onClick={() => setPendingConfirm({ kind: 'reset_current' })}
            >
              {l('重置此槽', 'Reset Slot', '初期化')}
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
  const lang: AppLang = (realSave ?? save).prefs?.language ?? 'zh';
  const l = (zh: string, en: string, ja: string) => (lang === 'en' ? en : lang === 'ja' ? ja : zh);
  const trTrainer = (n: string) =>
    trDefaultTrainerProfile(lang, { name: n, title: '', bio: '' }).name;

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
    const conflictLabel = trSaveSlotLabel(lang, conflictRec?.label || getDefaultSlotLabel(conflictSlotId));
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
      <div className="lcd-submenu is-conflict-screen" role="dialog" aria-label={l('存档互斥冲突提示', 'Save Slot Conflict', 'セーブスロット競合')}>
        <div className="lcd-submenu-head is-conflict-head">
          <span className="inline-icon-row lcd-conflict-title">
            <PixelIcon name="lock" size={14} />
            <span>
              {conflictReason === 'taken_over'
                ? l('存档已被另一窗口接管', 'Save Taken Over by Another Tab', '別タブに引き継がれました')
                : l('检测到多窗口打开同一存档', 'Same Save Open in Another Tab', '同一セーブの多重起動を検出')}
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
            {l('刷新状态', 'Refresh', '更新')}
          </button>
        </div>

        <div className="settings-stack scroll-y">
          <div className="lcd-conflict-banner">
            {conflictReason === 'taken_over' ? (
              <>
                {l('存档', 'Save', 'セーブ')} <b>{l(`「${conflictLabel}」`, `"${conflictLabel}"`, `「${conflictLabel}」`)}</b> {l(
                  '已在另一窗口接管运行，当前窗口已自动保存并暂停写入。你可以从上方新建空白存档、切换到空闲槽位，或在此窗口重新接管。',
                  'was taken over by another tab. This tab saved safely and paused writes. Start a new slot, switch to an idle slot, or take over here.',
                  'は別タブに引き継がれ、安全に保存して一時停止しました。空きスロットを選ぶか、ここで再引き継ぎできます。',
                )}
              </>
            ) : (
              <>
                {l('另一窗口正在运行', 'Another tab is running', '別タブで実行中：')} <b>{l(`「${conflictLabel}」`, `"${conflictLabel}"`, `「${conflictLabel}」`)}</b>{l(
                  '。为避免多窗口同时写入覆盖，同一存档仅允许单窗口独占，请选择新建空白存档或切换槽位：',
                  '. To prevent overwriting data, each slot runs in one tab at a time. Choose a new or idle slot below:',
                  '。上書き防止のため同一セーブは1タブ限定です。新しいスロットまたは待機スロットを選んでください：',
                )}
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
                  <strong className="savemgr-slot-name">{l('空白新存档', 'New Empty Save', '空きスロット')}</strong>
                  <span className="savemgr-tag is-empty-slot">{l('空槽位', 'Empty', '空き')}</span>
                </div>
                <span className="savemgr-slot-time">{l('未保存', 'Unsaved', '未保存')}</span>
              </div>

              <div className="savemgr-slot-body">
                <div className="savemgr-avatar is-empty">
                  <PixelItemImg src="/sprites/items/save-cartridge.png" size={24} />
                </div>
                <div className="savemgr-live-meta">
                  <small className="savemgr-subline">
                    {l('无限扩展空槽位 · 可开启独立新档或复制当前进度作为分支游玩', 'Unlimited empty slot · Start fresh or clone current progress as a branch', '無制限空きスロット・新規開始または分岐コピーでプレイ可能')}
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
                  {l('开启全新存档', 'Start Fresh Save', '新規データで開始')}
                </button>
                {canCloneFromConflict && (
                  <button
                    type="button"
                    className="savemgr-btn is-gold"
                    disabled={busy}
                    onClick={() => onCloneConflictToSlot(topEmptyId)}
                  >
                    {l(`复制「${conflictLabel}」到此槽并游玩`, `Clone "${conflictLabel}" Here & Play`, `「${conflictLabel}」を複製して遊ぶ`)}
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
                        {trSaveSlotLabel(lang, rec ? rec.label : getDefaultSlotLabel(sid))}
                      </strong>
                      {isLockedOther ? (
                        <span className="savemgr-tag is-locked-other">{l('另一窗口运行中', 'In Another Tab', '別タブ実行中')}</span>
                      ) : (
                        <span className="savemgr-tag is-live">{l('空闲可切换', 'Ready', '切替OK')}</span>
                      )}
                    </div>
                    <span
                      className="savemgr-slot-time"
                      title={savedAt ? `${l('最后保存：', 'Last saved: ', '最終保存：')}${formatSaveTimestampFull(savedAt)}` : undefined}
                    >
                      {savedAt ? trSaveTimestamp(lang, formatSaveTimestamp(savedAt)) : l('未保存', 'Unsaved', '未保存')}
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
                          {trTrainer(summary.trainerName)} · {trSpeciesName(lang, summary.leadName)}
                          {summary.leadLevel > 0 ? ` Lv.${summary.leadLevel}` : ''} · {trCityName(lang, summary.cityName)}
                        </small>
                        <div className="savemgr-kpis">
                          <span>{l('伙伴', 'Pets', '仲間')} {summary.totalPets}</span>
                          <span>{l('图鉴', 'Dex', '図鑑')} {summary.pokedexCount}/{summary.pokedexTotal}</span>
                          <span>{l('金币', 'Coins', 'コイン')} {summary.coins}</span>
                          <span>{l('星沙', 'Sand', '星砂')} {summary.stardust}</span>
                        </div>
                      </div>
                    ) : (
                      <div className="savemgr-live-meta">
                        <small className="savemgr-subline">{l('该槽位尚未保存伙伴进度', 'No saved partner progress in this slot yet', 'このスロットにデータはありません')}</small>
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
                        {busy ? l('正在接管...', 'Taking over...', '引き継ぎ中...') : l('在此窗口接管此存档', 'Take Over in This Tab', 'このタブで引き継ぐ')}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="savemgr-btn is-primary"
                        disabled={busy}
                        onClick={() => onSwitchToSlot(sid)}
                      >
                        {l('切换到此存档游玩', 'Switch & Play', 'このスロットで遊ぶ')}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="lcd-conflict-foot">
            {l(
              '提示：选择顶部空白新存档或任意空闲槽位后，多个窗口将完全独立、互不干扰；点击「在此窗口接管此存档」则会让原窗口安全保存并让出占用。',
              'Tip: Picking an empty or idle slot lets multiple tabs run independently. Clicking "Take Over" safely saves and yields the other tab.',
              'ヒント：空きスロットや待機スロットを選べば複数タブで独立プレイ可能。「引き継ぐ」を押すと元タブは安全に保存して停止します。',
            )}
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
          <span>{l('存档管理', 'Save Manager', 'セーブ管理')}</span>
        </span>
        <button
          type="button"
          className="lcd-mini-close"
          onClick={() => {
            sound.play('cancel');
            onGoBack();
          }}
        >
          {l('返回', 'Back', '戻る')}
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
