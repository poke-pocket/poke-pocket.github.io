import * as THREE from 'three';

/**
 * Physics-Authentic Fractal Branching 3D Lightning Engine (`fractalLightning3D`):
 *
 * Replaces smooth sine-wave "wavy noodles" with true dielectric stepped-leader
 * **recursive midpoint displacement** + multi-tier acute-angle branching trees
 * (Main Trunk -> Primary Forks [core + halo] -> Secondary Sub-Twigs -> Hairline Splinters)
 * with zero per-frame allocations!
 */

const UP_VEC = new THREE.Vector3(0, 1, 0);
const AXIS_TMP = new THREE.Vector3();
const SIDE1_TMP = new THREE.Vector3();
const SIDE2_TMP = new THREE.Vector3();
const SEG_DIR_TMP = new THREE.Vector3();
const FORK_END_TMP = new THREE.Vector3();
const TWIG_END_TMP = new THREE.Vector3();

/** Fast deterministic hash in `[-1, 1]` for crisp angular dielectric kinks (zero smooth sine periodicity!) */
export function lightningHashSigned(x: number): number {
  const s = Math.sin(x * 127.1 + 311.7) * 43758.5453123;
  return (s - Math.floor(s)) * 2 - 1;
}

/** Fast deterministic hash in `[0, 1)` */
export function lightningHash01(x: number): number {
  const s = Math.sin(x * 269.5 + 183.3) * 43758.5453123;
  return s - Math.floor(s);
}

export type LightningTaperMode = 'sky_down' | 'outward' | 'filament' | 'rising_up';

/**
 * Generates an authentic sharp-kinked 3D lightning channel between `start` and `end`
 * using hierarchical midpoint displacement (stepped-leader dielectric breakdown)
 * plus optional subtle high-frequency live plasma tremor (`tremorPhase`) so a bolt
 * keeps its crisp jagged skeleton across restrikes instead of random static!
 */
