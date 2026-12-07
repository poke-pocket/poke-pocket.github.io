import * as THREE from 'three';
import type { PokemonType18 } from '../data/survivorsTactics';
import { PARTICLE_KIND, type PhysicalParticleField3D } from './physicalParticleField3D';
import type { MoveVisualStyleProfile3D } from './moveVisualSignature3D';

export interface SignatureVfxBuilderContext {
  group: THREE.Group;
  particles: PhysicalParticleField3D;
  from: THREE.Vector3;
  to: THREE.Vector3;
  muzzle: THREE.Vector3;
  groundAtTo: number;
  groundAtFrom: number;
  dirX: number;
  dirZ: number;
  perpX: number;
  perpZ: number;
  yaw: number;
  scaleBoost: number;
  castSeed: number;
  castSpinSign: number;
  colBright: number;
  colMid: number;
  colDeep: number;
  skillId: string;
  skillType: PokemonType18;
  styleProfile: MoveVisualStyleProfile3D;
  lights: THREE.PointLight[];
  sampleGroundY: (wx: number, wz: number) => number;
  addShake: (amount: number) => void;
  addFovPunch: (amount: number) => void;
  claimLight: (colorHex: number, distance?: number) => number;
  makeBasicMat: (color: number, opacity?: number, additive?: boolean) => THREE.MeshBasicMaterial;
  makeLambertMat: (color: number, emissive?: number, emissiveIntensity?: number, opacity?: number) => THREE.MeshLambertMaterial;
  makeElementalStreamMat: (opts: {
    mode: 0 | 1 | 2 | 3 | 4 | 5 | 6;
    coreHex: number;
    midHex: number;
    deepHex: number;
    wobble?: number;
    additive?: boolean;
    opacity?: number;
  }) => THREE.Material;
  syncStreamMat: (mat: THREE.Material, timeVal: number, opacityVal: number) => void;
  orientSegmentBetween: (mesh: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, radius: number) => void;
  geos: {
    unitCylGeo: THREE.BufferGeometry;
    taperedCylGeo: THREE.BufferGeometry;
    spikeGeo: THREE.BufferGeometry;
    rockSlabGeo: THREE.BufferGeometry;
    billowGeo: THREE.BufferGeometry;
    meteorGeo: THREE.BufferGeometry;
    waveCrestGeo: THREE.BufferGeometry;
    windRibbonGeo: THREE.BufferGeometry;
    openTubeGeo: THREE.BufferGeometry;
    beamTubeGeo: THREE.BufferGeometry;
    slashGeo: THREE.BufferGeometry;
    shockConeGeo: THREE.BufferGeometry;
    crookedVineGeo: THREE.BufferGeometry;
    crescentSlashGeo: THREE.BufferGeometry;
    clawTendrilGeo: THREE.BufferGeometry;
    raggedBandGeo: THREE.BufferGeometry;
    microOrbGeo: THREE.BufferGeometry;
  };
}

export interface BuiltSignatureVfx {
  duration: number;
  lightIndex: number;
  update: (dt: number, age: number, p: number) => void;
}

const UP_VEC = new THREE.Vector3(0, 1, 0);
const TMP_A = new THREE.Vector3();
const TMP_B = new THREE.Vector3();
const TMP_DIR = new THREE.Vector3();

function rnd(min: number, max: number): number {
  return min + Math.random() * (max - min);
}
function randSign(): number {
  return Math.random() < 0.5 ? -1 : 1;
}
function smooth01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}
function easeOutCubic(t: number): number {
  const u = 1 - Math.max(0, Math.min(1, t));
  return 1 - u * u * u;
}

export interface PixelOrbPaletteMats {
  coreMat: THREE.MeshBasicMaterial;
  midMat: THREE.MeshLambertMaterial;
  deepMat: THREE.MeshLambertMaterial;
  smokeMat: THREE.MeshLambertMaterial;
  setFade: (fade: number) => void;
}

/**
 * Shared Ink-Studio cel-lit solid small-orb materials (`depthWrite: true`, rich 3-tone dome shading)
 * so overlapping small spheres ("小圆球") pass cleanly through the pixel-art VFX outline pass
 * instead of turning into blurry translucent cones or smooth giant spheres!
 */
export function createPixelOrbPaletteMats(
  makeBasicMat: (color: number, opacity?: number, additive?: boolean) => THREE.MeshBasicMaterial,
  makeLambertMat: (color: number, emissive?: number, emissiveIntensity?: number, opacity?: number) => THREE.MeshLambertMaterial,
  colBright: number,
  colMid: number,
  colDeep: number,
  smokeHex = 0x2f252b,
): PixelOrbPaletteMats {
  const coreMat = makeBasicMat(colBright, 1.0, false);
  const midMat = makeLambertMat(colMid, colMid, 0.58, 1.0);
  const deepMat = makeLambertMat(colDeep, colDeep, 0.34, 1.0);
  const smokeMat = makeLambertMat(smokeHex, colDeep, 0.14, 1.0);
  return {
    coreMat,
    midMat,
    deepMat,
    smokeMat,
    setFade: (fade: number) => {
      const a = Math.max(0, Math.min(1, fade));
      const tr = a < 0.96;
      coreMat.transparent = tr;
      coreMat.opacity = a;
      midMat.transparent = tr;
      midMat.opacity = a;
      deepMat.transparent = tr;
      deepMat.opacity = a;
      smokeMat.transparent = tr;
      smokeMat.opacity = a * 0.92;
    },
  };
}

export interface PixelOrbClusterHandle {
  root: THREE.Group;
  update: (
    age: number,
    scale: number,
    tailDirX?: number,
    tailDirY?: number,
    tailDirZ?: number,
    tailStretch?: number,
  ) => void;
}

/**
 * Builds a lively, sizzling projectile cluster made of SMALL round orbs ("小圆球") —
 * compact blazing core bead + orbiting boiling mid-beads + tapering comet-tail micro-beads!
 * Replaces single giant smooth `meteorGeo` beachballs everywhere!
 */
export function createPixelOrbCluster(
  parent: THREE.Object3D,
  microOrbGeo: THREE.BufferGeometry,
  mats: PixelOrbPaletteMats,
  opts?: { beadCount?: number; tailCount?: number; clusterRadius?: number; beadSize?: number },
): PixelOrbClusterHandle {
  const beadCount = opts?.beadCount ?? 7;
  const tailCount = opts?.tailCount ?? 4;
  const clusterR = opts?.clusterRadius ?? 0.34;
  const beadSize = opts?.beadSize ?? 0.65;

  const root = new THREE.Group();
  const heart = new THREE.Mesh(microOrbGeo, mats.coreMat);
  root.add(heart);

  const satSpecs: {
    mesh: THREE.Mesh;
    az: number;
    el: number;
    rMul: number;
    sc: number;
    spd: number;
    ph: number;
  }[] = [];
  for (let i = 0; i < beadCount; i++) {
    const mat = i < 2 ? mats.coreMat : i < beadCount - 2 ? mats.midMat : mats.deepMat;
    const m = new THREE.Mesh(microOrbGeo, mat);
    root.add(m);
    satSpecs.push({
      mesh: m,
      az: (i / beadCount) * Math.PI * 2 + rnd(-0.25, 0.25),
      el: rnd(-0.75, 0.75),
      rMul: rnd(0.55, 1.05),
      sc: beadSize * rnd(0.48, 0.86),
      spd: rnd(4.5, 9.5) * randSign(),
      ph: rnd(0, Math.PI * 2),
    });
  }

  const tailSpecs: {
    mesh: THREE.Mesh;
    step: number;
    latX: number;
    latY: number;
    sc: number;
    ph: number;
  }[] = [];
  for (let i = 0; i < tailCount; i++) {
    const t = (i + 1) / (tailCount + 1);
    const mat = i === 0 ? mats.midMat : i < tailCount - 1 ? mats.deepMat : mats.smokeMat;
    const m = new THREE.Mesh(microOrbGeo, mat);
    root.add(m);
    tailSpecs.push({
      mesh: m,
      step: t,
      latX: rnd(-0.22, 0.22),
      latY: rnd(-0.2, 0.2),
      sc: beadSize * (0.72 - t * 0.44),
      ph: rnd(0, Math.PI * 2),
    });
  }

  parent.add(root);

  return {
    root,
    update: (age, scale, tailDirX = 0, tailDirY = 0, tailDirZ = 1, tailStretch = 1.1) => {
      const s = Math.max(0.01, scale);
      const heartPulse = beadSize * (0.88 + 0.14 * Math.sin(age * 18));
      heart.scale.setScalar(heartPulse * s);

      for (const b of satSpecs) {
        const ang = b.az + age * b.spd;
        const bob = Math.sin(age * 11 + b.ph) * 0.18;
        const rr = clusterR * b.rMul * (0.85 + 0.22 * Math.cos(age * 9 + b.ph)) * s;
        const ce = Math.cos(b.el + bob);
        b.mesh.position.set(
          Math.cos(ang) * ce * rr,
          Math.sin(b.el + bob) * rr,
          Math.sin(ang) * ce * rr,
        );
        const pulse = b.sc * (0.82 + 0.26 * Math.sin(age * 15 + b.ph)) * s;
        b.mesh.scale.setScalar(pulse);
      }

      for (const tl of tailSpecs) {
        const dist = tl.step * tailStretch * s;
        const wig = Math.sin(age * 16 + tl.ph) * 0.14 * s;
        tl.mesh.position.set(
          tailDirX * dist + (tl.latX * s + wig * 0.6),
          tailDirY * dist + (tl.latY * s + wig),
          tailDirZ * dist + (tl.latX * s - wig * 0.5),
        );
        const tsc = tl.sc * (0.78 + 0.28 * Math.sin(age * 14 + tl.ph)) * s;
        tl.mesh.scale.setScalar(Math.max(0.02, tsc));
      }
    },
  };
}

export interface PixelFlameColumnHandle {
  root: THREE.Group;
  update: (age: number, maxH: number, baseR: number, envelope: number, spinSign: number) => void;
}

/**
 * Builds an organic, billowing, rising column of SMALL round flame/smoke orbs ("小圆球火焰柱")!
 * Wide roaring bright puffs at the ground base -> swirling S-curved climbing mid puffs ->
 * tapering, separating flickering flame tips & ash beads at the top (ZERO flat chopped cones!).
 */
export function createPixelFlameColumn(
  parent: THREE.Object3D,
  microOrbGeo: THREE.BufferGeometry,
  mats: PixelOrbPaletteMats,
  opts?: { puffCount?: number; includeSmokeTips?: boolean; riseSpeed?: number },
): PixelFlameColumnHandle {
  const puffCount = opts?.puffCount ?? 18;
  const includeSmokeTips = opts?.includeSmokeTips ?? true;
  const riseSpeed = opts?.riseSpeed ?? 1.45;
  const root = new THREE.Group();

  const puffs: {
    mesh: THREE.Mesh;
    u0: number;
    ang0: number;
    rFrac: number;
    scMul: number;
    swirlSpd: number;
    wobPh: number;
    tier: 0 | 1 | 2 | 3; // 0=core base, 1=mid bright, 2=outer flame, 3=rising tip/smoke
  }[] = [];

  for (let i = 0; i < puffCount; i++) {
    const frac = i / puffCount;
    const tier: 0 | 1 | 2 | 3 =
      frac < 0.24 ? 0 : frac < 0.58 ? 1 : frac < 0.84 ? 2 : 3;
    const mat =
      tier === 0
        ? mats.coreMat
        : tier === 1
          ? mats.midMat
          : tier === 2
            ? mats.deepMat
            : includeSmokeTips
              ? mats.smokeMat
              : mats.deepMat;
    const m = new THREE.Mesh(microOrbGeo, mat);
    root.add(m);
    puffs.push({
      mesh: m,
      u0: frac,
      ang0: i * 2.39996 + rnd(-0.2, 0.2), // Golden-angle spiral distribution so zero ring stacking!
      rFrac: tier === 0 ? rnd(0.08, 0.55) : rnd(0.18, 0.88),
      scMul: tier === 0 ? rnd(1.05, 1.45) : tier === 1 ? rnd(0.85, 1.25) : tier === 2 ? rnd(0.65, 1.05) : rnd(0.45, 0.85),
      swirlSpd: rnd(2.2, 4.8),
      wobPh: rnd(0, Math.PI * 2),
      tier,
    });
  }

  parent.add(root);

  return {
    root,
    update: (age, maxH, baseR, envelope, spinSign) => {
      const env = Math.max(0, envelope);
      root.visible = env > 0.03;
      if (!root.visible) return;
      for (const pf of puffs) {
        // Continuous upward climbing cycle so flame puffs genuinely boil & rise!
        const u = (pf.u0 + age * riseSpeed * (0.72 + pf.tier * 0.16)) % 1;
        // Organic taper: fat billowing base -> graceful slimming waist -> fluttering separated flame tips!
        const widthProfile =
          u < 0.22
            ? 0.72 + (u / 0.22) * 0.34
            : Math.max(0.16, 1.06 - Math.pow((u - 0.22) / 0.78, 1.18) * 0.88);
        // Living S-curve meander so column NEVER looks like a stiff vertical ruler pipe!
        const swayX = Math.sin(u * 4.8 - age * 5.2 + pf.wobPh * 0.35) * baseR * 0.42 * Math.pow(u, 1.2);
        const swayZ = Math.cos(u * 4.2 - age * 4.6 + pf.wobPh * 0.45) * baseR * 0.42 * Math.pow(u, 1.2);
        const ang = pf.ang0 + (age * pf.swirlSpd + u * 5.5) * spinSign;
        // Top tip beads scatter outward organically like licking sparks/smoke
        const scatter = u > 0.74 ? ((u - 0.74) / 0.26) * baseR * 0.65 : 0;
        const rr = (baseR * widthProfile * pf.rFrac + scatter) * (0.6 + 0.4 * env);
        const py = u * maxH * env;

        // Thermal zone material assignment (zero allocation!): hot white-yellow core at base ->
        // vivid mid flame climbing center -> deep scarlet flame tongues -> curling ash tips at top!
        pf.mesh.material =
          u < 0.26
            ? mats.coreMat
            : u < 0.62
              ? mats.midMat
              : u < 0.84
                ? mats.deepMat
                : includeSmokeTips
                  ? mats.smokeMat
                  : mats.deepMat;
        pf.mesh.position.set(
          Math.cos(ang) * rr + swayX,
          py,
          Math.sin(ang) * rr + swayZ,
        );
        // Smooth birth at ground, plump billowing body, tapering shrink to zero at top (ZERO flat top!)
        const birth = Math.min(1, u / 0.14);
        const tipFade = Math.max(0, 1 - Math.pow(Math.max(0, (u - 0.56) / 0.44), 1.35));
        const sc = baseR * 1.15 * pf.scMul * birth * tipFade * (0.55 + 0.5 * env);
        pf.mesh.visible = sc > 0.03;
        if (pf.mesh.visible) {
          pf.mesh.scale.set(sc, sc * (1.05 + 0.25 * u), sc);
        }
      }
    },
  };
}

function particleKindForType(t: PokemonType18): (typeof PARTICLE_KIND)[keyof typeof PARTICLE_KIND] {
  switch (t) {
    case 'fire':
      return PARTICLE_KIND.FIRE;
    case 'water':
      return PARTICLE_KIND.WATER;
    case 'ice':
      return PARTICLE_KIND.ICE;
    case 'electric':
      return PARTICLE_KIND.ELECTRIC;
    case 'poison':
      return PARTICLE_KIND.POISON;
    case 'grass':
    case 'bug':
      return PARTICLE_KIND.LEAF;
    case 'psychic':
    case 'ghost':
      return PARTICLE_KIND.PSYCHIC;
    case 'rock':
    case 'steel':
      return PARTICLE_KIND.ROCK;
    case 'ground':
      return PARTICLE_KIND.EARTH;
    default:
      return PARTICLE_KIND.ENERGY;
  }
}

/**
 * 1. CROSS-TYPE FANG CHOMP (`crunch`, `bite`, `fire_fang`, `ice_fang`, `thunder_fang`, `poison_fang`, `psychic_fangs`, `jaw_lock`)
 *    Sculpted upper & lower hinged jagged 3D jaws materialize wide around the target and SNAP violently shut
 *    with elemental fang aura & shock-sparks!
 */
