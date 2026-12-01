import { describe, expect, it } from 'vitest';
import { computePortraitCameraDistMult3D } from './cameraRig3D';

describe('computePortraitCameraDistMult3D', () => {
  it('keeps desktop and landscape cameras at 1.0x', () => {
    expect(computePortraitCameraDistMult3D(16 / 9)).toBe(1.0);
    expect(computePortraitCameraDistMult3D(4 / 3)).toBe(1.0);
    expect(computePortraitCameraDistMult3D(1.15)).toBe(1.0);
  });

  it('zooms out smoothly on mobile portrait viewports to restore horizontal framing', () => {
    const mult916 = computePortraitCameraDistMult3D(9 / 16);
    expect(mult916).toBeGreaterThan(1.45);
    expect(mult916).toBeLessThan(1.56);

    const multTallPhone = computePortraitCameraDistMult3D(9 / 19.5);
    expect(multTallPhone).toBeGreaterThan(mult916);
    expect(multTallPhone).toBeLessThanOrEqual(1.62);
  });
});
