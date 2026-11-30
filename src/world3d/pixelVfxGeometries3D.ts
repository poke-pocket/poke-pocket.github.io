import * as THREE from 'three';
import { VoxelGrid3D } from './voxelMesher3D';

/**
 * Shared HD-2D Pixel-Art & MagicaVoxel 3D Attack VFX Geometry Library:
 * - Crossed pixel-art energy ribbon geometry (4 triangles, crisp from every camera angle, replaces smooth CylinderGeometry!)
 * - 3 distinct sculpted asymmetric MagicaVoxel crag spike geometries (replaces smooth ConeGeometry in Stone Edge / Earthquake!)
 * - 3 distinct sculpted asymmetric MagicaVoxel glacial crystal shard geometries (replaces smooth ConeGeometry in Ice Cage!)
 * - Low-poly 8-sided faceted pixel barrier dome & pixel aura prism (replaces smooth SphereGeometry / CylinderGeometry!)
 */

/**
 * Two orthogonal quads (XY + ZY) merged into one unit BufferGeometry with [0..1] UVs.
 * Matches CylinderGeometry(1, 1, 1) unit extents: X in [-w/2, w/2], Y in [-h/2, h/2] (or [0, h] when bottomAnchored), Z in [-w/2, w/2].
 */
export function createCrossedPixelRibbonGeometry(
  width = 2,
  height = 1,
  bottomAnchored = false,
): THREE.BufferGeometry {
  const hw = width * 0.5;
  const y0 = bottomAnchored ? 0 : -height * 0.5;
  const y1 = bottomAnchored ? height : height * 0.5;

  // Plane 1 (XY) + Plane 2 (ZY) — 8 vertices, 4 triangles
  const positions = new Float32Array([
    // Plane 1: XY
    -hw, y0, 0,
     hw, y0, 0,
     hw, y1, 0,
    -hw, y1, 0,
    // Plane 2: ZY
    0, y0, -hw,
    0, y0,  hw,
    0, y1,  hw,
    0, y1, -hw,
  ]);
  const normals = new Float32Array([
    0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1,
    1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0,
  ]);
  const uvs = new Float32Array([
    0, 0, 1, 0, 1, 1, 0, 1,
    0, 0, 1, 0, 1, 1, 0, 1,
  ]);
  const indices = [
    0, 1, 2, 0, 2, 3,
    4, 5, 6, 4, 6, 7,
  ];

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function voxHash(x: number, y: number, z: number, seed: number): number {
  let h =
    (Math.imul(x + 13, 374761393) +
      Math.imul(y + 29, 668265263) +
      Math.imul(z + 43, 2147483647) +
      Math.imul(seed + 5, 1442695041)) |
    0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * Sculpt 3 distinct asymmetric MagicaVoxel crag/rock spike meshes (normalized to y in [0, 1], base radius ~1.0).
 * Neutral grayscale vertex colors + baked Voxel AO multiply cleanly with any MeshBasicMaterial `color: hex`!
 */
export function createVoxelSpikeVariants3D(): [
  THREE.BufferGeometry,
  THREE.BufferGeometry,
  THREE.BufferGeometry,
] {
  const buildVariant = (variant: number): THREE.BufferGeometry => {
    const nx = 11;
    const ny = 16;
    const nz = 11;
    const grid = new VoxelGrid3D(nx, ny, nz);
    const cx = 5.0;
    const cz = 5.0;
    const leanX = (variant - 1) * 0.12;
    const leanZ = (variant === 2 ? -1 : variant === 1 ? 0.6 : 0.4) * 0.1;

    for (let y = 0; y < ny; y++) {
      const t = y / (ny - 1); // 0 at base -> 1 at tip
      const baseR = (1 - Math.pow(t, 0.85)) * 4.6 + 0.55;
      const curCx = cx + leanX * y;
      const curCz = cz + leanZ * y;
      for (let z = 0; z < nz; z++) {
        for (let x = 0; x < nx; x++) {
          const dx = x - curCx;
          const dz = z - curCz;
          const ang = Math.atan2(dz, dx);
          // Irregular craggy voxel faceting — never a symmetric cone!
          const facet =
            Math.sin(ang * 3 + variant * 1.9 + t * 1.6) * 0.65 +
            Math.cos(ang * 2 - variant * 1.1) * 0.42 +
            (voxHash(x, y, z, 200 + variant) - 0.5) * 0.95;
          const d = Math.hypot(dx, dz);
          if (d <= baseR + facet * (1 - t * 0.55)) {
            const shade =
              t > 0.78
                ? 0xffffff
                : t > 0.46
                  ? 0xe2e8f0
                  : t > 0.18
                    ? 0xb8c4d4
                    : 0x8a97a8;
            grid.set(x, y, z, shade);
          }
        }
      }
    }
    // Add an asymmetric chunky side buttress rock jutting from base
    const bx = variant === 0 ? 2 : variant === 1 ? 7 : 3;
    const bz = variant === 0 ? 7 : variant === 1 ? 2 : 2;
    grid.fillBox(bx, 0, bz, bx + 2, 4 + variant, bz + 2, 0xcbd5e1);
    grid.set(bx + 1, 5 + variant, bz + 1, 0xf8fafc);

    const geo = grid.toGreedyGeometry(1 / ny);
    // Normalize horizontal scale so base radius matches ~1.0 (consistent with legacy ConeGeometry(1, 1))
    geo.scale(2.8, 1.0, 2.8);
    return geo;
  };

  return [buildVariant(0), buildVariant(1), buildVariant(2)];
}

/**
 * Sculpt 3 distinct sleeker MagicaVoxel glacial crystal shard meshes (y in [0, 1]) for Ice Cage & Ice KOs.
 */
export function createVoxelIceShardVariants3D(): [
  THREE.BufferGeometry,
  THREE.BufferGeometry,
  THREE.BufferGeometry,
] {
  const buildShard = (variant: number): THREE.BufferGeometry => {
    const nx = 9;
    const ny = 18;
    const nz = 9;
    const grid = new VoxelGrid3D(nx, ny, nz);
    const cx = 4.0;
    const cz = 4.0;
    const driftX = (variant - 1) * 0.08;
    const driftZ = (variant === 0 ? 0.07 : -0.06);

    for (let y = 0; y < ny; y++) {
      const t = y / (ny - 1);
      // Crystalline hexagonal/diamond stepped prism tapering sharply at top
      const rSpan = t < 0.55 ? 2.8 + Math.sin(t * Math.PI) * 0.6 : Math.max(0.55, (1 - (t - 0.55) / 0.45) * 3.1);
      const curCx = cx + driftX * y;
      const curCz = cz + driftZ * y;
      for (let z = 0; z < nz; z++) {
        for (let x = 0; x < nx; x++) {
          const adx = Math.abs(x - curCx);
          const adz = Math.abs(z - curCz);
          const octR = Math.max(adx, adz) + 0.42 * Math.min(adx, adz);
          const chip = (voxHash(x, y, z, 400 + variant) - 0.5) * 0.48;
          if (octR <= rSpan + chip) {
            const shade = t > 0.72 || adx + adz < 1.2 ? 0xffffff : t > 0.35 ? 0xdff6ff : 0xb2e4f5;
            grid.set(x, y, z, shade);
          }
        }
      }
    }
    const geo = grid.toGreedyGeometry(1 / ny);
    geo.scale(3.1, 1.0, 3.1);
    return geo;
  };

  return [buildShard(0), buildShard(1), buildShard(2)];
}

export interface SharedPixelVfxGeometries {
  unitDiscGeo: THREE.PlaneGeometry;
  crossBeamGeo: THREE.BufferGeometry;
  crossBottomGeo: THREE.BufferGeometry;
  facetedDomeGeo: THREE.SphereGeometry;
  auraPrismGeo: THREE.CylinderGeometry;
  voxelSpikeGeos: [THREE.BufferGeometry, THREE.BufferGeometry, THREE.BufferGeometry];
  voxelIceShardGeos: [THREE.BufferGeometry, THREE.BufferGeometry, THREE.BufferGeometry];
}

let cachedPixelVfxGeos: SharedPixelVfxGeometries | null = null;

export function getSharedPixelVfxGeometries(): SharedPixelVfxGeometries {
  if (cachedPixelVfxGeos) return cachedPixelVfxGeos;

  const unitDiscGeo = new THREE.PlaneGeometry(2, 2);
  const crossBeamGeo = createCrossedPixelRibbonGeometry(2, 1, false);
  const crossBottomGeo = createCrossedPixelRibbonGeometry(2, 1, true);
  // 8-sided crisp crystal-faceted dome (paired with pixelated hex-grid texture, ZERO wireframe!)
  const facetedDomeGeo = new THREE.SphereGeometry(1, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.54);
  const auraPrismGeo = new THREE.CylinderGeometry(0.84, 1.08, 1, 8, 1, true);
  auraPrismGeo.translate(0, 0.5, 0);

  cachedPixelVfxGeos = {
    unitDiscGeo,
    crossBeamGeo,
    crossBottomGeo,
    facetedDomeGeo,
    auraPrismGeo,
    voxelSpikeGeos: createVoxelSpikeVariants3D(),
    voxelIceShardGeos: createVoxelIceShardVariants3D(),
  };
  return cachedPixelVfxGeos;
}