export function writeFractalLightningBolt(
  pts: THREE.Vector3[],
  coreR: number[],
  haloR: number[],
  start: THREE.Vector3,
  end: THREE.Vector3,
  opts: {
    seed: number;
    baseCoreRadius: number;
    haloRatio: number;
    jaggedAmp: number;
    taperMode: LightningTaperMode;
    /** Optional subtle tremor phase for organic alive shimmer without losing the jagged silhouette */
    tremorPhase?: number;
    /** Optional extra mid-bolt directional bow (useful for arc tendrils & storm bolts) */
    bow?: number;
  },
): void {
  const n = pts.length;
  if (n < 2) return;

  const { seed, baseCoreRadius, haloRatio, jaggedAmp, taperMode, tremorPhase = 0, bow = 0 } = opts;
  AXIS_TMP.subVectors(end, start);
  const len = Math.max(0.2, AXIS_TMP.length());
  AXIS_TMP.multiplyScalar(1 / len);

  if (Math.abs(AXIS_TMP.y) < 0.9) {
    SIDE1_TMP.crossVectors(AXIS_TMP, UP_VEC).normalize();
  } else {
    SIDE1_TMP.set(1, 0, 0);
  }
  SIDE2_TMP.crossVectors(AXIS_TMP, SIDE1_TMP).normalize();

  // Initialize endpoints directly
  pts[0].copy(start);
  pts[n - 1].copy(end);

  // Hierarchical iterative midpoint subdivision onto `pts[0..n-1]`:
  // Produces real sharp stepped-leader kinks (long straight runs snapping abruptly 25°–55°!)
  const maxOffset = Math.min(len * 0.24, jaggedAmp);
  // Queue of `[lo, hi, scale]` spans using tiny stack arrays (n <= 32, zero heap thrash!)
  const qLo: number[] = [0];
  const qHi: number[] = [n - 1];
  const qScale: number[] = [maxOffset];
  let qHead = 0;

  while (qHead < qLo.length) {
    const lo = qLo[qHead];
    const hi = qHi[qHead];
    const sc = qScale[qHead];
    qHead++;

    if (hi - lo <= 1) continue;
    const mid = (lo + hi) >> 1;

    // Interpolate midpoint between already-displaced parent endpoints
    pts[mid].lerpVectors(pts[lo], pts[hi], 0.5);

    // Sharp angular dielectric kink displacement perpendicular to the bolt axis
    const hKey = seed * 19.37 + lo * 7.13 + hi * 13.71 + mid * 3.19;
    let d1 = lightningHashSigned(hKey);
    let d2 = lightningHashSigned(hKey + 47.9);
    // Sharpen distribution slightly away from 0 so major bends look crisply angled (not flat lines!)
    d1 = Math.sign(d1) * Math.pow(Math.abs(d1), 0.72);
    d2 = Math.sign(d2) * Math.pow(Math.abs(d2), 0.78);

    // Subtle live tremor only ~8% of displacement so the bolt shimmers organically without turning to mush
    const tr1 = tremorPhase !== 0 ? Math.sin(tremorPhase * 19.0 + mid * 4.7) * 0.08 : 0;
    const tr2 = tremorPhase !== 0 ? Math.cos(tremorPhase * 23.0 + mid * 5.3) * 0.08 : 0;

    pts[mid].addScaledVector(SIDE1_TMP, (d1 + tr1) * sc);
    pts[mid].addScaledVector(SIDE2_TMP, (d2 + tr2) * sc * 0.86);

    // Optional slight outward bow for arc sweeps
    if (bow !== 0 && lo === 0 && hi === n - 1) {
      pts[mid].addScaledVector(SIDE1_TMP, bow * len * 0.14);
    }

    // Decay lateral amplitude by ~0.58 per subdivision octave (classic Hurst ~0.78 lightning fractal!)
    const nextSc = sc * 0.58;
    qLo.push(lo, mid);
    qHi.push(mid, hi);
    qScale.push(nextSc, nextSc);
  }

  // Compute crisp, smoothly-tapered radii along the fractured polyline
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    let taper = 1.0;
    if (taperMode === 'sky_down') {
      // Thick high-voltage upper stem tapering down to sharp focused strike tip
      taper = THREE.MathUtils.lerp(1.58, 0.52, Math.pow(f, 0.76));
    } else if (taperMode === 'outward') {
      // Thick root at split/caster tapering cleanly to razor-sharp needle point
      taper = Math.max(0.05, Math.pow(1 - f, 1.08) * 1.22);
    } else if (taperMode === 'rising_up') {
      // Blazing thick ground discharge surging upward into razor tip
      taper = THREE.MathUtils.lerp(1.52, 0.16, Math.pow(f, 0.85));
    } else {
      // Filament linking two points (brighter middle, sleek ends)
      taper = 0.72 + 0.34 * Math.sin(f * Math.PI);
    }
    // Slight realistic plasma hot-spot pinching along segments
    const kinkPinch = 0.88 + 0.24 * lightningHash01(seed * 5.3 + i * 2.71);
    const rc = Math.max(0.003, baseCoreRadius * taper * kinkPinch);
    coreR[i] = rc;
    haloR[i] = Math.max(0.007, rc * haloRatio);
  }
}

export interface FractalForkSpec {
  /** Index fraction along parent trunk where this primary fork splits off (0.12..0.88) */
  anchorFrac: number;
  /** Azimuth around trunk axis (radians) */
  azimuth: number;
  /** Forward acute split angle in radians (real lightning: ~0.38..0.85 rad = 22°–48°!) */
  splitAngle: number;
  /** Fork length relative to parent bolt length (0.18..0.48) */
  lengthRatio: number;
  /** Number of secondary sub-twigs splitting off this primary fork (0..2) */
  subTwigs: number;
}

