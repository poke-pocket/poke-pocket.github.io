import * as THREE from 'three';
import { PARTICLE_KIND } from './physicalParticleField3D';
import type { BuiltSignatureVfx, SignatureVfxBuilderContext } from './moveSignatureVfxBuilders3D';

const TMP_CASTER = new THREE.Vector3();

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

function makeCasterAnchorTracker(ctx: SignatureVfxBuilderContext) {
  const follow = ctx.anchorMode === 'caster_follow';
  const anchor = new THREE.Vector3(ctx.from.x, ctx.from.y, ctx.from.z);
  let anchorY = ctx.groundAtFrom;
  const sync = () => {
    if (follow && ctx.getCasterPos && ctx.getCasterPos(TMP_CASTER)) {
      anchor.copy(TMP_CASTER);
      anchorY = ctx.sampleGroundY(anchor.x, anchor.z);
    }
  };
  return { anchor, getY: () => anchorY, sync };
}

// ============================================================================
// BATCH 3A: EXTRACTED `status_barrier` MISFITS
// ============================================================================

/**
 * 3.1 `phantom_clone_dash` (`double_team`): Rapid shimmering translucent holographic afterimage clones orbiting caster!
 */
export function buildPhantomCloneDashVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, scaleBoost, geos, allocBoltGeo, updateBoltGeo } = ctx;
  const tracker = makeCasterAnchorTracker(ctx);
  const eCount = Math.max(0.25, Math.min(4.0, ctx.entityCountMult ?? 1.0));
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const clampedScale = Math.min(2.0, scaleBoost);

  const cloneMat = makeMatLitEnergy(ctx, 0xa5f3fc, 0.68, false);
  const coreMat = makeMatLitEnergy(ctx, 0xffffff, 0.82, false);
  const trailMat = makeMatLitEnergy(ctx, 0x67e8f9, 0.74, false);

  const cloneCount = Math.max(3, Math.min(10, Math.round(5 * eCount)));
  const clones: { root: THREE.Group; trailGeo: THREE.BufferGeometry; trailMesh: THREE.Mesh; pts: THREE.Vector3[]; rads: number[]; phase: number }[] = [];
  for (let i = 0; i < cloneCount; i++) {
    const root = new THREE.Group();
    const body = new THREE.Mesh(geos.unitCylGeo, cloneMat);
    body.position.set(0, 0.58, 0);
    body.scale.set(0.32, 0.78, 0.28);
    const head = new THREE.Mesh(geos.microOrbGeo, coreMat);
    head.position.set(0, 1.12, 0);
    head.scale.setScalar(1.05);
    root.add(body, head);
    group.add(root);

    const trailGeo = allocBoltGeo(10, 4);
    const trailMesh = new THREE.Mesh(trailGeo, trailMat);
    group.add(trailMesh);
    clones.push({
      root,
      trailGeo,
      trailMesh,
      pts: Array.from({ length: 10 }, () => new THREE.Vector3()),
      rads: new Array<number>(10).fill(0.06),
      phase: (i / cloneCount) * Math.PI * 2,
    });
  }

  const lightIndex = ctx.claimLight(0x67e8f9, 10 * clampedScale);
  let emitAcc = 0;
  const duration = 1.95 * ctx.styleProfile.durationScale;

  return {
    duration,
    lightIndex,
    update: (dt, age, p) => {
      tracker.sync();
      const fade = p > 0.76 ? Math.max(0, 1 - (p - 0.76) / 0.24) : 1;
      const spread = Math.sin(Math.min(1, p / 0.85) * Math.PI);
      const rOrbit = (0.55 + spread * 1.45) * clampedScale;
      const flicker = 0.65 + 0.35 * Math.sin(age * 36);
      cloneMat.opacity = fade * 0.54 * flicker;
      coreMat.opacity = fade * 0.68 * flicker;
      trailMat.opacity = fade * 0.6;

      const ax = tracker.anchor.x;
      const ay = tracker.getY();
      const az = tracker.anchor.z;

      for (const cl of clones) {
        const ang = cl.phase + age * 7.8 * ctx.castSpinSign;
        cl.root.position.set(ax + Math.cos(ang) * rOrbit, ay + 0.06, az + Math.sin(ang) * rOrbit);
        cl.root.rotation.y = -ang + Math.PI * 0.5;
        cl.root.scale.setScalar(0.88 * clampedScale * eSize * (0.5 + 0.5 * fade));

        for (let k = 0; k < cl.pts.length; k++) {
          const la = ang - k * 0.14 * ctx.castSpinSign;
          cl.pts[k].set(ax + Math.cos(la) * rOrbit, ay + 0.72 * clampedScale, az + Math.sin(la) * rOrbit);
          cl.rads[k] = 0.095 * (1 - k / cl.pts.length) * clampedScale * eSize * fade;
        }
        updateBoltGeo(cl.trailGeo, cl.pts, cl.rads, 4);
      }

      emitAcc += dt;
      if (p < 0.75 && emitAcc >= 0.08) {
        emitAcc = 0;
        particles.spawnBurst({
          x: ax + rnd(-1.1, 1.1) * clampedScale,
          y: ay + rnd(0.3, 1.3) * clampedScale,
          z: az + rnd(-1.1, 1.1) * clampedScale,
          kind: PARTICLE_KIND.ENERGY,
          count: 3,
          speedMin: 1.5,
          speedMax: 4.0,
          upBias: 1.2,
          spread: 1.2,
          radiusMin: 0.05,
          radiusMax: 0.1,
          lifeMin: 0.35,
          lifeMax: 0.75,
          palette: [0xffffff, 0xa5f3fc, 0x38bdf8],
        });
      }
      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(ax, ay + 1.2, az);
        ctx.lights[lightIndex].intensity = spread * 2.2 * clampedScale;
      }
    },
  };
}

/**
 * 3.2 `spatial_shrink_pulse` (`minimize`): Rapid concentric inward-collapsing spatial distortion rings!
 */
export function buildSpatialShrinkPulseVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, scaleBoost, geos, allocBoltGeo, updateBoltGeo } = ctx;
  const tracker = makeCasterAnchorTracker(ctx);
  const eCount = Math.max(0.25, Math.min(4.0, ctx.entityCountMult ?? 1.0));
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const clampedScale = Math.min(2.0, scaleBoost);

  const ringMat = makeMatLitEnergy(ctx, 0xc084fc, 0.9, false);
  const coreMat = makeMatLitEnergy(ctx, 0xffffff, 0.96, false);
  const ringCount = Math.max(3, Math.min(8, Math.round(4 * eCount)));
  const rings: { geo: THREE.BufferGeometry; mesh: THREE.Mesh; pts: THREE.Vector3[]; rads: number[]; delay: number; tilt: number }[] = [];
  for (let i = 0; i < ringCount; i++) {
    const geo = allocBoltGeo(21, 4);
    const mesh = new THREE.Mesh(geo, ringMat);
    group.add(mesh);
    rings.push({
      geo,
      mesh,
      pts: Array.from({ length: 21 }, () => new THREE.Vector3()),
      rads: new Array<number>(21).fill(0.05),
      delay: (i / ringCount) * 0.42,
      tilt: (i % 2 === 0 ? 1 : -1) * 0.32,
    });
  }
  const starCore = new THREE.Mesh(geos.microOrbGeo, coreMat);
  group.add(starCore);

  const lightIndex = ctx.claimLight(0xc084fc, 9 * clampedScale);
  const duration = 1.65 * ctx.styleProfile.durationScale;

  return {
    duration,
    lightIndex,
    update: (_dt, age, p) => {
      tracker.sync();
      const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
      ringMat.opacity = fade * 0.9;
      coreMat.opacity = fade * 0.96;

      const ax = tracker.anchor.x;
      const cy = tracker.getY() + 1.05 * clampedScale;
      const az = tracker.anchor.z;

      for (const r of rings) {
        const lp = (p - r.delay) / 0.56;
        if (lp < 0 || lp > 1 || fade <= 0.02) {
          r.mesh.visible = false;
          continue;
        }
        r.mesh.visible = true;
        // Shrinks rapidly from wide 2.6m -> tight 0.18m pinpoint!
        const rad = (2.6 - easeOutCubic(lp) * 2.42) * clampedScale * eSize;
        for (let k = 0; k < r.pts.length; k++) {
          const theta = (k / (r.pts.length - 1)) * Math.PI * 2 + age * 4.5;
          r.pts[k].set(ax + Math.cos(theta) * rad, cy + Math.sin(theta) * rad * r.tilt, az + Math.sin(theta) * rad);
          r.rads[k] = 0.052 * Math.sin(lp * Math.PI) * clampedScale * eSize;
        }
        updateBoltGeo(r.geo, r.pts, r.rads, 4);
      }

      const glint = Math.sin(p * Math.PI) * (0.45 + 0.55 * Math.abs(Math.sin(age * 16)));
      starCore.position.set(ax, cy, az);
      starCore.scale.setScalar(0.55 * glint * clampedScale * eSize);

      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(ax, cy, az);
        ctx.lights[lightIndex].intensity = glint * 2.8 * clampedScale;
      }
    },
  };
}

/**
 * 3.3 `decoy_substitute_pop` (`substitute`, `shed_tail`): Ninja smoke poof + sculpted 3D emerald Substitute plush decoy!
 */
export function buildDecoySubstitutePopVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, from, dirX, dirZ, yaw, scaleBoost, geos } = ctx;
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const clampedScale = Math.min(2.0, scaleBoost);

  const plushMat = makeMatGlossy(ctx, 0x51cf66, 0x2b8a3e, 0.22, 52, 0xd8f5a2, 0.98);
  const bellyMat = makeMatGlossy(ctx, 0xfef3c7, 0xd97706, 0.14, 48, 0xffffff, 0.98);
  const eyeMat = makeMatGlossy(ctx, 0x111827, 0x0f172a, 0.12, 175, 0xffffff, 0.98);
  const smokeMat = ctx.makeLambertMat(0xf8fafc, 0xcbd5e1, 0.18, 0.85);
  smokeMat.depthWrite = false;

  // Sculpted 3D Pokémon Substitute plush doll decoy standing proudly in front of caster!
  const doll = new THREE.Group();
  const body = new THREE.Mesh(geos.microOrbGeo, plushMat);
  body.position.set(0, 0.48, 0);
  body.scale.set(1.58, 1.72, 1.38);
  const belly = new THREE.Mesh(geos.microOrbGeo, bellyMat);
  belly.position.set(0, 0.44, 0.23);
  belly.scale.set(1.08, 1.22, 0.74);
  const head = new THREE.Mesh(geos.microOrbGeo, plushMat);
  head.position.set(0, 1.0, 0.06);
  head.scale.set(1.28, 1.18, 1.2);
  const snout = new THREE.Mesh(geos.microOrbGeo, plushMat);
  snout.position.set(0, 0.92, 0.32);
  snout.scale.set(0.68, 0.48, 0.62);
  const earL = new THREE.Mesh(geos.spikeGeo, plushMat);
  earL.position.set(-0.25, 1.36, 0.02);
  earL.rotation.set(0, 0, 0.34);
  earL.scale.set(0.24, 0.52, 0.22);
  const earR = new THREE.Mesh(geos.spikeGeo, plushMat);
  earR.position.set(0.25, 1.36, 0.02);
  earR.rotation.set(0, 0, -0.34);
  earR.scale.set(0.24, 0.52, 0.22);
  const eyeL = new THREE.Mesh(geos.microOrbGeo, eyeMat);
  eyeL.position.set(-0.15, 1.04, 0.35);
  eyeL.scale.setScalar(0.2);
  const eyeR = new THREE.Mesh(geos.microOrbGeo, eyeMat);
  eyeR.position.set(0.15, 1.04, 0.35);
  eyeR.scale.setScalar(0.2);
  // Stubby plush arms & chunky plush feet + iconic dorsal cream ridge spikes!
  const armL = new THREE.Mesh(geos.microOrbGeo, plushMat);
  armL.position.set(-0.46, 0.62, 0.14);
  armL.rotation.set(0.3, 0, 0.52);
  armL.scale.set(0.46, 0.72, 0.44);
  const armR = new THREE.Mesh(geos.microOrbGeo, plushMat);
  armR.position.set(0.46, 0.62, 0.14);
  armR.rotation.set(0.3, 0, -0.52);
  armR.scale.set(0.46, 0.72, 0.44);
  const footL = new THREE.Mesh(geos.microOrbGeo, plushMat);
  footL.position.set(-0.26, 0.14, 0.18);
  footL.scale.set(0.52, 0.4, 0.68);
  const footR = new THREE.Mesh(geos.microOrbGeo, plushMat);
  footR.position.set(0.26, 0.14, 0.18);
  footR.scale.set(0.52, 0.4, 0.68);
  const tail = new THREE.Mesh(geos.spikeGeo, plushMat);
  tail.position.set(0, 0.34, -0.45);
  tail.rotation.set(-1.1, 0, 0);
  tail.scale.set(0.3, 0.68, 0.3);
  doll.add(body, belly, head, snout, earL, earR, eyeL, eyeR, armL, armR, footL, footR, tail);
  for (let i = 0; i < 3; i++) {
    const crest = new THREE.Mesh(geos.spikeGeo, bellyMat);
    crest.position.set(0, 0.88 - i * 0.22, -0.34 - i * 0.04);
    crest.rotation.x = -1.25;
    crest.scale.set(0.14, 0.28, 0.14);
    doll.add(crest);
  }
  group.add(doll);

  // Ninja puff smoke ring expanding right on pop-in
  const puffs: { mesh: THREE.Mesh; ang: number; rad: number; yOff: number; sc: number }[] = [];
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(geos.billowGeo, smokeMat);
    group.add(m);
    puffs.push({
      mesh: m,
      ang: (i / 10) * Math.PI * 2,
      rad: rnd(0.55, 1.45) * clampedScale,
      yOff: rnd(0.25, 1.25) * clampedScale,
      sc: rnd(0.45, 0.85) * clampedScale * eSize,
    });
  }

  const dx = from.x + dirX * 1.45 * clampedScale;
  const dz = from.z + dirZ * 1.45 * clampedScale;
  const dy = ctx.sampleGroundY(dx, dz);
  const lightIndex = ctx.claimLight(0x8ce99a, 9 * clampedScale);
  let popped = false;
  const duration = 2.4 * ctx.styleProfile.durationScale;

  return {
    duration,
    lightIndex,
    update: (_dt, age, p) => {
      const fade = p > 0.82 ? Math.max(0, 1 - (p - 0.82) / 0.18) : 1;
      (plushMat as THREE.MeshLambertMaterial).opacity = fade * 0.98;
      (bellyMat as THREE.MeshLambertMaterial).opacity = fade * 0.98;
      (eyeMat as THREE.MeshLambertMaterial).opacity = fade * 0.98;

      if (!popped && p > 0.04) {
        popped = true;
        particles.spawnBurst({
          x: dx,
          y: dy + 0.65,
          z: dz,
          kind: PARTICLE_KIND.STEAM,
          count: 14,
          speedMin: 1.5,
          speedMax: 4.2,
          upBias: 1.8,
          spread: 1.2,
          radiusMin: 0.14,
          radiusMax: 0.28,
          lifeMin: 0.45,
          lifeMax: 0.95,
          palette: [0xffffff, 0xf1f5f9, 0xd8f5a2],
        });
      }

      // Elastic squash-and-stretch pop-in + joyful idle bounce
      const popT = Math.min(1, p / 0.22);
      const bounceY = p < 0.35 ? Math.abs(Math.sin((p / 0.35) * Math.PI * 1.5)) * 0.55 * clampedScale : Math.abs(Math.sin(age * 4.5)) * 0.08 * clampedScale;
      const stretchY = p < 0.22 ? 0.45 + 0.72 * Math.sin(popT * Math.PI * 0.8) : 1 + Math.sin(age * 9) * 0.04;
      const squashXZ = 1 / Math.sqrt(Math.max(0.5, stretchY));

      doll.position.set(dx, dy + bounceY, dz);
      doll.rotation.set(0, yaw + 0.48, 0);
      doll.scale.set(clampedScale * eSize * squashXZ * fade, clampedScale * eSize * stretchY * fade, clampedScale * eSize * squashXZ * fade);

      const smokeEnv = p < 0.38 ? Math.sin((p / 0.38) * Math.PI) : 0;
      smokeMat.opacity = smokeEnv * 0.82;
      for (const pf of puffs) {
        pf.mesh.visible = smokeEnv > 0.02;
        if (!pf.mesh.visible) continue;
        const rr = pf.rad * (0.35 + (p / 0.38) * 1.15);
        pf.mesh.position.set(dx + Math.cos(pf.ang) * rr, dy + pf.yOff + (p / 0.38) * 0.55, dz + Math.sin(pf.ang) * rr);
        pf.mesh.scale.setScalar(pf.sc * smokeEnv);
      }
      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(dx, dy + 1.1, dz);
        ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 2.0 * clampedScale;
      }
    },
  };
}

