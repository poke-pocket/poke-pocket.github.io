import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { SURVIVOR_SKILLS } from '../../../src/data/survivorsTactics';
import { BIOME_PALETTES } from '../../../src/data/worldTextures3D';
import { DEFAULT_COMBAT_LAB_SEED } from './combatDestructionShowcase';
import {
  ACTOR_CANONICAL_META,
  HERO_SQUAD_ACTOR_IDS,
  TRUE_FLYING_ACTOR_IDS,
  WILD_ACTOR_IDS,
  buildBattleScreenplay,
  evaluateActorTrack,
  evaluateCameraBeat,
  isActorVisibleAt,
  type ActorId,
  type ActorKeyframe,
  type ScreenplayShot,
} from './trailerScreenplay';

function distXZ(a: { dx: number; dz: number }, b: { dx: number; dz: number }): number {
  return Math.hypot(a.dx - b.dx, a.dz - b.dz);
}

function worldPosAt(shot: ScreenplayShot, actorId: ActorId, t: number): { wx: number; wz: number } {
  const st = evaluateActorTrack(shot.actors[actorId]!, t);
  return {
    wx: shot.pursuitOffset[0] + st.dx,
    wz: shot.pursuitOffset[1] + st.dz,
  };
}

describe('POKé POCKET Continuous Single-World Cinema Screenplay', () => {
  const shots = buildBattleScreenplay();

  it('runs all 8 shots in ONE seamless verdant_forest world with monotonic forward pursuitOffset and ZERO mid-reel arena resets', () => {
    expect(shots).toHaveLength(8);
    expect(shots.every((s) => s.scene === 'combat-lab')).toBe(true);

    for (let i = 0; i < shots.length; i++) {
      const shot = shots[i];
      expect(shot.biome).toBe('verdant_forest');
      expect(BIOME_PALETTES[shot.biome]).toBeDefined();
      expect(shot.seed).toEqual(DEFAULT_COMBAT_LAB_SEED);
      if (i > 0) {
        expect(shot.resetLabArena).not.toBe(true);
      }
    }

    expect(shots[0].pursuitOffset).toEqual([0, 0]);
    let prevDist = 0;
    for (let i = 1; i < shots.length; i++) {
      const [prevOx, prevOz] = shots[i - 1].pursuitOffset;
      const [ox, oz] = shots[i].pursuitOffset;
      const dist = Math.hypot(ox, oz);
      expect(dist).toBeGreaterThan(prevDist);
      expect(ox).toBeGreaterThan(prevOx);
      expect(oz).toBeLessThan(prevOz);
      prevDist = dist;
    }
    expect(prevDist).toBeGreaterThanOrEqual(90);
  });

  it('keeps subtitles ultra-minimal (<= 12 chars), null on pure visual shots, and uses canonical "裂空座" spelling everywhere', () => {
    for (const idx of [0, 1, 4, 5, 6]) {
      expect(shots[idx].subtitle).toBeNull();
    }

    expect(shots[2].subtitle).toBe('喂——看这边！');
    expect(shots[3].subtitle).toBe('去吧，喷火龙、妙蛙花！');
    expect(shots[7].subtitle).toBe('收服它！');
    expect(shots[7].subtitleEndAt).toBe(1.85);

    for (const shot of shots) {
      if (shot.subtitle) {
        expect(shot.subtitle.length, `${shot.id} subtitle too wordy`).toBeLessThanOrEqual(12);
      }
    }

    // Zero "烈空坐" spelling typos anywhere in trailerScreenplay.ts!
    const here = dirname(fileURLToPath(import.meta.url));
    const source = readFileSync(resolve(here, 'trailerScreenplay.ts'), 'utf8');
    expect(source).not.toContain('烈空坐');
    expect(shots[0].bossBanner?.titleZh).toContain('裂空座');
  });

  it('opens Shot 1 with a rich, peaceful 6-actor sunlit meadow (4 ground + 2 true fliers, zero Rayquaza/skills before t=2.4s)', () => {
    const shot1 = shots[0];
    expect(shot1.heroParticipates).toBe(false);
    expect(shot1.weather).toBe('clear');
    expect(shot1.lighting).toBe('dawn_glory');
    expect(shot1.moodShift?.at).toBe(2.4);

    for (const shot of shots.slice(0, 2)) {
      for (const heroId of HERO_SQUAD_ACTOR_IDS) {
        expect(shot.actors[heroId]).toBeUndefined();
      }
      for (const ev of shot.skillEvents) {
        expect(HERO_SQUAD_ACTOR_IDS).not.toContain(ev.caster);
      }
    }

    for (const t of [0.0, 0.9, 1.8, 2.3]) {
      const visibleActors = (Object.keys(shot1.actors) as ActorId[]).filter((id) =>
        isActorVisibleAt(shot1, id, t),
      );
      expect(visibleActors).toHaveLength(6);
      expect(visibleActors.sort()).toEqual([...WILD_ACTOR_IDS].sort());
      expect(visibleActors).not.toContain('rayquaza');
    }

    expect(evaluateActorTrack(shot1.actors.butterfree!, 1.2).dy).toBeGreaterThanOrEqual(2.2);
    expect(evaluateActorTrack(shot1.actors.altaria!, 1.2).dy).toBeGreaterThanOrEqual(4.4);
    expect(ACTOR_CANONICAL_META.altaria.dexId).toBe('334');
    expect(shot1.skillEvents.every((ev) => ev.at >= 2.4)).toBe(true);
    expect(isActorVisibleAt(shot1, 'rayquaza', 2.5)).toBe(true);

    // Every sustained airborne actor or flying stance across ALL 8 shots MUST be a true wing-flapping / sky-hovering species!
    for (const shot of shots) {
      for (const [actorId, track] of Object.entries(shot.actors) as [ActorId, ActorKeyframe[]][]) {
        const usesFlyingStance = track.some((k) => k.stance === 'fly_strafe' || k.stance === 'swoop_dive');
        const hasDefaultAirAlt = ACTOR_CANONICAL_META[actorId].defaultAirAlt > 0;
        if (usesFlyingStance || hasDefaultAirAlt) {
          expect(
            TRUE_FLYING_ACTOR_IDS,
            `${shot.id}:${actorId} is airborne/flying without a true flying PMD sheet`,
          ).toContain(actorId);
        }
      }
    }
  });

  it('stages Shot 2 with explicit 2-beat Rayquaza -> Bulbasaur/Snorlax rescue and minDistMeters >= 12.5 outside Protect dome', () => {
    const shot2 = shots[1];
    expect(shot2.heroParticipates).toBe(false);
    expect(Object.keys(shot2.actors).sort()).toEqual(['bulbasaur', 'eevee', 'rayquaza', 'snorlax']);
    expect(shot2.cameraBeats).toHaveLength(2);

    const beat2A = shot2.cameraBeats[0];
    expect(beat2A.startAt).toBe(0);
    expect(beat2A.endAt).toBe(2.0);
    expect(beat2A.focusActor).toBe('rayquaza');
    expect(beat2A.framing).toBe('closeup_ultimate');
    expect(beat2A.cutInBanner?.theme).toBe('dragon');
    expect(beat2A.cameraPunch).toBeDefined();

    const beat2B = shot2.cameraBeats[1];
    expect(beat2B.startAt).toBe(2.0);
    expect(beat2B.endAt).toBeGreaterThanOrEqual(shot2.baseDurationSec);
    expect(beat2B.focusActor).toBe('bulbasaur');
    expect(beat2B.framing).toBe('closeup_rescue');
    expect(beat2B.minDistMeters).toBeGreaterThanOrEqual(12.5);
    expect(beat2B.cutInBanner?.theme).toBe('protect');
    expect(beat2B.cameraPunch).toBeDefined();

    const meteorEv = shot2.skillEvents.find((e) => e.caster === 'rayquaza' && e.skillId === 'draco_meteor');
    const shieldEv = shot2.skillEvents.find((e) => e.caster === 'bulbasaur' && Boolean(e.triggerShield));
    expect(meteorEv?.at).toBeCloseTo(0.55, 2);
    expect(shieldEv?.at).toBeGreaterThanOrEqual(2.15);
    expect(shieldEv?.at).toBeLessThanOrEqual(2.55);
    expect(shieldEv?.skipWorldSkillVfx).toBe(true);
    // Regression guard: NO opaque boulders (`protect_barrier`), giant vine pillars (`frenzy_plant`), or `dragon_ascent` clutter in Beat 2B!
    expect(shot2.skillEvents.some((e) => e.skillId === 'frenzy_plant')).toBe(false);
    expect(shot2.skillEvents.some((e) => e.skillId === 'protect_barrier')).toBe(false);

    const eevee = evaluateActorTrack(shot2.actors.eevee!, 2.4);
    const bulb = evaluateActorTrack(shot2.actors.bulbasaur!, 2.4);
    const snor = evaluateActorTrack(shot2.actors.snorlax!, 2.4);
    const rq = evaluateActorTrack(shot2.actors.rayquaza!, 2.4);
    expect(bulb.stance).toBe('shield');
    expect(snor.stance).toBe('shield');
    expect(bulb.dx).toBeGreaterThan(eevee.dx);
    expect(bulb.dx).toBeLessThan(rq.dx);
    expect(snor.dx).toBeGreaterThan(bulb.dx);
    expect(snor.dx).toBeLessThan(rq.dx);
    // Side-by-side Beat 2B arrangement inside the crystal emerald dome: Eevee [-1.6,+0.9], Bulbasaur [+0.3,+0.1], Snorlax [+1.8,-0.5]
    expect(distXZ(eevee, bulb)).toBeGreaterThanOrEqual(1.6);
    expect(distXZ(bulb, snor)).toBeGreaterThanOrEqual(1.4);

    // Beat 2B camera-sightline guard: Rayquaza stays strictly high & northeast (dx >= 10, dz <= -7, dy >= 6.8)
    // behind/above Bulbasaur's Protect dome throughout t=2.0..4.8s so it NEVER crosses between the SW camera and the rescue trio!
    for (let t = 2.0; t <= 4.8 + 1e-6; t += 0.4) {
      const rq2b = evaluateActorTrack(shot2.actors.rayquaza!, t);
      expect(rq2b.dx, `Shot 2 Beat 2B Rayquaza dx drifted west at t=${t.toFixed(1)}`).toBeGreaterThanOrEqual(10.0);
      expect(rq2b.dz, `Shot 2 Beat 2B Rayquaza dz drifted south at t=${t.toFixed(1)}`).toBeLessThanOrEqual(-7.0);
      expect(rq2b.dy, `Shot 2 Beat 2B Rayquaza dy dropped too low at t=${t.toFixed(1)}`).toBeGreaterThanOrEqual(6.8);
    }
  });

  it('has Shot 3 Hero + Pikachu lure-and-escape forward run (>= 18m northeast) leaving wild trio safe behind', () => {
    const shot3 = shots[2];
    expect(shot3.heroParticipates).toBe(true);

    const redLureStart = evaluateActorTrack(shot3.actors.red!, 1.8);
    const redLureEnd = evaluateActorTrack(shot3.actors.red!, shot3.baseDurationSec);
    expect(distXZ(redLureStart, redLureEnd)).toBeGreaterThanOrEqual(18);
    expect(redLureEnd.dx).toBeGreaterThan(redLureStart.dx + 14);
    expect(redLureEnd.dz).toBeLessThan(redLureStart.dz - 10);

    const pikaLureStart = evaluateActorTrack(shot3.actors.pikachu!, 1.8);
    const pikaLureEnd = evaluateActorTrack(shot3.actors.pikachu!, shot3.baseDurationSec);
    expect(distXZ(pikaLureStart, pikaLureEnd)).toBeGreaterThanOrEqual(18);
    expect(pikaLureEnd.dx).toBeGreaterThan(pikaLureStart.dx + 14);
    expect(pikaLureEnd.dz).toBeLessThan(pikaLureStart.dz - 10);

    for (const wildId of ['eevee', 'bulbasaur', 'snorlax'] as const) {
      expect(shot3.actorPresence?.[wildId]?.exitAt).toBeLessThanOrEqual(3.0);
      expect(isActorVisibleAt(shot3, wildId, 0.2)).toBe(true);
      expect(isActorVisibleAt(shot3, wildId, 3.2)).toBe(false);
      for (let t = 0.9; t <= 2.9; t += 0.2) {
        const wPos = evaluateActorTrack(shot3.actors[wildId]!, t);
        const rPos = evaluateActorTrack(shot3.actors.red!, t);
        expect(distXZ(wPos, rPos)).toBeGreaterThanOrEqual(8.0);
      }
    }

    for (const laterShot of shots.slice(3)) {
      for (const wildId of WILD_ACTOR_IDS) {
        expect(laterShot.actors[wildId]).toBeUndefined();
      }
    }
  });

  it('maintains exact world-space continuity (<= 4.0m gap) for all continuing actors across every consecutive shot pair (1->8)', () => {
    for (let i = 0; i < shots.length - 1; i++) {
      const curr = shots[i];
      const next = shots[i + 1];
      const currEndT = curr.baseDurationSec;

      for (const actorId of Object.keys(curr.actors) as ActorId[]) {
        if (!next.actors[actorId]) continue;
        if (!isActorVisibleAt(curr, actorId, currEndT)) continue;
        if (!isActorVisibleAt(next, actorId, 0)) continue;

        const wEnd = worldPosAt(curr, actorId, currEndT);
        const wStart = worldPosAt(next, actorId, 0);
        const gap = Math.hypot(wStart.wx - wEnd.wx, wStart.wz - wEnd.wz);
        expect(
          gap,
          `World continuity jump too large for "${actorId}" from ${curr.id} -> ${next.id}: ${gap.toFixed(2)}m`,
        ).toBeLessThanOrEqual(4.0);
      }
    }
  });

  it('stages Shot 4 twin Pokéball throws + clean left-vs-right ally-vs-Rayquaza separation (>= 8m) across Shots 4-7 clashes', () => {
    const shot4 = shots[3];
    expect(shot4.id).toBe('shot04_ambush_counterattack_clash');

    expect(shot4.summonThrows).toHaveLength(2);
    expect(shot4.summonThrows!.map((th) => th.targetActor).sort()).toEqual(['charizard', 'venusaur']);
    for (const th of shot4.summonThrows!) {
      expect(th.thrower).toBe('red');
      expect(th.at).toBe(0.25);
      expect(th.landAt).toBe(1.15);
      expect(shot4.actorPresence?.[th.targetActor]?.enterAt).toBe(th.landAt);
    }

    expect(shot4.cameraBeats).toHaveLength(2);
    expect(shot4.cameraBeats[0].endAt).toBe(1.4);
    for (const beat of shot4.cameraBeats) {
      expect(beat.focusActor).not.toBe('red');
      expect(beat.framing).toBe('wide_tactical');
    }

    // Regression guard: Red stands on flat midground-left meadow [-6.0, -1.2] well above dock during twin Pokéball release (0.25-0.95s)
    for (const t of [0.25, 0.55, 0.95]) {
      const redThrow = evaluateActorTrack(shot4.actors.red!, t);
      expect(redThrow.dx).toBeGreaterThanOrEqual(-6.8);
      expect(redThrow.dx).toBeLessThanOrEqual(-5.2);
      expect(redThrow.dz).toBeGreaterThanOrEqual(-2.0);
      expect(redThrow.dz).toBeLessThanOrEqual(-0.4);
    }

    for (let i = 0; i <= 20; i++) {
      const t = (i / 20) * shot4.baseDurationSec;
      const evalBeat = evaluateCameraBeat(shot4.cameraBeats, t)!;
      const red = evaluateActorTrack(shot4.actors.red!, t);
      const lookDistToRed = Math.hypot(evalBeat.lookOffset![0] - red.dx, evalBeat.lookOffset![2] - red.dz);
      expect(lookDistToRed).toBeGreaterThanOrEqual(10.0);
    }

    // Verify clean left-vs-right horizontal separation (>= 8m from Rayquaza) during ALL wide clashes in Shots 4-7!
    for (const shot of shots.slice(3, 7)) {
      for (const beat of shot.cameraBeats) {
        if (beat.framing !== 'wide_tactical') continue;
        const startT = Math.max(beat.startAt, 0.9);
        const endT = Math.min(beat.endAt, shot.baseDurationSec);
        if (endT <= startT) continue;
        for (const frac of [0.2, 0.5, 0.85]) {
          const t = startT + (endT - startT) * frac;
          const rq = evaluateActorTrack(shot.actors.rayquaza!, t);
          for (const allyId of ['charizard', 'venusaur', 'pikachu'] as const) {
            if (!isActorVisibleAt(shot, allyId, t)) continue;
            const ally = evaluateActorTrack(shot.actors[allyId]!, t);
            expect(
              distXZ(ally, rq),
              `Center pileup in ${shot.id} (${beat.id}) at t=${t.toFixed(2)}: ${allyId} only ${distXZ(ally, rq).toFixed(2)}m from Rayquaza`,
            ).toBeGreaterThanOrEqual(8.0);
          }
        }
      }
    }

    // Verify Shots 5, 6, 7 ultimate cut-ins span crisp ~1.7s mid-shot windows & Pikachu stays >= 7m from Rayquaza in Shot 7!
    for (const [shotIdx, expectedBeatId] of [
      [4, 's05_flare_blitz_closeup'],
      [5, 's06_solar_beam_closeup'],
      [6, 's07_thunderbolt_closeup'],
    ] as const) {
      const beat = shots[shotIdx].cameraBeats.find((b) => b.id === expectedBeatId);
      expect(beat).toBeDefined();
      expect(beat!.endAt - beat!.startAt).toBeGreaterThanOrEqual(1.6);
    }
    const s7PikaAtBolt = evaluateActorTrack(shots[6].actors.pikachu!, 2.8);
    const s7RqAtBolt = evaluateActorTrack(shots[6].actors.rayquaza!, 2.8);
    expect(distXZ(s7PikaAtBolt, s7RqAtBolt)).toBeGreaterThanOrEqual(7.0);
  });

  it('defines Shot 8 captureTimeline, unobstructed east-flank wobble sightline (ZERO actors blocking ball!), and tight victory huddle', () => {
    const shot8 = shots[7];
    expect(shot8.id).toBe('shot08_capture_and_console_reveal');
    expect(shot8.titleCard?.mainTitle).toBe('POKé POCKET');

    const ct = shot8.captureTimeline!;
    expect(ct).toBeDefined();
    expect(ct.throwAt).toBeGreaterThan(0);
    expect(ct.impactAt).toBeGreaterThan(ct.throwAt);
    expect(ct.absorbEndAt).toBeGreaterThan(ct.impactAt);
    expect(ct.wobbleStarts).toHaveLength(3);
    expect(ct.wobbleStarts[0]).toBeGreaterThan(ct.absorbEndAt);
    expect(ct.wobbleStarts[1]).toBeGreaterThan(ct.wobbleStarts[0]);
    expect(ct.wobbleStarts[2]).toBeGreaterThan(ct.wobbleStarts[1]);
    expect(ct.gotchaAt).toBeGreaterThan(ct.wobbleStarts[2]);
    expect(ct.consoleRevealStartAt).toBeGreaterThan(ct.gotchaAt);
    expect(ct.consoleRevealEndAt).toBeGreaterThan(ct.consoleRevealStartAt);
    expect(ct.consoleRevealEndAt).toBeLessThanOrEqual(shot8.baseDurationSec);

    expect(shot8.actorPresence?.rayquaza?.exitAt).toBe(ct.absorbEndAt);
    expect(isActorVisibleAt(shot8, 'rayquaza', ct.impactAt)).toBe(true);
    expect(isActorVisibleAt(shot8, 'rayquaza', ct.absorbEndAt + 0.05)).toBe(false);

    // CRITICAL REGRESSION GUARD: ZERO squad actors positioned between the Shot 8 wobble camera and the Pokéball [2.6, -1.2]!
    const pokeballRest = evaluateActorTrack(shot8.actors.rayquaza!, ct.absorbEndAt);
    expect(pokeballRest.dx).toBeCloseTo(2.6, 2);
    expect(pokeballRest.dz).toBeCloseTo(-1.2, 2);

    for (let t = 2.65; t <= 4.85; t += 0.25) {
      const wobbleBeat = evaluateCameraBeat(shot8.cameraBeats, t)!;
      expect(wobbleBeat.beat.id).toBe('s08_pokeball_wobble_tension');
      const camX = wobbleBeat.camOffset![0];
      const camZ = wobbleBeat.camOffset![2];
      const toBallX = pokeballRest.dx - camX;
      const toBallZ = pokeballRest.dz - camZ;
      const segLen = Math.hypot(toBallX, toBallZ);
      const dirX = toBallX / segLen;
      const dirZ = toBallZ / segLen;

      for (const actorId of ['red', 'pikachu', 'charizard', 'venusaur'] as const) {
        const a = evaluateActorTrack(shot8.actors[actorId]!, t);
        const relX = a.dx - camX;
        const relZ = a.dz - camZ;
        const proj = relX * dirX + relZ * dirZ;
        const perp = Math.abs(relX * -dirZ + relZ * dirX);
        // Either strictly BEHIND the Pokéball (proj > segLen + 1.0) or laterally clear (>= 3.0m)
        const blocksBall = proj > -0.5 && proj < segLen + 0.8 && perp < 3.0;
        expect(
          blocksBall,
          `Shot 8 wobble sightline blocked by ${actorId} at t=${t.toFixed(2)} (proj=${proj.toFixed(2)}/${segLen.toFixed(2)}, perp=${perp.toFixed(2)})`,
        ).toBe(false);
      }
    }

    // West victory squad unstacked cleanly (>= 2.6m pairwise horizontal spacing) during throw/beam/wobbles (t=1.6..4.65s)
    const squadIds = ['red', 'pikachu', 'charizard', 'venusaur'] as const;
    for (let t = 1.6; t <= 4.65 + 1e-6; t += 0.5) {
      const positions = squadIds.map((id) => ({ id, pos: evaluateActorTrack(shot8.actors[id]!, t) }));
      for (const entry of positions) {
        expect(entry.pos.dx, `Shot 8 ${entry.id} drifted east of Pokéball at t=${t.toFixed(2)}`).toBeLessThan(pokeballRest.dx - 2.0);
      }
      for (let i = 0; i < positions.length; i++) {
        for (let j = i + 1; j < positions.length; j++) {
          const sep = distXZ(positions[i].pos, positions[j].pos);
          expect(
            sep,
            `Shot 8 squad clumping between ${positions[i].id} & ${positions[j].id} at t=${t.toFixed(2)}: ${sep.toFixed(2)}m`,
          ).toBeGreaterThanOrEqual(2.6);
        }
      }
    }

    // Victory huddle centered tightly (<= 7m spread) during dawn_crane console reveal
    for (const t of [ct.consoleRevealStartAt, (ct.consoleRevealStartAt + ct.consoleRevealEndAt) * 0.5, ct.consoleRevealEndAt]) {
      const huddle = [
        evaluateActorTrack(shot8.actors.red!, t),
        evaluateActorTrack(shot8.actors.pikachu!, t),
        evaluateActorTrack(shot8.actors.charizard!, t),
        evaluateActorTrack(shot8.actors.venusaur!, t),
        pokeballRest,
      ];
      let maxSpread = 0;
      for (let i = 0; i < huddle.length; i++) {
        for (let j = i + 1; j < huddle.length; j++) {
          maxSpread = Math.max(maxSpread, distXZ(huddle[i], huddle[j]));
        }
      }
      expect(maxSpread).toBeLessThanOrEqual(7.0);
    }
  });

  it('maintains tactical Commander Red separation in Shots 3-7 and validates all skills, cut-ins, velocities & zero sin/cos', () => {
    const activeBattleShots = shots.slice(2, 7);
    for (const shot of activeBattleShots) {
      const redTrack = shot.actors.red!;
      const rqTrack = shot.actors.rayquaza!;
      const pikaTrack = shot.actors.pikachu!;
      expect(redTrack.some((k) => k.stance === 'command')).toBe(true);

      let sumRedBoss = 0;
      let minRedBoss = Infinity;
      let sumRedPika = 0;
      const samples = 20;
      for (let i = 0; i <= samples; i++) {
        const t = (i / samples) * shot.baseDurationSec;
        const red = evaluateActorTrack(redTrack, t);
        const rq = evaluateActorTrack(rqTrack, t);
        const pika = evaluateActorTrack(pikaTrack, t);
        const dBoss = distXZ(red, rq);
        sumRedBoss += dBoss;
        minRedBoss = Math.min(minRedBoss, dBoss);
        sumRedPika += distXZ(red, pika);
      }
      expect(minRedBoss).toBeGreaterThanOrEqual(11.5);
      expect(sumRedBoss / (samples + 1)).toBeGreaterThanOrEqual(14.0);
      expect(sumRedPika / (samples + 1)).toBeGreaterThanOrEqual(10.0);
    }

    let ultimateCount = 0;
    const seenThemes = new Set<string>();
    for (const shot of shots) {
      expect(shot.cameraBeats[0].startAt).toBe(0);
      expect(shot.cameraBeats[shot.cameraBeats.length - 1].endAt).toBeGreaterThanOrEqual(shot.baseDurationSec);
      for (let i = 0; i < shot.cameraBeats.length; i++) {
        const beat = shot.cameraBeats[i];
        expect(beat.endAt).toBeGreaterThan(beat.startAt);
        if (i > 0) expect(beat.startAt).toBeGreaterThanOrEqual(shot.cameraBeats[i - 1].endAt - 1e-6);
        if (beat.focusActor) expect(shot.actors[beat.focusActor]).toBeDefined();
        if (beat.cutInBanner?.theme) seenThemes.add(beat.cutInBanner.theme);
        if (beat.framing === 'closeup_ultimate') {
          ultimateCount++;
          expect(beat.cutInBanner?.theme).toBeDefined();
          expect(beat.cameraPunch).toBeDefined();
        }
      }

      for (const ev of shot.skillEvents) {
        expect(SURVIVOR_SKILLS[ev.skillId], `Unknown skillId "${ev.skillId}" in ${shot.id}`).toBeDefined();
        expect(shot.actors[ev.caster]).toBeDefined();
        if (ev.targetActor) expect(shot.actors[ev.targetActor]).toBeDefined();
      }

      for (const [actorId, track] of Object.entries(shot.actors) as [ActorId, ActorKeyframe[]][]) {
        expect(track.length, `${shot.id}:${actorId}`).toBeGreaterThanOrEqual(2);
        let pathLen = 0;
        let maxSpeed = 0;
        for (let i = 0; i < track.length; i++) {
          if (i > 0) {
            expect(track[i].t).toBeGreaterThan(track[i - 1].t);
            pathLen += distXZ(track[i - 1], track[i]);
            const st = evaluateActorTrack(track, (track[i - 1].t + track[i].t) * 0.5);
            maxSpeed = Math.max(maxSpeed, Math.hypot(st.vx, st.vz));
          }
        }
        expect(pathLen, `${shot.id}:${actorId} should move`).toBeGreaterThan(1.0);
        expect(maxSpeed, `${shot.id}:${actorId} should have velocity`).toBeGreaterThan(0.15);
      }
    }

    expect(ultimateCount).toBeGreaterThanOrEqual(4);
    expect(seenThemes).toEqual(new Set(['dragon', 'protect', 'fire', 'solar', 'electric']));

    const here = dirname(fileURLToPath(import.meta.url));
    const source = readFileSync(resolve(here, 'trailerScreenplay.ts'), 'utf8');
    expect(source).not.toMatch(/Math\.(sin|cos)\s*\(/);
  });

  it('evaluateActorTrack preserves exact analytical velocities, zero windup overshoot, and clean disengage stances', () => {
    const track: ActorKeyframe[] = [
      { t: 0.0, dx: 0, dy: 0, dz: 0, stance: 'sprint' },
      { t: 1.0, dx: 6, dy: 2, dz: -4, stance: 'windup', tiltZ: -0.1, stretchY: 0.9 },
      { t: 1.6, dx: 6, dy: 2, dz: -4, stance: 'strike_dash', tiltZ: -0.25, stretchY: 1.15, afterimageHex: 0xff922b },
      { t: 2.2, dx: 18, dy: 2, dz: -10, stance: 'evade' },
    ];

    for (const t of [1.05, 1.3, 1.55]) {
      const st = evaluateActorTrack(track, t);
      expect(st.dx).toBeCloseTo(6, 5);
      expect(st.vx).toBeCloseTo(0, 5);
      expect(st.vz).toBeCloseTo(0, 5);
    }

    const eps = 1e-4;
    for (const t of [0.25, 0.5, 0.75, 1.75, 1.9, 2.05]) {
      const st = evaluateActorTrack(track, t);
      const prev = evaluateActorTrack(track, t - eps);
      const next = evaluateActorTrack(track, t + eps);
      expect(st.vx).toBeCloseTo((next.dx - prev.dx) / (2 * eps), 3);
      expect(st.vz).toBeCloseTo((next.dz - prev.dz) / (2 * eps), 3);
    }

    expect(evaluateActorTrack(shots[2].actors.pikachu!, 1.3).afterimageHex).toBeUndefined();
    expect(evaluateActorTrack(shots[4].actors.charizard!, 3.8).afterimageHex).toBeUndefined();
    expect(evaluateActorTrack(shots[6].actors.pikachu!, 3.2).afterimageHex).toBeUndefined();
  });

  it('enforces unified single-world lighting arc, clean film cuts, zero clutter skills, crisp HD-2D cut-in floors & capped rimStrength', () => {
    // 1. Unified single-world lighting arc (morning -> tempest storm across Shots 2-7 -> smooth storm->dawn sunbreak on Shot 8)
    expect(shots[0].lighting).toBe('dawn_glory');
    expect(shots[0].opticsPreset).toBe('golden_diorama');
    expect(shots[0].weather).toBe('clear');
    expect(shots[0].moodShift).toMatchObject({
      at: 2.4,
      lighting: 'storm_night',
      opticsPreset: 'storm_kaiju',
      weather: 'storm',
    });

    for (const battleShot of shots.slice(1, 7)) {
      expect(battleShot.lighting, `${battleShot.id} must stay in unified storm_night`).toBe('storm_night');
      expect(battleShot.opticsPreset, `${battleShot.id} must stay in unified storm_kaiju`).toBe('storm_kaiju');
      expect(['storm', 'windy']).toContain(battleShot.weather);
    }

    const shot8 = shots[7];
    expect(shot8.lighting).toBe('storm_night');
    expect(shot8.opticsPreset).toBe('storm_kaiju');
    expect(shot8.weather).toBe('windy');
    expect(shot8.moodShift).toMatchObject({
      at: 0.35,
      lighting: 'dawn_glory',
      opticsPreset: 'dawn_glory',
      weather: 'clear',
    });

    // 2. Clean film cuts — ZERO slash_cut / beat_flash spam!
    for (const shot of shots) {
      if (shot.transitionIn) {
        expect(['hard_cut', 'whip_pan', 'dawn_bloom']).toContain(shot.transitionIn.kind);
      }
    }
    expect(shots[7].transitionIn?.kind).toBe('dawn_bloom');

    // 3. Zero boulder/ring/blob clutter skills across ALL 8 shots + capped rimStrength <= 0.35
    const bannedClutterSkills = new Set([
      'protect_barrier',
      'synthesis',
      'helping_hand',
      'jungle_healing',
      'frenzy_plant',
    ]);
    for (const shot of shots) {
      for (const ev of shot.skillEvents) {
        expect(bannedClutterSkills.has(ev.skillId), `Banned clutter skill "${ev.skillId}" in ${shot.id}`).toBe(false);
        if (ev.rimStrength !== undefined) {
          expect(ev.rimStrength, `${shot.id}:${ev.skillId} rimStrength too hot`).toBeLessThanOrEqual(0.35);
        }
        if (ev.followUpImpact?.rimStrength !== undefined) {
          expect(ev.followUpImpact.rimStrength).toBeLessThanOrEqual(0.35);
        }
      }
    }
    expect(shots[0].skillEvents.map((e) => e.skillId)).toEqual(['dragon_dance']);
    expect(shots[3].skillEvents.map((e) => e.skillId)).toEqual(['flamethrower', 'twister']);
    expect(shots[4].skillEvents.map((e) => e.skillId)).toEqual(['flare_blitz']);
    expect(shots[5].skillEvents.map((e) => e.skillId)).toEqual(['earthquake', 'solar_beam', 'flash_cannon']);
    expect(shots[6].skillEvents.map((e) => e.skillId)).toEqual(['volt_tackle', 'thunderbolt']);
    expect(shots[7].skillEvents).toHaveLength(0);

    // 4. Crisp HD-2D cut-in distance & FOV floors (zero Lego over-zoom!)
    const cutInFloors: ReadonlyArray<{ shotIdx: number; beatId: string; minDist: number; minFovPeak: number }> = [
      { shotIdx: 1, beatId: 's02_rayquaza_meteor_cast_ult', minDist: 21.0, minFovPeak: 35 },
      { shotIdx: 1, beatId: 's02_guardian_shield_rescue', minDist: 12.0, minFovPeak: 38 },
      { shotIdx: 4, beatId: 's05_flare_blitz_closeup', minDist: 14.0, minFovPeak: 34 },
      { shotIdx: 5, beatId: 's06_solar_beam_closeup', minDist: 14.5, minFovPeak: 35 },
      { shotIdx: 6, beatId: 's07_thunderbolt_closeup', minDist: 10.5, minFovPeak: 34 },
    ];
    for (const cfg of cutInFloors) {
      const beat = shots[cfg.shotIdx].cameraBeats.find((b) => b.id === cfg.beatId)!;
      expect(beat, `Missing cut-in beat ${cfg.beatId}`).toBeDefined();
      expect(beat.minDistMeters, `${cfg.beatId} minDistMeters too close`).toBeGreaterThanOrEqual(cfg.minDist);
      expect(beat.cameraPunch?.fovPeak, `${cfg.beatId} fovPeak too telephoto`).toBeGreaterThanOrEqual(cfg.minFovPeak);
    }
  });
});
