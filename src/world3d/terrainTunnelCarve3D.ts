import * as THREE from 'three';
import { WATER_LEVEL_3D, type PokemonType18 } from '../data/survivorsTactics';
import { createVoxelChunkMaterialFromTerrain3D } from '../data/textures3d/terrainShader3D';
import type { BiomeId } from '../data/worldTextures3D';
import { PARTICLE_KIND, type PhysicalParticleField3D } from './physicalParticleField3D';
import { tagSceneCategory3D } from './pixelStylePipeline3D';
import { sound } from '../utils/sound';

export const MAX_VOXEL_TERRAIN_CHUNKS = 6;
export const VOXEL_CELL_SIZE = 0.72;

export interface TryCarveTectonicRiftRequest {
  x: number;
  y: number;
  z: number;
  dirX?: number;
  dirZ?: number;
  radius: number;
  power: number;
  biome: BiomeId;
  skillId?: string;
  /** Optional terrain destruction intensity multiplier (default 1.0) */
  intensity?: number;
  /** Whether to progressively animate the tectonic crack ripping open outward over ~0.5s (defaults to true in browser) */
  animateOpen?: boolean;
  getUrbanProtection?: (wx: number, wz: number) => number;
}

export interface TryCarveTectonicRiftResult {
  carved: boolean;
  lengthM: number;
  depthM: number;
  plateStepM: number;
  carvedVoxels: number;
}

export interface TerrainTunnelRecord {
  id: string;
  entryX: number;
  entryY: number;
  entryZ: number;
  exitX: number;
  exitY: number;
  exitZ: number;
  dirX: number;
  dirZ: number;
  length: number;
  radiusX: number;
  radiusY: number;
  throughHill: boolean;
  biome: BiomeId;
  skillType: PokemonType18;
  carvedVoxels: number;
}

export interface TunnelPortalUniformPayload {
  /** Active volumetric chunk cutout boxes on the outer heightfield: (minX, minZ, maxX, maxZ) */
  boxes: THREE.Vector4[];
  /** Number of active volumetric voxel terrain chunks (0..4) */
  count: number;
  /** Walk-inside overhead mountain roof cutaway: (actorX, actorHeadY, actorZ, active 0|1) */
  cutaway: THREE.Vector4;
}

export interface TryCarveMountainTunnelRequest {
  fromX: number;
  fromY: number;
  fromZ: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  radius: number;
  power: number;
  skillType: PokemonType18;
  biome: BiomeId;
  skillId?: string;
  /** Fixed attack range (meters) bounding the volumetric carve ray */
  maxRangeM?: number;
  getUrbanProtection?: (wx: number, wz: number) => number;
}

export interface TryCarveMountainTunnelResult {
  carved: boolean;
  tunnel: TerrainTunnelRecord | null;
}

export interface TerrainTunnelManager3D {
  group: THREE.Group;
  /** Bind or update the host heightfield ShaderMaterial so volumetric 3D chunks share 1:1 textures, weather, biome & lighting! */
  setTerrainMaterial: (mat: THREE.Material | null | undefined) => void;
  /** Carves a real 3D irregular volumetric tunnel/gorge directly out of the mountain density field (NO preset tube model!). */
  tryCarveMountainTunnel: (req: TryCarveMountainTunnelRequest) => TryCarveMountainTunnelResult;
  /** Tears a real 3D volumetric zigzag tectonic rift chasm with asymmetric plate shear (uplifted hanging wall + dropped footwall + undercut rocky walls + tilted crust slabs)! */
  tryCarveTectonicRift: (req: TryCarveTectonicRiftRequest) => TryCarveTectonicRiftResult;
  /** Carves a localized 3D blast pocket (e.g. cliff-face punch/explosion) into any overlapping active 3D voxel chunk. */
  tryCarveVoxelPocket: (params: { x: number; y: number; z: number; radius: number }) => boolean;
  /** Fills open 3D chasms, cracks, or tunnel cavities with piled solid rocky rubble (e.g. Rock Slide / Stone Edge filling in an Earthquake rift!). */
  tryFillVoxelMound: (params: { x: number; z: number; radius: number; height: number; seed?: number }) => boolean;
  /** Naturally heals 3D tectonic rifts, rock fills, and tunnels over time (and on `+60s` fast-forward) according to recovery speed & weather erosion! */
  tickRecovery: (
    dtSec: number,
    weather: { wetness: number; snowCover: number },
    recoverySpeed: 'permanent' | 'slow' | 'normal' | 'fast',
  ) => boolean;
  /** Samples exact walkable rock surface height directly from the 3D voxel density field (naturally uneven rock floor, NEVER floating over air/ocean!). */
  sampleWalkableFloor: (wx: number, wz: number, currentActorY?: number) => number | null;
  /** Returns true when solid mountain rock sits genuinely overhead above the actor's head. */
  isActorInsideTunnel: (wx: number, wz: number, currentActorY: number) => boolean;
  /** Smooth 3D density-gradient wall collision supporting arbitrary caves, branches, overhangs & cliff walls. */
  resolveTunnelWallCollisions: (pos: { x: number; z: number }, actorRadius: number, actorY: number) => boolean;
  /** Returns GPU shader uniforms for seamless heightfield-to-voxel handoff & camera-angle occlusion cutaway. */
  getPortalUniformPayload: (
    actorPos?: { x: number; y: number; z: number } | null,
    cameraPos?: { x: number; y: number; z: number } | null,
  ) => TunnelPortalUniformPayload;
  /** Excludes floating heightfield grass blades where topsoil was blasted away (preserves lush grass on thick intact mountain roofs!). */
  isInsideAnyTunnelOpenCut: (wx: number, wz: number, pad?: number) => boolean;
  /** Re-syncs any overlapping volumetric voxel chunks when heightfield craters/recovery deform terrain nearby (zero border seam!). */
  refreshChunksInBounds: (bounds?: { minX: number; maxX: number; minZ: number; maxZ: number }) => void;
  getTunnels: () => readonly TerrainTunnelRecord[];
  getTunnelCount: () => number;
  /** Returns live camera shake & FOV punch driven by active 3D seismic tearing / rock-piling deformation! */
  getActiveDeformationShake: () => { shake: number; fovPunch: number };
  tick: (
    dt: number,
    nowSec: number,
    actorPos?: { x: number; y: number; z: number } | null,
    lightScale?: number,
    cameraPos?: { x: number; y: number; z: number } | null,
  ) => void;
  clearAll: () => void;
  dispose: () => void;
}

interface TectonicRiftSegment {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  halfWidth: number;
  depth: number;
  isMain: boolean;
}

type VoxelCarveOp =
  | {
      kind: 'capsule';
      ax: number;
      ay: number;
      az: number;
      bx: number;
      by: number;
      bz: number;
      radiusX: number;
      radiusY: number;
      seed: number;
      healRatio?: number;
      openProgress?: number;
      openDurationSec?: number;
      recordId?: string;
    }
  | {
      kind: 'sphere';
      x: number;
      y: number;
      z: number;
      radius: number;
      seed: number;
      healRatio?: number;
    }
  | {
      kind: 'tectonic_rift';
      cx: number;
      cz: number;
      outerR: number;
      plateHeave: number;
      plateDrop: number;
      segments: TectonicRiftSegment[];
      seed: number;
      healRatio?: number;
      openProgress?: number;
      openDurationSec?: number;
      intensity?: number;
      recordId?: string;
    }
  | {
      kind: 'fill_mound';
      x: number;
      z: number;
      radius: number;
      height: number;
      seed: number;
      healRatio?: number;
      openProgress?: number;
      openDurationSec?: number;
    };

interface VoxelTerrainChunk3D {
  id: string;
  originX: number;
  originY: number;
  originZ: number;
  nx: number;
  ny: number;
  nz: number;
  voxelSizeXZ: number;
  voxelSizeY: number;
  /** Inset cutout box on outer heightfield: outer untouched skirt overlaps beneath heightfield for zero seam! */
  holeMinX: number;
  holeMinZ: number;
  holeMaxX: number;
  holeMaxZ: number;
  /** Live base terrain height cached per (ix, iz) column */
  baseH: Float32Array;
  /** Real 3D volumetric signed density: > 0 solid rock/earth, <= 0 open air */
  density: Float32Array;
  /** 1 for any voxel touched by a 3D volumetric carve */
  carvedMask: Uint8Array;
  /** History of 3D carve operations (replayed cleanly on merge or heightfield crater refresh!) */
  ops: VoxelCarveOp[];
  mesh: THREE.Mesh;
  geo: THREE.BufferGeometry;
}

// 12 edges of a unit voxel cube (corner indices 0..7 where bit0=x, bit1=y, bit2=z)
const CUBE_EDGES: readonly [number, number][] = [
  [0, 1],
  [2, 3],
  [4, 5],
  [6, 7],
  [0, 2],
  [1, 3],
  [4, 6],
  [5, 7],
  [0, 4],
  [1, 5],
  [2, 6],
  [3, 7],
];

function evalRockFractureNoise3D(wx: number, wy: number, wz: number, seed: number): number {
  const macro =
    Math.sin(wx * 0.72 + wz * 0.58 + wy * 0.48 + seed) *
    Math.cos(wz * 0.68 - wy * 0.82 - seed * 0.6);
  const mid = Math.sin(wx * 1.55 - wy * 1.28 + wz * 1.38 + seed * 1.35);
  const strataStep = Math.cos(Math.floor(wy * 1.9) * 1.65 + wx * 1.05 - wz * 0.92 + seed * 0.4);
  return macro * 0.36 + mid * 0.22 + strataStep * 0.14;
}

function sampleChunkBaseH(chunk: VoxelTerrainChunk3D, wx: number, wz: number): number {
  const fx = (wx - chunk.originX) / chunk.voxelSizeXZ;
  const fz = (wz - chunk.originZ) / chunk.voxelSizeXZ;
  const ix = Math.max(0, Math.min(chunk.nx - 2, Math.floor(fx)));
  const iz = Math.max(0, Math.min(chunk.nz - 2, Math.floor(fz)));
  const tx = Math.max(0, Math.min(1, fx - ix));
  const tz = Math.max(0, Math.min(1, fz - iz));
  const r0 = iz * chunk.nx + ix;
  const r1 = r0 + chunk.nx;
  const h00 = chunk.baseH[r0];
  const h10 = chunk.baseH[r0 + 1];
  const h01 = chunk.baseH[r1];
  const h11 = chunk.baseH[r1 + 1];
  return (h00 * (1 - tx) + h10 * tx) * (1 - tz) + (h01 * (1 - tx) + h11 * tx) * tz;
}

function sampleChunkDensityTrilinear(chunk: VoxelTerrainChunk3D, wx: number, wy: number, wz: number): number {
  const fx = (wx - chunk.originX) / chunk.voxelSizeXZ;
  const fy = (wy - chunk.originY) / chunk.voxelSizeY;
  const fz = (wz - chunk.originZ) / chunk.voxelSizeXZ;
  if (fx < 0 || fz < 0 || fx > chunk.nx - 1 || fz > chunk.nz - 1) {
    return sampleChunkBaseH(chunk, wx, wz) - wy;
  }
  if (fy <= 0) return Math.max(1.0, sampleChunkBaseH(chunk, wx, wz) - wy);
  if (fy >= chunk.ny - 1) return Math.min(-1.0, sampleChunkBaseH(chunk, wx, wz) - wy);

  const ix = Math.min(chunk.nx - 2, Math.floor(fx));
  const iy = Math.min(chunk.ny - 2, Math.floor(fy));
  const iz = Math.min(chunk.nz - 2, Math.floor(fz));
  const tx = fx - ix;
  const ty = fy - iy;
  const tz = fz - iz;

  const strideZ = chunk.nx;
  const strideY = chunk.nx * chunk.nz;
  const base = iy * strideY + iz * strideZ + ix;

  const c000 = chunk.density[base];
  const c100 = chunk.density[base + 1];
  const c001 = chunk.density[base + strideZ];
  const c101 = chunk.density[base + strideZ + 1];
  const c010 = chunk.density[base + strideY];
  const c110 = chunk.density[base + strideY + 1];
  const c011 = chunk.density[base + strideY + strideZ];
  const c111 = chunk.density[base + strideY + strideZ + 1];

  const x00 = c000 + (c100 - c000) * tx;
  const x01 = c001 + (c101 - c001) * tx;
  const x10 = c010 + (c110 - c010) * tx;
  const x11 = c011 + (c111 - c011) * tx;
  const y0 = x00 + (x01 - x00) * tz;
  const y1 = x10 + (x11 - x10) * tz;
  return y0 + (y1 - y0) * ty;
}