/**
 * 3.4 `armor_shell_fortify`: Distinct tactile body-armor VFX (Chrome steel plates / Liquid mercury Acid Armor / Fluffy Cotton / Bee Swarm / Zen Halo)
 */
export function buildArmorShellFortifyVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, scaleBoost, skillId, geos, allocBoltGeo, updateBoltGeo } = ctx;
  const tracker = makeCasterAnchorTracker(ctx);
  const idLow = skillId.toLowerCase();
  const isCotton = idLow === 'cotton_guard';
  const isBees = idLow === 'defend_order';
  const isAcid = idLow === 'acid_armor';
  const isShell = idLow === 'withdraw' || idLow === 'defense_curl';
  const isChrome = idLow === 'iron_defense' || idLow === 'harden' || idLow === 'shelter';

  const eCount = Math.max(0.25, Math.min(4.0, ctx.entityCountMult ?? 1.0));
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const clampedScale = Math.min(2.0, scaleBoost);

  const mainHex = isCotton
    ? 0xf8fafc
    : isBees
      ? 0xfacc15
      : isAcid
        ? 0xc084fc
        : isShell
          ? 0x38bdf8
          : isChrome
            ? 0xe2e8f0
            : 0xffd43b;
  const emHex = isCotton
    ? 0xcbd5e1
    : isBees
      ? 0xb45309
      : isAcid
        ? 0x7e22ce
        : isShell
          ? 0x0284c7
          : isChrome
            ? 0x64748b
            : 0xf97316;
  const bodyMat = makeMatGlossy(ctx, mainHex, emHex, isChrome ? 0.35 : 0.42, isChrome || isAcid ? 145 : 70, 0xffffff, isCotton ? 0.9 : 0.92);

  const count = Math.max(6, Math.min(24, Math.round((isBees ? 16 : isCotton ? 14 : 8) * eCount)));
  const pieceGeo = isCotton ? geos.billowGeo : isChrome ? (geos.hexShieldGeo ?? geos.beveledCubeGeo ?? geos.rockSlabGeo) : geos.microOrbGeo;
  const pieces: { mesh: THREE.Mesh; ang: number; rad: number; yOff: number; sc: number; phase: number }[] = [];
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(pieceGeo, bodyMat);
    group.add(m);
    pieces.push({
      mesh: m,
      ang: (i / count) * Math.PI * 2,
      rad: (isCotton ? rnd(0.85, 1.35) : isBees ? rnd(1.05, 1.85) : 1.18) * clampedScale,
      yOff: (0.45 + (i % 3) * 0.42) * clampedScale,
      sc: (isCotton ? rnd(0.45, 0.72) : isBees ? rnd(0.18, 0.28) : isChrome ? 0.36 : 0.38) * clampedScale * eSize,
      phase: rnd(0, Math.PI * 2),
    });
  }

  // Gleaming metallic/liquid/shell armor band rings sweeping up caster
  const ringGeo = allocBoltGeo(21, 5);
  const ringMesh = new THREE.Mesh(ringGeo, makeMatLitEnergy(ctx, isBees ? 0xfde047 : mainHex, 0.88, false));
  const ringPts = Array.from({ length: 21 }, () => new THREE.Vector3());
  const ringRads = new Array<number>(21).fill(0.06);
  group.add(ringMesh);

  const lightIndex = ctx.claimLight(mainHex, 10 * clampedScale);
  let emitAcc = 0;
  const duration = 2.0 * ctx.styleProfile.durationScale;

  return {
    duration,
    lightIndex,
    update: (dt, age, p) => {
      tracker.sync();
      const build = easeOutCubic(Math.min(1, p / 0.26));
      const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
      (bodyMat as THREE.MeshLambertMaterial).opacity = fade * (isCotton ? 0.9 : 0.92);

      const ax = tracker.anchor.x;
      const ay = tracker.getY();
      const az = tracker.anchor.z;

      for (const pc of pieces) {
        const speed = isBees ? 5.6 : isChrome ? 2.4 : isAcid ? 1.8 : 1.3;
        const a = pc.ang + age * speed * ctx.castSpinSign;
        const rr = pc.rad * (isChrome ? 1.3 - 0.32 * build : 0.85 + 0.15 * Math.sin(age * 4 + pc.phase));
        const yy = ay + pc.yOff + (isAcid ? ((age * 1.1 + pc.phase) % 1.1) * 0.95 : Math.sin(age * 4 + pc.phase) * 0.18) * clampedScale;
        pc.mesh.position.set(ax + Math.cos(a) * rr, yy, az + Math.sin(a) * rr);
        pc.mesh.rotation.set(isChrome ? 0.2 : age * 1.4, -a, isChrome ? 0 : age);
        if (isChrome) {
          pc.mesh.scale.set(pc.sc * 1.15 * fade, pc.sc * 1.45 * fade, pc.sc * 0.28 * fade);
        } else if (isBees) {
          pc.mesh.scale.set(pc.sc * 1.35 * fade, pc.sc * 0.8 * fade, pc.sc * 0.9 * fade);
        } else {
          pc.mesh.scale.setScalar(pc.sc * build * fade);
        }
      }

      const sweepY = ay + 0.15 + ((p * 2.1) % 1.0) * 1.85 * clampedScale;
      const ringR = 1.25 * clampedScale * eSize;
      for (let k = 0; k < 21; k++) {
        const theta = (k / 20) * Math.PI * 2 + age * 3.0;
        ringPts[k].set(ax + Math.cos(theta) * ringR, sweepY + (isAcid ? Math.sin(theta * 5 + age * 9) * 0.14 : 0), az + Math.sin(theta) * ringR);
        ringRads[k] = 0.055 * clampedScale * eSize * fade;
      }
      updateBoltGeo(ringGeo, ringPts, ringRads, 5);

      emitAcc += dt;
      if (p < 0.78 && emitAcc >= 0.085) {
        emitAcc = 0;
        particles.spawnBurst({
          x: ax + rnd(-0.9, 0.9) * clampedScale,
          y: ay + rnd(0.4, 1.5) * clampedScale,
          z: az + rnd(-0.9, 0.9) * clampedScale,
          kind: isCotton ? PARTICLE_KIND.STEAM : isAcid ? PARTICLE_KIND.POISON : PARTICLE_KIND.ELECTRIC,
          count: 3,
          speedMin: 0.8,
          speedMax: 2.6,
          upBias: 1.8,
          spread: 0.9,
          radiusMin: 0.05,
          radiusMax: 0.11,
          lifeMin: 0.45,
          lifeMax: 0.95,
          palette: [0xffffff, mainHex, emHex],
        });
      }
      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(ax, ay + 1.3, az);
        ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 2.5 * clampedScale;
      }
    },
  };
}

// ============================================================================
// BATCH 3B: 8 DISTINCT BUFF / DANCE / GEAR / MEDITATION / WARP / HOLO FAMILIES
// ============================================================================

/**
 * 3.5 `wind_speed_surge` (`tailwind`, `agility`, `rock_polish`, `autotomize`, `shift_gear`, `gear_up`, `tidy_up`, `court_change`)
 */
export function buildWindSpeedSurgeVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, scaleBoost, skillId, geos, allocBoltGeo, updateBoltGeo } = ctx;
  const tracker = makeCasterAnchorTracker(ctx);
  const idLow = skillId.toLowerCase();
  const isGear = idLow === 'shift_gear' || idLow === 'gear_up';
  const isPolish = idLow === 'rock_polish';

  const eCount = Math.max(0.25, Math.min(4.0, ctx.entityCountMult ?? 1.0));
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const clampedScale = Math.min(2.05, scaleBoost);

  const lightIndex = ctx.claimLight(isGear ? 0x94a3b8 : isPolish ? 0xfef08a : 0x67e8f9, 10 * clampedScale);
  let emitAcc = 0;

  // VARIANT A: `shift_gear` / `gear_up` — 3 interlocking rotating chrome 3D metallic cogwheels!
  if (isGear) {
    const steelMat = makeMatGlossy(ctx, 0xe2e8f0, 0x38bdf8, 0.25, 150, 0xffffff, 0.96);
    const hubMat = makeMatGlossy(ctx, 0xfbbf24, 0xd97706, 0.35, 130, 0xffffff, 0.96);
    const buildGear = (_teeth: number, rad: number) => {
      const g = new THREE.Group();
      const wheel = new THREE.Mesh(geos.beveledCogwheelGeo ?? geos.unitCylGeo, steelMat);
      wheel.scale.setScalar(rad * 1.15);
      const hub = new THREE.Mesh(geos.unitCylGeo, hubMat);
      hub.scale.set(rad * 0.34, rad * 0.32, rad * 0.34);
      g.add(wheel, hub);
      return g;
    };
    const gearA = buildGear(8, 0.85 * clampedScale * eSize);
    const gearB = buildGear(8, 0.62 * clampedScale * eSize);
    const gearC = buildGear(6, 0.48 * clampedScale * eSize);
    group.add(gearA, gearB, gearC);

    const duration = 2.05 * ctx.styleProfile.durationScale;
    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        tracker.sync();
        const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
        const rise = easeOutCubic(Math.min(1, p / 0.22));
        (steelMat as THREE.MeshLambertMaterial).opacity = fade * 0.96;
        (hubMat as THREE.MeshLambertMaterial).opacity = fade * 0.96;

        const ax = tracker.anchor.x;
        const ay = tracker.getY();
        const az = tracker.anchor.z;
        const spin = age * (3.5 + p * 7.5); // gears literally accelerate as you shift up!

        gearA.position.set(ax, ay + 1.25 * clampedScale, az);
        gearA.rotation.set(0.32, spin, 0.18);
        gearA.scale.setScalar(rise * fade);

        gearB.position.set(ax + 1.05 * clampedScale * eSize, ay + 1.75 * clampedScale, az + 0.35 * clampedScale);
        gearB.rotation.set(0.32, -spin * 1.35 + 0.35, 0.18);
        gearB.scale.setScalar(rise * fade);

        gearC.position.set(ax - 0.95 * clampedScale * eSize, ay + 0.88 * clampedScale, az - 0.35 * clampedScale);
        gearC.rotation.set(-0.28, -spin * 1.75, -0.2);
        gearC.scale.setScalar(rise * fade);

        emitAcc += dt;
        if (p < 0.78 && emitAcc >= 0.08) {
          emitAcc = 0;
          particles.spawnBurst({
            x: ax + rnd(-0.9, 0.9) * clampedScale,
            y: ay + rnd(0.7, 1.8) * clampedScale,
            z: az + rnd(-0.9, 0.9) * clampedScale,
            kind: PARTICLE_KIND.ELECTRIC,
            count: 4,
            speedMin: 1.8,
            speedMax: 4.5,
            upBias: 1.8,
            spread: 1.1,
            radiusMin: 0.05,
            radiusMax: 0.1,
            lifeMin: 0.35,
            lifeMax: 0.75,
            palette: [0xffffff, 0xfbbf24, 0x38bdf8],
          });
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(ax, ay + 1.4, az);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 2.6 * clampedScale;
        }
      },
    };
  }

  // VARIANT B: Sweeping aerodynamic slipstream wind ribbons (`tailwind`, `agility`, `rock_polish`, `autotomize`, `tidy_up`)
  const windMat = makeMatLitEnergy(ctx, isPolish ? 0xfff3bf : 0xa5f3fc, 0.88, false);
  const streakCount = Math.max(4, Math.min(12, Math.round(7 * eCount)));
  const streaks: { geo: THREE.BufferGeometry; mesh: THREE.Mesh; pts: THREE.Vector3[]; rads: number[]; phase: number; rBase: number; hOff: number }[] = [];
  for (let i = 0; i < streakCount; i++) {
    const geo = allocBoltGeo(14, 4);
    const mesh = new THREE.Mesh(geo, windMat);
    group.add(mesh);
    streaks.push({
      geo,
      mesh,
      pts: Array.from({ length: 14 }, () => new THREE.Vector3()),
      rads: new Array<number>(14).fill(0.05),
      phase: (i / streakCount) * Math.PI * 2,
      rBase: (0.85 + (i % 3) * 0.38) * clampedScale,
      hOff: (0.25 + (i / streakCount) * 1.45) * clampedScale,
    });
  }

  const duration = 1.85 * ctx.styleProfile.durationScale;
  return {
    duration,
    lightIndex,
    update: (dt, age, p) => {
      tracker.sync();
      const fade = p > 0.76 ? Math.max(0, 1 - (p - 0.76) / 0.24) : 1;
      windMat.opacity = fade * 0.86;
      const ax = tracker.anchor.x;
      const ay = tracker.getY();
      const az = tracker.anchor.z;

      for (const st of streaks) {
        for (let k = 0; k < 14; k++) {
          const u = k / 13;
          const ang = st.phase + age * 8.5 * ctx.castSpinSign - u * 2.6 * ctx.castSpinSign;
          const rr = st.rBase * (0.95 + u * 0.35);
          st.pts[k].set(ax + Math.cos(ang) * rr, ay + st.hOff + u * 1.35 * clampedScale * p, az + Math.sin(ang) * rr);
          st.rads[k] = 0.056 * Math.sin(u * Math.PI) * clampedScale * eSize * fade;
        }
        updateBoltGeo(st.geo, st.pts, st.rads, 4);
      }

      emitAcc += dt;
      if (p < 0.78 && emitAcc >= 0.075) {
        emitAcc = 0;
        particles.spawnBurst({
          x: ax + rnd(-0.9, 0.9) * clampedScale,
          y: ay + rnd(0.4, 1.6) * clampedScale,
          z: az + rnd(-0.9, 0.9) * clampedScale,
          kind: isPolish ? PARTICLE_KIND.ELECTRIC : PARTICLE_KIND.STEAM,
          count: 3,
          speedMin: 1.6,
          speedMax: 4.2,
          upBias: 2.5,
          spread: 1.0,
          radiusMin: 0.05,
          radiusMax: 0.11,
          lifeMin: 0.45,
          lifeMax: 0.95,
          palette: isPolish ? [0xffffff, 0xfef08a, 0xfbbf24] : [0xffffff, 0xa5f3fc, 0x38bdf8],
        });
      }
      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(ax, ay + 1.4, az);
        ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 2.4 * clampedScale;
      }
    },
  };
}

