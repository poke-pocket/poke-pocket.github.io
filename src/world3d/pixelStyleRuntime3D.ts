import * as THREE from 'three';
import type { BiomeId } from '../data/worldTextures3D';
import {
  resolveEffectivePixelStylePrefs,
  type GamePrefs,
  type PixelStylePrefs,
} from '../types/pet';
import { GLOBAL_ORGANIC_AREA_TIME } from './organicAreaField3D';
import { GLOBAL_FLORA_WEATHER_UNIFORMS } from './weatherFloraMaterial3D';
import {
  PixelStyleAutoGovernor,
  estimateInitialAutoTier,
  publishPixelStyleAutoStatus,
} from './pixelStyleAutoGovernor';
import { createPixelStylePipeline3D } from './pixelStylePipeline3D';
import { createPixelSplatTerrain3D } from './pixelSplatTerrain3D';
import { createPixelSplatWorld3D } from './pixelSplatWorld3D';
import type { CinemaOpticsConfig } from './cinemaOpticsPost3D';

export type PixelStyleRenderPrefs = Pick<GamePrefs, 'pixelStyle' | 'powerSaver' | 'graphicsQuality'>;

export interface PixelStyleTerrainFrameInput {
  enabled: boolean;
  snowCover: number;
  windSway: number;
  groundLightScale: number;
  biome: BiomeId;
  isIndoor: boolean;
  getHeight: (wx: number, wz: number) => number;
  isExcluded?: (wx: number, wz: number) => boolean;
  destructionMap?: THREE.DataTexture;
  destructionBounds?: THREE.Vector4;
}

export interface PixelStyleRenderFrameInput {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  frameSec: number;
  timeSec: number;
  fpsCap?: 0 | 30 | 60 | 90 | 120;
  prefs: PixelStyleRenderPrefs;
  playerX: number;
  playerY: number;
  playerZ: number;
  solarPhase: 'day' | 'dawn' | 'dusk' | 'night';
  floraGroup: THREE.Object3D;
  townsGroup: THREE.Object3D;
  terrain?: PixelStyleTerrainFrameInput;
  cinemaOptics?: CinemaOpticsConfig | null;
  onEffectiveConfig?: (effective: PixelStylePrefs) => void;
}

export interface PixelStyleRuntime3D {
  renderFrame: (input: PixelStyleRenderFrameInput) => PixelStylePrefs;
  resolveCurrentEffective: (prefs: PixelStyleRenderPrefs) => PixelStylePrefs;
  invalidateTargets: () => void;
  invalidateFoliageCache: () => void;
  invalidateTerrainCache: () => void;
  invalidateCaches: () => void;
  dispose: () => void;
}

/**
 * Single shared Ink-Style 3D Pixel Point-Cloud & Volumetric Splat runtime used by
 * BOTH the main 3D game (`Survivors3DArena.tsx`) and Demo World (`tools/world-demo/`).
 *
 * Centralizing auto-governor sampling, benchmark seeding, effective preference resolution,
 * volumetric foliage/mote splats, 3D turf splats, and multi-pass post-processing guarantees
 * every Ink-Style setting change takes effect identically everywhere without drift.
 */
