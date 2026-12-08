/// <reference types="vite/client" />
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { HandheldConsole } from '../../../src/components/HandheldConsole';
import { SPECIES_CATALOG } from '../../../src/data/catalog';
import type { CaptureRevealPayload, GameSave, PetRecord } from '../../../src/types/pet';
import { createInitialSave, createPet } from '../../../src/utils/petEngine';
import gameStyles from '../../../src/index.css?inline';

export type RealCaptureRevealStage = 'who_is_it' | 'pokedex_new';

export interface RayquazaCaptureRevealState {
  stage: RealCaptureRevealStage;
  payload: CaptureRevealPayload;
}

export interface RealCaptureConsoleFrameInput {
  active: boolean;
  progress01: number;
  stage: RealCaptureRevealStage;
  transformCss: string;
  opacity: number;
  sheenProgress01: number;
  title?: string;
  subtitle?: string;
}

export interface RealCaptureConsoleHandle {
  readonly host: HTMLDivElement;
  update: (frame: RealCaptureConsoleFrameInput) => void;
  reset: () => void;
  dispose: () => void;
}

/** Normalized threshold where the real HandheldConsole pops from `"我是谁？！"` silhouette into `"NEW 图鉴收录 · #384 裂空座"`. */
export const REAL_CAPTURE_STAGE_SPLIT_PROGRESS = 0.52;

const DEFAULT_RAYQUAZA_LORE =
  '栖息在臭氧层之上亿万年的传说苍龙！一旦海陆双神激战，它便自九霄降临平息灾祸！';

/**
 * Builds the canonical, 100% authentic `CaptureRevealPayload` for Alpha Rayquaza `#384`
 * directly from the game's real `SPECIES_CATALOG.rayquaza` metadata.
 */
export function createRayquazaCaptureRevealPayload(): CaptureRevealPayload {
  const meta = SPECIES_CATALOG.rayquaza;
  return {
    species: 'rayquaza',
    name: meta?.stageNames?.adult ?? '裂空座',
    sprite: meta?.stageSprites?.adult?.animated ?? '/sprites/pokemon/384.gif',
    level: 70,
    isShiny: false,
    isAlpha: true,
    dexId: 384,
    isNewSpecies: true,
    dexNo: meta?.dexNo ?? '#384',
    typeLabel: meta?.typeLabel ?? '龙/飞行',
    typeColor: meta?.typeColor ?? '#2b8a3e',
    lore: meta?.description ?? DEFAULT_RAYQUAZA_LORE,
    heightM: 7.0,
    weightKg: 206.5,
    qualityLabel: '头目',
    qualityColor: '#e03131',
  };
}

/**
 * Pure stage resolver mapping `consoleReveal.progress01` onto the real game's two-phase
 * `capture_result` reveal (`'who_is_it'` silhouette -> `'pokedex_new'` Pokédex registration).
 */
export function resolveRayquazaCaptureRevealState(progress01: number): RayquazaCaptureRevealState {
  const clamped = Number.isFinite(progress01) ? Math.max(0, Math.min(1, progress01)) : 0;
  const stage: RealCaptureRevealStage =
    clamped < REAL_CAPTURE_STAGE_SPLIT_PROGRESS ? 'who_is_it' : 'pokedex_new';
  return {
    stage,
    payload: createRayquazaCaptureRevealPayload(),
  };
}

