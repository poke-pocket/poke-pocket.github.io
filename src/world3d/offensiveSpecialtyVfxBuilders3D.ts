import * as THREE from 'three';
import { PARTICLE_KIND, type PhysicalParticleKind } from './physicalParticleField3D';
import type { BuiltSignatureVfx, SignatureVfxBuilderContext } from './moveSignatureVfxBuilders3D';

function rnd(a: number, b: number): number {
  return a + Math.random() * (b - a);
}

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - (1 - c) * (1 - c) * (1 - c);
}

function smooth01(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

export interface ForwardCasterTracker {
  /** Live 3D world position locked 1:1 onto the advancing caster; freezes cleanly at impact apex when caster hops back! */
  readonly pos: THREE.Vector3;
  readonly startPos: THREE.Vector3;
  /** Monotonic normalized forward progress along `start -> to` in `[0, 1]` */
  readonly progress: number;
  /** True once the caster reaches impact apex, starts hopping back, or completes fallback arrival time */
  readonly arrived: boolean;
  /** Age (in seconds) when `arrived` first became true, or `-1` before arrival */
  readonly arrivedAge: number;
  /** True once `getCasterPos` has actively moved forward (`> 0.22m`) */
  readonly liveDriven: boolean;
  /** Call once per frame inside `update(dt, age, p)` */
  step(age: number): void;
}

/**
 * Monotonic forward caster tracker shared across ALL `spin_roll`, `dash_through`, `leap_slam`, and `melee_rush` VFX:
 * - Zero speed lag: when `ctx.getCasterPos` moves forward, `tracker.pos` locks 1:1 onto the Pokémon's live world position.
 * - Zero backward drag: the instant the Pokémon begins its post-hit return hop (`proj < maxProj - 0.18`), `tracker.pos`
 *   freezes at the furthest impact apex so wheels/comets/wings/waves finish bursting at the target cleanly.
 * - Stationary/headless fallback: smoothly advances along `start -> to` over `fallbackArrivalSec` if caster stands still.
 */
export function createForwardCasterTracker(
  ctx: Pick<SignatureVfxBuilderContext, 'from' | 'to' | 'dirX' | 'dirZ' | 'groundAtTo' | 'sampleGroundY' | 'getCasterPos'>,
  opts: {
    fallbackArrivalSec: number;
    anticipationSec?: number;
    arriveProgress?: number;
  },
): ForwardCasterTracker {
  const { from, to, dirX, dirZ, groundAtTo, sampleGroundY, getCasterPos } = ctx;
  const fallbackArrivalSec = Math.max(0.18, opts.fallbackArrivalSec);
  const anticipationSec = Math.max(0, opts.anticipationSec ?? 0);
  const arriveProgress = opts.arriveProgress ?? 0.9;
  const liveTmp = new THREE.Vector3();
  const hasInit = getCasterPos ? getCasterPos(liveTmp) : false;
  const startPos = hasInit
    ? liveTmp.clone()
    : new THREE.Vector3(from.x, sampleGroundY(from.x, from.z) + 0.65, from.z);
  const totalDist = Math.max(0.5, (to.x - startPos.x) * dirX + (to.z - startPos.z) * dirZ);
  const pos = startPos.clone();
  const apexPos = startPos.clone();

  let maxProj = 0;
  let everMovedForward = false;
  let lockedAtApex = false;
  let progress = 0;
  let arrived = false;
  let arrivedAge = -1;

  const markArrived = (age: number) => {
    if (!arrived) {
      arrived = true;
      arrivedAge = age;
    }
  };

  return {
    pos,
    startPos,
    get progress() {
      return progress;
    },
    get arrived() {
      return arrived;
    },
    get arrivedAge() {
      return arrivedAge;
    },
    get liveDriven() {
      return everMovedForward;
    },
    step(age: number) {
      const hasLive = getCasterPos ? getCasterPos(liveTmp) : false;
      const proj = hasLive ? (liveTmp.x - startPos.x) * dirX + (liveTmp.z - startPos.z) * dirZ : 0;

      if (hasLive && proj > 0.22) {
        everMovedForward = true;
      }

      if (everMovedForward) {
        if (!lockedAtApex) {
          if (proj < maxProj - 0.18) {
            lockedAtApex = true;
            pos.copy(apexPos);
            progress = Math.max(progress, 1.0);
            markArrived(age);
          } else {
            if (proj >= maxProj - 0.06) {
              maxProj = Math.max(maxProj, proj);
              pos.copy(liveTmp);
              apexPos.copy(liveTmp);
            }
            progress = Math.min(1, Math.max(0, maxProj / totalDist));
            if (progress >= arriveProgress || age >= fallbackArrivalSec + 0.06) {
              markArrived(age);
            }
          }
        }
        return;
      }

      if (hasLive && age <= anticipationSec + 0.06) {
        pos.copy(liveTmp);
        apexPos.copy(liveTmp);
        progress = Math.min(1, Math.max(0, proj / totalDist));
        return;
      }

      const moveDur = Math.max(0.16, fallbackArrivalSec - anticipationSec);
      const rawT = Math.min(1, Math.max(0, (age - anticipationSec) / moveDur));
      const smoothT = 1 - Math.pow(1 - rawT, 2.2);
      progress = smoothT;
      pos.set(
        THREE.MathUtils.lerp(startPos.x, to.x, smoothT),
        THREE.MathUtils.lerp(startPos.y, groundAtTo + 0.65, smoothT),
        THREE.MathUtils.lerp(startPos.z, to.z, smoothT),
      );
      apexPos.copy(pos);
      if (rawT >= 0.96) {
        markArrived(age);
      }
    },
  };
}

function makeMatGlossy(
  ctx: SignatureVfxBuilderContext,
  color: number,
  emissive: number,
  emissiveIntensity: number,
  shininess: number,
  specular: number,
  opacity: number,
): THREE.Material {
  if (ctx.makeGlossyMat) {
    return ctx.makeGlossyMat(color, emissive, emissiveIntensity, shininess, specular, opacity);
  }
  return ctx.makeLambertMat(color, emissive, emissiveIntensity, opacity);
}

function makeMatLitEnergy(
  ctx: SignatureVfxBuilderContext,
  color: number,
  opacity = 0.92,
  additive = false,
): THREE.MeshPhongMaterial {
  if (ctx.makeLitEnergyMat) {
    return ctx.makeLitEnergyMat(color, opacity, additive, color, additive ? 0.56 : 0.48);
  }
  if (ctx.makeGlossyMat) {
    return ctx.makeGlossyMat(color, color, 0.48, 112, 0xffffff, opacity);
  }
  return ctx.makeLambertMat(color, color, 0.48, opacity) as unknown as THREE.MeshPhongMaterial;
}

function particleKindForType(skillType: string): PhysicalParticleKind {
  switch (skillType) {
    case 'fire':
      return PARTICLE_KIND.FIRE;
    case 'water':
      return PARTICLE_KIND.WATER;
    case 'ice':
      return PARTICLE_KIND.ICE;
    case 'electric':
      return PARTICLE_KIND.ELECTRIC;
    case 'grass':
      return PARTICLE_KIND.LEAF;
    case 'poison':
      return PARTICLE_KIND.POISON;
    case 'ground':
    case 'rock':
      return PARTICLE_KIND.EARTH;
    case 'psychic':
    case 'fairy':
      return PARTICLE_KIND.PSYCHIC;
    case 'ghost':
    case 'dark':
      return PARTICLE_KIND.STEAM;
    default:
      return PARTICLE_KIND.ENERGY;
  }
}

// ============================================================================
// BATCH 4 (P3): 12 AUTHENTIC OFFENSIVE 3D VFX FAMILIES (DE-HOMOGENIZING ATTACKS)
// ============================================================================

/**
 * 4.1 `martial_kick_arc` (14 Kick moves: double_kick, mega_kick, blaze_kick, jump_kick, trop_kick, thunderous_kick, triple_axel, axe_kick, etc.)
 *     Wide sweeping kinetic heel-arc shock ribbons + directional Mach air-burst cone + elemental trail — ZERO sword blades!
 */
export function buildMartialKickArcVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, to, groundAtTo, dirX, dirZ, perpX, perpZ, yaw, scaleBoost, colBright, colMid, colDeep, skillId, skillType, styleProfile, geos, allocBoltGeo, updateBoltGeo } = ctx;
  const idLow = skillId.toLowerCase();
  const isAxe = idLow === 'axe_kick' || idLow === 'jump_kick' || idLow === 'high_jump_kick';
  const kickHits = Math.max(1, Math.min(4, styleProfile.burstWaves || (idLow.includes('triple') ? 3 : idLow.includes('double') ? 2 : 1)));
  const eCount = Math.max(0.25, Math.min(4.0, ctx.entityCountMult ?? 1.0));
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const clampedScale = Math.min(2.1, scaleBoost);

  const arcMat = makeMatLitEnergy(ctx, colBright, 0.94, false);
  const trailMat = makeMatLitEnergy(ctx, colMid, 0.84, false);
  const coneMat = makeMatLitEnergy(ctx, 0xffffff, 0.8, false);
  coneMat.depthWrite = false;

  const arcCount = Math.max(kickHits, Math.min(6, Math.round(kickHits * Math.sqrt(eCount))));
  const arcs: { geo: THREE.BufferGeometry; mesh: THREE.Mesh; pts: THREE.Vector3[]; rads: number[]; delay: number; pitch: number; flip: number }[] = [];
  for (let i = 0; i < arcCount; i++) {
    const geo = allocBoltGeo(16, 5);
    const mesh = new THREE.Mesh(geo, i % 2 === 0 ? arcMat : trailMat);
    mesh.visible = false;
    group.add(mesh);
    arcs.push({
      geo,
      mesh,
      pts: Array.from({ length: 16 }, () => new THREE.Vector3()),
      rads: new Array<number>(16).fill(0.08),
      delay: (i / Math.max(1, arcCount)) * 0.34,
      pitch: isAxe ? 1.1 : (i % 2 === 0 ? 0.25 : -0.35),
      flip: i % 2 === 0 ? 1 : -1,
    });
  }

  // Directional kinetic Mach burst cone slamming through impact point
  const shockCone = new THREE.Mesh(geos.shockConeGeo, coneMat);
  const shockRingGeo = allocBoltGeo(21, 4);
  const shockRing = new THREE.Mesh(shockRingGeo, trailMat);
  const ringPts = Array.from({ length: 21 }, () => new THREE.Vector3());
  const ringRads = new Array<number>(21).fill(0.06);
  group.add(shockCone, shockRing);

  const lightIndex = ctx.claimLight(colMid, 12 * clampedScale);
  let burstHit = false;
  const duration = (0.95 + kickHits * 0.2) * styleProfile.durationScale;

  return {
    duration,
    lightIndex,
    update: (_dt, _age, p) => {
      const fade = p > 0.74 ? Math.max(0, 1 - (p - 0.74) / 0.26) : 1;
      arcMat.opacity = fade * 0.94;
      trailMat.opacity = fade * 0.78;
      coneMat.opacity = fade * 0.68;

      if (!burstHit && p > 0.16) {
        burstHit = true;
        particles.spawnBurst({
          x: to.x,
          y: groundAtTo + 0.95 * clampedScale,
          z: to.z,
          kind: particleKindForType(skillType),
          count: 14 + kickHits * 4,
          speedMin: 3.5,
          speedMax: 9.5,
          dirX,
          dirY: 0.3,
          dirZ,
          upBias: 2.2,
          spread: 1.5,
          radiusMin: 0.08,
          radiusMax: 0.17,
          lifeMin: 0.45,
          lifeMax: 1.0,
          palette: [0xffffff, colBright, colMid, colDeep],
        });
      }

      const cy = groundAtTo + 1.05 * clampedScale;
      for (const a of arcs) {
        const lp = (p - a.delay) / 0.56;
        if (lp < 0 || lp > 1 || fade <= 0.02) {
          a.mesh.visible = false;
          continue;
        }
        a.mesh.visible = true;
        const sweep = easeOutCubic(lp);
        const env = Math.sin(lp * Math.PI);
        const kickR = (1.65 + sweep * 0.75) * clampedScale * eSize;
        for (let k = 0; k < 16; k++) {
          const u = k / 15;
          const theta = (-1.35 + (u * 2.7) * sweep) * a.flip * ctx.castSpinSign;
          const fwd = Math.cos(theta) * kickR;
          const lat = Math.sin(theta) * kickR;
          if (isAxe) {
            // Overhead vertical heel-drop crescent!
            a.pts[k].set(to.x + dirX * (lat * 0.85) + perpX * (a.flip * 0.15), cy + fwd * 0.95 + 0.35 * clampedScale, to.z + dirZ * (lat * 0.85) + perpZ * (a.flip * 0.15));
          } else {
            // Wide sweeping roundhouse / flying kick kinetic arc!
            a.pts[k].set(
              to.x + dirX * (fwd * 0.75 - 0.35 * clampedScale) + perpX * lat,
              cy + Math.sin(theta) * kickR * a.pitch,
              to.z + dirZ * (fwd * 0.75 - 0.35 * clampedScale) + perpZ * lat,
            );
          }
          a.rads[k] = 0.14 * Math.sin(u * Math.PI) * clampedScale * eSize * env;
        }
        updateBoltGeo(a.geo, a.pts, a.rads, 5);
      }

      // Mach impact cone & pressure ring
      const impP = Math.min(1, Math.max(0, (p - 0.14) / 0.45));
      const impEnv = Math.sin(impP * Math.PI);
      shockCone.visible = impEnv > 0.03;
      if (shockCone.visible) {
        shockCone.position.set(to.x + dirX * (0.4 + impP * 1.1) * clampedScale, cy, to.z + dirZ * (0.4 + impP * 1.1) * clampedScale);
        shockCone.rotation.set(Math.PI * 0.5, 0, -yaw);
        shockCone.scale.set((0.85 + impP * 1.35) * clampedScale * eSize, (0.9 + impP * 1.1) * clampedScale * eSize, (0.85 + impP * 1.35) * clampedScale * eSize);
      }

      const ringR = (0.35 + impP * 2.35) * clampedScale * eSize;
      for (let k = 0; k < 21; k++) {
        const th = (k / 20) * Math.PI * 2;
        ringPts[k].set(to.x + perpX * Math.cos(th) * ringR, cy + Math.sin(th) * ringR, to.z + perpZ * Math.cos(th) * ringR);
        ringRads[k] = 0.065 * impEnv * clampedScale * eSize;
      }
      updateBoltGeo(shockRingGeo, ringPts, ringRads, 4);

      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(to.x, cy, to.z);
        ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.4 * clampedScale;
      }
    },
  };
}

/**
 * 4.2 `claw_rake_slash` (6 Claw moves: scratch, slash, metal_claw, crush_claw, dragon_claw, shadow_claw)
 *     3 unmistakable parallel curved beast-claw gouge ribbons ripping simultaneously across target!
 */
