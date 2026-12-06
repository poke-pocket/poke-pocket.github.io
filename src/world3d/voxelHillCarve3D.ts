import * as THREE from 'three';
import type { PokemonType18 } from '../data/survivorsTactics';
import type { BiomeId } from '../data/worldTextures3D';
import { getSharedVoxelArchMaterial, VoxelGrid3D } from './voxelMesher3D';
import { tagSceneCategory3D } from './pixelStylePipeline3D';

export interface VoxelHillCarveRequest {
  fromX: number;
  fromZ: number;
  targetX: number;
  targetZ: number;
  radius: number;
  power: number;
  skillType: PokemonType18;
  biome: BiomeId;
  skillId?: string;
}

export interface VoxelHillCarveResult {
  carved: boolean;
  slopeRise: number;
}

export interface VoxelHillCarveManager3D {
  group: THREE.Group;
  tryCarveHillside: (req: VoxelHillCarveRequest) => VoxelHillCarveResult;
  tick: (dt: number) => void;
  getActiveCount: () => number;
  clearAll: () => void;
  dispose: () => void;
}

interface ActiveCarvePortal {
  mesh: THREE.Mesh;
  geo: THREE.BufferGeometry;
  x: number;
  z: number;
  age: number;
  targetScale: number;
}

const MAX_ACTIVE_CARVE_PORTALS = 24;

function resolveBiomeRockPalette(biome: BiomeId): {
  outer: number;
  mid: number;
  innerDark: number;
  topCap: number;
} {
  switch (biome) {
    case 'cinnabar_isle':
      return { outer: 0x483f44, mid: 0x372f34, innerDark: 0x1a1518, topCap: 0x5c463d };
    case 'sky_glacier':
      return { outer: 0x8eaac4, mid: 0x6f8da8, innerDark: 0x26394e, topCap: 0xdff4ff };
    case 'rocky_desert':
      return { outer: 0xb98552, mid: 0x99673c, innerDark: 0x3b2618, topCap: 0xd2a46c };
    case 'storm_coast':
      return { outer: 0x677582, mid: 0x505d69, innerDark: 0x1f2832, topCap: 0x7c8e6e };
    default:
      return { outer: 0x786e60, mid: 0x5f5549, innerDark: 0x221d1a, topCap: 0x568449 };
  }
}