function applyVoxelCarveOp(chunk: VoxelTerrainChunk3D, op: VoxelCarveOp): number {
  const { nx, ny, nz, voxelSizeXZ, voxelSizeY, originX, originY, originZ, density, carvedMask } = chunk;
  const strideY = nx * nz;
  // Lock outer 3 horizontal voxel rings & bottom 2 solid bedrock layers so border stitches 100% seamlessly to heightfield
  // AND every (ix, iz) column mathematically guarantees a watertight surface crossing!
  const minIx = 3;
  const maxIx = nx - 4;
  const minIz = 3;
  const maxIz = nz - 4;
  const minIy = 2;
  const maxIy = ny - 2;

  let carvedCount = 0;
  const heal = op.healRatio ?? 1.0;
  if (heal <= 0.02) return 0;

  if (op.kind === 'capsule') {
    // Progressive laser-boring propagation along entry -> exit (`openProgress: 0 -> 1` drills smoothly through the mountain!)
    const boreP = Math.max(0.02, Math.min(1.0, op.openProgress ?? 1.0));
    const boreEase = boreP >= 0.995 ? 1.0 : boreP * boreP * (3 - 2 * boreP);
    const activeBx = op.ax + (op.bx - op.ax) * boreEase;
    const activeBy = op.ay + (op.by - op.ay) * boreEase;
    const activeBz = op.az + (op.bz - op.az) * boreEase;
    const segX = activeBx - op.ax;
    const segY = activeBy - op.ay;
    const segZ = activeBz - op.az;
    const segLenSq = Math.max(0.0001, segX * segX + segY * segY + segZ * segZ);
    const radiusRamp = boreP >= 0.995 ? 1.0 : 0.42 + 0.58 * Math.min(1.0, boreEase * 1.45);
    const effRx = op.radiusX * heal * radiusRamp;
    const effRy = op.radiusY * heal * radiusRamp;
    const maxR = Math.max(effRx, effRy) + 1.1;

    const ix0 = Math.max(minIx, Math.floor((Math.min(op.ax, activeBx) - maxR - originX) / voxelSizeXZ));
    const ix1 = Math.min(maxIx, Math.ceil((Math.max(op.ax, activeBx) + maxR - originX) / voxelSizeXZ));
    const iy0 = Math.max(minIy, Math.floor((Math.min(op.ay, activeBy) - maxR - originY) / voxelSizeY));
    const iy1 = Math.min(maxIy, Math.ceil((Math.max(op.ay, activeBy) + maxR - originY) / voxelSizeY));
    const iz0 = Math.max(minIz, Math.floor((Math.min(op.az, activeBz) - maxR - originZ) / voxelSizeXZ));
    const iz1 = Math.min(maxIz, Math.ceil((Math.max(op.az, activeBz) + maxR - originZ) / voxelSizeXZ));

    const invRx = 1 / Math.max(0.25, effRx);
    const invRy = 1 / Math.max(0.25, effRy);
    const avgR = (effRx + effRy) * 0.5;

    for (let iy = iy0; iy <= iy1; iy++) {
      const wy = originY + iy * voxelSizeY;
      const yOff = iy * strideY;
      for (let iz = iz0; iz <= iz1; iz++) {
        const wz = originZ + iz * voxelSizeXZ;
        const zOff = yOff + iz * nx;
        const edgeDistZ = Math.min(iz - minIz, maxIz - iz);
        for (let ix = ix0; ix <= ix1; ix++) {
          const edgeDist = Math.min(edgeDistZ, ix - minIx, maxIx - ix);
          const borderFade = edgeDist <= 0 ? 0 : edgeDist >= 2 ? 1 : edgeDist * 0.5;
          if (borderFade <= 0) continue;

          const wx = originX + ix * voxelSizeXZ;
          const t = Math.max(
            0,
            Math.min(1, ((wx - op.ax) * segX + (wy - op.ay) * segY + (wz - op.az) * segZ) / segLenSq),
          );
          const dx = wx - (op.ax + segX * t);
          const dy = wy - (op.ay + segY * t);
          const dz = wz - (op.az + segZ * t);

          const eDist = Math.hypot(dx * invRx, dy * invRy, dz * invRx) * avgR;
          if (eDist > avgR + 0.95) continue;

          // Multi-octave 3D organic rock fracture noise on walls, ceiling, AND uneven natural rock floor!
          const rockWarp = evalRockFractureNoise3D(wx, wy, wz, op.seed) * (dy < 0 ? 0.68 : 1.0);
          const effR = (avgR + rockWarp) * borderFade;
          const carveSdf = eDist - effR;
          const idx = zOff + ix;
          const prev = density[idx];
          if (carveSdf < prev) {
            if (prev > 0 && carveSdf <= 0) carvedCount++;
            density[idx] = carveSdf;
            carvedMask[idx] = 1;
          }
        }
      }
    }
  } else if (op.kind === 'sphere') {
    const effSphereR = op.radius * heal;
    const maxR = effSphereR + 1.0;
    const ix0 = Math.max(minIx, Math.floor((op.x - maxR - originX) / voxelSizeXZ));
    const ix1 = Math.min(maxIx, Math.ceil((op.x + maxR - originX) / voxelSizeXZ));
    const iy0 = Math.max(minIy, Math.floor((op.y - maxR - originY) / voxelSizeY));
    const iy1 = Math.min(maxIy, Math.ceil((op.y + maxR - originY) / voxelSizeY));
    const iz0 = Math.max(minIz, Math.floor((op.z - maxR - originZ) / voxelSizeXZ));
    const iz1 = Math.min(maxIz, Math.ceil((op.z + maxR - originZ) / voxelSizeXZ));

    for (let iy = iy0; iy <= iy1; iy++) {
      const wy = originY + iy * voxelSizeY;
      const yOff = iy * strideY;
      for (let iz = iz0; iz <= iz1; iz++) {
        const wz = originZ + iz * voxelSizeXZ;
        const zOff = yOff + iz * nx;
        const edgeDistZ = Math.min(iz - minIz, maxIz - iz);
        for (let ix = ix0; ix <= ix1; ix++) {
          const edgeDist = Math.min(edgeDistZ, ix - minIx, maxIx - ix);
          const borderFade = edgeDist <= 0 ? 0 : edgeDist >= 2 ? 1 : edgeDist * 0.5;
          if (borderFade <= 0) continue;

          const wx = originX + ix * voxelSizeXZ;
          const d = Math.hypot(wx - op.x, (wy - op.y) * 0.92, wz - op.z);
          if (d > effSphereR + 0.85) continue;
          const rockWarp = evalRockFractureNoise3D(wx, wy, wz, op.seed) * 0.72 * heal;
          const carveSdf = d - (effSphereR + rockWarp) * borderFade;
          const idx = zOff + ix;
          const prev = density[idx];
          if (carveSdf < prev) {
            if (prev > 0 && carveSdf <= 0) carvedCount++;
            density[idx] = carveSdf;
            carvedMask[idx] = 1;
          }
        }
      }
    }
  } else if (op.kind === 'tectonic_rift') {
    // True 3D Volumetric Tectonic Tearing:
    // 1) Asymmetric plate shear (hanging wall heaves UP into a tilted fault slab, footwall drops DOWN -> sheer stepped vertical rock escarpment!)
    // 2) Deep jagged 3D volumetric chasm with subtle undercut turf lips & branching secondary fissures!
    const ix0 = Math.max(minIx, Math.floor((op.cx - op.outerR - originX) / voxelSizeXZ));
    const ix1 = Math.min(maxIx, Math.ceil((op.cx + op.outerR - originX) / voxelSizeXZ));
    const iz0 = Math.max(minIz, Math.floor((op.cz - op.outerR - originZ) / voxelSizeXZ));
    const iz1 = Math.min(maxIz, Math.ceil((op.cz + op.outerR - originZ) / voxelSizeXZ));

    const segs = op.segments;
    const minSafeFloorY = originY + voxelSizeY * 2.15;
    const openP = Math.max(0.01, Math.min(1.0, op.openProgress ?? 1.0));
    const ss = (e0: number, e1: number, x: number) => {
      const t = Math.max(0, Math.min(1, (x - e0) / Math.max(1e-4, e1 - e0)));
      return t * t * (3 - 2 * t);
    };
    // 3-Stage Cinematic Seismic Escalation (NEVER pops in on frame 1!):
    // 1) Hairline fracture creeps outward first (`0 -> 0.88`)
    // 2) Chasm slowly widens & deepens, accelerating violently through mid-phase (`0.04 -> 0.96`, ease-in escalation!)
    // 3) Massive hanging-wall plate heave lags slightly behind the crack, groaning upward & surging to full step (`0.20 -> 1.0`)!
    const crackReachP = openP >= 0.995 ? 1.0 : ss(0.0, 0.88, openP);
    const fissureEscalate = openP >= 0.995 ? 1.0 : Math.pow(ss(0.04, 0.96, openP), 1.65);
    const heaveEscalate = openP >= 0.995 ? 1.0 : Math.pow(ss(0.2, 1.0, openP), 1.85);
    const propFrontR = op.outerR * (0.08 + 0.98 * crackReachP);

    for (let iz = iz0; iz <= iz1; iz++) {
      const wz = originZ + iz * voxelSizeXZ;
      const edgeDistZ = Math.min(iz - minIz, maxIz - iz);
      const colRow = iz * nx;

      for (let ix = ix0; ix <= ix1; ix++) {
        const edgeDist = Math.min(edgeDistZ, ix - minIx, maxIx - ix);
        const borderFade = edgeDist <= 0 ? 0 : edgeDist >= 3 ? 1 : edgeDist / 3;
        if (borderFade <= 0) continue;

        const wx = originX + ix * voxelSizeXZ;
        const rFromCenter = Math.hypot(wx - op.cx, wz - op.cz);
        if (rFromCenter > op.outerR) continue;
        // Progressive outward hairline crack propagation envelope
        const frontSpan = Math.max(2.0, op.outerR * 0.28);
        const propWave =
          openP >= 0.995
            ? 1.0
            : Math.max(0, Math.min(1, (propFrontR + frontSpan * 0.3 - rFromCenter) / frontSpan));
        if (propWave <= 0.01) continue;
        // Distinct amplitudes: narrow hairline fissure opens FIRST, deep chasm & heavy plate heave escalate gradually after!
        const fissureWidthAmp = heal * propWave * (0.06 + 0.94 * fissureEscalate);
        const fissureDepthAmp = heal * propWave * (0.04 + 0.96 * fissureEscalate);
        const plateHeaveAmp = heal * propWave * heaveEscalate;
        const radialFalloff = Math.pow(Math.max(0, 1 - rFromCenter / op.outerR), 1.35) * borderFade;

        let bestMainDist = Infinity;
        let bestMainSide = 1;
        let bestMainT = 0.5;
        let bestRiftDist = Infinity;
        let bestRiftHalfW = 0;
        let bestRiftDepth = 0;
        let bestRiftEndTaper = 0;

        for (let si = 0; si < segs.length; si++) {
          const s = segs[si];
          const sdx = s.bx - s.ax;
          const sdz = s.bz - s.az;
          const lenSq = Math.max(1e-4, sdx * sdx + sdz * sdz);
          const len = Math.sqrt(lenSq);
          const px = wx - s.ax;
          const pz = wz - s.az;
          const t = Math.max(0, Math.min(1, (px * sdx + pz * sdz) / lenSq));
          const cxSeg = s.ax + sdx * t;
          const czSeg = s.az + sdz * t;
          const dist = Math.hypot(wx - cxSeg, wz - czSeg);

          if (s.isMain && dist < bestMainDist) {
            bestMainDist = dist;
            const cross = (px * sdz - pz * sdx) / len;
            bestMainSide = cross >= 0 ? 1 : -1;
            bestMainT = t;
          }

          const tipEnv = s.isMain
            ? Math.min(1, Math.sin(t * Math.PI) * 1.45 + 0.35)
            : Math.min(1, (1 - t * 0.72) * Math.min(1, t * 4.5 + 0.35));
          const effW = s.halfWidth * (0.48 + 0.52 * tipEnv) * fissureWidthAmp;
          if (effW > 0.05 && dist < effW + 1.1 && dist / Math.max(0.25, effW) < bestRiftDist / Math.max(0.25, bestRiftHalfW || 1)) {
            bestRiftDist = dist;
            bestRiftHalfW = effW;
            bestRiftDepth = s.depth * (0.42 + 0.58 * tipEnv) * fissureDepthAmp;
            bestRiftEndTaper = tipEnv;
          }
        }

        const origColH = chunk.baseH[colRow + ix];
        const slabMod =
          0.76 +
          0.24 * Math.sin(wx * 0.92 + wz * 0.74 + op.seed) +
          0.14 * Math.cos(wx * 1.65 - wz * 1.38 - op.seed * 1.4);
        const lipBoost = bestMainDist < 3.6 ? 1.0 + (1 - bestMainDist / 3.6) * 0.42 : 1.0;
        const shearStep =
          (bestMainSide > 0
            ? op.plateHeave * radialFalloff * slabMod * lipBoost
            : -op.plateDrop * radialFalloff * (0.8 + 0.2 * slabMod)) * plateHeaveAmp;
        const shiftedSurfaceY = origColH + shearStep;
        const nearScarp = bestMainDist < 1.35 * borderFade && bestMainT >= 0 && bestMainT <= 1;

        for (let iy = minIy; iy <= maxIy; iy++) {
          const wy = originY + iy * voxelSizeY;
          const idx = iy * strideY + colRow + ix;

          if (Math.abs(shearStep) > 0.01) {
            density[idx] += shearStep;
            if (nearScarp && wy <= shiftedSurfaceY - 0.14 && wy >= origColH - op.plateDrop * plateHeaveAmp - 0.8) {
              carvedMask[idx] = Math.max(carvedMask[idx], 1);
            }
          }

          if (bestRiftHalfW > 0.06 && bestRiftDist < bestRiftHalfW + 0.85) {
            const riftFloorY = Math.max(minSafeFloorY, shiftedSurfaceY - bestRiftDepth);
            if (wy >= riftFloorY - 0.5 && wy <= shiftedSurfaceY + 1.2) {
              const depthBelowRim = Math.max(0, shiftedSurfaceY - wy);
              const depthFrac = Math.min(1, depthBelowRim / Math.max(0.5, bestRiftDepth));
              // Stepped jagged V-canyon / fractured fault wall profile (wide cracked top -> terraced rock ledges -> narrow deep seam)
              // Gives razor-sharp sunlit & shadowed rock strata walls AND allows players to naturally scramble back out!
              const canyonProf =
                depthFrac < 0.30
                  ? 1.02 - (depthFrac / 0.30) * 0.14
                  : depthFrac < 0.72
                    ? 0.88 - ((depthFrac - 0.30) / 0.42) * 0.32
                    : Math.max(0.24, 0.56 - ((depthFrac - 0.72) / 0.28) * 0.32);
              const rockJag = evalRockFractureNoise3D(wx, wy, wz, op.seed) * 0.36 * fissureWidthAmp;
              const localW = Math.max(0.16, (bestRiftHalfW * canyonProf + rockJag) * borderFade);
              const floorSoft = wy < riftFloorY ? (riftFloorY - wy) * 1.85 : 0;
              const riftSdf = Math.max(bestRiftDist - localW, floorSoft - 0.32 * bestRiftEndTaper);
              const prev = density[idx];
              if (riftSdf < prev) {
                if (prev > 0 && riftSdf <= 0) carvedCount++;
                density[idx] = riftSdf;
                carvedMask[idx] = 2; // Torn tectonic canyon wall & crevice seam
              } else if (bestRiftDist < localW + 0.45 && wy <= shiftedSurfaceY + 0.20) {
                carvedMask[idx] = Math.max(carvedMask[idx], 2);
              }
            }
          }
        }
      }
    }
  } else if (op.kind === 'fill_mound') {
    // True chronological 3D volumetric rock/earth filling (e.g. Rock Slide / Stone Edge filling up an open Earthquake chasm or tunnel!)
    const ix0 = Math.max(minIx, Math.floor((op.x - op.radius - originX) / voxelSizeXZ));
    const ix1 = Math.min(maxIx, Math.ceil((op.x + op.radius - originX) / voxelSizeXZ));
    const iz0 = Math.max(minIz, Math.floor((op.z - op.radius - originZ) / voxelSizeXZ));
    const iz1 = Math.min(maxIz, Math.ceil((op.z + op.radius - originZ) / voxelSizeXZ));
    const maxSafeTopY = originY + (ny - 2) * voxelSizeY - 0.25;

    for (let iz = iz0; iz <= iz1; iz++) {
      const wz = originZ + iz * voxelSizeXZ;
      const edgeDistZ = Math.min(iz - minIz, maxIz - iz);
      const colRow = iz * nx;
      for (let ix = ix0; ix <= ix1; ix++) {
        const edgeDist = Math.min(edgeDistZ, ix - minIx, maxIx - ix);
        const borderFade = edgeDist <= 0 ? 0 : edgeDist >= 3 ? 1 : edgeDist / 3;
        if (borderFade <= 0) continue;

        const wx = originX + ix * voxelSizeXZ;
        const r = Math.hypot(wx - op.x, wz - op.z);
        if (r >= op.radius) continue;
        const fall = Math.pow(Math.max(0, 1 - r / op.radius), 1.2) * borderFade;
        const rubbleNoise =
          0.82 +
          0.18 * Math.sin(wx * 1.45 + wz * 1.22 + op.seed) +
          0.12 * Math.cos(wx * 2.35 - wz * 1.92 - op.seed * 1.3);

        // Locate current highest solid rock surface in this column (works seamlessly inside deep rifts & caves!)
        let curTopY = originY + minIy * voxelSizeY;
        for (let iy = maxIy; iy >= minIy; iy--) {
          const d = density[iy * strideY + colRow + ix];
          if (d > 0) {
            const wy = originY + iy * voxelSizeY;
            if (iy < maxIy) {
              const dAbove = density[(iy + 1) * strideY + colRow + ix];
              const denom = d - dAbove;
              const frac = Math.abs(denom) > 1e-5 ? Math.max(0, Math.min(1, d / denom)) : 0.5;
              curTopY = wy + frac * voxelSizeY;
            } else {
              curTopY = wy;
            }
            break;
          }
        }

        const origColH = chunk.baseH[colRow + ix];
        const deficit = Math.max(0, origColH - curTopY);
        const fillOpen = Math.max(0.02, Math.min(1.0, op.openProgress ?? 1.0));
        // Smooth ease-in-out rock-piling curve (starts softly as first stones land, piles steadily into full scree mound!)
        const fillS = fillOpen * fillOpen * (3 - 2 * fillOpen);
        const fillEase = Math.pow(fillS, 1.25);
        // Tumbling rocks naturally funnel into deep cracks first (extra crevice packing!) and then pile upward into a mound!
        const fillAdd = (op.height * heal * fall * rubbleNoise + Math.min(deficit, op.height * heal * fall * 0.95)) * fillEase;
        const newTopY = Math.min(maxSafeTopY, curTopY + fillAdd);

        for (let iy = minIy; iy <= maxIy; iy++) {
          const wy = originY + iy * voxelSizeY;
          if (wy > newTopY + voxelSizeY * 1.2) continue;
          const idx = iy * strideY + colRow + ix;
          const prev = density[idx];
          const fillSdf = newTopY - wy;
          if (fillSdf > prev) {
            if (prev <= 0 && fillSdf > 0) carvedCount++;
            density[idx] = fillSdf;
            // Replace dark chasm abyss (2) with bright rough piled rock rubble (1)!
            carvedMask[idx] = 1;
          } else if (wy <= newTopY + 0.35 && carvedMask[idx] === 2) {
            carvedMask[idx] = 1;
          }
        }
      }
    }
  }

  return carvedCount;
}

