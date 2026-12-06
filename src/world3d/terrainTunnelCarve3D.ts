import * as THREE from 'three';
import { WATER_LEVEL_3D, type PokemonType18 } from '../data/survivorsTactics';
import type { BiomeId } from '../data/worldTextures3D';
import { PARTICLE_KIND, type PhysicalParticleField3D } from './physicalParticleField3D';
import { tagSceneCategory3D } from './pixelStylePipeline3D';

export const MAX_TERRAIN_TUNNELS = 8;
export const MAX_TUNNEL_PORTALS = MAX_TERRAIN_TUNNELS * 2; // 16 portals (entry + exit per tunnel)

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
  entryMouthDepth: number;
  exitMouthDepth: number;
  throughHill: boolean;
  biome: BiomeId;
  skillType: PokemonType18;
}

export interface TunnelPortalUniformPayload {
  portals: THREE.Vector4[]; // (x, floorY, z, radiusX)
  axes: THREE.Vector4[]; // (intoDirX, intoDirZ, radiusY, mouthDepth)
  count: number;
  cutaway: THREE.Vector4; // (actorX, actorY + 2.0, actorZ, active 0|1)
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
  getUrbanProtection?: (wx: number, wz: number) => number;
}

export interface TryCarveMountainTunnelResult {
  carved: boolean;
  tunnel: TerrainTunnelRecord | null;
}

export interface TerrainTunnelManager3D {
  group: THREE.Group;
  tryCarveMountainTunnel: (req: TryCarveMountainTunnelRequest) => TryCarveMountainTunnelResult;
  /** Returns walkable tunnel floor Y if actor at `(wx, wz, currentActorY)` is entering/inside a tunnel, else `null`. */
  sampleWalkableFloor: (wx: number, wz: number, currentActorY?: number) => number | null;
  /** Returns true when the actor is physically underneath the roof of a carved tunnel. */
  isActorInsideTunnel: (wx: number, wz: number, currentActorY: number) => boolean;
  /** Keeps an actor walking inside a tunnel smoothly bounded inside the tunnel walls & back cap. */
  resolveTunnelWallCollisions: (pos: { x: number; z: number }, actorRadius: number, actorY: number) => boolean;
  /** Returns packed GPU shader uniforms for cutting arched portal openings & smart roof cutaway in `terrainShader3D`. */
  getPortalUniformPayload: (actorPos?: { x: number; y: number; z: number } | null) => TunnelPortalUniformPayload;
  getTunnels: () => readonly TerrainTunnelRecord[];
  getTunnelCount: () => number;
  tick: (dt: number, nowSec: number, actorPos?: { x: number; y: number; z: number } | null) => void;
  clearAll: () => void;
  dispose: () => void;
}

interface BuiltTunnelEntry {
  record: TerrainTunnelRecord;
  mesh: THREE.Mesh;
  geo: THREE.BufferGeometry;
  mat: THREE.Material;
  age: number;
}

const TUNNEL_LINER_VERT = /* glsl */ `
attribute vec3 aTunnelMeta; // x = alongDist (m), y = archFrac (0=floor, 0.35=wall, 1=crown), z = mouthDist (m)
varying vec3 vWorldPos;
varying vec3 vNormalW;
varying vec3 vTunnelMeta;

void main() {
  vTunnelMeta = aTunnelMeta;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const TUNNEL_LINER_FRAG = /* glsl */ `
uniform vec3 uRockDark;
uniform vec3 uRockMid;
uniform vec3 uRockLight;
uniform vec3 uFloorCol;
uniform vec3 uSearGlow;
uniform float uTime;
uniform float uLightScale;
uniform vec4 uTunnelCutaway; // (actorX, actorHeadY, actorZ, active)

varying vec3 vWorldPos;
varying vec3 vNormalW;
varying vec3 vTunnelMeta;

