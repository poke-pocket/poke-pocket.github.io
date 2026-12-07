import * as THREE from 'three';
import type { SplatVfxDensityId } from '../types/pet';
import { tagSceneCategory3D } from './pixelStylePipeline3D';

export const SPLAT_VFX_MAX_CAPACITY = 4000;

export const SPLAT_DENSITY_BUDGET: Record<SplatVfxDensityId, number> = {
  off: 0,
  low: 600,
  medium: 1800,
  high: 4000,
};

interface SplatParticle {
  active: boolean;
  age: number;
  life: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  ax: number;
  ay: number;
  az: number;
  swirlCenterX: number;
  swirlCenterZ: number;
  swirlAngularVel: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  mode: 0 | 1 | 2; // 0 = ballistic shatter/splat, 1 = orbital awakening swirl, 2 = capture vortex homing
  baseScale: number;
  rotY: number;
  rotVel: number;
  r: number;
  g: number;
  b: number;
}

const DEFAULT_FALLBACK_PALETTE: readonly number[] = [
  0xffe066,
  0xff6b6b,
  0x4ecdc4,
  0x66a3ff,
  0xffffff,
  0xffa94d,
];

const spriteColorCache = new Map<string, number[]>();
const spriteColorInFlight = new Set<string>();

/**
 * Asynchronously sample non-transparent pixel RGB colors from a Pokémon sprite URL
 * into a small palette array (max 64 colors) for authentic Ink-Studio 3D point-cloud bursts.
 * Safe in Node/SSR/test environments where Image/Canvas are unavailable.
 */
function ensureSpritePaletteLoaded(url?: string | null): number[] | null {
  if (!url) return null;
  const cached = spriteColorCache.get(url);
  if (cached) return cached;
  if (spriteColorInFlight.has(url)) return null;
  if (typeof window === 'undefined' || typeof Image === 'undefined' || typeof document === 'undefined') {
    return null;
  }

  spriteColorInFlight.add(url);
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    try {
      const size = 24;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 0, 0, size, size);
      const data = ctx.getImageData(0, 0, size, size).data;
      const colors: number[] = [];
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 160) continue;
        // Skip near-black pure outline pixels so point clouds glow vibrantly
        if (data[i] + data[i + 1] + data[i + 2] < 45) continue;
        colors.push((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
      }
      if (colors.length > 0) {
        spriteColorCache.set(url, colors);
      }
    } catch {
      // Tainted canvas or CORS error: keep fallback accent palette
    } finally {
      spriteColorInFlight.delete(url);
    }
  };
  img.onerror = () => {
    spriteColorInFlight.delete(url);
  };
  img.src = url;
  return null;
}

export interface PixelSplatVfx3D {
  mesh: THREE.InstancedMesh;
  spawnAwakeningSwirl: (x: number, y: number, z: number, spriteUrl?: string | null, accentHex?: number) => void;
  spawnCaptureVortex: (
    fromX: number,
    fromY: number,
    fromZ: number,
    toX: number,
    toY: number,
    toZ: number,
    spriteUrl?: string | null,
    accentHex?: number,
  ) => void;
  spawnKoShatter: (
    x: number,
    y: number,
    z: number,
    spriteUrl?: string | null,
    accentHex?: number,
    scale?: number,
  ) => void;
  spawnImpactSplat: (x: number, y: number, z: number, accentHex: number, count?: number) => void;
  applyImpulse: (opts: {
    x: number;
    y: number;
    z: number;
    radius: number;
    strength: number;
    lift?: number;
    dirX?: number;
    dirZ?: number;
    mode: 'radial_blast' | 'directional_push' | 'upward_launch' | 'vortex_pull' | 'quake_toss';
  }) => number;
  tick: (dt: number, density: SplatVfxDensityId) => void;
  getActiveCount: () => number;
  dispose: () => void;
}

/**
 * Single-Draw-Call GPU Instanced 3D Pixel Point-Cloud Burst Engine.
 * Pre-allocates up to 4,000 tiny crisp 3D pixel cubes (0 runtime allocations per frame, 1 draw call!)
 * and tags its mesh as 'vfx' so it seamlessly enters the Ink-Studio VFX pass when enabled.
 */