/**
 * 3.6 `elemental_dance_ritual`: Swords Dance claymores, Dragon Dance twin flame serpents, Quiver Dance butterfly dust, Feather Dance plumage, Lunar Dance moon, Extreme Evoboost 8-color convergence!
 */
export function buildElementalDanceRitualVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, scaleBoost, colBright, colMid, skillId, geos, allocBoltGeo, updateBoltGeo } = ctx;
  const tracker = makeCasterAnchorTracker(ctx);
  const idLow = skillId.toLowerCase();
  const isSwords = idLow === 'swords_dance';
  const isDragon = idLow === 'dragon_dance' || idLow === 'clangorous_soul' || idLow === 'dragon_cheer';
  const isQuiver = idLow === 'quiver_dance';
  const isFeather = idLow === 'feather_dance';
  const isLunar = idLow === 'lunar_dance';
  const isEvo = idLow === 'extreme_evoboost';

  const eCount = Math.max(0.25, Math.min(4.0, ctx.entityCountMult ?? 1.0));
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const clampedScale = Math.min(2.05, scaleBoost);

  const lightIndex = ctx.claimLight(isDragon ? 0xff6b24 : isQuiver ? 0xf472b6 : isLunar ? 0xe0f2fe : colMid, 11 * clampedScale);
  let emitAcc = 0;

  // VARIANT A: `swords_dance` — 6 gleaming forged chrome-silver 3D broadswords with sculpted winged crossguards & golden hilts orbiting!
  if (isSwords) {
    const bladeMat = makeMatGlossy(ctx, 0xf1f5f9, 0x7dd3fc, 0.38, 175, 0xffffff, 0.98);
    const hiltMat = makeMatGlossy(ctx, 0xfbbf24, 0xd97706, 0.42, 150, 0xffffff, 0.98);
    const count = Math.max(4, Math.min(12, Math.round(6 * eCount)));
    const swords: { root: THREE.Group; phase: number; hOff: number }[] = [];
    for (let i = 0; i < count; i++) {
      const root = new THREE.Group();
      const blade = new THREE.Mesh(geos.beveledBladeGeo ?? geos.spikeGeo, bladeMat);
      blade.scale.set(0.88, 1.48, 0.88);
      if (geos.crossguardHiltGeo) {
        const hilt = new THREE.Mesh(geos.crossguardHiltGeo, hiltMat);
        hilt.scale.setScalar(0.92);
        root.add(blade, hilt);
      } else {
        const guard = new THREE.Mesh(geos.unitCylGeo, hiltMat);
        guard.rotation.z = Math.PI * 0.5;
        guard.scale.set(0.06, 0.44, 0.06);
        const grip = new THREE.Mesh(geos.unitCylGeo, hiltMat);
        grip.position.set(0, -0.22, 0);
        grip.scale.set(0.055, 0.38, 0.055);
        root.add(blade, guard, grip);
      }
      group.add(root);
      swords.push({ root, phase: (i / count) * Math.PI * 2, hOff: 0.65 + (i % 2) * 0.35 });
    }
    const duration = 2.0 * ctx.styleProfile.durationScale;
    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        tracker.sync();
        const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
        const rise = easeOutCubic(Math.min(1, p / 0.22));
        (bladeMat as THREE.MeshLambertMaterial).opacity = fade * 0.98;
        (hiltMat as THREE.MeshLambertMaterial).opacity = fade * 0.98;
        const ax = tracker.anchor.x;
        const ay = tracker.getY();
        const az = tracker.anchor.z;
        for (const s of swords) {
          const ang = s.phase + age * 6.2 * ctx.castSpinSign;
          const r = (1.1 + Math.sin(p * Math.PI) * 0.55) * clampedScale;
          s.root.position.set(ax + Math.cos(ang) * r, ay + s.hOff * clampedScale + p * 0.95 * clampedScale, az + Math.sin(ang) * r);
          s.root.rotation.set(0.24, -ang, 0.28);
          s.root.scale.setScalar(clampedScale * eSize * rise * fade);
        }
        emitAcc += dt;
        if (p < 0.78 && emitAcc >= 0.08) {
          emitAcc = 0;
          particles.spawnBurst({
            x: ax + rnd(-1.1, 1.1) * clampedScale,
            y: ay + rnd(0.5, 1.8) * clampedScale,
            z: az + rnd(-1.1, 1.1) * clampedScale,
            kind: PARTICLE_KIND.ELECTRIC,
            count: 4,
            speedMin: 1.5,
            speedMax: 3.8,
            upBias: 2.2,
            spread: 1.0,
            radiusMin: 0.05,
            radiusMax: 0.1,
            lifeMin: 0.45,
            lifeMax: 0.9,
            palette: [0xffffff, 0xfbbf24, 0x7dd3fc],
          });
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(ax, ay + 1.5, az);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.0 * clampedScale;
        }
      },
    };
  }

  // VARIANT B: Twin/Multi spiraling elemental dance ribbons (Dragon serpents / 8-color Extreme Evoboost / Butterfly / Lunar / Feather / Victory)
  const EVO_COLORS = [0xff6b24, 0x38bdf8, 0xffe066, 0xf472b6, 0x6366f1, 0x51cf66, 0x67e8f9, 0xf9a8d4];
  const ribbonCount = isEvo ? 8 : isDragon ? 3 : 4;
  const ribbons: { geo: THREE.BufferGeometry; mesh: THREE.Mesh; mat: THREE.MeshPhongMaterial; pts: THREE.Vector3[]; rads: number[]; phase: number }[] = [];
  for (let i = 0; i < ribbonCount; i++) {
    const hex = isEvo
      ? EVO_COLORS[i % EVO_COLORS.length]
      : isDragon
        ? i === 0
          ? 0xff6b24
          : i === 1
            ? 0x38bdf8
            : 0xfbbf24
        : isQuiver
          ? i % 2 === 0
            ? 0xf472b6
            : 0x67e8f9
          : isLunar
            ? 0xe0f2fe
            : isFeather
              ? 0xffffff
              : i % 2 === 0
                ? colBright
                : colMid;
    const mat = makeMatLitEnergy(ctx, hex, 0.9, false);
    const geo = allocBoltGeo(18, 4);
    const mesh = new THREE.Mesh(geo, mat);
    group.add(mesh);
    ribbons.push({
      geo,
      mesh,
      mat,
      pts: Array.from({ length: 18 }, () => new THREE.Vector3()),
      rads: new Array<number>(18).fill(0.07),
      phase: (i / ribbonCount) * Math.PI * 2,
    });
  }

  // Floating dance accents: feathers (`feather_dance`), glowing crescent moon (`lunar_dance`), or butterfly wing motes (`quiver_dance`)
  const moteCount = isFeather || isQuiver ? Math.max(8, Math.min(24, Math.round(14 * eCount))) : isLunar ? 1 : 0;
  const moteMat = makeMatGlossy(ctx, isLunar ? 0xf8fafc : isFeather ? 0xffffff : 0xf9a8d4, isQuiver ? 0xc084fc : 0xbae6fd, 0.55, 110, 0xffffff, 0.94);
  const motes: { mesh: THREE.Mesh; ang: number; rad: number; hOff: number; phase: number }[] = [];
  for (let i = 0; i < moteCount; i++) {
    const m = new THREE.Mesh(isLunar ? geos.crescentSlashGeo : (geos.sculptedPetalGeo ?? geos.crescentSlashGeo), moteMat);
    group.add(m);
    motes.push({
      mesh: m,
      ang: (i / Math.max(1, moteCount)) * Math.PI * 2,
      rad: isLunar ? 0 : rnd(0.75, 2.0) * clampedScale,
      hOff: isLunar ? 2.65 * clampedScale : rnd(0.4, 2.4) * clampedScale,
      phase: rnd(0, Math.PI * 2),
    });
  }

  const duration = 2.15 * ctx.styleProfile.durationScale;
  return {
    duration,
    lightIndex,
    update: (dt, age, p) => {
      tracker.sync();
      const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
      const ax = tracker.anchor.x;
      const ay = tracker.getY();
      const az = tracker.anchor.z;

      for (let i = 0; i < ribbons.length; i++) {
        const rb = ribbons[i];
        rb.mat.opacity = fade * 0.88;
        for (let k = 0; k < 18; k++) {
          const u = k / 17;
          if (isEvo) {
            // 8 rainbow streams converging from outer ring into caster!
            const rr = (3.4 * (1 - u * 0.85)) * clampedScale;
            const ang = rb.phase + u * 2.2 + age * 2.4 * ctx.castSpinSign;
            rb.pts[k].set(ax + Math.cos(ang) * rr, ay + 0.35 + Math.sin(u * Math.PI) * 1.95 * clampedScale, az + Math.sin(ang) * rr);
            rb.rads[k] = 0.08 * Math.sin(u * Math.PI) * clampedScale * eSize * fade;
          } else {
            const ang = rb.phase + u * Math.PI * 3.4 * ctx.castSpinSign + age * (isDragon ? 6.2 : 4.2) * ctx.castSpinSign;
            const rr = (1.55 - u * 0.55) * clampedScale;
            rb.pts[k].set(ax + Math.cos(ang) * rr, ay + 0.15 + u * (isDragon ? 3.25 : 2.6) * clampedScale, az + Math.sin(ang) * rr);
            rb.rads[k] = (isDragon ? 0.11 : 0.072) * Math.sin(u * Math.PI) * clampedScale * eSize * fade;
          }
        }
        updateBoltGeo(rb.geo, rb.pts, rb.rads, 4);
      }

      (moteMat as THREE.MeshLambertMaterial).opacity = fade * 0.94;
      for (const mt of motes) {
        if (isLunar) {
          mt.mesh.position.set(ax, ay + mt.hOff + Math.sin(age * 2.5) * 0.15, az);
          mt.mesh.rotation.set(0.15, ctx.yaw, 0.45);
          mt.mesh.scale.setScalar(1.55 * clampedScale * eSize * Math.sin(p * Math.PI));
        } else {
          const a = mt.ang + age * (isFeather ? 1.4 : 3.2) * ctx.castSpinSign;
          const yFall = isFeather ? Math.max(0.15, mt.hOff - p * 1.35 * clampedScale) : 0.4 + ((age * 0.9 + mt.phase) % 1.0) * 2.2 * clampedScale;
          mt.mesh.position.set(ax + Math.cos(a) * mt.rad, ay + yFall, az + Math.sin(a) * mt.rad);
          mt.mesh.rotation.set(Math.sin(age * 5 + mt.phase) * 0.6, a, Math.cos(age * 4 + mt.phase) * 0.5);
          mt.mesh.scale.set(0.35 * clampedScale * eSize * fade, 0.22 * clampedScale * eSize * fade, 0.16 * clampedScale * eSize * fade);
        }
      }

      emitAcc += dt;
      if (p < 0.78 && emitAcc >= 0.075) {
        emitAcc = 0;
        particles.spawnBurst({
          x: ax + rnd(-1.1, 1.1) * clampedScale,
          y: ay + rnd(0.4, 1.8) * clampedScale,
          z: az + rnd(-1.1, 1.1) * clampedScale,
          kind: isDragon ? PARTICLE_KIND.FIRE : isQuiver ? PARTICLE_KIND.PSYCHIC : PARTICLE_KIND.ENERGY,
          count: 4,
          speedMin: 1.2,
          speedMax: 3.4,
          upBias: 2.8,
          spread: 1.1,
          radiusMin: 0.06,
          radiusMax: 0.13,
          lifeMin: 0.55,
          lifeMax: 1.15,
          palette: isDragon ? [0xfff3bf, 0xff6b24, 0x38bdf8] : isQuiver ? [0xffffff, 0xf472b6, 0x67e8f9, 0xfde047] : [0xffffff, colBright, colMid],
        });
      }
      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(ax, ay + 1.6, az);
        ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.1 * clampedScale;
      }
    },
  };
}

/**
 * 3.7 `martial_power_surge`: Shell Smash shattering shell shards, Hone Claws metallic spark cross, Belly Drum shockwaves, Coil serpent, Bulk Up fighting spirit!
 */
export function buildMartialPowerSurgeVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, yaw, scaleBoost, skillId, geos, allocBoltGeo, updateBoltGeo } = ctx;
  const tracker = makeCasterAnchorTracker(ctx);
  const idLow = skillId.toLowerCase();
  const isShellSmash = idLow === 'shell_smash';
  const isHone = idLow === 'hone_claws' || idLow === 'sharpen';
  const isDrum = idLow === 'belly_drum';
  const isCoil = idLow === 'coil';

  const eCount = Math.max(0.25, Math.min(4.0, ctx.entityCountMult ?? 1.0));
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const clampedScale = Math.min(2.05, scaleBoost);

  const mainHex = isCoil ? 0xa855f7 : isHone ? 0xf8fafc : isDrum ? 0xfbbf24 : 0xff6b24;
  const accentHex = isCoil ? 0x51cf66 : isHone ? 0x38bdf8 : 0xffd43b;
  const lightIndex = ctx.claimLight(mainHex, 11 * clampedScale);
  let emitAcc = 0;

  // Shell Smash exploding shell fragments!
  const shardMat = makeMatGlossy(ctx, 0xfef3c7, 0xd97706, 0.25, 85, 0xffffff, 0.96);
  const shards: { mesh: THREE.Mesh; vx: number; vy: number; vz: number; sc: number }[] = [];
  if (isShellSmash) {
    const cnt = Math.max(8, Math.min(20, Math.round(12 * eCount)));
    for (let i = 0; i < cnt; i++) {
      const m = new THREE.Mesh(geos.rockSlabGeo, shardMat);
      group.add(m);
      const a = (i / cnt) * Math.PI * 2 + rnd(-0.2, 0.2);
      const spd = rnd(2.2, 4.4) * clampedScale;
      shards.push({ mesh: m, vx: Math.cos(a) * spd, vy: rnd(1.8, 3.8) * clampedScale, vz: Math.sin(a) * spd, sc: rnd(0.28, 0.5) * clampedScale * eSize });
    }
  }

  // Hone Claws metallic X-glint bars
  const glintMat = makeMatLitEnergy(ctx, 0xffffff, 0.96, false);
  const honeGeo = idLow === 'sharpen' ? (geos.diamondGemGeo ?? geos.beveledBladeGeo ?? geos.crescentSlashGeo) : (geos.beveledBladeGeo ?? geos.crescentSlashGeo);
  const glintA = isHone ? new THREE.Mesh(honeGeo, glintMat) : null;
  const glintB = isHone ? new THREE.Mesh(honeGeo, glintMat) : null;
  if (glintA && glintB) group.add(glintA, glintB);

  // Expanding shock rings (Belly Drum / Bulk Up / Shell Smash) OR rising coil serpent (`coil`)
  const ringCount = isDrum ? 3 : isCoil ? 2 : 2;
  const ringMat = makeMatLitEnergy(ctx, mainHex, 0.9, false);
  const subMat = makeMatLitEnergy(ctx, accentHex, 0.88, false);
  const rings: { geo: THREE.BufferGeometry; mesh: THREE.Mesh; pts: THREE.Vector3[]; rads: number[]; idx: number }[] = [];
  for (let i = 0; i < ringCount; i++) {
    const geo = allocBoltGeo(21, 4);
    const mesh = new THREE.Mesh(geo, i % 2 === 0 ? ringMat : subMat);
    group.add(mesh);
    rings.push({ geo, mesh, pts: Array.from({ length: 21 }, () => new THREE.Vector3()), rads: new Array<number>(21).fill(0.06), idx: i });
  }

  // Rising fighting spirit flame spikes (Bulk Up / Focus Energy / Work Up / Howl / No Retreat)
  const spikeCount = !isHone && !isCoil ? Math.max(5, Math.min(14, Math.round(8 * eCount))) : 0;
  const spikes: { mesh: THREE.Mesh; ang: number; rad: number; h: number }[] = [];
  for (let i = 0; i < spikeCount; i++) {
    const m = new THREE.Mesh(geos.spikeGeo, i % 2 === 0 ? ringMat : subMat);
    group.add(m);
    spikes.push({ mesh: m, ang: (i / Math.max(1, spikeCount)) * Math.PI * 2, rad: rnd(0.75, 1.45) * clampedScale, h: rnd(1.4, 2.7) * clampedScale });
  }

  const duration = 1.9 * ctx.styleProfile.durationScale;
  return {
    duration,
    lightIndex,
    update: (dt, age, p) => {
      tracker.sync();
      const fade = p > 0.76 ? Math.max(0, 1 - (p - 0.76) / 0.24) : 1;
      ringMat.opacity = fade * 0.9;
      subMat.opacity = fade * 0.86;
      (shardMat as THREE.MeshLambertMaterial).opacity = fade * 0.96;
      const ax = tracker.anchor.x;
      const ay = tracker.getY();
      const az = tracker.anchor.z;

      for (const sh of shards) {
        const t = Math.min(1, p * 1.45);
        sh.mesh.position.set(ax + sh.vx * t, Math.max(ay + 0.08, ay + 0.75 * clampedScale + sh.vy * t - 4.8 * t * t * clampedScale), az + sh.vz * t);
        sh.mesh.rotation.set(age * 9, age * 7, age * 6);
        sh.mesh.scale.set(sh.sc * fade, sh.sc * 0.45 * fade, sh.sc * 0.8 * fade);
      }

      if (glintA && glintB) {
        const flash = Math.sin(Math.min(1, p / 0.75) * Math.PI);
        glintMat.opacity = flash;
        glintA.position.set(ax, ay + 1.25 * clampedScale, az);
        glintB.position.set(ax, ay + 1.25 * clampedScale, az);
        glintA.rotation.set(0.2, yaw, 0.75 + p * 0.6);
        glintB.rotation.set(-0.2, yaw, -0.75 - p * 0.6);
        glintA.scale.set(1.55 * clampedScale * eSize * flash, 0.35 * clampedScale * eSize * flash, 0.45 * clampedScale * eSize);
        glintB.scale.set(1.55 * clampedScale * eSize * flash, 0.35 * clampedScale * eSize * flash, 0.45 * clampedScale * eSize);
      }

      for (const rg of rings) {
        if (isCoil) {
          for (let k = 0; k < 21; k++) {
            const u = k / 20;
            const ang = rg.idx * Math.PI + u * Math.PI * 3.2 * ctx.castSpinSign + age * 4.5 * ctx.castSpinSign;
            const rr = (1.35 - u * 0.45) * clampedScale;
            rg.pts[k].set(ax + Math.cos(ang) * rr, ay + 0.12 + u * 2.4 * clampedScale, az + Math.sin(ang) * rr);
            rg.rads[k] = 0.085 * Math.sin(u * Math.PI) * clampedScale * eSize * fade;
          }
        } else {
          const beat = isDrum ? ((p * 2.4 - rg.idx * 0.28 + 1) % 1.0) : p;
          const rCur = (0.45 + easeOutCubic(beat) * (isDrum ? 2.85 : 2.1)) * clampedScale * eSize;
          const yCur = ay + (0.28 + rg.idx * 0.55) * clampedScale;
          for (let k = 0; k < 21; k++) {
            const theta = (k / 20) * Math.PI * 2 + age * 3.0;
            rg.pts[k].set(ax + Math.cos(theta) * rCur, yCur, az + Math.sin(theta) * rCur);
            rg.rads[k] = 0.068 * Math.sin(beat * Math.PI) * clampedScale * eSize * fade;
          }
        }
        updateBoltGeo(rg.geo, rg.pts, rg.rads, 4);
      }

      const env = Math.sin(p * Math.PI);
      for (const sp of spikes) {
        const a = sp.ang + age * 2.6 * ctx.castSpinSign;
        sp.mesh.position.set(ax + Math.cos(a) * sp.rad, ay + sp.h * 0.45 * env, az + Math.sin(a) * sp.rad);
        sp.mesh.rotation.set(0, a, 0);
        sp.mesh.scale.set(0.24 * clampedScale * eSize * fade, sp.h * env * eSize, 0.24 * clampedScale * eSize * fade);
      }

      emitAcc += dt;
      if (p < 0.78 && emitAcc >= 0.075) {
        emitAcc = 0;
        particles.spawnBurst({
          x: ax + rnd(-1.0, 1.0) * clampedScale,
          y: ay + 0.35,
          z: az + rnd(-1.0, 1.0) * clampedScale,
          kind: isCoil ? PARTICLE_KIND.POISON : PARTICLE_KIND.FIRE,
          count: 4,
          speedMin: 1.8,
          speedMax: 4.4,
          upBias: 3.6,
          spread: 1.0,
          radiusMin: 0.06,
          radiusMax: 0.14,
          lifeMin: 0.45,
          lifeMax: 1.0,
          palette: [0xffffff, mainHex, accentHex],
        });
      }
      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(ax, ay + 1.5, az);
        ctx.lights[lightIndex].intensity = env * 3.2 * clampedScale;
      }
    },
  };
}

/**
 * 3.8 `celestial_meditation`: Geomancy 7 rainbow crystal pillars, Tail Glow firefly starburst, Nasty Plot dark sparks, Calm Mind / Cosmic Power orbital constellation!
 */
export function buildCelestialMeditationVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, scaleBoost, skillId, geos, allocBoltGeo, updateBoltGeo } = ctx;
  const tracker = makeCasterAnchorTracker(ctx);
  const idLow = skillId.toLowerCase();
  const isGeomancy = idLow === 'geomancy';
  const isTailGlow = idLow === 'tail_glow';
  const isNasty = idLow === 'nasty_plot';

  const eCount = Math.max(0.25, Math.min(4.0, ctx.entityCountMult ?? 1.0));
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const clampedScale = Math.min(2.05, scaleBoost);

  const RAINBOW = [0xff6b6b, 0xffa94d, 0xffe066, 0x51cf66, 0x38bdf8, 0x818cf8, 0xf472b6];
  const mainHex = isTailGlow ? 0xd9f99d : isNasty ? 0xa855f7 : isGeomancy ? 0x38bdf8 : 0xe879f9;
  const lightIndex = ctx.claimLight(mainHex, 12 * clampedScale);
  let emitAcc = 0;

  // Geomancy 7 rainbow earth-energy crystal pillars erupting around caster!
  const pillars: { mesh: THREE.Mesh; mat: THREE.MeshPhongMaterial; ang: number }[] = [];
  if (isGeomancy) {
    for (let i = 0; i < 7; i++) {
      const mat = makeMatLitEnergy(ctx, RAINBOW[i], 0.9, false);
      const m = new THREE.Mesh(geos.unitCylGeo, mat);
      group.add(m);
      pillars.push({ mesh: m, mat, ang: (i / 7) * Math.PI * 2 });
    }
  }

  // Twin tilted constellation rings (Calm Mind / Meditate / Cosmic Power / Nasty Plot)
  const ringCount = isTailGlow ? 1 : 2;
  const ringMat = makeMatLitEnergy(ctx, mainHex, 0.9, false);
  const subMat = makeMatLitEnergy(ctx, isNasty ? 0xf43f5e : isTailGlow ? 0xfef08a : 0x67e8f9, 0.88, false);
  const rings: { geo: THREE.BufferGeometry; mesh: THREE.Mesh; pts: THREE.Vector3[]; rads: number[]; tiltX: number; tiltZ: number }[] = [];
  for (let i = 0; i < ringCount; i++) {
    const geo = allocBoltGeo(23, 4);
    const mesh = new THREE.Mesh(geo, i === 0 ? ringMat : subMat);
    group.add(mesh);
    rings.push({
      geo,
      mesh,
      pts: Array.from({ length: 23 }, () => new THREE.Vector3()),
      rads: new Array<number>(23).fill(0.048),
      tiltX: i === 0 ? 0.38 : -0.42,
      tiltZ: i === 0 ? 0.22 : -0.28,
    });
  }

  // Orbiting star planets / bioluminescent firefly starburst rays
  const starCount = Math.max(5, Math.min(16, Math.round((isTailGlow ? 10 : 7) * eCount)));
  const stars: { mesh: THREE.Mesh; ang: number; rad: number; yOff: number }[] = [];
  for (let i = 0; i < starCount; i++) {
    const m = new THREE.Mesh(isTailGlow || isNasty ? geos.spikeGeo : geos.microOrbGeo, i % 2 === 0 ? ringMat : subMat);
    group.add(m);
    stars.push({ mesh: m, ang: (i / starCount) * Math.PI * 2, rad: (isTailGlow ? 0.25 : 1.55) * clampedScale, yOff: (1.1 + (i % 3) * 0.35) * clampedScale });
  }

  const duration = 2.2 * ctx.styleProfile.durationScale;
  return {
    duration,
    lightIndex,
    update: (dt, age, p) => {
      tracker.sync();
      const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
      const env = Math.sin(p * Math.PI);
      ringMat.opacity = fade * 0.9;
      subMat.opacity = fade * 0.88;
      const ax = tracker.anchor.x;
      const ay = tracker.getY();
      const az = tracker.anchor.z;

      for (let i = 0; i < pillars.length; i++) {
        const pl = pillars[i];
        pl.mat.opacity = fade * 0.82;
        const a = pl.ang + age * 0.7 * ctx.castSpinSign;
        const rr = 2.25 * clampedScale;
        const h = (3.4 + Math.sin(age * 6 + i) * 0.6) * clampedScale * env;
        pl.mesh.position.set(ax + Math.cos(a) * rr, ay + h * 0.5, az + Math.sin(a) * rr);
        pl.mesh.scale.set(0.22 * clampedScale * eSize * fade, Math.max(0.05, h), 0.22 * clampedScale * eSize * fade);
      }

      for (let i = 0; i < rings.length; i++) {
        const rg = rings[i];
        const rCur = (isTailGlow ? 0.95 + env * 0.65 : 1.55 + i * 0.25) * clampedScale * eSize;
        for (let k = 0; k < 23; k++) {
          const theta = (k / 22) * Math.PI * 2 + age * (i === 0 ? 2.4 : -2.1) * ctx.castSpinSign;
          const jag = isNasty ? 1 + 0.18 * Math.sin(theta * 8 + age * 18) : 1;
          const lx = Math.cos(theta) * rCur * jag;
          const lz = Math.sin(theta) * rCur * jag;
          const ly = lx * rg.tiltZ + lz * rg.tiltX;
          rg.pts[k].set(ax + lx, ay + 1.25 * clampedScale + ly, az + lz);
          rg.rads[k] = 0.048 * clampedScale * eSize * fade;
        }
        updateBoltGeo(rg.geo, rg.pts, rg.rads, 4);
      }

      for (let i = 0; i < stars.length; i++) {
        const st = stars[i];
        const a = st.ang + age * (isTailGlow ? 1.8 : 2.8) * ctx.castSpinSign;
        if (isTailGlow) {
          const pulse = (0.7 + 0.45 * Math.sin(age * 16 + i)) * clampedScale * eSize * env;
          st.mesh.position.set(ax, ay + 1.35 * clampedScale, az);
          st.mesh.rotation.set(Math.sin(i * 1.9) * 1.4, a, Math.cos(i * 2.3) * 1.4);
          st.mesh.scale.set(0.14 * pulse, 2.35 * pulse, 0.14 * pulse);
        } else {
          st.mesh.position.set(ax + Math.cos(a) * st.rad, ay + st.yOff + Math.sin(age * 3.5 + i) * 0.25, az + Math.sin(a) * st.rad);
          st.mesh.rotation.set(age * 3, a, age * 2);
          st.mesh.scale.setScalar((isNasty ? 0.34 : 0.48) * clampedScale * eSize * fade);
        }
      }

      emitAcc += dt;
      if (p < 0.8 && emitAcc >= 0.075) {
        emitAcc = 0;
        particles.spawnBurst({
          x: ax + rnd(-1.2, 1.2) * clampedScale,
          y: ay + rnd(0.5, 1.8) * clampedScale,
          z: az + rnd(-1.2, 1.2) * clampedScale,
          kind: PARTICLE_KIND.PSYCHIC,
          count: 4,
          speedMin: 0.8,
          speedMax: 2.6,
          upBias: 2.2,
          spread: 1.1,
          radiusMin: 0.06,
          radiusMax: 0.13,
          lifeMin: 0.65,
          lifeMax: 1.3,
          palette: isGeomancy ? RAINBOW : isTailGlow ? [0xffffff, 0xfef08a, 0xa3e635] : [0xffffff, mainHex, 0x67e8f9],
        });
      }
      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(ax, ay + 1.5, az);
        ctx.lights[lightIndex].intensity = env * (isTailGlow ? 4.4 : 3.2) * clampedScale;
      }
    },
  };
}

