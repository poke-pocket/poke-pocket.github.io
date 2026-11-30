import { describe, expect, it } from 'vitest';
import { InteractionDismissals } from './interactionDismissals';

describe('dismissing nearby interactions', () => {
  it('keeps only the dismissed target closed until it moves out of range', () => {
    const dismissals = new InteractionDismissals();
    dismissals.dismiss('walker-1');
    expect(dismissals.isDismissed('walker-1', true)).toBe(true);
    expect(dismissals.isDismissed('walker-1', true)).toBe(true);
    expect(dismissals.isDismissed('walker-2', true)).toBe(false);
    expect(dismissals.isDismissed('walker-1', false)).toBe(false);
    expect(dismissals.isDismissed('walker-1', true)).toBe(false);
  });

  it('clears pending dismissals when changing demo scenes', () => {
    const dismissals = new InteractionDismissals();
    dismissals.dismiss('vehicle:taxi');
    dismissals.clear();
    expect(dismissals.isDismissed('vehicle:taxi', true)).toBe(false);
  });
});
