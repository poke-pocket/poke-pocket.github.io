import * as THREE from 'three';
import type { PokemonType18 } from '../data/survivorsTactics';
import { PARTICLE_KIND, type PhysicalParticleField3D } from './physicalParticleField3D';
import { tagSceneCategory3D } from './pixelStylePipeline3D';

/**
 * Tactile Destructible 3D Skill Constructs (`destructibleSkillConstructs3D`):
 *
 * Ice-spire & Stone-spike skills erupt REAL sculpted, multi-crystal / stratified-rock
 * 3D formations with solid collision volumes that physically block and corral enemies:
 *   - Realistic procedural geometry (multi-ring stepped crystal cleavage planes, oblique
 *     chisel tips, flanking satellite shards, frost/rubble base collars, vertex-colored shading
 *     — zero primitive cones or flat boxes!).
 *   - Low default hardness so ANY skill hit or 1–3 enemy collision bumps crack and shatter them
 *     (trapping moves like `rock_tomb` / `splintered_stormshards` spawn slightly sturdier walls,
 *     still cleanly breakable so enemies NEVER get stuck forever!).
 *   - Shattering bursts into tumbling, ground-bouncing 3D shard chunks + particle spray that
 *     smoothly shrink and dissolve over time with zero leaked GPU resources.
 */

export type SkillConstructKind3D = 'ice_spire' | 'stone_spike';

export interface SkillConstructSpawnSpec3D {
  kind: SkillConstructKind3D;
  /** Number of sculpted clusters to erupt around the impact zone */
  count: number;
  /** Formation layout: 'trap_ring' surrounds/locks enemies, 'line_erupt' juts along strike path, 'cluster' tight group */
  formation: 'trap_ring' | 'line_erupt' | 'cluster';
  /** Base HP (kept intentionally low: 24..38 fragile default, 58..72 sturdier trapping barricades) */
  hp: number;
  /** Solid collision cylinder radius per construct (meters) */
  radius: number;
  /** Natural height scale of central spire */
  height: number;
  /** Lifetime before natural melt / crumble (seconds) */
  maxLife: number;
  /** Placement ring radius around target when formation === 'trap_ring' */
  ringRadius: number;
}

/**
 * Deterministic low-frequency hash for organic faceted rock & crystal displacement (zero Math.random artifacts).
 */
