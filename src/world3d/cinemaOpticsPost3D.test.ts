import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  CINEMA_GRADE_PROFILES,
  CINEMA_OPTICS_PRESETS,
  createCinemaOpticsConfig,
  projectSunScreenUV3D,
  type CinemaGradePresetId,
} from './cinemaOpticsPost3D';

describe('cinemaOpticsPost3D', () => {
  const allPresets: CinemaGradePresetId[] = [
    'golden_diorama',
    'neon_noir',
    'alpine_crisp',
    'volcanic_amber',
    'storm_kaiju',
    'dawn_glory',
  ];

  it('defines well-formed optics presets and grade profiles for every HD-2D mood', () => {
    for (const id of allPresets) {
      const p = CINEMA_OPTICS_PRESETS[id];
      const g = CINEMA_GRADE_PROFILES[id];
      expect(p).toBeDefined();
      expect(g).toBeDefined();
      expect(p.dofStrength).toBeGreaterThan(0);
      expect(p.bloomThreshold).toBeGreaterThan(0.2);
      expect(p.bloomStrength).toBeGreaterThan(0);
      expect(g.exposure).toBeGreaterThan(0.5);
      expect(g.contrast).toBeGreaterThan(0.8);
      expect(g.saturation).toBeGreaterThan(0.8);
    }
  });

  it('creates an enabled CinemaOpticsConfig with overrides cleanly applied', () => {
    const cfg = createCinemaOpticsConfig('neon_noir', {
      focusDistance: 24.5,
      ultraQuality: true,
      bloomStrength: 1.1,
    });
    expect(cfg.enabled).toBe(true);
    expect(cfg.preset).toBe('neon_noir');
    expect(cfg.focusDistance).toBe(24.5);
    expect(cfg.ultraQuality).toBe(true);
    expect(cfg.bloomStrength).toBe(1.1);
    expect(cfg.moteStyle).toBe(2);
  });

  it('projects sun screen UV smoothly for both forward-facing and rear-facing suns', () => {
    const cam = new THREE.PerspectiveCamera(50, 16 / 9, 0.15, 22000);
    cam.position.set(0, 8, 20);
    cam.lookAt(0, 2, 0);
    cam.updateMatrixWorld(true);
    cam.updateProjectionMatrix();

    const uvForward = new THREE.Vector2();
    const wForward = projectSunScreenUV3D(cam, [0.4, 0.45, -0.8], uvForward);
    expect(wForward).toBeGreaterThan(0.5);
    expect(Number.isFinite(uvForward.x)).toBe(true);
    expect(Number.isFinite(uvForward.y)).toBe(true);

    const uvRear = new THREE.Vector2();
    const wRear = projectSunScreenUV3D(cam, [0.5, 0.4, 0.75], uvRear);
    expect(wRear).toBeGreaterThanOrEqual(0.28);
    expect(uvRear.x).toBeGreaterThanOrEqual(0);
    expect(uvRear.x).toBeLessThanOrEqual(1);
    expect(uvRear.y).toBeGreaterThanOrEqual(0.5);
  });

  it('keeps trailer HD-2D atmospheric motes subtle and bloom thresholds high enough to preserve crisp sprite outlines', () => {
    const trailerPresets: CinemaGradePresetId[] = [
      'golden_diorama',
      'storm_kaiju',
      'volcanic_amber',
      'dawn_glory',
    ];
    for (const id of trailerPresets) {
      const p = CINEMA_OPTICS_PRESETS[id];
      // Subtle atmospheric air motes (~55% lower than confetti-heavy defaults)
      expect(p.moteStrength).toBeGreaterThan(0.15);
      expect(p.moteStrength).toBeLessThanOrEqual(0.35);
      // Selective HDR bloom preserves crisp bright yellow sprites & dark pixel outlines
      expect(p.bloomThreshold).toBeGreaterThanOrEqual(0.58);
      expect(p.bloomStrength).toBeLessThanOrEqual(0.72);
    }
    expect(CINEMA_OPTICS_PRESETS.golden_diorama.bloomThreshold).toBeGreaterThanOrEqual(0.78);
    expect(CINEMA_OPTICS_PRESETS.dawn_glory.bloomThreshold).toBeGreaterThanOrEqual(0.74);
    expect(CINEMA_OPTICS_PRESETS.storm_kaiju.bloomThreshold).toBeGreaterThanOrEqual(0.6);
  });
});
