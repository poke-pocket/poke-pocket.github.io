import { describe, expect, it } from 'vitest';
import { computeSolarDayNight } from './solarDayNight3D';

describe('solar time preview', () => {
  const now = Date.UTC(2026, 5, 20, 4, 30);
  it('uses an arbitrary local minute for the clock and sunlight', () => {
    const afternoon = computeSolarDayNight(31.23, 121.47, now, 'custom', 15 * 60 + 37);
    const night = computeSolarDayNight(31.23, 121.47, now, 'custom', 2 * 60 + 12);
    expect(afternoon.localTimeStr).toBe('15:37');
    expect(night.localTimeStr).toBe('02:12');
    expect(afternoon.solarElevationDeg).toBeGreaterThan(night.solarElevationDeg);
    expect(afternoon.phase).not.toBe(night.phase);
  });
  it('clamps invalid minutes and leaves the existing modes intact', () => {
    expect(computeSolarDayNight(31.23, 121.47, now, 'custom', -1).localTimeStr).toBe('00:00');
    expect(computeSolarDayNight(31.23, 121.47, now, 'custom', 2000).localTimeStr).toBe('23:59');
    expect(computeSolarDayNight(31.23, 121.47, now, 'custom', NaN).localTimeStr).toBe('12:00');
    expect(computeSolarDayNight(31.23, 121.47, now, 'auto').localTimeStr).toBe('12:30');
    expect(computeSolarDayNight(31.23, 121.47, now, 'night').phase).toBe('night');
  });
});