export function buildClawRakeSlashVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, to, groundAtTo, dirX, dirZ, perpX, perpZ, scaleBoost, colBright, colMid, colDeep, skillId, skillType, styleProfile, allocBoltGeo, updateBoltGeo } = ctx;
  const idLow = skillId.toLowerCase();
  const isMetal = idLow === 'metal_claw';
  const isDragon = idLow === 'dragon_claw';
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const clampedScale = Math.min(2.1, scaleBoost);

  const coreMat = makeMatGlossy(ctx, isMetal ? 0xf8fafc : colBright, isDragon ? 0x51cf66 : colMid, 0.58, 145, 0xffffff, 0.96);
  const rimMat = makeMatLitEnergy(ctx, isDragon ? 0x51cf66 : colMid, 0.88, false);

  // 3 parallel curved claw marks (plus outer rim ribbons for rich layered contrast!)
  const claws: { geo: THREE.BufferGeometry; mesh: THREE.Mesh; pts: THREE.Vector3[]; rads: number[]; offset: number }[] = [];
  for (let i = 0; i < 3; i++) {
    const geo = allocBoltGeo(14, 5);
    const mesh = new THREE.Mesh(geo, i === 1 ? coreMat : rimMat);
    group.add(mesh);
    claws.push({
      geo,
      mesh,
      pts: Array.from({ length: 14 }, () => new THREE.Vector3()),
      rads: new Array<number>(14).fill(0.08),
      offset: (i - 1) * 0.44 * clampedScale * eSize,
    });
  }

  const lightIndex = ctx.claimLight(isDragon ? 0x51cf66 : colMid, 11 * clampedScale);
  let raked = false;
  const duration = 1.05 * styleProfile.durationScale;

  return {
    duration,
    lightIndex,
    update: (_dt, _age, p) => {
      const sweep = easeOutCubic(Math.min(1, p / 0.36));
      const fade = p > 0.55 ? Math.max(0, 1 - (p - 0.55) / 0.45) : 1;
      (coreMat as THREE.MeshLambertMaterial).opacity = fade * 0.96;
      rimMat.opacity = fade * 0.84;

      if (!raked && p > 0.14) {
        raked = true;
        particles.spawnBurst({
          x: to.x,
          y: groundAtTo + 1.15 * clampedScale,
          z: to.z,
          kind: isMetal ? PARTICLE_KIND.ELECTRIC : particleKindForType(skillType),
          count: 16,
          speedMin: 3.0,
          speedMax: 8.5,
          upBias: 2.0,
          spread: 1.4,
          radiusMin: 0.07,
          radiusMax: 0.15,
          lifeMin: 0.4,
          lifeMax: 0.9,
          palette: [0xffffff, colBright, colMid, colDeep],
        });
      }

      const cy = groundAtTo + 1.15 * clampedScale;
      const span = 2.45 * clampedScale * eSize;
      for (const cl of claws) {
        for (let k = 0; k < 14; k++) {
          const u = (k / 13) * sweep;
          const diag = (u - 0.5) * span;
          const bow = Math.sin(u * Math.PI) * 0.48 * clampedScale;
          // 45° diagonal top-left -> bottom-right triple claw rake!
          cl.pts[k].set(
            to.x + perpX * (diag * 0.82 * ctx.castSpinSign + cl.offset * 0.8) - dirX * (0.35 * clampedScale - bow),
            cy - diag * 0.85 + cl.offset * 0.65 + bow * 0.35,
            to.z + perpZ * (diag * 0.82 * ctx.castSpinSign + cl.offset * 0.8) - dirZ * (0.35 * clampedScale - bow),
          );
          // Razor tapered claw tip at both ends, bold center gouge!
          cl.rads[k] = 0.115 * Math.sin((k / 13) * Math.PI) * clampedScale * eSize * fade;
        }
        updateBoltGeo(cl.geo, cl.pts, cl.rads, 5);
      }

      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(to.x, cy, to.z);
        ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.0 * clampedScale;
      }
    },
  };
}

/**
 * 4.3 `wing_gust_cleave` (5 Wing moves: wing_attack, steel_wing, dual_wingbeat, esper_wing, aerial_ace)
 *     Twin symmetric sweeping aerodynamic wing-blade arcs + fluttering sculpted feathers!
 */
export function buildWingGustCleaveVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, dirX, dirZ, perpX, perpZ, scaleBoost, colBright, colMid, colDeep, skillId, styleProfile, geos, allocBoltGeo, updateBoltGeo } = ctx;
  const idLow = skillId.toLowerCase();
  const isSteel = idLow === 'steel_wing';
  const isEsper = idLow === 'esper_wing';
  const eCount = Math.max(0.25, Math.min(4.0, ctx.entityCountMult ?? 1.0));
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const clampedScale = Math.min(2.1, scaleBoost);

  const wingMat = makeMatGlossy(
    ctx,
    isSteel ? 0xf1f5f9 : isEsper ? 0xf5d0fe : 0xe0f7ff,
    isSteel ? 0x94a3b8 : isEsper ? 0xc026d3 : 0x38bdf8,
    0.48,
    isSteel ? 160 : 100,
    0xffffff,
    0.94,
  );
  const featherMat = makeMatGlossy(
    ctx,
    isSteel ? 0xe2e8f0 : isEsper ? 0xf472b6 : 0xffffff,
    isSteel ? 0x94a3b8 : isEsper ? 0xc084fc : 0xbae6fd,
    isEsper ? 0.52 : 0.36,
    isSteel ? 155 : 108,
    0xffffff,
    0.95,
  );

  // Twin symmetric wide wing-sweep arcs (Left wing + Right wing sweeping forward simultaneously!)
  const wings = [-1, 1].map((side) => {
    const geo = allocBoltGeo(16, 5);
    const mesh = new THREE.Mesh(geo, wingMat);
    group.add(mesh);
    return { side, geo, mesh, pts: Array.from({ length: 16 }, () => new THREE.Vector3()), rads: new Array<number>(16).fill(0.1) };
  });

  const featherCount = Math.max(8, Math.min(22, Math.round(12 * eCount)));
  const feathers: { mesh: THREE.Mesh; side: number; spd: number; lift: number; phase: number; sc: number }[] = [];
  for (let i = 0; i < featherCount; i++) {
    const m = new THREE.Mesh(geos.sculptedPetalGeo ?? geos.crescentSlashGeo, featherMat);
    group.add(m);
    feathers.push({
      mesh: m,
      side: i % 2 === 0 ? 1 : -1,
      spd: rnd(1.5, 3.6) * clampedScale,
      lift: rnd(0.8, 2.2) * clampedScale,
      phase: rnd(0, Math.PI * 2),
      sc: rnd(0.26, 0.44) * clampedScale * eSize,
    });
  }

  const lightIndex = ctx.claimLight(isSteel ? 0xcbd5e1 : isEsper ? 0xe879f9 : 0x7dd3fc, 11 * clampedScale);
  const wingTracker = createForwardCasterTracker(ctx, {
    fallbackArrivalSec: 0.42,
    anticipationSec: 0.11,
    arriveProgress: 0.88,
  });
  let burst = false;
  const duration = 1.12 * styleProfile.durationScale;

  return {
    duration,
    lightIndex,
    update: (_dt, age, p) => {
      wingTracker.step(age);
      const sweep = wingTracker.progress;
      const fade = p > 0.68 ? Math.max(0, 1 - (p - 0.68) / 0.32) : 1;
      (wingMat as THREE.MeshLambertMaterial).opacity = fade * 0.94;
      featherMat.opacity = fade * 0.92;

      const cx = wingTracker.pos.x;
      const cz = wingTracker.pos.z;
      const cy = Math.max(wingTracker.pos.y + 0.25 * clampedScale, ctx.sampleGroundY(cx, cz) + 0.92 * clampedScale);

      if (!burst && wingTracker.arrived) {
        burst = true;
        particles.spawnBurst({
          x: cx,
          y: cy,
          z: cz,
          kind: isSteel ? PARTICLE_KIND.ELECTRIC : PARTICLE_KIND.STEAM,
          count: 14,
          speedMin: 2.8,
          speedMax: 7.5,
          dirX,
          dirY: 0.35,
          dirZ,
          upBias: 2.0,
          spread: 1.5,
          radiusMin: 0.07,
          radiusMax: 0.14,
          lifeMin: 0.5,
          lifeMax: 1.1,
          palette: [0xffffff, colBright, colMid, colDeep],
        });
      }

      const span = 2.65 * clampedScale * eSize;

      for (const w of wings) {
        for (let k = 0; k < 16; k++) {
          const u = k / 15;
          // Graceful gull-wing aerodynamic camber sweeping right off the dashing Pokémon's shoulders!
          const lat = w.side * (0.25 + u * span);
          const back = -Math.pow(u, 1.35) * 1.45 * clampedScale + Math.sin(sweep * Math.PI) * 0.6 * clampedScale;
          const arch = Math.sin(u * Math.PI * 0.92) * 0.78 * clampedScale;
          w.pts[k].set(cx + perpX * lat + dirX * back, cy + arch, cz + perpZ * lat + dirZ * back);
          w.rads[k] = 0.16 * (1 - u * 0.72) * clampedScale * eSize * fade;
        }
        updateBoltGeo(w.geo, w.pts, w.rads, 5);
      }

      const featherOriginX = wingTracker.arrived ? cx : THREE.MathUtils.lerp(wingTracker.startPos.x, cx, 0.72);
      const featherOriginZ = wingTracker.arrived ? cz : THREE.MathUtils.lerp(wingTracker.startPos.z, cz, 0.72);
      const featherAgeT = wingTracker.arrived
        ? Math.min(1, (age - wingTracker.arrivedAge) / Math.max(0.25, duration - wingTracker.arrivedAge))
        : sweep * 0.45;
      for (const f of feathers) {
        const dist = f.spd * featherAgeT;
        f.mesh.visible = fade > 0.04;
        f.mesh.position.set(
          featherOriginX + perpX * f.side * (0.4 + dist * 0.75) + dirX * (dist * 0.45),
          Math.max(ctx.sampleGroundY(featherOriginX, featherOriginZ) + 0.15, cy + f.lift * Math.sin(featherAgeT * Math.PI) - featherAgeT * 0.55 * clampedScale),
          featherOriginZ + perpZ * f.side * (0.4 + dist * 0.75) + dirZ * (dist * 0.45),
        );
        f.mesh.rotation.set(age * 4 + f.phase, age * 3 * f.side, Math.sin(age * 6 + f.phase) * 0.6);
        f.mesh.scale.set(f.sc * fade, f.sc * 0.45 * fade, f.sc * 0.35 * fade);
      }

      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(cx, cy, cz);
        ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 2.8 * clampedScale;
      }
    },
  };
}

/**
 * 4.4 `specialty_throw_bomb` (11 moves with unmistakable bespoke sculpted HD-2D 3D props:
 *     `egg_bomb` speckled sculpted ovoid egg + curved shell shards,
 *     `octazooka` jet-black pressurized ink cannonball + trailing ink rings,
 *     `present` beveled crimson gift cube + gold cross ribbons + 3D bow loops,
 *     `anchor_shot` forged naval anchor + real interlocking 3D steel chain links,
 *     `malignant_chain` interlocking violet-metal poison chain links wrapping target,
 *     `salt_cure` gleaming beveled cubic crystalline salt blocks,
 *     `syrup_bomb` glazed candy-apple orb with stem & caramel drip collar,
 *     `sludge` boiling cluster of toxic ooze globules,
 *     `scorching_sands` superheated ember-sand volley + molten quartz shards,
 *     `population_bomb` rapid multi-hit comic impact flurry + golden star rings,
 *     `infestation` winged 3D iridescent insect swarm)
 */
export function buildSpecialtyThrowBombVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, muzzle, to, groundAtTo, perpX, perpZ, yaw, scaleBoost, colBright, colMid, colDeep, skillId, styleProfile, geos } = ctx;
  const idLow = skillId.toLowerCase();
  const isEgg = idLow === 'egg_bomb';
  const isInk = idLow === 'octazooka';
  const isPresent = idLow === 'present';
  const isAnchor = idLow === 'anchor_shot';
  const isChain = idLow === 'malignant_chain';
  const isSalt = idLow === 'salt_cure';
  const isInfest = idLow === 'infestation';
  const isSyrup = idLow === 'syrup_bomb';
  const isSludge = idLow === 'sludge';
  const isScorch = idLow === 'scorching_sands';
  const isPopBomb = idLow === 'population_bomb';

  const eCount = Math.max(0.25, Math.min(4.0, ctx.entityCountMult ?? 1.0));
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const clampedScale = Math.min(2.1, scaleBoost);

  const lightIndex = ctx.claimLight(
    isInk ? 0x334155 : isSalt ? 0xf8fafc : isPresent ? 0xff6b6b : isChain ? 0xa855f7 : isSyrup ? 0xea580c : colMid,
    11 * clampedScale,
  );
  let detonated = false;

  // VARIANT A: `salt_cure` — volley of gleaming beveled cubic crystalline rock-salt blocks encrusting target!
  if (isSalt) {
    const saltMat = makeMatGlossy(ctx, 0xf8fafc, 0xbae6fd, 0.28, 165, 0xffffff, 0.96);
    const rimSaltMat = makeMatGlossy(ctx, 0xe0f2fe, 0x7dd3fc, 0.35, 180, 0xffffff, 0.94);
    const cubeCount = Math.max(8, Math.min(24, Math.round(14 * eCount)));
    const cubes: { mesh: THREE.Mesh; delay: number; tx: number; ty: number; tz: number; sc: number; rot: number }[] = [];
    for (let i = 0; i < cubeCount; i++) {
      const m = new THREE.Mesh(geos.beveledCubeGeo ?? geos.diamondGemGeo ?? geos.rockSlabGeo, i % 3 === 0 ? rimSaltMat : saltMat);
      m.visible = false;
      group.add(m);
      const a = (i / cubeCount) * Math.PI * 2 + rnd(-0.2, 0.2);
      const rr = rnd(0.35, 1.38) * clampedScale;
      cubes.push({
        mesh: m,
        delay: (i / cubeCount) * 0.28,
        tx: to.x + Math.cos(a) * rr,
        ty: groundAtTo + rnd(0.24, 1.65) * clampedScale,
        tz: to.z + Math.sin(a) * rr,
        sc: rnd(0.28, 0.52) * clampedScale * eSize,
        rot: rnd(0, Math.PI),
      });
    }
    const duration = 2.05 * styleProfile.durationScale;
    return {
      duration,
      lightIndex,
      update: (_dt, age, p) => {
        const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
        (saltMat as THREE.MeshLambertMaterial).opacity = fade * 0.96;
        (rimSaltMat as THREE.MeshLambertMaterial).opacity = fade * 0.94;
        for (const c of cubes) {
          const lp = (p - c.delay) / 0.28;
          if (lp < 0 || fade <= 0.02) {
            c.mesh.visible = false;
            continue;
          }
          c.mesh.visible = true;
          const t = Math.min(1, lp);
          c.mesh.position.set(
            THREE.MathUtils.lerp(muzzle.x, c.tx, t),
            THREE.MathUtils.lerp(muzzle.y + 0.1, c.ty, t) + (t < 1 ? Math.sin(t * Math.PI) * 1.15 * clampedScale : 0),
            THREE.MathUtils.lerp(muzzle.z, c.tz, t),
          );
          c.mesh.rotation.set(c.rot + (t < 1 ? age * 7 : 0), c.rot, c.rot);
          c.mesh.scale.setScalar(c.sc * fade);
        }
        if (!detonated && p > 0.26) {
          detonated = true;
          particles.spawnBurst({
            x: to.x,
            y: groundAtTo + 0.95,
            z: to.z,
            kind: PARTICLE_KIND.ICE,
            count: 18,
            speedMin: 1.8,
            speedMax: 5.2,
            upBias: 2.1,
            spread: 1.25,
            radiusMin: 0.07,
            radiusMax: 0.14,
            lifeMin: 0.6,
            lifeMax: 1.2,
            palette: [0xffffff, 0xf1f5f9, 0xbae6fd],
          });
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.2, to.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 2.5 * clampedScale;
        }
      },
    };
  }

  // VARIANT B: `infestation` — swirling iridescent 3D winged insects clinging around target!
  if (isInfest) {
    const bodyMat = makeMatGlossy(ctx, 0x4d7c0f, 0xd97706, 0.36, 115, 0xfef08a, 0.96);
    const wingMat = makeMatGlossy(ctx, 0xfef08a, 0xa3e635, 0.42, 145, 0xffffff, 0.85);
    const cnt = Math.max(10, Math.min(26, Math.round(16 * eCount)));
    const bugs: {
      root: THREE.Group;
      wingL: THREE.Mesh;
      wingR: THREE.Mesh;
      ang: number;
      rad: number;
      yOff: number;
      spd: number;
      phase: number;
    }[] = [];
    for (let i = 0; i < cnt; i++) {
      const root = new THREE.Group();
      const thorax = new THREE.Mesh(geos.microOrbGeo, bodyMat);
      thorax.scale.set(0.42, 0.34, 0.68);
      const wingGeo = geos.sculptedPetalGeo ?? geos.diamondGemGeo ?? geos.microOrbGeo;
      const wingL = new THREE.Mesh(wingGeo, wingMat);
      wingL.position.set(-0.12, 0.12, 0);
      wingL.scale.set(0.45, 0.48, 0.45);
      const wingR = new THREE.Mesh(wingGeo, wingMat);
      wingR.position.set(0.12, 0.12, 0);
      wingR.scale.set(0.45, 0.48, 0.45);
      root.add(thorax, wingL, wingR);
      group.add(root);
      bugs.push({
        root,
        wingL,
        wingR,
        ang: (i / cnt) * Math.PI * 2,
        rad: rnd(0.55, 1.65) * clampedScale,
        yOff: rnd(0.35, 1.95) * clampedScale,
        spd: rnd(4.5, 8.2),
        phase: rnd(0, Math.PI * 2),
      });
    }
    const duration = 2.0 * styleProfile.durationScale;
    return {
      duration,
      lightIndex,
      update: (_dt, age, p) => {
        const launch = easeOutCubic(Math.min(1, p / 0.25));
        const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
        (bodyMat as THREE.MeshLambertMaterial).opacity = fade * 0.96;
        (wingMat as THREE.MeshLambertMaterial).opacity = fade * 0.85;
        for (const b of bugs) {
          const a = b.ang + age * b.spd * ctx.castSpinSign;
          const tx = to.x + Math.cos(a) * b.rad;
          const tz = to.z + Math.sin(a) * b.rad;
          const ty = groundAtTo + b.yOff + Math.sin(age * 9 + b.phase) * 0.24 * clampedScale;
          b.root.position.set(THREE.MathUtils.lerp(muzzle.x, tx, launch), THREE.MathUtils.lerp(muzzle.y + 0.1, ty, launch), THREE.MathUtils.lerp(muzzle.z, tz, launch));
          b.root.rotation.set(0.18, -a + (ctx.castSpinSign > 0 ? 0 : Math.PI), 0);
          b.root.scale.setScalar(0.58 * clampedScale * eSize * fade);
          const flap = Math.sin(age * 38 + b.phase) * 0.65;
          b.wingL.rotation.z = 0.6 + flap;
          b.wingR.rotation.z = -0.6 - flap;
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.2, to.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 2.0 * clampedScale;
        }
      },
    };
  }

  // VARIANT C: `population_bomb` — rapid staccato comic multi-hit cascade of impact bursts & popping star rings!
  if (isPopBomb) {
    const burstMat = makeMatGlossy(ctx, 0xfffbeb, 0xfbbf24, 0.48, 150, 0xffffff, 0.96);
    const ringMat = makeMatLitEnergy(ctx, 0xfde047, 0.92, false);
    const hitCount = Math.max(5, Math.min(14, Math.round(8 * eCount)));
    const hits: {
      orb: THREE.Mesh;
      ring: THREE.Mesh;
      ox: number;
      oy: number;
      oz: number;
      delay: number;
      sc: number;
      fired: boolean;
    }[] = [];
    for (let i = 0; i < hitCount; i++) {
      const orb = new THREE.Mesh(i % 2 === 0 ? (geos.diamondGemGeo ?? geos.microOrbGeo) : geos.microOrbGeo, burstMat);
      orb.visible = false;
      const ring = new THREE.Mesh(geos.sonicRingGeo ?? geos.ringArcGeo ?? geos.crescentSlashGeo, ringMat);
      ring.visible = false;
      group.add(orb, ring);
      hits.push({
        orb,
        ring,
        ox: rnd(-0.85, 0.85) * clampedScale,
        oy: rnd(0.45, 1.65) * clampedScale,
        oz: rnd(-0.85, 0.85) * clampedScale,
        delay: (i / hitCount) * 0.56,
        sc: rnd(0.42, 0.72) * clampedScale * eSize,
        fired: false,
      });
    }
    const duration = 1.55 * styleProfile.durationScale;
    return {
      duration,
      lightIndex,
      update: (_dt, age, p) => {
        const fade = p > 0.8 ? Math.max(0, 1 - (p - 0.8) / 0.2) : 1;
        (burstMat as THREE.MeshLambertMaterial).opacity = fade * 0.96;
        ringMat.opacity = fade * 0.92;
        for (const h of hits) {
          const lp = (p - h.delay) / 0.32;
          if (lp < 0 || lp > 1 || fade <= 0.02) {
            h.orb.visible = false;
            h.ring.visible = false;
            continue;
          }
          const env = Math.sin(lp * Math.PI);
          const rush = easeOutCubic(Math.min(1, lp * 2.1));
          const tx = to.x + h.ox;
          const ty = groundAtTo + h.oy;
          const tz = to.z + h.oz;
          h.orb.visible = true;
          h.orb.position.set(
            THREE.MathUtils.lerp(muzzle.x, tx, rush),
            THREE.MathUtils.lerp(muzzle.y + 0.1, ty, rush) + Math.sin(rush * Math.PI) * 0.55 * clampedScale,
            THREE.MathUtils.lerp(muzzle.z, tz, rush),
          );
          h.orb.rotation.set(age * 11, age * 9, age * 7);
          h.orb.scale.setScalar(h.sc * env);

          const rp = Math.max(0, (lp - 0.28) / 0.72);
          h.ring.visible = rp > 0 && rp < 1;
          if (h.ring.visible) {
            h.ring.position.set(tx, ty, tz);
            h.ring.rotation.set(0.35, yaw, age * 4);
            const rSc = (0.28 + easeOutCubic(rp) * 0.92) * h.sc * 1.45;
            h.ring.scale.set(rSc, rSc, rSc * 0.5);
          }

          if (!h.fired && lp > 0.3) {
            h.fired = true;
            ctx.addShake(0.2);
            particles.spawnBurst({
              x: tx,
              y: ty,
              z: tz,
              kind: PARTICLE_KIND.ENERGY,
              count: 6,
              speedMin: 2.4,
              speedMax: 6.4,
              upBias: 2.0,
              spread: 1.2,
              radiusMin: 0.07,
              radiusMax: 0.14,
              lifeMin: 0.35,
              lifeMax: 0.75,
              palette: [0xffffff, 0xfef08a, 0xfbbf24, 0xfb7185],
            });
          }
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.2, to.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.0 * clampedScale;
        }
      },
    };
  }

  // VARIANT D: Sculpted Bespoke 3D Projectiles (`egg_bomb`, `octazooka`, `present`, `anchor_shot`, `malignant_chain`, `syrup_bomb`, `sludge`, `scorching_sands`)
  const projGroup = new THREE.Group();
  const mainMat = makeMatGlossy(
    ctx,
    isEgg ? 0xfff8e7 : isInk ? 0x0f172a : isPresent ? 0xe11d48 : isAnchor ? 0x475569 : isChain ? 0x7e22ce : isSyrup ? 0xdc2626 : isSludge ? 0x9333ea : isScorch ? 0xf59e0b : colMid,
    isEgg ? 0xfef3c7 : isInk ? 0x1e293b : isPresent ? 0x9f1239 : isAnchor ? 0x0f766e : isChain ? 0xc026d3 : isSyrup ? 0x991b1b : isScorch ? 0xea580c : colDeep,
    isInk ? 0.14 : isScorch ? 0.56 : 0.34,
    isInk || isSyrup ? 175 : 140,
    0xffffff,
    0.98,
  );
  const accentMat = makeMatGlossy(
    ctx,
    isPresent ? 0xfbbf24 : isAnchor ? 0x94a3b8 : isChain ? 0xa3e635 : isEgg ? 0xf97316 : isSyrup ? 0x22c55e : isScorch ? 0xfef08a : colBright,
    isPresent ? 0xd97706 : isChain ? 0x65a30d : isAnchor ? 0x14b8a6 : colMid,
    0.46,
    155,
    0xffffff,
    0.98,
  );
  const darkTrimMat = makeMatGlossy(ctx, 0x334155, 0x0f172a, 0.2, 130, 0xcbd5e1, 0.98);

  if (isEgg) {
    // Authentic smooth sculpted ovoid 3D egg + golden equatorial band + sizzling fuse spark!
    const egg = new THREE.Mesh(geos.sculptedEggGeo ?? geos.microOrbGeo, mainMat);
    egg.scale.setScalar(1.18);
    const band = new THREE.Mesh(geos.ringArcGeo ?? geos.sonicRingGeo ?? geos.unitCylGeo, accentMat);
    band.position.set(0, -0.04, 0);
    band.scale.set(0.55, 0.45, 0.55);
    const fuseCap = new THREE.Mesh(geos.unitCylGeo, darkTrimMat);
    fuseCap.position.set(0, 0.72, 0);
    fuseCap.scale.set(0.11, 0.14, 0.11);
    const spark = new THREE.Mesh(geos.diamondGemGeo ?? geos.microOrbGeo, accentMat);
    spark.position.set(0, 0.88, 0);
    spark.scale.setScalar(0.18);
    projGroup.add(egg, band, fuseCap, spark);
  } else if (isPresent) {
    // Crisp beveled crimson gift cube + flush golden cross ribbons + sculpted 3D twin bow loops!
    const box = new THREE.Mesh(geos.beveledCubeGeo ?? geos.rockSlabGeo, mainMat);
    box.scale.setScalar(0.92);
    const ribX = new THREE.Mesh(geos.beveledCubeGeo ?? geos.unitCylGeo, accentMat);
    ribX.scale.set(0.98, 0.96, 0.2);
    const ribZ = new THREE.Mesh(geos.beveledCubeGeo ?? geos.unitCylGeo, accentMat);
    ribZ.scale.set(0.2, 0.96, 0.98);
    const bowGeo = geos.ringArcGeo ?? geos.sonicRingGeo ?? geos.unitCylGeo;
    const bowL = new THREE.Mesh(bowGeo, accentMat);
    bowL.position.set(-0.22, 0.62, 0);
    bowL.rotation.set(Math.PI * 0.5, 0, -0.42);
    bowL.scale.set(0.26, 0.26, 0.26);
    const bowR = new THREE.Mesh(bowGeo, accentMat);
    bowR.position.set(0.22, 0.62, 0);
    bowR.rotation.set(Math.PI * 0.5, 0, 0.42);
    bowR.scale.set(0.26, 0.26, 0.26);
    const knot = new THREE.Mesh(geos.microOrbGeo, accentMat);
    knot.position.set(0, 0.54, 0);
    knot.scale.setScalar(0.42);
    projGroup.add(box, ribX, ribZ, bowL, bowR, knot);
  } else if (isAnchor) {
    // Colossal forged 3D naval ship anchor (`geos.navalAnchorGeo`)!
    const anchorMesh = new THREE.Mesh(geos.navalAnchorGeo ?? geos.beveledAxeHeadGeo ?? geos.spikeGeo, mainMat);
    anchorMesh.scale.setScalar(1.42);
    const rimRing = new THREE.Mesh(geos.ringArcGeo ?? geos.sonicRingGeo ?? geos.unitCylGeo, accentMat);
    rimRing.position.set(0, 1.24, 0);
    rimRing.rotation.x = Math.PI * 0.5;
    rimRing.scale.set(0.32, 0.34, 0.32);
    projGroup.add(anchorMesh, rimRing);
  } else if (isChain) {
    // Pecharunt's barbed violet-and-lime toxic chain-spear head!
    const coreHead = new THREE.Mesh(geos.diamondGemGeo ?? geos.beveledCubeGeo ?? geos.microOrbGeo, mainMat);
    coreHead.scale.set(0.55, 0.72, 0.55);
    const collar = new THREE.Mesh(geos.ringArcGeo ?? geos.sonicRingGeo ?? geos.unitCylGeo, accentMat);
    collar.scale.set(0.45, 0.45, 0.45);
    projGroup.add(coreHead, collar);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const barb = new THREE.Mesh(geos.spikeGeo, accentMat);
      barb.position.set(Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34);
      barb.rotation.set(Math.sin(a) * 0.85, 0, -Math.cos(a) * 0.85);
      barb.scale.set(0.16, 0.46, 0.16);
      projGroup.add(barb);
    }
  } else if (isSyrup) {
    // Glazed candy-apple bomb with caramel drip collar, wooden stick, and emerald leaf!
    const apple = new THREE.Mesh(geos.microOrbGeo, mainMat);
    apple.scale.set(1.65, 1.55, 1.65);
    const collar = new THREE.Mesh(geos.ringArcGeo ?? geos.sonicRingGeo ?? geos.unitCylGeo, mainMat);
    collar.position.set(0, 0.22, 0);
    collar.scale.set(0.56, 0.58, 0.56);
    const stick = new THREE.Mesh(geos.unitCylGeo, darkTrimMat);
    stick.position.set(0, 0.65, 0);
    stick.scale.set(0.08, 0.58, 0.08);
    const leaf = new THREE.Mesh(geos.sculptedPetalGeo ?? geos.diamondGemGeo ?? geos.spikeGeo, accentMat);
    leaf.position.set(0.24, 0.62, 0);
    leaf.rotation.set(0.35, 0, -0.55);
    leaf.scale.setScalar(0.56);
    projGroup.add(apple, collar, stick, leaf);
  } else if (isInk) {
    // Jet-black glossy pressurized ink cannonball + trailing twin ink vortex rings!
    const inkBall = new THREE.Mesh(geos.microOrbGeo, mainMat);
    inkBall.scale.set(1.65, 1.55, 1.85);
    const inkRingA = new THREE.Mesh(geos.sonicRingGeo ?? geos.ringArcGeo ?? geos.unitCylGeo, darkTrimMat);
    inkRingA.position.set(0, 0, -0.45);
    inkRingA.scale.set(0.55, 0.55, 0.45);
    const inkRingB = new THREE.Mesh(geos.sonicRingGeo ?? geos.ringArcGeo ?? geos.unitCylGeo, mainMat);
    inkRingB.position.set(0, 0, -0.82);
    inkRingB.scale.set(0.36, 0.36, 0.38);
    projGroup.add(inkBall, inkRingA, inkRingB);
  } else if (isSludge) {
    // Boiling cluster of glossy toxic purple ooze globules!
    const offsets: [number, number, number, number][] = [
      [0, 0, 0, 1.42],
      [0.36, 0.22, 0.12, 0.92],
      [-0.32, 0.18, -0.18, 0.85],
      [0.14, -0.26, 0.24, 0.78],
    ];
    for (const [ox, oy, oz, sc] of offsets) {
      const glob = new THREE.Mesh(geos.microOrbGeo, ox > 0.2 ? accentMat : mainMat);
      glob.position.set(ox, oy, oz);
      glob.scale.setScalar(sc);
      projGroup.add(glob);
    }
  } else if (isScorch) {
    // Superheated ember-sand core + orbiting molten golden quartz crystals!
    const core = new THREE.Mesh(geos.microOrbGeo, mainMat);
    core.scale.setScalar(1.38);
    projGroup.add(core);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const q = new THREE.Mesh(geos.diamondGemGeo ?? geos.beveledCubeGeo ?? geos.microOrbGeo, accentMat);
      q.position.set(Math.cos(a) * 0.56, Math.sin(a * 2) * 0.22, Math.sin(a) * 0.56);
      q.rotation.set(a, a * 1.4, 0.4);
      q.scale.setScalar(0.28);
      projGroup.add(q);
    }
  } else {
    const orb = new THREE.Mesh(geos.microOrbGeo, mainMat);
    orb.scale.setScalar(1.65);
    projGroup.add(orb);
  }
  group.add(projGroup);

  // REAL interlocking 3D steel/poison chain links (`anchor_shot` & `malignant_chain`)!
  const linkGeo = geos.chainLinkGeo ?? geos.ringArcGeo ?? geos.unitCylGeo;
  const tetherLinks: THREE.Mesh[] = [];
  if (isAnchor || isChain) {
    const linkCount = 14;
    for (let i = 0; i < linkCount; i++) {
      const lm = new THREE.Mesh(linkGeo, isChain ? (i % 3 === 0 ? accentMat : mainMat) : (i % 2 === 0 ? accentMat : darkTrimMat));
      lm.visible = false;
      group.add(lm);
      tetherLinks.push(lm);
    }
  }

  // Constriction chain cage coiling tightly around the target on hit (`malignant_chain`)!
  const coilLinks: { mesh: THREE.Mesh; idx: number; total: number }[] = [];
  if (isChain) {
    const coilCount = 14;
    for (let i = 0; i < coilCount; i++) {
      const cm = new THREE.Mesh(linkGeo, i % 3 === 0 ? accentMat : mainMat);
      cm.visible = false;
      group.add(cm);
      coilLinks.push({ mesh: cm, idx: i, total: coilCount });
    }
  }

  // Glossy splat puddle (`octazooka`, `syrup_bomb`, `sludge`) — thick domed puddle + raised droplet beads!
  const splatGroup = isInk || isSyrup || isSludge ? new THREE.Group() : null;
  if (splatGroup) {
    splatGroup.visible = false;
    splatGroup.position.set(to.x, groundAtTo + 0.05, to.z);
    const pool = new THREE.Mesh(geos.microOrbGeo, mainMat);
    pool.scale.set(3.2, 0.35, 3.2);
    splatGroup.add(pool);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const lobe = new THREE.Mesh(geos.microOrbGeo, i % 2 === 0 ? mainMat : accentMat);
      lobe.position.set(Math.cos(a) * 0.95, 0.06, Math.sin(a) * 0.95);
      lobe.scale.set(1.15, 0.45, 1.15);
      splatGroup.add(lobe);
    }
    group.add(splatGroup);
  }

  // Sleek fast-fading 3D impact shockwave ring + curved eggshell / festive confetti / molten quartz / droplet burst shards!
  const impactRingMat = makeMatLitEnergy(ctx, isInk ? 0x334155 : isPresent ? 0xfbbf24 : isChain ? 0xa3e635 : colBright, 0.7, false);
  const impactRing = new THREE.Mesh(geos.ringArcGeo ?? geos.sonicRingGeo ?? geos.crescentSlashGeo, impactRingMat);
  impactRing.position.set(to.x, groundAtTo + 0.14, to.z);
  impactRing.visible = false;
  group.add(impactRing);

  const shardGeo = isEgg
    ? (geos.curvedShellShardGeo ?? geos.sculptedPetalGeo ?? geos.microOrbGeo)
    : isPresent || isScorch
      ? (geos.diamondGemGeo ?? geos.sculptedPetalGeo ?? geos.microOrbGeo)
      : geos.microOrbGeo;
  const shards: { mesh: THREE.Mesh; vx: number; vy: number; vz: number; sc: number }[] = [];
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(shardGeo, i % 2 === 0 ? mainMat : accentMat);
    m.visible = false;
    group.add(m);
    const a = (i / 10) * Math.PI * 2 + rnd(-0.2, 0.2);
    const spd = rnd(2.2, 4.8) * clampedScale;
    shards.push({
      mesh: m,
      vx: Math.cos(a) * spd,
      vy: rnd(2.0, 4.4) * clampedScale,
      vz: Math.sin(a) * spd,
      sc: (isEgg ? rnd(0.45, 0.78) : rnd(0.26, 0.48)) * clampedScale * eSize,
    });
  }

  const tmpPosA = new THREE.Vector3();
  const tmpPosB = new THREE.Vector3();
  const tmpTangent = new THREE.Vector3();
  const tmpUp = new THREE.Vector3(0, 1, 0);
  const tmpQuat = new THREE.Quaternion();
  const tmpTwist = new THREE.Quaternion();

  const duration = (isChain || isAnchor ? 1.85 : 1.65) * styleProfile.durationScale;
  return {
    duration,
    lightIndex,
    update: (_dt, age, p) => {
      const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
      (mainMat as THREE.MeshLambertMaterial).opacity = fade * 0.98;
      (accentMat as THREE.MeshLambertMaterial).opacity = fade * 0.98;
      (darkTrimMat as THREE.MeshLambertMaterial).opacity = fade * 0.98;
      (impactRing.material as THREE.Material & { opacity: number }).opacity = fade * 0.88;

      const hitP = 0.36;
      const flyT = Math.min(1, p / hitP);
      const arch = isAnchor || isInk || isChain ? 0.68 : 2.35;
      const px = THREE.MathUtils.lerp(muzzle.x, to.x, flyT);
      const pz = THREE.MathUtils.lerp(muzzle.z, to.z, flyT);
      const py = THREE.MathUtils.lerp(muzzle.y + 0.1, groundAtTo + 0.78 * clampedScale, flyT) + Math.sin(flyT * Math.PI) * arch * clampedScale;

      projGroup.visible = isAnchor ? fade > 0.02 : p < hitP + 0.05;
      const projY = isAnchor && p >= hitP ? groundAtTo + 1.12 * clampedScale : py;
      projGroup.position.set(px, projY, pz);
      if (isAnchor) {
        // Anchor arcs forward & plants proudly upright at an imposing dramatic tilt above the crater!
        projGroup.rotation.set(p < hitP ? THREE.MathUtils.lerp(-0.85, 0.22, flyT) : 0.22, yaw + 0.35, p < hitP ? Math.sin(flyT * Math.PI) * 0.35 : 0.18);
      } else if (isPresent) {
        projGroup.rotation.set(age * 4.5, yaw + age * 6.5, Math.sin(age * 5) * 0.45);
      } else if (isInk) {
        projGroup.rotation.set(0.15, yaw, age * 10);
      } else {
        projGroup.rotation.set(age * 7.5, yaw + age * 4.0, age * 5.2);
      }
      projGroup.scale.setScalar(clampedScale * eSize * (isAnchor ? fade : 1));

      // Position & orient EVERY interlocking 3D steel/poison chain link along the catenary/whip curve!
      if (tetherLinks.length > 0) {
        const linkN = tetherLinks.length;
        const evalChainPt = (u: number, out: THREE.Vector3) => {
          const uu = u * flyT;
          const sag = Math.sin(uu * Math.PI) * (isChain ? Math.sin(age * 13 + uu * 7) * 0.32 : -0.32) * clampedScale;
          const endY = isAnchor && p >= hitP ? groundAtTo + 1.25 * clampedScale : projY;
          out.set(
            THREE.MathUtils.lerp(muzzle.x, px, u) + perpX * (isChain ? sag : 0),
            Math.max(groundAtTo + 0.18, THREE.MathUtils.lerp(muzzle.y + 0.12, endY, u) + (isAnchor ? sag : sag * 0.65)),
            THREE.MathUtils.lerp(muzzle.z, pz, u) + perpZ * (isChain ? sag : 0),
          );
        };
        const segDist = Math.hypot(px - muzzle.x, projY - muzzle.y, pz - muzzle.z);
        const linkScale = Math.min(0.42, Math.max(0.14, (segDist / linkN) * 0.92)) * eSize;
        for (let i = 0; i < linkN; i++) {
          const lm = tetherLinks[i];
          lm.visible = fade > 0.03 && flyT > 0.06;
          if (!lm.visible) continue;
          const u0 = (i + 0.15) / linkN;
          const u1 = Math.min(1, (i + 0.85) / linkN);
          evalChainPt(u0, tmpPosA);
          evalChainPt(u1, tmpPosB);
          lm.position.lerpVectors(tmpPosA, tmpPosB, 0.5);
          tmpTangent.subVectors(tmpPosB, tmpPosA);
          if (tmpTangent.lengthSq() > 1e-5) {
            tmpTangent.normalize();
            tmpQuat.setFromUnitVectors(tmpUp, tmpTangent);
            // Alternate every consecutive link by 90° around the chain axis so links genuinely interlock!
            tmpTwist.setFromAxisAngle(tmpUp, (i % 2) * Math.PI * 0.5);
            lm.quaternion.copy(tmpQuat).multiply(tmpTwist);
          }
          lm.scale.setScalar(linkScale * fade);
        }
      }

      if (p >= hitP) {
        const dp = (p - hitP) / (1 - hitP);
        if (!detonated) {
          detonated = true;
          ctx.addShake(isAnchor ? 0.62 : 0.42);
          particles.spawnBurst({
            x: to.x,
            y: groundAtTo + 0.78 * clampedScale,
            z: to.z,
            kind: isInk ? PARTICLE_KIND.STEAM : isEgg || isPresent ? PARTICLE_KIND.FIRE : isScorch ? PARTICLE_KIND.EARTH : isAnchor ? PARTICLE_KIND.ROCK : PARTICLE_KIND.POISON,
            count: 22,
            speedMin: 2.5,
            speedMax: 7.8,
            upBias: 2.8,
            spread: 1.6,
            radiusMin: 0.08,
            radiusMax: 0.18,
            lifeMin: 0.55,
            lifeMax: 1.25,
            palette: isInk
              ? [0x334155, 0x0f172a, 0x020617]
              : isEgg
                ? [0xffffff, 0xfffbeb, 0xfbbf24, 0xf97316]
                : isPresent
                  ? [0xffffff, 0xff6b6b, 0xfbbf24, 0x38bdf8]
                  : isChain
                    ? [0xffffff, 0xa3e635, 0xc026d3, 0x7e22ce]
                    : isSyrup
                      ? [0xffe4e6, 0xf97316, 0xdc2626, 0x22c55e]
                      : [0xffffff, colBright, colMid, colDeep],
          });
        }

        // Sleek fast-fading 3D impact shockwave flash (no thick donut ring!)
        const ringFade = Math.pow(Math.max(0, 1 - dp * 1.45), 1.35);
        impactRing.visible = ringFade > 0.03;
        impactRingMat.opacity = ringFade * 0.65;
        const ringR = (0.45 + easeOutCubic(Math.min(1, dp * 1.45)) * 1.95) * clampedScale;
        impactRing.scale.set(ringR, 0.22 * clampedScale * ringFade, ringR);

        // Coiling interlocking 3D toxic chain cage constricting target for `malignant_chain`!
        if (coilLinks.length > 0) {
          const coilGrow = easeOutCubic(Math.min(1, dp * 2.2));
          const rad = (1.35 - 0.35 * coilGrow) * clampedScale;
          for (const cl of coilLinks) {
            const u = cl.idx / cl.total;
            cl.mesh.visible = fade > 0.03 && u <= coilGrow;
            if (!cl.mesh.visible) continue;
            const ang = u * Math.PI * 4.2 + age * 2.2 * ctx.castSpinSign;
            const cy = groundAtTo + (0.34 + u * 1.65) * clampedScale;
            cl.mesh.position.set(to.x + Math.cos(ang) * rad, cy, to.z + Math.sin(ang) * rad);
            // Tangent around helix + alternating 90° interlocking twist
            tmpTangent.set(-Math.sin(ang), 0.25, Math.cos(ang)).normalize();
            tmpQuat.setFromUnitVectors(tmpUp, tmpTangent);
            tmpTwist.setFromAxisAngle(tmpUp, (cl.idx % 2) * Math.PI * 0.5);
            cl.mesh.quaternion.copy(tmpQuat).multiply(tmpTwist);
            cl.mesh.scale.setScalar(0.46 * clampedScale * eSize * fade);
          }
        }

        if (splatGroup) {
          splatGroup.visible = fade > 0.02;
          const r = (0.48 + easeOutCubic(Math.min(1, dp * 2.2)) * 1.45) * clampedScale * eSize;
          splatGroup.scale.set(r, (0.7 + 0.3 * fade) * clampedScale, r);
          splatGroup.rotation.y = yaw + dp * 0.4;
        }
        for (const sh of shards) {
          sh.mesh.visible = !isChain && fade > 0.02;
          sh.mesh.position.set(
            to.x + sh.vx * dp,
            Math.max(groundAtTo + 0.1, groundAtTo + 0.65 * clampedScale + sh.vy * dp - 5.2 * dp * dp * clampedScale),
            to.z + sh.vz * dp,
          );
          sh.mesh.rotation.set(age * 9.5, age * 7.5, age * 6.5);
          sh.mesh.scale.setScalar(sh.sc * fade);
        }
      }

      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(px, py + 0.4, pz);
        ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * (isInk ? 1.5 : 3.2) * clampedScale;
      }
    },
  };
}

