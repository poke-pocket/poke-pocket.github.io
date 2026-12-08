import * as THREE from 'three';
import { PARTICLE_KIND } from './physicalParticleField3D';
import type { BuiltSignatureVfx, SignatureVfxBuilderContext } from './moveSignatureVfxBuilders3D';

const TMP_POS = new THREE.Vector3();
const TMP_CASTER = new THREE.Vector3();

function rnd(a: number, b: number): number {
  return a + Math.random() * (b - a);
}

function smooth01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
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

/**
 * Batch 1 (P0): Authentic 3D Orb-Weaver Spiderweb, Whipping Silk Streams & Woven Silk Cocoon Family (`web_silk_trap`)
 * Handles:
 *  - `spider_web` (蛛网): Mouth-shot anchor lines -> tilted 3D vaulted orb-weaver web + concentric catenary spirals + target binding coils + glistening dew beads
 *  - `sticky_web` (黏黏网): Terrain-conforming wide ground orb-weaver spiderweb with curved catenary spirals & glossy golden-amber sticky resin beads
 *  - `string_shot` (吐丝): High-speed undulating pearl-white silk ribbons shooting from muzzle -> tightening multi-turn target cocoon wrap
 *  - `toxic_thread` (毒丝): Braided magenta-violet & toxic-lime whipping venom strands + dripping poison beads + corrosive vapor
 *  - `silk_trap` (线阱): Caster-following 3D hemispherical woven spiderweb dome/cocoon with meridian ribs, catenary latitude rings & weaver shuttle trails
 */
