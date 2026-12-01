import { describe, expect, it } from 'vitest';
import {
  computeEnemySeparation3D,
  isIntermittentStrollMoving3D,
  resolveEnemyMovementProfile3D,
  resolveIdleMovementStyle3D,
  resolveWildTrainerIdleStyle3D,
  shouldPauseForPlayerInteraction3D,
  stepEnemyCombatMovement3D,
} from './enemyMovementAI3D';

describe('enemyMovementAI3D', () => {
  it('assigns authentic combat movement behaviors matching Pokémon species traits', () => {
    expect(resolveEnemyMovementProfile3D('bulbasaur', 'baby').behavior).toBe('turret_sniper');
    expect(resolveEnemyMovementProfile3D('squirtle', 'teen').behavior).toBe('shell_guard');
    expect(resolveEnemyMovementProfile3D('rattata', 'baby').behavior).toBe('hit_and_run_striker');
    expect(resolveEnemyMovementProfile3D('munchlax', 'adult').behavior).toBe('heavy_juggernaut');
    expect(resolveEnemyMovementProfile3D('gastly', 'teen').behavior).toBe('ghost_blinker');
    expect(resolveEnemyMovementProfile3D('ekans', 'teen').behavior).toBe('flank_ambusher');
    expect(resolveEnemyMovementProfile3D('pikachu', 'teen').behavior).toBe('kite_skirmisher');
    expect(resolveEnemyMovementProfile3D('pidgey', 'teen', true).behavior).toBe('aerial_swooper');
  });

  it('makes turret snipers stand still to fire at range and retreat when rushed instead of circling', () => {
    const prof = resolveEnemyMovementProfile3D('bulbasaur', 'teen');
    // At sweet spot (8m): stands completely still!
    const hold = stepEnemyCombatMovement3D({
      profile: prof,
      phase: 'hold_cast',
      phaseTimer: 1.5,
      dx: 8,
      dz: 0,
      dist: 8,
      speed: 4,
      entityId: 1,
      dt: 0.1,
    });
    expect(hold.vx).toBe(0);
    expect(hold.vz).toBe(0);

    // When player rushes too close (3m): retreats backward!
    const back = stepEnemyCombatMovement3D({
      profile: prof,
      phase: 'hold_cast',
      phaseTimer: 1.5,
      dx: 3,
      dz: 0,
      dist: 3,
      speed: 4,
      entityId: 1,
      dt: 0.1,
    });
    expect(back.nextPhase).toBe('retreat_backstep');
    expect(back.vx).toBeLessThan(0);
  });

  it('makes hit-and-run strikers pause after close strike then leap/retreat back away', () => {
    const prof = resolveEnemyMovementProfile3D('rattata', 'baby');
    // Close hit -> enters post_hit_pause!
    const hit = stepEnemyCombatMovement3D({
      profile: prof,
      phase: 'advance',
      phaseTimer: 0.5,
      dx: 2.0,
      dz: 0,
      dist: 2.0,
      speed: 5,
      entityId: 2,
      dt: 0.1,
    });
    expect(hit.nextPhase).toBe('post_hit_pause');
    expect(hit.vx).toBe(0);

    // After pause expires -> transitions to retreat_backstep!
    const afterPause = stepEnemyCombatMovement3D({
      profile: prof,
      phase: 'post_hit_pause',
      phaseTimer: 0.05,
      dx: 2.0,
      dz: 0,
      dist: 2.0,
      speed: 5,
      entityId: 2,
      dt: 0.1,
    });
    expect(afterPause.nextPhase).toBe('retreat_backstep');

    // During retreat_backstep -> moves away from target!
    const retreat = stepEnemyCombatMovement3D({
      profile: prof,
      phase: 'retreat_backstep',
      phaseTimer: 1.0,
      dx: 3.0,
      dz: 0,
      dist: 3.0,
      speed: 5,
      entityId: 2,
      dt: 0.1,
    });
    expect(retreat.vx).toBeLessThan(0);
  });

  it('separates overlapping enemies so they never clump into one ball', () => {
    const a = { id: 1, x: 5, z: 5, radius: 1.0, hp: 100 };
    const b = { id: 2, x: 5.2, z: 5, radius: 1.0, hp: 100 };
    const { sepX } = computeEnemySeparation3D(a, [a, b], 0, 0, false);
    expect(sepX).toBeLessThan(-1);
  });

  it('keeps sedentary Pokémon & stoic/slacking trainers calm and pauses interactive NPCs when player approaches', () => {
    expect(resolveIdleMovementStyle3D('munchlax', false)).toBe('still_rest');
    expect(resolveIdleMovementStyle3D('chansey', false)).toBe('still_rest');
    expect(resolveIdleMovementStyle3D('pikachu', false)).toBe('intermittent_stroll');
    expect(resolveIdleMovementStyle3D('pidgey', true)).toBe('sky_glide');

    expect(resolveWildTrainerIdleStyle3D('垂钓者', 'friendly', undefined)).toBe('stand_calm');
    expect(resolveWildTrainerIdleStyle3D('神奥冠军 竹兰', 'friendly', undefined)).toBe('stand_calm');
    expect(resolveWildTrainerIdleStyle3D('火箭队手下', 'rocket', 'slacking')).toBe('stand_calm');
    expect(resolveWildTrainerIdleStyle3D('短裤小子', 'friendly', undefined)).toBe('intermittent_patrol');

    expect(shouldPauseForPlayerInteraction3D({ isInteractive: true, distToPlayer: 4.5 })).toBe(true);
    expect(shouldPauseForPlayerInteraction3D({ isInteractive: true, distToPlayer: 9.0 })).toBe(false);
    expect(shouldPauseForPlayerInteraction3D({ isInteractive: false, distToPlayer: 2.0 })).toBe(false);

    // Intermittent stroll alternates moving and calm pausing
    expect(isIntermittentStrollMoving3D(0.5, 0)).toBe(true);
    expect(isIntermittentStrollMoving3D(4.5, 0)).toBe(false);
  });
});
