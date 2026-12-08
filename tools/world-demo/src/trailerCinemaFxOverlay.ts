import {
  createRayquazaCaptureRevealPayload,
  mountTrailerRealCaptureConsole,
  REAL_CAPTURE_STAGE_SPLIT_PROGRESS,
  resolveRayquazaCaptureRevealState,
  type RealCaptureConsoleHandle,
  type RealCaptureRevealStage,
} from './trailerRealCaptureConsole';

export {
  createRayquazaCaptureRevealPayload,
  REAL_CAPTURE_STAGE_SPLIT_PROGRESS,
  resolveRayquazaCaptureRevealState,
  type RealCaptureRevealStage,
};

/**
 * Full-Screen Anime Ultimate Skill Cut-In, Pokéball Capture FX, Film-Grade Floating
 * Subtitles, and 3D Rotating Real Original POKé POCKET Handheld Console (`capture_result`)
 * Reveal Overlay.
 *
 * Dual-path parity:
 * 1. Live DOM mounts the ACTUAL original `src/components/HandheldConsole.tsx` in
 *    `mode="capture_result"` (`#384 裂空座`: `'who_is_it'` silhouette -> `'pokedex_new'`
 *    Pokédex registration) inside an isolated Shadow DOM host (`trailerRealCaptureConsole.tsx`)
 *    spinning & zooming in genuine CSS 3D (`perspective: 1600px`) over a darkened studio backdrop.
 * 2. Lightweight Canvas2D parity renderer (`drawCinemaOverlay2D`) for offline 60fps WebM
 *    export matching the real `capture_result` screen (`我是谁？！` -> `NEW 图鉴收录 · #384 裂空座`).
 */

export type CinemaSkillThemeId =
  | 'dragon'
  | 'fire'
  | 'solar'
  | 'electric'
  | 'protect'
  | 'generic';

export type CinemaSvgMotifKind =
  | 'meteor_slash'
  | 'flame_scorch'
  | 'solar_prism'
  | 'lightning_crack'
  | 'hex_shield'
  | 'epic_burst';

export interface CinemaSkillThemeSpec {
  id: CinemaSkillThemeId;
  primaryHex: string;
  secondaryHex: string;
  glowHex: string;
  strokeHex: string;
  watermarkColor: string;
  ribbonTopHex: string;
  ribbonBotHex: string;
  badgeBgHex: string;
  badgeTextHex: string;
  svgMotif: CinemaSvgMotifKind;
}

export interface CinemaSkillCutInState {
  eyebrow: string;
  skillZh: string;
  skillEn: string;
  accentHex?: string;
  theme?: CinemaSkillThemeId;
  skillId?: string;
  /** Overall visibility envelope 0..1 */
  alpha: number;
  /** Normalized beat progress 0..1 driving scale-slam, sweep, and tremor */
  progress01: number;
  /** Optional caster display label (e.g. 'PIKACHU', 'CHARIZARD', 'RAYQUAZA') */
  casterLabel?: string;
  /** Extra cinema letterbox squeeze intensity 0..1 (defaults to 1 when active) */
  letterboxBoost?: number;
}

export type CaptureBannerPhase = 'none' | 'throw' | 'wobble' | 'gotcha';

export interface CinemaCaptureBannerState {
  phase: CaptureBannerPhase;
  progress01: number;
  title: string;
  subtitle: string;
}

export interface CinemaConsoleRevealState {
  progress01: number;
  title: string;
  subtitle: string;
  /** Optional playback clock (seconds) driving the settled 3D breathing product-hero hover & sheen glide */
  elapsedSec?: number;
}

export interface CinemaOverlay2DState {
  visible: boolean;
  subtitle: string | null;
  skillCutIn: CinemaSkillCutInState | null;
  captureBanner: CinemaCaptureBannerState;
  consoleReveal: CinemaConsoleRevealState;
}

export interface ConsoleLcdMirrorOptions {
  /** Elapsed clock seconds for subtle blinking retro `▶ PRESS START` prompt & sparkle pulse */
  elapsedSec?: number;
  /** Optional override for the top mini HUD badge (defaults to `'Lv.70 裂空座 · GOTCHA ★'`) */
  badgeText?: string;
}

export interface CinemaOverlay2DOptions extends ConsoleLcdMirrorOptions {
  /** Live 3D WebGL canvas to center-crop & mirror inside the rotating handheld console LCD */
  sourceCanvas?: HTMLCanvasElement | null;
  /** Optional safe-bottom Y override (pixels) when rendering film-grade floating subtitles */
  subtitleBottomY?: number;
}

export interface LcdCropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export interface SkillCutInTransform {
  alpha: number;
  progress01: number;
  slamScale: number;
  tremorX: number;
  tremorY: number;
  watermarkShiftX: number;
  watermarkOpacity: number;
  ribbonScaleY: number;
  burstScale: number;
  letterboxPct: number;
  titleTransformCss: string;
}

export interface ConsoleRevealTransform {
  progress01: number;
  eased01: number;
  scale: number;
  rotateYDeg: number;
  rotateXDeg: number;
  rotateZDeg: number;
  hoverTranslateY: number;
  opacity: number;
  backdropOpacity: number;
  sheenProgress01: number;
  titleOpacity: number;
  titleTranslateY: number;
  captureStage: RealCaptureRevealStage;
  transformCss: string;
}

export interface TrailerCinemaFxOverlayHandle {
  readonly root: HTMLDivElement | null;
  readonly lcdCanvas: HTMLCanvasElement | null;
  setVisible: (visible: boolean) => void;
  /** Pure film-grade floating subtitle (pass null/empty to hide; auto-hidden during console reveal) */
  setSubtitle: (text: string | null) => void;
  setSkillCutIn: (state: CinemaSkillCutInState | null) => void;
  setCaptureBanner: (
    phase: CaptureBannerPhase,
    progress01: number,
    opts?: { title?: string; subtitle?: string },
  ) => void;
  setConsoleReveal: (
    progress01: number,
    opts?: { title?: string; subtitle?: string; elapsedSec?: number },
  ) => void;
  /**
   * Mirrors the live 3D WebGL canvas cleanly into the rotating handheld's 4:3 pixel LCD screen
   * with center-crop sharpness (`imageSmoothingEnabled = false`), mini POKé POCKET HUD, scanlines,
   * and glass sheen. Falls back to a sunlit pixel-meadow + Pokéball screen if `sourceCanvas` is null.
   */
  mirrorConsoleLcdFromCanvas: (
    sourceCanvas: HTMLCanvasElement | null,
    opts?: ConsoleLcdMirrorOptions,
  ) => void;
  getState: () => CinemaOverlay2DState;
  clearAll: () => void;
  reset: () => void;
  dispose: () => void;
}

const DEFAULT_CAPTURE_TITLE = 'GOTCHA! · 裂空座已收服';
const DEFAULT_CAPTURE_SUBTITLE = 'RAYQUAZA WAS CAUGHT!';
const DEFAULT_CONSOLE_TITLE = 'POKé POCKET';
const DEFAULT_CONSOLE_SUBTITLE = '掌上像素宝可梦';
const DEFAULT_LCD_BADGE_TEXT = 'Lv.70 裂空座 · GOTCHA ★';

/** Authentic POKé POCKET Pikachu-Gold physical shell palette (matching `src/data/catalog/itemsAndThemes.ts`). */
export const HANDHELD_REVEAL_PALETTE = {
  shellHi: '#fff199',
  shellBody: '#ffd84d',
  shellShadow: '#d99e16',
  shellEdge: '#9e6e08',
  ink: '#161420',
  bezelTop: '#343642',
  bezelBot: '#21242d',
  dpad: '#2d303b',
  accentBtn: '#e63946',
  ledCore: '#ff8a95',
  ledMid: '#e61e2a',
  rainbow: ['#ff4757', '#a29bfe', '#2ed573', '#ffa502', '#1e90ff'] as const,
};

/** Exact normalized LCD glass aperture geometry inside the 420×660 console coordinate space. */
export const HANDHELD_CONSOLE_VIEWBOX = {
  width: 420,
  height: 660,
  /** Recessed 4:3 LCD screen aperture rectangle (`left: 15.7143%, top: 8.1818%, width: 72.381%, height: 33.6364%`) */
  lcdX: 66,
  lcdY: 54,
  lcdW: 304,
  lcdH: 222,
  lcdRx: 10,
  /** Backing pixel resolution of the live mirrored handheld LCD canvas */
  lcdCanvasW: 424,
  lcdCanvasH: 310,
} as const;

export const CINEMA_SKILL_THEMES: Record<CinemaSkillThemeId, CinemaSkillThemeSpec> = {
  dragon: {
    id: 'dragon',
    primaryHex: '#ff3b6b',
    secondaryHex: '#9d4edd',
    glowHex: '#ff922b',
    strokeHex: '#12061c',
    watermarkColor: 'rgba(255, 72, 128, 0.22)',
    ribbonTopHex: 'rgba(24, 6, 36, 0.88)',
    ribbonBotHex: 'rgba(66, 12, 54, 0.82)',
    badgeBgHex: '#ff3b6b',
    badgeTextHex: '#fff9f2',
    svgMotif: 'meteor_slash',
  },
  fire: {
    id: 'fire',
    primaryHex: '#ff6b1a',
    secondaryHex: '#ffe066',
    glowHex: '#ff2a1f',
    strokeHex: '#1c0805',
    watermarkColor: 'rgba(255, 122, 34, 0.24)',
    ribbonTopHex: 'rgba(34, 10, 6, 0.88)',
    ribbonBotHex: 'rgba(84, 22, 10, 0.8)',
    badgeBgHex: '#ff6b1a',
    badgeTextHex: '#fffbe6',
    svgMotif: 'flame_scorch',
  },
  solar: {
    id: 'solar',
    primaryHex: '#38ef7d',
    secondaryHex: '#fff3a0',
    glowHex: '#a9ff68',
    strokeHex: '#071d12',
    watermarkColor: 'rgba(130, 255, 172, 0.24)',
    ribbonTopHex: 'rgba(8, 28, 18, 0.86)',
    ribbonBotHex: 'rgba(22, 58, 34, 0.78)',
    badgeBgHex: '#51cf66',
    badgeTextHex: '#071d12',
    svgMotif: 'solar_prism',
  },
  electric: {
    id: 'electric',
    primaryHex: '#ffe629',
    secondaryHex: '#38e8ff',
    glowHex: '#fff899',
    strokeHex: '#090c18',
    watermarkColor: 'rgba(255, 232, 64, 0.24)',
    ribbonTopHex: 'rgba(10, 14, 30, 0.9)',
    ribbonBotHex: 'rgba(20, 32, 62, 0.82)',
    badgeBgHex: '#ffe629',
    badgeTextHex: '#090c18',
    svgMotif: 'lightning_crack',
  },
  protect: {
    id: 'protect',
    primaryHex: '#2ed573',
    secondaryHex: '#96f2d7',
    glowHex: '#63e6be',
    strokeHex: '#061c16',
    watermarkColor: 'rgba(99, 230, 190, 0.24)',
    ribbonTopHex: 'rgba(8, 26, 22, 0.86)',
    ribbonBotHex: 'rgba(18, 56, 46, 0.78)',
    badgeBgHex: '#2ed573',
    badgeTextHex: '#061c16',
    svgMotif: 'hex_shield',
  },
  generic: {
    id: 'generic',
    primaryHex: '#ffe066',
    secondaryHex: '#ff922b',
    glowHex: '#ffd43b',
    strokeHex: '#100e18',
    watermarkColor: 'rgba(255, 224, 102, 0.2)',
    ribbonTopHex: 'rgba(14, 16, 28, 0.88)',
    ribbonBotHex: 'rgba(34, 36, 56, 0.8)',
    badgeBgHex: '#ffe066',
    badgeTextHex: '#100e18',
    svgMotif: 'epic_burst',
  },
};

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutCubic(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
}

function easeOutBack(t: number): number {
  const c1 = 1.55;
  const c3 = c1 + 1;
  const u = clamp01(t) - 1;
  return 1 + c3 * u * u * u + c1 * u * u;
}

function sanitizeHexColor(hex: string | undefined, fallback: string): string {
  if (!hex) return fallback;
  const trimmed = hex.trim();
  return /^#[0-9a-fA-F]{3,8}$/.test(trimmed) ? trimmed : fallback;
}

/**
 * Resolves the elemental visual theme for any ultimate skill cut-in or manual cast.
 */
export function resolveCinemaSkillTheme(opts: {
  theme?: string;
  skillId?: string;
  skillZh?: string;
  skillEn?: string;
  accentHex?: string;
}): CinemaSkillThemeSpec {
  const rawTheme = (opts.theme ?? '').toLowerCase().trim();
  if (
    rawTheme === 'dragon' ||
    rawTheme === 'fire' ||
    rawTheme === 'solar' ||
    rawTheme === 'electric' ||
    rawTheme === 'protect'
  ) {
    return CINEMA_SKILL_THEMES[rawTheme];
  }

  const hay = `${opts.skillId ?? ''} ${opts.skillEn ?? ''} ${opts.skillZh ?? ''}`.toLowerCase();
  if (/draco|meteor|ascent|dragon|outburst|流星|龙|画龙/.test(hay)) {
    return CINEMA_SKILL_THEMES.dragon;
  }
  if (/flare|blitz|flame|fire|eruption|magma|blast_burn|heat|闪焰|喷射|火焰|大字|炼狱/.test(hay)) {
    return CINEMA_SKILL_THEMES.fire;
  }
  if (/solar|frenzy_plant|leaf_storm|sunbeam|日光|阳光|日光束|草/.test(hay)) {
    return CINEMA_SKILL_THEMES.solar;
  }
  if (/thunder|volt|bolt|electric|shock|discharge|伏特|雷|电/.test(hay)) {
    return CINEMA_SKILL_THEMES.electric;
  }
  if (/protect|shield|barrier|reflect|light_screen|safeguard|守住|保护|光墙|屏障/.test(hay)) {
    return CINEMA_SKILL_THEMES.protect;
  }

  const base = CINEMA_SKILL_THEMES.generic;
  const customAccent = sanitizeHexColor(opts.accentHex, base.primaryHex);
  if (customAccent === base.primaryHex) return base;
  return {
    ...base,
    primaryHex: customAccent,
    glowHex: customAccent,
    badgeBgHex: customAccent,
  };
}

