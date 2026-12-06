import type { LcdSharedCtx } from './lcdViewTypes';
import React, { useEffect, useRef, useState } from 'react';
import { POKEDEX_ORDER, SHELL_THEMES } from '../../data/catalog';
import { DEFAULT_GAME_PREFS, type EnemyDisplayMode, type GamePrefs, type GraphicsQualityMode, type KeyBindings, ShellThemeId } from '../../types/pet';
import { DEFAULT_KEY_BINDINGS } from '../../utils/petEngine';
import { resetDevGrants, setDevGrants, useDevGrants, useDevMode } from '../../utils/devMode';
import { sound } from '../../utils/sound';
import { getTemperatureBand, getWeatherIntensityOptions, hasWeatherIntensity, resolveGeoSeason, type WeatherKind } from '../../utils/weatherSystem';
import { PixelIcon, PixelItemImg } from '../PixelSprite';
import { SaveManagerPanel } from './LcdSaveManagerView';
import { PixelStyleSettingsCard } from './PixelStyleSettingsCard';
import { type AppLang, tr } from '../../data/i18n';
import { trSettings } from '../../data/i18nSettings';
import { DIFFICULTIES } from '../../data/survivorsTactics';
import { trDifficultyMeta } from '../../data/i18nAchievements';
import { clearWorldDestructionForSlot } from '../../utils/worldDestructionStore';