/**
 * Watertight 3D Surface Nets Mesher (`density > 0` = solid rock/earth, `density <= 0` = air):
 * - Emits ONE smooth organic vertex per sign-changing voxel cell -> crisp natural rock cavities with zero staircase jaggies.
 * - Strictly outward-facing right-handed quads (`(v1-v0)×(v2-v0)` points from solid -> air) across all 3 axes.
 * - Computes `aVoxelCarved` per vertex (`0` = untouched natural hillside grass/biome, `1` = blasted interior rock wall/ceiling/uneven floor).
 */
function rebuildChunkSurfaceNetsGeometry(chunk: VoxelTerrainChunk3D): void {
  const { nx, ny, nz, voxelSizeXZ, voxelSizeY, originX, originY, originZ, density, carvedMask } = chunk;
  const strideY = nx * nz;
  const cnx = nx - 1;
  const cny = ny - 1;
  const cnz = nz - 1;
  const cStrideY = cnx * cnz;

  const cellToVert = new Int32Array(cnx * cny * cnz);
  cellToVert.fill(-1);

  const positions: number[] = [];
  const carvedVals: number[] = [];
  const indices: number[] = [];

  const cornerD = new Float32Array(8);
  const cornerX = [0, 1, 0, 1, 0, 1, 0, 1];
  const cornerY = [0, 0, 1, 1, 0, 0, 1, 1];
  const cornerZ = [0, 0, 0, 0, 1, 1, 1, 1];

  // Pass 1: Locate every sign-changing voxel cell & place its Surface Nets vertex at the mean zero-crossing
  for (let cy = 0; cy < cny; cy++) {
    const wy0 = originY + cy * voxelSizeY;
    const yBase0 = cy * strideY;
    const yBase1 = yBase0 + strideY;
    const cyOff = cy * cStrideY;

    for (let cz = 0; cz < cnz; cz++) {
      const wz0 = originZ + cz * voxelSizeXZ;
      const z0 = cz * nx;
      const z1 = z0 + nx;
      const czOff = cyOff + cz * cnx;

      for (let cx = 0; cx < cnx; cx++) {
        const i000 = yBase0 + z0 + cx;
        const i100 = i000 + 1;
        const i010 = yBase1 + z0 + cx;
        const i110 = i010 + 1;
        const i001 = yBase0 + z1 + cx;
        const i101 = i001 + 1;
        const i011 = yBase1 + z1 + cx;
        const i111 = i011 + 1;

        const d0 = density[i000];
        const d1 = density[i100];
        const d2 = density[i010];
        const d3 = density[i110];
        const d4 = density[i001];
        const d5 = density[i101];
        const d6 = density[i011];
        const d7 = density[i111];

        let solidBits = 0;
        if (d0 > 0) solidBits |= 1;
        if (d1 > 0) solidBits |= 2;
        if (d2 > 0) solidBits |= 4;
        if (d3 > 0) solidBits |= 8;
        if (d4 > 0) solidBits |= 16;
        if (d5 > 0) solidBits |= 32;
        if (d6 > 0) solidBits |= 64;
        if (d7 > 0) solidBits |= 128;

        if (solidBits === 0 || solidBits === 255) continue;

        cornerD[0] = d0;
        cornerD[1] = d1;
        cornerD[2] = d2;
        cornerD[3] = d3;
        cornerD[4] = d4;
        cornerD[5] = d5;
        cornerD[6] = d6;
        cornerD[7] = d7;

        let sx = 0;
        let sy = 0;
        let sz = 0;
        let edgeCrossings = 0;
        for (let ei = 0; ei < 12; ei++) {
          const a = CUBE_EDGES[ei][0];
          const b = CUBE_EDGES[ei][1];
          const da = cornerD[a];
          const db = cornerD[b];
          if ((da > 0) === (db > 0)) continue;
          const denom = da - db;
          const t = Math.abs(denom) > 1e-6 ? Math.max(0, Math.min(1, da / denom)) : 0.5;
          sx += cornerX[a] + (cornerX[b] - cornerX[a]) * t;
          sy += cornerY[a] + (cornerY[b] - cornerY[a]) * t;
          sz += cornerZ[a] + (cornerZ[b] - cornerZ[a]) * t;
          edgeCrossings++;
        }

        const invC = edgeCrossings > 0 ? 1 / edgeCrossings : 1;
        const wx = originX + (cx + sx * invC) * voxelSizeXZ;
        let wy = wy0 + sy * invC * voxelSizeY;
        const wz = wz0 + sz * invC * voxelSizeXZ;

        // Gently tuck untouched outer skirt (strictly beyond holeBox) 3cm below heightfield so zero Z-fighting occurs at chunk boundary!
        const outsideHole =
          wx < chunk.holeMinX || wx > chunk.holeMaxX || wz < chunk.holeMinZ || wz > chunk.holeMaxZ;
        if (outsideHole) {
          const outDist = Math.max(
            chunk.holeMinX - wx,
            wx - chunk.holeMaxX,
            chunk.holeMinZ - wz,
            wz - chunk.holeMaxZ,
          );
          if (outDist > 0.15) {
            wy -= Math.min(0.035, (outDist - 0.15) * 0.05);
          }
        }

        const maxCarved = Math.max(
          carvedMask[i000],
          carvedMask[i100],
          carvedMask[i010],
          carvedMask[i110],
          carvedMask[i001],
          carvedMask[i101],
          carvedMask[i011],
          carvedMask[i111],
        );
        let carvedVal = 0;
        if (maxCarved >= 2) {
          const origH = sampleChunkBaseH(chunk, wx, wz);
          const depthBelowOrig = origH - wy;
          // Encode fractured canyon strata depth (1.0..2.0) smoothly so canyon walls stay richly textured & only deepest crease shadows!
          carvedVal = 1.0 + Math.min(1.0, Math.max(0.08, (depthBelowOrig + 0.10) / 2.65));
        } else if (maxCarved === 1) {
          const origH = sampleChunkBaseH(chunk, wx, wz);
          const depthBelowOrig = origH - wy;
          // Freshly excavated walls, cave ceilings, and rough uneven cave floors expose real mountain rock strata!
          carvedVal = depthBelowOrig > 0.06 ? Math.min(1.0, 0.55 + depthBelowOrig * 0.65) : 0.42;
        }

        const vertIdx = positions.length / 3;
        positions.push(wx, wy, wz);
        carvedVals.push(carvedVal);
        cellToVert[czOff + cx] = vertIdx;
      }
    }
  }

  // Pass 2: Emit watertight outward-oriented quads around EVERY sign-changing grid edge (including iy=0 bottom layer!).
  for (let iy = 0; iy < ny - 1; iy++) {
    const yOff = iy * strideY;
    for (let iz = 0; iz < nz - 1; iz++) {
      const zOff = yOff + iz * nx;
      for (let ix = 0; ix < nx - 1; ix++) {
        const idx0 = zOff + ix;
        const d0 = density[idx0];
        const s0 = d0 > 0;

        // 1. +X edge: (ix, iy, iz) -> (ix+1, iy, iz) (requires iy >= 1 && iz >= 1)
        if (iy >= 1 && iz >= 1 && ix < cnx) {
          const s1 = density[idx0 + 1] > 0;
          if (s0 !== s1) {
            const v00 = cellToVert[(iy - 1) * cStrideY + (iz - 1) * cnx + ix];
            const v10 = cellToVert[iy * cStrideY + (iz - 1) * cnx + ix];
            const v11 = cellToVert[iy * cStrideY + iz * cnx + ix];
            const v01 = cellToVert[(iy - 1) * cStrideY + iz * cnx + ix];
            if (v00 >= 0 && v10 >= 0 && v11 >= 0 && v01 >= 0) {
              if (s0) {
                indices.push(v00, v10, v11, v00, v11, v01);
              } else {
                indices.push(v00, v11, v10, v00, v01, v11);
              }
            }
          }
        }

        // 2. +Y edge: (ix, iy, iz) -> (ix, iy+1, iz) (valid for ALL iy >= 0, requires ix >= 1 && iz >= 1)
        if (ix >= 1 && iz >= 1 && iy < cny) {
          const s1 = density[idx0 + strideY] > 0;
          if (s0 !== s1) {
            const v00 = cellToVert[iy * cStrideY + (iz - 1) * cnx + (ix - 1)];
            const v01 = cellToVert[iy * cStrideY + iz * cnx + (ix - 1)];
            const v11 = cellToVert[iy * cStrideY + iz * cnx + ix];
            const v10 = cellToVert[iy * cStrideY + (iz - 1) * cnx + ix];
            if (v00 >= 0 && v01 >= 0 && v11 >= 0 && v10 >= 0) {
              if (s0) {
                indices.push(v00, v01, v11, v00, v11, v10);
              } else {
                indices.push(v00, v11, v01, v00, v10, v11);
              }
            }
          }
        }

        // 3. +Z edge: (ix, iy, iz) -> (ix, iy, iz+1) (requires ix >= 1 && iy >= 1)
        if (ix >= 1 && iy >= 1 && iz < cnz) {
          const s1 = density[idx0 + nx] > 0;
          if (s0 !== s1) {
            const v00 = cellToVert[(iy - 1) * cStrideY + iz * cnx + (ix - 1)];
            const v10 = cellToVert[(iy - 1) * cStrideY + iz * cnx + ix];
            const v11 = cellToVert[iy * cStrideY + iz * cnx + ix];
            const v01 = cellToVert[iy * cStrideY + iz * cnx + (ix - 1)];
            if (v00 >= 0 && v10 >= 0 && v11 >= 0 && v01 >= 0) {
              if (s0) {
                indices.push(v00, v10, v11, v00, v11, v01);
              } else {
                indices.push(v00, v11, v10, v00, v01, v11);
              }
            }
          }
        }
      }
    }
  }

  chunk.geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  chunk.geo.setAttribute('aVoxelCarved', new THREE.Float32BufferAttribute(carvedVals, 1));
  chunk.geo.setIndex(indices);
  chunk.geo.computeVertexNormals();
  chunk.geo.computeBoundingBox();
  chunk.geo.computeBoundingSphere();
}