/** Scoped Shadow-DOM overrides so the real `HandheldConsole` rotates smoothly in 3D and fits 720p..4K trailers cleanly. */
export const REAL_CONSOLE_SHADOW_CSS = `
:host {
  display: block;
  width: 100%;
  height: 100%;
  font-family: var(--font-body);
  pointer-events: none;
}

.tcfx-real-stage {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  perspective: 1600px;
  perspective-origin: 50% 50%;
  pointer-events: none;
}

.tcfx-real-chassis {
  position: relative;
  transform-style: preserve-3d;
  transform-origin: 50% 50%;
  will-change: transform, opacity;
  pointer-events: none;
  filter:
    drop-shadow(0 28px 48px rgba(4, 6, 14, 0.78))
    drop-shadow(0 0 36px rgba(255, 216, 77, 0.28));
}

.tcfx-real-chassis .handheld-card-duo-stage,
.tcfx-real-chassis .handheld-slide-carrier,
.tcfx-real-chassis .console-column,
.tcfx-real-chassis .handheld-shell,
.tcfx-real-chassis button {
  pointer-events: none !important;
}

/* Hide floating "全屏" keychain charm & mobile fullscreen button during pure collector-edition trailer showcase */
.tcfx-real-chassis .shell-side-charm-anchor,
.tcfx-real-chassis .bezel-fs-btn,
.tcfx-real-chassis .shell-charm-btn,
.tcfx-real-chassis .shell-lanyard-wrap,
.tcfx-real-chassis .handheld-fullscreen-charm {
  display: none !important;
}

.tcfx-real-chassis .console-column {
  width: min(444px, 86vw) !important;
  max-width: min(444px, 86vw) !important;
  gap: 0 !important;
}

/* Disable inner drag parallax so the trailer's smooth 3D perspective spin owns the rotation */
.tcfx-real-chassis .handheld-shell.is-3d-chassis {
  transform: none !important;
  transition: none !important;
  cursor: default !important;
}

/* Fit the complete real HandheldConsole + full capture_result Pokédex card comfortably inside 720p..4K frames */
.tcfx-real-chassis .lcd-viewport {
  height: clamp(336px, 49dvh, 424px) !important;
}

.tcfx-real-chassis .controls-deck {
  padding: 12px 14px 4px !important;
}

.tcfx-real-chassis .lower-deck {
  margin-top: 10px !important;
}

.tcfx-real-chassis .lcd-mini-close {
  display: none !important;
}

.tcfx-real-chassis .cap-lcd-body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  background: linear-gradient(180deg, #1b2238 0%, #24304a 52%, #1d263d 100%);
}

.tcfx-real-chassis .cap-arena-viewport {
  flex: 1;
  min-height: 152px;
  height: auto !important;
}

/* Diagonal metallic sheen clipped cleanly to the handheld's silhouette */
.tcfx-real-sheen-clip {
  position: absolute;
  inset: 0;
  border-radius: 26px 26px 64px 26px;
  overflow: hidden;
  pointer-events: none;
  z-index: 40;
}

.tcfx-real-sheen {
  position: absolute;
  inset: -12% -34%;
  pointer-events: none;
  opacity: 0;
  mix-blend-mode: screen;
  background: linear-gradient(
    108deg,
    transparent 0%,
    rgba(255, 255, 255, 0) 34%,
    rgba(255, 253, 235, 0.72) 50%,
    rgba(255, 255, 255, 0) 66%,
    transparent 100%
  );
  will-change: transform, opacity;
}
`;

interface RealCaptureConsoleProps {
  frame: RealCaptureConsoleFrameInput;
  sessionKey: number;
}

function buildShowcaseSave(): GameSave {
  const base = createInitialSave();
  return {
    ...base,
    showShell: true,
    shellTheme: 'pikachu_yellow',
    prefs: {
      ...base.prefs,
      language: 'zh',
    },
  };
}

const RealCaptureConsoleApp: React.FC<RealCaptureConsoleProps> = ({ frame, sessionKey }) => {
  const save = useMemo<GameSave>(() => buildShowcaseSave(), []);
  const pet = useMemo<PetRecord>(() => createPet('pikachu', '皮卡丘'), []);
  const analogVecRef = useRef({ x: 0, y: 0 });

  const [payloadRef, setPayloadRef] = useState<CaptureRevealPayload>(() =>
    createRayquazaCaptureRevealPayload(),
  );

  // Sync LcdScreen's native `captureWhoStage` silhouette -> Pokédex pop with `frame.stage`:
  // - While `progress01 < 0.30` (and `stage === 'who_is_it'`), refresh payload identity every
  //   600ms so LcdScreen holds its authentic `"我是谁？！"` silhouette while spinning in 3D.
  // - Once `progress01 >= 0.30`, stop refreshing so LcdScreen's built-in 950ms reveal timer
  //   fires right around `progress01 ≈ 0.52–0.58`, popping straight into `NEW 图鉴收录 · #384 裂空座`!
  const holdWhoSilhouette = frame.active && frame.stage === 'who_is_it' && frame.progress01 < 0.3;
  useEffect(() => {
    if (!holdWhoSilhouette) return undefined;
    setPayloadRef(createRayquazaCaptureRevealPayload());
    const id = window.setInterval(() => {
      setPayloadRef(createRayquazaCaptureRevealPayload());
    }, 600);
    return () => window.clearInterval(id);
  }, [holdWhoSilhouette, sessionKey]);

  const noop = () => {};
  const inertHandlers = useMemo(
    () =>
      Object.fromEntries(
        [
          'onNavigateMode',
          'onHomeIconClick',
          'onDpad',
          'onButtonA',
          'onButtonB',
          'onSelectButton',
          'onStartButton',
          'onPatPet',
          'onCleanPoop',
          'onHealPet',
          'onHealParty',
          'onReleaseBallToRoom',
          'onStartBattle',
          'onFinishBattle',
          'onFinishSurvivors',
          'onSpendCoinsInRun',
          'onCaptureBoss',
          'onSelectFood',
          'onBuyFood',
          'onStartGame',
          'onFinishGame',
          'onBuyAccessory',
          'onEquipAccessory',
          'onBuyPokeball',
          'onAssignPetRoom',
          'onPullGacha',
          'onPullGachaTen',
          'onReleasePet',
          'onSwitchPet',
          'onUpdateSettings',
          'onResetSave',
          'onExitMode',
          'onCloseHandheldTo3D',
        ].map((key) => [key, noop]),
      ) as unknown as React.ComponentProps<typeof HandheldConsole>,
    [],
  );

  if (!frame.active) return null;

  const sheenX = -140 + frame.sheenProgress01 * 320;
  const sheenPeak = frame.progress01 >= 0.96 ? 0.52 : 0.78;
  const sheenAlpha =
    frame.sheenProgress01 > 0 && frame.sheenProgress01 < 1
      ? Math.sin(frame.sheenProgress01 * Math.PI) * sheenPeak
      : 0;

  return (
    <div className="tcfx-real-stage" data-capture-stage={frame.stage}>
      <div
        className="tcfx-real-chassis trailer-console-card"
        style={{
          transform: frame.transformCss,
          opacity: frame.opacity,
        }}
      >
        <HandheldConsole
          key={sessionKey}
          {...inertHandlers}
          save={save}
          pet={pet}
          mode="capture_result"
          battleIsTrainer={false}
          actionAnim="idle"
          patSeq={0}
          activeFood={null}
          speech={null}
          effects={[]}
          bezelIndex={0}
          menuCursor={0}
          controlSignal={{ seq: 0, dir: null }}
          analogVecRef={analogVecRef}
          captureReveal={payloadRef}
        />
        <div className="tcfx-real-sheen-clip" aria-hidden="true">
          <div
            className="tcfx-real-sheen"
            style={{
              opacity: sheenAlpha,
              transform: `translateX(${sheenX.toFixed(1)}%) skewX(-24deg)`,
            }}
          />
        </div>
      </div>
    </div>
  );
};

