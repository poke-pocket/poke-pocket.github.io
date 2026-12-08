import * as THREE from 'three';
import type { PokemonType18 } from '../data/survivorsTactics';
import type { SplatVfxDensityId } from '../types/pet';
import { tagSceneCategory3D } from './pixelStylePipeline3D';

/**
 * Unified World Physical Particle & Elemental Emergence Engine:
 *
 * - Up to 7,000 real physical particles stored in zero-GC Struct-of-Arrays (`Float32Array`/`Uint8Array`)
 *   and rendered in ONE GPU draw call (`InstancedBufferGeometry` + GLSL3 Ink-Style spherical/faceted shader).
 * - Every particle is real world matter: excavated earth, shattered boulder stones, stripped tree-canopy
 *   Gaussian-splat leaves, wood splinters, buoyant flames, gravity-arcing water droplets that roll into
 *   craters, crystalline ice shards, conductive electric sparks, telekinetic motes & rising steam.
 * - Pokémon skills act as real physical operators:
 *     * Vortex fields (Flying/Wind) physically suck up settled leaves, rocks, AND fire -> emergent Fire Tornado!
 *     * Fire + Water particles collide in spatial hash -> Flash Steam Vaporization!
 *     * Ice + Water -> Flash Freeze into ice shards!
 *     * Psychic / Rock / Ground -> lift & hurl actual settled rocks/earth chunks from the ground!
 *     * Electric -> chains across nearby water droplets & wet ground!
 * - High-velocity player combat particles perform real spatial-hash hit detection against enemies.
 */

export const MAX_PHYSICAL_PARTICLES = 7000;

export const PARTICLE_KIND = {
  EARTH: 0,
  ROCK: 1,
  LEAF: 2,
  WOOD: 3,
  FIRE: 4,
  WATER: 5,
  ICE: 6,
  ELECTRIC: 7,
  PSYCHIC: 8,
  STEAM: 9,
  POISON: 10,
  ENERGY: 11,
} as const;

export type PhysicalParticleKind = (typeof PARTICLE_KIND)[keyof typeof PARTICLE_KIND];

export type ParticleForceFieldKind =
  | 'vortex'
  | 'gale_push'
  | 'telekinesis'
  | 'radial_blast'
  | 'shock_chain'
  | 'freeze_wave';

export interface ActiveForceField {
  id: number;
  kind: ParticleForceFieldKind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  radius: number;
  /** Optional 3D vertical reach (meters above/below field `y`) so cliff-bottom blasts don't hit clifftops */
  verticalReach?: number;
  strength: number;
  age: number;
  maxLife: number;
  ownerFollowerId?: string;
  damageScale: number;
  /** Emergent elemental infusion counter: e.g. vortex absorbing fire -> Fire Tornado! */
  absorbedFire: number;
  absorbedIceWater: number;
  absorbedDebris: number;
  emergentTag?: 'fire_tornado' | 'frost_cyclone' | 'debris_storm';
  launched?: boolean;
  /** Optional explicit unit direction for anchored directional fields (e.g. Hurricane corridor) */
  dirX?: number;
  dirZ?: number;
  /** If true, field stays anchored at its cast zone (e.g. Fire Spin, Whirlpool, Sand Tomb, Hurricane corridor) */
  anchored?: boolean;
  /** Optional continuous particle emission for sustained 3.6s-5.5s domain skills */
  emitKind?: PhysicalParticleKind;
  emitPalette?: number[];
  emitAcc?: number;
}

export interface ParticleEnemyTarget {
  id: number;
  x: number;
  y: number;
  z: number;
  radius: number;
}

export interface ParticleEnemyHit {
  enemyId: number;
  damage: number;
  kind: PhysicalParticleKind;
  vx: number;
  vz: number;
  ownerFollowerId?: string;
  emergentReaction?: 'fire_tornado' | 'steam_burst' | 'frost_shatter' | 'wet_shock';
}

export interface EmergentReactionEvent {
  kind: 'fire_tornado' | 'steam_burst' | 'flash_freeze' | 'wet_shock';
  x: number;
  y: number;
  z: number;
  power: number;
}

export interface ParticleActorImpulse {
  enemyId: number;
  dx: number;
  dz: number;
  kind: 'vortex' | 'gale_push';
}

export interface PhysicalParticleField3D {
  mesh: THREE.Mesh;
  /** Spawn a burst of real physical particles */
  spawnBurst: (opts: {
    x: number;
    y: number;
    z: number;
    kind: PhysicalParticleKind;
    count: number;
    speedMin?: number;
    speedMax?: number;
    upBias?: number;
    spread?: number;
    dirX?: number;
    dirY?: number;
    dirZ?: number;
    radiusMin?: number;
    radiusMax?: number;
    lifeMin?: number;
    lifeMax?: number;
    colorHex?: number;
    palette?: readonly number[];
    canDamageEnemy?: boolean;
    damageVal?: number;
    ownerFollowerId?: string;
  }) => number;
  /** Explode a felled tree's actual Gaussian-splat foliage & wood bark into real world particles! */
  spawnTreeCanopyShatter: (opts: {
    x: number;
    y: number;
    z: number;
    width: number;
    height: number;
    paletteKind?: 'emerald' | 'pine' | 'autumn' | 'sakura';
    burning?: boolean;
    impulseX?: number;
    impulseZ?: number;
  }) => number;
  /** Shatter a voxel boulder into heavy bouncing stone debris that stays manipulable on the ground! */
  spawnBoulderShatter: (opts: {
    x: number;
    y: number;
    z: number;
    scale: number;
    biome?: string;
    shatteredByIce?: boolean;
    impulseX?: number;
    impulseZ?: number;
  }) => number;
  /** Eject real ground soil/sand/basalt/snow clods from a freshly carved terrain crater! */
  spawnCraterEjecta: (opts: {
    x: number;
    y: number;
    z: number;
    radius: number;
    depth: number;
    biome?: string;
    snowCover?: number;
    canDamageEnemy?: boolean;
    damageVal?: number;
    ownerFollowerId?: string;
  }) => number;
  /** High-level Pokémon skill particle operator: launches real physical streams, vortices, directional gales, rock-lifts, freeze beams & shock chains! */
  castSkillParticleOperator: (opts: {
    skillId?: string;
    skillType: PokemonType18;
    fromX: number;
    fromY: number;
    fromZ: number;
    toX: number;
    toY: number;
    toZ: number;
    power: number;
    areaMult?: number;
    ownerFollowerId?: string;
    isWetAtTarget?: boolean;
    biome?: string;
    snowCover?: number;
  }) => { spawned: number; fieldKind?: ParticleForceFieldKind; grabbedDebris: number };
  /** Add a custom force field directly */
  addForceField: (field: Omit<ActiveForceField, 'id' | 'age' | 'absorbedFire' | 'absorbedIceWater' | 'absorbedDebris'>) => ActiveForceField;
  /** Apply an immediate physical shockwave / knockback / vortex impulse to all nearby live & settled orbs/particles */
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
  /** Override max active particle/orb cap (pass `null` to restore density default) */
  setMaxParticles: (limit: number | null) => void;
  getMaxParticles: () => number;
  getCurrentDecayRate: () => number;
  /** Step physics, terrain bouncing, force fields, elemental reactions & spatial-hash enemy hits */
  tick: (params: {
    dt: number;
    density: SplatVfxDensityId;
    windX: number;
    windZ: number;
    getHeight: (wx: number, wz: number) => number;
    enemies?: readonly ParticleEnemyTarget[];
    lightGain?: number;
  }) => {
    hits: ParticleEnemyHit[];
    reactions: EmergentReactionEvent[];
    actorImpulses: ParticleActorImpulse[];
  };
  getActiveCount: () => number;
  getSettledDebrisCount: () => number;
  getActiveFieldCount: () => number;
  clearAll: () => void;
  dispose: () => void;
}

const BUDGET_BY_DENSITY: Record<SplatVfxDensityId, number> = {
  off: 1600, // Keep core skill physics alive even when Ink-Style decorative splats are toggled off
  low: 2800,
  medium: 4800,
  high: MAX_PHYSICAL_PARTICLES,
};

const PHYSICAL_PARTICLE_VERT_GLSL3 = /* glsl */ `
precision highp float;

in vec3 aCenter;
in vec3 aColor;
in vec4 aSpec; // x = radius, y = emissive (0..1), z = shape (0=clod/drop/energy, 1=shard/rock, 2=leaf/spark, 3=volumetric smoke/mist, 4=licking flame), w = spin
in vec3 aVel;  // world-space velocity for high-speed motion-blur streaks

uniform float uLightGain;
uniform float uTime;

out vec2 vQuad;
out vec3 vColor;
out float vEmissive;
out float vShape;
out float vStreak;
out float vSeed;

void main() {
  float rad = aSpec.x;
  if (rad <= 0.0005) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }

  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up    = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);

  vec2 velV = (viewMatrix * vec4(aVel, 0.0)).xy;
  float velLen = length(velV);

  vec3 worldPos;
  if (velLen > 2.2) {
    // Crisp chunky high-speed motion-streak aligned along screen-space flight axis
    // (capped at 1.88x so fast particles never flatten into long outlined sticker bars!)
    vec2 dirV = velV / velLen;
    vec2 perpV = vec2(-dirV.y, dirV.x);
    float stretch = min(1.88, 1.0 + (velLen - 2.2) * 0.11);
    float streakT = clamp((stretch - 1.0) / 0.88, 0.0, 1.0);
    float pinch = mix(1.0, 0.78, streakT);
    vec2 oriented = dirV * (position.x * rad * stretch * 2.0) + perpV * (position.y * rad * pinch * 2.0);
    worldPos = aCenter + right * oriented.x + up * oriented.y;
    vStreak = streakT;
  } else if (aSpec.z > 3.5) {
    // Buoyant flames stay upright and lick vertically skyward (never spin upside-down!)
    float sx = rad * 1.04;
    float sy = rad * 1.42;
    worldPos = aCenter + right * (position.x * sx * 2.0) + up * (position.y * sy * 2.0);
    vStreak = 0.0;
  } else if (aSpec.z > 2.5) {
    // Volumetric smoke / dust / cold frost mist billows gently upright with subtle tilt
    float tilt = sin(aSpec.w * 0.35) * 0.22;
    float c = cos(tilt);
    float s = sin(tilt);
    vec2 rotP = vec2(position.x * c - position.y * s, position.x * s + position.y * c);
    float sx = rad * 1.32;
    float sy = rad * 1.20;
    worldPos = aCenter + right * (rotP.x * sx * 2.0) + up * (rotP.y * sy * 2.0);
    vStreak = 0.0;
  } else {
    float c = cos(aSpec.w);
    float s = sin(aSpec.w);
    vec2 rotP = vec2(position.x * c - position.y * s, position.x * s + position.y * c);

    // Taper leaf & ice shard aspect slightly for tactile silhouettes
    float sx = aSpec.z > 1.5 ? rad * 1.24 : rad;
    float sy = aSpec.z > 1.5 ? rad * 0.70 : (aSpec.z > 0.5 ? rad * 1.15 : rad);

    worldPos = aCenter + right * (rotP.x * sx * 2.0) + up * (rotP.y * sy * 2.0);
    vStreak = 0.0;
  }

  vQuad = position.xy * 2.0;
  vColor = aColor;
  vEmissive = aSpec.y;
  vShape = aSpec.z;
  vSeed = fract(aSpec.w * 0.15915 + dot(floor(aCenter.xz * 2.0), vec2(0.137, 0.293)));

  gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
}
`;