export function createPixelSplatVfx3D(scene: THREE.Scene): PixelSplatVfx3D {
  const geo = new THREE.BoxGeometry(0.15, 0.15, 0.15);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    depthWrite: true,
    depthTest: true,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, SPLAT_VFX_MAX_CAPACITY);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.name = 'pixelSplatVfxCloud';
  tagSceneCategory3D(mesh, 'vfx');
  scene.add(mesh);

  const particles: SplatParticle[] = Array.from({ length: SPLAT_VFX_MAX_CAPACITY }, () => ({
    active: false,
    age: 0,
    life: 1,
    x: 0,
    y: -100,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    ax: 0,
    ay: 0,
    az: 0,
    swirlCenterX: 0,
    swirlCenterZ: 0,
    swirlAngularVel: 0,
    targetX: 0,
    targetY: 0,
    targetZ: 0,
    mode: 0,
    baseScale: 1,
    rotY: 0,
    rotVel: 0,
    r: 1,
    g: 1,
    b: 1,
  }));

  let cursor = 0;
  let currentBudget = SPLAT_DENSITY_BUDGET.medium;
  let activeCount = 0;

  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();

  const pickColor = (palette: number[] | null, accentHex: number | undefined, idx: number): void => {
    if (palette && palette.length > 0 && idx % 3 !== 0) {
      tmpColor.setHex(palette[(idx * 7) % palette.length]);
      return;
    }
    if (accentHex !== undefined) {
      tmpColor.setHex(accentHex);
      if (idx % 4 === 0) tmpColor.lerp(new THREE.Color(0xffffff), 0.45);
      return;
    }
    tmpColor.setHex(DEFAULT_FALLBACK_PALETTE[idx % DEFAULT_FALLBACK_PALETTE.length]);
  };

  const allocParticle = (): SplatParticle | null => {
    if (currentBudget <= 0) return null;
    const p = particles[cursor % currentBudget];
    cursor = (cursor + 1) % currentBudget;
    p.active = true;
    p.age = 0;
    return p;
  };

  const scaleCountByBudget = (baseCount: number): number => {
    if (currentBudget <= 0) return 0;
    const ratio = currentBudget / SPLAT_DENSITY_BUDGET.medium;
    return Math.max(8, Math.min(currentBudget, Math.round(baseCount * ratio)));
  };

  const spawnAwakeningSwirl = (
    x: number,
    y: number,
    z: number,
    spriteUrl?: string | null,
    accentHex = 0xffe066,
  ): void => {
    const count = scaleCountByBudget(240);
    if (count <= 0) return;
    const palette = ensureSpritePaletteLoaded(spriteUrl);

    for (let i = 0; i < count; i++) {
      const p = allocParticle();
      if (!p) break;
      const angle = Math.random() * Math.PI * 2;
      const radius = 0.65 + Math.random() * 2.1;
      const heightOff = Math.random() * 1.4;
      p.mode = 1;
      p.life = 0.95 + Math.random() * 0.75;
      p.x = x + Math.cos(angle) * radius;
      p.y = y + 0.15 + heightOff;
      p.z = z + Math.sin(angle) * radius;
      p.swirlCenterX = x;
      p.swirlCenterZ = z;
      p.swirlAngularVel = (3.4 + Math.random() * 3.8) * (i % 2 === 0 ? 1 : -0.75);
      p.vx = 0;
      p.vy = 1.9 + Math.random() * 2.4;
      p.vz = 0;
      p.ax = 0;
      p.ay = -0.6;
      p.az = 0;
      p.baseScale = 0.7 + Math.random() * 0.95;
      p.rotY = Math.random() * Math.PI * 2;
      p.rotVel = (Math.random() - 0.5) * 9;
      pickColor(palette, accentHex, i);
      p.r = tmpColor.r;
      p.g = tmpColor.g;
      p.b = tmpColor.b;
    }
  };

  const spawnCaptureVortex = (
    fromX: number,
    fromY: number,
    fromZ: number,
    toX: number,
    toY: number,
    toZ: number,
    spriteUrl?: string | null,
    accentHex = 0xff5a6e,
  ): void => {
    const count = scaleCountByBudget(180);
    if (count <= 0) return;
    const palette = ensureSpritePaletteLoaded(spriteUrl);

    for (let i = 0; i < count; i++) {
      const p = allocParticle();
      if (!p) break;
      p.mode = 2;
      p.life = 0.45 + Math.random() * 0.35;
      p.x = fromX + (Math.random() - 0.5) * 1.6;
      p.y = fromY + 0.25 + Math.random() * 1.6;
      p.z = fromZ + (Math.random() - 0.5) * 1.6;
      p.targetX = toX;
      p.targetY = toY + 0.5;
      p.targetZ = toZ;
      p.vx = (Math.random() - 0.5) * 3.5;
      p.vy = 1.6 + Math.random() * 2.2;
      p.vz = (Math.random() - 0.5) * 3.5;
      p.ax = 0;
      p.ay = 0;
      p.az = 0;
      p.baseScale = 0.65 + Math.random() * 0.7;
      p.rotY = Math.random() * Math.PI * 2;
      p.rotVel = 8;
      pickColor(palette, accentHex, i);
      p.r = tmpColor.r;
      p.g = tmpColor.g;
      p.b = tmpColor.b;
    }
  };

  const spawnKoShatter = (
    x: number,
    y: number,
    z: number,
    spriteUrl?: string | null,
    accentHex = 0xff9f43,
    scale = 1,
  ): void => {
    const count = scaleCountByBudget(Math.round(140 * Math.min(2.2, Math.max(0.7, scale))));
    if (count <= 0) return;
    const palette = ensureSpritePaletteLoaded(spriteUrl);

    for (let i = 0; i < count; i++) {
      const p = allocParticle();
      if (!p) break;
      const angle = Math.random() * Math.PI * 2;
      const speed = (1.6 + Math.random() * 5.2) * Math.min(1.8, scale);
      p.mode = 0;
      p.life = 0.65 + Math.random() * 0.55;
      p.x = x + (Math.random() - 0.5) * 1.2 * scale;
      p.y = y + 0.35 + Math.random() * 1.4 * scale;
      p.z = z + (Math.random() - 0.5) * 1.2 * scale;
      p.vx = Math.cos(angle) * speed;
      p.vy = 2.8 + Math.random() * 4.8;
      p.vz = Math.sin(angle) * speed;
      p.ax = 0;
      p.ay = -11.5;
      p.az = 0;
      p.baseScale = (0.65 + Math.random() * 0.85) * Math.min(1.5, scale);
      p.rotY = Math.random() * Math.PI * 2;
      p.rotVel = (Math.random() - 0.5) * 11;
      pickColor(palette, accentHex, i);
      p.r = tmpColor.r;
      p.g = tmpColor.g;
      p.b = tmpColor.b;
    }
  };

  const spawnImpactSplat = (x: number, y: number, z: number, accentHex: number, count = 42): void => {
    const scaled = scaleCountByBudget(count);
    if (scaled <= 0) return;
    for (let i = 0; i < scaled; i++) {
      const p = allocParticle();
      if (!p) break;
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.2 + Math.random() * 3.8;
      p.mode = 0;
      p.life = 0.32 + Math.random() * 0.32;
      p.x = x + (Math.random() - 0.5) * 0.45;
      p.y = y + 0.3 + Math.random() * 0.5;
      p.z = z + (Math.random() - 0.5) * 0.45;
      p.vx = Math.cos(angle) * speed;
      p.vy = 1.5 + Math.random() * 3.2;
      p.vz = Math.sin(angle) * speed;
      p.ax = 0;
      p.ay = -9.5;
      p.az = 0;
      p.baseScale = 0.55 + Math.random() * 0.65;
      p.rotY = Math.random() * Math.PI * 2;
      p.rotVel = (Math.random() - 0.5) * 8;
      pickColor(null, accentHex, i);
      p.r = tmpColor.r;
      p.g = tmpColor.g;
      p.b = tmpColor.b;
    }
  };

  const applyImpulse: PixelSplatVfx3D['applyImpulse'] = (opts) => {
    const r = Math.max(0.5, opts.radius);
    const rSq = r * r;
    const str = Math.max(0, opts.strength);
    const lift = opts.lift ?? 2.4;
    const dLen = Math.hypot(opts.dirX ?? 0, opts.dirZ ?? 0);
    const fdx = dLen > 1e-4 ? (opts.dirX ?? 0) / dLen : 0;
    const fdz = dLen > 1e-4 ? (opts.dirZ ?? 0) / dLen : -1;
    let hit = 0;
    for (let i = 0; i < currentBudget; i++) {
      const p = particles[i];
      if (!p.active || p.mode !== 0) continue;
      const dx = p.x - opts.x;
      const dz = p.z - opts.z;
      const distSq = dx * dx + dz * dz;
      if (distSq > rSq) continue;
      const dist = Math.max(0.2, Math.sqrt(distSq));
      const falloff = Math.max(0.15, 1 - dist / r);
      const rx = dx / dist;
      const rz = dz / dist;
      if (opts.mode === 'vortex_pull') {
        p.vx += (-rz * str * 0.8 - rx * str * 0.45) * falloff;
        p.vz += (rx * str * 0.8 - rz * str * 0.45) * falloff;
        p.vy += lift * falloff;
      } else if (opts.mode === 'directional_push') {
        p.vx += (fdx * 0.78 + rx * 0.3) * str * falloff;
        p.vz += (fdz * 0.78 + rz * 0.3) * str * falloff;
        p.vy += lift * falloff;
      } else {
        p.vx += rx * str * falloff;
        p.vz += rz * str * falloff;
        p.vy += (lift + str * 0.25) * falloff;
      }
      hit++;
    }
    return hit;
  };

  const tick = (dt: number, density: SplatVfxDensityId): void => {
    currentBudget = SPLAT_DENSITY_BUDGET[density] ?? 0;
    if (currentBudget <= 0) {
      if (mesh.count !== 0) {
        mesh.count = 0;
        activeCount = 0;
        for (let i = 0; i < particles.length; i++) particles[i].active = false;
      }
      mesh.visible = false;
      return;
    }

    const clampedDt = Math.min(0.05, Math.max(0.001, dt));
    const crowdLoad = currentBudget > 0 ? activeCount / currentBudget : 0;
    const crowdPressure = crowdLoad > 0.30 ? Math.min(1.5, (crowdLoad - 0.30) / 0.70) : 0;
    const decayMult = 1.0 + crowdPressure * crowdPressure * 2.4;
    let writeIdx = 0;

    for (let i = 0; i < currentBudget; i++) {
      const p = particles[i];
      if (!p.active) continue;
      p.age += clampedDt * decayMult;
      if (p.age >= p.life) {
        p.active = false;
        continue;
      }

      const t = p.age / p.life;
      if (p.mode === 1) {
        // Orbital awakening helix
        const dx = p.x - p.swirlCenterX;
        const dz = p.z - p.swirlCenterZ;
        const ang = p.swirlAngularVel * clampedDt;
        const cosA = Math.cos(ang);
        const sinA = Math.sin(ang);
        const shrink = 1 - 0.55 * clampedDt;
        p.x = p.swirlCenterX + (dx * cosA - dz * sinA) * shrink;
        p.z = p.swirlCenterZ + (dx * sinA + dz * cosA) * shrink;
        p.vy += p.ay * clampedDt;
        p.y += p.vy * clampedDt;
      } else if (p.mode === 2) {
        // Capture vortex pull toward Poké Ball
        const pull = 10.5 * clampedDt;
        p.vx += (p.targetX - p.x) * pull;
        p.vy += (p.targetY - p.y) * pull;
        p.vz += (p.targetZ - p.z) * pull;
        p.vx *= 0.88;
        p.vy *= 0.88;
        p.vz *= 0.88;
        p.x += p.vx * clampedDt;
        p.y += p.vy * clampedDt;
        p.z += p.vz * clampedDt;
      } else {
        // Ballistic shatter with ground bounce damping
        p.vx += p.ax * clampedDt;
        p.vy += p.ay * clampedDt;
        p.vz += p.az * clampedDt;
        p.x += p.vx * clampedDt;
        p.y += p.vy * clampedDt;
        p.z += p.vz * clampedDt;
      }

      p.rotY += p.rotVel * clampedDt;
      const scaleCurve = t < 0.14 ? t / 0.14 : 1 - Math.pow((t - 0.14) / 0.86, 1.6);
      const s = Math.max(0.05, p.baseScale * scaleCurve);

      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(p.rotY * 0.5, p.rotY, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      mesh.setMatrixAt(writeIdx, dummy.matrix);

      tmpColor.setRGB(p.r, p.g, p.b);
      mesh.setColorAt(writeIdx, tmpColor);
      writeIdx++;
    }

    activeCount = writeIdx;
    mesh.count = writeIdx;
    mesh.visible = writeIdx > 0;
    if (writeIdx > 0) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  };

  const dispose = (): void => {
    scene.remove(mesh);
    geo.dispose();
    mat.dispose();
  };

  return {
    mesh,
    spawnAwakeningSwirl,
    spawnCaptureVortex,
    spawnKoShatter,
    spawnImpactSplat,
    applyImpulse,
    tick,
    getActiveCount: () => activeCount,
    dispose,
  };
}
