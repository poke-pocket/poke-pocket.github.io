import type { ArenaSharedCtx } from './arenaTypesAndProps';
import * as THREE from 'three';
import { SPECIES_CATALOG, getPokemonWorldScale3D } from '../../data/catalog';
import { LAKE_BASINS_3D, WATER_LEVEL_3D, getTerrainHeight3D, getUrbanRegions3D } from '../../data/survivorsTactics';
import { getPixelEmoteTexture, getSeamlessBiomeAt3D, type AnimatedSpriteSheet3D } from '../../data/worldTextures3D';
import { worldYToRealMeters3D } from '../../data/geoTerrain3D';
import { type Pmd8DirSheet3D } from '../../data/pmdSprites3D';
import { classifyHubDioramaHabitat3D, selectHabitatSpeciesPool } from '../../world3d/hubDioramaHabitat3D';
import { urbanGroundWeight } from '../../world3d/urbanGround3D';
import { resolveTownWallCollisions, type ProceduralTownInstance } from '../../utils/townBuilder3D';

/* eslint-disable @typescript-eslint/no-explicit-any */
export function setupHubWildlifeDiorama3D(rawCtx: Record<string, any>) {
  const {
    anchorX = 0,
    anchorZ = 0,
    createSpriteEntity,
    phase,
    proceduralTowns = [],
    regionMeta,
    scene,
    selectedBiome = 'verdant_forest',
  } = rawCtx as ArenaSharedCtx & {
    anchorX?: number;
    anchorZ?: number;
    proceduralTowns?: ProceduralTownInstance[];
  };

  // Location-Aware Living Diorama (Hub / Map Select):
  // Mirrors the real local geography around `(anchorX, anchorZ)`:
  // - Dense city streets: minimal stray wildlife so moving taxis, citizens, streetlights & your own team shine
  // - City parks: a few gentle park Pokémon inside green lawns
  // - Suburbs / coasts / deserts / alpine snowfields / volcanoes / forests: authentic native wildlife ecology
  const previewSprites: {
    sprite: THREE.Mesh;
    shadow: THREE.Mesh;
    animSheet?: AnimatedSpriteSheet3D;
    pmdSheet?: Pmd8DirSheet3D;
    kind: 'flyby' | 'road_stroll' | 'water_leap' | 'water_swim' | 'burrow' | 'meadow_graze';
    baseX: number;
    baseZ: number;
    phase: number;
    scale: number;
    dirX?: number;
    dirZ?: number;
    span?: number;
    speed?: number;
    altitude?: number;
    jumpH?: number;
  }[] = [];

  // Floating 3D Pixel Emote Bubble for living Hub protagonist & companions!
  const emoteKinds: ('heart' | 'music' | 'sparkle' | 'exclaim')[] = ['heart', 'music', 'sparkle', 'exclaim'];
  const heroEmoteSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: getPixelEmoteTexture('heart'),
      transparent: true,
      alphaTest: 0.1,
    }),
  );
  heroEmoteSprite.scale.set(1.35, 1.2, 1);
  heroEmoteSprite.visible = false;
  scene.add(heroEmoteSprite);

  const petEmoteSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: getPixelEmoteTexture('music'),
      transparent: true,
      alphaTest: 0.1,
    }),
  );
  petEmoteSprite.scale.set(1.2, 1.08, 1);
  petEmoteSprite.visible = false;
  scene.add(petEmoteSprite);

  if (phase !== 'playing') {
    const urbanRegions = getUrbanRegions3D();
    const anchorY = getTerrainHeight3D(anchorX, anchorZ);
    const localBiome = getSeamlessBiomeAt3D(anchorX, anchorZ, anchorY, selectedBiome);
    const realElevationM = Math.max(0, worldYToRealMeters3D(anchorY));
    const insideTownSafeZone = proceduralTowns.some(
      (t) => Math.hypot(anchorX - t.centerX, anchorZ - t.centerZ) < t.safeRadius,
    );

    // Scan real organic water spots around `(anchorX, anchorZ)` first so coastal/riverfront habitats are recognized!
    const lakeWaterSpots: { x: number; z: number }[] = [];
    for (const lk of LAKE_BASINS_3D) {
      if (Math.hypot(lk.cx - anchorX, lk.cz - anchorZ) < 70 && getTerrainHeight3D(lk.cx, lk.cz) < WATER_LEVEL_3D - 0.25) {
        lakeWaterSpots.push({ x: lk.cx, z: lk.cz });
      }
    }
    for (let gz = -48; gz <= 48; gz += 6) {
      for (let gx = -48; gx <= 48; gx += 6) {
        const wx = anchorX + gx;
        const wz = anchorZ + gz;
        if (getTerrainHeight3D(wx, wz) < WATER_LEVEL_3D - 0.35) {
          if (lakeWaterSpots.every((s) => Math.hypot(s.x - wx, s.z - wz) > 10)) {
            lakeWaterSpots.push({ x: wx, z: wz });
          }
        }
      }
    }
    lakeWaterSpots.sort((a, b) => Math.hypot(a.x - anchorX, a.z - anchorZ) - Math.hypot(b.x - anchorX, b.z - anchorZ));

    const habitat = classifyHubDioramaHabitat3D({
      anchorX,
      anchorZ,
      biome: localBiome,
      realElevationM,
      nearbyWaterCount: lakeWaterSpots.length,
      urbanRegions,
      insideTownSafeZone,
    });
    const showcaseSpecies = selectHabitatSpeciesPool(habitat, regionMeta.wildPool);

    const isClearOfBuildings = (wx: number, wz: number, radius = 1.6): boolean => {
      for (const t of proceduralTowns) {
        if (Math.hypot(wx - t.centerX, wz - t.centerZ) > t.safeRadius + 60) continue;
        const probe = { x: wx, z: wz };
        resolveTownWallCollisions(probe, radius, t.colliders);
        if (Math.hypot(probe.x - wx, probe.z - wz) > 0.08) return false;
      }
      return true;
    };

    const isNaturalGround = (wx: number, wz: number): boolean => {
      if (getTerrainHeight3D(wx, wz) < WATER_LEVEL_3D + 0.28) return false;
      if (urbanRegions.length > 0 && urbanGroundWeight([...urbanRegions], wx, wz) > 0.22) return false;
      return isClearOfBuildings(wx, wz, 1.5);
    };

    // A. Open-Road Strolling Wild Pokémon (0 inside modern city core & parks; sparse in suburbs/wilderness)
    for (let i = 0; i < habitat.roadStrollCount; i++) {
      const sp = showcaseSpecies[i % showcaseSpecies.length];
      const stg: 'baby' | 'teen' | 'adult' = i % 3 === 0 ? 'teen' : 'baby';
      const asset = SPECIES_CATALOG[sp].stageSprites[stg];
      const sc = getPokemonWorldScale3D(sp, stg) * 0.9;
      const onEastWest = i % 2 === 0;
      const laneOffset = i % 4 < 2 ? -2.2 : 2.2;
      const bx = anchorX + (onEastWest ? 0 : laneOffset);
      const bz = anchorZ + (onEastWest ? laneOffset : 0);
      if (getTerrainHeight3D(bx, bz) < WATER_LEVEL_3D + 0.25 || !isClearOfBuildings(bx, bz, 1.8)) continue;
      const { sprite, shadow, animSheet, pmdSheet } = createSpriteEntity(asset.static, sc, asset.animated);
      scene.add(sprite, shadow);
      previewSprites.push({
        sprite,
        shadow,
        animSheet,
        pmdSheet,
        kind: 'road_stroll',
        baseX: bx,
        baseZ: bz,
        dirX: onEastWest ? 1 : 0,
        dirZ: onEastWest ? 0 : 1,
        span: 18 + (i % 3) * 6,
        speed: 0.1 + (i % 3) * 0.025,
        phase: i * 1.45,
        scale: sc,
      });
    }

    // B. Meadow / Park / Biome Native Grazing Wildlife (0 on concrete downtown streets!)
    for (let i = 0; i < habitat.meadowGrazeCount; i++) {
      const sp = showcaseSpecies[(i + 1) % showcaseSpecies.length];
      let bx = anchorX;
      let bz = anchorZ;
      let placed = false;
      for (let attempt = 0; attempt < 6; attempt++) {
        const ang = (i * Math.PI * 2) / Math.max(1, habitat.meadowGrazeCount) + 0.45 + attempt * 0.55;
        const rad = habitat.preferParkBounds ? 5.5 + (i % 2) * 3.5 : 9.5 + (i % 3) * 4.5;
        const candX = habitat.parkBounds
          ? THREE.MathUtils.clamp(
              anchorX + Math.cos(ang) * rad,
              habitat.parkBounds.x - Math.max(2, habitat.parkBounds.halfW - 2),
              habitat.parkBounds.x + Math.max(2, habitat.parkBounds.halfW - 2),
            )
          : anchorX + Math.cos(ang) * rad;
        const candZ = habitat.parkBounds
          ? THREE.MathUtils.clamp(
              anchorZ + Math.sin(ang) * rad,
              habitat.parkBounds.z - Math.max(2, habitat.parkBounds.halfD - 2),
              habitat.parkBounds.z + Math.max(2, habitat.parkBounds.halfD - 2),
            )
          : anchorZ + Math.sin(ang) * rad;
        if (isNaturalGround(candX, candZ)) {
          bx = candX;
          bz = candZ;
          placed = true;
          break;
        }
      }
      if (!placed) continue;
      const stg: 'baby' | 'teen' | 'adult' =
        habitat.id === 'urban_park' ? 'baby' : i % 3 === 0 ? 'teen' : 'baby';
      const asset = SPECIES_CATALOG[sp].stageSprites[stg];
      const sc = getPokemonWorldScale3D(sp, stg) * 0.88;
      const { sprite, shadow, animSheet, pmdSheet } = createSpriteEntity(asset.static, sc, asset.animated);
      scene.add(sprite, shadow);
      previewSprites.push({
        sprite,
        shadow,
        animSheet,
        pmdSheet,
        kind: 'meadow_graze',
        baseX: bx,
        baseZ: bz,
        phase: i * 1.6,
        scale: sc,
      });
    }

    // B2. Subtle City-Adapted Stray Critter (at most 1 tiny baby Pidgey/Meowth/Pikachu/Eevee off to the side in dense downtown)
    for (let i = 0; i < habitat.urbanStrayCount; i++) {
      const sp = showcaseSpecies[i % showcaseSpecies.length];
      let bx = anchorX;
      let bz = anchorZ;
      let placed = false;
      for (let attempt = 0; attempt < 10; attempt++) {
        const ang = 0.8 + attempt * 0.65;
        const rad = 12.5 + (attempt % 3) * 2.5;
        const candX = anchorX + Math.cos(ang) * rad;
        const candZ = anchorZ + Math.sin(ang) * rad;
        if (getTerrainHeight3D(candX, candZ) >= WATER_LEVEL_3D + 0.25 && isClearOfBuildings(candX, candZ, 2.2)) {
          bx = candX;
          bz = candZ;
          placed = true;
          break;
        }
      }
      if (!placed) continue;
      const asset = SPECIES_CATALOG[sp].stageSprites.baby;
      const sc = getPokemonWorldScale3D(sp, 'baby') * 0.82;
      const { sprite, shadow, animSheet, pmdSheet } = createSpriteEntity(asset.static, sc, asset.animated);
      scene.add(sprite, shadow);
      previewSprites.push({
        sprite,
        shadow,
        animSheet,
        pmdSheet,
        kind: 'meadow_graze',
        baseX: bx,
        baseZ: bz,
        phase: 2.1 + i * 1.9,
        scale: sc,
      });
    }

    // C. Burrowing Diglett (#50) & Dugtrio (#51) ONLY in natural soil/desert/volcanic ash — NEVER on city pavement or ice!
    if (habitat.burrowCount > 0) {
      const burrowSpots: { x: number; z: number; dex: '50' | '51'; sc: number }[] = [
        { x: -7.2, z: -5.8, dex: '50', sc: 1.6 },
        { x: 8.1, z: -7.2, dex: '51', sc: 2.15 },
        { x: -10.4, z: 6.8, dex: '50', sc: 1.6 },
        { x: 9.6, z: 5.9, dex: '50', sc: 1.6 },
      ];
      burrowSpots.slice(0, habitat.burrowCount).forEach((bs, bi) => {
        const bwx = anchorX + bs.x;
        const bwz = anchorZ + bs.z;
        if (!isNaturalGround(bwx, bwz)) return;
        const url = `/sprites/pokemon/${bs.dex}.png`;
        const { sprite, shadow, animSheet, pmdSheet } = createSpriteEntity(url, bs.sc);
        shadow.scale.setScalar(bs.sc * 0.42);
        scene.add(sprite, shadow);
        previewSprites.push({
          sprite,
          shadow,
          animSheet,
          pmdSheet,
          kind: 'burrow',
          baseX: bwx,
          baseZ: bwz,
          phase: bi * 1.7,
          scale: bs.sc,
        });
      });
    }

    // D. Aquatic Wildlife Leaping & Swimming strictly inside Real Nearby Lakes/Rivers/Coasts!
    if (habitat.aquaticMaxCount > 0 && lakeWaterSpots.length > 0) {
      const aquaSpecs: { dex: '129' | '130' | '131'; kind: 'water_leap' | 'water_swim'; sc: number; jumpH: number }[] = [
        { dex: '129', kind: 'water_leap', sc: 2.2, jumpH: 3.2 },
        { dex: '131', kind: 'water_swim', sc: 3.6, jumpH: 0 },
        { dex: '130', kind: 'water_leap', sc: 5.2, jumpH: 4.2 },
        { dex: '129', kind: 'water_leap', sc: 2.0, jumpH: 3.0 },
      ];
      aquaSpecs.slice(0, habitat.aquaticMaxCount).forEach((aq, ai) => {
        const spot = lakeWaterSpots[ai % lakeWaterSpots.length];
        if (!spot) return;
        const url = `/sprites/pokemon/${aq.dex}.png`;
        const { sprite, shadow, animSheet, pmdSheet } = createSpriteEntity(url, aq.sc);
        shadow.scale.setScalar(aq.sc * 0.35);
        scene.add(sprite, shadow);
        previewSprites.push({
          sprite,
          shadow,
          animSheet,
          pmdSheet,
          kind: aq.kind,
          baseX: spot.x,
          baseZ: spot.z,
          phase: ai * 2.1,
          scale: aq.sc,
          jumpH: aq.jumpH,
        });
      });
    }

    // E. Habitat-Specific Sky Flybys (high small urban bird over skyscrapers; majestic flyers over open nature!)
    habitat.flybys.forEach((fl, fi) => {
      const asset = SPECIES_CATALOG[fl.sp].stageSprites[fl.stg];
      const { sprite, shadow, animSheet, pmdSheet } = createSpriteEntity(asset.static, fl.sc, asset.animated);
      shadow.scale.setScalar(fl.sc * 0.28);
      scene.add(sprite, shadow);
      previewSprites.push({
        sprite,
        shadow,
        animSheet,
        pmdSheet,
        kind: 'flyby',
        baseX: anchorX,
        baseZ: anchorZ + fl.laneZ,
        dirX: fl.dirX,
        dirZ: fl.dirZ,
        span: 74,
        speed: fl.spd,
        altitude: fl.alt,
        phase: fi * 11.5,
        scale: fl.sc,
      });
    });
  }

  return { emoteKinds, heroEmoteSprite, petEmoteSprite, previewSprites };
}
