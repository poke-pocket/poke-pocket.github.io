import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { REAL_CONSOLE_SHADOW_CSS } from './trailerRealCaptureConsole';
import {
  buildElementalCutInSvgMarkup,
  buildHandheldConsoleSvgMarkup,
  CINEMA_SKILL_THEMES,
  computeConsoleRevealTransform,
  computeLcdCenterCropRect,
  computeSkillCutInTransform,
  createRayquazaCaptureRevealPayload,
  createTrailerCinemaFxOverlay,
  drawCinemaOverlay2D,
  drawConsoleLcdFrame2D,
  drawFilmSubtitle2D,
  HANDHELD_CONSOLE_VIEWBOX,
  REAL_CAPTURE_STAGE_SPLIT_PROGRESS,
  resolveCinemaSkillTheme,
  resolveRayquazaCaptureRevealState,
  type CinemaSkillThemeId,
} from './trailerCinemaFxOverlay';

function createMockCanvas2DContext(): {
  ctx: CanvasRenderingContext2D;
  fillRules: Array<string | undefined>;
  drawnTexts: string[];
  fillRectCalls: number;
  drawImageCalls: Array<unknown[]>;
  imageSmoothingStates: boolean[];
} {
  const fillRules: Array<string | undefined> = [];
  const drawnTexts: string[] = [];
  const drawImageCalls: Array<unknown[]> = [];
  const imageSmoothingStates: boolean[] = [];
  let fillRectCalls = 0;

  const mockGrad = { addColorStop: vi.fn() };
  let smoothing = true;
  const ctx = {
    globalAlpha: 1,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineJoin: 'miter',
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    shadowColor: '',
    shadowBlur: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    get imageSmoothingEnabled() {
      return smoothing;
    },
    set imageSmoothingEnabled(v: boolean) {
      smoothing = v;
      imageSmoothingStates.push(v);
    },
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    scale: vi.fn(),
    transform: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    arc: vi.fn(),
    clip: vi.fn(),
    fill: vi.fn((rule?: string) => {
      fillRules.push(rule);
    }),
    stroke: vi.fn(),
    fillRect: vi.fn(() => {
      fillRectCalls += 1;
    }),
    strokeRect: vi.fn(),
    drawImage: vi.fn((...args: unknown[]) => {
      drawImageCalls.push(args);
    }),
    fillText: vi.fn((text: string) => {
      drawnTexts.push(text);
    }),
    strokeText: vi.fn(),
    measureText: vi.fn((text: string) => ({ width: text.length * 14 })),
    createLinearGradient: vi.fn(() => mockGrad),
    createRadialGradient: vi.fn(() => mockGrad),
  };

  return {
    ctx: ctx as unknown as CanvasRenderingContext2D,
    fillRules,
    drawnTexts,
    get fillRectCalls() {
      return fillRectCalls;
    },
    drawImageCalls,
    imageSmoothingStates,
  };
}