function buildDirectionalHillBreachGeometry(params: {
  biome: BiomeId;
  skillType: PokemonType18;
  seed: number;
  voxelSize: number;
}): THREE.BufferGeometry {
  const { biome, skillType, seed, voxelSize } = params;
  const pal = resolveBiomeRockPalette(biome);
  // Local axes: X = lateral width (12), Y = height (9), Z = depth into hillside (10).
  // Face at Z = 0 opens toward the attacker; Z = 9 embeds deeply into the hillside!
  const nx = 12;
  const ny = 9;
  const nz = 10;
  const grid = new VoxelGrid3D(nx, ny, nz);

  const hash3 = (x: number, y: number, z: number) => {
    const n = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + seed * 3.17) * 43758.5453;
    return n - Math.floor(n);
  };

  const rimColor =
    skillType === 'fire' || skillType === 'dragon'
      ? 0x272022
      : skillType === 'ice'
        ? 0x9fe7ff
        : skillType === 'water'
          ? 0x3e596e
          : skillType === 'electric'
            ? 0x302b38
            : pal.mid;

  const rimEmit = skillType === 'fire' || skillType === 'dragon' ? 0xd94816 : 0;

  // 1. Fill irregular fractured rock mass matching the hillside cross-section
  for (let y = 0; y < ny; y++) {
    for (let z = 0; z < nz; z++) {
      for (let x = 0; x < nx; x++) {
        const edgeX = Math.min(x, nx - 1 - x);
        // Taper top shoulders naturally so the rock overhang blends into the slope
        if (y >= ny - 2 && edgeX === 0) continue;
        if (y === ny - 1 && edgeX <= 1 && hash3(x, y, z) > 0.35) continue;
        if (z === 0 && (edgeX === 0 || y === ny - 1) && hash3(x, y, z) > 0.45) continue;

        const isTop = y >= ny - 2;
        const n = hash3(x, y, z);
        const col = isTop ? pal.topCap : n > 0.55 ? pal.outer : pal.mid;
        grid.set(x, y, z, col);
      }
    }
  }

  // 2. Carve a true 3D hollow archway / horizontal cavern notch straight into the hillside (+Z)!
  //    Leaves a genuine 3D rock overhang roof (y = 6..8) above the tunnel mouth!
  const cx = (nx - 1) * 0.5;
  const cy = 2.6;
  for (let z = 0; z <= nz - 3; z++) {
    // Taper tunnel slightly inward as it penetrates deeper into the mountain
    const depthRatio = z / (nz - 3);
    const rx = 3.25 * (1 - depthRatio * 0.24);
    const ry = 3.1 * (1 - depthRatio * 0.2);
    for (let y = 0; y < ny - 2; y++) {
      for (let x = 1; x < nx - 1; x++) {
        const dx = (x - cx) / rx;
        const dy = (y - cy) / ry;
        const jag = (hash3(x, y, z) - 0.5) * 0.24;
        if (dx * dx + dy * dy + jag <= 1.0) {
          grid.clear(x, y, z);
        }
      }
    }
  }

  // 3. Darken the recessed cavern interior wall & tint the carved rock fracture rim by skill element!
  for (let y = 0; y < ny; y++) {
    for (let z = 0; z < nz; z++) {
      for (let x = 0; x < nx; x++) {
        if (!grid.isSolid(x, y, z)) continue;
        const nearCavity =
          !grid.isSolid(x - 1, y, z) ||
          !grid.isSolid(x + 1, y, z) ||
          !grid.isSolid(x, y - 1, z) ||
          (z > 0 && !grid.isSolid(x, y, z - 1));
        if (!nearCavity) continue;
        if (z >= nz - 3) {
          // Deep shaded back wall of the carved pocket
          grid.set(x, y, z, pal.innerDark, rimEmit && hash3(x, y, z) > 0.72 ? rimEmit : 0);
        } else if (z <= 3) {
          // Elemental seared / frosted fracture rim around the breach mouth
          const useEmit = rimEmit > 0 && hash3(x, y, z) > 0.78 ? rimEmit : 0;
          grid.set(x, y, z, hash3(x, y, z) > 0.35 ? rimColor : pal.mid, useEmit);
        } else {
          grid.set(x, y, z, pal.innerDark);
        }
      }
    }
  }

  return grid.toGreedyGeometry(voxelSize, voxelSize, voxelSize);
}

/**
 * Shared 3D MagicaVoxel Hillside Overhang & Cliff-Breach Carver (`体素山体定向破壁引擎`).
 * When a heavy directional skill strikes a rising hillside or cliff face, builds a true 3D
 * greedy-meshed voxel rock overhang & hollowed breach oriented strictly along the attack vector
 * (giving true 3D overhangs & cave notches impossible on a 2.5D heightfield alone!).
 */