function facetHash(a: number, b: number, seed: number): number {
  const x = Math.sin(a * 127.1 + b * 311.7 + seed * 74.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Builds a genuinely sculpted, multi-ring faceted crystalline spire geometry (base flush at y=0, tip at y=1).
 * Features irregular 7-sided hexagonal/heptagonal prism cleavage shelves, stepped shoulder notches,
 * subtle organic lean, chisel-angled apex, and crisp non-indexed flat normals + per-vertex color gradient.
 */
export function createSculptedCrystalSpireGeometry(opts?: {
  seed?: number;
  sides?: number;
  baseRadius?: number;
  leanX?: number;
  leanZ?: number;
  palette?: readonly [number, number, number]; // [baseDeepHex, midBodyHex, tipBrightHex]
}): THREE.BufferGeometry {
  const seed = opts?.seed ?? 1.7;
  const sides = opts?.sides ?? 7;
  const baseRadius = opts?.baseRadius ?? 0.44;
  const leanX = opts?.leanX ?? 0.06;
  const leanZ = opts?.leanZ ?? -0.04;
  const [deepHex, midHex, tipHex] = opts?.palette ?? [0x2b7cb8, 0x8be9ff, 0xf2fdff];

  // Height rings from root (0) to fractured chisel shoulder (0.78) to sharp oblique apex (1.0)
  const ringProfile: readonly { y: number; rScale: number; stepJagged: number }[] = [
    { y: 0.0, rScale: 1.08, stepJagged: 0.14 },
    { y: 0.16, rScale: 0.94, stepJagged: 0.16 },
    { y: 0.36, rScale: 0.86, stepJagged: 0.18 },
    { y: 0.56, rScale: 0.68, stepJagged: 0.22 },
    { y: 0.78, rScale: 0.42, stepJagged: 0.24 },
  ];

  // Irregular angular facet spacing so crystals feel hand-cleaved rather than machine-lathed!
  const angles: number[] = [];
  let accAng = facetHash(1, 2, seed) * Math.PI * 2;
  const rawSteps: number[] = [];
  let stepSum = 0;
  for (let s = 0; s < sides; s++) {
    const w = 0.68 + facetHash(s, 3, seed) * 0.68;
    rawSteps.push(w);
    stepSum += w;
  }
  for (let s = 0; s < sides; s++) {
    angles.push(accAng);
    accAng += (rawSteps[s] / stepSum) * Math.PI * 2;
  }

  // Per-face ridge offset so vertical crystal edges run cleanly from root to tip with stepped cleavage shelves
  const faceRadJitter = Array.from({ length: sides }, (_, s) => 0.78 + facetHash(s, 9, seed) * 0.44);

  const rings: THREE.Vector3[][] = [];
  for (let ri = 0; ri < ringProfile.length; ri++) {
    const rp = ringProfile[ri];
    const row: THREE.Vector3[] = [];
    for (let s = 0; s < sides; s++) {
      const ang = angles[s];
      const shelfNoise = (facetHash(s, ri * 5 + 11, seed) - 0.5) * rp.stepJagged;
      const rad = baseRadius * rp.rScale * Math.max(0.45, faceRadJitter[s] + shelfNoise);
      const yStep = rp.y + (ri > 0 ? (facetHash(s, ri * 7 + 3, seed) - 0.5) * 0.055 : 0);
      const cx = leanX * yStep * yStep;
      const cz = leanZ * yStep * yStep;
      row.push(new THREE.Vector3(cx + Math.cos(ang) * rad, Math.max(0, yStep), cz + Math.sin(ang) * rad));
    }
    rings.push(row);
  }

  // Oblique chiseled tip (slightly off-center like a natural quartz/ice crystal termination!)
  const tipPos = new THREE.Vector3(
    leanX + (facetHash(5, 8, seed) - 0.5) * 0.08,
    1.0,
    leanZ + (facetHash(6, 8, seed) - 0.5) * 0.08,
  );

  const cDeep = new THREE.Color(deepHex);
  const cMid = new THREE.Color(midHex);
  const cTip = new THREE.Color(tipHex);
  const tmpCol = new THREE.Color();

  const positions: number[] = [];
  const colors: number[] = [];

  const pushVert = (v: THREE.Vector3, faceTint: number) => {
    positions.push(v.x, v.y, v.z);
    const h = Math.max(0, Math.min(1, v.y));
    if (h < 0.48) {
      tmpCol.lerpColors(cDeep, cMid, h / 0.48);
    } else {
      tmpCol.lerpColors(cMid, cTip, (h - 0.48) / 0.52);
    }
    tmpCol.offsetHSL(0, 0, faceTint);
    colors.push(tmpCol.r, tmpCol.g, tmpCol.b);
  };

  const pushTri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, faceTint: number) => {
    pushVert(a, faceTint);
    pushVert(b, faceTint);
    pushVert(c, faceTint);
  };

  // Side crystal walls (counter-clockwise outward winding)
  for (let ri = 0; ri < rings.length - 1; ri++) {
    const r0 = rings[ri];
    const r1 = rings[ri + 1];
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      const tint = (facetHash(s, ri, seed) - 0.5) * 0.08;
      pushTri(r0[s], r0[sn], r1[sn], tint);
      pushTri(r0[s], r1[sn], r1[s], tint);
    }
  }

  // Asymmetric crystalline tip facets
  const topRing = rings[rings.length - 1];
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    const tint = 0.03 + (facetHash(s, 99, seed) - 0.5) * 0.07;
    pushTri(topRing[s], topRing[sn], tipPos, tint);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a realistic stratified, sheared basalt / granite rock crag geometry (base flush at y=0, peak at y=1).
 * Features layered rocky strata ledges, asymmetric fractured ridges, chipped angular top crown,
 * and earthy-to-sunlit vertex colors so stone spikes feel like real erupting bedrock!
 */
export function createSculptedCraggyRockGeometry(opts?: {
  seed?: number;
  sides?: number;
  baseRadius?: number;
  palette?: readonly [number, number, number]; // [baseDarkHex, midStoneHex, ridgeLightHex]
}): THREE.BufferGeometry {
  const seed = opts?.seed ?? 3.4;
  const sides = opts?.sides ?? 8;
  const baseRadius = opts?.baseRadius ?? 0.56;
  const [darkHex, midHex, lightHex] = opts?.palette ?? [0x463d36, 0x857566, 0xcab9a4];

  const strata: readonly { y: number; rScale: number; jag: number }[] = [
    { y: 0.0, rScale: 1.16, jag: 0.2 },
    { y: 0.2, rScale: 1.0, jag: 0.24 },
    { y: 0.42, rScale: 0.88, jag: 0.28 },
    { y: 0.64, rScale: 0.66, jag: 0.3 },
    { y: 0.84, rScale: 0.36, jag: 0.26 },
  ];

  const leanX = (facetHash(11, 2, seed) - 0.5) * 0.22;
  const leanZ = (facetHash(12, 3, seed) - 0.5) * 0.22;
  const ridgeWeights = Array.from({ length: sides }, (_, s) => 0.72 + facetHash(s, 17, seed) * 0.56);

  const rings: THREE.Vector3[][] = [];
  for (let ri = 0; ri < strata.length; ri++) {
    const st = strata[ri];
    const row: THREE.Vector3[] = [];
    for (let s = 0; s < sides; s++) {
      const ang = (s / sides) * Math.PI * 2 + (facetHash(s, 4, seed) - 0.5) * 0.26;
      const strataNotch = (facetHash(s, ri * 13 + 7, seed) - 0.5) * st.jag;
      // Pinch one side slightly for natural sheared stone cliff silhouette
      const shear = 1 + Math.cos(ang + seed) * 0.18;
      const rad = baseRadius * st.rScale * Math.max(0.4, ridgeWeights[s] + strataNotch) * shear;
      const yJit = ri === 0 ? 0 : (facetHash(s, ri * 9 + 5, seed) - 0.5) * 0.075;
      const y = Math.max(0, st.y + yJit);
      row.push(new THREE.Vector3(leanX * y + Math.cos(ang) * rad, y, leanZ * y + Math.sin(ang) * rad));
    }
    rings.push(row);
  }

  // Sheared rocky chisel peak (not a needle point — a jagged fractured ridge apex!)
  const peak = new THREE.Vector3(leanX * 1.1, 1.0, leanZ * 1.1);
  const cDark = new THREE.Color(darkHex);
  const cMid = new THREE.Color(midHex);
  const cLight = new THREE.Color(lightHex);
  const tmpCol = new THREE.Color();

  const positions: number[] = [];
  const colors: number[] = [];

  const pushV = (v: THREE.Vector3, tint: number) => {
    positions.push(v.x, v.y, v.z);
    const h = Math.max(0, Math.min(1, v.y));
    // Stratified sedimentary banding
    const band = Math.sin(h * 17.5 + seed) * 0.06;
    const t = Math.max(0, Math.min(1, h + band));
    if (t < 0.52) tmpCol.lerpColors(cDark, cMid, t / 0.52);
    else tmpCol.lerpColors(cMid, cLight, (t - 0.52) / 0.48);
    tmpCol.offsetHSL(0, 0, tint);
    colors.push(tmpCol.r, tmpCol.g, tmpCol.b);
  };

  const pushTri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, tint: number) => {
    pushV(a, tint);
    pushV(b, tint);
    pushV(c, tint);
  };

  for (let ri = 0; ri < rings.length - 1; ri++) {
    const r0 = rings[ri];
    const r1 = rings[ri + 1];
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      const tint = (facetHash(s, ri * 3, seed) - 0.5) * 0.1;
      pushTri(r0[s], r0[sn], r1[sn], tint);
      pushTri(r0[s], r1[sn], r1[s], tint);
    }
  }
  const top = rings[rings.length - 1];
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    const tint = 0.04 + (facetHash(s, 77, seed) - 0.5) * 0.08;
    pushTri(top[s], top[sn], peak, tint);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Resolves whether a Pokémon move should erupt physical, colliding, destructible 3D ice spires or stone spikes.
 * Default hardness is intentionally LOW (`24–38 HP`: breaks on 1 skill or 1–3 enemy bumps);
 * trapping moves (`rock_tomb`, `splintered_stormshards`, `blizzard`) spawn slightly sturdier barricades (`56–70 HP`).
 */
