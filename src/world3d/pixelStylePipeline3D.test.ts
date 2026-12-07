import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_GAME_PREFS,
  PIXEL_STYLE_TIER_PRESETS,
  normalizePixelStylePrefs,
  resolveEffectivePixelStylePrefs,
} from '../types/pet';
import {
  LAYER_NATIVE,
  LAYER_STYLIZED_VFX,
  LAYER_STYLIZED_WORLD,
  computeArtPixelResolution,
  restorePixelStyleLayers3D,
  syncPixelStyleLayers3D,
  tagSceneCategory3D,
} from './pixelStylePipeline3D';
import { PixelStyleAutoGovernor } from './pixelStyleAutoGovernor';
import { buildBenchmarkRecommendations } from './pixelStyleBenchmark';
import { SPLAT_DENSITY_BUDGET, createPixelSplatVfx3D } from './pixelSplatVfx3D';
import { createPixelSplatWorld3D } from './pixelSplatWorld3D';
import { createPixelSplatTerrain3D } from './pixelSplatTerrain3D';

describe('Ink-Studio 3D Pixel Style Pipeline, Auto Governor & Benchmark', () => {
  it('resolves presets, custom targets, powerSaver guardrails & auto tier cleanly', () => {
    const offCfg = resolveEffectivePixelStylePrefs({
      ...DEFAULT_GAME_PREFS,
      pixelStyle: { ...PIXEL_STYLE_TIER_PRESETS.off },
    });
    expect(offCfg.preset).toBe('off');
    expect(offCfg.targets.buildings).toBe(false);
    expect(offCfg.splatVfxDensity).toBe('off');

    const stdCfg = resolveEffectivePixelStylePrefs({
      ...DEFAULT_GAME_PREFS,
      pixelStyle: { ...PIXEL_STYLE_TIER_PRESETS.standard },
    });
    expect(stdCfg.targets.buildings).toBe(true);
    expect(stdCfg.targets.terrain).toBe(true);
    expect(stdCfg.targets.flora).toBe(true);
    expect(stdCfg.targets.vfx).toBe(true);
    expect(stdCfg.targets.characters).toBe(false);
    expect(stdCfg.targets.sky).toBe(false);

    // Power saver automatically lowers outline & splat cost
    const saverCfg = resolveEffectivePixelStylePrefs({
      ...DEFAULT_GAME_PREFS,
      powerSaver: true,
      pixelStyle: { ...PIXEL_STYLE_TIER_PRESETS.ultra },
    });
    expect(saverCfg.outlineMode).toBe('off');
    expect(saverCfg.pixelScale).toBeGreaterThanOrEqual(3);
    expect(saverCfg.splatVfxDensity).toBe('low');

    // Auto mode follows governor tier while keeping customized palette style
    const autoCfg = resolveEffectivePixelStylePrefs(
      {
        ...DEFAULT_GAME_PREFS,
        pixelStyle: {
          ...normalizePixelStylePrefs({ preset: 'auto', ditherMode: 'ink' }),
        },
      },
      'light',
    );
    expect(autoCfg.preset).toBe('auto');
    expect(autoCfg.ditherMode).toBe('ink');
    expect(autoCfg.targets.buildings).toBe(true);
    expect(autoCfg.targets.flora).toBe(false);
  });

  it('assigns THREE.Layers per model category with child overrides & universal light layers', () => {
    const scene = new THREE.Scene();

    const sun = new THREE.DirectionalLight(0xffffff, 1);
    const hemi = new THREE.HemisphereLight(0xffffff, 0x333333, 1);
    scene.add(sun, hemi);

    const townsGroup = new THREE.Group();
    tagSceneCategory3D(townsGroup, 'buildings');
    const pokeCenter = new THREE.Mesh();
    const townRoad = new THREE.Mesh();
    tagSceneCategory3D(townRoad, 'terrain');
    const townNpc = new THREE.Mesh();
    tagSceneCategory3D(townNpc, 'characters');
    const parkTree = new THREE.Mesh();
    tagSceneCategory3D(parkTree, 'flora');
    townsGroup.add(pokeCenter, townRoad, townNpc, parkTree);
    scene.add(townsGroup);

    // Untagged dynamic projectile directly under scene should default to 'vfx'
    const fireball = new THREE.Mesh();
    scene.add(fireball);

    const skyDome = new THREE.Mesh();
    tagSceneCategory3D(skyDome, 'sky');
    scene.add(skyDome);

    // Weather particles tagged pixelStyleAlwaysNative must stay on LAYER_NATIVE even when vfx + sky are ON!
    const snowParticles = new THREE.Points();
    snowParticles.userData.pixelStyleAlwaysNative = true;
    scene.add(snowParticles);

    // Only buildings + vfx ON; terrain, flora, characters, sky OFF
    const res = syncPixelStyleLayers3D(scene, {
      preset: 'custom',
      pixelScale: 2,
      ditherMode: 'natural',
      outlineMode: 'thin',
      splatVfxDensity: 'medium',
      targets: {
        buildings: true,
        terrain: false,
        flora: false,
        vfx: true,
        characters: false,
        sky: false,
      },
    });

    expect(res.bypass).toBe(false);
    expect(res.hasStylizedWorld).toBe(true);
    expect(res.hasStylizedVfx).toBe(true);

    // When all VFX meshes are hidden (e.g., idle exploration with 0 active particles/skills),
    // hasStylizedVfx MUST report false so the 3-pass vfxRT pipeline is skipped with zero GPU waste!
    fireball.visible = false;
    const idleVfxRes = syncPixelStyleLayers3D(scene, {
      preset: 'custom',
      pixelScale: 2,
      ditherMode: 'natural',
      outlineMode: 'thin',
      splatVfxDensity: 'medium',
      targets: {
        buildings: true,
        terrain: false,
        flora: false,
        vfx: true,
        characters: false,
        sky: false,
      },
    });
    expect(idleVfxRes.hasStylizedWorld).toBe(true);
    expect(idleVfxRes.hasStylizedVfx).toBe(false);
    fireball.visible = true;
    // Restore layers from original check
    syncPixelStyleLayers3D(scene, {
      preset: 'custom',
      pixelScale: 2,
      ditherMode: 'natural',
      outlineMode: 'thin',
      splatVfxDensity: 'medium',
      targets: {
        buildings: true,
        terrain: false,
        flora: false,
        vfx: true,
        characters: false,
        sky: false,
      },
    });

    // Lights & shadow camera must illuminate every layer
    expect(sun.layers.test(new THREE.Layers())).toBe(true);
    const l1 = new THREE.Layers();
    l1.set(LAYER_STYLIZED_WORLD);
    const l2 = new THREE.Layers();
    l2.set(LAYER_STYLIZED_VFX);
    expect(sun.layers.test(l1)).toBe(true);
    expect(sun.layers.test(l2)).toBe(true);
    expect(sun.shadow.camera.layers.test(l1)).toBe(true);
    expect(hemi.layers.test(l1)).toBe(true);

    // Child category overrides take precedence over parent 'buildings'
    expect(pokeCenter.layers.mask).toBe(1 << LAYER_STYLIZED_WORLD);
    expect(townRoad.layers.mask).toBe(1 << LAYER_NATIVE);
    expect(townNpc.layers.mask).toBe(1 << LAYER_NATIVE);
    expect(parkTree.layers.mask).toBe(1 << LAYER_NATIVE);
    expect(fireball.layers.mask).toBe(1 << LAYER_STYLIZED_VFX);
    expect(skyDome.layers.mask).toBe(1 << LAYER_NATIVE);
    expect(snowParticles.layers.mask).toBe(1 << LAYER_NATIVE);

    // Turning OFF resets everything back to LAYER_NATIVE with bypass = true
    const offRes = syncPixelStyleLayers3D(scene, PIXEL_STYLE_TIER_PRESETS.off);
    expect(offRes.bypass).toBe(true);
    expect(pokeCenter.layers.mask).toBe(1 << LAYER_NATIVE);
    expect(fireball.layers.mask).toBe(1 << LAYER_NATIVE);

    // Restoring moved nodes after a stylized pass guarantees default THREE.Raycaster hits terrain & buildings!
    const groundGeo = new THREE.PlaneGeometry(10, 10);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMesh = new THREE.Mesh(groundGeo);
    groundMesh.position.y = 1.5;
    groundMesh.updateMatrixWorld(true);
    tagSceneCategory3D(groundMesh, 'terrain');
    scene.add(groundMesh);

    const moved: THREE.Object3D[] = [];
    syncPixelStyleLayers3D(scene, PIXEL_STYLE_TIER_PRESETS.ultra, moved);
    expect(groundMesh.layers.mask).toBe(1 << LAYER_STYLIZED_WORLD);
    const ray = new THREE.Raycaster(new THREE.Vector3(0, 5, 0), new THREE.Vector3(0, -1, 0));
    expect(ray.intersectObject(groundMesh).length).toBe(0);

    restorePixelStyleLayers3D(moved);
    expect(groundMesh.layers.mask).toBe(1 << LAYER_NATIVE);
    const hits = ray.intersectObject(groundMesh);
    expect(hits.length).toBeGreaterThanOrEqual(1);
    expect(hits[0].point.y).toBeCloseTo(1.5, 4);
    groundGeo.dispose();
  });

  it('prevents thrashing in Auto Governor with hysteresis, cooldown & ceiling lock', () => {
    const gov = new PixelStyleAutoGovernor({
      initialTier: 'standard',
      downgradeHoldSec: 6,
      upgradeHoldSec: 18,
      downgradeCooldownSec: 25,
      upgradeCooldownSec: 35,
      ceilingLockSec: 60,
    });

    // Clear initial 8s warmup grace with smooth 60fps frames
    for (let i = 0; i < 60 * 9; i++) {
      expect(gov.sample(1 / 60)).toBe(false);
    }
    expect(gov.getTier()).toBe('standard');

    // Tab-switch spike (> 0.25s) must NEVER trigger a downgrade!
    expect(gov.sample(1.5)).toBe(false);
    expect(gov.getTier()).toBe('standard');

    // Clear short 4s post-spike grace
    for (let i = 0; i < 60 * 5; i++) gov.sample(1 / 60);

    // Brief 2s dip to 30fps should NOT downgrade (needs sustained 6s)
    for (let i = 0; i < 30 * 2; i++) {
      expect(gov.sample(1 / 30)).toBe(false);
    }
    expect(gov.getTier()).toBe('standard');

    // Sustained 8s at 28fps -> downgrades exactly one rung from 'standard' -> 'light'
    let changed = false;
    for (let i = 0; i < 28 * 8; i++) {
      if (gov.sample(1 / 28)) changed = true;
    }
    expect(changed).toBe(true);
    expect(gov.getTier()).toBe('light');

    // Immediately returning to 60fps for 30s must NOT re-upgrade because of 60s ceiling lock!
    for (let i = 0; i < 60 * 30; i++) {
      expect(gov.sample(1 / 60)).toBe(false);
    }
    expect(gov.getTier()).toBe('light');

    // After ceiling lock expires (~35s more) + 18s sustained 60fps -> smoothly upgrades back to 'standard'
    let upgraded = false;
    for (let i = 0; i < 60 * 55; i++) {
      if (gov.sample(1 / 60)) upgraded = true;
    }
    expect(upgraded).toBe(true);
    expect(gov.getTier()).toBe('standard');
  });

  it('builds 3 calibrated benchmark recommendation profiles (relaxed / balanced / extreme)', () => {
    const flagship = buildBenchmarkRecommendations({
      avgFps: 60,
      p95FrameMs: 17.0,
      gpuLabel: 'Apple M3 GPU',
      isMobile: false,
    });
    expect(flagship.recommendedTier).toBe('ultra');
    expect(flagship.score).toBeGreaterThanOrEqual(90);
    expect(flagship.profiles?.relaxed.estimatedFps).toBeGreaterThanOrEqual(
      flagship.profiles!.balanced.estimatedFps,
    );
    expect(flagship.profiles?.balanced.estimatedFps).toBeGreaterThanOrEqual(
      flagship.profiles!.extreme.estimatedFps,
    );
    expect(flagship.profiles?.extreme.config.preset).toBe('ultra');

    const entryPhone = buildBenchmarkRecommendations({
      avgFps: 31,
      p95FrameMs: 39.5,
      gpuLabel: 'Adreno 610',
      isMobile: true,
    });
    expect(entryPhone.recommendedTier).toBe('light');
    expect(entryPhone.profiles?.relaxed.config.preset).toBe('off');
    expect(entryPhone.profiles?.balanced.config.targets.buildings).toBe(true);
    expect(entryPhone.profiles?.extreme.config.targets.vfx).toBe(true);
  });

  it('spawns, ticks, budgets & cleans up 3D pixel point-cloud splats cleanly', () => {
    const scene = new THREE.Scene();
    const vfx = createPixelSplatVfx3D(scene);
    expect(vfx.mesh.userData.pixelStyleCat).toBe('vfx');

    vfx.tick(0.016, 'low');
    vfx.spawnAwakeningSwirl(0, 1, 0, null, 0xffe066);
    vfx.spawnKoShatter(2, 1, 2, null, 0xff6b6b, 1.2);
    vfx.tick(0.016, 'low');
    expect(vfx.getActiveCount()).toBeGreaterThan(0);
    expect(vfx.getActiveCount()).toBeLessThanOrEqual(SPLAT_DENSITY_BUDGET.low);

    // Turning density 'off' clears active splats immediately
    vfx.tick(0.016, 'off');
    expect(vfx.getActiveCount()).toBe(0);
    expect(vfx.mesh.visible).toBe(false);

    vfx.dispose();
  });

  it('computes DPR-normalized art-pixel resolutions consistently across Retina & standard screens', () => {
    const retina2x = computeArtPixelResolution(2160, 1230, 1.5, 2);
    const std1x = computeArtPixelResolution(1440, 820, 1.0, 2);
    expect(retina2x.width).toBe(std1x.width);
    expect(retina2x.height).toBe(std1x.height);
    expect(retina2x.width).toBeGreaterThanOrEqual(420);
    expect(retina2x.width).toBeLessThanOrEqual(520);

    const chunky3x = computeArtPixelResolution(2160, 1230, 1.5, 3);
    expect(chunky3x.width).toBeLessThan(retina2x.width);
  });

  it('bakes 3D volumetric point-cloud tree crowns and reversibly restores 2D billboards when turned off', () => {
    const scene = new THREE.Scene();
    const floraGroup = new THREE.Group();
    const townsGroup = new THREE.Group();
    const wildTree = new THREE.Group();
    const wildBillboard = new THREE.Mesh();
    wildTree.position.set(5, 0, 5);
    wildTree.userData.splatTreeAnchor = {
      w: 3.4,
      h: 5.2,
      guild: 'temperate_broadleaf',
      billboard: wildBillboard,
    };
    wildTree.add(wildBillboard);
    floraGroup.add(wildTree);
    scene.add(floraGroup, townsGroup);

    const worldSplats = createPixelSplatWorld3D(scene);
    expect(worldSplats.foliageMesh.userData.pixelStyleCat).toBe('flora');
    expect(worldSplats.motesMesh.userData.pixelStyleCat).toBe('vfx');

    worldSplats.update({
      dt: 0.016,
      timeSec: 1.0,
      playerX: 0,
      playerY: 0,
      playerZ: 0,
      cameraX: 0,
      cameraZ: 0,
      windSway: 2.2,
      floraGroup,
      townsGroup,
      config: PIXEL_STYLE_TIER_PRESETS.standard,
      solarPhase: 'day',
    });

    // Nearby 2D paper billboard is hidden while 3D volumetric crown splats render with live wind uniform!
    const nearTreeSplats = worldSplats.getFoliageSplatCount();
    const nearAvgDiam = worldSplats.getAverageSplatDiameter();
    expect(nearTreeSplats).toBeGreaterThan(420); // Ultra close-up Tier 0 (<10m) subdivides into fine dense foliage & bark!
    expect(nearAvgDiam).toBeGreaterThan(0.1);
    expect((worldSplats.foliageMesh.material as THREE.ShaderMaterial).uniforms.uWindStrength.value).toBeCloseTo(2.2, 3);
    expect(worldSplats.foliageMesh.visible).toBe(true);
    expect(wildBillboard.visible).toBe(false);
    expect(worldSplats.motesMesh.visible).toBe(true);

    // Moving the same tree far away (72m, Tier 4) drops splat count AND enlarges splat diameter smoothly!
    wildTree.position.set(72, 0, 0);
    worldSplats.update({
      dt: 0.016,
      timeSec: 1.2,
      playerX: 10,
      playerY: 0,
      playerZ: 0,
      cameraX: 10,
      cameraZ: 0,
      windSway: 1.0,
      floraGroup,
      townsGroup,
      config: PIXEL_STYLE_TIER_PRESETS.standard,
      solarPhase: 'day',
    });
    const farTreeSplats = worldSplats.getFoliageSplatCount();
    const farAvgDiam = worldSplats.getAverageSplatDiameter();
    expect(farTreeSplats).toBeGreaterThan(10);
    expect(farTreeSplats).toBeLessThan(nearTreeSplats / 4);
    expect(nearAvgDiam).toBeLessThan(farAvgDiam * 0.62); // Closer trees MUST use significantly finer spheres!

    // Zooming/orbiting the camera right up next to that distant tree subdivides it into Tier 0 even if player stays far!
    worldSplats.update({
      dt: 0.016,
      timeSec: 1.35,
      playerX: 10,
      playerY: 0,
      playerZ: 0,
      cameraX: 68,
      cameraZ: 2,
      windSway: 1.0,
      floraGroup,
      townsGroup,
      config: PIXEL_STYLE_TIER_PRESETS.standard,
      solarPhase: 'day',
    });
    expect(worldSplats.getFoliageSplatCount()).toBeGreaterThan(420);
    expect(worldSplats.getAverageSplatDiameter()).toBeLessThan(farAvgDiam * 0.62);

    // Turning OFF restores 2D paper billboard cleanly!
    worldSplats.update({
      dt: 0.016,
      timeSec: 1.5,
      playerX: 0,
      playerY: 0,
      playerZ: 0,
      floraGroup,
      townsGroup,
      config: PIXEL_STYLE_TIER_PRESETS.off,
      solarPhase: 'day',
    });
    expect(worldSplats.getFoliageSplatCount()).toBe(0);
    expect(worldSplats.foliageMesh.visible).toBe(false);
    expect(wildBillboard.visible).toBe(true);
    expect(worldSplats.motesMesh.visible).toBe(false);

    worldSplats.dispose();
  });

  it('bakes multi-tier near/mid 3D ground turf splats, masks roads/water/indoors & adapts to snow', () => {
    const scene = new THREE.Scene();
    const terrainSplats = createPixelSplatTerrain3D(scene);
    expect(terrainSplats.turfMesh.userData.pixelStyleCat).toBe('terrain');

    // Dry rolling meadow with a road along x in [-2, 2]
    terrainSplats.update({
      timeSec: 1.0,
      playerX: 10,
      playerY: 2.0,
      playerZ: 10,
      config: PIXEL_STYLE_TIER_PRESETS.standard,
      solarPhase: 'day',
      snowCover: 0,
      windSway: 1.0,
      groundLightScale: 1.0,
      biome: 'verdant_forest',
      isIndoor: false,
      getHeight: () => 2.0,
      isExcluded: (wx) => Math.abs(wx) < 2,
    });
    expect(terrainSplats.turfMesh.visible).toBe(true);
    expect(terrainSplats.getActiveCount()).toBeGreaterThan(500);

    // Underwater terrain produces zero grass splats
    terrainSplats.update({
      timeSec: 2.0,
      playerX: 100,
      playerY: -2.0,
      playerZ: 100,
      config: PIXEL_STYLE_TIER_PRESETS.standard,
      solarPhase: 'day',
      snowCover: 0,
      windSway: 1.0,
      groundLightScale: 1.0,
      biome: 'verdant_forest',
      isIndoor: false,
      getHeight: () => -1.5,
      isExcluded: () => false,
    });
    expect(terrainSplats.getActiveCount()).toBe(0);

    // Snow cover rebakes into rounded Frozen-Angel snow cushions on dry land
    terrainSplats.update({
      timeSec: 3.0,
      playerX: 10,
      playerY: 2.0,
      playerZ: 10,
      config: PIXEL_STYLE_TIER_PRESETS.standard,
      solarPhase: 'day',
      snowCover: 0.9,
      windSway: 1.0,
      groundLightScale: 1.0,
      biome: 'verdant_forest',
      isIndoor: false,
      getHeight: () => 2.0,
      isExcluded: () => false,
    });
    expect(terrainSplats.getActiveCount()).toBeGreaterThan(200);

    // Indoors or preset OFF hides turf mesh cleanly
    terrainSplats.update({
      timeSec: 3.5,
      playerX: 10,
      playerY: 2.0,
      playerZ: 10,
      config: PIXEL_STYLE_TIER_PRESETS.standard,
      solarPhase: 'day',
      snowCover: 0,
      windSway: 1.0,
      groundLightScale: 1.0,
      biome: 'verdant_forest',
      isIndoor: true,
      getHeight: () => 2.0,
      isExcluded: () => false,
    });
    expect(terrainSplats.turfMesh.visible).toBe(false);

    terrainSplats.dispose();
  });
});
