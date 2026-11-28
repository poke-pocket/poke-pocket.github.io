import React, { useEffect, useState } from 'react';
import { SPECIES_CATALOG } from '../data/catalog';
import {
  SAVE_SLOT_IDS,
  getDefaultSlotLabel,
  loadSaveSlotsVault,
  summarizeSaveBundle,
  type SaveSlotId,
  type SaveSlotsVault,
} from '../utils/saveManager';
import type { SlotLockMap } from '../utils/saveSlotLock';
import { PixelIcon, PixelItemImg } from './PixelSprite';

export interface SaveConflictModalProps {
  conflictSlotId: SaveSlotId;
  conflictReason: 'already_open' | 'taken_over' | 'external_conflict';
  slotLocks: SlotLockMap;
  busy?: boolean;
  errorText?: string | null;
  onSwitchToSlot: (slotId: SaveSlotId) => void;
  onCloneConflictToSlot: (targetSlotId: SaveSlotId) => void;
  onTakeoverSlot: (slotId: SaveSlotId) => void;
  onRefreshLocks: () => void;
}

export const SaveConflictModal: React.FC<SaveConflictModalProps> = ({
  conflictSlotId,
  conflictReason,
  slotLocks,
  busy = false,
  errorText = null,
  onSwitchToSlot,
  onCloneConflictToSlot,
  onTakeoverSlot,
  onRefreshLocks,
}) => {
  const [vault, setVault] = useState<SaveSlotsVault>(() => loadSaveSlotsVault());

  useEffect(() => {
    setVault(loadSaveSlotsVault());
  }, [slotLocks, conflictSlotId]);

  const conflictRec = vault.slots[conflictSlotId];
  const conflictLabel = conflictRec?.label || getDefaultSlotLabel(conflictSlotId);
  const canCloneFromConflict = Boolean(
    conflictRec &&
      (conflictRec.bundle.save.pets.length > 0 ||
        (conflictRec.bundle.save.storedPets?.length ?? 0) > 0),
  );
  const allOccupiedByOthers = SAVE_SLOT_IDS.every((sid) => slotLocks[sid]?.owner === 'other');

  return (
    <div className="save-conflict-backdrop" role="dialog" aria-modal="true" aria-label="存档互斥冲突提示">
      <div className="save-conflict-box">
        <div className="save-conflict-head">
          <div className="inline-icon-row">
            <PixelIcon name="lock" size={16} />
            <strong>
              {conflictReason === 'taken_over'
                ? '当前存档已被另一窗口接管'
                : '检测到多窗口打开同一存档'}
            </strong>
          </div>
          <button
            type="button"
            className="savemgr-btn is-compact"
            disabled={busy}
            onClick={() => {
              setVault(loadSaveSlotsVault());
              onRefreshLocks();
            }}
          >
            刷新状态
          </button>
        </div>

        <p className="save-conflict-desc">
          {conflictReason === 'taken_over' ? (
            <>
              存档 <b>「{conflictLabel}」</b> 已在另一个浏览器窗口接管运行，本窗口已自动保存并暂停写入。你可以切换到其他空闲卡带槽位继续游玩，或重新在此窗口接管。
            </>
          ) : (
            <>
              另一个浏览器窗口正在运行 <b>「{conflictLabel}」</b>。为避免多窗口同时写入造成存档覆盖冲突，每个存档同一时间仅允许一个窗口独占运行，请切换到其他空闲存档槽位：
            </>
          )}
        </p>

        {errorText && (
          <div className="savemgr-toast is-err" role="alert">
            <PixelIcon name="bomb" size={12} />
            <span>{errorText}</span>
          </div>
        )}

        <div className="save-conflict-slots">
          {SAVE_SLOT_IDS.map((sid, idx) => {
            const rec = vault.slots[sid];
            const lockInfo = slotLocks[sid];
            const isLockedOther = lockInfo?.owner === 'other';
            const isTargetConflict = sid === conflictSlotId;
            const summary = rec ? summarizeSaveBundle(rec.bundle) : null;
            const leadMeta =
              summary?.leadSpecies && summary.leadSpecies in SPECIES_CATALOG
                ? SPECIES_CATALOG[summary.leadSpecies]
                : null;

            return (
              <div
                key={sid}
                className={`save-conflict-slot ${isLockedOther ? 'is-locked' : rec ? 'is-free' : 'is-empty'} ${isTargetConflict ? 'is-origin' : ''}`}
              >
                <div className="save-conflict-slot-top">
                  <div className="savemgr-slot-title-wrap">
                    <span className="savemgr-slot-num">SLOT 0{idx + 1}</span>
                    <strong className="savemgr-slot-name">
                      {rec ? rec.label : getDefaultSlotLabel(sid)}
                    </strong>
                    {isLockedOther ? (
                      <span className="savemgr-tag is-locked-other">另一窗口运行中</span>
                    ) : rec ? (
                      <span className="savemgr-tag is-live">空闲可切换</span>
                    ) : (
                      <span className="savemgr-tag is-empty-slot">空槽位</span>
                    )}
                  </div>
                </div>

                <div className="save-conflict-slot-mid">
                  <div className={`savemgr-avatar ${leadMeta ? '' : 'is-empty'}`}>
                    {leadMeta && summary ? (
                      <img
                        src={leadMeta.stageSprites[summary.leadStage].static}
                        alt={leadMeta.title}
                        draggable={false}
                      />
                    ) : (
                      <PixelItemImg src="/sprites/items/poke-ball.png" size={24} />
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
                      <small className="savemgr-subline">
                        尚未保存任何进度，可在此开启独立新档或复制当前进度作为分支游玩。
                      </small>
                    </div>
                  )}
                </div>

                <div className="save-conflict-slot-actions">
                  {isLockedOther ? (
                    <button
                      type="button"
                      className="savemgr-btn is-danger-ghost"
                      disabled={busy}
                      onClick={() => onTakeoverSlot(sid)}
                      title="通知原窗口保存并暂停，改由当前窗口独占此存档"
                    >
                      {busy ? '正在接管...' : '在此窗口接管此存档'}
                    </button>
                  ) : rec ? (
                    <button
                      type="button"
                      className="savemgr-btn is-primary"
                      disabled={busy}
                      onClick={() => onSwitchToSlot(sid)}
                    >
                      切换到此存档游玩
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="savemgr-btn is-primary"
                        disabled={busy}
                        onClick={() => onSwitchToSlot(sid)}
                      >
                        开启全新存档
                      </button>
                      {canCloneFromConflict && (
                        <button
                          type="button"
                          className="savemgr-btn is-gold"
                          disabled={busy}
                          onClick={() => onCloneConflictToSlot(sid)}
                        >
                          复制「{conflictLabel}」到此槽并游玩
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="save-conflict-footer">
          {allOccupiedByOthers
            ? '所有 3 个卡带槽位当前均在其他窗口运行中；你可以点击「在此窗口接管」，或关闭多余窗口后点「刷新状态」。'
            : '提示：选择任意空闲槽位后，两个窗口将完全隔离、互不干扰；也可以直接关闭本窗口回到原标签页。'}
        </div>
      </div>
    </div>
  );
};