export function resolveSkillConstructSpec3D(params: {
  skillId?: string;
  skillType: PokemonType18;
  rawPower?: number;
}): SkillConstructSpawnSpec3D | null {
  const id = (params.skillId ?? '').toLowerCase();
  const type = params.skillType;
  const pwr = params.rawPower ?? 75;

  // Ice Spire constructs (fragile crystal clusters that lock enemies briefly & shatter crisply!)
  if (id === 'blizzard' || id === 'sheer_cold' || id === 'glaciate') {
    return {
      kind: 'ice_spire',
      count: id === 'blizzard' ? 5 : 4,
      formation: 'trap_ring',
      hp: id === 'blizzard' ? 54 : 32,
      radius: 0.78,
      height: id === 'blizzard' ? 2.55 : 2.15,
      maxLife: 16,
      ringRadius: 2.45,
    };
  }
  if (
    id === 'icicle_crash' ||
    id === 'icicle_spear' ||
    id === 'ice_beam' ||
    id === 'glacial_lance' ||
    id === 'freeze_dry' ||
    id === 'avalanche' ||
    id === 'mountain_gale' ||
    id === 'ice_burn'
  ) {
    return {
      kind: 'ice_spire',
      count: id === 'icicle_spear' || id === 'icicle_crash' ? 4 : 3,
      formation: id === 'icicle_crash' || id === 'avalanche' ? 'trap_ring' : 'line_erupt',
      hp: 26, // Fragile — 1 skill hit or ~2 bumps shatters it cleanly!
      radius: 0.72,
      height: id === 'glacial_lance' || id === 'icicle_crash' ? 2.45 : 1.95,
      maxLife: 14,
      ringRadius: 2.15,
    };
  }

  // Stone Spike / Rock Barricade constructs
  if (id === 'rock_tomb' || id === 'splintered_stormshards') {
    return {
      kind: 'stone_spike',
      count: 5,
      formation: 'trap_ring',
      hp: 68, // Slightly sturdier trapping barricade (~2 hits or ~4-5 bumps)
      radius: 0.86,
      height: id === 'splintered_stormshards' ? 2.85 : 2.35,
      maxLife: 20,
      ringRadius: 2.4,
    };
  }
  if (
    id === 'stone_edge' ||
    id === 'rock_slide' ||
    id === 'rock_wrecker' ||
    id === 'rock_throw' ||
    id === 'rock_blast' ||
    id === 'diamond_storm' ||
    id === 'precipice_blades'
  ) {
    return {
      kind: 'stone_spike',
      count: id === 'stone_edge' || id === 'precipice_blades' ? 4 : 3,
      formation: id === 'rock_slide' || id === 'diamond_storm' ? 'trap_ring' : 'line_erupt',
      hp: 36, // Low-hardness stone spike — breaks on 1 skill or ~2-3 bumps!
      radius: 0.78,
      height: id === 'stone_edge' || id === 'precipice_blades' ? 2.6 : 2.05,
      maxLife: 18,
      ringRadius: 2.25,
    };
  }

  // Fallback for other strong ice/rock ground-erupting moves
  if (type === 'ice' && pwr >= 80 && id !== 'ice_punch' && id !== 'ice_fang' && id !== 'ice_shard') {
    return {
      kind: 'ice_spire',
      count: 3,
      formation: 'cluster',
      hp: 26,
      radius: 0.7,
      height: 1.9,
      maxLife: 13,
      ringRadius: 2.0,
    };
  }
  if (type === 'rock' && pwr >= 75 && id !== 'rollout' && id !== 'accelerock' && id !== 'salt_cure') {
    return {
      kind: 'stone_spike',
      count: 3,
      formation: 'cluster',
      hp: 36,
      radius: 0.76,
      height: 2.0,
      maxLife: 16,
      ringRadius: 2.1,
    };
  }

  return null;
}