/**
 * 4.5 `energy_orb_sphere` (16 non-fireball energy projectiles: Aura Sphere, Focus Blast, Energy Ball, Snipe Shot, Magnet Bomb, Mist Ball, Night Shade, etc.)
 *     Luminous translucent plasma core orb encircled by 2 spinning orthogonal gyroscope chakra rings (OR razor cyan hydro sniper needle for `snipe_shot`!)
 */
export function buildEnergyOrbSphereVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, muzzle, to, groundAtTo, dirX, dirZ, perpX, perpZ, yaw, scaleBoost, colBright, colMid, colDeep, skillId, skillType, styleProfile, geos, allocBoltGeo, updateBoltGeo } = ctx;
  const idLow = skillId.toLowerCase();
  const isSnipe = idLow === 'snipe_shot';
  const isGhostly = idLow === 'night_shade' || idLow === 'night_daze' || idLow === 'bitter_malice' || idLow === 'infernal_parade' || idLow === 'ruination';
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const clampedScale = Math.min(2.1, scaleBoost);

  const coreMat = makeMatGlossy(ctx, isGhostly ? 0x312e81 : colBright, colMid, 0.65, 145, 0xffffff, 0.96);
  const ringMat = makeMatLitEnergy(ctx, isGhostly ? 0xf43f5e : colMid, 0.92, false);
  const tailMat = makeMatLitEnergy(ctx, colBright, 0.86, false);

  const coreOrb = new THREE.Mesh(isSnipe ? geos.spikeGeo : geos.microOrbGeo, coreMat);
  group.add(coreOrb);

  // 2 fast-spinning orthogonal gyroscope chakra rings orbiting the projectile!
  const gyros = [0, 1].map((idx) => {
    const geo = allocBoltGeo(21, 4);
    const mesh = new THREE.Mesh(geo, idx === 0 ? ringMat : tailMat);
    group.add(mesh);
    return { idx, geo, mesh, pts: Array.from({ length: 21 }, () => new THREE.Vector3()), rads: new Array<number>(21).fill(0.05) };
  });

  // Crisp glowing impact burst shock ring
  const blastGeo = allocBoltGeo(25, 5);
  const blastMesh = new THREE.Mesh(blastGeo, ringMat);
  blastMesh.visible = false;
  const blastPts = Array.from({ length: 25 }, () => new THREE.Vector3());
  const blastRads = new Array<number>(25).fill(0.08);
  group.add(blastMesh);

  const lightIndex = ctx.claimLight(colMid, 12 * clampedScale);
  let hit = false;
  const duration = (isSnipe ? 1.1 : 1.55) * styleProfile.durationScale;

  return {
    duration,
    lightIndex,
    update: (_dt, age, p) => {
      const hitP = isSnipe ? 0.28 : 0.44;
      const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
      (coreMat as THREE.MeshLambertMaterial).opacity = fade * 0.96;
      ringMat.opacity = fade * 0.92;
      tailMat.opacity = fade * 0.8;

      const flyT = easeOutCubic(Math.min(1, p / hitP));
      const cx = THREE.MathUtils.lerp(muzzle.x, to.x, flyT);
      const cy = THREE.MathUtils.lerp(muzzle.y + 0.15, groundAtTo + 1.05 * clampedScale, flyT);
      const cz = THREE.MathUtils.lerp(muzzle.z, to.z, flyT);

      const flying = p < hitP + 0.06;
      coreOrb.visible = flying;
      coreOrb.position.set(cx, cy, cz);
      if (isSnipe) {
        coreOrb.rotation.set(Math.PI * 0.5, 0, -yaw);
        coreOrb.scale.set(0.24 * clampedScale * eSize, 2.35 * clampedScale * eSize, 0.24 * clampedScale * eSize);
      } else {
        coreOrb.scale.setScalar((1.35 + 0.18 * Math.sin(age * 24)) * clampedScale * eSize);
      }

      for (const g of gyros) {
        g.mesh.visible = flying;
        if (!flying) continue;
        const rGyro = (isSnipe ? 0.52 + g.idx * 0.25 : 0.78) * clampedScale * eSize;
        for (let k = 0; k < 21; k++) {
          const theta = (k / 20) * Math.PI * 2 + age * (g.idx === 0 ? 11 : -9);
          const ca = Math.cos(theta) * rGyro;
          const sa = Math.sin(theta) * rGyro;
          if (isSnipe) {
            const back = -g.idx * 0.65 * clampedScale;
            g.pts[k].set(cx + dirX * back + perpX * ca, cy + sa, cz + dirZ * back + perpZ * ca);
          } else if (g.idx === 0) {
            g.pts[k].set(cx + Math.cos(theta) * rGyro, cy + Math.sin(theta) * rGyro * 0.65, cz + Math.sin(theta) * rGyro * 0.75);
          } else {
            g.pts[k].set(cx + perpX * ca, cy + sa, cz + perpZ * ca);
          }
          g.rads[k] = 0.055 * clampedScale * eSize;
        }
        updateBoltGeo(g.geo, g.pts, g.rads, 4);
      }

      if (p >= hitP) {
        const dp = (p - hitP) / (1 - hitP);
        if (!hit) {
          hit = true;
          particles.spawnBurst({
            x: to.x,
            y: groundAtTo + 1.0 * clampedScale,
            z: to.z,
            kind: particleKindForType(skillType),
            count: 20,
            speedMin: 3.0,
            speedMax: 8.8,
            upBias: 2.2,
            spread: 1.6,
            radiusMin: 0.07,
            radiusMax: 0.15,
            lifeMin: 0.45,
            lifeMax: 1.0,
            palette: [0xffffff, colBright, colMid, colDeep],
          });
        }
        blastMesh.visible = fade > 0.02;
        const bR = (0.45 + easeOutCubic(dp) * 2.65) * clampedScale * eSize;
        for (let k = 0; k < 25; k++) {
          const th = (k / 24) * Math.PI * 2 + age * 4;
          blastPts[k].set(to.x + Math.cos(th) * bR, groundAtTo + 0.95 * clampedScale, to.z + Math.sin(th) * bR);
          blastRads[k] = 0.095 * Math.sin(dp * Math.PI) * clampedScale * eSize;
        }
        updateBoltGeo(blastGeo, blastPts, blastRads, 5);
      }

      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(cx, cy, cz);
        ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.4 * clampedScale;
      }
    },
  };
}

