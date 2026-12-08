import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_COMBAT_LAB_SEED,
  buildCombatDestructionShowcase,
  isPointInSightlineClearance,
} from './combatDestructionShowcase';
import { TRAILER_CRY_DEX_IDS, quantizeShotDurationToBeats } from './trailerAudioEngine';
import {
  checkTerrainRayOcclusion3D,
  createWorldTerrainHeightSampler,
} from './trailerCameraSolver';
import {
  REAL_CAPTURE_STAGE_SPLIT_PROGRESS,
  computeConsoleRevealTransform,
  createRayquazaCaptureRevealPayload,
  resolveCinemaSkillTheme,
  resolveRayquazaCaptureRevealState,
} from './trailerCinemaFxOverlay';
import {
  CAPTURE_BALL_REST_OFFSET,
  MAX_IMPACT_BLOOM_BOOST,
  MAX_SPRITE_RIM_STRENGTH,
  STAGE_ACTOR_VISUAL_METRICS,
  STAGE_PMD_ACTOR_IDS,
  TRAILER_STAGE_CLEARING,
  buildHd2dMontageShots,
  computeKineticStanceMotion,
  createCapturePokeballRig,
  createPmdStageActor,
  createProtectShieldDome,
  createSummonPokeballThrowRig,
  getShotContinuousAnchorXZ,
  getTrailerCryCuesForShot,
  resolveActorFacingVector,
  resolveContinuousTrailOrigin3D,
  resolveDirectorBeatCamera3D,
} from './trailerDirectorStudio';
import {
  ACTOR_CANONICAL_META,
  TRUE_FLYING_ACTOR_IDS,
  WILD_ACTOR_IDS,
  evaluateActorTrack,
  evaluateCameraBeat,
  isActorVisibleAt,
  type ActorId,
} from './trailerScreenplay';