export function buildFangChompVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, to, groundAtTo, yaw, scaleBoost, colBright, colMid, colDeep, skillType, styleProfile, geos } = ctx;
  const duration = (1.38 + Math.min(0.85, Math.max(0, scaleBoost - 1) * 0.35)) * styleProfile.durationScale;

  const toothMat = ctx.makeLambertMat(0xfffaf0, colMid, 0.45);
  const auraMat = ctx.makeElementalStreamMat({
    mode: 5,
    coreHex: colBright,
    midHex: colMid,
    deepHex: colDeep,
    wobble: 0.05,
    additive: true,
    opacity: 0.88,
  });

  const jawCenterY = groundAtTo + 1.05 * Math.min(1.5, scaleBoost);
  const upperJaw = new THREE.Group();
  const lowerJaw = new THREE.Group();
  upperJaw.position.set(to.x, jawCenterY, to.z);
  lowerJaw.position.set(to.x, jawCenterY, to.z);
  const jawYaw = yaw + rnd(-0.35, 0.35);
  const jawRoll = rnd(-0.22, 0.22);
  upperJaw.rotation.set(0, jawYaw, jawRoll);
  lowerJaw.rotation.set(0, jawYaw, jawRoll);

  // Build 5 asymmetrical jagged fangs on upper & lower arches (outer canines longer!)
  const fangSpecs = [
    { x: -0.92, z: -0.15, h: 1.05, r: 0.22 },
    { x: -0.48, z: 0.28, h: 1.32, r: 0.26 },
    { x: 0.0, z: 0.42, h: 0.88, r: 0.2 },
    { x: 0.48, z: 0.28, h: 1.32, r: 0.26 },
    { x: 0.92, z: -0.15, h: 1.05, r: 0.22 },
  ];
  for (const fs of fangSpecs) {
    const ut = new THREE.Mesh(geos.spikeGeo, toothMat);
    ut.position.set(fs.x * scaleBoost, 0.1 * scaleBoost, fs.z * scaleBoost);
    ut.rotation.set(Math.PI, 0, rnd(-0.08, 0.08));
    ut.scale.set(fs.r * scaleBoost, fs.h * scaleBoost, fs.r * scaleBoost);
    upperJaw.add(ut);

    const lt = new THREE.Mesh(geos.spikeGeo, toothMat);
    lt.position.set(fs.x * scaleBoost * 0.92, -0.1 * scaleBoost, fs.z * scaleBoost * 0.92);
    lt.rotation.set(0, 0, rnd(-0.08, 0.08));
    lt.scale.set(fs.r * 0.92 * scaleBoost, fs.h * 0.94 * scaleBoost, fs.r * 0.92 * scaleBoost);
    lowerJaw.add(lt);
  }

  // Elemental energy ridge behind fangs
  const upperArc = new THREE.Mesh(geos.crescentSlashGeo, auraMat);
  upperArc.position.set(0, 0.25 * scaleBoost, 0.2 * scaleBoost);
  upperArc.scale.setScalar(1.35 * scaleBoost);
  upperJaw.add(upperArc);
  const lowerArc = new THREE.Mesh(geos.crescentSlashGeo, auraMat);
  lowerArc.position.set(0, -0.25 * scaleBoost, 0.2 * scaleBoost);
  lowerArc.scale.setScalar(1.25 * scaleBoost);
  lowerJaw.add(lowerArc);

  const biteShred = new THREE.Mesh(geos.raggedBandGeo, auraMat);
  biteShred.position.set(to.x, groundAtTo + 0.35, to.z);
  biteShred.visible = false;
  group.add(upperJaw, lowerJaw, biteShred);

  const lightIndex = ctx.claimLight(colMid, 15);
  const pKind = particleKindForType(skillType);
  let chomped = false;

  return {
    duration,
    lightIndex,
    update: (_dt, age, p) => {
      const fade = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
      ctx.syncStreamMat(auraMat, age * 2.0, fade * 0.88);
      toothMat.opacity = fade;

      const openGap = 1.65 * scaleBoost;
      if (p < 0.32) {
        // Jaws materialize & yawn wide open (tension!)
        const tp = smooth01(p / 0.32);
        upperJaw.position.y = jawCenterY + (0.4 + tp * openGap * 0.75);
        lowerJaw.position.y = jawCenterY - (0.35 + tp * openGap * 0.55);
        upperJaw.rotation.x = -0.35 * tp;
        lowerJaw.rotation.x = 0.32 * tp;
        const sc = 0.4 + tp * 0.65;
        upperJaw.scale.setScalar(sc);
        lowerJaw.scale.setScalar(sc);
        ctx.addFovPunch(-0.18 * tp);
      } else if (p < 0.52) {
        // Violent snapping chomp!
        const cp = smooth01((p - 0.32) / 0.2);
        upperJaw.position.y = jawCenterY + openGap * 0.75 * (1 - cp) + 0.12;
        lowerJaw.position.y = jawCenterY - openGap * 0.55 * (1 - cp) - 0.12;
        upperJaw.rotation.x = -0.35 * (1 - cp) + 0.12 * cp;
        lowerJaw.rotation.x = 0.32 * (1 - cp) - 0.12 * cp;
        upperJaw.scale.setScalar(1.05);
        lowerJaw.scale.setScalar(1.05);
        if (cp > 0.72 && !chomped) {
          chomped = true;
          ctx.addShake(0.62);
          ctx.addFovPunch(0.46);
          particles.spawnBurst({
            x: to.x,
            y: jawCenterY,
            z: to.z,
            kind: pKind,
            count: 20,
            speedMin: 4.0,
            speedMax: 11.5,
            upBias: 2.2,
            spread: 1.5,
            radiusMin: 0.09,
            radiusMax: 0.2,
            lifeMin: 0.65,
            lifeMax: 1.4,
            palette: [0xffffff, colBright, colMid, colDeep],
          });
        }
      } else {
        // Trembling jaw clamp hold -> dissolve
        const vib = Math.sin(age * 42) * 0.05 * fade;
        upperJaw.position.y = jawCenterY + 0.12 + vib;
        lowerJaw.position.y = jawCenterY - 0.12 - vib;
        upperJaw.scale.setScalar(1.05 * (0.65 + 0.35 * fade));
        lowerJaw.scale.setScalar(1.05 * (0.65 + 0.35 * fade));

        const bp = Math.min(1, (p - 0.48) / 0.48);
        biteShred.visible = bp < 1;
        biteShred.rotation.y = jawYaw + age * 2.2;
        biteShred.scale.set((0.7 + easeOutCubic(bp) * 2.6) * scaleBoost, 0.85 * scaleBoost * Math.sin(bp * Math.PI), (0.6 + easeOutCubic(bp) * 2.2) * scaleBoost);
      }

      if (lightIndex >= 0) {
        const pl = ctx.lights[lightIndex];
        pl.position.set(to.x, jawCenterY + 0.4, to.z);
        pl.intensity = Math.sin(p * Math.PI) * 3.8 * scaleBoost;
      }
    },
  };
}

/**
 * 2. CROSS-TYPE LIFE SIPHON (`giga_drain`, `mega_drain`, `absorb`, `leech_life`, `draining_kiss`, `horn_leech`, `oblivion_wing`)
 *    Luminous undulating tendrils reach out to the target, then a shimmering ribbon of glowing life-orbs
 *    streams BACKWARD from target INTO the caster while surrounding the caster in gentle healing motes!
 */
export function buildLifeSiphonVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, from, to, muzzle, groundAtTo, perpX, perpZ, scaleBoost, colBright, colMid, colDeep, styleProfile, geos } = ctx;
  const duration = (1.95 + Math.min(1.0, Math.max(0, scaleBoost - 1) * 0.45)) * styleProfile.durationScale;

  const tendrilMat = ctx.makeElementalStreamMat({
    mode: 3,
    coreHex: 0xffffff,
    midHex: colBright,
    deepHex: colMid,
    wobble: 0.06,
    additive: true,
    opacity: 0.78,
  });
  const orbMat = ctx.makeBasicMat(colBright, 0.94, true);
  const healMat = ctx.makeElementalStreamMat({
    mode: 5,
    coreHex: 0xffffff,
    midHex: colBright,
    deepHex: colDeep,
    wobble: 0.04,
    additive: true,
    opacity: 0.72,
  });

  // 14 glowing life-energy spheres flowing BACKWARD (to -> from) along randomized wavy sine curves!
  const orbCount = Math.floor(rnd(13, 18));
  const orbs: { mesh: THREE.Mesh; delay: number; latAmp: number; arcH: number; freq: number; sc: number }[] = [];
  for (let i = 0; i < orbCount; i++) {
    const m = new THREE.Mesh(geos.meteorGeo, orbMat);
    m.visible = false;
    group.add(m);
    orbs.push({
      mesh: m,
      delay: 0.14 + (i / orbCount) * 0.48 + rnd(-0.02, 0.02),
      latAmp: rnd(-1.45, 1.45) * scaleBoost,
      arcH: rnd(0.45, 1.85) * scaleBoost,
      freq: rnd(1.5, 3.2),
      sc: rnd(0.14, 0.3) * scaleBoost,
    });
  }

  // 3 undulating siphon ribbons bridging target -> caster
  const ribbons: { mesh: THREE.Mesh; lat: number; hOff: number; roll: number }[] = [];
  for (let i = 0; i < 3; i++) {
    const rm = new THREE.Mesh(geos.windRibbonGeo, tendrilMat);
    group.add(rm);
    ribbons.push({
      mesh: rm,
      lat: (i - 1) * 0.45 * scaleBoost,
      hOff: 0.6 + i * 0.28,
      roll: (i - 1) * 0.75,
    });
  }

  // Swirling healing mist skirt wrapping around the CASTER as drained vitality returns!
  const casterHealMist = new THREE.Mesh(geos.raggedBandGeo, healMat);
  casterHealMist.position.set(from.x, ctx.groundAtFrom + 0.15, from.z);
  casterHealMist.visible = false;
  group.add(casterHealMist);

  const lightIndex = ctx.claimLight(colBright, 15);
  let emitAcc = 0;

  return {
    duration,
    lightIndex,
    update: (dt, age, p) => {
      const fade = p > 0.76 ? Math.max(0, 1 - (p - 0.76) / 0.24) : 1;
      ctx.syncStreamMat(tendrilMat, -age * 2.4, fade * 0.72);
      ctx.syncStreamMat(healMat, age * 1.5, fade * 0.7);

      const bridgeLen = Math.max(1.2, to.distanceTo(muzzle));
      for (const rb of ribbons) {
        rb.mesh.visible = p > 0.06 && fade > 0.05;
        TMP_A.lerpVectors(muzzle, to, 0.5);
        rb.mesh.position.set(TMP_A.x + perpX * rb.lat, Math.max(TMP_A.y, groundAtTo + rb.hOff), TMP_A.z + perpZ * rb.lat);
        rb.mesh.rotation.set(0, ctx.yaw + Math.PI * 0.5, rb.roll + Math.sin(age * 4 + rb.lat) * 0.2);
        rb.mesh.scale.set(bridgeLen * Math.sin(Math.min(1, p * 1.3) * Math.PI * 0.5), 0.55 * scaleBoost * Math.sin(p * Math.PI), 1);
      }

      // Orbs stream REVERSE: target -> caster!
      for (const o of orbs) {
        const op = (p - o.delay) / 0.44;
        if (op >= 0 && op <= 1) {
          const s = smooth01(op);
          const sway = Math.sin(op * Math.PI * o.freq) * o.latAmp * Math.sin(op * Math.PI);
          o.mesh.visible = true;
          o.mesh.position.set(
            THREE.MathUtils.lerp(to.x, from.x, s) + perpX * sway,
            THREE.MathUtils.lerp(groundAtTo + 0.65, from.y + 0.65, s) + Math.sin(op * Math.PI) * o.arcH,
            THREE.MathUtils.lerp(to.z, from.z, s) + perpZ * sway,
          );
          o.mesh.scale.setScalar(o.sc * (0.55 + 0.55 * Math.sin(op * Math.PI)));
        } else {
          o.mesh.visible = false;
        }
      }
      orbMat.opacity = fade * 0.94;

      const healP = Math.max(0, (p - 0.35) / 0.65);
      casterHealMist.visible = healP > 0.02 && fade > 0.04;
      if (casterHealMist.visible) {
        casterHealMist.position.set(from.x, ctx.groundAtFrom + 0.14, from.z);
        casterHealMist.rotation.y = age * 2.8 * ctx.castSpinSign;
        casterHealMist.scale.set((0.85 + healP * 0.85) * scaleBoost, (0.75 + Math.sin(healP * Math.PI) * 1.35) * scaleBoost, (0.85 + healP * 0.85) * scaleBoost);
      }

      emitAcc += dt;
      if (p > 0.16 && p < 0.82 && emitAcc >= 0.07) {
        emitAcc = 0;
        const emitPos = p > 0.48 ? from : to;
        const emitY = p > 0.48 ? ctx.groundAtFrom + 0.9 : groundAtTo + 0.7;
        particles.spawnBurst({
          x: emitPos.x + rnd(-0.9, 0.9),
          y: emitY,
          z: emitPos.z + rnd(-0.9, 0.9),
          kind: PARTICLE_KIND.ENERGY,
          count: 4,
          speedMin: 1.2,
          speedMax: 3.4,
          upBias: 3.2,
          spread: 1.0,
          radiusMin: 0.08,
          radiusMax: 0.16,
          lifeMin: 0.85,
          lifeMax: 1.7,
          palette: [0xffffff, colBright, colMid],
        });
      }

      if (lightIndex >= 0) {
        const pl = ctx.lights[lightIndex];
        pl.position.lerpVectors(to, from, Math.max(0, Math.min(1, (p - 0.25) / 0.65)));
        pl.position.y += 1.4;
        pl.intensity = Math.sin(p * Math.PI) * 3.4 * scaleBoost;
      }
    },
  };
}

/**
 * 3. UNIVERSAL STATUS / WEATHER / HEAL / BARRIER / BUFF / HEX RITUAL (all 270 Status moves!)
 *    Gives Sunny Day / Rain Dance / Sandstorm / Snowscape / Swords Dance / Protect / Heal Bell / Will-O-Wisp
 *    distinctive, immediately readable 3D visual ceremonies!
 */