/**
 * 4.6 `tail_sweep_slam` (6 Tail moves: iron_tail, aqua_tail, dragon_tail, poison_tail, tail_slap, breaking_swipe)
 *     Massive wide 160° horizontal curved glossy metallic/water/draconic/venom tail-slam arc!
 */
export function buildTailSweepSlamVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, to, groundAtTo, dirX, dirZ, perpX, perpZ, scaleBoost, colBright, colMid, colDeep, skillId, skillType, styleProfile, allocBoltGeo, updateBoltGeo } = ctx;
  const idLow = skillId.toLowerCase();
  const isIron = idLow === 'iron_tail';
  const isAqua = idLow === 'aqua_tail';
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const clampedScale = Math.min(2.15, scaleBoost);

  const tailMat = makeMatGlossy(
    ctx,
    isIron ? 0xf8fafc : isAqua ? 0x38bdf8 : colBright,
    isIron ? 0x94a3b8 : isAqua ? 0x0284c7 : colMid,
    isIron ? 0.5 : 0.45,
    160,
    0xffffff,
    0.96,
  );
  const wakeMat = makeMatLitEnergy(ctx, isIron ? 0xffffff : colMid, 0.84, false);

  const tailGeo = allocBoltGeo(18, 6);
  const tailMesh = new THREE.Mesh(tailGeo, tailMat);
  const wakeGeo = allocBoltGeo(18, 4);
  const wakeMesh = new THREE.Mesh(wakeGeo, wakeMat);
  const tailPts = Array.from({ length: 18 }, () => new THREE.Vector3());
  const wakePts = Array.from({ length: 18 }, () => new THREE.Vector3());
  const tailRads = new Array<number>(18).fill(0.18);
  const wakeRads = new Array<number>(18).fill(0.1);
  group.add(tailMesh, wakeMesh);

  const lightIndex = ctx.claimLight(isIron ? 0xe2e8f0 : colMid, 12 * clampedScale);
  let slammed = false;
  const duration = 1.15 * styleProfile.durationScale;

  return {
    duration,
    lightIndex,
    update: (_dt, _age, p) => {
      const sweep = easeOutCubic(Math.min(1, p / 0.38));
      const fade = p > 0.56 ? Math.max(0, 1 - (p - 0.56) / 0.44) : 1;
      (tailMat as THREE.MeshLambertMaterial).opacity = fade * 0.96;
      wakeMat.opacity = fade * 0.76;

      if (!slammed && p > 0.16) {
        slammed = true;
        particles.spawnBurst({
          x: to.x,
          y: groundAtTo + 0.85 * clampedScale,
          z: to.z,
          kind: isIron ? PARTICLE_KIND.ELECTRIC : isAqua ? PARTICLE_KIND.WATER : particleKindForType(skillType),
          count: 18,
          speedMin: 3.5,
          speedMax: 9.2,
          dirX: perpX * ctx.castSpinSign,
          dirY: 0.35,
          dirZ: perpZ * ctx.castSpinSign,
          upBias: 2.2,
          spread: 1.5,
          radiusMin: 0.08,
          radiusMax: 0.17,
          lifeMin: 0.45,
          lifeMax: 1.0,
          palette: [0xffffff, colBright, colMid, colDeep],
        });
      }

      const cy = groundAtTo + 0.95 * clampedScale;
      const tailR = 2.55 * clampedScale * eSize;
      for (let k = 0; k < 18; k++) {
        const u = (k / 17) * sweep;
        const theta = (-1.55 + u * 3.1) * ctx.castSpinSign;
        const fwd = Math.cos(theta) * tailR;
        const lat = Math.sin(theta) * tailR;
        tailPts[k].set(to.x + dirX * (fwd * 0.58 - 0.5 * clampedScale) + perpX * lat, cy + Math.sin(u * Math.PI) * 0.25 * clampedScale, to.z + dirZ * (fwd * 0.58 - 0.5 * clampedScale) + perpZ * lat);
        wakePts[k].set(
          to.x + dirX * (fwd * 0.68 - 0.65 * clampedScale) + perpX * lat * 1.15,
          cy + 0.12 * clampedScale,
          to.z + dirZ * (fwd * 0.68 - 0.65 * clampedScale) + perpZ * lat * 1.15,
        );
        // Thick muscular base tapering to sharp glowing tail tip!
        tailRads[k] = (0.28 * (0.25 + 0.75 * Math.sin((k / 17) * Math.PI))) * clampedScale * eSize * fade;
        wakeRads[k] = 0.12 * Math.sin((k / 17) * Math.PI) * clampedScale * eSize * fade;
      }
      updateBoltGeo(tailGeo, tailPts, tailRads, 6);
      updateBoltGeo(wakeGeo, wakePts, wakeRads, 4);

      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(to.x, cy, to.z);
        ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.2 * clampedScale;
      }
    },
  };
}

/**
 * 4.7 `spectral_tongue_lick` (`lick`): Curved glossy rose-pink spectral tongue sweeping upward + yellow paralysis sparks!
 */
export function buildSpectralTongueLickVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, to, groundAtTo, dirX, dirZ, scaleBoost, styleProfile, allocBoltGeo, updateBoltGeo } = ctx;
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const clampedScale = Math.min(2.05, scaleBoost);

  const tongueMat = makeMatGlossy(ctx, 0xf472b6, 0xdb2777, 0.45, 130, 0xffffff, 0.96);
  const geo = allocBoltGeo(16, 6);
  const mesh = new THREE.Mesh(geo, tongueMat);
  const pts = Array.from({ length: 16 }, () => new THREE.Vector3());
  const rads = new Array<number>(16).fill(0.14);
  group.add(mesh);

  const lightIndex = ctx.claimLight(0xf472b6, 9 * clampedScale);
  let sparked = false;
  const duration = 1.1 * styleProfile.durationScale;

  return {
    duration,
    lightIndex,
    update: (_dt, age, p) => {
      const lickT = easeOutCubic(Math.min(1, p / 0.44));
      const fade = p > 0.62 ? Math.max(0, 1 - (p - 0.62) / 0.38) : 1;
      (tongueMat as THREE.MeshLambertMaterial).opacity = fade * 0.96;

      if (!sparked && p > 0.25) {
        sparked = true;
        particles.spawnBurst({
          x: to.x,
          y: groundAtTo + 1.1 * clampedScale,
          z: to.z,
          kind: PARTICLE_KIND.ELECTRIC,
          count: 10,
          speedMin: 1.8,
          speedMax: 5.0,
          upBias: 2.0,
          spread: 1.1,
          radiusMin: 0.06,
          radiusMax: 0.12,
          lifeMin: 0.35,
          lifeMax: 0.8,
          palette: [0xffffff, 0xffe066, 0xf472b6],
        });
      }

      for (let k = 0; k < 16; k++) {
        const u = (k / 15) * lickT;
        // S-curve upward licking curl sweeping from target's base up past face!
        const curlY = 0.2 + u * 2.15 * clampedScale;
        const curlFwd = -Math.sin(u * Math.PI * 1.15) * 0.85 * clampedScale + Math.sin(age * 16 + u * 5) * 0.08;
        pts[k].set(to.x + dirX * curlFwd, groundAtTo + curlY, to.z + dirZ * curlFwd);
        rads[k] = 0.22 * (1 - u * 0.55) * clampedScale * eSize * fade;
      }
      updateBoltGeo(geo, pts, rads, 6);

      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.2, to.z);
        ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 2.4 * clampedScale;
      }
    },
  };
}

/**
 * 4.8 `karate_palm_chop` (10 Chop/Palm moves: karate_chop, cross_chop, brick_break, force_palm, arm_thrust, wake_up_slap, pound, dual_chop, knock_off, smelling_salts)
 *     Sharp vertical/crossed karate-chop wedges + shattering brick shards (`brick_break`) OR expanding palm-ki shockwave rings!
 */
