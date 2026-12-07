import React, { useEffect, useRef, useState } from 'react';
import {
  PIXEL_STYLE_CATEGORIES,
  PIXEL_STYLE_DEFAULT_SCHEMA_VER,
  PIXEL_STYLE_TIER_PRESETS,
  normalizePixelStylePrefs,
  resolveEffectivePixelStylePrefs,
  type GamePrefs,
  type PixelDitherStyleId,
  type PixelOutlineMode,
  type PixelStyleBenchmarkProfile,
  type PixelStyleBenchmarkProfileId,
  type PixelStyleCategory,
  type PixelStylePrefs,
  type PixelStylePresetId,
  type PixelStyleTierId,
  type SplatVfxDensityId,
} from '../../types/pet';
import type { PixelIconName } from '../../data/pixelIcons';
import { PixelIcon } from '../PixelSprite';
import { sound } from '../../utils/sound';
import {
  getLatestPixelStyleAutoStatus,
  subscribePixelStyleAutoStatus,
  type AutoGovernorStatus,
} from '../../world3d/pixelStyleAutoGovernor';
import {
  buildBenchmarkRecommendations,
  runPixelStyleDeviceBenchmark,
  type BenchmarkProgressUpdate,
} from '../../world3d/pixelStyleBenchmark';

interface PixelStyleSettingsCardProps {
  prefs: GamePrefs;
  setPref: (patch: Partial<GamePrefs>) => void;
  t: (zh: string) => string;
  /** 'style' renders presets/category switches/fine controls; 'benchmark' renders device stress test & 3-tier profiles; 'all' renders both */
  section?: 'style' | 'benchmark' | 'all';
  onJumpToBenchmark?: () => void;
}

const CATEGORY_META: Record<PixelStyleCategory, { zh: string; icon: PixelIconName }> = {
  buildings: { zh: '建筑', icon: 'house' },
  terrain: { zh: '地形', icon: 'sprout' },
  flora: { zh: '花草树木', icon: 'leaf' },
  vfx: { zh: '技能特效', icon: 'fire' },
  characters: { zh: '精灵角色', icon: 'pokeball' },
  sky: { zh: '天空云雾', icon: 'sun' },
};

const TIER_LABEL_ZH: Record<PixelStyleTierId, string> = {
  off: '关闭',
  light: '轻量',
  standard: '标准',
  ultra: '极致',
};

const PROFILE_META: Record<
  PixelStyleBenchmarkProfileId,
  { zh: string; subZh: string; icon: PixelIconName; accentClass: string }
> = {
  relaxed: { zh: '一、轻松', subZh: '稳帧省电', icon: 'leaf', accentClass: 'is-relaxed' },
  balanced: { zh: '二、标准', subZh: '均衡推荐', icon: 'star', accentClass: 'is-balanced' },
  extreme: { zh: '三、极限', subZh: '画质拉满', icon: 'fire', accentClass: 'is-extreme' },
};

function configsMatch(a: PixelStylePrefs, b: Omit<PixelStylePrefs, 'lastBenchmark'>): boolean {
  return (
    a.preset === b.preset &&
    a.pixelScale === b.pixelScale &&
    a.ditherMode === b.ditherMode &&
    a.outlineMode === b.outlineMode &&
    a.splatVfxDensity === b.splatVfxDensity &&
    Boolean(a.volumetricSplatWorld) === Boolean(b.volumetricSplatWorld) &&
    PIXEL_STYLE_CATEGORIES.every((cat) => a.targets[cat] === b.targets[cat])
  );
}