describe('HD-2D Single-World Continuous Cinema Trailer Integration', () => {
  it('clears props near the camera lens and along the camera-to-subject corridor while preserving side scenery', () => {
    const corridor = {
      camX: 0,
      camZ: 20,
      lookX: 0,
      lookZ: 0,
      lensRadius: 7.0,
      corridorRadius: 5.0,
    };

    expect(isPointInSightlineClearance(2.0, 16.0, corridor)).toBe(true);
    expect(isPointInSightlineClearance(-3.2, 10.0, corridor)).toBe(true);
    expect(isPointInSightlineClearance(14.0, 6.0, corridor)).toBe(false);
    expect(isPointInSightlineClearance(-12.0, -4.0, corridor)).toBe(false);
  });

  it('quantizes shot durations cleanly to BPM musical beat grids', () => {
    const beat128 = 60 / 128;
    const dur6 = quantizeShotDurationToBeats(2.8, 128, 2, 4);
    expect(Math.round(dur6 / beat128)).toBe(6);

    const dur8 = quantizeShotDurationToBeats(3.6, 128, 2, 6);
    expect(Math.round(dur8 / beat128)).toBe(8);
  });

  it('enforces peaceful Act 1, clean Act 2 rescue, Act 3 lure-escape, zero-jump continuity, anti-Red Act 4, and Act 8 capture+console reveal', () => {
    const shots = buildHd2dMontageShots();
    expect(shots).toHaveLength(8);
    expect(shots.every((s) => s.scene === 'combat-lab')).toBe(true);

    // 1. Single seamless world: ZERO biome switches & ZERO seed switches!
    for (const s of shots) {
      expect(s.biome).toBe('verdant_forest');
      expect(s.seed).toEqual(DEFAULT_COMBAT_LAB_SEED);
    }
    expect(shots[0].resetLabArena).toBe(true);
    for (const s of shots.slice(1)) {
      expect(s.resetLabArena).toBeFalsy();
    }

    // 2. Peaceful golden morning Act 1 (6 calm wild actors including soaring Altaria & Butterfree,
    //    zero Rayquaza/skills before t=2.4s, moodShift at 2.4s!)
    const shot1 = shots[0];
    expect(shot1.heroParticipates).toBe(false);
    expect(shot1.weather).toBe('clear');
    expect(shot1.lighting).toBe('dawn_glory');
    expect(shot1.moodShift?.at).toBeGreaterThanOrEqual(2.2);
    expect(shot1.moodShift?.weather).toBe('storm');
    const visibleAt1s = (Object.keys(shot1.actors) as ActorId[]).filter((id) =>
      isActorVisibleAt(shot1, id, 1.0),
    );
    expect(visibleAt1s.sort()).toEqual([...WILD_ACTOR_IDS].sort());
    expect(visibleAt1s).toHaveLength(6);
    expect(visibleAt1s).toContain('altaria');
    expect(isActorVisibleAt(shot1, 'rayquaza', 2.0)).toBe(false);
    expect(isActorVisibleAt(shot1, 'rayquaza', 2.6)).toBe(true);
    expect(shot1.skillEvents.every((ev) => ev.at >= 2.2)).toBe(true);

    // 3. Clean 4-actor Act 2 rescue (no Red) with explicit 2-beat Rayquaza -> Bulbasaur/Snorlax cause-and-effect
    //    using skipWorldSkillVfx shield-only dome (ZERO opaque protect_barrier boulders / clutter skills!)
    const shot2 = shots[1];
    expect(shot2.heroParticipates).toBe(false);
    expect(Object.keys(shot2.actors)).toHaveLength(4);
    expect(shot2.actors.red).toBeUndefined();
    expect(shot2.cameraBeats).toHaveLength(2);
    expect(shot2.cameraBeats[0].id).toBe('s02_rayquaza_meteor_cast_ult');
    expect(shot2.cameraBeats[0].focusActor).toBe('rayquaza');
    expect(shot2.cameraBeats[1].id).toBe('s02_guardian_shield_rescue');
    expect(shot2.cameraBeats[1].focusActor).toBe('bulbasaur');
    const meteorEv = shot2.skillEvents.find((ev) => ev.skillId === 'draco_meteor');
    const shieldEv = shot2.skillEvents.find((ev) => Boolean(ev.triggerShield) && ev.skipWorldSkillVfx === true);
    expect(meteorEv?.caster).toBe('rayquaza');
    expect(meteorEv!.at).toBeLessThan(shot2.cameraBeats[0].endAt);
    expect(shieldEv?.caster).toBe('bulbasaur');
    expect(shieldEv?.triggerShield).toBeDefined();
    expect(shieldEv!.at).toBeGreaterThanOrEqual(shot2.cameraBeats[1].startAt);
    expect(evaluateActorTrack(shot2.actors.bulbasaur!, 2.35).stance).toBe('shield');
    expect(evaluateActorTrack(shot2.actors.snorlax!, 2.35).stance).toBe('shield');

    // Unified atmospheric lighting arc (golden morning -> cohesive Tempest Storm across Shots 2-7 -> smooth Shot 8 sunbreak)
    for (const s of shots.slice(1, 7)) {
      expect(s.lighting).toBe('storm_night');
      expect(s.opticsPreset).toBe('storm_kaiju');
    }
    expect(shots[7].lighting).toBe('storm_night');
    expect(shots[7].moodShift?.at).toBeCloseTo(0.35, 2);
    expect(shots[7].moodShift?.lighting).toBe('dawn_glory');
    expect(shots[7].moodShift?.weather).toBe('clear');

    // Zero clutter skills & strictly capped rimStrength <= 0.30 across all 8 shots!
    const forbiddenClutter = new Set([
      'protect_barrier',
      'synthesis',
      'helping_hand',
      'jungle_healing',
      'frenzy_plant',
    ]);
    for (const s of shots) {
      for (const ev of s.skillEvents) {
        expect(forbiddenClutter.has(ev.skillId)).toBe(false);
        if (ev.rimStrength !== undefined) {
          expect(ev.rimStrength).toBeLessThanOrEqual(MAX_SPRITE_RIM_STRENGTH);
        }
        if (ev.followUpImpact?.rimStrength !== undefined) {
          expect(ev.followUpImpact.rimStrength).toBeLessThanOrEqual(MAX_SPRITE_RIM_STRENGTH);
        }
      }
    }

    // 4. Act 3 Hero + Pikachu lure & escape run (>= 18m northeast) leaving wild trio behind
    const shot3 = shots[2];
    expect(shot3.heroParticipates).toBe(true);
    const redStart3 = evaluateActorTrack(shot3.actors.red!, 0);
    const redEnd3 = evaluateActorTrack(shot3.actors.red!, shot3.baseDurationSec);
    expect(Math.hypot(redEnd3.dx - redStart3.dx, redEnd3.dz - redStart3.dz)).toBeGreaterThanOrEqual(18);
    expect(isActorVisibleAt(shot3, 'eevee', 0.2)).toBe(true);
    expect(isActorVisibleAt(shot3, 'eevee', 3.2)).toBe(false);

    // 5. Exact world-space continuity (<= 4.0m handoff gap across all 7 consecutive shot pairs!)
    for (let i = 0; i < shots.length - 1; i++) {
      const a = shots[i];
      const b = shots[i + 1];
      for (const id of Object.keys(b.actors) as ActorId[]) {
        if (!a.actors[id] || !isActorVisibleAt(a, id, a.baseDurationSec) || !isActorVisibleAt(b, id, 0)) {
          continue;
        }
        const endA = evaluateActorTrack(a.actors[id]!, a.baseDurationSec);
        const startB = evaluateActorTrack(b.actors[id]!, 0);
        const ax = a.pursuitOffset[0] + endA.dx;
        const az = a.pursuitOffset[1] + endA.dz;
        const bx = b.pursuitOffset[0] + startB.dx;
        const bz = b.pursuitOffset[1] + startB.dz;
        expect(Math.hypot(bx - ax, bz - az)).toBeLessThanOrEqual(4.0);
      }
    }

    // 6. Zero wild clutter in Shots 4-7 + Shot 4 twin Pokéball summon throws & anti-Red camera guard!
    for (const s of shots.slice(3, 7)) {
      for (const wildId of WILD_ACTOR_IDS) {
        expect(s.actors[wildId]).toBeUndefined();
      }
    }
    const shot4 = shots[3];
    expect(shot4.cameraBeats.every((b) => b.focusActor !== 'red')).toBe(true);
    expect(shot4.cameraBeats.every((b) => b.framing === 'wide_tactical')).toBe(true);
    expect(shot4.summonThrows).toHaveLength(2);
    expect(shot4.summonThrows!.map((t) => t.targetActor).sort()).toEqual(['charizard', 'venusaur']);
    for (const st of shot4.summonThrows!) {
      expect(st.thrower).toBe('red');
      expect(st.at).toBeCloseTo(0.25, 2);
      expect(st.landAt).toBeCloseTo(1.15, 2);
      expect(shot4.actorPresence?.[st.targetActor]?.enterAt).toBeCloseTo(st.landAt, 2);
    }

    // 7. Film-grade concise subtitles + canonical 裂空座 spelling across every shot!
    for (const idx of [0, 1, 4, 5, 6]) {
      expect(shots[idx].subtitle).toBeNull();
    }
    const legacyRayquazaTypo = '\u70c8\u7a7a\u5750';
    for (const s of shots) {
      if (s.subtitle) {
        expect(s.subtitle.replace(/\s+/g, '').length).toBeLessThanOrEqual(12);
      }
      const serialized = JSON.stringify({
        shortLabel: s.shortLabel,
        titleZh: s.titleZh,
        subtitle: s.subtitle,
        bossBanner: s.bossBanner,
        titleCard: s.titleCard,
        cutIns: s.cameraBeats.map((b) => b.cutInBanner),
      });
      expect(serialized).not.toContain(legacyRayquazaTypo);
    }

    // 8. Shot 8 Pokéball capture timeline + Rayquaza absorption exit + tight victory semicircle + Handheld Console Reveal!
    const shot8 = shots[7];
    expect(shot8.subtitleEndAt).toBeDefined();
    expect(shot8.subtitleEndAt!).toBeLessThanOrEqual(1.85);
    expect(shot8.captureTimeline).toBeDefined();
    const tl = shot8.captureTimeline!;
    expect(tl.throwAt).toBeLessThan(tl.impactAt);
    expect(tl.impactAt).toBeLessThan(tl.absorbEndAt);
    expect(tl.wobbleStarts).toHaveLength(3);
    expect(tl.wobbleStarts[2]).toBeLessThan(tl.gotchaAt);
    expect(tl.gotchaAt).toBeLessThan(tl.consoleRevealStartAt);
    expect(tl.consoleRevealStartAt).toBeLessThan(tl.consoleRevealEndAt);
    expect(isActorVisibleAt(shot8, 'rayquaza', tl.impactAt)).toBe(true);
    expect(isActorVisibleAt(shot8, 'rayquaza', tl.absorbEndAt + 0.05)).toBe(false);
    const consoleEarly = computeConsoleRevealTransform(0.25);
    expect(consoleEarly.captureStage).toBe('who_is_it');
    expect(resolveRayquazaCaptureRevealState(0.25).stage).toBe('who_is_it');
    const consoleEnd = computeConsoleRevealTransform(1);
    expect(consoleEnd.scale).toBeCloseTo(1, 3);
    expect(consoleEnd.rotateYDeg).toBeCloseTo(0, 3);
    expect(consoleEnd.captureStage).toBe('pokedex_new');
    expect(resolveRayquazaCaptureRevealState(REAL_CAPTURE_STAGE_SPLIT_PROGRESS).stage).toBe('pokedex_new');
    const rayquazaPayload = createRayquazaCaptureRevealPayload();
    expect(rayquazaPayload.dexId).toBe(384);
    expect(rayquazaPayload.isAlpha).toBe(true);

    // Shot 8 tension close-up & Rayquaza settle point match CAPTURE_BALL_REST_OFFSET = [2.6, -1.2],
    // AND the wobble camera sits cleanly east-southeast with ZERO squad actors blocking camera -> Pokéball!
    expect(CAPTURE_BALL_REST_OFFSET).toEqual([2.6, -1.2]);
    const rqSettle = evaluateActorTrack(shot8.actors.rayquaza!, tl.absorbEndAt);
    expect(rqSettle.dx).toBeCloseTo(CAPTURE_BALL_REST_OFFSET[0], 1);
    expect(rqSettle.dz).toBeCloseTo(CAPTURE_BALL_REST_OFFSET[1], 1);
    const wobbleBeat = shot8.cameraBeats.find((b) => b.id === 's08_pokeball_wobble_tension');
    expect(wobbleBeat?.lookOffsetFromAnchor?.[0]).toBeCloseTo(CAPTURE_BALL_REST_OFFSET[0], 1);
    expect(wobbleBeat?.lookOffsetFromAnchor?.[2]).toBeCloseTo(CAPTURE_BALL_REST_OFFSET[1], 1);
    expect(wobbleBeat?.camOffsetFromAnchor?.[0]).toBeGreaterThan(CAPTURE_BALL_REST_OFFSET[0] + 4.0);
    for (const tCheck of [2.8, 3.6, 4.5]) {
      const eb = evaluateCameraBeat(shot8.cameraBeats, tCheck)!;
      const [camX, , camZ] = eb.camOffset!;
      const [ballX, , ballZ] = eb.lookOffset!;
      const segDx = ballX - camX;
      const segDz = ballZ - camZ;
      const segLen2 = segDx * segDx + segDz * segDz;
      for (const squadId of ['red', 'pikachu', 'charizard', 'venusaur'] as const) {
        const st = evaluateActorTrack(shot8.actors[squadId]!, tCheck);
        const proj = ((st.dx - camX) * segDx + (st.dz - camZ) * segDz) / Math.max(1e-4, segLen2);
        const inFrontBetween = proj > 0.05 && proj < 0.95;
        if (inFrontBetween) {
          const px = camX + segDx * proj;
          const pz = camZ + segDz * proj;
          expect(Math.hypot(st.dx - px, st.dz - pz)).toBeGreaterThan(2.5);
        }
      }
    }
  });

  it('gives EVERY stage actor a high-contrast terrain-hugging contact shadow, golden Charizard stature, and true flying sprites only', () => {
    // 1. Golden Charizard visual scale calibration: 6.15m quad (vis ~3.88m tall, ~4.37m wide) —
    //    proud & heroic alongside Venusaur, while clearly sleeker than colossal 12.5m Rayquaza!
    const zardMetric = STAGE_ACTOR_VISUAL_METRICS.charizard;
    const venuMetric = STAGE_ACTOR_VISUAL_METRICS.venusaur;
    const rayMetric = STAGE_ACTOR_VISUAL_METRICS.rayquaza;
    expect(zardMetric.pmdSheetFile).toBe('/sprites/pmd/6-fly.png');
    expect(zardMetric.renderScale).toBeCloseTo(6.15, 2);
    expect(zardMetric.visibleHeightMeters).toBeGreaterThanOrEqual(3.75);
    expect(zardMetric.visibleHeightMeters).toBeLessThan(rayMetric.visibleHeightMeters * 0.5);
    expect(zardMetric.visibleWidthMeters).toBeGreaterThanOrEqual(venuMetric.visibleWidthMeters);

    // 2. Airborne sprite integrity: ONLY true wing-flapping / sky-hovering species fly (zero folded-wing air-walkers!)
    const airborneFromMetrics = STAGE_PMD_ACTOR_IDS.filter((id) => STAGE_ACTOR_VISUAL_METRICS[id].isAirborneSprite);
    expect(airborneFromMetrics.sort()).toEqual([...TRUE_FLYING_ACTOR_IDS].sort());
    expect(STAGE_ACTOR_VISUAL_METRICS.altaria.pmdSheetFile).toBe('/sprites/pmd/334-walk.png');

    // 3. Every single one of the 10 PMD stage actors constructs a dedicated native-translucent ground contactShadow mesh
    //    seated at groundY + 0.14 with radius >= scale * 0.44, polygonOffset, slope hugging, and altitude falloff!
    const camPos = new THREE.Vector3(0, 6, 16);
    const slopedNormal = new THREE.Vector3(0.18, 0.96, -0.21).normalize();
    for (const id of STAGE_PMD_ACTOR_IDS) {
      const meta = ACTOR_CANONICAL_META[id];
      const metric = STAGE_ACTOR_VISUAL_METRICS[id];
      const actor = createPmdStageActor(id, meta.dexId ?? '25', metric.renderScale);

      expect(actor.contactShadow).toBeInstanceOf(THREE.Mesh);
      expect(actor.contactShadow.userData.pixelStyleAlwaysNative).toBe(true);
      expect(actor.contactShadowMat.transparent).toBe(true);
      expect(actor.contactShadowMat.depthWrite).toBe(false);
      expect(actor.contactShadowMat.polygonOffset).toBe(true);
      expect(actor.contactShadowMat.map).not.toBeNull();
      expect(actor.contactShadow.renderOrder).toBeGreaterThanOrEqual(12);

      // Visibility strictly tracks setVisible
      expect(actor.contactShadow.visible).toBe(false);
      actor.setVisible(true);
      expect(actor.contactShadow.visible).toBe(true);

      // Grounded pose at groundY = 2.0 on sloped terrain
      actor.root.position.set(3.0, 2.0, -4.0);
      actor.updatePose({
        camPos,
        nowSec: 0,
        faceX: 1,
        faceZ: 0,
        animTime: 0,
        bobAmp: 0,
        groundY: 2.0,
        terrainNormal: slopedNormal,
        modelScale: 1.0,
      });
      const groundedScaleX = actor.contactShadow.scale.x;
      const groundedOpacity = actor.contactShadowMat.opacity;
      expect(actor.contactShadow.position.x).toBeCloseTo(3.0, 4);
      expect(actor.contactShadow.position.y).toBeCloseTo(2.14, 4);
      expect(actor.contactShadow.position.z).toBeCloseTo(-4.0, 4);
      expect(groundedScaleX).toBeGreaterThanOrEqual(metric.renderScale * 0.88 - 1e-3);
      expect(groundedOpacity).toBeCloseTo(0.64, 2);

      // Elevated airborne pose (+5m above ground) shrinks & softens ground contact shadow smoothly!
      actor.root.position.set(3.0, 7.0, -4.0);
      actor.updatePose({
        camPos,
        nowSec: 0,
        faceX: 1,
        faceZ: 0,
        animTime: 0,
        bobAmp: 0,
        groundY: 2.0,
        terrainNormal: slopedNormal,
        modelScale: 1.0,
      });
      expect(actor.contactShadow.position.y).toBeCloseTo(2.14, 4);
      expect(actor.contactShadow.scale.x).toBeLessThan(groundedScaleX);
      expect(actor.contactShadowMat.opacity).toBeLessThan(groundedOpacity);

      actor.setVisible(false);
      expect(actor.contactShadow.visible).toBe(false);
      actor.dispose();
    }
  });

  it('keeps Protect dome, twin summon throws, and capture beam natively translucent with compact radii & dome-clear rescue distance', () => {
    const shots = buildHd2dMontageShots();

    // 1. Crystal-clear Protect Shield Dome (pixelStyleAlwaysNative + low opacity <= 0.22)
    const dome = createProtectShieldDome();
    dome.trigger(new THREE.Vector3(2.8, 0, -2.2), 1.5);
    dome.tick(0.25, 1.0);
    const domeMeshes: THREE.Mesh[] = [];
    dome.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) domeMeshes.push(obj);
    });
    expect(domeMeshes.length).toBeGreaterThanOrEqual(3);
    for (const m of domeMeshes) {
      expect(m.userData.pixelStyleAlwaysNative).toBe(true);
    }
    const domeFillMat = domeMeshes[0].material as THREE.MeshBasicMaterial;
    expect(domeFillMat.opacity).toBeLessThanOrEqual(0.22);
    expect(domeFillMat.depthWrite).toBe(false);
    dome.dispose();

    // 2. Shot 2 Beat 2A (colossal Rayquaza >= 16m) & Beat 2B (rescue minDistMeters >= 12m, crisp maxDofBoost <= 0.72)
    const shot2 = shots[1];
    const flatTerrain = () => 0;
    const anchor = new THREE.Vector3(0, 0, 0);
    const evalShot2Actors = (t: number) => {
      const m: Partial<Record<ActorId, THREE.Vector3>> = {};
      for (const [k, track] of Object.entries(shot2.actors)) {
        if (!track?.length) continue;
        const st = evaluateActorTrack(track, t);
        m[k as ActorId] = new THREE.Vector3(st.dx, st.dy, st.dz);
      }
      return m;
    };
    const rqActors = evalShot2Actors(1.0);
    const rqCut = resolveDirectorBeatCamera3D({
      evalBeat: evaluateCameraBeat(shot2.cameraBeats, 1.0)!,
      anchorWorld: anchor,
      actorWorldPos: rqActors,
      getWorldTerrainHeight: flatTerrain,
      modelScale: 1.0,
    });
    expect(rqCut.solved.position.distanceTo(rqActors.rayquaza!)).toBeGreaterThanOrEqual(20.5);
    expect(rqCut.fov).toBeGreaterThanOrEqual(33);
    expect(rqCut.dofBoost ?? 1).toBeLessThanOrEqual(1.15);

    const rescueActors = evalShot2Actors(2.4);
    const rescueCut = resolveDirectorBeatCamera3D({
      evalBeat: evaluateCameraBeat(shot2.cameraBeats, 2.4)!,
      anchorWorld: anchor,
      actorWorldPos: rescueActors,
      getWorldTerrainHeight: flatTerrain,
      modelScale: 1.0,
    });
    expect(rescueCut.solved.position.distanceTo(rescueActors.bulbasaur!)).toBeGreaterThanOrEqual(12.0);
    expect(rescueCut.fov).toBeGreaterThanOrEqual(33);
    expect(rescueCut.dofBoost ?? 1).toBeLessThanOrEqual(0.72);

    // 3. Shot 4 Sleek Twin Pokéball Summon Throw Rig (compact <= 1.7m burst, <= 0.35s fade, pixelStyleAlwaysNative)
    const summonRig = createSummonPokeballThrowRig();
    const dummyPositions = {} as Record<ActorId, THREE.Vector3>;
    for (const id of Object.keys(ACTOR_CANONICAL_META) as ActorId[]) {
      dummyPositions[id] = new THREE.Vector3(0, 0, 0);
    }
    dummyPositions.red.set(-10.8, 0, 6.2);
    dummyPositions.charizard.set(-4.0, 4.5, -3.0);
    dummyPositions.venusaur.set(1.0, 0, 4.0);
    const shot4Throws = shots[3].summonThrows!;
    summonRig.update({
      shotAge: 1.25,
      throws: shot4Throws,
      livePositions: dummyPositions,
      getGroundY: () => 0,
      modelScale: 1.0,
    });
    let checkedBursts = 0;
    summonRig.root.traverseVisible((obj) => {
      if (obj instanceof THREE.Mesh) {
        const mat = obj.material as THREE.MeshBasicMaterial;
        if (mat.transparent) {
          expect(obj.userData.pixelStyleAlwaysNative).toBe(true);
          expect(obj.scale.x).toBeLessThanOrEqual(1.7);
          checkedBursts++;
        }
      }
    });
    expect(checkedBursts).toBeGreaterThanOrEqual(4);
    summonRig.update({
      shotAge: 1.55,
      throws: shot4Throws,
      livePositions: dummyPositions,
      getGroundY: () => 0,
      modelScale: 1.0,
    });
    expect(summonRig.root.visible).toBe(false);
    summonRig.dispose();

    // 4. Shot 8 Translucent Layered Capture Beam (inner core <= 0.60, aura <= 0.25, 3 rising rings, all native translucent!)
    const capRig = createCapturePokeballRig();
    const tl = shots[7].captureTimeline!;
    capRig.update({
      shotAge: (tl.impactAt + tl.absorbEndAt) * 0.5,
      simDt: 1 / 60,
      timeline: tl,
      redHandPos: new THREE.Vector3(-2.0, 1.5, 0.8),
      rayquazaPos: new THREE.Vector3(2.6, 0.2, -1.2),
      restPos: new THREE.Vector3(2.6, 0, -1.2),
      restGroundY: 0,
      modelScale: 1.0,
    });
    let additiveTranslucentCount = 0;
    capRig.root.traverseVisible((obj) => {
      if (obj instanceof THREE.Mesh) {
        const mat = obj.material as THREE.MeshBasicMaterial;
        if (mat.transparent && mat.blending === THREE.AdditiveBlending) {
          expect(obj.userData.pixelStyleAlwaysNative).toBe(true);
          expect(mat.depthWrite).toBe(false);
          expect(mat.opacity).toBeLessThanOrEqual(0.75);
          additiveTranslucentCount++;
        }
      }
    });
    // Core + aura + 3 rising capture rings = 5 visibly active layered translucent meshes!
    expect(additiveTranslucentCount).toBe(5);
    capRig.dispose();
  });

  it('delivers kinetic HD-2D sprite stance motion, capped unblown rim lighting, crisp cut-in FOV floors, and auto-collapsed premiere dock mode', () => {
    // 1. Kinetic stance motion (zero cardboard gliding on ice!)
    const sprintMot = computeKineticStanceMotion({
      stance: 'sprint',
      animTime: 0.14,
      isAerial: false,
      speed: 6.2,
      baseScale: 2.0,
      modelScale: 1.0,
    });
    expect(sprintMot.hopY).toBeGreaterThan(0);
    expect(sprintMot.emitFootDust).toBe(true);

    const windupMot = computeKineticStanceMotion({
      stance: 'windup',
      animTime: 0.5,
      isAerial: false,
      speed: 0,
      baseScale: 5.28,
      modelScale: 1.0,
    });
    expect(windupMot.scaleXMult).toBeGreaterThan(1.05);
    expect(windupMot.scaleYMult).toBeLessThan(0.95);

    const dashMot = computeKineticStanceMotion({
      stance: 'strike_dash',
      animTime: 0.5,
      isAerial: false,
      speed: 12,
      baseScale: 1.94,
      modelScale: 1.0,
    });
    expect(dashMot.scaleXMult).toBeLessThan(0.95);
    expect(dashMot.scaleYMult).toBeGreaterThan(1.05);

    const staggerMot = computeKineticStanceMotion({
      stance: 'stagger',
      animTime: 0.12,
      isAerial: false,
      speed: 0,
      baseScale: 12.5,
      modelScale: 1.0,
    });
    expect(Math.abs(staggerMot.shudderX)).toBeGreaterThan(0.01);

    const celebrateMot = computeKineticStanceMotion({
      stance: 'celebrate',
      animTime: 0.08,
      isAerial: false,
      speed: 0,
      baseScale: 1.94,
      modelScale: 1.0,
    });
    expect(celebrateMot.hopY).toBeGreaterThan(0);

    const flyMot = computeKineticStanceMotion({
      stance: 'fly_strafe',
      animTime: 0.3,
      isAerial: true,
      speed: 5.0,
      baseScale: 6.15,
      modelScale: 1.0,
    });
    expect(Math.abs(flyMot.hopY)).toBeGreaterThan(0.01);

    // 2. Capped sprite rim exposure & subtle bloom bounds (Pikachu never blows out into a solid neon blob!)
    expect(MAX_SPRITE_RIM_STRENGTH).toBeLessThanOrEqual(0.3);
    expect(MAX_IMPACT_BLOOM_BOOST).toBeLessThanOrEqual(0.16);
    const pika = createPmdStageActor('pikachu', '25', STAGE_ACTOR_VISUAL_METRICS.pikachu.renderScale);
    pika.setVisible(true);
    pika.rimTintHex = 0xffe066;
    pika.rimTintStrength = 3.0; // extreme input must be clamped by MAX_SPRITE_RIM_STRENGTH!
    pika.updatePose({
      camPos: new THREE.Vector3(0, 4, 10),
      nowSec: 0,
      faceX: 1,
      faceZ: 0,
      animTime: 0,
      groundY: 0,
      modelScale: 1.0,
    });
    expect(pika.mat.color.r).toBeLessThanOrEqual(1.12);
    expect(pika.mat.color.g).toBeLessThanOrEqual(1.12);
    pika.dispose();

    // 3. Authentic Pokémon cry schedule matches EVERY actual Shots 1-7 ID in buildBattleScreenplay() (zero dead switch arms!)
    const shots = buildHd2dMontageShots();
    const validCryDexSet = new Set<string>(TRAILER_CRY_DEX_IDS);
    for (const s of shots.slice(0, 7)) {
      const cues = getTrailerCryCuesForShot(s.id);
      expect(cues.length).toBeGreaterThanOrEqual(1);
      for (const c of cues) {
        expect(validCryDexSet.has(c.dexId)).toBe(true);
        expect(c.at).toBeGreaterThan(0);
        expect(c.at).toBeLessThan(s.baseDurationSec);
      }
    }
    expect(getTrailerCryCuesForShot(shots[0].id).map((c) => c.dexId)).toEqual(['384']);
    expect(getTrailerCryCuesForShot(shots[1].id).map((c) => c.dexId)).toEqual(['384', '1']);
    expect(getTrailerCryCuesForShot(shots[3].id).map((c) => c.dexId)).toEqual(['6', '3']);
    expect(getTrailerCryCuesForShot(shots[5].id).map((c) => c.dexId)).toEqual(['3']);
    expect(getTrailerCryCuesForShot(shots[7].id)).toHaveLength(0);

    // 4. Full-viewport cinema premiere auto-collapse hooks & real Pokémon cry wiring in studio source
    const studioSrc = readFileSync(resolve(__dirname, 'trailerDirectorStudio.ts'), 'utf8');
    expect(studioSrc).toContain('trailer-dock-collapsed');
    expect(studioSrc).toContain('trailer-mini-controls');
    expect(studioSrc).toContain('preloadCries(TRAILER_CRY_DEX_IDS)');
    expect(studioSrc).toContain("audio.playFoley('pokeball_wobble')");
    expect(studioSrc).toContain("audio.playFoley('pokeball_gotcha')");
    expect(studioSrc).toContain('if (!ev.skipWorldSkillVfx)');
    expect(studioSrc).toContain("tr.kind !== 'hard_cut'");
    expect(studioSrc).toContain('elapsedSec: uiElapsedClock');
  });

  it('resolves actor facing vectors from explicit targets, directional vectors, and analytical travel velocity', () => {
    const livePos: Partial<Record<ActorId, THREE.Vector3>> = {
      pikachu: new THREE.Vector3(0, 0, 0),
      rayquaza: new THREE.Vector3(12, 4, -5),
      psyduck: new THREE.Vector3(4, 0, 2),
    };

    const toBoss = resolveActorFacingVector(
      'pikachu',
      {
        dx: 0,
        dy: 0,
        dz: 0,
        vx: -4,
        vz: 3,
        stance: 'brace',
        faceTarget: 'rayquaza',
        tiltZ: 0,
        stretchY: 1,
      },
      livePos,
      { x: 1, z: 0 },
    );
    expect(toBoss.x).toBeCloseTo(12 / 13, 4);
    expect(toBoss.z).toBeCloseTo(-5 / 13, 4);

    const escapeDir = resolveActorFacingVector(
      'psyduck',
      {
        dx: 4,
        dy: 0,
        dz: 2,
        vx: -8,
        vz: 6,
        stance: 'evacuate',
        tiltZ: 0,
        stretchY: 1,
      },
      livePos,
      { x: 1, z: 0 },
    );
    expect(escapeDir.x).toBeCloseTo(-0.8, 4);
    expect(escapeDir.z).toBeCloseTo(0.6, 4);
  });

  it('routes all 5 elemental cut-ins through computeUltimateCutInPose3D with whip-zoom FOV, Dutch roll, and elemental themes', () => {
    const shots = buildHd2dMontageShots();
    const flatTerrain = () => 0;
    const anchor = new THREE.Vector3(0, 0, 0);

    const cutInBeats = shots.flatMap((shot) =>
      shot.cameraBeats
        .filter((b) => Boolean(b.cutInBanner))
        .map((beat) => ({ shot, beat })),
    );
    expect(cutInBeats.length).toBeGreaterThanOrEqual(5);

    const seenThemes = new Set<string>();
    for (const { shot, beat } of cutInBeats) {
      const themeSpec = resolveCinemaSkillTheme({
        theme: beat.cutInBanner?.theme,
        skillZh: beat.cutInBanner?.skillZh,
        skillEn: beat.cutInBanner?.skillEn,
      });
      seenThemes.add(themeSpec.id);

      const dur = beat.endAt - beat.startAt;
      const tClimax = beat.startAt + dur * 0.52;
      const tRelease = beat.startAt + dur * 0.92;

      const buildActorMap = (t: number) => {
        const m: Partial<Record<ActorId, THREE.Vector3>> = {};
        for (const [idStr, track] of Object.entries(shot.actors)) {
          if (!track?.length) continue;
          const st = evaluateActorTrack(track, t);
          m[idStr as ActorId] = new THREE.Vector3(st.dx, st.dy, st.dz);
        }
        return m;
      };

      const climaxRes = resolveDirectorBeatCamera3D({
        evalBeat: evaluateCameraBeat(shot.cameraBeats, tClimax)!,
        anchorWorld: anchor,
        actorWorldPos: buildActorMap(tClimax),
        getWorldTerrainHeight: flatTerrain,
        modelScale: 1.0,
      });
      const releaseRes = resolveDirectorBeatCamera3D({
        evalBeat: evaluateCameraBeat(shot.cameraBeats, tRelease)!,
        anchorWorld: anchor,
        actorWorldPos: buildActorMap(tRelease),
        getWorldTerrainHeight: flatTerrain,
        modelScale: 1.0,
      });

      expect(climaxRes.usedUltimateCutInPose).toBe(true);
      expect(climaxRes.fov).toBeLessThan(releaseRes.fov);
      expect(Math.abs(climaxRes.rollZ)).toBeGreaterThan(0.04);
      expect(climaxRes.focusDistOverride).toBeDefined();
      expect(climaxRes.letterboxBoost).toBeGreaterThan(0.1);
      expect(climaxRes.solved.stillOccluded).toBe(false);
    }

    expect(seenThemes).toEqual(new Set(['dragon', 'protect', 'fire', 'solar', 'electric']));
  });

  it('runs the entire 8-shot trail along ONE continuous physical corridor with ZERO rerollWorld, anti-Red Act 4 framing, and ZERO terrain occlusion', () => {
    const shots = buildHd2dMontageShots();
    const lab = buildCombatDestructionShowcase({
      biome: shots[0].biome,
      seed: shots[0].seed,
    });
    const rerollSpy = vi.spyOn(lab, 'rerollWorld');
    lab.setPracticeActorsHidden(true);
    lab.setCompanionHidden(true);

    // Pick ONE single unbroken corridor origin for all 8 shots (ZERO per-shot pocket jumps!)
    const sp = lab.getSpawnOrigin();
    const corridor = resolveContinuousTrailOrigin3D({
      originX: sp[0],
      originZ: sp[2],
      shots,
      getTerrainHeight: lab.getTerrainHeightAt,
    });
    const reelBaseOrigin = { x: corridor.x, z: corridor.z };

    const sampler = createWorldTerrainHeightSampler(lab.getTerrainHeightAt, 1.0);
    const camPos = new THREE.Vector3();
    const lookAt = new THREE.Vector3();
    const camObj = new THREE.PerspectiveCamera(54, 16 / 9, 0.15, 2000);
    const heroSlidePos = new THREE.Vector3();
    let totalBeatsVerified = 0;

    for (let sIdx = 0; sIdx < shots.length; sIdx++) {
      const shot = shots[sIdx];
      const xz = getShotContinuousAnchorXZ(reelBaseOrigin, shot.pursuitOffset);
      const anchor = new THREE.Vector3(xz.x, sampler(xz.x, xz.z), xz.z);

      lab.setStageClearing(
        { x: anchor.x + TRAILER_STAGE_CLEARING.dx, z: anchor.z + TRAILER_STAGE_CLEARING.dz },
        TRAILER_STAGE_CLEARING.radius,
      );
      heroSlidePos.set(anchor.x, anchor.y + 0.02, anchor.z);
      lab.tick(0.05, sIdx * 4.5 + 0.05, heroSlidePos, camObj);
      expect(lab.getTerrainVisualState().biome).toBe('verdant_forest');

      for (const beat of shot.cameraBeats) {
        const sampleTimes = [
          beat.startAt + 0.05,
          (beat.startAt + Math.min(beat.endAt, shot.baseDurationSec)) * 0.5,
          Math.min(beat.endAt - 0.05, shot.baseDurationSec),
        ];

        let prevAz: number | undefined;
        for (const t of sampleTimes) {
          const actorWorldPos: Partial<Record<ActorId, THREE.Vector3>> = {};
          for (const [idStr, track] of Object.entries(shot.actors)) {
            if (!track || track.length === 0) continue;
            const id = idStr as ActorId;
            const st = evaluateActorTrack(track, t);
            const wx = anchor.x + st.dx;
            const wz = anchor.z + st.dz;
            const gy = sampler(wx, wz);
            actorWorldPos[id] = new THREE.Vector3(wx, gy + st.dy, wz);
          }

          const evalBeat = evaluateCameraBeat(shot.cameraBeats, t);
          expect(evalBeat).not.toBeNull();

          const res = resolveDirectorBeatCamera3D({
            evalBeat: evalBeat!,
            anchorWorld: anchor,
            actorWorldPos,
            getWorldTerrainHeight: sampler,
            modelScale: 1.0,
            preferredAzimuthDeg: prevAz,
            outCamPos: camPos,
            outLookAt: lookAt,
          });
          prevAz = res.solved.appliedAzimuthDeg;

          // Act 4 anti-Red camera guard: lookAt stays strictly on Pokémon battle clash (>= 10m away from Red!)
          if (sIdx === 3 && actorWorldPos.red) {
            const lookDistFromRed = Math.hypot(
              res.solved.lookAt.x - actorWorldPos.red.x,
              res.solved.lookAt.z - actorWorldPos.red.z,
            );
            expect(lookDistFromRed).toBeGreaterThanOrEqual(10.0);
          }

          // Hard guarantee 1: camera lens NEVER clips into terrain beneath it
          const minCamClear = res.usedUltimateCutInPose ? 1.0 : res.isCloseUp ? 1.4 : 1.8;
          expect(res.solved.position.y).toBeGreaterThanOrEqual(
            sampler(res.solved.position.x, res.solved.position.z) + minCamClear - 1e-3,
          );

          // Hard guarantee 2: zero terrain occlusion along the 24-sample sightline!
          const rayClear = res.usedUltimateCutInPose ? 0.95 : res.isCloseUp ? 0.85 : 1.05;
          const verifyRay = checkTerrainRayOcclusion3D(
            res.solved.position,
            res.solved.lookAt,
            sampler,
            24,
            rayClear,
          );
          expect(verifyRay.occluded).toBe(false);
          expect(res.solved.stillOccluded).toBe(false);
          totalBeatsVerified++;
        }
      }
    }

    expect(rerollSpy).not.toHaveBeenCalled();
    expect(totalBeatsVerified).toBeGreaterThanOrEqual(50);
    lab.dispose();
  });

  it('reroutes low-angle ultimate & rescue close-up cameras cleanly around a tall dirt mound placed directly on the sightline', () => {
    const shots = buildHd2dMontageShots();
    const rescueShot = shots[1];
    const evalBeat = evaluateCameraBeat(rescueShot.cameraBeats, 2.35)!; // s02_guardian_shield_rescue
    const anchor = new THREE.Vector3(0, 0, 0);
    const bulbasaurPos = new THREE.Vector3(2.8, 0, -2.0);
    const rayquazaPos = new THREE.Vector3(9.2, 6.0, -6.2);
    const actorWorldPos: Partial<Record<ActorId, THREE.Vector3>> = {
      bulbasaur: bulbasaurPos,
      rayquaza: rayquazaPos,
    };

    // Place a tall 5.2m dirt mound squarely between the solved flat-ground camera and Bulbasaur!
    const flatRes = resolveDirectorBeatCamera3D({
      evalBeat,
      anchorWorld: anchor,
      actorWorldPos,
      getWorldTerrainHeight: () => 0,
      modelScale: 1.0,
    });
    const moundX = (flatRes.solved.position.x + flatRes.solved.lookAt.x) * 0.5;
    const moundZ = (flatRes.solved.position.z + flatRes.solved.lookAt.z) * 0.5;
    const moundTerrain = (wx: number, wz: number): number => {
      const d2 = (wx - moundX) ** 2 + (wz - moundZ) ** 2;
      return 5.2 * Math.exp(-d2 / 4.5);
    };

    const res = resolveDirectorBeatCamera3D({
      evalBeat,
      anchorWorld: anchor,
      actorWorldPos,
      getWorldTerrainHeight: moundTerrain,
      modelScale: 1.0,
    });

    expect(res.isCloseUp).toBe(true);
    expect(res.solved.occludedOriginally).toBe(true);
    expect(res.solved.stillOccluded).toBe(false);
    expect(
      checkTerrainRayOcclusion3D(res.solved.position, res.solved.lookAt, moundTerrain, 24, 0.85).occluded,
    ).toBe(false);
  });
});