export function buildWebSilkTrapVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const {
    group,
    particles,
    from,
    to,
    muzzle,
    groundAtTo,
    groundAtFrom,
    dirX,
    dirZ,
    perpX,
    perpZ,
    scaleBoost,
    colBright,
    colMid,
    skillId,
    geos,
    allocBoltGeo,
    updateBoltGeo,
  } = ctx;

  const idLow = skillId.toLowerCase();
  const isSilkTrap = idLow === 'silk_trap';
  const isStickyWeb = idLow === 'sticky_web';
  const isStringShot = idLow === 'string_shot';
  const isToxicThread = idLow === 'toxic_thread';
  const isSpiderWeb = !isSilkTrap && !isStickyWeb && !isStringShot && !isToxicThread;

  const eCount = Math.max(0.25, Math.min(4.0, ctx.entityCountMult ?? 1.0));
  const eDensity = Math.max(0.3, Math.min(3.5, ctx.entityDensityMult ?? 1.0));
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const eSpread = 1 / Math.sqrt(eDensity);
  const clampedScale = Math.min(2.05, scaleBoost);

  const followCaster = ctx.anchorMode === 'caster_follow';
  const useCasterAnchor = followCaster || ctx.anchorMode === 'caster_fixed';
  const anchor = new THREE.Vector3(
    useCasterAnchor ? from.x : to.x,
    useCasterAnchor ? from.y : to.y,
    useCasterAnchor ? from.z : to.z,
  );
  let anchorY = useCasterAnchor ? groundAtFrom : groundAtTo;

  const syncAnchor = () => {
    if (followCaster && ctx.getCasterPos && ctx.getCasterPos(TMP_CASTER)) {
      anchor.copy(TMP_CASTER);
      anchorY = ctx.sampleGroundY(anchor.x, anchor.z);
    }
  };

  // Glossy pearl-white / toxic-violet silk & glistening sticky dew/resin materials
  const silkMainColor = isToxicThread ? 0xe9d5ff : isStickyWeb ? 0xf8fafc : 0xfcfdff;
  const silkMainEmissive = isToxicThread ? 0x9333ea : isStickyWeb ? 0xbef264 : 0xbae6fd;
  const silkMainMat = makeMatGlossy(
    ctx,
    silkMainColor,
    silkMainEmissive,
    isToxicThread ? 0.42 : 0.24,
    95,
    0xffffff,
    0.94,
  );
  const silkAltMat = makeMatGlossy(
    ctx,
    isToxicThread ? 0xa3e635 : 0xe2f1ff,
    isToxicThread ? 0x4d7c0f : 0x7dd3fc,
    isToxicThread ? 0.48 : 0.2,
    80,
    0xffffff,
    0.88,
  );
  const beadMat = makeMatGlossy(
    ctx,
    isToxicThread ? 0xc026d3 : isStickyWeb ? 0xfbbf24 : 0xe0f7ff,
    isToxicThread ? 0x7e22ce : isStickyWeb ? 0xd97706 : 0x7dd3fc,
    isToxicThread ? 0.55 : isStickyWeb ? 0.35 : 0.32,
    130,
    0xffffff,
    0.94,
  );

  const lightIndex = ctx.claimLight(isToxicThread ? 0xc026d3 : isStickyWeb ? 0xd9f99d : 0xe0f7ff, 8.5 * clampedScale);
  let emitAcc = 0;

  // ============================================================================
  // VARIANT A: `silk_trap` — 3D Woven Hemispherical Spiderweb Cocoon Dome!
  // ============================================================================
  if (isSilkTrap) {
    const ribCount = Math.max(6, Math.min(16, Math.round(10 * eCount)));
    const latRingCount = Math.max(3, Math.min(6, Math.round(4 * Math.sqrt(eCount))));
    const domeR = 1.95 * clampedScale * eSpread;
    const domeH = 2.35 * clampedScale;

    interface RibbonStrand {
      geo: THREE.BufferGeometry;
      mesh: THREE.Mesh;
      pts: THREE.Vector3[];
      radii: number[];
    }
    const allocStrand = (ptCount: number, mat: THREE.Material, radSegs = 5): RibbonStrand => {
      const geo = allocBoltGeo(ptCount, radSegs);
      const mesh = new THREE.Mesh(geo, mat);
      group.add(mesh);
      const pts = Array.from({ length: ptCount }, () => new THREE.Vector3());
      const radii = new Array<number>(ptCount).fill(0.02);
      return { geo, mesh, pts, radii };
    };

    const ribs: { strand: RibbonStrand; ang: number }[] = [];
    for (let i = 0; i < ribCount; i++) {
      ribs.push({ strand: allocStrand(8, silkMainMat, 4), ang: (i / ribCount) * Math.PI * 2 });
    }

    // Horizontal catenary latitude rings (2 sub-steps per spoke bay for authentic spiderweb inward sag!)
    const ringPtCount = ribCount * 2 + 1;
    const latRings: { strand: RibbonStrand; frac: number }[] = [];
    for (let r = 0; r < latRingCount; r++) {
      const frac = 0.22 + (r / Math.max(1, latRingCount - 1)) * 0.64;
      latRings.push({ strand: allocStrand(ringPtCount, r % 2 === 0 ? silkMainMat : silkAltMat, 4), frac });
    }

    // 2 rapid weaver shuttle ribbons spiraling up the dome during construction
    const shuttles = [allocStrand(10, silkAltMat, 4), allocStrand(10, silkMainMat, 4)];

    // Glistening sticky dewdrop beads at every rib/ring intersection (capped cleanly)
    const beads: { mesh: THREE.Mesh; ang: number; frac: number; sc: number; phase: number }[] = [];
    const maxBeads = Math.min(36, ribCount * latRingCount);
    for (let r = 0; r < latRingCount && beads.length < maxBeads; r++) {
      const frac = latRings[r].frac;
      for (let i = 0; i < ribCount && beads.length < maxBeads; i++) {
        if ((i + r) % 2 !== 0 && ribCount > 8) continue;
        const m = new THREE.Mesh(geos.microOrbGeo, beadMat);
        group.add(m);
        beads.push({
          mesh: m,
          ang: ribs[i].ang,
          frac,
          sc: rnd(0.14, 0.24) * clampedScale * eSize,
          phase: rnd(0, Math.PI * 2),
        });
      }
    }

    const duration = 2.45 * ctx.styleProfile.durationScale;
    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        syncAnchor();
        const build = smooth01(Math.min(1, p / 0.28));
        const fade = p > 0.8 ? Math.max(0, 1 - (p - 0.8) / 0.2) : 1;
        const breath = 1 + Math.sin(age * 3.6) * 0.025;
        const spin = age * 0.28 * ctx.castSpinSign;
        (silkMainMat as THREE.MeshLambertMaterial).opacity = fade * 0.94;
        (silkAltMat as THREE.MeshLambertMaterial).opacity = fade * 0.86;
        (beadMat as THREE.MeshLambertMaterial).opacity = fade * 0.95;

        const baseRad = 0.026 * clampedScale * eSize * (0.4 + 0.6 * fade);

        // 1. Update meridian arched ribs
        for (let i = 0; i < ribs.length; i++) {
          const rb = ribs[i];
          const a = rb.ang + spin;
          const ca = Math.cos(a);
          const sa = Math.sin(a);
          const pts = rb.strand.pts;
          const rads = rb.strand.radii;
          for (let k = 0; k < pts.length; k++) {
            const u = (k / (pts.length - 1)) * build;
            const theta = u * Math.PI * 0.48; // 0 (ground edge) -> ~86° (crown ring)
            const rCur = Math.max(0.28 * clampedScale, Math.cos(theta) * domeR * breath);
            const yCur = anchorY + 0.08 + Math.sin(theta) * domeH * breath;
            pts[k].set(anchor.x + ca * rCur, yCur, anchor.z + sa * rCur);
            rads[k] = baseRad * (1.15 - u * 0.35);
          }
          updateBoltGeo(rb.strand.geo, pts, rads, 4);
        }

        // 2. Update horizontal catenary latitude rings with organic inward sag between ribs
        for (let r = 0; r < latRings.length; r++) {
          const lr = latRings[r];
          const ringReveal = smooth01((p - lr.frac * 0.22) / 0.2);
          lr.strand.mesh.visible = ringReveal > 0.02 && fade > 0.02;
          if (!lr.strand.mesh.visible) continue;
          const theta = lr.frac * Math.PI * 0.48;
          const rRing = Math.max(0.32 * clampedScale, Math.cos(theta) * domeR * breath);
          const yRing = anchorY + 0.08 + Math.sin(theta) * domeH * breath;
          const pts = lr.strand.pts;
          const rads = lr.strand.radii;
          for (let s = 0; s < ringPtCount; s++) {
            const fracIdx = (s / (ringPtCount - 1)) * ringReveal;
            const spokePos = fracIdx * ribCount;
            const isMid = s % 2 === 1;
            const a = (spokePos / ribCount) * Math.PI * 2 + spin;
            // Catenary dip & slight inward pull halfway between ribs!
            const sagR = isMid ? 0.89 : 1.0;
            const sagY = isMid ? -0.11 * clampedScale : 0;
            pts[s].set(anchor.x + Math.cos(a) * rRing * sagR, yRing + sagY, anchor.z + Math.sin(a) * rRing * sagR);
            rads[s] = baseRad * (isMid ? 0.72 : 0.86);
          }
          updateBoltGeo(lr.strand.geo, pts, rads, 4);
        }

        // 3. Weaver shuttle ribbons spiraling during initial spin-up
        const shuttleEnv = p < 0.45 ? Math.sin((p / 0.45) * Math.PI) : 0;
        for (let s = 0; s < shuttles.length; s++) {
          const sh = shuttles[s];
          sh.mesh.visible = shuttleEnv > 0.03;
          if (!sh.mesh.visible) continue;
          const headT = Math.min(1, p / 0.4);
          for (let k = 0; k < sh.pts.length; k++) {
            const kt = Math.max(0, headT - (k / (sh.pts.length - 1)) * 0.26);
            const theta = kt * Math.PI * 0.46;
            const rr = Math.cos(theta) * domeR * 1.08;
            const ang = kt * Math.PI * 5.2 * ctx.castSpinSign + s * Math.PI;
            sh.pts[k].set(
              anchor.x + Math.cos(ang) * rr,
              anchorY + 0.12 + Math.sin(theta) * domeH,
              anchor.z + Math.sin(ang) * rr,
            );
            sh.radii[k] = baseRad * 1.35 * (1 - k / sh.pts.length) * shuttleEnv;
          }
          updateBoltGeo(sh.geo, sh.pts, sh.radii, 4);
        }

        // 4. Glistening dewdrop beads at web junctions
        for (let i = 0; i < beads.length; i++) {
          const b = beads[i];
          const bReveal = smooth01((p - b.frac * 0.25) / 0.16);
          b.mesh.visible = bReveal > 0.05 && fade > 0.02;
          if (!b.mesh.visible) continue;
          const theta = b.frac * Math.PI * 0.48;
          const rr = Math.max(0.32 * clampedScale, Math.cos(theta) * domeR * breath);
          const a = b.ang + spin;
          b.mesh.position.set(
            anchor.x + Math.cos(a) * rr,
            anchorY + 0.08 + Math.sin(theta) * domeH * breath,
            anchor.z + Math.sin(a) * rr,
          );
          const glint = 0.85 + 0.25 * Math.sin(age * 7.5 + b.phase);
          b.mesh.scale.setScalar(b.sc * bReveal * fade * glint);
        }

        emitAcc += dt;
        if (p < 0.8 && emitAcc >= 0.09) {
          emitAcc = 0;
          const a = rnd(0, Math.PI * 2);
          particles.spawnBurst({
            x: anchor.x + Math.cos(a) * domeR * 0.9,
            y: anchorY + rnd(0.4, domeH * 0.85),
            z: anchor.z + Math.sin(a) * domeR * 0.9,
            kind: PARTICLE_KIND.STEAM,
            count: 2,
            speedMin: 0.4,
            speedMax: 1.4,
            upBias: 0.9,
            spread: 0.7,
            radiusMin: 0.05,
            radiusMax: 0.1,
            lifeMin: 0.55,
            lifeMax: 1.1,
            palette: [0xffffff, 0xe0f7ff, 0xbae6fd],
          });
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(anchor.x, anchorY + 1.5, anchor.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 2.2 * clampedScale;
        }
      },
    };
  }

  // ============================================================================
  // VARIANT B: `string_shot` & `toxic_thread` — Dynamic Whipping Silk Streams + Cocoon Wrap!
  // ============================================================================
  if (isStringShot || isToxicThread) {
    const streamCount = Math.max(2, Math.min(7, Math.round(4 * Math.sqrt(eCount))));
    const coilCount = Math.max(3, Math.min(9, Math.round(5 * Math.sqrt(eCount))));

    interface WhipStream {
      geo: THREE.BufferGeometry;
      mesh: THREE.Mesh;
      pts: THREE.Vector3[];
      radii: number[];
      phase: number;
      amp: number;
      latOff: number;
      hOff: number;
    }
    const streams: WhipStream[] = [];
    for (let i = 0; i < streamCount; i++) {
      const ptCount = 14;
      const geo = allocBoltGeo(ptCount, 5);
      const mesh = new THREE.Mesh(geo, i % 2 === 0 ? silkMainMat : silkAltMat);
      group.add(mesh);
      streams.push({
        geo,
        mesh,
        pts: Array.from({ length: ptCount }, () => new THREE.Vector3()),
        radii: new Array<number>(ptCount).fill(0.03),
        phase: (i / streamCount) * Math.PI * 2,
        amp: (0.28 + (i % 3) * 0.14) * clampedScale,
        latOff: (i - (streamCount - 1) * 0.5) * 0.24 * clampedScale,
        hOff: 0.35 + (i / Math.max(1, streamCount - 1)) * 1.15 * clampedScale,
      });
    }

    // Tightening multi-turn helical silk cocoon bands around target
    interface CoilBand {
      geo: THREE.BufferGeometry;
      mesh: THREE.Mesh;
      pts: THREE.Vector3[];
      radii: number[];
      yBase: number;
      turns: number;
      phase: number;
      rBase: number;
      delay: number;
    }
    const coils: CoilBand[] = [];
    for (let c = 0; c < coilCount; c++) {
      const ptCount = 16;
      const geo = allocBoltGeo(ptCount, 4);
      const mesh = new THREE.Mesh(geo, c % 2 === 0 ? silkMainMat : silkAltMat);
      mesh.visible = false;
      group.add(mesh);
      const frac = c / Math.max(1, coilCount - 1);
      coils.push({
        geo,
        mesh,
        pts: Array.from({ length: ptCount }, () => new THREE.Vector3()),
        radii: new Array<number>(ptCount).fill(0.03),
        yBase: 0.25 + frac * 1.45 * clampedScale,
        turns: 1.45 + (c % 2) * 0.45,
        phase: c * 1.35,
        rBase: (0.95 - Math.abs(frac - 0.5) * 0.45) * clampedScale * eSpread,
        delay: 0.16 + frac * 0.16,
      });
    }

    // Glossy sticky silk / venom beads clinging onto the target cocoon
    const beadCount = Math.max(8, Math.min(28, Math.round(16 * eCount)));
    const beads: { mesh: THREE.Mesh; ang: number; yOff: number; rMul: number; sc: number; dripRate: number }[] = [];
    for (let i = 0; i < beadCount; i++) {
      const m = new THREE.Mesh(geos.microOrbGeo, beadMat);
      m.visible = false;
      group.add(m);
      beads.push({
        mesh: m,
        ang: (i / beadCount) * Math.PI * 2 + rnd(-0.2, 0.2),
        yOff: rnd(0.28, 1.72) * clampedScale,
        rMul: rnd(0.75, 1.05),
        sc: rnd(0.14, 0.26) * clampedScale * eSize,
        dripRate: isToxicThread ? rnd(0.35, 0.75) : 0.08,
      });
    }

    const duration = 2.15 * ctx.styleProfile.durationScale;
    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
        (silkMainMat as THREE.MeshLambertMaterial).opacity = fade * 0.94;
        (silkAltMat as THREE.MeshLambertMaterial).opacity = fade * 0.88;
        (beadMat as THREE.MeshLambertMaterial).opacity = fade * 0.95;

        const baseRad = 0.032 * clampedScale * eSize * (0.45 + 0.55 * fade);

        // 1. Dynamic sinusoidal whipping silk streams from muzzle -> target
        const streamLife = p < 0.62 ? 1 : Math.max(0, 1 - (p - 0.62) / 0.24);
        const reach = easeOutCubic(Math.min(1, p / 0.26));
        for (let i = 0; i < streams.length; i++) {
          const st = streams[i];
          st.mesh.visible = streamLife > 0.02;
          if (!st.mesh.visible) continue;
          const pts = st.pts;
          const rads = st.radii;
          for (let k = 0; k < pts.length; k++) {
            const u = (k / (pts.length - 1)) * reach;
            const env = Math.sin(u * Math.PI);
            const whip = Math.sin(u * 10.5 - age * 22.0 + st.phase) * st.amp * env * (1 - p * 0.45);
            const vertWhip = Math.cos(u * 8.0 - age * 18.0 + st.phase) * st.amp * 0.55 * env;
            const px = THREE.MathUtils.lerp(muzzle.x, to.x, u) + perpX * (st.latOff * u + whip);
            const pz = THREE.MathUtils.lerp(muzzle.z, to.z, u) + perpZ * (st.latOff * u + whip);
            const py =
              THREE.MathUtils.lerp(muzzle.y, groundAtTo + st.hOff, u) +
              Math.sin(u * Math.PI) * 0.45 * clampedScale +
              vertWhip;
            pts[k].set(px, py, pz);
            rads[k] = baseRad * (0.65 + 0.55 * Math.sin((k / (pts.length - 1)) * Math.PI)) * streamLife;
          }
          updateBoltGeo(st.geo, pts, rads, 5);
        }

        // 2. Tightening multi-turn silk cocoon around target
        const cinch = 1.15 - 0.34 * smooth01((p - 0.28) / 0.35); // cinches snugly around target!
        for (let c = 0; c < coils.length; c++) {
          const cb = coils[c];
          const lp = (p - cb.delay) / 0.28;
          cb.mesh.visible = lp > 0.02 && fade > 0.02;
          if (!cb.mesh.visible) continue;
          const wrapT = easeOutCubic(Math.min(1, lp));
          const pts = cb.pts;
          const rads = cb.radii;
          const tremor = Math.sin(age * 16 + cb.phase) * 0.025 * clampedScale;
          for (let k = 0; k < pts.length; k++) {
            const u = (k / (pts.length - 1)) * wrapT;
            const a = cb.phase + u * Math.PI * 2 * cb.turns * ctx.castSpinSign + age * 0.55 * ctx.castSpinSign;
            const rr = cb.rBase * cinch + tremor;
            const yy = groundAtTo + cb.yBase + (u - 0.5) * 0.36 * clampedScale;
            pts[k].set(to.x + Math.cos(a) * rr, yy, to.z + Math.sin(a) * rr);
            rads[k] = baseRad * (1.08 + 0.15 * Math.sin(u * Math.PI));
          }
          updateBoltGeo(cb.geo, pts, rads, 4);
        }

        // 3. Sticky silk / venom beads clinging & dripping
        const beadReveal = smooth01((p - 0.24) / 0.22);
        for (let i = 0; i < beads.length; i++) {
          const b = beads[i];
          b.mesh.visible = beadReveal > 0.04 && fade > 0.02;
          if (!b.mesh.visible) continue;
          const a = b.ang + age * 0.45 * ctx.castSpinSign;
          const rr = 0.85 * clampedScale * eSpread * b.rMul * cinch;
          const drip = (age * b.dripRate) % (0.55 * clampedScale);
          b.mesh.position.set(
            to.x + Math.cos(a) * rr,
            Math.max(groundAtTo + 0.12, groundAtTo + b.yOff - drip),
            to.z + Math.sin(a) * rr,
          );
          b.mesh.scale.set(b.sc * beadReveal * fade, b.sc * (isToxicThread ? 1.38 : 1.0) * beadReveal * fade, b.sc * beadReveal * fade);
        }

        emitAcc += dt;
        if (p > 0.18 && p < 0.8 && emitAcc >= 0.075) {
          emitAcc = 0;
          particles.spawnBurst({
            x: to.x + rnd(-0.65, 0.65) * clampedScale,
            y: groundAtTo + rnd(0.35, 1.45) * clampedScale,
            z: to.z + rnd(-0.65, 0.65) * clampedScale,
            kind: isToxicThread ? PARTICLE_KIND.POISON : PARTICLE_KIND.STEAM,
            count: isToxicThread ? 4 : 3,
            speedMin: 0.6,
            speedMax: 2.2,
            upBias: isToxicThread ? 1.8 : 0.9,
            spread: 0.9,
            radiusMin: 0.06,
            radiusMax: 0.13,
            lifeMin: 0.6,
            lifeMax: 1.25,
            palette: isToxicThread ? [0xf5d0fe, 0xc026d3, 0xa3e635, 0x581c87] : [0xffffff, 0xe2e8f0, 0xbae6fd],
          });
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.2, to.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * (isToxicThread ? 2.6 : 1.9) * clampedScale;
        }
      },
    };
  }

  // ============================================================================
  // VARIANT C: `spider_web` (Vaulted 3D Capture Orb-Web + Binding Coils)
  //         & `sticky_web` (Terrain-Conforming Ground Sticky Resin Orb-Web)
  // ============================================================================
  const spokeCount = Math.max(7, Math.min(18, Math.round((isStickyWeb ? 12 : 10) * eCount)));
  const ringCount = Math.max(3, Math.min(6, Math.round((isStickyWeb ? 5 : 4) * Math.sqrt(eCount))));
  const webR = (isStickyWeb ? 3.85 : 2.95) * clampedScale * eSpread;

  // Build radial anchor spokes as multi-point curved silk tubes!
  interface SilkTube {
    geo: THREE.BufferGeometry;
    mesh: THREE.Mesh;
    pts: THREE.Vector3[];
    radii: number[];
  }
  const allocTube = (ptCount: number, mat: THREE.Material, radSegs = 4): SilkTube => {
    const geo = allocBoltGeo(ptCount, radSegs);
    const mesh = new THREE.Mesh(geo, mat);
    group.add(mesh);
    return {
      geo,
      mesh,
      pts: Array.from({ length: ptCount }, () => new THREE.Vector3()),
      radii: new Array<number>(ptCount).fill(0.025),
    };
  };

  // Shooting anchor lines launched from caster muzzle to web hub/perimeter (0 -> 0.34)
  const shootLines: { tube: SilkTube; ang: number }[] = [];
  for (let i = 0; i < 3; i++) {
    shootLines.push({
      tube: allocTube(10, silkMainMat, 4),
      ang: (i / 3) * Math.PI * 2 + 0.4,
    });
  }

  const spokes: { tube: SilkTube; ang: number }[] = [];
  for (let i = 0; i < spokeCount; i++) {
    spokes.push({
      tube: allocTube(6, silkMainMat, 4),
      ang: (i / spokeCount) * Math.PI * 2 + 0.12 * Math.sin(i * 2.1),
    });
  }

  // Concentric sagging catenary spiral rings! (2 points per spoke bay so mid-span genuinely sags inward like a real spiderweb!)
  const ringPts = spokeCount * 2 + 1;
  const spirals: { tube: SilkTube; rFrac: number }[] = [];
  for (let r = 0; r < ringCount; r++) {
    const rFrac = 0.24 + (r / Math.max(1, ringCount - 1)) * 0.72;
    spirals.push({
      tube: allocTube(ringPts, r % 2 === 0 ? silkMainMat : silkAltMat, 4),
      rFrac,
    });
  }

  // Extra torso-binding criss-cross silk coils specifically for `spider_web` trapping target!
  const bindCoils: { tube: SilkTube; yOff: number; tilt: number; phase: number }[] = [];
  if (isSpiderWeb) {
    for (let b = 0; b < 3; b++) {
      bindCoils.push({
        tube: allocTube(14, silkAltMat, 4),
        yOff: 0.45 + b * 0.48 * clampedScale,
        tilt: (b - 1) * 0.34,
        phase: b * 2.1,
      });
    }
  }

  // Glistening sticky resin / pearl dew beads perched right on web junctions!
  const beads: { mesh: THREE.Mesh; spokeIdx: number; rFrac: number; sc: number; phase: number }[] = [];
  const maxBeads = Math.min(36, Math.round((isStickyWeb ? 26 : 18) * eCount));
  for (let r = 0; r < ringCount && beads.length < maxBeads; r++) {
    const rFrac = spirals[r].rFrac;
    for (let s = 0; s < spokeCount && beads.length < maxBeads; s++) {
      if ((s + r) % 2 !== 0 && !isStickyWeb) continue;
      if (isStickyWeb && (s + r * 2) % 3 === 1 && spokeCount > 10) continue;
      const m = new THREE.Mesh(geos.microOrbGeo, beadMat);
      m.visible = false;
      group.add(m);
      beads.push({
        mesh: m,
        spokeIdx: s,
        rFrac,
        sc: rnd(isStickyWeb ? 0.16 : 0.12, isStickyWeb ? 0.28 : 0.21) * clampedScale * eSize,
        phase: rnd(0, Math.PI * 2),
      });
    }
  }

  // Helper computing any point (radius r, angle a) on the orb-web:
  // - `sticky_web`: drapes cleanly over the terrain surface (+0.16m)
  // - `spider_web`: vaulted 3D capture dome-net slightly angled toward caster so it wraps and cages target visibly!
  const evalWebPoint = (out: THREE.Vector3, r: number, ang: number, age: number, isMidSag: boolean) => {
    const lx = Math.cos(ang) * r;
    const lz = Math.sin(ang) * r;
    const wx = anchor.x + lx;
    const wz = anchor.z + lz;
    const gY = ctx.sampleGroundY(wx, wz);
    const sway = Math.sin(age * 4.2 + ang * 2.0) * 0.035 * (r / Math.max(0.5, webR)) * clampedScale;

    if (isStickyWeb) {
      out.set(wx, gY + 0.16 + (isMidSag ? -0.04 : 0.02) + sway, wz);
    } else {
      // Vaulted 3D capture net: raised over the target center (1.55m) sloping gracefully down to perimeter stakes,
      // plus subtle forward tilt facing the caster so the full spiderweb pattern pops in 3/4 view!
      const normR = Math.min(1, r / Math.max(0.4, webR));
      const domeArch = (1 - normR * normR * 0.86) * 1.65 * clampedScale;
      const facingDot = (lx * dirX + lz * dirZ) / Math.max(0.4, webR);
      const tiltY = facingDot * 0.42 * clampedScale;
      const sagDrop = isMidSag ? -0.09 * clampedScale * normR : 0;
      out.set(wx, Math.max(gY + 0.12, gY + 0.18 + domeArch + tiltY + sagDrop + sway), wz);
    }
  };

  const duration = (isStickyWeb ? 2.8 : 2.45) * ctx.styleProfile.durationScale;
  return {
    duration,
    lightIndex,
    update: (dt, age, p) => {
      syncAnchor();
      const webExpand = easeOutCubic(Math.min(1, Math.max(0, (p - 0.06) / 0.24)));
      const fade = p > 0.8 ? Math.max(0, 1 - (p - 0.8) / 0.2) : 1;
      (silkMainMat as THREE.MeshLambertMaterial).opacity = fade * 0.94;
      (silkAltMat as THREE.MeshLambertMaterial).opacity = fade * 0.86;
      (beadMat as THREE.MeshLambertMaterial).opacity = fade * 0.96;

      const baseRad = (isStickyWeb ? 0.032 : 0.028) * clampedScale * eSize * (0.45 + 0.55 * fade);

      // 1. Mouth-to-web shooting silk launch strands (0 -> 0.42)
      const shootVis = p < 0.42 ? Math.sin((p / 0.42) * Math.PI) : 0;
      const shootReach = easeOutCubic(Math.min(1, p / 0.18));
      for (let i = 0; i < shootLines.length; i++) {
        const sl = shootLines[i];
        sl.tube.mesh.visible = shootVis > 0.03;
        if (!sl.tube.mesh.visible) continue;
        evalWebPoint(TMP_POS, webR * 0.72 * webExpand, sl.ang, age, false);
        const pts = sl.tube.pts;
        const rads = sl.tube.radii;
        for (let k = 0; k < pts.length; k++) {
          const u = (k / (pts.length - 1)) * shootReach;
          const arc = Math.sin(u * Math.PI) * 0.65 * clampedScale;
          const wave = Math.sin(u * 9.0 - age * 20.0 + i * 2.1) * 0.12 * clampedScale * Math.sin(u * Math.PI);
          pts[k].set(
            THREE.MathUtils.lerp(muzzle.x, TMP_POS.x, u) + perpX * wave,
            THREE.MathUtils.lerp(muzzle.y, TMP_POS.y, u) + arc,
            THREE.MathUtils.lerp(muzzle.z, TMP_POS.z, u) + perpZ * wave,
          );
          rads[k] = baseRad * 1.15 * shootVis;
        }
        updateBoltGeo(sl.tube.geo, pts, rads, 4);
      }

      // 2. Radial anchor spokes radiating out from hub
      for (let i = 0; i < spokes.length; i++) {
        const sp = spokes[i];
        sp.tube.mesh.visible = webExpand > 0.02 && fade > 0.02;
        if (!sp.tube.mesh.visible) continue;
        const pts = sp.tube.pts;
        const rads = sp.tube.radii;
        for (let k = 0; k < pts.length; k++) {
          const rCur = (k / (pts.length - 1)) * webR * webExpand;
          evalWebPoint(pts[k], rCur, sp.ang, age, false);
          rads[k] = baseRad * (1.12 - (k / (pts.length - 1)) * 0.25);
        }
        updateBoltGeo(sp.tube.geo, pts, rads, 4);
      }

      // 3. Concentric catenary sagging spiral rings (unmistakable spiderweb pattern!)
      for (let r = 0; r < spirals.length; r++) {
        const sr = spirals[r];
        const ringReveal = easeOutCubic(Math.min(1, Math.max(0, (p - 0.1 - r * 0.04) / 0.2)));
        sr.tube.mesh.visible = ringReveal > 0.02 && fade > 0.02;
        if (!sr.tube.mesh.visible) continue;
        const rBase = webR * sr.rFrac * webExpand;
        const pts = sr.tube.pts;
        const rads = sr.tube.radii;
        for (let idx = 0; idx < ringPts; idx++) {
          const frac = (idx / (ringPts - 1)) * ringReveal;
          const spokeF = frac * spokeCount;
          const s0 = Math.floor(spokeF) % spokeCount;
          const s1 = (s0 + 1) % spokeCount;
          const subT = spokeF - Math.floor(spokeF);
          const a0 = spokes[s0].ang;
          let a1 = spokes[s1].ang;
          if (a1 < a0) a1 += Math.PI * 2;
          const a = a0 + (a1 - a0) * subT;
          // Authentic inward catenary scallop between adjacent spokes!
          const isMid = idx % 2 === 1;
          const scallop = isMid ? 0.84 : 1.0;
          evalWebPoint(pts[idx], rBase * scallop, a, age, isMid);
          rads[idx] = baseRad * (isMid ? 0.72 : 0.88);
        }
        updateBoltGeo(sr.tube.geo, pts, rads, 4);
      }

      // 4. Target-binding helical silk coils (`spider_web` only)
      for (let b = 0; b < bindCoils.length; b++) {
        const bc = bindCoils[b];
        const lp = smooth01((p - 0.18 - b * 0.05) / 0.24);
        bc.tube.mesh.visible = lp > 0.02 && fade > 0.02;
        if (!bc.tube.mesh.visible) continue;
        const pts = bc.tube.pts;
        const rads = bc.tube.radii;
        const bindR = (0.98 - 0.22 * lp) * clampedScale * eSpread;
        for (let k = 0; k < pts.length; k++) {
          const u = (k / (pts.length - 1)) * lp;
          const a = bc.phase + u * Math.PI * 2.5 * ctx.castSpinSign + age * 0.35;
          pts[k].set(
            anchor.x + Math.cos(a) * bindR,
            anchorY + bc.yOff + Math.sin(a) * bc.tilt * clampedScale,
            anchor.z + Math.sin(a) * bindR,
          );
          rads[k] = baseRad * 1.15;
        }
        updateBoltGeo(bc.tube.geo, pts, rads, 4);
      }

      // 5. Glistening sticky resin / pearl dewdrop beads
      for (let i = 0; i < beads.length; i++) {
        const b = beads[i];
        const bReveal = smooth01((p - 0.14 - b.rFrac * 0.15) / 0.16);
        b.mesh.visible = bReveal > 0.04 && fade > 0.02;
        if (!b.mesh.visible) continue;
        evalWebPoint(b.mesh.position, webR * b.rFrac * webExpand, spokes[b.spokeIdx].ang, age, false);
        const glint = 0.88 + 0.22 * Math.sin(age * 6.5 + b.phase);
        b.mesh.scale.setScalar(b.sc * bReveal * fade * glint);
      }

      emitAcc += dt;
      if (p > 0.12 && p < 0.8 && emitAcc >= 0.095) {
        emitAcc = 0;
        const a = rnd(0, Math.PI * 2);
        const rr = rnd(0.3, webR * 0.85);
        const sx = anchor.x + Math.cos(a) * rr;
        const sz = anchor.z + Math.sin(a) * rr;
        particles.spawnBurst({
          x: sx,
          y: ctx.sampleGroundY(sx, sz) + (isStickyWeb ? 0.22 : 0.75),
          z: sz,
          kind: isStickyWeb ? PARTICLE_KIND.WATER : PARTICLE_KIND.STEAM,
          count: 2,
          speedMin: 0.35,
          speedMax: 1.2,
          upBias: isStickyWeb ? 0.65 : 1.0,
          spread: 0.75,
          radiusMin: 0.05,
          radiusMax: 0.11,
          lifeMin: 0.6,
          lifeMax: 1.25,
          palette: isStickyWeb ? [0xfef9c3, 0xd9f99d, 0xfbbf24] : [0xffffff, 0xe0f7ff, colBright, colMid],
        });
      }

      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(anchor.x, anchorY + (isStickyWeb ? 0.9 : 1.4), anchor.z);
        ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 2.1 * clampedScale;
      }
    },
  };
}