export function buildKaratePalmChopVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, to, groundAtTo, perpX, perpZ, yaw, scaleBoost, colBright, colMid, colDeep, skillId, styleProfile, geos, allocBoltGeo, updateBoltGeo } = ctx;
  const idLow = skillId.toLowerCase();
  const isCross = idLow === 'cross_chop' || idLow === 'dual_chop';
  const isBrick = idLow === 'brick_break';
  const isChop = isCross || isBrick || idLow === 'karate_chop';
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const clampedScale = Math.min(2.1, scaleBoost);

  const mainMat = makeMatLitEnergy(ctx, colBright, 0.94, false);
  const subMat = makeMatLitEnergy(ctx, colMid, 0.88, false);
  const brickMat = makeMatGlossy(ctx, 0xe07a5f, 0x9b2226, 0.22, 45, 0xfef3c7, 0.96);

  const chopGeo = geos.beveledBladeGeo ?? geos.crescentSlashGeo;
  const chopA = isChop ? new THREE.Mesh(chopGeo, mainMat) : null;
  const chopB = isCross ? new THREE.Mesh(chopGeo, subMat) : null;
  if (chopA) group.add(chopA);
  if (chopB) group.add(chopB);

  const bricks: { mesh: THREE.Mesh; vx: number; vy: number; vz: number; sc: number }[] = [];
  if (isBrick) {
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(geos.beveledCubeGeo ?? geos.rockSlabGeo, brickMat);
      group.add(m);
      const a = (i / 8) * Math.PI * 2 + rnd(-0.2, 0.2);
      bricks.push({ mesh: m, vx: Math.cos(a) * rnd(2.4, 4.8) * clampedScale, vy: rnd(1.8, 3.8) * clampedScale, vz: Math.sin(a) * rnd(2.4, 4.8) * clampedScale, sc: rnd(0.28, 0.46) * clampedScale * eSize });
    }
  }

  // Concentric radial palm-ki shock rings
  const rings = [0, 1].map((idx) => {
    const geo = allocBoltGeo(23, 4);
    const mesh = new THREE.Mesh(geo, idx === 0 ? mainMat : subMat);
    group.add(mesh);
    return { idx, geo, mesh, pts: Array.from({ length: 23 }, () => new THREE.Vector3()), rads: new Array<number>(23).fill(0.06) };
  });

  const lightIndex = ctx.claimLight(colMid, 11 * clampedScale);
  let struck = false;
  const duration = 1.28 * styleProfile.durationScale;
  const rushEndP = 0.22;
  const liveCasterTmp = new THREE.Vector3();

  return {
    duration,
    lightIndex,
    update: (_dt, age, p) => {
      const fade = p > 0.7 ? Math.max(0, 1 - (p - 0.7) / 0.3) : 1;
      mainMat.opacity = fade * 0.94;
      subMat.opacity = fade * 0.86;
      (brickMat as THREE.MeshLambertMaterial).opacity = fade * 0.96;

      const cy = groundAtTo + 1.1 * clampedScale;
      const hasLive = ctx.getCasterPos ? ctx.getCasterPos(liveCasterTmp) : false;

      if (p < rushEndP) {
        // Phase 1: Raise glowing karate chop blade beside/above caster while sprinting toward target!
        const ct = p / rushEndP;
        const cx = hasLive ? liveCasterTmp.x : THREE.MathUtils.lerp(ctx.from.x, to.x, smooth01(ct));
        const cz = hasLive ? liveCasterTmp.z : THREE.MathUtils.lerp(ctx.from.z, to.z, smooth01(ct));
        const baseY = (hasLive ? liveCasterTmp.y : THREE.MathUtils.lerp(ctx.from.y, cy, smooth01(ct))) + 0.85 * clampedScale;
        if (chopA) {
          chopA.visible = true;
          chopA.position.set(cx + perpX * 0.35 * clampedScale, baseY, cz + perpZ * 0.35 * clampedScale);
          chopA.rotation.set(-0.35, yaw, isCross ? 0.72 : 0.14);
          chopA.scale.set(0.45 * clampedScale * eSize, 1.85 * clampedScale * eSize * (0.35 + 0.65 * ct), 0.78 * clampedScale * eSize);
        }
        if (chopB) {
          chopB.visible = true;
          chopB.position.set(cx - perpX * 0.35 * clampedScale, baseY, cz - perpZ * 0.35 * clampedScale);
          chopB.rotation.set(-0.35, yaw, -0.72);
          chopB.scale.set(0.45 * clampedScale * eSize, 1.85 * clampedScale * eSize * (0.35 + 0.65 * ct), 0.78 * clampedScale * eSize);
        }
        for (const b of bricks) b.mesh.visible = false;
        for (const rg of rings) rg.mesh.visible = false;
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(cx, baseY, cz);
          ctx.lights[lightIndex].intensity = ct * 2.2 * clampedScale;
        }
        return;
      }

      const sp = (p - rushEndP) / (1 - rushEndP);
      const snap = easeOutCubic(Math.min(1, sp / 0.24));
      if (!struck && sp > 0.1) {
        struck = true;
        particles.spawnBurst({
          x: to.x,
          y: cy,
          z: to.z,
          kind: isBrick ? PARTICLE_KIND.EARTH : PARTICLE_KIND.ENERGY,
          count: 16,
          speedMin: 3.0,
          speedMax: 8.5,
          upBias: 2.2,
          spread: 1.5,
          radiusMin: 0.07,
          radiusMax: 0.15,
          lifeMin: 0.4,
          lifeMax: 0.9,
          palette: [0xffffff, colBright, colMid, colDeep],
        });
      }

      if (chopA) {
        chopA.visible = fade > 0.02;
        chopA.position.set(to.x, cy + (1 - snap) * 1.35 * clampedScale, to.z);
        chopA.rotation.set(0, yaw, isCross ? 0.72 : 0.08);
        chopA.scale.set(0.55 * clampedScale * eSize * fade, 2.55 * clampedScale * eSize * snap, 0.95 * clampedScale * eSize);
      }
      if (chopB) {
        chopB.visible = fade > 0.02;
        chopB.position.set(to.x, cy + (1 - snap) * 1.35 * clampedScale, to.z);
        chopB.rotation.set(0, yaw, -0.72);
        chopB.scale.set(0.55 * clampedScale * eSize * fade, 2.55 * clampedScale * eSize * snap, 0.95 * clampedScale * eSize);
      }

      for (const b of bricks) {
        const dp = Math.max(0, (sp - 0.08) / 0.92);
        b.mesh.visible = sp > 0.08 && fade > 0.02;
        b.mesh.position.set(to.x + b.vx * dp, Math.max(groundAtTo + 0.08, cy + b.vy * dp - 5.2 * dp * dp * clampedScale), to.z + b.vz * dp);
        b.mesh.rotation.set(age * 10, age * 8, age * 7);
        b.mesh.scale.set(b.sc * 1.3 * fade, b.sc * 0.52 * fade, b.sc * 0.78 * fade);
      }

      for (const rg of rings) {
        rg.mesh.visible = sp > 0.06 && fade > 0.02;
        const lp = Math.max(0, Math.min(1, (sp - 0.06 - rg.idx * 0.1) / 0.6));
        const rCur = (0.35 + easeOutCubic(lp) * (isChop ? 1.95 : 2.55)) * clampedScale * eSize;
        for (let k = 0; k < 23; k++) {
          const th = (k / 22) * Math.PI * 2;
          rg.pts[k].set(to.x + perpX * Math.cos(th) * rCur, cy + Math.sin(th) * rCur, to.z + perpZ * Math.cos(th) * rCur);
          rg.rads[k] = 0.082 * Math.sin(lp * Math.PI) * clampedScale * eSize;
        }
        updateBoltGeo(rg.geo, rg.pts, rg.rads, 4);
      }

      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(to.x, cy, to.z);
        ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.1 * clampedScale;
      }
    },
  };
}

/**
 * 4.9 `counter_parry_burst` (7 Counter/Revenge moves: counter, reversal, revenge, payback, punishment, retaliate, facade)
 *     Phase 1: Kinetic golden-crimson absorb ring converging onto caster -> Phase 2: Explosive retaliatory counter shockwave!
 */
export function buildCounterParryBurstVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, from, to, groundAtFrom, groundAtTo, dirX, dirZ, perpX, perpZ, scaleBoost, colBright, colMid, styleProfile, allocBoltGeo, updateBoltGeo } = ctx;
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const clampedScale = Math.min(2.1, scaleBoost);

  const absorbMat = makeMatLitEnergy(ctx, 0xfde047, 0.92, false);
  const burstMat = makeMatLitEnergy(ctx, 0xff4d4f, 0.94, false);

  const ringGeo = allocBoltGeo(23, 4);
  const ringMesh = new THREE.Mesh(ringGeo, absorbMat);
  const ringPts = Array.from({ length: 23 }, () => new THREE.Vector3());
  const ringRads = new Array<number>(23).fill(0.06);

  const waveGeo = allocBoltGeo(23, 5);
  const waveMesh = new THREE.Mesh(waveGeo, burstMat);
  waveMesh.visible = false;
  const wavePts = Array.from({ length: 23 }, () => new THREE.Vector3());
  const waveRads = new Array<number>(23).fill(0.1);
  group.add(ringMesh, waveMesh);

  const lightIndex = ctx.claimLight(0xff4d4f, 12 * clampedScale);
  let fired = false;
  const duration = 1.45 * styleProfile.durationScale;

  return {
    duration,
    lightIndex,
    update: (_dt, age, p) => {
      const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
      absorbMat.opacity = p < 0.36 ? Math.sin((p / 0.36) * Math.PI) * 0.92 : 0;
      burstMat.opacity = fade * 0.94;

      // Phase 1 (0 -> 0.36): Absorb ring collapses sharply into caster
      ringMesh.visible = p < 0.38;
      if (ringMesh.visible) {
        const cp = p / 0.36;
        const rIn = (2.4 - easeOutCubic(cp) * 2.15) * clampedScale * eSize;
        for (let k = 0; k < 23; k++) {
          const th = (k / 22) * Math.PI * 2 + age * 6;
          ringPts[k].set(from.x + Math.cos(th) * rIn, groundAtFrom + 1.05 * clampedScale, from.z + Math.sin(th) * rIn);
          ringRads[k] = 0.065 * clampedScale * eSize;
        }
        updateBoltGeo(ringGeo, ringPts, ringRads, 4);
      }

      // Phase 2 (0.34 -> 1.0): Explosive counter shockwave rockets from caster -> target!
      if (p >= 0.34) {
        const bp = (p - 0.34) / 0.66;
        if (!fired) {
          fired = true;
          particles.spawnBurst({
            x: to.x,
            y: groundAtTo + 1.05 * clampedScale,
            z: to.z,
            kind: PARTICLE_KIND.FIRE,
            count: 20,
            speedMin: 4.0,
            speedMax: 10.5,
            dirX,
            dirY: 0.35,
            dirZ,
            upBias: 2.2,
            spread: 1.5,
            radiusMin: 0.08,
            radiusMax: 0.18,
            lifeMin: 0.45,
            lifeMax: 1.0,
            palette: [0xffffff, 0xfde047, 0xff4d4f, colBright, colMid],
          });
        }
        waveMesh.visible = fade > 0.02;
        const s = easeOutCubic(Math.min(1, bp * 1.65));
        const cx = THREE.MathUtils.lerp(from.x, to.x, s);
        const cz = THREE.MathUtils.lerp(from.z, to.z, s);
        const rOut = (0.45 + bp * 2.8) * clampedScale * eSize;
        for (let k = 0; k < 23; k++) {
          const th = (k / 22) * Math.PI * 2;
          wavePts[k].set(cx + perpX * Math.cos(th) * rOut, groundAtTo + 1.05 * clampedScale + Math.sin(th) * rOut, cz + perpZ * Math.cos(th) * rOut);
          waveRads[k] = 0.11 * Math.sin(bp * Math.PI) * clampedScale * eSize;
        }
        updateBoltGeo(waveGeo, wavePts, waveRads, 5);
      }

      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(p < 0.36 ? from.x : to.x, groundAtTo + 1.3, p < 0.36 ? from.z : to.z);
        ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.5 * clampedScale;
      }
    },
  };
}

/**
 * 4.10 `aerial_dive_plunge` (10 Aerial Dive moves: brave_bird, sky_attack, dragon_ascent, fly, bounce, sky_drop, acrobatics, floaty_fall, flying_press, malicious_moonsault)
 *      Rides the live leaping Pokémon (`getCasterPos`) from liftoff -> apex -> supersonic diagonal dive -> synchronized touchdown explosion!
 *      - `brave_bird` / `sky_attack`: Blazing Spirit Falcon / Phoenix Aura with sculpted multi-layered flapping 3D wings, avian beak crest, flame trails & 16 bursting 3D feathers!
 *      - `dragon_ascent`: Mega Rayquaza's soaring Emerald-Gold Sky Dragon Aura with 3 ascending golden halo rings, twin spiraling serpentine energy coils, draconic delta wings & jade-gold shard burst!
 *      - Other aerial dives: Sleek aerodynamic Mach wind wings + 3 slipstream contrails synchronized 1:1 with the Pokémon's leap arc!
 */