export function buildStatusAuraRitualVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, from, to, groundAtFrom, groundAtTo, scaleBoost, colBright, colMid, colDeep, skillId, styleProfile, geos } = ctx;
  const sub = styleProfile.subStyle;
  const duration = (sub === 'status_weather' ? 2.25 : 1.75) * styleProfile.durationScale;
  const anchor = sub === 'status_hex' ? to : from;
  const anchorY = sub === 'status_hex' ? groundAtTo : groundAtFrom;

  const ribbonMat = ctx.makeElementalStreamMat({
    mode: sub === 'status_hex' ? 6 : 5,
    coreHex: colBright,
    midHex: colMid,
    deepHex: colDeep,
    wobble: 0.06,
    additive: sub !== 'status_hex',
    opacity: 0.84,
  });

  const lightIndex = ctx.claimLight(colMid, 16);
  let emitAcc = 0;

  if (sub === 'status_weather') {
    // Towering skyward atmospheric summoning beacon made of rising luminous small pixel orbs!
    const beaconMats = createPixelOrbPaletteMats(ctx.makeBasicMat, ctx.makeLambertMat, colBright, colMid, colDeep, colMid);
    const beaconCol = createPixelFlameColumn(group, geos.microOrbGeo, beaconMats, {
      puffCount: 16,
      includeSmokeTips: false,
      riseSpeed: 1.55,
    });
    beaconCol.root.position.set(anchor.x, anchorY + 0.1, anchor.z);
    const skyCrown = new THREE.Mesh(geos.raggedBandGeo, ribbonMat);
    skyCrown.position.set(anchor.x, anchorY + 4.8 * Math.min(1.6, scaleBoost), anchor.z);
    const motes: { mesh: THREE.Mesh; phase: number; rad: number; speed: number }[] = [];
    const moteMat = ctx.makeBasicMat(colBright, 0.92, true);
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(geos.microOrbGeo, moteMat);
      group.add(m);
      motes.push({ mesh: m, phase: rnd(0, Math.PI * 2), rad: rnd(0.9, 2.8) * scaleBoost, speed: rnd(2.2, 5.2) });
    }
    group.add(skyCrown);

    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        const fade = p > 0.74 ? Math.max(0, 1 - (p - 0.74) / 0.26) : 1;
        const env = Math.sin(p * Math.PI);
        ctx.syncStreamMat(ribbonMat, age * 1.8, fade * 0.84);
        beaconMats.setFade(fade);

        beaconCol.update(
          age,
          (1.6 + smooth01(Math.min(1, p * 1.4)) * 5.8) * Math.min(1.5, scaleBoost),
          (0.68 + env * 0.65) * scaleBoost,
          Math.min(1, env * 1.25) * fade,
          ctx.castSpinSign,
        );

        skyCrown.rotation.y = -age * 1.8 * ctx.castSpinSign;
        skyCrown.scale.set((1.4 + p * 3.8) * scaleBoost, (0.9 + env * 1.5) * scaleBoost, (1.4 + p * 3.8) * scaleBoost);

        for (const mt of motes) {
          const ang = mt.phase + age * mt.speed * ctx.castSpinSign;
          mt.mesh.position.set(anchor.x + Math.cos(ang) * mt.rad, anchorY + 0.4 + p * 6.5 * Math.min(1.5, scaleBoost), anchor.z + Math.sin(ang) * mt.rad);
          mt.mesh.scale.setScalar(0.42 * scaleBoost * fade);
        }
        moteMat.opacity = fade * 0.92;

        emitAcc += dt;
        if (p < 0.82 && emitAcc >= 0.06) {
          emitAcc = 0;
          particles.spawnBurst({
            x: anchor.x + rnd(-1.5, 1.5) * scaleBoost,
            y: anchorY + 0.8,
            z: anchor.z + rnd(-1.5, 1.5) * scaleBoost,
            kind: PARTICLE_KIND.ENERGY,
            count: 5,
            speedMin: 2.2,
            speedMax: 5.5,
            upBias: 6.2,
            spread: 1.2,
            radiusMin: 0.09,
            radiusMax: 0.18,
            lifeMin: 1.0,
            lifeMax: 2.0,
            palette: [colBright, colMid, colDeep],
          });
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(anchor.x, anchorY + 3.2, anchor.z);
          ctx.lights[lightIndex].intensity = env * 4.5 * scaleBoost;
        }
      },
    };
  }

  if (sub === 'status_barrier') {
    // Faceted translucent crystal hex shield dome assembling smoothly around the caster!
    const domeMat = ctx.makeElementalStreamMat({
      mode: 4,
      coreHex: 0xffffff,
      midHex: colBright,
      deepHex: colMid,
      wobble: 0.02,
      additive: true,
      opacity: 0.62,
    });
    const dome = new THREE.Mesh(geos.meteorGeo, domeMat);
    dome.position.set(anchor.x, anchorY + 1.15, anchor.z);
    const guardArcs: { mesh: THREE.Mesh; tilt: number; speed: number }[] = [];
    for (let i = 0; i < 3; i++) {
      const ga = new THREE.Mesh(geos.crescentSlashGeo, ribbonMat);
      ga.position.set(anchor.x, anchorY + 0.75 + i * 0.45, anchor.z);
      group.add(ga);
      guardArcs.push({ mesh: ga, tilt: (i - 1) * 0.48, speed: (i % 2 === 0 ? 1 : -1) * (3.2 + i * 0.9) });
    }
    group.add(dome);

    return {
      duration,
      lightIndex,
      update: (_dt, age, p) => {
        const rise = smooth01(Math.min(1, p / 0.28));
        const fade = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
        ctx.syncStreamMat(domeMat, age * 1.4, fade * 0.56);
        ctx.syncStreamMat(ribbonMat, age * 1.8, fade * 0.82);

        dome.scale.setScalar((0.35 + rise * 1.48) * scaleBoost * (0.85 + 0.15 * fade));
        dome.rotation.y = age * 1.2;
        for (const ga of guardArcs) {
          ga.mesh.rotation.set(ga.tilt, age * ga.speed, ga.tilt * 0.6);
          ga.mesh.scale.setScalar((0.65 + rise * 1.25) * scaleBoost * fade);
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(anchor.x, anchorY + 1.5, anchor.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.0 * scaleBoost;
        }
      },
    };
  }

  if (sub === 'status_buff') {
    // Swords Dance -> orbiting spinning radiant swords! Other buffs -> twin spiraling power ribbons!
    const isSwords = skillId.includes('sword');
    const itemCount = isSwords ? 6 : 4;
    const itemMat = ctx.makeBasicMat(colBright, 0.94, true);
    const items: { mesh: THREE.Mesh; phase: number; hOff: number }[] = [];
    for (let i = 0; i < itemCount; i++) {
      const m = new THREE.Mesh(isSwords ? geos.spikeGeo : geos.crescentSlashGeo, isSwords ? itemMat : ribbonMat);
      group.add(m);
      items.push({ mesh: m, phase: (i / itemCount) * Math.PI * 2, hOff: 0.45 + (i % 3) * 0.45 });
    }
    const baseMist = new THREE.Mesh(geos.raggedBandGeo, ribbonMat);
    baseMist.position.set(anchor.x, anchorY + 0.14, anchor.z);
    group.add(baseMist);

    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        const fade = p > 0.74 ? Math.max(0, 1 - (p - 0.74) / 0.26) : 1;
        const rise = smooth01(Math.min(1, p / 0.32));
        ctx.syncStreamMat(ribbonMat, age * 2.0, fade * 0.85);
        itemMat.opacity = fade * 0.94;

        baseMist.rotation.y = age * 3.2 * ctx.castSpinSign;
        baseMist.scale.set((0.8 + rise * 1.4) * scaleBoost, (0.6 + Math.sin(p * Math.PI) * 1.4) * scaleBoost, (0.8 + rise * 1.4) * scaleBoost);

        for (let i = 0; i < items.length; i++) {
          const it = items[i];
          const ang = it.phase + age * (isSwords ? 5.8 : 4.2) * ctx.castSpinSign;
          const r = (0.75 + Math.sin(p * Math.PI) * 0.95) * scaleBoost;
          it.mesh.position.set(anchor.x + Math.cos(ang) * r, anchorY + it.hOff + p * 1.85 * scaleBoost, anchor.z + Math.sin(ang) * r);
          if (isSwords) {
            it.mesh.rotation.set(0.18, -ang, 0.25);
            it.mesh.scale.set(0.24 * scaleBoost * fade, 1.45 * scaleBoost * rise, 0.12 * scaleBoost * fade);
          } else {
            it.mesh.rotation.set(0.35, ang, -0.4);
            it.mesh.scale.setScalar((0.75 + rise * 0.75) * scaleBoost * fade);
          }
        }
        emitAcc += dt;
        if (p < 0.78 && emitAcc >= 0.07) {
          emitAcc = 0;
          particles.spawnBurst({
            x: anchor.x + rnd(-0.8, 0.8),
            y: anchorY + 0.5,
            z: anchor.z + rnd(-0.8, 0.8),
            kind: PARTICLE_KIND.ENERGY,
            count: 4,
            speedMin: 1.5,
            speedMax: 3.8,
            upBias: 4.5,
            spread: 0.9,
            radiusMin: 0.08,
            radiusMax: 0.15,
            lifeMin: 0.75,
            lifeMax: 1.45,
            palette: [0xffffff, colBright, colMid],
          });
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(anchor.x, anchorY + 1.8, anchor.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.5 * scaleBoost;
        }
      },
    };
  }

  // `status_heal` or `status_hex`: gentle ascending soothing light veils OR drifting cursed hex cloud enveloping target!
  const isHex = sub === 'status_hex';
  const veilCount = 4;
  const veils: { mesh: THREE.Mesh; ox: number; oz: number; yawA: number; h: number }[] = [];
  for (let i = 0; i < veilCount; i++) {
    const vm = new THREE.Mesh(geos.windRibbonGeo, ribbonMat);
    group.add(vm);
    const a = rnd(0, Math.PI * 2);
    const rr = rnd(0.45, 1.55) * scaleBoost;
    veils.push({ mesh: vm, ox: Math.cos(a) * rr, oz: Math.sin(a) * rr, yawA: a, h: rnd(1.8, 3.2) * scaleBoost });
  }
  const motesMat = ctx.makeBasicMat(colBright, 0.94, true);
  const motes: { mesh: THREE.Mesh; ox: number; oz: number; phase: number; rise: number }[] = [];
  for (let i = 0; i < 12; i++) {
    const m = new THREE.Mesh(isHex ? geos.billowGeo : geos.meteorGeo, motesMat);
    group.add(m);
    const a = rnd(0, Math.PI * 2);
    const rr = rnd(0.25, 2.0) * scaleBoost;
    motes.push({ mesh: m, ox: Math.cos(a) * rr, oz: Math.sin(a) * rr, phase: rnd(0, Math.PI * 2), rise: rnd(1.4, 3.2) * scaleBoost });
  }

  return {
    duration,
    lightIndex,
    update: (dt, age, p) => {
      const fade = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
      const env = Math.sin(p * Math.PI);
      ctx.syncStreamMat(ribbonMat, age * 1.4, fade * 0.78);
      motesMat.opacity = fade * 0.92;

      for (const v of veils) {
        v.mesh.position.set(anchor.x + v.ox, anchorY + v.h * 0.45, anchor.z + v.oz);
        v.mesh.rotation.set(0, v.yawA + age * (isHex ? -1.4 : 1.1), 0);
        v.mesh.scale.set(1.35 * scaleBoost, v.h * env, 1);
      }
      for (const m of motes) {
        m.mesh.position.set(
          anchor.x + m.ox + Math.sin(age * 3.2 + m.phase) * 0.45,
          anchorY + 0.3 + p * m.rise,
          anchor.z + m.oz + Math.cos(age * 2.8 + m.phase) * 0.45,
        );
        m.mesh.scale.setScalar((0.12 + 0.08 * Math.sin(age * 11 + m.phase)) * scaleBoost * fade);
      }
      emitAcc += dt;
      if (p < 0.8 && emitAcc >= 0.07) {
        emitAcc = 0;
        particles.spawnBurst({
          x: anchor.x + rnd(-1.1, 1.1) * scaleBoost,
          y: anchorY + 0.65,
          z: anchor.z + rnd(-1.1, 1.1) * scaleBoost,
          kind: isHex ? PARTICLE_KIND.POISON : PARTICLE_KIND.ENERGY,
          count: 4,
          speedMin: 1.0,
          speedMax: 2.8,
          upBias: 3.1,
          spread: 1.1,
          radiusMin: 0.08,
          radiusMax: 0.16,
          lifeMin: 0.9,
          lifeMax: 1.8,
          palette: [0xffffff, colBright, colMid],
        });
      }
      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(anchor.x, anchorY + 1.6, anchor.z);
        ctx.lights[lightIndex].intensity = env * 3.2 * scaleBoost;
      }
    },
  };
}

/**
 * 4. ICONIC SIGNATURE MOVE VARIANT ENGINE (`signature_strike`)
 *    Renders 20+ unmistakable move-specific physical silhouettes & choreographies across ALL 18 types:
 *    - `fire_blast_kanji` (大字爆炎 5-limb fiery kanji)
 *    - `volcanic_eruption` (喷火/喷烟 skyward magma caldera fountain)
 *    - `gold_coin_rain` (淘金潮 glittering golden coin cascade)
 *    - `anvil_slam` / `timber_smash` (巨力锤/重磅冲撞/木槌 colossal overhead slam)
 *    - `nuclear_explosion` (大爆炸 blinding flash + towering fiery mushroom cloud)
 *    - `tri_element_beam` (三重攻击 intertwined Fire + Ice + Electric triple streams)
 *    - `comet_dash` / `speed_dash` / `drill_horn` (闪焰冲锋/神速/超级角击 comet/drill plunge)
 *    - `petal_storm` / `pollen_burst` / `acid_mist` / `scald_steam` (swirling petal cyclone / billowing steam-acid cloud)
 *    - `star_volley` / `bubble_stream` / `seed_barrage` / `astral_barrage` / `gunk_boulder` (distinct arcing/floating projectiles)
 *    - `blade_cleave` / `x_scissor_cleave` / `toxic_stabs` / `leaf_boomerang` / `shadow_ambush` / `rapid_flurry` (sharp asymmetric slashes/boomerangs/flurry)
 *    - `melody_wave` / `abyssal_pulse` / `prism_starburst` / `play_rough_tumble` (harmonic waves / prism starburst / playful tumble)
 */