// ============================================================================
// BATCH 2 (P1): 11 AUTHENTIC STATUS VISUAL FAMILIES (DISMANTLING `status_hex`)
// ============================================================================

/**
 * 2.1 Spore / Powder / Cotton / Aroma / Sand Spray (`spore_powder_cloud`)
 */
export function buildSporePowderCloudVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const {
    group,
    particles,
    from,
    to,
    muzzle,
    groundAtTo,
    perpX,
    perpZ,
    dirX,
    dirZ,
    scaleBoost,
    colBright,
    colMid,
    colDeep,
    skillId,
    geos,
  } = ctx;

  const idLow = skillId.toLowerCase();
  const isSand = idLow === 'sand_attack';
  const isCotton = idLow === 'cotton_spore';
  const isSleep = idLow === 'sleep_powder' || idLow === 'spore';
  const isStun = idLow === 'stun_spore';
  const isPoisonGas = idLow === 'poison_gas' || idLow === 'corrosive_gas' || idLow === 'poison_powder';
  const isSweet = idLow === 'sweet_scent' || idLow === 'magic_powder';
  const isRage = idLow === 'rage_powder' || idLow === 'powder' || idLow === 'spicy_extract';

  const eCount = Math.max(0.25, Math.min(4.0, ctx.entityCountMult ?? 1.0));
  const eDensity = Math.max(0.3, Math.min(3.5, ctx.entityDensityMult ?? 1.0));
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const eSpread = 1 / Math.sqrt(eDensity);
  const clampedScale = Math.min(2.0, scaleBoost);

  const puffColor = isSand
    ? 0xe9c46a
    : isCotton
      ? 0xf8fafc
      : isSleep
        ? 0x8ce99a
        : isStun
          ? 0xffe066
          : isPoisonGas
            ? 0xae3ec9
            : isSweet
              ? 0xffb3d9
              : isRage
                ? 0xff6b6b
                : colMid;
  const puffEmissive = isSand
    ? 0xa47148
    : isCotton
      ? 0xcbd5e1
      : isSleep
        ? 0x38d9a9
        : isStun
          ? 0xf59f00
          : isPoisonGas
            ? 0x84cc16
            : isSweet
              ? 0xf06595
              : isRage
                ? 0xd9480f
                : colDeep;

  const puffMat = ctx.makeLambertMat(puffColor, puffEmissive, isPoisonGas || isStun ? 0.45 : 0.25, 0.8);
  puffMat.depthWrite = false;
  const moteMat = makeMatGlossy(
    ctx,
    isSleep ? 0xa5f3fc : isStun ? 0xfff9db : isSweet ? 0xffe3ec : isCotton ? 0xffffff : colBright,
    puffEmissive,
    0.52,
    95,
    0xffffff,
    0.92,
  );

  const puffCount = Math.max(6, Math.min(26, Math.round((isSand ? 12 : isCotton ? 16 : 14) * eCount)));
  const puffs: { mesh: THREE.Mesh; lat: number; ang: number; rad: number; yOff: number; delay: number; sc: number; spin: number }[] = [];
  for (let i = 0; i < puffCount; i++) {
    const m = new THREE.Mesh(geos.billowGeo, puffMat);
    m.visible = false;
    group.add(m);
    const a = (i / puffCount) * Math.PI * 2 + rnd(-0.3, 0.3);
    puffs.push({
      mesh: m,
      lat: rnd(-1.45, 1.45) * clampedScale * eSpread,
      ang: a,
      rad: rnd(0.35, isCotton ? 1.85 : 2.15) * clampedScale * eSpread,
      yOff: rnd(0.35, 2.05) * clampedScale,
      delay: (i / puffCount) * (isSand ? 0.28 : 0.24),
      sc: rnd(isCotton ? 0.34 : 0.42, isCotton ? 0.68 : 0.92) * clampedScale * eSize,
      spin: rnd(-2.4, 2.4),
    });
  }

  // Secondary distinctive accents: sleep bubbles / stun sparks / glowing spore caps / fragrant petals
  const accentCount = Math.max(6, Math.min(22, Math.round(12 * eCount)));
  const accentGeo = isStun ? geos.spikeGeo : isSweet ? (geos.sculptedPetalGeo ?? geos.crescentSlashGeo) : geos.microOrbGeo;
  const accents: { mesh: THREE.Mesh; ang: number; rad: number; rise: number; phase: number; sc: number }[] = [];
  for (let i = 0; i < accentCount; i++) {
    const m = new THREE.Mesh(accentGeo, moteMat);
    m.visible = false;
    group.add(m);
    accents.push({
      mesh: m,
      ang: rnd(0, Math.PI * 2),
      rad: rnd(0.25, 2.0) * clampedScale * eSpread,
      rise: rnd(1.2, 2.8) * clampedScale,
      phase: rnd(0, Math.PI * 2),
      sc: (isStun ? rnd(0.14, 0.24) : isSweet ? rnd(0.22, 0.36) : rnd(0.18, 0.34)) * clampedScale * eSize,
    });
  }

  const lightIndex = ctx.claimLight(puffColor, 10 * clampedScale);
  let emitAcc = 0;
  const duration = (isSand ? 1.45 : 2.15) * ctx.styleProfile.durationScale;

  return {
    duration,
    lightIndex,
    update: (dt, age, p) => {
      const fade = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
      puffMat.opacity = fade * (isCotton ? 0.88 : 0.68);
      (moteMat as THREE.MeshLambertMaterial).opacity = fade * 0.92;

      for (const pf of puffs) {
        const lp = (p - pf.delay) / (isSand ? 0.68 : 0.76);
        if (lp < 0 || lp > 1 || fade <= 0.02) {
          pf.mesh.visible = false;
          continue;
        }
        pf.mesh.visible = true;
        if (isSand) {
          const s = easeOutCubic(lp);
          const px = THREE.MathUtils.lerp(from.x, to.x, s) + perpX * pf.lat * s;
          const pz = THREE.MathUtils.lerp(from.z, to.z, s) + perpZ * pf.lat * s;
          const py = ctx.sampleGroundY(px, pz) + 0.26 + Math.sin(lp * Math.PI) * 0.82 * clampedScale;
          pf.mesh.position.set(px, py, pz);
          const sc = pf.sc * (0.45 + 0.78 * Math.sin(lp * Math.PI));
          pf.mesh.scale.set(sc * 1.45, sc * 0.56, sc * 1.32);
          pf.mesh.rotation.y = age * pf.spin;
        } else {
          // Billowing drift from caster muzzle -> swirling enveloping cloud around target!
          const travel = easeOutCubic(Math.min(1, lp * 2.1));
          const swirlA = pf.ang + age * (isCotton ? 0.65 : 1.35) * ctx.castSpinSign;
          const rr = pf.rad * (0.45 + 0.65 * Math.min(1, lp * 1.5));
          const tx = to.x + Math.cos(swirlA) * rr;
          const tz = to.z + Math.sin(swirlA) * rr;
          const bob = Math.sin(age * 2.8 + pf.ang) * 0.22 * clampedScale;
          const ty =
            groundAtTo +
            (isPoisonGas ? 0.35 + pf.yOff * 0.65 : pf.yOff + (isCotton ? -lp * 0.35 : lp * 0.45)) +
            bob;
          pf.mesh.position.set(
            THREE.MathUtils.lerp(muzzle.x, tx, travel),
            THREE.MathUtils.lerp(muzzle.y + 0.3, ty, travel),
            THREE.MathUtils.lerp(muzzle.z, tz, travel),
          );
          pf.mesh.rotation.set(age * 0.8, swirlA, age * pf.spin * 0.4);
          const sc = pf.sc * Math.sin(Math.min(1, lp) * Math.PI) * (isCotton ? 0.95 : 1.15);
          pf.mesh.scale.set(sc * 1.12, sc * (isPoisonGas ? 0.72 : 0.96), sc * 1.08);
        }
      }

      const accReveal = smooth01((p - 0.14) / 0.22);
      for (const ac of accents) {
        ac.mesh.visible = accReveal > 0.04 && fade > 0.02;
        if (!ac.mesh.visible) continue;
        const a = ac.ang + age * (isStun ? 4.8 : 1.4) * ctx.castSpinSign;
        const rr = ac.rad * (isStun ? 0.85 : 0.6 + 0.4 * Math.sin(p * Math.PI));
        const wobble = Math.sin(age * 3.5 + ac.phase) * 0.26 * clampedScale;
        ac.mesh.position.set(
          to.x + Math.cos(a) * rr + wobble,
          groundAtTo + 0.3 + ((age * 0.9 + ac.phase) % 1.0) * ac.rise,
          to.z + Math.sin(a) * rr,
        );
        if (isStun) {
          ac.mesh.rotation.set(age * 11, a, age * 9);
          ac.mesh.scale.set(ac.sc * 0.45 * fade, ac.sc * 2.1 * fade, ac.sc * 0.45 * fade);
        } else if (isSweet) {
          ac.mesh.rotation.set(0.6 + Math.sin(age * 3 + ac.phase) * 0.4, a, age * 2.2);
          ac.mesh.scale.setScalar(ac.sc * accReveal * fade);
        } else {
          // Floating sleep bubbles / spore orbs
          ac.mesh.scale.setScalar(ac.sc * (0.75 + 0.35 * Math.sin(age * 5.2 + ac.phase)) * accReveal * fade);
        }
      }

      emitAcc += dt;
      if (p < 0.78 && emitAcc >= 0.065) {
        emitAcc = 0;
        particles.spawnBurst({
          x: isSand ? THREE.MathUtils.lerp(from.x, to.x, Math.min(1, p * 1.35)) : to.x + rnd(-1.1, 1.1) * clampedScale,
          y: groundAtTo + (isSand ? 0.4 : rnd(0.4, 1.6)),
          z: isSand ? THREE.MathUtils.lerp(from.z, to.z, Math.min(1, p * 1.35)) : to.z + rnd(-1.1, 1.1) * clampedScale,
          kind: isSand
            ? PARTICLE_KIND.EARTH
            : isStun
              ? PARTICLE_KIND.ELECTRIC
              : isPoisonGas
                ? PARTICLE_KIND.POISON
                : isSweet
                  ? PARTICLE_KIND.LEAF
                  : PARTICLE_KIND.STEAM,
          count: isSand ? 6 : 4,
          speedMin: isSand ? 3.2 : 0.6,
          speedMax: isSand ? 8.2 : 2.1,
          dirX: isSand ? dirX : 0,
          dirY: isSand ? 0.25 : 0.6,
          dirZ: isSand ? dirZ : 0,
          upBias: isSand ? 1.3 : isCotton ? 0.55 : 1.75,
          spread: 1.25,
          radiusMin: 0.06,
          radiusMax: 0.14,
          lifeMin: 0.65,
          lifeMax: 1.4,
          palette: [0xffffff, puffColor, puffEmissive, colBright],
        });
      }
      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.3, to.z);
        ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * (isStun || isSleep ? 2.6 : 1.9) * clampedScale;
      }
    },
  };
}

/**
 * 2.2 Spectral Will-o-Wisp Lanterns, Spirit Tether Chains & Phantom Curses (`spectral_wisp_curse`)
 */