export function buildAerialDivePlungeVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, from, to, groundAtTo, dirX, dirZ, perpX, perpZ, scaleBoost, colBright, colMid, colDeep, skillId, styleProfile, geos, allocBoltGeo, updateBoltGeo } = ctx;
  const idLow = skillId.toLowerCase();
  const isDragonAscent = idLow === 'dragon_ascent';
  const isBraveBird = idLow === 'brave_bird';
  const isSkyAttack = idLow === 'sky_attack';
  const isSpiritBird = isBraveBird || isSkyAttack;
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const clampedScale = Math.min(2.15, scaleBoost);

  const primaryHex = isDragonAscent ? 0x10b981 : isBraveBird ? 0x38bdf8 : isSkyAttack ? 0xfef08a : colBright;
  const accentHex = isDragonAscent ? 0xfbbf24 : isBraveBird ? 0xf97316 : isSkyAttack ? 0x38bdf8 : colMid;
  const coreHex = isDragonAscent ? 0xd8f5a2 : isBraveBird ? 0xe0f7ff : 0xffffff;

  const auraMat = makeMatGlossy(ctx, primaryHex, coreHex, 0.56, 155, 0xffffff, 0.96);
  const wingMat = makeMatLitEnergy(ctx, coreHex, 0.92, false);
  const accentMat = makeMatGlossy(ctx, accentHex, primaryHex, 0.52, 165, 0xffffff, 0.96);
  const trailMat = makeMatLitEnergy(ctx, primaryHex, 0.88, false);
  const ringMat = makeMatLitEnergy(ctx, accentHex, 0.78, false);

  // Sculpted 3D Dive Aura Rig riding right around the leaping & diving Pokémon!
  const auraRig = new THREE.Group();
  const wingLeftPivot = new THREE.Group();
  const wingRightPivot = new THREE.Group();
  auraRig.add(wingLeftPivot, wingRightPivot);

  // Sharp forward crest / beak / draconic spearhead pointing along local +Z (direction of travel)
  const crest = new THREE.Mesh(geos.beveledBladeGeo ?? geos.spikeGeo, auraMat);
  crest.rotation.x = Math.PI * 0.5;
  crest.position.set(0, 0.08, 0.25);
  crest.scale.set(isDragonAscent ? 1.45 : 1.15, isDragonAscent ? 2.1 : 1.75, 1.15);
  auraRig.add(crest);

  if (isDragonAscent) {
    // Mega Rayquaza's twin swept golden horn fins + glowing jade core crystal!
    for (const sign of [-1, 1]) {
      const horn = new THREE.Mesh(geos.beveledBladeGeo ?? geos.spikeGeo, accentMat);
      horn.position.set(sign * 0.36, 0.24, 0.35);
      horn.rotation.set(Math.PI * 0.5 - 0.25, sign * 0.42, sign * 0.55);
      horn.scale.set(0.55, 1.25, 0.55);
      auraRig.add(horn);
    }
    const coreGem = new THREE.Mesh(geos.diamondGemGeo ?? geos.microOrbGeo, accentMat);
    coreGem.position.set(0, 0.14, 0.55);
    coreGem.scale.setScalar(0.36);
    auraRig.add(coreGem);
  }

  // Swept sculpted 3D wings on LEFT & RIGHT flanks (layered feathers for Brave Bird / Sky Attack, delta dragon wings for Dragon Ascent!)
  const wingSpan = isDragonAscent ? 1.85 : isSpiritBird ? 1.95 : 1.35;
  for (const [pivot, sign] of [
    [wingLeftPivot, -1],
    [wingRightPivot, 1],
  ] as [THREE.Group, number][]) {
    pivot.position.set(sign * 0.32, 0.12, -0.05);
    const mainWing = new THREE.Mesh(geos.crescentSlashGeo, wingMat);
    mainWing.position.set(sign * 0.65 * wingSpan * 0.5, 0.05, -0.22);
    mainWing.rotation.set(0.22, sign * 0.48, sign * 0.25);
    mainWing.scale.set(wingSpan, 0.55, wingSpan * 0.72);
    pivot.add(mainWing);

    const featherCount = isSpiritBird ? 4 : isDragonAscent ? 3 : 2;
    for (let f = 0; f < featherCount; f++) {
      const feather = new THREE.Mesh(geos.sculptedPetalGeo ?? geos.beveledBladeGeo ?? geos.spikeGeo, f % 2 === 0 ? auraMat : accentMat);
      const frac = (f + 0.5) / featherCount;
      feather.position.set(sign * (0.42 + frac * wingSpan * 0.78), 0.04 - f * 0.04, -0.15 - frac * 0.58);
      feather.rotation.set(-0.35, sign * (0.65 + frac * 0.35), sign * (1.25 - frac * 0.25));
      feather.scale.setScalar((0.68 - frac * 0.15) * (isSpiritBird ? 1.2 : 1.0));
      pivot.add(feather);
    }
  }
  group.add(auraRig);

  // 3 golden Sky-Ascent Halo Rings (`dragon_ascent`)!
  const ascentRings: { mesh: THREE.Mesh; spawnAt: number; origin: THREE.Vector3; locked: boolean }[] = [];
  if (isDragonAscent) {
    for (let i = 0; i < 3; i++) {
      const rm = new THREE.Mesh(geos.ringArcGeo ?? geos.sonicRingGeo ?? geos.unitCylGeo, accentMat);
      rm.visible = false;
      group.add(rm);
      ascentRings.push({ mesh: rm, spawnAt: 0.06 + i * 0.09, origin: new THREE.Vector3(), locked: false });
    }
  }

  // Twin/Triple dynamic aerodynamic contrail ribbons (`allocBoltGeo`) recording the Pokémon's REAL 3D jump->dive flight history!
  const TRAIL_PTS = 14;
  const trails = [-1, 0, 1].map((side) => {
    const geo = allocBoltGeo(TRAIL_PTS, 5);
    const mesh = new THREE.Mesh(geo, side === 0 ? trailMat : ringMat);
    mesh.visible = false;
    group.add(mesh);
    return { side, geo, mesh, pts: Array.from({ length: TRAIL_PTS }, () => new THREE.Vector3()), rads: new Array<number>(TRAIL_PTS).fill(0.08) };
  });

  // Sleek fast-fading impact shockwave ring + 16 bursting 3D feathers / emerald dragon shards on touchdown!
  const impactRing = new THREE.Mesh(geos.ringArcGeo ?? geos.sonicRingGeo ?? geos.crescentSlashGeo, ringMat);
  impactRing.position.set(to.x, groundAtTo + 0.16, to.z);
  impactRing.visible = false;
  group.add(impactRing);

  const burstGeo = isDragonAscent
    ? (geos.diamondGemGeo ?? geos.beveledBladeGeo ?? geos.microOrbGeo)
    : (geos.sculptedPetalGeo ?? geos.diamondGemGeo ?? geos.microOrbGeo);
  const burstCount = isSpiritBird ? 16 : isDragonAscent ? 14 : 10;
  const burstPieces: { mesh: THREE.Mesh; vx: number; vy: number; vz: number; sc: number; spin: number }[] = [];
  for (let i = 0; i < burstCount; i++) {
    const m = new THREE.Mesh(burstGeo, i % 3 === 0 ? accentMat : i % 2 === 0 ? auraMat : wingMat);
    m.visible = false;
    group.add(m);
    const a = (i / burstCount) * Math.PI * 2 + rnd(-0.18, 0.18);
    const spd = rnd(2.8, 6.2) * clampedScale;
    burstPieces.push({
      mesh: m,
      vx: Math.cos(a) * spd,
      vy: rnd(2.2, 5.2) * clampedScale,
      vz: Math.sin(a) * spd,
      sc: (isSpiritBird ? rnd(0.45, 0.82) : rnd(0.36, 0.68)) * clampedScale * eSize,
      spin: rnd(5, 11) * (i % 2 === 0 ? 1 : -1),
    });
  }

  // Synchronize touchdown precisely with `leap_slam` (`0.92s`, lands at `t = 0.534s`)!
  const totalDur = Math.max(1.58 * styleProfile.durationScale, 1.52);
  const landSec = 0.54;
  const liveCasterTmp = new THREE.Vector3();
  const initLive = ctx.getCasterPos ? ctx.getCasterPos(liveCasterTmp) : false;
  const startPos = initLive ? liveCasterTmp.clone() : from.clone();
  const history: THREE.Vector3[] = Array.from({ length: TRAIL_PTS }, () => startPos.clone());
  const curPos = startPos.clone();
  const prevPos = startPos.clone();
  const velDir = new THREE.Vector3(dirX, 0.6, dirZ).normalize();
  const lightIndex = ctx.claimLight(primaryHex, 14 * clampedScale);
  let landed = false;
  let emitAcc = 0;

  return {
    duration: totalDur,
    lightIndex,
    update: (dt, age, p) => {
      const fade = p > 0.76 ? Math.max(0, 1 - (p - 0.76) / 0.24) : 1;
      (auraMat as THREE.MeshLambertMaterial).opacity = fade * 0.96;
      wingMat.opacity = fade * 0.92;
      (accentMat as THREE.MeshLambertMaterial).opacity = fade * 0.96;
      trailMat.opacity = fade * 0.88;

      const hasLive = ctx.getCasterPos ? ctx.getCasterPos(liveCasterTmp) : false;
      const casterMoved = hasLive ? Math.hypot(liveCasterTmp.x - startPos.x, liveCasterTmp.z - startPos.z) : 0;
      const casterLifted = hasLive ? liveCasterTmp.y - startPos.y : 0;
      const liveIsVaulting = hasLive && (casterMoved > 0.25 || casterLifted > 0.25);

      const flightT = Math.min(1, age / landSec);
      prevPos.copy(curPos);

      if (age <= landSec + 0.04) {
        if (liveIsVaulting || (hasLive && flightT < 0.28)) {
          // Ride 1:1 right around the live vaulting & diving Pokémon!
          curPos.set(liveCasterTmp.x, liveCasterTmp.y + 0.25 * clampedScale, liveCasterTmp.z);
          if (flightT > 0.82) {
            const snap = smooth01((flightT - 0.82) / 0.18);
            curPos.lerp(TMP_LAND.set(to.x, groundAtTo + 0.45 * clampedScale, to.z), snap * 0.65);
          }
        } else {
          // Smooth fallback vault-and-dive arc from caster -> sky apex -> target when caster stands still or in tests!
          const origin = hasLive ? liveCasterTmp : startPos;
          const arcT = smooth01(flightT);
          const peakH = (isDragonAscent ? 5.8 : isSpiritBird ? 4.8 : 4.2) * clampedScale;
          curPos.set(
            THREE.MathUtils.lerp(origin.x, to.x, arcT),
            THREE.MathUtils.lerp(origin.y + 0.3, groundAtTo + 0.45 * clampedScale, arcT) + Math.sin(Math.pow(flightT, 0.78) * Math.PI) * peakH,
            THREE.MathUtils.lerp(origin.z, to.z, arcT),
          );
        }

        // Shift flight history ring buffer so contrails trace the ACTUAL 3D jump -> dive path!
        for (let k = 0; k < TRAIL_PTS - 1; k++) {
          history[k].copy(history[k + 1]);
        }
        history[TRAIL_PTS - 1].copy(curPos);

        // Compute tangent velocity so Spirit Bird / Sky Dragon points nose-up on ascent and nose-down on dive!
        const dx = curPos.x - prevPos.x;
        const dy = curPos.y - prevPos.y;
        const dz = curPos.z - prevPos.z;
        if (dx * dx + dy * dy + dz * dz > 1e-5) {
          velDir.set(dx, dy, dz).normalize();
        } else {
          velDir.set(dirX, flightT < 0.48 ? 0.65 : -0.85, dirZ).normalize();
        }

        auraRig.visible = true;
        auraRig.position.copy(curPos);
        auraRig.lookAt(curPos.x + velDir.x, curPos.y + velDir.y, curPos.z + velDir.z);
        const popIn = easeOutCubic(Math.min(1, flightT / 0.18));
        auraRig.scale.setScalar((0.35 + 0.78 * popIn) * clampedScale * eSize);

        // Wings flap heroically during ascent, then tuck sleekly back into a supersonic delta during dive!
        const isDiving = flightT > 0.52;
        const flap = isDiving ? -0.35 : Math.sin(age * 24) * 0.48;
        const sweepBack = isDiving ? 0.42 : 0.08;
        wingLeftPivot.rotation.set(0, sweepBack, flap);
        wingRightPivot.rotation.set(0, -sweepBack, -flap);

        // Ascending golden halo rings (`dragon_ascent`)!
        for (const ar of ascentRings) {
          if (age >= ar.spawnAt) {
            if (!ar.locked) {
              ar.locked = true;
              ar.origin.copy(curPos);
            }
            const rp = Math.min(1, (age - ar.spawnAt) / 0.45);
            const rEnv = Math.sin(rp * Math.PI);
            ar.mesh.visible = rEnv > 0.04;
            ar.mesh.position.copy(ar.origin);
            const rSc = (0.55 + easeOutCubic(rp) * 1.95) * clampedScale;
            ar.mesh.scale.set(rSc, 0.28 * clampedScale * rEnv, rSc);
            ar.mesh.rotation.y = age * 5.0;
          }
        }

        // Continuous airborne flame / emerald-spark trail along flight path!
        emitAcc += dt;
        if (emitAcc >= 0.045) {
          emitAcc = 0;
          particles.spawnBurst({
            x: curPos.x + rnd(-0.35, 0.35) * clampedScale,
            y: curPos.y + rnd(-0.2, 0.3) * clampedScale,
            z: curPos.z + rnd(-0.35, 0.35) * clampedScale,
            kind: isBraveBird ? PARTICLE_KIND.FIRE : PARTICLE_KIND.ENERGY,
            count: 4,
            speedMin: 1.2,
            speedMax: 3.6,
            upBias: 0.8,
            spread: 0.9,
            radiusMin: 0.07,
            radiusMax: 0.14,
            lifeMin: 0.25,
            lifeMax: 0.55,
            palette: [0xffffff, primaryHex, accentHex],
          });
        }
      } else {
        auraRig.visible = false;
        for (const ar of ascentRings) ar.mesh.visible = false;
      }

      // Update the 3 wingtip/serpentine slipstream trails tracing the real jump->dive arc!
      const trailEnv = age <= landSec ? 1 : Math.max(0, 1 - (age - landSec) / 0.32);
      for (const tr of trails) {
        tr.mesh.visible = trailEnv > 0.03;
        if (!tr.mesh.visible) continue;
        for (let k = 0; k < TRAIL_PTS; k++) {
          const u = k / (TRAIL_PTS - 1);
          const hp = history[k];
          if (isDragonAscent && tr.side !== 0) {
            // Twin spiraling golden/jade serpentine coils wrapping around Rayquaza's dive trajectory!
            const coilA = age * 14 + u * Math.PI * 3.5 + (tr.side > 0 ? 0 : Math.PI);
            const coilR = (0.45 + (1 - u) * 0.45) * clampedScale;
            tr.pts[k].set(
              hp.x + perpX * Math.cos(coilA) * coilR,
              hp.y + Math.sin(coilA) * coilR * 0.72,
              hp.z + perpZ * Math.cos(coilA) * coilR,
            );
          } else {
            const wingSpread = tr.side * (0.72 * clampedScale) * (0.45 + 0.55 * u);
            tr.pts[k].set(hp.x + perpX * wingSpread, hp.y, hp.z + perpZ * wingSpread);
          }
          tr.rads[k] = (tr.side === 0 ? 0.14 : 0.085) * Math.sin(u * Math.PI * 0.85) * clampedScale * eSize * trailEnv;
        }
        updateBoltGeo(tr.geo, tr.pts, tr.rads, 5);
      }

      // Phase 3: Exact Touchdown Impact (`age >= landSec`)!
      if (age >= landSec) {
        const dp = Math.min(1, (age - landSec) / Math.max(0.2, totalDur - landSec));
        if (!landed) {
          landed = true;
          ctx.addShake(isDragonAscent ? 0.88 : isSpiritBird ? 0.72 : 0.52);
          ctx.addFovPunch(isDragonAscent ? 0.66 : 0.48);
          particles.spawnBurst({
            x: to.x,
            y: groundAtTo + 0.45,
            z: to.z,
            kind: isBraveBird ? PARTICLE_KIND.FIRE : isDragonAscent ? PARTICLE_KIND.ENERGY : PARTICLE_KIND.EARTH,
            count: isDragonAscent ? 34 : 26,
            speedMin: 4.2,
            speedMax: 12.8,
            upBias: 3.8,
            spread: 2.0,
            radiusMin: 0.09,
            radiusMax: 0.2,
            lifeMin: 0.6,
            lifeMax: 1.35,
            palette: [0xffffff, primaryHex, accentHex, colDeep],
          });
        }

        const rFade = Math.pow(Math.max(0, 1 - dp * 1.25), 1.35);
        impactRing.visible = rFade > 0.03;
        ringMat.opacity = rFade * 0.74;
        const rSc = (0.65 + easeOutCubic(dp) * (isDragonAscent ? 3.2 : 2.65)) * clampedScale * eSize;
        impactRing.scale.set(rSc, 0.26 * clampedScale * rFade, rSc);
        impactRing.rotation.y = age * 2.8;

        for (const bp of burstPieces) {
          bp.mesh.visible = fade > 0.03;
          bp.mesh.position.set(
            to.x + bp.vx * dp,
            Math.max(groundAtTo + 0.12, groundAtTo + 0.55 * clampedScale + bp.vy * dp - 4.4 * dp * dp * clampedScale),
            to.z + bp.vz * dp,
          );
          bp.mesh.rotation.set(age * bp.spin, age * 4.5, age * bp.spin * 0.7);
          bp.mesh.scale.setScalar(bp.sc * fade);
        }
      }

      if (lightIndex >= 0) {
        const lx = age <= landSec ? curPos.x : to.x;
        const ly = age <= landSec ? curPos.y + 0.6 : groundAtTo + 1.4;
        const lz = age <= landSec ? curPos.z : to.z;
        ctx.lights[lightIndex].position.set(lx, ly, lz);
        ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * (isDragonAscent ? 4.8 : 4.0) * clampedScale;
      }
    },
  };
}
const TMP_LAND = new THREE.Vector3();