export const PixelStyleSettingsCard: React.FC<PixelStyleSettingsCardProps> = ({
  prefs,
  setPref,
  t,
  section = 'all',
  onJumpToBenchmark,
}) => {
  const norm = normalizePixelStylePrefs(prefs.pixelStyle);
  const [autoStatus, setAutoStatus] = useState<AutoGovernorStatus | null>(() =>
    getLatestPixelStyleAutoStatus(),
  );
  const [benchRunning, setBenchRunning] = useState(false);
  const [benchProgress, setBenchProgress] = useState<BenchmarkProgressUpdate | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return subscribePixelStyleAutoStatus((st) => setAutoStatus(st));
  }, []);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const effective = resolveEffectivePixelStylePrefs(
    prefs,
    autoStatus?.tier ?? norm.lastBenchmark?.recommendedTier ?? 'standard',
  );

  const activeCategoryCount = PIXEL_STYLE_CATEGORIES.filter((c) => effective.targets[c]).length;

  const commitPixelStyle = (next: PixelStylePrefs) => {
    setPref({
      pixelStyle: {
        ...next,
        targets: { ...next.targets },
        lastBenchmark: next.lastBenchmark ?? norm.lastBenchmark,
        schemaVer: PIXEL_STYLE_DEFAULT_SCHEMA_VER,
      },
    });
  };

  const applyPreset = (preset: PixelStylePresetId) => {
    sound.play('cursor');
    if (preset === 'auto') {
      commitPixelStyle({
        ...norm,
        preset: 'auto',
        ditherMode: norm.ditherMode === 'off' ? 'natural' : norm.ditherMode,
      });
      return;
    }
    if (preset === 'custom') {
      commitPixelStyle({
        ...effective,
        preset: 'custom',
      });
      return;
    }
    const tpl = PIXEL_STYLE_TIER_PRESETS[preset];
    commitPixelStyle({
      ...tpl,
      targets: { ...tpl.targets },
      lastBenchmark: norm.lastBenchmark,
    });
  };

  const toggleCategory = (cat: PixelStyleCategory) => {
    sound.play('cursor');
    const baseTargets = norm.preset === 'off' ? { ...PIXEL_STYLE_TIER_PRESETS.off.targets } : { ...effective.targets };
    const nextTargets = {
      ...baseTargets,
      [cat]: !baseTargets[cat],
    };
    const anyOn = PIXEL_STYLE_CATEGORIES.some((k) => nextTargets[k]);
    commitPixelStyle({
      ...effective,
      preset: anyOn ? 'custom' : 'off',
      ditherMode: effective.ditherMode === 'off' && anyOn ? 'natural' : effective.ditherMode,
      splatVfxDensity:
        cat === 'vfx' && nextTargets.vfx && effective.splatVfxDensity === 'off'
          ? 'medium'
          : effective.splatVfxDensity,
      targets: nextTargets,
    });
  };

  const patchFineKnob = (patch: Partial<Omit<PixelStylePrefs, 'targets' | 'lastBenchmark'>>) => {
    sound.play('cursor');
    commitPixelStyle({
      ...effective,
      ...patch,
      preset: norm.preset === 'auto' && Object.keys(patch).length === 1 && 'ditherMode' in patch ? 'auto' : 'custom',
      targets: { ...effective.targets },
    });
  };

  const handleRunBenchmark = async () => {
    if (benchRunning) {
      abortRef.current?.abort();
      setBenchRunning(false);
      setBenchProgress(null);
      return;
    }
    sound.play('confirm');
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setBenchRunning(true);
    setBenchProgress({ phase: 'geometry', progressPct: 5, liveFps: 60 });
    try {
      const res = await runPixelStyleDeviceBenchmark(
        (upd) => setBenchProgress(upd),
        ctrl.signal,
      );
      if (!ctrl.signal.aborted) {
        sound.play('confirm');
        commitPixelStyle({
          ...norm,
          lastBenchmark: res,
        });
      }
    } finally {
      if (abortRef.current === ctrl) {
        abortRef.current = null;
      }
      setBenchRunning(false);
    }
  };

  const applyBenchmarkProfile = (profile: PixelStyleBenchmarkProfile) => {
    sound.play('confirm');
    commitPixelStyle({
      ...profile.config,
      targets: { ...profile.config.targets },
      lastBenchmark: norm.lastBenchmark,
    });
  };

  const benchmarkData = norm.lastBenchmark
    ? norm.lastBenchmark.profiles
      ? norm.lastBenchmark
      : buildBenchmarkRecommendations({
          avgFps: norm.lastBenchmark.avgFps,
          p95FrameMs: norm.lastBenchmark.p95FrameMs,
          gpuLabel: norm.lastBenchmark.gpuLabel,
          isMobile: norm.lastBenchmark.isMobile,
          testedAt: norm.lastBenchmark.testedAt,
        })
    : null;

  const formatProfileSpec = (cfg: Omit<PixelStylePrefs, 'lastBenchmark'>): string => {
    if (cfg.preset === 'off') return t('全原生 3D · 0 额外开销');
    const cats = PIXEL_STYLE_CATEGORIES.filter((c) => cfg.targets[c]).map((c) => t(CATEGORY_META[c].zh));
    const catText = cats.length <= 2 ? cats.join('+') : `${cats.slice(0, 2).join('+')} +${cats.length - 2}`;
    const splatText =
      cfg.splatVfxDensity === 'off'
        ? t('无点云')
        : cfg.splatVfxDensity === 'low'
          ? t('低点云')
          : cfg.splatVfxDensity === 'medium'
            ? t('中点云')
            : t('高点云');
    return `${catText} · ${cfg.pixelScale}x · ${splatText}`;
  };

  const autoTierNow = autoStatus?.tier ?? norm.lastBenchmark?.recommendedTier ?? 'standard';
  const liveBadgeText =
    norm.preset === 'off'
      ? t('关闭 · 0开销')
      : norm.preset === 'auto'
        ? `${t('自动')} · ${t(TIER_LABEL_ZH[autoTierNow])}${autoStatus ? ` (${autoStatus.smoothedFps}FPS)` : ''}`
        : `${norm.preset === 'custom' ? t('自定义') : t(TIER_LABEL_ZH[norm.preset])} · ${activeCategoryCount}/6`;

  const phaseHint =
    benchProgress?.phase === 'geometry'
      ? t('阶段 1/3 · 3D 地形与建筑几何负载')
      : benchProgress?.phase === 'shader'
        ? t('阶段 2/3 · Ink-Studio 双通道像素着色器')
        : benchProgress?.phase === 'splat'
          ? t('阶段 3/3 · 4000 粒子 3D 点云爆发')
          : t('压测完成');

  const showStyle = section === 'all' || section === 'style';
  const showBenchmark = section === 'all' || section === 'benchmark';

  return (
    <div className="settings-card is-span-2 px-style-card">
      {showStyle && (
        <>
      <div className="settings-card-head">
        <div>
          <strong className="px-style-title">
            <PixelIcon name="sparkle" size={12} />
            <span>{t('3D 像素点云渲染 · Ink Style')}</span>
          </strong>
          <small className="audio-track-hint">
            {t('为 3D 建筑、地形、花草与特效开启像素点云质感，各分类可独立开关')}
          </small>
        </div>
        <div className="inline-icon-row">
          {onJumpToBenchmark && (
            <button
              type="button"
              className="lcd-subtab inline-icon-btn"
              onClick={() => {
                sound.play('cursor');
                onJumpToBenchmark();
              }}
            >
              <PixelIcon name="bolt" size={10} />
              <span>{t('设备压测')}</span>
            </button>
          )}
          <em className={`vol-pill px-style-status-pill ${norm.preset === 'off' ? 'is-off' : 'is-live'}`}>
            {liveBadgeText}
          </em>
        </div>
      </div>

      {/* 1. Preset Mode Row */}
      <div className="px-style-section">
        <span className="px-style-sublabel">{t('性能与画质档位')}</span>
        <div className="inline-icon-row px-style-wrap-row">
          {(
            [
              ['off', t('关闭')],
              ['auto', t('自动')],
              ['light', t('轻量')],
              ['standard', t('标准')],
              ['ultra', t('极致')],
            ] as [PixelStylePresetId, string][]
          ).map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              className={`lcd-subtab ${norm.preset === id ? 'active' : ''}`}
              onClick={() => applyPreset(id)}
            >
              {lbl}
            </button>
          ))}
          {norm.preset === 'custom' && (
            <span className="px-style-custom-tag">{t('自定义')}</span>
          )}
        </div>

        {norm.preset === 'auto' && (
          <div className="px-style-auto-banner">
            <PixelIcon name="bolt" size={11} />
            <span>
              {t('自动模式运行中：持续低于 38 FPS 达 6 秒降档，高于 55 FPS 达 18 秒升档，附带防抖冷却不闪烁')}
            </span>
          </div>
        )}
      </div>

      {/* 2. Per-Model-Category Independent ON/OFF Switches */}
      <div className="px-style-section">
        <div className="px-style-row-between">
          <span className="px-style-sublabel">{t('分模型独立开关')}</span>
          <small className="audio-track-hint">{t('精灵默认关，保留清晰像素立绘')}</small>
        </div>
        <div className="px-style-cat-grid">
          {PIXEL_STYLE_CATEGORIES.map((cat) => {
            const meta = CATEGORY_META[cat];
            const isOn = norm.preset !== 'off' && effective.targets[cat];
            return (
              <button
                key={cat}
                type="button"
                className={`px-style-cat-btn ${isOn ? 'is-on' : ''}`}
                onClick={() => toggleCategory(cat)}
              >
                <span className="px-style-cat-left">
                  <PixelIcon name={meta.icon} size={11} />
                  <span>{t(meta.zh)}</span>
                </span>
                <span className={`px-style-cat-state ${isOn ? 'is-on' : ''}`}>
                  {isOn ? t('开') : t('关')}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Fine Tuning Knobs (shown whenever active) */}
      {norm.preset !== 'off' && (
        <div className="px-style-fine-grid">
          <div className="px-style-fine-row">
            <span className="px-style-sublabel">{t('像素颗粒度')}</span>
            <div className="inline-icon-row">
              {([1, 2, 3, 4] as const).map((sc) => (
                <button
                  key={sc}
                  type="button"
                  className={`lcd-subtab ${effective.pixelScale === sc ? 'active' : ''}`}
                  onClick={() => patchFineKnob({ pixelScale: sc })}
                >
                  {sc}x
                </button>
              ))}
            </div>
          </div>

          <div className="px-style-fine-row">
            <span className="px-style-sublabel">{t('3D 轮廓描边')}</span>
            <div className="inline-icon-row">
              {(
                [
                  ['off', t('关')],
                  ['thin', t('细墨')],
                  ['bold', t('粗墨')],
                ] as [PixelOutlineMode, string][]
              ).map(([modeId, lbl]) => (
                <button
                  key={modeId}
                  type="button"
                  className={`lcd-subtab ${effective.outlineMode === modeId ? 'active' : ''}`}
                  onClick={() => patchFineKnob({ outlineMode: modeId })}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="px-style-fine-row is-full">
            <span className="px-style-sublabel">{t('抖动与色板风格')}</span>
            <div className="inline-icon-row px-style-wrap-row">
              {(
                [
                  ['off', t('关')],
                  ['natural', t('自然')],
                  ['gba', 'GBA'],
                  ['gbc', 'GBC'],
                  ['ink', t('水墨')],
                  ['neon', t('霓虹')],
                ] as [PixelDitherStyleId, string][]
              ).map(([dId, lbl]) => (
                <button
                  key={dId}
                  type="button"
                  className={`lcd-subtab ${effective.ditherMode === dId ? 'active' : ''}`}
                  onClick={() => patchFineKnob({ ditherMode: dId })}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="px-style-fine-row is-full">
            <span className="px-style-sublabel">{t('3D 点云爆发密度')}</span>
            <div className="inline-icon-row px-style-wrap-row">
              {(
                [
                  ['off', t('关')],
                  ['low', t('低 (600)')],
                  ['medium', t('中 (1800)')],
                  ['high', t('高 (4000)')],
                ] as [SplatVfxDensityId, string][]
              ).map(([denId, lbl]) => (
                <button
                  key={denId}
                  type="button"
                  className={`lcd-subtab ${effective.splatVfxDensity === denId ? 'active' : ''}`}
                  onClick={() => patchFineKnob({ splatVfxDensity: denId })}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="px-style-fine-row is-full">
            <div className="px-style-row-between">
              <div>
                <span className="px-style-sublabel">{t('3D 体积点云树冠与光尘')}</span>
                <small className="audio-track-hint">
                  {t('将近景树冠升级为 3D 蓬松点云团，并增加随风飘浮光尘与 3D 表面体素颗粒')}
                </small>
              </div>
              <button
                type="button"
                className={`px-switch ${effective.volumetricSplatWorld !== false ? 'is-on' : ''}`}
                onClick={() =>
                  patchFineKnob({ volumetricSplatWorld: !(effective.volumetricSplatWorld !== false) })
                }
              >
                {effective.volumetricSplatWorld !== false ? t('开') : t('关')}
              </button>
            </div>
          </div>

          {prefs.powerSaver && (
            <small className="audio-track-hint px-style-guard-note">
              {t('省电模式生效中：已自动收敛描边与点云密度以保证续航')}
            </small>
          )}
        </div>
      )}
        </>
      )}

      {/* 4. One-Click Device Stress Benchmark + 3 Selectable Profiles (轻松 / 标准 / 极限) */}
      {showBenchmark && (
      <div className={`px-style-bench-box ${section === 'benchmark' ? 'is-standalone' : ''}`}>
        {section === 'benchmark' && (
          <div className="px-style-row-between px-style-bench-current">
            <span className="px-style-sublabel">{t('当前生效方案')}</span>
            <em className={`vol-pill px-style-status-pill ${norm.preset === 'off' ? 'is-off' : 'is-live'}`}>
              {liveBadgeText}
            </em>
          </div>
        )}
        <div className="px-style-bench-head">
          <div>
            <strong className="px-style-bench-title">
              <PixelIcon name="bolt" size={11} />
              <span>{t('设备性能压测 · 三档推荐配置')}</span>
            </strong>
            <small className="audio-track-hint">
              {t('实测当前设备 3D 着色器与点云承载力，生成「轻松 / 标准 / 极限」任选')}
            </small>
          </div>
          <button
            type="button"
            className={`px-style-bench-run-btn ${benchRunning ? 'is-running' : ''}`}
            onClick={() => void handleRunBenchmark()}
          >
            {benchRunning
              ? t('取消压测')
              : benchmarkData
                ? t('重新压测')
                : t('开始压测 (2.5秒)')}
          </button>
        </div>

        {benchRunning && benchProgress && (
          <div className="px-style-bench-progress">
            <div className="px-style-row-between">
              <small>{phaseHint}</small>
              <em className="vol-pill">
                {benchProgress.progressPct}% · {benchProgress.liveFps} FPS
              </em>
            </div>
            <div className="px-style-progress-track">
              <div
                className="px-style-progress-fill"
                style={{ width: `${benchProgress.progressPct}%` }}
              />
            </div>
          </div>
        )}

        {benchmarkData && benchmarkData.profiles && !benchRunning && (
          <div className="px-style-bench-result">
            <div className="px-style-telemetry-strip">
              <span className="px-style-tele-chip is-score">
                {t('压测评分')} <strong>{benchmarkData.score}</strong>/100
              </span>
              <span className="px-style-tele-chip">
                {t('均帧')} <strong>{benchmarkData.avgFps}</strong> FPS
              </span>
              <span className="px-style-tele-chip">
                P95 <strong>{benchmarkData.p95FrameMs}ms</strong>
              </span>
              <span className="px-style-tele-gpu" title={benchmarkData.gpuLabel}>
                {benchmarkData.gpuLabel}
              </span>
            </div>

            <div className="px-style-profile-grid">
              {(['relaxed', 'balanced', 'extreme'] as PixelStyleBenchmarkProfileId[]).map((pid) => {
                const profile = benchmarkData.profiles![pid];
                const meta = PROFILE_META[pid];
                const isSelected = configsMatch(norm, profile.config);
                return (
                  <div
                    key={pid}
                    className={`px-style-profile-card ${meta.accentClass} ${isSelected ? 'is-selected' : ''}`}
                  >
                    <div className="px-style-profile-top">
                      <span className="px-style-profile-name">
                        <PixelIcon name={meta.icon} size={10} />
                        <strong>{t(meta.zh)}</strong>
                      </span>
                      <span className="px-style-profile-tag">{t(meta.subZh)}</span>
                    </div>
                    <div className="px-style-profile-fps">
                      {t('预估')} ≈{profile.estimatedFps} FPS
                    </div>
                    <div className="px-style-profile-spec">
                      {formatProfileSpec(profile.config)}
                    </div>
                    <button
                      type="button"
                      className={`px-style-profile-apply ${isSelected ? 'is-selected' : ''}`}
                      onClick={() => applyBenchmarkProfile(profile)}
                    >
                      {isSelected ? t('已选用') : t('应用此档')}
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="px-style-bench-footer">
              <button
                type="button"
                className={`lcd-subtab px-style-auto-seed-btn ${norm.preset === 'auto' ? 'active' : ''}`}
                onClick={() => applyPreset('auto')}
              >
                <PixelIcon name="bolt" size={10} />
                <span>
                  {t('以压测基准启用「自动」模式')} ({t(TIER_LABEL_ZH[benchmarkData.recommendedTier])})
                </span>
              </button>
            </div>
          </div>
        )}
      </div>
      )}
    </div>
  );
};