/** Global active volumetric terrain bridge so `getWalkableSurfaceHeight3D` automatically walks through carved 3D caves! */
let activeGlobalTunnelManager: TerrainTunnelManager3D | null = null;

export function setActiveTerrainTunnelManager3D(mgr: TerrainTunnelManager3D | null): void {
  activeGlobalTunnelManager = mgr;
}

export function sampleActiveTunnelWalkableHeight3D(wx: number, wz: number, currentActorY?: number): number | null {
  const mgr = activeGlobalTunnelManager;
  if (!mgr) return null;
  return mgr.sampleWalkableFloor(wx, wz, currentActorY);
}

/**
 * True 3D Volumetric SDF + Surface Nets Destructible Mountain & Tunnel Engine:
 * - Zero preset tunnel models, zero rigid flat artificial floors!
 * - Promotes any mountain/cliff hit by high-energy beams into a real 3D volumetric density field (`density = H(x,z) - y`),
 *   subtracts an organically fractured 3D rock blast volume, and meshes a watertight continuous Surface Nets terrain chunk.
 * - Shares live `terrainShader3D` uniforms by reference so untouched grassy hills AND carved rock strata match 1:1.
 * - Walkable floor & wall collision sample the live 3D density field directly — uneven rocky floors, intersecting tunnels,
 *   cliff overhangs, and ZERO floating floor over open air or ocean!
 */
