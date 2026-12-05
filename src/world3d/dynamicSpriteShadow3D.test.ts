import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  GLOBAL_FLORA_SHADOW_UNIFORMS,
  alignFloraShadowToSlope3D,
  createDynamicSpriteShadowMesh,
  createFloraSilhouetteShadowMesh3D,
  disposeDynamicSpriteShadowMesh,
  solveDynamicShadowProjectionAt3D,
  syncGlobalShadowActiveLamps3D,
  syncGlobalSpriteShadowEnvironment3D,
  updateDynamicSpriteShadow3D,
  type SpriteShadowUniforms,
} from './dynamicSpriteShadow3D';

describe('dynamic multi-light sprite silhouette shadows', () => {
  it('casts a single daytime shadow strictly away from the sun and elongates it at lower elevation', () => {
    syncGlobalShadowActiveLamps3D([]);

    syncGlobalSpriteShadowEnvironment3D({
      sunDirX: 0.3,
      sunDirY: 0.9,
      sunDirZ: 0.3,
      daylightFactor: 1,
      overcastSoftness: 0,
      lampGlow: 0,
    });
    const highNoon = solveDynamicShadowProjectionAt3D(0, 0, 0);
    const noonLen = highNoon.primary.lengthScale;
    expect(highNoon.primary.dirX).toBeLessThan(0);
    expect(highNoon.primary.dirZ).toBeLessThan(0);
    expect(highNoon.secondary.opacity).toBe(0);

    syncGlobalSpriteShadowEnvironment3D({
      sunDirX: 0.92,
      sunDirY: 0.38,
      sunDirZ: 0.0,
      daylightFactor: 0.7,
      overcastSoftness: 0,
      lampGlow: 0,
    });
    const sunset = solveDynamicShadowProjectionAt3D(0, 0, 0);
    const sunsetOp = sunset.primary.opacity;
    expect(sunset.primary.dirX).toBeLessThan(-0.98);
    expect(sunset.primary.lengthScale).toBeGreaterThan(noonLen * 1.6);

    syncGlobalSpriteShadowEnvironment3D({
      sunDirX: 0.92,
      sunDirY: 0.38,
      sunDirZ: 0.0,
      daylightFactor: 0.7,
      overcastSoftness: 1.0,
      lampGlow: 0,
    });
    const overcast = solveDynamicShadowProjectionAt3D(0, 0, 0);
    expect(overcast.primary.opacity).toBeLessThan(sunsetOp);
  });

  it('casts TWO distinct opposite shadows when standing between two 3-story streetlights', () => {
    syncGlobalSpriteShadowEnvironment3D({
      sunDirX: 0.0,
      sunDirY: 0.95,
      sunDirZ: 0.3,
      daylightFactor: 0,
      overcastSoftness: 0.1,
      lampGlow: 1.0,
    });
    // Two chained 12m streetlights 24m apart along X
    syncGlobalShadowActiveLamps3D([
      { x: -12, y: 11.35, z: 0 },
      { x: 12, y: 11.35, z: 0 },
    ]);

    // At the exact midpoint (0, 0, 0): both lamps contribute equally -> two equal opposite shadows!
    const mid = solveDynamicShadowProjectionAt3D(0, 0, 0);
    expect(mid.primary.opacity).toBeGreaterThan(0.18);
    expect(mid.secondary.opacity).toBeCloseTo(mid.primary.opacity, 3);
    expect(mid.primary.dirX * mid.secondary.dirX).toBeLessThan(-0.9);

    // Closer to the right lamp (x = +6): right lamp casts stronger leftward shadow, left lamp casts softer rightward shadow
    const nearRight = solveDynamicShadowProjectionAt3D(6, 0, 0);
    expect(nearRight.primary.dirX).toBeLessThan(-0.95);
    expect(nearRight.secondary.dirX).toBeGreaterThan(0.95);
    expect(nearRight.primary.opacity).toBeGreaterThan(nearRight.secondary.opacity * 1.4);
  });

  it('projects away from a lit interior fixture in daylight and respects its range',()=>{
    syncGlobalSpriteShadowEnvironment3D({sunDirX:1,sunDirY:1,sunDirZ:0,daylightFactor:1,overcastSoftness:0,lampGlow:0});
    syncGlobalShadowActiveLamps3D([{x:3,y:3,z:0,strength:1,range:8}]);
    expect(solveDynamicShadowProjectionAt3D(0,0,0,0,true).primary.dirX).toBeLessThan(-.99);
    expect(solveDynamicShadowProjectionAt3D(5,0,0,0,true).primary.dirX).toBeGreaterThan(.99);
    const outside=solveDynamicShadowProjectionAt3D(30,0,0,0,true).primary.dirX;
    syncGlobalShadowActiveLamps3D([]);
    expect(solveDynamicShadowProjectionAt3D(30,0,0,0,true).primary.dirX).toBe(outside);
  });
  it('casts both streetlight shadow and fainter moonlight shadow under a single lamp on a clear night', () => {
    syncGlobalSpriteShadowEnvironment3D({
      sunDirX: 0.0,
      sunDirY: 0.6,
      sunDirZ: 0.8,
      daylightFactor: 0,
      overcastSoftness: 0,
      lampGlow: 1.0,
    });
    // Single streetlight to the +X side while moon is in the +Z sky
    syncGlobalShadowActiveLamps3D([{ x: 9, y: 11.35, z: 0 }]);

    const dual = solveDynamicShadowProjectionAt3D(0, 0, 0);
    // Primary shadow points away from streetlight (-X)
    expect(dual.primary.dirX).toBeLessThan(-0.95);
    // Secondary shadow points away from moon (-Z)
    expect(dual.secondary.dirZ).toBeLessThan(-0.95);
    expect(dual.primary.opacity).toBeGreaterThan(dual.secondary.opacity);
    expect(dual.secondary.opacity).toBeGreaterThan(0.08);
  });

  it('offsets dual-shadow shader ray uniforms and fades foot contact AO when airborne', () => {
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
    const u = (shadow.material as THREE.ShaderMaterial).uniforms as unknown as SpriteShadowUniforms;

    updateDynamicSpriteShadow3D(shadow, sprite, { worldX: 0, worldY: 0, worldZ: 0, airHeight: 0 });
    const groundOff = u.uOff1.value;
    const groundContact = u.uContactStrength.value;

    updateDynamicSpriteShadow3D(shadow, sprite, { worldX: 0, worldY: 0, worldZ: 0, airHeight: 3.0 });
    const airOff = u.uOff1.value;
    const airContact = u.uContactStrength.value;

    expect(groundOff).toBe(0);
    expect(airOff).toBeGreaterThan(1.5);
    expect(airContact).toBe(0);
    expect(groundContact).toBeGreaterThan(0.1);

    disposeDynamicSpriteShadowMesh(shadow);
    sprite.geometry.dispose();
    spriteMat.dispose();
    tex.dispose();
  });

  it('syncs GPU flora silhouette shadow direction, length, overcast softness, shared materials, and slope alignment', () => {
    syncGlobalSpriteShadowEnvironment3D({
      sunDirX: 0.9,
      sunDirY: 0.43,
      sunDirZ: 0.0,
      daylightFactor: 1,
      overcastSoftness: 0,
      lampGlow: 0,
    });
    expect(GLOBAL_FLORA_SHADOW_UNIFORMS.uShadowDirXZ.value.x).toBeLessThan(-0.98);
    const sunnyLen = GLOBAL_FLORA_SHADOW_UNIFORMS.uShadowLenMult.value;
    const sunnyOp = GLOBAL_FLORA_SHADOW_UNIFORMS.uShadowOpacity.value;
    expect(sunnyLen).toBeGreaterThan(1.2);
    expect(sunnyOp).toBeGreaterThan(0.32);

    syncGlobalSpriteShadowEnvironment3D({
      sunDirX: 0.2,
      sunDirY: 0.96,
      sunDirZ: 0.2,
      daylightFactor: 0.8,
      overcastSoftness: 1.0,
      lampGlow: 0,
    });
    expect(GLOBAL_FLORA_SHADOW_UNIFORMS.uShadowLenMult.value).toBeLessThan(sunnyLen * 0.5);
    expect(GLOBAL_FLORA_SHADOW_UNIFORMS.uShadowOpacity.value).toBeLessThan(sunnyOp);

    const tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    const s1 = createFloraSilhouetteShadowMesh3D(tex, 5.2, 6.4, false);
    const s2 = createFloraSilhouetteShadowMesh3D(tex, 4.0, 5.0, true);
    // Shares cached GPU ShaderMaterial per sprite texture
    expect(s1.material).toBe(s2.material);
    alignFloraShadowToSlope3D(s1, 0.4, -0.2);
    const upVec = new THREE.Vector3(0, 1, 0).applyQuaternion(s1.quaternion);
    expect(upVec.x).toBeLessThan(-0.2);
    expect(upVec.z).toBeGreaterThan(0.1);
    tex.dispose();
  });
});