/* eslint-disable @typescript-eslint/no-explicit-any */
export const LcdSettingsView: React.FC<{ ctx: LcdSharedCtx; debugSettingsRequest?: { seq: number; category: 'time' | 'weather' }; demoDebug?: boolean }> = ({ ctx, debugSettingsRequest, demoDebug = false }) => {
  const { activeSlotId, connectedGamepadName, isFullscreen, keysSubTab, mode, onApplySaveBundle, onDevFullCareAllPets, onDevGrantCoins99999, onDevGrantItems99, onDevGrantPokeballs99, onDevGrantStardust99999, onDevMaxBondPets, onDevMaxEnhancePets, onDevMaxLevelPets, onGoBack, onResetSave, onSwitchSlot, onToggleFullscreen, onUpdateSettings, realSave, rebindingAction, save, setKeysSubTab, setRebindingAction, setSettingsTab, settingsTab, slotLocks } = ctx;
  const [devMode, setDevMode] = useDevMode();
  const [devGrants] = useDevGrants();
  const [debugToast, setDebugToast] = useState<string | null>(null);
  const debugToastTimerRef = useRef<number | null>(null);

  const showDebugToast = (msg: string) => {
    setDebugToast(msg);
    if (debugToastTimerRef.current !== null) {
      window.clearTimeout(debugToastTimerRef.current);
    }
    debugToastTimerRef.current = window.setTimeout(() => {
      debugToastTimerRef.current = null;
      setDebugToast(null);
    }, 2400);
  };

  useEffect(() => {
    return () => {
      if (debugToastTimerRef.current !== null) {
        window.clearTimeout(debugToastTimerRef.current);
      }
    };
  }, []);
  const debugAvailable = devMode || demoDebug;
  const [debugCategory, setDebugCategory] = useState<'time' | 'weather' | 'temperature' | 'progress' | 'resources' | 'performance'>('time');
  const [perfCategory, setPerfCategory] = useState<'pixel' | 'benchmark' | 'perf' | 'camera' | 'vfx'>('pixel');
  useEffect(() => {
    if (debugSettingsRequest) { setSettingsTab('debug'); setDebugCategory(debugSettingsRequest.category); }
  }, [debugSettingsRequest, setSettingsTab]);

  useEffect(() => {
    if (!debugAvailable && settingsTab === 'debug') {
      setSettingsTab('audio');
    }
  }, [debugAvailable, settingsTab, setSettingsTab]);

  return (
    <>
        {mode === 'settings' && (() => {
          const cryOn = save.cryEnabled ?? true;
          const cryVol = save.cryVolume ?? 60;
          const combatSfxOn = save.combatSfxEnabled ?? true;
          const prefs: GamePrefs = { ...DEFAULT_GAME_PREFS, ...(save.prefs ?? {}) };
          const lang: AppLang = prefs.language ?? 'zh';
          const t = (zh: string): string => trSettings(lang, zh);
          const customMinutes = Number.isFinite(prefs.worldTimeMinutes) ? Math.max(0, Math.min(1439, Math.round(prefs.worldTimeMinutes!))) : 720;
          const setPref = (p: Partial<GamePrefs>) => onUpdateSettings({ prefs: p });
          return (
            <div className="lcd-submenu">
              <div className="lcd-submenu-head">
                <div className="lcd-subtabs is-settings-tabs">
                  <button
                    type="button"
                    className={`lcd-subtab inline-icon-btn ${settingsTab === 'audio' ? 'active' : ''}`}
                    onClick={() => {
                      setRebindingAction(null);
                      setSettingsTab('audio');
                    }}
                  >
                    <PixelIcon name="sound_on" size={11} />
                    <span>{tr(lang, 'settingsTabAudio')}</span>
                  </button>
                  <button
                    type="button"
                    className={`lcd-subtab inline-icon-btn ${settingsTab === 'hud' ? 'active' : ''}`}
                    onClick={() => {
                      setRebindingAction(null);
                      setSettingsTab('hud');
                    }}
                  >
                    <PixelIcon name="trophy" size={11} />
                    <span>{tr(lang, 'settingsTabHud')}</span>
                  </button>
                  <button
                    type="button"
                    className={`lcd-subtab inline-icon-btn ${settingsTab === 'perf' ? 'active' : ''}`}
                    onClick={() => {
                      setRebindingAction(null);
                      setSettingsTab('perf');
                    }}
                  >
                    <PixelIcon name="bolt" size={11} />
                    <span>{tr(lang, 'settingsTabPerf')}</span>
                  </button>
                  <button
                    type="button"
                    className={`lcd-subtab inline-icon-btn ${settingsTab === 'style' ? 'active' : ''}`}
                    onClick={() => {
                      setRebindingAction(null);
                      setSettingsTab('style');
                    }}
                  >
                    <PixelIcon name="sparkle" size={11} />
                    <span>{tr(lang, 'settingsTabShell')}</span>
                  </button>
                  <button
                    type="button"
                    className={`lcd-subtab inline-icon-btn ${settingsTab === 'keys' ? 'active' : ''}`}
                    onClick={() => setSettingsTab('keys')}
                  >
                    <PixelIcon name="gamepad" size={11} />
                    <span>{tr(lang, 'settingsTabKeys')}</span>
                  </button>
                  {!demoDebug && <button
                    type="button"
                    className={`lcd-subtab inline-icon-btn ${settingsTab === 'world' ? 'active' : ''}`}
                    onClick={() => {
                      setRebindingAction(null);
                      setSettingsTab('world');
                    }}
                  >
                    <PixelIcon name="house" size={11} />
                    <span>{t('世界')}</span>
                  </button>}
                  {!demoDebug && <button
                    type="button"
                    className={`lcd-subtab inline-icon-btn ${settingsTab === 'save' ? 'active' : ''}`}
                    onClick={() => {
                      setRebindingAction(null);
                      setSettingsTab('save');
                    }}
                  >
                    <PixelIcon name="book" size={11} />
                    <span>{tr(lang, 'settingsTabSaves')}</span>
                  </button>}
                  {debugAvailable && (
                    <button
                      type="button"
                      className={`lcd-subtab inline-icon-btn is-debug-tab ${settingsTab === 'debug' ? 'active' : ''}`}
                      onClick={() => {
                        setRebindingAction(null);
                        setSettingsTab('debug');
                      }}
                    >
                      <PixelIcon name="bulb" size={11} />
                      <span>{tr(lang, 'settingsTabDebug')}</span>
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  className="lcd-mini-close"
                  onClick={() => {
                    sound.play('cancel');
                    setRebindingAction(null);
                    onGoBack();
                  }}
                >
                  {tr(lang, 'back')}
                </button>
              </div>

              <div className="settings-stack scroll-y">
                {settingsTab === 'audio' && (
                  <div className="settings-grid-2">
                    <div className="settings-card">
                      <div className="settings-card-head">
                        <strong>{t('总音量')}</strong>
                        <em className="vol-pill">{prefs.masterVolume}%</em>
                      </div>
                      <input
                        type="range"
                        className="pkb-range is-amber"
                        min={0}
                        max={100}
                        step={5}
                        value={prefs.masterVolume}
                        style={{ '--val': `${prefs.masterVolume}%` } as React.CSSProperties}
                        onChange={(e) => setPref({ masterVolume: Number(e.target.value) })}
                      />
                    </div>

                    <div className="settings-card">
                      <div className="settings-card-head">
                        <strong>{t('音乐')}</strong>
                        <div className="inline-icon-row">
                          <button
                            type="button"
                            className={`px-switch ${save.bgmEnabled ? 'is-on' : ''}`}
                            onClick={() => onUpdateSettings({ bgmEnabled: !save.bgmEnabled })}
                          >
                            {save.bgmEnabled ? t('开') : t('关')}
                          </button>
                          <em className="vol-pill">{save.bgmVolume}%</em>
                        </div>
                      </div>
                      <input
                        type="range"
                        className="pkb-range is-amber"
                        min={0}
                        max={100}
                        step={5}
                        value={save.bgmVolume}
                        style={{ '--val': `${save.bgmVolume}%` } as React.CSSProperties}
                        onChange={(e) =>
                          onUpdateSettings({ bgmEnabled: true, bgmVolume: Number(e.target.value) })
                        }
                      />
                    </div>

                    <div className="settings-card">
                      <div className="settings-card-head">
                        <strong>{t('效果音')}</strong>
                        <div className="inline-icon-row">
                          <button
                            type="button"
                            className={`px-switch ${!save.muted ? 'is-on' : ''}`}
                            onClick={() => onUpdateSettings({ muted: !save.muted })}
                          >
                            {save.muted ? t('关') : t('开')}
                          </button>
                          <em className="vol-pill">{save.sfxVolume}%</em>
                        </div>
                      </div>
                      <input
                        type="range"
                        className="pkb-range is-amber"
                        min={0}
                        max={100}
                        step={5}
                        value={save.sfxVolume}
                        style={{ '--val': `${save.sfxVolume}%` } as React.CSSProperties}
                        onChange={(e) =>
                          onUpdateSettings({ muted: false, sfxVolume: Number(e.target.value) })
                        }
                      />
                    </div>

                    <div className="settings-card">
                      <div className="settings-card-head">
                        <div>
                          <strong>{t('环境音效')}</strong>
                          <small className="audio-track-hint">{t('按实时天气、经纬度与季节呈现雨雪、鸟鸣与蝉鸣')}</small>
                        </div>
                        <div className="inline-icon-row">
                          <button
                            type="button"
                            className={`px-switch ${(prefs.ambientEnabled ?? true) ? 'is-on' : ''}`}
                            onClick={() => setPref({ ambientEnabled: !(prefs.ambientEnabled ?? true) })}
                          >
                            {(prefs.ambientEnabled ?? true) ? t('开') : t('关')}
                          </button>
                          <em className="vol-pill">{prefs.ambientVolume ?? 68}%</em>
                        </div>
                      </div>
                      <input
                        type="range"
                        className="pkb-range is-blue"
                        min={0}
                        max={100}
                        step={5}
                        value={prefs.ambientVolume ?? 68}
                        style={{ '--val': `${prefs.ambientVolume ?? 68}%` } as React.CSSProperties}
                        onChange={(e) =>
                          setPref({ ambientEnabled: true, ambientVolume: Number(e.target.value) })
                        }
                      />
                    </div>

                    <div className="settings-card">
                      <div className="settings-card-head">
                        <strong>{t('宝可梦叫声')}</strong>
                        <div className="inline-icon-row">
                          <button
                            type="button"
                            className={`px-switch ${cryOn ? 'is-on' : ''}`}
                            onClick={() => onUpdateSettings({ cryEnabled: !cryOn })}
                          >
                            {cryOn ? t('开') : t('关')}
                          </button>
                          <em className="vol-pill">{cryVol}%</em>
                        </div>
                      </div>
                      <input
                        type="range"
                        className="pkb-range is-pink"
                        min={0}
                        max={100}
                        step={5}
                        value={cryVol}
                        style={{ '--val': `${cryVol}%` } as React.CSSProperties}
                        onChange={(e) =>
                          onUpdateSettings({ cryEnabled: true, cryVolume: Number(e.target.value) })
                        }
                      />
                    </div>

                    <div className="settings-card">
                      <div className="settings-card-head">
                        <div>
                          <strong>{t('后台时静音')}</strong>
                          <small className="audio-track-hint">{t('切换标签页自动静音')}</small>
                        </div>
                        <button
                          type="button"
                          className={`px-switch ${prefs.muteOnBlur ? 'is-on' : ''}`}
                          onClick={() => setPref({ muteOnBlur: !prefs.muteOnBlur })}
                        >
                          {prefs.muteOnBlur ? t('开') : t('关')}
                        </button>
                      </div>
                    </div>

                    <div className="settings-card">
                      <div className="settings-card-head">
                        <div>
                          <strong>{t('战斗技能音效')}</strong>
                          <small className="audio-track-hint">{t('释放 / 击中 / 击败音效')}</small>
                        </div>
                        <button
                          type="button"
                          className={`px-switch ${combatSfxOn ? 'is-on' : ''}`}
                          onClick={() => onUpdateSettings({ combatSfxEnabled: !combatSfxOn })}
                        >
                          {combatSfxOn ? t('开') : t('关')}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {settingsTab === 'hud' && (
                  <div className="settings-grid-2">
                    <div className="settings-card">
                      <div className="settings-card-head">
                        <strong>{t('界面大小')}</strong>
                        <em className="vol-pill">{prefs.hudScale}%</em>
                      </div>
                      <input
                        type="range"
                        className="pkb-range is-red"
                        min={75}
                        max={125}
                        step={5}
                        value={prefs.hudScale}
                        style={{ '--val': `${((prefs.hudScale - 75) / 50) * 100}%` } as React.CSSProperties}
                        onChange={(e) => setPref({ hudScale: Number(e.target.value) })}
                      />
                    </div>

                    <div className="settings-card">
                      <div className="settings-card-head">
                        <strong>{t('界面不透明度')}</strong>
                        <em className="vol-pill">{prefs.hudOpacity}%</em>
                      </div>
                      <input
                        type="range"
                        className="pkb-range is-red"
                        min={40}
                        max={100}
                        step={5}
                        value={prefs.hudOpacity}
                        style={{ '--val': `${((prefs.hudOpacity - 40) / 60) * 100}%` } as React.CSSProperties}
                        onChange={(e) => setPref({ hudOpacity: Number(e.target.value) })}
                      />
                    </div>

                    <div className="settings-card">
                      <div className="settings-card-head">
                        <strong>{t('首领血条不透明度')}</strong>
                        <em className="vol-pill">{prefs.bossBarOpacity}%</em>
                      </div>
                      <input
                        type="range"
                        className="pkb-range is-red"
                        min={35}
                        max={100}
                        step={5}
                        value={prefs.bossBarOpacity}
                        style={{ '--val': `${((prefs.bossBarOpacity - 35) / 65) * 100}%` } as React.CSSProperties}
                        onChange={(e) => setPref({ bossBarOpacity: Number(e.target.value) })}
                      />
                    </div>

                    <div className="settings-card">
                      <div className="settings-card-head">
                        <strong>{t('首领体力显示')}</strong>
                        <div className="inline-icon-row">
                          <button
                            type="button"
                            className={`lcd-subtab ${prefs.bossHpMode === 'hp' ? 'active' : ''}`}
                            onClick={() => setPref({ bossHpMode: 'hp' })}
                          >
                            HP
                          </button>
                          <button
                            type="button"
                            className={`lcd-subtab ${prefs.bossHpMode === 'pct' ? 'active' : ''}`}
                            onClick={() => setPref({ bossHpMode: 'pct' })}
                          >
                            {t('百分比')}
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="settings-card">
                      <div className="settings-card-head">
                        <div>
                          <strong>{t('大号横幅提示')}</strong>
                          <small className="audio-track-hint">{t('事件 / 收服醒目横幅')}</small>
                        </div>
                        <button
                          type="button"
                          className={`px-switch ${prefs.largeBanners ? 'is-on' : ''}`}
                          onClick={() => setPref({ largeBanners: !prefs.largeBanners })}
                        >
                          {prefs.largeBanners ? t('开') : t('关')}
                        </button>
                      </div>
                    </div>

                    <div className="settings-card">
                      <div className="settings-card-head">
                        <div>
                          <strong>{t('首领机制提示')}</strong>
                          <small className="audio-track-hint">{t('狂暴与弹幕阶段预警')}</small>
                        </div>
                        <button
                          type="button"
                          className={`px-switch ${prefs.bossAlerts ? 'is-on' : ''}`}
                          onClick={() => setPref({ bossAlerts: !prefs.bossAlerts })}
                        >
                          {prefs.bossAlerts ? t('开') : t('关')}
                        </button>
                      </div>
                    </div>

                    <div className="settings-card">
                      <div className="settings-card-head">
                        <div>
                          <strong>{t('伤害数字')}</strong>
                          <small className="audio-track-hint">{t('战斗飘字伤害统计')}</small>
                        </div>
                        <button
                          type="button"
                          className={`px-switch ${prefs.showDamageNumbers ? 'is-on' : ''}`}
                          onClick={() => setPref({ showDamageNumbers: !prefs.showDamageNumbers })}
                        >
                          {prefs.showDamageNumbers ? t('开') : t('关')}
                        </button>
                      </div>
                    </div>

                    <div className="settings-card">
                      <div className="settings-card-head">
                        <div>
                          <strong>{t('连续击败')}</strong>
                          <small className="audio-track-hint">{t('显示右侧连续击败徽章')}</small>
                        </div>
                        <button
                          type="button"
                          className={`px-switch ${prefs.showComboCounter ? 'is-on' : ''}`}
                          onClick={() => setPref({ showComboCounter: !prefs.showComboCounter })}
                        >
                          {prefs.showComboCounter ? t('开') : t('关')}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {settingsTab === 'perf' && (
                  <div className="keys-split-shell perf-settings-shell">
                    <aside className="keys-side-tabs perf-settings-tabs" aria-label={t('画面分类')}>
                      {(
                        [
                          ['pixel', t('像素'), 'star'],
                          ['benchmark', t('压测'), 'bolt'],
                          ['perf', t('性能'), 'chart'],
                          ['camera', t('视角'), 'eyes'],
                          ['vfx', t('特效'), 'fire'],
                        ] as const
                      ).map(([id, label, icon]) => (
                        <button
                          key={id}
                          type="button"
                          className={`keys-side-tab ${perfCategory === id ? 'active' : ''}`}
                          aria-label={label}
                          title={label}
                          aria-pressed={perfCategory === id}
                          onClick={() => {
                            sound.play('cursor');
                            setPerfCategory(id);
                          }}
                        >
                          <PixelIcon name={icon} size={15} />
                          <strong>{label}</strong>
                        </button>
                      ))}
                    </aside>

                    <div className="settings-stack scroll-y keys-main-pane">
                      {perfCategory === 'pixel' && (
                        <PixelStyleSettingsCard
                          prefs={prefs}
                          setPref={setPref}
                          t={t}
                          section="style"
                          onJumpToBenchmark={() => setPerfCategory('benchmark')}
                        />
                      )}

                      {perfCategory === 'benchmark' && (
                        <PixelStyleSettingsCard
                          prefs={prefs}
                          setPref={setPref}
                          t={t}
                          section="benchmark"
                        />
                      )}

                      {perfCategory === 'perf' && (
                        <div className="settings-grid-2">
                          <div className="settings-card">
                            <div className="settings-card-head">
                              <strong>{t('画质品质')}</strong>
                              <div className="inline-icon-row">
                                {(['high', 'medium', 'low'] as GraphicsQualityMode[]).map((q) => (
                                  <button
                                    key={q}
                                    type="button"
                                    className={`lcd-subtab ${prefs.graphicsQuality === q ? 'active' : ''}`}
                                    onClick={() => setPref({ graphicsQuality: q })}
                                  >
                                    {q === 'high' ? t('高') : q === 'medium' ? t('中') : t('低')}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>

                          <div className="settings-card">
                            <div className="settings-card-head">
                              <div>
                                <strong>{t('省电模式')}</strong>
                                <small className="audio-track-hint">{t('限 30 帧并降低分辨率')}</small>
                              </div>
                              <button
                                type="button"
                                className={`px-switch ${prefs.powerSaver ? 'is-on' : ''}`}
                                onClick={() => setPref({ powerSaver: !prefs.powerSaver })}
                              >
                                {prefs.powerSaver ? t('开') : t('关')}
                              </button>
                            </div>
                          </div>

                          <div className="settings-card is-span-2">
                            <div className="settings-card-head is-stacked">
                              <strong>{t('帧率上限')}</strong>
                              <div className="inline-icon-row">
                                {([0, 30, 60, 90, 120] as const).map((cap) => (
                                  <button
                                    key={cap}
                                    type="button"
                                    className={`lcd-subtab ${prefs.fpsLimit === cap ? 'active' : ''}`}
                                    onClick={() => setPref({ fpsLimit: cap })}
                                  >
                                    {cap === 0 ? t('无限制') : cap}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>

                          {onToggleFullscreen && (
                            <div className="settings-card">
                              <div className="settings-card-head">
                                <div>
                                  <strong>{t('全屏模式')}</strong>
                                  <small className="audio-track-hint">{t('切换网站浏览器全屏')}</small>
                                </div>
                                <button
                                  type="button"
                                  className={`px-switch ${isFullscreen ? 'is-on' : ''}`}
                                  onClick={onToggleFullscreen}
                                >
                                  {isFullscreen ? t('开') : t('关')}
                                </button>
                              </div>
                            </div>
                          )}

                          <div className="settings-card">
                            <div className="settings-card-head">
                              <div>
                                <strong>{t('显示 FPS')}</strong>
                                <small className="audio-track-hint">{t('实时帧率监测')}</small>
                              </div>
                              <button
                                type="button"
                                className={`px-switch ${prefs.showFps ? 'is-on' : ''}`}
                                onClick={() => setPref({ showFps: !prefs.showFps })}
                              >
                                {prefs.showFps ? t('开') : t('关')}
                              </button>
                            </div>
                          </div>
                        </div>
                      )}

                      {perfCategory === 'camera' && (
                        <div className="settings-grid-2">
                          <div className="settings-card is-span-2">
                            <div className="settings-card-head is-stacked">
                              <div>
                                <strong>{t('3D 镜头视角模式')}</strong>
                                <small className="audio-track-hint">{t('户外四档视角任选，进入室内或高架桥下时自动平滑缩放推进')}</small>
                              </div>
                              <div className="inline-icon-row" style={{ flexWrap: 'wrap' }}>
                                {(
                                  [
                                    ['hd2d', t('HD-2D俯视')],
                                    ['chase', t('自动追尾')],
                                    ['free', t('自由环绕')],
                                    ['overhead', t('高空鸟瞰')],
                                  ] as const
                                ).map(([cId, cLbl]) => (
                                  <button
                                    key={cId}
                                    type="button"
                                    className={`lcd-subtab ${(prefs.cameraFollowMode ?? 'hd2d') === cId ? 'active' : ''}`}
                                    onClick={() => {
                                      sound.play('cursor');
                                      setPref({ cameraFollowMode: cId });
                                    }}
                                  >
                                    {cLbl}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>

                          <div className="settings-card is-span-2">
                            <div className="settings-card-head is-stacked">
                              <strong>{t('显示的敌人')}</strong>
                              <div className="inline-icon-row">
                                {(
                                  [
                                    ['all', t('全部')],
                                    ['near', t('附近')],
                                    ['very_near', t('非常近')],
                                    ['shadow_only', t('只显示阴影')],
                                  ] as [EnemyDisplayMode, string][]
                                ).map(([val, lbl]) => (
                                  <button
                                    key={val}
                                    type="button"
                                    className={`lcd-subtab ${prefs.enemyDisplayMode === val ? 'active' : ''}`}
                                    onClick={() => setPref({ enemyDisplayMode: val })}
                                  >
                                    {lbl}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>

                          <div className="settings-card is-span-2">
                            <div className="settings-card-head is-stacked">
                              <div>
                                <strong>{t('车辆内部灯光')}</strong>
                                <small className="audio-track-hint">{t('控制公交车、出租车、轿车与高铁车厢内的照明灯光')}</small>
                              </div>
                              <div className="inline-icon-row">
                                {(
                                  [
                                    ['auto', t('自动（夜间亮）')],
                                    ['on', t('开启')],
                                    ['off', t('关闭')],
                                  ] as const
                                ).map(([modeId, lbl]) => (
                                  <button
                                    key={modeId}
                                    type="button"
                                    className={`lcd-subtab ${(prefs.vehicleInteriorLights ?? 'auto') === modeId ? 'active' : ''}`}
                                    onClick={() => {
                                      sound.play('cursor');
                                      setPref({ vehicleInteriorLights: modeId });
                                    }}
                                  >
                                    {lbl}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      {perfCategory === 'vfx' && (
                        <div className="settings-grid-2">
                          <div className="settings-card">
                            <div className="settings-card-head">
                              <strong>{t('屏幕震动')}</strong>
                              <button
                                type="button"
                                className={`px-switch ${prefs.screenShake ? 'is-on' : ''}`}
                                onClick={() => setPref({ screenShake: !prefs.screenShake })}
                              >
                                {prefs.screenShake ? t('开') : t('关')}
                              </button>
                            </div>
                            <input
                              type="range"
                              className="pkb-range is-blue"
                              min={0}
                              max={100}
                              step={10}
                              value={prefs.shakeIntensity}
                              style={{ '--val': `${prefs.shakeIntensity}%` } as React.CSSProperties}
                              onChange={(e) => setPref({ shakeIntensity: Number(e.target.value) })}
                            />
                          </div>

                          <div className="settings-card">
                            <div className="settings-card-head">
                              <strong>{t('特效不透明度')}</strong>
                              <em className="vol-pill">{prefs.vfxOpacity}%</em>
                            </div>
                            <input
                              type="range"
                              className="pkb-range is-blue"
                              min={20}
                              max={100}
                              step={5}
                              value={prefs.vfxOpacity}
                              style={{ '--val': `${((prefs.vfxOpacity - 20) / 80) * 100}%` } as React.CSSProperties}
                              onChange={(e) => setPref({ vfxOpacity: Number(e.target.value) })}
                            />
                          </div>

                          <div className="settings-card">
                            <div className="settings-card-head">
                              <strong>{t('我方攻击不透明度')}</strong>
                              <em className="vol-pill">{prefs.playerAttackOpacity}%</em>
                            </div>
                            <input
                              type="range"
                              className="pkb-range is-blue"
                              min={15}
                              max={100}
                              step={5}
                              value={prefs.playerAttackOpacity}
                              style={{ '--val': `${((prefs.playerAttackOpacity - 15) / 85) * 100}%` } as React.CSSProperties}
                              onChange={(e) => setPref({ playerAttackOpacity: Number(e.target.value) })}
                            />
                          </div>

                          <div className="settings-card">
                            <div className="settings-card-head">
                              <div>
                                <strong>{t('隐藏我方攻击')}</strong>
                                <small className="audio-track-hint">{t('弹幕过多时提升视野')}</small>
                              </div>
                              <button
                                type="button"
                                className={`px-switch ${prefs.hidePlayerAttacks ? 'is-on' : ''}`}
                                onClick={() => setPref({ hidePlayerAttacks: !prefs.hidePlayerAttacks })}
                              >
                                {prefs.hidePlayerAttacks ? t('开') : t('关')}
                              </button>
                            </div>
                          </div>

                          <div className="settings-card is-span-2">
                            <div className="settings-card-head">
                              <div>
                                <strong>{t('减少闪光')}</strong>
                                <small className="audio-track-hint">{t('柔和过场与光效')}</small>
                              </div>
                              <button
                                type="button"
                                className={`px-switch ${prefs.reduceFlashes ? 'is-on' : ''}`}
                                onClick={() => setPref({ reduceFlashes: !prefs.reduceFlashes })}
                              >
                                {prefs.reduceFlashes ? t('开') : t('关')}
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

              {settingsTab === 'style' && (
                <div className="settings-card">
                  <div className="settings-card-title">{t('样式与显示模式')}</div>
                  <div className="settings-row">
                    <span>{t('画面显示模式')}</span>
                    <div className="inline-icon-row">
                      <button
                        type="button"
                        className={`lcd-subtab ${save.showShell ? 'active' : ''}`}
                        onClick={() => onUpdateSettings({ showShell: true })}
                      >
                        {t('掌机外壳')}
                      </button>
                      <button
                        type="button"
                        className={`lcd-subtab ${!save.showShell ? 'active' : ''}`}
                        onClick={() => onUpdateSettings({ showShell: false })}
                      >
                        {t('全屏模式')}
                      </button>
                    </div>
                  </div>
                  <div className="settings-row col">
                    <span>{t('掌机外壳涂装颜色')}</span>
                    <div className="shell-swatch-grid">
                      {(
                        [
                          ['pikachu_yellow', t('皮卡黄')],
                          ['pokeball_red', t('精灵红')],
                          ['crystal_blue', t('水晶蓝')],
                          ['gengar_purple', t('耿鬼紫')],
                          ['charizard_flame', t('喷火橙')],
                          ['bulbasaur_mint', t('妙蛙绿')],
                          ['mew_sakura', t('梦幻粉')],
                          ['rayquaza_emerald', t('碧玉黑')],
                        ] as [ShellThemeId, string][]
                      ).map(([id, shortLabel]) => {
                        const th = SHELL_THEMES[id];
                        const active = save.shellTheme === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            className={`shell-swatch-btn ${active ? 'active' : ''}`}
                            onClick={() => onUpdateSettings({ shellTheme: id })}
                            title={t(th.name)}
                          >
                            <span
                              className="lcd-shell-dot"
                              style={{ backgroundColor: th.body }}
                            />
                            <span>{shortLabel}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {settingsTab === 'world' && (
                <div className="settings-stack scroll-y">
                  <div className="settings-card">
                    <div className="settings-card-head is-stacked">
                      <div>
                        <strong>{t('世界难度')}</strong>
                        <small>{t('实时调整野外遭遇宝可梦的挑战强度')}</small>
                      </div>
                      <div className="inline-icon-row">
                        {(
                          [
                            ['easy', t('简单'), 'heart'],
                            ['normal', t('普通'), 'sprout'],
                            ['hard', t('困难'), 'sword'],
                            ['nightmare', t('噩梦'), 'fire'],
                          ] as const
                        ).map(([id, lbl, iconName]) => (
                          <button
                            key={id}
                            type="button"
                            className={`lcd-subtab inline-icon-btn ${(prefs.worldDifficulty ?? 'normal') === id ? 'active' : ''}`}
                            onClick={() => {
                              sound.play('cursor');
                              setPref({ worldDifficulty: id });
                            }}
                          >
                            <PixelIcon name={iconName} size={11} />
                            <span>{lbl}</span>
                          </button>
                        ))}
                      </div>
                      {(() => {
                        const activeDiffRaw = DIFFICULTIES.find((d) => d.id === (prefs.worldDifficulty ?? 'normal')) ?? DIFFICULTIES[1];
                        const activeDiff = trDifficultyMeta(lang, activeDiffRaw);
                        return (
                          <small className="settings-diff-desc">
                            {activeDiff.badgeText} · {activeDiff.desc}
                          </small>
                        );
                      })()}
                    </div>
                  </div>

                  <div className="settings-card">
                    <div className="settings-card-head is-stacked">
                      <div>
                        <strong>{t('地形破坏与自然恢复')}</strong>
                        <small>{t('动态材质与属性抗性：弹坑、焦土、冰霜与草木破坏会持久记录，并随天气和时间流逝自然恢复')}</small>
                      </div>
                      <div className="inline-icon-row">
                        {(
                          [
                            ['slow', t('缓慢')],
                            ['normal', t('标准')],
                            ['fast', t('快速')],
                            ['permanent', t('永久保留')],
                          ] as const
                        ).map(([recId, lbl]) => (
                          <button
                            key={recId}
                            type="button"
                            className={`lcd-subtab ${(prefs.worldDestructionRecovery ?? 'normal') === recId ? 'active' : ''}`}
                            onClick={() => {
                              sound.play('cursor');
                              setPref({ worldDestructionRecovery: recId });
                            }}
                          >
                            {lbl}
                          </button>
                        ))}
                        <button
                          type="button"
                          className="lcd-subtab"
                          onClick={() => {
                            sound.play('confirm');
                            void clearWorldDestructionForSlot(activeSlotId ?? 'slot_1');
                            window.dispatchEvent(new CustomEvent('poke-pocket:reset-world-destruction'));
                            showDebugToast(t('已恢复当前世界原始地貌'));
                          }}
                        >
                          {t('恢复原始地貌')}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="settings-card">
                    <div className="settings-card-head is-stacked">
                      <div>
                        <strong>{t('车辆内部灯光')}</strong>
                        <small>{t('配置城市公交车、巡游车辆及高铁车厢内的灯光开关')}</small>
                      </div>
                      <div className="inline-icon-row">
                        {(
                          [
                            ['auto', t('自动（夜间亮）')],
                            ['on', t('开启')],
                            ['off', t('关闭')],
                          ] as const
                        ).map(([modeId, lbl]) => (
                          <button
                            key={modeId}
                            type="button"
                            className={`lcd-subtab ${(prefs.vehicleInteriorLights ?? 'auto') === modeId ? 'active' : ''}`}
                            onClick={() => {
                              sound.play('cursor');
                              setPref({ vehicleInteriorLights: modeId });
                            }}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {settingsTab === 'save' && (
                <SaveManagerPanel
                  save={realSave ?? save}
                  activeSlotId={activeSlotId}
                  slotLocks={slotLocks}
                  onSwitchSlot={onSwitchSlot}
                  onApplySaveBundle={onApplySaveBundle}
                  onResetSave={onResetSave}
                />
              )}

              {settingsTab === 'debug' && debugAvailable && (
                <div className="keys-split-shell debug-settings-shell">
                  <aside className="keys-side-tabs debug-settings-tabs" aria-label={t('调试分类')}>
                    {([['time', t('时间'), 'clock'], ['weather', t('天气'), 'weather_clear'], ['temperature', t('温度'), 'thermometer'], ...(!demoDebug ? [['progress', t('进度'), 'trophy'] as const, ['resources', t('物资'), 'bag'] as const, ['performance', t('性能'), 'chart'] as const] : [])] as const).map(([id, label, icon]) => (
                      <button key={id} type="button" className={`keys-side-tab ${debugCategory === id ? 'active' : ''}`} aria-label={label} title={label} aria-pressed={debugCategory === id} onClick={() => setDebugCategory(id)}><PixelIcon name={icon} size={18} /></button>
                    ))}
                  </aside>
                  <div className="settings-stack scroll-y keys-main-pane">
                  <div className="settings-card is-debug-banner">
                    <div className="settings-card-head">
                      <div>
                        <strong>{demoDebug && !devMode ? t('Demo 环境调试') : t('开发者调试模式已开启')}</strong>
                        <small>{demoDebug && !devMode ? t('调整 Demo 的昼夜、天气和温度') : t('用于调试验证昼夜光影、实时天气与性能指标（仅开发/调试态可见）')}</small>
                      </div>
                      <div className="inline-icon-row">
                        {devMode && !demoDebug && (
                          <button
                            type="button"
                            className="lcd-subtab inline-icon-btn"
                            onClick={() => {
                              sound.play('confirm');
                              window.location.href = new URL('tools/world-demo/', document.baseURI).href;
                            }}
                            title={t('进入 Demo 世界（道路、建筑与交互测试场）')}
                          >
                            <PixelIcon name="gamepad" size={11} />
                            <span>{tr(lang, 'demoWorldBtn')}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          className="lcd-subtab"
                          onClick={() => {
                            sound.play('cursor');
                            setPref({
                              worldTimeMode: 'auto',
                              worldWeatherMode: 'auto',
                              worldWeatherIntensity: 'moderate',
                              worldTempMode: 'auto',
                              worldSeasonMode: 'auto',
                            });
                          }}
                        >
                          {t('恢复实时')}
                        </button>
                        {devMode && <button
                          type="button"
                          className="lcd-mini-close"
                          onClick={() => {
                            sound.play('cancel');
                            setDevMode(false);
                            setSettingsTab('audio');
                          }}
                        >
                          {t('退出调试')}
                        </button>}
                      </div>
                    </div>
                  </div>

                  <div hidden={debugCategory !== 'time'}>
                  <div className="settings-card">
                    <div className="settings-card-head is-stacked">
                      <div>
                        <strong>{t('昼夜与日出日落时间')}</strong>
                        <small>{t('随机世界默认开启 12 分钟/天（1:120）动态昼夜循环，也可切换为 1:1 现实时间或手动锁定')}</small>
                      </div>
                      <div className="inline-icon-row" style={{ flexWrap: 'wrap' }}>
                        {(
                          [
                            ['auto', t('智能昼夜'), 'clock'],
                            ['cycle', t('12分钟/天(1:120)'), 'sunrise'],
                            ['realtime', t('1:1 现实同步'), 'clock'],
                            ['day', t('白天'), 'sun'],
                            ['dusk', t('黄昏'), 'sunset'],
                            ['night', t('夜晚'), 'moon'],
                          ] as const
                        ).map(([tId, tLbl, tIcon]) => (
                          <button
                            key={tId}
                            type="button"
                            className={`lcd-subtab inline-icon-btn ${(prefs.worldTimeMode ?? 'auto') === tId ? 'active' : ''}`}
                            onClick={() => {
                              sound.play('cursor');
                              setPref({ worldTimeMode: tId });
                            }}
                          >
                            <PixelIcon name={tIcon} size={11} />
                            <span>{tLbl}</span>
                          </button>
                        ))}
                      </div>
                      <div>
                        <div className="settings-card-head">
                          <label htmlFor="debug-custom-time">{t('指定时间')}</label>
                          <em className="vol-pill">{`${String(Math.floor(customMinutes / 60)).padStart(2, '0')}:${String(customMinutes % 60).padStart(2, '0')}`}</em>
                        </div>
                        <input id="debug-custom-time" className="pkb-range is-amber" type="range" min={0} max={1439} step={1} value={customMinutes} aria-valuetext={`${String(Math.floor(customMinutes / 60)).padStart(2, '0')}:${String(customMinutes % 60).padStart(2, '0')}`} style={{ '--val': `${customMinutes / 1439 * 100}%` } as React.CSSProperties} onChange={e => setPref({ worldTimeMode: 'custom', worldTimeMinutes: Number(e.target.value) })} />
                        <small>{prefs.worldTimeMode === 'custom' ? t('已锁定该时间') : t('拖动以锁定任意时间')}</small>
                      </div>
                    </div>
                  </div>

                  </div>
                  <div hidden={debugCategory !== 'weather'}>
                  <div className="settings-card">
                    <div className="settings-card-head is-stacked">
                      <div>
                        <strong>{t('世界天气与属性加成')}</strong>
                        <small>{t('默认按当前定位城市同步实时气象，调试模式下可手动切换天气及对应程度')}</small>
                      </div>
                      <div className="inline-icon-row" style={{ flexWrap: 'wrap' }}>
                        {(
                          [
                            ['auto', t('自动实时'), 'sparkle'],
                            ['clear', t('晴朗'), 'weather_clear'],
                            ['cloudy', t('阴天'), 'weather_cloudy'],
                            ['rain', t('下雨'), 'weather_rain'],
                            ['storm', t('雷雨'), 'weather_storm'],
                            ['hail', t('冰雹'), 'weather_hail'],
                            ['snow', t('下雪'), 'weather_snow'],
                            ['windy', t('强风'), 'weather_windy'],
                          ] as const
                        ).map(([wId, wLbl, wIcon]) => (
                          <button
                            key={wId}
                            type="button"
                            className={`lcd-subtab inline-icon-btn ${(prefs.worldWeatherMode ?? 'auto') === wId ? 'active' : ''}`}
                            onClick={() => {
                              sound.play('cursor');
                              setPref({ worldWeatherMode: wId });
                            }}
                          >
                            <PixelIcon name={wIcon} size={11} />
                            <span>{wLbl}</span>
                          </button>
                        ))}
                      </div>

                      {(() => {
                        const activeMode = prefs.worldWeatherMode ?? 'auto';
                        if (activeMode === 'auto') return null;
                        const wKind = activeMode as WeatherKind;
                        if (!hasWeatherIntensity(wKind)) {
                          return (
                            <div className="weather-intensity-subrow">
                              <small className="weather-intensity-note">
                                {t('晴朗无程度层级，可在温度分类中单独调节温度')}
                              </small>
                            </div>
                          );
                        }
                        const options = getWeatherIntensityOptions(wKind);
                        const curIntensity = prefs.worldWeatherIntensity ?? 'moderate';
                        const activeOpt = options.find((o) => o.id === curIntensity) ?? options[1];
                        return (
                          <div className="weather-intensity-subrow">
                            <div className="weather-intensity-head">
                              <span>{t('天气程度')}</span>
                              <small>{activeOpt?.hint ? t(activeOpt.hint) : null}</small>
                            </div>
                            <div className="inline-icon-row" style={{ flexWrap: 'wrap' }}>
                              {options.map((opt) => (
                                <button
                                  key={opt.id}
                                  type="button"
                                  className={`lcd-subtab ${curIntensity === opt.id ? 'active' : ''}`}
                                  onClick={() => {
                                    sound.play('cursor');
                                    setPref({ worldWeatherIntensity: opt.id });
                                  }}
                                >
                                  {t(opt.label)}
                                </button>
                              ))}
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  </div>

                  </div>
                  <div hidden={debugCategory !== 'temperature'}>
                  {(() => {
                    const tempMode = prefs.worldTempMode ?? 'auto';
                    const tempVal = Math.max(-25, Math.min(45, Math.round(prefs.worldTempC ?? 22)));
                    const band = getTemperatureBand(tempVal);
                    const sliderPct = ((tempVal - -25) / 70) * 100;
                    const rangeClass =
                      tempVal <= 10 ? 'is-blue' : tempVal >= 31 ? 'is-red' : 'is-amber';
                    const presets = [
                      { label: t('极寒'), val: -15 },
                      { label: t('严寒'), val: 0 },
                      { label: t('凉爽'), val: 12 },
                      { label: t('舒适'), val: 22 },
                      { label: t('炎热'), val: 32 },
                      { label: t('酷暑'), val: 40 },
                    ];
                    return (
                      <div className="settings-card">
                        <div className="settings-card-head is-stacked">
                          <div className="temp-card-top">
                            <div>
                              <strong className="inline-icon-row" style={{ gap: 5 }}>
                                <PixelIcon name="thermometer" size={12} />
                                <span>{t('世界环境温度')}</span>
                              </strong>
                              <small>
                                {t('独立于天气类型单独调整，影响冷暖光影、零下结霜与极端温差属性加成')}
                              </small>
                            </div>
                            <div className="inline-icon-row">
                              <button
                                type="button"
                                className={`lcd-subtab ${tempMode === 'auto' ? 'active' : ''}`}
                                onClick={() => {
                                  sound.play('cursor');
                                  setPref({ worldTempMode: 'auto' });
                                }}
                              >
                                {t('自动实时')}
                              </button>
                              <button
                                type="button"
                                className={`lcd-subtab ${tempMode === 'manual' ? 'active' : ''}`}
                                onClick={() => {
                                  sound.play('cursor');
                                  setPref({ worldTempMode: 'manual', worldTempC: tempVal });
                                }}
                              >
                                {t('手动调节')}
                              </button>
                            </div>
                          </div>

                          <div className="temp-control-body">
                            <div className="temp-status-row">
                              <span
                                className="temp-readout-pill"
                                style={{ backgroundColor: tempMode === 'manual' ? band.color : '#868e96' }}
                              >
                                {tempMode === 'manual'
                                  ? `${tempVal}°C · ${t(band.label)}`
                                  : t('跟随当前天气温度')}
                              </span>
                              <small className="temp-buff-hint">
                                {tempMode === 'manual'
                                  ? (band.buffHint ? t(band.buffHint) : t('体感宜人，无极端温差修正'))
                                  : t('拖动滑块或点选预设将切换为手动温度')}
                              </small>
                            </div>

                            <input
                              type="range"
                              className={`pkb-range ${rangeClass}`}
                              min={-25}
                              max={45}
                              step={1}
                              value={tempVal}
                              style={{ '--val': `${sliderPct}%` } as React.CSSProperties}
                              onChange={(e) =>
                                setPref({
                                  worldTempMode: 'manual',
                                  worldTempC: Number(e.target.value),
                                })
                              }
                            />
                            <div className="temp-scale-ticks">
                              <span>{t('-25°C 极寒')}</span>
                              <span>{t('0°C 冰点')}</span>
                              <span>{t('22°C 舒适')}</span>
                              <span>{t('45°C 酷暑')}</span>
                            </div>

                            <div className="inline-icon-row" style={{ flexWrap: 'wrap' }}>
                              {presets.map((p) => (
                                <button
                                  key={p.val}
                                  type="button"
                                  className={`lcd-subtab ${tempMode === 'manual' && tempVal === p.val ? 'active' : ''}`}
                                  onClick={() => {
                                    sound.play('cursor');
                                    setPref({ worldTempMode: 'manual', worldTempC: p.val });
                                  }}
                                >
                                  {p.label} {p.val}°C
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {(() => {
                    const seasonMode = prefs.worldSeasonMode ?? 'auto';
                    const homeLat = save.meta?.worldTour?.homeCoords?.lat ?? 31.23;
                    const activeSeason = resolveGeoSeason(homeLat, Date.now(), seasonMode);
                    return (
                      <div className="settings-card">
                        <div className="settings-card-head is-stacked">
                          <div>
                            <strong>{t('季节与自然生态音效')}</strong>
                            <small>
                              {t('自动按当前经纬度（南北半球 / 热带 / 温带 / 寒带）与日期切换鸟鸣、蝉鸣、蛙声与秋虫')}
                            </small>
                          </div>
                          <div className="inline-icon-row" style={{ flexWrap: 'wrap' }}>
                            {(
                              [
                                ['auto', t('按经纬度自动'), 'sparkle'],
                                ['spring', t('春季'), 'sprout'],
                                ['summer', t('夏季'), 'sun'],
                                ['autumn', t('秋季'), 'leaf'],
                                ['winter', t('冬季'), 'weather_snow'],
                              ] as const
                            ).map(([sId, sLbl, sIcon]) => (
                              <button
                                key={sId}
                                type="button"
                                className={`lcd-subtab inline-icon-btn ${seasonMode === sId ? 'active' : ''}`}
                                onClick={() => {
                                  sound.play('cursor');
                                  setPref({ worldSeasonMode: sId });
                                }}
                              >
                                <PixelIcon name={sIcon} size={11} />
                                <span>{sLbl}</span>
                              </button>
                            ))}
                          </div>
                          <div className="weather-intensity-subrow">
                            <div className="weather-intensity-head">
                              <span>
                                {t('当前生态')}{lang === 'zh' ? '：' : ': '}{t(activeSeason.hemisphereLabel)} · {t(activeSeason.climateLabel)} · {t(activeSeason.seasonLabel)}
                              </span>
                              <small>{t(activeSeason.soundscapeSummary)}</small>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  </div>
                  <div hidden={debugCategory !== 'progress'}>
                    <div className="settings-card">
                    <div className="settings-card-head">
                      <div>
                        <strong>{t('全局调试开关')}</strong>
                        <small>{t('操作所有临时进度与物资开关')}</small>
                      </div>
                      <div className="inline-icon-row">
                        <button
                          type="button"
                          className="lcd-subtab"
                          onClick={() => {
                            sound.play('levelup');
                            setDevGrants({
                              allPets: true,
                              allPokedex: true,
                              allItems: true,
                              allPokeballs: true,
                              allLabUpgrades: true,
                              allBadges: true,
                              infiniteStardust: true,
                              infiniteCoins: true,
                              mapTeleport: true,
                              trainerInvincible: true,
                              petInvincible: true,
                              oneHitKill: true,
                              zeroCooldown: true,
                              superSpeed: true,
                              xpBoost10x: true,
                              alwaysCatch: true,
                              alwaysShiny: true,
                              allSkillsUnlocked: true,
                              allSkinsUnlocked: true,
                              freeFlight: true,
                              freeWater: true,
                              infiniteStamina: true,
                            });
                          }}
                        >
                          {t('全部开启')}
                        </button>
                        <button
                          type="button"
                          className="lcd-mini-close"
                          onClick={() => {
                            sound.play('cancel');
                            resetDevGrants();
                          }}
                        >
                          {t('全部回退')}
                        </button>
                      </div>
                    </div>

                    </div>
                    <div className="debug-cc-grid">
                      <div
                        className={`debug-cc-tile ${devGrants.allPets ? 'is-active' : ''}`}
                        title={t('临时解锁全 {n} 种精灵用于编队与体验，关闭即回退').replace('{n}', String(POKEDEX_ORDER.length))}
                      >
                        <div className="debug-cc-ico">
                          <PixelItemImg src="/sprites/items/poke-ball.png" size={30} />
                        </div>
                        <strong className="debug-cc-name">{t('全精灵')}</strong>
                        <button
                          type="button"
                          className={`px-switch debug-cc-sw ${devGrants.allPets ? 'is-on' : ''}`}
                          onClick={() => {
                            const next = !devGrants.allPets;
                            sound.play(next ? 'levelup' : 'cancel');
                            setDevGrants({ allPets: next });
                          }}
                        >
                          {devGrants.allPets ? t('开') : t('关')}
                        </button>
                      </div>

                      <div
                        className={`debug-cc-tile ${devGrants.allPokedex || devGrants.allPets ? 'is-active' : ''}`}
                        title={t('条件状态：开启即视为全图鉴解锁，关闭后恢复真实图鉴（保留期间正常捕获的精灵）')}
                      >
                        <div className="debug-cc-ico">
                          <PixelItemImg src="/sprites/items/town-map.png" size={30} />
                        </div>
                        <strong className="debug-cc-name">{t('全图鉴')}</strong>
                        <button
                          type="button"
                          className={`px-switch debug-cc-sw ${devGrants.allPokedex || devGrants.allPets ? 'is-on' : ''}`}
                          disabled={devGrants.allPets}
                          onClick={() => {
                            const next = !devGrants.allPokedex;
                            sound.play(next ? 'confirm' : 'cancel');
                            setDevGrants({ allPokedex: next });
                          }}
                        >
                          {devGrants.allPokedex || devGrants.allPets ? t('开') : t('关')}
                        </button>
                      </div>

                      <div
                        className={`debug-cc-tile ${devGrants.allLabUpgrades ? 'is-active' : ''}`}
                        title={t('临时满级解锁全部研究所强化、主角与专属觉醒技能，关闭即还原真实进度')}
                      >
                        <div className="debug-cc-ico">
                          <PixelItemImg src="/sprites/items/life-orb.png" size={30} />
                        </div>
                        <strong className="debug-cc-name">{t('全强化')}</strong>
                        <button
                          type="button"
                          className={`px-switch debug-cc-sw ${devGrants.allLabUpgrades ? 'is-on' : ''}`}
                          onClick={() => {
                            const next = !devGrants.allLabUpgrades;
                            sound.play(next ? 'levelup' : 'cancel');
                            setDevGrants({ allLabUpgrades: next });
                          }}
                        >
                          {devGrants.allLabUpgrades ? t('开') : t('关')}
                        </button>
                      </div>

                      <div
                        className={`debug-cc-tile ${devGrants.allBadges ? 'is-active' : ''}`}
                        title={t('临时解锁全部道馆与荣誉徽章及对应训练师头衔，关闭即还原真实进度')}
                      >
                        <div className="debug-cc-ico">
                          <PixelItemImg src="/sprites/items/kings-rock.png" size={30} />
                        </div>
                        <strong className="debug-cc-name">{t('全徽章')}</strong>
                        <button
                          type="button"
                          className={`px-switch debug-cc-sw ${devGrants.allBadges ? 'is-on' : ''}`}
                          onClick={() => {
                            const next = !devGrants.allBadges;
                            sound.play(next ? 'levelup' : 'cancel');
                            setDevGrants({ allBadges: next });
                          }}
                        >
                          {devGrants.allBadges ? t('开') : t('关')}
                        </button>
                      </div>

                      <div
                        className={`debug-cc-tile ${devGrants.mapTeleport ? 'is-active' : ''}`}
                        title={t('开启后在地图选点下方及导航列表中显示「传送」按钮，点击直接瞬移抵达')}
                      >
                        <div className="debug-cc-ico">
                          <PixelIcon name="bolt" size={24} />
                        </div>
                        <strong className="debug-cc-name">{t('地图传送')}</strong>
                        <button
                          type="button"
                          className={`px-switch debug-cc-sw ${devGrants.mapTeleport ? 'is-on' : ''}`}
                          onClick={() => {
                            const next = !devGrants.mapTeleport;
                            sound.play(next ? 'confirm' : 'cancel');
                            setDevGrants({ mapTeleport: next });
                          }}
                        >
                          {devGrants.mapTeleport ? t('开') : t('关')}
                        </button>
                      </div>

                    </div>
                  </div>
                  <div hidden={debugCategory !== 'resources'}>
                    <div className="debug-cc-grid">
                      <div
                        className={`debug-cc-tile ${devGrants.allItems ? 'is-active' : ''}`}
                        title={t('开启后所有树果与携带道具无限使用不消耗，关闭即还原真实库存')}
                      >
                        <div className="debug-cc-ico">
                          <PixelItemImg src="/sprites/items/berry-pouch.png" size={30} />
                        </div>
                        <strong className="debug-cc-name">{t('无限道具')}</strong>
                        <button
                          type="button"
                          className={`px-switch debug-cc-sw ${devGrants.allItems ? 'is-on' : ''}`}
                          onClick={() => {
                            const next = !devGrants.allItems;
                            sound.play(next ? 'confirm' : 'cancel');
                            setDevGrants({ allItems: next });
                          }}
                        >
                          {devGrants.allItems ? t('开') : t('关')}
                        </button>
                      </div>

                      <div
                        className={`debug-cc-tile ${devGrants.allPokeballs ? 'is-active' : ''}`}
                        title={t('开启后解锁全部 16 种精灵球（含大师球）且无限使用，关闭即还原')}
                      >
                        <div className="debug-cc-ico">
                          <PixelItemImg src="/sprites/items/ultra-ball.png" size={30} />
                        </div>
                        <strong className="debug-cc-name">{t('无限精灵球')}</strong>
                        <button
                          type="button"
                          className={`px-switch debug-cc-sw ${devGrants.allPokeballs ? 'is-on' : ''}`}
                          onClick={() => {
                            const next = !devGrants.allPokeballs;
                            sound.play(next ? 'confirm' : 'cancel');
                            setDevGrants({ allPokeballs: next });
                          }}
                        >
                          {devGrants.allPokeballs ? t('开') : t('关')}
                        </button>
                      </div>

                      <div
                        className={`debug-cc-tile ${devGrants.infiniteStardust ? 'is-active' : ''}`}
                        title={t('开启后星沙无限使用不消耗，关闭即还原真实星沙数量')}
                      >
                        <div className="debug-cc-ico">
                          <PixelItemImg src="/sprites/items/bright-powder.png" size={30} />
                        </div>
                        <strong className="debug-cc-name">{t('无限星沙')}</strong>
                        <button
                          type="button"
                          className={`px-switch debug-cc-sw ${devGrants.infiniteStardust ? 'is-on' : ''}`}
                          onClick={() => {
                            const next = !devGrants.infiniteStardust;
                            sound.play(next ? 'confirm' : 'cancel');
                            setDevGrants({ infiniteStardust: next });
                          }}
                        >
                          {devGrants.infiniteStardust ? t('开') : t('关')}
                        </button>
                      </div>

                      <div
                        className={`debug-cc-tile ${devGrants.infiniteCoins ? 'is-active' : ''}`}
                        title={t('开启后金币无限使用不消耗，关闭即还原真实金币数量')}
                      >
                        <div className="debug-cc-ico">
                          <PixelItemImg src="/sprites/items/amulet-coin.png" size={30} />
                        </div>
                        <strong className="debug-cc-name">{t('无限金币')}</strong>
                        <button
                          type="button"
                          className={`px-switch debug-cc-sw ${devGrants.infiniteCoins ? 'is-on' : ''}`}
                          onClick={() => {
                            const next = !devGrants.infiniteCoins;
                            sound.play(next ? 'confirm' : 'cancel');
                            setDevGrants({ infiniteCoins: next });
                          }}
                        >
                          {devGrants.infiniteCoins ? t('开') : t('关')}
                        </button>
                      </div>

                      {/* Row 3 & Row 4: Combat, Capture & Progression Cheat Switches */}
                      <div
                        className={`debug-cc-tile ${devGrants.trainerInvincible ? 'is-active' : ''}`}
                        title={t('开启后主角血量不会掉（免疫一切怪物攻击、弹幕与禁区环境侵袭）')}
                      >
                        <div className="debug-cc-ico">
                          <PixelItemImg src="/sprites/items/focus-sash.png" size={30} />
                        </div>
                        <strong className="debug-cc-name">{t('主角锁血')}</strong>
                        <button
                          type="button"
                          className={`px-switch debug-cc-sw ${devGrants.trainerInvincible ? 'is-on' : ''}`}
                          onClick={() => {
                            const next = !devGrants.trainerInvincible;
                            sound.play(next ? 'confirm' : 'cancel');
                            setDevGrants({ trainerInvincible: next });
                          }}
                        >
                          {devGrants.trainerInvincible ? t('开') : t('关')}
                        </button>
                      </div>

                      <div
                        className={`debug-cc-tile ${devGrants.petInvincible ? 'is-active' : ''}`}
                        title={t('开启后所有宝可梦血量不会掉（3D 随从与回合制对战均免伤且不生病）')}
                      >
                        <div className="debug-cc-ico">
                          <PixelItemImg src="/sprites/items/leftovers.png" size={30} />
                        </div>
                        <strong className="debug-cc-name">{t('精灵锁血')}</strong>
                        <button
                          type="button"
                          className={`px-switch debug-cc-sw ${devGrants.petInvincible ? 'is-on' : ''}`}
                          onClick={() => {
                            const next = !devGrants.petInvincible;
                            sound.play(next ? 'confirm' : 'cancel');
                            setDevGrants({ petInvincible: next });
                          }}
                        >
                          {devGrants.petInvincible ? t('开') : t('关')}
                        </button>
                      </div>

                      <div
                        className={`debug-cc-tile ${devGrants.oneHitKill ? 'is-active' : ''}`}
                        title={t('开启后我方任意招式直接一击秒杀野怪、训练师与守护者 Boss')}
                      >
                        <div className="debug-cc-ico">
                          <PixelItemImg src="/sprites/items/choice-band.png" size={30} />
                        </div>
                        <strong className="debug-cc-name">{t('一击秒杀')}</strong>
                        <button
                          type="button"
                          className={`px-switch debug-cc-sw ${devGrants.oneHitKill ? 'is-on' : ''}`}
                          onClick={() => {
                            const next = !devGrants.oneHitKill;
                            sound.play(next ? 'levelup' : 'cancel');
                            setDevGrants({ oneHitKill: next });
                          }}
                        >
                          {devGrants.oneHitKill ? t('开') : t('关')}
                        </button>
                      </div>

                      <div
                        className={`debug-cc-tile ${devGrants.zeroCooldown ? 'is-active' : ''}`}
                        title={t('开启后全队招式极速连发，主动技能零冷却且伤药无限使用')}
                      >
                        <div className="debug-cc-ico">
                          <PixelItemImg src="/sprites/items/choice-specs.png" size={30} />
                        </div>
                        <strong className="debug-cc-name">{t('无限火力')}</strong>
                        <button
                          type="button"
                          className={`px-switch debug-cc-sw ${devGrants.zeroCooldown ? 'is-on' : ''}`}
                          onClick={() => {
                            const next = !devGrants.zeroCooldown;
                            sound.play(next ? 'confirm' : 'cancel');
                            setDevGrants({ zeroCooldown: next });
                          }}
                        >
                          {devGrants.zeroCooldown ? t('开') : t('关')}
                        </button>
                      </div>

                      <div
                        className={`debug-cc-tile ${devGrants.superSpeed ? 'is-active' : ''}`}
                        title={t('开启后主角移动速度翻倍（×2.0）且全屏超大范围磁吸拾取掉落')}
                      >
                        <div className="debug-cc-ico">
                          <PixelItemImg src="/sprites/items/quick-claw.png" size={30} />
                        </div>
                        <strong className="debug-cc-name">{t('极速移速')}</strong>
                        <button
                          type="button"
                          className={`px-switch debug-cc-sw ${devGrants.superSpeed ? 'is-on' : ''}`}
                          onClick={() => {
                            const next = !devGrants.superSpeed;
                            sound.play(next ? 'confirm' : 'cancel');
                            setDevGrants({ superSpeed: next });
                          }}
                        >
                          {devGrants.superSpeed ? t('开') : t('关')}
                        </button>
                      </div>

                      <div
                        className={`debug-cc-tile ${devGrants.xpBoost10x ? 'is-active' : ''}`}
                        title={t('开启后局内经验宝石与永久成长经验全部 ×10 倍加速')}
                      >
                        <div className="debug-cc-ico">
                          <PixelItemImg src="/sprites/items/lucky-egg.png" size={30} />
                        </div>
                        <strong className="debug-cc-name">{t('十倍经验')}</strong>
                        <button
                          type="button"
                          className={`px-switch debug-cc-sw ${devGrants.xpBoost10x ? 'is-on' : ''}`}
                          onClick={() => {
                            const next = !devGrants.xpBoost10x;
                            sound.play(next ? 'levelup' : 'cancel');
                            setDevGrants({ xpBoost10x: next });
                          }}
                        >
                          {devGrants.xpBoost10x ? t('开') : t('关')}
                        </button>
                      </div>

                      <div
                        className={`debug-cc-tile ${devGrants.alwaysCatch ? 'is-active' : ''}`}
                        title={t('开启后任意精灵球满血直丢 100% 必定收服（3D 与回合制均生效）')}
                      >
                        <div className="debug-cc-ico">
                          <PixelItemImg src="/sprites/items/master-ball.png" size={30} />
                        </div>
                        <strong className="debug-cc-name">{t('必中捕捉')}</strong>
                        <button
                          type="button"
                          className={`px-switch debug-cc-sw ${devGrants.alwaysCatch ? 'is-on' : ''}`}
                          onClick={() => {
                            const next = !devGrants.alwaysCatch;
                            sound.play(next ? 'confirm' : 'cancel');
                            setDevGrants({ alwaysCatch: next });
                          }}
                        >
                          {devGrants.alwaysCatch ? t('开') : t('关')}
                        </button>
                      </div>

                      <div
                        className={`debug-cc-tile ${devGrants.alwaysShiny ? 'is-active' : ''}`}
                        title={t('开启后 3D 野外遭遇的野生宝可梦与守护者 100% 为 ★异色闪光形态')}
                      >
                        <div className="debug-cc-ico">
                          <PixelItemImg src="/sprites/items/premier-ball.png" size={30} />
                        </div>
                        <strong className="debug-cc-name">{t('必出异色')}</strong>
                        <button
                          type="button"
                          className={`px-switch debug-cc-sw ${devGrants.alwaysShiny ? 'is-on' : ''}`}
                          onClick={() => {
                            const next = !devGrants.alwaysShiny;
                            sound.play(next ? 'levelup' : 'cancel');
                            setDevGrants({ alwaysShiny: next });
                          }}
                        >
                          {devGrants.alwaysShiny ? t('开') : t('关')}
                        </button>
                      </div>

                      <div
                        className={`debug-cc-tile ${devGrants.allSkillsUnlocked ? 'is-active' : ''}`}
                        title={t('临时满级收录全部 32 种宝可梦招式图鉴，关闭即回退')}
                      >
                        <div className="debug-cc-ico">
                          <PixelItemImg src="/sprites/items/tm-dragon.png" size={30} />
                        </div>
                        <strong className="debug-cc-name">{t('全招式')}</strong>
                        <button
                          type="button"
                          className={`px-switch debug-cc-sw ${devGrants.allSkillsUnlocked ? 'is-on' : ''}`}
                          onClick={() => {
                            const next = !devGrants.allSkillsUnlocked;
                            sound.play(next ? 'levelup' : 'cancel');
                            setDevGrants({ allSkillsUnlocked: next });
                          }}
                        >
                          {devGrants.allSkillsUnlocked ? t('开') : t('关')}
                        </button>
                      </div>

                      <div
                        className={`debug-cc-tile ${devGrants.allSkinsUnlocked ? 'is-active' : ''}`}
                        title={t('临时解锁全部神话与先锋精灵涂装外观，关闭即回退')}
                      >
                        <div className="debug-cc-ico">
                          <PixelItemImg src="/sprites/items/sweet-heart.png" size={30} />
                        </div>
                        <strong className="debug-cc-name">{t('全皮肤')}</strong>
                        <button
                          type="button"
                          className={`px-switch debug-cc-sw ${devGrants.allSkinsUnlocked ? 'is-on' : ''}`}
                          onClick={() => {
                            const next = !devGrants.allSkinsUnlocked;
                            sound.play(next ? 'levelup' : 'cancel');
                            setDevGrants({ allSkinsUnlocked: next });
                          }}
                        >
                          {devGrants.allSkinsUnlocked ? t('开') : t('关')}
                        </button>
                      </div>

                      <div
                        className={`debug-cc-tile ${devGrants.freeFlight ? 'is-active' : ''}`}
                        title={t('开启后无视飞行系宝可梦与空域高度限制，随时按 T 自由升空巡航且空中免疫异象扣血')}
                      >
                        <div className="debug-cc-ico">
                          <PixelItemImg src="/sprites/items/tm-flying.png" size={30} />
                        </div>
                        <strong className="debug-cc-name">{t('自由飞行')}</strong>
                        <button
                          type="button"
                          className={`px-switch debug-cc-sw ${devGrants.freeFlight ? 'is-on' : ''}`}
                          onClick={() => {
                            const next = !devGrants.freeFlight;
                            sound.play(next ? 'levelup' : 'cancel');
                            setDevGrants({ freeFlight: next });
                          }}
                        >
                          {devGrants.freeFlight ? t('开') : t('关')}
                        </button>
                      </div>

                      <div
                        className={`debug-cc-tile ${devGrants.freeWater ? 'is-active' : ''}`}
                        title={t('开启后无视深水限制，无需携带水系宝可梦即可自由涉水冲浪、全速渡河与跨水寻路')}
                      >
                        <div className="debug-cc-ico">
                          <PixelItemImg src="/sprites/items/mystic-water.png" size={30} />
                        </div>
                        <strong className="debug-cc-name">{t('水域畅行')}</strong>
                        <button
                          type="button"
                          className={`px-switch debug-cc-sw ${devGrants.freeWater ? 'is-on' : ''}`}
                          onClick={() => {
                            const next = !devGrants.freeWater;
                            sound.play(next ? 'levelup' : 'cancel');
                            setDevGrants({ freeWater: next });
                          }}
                        >
                          {devGrants.freeWater ? t('开') : t('关')}
                        </button>
                      </div>

                      <div
                        className={`debug-cc-tile ${devGrants.infiniteStamina ? 'is-active' : ''}`}
                        title={t('开启后锁定骑乘与飞行体力为满值，奔跑、二段跳与高空飞行均不消耗体力')}
                      >
                        <div className="debug-cc-ico">
                          <PixelItemImg src="/sprites/items/leppa-berry.png" size={30} />
                        </div>
                        <strong className="debug-cc-name">{t('无限体力')}</strong>
                        <button
                          type="button"
                          className={`px-switch debug-cc-sw ${devGrants.infiniteStamina ? 'is-on' : ''}`}
                          onClick={() => {
                            const next = !devGrants.infiniteStamina;
                            sound.play(next ? 'levelup' : 'cancel');
                            setDevGrants({ infiniteStamina: next });
                          }}
                        >
                          {devGrants.infiniteStamina ? t('开') : t('关')}
                        </button>
                      </div>
                    </div>

                    {/* 4x2 One-Click Resource Fill & Pokémon Max-Out Buttons */}
                    {debugToast && <div className="debug-cc-toast">{debugToast}</div>}
                    <div className="debug-cc-grid is-4-actions">
                      <div
                        className="debug-cc-tile is-action"
                        title={t('点击将全部树果与携带道具补满至至少 99 个')}
                      >
                        <div className="debug-cc-ico">
                          <PixelItemImg src="/sprites/items/oran-berry.png" size={30} />
                        </div>
                        <strong className="debug-cc-name">{t('获取道具')}</strong>
                        <button
                          type="button"
                          className="debug-cc-btn"
                          onClick={() => {
                            onDevGrantItems99?.();
                            showDebugToast('已将全部树果与携带道具补满至 ×99！');
                          }}
                        >
                          {t('×99 获取')}
                        </button>
                      </div>

                      <div
                        className="debug-cc-tile is-action"
                        title={t('点击将全部 16 种精灵球（含大师球）补满至至少 99 个')}
                      >
                        <div className="debug-cc-ico">
                          <PixelItemImg src="/sprites/items/master-ball.png" size={30} />
                        </div>
                        <strong className="debug-cc-name">{t('获取精灵球')}</strong>
                        <button
                          type="button"
                          className="debug-cc-btn"
                          onClick={() => {
                            onDevGrantPokeballs99?.();
                            showDebugToast('已将全部 16 种精灵球补满至 ×99！');
                          }}
                        >
                          {t('×99 获取')}
                        </button>
                      </div>

                      <div
                        className="debug-cc-tile is-action"
                        title={t('点击将星沙数量补满至至少 99999')}
                      >
                        <div className="debug-cc-ico">
                          <PixelItemImg src="/sprites/items/bright-powder.png" size={30} />
                        </div>
                        <strong className="debug-cc-name">{t('获取星沙')}</strong>
                        <button
                          type="button"
                          className="debug-cc-btn"
                          onClick={() => {
                            onDevGrantStardust99999?.();
                            showDebugToast('星沙已补满至 99999！');
                          }}
                        >
                          99999
                        </button>
                      </div>

                      <div
                        className="debug-cc-tile is-action"
                        title={t('点击将宝可币数量补满至至少 99999')}
                      >
                        <div className="debug-cc-ico">
                          <PixelItemImg src="/sprites/items/amulet-coin.png" size={30} />
                        </div>
                        <strong className="debug-cc-name">{t('获取金币')}</strong>
                        <button
                          type="button"
                          className="debug-cc-btn"
                          onClick={() => {
                            onDevGrantCoins99999?.();
                            showDebugToast('宝可币已补满至 99999！');
                          }}
                        >
                          99999
                        </button>
                      </div>

                      <div
                        className="debug-cc-tile is-action is-pet-boost"
                        title={t('一键将球盒与寄存箱内全部宝可梦提升至 Lv.100 满级并触发最终进化形态')}
                      >
                        <div className="debug-cc-ico">
                          <PixelItemImg src="/sprites/items/rare-candy.png" size={30} />
                        </div>
                        <strong className="debug-cc-name">{t('精灵满级')}</strong>
                        <button
                          type="button"
                          className="debug-cc-btn"
                          onClick={() => {
                            onDevMaxLevelPets?.();
                            showDebugToast('已将全部宝可梦一键提升至 Lv.100 满级！');
                          }}
                        >
                          Lv.100
                        </button>
                      </div>

                      <div
                        className="debug-cc-tile is-action is-pet-boost"
                        title={t('一键将全部宝可梦亲密度拉满至 Lv.10（MAX），同时补满心情')}
                      >
                        <div className="debug-cc-ico">
                          <PixelItemImg src="/sprites/items/soothe-bell.png" size={30} />
                        </div>
                        <strong className="debug-cc-name">{t('满亲密度')}</strong>
                        <button
                          type="button"
                          className="debug-cc-btn"
                          onClick={() => {
                            onDevMaxBondPets?.();
                            showDebugToast('已将全部宝可梦亲密度拉满至 Lv.10！');
                          }}
                        >
                          Lv.10
                        </button>
                      </div>

                      <div
                        className="debug-cc-tile is-action is-pet-boost"
                        title={t('一键将全部宝可梦直接强化至 +10 满级并将四维个体拉满至 31（SS 评级）')}
                      >
                        <div className="debug-cc-ico">
                          <PixelItemImg src="/sprites/items/kings-rock.png" size={30} />
                        </div>
                        <strong className="debug-cc-name">{t('满级强化')}</strong>
                        <button
                          type="button"
                          className="debug-cc-btn"
                          onClick={() => {
                            onDevMaxEnhancePets?.();
                            showDebugToast('已将全部宝可梦强化至 +10 且四维满个体（SS）！');
                          }}
                        >
                          +10 / SS
                        </button>
                      </div>

                      <div
                        className="debug-cc-tile is-action is-pet-boost"
                        title={t('一键为全部宝可梦回满血量/饱食/清洁/心情/精力并补满训练家体力')}
                      >
                        <div className="debug-cc-ico">
                          <PixelItemImg src="/sprites/items/moomoo-milk.png" size={30} />
                        </div>
                        <strong className="debug-cc-name">{t('全员满态')}</strong>
                        <button
                          type="button"
                          className="debug-cc-btn"
                          onClick={() => {
                            onDevFullCareAllPets?.();
                            showDebugToast('全员血量/饱食/清洁/心情/精力与体力已全部拉满！');
                          }}
                        >
                          {t('全满护理')}
                        </button>
                      </div>
                    </div>
                  </div>
                  <div hidden={debugCategory !== 'performance'}>
                    <div className="debug-cc-grid">
                      <div
                        className={`debug-cc-tile ${prefs.showFps ? 'is-active' : ''}`}
                        title={t('在 3D 画面左下角实时监控帧率')}
                      >
                        <div className="debug-cc-ico">
                          <PixelIcon name="chart" size={24} />
                        </div>
                        <strong className="debug-cc-name">{t('FPS 浮窗')}</strong>
                        <button
                          type="button"
                          className={`px-switch debug-cc-sw ${prefs.showFps ? 'is-on' : ''}`}
                          onClick={() => setPref({ showFps: !prefs.showFps })}
                        >
                          {prefs.showFps ? t('开') : t('关')}
                        </button>
                      </div>
                    </div>
                  </div>
                  </div>
                </div>
              )}

              {settingsTab === 'keys' && (
                <div className="keys-split-shell">
                  <aside className="keys-side-tabs" aria-label={t('输入设备切换')}>
                    <button
                      type="button"
                      className={`keys-side-tab ${keysSubTab === 'keyboard' ? 'active' : ''}`}
                      onClick={() => {
                        sound.play('cursor');
                        setKeysSubTab('keyboard');
                      }}
                    >
                      <span>⌨</span>
                      <strong>{t('键盘')}</strong>
                    </button>
                    {connectedGamepadName && (
                      <button
                        type="button"
                        className={`keys-side-tab ${keysSubTab === 'gamepad' ? 'active' : ''}`}
                        onClick={() => {
                          sound.play('cursor');
                          setRebindingAction(null);
                          setKeysSubTab('gamepad');
                        }}
                      >
                        <PixelIcon name="gamepad" size={13} />
                        <strong>{t('手柄')}</strong>
                      </button>
                    )}
                  </aside>

                  <div className="settings-card keys-main-pane">
                    {keysSubTab === 'keyboard' || !connectedGamepadName ? (
                      <>
                        <div className="settings-row">
                          <span className="settings-card-title">{t('按键映射（支持全屏键盘操作）')}</span>
                          <button
                            type="button"
                            className="lcd-subtab"
                            onClick={() => {
                              setRebindingAction(null);
                              onUpdateSettings({ keyBindings: { ...DEFAULT_KEY_BINDINGS } });
                            }}
                          >
                            {t('恢复默认')}
                          </button>
                        </div>
                        <div className="keybind-grid">
                          {(
                            [
                              ['up', t('方向 · 上')],
                              ['down', t('方向 · 下')],
                              ['left', t('方向 · 左')],
                              ['right', t('方向 · 右')],
                              ['confirm', t('确认 (A键)')],
                              ['cancel', t('返回 (B键)')],
                              ['menu', t('菜单 (START)')],
                              ['party', t('球盒 (SELECT)')],
                            ] as [keyof KeyBindings, string][]
                          ).map(([actionKey, label]) => {
                            const raw = (save.keyBindings ?? DEFAULT_KEY_BINDINGS)[actionKey];
                            const display =
                              raw === ' '
                                ? 'SPACE'
                                : raw === 'Escape'
                                  ? 'ESC'
                                  : raw === 'Enter'
                                    ? 'ENTER'
                                    : raw.toUpperCase();
                            const isListening = rebindingAction === actionKey;
                            return (
                              <div key={actionKey} className="keybind-item">
                                <span>{label}</span>
                                <button
                                  type="button"
                                  className={`keybind-btn ${isListening ? 'is-listening' : ''}`}
                                  onClick={() =>
                                    setRebindingAction(isListening ? null : actionKey)
                                  }
                                >
                                  {isListening ? t('请按键...') : display}
                                </button>
                              </div>
                            );
                          })}
                        </div>

                        <div className="keybind-section-title">{t('3D 冒险与战斗全快捷键一览')}</div>
                        <div className="keybind-ref-grid">
                          {(
                            [
                              [t('移动（360°）'), t('WASD / 方向键')],
                              [t('3D 跳跃 / 飞行爬升'), 'SPACE'],
                              [t('冲刺加速'), 'SHIFT'],
                              [t('交互 / 触发事件 / 收服倒地'), 'E'],
                              [t('切换交互选项'), 'TAB'],
                              [t('打开世界大地图'), 'M / ` / N'],
                              [t('打开队伍列表'), 'L'],
                              [t('打开战术终端'), 'P / Q'],
                              [t('打开球舱养成'), 'F'],
                              [t('打开训练家菜单'), 'ESC'],
                              [t('投掷精灵球（捕捉精灵）'), 'K'],
                              [t('使用好伤药'), 'V / H'],
                              [t('激活力量强化'), 'B'],
                              [t('全队满蓝齐射'), 'U'],
                              [t('切换 3D 镜头视角'), 'G'],
                              [t('复位 3D 视角'), 'R'],
                              [t('切换骑乘 / 飞行'), 'T'],
                              [t('左右旋转视角'), 'Z / C / [ / ]'],
                              [t('飞行下降'), 'X / CTRL'],
                              [t('安全区治疗 / 商店'), '1 / 2'],
                              [t('视角拖拽 / 缩放'), t('鼠标拖动 / 滚轮')],
                              [t('释放鼠标锁定'), 'ALT'],
                            ] as const
                          ).map(([desc, keys]) => (
                            <div key={desc} className="keybind-ref-item">
                              <span>{desc}</span>
                              <kbd>{keys}</kbd>
                            </div>
                          ))}
                        </div>
                      </>
                    ) : (
                      <div className="gamepad-guide-box is-tab-pane">
                        <div className="gamepad-guide-head">
                          <div className="inline-icon-row">
                            <PixelIcon name="gamepad" size={14} />
                            <strong>{t('手柄即插即用映射')}</strong>
                          </div>
                          <span className="gamepad-status-pill is-connected">
                            {t('已连接')}{lang === 'zh' ? '：' : ': '}{connectedGamepadName.slice(0, 22)}
                          </span>
                        </div>
                        <div className="gamepad-map-grid">
                          <div><b>{t('左摇杆 / 十字键')}</b><span>{t('360° 移动')}</span></div>
                          <div><b>{t('右摇杆')}</b><span>{t('自由旋转视角')}</span></div>
                          <div><b>A / ✕</b><span>{t('跳跃')}</span></div>
                          <div><b>X / □</b><span>{t('投掷精灵球')}</span></div>
                          <div><b>B / ○</b><span>{t('使用伤药')}</span></div>
                          <div><b>Y / △</b><span>{t('力量强化')}</span></div>
                          <div><b>RB / R1</b><span>{t('全队齐射')}</span></div>
                          <div><b>LB / L1</b><span>{t('展开大地图')}</span></div>
                          <div><b>START</b><span>{t('训练家菜单')}</span></div>
                          <div><b>SELECT</b><span>{t('视角复位')}</span></div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
          );
        })()}

    </>
  );
};
