import * as THREE from 'three';

/**
 * Procedural HD-2D Pixel-Art Skill VFX Texture Library (NearestFilter CanvasTextures).
 * Replaces raw untextured 3D geometry primitives with crisp, outlined, multi-frame
 * pixel-art sprites, ground shockwave decals, impact bursts, and additive glow halos
 * that blend seamlessly with PMD Pokémon sprites and our pixel-art 3D canyon!
 */

function makePixelCanvas(w: number, h: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, w, h);
  return { canvas, ctx };
}

function toPixelTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function drawOutlinedPixels(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  outlineColor: string,
  paintFn: () => void,
) {
  paintFn();
  // Generate crisp 1px dark outline around non-transparent silhouette pixels
  const img = ctx.getImageData(0, 0, w, h);
  const src = new Uint8ClampedArray(img.data);
  const oc = new THREE.Color(outlineColor);
  const or = Math.round(oc.r * 255);
  const og = Math.round(oc.g * 255);
  const ob = Math.round(oc.b * 255);

  const isSolid = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    return src[(y * w + x) * 4 + 3] > 80;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      if (src[idx + 3] > 80) continue;
      if (isSolid(x - 1, y) || isSolid(x + 1, y) || isSolid(x, y - 1) || isSolid(x, y + 1)) {
        img.data[idx] = or;
        img.data[idx + 1] = og;
        img.data[idx + 2] = ob;
        img.data[idx + 3] = 245;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

function pxCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
) {
  ctx.fillStyle = color;
  const r2 = r * r;
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r2) {
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
}

function pxRing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rOuter: number,
  rInner: number,
  color: string,
) {
  ctx.fillStyle = color;
  const ro2 = rOuter * rOuter;
  const ri2 = rInner * rInner;
  for (let y = Math.floor(cy - rOuter); y <= Math.ceil(cy + rOuter); y++) {
    for (let x = Math.floor(cx - rOuter); x <= Math.ceil(cx + rOuter); x++) {
      const dx = x - cx;
      const dy = y - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 <= ro2 && d2 >= ri2) {
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
}

export interface SkillVfxAtlas {
  // Multi-frame animated projectile / skill sprites
  fireball: THREE.CanvasTexture[]; // 3 frames 32x32
  thunderbolt: THREE.CanvasTexture[]; // 3 frames 36x96
  razorLeaf: THREE.CanvasTexture[]; // 2 frames 24x24
  shadowStar: THREE.CanvasTexture[]; // 3 frames 32x32
  dragonPulse: THREE.CanvasTexture[]; // 3 frames 44x44
  swiftStar: THREE.CanvasTexture[]; // 2 frames 24x24
  healBell: THREE.CanvasTexture[]; // 2 frames 28x28
  enemyOrb: THREE.CanvasTexture[]; // 2 frames 24x24
  // Elemental expanded projectile sprites (Ice / Rock / Fighting / Poison / Fairy / Psychic / Water / Electric / Flying / Steel / Bug)
  iceCrystal: THREE.CanvasTexture[]; // 3 frames 28x28
  rockBoulder: THREE.CanvasTexture[]; // 2 frames 28x28
  fightingFist: THREE.CanvasTexture[]; // 2 frames 30x30
  poisonGlob: THREE.CanvasTexture[]; // 3 frames 28x28
  fairyHeart: THREE.CanvasTexture[]; // 2 frames 26x26
  psychicRing: THREE.CanvasTexture[]; // 3 frames 30x30
  waterWave: THREE.CanvasTexture[]; // 3 frames 30x30
  electricOrb: THREE.CanvasTexture[]; // 3 frames 30x30
  windCrescent: THREE.CanvasTexture[]; // 2 frames 30x30
  steelGear: THREE.CanvasTexture[]; // 2 frames 28x28
  bugPulse: THREE.CanvasTexture[]; // 3 frames 28x28
  auraSphere: THREE.CanvasTexture[]; // 3 frames 30x30

  // Ground decals & rings (64x64)
  waterWaveDecal: THREE.CanvasTexture;
  electricRingDecal: THREE.CanvasTexture;
  fireBlastDecal: THREE.CanvasTexture;
  healCircleDecal: THREE.CanvasTexture;
  arcaneRingDecal: THREE.CanvasTexture;
  iceFrostDecal: THREE.CanvasTexture;
  groundCraterDecal: THREE.CanvasTexture;
  poisonPoolDecal: THREE.CanvasTexture;
  softGlow: THREE.CanvasTexture;

  // Impact & particle pixel sprites (24x24 / 32x32)
  explosionBurst: THREE.CanvasTexture[]; // 4 frames 32x32
  slashSpark: THREE.CanvasTexture[]; // 2 frames 28x28
  electricSpark: THREE.CanvasTexture;
  waterDrop: THREE.CanvasTexture;
  emberPuff: THREE.CanvasTexture;
  shadowWisp: THREE.CanvasTexture;
  healPlus: THREE.CanvasTexture;
  starGlint: THREE.CanvasTexture;
  koPuff: THREE.CanvasTexture;
  iceShard: THREE.CanvasTexture;
  leafPetal: THREE.CanvasTexture;
  heartSpark: THREE.CanvasTexture;
  sleepZzz: THREE.CanvasTexture;

  // HD-2D Pixel-Art 3D Attack VFX Textures — organic 3-variant / animated sets (ZERO copy-paste stamp look!)
  pixelShockwaveRings: THREE.CanvasTexture[];
  pixelSlashArcs: THREE.CanvasTexture[];
  pixelVortexSwirls: THREE.CanvasTexture[];
  pixelRuneRings: THREE.CanvasTexture[];
  pixelReticleRing: THREE.CanvasTexture;
  pixelBeamRibbons: THREE.CanvasTexture[];
  pixelCometTails: THREE.CanvasTexture[];
  pixelLightningSegs: THREE.CanvasTexture[];
  pixelAuraColumns: THREE.CanvasTexture[];
  pixelBarrierDome: THREE.CanvasTexture;
  pixelCritStars: THREE.CanvasTexture[];
  pixelChargeOrbs: THREE.CanvasTexture[];
  pixelEnergyBlades: THREE.CanvasTexture[];
}

let cachedAtlas: SkillVfxAtlas | null = null;

export function getSkillVfxAtlas(): SkillVfxAtlas {
  if (cachedAtlas) return cachedAtlas;

  // 1. FIREBALL (3-frame 32x32 blazing cartoon pixel fireball with dark crimson outline!)
  const fireball: THREE.CanvasTexture[] = [0, 1, 2].map((f) => {
    const { canvas, ctx } = makePixelCanvas(32, 32);
    drawOutlinedPixels(ctx, 32, 32, '#4a0e0e', () => {
      // Flickering flame tongues around core
      const tongues = [
        [8 + f, 10, 4],
        [22 - f, 9, 4],
        [7, 19 - f, 3.5],
        [23, 20 + (f % 2), 3.5],
        [15 + (f - 1), 6, 4.2],
        [16 - (f - 1), 24, 3.8],
      ];
      for (const [tx, ty, tr] of tongues) {
        pxCircle(ctx, tx, ty, tr, '#e03131');
      }
      pxCircle(ctx, 16, 16, 9.2, '#f76707');
      pxCircle(ctx, 16 + (f - 1) * 0.6, 16, 6.8, '#ffa94d');
      pxCircle(ctx, 16, 16, 4.4, '#fff3bf');
      pxCircle(ctx, 15, 15, 2.2, '#ffffff');
    });
    return toPixelTexture(canvas);
  });

  // 2. THUNDERBOLT (3-frame 36x96 dramatic jagged pixel lightning bolt with branching arcs!)
  const thunderbolt: THREE.CanvasTexture[] = [0, 1, 2].map((f) => {
    const { canvas, ctx } = makePixelCanvas(36, 96);
    const drawSeg = (x0: number, y0: number, x1: number, y1: number, thick: number, color: string) => {
      ctx.fillStyle = color;
      const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
      for (let i = 0; i <= steps; i++) {
        const t = steps === 0 ? 0 : i / steps;
        const px = Math.round(x0 + (x1 - x0) * t);
        const py = Math.round(y0 + (y1 - y0) * t);
        ctx.fillRect(px - Math.floor(thick / 2), py, thick, 2);
      }
    };
    const zigSets: [number, number][][] = [
      [[18, 2], [11, 22], [23, 38], [13, 60], [22, 78], [17, 93]],
      [[19, 2], [25, 20], [12, 42], [24, 62], [14, 80], [18, 93]],
      [[17, 2], [14, 18], [24, 34], [11, 56], [21, 74], [18, 93]],
    ];
    const pts = zigSets[f];
    drawOutlinedPixels(ctx, 36, 96, '#5c3c00', () => {
      // Outer amber lightning body
      for (let i = 0; i < pts.length - 1; i++) {
        drawSeg(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 6, '#fab005');
      }
      // Side branches
      drawSeg(pts[1][0], pts[1][1], pts[1][0] + (f % 2 === 0 ? -7 : 7), pts[1][1] + 15, 2, '#ffd43b');
      drawSeg(pts[3][0], pts[3][1], pts[3][0] + (f % 2 === 0 ? 8 : -8), pts[3][1] + 14, 2, '#ffd43b');
      // Bright yellow inner lightning
      for (let i = 0; i < pts.length - 1; i++) {
        drawSeg(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 4, '#ffe066');
      }
      // Sizzling pure white core
      for (let i = 0; i < pts.length - 1; i++) {
        drawSeg(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 2, '#ffffff');
      }
      // Impact starburst base
      pxCircle(ctx, 18, 90, 5, '#ffe066');
      pxCircle(ctx, 18, 90, 2.5, '#ffffff');
    });
    return toPixelTexture(canvas);
  });

  // 3. RAZOR LEAF (2-frame 24x24 curved emerald pixel leaf blade!)
  const razorLeaf: THREE.CanvasTexture[] = [0, 1].map((f) => {
    const { canvas, ctx } = makePixelCanvas(24, 24);
    drawOutlinedPixels(ctx, 24, 24, '#11381b', () => {
      for (let i = 0; i < 16; i++) {
        const x = 4 + i;
        const y = f === 0 ? Math.round(16 - i * 0.55) : Math.round(8 + i * 0.55);
        const w = Math.max(1, Math.round(Math.sin((i / 15) * Math.PI) * 5));
        ctx.fillStyle = '#2f9e44';
        ctx.fillRect(x, y - w, 2, w * 2 + 1);
        ctx.fillStyle = '#69db7c';
        ctx.fillRect(x, y - Math.max(0, w - 1), 1, Math.max(1, w));
        ctx.fillStyle = '#d3f9d8';
        ctx.fillRect(x, y, 1, 1);
      }
    });
    return toPixelTexture(canvas);
  });

  // 4. SHADOW STAR / SHADOW BALL (3-frame 32x32 swirling dark-void orb with violet flames!)
  const shadowStar: THREE.CanvasTexture[] = [0, 1, 2].map((f) => {
    const { canvas, ctx } = makePixelCanvas(32, 32);
    drawOutlinedPixels(ctx, 32, 32, '#1b0729', () => {
      // Swirling outer phantom wisps
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 + f * 0.7;
        pxCircle(ctx, 16 + Math.cos(a) * 9.5, 16 + Math.sin(a) * 9.5, 2.8, '#ae3ec9');
      }
      pxCircle(ctx, 16, 16, 8.8, '#7950f2');
      pxCircle(ctx, 16, 16, 6.8, '#3b1557');
      pxCircle(ctx, 16, 16, 4.4, '#1b0729');
      // Bright spectral crescent glint
      pxRing(ctx, 15, 15, 7.2, 5.8, '#e599f7');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(11 + f, 10, 2, 2);
      ctx.fillRect(20 - f, 20, 2, 2);
    });
    return toPixelTexture(canvas);
  });

  // 5. DRAGON PULSE (3-frame 44x44 colossal draconic cyan/indigo energy blast!)
  const dragonPulse: THREE.CanvasTexture[] = [0, 1, 2].map((f) => {
    const { canvas, ctx } = makePixelCanvas(44, 44);
    drawOutlinedPixels(ctx, 44, 44, '#101b42', () => {
      // Roaring draconic energy spikes
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + f * 0.45;
        pxCircle(ctx, 22 + Math.cos(a) * 14, 22 + Math.sin(a) * 14, 4.5, '#5c7cfa');
        pxCircle(ctx, 22 + Math.cos(a) * 11, 22 + Math.sin(a) * 11, 3.5, '#3bc9db');
      }
      pxCircle(ctx, 22, 22, 13.5, '#364fc7');
      pxCircle(ctx, 22, 22, 10.5, '#22b8cf');
      pxCircle(ctx, 22, 22, 7.2, '#99e9f2');
      pxCircle(ctx, 22, 22, 4.2, '#ffffff');
    });
    return toPixelTexture(canvas);
  });

  // 6. SWIFT STAR (2-frame 24x24 iconic golden Pokémon Swift Star!)
  const swiftStar: THREE.CanvasTexture[] = [0, 1].map((f) => {
    const { canvas, ctx } = makePixelCanvas(24, 24);
    drawOutlinedPixels(ctx, 24, 24, '#663c00', () => {
      const cx = 12;
      const cy = 12;
      const rot = f * 0.35;
      for (let y = 2; y < 22; y++) {
        for (let x = 2; x < 22; x++) {
          const dx = x - cx;
          const dy = y - cy;
          const dist = Math.hypot(dx, dy);
          const ang = Math.atan2(dy, dx) + rot;
          const starR = 5.4 + Math.cos(ang * 5) * 4.0;
          if (dist <= starR) {
            ctx.fillStyle = dist < 3.2 ? '#ffffff' : dist < 5.6 ? '#fff3bf' : '#ffd43b';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    });
    return toPixelTexture(canvas);
  });

  // 7. HEAL BELL (2-frame 28x28 golden pixel bell + musical note shimmer!)
  const healBell: THREE.CanvasTexture[] = [0, 1].map((f) => {
    const { canvas, ctx } = makePixelCanvas(28, 28);
    const tilt = f === 0 ? -1 : 1;
    drawOutlinedPixels(ctx, 28, 28, '#4d3300', () => {
      pxCircle(ctx, 14, 6, 2.2, '#ffd43b');
      // Bell dome
      for (let y = 7; y <= 19; y++) {
        const half = Math.round(3 + ((y - 7) / 12) * 6);
        ctx.fillStyle = '#fcc419';
        ctx.fillRect(14 + tilt - half, y, half * 2, 1);
        ctx.fillStyle = '#fff3bf';
        ctx.fillRect(14 + tilt - half + 2, y, 2, 1);
      }
      ctx.fillStyle = '#f08c00';
      ctx.fillRect(14 + tilt - 9, 19, 18, 2);
      pxCircle(ctx, 14 - tilt, 22, 2.2, '#ffe066');
      // Emerald sparkle accents
      ctx.fillStyle = '#69db7c';
      ctx.fillRect(3, 8 + f * 2, 2, 2);
      ctx.fillRect(23, 10 - f * 2, 2, 2);
    });
    return toPixelTexture(canvas);
  });

  // 8. ENEMY HAZARD ORB (2-frame 24x24 crimson danger orb!)
  const enemyOrb: THREE.CanvasTexture[] = [0, 1].map((f) => {
    const { canvas, ctx } = makePixelCanvas(24, 24);
    drawOutlinedPixels(ctx, 24, 24, '#2b0505', () => {
      pxCircle(ctx, 12, 12, 7.2 + f * 0.6, '#e03131');
      pxCircle(ctx, 12, 12, 4.6, '#ff8787');
      pxCircle(ctx, 11, 11, 2.2, '#ffffff');
    });
    return toPixelTexture(canvas);
  });

  // 9. GROUND SHOCKWAVE & RUNE DECALS (64x64 crisp pixel rings!)
  const makePixelWaveDecal = (
    outerCol: string,
    midCol: string,
    innerCol: string,
    speckleCol: string,
    spokes = 0,
  ): THREE.CanvasTexture => {
    const { canvas, ctx } = makePixelCanvas(64, 64);
    pxRing(ctx, 32, 32, 30, 25, outerCol);
    pxRing(ctx, 32, 32, 26, 21, midCol);
    pxRing(ctx, 32, 32, 22, 19, innerCol);
    // Pixel froth / spark speckles along rim
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI * 2) / 24;
      const r = 24 + (i % 3) * 2;
      ctx.fillStyle = speckleCol;
      ctx.fillRect(Math.round(32 + Math.cos(a) * r), Math.round(32 + Math.sin(a) * r), 2, 2);
    }
    if (spokes > 0) {
      ctx.fillStyle = innerCol;
      for (let i = 0; i < spokes; i++) {
        const a = (i * Math.PI * 2) / spokes;
        for (let r = 10; r < 27; r += 2) {
          ctx.fillRect(Math.round(32 + Math.cos(a) * r), Math.round(32 + Math.sin(a) * r), 2, 2);
        }
      }
    }
    return toPixelTexture(canvas);
  };

  const waterWaveDecal = makePixelWaveDecal('#1864ab', '#339af0', '#a5d8ff', '#ffffff', 0);
  const electricRingDecal = makePixelWaveDecal('#e67700', '#ffd43b', '#ffffff', '#fff3bf', 8);
  const fireBlastDecal = makePixelWaveDecal('#c92a2a', '#fd7e14', '#ffe066', '#ffffff', 6);
  const healCircleDecal = makePixelWaveDecal('#2b8a3e', '#51cf66', '#d3f9d8', '#ffe066', 4);
  const arcaneRingDecal = makePixelWaveDecal('#5f3dc4', '#ae3ec9', '#eebefa', '#ffffff', 6);

  // Soft radial additive glow texture (used for ground lighting & halo bloom!)
  const softGlow = (() => {
    const { canvas, ctx } = makePixelCanvas(32, 32);
    const grad = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
    grad.addColorStop(0, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.4, 'rgba(255,255,255,0.45)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 32, 32);
    return toPixelTexture(canvas);
  })();

  // 10. IMPACT BURST SPRITES (4-frame 32x32 pixel explosion / hit nova!)
  const explosionBurst: THREE.CanvasTexture[] = [0, 1, 2, 3].map((f) => {
    const { canvas, ctx } = makePixelCanvas(32, 32);
    drawOutlinedPixels(ctx, 32, 32, '#3d1008', () => {
      if (f === 0) {
        pxCircle(ctx, 16, 16, 8, '#ffffff');
        pxCircle(ctx, 16, 16, 5, '#ffe066');
      } else if (f === 1) {
        pxCircle(ctx, 16, 16, 12, '#ff922b');
        pxCircle(ctx, 16, 16, 8, '#ffe066');
        pxCircle(ctx, 16, 16, 4.5, '#ffffff');
      } else if (f === 2) {
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3;
          pxCircle(ctx, 16 + Math.cos(a) * 8, 16 + Math.sin(a) * 8, 5, '#e8590c');
          pxCircle(ctx, 16 + Math.cos(a) * 6, 16 + Math.sin(a) * 6, 3, '#ffd43b');
        }
      } else {
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3 + 0.4;
          pxCircle(ctx, 16 + Math.cos(a) * 10, 16 + Math.sin(a) * 10, 3.2, '#adb5bd');
        }
      }
    });
    return toPixelTexture(canvas);
  });

  // 11. SLASH SPARK (2-frame 28x28 crisp anime pixel diagonal slash arc!)
  const slashSpark: THREE.CanvasTexture[] = [0, 1].map((f) => {
    const { canvas, ctx } = makePixelCanvas(28, 28);
    drawOutlinedPixels(ctx, 28, 28, '#164a22', () => {
      for (let i = 0; i < 20; i++) {
        const x = 4 + i;
        const y = f === 0 ? 23 - i : 4 + i;
        const t = Math.max(1, Math.round(Math.sin((i / 19) * Math.PI) * 4));
        ctx.fillStyle = '#51cf66';
        ctx.fillRect(x, y - t, 2, t * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x, y, 2, 1);
      }
    });
    return toPixelTexture(canvas);
  });

  // 12. MICRO PIXEL PARTICLE SPRITES (16x16)
  const makeMicroSprite = (outline: string, paint: (ctx: CanvasRenderingContext2D) => void) => {
    const { canvas, ctx } = makePixelCanvas(16, 16);
    drawOutlinedPixels(ctx, 16, 16, outline, () => paint(ctx));
    return toPixelTexture(canvas);
  };

  const electricSpark = makeMicroSprite('#5c3c00', (ctx) => {
    ctx.fillStyle = '#ffd43b';
    ctx.fillRect(7, 2, 2, 12);
    ctx.fillRect(2, 7, 12, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(6, 6, 4, 4);
  });

  const waterDrop = makeMicroSprite('#184070', (ctx) => {
    pxCircle(ctx, 8, 10, 3.6, '#339af0');
    ctx.fillStyle = '#339af0';
    ctx.fillRect(7, 4, 2, 4);
    ctx.fillStyle = '#d0ebff';
    ctx.fillRect(6, 9, 2, 2);
  });

  const emberPuff = makeMicroSprite('#5c1408', (ctx) => {
    pxCircle(ctx, 8, 8, 4, '#fd7e14');
    pxCircle(ctx, 8, 8, 2.2, '#fff3bf');
  });

  const shadowWisp = makeMicroSprite('#1b0729', (ctx) => {
    pxCircle(ctx, 8, 8, 4.2, '#9c36b5');
    pxCircle(ctx, 8, 8, 2, '#eebefa');
  });

  const healPlus = makeMicroSprite('#145224', (ctx) => {
    ctx.fillStyle = '#51cf66';
    ctx.fillRect(6, 3, 4, 10);
    ctx.fillRect(3, 6, 10, 4);
    ctx.fillStyle = '#d3f9d8';
    ctx.fillRect(7, 4, 2, 8);
  });

  const starGlint = makeMicroSprite('#5c3c00', (ctx) => {
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(7, 2, 2, 12);
    ctx.fillRect(2, 7, 12, 2);
    ctx.fillRect(5, 5, 6, 6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(7, 7, 2, 2);
  });

  const koPuff = makeMicroSprite('#343a40', (ctx) => {
    pxCircle(ctx, 6, 9, 3.4, '#e9ecef');
    pxCircle(ctx, 10, 8, 3.8, '#ffffff');
    pxCircle(ctx, 8, 6, 3, '#f8f9fa');
  });

  // 13. NEW ELEMENTAL PIXEL PROJECTILE SPRITES (Ice / Rock / Fighting / Poison / Fairy / Psychic!)
  const iceCrystal: THREE.CanvasTexture[] = [0, 1, 2].map((f) => {
    const { canvas, ctx } = makePixelCanvas(28, 28);
    drawOutlinedPixels(ctx, 28, 28, '#0b3c5d', () => {
      // Diamond faceted glacial spear/crystal
      for (let y = 3; y < 25; y++) {
        const half = Math.max(1, Math.round((1 - Math.abs(y - 14) / 11) * 7.5));
        ctx.fillStyle = y < 14 ? '#66d9e8' : '#22b8cf';
        ctx.fillRect(14 - half, y, half * 2, 1);
        ctx.fillStyle = '#c5f6fa';
        ctx.fillRect(14 - Math.max(1, Math.floor(half * 0.6)), y, Math.max(1, Math.floor(half * 0.8)), 1);
      }
      // Side crystalline spikes
      ctx.fillStyle = '#e3fafc';
      ctx.fillRect(4 + f, 13, 4, 2);
      ctx.fillRect(20 - f, 13, 4, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(12, 7 + f * 2, 3, 4);
    });
    return toPixelTexture(canvas);
  });

  const rockBoulder: THREE.CanvasTexture[] = [0, 1].map((f) => {
    const { canvas, ctx } = makePixelCanvas(28, 28);
    drawOutlinedPixels(ctx, 28, 28, '#2b1d0e', () => {
      pxCircle(ctx, 14, 14, 9.5, '#8c6239');
      pxCircle(ctx, 11 + f, 11, 5.5, '#b07d3b');
      pxCircle(ctx, 17 - f, 17, 5.0, '#6e4a27');
      // Facet highlights & cracks
      ctx.fillStyle = '#e6c28b';
      ctx.fillRect(9 + f, 8, 5, 3);
      ctx.fillRect(8, 12, 3, 2);
      ctx.fillStyle = '#3d2814';
      ctx.fillRect(14, 11, 2, 6);
      ctx.fillRect(12, 16, 6, 2);
    });
    return toPixelTexture(canvas);
  });

  const fightingFist: THREE.CanvasTexture[] = [0, 1].map((f) => {
    const { canvas, ctx } = makePixelCanvas(30, 30);
    drawOutlinedPixels(ctx, 30, 30, '#4a0c0c', () => {
      // Shockwave energy aura behind punch
      pxRing(ctx, 15, 15, 12.5, 9.5, f === 0 ? '#ffa94d' : '#ff6b6b');
      // Stylized anime knuckle impact
      pxCircle(ctx, 15, 16, 8.2, '#e03131');
      ctx.fillStyle = '#ff8787';
      ctx.fillRect(9, 9 + f, 3, 5);
      ctx.fillRect(13, 8 + f, 3, 6);
      ctx.fillRect(17, 9 + f, 3, 5);
      ctx.fillRect(20, 11 + f, 3, 4);
      pxCircle(ctx, 14, 17, 4.5, '#ffe3e3');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(12, 14, 4, 3);
    });
    return toPixelTexture(canvas);
  });

  const poisonGlob: THREE.CanvasTexture[] = [0, 1, 2].map((f) => {
    const { canvas, ctx } = makePixelCanvas(28, 28);
    drawOutlinedPixels(ctx, 28, 28, '#2b0938', () => {
      pxCircle(ctx, 14, 15, 8.8, '#862e9c');
      pxCircle(ctx, 10 + f, 10, 4.2, '#ae3ec9');
      pxCircle(ctx, 19 - f, 12, 3.6, '#7048e8');
      pxCircle(ctx, 14, 16, 5.2, '#da77f2');
      // Toxic neon green bubbles
      pxCircle(ctx, 11, 13 + (f % 2), 2.2, '#94d82d');
      pxCircle(ctx, 17, 17 - (f % 2), 1.8, '#d8f5a2');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(10, 12, 2, 1);
    });
    return toPixelTexture(canvas);
  });

  const fairyHeart: THREE.CanvasTexture[] = [0, 1].map((f) => {
    const { canvas, ctx } = makePixelCanvas(26, 26);
    drawOutlinedPixels(ctx, 26, 26, '#5c1038', () => {
      // Sparkling fairy star-heart core
      pxCircle(ctx, 9, 10, 4.6, '#f06595');
      pxCircle(ctx, 17, 10, 4.6, '#f06595');
      for (let y = 11; y <= 20; y++) {
        const half = Math.max(1, Math.round((20 - y) * 0.92));
        ctx.fillStyle = y < 15 ? '#faa2c1' : '#f06595';
        ctx.fillRect(13 - half, y, half * 2, 1);
      }
      ctx.fillStyle = '#fff0f6';
      ctx.fillRect(8, 8, 3, 2);
      // Twinkling gold pixie dust corners
      ctx.fillStyle = '#ffe066';
      ctx.fillRect(3 + f, 5, 2, 2);
      ctx.fillRect(21 - f, 17, 2, 2);
    });
    return toPixelTexture(canvas);
  });

  const psychicRing: THREE.CanvasTexture[] = [0, 1, 2].map((f) => {
    const { canvas, ctx } = makePixelCanvas(30, 30);
    drawOutlinedPixels(ctx, 30, 30, '#3d0930', () => {
      pxRing(ctx, 15, 15, 11.5 + (f % 2), 9.0, '#e64980');
      pxRing(ctx, 15, 15, 8.2, 5.8, '#f783ac');
      pxCircle(ctx, 15, 15, 4.5, '#fcc2d7');
      pxCircle(ctx, 15, 15, 2.2, '#ffffff');
    });
    return toPixelTexture(canvas);
  });

  // Water Surge Orb (3-frame 30x30 swirling sapphire tide orb + seafoam crest!)
  const waterWave: THREE.CanvasTexture[] = [0, 1, 2].map((f) => {
    const { canvas, ctx } = makePixelCanvas(30, 30);
    drawOutlinedPixels(ctx, 30, 30, '#0b2c5c', () => {
      pxCircle(ctx, 15, 15, 9.5, '#1971c2');
      pxCircle(ctx, 15, 15, 7.6, '#339af0');
      pxRing(ctx, 15, 15, 10.6, 8.4, '#74c0fc');
      // Orbiting foam droplets
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2 + f * 0.72;
        pxCircle(ctx, 15 + Math.cos(a) * 9.8, 15 + Math.sin(a) * 9.8, 2.4, '#a5d8ff');
      }
      pxCircle(ctx, 14, 14, 4.4, '#d0ebff');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(11 + f, 10, 4, 2);
      ctx.fillRect(10, 12, 2, 3);
    });
    return toPixelTexture(canvas);
  });

  // Electric Plasma Orb (3-frame 30x30 crackling golden sphere with jagged lightning spikes!)
  const electricOrb: THREE.CanvasTexture[] = [0, 1, 2].map((f) => {
    const { canvas, ctx } = makePixelCanvas(30, 30);
    drawOutlinedPixels(ctx, 30, 30, '#5c3c00', () => {
      // Crackling outer lightning spikes
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3 + f * 0.52;
        for (let r = 7; r <= 12; r++) {
          const jitter = r > 9 ? (k % 2 === 0 ? 1 : -1) : 0;
          ctx.fillStyle = r > 10 ? '#ffffff' : '#ffd43b';
          ctx.fillRect(Math.round(15 + Math.cos(a) * r + jitter), Math.round(15 + Math.sin(a) * r), 2, 2);
        }
      }
      pxCircle(ctx, 15, 15, 8.2, '#fab005');
      pxCircle(ctx, 15, 15, 6.2, '#ffe066');
      pxCircle(ctx, 15, 15, 3.6, '#ffffff');
    });
    return toPixelTexture(canvas);
  });

  // Wind Crescent / Air Slash (2-frame 30x30 razor-sharp sky-blue & pure-white vacuum blade!)
  const windCrescent: THREE.CanvasTexture[] = [0, 1].map((f) => {
    const { canvas, ctx } = makePixelCanvas(30, 30);
    drawOutlinedPixels(ctx, 30, 30, '#14446b', () => {
      const cx = 15;
      const cy = 15;
      const rotOff = f * 0.45;
      for (let y = 3; y < 27; y++) {
        for (let x = 3; x < 27; x++) {
          const dx = x - cx;
          const dy = y - cy;
          const d = Math.hypot(dx, dy);
          const ang = Math.atan2(dy, dx) + rotOff;
          // Twin sweeping cyclone blades
          const arcMask = Math.cos(ang * 2) > -0.15;
          if (d >= 5.2 && d <= 11.8 && arcMask) {
            ctx.fillStyle = d > 9.4 ? '#ffffff' : d > 7.4 ? '#a5d8ff' : '#4dabf7';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
      pxCircle(ctx, 15, 15, 3.2, '#e7f5ff');
    });
    return toPixelTexture(canvas);
  });

  // Steel Chrome Flash Star / Gear (2-frame 28x28 gleaming metallic shuriken blade!)
  const steelGear: THREE.CanvasTexture[] = [0, 1].map((f) => {
    const { canvas, ctx } = makePixelCanvas(28, 28);
    drawOutlinedPixels(ctx, 28, 28, '#212529', () => {
      const cx = 14;
      const cy = 14;
      const rot = f * (Math.PI / 4);
      for (let y = 2; y < 26; y++) {
        for (let x = 2; x < 26; x++) {
          const dx = x - cx;
          const dy = y - cy;
          const d = Math.hypot(dx, dy);
          const a = Math.atan2(dy, dx) + rot;
          const starR = 6.2 + Math.cos(a * 4) * 4.4;
          if (d <= starR) {
            ctx.fillStyle = d < 3.4 ? '#ffffff' : d < 6.4 ? '#dee2e6' : '#868e96';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
      pxCircle(ctx, 14, 14, 2.8, '#a5d8ff');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(13, 13, 2, 2);
    });
    return toPixelTexture(canvas);
  });

  // Bug Neon Sonic Pulse (3-frame 28x28 vibrant chartreuse-lime wave rings + stinger spark!)
  const bugPulse: THREE.CanvasTexture[] = [0, 1, 2].map((f) => {
    const { canvas, ctx } = makePixelCanvas(28, 28);
    drawOutlinedPixels(ctx, 28, 28, '#223d06', () => {
      pxRing(ctx, 14, 14, 10.6 + (f % 2), 8.2, '#74b816');
      pxRing(ctx, 14, 14, 7.6, 5.4, '#a9e34b');
      pxCircle(ctx, 14, 14, 4.2, '#d8f5a2');
      pxCircle(ctx, 14, 14, 2.0, '#ffffff');
      ctx.fillStyle = '#f4fce3';
      ctx.fillRect(4 + f, 13, 3, 2);
      ctx.fillRect(21 - f, 13, 3, 2);
    });
    return toPixelTexture(canvas);
  });

  // Aura Sphere (3-frame 30x30 iconic cobalt-cyan Hadouken plasma orb with orbiting aura filaments!)
  const auraSphere: THREE.CanvasTexture[] = [0, 1, 2].map((f) => {
    const { canvas, ctx } = makePixelCanvas(30, 30);
    drawOutlinedPixels(ctx, 30, 30, '#0c1f54', () => {
      for (let k = 0; k < 5; k++) {
        const a = (k * Math.PI * 2) / 5 + f * 0.62;
        pxCircle(ctx, 15 + Math.cos(a) * 9.8, 15 + Math.sin(a) * 9.8, 2.3, '#4dabf7');
      }
      pxCircle(ctx, 15, 15, 9.2, '#1c7ed6');
      pxCircle(ctx, 15, 15, 7.2, '#339af0');
      pxRing(ctx, 15, 15, 8.6, 6.8, '#74c0fc');
      pxCircle(ctx, 15, 15, 4.8, '#c5f6fa');
      pxCircle(ctx, 14 + (f % 2), 14, 2.6, '#ffffff');
    });
    return toPixelTexture(canvas);
  });

  const iceFrostDecal = makePixelWaveDecal('#0b7285', '#22b8cf', '#c5f6fa', '#ffffff', 6);

  // Jagged tectonic earth crater fissure decal (64x64) for Earthquake, Stone Edge & Ground/Rock moves!
  const groundCraterDecal = (() => {
    const { canvas, ctx } = makePixelCanvas(64, 64);
    pxRing(ctx, 32, 32, 30, 24, '#5c3d1e');
    pxRing(ctx, 32, 32, 25, 20, '#b07d3b');
    pxRing(ctx, 32, 32, 19, 16, '#e6ccb2');
    // Jagged radial tectonic fissures
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + (i % 2) * 0.16;
      for (let r = 6; r < 29; r++) {
        const jag = Math.sin(r * 0.55 + i) * 2.2;
        const px = Math.round(32 + Math.cos(a) * r - Math.sin(a) * jag);
        const py = Math.round(32 + Math.sin(a) * r + Math.cos(a) * jag);
        ctx.fillStyle = r < 14 ? '#3d2511' : '#7f4f24';
        ctx.fillRect(px, py, 2, 2);
        if (r % 5 === 0) {
          ctx.fillStyle = '#ffe8cc';
          ctx.fillRect(px + 1, py - 1, 2, 2);
        }
      }
    }
    pxCircle(ctx, 32, 32, 7, '#3d2511');
    pxRing(ctx, 32, 32, 8.5, 6.5, '#d9822b');
    return toPixelTexture(canvas);
  })();

  // Bubbling toxic violet-lime sludge pool decal (64x64) for Sludge Bomb, Toxic & Poison moves!
  const poisonPoolDecal = (() => {
    const { canvas, ctx } = makePixelCanvas(64, 64);
    pxRing(ctx, 32, 32, 30, 23, '#4a1263');
    pxRing(ctx, 32, 32, 24, 17, '#862e9c');
    pxRing(ctx, 32, 32, 18, 13, '#ae3ec9');
    // Toxic neon chartreuse acid bubbles scattered in the sludge
    const bubbles: [number, number, number][] = [
      [18, 22, 3.8],
      [44, 19, 4.2],
      [22, 44, 4.0],
      [46, 40, 3.4],
      [32, 14, 3.0],
      [33, 49, 3.2],
      [32, 32, 4.6],
    ];
    for (const [bx, by, br] of bubbles) {
      pxCircle(ctx, bx, by, br, '#94d82d');
      pxCircle(ctx, bx - 0.8, by - 0.8, br * 0.55, '#d8f5a2');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(bx - 1), Math.round(by - 1), 1, 1);
    }
    return toPixelTexture(canvas);
  })();

  const iceShard = makeMicroSprite('#0b3c5d', (ctx) => {
    ctx.fillStyle = '#66d9e8';
    ctx.fillRect(7, 2, 2, 12);
    ctx.fillRect(5, 5, 6, 6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(7, 4, 2, 6);
  });

  const leafPetal = makeMicroSprite('#11381b', (ctx) => {
    ctx.fillStyle = '#40c057';
    ctx.fillRect(5, 4, 6, 7);
    ctx.fillRect(4, 6, 8, 4);
    ctx.fillStyle = '#b2f2bb';
    ctx.fillRect(6, 5, 3, 4);
  });

  const heartSpark = makeMicroSprite('#5c1038', (ctx) => {
    ctx.fillStyle = '#f06595';
    ctx.fillRect(4, 5, 3, 3);
    ctx.fillRect(9, 5, 3, 3);
    ctx.fillRect(5, 7, 6, 3);
    ctx.fillRect(7, 10, 2, 2);
    ctx.fillStyle = '#fff0f6';
    ctx.fillRect(5, 5, 2, 2);
  });

  const sleepZzz = makeMicroSprite('#2b1957', (ctx) => {
    ctx.fillStyle = '#d0bfff';
    ctx.fillRect(4, 4, 8, 2);
    ctx.fillRect(9, 6, 2, 2);
    ctx.fillRect(7, 8, 2, 2);
    ctx.fillRect(5, 10, 2, 1);
    ctx.fillRect(4, 11, 8, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(5, 4, 6, 1);
  });

  // 15. HD-2D ORGANIC MULTI-VARIANT PIXEL-ART 3D ATTACK VFX TEXTURES
  // Uses deterministic per-pixel irregular hash noise + 4x4 Bayer dithering + 3 distinct sculpted
  // variants/frames per effect so attacks flicker organically with ZERO copy-paste stamp feel!
  const BAYER4 = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
  ];
  const pxHash = (x: number, y: number, seed: number): number => {
    let h = (Math.imul(x + 17, 374761393) + Math.imul(y + 31, 668265263) + Math.imul(seed + 7, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const organicPixelPass = (x: number, y: number, strength: number, seed: number): boolean => {
    const bayer = BAYER4[y & 3][x & 3] / 16;
    const jitter = (pxHash(x, y, seed) - 0.5) * 0.42;
    return strength + jitter > bayer;
  };

  // 15A. 3 Organic Jagged Pixel Shockwave Rings (32x32) — replaces smooth TorusGeometry donuts!
  const pixelShockwaveRings: THREE.CanvasTexture[] = [0, 1, 2].map((variant) => {
    const S = 32;
    const { canvas, ctx } = makePixelCanvas(S, S);
    const c = (S - 1) * 0.5;
    const p1 = variant * 2.17 + 0.4;
    const p2 = variant * 1.43 + 1.1;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const dx = x - c;
        const dy = y - c;
        const r = Math.hypot(dx, dy);
        const ang = Math.atan2(dy, dx);
        const organicWave =
          Math.sin(ang * (5 + variant) + p1) * 0.95 +
          Math.cos(ang * (9 - variant) - p2) * 0.6 +
          (pxHash(x, y, 100 + variant) - 0.5) * 1.15;
        const rOuter = 14.2 + organicWave * 0.65;
        const rCrest = 12.2 + organicWave * 0.48;
        const rInner = 7.8 + organicWave * 0.62;
        if (r <= rOuter && r >= rInner) {
          // Occasional natural micro-breaks in outer pixel rim so it feels hand-drawn, never stamped
          if (pxHash(x, y, 140 + variant) < 0.08 && Math.abs(r - rCrest) > 0.6) continue;
          if (Math.abs(r - rCrest) <= 0.85) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(x, y, 1, 1);
          } else if (r > rCrest) {
            const t = 1 - (r - rCrest) / Math.max(0.6, rOuter - rCrest);
            if (organicPixelPass(x, y, t * 0.82, 180 + variant)) {
              ctx.fillStyle = 'rgba(235,244,255,0.88)';
              ctx.fillRect(x, y, 1, 1);
            }
          } else {
            const t = (r - rInner) / Math.max(0.6, rCrest - rInner);
            if (organicPixelPass(x, y, t * 0.78, 220 + variant)) {
              ctx.fillStyle = t > 0.52 ? 'rgba(220,235,255,0.78)' : 'rgba(195,215,255,0.46)';
              ctx.fillRect(x, y, 1, 1);
            }
          }
        }
      }
    }
    // Irregular asymmetric flying spark pixels breaking off the wave crest
    for (let k = 0; k < 11; k++) {
      const a = pxHash(k, 1, 260 + variant) * Math.PI * 2;
      const rad = 13.0 + pxHash(k, 2, 260 + variant) * 2.5;
      const px = Math.max(0, Math.min(S - 1, Math.round(c + Math.cos(a) * rad)));
      const py = Math.max(0, Math.min(S - 1, Math.round(c + Math.sin(a) * rad)));
      ctx.fillStyle = k % 3 === 0 ? '#ffffff' : 'rgba(225,240,255,0.82)';
      ctx.fillRect(px, py, 1, 1);
    }
    return toPixelTexture(canvas);
  });

  // 15B. 3 Asymmetric Hand-Pixelated GBA/SNES Crescent Slash Arcs (36x36)
  const pixelSlashArcs: THREE.CanvasTexture[] = [0, 1, 2].map((variant) => {
    const S = 36;
    const { canvas, ctx } = makePixelCanvas(S, S);
    const c = (S - 1) * 0.5;
    const span = variant === 0 ? 1.32 : variant === 1 ? 1.18 : 1.42;
    const skew = (variant - 1) * 0.16;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const dx = x - c;
        const dy = y - c;
        const r = Math.hypot(dx, dy);
        const ang = Math.atan2(dy, dx) + skew;
        if (Math.abs(ang) > span) continue;
        const arcEnv = Math.cos((ang / span) * (Math.PI * 0.5));
        const jag =
          Math.sin(ang * (7 + variant * 2)) * 0.65 + (pxHash(x, y, 310 + variant) - 0.5) * 1.1;
        const outerR = 16.0 + jag * 0.35;
        const thickness = (variant === 1 ? 1.0 + arcEnv * 5.8 : 1.3 + arcEnv * 7.6) + jag * 0.65;
        const innerR = outerR - thickness;
        if (r <= outerR && r >= innerR) {
          const edgeDist = outerR - r;
          if (edgeDist <= 1.25 * arcEnv + 0.55) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(x, y, 1, 1);
          } else {
            const wake = 1 - edgeDist / Math.max(1, thickness);
            const strength = wake * (0.42 + arcEnv * 0.58);
            if (organicPixelPass(x, y, strength, 350 + variant)) {
              ctx.fillStyle = wake > 0.48 ? 'rgba(240,248,255,0.9)' : 'rgba(205,225,255,0.58)';
              ctx.fillRect(x, y, 1, 1);
            }
          }
        }
      }
    }
    // Scattered speed-spark flecks detaching irregularly from the crescent wake
    for (let k = 0; k < 10; k++) {
      const a = (pxHash(k, 3, 390 + variant) - 0.5) * span * 2.1 - skew;
      const rad = 11.5 + pxHash(k, 4, 390 + variant) * 5.4;
      const sx = Math.max(0, Math.min(S - 1, Math.round(c + Math.cos(a) * rad)));
      const sy = Math.max(0, Math.min(S - 1, Math.round(c + Math.sin(a) * rad)));
      ctx.fillStyle = k % 2 === 0 ? '#ffffff' : 'rgba(220,238,255,0.78)';
      ctx.fillRect(sx, sy, 1, 1);
    }
    return toPixelTexture(canvas);
  });

  // 15C. 3 Irregular Organic Pixel Spiral Cyclones (36x36)
  const pixelVortexSwirls: THREE.CanvasTexture[] = [0, 1, 2].map((variant) => {
    const S = 36;
    const { canvas, ctx } = makePixelCanvas(S, S);
    const c = (S - 1) * 0.5;
    const arms = variant === 2 ? 3 : 2;
    const twist = 0.42 + variant * 0.08;
    const phaseOff = variant * 1.9;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const dx = x - c;
        const dy = y - c;
        const r = Math.hypot(dx, dy);
        if (r < 4.0 || r > 16.6) continue;
        const ang = Math.atan2(dy, dx);
        const wobble = Math.sin(ang * 3 + r * 0.35 + phaseOff) * 0.45;
        const spiralPhase = (ang * arms + r * twist + phaseOff + wobble) % (Math.PI * 2);
        const normPhase = spiralPhase < 0 ? spiralPhase + Math.PI * 2 : spiralPhase;
        const band = Math.max(0, 1 - Math.abs(normPhase - Math.PI) / (1.05 + (variant === 1 ? 0.2 : 0)));
        const radialEnv = Math.sin(((r - 4.0) / 12.6) * Math.PI);
        const strength = band * radialEnv;
        if (strength > 0.64 && pxHash(x, y, 420 + variant) > 0.14) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(x, y, 1, 1);
        } else if (strength > 0.12 && organicPixelPass(x, y, strength * 1.08, 460 + variant)) {
          ctx.fillStyle = strength > 0.36 ? 'rgba(235,245,255,0.86)' : 'rgba(200,220,255,0.52)';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    return toPixelTexture(canvas);
  });

  // 15D. 3 Organic Broken-Rune Pixel Focus Rings (32x32)
  const pixelRuneRings: THREE.CanvasTexture[] = [0, 1, 2].map((variant) => {
    const S = 32;
    const { canvas, ctx } = makePixelCanvas(S, S);
    const c = (S - 1) * 0.5;
    const segCount = variant === 0 ? 12 : variant === 1 ? 16 : 10;
    const rotOff = variant * 0.72;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const dx = x - c;
        const dy = y - c;
        const r = Math.hypot(dx, dy);
        const ang = Math.atan2(dy, dx) + rotOff;
        const seg = Math.floor((((ang + Math.PI * 3) % (Math.PI * 2)) / (Math.PI * 2)) * segCount);
        const isGap = pxHash(seg, variant, 500) < 0.28;
        const rJag = (pxHash(x, y, 520 + variant) - 0.5) * 0.85;
        if (!isGap && r + rJag >= 11.4 && r + rJag <= 14.3) {
          if (Math.abs(r - 12.9) <= 0.62) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(x, y, 1, 1);
          } else if (organicPixelPass(x, y, 0.7, 540 + variant)) {
            ctx.fillStyle = 'rgba(230,242,255,0.82)';
            ctx.fillRect(x, y, 1, 1);
          }
        } else if (r >= 7.8 && r <= 9.6 && seg % 2 === variant % 2 && organicPixelPass(x, y, 0.65, 560 + variant)) {
          ctx.fillStyle = 'rgba(220,238,255,0.7)';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    // Irregular glowing pixel rune pips around perimeter
    const pipCount = 4 + variant;
    for (let k = 0; k < pipCount; k++) {
      const a = (k * Math.PI * 2) / pipCount + rotOff;
      const cx = Math.round(c + Math.cos(a) * 13.0);
      const cy = Math.round(c + Math.sin(a) * 13.0);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 1, cy, 3, 1);
      ctx.fillRect(cx, cy - 1, 1, 3);
    }
    return toPixelTexture(canvas);
  });

  // 15E. Tactical Pixel Target / Danger Reticle (32x32)
  const pixelReticleRing = (() => {
    const S = 32;
    const { canvas, ctx } = makePixelCanvas(S, S);
    const c = (S - 1) * 0.5;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const dx = x - c;
        const dy = y - c;
        const r = Math.hypot(dx, dy);
        const ang = Math.atan2(dy, dx);
        const dash = Math.floor(((ang + Math.PI) / (Math.PI * 2)) * 20) % 2 === 0;
        if (r >= 12.2 && r <= 14.6 && dash) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(x, y, 1, 1);
        } else if (r < 12.0 && organicPixelPass(x, y, 0.14, 590)) {
          ctx.fillStyle = 'rgba(255,255,255,0.42)';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(15, 1, 2, 5);
    ctx.fillRect(15, 26, 2, 5);
    ctx.fillRect(1, 15, 5, 2);
    ctx.fillRect(26, 15, 5, 2);
    ctx.fillRect(15, 15, 2, 2);
    return toPixelTexture(canvas);
  })();

  // 15F. 3 Flickering Organic Crackling Pixel Energy Beam Ribbons (20x48) — animated during beams!
  const pixelBeamRibbons: THREE.CanvasTexture[] = [0, 1, 2].map((frame) => {
    const W = 20;
    const H = 48;
    const { canvas, ctx } = makePixelCanvas(W, H);
    const cx = (W - 1) * 0.5;
    for (let y = 0; y < H; y++) {
      const endFade = Math.min(1, Math.min(y + 1, H - y) / 4);
      const jitter =
        Math.sin(y * 0.55 + frame * 2.1) * 1.45 + (pxHash(y, frame, 610) - 0.5) * 1.65;
      const pulseW =
        4.6 + Math.sin(y * 0.38 - frame * 1.8) * 1.6 + pxHash(y, frame, 630) * 2.1;
      for (let x = 0; x < W; x++) {
        const d = Math.abs(x - (cx + jitter * 0.42));
        if (d <= pulseW) {
          if (d <= 1.85 + pxHash(x, y, 650 + frame) * 0.7) {
            ctx.fillStyle = endFade > 0.45 ? '#ffffff' : 'rgba(255,255,255,0.72)';
            ctx.fillRect(x, y, 1, 1);
          } else {
            const t = (1 - (d - 1.9) / Math.max(1, pulseW - 1.9)) * endFade;
            if (organicPixelPass(x, y, t * 0.92, 670 + frame)) {
              ctx.fillStyle = t > 0.48 ? 'rgba(240,248,255,0.92)' : 'rgba(210,230,255,0.62)';
              ctx.fillRect(x, y, 1, 1);
            }
          }
        }
      }
      // Irregular crackling sparks jumping off beam sides
      if (pxHash(y, 9, 690 + frame) < 0.26) {
        const side = pxHash(y, 10, 690 + frame) < 0.5 ? -1 : 1;
        const sx = Math.max(0, Math.min(W - 1, Math.round(cx + side * (pulseW + 0.8 + pxHash(y, 11, 690 + frame) * 2.2))));
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx, y, 1, 1);
      }
    }
    return toPixelTexture(canvas);
  });

  // 15G. 3 Flickering Organic Pixel Comet Tails (16x36) — animated behind projectiles & meteors!
  const pixelCometTails: THREE.CanvasTexture[] = [0, 1, 2].map((frame) => {
    const W = 16;
    const H = 36;
    const { canvas, ctx } = makePixelCanvas(W, H);
    const cx = (W - 1) * 0.5;
    for (let y = 0; y < H; y++) {
      const prog = y / (H - 1);
      const life = 1 - prog;
      const sway = Math.sin(y * 0.42 + frame * 2.2) * (0.4 + prog * 1.4);
      const halfW = 0.8 + life * 4.6 + (pxHash(y, frame, 710) - 0.5) * 1.6;
      for (let x = 0; x < W; x++) {
        const d = Math.abs(x - (cx + sway));
        if (d <= halfW) {
          const core = (1 - d / Math.max(0.75, halfW)) * life;
          if (core > 0.62) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(x, y, 1, 1);
          } else if (core > 0.06 && organicPixelPass(x, y, core * 1.18, 730 + frame)) {
            ctx.fillStyle = core > 0.34 ? 'rgba(240,248,255,0.88)' : 'rgba(205,225,255,0.55)';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
      // Loose trailing pixel ember flecks
      if (prog > 0.32 && pxHash(y, 4, 750 + frame) < 0.34) {
        const fx = Math.max(0, Math.min(W - 1, Math.round(cx + (pxHash(y, 5, 750 + frame) - 0.5) * 8.5)));
        ctx.fillStyle = 'rgba(235,245,255,0.82)';
        ctx.fillRect(fx, y, 1, 1);
      }
    }
    return toPixelTexture(canvas);
  });

  // 15H. 3 Distinct Jagged Stepped Pixel Lightning Segments (20x40) — animated across chain arcs!
  const pixelLightningSegs: THREE.CanvasTexture[] = [0, 1, 2].map((variant) => {
    const W = 20;
    const H = 40;
    const { canvas, ctx } = makePixelCanvas(W, H);
    let lx = 9.5;
    for (let y = 0; y < H; y++) {
      if (y % (3 + (variant % 2)) === 0) {
        const targetX = y <= 2 || y >= H - 4 ? 9.5 : 3.5 + pxHash(y, variant, 780) * 12.0;
        lx = lx * 0.25 + targetX * 0.75;
      }
      const rx = Math.round(lx);
      for (let ox = -3; ox <= 3; ox++) {
        const px = rx + ox;
        if (px < 0 || px >= W) continue;
        const ad = Math.abs(ox);
        if (ad === 0 || (ad === 1 && pxHash(px, y, 800 + variant) > 0.25)) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(px, y, 1, 1);
        } else if (organicPixelPass(px, y, ad === 1 ? 0.85 : ad === 2 ? 0.58 : 0.24, 820 + variant)) {
          ctx.fillStyle = 'rgba(235,245,255,0.84)';
          ctx.fillRect(px, y, 1, 1);
        }
      }
      // Random jagged pixel micro-forks
      if (y > 6 && y < H - 8 && pxHash(y, 1, 840 + variant) < 0.1) {
        const dir = pxHash(y, 2, 840 + variant) < 0.5 ? 1 : -1;
        const flen = 3 + Math.floor(pxHash(y, 3, 840 + variant) * 4);
        for (let f = 1; f <= flen; f++) {
          const fx = rx + dir * f + (f > 2 ? (pxHash(y, f, 850) < 0.5 ? 0 : dir) : 0);
          const fy = y + f;
          if (fx >= 0 && fx < W && fy < H) {
            ctx.fillStyle = f <= 2 ? '#ffffff' : 'rgba(220,240,255,0.72)';
            ctx.fillRect(fx, fy, 1, 1);
          }
        }
      }
    }
    return toPixelTexture(canvas);
  });

  // 15I. 3 Organic Rising Pixel Energy Columns (24x40) — varied irregular streaks & rising pixel sparks!
  const pixelAuraColumns: THREE.CanvasTexture[] = [0, 1, 2].map((variant) => {
    const W = 24;
    const H = 40;
    const { canvas, ctx } = makePixelCanvas(W, H);
    for (let x = 0; x < W; x++) {
      const hVal = pxHash(x, variant, 880);
      const isBrightStreak = hVal > 0.62;
      const streakTop = Math.floor(pxHash(x, variant, 895) * 18);
      const streakBotGap = Math.floor(pxHash(x, variant, 905) * 5);
      for (let y = 0; y < H; y++) {
        if (y > H - 1 - streakBotGap && !isBrightStreak) continue;
        const vTopFade = Math.min(1, Math.max(0, (y - streakTop) / 11));
        const vBotFade = Math.min(1, (H - y) / 6);
        const baseStrength = (isBrightStreak ? 0.88 : 0.36) * vTopFade * vBotFade;
        if (baseStrength > 0.72 && pxHash(x, y, 915 + variant) > 0.16) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(x, y, 1, 1);
        } else if (baseStrength > 0.08 && organicPixelPass(x, y, baseStrength, 930 + variant)) {
          ctx.fillStyle = baseStrength > 0.4 ? 'rgba(240,248,255,0.84)' : 'rgba(205,225,255,0.48)';
          ctx.fillRect(x, y, 1, 1);
        }
      }
      if (isBrightStreak && streakTop >= 3) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x, streakTop - 2, 1, 2);
      }
    }
    const tex = toPixelTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.repeat.set(2, 1);
    return tex;
  });

  // 15J. Organic Pixelated Hex-Grid Shield Barrier Texture (32x32)
  const pixelBarrierDome = (() => {
    const S = 32;
    const { canvas, ctx } = makePixelCanvas(S, S);
    for (let y = 0; y < S; y++) {
      const rimStrength = y > S - 5 ? 0.9 : y < 3 ? 0.42 : 0.2;
      for (let x = 0; x < S; x++) {
        const gx = (x + (Math.floor(y / 6) % 2) * 4) % 8;
        const gy = y % 6;
        const onHexLine =
          (gy === 0 && gx >= 2 && gx <= 5) ||
          (gy === 3 && (gx === 0 || gx === 7)) ||
          (gy === 1 && (gx === 1 || gx === 6)) ||
          (gy === 2 && (gx === 1 || gx === 6)) ||
          (gy === 4 && (gx === 1 || gx === 6)) ||
          (gy === 5 && (gx === 2 || gx === 5));
        if (onHexLine && pxHash(x, y, 955) > 0.12) {
          ctx.fillStyle = pxHash(x, y, 960) > 0.68 ? '#ffffff' : 'rgba(235,246,255,0.84)';
          ctx.fillRect(x, y, 1, 1);
        } else if (organicPixelPass(x, y, rimStrength, 965)) {
          ctx.fillStyle = y > S - 5 ? 'rgba(255,255,255,0.88)' : 'rgba(215,238,255,0.46)';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    const tex = toPixelTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.repeat.set(3, 1);
    return tex;
  })();

  // 15K. 3 Distinct Asymmetric Pixel Manga Critical Starbursts (32x32)
  const pixelCritStars: THREE.CanvasTexture[] = [0, 1, 2].map((variant) => {
    const S = 32;
    const { canvas, ctx } = makePixelCanvas(S, S);
    const c = (S - 1) * 0.5;
    const tilt = (variant - 1) * 0.24;
    const cs = Math.cos(tilt);
    const sn = Math.sin(tilt);
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const rawDx = x - c;
        const rawDy = y - c;
        const dx = rawDx * cs - rawDy * sn;
        const dy = rawDx * sn + rawDy * cs;
        const r = Math.hypot(dx, dy);
        const rx = Math.abs((dx + dy) * 0.7071);
        const ry = Math.abs((dx - dy) * 0.7071);
        const diagRay = Math.min(rx, ry);
        const diagMax = Math.max(rx, ry);
        const cardRay = Math.min(Math.abs(dx), Math.abs(dy));
        const diagLen = variant === 1 ? 15.2 : 14.2;
        const cardLen = variant === 2 ? 13.0 : 9.8;
        const inDiag = diagMax <= diagLen && diagRay <= Math.max(0.55, (1 - diagMax / (diagLen + 0.8)) * 3.3);
        const inCard = r <= cardLen && cardRay <= Math.max(0.45, (1 - r / (cardLen + 0.8)) * 2.2);
        if (r <= 3.0 || (inDiag && diagRay <= 1.2)) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(x, y, 1, 1);
        } else if ((inDiag || inCard) && organicPixelPass(x, y, 0.82, 990 + variant)) {
          ctx.fillStyle = 'rgba(245,250,255,0.92)';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    for (let k = 0; k < 6; k++) {
      const a = pxHash(k, 1, 1020 + variant) * Math.PI * 2;
      const rad = 9.0 + pxHash(k, 2, 1020 + variant) * 5.8;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(c + Math.cos(a) * rad), Math.round(c + Math.sin(a) * rad), 1, 1);
    }
    return toPixelTexture(canvas);
  });

  // 15L. 3 Flickering Organic Pixel Energy Charge Orbs (28x28)
  const pixelChargeOrbs: THREE.CanvasTexture[] = [0, 1, 2].map((frame) => {
    const S = 28;
    const { canvas, ctx } = makePixelCanvas(S, S);
    const c = (S - 1) * 0.5;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const dx = x - c;
        const dy = y - c;
        const r = Math.hypot(dx, dy);
        const ang = Math.atan2(dy, dx) + frame * 0.42;
        const spike = Math.max(0, Math.cos(ang * (6 + frame))) * 3.8 + (pxHash(x, y, 1050 + frame) - 0.5) * 1.4;
        if (r <= 4.8) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(x, y, 1, 1);
        } else if (r <= 9.6 + spike) {
          const t = 1 - (r - 4.8) / Math.max(1, 4.8 + spike);
          if (organicPixelPass(x, y, t * 0.94, 1070 + frame)) {
            ctx.fillStyle = t > 0.45 ? 'rgba(245,250,255,0.94)' : 'rgba(210,235,255,0.66)';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    }
    return toPixelTexture(canvas);
  });

  // 15M. 3 Distinct Chunky GBA Pixel Energy Blades (20x36) — Swords Dance / Dragon Dance!
  const pixelEnergyBlades: THREE.CanvasTexture[] = [0, 1, 2].map((variant) => {
    const W = 20;
    const H = 36;
    const { canvas, ctx } = makePixelCanvas(W, H);
    const cx = 9;
    const bladeHalfMax = variant === 1 ? 2 : 3;
    for (let y = 2; y <= 25; y++) {
      const half = y < 8 ? Math.max(1, Math.floor((y - 1) * 0.55)) : bladeHalfMax;
      const curveShift = variant === 2 ? Math.round(Math.sin(y * 0.16) * 1.2) : 0;
      for (let ox = -half; ox <= half; ox++) {
        ctx.fillStyle = Math.abs(ox) <= 1 ? '#ffffff' : 'rgba(225,242,255,0.86)';
        ctx.fillRect(cx + ox + curveShift, y, 1, 1);
      }
      if (pxHash(y, variant, 1100) > 0.45 && y > 4) {
        ctx.fillStyle = 'rgba(210,235,255,0.58)';
        ctx.fillRect(cx - half - 1 + curveShift, y, 1, 1);
        ctx.fillRect(cx + half + 1 + curveShift, y, 1, 1);
      }
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - (variant === 1 ? 4 : 5), 26, variant === 1 ? 9 : 11, 2);
    ctx.fillStyle = 'rgba(235,245,255,0.92)';
    ctx.fillRect(cx - 1, 28, 3, 5);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 2, 33, 5, 2);
    return toPixelTexture(canvas);
  });

  cachedAtlas = {
    fireball,
    thunderbolt,
    razorLeaf,
    shadowStar,
    dragonPulse,
    swiftStar,
    healBell,
    enemyOrb,
    iceCrystal,
    rockBoulder,
    fightingFist,
    poisonGlob,
    fairyHeart,
    psychicRing,
    waterWave,
    electricOrb,
    windCrescent,
    steelGear,
    bugPulse,
    auraSphere,
    waterWaveDecal,
    electricRingDecal,
    fireBlastDecal,
    healCircleDecal,
    arcaneRingDecal,
    iceFrostDecal,
    groundCraterDecal,
    poisonPoolDecal,
    softGlow,
    explosionBurst,
    slashSpark,
    electricSpark,
    waterDrop,
    emberPuff,
    shadowWisp,
    healPlus,
    starGlint,
    koPuff,
    iceShard,
    leafPetal,
    heartSpark,
    sleepZzz,
    pixelShockwaveRings,
    pixelSlashArcs,
    pixelVortexSwirls,
    pixelRuneRings,
    pixelReticleRing,
    pixelBeamRibbons,
    pixelCometTails,
    pixelLightningSegs,
    pixelAuraColumns,
    pixelBarrierDome,
    pixelCritStars,
    pixelChargeOrbs,
    pixelEnergyBlades,
  };
  return cachedAtlas;
}
