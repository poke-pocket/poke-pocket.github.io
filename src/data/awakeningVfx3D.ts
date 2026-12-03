import * as THREE from 'three';
import { TERA_TYPE_META, type AwakeningKind, type TeraType18 } from './awakeningForms';

/**
 * Refined HD-2D Pixel-Art 3D Awakening & Alpha Aura Effects:
 * - Zero clunky floating cartoon stickers above heads!
 * - Mega / Primal / Bond: rotating prismatic ground rune ring + 3 tiny orbiting pixel energy motes.
 * - Gigantamax (G-Max): 3 sleek atmospheric crimson-magenta Dynamax pixel clouds high overhead + crimson ground ring.
 * - Terastallization: compact true-3D rotating faceted crystal diamond (Octahedron + crisp white crystal edges) + hexagonal prism ground ring + orbiting diamond sparkles.
 * - Alpha (Wild & Owned): menacing pulsing crimson ground aura ring + low orbiting crimson wisps (no goofy icon over the head!).
 */

const texCache = new Map<string, THREE.CanvasTexture>();

function makePixelTex(
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
): THREE.CanvasTexture {
  const cached = texCache.get(key);
  if (cached) return cached;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, w, h);
  draw(ctx);
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  texCache.set(key, tex);
  return tex;
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string) {
  ctx.fillStyle = col;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** Crisp 32x32 pixel-art rotating ground rune ring (tinted via material color) */
function getGroundRuneRingTex(style: 'rune' | 'hex' | 'storm'): THREE.CanvasTexture {
  return makePixelTex(`awake_ring:${style}`, 32, 32, (ctx) => {
    const cx = 15.5;
    const cy = 15.5;
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        const dx = x - cx;
        const dy = y - cy;
        const r = Math.hypot(dx, dy);
        if (style === 'hex') {
          // Crisp diamond/hex crystal floor sigil
          const ang = Math.atan2(dy, dx);
          const hexMod = Math.cos(((ang + Math.PI) % (Math.PI / 3)) - Math.PI / 6);
          const hr = r * hexMod;
          if ((hr >= 11.4 && hr <= 13.0) || (hr >= 8.2 && hr <= 9.1)) {
            px(ctx, x, y, 1, 1, hr >= 11.4 ? '#ffffff' : 'rgba(255,255,255,0.68)');
          }
        } else if (style === 'storm') {
          // Swirling segmented Dynamax / Alpha energy ring
          const ang = Math.atan2(dy, dx);
          const seg = Math.sin(ang * 6 + r * 0.45);
          if (r >= 12.2 && r <= 14.3 && seg > -0.35) {
            px(ctx, x, y, 1, 1, '#ffffff');
          } else if (r >= 9.0 && r <= 10.2 && seg < 0.25) {
            px(ctx, x, y, 1, 1, 'rgba(255,255,255,0.62)');
          }
        } else {
          // Clean double-band Mega / Primal pixel rune circle with 8 ticks
          const ang = Math.atan2(dy, dx);
          const tick = Math.abs(Math.sin(ang * 4)) < 0.16;
          if (r >= 13.0 && r <= 14.4) {
            px(ctx, x, y, 1, 1, '#ffffff');
          } else if (r >= 9.8 && r <= 10.8 && !tick) {
            px(ctx, x, y, 1, 1, 'rgba(255,255,255,0.65)');
          } else if (tick && r >= 10.2 && r <= 13.2) {
            px(ctx, x, y, 1, 1, '#ffffff');
          }
        }
      }
    }
  });
}

/** Delicate 9x9 crisp 4-point pixel sparkle mote (zero bulky border!) */
function getSparkleMoteTex(): THREE.CanvasTexture {
  return makePixelTex('awake_mote:star', 9, 9, (ctx) => {
    px(ctx, 4, 0, 1, 9, 'rgba(255,255,255,0.55)');
    px(ctx, 0, 4, 9, 1, 'rgba(255,255,255,0.55)');
    px(ctx, 4, 2, 1, 5, '#ffffff');
    px(ctx, 2, 4, 5, 1, '#ffffff');
    px(ctx, 3, 3, 3, 3, '#ffffff');
  });
}

/** Sleek 32x16 atmospheric crimson-magenta Dynamax cloud (layered pixel shading, no chunky black box) */
function getDynamaxCloudTex(): THREE.CanvasTexture {
  return makePixelTex('awake_gmax:cloud32', 32, 16, (ctx) => {
    // Subtle dark-burgundy soft pixel rim (authentic SwSh crimson storm cloud)
    px(ctx, 5, 8, 22, 5, '#4a061c');
    px(ctx, 8, 5, 16, 8, '#4a061c');
    px(ctx, 11, 3, 10, 6, '#4a061c');
    px(ctx, 2, 10, 28, 3, '#4a061c');
    // Deep crimson body
    px(ctx, 3, 10, 26, 2, '#b5173c');
    px(ctx, 6, 8, 20, 4, '#d61f47');
    px(ctx, 9, 6, 14, 5, '#f03e5c');
    px(ctx, 12, 4, 8, 4, '#ff4d6d');
    // Luminous magenta-pink Dynamax swirl highlights
    px(ctx, 7, 9, 7, 1, '#ff87c2');
    px(ctx, 13, 5, 6, 1, '#ffa8d8');
    px(ctx, 18, 8, 6, 1, '#ff6b9d');
    px(ctx, 11, 10, 10, 1, '#ff6b9d');
    px(ctx, 15, 6, 3, 1, '#fff0f6');
  });
}