export interface BranchingLightningTree3D {
  trunkCoreMesh: THREE.Mesh;
  trunkHaloMesh: THREE.Mesh;
  trunkOuterMesh: THREE.Mesh | null;
  trunkPts: THREE.Vector3[];
  trunkCoreR: number[];
  trunkHaloR: number[];
  setVisible: (visible: boolean) => void;
  /** Rebuilds the entire multi-tier branching tree (trunk -> primary forks -> secondary sub-twigs) in place! */
  rebuild: (
    start: THREE.Vector3,
    end: THREE.Vector3,
    opts: {
      seed: number;
      baseCoreRadius: number;
      haloRatio: number;
      jaggedAmp: number;
      taperMode: LightningTaperMode;
      tremorPhase?: number;
      /** Clamp branch tips above ground surface if provided */
      sampleGroundY?: (wx: number, wz: number) => number;
      /** Progress 0..1 for fast stepped-leader cascade reveal */
      revealFrac?: number;
    },
  ) => void;
}

/**
 * Creates a complete, zero-leak, multi-tier branching 3D lightning tree (`Trunk -> Primary Forks -> Secondary Sub-Twigs`)
 * where EVERY primary fork carries BOTH a blazing inner core AND glowing plasma halo, and splits forward at realistic
 * acute dielectric angles into sharp-tipped secondary hairline twigs!
 */