export function createVoxelHillCarveManager3D(
  root: THREE.Object3D,
  getTerrainHeight: (wx: number, wz: number) => number,
): VoxelHillCarveManager3D {
  const group = new THREE.Group();
  group.name = 'Voxel_Hillside_Carve_Portals_3D';
  group.userData.noGround = true;
  root.add(group);

  const hasDom = typeof document !== 'undefined';
  const sharedMat: THREE.Material = hasDom
    ? getSharedVoxelArchMaterial()
    : new THREE.MeshLambertMaterial({ vertexColors: true });
  const ownsMat = !hasDom;

  const portals: ActiveCarvePortal[] = [];
  let seq = 1;

  const removePortalAt = (index: number) => {
    const p = portals[index];
    if (!p) return;
    group.remove(p.mesh);
    p.geo.dispose();
    portals.splice(index, 1);
  };

  const tryCarveHillside: VoxelHillCarveManager3D['tryCarveHillside'] = (req) => {
    const dx = req.targetX - req.fromX;
    const dz = req.targetZ - req.fromZ;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.8) {
      return { carved: false, slopeRise: 0 };
    }
    const ndx = dx / dist;
    const ndz = dz / dist;

    // Sample terrain height profile strictly along the incoming strike vector!
    const hBehind = getTerrainHeight(req.targetX - ndx * 2.4, req.targetZ - ndz * 2.4);
    const hCenter = getTerrainHeight(req.targetX, req.targetZ);
    const hAhead = getTerrainHeight(req.targetX + ndx * 3.4, req.targetZ + ndz * 3.4);
    const hAheadFar = getTerrainHeight(req.targetX + ndx * 6.0, req.targetZ + ndz * 6.0);
    const slopeRise = Math.max(hAhead - hBehind, hAheadFar - hCenter);

    if (slopeRise < 1.35) {
      return { carved: false, slopeRise };
    }

    // Avoid overlapping duplicate voxel breach meshes on the exact same hillside coordinate
    for (let i = portals.length - 1; i >= 0; i--) {
      if (Math.hypot(portals[i].x - req.targetX, portals[i].z - req.targetZ) < 2.2) {
        removePortalAt(i);
      }
    }

    const voxelSize = Math.max(0.32, Math.min(0.68, 0.28 + req.radius * 0.055));
    const seed = ((seq++ * 13.7 + req.targetX * 0.43 + req.targetZ * 0.61) % 97) + 1;
    const geo = buildDirectionalHillBreachGeometry({
      biome: req.biome,
      skillType: req.skillType,
      seed,
      voxelSize,
    });

    const mesh = new THREE.Mesh(geo, sharedMat);
    mesh.name = `Voxel_Hill_Breach_${seq}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.noGround = true;
    tagSceneCategory3D(mesh, 'terrain');

    // Anchor slightly into the rising slope face so side walls & back seal flush with the mountain!
    const anchorX = req.targetX + ndx * (voxelSize * 2.4);
    const anchorZ = req.targetZ + ndz * (voxelSize * 2.4);
    const baseY = Math.min(hCenter, hAhead - 0.5) - 0.55;
    mesh.position.set(anchorX, baseY, anchorZ);
    // Align local +Z along the strike vector (ndx, ndz) so the hollow mouth (Z=0) faces the attacker!
    mesh.rotation.y = Math.atan2(ndx, ndz);
    mesh.scale.setScalar(0.22);
    group.add(mesh);

    portals.push({
      mesh,
      geo,
      x: req.targetX,
      z: req.targetZ,
      age: 0,
      targetScale: 1.0,
    });
    if (portals.length > MAX_ACTIVE_CARVE_PORTALS) {
      removePortalAt(0);
    }

    return { carved: true, slopeRise };
  };

  const tick = (dt: number) => {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    for (let i = 0; i < portals.length; i++) {
      const p = portals[i];
      if (p.age >= 0.3) continue;
      p.age = Math.min(0.3, p.age + safeDt);
      const t = p.age / 0.3;
      const eased = 1 - Math.pow(1 - t, 3);
      p.mesh.scale.setScalar(0.22 + (p.targetScale - 0.22) * eased);
    }
  };

  const clearAll = () => {
    while (portals.length > 0) removePortalAt(portals.length - 1);
  };

  const dispose = () => {
    clearAll();
    root.remove(group);
    if (ownsMat) sharedMat.dispose();
  };

  return {
    group,
    tryCarveHillside,
    tick,
    getActiveCount: () => portals.length,
    clearAll,
    dispose,
  };
}