export function buildSpectralWispCurseVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const {
    group,
    particles,
    from,
    to,
    muzzle,
    groundAtTo,
    groundAtFrom,
    perpX,
    perpZ,
    scaleBoost,
    colMid,
    skillId,
    geos,
    allocBoltGeo,
    updateBoltGeo,
  } = ctx;

  const idLow = skillId.toLowerCase();
  const isWisp = idLow === 'will_o_wisp' || idLow === 'confuse_ray' || idLow === 'trick_or_treat';
  const isBond = idLow === 'destiny_bond' || idLow === 'grudge' || idLow === 'spite';
  const isCurseNail = idLow === 'curse';
  const isForestCurse = idLow === 'forests_curse';
  const isPumpkin = idLow === 'trick_or_treat';

  const eCount = Math.max(0.25, Math.min(4.0, ctx.entityCountMult ?? 1.0));
  const eDensity = Math.max(0.3, Math.min(3.5, ctx.entityDensityMult ?? 1.0));
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const eSpread = 1 / Math.sqrt(eDensity);
  const clampedScale = Math.min(2.05, scaleBoost);

  const wispCoreHex = isPumpkin ? 0xffedd5 : isForestCurse ? 0xd8f5a2 : isCurseNail ? 0xf5d0fe : 0xe0f7ff;
  const wispHaloHex = isPumpkin ? 0xf97316 : isForestCurse ? 0x40c057 : isCurseNail ? 0xc026d3 : colMid;
  const wispDeepHex = isPumpkin ? 0x7c2d12 : isForestCurse ? 0x1b4332 : 0x3b0764;

  const coreMat = makeMatLitEnergy(ctx, wispCoreHex, 0.96, false);
  const haloMat = makeMatLitEnergy(ctx, wispHaloHex, 0.78, false);
  const darkMat = ctx.makeLambertMat(wispDeepHex, wispHaloHex, 0.42, 0.9);
  const tetherMat = makeMatLitEnergy(ctx, wispHaloHex, 0.86, false);

  // Orbiting 3D spectral spirit flames (each with core orb + upward flame crown + curved tail ribbon!)
  const wispCount = Math.max(3, Math.min(12, Math.round((isWisp ? 6 : 4) * eCount)));
  interface WispOrb {
    core: THREE.Mesh;
    crown: THREE.Mesh;
    tailGeo: THREE.BufferGeometry;
    tailMesh: THREE.Mesh;
    pts: THREE.Vector3[];
    rads: number[];
    phase: number;
    rad: number;
    yBase: number;
    speed: number;
  }
  const wisps: WispOrb[] = [];
  for (let i = 0; i < wispCount; i++) {
    const core = new THREE.Mesh(geos.microOrbGeo, coreMat);
    const crown = new THREE.Mesh(geos.spikeGeo, haloMat);
    const tailGeo = allocBoltGeo(8, 4);
    const tailMesh = new THREE.Mesh(tailGeo, haloMat);
    group.add(core, crown, tailMesh);
    wisps.push({
      core,
      crown,
      tailGeo,
      tailMesh,
      pts: Array.from({ length: 8 }, () => new THREE.Vector3()),
      rads: new Array<number>(8).fill(0.06),
      phase: (i / wispCount) * Math.PI * 2,
      rad: (isWisp ? 1.45 : 1.75) * clampedScale * eSpread,
      yBase: (0.75 + (i % 3) * 0.42) * clampedScale,
      speed: (isWisp ? 3.4 : 2.2) * (i % 2 === 0 ? 1 : -0.85),
    });
  }

  // Spectral spirit tether chains (`destiny_bond` / `grudge` / `spite`) OR giant Curse Nail (`curse`) OR Eerie Phantom Eyes (`nightmare`)
  const tetherGeo = isBond || isForestCurse ? allocBoltGeo(14, 5) : null;
  const tetherMesh = tetherGeo ? new THREE.Mesh(tetherGeo, tetherMat) : null;
  const tetherPts = tetherGeo ? Array.from({ length: 14 }, () => new THREE.Vector3()) : [];
  const tetherRads = tetherGeo ? new Array<number>(14).fill(0.07) : [];
  if (tetherMesh) group.add(tetherMesh);

  const curseNail = isCurseNail ? new THREE.Mesh(geos.spikeGeo, darkMat) : null;
  if (curseNail) group.add(curseNail);

  // Twin glowing phantom eyes for `nightmare` / `memento` / `spite`
  const hasEyes = !isWisp && !isCurseNail && !isForestCurse;
  const eyeMat = makeMatLitEnergy(ctx, 0xf43f5e, 0.96, false);
  const leftEye = hasEyes ? new THREE.Mesh(geos.beveledBladeGeo ?? geos.crescentSlashGeo, eyeMat) : null;
  const rightEye = hasEyes ? new THREE.Mesh(geos.beveledBladeGeo ?? geos.crescentSlashGeo, eyeMat) : null;
  if (leftEye && rightEye) group.add(leftEye, rightEye);

  const anchor = isBond ? from : to;
  const anchorY = isBond ? groundAtFrom : groundAtTo;
  const lightIndex = ctx.claimLight(wispHaloHex, 11 * clampedScale);
  let emitAcc = 0;
  const duration = 2.25 * ctx.styleProfile.durationScale;

  return {
    duration,
    lightIndex,
    update: (dt, age, p) => {
      const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
      const launch = easeOutCubic(Math.min(1, p / 0.28));
      coreMat.opacity = fade * 0.96;
      haloMat.opacity = fade * 0.72;
      darkMat.opacity = fade * 0.9;
      tetherMat.opacity = fade * 0.84;
      eyeMat.opacity = fade * Math.sin(Math.min(1, p / 0.85) * Math.PI);

      for (const w of wisps) {
        const ang = w.phase + age * w.speed * ctx.castSpinSign;
        const rr = w.rad * (isWisp ? 0.55 + 0.55 * Math.sin(p * Math.PI) : 0.85 + 0.25 * Math.sin(age * 3 + w.phase));
        const ox = Math.cos(ang) * rr;
        const oz = Math.sin(ang) * rr;
        const oy = w.yBase + Math.sin(age * 4.5 + w.phase) * 0.34 * clampedScale;

        const wx = isWisp ? THREE.MathUtils.lerp(muzzle.x, to.x + ox, launch) : anchor.x + ox;
        const wy = isWisp
          ? THREE.MathUtils.lerp(muzzle.y + 0.2, groundAtTo + oy, launch) + Math.sin(launch * Math.PI) * 0.65 * clampedScale
          : anchorY + oy;
        const wz = isWisp ? THREE.MathUtils.lerp(muzzle.z, to.z + oz, launch) : anchor.z + oz;

        w.core.position.set(wx, wy, wz);
        const pulse = (0.7 + 0.35 * Math.sin(age * 11 + w.phase)) * clampedScale * eSize * fade;
        w.core.scale.setScalar(0.55 * pulse);

        w.crown.position.set(wx, wy + 0.26 * clampedScale * eSize, wz);
        w.crown.rotation.set(Math.sin(age * 8 + w.phase) * 0.16, ang, Math.cos(age * 7 + w.phase) * 0.16);
        w.crown.scale.set(0.24 * pulse, 0.78 * pulse, 0.24 * pulse);

        // Flowing spectral flame tail curving behind orb
        for (let k = 0; k < w.pts.length; k++) {
          const lag = k * 0.11;
          const la = ang - lag * w.speed * ctx.castSpinSign;
          const lr = rr * (1 - k * 0.04);
          w.pts[k].set(
            (isWisp ? THREE.MathUtils.lerp(muzzle.x, to.x, launch) : anchor.x) + Math.cos(la) * lr,
            (isWisp ? THREE.MathUtils.lerp(muzzle.y, groundAtTo, launch) : anchorY) +
              w.yBase +
              Math.sin((age - lag * 0.35) * 4.5 + w.phase) * 0.34 * clampedScale +
              k * 0.06 * clampedScale,
            (isWisp ? THREE.MathUtils.lerp(muzzle.z, to.z, launch) : anchor.z) + Math.sin(la) * lr,
          );
          w.rads[k] = 0.095 * (1 - k / w.pts.length) * clampedScale * eSize * fade;
        }
        updateBoltGeo(w.tailGeo, w.pts, w.rads, 4);
      }

      if (tetherGeo && tetherMesh) {
        const reach = easeOutCubic(Math.min(1, p / 0.32));
        for (let k = 0; k < tetherPts.length; k++) {
          const u = (k / (tetherPts.length - 1)) * reach;
          const wave = Math.sin(u * 12.0 - age * 10.0) * 0.36 * clampedScale * Math.sin(u * Math.PI);
          tetherPts[k].set(
            THREE.MathUtils.lerp(from.x, to.x, u) + perpX * wave,
            THREE.MathUtils.lerp(groundAtFrom + 1.0, groundAtTo + 1.0, u) + Math.cos(u * 8 - age * 7) * 0.28 * clampedScale,
            THREE.MathUtils.lerp(from.z, to.z, u) + perpZ * wave,
          );
          tetherRads[k] = (0.045 + 0.045 * Math.abs(Math.sin(u * 18 - age * 12))) * clampedScale * eSize * fade;
        }
        updateBoltGeo(tetherGeo, tetherPts, tetherRads, 5);
      }

      if (curseNail) {
        const strike = easeOutCubic(Math.min(1, Math.max(0, (p - 0.14) / 0.22)));
        curseNail.position.set(to.x, groundAtTo + 2.85 * clampedScale - strike * 1.95 * clampedScale, to.z);
        curseNail.rotation.set(Math.PI, age * 1.4, 0.12);
        curseNail.scale.set(0.32 * clampedScale * eSize * fade, 1.85 * clampedScale * eSize * fade, 0.32 * clampedScale * eSize * fade);
      }

      if (leftEye && rightEye) {
        const eyeY = anchorY + 2.25 * clampedScale + Math.sin(age * 3.0) * 0.15;
        const eyeSep = 0.48 * clampedScale * eSize;
        leftEye.position.set(anchor.x - perpX * eyeSep, eyeY, anchor.z - perpZ * eyeSep);
        rightEye.position.set(anchor.x + perpX * eyeSep, eyeY, anchor.z + perpZ * eyeSep);
        leftEye.rotation.set(0, ctx.yaw + 0.18, 0.22);
        rightEye.rotation.set(0, ctx.yaw - 0.18, -0.22);
        const es = 0.42 * clampedScale * eSize * (0.85 + 0.18 * Math.sin(age * 9));
        leftEye.scale.set(es, es * 0.55, es);
        rightEye.scale.set(es, es * 0.55, es);
      }

      emitAcc += dt;
      if (p < 0.8 && emitAcc >= 0.075) {
        emitAcc = 0;
        particles.spawnBurst({
          x: anchor.x + rnd(-1.1, 1.1) * clampedScale,
          y: anchorY + rnd(0.5, 1.7) * clampedScale,
          z: anchor.z + rnd(-1.1, 1.1) * clampedScale,
          kind: isWisp ? PARTICLE_KIND.FIRE : PARTICLE_KIND.STEAM,
          count: 3,
          speedMin: 0.7,
          speedMax: 2.2,
          upBias: 2.2,
          spread: 0.95,
          radiusMin: 0.07,
          radiusMax: 0.15,
          lifeMin: 0.65,
          lifeMax: 1.35,
          palette: [wispCoreHex, wispHaloHex, wispDeepHex],
        });
      }
      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(anchor.x, anchorY + 1.5, anchor.z);
        ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.1 * clampedScale;
      }
    },
  };
}

/**
 * 2.3 Directional 3D Acoustic Sound-Wave Rings & Floating 3D Musical Notes (`acoustic_status_wave`)
 */
export function buildAcousticStatusWaveVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const {
    group,
    particles,
    muzzle,
    to,
    groundAtTo,
    dirX,
    dirZ,
    perpX,
    perpZ,
    yaw,
    scaleBoost,
    colBright,
    colMid,
    colDeep,
    skillId,
    geos,
    allocBoltGeo,
    updateBoltGeo,
  } = ctx;

  const idLow = skillId.toLowerCase();
  const isMelodic = idLow === 'sing' || idLow === 'grass_whistle' || idLow === 'perish_song' || idLow === 'sleep_talk';
  const isPerish = idLow === 'perish_song';
  const isHarsh = idLow === 'screech' || idLow === 'supersonic' || idLow === 'metal_sound';

  const eCount = Math.max(0.25, Math.min(4.0, ctx.entityCountMult ?? 1.0));
  const eDensity = Math.max(0.3, Math.min(3.5, ctx.entityDensityMult ?? 1.0));
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const eSpread = 1 / Math.sqrt(eDensity);
  const clampedScale = Math.min(2.05, scaleBoost);

  const ringColor = isPerish ? 0xc084fc : isMelodic ? 0xff85c0 : isHarsh ? 0x67e8f9 : 0xffb703;
  const ringMat = makeMatLitEnergy(ctx, ringColor, 0.9, false);
  const noteMat = makeMatGlossy(ctx, isPerish ? 0xe9d5ff : 0xffffff, ringColor, 0.55, 110, 0xffffff, 0.96);

  // Expanding directional 3D sound-wave hoops traveling from muzzle -> target!
  const ringCount = Math.max(3, Math.min(9, Math.round(5 * eCount)));
  const ringPtsCount = 21;
  interface SoundRing {
    geo: THREE.BufferGeometry;
    mesh: THREE.Mesh;
    pts: THREE.Vector3[];
    rads: number[];
    delay: number;
  }
  const rings: SoundRing[] = [];
  for (let i = 0; i < ringCount; i++) {
    const geo = allocBoltGeo(ringPtsCount, 4);
    const mesh = new THREE.Mesh(geo, ringMat);
    mesh.visible = false;
    group.add(mesh);
    rings.push({
      geo,
      mesh,
      pts: Array.from({ length: ringPtsCount }, () => new THREE.Vector3()),
      rads: new Array<number>(ringPtsCount).fill(0.05),
      delay: (i / ringCount) * 0.42,
    });
  }

  // Floating sculpted 3D eighth-notes (note head + vertical stem + pennant flag!) for melodic songs
  const noteCount = isMelodic ? Math.max(4, Math.min(12, Math.round(6 * eCount))) : 0;
  const notes: { root: THREE.Group; delay: number; lat: number; yArch: number; phase: number }[] = [];
  for (let i = 0; i < noteCount; i++) {
    const root = new THREE.Group();
    const head = new THREE.Mesh(geos.microOrbGeo, noteMat);
    head.scale.set(0.65, 0.48, 0.5);
    const stem = new THREE.Mesh(geos.unitCylGeo, noteMat);
    stem.position.set(0.14, 0.34, 0);
    stem.scale.set(0.045, 0.62, 0.045);
    const flag = new THREE.Mesh(geos.sculptedPetalGeo ?? geos.crescentSlashGeo, noteMat);
    flag.position.set(0.28, 0.56, 0);
    flag.rotation.set(0, 0, -0.5);
    flag.scale.set(0.26, 0.24, 0.14);
    root.add(head, stem, flag);
    root.visible = false;
    group.add(root);
    notes.push({
      root,
      delay: (i / Math.max(1, noteCount)) * 0.46,
      lat: rnd(-1.15, 1.15) * clampedScale * eSpread,
      yArch: rnd(0.45, 1.45) * clampedScale,
      phase: rnd(0, Math.PI * 2),
    });
  }

  const lightIndex = ctx.claimLight(ringColor, 10 * clampedScale);
  let emitAcc = 0;
  const duration = 2.0 * ctx.styleProfile.durationScale;

  return {
    duration,
    lightIndex,
    update: (dt, age, p) => {
      const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
      ringMat.opacity = fade * 0.88;
      (noteMat as THREE.MeshLambertMaterial).opacity = fade * 0.96;

      for (let i = 0; i < rings.length; i++) {
        const rg = rings[i];
        const lp = (p - rg.delay) / 0.58;
        if (lp < 0 || lp > 1 || fade <= 0.02) {
          rg.mesh.visible = false;
          continue;
        }
        rg.mesh.visible = true;
        const s = easeOutCubic(lp);
        const cx = THREE.MathUtils.lerp(muzzle.x, to.x + dirX * 0.75 * clampedScale, s);
        const cy = THREE.MathUtils.lerp(muzzle.y + 0.1, groundAtTo + 1.1, s);
        const cz = THREE.MathUtils.lerp(muzzle.z, to.z + dirZ * 0.75 * clampedScale, s);
        const ringR = (0.32 + s * 1.95) * clampedScale * eSpread;
        const env = Math.sin(lp * Math.PI);

        for (let k = 0; k < ringPtsCount; k++) {
          const theta = (k / (ringPtsCount - 1)) * Math.PI * 2;
          // Harsh moves (`screech`/`supersonic`/`metal_sound`) get jagged high-freq ultrasonic teeth!
          const tooth = isHarsh ? 1 + 0.18 * Math.sin(theta * 9 + age * 28) : 1 + 0.04 * Math.sin(theta * 4 + age * 8);
          const rr = ringR * tooth;
          const ca = Math.cos(theta);
          const sa = Math.sin(theta);
          rg.pts[k].set(cx + perpX * ca * rr, cy + sa * rr, cz + perpZ * ca * rr);
          rg.rads[k] = (isHarsh ? 0.042 : 0.056) * clampedScale * eSize * env;
        }
        updateBoltGeo(rg.geo, rg.pts, rg.rads, 4);
      }

      for (const nt of notes) {
        const lp = (p - nt.delay) / 0.62;
        if (lp < 0 || lp > 1 || fade <= 0.02) {
          nt.root.visible = false;
          continue;
        }
        nt.root.visible = true;
        const s = easeOutCubic(lp);
        const px = THREE.MathUtils.lerp(muzzle.x, to.x, s) + perpX * (nt.lat * s + Math.sin(age * 5 + nt.phase) * 0.25);
        const pz = THREE.MathUtils.lerp(muzzle.z, to.z, s) + perpZ * (nt.lat * s + Math.sin(age * 5 + nt.phase) * 0.25);
        const py = THREE.MathUtils.lerp(muzzle.y + 0.2, groundAtTo + 0.9, s) + Math.sin(lp * Math.PI) * nt.yArch;
        nt.root.position.set(px, py, pz);
        nt.root.rotation.set(0, yaw + Math.sin(age * 4 + nt.phase) * 0.35, Math.sin(age * 6 + nt.phase) * 0.25);
        nt.root.scale.setScalar(0.85 * clampedScale * eSize * Math.sin(lp * Math.PI));
      }

      emitAcc += dt;
      if (p < 0.78 && emitAcc >= 0.08) {
        emitAcc = 0;
        particles.spawnBurst({
          x: THREE.MathUtils.lerp(muzzle.x, to.x, Math.min(1, p * 1.2)),
          y: groundAtTo + 1.0,
          z: THREE.MathUtils.lerp(muzzle.z, to.z, Math.min(1, p * 1.2)),
          kind: PARTICLE_KIND.ENERGY,
          count: 3,
          speedMin: 1.4,
          speedMax: 3.6,
          dirX,
          dirY: 0.2,
          dirZ,
          upBias: 1.2,
          spread: 1.1,
          radiusMin: 0.06,
          radiusMax: 0.12,
          lifeMin: 0.45,
          lifeMax: 0.95,
          palette: [0xffffff, ringColor, colBright, colMid, colDeep],
        });
      }
      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.2, to.z);
        ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 2.5 * clampedScale;
      }
    },
  };
}

/**
 * 2.4 Predator Gaze Flares, Targeting Lock-On Reticle, Flash Starburst & Theatre Spotlight (`gaze_intimidate_lock`)
 */
export function buildGazeIntimidateLockVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const {
    group,
    particles,
    from,
    to,
    muzzle,
    groundAtTo,
    groundAtFrom,
    perpX,
    perpZ,
    yaw,
    scaleBoost,
    skillId,
    geos,
    allocBoltGeo,
    updateBoltGeo,
  } = ctx;

  const idLow = skillId.toLowerCase();
  const isSpotlight = idLow === 'spotlight';
  const isFlash = idLow === 'flash';
  const isReticle =
    idLow === 'lock_on' ||
    idLow === 'mind_reader' ||
    idLow === 'laser_focus' ||
    idLow === 'foresight' ||
    idLow === 'odor_sleuth' ||
    idLow === 'miracle_eye';
  const isTears = idLow === 'fake_tears' || idLow === 'tearful_look' || idLow === 'baby_doll_eyes';

  const eCount = Math.max(0.25, Math.min(4.0, ctx.entityCountMult ?? 1.0));
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const clampedScale = Math.min(2.05, scaleBoost);

  const mainColor = isSpotlight
    ? 0xfff9db
    : isFlash
      ? 0xffffff
      : isReticle
        ? 0x22d3ee
        : isTears
          ? 0x7dd3fc
          : 0xff4d6d;
  const subColor = isSpotlight ? 0xffd43b : isReticle ? 0xf43f5e : isTears ? 0xe0f2fe : 0xffb703;
  const mainMat = makeMatLitEnergy(ctx, mainColor, 0.94, false);
  const subMat = makeMatLitEnergy(ctx, subColor, 0.88, false);

  const lightIndex = ctx.claimLight(mainColor, 13 * clampedScale);
  let emitAcc = 0;

  // VARIANT A: `spotlight` — translucent theatrical golden stage light cone + crisp ground ring halo (keeps Pokémon inside 100% readable!)
  if (isSpotlight) {
    const coneMat = makeMatLitEnergy(ctx, 0xffe875, 0.14, true);
    coneMat.side = THREE.FrontSide;
    coneMat.depthWrite = false;
    const beamCone = new THREE.Mesh(geos.taperedCylGeo, coneMat);
    beamCone.name = 'Spotlight_GodRayCone';
    beamCone.userData.pixelStyleAlwaysNative = true;
    const groundRingGeo = allocBoltGeo(25, 4);
    const groundRing = new THREE.Mesh(groundRingGeo, subMat);
    const groundPts = Array.from({ length: 25 }, () => new THREE.Vector3());
    const groundRads = new Array<number>(25).fill(0.06);
    group.add(beamCone, groundRing);
    const duration = 2.4 * ctx.styleProfile.durationScale;
    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        const snap = easeOutCubic(Math.min(1, p / 0.14));
        const fade = p > 0.8 ? Math.max(0, 1 - (p - 0.8) / 0.2) : 1;
        coneMat.opacity = fade * 0.16;
        subMat.opacity = fade * 0.92;
        const beamH = 11.5 * clampedScale;
        const baseR = 1.95 * clampedScale * eSize * snap;
        beamCone.position.set(to.x, groundAtTo + beamH * 0.5, to.z);
        beamCone.scale.set(baseR, beamH, baseR);
        for (let k = 0; k < 25; k++) {
          const theta = (k / 24) * Math.PI * 2 + age * 1.4;
          groundPts[k].set(to.x + Math.cos(theta) * baseR, groundAtTo + 0.1, to.z + Math.sin(theta) * baseR);
          groundRads[k] = 0.068 * clampedScale * eSize * fade;
        }
        updateBoltGeo(groundRingGeo, groundPts, groundRads, 4);
        emitAcc += dt;
        if (p < 0.82 && emitAcc >= 0.08) {
          emitAcc = 0;
          particles.spawnBurst({
            x: to.x + rnd(-1.1, 1.1) * clampedScale,
            y: groundAtTo + rnd(0.5, 4.5) * clampedScale,
            z: to.z + rnd(-1.1, 1.1) * clampedScale,
            kind: PARTICLE_KIND.ENERGY,
            count: 3,
            speedMin: 0.4,
            speedMax: 1.2,
            upBias: 0.8,
            spread: 0.8,
            radiusMin: 0.05,
            radiusMax: 0.1,
            lifeMin: 0.7,
            lifeMax: 1.4,
            palette: [0xffffff, 0xfff3bf, 0xffd43b],
          });
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 2.4, to.z);
          ctx.lights[lightIndex].intensity = snap * fade * 3.8 * clampedScale;
        }
      },
    };
  }

  // VARIANT B: `flash` — blinding crisp multi-ray lens-flare starburst!
  if (isFlash) {
    const rayCount = Math.max(6, Math.min(18, Math.round(10 * eCount)));
    const rays: { mesh: THREE.Mesh; ax: number; ay: number; az: number; len: number }[] = [];
    for (let i = 0; i < rayCount; i++) {
      const m = new THREE.Mesh(geos.spikeGeo, i % 2 === 0 ? mainMat : subMat);
      group.add(m);
      rays.push({
        mesh: m,
        ax: rnd(-Math.PI, Math.PI),
        ay: (i / rayCount) * Math.PI * 2,
        az: rnd(-Math.PI, Math.PI),
        len: rnd(2.2, 4.2) * clampedScale * eSize,
      });
    }
    const core = new THREE.Mesh(geos.microOrbGeo, mainMat);
    group.add(core);
    const duration = 1.35 * ctx.styleProfile.durationScale;
    return {
      duration,
      lightIndex,
      update: (_dt, age, p) => {
        const flash = p < 0.25 ? easeOutCubic(p / 0.25) : Math.max(0, 1 - (p - 0.25) / 0.75);
        mainMat.opacity = flash;
        subMat.opacity = flash * 0.85;
        const cx = THREE.MathUtils.lerp(from.x, to.x, 0.35);
        const cy = groundAtFrom + 1.35 * clampedScale;
        const cz = THREE.MathUtils.lerp(from.z, to.z, 0.35);
        core.position.set(cx, cy, cz);
        core.scale.setScalar((0.6 + flash * 1.9) * clampedScale * eSize);
        for (const r of rays) {
          r.mesh.position.set(cx, cy, cz);
          r.mesh.rotation.set(r.ax + age * 0.6, r.ay + age * 1.1, r.az);
          r.mesh.scale.set(0.14 * clampedScale * eSize * flash, r.len * flash, 0.14 * clampedScale * eSize * flash);
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(cx, cy, cz);
          ctx.lights[lightIndex].intensity = flash * 5.2 * clampedScale;
        }
      },
    };
  }

  // VARIANT C: Holographic 3D Targeting Lock-On Reticle (`lock_on` / `mind_reader` / `laser_focus` / `foresight` / `miracle_eye`)
  if (isReticle) {
    const ringGeo = allocBoltGeo(25, 4);
    const ringMesh = new THREE.Mesh(ringGeo, mainMat);
    const ringPts = Array.from({ length: 25 }, () => new THREE.Vector3());
    const ringRads = new Array<number>(25).fill(0.04);
    const scanGeo = allocBoltGeo(8, 4);
    const scanMesh = new THREE.Mesh(scanGeo, subMat);
    const scanPts = Array.from({ length: 8 }, () => new THREE.Vector3());
    const scanRads = new Array<number>(8).fill(0.03);
    group.add(ringMesh, scanMesh);

    const ticks: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const t = new THREE.Mesh(geos.unitCylGeo, subMat);
      group.add(t);
      ticks.push(t);
    }

    const duration = 1.9 * ctx.styleProfile.durationScale;
    return {
      duration,
      lightIndex,
      update: (_dt, age, p) => {
        const lockSnap = easeOutCubic(Math.min(1, p / 0.36));
        const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
        mainMat.opacity = fade * 0.94;
        subMat.opacity = fade * 0.9;

        const rCur = (2.4 - lockSnap * 1.25) * clampedScale * eSize;
        const spin = age * (3.6 - lockSnap * 2.4) * ctx.castSpinSign;
        const cy = groundAtTo + 1.15 * clampedScale;
        for (let k = 0; k < ringPts.length; k++) {
          const theta = (k / (ringPts.length - 1)) * Math.PI * 2 + spin;
          ringPts[k].set(to.x + perpX * Math.cos(theta) * rCur, cy + Math.sin(theta) * rCur, to.z + perpZ * Math.cos(theta) * rCur);
          ringRads[k] = 0.042 * clampedScale * eSize * fade;
        }
        updateBoltGeo(ringGeo, ringPts, ringRads, 4);

        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) * 0.5 + spin;
          const inner = rCur * 0.65;
          const outer = rCur * 1.18;
          const ca = Math.cos(a);
          const sa = Math.sin(a);
          TMP_POS.set(to.x + perpX * ca * inner, cy + sa * inner, to.z + perpZ * ca * inner);
          TMP_CASTER.set(to.x + perpX * ca * outer, cy + sa * outer, to.z + perpZ * ca * outer);
          ctx.orientSegmentBetween(ticks[i], TMP_POS, TMP_CASTER, 0.052 * clampedScale * eSize * fade);
        }

        // Laser scan line from caster muzzle -> reticle center
        const scanVis = p < 0.65 ? Math.sin((p / 0.65) * Math.PI) : 0;
        scanMesh.visible = scanVis > 0.02;
        if (scanMesh.visible) {
          for (let k = 0; k < scanPts.length; k++) {
            const u = k / (scanPts.length - 1);
            scanPts[k].set(
              THREE.MathUtils.lerp(muzzle.x, to.x, u),
              THREE.MathUtils.lerp(muzzle.y + 0.15, cy, u),
              THREE.MathUtils.lerp(muzzle.z, to.z, u),
            );
            scanRads[k] = 0.028 * clampedScale * scanVis;
          }
          updateBoltGeo(scanGeo, scanPts, scanRads, 4);
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, cy, to.z);
          ctx.lights[lightIndex].intensity = fade * 2.5 * clampedScale;
        }
      },
    };
  }

  // VARIANT D: Tears (`fake_tears`/`tearful_look`/`baby_doll_eyes`) OR Predator Gaze Beams (`leer`/`glare`/`mean_look`/`scary_face`/`block`)
  const tearMat = makeMatGlossy(ctx, 0xbae6fd, 0x38bdf8, 0.45, 130, 0xffffff, 0.94);
  if (isTears) {
    const dropCount = Math.max(8, Math.min(24, Math.round(14 * eCount)));
    const drops: { mesh: THREE.Mesh; side: number; delay: number; spd: number; spread: number; sc: number }[] = [];
    for (let i = 0; i < dropCount; i++) {
      const m = new THREE.Mesh(geos.microOrbGeo, tearMat);
      m.visible = false;
      group.add(m);
      drops.push({
        mesh: m,
        side: i % 2 === 0 ? 1 : -1,
        delay: (i / dropCount) * 0.48,
        spd: rnd(1.3, 2.3) * clampedScale,
        spread: rnd(-0.45, 0.45) * clampedScale,
        sc: rnd(0.24, 0.42) * clampedScale * eSize,
      });
    }
    const duration = 1.85 * ctx.styleProfile.durationScale;
    return {
      duration,
      lightIndex,
      update: (_dt, _age, p) => {
        const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
        (tearMat as THREE.MeshLambertMaterial).opacity = fade * 0.94;
        for (const d of drops) {
          const lp = (p - d.delay) / 0.54;
          if (lp < 0 || lp > 1 || fade <= 0.02) {
            d.mesh.visible = false;
            continue;
          }
          d.mesh.visible = true;
          const arcY = Math.sin(lp * Math.PI) * 1.35 * clampedScale - lp * lp * 0.45 * clampedScale;
          const out = lp * d.spd;
          d.mesh.position.set(
            from.x + perpX * d.side * (0.35 + out) + ctx.dirX * (0.25 + d.spread),
            Math.max(groundAtFrom + 0.14, groundAtFrom + 1.15 * clampedScale + arcY),
            from.z + perpZ * d.side * (0.35 + out) + ctx.dirZ * (0.25 + d.spread),
          );
          d.mesh.scale.set(d.sc * fade, d.sc * 1.35 * fade, d.sc * fade);
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(from.x, groundAtFrom + 1.3, from.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 2.2 * clampedScale;
        }
      },
    };
  }

  // Predator Gaze: Twin blazing crimson/gold eye-flares + twin sharp eye-glint beams locking onto target!
  const beamLGeo = allocBoltGeo(8, 4);
  const beamRGeo = allocBoltGeo(8, 4);
  const beamL = new THREE.Mesh(beamLGeo, mainMat);
  const beamR = new THREE.Mesh(beamRGeo, mainMat);
  const eyeL = new THREE.Mesh(geos.beveledBladeGeo ?? geos.crescentSlashGeo, subMat);
  const eyeR = new THREE.Mesh(geos.beveledBladeGeo ?? geos.crescentSlashGeo, subMat);
  const ptsL = Array.from({ length: 8 }, () => new THREE.Vector3());
  const ptsR = Array.from({ length: 8 }, () => new THREE.Vector3());
  const rads = new Array<number>(8).fill(0.05);
  group.add(beamL, beamR, eyeL, eyeR);

  const duration = 1.75 * ctx.styleProfile.durationScale;
  return {
    duration,
    lightIndex,
    update: (_dt, age, p) => {
      const snap = easeOutCubic(Math.min(1, p / 0.2));
      const fade = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
      mainMat.opacity = fade * 0.94;
      subMat.opacity = fade * 0.96;

      const eyeSep = 0.42 * clampedScale * eSize;
      const eyeY = groundAtTo + 1.75 * clampedScale;
      eyeL.position.set(to.x - perpX * eyeSep, eyeY, to.z - perpZ * eyeSep);
      eyeR.position.set(to.x + perpX * eyeSep, eyeY, to.z + perpZ * eyeSep);
      eyeL.rotation.set(0, yaw + 0.12, 0.28);
      eyeR.rotation.set(0, yaw - 0.12, -0.28);
      const pulse = (0.78 + 0.26 * Math.sin(age * 16)) * clampedScale * eSize * snap * fade;
      eyeL.scale.set(0.68 * pulse, 0.36 * pulse, 0.5 * pulse);
      eyeR.scale.set(0.68 * pulse, 0.36 * pulse, 0.5 * pulse);

      const srcSep = 0.22 * clampedScale;
      for (let k = 0; k < 8; k++) {
        const u = (k / 7) * snap;
        ptsL[k].set(
          THREE.MathUtils.lerp(muzzle.x - perpX * srcSep, to.x - perpX * eyeSep * 0.65, u),
          THREE.MathUtils.lerp(muzzle.y + 0.22, groundAtTo + 1.15 * clampedScale, u),
          THREE.MathUtils.lerp(muzzle.z - perpZ * srcSep, to.z - perpZ * eyeSep * 0.65, u),
        );
        ptsR[k].set(
          THREE.MathUtils.lerp(muzzle.x + perpX * srcSep, to.x + perpX * eyeSep * 0.65, u),
          THREE.MathUtils.lerp(muzzle.y + 0.22, groundAtTo + 1.15 * clampedScale, u),
          THREE.MathUtils.lerp(muzzle.z + perpZ * srcSep, to.z + perpZ * eyeSep * 0.65, u),
        );
        rads[k] = 0.048 * (1 - u * 0.45) * clampedScale * eSize * fade;
      }
      updateBoltGeo(beamLGeo, ptsL, rads, 4);
      updateBoltGeo(beamRGeo, ptsR, rads, 4);

      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(to.x, eyeY, to.z);
        ctx.lights[lightIndex].intensity = snap * fade * 3.0 * clampedScale;
      }
    },
  };
}

/**
 * 2.5 Charm / Attract / Kiss / Decorate — Floating 3D Faceted Rose Hearts & Sparkles (`charm_heart_aura`)
 */
export function buildCharmHeartAuraVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, muzzle, to, groundAtTo, perpX, perpZ, yaw, scaleBoost, geos } = ctx;

  const eCount = Math.max(0.25, Math.min(4.0, ctx.entityCountMult ?? 1.0));
  const eDensity = Math.max(0.3, Math.min(3.5, ctx.entityDensityMult ?? 1.0));
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const eSpread = 1 / Math.sqrt(eDensity);
  const clampedScale = Math.min(2.0, scaleBoost);

  const pinkMat = makeMatGlossy(ctx, 0xff6b9d, 0xf06595, 0.48, 120, 0xffffff, 0.96);
  const goldMat = makeMatGlossy(ctx, 0xffd6e7, 0xff85c0, 0.55, 130, 0xffffff, 0.94);

  // Build crisp twin-lobe 3D hearts out of shared microOrbGeo + inverted spikeGeo tip (ZERO extra geometry allocs!)
  const heartCount = Math.max(5, Math.min(18, Math.round(9 * eCount)));
  const hearts: { root: THREE.Group; delay: number; ang: number; rad: number; rise: number; sc: number; phase: number }[] = [];
  for (let i = 0; i < heartCount; i++) {
    const root = new THREE.Group();
    const mat = i % 3 === 0 ? goldMat : pinkMat;
    const lobeL = new THREE.Mesh(geos.microOrbGeo, mat);
    lobeL.position.set(-0.15, 0.14, 0);
    lobeL.scale.set(0.68, 0.68, 0.46);
    const lobeR = new THREE.Mesh(geos.microOrbGeo, mat);
    lobeR.position.set(0.15, 0.14, 0);
    lobeR.scale.set(0.68, 0.68, 0.46);
    const tip = new THREE.Mesh(geos.spikeGeo, mat);
    tip.position.set(0, -0.14, 0);
    tip.rotation.set(Math.PI, 0, 0);
    tip.scale.set(0.34, 0.44, 0.2);
    root.add(lobeL, lobeR, tip);
    root.visible = false;
    group.add(root);
    hearts.push({
      root,
      delay: (i / heartCount) * 0.42,
      ang: (i / heartCount) * Math.PI * 2,
      rad: rnd(0.45, 1.85) * clampedScale * eSpread,
      rise: rnd(1.5, 3.0) * clampedScale,
      sc: rnd(0.62, 1.08) * clampedScale * eSize,
      phase: rnd(0, Math.PI * 2),
    });
  }

  const lightIndex = ctx.claimLight(0xff85c0, 10 * clampedScale);
  let emitAcc = 0;
  const duration = 2.05 * ctx.styleProfile.durationScale;

  return {
    duration,
    lightIndex,
    update: (dt, age, p) => {
      const fade = p > 0.76 ? Math.max(0, 1 - (p - 0.76) / 0.24) : 1;
      (pinkMat as THREE.MeshLambertMaterial).opacity = fade * 0.96;
      (goldMat as THREE.MeshLambertMaterial).opacity = fade * 0.94;

      for (const h of hearts) {
        const lp = (p - h.delay) / 0.62;
        if (lp < 0 || lp > 1 || fade <= 0.02) {
          h.root.visible = false;
          continue;
        }
        h.root.visible = true;
        const travel = easeOutCubic(Math.min(1, lp * 1.65));
        const a = h.ang + age * 2.2 * ctx.castSpinSign;
        const tx = to.x + Math.cos(a) * h.rad;
        const tz = to.z + Math.sin(a) * h.rad;
        h.root.position.set(
          THREE.MathUtils.lerp(muzzle.x, tx, travel) + perpX * Math.sin(age * 4 + h.phase) * 0.16,
          THREE.MathUtils.lerp(muzzle.y + 0.15, groundAtTo + 0.45 + lp * h.rise, travel),
          THREE.MathUtils.lerp(muzzle.z, tz, travel) + perpZ * Math.sin(age * 4 + h.phase) * 0.16,
        );
        h.root.rotation.set(0, yaw + Math.sin(age * 3.5 + h.phase) * 0.45, Math.sin(age * 5 + h.phase) * 0.18);
        const pop = Math.sin(lp * Math.PI) * (0.9 + 0.15 * Math.sin(age * 11 + h.phase));
        h.root.scale.setScalar(h.sc * pop);
      }

      emitAcc += dt;
      if (p < 0.78 && emitAcc >= 0.075) {
        emitAcc = 0;
        particles.spawnBurst({
          x: to.x + rnd(-1.0, 1.0) * clampedScale,
          y: groundAtTo + rnd(0.5, 1.8) * clampedScale,
          z: to.z + rnd(-1.0, 1.0) * clampedScale,
          kind: PARTICLE_KIND.ENERGY,
          count: 3,
          speedMin: 0.7,
          speedMax: 2.0,
          upBias: 2.0,
          spread: 1.0,
          radiusMin: 0.06,
          radiusMax: 0.12,
          lifeMin: 0.65,
          lifeMax: 1.3,
          palette: [0xffffff, 0xffd6e7, 0xff6b9d, 0xfcc2d7],
        });
      }
      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.4, to.z);
        ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 2.5 * clampedScale;
      }
    },
  };
}

/**
 * 2.6 Roaring Directional Gale Tunnel (`gale_repel_gust` — `whirlwind`, `defog`)
 */
