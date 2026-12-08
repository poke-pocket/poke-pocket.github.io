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

  const arcMat = ctx.makeBasicMat(colBright, 0.94, true);
  const trailMat = ctx.makeBasicMat(colMid, 0.78, true);
  const coneMat = ctx.makeBasicMat(0xffffff, 0.72, true);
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
  const rimMat = ctx.makeBasicMat(isDragon ? 0x51cf66 : colMid, 0.82, true);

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
  const { group, particles, from, to, groundAtTo, dirX, dirZ, perpX, perpZ, scaleBoost, colBright, colMid, colDeep, skillId, styleProfile, geos, allocBoltGeo, updateBoltGeo } = ctx;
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
  const featherMat = ctx.makeBasicMat(isSteel ? 0xe2e8f0 : isEsper ? 0xf472b6 : 0xffffff, 0.92, isEsper);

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
    const m = new THREE.Mesh(geos.crescentSlashGeo, featherMat);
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
  let burst = false;
  const duration = 1.25 * styleProfile.durationScale;

  return {
    duration,
    lightIndex,
    update: (_dt, age, p) => {
      const sweep = easeOutCubic(Math.min(1, p / 0.44));
      const fade = p > 0.66 ? Math.max(0, 1 - (p - 0.66) / 0.34) : 1;
      (wingMat as THREE.MeshLambertMaterial).opacity = fade * 0.94;
      featherMat.opacity = fade * 0.92;

      if (!burst && p > 0.18) {
        burst = true;
        particles.spawnBurst({
          x: to.x,
          y: groundAtTo + 1.15 * clampedScale,
          z: to.z,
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

      const cx = THREE.MathUtils.lerp(from.x, to.x, sweep);
      const cz = THREE.MathUtils.lerp(from.z, to.z, sweep);
      const cy = groundAtTo + 1.25 * clampedScale;
      const span = 2.65 * clampedScale * eSize;

      for (const w of wings) {
        for (let k = 0; k < 16; k++) {
          const u = k / 15;
          // Graceful gull-wing aerodynamic camber sweeping backward from center to wingtip!
          const lat = w.side * (0.25 + u * span);
          const back = -Math.pow(u, 1.35) * 1.45 * clampedScale + Math.sin(sweep * Math.PI) * 0.6 * clampedScale;
          const arch = Math.sin(u * Math.PI * 0.92) * 0.78 * clampedScale;
          w.pts[k].set(cx + perpX * lat + dirX * back, cy + arch, cz + perpZ * lat + dirZ * back);
          w.rads[k] = 0.16 * (1 - u * 0.72) * clampedScale * eSize * fade;
        }
        updateBoltGeo(w.geo, w.pts, w.rads, 5);
      }

      for (const f of feathers) {
        const dist = f.spd * p;
        f.mesh.position.set(
          to.x + perpX * f.side * (0.4 + dist * 0.75) + dirX * (dist * 0.45),
          Math.max(groundAtTo + 0.15, cy + f.lift * Math.sin(p * Math.PI) - p * 0.65 * clampedScale),
          to.z + perpZ * f.side * (0.4 + dist * 0.75) + dirZ * (dist * 0.45),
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
 * 4.4 `specialty_throw_bomb` (11 moves with unmistakable bespoke 3D projectiles:
 *     `egg_bomb` ovoid white egg, `octazooka` jet-black ink splat, `present` ribbon gift box,
 *     `anchor_shot` forged naval anchor+chain, `malignant_chain` violet poison chains,
 *     `salt_cure` crystalline cubic white salt blocks, `sludge`/`syrup_bomb`, `infestation` insect swarm,
 *     `population_bomb`, `scorching_sands`)
 */
export function buildSpecialtyThrowBombVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, muzzle, to, groundAtTo, perpX, perpZ, yaw, scaleBoost, colBright, colMid, colDeep, skillId, styleProfile, geos, allocBoltGeo, updateBoltGeo } = ctx;
  const idLow = skillId.toLowerCase();
  const isEgg = idLow === 'egg_bomb';
  const isInk = idLow === 'octazooka';
  const isPresent = idLow === 'present';
  const isAnchor = idLow === 'anchor_shot';
  const isChain = idLow === 'malignant_chain';
  const isSalt = idLow === 'salt_cure';
  const isInfest = idLow === 'infestation';
  const isSyrup = idLow === 'syrup_bomb';
  const isPopBomb = idLow === 'population_bomb';

  const eCount = Math.max(0.25, Math.min(4.0, ctx.entityCountMult ?? 1.0));
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const clampedScale = Math.min(2.1, scaleBoost);

  const lightIndex = ctx.claimLight(isInk ? 0x334155 : isSalt ? 0xf8fafc : isPresent ? 0xff6b6b : colMid, 11 * clampedScale);
  let detonated = false;

  // VARIANT A: `salt_cure` — volley of gleaming white cubic rock-salt crystal blocks encrusting target!
  if (isSalt) {
    const saltMat = makeMatGlossy(ctx, 0xf8fafc, 0xbae6fd, 0.25, 130, 0xffffff, 0.96);
    const cubeCount = Math.max(8, Math.min(24, Math.round(14 * eCount)));
    const cubes: { mesh: THREE.Mesh; delay: number; tx: number; ty: number; tz: number; sc: number; rot: number }[] = [];
    for (let i = 0; i < cubeCount; i++) {
      const m = new THREE.Mesh(geos.rockSlabGeo, saltMat);
      m.visible = false;
      group.add(m);
      const a = (i / cubeCount) * Math.PI * 2 + rnd(-0.2, 0.2);
      const rr = rnd(0.35, 1.35) * clampedScale;
      cubes.push({
        mesh: m,
        delay: (i / cubeCount) * 0.28,
        tx: to.x + Math.cos(a) * rr,
        ty: groundAtTo + rnd(0.25, 1.65) * clampedScale,
        tz: to.z + Math.sin(a) * rr,
        sc: rnd(0.24, 0.44) * clampedScale * eSize,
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
          c.mesh.scale.set(c.sc * fade, c.sc * fade, c.sc * fade);
        }
        if (!detonated && p > 0.26) {
          detonated = true;
          particles.spawnBurst({
            x: to.x,
            y: groundAtTo + 0.95,
            z: to.z,
            kind: PARTICLE_KIND.ICE,
            count: 16,
            speedMin: 1.8,
            speedMax: 5.0,
            upBias: 2.0,
            spread: 1.2,
            radiusMin: 0.07,
            radiusMax: 0.14,
            lifeMin: 0.6,
            lifeMax: 1.2,
            palette: [0xffffff, 0xf1f5f9, 0xbae6fd],
          });
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.2, to.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 2.4 * clampedScale;
        }
      },
    };
  }

  // VARIANT B: `infestation` — swirling dark-amber swarming insects clinging around target!
  if (isInfest) {
    const bugMat = makeMatGlossy(ctx, 0x4d7c0f, 0xd97706, 0.35, 90, 0xfef08a, 0.96);
    const cnt = Math.max(12, Math.min(32, Math.round(20 * eCount)));
    const bugs: { mesh: THREE.Mesh; ang: number; rad: number; yOff: number; spd: number; phase: number }[] = [];
    for (let i = 0; i < cnt; i++) {
      const m = new THREE.Mesh(geos.microOrbGeo, bugMat);
      group.add(m);
      bugs.push({ mesh: m, ang: (i / cnt) * Math.PI * 2, rad: rnd(0.55, 1.65) * clampedScale, yOff: rnd(0.35, 1.95) * clampedScale, spd: rnd(4.5, 8.5), phase: rnd(0, Math.PI * 2) });
    }
    const duration = 2.0 * styleProfile.durationScale;
    return {
      duration,
      lightIndex,
      update: (_dt, age, p) => {
        const launch = easeOutCubic(Math.min(1, p / 0.25));
        const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
        (bugMat as THREE.MeshLambertMaterial).opacity = fade * 0.96;
        for (const b of bugs) {
          const a = b.ang + age * b.spd * ctx.castSpinSign;
          const tx = to.x + Math.cos(a) * b.rad;
          const tz = to.z + Math.sin(a) * b.rad;
          const ty = groundAtTo + b.yOff + Math.sin(age * 9 + b.phase) * 0.24 * clampedScale;
          b.mesh.position.set(THREE.MathUtils.lerp(muzzle.x, tx, launch), THREE.MathUtils.lerp(muzzle.y + 0.1, ty, launch), THREE.MathUtils.lerp(muzzle.z, tz, launch));
          b.mesh.scale.set(0.28 * clampedScale * eSize * fade, 0.18 * clampedScale * eSize * fade, 0.22 * clampedScale * eSize * fade);
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.2, to.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 1.9 * clampedScale;
        }
      },
    };
  }

  // VARIANT C: Sculpted 3D projectile (`egg_bomb`, `octazooka`, `present`, `anchor_shot`, `malignant_chain`, `sludge`, `syrup_bomb`, `population_bomb`, `scorching_sands`)
  const projGroup = new THREE.Group();
  const mainMat = makeMatGlossy(
    ctx,
    isEgg ? 0xfffbeb : isInk ? 0x111827 : isPresent ? 0xe11d48 : isAnchor ? 0x64748b : isChain ? 0x9333ea : isSyrup ? 0xea580c : colMid,
    isEgg ? 0xfef3c7 : isInk ? 0x1e293b : isPresent ? 0x9f1239 : isAnchor ? 0x334155 : isChain ? 0xc026d3 : colDeep,
    isInk ? 0.12 : 0.32,
    130,
    0xffffff,
    0.98,
  );
  const accentMat = makeMatGlossy(
    ctx,
    isPresent ? 0xfbbf24 : isAnchor ? 0xcbd5e1 : isChain ? 0xa3e635 : isEgg ? 0xfbbf24 : colBright,
    isPresent ? 0xd97706 : colMid,
    0.45,
    140,
    0xffffff,
    0.98,
  );

  if (isEgg) {
    const egg = new THREE.Mesh(geos.microOrbGeo, mainMat);
    egg.scale.set(1.45, 2.05, 1.45); // unmistakable ovoid egg silhouette!
    projGroup.add(egg);
  } else if (isPresent) {
    const box = new THREE.Mesh(geos.rockSlabGeo, mainMat);
    box.scale.set(0.75, 0.75, 0.75);
    const ribA = new THREE.Mesh(geos.unitCylGeo, accentMat);
    ribA.scale.set(0.14, 0.9, 0.85);
    const ribB = new THREE.Mesh(geos.unitCylGeo, accentMat);
    ribB.rotation.y = Math.PI * 0.5;
    ribB.scale.set(0.14, 0.9, 0.85);
    projGroup.add(box, ribA, ribB);
  } else if (isAnchor) {
    // Forged naval anchor: heavy vertical shank + upper crossbar + twin curved flukes!
    const shank = new THREE.Mesh(geos.unitCylGeo, mainMat);
    shank.scale.set(0.14, 1.55, 0.14);
    const cross = new THREE.Mesh(geos.unitCylGeo, accentMat);
    cross.position.set(0, 0.45, 0);
    cross.rotation.z = Math.PI * 0.5;
    cross.scale.set(0.1, 0.92, 0.1);
    const flukeL = new THREE.Mesh(geos.spikeGeo, mainMat);
    flukeL.position.set(-0.42, -0.52, 0);
    flukeL.rotation.z = -0.82;
    flukeL.scale.set(0.24, 0.85, 0.14);
    const flukeR = new THREE.Mesh(geos.spikeGeo, mainMat);
    flukeR.position.set(0.42, -0.52, 0);
    flukeR.rotation.z = 0.82;
    flukeR.scale.set(0.24, 0.85, 0.14);
    projGroup.add(shank, cross, flukeL, flukeR);
  } else {
    const orb = new THREE.Mesh(geos.microOrbGeo, mainMat);
    orb.scale.setScalar(isPopBomb ? 1.15 : 1.75);
    projGroup.add(orb);
  }
  group.add(projGroup);

  // Chain tether (`anchor_shot` / `malignant_chain`) OR Splat puddle (`octazooka` / `sludge` / `syrup_bomb`)
  const chainGeo = isAnchor || isChain ? allocBoltGeo(14, 4) : null;
  const chainMesh = chainGeo ? new THREE.Mesh(chainGeo, isChain ? mainMat : accentMat) : null;
  const chainPts = chainGeo ? Array.from({ length: 14 }, () => new THREE.Vector3()) : [];
  const chainRads = chainGeo ? new Array<number>(14).fill(0.06) : [];
  if (chainMesh) group.add(chainMesh);

  const splatDisc = isInk || isSyrup || idLow === 'sludge' ? new THREE.Mesh(geos.unitCylGeo, mainMat) : null;
  if (splatDisc) {
    splatDisc.visible = false;
    splatDisc.position.set(to.x, groundAtTo + 0.05, to.z);
    group.add(splatDisc);
  }

  // Cracking eggshell / festive confetti burst shards on detonation!
  const shards: { mesh: THREE.Mesh; vx: number; vy: number; vz: number; sc: number }[] = [];
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(isEgg ? geos.rockSlabGeo : isPresent ? geos.crescentSlashGeo : geos.microOrbGeo, i % 2 === 0 ? mainMat : accentMat);
    m.visible = false;
    group.add(m);
    const a = (i / 10) * Math.PI * 2 + rnd(-0.2, 0.2);
    const spd = rnd(2.2, 4.8) * clampedScale;
    shards.push({ mesh: m, vx: Math.cos(a) * spd, vy: rnd(2.0, 4.4) * clampedScale, vz: Math.sin(a) * spd, sc: rnd(0.24, 0.46) * clampedScale * eSize });
  }

  const duration = 1.65 * styleProfile.durationScale;
  return {
    duration,
    lightIndex,
    update: (_dt, age, p) => {
      const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
      (mainMat as THREE.MeshLambertMaterial).opacity = fade * 0.98;
      (accentMat as THREE.MeshLambertMaterial).opacity = fade * 0.98;

      const hitP = 0.36;
      const flyT = Math.min(1, p / hitP);
      const arch = isAnchor || isInk ? 0.65 : 2.35;
      const px = THREE.MathUtils.lerp(muzzle.x, to.x, flyT);
      const pz = THREE.MathUtils.lerp(muzzle.z, to.z, flyT);
      const py = THREE.MathUtils.lerp(muzzle.y + 0.1, groundAtTo + 0.75 * clampedScale, flyT) + Math.sin(flyT * Math.PI) * arch * clampedScale;

      projGroup.visible = isAnchor ? fade > 0.02 : p < hitP + 0.05;
      projGroup.position.set(px, isAnchor && p >= hitP ? groundAtTo + 0.55 * clampedScale : py, pz);
      projGroup.rotation.set(isAnchor ? (p < hitP ? age * 7 : 0.35) : age * 8, yaw + (isPresent ? age * 6 : 0), isAnchor ? 0 : age * 5);
      projGroup.scale.setScalar(clampedScale * eSize * (isAnchor ? fade : 1));

      if (chainGeo && chainMesh) {
        for (let k = 0; k < 14; k++) {
          const u = (k / 13) * flyT;
          const sag = Math.sin(u * Math.PI) * (isChain ? Math.sin(age * 14 + u * 8) * 0.35 : -0.35) * clampedScale;
          chainPts[k].set(
            THREE.MathUtils.lerp(muzzle.x, to.x, u) + perpX * (isChain ? sag : 0),
            Math.max(groundAtTo + 0.14, THREE.MathUtils.lerp(muzzle.y, groundAtTo + 0.75 * clampedScale, u) + sag),
            THREE.MathUtils.lerp(muzzle.z, to.z, u) + perpZ * (isChain ? sag : 0),
          );
          chainRads[k] = (0.055 + 0.03 * Math.abs(Math.sin(u * 24))) * clampedScale * eSize * fade;
        }
        updateBoltGeo(chainGeo, chainPts, chainRads, 4);
      }

      if (p >= hitP) {
        const dp = (p - hitP) / (1 - hitP);
        if (!detonated) {
          detonated = true;
          particles.spawnBurst({
            x: to.x,
            y: groundAtTo + 0.75 * clampedScale,
            z: to.z,
            kind: isInk ? PARTICLE_KIND.STEAM : isEgg || isPresent ? PARTICLE_KIND.FIRE : idLow === 'scorching_sands' ? PARTICLE_KIND.EARTH : PARTICLE_KIND.POISON,
            count: 20,
            speedMin: 2.5,
            speedMax: 7.5,
            upBias: 2.8,
            spread: 1.6,
            radiusMin: 0.08,
            radiusMax: 0.18,
            lifeMin: 0.55,
            lifeMax: 1.25,
            palette: isInk ? [0x334155, 0x0f172a, 0x020617] : isEgg ? [0xffffff, 0xfffbeb, 0xfbbf24, 0xf97316] : isPresent ? [0xffffff, 0xff6b6b, 0xfbbf24, 0x38bdf8] : [0xffffff, colBright, colMid, colDeep],
          });
        }
        if (splatDisc) {
          splatDisc.visible = fade > 0.02;
          const r = (0.55 + easeOutCubic(Math.min(1, dp * 2.2)) * 2.1) * clampedScale * eSize;
          splatDisc.scale.set(r, 0.06 * clampedScale * fade, r);
        }
        for (const sh of shards) {
          sh.mesh.visible = fade > 0.02;
          sh.mesh.position.set(to.x + sh.vx * dp, Math.max(groundAtTo + 0.1, groundAtTo + 0.65 * clampedScale + sh.vy * dp - 5.2 * dp * dp * clampedScale), to.z + sh.vz * dp);
          sh.mesh.rotation.set(age * 10, age * 8, age * 7);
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
  const ringMat = ctx.makeBasicMat(isGhostly ? 0xf43f5e : colMid, 0.92, true);
  const tailMat = ctx.makeBasicMat(colBright, 0.8, true);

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
  const wakeMat = ctx.makeBasicMat(isIron ? 0xffffff : colMid, 0.76, true);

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

  const mainMat = ctx.makeBasicMat(colBright, 0.94, true);
  const subMat = ctx.makeBasicMat(colMid, 0.86, true);
  const brickMat = makeMatGlossy(ctx, 0xe07a5f, 0x9b2226, 0.22, 45, 0xfef3c7, 0.96);

  const chopA = isChop ? new THREE.Mesh(geos.crescentSlashGeo, mainMat) : null;
  const chopB = isCross ? new THREE.Mesh(geos.crescentSlashGeo, subMat) : null;
  if (chopA) group.add(chopA);
  if (chopB) group.add(chopB);

  const bricks: { mesh: THREE.Mesh; vx: number; vy: number; vz: number; sc: number }[] = [];
  if (isBrick) {
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(geos.rockSlabGeo, brickMat);
      group.add(m);
      const a = (i / 8) * Math.PI * 2 + rnd(-0.2, 0.2);
      bricks.push({ mesh: m, vx: Math.cos(a) * rnd(2.4, 4.8) * clampedScale, vy: rnd(1.8, 3.8) * clampedScale, vz: Math.sin(a) * rnd(2.4, 4.8) * clampedScale, sc: rnd(0.26, 0.44) * clampedScale * eSize });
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
  const duration = 1.15 * styleProfile.durationScale;

  return {
    duration,
    lightIndex,
    update: (_dt, age, p) => {
      const snap = easeOutCubic(Math.min(1, p / 0.24));
      const fade = p > 0.62 ? Math.max(0, 1 - (p - 0.62) / 0.38) : 1;
      mainMat.opacity = fade * 0.94;
      subMat.opacity = fade * 0.86;
      (brickMat as THREE.MeshLambertMaterial).opacity = fade * 0.96;

      const cy = groundAtTo + 1.1 * clampedScale;
      if (!struck && p > 0.14) {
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
        chopA.position.set(to.x, cy + (1 - snap) * 1.35 * clampedScale, to.z);
        chopA.rotation.set(0, yaw, isCross ? 0.72 : 0.08);
        chopA.scale.set(0.55 * clampedScale * eSize * fade, 2.55 * clampedScale * eSize * snap, 0.95 * clampedScale * eSize);
      }
      if (chopB) {
        chopB.position.set(to.x, cy + (1 - snap) * 1.35 * clampedScale, to.z);
        chopB.rotation.set(0, yaw, -0.72);
        chopB.scale.set(0.55 * clampedScale * eSize * fade, 2.55 * clampedScale * eSize * snap, 0.95 * clampedScale * eSize);
      }

      for (const b of bricks) {
        const dp = Math.max(0, (p - 0.12) / 0.88);
        b.mesh.visible = p > 0.12 && fade > 0.02;
        b.mesh.position.set(to.x + b.vx * dp, Math.max(groundAtTo + 0.08, cy + b.vy * dp - 5.2 * dp * dp * clampedScale), to.z + b.vz * dp);
        b.mesh.rotation.set(age * 10, age * 8, age * 7);
        b.mesh.scale.set(b.sc * 1.3 * fade, b.sc * 0.52 * fade, b.sc * 0.78 * fade);
      }

      for (const rg of rings) {
        const lp = Math.max(0, Math.min(1, (p - 0.1 - rg.idx * 0.1) / 0.6));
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

  const absorbMat = ctx.makeBasicMat(0xfde047, 0.92, true);
  const burstMat = ctx.makeBasicMat(0xff4d4f, 0.94, true);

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
 * 4.10 `aerial_dive_plunge` (9 Aerial Dive moves: fly, bounce, sky_drop, brave_bird, acrobatics, dragon_ascent, floaty_fall, flying_press, malicious_moonsault)
 *      Steep sky-to-ground dive contrail from y=+11m + supersonic dive-cone + feathered/emerald impact shockwave crater!
 */
export function buildAerialDivePlungeVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, to, groundAtTo, dirX, dirZ, scaleBoost, colBright, colMid, colDeep, skillId, styleProfile, geos, allocBoltGeo, updateBoltGeo } = ctx;
  const idLow = skillId.toLowerCase();
  const isEmerald = idLow === 'dragon_ascent';
  const isFireBird = idLow === 'brave_bird';
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const clampedScale = Math.min(2.15, scaleBoost);

  const trailHex = isEmerald ? 0x34d399 : isFireBird ? 0x38bdf8 : colBright;
  const ringHex = isEmerald ? 0xfbbf24 : isFireBird ? 0xf97316 : colMid;
  const trailMat = ctx.makeBasicMat(trailHex, 0.94, true);
  const ringMat = ctx.makeBasicMat(ringHex, 0.88, true);

  // Steep diving contrail ribbons plummeting from high altitude!
  const trails = [-1, 0, 1].map((side) => {
    const geo = allocBoltGeo(14, 5);
    const mesh = new THREE.Mesh(geo, side === 0 ? trailMat : ringMat);
    group.add(mesh);
    return { side, geo, mesh, pts: Array.from({ length: 14 }, () => new THREE.Vector3()), rads: new Array<number>(14).fill(0.12) };
  });

  const diveCone = new THREE.Mesh(geos.shockConeGeo, trailMat);
  const craterGeo = allocBoltGeo(25, 5);
  const craterMesh = new THREE.Mesh(craterGeo, ringMat);
  craterMesh.visible = false;
  const craterPts = Array.from({ length: 25 }, () => new THREE.Vector3());
  const craterRads = new Array<number>(25).fill(0.1);
  group.add(diveCone, craterMesh);

  const lightIndex = ctx.claimLight(trailHex, 13 * clampedScale);
  let landed = false;
  const duration = 1.55 * styleProfile.durationScale;

  return {
    duration,
    lightIndex,
    update: (_dt, age, p) => {
      const hitP = 0.34;
      const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
      trailMat.opacity = fade * 0.94;
      ringMat.opacity = fade * 0.88;

      const diveT = easeOutCubic(Math.min(1, p / hitP));
      const startX = to.x - dirX * 3.8 * clampedScale;
      const startY = groundAtTo + 11.5 * clampedScale;
      const startZ = to.z - dirZ * 3.8 * clampedScale;
      const curX = THREE.MathUtils.lerp(startX, to.x, diveT);
      const curY = THREE.MathUtils.lerp(startY, groundAtTo + 0.35 * clampedScale, diveT);
      const curZ = THREE.MathUtils.lerp(startZ, to.z, diveT);

      for (const tr of trails) {
        tr.mesh.visible = p < 0.62;
        if (!tr.mesh.visible) continue;
        const env = p < hitP ? 1 : Math.max(0, 1 - (p - hitP) / 0.28);
        for (let k = 0; k < 14; k++) {
          const u = Math.max(0, diveT - (1 - k / 13) * 0.45);
          const sp = tr.side * 0.55 * clampedScale * (1 - u * 0.4);
          tr.pts[k].set(
            THREE.MathUtils.lerp(startX, to.x, u) + ctx.perpX * sp,
            THREE.MathUtils.lerp(startY, groundAtTo + 0.35 * clampedScale, u),
            THREE.MathUtils.lerp(startZ, to.z, u) + ctx.perpZ * sp,
          );
          tr.rads[k] = (tr.side === 0 ? 0.18 : 0.085) * (k / 13) * clampedScale * eSize * env;
        }
        updateBoltGeo(tr.geo, tr.pts, tr.rads, 5);
      }

      diveCone.visible = p < hitP + 0.08;
      diveCone.position.set(curX, curY + 0.4 * clampedScale, curZ);
      diveCone.rotation.set(Math.PI, age * 8, 0.25);
      diveCone.scale.set(1.25 * clampedScale * eSize, 1.85 * clampedScale * eSize, 1.25 * clampedScale * eSize);

      if (p >= hitP) {
        const dp = (p - hitP) / (1 - hitP);
        if (!landed) {
          landed = true;
          ctx.addShake(0.38);
          particles.spawnBurst({
            x: to.x,
            y: groundAtTo + 0.35,
            z: to.z,
            kind: isFireBird ? PARTICLE_KIND.FIRE : PARTICLE_KIND.EARTH,
            count: 24,
            speedMin: 3.5,
            speedMax: 10.5,
            upBias: 3.2,
            spread: 1.8,
            radiusMin: 0.09,
            radiusMax: 0.19,
            lifeMin: 0.55,
            lifeMax: 1.25,
            palette: [0xffffff, trailHex, ringHex, colDeep],
          });
        }
        craterMesh.visible = fade > 0.02;
        const rCrater = (0.65 + easeOutCubic(dp) * 3.4) * clampedScale * eSize;
        for (let k = 0; k < 25; k++) {
          const th = (k / 24) * Math.PI * 2 + age * 2.5;
          craterPts[k].set(to.x + Math.cos(th) * rCrater, groundAtTo + 0.22 + Math.sin(dp * Math.PI) * 0.45 * clampedScale, to.z + Math.sin(th) * rCrater);
          craterRads[k] = 0.14 * Math.sin(dp * Math.PI) * clampedScale * eSize;
        }
        updateBoltGeo(craterGeo, craterPts, craterRads, 5);
      }

      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(curX, curY + 0.8, curZ);
        ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.8 * clampedScale;
      }
    },
  };
}

/**
 * 4.11 `aquatic_surge_dash` (6 Water Dash moves: waterfall, dive, aqua_jet, liquidation, wave_crash, flip_turn)
 *      Churning translucent breaking hydro wave crest & foaming jet wake surging along path + glossy water splash plume!
 */
export function buildAquaticSurgeDashVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, from, to, groundAtTo, dirX, dirZ, perpX, perpZ, yaw, scaleBoost, styleProfile, geos, allocBoltGeo, updateBoltGeo } = ctx;
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const clampedScale = Math.min(2.15, scaleBoost);

  const waterMat = makeMatGlossy(ctx, 0x38bdf8, 0x0284c7, 0.42, 150, 0xffffff, 0.88);
  const foamMat = ctx.makeBasicMat(0xe0f7ff, 0.92, true);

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
  let splashed = false;
  let emitAcc = 0;
  const duration = 1.35 * styleProfile.durationScale;

  return {
    duration,
    lightIndex,
    update: (dt, age, p) => {
      const surge = easeOutCubic(Math.min(1, p / 0.48));
      const fade = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
      (waterMat as THREE.MeshLambertMaterial).opacity = fade * 0.88;
      foamMat.opacity = fade * 0.92;

      const cx = THREE.MathUtils.lerp(from.x, to.x + dirX * 0.65 * clampedScale, surge);
      const cz = THREE.MathUtils.lerp(from.z, to.z + dirZ * 0.65 * clampedScale, surge);
      const cy = ctx.sampleGroundY(cx, cz);

      waveCrest.position.set(cx, cy + 0.55 * clampedScale, cz);
      waveCrest.rotation.set(0, yaw, 0);
      const env = Math.sin(p * Math.PI);
      waveCrest.scale.set(1.55 * clampedScale * eSize * fade, (1.1 + env * 0.75) * clampedScale * eSize, 1.85 * clampedScale * eSize);

      for (const wk of wakes) {
        for (let k = 0; k < 14; k++) {
          const u = Math.max(0, surge - (1 - k / 13) * 0.55);
          const spread = wk.side * (0.45 + (1 - k / 13) * 1.15) * clampedScale;
          const px = THREE.MathUtils.lerp(from.x, to.x, u) + perpX * spread;
          const pz = THREE.MathUtils.lerp(from.z, to.z, u) + perpZ * spread;
          wk.pts[k].set(px, ctx.sampleGroundY(px, pz) + 0.35 + Math.sin(k * 0.7 + age * 12) * 0.22 * clampedScale, pz);
          wk.rads[k] = 0.14 * (k / 13) * clampedScale * eSize * fade;
        }
        updateBoltGeo(wk.geo, wk.pts, wk.rads, 5);
      }

      if (!splashed && p > 0.34) {
        splashed = true;
        particles.spawnBurst({
          x: to.x,
          y: groundAtTo + 0.65 * clampedScale,
          z: to.z,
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
      if (p < 0.6 && emitAcc >= 0.06) {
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

  const arcMat = ctx.makeBasicMat(colBright, 0.94, true);
  const slamMat = ctx.makeBasicMat(colMid, 0.9, true);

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
  const duration = 1.55 * styleProfile.durationScale;

  return {
    duration,
    lightIndex,
    update: (_dt, age, p) => {
      const hitP = 0.42;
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
      const rim = new THREE.Mesh(geos.unitCylGeo, mainMat);
      rim.scale.set(0.62, 0.16, 0.62);
      const hub = new THREE.Mesh(geos.unitCylGeo, hubMat);
      hub.scale.set(0.24, 0.22, 0.24);
      g.add(rim, hub);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const t = new THREE.Mesh(geos.unitCylGeo, mainMat);
        t.position.set(Math.cos(a) * 0.72, 0, Math.sin(a) * 0.72);
        t.scale.set(0.15, 0.16, 0.15);
        g.add(t);
      }
    } else {
      // Sculpted ivory bone club: shaft + paired rounded epiphysis knobs at both ends!
      const shaft = new THREE.Mesh(geos.unitCylGeo, mainMat);
      shaft.rotation.z = Math.PI * 0.5;
      shaft.scale.set(0.14, 1.35, 0.14);
      const positions: [number, number][] = [
        [-0.68, 0.11],
        [-0.68, -0.11],
        [0.68, 0.11],
        [0.68, -0.11],
      ];
      g.add(shaft);
      for (const [kx, ky] of positions) {
        const knob = new THREE.Mesh(geos.microOrbGeo, mainMat);
        knob.position.set(kx, ky, 0);
        knob.scale.setScalar(0.55);
        g.add(knob);
      }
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