/**
 * 4.11 `aquatic_surge_dash` (6 Water Dash moves: waterfall, dive, aqua_jet, liquidation, wave_crash, flip_turn)
 *      Churning translucent breaking hydro wave crest & foaming jet wake surging along path + glossy water splash plume!
 */
export function buildAquaticSurgeDashVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, dirX, dirZ, perpX, perpZ, yaw, scaleBoost, styleProfile, geos, allocBoltGeo, updateBoltGeo } = ctx;
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const clampedScale = Math.min(2.15, scaleBoost);

  const waterMat = makeMatGlossy(ctx, 0x38bdf8, 0x0284c7, 0.42, 150, 0xffffff, 0.88);
  const foamMat = makeMatLitEnergy(ctx, 0xe0f7ff, 0.92, false);

  const waveCrest = new THREE.Mesh(geos.waveCrestGeo, waterMat);
  group.add(waveCrest);

  // Twin foaming water wake ribbons arcing behind the breaking wave crest!
  const wakes = [-1, 1].map((side) => {
    const geo = allocBoltGeo(14, 5);
    const mesh = new THREE.Mesh(geo, foamMat);
    group.add(mesh);
    return { side, geo, mesh, pts: Array.from({ length: 14 }, () => new THREE.Vector3()), rads: new Array<number>(14).fill(0.1) };
  });

  const lightIndex = ctx.claimLight(0x38bdf8, 12 * clampedScale);
  const surgeTracker = createForwardCasterTracker(ctx, {
    fallbackArrivalSec: 0.42,
    anticipationSec: 0.11,
    arriveProgress: 0.88,
  });
  let splashed = false;
  let emitAcc = 0;
  const duration = 1.18 * styleProfile.durationScale;

  return {
    duration,
    lightIndex,
    update: (dt, age, p) => {
      surgeTracker.step(age);
      const surge = surgeTracker.progress;
      const fade = p > 0.68 ? Math.max(0, 1 - (p - 0.68) / 0.32) : 1;
      (waterMat as THREE.MeshLambertMaterial).opacity = fade * 0.88;
      foamMat.opacity = fade * 0.92;

      // Keep breaking hydro crest locked 1:1 on the dashing Pokémon's leading prow!
      const cx = surgeTracker.pos.x + dirX * 0.38 * clampedScale;
      const cz = surgeTracker.pos.z + dirZ * 0.38 * clampedScale;
      const cy = ctx.sampleGroundY(cx, cz);

      waveCrest.position.set(cx, Math.max(cy + 0.55 * clampedScale, surgeTracker.pos.y - 0.05), cz);
      waveCrest.rotation.set(0, yaw, 0);
      const env = Math.sin(p * Math.PI);
      waveCrest.scale.set(1.55 * clampedScale * eSize * fade, (1.1 + env * 0.75) * clampedScale * eSize, 1.85 * clampedScale * eSize);

      for (const wk of wakes) {
        for (let k = 0; k < 14; k++) {
          const frac = k / 13;
          const wakeFrac = Math.max(0, 1 - (1 - frac) * 0.68);
          const spread = wk.side * (0.45 + (1 - frac) * 1.15) * clampedScale;
          const px = THREE.MathUtils.lerp(surgeTracker.startPos.x, cx, wakeFrac) + perpX * spread;
          const pz = THREE.MathUtils.lerp(surgeTracker.startPos.z, cz, wakeFrac) + perpZ * spread;
          wk.pts[k].set(px, ctx.sampleGroundY(px, pz) + 0.35 + Math.sin(k * 0.7 + age * 12) * 0.22 * clampedScale, pz);
          wk.rads[k] = 0.14 * frac * clampedScale * eSize * fade * Math.min(1, surge * 2.2 + 0.2);
        }
        updateBoltGeo(wk.geo, wk.pts, wk.rads, 5);
      }

      if (!splashed && surgeTracker.arrived) {
        splashed = true;
        particles.spawnBurst({
          x: cx,
          y: cy + 0.65 * clampedScale,
          z: cz,
          kind: PARTICLE_KIND.WATER,
          count: 24,
          speedMin: 3.2,
          speedMax: 9.2,
          dirX,
          dirY: 0.45,
          dirZ,
          upBias: 3.4,
          spread: 1.6,
          radiusMin: 0.08,
          radiusMax: 0.18,
          lifeMin: 0.55,
          lifeMax: 1.25,
          palette: [0xffffff, 0xe0f7ff, 0x38bdf8, 0x0284c7],
        });
      }
      emitAcc += dt;
      if (!surgeTracker.arrived && emitAcc >= 0.045) {
        emitAcc = 0;
        particles.spawnBurst({
          x: cx,
          y: cy + 0.45,
          z: cz,
          kind: PARTICLE_KIND.WATER,
          count: 4,
          speedMin: 1.5,
          speedMax: 4.5,
          upBias: 2.2,
          spread: 1.0,
          radiusMin: 0.06,
          radiusMax: 0.12,
          lifeMin: 0.4,
          lifeMax: 0.9,
          palette: [0xffffff, 0xbae6fd, 0x38bdf8],
        });
      }
      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(cx, cy + 1.3, cz);
        ctx.lights[lightIndex].intensity = env * 3.0 * clampedScale;
      }
    },
  };
}

/**
 * 4.12 `martial_throw_slam` (6 Throw/Grapple moves: seismic_toss, vital_throw, storm_throw, circle_throw, submission, body_press)
 *      High sweeping orbital grapple-throw arc looping skyward & slamming down into an earth-shattering radial shock ring!
 */
export function buildMartialThrowSlamVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, to, groundAtTo, dirX, dirZ, perpX, perpZ, scaleBoost, colBright, colMid, colDeep, styleProfile, allocBoltGeo, updateBoltGeo } = ctx;
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const clampedScale = Math.min(2.15, scaleBoost);

  const arcMat = makeMatLitEnergy(ctx, colBright, 0.94, false);
  const slamMat = makeMatLitEnergy(ctx, colMid, 0.9, false);

  const loopGeo = allocBoltGeo(22, 5);
  const loopMesh = new THREE.Mesh(loopGeo, arcMat);
  const loopPts = Array.from({ length: 22 }, () => new THREE.Vector3());
  const loopRads = new Array<number>(22).fill(0.1);

  const ringGeo = allocBoltGeo(25, 5);
  const ringMesh = new THREE.Mesh(ringGeo, slamMat);
  ringMesh.visible = false;
  const ringPts = Array.from({ length: 25 }, () => new THREE.Vector3());
  const ringRads = new Array<number>(25).fill(0.12);
  group.add(loopMesh, ringMesh);

  const lightIndex = ctx.claimLight(colMid, 12 * clampedScale);
  let slammed = false;
  const duration = 1.48 * styleProfile.durationScale;
  const hitP = Math.min(0.45, 0.54 / Math.max(0.8, duration));

  return {
    duration,
    lightIndex,
    update: (_dt, age, p) => {
      const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
      arcMat.opacity = fade * 0.94;
      slamMat.opacity = fade * 0.9;

      const loopT = easeOutCubic(Math.min(1, p / hitP));
      loopMesh.visible = p < 0.72;
      if (loopMesh.visible) {
        const env = p < hitP ? 1 : Math.max(0, 1 - (p - hitP) / 0.3);
        const loopR = 2.65 * clampedScale * eSize;
        for (let k = 0; k < 22; k++) {
          const u = (k / 21) * loopT;
          // Full vertical overhead grapple-throw somersault arc slamming straight into the dirt!
          const th = -Math.PI * 0.5 + u * Math.PI * 1.95;
          const horiz = Math.cos(th) * loopR * 0.72;
          const vert = (Math.sin(th) + 1.0) * loopR * 0.95 + 0.2;
          loopPts[k].set(to.x - dirX * horiz + perpX * Math.sin(u * Math.PI) * 0.45 * clampedScale, groundAtTo + vert, to.z - dirZ * horiz + perpZ * Math.sin(u * Math.PI) * 0.45 * clampedScale);
          loopRads[k] = 0.14 * Math.sin((k / 21) * Math.PI) * clampedScale * eSize * env;
        }
        updateBoltGeo(loopGeo, loopPts, loopRads, 5);
      }

      if (p >= hitP) {
        const dp = (p - hitP) / (1 - hitP);
        if (!slammed) {
          slammed = true;
          ctx.addShake(0.42);
          particles.spawnBurst({
            x: to.x,
            y: groundAtTo + 0.3,
            z: to.z,
            kind: PARTICLE_KIND.EARTH,
            count: 24,
            speedMin: 3.5,
            speedMax: 10.0,
            upBias: 3.2,
            spread: 1.7,
            radiusMin: 0.09,
            radiusMax: 0.19,
            lifeMin: 0.55,
            lifeMax: 1.25,
            palette: [0xffffff, colBright, colMid, colDeep],
          });
        }
        ringMesh.visible = fade > 0.02;
        const r = (0.55 + easeOutCubic(dp) * 3.35) * clampedScale * eSize;
        for (let k = 0; k < 25; k++) {
          const th = (k / 24) * Math.PI * 2 + age * 2.2;
          ringPts[k].set(to.x + Math.cos(th) * r, groundAtTo + 0.22, to.z + Math.sin(th) * r);
          ringRads[k] = 0.15 * Math.sin(dp * Math.PI) * clampedScale * eSize;
        }
        updateBoltGeo(ringGeo, ringPts, ringRads, 5);
      }

      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.4, to.z);
        ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.4 * clampedScale;
      }
    },
  };
}

/**
 * 4.13 Authentic Spinning Ivory Bone Boomerang (`bonemerang`) & Twin Interlocking Chrome Cogwheels (`gear_grind`)
 *      (Replaces green leaf visuals when `bonemerang` or `gear_grind` is cast!)
 */
export function buildBoneOrGearBoomerangVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, muzzle, to, groundAtTo, perpX, perpZ, scaleBoost, skillId, styleProfile, geos } = ctx;
  const isGear = skillId.toLowerCase() === 'gear_grind';
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const clampedScale = Math.min(2.1, scaleBoost);

  const mainMat = makeMatGlossy(ctx, isGear ? 0xe2e8f0 : 0xfffbeb, isGear ? 0x38bdf8 : 0xd4a373, isGear ? 0.35 : 0.2, 140, 0xffffff, 0.98);
  const hubMat = makeMatGlossy(ctx, 0xfbbf24, 0xd97706, 0.38, 130, 0xffffff, 0.98);

  const buildProp = () => {
    const g = new THREE.Group();
    if (isGear) {
      // Precision beveled 8-tooth mechanical 3D steel cogwheel + gleaming golden machined hub!
      const wheel = new THREE.Mesh(geos.beveledCogwheelGeo ?? geos.unitCylGeo, mainMat);
      wheel.scale.setScalar(0.84);
      const hub = new THREE.Mesh(geos.unitCylGeo, hubMat);
      hub.scale.set(0.24, 0.26, 0.24);
      g.add(wheel, hub);
    } else {
      // Unified sculpted prehistoric ivory femur bone (`sculptedBoneGeo`) + saddle-brown leather wrap band!
      const bone = new THREE.Mesh(geos.sculptedBoneGeo ?? geos.unitCylGeo, mainMat);
      bone.rotation.z = Math.PI * 0.5;
      bone.scale.setScalar(0.88);
      const wrap = new THREE.Mesh(geos.ringArcGeo ?? geos.unitCylGeo, hubMat);
      wrap.rotation.z = Math.PI * 0.5;
      wrap.scale.set(0.18, 0.22, 0.18);
      g.add(bone, wrap);
    }
    return g;
  };

  const count = isGear ? 2 : 1;
  const props = Array.from({ length: count }, (_, idx) => {
    const g = buildProp();
    group.add(g);
    return { g, delay: idx * 0.16 };
  });

  const lightIndex = ctx.claimLight(isGear ? 0x7dd3fc : 0xfef3c7, 10 * clampedScale);
  let hit1 = false;
  const duration = 1.45 * styleProfile.durationScale;

  return {
    duration,
    lightIndex,
    update: (_dt, age, p) => {
      const fade = p > 0.85 ? Math.max(0, 1 - (p - 0.85) / 0.15) : 1;
      (mainMat as THREE.MeshLambertMaterial).opacity = fade * 0.98;
      (hubMat as THREE.MeshLambertMaterial).opacity = fade * 0.98;

      for (let i = 0; i < props.length; i++) {
        const pr = props[i];
        const lp = (p - pr.delay) / (1 - pr.delay);
        pr.g.visible = lp >= 0 && lp <= 1 && fade > 0.02;
        if (!pr.g.visible) continue;
        // Out-and-back boomerang orbit (0 -> 0.5 hits target, 0.5 -> 1 returns along opposite curve!)
        const outBack = lp < 0.5 ? lp * 2 : (1 - lp) * 2;
        const sideArc = Math.sin(lp * Math.PI * 2) * (isGear ? 0.65 : 1.45) * clampedScale * (i === 0 ? 1 : -1);
        const px = THREE.MathUtils.lerp(muzzle.x, to.x, easeOutCubic(outBack)) + perpX * sideArc;
        const pz = THREE.MathUtils.lerp(muzzle.z, to.z, easeOutCubic(outBack)) + perpZ * sideArc;
        const py = THREE.MathUtils.lerp(muzzle.y + 0.1, groundAtTo + 1.05 * clampedScale, outBack);
        pr.g.position.set(px, py, pz);
        pr.g.rotation.set(isGear ? 0.25 : 0.12, age * 18 * (i === 0 ? 1 : -1), isGear ? 0 : 0.18);
        pr.g.scale.setScalar(1.05 * clampedScale * eSize * fade);
      }

      if (!hit1 && p > 0.44) {
        hit1 = true;
        particles.spawnBurst({
          x: to.x,
          y: groundAtTo + 1.05 * clampedScale,
          z: to.z,
          kind: isGear ? PARTICLE_KIND.ELECTRIC : PARTICLE_KIND.EARTH,
          count: 14,
          speedMin: 2.5,
          speedMax: 7.0,
          upBias: 2.0,
          spread: 1.3,
          radiusMin: 0.06,
          radiusMax: 0.14,
          lifeMin: 0.4,
          lifeMax: 0.85,
          palette: isGear ? [0xffffff, 0x38bdf8, 0xfbbf24] : [0xffffff, 0xfffbeb, 0xd4a373],
        });
      }
      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.2, to.z);
        ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 2.5 * clampedScale;
      }
    },
  };
}