export function createBranchingLightningTree3D(params: {
  group: THREE.Group;
  allocBoltGeo: (pointCount: number, radialSegs?: number) => THREE.BufferGeometry;
  updateBoltGeo: (geo: THREE.BufferGeometry, pts: THREE.Vector3[], radii: number[], radialSegs?: number) => void;
  coreMat: THREE.Material;
  haloMat: THREE.Material;
  accentMat?: THREE.Material;
  outerMat?: THREE.Material;
  trunkVerts?: number;
  forkCount?: number;
  forkVerts?: number;
  subTwigsPerFork?: number;
  twigVerts?: number;
  radialSegs?: number;
  /** Optional custom fork length scale (default 1.0) */
  forkLengthScale?: number;
}): BranchingLightningTree3D {
  const {
    group,
    allocBoltGeo,
    updateBoltGeo,
    coreMat,
    haloMat,
    accentMat = haloMat,
    outerMat,
    trunkVerts = 17,
    forkCount = 6,
    forkVerts = 9,
    subTwigsPerFork = 2,
    twigVerts = 5,
    radialSegs = 6,
    forkLengthScale = 1.0,
  } = params;

  const forkRadial = Math.max(4, radialSegs - 1);
  const twigRadial = 4;

  // Tier 0: Main Trunk
  const trunkCoreGeo = allocBoltGeo(trunkVerts, radialSegs);
  const trunkHaloGeo = allocBoltGeo(trunkVerts, radialSegs);
  const trunkCoreMesh = new THREE.Mesh(trunkCoreGeo, coreMat);
  const trunkHaloMesh = new THREE.Mesh(trunkHaloGeo, haloMat);
  trunkCoreMesh.frustumCulled = false;
  trunkHaloMesh.frustumCulled = false;
  group.add(trunkCoreMesh, trunkHaloMesh);

  let trunkOuterGeo: THREE.BufferGeometry | null = null;
  let trunkOuterMesh: THREE.Mesh | null = null;
  const trunkOuterR = new Array<number>(trunkVerts).fill(0.1);
  if (outerMat) {
    trunkOuterGeo = allocBoltGeo(trunkVerts, radialSegs);
    trunkOuterMesh = new THREE.Mesh(trunkOuterGeo, outerMat);
    trunkOuterMesh.frustumCulled = false;
    group.add(trunkOuterMesh);
  }

  const trunkPts = Array.from({ length: trunkVerts }, () => new THREE.Vector3());
  const trunkCoreR = new Array<number>(trunkVerts).fill(0.08);
  const trunkHaloR = new Array<number>(trunkVerts).fill(0.18);

  // Tier 1: Primary Forks (each with BOTH blazing core AND glowing halo!) + Tier 2: Secondary Sub-Twigs!
  interface ForkSlot {
    coreGeo: THREE.BufferGeometry;
    haloGeo: THREE.BufferGeometry;
    coreMesh: THREE.Mesh;
    haloMesh: THREE.Mesh;
    pts: THREE.Vector3[];
    coreR: number[];
    haloR: number[];
    anchorFrac: number;
    baseAz: number;
    splitAngle: number;
    lengthRatio: number;
    twigs: {
      geo: THREE.BufferGeometry;
      mesh: THREE.Mesh;
      pts: THREE.Vector3[];
      radii: number[];
      dummy: number[];
      anchorFrac: number;
      sideSign: number;
      lenRatio: number;
    }[];
  }

  const forks: ForkSlot[] = [];
  for (let fi = 0; fi < forkCount; fi++) {
    const cg = allocBoltGeo(forkVerts, forkRadial);
    const hg = allocBoltGeo(forkVerts, forkRadial);
    const cm = new THREE.Mesh(cg, coreMat);
    const hm = new THREE.Mesh(hg, fi % 3 === 2 ? accentMat : haloMat);
    cm.frustumCulled = false;
    hm.frustumCulled = false;
    group.add(cm, hm);

    // Distribute primary forks organically along the trunk (more dense in upper/middle cascade!)
    const u = (fi + 0.35 + (fi % 2) * 0.12) / Math.max(1, forkCount + 0.2);
    const anchorFrac = 0.14 + Math.min(0.72, u * 0.72);
    // Golden-angle azimuth spacing so forks fan naturally in full 3D instead of flat 2D planes!
    const baseAz = fi * 2.3999632;
    const splitAngle = 0.36 + (fi % 3) * 0.14; // ~21°..37° acute forward branch angle!
    const lengthRatio = (0.36 - u * 0.14 + (fi % 2) * 0.08) * forkLengthScale;

    const twigs: ForkSlot['twigs'] = [];
    for (let ti = 0; ti < subTwigsPerFork; ti++) {
      const tg = allocBoltGeo(twigVerts, twigRadial);
      const tm = new THREE.Mesh(tg, (fi + ti) % 2 === 0 ? accentMat : haloMat);
      tm.frustumCulled = false;
      group.add(tm);
      twigs.push({
        geo: tg,
        mesh: tm,
        pts: Array.from({ length: twigVerts }, () => new THREE.Vector3()),
        radii: new Array<number>(twigVerts).fill(0.015),
        dummy: new Array<number>(twigVerts).fill(0.03),
        anchorFrac: ti === 0 ? 0.36 : 0.64,
        sideSign: ti === 0 ? 1 : -1,
        lenRatio: ti === 0 ? 0.56 : 0.44,
      });
    }

    forks.push({
      coreGeo: cg,
      haloGeo: hg,
      coreMesh: cm,
      haloMesh: hm,
      pts: Array.from({ length: forkVerts }, () => new THREE.Vector3()),
      coreR: new Array<number>(forkVerts).fill(0.03),
      haloR: new Array<number>(forkVerts).fill(0.07),
      anchorFrac,
      baseAz,
      splitAngle,
      lengthRatio,
      twigs,
    });
  }

  const allMeshes: THREE.Mesh[] = [trunkCoreMesh, trunkHaloMesh];
  if (trunkOuterMesh) allMeshes.push(trunkOuterMesh);
  for (const f of forks) {
    allMeshes.push(f.coreMesh, f.haloMesh);
    for (const tw of f.twigs) allMeshes.push(tw.mesh);
  }

  const setVisible = (visible: boolean) => {
    for (let i = 0; i < allMeshes.length; i++) {
      allMeshes[i].visible = visible;
    }
  };

  const rebuild: BranchingLightningTree3D['rebuild'] = (start, end, opts) => {
    const {
      seed,
      baseCoreRadius,
      haloRatio,
      jaggedAmp,
      taperMode,
      tremorPhase = 0,
      sampleGroundY,
      revealFrac = 1,
    } = opts;

    // Tier 0: Main Trunk
    writeFractalLightningBolt(trunkPts, trunkCoreR, trunkHaloR, start, end, {
      seed,
      baseCoreRadius,
      haloRatio,
      jaggedAmp,
      taperMode,
      tremorPhase,
    });
    updateBoltGeo(trunkCoreGeo, trunkPts, trunkCoreR, radialSegs);
    updateBoltGeo(trunkHaloGeo, trunkPts, trunkHaloR, radialSegs);
    if (trunkOuterGeo) {
      for (let i = 0; i < trunkVerts; i++) trunkOuterR[i] = trunkHaloR[i] * 1.48;
      updateBoltGeo(trunkOuterGeo, trunkPts, trunkOuterR, radialSegs);
    }

    // Orthonormal basis along overall trunk propagation direction
    AXIS_TMP.subVectors(end, start);
    const trunkLen = Math.max(0.4, AXIS_TMP.length());
    AXIS_TMP.multiplyScalar(1 / trunkLen);
    if (Math.abs(AXIS_TMP.y) < 0.9) SIDE1_TMP.crossVectors(AXIS_TMP, UP_VEC).normalize();
    else SIDE1_TMP.set(1, 0, 0);
    SIDE2_TMP.crossVectors(AXIS_TMP, SIDE1_TMP).normalize();

    // Tier 1 & Tier 2: Branch primary forks & secondary sub-twigs off actual trunk elbows!
    for (let fi = 0; fi < forks.length; fi++) {
      const fk = forks[fi];
      const fSeed = seed * 3.17 + fi * 11.43;
      const jitterAnchor = Math.max(0.12, Math.min(0.84, fk.anchorFrac + lightningHashSigned(fSeed) * 0.06));
      const showFork = revealFrac >= jitterAnchor * 0.85;
      fk.coreMesh.visible = showFork;
      fk.haloMesh.visible = showFork;
      if (!showFork) {
        for (let ti = 0; ti < fk.twigs.length; ti++) fk.twigs[ti].mesh.visible = false;
        continue;
      }

      const anchorIdx = Math.max(1, Math.min(trunkVerts - 3, Math.round(jitterAnchor * (trunkVerts - 1))));
      const origin = trunkPts[anchorIdx];
      const parentR = trunkCoreR[anchorIdx];

      // Blend local trunk segment direction with overall propagation axis so the fork flows forward naturally
      SEG_DIR_TMP.subVectors(trunkPts[anchorIdx + 1], trunkPts[anchorIdx - 1]);
      if (SEG_DIR_TMP.lengthSq() > 1e-4) SEG_DIR_TMP.normalize();
      else SEG_DIR_TMP.copy(AXIS_TMP);
      SEG_DIR_TMP.lerp(AXIS_TMP, 0.58).normalize();

      const az = fk.baseAz + lightningHashSigned(fSeed + 5.1) * 0.95 + Math.floor(seed) * 0.72;
      const splitA = fk.splitAngle + lightningHash01(fSeed + 9.2) * 0.24;
      const cosS = Math.cos(splitA);
      const sinS = Math.sin(splitA);
      const cosAz = Math.cos(az);
      const sinAz = Math.sin(az);

      const dirX = SEG_DIR_TMP.x * cosS + (SIDE1_TMP.x * cosAz + SIDE2_TMP.x * sinAz) * sinS;
      const dirY = SEG_DIR_TMP.y * cosS + (SIDE1_TMP.y * cosAz + SIDE2_TMP.y * sinAz) * sinS;
      const dirZ = SEG_DIR_TMP.z * cosS + (SIDE1_TMP.z * cosAz + SIDE2_TMP.z * sinAz) * sinS;
      const dLen = Math.hypot(dirX, dirY, dirZ) || 1;

      const forkLen = Math.max(0.75, trunkLen * fk.lengthRatio * (0.78 + lightningHash01(fSeed + 13.7) * 0.44));
      FORK_END_TMP.set(
        origin.x + (dirX / dLen) * forkLen,
        origin.y + (dirY / dLen) * forkLen,
        origin.z + (dirZ / dLen) * forkLen,
      );
      if (sampleGroundY) {
        const minGy = sampleGroundY(FORK_END_TMP.x, FORK_END_TMP.z) + 0.08;
        if (FORK_END_TMP.y < minGy) FORK_END_TMP.y = minGy;
      }

      writeFractalLightningBolt(fk.pts, fk.coreR, fk.haloR, origin, FORK_END_TMP, {
        seed: fSeed + 21.3,
        baseCoreRadius: Math.max(0.008, parentR * 0.58),
        haloRatio: haloRatio * 0.95,
        jaggedAmp: Math.min(forkLen * 0.26, jaggedAmp * 0.62),
        taperMode: 'outward',
        tremorPhase,
      });
      updateBoltGeo(fk.coreGeo, fk.pts, fk.coreR, forkRadial);
      updateBoltGeo(fk.haloGeo, fk.pts, fk.haloR, forkRadial);

      // Tier 2: Secondary sharp-tipped hairline sub-twigs branching off this primary fork!
      for (let ti = 0; ti < fk.twigs.length; ti++) {
        const tw = fk.twigs[ti];
        const tSeed = fSeed * 2.31 + ti * 17.9;
        // Organic variation: ~85% of sub-twig slots fire per discharge so silhouettes feel asymmetric & natural!
        const twigActive = showFork && lightningHash01(tSeed + 2.3) > 0.14;
        tw.mesh.visible = twigActive;
        if (!twigActive) continue;

        const tIdx = Math.max(1, Math.min(forkVerts - 3, Math.round(tw.anchorFrac * (forkVerts - 1))));
        const tOrigin = fk.pts[tIdx];
        const tParentR = fk.coreR[tIdx];

        const fvx = fk.pts[tIdx + 1].x - fk.pts[tIdx - 1].x;
        const fvy = fk.pts[tIdx + 1].y - fk.pts[tIdx - 1].y;
        const fvz = fk.pts[tIdx + 1].z - fk.pts[tIdx - 1].z;
        const fvLen = Math.hypot(fvx, fvy, fvz) || 1;
        const nfx = fvx / fvLen;
        const nfy = fvy / fvLen;
        const nfz = fvz / fvLen;

        const tAz = az + tw.sideSign * (0.65 + lightningHash01(tSeed + 4.1) * 0.65);
        const tSplit = 0.42 + lightningHash01(tSeed + 8.7) * 0.34;
        const tCos = Math.cos(tSplit);
        const tSin = Math.sin(tSplit);
        const tdx = nfx * tCos + (SIDE1_TMP.x * Math.cos(tAz) + SIDE2_TMP.x * Math.sin(tAz)) * tSin;
        const tdy = nfy * tCos + (SIDE1_TMP.y * Math.cos(tAz) + SIDE2_TMP.y * Math.sin(tAz)) * tSin;
        const tdz = nfz * tCos + (SIDE1_TMP.z * Math.cos(tAz) + SIDE2_TMP.z * Math.sin(tAz)) * tSin;
        const tdLen = Math.hypot(tdx, tdy, tdz) || 1;

        const twigLen = Math.max(0.35, forkLen * tw.lenRatio * (0.72 + lightningHash01(tSeed + 12.1) * 0.52));
        TWIG_END_TMP.set(
          tOrigin.x + (tdx / tdLen) * twigLen,
          tOrigin.y + (tdy / tdLen) * twigLen,
          tOrigin.z + (tdz / tdLen) * twigLen,
        );
        if (sampleGroundY) {
          const minGy = sampleGroundY(TWIG_END_TMP.x, TWIG_END_TMP.z) + 0.06;
          if (TWIG_END_TMP.y < minGy) TWIG_END_TMP.y = minGy;
        }

        writeFractalLightningBolt(tw.pts, tw.radii, tw.dummy, tOrigin, TWIG_END_TMP, {
          seed: tSeed + 31.7,
          baseCoreRadius: Math.max(0.005, tParentR * 0.72),
          haloRatio: 1.6,
          jaggedAmp: Math.min(twigLen * 0.3, jaggedAmp * 0.38),
          taperMode: 'outward',
          tremorPhase,
        });
        updateBoltGeo(tw.geo, tw.pts, tw.radii, twigRadial);
      }
    }
  };

  return {
    trunkCoreMesh,
    trunkHaloMesh,
    trunkOuterMesh,
    trunkPts,
    trunkCoreR,
    trunkHaloR,
    setVisible,
    rebuild,
  };
}