interface LiveConstruct {
  id: number;
  kind: SkillConstructKind3D;
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
  hp: number;
  maxHp: number;
  age: number;
  maxLife: number;
  bumpCd: number;
  hitShake: number;
  eruptProgress: number;
  group: THREE.Group;
  materials: THREE.Material[];
}

interface ShatteredShardChunk {
  mesh: THREE.Mesh;
  mat: THREE.Material;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  baseScale: number;
  age: number;
  maxLife: number;
  settled: boolean;
}

export interface DestructibleSkillConstructManager3D {
  /** Spawns sculpted ice spires / stone spikes if the move creates physical constructs; returns count spawned */
  spawnForSkill: (opts: {
    skillId?: string;
    skillType: PokemonType18;
    rawPower?: number;
    fromX: number;
    fromZ: number;
    targetX: number;
    targetZ: number;
    scaleBoost?: number;
    entityCountMult?: number;
    entityDensityMult?: number;
    entitySizeMult?: number;
    getGroundY: (wx: number, wz: number) => number;
    isBlocked?: (wx: number, wz: number) => boolean;
  }) => number;
  /** Solid cylinder collision push-out + optional bump damage so enemies are trapped briefly yet can smash free! */
  resolveCollisions: (
    pos: { x: number; z: number },
    actorRadius: number,
    actorY: number,
    opts?: { damageOnBump?: number; impactSpeed?: number },
  ) => { hit: boolean; shatteredCount: number };
  /** Applies skill impact damage inside an area (cracks & shatters constructs cleanly!) */
  applySkillDamage: (opts: {
    x: number;
    z: number;
    radius: number;
    damage: number;
    skillType: PokemonType18;
    dirX?: number;
    dirZ?: number;
  }) => number;
  /** Steps erupt animations, crack shakes, natural expiry, and tumbling shattered shard fade-out */
  tick: (dt: number, getGroundY: (wx: number, wz: number) => number, tempC?: number) => void;
  getActiveCount: () => number;
  getShardCount: () => number;
  clearAll: () => void;
  dispose: () => void;
}

const MAX_LIVE_CONSTRUCTS = 48;
const MAX_SHARD_CHUNKS = 110;

