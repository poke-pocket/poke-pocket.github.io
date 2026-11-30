import type { InteractionDismissals } from './interactionDismissals';
import type { TownStrollingCitizen } from './townTypes';

/** Pause and face a nearby player only while their interaction is active. */
export function stepWalkerInteraction(
  walker: Pick<TownStrollingCitizen, 'id' | 'pauseTimer' | 'angle' | 'speed' | 'phase'>,
  dismissals: InteractionDismissals,
  distance: number,
  heightDifference: number,
  dt: number,
) {
  if ((walker.pauseTimer ?? 0) > 0) walker.pauseTimer = Math.max(0, walker.pauseTimer! - dt);
  const dismissed = dismissals.isDismissed(walker.id, distance < 4.25 && heightDifference < 3.2);
  if (dismissed) walker.pauseTimer = 0;
  const isTalkingProximity = !dismissed && distance < 3.25 && heightDifference < 2.2;
  const isPaused = isTalkingProximity || (walker.pauseTimer ?? 0) > 0;
  if (!isPaused) {
    walker.angle += walker.speed * dt;
    walker.phase += dt * 6.4;
  }
  return { dismissed, isTalkingProximity, isPaused };
}