export function buildSignatureStrikeVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, from, to, muzzle, groundAtTo, dirX, dirZ, perpX, perpZ, yaw, scaleBoost, colBright, colMid, colDeep, skillType, styleProfile, geos } = ctx;
  const sub = styleProfile.subStyle;
  const pKind = particleKindForType(skillType);
  const lightIndex = ctx.claimLight(colMid, 17);

  // A. FIRE BLAST — Giant Blazing 5-Arm Kanji 「大」 sculpted from boiling SMALL flame orbs (ZERO rigid pipes!)
  if (sub === 'fire_blast_kanji') {
    const duration = 1.9 * styleProfile.durationScale;
    const orbMats = createPixelOrbPaletteMats(ctx.makeBasicMat, ctx.makeLambertMat, 0xfff8c5, 0xff6b1a, 0xc92a2a, 0x3b1d1d);
    const kanjiGroup = new THREE.Group();
    const armAngles = [0, Math.PI * 0.42, -Math.PI * 0.42, Math.PI * 0.78, -Math.PI * 0.78];
    const strokeBeads: { mesh: THREE.Mesh; basePos: THREE.Vector3; baseR: number; ph: number }[] = [];
    for (let i = 0; i < armAngles.length; i++) {
      const ang = armAngles[i];
      const steps = i === 0 ? 4 : 5;
      const len = i === 0 ? 1.25 : 1.72;
      for (let k = 0; k < steps; k++) {
        const u = k / Math.max(1, steps - 1);
        const mat = u < 0.35 ? orbMats.coreMat : u < 0.75 ? orbMats.midMat : orbMats.deepMat;
        const m = new THREE.Mesh(geos.microOrbGeo, mat);
        const d = u * len;
        const bx = -Math.sin(ang) * d;
        const by = Math.cos(ang) * d;
        const basePos = new THREE.Vector3(bx, by, rnd(-0.12, 0.12));
        m.position.copy(basePos);
        kanjiGroup.add(m);
        strokeBeads.push({ mesh: m, basePos, baseR: (1.05 - u * 0.48) * rnd(0.88, 1.12), ph: rnd(0, Math.PI * 2) });
      }
    }
    const burstPuffs: { mesh: THREE.Mesh; a: number; r: number; h: number }[] = [];
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(geos.microOrbGeo, i % 3 === 0 ? orbMats.coreMat : i % 3 === 1 ? orbMats.midMat : orbMats.deepMat);
      m.visible = false;
      group.add(m);
      burstPuffs.push({ mesh: m, a: (i / 12) * Math.PI * 2 + rnd(-0.2, 0.2), r: rnd(1.4, 3.0) * scaleBoost, h: rnd(0.4, 1.8) * scaleBoost });
    }
    group.add(kanjiGroup);
    let detonated = false;
    let emitAcc = 0;

    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        const fade = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
        orbMats.setFade(fade);

        const travelP = Math.min(1, p / 0.42);
        const ts = smooth01(travelP);
        kanjiGroup.position.lerpVectors(muzzle, to, ts);
        kanjiGroup.position.y = Math.max(kanjiGroup.position.y, groundAtTo + 1.15 * scaleBoost);
        kanjiGroup.rotation.set(Math.PI * 0.22 * (1 - ts) + Math.PI * 0.46 * ts, yaw, Math.sin(age * 9) * 0.08);
        const kSc = (0.45 + ts * 1.1 + Math.max(0, p - 0.42) * 0.55) * scaleBoost * fade;
        kanjiGroup.scale.setScalar(kSc);
        for (const sb of strokeBeads) {
          const pulse = sb.baseR * (0.85 + 0.22 * Math.sin(age * 16 + sb.ph));
          sb.mesh.position.set(sb.basePos.x, sb.basePos.y, sb.basePos.z + Math.sin(age * 13 + sb.ph) * 0.09);
          sb.mesh.scale.setScalar(pulse);
        }

        if (travelP >= 1 && !detonated) {
          detonated = true;
          ctx.addShake(0.54);
          ctx.addFovPunch(0.45);
          particles.spawnBurst({
            x: to.x,
            y: groundAtTo + 0.65,
            z: to.z,
            kind: PARTICLE_KIND.FIRE,
            count: 24,
            speedMin: 3.5,
            speedMax: 10.5,
            upBias: 4.2,
            spread: 1.8,
            radiusMin: 0.12,
            radiusMax: 0.24,
            lifeMin: 0.85,
            lifeMax: 1.7,
            palette: [0xfff8c5, 0xff922b, 0xe8590c, 0xc92a2a],
          });
        }
        if (p >= 0.38) {
          const bp = Math.min(1, (p - 0.38) / 0.6);
          const bs = easeOutCubic(bp);
          const env = Math.sin(bp * Math.PI);
          for (const pf of burstPuffs) {
            pf.mesh.visible = env > 0.05;
            pf.mesh.position.set(to.x + Math.cos(pf.a + age * 1.2) * pf.r * bs, groundAtTo + 0.25 + pf.h * bp, to.z + Math.sin(pf.a + age * 1.2) * pf.r * bs);
            pf.mesh.scale.setScalar(0.95 * scaleBoost * env);
          }
        }
        emitAcc += dt;
        if (p < 0.82 && emitAcc >= 0.06) {
          emitAcc = 0;
          particles.spawnBurst({
            x: kanjiGroup.position.x + rnd(-0.8, 0.8),
            y: kanjiGroup.position.y,
            z: kanjiGroup.position.z + rnd(-0.8, 0.8),
            kind: PARTICLE_KIND.FIRE,
            count: 4,
            speedMin: 1.5,
            speedMax: 4.5,
            upBias: 3.5,
            spread: 1.1,
            radiusMin: 0.1,
            radiusMax: 0.2,
            lifeMin: 0.65,
            lifeMax: 1.3,
            palette: [0xfff3b0, 0xff7b1c, 0xd9480f],
          });
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.copy(kanjiGroup.position).setY(kanjiGroup.position.y + 1.0);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 4.5 * scaleBoost;
        }
      },
    };
  }

  // B. VOLCANIC ERUPTION (`eruption`, `magma_drift`) — Billowing small-orb magma geyser + raining lava bombs!
  if (sub === 'volcanic_eruption') {
    const duration = 2.2 * styleProfile.durationScale;
    const orbMats = createPixelOrbPaletteMats(ctx.makeBasicMat, ctx.makeLambertMat, 0xfff3b0, 0xff5400, 0x991b1b, 0x2f252b);
    const bombMat = ctx.makeLambertMat(0x3f1d1d, 0xff5400, 0.9);
    const plume = createPixelFlameColumn(group, geos.microOrbGeo, orbMats, { puffCount: 24, includeSmokeTips: true, riseSpeed: 1.65 });
    plume.root.position.set(to.x, groundAtTo + 0.05, to.z);

    const bombs: { mesh: THREE.Mesh; tx: number; tz: number; peakH: number; delay: number; sc: number; landed: boolean }[] = [];
    const bombCount = Math.floor(rnd(10, 15));
    for (let i = 0; i < bombCount; i++) {
      const bm = new THREE.Mesh(geos.rockSlabGeo, bombMat);
      bm.visible = false;
      group.add(bm);
      const a = rnd(0, Math.PI * 2);
      const rr = rnd(1.1, 4.4) * scaleBoost;
      bombs.push({
        mesh: bm,
        tx: to.x + Math.cos(a) * rr,
        tz: to.z + Math.sin(a) * rr,
        peakH: rnd(4.2, 8.2) * Math.min(1.6, scaleBoost),
        delay: rnd(0.08, 0.42),
        sc: rnd(0.24, 0.48) * scaleBoost,
        landed: false,
      });
    }

    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        const fade = p > 0.74 ? Math.max(0, 1 - (p - 0.74) / 0.26) : 1;
        const env = Math.sin(p * Math.PI);
        orbMats.setFade(fade);
        plume.update(age, 5.4 * Math.min(1.5, scaleBoost), 1.15 * scaleBoost, env, ctx.castSpinSign);

        for (const b of bombs) {
          const bp = (p - b.delay) / 0.56;
          if (bp >= 0 && bp <= 1) {
            b.mesh.visible = true;
            const x = THREE.MathUtils.lerp(to.x, b.tx, bp);
            const z = THREE.MathUtils.lerp(to.z, b.tz, bp);
            const y = groundAtTo + 0.35 + Math.sin(bp * Math.PI) * b.peakH;
            b.mesh.position.set(x, y, z);
            b.mesh.rotation.x += dt * 7;
            b.mesh.rotation.z += dt * 5;
            b.mesh.scale.setScalar(b.sc);
          } else {
            b.mesh.visible = false;
            if (bp > 1 && !b.landed) {
              b.landed = true;
              ctx.addShake(0.32);
              particles.spawnBurst({
                x: b.tx,
                y: ctx.sampleGroundY(b.tx, b.tz) + 0.3,
                z: b.tz,
                kind: PARTICLE_KIND.FIRE,
                count: 6,
                speedMin: 2.0,
                speedMax: 6.5,
                upBias: 3.4,
                spread: 1.0,
                radiusMin: 0.1,
                radiusMax: 0.2,
                lifeMin: 0.7,
                lifeMax: 1.4,
                palette: [0xfff3b0, 0xff6b1a, 0x991b1b],
              });
            }
          }
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 2.8, to.z);
          ctx.lights[lightIndex].intensity = env * 4.8 * scaleBoost;
        }
      },
    };
  }

  // C. GOLD COIN RAIN (`make_it_rain`, `pay_day`) — Glittering spinning cascade of golden coins!
  if (sub === 'gold_coin_rain') {
    const duration = 2.05 * styleProfile.durationScale;
    const coinMat = ctx.makeLambertMat(0xffd43b, 0xf59f00, 0.72);
    const glintMat = ctx.makeBasicMat(0xfff9db, 0.95, true);
    const coinCount = Math.floor(rnd(32, 42));
    const coins: { mesh: THREE.Mesh; tx: number; tz: number; arcH: number; delay: number; spinX: number; spinY: number; sc: number; bounced: boolean }[] = [];
    for (let i = 0; i < coinCount; i++) {
      const cm = new THREE.Mesh(geos.unitCylGeo, i % 4 === 0 ? glintMat : coinMat);
      cm.visible = false;
      group.add(cm);
      const a = rnd(0, Math.PI * 2);
      const rr = Math.pow(Math.random(), 0.7) * rnd(0.5, 3.6) * scaleBoost;
      coins.push({
        mesh: cm,
        tx: to.x + Math.cos(a) * rr,
        tz: to.z + Math.sin(a) * rr,
        arcH: rnd(2.2, 4.9) * Math.min(1.6, scaleBoost),
        delay: rnd(0, 0.45),
        spinX: rnd(11, 20),
        spinY: rnd(9, 17),
        sc: rnd(0.14, 0.24) * scaleBoost,
        bounced: false,
      });
    }

    return {
      duration,
      lightIndex,
      update: (dt, _age, p) => {
        const fade = p > 0.76 ? Math.max(0, 1 - (p - 0.76) / 0.24) : 1;
        coinMat.opacity = fade;
        glintMat.opacity = fade * 0.95;

        for (const c of coins) {
          const cp = (p - c.delay) / 0.56;
          if (cp >= 0 && cp <= 1.2) {
            c.mesh.visible = fade > 0.05;
            const fly = Math.min(1, cp);
            const bounce = cp > 1 ? Math.abs(Math.sin((cp - 1) * Math.PI * 4)) * 0.65 * (1.2 - cp) * 5 : 0;
            const gy = ctx.sampleGroundY(c.tx, c.tz);
            c.mesh.position.set(
              THREE.MathUtils.lerp(muzzle.x, c.tx, fly),
              THREE.MathUtils.lerp(muzzle.y + 0.3, gy + 0.14, fly) + Math.sin(fly * Math.PI) * c.arcH + bounce,
              THREE.MathUtils.lerp(muzzle.z, c.tz, fly),
            );
            c.mesh.rotation.x += dt * c.spinX;
            c.mesh.rotation.y += dt * c.spinY;
            c.mesh.scale.set(c.sc, c.sc * 0.16, c.sc);
            if (fly >= 1 && !c.bounced) {
              c.bounced = true;
              particles.spawnBurst({
                x: c.tx,
                y: gy + 0.25,
                z: c.tz,
                kind: PARTICLE_KIND.ENERGY,
                count: 2,
                speedMin: 1.5,
                speedMax: 4.5,
                upBias: 2.6,
                spread: 0.8,
                radiusMin: 0.07,
                radiusMax: 0.13,
                lifeMin: 0.45,
                lifeMax: 0.9,
                palette: [0xffffff, 0xfff3bf, 0xffd43b],
              });
            }
          } else {
            c.mesh.visible = false;
          }
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 2.0, to.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.8 * scaleBoost;
        }
      },
    };
  }

  // D. OVERHEAD ANVIL / TIMBER SLAM (`gigaton_hammer`, `heavy_slam`, `wood_hammer`, `iron_head`, `body_slam`, `meteor_mash`)
  if (sub === 'anvil_slam' || sub === 'timber_smash') {
    const duration = 1.62 * styleProfile.durationScale;
    const isTimber = sub === 'timber_smash';
    const headMat = ctx.makeLambertMat(isTimber ? 0x6b4f35 : 0xcbd5e1, isTimber ? 0x2b8a3e : colMid, 0.42);
    const handleMat = ctx.makeLambertMat(isTimber ? 0x379944 : 0x475569, 0x000000, 0);
    const dustMat = ctx.makeElementalStreamMat({
      mode: 5,
      coreHex: 0xffffff,
      midHex: colBright,
      deepHex: colDeep,
      wobble: 0.07,
      additive: true,
      opacity: 0.88,
    });

    const slamGroup = new THREE.Group();
    const headMesh = new THREE.Mesh(isTimber ? geos.taperedCylGeo : geos.rockSlabGeo, headMat);
    headMesh.scale.set(isTimber ? 0.85 : 1.45, isTimber ? 2.4 : 1.15, isTimber ? 0.85 : 1.05);
    if (isTimber) headMesh.rotation.z = Math.PI * 0.5;
    const shaft = new THREE.Mesh(geos.unitCylGeo, handleMat);
    shaft.position.y = 1.2;
    shaft.scale.set(0.22, 2.2, 0.22);
    slamGroup.add(headMesh, shaft);
    const impactSkirt = new THREE.Mesh(geos.raggedBandGeo, dustMat);
    impactSkirt.position.set(to.x, groundAtTo + 0.16, to.z);
    impactSkirt.visible = false;
    group.add(slamGroup, impactSkirt);

    let slammed = false;
    const startH = 5.4 * Math.min(1.6, scaleBoost);

    return {
      duration,
      lightIndex,
      update: (_dt, age, p) => {
        const fade = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
        headMat.opacity = fade;
        handleMat.opacity = fade;
        ctx.syncStreamMat(dustMat, age * 1.9, fade * 0.88);

        if (p < 0.28) {
          // Loom & wind up high overhead!
          const wp = smooth01(p / 0.28);
          slamGroup.position.set(to.x, groundAtTo + startH * (0.75 + 0.25 * wp), to.z);
          slamGroup.rotation.set(-0.55 * wp, yaw, 0);
          slamGroup.scale.setScalar((0.35 + wp * 0.85) * scaleBoost);
          ctx.addFovPunch(-0.16 * wp);
        } else if (p < 0.44) {
          // Crushing vertical slam!
          const sp = smooth01((p - 0.28) / 0.16);
          slamGroup.position.set(to.x, THREE.MathUtils.lerp(groundAtTo + startH, groundAtTo + 0.65 * scaleBoost, sp), to.z);
          slamGroup.rotation.set(THREE.MathUtils.lerp(-0.55, 0.25, sp), yaw, 0);
          slamGroup.scale.setScalar(1.2 * scaleBoost);
          if (sp > 0.82 && !slammed) {
            slammed = true;
            ctx.addShake(0.76);
            ctx.addFovPunch(0.6);
            particles.spawnBurst({
              x: to.x,
              y: groundAtTo + 0.45,
              z: to.z,
              kind: isTimber ? PARTICLE_KIND.LEAF : PARTICLE_KIND.ROCK,
              count: 26,
              speedMin: 4.8,
              speedMax: 13.5,
              upBias: 3.8,
              spread: 2.0,
              radiusMin: 0.1,
              radiusMax: 0.22,
              lifeMin: 0.8,
              lifeMax: 1.8,
              palette: isTimber ? [0x6b4f35, 0x51cf66, 0x94d82d, 0xffe066] : [0xffffff, colBright, colMid, 0x64748b],
            });
          }
        } else {
          const bp = Math.min(1, (p - 0.42) / 0.56);
          slamGroup.position.set(to.x, groundAtTo + 0.65 * scaleBoost, to.z);
          slamGroup.scale.setScalar(1.2 * scaleBoost * (0.65 + 0.35 * fade));
          impactSkirt.visible = bp < 1;
          impactSkirt.rotation.y = yaw + age * 2.0;
          impactSkirt.scale.set((0.8 + easeOutCubic(bp) * 3.8) * scaleBoost, (0.9 + Math.sin(bp * Math.PI) * 1.5) * scaleBoost, (0.75 + easeOutCubic(bp) * 3.4) * scaleBoost);
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.8, to.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 4.2 * scaleBoost;
        }
      },
    };
  }

  // E. NUCLEAR EXPLOSION (`explosion`, `self_destruct`, `mind_blown`) — Small-orb boiling mushroom cloud + radial ring!
  if (sub === 'nuclear_explosion') {
    const duration = 2.4 * styleProfile.durationScale;
    const orbMats = createPixelOrbPaletteMats(ctx.makeBasicMat, ctx.makeLambertMat, 0xfff8dc, 0xff7b1c, 0xb91c1c, 0x3b2a26);
    const stem = createPixelFlameColumn(group, geos.microOrbGeo, orbMats, { puffCount: 20, includeSmokeTips: true, riseSpeed: 1.25 });
    stem.root.position.set(to.x, groundAtTo + 0.05, to.z);
    stem.root.visible = false;

    // Mushroom cap built from 14 boiling small round puffs (ZERO giant single sphere!)
    const capPuffs: { mesh: THREE.Mesh; a: number; rMul: number; yOff: number; sc: number }[] = [];
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(geos.microOrbGeo, i < 4 ? orbMats.coreMat : i < 9 ? orbMats.midMat : i < 12 ? orbMats.deepMat : orbMats.smokeMat);
      m.visible = false;
      group.add(m);
      capPuffs.push({
        mesh: m,
        a: i * 2.39996,
        rMul: i < 4 ? rnd(0.2, 0.75) : rnd(0.95, 1.85),
        yOff: i < 4 ? rnd(0.35, 0.75) : rnd(-0.2, 0.45),
        sc: i < 4 ? rnd(1.15, 1.55) : rnd(0.85, 1.35),
      });
    }
    const coreCluster = createPixelOrbCluster(group, geos.microOrbGeo, orbMats, { beadCount: 8, tailCount: 0, clusterRadius: 0.45, beadSize: 0.9 });
    coreCluster.root.position.set(to.x, groundAtTo + 1.15, to.z);

    const shockPuffs: { mesh: THREE.Mesh; a: number; sc: number }[] = [];
    for (let i = 0; i < 14; i++) {
      const sm = new THREE.Mesh(geos.microOrbGeo, i % 2 === 0 ? orbMats.midMat : orbMats.smokeMat);
      sm.visible = false;
      group.add(sm);
      shockPuffs.push({ mesh: sm, a: (i / 14) * Math.PI * 2 + rnd(-0.1, 0.1), sc: rnd(0.65, 1.1) });
    }
    let boomed = false;

    return {
      duration,
      lightIndex,
      update: (_dt, age, p) => {
        const fade = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
        orbMats.setFade(fade);

        if (p < 0.16) {
          const cp = smooth01(p / 0.16);
          coreCluster.root.visible = true;
          coreCluster.update(age, (0.45 + cp * 1.45) * scaleBoost);
          ctx.addFovPunch(-0.22 * (1 - cp));
        } else {
          if (!boomed) {
            boomed = true;
            ctx.addShake(1.1);
            ctx.addFovPunch(0.88);
            particles.spawnBurst({
              x: to.x,
              y: groundAtTo + 1.1,
              z: to.z,
              kind: PARTICLE_KIND.FIRE,
              count: 36,
              speedMin: 5.0,
              speedMax: 16.0,
              upBias: 5.5,
              spread: 2.6,
              radiusMin: 0.15,
              radiusMax: 0.34,
              lifeMin: 1.1,
              lifeMax: 2.3,
              palette: [0xffffff, 0xfff3bf, 0xff7b1c, 0xc92a2a, 0x292524],
            });
          }
          const bp = Math.min(1, (p - 0.16) / 0.84);
          const bs = easeOutCubic(bp);
          coreCluster.root.visible = bp < 0.32;
          if (coreCluster.root.visible) {
            coreCluster.update(age, (1.85 + bp * 1.2) * scaleBoost * (1 - bp / 0.32));
          }
          const stemH = (1.6 + bs * 4.8) * Math.min(1.5, scaleBoost);
          stem.update(age, stemH, 0.95 * scaleBoost, fade, ctx.castSpinSign);

          for (const cp of capPuffs) {
            cp.mesh.visible = fade > 0.04;
            const ang = cp.a + age * 0.75 * ctx.castSpinSign;
            const rr = cp.rMul * (0.75 + bs * 1.45) * scaleBoost;
            cp.mesh.position.set(to.x + Math.cos(ang) * rr, groundAtTo + stemH * 0.86 + cp.yOff * scaleBoost, to.z + Math.sin(ang) * rr);
            cp.mesh.scale.setScalar(cp.sc * (0.65 + bs * 0.85) * scaleBoost * fade);
          }
          for (const sp of shockPuffs) {
            sp.mesh.visible = bp < 0.86;
            const rr = (0.9 + bs * 4.8) * scaleBoost;
            sp.mesh.position.set(to.x + Math.cos(sp.a) * rr, groundAtTo + 0.38 * scaleBoost, to.z + Math.sin(sp.a) * rr);
            sp.mesh.scale.setScalar(sp.sc * Math.sin(Math.min(1, bp / 0.86) * Math.PI) * scaleBoost);
          }
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 3.0, to.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 5.5 * scaleBoost;
        }
      },
    };
  }

  // F. TRI-ELEMENT BEAM (`tri_attack`) — Intertwined Fire (orange), Ice (cyan), and Electric (gold) triple streams!
  if (sub === 'tri_element_beam') {
    const duration = 1.7 * styleProfile.durationScale;
    const triCols: readonly [number, number, number][] = [
      [0xfff3b0, 0xff6b1a, 0xc92a2a], // Fire
      [0xffffff, 0x66e8ff, 0x0284c7], // Ice
      [0xffffff, 0xffe066, 0xeab308], // Electric
    ];
    const beams: { mesh: THREE.Mesh; mat: THREE.Material; phase: number }[] = [];
    for (let i = 0; i < 3; i++) {
      const m = ctx.makeElementalStreamMat({
        mode: 4,
        coreHex: triCols[i][0],
        midHex: triCols[i][1],
        deepHex: triCols[i][2],
        wobble: 0.05,
        additive: true,
        opacity: 0.9,
      });
      const mesh = new THREE.Mesh(geos.beamTubeGeo, m);
      group.add(mesh);
      beams.push({ mesh, mat: m, phase: (i / 3) * Math.PI * 2 });
    }
    const burst = new THREE.Mesh(geos.raggedBandGeo, beams[0].mat);
    burst.position.set(to.x, groundAtTo + 0.35, to.z);
    group.add(burst);
    let emitAcc = 0;

    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        const fade = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
        const reach = smooth01(Math.min(1, p / 0.3));
        for (let i = 0; i < beams.length; i++) {
          const b = beams[i];
          ctx.syncStreamMat(b.mat, age * 2.2 + i, fade * 0.9);
          const ang = b.phase + age * 9.5;
          const off = 0.26 * scaleBoost * Math.sin(p * Math.PI);
          TMP_A.set(muzzle.x + perpX * Math.cos(ang) * off, muzzle.y + Math.sin(ang) * off, muzzle.z + perpZ * Math.cos(ang) * off);
          TMP_B.lerpVectors(TMP_A, to, reach);
          TMP_B.x -= perpX * Math.cos(ang) * off * 0.6;
          TMP_B.z -= perpZ * Math.cos(ang) * off * 0.6;
          ctx.orientSegmentBetween(b.mesh, TMP_A, TMP_B, 0.2 * scaleBoost * fade);
        }
        burst.visible = reach > 0.7 && fade > 0.05;
        burst.rotation.y = age * 4.0;
        burst.scale.set((0.7 + p * 2.4) * scaleBoost, 1.1 * scaleBoost * Math.sin(p * Math.PI), (0.7 + p * 2.4) * scaleBoost);

        emitAcc += dt;
        if (reach > 0.6 && p < 0.8 && emitAcc >= 0.065) {
          emitAcc = 0;
          particles.spawnBurst({
            x: to.x + rnd(-0.8, 0.8),
            y: groundAtTo + 0.75,
            z: to.z + rnd(-0.8, 0.8),
            kind: PARTICLE_KIND.ENERGY,
            count: 6,
            speedMin: 3.0,
            speedMax: 8.5,
            upBias: 2.8,
            spread: 1.4,
            radiusMin: 0.09,
            radiusMax: 0.17,
            lifeMin: 0.6,
            lifeMax: 1.3,
            palette: [0xff6b1a, 0x38bdf8, 0xffe066, 0xffffff],
          });
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.5, to.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.8 * scaleBoost;
        }
      },
    };
  }

  // G. COMET DASH / SPEED DASH / DRILL HORN (`flare_blitz`, `extreme_speed`, `megahorn`, `brave_bird`, `volt_tackle`, `aqua_jet`)
  if (sub === 'comet_dash' || sub === 'speed_dash' || sub === 'drill_horn') {
    const duration = 1.45 * styleProfile.durationScale;
    const isDrill = sub === 'drill_horn';
    const cloakMat = ctx.makeElementalStreamMat({
      mode: isDrill ? 4 : 3,
      coreHex: 0xffffff,
      midHex: colBright,
      deepHex: colMid,
      wobble: 0.06,
      additive: true,
      opacity: 0.9,
    });
    const nose = new THREE.Mesh(isDrill ? geos.spikeGeo : geos.shockConeGeo, cloakMat);
    const noseDir = TMP_DIR.subVectors(to, from).normalize().clone();
    const noseQuat = new THREE.Quaternion().setFromUnitVectors(UP_VEC, noseDir);
    nose.quaternion.copy(noseQuat);
    group.add(nose);

    const ribbonCount = Math.floor(rnd(5, 8));
    const ribbons: { mesh: THREE.Mesh; lat: number; hOff: number; roll: number; len: number; delay: number }[] = [];
    for (let i = 0; i < ribbonCount; i++) {
      const m = new THREE.Mesh(geos.windRibbonGeo, cloakMat);
      group.add(m);
      ribbons.push({
        mesh: m,
        lat: rnd(-1.1, 1.1) * scaleBoost,
        hOff: rnd(0.35, 1.6) * scaleBoost,
        roll: rnd(-1.2, 1.2),
        len: rnd(2.2, 4.2) * scaleBoost,
        delay: rnd(0, 0.16),
      });
    }
    let impacted = false;

    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        const fade = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
        ctx.syncStreamMat(cloakMat, age * 2.4, fade * 0.9);

        const rush = smooth01(Math.min(1, p / 0.42));
        nose.visible = p < 0.76;
        nose.position.lerpVectors(muzzle, to, rush);
        nose.position.y = Math.max(nose.position.y, groundAtTo + 0.85);
        if (isDrill) nose.rotateY(dt * 24);
        const env = Math.sin(Math.min(1, p / 0.76) * Math.PI);
        nose.scale.set((0.6 + env * 0.85) * scaleBoost, (1.8 + env * 2.2) * scaleBoost, (0.6 + env * 0.85) * scaleBoost);

        if (rush >= 0.95 && !impacted) {
          impacted = true;
          ctx.addShake(0.48);
          ctx.addFovPunch(0.44);
          particles.spawnBurst({
            x: to.x,
            y: groundAtTo + 0.65,
            z: to.z,
            kind: pKind,
            count: 20,
            speedMin: 4.5,
            speedMax: 12.5,
            upBias: 2.5,
            dirX,
            dirY: 0.25,
            dirZ,
            spread: 1.3,
            radiusMin: 0.09,
            radiusMax: 0.19,
            lifeMin: 0.65,
            lifeMax: 1.4,
            palette: [0xffffff, colBright, colMid, colDeep],
          });
        }

        for (const r of ribbons) {
          const rp = (p - r.delay) / 0.54;
          if (rp >= 0 && rp <= 1) {
            r.mesh.visible = true;
            r.mesh.position.lerpVectors(muzzle, to, smooth01(rp));
            r.mesh.position.x += perpX * r.lat;
            r.mesh.position.z += perpZ * r.lat;
            r.mesh.position.y = Math.max(r.mesh.position.y, groundAtTo + r.hOff);
            r.mesh.rotation.set(0, yaw + Math.PI * 0.5, r.roll);
            r.mesh.scale.set(r.len * Math.sin(rp * Math.PI), 0.65 * scaleBoost, 1);
          } else {
            r.mesh.visible = false;
          }
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.copy(nose.position).setY(nose.position.y + 0.8);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.8 * scaleBoost;
        }
      },
    };
  }

  // H. SMALL-ORB PROJECTILE VOLLEYS (`star_volley`, `bubble_stream`, `seed_barrage`, `astral_barrage`, `gunk_boulder`, `leaf_boomerang`)
  //    Uses crisp SMALL round micro-orbs ("小圆球") & compact clusters instead of giant chunky spheres!
  if (
    sub === 'star_volley' ||
    sub === 'bubble_stream' ||
    sub === 'seed_barrage' ||
    sub === 'astral_barrage' ||
    sub === 'gunk_boulder' ||
    sub === 'leaf_boomerang'
  ) {
    const duration = 1.68 * styleProfile.durationScale;
    const isBubble = sub === 'bubble_stream';
    const isBoulder = sub === 'gunk_boulder';
    const isLeaf = sub === 'leaf_boomerang';
    const idLow = (ctx.skillId ?? '').toLowerCase();
    const isPiercingSpear =
      sub === 'star_volley' &&
      (idLow === 'icicle_spear' ||
        idLow === 'thousand_arrows' ||
        idLow === 'pin_missile' ||
        idLow === 'twineedle' ||
        idLow === 'spike_cannon' ||
        idLow === 'dragon_darts' ||
        idLow === 'scale_shot' ||
        idLow === 'water_shuriken');
    const projCount = isBoulder ? 5 : isBubble ? 22 : isPiercingSpear ? Math.max(9, styleProfile.burstWaves * 2 + 4) : Math.floor(rnd(12, 18));
    const orbMats = createPixelOrbPaletteMats(
      ctx.makeBasicMat,
      ctx.makeLambertMat,
      isBubble ? 0xffffff : colBright,
      isBubble ? 0x99e9f2 : colMid,
      isBubble ? 0x228be6 : colDeep,
    );

    const projs: {
      root: THREE.Object3D;
      cluster?: PixelOrbClusterHandle;
      tx: number;
      tz: number;
      arcH: number;
      curveLat: number;
      delay: number;
      sc: number;
      spin: number;
      popped: boolean;
      prevX: number;
      prevY: number;
      prevZ: number;
    }[] = [];

    for (let i = 0; i < projCount; i++) {
      let rootObj: THREE.Object3D;
      let cluster: PixelOrbClusterHandle | undefined;
      if (isLeaf) {
        const pm = new THREE.Mesh(geos.crescentSlashGeo, i % 2 === 0 ? orbMats.coreMat : orbMats.midMat);
        pm.visible = false;
        group.add(pm);
        rootObj = pm;
      } else if (isPiercingSpear) {
        // Real sculpted flying icicle / arrow / dart crystal spear oriented nose-first!
        const holder = new THREE.Group();
        const spearMesh = new THREE.Mesh(geos.spikeGeo, i % 2 === 0 ? orbMats.midMat : orbMats.coreMat);
        // Rotate +Y tip to point forward along +Z so lookAt aims the sharp crystalline point directly at the target!
        spearMesh.rotation.x = Math.PI * 0.5;
        spearMesh.scale.set(0.42, 1.55, 0.42);
        spearMesh.position.z = -0.55;
        const glowTail = new THREE.Mesh(geos.microOrbGeo, orbMats.coreMat);
        glowTail.position.set(0, 0, -0.7);
        glowTail.scale.setScalar(0.32);
        holder.add(spearMesh, glowTail);
        holder.visible = false;
        group.add(holder);
        rootObj = holder;
      } else if (isBoulder) {
        const bHolder = new THREE.Group();
        const rockMesh = new THREE.Mesh(geos.rockSlabGeo, i % 2 === 0 ? orbMats.midMat : orbMats.deepMat);
        rockMesh.scale.set(0.85, 0.95, 0.85);
        bHolder.add(rockMesh);
        bHolder.visible = false;
        group.add(bHolder);
        rootObj = bHolder;
      } else {
        // Crisp small round pixel orb ("小圆球") with optional tiny trailing tail bead!
        const holder = new THREE.Group();
        const lead = new THREE.Mesh(geos.microOrbGeo, i % 3 === 0 ? orbMats.coreMat : orbMats.midMat);
        const tail = new THREE.Mesh(geos.microOrbGeo, orbMats.deepMat);
        tail.position.set(0, 0, -0.22);
        tail.scale.setScalar(0.55);
        holder.add(lead, tail);
        holder.visible = false;
        group.add(holder);
        rootObj = holder;
      }
      const scatter = isBoulder ? 1.35 : isPiercingSpear ? 1.6 : 2.1;
      projs.push({
        root: rootObj,
        cluster,
        tx: to.x + rnd(-scatter, scatter) * scaleBoost,
        tz: to.z + rnd(-scatter, scatter) * scaleBoost,
        arcH: isBubble ? rnd(0.45, 1.55) : isBoulder ? rnd(2.6, 4.1) : isPiercingSpear ? rnd(0.35, 1.15) : rnd(0.55, 1.9) * Math.min(1.4, scaleBoost),
        curveLat: (isLeaf ? randSign() * rnd(1.4, 2.8) : isPiercingSpear ? rnd(-0.65, 0.65) : rnd(-1.15, 1.15)) * scaleBoost,
        delay: (i / projCount) * (isBoulder ? 0.3 : isPiercingSpear ? 0.44 : 0.42),
        sc: (isBoulder ? rnd(0.62, 0.96) : isPiercingSpear ? rnd(0.68, 1.05) : isBubble ? rnd(0.36, 0.72) : isLeaf ? rnd(0.32, 0.56) : rnd(0.35, 0.68)) * scaleBoost,
        spin: rnd(8, 16) * randSign(),
        popped: false,
        prevX: muzzle.x,
        prevY: muzzle.y + 0.35,
        prevZ: muzzle.z,
      });
    }

    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
        orbMats.setFade(fade);

        for (const pr of projs) {
          const pp = (p - pr.delay) / 0.46;
          if (pp >= 0 && pp <= 1) {
            const s = isPiercingSpear ? pp : smooth01(pp);
            const curve = Math.sin(pp * Math.PI) * pr.curveLat;
            const px = THREE.MathUtils.lerp(muzzle.x, pr.tx, s) + perpX * curve;
            const py = THREE.MathUtils.lerp(muzzle.y + 0.45, ctx.sampleGroundY(pr.tx, pr.tz) + 0.45, s) + Math.sin(pp * Math.PI) * pr.arcH;
            const pz = THREE.MathUtils.lerp(muzzle.z, pr.tz, s) + perpZ * curve;
            pr.root.visible = true;
            pr.root.position.set(px, py, pz);
            if (pr.cluster) {
              pr.cluster.update(age, pr.sc, -dirX, 0.1, -dirZ, 0.85);
            } else if (isPiercingSpear) {
              // Orient sculpted spear/arrow point cleanly along instantaneous 3D flight velocity!
              const lookDist = Math.hypot(px - pr.prevX, py - pr.prevY, pz - pr.prevZ);
              if (lookDist > 0.01) {
                pr.root.lookAt(px + (px - pr.prevX), py + (py - pr.prevY), pz + (pz - pr.prevZ));
              } else {
                pr.root.lookAt(pr.tx, ctx.sampleGroundY(pr.tx, pr.tz) + 0.45, pr.tz);
              }
              pr.root.scale.setScalar(pr.sc);
            } else if (isBoulder) {
              pr.root.rotation.x += dt * pr.spin * 0.65;
              pr.root.rotation.z += dt * pr.spin * 0.45;
              pr.root.scale.setScalar(pr.sc);
            } else {
              if (isLeaf) {
                pr.root.rotation.y += dt * pr.spin;
                pr.root.rotation.x += dt * pr.spin * 0.45;
              } else {
                pr.root.rotation.y = yaw;
              }
              const pulse = isBubble ? 1 + Math.sin(age * 16 + pr.delay * 9) * 0.14 : 1;
              pr.root.scale.setScalar(pr.sc * pulse);
            }
            pr.prevX = px;
            pr.prevY = py;
            pr.prevZ = pz;
          } else {
            pr.root.visible = false;
            if (pp > 1 && !pr.popped) {
              pr.popped = true;
              ctx.addShake(isBoulder ? 0.34 : 0.14);
              particles.spawnBurst({
                x: pr.tx,
                y: ctx.sampleGroundY(pr.tx, pr.tz) + 0.45,
                z: pr.tz,
                kind: isBubble ? PARTICLE_KIND.WATER : pKind,
                count: isBoulder ? 12 : 4,
                speedMin: 2.2,
                speedMax: 7.0,
                upBias: 2.4,
                spread: 1.1,
                radiusMin: 0.08,
                radiusMax: 0.16,
                lifeMin: 0.55,
                lifeMax: 1.25,
                palette: [0xffffff, colBright, colMid, colDeep],
              });
            }
          }
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.6, to.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.4 * scaleBoost;
        }
      },
    };
  }

  // I. CRISP SLASH / SCISSOR / FLURRY / SHADOW AMBUSH (`blade_cleave`, `x_scissor_cleave`, `toxic_stabs`, `shadow_ambush`, `rapid_flurry`)
  if (
    sub === 'blade_cleave' ||
    sub === 'x_scissor_cleave' ||
    sub === 'toxic_stabs' ||
    sub === 'shadow_ambush' ||
    sub === 'rapid_flurry'
  ) {
    const duration = 1.55 * styleProfile.durationScale;
    const isAmbush = sub === 'shadow_ambush';
    const isFlurry = sub === 'rapid_flurry';
    const slashMat = ctx.makeElementalStreamMat({
      mode: isAmbush ? 6 : 5,
      coreHex: 0xffffff,
      midHex: colBright,
      deepHex: colDeep,
      wobble: 0.04,
      additive: !isAmbush,
      opacity: 0.92,
    });
    const slashCount = isFlurry ? Math.max(8, styleProfile.burstWaves * 3) : sub === 'x_scissor_cleave' ? 4 : Math.floor(rnd(5, 8));
    const slashGeo = isAmbush ? geos.clawTendrilGeo : geos.crescentSlashGeo;
    const slashes: { mesh: THREE.Mesh; ox: number; oy: number; oz: number; pitch: number; yawA: number; roll: number; delay: number; sc: number; dir: number; fired: boolean }[] = [];
    for (let i = 0; i < slashCount; i++) {
      const sm = new THREE.Mesh(slashGeo, slashMat);
      sm.visible = false;
      group.add(sm);
      const isX = sub === 'x_scissor_cleave' || sub === 'toxic_stabs';
      slashes.push({
        mesh: sm,
        ox: rnd(-1.1, 1.1) * scaleBoost,
        oy: isAmbush ? -0.1 : rnd(0.45, 1.85) * scaleBoost,
        oz: rnd(-1.1, 1.1) * scaleBoost,
        pitch: isX ? (i % 2 === 0 ? 0.45 : -0.45) : rnd(-0.85, 0.85),
        yawA: yaw + (isX ? rnd(-0.35, 0.35) : rnd(-1.5, 1.5)),
        roll: isX ? (i % 2 === 0 ? 0.78 : -0.78) : rnd(-1.2, 1.2),
        delay: (i / slashCount) * 0.46 + rnd(0, 0.05),
        sc: (isFlurry ? rnd(0.9, 1.65) : rnd(1.35, 2.5)) * scaleBoost,
        dir: randSign(),
        fired: false,
      });
    }

    return {
      duration,
      lightIndex,
      update: (_dt, age, p) => {
        const fade = p > 0.76 ? Math.max(0, 1 - (p - 0.76) / 0.24) : 1;
        ctx.syncStreamMat(slashMat, age * 2.2, fade * 0.92);

        for (const sl of slashes) {
          const sp = (p - sl.delay) / 0.34;
          if (sp >= 0 && sp <= 1) {
            const env = Math.sin(sp * Math.PI);
            sl.mesh.visible = true;
            sl.mesh.position.set(to.x + sl.ox, groundAtTo + sl.oy, to.z + sl.oz);
            if (isAmbush) {
              sl.mesh.rotation.set(0.2 * sl.dir, sl.yawA, 0);
              sl.mesh.scale.set(0.38 * scaleBoost * env, sl.sc * 1.4 * env, 0.38 * scaleBoost * env);
            } else {
              sl.mesh.rotation.set(sl.pitch, sl.yawA + sp * 1.65 * sl.dir, sl.roll);
              sl.mesh.scale.setScalar(sl.sc * (0.55 + 0.55 * env));
            }
            if (!sl.fired && sp > 0.25) {
              sl.fired = true;
              ctx.addShake(0.28);
              particles.spawnBurst({
                x: to.x + sl.ox * 0.5,
                y: groundAtTo + 0.85,
                z: to.z + sl.oz * 0.5,
                kind: pKind,
                count: 5,
                speedMin: 3.5,
                speedMax: 9.5,
                upBias: 2.2,
                spread: 1.3,
                radiusMin: 0.08,
                radiusMax: 0.16,
                lifeMin: 0.5,
                lifeMax: 1.15,
                palette: [0xffffff, colBright, colMid, colDeep],
              });
            }
          } else {
            sl.mesh.visible = false;
          }
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.6, to.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.4 * scaleBoost;
        }
      },
    };
  }

  // J0. V-EMBLEM DIVE (`v_create`) — Giant blazing 「V」 sculpted from bubbling SMALL flame orbs plunging into V-shockwave!
  if (sub === 'v_emblem_dive') {
    const duration = 1.95 * styleProfile.durationScale;
    const orbMats = createPixelOrbPaletteMats(ctx.makeBasicMat, ctx.makeLambertMat, 0xffffff, colMid, colDeep, 0x3b1d1d);
    const vGroup = new THREE.Group();
    const vBeads: { mesh: THREE.Mesh; basePos: THREE.Vector3; baseR: number; ph: number }[] = [];
    for (const side of [-1, 1]) {
      for (let k = 0; k < 6; k++) {
        const u = k / 5;
        const mat = u < 0.3 ? orbMats.coreMat : u < 0.72 ? orbMats.midMat : orbMats.deepMat;
        const m = new THREE.Mesh(geos.microOrbGeo, mat);
        const basePos = new THREE.Vector3(side * (0.1 + u * 1.18), u * 2.15, rnd(-0.1, 0.1));
        m.position.copy(basePos);
        vGroup.add(m);
        vBeads.push({ mesh: m, basePos, baseR: (1.12 - u * 0.42) * rnd(0.88, 1.14), ph: rnd(0, Math.PI * 2) });
      }
    }
    const shockBeads: { mesh: THREE.Mesh; side: number; u: number }[] = [];
    for (const side of [-1, 1]) {
      for (let k = 0; k < 5; k++) {
        const sm = new THREE.Mesh(geos.microOrbGeo, k < 2 ? orbMats.coreMat : k < 4 ? orbMats.midMat : orbMats.deepMat);
        sm.visible = false;
        group.add(sm);
        shockBeads.push({ mesh: sm, side, u: (k + 1) / 5 });
      }
    }
    group.add(vGroup);
    let impacted = false;

    return {
      duration,
      lightIndex,
      update: (_dt, age, p) => {
        const fade = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
        orbMats.setFade(fade);

        for (const vb of vBeads) {
          vb.mesh.scale.setScalar(vb.baseR * (0.85 + 0.22 * Math.sin(age * 16 + vb.ph)));
          vb.mesh.position.z = vb.basePos.z + Math.sin(age * 12 + vb.ph) * 0.08;
        }

        if (p < 0.28) {
          const cp = smooth01(p / 0.28);
          vGroup.position.set(muzzle.x, muzzle.y + (1.4 + cp * 2.5) * scaleBoost, muzzle.z);
          vGroup.rotation.set(-0.22, yaw, 0);
          vGroup.scale.setScalar((0.35 + cp * 0.9) * scaleBoost);
          ctx.addFovPunch(-0.22 * cp);
        } else if (p < 0.52) {
          const dp = smooth01((p - 0.28) / 0.24);
          vGroup.position.set(
            THREE.MathUtils.lerp(muzzle.x, to.x, dp),
            THREE.MathUtils.lerp(muzzle.y + 3.9 * scaleBoost, groundAtTo + 0.55 * scaleBoost, dp),
            THREE.MathUtils.lerp(muzzle.z, to.z, dp),
          );
          vGroup.rotation.set(THREE.MathUtils.lerp(-0.22, 0.52, dp), yaw, 0);
          vGroup.scale.setScalar((1.25 + dp * 0.25) * scaleBoost);
          if (dp > 0.85 && !impacted) {
            impacted = true;
            ctx.addShake(0.82);
            ctx.addFovPunch(0.68);
            particles.spawnBurst({
              x: to.x,
              y: groundAtTo + 0.6,
              z: to.z,
              kind: PARTICLE_KIND.FIRE,
              count: 30,
              speedMin: 4.5,
              speedMax: 14.0,
              upBias: 4.8,
              spread: 2.2,
              radiusMin: 0.12,
              radiusMax: 0.26,
              lifeMin: 0.9,
              lifeMax: 1.8,
              palette: [0xffffff, 0xfff3bf, 0xff7b1c, 0xc92a2a],
            });
          }
        } else {
          const bp = Math.min(1, (p - 0.52) / 0.48);
          vGroup.position.set(to.x, groundAtTo + (0.55 + bp * 0.5) * scaleBoost, to.z);
          vGroup.scale.setScalar((1.5 + bp * 0.3) * scaleBoost * fade);
          const sp = easeOutCubic(bp);
          const env = Math.sin(bp * Math.PI);
          for (const sb of shockBeads) {
            sb.mesh.visible = env > 0.04;
            const ang = yaw + sb.side * 0.55;
            const dist = sb.u * (1.2 + sp * 3.4) * scaleBoost;
            const sx = to.x + Math.sin(ang) * dist;
            const sz = to.z + Math.cos(ang) * dist;
            sb.mesh.position.set(sx, ctx.sampleGroundY(sx, sz) + (0.28 + (1 - sb.u) * 0.85 * env) * scaleBoost, sz);
            sb.mesh.scale.setScalar((1.15 - sb.u * 0.5) * env * scaleBoost);
          }
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.copy(vGroup.position).setY(vGroup.position.y + 1.0);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 5.2 * scaleBoost;
        }
      },
    };
  }

  // J1. SACRED FLAME / BLUE FLARE (`sacred_fire`, `blue_flare`)
  //     Blue Flare -> sizzling cluster of SMALL cyan-cobalt flame orbs + billowing rising blue pixel flame column!
  //     Sacred Fire -> majestic twin iridescent phoenix wings + rising golden-magenta small-orb sacred flame pillar!
  if (sub === 'sacred_flame') {
    const isBlue = ctx.skillId === 'blue_flare';
    const duration = 2.05 * styleProfile.durationScale;
    const orbMats = createPixelOrbPaletteMats(
      ctx.makeBasicMat,
      ctx.makeLambertMat,
      colBright,
      colMid,
      colDeep,
      isBlue ? 0x172554 : 0x4c1d95,
    );

    if (isBlue) {
      const cluster = createPixelOrbCluster(group, geos.microOrbGeo, orbMats, {
        beadCount: 10,
        tailCount: 5,
        clusterRadius: 0.42,
        beadSize: 0.72,
      });
      const burstCol = createPixelFlameColumn(group, geos.microOrbGeo, orbMats, {
        puffCount: 18,
        includeSmokeTips: false,
        riseSpeed: 1.75,
      });
      burstCol.root.position.set(to.x, groundAtTo + 0.06, to.z);
      burstCol.root.visible = false;
      let detonated = false;
      let emitAcc = 0;

      return {
        duration,
        lightIndex,
        update: (dt, age, p) => {
          const fade = p > 0.74 ? Math.max(0, 1 - (p - 0.74) / 0.26) : 1;
          orbMats.setFade(fade);

          const travel = smooth01(Math.min(1, p / 0.45));
          const posX = THREE.MathUtils.lerp(muzzle.x, to.x, travel);
          const posY = THREE.MathUtils.lerp(muzzle.y + 0.75 * scaleBoost, groundAtTo + 1.0 * scaleBoost, travel) + Math.sin(travel * Math.PI) * 1.05 * scaleBoost;
          const posZ = THREE.MathUtils.lerp(muzzle.z, to.z, travel);

          cluster.root.visible = p < 0.56;
          if (cluster.root.visible) {
            cluster.root.position.set(posX, posY, posZ);
            cluster.update(age, (0.65 + travel * 0.55) * scaleBoost * fade, -dirX, 0.1, -dirZ, 1.35);
          }

          if (travel >= 0.96 && !detonated) {
            detonated = true;
            ctx.addShake(0.66);
            ctx.addFovPunch(0.56);
            particles.spawnBurst({
              x: to.x,
              y: groundAtTo + 0.9,
              z: to.z,
              kind: PARTICLE_KIND.ENERGY,
              count: 28,
              speedMin: 4.0,
              speedMax: 13.0,
              upBias: 4.4,
              spread: 2.0,
              radiusMin: 0.1,
              radiusMax: 0.22,
              lifeMin: 0.9,
              lifeMax: 1.8,
              palette: [0xffffff, 0x67e8f9, 0x38bdf8, 0x1d4ed8],
            });
          }
          if (p >= 0.42) {
            const bp = Math.min(1, (p - 0.42) / 0.58);
            burstCol.update(age, 4.6 * Math.min(1.45, scaleBoost), 1.05 * scaleBoost, Math.sin(bp * Math.PI), ctx.castSpinSign);
          }
          emitAcc += dt;
          if (p < 0.8 && emitAcc >= 0.06) {
            emitAcc = 0;
            particles.spawnBurst({
              x: posX + rnd(-0.6, 0.6),
              y: posY,
              z: posZ + rnd(-0.6, 0.6),
              kind: PARTICLE_KIND.ENERGY,
              count: 4,
              speedMin: 1.5,
              speedMax: 4.5,
              upBias: 3.4,
              spread: 1.0,
              radiusMin: 0.08,
              radiusMax: 0.15,
              lifeMin: 0.65,
              lifeMax: 1.3,
              palette: [0xffffff, 0x67e8f9, 0x38bdf8],
            });
          }
          if (lightIndex >= 0) {
            ctx.lights[lightIndex].position.set(posX, posY + 0.8, posZ);
            ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 5.0 * scaleBoost;
          }
        },
      };
    }

    // Sacred Fire: Twin sweeping Ho-Oh Phoenix Wings flanking target + rising small-orb sacred flame column!
    const wingFlameMat = ctx.makeElementalStreamMat({
      mode: 0,
      coreHex: colBright,
      midHex: colMid,
      deepHex: colDeep,
      wobble: 0.08,
      additive: true,
      opacity: 0.92,
    });
    const wingAccentMat = ctx.makeElementalStreamMat({
      mode: 5,
      coreHex: 0xffffff,
      midHex: 0xfbbf24,
      deepHex: 0x9c36b5,
      wobble: 0.06,
      additive: true,
      opacity: 0.88,
    });
    const wings: { mesh: THREE.Mesh; side: number; tier: number }[] = [];
    for (const side of [-1, 1]) {
      for (let tier = 0; tier < 3; tier++) {
        const wm = new THREE.Mesh(tier === 0 ? geos.crescentSlashGeo : geos.windRibbonGeo, tier % 2 === 0 ? wingFlameMat : wingAccentMat);
        group.add(wm);
        wings.push({ mesh: wm, side, tier });
      }
    }
    const sacredCol = createPixelFlameColumn(group, geos.microOrbGeo, orbMats, { puffCount: 20, includeSmokeTips: false, riseSpeed: 1.55 });
    sacredCol.root.position.set(to.x, groundAtTo + 0.06, to.z);
    let emitAcc = 0;

    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        const fade = p > 0.74 ? Math.max(0, 1 - (p - 0.74) / 0.26) : 1;
        const spread = smooth01(Math.min(1, p / 0.42));
        const flap = Math.sin(age * 11) * 0.16;
        orbMats.setFade(fade);
        ctx.syncStreamMat(wingFlameMat, age * 1.9, fade * 0.92);
        ctx.syncStreamMat(wingAccentMat, age * 2.2, fade * 0.88);
        sacredCol.update(age, 4.6 * Math.min(1.45, scaleBoost), 0.95 * scaleBoost, Math.sin(p * Math.PI), ctx.castSpinSign);

        for (const w of wings) {
          const latDist = (1.15 + spread * (1.45 + w.tier * 0.65)) * scaleBoost * w.side;
          const liftY = groundAtTo + (1.1 + w.tier * 0.72 + spread * 1.15) * scaleBoost;
          w.mesh.position.set(to.x + perpX * latDist, liftY, to.z + perpZ * latDist);
          w.mesh.rotation.set(0.25 * w.tier, yaw + (w.side > 0 ? 0.35 : -0.35), w.side * (0.48 + w.tier * 0.14 + flap));
          if (w.tier === 0) {
            w.mesh.scale.setScalar((1.1 + spread * 1.45) * scaleBoost * fade);
          } else {
            w.mesh.scale.set((1.8 + spread * 2.1) * scaleBoost * fade, (0.65 + spread * 0.75) * scaleBoost, 1);
          }
        }
        emitAcc += dt;
        if (p < 0.82 && emitAcc >= 0.055) {
          emitAcc = 0;
          particles.spawnBurst({
            x: to.x + rnd(-2.2, 2.2) * scaleBoost,
            y: groundAtTo + rnd(0.5, 2.6),
            z: to.z + rnd(-2.2, 2.2) * scaleBoost,
            kind: PARTICLE_KIND.FIRE,
            count: 6,
            speedMin: 1.8,
            speedMax: 5.8,
            upBias: 4.5,
            spread: 1.6,
            radiusMin: 0.09,
            radiusMax: 0.2,
            lifeMin: 0.85,
            lifeMax: 1.75,
            palette: [0xfff9db, 0xffd43b, 0xff77c8, 0xe8590c, 0x9c36b5],
          });
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 2.4, to.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 5.0 * scaleBoost;
        }
      },
    };
  }

  // J2. THERMAL SUPERNOVA (`overheat`, `burn_up`) — Boiling small-orb core -> radial expanding steam/flame bead bursts!
  if (sub === 'thermal_supernova') {
    const duration = 2.0 * styleProfile.durationScale;
    const orbMats = createPixelOrbPaletteMats(ctx.makeBasicMat, ctx.makeLambertMat, colBright, colMid, colDeep, 0xdbeafe);
    const coreCluster = createPixelOrbCluster(group, geos.microOrbGeo, orbMats, { beadCount: 8, tailCount: 0, clusterRadius: 0.36, beadSize: 0.72 });
    coreCluster.root.position.set(to.x, groundAtTo + 1.15 * scaleBoost, to.z);

    // 6 pressurized radial vent jets made of streaming small steam/fire orbs (ZERO rigid cones!)
    const ventBeads: { mesh: THREE.Mesh; dirX: number; dirY: number; dirZ: number; phase: number; sc: number }[] = [];
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + rnd(-0.15, 0.15);
      for (let k = 0; k < 4; k++) {
        const mat = k === 0 ? orbMats.coreMat : k === 1 ? orbMats.midMat : orbMats.smokeMat;
        const m = new THREE.Mesh(geos.microOrbGeo, mat);
        m.visible = false;
        group.add(m);
        ventBeads.push({
          mesh: m,
          dirX: Math.cos(ang),
          dirY: 0.28 + rnd(0, 0.38),
          dirZ: Math.sin(ang),
          phase: k * 0.18,
          sc: (0.85 - k * 0.14) * scaleBoost,
        });
      }
    }
    let blasted = false;

    return {
      duration,
      lightIndex,
      update: (_dt, age, p) => {
        const fade = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
        orbMats.setFade(fade);

        if (p < 0.24) {
          const cp = smooth01(p / 0.24);
          coreCluster.root.visible = true;
          coreCluster.update(age, (1.35 - cp * 0.65) * scaleBoost);
          ctx.addFovPunch(-0.26 * cp);
        } else {
          if (!blasted) {
            blasted = true;
            ctx.addShake(0.75);
            ctx.addFovPunch(0.64);
            particles.spawnBurst({
              x: to.x,
              y: groundAtTo + 1.1,
              z: to.z,
              kind: PARTICLE_KIND.STEAM,
              count: 26,
              speedMin: 4.5,
              speedMax: 13.0,
              upBias: 3.8,
              spread: 2.2,
              radiusMin: 0.16,
              radiusMax: 0.34,
              lifeMin: 1.0,
              lifeMax: 2.0,
              palette: [0xffffff, colBright, colMid, 0x94a3b8],
            });
          }
          const bp = Math.min(1, (p - 0.24) / 0.76);
          const bs = easeOutCubic(bp);
          coreCluster.root.visible = bp < 0.55;
          if (coreCluster.root.visible) {
            coreCluster.update(age, (0.75 + bs * 1.1) * scaleBoost * (1 - bp / 0.55));
          }
          for (const vb of ventBeads) {
            const vp = (bp - vb.phase * 0.35) / 0.75;
            if (vp > 0 && vp < 1) {
              const vs = easeOutCubic(vp);
              const dist = (0.4 + vs * 3.8) * scaleBoost;
              vb.mesh.visible = true;
              vb.mesh.position.set(
                to.x + vb.dirX * dist,
                groundAtTo + 0.95 * scaleBoost + vb.dirY * dist,
                to.z + vb.dirZ * dist,
              );
              vb.mesh.scale.setScalar(vb.sc * Math.sin(vp * Math.PI));
            } else {
              vb.mesh.visible = false;
            }
          }
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 2.0, to.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 5.2 * scaleBoost;
        }
      },
    };
  }

  // J3. SMALL-ORB PIXEL CLUSTER BOMB (`pyro_ball`, `fusion_flare`, `searing_shot`, `fireball`, & splash/orb moves!)
  //     Compact boiling cluster of SMALL round orbs ("小圆球") arcing forward with tapering pixel bead tail -> puff burst!
  if (sub === 'blazing_orb_bomb') {
    const duration = 1.72 * styleProfile.durationScale;
    const count = Math.max(1, Math.min(3, styleProfile.burstWaves));
    const orbMats = createPixelOrbPaletteMats(ctx.makeBasicMat, ctx.makeLambertMat, colBright, colMid, colDeep);

    const orbs: {
      cluster: PixelOrbClusterHandle;
      tx: number;
      tz: number;
      arcH: number;
      delay: number;
      sc: number;
      detonated: boolean;
      detAge: number;
      burstBeads: { mesh: THREE.Mesh; dx: number; dy: number; dz: number; sc: number }[];
    }[] = [];

    for (let i = 0; i < count; i++) {
      const cluster = createPixelOrbCluster(group, geos.microOrbGeo, orbMats, {
        beadCount: count === 1 ? 8 : 6,
        tailCount: 4,
        clusterRadius: count === 1 ? 0.36 : 0.28,
        beadSize: count === 1 ? 0.68 : 0.56,
      });
      cluster.root.visible = false;

      const burstBeads: { mesh: THREE.Mesh; dx: number; dy: number; dz: number; sc: number }[] = [];
      const bCount = count === 1 ? 10 : 6;
      for (let b = 0; b < bCount; b++) {
        const bm = new THREE.Mesh(geos.microOrbGeo, b < 3 ? orbMats.coreMat : b < bCount - 2 ? orbMats.midMat : orbMats.deepMat);
        bm.visible = false;
        group.add(bm);
        const ba = (b / bCount) * Math.PI * 2 + rnd(-0.25, 0.25);
        const br = rnd(0.9, 2.2) * (count === 1 ? 1.15 : 0.85) * scaleBoost;
        burstBeads.push({ mesh: bm, dx: Math.cos(ba) * br, dy: rnd(0.4, 1.9) * scaleBoost, dz: Math.sin(ba) * br, sc: rnd(0.45, 0.88) * scaleBoost });
      }

      const spreadR = count === 1 ? 0 : 1.7 * scaleBoost;
      const ang = (i / Math.max(1, count)) * Math.PI * 2 + rnd(-0.3, 0.3);
      orbs.push({
        cluster,
        tx: to.x + Math.cos(ang) * spreadR,
        tz: to.z + Math.sin(ang) * spreadR,
        arcH: (count === 1 ? 2.6 : rnd(1.8, 2.8)) * Math.min(1.4, scaleBoost),
        delay: i * 0.14,
        sc: (count === 1 ? 1.0 : 0.78) * scaleBoost,
        detonated: false,
        detAge: 0,
        burstBeads,
      });
    }
    let emitAcc = 0;

    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        const fade = p > 0.76 ? Math.max(0, 1 - (p - 0.76) / 0.24) : 1;
        orbMats.setFade(fade);
        emitAcc += dt;

        for (const o of orbs) {
          const flyP = (p - o.delay) / 0.48;
          if (flyP >= 0 && flyP <= 1) {
            const s = smooth01(flyP);
            const gy = ctx.sampleGroundY(o.tx, o.tz);
            const ox = THREE.MathUtils.lerp(muzzle.x, o.tx, s);
            const oy = THREE.MathUtils.lerp(muzzle.y + 0.45, gy + 0.65 * o.sc, s) + Math.sin(flyP * Math.PI) * o.arcH;
            const oz = THREE.MathUtils.lerp(muzzle.z, o.tz, s);
            o.cluster.root.visible = true;
            o.cluster.root.position.set(ox, oy, oz);
            // Tangent-aware tail direction curving smoothly along the parabolic trajectory!
            const vySlope = Math.cos(flyP * Math.PI) * 0.55;
            o.cluster.update(age, o.sc * (0.78 + 0.28 * Math.sin(flyP * Math.PI)), -dirX, -vySlope, -dirZ, 1.35);
            if (emitAcc >= 0.055) {
              particles.spawnBurst({
                x: ox,
                y: oy,
                z: oz,
                kind: pKind,
                count: 3,
                speedMin: 1.0,
                speedMax: 3.0,
                upBias: 2.0,
                spread: 0.6,
                radiusMin: 0.08,
                radiusMax: 0.15,
                lifeMin: 0.42,
                lifeMax: 0.9,
                palette: [0xffffff, colBright, colMid, colDeep],
              });
            }
          } else if (flyP > 1) {
            o.cluster.root.visible = false;
            const gy = ctx.sampleGroundY(o.tx, o.tz);
            if (!o.detonated) {
              o.detonated = true;
              ctx.addShake(count === 1 ? 0.58 : 0.32);
              ctx.addFovPunch(count === 1 ? 0.42 : 0.22);
              particles.spawnBurst({
                x: o.tx,
                y: gy + 0.55,
                z: o.tz,
                kind: pKind,
                count: count === 1 ? 24 : 12,
                speedMin: 3.8,
                speedMax: 11.5,
                upBias: 4.0,
                spread: 1.6,
                radiusMin: 0.1,
                radiusMax: 0.22,
                lifeMin: 0.7,
                lifeMax: 1.5,
                palette: [0xffffff, colBright, colMid, colDeep],
              });
            }
            o.detAge += dt;
            const bp = Math.min(1, o.detAge / 0.62);
            const bs = easeOutCubic(bp);
            const env = Math.sin(bp * Math.PI);
            for (const bb of o.burstBeads) {
              bb.mesh.visible = bp < 1 && env > 0.04;
              bb.mesh.position.set(o.tx + bb.dx * bs, gy + 0.35 + bb.dy * Math.sin(bp * Math.PI * 0.75), o.tz + bb.dz * bs);
              bb.mesh.scale.setScalar(bb.sc * env);
            }
          }
        }
        if (emitAcc >= 0.055) emitAcc = 0;
        if (lightIndex >= 0) {
          const lead = orbs[0];
          ctx.lights[lightIndex].position.set(lead.detonated ? lead.tx : lead.cluster.root.position.x, (lead.detonated ? groundAtTo : lead.cluster.root.position.y) + 1.2, lead.detonated ? lead.tz : lead.cluster.root.position.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 4.4 * scaleBoost;
        }
      },
    };
  }

  // J4. FLAME WHEEL ROLL (`flame_wheel`, `blazing_torque`, `sizzly_slide`, `rollout`, `gyro_ball`)
  //     Vertical blazing 3D wheel rolling right along terrain surface from caster -> target kicking up rooster-tail sparks!
  if (sub === 'flame_wheel_roll') {
    const duration = 1.65 * styleProfile.durationScale;
    const tireMat = ctx.makeElementalStreamMat({
      mode: skillType === 'fire' ? 0 : 4,
      coreHex: 0xffffff,
      midHex: colBright,
      deepHex: colDeep,
      wobble: 0.06,
      additive: true,
      opacity: 0.94,
    });
    const spokeMat = ctx.makeBasicMat(colMid, 0.9, true);
    const wheelGroup = new THREE.Group();
    // Stand raggedBand vertically like a blazing rolling wheel!
    const wheelSpin = new THREE.Group();
    const tire = new THREE.Mesh(geos.raggedBandGeo, tireMat);
    tire.rotation.z = Math.PI * 0.5;
    tire.position.x = -0.18;
    tire.scale.set(1.25, 2.1, 1.25);
    wheelSpin.add(tire);
    for (let i = 0; i < 4; i++) {
      const sp = new THREE.Mesh(geos.crescentSlashGeo, i % 2 === 0 ? tireMat : spokeMat);
      sp.rotation.set((i / 4) * Math.PI * 2, Math.PI * 0.5, 0);
      sp.scale.setScalar(1.25);
      wheelSpin.add(sp);
    }
    wheelGroup.add(wheelSpin);
    wheelGroup.rotation.y = yaw;
    group.add(wheelGroup);
    let emitAcc = 0;
    let slammed = false;

    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        const fade = p > 0.76 ? Math.max(0, 1 - (p - 0.76) / 0.24) : 1;
        ctx.syncStreamMat(tireMat, age * 2.6, fade * 0.94);
        spokeMat.opacity = fade * 0.9;

        const rollP = smooth01(Math.min(1, p / 0.62));
        const wx = THREE.MathUtils.lerp(muzzle.x, to.x, rollP);
        const wz = THREE.MathUtils.lerp(muzzle.z, to.z, rollP);
        const wy = ctx.sampleGroundY(wx, wz) + 1.05 * scaleBoost;
        wheelGroup.position.set(wx, wy, wz);
        wheelGroup.scale.setScalar((0.75 + Math.sin(Math.min(1, p / 0.85) * Math.PI) * 0.45) * scaleBoost * fade);
        wheelSpin.rotation.x += dt * 22;

        emitAcc += dt;
        if (p < 0.72 && emitAcc >= 0.045) {
          emitAcc = 0;
          particles.spawnBurst({
            x: wx - dirX * 0.65,
            y: ctx.sampleGroundY(wx, wz) + 0.25,
            z: wz - dirZ * 0.65,
            kind: pKind,
            count: 6,
            speedMin: 2.5,
            speedMax: 7.5,
            dirX: -dirX,
            dirY: 0.65,
            dirZ: -dirZ,
            upBias: 3.4,
            spread: 0.8,
            radiusMin: 0.09,
            radiusMax: 0.18,
            lifeMin: 0.5,
            lifeMax: 1.1,
            palette: [0xffffff, colBright, colMid, colDeep],
          });
        }
        if (rollP >= 0.96 && !slammed) {
          slammed = true;
          ctx.addShake(0.45);
          ctx.addFovPunch(0.36);
          particles.spawnBurst({
            x: to.x,
            y: groundAtTo + 0.65,
            z: to.z,
            kind: pKind,
            count: 20,
            speedMin: 4.0,
            speedMax: 11.5,
            upBias: 3.8,
            spread: 1.6,
            radiusMin: 0.1,
            radiusMax: 0.22,
            lifeMin: 0.7,
            lifeMax: 1.5,
            palette: [0xffffff, colBright, colMid, colDeep],
          });
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(wx, wy + 0.8, wz);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 4.0 * scaleBoost;
        }
      },
    };
  }

  // J5. WHIP LASH (`fire_lash`, `aqua_tail`, `dragon_tail`, `breaking_swipe`)
  //     10-segment sinuous articulated 3D elemental whip coiling wide & cracking forward in an S-wave snap!
  if (sub === 'whip_lash') {
    const duration = 1.48 * styleProfile.durationScale;
    const whipMat = ctx.makeElementalStreamMat({
      mode: skillType === 'fire' ? 0 : 4,
      coreHex: 0xffffff,
      midHex: colBright,
      deepHex: colDeep,
      wobble: 0.04,
      additive: true,
      opacity: 0.94,
    });
    const segCount = 10;
    const segs: THREE.Mesh[] = [];
    for (let i = 0; i < segCount; i++) {
      const sm = new THREE.Mesh(geos.taperedCylGeo, whipMat);
      group.add(sm);
      segs.push(sm);
    }
    const crackFlash = new THREE.Mesh(geos.crescentSlashGeo, whipMat);
    crackFlash.visible = false;
    group.add(crackFlash);
    const pts = Array.from({ length: segCount + 1 }, () => new THREE.Vector3());
    let cracked = false;

    return {
      duration,
      lightIndex,
      update: (_dt, age, p) => {
        const fade = p > 0.7 ? Math.max(0, 1 - (p - 0.7) / 0.3) : 1;
        ctx.syncStreamMat(whipMat, age * 2.8, fade * 0.94);

        const snap = smooth01(Math.min(1, Math.max(0, (p - 0.14) / 0.42)));
        const reach = 0.35 + snap * 0.72;
        for (let i = 0; i <= segCount; i++) {
          const t = i / segCount;
          const u = t * reach;
          // Traveling sinusoidal S-wave whip snap along the articulated spine!
          const wave = Math.sin(t * Math.PI * 2.1 - p * 14.5) * Math.sin(t * Math.PI) * (1.85 - snap * 1.05) * scaleBoost * ctx.castSpinSign;
          const lift = Math.sin(t * Math.PI) * (1.35 - snap * 0.45) * scaleBoost;
          pts[i].set(
            THREE.MathUtils.lerp(muzzle.x, to.x, u) + perpX * wave,
            THREE.MathUtils.lerp(muzzle.y + 0.55, groundAtTo + 0.95, u) + lift,
            THREE.MathUtils.lerp(muzzle.z, to.z, u) + perpZ * wave,
          );
        }
        for (let i = 0; i < segCount; i++) {
          const rad = (0.28 * (1 - (i / segCount) * 0.72)) * scaleBoost * fade;
          ctx.orientSegmentBetween(segs[i], pts[i], pts[i + 1], Math.max(0.04, rad));
        }
        const tip = pts[segCount];
        if (snap > 0.84 && !cracked) {
          cracked = true;
          ctx.addShake(0.38);
          ctx.addFovPunch(0.28);
          particles.spawnBurst({
            x: tip.x,
            y: tip.y,
            z: tip.z,
            kind: pKind,
            count: 18,
            speedMin: 4.5,
            speedMax: 12.0,
            upBias: 2.4,
            spread: 1.4,
            radiusMin: 0.08,
            radiusMax: 0.18,
            lifeMin: 0.5,
            lifeMax: 1.15,
            palette: [0xffffff, colBright, colMid, colDeep],
          });
        }
        if (p >= 0.45 && p <= 0.86) {
          const cp = (p - 0.45) / 0.41;
          crackFlash.visible = true;
          crackFlash.position.copy(tip);
          crackFlash.rotation.set(0.3, yaw + cp * 1.8 * ctx.castSpinSign, 0.45);
          crackFlash.scale.setScalar((1.1 + easeOutCubic(cp) * 1.9) * scaleBoost * Math.sin(cp * Math.PI));
        } else {
          crackFlash.visible = false;
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.copy(tip).setY(tip.y + 0.6);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.8 * scaleBoost;
        }
      },
    };
  }

  // J6. ORGANIC SMALL-ORB FLAME PILLAR RING (`blast_burn`, `fire_pledge`, `inferno`, `burning_jealousy`, high-power `nova_ring`)
  //     5–7 organic billowing rising columns of SMALL round flame/smoke orbs (ZERO rigid upside-down flat-top cones!)
  if (sub === 'flame_pillar_ring') {
    const duration = 2.05 * styleProfile.durationScale;
    const pillarCount = Math.max(5, Math.min(7, styleProfile.burstWaves));
    const orbMats = createPixelOrbPaletteMats(ctx.makeBasicMat, ctx.makeLambertMat, colBright, colMid, colDeep, 0x2a1f24);

    // Glowing ring of small churning base embers on the ground
    const groundBeads: { mesh: THREE.Mesh; a: number; r: number; sc: number; ph: number }[] = [];
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(geos.microOrbGeo, i % 3 === 0 ? orbMats.coreMat : orbMats.midMat);
      group.add(m);
      groundBeads.push({
        mesh: m,
        a: (i / 14) * Math.PI * 2 + rnd(-0.15, 0.15),
        r: rnd(1.5, 2.9) * scaleBoost,
        sc: rnd(0.45, 0.8) * scaleBoost,
        ph: rnd(0, Math.PI * 2),
      });
    }

    const pillars: {
      col: PixelFlameColumnHandle;
      x: number;
      z: number;
      maxH: number;
      baseR: number;
      delay: number;
      spinSign: number;
      fired: boolean;
    }[] = [];
    for (let i = 0; i < pillarCount; i++) {
      const isCenter = i === 0;
      const a = ((i - 1) / Math.max(1, pillarCount - 1)) * Math.PI * 2 + rnd(-0.22, 0.22);
      const distR = isCenter ? 0 : rnd(1.85, 3.15) * scaleBoost;
      const px = to.x + Math.cos(a) * distR;
      const pz = to.z + Math.sin(a) * distR;
      const py = ctx.sampleGroundY(px, pz);
      const col = createPixelFlameColumn(group, geos.microOrbGeo, orbMats, {
        puffCount: isCenter ? 20 : 14,
        includeSmokeTips: true,
        riseSpeed: rnd(1.35, 1.85),
      });
      col.root.position.set(px, py + 0.04, pz);
      col.root.visible = false;
      pillars.push({
        col,
        x: px,
        z: pz,
        maxH: (isCenter ? 5.2 : rnd(3.2, 4.4)) * Math.min(1.45, scaleBoost),
        baseR: (isCenter ? 0.92 : rnd(0.56, 0.78)) * scaleBoost,
        delay: isCenter ? 0.16 : 0.04 + (i / pillarCount) * 0.26,
        spinSign: i % 2 === 0 ? 1 : -1,
        fired: false,
      });
    }

    return {
      duration,
      lightIndex,
      update: (_dt, age, p) => {
        const fade = p > 0.74 ? Math.max(0, 1 - (p - 0.74) / 0.26) : 1;
        orbMats.setFade(fade);

        const gEnv = Math.sin(p * Math.PI);
        for (const gb of groundBeads) {
          const ang = gb.a + age * 1.1 * ctx.castSpinSign;
          const gx = to.x + Math.cos(ang) * gb.r * (0.45 + 0.55 * smooth01(Math.min(1, p * 2.2)));
          const gz = to.z + Math.sin(ang) * gb.r * (0.45 + 0.55 * smooth01(Math.min(1, p * 2.2)));
          gb.mesh.position.set(gx, ctx.sampleGroundY(gx, gz) + 0.22 * scaleBoost, gz);
          gb.mesh.scale.setScalar(gb.sc * gEnv * (0.8 + 0.28 * Math.sin(age * 14 + gb.ph)));
        }

        for (const pl of pillars) {
          const ep = (p - pl.delay) / 0.66;
          if (ep >= 0 && ep <= 1) {
            const env = Math.sin(ep * Math.PI);
            pl.col.update(age, pl.maxH, pl.baseR, env, pl.spinSign);
            if (!pl.fired && ep > 0.14) {
              pl.fired = true;
              ctx.addShake(0.32);
              particles.spawnBurst({
                x: pl.x,
                y: ctx.sampleGroundY(pl.x, pl.z) + 0.5,
                z: pl.z,
                kind: pKind,
                count: 8,
                speedMin: 2.0,
                speedMax: 7.0,
                upBias: 5.5,
                spread: 1.0,
                radiusMin: 0.09,
                radiusMax: 0.2,
                lifeMin: 0.75,
                lifeMax: 1.5,
                palette: [0xffffff, colBright, colMid, colDeep],
              });
            }
          } else {
            pl.col.root.visible = false;
          }
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 2.8, to.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 5.0 * scaleBoost;
        }
      },
    };
  }

  // J7. ELEMENTAL HEAT SWEEP (`heat_wave`, `incinerate`, `icy_wind`, wide `nova_ring`)
  //     3 wide low-hugging 110° crescent thermal/elemental wave curtains rolling across the ground floor!
  if (sub === 'elemental_heat_sweep') {
    const duration = 1.72 * styleProfile.durationScale;
    const waveMat = ctx.makeElementalStreamMat({
      mode: skillType === 'fire' ? 0 : 3,
      coreHex: colBright,
      midHex: colMid,
      deepHex: colDeep,
      wobble: 0.12,
      additive: true,
      opacity: 0.88,
    });
    const ashMat = ctx.makeElementalStreamMat({
      mode: 5,
      coreHex: colMid,
      midHex: colDeep,
      deepHex: 0x1c1917,
      wobble: 0.08,
      additive: false,
      opacity: 0.68,
    });
    const curtains: { mesh: THREE.Mesh; delay: number; wMul: number; hMul: number }[] = [];
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(geos.waveCrestGeo, i === 2 ? ashMat : waveMat);
      m.visible = false;
      group.add(m);
      curtains.push({ mesh: m, delay: i * 0.15, wMul: 3.2 + i * 0.9, hMul: 1.65 - i * 0.2 });
    }
    let emitAcc = 0;

    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        const fade = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
        ctx.syncStreamMat(waveMat, age * 2.4, fade * 0.88);
        ctx.syncStreamMat(ashMat, age * 1.9, fade * 0.65);

        for (const c of curtains) {
          const cp = (p - c.delay) / 0.68;
          if (cp >= 0 && cp <= 1) {
            const s = easeOutCubic(cp);
            const wx = THREE.MathUtils.lerp(muzzle.x, to.x + dirX * 2.2 * scaleBoost, s);
            const wz = THREE.MathUtils.lerp(muzzle.z, to.z + dirZ * 2.2 * scaleBoost, s);
            const wy = ctx.sampleGroundY(wx, wz) + 0.05;
            c.mesh.visible = true;
            c.mesh.position.set(wx, wy, wz);
            c.mesh.rotation.set(0, yaw, 0);
            const env = Math.sin(cp * Math.PI);
            c.mesh.scale.set((1.4 + s * c.wMul) * scaleBoost, c.hMul * env * scaleBoost, (1.1 + s * 1.4) * scaleBoost);
          } else {
            c.mesh.visible = false;
          }
        }
        emitAcc += dt;
        if (p < 0.78 && emitAcc >= 0.06) {
          emitAcc = 0;
          const s = easeOutCubic(Math.min(1, p / 0.75));
          const lat = rnd(-2.4, 2.4) * scaleBoost;
          const px = THREE.MathUtils.lerp(muzzle.x, to.x, s) + perpX * lat;
          const pz = THREE.MathUtils.lerp(muzzle.z, to.z, s) + perpZ * lat;
          particles.spawnBurst({
            x: px,
            y: ctx.sampleGroundY(px, pz) + 0.45,
            z: pz,
            kind: pKind,
            count: 5,
            speedMin: 2.2,
            speedMax: 6.5,
            dirX,
            dirY: 0.3,
            dirZ,
            upBias: 2.8,
            spread: 1.2,
            radiusMin: 0.1,
            radiusMax: 0.22,
            lifeMin: 0.65,
            lifeMax: 1.35,
            palette: [colBright, colMid, colDeep],
          });
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.4, to.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.8 * scaleBoost;
        }
      },
    };
  }

  // J8. FIERY ORBIT DANCE / MYSTICAL SIGIL (`fiery_dance`, `mystical_fire`, offensive `dance` moves)
  //     8 orbiting luminous ember/rune petals spiraling outward in a double-helix blooming lotus/wing constellation!
  if (sub === 'fiery_orbit_dance') {
    const duration = 1.92 * styleProfile.durationScale;
    const petalMat = ctx.makeElementalStreamMat({
      mode: 5,
      coreHex: 0xffffff,
      midHex: colBright,
      deepHex: colMid,
      wobble: 0.06,
      additive: true,
      opacity: 0.92,
    });
    const orbMat = ctx.makeBasicMat(colBright, 1.0, false);
    const dancerCount = 8;
    const dancers: { orb: THREE.Mesh; wing: THREE.Mesh; phase: number; tier: number }[] = [];
    for (let i = 0; i < dancerCount; i++) {
      const orb = new THREE.Mesh(geos.microOrbGeo, orbMat);
      const wing = new THREE.Mesh(geos.crescentSlashGeo, petalMat);
      group.add(orb, wing);
      dancers.push({ orb, wing, phase: (i / dancerCount) * Math.PI * 2, tier: i % 2 });
    }
    let emitAcc = 0;

    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        const fade = p > 0.74 ? Math.max(0, 1 - (p - 0.74) / 0.26) : 1;
        const bloom = Math.sin(p * Math.PI);
        ctx.syncStreamMat(petalMat, age * 2.2, fade * 0.92);
        orbMat.opacity = fade * 0.95;

        for (const d of dancers) {
          const dirSign = d.tier === 0 ? 1 : -1;
          const ang = d.phase + age * (3.8 + d.tier * 1.4) * dirSign * ctx.castSpinSign;
          const rad = (0.55 + bloom * (1.85 + d.tier * 0.95)) * scaleBoost;
          const h = groundAtTo + (0.65 + d.tier * 0.95 + Math.sin(age * 5.2 + d.phase) * 0.45 + p * 0.9) * scaleBoost;
          const ox = to.x + Math.cos(ang) * rad;
          const oz = to.z + Math.sin(ang) * rad;
          d.orb.position.set(ox, h, oz);
          d.orb.scale.setScalar((0.18 + 0.14 * bloom) * scaleBoost * fade);
          d.wing.position.set(ox, h, oz);
          d.wing.rotation.set(0.35 * dirSign, -ang, 0.48 * dirSign);
          d.wing.scale.setScalar((0.75 + bloom * 0.95) * scaleBoost * fade);
        }
        emitAcc += dt;
        if (p < 0.82 && emitAcc >= 0.06) {
          emitAcc = 0;
          particles.spawnBurst({
            x: to.x + rnd(-2.0, 2.0) * scaleBoost,
            y: groundAtTo + rnd(0.5, 2.0),
            z: to.z + rnd(-2.0, 2.0) * scaleBoost,
            kind: pKind,
            count: 5,
            speedMin: 1.5,
            speedMax: 4.8,
            upBias: 3.4,
            spread: 1.4,
            radiusMin: 0.08,
            radiusMax: 0.18,
            lifeMin: 0.8,
            lifeMax: 1.6,
            palette: [0xffffff, colBright, colMid, colDeep],
          });
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.8, to.z);
          ctx.lights[lightIndex].intensity = bloom * 4.2 * scaleBoost;
        }
      },
    };
  }

  // J9. LANDMINE TRAP DETONATE (`shell_trap`, mines & traps)
  //     Spiked volcanic shell-mine drops onto target -> blinks 3 warning flashes -> billowing small-orb flame column blasts UP!
  if (sub === 'landmine_trap_detonate') {
    const duration = 2.05 * styleProfile.durationScale;
    const shellMat = ctx.makeLambertMat(0x3f2421, colMid, 0.55);
    const glowMat = ctx.makeBasicMat(colBright, 1.0, false);
    const orbMats = createPixelOrbPaletteMats(ctx.makeBasicMat, ctx.makeLambertMat, 0xffffff, colMid, colDeep, 0x292524);

    const mineGrp = new THREE.Group();
    const body = new THREE.Mesh(geos.rockSlabGeo, shellMat);
    body.scale.set(1.35, 0.65, 1.35);
    mineGrp.add(body);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const horn = new THREE.Mesh(geos.spikeGeo, i % 2 === 0 ? glowMat : shellMat);
      horn.position.set(Math.cos(a) * 0.65, 0.16, Math.sin(a) * 0.65);
      horn.rotation.set(Math.sin(a) * 0.75, 0, -Math.cos(a) * 0.75);
      horn.scale.set(0.28, 0.85, 0.28);
      mineGrp.add(horn);
    }
    const blastCol = createPixelFlameColumn(group, geos.microOrbGeo, orbMats, { puffCount: 22, includeSmokeTips: true, riseSpeed: 1.9 });
    blastCol.root.position.set(to.x, groundAtTo + 0.05, to.z);
    blastCol.root.visible = false;
    const blastRingBeads: { mesh: THREE.Mesh; a: number; sc: number }[] = [];
    for (let i = 0; i < 12; i++) {
      const bm = new THREE.Mesh(geos.microOrbGeo, i % 2 === 0 ? orbMats.midMat : orbMats.deepMat);
      bm.visible = false;
      group.add(bm);
      blastRingBeads.push({ mesh: bm, a: (i / 12) * Math.PI * 2 + rnd(-0.12, 0.12), sc: rnd(0.55, 0.95) * scaleBoost });
    }
    group.add(mineGrp);
    let boomed = false;

    return {
      duration,
      lightIndex,
      update: (_dt, age, p) => {
        const fade = p > 0.74 ? Math.max(0, 1 - (p - 0.74) / 0.26) : 1;
        orbMats.setFade(fade);

        if (p < 0.44) {
          const drop = smooth01(Math.min(1, p / 0.14));
          const pulse = 0.5 + 0.5 * Math.sin(p * Math.PI * 16);
          mineGrp.visible = true;
          mineGrp.position.set(to.x, THREE.MathUtils.lerp(groundAtTo + 2.5 * scaleBoost, groundAtTo + 0.35 * scaleBoost, drop), to.z);
          mineGrp.rotation.y = age * (1.2 + p * 8);
          mineGrp.scale.setScalar((0.85 + pulse * 0.22) * scaleBoost);
          shellMat.emissiveIntensity = 0.4 + pulse * 1.4;
          glowMat.opacity = 0.55 + pulse * 0.45;
        } else {
          mineGrp.visible = false;
          if (!boomed) {
            boomed = true;
            ctx.addShake(0.88);
            ctx.addFovPunch(0.68);
            particles.spawnBurst({
              x: to.x,
              y: groundAtTo + 0.6,
              z: to.z,
              kind: pKind,
              count: 32,
              speedMin: 5.0,
              speedMax: 15.0,
              upBias: 5.8,
              spread: 2.2,
              radiusMin: 0.12,
              radiusMax: 0.28,
              lifeMin: 0.9,
              lifeMax: 1.9,
              palette: [0xffffff, colBright, colMid, colDeep, 0x292524],
            });
          }
          const bp = Math.min(1, (p - 0.44) / 0.56);
          const bs = easeOutCubic(bp);
          const env = Math.sin(bp * Math.PI);
          blastCol.update(age, 5.2 * Math.min(1.5, scaleBoost), 1.15 * scaleBoost, env, ctx.castSpinSign);
          for (const rb of blastRingBeads) {
            rb.mesh.visible = env > 0.04;
            const rr = (0.85 + bs * 3.8) * scaleBoost;
            rb.mesh.position.set(to.x + Math.cos(rb.a) * rr, groundAtTo + 0.36 * scaleBoost, to.z + Math.sin(rb.a) * rr);
            rb.mesh.scale.setScalar(rb.sc * env);
          }
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.8, to.z);
          ctx.lights[lightIndex].intensity = (p < 0.44 ? 1.8 : Math.sin(Math.min(1, (p - 0.44) / 0.56) * Math.PI) * 5.2) * scaleBoost;
        }
      },
    };
  }

  // J10. ELEMENTAL FIST BARRAGE (`fire_punch`, `ice_punch`, `thunder_punch`, `raging_fury`, `temper_flare`, punch moves!)
  //      3–4 oversized glowing 3D elemental fists punching sequentially from alternating sides into crisp impact rings!
  if (sub === 'elemental_fist_barrage') {
    const duration = 1.52 * styleProfile.durationScale;
    const fistCount = Math.max(2, Math.min(4, styleProfile.burstWaves));
    const fistMat = ctx.makeLambertMat(colMid, colBright, 0.72);
    const trailMat = ctx.makeElementalStreamMat({
      mode: skillType === 'fire' ? 0 : 4,
      coreHex: 0xffffff,
      midHex: colBright,
      deepHex: colDeep,
      wobble: 0.05,
      additive: true,
      opacity: 0.92,
    });
    const fists: {
      grp: THREE.Group;
      ring: THREE.Mesh;
      side: number;
      hOff: number;
      delay: number;
      hit: boolean;
    }[] = [];
    for (let i = 0; i < fistCount; i++) {
      const grp = new THREE.Group();
      const knuckle = new THREE.Mesh(geos.rockSlabGeo, fistMat);
      knuckle.scale.set(0.85, 0.78, 1.05);
      const sleeve = new THREE.Mesh(geos.shockConeGeo, trailMat);
      sleeve.rotation.x = -Math.PI * 0.5;
      sleeve.position.z = -1.15;
      sleeve.scale.set(0.72, 1.85, 0.72);
      grp.add(knuckle, sleeve);
      grp.visible = false;
      const ring = new THREE.Mesh(geos.raggedBandGeo, trailMat);
      ring.visible = false;
      group.add(grp, ring);
      fists.push({
        grp,
        ring,
        side: i % 2 === 0 ? -1 : 1,
        hOff: 0.85 + (i % 3) * 0.42,
        delay: (i / fistCount) * 0.42,
        hit: false,
      });
    }

    return {
      duration,
      lightIndex,
      update: (_dt, age, p) => {
        const fade = p > 0.74 ? Math.max(0, 1 - (p - 0.74) / 0.26) : 1;
        fistMat.opacity = fade;
        ctx.syncStreamMat(trailMat, age * 2.5, fade * 0.92);

        for (const f of fists) {
          const fp = (p - f.delay) / 0.46;
          if (fp >= 0 && fp <= 1) {
            const punch = smooth01(Math.min(1, fp / 0.45));
            const startX = to.x - dirX * 2.9 * scaleBoost + perpX * f.side * 1.45 * scaleBoost;
            const startZ = to.z - dirZ * 2.9 * scaleBoost + perpZ * f.side * 1.45 * scaleBoost;
            const endX = to.x + perpX * f.side * 0.28 * scaleBoost;
            const endZ = to.z + perpZ * f.side * 0.28 * scaleBoost;
            f.grp.visible = true;
            f.grp.position.set(
              THREE.MathUtils.lerp(startX, endX, punch),
              groundAtTo + f.hOff * scaleBoost,
              THREE.MathUtils.lerp(startZ, endZ, punch),
            );
            f.grp.lookAt(endX + dirX, groundAtTo + f.hOff * scaleBoost, endZ + dirZ);
            const fEnv = Math.sin(fp * Math.PI);
            f.grp.scale.setScalar((0.75 + 0.55 * fEnv) * scaleBoost);

            if (punch > 0.86 && !f.hit) {
              f.hit = true;
              ctx.addShake(0.38);
              ctx.addFovPunch(0.26);
              particles.spawnBurst({
                x: endX,
                y: groundAtTo + f.hOff * scaleBoost,
                z: endZ,
                kind: pKind,
                count: 10,
                speedMin: 3.5,
                speedMax: 10.5,
                dirX,
                dirY: 0.25,
                dirZ,
                upBias: 2.0,
                spread: 1.2,
                radiusMin: 0.08,
                radiusMax: 0.18,
                lifeMin: 0.45,
                lifeMax: 1.05,
                palette: [0xffffff, colBright, colMid, colDeep],
              });
            }
            if (fp > 0.36) {
              const rp = Math.min(1, (fp - 0.36) / 0.64);
              f.ring.visible = rp < 1;
              f.ring.position.set(endX, groundAtTo + f.hOff * scaleBoost, endZ);
              f.ring.rotation.set(Math.PI * 0.5, yaw, age * 3);
              f.ring.scale.setScalar((0.55 + easeOutCubic(rp) * 2.0) * scaleBoost);
            } else {
              f.ring.visible = false;
            }
          } else {
            f.grp.visible = false;
            f.ring.visible = false;
          }
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.5, to.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 4.0 * scaleBoost;
        }
      },
    };
  }

  // J. SWIRLING PETAL / STEAM / ACID / POLLEN / MELODY / PRISM / PLAY ROUGH FALLBACK VARIANTS!
  const duration = 1.85 * styleProfile.durationScale;
  const isSteam = sub === 'scald_steam';
  const isPrism = sub === 'prism_starburst';
  const isMelody = sub === 'melody_wave' || sub === 'abyssal_pulse';
  const isPlayRough = sub === 'play_rough_tumble';

  const waveMat = ctx.makeElementalStreamMat({
    mode: isMelody || isPrism ? 5 : 3,
    coreHex: isSteam ? 0xffffff : colBright,
    midHex: isSteam ? 0xe0f2fe : colMid,
    deepHex: colDeep,
    wobble: 0.07,
    additive: !isSteam,
    opacity: isSteam ? 0.78 : 0.86,
  });

  const waveCount = isPrism ? 9 : isMelody ? 6 : 7;
  const elements: { mesh: THREE.Mesh; ox: number; oy: number; oz: number; yawA: number; pitch: number; roll: number; delay: number; sc: number; spin: number }[] = [];
  for (let i = 0; i < waveCount; i++) {
    const geo = isPrism
      ? geos.spikeGeo
      : isSteam || isPlayRough
        ? geos.billowGeo
        : isMelody
          ? geos.crescentSlashGeo
          : geos.windRibbonGeo;
    const mesh = new THREE.Mesh(geo, waveMat);
    mesh.visible = false;
    group.add(mesh);
    const a = (i / waveCount) * Math.PI * 2 + rnd(-0.3, 0.3);
    const rr = isPrism ? 0.3 : rnd(0.4, 2.2) * scaleBoost;
    elements.push({
      mesh,
      ox: Math.cos(a) * rr,
      oy: rnd(0.45, 2.1) * scaleBoost,
      oz: Math.sin(a) * rr,
      yawA: isMelody ? yaw + rnd(-0.35, 0.35) : a,
      pitch: isPrism ? rnd(0.35, 1.15) : rnd(-0.4, 0.4),
      roll: rnd(-0.7, 0.7),
      delay: (i / waveCount) * (isMelody ? 0.45 : 0.25),
      sc: rnd(1.05, 2.3) * scaleBoost,
      spin: rnd(1.8, 5.2) * randSign(),
    });
  }
  let emitAcc = 0;

  return {
    duration,
    lightIndex,
    update: (dt, age, p) => {
      const fade = p > 0.74 ? Math.max(0, 1 - (p - 0.74) / 0.26) : 1;
      ctx.syncStreamMat(waveMat, age * 1.7, fade * (isSteam ? 0.75 : 0.85));

      for (const el of elements) {
        const ep = (p - el.delay) / 0.62;
        if (ep >= 0 && ep <= 1) {
          const env = Math.sin(ep * Math.PI);
          el.mesh.visible = true;
          if (isMelody) {
            el.mesh.position.lerpVectors(muzzle, to, smooth01(ep));
            el.mesh.position.y = Math.max(el.mesh.position.y, groundAtTo + 0.75);
            el.mesh.rotation.set(el.pitch, el.yawA, el.roll);
            el.mesh.scale.setScalar((0.55 + ep * 1.6) * el.sc);
          } else if (isPrism) {
            el.mesh.position.set(to.x, groundAtTo + 0.85, to.z);
            el.mesh.rotation.set(el.pitch, el.yawA + age * 1.2, el.roll);
            el.mesh.scale.set(0.32 * scaleBoost * env, el.sc * 2.1 * env, 0.32 * scaleBoost * env);
          } else {
            const ang = el.yawA + age * el.spin;
            const rr = (0.55 + ep * 1.85) * scaleBoost;
            el.mesh.position.set(to.x + Math.cos(ang) * rr, groundAtTo + el.oy * (0.4 + 0.6 * ep), to.z + Math.sin(ang) * rr);
            el.mesh.rotation.set(el.pitch, -ang, el.roll + age * 2);
            el.mesh.scale.setScalar(el.sc * (0.45 + 0.65 * env));
          }
        } else {
          el.mesh.visible = false;
        }
      }

      emitAcc += dt;
      if (p < 0.82 && emitAcc >= 0.06) {
        emitAcc = 0;
        particles.spawnBurst({
          x: to.x + rnd(-1.7, 1.7) * scaleBoost,
          y: groundAtTo + rnd(0.4, 1.4),
          z: to.z + rnd(-1.7, 1.7) * scaleBoost,
          kind: isSteam ? PARTICLE_KIND.STEAM : pKind,
          count: 6,
          speedMin: 1.8,
          speedMax: 6.2,
          upBias: isSteam ? 4.4 : 3.0,
          spread: 1.5,
          radiusMin: isSteam ? 0.16 : 0.09,
          radiusMax: isSteam ? 0.32 : 0.19,
          lifeMin: 0.9,
          lifeMax: 1.9,
          palette: isSteam ? [0xffffff, 0xe2f1ff, 0xbae6fd] : [0xffffff, colBright, colMid, colDeep],
        });
      }
      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.8, to.z);
        ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.8 * scaleBoost;
      }
    },
  };
}
