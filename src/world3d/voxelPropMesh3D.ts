import * as THREE from 'three';
import { VoxelGrid3D, linearizeVoxelPalette, getSharedIndoorLitVoxelMaterial, getSharedVoxelArchMaterial } from './voxelMesher3D';

const PROP_GEO_CACHE = new Map<string, THREE.BufferGeometry>();

export function buildCachedVoxelMesh(
  key: string,
  nx: number,
  ny: number,
  nz: number,
  voxelSize: number,
  sculpt: (g: VoxelGrid3D) => void,
  indoorLit = true,
  paletteSpace: 'legacy'|'srgb' = 'legacy',
): THREE.Mesh {
  if(paletteSpace==='srgb')key+=':srgb';
  let geo = PROP_GEO_CACHE.get(key);
  if (!geo) {
    const grid = new VoxelGrid3D(nx, ny, nz);
    sculpt(grid);
    geo = grid.toGreedyGeometry(voxelSize);
    if(paletteSpace==='srgb')linearizeVoxelPalette(geo);
    PROP_GEO_CACHE.set(key, geo);
  }
  const mesh = new THREE.Mesh(geo, indoorLit ? getSharedIndoorLitVoxelMaterial() : getSharedVoxelArchMaterial());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Helper: fill a horizontal rounded-corner voxel rectangle (clips the 4 extreme corner voxels for authentic MagicaVoxel bevel!) */
export function fillBevelLayer(
  g: VoxelGrid3D,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  rgb: number,
  bevel = 1,
  emit = 0,
): void {
  for (let y = y0; y <= y1; y++) {
    for (let z = z0; z <= z1; z++) {
      const dz = Math.min(z - z0, z1 - z);
      for (let x = x0; x <= x1; x++) {
        const dx = Math.min(x - x0, x1 - x);
        if (dx + dz < bevel) continue;
        g.set(x, y, z, rgb, emit);
      }
    }
  }
}