const PHYSICAL_PARTICLE_FRAG_GLSL3 = /* glsl */ `
precision highp float;

uniform float uLightGain;
uniform float uTime;

in vec2 vQuad;
in vec3 vColor;
in float vEmissive;
in float vShape;
in float vStreak;
in float vSeed;

out vec4 fragColor;

float pHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float pNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(pHash(i), pHash(i + vec2(1.0, 0.0)), u.x),
    mix(pHash(i + vec2(0.0, 1.0)), pHash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float pFbm(vec2 p) {
  return 0.62 * pNoise(p) + 0.38 * pNoise(p * 2.13 + vec2(9.7, -5.3));
}

float pBayer4(vec2 pos) {
  ivec2 p = ivec2(floor(pos)) & 3;
  int x = p.x ^ p.y;
  int m = ((x & 1) << 3) | ((p.y & 1) << 2) | (((x >> 1) & 1) << 1) | ((p.y >> 1) & 1);
  return float(m) * 0.0625;
}

void main() {
  vec2 q = vQuad;
  float r2 = dot(q, q);
  float dither = pBayer4(gl_FragCoord.xy * 0.5);

  // SHAPE 4: Volumetric upward-licking FBM Flame Tongue (morphs into Bayer-dithered charcoal smoke as it cools!)
  if (vShape > 3.5) {
    if (vEmissive < 0.26) {
      // Cooled charcoal fire-smoke wisp (soft pixel-dithered cloud, NEVER an opaque dark marble!)
      float smN = pFbm(q * 1.65 + vec2(vSeed * 6.3, -uTime * 1.4));
      float smDens = smoothstep(0.98, 0.24, length(q) + (smN - 0.5) * 0.56);
      if (smDens < dither * 0.88 + 0.12) discard;
      float sunTop = clamp(0.45 + q.y * 0.36 - q.x * 0.22 + (smN - 0.5) * 0.35, 0.0, 1.0);
      vec3 smokeLit = vColor * mix(0.48, 1.18, sunTop) * uLightGain;
      fragColor = vec4(smokeLit, 1.0);
      return;
    }
    if (vStreak > 0.12) {
      // Fast-flying ballistic ember/flame streak
      float tailTaper = mix(1.6, 0.8, smoothstep(-0.85, 0.75, q.x));
      float streakD = exp(-(q.x * q.x * 1.35 + q.y * q.y * 2.2 * tailTaper));
      if (streakD < dither * 0.42 + 0.18) discard;
      vec3 hotCol = mix(vColor * 1.15, vec3(1.0, 0.98, 0.86), smoothstep(0.45, 0.92, streakD + q.x * 0.25));
      fragColor = vec4(hotCol, 1.0);
      return;
    }
    float sway = sin(q.y * 4.5 - uTime * 10.5 + vSeed * 12.0) * 0.18 * smoothstep(-0.5, 0.85, q.y);
    float fN = pFbm(vec2((q.x + sway) * 2.1 + vSeed * 5.7, q.y * 1.8 - uTime * 5.2));
    vec2 fq = vec2((q.x + sway) * mix(0.95, 1.75, smoothstep(-0.35, 0.88, q.y)), q.y * 0.92);
    float fMask = smoothstep(0.96, 0.16, length(fq) + (fN - 0.5) * 0.48);
    if (fMask < dither * 0.62 + 0.16) discard;
    float coreHeat = smoothstep(0.68, 0.08, length(fq + vec2(0.0, 0.22)) + (fN - 0.5) * 0.18);
    vec3 rimCol = vColor * vec3(0.86, 0.30, 0.12);
    vec3 flameCol = mix(rimCol, vColor * 1.24, smoothstep(0.18, 0.62, fMask));
    flameCol = mix(flameCol, vec3(1.0, 0.97, 0.84), coreHeat * vEmissive * 0.92);
    fragColor = vec4(flameCol, 1.0);
    return;
  }

  // SHAPE 3: Volumetric FBM Billowing Smoke / Shockwave Dust / Cold Frost Mist (Bayer-dithered feathery cloud!)
  if (vShape > 2.5) {
    float cN = pFbm(q * 1.55 + vec2(vSeed * 7.1, -uTime * 0.95));
    float cDist = length(q) + (cN - 0.5) * 0.58;
    float dens = smoothstep(0.98, 0.22, cDist);
    // Crisp 2px Bayer ordered dithering eliminates hard circular marble boundaries while keeping zero alpha-sort issues!
    if (dens < dither * 0.90 + 0.08) discard;
    float sunSide = clamp(0.48 + q.y * 0.38 - q.x * 0.24 + (cN - 0.5) * 0.36, 0.0, 1.0);
    vec3 shadowCol = vColor * vec3(0.54, 0.58, 0.68);
    vec3 brightCol = vColor * 1.20 + vec3(0.05);
    vec3 cloudCol = mix(shadowCol, brightCol, smoothstep(0.18, 0.86, sunSide));
    vec3 lit = mix(cloudCol * uLightGain, cloudCol * 1.12, vEmissive);
    fragColor = vec4(lit, 1.0);
    return;
  }

  // SHAPE 1: Asymmetric Jagged Chiseled Rock / Ice / Wood Shrapnel with 3-plane facet lighting & sun glint
  if (vShape > 0.5 && vShape < 1.5) {
    float ang = atan(q.y, q.x);
    float jagR = 0.74 + 0.19 * sin(ang * 3.0 + vSeed * 18.0) + 0.13 * cos(ang * 5.0 - vSeed * 11.0);
    float dRad = length(q);
    if (dRad > jagR) discard;
    float facetTop = step(0.05, q.y - q.x * 0.45);
    float facetRight = step(0.10, q.x + q.y * 0.3);
    float planeShade = mix(mix(0.46, 0.84, facetRight), 1.18, facetTop);
    float bevelEdge = smoothstep(jagR * 0.72, jagR, dRad) * 0.22;
    float sunGlint = smoothstep(0.38, 0.86, q.y * 0.68 - q.x * 0.54) * (0.18 + vEmissive * 0.52);
    vec3 lit = vColor * mix((planeShade - bevelEdge) * uLightGain, 1.32, vEmissive) + vec3(sunGlint);
    fragColor = vec4(lit, 1.0);
    return;
  }

  // SHAPE 2: Jagged High-Voltage Electric Spark Filament OR Botanical Leaf with Center Midrib Vein
  if (vShape > 1.5 && vShape < 2.5) {
    if (vEmissive > 0.5) {
      // Razor-sharp jagged electric spark filament
      float zig = sin(q.x * 9.5 + vSeed * 19.0 + uTime * 28.0) * 0.16;
      float ribbon = abs(q.y + zig);
      float env = max(0.0, 1.0 - abs(q.x) * 0.92);
      if (ribbon > 0.36 * env || abs(q.x) > 0.96) discard;
      float core = smoothstep(0.32 * env, 0.04, ribbon);
      vec3 col = mix(vColor * 1.18, vec3(1.0, 1.0, 0.95), core * 0.85);
      fragColor = vec4(col, 1.0);
      return;
    }
    // Tapered botanical leaf with central midrib vein
    float lx = abs(q.x);
    float leafW = (1.0 - lx * lx) * 0.78;
    float curve = q.y + 0.16 * (q.x * q.x - 0.35);
    if (lx > 0.96 || abs(curve) > leafW) discard;
    float vein = smoothstep(0.14, 0.02, abs(curve)) * 0.18;
    float leafShade = clamp(0.62 + curve * 0.38 - q.x * 0.18, 0.38, 1.24);
    fragColor = vec4((vColor * leafShade + vec3(vein * 0.45)) * uLightGain, 1.0);
    return;
  }

  // SHAPE 0: Glossy Water Droplet / Bumpy Earth Clod / Ballistic Energy Spark
  float tailTaper = vStreak > 0.05 ? mix(1.55, 0.82, smoothstep(-0.85, 0.75, q.x)) : 1.0;
  float clodPerturb = (vEmissive < 0.05 && vStreak < 0.05) ? (pNoise(q * 2.8 + vSeed * 9.0) - 0.5) * 0.34 : 0.0;
  float g = exp(-(q.x * q.x * (1.85 - vStreak * 0.45) + q.y * q.y * 1.85 * tailTaper)) + clodPerturb * 0.45;
  if (g < 0.28) discard;

  float nz = sqrt(max(0.0, 1.0 - min(1.0, r2)));
  float dome = clamp(0.50 + q.y * 0.36 - q.x * 0.18 + nz * 0.22, 0.28, 1.28);
  float streakHead = vStreak * smoothstep(-0.15, 0.82, q.x) * 0.36;
  vec3 lit = vColor * mix(dome * uLightGain, 1.12 + g * 0.44 + streakHead, vEmissive);
  // Crisp wet crescent specular & caustic lower-rim bounce on airborne water droplets
  if (vEmissive > 0.08 && vEmissive < 0.32) {
    float wetSpec = smoothstep(0.26, 0.04, length(q - vec2(-0.28, 0.34)));
    float causticRim = smoothstep(0.32, 0.88, r2) * smoothstep(-0.1, -0.7, q.y) * 0.28;
    lit += vec3(0.48, 0.56, 0.65) * wetSpec * uLightGain + vec3(0.25, 0.55, 0.75) * causticRim;
  }
  if (vEmissive > 0.52 && r2 < 0.32) {
    lit = mix(lit, vec3(1.0, 0.98, 0.90), (0.32 - r2) * (1.45 + vStreak * 0.6) * vEmissive);
  }
  fragColor = vec4(lit, 1.0);
}
`;

const BIOME_EARTH_PALETTES: Record<string, readonly number[]> = {
  verdant_forest: [0x6e4e34, 0x563c27, 0x7f5d3c, 0x456b34, 0x8a6a47],
  rocky_desert: [0xc69f5c, 0xa87d44, 0xd8b574, 0x8a6437, 0x9b7952],
  sky_glacier: [0xa6c8e4, 0x7b9fc2, 0xd4eaf8, 0x67798e, 0x8eb4d6],
  cinnabar_isle: [0x3d333c, 0x54454f, 0x2a232b, 0x7c4a38, 0xe85a24],
  storm_coast: [0xb49f6e, 0x6f7378, 0x8a7d58, 0x546874, 0xcab886],
};

const TREE_CANOPY_PALETTES: Record<'emerald' | 'pine' | 'autumn' | 'sakura', readonly number[]> = {
  emerald: [0x2d7849, 0x49a64c, 0x82cf55, 0xd4f279, 0x5c3928],
  pine: [0x1d4746, 0x296b59, 0x3e9168, 0x6bbd7a, 0x543426],
  autumn: [0xa64e21, 0xde842a, 0xf7be45, 0xfff3b8, 0x593424],
  sakura: [0xb05486, 0xe37fb0, 0xffb3d4, 0xfff0f6, 0x5e3d3a],
};

const TYPE_DEFAULT_PALETTES: Partial<Record<PokemonType18, readonly number[]>> = {
  fire: [0xff4d1a, 0xff8a1f, 0xffd046, 0xfff0a6],
  water: [0x2f88e8, 0x54b4ff, 0x96dcff, 0xd8f4ff],
  ice: [0x78d9ff, 0xaeeeff, 0xdff8ff, 0x58a8e8],
  electric: [0xffe438, 0xfff694, 0x72e6ff, 0xffb824],
  grass: [0x3ea842, 0x78cf4e, 0xbef068, 0x2a7a3a],
  rock: [0x8b7e72, 0xa89989, 0x6c6158, 0xc4b5a2],
  ground: [0xa87844, 0x825a32, 0xc99c5e, 0x68482a],
  flying: [0xcbe8ff, 0xeef8ff, 0x8ec4e8, 0x78cf58],
  psychic: [0xd95cff, 0xff7ae0, 0x9b66ff, 0xffe0ff],
  poison: [0xa344d8, 0xc864ff, 0x6c2898, 0x76e058],
  dragon: [0x5868ff, 0x8e5cff, 0xff6b52, 0x68d4ff],
  dark: [0x4c3a5c, 0x7c4c9e, 0x2a2034, 0xc84878],
  ghost: [0x7e54c8, 0xb288ff, 0x4c3480, 0x68f0d8],
  steel: [0xa8b8c8, 0xd4e2f0, 0x768496, 0xfff4d0],
  fighting: [0xe86438, 0xff9b42, 0xc44428, 0xffe49c],
  fairy: [0xff8ad4, 0xffbce6, 0xffe880, 0xffffff],
  bug: [0x92c834, 0xbce654, 0x669628, 0xe8ff94],
  normal: [0xe8e0d0, 0xc8bea8, 0xffffff, 0xa89e8c],
};