export function buildGaleRepelGustVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, from, to, dirX, dirZ, perpX, perpZ, groundAtTo, scaleBoost, skillId, allocBoltGeo, updateBoltGeo } = ctx;
  const isDefog = skillId.toLowerCase() === 'defog';
  const eCount = Math.max(0.25, Math.min(4.0, ctx.entityCountMult ?? 1.0));
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const clampedScale = Math.min(2.05, scaleBoost);

  const windMat = makeMatLitEnergy(ctx, isDefog ? 0xc3fae8 : 0xe0f7ff, 0.84, false);
  const streakCount = Math.max(5, Math.min(14, Math.round(8 * eCount)));
  const streaks: { geo: THREE.BufferGeometry; mesh: THREE.Mesh; pts: THREE.Vector3[]; rads: number[]; phase: number; rBase: number; spd: number }[] = [];
  for (let i = 0; i < streakCount; i++) {
    const geo = allocBoltGeo(14, 4);
    const mesh = new THREE.Mesh(geo, windMat);
    group.add(mesh);
    streaks.push({
      geo,
      mesh,
      pts: Array.from({ length: 14 }, () => new THREE.Vector3()),
      rads: new Array<number>(14).fill(0.06),
      phase: (i / streakCount) * Math.PI * 2,
      rBase: (0.45 + (i % 3) * 0.42) * clampedScale,
      spd: rnd(1.0, 1.45),
    });
  }

  const lightIndex = ctx.claimLight(isDefog ? 0x96f2d7 : 0xa5f3fc, 11 * clampedScale);
  let emitAcc = 0;
  const duration = 1.9 * ctx.styleProfile.durationScale;

  return {
    duration,
    lightIndex,
    update: (dt, age, p) => {
      const fade = p > 0.76 ? Math.max(0, 1 - (p - 0.76) / 0.24) : 1;
      const env = Math.sin(p * Math.PI);
      windMat.opacity = fade * 0.78;
      const reach = easeOutCubic(Math.min(1, p / 0.26));

      for (const st of streaks) {
        for (let k = 0; k < st.pts.length; k++) {
          const u = (k / (st.pts.length - 1)) * reach;
          const coneR = st.rBase * (0.45 + u * 1.45);
          const a = st.phase + u * 8.5 * ctx.castSpinSign - age * 14.0 * st.spd;
          const cx = THREE.MathUtils.lerp(from.x, to.x + dirX * 2.4 * clampedScale, u);
          const cz = THREE.MathUtils.lerp(from.z, to.z + dirZ * 2.4 * clampedScale, u);
          const cy = Math.max(ctx.sampleGroundY(cx, cz) + 0.22, groundAtTo + 0.95 * clampedScale + Math.sin(a) * coneR * 0.65);
          st.pts[k].set(cx + perpX * Math.cos(a) * coneR, cy, cz + perpZ * Math.cos(a) * coneR);
          st.rads[k] = 0.068 * Math.sin((k / (st.pts.length - 1)) * Math.PI) * clampedScale * eSize * fade;
        }
        updateBoltGeo(st.geo, st.pts, st.rads, 4);
      }

      emitAcc += dt;
      if (p < 0.78 && emitAcc >= 0.06) {
        emitAcc = 0;
        particles.spawnBurst({
          x: THREE.MathUtils.lerp(from.x, to.x, rnd(0.2, 0.9)),
          y: groundAtTo + rnd(0.3, 1.5),
          z: THREE.MathUtils.lerp(from.z, to.z, rnd(0.2, 0.9)),
          kind: isDefog ? PARTICLE_KIND.STEAM : PARTICLE_KIND.LEAF,
          count: 4,
          speedMin: 4.0,
          speedMax: 9.5,
          dirX,
          dirY: 0.25,
          dirZ,
          upBias: 1.5,
          spread: 1.4,
          radiusMin: 0.07,
          radiusMax: 0.14,
          lifeMin: 0.55,
          lifeMax: 1.15,
          palette: isDefog ? [0xffffff, 0xc3fae8, 0x63e6be] : [0xffffff, 0xe0f7ff, 0x8ce99a, 0xbae6fd],
        });
      }
      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.4, to.z);
        ctx.lights[lightIndex].intensity = env * 2.4 * clampedScale;
      }
    },
  };
}

/**
 * 2.7 Liquid Splash / Bubbling Black Tar / Corrosive Acid Pool / Octopus Tentacle Lock (`liquid_tar_toxic_splash`)
 */
export function buildLiquidTarToxicVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, muzzle, to, groundAtTo, scaleBoost, skillId, geos, allocBoltGeo, updateBoltGeo } = ctx;
  const idLow = skillId.toLowerCase();
  const isSoak = idLow === 'soak' || idLow === 'water_sport';
  const isTar = idLow === 'tar_shot' || idLow === 'mud_sport';
  const isOcto = idLow === 'octolock';

  const eCount = Math.max(0.25, Math.min(4.0, ctx.entityCountMult ?? 1.0));
  const eDensity = Math.max(0.3, Math.min(3.5, ctx.entityDensityMult ?? 1.0));
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const eSpread = 1 / Math.sqrt(eDensity);
  const clampedScale = Math.min(2.05, scaleBoost);

  const mainHex = isSoak ? 0x38bdf8 : isTar ? 0x1e1b24 : isOcto ? 0x9d174d : 0xa855f7;
  const emHex = isSoak ? 0x0284c7 : isTar ? 0x451a03 : isOcto ? 0x500724 : 0x84cc16;
  const blobMat = makeMatGlossy(ctx, mainHex, emHex, isTar ? 0.16 : 0.42, 130, 0xffffff, 0.94);
  const bubbleMat = makeMatGlossy(ctx, isSoak ? 0xe0f7ff : isTar ? 0x3f3f46 : isOcto ? 0xf9a8d4 : 0xd9f99d, emHex, 0.48, 120, 0xffffff, 0.92);

  const lightIndex = ctx.claimLight(isTar ? 0x6b21a8 : mainHex, 10 * clampedScale);
  let emitAcc = 0;

  // VARIANT A: `octolock` — 5 sinuous coiling cephalopod tentacles studded with glossy suction beads!
  if (isOcto) {
    const armCount = Math.max(4, Math.min(8, Math.round(5 * Math.sqrt(eCount))));
    const arms: { geo: THREE.BufferGeometry; mesh: THREE.Mesh; pts: THREE.Vector3[]; rads: number[]; phase: number; hOff: number }[] = [];
    for (let i = 0; i < armCount; i++) {
      const geo = allocBoltGeo(14, 5);
      const mesh = new THREE.Mesh(geo, blobMat);
      group.add(mesh);
      arms.push({
        geo,
        mesh,
        pts: Array.from({ length: 14 }, () => new THREE.Vector3()),
        rads: new Array<number>(14).fill(0.08),
        phase: (i / armCount) * Math.PI * 2,
        hOff: 0.25 + (i / armCount) * 1.25 * clampedScale,
      });
    }
    const duration = 2.2 * ctx.styleProfile.durationScale;
    return {
      duration,
      lightIndex,
      update: (_dt, age, p) => {
        const wrap = easeOutCubic(Math.min(1, p / 0.34));
        const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
        (blobMat as THREE.MeshLambertMaterial).opacity = fade * 0.96;
        const cinch = 1.25 - 0.42 * smooth01((p - 0.25) / 0.35);
        for (const a of arms) {
          for (let k = 0; k < a.pts.length; k++) {
            const u = (k / (a.pts.length - 1)) * wrap;
            const ang = a.phase + u * Math.PI * 2.4 * ctx.castSpinSign + Math.sin(age * 4 + a.phase) * 0.2;
            const rr = (1.6 - u * 0.65) * clampedScale * eSpread * cinch;
            const yy = groundAtTo + a.hOff * (0.2 + u * 0.95) + Math.sin(u * 5 + age * 4) * 0.14 * clampedScale;
            a.pts[k].set(to.x + Math.cos(ang) * rr, yy, to.z + Math.sin(ang) * rr);
            a.rads[k] = (0.14 * (1 - u * 0.72)) * clampedScale * eSize * fade;
          }
          updateBoltGeo(a.geo, a.pts, a.rads, 5);
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.2, to.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 2.1 * clampedScale;
        }
      },
    };
  }

  // VARIANT B: Lobbed glossy liquid / black tar / corrosive acid globs + bubbling ground puddle!
  const globCount = Math.max(6, Math.min(20, Math.round(10 * eCount)));
  const globs: { mesh: THREE.Mesh; delay: number; tx: number; tz: number; sc: number; arch: number }[] = [];
  for (let i = 0; i < globCount; i++) {
    const m = new THREE.Mesh(geos.microOrbGeo, blobMat);
    m.visible = false;
    group.add(m);
    const a = (i / globCount) * Math.PI * 2 + rnd(-0.25, 0.25);
    const rr = rnd(0.2, 1.55) * clampedScale * eSpread;
    globs.push({
      mesh: m,
      delay: (i / globCount) * 0.26,
      tx: to.x + Math.cos(a) * rr,
      tz: to.z + Math.sin(a) * rr,
      sc: rnd(0.38, 0.72) * clampedScale * eSize,
      arch: rnd(1.2, 2.5) * clampedScale,
    });
  }

  // Bubbling surface boils rising on the slick
  const boilCount = Math.max(6, Math.min(18, Math.round(10 * eCount)));
  const boils: { mesh: THREE.Mesh; ox: number; oz: number; phase: number; sc: number }[] = [];
  for (let i = 0; i < boilCount; i++) {
    const m = new THREE.Mesh(geos.microOrbGeo, bubbleMat);
    m.visible = false;
    group.add(m);
    const a = rnd(0, Math.PI * 2);
    const rr = rnd(0.25, 1.85) * clampedScale * eSpread;
    boils.push({ mesh: m, ox: Math.cos(a) * rr, oz: Math.sin(a) * rr, phase: rnd(0, Math.PI * 2), sc: rnd(0.24, 0.46) * clampedScale * eSize });
  }

  // Ground liquid slick disc
  const slick = new THREE.Mesh(geos.unitCylGeo, blobMat);
  slick.position.set(to.x, groundAtTo + 0.04, to.z);
  group.add(slick);

  const duration = 2.2 * ctx.styleProfile.durationScale;
  return {
    duration,
    lightIndex,
    update: (dt, age, p) => {
      const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
      (blobMat as THREE.MeshLambertMaterial).opacity = fade * 0.94;
      (bubbleMat as THREE.MeshLambertMaterial).opacity = fade * 0.92;

      const slickGrow = easeOutCubic(Math.min(1, Math.max(0, (p - 0.16) / 0.28)));
      const slickR = 2.05 * clampedScale * eSpread * slickGrow;
      slick.scale.set(slickR, 0.06 * clampedScale * fade, slickR);

      for (const g of globs) {
        const lp = (p - g.delay) / 0.34;
        if (lp < 0 || lp > 1.25 || fade <= 0.02) {
          g.mesh.visible = false;
          continue;
        }
        g.mesh.visible = true;
        const t = Math.min(1, lp);
        const px = THREE.MathUtils.lerp(muzzle.x, g.tx, t);
        const pz = THREE.MathUtils.lerp(muzzle.z, g.tz, t);
        const gy = ctx.sampleGroundY(px, pz);
        const py = lp < 1 ? THREE.MathUtils.lerp(muzzle.y, gy + 0.12, t) + Math.sin(t * Math.PI) * g.arch : gy + 0.08;
        g.mesh.position.set(px, py, pz);
        if (lp < 1) {
          g.mesh.scale.set(g.sc * 0.85, g.sc * 1.15, g.sc * 0.85);
        } else {
          // Splat flatten on impact!
          const splat = (lp - 1) / 0.25;
          g.mesh.scale.set(g.sc * (1.2 + splat * 0.8), g.sc * Math.max(0.18, 0.65 - splat * 0.45), g.sc * (1.2 + splat * 0.8));
        }
      }

      const boilEnv = smooth01((p - 0.26) / 0.2);
      for (const b of boils) {
        b.mesh.visible = boilEnv > 0.04 && fade > 0.02;
        if (!b.mesh.visible) continue;
        const cycle = (age * 1.6 + b.phase) % 1.0;
        const pop = Math.sin(cycle * Math.PI);
        const bx = to.x + b.ox;
        const bz = to.z + b.oz;
        b.mesh.position.set(bx, ctx.sampleGroundY(bx, bz) + 0.1 + cycle * (isSoak ? 0.55 : 0.95) * clampedScale, bz);
        b.mesh.scale.setScalar(b.sc * pop * boilEnv * fade);
      }

      emitAcc += dt;
      if (p > 0.18 && p < 0.78 && emitAcc >= 0.07) {
        emitAcc = 0;
        particles.spawnBurst({
          x: to.x + rnd(-1.1, 1.1) * clampedScale,
          y: groundAtTo + 0.35,
          z: to.z + rnd(-1.1, 1.1) * clampedScale,
          kind: isSoak ? PARTICLE_KIND.WATER : isTar ? PARTICLE_KIND.STEAM : PARTICLE_KIND.POISON,
          count: 4,
          speedMin: 1.2,
          speedMax: 3.4,
          upBias: isSoak ? 2.8 : 1.6,
          spread: 1.1,
          radiusMin: 0.06,
          radiusMax: 0.14,
          lifeMin: 0.55,
          lifeMax: 1.15,
          palette: isSoak ? [0xffffff, 0xbae6fd, 0x38bdf8] : isTar ? [0x3f3f46, 0x18181b, 0x52525b] : [0xf5d0fe, 0xa855f7, 0xa3e635],
        });
      }
      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.1, to.z);
        ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * (isTar ? 1.5 : 2.5) * clampedScale;
      }
    },
  };
}

/**
 * 2.8 Electric Status Paralysis Ring & Electromagnetic Levitation Field (`electric_status_arc`)
 *     (Note: `attachElectricAuraOverlay` in physicalSkillVfx3D also attaches live fractal lightning branches!)
 */
export function buildElectricStatusArcVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, from, to, groundAtFrom, groundAtTo, scaleBoost, skillId, allocBoltGeo, updateBoltGeo } = ctx;
  const idLow = skillId.toLowerCase();
  const isCasterField = idLow === 'magnet_rise' || idLow === 'magnetic_flux' || idLow === 'charge' || idLow === 'ion_deluge';
  const anchor = isCasterField ? from : to;
  const anchorY = isCasterField ? groundAtFrom : groundAtTo;

  const eCount = Math.max(0.25, Math.min(4.0, ctx.entityCountMult ?? 1.0));
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const clampedScale = Math.min(2.0, scaleBoost);

  const ringCount = Math.max(2, Math.min(6, Math.round(3 * Math.sqrt(eCount))));
  const goldMat = makeMatLitEnergy(ctx, 0xffe066, 0.94, true);
  const cyanMat = makeMatLitEnergy(ctx, 0x22d3ee, 0.9, true);
  const rings: { geo: THREE.BufferGeometry; mesh: THREE.Mesh; pts: THREE.Vector3[]; rads: number[]; yBase: number; rMul: number }[] = [];
  for (let i = 0; i < ringCount; i++) {
    const geo = allocBoltGeo(21, 4);
    const mesh = new THREE.Mesh(geo, i % 2 === 0 ? goldMat : cyanMat);
    group.add(mesh);
    rings.push({
      geo,
      mesh,
      pts: Array.from({ length: 21 }, () => new THREE.Vector3()),
      rads: new Array<number>(21).fill(0.045),
      yBase: (0.42 + i * 0.52) * clampedScale,
      rMul: 1.05 + i * 0.24,
    });
  }

  const lightIndex = ctx.claimLight(0xffe066, 11 * clampedScale);
  let emitAcc = 0;
  const duration = 2.0 * ctx.styleProfile.durationScale;

  return {
    duration,
    lightIndex,
    update: (dt, age, p) => {
      const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
      const expand = easeOutCubic(Math.min(1, p / 0.22));
      const flicker = 0.8 + 0.2 * Math.sin(age * 42);
      goldMat.opacity = fade * 0.94 * flicker;
      cyanMat.opacity = fade * 0.88 * flicker;

      for (let i = 0; i < rings.length; i++) {
        const r = rings[i];
        const radius = (1.15 * r.rMul) * clampedScale * expand;
        const yHover = anchorY + r.yBase + Math.sin(age * 4.5 + i * 1.4) * 0.22 * clampedScale;
        for (let k = 0; k < r.pts.length; k++) {
          const theta = (k / (r.pts.length - 1)) * Math.PI * 2 + age * (i % 2 === 0 ? 3.2 : -2.8);
          const jag = 1 + 0.14 * Math.sin(theta * 7 + Math.floor(age * 24) * 1.7 + i);
          const rr = radius * jag;
          r.pts[k].set(anchor.x + Math.cos(theta) * rr, yHover + Math.sin(theta * 5 + age * 14) * 0.09 * clampedScale, anchor.z + Math.sin(theta) * rr);
          r.rads[k] = 0.042 * clampedScale * eSize * fade;
        }
        updateBoltGeo(r.geo, r.pts, r.rads, 4);
      }

      emitAcc += dt;
      if (p < 0.78 && emitAcc >= 0.07) {
        emitAcc = 0;
        particles.spawnBurst({
          x: anchor.x + rnd(-1.0, 1.0) * clampedScale,
          y: anchorY + rnd(0.4, 1.8) * clampedScale,
          z: anchor.z + rnd(-1.0, 1.0) * clampedScale,
          kind: PARTICLE_KIND.ELECTRIC,
          count: 4,
          speedMin: 2.0,
          speedMax: 5.5,
          upBias: 2.0,
          spread: 1.2,
          radiusMin: 0.05,
          radiusMax: 0.11,
          lifeMin: 0.35,
          lifeMax: 0.8,
          palette: [0xffffff, 0xffe066, 0x22d3ee],
        });
      }
      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(anchor.x, anchorY + 1.4, anchor.z);
        ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 3.0 * flicker * clampedScale;
      }
    },
  };
}