/**
 * Computes a crisp centered hero crop rectangle (`aspect-cover` + optional focal zoom)
 * from a live 3D WebGL viewport into the handheld's 4:3 LCD canvas so the victorious
 * squad and captured Pokéball fill the LCD screen cleanly without distortion or blank margins.
 */
export function computeLcdCenterCropRect(
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  zoomFactor = 1.08,
): LcdCropRect {
  const safeSrcW = Math.max(1, srcW);
  const safeSrcH = Math.max(1, srcH);
  const safeDstW = Math.max(1, dstW);
  const safeDstH = Math.max(1, dstH);
  const zoom = Math.max(1, Math.min(2.2, zoomFactor));

  const srcAspect = safeSrcW / safeSrcH;
  const dstAspect = safeDstW / safeDstH;

  let baseSw: number;
  let baseSh: number;
  if (srcAspect > dstAspect) {
    // Wider source (e.g. 16:9 -> 4:3 LCD): crop sides cleanly around center subject
    baseSh = safeSrcH;
    baseSw = safeSrcH * dstAspect;
  } else {
    // Taller source: crop top/bottom cleanly around center subject
    baseSw = safeSrcW;
    baseSh = safeSrcW / dstAspect;
  }

  const sw = Math.max(1, baseSw / zoom);
  const sh = Math.max(1, baseSh / zoom);
  const sx = Math.max(0, (safeSrcW - sw) * 0.5);
  // Slight downward focal framing (+1.5% vertical center bias) frames grounded Pokémon & Pokéball crisply
  const sy = Math.max(0, Math.min(safeSrcH - sh, (safeSrcH - sh) * 0.52));
  return { sx, sy, sw, sh };
}

/**
 * Pure kinetic typography transform solver for the anime ultimate skill cut-in:
 * - Scale-slam entrance (`2.35 -> 0.96 -> 1.0` with snappy overshoot crunch)
 * - High-energy micro-tremor during peak impact
 * - Diagonal slanted heavy display orientation (`skewX(-12deg) rotate(-5deg)`)
 * - Full-viewport English watermark horizontal sweep
 * - Tightened cinema letterbox squeeze
 */
export function computeSkillCutInTransform(
  progress01: number,
  alpha: number,
  letterboxBoost = 1,
): SkillCutInTransform {
  const p = clamp01(progress01);
  const a = clamp01(alpha);

  let slamScale: number;
  if (p < 0.16) {
    const t = p / 0.16;
    const slamEase = 1 - Math.pow(1 - t, 3.4);
    slamScale = 2.35 + (0.96 - 2.35) * slamEase;
  } else if (p < 0.28) {
    const t = (p - 0.16) / 0.12;
    slamScale = 0.96 + (1.0 - 0.96) * easeOutBack(t);
  } else if (p < 0.86) {
    const holdT = (p - 0.28) / 0.58;
    slamScale = 1.0 + holdT * 0.045;
  } else {
    const outT = (p - 0.86) / 0.14;
    slamScale = 1.045 + easeOutCubic(outT) * 0.14;
  }

  const tremorEnv =
    p < 0.1
      ? p / 0.1
      : p < 0.58
        ? 1 - (p - 0.1) / 0.48
        : 0.12 * (1 - (p - 0.58) / 0.42);
  const tremorAmp = Math.max(0, tremorEnv) * 4.8 * a;
  const tremorX = Math.sin(p * 118.0) * tremorAmp;
  const tremorY = Math.cos(p * 149.0 + 1.1) * tremorAmp * 0.78;

  const watermarkShiftX = (1 - easeOutCubic(Math.min(1, p * 1.15))) * 14 - p * 4.5;
  const watermarkOpacity = a * (0.65 + 0.35 * Math.sin(Math.min(1, p / 0.3) * Math.PI * 0.5));

  const ribbonScaleY = p < 0.14 ? 0.12 + easeOutCubic(p / 0.14) * 0.88 : 1.0;
  const burstScale = 0.86 + easeOutCubic(Math.min(1, p / 0.26)) * 0.18 + p * 0.05;
  const letterboxPct = 12.2 * clamp01(letterboxBoost) * easeOutCubic(Math.min(1, a * 1.35));

  const titleTransformCss = `translate3d(${tremorX.toFixed(2)}px, ${tremorY.toFixed(2)}px, 0) skewX(-12deg) rotate(-5deg) scale(${slamScale.toFixed(4)})`;

  return {
    alpha: a,
    progress01: p,
    slamScale,
    tremorX,
    tremorY,
    watermarkShiftX,
    watermarkOpacity,
    ribbonScaleY,
    burstScale,
    letterboxPct,
    titleTransformCss,
  };
}

/**
 * Pure 3D perspective reveal solver for the real original POKé POCKET Handheld Console:
 * Animates smoothly from:
 *   progress01 = 0 -> scale(0.14) rotateY(-210deg) rotateX(22deg) rotateZ(-14deg) opacity(0)
 * to:
 *   progress01 = 1 -> scale(1.00) rotateY(0deg) rotateX(0deg) rotateZ(0deg) opacity(1)
 * plus a deep studio backdrop fade (`backdropOpacity`), metallic sheen sweep, floating title lockup,
 * two-stage real `capture_result` progression (`'who_is_it'` -> `'pokedex_new'` at `0.52`), and —
 * once settled into hero view (`progress01 >= 0.85` with finite `elapsedSec`) — a subtle Nintendo
 * commercial 3D breathing product-hero hover (`rotateY ±3.2deg`, `rotateX ±1.5deg`, `translateY ±4px`)
 * with a soft periodic metallic specular sheen glide across the yellow handheld chassis.
 */
export function computeConsoleRevealTransform(
  progress01: number,
  elapsedSec?: number,
): ConsoleRevealTransform {
  const p = clamp01(progress01);
  const eased01 = p <= 0 ? 0 : p >= 1 ? 1 : 1 - Math.pow(1 - p, 3.2);

  const scale = 0.14 + (1.0 - 0.14) * eased01;
  let rotateYDeg = -210 * (1 - eased01);
  let rotateXDeg = 22 * (1 - eased01);
  const rotateZDeg = -14 * (1 - eased01);
  let hoverTranslateY = 0;
  const opacity = p <= 0 ? 0 : p >= 1 ? 1 : easeOutCubic(Math.min(1, p / 0.24));

  // Deep atmospheric studio backdrop smoothly fades out raw outer battlefield & side actors
  const backdropOpacity = p <= 0 ? 0 : p >= 1 ? 1 : easeOutCubic(Math.min(1, p / 0.52));

  let sheenProgress01 = p <= 0.42 ? 0 : p >= 0.96 ? 1 : (p - 0.42) / 0.54;

  // Premium 3D breathing product-hero hover once settled (`progress01 >= 0.85`)
  const hasElapsed = typeof elapsedSec === 'number' && Number.isFinite(elapsedSec);
  if (hasElapsed && p >= 0.85) {
    const rawHover = clamp01((p - 0.85) / 0.11);
    const hoverWeight = rawHover * rawHover * (3 - 2 * rawHover);
    rotateYDeg += Math.sin(elapsedSec * 1.45) * 3.2 * hoverWeight;
    rotateXDeg += Math.cos(elapsedSec * 1.05 + 0.5) * 1.5 * hoverWeight;
    hoverTranslateY = Math.sin(elapsedSec * 1.85) * 4.0 * hoverWeight;

    // Periodic soft diagonal metallic specular sheen glide while settled in hero view
    if (p >= 0.96) {
      const cycle = ((elapsedSec % 2.6) + 2.6) % 2.6;
      sheenProgress01 = cycle < 1.55 ? cycle / 1.55 : 0;
    }
  }

  const titleOpacity = p <= 0.56 ? 0 : easeOutCubic((p - 0.56) / 0.34);
  const titleTranslateY = (1 - titleOpacity) * 22;
  const captureStage: RealCaptureRevealStage =
    p < REAL_CAPTURE_STAGE_SPLIT_PROGRESS ? 'who_is_it' : 'pokedex_new';

  const hoverPrefix =
    Math.abs(hoverTranslateY) > 0.005 ? `translate3d(0, ${hoverTranslateY.toFixed(2)}px, 0) ` : '';
  const transformCss =
    `${hoverPrefix}` +
    `scale(${scale.toFixed(4)}) ` +
    `rotateY(${rotateYDeg.toFixed(2)}deg) ` +
    `rotateX(${rotateXDeg.toFixed(2)}deg) ` +
    `rotateZ(${rotateZDeg.toFixed(2)}deg)`;

  return {
    progress01: p,
    eased01,
    scale,
    rotateYDeg,
    rotateXDeg,
    rotateZDeg,
    hoverTranslateY,
    opacity,
    backdropOpacity,
    sheenProgress01,
    titleOpacity,
    titleTranslateY,
    captureStage,
    transformCss,
  };
}

/**
 * Renders the crisp live mirrored 3D gameplay feed (or sunlit pixel-meadow + Pokéball
 * fallback when `sourceCanvas` is unavailable) + authentic mini POKé POCKET Game HUD
 * directly inside the handheld console's LCD screen.
 */