/**
 * 3.9 `botanical_growth` (`growth`, `flower_shield`, `grassy_terrain`, `rototiller`): Sprouting 3D vines, blades & blooming flowers!
 */
export function buildBotanicalGrowthVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, scaleBoost, skillId, geos, allocBoltGeo, updateBoltGeo } = ctx;
  const tracker = makeCasterAnchorTracker(ctx);
  const idLow = skillId.toLowerCase();
  const isField = idLow === 'grassy_terrain' || idLow === 'rototiller';
  const isFlower = idLow === 'flower_shield' || idLow === 'grassy_terrain';

  const eCount = Math.max(0.25, Math.min(4.0, ctx.entityCountMult ?? 1.0));
  const eDensity = Math.max(0.3, Math.min(3.5, ctx.entityDensityMult ?? 1.0));
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const eSpread = 1 / Math.sqrt(eDensity);
  const clampedScale = Math.min(2.05, scaleBoost);

  const vineMat = makeMatGlossy(ctx, 0x40c057, 0x2b8a3e, 0.25, 75, 0xd8f5a2, 0.96);
  const petalPinkMat = makeMatGlossy(ctx, 0xff85c0, 0xf06595, 0.42, 95, 0xffffff, 0.96);
  const petalGoldMat = makeMatGlossy(ctx, 0xffe066, 0xf59f00, 0.42, 95, 0xffffff, 0.96);

  const stemCount = Math.max(6, Math.min(20, Math.round((isField ? 14 : 8) * eCount)));
  const fieldR = (isField ? 3.85 : 1.75) * clampedScale * eSpread;

  const stems: { geo: THREE.BufferGeometry; mesh: THREE.Mesh; pts: THREE.Vector3[]; rads: number[]; ox: number; oz: number; h: number; ang: number; bloom?: THREE.Mesh }[] = [];
  for (let i = 0; i < stemCount; i++) {
    const a = (i / stemCount) * Math.PI * 2 + rnd(-0.22, 0.22);
    const rr = rnd(isField ? 0.65 : 0.75, fieldR);
    const geo = allocBoltGeo(8, 4);
    const mesh = new THREE.Mesh(geo, vineMat);
    group.add(mesh);
    let bloom: THREE.Mesh | undefined;
    if (isFlower || i % 2 === 0) {
      bloom = new THREE.Mesh(geos.sculptedPetalGeo ?? geos.crescentSlashGeo, i % 2 === 0 ? petalPinkMat : petalGoldMat);
      group.add(bloom);
    }
    stems.push({
      geo,
      mesh,
      pts: Array.from({ length: 8 }, () => new THREE.Vector3()),
      rads: new Array<number>(8).fill(0.05),
      ox: Math.cos(a) * rr,
      oz: Math.sin(a) * rr,
      h: rnd(isField ? 0.95 : 1.4, isField ? 1.85 : 2.4) * clampedScale,
      ang: a,
      bloom,
    });
  }

  const lightIndex = ctx.claimLight(0x51cf66, 11 * clampedScale);
  let emitAcc = 0;
  const duration = (isField ? 2.55 : 2.05) * ctx.styleProfile.durationScale;

  return {
    duration,
    lightIndex,
    update: (dt, age, p) => {
      tracker.sync();
      const grow = easeOutCubic(Math.min(1, p / 0.28));
      const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
      (vineMat as THREE.MeshLambertMaterial).opacity = fade * 0.96;
      (petalPinkMat as THREE.MeshLambertMaterial).opacity = fade * 0.96;
      (petalGoldMat as THREE.MeshLambertMaterial).opacity = fade * 0.96;

      const ax = tracker.anchor.x;
      const ay = tracker.getY();
      const az = tracker.anchor.z;

      for (const st of stems) {
        const bx = ax + st.ox;
        const bz = az + st.oz;
        const by = ctx.sampleGroundY(bx, bz);
        for (let k = 0; k < 8; k++) {
          const u = (k / 7) * grow;
          const sway = Math.sin(age * 3.5 + st.ang + u * 2.4) * 0.24 * u * clampedScale;
          st.pts[k].set(bx + Math.cos(st.ang) * sway, by + 0.04 + u * st.h, bz + Math.sin(st.ang) * sway);
          st.rads[k] = 0.068 * (1 - u * 0.52) * clampedScale * eSize * fade;
        }
        updateBoltGeo(st.geo, st.pts, st.rads, 4);
        if (st.bloom) {
          st.bloom.position.copy(st.pts[7]);
          st.bloom.rotation.set(0.35, age * 2.2 + st.ang, Math.sin(age * 4 + st.ang) * 0.2);
          st.bloom.scale.setScalar(0.46 * clampedScale * eSize * grow * fade);
        }
      }

      emitAcc += dt;
      if (p < 0.8 && emitAcc >= 0.075) {
        emitAcc = 0;
        const a = rnd(0, Math.PI * 2);
        const rr = rnd(0.4, fieldR);
        particles.spawnBurst({
          x: ax + Math.cos(a) * rr,
          y: ay + 0.45,
          z: az + Math.sin(a) * rr,
          kind: PARTICLE_KIND.LEAF,
          count: 4,
          speedMin: 0.9,
          speedMax: 2.6,
          upBias: 2.5,
          spread: 1.2,
          radiusMin: 0.07,
          radiusMax: 0.14,
          lifeMin: 0.75,
          lifeMax: 1.5,
          palette: [0xd8f5a2, 0x51cf66, 0xff85c0, 0xffe066],
        });
      }
      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(ax, ay + 1.5, az);
        ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 2.7 * clampedScale;
      }
    },
  };
}

/**
 * 3.10 `warp_teleport` (`teleport`, `baton_pass`, `ally_switch`): Blinding cyan-white vertical warp beam + collapsing horizon rings!
 */
export function buildWarpTeleportVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, scaleBoost, geos, allocBoltGeo, updateBoltGeo } = ctx;
  const tracker = makeCasterAnchorTracker(ctx);
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const clampedScale = Math.min(2.05, scaleBoost);

  const beamMat = makeMatLitEnergy(ctx, 0xe0f7ff, 0.88, false);
  const coreMat = makeMatLitEnergy(ctx, 0xffffff, 0.96, false);
  const ringMat = makeMatLitEnergy(ctx, 0x22d3ee, 0.92, false);

  const outerBeam = new THREE.Mesh(geos.unitCylGeo, beamMat);
  const innerBeam = new THREE.Mesh(geos.unitCylGeo, coreMat);
  group.add(outerBeam, innerBeam);

  const rings: { geo: THREE.BufferGeometry; mesh: THREE.Mesh; pts: THREE.Vector3[]; rads: number[]; idx: number }[] = [];
  for (let i = 0; i < 3; i++) {
    const geo = allocBoltGeo(21, 4);
    const mesh = new THREE.Mesh(geo, ringMat);
    group.add(mesh);
    rings.push({ geo, mesh, pts: Array.from({ length: 21 }, () => new THREE.Vector3()), rads: new Array<number>(21).fill(0.05), idx: i });
  }

  const lightIndex = ctx.claimLight(0x22d3ee, 13 * clampedScale);
  let emitAcc = 0;
  const duration = 1.55 * ctx.styleProfile.durationScale;

  return {
    duration,
    lightIndex,
    update: (dt, age, p) => {
      tracker.sync();
      const env = Math.sin(p * Math.PI);
      const pinch = p < 0.5 ? 1 - p * 1.45 : Math.max(0.08, (1 - p) * 0.6);
      beamMat.opacity = env * 0.72;
      coreMat.opacity = env * 0.96;
      ringMat.opacity = env * 0.92;

      const ax = tracker.anchor.x;
      const ay = tracker.getY();
      const az = tracker.anchor.z;
      const beamH = 11.0 * clampedScale;

      outerBeam.position.set(ax, ay + beamH * 0.5, az);
      outerBeam.scale.set(1.25 * clampedScale * eSize * pinch, beamH, 1.25 * clampedScale * eSize * pinch);
      innerBeam.position.set(ax, ay + beamH * 0.5, az);
      innerBeam.scale.set(0.42 * clampedScale * eSize * pinch, beamH, 0.42 * clampedScale * eSize * pinch);

      for (const rg of rings) {
        const yOff = (0.3 + ((p * 2.2 + rg.idx * 0.33) % 1.0) * 4.5) * clampedScale;
        const rr = (1.65 - p * 1.15) * clampedScale * eSize;
        for (let k = 0; k < 21; k++) {
          const theta = (k / 20) * Math.PI * 2 + age * 6.0;
          rg.pts[k].set(ax + Math.cos(theta) * rr, ay + yOff, az + Math.sin(theta) * rr);
          rg.rads[k] = 0.055 * clampedScale * eSize * env;
        }
        updateBoltGeo(rg.geo, rg.pts, rg.rads, 4);
      }

      emitAcc += dt;
      if (p < 0.75 && emitAcc >= 0.06) {
        emitAcc = 0;
        particles.spawnBurst({
          x: ax + rnd(-0.6, 0.6) * clampedScale,
          y: ay + rnd(0.2, 2.8) * clampedScale,
          z: az + rnd(-0.6, 0.6) * clampedScale,
          kind: PARTICLE_KIND.ENERGY,
          count: 4,
          speedMin: 1.5,
          speedMax: 4.5,
          upBias: 5.5,
          spread: 0.7,
          radiusMin: 0.05,
          radiusMax: 0.11,
          lifeMin: 0.35,
          lifeMax: 0.75,
          palette: [0xffffff, 0xa5f3fc, 0x22d3ee],
        });
      }
      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(ax, ay + 2.0, az);
        ctx.lights[lightIndex].intensity = env * 4.5 * clampedScale;
      }
    },
  };
}

/**
 * 3.11 `holo_transform` (`transform`, `conversion`, `conversion_2`, `camouflage`, `reflect_type`): Iridescent holographic scan ring sweeping head-to-toe!
 */
export function buildHoloTransformVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, scaleBoost, geos, allocBoltGeo, updateBoltGeo } = ctx;
  const tracker = makeCasterAnchorTracker(ctx);
  const eCount = Math.max(0.25, Math.min(4.0, ctx.entityCountMult ?? 1.0));
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const clampedScale = Math.min(2.0, scaleBoost);

  const cyanMat = makeMatLitEnergy(ctx, 0x22d3ee, 0.94, false);
  const pinkMat = makeMatLitEnergy(ctx, 0xf472b6, 0.9, false);
  const scanGeo = allocBoltGeo(25, 4);
  const scanMesh = new THREE.Mesh(scanGeo, cyanMat);
  const scanPts = Array.from({ length: 25 }, () => new THREE.Vector3());
  const scanRads = new Array<number>(25).fill(0.06);
  group.add(scanMesh);

  const cubeCount = Math.max(8, Math.min(24, Math.round(14 * eCount)));
  const cubes: { mesh: THREE.Mesh; ang: number; rad: number; yOff: number; phase: number }[] = [];
  for (let i = 0; i < cubeCount; i++) {
    const m = new THREE.Mesh(geos.beveledCubeGeo ?? geos.diamondGemGeo ?? geos.rockSlabGeo, i % 2 === 0 ? cyanMat : pinkMat);
    group.add(m);
    cubes.push({ mesh: m, ang: (i / cubeCount) * Math.PI * 2, rad: rnd(0.8, 1.45) * clampedScale, yOff: rnd(0.2, 2.0) * clampedScale, phase: rnd(0, Math.PI * 2) });
  }

  const lightIndex = ctx.claimLight(0x22d3ee, 10 * clampedScale);
  let emitAcc = 0;
  const duration = 1.85 * ctx.styleProfile.durationScale;

  return {
    duration,
    lightIndex,
    update: (dt, age, p) => {
      tracker.sync();
      const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
      cyanMat.opacity = fade * 0.94;
      pinkMat.opacity = fade * 0.9;
      const ax = tracker.anchor.x;
      const ay = tracker.getY();
      const az = tracker.anchor.z;

      // Holographic scan ring sweeps smoothly up -> down -> up!
      const scanY = ay + 0.15 + (0.5 - 0.5 * Math.cos(p * Math.PI * 2.5)) * 2.15 * clampedScale;
      const rScan = 1.28 * clampedScale * eSize;
      for (let k = 0; k < 25; k++) {
        const theta = (k / 24) * Math.PI * 2 + age * 4.0;
        scanPts[k].set(ax + Math.cos(theta) * rScan, scanY, az + Math.sin(theta) * rScan);
        scanRads[k] = 0.062 * clampedScale * eSize * fade;
      }
      updateBoltGeo(scanGeo, scanPts, scanRads, 4);

      for (const cb of cubes) {
        const a = cb.ang + age * 2.4 * ctx.castSpinSign;
        const nearScan = Math.max(0.2, 1 - Math.abs(ay + cb.yOff - scanY) * 1.1);
        cb.mesh.position.set(ax + Math.cos(a) * cb.rad, ay + cb.yOff, az + Math.sin(a) * cb.rad);
        cb.mesh.rotation.set(age * 4, a, age * 3);
        cb.mesh.scale.setScalar(0.22 * nearScan * clampedScale * eSize * fade);
      }

      emitAcc += dt;
      if (p < 0.78 && emitAcc >= 0.08) {
        emitAcc = 0;
        particles.spawnBurst({
          x: ax + rnd(-0.9, 0.9) * clampedScale,
          y: scanY,
          z: az + rnd(-0.9, 0.9) * clampedScale,
          kind: PARTICLE_KIND.ENERGY,
          count: 4,
          speedMin: 1.0,
          speedMax: 3.0,
          upBias: 1.6,
          spread: 1.0,
          radiusMin: 0.05,
          radiusMax: 0.1,
          lifeMin: 0.4,
          lifeMax: 0.85,
          palette: [0xffffff, 0x22d3ee, 0xf472b6, 0xa855f7],
        });
      }
      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(ax, scanY, az);
        ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 2.8 * clampedScale;
      }
    },
  };
}

/**
 * 3.12 `playful_celebrate`: Splash water drops, Happy Hour gold coins, Celebrate confetti, Metronome swinging pendulum!
 */
export function buildPlayfulCelebrateVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, yaw, scaleBoost, skillId, geos, allocBoltGeo, updateBoltGeo } = ctx;
  const tracker = makeCasterAnchorTracker(ctx);
  const idLow = skillId.toLowerCase();
  const isSplash = idLow === 'splash';
  const isCoins = idLow === 'happy_hour';
  const isMetronome = idLow === 'metronome';

  const eCount = Math.max(0.25, Math.min(4.0, ctx.entityCountMult ?? 1.0));
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const clampedScale = Math.min(2.0, scaleBoost);

  const CONFETTI = [0xff6b6b, 0xffd43b, 0x51cf66, 0x38bdf8, 0xf472b6];
  const dropMat = makeMatGlossy(ctx, isSplash ? 0x38bdf8 : isCoins ? 0xfbbf24 : 0xffd43b, isSplash ? 0x0284c7 : 0xd97706, 0.45, 130, 0xffffff, 0.95);

  const count = Math.max(8, Math.min(24, Math.round(14 * eCount)));
  const pieces: { mesh: THREE.Mesh; mat: THREE.Material; ang: number; spd: number; lift: number; sc: number; delay: number }[] = [];
  for (let i = 0; i < count; i++) {
    const confHex = CONFETTI[i % CONFETTI.length];
    const mat = isSplash || isCoins ? dropMat : makeMatGlossy(ctx, confHex, confHex, 0.34, 132, 0xffffff, 0.96);
    const confGeo = i % 2 === 0 ? (geos.diamondGemGeo ?? geos.sculptedPetalGeo ?? geos.crescentSlashGeo) : (geos.sculptedPetalGeo ?? geos.crescentSlashGeo);
    const coinGeo = geos.kobanCoinGeo ?? geos.unitCylGeo;
    const m = new THREE.Mesh(isCoins ? coinGeo : isSplash ? geos.microOrbGeo : confGeo, mat);
    m.visible = false;
    group.add(m);
    pieces.push({
      mesh: m,
      mat,
      ang: (i / count) * Math.PI * 2 + rnd(-0.25, 0.25),
      spd: rnd(1.2, 2.8) * clampedScale,
      lift: rnd(1.8, 3.6) * clampedScale,
      sc: (isCoins ? 0.3 : isSplash ? 0.34 : 0.36) * clampedScale * eSize,
      delay: (i / count) * 0.22,
    });
  }

  // Swinging golden pendulum for `metronome`!
  const pendGeo = isMetronome ? allocBoltGeo(8, 4) : null;
  const pendMesh = pendGeo ? new THREE.Mesh(pendGeo, makeMatLitEnergy(ctx, 0xfde047, 0.96, false)) : null;
  const pendPts = pendGeo ? Array.from({ length: 8 }, () => new THREE.Vector3()) : [];
  const pendRads = pendGeo ? new Array<number>(8).fill(0.06) : [];
  if (pendMesh) group.add(pendMesh);

  const lightIndex = ctx.claimLight(isSplash ? 0x38bdf8 : 0xffd43b, 9 * clampedScale);
  const duration = 1.85 * ctx.styleProfile.durationScale;

  return {
    duration,
    lightIndex,
    update: (_dt, age, p) => {
      tracker.sync();
      const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
      (dropMat as THREE.MeshLambertMaterial).opacity = fade * 0.95;
      const ax = tracker.anchor.x;
      const ay = tracker.getY();
      const az = tracker.anchor.z;

      for (const pc of pieces) {
        const lp = (p - pc.delay) / 0.76;
        if (lp < 0 || lp > 1 || fade <= 0.02) {
          pc.mesh.visible = false;
          continue;
        }
        pc.mesh.visible = true;
        const arcY = pc.lift * lp - 3.6 * lp * lp * clampedScale;
        const dist = pc.spd * lp;
        pc.mesh.position.set(ax + Math.cos(pc.ang) * dist, Math.max(ay + 0.08, ay + 0.45 * clampedScale + arcY), az + Math.sin(pc.ang) * dist);
        if (isCoins) {
          pc.mesh.rotation.set(Math.PI * 0.5, age * 9 + pc.ang, age * 4);
          if (geos.kobanCoinGeo) {
            pc.mesh.scale.setScalar(pc.sc * 1.35 * fade);
          } else {
            pc.mesh.scale.set(pc.sc * fade, pc.sc * 0.2 * fade, pc.sc * fade);
          }
        } else {
          pc.mesh.rotation.set(age * 6, pc.ang, age * 5);
          pc.mesh.scale.setScalar(pc.sc * fade);
        }
      }

      if (pendGeo && pendMesh) {
        const swing = Math.sin(age * 11.0) * 0.95;
        const len = 2.05 * clampedScale * eSize;
        for (let k = 0; k < 8; k++) {
          const u = k / 7;
          pendPts[k].set(
            ax + Math.cos(yaw) * Math.sin(swing) * len * u,
            ay + 0.65 * clampedScale + Math.cos(swing) * len * u,
            az - Math.sin(yaw) * Math.sin(swing) * len * u,
          );
          pendRads[k] = (0.045 + u * 0.065) * clampedScale * eSize * fade;
        }
        updateBoltGeo(pendGeo, pendPts, pendRads, 4);
      }

      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(ax, ay + 1.4, az);
        ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 2.2 * clampedScale;
      }
    },
  };
}

// ============================================================================
// BATCH 3C: 5 AUTHENTIC HEALING VISUAL FAMILIES (DISMANTLING `status_heal`)
// ============================================================================

/**
 * 3.13 `aqua_heal_ring` (`aqua_ring`, `life_dew`, `shore_up`, `purify`): Spinning 3D liquid water ring / healing raindrops / golden sand repair!
 */
export function buildAquaHealRingVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, scaleBoost, skillId, geos, allocBoltGeo, updateBoltGeo } = ctx;
  const tracker = makeCasterAnchorTracker(ctx);
  const idLow = skillId.toLowerCase();
  const isShoreUp = idLow === 'shore_up';
  const isLifeDew = idLow === 'life_dew';

  const eCount = Math.max(0.25, Math.min(4.0, ctx.entityCountMult ?? 1.0));
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const clampedScale = Math.min(2.05, scaleBoost);

  const mainHex = isShoreUp ? 0xe9c46a : isLifeDew ? 0x67e8f9 : 0x38bdf8;
  const subHex = isShoreUp ? 0xfef3c7 : 0x69db7c;
  const ringMat = makeMatGlossy(ctx, mainHex, isShoreUp ? 0xb45309 : 0x0284c7, 0.42, 140, 0xffffff, 0.86);
  const dropMat = makeMatGlossy(ctx, 0xe0f7ff, subHex, 0.48, 130, 0xffffff, 0.94);

  const ringCount = isLifeDew ? 1 : 2;
  const rings: { geo: THREE.BufferGeometry; mesh: THREE.Mesh; pts: THREE.Vector3[]; rads: number[]; idx: number }[] = [];
  for (let i = 0; i < ringCount; i++) {
    const geo = allocBoltGeo(25, 6);
    const mesh = new THREE.Mesh(geo, ringMat);
    group.add(mesh);
    rings.push({ geo, mesh, pts: Array.from({ length: 25 }, () => new THREE.Vector3()), rads: new Array<number>(25).fill(0.1), idx: i });
  }

  const dropCount = Math.max(8, Math.min(24, Math.round((isLifeDew ? 16 : 10) * eCount)));
  const drops: { mesh: THREE.Mesh; ang: number; rad: number; phase: number; sc: number }[] = [];
  for (let i = 0; i < dropCount; i++) {
    const m = new THREE.Mesh(geos.microOrbGeo, dropMat);
    group.add(m);
    drops.push({ mesh: m, ang: (i / dropCount) * Math.PI * 2, rad: rnd(0.55, 1.85) * clampedScale, phase: rnd(0, Math.PI * 2), sc: rnd(0.22, 0.38) * clampedScale * eSize });
  }

  const lightIndex = ctx.claimLight(mainHex, 11 * clampedScale);
  let emitAcc = 0;
  const duration = 2.15 * ctx.styleProfile.durationScale;

  return {
    duration,
    lightIndex,
    update: (dt, age, p) => {
      tracker.sync();
      const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
      const build = easeOutCubic(Math.min(1, p / 0.22));
      (ringMat as THREE.MeshLambertMaterial).opacity = fade * 0.86;
      (dropMat as THREE.MeshLambertMaterial).opacity = fade * 0.94;
      const ax = tracker.anchor.x;
      const ay = tracker.getY();
      const az = tracker.anchor.z;

      for (const rg of rings) {
        const rCur = (1.35 + rg.idx * 0.32) * clampedScale * eSize * build;
        const yCenter = ay + (0.75 + rg.idx * 0.55) * clampedScale;
        for (let k = 0; k < 25; k++) {
          const theta = (k / 24) * Math.PI * 2 + age * (rg.idx === 0 ? 3.2 : -2.6) * ctx.castSpinSign;
          const ripple = Math.sin(theta * 4 + age * 8) * 0.14 * clampedScale;
          rg.pts[k].set(ax + Math.cos(theta) * rCur, yCenter + ripple, az + Math.sin(theta) * rCur);
          rg.rads[k] = (0.11 + 0.03 * Math.sin(theta * 3 + age * 6)) * clampedScale * eSize * fade;
        }
        updateBoltGeo(rg.geo, rg.pts, rg.rads, 6);
      }

      for (const d of drops) {
        const a = d.ang + age * (isLifeDew ? 0.8 : 2.8) * ctx.castSpinSign;
        const cycle = (age * 1.15 + d.phase) % 1.0;
        const dy = isLifeDew ? (1 - cycle) * 3.2 * clampedScale : 0.3 + cycle * 2.1 * clampedScale;
        d.mesh.position.set(ax + Math.cos(a) * d.rad, ay + dy, az + Math.sin(a) * d.rad);
        d.mesh.scale.set(d.sc * fade, d.sc * 1.45 * fade, d.sc * fade);
      }

      emitAcc += dt;
      if (p < 0.8 && emitAcc >= 0.08) {
        emitAcc = 0;
        particles.spawnBurst({
          x: ax + rnd(-1.1, 1.1) * clampedScale,
          y: ay + (isLifeDew ? 2.4 : 0.65) * clampedScale,
          z: az + rnd(-1.1, 1.1) * clampedScale,
          kind: isShoreUp ? PARTICLE_KIND.EARTH : PARTICLE_KIND.WATER,
          count: 4,
          speedMin: 0.9,
          speedMax: 2.5,
          upBias: isLifeDew ? -1.4 : 2.0,
          spread: 1.1,
          radiusMin: 0.06,
          radiusMax: 0.12,
          lifeMin: 0.6,
          lifeMax: 1.2,
          palette: isShoreUp ? [0xfef3c7, 0xe9c46a, 0xd4a373] : [0xffffff, 0x67e8f9, 0x69db7c, 0x38bdf8],
        });
      }
      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(ax, ay + 1.4, az);
        ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 2.7 * clampedScale;
      }
    },
  };
}

/**
 * 3.14 `celestial_heal_beam` (`jungle_healing`, `floral_healing`, `synthesis`, `morning_sun`, `moonlight`, `lunar_blessing`):
 *      - `jungle_healing`: Living emerald jungle sanctuary! 4 articulated 3D spiraling emerald vines coiling upward around the caster,
 *        6 unfurling multi-petal 3D tropical blossoms (emerald/rose/gold), 2 rising healing aura rings, slanted sunlit canopy god-rays & swirling leaves!
 *      - `floral_healing`: Rotating 3D woven floral lei garland crown adorned with 8 multi-petal pastel blossoms, rising pink-emerald healing rings & fluttering petals!
 *      - `synthesis` / `morning_sun` / `moonlight` / `lunar_blessing`: 4 angled volumetric celestial light shafts + floating golden sun / silver crescent crest + rising dew rings!
 */