/**
 * 2.9 Ground Hazards & Sprouting Seed Traps (`ground_hazard_traps`: `spikes`, `toxic_spikes`, `stealth_rock`, `leech_seed`, `worry_seed`)
 */
export function buildGroundHazardTrapsVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, from, to, muzzle, groundAtFrom, groundAtTo, scaleBoost, skillId, geos, allocBoltGeo, updateBoltGeo } = ctx;
  const idLow = skillId.toLowerCase();
  const isSeed = idLow === 'leech_seed' || idLow === 'worry_seed';
  const isRock = idLow === 'stealth_rock';
  const isToxic = idLow === 'toxic_spikes';

  const eCount = Math.max(0.25, Math.min(4.0, ctx.entityCountMult ?? 1.0));
  const eDensity = Math.max(0.3, Math.min(3.5, ctx.entityDensityMult ?? 1.0));
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const eSpread = 1 / Math.sqrt(eDensity);
  const clampedScale = Math.min(2.05, scaleBoost);

  const lightIndex = ctx.claimLight(isSeed ? 0x51cf66 : isToxic ? 0xb932d6 : isRock ? 0xa68a64 : 0x94a3b8, 10 * clampedScale);
  let emitAcc = 0;

  // VARIANT A: `leech_seed` / `worry_seed` — Lobbed glowing green seed -> sprouting curling vines around target!
  if (isSeed) {
    const seedMat = makeMatGlossy(ctx, 0x8ce99a, 0x2b8a3e, 0.4, 95, 0xffffff, 0.96);
    const vineMat = makeMatGlossy(ctx, 0x40c057, 0x1b4332, 0.28, 70, 0xd8f5a2, 0.95);
    const seedOrb = new THREE.Mesh(geos.microOrbGeo, seedMat);
    group.add(seedOrb);

    const vineCount = Math.max(4, Math.min(10, Math.round(5 * Math.sqrt(eCount))));
    const vines: { geo: THREE.BufferGeometry; mesh: THREE.Mesh; pts: THREE.Vector3[]; rads: number[]; phase: number; turns: number; hMax: number }[] = [];
    for (let i = 0; i < vineCount; i++) {
      const geo = allocBoltGeo(14, 4);
      const mesh = new THREE.Mesh(geo, vineMat);
      mesh.visible = false;
      group.add(mesh);
      vines.push({
        geo,
        mesh,
        pts: Array.from({ length: 14 }, () => new THREE.Vector3()),
        rads: new Array<number>(14).fill(0.05),
        phase: (i / vineCount) * Math.PI * 2,
        turns: 1.15 + (i % 2) * 0.45,
        hMax: rnd(1.55, 2.35) * clampedScale,
      });
    }

    const duration = 2.25 * ctx.styleProfile.durationScale;
    return {
      duration,
      lightIndex,
      update: (dt, age, p) => {
        const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
        (seedMat as THREE.MeshLambertMaterial).opacity = fade * 0.96;
        (vineMat as THREE.MeshLambertMaterial).opacity = fade * 0.95;

        const flyT = Math.min(1, p / 0.28);
        seedOrb.visible = p < 0.34;
        if (seedOrb.visible) {
          seedOrb.position.set(
            THREE.MathUtils.lerp(muzzle.x, to.x, flyT),
            THREE.MathUtils.lerp(muzzle.y + 0.1, groundAtTo + 0.2, flyT) + Math.sin(flyT * Math.PI) * 1.95 * clampedScale,
            THREE.MathUtils.lerp(muzzle.z, to.z, flyT),
          );
          seedOrb.scale.set(0.42 * clampedScale * eSize, 0.56 * clampedScale * eSize, 0.42 * clampedScale * eSize);
        }

        const sprout = easeOutCubic(Math.min(1, Math.max(0, (p - 0.24) / 0.32)));
        for (const v of vines) {
          v.mesh.visible = sprout > 0.02 && fade > 0.02;
          if (!v.mesh.visible) continue;
          for (let k = 0; k < v.pts.length; k++) {
            const u = (k / (v.pts.length - 1)) * sprout;
            const a = v.phase + u * Math.PI * 2 * v.turns * ctx.castSpinSign + Math.sin(age * 2.5 + v.phase) * 0.12;
            const rr = (1.05 - u * 0.28) * clampedScale * eSpread;
            v.pts[k].set(to.x + Math.cos(a) * rr, groundAtTo + 0.08 + u * v.hMax, to.z + Math.sin(a) * rr);
            v.rads[k] = 0.068 * (1 - u * 0.55) * clampedScale * eSize * fade;
          }
          updateBoltGeo(v.geo, v.pts, v.rads, 4);
        }

        emitAcc += dt;
        if (p > 0.28 && p < 0.8 && emitAcc >= 0.09) {
          emitAcc = 0;
          particles.spawnBurst({
            x: to.x + rnd(-0.75, 0.75) * clampedScale,
            y: groundAtTo + rnd(0.4, 1.6) * clampedScale,
            z: to.z + rnd(-0.75, 0.75) * clampedScale,
            kind: PARTICLE_KIND.LEAF,
            count: 3,
            speedMin: 0.7,
            speedMax: 2.0,
            upBias: 2.1,
            spread: 0.9,
            radiusMin: 0.06,
            radiusMax: 0.12,
            lifeMin: 0.65,
            lifeMax: 1.25,
            palette: [0xd8f5a2, 0x51cf66, 0x2b8a3e],
          });
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.2, to.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 2.2 * clampedScale;
        }
      },
    };
  }

  // VARIANT B: Sculpted 4-prong forged metallic caltrops (`spikes`/`toxic_spikes`) & crystal-veined orbital `stealth_rock`!
  const anchor = ctx.anchorMode === 'caster_fixed' ? from : to;
  const anchorY = ctx.anchorMode === 'caster_fixed' ? groundAtFrom : groundAtTo;
  const hazardMat = makeMatGlossy(
    ctx,
    isRock ? 0x8a7968 : isToxic ? 0x581c87 : 0xcbd5e1,
    isRock ? 0x4b3d30 : isToxic ? 0x9333ea : 0x475569,
    isToxic ? 0.38 : 0.22,
    isRock ? 45 : 155,
    0xffffff,
    0.96,
  );
  const accentMat = makeMatGlossy(
    ctx,
    isRock ? 0xfbbf24 : isToxic ? 0x84cc16 : 0xf8fafc,
    isRock ? 0xb45309 : isToxic ? 0xa3e635 : 0x94a3b8,
    isToxic ? 0.68 : 0.42,
    165,
    0xffffff,
    0.98,
  );
  const count = Math.max(5, Math.min(28, Math.round((isRock ? 10 : 12) * eCount)));
  const items: { root: THREE.Object3D; tx: number; tz: number; ty: number; delay: number; sc: number; ang: number; hover: number }[] = [];
  for (let i = 0; i < count; i++) {
    let root: THREE.Object3D;
    if (isRock) {
      // Sculpted orbiting mineral-spiked stealth rock shard!
      const rockGrp = new THREE.Group();
      const base = new THREE.Mesh(geos.rockSlabGeo, hazardMat);
      base.scale.set(1.05, 0.85, 0.95);
      const crystalA = new THREE.Mesh(geos.diamondGemGeo ?? geos.beveledBladeGeo ?? geos.spikeGeo, accentMat);
      crystalA.position.set(0.18, 0.36, 0.08);
      crystalA.rotation.set(0.25, 0.4, -0.32);
      crystalA.scale.set(0.45, 0.95, 0.45);
      const crystalB = new THREE.Mesh(geos.diamondGemGeo ?? geos.spikeGeo, hazardMat);
      crystalB.position.set(-0.24, -0.18, -0.12);
      crystalB.rotation.set(-0.4, -0.2, 0.65);
      crystalB.scale.set(0.38, 0.78, 0.38);
      rockGrp.add(base, crystalA, crystalB);
      root = rockGrp;
    } else {
      // Authentic 4-prong tetrahedral forged steel caltrop with beveled hub (plus glowing venom tips for `toxic_spikes`!)
      const caltrop = new THREE.Group();
      const coreHub = new THREE.Mesh(geos.beveledCubeGeo ?? geos.microOrbGeo, hazardMat);
      coreHub.scale.setScalar(0.46);
      caltrop.add(coreHub);
      const prongs: [number, number, number][] = [
        [0, 0, 0],
        [1.92, 0, 0],
        [1.92, (Math.PI * 2) / 3, 0],
        [1.92, (Math.PI * 4) / 3, 0],
      ];
      for (const [rx, ry, rz] of prongs) {
        const arm = new THREE.Group();
        arm.rotation.set(0, ry, 0);
        const tilt = new THREE.Group();
        tilt.rotation.set(rx, 0, rz);
        const spike = new THREE.Mesh(geos.beveledBladeGeo ?? geos.spikeGeo, hazardMat);
        spike.position.set(0, 0.12, 0);
        spike.scale.set(0.56, 1.12, 0.56);
        tilt.add(spike);
        if (isToxic) {
          const venomTip = new THREE.Mesh(geos.diamondGemGeo ?? geos.microOrbGeo, accentMat);
          venomTip.position.set(0, 1.08, 0);
          venomTip.scale.setScalar(0.24);
          tilt.add(venomTip);
        } else {
          const collar = new THREE.Mesh(geos.ringArcGeo ?? geos.unitCylGeo, accentMat);
          collar.position.set(0, 0.24, 0);
          collar.scale.set(0.18, 0.18, 0.18);
          tilt.add(collar);
        }
        arm.add(tilt);
        caltrop.add(arm);
      }
      root = caltrop;
    }
    root.visible = false;
    group.add(root);
    const a = (i / count) * Math.PI * 2 + rnd(-0.22, 0.22);
    const rr = rnd(0.95, 3.55) * clampedScale * eSpread;
    const tx = anchor.x + Math.cos(a) * rr;
    const tz = anchor.z + Math.sin(a) * rr;
    items.push({
      root,
      tx,
      tz,
      ty: ctx.sampleGroundY(tx, tz),
      delay: Math.min(0.28, (i / count) * 0.22),
      sc: (isRock ? rnd(0.42, 0.68) : rnd(0.38, 0.58)) * clampedScale * eSize,
      ang: a,
      hover: isRock ? rnd(0.85, 1.95) * clampedScale : 0.16 * clampedScale,
    });
  }

  const duration = 2.65 * ctx.styleProfile.durationScale;
  return {
    duration,
    lightIndex,
    update: (_dt, age, p) => {
      const fade = p > 0.8 ? Math.max(0, 1 - (p - 0.8) / 0.2) : 1;
      (hazardMat as THREE.MeshLambertMaterial).opacity = fade * 0.96;
      (accentMat as THREE.MeshLambertMaterial).opacity = fade * 0.98;
      for (const it of items) {
        const lp = (p - it.delay) / 0.24;
        if (lp < 0 || fade <= 0.02) {
          it.root.visible = false;
          continue;
        }
        it.root.visible = true;
        const t = smooth01(Math.min(1, lp));
        if (isRock) {
          const orbitA = it.ang + age * 0.95 * ctx.castSpinSign;
          const rr = Math.hypot(it.tx - anchor.x, it.tz - anchor.z);
          const rx = anchor.x + Math.cos(orbitA) * rr;
          const rz = anchor.z + Math.sin(orbitA) * rr;
          it.root.position.set(
            THREE.MathUtils.lerp(anchor.x, rx, t),
            ctx.sampleGroundY(rx, rz) + it.hover * t + Math.sin(age * 3.5 + it.ang) * 0.16,
            THREE.MathUtils.lerp(anchor.z, rz, t),
          );
          it.root.rotation.set(age * 1.7, orbitA, age * 1.2);
          it.root.scale.setScalar(it.sc * t * (0.65 + 0.35 * fade));
        } else {
          const arcY = Math.sin(t * Math.PI) * 1.55 * clampedScale;
          it.root.position.set(
            THREE.MathUtils.lerp(anchor.x, it.tx, t),
            THREE.MathUtils.lerp(anchorY + 0.55, it.ty + 0.06, t) + arcY,
            THREE.MathUtils.lerp(anchor.z, it.tz, t),
          );
          it.root.rotation.set(0, it.ang, 0);
          it.root.scale.setScalar(it.sc * (0.6 + 0.4 * fade));
        }
      }
      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(anchor.x, anchorY + 1.3, anchor.z);
        ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 2.2 * clampedScale;
      }
    },
  };
}

/**
 * 2.10 Hypnotic Spiral Waves, Giant Sleep Bubbles, Dark Void Vortex & Psychic Levitation (`psychic_sleep_hypnosis`)
 */
export function buildPsychicSleepHypnosisVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, muzzle, to, groundAtTo, perpX, perpZ, scaleBoost, skillId, geos, allocBoltGeo, updateBoltGeo } = ctx;
  const idLow = skillId.toLowerCase();
  const isYawn = idLow === 'yawn';
  const isDarkVoid = idLow === 'dark_void';
  const isLevitate = idLow === 'telekinesis' || idLow === 'kinesis';

  const eCount = Math.max(0.25, Math.min(4.0, ctx.entityCountMult ?? 1.0));
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const clampedScale = Math.min(2.05, scaleBoost);

  const mainHex = isDarkVoid ? 0x1e1b4b : isYawn ? 0xbae6fd : isLevitate ? 0xe879f9 : 0xf472b6;
  const subHex = isDarkVoid ? 0xf43f5e : isYawn ? 0xf0abfc : 0x67e8f9;
  const lightIndex = ctx.claimLight(isDarkVoid ? 0x7e22ce : mainHex, 11 * clampedScale);
  let emitAcc = 0;

  // VARIANT A: `yawn` — Giant iridescent glossy floating dream bubbles drifting & popping!
  if (isYawn) {
    const bubbleMat = makeMatGlossy(ctx, 0xe0f7ff, 0xf0abfc, 0.35, 140, 0xffffff, 0.72);
    const count = Math.max(5, Math.min(16, Math.round(8 * eCount)));
    const bubbles: { mesh: THREE.Mesh; delay: number; lat: number; rise: number; sc: number; phase: number }[] = [];
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geos.microOrbGeo, bubbleMat);
      m.visible = false;
      group.add(m);
      bubbles.push({
        mesh: m,
        delay: (i / count) * 0.45,
        lat: rnd(-0.95, 0.95) * clampedScale,
        rise: rnd(0.85, 2.2) * clampedScale,
        sc: rnd(0.65, 1.45) * clampedScale * eSize,
        phase: rnd(0, Math.PI * 2),
      });
    }
    const duration = 2.25 * ctx.styleProfile.durationScale;
    return {
      duration,
      lightIndex,
      update: (_dt, age, p) => {
        const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
        (bubbleMat as THREE.MeshLambertMaterial).opacity = fade * 0.74;
        for (const b of bubbles) {
          const lp = (p - b.delay) / 0.62;
          if (lp < 0 || lp > 1 || fade <= 0.02) {
            b.mesh.visible = false;
            continue;
          }
          b.mesh.visible = true;
          const s = easeOutCubic(lp);
          const wobble = Math.sin(age * 4 + b.phase) * 0.22 * clampedScale;
          b.mesh.position.set(
            THREE.MathUtils.lerp(muzzle.x, to.x, s) + perpX * (b.lat * s + wobble),
            THREE.MathUtils.lerp(muzzle.y + 0.15, groundAtTo + 0.75 + b.rise * lp, s),
            THREE.MathUtils.lerp(muzzle.z, to.z, s) + perpZ * (b.lat * s + wobble),
          );
          const squash = 1 + 0.08 * Math.sin(age * 8 + b.phase);
          const env = Math.sin(lp * Math.PI);
          b.mesh.scale.set(b.sc * squash * env, b.sc * (2 - squash) * env, b.sc * squash * env);
        }
        if (lightIndex >= 0) {
          ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.4, to.z);
          ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 2.1 * clampedScale;
        }
      },
    };
  }

  // VARIANT B: `dark_void` (swirling pitch-black abyss vortex) OR `hypnosis` / `telekinesis` (concentric oscillating psychic spiral rings!)
  const ringMat = makeMatLitEnergy(ctx, mainHex, isDarkVoid ? 0.92 : 0.88, false);
  const accentMat = makeMatLitEnergy(ctx, subHex, 0.88, false);
  const ringCount = Math.max(4, Math.min(10, Math.round(6 * eCount)));
  const rings: { geo: THREE.BufferGeometry; mesh: THREE.Mesh; pts: THREE.Vector3[]; rads: number[]; idx: number }[] = [];
  for (let i = 0; i < ringCount; i++) {
    const geo = allocBoltGeo(23, 4);
    const mesh = new THREE.Mesh(geo, i % 2 === 0 ? ringMat : accentMat);
    group.add(mesh);
    rings.push({
      geo,
      mesh,
      pts: Array.from({ length: 23 }, () => new THREE.Vector3()),
      rads: new Array<number>(23).fill(0.05),
      idx: i,
    });
  }
  const voidCore = isDarkVoid ? new THREE.Mesh(geos.unitCylGeo, makeMatGlossy(ctx, 0x0b0618, 0x3b0764, 0.28, 128, 0xc084fc, 0.96)) : null;
  if (voidCore) {
    voidCore.position.set(to.x, groundAtTo + 0.06, to.z);
    group.add(voidCore);
  }

  const duration = 2.15 * ctx.styleProfile.durationScale;
  return {
    duration,
    lightIndex,
    update: (dt, age, p) => {
      const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
      ringMat.opacity = fade * 0.9;
      accentMat.opacity = fade * 0.84;

      if (voidCore) {
        const vr = 2.15 * clampedScale * eSize * Math.sin(Math.min(1, p / 0.85) * Math.PI);
        voidCore.scale.set(vr, 0.08, vr);
      }

      for (const rg of rings) {
        const frac = rg.idx / ringCount;
        if (isDarkVoid || isLevitate) {
          // Horizontal swirling abyss / levitation halos centered at target
          const cy = groundAtTo + (isDarkVoid ? 0.16 + frac * 1.45 : 0.35 + frac * 1.75) * clampedScale;
          const rCur = (isDarkVoid ? 2.4 - frac * 1.25 : 1.05 + Math.sin(age * 3 + rg.idx) * 0.25) * clampedScale * eSize;
          for (let k = 0; k < rg.pts.length; k++) {
            const theta = (k / (rg.pts.length - 1)) * Math.PI * 2 + age * (isDarkVoid ? -3.4 : 2.6) * (rg.idx % 2 === 0 ? 1 : -1);
            rg.pts[k].set(to.x + Math.cos(theta) * rCur, cy + Math.sin(theta * 3 + age * 5) * 0.08 * clampedScale, to.z + Math.sin(theta) * rCur);
            rg.rads[k] = 0.052 * clampedScale * eSize * fade;
          }
        } else {
          // Hypnosis: rhythmic oscillating psychedelic rings traveling from muzzle -> target!
          const lp = (p * 1.35 - frac * 0.45 + 1) % 1.0;
          const cx = THREE.MathUtils.lerp(muzzle.x, to.x, lp);
          const cy = THREE.MathUtils.lerp(muzzle.y + 0.1, groundAtTo + 1.15 * clampedScale, lp);
          const cz = THREE.MathUtils.lerp(muzzle.z, to.z, lp);
          const rCur = (0.28 + lp * 1.45) * clampedScale * eSize;
          for (let k = 0; k < rg.pts.length; k++) {
            const theta = (k / (rg.pts.length - 1)) * Math.PI * 2 + age * 4.0;
            const ca = Math.cos(theta);
            const sa = Math.sin(theta);
            rg.pts[k].set(cx + perpX * ca * rCur, cy + sa * rCur, cz + perpZ * ca * rCur);
            rg.rads[k] = 0.054 * Math.sin(lp * Math.PI) * clampedScale * eSize * fade;
          }
        }
        updateBoltGeo(rg.geo, rg.pts, rg.rads, 4);
      }

      emitAcc += dt;
      if (p < 0.78 && emitAcc >= 0.08) {
        emitAcc = 0;
        particles.spawnBurst({
          x: to.x + rnd(-1.1, 1.1) * clampedScale,
          y: groundAtTo + rnd(0.3, 1.6) * clampedScale,
          z: to.z + rnd(-1.1, 1.1) * clampedScale,
          kind: isDarkVoid ? PARTICLE_KIND.STEAM : PARTICLE_KIND.PSYCHIC,
          count: 3,
          speedMin: 0.7,
          speedMax: 2.2,
          upBias: isDarkVoid ? 0.6 : 1.8,
          spread: 1.0,
          radiusMin: 0.06,
          radiusMax: 0.13,
          lifeMin: 0.6,
          lifeMax: 1.25,
          palette: [0xffffff, mainHex, subHex],
        });
      }
      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(to.x, groundAtTo + 1.3, to.z);
        ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 2.8 * clampedScale;
      }
    },
  };
}

