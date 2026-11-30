import { describe, expect, it } from 'vitest';
import { InteractionDismissals } from './interactionDismissals';
import { stepWalkerInteraction } from './walkerInteraction';

describe('walking NPC interaction', () => {
  it('resumes the patrol after dismissal and can engage again after separating', () => {
    const dismissals = new InteractionDismissals();
    const walker = { id: 'walker', angle: 0, phase: 0, speed: .5, pauseTimer: 2 };
    expect(stepWalkerInteraction(walker, dismissals, 2, 0, .5).isTalkingProximity).toBe(true);
    expect(walker.angle).toBe(0);
    dismissals.dismiss(walker.id);
    const dismissed = stepWalkerInteraction(walker, dismissals, 2, 0, .5);
    expect(dismissed.isTalkingProximity).toBe(false);
    expect(dismissed.isPaused).toBe(false);
    expect(walker.pauseTimer).toBe(0);
    expect(walker.angle).toBeCloseTo(.25);
    stepWalkerInteraction(walker, dismissals, 5, 0, .5);
    expect(stepWalkerInteraction(walker, dismissals, 2, 0, .5).isTalkingProximity).toBe(true);
  });
});