export function createPixelStyleRuntime3D(
  scene: THREE.Scene,
  initialPrefs: PixelStyleRenderPrefs,
): PixelStyleRuntime3D {
  const pipeline = createPixelStylePipeline3D();
  const splatWorld = createPixelSplatWorld3D(scene);
  const splatTerrain = createPixelSplatTerrain3D(scene);

  const autoGovernor = new PixelStyleAutoGovernor({
    initialTier: estimateInitialAutoTier(
      initialPrefs.pixelStyle?.lastBenchmark,
      initialPrefs.powerSaver,
      initialPrefs.graphicsQuality,
    ),
  });
  let lastSeededBenchmarkTs = initialPrefs.pixelStyle?.lastBenchmark?.testedAt ?? 0;
  let autoStatusPubAcc = 0;
  publishPixelStyleAutoStatus(autoGovernor.getStatus());

  const syncBenchmarkSeed = (prefs: PixelStyleRenderPrefs) => {
    const bench = prefs.pixelStyle?.lastBenchmark;
    if (bench && bench.testedAt > lastSeededBenchmarkTs) {
      lastSeededBenchmarkTs = bench.testedAt;
      autoGovernor.seedFromTier(bench.recommendedTier);
      publishPixelStyleAutoStatus(autoGovernor.getStatus());
    }
  };

  const resolveCurrentEffective = (prefs: PixelStyleRenderPrefs): PixelStylePrefs => {
    syncBenchmarkSeed(prefs);
    return resolveEffectivePixelStylePrefs(prefs, autoGovernor.getTier());
  };

  const renderFrame = (input: PixelStyleRenderFrameInput): PixelStylePrefs => {
    GLOBAL_ORGANIC_AREA_TIME.value = input.timeSec;
    GLOBAL_FLORA_WEATHER_UNIFORMS.uTime.value = input.timeSec;
    const liveWindSway = input.terrain?.windSway ?? GLOBAL_FLORA_WEATHER_UNIFORMS.uWindSway.value ?? 1.0;
    if (input.terrain?.windSway !== undefined) {
      GLOBAL_FLORA_WEATHER_UNIFORMS.uWindSway.value = Math.max(0.4, Math.min(6.0, input.terrain.windSway));
    }
    const psPrefs = input.prefs.pixelStyle;
    syncBenchmarkSeed(input.prefs);

    if (psPrefs?.preset === 'auto') {
      const changed = autoGovernor.sample(input.frameSec, input.fpsCap ?? 60);
      autoStatusPubAcc += Math.min(0.25, input.frameSec);
      if (changed || autoStatusPubAcc >= 0.5) {
        autoStatusPubAcc = 0;
        publishPixelStyleAutoStatus(autoGovernor.getStatus());
      }
    }

    const effective = resolveEffectivePixelStylePrefs(input.prefs, autoGovernor.getTier());
    input.onEffectiveConfig?.(effective);

    splatWorld.update({
      dt: input.frameSec,
      timeSec: input.timeSec,
      playerX: input.playerX,
      playerY: input.playerY,
      playerZ: input.playerZ,
      cameraX: input.camera.position.x,
      cameraZ: input.camera.position.z,
      windSway: liveWindSway,
      floraGroup: input.floraGroup,
      townsGroup: input.townsGroup,
      config: effective,
      solarPhase: input.solarPhase,
    });

    if (input.terrain?.enabled) {
      splatTerrain.update({
        timeSec: input.timeSec,
        playerX: input.playerX,
        playerY: input.playerY,
        playerZ: input.playerZ,
        config: effective,
        solarPhase: input.solarPhase,
        snowCover: input.terrain.snowCover,
        windSway: input.terrain.windSway,
        groundLightScale: input.terrain.groundLightScale,
        biome: input.terrain.biome,
        isIndoor: input.terrain.isIndoor,
        getHeight: input.terrain.getHeight,
        isExcluded: input.terrain.isExcluded ?? (() => false),
        destructionMap: input.terrain.destructionMap,
        destructionBounds: input.terrain.destructionBounds,
      });
    } else {
      splatTerrain.turfMesh.visible = false;
    }

    pipeline.render(input.renderer, input.scene, input.camera, effective, input.cinemaOptics);
    return effective;
  };

  return {
    renderFrame,
    resolveCurrentEffective,
    invalidateTargets: () => pipeline.invalidateTargets(),
    invalidateFoliageCache: () => splatWorld.invalidateCache(),
    invalidateTerrainCache: () => splatTerrain.invalidateCache(),
    invalidateCaches: () => {
      splatWorld.invalidateCache();
      splatTerrain.invalidateCache();
    },
    dispose: () => {
      pipeline.dispose();
      splatWorld.dispose();
      splatTerrain.dispose();
    },
  };
}