/**
 * 2.11 Taunt Anger Bursts, Crimson X-Seal Barriers, Fairy Lock & Beckon Rings (`seal_taunt_disrupt`)
 */
export function buildSealTauntDisruptVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, from, to, groundAtFrom, groundAtTo, perpX, perpZ, yaw, scaleBoost, skillId, geos, allocBoltGeo, updateBoltGeo } = ctx;
  const idLow = skillId.toLowerCase();
  const isAnger = idLow === 'taunt' || idLow === 'swagger' || idLow === 'torment';
  const isSealX = idLow === 'disable' || idLow === 'heal_block' || idLow === 'embargo' || idLow === 'imprison';
  const isFairyLock = idLow === 'fairy_lock';
  const isFollowMe = idLow === 'follow_me';
  const anchor = isFollowMe || idLow === 'imprison' ? from : to;
  const anchorY = isFollowMe || idLow === 'imprison' ? groundAtFrom : groundAtTo;

  const eCount = Math.max(0.25, Math.min(4.0, ctx.entityCountMult ?? 1.0));
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const clampedScale = Math.min(2.05, scaleBoost);

  const primaryHex = isAnger ? 0xff4d4f : isSealX ? 0xf43f5e : isFairyLock ? 0xfcc2d7 : 0xffd43b;
  const secondHex = isAnger ? 0xffb703 : isSealX ? 0x7c3aed : isFairyLock ? 0xfab005 : 0x38bdf8;
  const primaryMat = makeMatGlossy(ctx, primaryHex, primaryHex, 0.55, 110, 0xffffff, 0.95);
  const secondMat = makeMatLitEnergy(ctx, secondHex, 0.9, false);

  // VARIANT A: Sharp crimson 3D crossed X-Seal bars snapping tight in front of target + enclosing seal ring!
  const sealBarA = isSealX ? new THREE.Mesh(geos.unitCylGeo, primaryMat) : null;
  const sealBarB = isSealX ? new THREE.Mesh(geos.unitCylGeo, primaryMat) : null;
  if (sealBarA && sealBarB) group.add(sealBarA, sealBarB);

  // Anger spikes / Fairy Lock chains / Beckon chevrons
  const burstCount = Math.max(4, Math.min(14, Math.round((isAnger ? 8 : 6) * eCount)));
  const bursts: { mesh: THREE.Mesh; ang: number; rad: number; yOff: number }[] = [];
  for (let i = 0; i < burstCount; i++) {
    const m = new THREE.Mesh(isAnger ? geos.spikeGeo : (geos.diamondGemGeo ?? geos.beveledBladeGeo ?? geos.crescentSlashGeo), i % 2 === 0 ? primaryMat : secondMat);
    group.add(m);
    bursts.push({
      mesh: m,
      ang: (i / burstCount) * Math.PI * 2,
      rad: (isFairyLock ? 2.15 : 1.25) * clampedScale,
      yOff: (0.85 + (i % 3) * 0.45) * clampedScale,
    });
  }

  // Enclosing rune / lock ring
  const ringGeo = allocBoltGeo(21, 4);
  const ringMesh = new THREE.Mesh(ringGeo, secondMat);
  const ringPts = Array.from({ length: 21 }, () => new THREE.Vector3());
  const ringRads = new Array<number>(21).fill(0.05);
  group.add(ringMesh);

  const lightIndex = ctx.claimLight(primaryHex, 11 * clampedScale);
  let emitAcc = 0;
  const duration = 1.95 * ctx.styleProfile.durationScale;

  return {
    duration,
    lightIndex,
    update: (dt, age, p) => {
      const snap = easeOutCubic(Math.min(1, p / 0.2));
      const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
      (primaryMat as THREE.MeshLambertMaterial).opacity = fade * 0.95;
      secondMat.opacity = fade * 0.88;

      if (sealBarA && sealBarB) {
        const cy = anchorY + 1.25 * clampedScale;
        const arm = 1.15 * clampedScale * eSize * snap;
        TMP_POS.set(anchor.x - perpX * arm, cy - arm, anchor.z - perpZ * arm);
        TMP_CASTER.set(anchor.x + perpX * arm, cy + arm, anchor.z + perpZ * arm);
        ctx.orientSegmentBetween(sealBarA, TMP_POS, TMP_CASTER, 0.11 * clampedScale * eSize * fade);
        TMP_POS.set(anchor.x - perpX * arm, cy + arm, anchor.z - perpZ * arm);
        TMP_CASTER.set(anchor.x + perpX * arm, cy - arm, anchor.z + perpZ * arm);
        ctx.orientSegmentBetween(sealBarB, TMP_POS, TMP_CASTER, 0.11 * clampedScale * eSize * fade);
      }

      const ringR = (isFairyLock ? 2.4 : 1.45) * clampedScale * eSize * (0.4 + 0.6 * snap);
      for (let k = 0; k < ringPts.length; k++) {
        const theta = (k / (ringPts.length - 1)) * Math.PI * 2 + age * (isAnger ? 4.5 : -2.4);
        ringPts[k].set(
          anchor.x + Math.cos(theta) * ringR,
          anchorY + (isFairyLock ? 0.85 : 1.15) * clampedScale + Math.sin(theta * 4 + age * 6) * 0.14 * clampedScale,
          anchor.z + Math.sin(theta) * ringR,
        );
        ringRads[k] = 0.055 * clampedScale * eSize * fade;
      }
      updateBoltGeo(ringGeo, ringPts, ringRads, 4);

      for (const b of bursts) {
        const a = b.ang + age * (isAnger ? 2.2 : 1.8) * ctx.castSpinSign;
        const pulse = 1 + 0.16 * Math.sin(age * 14 + b.ang);
        const rr = b.rad * snap * pulse;
        b.mesh.position.set(anchor.x + Math.cos(a) * rr, anchorY + b.yOff, anchor.z + Math.sin(a) * rr);
        b.mesh.rotation.set(isAnger ? 0.5 : 0.2, yaw + a, isAnger ? a : 0.35);
        b.mesh.scale.setScalar((isAnger ? 0.42 : 0.56) * clampedScale * eSize * snap * fade);
      }

      emitAcc += dt;
      if (p < 0.76 && emitAcc >= 0.08) {
        emitAcc = 0;
        particles.spawnBurst({
          x: anchor.x + rnd(-0.9, 0.9) * clampedScale,
          y: anchorY + rnd(0.5, 1.8) * clampedScale,
          z: anchor.z + rnd(-0.9, 0.9) * clampedScale,
          kind: isAnger ? PARTICLE_KIND.FIRE : PARTICLE_KIND.ENERGY,
          count: 3,
          speedMin: 1.5,
          speedMax: 3.8,
          upBias: 2.3,
          spread: 1.0,
          radiusMin: 0.06,
          radiusMax: 0.13,
          lifeMin: 0.45,
          lifeMax: 0.95,
          palette: [0xffffff, primaryHex, secondHex],
        });
      }
      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(anchor.x, anchorY + 1.4, anchor.z);
        ctx.lights[lightIndex].intensity = snap * fade * 2.7 * clampedScale;
      }
    },
  };
}

/**
 * 2.12 Twin Exchange Orbs & Figure-8 Swap Arcs / Mirror Prism Copy (`swap_trick_mimic`)
 */
export function buildSwapTrickMimicVfx(ctx: SignatureVfxBuilderContext): BuiltSignatureVfx {
  const { group, particles, from, to, groundAtFrom, groundAtTo, perpX, perpZ, scaleBoost, colBright, colMid, skillId, geos, allocBoltGeo, updateBoltGeo } = ctx;
  const idLow = skillId.toLowerCase();
  const isBerry = idLow === 'stuff_cheeks';
  const isSwap =
    idLow.includes('swap') ||
    idLow.includes('split') ||
    idLow === 'trick' ||
    idLow === 'switcheroo' ||
    idLow === 'psycho_shift' ||
    idLow === 'bestow';

  const eCount = Math.max(0.25, Math.min(4.0, ctx.entityCountMult ?? 1.0));
  const eSize = Math.max(0.3, Math.min(3.5, ctx.entitySizeMult ?? 1.0));
  const clampedScale = Math.min(2.05, scaleBoost);

  const orbAMat = makeMatGlossy(ctx, 0x38bdf8, 0x0284c7, 0.55, 130, 0xffffff, 0.96);
  const orbBMat = makeMatGlossy(ctx, 0xf472b6, 0xdb2777, 0.55, 130, 0xffffff, 0.96);
  const trailAMat = makeMatLitEnergy(ctx, 0x7dd3fc, 0.88, false);
  const trailBMat = makeMatLitEnergy(ctx, 0xf9a8d4, 0.88, false);

  // Twin arcing trails & orbs visibly trading places between caster & target!
  const orbA = new THREE.Mesh(geos.microOrbGeo, orbAMat);
  const orbB = new THREE.Mesh(geos.microOrbGeo, orbBMat);
  const trailAGeo = allocBoltGeo(14, 4);
  const trailBGeo = allocBoltGeo(14, 4);
  const trailA = new THREE.Mesh(trailAGeo, trailAMat);
  const trailB = new THREE.Mesh(trailBGeo, trailBMat);
  const ptsA = Array.from({ length: 14 }, () => new THREE.Vector3());
  const ptsB = Array.from({ length: 14 }, () => new THREE.Vector3());
  const rads = new Array<number>(14).fill(0.05);
  group.add(orbA, orbB, trailA, trailB);

  // Extra bouncing plump berry spheres for `stuff_cheeks` OR prism sparkles for `mimic`/`sketch`/`mirror_move`
  const extraCount = Math.max(4, Math.min(12, Math.round(6 * eCount)));
  const extras: { mesh: THREE.Mesh; phase: number; r: number }[] = [];
  for (let i = 0; i < extraCount; i++) {
    const m = new THREE.Mesh(geos.microOrbGeo, i % 2 === 0 ? orbAMat : orbBMat);
    group.add(m);
    extras.push({ mesh: m, phase: (i / extraCount) * Math.PI * 2, r: (0.75 + (i % 2) * 0.4) * clampedScale });
  }

  const lightIndex = ctx.claimLight(colMid, 10 * clampedScale);
  let emitAcc = 0;
  const duration = 1.95 * ctx.styleProfile.durationScale;

  return {
    duration,
    lightIndex,
    update: (dt, age, p) => {
      const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
      (orbAMat as THREE.MeshLambertMaterial).opacity = fade * 0.96;
      (orbBMat as THREE.MeshLambertMaterial).opacity = fade * 0.96;
      trailAMat.opacity = fade * 0.85;
      trailBMat.opacity = fade * 0.85;

      const t = easeOutCubic(Math.min(1, p / 0.72));
      const latArc = (isSwap ? 1.45 : 0.95) * clampedScale;

      if (isBerry) {
        orbA.visible = false;
        orbB.visible = false;
        trailA.visible = false;
        trailB.visible = false;
      } else {
        for (let k = 0; k < 14; k++) {
          const u = Math.max(0, t - (1 - k / 13) * 0.34);
          const bow = Math.sin(u * Math.PI) * latArc;
          const lift = Math.sin(u * Math.PI) * 1.35 * clampedScale;
          // Arc A: caster -> target curving right; Arc B: target -> caster curving left!
          ptsA[k].set(
            THREE.MathUtils.lerp(from.x, to.x, u) + perpX * bow,
            THREE.MathUtils.lerp(groundAtFrom + 1.0, groundAtTo + 1.0, u) + lift,
            THREE.MathUtils.lerp(from.z, to.z, u) + perpZ * bow,
          );
          ptsB[k].set(
            THREE.MathUtils.lerp(to.x, from.x, u) - perpX * bow,
            THREE.MathUtils.lerp(groundAtTo + 1.0, groundAtFrom + 1.0, u) + lift,
            THREE.MathUtils.lerp(to.z, from.z, u) - perpZ * bow,
          );
          rads[k] = 0.068 * (k / 13) * clampedScale * eSize * fade;
        }
        updateBoltGeo(trailAGeo, ptsA, rads, 4);
        updateBoltGeo(trailBGeo, ptsB, rads, 4);
        orbA.position.copy(ptsA[13]);
        orbB.position.copy(ptsB[13]);
        orbA.scale.setScalar(0.85 * clampedScale * eSize * fade);
        orbB.scale.setScalar(0.85 * clampedScale * eSize * fade);
      }

      const extraAnchor = isBerry ? from : to;
      const extraY = isBerry ? groundAtFrom : groundAtTo;
      for (const ex of extras) {
        const a = ex.phase + age * 4.2 * ctx.castSpinSign;
        ex.mesh.position.set(
          extraAnchor.x + Math.cos(a) * ex.r,
          extraY + 0.55 + Math.abs(Math.sin(age * 6 + ex.phase)) * 1.15 * clampedScale,
          extraAnchor.z + Math.sin(a) * ex.r,
        );
        ex.mesh.scale.setScalar((isBerry ? 0.58 : 0.32) * clampedScale * eSize * fade);
      }

      emitAcc += dt;
      if (p < 0.78 && emitAcc >= 0.08) {
        emitAcc = 0;
        particles.spawnBurst({
          x: THREE.MathUtils.lerp(from.x, to.x, 0.5),
          y: groundAtTo + 1.2,
          z: THREE.MathUtils.lerp(from.z, to.z, 0.5),
          kind: PARTICLE_KIND.PSYCHIC,
          count: 3,
          speedMin: 0.9,
          speedMax: 2.6,
          upBias: 1.5,
          spread: 1.2,
          radiusMin: 0.06,
          radiusMax: 0.12,
          lifeMin: 0.55,
          lifeMax: 1.1,
          palette: [0xffffff, 0x38bdf8, 0xf472b6, colBright],
        });
      }
      if (lightIndex >= 0) {
        ctx.lights[lightIndex].position.set(THREE.MathUtils.lerp(from.x, to.x, 0.5), groundAtTo + 1.5, THREE.MathUtils.lerp(from.z, to.z, 0.5));
        ctx.lights[lightIndex].intensity = Math.sin(p * Math.PI) * 2.5 * clampedScale;
      }
    },
  };
}