const GROUND_DISC_GEO = new THREE.PlaneGeometry(1, 1);
const TERA_GEM_GEO = new THREE.OctahedronGeometry(0.21, 0);
const TERA_GEM_INNER_GEO = new THREE.OctahedronGeometry(0.11, 0);
const TERA_GEM_EDGES_GEO = new THREE.EdgesGeometry(TERA_GEM_GEO);

export interface AwakeningCrownHandle3D {
  group: THREE.Group;
  kind: AwakeningKind | 'alpha';
  groundRing?: THREE.Mesh;
  clouds?: THREE.Sprite[];
  motes?: THREE.Sprite[];
  teraGemGroup?: THREE.Group;
  teraGemMaterials?: THREE.Material[];
}

export function createAwakeningCrown3D(params: {
  kind: AwakeningKind | 'alpha';
  teraType?: TeraType18;
  auraHex?: number;
}): AwakeningCrownHandle3D {
  const { kind, teraType = 'normal', auraHex = 0xffd43b } = params;
  const group = new THREE.Group();

  const teraMeta = TERA_TYPE_META[teraType] ?? TERA_TYPE_META.normal;
  const primaryHex =
    kind === 'terastal'
      ? teraMeta.hex
      : kind === 'gmax'
        ? 0xff2a6d
        : kind === 'alpha'
          ? 0xff2a4b
          : auraHex;

  // 1. Crisp Rotating Pixel Ground Rune Ring (at y = 0.08 relative to entity base)
  const ringStyle = kind === 'terastal' ? 'hex' : kind === 'gmax' || kind === 'alpha' ? 'storm' : 'rune';
  const groundRing = new THREE.Mesh(
    GROUND_DISC_GEO,
    new THREE.MeshBasicMaterial({
      map: getGroundRuneRingTex(ringStyle),
      color: primaryHex,
      transparent: true,
      opacity: kind === 'alpha' ? 0.72 : 0.84,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  groundRing.rotation.x = -Math.PI / 2;
  groundRing.position.y = 0.08;
  group.add(groundRing);

  // 2. Gigantamax: 3 Sleek Atmospheric Crimson Clouds high overhead
  if (kind === 'gmax') {
    const cloudTex = getDynamaxCloudTex();
    const clouds: THREE.Sprite[] = [];
    for (let i = 0; i < 3; i++) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: cloudTex,
          transparent: true,
          opacity: 0.94,
          depthWrite: false,
        }),
      );
      sp.scale.set(1.15, 0.58, 1);
      group.add(sp);
      clouds.push(sp);
    }
    return { group, kind, groundRing, clouds };
  }

  // 3. Terastallization: Compact True-3D Faceted Rotating Crystal Diamond Gem + 3 Tiny Diamond Motes
  if (kind === 'terastal') {
    const teraGemGroup = new THREE.Group();
    const outerMat = new THREE.MeshBasicMaterial({
      color: teraMeta.hex,
      transparent: true,
      opacity: 0.76,
      depthWrite: false,
    });
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const edgeMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
    });
    const outerMesh = new THREE.Mesh(TERA_GEM_GEO, outerMat);
    outerMesh.scale.set(1.0, 1.48, 1.0);
    const innerMesh = new THREE.Mesh(TERA_GEM_INNER_GEO, innerMat);
    innerMesh.scale.set(1.0, 1.48, 1.0);
    const wire = new THREE.LineSegments(TERA_GEM_EDGES_GEO, edgeMat);
    wire.scale.set(1.02, 1.5, 1.02);
    teraGemGroup.add(outerMesh, innerMesh, wire);
    group.add(teraGemGroup);

    const moteTex = getSparkleMoteTex();
    const motes: THREE.Sprite[] = [];
    for (let i = 0; i < 3; i++) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: moteTex,
          color: i === 0 ? 0xffffff : teraMeta.hex,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      sp.scale.set(0.24, 0.24, 1);
      group.add(sp);
      motes.push(sp);
    }
    return {
      group,
      kind,
      groundRing,
      teraGemGroup,
      teraGemMaterials: [outerMat, innerMat, edgeMat],
      motes,
    };
  }

  // 4. Mega / Primal / Bond / Alpha: Delicate Orbiting Pixel Sparkle / Crimson Ember Motes (ZERO bulky head stickers!)
  const moteTex = getSparkleMoteTex();
  const moteCount = kind === 'alpha' ? 2 : 3;
  const megaPalette = [0xf783ac, 0x66d9e8, 0xffe066];
  const motes: THREE.Sprite[] = [];
  for (let i = 0; i < moteCount; i++) {
    const color =
      kind === 'mega'
        ? megaPalette[i % megaPalette.length]
        : kind === 'alpha'
          ? (i === 0 ? 0xff2a4b : 0xff6b6b)
          : (i === 0 ? 0xffffff : primaryHex);
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: moteTex,
        color,
        transparent: true,
        opacity: kind === 'alpha' ? 0.85 : 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    sp.scale.set(0.26, 0.26, 1);
    group.add(sp);
    motes.push(sp);
  }

  return { group, kind, groundRing, motes };
}