export function createTerrainTunnelManager3D(params: {
  root: THREE.Object3D;
  getTerrainHeight: (wx: number, wz: number) => number;
  particles?: PhysicalParticleField3D;
  terrainMaterial?: THREE.Material | null;
}): TerrainTunnelManager3D {
  const { root, getTerrainHeight, particles } = params;
  const hasDom = typeof document !== 'undefined';

  const group = new THREE.Group();
  group.name = 'Voxel_Destructible_Terrain_3D';
  group.userData.noGround = true;
  root.add(group);

  const chunks: VoxelTerrainChunk3D[] = [];
  const tunnelRecords: TerrainTunnelRecord[] = [];
  const riftSlabGroup = new THREE.Group();
  riftSlabGroup.name = 'Tectonic_Rift_Crust_Slabs';
  riftSlabGroup.userData.noGround = true;
  tagSceneCategory3D(riftSlabGroup, 'terrain');
  root.add(riftSlabGroup);
  const riftSlabs: {
    recordId: string;
    mesh: THREE.Group;
    slabItems: { mesh: THREE.Mesh; x: number; z: number; hSc: number; origGroundY: number }[];
    disposables: (THREE.BufferGeometry | THREE.Material)[];
  }[] = [];
  const holeBoxVecs: THREE.Vector4[] = Array.from(
    { length: MAX_VOXEL_TERRAIN_CHUNKS },
    () => new THREE.Vector4(0, 0, 0, 0),
  );
  const cutawayVec = new THREE.Vector4(0, -999, 0, 0);
  let cutawayAlpha = 0;
  let hasTickedCutaway = false;
  let lastCamPos: { x: number; y: number; z: number } | null = null;
  let activeBoxCount = 0;
  let seq = 1;

  let sharedVoxelMat: THREE.Material =
    hasDom && params.terrainMaterial instanceof THREE.ShaderMaterial
      ? createVoxelChunkMaterialFromTerrain3D(params.terrainMaterial)
      : new THREE.MeshLambertMaterial({ color: 0x6f8b52, side: THREE.FrontSide });

  const setTerrainMaterial: TerrainTunnelManager3D['setTerrainMaterial'] = (mat) => {
    const nextMat: THREE.Material =
      hasDom && mat instanceof THREE.ShaderMaterial
        ? createVoxelChunkMaterialFromTerrain3D(mat)
        : new THREE.MeshLambertMaterial({ color: 0x6f8b52, side: THREE.FrontSide });
    const prevMat = sharedVoxelMat;
    sharedVoxelMat = nextMat;
    for (let i = 0; i < chunks.length; i++) {
      chunks[i].mesh.material = sharedVoxelMat;
    }
    for (let i = 0; i < riftSlabs.length; i++) {
      for (const sm of riftSlabs[i].slabItems) {
        sm.mesh.material = sharedVoxelMat;
      }
    }
    prevMat.dispose();
  };

  const rebuildBoxUniforms = () => {
    let idx = 0;
    for (let i = 0; i < chunks.length && idx < MAX_VOXEL_TERRAIN_CHUNKS; i++) {
      const c = chunks[i];
      // HARD SAFETY INVARIANT: NEVER discard the outer heightfield unless this chunk actually owns rendered triangles!
      const idxAttr = c.geo.getIndex();
      if (!idxAttr || idxAttr.count <= 0) continue;
      holeBoxVecs[idx].set(c.holeMinX, c.holeMinZ, c.holeMaxX, c.holeMaxZ);
      idx++;
    }
    activeBoxCount = idx;
    for (let j = idx; j < MAX_VOXEL_TERRAIN_CHUNKS; j++) {
      holeBoxVecs[j].set(0, 0, 0, 0);
    }
  };

  const disposeChunkAt = (idx: number) => {
    const c = chunks[idx];
    if (!c) return;
    group.remove(c.mesh);
    c.geo.dispose();
    chunks.splice(idx, 1);
  };

  const createInitializedChunk = (
    reqMinX: number,
    reqMaxX: number,
    reqMinZ: number,
    reqMaxZ: number,
    reqMinY: number,
    reqMaxY: number,
    preferredCellXZ = VOXEL_CELL_SIZE,
  ): VoxelTerrainChunk3D => {
    // Generous untouched border skirt around the carved region so heightfield handoff is 100% seamless
    const padXZ = 4.6;
    const rawMinX = reqMinX - padXZ;
    const rawMaxX = reqMaxX + padXZ;
    const rawMinZ = reqMinZ - padXZ;
    const rawMaxZ = reqMaxZ + padXZ;

    const maxSpanCells = 54; // Fast < 6ms Surface Nets remeshing, dynamically scales cell size so wide merges NEVER crop!
    const spanX = Math.max(14.0, rawMaxX - rawMinX);
    const spanZ = Math.max(14.0, rawMaxZ - rawMinZ);
    const voxelSizeXZ = Math.max(preferredCellXZ, Math.max(spanX, spanZ) / (maxSpanCells - 1));
    const nx = Math.max(20, Math.min(maxSpanCells, Math.ceil(spanX / voxelSizeXZ) + 1));
    const nz = Math.max(20, Math.min(maxSpanCells, Math.ceil(spanZ / voxelSizeXZ) + 1));
    const cx = (rawMinX + rawMaxX) * 0.5;
    const cz = (rawMinZ + rawMaxZ) * 0.5;
    const originX = cx - (nx - 1) * 0.5 * voxelSizeXZ;
    const originZ = cz - (nz - 1) * 0.5 * voxelSizeXZ;

    const baseH = new Float32Array(nx * nz);
    let minH = Infinity;
    let maxH = -Infinity;
    for (let iz = 0; iz < nz; iz++) {
      const wz = originZ + iz * voxelSizeXZ;
      const row = iz * nx;
      for (let ix = 0; ix < nx; ix++) {
        const wx = originX + ix * voxelSizeXZ;
        const h = getTerrainHeight(wx, wz);
        baseH[row + ix] = h;
        if (h < minH) minH = h;
        if (h > maxH) maxH = h;
      }
    }

    // Dynamic vertical cell sizing guarantees 100% of [minH - 2.6, maxH + 2.8] ALWAYS fits — even on 60m alpine cliffs!
    const maxCellsY = 48;
    const originY = Math.floor(Math.min(reqMinY - 3.2, minH - 2.6));
    const topY = Math.ceil(Math.max(reqMaxY + 2.8, maxH + 2.8));
    const spanY = Math.max(12.0, topY - originY);
    const voxelSizeY = Math.max(VOXEL_CELL_SIZE, spanY / (maxCellsY - 1));
    const ny = Math.max(18, Math.min(maxCellsY, Math.ceil(spanY / voxelSizeY) + 1));

    const density = new Float32Array(nx * ny * nz);
    const carvedMask = new Uint8Array(nx * ny * nz);
    const strideY = nx * nz;
    for (let iy = 0; iy < ny; iy++) {
      const wy = originY + iy * voxelSizeY;
      const yOff = iy * strideY;
      for (let iz = 0; iz < nz; iz++) {
        const zOff = iz * nx;
        for (let ix = 0; ix < nx; ix++) {
          density[yOff + zOff + ix] = baseH[zOff + ix] - wy;
        }
      }
    }

    const inset = voxelSizeXZ * 2.1;
    const geo = new THREE.BufferGeometry();
    const mesh = new THREE.Mesh(geo, sharedVoxelMat);
    mesh.name = `Voxel_Carved_Mountain_${seq}`;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.userData.noGround = true;
    tagSceneCategory3D(mesh, 'terrain');
    group.add(mesh);

    return {
      id: `vchk_${seq++}`,
      originX,
      originY,
      originZ,
      nx,
      ny,
      nz,
      voxelSizeXZ,
      voxelSizeY,
      holeMinX: originX + inset,
      holeMinZ: originZ + inset,
      holeMaxX: originX + (nx - 1) * voxelSizeXZ - inset,
      holeMaxZ: originZ + (nz - 1) * voxelSizeXZ - inset,
      baseH,
      density,
      carvedMask,
      ops: [],
      mesh,
      geo,
    };
  };

  /** Finds an existing chunk covering the carved region, merges overlapping chunks cleanly, or creates a fresh chunk. */
  const acquireChunkForBounds = (
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    minY: number,
    maxY: number,
    preferredCellXZ = VOXEL_CELL_SIZE,
  ): VoxelTerrainChunk3D => {
    // 1. Reuse existing chunk directly if it already contains the entire new carve with safe untouched border!
    for (let i = 0; i < chunks.length; i++) {
      const c = chunks[i];
      const safeMarginXZ = c.voxelSizeXZ * 3.5;
      const safeMarginY = c.voxelSizeY * 2.2;
      const cMaxX = c.originX + (c.nx - 1) * c.voxelSizeXZ;
      const cMaxZ = c.originZ + (c.nz - 1) * c.voxelSizeXZ;
      const cMaxY = c.originY + (c.ny - 1) * c.voxelSizeY;
      if (
        minX >= c.originX + safeMarginXZ &&
        maxX <= cMaxX - safeMarginXZ &&
        minZ >= c.originZ + safeMarginXZ &&
        maxZ <= cMaxZ - safeMarginXZ &&
        minY >= c.originY + safeMarginY &&
        maxY <= cMaxY - safeMarginY
      ) {
        return c;
      }
    }

    // 2. If new carve overlaps any existing chunk's holeBox, merge them into a unified chunk & replay past ops!
    let unionMinX = minX;
    let unionMaxX = maxX;
    let unionMinZ = minZ;
    let unionMaxZ = maxZ;
    let unionMinY = minY;
    let unionMaxY = maxY;
    const replayOps: VoxelCarveOp[] = [];
    const overlapIndices: number[] = [];

    for (let i = 0; i < chunks.length; i++) {
      const c = chunks[i];
      const overlaps =
        maxX + 3.5 >= c.holeMinX &&
        minX - 3.5 <= c.holeMaxX &&
        maxZ + 3.5 >= c.holeMinZ &&
        minZ - 3.5 <= c.holeMaxZ;
      if (overlaps) {
        overlapIndices.push(i);
        unionMinX = Math.min(unionMinX, c.holeMinX);
        unionMaxX = Math.max(unionMaxX, c.holeMaxX);
        unionMinZ = Math.min(unionMinZ, c.holeMinZ);
        unionMaxZ = Math.max(unionMaxZ, c.holeMaxZ);
        unionMinY = Math.min(unionMinY, c.originY + 2.4);
        unionMaxY = Math.max(unionMaxY, c.originY + (c.ny - 1) * c.voxelSizeY - 2.4);
        for (const op of c.ops) replayOps.push(op);
      }
    }

    for (let k = overlapIndices.length - 1; k >= 0; k--) {
      disposeChunkAt(overlapIndices[k]);
    }

    const chunk = createInitializedChunk(unionMinX, unionMaxX, unionMinZ, unionMaxZ, unionMinY, unionMaxY, preferredCellXZ);
    if (replayOps.length > 0) {
      for (const op of replayOps) {
        applyVoxelCarveOp(chunk, op);
        chunk.ops.push(op);
      }
      // CRITICAL: Immediately mesh replayed ops so even if a subsequent carve exits early, the merged chunk NEVER has 0 triangles!
      rebuildChunkSurfaceNetsGeometry(chunk);
    }
    chunks.push(chunk);
    if (chunks.length > MAX_VOXEL_TERRAIN_CHUNKS) {
      disposeChunkAt(0);
    }
    rebuildBoxUniforms();
    return chunk;
  };

  /** Builds an irregular fractured polygonal rock+crust slab geometry using live `sharedVoxelMat` (top crust matches any biome/weather 1:1, snapped fractured sides expose raw stratified bedrock!). */
  const buildFracturedCrustSlabGeometry = (slabSeed: number): THREE.BufferGeometry => {
    const raw = new THREE.CylinderGeometry(0.68, 0.88, 0.78, 7, 2);
    const nonIdx = raw.toNonIndexed();
    raw.dispose();
    const pos = nonIdx.getAttribute('position') as THREE.BufferAttribute;
    // Deterministically fracture perimeter vertices by quantized angle so adjacent faces share jagged rock corners!
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const r = Math.hypot(vx, vz);
      if (r > 0.05) {
        const ang = Math.atan2(vz, vx);
        const jag =
          1.0 +
          0.26 * Math.sin(ang * 3.0 + slabSeed * 1.7) +
          0.16 * Math.cos(ang * 5.0 - slabSeed * 2.3) +
          (vy > 0.1 ? -0.06 : 0.08);
        const yWarp = 0.09 * Math.sin(ang * 2.0 + slabSeed * 3.1) * (vy > 0 ? 1.0 : 0.4);
        pos.setXYZ(i, vx * jag, vy + yWarp, vz * jag);
      } else if (vy > 0) {
        pos.setY(i, vy + 0.06);
      }
    }
    nonIdx.computeVertexNormals();
    const norm = nonIdx.getAttribute('normal') as THREE.BufferAttribute;
    const carved = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      const ny = norm.getY(i);
      // Top fractured crust keeps biome ground/snow/grass (`0.0`); snapped steep rock edges & underside expose raw bedrock (`0.95..1.25`)!
      carved[i] = ny > 0.62 ? 0.0 : ny < -0.2 ? 1.25 : 0.95;
    }
    nonIdx.setAttribute('aVoxelCarved', new THREE.BufferAttribute(carved, 1));
    return nonIdx;
  };

  /** Re-seats or prunes earlier tilted crust slabs if a subsequent Earthquake carved away the ground underneath them — zero floating slabs! */
  const reseatExistingRiftSlabs = () => {
    for (let i = 0; i < riftSlabs.length; i++) {
      const groupRec = riftSlabs[i];
      for (let j = groupRec.slabItems.length - 1; j >= 0; j--) {
        const item = groupRec.slabItems[j];
        const newY = sampleWalkableFloor(item.x, item.z, item.origGroundY + 3.2);
        if (newY === null || newY < item.origGroundY - 0.72) {
          // Ground under this slab was torn open into a deeper chasm -> remove it so it NEVER floats in mid-air!
          groupRec.mesh.remove(item.mesh);
          groupRec.slabItems.splice(j, 1);
        } else {
          item.mesh.position.y = newY - 0.14 * item.hSc;
        }
      }
    }
  };

  const spawnTiltedCrustSlabs = (
    recordId: string,
    segments: TectonicRiftSegment[],
    _biome: BiomeId,
    plateHeave: number,
    seed: number,
  ) => {
    const disposables: (THREE.BufferGeometry | THREE.Material)[] = [];
    const slabItems: { mesh: THREE.Mesh; x: number; z: number; hSc: number; origGroundY: number }[] = [];
    const slabHolder = new THREE.Group();
    slabHolder.userData.noGround = true;
    const mainSegs = segments.filter((s) => s.isMain);
    let placed = 0;

    for (let si = 0; si < mainSegs.length; si++) {
      const s = mainSegs[si];
      const sdx = s.bx - s.ax;
      const sdz = s.bz - s.az;
      const len = Math.max(0.5, Math.hypot(sdx, sdz));
      const nx = -sdz / len;
      const nz = sdx / len;
      const yaw = Math.atan2(sdx, sdz);

      for (let k = 0; k < 2; k++) {
        const t = 0.24 + k * 0.52;
        const side = (si + k) % 3 === 0 ? -1 : 1; // Mostly along the uplifted hanging-wall lip!
        const offset = (s.halfWidth + 0.42 + ((si * 3 + k) % 2) * 0.24) * side;
        const sx = s.ax + sdx * t + nx * offset;
        const sz = s.az + sdz * t + nz * offset;
        const origGroundY = getTerrainHeight(sx, sz);
        const baseY = sampleWalkableFloor(sx, sz, origGroundY + plateHeave + 1.4) ?? origGroundY;
        // Skip spawning a rim slab if this spot itself sits deep inside an earlier overlapping chasm
        if (baseY < origGroundY - 0.55) continue;

        const slabGeo = buildFracturedCrustSlabGeometry(seed + placed * 7.13);
        disposables.push(slabGeo);
        const slabMesh = new THREE.Mesh(slabGeo, sharedVoxelMat);
        slabMesh.receiveShadow = true;
        slabMesh.userData.noGround = true;

        const wSc = 0.74 + Math.abs(Math.sin(seed + placed * 2.1)) * 0.56;
        const hSc = 0.68 + Math.abs(Math.cos(seed + placed * 1.7)) * 0.44;
        const dSc = 0.70 + Math.abs(Math.sin(seed * 1.3 + placed * 3.1)) * 0.52;
        slabMesh.scale.set(wSc, hSc, dSc);
        // Embed base deeply into the torn lip so slabs ALWAYS look snapped out of the crust, NEVER floating!
        slabMesh.position.set(sx, baseY - 0.14 * hSc, sz);
        // Tilt outward 20°-34° so top crust keeps matching biome snow/grass while snapped sides reveal rock strata!
        const tiltRad = (0.34 + Math.abs(Math.sin(seed + placed * 1.9)) * 0.24) * side;
        slabMesh.rotation.set(0, yaw + Math.sin(seed + placed) * 0.32, tiltRad, 'YXZ');
        slabHolder.add(slabMesh);
        slabItems.push({ mesh: slabMesh, x: sx, z: sz, hSc, origGroundY });
        placed++;
      }
    }

    tagSceneCategory3D(slabHolder, 'terrain');
    riftSlabGroup.add(slabHolder);
    riftSlabs.push({ recordId, mesh: slabHolder, slabItems, disposables });
    if (riftSlabs.length > MAX_VOXEL_TERRAIN_CHUNKS * 2) {
      const oldest = riftSlabs.shift();
      if (oldest) {
        riftSlabGroup.remove(oldest.mesh);
        for (const d of oldest.disposables) d.dispose();
      }
    }
  };

  const tryCarveTectonicRift: TerrainTunnelManager3D['tryCarveTectonicRift'] = (req) => {
    const urbanProt = req.getUrbanProtection?.(req.x, req.z) ?? 0;
    if (urbanProt >= 0.85) {
      return { carved: false, lengthM: 0, depthM: 0, plateStepM: 0, carvedVoxels: 0 };
    }

    const seed = Math.random() * 900 + 17;
    const baseAngle =
      typeof req.dirX === 'number' && typeof req.dirZ === 'number' && Math.hypot(req.dirX, req.dirZ) > 0.1
        ? Math.atan2(req.dirZ, req.dirX) + (Math.random() - 0.5) * 0.45
        : Math.random() * Math.PI * 2;
    const intensity = Math.max(0.05, Number.isFinite(req.intensity) ? (req.intensity as number) : 1.0);
    const rawRScale = req.radius / 4.2;
    const baseScale = Math.min(1.65, rawRScale) + Math.max(0, rawRScale - 1.65) * 0.72;
    const scale = Math.max(0.5, baseScale * (0.65 + intensity * 0.35));
    const totalLen = Math.max(7.5, (9.4 + req.power * 0.024) * scale);
    const halfLen = totalLen * 0.5;
    const riftDepth = Math.max(1.0, (1.95 + req.power * 0.0065) * Math.max(0.75, Math.sqrt(scale)) * (0.45 + intensity * 0.55));
    const riftHalfW = Math.max(0.45, 0.72 * Math.max(0.75, Math.pow(scale, 0.72)) * (0.6 + intensity * 0.4));
    const plateHeave = Math.max(0.35, (0.68 + req.power * 0.0038) * Math.max(0.75, Math.sqrt(scale)) * (0.45 + intensity * 0.55));
    const plateDrop = Math.max(0.18, plateHeave * 0.52);

    const fdx = Math.cos(baseAngle);
    const fdz = Math.sin(baseAngle);
    const fnx = -fdz;
    const fnz = fdx;

    const kneeOff1 = (0.85 + Math.random() * 0.75) * (Math.random() < 0.5 ? 1 : -1) * Math.min(1.4, scale);
    const kneeOff2 = -kneeOff1 * (0.75 + Math.random() * 0.5);
    const pts: [number, number][] = [
      [req.x - fdx * halfLen + fnx * (kneeOff1 * 0.3), req.z - fdz * halfLen + fnz * (kneeOff1 * 0.3)],
      [req.x - fdx * (halfLen * 0.34) + fnx * kneeOff1, req.z - fdz * (halfLen * 0.34) + fnz * kneeOff1],
      [req.x + fdx * (halfLen * 0.32) + fnx * kneeOff2, req.z + fdz * (halfLen * 0.32) + fnz * kneeOff2],
      [req.x + fdx * halfLen - fnx * (kneeOff2 * 0.25), req.z + fdz * halfLen - fnz * (kneeOff2 * 0.25)],
    ];

    const segments: TectonicRiftSegment[] = [];
    for (let i = 0; i < pts.length - 1; i++) {
      segments.push({
        ax: pts[i][0],
        az: pts[i][1],
        bx: pts[i + 1][0],
        bz: pts[i + 1][1],
        halfWidth: riftHalfW * (i === 1 ? 1.12 : 0.9),
        depth: riftDepth * (i === 1 ? 1.08 : 0.88),
        isMain: true,
      });
    }

    for (let bi = 0; bi < 3; bi++) {
      const anchor = bi === 0 ? pts[1] : bi === 1 ? pts[2] : [req.x, req.z];
      const side = bi % 2 === 0 ? 1 : -1;
      const bAng = baseAngle + side * (0.78 + Math.random() * 0.58);
      const bLen = (3.4 + Math.random() * 2.8) * Math.min(1.5, scale);
      const bx = anchor[0] + Math.cos(bAng) * bLen;
      const bz = anchor[1] + Math.sin(bAng) * bLen;
      if ((req.getUrbanProtection?.(bx, bz) ?? 0) >= 0.85) continue;
      segments.push({
        ax: anchor[0],
        az: anchor[1],
        bx,
        bz,
        halfWidth: riftHalfW * 0.64,
        depth: riftDepth * 0.72,
        isMain: false,
      });
    }

    const outerR = halfLen + 4.2;
    const minX = req.x - outerR;
    const maxX = req.x + outerR;
    const minZ = req.z - outerR;
    const maxZ = req.z + outerR;
    const centerGroundY = getTerrainHeight(req.x, req.z);
    const minY = centerGroundY - riftDepth - 2.4;
    const maxY = centerGroundY + plateHeave + 2.2;

    const recordId = `rift_${seq++}`;
    const shouldAnimateOpen = req.animateOpen ?? hasDom;
    // Higher-intensity / larger Earthquakes shift far more crustal mass -> they tear open slower, heavier & more deliberately!
    // ~0.95s at 0.5x | ~1.45s at 1.0x | ~2.4s at 2.0x | ~4.2s at 4.0x | ~8.5s+ at 10x!
    const openDurationSec = Math.max(
      0.75,
      0.62 + intensity * 0.82 + Math.max(0, totalLen - 11) * 0.055 + Math.max(0, riftDepth - 1.8) * 0.30,
    );
    const initOpen = shouldAnimateOpen ? 0.02 : 1.0;
    const chunk = acquireChunkForBounds(minX, maxX, minZ, maxZ, minY, maxY, 0.52);
    const op: VoxelCarveOp = {
      kind: 'tectonic_rift',
      cx: req.x,
      cz: req.z,
      outerR,
      plateHeave,
      plateDrop,
      segments,
      seed,
      healRatio: 1.0,
      openProgress: initOpen,
      openDurationSec,
      intensity,
      recordId,
    };
    const carvedVoxels = applyVoxelCarveOp(chunk, op);
    chunk.ops.push(op);
    rebuildChunkSurfaceNetsGeometry(chunk);
    rebuildBoxUniforms();

    reseatExistingRiftSlabs();
    spawnTiltedCrustSlabs(recordId, segments, req.biome, plateHeave, seed);
    if (shouldAnimateOpen) {
      const latestSlab = riftSlabs[riftSlabs.length - 1];
      if (latestSlab && latestSlab.recordId === recordId) {
        for (const item of latestSlab.slabItems) {
          item.mesh.visible = false;
          item.mesh.scale.y = Math.max(0.05, item.hSc * 0.06);
          item.mesh.position.y = item.origGroundY - 0.45;
        }
      }
      if (hasDom) {
        // One single continuous, organic Web Audio tectonic roar matching the exact `openDurationSec` (ZERO staccato repetition!)
        sound.playSustainedTerrainShift('rift', openDurationSec, intensity);
      }
    }

    tunnelRecords.push({
      id: recordId,
      entryX: pts[0][0],
      entryY: centerGroundY,
      entryZ: pts[0][1],
      exitX: pts[pts.length - 1][0],
      exitY: centerGroundY,
      exitZ: pts[pts.length - 1][1],
      dirX: fdx,
      dirZ: fdz,
      length: Math.round(totalLen * 10) / 10,
      radiusX: riftHalfW,
      radiusY: riftDepth,
      throughHill: false,
      biome: req.biome,
      skillType: 'ground',
      carvedVoxels,
    });

    if (particles) {
      for (const s of segments) {
        const mx = (s.ax + s.bx) * 0.5;
        const mz = (s.az + s.bz) * 0.5;
        particles.spawnBurst({
          x: mx,
          y: getTerrainHeight(mx, mz) + 0.35,
          z: mz,
          kind: PARTICLE_KIND.ROCK,
          count: s.isMain ? 12 : 6,
          speedMin: 2.8,
          speedMax: 7.4,
          upBias: 5.2,
          spread: 1.5,
          radiusMin: 0.12,
          radiusMax: 0.26,
          lifeMin: 1.2,
          lifeMax: 2.5,
          palette: [0x6e533b, 0x8b6743, 0x5c534b, 0x4b3f35],
        });
      }
    }

    return {
      carved: true,
      lengthM: Math.round(totalLen * 10) / 10,
      depthM: Math.round(riftDepth * 10) / 10,
      plateStepM: Math.round((plateHeave + plateDrop) * 10) / 10,
      carvedVoxels,
    };
  };

  const tryCarveMountainTunnel: TerrainTunnelManager3D['tryCarveMountainTunnel'] = (req) => {
    const dx = req.targetX - req.fromX;
    const dz = req.targetZ - req.fromZ;
    const aimDist = Math.hypot(dx, dz);
    if (aimDist < 1.2) return { carved: false, tunnel: null };

    const ndx = dx / aimDist;
    const ndz = dz / aimDist;
    // If caster is ALREADY inside a carved cave/tunnel, fire at real cave-floor height instead of snapping up to the mountaintop roof!
    const casterFloorY = sampleWalkableFloor(req.fromX, req.fromZ, req.fromY - 0.5) ?? getTerrainHeight(req.fromX, req.fromZ);
    const radiusX = Math.max(1.85, Math.min(2.75, 1.85 + Math.max(0, req.radius - 2.0) * 0.18));
    const radiusY = Math.max(2.1, Math.min(3.1, 2.2 + Math.max(0, req.radius - 2.0) * 0.2));

    // Beam vertical axis shoots cleanly along the true 3D ray (or slightly above caster feet!)
    const startBeamY = Math.max(WATER_LEVEL_3D + 0.9, casterFloorY + radiusY * 0.56);
    const rawSlope = (req.targetY - req.fromY) / Math.max(2.0, aimDist);
    const beamSlope = Math.max(-0.22, Math.min(0.22, rawSlope));

    // Trace strictly within the beam's fixed attack distance (`maxRangeM`) to see if it truly pierces a hill/mountain!
    const stepM = 0.55;
    const maxTraceDist =
      typeof req.maxRangeM === 'number' && Number.isFinite(req.maxRangeM)
        ? Math.max(6.0, Math.min(36.0, req.maxRangeM))
        : Math.max(18.0, Math.min(34.0, aimDist + 10.0));

    let entryD = -1;
    let exitD = -1;
    let maxOverburden = 0;
    let coveredRunM = 0;
    let throughHill = false;

    for (let d = 1.2; d <= maxTraceDist; d += stepM) {
      const wx = req.fromX + ndx * d;
      const wz = req.fromZ + ndz * d;
      if (req.getUrbanProtection && req.getUrbanProtection(wx, wz) >= 0.85) {
        if (entryD < 0) continue;
        break;
      }
      const rayCenterY = startBeamY + beamSlope * d;
      const boreFloorY = rayCenterY - radiusY * 0.62;
      const h = getTerrainHeight(wx, wz);
      const aboveFloor = h - boreFloorY;

      if (entryD < 0) {
        if (aboveFloor >= 0.45) {
          entryD = Math.max(0.8, d - stepM);
          maxOverburden = aboveFloor;
        }
      } else {
        if (aboveFloor > maxOverburden) maxOverburden = aboveFloor;
        if (h >= rayCenterY + radiusY * 0.65) coveredRunM += stepM;
        if (aboveFloor < 0.35) {
          exitD = d;
          throughHill = true;
          break;
        }
      }
    }

    if (entryD < 0) return { carved: false, tunnel: null };
    if (exitD < 0) {
      exitD = maxTraceDist;
      throughHill = false;
    }

    const length = exitD - entryD;
    // Only promote to a real 3D volumetric mountain tunnel when hitting a genuine rising hill/cliff (>= 2.5m tall)!
    // Flat/low ground falls back cleanly to our open `beam_trench` furrow!
    if (length < 3.6 || maxOverburden < 2.55 || coveredRunM < 0.9) {
      return { carved: false, tunnel: null };
    }

    const entryX = req.fromX + ndx * entryD;
    const entryZ = req.fromZ + ndz * entryD;
    const exitX = req.fromX + ndx * exitD;
    const exitZ = req.fromZ + ndz * exitD;
    const entryCenterY = startBeamY + beamSlope * entryD;
    const exitCenterY = startBeamY + beamSlope * exitD;
    const entryFloorY = Math.max(WATER_LEVEL_3D + 0.15, entryCenterY - radiusY * 0.62);
    const exitFloorY = Math.max(WATER_LEVEL_3D + 0.15, exitCenterY - radiusY * 0.62);

    // Extend capsule slightly past entry/exit faces so the mountain entrance & exit break cleanly into open air!
    const ax = entryX - ndx * 0.85;
    const az = entryZ - ndz * 0.85;
    const ay = entryCenterY - beamSlope * 0.85;
    const bx = throughHill ? exitX + ndx * 0.85 : exitX;
    const bz = throughHill ? exitZ + ndz * 0.85 : exitZ;
    const by = throughHill ? exitCenterY + beamSlope * 0.85 : exitCenterY;

    const minX = Math.min(ax, bx) - radiusX - 1.0;
    const maxX = Math.max(ax, bx) + radiusX + 1.0;
    const minZ = Math.min(az, bz) - radiusX - 1.0;
    const maxZ = Math.max(az, bz) + radiusX + 1.0;
    const minY = Math.min(ay, by) - radiusY - 1.0;
    const maxY = Math.max(ay, by) + radiusY + 1.0;

    const chunk = acquireChunkForBounds(minX, maxX, minZ, maxZ, minY, maxY);
    const seed =
      ((Math.sin(entryX * 12.9898 + entryZ * 78.233 + seq * 7.13) * 43758.5453) % 97 + 97) % 97;
    const tunRecordId = `vtun_${seq++}`;
    const boreDurationSec = Math.max(0.68, Math.min(2.6, 0.55 + length * 0.048));
    const op: VoxelCarveOp = {
      kind: 'capsule',
      ax,
      ay,
      az,
      bx,
      by,
      bz,
      radiusX,
      radiusY,
      seed,
      healRatio: 1.0,
      openProgress: 1.0,
      openDurationSec: boreDurationSec,
      recordId: tunRecordId,
    };

    const carvedVoxels = applyVoxelCarveOp(chunk, op);
    if (carvedVoxels < 12) {
      if (chunk.ops.length === 0) {
        const idx = chunks.indexOf(chunk);
        if (idx >= 0) disposeChunkAt(idx);
      } else {
        // Re-mesh if the chunk had replayed ops so the geometry stays 100% synced and valid
        rebuildChunkSurfaceNetsGeometry(chunk);
      }
      rebuildBoxUniforms();
      return { carved: false, tunnel: null };
    }

    chunk.ops.push(op);
    if (hasDom) {
      // In live browser gameplay, smoothly drill the tunnel forward from entry -> far exit over `boreDurationSec`!
      op.openProgress = 0.06;
      replayChunkOps(chunk);
    } else {
      rebuildChunkSurfaceNetsGeometry(chunk);
    }
    rebuildBoxUniforms();

    const record: TerrainTunnelRecord = {
      id: tunRecordId,
      entryX,
      entryY: entryFloorY,
      entryZ,
      exitX,
      exitY: exitFloorY,
      exitZ,
      dirX: ndx,
      dirZ: ndz,
      length,
      radiusX,
      radiusY: radiusY * 1.45,
      throughHill,
      biome: req.biome,
      skillType: req.skillType,
      carvedVoxels,
    };
    tunnelRecords.push(record);
    if (tunnelRecords.length > 16) tunnelRecords.shift();

    // Blast authentic mountain rock rubble out of entry & far exit openings!
    if (particles) {
      const rockPal =
        req.biome === 'cinnabar_isle'
          ? [0x3d333c, 0x5c4f58, 0xff7828]
          : req.biome === 'sky_glacier'
            ? [0x6e98be, 0xa8d6f0, 0x78dcff]
            : req.biome === 'rocky_desert'
              ? [0xab784a, 0xd49c64, 0x785232]
              : [0x7e5f44, 0x9b7958, 0x5a4635, 0x78dcff];
      particles.spawnBurst({
        x: entryX + ndx * 1.2,
        y: entryCenterY,
        z: entryZ + ndz * 1.2,
        kind: PARTICLE_KIND.ROCK,
        count: 32,
        speedMin: 4.5,
        speedMax: 11.5,
        upBias: 3.4,
        dirX: -ndx,
        dirY: 0.25,
        dirZ: -ndz,
        spread: 0.72,
        radiusMin: 0.12,
        radiusMax: 0.24,
        lifeMin: 2.2,
        lifeMax: 4.4,
        palette: rockPal,
      });
      if (throughHill) {
        particles.spawnBurst({
          x: exitX,
          y: exitCenterY,
          z: exitZ,
          kind: PARTICLE_KIND.ROCK,
          count: 34,
          speedMin: 6.5,
          speedMax: 14.0,
          upBias: 3.8,
          dirX: ndx,
          dirY: 0.28,
          dirZ: ndz,
          spread: 0.65,
          radiusMin: 0.13,
          radiusMax: 0.26,
          lifeMin: 2.4,
          lifeMax: 4.6,
          palette: rockPal,
        });
      }
    }

    return { carved: true, tunnel: record };
  };

  const tryCarveVoxelPocket: TerrainTunnelManager3D['tryCarveVoxelPocket'] = ({ x, y, z, radius }) => {
    if (chunks.length === 0) return false;
    let modified = false;
    for (let i = 0; i < chunks.length; i++) {
      const c = chunks[i];
      if (
        x < c.holeMinX - radius ||
        x > c.holeMaxX + radius ||
        z < c.holeMinZ - radius ||
        z > c.holeMaxZ + radius
      ) {
        continue;
      }
      const op: VoxelCarveOp = {
        kind: 'sphere',
        x,
        y,
        z,
        radius: Math.max(1.1, Math.min(4.5, radius)),
        seed: ((x * 13.7 + z * 29.1 + y * 7.3) % 97 + 97) % 97,
      };
      const nCarved = applyVoxelCarveOp(c, op);
      if (nCarved > 0) {
        c.ops.push(op);
        rebuildChunkSurfaceNetsGeometry(c);
        modified = true;
      }
    }
    return modified;
  };

  /** Re-initializes a chunk's density field from `baseH` and replays all remaining active `ops` in chronological order. */
  const replayChunkOps = (c: VoxelTerrainChunk3D) => {
    const strideY = c.nx * c.nz;
    c.carvedMask.fill(0);
    for (let iy = 0; iy < c.ny; iy++) {
      const wy = c.originY + iy * c.voxelSizeY;
      const yOff = iy * strideY;
      for (let iz = 0; iz < c.nz; iz++) {
        const zOff = iz * c.nx;
        for (let ix = 0; ix < c.nx; ix++) {
          c.density[yOff + zOff + ix] = c.baseH[zOff + ix] - wy;
        }
      }
    }
    for (let oi = 0; oi < c.ops.length; oi++) {
      applyVoxelCarveOp(c, c.ops[oi]);
    }
    rebuildChunkSurfaceNetsGeometry(c);
  };

  const tryFillVoxelMound: TerrainTunnelManager3D['tryFillVoxelMound'] = ({ x, z, radius, height, seed }) => {
    if (chunks.length === 0 || height <= 0.05 || radius <= 0.3) return false;
    let modified = false;
    const effR = Math.max(1.6, Number.isFinite(radius) ? radius : 3.0);
    const effH = Math.max(0.45, Number.isFinite(height) ? height : 1.2);
    const fillSeed = seed ?? ((x * 17.3 + z * 31.7 + effH * 9.1) % 97 + 97) % 97;

    for (let i = 0; i < chunks.length; i++) {
      const c = chunks[i];
      if (
        x < c.holeMinX - effR ||
        x > c.holeMaxX + effR ||
        z < c.holeMinZ - effR ||
        z > c.holeMaxZ + effR
      ) {
        continue;
      }

      // Ensure vertical headroom above current mound height so Rock Slide can pile right up above original ground!
      const localTop = sampleWalkableFloor(x, z, getTerrainHeight(x, z) + 8.0) ?? getTerrainHeight(x, z);
      const curTopY = c.originY + (c.ny - 1) * c.voxelSizeY;
      if (localTop + effH + 2.2 > curTopY) {
        const nextTopY = Math.ceil(localTop + effH + 3.2);
        const maxCellsY = 48;
        const spanY = Math.max(12.0, nextTopY - c.originY);
        const nextVoxelSizeY = Math.max(VOXEL_CELL_SIZE, spanY / (maxCellsY - 1));
        const nextNy = Math.max(18, Math.min(maxCellsY, Math.ceil(spanY / nextVoxelSizeY) + 1));
        c.voxelSizeY = nextVoxelSizeY;
        if (nextNy !== c.ny) {
          c.ny = nextNy;
          c.density = new Float32Array(c.nx * c.ny * c.nz);
          c.carvedMask = new Uint8Array(c.nx * c.ny * c.nz);
        }
        replayChunkOps(c);
      }

      const fillDurationSec = Math.max(0.48, 0.36 + effH * 0.22);
      const op: VoxelCarveOp = {
        kind: 'fill_mound',
        x,
        z,
        radius: effR,
        height: effH,
        seed: fillSeed,
        healRatio: 1.0,
        openProgress: hasDom ? 0.03 : 1.0,
        openDurationSec: fillDurationSec,
      };
      if (hasDom && !modified) {
        sound.playSustainedTerrainShift('fill', fillDurationSec, Math.max(0.8, effH * 0.7));
      }
      const filled = applyVoxelCarveOp(c, op);
      c.ops.push(op);
      if (filled > 0) {
        rebuildChunkSurfaceNetsGeometry(c);
        modified = true;
      } else {
        // Still remesh if `carvedMask` was upgraded from dark chasm (2) to rocky rubble (1)
        rebuildChunkSurfaceNetsGeometry(c);
        modified = true;
      }
    }

    if (modified) {
      reseatExistingRiftSlabs();
      rebuildBoxUniforms();
    }
    return modified;
  };

  const tickRecovery: TerrainTunnelManager3D['tickRecovery'] = (dtSec, weather, recoverySpeed) => {
    const speedMult =
      recoverySpeed === 'permanent' ? 0 : recoverySpeed === 'slow' ? 0.45 : recoverySpeed === 'fast' ? 2.6 : 1.0;
    if (speedMult <= 0 || dtSec <= 0 || chunks.length === 0) return false;

    const erosionBoost = 1 + weather.wetness * 0.85 + weather.snowCover * 0.65;
    let anyChanged = false;
    const activeRecordHeal = new Map<string, number>();
    const prunedRecordIds = new Set<string>();

    for (let ci = chunks.length - 1; ci >= 0; ci--) {
      const c = chunks[ci];
      let chunkDirty = false;

      for (let oi = c.ops.length - 1; oi >= 0; oi--) {
        const op = c.ops[oi];
        const prevHeal = op.healRatio ?? 1.0;
        const baseDurSec =
          op.kind === 'tectonic_rift' ? 240 : op.kind === 'fill_mound' ? 320 : op.kind === 'sphere' ? 360 : 720;
        const decay = (1 / baseDurSec) * erosionBoost * speedMult * dtSec;
        const nextHeal = Math.max(0, prevHeal - decay);
        op.healRatio = nextHeal;

        if (nextHeal <= 0.04) {
          if ('recordId' in op && op.recordId) prunedRecordIds.add(op.recordId);
          c.ops.splice(oi, 1);
          chunkDirty = true;
        } else {
          if ('recordId' in op && op.recordId) activeRecordHeal.set(op.recordId, nextHeal);
          if (Math.floor(prevHeal * 20) !== Math.floor(nextHeal * 20)) {
            chunkDirty = true;
          }
        }
      }

      if (chunkDirty) {
        anyChanged = true;
        if (c.ops.length === 0) {
          disposeChunkAt(ci);
        } else {
          replayChunkOps(c);
        }
      }
    }

    if (anyChanged) {
      // Remove fully healed tunnel/rift records
      if (prunedRecordIds.size > 0) {
        for (let ri = tunnelRecords.length - 1; ri >= 0; ri--) {
          if (prunedRecordIds.has(tunnelRecords[ri].id)) {
            tunnelRecords.splice(ri, 1);
          }
        }
      }
      // Sink tilted crust slabs proportionally as their parent rift heals, and dispose once healed!
      for (let si = riftSlabs.length - 1; si >= 0; si--) {
        const sRec = riftSlabs[si];
        const h = activeRecordHeal.get(sRec.recordId);
        if (prunedRecordIds.has(sRec.recordId) || h === undefined || h <= 0.04) {
          riftSlabGroup.remove(sRec.mesh);
          for (const d of sRec.disposables) d.dispose();
          riftSlabs.splice(si, 1);
        } else {
          for (const item of sRec.slabItems) {
            const curH = item.hSc * h;
            item.mesh.scale.y = Math.max(0.08, curH);
            const floorY = sampleWalkableFloor(item.x, item.z, item.origGroundY + 3.0) ?? item.origGroundY;
            item.mesh.position.y = floorY - 0.14 * curH - (1 - h) * 0.25;
          }
        }
      }
      rebuildBoxUniforms();
    }

    return anyChanged;
  };

  const findChunkAtXZ = (wx: number, wz: number, pad = 0.2): VoxelTerrainChunk3D | null => {
    for (let i = chunks.length - 1; i >= 0; i--) {
      const c = chunks[i];
      if (
        wx >= c.holeMinX - pad &&
        wx <= c.holeMaxX + pad &&
        wz >= c.holeMinZ - pad &&
        wz <= c.holeMaxZ + pad
      ) {
        return c;
      }
    }
    return null;
  };

  /**
   * Returns true if `(wx, wz)` emerges into genuine open sky (NO mountain roof overhead!) within `maxClimbM`
   * above `fromY` — distinguishing climbable open-air rift/crater rims from sealed underground tunnel walls.
   */
  const findOpenSkyClimbY = (
    chunk: VoxelTerrainChunk3D,
    wx: number,
    wz: number,
    fromY: number,
    maxClimbM = 4.4,
  ): number | null => {
    const topY = chunk.originY + (chunk.ny - 1) * chunk.voxelSizeY - 0.1;
    const limitY = Math.min(topY, fromY + maxClimbM);
    let airY = -Infinity;
    for (let y = fromY + 0.35; y <= limitY; y += 0.32) {
      if (sampleChunkDensityTrilinear(chunk, wx, y, wz) <= 0) {
        airY = y;
        break;
      }
    }
    if (!Number.isFinite(airY)) return null;
    // Confirm open sky above `airY` (no solid mountain roof overhead!)
    for (let checkY = airY + 0.9; checkY <= Math.min(topY, airY + 8.5); checkY += 0.85) {
      if (sampleChunkDensityTrilinear(chunk, wx, checkY, wz) > 0.18) {
        return null;
      }
    }
    return airY;
  };

  const sampleWalkableFloor: TerrainTunnelManager3D['sampleWalkableFloor'] = (wx, wz, currentActorY) => {
    if (chunks.length === 0) return null;
    const chunk = findChunkAtXZ(wx, wz, 0.25);
    if (!chunk) return null;

    const maxY = chunk.originY + (chunk.ny - 1) * chunk.voxelSizeY;
    const minY = chunk.originY;
    let scanY = currentActorY !== undefined ? Math.min(maxY - 0.1, currentActorY + 1.45) : maxY - 0.1;

    // 1. If scan start sits inside solid rock:
    //    - Inside a cave (air pocket below): descend into the cave air pocket first so we NEVER teleport onto a mountain roof!
    //    - Open-air chasm/rift wall (NO cave pocket below, genuine open sky within 4.4m above): climb smoothly up onto the open-air rim!
    let dStart = sampleChunkDensityTrilinear(chunk, wx, scanY, wz);
    if (dStart > 0) {
      const minAirSearchY = currentActorY !== undefined ? Math.max(minY, currentActorY - 0.5) : minY;
      let foundAir = false;
      while (scanY > minAirSearchY) {
        scanY -= 0.24;
        dStart = sampleChunkDensityTrilinear(chunk, wx, scanY, wz);
        if (dStart <= 0) {
          foundAir = true;
          break;
        }
      }
      if (!foundAir && currentActorY !== undefined) {
        const chunkHasTunnel = chunk.ops.some((op) => op.kind === 'capsule');
        const climbAirY = findOpenSkyClimbY(chunk, wx, wz, currentActorY + 1.15, chunkHasTunnel ? 3.8 : 28.0);
        if (climbAirY !== null) {
          scanY = climbAirY;
          dStart = sampleChunkDensityTrilinear(chunk, wx, scanY, wz);
          foundAir = true;
        }
      }
      if (!foundAir) return null;
    }

    // 2. Descend through air until crossing `density = 0` onto the real bumpy 3D carved rock floor!
    const stepY = 0.22;
    let prevY = scanY;
    let prevD = dStart;
    for (let y = scanY - stepY; y >= minY; y -= stepY) {
      const d = sampleChunkDensityTrilinear(chunk, wx, y, wz);
      if (d > 0) {
        const denom = d - prevD;
        const frac = Math.abs(denom) > 1e-6 ? Math.max(0, Math.min(1, -prevD / denom)) : 0.5;
        return prevY + (y - prevY) * frac;
      }
      prevY = y;
      prevD = d;
    }
    return null;
  };

  const isActorInsideTunnel: TerrainTunnelManager3D['isActorInsideTunnel'] = (wx, wz, currentActorY) => {
    if (chunks.length === 0) return false;
    const chunk = findChunkAtXZ(wx, wz, 0.2);
    if (!chunk) return false;
    // True ONLY when the actor is standing in open cave air with genuine solid mountain rock overhead!
    const inAir = sampleChunkDensityTrilinear(chunk, wx, currentActorY + 0.9, wz) <= 0.05;
    if (!inAir) return false;
    const topY = chunk.originY + (chunk.ny - 1) * chunk.voxelSizeY;
    for (let probeY = currentActorY + 2.1; probeY <= Math.min(topY - 0.2, currentActorY + 14.0); probeY += 0.65) {
      if (sampleChunkDensityTrilinear(chunk, wx, probeY, wz) > 0.2) {
        return true;
      }
    }
    return false;
  };

  const resolveTunnelWallCollisions: TerrainTunnelManager3D['resolveTunnelWallCollisions'] = (
    pos,
    actorRadius,
    actorY,
  ) => {
    if (chunks.length === 0) return false;
    const chunk = findChunkAtXZ(pos.x, pos.z, 0.4);
    if (!chunk) return false;

    let collided = false;
    const probeY = actorY + 1.05; // Chest height so walkable bumpy rock steps don't block movement, while solid cave/mountain walls do!
    const margin = Math.max(0.28, actorRadius * 0.65);
    const underCaveRoof = isActorInsideTunnel(pos.x, pos.z, actorY);

    for (let iter = 0; iter < 2; iter++) {
      const d = sampleChunkDensityTrilinear(chunk, pos.x, probeY, pos.z);
      if (d <= -margin) break;

      // Open-air tectonic chasm / crater rim (NO mountain tunnel in this chunk, or low open sky within 3.8m):
      // Let actors scramble/climb freely back out of even colossal rifts while keeping sealed mountain cave walls solid!
      const chunkHasTunnel = chunk.ops.some((op) => op.kind === 'capsule');
      if (!underCaveRoof && findOpenSkyClimbY(chunk, pos.x, pos.z, actorY, chunkHasTunnel ? 3.8 : 28.0) !== null) {
        break;
      }

      // Central-difference horizontal gradient of 3D rock density (points INTO solid rock -> push OUT along -grad!)
      const eps = 0.42;
      const gx =
        sampleChunkDensityTrilinear(chunk, pos.x + eps, probeY, pos.z) -
        sampleChunkDensityTrilinear(chunk, pos.x - eps, probeY, pos.z);
      const gz =
        sampleChunkDensityTrilinear(chunk, pos.x, probeY, pos.z + eps) -
        sampleChunkDensityTrilinear(chunk, pos.x, probeY, pos.z - eps);
      const gLen = Math.hypot(gx, gz);
      if (gLen > 1e-4) {
        const push = Math.min(0.65, d + margin + 0.04);
        pos.x -= (gx / gLen) * push;
        pos.z -= (gz / gLen) * push;
        collided = true;
      } else {
        break;
      }
    }
    return collided;
  };

  const isInsideAnyTunnelOpenCut: TerrainTunnelManager3D['isInsideAnyTunnelOpenCut'] = (wx, wz, pad = 0.45) => {
    if (chunks.length === 0) return false;
    const chunk = findChunkAtXZ(wx, wz, pad);
    if (!chunk) return false;

    const fx = Math.round((wx - chunk.originX) / chunk.voxelSizeXZ);
    const fz = Math.round((wz - chunk.originZ) / chunk.voxelSizeXZ);
    if (fx < 0 || fx >= chunk.nx || fz < 0 || fz >= chunk.nz) return false;

    const origH = chunk.baseH[fz * chunk.nx + fx];
    // Exclude floating heightfield grass where terrain was either blasted lower OR tectonically shifted/torn;
    // keep lush grass intact on top of thick untouched mountain roofs!
    const topSolidY = sampleWalkableFloor(wx, wz, origH + 2.4);
    return topSolidY !== null && Math.abs(origH - topSolidY) > 0.22;
  };

  const refreshChunksInBounds: TerrainTunnelManager3D['refreshChunksInBounds'] = (bounds) => {
    if (chunks.length === 0) return;
    let changed = false;
    for (let i = 0; i < chunks.length; i++) {
      const c = chunks[i];
      const cMaxX = c.originX + (c.nx - 1) * c.voxelSizeXZ;
      const cMaxZ = c.originZ + (c.nz - 1) * c.voxelSizeXZ;
      if (
        bounds &&
        (bounds.maxX + 2.5 < c.originX ||
          bounds.minX - 2.5 > cMaxX ||
          bounds.maxZ + 2.5 < c.originZ ||
          bounds.minZ - 2.5 > cMaxZ)
      ) {
        continue;
      }

      let minH = Infinity;
      let maxH = -Infinity;
      for (let iz = 0; iz < c.nz; iz++) {
        const wz = c.originZ + iz * c.voxelSizeXZ;
        const row = iz * c.nx;
        for (let ix = 0; ix < c.nx; ix++) {
          const wx = c.originX + ix * c.voxelSizeXZ;
          const h = getTerrainHeight(wx, wz);
          c.baseH[row + ix] = h;
          if (h < minH) minH = h;
          if (h > maxH) maxH = h;
        }
      }

      // Ensure vertical span still encloses the updated heightfield with full bedrock/air margin
      const curTopY = c.originY + (c.ny - 1) * c.voxelSizeY;
      if (minH - 2.2 < c.originY || maxH + 2.4 > curTopY) {
        const nextOriginY = Math.floor(Math.min(c.originY, minH - 2.6));
        const nextTopY = Math.ceil(Math.max(curTopY, maxH + 2.8));
        const maxCellsY = 48;
        const spanY = Math.max(12.0, nextTopY - nextOriginY);
        const nextVoxelSizeY = Math.max(VOXEL_CELL_SIZE, spanY / (maxCellsY - 1));
        const nextNy = Math.max(18, Math.min(maxCellsY, Math.ceil(spanY / nextVoxelSizeY) + 1));
        c.originY = nextOriginY;
        c.voxelSizeY = nextVoxelSizeY;
        if (nextNy !== c.ny) {
          c.ny = nextNy;
          c.density = new Float32Array(c.nx * c.ny * c.nz);
          c.carvedMask = new Uint8Array(c.nx * c.ny * c.nz);
        }
      }

      const strideY = c.nx * c.nz;
      c.carvedMask.fill(0);
      for (let iy = 0; iy < c.ny; iy++) {
        const wy = c.originY + iy * c.voxelSizeY;
        const yOff = iy * strideY;
        for (let iz = 0; iz < c.nz; iz++) {
          const zOff = iz * c.nx;
          for (let ix = 0; ix < c.nx; ix++) {
            c.density[yOff + zOff + ix] = c.baseH[zOff + ix] - wy;
          }
        }
      }
      for (let oi = 0; oi < c.ops.length; oi++) {
        applyVoxelCarveOp(c, c.ops[oi]);
      }
      rebuildChunkSurfaceNetsGeometry(c);
      changed = true;
    }
    if (changed) {
      rebuildBoxUniforms();
    }
  };

  /**
   * True 3D camera-angle raymarch occlusion test:
   * Returns true ONLY when solid mountain rock or terrain actually blocks the line of sight
   * from `cameraPos` to the actor's chest (`actorPos.y + 0.90`).
   * If the camera orbits around to look directly into the tunnel mouth, returns false -> 100% solid mountain roof!
   */
  const isCameraSightlineOccluded = (
    actorPos: { x: number; y: number; z: number },
    cameraPos: { x: number; y: number; z: number },
  ): boolean => {
    const ax = actorPos.x;
    const ay = actorPos.y + 0.9;
    const az = actorPos.z;
    const dx = cameraPos.x - ax;
    const dy = cameraPos.y - ay;
    const dz = cameraPos.z - az;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 1.2) return false;
    const invD = 1 / dist;
    const rx = dx * invD;
    const ry = dy * invD;
    const rz = dz * invD;

    const maxCheckDist = Math.min(dist - 0.55, 34.0);
    const step = 0.65;
    for (let d = 0.75; d <= maxCheckDist; d += step) {
      const px = ax + rx * d;
      const py = ay + ry * d;
      const pz = az + rz * d;
      const chunk = findChunkAtXZ(px, pz, 0.25);
      if (chunk) {
        if (sampleChunkDensityTrilinear(chunk, px, py, pz) > 0.14) {
          return true;
        }
      } else {
        const h = getTerrainHeight(px, pz);
        if (h - py > 0.24) {
          return true;
        }
      }
    }
    return false;
  };

  const updateCutawayForActor = (
    actorPos?: { x: number; y: number; z: number } | null,
    cameraPos?: { x: number; y: number; z: number } | null,
    dt = 0,
  ) => {
    if (cameraPos) {
      lastCamPos = cameraPos;
    }
    const cam = cameraPos ?? lastCamPos;
    let shouldCutaway = false;
    if (actorPos && chunks.length > 0) {
      // HARD INVARIANT: Cutaway ONLY ever triggers when actor is ACTUALLY underground inside a carved tunnel
      // (with solid mountain rock overhead) AND the current camera angle puts solid rock in front of the actor!
      // Prevents any false cutaway hole under Red's feet when standing outside on an open hillside!
      const actorUnderRoof = isActorInsideTunnel(actorPos.x, actorPos.z, actorPos.y);
      if (actorUnderRoof) {
        shouldCutaway = cam ? isCameraSightlineOccluded(actorPos, cam) : true;
      }
    }

    const targetAlpha = shouldCutaway ? 1.0 : 0.0;
    if (dt > 0) {
      hasTickedCutaway = true;
      const rate = shouldCutaway ? 10.5 : 8.5;
      cutawayAlpha += (targetAlpha - cutawayAlpha) * Math.min(1, dt * rate);
      if (Math.abs(cutawayAlpha - targetAlpha) < 0.015) cutawayAlpha = targetAlpha;
    } else if (!hasTickedCutaway) {
      cutawayAlpha = targetAlpha;
    }

    if (actorPos && cutawayAlpha > 0.01) {
      cutawayVec.set(actorPos.x, actorPos.y + 0.9, actorPos.z, cutawayAlpha);
    } else {
      cutawayVec.set(0, -999, 0, 0.0);
    }
  };

  const getPortalUniformPayload: TerrainTunnelManager3D['getPortalUniformPayload'] = (actorPos, cameraPos) => {
    updateCutawayForActor(actorPos, cameraPos, 0);
    return {
      boxes: holeBoxVecs,
      count: activeBoxCount,
      cutaway: cutawayVec,
    };
  };

  let openAnimAcc = 0;
  const tick: TerrainTunnelManager3D['tick'] = (dt, _nowSec, actorPos, _lightScale, cameraPos) => {
    updateCutawayForActor(actorPos, cameraPos, dt);
    if (dt <= 0 || chunks.length === 0) return;

    // Step smooth progressive seismic tearing (`tectonic_rift`), rock-piling (`fill_mound`), & mountain laser-boring (`capsule`)!
    let hasOpening = false;
    for (let ci = 0; ci < chunks.length; ci++) {
      const ops = chunks[ci].ops;
      for (let oi = 0; oi < ops.length; oi++) {
        const op = ops[oi];
        if ((op.kind === 'tectonic_rift' || op.kind === 'fill_mound' || op.kind === 'capsule') && (op.openProgress ?? 1.0) < 1.0) {
          hasOpening = true;
          break;
        }
      }
      if (hasOpening) break;
    }
    if (!hasOpening) {
      openAnimAcc = 0;
      return;
    }

    openAnimAcc += dt;
    const animMap = new Map<string, number>();
    const activeFrontSpawns: { x: number; z: number; r: number }[] = [];
    let anyCompleted = false;
    for (let ci = 0; ci < chunks.length; ci++) {
      const ops = chunks[ci].ops;
      for (let oi = 0; oi < ops.length; oi++) {
        const op = ops[oi];
        if (op.kind === 'tectonic_rift' && (op.openProgress ?? 1.0) < 1.0) {
          const dur = Math.max(0.55, op.openDurationSec ?? 1.4);
          const nextP = Math.min(1.0, (op.openProgress ?? 0.02) + dt / dur);
          op.openProgress = nextP;
          if (op.recordId) animMap.set(op.recordId, nextP);
          if (nextP < 0.96) {
            const tReach = Math.min(1, nextP / 0.88);
            const reachEase = tReach * tReach * (3 - 2 * tReach);
            activeFrontSpawns.push({ x: op.cx, z: op.cz, r: op.outerR * (0.08 + 0.92 * reachEase) });
          }
          if (nextP >= 1.0) anyCompleted = true;
        } else if (op.kind === 'fill_mound' && (op.openProgress ?? 1.0) < 1.0) {
          const dur = Math.max(0.32, op.openDurationSec ?? 0.52);
          const nextP = Math.min(1.0, (op.openProgress ?? 0.03) + dt / dur);
          op.openProgress = nextP;
          if (nextP >= 1.0) anyCompleted = true;
        } else if (op.kind === 'capsule' && (op.openProgress ?? 1.0) < 1.0) {
          const dur = Math.max(0.55, op.openDurationSec ?? 0.95);
          const nextP = Math.min(1.0, (op.openProgress ?? 0.06) + dt / dur);
          op.openProgress = nextP;
          if (nextP >= 1.0) anyCompleted = true;
        }
      }
    }

    // Throttle Surface Nets rebuild to ~24 Hz (or immediate on completion) so hairline-to-cataclysm escalation is silky smooth!
    if (openAnimAcc >= 0.042 || anyCompleted) {
      openAnimAcc = 0;
      for (let ci = 0; ci < chunks.length; ci++) {
        const c = chunks[ci];
        let dirty = false;
        for (let oi = 0; oi < c.ops.length; oi++) {
          const op = c.ops[oi];
          if (op.kind === 'tectonic_rift' || op.kind === 'fill_mound' || op.kind === 'capsule') {
            if ((op.openProgress ?? 1.0) < 1.0 || anyCompleted) {
              dirty = true;
              break;
            }
          }
        }
        if (dirty) replayChunkOps(c);
      }
      // Emit active shattering rubble & dust puffs right along the advancing crack propagation front!
      if (particles && activeFrontSpawns.length > 0) {
        for (let fi = 0; fi < Math.min(2, activeFrontSpawns.length); fi++) {
          const f = activeFrontSpawns[fi];
          const ang = _nowSec * 11.7 + fi * 2.4;
          const fx = f.x + Math.cos(ang) * f.r * 0.72;
          const fz = f.z + Math.sin(ang) * f.r * 0.72;
          const fy = sampleWalkableFloor(fx, fz, getTerrainHeight(fx, fz) + 4.0) ?? getTerrainHeight(fx, fz);
          particles.spawnBurst({
            x: fx,
            y: fy + 0.25,
            z: fz,
            kind: PARTICLE_KIND.ROCK,
            count: 5,
            speedMin: 1.8,
            speedMax: 4.6,
            upBias: 3.4,
            spread: 1.1,
            radiusMin: 0.1,
            radiusMax: 0.2,
            lifeMin: 0.7,
            lifeMax: 1.4,
            palette: [0x6d6155, 0x8a7d6f, 0x524840],
          });
        }
      }
      // Heave tilted crust slabs upward ONLY after hairline crack escalates into tectonic upheaval (`p > 0.18`)!
      for (let si = 0; si < riftSlabs.length; si++) {
        const sRec = riftSlabs[si];
        const p = animMap.get(sRec.recordId);
        if (p === undefined) continue;
        const tSlab = Math.max(0, Math.min(1, (p - 0.18) / 0.82));
        const ease = Math.pow(tSlab * tSlab * (3 - 2 * tSlab), 1.5);
        for (const item of sRec.slabItems) {
          item.mesh.visible = ease > 0.02;
          const curH = item.hSc * (0.06 + 0.94 * ease);
          item.mesh.scale.y = Math.max(0.05, curH);
          const floorY = sampleWalkableFloor(item.x, item.z, item.origGroundY + 3.2) ?? item.origGroundY;
          item.mesh.position.y = floorY - 0.14 * curH - (1 - ease) * 0.42;
        }
      }
      if (anyCompleted) {
        reseatExistingRiftSlabs();
      }
      rebuildBoxUniforms();
    }
  };

  const clearAll = () => {
    while (chunks.length > 0) disposeChunkAt(chunks.length - 1);
    while (riftSlabs.length > 0) {
      const s = riftSlabs.pop()!;
      riftSlabGroup.remove(s.mesh);
      for (const d of s.disposables) d.dispose();
    }
    tunnelRecords.length = 0;
    rebuildBoxUniforms();
    cutawayAlpha = 0;
    cutawayVec.set(0, -999, 0, 0);
  };

  const dispose = () => {
    clearAll();
    sharedVoxelMat.dispose();
    if (activeGlobalTunnelManager === mgr) {
      activeGlobalTunnelManager = null;
    }
    root.remove(riftSlabGroup);
    root.remove(group);
  };

  const getActiveDeformationShake: TerrainTunnelManager3D['getActiveDeformationShake'] = () => {
    if (chunks.length === 0) return { shake: 0, fovPunch: 0 };
    let maxShake = 0;
    let maxFov = 0;
    for (let ci = 0; ci < chunks.length; ci++) {
      const ops = chunks[ci].ops;
      for (let oi = 0; oi < ops.length; oi++) {
        const op = ops[oi];
        if (op.kind === 'tectonic_rift') {
          const p = op.openProgress ?? 1.0;
          if (p >= 1.0) continue;
          const str = op.intensity ?? 1.0;
          const massMult = Math.max(0.65, Math.min(2.2, 0.78 + Math.log1p(Math.max(0, str)) * 0.45));
          // Escalates in exact lockstep with the 3-stage hairline -> violent upheaval -> heavy plate-lock curve!
          let phaseShake: number;
          let phaseFov = 0;
          if (p < 0.22) {
            const t = p / 0.22;
            phaseShake = 0.14 + 0.22 * t * t;
          } else if (p < 0.84) {
            const t = (p - 0.22) / 0.62;
            const s = Math.sin(t * Math.PI);
            phaseShake = 0.48 + 0.62 * s;
            phaseFov = 0.22 + 0.68 * s;
          } else {
            const t = (p - 0.84) / 0.16;
            phaseShake = 0.56 * (1 - t * 0.78);
            phaseFov = 0.26 * (1 - t);
          }
          const sh = phaseShake * massMult;
          const fp = phaseFov * Math.min(1.8, massMult);
          if (sh > maxShake) maxShake = sh;
          if (fp > maxFov) maxFov = fp;
        } else if (op.kind === 'fill_mound') {
          const p = op.openProgress ?? 1.0;
          if (p >= 1.0) continue;
          const s = Math.sin(p * Math.PI);
          const sh = (0.28 + 0.42 * s) * Math.max(0.7, Math.min(1.6, 0.65 + Math.log1p(Math.max(0, op.height)) * 0.35));
          if (sh > maxShake) maxShake = sh;
          const fp = 0.16 * s;
          if (fp > maxFov) maxFov = fp;
        } else if (op.kind === 'capsule') {
          const p = op.openProgress ?? 1.0;
          if (p >= 1.0) continue;
          const s = Math.sin(p * Math.PI);
          const sh = 0.34 + 0.52 * s;
          if (sh > maxShake) maxShake = sh;
          const fp = 0.22 + 0.38 * s;
          if (fp > maxFov) maxFov = fp;
        }
      }
    }
    return { shake: maxShake, fovPunch: maxFov };
  };

  const mgr: TerrainTunnelManager3D = {
    group,
    setTerrainMaterial,
    tryCarveMountainTunnel,
    tryCarveTectonicRift,
    tryCarveVoxelPocket,
    tryFillVoxelMound,
    tickRecovery,
    sampleWalkableFloor,
    isActorInsideTunnel,
    resolveTunnelWallCollisions,
    getPortalUniformPayload,
    isInsideAnyTunnelOpenCut,
    refreshChunksInBounds,
    getTunnels: () => tunnelRecords,
    getTunnelCount: () => tunnelRecords.length,
    getActiveDeformationShake,
    tick,
    clearAll,
    dispose,
  };
  return mgr;
}