export function drawConsoleLcdFrame2D(
  ctx: CanvasRenderingContext2D,
  lcdW: number,
  lcdH: number,
  sourceCanvas: HTMLCanvasElement | null,
  opts?: ConsoleLcdMirrorOptions,
): void {
  if (lcdW <= 0 || lcdH <= 0) return;
  const elapsedSec = opts?.elapsedSec ?? 0;
  const badgeText = opts?.badgeText ?? DEFAULT_LCD_BADGE_TEXT;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  const hasLiveSource =
    Boolean(sourceCanvas) &&
    typeof sourceCanvas!.width === 'number' &&
    typeof sourceCanvas!.height === 'number' &&
    sourceCanvas!.width > 0 &&
    sourceCanvas!.height > 0;

  if (hasLiveSource && sourceCanvas) {
    const crop = computeLcdCenterCropRect(sourceCanvas.width, sourceCanvas.height, lcdW, lcdH, 1.08);
    ctx.drawImage(sourceCanvas, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, lcdW, lcdH);
  } else {
    // Crisp fallback sunlit pixel-meadow + glowing Pokéball scene so the handheld LCD is NEVER blank!
    const sky = ctx.createLinearGradient(0, 0, 0, lcdH * 0.62);
    sky.addColorStop(0, '#4dabf7');
    sky.addColorStop(0.55, '#a5d8ff');
    sky.addColorStop(1, '#fff3bf');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, lcdW, lcdH);

    // Golden sun halo
    const sunGrad = ctx.createRadialGradient(lcdW * 0.78, lcdH * 0.24, 4, lcdW * 0.78, lcdH * 0.24, lcdH * 0.32);
    sunGrad.addColorStop(0, 'rgba(255, 253, 232, 0.95)');
    sunGrad.addColorStop(0.4, 'rgba(255, 224, 102, 0.45)');
    sunGrad.addColorStop(1, 'rgba(255, 224, 102, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, lcdW, lcdH);

    // Rolling pixel-art emerald meadow hills
    ctx.fillStyle = '#37b24d';
    ctx.beginPath();
    ctx.moveTo(0, lcdH * 0.62);
    ctx.quadraticCurveTo(lcdW * 0.28, lcdH * 0.48, lcdW * 0.56, lcdH * 0.58);
    ctx.quadraticCurveTo(lcdW * 0.82, lcdH * 0.66, lcdW, lcdH * 0.54);
    ctx.lineTo(lcdW, lcdH);
    ctx.lineTo(0, lcdH);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#51cf66';
    ctx.fillRect(0, lcdH * 0.64, lcdW, lcdH * 0.36);

    // Subtle pixel grass tufts
    ctx.fillStyle = '#2b8a3e';
    for (let i = 0; i < 14; i++) {
      const gx = ((i * 73 + 18) % Math.max(1, Math.floor(lcdW - 24))) + 10;
      const gy = lcdH * 0.68 + ((i * 29) % Math.max(1, Math.floor(lcdH * 0.24)));
      ctx.fillRect(gx, gy, 8, 3);
      ctx.fillRect(gx + 2, gy - 3, 4, 3);
    }

    // Center hero gleaming Pokéball resting on the meadow
    const bx = lcdW * 0.5;
    const by = lcdH * 0.64;
    const br = Math.min(lcdW, lcdH) * 0.145;

    // Ground contact shadow + golden aura
    const aura = ctx.createRadialGradient(bx, by, br * 0.25, bx, by, br * 2.1);
    aura.addColorStop(0, 'rgba(255, 224, 102, 0.58)');
    aura.addColorStop(1, 'rgba(255, 224, 102, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(bx, by, br * 2.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(12, 34, 18, 0.35)';
    ctx.beginPath();
    ctx.arc(bx, by + br * 0.88, br * 0.85, 0, Math.PI * 2);
    ctx.fill();

    // Red top half
    ctx.fillStyle = '#e03131';
    ctx.beginPath();
    ctx.arc(bx, by, br, Math.PI, 0);
    ctx.closePath();
    ctx.fill();

    // White bottom half
    ctx.fillStyle = '#f8f9fa';
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI);
    ctx.closePath();
    ctx.fill();

    // Black equatorial band & center button
    ctx.fillStyle = '#161420';
    ctx.fillRect(bx - br, by - br * 0.13, br * 2, br * 0.26);
    ctx.strokeStyle = '#161420';
    ctx.lineWidth = Math.max(2, br * 0.12);
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#fff9db';
    ctx.beginPath();
    ctx.arc(bx, by, br * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffe066';
    ctx.beginPath();
    ctx.arc(bx, by, br * 0.14, 0, Math.PI * 2);
    ctx.fill();

    // Celebratory pixel stars above the Pokéball
    const starCoords = [
      { x: bx - br * 1.45, y: by - br * 1.15, r: br * 0.26 },
      { x: bx, y: by - br * 1.55, r: br * 0.32 },
      { x: bx + br * 1.45, y: by - br * 1.15, r: br * 0.26 },
    ];
    ctx.fillStyle = '#ffe066';
    for (const st of starCoords) {
      ctx.fillRect(st.x - st.r, st.y - st.r * 0.28, st.r * 2, st.r * 0.56);
      ctx.fillRect(st.x - st.r * 0.28, st.y - st.r, st.r * 0.56, st.r * 2);
    }
  }

  // Subtle retro backlit LCD horizontal scanlines
  ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
  const step = Math.max(3, Math.round(lcdH / 76));
  for (let y = 0; y < lcdH; y += step) {
    ctx.fillRect(0, y, lcdW, 1);
  }

  // Authentic Mini POKé POCKET Game HUD — Top Status Strip
  const topBarH = Math.max(20, Math.round(lcdH * 0.1));
  ctx.fillStyle = 'rgba(10, 14, 24, 0.72)';
  ctx.fillRect(0, 0, lcdW, topBarH);
  ctx.fillStyle = 'rgba(255, 224, 102, 0.65)';
  ctx.fillRect(0, topBarH - 1.5, lcdW, 1.5);

  // Tiny Pokéball capture pip inside HUD bar
  const pipR = Math.max(4, Math.round(topBarH * 0.24));
  const pipX = Math.round(topBarH * 0.52);
  const pipY = Math.round(topBarH * 0.5);
  ctx.fillStyle = '#ff4d4f';
  ctx.beginPath();
  ctx.arc(pipX, pipY, pipR, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(pipX, pipY, pipR, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = '#161420';
  ctx.fillRect(pipX - pipR, pipY - 0.8, pipR * 2, 1.6);

  const hudFontPx = Math.max(10, Math.round(topBarH * 0.48));
  ctx.font = `800 ${hudFontPx}px "Fusion Pixel", monospace`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe066';
  ctx.fillText(badgeText, pipX + pipR + 7, pipY + 0.5);

  // Mini signal / battery bars on top-right
  const barW = Math.max(3, Math.round(lcdW * 0.01));
  for (let i = 0; i < 3; i++) {
    const bh = Math.round(topBarH * (0.28 + i * 0.14));
    ctx.fillStyle = '#51cf66';
    ctx.fillRect(lcdW - 14 - (2 - i) * (barW + 2), topBarH - 4 - bh, barW, bh);
  }

  // Authentic Mini POKé POCKET Game HUD — Bottom Retro Prompt Bar
  const botBarH = Math.max(20, Math.round(lcdH * 0.105));
  const botGrad = ctx.createLinearGradient(0, lcdH - botBarH - 8, 0, lcdH);
  botGrad.addColorStop(0, 'rgba(8, 12, 22, 0)');
  botGrad.addColorStop(0.45, 'rgba(8, 12, 22, 0.7)');
  botGrad.addColorStop(1, 'rgba(8, 12, 22, 0.86)');
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, lcdH - botBarH - 8, lcdW, botBarH + 8);

  const blinkAlpha = 0.55 + 0.45 * Math.sin(elapsedSec * 5.2);
  const botFontPx = Math.max(9, Math.round(botBarH * 0.46));
  ctx.font = `800 ${botFontPx}px "Fusion Pixel", monospace`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = `rgba(255, 243, 191, ${blinkAlpha.toFixed(3)})`;
  ctx.fillText('▶ PRESS START', 10, lcdH - botBarH * 0.46);

  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.fillText('POKé POCKET', lcdW - 10, lcdH - botBarH * 0.46);

  // Subtle top-left diagonal acrylic glass lens reflection sheen
  const sheen = ctx.createLinearGradient(0, 0, lcdW * 0.75, lcdH * 0.75);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.18)');
  sheen.addColorStop(0.32, 'rgba(255, 255, 255, 0.04)');
  sheen.addColorStop(0.58, 'rgba(255, 255, 255, 0)');
  sheen.addColorStop(1, 'rgba(165, 243, 252, 0.06)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, lcdW, lcdH);

  // Crisp recessed bezel inner shadow lip
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.52)';
  ctx.lineWidth = 4;
  ctx.strokeRect(0, 0, lcdW, lcdH);

  ctx.restore();
}

/**
 * Draws pure film-grade floating subtitles (NO dark grey rectangle box — warm ivory white
 * cinema typography with crisp multi-layer soft dark shadow for instant readability!).
 */
export function drawFilmSubtitle2D(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  text: string,
  opts?: { bottomY?: number; alpha?: number },
): void {
  const clean = text.trim();
  if (!clean || width <= 0 || height <= 0) return;

  const alpha = clamp01(opts?.alpha ?? 1);
  if (alpha <= 0.01) return;

  const fontPx = Math.round(Math.max(16, Math.min(24, width * 0.019)));
  const subY = opts?.bottomY ?? Math.round(height * 0.855);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `600 ${fontPx}px "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Soft wide film shadow pass
  ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
  ctx.fillText(clean, width * 0.5, subY);

  // Crisp micro-halo + pure warm-ivory floating text (zero grey background box!)
  ctx.shadowColor = 'rgba(0, 0, 0, 0.96)';
  ctx.shadowBlur = 3;
  ctx.shadowOffsetY = 1;
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(clean, width * 0.5, subY);
  ctx.restore();
}

function buildRoundedRectSubpath(
  x: number,
  y: number,
  w: number,
  h: number,
  tl: number,
  tr: number,
  br: number,
  bl: number,
): string {
  return (
    `M ${x + tl} ${y} ` +
    `H ${x + w - tr} ` +
    `Q ${x + w} ${y} ${x + w} ${y + tr} ` +
    `V ${y + h - br} ` +
    `Q ${x + w} ${y + h} ${x + w - br} ${y + h} ` +
    `H ${x + bl} ` +
    `Q ${x} ${y + h} ${x} ${y + h - bl} ` +
    `V ${y + tl} ` +
    `Q ${x} ${y} ${x + tl} ${y} Z`
  );
}

/** Builds elemental SVG artwork for the full-screen ultimate cut-in overlay. */
export function buildElementalCutInSvgMarkup(theme: CinemaSkillThemeSpec): string {
  const { primaryHex, secondaryHex, glowHex, svgMotif } = theme;

  if (svgMotif === 'meteor_slash') {
    return `
      <defs>
        <linearGradient id="tcfx-dragon-slash" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${secondaryHex}" stop-opacity="0"/>
          <stop offset="35%" stop-color="${primaryHex}" stop-opacity="0.92"/>
          <stop offset="52%" stop-color="#ffffff" stop-opacity="1"/>
          <stop offset="72%" stop-color="${glowHex}" stop-opacity="0.88"/>
          <stop offset="100%" stop-color="${secondaryHex}" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <g class="tcfx-svg-motif-group">
        <polygon points="-80,190 1680,12 1680,104 -80,296" fill="url(#tcfx-dragon-slash)" opacity="0.46"/>
        <polygon points="-80,760 1680,550 1680,624 -80,842" fill="url(#tcfx-dragon-slash)" opacity="0.4"/>
        <path d="M-40 245 L1640 52" stroke="#ffffff" stroke-width="5" opacity="0.9"/>
        <path d="M-40 785 L1640 582" stroke="${primaryHex}" stroke-width="7" opacity="0.85"/>
        <polygon points="1220,74 1485,32 1350,152 1300,118" fill="${glowHex}" opacity="0.92"/>
        <polygon points="175,710 420,665 268,782 228,744" fill="${primaryHex}" opacity="0.9"/>
        <polygon points="1310,640 1560,575 1445,705" fill="${secondaryHex}" opacity="0.85"/>
        <circle cx="1360" cy="112" r="24" fill="#ffffff" opacity="0.82"/>
        <circle cx="242" cy="738" r="18" fill="${glowHex}" opacity="0.85"/>
      </g>
    `;
  }

  if (svgMotif === 'flame_scorch') {
    return `
      <defs>
        <linearGradient id="tcfx-fire-ribbon" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="${glowHex}" stop-opacity="0.92"/>
          <stop offset="48%" stop-color="${primaryHex}" stop-opacity="0.95"/>
          <stop offset="85%" stop-color="${secondaryHex}" stop-opacity="0.98"/>
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0.85"/>
        </linearGradient>
      </defs>
      <g class="tcfx-svg-motif-group">
        <path d="M-60,255 Q240,145 520,210 T1120,125 T1660,72 L1660,155 Q1220,192 860,248 T260,300 L-60,330 Z" fill="url(#tcfx-fire-ribbon)" opacity="0.48"/>
        <path d="M-60,795 Q280,675 610,735 T1180,625 T1660,545 L1660,645 Q1240,705 820,785 T190,855 L-60,880 Z" fill="url(#tcfx-fire-ribbon)" opacity="0.54"/>
        <polygon points="150,740 205,640 230,720 278,610 296,745" fill="${secondaryHex}" opacity="0.88"/>
        <polygon points="1280,195 1345,88 1372,174 1435,66 1455,205" fill="${secondaryHex}" opacity="0.86"/>
        <polygon points="1180,745 1222,688 1244,752" fill="${primaryHex}" opacity="0.9"/>
        <polygon points="365,162 404,114 422,170" fill="${glowHex}" opacity="0.85"/>
        <rect x="440" y="685" width="16" height="16" transform="rotate(45 448 693)" fill="${secondaryHex}" opacity="0.92"/>
        <rect x="1110" y="160" width="20" height="20" transform="rotate(45 1120 170)" fill="#ffffff" opacity="0.9"/>
        <rect x="940" y="720" width="14" height="14" transform="rotate(45 947 727)" fill="${primaryHex}" opacity="0.9"/>
      </g>
    `;
  }

  if (svgMotif === 'solar_prism') {
    return `
      <defs>
        <radialGradient id="tcfx-solar-flare" cx="82%" cy="22%" r="75%">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.95"/>
          <stop offset="22%" stop-color="${secondaryHex}" stop-opacity="0.68"/>
          <stop offset="52%" stop-color="${primaryHex}" stop-opacity="0.28"/>
          <stop offset="100%" stop-color="${primaryHex}" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <g class="tcfx-svg-motif-group">
        <rect x="0" y="0" width="1600" height="900" fill="url(#tcfx-solar-flare)" opacity="0.72"/>
        <polygon points="1310,195 -40,90 -40,210" fill="${secondaryHex}" opacity="0.34"/>
        <polygon points="1310,195 -40,470 -40,575" fill="${primaryHex}" opacity="0.32"/>
        <polygon points="1310,195 280,920 440,920" fill="${secondaryHex}" opacity="0.26"/>
        <polygon points="1310,195 920,920 1070,920" fill="${primaryHex}" opacity="0.22"/>
        <circle cx="1310" cy="195" r="84" fill="none" stroke="#ffffff" stroke-width="5" opacity="0.85"/>
        <circle cx="1310" cy="195" r="142" fill="none" stroke="${secondaryHex}" stroke-width="3" stroke-dasharray="22 14" opacity="0.75"/>
        <polygon points="1310,75 1332,172 1430,195 1332,218 1310,315 1288,218 1190,195 1288,172" fill="#ffffff" opacity="0.92"/>
        <polygon points="240,660 296,628 352,660 352,724 296,756 240,724" fill="none" stroke="${primaryHex}" stroke-width="5" opacity="0.68"/>
      </g>
    `;
  }

  if (svgMotif === 'lightning_crack') {
    return `
      <g class="tcfx-svg-motif-group">
        <polyline points="-40,185 210,148 165,222 465,126 420,206 765,108 712,188 1110,92 1068,162 1640,68" fill="none" stroke="${secondaryHex}" stroke-width="16" stroke-linejoin="miter" opacity="0.52"/>
        <polyline points="-40,185 210,148 165,222 465,126 420,206 765,108 712,188 1110,92 1068,162 1640,68" fill="none" stroke="${primaryHex}" stroke-width="8" stroke-linejoin="miter" opacity="0.95"/>
        <polyline points="-40,185 210,148 165,222 465,126 420,206 765,108 712,188 1110,92 1068,162 1640,68" fill="none" stroke="#ffffff" stroke-width="3.2" stroke-linejoin="miter"/>
        <polyline points="-40,790 270,712 225,778 585,682 548,748 965,642 924,712 1310,602 1272,666 1640,565" fill="none" stroke="${primaryHex}" stroke-width="15" stroke-linejoin="miter" opacity="0.48"/>
        <polyline points="-40,790 270,712 225,778 585,682 548,748 965,642 924,712 1310,602 1272,666 1640,565" fill="none" stroke="${secondaryHex}" stroke-width="7" stroke-linejoin="miter" opacity="0.95"/>
        <polyline points="-40,790 270,712 225,778 585,682 548,748 965,642 924,712 1310,602 1272,666 1640,565" fill="none" stroke="#ffffff" stroke-width="2.8" stroke-linejoin="miter"/>
        <g stroke="#ffffff" stroke-width="2.4" opacity="0.42">
          <line x1="0" y1="70" x2="290" y2="265"/><line x1="1600" y1="110" x2="1270" y2="285"/>
          <line x1="0" y1="840" x2="310" y2="635"/><line x1="1600" y1="815" x2="1265" y2="620"/>
          <line x1="220" y1="0" x2="430" y2="195"/><line x1="1380" y1="0" x2="1170" y2="205"/>
          <line x1="250" y1="900" x2="465" y2="695"/><line x1="1350" y1="900" x2="1135" y2="690"/>
        </g>
      </g>
    `;
  }

  if (svgMotif === 'hex_shield') {
    return `
      <g class="tcfx-svg-motif-group">
        <g fill="none" stroke="${primaryHex}" stroke-width="5" opacity="0.72">
          <polygon points="150,150 225,108 300,150 300,234 225,276 150,234"/>
          <polygon points="300,150 375,108 450,150 450,234 375,276 300,234"/>
          <polygon points="1160,640 1235,598 1310,640 1310,724 1235,766 1160,724"/>
          <polygon points="1310,640 1385,598 1460,640 1460,724 1385,766 1310,724"/>
          <polygon points="1235,514 1310,472 1385,514 1385,598 1310,640 1235,598"/>
        </g>
        <g fill="${secondaryHex}" opacity="0.22">
          <polygon points="150,150 225,108 300,150 300,234 225,276 150,234"/>
          <polygon points="1310,640 1385,598 1460,640 1460,724 1385,766 1310,724"/>
        </g>
        <path d="M120,450 A680,380 0 0,1 1480,450" fill="none" stroke="${secondaryHex}" stroke-width="4" stroke-dasharray="18 12" opacity="0.68"/>
        <path d="M160,450 A640,340 0 0,0 1440,450" fill="none" stroke="${primaryHex}" stroke-width="4" stroke-dasharray="18 12" opacity="0.68"/>
      </g>
    `;
  }

  return `
    <g class="tcfx-svg-motif-group">
      <polygon points="-60,220 1660,40 1660,115 -60,305" fill="${primaryHex}" opacity="0.34"/>
      <polygon points="-60,775 1660,595 1660,660 -60,845" fill="${secondaryHex}" opacity="0.3"/>
      <path d="M-40 262 L1640 76" stroke="#ffffff" stroke-width="4" opacity="0.82"/>
      <path d="M-40 806 L1640 622" stroke="${primaryHex}" stroke-width="5" opacity="0.82"/>
      <g stroke="#ffffff" stroke-width="2.2" opacity="0.36">
        <line x1="0" y1="80" x2="290" y2="270"/><line x1="1600" y1="90" x2="1280" y2="280"/>
        <line x1="0" y1="820" x2="290" y2="630"/><line x1="1600" y1="810" x2="1280" y2="620"/>
      </g>
    </g>
  `;
}

/**
 * Builds the authentic POKé POCKET Handheld Game Console SVG shell with a TRUE `evenodd`
 * transparent bezel aperture framing the recessed live mirrored LCD `<canvas>` right behind it!
 */
export function buildHandheldConsoleSvgMarkup(): string {
  const { width, height, lcdX, lcdY, lcdW, lcdH, lcdRx } = HANDHELD_CONSOLE_VIEWBOX;
  const pal = HANDHELD_REVEAL_PALETTE;

  const shellOuter = buildRoundedRectSubpath(14, 10, width - 28, height - 22, 28, 28, 70, 28);
  const lcdCutout = buildRoundedRectSubpath(lcdX, lcdY, lcdW, lcdH, lcdRx, lcdRx, lcdRx, lcdRx);
  const bezelOuter = buildRoundedRectSubpath(30, 32, width - 60, 294, 16, 16, 40, 16);

  const spkDots: string[] = [];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 6; col++) {
      const cx = col * 11;
      const cy = row * 11;
      spkDots.push(
        `<circle cx="${cx}" cy="${cy}" r="2.9" fill="rgba(22,20,32,0.52)"/>` +
          `<circle cx="${cx}" cy="${cy + 1.1}" r="1.4" fill="rgba(255,255,255,0.28)"/>`,
      );
    }
  }

  return `
    <svg class="tcfx-console-svg" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="tcfx-shell-grad" x1="12%" y1="4%" x2="88%" y2="96%">
          <stop offset="0%" stop-color="${pal.shellHi}"/>
          <stop offset="38%" stop-color="${pal.shellBody}"/>
          <stop offset="100%" stop-color="${pal.shellShadow}"/>
        </linearGradient>
        <linearGradient id="tcfx-bezel-grad" x1="10%" y1="0%" x2="90%" y2="100%">
          <stop offset="0%" stop-color="${pal.bezelTop}"/>
          <stop offset="100%" stop-color="${pal.bezelBot}"/>
        </linearGradient>
        <radialGradient id="tcfx-led-grad" cx="35%" cy="35%" r="65%">
          <stop offset="0%" stop-color="${pal.ledCore}"/>
          <stop offset="65%" stop-color="${pal.ledMid}"/>
          <stop offset="100%" stop-color="#8a0f18"/>
        </radialGradient>
        <radialGradient id="tcfx-ab-grad" cx="32%" cy="28%" r="68%">
          <stop offset="0%" stop-color="#ff9aa2"/>
          <stop offset="44%" stop-color="${pal.accentBtn}"/>
          <stop offset="100%" stop-color="#9e1b26"/>
        </radialGradient>
        <radialGradient id="tcfx-dpad-grad" cx="38%" cy="32%" r="68%">
          <stop offset="0%" stop-color="#4e5466"/>
          <stop offset="62%" stop-color="${pal.dpad}"/>
          <stop offset="100%" stop-color="#1a1c24"/>
        </radialGradient>
        <linearGradient id="tcfx-glass-glint" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="rgba(255,255,255,0.2)"/>
          <stop offset="28%" stop-color="rgba(255,255,255,0.03)"/>
          <stop offset="60%" stop-color="rgba(255,255,255,0)"/>
          <stop offset="100%" stop-color="rgba(165,243,252,0.08)"/>
        </linearGradient>
      </defs>

      <!-- Side hardware details: left volume wheel + right red power switch -->
      <rect x="6" y="138" width="9" height="48" rx="3" fill="#3b404d" stroke="${pal.ink}" stroke-width="2.2"/>
      <line x1="7" y1="148" x2="14" y2="148" stroke="#161420" stroke-width="2"/>
      <line x1="7" y1="158" x2="14" y2="158" stroke="#161420" stroke-width="2"/>
      <line x1="7" y1="168" x2="14" y2="168" stroke="#161420" stroke-width="2"/>
      <line x1="7" y1="178" x2="14" y2="178" stroke="#161420" stroke-width="2"/>

      <rect x="${width - 15}" y="78" width="9" height="34" rx="3" fill="#e63946" stroke="${pal.ink}" stroke-width="2.2"/>

      <!-- 3D Extruded Chassis Thickness Shadow Layer (evenodd keeps LCD window open) -->
      <path d="${shellOuter} ${lcdCutout}" fill-rule="evenodd" transform="translate(8, 10)" fill="${pal.shellEdge}" opacity="0.92"/>
      <path d="${shellOuter} ${lcdCutout}" fill-rule="evenodd" transform="translate(4, 5)" fill="${pal.shellShadow}"/>

      <!-- Main Molded POKé POCKET Plastic Chassis with Evenodd LCD Aperture -->
      <path d="${shellOuter} ${lcdCutout}" fill-rule="evenodd" fill="url(#tcfx-shell-grad)" stroke="${pal.ink}" stroke-width="3.2"/>
      <path d="M42,14 H374" stroke="rgba(255,255,255,0.72)" stroke-width="3" stroke-linecap="round"/>
      <path d="M18,40 V616" stroke="rgba(255,255,255,0.34)" stroke-width="2.5" stroke-linecap="round"/>

      <!-- Side tactile grip grooves -->
      <g opacity="0.34">
        <rect x="20" y="458" width="5" height="62" rx="2" fill="${pal.ink}"/>
        <rect x="${width - 25}" y="458" width="5" height="62" rx="2" fill="${pal.ink}"/>
      </g>

      <!-- Recessed Dark Charcoal Screen Bezel with Evenodd Glass Aperture -->
      <path d="${bezelOuter} ${lcdCutout}" fill-rule="evenodd" fill="url(#tcfx-bezel-grad)" stroke="rgba(10,10,18,0.86)" stroke-width="2.6"/>

      <!-- Acrylic glass glint & recessed lens rim over the live mirrored LCD canvas -->
      <rect x="${lcdX}" y="${lcdY}" width="${lcdW}" height="${lcdH}" rx="${lcdRx}" fill="url(#tcfx-glass-glint)" stroke="rgba(10,12,20,0.88)" stroke-width="3.5"/>
      <rect x="${lcdX + 2.5}" y="${lcdY + 2.5}" width="${lcdW - 5}" height="${lcdH - 5}" rx="${lcdRx - 2}" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="1.2"/>

      <!-- Left Bezel Power LED & Label -->
      <circle cx="48" cy="112" r="5.5" fill="url(#tcfx-led-grad)" class="tcfx-console-led"/>
      <circle cx="48" cy="112" r="10.5" fill="rgba(255,58,72,0.34)"/>
      <text x="48" y="130" text-anchor="middle" fill="rgba(255,255,255,0.68)" font-family="system-ui,sans-serif" font-size="7.5" font-weight="800" letter-spacing="0.5">POWER</text>

      <!-- Bezel Brand Footer: POKé POCKET + Rainbow COLOR + 掌上像素宝可梦 -->
      <text x="155" y="303" text-anchor="middle" fill="rgba(255,255,255,0.88)" font-family="system-ui,sans-serif" font-size="14" font-weight="900" font-style="italic" letter-spacing="1.1">POKé POCKET</text>
      <text x="255" y="303" text-anchor="middle" font-family="system-ui,sans-serif" font-size="14.5" font-weight="900" letter-spacing="1.2">
        <tspan fill="${pal.rainbow[0]}">C</tspan><tspan fill="${pal.rainbow[1]}">O</tspan><tspan fill="${pal.rainbow[2]}">L</tspan><tspan fill="${pal.rainbow[3]}">O</tspan><tspan fill="${pal.rainbow[4]}">R</tspan>
      </text>
      <text x="210" y="319" text-anchor="middle" fill="rgba(255,232,128,0.86)" font-family="'Fusion Pixel',monospace" font-size="9.5" font-weight="700" letter-spacing="1.6">掌上像素宝可梦</text>

      <!-- Embossed POCKET MONSTER Pill -->
      <rect x="136" y="340" width="148" height="20" rx="10" fill="rgba(0,0,0,0.08)" stroke="rgba(255,255,255,0.34)" stroke-width="1"/>
      <text x="210" y="354" text-anchor="middle" fill="rgba(22,20,32,0.38)" font-family="system-ui,sans-serif" font-size="10.5" font-weight="900" letter-spacing="1.8">POCKET MONSTER</text>

      <!-- Left Controls: Recessed Circular Well + Iconic 360° Omni D-Pad -->
      <circle cx="106" cy="454" r="64" fill="rgba(0,0,0,0.13)" stroke="rgba(255,255,255,0.32)" stroke-width="1.4"/>
      <circle cx="106" cy="454" r="54" fill="url(#tcfx-dpad-grad)" stroke="${pal.ink}" stroke-width="2.6"/>
      <rect x="92" y="410" width="28" height="88" rx="5" fill="rgba(255,255,255,0.08)" stroke="rgba(0,0,0,0.35)" stroke-width="1.2"/>
      <rect x="62" y="440" width="88" height="28" rx="5" fill="rgba(255,255,255,0.08)" stroke="rgba(0,0,0,0.35)" stroke-width="1.2"/>
      <circle cx="106" cy="454" r="19" fill="#272a36" stroke="rgba(255,255,255,0.22)" stroke-width="1.4"/>
      <circle cx="106" cy="454" r="9" fill="#181a22"/>
      <polygon points="106,416 101,425 111,425" fill="rgba(255,255,255,0.44)"/>
      <polygon points="106,492 101,483 111,483" fill="rgba(255,255,255,0.44)"/>
      <polygon points="68,454 77,449 77,459" fill="rgba(255,255,255,0.44)"/>
      <polygon points="144,454 135,449 135,459" fill="rgba(255,255,255,0.44)"/>

      <!-- Right Controls: Staggered Glossy Crimson B & A Buttons -->
      <g>
        <circle cx="272" cy="472" r="29" fill="rgba(0,0,0,0.16)" stroke="rgba(255,255,255,0.3)" stroke-width="1.2"/>
        <circle cx="272" cy="472" r="24" fill="url(#tcfx-ab-grad)" stroke="${pal.ink}" stroke-width="2.4"/>
        <ellipse cx="264" cy="462" rx="7" ry="4" transform="rotate(-25 264 462)" fill="rgba(255,255,255,0.42)"/>
        <text x="272" y="516" text-anchor="middle" fill="rgba(22,20,32,0.56)" font-family="system-ui,sans-serif" font-size="13" font-weight="900">B</text>

        <circle cx="344" cy="442" r="29" fill="rgba(0,0,0,0.16)" stroke="rgba(255,255,255,0.3)" stroke-width="1.2"/>
        <circle cx="344" cy="442" r="24" fill="url(#tcfx-ab-grad)" stroke="${pal.ink}" stroke-width="2.4"/>
        <ellipse cx="336" cy="432" rx="7" ry="4" transform="rotate(-25 336 432)" fill="rgba(255,255,255,0.42)"/>
        <text x="344" y="486" text-anchor="middle" fill="rgba(22,20,32,0.56)" font-family="system-ui,sans-serif" font-size="13" font-weight="900">A</text>
      </g>

      <!-- Lower Deck: Angled Rubber SELECT & START Pills -->
      <g transform="translate(158, 578) rotate(-22)">
        <rect x="-20" y="-6" width="40" height="12" rx="6" fill="#494d5c" stroke="${pal.ink}" stroke-width="2"/>
        <text x="0" y="19" text-anchor="middle" fill="rgba(22,20,32,0.48)" font-family="system-ui,sans-serif" font-size="8.5" font-weight="900" letter-spacing="0.8">SELECT</text>
      </g>
      <g transform="translate(222, 578) rotate(-22)">
        <rect x="-20" y="-6" width="40" height="12" rx="6" fill="#494d5c" stroke="${pal.ink}" stroke-width="2"/>
        <text x="0" y="19" text-anchor="middle" fill="rgba(22,20,32,0.48)" font-family="system-ui,sans-serif" font-size="8.5" font-weight="900" letter-spacing="0.8">START</text>
      </g>

      <!-- Lower-Right Perforated 6x4 Speaker Matrix -->
      <g transform="translate(306, 560) rotate(-18)">
        ${spkDots.join('')}
      </g>
    </svg>
  `;
}

/** Builds golden star-burst SVG sparks for the Pokéball GOTCHA capture moment. */
function buildCaptureStarsSvgMarkup(): string {
  const stars = [
    { x: 540, y: 240, s: 1.15, c: '#ffe066' },
    { x: 1060, y: 225, s: 1.05, c: '#fff3bf' },
    { x: 430, y: 420, s: 0.88, c: '#ffd43b' },
    { x: 1175, y: 410, s: 0.94, c: '#ffe066' },
    { x: 640, y: 165, s: 0.78, c: '#ffffff' },
    { x: 955, y: 175, s: 0.82, c: '#ffd43b' },
    { x: 585, y: 635, s: 0.85, c: '#ffe066' },
    { x: 1020, y: 625, s: 0.92, c: '#fff3bf' },
  ];
  const starNodes = stars
    .map(
      (st) =>
        `<g transform="translate(${st.x}, ${st.y}) scale(${st.s})">` +
        `<polygon points="0,-32 8,-9 32,0 8,9 0,32 -8,9 -32,0 -8,-9" fill="${st.c}" stroke="#161420" stroke-width="3"/>` +
        `<circle cx="0" cy="0" r="4.5" fill="#ffffff"/>` +
        `</g>`,
    )
    .join('');

  return `
    <g class="tcfx-capture-stars-g">
      <circle cx="800" cy="450" r="240" fill="none" stroke="rgba(255,224,102,0.58)" stroke-width="4" stroke-dasharray="18 14"/>
      <circle cx="800" cy="450" r="340" fill="none" stroke="rgba(255,243,191,0.34)" stroke-width="2.5" stroke-dasharray="10 18"/>
      ${starNodes}
    </g>
  `;
}

/**
 * Mounts the live DOM + CSS3D + SVG + Mirrored LCD Canvas Cinema VFX Overlay onto the 3D demo viewport.
 */
export function createTrailerCinemaFxOverlay(
  container: HTMLElement | null,
): TrailerCinemaFxOverlayHandle {
  const state: CinemaOverlay2DState = {
    visible: false,
    subtitle: null,
    skillCutIn: null,
    captureBanner: {
      phase: 'none',
      progress01: 0,
      title: DEFAULT_CAPTURE_TITLE,
      subtitle: DEFAULT_CAPTURE_SUBTITLE,
    },
    consoleReveal: {
      progress01: 0,
      title: DEFAULT_CONSOLE_TITLE,
      subtitle: DEFAULT_CONSOLE_SUBTITLE,
    },
  };

  let root: HTMLDivElement | null = null;
  let letterboxTopEl: HTMLDivElement | null = null;
  let letterboxBotEl: HTMLDivElement | null = null;
  let subtitleBannerEl: HTMLDivElement | null = null;

  // Skill cut-in DOM refs
  let cutInLayerEl: HTMLDivElement | null = null;
  let cutInSvgEl: SVGSVGElement | null = null;
  let cutInWatermarkEl: HTMLDivElement | null = null;
  let cutInRibbonEl: HTMLDivElement | null = null;
  let cutInTitleWrapEl: HTMLDivElement | null = null;
  let cutInEyebrowEl: HTMLSpanElement | null = null;
  let cutInTitleEl: HTMLDivElement | null = null;
  let cutInGhostEl: HTMLDivElement | null = null;
  let cutInSubEl: HTMLDivElement | null = null;
  let lastMotifKey = '';

  // Capture banner DOM refs
  let captureLayerEl: HTMLDivElement | null = null;
  let captureFlashEl: HTMLDivElement | null = null;
  let captureStarsSvgEl: SVGSVGElement | null = null;
  let captureBadgeEl: HTMLDivElement | null = null;
  let captureTitleEl: HTMLDivElement | null = null;
  let captureSubEl: HTMLDivElement | null = null;

  // Real Original HandheldConsole (`mode="capture_result"`) reveal DOM refs (lazily mounted!)
  let consoleLayerEl: HTMLDivElement | null = null;
  let consoleBackdropEl: HTMLDivElement | null = null;
  let consoleRealMountEl: HTMLDivElement | null = null;
  let realConsoleHandle: RealCaptureConsoleHandle | null = null;
  let consoleLockupEl: HTMLDivElement | null = null;
  let consoleLockupTitleEl: HTMLDivElement | null = null;
  let consoleLockupSubEl: HTMLDivElement | null = null;
  let revealHoverOriginMs: number | null = null;

  const canMountDom = Boolean(container && typeof document !== 'undefined');
  if (canMountDom && container) {
    root = document.createElement('div');
    root.className = 'trailer-cinema-fx-root';
    root.setAttribute('data-cinema-cutin', 'idle');
    root.setAttribute('data-cinema-theme', 'generic');
    root.setAttribute('data-capture-phase', 'none');
    root.setAttribute('data-console-reveal', 'idle');
    root.style.display = 'none';

    root.innerHTML = `
      <div class="tcfx-letterbox-bar is-top" aria-hidden="true"></div>
      <div class="tcfx-letterbox-bar is-bottom" aria-hidden="true"></div>

      <div class="trailer-subtitle-banner" aria-live="off"></div>

      <div class="tcfx-cutin-layer" aria-hidden="true">
        <svg class="tcfx-cutin-svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice"></svg>
        <div class="tcfx-cutin-watermark"></div>
        <div class="tcfx-cutin-ribbon"></div>
        <div class="tcfx-cutin-title-wrap">
          <span class="tcfx-cutin-eyebrow"></span>
          <div class="tcfx-cutin-title-stack">
            <div class="tcfx-cutin-title-ghost" aria-hidden="true"></div>
            <div class="tcfx-cutin-title"></div>
          </div>
          <div class="tcfx-cutin-sub"></div>
        </div>
      </div>

      <div class="tcfx-capture-layer" aria-hidden="true">
        <div class="tcfx-capture-flash"></div>
        <svg class="tcfx-capture-stars" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid meet">
          ${buildCaptureStarsSvgMarkup()}
        </svg>
        <div class="tcfx-capture-badge cap-cinema-subtitle">
          <div class="tcfx-capture-title">${DEFAULT_CAPTURE_TITLE}</div>
          <div class="tcfx-capture-sub">${DEFAULT_CAPTURE_SUBTITLE}</div>
        </div>
      </div>

      <div class="tcfx-console-layer" aria-hidden="true">
        <div class="trailer-console-backdrop"></div>
        <div class="tcfx-real-console-mount"></div>
        <div class="tcfx-console-lockup">
          <div class="tcfx-console-lockup-badge">3D PIXEL WORLD EDITION</div>
          <div class="tcfx-console-lockup-title">${DEFAULT_CONSOLE_TITLE}</div>
          <div class="tcfx-console-lockup-sub">${DEFAULT_CONSOLE_SUBTITLE}</div>
        </div>
      </div>
    `;

    letterboxTopEl = root.querySelector('.tcfx-letterbox-bar.is-top');
    letterboxBotEl = root.querySelector('.tcfx-letterbox-bar.is-bottom');
    subtitleBannerEl = root.querySelector('.trailer-subtitle-banner');

    cutInLayerEl = root.querySelector('.tcfx-cutin-layer');
    cutInSvgEl = root.querySelector('.tcfx-cutin-svg');
    cutInWatermarkEl = root.querySelector('.tcfx-cutin-watermark');
    cutInRibbonEl = root.querySelector('.tcfx-cutin-ribbon');
    cutInTitleWrapEl = root.querySelector('.tcfx-cutin-title-wrap');
    cutInEyebrowEl = root.querySelector('.tcfx-cutin-eyebrow');
    cutInTitleEl = root.querySelector('.tcfx-cutin-title');
    cutInGhostEl = root.querySelector('.tcfx-cutin-title-ghost');
    cutInSubEl = root.querySelector('.tcfx-cutin-sub');

    captureLayerEl = root.querySelector('.tcfx-capture-layer');
    captureFlashEl = root.querySelector('.tcfx-capture-flash');
    captureStarsSvgEl = root.querySelector('.tcfx-capture-stars');
    captureBadgeEl = root.querySelector('.tcfx-capture-badge');
    captureTitleEl = root.querySelector('.tcfx-capture-title');
    captureSubEl = root.querySelector('.tcfx-capture-sub');

    consoleLayerEl = root.querySelector('.tcfx-console-layer');
    consoleBackdropEl = root.querySelector('.trailer-console-backdrop');
    consoleRealMountEl = root.querySelector('.tcfx-real-console-mount');
    consoleLockupEl = root.querySelector('.tcfx-console-lockup');
    consoleLockupTitleEl = root.querySelector('.tcfx-console-lockup-title');
    consoleLockupSubEl = root.querySelector('.tcfx-console-lockup-sub');

    container.appendChild(root);
  }

  const syncSubtitleDom = () => {
    if (!subtitleBannerEl) return;
    const hideForConsole = state.consoleReveal.progress01 > 0.04;
    const show = Boolean(state.subtitle && state.subtitle.trim().length > 0 && !hideForConsole);
    if (!show) {
      subtitleBannerEl.style.display = 'none';
      subtitleBannerEl.style.opacity = '0';
      return;
    }
    if (subtitleBannerEl.textContent !== state.subtitle) {
      subtitleBannerEl.textContent = state.subtitle;
    }
    subtitleBannerEl.style.display = 'block';
    subtitleBannerEl.style.opacity = '1';
  };

  const syncRootVisibility = () => {
    if (!root) return;
    const hasActiveEffect =
      Boolean(state.subtitle && state.subtitle.trim().length > 0) ||
      Boolean(state.skillCutIn && state.skillCutIn.alpha > 0.01) ||
      state.captureBanner.phase !== 'none' ||
      state.consoleReveal.progress01 > 0.005;
    root.style.display = state.visible && hasActiveEffect ? 'block' : 'none';
  };

  const setVisible = (visible: boolean) => {
    state.visible = visible;
    syncRootVisibility();
  };

  const setSubtitle = (text: string | null) => {
    const clean = text && text.trim().length > 0 ? text.trim() : null;
    state.subtitle = clean;
    syncSubtitleDom();
    syncRootVisibility();
  };

  const setSkillCutIn = (next: CinemaSkillCutInState | null) => {
    if (!next || next.alpha <= 0.01) {
      state.skillCutIn = null;
      if (root) {
        root.setAttribute('data-cinema-cutin', 'idle');
      }
      if (cutInLayerEl) {
        cutInLayerEl.style.opacity = '0';
        cutInLayerEl.style.display = 'none';
      }
      if (letterboxTopEl) letterboxTopEl.style.height = '0%';
      if (letterboxBotEl) letterboxBotEl.style.height = '0%';
      syncRootVisibility();
      return;
    }

    const theme = resolveCinemaSkillTheme(next);
    state.skillCutIn = { ...next, theme: theme.id };
    const xform = computeSkillCutInTransform(next.progress01, next.alpha, next.letterboxBoost ?? 1);

    if (root) {
      root.setAttribute('data-cinema-cutin', 'active');
      root.setAttribute('data-cinema-theme', theme.id);
      root.style.setProperty('--tcfx-primary', theme.primaryHex);
      root.style.setProperty('--tcfx-secondary', theme.secondaryHex);
      root.style.setProperty('--tcfx-glow', theme.glowHex);
      root.style.setProperty('--tcfx-stroke', theme.strokeHex);
      root.style.setProperty('--tcfx-watermark', theme.watermarkColor);
      root.style.setProperty('--tcfx-ribbon-top', theme.ribbonTopHex);
      root.style.setProperty('--tcfx-ribbon-bot', theme.ribbonBotHex);
      root.style.setProperty('--tcfx-badge-bg', theme.badgeBgHex);
      root.style.setProperty('--tcfx-badge-text', theme.badgeTextHex);
    }

    if (letterboxTopEl) letterboxTopEl.style.height = `${xform.letterboxPct.toFixed(2)}%`;
    if (letterboxBotEl) letterboxBotEl.style.height = `${xform.letterboxPct.toFixed(2)}%`;

    if (cutInLayerEl) {
      cutInLayerEl.style.display = 'block';
      cutInLayerEl.style.opacity = xform.alpha.toFixed(3);
    }

    const motifKey = `${theme.id}:${theme.primaryHex}`;
    if (cutInSvgEl && motifKey !== lastMotifKey) {
      lastMotifKey = motifKey;
      cutInSvgEl.innerHTML = buildElementalCutInSvgMarkup(theme);
    }
    if (cutInSvgEl) {
      cutInSvgEl.style.transform = `scale(${xform.burstScale.toFixed(4)})`;
    }

    const cleanWatermark = next.skillEn.replace(/·.*$/, '').trim() || next.skillEn;
    if (cutInWatermarkEl) {
      if (cutInWatermarkEl.textContent !== cleanWatermark) {
        cutInWatermarkEl.textContent = cleanWatermark;
      }
      cutInWatermarkEl.style.opacity = xform.watermarkOpacity.toFixed(3);
      cutInWatermarkEl.style.transform = `translate3d(${xform.watermarkShiftX.toFixed(2)}%, -50%, 0) rotate(-6deg) skewX(-10deg)`;
    }

    if (cutInRibbonEl) {
      cutInRibbonEl.style.transform = `translateY(-50%) rotate(-5deg) scaleY(${xform.ribbonScaleY.toFixed(4)})`;
    }

    if (cutInEyebrowEl) {
      const eyeTxt = next.casterLabel ? `${next.casterLabel} · ${next.eyebrow}` : next.eyebrow;
      if (cutInEyebrowEl.textContent !== eyeTxt) cutInEyebrowEl.textContent = eyeTxt;
    }
    if (cutInTitleEl && cutInTitleEl.textContent !== next.skillZh) {
      cutInTitleEl.textContent = next.skillZh;
    }
    if (cutInGhostEl && cutInGhostEl.textContent !== next.skillZh) {
      cutInGhostEl.textContent = next.skillZh;
    }
    if (cutInSubEl && cutInSubEl.textContent !== next.skillEn) {
      cutInSubEl.textContent = next.skillEn;
    }
    if (cutInTitleWrapEl) {
      cutInTitleWrapEl.style.transform = xform.titleTransformCss;
    }

    syncRootVisibility();
  };

  const setCaptureBanner = (
    phase: CaptureBannerPhase,
    progress01: number,
    opts?: { title?: string; subtitle?: string },
  ) => {
    const p = clamp01(progress01);
    const title = opts?.title ?? DEFAULT_CAPTURE_TITLE;
    const subtitle = opts?.subtitle ?? DEFAULT_CAPTURE_SUBTITLE;

    state.captureBanner = { phase, progress01: p, title, subtitle };

    if (root) {
      root.setAttribute('data-capture-phase', phase);
    }

    if (!captureLayerEl) {
      syncRootVisibility();
      return;
    }

    if (phase === 'none') {
      captureLayerEl.style.display = 'none';
      captureLayerEl.style.opacity = '0';
      syncRootVisibility();
      return;
    }

    captureLayerEl.style.display = 'block';
    if (captureTitleEl && captureTitleEl.textContent !== title) {
      captureTitleEl.textContent = title;
    }
    if (captureSubEl && captureSubEl.textContent !== subtitle) {
      captureSubEl.textContent = subtitle;
    }

    if (phase === 'throw') {
      const pulse = Math.sin(p * Math.PI);
      captureLayerEl.style.opacity = (pulse * 0.55).toFixed(3);
      if (captureFlashEl) {
        captureFlashEl.style.opacity = (pulse * 0.28).toFixed(3);
      }
      if (captureStarsSvgEl) {
        captureStarsSvgEl.style.opacity = '0';
      }
      if (captureBadgeEl) {
        captureBadgeEl.style.opacity = '0';
      }
    } else if (phase === 'wobble') {
      const pulse = Math.pow(Math.sin(p * Math.PI), 2);
      captureLayerEl.style.opacity = (0.35 + pulse * 0.45).toFixed(3);
      if (captureFlashEl) {
        captureFlashEl.style.opacity = (pulse * 0.16).toFixed(3);
      }
      if (captureStarsSvgEl) {
        captureStarsSvgEl.style.opacity = (pulse * 0.35).toFixed(3);
        captureStarsSvgEl.style.transform = `scale(${(0.84 + pulse * 0.1).toFixed(3)})`;
      }
      if (captureBadgeEl) {
        captureBadgeEl.style.opacity = '0';
      }
    } else {
      const intro = easeOutBack(Math.min(1, p / 0.24));
      const fadeOut = p > 0.84 ? Math.max(0, 1 - (p - 0.84) / 0.16) : 1;
      const flashAlpha = p < 0.24 ? Math.pow(1 - p / 0.24, 1.8) * 0.78 : 0;
      const starScale = 0.62 + easeOutCubic(Math.min(1, p / 0.55)) * 0.52;
      const starRot = p * 14;

      captureLayerEl.style.opacity = fadeOut.toFixed(3);
      if (captureFlashEl) {
        captureFlashEl.style.opacity = flashAlpha.toFixed(3);
      }
      if (captureStarsSvgEl) {
        captureStarsSvgEl.style.opacity = (fadeOut * (0.95 - p * 0.28)).toFixed(3);
        captureStarsSvgEl.style.transform = `scale(${starScale.toFixed(3)}) rotate(${starRot.toFixed(2)}deg)`;
      }
      if (captureBadgeEl) {
        captureBadgeEl.style.opacity = (Math.min(1, p / 0.14) * fadeOut).toFixed(3);
        captureBadgeEl.style.transform = `translate3d(-50%, 0, 0) scale(${(0.72 + intro * 0.28).toFixed(3)})`;
      }
    }

    syncRootVisibility();
  };

  const mirrorConsoleLcdFromCanvas = (
    _sourceCanvas: HTMLCanvasElement | null,
    _opts?: ConsoleLcdMirrorOptions,
  ) => {
    // Kept for seamless API compatibility — the live DOM showcase now renders our REAL original
    // `HandheldConsole` component in `mode="capture_result"` (`#384 裂空座` Pokédex reveal)!
  };

  const setConsoleReveal = (
    progress01: number,
    opts?: { title?: string; subtitle?: string; elapsedSec?: number },
  ) => {
    const p = clamp01(progress01);
    const title = opts?.title ?? DEFAULT_CONSOLE_TITLE;
    const subtitle = opts?.subtitle ?? DEFAULT_CONSOLE_SUBTITLE;

    state.consoleReveal = {
      progress01: p,
      title,
      subtitle,
      ...(opts?.elapsedSec !== undefined ? { elapsedSec: opts.elapsedSec } : {}),
    };

    if (root) {
      root.setAttribute('data-console-reveal', p > 0.005 ? 'active' : 'idle');
    }

    syncSubtitleDom();

    if (!consoleLayerEl) {
      syncRootVisibility();
      return;
    }

    if (p <= 0.005) {
      revealHoverOriginMs = null;
      consoleLayerEl.style.display = 'none';
      consoleLayerEl.style.opacity = '0';
      if (consoleBackdropEl) consoleBackdropEl.style.opacity = '0';
      if (realConsoleHandle) realConsoleHandle.reset();
      syncRootVisibility();
      return;
    }

    // Lazily mount the REAL original `HandheldConsole` (`mode="capture_result"`) on first reveal in browser!
    if (!realConsoleHandle && consoleRealMountEl && typeof document !== 'undefined') {
      realConsoleHandle = mountTrailerRealCaptureConsole(consoleRealMountEl);
    }

    let hoverClockSec = opts?.elapsedSec;
    if (hoverClockSec === undefined && typeof performance !== 'undefined') {
      if (revealHoverOriginMs === null) revealHoverOriginMs = performance.now();
      hoverClockSec = (performance.now() - revealHoverOriginMs) * 0.001;
    }

    const xform = computeConsoleRevealTransform(p, hoverClockSec);
    consoleLayerEl.style.display = 'flex';
    consoleLayerEl.style.opacity = '1';

    if (consoleBackdropEl) {
      consoleBackdropEl.style.opacity = xform.backdropOpacity.toFixed(3);
    }
    if (realConsoleHandle) {
      realConsoleHandle.update({
        active: true,
        progress01: p,
        stage: xform.captureStage,
        transformCss: xform.transformCss,
        opacity: xform.opacity,
        sheenProgress01: xform.sheenProgress01,
        title,
        subtitle,
      });
    }
    if (consoleLockupTitleEl && consoleLockupTitleEl.textContent !== title) {
      consoleLockupTitleEl.textContent = title;
    }
    if (consoleLockupSubEl && consoleLockupSubEl.textContent !== subtitle) {
      consoleLockupSubEl.textContent = subtitle;
    }
    if (consoleLockupEl) {
      consoleLockupEl.style.opacity = xform.titleOpacity.toFixed(3);
      consoleLockupEl.style.transform = `translate3d(0, ${xform.titleTranslateY.toFixed(2)}px, 0)`;
    }

    syncRootVisibility();
  };

  const clearAll = () => {
    setSubtitle(null);
    setSkillCutIn(null);
    setCaptureBanner('none', 0);
    setConsoleReveal(0);
    if (realConsoleHandle) realConsoleHandle.reset();
  };

  const dispose = () => {
    clearAll();
    if (realConsoleHandle) {
      realConsoleHandle.dispose();
      realConsoleHandle = null;
    }
    if (root && root.parentNode) {
      root.parentNode.removeChild(root);
    }
    root = null;
    consoleRealMountEl = null;
  };

  return {
    get root() {
      return root;
    },
    get lcdCanvas() {
      return null;
    },
    setVisible,
    setSubtitle,
    setSkillCutIn,
    setCaptureBanner,
    setConsoleReveal,
    mirrorConsoleLcdFromCanvas,
    getState: () => ({
      visible: state.visible,
      subtitle: state.subtitle,
      skillCutIn: state.skillCutIn ? { ...state.skillCutIn } : null,
      captureBanner: { ...state.captureBanner },
      consoleReveal: { ...state.consoleReveal },
    }),
    clearAll,
    reset: clearAll,
    dispose,
  };
}