export function updateAwakeningCrown3D(
  handle: AwakeningCrownHandle3D,
  elapsed: number,
  x: number,
  y: number,
  z: number,
  worldScale: number,
  phaseOffset = 0,
): void {
  // Anchor group at the entity's ground base (x, y, z)
  handle.group.position.set(x, y, z);

  if (handle.groundRing) {
    const ringBase = Math.max(1.25, Math.min(3.8, worldScale * (handle.kind === 'gmax' ? 0.82 : 0.78)));
    const pulse = 1 + Math.sin(elapsed * 4.2 + phaseOffset) * 0.06;
    handle.groundRing.scale.setScalar(ringBase * pulse);
    handle.groundRing.rotation.z = elapsed * (handle.kind === 'alpha' ? -1.1 : 1.45) + phaseOffset;
  }

  if (handle.kind === 'gmax' && handle.clouds) {
    const cloudY = Math.max(2.4, Math.min(4.8, worldScale * 0.96));
    const orbitR = Math.max(0.85, Math.min(1.85, worldScale * 0.36));
    const cloudW = Math.max(1.05, Math.min(1.75, worldScale * 0.36));
    const cloudH = cloudW * 0.5;
    for (let i = 0; i < handle.clouds.length; i++) {
      const ang = elapsed * 1.45 + phaseOffset + (i * Math.PI * 2) / 3;
      const sp = handle.clouds[i];
      sp.position.set(
        Math.cos(ang) * orbitR,
        cloudY + Math.sin(elapsed * 2.6 + i * 2.1) * 0.1,
        Math.sin(ang) * orbitR,
      );
      sp.scale.set(cloudW, cloudH, 1);
    }
    return;
  }

  if (handle.teraGemGroup) {
    const gemY = Math.max(1.65, Math.min(3.9, worldScale * 0.96)) + Math.sin(elapsed * 3.8 + phaseOffset) * 0.08;
    handle.teraGemGroup.position.set(0, gemY, 0);
    handle.teraGemGroup.rotation.y = elapsed * 2.2 + phaseOffset;
    const gemSc = Math.max(0.75, Math.min(1.25, worldScale * 0.34));
    handle.teraGemGroup.scale.setScalar(gemSc);
  }

  if (handle.motes && handle.motes.length > 0) {
    const count = handle.motes.length;
    const orbitR = Math.max(0.55, Math.min(1.65, worldScale * 0.42));
    const baseH =
      handle.kind === 'terastal'
        ? Math.max(1.65, Math.min(3.9, worldScale * 0.96))
        : handle.kind === 'alpha'
          ? Math.max(0.55, worldScale * 0.36)
          : Math.max(0.8, worldScale * 0.52);
    const speed = handle.kind === 'alpha' ? 2.1 : 2.8;
    for (let i = 0; i < count; i++) {
      const ang = elapsed * speed + phaseOffset + (i * Math.PI * 2) / count;
      const vertOsc = Math.sin(elapsed * 3.6 + i * 2.0 + phaseOffset) * (handle.kind === 'terastal' ? 0.12 : 0.32);
      const sp = handle.motes[i];
      const r = handle.kind === 'terastal' ? orbitR * 0.58 : orbitR;
      sp.position.set(Math.cos(ang) * r, baseH + vertOsc, Math.sin(ang) * r);
      const sz = (0.2 + 0.07 * Math.sin(elapsed * 7 + i * 1.7)) * Math.min(1.35, Math.max(0.85, worldScale * 0.38));
      sp.scale.set(sz, sz, 1);
    }
  }
}

export function disposeAwakeningCrown3D(handle: AwakeningCrownHandle3D, scene: THREE.Scene): void {
  scene.remove(handle.group);
  if (handle.groundRing) (handle.groundRing.material as THREE.Material).dispose();
  if (handle.clouds) {
    for (const c of handle.clouds) c.material.dispose();
  }
  if (handle.motes) {
    for (const m of handle.motes) m.material.dispose();
  }
  if (handle.teraGemMaterials) {
    for (const mat of handle.teraGemMaterials) mat.dispose();
  }
}