describe('trailerCinemaFxOverlay', () => {
  it('resolves tailored elemental themes for every signature ultimate move and supports custom manual cast fallback', () => {
    expect(resolveCinemaSkillTheme({ skillId: 'draco_meteor', skillZh: '流星群' }).id).toBe('dragon');
    expect(resolveCinemaSkillTheme({ skillId: 'flare_blitz', skillZh: '闪焰冲锋' }).id).toBe('fire');
    expect(resolveCinemaSkillTheme({ skillId: 'solar_beam', skillZh: '日光束' }).id).toBe('solar');
    expect(resolveCinemaSkillTheme({ skillId: 'thunderbolt', skillZh: '十万伏特' }).id).toBe('electric');
    expect(resolveCinemaSkillTheme({ skillId: 'protect', skillZh: '守住' }).id).toBe('protect');

    // Explicit theme overrides keyword heuristics
    expect(resolveCinemaSkillTheme({ theme: 'electric', skillId: 'draco_meteor' }).id).toBe('electric');

    // Generic manual cast adopts sanitized accent hex
    const genericCustom = resolveCinemaSkillTheme({
      skillId: 'hyper_beam',
      skillZh: '破坏光线',
      skillEn: 'HYPER BEAM',
      accentHex: '#ff88cc',
    });
    expect(genericCustom.id).toBe('generic');
    expect(genericCustom.primaryHex).toBe('#ff88cc');
    expect(genericCustom.svgMotif).toBe('epic_burst');

    // Distinct SVG motif artwork per elemental theme
    const themes: CinemaSkillThemeId[] = ['dragon', 'fire', 'solar', 'electric', 'protect', 'generic'];
    const markups = themes.map((id) => buildElementalCutInSvgMarkup(CINEMA_SKILL_THEMES[id]));
    for (const svg of markups) {
      expect(svg).toContain('tcfx-svg-motif-group');
    }
    expect(new Set(markups).size).toBe(themes.length);
  });

  it('produces exaggerated slanted scale-slam kinetic typography, impact tremor, and cinema letterbox squeeze', () => {
    const start = computeSkillCutInTransform(0, 1, 1);
    const impact = computeSkillCutInTransform(0.24, 1, 1);
    const hold = computeSkillCutInTransform(0.55, 1, 1);
    const fadeOut = computeSkillCutInTransform(0.95, 0.2, 1);

    expect(start.slamScale).toBeGreaterThanOrEqual(2.3);
    expect(impact.slamScale).toBeGreaterThanOrEqual(0.95);
    expect(impact.slamScale).toBeLessThanOrEqual(1.08);
    expect(hold.slamScale).toBeGreaterThanOrEqual(1.0);
    expect(hold.slamScale).toBeLessThanOrEqual(1.06);

    expect(impact.titleTransformCss).toContain('skewX(-12deg)');
    expect(impact.titleTransformCss).toContain('rotate(-5deg)');

    const maxTremor = Math.max(
      ...Array.from({ length: 12 }, (_, i) => {
        const xf = computeSkillCutInTransform(0.14 + i * 0.025, 1, 1);
        return Math.hypot(xf.tremorX, xf.tremorY);
      }),
    );
    expect(maxTremor).toBeGreaterThan(1.5);

    expect(impact.letterboxPct).toBeGreaterThan(10);
    expect(fadeOut.letterboxPct).toBeLessThan(impact.letterboxPct);
    expect(start.watermarkShiftX).toBeGreaterThan(hold.watermarkShiftX);
  });

  it('animates the 3D POKé POCKET handheld console smoothly with studio backdrop dim, sheen sweep, and lockup bloom', () => {
    const t0 = computeConsoleRevealTransform(0);
    const tMid = computeConsoleRevealTransform(0.5);
    const tLate = computeConsoleRevealTransform(0.75);
    const t1 = computeConsoleRevealTransform(1);

    expect(t0.scale).toBeCloseTo(0.14, 3);
    expect(t0.rotateYDeg).toBeCloseTo(-210, 2);
    expect(t0.rotateXDeg).toBeCloseTo(22, 2);
    expect(t0.rotateZDeg).toBeCloseTo(-14, 2);
    expect(t0.opacity).toBe(0);
    expect(t0.backdropOpacity).toBe(0);
    expect(t0.sheenProgress01).toBe(0);
    expect(t0.titleOpacity).toBe(0);
    expect(t0.captureStage).toBe('who_is_it');

    // Studio backdrop dims smoothly to hide raw outer background actors
    expect(tMid.backdropOpacity).toBeGreaterThan(0.9);
    expect(tMid.scale).toBeGreaterThan(t0.scale);
    expect(tMid.scale).toBeLessThan(t1.scale);
    expect(tMid.rotateYDeg).toBeGreaterThan(t0.rotateYDeg);
    expect(tMid.rotateYDeg).toBeLessThan(t1.rotateYDeg);
    expect(tMid.captureStage).toBe('who_is_it');

    expect(tLate.sheenProgress01).toBeGreaterThan(0.2);
    expect(tLate.sheenProgress01).toBeLessThan(0.9);
    expect(tLate.titleOpacity).toBeGreaterThan(0.3);
    expect(tLate.captureStage).toBe('pokedex_new');

    expect(t1.scale).toBeCloseTo(1.0, 4);
    expect(t1.rotateYDeg).toBeCloseTo(0, 4);
    expect(t1.rotateXDeg).toBeCloseTo(0, 4);
    expect(t1.rotateZDeg).toBeCloseTo(0, 4);
    expect(t1.hoverTranslateY).toBe(0);
    expect(t1.opacity).toBe(1);
    expect(t1.backdropOpacity).toBe(1);
    expect(t1.sheenProgress01).toBe(1);
    expect(t1.titleOpacity).toBe(1);
    expect(t1.captureStage).toBe('pokedex_new');

    // Settled hero view (`progress01 >= 0.85` with `elapsedSec`) adds subtle 3D breathing hover & sheen glide
    const preSettle = computeConsoleRevealTransform(0.6, 1.25);
    expect(preSettle.hoverTranslateY).toBe(0);

    const samples = Array.from({ length: 24 }, (_, i) => computeConsoleRevealTransform(1.0, i * 0.25));
    const maxAbsY = Math.max(...samples.map((s) => Math.abs(s.rotateYDeg)));
    const maxAbsX = Math.max(...samples.map((s) => Math.abs(s.rotateXDeg)));
    const maxAbsTy = Math.max(...samples.map((s) => Math.abs(s.hoverTranslateY)));
    expect(maxAbsY).toBeGreaterThan(2.5);
    expect(maxAbsY).toBeLessThanOrEqual(3.21);
    expect(maxAbsX).toBeGreaterThan(1.1);
    expect(maxAbsX).toBeLessThanOrEqual(1.51);
    expect(maxAbsTy).toBeGreaterThan(3.0);
    expect(maxAbsTy).toBeLessThanOrEqual(4.01);
    expect(samples.some((s) => s.transformCss.includes('translate3d(0,'))).toBe(true);
    expect(samples.some((s) => s.sheenProgress01 > 0.2 && s.sheenProgress01 < 0.85)).toBe(true);
  });

  it('builds an authentic Rayquaza #384 CaptureRevealPayload and transitions who_is_it -> pokedex_new at 0.52', () => {
    const payload = createRayquazaCaptureRevealPayload();
    expect(payload.species).toBe('rayquaza');
    expect(payload.dexId).toBe(384);
    expect(payload.dexNo).toBe('#384');
    expect(payload.name).toBe('裂空座');
    expect(payload.level).toBe(70);
    expect(payload.heightM).toBe(7.0);
    expect(payload.weightKg).toBe(206.5);
    expect(payload.isAlpha).toBe(true);
    expect(payload.isNewSpecies).toBe(true);
    expect(payload.sprite).toBe('/sprites/pokemon/384.gif');
    expect(payload.typeLabel).toContain('龙');
    expect(payload.lore.length).toBeGreaterThan(10);

    const early = resolveRayquazaCaptureRevealState(REAL_CAPTURE_STAGE_SPLIT_PROGRESS - 0.05);
    const revealed = resolveRayquazaCaptureRevealState(REAL_CAPTURE_STAGE_SPLIT_PROGRESS);
    expect(early.stage).toBe('who_is_it');
    expect(revealed.stage).toBe('pokedex_new');
    expect(revealed.payload.dexId).toBe(384);
  });

  it('computes crisp aspect-preserving LCD center crops and mirrors live gameplay (or pixel-meadow fallback) with mini HUD', () => {
    // 16:9 widescreen -> 4:3 handheld LCD crop
    const crop169 = computeLcdCenterCropRect(1920, 1080, 424, 310, 1.08);
    expect(crop169.sx).toBeGreaterThan(180);
    expect(crop169.sx + crop169.sw).toBeLessThanOrEqual(1920);
    expect(crop169.sy + crop169.sh).toBeLessThanOrEqual(1080);
    expect(crop169.sw / crop169.sh).toBeCloseTo(424 / 310, 2);

    // Portrait source -> 4:3 handheld LCD crop
    const cropPort = computeLcdCenterCropRect(720, 1280, 424, 310, 1.0);
    expect(cropPort.sx).toBeCloseTo(0, 2);
    expect(cropPort.sy).toBeGreaterThan(200);
    expect(cropPort.sw / cropPort.sh).toBeCloseTo(424 / 310, 2);

    // Live sourceCanvas mirroring uses crisp pixel-art mode (`imageSmoothingEnabled = false`) + mini HUD
    const liveMock = createMockCanvas2DContext();
    const fakeSource = { width: 1280, height: 720 } as unknown as HTMLCanvasElement;
    drawConsoleLcdFrame2D(liveMock.ctx, 424, 310, fakeSource, { elapsedSec: 1.2 });
    expect(liveMock.imageSmoothingStates).toContain(false);
    expect(liveMock.drawImageCalls.length).toBe(1);
    expect(liveMock.drawnTexts).toContain('Lv.70 裂空座 · GOTCHA ★');
    expect(liveMock.drawnTexts).toContain('▶ PRESS START');
    expect(liveMock.drawnTexts).toContain('POKé POCKET');

    // Fallback when sourceCanvas is null draws sunlit pixel-meadow + Pokéball + HUD (NEVER blank!)
    const fbMock = createMockCanvas2DContext();
    drawConsoleLcdFrame2D(fbMock.ctx, 424, 310, null, { elapsedSec: 0.5, badgeText: 'Lv.70 裂空座 · GOTCHA ★' });
    expect(fbMock.drawImageCalls.length).toBe(0);
    expect(fbMock.fillRectCalls).toBeGreaterThan(10);
    expect(fbMock.drawnTexts).toContain('Lv.70 裂空座 · GOTCHA ★');
    expect(fbMock.drawnTexts).toContain('▶ PRESS START');
  });

  it('draws pure film-grade floating subtitles with ZERO dark grey box and suppresses them during console reveal', () => {
    const subMock = createMockCanvas2DContext();
    drawFilmSubtitle2D(subMock.ctx, 1280, 720, '喂——看这边！');
    // Must NOT draw any opaque/translucent grey rectangle pill behind the subtitle!
    expect(subMock.fillRectCalls).toBe(0);
    expect(subMock.drawnTexts).toContain('喂——看这边！');

    // Automatically suppressed in drawCinemaOverlay2D once console reveal opens
    const suppressedMock = createMockCanvas2DContext();
    drawCinemaOverlay2D(suppressedMock.ctx, 1280, 720, {
      visible: true,
      subtitle: '收服它！',
      skillCutIn: null,
      captureBanner: { phase: 'none', progress01: 0, title: '', subtitle: '' },
      consoleReveal: { progress01: 0.65, title: 'POKé POCKET', subtitle: '掌上像素宝可梦' },
    });
    expect(suppressedMock.drawnTexts).not.toContain('收服它！');
  });

  it('builds the handheld console SVG shell with a true evenodd bezel aperture and authentic POKé POCKET branding', () => {
    const svg = buildHandheldConsoleSvgMarkup();
    const evenOddMatches = svg.match(/fill-rule="evenodd"/g) ?? [];
    expect(evenOddMatches.length).toBeGreaterThanOrEqual(4);
    expect(svg).toContain(`viewBox="0 0 ${HANDHELD_CONSOLE_VIEWBOX.width} ${HANDHELD_CONSOLE_VIEWBOX.height}"`);
    expect(svg).toContain(`x="${HANDHELD_CONSOLE_VIEWBOX.lcdX}"`);
    expect(svg).toContain(`width="${HANDHELD_CONSOLE_VIEWBOX.lcdW}"`);
    expect(svg).toContain(`height="${HANDHELD_CONSOLE_VIEWBOX.lcdH}"`);

    expect(svg).toContain('POKé POCKET');
    expect(svg).toContain('掌上像素宝可梦');
    expect(svg).toContain('POCKET MONSTER');
    expect(svg).toContain('POWER');
    expect(svg).toContain('SELECT');
    expect(svg).toContain('START');
  });

  it('manages subtitle, cut-in, capture banner, console reveal, and mirrorConsoleLcdFromCanvas cleanly', () => {
    const overlay = createTrailerCinemaFxOverlay(null);
    overlay.setVisible(true);
    overlay.setSubtitle('去吧，喷火龙、妙蛙花！');

    overlay.setSkillCutIn({
      eyebrow: 'PIKACHU ULTIMATE',
      skillZh: '十万伏特',
      skillEn: 'THUNDERBOLT',
      skillId: 'thunderbolt',
      alpha: 0.95,
      progress01: 0.35,
      casterLabel: 'PIKACHU',
    });
    let st = overlay.getState();
    expect(st.visible).toBe(true);
    expect(st.subtitle).toBe('去吧，喷火龙、妙蛙花！');
    expect(st.skillCutIn?.theme).toBe('electric');
    expect(st.skillCutIn?.skillZh).toBe('十万伏特');

    overlay.setCaptureBanner('gotcha', 0.42);
    overlay.setConsoleReveal(0.85, { title: 'POKé POCKET', subtitle: '掌上像素宝可梦', elapsedSec: 1.75 });
    // Headless mirror call should no-op safely without throwing
    expect(() => overlay.mirrorConsoleLcdFromCanvas(null, { elapsedSec: 1.5 })).not.toThrow();

    st = overlay.getState();
    expect(st.captureBanner.phase).toBe('gotcha');
    expect(st.captureBanner.title).toContain('GOTCHA');
    expect(st.consoleReveal.progress01).toBeCloseTo(0.85, 3);
    expect(st.consoleReveal.title).toBe('POKé POCKET');
    expect(st.consoleReveal.elapsedSec).toBeCloseTo(1.75, 3);

    overlay.clearAll();
    st = overlay.getState();
    expect(st.subtitle).toBeNull();
    expect(st.skillCutIn).toBeNull();
    expect(st.captureBanner.phase).toBe('none');
    expect(st.consoleReveal.progress01).toBe(0);

    overlay.dispose();
    expect(overlay.root).toBeNull();
    expect(overlay.lcdCanvas).toBeNull();
  });

  it('renders full Canvas2D parity with studio backdrop, mirrored live WebGL LCD, GOTCHA burst, and cut-ins for WebM export', () => {
    const themes: CinemaSkillThemeId[] = ['dragon', 'fire', 'solar', 'electric', 'protect', 'generic'];
    for (const theme of themes) {
      const { ctx, drawnTexts } = createMockCanvas2DContext();
      drawCinemaOverlay2D(ctx, 1280, 720, {
        visible: true,
        subtitle: null,
        skillCutIn: {
          eyebrow: 'ULTIMATE',
          skillZh: '十万伏特',
          skillEn: 'THUNDERBOLT · ULTIMATE',
          theme,
          alpha: 0.92,
          progress01: 0.32,
        },
        captureBanner: { phase: 'none', progress01: 0, title: '', subtitle: '' },
        consoleReveal: { progress01: 0, title: 'POKé POCKET', subtitle: '掌上像素宝可梦' },
      });
      expect(drawnTexts).toContain('十万伏特');
      expect(drawnTexts).toContain('THUNDERBOLT');
    }

    // Capture GOTCHA burst + 3D Console Reveal showing real `capture_result` screen (`NEW 图鉴收录 · #384 裂空座`)!
    const fakeWebgl = { width: 1280, height: 720 } as unknown as HTMLCanvasElement;
    const recWho = createMockCanvas2DContext();
    drawCinemaOverlay2D(
      recWho.ctx,
      1280,
      720,
      {
        visible: true,
        subtitle: null,
        skillCutIn: null,
        captureBanner: { phase: 'none', progress01: 0, title: '', subtitle: '' },
        consoleReveal: {
          progress01: 0.38,
          title: 'POKé POCKET',
          subtitle: '掌上像素宝可梦',
        },
      },
      { sourceCanvas: fakeWebgl, elapsedSec: 1.0 },
    );
    expect(recWho.drawnTexts).toContain('我是谁？！');
    expect(recWho.drawnTexts).toContain('#384 ???');

    const rec = createMockCanvas2DContext();
    drawCinemaOverlay2D(
      rec.ctx,
      1280,
      720,
      {
        visible: true,
        subtitle: null,
        skillCutIn: null,
        captureBanner: {
          phase: 'gotcha',
          progress01: 0.35,
          title: 'GOTCHA! · 裂空座已收服',
          subtitle: 'RAYQUAZA WAS CAUGHT!',
        },
        consoleReveal: {
          progress01: 0.92,
          title: 'POKé POCKET',
          subtitle: '掌上像素宝可梦',
        },
      },
      { sourceCanvas: fakeWebgl, elapsedSec: 2.1 },
    );

    expect(rec.drawImageCalls.length).toBe(1);
    expect(rec.fillRules.filter((r) => r === 'evenodd').length).toBeGreaterThanOrEqual(3);
    expect(rec.drawnTexts).toContain('GOTCHA! · 裂空座已收服');
    expect(rec.drawnTexts).toContain('NEW 图鉴收录');
    expect(rec.drawnTexts).toContain('#384 裂空座');
    expect(rec.drawnTexts).toContain('收入图鉴 · 继续冒险');
    expect(rec.drawnTexts).toContain('POKé POCKET');
    expect(rec.drawnTexts).toContain('掌上像素宝可梦');

    // Back-face spin angle (progress01 = 0.08 -> cosY < 0) renders cleanly without drawing front LCD
    const back = createMockCanvas2DContext();
    drawCinemaOverlay2D(
      back.ctx,
      1280,
      720,
      {
        visible: true,
        subtitle: null,
        skillCutIn: null,
        captureBanner: { phase: 'wobble', progress01: 0.5, title: '', subtitle: '' },
        consoleReveal: {
          progress01: 0.08,
          title: 'POKé POCKET',
          subtitle: '掌上像素宝可梦',
        },
      },
      { sourceCanvas: fakeWebgl },
    );
    expect(back.fillRules).toContain('evenodd');
    expect(back.drawImageCalls.length).toBe(0);
  });

  it('enforces dock-safe framing at 1280x720, hides floating fullscreen keychain charm, and has zero Rayquaza spelling typos', () => {
    // 1. Shadow DOM CSS hides floating "全屏" keychain charm & mobile fullscreen toggle on collector showcase
    expect(REAL_CONSOLE_SHADOW_CSS).toContain('.shell-side-charm-anchor');
    expect(REAL_CONSOLE_SHADOW_CSS).toContain('.bezel-fs-btn');
    expect(REAL_CONSOLE_SHADOW_CSS).toContain('display: none !important');

    // 2. demo.css lifts subtitles, cut-in band & real HandheldConsole cleanly above the open ~108px Director Studio dock
    const demoCss = readFileSync(resolve(process.cwd(), 'tools/world-demo/demo.css'), 'utf8');
    expect(demoCss).toMatch(/\.trailer-subtitle-banner\{[^}]*bottom:134px/);
    expect(demoCss).toMatch(/\.tcfx-cutin-ribbon\{[^}]*top:60%/);
    expect(demoCss).toMatch(/\.tcfx-cutin-title-wrap\{[^}]*top:58%/);
    expect(demoCss).toMatch(/\.tcfx-real-console-mount\{[^}]*translateY\(-44px\)\s+scale\(\.82\)/);

    // 2b. Auto-collapsed full-viewport premiere mode (`body.trailer-dock-collapsed`) hides dock, reveals
    //     translucent `.trailer-mini-controls` pill (z-index: 50), drops subtitles to cinema bottom (58px),
    //     and centers the real HandheldConsole at hero scale (`translateY(-4px) scale(0.94)`).
    expect(demoCss).toMatch(/body\.trailer-dock-collapsed\s+\.trailer-director-dock\{[^}]*opacity:0[^}]*translateY\(115%\)[^}]*pointer-events:none/);
    expect(demoCss).toMatch(/\.trailer-mini-controls\{[^}]*z-index:50[^}]*pointer-events:none/);
    expect(demoCss).toMatch(/body\.trailer-dock-collapsed\s+\.trailer-mini-controls\{[^}]*pointer-events:auto/);
    expect(demoCss).toMatch(/body\.trailer-dock-collapsed\s+\.trailer-subtitle-banner\{[^}]*bottom:58px/);
    expect(demoCss).toMatch(/body\.trailer-dock-collapsed\s+\.tcfx-real-console-mount\{[^}]*translateY\(-4px\)\s+scale\(0\.94\)/);
    expect(demoCss).toMatch(/body\.trailer-dock-collapsed\s+\.tcfx-console-lockup\{[^}]*top:48%/);
    expect(demoCss).toMatch(/body\.trailer-dock-collapsed\s+\.tcfx-cutin-ribbon\{[^}]*top:56%/);
    expect(demoCss).toMatch(/body\.trailer-dock-collapsed\s+\.tcfx-cutin-title-wrap\{[^}]*top:54%/);

    // 3. Spelling hygiene: zero "烈空坐" typos across owned trailer overlay files
    const ownedFiles = [
      'tools/world-demo/src/trailerCinemaFxOverlay.ts',
      'tools/world-demo/src/trailerRealCaptureConsole.tsx',
      'tools/world-demo/demo.css',
    ];
    for (const rel of ownedFiles) {
      const content = readFileSync(resolve(process.cwd(), rel), 'utf8');
      expect(content).not.toContain('烈空坐');
    }
  });
});