// ============================================================================
// Canvas2D Parity Renderer (for Offline 60fps WebM / MediaRecorder Export!)
// ============================================================================

function traceRoundedRect2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  tl: number,
  tr: number,
  br: number,
  bl: number,
  counterClockwise = false,
): void {
  if (!counterClockwise) {
    ctx.moveTo(x + tl, y);
    ctx.lineTo(x + w - tr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
    ctx.lineTo(x + w, y + h - br);
    ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
    ctx.lineTo(x + bl, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
    ctx.lineTo(x, y + tl);
    ctx.quadraticCurveTo(x, y, x + tl, y);
  } else {
    ctx.moveTo(x + tl, y);
    ctx.quadraticCurveTo(x, y, x, y + tl);
    ctx.lineTo(x, y + h - bl);
    ctx.quadraticCurveTo(x, y + h, x + bl, y + h);
    ctx.lineTo(x + w - br, y + h);
    ctx.quadraticCurveTo(x + w, y + h, x + w, y + h - br);
    ctx.lineTo(x + w, y + tr);
    ctx.quadraticCurveTo(x + w, y, x + w - tr, y);
    ctx.lineTo(x + tl, y);
  }
  ctx.closePath();
}

function drawSkillCutIn2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cutIn: CinemaSkillCutInState,
): void {
  const theme = resolveCinemaSkillTheme(cutIn);
  const xf = computeSkillCutInTransform(cutIn.progress01, cutIn.alpha, cutIn.letterboxBoost ?? 1);
  if (xf.alpha <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = xf.alpha;

  const barH = Math.round(h * (xf.letterboxPct / 100));
  if (barH > 0) {
    ctx.fillStyle = '#05060b';
    ctx.fillRect(0, 0, w, barH);
    ctx.fillRect(0, h - barH, w, barH);
    ctx.fillStyle = theme.primaryHex;
    ctx.fillRect(0, barH, w, 2.5);
    ctx.fillRect(0, h - barH - 2.5, w, 2.5);
  }

  ctx.save();
  ctx.translate(w * 0.5, h * 0.5);
  ctx.scale(xf.burstScale, xf.burstScale);
  ctx.translate(-w * 0.5, -h * 0.5);

  if (theme.svgMotif === 'lightning_crack') {
    const drawBolt = (yBase: number, stroke: string, lw: number) => {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(-20, yBase);
      for (let i = 1; i <= 9; i++) {
        const bx = (i / 9) * (w + 40) - 20;
        const by = yBase - i * (h * 0.014) + (i % 2 === 0 ? -h * 0.042 : h * 0.036);
        ctx.lineTo(bx, by);
      }
      ctx.stroke();
    };
    drawBolt(h * 0.22, theme.secondaryHex, 10);
    drawBolt(h * 0.22, theme.primaryHex, 5);
    drawBolt(h * 0.22, '#ffffff', 2);
    drawBolt(h * 0.86, theme.primaryHex, 9);
    drawBolt(h * 0.86, theme.secondaryHex, 4);
    drawBolt(h * 0.86, '#ffffff', 1.8);
  } else if (theme.svgMotif === 'solar_prism') {
    const fx = w * 0.82;
    const fy = h * 0.22;
    const grad = ctx.createRadialGradient(fx, fy, 8, fx, fy, Math.hypot(w, h) * 0.65);
    grad.addColorStop(0, 'rgba(255,255,255,0.85)');
    grad.addColorStop(0.25, 'rgba(255,243,160,0.42)');
    grad.addColorStop(0.6, 'rgba(56,239,125,0.16)');
    grad.addColorStop(1, 'rgba(56,239,125,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  } else if (theme.svgMotif === 'hex_shield') {
    ctx.strokeStyle = theme.primaryHex;
    ctx.lineWidth = 3.5;
    const drawHex = (cx: number, cy: number, r: number) => {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    };
    drawHex(w * 0.14, h * 0.23, h * 0.085);
    drawHex(w * 0.23, h * 0.23, h * 0.085);
    drawHex(w * 0.84, h * 0.76, h * 0.085);
    drawHex(w * 0.75, h * 0.76, h * 0.085);
  } else {
    ctx.fillStyle = theme.primaryHex;
    ctx.globalAlpha = xf.alpha * 0.32;
    ctx.beginPath();
    ctx.moveTo(-40, h * 0.24);
    ctx.lineTo(w + 40, h * 0.05);
    ctx.lineTo(w + 40, h * 0.13);
    ctx.lineTo(-40, h * 0.34);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = theme.secondaryHex;
    ctx.beginPath();
    ctx.moveTo(-40, h * 0.84);
    ctx.lineTo(w + 40, h * 0.65);
    ctx.lineTo(w + 40, h * 0.72);
    ctx.lineTo(-40, h * 0.91);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = xf.alpha;
  }
  ctx.restore();

  const watermarkTxt = cutIn.skillEn.replace(/·.*$/, '').trim() || cutIn.skillEn;
  ctx.save();
  ctx.translate(w * (0.5 + xf.watermarkShiftX / 100), h * 0.52);
  ctx.rotate((-6 * Math.PI) / 180);
  ctx.transform(1, 0, -0.18, 1, 0, 0);
  const wmSize = Math.round(Math.max(76, Math.min(220, w * 0.135)));
  ctx.font = `900 italic ${wmSize}px "Fusion Pixel", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = theme.watermarkColor;
  ctx.globalAlpha = xf.watermarkOpacity;
  ctx.fillText(watermarkTxt, 0, 0);
  ctx.restore();

  ctx.save();
  ctx.translate(w * 0.5, h * 0.6);
  ctx.rotate((-5 * Math.PI) / 180);
  ctx.scale(1, xf.ribbonScaleY);
  const ribH = Math.round(Math.max(92, h * 0.165));
  const ribGrad = ctx.createLinearGradient(-w * 0.6, 0, w * 0.6, 0);
  ribGrad.addColorStop(0, 'rgba(8, 10, 18, 0.18)');
  ribGrad.addColorStop(0.2, theme.ribbonTopHex);
  ribGrad.addColorStop(0.8, theme.ribbonBotHex);
  ribGrad.addColorStop(1, 'rgba(8, 10, 18, 0.18)');
  ctx.fillStyle = ribGrad;
  ctx.fillRect(-w * 0.7, -ribH * 0.5, w * 1.4, ribH);
  ctx.fillStyle = theme.primaryHex;
  ctx.fillRect(-w * 0.7, -ribH * 0.5, w * 1.4, 4);
  ctx.fillStyle = theme.secondaryHex;
  ctx.fillRect(-w * 0.7, ribH * 0.5 - 3, w * 1.4, 3);
  ctx.restore();

  ctx.save();
  ctx.translate(w * 0.5 + xf.tremorX, h * 0.58 + xf.tremorY);
  ctx.rotate((-5 * Math.PI) / 180);
  ctx.transform(1, 0, -0.2125, 1, 0, 0);
  ctx.scale(xf.slamScale, xf.slamScale);

  const titlePx = Math.round(Math.max(60, Math.min(136, w * 0.092)));
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const eyebrowText = cutIn.casterLabel ? `${cutIn.casterLabel} · ${cutIn.eyebrow}` : cutIn.eyebrow;
  const eyePx = Math.max(13, Math.round(titlePx * 0.17));
  ctx.font = `900 ${eyePx}px "Fusion Pixel", monospace`;
  const eyeW = ctx.measureText(eyebrowText).width + 26;
  const eyeH = eyePx + 12;
  ctx.fillStyle = theme.badgeBgHex;
  ctx.fillRect(-eyeW * 0.5, -titlePx * 0.74 - eyeH * 0.5, eyeW, eyeH);
  ctx.strokeStyle = theme.strokeHex;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(-eyeW * 0.5, -titlePx * 0.74 - eyeH * 0.5, eyeW, eyeH);
  ctx.fillStyle = theme.badgeTextHex;
  ctx.fillText(eyebrowText, 0, -titlePx * 0.74 + 1);

  ctx.font = `900 ${titlePx}px "Fusion Pixel", system-ui, sans-serif`;
  ctx.fillStyle = theme.secondaryHex;
  ctx.globalAlpha = xf.alpha * 0.55;
  ctx.fillText(cutIn.skillZh, 7, 5);
  ctx.globalAlpha = xf.alpha;

  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(10, titlePx * 0.16);
  ctx.strokeStyle = theme.strokeHex;
  ctx.strokeText(cutIn.skillZh, 0, 0);

  ctx.shadowColor = theme.glowHex;
  ctx.shadowBlur = 24;
  const txtGrad = ctx.createLinearGradient(0, -titlePx * 0.55, 0, titlePx * 0.55);
  txtGrad.addColorStop(0, '#ffffff');
  txtGrad.addColorStop(0.45, theme.secondaryHex);
  txtGrad.addColorStop(1, theme.primaryHex);
  ctx.fillStyle = txtGrad;
  ctx.fillText(cutIn.skillZh, 0, 0);
  ctx.shadowBlur = 0;

  const subPx = Math.max(14, Math.round(titlePx * 0.19));
  ctx.font = `800 ${subPx}px "Fusion Pixel", monospace`;
  ctx.lineWidth = 4;
  ctx.strokeStyle = theme.strokeHex;
  ctx.strokeText(cutIn.skillEn, 0, titlePx * 0.62);
  ctx.fillStyle = '#fffdf5';
  ctx.fillText(cutIn.skillEn, 0, titlePx * 0.62);
  ctx.restore();

  ctx.restore();
}

function drawCaptureBanner2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  banner: CinemaCaptureBannerState,
): void {
  if (banner.phase === 'none') return;
  const p = clamp01(banner.progress01);

  ctx.save();
  if (banner.phase === 'throw' || banner.phase === 'wobble') {
    const pulse = Math.sin(p * Math.PI);
    const rad = Math.min(w, h) * (banner.phase === 'wobble' ? 0.26 + pulse * 0.06 : 0.34);
    ctx.strokeStyle =
      banner.phase === 'wobble'
        ? `rgba(255, 224, 102, ${(pulse * 0.45).toFixed(3)})`
        : `rgba(255, 107, 107, ${(pulse * 0.35).toFixed(3)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.5, rad, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  const fadeOut = p > 0.84 ? Math.max(0, 1 - (p - 0.84) / 0.16) : 1;
  const flashA = p < 0.24 ? Math.pow(1 - p / 0.24, 1.8) * 0.65 : 0;
  if (flashA > 0.01) {
    ctx.fillStyle = `rgba(255, 246, 196, ${flashA.toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
  }

  const starScale = 0.65 + easeOutCubic(Math.min(1, p / 0.55)) * 0.5;
  ctx.save();
  ctx.translate(w * 0.5, h * 0.46);
  ctx.globalAlpha = fadeOut * (0.95 - p * 0.25);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + p * 0.25;
    const dist = Math.min(w, h) * (0.2 + (i % 2) * 0.09) * starScale;
    const sx = Math.cos(a) * dist;
    const sy = Math.sin(a) * dist * 0.72;
    const r = Math.max(10, Math.min(w, h) * 0.028) * (i % 2 === 0 ? 1.1 : 0.82);
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const ka = (k / 8) * Math.PI * 2;
      const kr = k % 2 === 0 ? r : r * 0.28;
      const px = sx + Math.cos(ka) * kr;
      const py = sy + Math.sin(ka) * kr;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#ffe066' : '#fff3bf';
    ctx.fill();
    ctx.strokeStyle = '#161420';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();

  const intro = easeOutBack(Math.min(1, p / 0.24));
  const badgeAlpha = Math.min(1, p / 0.14) * fadeOut;
  ctx.save();
  ctx.globalAlpha = badgeAlpha;
  ctx.translate(w * 0.5, h * 0.22);
  ctx.scale(0.72 + intro * 0.28, 0.72 + intro * 0.28);

  const titlePx = Math.round(Math.max(24, Math.min(46, w * 0.032)));
  ctx.font = `900 ${titlePx}px "Fusion Pixel", monospace`;
  const boxW = Math.max(360, ctx.measureText(banner.title).width + 64);
  const boxH = titlePx * 2.15;
  ctx.fillStyle = 'rgba(14, 16, 28, 0.9)';
  ctx.fillRect(-boxW * 0.5, -boxH * 0.5, boxW, boxH);
  ctx.strokeStyle = '#ffe066';
  ctx.lineWidth = 3.5;
  ctx.strokeRect(-boxW * 0.5, -boxH * 0.5, boxW, boxH);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe066';
  ctx.fillText(banner.title, 0, -boxH * 0.12);
  ctx.font = `700 ${Math.max(12, Math.round(titlePx * 0.38))}px "Fusion Pixel", monospace`;
  ctx.fillStyle = '#fff9db';
  ctx.fillText(banner.subtitle, 0, boxH * 0.26);
  ctx.restore();

  ctx.restore();
}

function drawConsoleReveal2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  reveal: CinemaConsoleRevealState,
  opts?: CinemaOverlay2DOptions,
): void {
  if (reveal.progress01 <= 0.005) return;
  const xf = computeConsoleRevealTransform(reveal.progress01, reveal.elapsedSec ?? opts?.elapsedSec);
  const vb = HANDHELD_CONSOLE_VIEWBOX;
  const pal = HANDHELD_REVEAL_PALETTE;

  const targetH = Math.min(h * 0.86, 660);
  const unitScale = (targetH / vb.height) * xf.scale;
  const cosY = Math.cos((xf.rotateYDeg * Math.PI) / 180);
  const sinY = Math.sin((xf.rotateYDeg * Math.PI) / 180);
  const cosX = Math.cos((xf.rotateXDeg * Math.PI) / 180);
  const rotZRad = (xf.rotateZDeg * Math.PI) / 180;

  ctx.save();

  // 1. Deep Atmospheric Studio Backdrop Dim (fades out outer battlefield & poking side actors!)
  if (xf.backdropOpacity > 0.01) {
    ctx.save();
    ctx.globalAlpha = xf.backdropOpacity;
    const studioBg = ctx.createRadialGradient(
      w * 0.5,
      h * 0.48,
      targetH * 0.1,
      w * 0.5,
      h * 0.5,
      Math.hypot(w, h) * 0.62,
    );
    studioBg.addColorStop(0, 'rgba(34, 30, 22, 0.78)');
    studioBg.addColorStop(0.45, 'rgba(10, 14, 24, 0.89)');
    studioBg.addColorStop(1, 'rgba(5, 8, 15, 0.94)');
    ctx.fillStyle = studioBg;
    ctx.fillRect(0, 0, w, h);

    // Warm golden studio spotlight halo behind the handheld console
    const halo = ctx.createRadialGradient(w * 0.5, h * 0.48, 10, w * 0.5, h * 0.48, targetH * 0.64);
    halo.addColorStop(0, 'rgba(255, 218, 98, 0.28)');
    halo.addColorStop(0.55, 'rgba(255, 192, 64, 0.08)');
    halo.addColorStop(1, 'rgba(255, 192, 64, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  ctx.globalAlpha = xf.opacity;

  // 2. Transform into centered 3D-projected handheld coordinate space (with subtle hero breathing float)
  ctx.save();
  ctx.translate(w * 0.5, h * 0.5 + xf.hoverTranslateY);
  ctx.rotate(rotZRad);
  const horizScale = Math.max(0.08, Math.abs(cosY));
  const vertScale = Math.max(0.35, Math.abs(cosX));
  ctx.scale(unitScale * horizScale, unitScale * vertScale);
  ctx.translate(-vb.width * 0.5, -vb.height * 0.5);

  const isBackFace = cosY < 0;

  // 3D side thickness extrusion shift proportional to sin(rotateY)
  const extrudeX = sinY * 18 + 6;
  const extrudeY = 9;
  ctx.beginPath();
  traceRoundedRect2D(ctx, 14 + extrudeX, 10 + extrudeY, vb.width - 28, vb.height - 22, 28, 28, 70, 28, false);
  if (!isBackFace) {
    traceRoundedRect2D(ctx, vb.lcdX + extrudeX, vb.lcdY + extrudeY, vb.lcdW, vb.lcdH, vb.lcdRx, vb.lcdRx, vb.lcdRx, vb.lcdRx, true);
  }
  ctx.fillStyle = pal.shellEdge;
  ctx.fill('evenodd');

  // When front-facing, paint the authentic `capture_result` screen (`我是谁？！` -> `NEW 图鉴收录 · #384 裂空座`)!
  if (!isBackFace) {
    ctx.save();
    ctx.beginPath();
    traceRoundedRect2D(ctx, vb.lcdX, vb.lcdY, vb.lcdW, vb.lcdH, vb.lcdRx, vb.lcdRx, vb.lcdRx, vb.lcdRx, false);
    ctx.clip();
    ctx.translate(vb.lcdX, vb.lcdY);

    const cap = resolveRayquazaCaptureRevealState(reveal.progress01);
    const isWho = cap.stage === 'who_is_it';
    const lcdW = vb.lcdW;
    const lcdH = vb.lcdH;

    // Dark pixel-game capture arena background matching `.cap-lcd-body`
    const bg = ctx.createLinearGradient(0, 0, 0, lcdH);
    bg.addColorStop(0, '#1b2238');
    bg.addColorStop(0.58, '#24304a');
    bg.addColorStop(1, '#1d263d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, lcdW, lcdH);

    // Optional faint live world atmosphere behind the capture screen if sourceCanvas provided
    if (opts?.sourceCanvas && opts.sourceCanvas.width > 0 && opts.sourceCanvas.height > 0) {
      ctx.save();
      ctx.globalAlpha = 0.18;
      ctx.imageSmoothingEnabled = false;
      const crop = computeLcdCenterCropRect(opts.sourceCanvas.width, opts.sourceCanvas.height, lcdW, lcdH, 1.08);
      ctx.drawImage(opts.sourceCanvas, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, lcdW, lcdH);
      ctx.restore();
    }

    // `.cap-head-strip`: 头目 · 裂空座 / ??? · Lv.70
    ctx.fillStyle = '#12101a';
    ctx.fillRect(0, 0, lcdW, 28);
    ctx.fillStyle = '#e03131';
    ctx.fillRect(10, 6, 32, 16);
    ctx.font = '800 10px "Fusion Pixel", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('头目', 26, 14);
    ctx.textAlign = 'left';
    ctx.font = '900 12px "Fusion Pixel", monospace';
    ctx.fillStyle = '#fffdf5';
    ctx.fillText(isWho ? '???' : cap.payload.name, 50, 14);
    ctx.fillStyle = '#ffe066';
    ctx.fillText(`Lv.${cap.payload.level}`, 114, 14);
    ctx.font = '700 9.5px "Fusion Pixel", monospace';
    ctx.fillStyle = '#adb5bd';
    ctx.textAlign = 'right';
    ctx.fillText(`${cap.payload.heightM}m · ${cap.payload.weightKg}kg`, lcdW - 10, 14);

    // `.cap-arena-viewport` center emblem + `"我是谁？！"` or 3 golden `.cap-stars-burst`
    if (isWho) {
      ctx.fillStyle = '#ffe066';
      ctx.fillRect(lcdW * 0.5 - 52, 36, 104, 22);
      ctx.strokeStyle = '#161420';
      ctx.lineWidth = 2;
      ctx.strokeRect(lcdW * 0.5 - 52, 36, 104, 22);
      ctx.font = '900 12px "Fusion Pixel", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#161420';
      ctx.fillText('我是谁？！', lcdW * 0.5, 47);

      // Glowing blue silhouette orb matching `.cap-mon-wrap.is-who_is_it`
      const sil = ctx.createRadialGradient(lcdW * 0.5, 98, 6, lcdW * 0.5, 98, 42);
      sil.addColorStop(0, '#1e3a8a');
      sil.addColorStop(0.65, '#1d4ed8');
      sil.addColorStop(1, 'rgba(116, 192, 252, 0)');
      ctx.fillStyle = sil;
      ctx.beginPath();
      ctx.arc(lcdW * 0.5, 98, 42, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Emerald Rayquaza aura + 3 golden `.cap-stars-burst`
      const aura = ctx.createRadialGradient(lcdW * 0.5, 96, 6, lcdW * 0.5, 96, 52);
      aura.addColorStop(0, 'rgba(105, 219, 124, 0.92)');
      aura.addColorStop(0.55, 'rgba(43, 138, 62, 0.35)');
      aura.addColorStop(1, 'rgba(43, 138, 62, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(lcdW * 0.5, 96, 52, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = '900 18px "Fusion Pixel", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffe066';
      ctx.fillText('★  ★  ★', lcdW * 0.5, 50);
    }

    // `.cap-dex-card` cream Pokédex registration footer
    ctx.fillStyle = '#fff9db';
    ctx.fillRect(0, lcdH - 76, lcdW, 76);
    ctx.fillStyle = '#161420';
    ctx.fillRect(0, lcdH - 76, lcdW, 2.5);

    ctx.fillStyle = '#e03131';
    ctx.fillRect(10, lcdH - 66, 76, 16);
    ctx.font = '800 9.5px "Fusion Pixel", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('NEW 图鉴收录', 48, lcdH - 58);

    ctx.textAlign = 'left';
    ctx.font = '900 11px "Fusion Pixel", monospace';
    ctx.fillStyle = '#161420';
    ctx.fillText(`${cap.payload.dexNo} ${isWho ? '???' : cap.payload.name}`, 94, lcdH - 58);

    ctx.font = '700 9.5px "Fusion Pixel", monospace';
    ctx.fillStyle = '#343a40';
    ctx.fillText(
      isWho ? '正在扫描野生宝可梦基因数据...' : '栖息在臭氧层之上亿万年的传说苍龙！',
      10,
      lcdH - 34,
    );

    if (!isWho) {
      ctx.fillStyle = '#69db7c';
      ctx.fillRect(lcdW - 124, lcdH - 24, 114, 18);
      ctx.strokeStyle = '#161420';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(lcdW - 124, lcdH - 24, 114, 18);
      ctx.textAlign = 'center';
      ctx.font = '800 9.5px "Fusion Pixel", monospace';
      ctx.fillStyle = '#161420';
      ctx.fillText('收入图鉴 · 继续冒险', lcdW - 67, lcdH - 15);
    }

    ctx.restore();
  }

  // Main shell body (front face frames around the recessed LCD screen via evenodd!)
  const shellGrad = ctx.createLinearGradient(20, 10, vb.width - 20, vb.height - 10);
  shellGrad.addColorStop(0, pal.shellHi);
  shellGrad.addColorStop(0.38, pal.shellBody);
  shellGrad.addColorStop(1, pal.shellShadow);

  ctx.beginPath();
  traceRoundedRect2D(ctx, 14, 10, vb.width - 28, vb.height - 22, 28, 28, 70, 28, false);
  if (!isBackFace) {
    traceRoundedRect2D(ctx, vb.lcdX, vb.lcdY, vb.lcdW, vb.lcdH, vb.lcdRx, vb.lcdRx, vb.lcdRx, vb.lcdRx, true);
  }
  ctx.fillStyle = shellGrad;
  ctx.fill('evenodd');
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 3.2;
  ctx.stroke();

  if (!isBackFace) {
    const bezelGrad = ctx.createLinearGradient(30, 32, vb.width - 30, 326);
    bezelGrad.addColorStop(0, pal.bezelTop);
    bezelGrad.addColorStop(1, pal.bezelBot);
    ctx.beginPath();
    traceRoundedRect2D(ctx, 30, 32, vb.width - 60, 294, 16, 16, 40, 16, false);
    traceRoundedRect2D(ctx, vb.lcdX, vb.lcdY, vb.lcdW, vb.lcdH, vb.lcdRx, vb.lcdRx, vb.lcdRx, vb.lcdRx, true);
    ctx.fillStyle = bezelGrad;
    ctx.fill('evenodd');

    // Crisp recessed LCD lens border
    ctx.beginPath();
    traceRoundedRect2D(ctx, vb.lcdX, vb.lcdY, vb.lcdW, vb.lcdH, vb.lcdRx, vb.lcdRx, vb.lcdRx, vb.lcdRx, false);
    ctx.strokeStyle = 'rgba(10,12,20,0.9)';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Red POWER LED
    ctx.fillStyle = pal.ledMid;
    ctx.beginPath();
    ctx.arc(48, 112, 5.5, 0, Math.PI * 2);
    ctx.fill();

    // Bezel POKé POCKET COLOR logo
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'italic 900 14px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.fillText('POKé POCKET', 155, 299);

    const colorWord = 'COLOR';
    ctx.font = '900 14.5px system-ui, sans-serif';
    for (let i = 0; i < colorWord.length; i++) {
      ctx.fillStyle = pal.rainbow[i];
      ctx.fillText(colorWord[i], 231 + i * 12, 299);
    }

    ctx.font = '700 9.5px "Fusion Pixel", monospace';
    ctx.fillStyle = 'rgba(255,232,128,0.86)';
    ctx.fillText('掌上像素宝可梦', 210, 316);

    // 360° Omni D-Pad
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.beginPath();
    ctx.arc(106, 454, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.dpad;
    ctx.beginPath();
    ctx.arc(106, 454, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fillRect(92, 412, 28, 84);
    ctx.fillRect(64, 440, 84, 28);

    // Glossy Crimson B & A buttons
    const drawRoundBtn = (cx: number, cy: number, label: string) => {
      ctx.fillStyle = pal.accentBtn;
      ctx.beginPath();
      ctx.arc(cx, cy, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.font = '900 13px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(22,20,32,0.58)';
      ctx.fillText(label, cx, cy + 44);
    };
    drawRoundBtn(272, 472, 'B');
    drawRoundBtn(344, 442, 'A');

    // Speaker dots
    ctx.save();
    ctx.translate(306, 560);
    ctx.rotate((-18 * Math.PI) / 180);
    ctx.fillStyle = 'rgba(22,20,32,0.5)';
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 6; c++) {
        ctx.beginPath();
        ctx.arc(c * 11, r * 11, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.fillRect(88, 56, 244, 170);
    ctx.strokeStyle = 'rgba(22,20,32,0.38)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(88, 56, 244, 170);
  }

  // Diagonal metallic specular sheen sweep across console silhouette
  if (xf.sheenProgress01 > 0 && xf.sheenProgress01 < 1) {
    const sheenAlpha = Math.sin(xf.sheenProgress01 * Math.PI) * 0.45;
    const sweepX = -140 + xf.sheenProgress01 * (vb.width + 280);
    ctx.save();
    ctx.beginPath();
    traceRoundedRect2D(ctx, 14, 10, vb.width - 28, vb.height - 22, 28, 28, 70, 28, false);
    ctx.clip();
    ctx.fillStyle = `rgba(255, 255, 245, ${sheenAlpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(sweepX, 0);
    ctx.lineTo(sweepX + 86, 0);
    ctx.lineTo(sweepX - 74, vb.height);
    ctx.lineTo(sweepX - 160, vb.height);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();

  // 3. Glowing Floating Title Lockup (crisp & legible against the darkened studio backdrop!)
  if (xf.titleOpacity > 0.01) {
    ctx.save();
    ctx.globalAlpha = xf.opacity * xf.titleOpacity;
    const lockX = w >= 920 ? Math.min(w - 170, w * 0.5 + targetH * 0.42 + 110) : w * 0.5;
    const lockY = w >= 920 ? h * 0.48 + xf.titleTranslateY : h * 0.9 + xf.titleTranslateY;
    ctx.textAlign = w >= 920 ? 'left' : 'center';
    ctx.textBaseline = 'middle';

    const tPx = Math.round(Math.max(28, Math.min(54, w * 0.036)));
    ctx.font = `italic 900 ${tPx}px system-ui, sans-serif`;
    ctx.shadowColor = 'rgba(255, 216, 77, 0.85)';
    ctx.shadowBlur = 22;
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#12101c';
    ctx.strokeText(reveal.title, lockX, lockY - 12);
    ctx.fillStyle = '#ffe066';
    ctx.fillText(reveal.title, lockX, lockY - 12);
    ctx.shadowBlur = 0;

    ctx.font = `700 ${Math.max(15, Math.round(tPx * 0.42))}px "Fusion Pixel", monospace`;
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#12101c';
    ctx.strokeText(reveal.subtitle, lockX, lockY + tPx * 0.56);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(reveal.subtitle, lockX, lockY + tPx * 0.56);
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Lightweight Canvas2D parity renderer for offline WebM / MediaRecorder compositing.
 * Draws film-grade floating subtitles, active anime cut-in, capture star-burst banner,
 * deep studio backdrop, and 3D-projected POKé POCKET handheld console with a live mirrored
 * 4:3 pixel gameplay LCD screen directly onto a 2D canvas.
 */
export function drawCinemaOverlay2D(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: CinemaOverlay2DState,
  opts?: CinemaOverlay2DOptions,
): void {
  if (!state.visible || width <= 0 || height <= 0) return;

  if (state.skillCutIn && state.skillCutIn.alpha > 0.01) {
    drawSkillCutIn2D(ctx, width, height, state.skillCutIn);
  }
  if (state.captureBanner.phase !== 'none') {
    drawCaptureBanner2D(ctx, width, height, state.captureBanner);
  }
  if (state.subtitle && state.consoleReveal.progress01 <= 0.04) {
    drawFilmSubtitle2D(ctx, width, height, state.subtitle, {
      bottomY: opts?.subtitleBottomY,
    });
  }
  if (state.consoleReveal.progress01 > 0.005) {
    drawConsoleReveal2D(ctx, width, height, state.consoleReveal, opts);
  }
}