export function buildCelestialHealBeamVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, from, groundAtFrom, scaleBoost, skillId, geos, allocBoltGeo, updateBoltGeo } = ctx;
  const tracker = makeCasterAnchorTracker(ctx);
  const idLow = skillId.toLowerCase();
  const isJungle = idLow === 'jungle_healing';
  const isFloralLei = idLow === 'floral_healing';
  const isFloral = isJungle || isFloralLei;
  const isMoon = idLow === 'moonlight' || idLow === 'lunar_blessing';

  const eCount = Math.max(0.25, Math.min(4.0, ctx.entityCountMult ?? 1.0));
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const clampedScale = Math.min(2.05, scaleBoost);

  // Use local origin (`from`, `groundAtFrom`) for meshes inside `group` since `caster_follow` translates `group.position`!
  const ox = from.x;
  const oy = groundAtFrom;
  const oz = from.z;

  const beamHex = isJungle ? 0x69db7c : isFloralLei ? 0xffd6e7 : isMoon ? 0xbae6fd : 0xffe875;
  const accentHex = isJungle ? 0xfef08a : isFloralLei ? 0xff85c0 : isMoon ? 0x818cf8 : 0x69db7c;
  const vineHex = isJungle ? 0x2f9e44 : 0x40c057;

  // 1. Slender airy sunlit canopy / celestial god-ray shafts:
  //    Marked `pixelStyleAlwaysNative = true` with single-sided low-alpha additive blending so the
  //    pixel-style VFX pass NEVER quantizes translucent light shafts into a solid opaque beige pillar!
  const rayMat = makeMatLitEnergy(ctx, beamHex, 0.12, true);
  rayMat.side = THREE.FrontSide;
  rayMat.depthWrite = false;
  const rayCount = 4;
  const rays: { mesh: THREE.Mesh; ang: number; tilt: number; rad: number; h: number }[] = [];
  for (let i = 0; i < rayCount; i++) {
    const rm = new THREE.Mesh(geos.taperedCylGeo, rayMat);
    rm.name = `CelestialHeal_GodRay_${i}`;
    rm.userData.pixelStyleAlwaysNative = true;
    group.add(rm);
    rays.push({
      mesh: rm,
      ang: (i / rayCount) * Math.PI * 2 + 0.4,
      tilt: isJungle ? 0.28 : 0.26,
      rad: (isJungle ? 0.24 : 0.28) * clampedScale * eSize,
      h: (isJungle ? 4.4 : 5.2) * clampedScale,
    });
  }

  // 2. Two rising shimmering 3D healing pulse rings!
  const ringMat = makeMatLitEnergy(ctx, isJungle ? 0x8ce99a : isFloralLei ? 0xffb3d9 : beamHex, 0.9, false);
  const ringGeo = geos.sonicRingGeo ?? geos.ringArcGeo ?? geos.raggedBandGeo;
  const healRings: { mesh: THREE.Mesh; delay: number; maxR: number }[] = [];
  for (let i = 0; i < 2; i++) {
    const rMesh = new THREE.Mesh(ringGeo, ringMat);
    rMesh.rotation.x = Math.PI * 0.5;
    group.add(rMesh);
    healRings.push({ mesh: rMesh, delay: i * 0.32, maxR: (1.75 + i * 0.45) * clampedScale * eSize });
  }

  // 3A. JUNGLE HEALING: 4 articulated 3D spiraling emerald jungle vines coiling upward + 6 unfurling multi-petal tropical 3D blossoms!
  const vineMat = makeMatGlossy(ctx, vineHex, 0x69db7c, 0.42, 108, 0xd8f5a2, 0.98);
  const VINE_PTS = 18;
  const vines: { geo: THREE.BufferGeometry; mesh: THREE.Mesh; pts: THREE.Vector3[]; rads: number[]; ang0: number; turns: number; rBase: number; maxH: number }[] = [];
  if (isJungle) {
    for (let i = 0; i < 4; i++) {
      const geo = allocBoltGeo(VINE_PTS, 5);
      const mesh = new THREE.Mesh(geo, vineMat);
      group.add(mesh);
      vines.push({
        geo,
        mesh,
        pts: Array.from({ length: VINE_PTS }, () => new THREE.Vector3()),
        rads: new Array<number>(VINE_PTS).fill(0.08),
        ang0: (i / 4) * Math.PI * 2,
        turns: 1.35 + (i % 2) * 0.25,
        rBase: (1.55 + (i % 2) * 0.28) * clampedScale * eSize,
        maxH: (2.85 + (i % 2) * 0.55) * clampedScale,
      });
    }
  }

  // Helper to build a true multi-petal 3D flower blossom (5 sculpted petals + glowing golden core!)
  const petalPinkMat = makeMatGlossy(ctx, isJungle ? 0xff85c0 : 0xffb3d9, 0xffd6e7, 0.52, 128, 0xffffff, 0.98);
  const petalGoldMat = makeMatGlossy(ctx, 0xffe066, 0xfbbf24, 0.58, 136, 0xffffff, 0.98);
  const petalLeafMat = makeMatGlossy(ctx, 0x51cf66, 0x2b8a3e, 0.44, 118, 0xd8f5a2, 0.98);
  const buildFlowerCluster = (useGoldPetals: boolean): THREE.Group => {
    const fl = new THREE.Group();
    const core = new THREE.Mesh(geos.microOrbGeo, petalGoldMat);
    core.scale.setScalar(0.42);
    fl.add(core);
    const pGeo = geos.sculptedPetalGeo ?? geos.crescentSlashGeo;
    const pMat = useGoldPetals ? petalGoldMat : petalPinkMat;
    for (let pIdx = 0; pIdx < 5; pIdx++) {
      const pa = (pIdx / 5) * Math.PI * 2;
      const pm = new THREE.Mesh(pGeo, pMat);
      pm.position.set(Math.cos(pa) * 0.34, 0.06, Math.sin(pa) * 0.34);
      pm.rotation.set(0.38, -pa, 0);
      pm.scale.set(0.46, 0.22, 0.36);
      fl.add(pm);
    }
    return fl;
  };

  // Ground & canopy blooming 3D tropical flowers (`jungle_healing`) OR floating rotating garland crown (`floral_healing`)
  const flowers: { grp: THREE.Group; ang: number; rad: number; yOff: number; delay: number; sc: number; isGarland: boolean }[] = [];
  let garlandRing: THREE.Mesh | null = null;
  if (isJungle) {
    const flCount = Math.max(5, Math.min(10, Math.round(6 * eCount)));
    for (let i = 0; i < flCount; i++) {
      const grp = buildFlowerCluster(i % 2 === 1);
      group.add(grp);
      flowers.push({
        grp,
        ang: (i / flCount) * Math.PI * 2 + 0.35,
        rad: (i < 4 ? 1.45 : 1.05) * clampedScale * eSize,
        yOff: (i < 4 ? 0.22 : 1.75 + (i % 2) * 0.45) * clampedScale,
        delay: 0.08 + i * 0.055,
        sc: (i < 4 ? 0.95 : 0.78) * clampedScale * eSize,
        isGarland: false,
      });
    }
  } else if (isFloralLei) {
    garlandRing = new THREE.Mesh(ringGeo, vineMat);
    garlandRing.rotation.x = Math.PI * 0.5;
    group.add(garlandRing);
    const leiCount = Math.max(6, Math.min(12, Math.round(8 * eCount)));
    for (let i = 0; i < leiCount; i++) {
      const grp = buildFlowerCluster(i % 3 === 0);
      group.add(grp);
      flowers.push({
        grp,
        ang: (i / leiCount) * Math.PI * 2,
        rad: 1.55 * clampedScale * eSize,
        yOff: 1.45 * clampedScale,
        delay: i * 0.03,
        sc: 0.78 * clampedScale * eSize,
        isGarland: true,
      });
    }
  }

  // 3B. CELESTIAL SUN / CRESCENT MOON CREST (`synthesis`, `morning_sun`, `moonlight`, `lunar_blessing`)
  const crestGroup = new THREE.Group();
  const crestMat = makeMatGlossy(ctx, isMoon ? 0xe0f2fe : 0xffe066, beamHex, 0.72, 160, 0xffffff, 0.98);
  if (!isFloral) {
    const crestCore = new THREE.Mesh(
      isMoon ? (geos.crescentSlashGeo ?? geos.diamondGemGeo ?? geos.microOrbGeo) : (geos.snowCrystalGeo ?? geos.diamondGemGeo ?? geos.microOrbGeo),
      crestMat,
    );
    crestCore.scale.setScalar(isMoon ? 1.35 : 1.25);
    crestGroup.add(crestCore);
    const crestHalo = new THREE.Mesh(ringGeo, ringMat);
    crestHalo.scale.setScalar(0.95);
    crestGroup.add(crestHalo);
    group.add(crestGroup);
  }

  // 4. Swirling 3D leaves / petals / glowing life-dew orbs rising gently in a healing vortex!
  const moteGeo = isJungle
    ? (geos.sculptedPetalGeo ?? geos.crescentSlashGeo)
    : isFloralLei
      ? (geos.sculptedPetalGeo ?? geos.crescentSlashGeo)
      : (geos.diamondGemGeo ?? geos.microOrbGeo);
  const moteCount = Math.max(10, Math.min(26, Math.round(16 * eCount)));
  const motes: { mesh: THREE.Mesh; ang: number; rad: number; phase: number; sc: number; spd: number }[] = [];
  for (let i = 0; i < moteCount; i++) {
    const mat = isJungle
      ? i % 3 === 0
        ? petalGoldMat
        : i % 3 === 1
          ? petalPinkMat
          : petalLeafMat
      : isFloralLei
        ? i % 2 === 0
          ? petalPinkMat
          : petalGoldMat
        : crestMat;
    const m = new THREE.Mesh(i % 4 === 0 ? geos.microOrbGeo : moteGeo, mat);
    group.add(m);
    motes.push({
      mesh: m,
      ang: (i / moteCount) * Math.PI * 2,
      rad: rnd(0.55, 2.05) * clampedScale * eSize,
      phase: rnd(0, Math.PI * 2),
      sc: rnd(0.32, 0.56) * clampedScale * eSize,
      spd: rnd(1.6, 2.8) * ctx.castSpinSign,
    });
  }

  const lightIndex = ctx.claimLight(beamHex, 15 * clampedScale);
  let emitAcc = 0;
  const duration = 2.25 * ctx.styleProfile.durationScale;

  return {
    duration,
    lightIndex,
    update: (dt, age, p) => {
      tracker.sync();
      const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
      const env = Math.sin(p * Math.PI);
      rayMat.opacity = env * (isJungle ? 0.1 : 0.11);
      ringMat.opacity = fade * 0.88;
      (vineMat as THREE.MeshLambertMaterial).opacity = fade * 0.98;
      (petalPinkMat as THREE.MeshLambertMaterial).opacity = fade * 0.98;
      (petalGoldMat as THREE.MeshLambertMaterial).opacity = fade * 0.98;
      (petalLeafMat as THREE.MeshLambertMaterial).opacity = fade * 0.98;
      (crestMat as THREE.MeshLambertMaterial).opacity = fade * 0.98;

      // 1. Gently rotating angled sunlit/celestial light shafts
      for (const r of rays) {
        const a = r.ang + age * 0.45 * ctx.castSpinSign;
        const offR = 0.65 * clampedScale;
        r.mesh.position.set(ox + Math.cos(a) * offR, oy + r.h * 0.48, oz + Math.sin(a) * offR);
        r.mesh.rotation.set(Math.sin(a) * r.tilt, a, -Math.cos(a) * r.tilt);
        r.mesh.scale.set(r.rad * (0.75 + 0.35 * env), r.h, r.rad * (0.75 + 0.35 * env));
      }

      // 2. Rising healing aura rings pulsing smoothly from ground up around the Pokémon!
      for (const hr of healRings) {
        const rp = (p - hr.delay) / 0.62;
        if (rp >= 0 && rp <= 1) {
          const rEnv = Math.sin(rp * Math.PI);
          hr.mesh.visible = rEnv > 0.04;
          const rr = (0.65 + easeOutCubic(rp) * hr.maxR);
          hr.mesh.position.set(ox, oy + 0.18 + rp * 2.55 * clampedScale, oz);
          hr.mesh.rotation.z = age * 2.4 * ctx.castSpinSign;
          hr.mesh.scale.set(rr, rr, 0.32 * clampedScale * rEnv);
        } else {
          hr.mesh.visible = false;
        }
      }

      // 3A. Jungle Healing spiraling 3D emerald vines climbing & unfurling around the caster!
      if (isJungle) {
        const grow = easeOutCubic(Math.min(1, p / 0.34));
        for (const v of vines) {
          v.mesh.visible = fade > 0.04;
          for (let k = 0; k < VINE_PTS; k++) {
            const frac = (k / (VINE_PTS - 1)) * grow;
            const ang = v.ang0 + frac * Math.PI * 2 * v.turns + age * 1.15 * ctx.castSpinSign;
            // Tapering inward slightly at mid-height, blooming gracefully outward like a lush canopy crown at top!
            const rad = v.rBase * (1.0 - Math.sin(frac * Math.PI) * 0.24 + Math.pow(frac, 2.2) * 0.32);
            const h = 0.08 + frac * v.maxH;
            v.pts[k].set(ox + Math.cos(ang) * rad, oy + h, oz + Math.sin(ang) * rad);
            v.rads[k] = (0.11 * (1 - frac * 0.58) + 0.025) * clampedScale * eSize * fade;
          }
          updateBoltGeo(v.geo, v.pts, v.rads, 5);
        }
      }

      // 3B. Blooming tropical 3D flowers / rotating floral garland crown
      if (garlandRing) {
        const pop = easeOutCubic(Math.min(1, p / 0.26));
        garlandRing.visible = fade > 0.04;
        garlandRing.position.set(ox, oy + (1.35 + Math.sin(age * 3.2) * 0.16) * clampedScale, oz);
        garlandRing.rotation.z = age * 1.8 * ctx.castSpinSign;
        const gSc = 1.52 * clampedScale * eSize * pop * fade;
        garlandRing.scale.set(gSc, gSc, 0.36 * clampedScale * fade);
      }
      for (const fl of flowers) {
        const fp = Math.max(0, Math.min(1, (p - fl.delay) / 0.24));
        const bloom = easeOutCubic(fp);
        fl.grp.visible = fp > 0.02 && fade > 0.04;
        if (!fl.grp.visible) continue;
        const a = fl.ang + (fl.isGarland ? age * 1.8 : age * 0.55) * ctx.castSpinSign;
        const bob = Math.sin(age * 4.2 + fl.ang * 2) * 0.14 * clampedScale;
        fl.grp.position.set(ox + Math.cos(a) * fl.rad, oy + fl.yOff + bob, oz + Math.sin(a) * fl.rad);
        fl.grp.rotation.set(0.24 * Math.sin(age * 2.5 + fl.ang), -a + age * 1.4, 0.18 * Math.cos(age * 2.2 + fl.ang));
        fl.grp.scale.setScalar(fl.sc * bloom * fade);
      }

      // 3C. Celestial sun / crescent moon overhead crest
      if (!isFloral) {
        const pop = easeOutCubic(Math.min(1, p / 0.24));
        crestGroup.position.set(ox, oy + (3.45 + Math.sin(age * 3.0) * 0.22) * clampedScale, oz);
        crestGroup.rotation.set(0.28, age * 1.9 * ctx.castSpinSign, isMoon ? 0.45 : age * 0.8);
        crestGroup.scale.setScalar(pop * clampedScale * eSize * fade);
      }

      // 4. Swirling ascending leaves / petals / glowing healing motes
      for (const mt of motes) {
        const a = mt.ang + age * mt.spd;
        const cycle = (age * 0.78 + mt.phase) % 1.0;
        mt.mesh.visible = fade > 0.04;
        mt.mesh.position.set(
          ox + Math.cos(a) * mt.rad * (0.72 + 0.32 * Math.sin(cycle * Math.PI)),
          oy + 0.2 + cycle * 3.35 * clampedScale,
          oz + Math.sin(a) * mt.rad * (0.72 + 0.32 * Math.sin(cycle * Math.PI)),
        );
        mt.mesh.rotation.set(age * 3.2, a, age * 2.4);
        mt.mesh.scale.setScalar(mt.sc * Math.sin(cycle * Math.PI) * fade);
      }

      // World-space particle mist & rising leaves anchored to live world caster!
      const wx = tracker.anchor.x;
      const wy = tracker.getY();
      const wz = tracker.anchor.z;
      emitAcc += dt;
      if (p < 0.84 && emitAcc >= 0.065) {
        emitAcc = 0;
        particles.spawnBurst({
          x: wx + rnd(-1.25, 1.25) * clampedScale,
          y: wy + rnd(0.35, 2.15) * clampedScale,
          z: wz + rnd(-1.25, 1.25) * clampedScale,
          kind: isFloral ? PARTICLE_KIND.LEAF : PARTICLE_KIND.ENERGY,
          count: isJungle ? 6 : 4,
          speedMin: 0.8,
          speedMax: 2.6,
          upBias: 2.8,
          spread: 1.15,
          radiusMin: 0.07,
          radiusMax: 0.14,
          lifeMin: 0.75,
          lifeMax: 1.45,
          palette: isJungle ? [0xffffff, 0x69db7c, 0xffe066, 0xff85c0] : [0xffffff, beamHex, accentHex],
        });
      }
      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(wx, wy + 2.1, wz);
        ctx.lights[lightIndex].intensity = env * 4.5 * clampedScale;
      }
    },
  };
}

/**
 * 3.15 `chime_heal_wave` (`heal_bell`, `aromatherapy`, `wish`, `healing_wish`, `heal_pulse`): Shooting wishing star OR golden bell chime resonance rings!
 */