function hexToRgb01(hex: number): [number, number, number] {
  return [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
}

export function createPhysicalParticleField3D(scene: THREE.Scene): PhysicalParticleField3D {
  const baseQuad = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = baseQuad.index;
  geo.attributes.position = baseQuad.attributes.position;
  baseQuad.dispose();

  const centerArr = new Float32Array(MAX_PHYSICAL_PARTICLES * 3);
  const colorArr = new Float32Array(MAX_PHYSICAL_PARTICLES * 3);
  const specArr = new Float32Array(MAX_PHYSICAL_PARTICLES * 4);
  const velArr = new Float32Array(MAX_PHYSICAL_PARTICLES * 3);

  const centerAttr = new THREE.InstancedBufferAttribute(centerArr, 3);
  const colorAttr = new THREE.InstancedBufferAttribute(colorArr, 3);
  const specAttr = new THREE.InstancedBufferAttribute(specArr, 4);
  const velAttr = new THREE.InstancedBufferAttribute(velArr, 3);
  centerAttr.setUsage(THREE.DynamicDrawUsage);
  colorAttr.setUsage(THREE.DynamicDrawUsage);
  specAttr.setUsage(THREE.DynamicDrawUsage);
  velAttr.setUsage(THREE.DynamicDrawUsage);

  geo.setAttribute('aCenter', centerAttr);
  geo.setAttribute('aColor', colorAttr);
  geo.setAttribute('aSpec', specAttr);
  geo.setAttribute('aVel', velAttr);
  geo.instanceCount = 0;

  const mat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: PHYSICAL_PARTICLE_VERT_GLSL3,
    fragmentShader: PHYSICAL_PARTICLE_FRAG_GLSL3,
    depthTest: true,
    depthWrite: true,
    transparent: false,
    side: THREE.DoubleSide,
    uniforms: {
      uLightGain: { value: 1.0 },
      uTime: { value: 0.0 },
    },
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.visible = false;
  mesh.name = 'physicalParticleField3D';
  tagSceneCategory3D(mesh, 'vfx');
  scene.add(mesh);

  // Zero-GC Struct-of-Arrays backing storage
  const active = new Uint8Array(MAX_PHYSICAL_PARTICLES);
  const kindArr = new Uint8Array(MAX_PHYSICAL_PARTICLES);
  const settled = new Uint8Array(MAX_PHYSICAL_PARTICLES);
  const canDmg = new Uint8Array(MAX_PHYSICAL_PARTICLES);

  const px = new Float32Array(MAX_PHYSICAL_PARTICLES);
  const py = new Float32Array(MAX_PHYSICAL_PARTICLES);
  const pz = new Float32Array(MAX_PHYSICAL_PARTICLES);
  const vx = new Float32Array(MAX_PHYSICAL_PARTICLES);
  const vy = new Float32Array(MAX_PHYSICAL_PARTICLES);
  const vz = new Float32Array(MAX_PHYSICAL_PARTICLES);
  const radius = new Float32Array(MAX_PHYSICAL_PARTICLES);
  const age = new Float32Array(MAX_PHYSICAL_PARTICLES);
  const maxLife = new Float32Array(MAX_PHYSICAL_PARTICLES);
  const spin = new Float32Array(MAX_PHYSICAL_PARTICLES);
  const spinVel = new Float32Array(MAX_PHYSICAL_PARTICLES);
  const colR = new Float32Array(MAX_PHYSICAL_PARTICLES);
  const colG = new Float32Array(MAX_PHYSICAL_PARTICLES);
  const colB = new Float32Array(MAX_PHYSICAL_PARTICLES);
  const emissive = new Float32Array(MAX_PHYSICAL_PARTICLES);
  const dmgArr = new Float32Array(MAX_PHYSICAL_PARTICLES);
  const ownerArr: (string | undefined)[] = new Array(MAX_PHYSICAL_PARTICLES).fill(undefined);

  const fields: ActiveForceField[] = [];
  let nextFieldId = 1;
  let cursor = 0;
  let maxActiveSlot = -1;
  let activeCount = 0;
  let settledDebrisCount = 0;
  let lastBudget = MAX_PHYSICAL_PARTICLES;
  let customMaxParticles: number | null = null;
  let currentDecayRate = 1.0;
  let elapsedTime = 0;
  // Reusable zero-GC scratch containers for tick()
  const enemyMap = new Map<number, ParticleEnemyTarget[]>();
  const enemyBucketPool: ParticleEnemyTarget[][] = [];
  const fieldVertReaches: number[] = [];
  const fieldRadiusSq: number[] = [];
  const bounceSplashes: Array<{
    x: number;
    y: number;
    z: number;
    ivx: number;
    ivy: number;
    ivz: number;
    rad: number;
    life: number;
    hex: number;
  }> = [];

  const getEffectiveBudget = (density?: SplatVfxDensityId): number => {
    const densityCap = density ? (BUDGET_BY_DENSITY[density] ?? 4800) : lastBudget;
    return customMaxParticles !== null
      ? Math.max(60, Math.min(MAX_PHYSICAL_PARTICLES, customMaxParticles))
      : Math.max(60, Math.min(MAX_PHYSICAL_PARTICLES, densityCap));
  };

  const setMaxParticles: PhysicalParticleField3D['setMaxParticles'] = (limit) => {
    if (limit === null || !Number.isFinite(limit)) {
      customMaxParticles = null;
      return;
    }
    const clean = Math.max(60, Math.min(MAX_PHYSICAL_PARTICLES, Math.round(limit)));
    customMaxParticles = clean;
    lastBudget = clean;
    for (let i = clean; i < MAX_PHYSICAL_PARTICLES; i++) {
      if (active[i] !== 0) {
        active[i] = 0;
        settled[i] = 0;
      }
    }
    if (maxActiveSlot >= clean) maxActiveSlot = clean - 1;
    cursor = cursor % clean;
  };

  const applyImpulse: PhysicalParticleField3D['applyImpulse'] = (opts) => {
    const r = Math.max(0.5, opts.radius);
    const rSq = r * r;
    const str = Math.max(0, opts.strength);
    const lift = opts.lift ?? 2.8;
    const dLen = Math.hypot(opts.dirX ?? 0, opts.dirZ ?? 0);
    const fdxUnit = dLen > 1e-4 ? (opts.dirX ?? 0) / dLen : 0;
    const fdzUnit = dLen > 1e-4 ? (opts.dirZ ?? 0) / dLen : -1;
    const cap = getEffectiveBudget();
    const scanEnd = Math.min(cap, maxActiveSlot + 1);
    let affected = 0;

    for (let i = 0; i < scanEnd; i++) {
      if (active[i] === 0) continue;
      const dx = px[i] - opts.x;
      const dy = py[i] - opts.y;
      const dz = pz[i] - opts.z;
      const distSq = dx * dx + dz * dz;
      if (distSq > rSq || Math.abs(dy) > Math.max(4.5, r * 0.85)) continue;
      const dist = Math.max(0.2, Math.sqrt(distSq));
      const falloff = Math.max(0.12, 1 - dist / r);
      const rx = dx / dist;
      const rz = dz / dist;

      settled[i] = 0;
      if (opts.mode === 'vortex_pull') {
        const tx = -rz;
        const tz = rx;
        vx[i] += (tx * str * 0.85 - rx * str * 0.55) * falloff;
        vz[i] += (tz * str * 0.85 - rz * str * 0.55) * falloff;
        vy[i] += (lift + str * 0.25) * falloff;
      } else if (opts.mode === 'directional_push') {
        vx[i] += (fdxUnit * 0.78 + rx * 0.32) * str * falloff;
        vz[i] += (fdzUnit * 0.78 + rz * 0.32) * str * falloff;
        vy[i] += (lift + str * 0.16) * falloff;
      } else if (opts.mode === 'quake_toss' || opts.mode === 'upward_launch') {
        vx[i] += rx * str * 0.65 * falloff;
        vz[i] += rz * str * 0.65 * falloff;
        vy[i] += (lift + str * 0.45) * falloff;
      } else {
        vx[i] += rx * str * falloff;
        vz[i] += rz * str * falloff;
        vy[i] += (lift + str * 0.28) * falloff;
      }
      // Refresh spin so kicked rocks/orbs tumble visibly
      spinVel[i] = (Math.random() - 0.5) * 14;
      affected++;
    }
    return affected;
  };

  // Lightweight per-enemy hit cooldown map so multi-particle clouds feel crisp without melting bosses in 1 frame
  const enemyHitCd = new Map<number, number>();
  // Spatial hash for real elemental reactions (Fire <-> Water -> Steam, Ice <-> Water -> Freeze, Fire <-> Leaf -> Ignite)
  const elemHash = new Map<number, number>(); // cellHash -> first fire/water/ice particle index

  const hashCell2D = (cx: number, cz: number): number =>
    ((cx + 4096) & 0x1fff) | (((cz + 4096) & 0x1fff) << 13);

  const allocSlot = (budget: number): number => {
    const cap = Math.max(1, Math.min(MAX_PHYSICAL_PARTICLES, budget));
    for (let step = 0; step < 64; step++) {
      const idx = (cursor + step) % cap;
      if (active[idx] === 0) {
        cursor = (idx + 1) % cap;
        return idx;
      }
    }
    // Prefer overwriting an old settled particle before overwriting live combat particles
    for (let step = 0; step < 48; step++) {
      const idx = (cursor + step) % cap;
      if (settled[idx] === 1) {
        cursor = (idx + 1) % cap;
        return idx;
      }
    }
    const idx = cursor % cap;
    cursor = (idx + 1) % cap;
    return idx;
  };

  const defaultShapeForKind = (k: PhysicalParticleKind): number => {
    if (k === PARTICLE_KIND.ROCK || k === PARTICLE_KIND.ICE || k === PARTICLE_KIND.WOOD) return 1.0;
    if (k === PARTICLE_KIND.LEAF || k === PARTICLE_KIND.ELECTRIC) return 2.0;
    if (k === PARTICLE_KIND.STEAM) return 3.0;
    if (k === PARTICLE_KIND.FIRE) return 4.0;
    return 0.0;
  };

  const defaultEmissiveForKind = (k: PhysicalParticleKind): number => {
    if (k === PARTICLE_KIND.FIRE || k === PARTICLE_KIND.ELECTRIC) return 0.92;
    if (k === PARTICLE_KIND.PSYCHIC || k === PARTICLE_KIND.ENERGY) return 0.72;
    if (k === PARTICLE_KIND.ICE) return 0.28;
    if (k === PARTICLE_KIND.WATER) return 0.16;
    if (k === PARTICLE_KIND.STEAM) return 0.22;
    if (k === PARTICLE_KIND.POISON) return 0.45;
    return 0.0;
  };

  const spawnOne = (
    x: number,
    y: number,
    z: number,
    ivx: number,
    ivy: number,
    ivz: number,
    kind: PhysicalParticleKind,
    rad: number,
    life: number,
    hex: number,
    canDamageEnemy = false,
    damageVal = 0,
    ownerFollowerId?: string,
  ): number => {
    const idx = allocSlot(lastBudget);
    active[idx] = 1;
    if (idx > maxActiveSlot) maxActiveSlot = idx;
    kindArr[idx] = kind;
    settled[idx] = 0;
    canDmg[idx] = canDamageEnemy ? 1 : 0;

    px[idx] = x;
    py[idx] = y;
    pz[idx] = z;
    vx[idx] = ivx;
    vy[idx] = ivy;
    vz[idx] = ivz;
    radius[idx] = rad;
    age[idx] = 0;
    maxLife[idx] = life;
    spin[idx] = Math.random() * Math.PI * 2;
    spinVel[idx] = (Math.random() - 0.5) * 9.0;

    const [r, g, b] = hexToRgb01(hex);
    colR[idx] = r;
    colG[idx] = g;
    colB[idx] = b;
    emissive[idx] = defaultEmissiveForKind(kind);
    dmgArr[idx] = damageVal;
    ownerArr[idx] = ownerFollowerId;
    return idx;
  };

  const spawnBurst: PhysicalParticleField3D['spawnBurst'] = ({
    x,
    y,
    z,
    kind,
    count,
    speedMin = 2.0,
    speedMax = 7.5,
    upBias = 3.2,
    spread = Math.PI,
    dirX = 0,
    dirY = 0,
    dirZ = 0,
    radiusMin = 0.09,
    radiusMax = 0.21,
    lifeMin = 0.9,
    lifeMax = 2.4,
    colorHex,
    palette,
    canDamageEnemy = false,
    damageVal = 0,
    ownerFollowerId,
  }) => {
    const pal = palette && palette.length > 0 ? palette : [colorHex ?? 0xffe066];
    const hasDir = Math.hypot(dirX, dirY, dirZ) > 0.01;
    const baseLen = hasDir ? Math.hypot(dirX, dirY, dirZ) : 1;
    const ndx = dirX / baseLen;
    const ndy = dirY / baseLen;
    const ndz = dirZ / baseLen;
    const clampedCount = Math.min(count, Math.max(8, Math.floor(lastBudget * 0.14)));

    for (let i = 0; i < clampedCount; i++) {
      const spd = speedMin + Math.random() * Math.max(0.05, speedMax - speedMin);
      let ivx: number;
      let ivy: number;
      let ivz: number;
      if (hasDir) {
        const cone = (Math.random() - 0.5) * spread;
        const elev = (Math.random() - 0.5) * spread * 0.65;
        const c = Math.cos(cone);
        const s = Math.sin(cone);
        const rx = ndx * c - ndz * s;
        const rz = ndx * s + ndz * c;
        ivx = rx * spd;
        ivy = (ndy + elev) * spd + upBias * (0.4 + Math.random() * 0.6);
        ivz = rz * spd;
      } else {
        const a = Math.random() * Math.PI * 2;
        const hSpd = spd * (0.35 + Math.random() * 0.85);
        ivx = Math.cos(a) * hSpd;
        ivz = Math.sin(a) * hSpd;
        ivy = upBias * (0.45 + Math.random() * 0.85) + (Math.random() - 0.2) * spd * 0.45;
      }
      const jitter = 0.28;
      const rad = radiusMin + Math.random() * Math.max(0.01, radiusMax - radiusMin);
      const life = lifeMin + Math.random() * Math.max(0.1, lifeMax - lifeMin);
      const hex = pal[i % pal.length];
      spawnOne(
        x + (Math.random() - 0.5) * jitter,
        y + Math.random() * jitter,
        z + (Math.random() - 0.5) * jitter,
        ivx,
        ivy,
        ivz,
        kind,
        rad,
        life,
        hex,
        canDamageEnemy,
        damageVal,
        ownerFollowerId,
      );
    }
    return clampedCount;
  };

  const spawnTreeCanopyShatter: PhysicalParticleField3D['spawnTreeCanopyShatter'] = ({
    x,
    y,
    z,
    width,
    height,
    paletteKind = 'emerald',
    burning = false,
    impulseX = 0,
    impulseZ = 0,
  }) => {
    const pal = TREE_CANOPY_PALETTES[paletteKind] ?? TREE_CANOPY_PALETTES.emerald;
    const leafCount = Math.min(84, Math.max(36, Math.round(height * 12)));
    const woodCount = Math.min(24, Math.max(10, Math.round(height * 3.5)));
    const crownBaseY = y + height * 0.36;
    const crownRad = Math.max(0.9, width * 0.46);

    for (let i = 0; i < leafCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const rr = Math.pow(Math.random(), 0.55) * crownRad;
      const ly = crownBaseY + Math.random() * height * 0.62;
      const isEmber = burning && i % 3 === 0;
      const hex = isEmber ? (i % 2 === 0 ? 0xff621a : 0xffb838) : burning && i % 2 === 0 ? 0x2c2422 : pal[i % 4];
      spawnOne(
        x + Math.cos(a) * rr,
        ly,
        z + Math.sin(a) * rr,
        Math.cos(a) * (1.5 + Math.random() * 4.2) + impulseX * 0.65,
        1.6 + Math.random() * 4.8,
        Math.sin(a) * (1.5 + Math.random() * 4.2) + impulseZ * 0.65,
        isEmber ? PARTICLE_KIND.FIRE : PARTICLE_KIND.LEAF,
        0.13 + Math.random() * 0.14,
        isEmber ? 1.4 + Math.random() * 1.4 : 4.5 + Math.random() * 4.5, // Settled leaves stay on ground for Wind/Fire skills!
        hex,
      );
    }

    for (let i = 0; i < woodCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const ty = y + 0.3 + Math.random() * height * 0.52;
      spawnOne(
        x + Math.cos(a) * 0.25,
        ty,
        z + Math.sin(a) * 0.25,
        Math.cos(a) * (1.4 + Math.random() * 3.2) + impulseX * 0.5,
        1.8 + Math.random() * 3.8,
        Math.sin(a) * (1.4 + Math.random() * 3.2) + impulseZ * 0.5,
        PARTICLE_KIND.WOOD,
        0.12 + Math.random() * 0.11,
        5.5 + Math.random() * 4.5,
        burning ? 0x2f221c : pal[4],
      );
    }
    return leafCount + woodCount;
  };

  const spawnBoulderShatter: PhysicalParticleField3D['spawnBoulderShatter'] = ({
    x,
    y,
    z,
    scale,
    biome = 'verdant_forest',
    shatteredByIce = false,
    impulseX = 0,
    impulseZ = 0,
  }) => {
    const pal = shatteredByIce
      ? [0x8ee2ff, 0x9aa4b0, 0xc8f4ff, 0x6b7480]
      : biome === 'cinnabar_isle'
        ? [0x3b323c, 0x524552, 0x262028, 0xd85c24]
        : [0x88847c, 0x6e6a64, 0xa8a296, 0x56544e];
    const count = Math.min(72, Math.max(32, Math.round(38 * Math.max(0.7, scale))));
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const rr = Math.random() * 0.55 * scale;
      spawnOne(
        x + Math.cos(a) * rr,
        y + 0.25 + Math.random() * 0.85 * scale,
        z + Math.sin(a) * rr,
        Math.cos(a) * (2.2 + Math.random() * 6.2) + impulseX * 0.75,
        2.8 + Math.random() * 5.8,
        Math.sin(a) * (2.2 + Math.random() * 6.2) + impulseZ * 0.75,
        shatteredByIce && i % 3 === 0 ? PARTICLE_KIND.ICE : PARTICLE_KIND.ROCK,
        0.13 + Math.random() * 0.15,
        8.0 + Math.random() * 6.0, // Stays on ground for Psychic/Rock/Wind skills to grab & hurl!
        pal[i % pal.length],
      );
    }
    return count;
  };

  const spawnCraterEjecta: PhysicalParticleField3D['spawnCraterEjecta'] = ({
    x,
    y,
    z,
    radius: crRad,
    depth,
    biome = 'verdant_forest',
    snowCover = 0,
    canDamageEnemy = false,
    damageVal = 0,
    ownerFollowerId,
  }) => {
    const pal =
      snowCover >= 0.45
        ? BIOME_EARTH_PALETTES.sky_glacier
        : BIOME_EARTH_PALETTES[biome] ?? BIOME_EARTH_PALETTES.verdant_forest;
    const count = Math.min(76, Math.max(22, Math.round(crRad * 14 + depth * 16)));
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const rr = Math.random() * crRad * 0.78;
      const outSpd = 2.0 + (rr / Math.max(0.5, crRad)) * 5.8 + Math.random() * 2.5;
      spawnOne(
        x + Math.cos(a) * rr,
        y + 0.18 + Math.random() * 0.4,
        z + Math.sin(a) * rr,
        Math.cos(a) * outSpd,
        3.6 + depth * 3.0 + Math.random() * 4.2,
        Math.sin(a) * outSpd,
        i % 3 === 0 ? PARTICLE_KIND.ROCK : PARTICLE_KIND.EARTH,
        0.11 + Math.random() * 0.14,
        7.5 + Math.random() * 5.5,
        pal[i % pal.length],
        canDamageEnemy && i % 2 === 0,
        damageVal,
        ownerFollowerId,
      );
    }
    return count;
  };

  const addForceField: PhysicalParticleField3D['addForceField'] = (spec) => {
    const f: ActiveForceField = {
      ...spec,
      id: nextFieldId++,
      age: 0,
      absorbedFire: 0,
      absorbedIceWater: 0,
      absorbedDebris: 0,
    };
    fields.push(f);
    if (fields.length > 32) {
      fields.shift();
    }
    return f;
  };

  /**
   * High-level Pokémon Skill Particle Operator:
   * Translates every Pokémon skill cast into real world-particle manipulation & force fields!
   */
  const castSkillParticleOperator: PhysicalParticleField3D['castSkillParticleOperator'] = ({
    skillId,
    skillType,
    fromX,
    fromY,
    fromZ,
    toX,
    toY,
    toZ,
    power,
    areaMult = 1,
    ownerFollowerId,
    isWetAtTarget = false,
    biome = 'verdant_forest',
    snowCover = 0,
  }) => {
    const dx = toX - fromX;
    const dy = toY - fromY;
    const dz = toZ - fromZ;
    const dist = Math.max(0.4, Math.hypot(dx, dz));
    const ndx = dx / dist;
    const ndz = dz / dist;
    const ndy = Math.max(-0.35, Math.min(0.45, dy / dist));
    const pal = TYPE_DEFAULT_PALETTES[skillType] ?? TYPE_DEFAULT_PALETTES.normal!;
    const unitDmg = Math.max(2, Math.round(power * 0.12));
    const moveId = (skillId ?? '').toLowerCase();

    // 1A. PERSISTENT SUCTION TORNADO (`twister` / `whirlwind` / `sparkly_swirl`):
    // Lives 5.5s, wanders along terrain, vacuums nearby particles & enemies inward, and ignites into Fire Tornado!
    if (moveId === 'twister' || moveId === 'whirlwind' || moveId === 'sparkly_swirl') {
      const f = addForceField({
        kind: 'vortex',
        x: toX,
        y: toY + 0.6,
        z: toZ,
        vx: ndx * 2.2,
        vz: ndz * 2.2,
        targetX: toX + ndx * 12,
        targetY: toY,
        targetZ: toZ + ndz * 12,
        radius: 6.8 * areaMult,
        strength: 26,
        maxLife: 5.5,
        ownerFollowerId,
        damageScale: Math.max(3, unitDmg * 1.15),
      });
      const spawned = spawnBurst({
        x: f.x,
        y: f.y + 0.5,
        z: f.z,
        kind: PARTICLE_KIND.LEAF,
        count: Math.round(36 * Math.min(2.2, areaMult)),
        speedMin: 2.5,
        speedMax: 6.2,
        upBias: 3.4,
        spread: 2.2 * Math.min(2.0, areaMult),
        radiusMin: 0.1,
        radiusMax: 0.18,
        lifeMin: 2.8,
        lifeMax: 4.8,
        palette: [0xdcf6ff, 0x90d4f8, 0x72cf58, 0xb6a48e],
        canDamageEnemy: true,
        damageVal: unitDmg,
        ownerFollowerId,
      });
      return { spawned, fieldKind: 'vortex', grabbedDebris: 0 };
    }

    // 1A-2. PERSISTENT 5.0s–5.5s ELEMENTAL TRAP DOMAINS (`fire_spin` / `magma_storm` / `whirlpool` / `sand_tomb`):
    // Anchored swirling elemental domains that continuously pull targets inward & emit live interactive particles!
    if (
      moveId === 'fire_spin' ||
      moveId === 'magma_storm' ||
      moveId === 'whirlpool' ||
      moveId === 'sand_tomb'
    ) {
      const isFireTrap = moveId === 'fire_spin' || moveId === 'magma_storm';
      const isWaterTrap = moveId === 'whirlpool';
      const trapLife = moveId === 'magma_storm' ? 5.5 : moveId === 'sand_tomb' ? 5.2 : 5.0;
      const trapKind = isFireTrap
        ? PARTICLE_KIND.FIRE
        : isWaterTrap
          ? PARTICLE_KIND.WATER
          : PARTICLE_KIND.EARTH;
      const trapPal = isFireTrap
        ? [0xfff2b2, 0xff7b1c, 0xe83b0e, 0xffb833]
        : isWaterTrap
          ? [0x228be6, 0x4dabf7, 0x9ceeff, 0xffffff]
          : [0xd9b36c, 0xb88c48, 0x8d6836, 0xe8c982];

      const f = addForceField({
        kind: 'vortex',
        x: toX,
        y: toY + 0.5,
        z: toZ,
        vx: 0,
        vz: 0,
        dirX: ndx,
        dirZ: ndz,
        anchored: true,
        targetX: toX,
        targetY: toY,
        targetZ: toZ,
        radius: (moveId === 'magma_storm' ? 6.6 : 5.6) * areaMult,
        verticalReach: moveId === 'magma_storm' ? 5.2 : 4.2,
        strength: moveId === 'magma_storm' ? 28 : 24,
        maxLife: trapLife,
        ownerFollowerId,
        damageScale: Math.max(3, unitDmg * 1.1),
        emitKind: trapKind,
        emitPalette: trapPal,
        emitAcc: 0,
      });
      if (isFireTrap) f.emergentTag = 'fire_tornado';
      else if (isWaterTrap) f.emergentTag = 'frost_cyclone';
      else f.emergentTag = 'debris_storm';

      const spawned = spawnBurst({
        x: toX,
        y: toY + 0.5,
        z: toZ,
        kind: trapKind,
        count: Math.round(40 * Math.min(2.0, areaMult)),
        speedMin: 2.2,
        speedMax: 6.4,
        upBias: isFireTrap ? 4.2 : 2.8,
        spread: 2.4 * Math.min(1.8, areaMult),
        radiusMin: 0.11,
        radiusMax: 0.21,
        lifeMin: 1.4,
        lifeMax: 2.8,
        palette: trapPal,
        canDamageEnemy: true,
        damageVal: unitDmg,
        ownerFollowerId,
      });
      return { spawned, fieldKind: 'vortex', grabbedDebris: 0 };
    }

    // 1B. DIRECTIONAL GALE WIND (`hurricane` / `flying`):
    // Sustained 2.6s fixed-direction roaring gust corridor blowing particles, embers, snow & enemies strictly DOWNWIND!
    if (skillType === 'flying' || moveId === 'hurricane' || moveId === 'gust' || moveId === 'air_slash') {
      const isHurricane = moveId === 'hurricane';
      const midX = fromX + ndx * Math.min(dist * 0.55, 8.0);
      const midZ = fromZ + ndz * Math.min(dist * 0.55, 8.0);
      addForceField({
        kind: 'gale_push',
        x: midX,
        y: fromY + 0.8,
        z: midZ,
        vx: ndx * 16.5,
        vz: ndz * 16.5,
        dirX: ndx,
        dirZ: ndz,
        anchored: true,
        targetX: toX + ndx * 8,
        targetY: toY,
        targetZ: toZ + ndz * 8,
        radius: Math.max(5.8 * areaMult, dist * 0.62),
        strength: 34,
        maxLife: isHurricane ? 2.6 : 1.45,
        ownerFollowerId,
        damageScale: unitDmg,
      });
      const spawned = spawnBurst({
        x: fromX + ndx * 1.2,
        y: fromY + 0.7,
        z: fromZ + ndz * 1.2,
        kind: PARTICLE_KIND.LEAF,
        count: Math.round(44 * Math.min(2.2, areaMult)),
        speedMin: 12.0,
        speedMax: 20.5,
        upBias: 0.9,
        dirX: ndx,
        dirY: ndy + 0.04,
        dirZ: ndz,
        spread: 0.34 * Math.min(1.8, areaMult),
        radiusMin: 0.1,
        radiusMax: 0.19,
        lifeMin: 1.0,
        lifeMax: 1.85,
        palette: pal,
        canDamageEnemy: true,
        damageVal: unitDmg,
        ownerFollowerId,
      });
      return { spawned, fieldKind: 'gale_push', grabbedDebris: 0 };
    }

    // 2. PSYCHIC / ROCK / GROUND: Grab nearby settled rocks/earth/wood via telekinetic lift & hurl at target!
    if (skillType === 'psychic' || skillType === 'rock' || skillType === 'ground') {
      let grabbedDebris = 0;
      const grabR = (skillType === 'psychic' ? 8.5 : 6.2) * areaMult;
      const grabRSq = grabR * grabR;
      const grabVReach = Math.min(4.8, Math.max(3.2, grabR * 0.48));
      const cap = Math.min(MAX_PHYSICAL_PARTICLES, lastBudget);
      for (let i = 0; i < cap; i++) {
        if (active[i] === 0) continue;
        const k = kindArr[i];
        if (k !== PARTICLE_KIND.ROCK && k !== PARTICLE_KIND.EARTH && k !== PARTICLE_KIND.WOOD && k !== PARTICLE_KIND.ICE && k !== PARTICLE_KIND.LEAF) {
          continue;
        }
        const ddx = px[i] - fromX;
        const ddz = pz[i] - fromZ;
        if (ddx * ddx + ddz * ddz <= grabRSq && Math.abs(py[i] - fromY) <= grabVReach) {
          settled[i] = 0;
          maxLife[i] = Math.max(maxLife[i], age[i] + 3.2);
          canDmg[i] = 1;
          dmgArr[i] = Math.max(dmgArr[i], unitDmg * 1.45);
          ownerArr[i] = ownerFollowerId;
          if (skillType === 'psychic') {
            emissive[i] = Math.max(emissive[i], 0.65);
          }
          grabbedDebris++;
        }
      }

      // If fewer than 22 real rocks/earth exist nearby, excavate fresh clods directly from the ground!
      let spawned = 0;
      if (grabbedDebris < 24) {
        spawned += spawnCraterEjecta({
          x: fromX + ndx * 1.5,
          y: fromY,
          z: fromZ + ndz * 1.5,
          radius: 1.6,
          depth: 0.5,
          biome,
          snowCover,
          canDamageEnemy: true,
          damageVal: unitDmg * 1.25,
          ownerFollowerId,
        });
      }
      if (skillType === 'psychic') {
        spawned += spawnBurst({
          x: fromX + ndx * 1.2,
          y: fromY + 1.0,
          z: fromZ + ndz * 1.2,
          kind: PARTICLE_KIND.PSYCHIC,
          count: 18,
          speedMin: 1.8,
          speedMax: 4.2,
          upBias: 2.0,
          radiusMin: 0.1,
          radiusMax: 0.16,
          lifeMin: 1.1,
          lifeMax: 1.9,
          palette: pal,
          canDamageEnemy: true,
          damageVal: unitDmg,
          ownerFollowerId,
        });
      }

      addForceField({
        kind: 'telekinesis',
        x: fromX + ndx * 1.6,
        y: fromY + 1.8,
        z: fromZ + ndz * 1.6,
        vx: 0,
        vz: 0,
        targetX: toX,
        targetY: toY + 0.5,
        targetZ: toZ,
        radius: grabR,
        strength: 26,
        maxLife: 0.95,
        ownerFollowerId,
        damageScale: unitDmg * 1.4,
      });
      return { spawned, fieldKind: 'telekinesis', grabbedDebris };
    }

    // 3. FIRE: Buoyant turbulent flame stream that ignites leaves/wood & vaporizes water into steam!
    if (skillType === 'fire') {
      const spawned = spawnBurst({
        x: fromX + ndx * 0.9,
        y: fromY + 0.75,
        z: fromZ + ndz * 0.9,
        kind: PARTICLE_KIND.FIRE,
        count: Math.round(34 * Math.min(1.8, areaMult)),
        speedMin: 8.5,
        speedMax: 14.5,
        upBias: 1.3,
        dirX: ndx,
        dirY: ndy + 0.06,
        dirZ: ndz,
        spread: 0.42 * areaMult,
        radiusMin: 0.11,
        radiusMax: 0.22,
        lifeMin: 0.75,
        lifeMax: 1.55,
        palette: pal,
        canDamageEnemy: true,
        damageVal: unitDmg,
        ownerFollowerId,
      });
      return { spawned, grabbedDebris: 0 };
    }

    // 4. WATER: Heavy gravity-arcing droplet jet that splashes, pools into craters & extinguishes fires into steam!
    if (skillType === 'water') {
      const spawned = spawnBurst({
        x: fromX + ndx * 0.9,
        y: fromY + 0.85,
        z: fromZ + ndz * 0.9,
        kind: PARTICLE_KIND.WATER,
        count: Math.round(38 * Math.min(1.8, areaMult)),
        speedMin: 9.2,
        speedMax: 15.0,
        upBias: 2.4,
        dirX: ndx,
        dirY: ndy + 0.16,
        dirZ: ndz,
        spread: 0.36 * areaMult,
        radiusMin: 0.1,
        radiusMax: 0.19,
        lifeMin: 2.2,
        lifeMax: 4.6, // Lingers as wet droplets on the ground/craters for Electric/Ice combos!
        palette: pal,
        canDamageEnemy: true,
        damageVal: unitDmg,
        ownerFollowerId,
      });
      return { spawned, grabbedDebris: 0 };
    }

    // 5. ICE: Crystalline freeze cone + Freeze Wave field (extended to 3.6s storm for Blizzard!)
    if (skillType === 'ice') {
      const isBlizzard = moveId === 'blizzard' || moveId === 'sheer_cold';
      addForceField({
        kind: 'freeze_wave',
        x: toX,
        y: toY + 0.4,
        z: toZ,
        vx: 0,
        vz: 0,
        anchored: true,
        targetX: toX,
        targetY: toY,
        targetZ: toZ,
        radius: (isBlizzard ? 6.2 : 4.5) * areaMult,
        strength: 12,
        maxLife: isBlizzard ? 3.6 : 1.45,
        ownerFollowerId,
        damageScale: unitDmg,
        emitKind: isBlizzard ? PARTICLE_KIND.ICE : undefined,
        emitPalette: isBlizzard ? [0xffffff, 0xc8f4ff, 0x74d8ff] : undefined,
        emitAcc: 0,
      });
      const spawned = spawnBurst({
        x: fromX + ndx * 0.9,
        y: fromY + 0.75,
        z: fromZ + ndz * 0.9,
        kind: PARTICLE_KIND.ICE,
        count: Math.round(30 * Math.min(1.8, areaMult)),
        speedMin: 10.0,
        speedMax: 16.5,
        upBias: 1.0,
        dirX: ndx,
        dirY: ndy,
        dirZ: ndz,
        spread: 0.34 * areaMult,
        radiusMin: 0.11,
        radiusMax: 0.19,
        lifeMin: 1.8,
        lifeMax: 3.8,
        palette: pal,
        canDamageEnemy: true,
        damageVal: unitDmg,
        ownerFollowerId,
      });
      return { spawned, fieldKind: 'freeze_wave', grabbedDebris: 0 };
    }

    // 6. ELECTRIC: High-velocity spark burst + Conductive Shock Chain field jumping across water particles & wet ground!
    if (skillType === 'electric') {
      addForceField({
        kind: 'shock_chain',
        x: toX,
        y: toY + 0.6,
        z: toZ,
        vx: 0,
        vz: 0,
        targetX: toX,
        targetY: toY,
        targetZ: toZ,
        radius: (isWetAtTarget ? 6.8 : 4.2) * areaMult,
        strength: 18,
        maxLife: 1.25,
        ownerFollowerId,
        damageScale: unitDmg * (isWetAtTarget ? 1.55 : 1.0),
      });
      const spawned = spawnBurst({
        x: fromX + ndx * 0.9,
        y: fromY + 0.85,
        z: fromZ + ndz * 0.9,
        kind: PARTICLE_KIND.ELECTRIC,
        count: Math.round((isWetAtTarget ? 38 : 24) * Math.min(1.6, areaMult)),
        speedMin: 13.0,
        speedMax: 21.0,
        upBias: 0.9,
        dirX: ndx,
        dirY: ndy,
        dirZ: ndz,
        spread: 0.32,
        radiusMin: 0.09,
        radiusMax: 0.15,
        lifeMin: 0.45,
        lifeMax: 0.95,
        palette: pal,
        canDamageEnemy: true,
        damageVal: unitDmg * (isWetAtTarget ? 1.4 : 1.0),
        ownerFollowerId,
      });
      return { spawned, fieldKind: 'shock_chain', grabbedDebris: 0 };
    }

    // 7A. GHOST: Spectral Rift lifts nearby settled world debris into eerie glowing ectoplasm wisps!
    if (skillType === 'ghost') {
      let grabbedDebris = 0;
      const grabR = 6.6 * areaMult;
      const grabRSq = grabR * grabR;
      const cap = Math.min(MAX_PHYSICAL_PARTICLES, lastBudget);
      for (let i = 0; i < cap; i++) {
        if (active[i] === 0) continue;
        const ddx = px[i] - toX;
        const ddz = pz[i] - toZ;
        if (ddx * ddx + ddz * ddz <= grabRSq && Math.abs(py[i] - toY) <= 4.5) {
          settled[i] = 0;
          vy[i] = Math.max(vy[i], 2.4 + Math.random() * 2.2);
          emissive[i] = Math.max(emissive[i], 0.72);
          maxLife[i] = Math.max(maxLife[i], age[i] + 2.4);
          grabbedDebris++;
        }
      }
      const spawned = spawnBurst({
        x: toX,
        y: toY + 0.55,
        z: toZ,
        kind: PARTICLE_KIND.PSYCHIC,
        count: Math.round(32 * Math.min(1.8, areaMult)),
        speedMin: 2.2,
        speedMax: 6.2,
        upBias: 3.1,
        spread: 1.5 * Math.min(1.6, areaMult),
        radiusMin: 0.11,
        radiusMax: 0.21,
        lifeMin: 1.25,
        lifeMax: 2.4,
        palette: [0x6c42f5, 0x9b6bff, 0x5ef2ff, 0x261447],
        canDamageEnemy: true,
        damageVal: unitDmg,
        ownerFollowerId,
      });
      return { spawned, grabbedDebris };
    }

    // 7B. POISON: Heavy arcing corrosive acid globules + rising bubbling toxic fumes!
    if (skillType === 'poison') {
      const spawned =
        spawnBurst({
          x: fromX + ndx * 0.9,
          y: fromY + 0.8,
          z: fromZ + ndz * 0.9,
          kind: PARTICLE_KIND.POISON,
          count: Math.round(30 * Math.min(1.8, areaMult)),
          speedMin: 7.5,
          speedMax: 13.0,
          upBias: 2.4,
          dirX: ndx,
          dirY: ndy + 0.14,
          dirZ: ndz,
          spread: 0.44 * areaMult,
          radiusMin: 0.11,
          radiusMax: 0.21,
          lifeMin: 1.8,
          lifeMax: 3.6,
          palette: [0xa855f7, 0xd946ef, 0x84cc16, 0x581c87],
          canDamageEnemy: true,
          damageVal: unitDmg,
          ownerFollowerId,
        }) +
        spawnBurst({
          x: toX,
          y: toY + 0.35,
          z: toZ,
          kind: PARTICLE_KIND.POISON,
          count: Math.round(18 * Math.min(1.6, areaMult)),
          speedMin: 1.2,
          speedMax: 3.6,
          upBias: 2.6,
          spread: 1.4,
          radiusMin: 0.12,
          radiusMax: 0.22,
          lifeMin: 1.4,
          lifeMax: 2.6,
          palette: [0xc026d3, 0x84cc16, 0x7e22ce],
        });
      return { spawned, grabbedDebris: 0 };
    }

    // 7C. GRASS: Razor leaf cyclone + sprouting golden pollen & upturned root soil clods!
    if (skillType === 'grass') {
      const spawned =
        spawnBurst({
          x: toX,
          y: toY + 0.55,
          z: toZ,
          kind: PARTICLE_KIND.LEAF,
          count: Math.round(34 * Math.min(1.8, areaMult)),
          speedMin: 3.8,
          speedMax: 9.2,
          upBias: 3.2,
          dirX: ndx * 0.45,
          dirY: 0.25,
          dirZ: ndz * 0.45,
          spread: 1.55 * Math.min(1.6, areaMult),
          radiusMin: 0.1,
          radiusMax: 0.2,
          lifeMin: 2.0,
          lifeMax: 4.2,
          palette: [0x2b8a3e, 0x51cf66, 0x94d82d, 0xffe066],
          canDamageEnemy: true,
          damageVal: unitDmg,
          ownerFollowerId,
        }) +
        spawnBurst({
          x: toX,
          y: toY + 0.2,
          z: toZ,
          kind: PARTICLE_KIND.EARTH,
          count: Math.round(12 * Math.min(1.5, areaMult)),
          speedMin: 2.2,
          speedMax: 5.2,
          upBias: 3.0,
          spread: 1.2,
          radiusMin: 0.09,
          radiusMax: 0.16,
          lifeMin: 1.4,
          lifeMax: 2.6,
          palette: [0x6b4f35, 0x8b6f47, 0x4b773c],
        });
      return { spawned, grabbedDebris: 0 };
    }

    // 7D. DARK: Brief gravitational collapse -> violent obsidian-crimson shockwave burst!
    if (skillType === 'dark') {
      addForceField({
        kind: 'radial_blast',
        x: toX,
        y: toY + 0.5,
        z: toZ,
        vx: 0,
        vz: 0,
        targetX: toX,
        targetY: toY,
        targetZ: toZ,
        radius: 4.8 * areaMult,
        verticalReach: 4.0,
        strength: 22,
        maxLife: 0.34,
        ownerFollowerId,
        damageScale: unitDmg,
      });
      const spawned = spawnBurst({
        x: toX,
        y: toY + 0.6,
        z: toZ,
        kind: PARTICLE_KIND.ENERGY,
        count: Math.round(32 * Math.min(1.8, areaMult)),
        speedMin: 4.2,
        speedMax: 11.5,
        upBias: 1.8,
        spread: 1.5,
        radiusMin: 0.11,
        radiusMax: 0.21,
        lifeMin: 0.9,
        lifeMax: 1.85,
        palette: [0x1a1324, 0x671a52, 0xc92a6a, 0x9d4edd],
        canDamageEnemy: true,
        damageVal: unitDmg,
        ownerFollowerId,
      });
      return { spawned, fieldKind: 'radial_blast', grabbedDebris: 0 };
    }

    // 7E. FAIRY: Buoyant shimmering rose-gold starlight & moonlit prism motes!
    if (skillType === 'fairy') {
      const spawned = spawnBurst({
        x: toX,
        y: toY + 0.85,
        z: toZ,
        kind: PARTICLE_KIND.ENERGY,
        count: Math.round(36 * Math.min(1.8, areaMult)),
        speedMin: 2.0,
        speedMax: 6.4,
        upBias: 3.4,
        spread: 1.8 * Math.min(1.6, areaMult),
        radiusMin: 0.09,
        radiusMax: 0.19,
        lifeMin: 1.3,
        lifeMax: 2.5,
        palette: [0xffdeeb, 0xf783ac, 0xfff3bf, 0xe599f7, 0xffffff],
        canDamageEnemy: true,
        damageVal: unitDmg,
        ownerFollowerId,
      });
      return { spawned, grabbedDebris: 0 };
    }

    // 7F. BUG: Swarming iridescent chartreuse wing-sparks & shredded foliage burst!
    if (skillType === 'bug') {
      const spawned = spawnBurst({
        x: fromX + ndx * 1.1,
        y: fromY + 0.75,
        z: fromZ + ndz * 1.1,
        kind: PARTICLE_KIND.LEAF,
        count: Math.round(36 * Math.min(1.8, areaMult)),
        speedMin: 8.5,
        speedMax: 15.5,
        upBias: 1.6,
        dirX: ndx,
        dirY: ndy + 0.06,
        dirZ: ndz,
        spread: 0.65 * areaMult,
        radiusMin: 0.08,
        radiusMax: 0.16,
        lifeMin: 1.4,
        lifeMax: 2.6,
        palette: [0x82c91e, 0xd8f5a2, 0xfcc419, 0x5c940d],
        canDamageEnemy: true,
        damageVal: unitDmg,
        ownerFollowerId,
      });
      return { spawned, grabbedDebris: 0 };
    }

    // 7G. FIGHTING / STEEL / DRAGON / NORMAL (with supersonic radial blast for heavy Normal impacts!)
    const pKind: PhysicalParticleKind =
      skillType === 'steel' || skillType === 'fighting'
        ? PARTICLE_KIND.ROCK
        : skillType === 'normal'
          ? PARTICLE_KIND.EARTH
          : PARTICLE_KIND.ENERGY;

    if (skillType === 'fighting' || skillType === 'dragon' || skillType === 'steel' || skillType === 'normal') {
      addForceField({
        kind: 'radial_blast',
        x: toX,
        y: toY + 0.4,
        z: toZ,
        vx: 0,
        vz: 0,
        targetX: toX,
        targetY: toY,
        targetZ: toZ,
        radius: (skillType === 'normal' ? 5.2 : 4.2) * areaMult,
        verticalReach: skillType === 'fighting' ? 2.6 : 3.8,
        strength: skillType === 'normal' ? 26 : 18,
        maxLife: skillType === 'normal' ? 0.34 : 0.26,
        ownerFollowerId,
        damageScale: unitDmg,
      });
    }

    const spawned = spawnBurst({
      x: skillType === 'normal' ? toX : fromX + ndx * 0.9,
      y: skillType === 'normal' ? toY + 0.45 : fromY + 0.75,
      z: skillType === 'normal' ? toZ : fromZ + ndz * 0.9,
      kind: pKind,
      count: Math.round((skillType === 'steel' || skillType === 'normal' ? 30 : 22) * Math.min(1.7, areaMult)),
      speedMin: skillType === 'steel' ? 10.5 : 8.5,
      speedMax: skillType === 'steel' ? 18.0 : 15.0,
      upBias: skillType === 'normal' ? 2.4 : 1.5,
      dirX: skillType === 'normal' ? 0 : ndx,
      dirY: skillType === 'normal' ? 0.25 : ndy + 0.05,
      dirZ: skillType === 'normal' ? 0 : ndz,
      spread: skillType === 'normal' ? 1.8 * areaMult : 0.4 * areaMult,
      radiusMin: 0.1,
      radiusMax: 0.18,
      lifeMin: 0.85,
      lifeMax: 1.75,
      palette:
        skillType === 'steel'
          ? [0xffffff, 0xdbeafe, 0x94a3b8, 0x60a5fa]
          : skillType === 'normal'
            ? [0xffffff, 0xfef3c7, 0xd6d3d1, 0xa8a29e]
            : pal,
      canDamageEnemy: true,
      damageVal: unitDmg,
      ownerFollowerId,
    });
    return { spawned, grabbedDebris: 0 };
  };

  const tick: PhysicalParticleField3D['tick'] = ({
    dt,
    density,
    windX,
    windZ,
    getHeight,
    enemies,
    lightGain = 1.0,
  }) => {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    lastBudget = getEffectiveBudget(density);
    const cap = Math.min(MAX_PHYSICAL_PARTICLES, lastBudget);
    const crowdLoad = cap > 0 ? activeCount / cap : 0;
    const crowdPressure = crowdLoad > 0.28 ? Math.min(1.5, (crowdLoad - 0.28) / 0.72) : 0;
    const liveDecayMult = 1.0 + crowdPressure * crowdPressure * 2.6;
    const settledDecayMult = 1.0 + crowdPressure * crowdPressure * 4.2;
    currentDecayRate = liveDecayMult;

    const hits: ParticleEnemyHit[] = [];
    const reactions: EmergentReactionEvent[] = [];
    const actorImpulses: ParticleActorImpulse[] = [];

    // Fast O(1) idle early-out when zero particles and zero force fields are alive
    if (maxActiveSlot < 0 && fields.length === 0) {
      elapsedTime += safeDt;
      activeCount = 0;
      settledDebrisCount = 0;
      currentDecayRate = 1.0;
      geo.instanceCount = 0;
      mesh.visible = false;
      if (enemyHitCd.size > 0) {
        for (const [eid, cd] of enemyHitCd) {
          const next = cd - safeDt;
          if (next <= 0) enemyHitCd.delete(eid);
          else enemyHitCd.set(eid, next);
        }
      }
      return { hits, reactions, actorImpulses };
    }

    // Decay per-enemy particle hit rate limiter
    for (const [eid, cd] of enemyHitCd) {
      const next = cd - safeDt;
      if (next <= 0) enemyHitCd.delete(eid);
      else enemyHitCd.set(eid, next);
    }

    const resolveFieldVerticalReach = (f: ActiveForceField): number => {
      if (typeof f.verticalReach === 'number' && Number.isFinite(f.verticalReach)) {
        return Math.max(1.2, f.verticalReach);
      }
      if (f.kind === 'vortex') return Math.min(10.5, Math.max(5.5, f.radius * 0.95));
      if (f.kind === 'gale_push') return Math.min(5.5, Math.max(3.6, f.radius * 0.48));
      if (f.kind === 'radial_blast') return Math.min(3.8, Math.max(2.6, f.radius * 0.5));
      return Math.min(4.6, Math.max(3.0, f.radius * 0.55));
    };

    // 1. Step Active Force Fields
    for (let fi = fields.length - 1; fi >= 0; fi--) {
      const f = fields[fi];
      f.age += safeDt;
      if (f.age >= f.maxLife) {
        fields.splice(fi, 1);
        continue;
      }
      const fVertReach = resolveFieldVerticalReach(f);
      if (f.kind === 'vortex') {
        if (!f.anchored) {
          // Gentle wandering drift along terrain while persisting for 5.5s!
          const sway = Math.sin(f.age * 2.1 + f.id * 1.7) * 1.35;
          const speedLen = Math.max(0.01, Math.hypot(f.vx, f.vz));
          const perpX = -f.vz / speedLen;
          const perpZ = f.vx / speedLen;
          f.x += (f.vx + perpX * sway) * safeDt;
          f.z += (f.vz + perpZ * sway) * safeDt;
        }
        f.y = getHeight(f.x, f.z) + 0.6;
        // Pull nearby actors/enemies smoothly toward the vortex core (respecting 3D height reach!)
        if (enemies && enemies.length > 0) {
          for (let ei = 0; ei < enemies.length; ei++) {
            const en = enemies[ei];
            if (Math.abs(en.y - f.y) >= fVertReach) continue;
            const ex = f.x - en.x;
            const ez = f.z - en.z;
            const ed = Math.hypot(ex, ez);
            if (ed > 0.45 && ed < f.radius * 1.15) {
              const pullMag = (1 - ed / (f.radius * 1.15)) * 4.8 * safeDt;
              actorImpulses.push({
                enemyId: en.id,
                dx: (ex / ed) * pullMag + (-ez / ed) * pullMag * 0.45,
                dz: (ez / ed) * pullMag + (ex / ed) * pullMag * 0.45,
                kind: 'vortex',
              });
            }
          }
        }
        // Check emergent Fire Tornado / Frost Cyclone upgrade!
        if (!f.emergentTag && f.absorbedFire >= 4) {
          f.emergentTag = 'fire_tornado';
          reactions.push({ kind: 'fire_tornado', x: f.x, y: f.y + 1.0, z: f.z, power: f.damageScale * 2.2 });
        } else if (!f.emergentTag && f.absorbedIceWater >= 5) {
          f.emergentTag = 'frost_cyclone';
        }
      } else if (f.kind === 'gale_push') {
        if (!f.anchored) {
          f.x += f.vx * safeDt;
          f.z += f.vz * safeDt;
        }
        f.y = getHeight(f.x, f.z) + 0.8;
        // Blow nearby actors/enemies strictly DOWNWIND along the gale direction (respecting 3D height reach!)
        if (enemies && enemies.length > 0) {
          const gLen = Math.max(0.01, Math.hypot(f.dirX ?? f.vx, f.dirZ ?? f.vz));
          const gnx = (f.dirX ?? f.vx) / gLen;
          const gnz = (f.dirZ ?? f.vz) / gLen;
          for (let ei = 0; ei < enemies.length; ei++) {
            const en = enemies[ei];
            if (Math.abs(en.y - f.y) >= fVertReach) continue;
            const ed = Math.hypot(en.x - f.x, en.z - f.z);
            if (ed < f.radius) {
              const pushMag = (1 - ed / f.radius) * 9.5 * safeDt;
              actorImpulses.push({
                enemyId: en.id,
                dx: gnx * pushMag,
                dz: gnz * pushMag,
                kind: 'gale_push',
              });
            }
          }
        }
      }

      // Periodic real physical particle emission for sustained 3.6s–5.5s domain skills!
      if (f.emitKind !== undefined && f.age < f.maxLife - 0.3) {
        f.emitAcc = (f.emitAcc ?? 0) + safeDt;
        if (f.emitAcc >= 0.12) {
          f.emitAcc = 0;
          const ang = Math.random() * Math.PI * 2;
          const rr = Math.random() * f.radius * 0.65;
          const ex = f.x + Math.cos(ang) * rr;
          const ez = f.z + Math.sin(ang) * rr;
          const isStormIce = f.emitKind === PARTICLE_KIND.ICE;
          spawnBurst({
            x: ex,
            y: getHeight(ex, ez) + (isStormIce ? 3.2 : 0.45),
            z: ez,
            kind: f.emitKind,
            count: isStormIce ? 6 : 5,
            speedMin: isStormIce ? 2.0 : 2.4,
            speedMax: isStormIce ? 5.2 : 5.8,
            upBias: isStormIce ? -1.4 : f.emitKind === PARTICLE_KIND.FIRE ? 4.2 : 2.8,
            spread: isStormIce ? 1.8 : 1.1,
            radiusMin: 0.1,
            radiusMax: 0.18,
            lifeMin: 0.9,
            lifeMax: 1.75,
            palette: f.emitPalette ?? [0xffffff],
            canDamageEnemy: true,
            damageVal: Math.max(2, Math.round(f.damageScale * 0.75)),
            ownerFollowerId: f.ownerFollowerId,
          });
        }
      }
    }

    // Reuse zero-GC enemy spatial bucket (skip entirely when no enemies exist!)
    let poolUsed = 0;
    enemyMap.clear();
    if (enemies && enemies.length > 0 && maxActiveSlot >= 0) {
      for (let ei = 0; ei < enemies.length; ei++) {
        const en = enemies[ei];
        const cx = Math.floor(en.x / 3.0);
        const cz = Math.floor(en.z / 3.0);
        for (let oz = -1; oz <= 1; oz++) {
          for (let ox = -1; ox <= 1; ox++) {
            const h = hashCell2D(cx + ox, cz + oz);
            let list = enemyMap.get(h);
            if (!list) {
              list = enemyBucketPool[poolUsed];
              if (!list) {
                list = [];
                enemyBucketPool.push(list);
              } else {
                list.length = 0;
              }
              poolUsed++;
              enemyMap.set(h, list);
            }
            list.push(en);
          }
        }
      }
    }

    // Precompute force-field vertical reach & radius^2 ONCE per tick instead of inside the particle loop
    const fieldCount = fields.length;
    fieldVertReaches.length = fieldCount;
    fieldRadiusSq.length = fieldCount;
    for (let fi = 0; fi < fieldCount; fi++) {
      const f = fields[fi];
      fieldVertReaches[fi] = resolveFieldVerticalReach(f);
      fieldRadiusSq[fi] = f.radius * f.radius;
    }

    elemHash.clear();
    bounceSplashes.length = 0;
    let writeIdx = 0;
    let liveTotal = 0;
    let debrisTotal = 0;
    let nextMaxSlot = -1;
    let steamBurstBudget = 4;
    let freezeBudget = 6;
    let shockArcBudget = 12;
    let bounceSplashBudget = 6;
    const scanEnd = Math.min(cap, maxActiveSlot + 1);

    // 2. Step All Active Physical Particles (bounded tightly by high-water mark `scanEnd`!)
    for (let i = 0; i < scanEnd; i++) {
      if (active[i] === 0) continue;

      const decayMul = settled[i] === 1 ? settledDecayMult : liveDecayMult;
      const a = age[i] + safeDt * decayMul;
      const life = maxLife[i];
      if (a >= life) {
        active[i] = 0;
        settled[i] = 0;
        continue;
      }
      age[i] = a;
      liveTotal++;
      nextMaxSlot = i;

      let k = kindArr[i] as PhysicalParticleKind;
      let x = px[i];
      let y = py[i];
      let z = pz[i];
      let ivx = vx[i];
      let ivy = vy[i];
      let ivz = vz[i];
      let isSettled = settled[i] === 1;

      // Apply Active Force Fields (Vortex Suction, Telekinetic Lift & Hurl, Blast, Freeze, Shock Chain)
      for (let fi = 0; fi < fieldCount; fi++) {
        const f = fields[fi];
        const fdx = x - f.x;
        const fdz = z - f.z;
        const distSq = fdx * fdx + fdz * fdz;
        if (distSq > fieldRadiusSq[fi]) continue;
        const fVertReach = fieldVertReaches[fi];
        const fdy = Math.abs(y - f.y);
        if (fdy >= fVertReach) continue;
        const dist = Math.max(0.25, Math.sqrt(distSq));
        const vFlat = fVertReach * 0.45;
        const vFalloff =
          fdy <= vFlat ? 1.0 : 1.0 - (fdy - vFlat) / Math.max(0.25, fVertReach - vFlat);
        const falloff = (1 - dist / f.radius) * vFalloff;

        if (f.kind === 'vortex') {
          isSettled = false;
          settled[i] = 0;
          canDmg[i] = 1;
          dmgArr[i] = Math.max(dmgArr[i], f.damageScale);
          ownerArr[i] = f.ownerFollowerId;
          // Tangential swirl + inward suction + helical updraft!
          const tx = -fdz / dist;
          const tz = fdx / dist;
          const pull = (dist > 0.8 ? 1 : -0.35) * f.strength * falloff * 1.15;
          const swirl = f.strength * (0.85 + falloff * 1.25);
          ivx += (tx * swirl - (fdx / dist) * pull + f.vx * 0.45) * safeDt;
          ivz += (tz * swirl - (fdz / dist) * pull + f.vz * 0.45) * safeDt;
          ivy += (8.5 + falloff * 10.0) * safeDt;

          if (k === PARTICLE_KIND.FIRE) f.absorbedFire++;
          else if (k === PARTICLE_KIND.WATER || k === PARTICLE_KIND.ICE) f.absorbedIceWater++;
          else f.absorbedDebris++;

          // Emergent Fire Tornado ignites absorbed leaves & wood into swirling flames!
          if (f.emergentTag === 'fire_tornado' && (k === PARTICLE_KIND.LEAF || k === PARTICLE_KIND.WOOD)) {
            k = PARTICLE_KIND.FIRE;
            kindArr[i] = k;
            colR[i] = 1.0;
            colG[i] = 0.42 + Math.random() * 0.35;
            colB[i] = 0.1;
            emissive[i] = 0.94;
          }
        } else if (f.kind === 'gale_push') {
          // Fixed-direction roaring gust blows ALL nearby debris, leaves, snow & flames downwind!
          isSettled = false;
          settled[i] = 0;
          canDmg[i] = 1;
          dmgArr[i] = Math.max(dmgArr[i], f.damageScale);
          ownerArr[i] = f.ownerFollowerId;
          const gLen = Math.max(0.01, Math.hypot(f.dirX ?? f.vx, f.dirZ ?? f.vz));
          const gnx = (f.dirX ?? f.vx) / gLen;
          const gnz = (f.dirZ ?? f.vz) / gLen;
          const push = f.strength * (0.45 + falloff * 0.85);
          ivx += gnx * push * safeDt;
          ivz += gnz * push * safeDt;
          ivy += (2.4 + falloff * 2.2) * safeDt;
        } else if (f.kind === 'telekinesis') {
          if (k === PARTICLE_KIND.ROCK || k === PARTICLE_KIND.EARTH || k === PARTICLE_KIND.WOOD || k === PARTICLE_KIND.ICE || k === PARTICLE_KIND.PSYCHIC) {
            isSettled = false;
            settled[i] = 0;
            if (f.age < 0.38) {
              // Phase 1: Anti-gravity gather & hover around caster's telekinetic focus
              ivx += ((f.x - x) * 9.5 - ivx * 2.5) * safeDt;
              ivy += ((f.y + 0.6 - y) * 10.5 - ivy * 2.5) * safeDt;
              ivz += ((f.z - z) * 9.5 - ivz * 2.5) * safeDt;
            } else {
              // Phase 2: High-velocity ballistic launch straight at the enemy!
              const ldx = f.targetX - x;
              const ldy = f.targetY - y;
              const ldz = f.targetZ - z;
              const lLen = Math.max(0.25, Math.hypot(ldx, ldy, ldz));
              ivx += ((ldx / lLen) * 28.0 - ivx * 1.4) * safeDt * 4.5;
              ivy += ((ldy / lLen) * 22.0 - ivy * 1.4) * safeDt * 4.5;
              ivz += ((ldz / lLen) * 28.0 - ivz * 1.4) * safeDt * 4.5;
              canDmg[i] = 1;
              dmgArr[i] = Math.max(dmgArr[i], f.damageScale);
              ownerArr[i] = f.ownerFollowerId;
            }
          }
        } else if (f.kind === 'radial_blast') {
          isSettled = false;
          settled[i] = 0;
          ivx += (fdx / dist) * f.strength * falloff * safeDt * 5.0;
          ivz += (fdz / dist) * f.strength * falloff * safeDt * 5.0;
          ivy += (4.5 + f.strength * 0.45 * falloff) * safeDt * 4.0;
        } else if (f.kind === 'freeze_wave') {
          if (k === PARTICLE_KIND.WATER && freezeBudget > 0) {
            freezeBudget--;
            k = PARTICLE_KIND.ICE;
            kindArr[i] = k;
            colR[i] = 0.62;
            colG[i] = 0.91;
            colB[i] = 1.0;
            emissive[i] = 0.34;
            ivy += 2.2;
            isSettled = false;
            settled[i] = 0;
            reactions.push({ kind: 'flash_freeze', x, y, z, power: f.damageScale });
          }
        } else if (f.kind === 'shock_chain') {
          if (k === PARTICLE_KIND.WATER && shockArcBudget > 0) {
            shockArcBudget--;
            // Wet water droplet conducts electricity -> arcs bright spark upward & triggers Wet Shock!
            spawnOne(
              x,
              y + 0.15,
              z,
              (Math.random() - 0.5) * 6.5,
              2.5 + Math.random() * 4.2,
              (Math.random() - 0.5) * 6.5,
              PARTICLE_KIND.ELECTRIC,
              0.12,
              0.42,
              0xfff05a,
              true,
              f.damageScale * 1.35,
              f.ownerFollowerId,
            );
            reactions.push({ kind: 'wet_shock', x, y, z, power: f.damageScale * 1.5 });
          }
        }
      }

      // Gravity, Buoyancy, Drag, Organic 3D Curl Turbulence & Wind
      if (!isSettled) {
        if (k === PARTICLE_KIND.FIRE) {
          const curlX = Math.sin(y * 1.45 + z * 0.9 + a * 3.1 + i * 0.37) * 1.35;
          const curlZ = Math.cos(y * 1.35 + x * 0.9 + a * 2.8 + i * 0.53) * 1.35;
          ivy += 3.6 * safeDt; // Buoyant flames rise!
          ivx += (windX * 1.6 + curlX - ivx * 1.4) * safeDt;
          ivz += (windZ * 1.6 + curlZ - ivz * 1.4) * safeDt;
        } else if (k === PARTICLE_KIND.STEAM) {
          const curlX = Math.sin(y * 1.2 + z * 0.85 + a * 2.2 + i * 0.41) * 1.25;
          const curlZ = Math.cos(y * 1.15 + x * 0.85 + a * 2.0 + i * 0.67) * 1.25;
          ivy += 2.1 * safeDt;
          ivx += (windX * 2.1 + curlX - ivx * 1.9) * safeDt;
          ivz += (windZ * 2.1 + curlZ - ivz * 1.9) * safeDt;
        } else if (k === PARTICLE_KIND.ELECTRIC) {
          // Dielectric crackle micro-jitter while arcing through air
          ivx = ivx * Math.max(0, 1 - 0.55 * safeDt) + Math.sin(a * 36.0 + i * 1.7) * 4.2 * safeDt;
          ivy = ivy * Math.max(0, 1 - 0.55 * safeDt) + Math.cos(a * 31.0 + i * 2.3) * 2.6 * safeDt;
          ivz = ivz * Math.max(0, 1 - 0.55 * safeDt) + Math.cos(a * 34.0 + i * 1.1) * 4.2 * safeDt;
        } else if (k === PARTICLE_KIND.PSYCHIC || k === PARTICLE_KIND.ENERGY) {
          ivx *= Math.max(0, 1 - 0.45 * safeDt);
          ivy *= Math.max(0, 1 - 0.45 * safeDt);
          ivz *= Math.max(0, 1 - 0.45 * safeDt);
        } else if (k === PARTICLE_KIND.LEAF) {
          ivy -= 4.8 * safeDt; // Light fluttering fall
          ivx += (windX * 2.8 + Math.sin(a * 8.0 + i) * 1.55 - ivx * 2.2) * safeDt;
          ivz += (windZ * 2.8 + Math.cos(a * 7.2 + i) * 1.55 - ivz * 2.2) * safeDt;
        } else if (k === PARTICLE_KIND.POISON) {
          const curlX = Math.sin(y * 1.1 + z * 0.8 + a * 2.4 + i) * 0.9;
          const curlZ = Math.cos(y * 1.1 + x * 0.8 + a * 2.1 + i) * 0.9;
          ivy -= 1.2 * safeDt;
          ivx += (windX * 0.9 + curlX - ivx * 1.8) * safeDt;
          ivz += (windZ * 0.9 + curlZ - ivz * 1.8) * safeDt;
        } else {
          // ROCK, EARTH, WOOD, WATER, ICE: full gravity!
          ivy -= 17.5 * safeDt;
          ivx *= Math.max(0, 1 - 0.25 * safeDt);
          ivz *= Math.max(0, 1 - 0.25 * safeDt);
        }

        x += ivx * safeDt;
        y += ivy * safeDt;
        z += ivz * safeDt;

        // Real Terrain Collision, Crater-Wall Rolling & Hard-Landing Micro-Dust / Water Spray!
        const groundY = getHeight(x, z);
        const rad = radius[i];
        if (y <= groundY + rad * 0.55) {
          y = groundY + rad * 0.55;
          if (k === PARTICLE_KIND.FIRE || k === PARTICLE_KIND.ELECTRIC) {
            ivy = Math.abs(ivy) * 0.25 + 0.8;
            ivx *= 0.65;
            ivz *= 0.65;
          } else {
            const impactVy = ivy;
            if (bounceSplashBudget > 0 && a > 0.06 && rad >= 0.075) {
              if (
                (k === PARTICLE_KIND.ROCK || k === PARTICLE_KIND.EARTH || k === PARTICLE_KIND.ICE) &&
                impactVy < -5.6
              ) {
                bounceSplashBudget--;
                const ang = (i * 1.97 + a * 11.3) % (Math.PI * 2);
                const puffSpd = 1.1 + Math.min(2.6, Math.abs(impactVy) * 0.16);
                bounceSplashes.push({
                  x,
                  y: groundY + 0.08,
                  z,
                  ivx: Math.cos(ang) * puffSpd,
                  ivy: 0.75 + Math.min(1.6, Math.abs(impactVy) * 0.1),
                  ivz: Math.sin(ang) * puffSpd,
                  rad: 0.075 + Math.min(0.065, rad * 0.42),
                  life: 0.48 + (i % 4) * 0.08,
                  hex: k === PARTICLE_KIND.ICE ? 0xd9f4ff : 0xb9a892,
                });
              } else if (k === PARTICLE_KIND.WATER && impactVy < -4.2) {
                bounceSplashBudget--;
                const ang = (i * 2.31 + a * 9.7) % (Math.PI * 2);
                bounceSplashes.push({
                  x,
                  y: groundY + 0.06,
                  z,
                  ivx: Math.cos(ang) * 1.45,
                  ivy: 1.4 + Math.min(2.0, Math.abs(impactVy) * 0.16),
                  ivz: Math.sin(ang) * 1.45,
                  rad: 0.055 + Math.min(0.045, rad * 0.35),
                  life: 0.36 + (i % 3) * 0.07,
                  hex: 0xdff6ff,
                });
              }
            }
            // Compute local terrain slope so water droplets & rocks genuinely roll down into craters!
            const gx = getHeight(x + 0.65, z) - groundY;
            const gz = getHeight(x, z + 0.65) - groundY;
            const restitution = k === PARTICLE_KIND.ROCK ? 0.38 : k === PARTICLE_KIND.ICE ? 0.45 : k === PARTICLE_KIND.WATER ? 0.18 : 0.24;
            const friction = k === PARTICLE_KIND.ICE ? 0.92 : k === PARTICLE_KIND.WATER ? 0.84 : 0.58;
            if (ivy < -1.1) {
              ivy = -ivy * restitution;
            } else {
              ivy = 0;
            }
            ivx = ivx * friction - gx * 11.5 * safeDt;
            ivz = ivz * friction - gz * 11.5 * safeDt;

            const hSpdSq = ivx * ivx + ivz * ivz;
            if (ivy <= 0.12 && hSpdSq < 0.22 && Math.abs(gx) < 0.08 && Math.abs(gz) < 0.08) {
              ivx = 0;
              ivy = 0;
              ivz = 0;
              isSettled = true;
              settled[i] = 1;
              canDmg[i] = 0; // Settled debris doesn't hurt enemies until lifted again!
            }
          }
        }
      } else {
        debrisTotal++;
      }

      // Real Particle-to-Particle Elemental Reactions (Fire <-> Water -> Steam, Ice <-> Water -> Freeze, Fire <-> Leaf -> Ignite)
      if (
        k === PARTICLE_KIND.FIRE ||
        k === PARTICLE_KIND.WATER ||
        k === PARTICLE_KIND.ICE ||
        k === PARTICLE_KIND.LEAF
      ) {
        const cellH = hashCell2D(Math.floor(x / 1.8), Math.floor(z / 1.8));
        const other = elemHash.get(cellH);
        if (other !== undefined && active[other] === 1 && Math.abs(y - py[other]) <= 2.1) {
          const ok = kindArr[other] as PhysicalParticleKind;
          if (
            ((k === PARTICLE_KIND.FIRE && ok === PARTICLE_KIND.WATER) ||
              (k === PARTICLE_KIND.WATER && ok === PARTICLE_KIND.FIRE)) &&
            steamBurstBudget > 0
          ) {
            // EMERGENT STEAM VAPORIZATION!
            steamBurstBudget--;
            k = PARTICLE_KIND.STEAM;
            kindArr[i] = k;
            colR[i] = 0.94;
            colG[i] = 0.97;
            colB[i] = 1.0;
            emissive[i] = 0.24;
            ivy = 3.2 + Math.random() * 2.4;
            isSettled = false;
            settled[i] = 0;
            age[other] = maxLife[other] * 0.9; // Extinguish the partner particle too!
            reactions.push({ kind: 'steam_burst', x, y, z, power: Math.max(8, dmgArr[i] * 2.2) });
          } else if (k === PARTICLE_KIND.FIRE && ok === PARTICLE_KIND.LEAF) {
            // Fire ignites settled/flying leaf!
            kindArr[other] = PARTICLE_KIND.FIRE;
            colR[other] = 1.0;
            colG[other] = 0.45;
            colB[other] = 0.1;
            emissive[other] = 0.92;
            settled[other] = 0;
            vy[other] = 2.6;
          } else if (
            ((k === PARTICLE_KIND.ICE && ok === PARTICLE_KIND.WATER) ||
              (k === PARTICLE_KIND.WATER && ok === PARTICLE_KIND.ICE)) &&
            freezeBudget > 0
          ) {
            freezeBudget--;
            const targetIdx = k === PARTICLE_KIND.WATER ? i : other;
            kindArr[targetIdx] = PARTICLE_KIND.ICE;
            colR[targetIdx] = 0.65;
            colG[targetIdx] = 0.92;
            colB[targetIdx] = 1.0;
            emissive[targetIdx] = 0.34;
          }
        } else {
          elemHash.set(cellH, i);
        }
      }

      // Real Spatial-Hash Particle-to-Enemy Hit Detection!
      if (canDmg[i] === 1 && !isSettled && enemyMap.size > 0) {
        const spdSq = ivx * ivx + ivy * ivy + ivz * ivz;
        if (spdSq >= 16.0) {
          const list = enemyMap.get(hashCell2D(Math.floor(x / 3.0), Math.floor(z / 3.0)));
          if (list) {
            for (let ei = 0; ei < list.length; ei++) {
              const en = list[ei];
              if (enemyHitCd.has(en.id)) continue;
              const hitR = en.radius + radius[i] + 0.35;
              const edx = x - en.x;
              const edz = z - en.z;
              if (edx * edx + edz * edz <= hitR * hitR && Math.abs(y - (en.y + 0.7)) <= 1.8) {
                enemyHitCd.set(en.id, 0.22); // Smooth rate limit per enemy
                hits.push({
                  enemyId: en.id,
                  damage: Math.max(1, Math.round(dmgArr[i])),
                  kind: k,
                  vx: ivx,
                  vz: ivz,
                  ownerFollowerId: ownerArr[i],
                });
                // Deflect particle realistically on impact!
                ivx *= -0.35;
                ivz *= -0.35;
                ivy = Math.max(1.8, Math.abs(ivy) * 0.45);
                canDmg[i] = 0;
                break;
              }
            }
          }
        }
      }

      px[i] = x;
      py[i] = y;
      pz[i] = z;
      vx[i] = ivx;
      vy[i] = ivy;
      vz[i] = ivz;
      if (!isSettled) {
        spin[i] += spinVel[i] * safeDt;
      }

      // Write GPU instanced vertex attributes (smooth fade-out over final 20% of lifetime)
      const lifeT = a / life;
      const shrink = lifeT > 0.8 ? (1 - lifeT) / 0.2 : lifeT < 0.06 ? lifeT / 0.06 : 1.0;

      let drawR = colR[i];
      let drawG = colG[i];
      let drawB = colB[i];
      let drawEmissive = emissive[i];
      let drawRad = radius[i] * Math.max(0.05, shrink) * (k === PARTICLE_KIND.STEAM ? 1.0 + lifeT * 1.15 : 1.0);

      // Physical Blackbody Thermal Cooling for FIRE: incandescent core -> orange ember -> dark rising smoke!
      if (k === PARTICLE_KIND.FIRE) {
        if (lifeT < 0.22) {
          const hot = 1.0 - lifeT / 0.22;
          drawR = drawR + (1.0 - drawR) * hot * 0.55;
          drawG = drawG + (0.95 - drawG) * hot * 0.5;
          drawB = drawB + (0.76 - drawB) * hot * 0.45;
          drawEmissive = Math.min(1.0, drawEmissive + hot * 0.12);
        } else if (lifeT > 0.62) {
          const coolT = Math.min(1.0, (lifeT - 0.62) / 0.38);
          drawR = drawR + (0.15 - drawR) * coolT;
          drawG = drawG + (0.14 - drawG) * coolT;
          drawB = drawB + (0.16 - drawB) * coolT;
          drawEmissive = drawEmissive * (1.0 - coolT);
          drawRad *= 1.0 + coolT * 0.62;
        }
      } else if (k === PARTICLE_KIND.ELECTRIC) {
        // High-frequency dielectric flicker for electric sparks
        const strobe = 0.72 + 0.36 * Math.abs(Math.sin(a * 48.0 + i * 2.17));
        drawEmissive = Math.min(1.0, drawEmissive * strobe);
        drawR = Math.min(1.0, drawR * (0.88 + strobe * 0.18));
        drawG = Math.min(1.0, drawG * (0.88 + strobe * 0.18));
        drawB = Math.min(1.0, drawB * (0.88 + strobe * 0.18));
      } else if (k === PARTICLE_KIND.STEAM) {
        // Dark smoke / dust keeps matte shading (low emissive) while bright steam glows gently
        const lum = drawR * 0.299 + drawG * 0.587 + drawB * 0.114;
        if (lum < 0.55) {
          drawEmissive = 0.0;
        }
      }

      const o3 = writeIdx * 3;
      const o4 = writeIdx * 4;
      centerArr[o3] = x;
      centerArr[o3 + 1] = y;
      centerArr[o3 + 2] = z;

      colorArr[o3] = drawR;
      colorArr[o3 + 1] = drawG;
      colorArr[o3 + 2] = drawB;

      specArr[o4] = drawRad;
      specArr[o4 + 1] = drawEmissive;
      specArr[o4 + 2] = defaultShapeForKind(k);
      specArr[o4 + 3] = spin[i];

      // Motion-blur streak velocity strictly for airborne high-velocity elemental particles
      const canStreak =
        !isSettled &&
        (k === PARTICLE_KIND.ELECTRIC ||
          k === PARTICLE_KIND.FIRE ||
          k === PARTICLE_KIND.WATER ||
          k === PARTICLE_KIND.ICE ||
          k === PARTICLE_KIND.ENERGY ||
          k === PARTICLE_KIND.PSYCHIC);
      if (canStreak) {
        velArr[o3] = ivx;
        velArr[o3 + 1] = ivy;
        velArr[o3 + 2] = ivz;
      } else {
        velArr[o3] = 0;
        velArr[o3 + 1] = 0;
        velArr[o3 + 2] = 0;
      }
      writeIdx++;
    }

    // Shrink high-water mark to actual highest surviving slot before spawning deferred splashes
    maxActiveSlot = nextMaxSlot;

    // Spawn deferred hard-landing micro-dust / frost puffs / water splashes cleanly outside the loop
    for (let si = 0; si < bounceSplashes.length; si++) {
      const sp = bounceSplashes[si];
      spawnOne(sp.x, sp.y, sp.z, sp.ivx, sp.ivy, sp.ivz, PARTICLE_KIND.STEAM, sp.rad, sp.life, sp.hex, false, 0);
    }

    activeCount = liveTotal;
    settledDebrisCount = debrisTotal;
    elapsedTime += safeDt;

    mat.uniforms.uLightGain.value = lightGain;
    mat.uniforms.uTime.value = elapsedTime;
    geo.instanceCount = writeIdx;
    mesh.visible = writeIdx > 0;
    if (writeIdx > 0) {
      // Upload ONLY the active `writeIdx` instances instead of the entire 7,000-slot buffer!
      const count3 = writeIdx * 3;
      const count4 = writeIdx * 4;
      centerAttr.clearUpdateRanges();
      centerAttr.addUpdateRange(0, count3);
      centerAttr.needsUpdate = true;
      colorAttr.clearUpdateRanges();
      colorAttr.addUpdateRange(0, count3);
      colorAttr.needsUpdate = true;
      specAttr.clearUpdateRanges();
      specAttr.addUpdateRange(0, count4);
      specAttr.needsUpdate = true;
      velAttr.clearUpdateRanges();
      velAttr.addUpdateRange(0, count3);
      velAttr.needsUpdate = true;
    }

    return { hits, reactions, actorImpulses };
  };

  const clearAll = () => {
    active.fill(0);
    settled.fill(0);
    fields.length = 0;
    maxActiveSlot = -1;
    cursor = 0;
    activeCount = 0;
    settledDebrisCount = 0;
    geo.instanceCount = 0;
    mesh.visible = false;
  };

  const dispose = () => {
    clearAll();
    scene.remove(mesh);
    geo.dispose();
    mat.dispose();
  };

  return {
    mesh,
    spawnBurst,
    spawnTreeCanopyShatter,
    spawnBoulderShatter,
    spawnCraterEjecta,
    castSkillParticleOperator,
    addForceField,
    applyImpulse,
    setMaxParticles,
    getMaxParticles: () => getEffectiveBudget(),
    getCurrentDecayRate: () => currentDecayRate,
    tick,
    getActiveCount: () => activeCount,
    getSettledDebrisCount: () => settledDebrisCount,
    getActiveFieldCount: () => fields.length,
    clearAll,
    dispose,
  };
}