export function createDestructibleSkillConstructManager3D(
  root: THREE.Object3D,
  particles?: PhysicalParticleField3D,
  opts?: {
    onShatter?: (kind: SkillConstructKind3D, intensity: number) => void;
  },
): DestructibleSkillConstructManager3D {
  const container = new THREE.Group();
  container.name = 'destructibleSkillConstructs3D';
  container.userData.noGround = true;
  root.add(container);

  // Pre-build 4 distinct sculpted crystal variants + 4 distinct sculpted stratified rock variants (shared GPU buffers!)
  const iceMainGeos = [
    createSculptedCrystalSpireGeometry({ seed: 1.3, sides: 7, baseRadius: 0.42, leanX: 0.08, leanZ: -0.05 }),
    createSculptedCrystalSpireGeometry({ seed: 4.7, sides: 6, baseRadius: 0.45, leanX: -0.07, leanZ: 0.06 }),
    createSculptedCrystalSpireGeometry({ seed: 8.2, sides: 7, baseRadius: 0.4, leanX: 0.05, leanZ: 0.09 }),
    createSculptedCrystalSpireGeometry({ seed: 12.9, sides: 6, baseRadius: 0.46, leanX: -0.09, leanZ: -0.04 }),
  ];
  const stoneMainGeos = [
    createSculptedCraggyRockGeometry({ seed: 2.1, sides: 8, baseRadius: 0.56 }),
    createSculptedCraggyRockGeometry({ seed: 5.8, sides: 7, baseRadius: 0.58 }),
    createSculptedCraggyRockGeometry({ seed: 9.4, sides: 8, baseRadius: 0.54 }),
    createSculptedCraggyRockGeometry({ seed: 14.3, sides: 7, baseRadius: 0.6 }),
  ];
  // Jagged fractured base rubble / frost chunks + shatter shard geometries
  const iceShardGeo = createSculptedCrystalSpireGeometry({
    seed: 21.4,
    sides: 5,
    baseRadius: 0.36,
    leanX: 0.1,
    leanZ: -0.08,
    palette: [0x4dabf7, 0xa5f3fc, 0xffffff],
  });
  const stoneShardGeo = createSculptedCraggyRockGeometry({
    seed: 33.7,
    sides: 6,
    baseRadius: 0.48,
    palette: [0x50463d, 0x8d7e70, 0xd4c3ae],
  });
  const collarGeo = createSculptedCraggyRockGeometry({
    seed: 41.2,
    sides: 9,
    baseRadius: 0.92,
    palette: [0x4c433b, 0x7a6c5e, 0xb8a895],
  });
  const frostCollarGeo = createSculptedCraggyRockGeometry({
    seed: 47.9,
    sides: 9,
    baseRadius: 0.9,
    palette: [0x74c0fc, 0xc5f6fa, 0xffffff],
  });

  const sharedGeos: THREE.BufferGeometry[] = [
    ...iceMainGeos,
    ...stoneMainGeos,
    iceShardGeo,
    stoneShardGeo,
    collarGeo,
    frostCollarGeo,
  ];

  const constructs: LiveConstruct[] = [];
  const shards: ShatteredShardChunk[] = [];
  let nextId = 1;

  const removeConstructAt = (idx: number) => {
    const c = constructs[idx];
    if (!c) return;
    container.remove(c.group);
    for (const m of c.materials) m.dispose();
    constructs.splice(idx, 1);
  };

  const removeShardAt = (idx: number) => {
    const s = shards[idx];
    if (!s) return;
    container.remove(s.mesh);
    s.mat.dispose();
    shards.splice(idx, 1);
  };

  const shatterConstructAt = (idx: number, pushDirX = 0, pushDirZ = 0) => {
    const c = constructs[idx];
    if (!c) return;
    const isIce = c.kind === 'ice_spire';

    // Spawn 6–8 crisp tumbling 3D fractured shard pieces that bounce & naturally shrink away!
    const shardCount = 7;
    for (let si = 0; si < shardCount; si++) {
      while (shards.length >= MAX_SHARD_CHUNKS) {
        removeShardAt(0);
      }
      const ang = (si / shardCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.55;
      const spd = 2.4 + Math.random() * 4.4;
      const mat = isIce
        ? new THREE.MeshStandardMaterial({
            vertexColors: true,
            flatShading: true,
            roughness: 0.16,
            metalness: 0.08,
            emissive: new THREE.Color(0x1e6091),
            emissiveIntensity: 0.25,
            transparent: true,
            opacity: 0.9,
          })
        : new THREE.MeshLambertMaterial({
            vertexColors: true,
            flatShading: true,
            transparent: true,
            opacity: 1.0,
          });
      const mesh = new THREE.Mesh(isIce ? iceShardGeo : stoneShardGeo, mat);
      const sc = (0.28 + Math.random() * 0.34) * Math.max(0.75, c.radius * 1.1);
      const sx = c.x + Math.cos(ang) * c.radius * 0.45;
      const sy = c.y + 0.25 + Math.random() * c.height * 0.65;
      const sz = c.z + Math.sin(ang) * c.radius * 0.45;
      mesh.position.set(sx, sy, sz);
      mesh.scale.set(sc * (0.8 + Math.random() * 0.4), sc * (0.9 + Math.random() * 0.7), sc * (0.8 + Math.random() * 0.4));
      mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      mesh.userData.noGround = true;
      tagSceneCategory3D(mesh, 'vfx');
      container.add(mesh);
      shards.push({
        mesh,
        mat,
        x: sx,
        y: sy,
        z: sz,
        vx: Math.cos(ang) * spd + pushDirX * 2.8,
        vy: 3.4 + Math.random() * 4.2,
        vz: Math.sin(ang) * spd + pushDirZ * 2.8,
        rx: (Math.random() - 0.5) * 11,
        ry: (Math.random() - 0.5) * 11,
        rz: (Math.random() - 0.5) * 11,
        baseScale: sc,
        age: 0,
        maxLife: 2.4 + Math.random() * 1.4,
        settled: false,
      });
    }

    // Also spray crisp physical micro-particles into the shared PhysicalParticleField3D!
    particles?.spawnBurst({
      x: c.x,
      y: c.y + c.height * 0.45,
      z: c.z,
      kind: isIce ? PARTICLE_KIND.ICE : PARTICLE_KIND.ROCK,
      count: 16,
      speedMin: 2.5,
      speedMax: 7.2,
      upBias: 3.2,
      spread: 1.4,
      dirX: pushDirX,
      dirZ: pushDirZ,
      radiusMin: 0.08,
      radiusMax: 0.19,
      lifeMin: 0.55,
      lifeMax: 1.35,
      palette: isIce ? [0xffffff, 0xa5f3fc, 0x38bdf8, 0x1d4ed8] : [0xd8c3a5, 0x8d7e70, 0x5c524a, 0x3e352f],
    });

    // Notify caller so ice/stone shatter SFX plays for both bump breaks & skill shatters!
    opts?.onShatter?.(c.kind, Math.min(1.4, 0.8 + c.height * 0.16));

    removeConstructAt(idx);
  };

  const buildConstructGroup = (
    kind: SkillConstructKind3D,
    radius: number,
    height: number,
    variantIdx: number,
  ): { group: THREE.Group; materials: THREE.Material[] } => {
    const isIce = kind === 'ice_spire';
    const group = new THREE.Group();
    group.userData.noGround = true;
    const materials: THREE.Material[] = [];

    const mainMat = isIce
      ? new THREE.MeshStandardMaterial({
          vertexColors: true,
          flatShading: true,
          roughness: 0.14,
          metalness: 0.08,
          emissive: new THREE.Color(0x1b6ca8),
          emissiveIntensity: 0.28,
          transparent: true,
          opacity: 0.9,
        })
      : new THREE.MeshLambertMaterial({
          vertexColors: true,
          flatShading: true,
        });
    const coreMat = isIce
      ? new THREE.MeshBasicMaterial({
          color: 0xe6fbff,
          transparent: true,
          opacity: 0.55,
        })
      : new THREE.MeshLambertMaterial({
          vertexColors: true,
          flatShading: true,
        });
    const collarMat = isIce
      ? new THREE.MeshLambertMaterial({
          vertexColors: true,
          flatShading: true,
          transparent: true,
          opacity: 0.92,
        })
      : new THREE.MeshLambertMaterial({
          vertexColors: true,
          flatShading: true,
        });
    materials.push(mainMat, coreMat, collarMat);

    // 1. Primary sculpted asymmetrical spire / rock crag
    const geoPool = isIce ? iceMainGeos : stoneMainGeos;
    const mainMesh = new THREE.Mesh(geoPool[variantIdx % geoPool.length], mainMat);
    const widthScale = radius * (isIce ? 1.48 : 1.32);
    mainMesh.scale.set(widthScale, height, widthScale);
    mainMesh.rotation.y = variantIdx * 1.9 + Math.random() * 0.8;
    mainMesh.rotation.z = (Math.random() - 0.5) * 0.16;
    mainMesh.rotation.x = (Math.random() - 0.5) * 0.16;
    group.add(mainMesh);

    // 2. Inner luminous ice core (gives genuine translucent depth to ice spires!)
    if (isIce) {
      const innerCore = new THREE.Mesh(geoPool[(variantIdx + 2) % geoPool.length], coreMat);
      innerCore.scale.set(widthScale * 0.48, height * 0.78, widthScale * 0.48);
      innerCore.rotation.y = mainMesh.rotation.y + 0.55;
      innerCore.position.y = 0.08;
      group.add(innerCore);
    }

    // 3. 3–4 angled flanking satellite crystal shards / sheared rock splinters!
    const satCount = isIce ? 4 : 3;
    for (let si = 0; si < satCount; si++) {
      const ang = (si / satCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.55;
      const satGeo = geoPool[(variantIdx + si + 1) % geoPool.length];
      const satMesh = new THREE.Mesh(satGeo, mainMat);
      const satW = widthScale * (0.44 + Math.random() * 0.24);
      const satH = height * (0.38 + Math.random() * 0.34);
      const offsetR = radius * (0.34 + Math.random() * 0.22);
      satMesh.scale.set(satW, satH, satW);
      satMesh.position.set(Math.cos(ang) * offsetR, -0.06, Math.sin(ang) * offsetR);
      // Tilt satellite shards organically outward from the core!
      const tilt = 0.26 + Math.random() * 0.32;
      satMesh.rotation.set(Math.sin(ang) * tilt, ang + Math.random() * 0.6, -Math.cos(ang) * tilt);
      group.add(satMesh);
    }

    // 4. Ground-hugging frost collar / upturned rubble stone skirt so it erupts naturally out of soil!
    const baseSkirt = new THREE.Mesh(isIce ? frostCollarGeo : collarGeo, collarMat);
    baseSkirt.scale.set(radius * 1.15, Math.min(0.46, height * 0.18), radius * 1.15);
    baseSkirt.position.y = -0.05;
    baseSkirt.rotation.y = Math.random() * Math.PI * 2;
    group.add(baseSkirt);

    tagSceneCategory3D(group, 'vfx');
    return { group, materials };
  };

  const spawnForSkill: DestructibleSkillConstructManager3D['spawnForSkill'] = (opts) => {
    const spec = resolveSkillConstructSpec3D({
      skillId: opts.skillId,
      skillType: opts.skillType,
      rawPower: opts.rawPower,
    });
    if (!spec) return 0;

    const scale = Math.max(0.65, Math.min(1.65, opts.scaleBoost ?? 1.0));
    const countMult = Math.max(0.2, Math.min(6.0, opts.entityCountMult ?? 1.0));
    const densityMult = Math.max(0.25, Math.min(4.0, opts.entityDensityMult ?? 1.0));
    const sizeMult = Math.max(0.3, Math.min(3.8, opts.entitySizeMult ?? 1.0));
    const targetCount = Math.max(1, Math.min(16, Math.round(spec.count * countMult)));
    const spreadScale = 1 / Math.sqrt(densityMult);

    const dx = opts.targetX - opts.fromX;
    const dz = opts.targetZ - opts.fromZ;
    const dLen = Math.hypot(dx, dz);
    const dirX = dLen > 0.05 ? dx / dLen : 0;
    const dirZ = dLen > 0.05 ? dz / dLen : -1;
    const perpX = -dirZ;
    const perpZ = dirX;
    const baseAng = Math.atan2(dz, dx);

    let spawned = 0;
    for (let i = 0; i < targetCount; i++) {
      let px = opts.targetX;
      let pz = opts.targetZ;
      if (spec.formation === 'trap_ring') {
        // Organic partial ring surrounding target so enemies get corralled cleanly!
        const ang = baseAng + (i / targetCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.28;
        const r = spec.ringRadius * (0.86 + Math.random() * 0.26) * Math.min(1.35, scale) * spreadScale;
        px = opts.targetX + Math.cos(ang) * r;
        pz = opts.targetZ + Math.sin(ang) * r;
      } else if (spec.formation === 'line_erupt') {
        const along = (i - (targetCount - 1) * 0.5) * 1.65 * Math.min(1.3, scale) * spreadScale;
        const side = (i % 2 === 0 ? 1 : -1) * (0.85 + Math.random() * 0.65) * spreadScale;
        px = opts.targetX + dirX * along + perpX * side;
        pz = opts.targetZ + dirZ * along + perpZ * side;
      } else {
        const ang = (i / targetCount) * Math.PI * 2 + Math.random() * 0.6;
        const r = (1.45 + Math.random() * 1.1) * spreadScale;
        px = opts.targetX + Math.cos(ang) * r;
        pz = opts.targetZ + Math.sin(ang) * r;
      }

      if (opts.isBlocked?.(px, pz)) continue;

      // Avoid stacking two constructs directly on top of the exact same coordinates
      const minGapFactor = Math.max(0.42, 0.85 / Math.sqrt(densityMult));
      let overlapsExisting = false;
      for (let ei = 0; ei < constructs.length; ei++) {
        const ex = constructs[ei];
        if (Math.hypot(ex.x - px, ex.z - pz) < (ex.radius + spec.radius * sizeMult) * minGapFactor) {
          overlapsExisting = true;
          break;
        }
      }
      if (overlapsExisting) continue;

      while (constructs.length >= MAX_LIVE_CONSTRUCTS) {
        removeConstructAt(0);
      }

      const py = opts.getGroundY(px, pz);
      const cRad = spec.radius * (0.88 + Math.random() * 0.22) * Math.min(1.35, 0.72 + scale * 0.3) * sizeMult;
      const cHeight = spec.height * (0.84 + Math.random() * 0.34) * Math.min(1.45, 0.7 + scale * 0.34) * sizeMult;
      const { group, materials } = buildConstructGroup(spec.kind, cRad, cHeight, nextId + i);
      group.position.set(px, py - cHeight * 0.9, pz);
      group.scale.set(0.65, 0.15, 0.65);
      container.add(group);

      constructs.push({
        id: nextId++,
        kind: spec.kind,
        x: px,
        y: py,
        z: pz,
        radius: cRad,
        height: cHeight,
        hp: spec.hp,
        maxHp: spec.hp,
        age: 0,
        maxLife: spec.maxLife + Math.random() * 3.0,
        bumpCd: 0,
        hitShake: 0,
        eruptProgress: 0,
        group,
        materials,
      });
      spawned++;
    }
    return spawned;
  };

  const resolveCollisions: DestructibleSkillConstructManager3D['resolveCollisions'] = (
    pos,
    actorRadius,
    actorY,
    opts,
  ) => {
    let hit = false;
    let shatteredCount = 0;
    const bumpDmgBase = opts?.damageOnBump ?? 0;
    const impactSpeed = opts?.impactSpeed ?? 0;

    for (let i = constructs.length - 1; i >= 0; i--) {
      const c = constructs[i];
      if (actorY > c.y + c.height + 0.65 || actorY + 1.8 < c.y - 0.5) continue;
      const dx = pos.x - c.x;
      const dz = pos.z - c.z;
      const dist = Math.hypot(dx, dz);
      const minDist = c.radius + actorRadius;
      if (dist >= minDist) continue;

      hit = true;
      const nx = dist > 1e-4 ? dx / dist : 1;
      const nz = dist > 1e-4 ? dz / dist : 0;
      pos.x = c.x + nx * minDist;
      pos.z = c.z + nz * minDist;

      // Apply low-hardness collision wear so enemies & knocked-back actors can crack/shatter barriers cleanly!
      if ((bumpDmgBase > 0 || impactSpeed > 3.5) && c.bumpCd <= 0) {
        const speedBonus = impactSpeed > 3.5 ? (impactSpeed - 2.5) * 7.5 : 0;
        const dmg = bumpDmgBase + speedBonus;
        c.hp -= dmg;
        c.bumpCd = 0.24;
        c.hitShake = 1.0;
        if (c.hp <= 0) {
          shatterConstructAt(i, -nx, -nz);
          shatteredCount++;
        } else {
          // Shed tiny warning chips on bump
          particles?.spawnBurst({
            x: c.x + nx * c.radius * 0.7,
            y: c.y + Math.min(c.height * 0.6, 0.9),
            z: c.z + nz * c.radius * 0.7,
            kind: c.kind === 'ice_spire' ? PARTICLE_KIND.ICE : PARTICLE_KIND.ROCK,
            count: 4,
            speedMin: 1.5,
            speedMax: 3.8,
            upBias: 1.6,
            radiusMin: 0.06,
            radiusMax: 0.11,
            lifeMin: 0.28,
            lifeMax: 0.55,
            palette: c.kind === 'ice_spire' ? [0xffffff, 0xa5f3fc] : [0xc8b9a6, 0x7a6c5e],
          });
        }
      }
    }

    return { hit, shatteredCount };
  };

  const applySkillDamage: DestructibleSkillConstructManager3D['applySkillDamage'] = (opts) => {
    let shattered = 0;
    const rad = Math.max(0.8, opts.radius);
    for (let i = constructs.length - 1; i >= 0; i--) {
      const c = constructs[i];
      // Grace window (0.14s) so a skill doesn't immediately shatter the very spires it just erupted on the same frame!
      if (c.age < 0.14) continue;
      const dist = Math.hypot(c.x - opts.x, c.z - opts.z);
      if (dist > rad + c.radius) continue;

      let typeMult = 1.0;
      if (c.kind === 'ice_spire') {
        if (opts.skillType === 'fire') typeMult = 2.4;
        else if (opts.skillType === 'fighting' || opts.skillType === 'steel' || opts.skillType === 'rock') typeMult = 1.9;
      } else {
        if (opts.skillType === 'fighting' || opts.skillType === 'ground' || opts.skillType === 'steel' || opts.skillType === 'water') {
          typeMult = 1.85;
        }
      }
      c.hp -= Math.max(22, opts.damage) * typeMult;
      c.hitShake = 1.0;
      if (c.hp <= 0) {
        const dx = c.x - opts.x;
        const dz = c.z - opts.z;
        const d = Math.hypot(dx, dz) || 1;
        shatterConstructAt(i, opts.dirX ?? dx / d, opts.dirZ ?? dz / d);
        shattered++;
      }
    }
    return shattered;
  };

  const tick: DestructibleSkillConstructManager3D['tick'] = (dt, getGroundY, tempC = 22) => {
    const safeDt = Math.max(0, Math.min(0.06, dt));

    // 1. Step live constructs (erupt rise, crack vibration, warm-weather melt / natural crumble)
    for (let i = constructs.length - 1; i >= 0; i--) {
      const c = constructs[i];
      const meltMult = c.kind === 'ice_spire' && tempC > 24 ? 1 + (tempC - 24) * 0.06 : 1.0;
      c.age += safeDt * meltMult;
      if (c.bumpCd > 0) c.bumpCd = Math.max(0, c.bumpCd - safeDt);
      if (c.hitShake > 0) c.hitShake = Math.max(0, c.hitShake - safeDt * 5.2);

      // Fast punchy 0.22s ground eruption animation
      c.eruptProgress = Math.min(1, c.eruptProgress + safeDt / 0.22);
      const easeOut = 1 - Math.pow(1 - c.eruptProgress, 3);
      const baseGroundY = getGroundY(c.x, c.z);
      c.y = baseGroundY;

      const fadeRemain = c.maxLife - c.age;
      const expireScale = fadeRemain < 1.4 ? Math.max(0.04, fadeRemain / 1.4) : 1.0;
      const dmgRatio = Math.max(0.25, c.hp / Math.max(1, c.maxHp));
      const shakeAmt = c.hitShake * 0.14;
      const sx = c.hitShake > 0 ? Math.sin(c.age * 78 + c.id) * shakeAmt : 0;
      const sz = c.hitShake > 0 ? Math.cos(c.age * 66 + c.id * 2) * shakeAmt : 0;

      c.group.position.set(c.x + sx, baseGroundY - (1 - easeOut) * c.height * 0.88, c.z + sz);
      c.group.scale.set(
        (0.65 + 0.35 * easeOut) * expireScale,
        (0.2 + 0.8 * easeOut) * expireScale * (0.82 + 0.18 * dmgRatio),
        (0.65 + 0.35 * easeOut) * expireScale,
      );

      if (c.age >= c.maxLife) {
        // Crumble naturally into a tiny fading puff when lifetime ends
        removeConstructAt(i);
      }
    }

    // 2. Step shattered tumbling 3D shard chunks -> bounce, settle, and fade away cleanly!
    for (let si = shards.length - 1; si >= 0; si--) {
      const s = shards[si];
      s.age += safeDt;
      if (s.age >= s.maxLife) {
        removeShardAt(si);
        continue;
      }
      if (!s.settled) {
        s.vy -= 21.5 * safeDt;
        s.x += s.vx * safeDt;
        s.y += s.vy * safeDt;
        s.z += s.vz * safeDt;
        s.vx *= Math.exp(-1.4 * safeDt);
        s.vz *= Math.exp(-1.4 * safeDt);
        s.mesh.rotation.x += s.rx * safeDt;
        s.mesh.rotation.y += s.ry * safeDt;
        s.mesh.rotation.z += s.rz * safeDt;

        const gy = getGroundY(s.x, s.z);
        if (s.y <= gy + 0.06) {
          s.y = gy + 0.06;
          if (Math.abs(s.vy) > 1.8) {
            s.vy = -s.vy * 0.38;
            s.vx *= 0.65;
            s.vz *= 0.65;
            s.rx *= 0.6;
            s.ry *= 0.6;
            s.rz *= 0.6;
          } else {
            s.vy = 0;
            s.vx = 0;
            s.vz = 0;
            s.settled = true;
          }
        }
        s.mesh.position.set(s.x, s.y, s.z);
      }

      // Smoothly shrink & fade away over the final 45% of shard lifetime
      const t = s.age / s.maxLife;
      if (t > 0.55) {
        const fade = Math.max(0.02, 1 - (t - 0.55) / 0.45);
        s.mesh.scale.setScalar(s.baseScale * fade);
        if ('opacity' in s.mat) {
          (s.mat as THREE.MeshLambertMaterial).opacity = fade * 0.92;
        }
      }
    }
  };

  const clearAll = () => {
    while (constructs.length > 0) removeConstructAt(constructs.length - 1);
    while (shards.length > 0) removeShardAt(shards.length - 1);
  };

  const dispose = () => {
    clearAll();
    root.remove(container);
    for (const g of sharedGeos) g.dispose();
  };

  return {
    spawnForSkill,
    resolveCollisions,
    applySkillDamage,
    tick,
    getActiveCount: () => constructs.length,
    getShardCount: () => shards.length,
    clearAll,
    dispose,
  };
}