float tHash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float bayer4(vec2 p) {
  vec2 q = mod(floor(p), 4.0);
  float idx = q.y * 4.0 + q.x;
  if (idx < 0.5) return 0.0 / 16.0;
  if (idx < 1.5) return 8.0 / 16.0;
  if (idx < 2.5) return 2.0 / 16.0;
  if (idx < 3.5) return 10.0 / 16.0;
  if (idx < 4.5) return 12.0 / 16.0;
  if (idx < 5.5) return 4.0 / 16.0;
  if (idx < 6.5) return 14.0 / 16.0;
  if (idx < 7.5) return 6.0 / 16.0;
  if (idx < 8.5) return 3.0 / 16.0;
  if (idx < 9.5) return 11.0 / 16.0;
  if (idx < 10.5) return 1.0 / 16.0;
  if (idx < 11.5) return 9.0 / 16.0;
  if (idx < 12.5) return 15.0 / 16.0;
  if (idx < 13.5) return 7.0 / 16.0;
  if (idx < 14.5) return 13.0 / 16.0;
  return 5.0 / 16.0;
}

void main() {
  // Crisp pixel-dither roof cutaway on the upper tunnel ceiling when player walks inside so 3rd-person camera never gets blocked!
  if (uTunnelCutaway.w > 0.5 && vTunnelMeta.y > 0.44 && vWorldPos.y > uTunnelCutaway.y) {
    float cd = length(vWorldPos.xz - uTunnelCutaway.xz);
    float cutMask = 1.0 - smoothstep(2.4, 4.8, cd);
    if (cutMask > 0.05 && bayer4(gl_FragCoord.xy * 0.5) < cutMask * 0.90) {
      discard;
    }
  }

  float along = vTunnelMeta.x;
  float archF = vTunnelMeta.y;
  float mouthD = vTunnelMeta.z;

  // Pixel-quantized stratified rock blocks matching terrainShader3D aesthetic
  vec2 stoneCell = floor(vec2(along * 2.4 + vWorldPos.x * 0.35 + vWorldPos.z * 0.35, vWorldPos.y * 3.1));
  float brickRow = mod(stoneCell.y, 2.0);
  vec2 brickUv = vec2(along * 1.45 + brickRow * 0.45, vWorldPos.y * 2.4);
  float mortar = step(0.90, fract(brickUv.y)) + step(0.93, fract(brickUv.x)) * 0.65;
  float grain = tHash12(stoneCell);

  vec3 wallCol = mix(uRockDark, uRockMid, smoothstep(0.18, 0.72, grain));
  wallCol = mix(wallCol, uRockLight, step(0.76, grain) * 0.45);
  wallCol *= (1.0 - clamp(mortar, 0.0, 1.0) * 0.32);

  // Scorched/packed stone walkable floor along the bottom of the blasted tunnel
  vec2 flCell = floor(vWorldPos.xz * 3.4);
  float flNoise = tHash12(flCell);
  vec3 floorBase = uFloorCol * (0.84 + flNoise * 0.28);
  float floorMix = 1.0 - smoothstep(0.02, 0.16, archF);
  vec3 albedo = mix(wallCol, floorBase, floorMix);

  // Daylight spilling in from open entry/exit mouths -> readable warm/cool rock cavern depth inside!
  float mouthLight = exp(-mouthD * 0.18);
  float depthShade = mix(0.62, 1.12, mouthLight);
  vec3 n = normalize(vNormalW);
  float rimBounce = clamp(dot(n, normalize(vec3(0.35, 0.85, 0.35))) * 0.5 + 0.5, 0.0, 1.0);
  vec3 lit = albedo * depthShade * (0.82 + rimBounce * 0.30) * clamp(uLightScale, 0.55, 1.18);

  // Subtle glowing laser-seared rock striations from Flash Cannon / Solar Beam heat!
  float searLine = step(0.86, sin(along * 2.1 + vWorldPos.y * 4.5 + grain * 4.0) * 0.5 + 0.5);
  float searPulse = 0.65 + 0.35 * sin(uTime * 3.4 + along * 0.9);
  float wallBand = smoothstep(0.05, 0.25, archF) * (1.0 - smoothstep(0.68, 0.95, archF));
  lit += uSearGlow * searLine * wallBand * 0.34 * searPulse;

  gl_FragColor = vec4(pow(max(lit, vec3(0.0)), vec3(2.2)), 1.0);
  #include <colorspace_fragment>
}
`;

function resolveBiomeTunnelColors(biome: BiomeId, skillType: PokemonType18): {
  rockDark: number;
  rockMid: number;
  rockLight: number;
  floor: number;
  searGlow: number;
} {
  const searGlow =
    skillType === 'grass'
      ? 0x72f058
      : skillType === 'fire' || skillType === 'dragon'
        ? 0xff7828
        : 0x78dcff; // Flash Cannon steel-plasma cyan sear!

  switch (biome) {
    case 'cinnabar_isle':
      return { rockDark: 0x3c343d, rockMid: 0x5c4f58, rockLight: 0x826d70, floor: 0x483f44, searGlow: 0xff7828 };
    case 'sky_glacier':
      return { rockDark: 0x4b6d8e, rockMid: 0x729bc0, rockLight: 0xaad4ec, floor: 0x5c82a2, searGlow };
    case 'rocky_desert':
      return { rockDark: 0x785232, rockMid: 0xab784a, rockLight: 0xd8a46a, floor: 0x88613d, searGlow };
    case 'storm_coast':
      return { rockDark: 0x455464, rockMid: 0x6a7c8c, rockLight: 0x92a4b0, floor: 0x54626e, searGlow };
    default:
      return { rockDark: 0x5c4836, rockMid: 0x8c6c4d, rockLight: 0xb8926a, floor: 0x685746, searGlow };
  }
}

function buildTunnelLinerGeometry(
  rec: TerrainTunnelRecord,
  getTerrainHeight: (wx: number, wz: number) => number,
): THREE.BufferGeometry {
  const { entryX, entryY, entryZ, exitY, dirX, dirZ, length, radiusX, radiusY, throughHill } = rec;
  const rightX = -dirZ;
  const rightZ = dirX;

  // Cross-section profile (15 points counter-clockwise looking into +F):
  // Flat walkable floor (-1..+1), straight rock walls up to 0.36*rY, semicircular stone vault arch up to 1.0*rY!
  const profile: { rx: number; ry: number; archFrac: number }[] = [
    { rx: -1.0, ry: 0.0, archFrac: 0.0 },
    { rx: -0.5, ry: 0.0, archFrac: 0.0 },
    { rx: 0.0, ry: 0.0, archFrac: 0.0 },
    { rx: 0.5, ry: 0.0, archFrac: 0.0 },
    { rx: 1.0, ry: 0.0, archFrac: 0.0 },
    { rx: 1.03, ry: 0.34, archFrac: 0.34 },
  ];
  const archSegs = 8;
  for (let i = 1; i < archSegs; i++) {
    const a = (i / archSegs) * Math.PI; // 0 (right) -> PI (left)
    const rx = Math.cos(a) * 1.02;
    const ry = 0.34 + Math.sin(a) * 0.66;
    profile.push({ rx, ry, archFrac: 0.34 + Math.sin(a) * 0.66 });
  }
  profile.push({ rx: -1.03, ry: 0.34, archFrac: 0.34 });
  profile.push({ rx: -1.0, ry: 0.0, archFrac: 0.0 }); // Close loop back to bottom-left

  const ringCount = Math.max(8, Math.ceil(length / 1.35) + 1);
  // Extend liner slightly outside entry/exit & widen 1.05x to guarantee ZERO corner sky-sliver gaps!
  const startU = -0.55;
  const endU = throughHill ? length + 0.55 : length;
  const pLen = profile.length;

  const positions: number[] = [];
  const metas: number[] = [];
  const indices: number[] = [];

  for (let ri = 0; ri < ringCount; ri++) {
    const frac = ri / (ringCount - 1);
    const u = startU + (endU - startU) * frac;
    const floorY = entryY + (exitY - entryY) * Math.max(0, Math.min(1, u / Math.max(0.1, length)));
    const cx = entryX + dirX * u;
    const cz = entryZ + dirZ * u;
    const distFromEntry = Math.max(0, u);
    const distFromExit = throughHill ? Math.max(0, length - u) : 999;
    const mouthDist = Math.min(distFromEntry, distFromExit);
    const isNearMouth = mouthDist < 0.75;

    for (let pi = 0; pi < pLen; pi++) {
      const pt = profile[pi];
      // Subtle organic rock-blast roughness on walls & ceiling (keep floor crisp & level for walking!)
      const isFloor = pt.archFrac < 0.05;
      const jag = isFloor
        ? 0
        : Math.sin(u * 1.9 + pi * 2.3 + entryX * 0.4) * 0.09 + Math.cos(u * 3.1 - pi * 1.7) * 0.05;
      const wx = cx + rightX * (pt.rx * radiusX * 1.05 * (1 + jag));
      const wz = cz + rightZ * (pt.rx * radiusX * 1.05 * (1 + jag));
      let wy = floorY + pt.ry * radiusY * (1 + (isFloor ? 0 : jag * 0.65));

      // CRITICAL ZERO-POKE-THROUGH CLAMP:
      // Ensure the arched ceiling NEVER sticks above the hillside surface!
      if (!isFloor && !isNearMouth) {
        const terrY = getTerrainHeight(wx, wz);
        if (wy > terrY - 0.14) {
          wy = Math.max(floorY + 1.6, terrY - 0.14);
        }
      }

      positions.push(wx, wy, wz);
      metas.push(Math.max(0, u), pt.archFrac, mouthDist);
    }
  }

  // Inward-facing winding (a, c, b) & (a, d, c) verified mathematically so interior faces inward & outer backfaces cull!
  for (let ri = 0; ri < ringCount - 1; ri++) {
    const rowA = ri * pLen;
    const rowB = (ri + 1) * pLen;
    for (let pi = 0; pi < pLen - 1; pi++) {
      const a = rowA + pi;
      const b = rowB + pi;
      const c = rowB + pi + 1;
      const d = rowA + pi + 1;
      indices.push(a, c, b);
      indices.push(a, d, c);
    }
  }

  // Seal dead-end cave tunnel back wall cleanly with inward-facing seared rock face!
  if (!throughHill) {
    const lastRow = (ringCount - 1) * pLen;
    const centerIdx = positions.length / 3;
    const bx = entryX + dirX * (length + 0.35);
    const bz = entryZ + dirZ * (length + 0.35);
    const by = exitY + radiusY * 0.44;
    positions.push(bx, by, bz);
    metas.push(length, 0.5, length);
    for (let pi = 0; pi < pLen - 1; pi++) {
      indices.push(centerIdx, lastRow + pi, lastRow + pi + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('aTunnelMeta', new THREE.Float32BufferAttribute(metas, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Global active tunnel bridge so `getWalkableSurfaceHeight3D` in `survivorsTactics.ts` automatically walks through tunnels! */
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
 * Real Walkable 3D Mountain Tunnel Carving Engine (`地形穿山隧道引擎`):
 * - Traces a high-energy beam (`加农光炮` / `日光束` / `破坏光线`) straight through a rising hill or mountain.
 * - Cuts pixel-crisp arched entry & exit portal mouths in `terrainShader3D.ts` while preserving the grassy hill & trees overhead.
 * - Generates an inward-facing stratified pixel-rock tunnel liner clamped strictly beneath the terrain surface (ZERO grey boxes sticking out!).
 * - Provides true walkable tunnel floor physics, tunnel side-wall collision, and automatic roof dither cutaway when walking inside!
 */
export function createTerrainTunnelManager3D(params: {
  root: THREE.Object3D;
  getTerrainHeight: (wx: number, wz: number) => number;
  particles?: PhysicalParticleField3D;
}): TerrainTunnelManager3D {
  const { root, getTerrainHeight, particles } = params;
  const hasDom = typeof document !== 'undefined';

  const group = new THREE.Group();
  group.name = 'Terrain_Carved_Tunnels_3D';
  group.userData.noGround = true;
  root.add(group);

  const built: BuiltTunnelEntry[] = [];
  const portalVecs: THREE.Vector4[] = Array.from({ length: MAX_TUNNEL_PORTALS }, () => new THREE.Vector4(0, -999, 0, 0));
  const axisVecs: THREE.Vector4[] = Array.from({ length: MAX_TUNNEL_PORTALS }, () => new THREE.Vector4(0, 0, 0, 0));
  const cutawayVec = new THREE.Vector4(0, -999, 0, 0);
  let portalCount = 0;
  let seq = 1;

  const removeTunnelAt = (idx: number) => {
    const item = built[idx];
    if (!item) return;
    group.remove(item.mesh);
    item.geo.dispose();
    item.mat.dispose();
    built.splice(idx, 1);
  };

  const rebuildPortalUniforms = () => {
    let idx = 0;
    for (let i = 0; i < built.length && idx < MAX_TUNNEL_PORTALS; i++) {
      const r = built[i].record;
      portalVecs[idx].set(r.entryX, r.entryY, r.entryZ, r.radiusX);
      axisVecs[idx].set(r.dirX, r.dirZ, r.radiusY, r.entryMouthDepth);
      idx++;
      if (r.throughHill && idx < MAX_TUNNEL_PORTALS) {
        portalVecs[idx].set(r.exitX, r.exitY, r.exitZ, r.radiusX);
        // Exit axis points INTO the tunnel (opposite of dirX/dirZ)
        axisVecs[idx].set(-r.dirX, -r.dirZ, r.radiusY, r.exitMouthDepth);
        idx++;
      }
    }
    portalCount = idx;
    for (let j = idx; j < MAX_TUNNEL_PORTALS; j++) {
      portalVecs[j].set(0, -999, 0, 0);
      axisVecs[j].set(0, 0, 0, 0);
    }
  };

  const tryCarveMountainTunnel: TerrainTunnelManager3D['tryCarveMountainTunnel'] = (req) => {
    const dx = req.targetX - req.fromX;
    const dz = req.targetZ - req.fromZ;
    const aimDist = Math.hypot(dx, dz);
    if (aimDist < 1.2) return { carved: false, tunnel: null };

    const ndx = dx / aimDist;
    const ndz = dz / aimDist;
    // Start floor flush with caster ground elevation so Red & Pikachu walk straight into the tunnel!
    const casterGroundY = getTerrainHeight(req.fromX, req.fromZ);
    const floorY = Math.max(WATER_LEVEL_3D + 0.16, Math.min(casterGroundY, req.fromY - 0.55));

    const radiusX = Math.max(1.85, Math.min(2.9, 1.85 + Math.max(0, req.radius - 2.0) * 0.2));
    let radiusY = Math.max(2.7, Math.min(3.9, 2.75 + Math.max(0, req.radius - 2.0) * 0.22));

    // Ray-march forward from caster up to 34m looking for a genuine rising mountain mass to bore through!
    const stepM = 0.65;
    const maxTraceDist = Math.max(28, Math.min(40, aimDist + 18));
    let entryD = -1;
    let exitD = -1;
    let maxOverburden = 0;
    let throughHill = false;

    for (let d = 1.4; d <= maxTraceDist; d += stepM) {
      const wx = req.fromX + ndx * d;
      const wz = req.fromZ + ndz * d;
      if (req.getUrbanProtection && req.getUrbanProtection(wx, wz) >= 0.85) {
        if (entryD < 0) continue;
        break;
      }
      const h = getTerrainHeight(wx, wz);
      const above = h - floorY;

      if (entryD < 0) {
        if (above >= 0.85) {
          entryD = Math.max(1.2, d - stepM);
          maxOverburden = above;
        }
      } else {
        if (above > maxOverburden) maxOverburden = above;
        if (above < 0.85) {
          // Punched clean through the far side of the mountain!
          exitD = d;
          throughHill = true;
          break;
        }
        if (d - entryD >= 18.0) {
          // Deep solid mountain: bore a dramatic 18m deep cave tunnel!
          exitD = d;
          throughHill = false;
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
    // Must be a genuine hill/mountain thick enough to hold a roof overhead (NEVER flat ground!)
    if (length < 3.4 || maxOverburden < 2.25) {
      return { carved: false, tunnel: null };
    }

    // Clamp arch height cleanly beneath mountain peak so tunnel liner NEVER pokes through the hill!
    radiusY = Math.max(2.1, Math.min(radiusY, maxOverburden * 0.82));

    const entryX = req.fromX + ndx * entryD;
    const entryZ = req.fromZ + ndz * entryD;
    const exitX = req.fromX + ndx * exitD;
    const exitZ = req.fromZ + ndz * exitD;

    const rawExitFloorY = throughHill ? Math.max(WATER_LEVEL_3D + 0.16, getTerrainHeight(exitX, exitZ)) : floorY;
    const maxGradeDelta = length * 0.24;
    const exitY = Math.max(floorY - maxGradeDelta, Math.min(floorY + maxGradeDelta, rawExitFloorY));

    // Measure exact horizontal depth where entry & exit hillsides rise from floorY up to radiusY
    let entryMouthDepth = 2.6;
    for (let u = 0.4; u <= Math.min(length * 0.46, 5.8); u += 0.45) {
      const h = getTerrainHeight(entryX + ndx * u, entryZ + ndz * u);
      entryMouthDepth = u + 0.65;
      if (h >= floorY + radiusY + 0.25) break;
    }
    let exitMouthDepth = 2.6;
    if (throughHill) {
      for (let u = 0.4; u <= Math.min(length * 0.46, 5.8); u += 0.45) {
        const h = getTerrainHeight(exitX - ndx * u, exitZ - ndz * u);
        exitMouthDepth = u + 0.65;
        if (h >= exitY + radiusY + 0.25) break;
      }
    }

    // Replace closely overlapping existing tunnel at the exact same entry spot
    for (let i = built.length - 1; i >= 0; i--) {
      if (Math.hypot(built[i].record.entryX - entryX, built[i].record.entryZ - entryZ) < 2.5) {
        removeTunnelAt(i);
      }
    }

    const record: TerrainTunnelRecord = {
      id: `tun_${seq++}`,
      entryX,
      entryY: floorY,
      entryZ,
      exitX,
      exitY,
      exitZ,
      dirX: ndx,
      dirZ: ndz,
      length,
      radiusX,
      radiusY,
      entryMouthDepth,
      exitMouthDepth,
      throughHill,
      biome: req.biome,
      skillType: req.skillType,
    };

    const geo = buildTunnelLinerGeometry(record, getTerrainHeight);
    const pal = resolveBiomeTunnelColors(req.biome, req.skillType);
    const mat: THREE.Material = hasDom
      ? new THREE.ShaderMaterial({
          vertexShader: TUNNEL_LINER_VERT,
          fragmentShader: TUNNEL_LINER_FRAG,
          side: THREE.FrontSide,
          uniforms: {
            uRockDark: { value: new THREE.Color(pal.rockDark) },
            uRockMid: { value: new THREE.Color(pal.rockMid) },
            uRockLight: { value: new THREE.Color(pal.rockLight) },
            uFloorCol: { value: new THREE.Color(pal.floor) },
            uSearGlow: { value: new THREE.Color(pal.searGlow) },
            uTime: { value: 0 },
            uLightScale: { value: 1.0 },
            uTunnelCutaway: { value: cutawayVec },
          },
        })
      : new THREE.MeshLambertMaterial({ color: pal.rockMid, side: THREE.FrontSide });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = `Carved_Tunnel_${record.id}`;
    mesh.userData.noGround = true;
    tagSceneCategory3D(mesh, 'terrain');
    group.add(mesh);

    built.push({ record, mesh, geo, mat, age: 0 });
    if (built.length > MAX_TERRAIN_TUNNELS) {
      removeTunnelAt(0);
    }
    rebuildPortalUniforms();

    // Blast dramatic rock & plasma chunks out of entry mouth (and out the far exit mouth if throughHill!)
    if (particles) {
      particles.spawnBurst({
        x: entryX,
        y: floorY + radiusY * 0.5,
        z: entryZ,
        kind: PARTICLE_KIND.ROCK,
        count: 30,
        speedMin: 4.5,
        speedMax: 11.0,
        upBias: 3.5,
        dirX: -ndx,
        dirY: 0.25,
        dirZ: -ndz,
        spread: 0.72,
        radiusMin: 0.12,
        radiusMax: 0.24,
        lifeMin: 2.2,
        lifeMax: 4.4,
        palette: [pal.rockMid, pal.rockDark, pal.rockLight, pal.searGlow],
      });
      if (throughHill) {
        particles.spawnBurst({
          x: exitX,
          y: exitY + radiusY * 0.5,
          z: exitZ,
          kind: PARTICLE_KIND.ROCK,
          count: 34,
          speedMin: 6.5,
          speedMax: 14.5,
          upBias: 3.8,
          dirX: ndx,
          dirY: 0.28,
          dirZ: ndz,
          spread: 0.65,
          radiusMin: 0.13,
          radiusMax: 0.26,
          lifeMin: 2.4,
          lifeMax: 4.6,
          palette: [pal.rockMid, pal.rockLight, pal.searGlow, 0xffffff],
        });
      }
    }

    return { carved: true, tunnel: record };
  };

  const projectOntoTunnel = (rec: TerrainTunnelRecord, wx: number, wz: number) => {
    const dx = wx - rec.entryX;
    const dz = wz - rec.entryZ;
    const u = dx * rec.dirX + dz * rec.dirZ;
    const rightX = -rec.dirZ;
    const rightZ = rec.dirX;
    const lat = dx * rightX + dz * rightZ;
    const t = Math.max(0, Math.min(1, u / Math.max(0.1, rec.length)));
    const floorY = rec.entryY + (rec.exitY - rec.entryY) * t;
    return { u, lat, floorY };
  };

  const sampleWalkableFloor: TerrainTunnelManager3D['sampleWalkableFloor'] = (wx, wz, currentActorY) => {
    if (built.length === 0) return null;
    for (let i = built.length - 1; i >= 0; i--) {
      const r = built[i].record;
      const { u, lat, floorY } = projectOntoTunnel(r, wx, wz);
      const minU = -1.1;
      const maxU = r.throughHill ? r.length + 1.1 : r.length - 0.15;
      if (u < minU || u > maxU || Math.abs(lat) > r.radiusX + 0.15) continue;
      // If actor's current altitude is known, only snap to tunnel floor when actor is INSIDE the vertical tunnel band
      // (so walking over the grassy mountain roof above the tunnel still walks on top of the mountain!)
      if (currentActorY !== undefined) {
        if (currentActorY > floorY + r.radiusY - 0.22 || currentActorY < floorY - 1.8) {
          continue;
        }
      }
      return floorY;
    }
    return null;
  };

  const isActorInsideTunnel: TerrainTunnelManager3D['isActorInsideTunnel'] = (wx, wz, currentActorY) => {
    if (built.length === 0) return false;
    for (let i = built.length - 1; i >= 0; i--) {
      const r = built[i].record;
      const { u, lat, floorY } = projectOntoTunnel(r, wx, wz);
      if (u >= -0.4 && u <= r.length + 0.4 && Math.abs(lat) <= r.radiusX + 0.4) {
        if (currentActorY <= floorY + r.radiusY - 0.15 && currentActorY >= floorY - 1.5) {
          return true;
        }
      }
    }
    return false;
  };

  const resolveTunnelWallCollisions: TerrainTunnelManager3D['resolveTunnelWallCollisions'] = (
    pos,
    actorRadius,
    actorY,
  ) => {
    if (built.length === 0) return false;
    let collided = false;
    for (let i = built.length - 1; i >= 0; i--) {
      const r = built[i].record;
      const { u, lat, floorY } = projectOntoTunnel(r, pos.x, pos.z);
      if (actorY > floorY + r.radiusY - 0.2 || actorY < floorY - 1.5) continue;
      if (u < 0.25 || u > r.length + 0.25) continue;

      const maxLat = Math.max(0.45, r.radiusX - actorRadius - 0.12);
      if (Math.abs(lat) > maxLat && Math.abs(lat) < r.radiusX + 1.4) {
        const clampedLat = Math.sign(lat) * maxLat;
        const rightX = -r.dirZ;
        const rightZ = r.dirX;
        const clampedU = !r.throughHill ? Math.min(u, r.length - actorRadius - 0.35) : u;
        pos.x = r.entryX + r.dirX * clampedU + rightX * clampedLat;
        pos.z = r.entryZ + r.dirZ * clampedU + rightZ * clampedLat;
        collided = true;
      } else if (!r.throughHill && u > r.length - actorRadius - 0.35 && Math.abs(lat) <= r.radiusX) {
        const clampedU = r.length - actorRadius - 0.35;
        const rightX = -r.dirZ;
        const rightZ = r.dirX;
        pos.x = r.entryX + r.dirX * clampedU + rightX * lat;
        pos.z = r.entryZ + r.dirZ * clampedU + rightZ * lat;
        collided = true;
      }
    }
    return collided;
  };

  const updateCutawayForActor = (actorPos?: { x: number; y: number; z: number } | null) => {
    if (actorPos && isActorInsideTunnel(actorPos.x, actorPos.z, actorPos.y)) {
      cutawayVec.set(actorPos.x, actorPos.y + 1.8, actorPos.z, 1.0);
    } else {
      cutawayVec.set(0, -999, 0, 0.0);
    }
  };

  const getPortalUniformPayload: TerrainTunnelManager3D['getPortalUniformPayload'] = (actorPos) => {
    updateCutawayForActor(actorPos);
    return {
      portals: portalVecs,
      axes: axisVecs,
      count: portalCount,
      cutaway: cutawayVec,
    };
  };

  const tick: TerrainTunnelManager3D['tick'] = (dt, nowSec, actorPos) => {
    updateCutawayForActor(actorPos);
    for (let i = 0; i < built.length; i++) {
      const b = built[i];
      b.age += dt;
      if (b.mat instanceof THREE.ShaderMaterial) {
        b.mat.uniforms.uTime.value = nowSec;
      }
    }
  };

  const clearAll = () => {
    while (built.length > 0) removeTunnelAt(built.length - 1);
    rebuildPortalUniforms();
    cutawayVec.set(0, -999, 0, 0);
  };

  const dispose = () => {
    clearAll();
    if (activeGlobalTunnelManager === mgr) {
      activeGlobalTunnelManager = null;
    }
    root.remove(group);
  };

  const mgr: TerrainTunnelManager3D = {
    group,
    tryCarveMountainTunnel,
    sampleWalkableFloor,
    isActorInsideTunnel,
    resolveTunnelWallCollisions,
    getPortalUniformPayload,
    getTunnels: () => built.map((b) => b.record),
    getTunnelCount: () => built.length,
    tick,
    clearAll,
    dispose,
  };
  return mgr;
}
