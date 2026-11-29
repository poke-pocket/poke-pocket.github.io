import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  createDynamicSpriteShadowMesh,
  disposeDynamicSpriteShadowMesh,
  solveDynamicShadowProjectionAt3D,
  syncGlobalShadowActiveLamps3D,
  syncGlobalSpriteShadowEnvironment3D,
  updateDynamicSpriteShadow3D,
} from './dynamicSpriteShadow3D';

describe('dynamic light-source-driven sprite silhouette shadows', () => {
  it('casts daytime shadows strictly away from the sun and elongates them at lower sun elevation', () => {
    syncGlobalShadowActiveLamps3D([]);

    // High sun in the +X/+Z sky -> shadow should lean toward -X/-Z and stay compact
    syncGlobalSpriteShadowEnvironment3D({
      sunDirX: 0.3,
      sunDirY: 0.9,
      sunDirZ: 0.3,
      daylightFactor: 1,
      overcastSoftness: 0,
      lampGlow: 0,
    });
    const highNoon = { ...solveDynamicShadowProjectionAt3D(0, 0, 0) };
    expect(highNoon.dirX).toBeLessThan(0);
    expect(highNoon.dirZ).toBeLessThan(0);

    // Low golden-hour sun in the +X sky -> shadow should lean toward -X and stretch significantly longer
    syncGlobalSpriteShadowEnvironment3D({
      sunDirX: 0.92,
      sunDirY: 0.38,
      sunDirZ: 0.0,
      daylightFactor: 0.7,
      overcastSoftness: 0,
      lampGlow: 0,
    });
    const sunset = { ...solveDynamicShadowProjectionAt3D(0, 0, 0) };
    expect(sunset.dirX).toBeLessThan(-0.98);
    expect(sunset.lengthScale).toBeGreaterThan(highNoon.lengthScale * 1.6);

    // Heavy overcast softens directional cast shadow opacity
    syncGlobalSpriteShadowEnvironment3D({
      sunDirX: 0.92,
      sunDirY: 0.38,
      sunDirZ: 0.0,
      daylightFactor: 0.7,
      overcastSoftness: 1.0,
      lampGlow: 0,
    });
    const overcast = { ...solveDynamicShadowProjectionAt3D(0, 0, 0) };
    expect(overcast.opacity).toBeLessThan(sunset.opacity);
  });

  it('swings nocturnal shadows smoothly away from nearby 3-story streetlights and shortens directly under lamps', () => {
    syncGlobalSpriteShadowEnvironment3D({
      sunDirX: 0.2,
      sunDirY: 0.92,
      sunDirZ: 0.3,
      daylightFactor: 0,
      overcastSoftness: 0.1,
      lampGlow: 1.0,
    });
    // Single 12m streetlight at (10, 11.35, 0)
    syncGlobalShadowActiveLamps3D([{ x: 10, y: 11.35, z: 0 }]);

    const leftOfLamp = { ...solveDynamicShadowProjectionAt3D(0, 0, 0) };
    const underLamp = { ...solveDynamicShadowProjectionAt3D(10, 0, 0) };
    const rightOfLamp = { ...solveDynamicShadowProjectionAt3D(20, 0, 0) };

    // Left of lamp -> shadow stretches left (-X); right of lamp -> shadow stretches right (+X)
    expect(leftOfLamp.dirX).toBeLessThan(-0.85);
    expect(rightOfLamp.dirX).toBeGreaterThan(0.85);
    // Directly under the lamp -> shadow shortens tightly beneath the feet
    expect(underLamp.lengthScale).toBeLessThan(leftOfLamp.lengthScale);
    expect(underLamp.lengthScale).toBeLessThan(rightOfLamp.lengthScale);
  });

  it('detaches shadow along the light ray and fades foot contact AO when jumping or flying', () => {
    syncGlobalShadowActiveLamps3D([]);
    syncGlobalSpriteShadowEnvironment3D({
      sunDirX: 0.85,
      sunDirY: 0.52,
      sunDirZ: 0,
      daylightFactor: 1,
      overcastSoftness: 0,
      lampGlow: 0,
    });

    const tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    const spriteMat = new THREE.MeshBasicMaterial({ map: tex });
    const sprite = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), spriteMat);
    sprite.scale.set(2.5, 2.8, 1);
    const shadow = createDynamicSpriteShadowMesh(spriteMat);

    updateDynamicSpriteShadow3D(shadow, sprite, { worldX: 0, worldY: 0, worldZ: 0, airHeight: 0 });
    const groundX = shadow.position.x;
    const groundContact = (shadow.material as THREE.ShaderMaterial).uniforms.uContactStrength.value as number;

    updateDynamicSpriteShadow3D(shadow, sprite, { worldX: 0, worldY: 0, worldZ: 0, airHeight: 3.0 });
    const airX = shadow.position.x;
    const airContact = (shadow.material as THREE.ShaderMaterial).uniforms.uContactStrength.value as number;

    // Sun is at +X so airborne shadow shifts toward -X and drops grounded foot AO
    expect(airX).toBeLessThan(groundX - 1.0);
    expect(airContact).toBe(0);
    expect(groundContact).toBeGreaterThan(0.1);

    disposeDynamicSpriteShadowMesh(shadow);
    sprite.geometry.dispose();
    spriteMat.dispose();
    tex.dispose();
  });
});