/**
 * Mounts the REAL original `HandheldConsole` (`mode="capture_result"` for `#384 裂空座`)
 * inside an isolated Shadow DOM host so `src/index.css` renders 1:1 identically to the main game
 * with zero CSS side effects on `tools/world-demo`.
 */
export function mountTrailerRealCaptureConsole(container: HTMLElement): RealCaptureConsoleHandle {
  const host = document.createElement('div');
  host.className = 'tcfx-real-console-host';
  host.style.cssText =
    'position:relative;z-index:2;width:100%;height:100%;pointer-events:none;display:block;';
  container.appendChild(host);

  const shadow = host.attachShadow({ mode: 'open' });
  const styleEl = document.createElement('style');
  styleEl.textContent = `${gameStyles}\n${REAL_CONSOLE_SHADOW_CSS}`;
  shadow.appendChild(styleEl);

  const mountEl = document.createElement('div');
  mountEl.style.cssText = 'width:100%;height:100%;pointer-events:none;';
  shadow.appendChild(mountEl);

  let reactRoot: Root | null = createRoot(mountEl);
  let sessionKey = 1;
  let lastStage: RealCaptureRevealStage | null = null;
  let lastActive = false;
  let disposed = false;

  const renderState = (frame: RealCaptureConsoleFrameInput) => {
    if (disposed || !reactRoot) return;
    if (frame.active && !lastActive) {
      sessionKey += 1;
    }
    lastActive = frame.active;
    lastStage = frame.stage;
    reactRoot.render(
      <RealCaptureConsoleApp frame={frame} sessionKey={sessionKey} />,
    );
  };

  // Track whether `holdWhoSilhouette` (`progress01 < 0.30`) toggled too so React stops the timer cleanly
  let lastHoldWho = false;
  const update = (frame: RealCaptureConsoleFrameInput) => {
    if (disposed) return;
    const holdWho = frame.active && frame.stage === 'who_is_it' && frame.progress01 < 0.3;
    if (frame.active !== lastActive || frame.stage !== lastStage || holdWho !== lastHoldWho) {
      lastHoldWho = holdWho;
      renderState(frame);
      return;
    }
    if (!frame.active) return;

    const chassisEl = shadow.querySelector('.tcfx-real-chassis') as HTMLElement | null;
    if (chassisEl) {
      chassisEl.style.transform = frame.transformCss;
      chassisEl.style.opacity = frame.opacity.toFixed(3);
    } else {
      renderState(frame);
      return;
    }
    const sheenEl = shadow.querySelector('.tcfx-real-sheen') as HTMLElement | null;
    if (sheenEl) {
      const sheenX = -140 + frame.sheenProgress01 * 320;
      const sheenPeak = frame.progress01 >= 0.96 ? 0.52 : 0.78;
      const sheenAlpha =
        frame.sheenProgress01 > 0 && frame.sheenProgress01 < 1
          ? Math.sin(frame.sheenProgress01 * Math.PI) * sheenPeak
          : 0;
      sheenEl.style.opacity = sheenAlpha.toFixed(3);
      sheenEl.style.transform = `translateX(${sheenX.toFixed(1)}%) skewX(-24deg)`;
    }
  };

  const reset = () => {
    if (disposed) return;
    if (lastActive) {
      renderState({
        active: false,
        progress01: 0,
        stage: 'who_is_it',
        transformCss: 'scale(0.14)',
        opacity: 0,
        sheenProgress01: 0,
      });
    }
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    if (reactRoot) {
      reactRoot.unmount();
      reactRoot = null;
    }
    if (host.parentNode) {
      host.parentNode.removeChild(host);
    }
  };

  return {
    host,
    update,
    reset,
    dispose,
  };
}