export function buildChimeHealWaveVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, from, to, groundAtTo, scaleBoost, skillId, geos, allocBoltGeo, updateBoltGeo } = ctx;
  const tracker = makeCasterAnchorTracker(ctx);
  const idLow = skillId.toLowerCase();
  const isWish = idLow === 'wish' || idLow === 'healing_wish';
  const isPulse = idLow === 'heal_pulse';

  const eCount = Math.max(0.25, Math.min(4.0, ctx.entityCountMult ?? 1.0));
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const clampedScale = Math.min(2.05, scaleBoost);

  const mainHex = isWish ? 0xffe066 : isPulse ? 0xff85c0 : 0x69db7c;
  const subHex = isWish ? 0xffffff : 0xffe066;
  const lightIndex = ctx.claimLight(mainHex, 12 * clampedScale);
  let emitAcc = 0;

  // Shooting star comet tail descending from sky (`wish` / `healing_wish`)!
  const cometGeo = isWish ? allocBoltGeo(14, 5) : null;
  const cometMesh = cometGeo ? new THREE.Mesh(cometGeo, makeMatLitEnergy(ctx, 0xffe066, 0.94, false)) : null;
  const cometStar = isWish ? new THREE.Mesh(geos.diamondGemGeo ?? geos.microOrbGeo, makeMatLitEnergy(ctx, 0xffffff, 0.98, false)) : null;
  const cometPts = cometGeo ? Array.from({ length: 14 }, () => new THREE.Vector3()) : [];
  const cometRads = cometGeo ? new Array<number>(14).fill(0.08) : [];
  if (cometMesh && cometStar) group.add(cometMesh, cometStar);

  // Expanding golden chime resonance rings
  const ringCount = Math.max(3, Math.min(8, Math.round(4 * eCount)));
  const ringMat = makeMatLitEnergy(ctx, mainHex, 0.9, false);
  const rings: { geo: THREE.BufferGeometry; mesh: THREE.Mesh; pts: THREE.Vector3[]; rads: number[]; delay: number }[] = [];
  for (let i = 0; i < ringCount; i++) {
    const geo = allocBoltGeo(23, 4);
    const mesh = new THREE.Mesh(geo, ringMat);
    mesh.visible = false;
    group.add(mesh);
    rings.push({ geo, mesh, pts: Array.from({ length: 23 }, () => new THREE.Vector3()), rads: new Array<number>(23).fill(0.05), delay: (i / ringCount) * 0.42 });
  }

  const duration = 2.15 * ctx.styleProfile.durationScale;
  return {
    duration,
    lightIndex,
    update: (dt, age, p) => {
      tracker.sync();
      const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
      ringMat.opacity = fade * 0.9;
      const ax = isPulse ? THREE.MathUtils.lerp(from.x, to.x, easeOutCubic(Math.min(1, p * 1.4))) : tracker.anchor.x;
      const ay = isPulse ? groundAtTo : tracker.getY();
      const az = isPulse ? THREE.MathUtils.lerp(from.z, to.z, easeOutCubic(Math.min(1, p * 1.4))) : tracker.anchor.z;

      if (cometGeo && cometMesh && cometStar) {
        const fly = easeOutCubic(Math.min(1, p / 0.44));
        const vis = p < 0.54;
        cometMesh.visible = vis;
        cometStar.visible = vis;
        if (vis) {
          for (let k = 0; k < 14; k++) {
            const u = Math.max(0, fly - (1 - k / 13) * 0.34);
            cometPts[k].set(
              ax + (1 - u) * 5.2 * clampedScale,
              ay + 1.0 * clampedScale + (1 - u) * 9.5 * clampedScale,
              az - (1 - u) * 3.4 * clampedScale,
            );
            cometRads[k] = 0.14 * (k / 13) * clampedScale * eSize;
          }
          updateBoltGeo(cometGeo, cometPts, cometRads, 5);
          cometStar.position.copy(cometPts[13]);
          cometStar.scale.setScalar(1.05 * clampedScale * eSize);
        }
      }

      for (const rg of rings) {
        const startOff = isWish ? 0.34 : 0;
        const lp = (p - startOff - rg.delay * 0.65) / 0.52;
        if (lp < 0 || lp > 1 || fade <= 0.02) {
          rg.mesh.visible = false;
          continue;
        }
        rg.mesh.visible = true;
        const rCur = (0.45 + easeOutCubic(lp) * 2.95) * clampedScale * eSize;
        const cy = ay + 0.55 + lp * 1.65 * clampedScale;
        for (let k = 0; k < 23; k++) {
          const theta = (k / 22) * Math.PI * 2 + age * 2.2;
          rg.pts[k].set(ax + Math.cos(theta) * rCur, cy + Math.sin(theta * 4 + age * 8) * 0.09, az + Math.sin(theta) * rCur);
          rg.rads[k] = 0.056 * Math.sin(lp * Math.PI) * clampedScale * eSize;
        }
        updateBoltGeo(rg.geo, rg.pts, rg.rads, 4);
      }

      emitAcc += dt;
      if (p < 0.8 && emitAcc >= 0.08) {
        emitAcc = 0;
        particles.spawnBurst({
          x: ax + rnd(-1.1, 1.1) * clampedScale,
          y: ay + rnd(0.5, 1.9) * clampedScale,
          z: az + rnd(-1.1, 1.1) * clampedScale,
          kind: PARTICLE_KIND.ENERGY,
          count: 4,
          speedMin: 0.9,
          speedMax: 2.6,
          upBias: 2.4,
          spread: 1.1,
          radiusMin: 0.06,
          radiusMax: 0.13,
          lifeMin: 0.65,
          lifeMax: 1.3,
          palette: [0xffffff, mainHex, subHex],
        });
      }
      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(ax, ay + 1.5, az);
        ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.1 * clampedScale;
      }
    },
  };
}

/**
 * 3.16 `sleep_rest_bubbles` (`rest`, `slack_off`, `roost`): Floating iridescent sleep bubbles OR descending snowy feather flurry!
 */
export function buildSleepRestBubblesVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, scaleBoost, skillId, geos } = ctx;
  const tracker = makeCasterAnchorTracker(ctx);
  const isRoost = skillId.toLowerCase() === 'roost';
  const eCount = Math.max(0.25, Math.min(4.0, ctx.entityCountMult ?? 1.0));
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const clampedScale = Math.min(2.0, scaleBoost);

  const itemMat = makeMatGlossy(ctx, isRoost ? 0xffffff : 0xbae6fd, isRoost ? 0x69db7c : 0x38bdf8, 0.42, 130, 0xffffff, isRoost ? 0.94 : 0.74);
  const count = Math.max(7, Math.min(20, Math.round(11 * eCount)));
  const items: { mesh: THREE.Mesh; ang: number; rad: number; phase: number; sc: number }[] = [];
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(isRoost ? (geos.sculptedPetalGeo ?? geos.crescentSlashGeo) : geos.microOrbGeo, itemMat);
    group.add(m);
    items.push({ mesh: m, ang: (i / count) * Math.PI * 2, rad: rnd(0.45, 1.55) * clampedScale, phase: rnd(0, Math.PI * 2), sc: (isRoost ? rnd(0.32, 0.5) : rnd(0.42, 0.92)) * clampedScale * eSize });
  }

  const lightIndex = ctx.claimLight(isRoost ? 0x8ce99a : 0x7dd3fc, 9 * clampedScale);
  let emitAcc = 0;
  const duration = 2.15 * ctx.styleProfile.durationScale;

  return {
    duration,
    lightIndex,
    update: (dt, age, p) => {
      tracker.sync();
      const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
      (itemMat as THREE.MeshLambertMaterial).opacity = fade * (isRoost ? 0.94 : 0.74);
      const ax = tracker.anchor.x;
      const ay = tracker.getY();
      const az = tracker.anchor.z;

      for (const it of items) {
        const cycle = (age * 0.72 + it.phase) % 1.0;
        const a = it.ang + age * 1.1 * ctx.castSpinSign;
        const yPos = isRoost ? (1 - cycle) * 2.85 * clampedScale : 0.35 + cycle * 2.65 * clampedScale;
        it.mesh.position.set(ax + Math.cos(a) * it.rad, ay + yPos, az + Math.sin(a) * it.rad);
        if (isRoost) {
          it.mesh.rotation.set(Math.sin(age * 4 + it.phase) * 0.5, a, Math.cos(age * 3 + it.phase) * 0.4);
          it.mesh.scale.set(it.sc * fade, it.sc * 0.55 * fade, it.sc * 0.4 * fade);
        } else {
          const env = Math.sin(cycle * Math.PI);
          it.mesh.scale.setScalar(it.sc * env * fade);
        }
      }

      emitAcc += dt;
      if (p < 0.78 && emitAcc >= 0.09) {
        emitAcc = 0;
        particles.spawnBurst({
          x: ax + rnd(-0.9, 0.9) * clampedScale,
          y: ay + 0.5,
          z: az + rnd(-0.9, 0.9) * clampedScale,
          kind: PARTICLE_KIND.ENERGY,
          count: 3,
          speedMin: 0.6,
          speedMax: 1.8,
          upBias: 2.0,
          spread: 0.9,
          radiusMin: 0.05,
          radiusMax: 0.11,
          lifeMin: 0.65,
          lifeMax: 1.25,
          palette: [0xffffff, 0x8ce99a, 0xbae6fd],
        });
      }
      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(ax, ay + 1.3, az);
        ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 2.2 * clampedScale;
      }
    },
  };
}

/**
 * 3.17 `cellular_regen` (`recover`, `soft_boiled`, `milk_drink`, `swallow`, `ingrain`, `refresh`, `heal_order`, `strength_sap`, `revival_blessing`):
 *       Twin luminous emerald/cyan double-helix regeneration ribbons + glossy healing egg / anchoring emerald roots!
 */
export function buildCellularRegenVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, scaleBoost, skillId, geos, allocBoltGeo, updateBoltGeo } = ctx;
  const tracker = makeCasterAnchorTracker(ctx);
  const idLow = skillId.toLowerCase();
  const isEgg = idLow === 'soft_boiled' || idLow === 'milk_drink';
  const isIngrain = idLow === 'ingrain';
  const isRevival = idLow === 'revival_blessing';

  const eCount = Math.max(0.25, Math.min(4.0, ctx.entityCountMult ?? 1.0));
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const clampedScale = Math.min(2.05, scaleBoost);

  const strandA = makeMatLitEnergy(ctx, isRevival ? 0xffe066 : 0x69db7c, 0.92, false);
  const strandB = makeMatLitEnergy(ctx, isRevival ? 0xffffff : 0x67e8f9, 0.9, false);
  const helixCount = isIngrain ? 5 : 2;
  const helices: { geo: THREE.BufferGeometry; mesh: THREE.Mesh; pts: THREE.Vector3[]; rads: number[]; phase: number }[] = [];
  for (let i = 0; i < helixCount; i++) {
    const geo = allocBoltGeo(18, 4);
    const mesh = new THREE.Mesh(geo, i % 2 === 0 ? strandA : strandB);
    group.add(mesh);
    helices.push({ geo, mesh, pts: Array.from({ length: 18 }, () => new THREE.Vector3()), rads: new Array<number>(18).fill(0.065), phase: (i / helixCount) * Math.PI * 2 });
  }

  // Glossy pearlescent healing egg (`soft_boiled` / `milk_drink`) floating & glowing warmly!
  const eggMat = makeMatGlossy(ctx, 0xfffbeb, 0xfbbf24, 0.35, 130, 0xffffff, 0.96);
  const eggMesh = isEgg ? new THREE.Mesh(geos.microOrbGeo, eggMat) : null;
  if (eggMesh) group.add(eggMesh);

  const orbCount = Math.max(6, Math.min(18, Math.round(10 * eCount)));
  const orbs: { mesh: THREE.Mesh; ang: number; rad: number; phase: number }[] = [];
  for (let i = 0; i < orbCount; i++) {
    const m = new THREE.Mesh(geos.microOrbGeo, i % 2 === 0 ? strandA : strandB);
    group.add(m);
    orbs.push({ mesh: m, ang: (i / orbCount) * Math.PI * 2, rad: rnd(0.55, 1.5) * clampedScale, phase: rnd(0, Math.PI * 2) });
  }

  const lightIndex = ctx.claimLight(isRevival ? 0xffe066 : 0x69db7c, 11 * clampedScale);
  let emitAcc = 0;
  const duration = 2.1 * ctx.styleProfile.durationScale;

  return {
    duration,
    lightIndex,
    update: (dt, age, p) => {
      tracker.sync();
      const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
      const env = Math.sin(p * Math.PI);
      strandA.opacity = fade * 0.92;
      strandB.opacity = fade * 0.9;
      (eggMat as THREE.MeshLambertMaterial).opacity = fade * 0.96;

      const ax = tracker.anchor.x;
      const ay = tracker.getY();
      const az = tracker.anchor.z;

      for (const hx of helices) {
        for (let k = 0; k < 18; k++) {
          const u = k / 17;
          if (isIngrain) {
            // Roots arching out from caster feet and digging firmly into ground!
            const rr = (0.35 + u * 1.95) * clampedScale;
            const yy = ay + Math.sin(u * Math.PI) * 0.75 * clampedScale * (1 - u * 0.5) + 0.06;
            hx.pts[k].set(ax + Math.cos(hx.phase + u * 0.6) * rr, yy, az + Math.sin(hx.phase + u * 0.6) * rr);
            hx.rads[k] = 0.085 * (1 - u * 0.55) * clampedScale * eSize * fade;
          } else {
            // Double-helix DNA regeneration streams spiraling skyward!
            const ang = hx.phase + u * Math.PI * 3.6 * ctx.castSpinSign + age * 4.2 * ctx.castSpinSign;
            const rr = 1.15 * clampedScale * eSize;
            hx.pts[k].set(ax + Math.cos(ang) * rr, ay + 0.15 + u * 2.85 * clampedScale, az + Math.sin(ang) * rr);
            hx.rads[k] = 0.072 * Math.sin(u * Math.PI) * clampedScale * eSize * fade;
          }
        }
        updateBoltGeo(hx.geo, hx.pts, hx.rads, 4);
      }

      if (eggMesh) {
        eggMesh.position.set(ax, ay + 1.55 * clampedScale + Math.sin(age * 5) * 0.18, az);
        const s = 1.25 * clampedScale * eSize * env;
        eggMesh.scale.set(s * 0.85, s * 1.18, s * 0.85);
      }

      for (const ob of orbs) {
        const a = ob.ang + age * 2.8 * ctx.castSpinSign;
        const cycle = (age * 1.05 + ob.phase) % 1.0;
        ob.mesh.position.set(ax + Math.cos(a) * ob.rad, ay + 0.25 + cycle * 2.6 * clampedScale, az + Math.sin(a) * ob.rad);
        ob.mesh.scale.setScalar(0.26 * clampedScale * eSize * Math.sin(cycle * Math.PI) * fade);
      }

      emitAcc += dt;
      if (p < 0.8 && emitAcc >= 0.08) {
        emitAcc = 0;
        particles.spawnBurst({
          x: ax + rnd(-0.9, 0.9) * clampedScale,
          y: ay + 0.55,
          z: az + rnd(-0.9, 0.9) * clampedScale,
          kind: PARTICLE_KIND.ENERGY,
          count: 4,
          speedMin: 0.9,
          speedMax: 2.6,
          upBias: 2.8,
          spread: 1.0,
          radiusMin: 0.06,
          radiusMax: 0.13,
          lifeMin: 0.65,
          lifeMax: 1.3,
          palette: isRevival ? [0xffffff, 0xffe066, 0xfbbf24] : [0xffffff, 0x69db7c, 0x67e8f9],
        });
      }
      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(ax, ay + 1.5, az);
        ctx.lights[lightIndex].intensity = env * 3.0 * clampedScale;
      }
    },
  };
}
