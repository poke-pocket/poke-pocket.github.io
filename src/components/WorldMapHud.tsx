import { FloorPicker, paintFloorMap, type LocalFloorMap } from './localFloorMap';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  GEO_UNITS_PER_KM,
  PROVINCIAL_AND_WORLD_CAPITALS,
  REAL_INLAND_LAKES,
  REAL_WORLD_CORRIDORS,
  REAL_WORLD_RIVERS,
  beginGeoMapViewportCull,
  classifyRealEarthPixelColor,
  endGeoMapViewportCull,
  geoToWorld,
  getActiveGeoTerrainOrigin,
  getGeoDemVersion,
  getProjectedGeoCities,
  sampleFilteredGeoElevationMeters,
  sampleRealElevationMeters,
  sampleRealHydrographyPixelColor,
  subscribeGeoDemLoaded,
  worldToGeo,
  type GeoDemResolution,
} from '../data/geoTerrain3D';
import {
  getRogueWildernessSeedVersion3D,
  getTerrainHeight3D,
  isRogueWildernessMode3D,
  LAKE_BASINS_3D,
  WATER_LEVEL_3D,
  WORLD_RAIL_SEGMENTS_3D,
  WORLD_ROAD_SEGMENTS_3D,
  WORLD_TOWNS_3D,
} from '../data/survivorsTactics';
import { generateTownLayout, hashCitySeed } from '../utils/townStreetGen';
import { drawWorldMapAnomaliesGeo } from '../utils/worldMapAnomalies';
import { HIGHWAY_ROAD_WIDTH_3D, getCompiledInterCityNetwork } from '../utils/interCityHighwayGraph';
import { SHANGHAI_DISTRICT_LABELS } from '../data/shanghaiMasterplan';
import { BIOME_PALETTES, type BiomeId } from '../data/worldTextures3D';
import {
  PHYSICAL_BIOME_LABELS_ZH,
  getActiveRogueWorldMap3D,
  getRogueLoadedLandmarks3D,
  sampleRogueGeography3D,
  sampleRogueHeight3D,
  type RoguePhysicalBiomeId,
} from '../world3d/rogueWorldGen3D';
import { canAccessOpenWorldAdventure, useDevGrants, useDevMode } from '../utils/devMode';
import { sound } from '../utils/sound';
import { PixelItemImg } from './PixelSprite';
import { type AppLang, tr } from '../data/i18n';
import { trCityName } from '../data/i18nHandheld';
import { trNavTargetText, trPhysicalBiomeLabel, trPoiTypeLabel } from '../data/i18nWorldMap';
import { hasHan, hasSimplifiedChinese } from '../data/i18nHub';
import { resolveShortcutBadgeSpec, useActiveInputPromptState } from '../utils/inputPromptBadges';

/**
 * Canvas minimap labels are drawn by module-level helpers (no props): the components set
 * `canvasLang` on render; `cvTxt` translates, or drops labels with no EN/JA name (never leaks Chinese).
 */
let canvasLang: AppLang = 'zh';
function cvTxt(s: string): string {
  if (canvasLang === 'zh' || !s) return s;
  const out = trNavTargetText(canvasLang, s);
  return (canvasLang === 'en' ? hasHan(out) : hasSimplifiedChinese(out)) ? '' : out;
}

export interface MapMarkerDot {
  x: number;
  z: number;
  kind: 'follower' | 'enemy' | 'trainer' | 'boss';
  label?: string;
}

export interface WorldPoi {
  id: string;
  x: number;
  z: number;
  type: 'town' | 'altar' | 'shrine' | 'berry' | 'boulder' | 'chest' | 'lake';
  label: string;
  color: string;
}

export interface LiveMapSnapshot {
  px: number;
  pz: number;
  facingAngle: number;
  camYaw: number;
  dots: MapMarkerDot[];
}

export interface WorldMapNavTarget {
  id: string;
  label: string;
  subLabel: string;
  icon: string;
  x: number;
  z: number;
}

export interface ScenicMountainSpot {
  id: string;
  label: string;
  subLabel: string;
  lat: number;
  lng: number;
  yaw: number;
  pitch?: number;
}

export const SCENIC_MOUNTAIN_SPOTS: ScenicMountainSpot[] = [
  {
    id: 'mt_sheshan',
    label: '⛰️ 上海 · 松江佘山草坡',
    subLabel: '真实 1:1 海拔 99m · 距山顶 1.6km 缓坡可徒步登顶',
    lat: 31.081,
    lng: 121.196,
    yaw: 0,
    pitch: 0.08,
  },
  {
    id: 'mt_huangshan',
    label: '⛰️ 黄山 · 汤口仰望光明顶',
    subLabel: '真实 1:1 海拔 1864m · 距主峰 6.2km 巍峨山脉',
    lat: 30.077,
    lng: 118.165,
    yaw: 0,
    pitch: 0.04,
  },
  {
    id: 'mt_taishan',
    label: '⛰️ 泰山 · 岱宗山前翠麓',
    subLabel: '真实 1:1 海拔 1545m · 距玉皇顶 5.8km 拔地通天',
    lat: 36.203,
    lng: 117.101,
    yaw: 0,
    pitch: 0.04,
  },
  {
    id: 'mt_fuji',
    label: '🗻 富士山 · 河口湖观雪峰',
    subLabel: '真实 1:1 海拔 3776m · 距主峰 11km 覆雪火山锥',
    lat: 35.462,
    lng: 138.732,
    yaw: Math.PI,
    pitch: 0.03,
  },
  {
    id: 'mt_moganshan',
    label: '⛰️ 莫干山 · 浙西天目山谷',
    subLabel: '真实 1:1 海拔 719m · 连绵竹海可骑乘登顶',
    lat: 30.582,
    lng: 119.865,
    yaw: 0,
    pitch: 0.06,
  },
  {
    id: 'mt_wutong',
    label: '⛰️ 深圳 · 梧桐山麓观景台',
    subLabel: '真实 1:1 海拔 944m · 滨海高耸山脉',
    lat: 22.542,
    lng: 114.215,
    yaw: 0,
    pitch: 0.05,
  },
];

export interface WorldMapData {
  localMap?: LocalFloorMap;
  biome: BiomeId;
  regionName: string;
  hubCityName?: string;
  snapshot: LiveMapSnapshot;
  onFastTravelCity?: (cityId: string) => void;
  onTeleportGeoSpot?: (spot: ScenicMountainSpot) => void;
  onReturnToHubCity?: (dest: 'plaza' | 'home') => void;
  navTargets?: WorldMapNavTarget[];
  onAutoWalkTo?: (x: number, z: number, label: string) => void;
  onTeleportTo?: (x: number, z: number, label: string) => void;
  onOpenGlobalWorldMap?: () => void;
}

export interface MapPin {
  id: string;
  x: number;
  z: number;
}

interface WorldMapHudProps {
  localMap?: LocalFloorMap;
  biome: BiomeId;
  regionName: string;
  snapshot: LiveMapSnapshot;
  onToggleExpand: () => void;
  lang?: AppLang;
}

const POI_META: Record<WorldPoi['type'], { label: string; color: string; sprite: string }> = {
  town: { label: '村庄城镇', color: '#f08c00', sprite: '/sprites/items/poke-ball.png' },
  altar: { label: '守护者祭坛', color: '#e03131', sprite: '/sprites/items/master-ball.png' },
  shrine: { label: '祝福图腾', color: '#22b8cf', sprite: '/sprites/items/kings-rock.png' },
  berry: { label: '野生树果林', color: '#40c057', sprite: '/sprites/items/oran-berry.png' },
  boulder: { label: '黄金矿岩', color: '#f59f00', sprite: '/sprites/items/amulet-coin.png' },
  chest: { label: '神秘精灵球', color: '#7950f2', sprite: '/sprites/items/great-ball.png' },
  lake: { label: '湖泊水域', color: '#339af0', sprite: '/sprites/items/mystic-water.png' },
};

const iconImgCache = new Map<string, HTMLImageElement>();
function getCachedMapIcon(url: string, onLoad?: () => void): HTMLImageElement | null {
  if (typeof window === 'undefined') return null;
  let img = iconImgCache.get(url);
  if (!img) {
    img = new Image();
    img.src = url;
    if (onLoad) img.onload = onLoad;
    iconImgCache.set(url, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function generateRegionalPois(): WorldPoi[] {
  const rogueWorld = getActiveRogueWorldMap3D();
  if (rogueWorld) {
    return getRogueLoadedLandmarks3D(rogueWorld).map((lm) => ({
      id: lm.id,
      x: lm.x,
      z: lm.z,
      type:
        lm.kind === 'peak'
          ? 'boulder'
          : lm.kind === 'volcano'
            ? 'altar'
            : lm.kind === 'estuary' || lm.kind === 'lake'
              ? 'lake'
              : 'shrine',
      label: lm.label,
      color:
        lm.kind === 'peak'
          ? '#adb5bd'
          : lm.kind === 'volcano'
            ? '#e8590c'
            : lm.kind === 'estuary'
              ? '#22b8cf'
              : '#339af0',
    }));
  }
  const townPois: WorldPoi[] = isRogueWildernessMode3D()
    ? []
    : WORLD_TOWNS_3D.map((t) => ({
        id: t.id,
        x: t.x,
        z: t.z,
        type: 'town',
        label: t.name,
        color: '#f08c00',
      }));
  const specs: { type: Exclude<WorldPoi['type'], 'lake' | 'town'>; angle: number; dist: number }[] = [
    { type: 'altar', angle: 0.72, dist: 46 },
    { type: 'shrine', angle: 2.35, dist: 34 },
    { type: 'shrine', angle: -1.15, dist: 52 },
    { type: 'berry', angle: -2.5, dist: 28 },
    { type: 'berry', angle: 1.45, dist: 40 },
    { type: 'boulder', angle: -0.45, dist: 36 },
    { type: 'chest', angle: 3.05, dist: 44 },
    { type: 'chest', angle: -1.85, dist: 48 },
  ];
  const basePois: WorldPoi[] = specs.map((s, idx) => ({
    id: `poi_${idx}`,
    x: Math.round(Math.cos(s.angle) * s.dist),
    z: Math.round(Math.sin(s.angle) * s.dist),
    type: s.type,
    label: POI_META[s.type].label,
    color: POI_META[s.type].color,
  }));
  const lakePois: WorldPoi[] = LAKE_BASINS_3D.map((lk, idx) => ({
    id: `lake_${idx}`,
    x: lk.cx,
    z: lk.cz,
    type: 'lake',
    label: POI_META.lake.label,
    color: POI_META.lake.color,
  }));
  return [...townPois, ...basePois, ...lakePois];
}

/** Real-World Web Mercator Map Tile Cache (Carto Voyager — real streets, rivers, parks, railways & continents!) */
const REAL_MAP_TILE_CACHE = new Map<string, HTMLImageElement | 'loading' | 'err'>();
const MAX_REAL_TILE_CACHE = 260;

function tileFracToLatLng(fx: number, fy: number, z: number): { lat: number; lng: number } {
  const n = 1 << z;
  const lng = (fx / n) * 360 - 180;
  const latRad = Math.atan(Math.sinh(Math.PI * (1 - (2 * fy) / n)));
  return { lat: (latRad * 180) / Math.PI, lng };
}

function latLngToTileFracMap(lat: number, lng: number, z: number): { fx: number; fy: number } {
  const n = 1 << z;
  const clamped = Math.max(-85.0511, Math.min(85.0511, lat));
  const rad = (clamped * Math.PI) / 180;
  return {
    fx: ((lng + 180) / 360) * n,
    fy: ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n,
  };
}

/**
 * Renders genuine Real-World Map Tiles (Carto Voyager / OpenStreetMap) aligned 1:1 with the live 3D GPS coordinate space!
 * Zoomed in: real Shanghai People's Square, Huangpu River, Nanjing Rd, Lujiazui, metro lines & blocks.
 * Zoomed out: real China, Yangtze Estuary, Hangzhou Bay, East China Sea, Korea & Japan.
 * Returns true if Real-Earth Geo mode is active.
 */
function paintRealWorldMapTiles(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  centerX: number,
  centerZ: number,
  unitsPerPx: number,
  toScreen: (wx: number, wz: number) => { sx: number; sy: number },
  onTileReady: () => void,
): boolean {
  const origin = getActiveGeoTerrainOrigin();
  if (!origin) return false;

  const centerGeo = worldToGeo(centerX, centerZ, origin);
  if (!centerGeo) return false;

  // Match slippy-map zoom level z (3..17) directly to current screen meters-per-pixel!
  const metersPerPx = (unitsPerPx / origin.unitsPerKm) * 1000;
  const cosLat = Math.max(0.2, Math.cos((centerGeo.lat * Math.PI) / 180));
  const rawZ = Math.log2((156543.03392 * cosLat) / Math.max(0.25, metersPerPx));
  const z = Math.max(3, Math.min(17, Math.round(rawZ)));
  const n = 1 << z;

  const tlGeo = worldToGeo(centerX - (w / 2) * unitsPerPx, centerZ - (h / 2) * unitsPerPx, origin);
  const brGeo = worldToGeo(centerX + (w / 2) * unitsPerPx, centerZ + (h / 2) * unitsPerPx, origin);
  if (!tlGeo || !brGeo) return false;

  const tlFrac = latLngToTileFracMap(tlGeo.lat, tlGeo.lng, z);
  const brFrac = latLngToTileFracMap(brGeo.lat, brGeo.lng, z);

  const txMin = Math.floor(Math.min(tlFrac.fx, brFrac.fx));
  const txMax = Math.ceil(Math.max(tlFrac.fx, brFrac.fx));
  const tyMin = Math.max(0, Math.floor(Math.min(tlFrac.fy, brFrac.fy)));
  const tyMax = Math.min(n - 1, Math.ceil(Math.max(tlFrac.fy, brFrac.fy)));

  // Safety cap so extreme pan never floods tile requests (fall back cleanly to pixel topography instead of blanking out!)
  const totalTiles = (txMax - txMin + 1) * (tyMax - tyMin + 1);
  if (totalTiles > 72 || totalTiles <= 0) return false;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  let drawnTiles = 0;

  for (let ty = tyMin; ty <= tyMax; ty++) {
    for (let txRaw = txMin; txRaw <= txMax; txRaw++) {
      const tx = ((txRaw % n) + n) % n;
      const key = `${z}/${tx}/${ty}`;
      const cached = REAL_MAP_TILE_CACHE.get(key);

      if (cached && cached !== 'loading' && cached !== 'err') {
        const nw = tileFracToLatLng(txRaw, ty, z);
        const se = tileFracToLatLng(txRaw + 1, ty + 1, z);
        const nwW = geoToWorld(nw.lat, nw.lng, origin);
        const seW = geoToWorld(se.lat, se.lng, origin);
        if (nwW && seW) {
          const p0 = toScreen(nwW.x, nwW.z);
          const p1 = toScreen(seW.x, seW.z);
          ctx.drawImage(
            cached,
            Math.floor(p0.sx),
            Math.floor(p0.sy),
            Math.ceil(p1.sx - p0.sx) + 1,
            Math.ceil(p1.sy - p0.sy) + 1,
          );
          drawnTiles += 1;
        }
      } else if (!cached) {
        if (REAL_MAP_TILE_CACHE.size >= MAX_REAL_TILE_CACHE) {
          const oldest = REAL_MAP_TILE_CACHE.keys().next().value;
          if (oldest) REAL_MAP_TILE_CACHE.delete(oldest);
        }
        REAL_MAP_TILE_CACHE.set(key, 'loading');
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          REAL_MAP_TILE_CACHE.set(key, img);
          onTileReady();
        };
        img.onerror = () => {
          REAL_MAP_TILE_CACHE.set(key, 'err');
        };
        // Esri ArcGIS World Street Map (free public CORS-enabled real world street/highway/river map with Chinese/English labels, z/y/x order!)
        img.src = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/${z}/${ty}/${tx}`;
      }
    }
  }
  ctx.restore();
  // Only suppress pixel roads/rivers AFTER real street tiles have genuinely loaded onto screen (ZERO blank beige screen!)
  return drawnTiles > 0 && drawnTiles >= Math.ceil(totalTiles * 0.5);
}

/** Helper: draw a tapered road trapezoid polygon from (x1,z1,wStart) to (x2,z2,wEnd) in map screen space! */
function traceTaperedRoadPoly(
  ctx: CanvasRenderingContext2D,
  a: { sx: number; sy: number },
  b: { sx: number; sy: number },
  wStartPx: number,
  wEndPx: number,
) {
  const dx = b.sx - a.sx;
  const dy = b.sy - a.sy;
  const len = Math.hypot(dx, dy);
  if (len < 0.01) return;
  const nx = -dy / len;
  const ny = dx / len;
  const hs = wStartPx * 0.5;
  const he = wEndPx * 0.5;
  ctx.beginPath();
  ctx.moveTo(a.sx + nx * hs, a.sy + ny * hs);
  ctx.lineTo(b.sx + nx * he, b.sy + ny * he);
  ctx.lineTo(b.sx - nx * he, b.sy - ny * he);
  ctx.lineTo(a.sx - nx * hs, a.sy - ny * hs);
  ctx.closePath();
}

/**
 * REALISTIC TWO-PASS VECTOR CARTOGRAPHY (Google Maps / 高德地图 style!):
 * - Pass 1 draws ALL dark road & plaza casings first (ZERO ugly black semicircular seams cutting across intersections!)
 * - Pass 2 draws merged asphalt/boulevard fills, exact tapered lane transitions (widthStart -> widthEnd), green central medians, circular Grand Plazas & fountains
 * - Pass 3 draws Inter-City High-Speed Rail / Metro corridors + Station Nodes + Expressway Route Shields
 * - Pass 4 draws 2.5D shaded rotated building footprints + crisp POI badges (🏥🏪🏨🍜🗼)
 */
function paintRoadsAndTownsOnMap(
  ctx: CanvasRenderingContext2D,
  toScreen: (wx: number, wz: number) => { sx: number; sy: number },
  unitsPerPx: number,
  detailed: boolean,
  skipPixelRoadOverlay = false,
) {
  const activeGeo = getActiveGeoTerrainOrigin();
  const kmScale = GEO_UNITS_PER_KM / 20;
  const eqUpp = activeGeo ? unitsPerPx / kmScale : unitsPerPx;
  const invScale = 1 / Math.max(0.1, unitsPerPx);
  const casingExtra = detailed ? 2.4 : 1.2;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // ==================== REAL-EARTH GEO MODE: PIXEL-ART REAL CHINA/JAPAN CORRIDORS + ASYMMETRIC DOWNTOWN STREETS! ====================
  if (activeGeo) {
    if (skipPixelRoadOverlay) {
      // Live ArcGIS real street layer is active: only draw subtle ocean routes when zoomed far out
      if (detailed && eqUpp > 3.5) {
        for (const cor of REAL_WORLD_CORRIDORS) {
          if (cor.kind !== 'ferry') continue;
          const pts: { sx: number; sy: number }[] = [];
          for (const [lat, lng] of cor.points) {
            const wp = geoToWorld(lat, lng, activeGeo);
            if (wp) pts.push(toScreen(wp.x, wp.z));
          }
          if (pts.length < 2) continue;
          ctx.strokeStyle = 'rgba(25, 113, 194, 0.72)';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.moveTo(pts[0].sx, pts[0].sy);
          for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].sx, pts[i].sy);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
      ctx.restore();
      return;
    }

    // Pre-collect visible city screen positions so river, lake & highway labels NEVER overlap city names!
    const cityPinScreenBoxes: { sx: number; sy: number }[] = [];
    for (const gc of getProjectedGeoCities()) {
      const p = toScreen(gc.x, gc.z);
      cityPinScreenBoxes.push({ sx: p.sx, sy: p.sy - 8 });
    }
    if (eqUpp > 1.2) {
      for (const cap of PROVINCIAL_AND_WORLD_CAPITALS) {
        if (cap.tier === 'provincial' && eqUpp > 260) continue;
        const wp = geoToWorld(cap.lat, cap.lng, activeGeo);
        if (wp) {
          const p = toScreen(wp.x, wp.z);
          cityPinScreenBoxes.push({ sx: p.sx, sy: p.sy - 8 });
        }
      }
    }
    const placedGeoLabels: { sx: number; sy: number; w: number; h: number }[] = [];
    const canPlaceGeoLabel = (sx: number, sy: number, w: number, h = 14): boolean => {
      for (const cp of cityPinScreenBoxes) {
        if (Math.abs(sx - cp.sx) < w * 0.5 + 34 && Math.abs(sy - cp.sy) < h * 0.5 + 16) return false;
      }
      for (const pl of placedGeoLabels) {
        if (Math.abs(sx - pl.sx) < (w + pl.w) * 0.5 + 8 && Math.abs(sy - pl.sy) < (h + pl.h) * 0.5 + 6) {
          return false;
        }
      }
      placedGeoLabels.push({ sx, sy, w, h });
      return true;
    };

    // 0. Real-World River & Lake Labels ONLY (actual river channels, shoals, sandbars & lakes are carved directly into the pixel terrain raster — ZERO vector lines!)
    for (const riv of REAL_WORLD_RIVERS) {
      if (!detailed || eqUpp <= 2.2 || eqUpp >= 160) continue;
      ctx.font = 'bold 9px "PingFang SC", "Microsoft YaHei", monospace';
      const rw = ctx.measureText(cvTxt(riv.name)).width + 8;
      for (const frac of [0.55, 0.36, 0.72, 0.24]) {
        const idx = Math.min(riv.points.length - 1, Math.max(0, Math.floor(riv.points.length * frac)));
        const [mLat, mLng] = riv.points[idx];
        const elev = sampleRealElevationMeters(mLat, mLng, 'macro');
        if (elev !== null && elev <= 0.6) continue;
        const wp = geoToWorld(mLat, mLng, activeGeo);
        if (!wp) continue;
        const mid = toScreen(wp.x, wp.z);
        if (!canPlaceGeoLabel(mid.sx, mid.sy, rw, 14)) continue;
        ctx.fillStyle = '#0b3d66';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(cvTxt(riv.name), mid.sx + 1, mid.sy + 1);
        ctx.fillStyle = '#d0ebff';
        ctx.fillText(cvTxt(riv.name), mid.sx, mid.sy);
        break;
      }
    }
    if (detailed && eqUpp > 0.35 && eqUpp < 14) {
      for (const dl of SHANGHAI_DISTRICT_LABELS) {
        if (dl.tier === 'city' && eqUpp < 1.3) continue;
        if (dl.tier === 'town' && eqUpp > 4.6) continue;
        const wp = geoToWorld(dl.lat, dl.lng, activeGeo);
        if (!wp) continue;
        const lp = toScreen(wp.x, wp.z);
        if (lp.sx < 18 || lp.sx > ctx.canvas.width - 18 || lp.sy < 18 || lp.sy > ctx.canvas.height - 18) continue;
        ctx.font =
          dl.tier === 'city'
            ? 'bold 13px "PingFang SC", "Microsoft YaHei", sans-serif'
            : 'bold 9px "PingFang SC", "Microsoft YaHei", sans-serif';
        const lw = ctx.measureText(cvTxt(dl.name)).width + 8;
        if (!canPlaceGeoLabel(lp.sx, lp.sy, lw, 14)) continue;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = dl.tier === 'island' ? 'rgba(15, 45, 75, 0.85)' : 'rgba(255, 252, 245, 0.82)';
        ctx.fillText(cvTxt(dl.name), lp.sx + 1, lp.sy + 1);
        ctx.fillStyle = dl.tier === 'city' ? '#1e293b' : dl.tier === 'island' ? '#e7f5ff' : '#334155';
        ctx.fillText(cvTxt(dl.name), lp.sx, lp.sy);
      }
    }
    if (detailed && eqUpp > 0.22 && eqUpp < 85) {
      for (const lk of REAL_INLAND_LAKES) {
        if (lk.rxDeg < 0.08 && eqUpp > 6) continue;
        const wp = geoToWorld(lk.lat, lk.lng, activeGeo);
        if (!wp) continue;
        const lp = toScreen(wp.x, wp.z);
        ctx.font = 'bold 9px "PingFang SC", "Microsoft YaHei", monospace';
        const lw = ctx.measureText(cvTxt(lk.name)).width + 8;
        if (!canPlaceGeoLabel(lp.sx, lp.sy, lw, 14)) continue;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#0b3d66';
        ctx.fillText(cvTxt(lk.name), lp.sx + 1, lp.sy + 1);
        ctx.fillStyle = '#e7f5ff';
        ctx.fillText(cvTxt(lk.name), lp.sx, lp.sy);
      }
    }

    // 1. Real-Geography Inter-City Highways (Docked Strictly to Outer-Ring Arterial Portals — NEVER stabbing city centers!),
    //    Suburban HSR Corridors & Ocean Ferry Routes!
    const compiledNet = getCompiledInterCityNetwork(activeGeo);
    if (compiledNet) {
      const hwyScaleW = () => {
        const raw = HIGHWAY_ROAD_WIDTH_3D * invScale;
        if (eqUpp > 6.5) return Math.max(1.4, Math.min(2.8, raw * 0.44));
        if (eqUpp > 1.8) return Math.max(1.8, Math.min(3.4, raw * 0.52));
        return Math.max(detailed ? 2.0 : 1.1, raw * 0.82);
      };
      const wHwy = hwyScaleW();

      // Pass 1A: Highway dark slate casing (identical to city arterial casing `#64748b` so outer-ring junctions weld seamlessly!)
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = wHwy + (detailed ? (eqUpp > 2 ? 0.95 : 1.5) : 0.7);
      for (const leg of compiledNet.highwayLegs) {
        if (leg.points.length < 2) continue;
        const p0 = toScreen(leg.points[0][0], leg.points[0][1]);
        const pLast = toScreen(leg.points[leg.points.length - 1][0], leg.points[leg.points.length - 1][1]);
        if (
          (p0.sx < -80 && pLast.sx < -80) ||
          (p0.sx > ctx.canvas.width + 80 && pLast.sx > ctx.canvas.width + 80) ||
          (p0.sy < -80 && pLast.sy < -80) ||
          (p0.sy > ctx.canvas.height + 80 && pLast.sy > ctx.canvas.height + 80)
        ) {
          continue;
        }
        ctx.beginPath();
        ctx.moveTo(p0.sx, p0.sy);
        for (let i = 1; i < leg.points.length; i++) {
          const sp = toScreen(leg.points[i][0], leg.points[i][1]);
          ctx.lineTo(sp.sx, sp.sy);
        }
        ctx.stroke();
      }

      // Pass 1B: Highway arterial gold-amber fill (`#f6b93b`, exact match with city arterial boulevards!) + Route Shields
      const drawnCorridorShields = new Set<string>();
      for (const leg of compiledNet.highwayLegs) {
        if (leg.points.length < 2) continue;
        const p0 = toScreen(leg.points[0][0], leg.points[0][1]);
        const pLast = toScreen(leg.points[leg.points.length - 1][0], leg.points[leg.points.length - 1][1]);
        if (
          (p0.sx < -80 && pLast.sx < -80) ||
          (p0.sx > ctx.canvas.width + 80 && pLast.sx > ctx.canvas.width + 80) ||
          (p0.sy < -80 && pLast.sy < -80) ||
          (p0.sy > ctx.canvas.height + 80 && pLast.sy > ctx.canvas.height + 80)
        ) {
          continue;
        }
        ctx.strokeStyle = '#f6b93b';
        ctx.lineWidth = wHwy;
        ctx.beginPath();
        ctx.moveTo(p0.sx, p0.sy);
        for (let i = 1; i < leg.points.length; i++) {
          const sp = toScreen(leg.points[i][0], leg.points[i][1]);
          ctx.lineTo(sp.sx, sp.sy);
        }
        ctx.stroke();

        if (detailed && eqUpp > 0.7 && !drawnCorridorShields.has(leg.corridorId)) {
          const midPt = leg.points[Math.floor(leg.points.length * 0.5)];
          const mid = toScreen(midPt[0], midPt[1]);
          if (
            mid.sx > 28 &&
            mid.sx < ctx.canvas.width - 28 &&
            mid.sy > 24 &&
            mid.sy < ctx.canvas.height - 24
          ) {
            const shortCode = leg.label.split(' ')[0] || leg.label;
            const badgeText = eqUpp < 4.5 ? leg.label : shortCode;
            ctx.font = 'bold 8px "PingFang SC", monospace';
            const tw = ctx.measureText(badgeText).width + 8;
            if (canPlaceGeoLabel(mid.sx, mid.sy, tw + 4, 14)) {
              drawnCorridorShields.add(leg.corridorId);
              ctx.fillStyle = '#1b7a38';
              ctx.fillRect(Math.round(mid.sx - tw / 2), Math.round(mid.sy - 6), tw, 12);
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 0.9;
              ctx.strokeRect(Math.round(mid.sx - tw / 2), Math.round(mid.sy - 6), tw, 12);
              ctx.fillStyle = '#ffffff';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(badgeText, mid.sx, mid.sy + 0.5);
            }
          }
        }
      }

      // Pass 1C: Suburban HSR Tracks & Maritime Ferry Routes
      for (const cor of compiledNet.otherCorridors) {
        if (cor.points.length < 2) continue;
        if (cor.kind === 'ferry') {
          ctx.strokeStyle = 'rgba(186, 230, 253, 0.85)';
          ctx.lineWidth = detailed ? 1.6 : 1.0;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          const f0 = toScreen(cor.points[0][0], cor.points[0][1]);
          ctx.moveTo(f0.sx, f0.sy);
          for (let i = 1; i < cor.points.length; i++) {
            const fp = toScreen(cor.points[i][0], cor.points[i][1]);
            ctx.lineTo(fp.sx, fp.sy);
          }
          ctx.stroke();
          ctx.setLineDash([]);
        } else {
          const r0 = toScreen(cor.points[0][0], cor.points[0][1]);
          ctx.strokeStyle = '#1e2430';
          ctx.lineWidth = detailed ? 2.2 : 1.4;
          ctx.beginPath();
          ctx.moveTo(r0.sx, r0.sy);
          for (let i = 1; i < cor.points.length; i++) {
            const rp = toScreen(cor.points[i][0], cor.points[i][1]);
            ctx.lineTo(rp.sx, rp.sy);
          }
          ctx.stroke();

          ctx.strokeStyle = '#f8f9fa';
          ctx.lineWidth = detailed ? 1.1 : 0.7;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(r0.sx, r0.sy);
          for (let i = 1; i < cor.points.length; i++) {
            const rp = toScreen(cor.points[i][0], cor.points[i][1]);
            ctx.lineTo(rp.sx, rp.sy);
          }
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
    }

    // 2. EVERY Visible Real-Earth City's UNIQUE 1:10 Metropolitan Street & Ring-Expressway Masterplan!
    if (unitsPerPx < 24) {
      const projected = getProjectedGeoCities();
      const citiesToRender: { id: string; name: string; x: number; z: number }[] = [];
      const activeId = activeGeo.startCityId ?? 'shanghai';
      citiesToRender.push({ id: activeId, name: activeGeo.startCityName, x: 0, z: 0 });
      for (const gc of projected) {
        if (gc.city.id === activeId && Math.hypot(gc.x, gc.z) < 40) continue;
        citiesToRender.push({ id: gc.city.id, name: gc.city.name, x: gc.x, z: gc.z });
      }

      const viewW = Math.max(ctx.canvas.width, 1200);
      const viewH = Math.max(ctx.canvas.height, 900);
      const urbanR = Math.max(28, 2450 * invScale);
      for (const rc of citiesToRender) {
        const cOrigin = toScreen(rc.x, rc.z);
        if (
          cOrigin.sx + urbanR * 1.2 < 0 ||
          cOrigin.sx - urbanR * 1.2 > viewW ||
          cOrigin.sy + urbanR * 1.2 < 0 ||
          cOrigin.sy - urbanR * 1.2 > viewH
        ) {
          continue;
        }

        const cityAnchor = {
          id: `geo_city_${rc.id}_${Math.round(rc.x)}_${Math.round(rc.z)}`,
          name: rc.name,
          x: rc.x,
          z: rc.z,
          seed: hashCitySeed(rc.id),
          plazaRadius: 1850,
          plateauY: 1.65,
          landmarkCityId: rc.id,
        };
        const layout = generateTownLayout(cityAnchor);
        // NO fake circular urban parchment blob! The real coastline-accurate dry-land urban landmass
        // is already painted cleanly by paintTopographicMap (zero ocean bleed-over!).

        // 2B. Lush Green Urban Parks with blue ponds & pixel tree dots
        for (const pk of layout.parks) {
          const pp = toScreen(pk.x, pk.z);
          const pw = pk.w * invScale;
          const pd = pk.d * invScale;
          ctx.fillStyle = '#67b84e';
          ctx.strokeStyle = '#3f7d2e';
          ctx.lineWidth = detailed ? 1.4 : 0.8;
          ctx.fillRect(pp.sx - pw * 0.5, pp.sy - pd * 0.5, pw, pd);
          ctx.strokeRect(pp.sx - pw * 0.5, pp.sy - pd * 0.5, pw, pd);

          if (pk.hasPond && pw >= 10) {
            ctx.fillStyle = '#2f80ed';
            ctx.beginPath();
            ctx.ellipse(pp.sx, pp.sy, pw * 0.22, pd * 0.2, 0.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#90e0ef';
            ctx.fillRect(pp.sx - pw * 0.08, pp.sy - pd * 0.05, Math.max(2, pw * 0.07), 1.5);
          }
          if (detailed && pw >= 16) {
            ctx.fillStyle = '#2b7a2b';
            for (const [ox, oy] of [[-0.32, -0.3], [0.32, -0.28], [-0.3, 0.3], [0.3, 0.3]]) {
              ctx.beginPath();
              ctx.arc(pp.sx + ox * pw, pp.sy + oy * pd, Math.max(2, pw * 0.07), 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }

        // 2C. Crisp GBA Urban River Name Tags ONLY (water channel & banks are rendered directly by the pixel terrain engine!)
        for (const riv of layout.rivers) {
          if (detailed && unitsPerPx < 2.2 && riv.points.length >= 2 && riv.name) {
            const mIdx = Math.floor(riv.points.length * 0.5);
            const [rx, rz] = riv.points[mIdx];
            const rp = toScreen(rx, rz);
            ctx.font = 'bold 9px "PingFang SC", "Microsoft YaHei", monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#0b3d66';
            ctx.fillText(cvTxt(riv.name), rp.sx + 1, rp.sy + 1);
            ctx.fillStyle = '#e7f5ff';
            ctx.fillText(cvTxt(riv.name), rp.sx, rp.sy);
          }
        }

        // 2D. Two-Pass Organic City Streets (Crisp real-map highway & white urban street hierarchy across the full metropolitan landmass!)
        const landStreets = layout.streets.filter((s) => !s.isBridge);
        const bridgeStreets = layout.streets.filter((s) => s.isBridge);
        const roadScaleW = (stW: number, isArt: boolean) => {
          const raw = stW * invScale;
          if (unitsPerPx > 6.5) {
            return Math.max(isArt ? 1.25 : 0.65, Math.min(isArt ? 2.6 : 1.25, raw * 0.44));
          }
          if (unitsPerPx > 1.8) {
            return Math.max(isArt ? 1.6 : 0.85, Math.min(isArt ? 3.2 : 1.65, raw * 0.52));
          }
          return Math.max(detailed ? 1.8 : 1.0, raw * 0.82);
        };

        const cw = ctx.canvas.width;
        const ch = ctx.canvas.height;
        const inSegView = (a: { sx: number; sy: number }, b: { sx: number; sy: number }) =>
          !(
            (a.sx < -24 && b.sx < -24) ||
            (a.sx > cw + 24 && b.sx > cw + 24) ||
            (a.sy < -24 && b.sy < -24) ||
            (a.sy > ch + 24 && b.sy > ch + 24)
          );

        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const casingPad = detailed ? (unitsPerPx > 2 ? 0.9 : 1.5) : 0.7;
        const casingBuckets = new Map<number, typeof landStreets>();
        const minorFillBuckets = new Map<number, typeof landStreets>();
        const arterialFillBuckets = new Map<number, typeof landStreets>();
        for (let i = 0; i < landStreets.length; i++) {
          const st = landStreets[i];
          const a = toScreen(st.x1, st.z1);
          const b = toScreen(st.x2, st.z2);
          if (!inSegView(a, b)) continue;
          const isArt = st.kind === 'arterial';
          const w = roadScaleW(st.width, isArt);
          const wKey = Math.round(w * 2) / 2;
          const cKey = Math.round((w + casingPad) * 2) / 2;
          const cArr = casingBuckets.get(cKey);
          if (cArr) cArr.push(st);
          else casingBuckets.set(cKey, [st]);
          const fMap = isArt ? arterialFillBuckets : minorFillBuckets;
          const fArr = fMap.get(wKey);
          if (fArr) fArr.push(st);
          else fMap.set(wKey, [st]);
        }

        // Batched street casings (~3 draw calls instead of 400+)
        ctx.strokeStyle = '#64748b';
        for (const [lw, list] of casingBuckets) {
          ctx.lineWidth = lw;
          ctx.beginPath();
          for (let i = 0; i < list.length; i++) {
            const st = list[i];
            const a = toScreen(st.x1, st.z1);
            const b = toScreen(st.x2, st.z2);
            ctx.moveTo(a.sx, a.sy);
            ctx.lineTo(b.sx, b.sy);
          }
          ctx.stroke();
        }
        // Batched white minor streets
        ctx.strokeStyle = '#ffffff';
        for (const [lw, list] of minorFillBuckets) {
          ctx.lineWidth = lw;
          ctx.beginPath();
          for (let i = 0; i < list.length; i++) {
            const st = list[i];
            const a = toScreen(st.x1, st.z1);
            const b = toScreen(st.x2, st.z2);
            ctx.moveTo(a.sx, a.sy);
            ctx.lineTo(b.sx, b.sy);
          }
          ctx.stroke();
        }
        // Batched golden arterial boulevards
        ctx.strokeStyle = '#f6b93b';
        for (const [lw, list] of arterialFillBuckets) {
          ctx.lineWidth = lw;
          ctx.beginPath();
          for (let i = 0; i < list.length; i++) {
            const st = list[i];
            const a = toScreen(st.x1, st.z1);
            const b = toScreen(st.x2, st.z2);
            ctx.moveTo(a.sx, a.sy);
            ctx.lineTo(b.sx, b.sy);
          }
          ctx.stroke();
        }

        ctx.lineCap = 'butt';
        for (const br of bridgeStreets) {
          const a = toScreen(br.x1, br.z1);
          const b = toScreen(br.x2, br.z2);
          const w = Math.max(detailed ? 3.2 : 1.8, br.width * invScale);
          ctx.strokeStyle = br.bridgeStyle === 'waibaidu' ? '#c92a2a' : '#3b4252';
          ctx.lineWidth = w + (detailed ? 3.2 : 1.6);
          ctx.beginPath();
          ctx.moveTo(a.sx, a.sy);
          ctx.lineTo(b.sx, b.sy);
          ctx.stroke();

          ctx.strokeStyle = '#d8dee9';
          ctx.lineWidth = w;
          ctx.beginPath();
          ctx.moveTo(a.sx, a.sy);
          ctx.lineTo(b.sx, b.sy);
          ctx.stroke();
        }

        // 2E. Colored Urban Metro Lines + White Station Dots
        ctx.lineCap = 'round';
        for (const ml of layout.metroLines) {
          const pts = ml.points.map(([mx, mz]) => toScreen(mx, mz));
          ctx.strokeStyle = ml.color;
          ctx.lineWidth = detailed ? 2.0 : 1.1;
          ctx.beginPath();
          ctx.moveTo(pts[0].sx, pts[0].sy);
          for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].sx, pts[i].sy);
          ctx.stroke();

          if (detailed) {
            for (const st of ml.stations) {
              const sp = toScreen(st.x, st.z);
              ctx.fillStyle = '#ffffff';
              ctx.strokeStyle = ml.color;
              ctx.lineWidth = 1.6;
              ctx.beginPath();
              ctx.arc(sp.sx, sp.sy, 3.2, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
              if (unitsPerPx < 1.35 && st.name) {
                ctx.font = 'bold 8px "PingFang SC", "Microsoft YaHei", monospace';
                ctx.textAlign = 'left';
                ctx.textBaseline = 'middle';
                ctx.fillStyle = 'rgba(255, 252, 240, 0.86)';
                const tw = ctx.measureText(cvTxt(st.name)).width + 4;
                ctx.fillRect(sp.sx + 5, sp.sy - 5, tw, 10);
                ctx.fillStyle = '#1b202c';
                ctx.fillText(cvTxt(st.name), sp.sx + 7, sp.sy + 0.5);
              }
            }
          }
        }

        // 2F. Dense Urban Buildings, Skyscrapers & Landmarks (Exact Rect / Cylinder / Flatiron-Triangle Footprints!)
        for (const lot of layout.lots) {
          const lp = toScreen(lot.x, lot.z);
          if (lp.sx < -36 || lp.sx > cw + 36 || lp.sy < -36 || lp.sy > ch + 36) continue;
          const bw = Math.max(2.0, lot.width * invScale);
          const bd = Math.max(2.0, lot.depth * invScale);
          const lShape = lot.shape ?? 'rect';
          const traceLotPath = (ox: number, oy: number) => {
            ctx.beginPath();
            if (lShape === 'cylinder') {
              ctx.arc(ox, oy, Math.min(bw, bd) * 0.5, 0, Math.PI * 2);
            } else if (lShape === 'triangle') {
              const tipW = bw * 0.13;
              ctx.moveTo(ox - bw / 2, oy + bd / 2);
              ctx.lineTo(ox + bw / 2, oy + bd / 2);
              ctx.lineTo(ox + tipW, oy - bd / 2);
              ctx.lineTo(ox - tipW, oy - bd / 2);
              ctx.closePath();
            } else {
              ctx.rect(ox - bw / 2, oy - bd / 2, bw, bd);
            }
          };
          ctx.save();
          ctx.translate(lp.sx, lp.sy);
          ctx.rotate(-lot.rotY);
          if (detailed && bw >= 4.5) {
            ctx.fillStyle = 'rgba(38, 28, 20, 0.3)';
            traceLotPath(2, 2);
            ctx.fill();
          }
          ctx.fillStyle =
            lot.kind === 'pokemon_center'
              ? '#fa5252'
              : lot.kind === 'poke_mart'
                ? '#228be6'
                : lot.kind === 'hotel'
                  ? '#e67700'
                  : lot.kind === 'restaurant'
                    ? '#fd7e14'
                    : lot.kind === 'landmark'
                      ? '#e64980'
                      : lot.kind === 'skyscraper'
                        ? '#5aa9e6'
                        : '#b86b52';
          ctx.strokeStyle = '#3b2d22';
          ctx.lineWidth = detailed ? 1.0 : 0.5;
          traceLotPath(0, 0);
          ctx.fill();
          ctx.stroke();
          if (detailed && bw >= 7 && lShape === 'rect') {
            ctx.fillStyle = lot.kind === 'skyscraper' ? 'rgba(220,245,255,0.4)' : 'rgba(255,235,210,0.28)';
            ctx.fillRect(-bw / 2 + 1.2, -bd / 2 + 1.2, bw - 2.4, Math.max(1.8, bd * 0.34));
          }
          ctx.restore();

          if (detailed && bw >= 10 && lot.kind !== 'house' && lot.kind !== 'skyscraper') {
            const sym =
              lot.kind === 'pokemon_center'
                ? '🏥'
                : lot.kind === 'poke_mart'
                  ? '🏪'
                  : lot.kind === 'hotel'
                    ? '🏨'
                    : lot.kind === 'restaurant'
                      ? '🍜'
                      : '🗼';
            ctx.font = `${Math.min(13, Math.max(9, Math.round(bw * 0.5)))}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(sym, lp.sx, lp.sy);
          }
        }

        // 2G. Physical Intra-City Bus Stop Badges (`🚏`) on 2D Street Map!
        if (detailed && unitsPerPx < 2.6) {
          for (const bs of layout.busStops) {
            const bp = toScreen(bs.shelterX, bs.shelterZ);
            if (bp.sx < -20 || bp.sx > cw + 20 || bp.sy < -20 || bp.sy > ch + 20) continue;
            ctx.fillStyle = '#1971c2';
            ctx.strokeStyle = '#ffd43b';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(bp.sx, bp.sy, 4.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            if (unitsPerPx < 1.15) {
              ctx.font = 'bold 8px "PingFang SC", "Microsoft YaHei", monospace';
              ctx.textAlign = 'left';
              ctx.textBaseline = 'middle';
              ctx.fillStyle = '#fff9db';
              const shortBs = cvTxt(bs.name.replace(/公交站$/, '站'));
              const tw = ctx.measureText(shortBs).width + 4;
              ctx.fillStyle = 'rgba(20, 28, 46, 0.85)';
              ctx.fillRect(bp.sx + 6, bp.sy - 5, tw, 10);
              ctx.fillStyle = '#ffd43b';
              ctx.fillText(shortBs, bp.sx + 8, bp.sy + 0.5);
            }
          }
        }
      }
    }

    ctx.restore();
    return;
  }

  // Pure random wilderness roguelike maps have ZERO real-world cities, highways or railways.
  // Carved hydrological rivers are already rendered 1:1 in crisp pixel-art by paintTopographicMap!
  if (isRogueWildernessMode3D() || getActiveRogueWorldMap3D() !== null) {
    ctx.restore();
    return;
  }

  const layouts = WORLD_TOWNS_3D.map((t) => ({ town: t, layout: generateTownLayout(t) }));
  ctx.lineCap = 'butt';

  // ==================== PASS 1: UNIFIED DARK ROAD & PLAZA CASINGS (Zero internal intersection lines!) ====================
  ctx.fillStyle = '#475569';
  ctx.strokeStyle = '#475569';

  // 1A. Inter-City Expressways casing
  const hwyW = Math.max(detailed ? 4.5 : 2.6, 22.0 * invScale);
  for (const [ax, az, bx, bz] of WORLD_ROAD_SEGMENTS_3D) {
    const a = toScreen(ax, az);
    const b = toScreen(bx, bz);
    traceTaperedRoadPoly(ctx, a, b, hwyW + casingExtra, hwyW + casingExtra);
    ctx.fill();
  }

  // 1B. City Streets (exact tapered trapezoids!), Junction Pads & Grand Central Plazas casing
  for (const { town, layout } of layouts) {
    for (const st of layout.streets) {
      const a = toScreen(st.x1, st.z1);
      const b = toScreen(st.x2, st.z2);
      const ws = Math.max(detailed ? 2.4 : 1.4, (st.widthStart ?? st.width) * invScale);
      const we = Math.max(detailed ? 2.4 : 1.4, (st.widthEnd ?? st.width) * invScale);
      traceTaperedRoadPoly(ctx, a, b, ws + casingExtra, we + casingExtra);
      ctx.fill();
    }
    for (const jn of layout.junctions) {
      const jp = toScreen(jn.x, jn.z);
      const jw = Math.max(detailed ? 3.5 : 2.0, jn.width * invScale) + casingExtra;
      if (jn.width >= 40) {
        ctx.save();
        ctx.translate(jp.sx, jp.sy);
        ctx.rotate(-jn.rotY);
        ctx.fillRect(-jw * 0.5, -jw * 0.5, jw, jw);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(jp.sx, jp.sy, jw * 0.54, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Grand Central Circular Plaza casing (r = 32.5m)
    const c = toScreen(town.x, town.z);
    const pR = Math.max(detailed ? 6 : 3.5, 32.5 * invScale) + casingExtra * 0.6;
    ctx.beginPath();
    ctx.arc(c.sx, c.sy, pR, 0, Math.PI * 2);
    ctx.fill();
  }

  // ==================== PASS 2: MERGED ROAD FILLS, TAPERS, GREEN MEDIANS & PLAZAS ====================
  // 2A. Inter-City Expressways (Golden-amber Google Maps highway style + crisp center lane dashes!)
  for (const [ax, az, bx, bz] of WORLD_ROAD_SEGMENTS_3D) {
    const a = toScreen(ax, az);
    const b = toScreen(bx, bz);
    ctx.fillStyle = '#ffcb57';
    traceTaperedRoadPoly(ctx, a, b, hwyW, hwyW);
    ctx.fill();

    if (detailed && hwyW >= 5) {
      ctx.strokeStyle = '#fff9db';
      ctx.lineWidth = Math.max(1, hwyW * 0.08);
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // 2B. City Street Network (All fills merge seamlessly with ZERO black end-cap seams!)
  for (const { town, layout } of layouts) {
    // Draw Alleys -> Collector Streets -> 8-Lane Boulevards -> Junction Pads -> Central Plaza in clean hierarchy order
    const orderedStreets = [
      ...layout.streets.filter((s) => s.kind === 'alley'),
      ...layout.streets.filter((s) => s.kind === 'street'),
      ...layout.streets.filter((s) => s.kind === 'arterial'),
    ];
    for (const st of orderedStreets) {
      const a = toScreen(st.x1, st.z1);
      const b = toScreen(st.x2, st.z2);
      const ws = Math.max(detailed ? 2.4 : 1.4, (st.widthStart ?? st.width) * invScale);
      const we = Math.max(detailed ? 2.4 : 1.4, (st.widthEnd ?? st.width) * invScale);

      // Wide sidewalk shoulder tint on boulevards & collectors when zoomed in
      if (detailed && st.kind !== 'alley' && ws >= 8) {
        ctx.fillStyle = '#e8e2d5';
        traceTaperedRoadPoly(ctx, a, b, ws, we);
        ctx.fill();
        ctx.fillStyle = st.kind === 'arterial' ? '#ffd97d' : '#f8f5ec';
        traceTaperedRoadPoly(ctx, a, b, ws * 0.78, we * 0.78);
        ctx.fill();
      } else {
        ctx.fillStyle =
          st.kind === 'arterial' ? '#ffd97d' : st.kind === 'street' ? '#f8f5ec' : '#e5dfd2';
        traceTaperedRoadPoly(ctx, a, b, ws, we);
        ctx.fill();
      }

      // Lush Green Central Median Strip down 8-Lane Boulevards!
      if (st.kind === 'arterial' && ws >= 9) {
        ctx.fillStyle = '#40c057';
        traceTaperedRoadPoly(ctx, a, b, Math.max(1.6, ws * 0.12), Math.max(1.6, we * 0.12));
        ctx.fill();
      }
    }

    // Seamless Junction Fill Pads (smooth circular fillets on ring/fork nodes + merged square hubs on 8-lane crossroads!)
    for (const jn of layout.junctions) {
      const jp = toScreen(jn.x, jn.z);
      const jw = Math.max(detailed ? 3.5 : 2.0, jn.width * invScale);
      if (jn.width >= 40) {
        ctx.save();
        ctx.translate(jp.sx, jp.sy);
        ctx.rotate(-jn.rotY);
        ctx.fillStyle = '#ffd97d';
        ctx.fillRect(-jw * 0.5, -jw * 0.5, jw, jw);
        ctx.restore();
      } else {
        ctx.fillStyle = '#f8f5ec';
        ctx.beginPath();
        ctx.arc(jp.sx, jp.sy, jw * 0.54, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Grand Central Circular Plaza (Stone terrace + green park ring + shimmering blue fountain dot!)
    const c = toScreen(town.x, town.z);
    const pR = Math.max(detailed ? 6 : 3.5, 32.5 * invScale);
    ctx.fillStyle = '#efeae0';
    ctx.beginPath();
    ctx.arc(c.sx, c.sy, pR, 0, Math.PI * 2);
    ctx.fill();

    if (pR >= 7) {
      ctx.strokeStyle = '#d4cbb8';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(c.sx, c.sy, pR * 0.78, 0, Math.PI * 2);
      ctx.stroke();

      // Central marble fountain turquoise water icon!
      ctx.fillStyle = '#3bc9db';
      ctx.beginPath();
      ctx.arc(c.sx, c.sy, Math.max(2.2, pR * 0.22), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  // ==================== PASS 3: INTER-CITY & URBAN HIGH-SPEED RAIL / METRO NETWORK ====================
  const drawRailLine = (x1: number, z1: number, x2: number, z2: number, wBase: number) => {
    const a = toScreen(x1, z1);
    const b = toScreen(x2, z2);
    ctx.strokeStyle = '#2b303a';
    ctx.lineWidth = Math.max(2.2, wBase * invScale);
    ctx.beginPath();
    ctx.moveTo(a.sx, a.sy);
    ctx.lineTo(b.sx, b.sy);
    ctx.stroke();

    ctx.strokeStyle = '#f8f9fa';
    ctx.lineWidth = Math.max(1.1, wBase * 0.48 * invScale);
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(a.sx, a.sy);
    ctx.lineTo(b.sx, b.sy);
    ctx.stroke();
    ctx.setLineDash([]);
  };

  for (const [ax, az, bx, bz] of WORLD_RAIL_SEGMENTS_3D) {
    drawRailLine(ax, az, bx, bz, 5.2);
  }
  for (const { layout } of layouts) {
    for (const rl of layout.rail) {
      drawRailLine(rl.x1, rl.z1, rl.x2, rl.z2, 4.6);
    }
  }

  // ==================== PASS 4: 2.5D SHADED BUILDING FOOTPRINTS & FACILITY ICONS ====================
  for (const { town, layout } of layouts) {
    for (const lot of layout.lots) {
      const lp = toScreen(lot.x, lot.z);
      const bw = Math.max(2.0, lot.width * invScale);
      const bd = Math.max(2.0, lot.depth * invScale);
      const lShape = lot.shape ?? 'rect';
      const traceLotPath = (ox: number, oy: number) => {
        ctx.beginPath();
        if (lShape === 'cylinder') {
          ctx.arc(ox, oy, Math.min(bw, bd) * 0.5, 0, Math.PI * 2);
        } else if (lShape === 'triangle') {
          const tipW = bw * 0.13;
          ctx.moveTo(ox - bw / 2, oy + bd / 2);
          ctx.lineTo(ox + bw / 2, oy + bd / 2);
          ctx.lineTo(ox + tipW, oy - bd / 2);
          ctx.lineTo(ox - tipW, oy - bd / 2);
          ctx.closePath();
        } else {
          ctx.rect(ox - bw / 2, oy - bd / 2, bw, bd);
        }
      };
      ctx.save();
      ctx.translate(lp.sx, lp.sy);
      ctx.rotate(-lot.rotY);

      if (detailed && bw >= 5) {
        ctx.fillStyle = 'rgba(22, 26, 36, 0.28)';
        traceLotPath(2.2, 2.2);
        ctx.fill();
      }

      ctx.fillStyle =
        lot.kind === 'pokemon_center'
          ? '#ff6b6b'
          : lot.kind === 'poke_mart'
            ? '#339af0'
            : lot.kind === 'hotel'
              ? '#f59f00'
              : lot.kind === 'restaurant'
                ? '#ff922b'
                : lot.kind === 'landmark'
                  ? '#be4bdb'
                  : lot.kind === 'skyscraper'
                    ? '#5aa9e6'
                    : '#d8c5b0';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = detailed ? 1.0 : 0.6;
      traceLotPath(0, 0);
      ctx.fill();
      ctx.stroke();

      if (detailed && bw >= 9 && lShape === 'rect') {
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(-bw / 2 + 1.5, -bd / 2 + 1.5, bw - 3, Math.max(2, bd * 0.35));
      }
      ctx.restore();

      // Tiny crisp facility badge on flagship buildings when zoomed in!
      if (detailed && bw >= 11 && lot.kind !== 'house') {
        const sym =
          lot.kind === 'pokemon_center'
            ? '🏥'
            : lot.kind === 'poke_mart'
              ? '🏪'
              : lot.kind === 'hotel'
                ? '🏨'
                : lot.kind === 'restaurant'
                  ? '🍜'
                  : '🗼';
        ctx.font = `${Math.min(13, Math.max(9, Math.round(bw * 0.45)))}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(sym, lp.sx, lp.sy);
      }
    }

    // High-Speed Rail Station Badge
    if (detailed) {
      const stP = toScreen(layout.stationX, layout.stationZ);
      ctx.fillStyle = '#1864ab';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(stP.sx, stP.sy, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Crisp City Name Banner right above Central Plaza!
      const c = toScreen(town.x, town.z);
      ctx.font = 'bold 11px monospace';
      const label = `🏙️ ${cvTxt(town.name)}`;
      const tw = ctx.measureText(label).width + 12;
      const lx = Math.round(c.sx - tw / 2);
      const ly = Math.round(c.sy - 28);
      ctx.fillStyle = 'rgba(18, 22, 34, 0.92)';
      ctx.fillRect(lx, ly, tw, 17);
      ctx.strokeStyle = '#ffd43b';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(lx, ly, tw, 17);
      ctx.fillStyle = '#fff9db';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, c.sx, ly + 8.8);
    }
  }

  // ==================== PASS 5: EXPRESSWAY ROUTE SHIELDS (G2 京沪 / G15 沪广 / 沪东 / 沪西) ====================
  if (detailed) {
    const shields: { x: number; z: number; code: string }[] = [
      { x: 0, z: -485, code: 'G2 京沪高速' },
      { x: 0, z: 145, code: 'G15 沪广高速' },
      { x: 310, z: -210, code: 'G40 沪东跨海' },
      { x: -310, z: -210, code: 'G50 沪京西线' },
    ];
    ctx.font = 'bold 9px monospace';
    for (const sh of shields) {
      const sp = toScreen(sh.x, sh.z);
      const tw = ctx.measureText(cvTxt(sh.code)).width + 8;
      ctx.fillStyle = '#2b8a3e';
      ctx.fillRect(Math.round(sp.sx - tw / 2), Math.round(sp.sy - 7), tw, 14);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.strokeRect(Math.round(sp.sx - tw / 2), Math.round(sp.sy - 7), tw, 14);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cvTxt(sh.code), sp.sx, sp.sy + 0.5);
    }
  }

  ctx.restore();
}

/** Cached hex color -> packed little-endian ABGR Uint32 for zero-allocation ImageData rasterization */
const HEX_ABGR32_CACHE = new Map<string, number>();
function hexToAbgr32(hex: string): number {
  let cached = HEX_ABGR32_CACHE.get(hex);
  if (cached !== undefined) return cached;
  const h = hex.charCodeAt(0) === 35 ? hex.slice(1) : hex;
  const r = Number.parseInt(h.slice(0, 2), 16) & 255;
  const g = Number.parseInt(h.slice(2, 4), 16) & 255;
  const b = Number.parseInt(h.slice(4, 6), 16) & 255;
  cached = (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;
  HEX_ABGR32_CACHE.set(hex, cached);
  return cached;
}

/** Reusable tiny offscreen canvas for fast ImageData -> GPU crisp nearest-neighbor blit */
let sharedTopoRasterCanvas: HTMLCanvasElement | null = null;
let sharedTopoRasterCtx: CanvasRenderingContext2D | null = null;
let sharedTopoImageData: ImageData | null = null;

function getTopoRasterSurface(cols: number, rows: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  imgData: ImageData;
  pixels32: Uint32Array;
} | null {
  if (typeof document === 'undefined') return null;
  if (!sharedTopoRasterCanvas) {
    sharedTopoRasterCanvas = document.createElement('canvas');
    sharedTopoRasterCtx = sharedTopoRasterCanvas.getContext('2d');
  }
  if (!sharedTopoRasterCtx) return null;
  if (sharedTopoRasterCanvas.width !== cols || sharedTopoRasterCanvas.height !== rows) {
    sharedTopoRasterCanvas.width = cols;
    sharedTopoRasterCanvas.height = rows;
    sharedTopoImageData = sharedTopoRasterCtx.createImageData(cols, rows);
  } else if (!sharedTopoImageData) {
    sharedTopoImageData = sharedTopoRasterCtx.createImageData(cols, rows);
  }
  return {
    canvas: sharedTopoRasterCanvas,
    ctx: sharedTopoRasterCtx,
    imgData: sharedTopoImageData,
    pixels32: new Uint32Array(sharedTopoImageData.data.buffer),
  };
}

/** Reusable scratch buffers for zero-GC topographic rasterization */
let topoElevScratch = new Float32Array(0);
let topoValidScratch = new Uint8Array(0);
let topoLatScratch = new Float32Array(0);
let topoLngScratch = new Float32Array(0);

function ensureTopoScratch(len: number) {
  if (topoElevScratch.length < len) {
    topoElevScratch = new Float32Array(len);
    topoValidScratch = new Uint8Array(len);
    topoLatScratch = new Float32Array(len);
    topoLngScratch = new Float32Array(len);
  }
}

/** Sample a crisp 1:1 isotropic pixel-shaded topographic heightmap tile (ImageData Uint32 + viewport-culled hydrography!) */
function paintTopographicMap(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  centerX: number,
  centerZ: number,
  worldSpanMinAxis: number,
  biome: BiomeId,
  stepPx: number,
) {
  const pal = BIOME_PALETTES[biome];
  ctx.fillStyle = '#1864ab';
  ctx.fillRect(0, 0, w, h);

  const minDim = Math.max(1, Math.min(w, h));
  const unitsPerPx = worldSpanMinAxis / minDim;
  const sampleStep = Math.max(1.2, unitsPerPx * stepPx * 0.9);
  const halfW = w / 2;
  const halfH = h / 2;
  const activeGeo = getActiveGeoTerrainOrigin();
  const eqUppDem = activeGeo ? unitsPerPx / (GEO_UNITS_PER_KM / 20) : unitsPerPx;

  // Use Z11 ('detail') across the entire metropolitan zoom (`eqUppDem <= 14.5`) so narrow bays & harbours
  // (Shenzhen Bay, Victoria Harbour, Tolo Harbour) stay 100% crisp and complete!
  const demRes: GeoDemResolution =
    eqUppDem > 95 ? 'global' : eqUppDem > 26 ? 'world' : eqUppDem > 14.5 ? 'macro' : 'detail';

  const cols = Math.max(1, Math.ceil(w / stepPx));
  const rows = Math.max(1, Math.ceil(h / stepPx));
  const surface = getTopoRasterSurface(cols, rows);

  // Pre-sample a padded denoised elevation grid ONCE per frame in geo mode + viewport-cull rivers/lakes/urban cores!
  if (activeGeo) {
    const padCols = cols + 2;
    const padRows = rows + 2;
    ensureTopoScratch(padCols * padRows);
    const elevGrid = topoElevScratch;
    const validGrid = topoValidScratch;
    const latGrid = topoLatScratch;
    const lngGrid = topoLngScratch;

    const kmPerDegLng = Math.max(12, 111.32 * Math.cos((activeGeo.originLat * Math.PI) / 180));
    const invLatScale = 1 / (activeGeo.unitsPerKm * 111.32);
    const invLngScale = 1 / (activeGeo.unitsPerKm * kmPerDegLng);
    const originLat = activeGeo.originLat;
    const originLng = activeGeo.originLng;
    const stepWorld = stepPx * unitsPerPx;
    const startWx = centerX + (-stepPx - halfW) * unitsPerPx;

    let vMinLat = 90;
    let vMaxLat = -90;
    let vMinLng = 180;
    let vMaxLng = -180;

    for (let gy = 0; gy < padRows; gy++) {
      const py = (gy - 1) * stepPx;
      const wz = centerZ + (py - halfH) * unitsPerPx;
      const gLat = originLat - wz * invLatScale;
      const latValid = gLat <= 85.05 && gLat >= -85.05;
      const rowOff = gy * padCols;
      if (!latValid) {
        for (let gx = 0; gx < padCols; gx++) {
          const idx = rowOff + gx;
          validGrid[idx] = 0;
          elevGrid[idx] = -10;
        }
        continue;
      }
      if (gLat < vMinLat) vMinLat = gLat;
      if (gLat > vMaxLat) vMaxLat = gLat;
      for (let gx = 0; gx < padCols; gx++) {
        const wx = startWx + gx * stepWorld;
        const gLng = originLng + wx * invLngScale;
        const idx = rowOff + gx;
        validGrid[idx] = 1;
        latGrid[idx] = gLat;
        lngGrid[idx] = gLng;
        if (gLng < vMinLng) vMinLng = gLng;
        if (gLng > vMaxLng) vMaxLng = gLng;
        elevGrid[idx] = sampleFilteredGeoElevationMeters(gLat, gLng, demRes);
      }
    }

    const cellKm = (unitsPerPx * stepPx) / GEO_UNITS_PER_KM;
    const extraRiverDeg = Math.min(1.45, (cellKm * 2.2) / 111.32);
    const oceanA = hexToAbgr32('#0f3d6e');
    const oceanB = hexToAbgr32('#13467d');

    beginGeoMapViewportCull(vMinLat, vMaxLat, vMinLng, vMaxLng, extraRiverDeg);
    try {
      const pixels32 = surface?.pixels32 ?? null;
      for (let cy = 0; cy < rows; cy++) {
        const py = cy * stepPx;
        const wz = centerZ + (py - halfH) * unitsPerPx;
        const gy = cy + 1;
        const rowOff = gy * padCols;
        const outRow = cy * cols;
        for (let cx = 0; cx < cols; cx++) {
          const px = cx * stepPx;
          const wx = centerX + (px - halfW) * unitsPerPx;
          const gx = cx + 1;
          const idx = rowOff + gx;
          const dither = ((cx + cy) & 1) === 0;

          if (!validGrid[idx]) {
            if (pixels32) {
              pixels32[outRow + cx] = dither ? oceanA : oceanB;
            } else {
              ctx.fillStyle = dither ? '#0f3d6e' : '#13467d';
              ctx.fillRect(px, py, stepPx, stepPx);
            }
            continue;
          }

          const m = elevGrid[idx];
          const mE = validGrid[idx + 1] ? elevGrid[idx + 1] : m;
          const mW = validGrid[idx - 1] ? elevGrid[idx - 1] : m;
          const mS = validGrid[idx + padCols] ? elevGrid[idx + padCols] : m;
          const mN = validGrid[idx - padCols] ? elevGrid[idx - padCols] : m;
          const hillShadeM = (m - mE) * 0.7 + (m - mS) * 0.7;
          const nearOcean =
            m <= 0.6
              ? mE > 0.6 || mS > 0.6 || mW > 0.6 || mN > 0.6
              : mE <= 0.6 || mS <= 0.6 || mW <= 0.6 || mN <= 0.6;
          const gLat = latGrid[idx];
          const gLng = lngGrid[idx];
          const hydroColor = sampleRealHydrographyPixelColor(
            gLat,
            gLng,
            wx,
            wz,
            unitsPerPx,
            stepPx,
            m,
            hillShadeM,
            dither,
          );
          const colHex =
            hydroColor ?? classifyRealEarthPixelColor(gLat, gLng, m, hillShadeM, nearOcean, dither);
          if (pixels32) {
            pixels32[outRow + cx] = hexToAbgr32(colHex);
          } else {
            ctx.fillStyle = colHex;
            ctx.fillRect(px, py, stepPx, stepPx);
          }
        }
      }
    } finally {
      endGeoMapViewportCull();
    }

    if (surface) {
      surface.ctx.putImageData(surface.imgData, 0, 0);
      const prevSmooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(surface.canvas, 0, 0, cols * stepPx, rows * stepPx);
      ctx.imageSmoothingEnabled = prevSmooth;
    }
    return;
  }

  const rogueWorld = getActiveRogueWorldMap3D();
  const pixels32 = surface?.pixels32 ?? null;
  if (rogueWorld) {
    const classifyRogueMapColor = (
      pb: RoguePhysicalBiomeId,
      elev: number,
      hillShade: number,
      dither: boolean,
    ): string => {
      const lit = hillShade > 0.32;
      const shaded = hillShade < -0.32;
      switch (pb) {
        case 'deep_ocean':
          if (elev < -8.5) return dither ? '#0b325c' : '#0d3866';
          return dither ? '#104278' : '#134c8a';
        case 'shallow_ocean':
          if (elev > -0.75) return dither ? '#4dabf7' : '#66b9fa';
          return dither ? '#1f74b8' : '#2684cc';
        case 'river':
          return dither ? '#2f95e0' : '#4dabf7';
        case 'inland_lake':
          return dither ? '#1c7ed6' : '#339af0';
        case 'beach':
          return dither ? '#ecdba7' : '#e2cc8c';
        case 'polar_ice':
          return shaded ? '#bdd8eb' : dither ? '#eef7fc' : '#e2f1fa';
        case 'alpine_snow':
          return shaded ? '#b2d1e8' : lit ? '#ffffff' : dither ? '#eff8ff' : '#dfeffa';
        case 'tundra':
          return shaded ? '#728c80' : lit ? '#a3bab0' : dither ? '#8da69a' : '#809b8e';
        case 'alpine_rock':
          return shaded ? '#59616d' : lit ? '#9da5b0' : dither ? '#7d8591' : '#707885';
        case 'taiga':
          return shaded ? '#1e4a38' : lit ? '#3a7a5c' : dither ? '#2d634a' : '#265740';
        case 'temperate_forest':
          return shaded ? '#2d7a42' : lit ? '#52b868' : dither ? '#3ea155' : '#36914c';
        case 'temperate_grassland':
          return shaded ? '#6ba132' : lit ? '#9cd654' : dither ? '#82bf3e' : '#77b336';
        case 'tropical_rainforest':
          return shaded ? '#14592e' : lit ? '#2b8f4d' : dither ? '#1d733b' : '#186634';
        case 'savanna':
          return shaded ? '#9e8d3b' : lit ? '#d6c465' : dither ? '#c2b051' : '#b5a346';
        case 'desert':
          return shaded ? '#c28c40' : lit ? '#f2cf88' : dither ? '#e6bc70' : '#dbb060';
        case 'cold_desert':
          return shaded ? '#99865e' : lit ? '#d6c49a' : dither ? '#c4b084' : '#b8a478';
        case 'volcanic_caldera':
          return elev > 14 && dither ? '#e8590c' : shaded ? '#2d2229' : '#4a3843';
      }
    };

    // When zoomed way out to planetary scale (> 26 u/px), use cached tiles + O(1) analytical macro terrain so infinite panning stays 60 FPS!
    const allowBuildTile = unitsPerPx <= 26;
    for (let cy = 0; cy < rows; cy++) {
      const py = cy * stepPx;
      const wz = centerZ + (py - halfH) * unitsPerPx;
      const outRow = cy * cols;
      for (let cx = 0; cx < cols; cx++) {
        const px = cx * stepPx;
        const wx = centerX + (px - halfW) * unitsPerPx;
        const dither = ((cx + cy) & 1) === 0;
        const sample = sampleRogueGeography3D(rogueWorld, wx, wz, allowBuildTile);
        const ex = sampleRogueHeight3D(rogueWorld, wx + sampleStep, wz, allowBuildTile);
        const ez = sampleRogueHeight3D(rogueWorld, wx, wz + sampleStep, allowBuildTile);
        const hillShade = ((sample.elev - ex) + (sample.elev - ez)) / Math.max(1.5, sampleStep * 0.22);
        const col = classifyRogueMapColor(sample.physicalBiome, sample.elev, hillShade, dither);
        if (pixels32) {
          pixels32[outRow + cx] = hexToAbgr32(col);
        } else {
          ctx.fillStyle = col;
          ctx.fillRect(px, py, stepPx, stepPx);
        }
      }
    }
    if (surface) {
      surface.ctx.putImageData(surface.imgData, 0, 0);
      const prevSmooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(surface.canvas, 0, 0, cols * stepPx, rows * stepPx);
      ctx.imageSmoothingEnabled = prevSmooth;
    }
    return;
  }

  for (let cy = 0; cy < rows; cy++) {
    const py = cy * stepPx;
    const wz = centerZ + (py - halfH) * unitsPerPx;
    const outRow = cy * cols;
    for (let cx = 0; cx < cols; cx++) {
      const px = cx * stepPx;
      const wx = centerX + (px - halfW) * unitsPerPx;
      const dither = ((cx + cy) & 1) === 0;

      const elev = getTerrainHeight3D(wx, wz);
      const ex = getTerrainHeight3D(wx + sampleStep, wz);
      const ez = getTerrainHeight3D(wx, wz + sampleStep);
      const hillShade = (elev - ex) * 0.8 + (elev - ez) * 0.8;
      let col: string;
      if (elev < WATER_LEVEL_3D) {
        col = elev < WATER_LEVEL_3D - 0.8 ? '#1971c2' : '#339af0';
      } else if (elev > 4.2) {
        col = hillShade > 0.1 ? '#70c457' : pal.groundColors[0];
      } else {
        col = dither ? pal.groundColors[1] : pal.groundColors[3];
      }
      if (pixels32) {
        pixels32[outRow + cx] = hexToAbgr32(col);
      } else {
        ctx.fillStyle = col;
        ctx.fillRect(px, py, stepPx, stepPx);
      }
    }
  }
  if (surface) {
    surface.ctx.putImageData(surface.imgData, 0, 0);
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(surface.canvas, 0, 0, cols * stepPx, rows * stepPx);
    ctx.imageSmoothingEnabled = prevSmooth;
  }
}

/* =========================================================================
   1. SLEEK TOP-RIGHT CORNER MINIMAP BUTTON (Opens Handheld Town Map on Click/Tab)
   ========================================================================= */
// Module-level offscreen cache survives HUD unmount/remount (e.g. closing Handheld Console / Global Map)
// so re-showing the minimap blits in <0.1ms via GPU drawImage instead of re-rasterizing terrain & OSM buildings!
let sharedMiniMapBgCache: {
  canvas: HTMLCanvasElement;
  cx: number;
  cz: number;
  span: number;
  biome: BiomeId;
  dataVer: string;
} | null = null;

function paintMiniPlayer(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(Math.sin(angle), -Math.cos(angle)));
  ctx.fillStyle = '#161420';
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(6, 6);
  ctx.lineTo(0, 3);
  ctx.lineTo(-6, 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffe066';
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(4, 4);
  ctx.lineTo(0, 2);
  ctx.lineTo(-4, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export const WorldMapHud: React.FC<WorldMapHudProps> = React.memo(({
  biome,
  localMap,
  snapshot,
  onToggleExpand,
  lang = 'zh',
}) => {
  canvasLang = lang;
  const miniCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rogueVer = getRogueWildernessSeedVersion3D();
  const hasLocalMap = Boolean(localMap);
  const pois = useMemo(() => hasLocalMap ? [] : generateRegionalPois(), [rogueVer, hasLocalMap]);
  const [demTick, setDemTick] = useState(0);

  useEffect(() => {
    return subscribeGeoDemLoaded(() => setDemTick((t) => t + 1));
  }, []);

  useEffect(() => {
    const canvas = miniCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const W = canvas.width;
    const H = canvas.height;
    if (localMap) {
      const bounds = localMap.currentBounds ?? localMap.bounds;
      const { minX, maxX, minZ, maxZ } = bounds;
      const upp = localMap.followPlayer ? 84 / W : Math.max((maxX - minX) / W, (maxZ - minZ) / H) * 1.12;
      const cx = localMap.followPlayer ? snapshot.px : (minX + maxX) / 2;
      const cz = localMap.followPlayer ? snapshot.pz : (minZ + maxZ) / 2;
      paintFloorMap(ctx, localMap, cx, cz, upp, false, localMap.currentImage, bounds);
      paintMiniPlayer(ctx, W / 2 + (snapshot.px - cx) / upp, H / 2 + (snapshot.pz - cz) / upp, snapshot.facingAngle);
      return;
    }
    const geoOrigin = getActiveGeoTerrainOrigin();
    const span = geoOrigin ? 260 : isRogueWildernessMode3D() ? 240 : 84;

    const toScreen = (wx: number, wz: number) => ({
      sx: ((wx - snapshot.px) / span + 0.5) * W,
      sy: ((wz - snapshot.pz) / span + 0.5) * H,
    });

    // Offscreen 2.2x Static Tile Buffer: eliminates 99% of walking stutter by blitting via GPU drawImage instead of re-rasterizing terrain/roads every step!
    const cacheMult = 2.2;
    const cacheSpan = span * cacheMult;
    const cacheW = Math.round(W * cacheMult);
    const cacheH = Math.round(H * cacheMult);
    let cache = sharedMiniMapBgCache;
    const dataVer = `${getGeoDemVersion()}:${getRogueWildernessSeedVersion3D()}:${getActiveRogueWorldMap3D()?.seedKey ?? 'none'}:${isRogueWildernessMode3D() ? 'R' : 'W'}`;
    const needRebuild =
      !cache ||
      cache.biome !== biome ||
      cache.dataVer !== dataVer ||
      cache.span !== cacheSpan ||
      Math.abs(snapshot.px - cache.cx) > span * 0.58 ||
      Math.abs(snapshot.pz - cache.cz) > span * 0.58;

    if (needRebuild) {
      const offCanvas = cache?.canvas ?? document.createElement('canvas');
      offCanvas.width = cacheW;
      offCanvas.height = cacheH;
      const offCtx = offCanvas.getContext('2d');
      if (offCtx) {
        const cx = snapshot.px;
        const cz = snapshot.pz;
        const toCacheScreen = (wx: number, wz: number) => ({
          sx: ((wx - cx) / cacheSpan + 0.5) * cacheW,
          sy: ((wz - cz) / cacheSpan + 0.5) * cacheH,
        });
        paintTopographicMap(offCtx, cacheW, cacheH, cx, cz, cacheSpan, biome, 6);
        paintRoadsAndTownsOnMap(offCtx, toCacheScreen, cacheSpan / Math.max(1, cacheW), false, false);
        cache = { canvas: offCanvas, cx, cz, span: cacheSpan, biome, dataVer };
        sharedMiniMapBgCache = cache;
      }
    }

    if (cache) {
      const srcX = ((snapshot.px - cache.cx) / cache.span + 0.5) * cache.canvas.width - W * 0.5;
      const srcY = ((snapshot.pz - cache.cz) / cache.span + 0.5) * cache.canvas.height - H * 0.5;
      ctx.drawImage(cache.canvas, srcX, srcY, W, H, 0, 0, W, H);
    }

    if (geoOrigin) {
      for (const gc of getProjectedGeoCities()) {
        const { sx, sy } = toScreen(gc.x, gc.z);
        if (sx < 4 || sx > W - 4 || sy < 4 || sy > H - 4) continue;
        ctx.fillStyle = '#161420';
        ctx.fillRect(Math.round(sx - 4), Math.round(sy - 4), 8, 8);
        ctx.fillStyle = gc.city.accentColor;
        ctx.fillRect(Math.round(sx - 3), Math.round(sy - 3), 6, 6);
      }
    }

    for (const poi of pois) {
      if (poi.type === 'lake') continue;
      const { sx, sy } = toScreen(poi.x, poi.z);
      if (sx < 4 || sx > W - 4 || sy < 4 || sy > H - 4) continue;
      ctx.fillStyle = '#161420';
      ctx.fillRect(sx - 4, sy - 4, 8, 8);
      ctx.fillStyle = poi.color;
      ctx.fillRect(sx - 3, sy - 3, 6, 6);
    }

    for (const d of snapshot.dots) {
      const { sx, sy } = toScreen(d.x, d.z);
      if (sx < 2 || sx > W - 2 || sy < 2 || sy > H - 2) continue;
      if (d.kind === 'boss') {
        ctx.fillStyle = '#161420';
        ctx.fillRect(sx - 5, sy - 5, 10, 10);
        ctx.fillStyle = '#ff4d4d';
        ctx.fillRect(sx - 4, sy - 4, 8, 8);
        ctx.fillStyle = '#ffe066';
        ctx.fillRect(sx - 1.5, sy - 1.5, 3, 3);
      } else if (d.kind === 'trainer') {
        ctx.fillStyle = '#161420';
        ctx.fillRect(sx - 3.5, sy - 3.5, 7, 7);
        ctx.fillStyle = '#ffa94d';
        ctx.fillRect(sx - 2.5, sy - 2.5, 5, 5);
      } else if (d.kind === 'follower') {
        ctx.fillStyle = '#161420';
        ctx.fillRect(sx - 3, sy - 3, 6, 6);
        ctx.fillStyle = '#74c0fc';
        ctx.fillRect(sx - 2, sy - 2, 4, 4);
      } else {
        ctx.fillStyle = '#fa5252';
        ctx.fillRect(sx - 1.5, sy - 1.5, 3, 3);
      }
    }

    // Player Center Directional Arrow
    paintMiniPlayer(ctx, W / 2, H / 2, snapshot.facingAngle);
  }, [biome, snapshot, pois, demTick, localMap]);

  const inputPrompt = useActiveInputPromptState();
  const mapBadge = resolveShortcutBadgeSpec('map', inputPrompt.mode, inputPrompt.family);
  const mapTextOnly = tr(lang, 'minimapBtn').replace(/^[A-Za-z]\s+/, '');

  return (
    <button
      type="button"
      className="surv-minimap-box"
      onClick={onToggleExpand}
      title={tr(lang, 'minimapBtn')}
      aria-label={localMap ? `打开掌机地图 · ${localMap.floors[localMap.current]}` : undefined}
    >
      <span className="mm-cardinal is-n">{tr(lang, 'compassNorth')}</span>
      <canvas ref={miniCanvasRef} width={116} height={116} className="surv-minimap-canvas" />
      {localMap && !localMap.followPlayer && <span className="mm-floor-chip">{localMap.floors[localMap.current]}</span>}
      <span className="mm-tab-chip">
        {mapTextOnly}
        {mapBadge && (
          <kbd className={`hud-hotkey-cap is-mini ${mapBadge.mode === 'gamepad' ? 'is-gamepad' : 'is-keyboard'}`}>
            {mapBadge.label}
          </kbd>
        )}
      </span>
    </button>
  );
});

/* =========================================================================
   2. FULL-BLEED HANDHELD CONSOLE TOWN MAP VIEW (Floating Collapsible Drawer!)
   ========================================================================= */
let sessionPersistedMapPins: MapPin[] = [];
const localPins = new WeakMap<HTMLCanvasElement, MapPin[]>();

interface HandheldWorldMapViewProps {
  data: WorldMapData;
  onClose?: () => void;
  onDismissTo3D?: () => void;
  closeLabel?: string;
  lang?: AppLang;
}

export const HandheldWorldMapView: React.FC<HandheldWorldMapViewProps> = ({
  data,
  onClose,
  onDismissTo3D,
  closeLabel,
  lang = 'zh',
}) => {
  const { biome, regionName, snapshot, localMap } = data;
  canvasLang = lang;
  const l = (zh: string, en: string, ja: string) => (lang === 'en' ? en : lang === 'ja' ? ja : zh);
  const resolvedCloseLabel = closeLabel ?? l('关闭', 'Close', '閉じる');
  const bounds = localMap?.bounds;
  const centerX = bounds ? (bounds.minX + bounds.maxX) / 2 : snapshot.px;
  const centerZ = bounds ? (bounds.minZ + bounds.maxZ) / 2 : snapshot.pz;
  const [devMode] = useDevMode();
  const [devGrants] = useDevGrants();
  const canTeleport = devMode && devGrants.mapTeleport && Boolean(data.onTeleportTo);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [canvasSize, setCanvasSize] = useState({ w: 480, h: 430 });
  const mapSpan = bounds
    ? Math.max((bounds.maxX - bounds.minX) / canvasSize.w, (bounds.maxZ - bounds.minZ) / canvasSize.h) * Math.min(canvasSize.w, canvasSize.h) * 1.14
    : 150;
  const hasLocalMap = Boolean(localMap);
  const rogueVer = getRogueWildernessSeedVersion3D();
  const pois = useMemo(() => hasLocalMap ? [] : generateRegionalPois(), [rogueVer, hasLocalMap]);
  const [pins, setPinsState] = useState<MapPin[]>(() => localMap ? localPins.get(localMap.image) ?? [] : sessionPersistedMapPins);
  const setPins: React.Dispatch<React.SetStateAction<MapPin[]>> = (updater) => {
    setPinsState((prev) => {
      const next = typeof updater === 'function' ? (updater as (p: MapPin[]) => MapPin[])(prev) : updater;
      if (localMap) localPins.set(localMap.image, next);
      else sessionPersistedMapPins = next;
      return next;
    });
  };
  const [highlightType, setHighlightType] = useState<WorldPoi['type'] | null>(null);
  const [focusedPoiId, setFocusedPoiId] = useState<string | null>(null);
  const [poiCycleIdx, setPoiCycleIdx] = useState<Record<string, number>>({});
  const [drawerOpen, setDrawerOpen] = useState(false);

  // ESC closes the floating POI/navigation drawer before dismissing the entire World Map
  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        sound.play('cancel');
        setDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [drawerOpen]);
  const [showLiveStreetTiles, setShowLiveStreetTiles] = useState(false);
  const geoOrigin = localMap ? null : getActiveGeoTerrainOrigin();
  const isRogueMap = !localMap && !geoOrigin && isRogueWildernessMode3D();
  const metersPerWorldUnit = geoOrigin ? 1000 / GEO_UNITS_PER_KM : 1;
  const minZoom = localMap ? 0.25 : geoOrigin ? 0.000072 : isRogueMap ? 0.014 : 0.00036;
  const [zoom, setZoom] = useState(geoOrigin ? 0.05 : isRogueMap ? 0.14 : 1.0);
  const [pan, setPan] = useState(() => localMap?.focusPlayer ? { x: snapshot.px-centerX, z:snapshot.pz-centerZ } : { x: 0, z: 0 });
  const [isInteracting, setIsInteracting] = useState(false);
  const [, setIconTick] = useState(0);
  const [demTick, setDemTick] = useState(0);

  const zoomRef = useRef(zoom);
  const panRef = useRef(pan);
  const isInteractingRef = useRef(isInteracting);
  const rafMoveRef = useRef<number | null>(null);
  const settleTimerRef = useRef<number | null>(null);
  const hudSyncTimerRef = useRef<number | null>(null);
  const bgCacheRef = useRef<{
    canvas: HTMLCanvasElement;
    cx: number;
    cz: number;
    unitsPerPx: number;
    cacheW: number;
    cacheH: number;
    viewW: number;
    viewH: number;
    biome: BiomeId;
    dataVer: string;
    showLiveStreetTiles: boolean;
    coarse: boolean;
  } | null>(null);
  const drawMapFrameRef = useRef<(() => void) | null>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{
    dist: number;
    zoom: number;
    anchorWx: number;
    anchorWz: number;
  } | null>(null);

  const scheduleCameraSync = (coarse = true) => {
    if (coarse) isInteractingRef.current = true;
    if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
    settleTimerRef.current = window.setTimeout(() => {
      settleTimerRef.current = null;
      isInteractingRef.current = false;
      setIsInteracting(false);
      setZoom(zoomRef.current);
      setPan({ ...panRef.current });
      drawMapFrameRef.current?.();
    }, 120);

    // 60fps zero-React-re-render canvas blit during drag / pinch / wheel zoom!
    if (rafMoveRef.current === null) {
      rafMoveRef.current = window.requestAnimationFrame(() => {
        rafMoveRef.current = null;
        drawMapFrameRef.current?.();
      });
    }

    // Lightly throttle React HUD zoom readout so React never blocks 60fps canvas gestures
    if (hudSyncTimerRef.current === null) {
      hudSyncTimerRef.current = window.setTimeout(() => {
        hudSyncTimerRef.current = null;
        setZoom(zoomRef.current);
      }, 150);
    }
  };

  useEffect(() => {
    const unsub = subscribeGeoDemLoaded(() => setDemTick((t) => t + 1));
    return () => {
      unsub();
      if (rafMoveRef.current !== null) window.cancelAnimationFrame(rafMoveRef.current);
      if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
      if (hudSyncTimerRef.current !== null) window.clearTimeout(hudSyncTimerRef.current);
    };
  }, []);
  const dragRef = useRef({
    active: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    dragged: false,
  });

  // Match canvas internal resolution 1:1 with stage box so pixels & circles are NEVER stretched!
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const sync = () => {
      const r = el.getBoundingClientRect();
      const nw = Math.max(120, Math.round(r.width));
      const nh = Math.max(120, Math.round(r.height));
      setCanvasSize((prev) => (prev.w === nw && prev.h === nh ? prev : { w: nw, h: nh }));
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Native non-passive wheel listener: cursor-anchored 60fps zoom using GPU blit buffer (zero React storm!)
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const onWheelNative = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      let pxDelta = e.deltaY;
      if (e.deltaMode === 1) pxDelta *= 32;
      else if (e.deltaMode === 2) pxDelta *= 360;
      const clampedDelta = Math.max(-140, Math.min(140, pxDelta));
      const coeff = e.ctrlKey ? 0.0048 : 0.0016;
      const factor = Math.exp(-clampedDelta * coeff);
      const oldZoom = zoomRef.current;
      const nextZoom = Math.max(minZoom, Math.min(20, Number((oldZoom * factor).toFixed(7))));
      if (Math.abs(nextZoom - oldZoom) < 1e-8) return;

      const rect = cv.getBoundingClientRect();
      const minDim = Math.max(1, Math.min(rect.width, rect.height));
      const oldUpp = (mapSpan / oldZoom) / minDim;
      const newUpp = (mapSpan / nextZoom) / minDim;
      const offX = e.clientX - rect.left - rect.width * 0.5;
      const offY = e.clientY - rect.top - rect.height * 0.5;
      // Keep the world point directly under the mouse cursor fixed while zooming!
      panRef.current = {
        x: panRef.current.x + offX * (oldUpp - newUpp),
        z: panRef.current.z + offY * (oldUpp - newUpp),
      };
      zoomRef.current = nextZoom;
      scheduleCameraSync(true);
    };
    cv.addEventListener('wheel', onWheelNative, { passive: false });
    return () => cv.removeEventListener('wheel', onWheelNative);
  }, [minZoom, mapSpan]);

  // Direct canvas draw routine (invoked both by React state changes AND at 60fps inside rAF during pan/zoom!)
  const drawMapFrame = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const W = canvas.width;
    const H = canvas.height;
    const curZoom = zoomRef.current;
    const curPan = panRef.current;
    const interacting = isInteractingRef.current;
    const spanMin = mapSpan / curZoom;
    const minDim = Math.max(1, Math.min(W, H));
    const unitsPerPx = spanMin / minDim;
    const cx = centerX + curPan.x;
    const cz = centerZ + curPan.z;

    const toScreen = (wx: number, wz: number) => ({
      sx: (wx - cx) / unitsPerPx + W / 2,
      sy: (wz - cz) / unitsPerPx + H / 2,
    });

    const onIconReady = () => {
      bgCacheRef.current = null;
      setIconTick((t) => t + 1);
    };

    const dataVer = `${getGeoDemVersion()}:${getRogueWildernessSeedVersion3D()}:${getActiveRogueWorldMap3D()?.seedKey ?? 'none'}:${isRogueWildernessMode3D() ? 'R' : 'W'}`;
    let cache = bgCacheRef.current;
    let canReuseOverscanBlit = false;
    if (
      cache &&
      cache.biome === biome &&
      cache.dataVer === dataVer &&
      cache.showLiveStreetTiles === showLiveStreetTiles &&
      cache.viewW === W &&
      cache.viewH === H
    ) {
      const scale = cache.unitsPerPx / unitsPerPx;
      const drawW = cache.cacheW * scale;
      const drawH = cache.cacheH * scale;
      const drawX = (cache.cx - cx) / unitsPerPx + W * 0.5 - drawW * 0.5;
      const drawY = (cache.cz - cz) / unitsPerPx + H * 0.5 - drawH * 0.5;
      // STRICT INVARIANT: ONLY reuse overscan blit when 100% of the viewport [0..W, 0..H] is covered (ZERO unloaded blank edges EVER!)
      const fullyCoversViewport =
        drawX <= 0.5 &&
        drawY <= 0.5 &&
        drawX + drawW >= W - 0.5 &&
        drawY + drawH >= H - 0.5;

      if (interacting) {
        canReuseOverscanBlit = fullyCoversViewport && scale >= 0.58 && scale <= 1.75;
      } else {
        canReuseOverscanBlit = !cache.coarse && fullyCoversViewport && Math.abs(scale - 1) < 1e-4;
      }
    }

    if (!localMap && !canReuseOverscanBlit) {
      const overscan = showLiveStreetTiles ? 1.35 : 1.8;
      const cacheW = Math.max(W, Math.round(W * overscan));
      const cacheH = Math.max(H, Math.round(H * overscan));
      const offCanvas = cache?.canvas ?? document.createElement('canvas');
      if (offCanvas.width !== cacheW || offCanvas.height !== cacheH) {
        offCanvas.width = cacheW;
        offCanvas.height = cacheH;
      }
      const offCtx = offCanvas.getContext('2d');
      if (offCtx) {
        const toCacheScreen = (wx: number, wz: number) => ({
          sx: (wx - cx) / unitsPerPx + cacheW * 0.5,
          sy: (wz - cz) / unitsPerPx + cacheH * 0.5,
        });
        const cacheSpanMin = unitsPerPx * Math.max(1, Math.min(cacheW, cacheH));
        // Adaptive pixel step: settled keeps crisp stepPx=4 on handheld, active rebuild keeps ~24k cells (~2.5ms) with 40% preloaded margin on all 4 sides!
        const stepPx = interacting
          ? Math.max(4, Math.ceil(Math.sqrt((cacheW * cacheH) / 24000)))
          : Math.max(4, Math.round(Math.sqrt((cacheW * cacheH) / 56000)));
        paintTopographicMap(offCtx, cacheW, cacheH, cx, cz, cacheSpanMin, biome, stepPx);
        const hasRealMapTiles = showLiveStreetTiles
          ? paintRealWorldMapTiles(offCtx, cacheW, cacheH, cx, cz, unitsPerPx, toCacheScreen, onIconReady)
          : false;

        if (!hasRealMapTiles) {
          const targetWorldStep = Math.max(5, unitsPerPx * 64);
          const mag = Math.pow(10, Math.floor(Math.log10(targetWorldStep)));
          const norm = targetWorldStep / mag;
          const gridWorldStep = (norm <= 1.5 ? 1 : norm <= 3.5 ? 2 : norm <= 7.5 ? 5 : 10) * mag;

          offCtx.strokeStyle = 'rgba(22, 20, 32, 0.14)';
          offCtx.lineWidth = 1;
          const minWx = cx - (cacheW / 2) * unitsPerPx;
          const maxWx = cx + (cacheW / 2) * unitsPerPx;
          const minWz = cz - (cacheH / 2) * unitsPerPx;
          const maxWz = cz + (cacheH / 2) * unitsPerPx;
          const startGx = Math.floor(minWx / gridWorldStep) * gridWorldStep;
          const startGz = Math.floor(minWz / gridWorldStep) * gridWorldStep;
          const maxLinesX = Math.min(72, Math.ceil((maxWx - startGx) / gridWorldStep) + 1);
          const maxLinesZ = Math.min(72, Math.ceil((maxWz - startGz) / gridWorldStep) + 1);

          offCtx.beginPath();
          for (let i = 0; i < maxLinesX; i++) {
            const sx = (startGx + i * gridWorldStep - cx) / unitsPerPx + cacheW / 2;
            offCtx.moveTo(sx, 0);
            offCtx.lineTo(sx, cacheH);
          }
          for (let i = 0; i < maxLinesZ; i++) {
            const sy = (startGz + i * gridWorldStep - cz) / unitsPerPx + cacheH / 2;
            offCtx.moveTo(0, sy);
            offCtx.lineTo(cacheW, sy);
          }
          offCtx.stroke();
        }

        // Keep detailed=true so labels, route shields & roads NEVER pop out while dragging!
        paintRoadsAndTownsOnMap(offCtx, toCacheScreen, unitsPerPx, true, hasRealMapTiles);

        if (geoOrigin && !hasRealMapTiles && unitsPerPx > 14) {
          const centerG = worldToGeo(cx, cz, geoOrigin);
          drawWorldMapAnomaliesGeo({
            ctx: offCtx,
            stageW: cacheW,
            stageH: cacheH,
            ts: performance.now(),
            centerLng: centerG?.lng ?? geoOrigin.originLng,
            unitsPerPx,
            screenToGeo: (sx, sy) =>
              worldToGeo(cx + (sx - cacheW * 0.5) * unitsPerPx, cz + (sy - cacheH * 0.5) * unitsPerPx, geoOrigin),
            geoToScreen: (lat, lng) => {
              const w = geoToWorld(lat, lng, geoOrigin);
              if (!w) return null;
              const p = toCacheScreen(w.x, w.z);
              return [p.sx, p.sy];
            },
          });
        }

        cache = {
          canvas: offCanvas,
          cx,
          cz,
          unitsPerPx,
          cacheW,
          cacheH,
          viewW: W,
          viewH: H,
          biome,
          dataVer,
          showLiveStreetTiles,
          coarse: interacting,
        };
        bgCacheRef.current = cache;
      }
    }

    // Blit preloaded 1.8x overscan static map layer via single GPU transform-drawImage (<0.3ms, 100% edge coverage!)
    if (localMap) {
      paintFloorMap(ctx, localMap, cx, cz, unitsPerPx, true);
    } else if (cache) {
      const scale = cache.unitsPerPx / unitsPerPx;
      const drawW = cache.cacheW * scale;
      const drawH = cache.cacheH * scale;
      const drawX = (cache.cx - cx) / unitsPerPx + W * 0.5 - drawW * 0.5;
      const drawY = (cache.cz - cz) / unitsPerPx + H * 0.5 - drawH * 0.5;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(cache.canvas, drawX, drawY, drawW, drawH);
    }

    ctx.imageSmoothingEnabled = false;

    // Regional POIs — icon-only, fixed screen-pixel size (never scales with zoom, no square frame!)
    const ICON_PX = 18;
    const ICON_HALF = ICON_PX / 2;
    for (const poi of pois) {
      const { sx, sy } = toScreen(poi.x, poi.z);
      if (sx < -20 || sx > W + 20 || sy < -20 || sy > H + 20) continue;
      const isHi = highlightType === poi.type;
      const isFocused = focusedPoiId === poi.id;
      if (poi.type === 'lake' && !isHi && !isFocused) continue;
      const ix = Math.round(sx);
      const iy = Math.round(sy);
      if (isHi || isFocused) {
        ctx.fillStyle = isFocused ? 'rgba(255, 224, 102, 0.72)' : 'rgba(255, 224, 102, 0.4)';
        ctx.beginPath();
        ctx.arc(ix, iy, isFocused ? 13 : 11, 0, Math.PI * 2);
        ctx.fill();
      }
      // Subtle grounded pixel shadow directly under icon
      ctx.fillStyle = 'rgba(22, 20, 32, 0.42)';
      ctx.fillRect(ix - 5, iy + 7, 10, 3);
      const ico = getCachedMapIcon(POI_META[poi.type].sprite, onIconReady);
      if (ico) {
        ctx.drawImage(ico, ix - ICON_HALF, iy - ICON_HALF, ICON_PX, ICON_PX);
      }
    }

    // Unlimited User-Placed Custom Pins — crisp standalone pixel pushpin icon + live distance tag!
    const fmtPinDist = (dM: number) =>
      dM < 1000
        ? `${Math.max(1, Math.round(dM))}m`
        : dM < 10000
          ? `${(dM / 1000).toFixed(2)}km`
          : dM < 100000
            ? `${(dM / 1000).toFixed(1)}km`
            : `${Math.round(dM / 1000)}km`;
    pins.forEach((pin, pinIdx) => {
      const { sx, sy } = toScreen(pin.x, pin.z);
      if (sx < -36 || sx > W + 36 || sy < -24 || sy > H + 24) return;
      const px = Math.round(sx);
      const py = Math.round(sy);
      // Ground shadow dot at pin tip
      ctx.fillStyle = 'rgba(22, 20, 32, 0.45)';
      ctx.fillRect(px - 3, py - 1, 6, 3);
      // Dark outline silhouette for crisp pixel pushpin
      ctx.fillStyle = '#161420';
      ctx.fillRect(px - 1, py - 8, 3, 9);       // needle + stem outline
      ctx.fillRect(px - 5, py - 15, 11, 8);    // pin head outline
      ctx.fillRect(px - 4, py - 16, 9, 10);    // rounded top/bottom outline
      // Metallic needle
      ctx.fillStyle = '#dee2e6';
      ctx.fillRect(px, py - 7, 1, 6);
      // Vibrant crimson pixel pin head
      ctx.fillStyle = '#e03131';
      ctx.fillRect(px - 4, py - 14, 9, 6);
      ctx.fillRect(px - 3, py - 15, 7, 8);
      // Bright pixel specular highlight
      ctx.fillStyle = '#ffc9c9';
      ctx.fillRect(px - 3, py - 14, 2, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(px - 3, py - 14, 1, 1);
      // Distance pill right below pin tip (converted to real-world meters/km!)
      const pinDistTxt = fmtPinDist(Math.hypot(pin.x - snapshot.px, pin.z - snapshot.pz) * metersPerWorldUnit);
      const isLatestPin = pinIdx === pins.length - 1;
      ctx.font = 'bold 8.5px "PingFang SC", "Microsoft YaHei", monospace';
      const ptw = Math.ceil(ctx.measureText(pinDistTxt).width) + 8;
      ctx.fillStyle = 'rgba(22, 20, 32, 0.92)';
      ctx.fillRect(Math.round(px - ptw / 2), py + 4, ptw, 12);
      ctx.strokeStyle = isLatestPin ? '#ffd43b' : '#ffa8a8';
      ctx.lineWidth = 1;
      ctx.strokeRect(Math.round(px - ptw / 2), py + 4, ptw, 12);
      ctx.fillStyle = isLatestPin ? '#ffe066' : '#fff5f5';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pinDistTxt, px, py + 10.5);
    });

    // Live Entities (icon-only for Boss, crisp fixed-size pixel dots for followers/trainers/wild)
    for (const d of snapshot.dots) {
      const { sx, sy } = toScreen(d.x, d.z);
      if (sx < 0 || sx > W || sy < 0 || sy > H) continue;
      if (d.kind === 'boss') {
        const bx = Math.round(sx);
        const by = Math.round(sy);
        ctx.fillStyle = 'rgba(22, 20, 32, 0.42)';
        ctx.fillRect(bx - 5, by + 7, 10, 3);
        const bossIco = getCachedMapIcon('/sprites/items/ultra-ball.png', onIconReady);
        if (bossIco) ctx.drawImage(bossIco, bx - ICON_HALF, by - ICON_HALF, ICON_PX, ICON_PX);
      } else if (d.kind === 'trainer') {
        ctx.fillStyle = '#161420';
        ctx.fillRect(Math.round(sx - 4), Math.round(sy - 4), 8, 8);
        ctx.fillStyle = '#ffa94d';
        ctx.fillRect(Math.round(sx - 3), Math.round(sy - 3), 6, 6);
      } else if (d.kind === 'follower') {
        ctx.fillStyle = '#161420';
        ctx.fillRect(Math.round(sx - 3), Math.round(sy - 3), 6, 6);
        ctx.fillStyle = '#74c0fc';
        ctx.fillRect(Math.round(sx - 2), Math.round(sy - 2), 4, 4);
      } else {
        ctx.fillStyle = '#fa5252';
        ctx.fillRect(Math.round(sx - 1.5), Math.round(sy - 1.5), 3, 3);
      }
    }

    // Real-World Flagship Cities + All 34 Chinese Provincial Capitals & World Hubs (Collision-Free Labels!)
    const activeGeo = geoOrigin;
    if (activeGeo) {
      const geoCities = getProjectedGeoCities();
      const flagshipIds = new Set(geoCities.map((g) => g.city.id));
      const placedLabels: { x: number; y: number; w: number; h: number }[] = [];
      const overlapsLabel = (x: number, y: number, w: number, h: number) =>
        placedLabels.some(
          (b) => Math.abs(b.x - x) < (b.w + w) * 0.52 && Math.abs(b.y - y) < (b.h + h) * 0.55,
        );

      for (const gc of geoCities) {
        const { sx, sy } = toScreen(gc.x, gc.z);
        if (sx < -40 || sx > W + 40 || sy < -30 || sy > H + 30) continue;
        const distKm = Math.round(Math.hypot(gc.x - snapshot.px, gc.z - snapshot.pz) / GEO_UNITS_PER_KM);
        const cxPin = Math.round(sx);
        const cyPin = Math.round(sy);
        ctx.fillStyle = '#161420';
        ctx.fillRect(cxPin - 5, cyPin - 5, 10, 10);
        ctx.fillStyle = gc.city.accentColor;
        ctx.fillRect(cxPin - 3.5, cyPin - 3.5, 7, 7);
        ctx.fillStyle = '#fffdf5';
        ctx.fillRect(cxPin - 1, cyPin - 1, 2, 2);

        const eqUppCity = unitsPerPx / (GEO_UNITS_PER_KM / 20);
        const cityTag =
          eqUppCity > 90
            ? cvTxt(gc.city.name)
            : distKm <= 2
              ? `📍${cvTxt(gc.city.name)}`
              : `${cvTxt(gc.city.name)} ${distKm}km`;
        ctx.font = 'bold 9px "PingFang SC", "Microsoft YaHei", monospace';
        const tw = ctx.measureText(cityTag).width + 8;
        if (!overlapsLabel(cxPin, cyPin - 13, tw, 13)) {
          placedLabels.push({ x: cxPin, y: cyPin - 13, w: tw, h: 13 });
          ctx.fillStyle = 'rgba(22, 20, 32, 0.9)';
          ctx.fillRect(Math.round(cxPin - tw / 2), cyPin - 20, tw, 13);
          ctx.strokeStyle = '#ffe066';
          ctx.lineWidth = 1;
          ctx.strokeRect(Math.round(cxPin - tw / 2), cyPin - 20, tw, 13);
          ctx.fillStyle = '#ffe066';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(cityTag, cxPin, cyPin - 13);
        }
      }

      // Provincial Capitals (all 34 Chinese capitals/municipalities/SARs) + Major World Cities!
      const eqUppCap = unitsPerPx / (GEO_UNITS_PER_KM / 20);
      if (eqUppCap > 1.2) {
        for (const cap of PROVINCIAL_AND_WORLD_CAPITALS) {
          if (flagshipIds.has(cap.id)) continue;
          if (cap.tier === 'provincial' && eqUppCap > 260) continue;
          const wp = geoToWorld(cap.lat, cap.lng, activeGeo);
          if (!wp) continue;
          const { sx, sy } = toScreen(wp.x, wp.z);
          if (sx < -30 || sx > W + 30 || sy < -20 || sy > H + 20) continue;
          const cxPin = Math.round(sx);
          const cyPin = Math.round(sy);
          // Crisp pixel square capital marker (red-gold for Chinese provincial capitals, ivory-blue for world hubs)
          ctx.fillStyle = '#161420';
          ctx.fillRect(cxPin - 3.5, cyPin - 3.5, 7, 7);
          ctx.fillStyle = cap.tier === 'world' ? '#74c0fc' : '#ff6b6b';
          ctx.fillRect(cxPin - 2.5, cyPin - 2.5, 5, 5);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(cxPin - 0.5, cyPin - 0.5, 1.5, 1.5);

          ctx.font = 'bold 8.5px "PingFang SC", "Microsoft YaHei", monospace';
          const tw = ctx.measureText(cvTxt(cap.name)).width + 6;
          if (!overlapsLabel(cxPin, cyPin - 11, tw, 12)) {
            placedLabels.push({ x: cxPin, y: cyPin - 11, w: tw, h: 12 });
            ctx.fillStyle = 'rgba(20, 24, 36, 0.82)';
            ctx.fillRect(Math.round(cxPin - tw / 2), cyPin - 17, tw, 11);
            ctx.strokeStyle = cap.tier === 'world' ? '#a5d8ff' : '#ffd8a8';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(Math.round(cxPin - tw / 2), cyPin - 17, tw, 11);
            ctx.fillStyle = '#fff9db';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(cvTxt(cap.name), cxPin, cyPin - 11.2);
          }
        }
      }
    }

    // High-Visibility Hero Marker (clean directional arrow icon only, fixed screen size!)
    if (localMap && localMap.selected !== localMap.current) return;
    const pPos = toScreen(snapshot.px, snapshot.pz);
    const heroOnScreen = pPos.sx >= 12 && pPos.sx <= W - 12 && pPos.sy >= 12 && pPos.sy <= H - 12;
    if (heroOnScreen) {
      ctx.save();
      ctx.translate(pPos.sx, pPos.sy);
      ctx.rotate(Math.atan2(Math.sin(snapshot.facingAngle), -Math.cos(snapshot.facingAngle)));
      ctx.fillStyle = '#161420';
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(8, 8);
      ctx.lineTo(0, 4);
      ctx.lineTo(-8, 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(5.5, 5.5);
      ctx.lineTo(0, 2.5);
      ctx.lineTo(-5.5, 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#161420';
      ctx.fillRect(Math.round(pPos.sx - 13), Math.round(pPos.sy + 11), 26, 12);
      ctx.fillStyle = '#ffe066';
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(canvasLang === 'en' ? 'You' : canvasLang === 'ja' ? '主人公' : '主角', pPos.sx, pPos.sy + 17);
    } else {
      const dxH = pPos.sx - W / 2;
      const dyH = pPos.sy - H / 2;
      const ang = Math.atan2(dyH, dxH);
      const pad = 20;
      const scaleEdge = Math.min(
        Math.abs(dxH) > 0.01 ? (W / 2 - pad) / Math.abs(dxH) : 1e6,
        Math.abs(dyH) > 0.01 ? (H / 2 - pad) / Math.abs(dyH) : 1e6,
      );
      const ex = W / 2 + dxH * scaleEdge;
      const ey = H / 2 + dyH * scaleEdge;
      const distM = Math.round(Math.hypot(curPan.x, curPan.z) * metersPerWorldUnit);

      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(ang + Math.PI / 2);
      ctx.fillStyle = '#161420';
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(7, 6);
      ctx.lineTo(0, 3);
      ctx.lineTo(-7, 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      ctx.moveTo(0, -6.5);
      ctx.lineTo(4.8, 4.2);
      ctx.lineTo(0, 1.8);
      ctx.lineTo(-4.8, 4.2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      const heroOffTxt = `${canvasLang === 'en' ? 'You' : canvasLang === 'ja' ? '主人公' : '主角'} ${
        distM < 1000
          ? `${distM}m`
          : distM < 10000
            ? `${(distM / 1000).toFixed(2)}km`
            : distM < 100000
              ? `${(distM / 1000).toFixed(1)}km`
              : `${Math.round(distM / 1000)}km`
      }`;
      ctx.font = 'bold 8px monospace';
      const htw = Math.max(44, Math.ceil(ctx.measureText(heroOffTxt).width) + 8);
      ctx.fillStyle = '#161420';
      ctx.fillRect(Math.round(ex - htw / 2), Math.round(ey + 9), htw, 12);
      ctx.fillStyle = '#ffe066';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(heroOffTxt, ex, ey + 15);
    }
  };
  drawMapFrameRef.current = drawMapFrame;

  useEffect(() => {
    drawMapFrame();
  }, [biome, snapshot, pois, pins, highlightType, focusedPoiId, zoom, pan, canvasSize, demTick, isInteracting, showLiveStreetTiles, localMap]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (dragRef.current.dragged) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const minDim = Math.max(1, Math.min(rect.width, rect.height));
    const unitsPerPx = (mapSpan / zoomRef.current) / minDim;
    const wx = centerX + panRef.current.x + (e.clientX - rect.left - rect.width / 2) * unitsPerPx;
    const wz = centerZ + panRef.current.z + (e.clientY - rect.top - rect.height / 2) * unitsPerPx;

    const nearIdx = pins.findIndex((p) => Math.hypot(p.x - wx, p.z - wz) < unitsPerPx * 14);
    if (nearIdx >= 0) {
      sound.play('cancel');
      setPins((prev) => prev.filter((_, i) => i !== nearIdx));
      return;
    }
    sound.play('confirm');
    setPins((prev) => [...prev, { id: `pin_${Date.now()}_${Math.random()}`, x: wx, z: wz }]);
  };

  const centerOnPlace = (x: number, z: number) => {
    const nextPan = { x: x - centerX, z: z - centerZ };
    panRef.current = nextPan;
    isInteractingRef.current = false;
    setPan(nextPan);
  };

  const handleFocusPoiType = (type: WorldPoi['type']) => {
    const matches = pois.filter((p) => p.type === type);
    if (matches.length === 0) return;
    sound.play('confirm');
    const prevIdx = highlightType === type ? (poiCycleIdx[type] ?? 0) : -1;
    const nextIdx = (prevIdx + 1) % matches.length;
    const target = matches[nextIdx];
    setHighlightType(type);
    setFocusedPoiId(target.id);
    setPoiCycleIdx((prev) => ({ ...prev, [type]: nextIdx }));
    // Smoothly auto-pan directly onto the chosen POI!
    centerOnPlace(target.x, target.z);
  };

  const poiTypes = (Object.keys(POI_META) as WorldPoi['type'][]).map((type) => ({
    type,
    ...POI_META[type],
    label: trPoiTypeLabel(lang, type, POI_META[type].label),
    count: pois.filter((p) => p.type === type).length,
  }));

  return (
    <div className="lcd-map-fullbleed">
      <div className="lcd-map-stage is-fullbleed" ref={stageRef}>
        <canvas
          ref={canvasRef}
          width={canvasSize.w}
          height={canvasSize.h}
          className="lcd-map-canvas"
          onPointerDown={(e) => {
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {}
            pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

            if (pointersRef.current.size === 2) {
              const rect = e.currentTarget.getBoundingClientRect();
              const pts = Array.from(pointersRef.current.values());
              const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
              const minDim = Math.max(1, Math.min(rect.width, rect.height));
              const unitsPerPx = (mapSpan / zoomRef.current) / minDim;
              const midSx = (pts[0].x + pts[1].x) / 2 - rect.left;
              const midSy = (pts[0].y + pts[1].y) / 2 - rect.top;
              pinchRef.current = {
                dist: Math.max(12, dist),
                zoom: zoomRef.current,
                anchorWx: centerX + panRef.current.x + (midSx - rect.width / 2) * unitsPerPx,
                anchorWz: centerZ + panRef.current.z + (midSy - rect.height / 2) * unitsPerPx,
              };
              dragRef.current.active = false;
              dragRef.current.dragged = true;
              setIsInteracting(true);
              return;
            }

            if (pointersRef.current.size === 1) {
              dragRef.current = {
                active: true,
                startX: e.clientX,
                startY: e.clientY,
                lastX: e.clientX,
                lastY: e.clientY,
                dragged: false,
              };
            }
          }}
          onPointerMove={(e) => {
            if (!pointersRef.current.has(e.pointerId)) return;
            pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

            if (pointersRef.current.size === 2 && pinchRef.current) {
              const rect = e.currentTarget.getBoundingClientRect();
              const pts = Array.from(pointersRef.current.values());
              const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
              const ratio = dist / Math.max(12, pinchRef.current.dist);
              const nextZoom = Math.max(minZoom, Math.min(20, Number((pinchRef.current.zoom * ratio).toFixed(6))));
              const minDim = Math.max(1, Math.min(rect.width, rect.height));
              const unitsPerPxNew = (mapSpan / nextZoom) / minDim;
              const midSx = (pts[0].x + pts[1].x) / 2 - rect.left;
              const midSy = (pts[0].y + pts[1].y) / 2 - rect.top;
              zoomRef.current = nextZoom;
              panRef.current = {
                x: pinchRef.current.anchorWx - centerX - (midSx - rect.width / 2) * unitsPerPxNew,
                z: pinchRef.current.anchorWz - centerZ - (midSy - rect.height / 2) * unitsPerPxNew,
              };
              scheduleCameraSync(true);
              return;
            }

            if (!dragRef.current.active) return;
            const dx = e.clientX - dragRef.current.lastX;
            const dy = e.clientY - dragRef.current.lastY;
            dragRef.current.lastX = e.clientX;
            dragRef.current.lastY = e.clientY;
            if (Math.hypot(e.clientX - dragRef.current.startX, e.clientY - dragRef.current.startY) > 4) {
              dragRef.current.dragged = true;
            }
            const rect = e.currentTarget.getBoundingClientRect();
            const unitsPerPx = (mapSpan / zoomRef.current) / Math.max(1, Math.min(rect.width, rect.height));
            panRef.current = {
              x: panRef.current.x - dx * unitsPerPx,
              z: panRef.current.z - dy * unitsPerPx,
            };
            scheduleCameraSync(true);
          }}
          onPointerUp={(e) => {
            pointersRef.current.delete(e.pointerId);
            try {
              e.currentTarget.releasePointerCapture(e.pointerId);
            } catch {}
            if (pointersRef.current.size === 1 && pinchRef.current) {
              pinchRef.current = null;
              const rem = Array.from(pointersRef.current.values())[0];
              dragRef.current = {
                active: true,
                startX: rem.x,
                startY: rem.y,
                lastX: rem.x,
                lastY: rem.y,
                dragged: true,
              };
              return;
            }
            if (pointersRef.current.size < 2) {
              pinchRef.current = null;
            }
            dragRef.current.active = false;
            if (settleTimerRef.current !== null) {
              window.clearTimeout(settleTimerRef.current);
              settleTimerRef.current = null;
            }
            isInteractingRef.current = false;
            setIsInteracting(false);
            setZoom(zoomRef.current);
            setPan({ ...panRef.current });
            drawMapFrameRef.current?.();
          }}
          onPointerCancel={(e) => {
            pointersRef.current.delete(e.pointerId);
            if (pointersRef.current.size < 2) pinchRef.current = null;
            if (pointersRef.current.size === 0) {
              dragRef.current.active = false;
              if (settleTimerRef.current !== null) {
                window.clearTimeout(settleTimerRef.current);
                settleTimerRef.current = null;
              }
              isInteractingRef.current = false;
              setIsInteracting(false);
              drawMapFrameRef.current?.();
            }
          }}
          onClick={handleCanvasClick}
        />

        {/* Top-Left Floating Region / City & Coords Chip */}
        <div className="lcd-map-float-tl">
          <PixelItemImg src="/sprites/items/poke-radar.png" size={14} />
          <strong>
            {(() => {
              if (localMap) return regionName;
              const rw = getActiveRogueWorldMap3D();
              if (rw) {
                const rg = sampleRogueGeography3D(rw, snapshot.px, snapshot.pz);
                const bioLbl = trPhysicalBiomeLabel(lang, rg.physicalBiome, PHYSICAL_BIOME_LABELS_ZH[rg.physicalBiome]);
                return `${l('随机世界', 'Random World', 'ランダム世界')} · ${bioLbl}`;
              }
              if (isRogueWildernessMode3D()) return `${l('随机秘境', 'Wilds', 'ランダム秘境')} · ${trCityName(lang, regionName)}`;
              const rawTitle =
                getActiveGeoTerrainOrigin()?.startCityName ??
                WORLD_TOWNS_3D.find(
                  (t) => Math.hypot(snapshot.px - t.x, snapshot.pz - t.z) < t.plazaRadius + 10,
                )?.name ??
                regionName;
              return trCityName(lang, rawTitle);
            })()}
          </strong>
          {(() => {
            const g = localMap ? null : worldToGeo(snapshot.px, snapshot.pz);
            if (g) {
              return (
                <span>
                  {Math.abs(g.lat).toFixed(2)}°{g.lat >= 0 ? 'N' : 'S'}, {Math.abs(g.lng).toFixed(2)}°{g.lng >= 0 ? 'E' : 'W'}
                </span>
              );
            }
            return (
              <span>
                ({Math.round(snapshot.px)}, {Math.round(snapshot.pz)})
              </span>
            );
          })()}
        </div>

        {/* Top-Right Floating Drawer Toggle, Map Layer Switch & Close Controls */}
        <div className="lcd-map-float-tr">
          {data.onOpenGlobalWorldMap && canAccessOpenWorldAdventure() && !isRogueWildernessMode3D() && (
            <button
              type="button"
              className="lcd-map-float-btn"
              onClick={() => {
                sound.play('confirm');
                onClose?.();
                data.onOpenGlobalWorldMap?.();
              }}
              title={l(
                '打开全球航线与道馆巡礼大地图（关闭后返回当前游戏）',
                'Open Global Flights & Gym Tour World Map',
                'グローバル航路＆ジム巡礼マップを開く',
              )}
            >
              {l('全球地图', 'World', '世界')}
            </button>
          )}
          {geoOrigin && (
            <button
              type="button"
              className={`lcd-map-float-btn ${showLiveStreetTiles ? 'is-active' : ''}`}
              onClick={() => {
                sound.play('cursor');
                setShowLiveStreetTiles((v) => !v);
              }}
              title={l('切换像素地球地图 / 真实街景底图', 'Toggle Pixel Earth / Street Map', 'ピクセル地球／実景地図を切替')}
            >
              {showLiveStreetTiles
                ? l('像素地图', 'Pixel', 'ピクセル')
                : l('实景底图', 'Street', '実景')}
            </button>
          )}
          <button
            type="button"
            className={`lcd-map-float-btn ${drawerOpen ? 'is-active' : ''}`}
            onClick={() => {
              sound.play('cursor');
              setDrawerOpen((v) => !v);
            }}
          >
            {localMap
              ? (drawerOpen ? l('收起', 'Hide', '閉じる') : l('地点', 'Places', '地点'))
              : (drawerOpen ? l('收起寻路', 'Hide Nav', 'ナビ閉じる') : l('寻路/导航', 'Nav', 'ナビ'))}
          </button>
          {onClose && (
            <button type="button" className="lcd-map-float-btn is-close" onClick={onClose}>
              {resolvedCloseLabel}
            </button>
          )}
        </div>

        {/* Quick 1-Click Auto-Walk to Latest Custom Map Pin! */}
        {pins.length > 0 && data.onAutoWalkTo && (() => {
          const latestPin = pins[pins.length - 1];
          const pinDistM = Math.hypot(latestPin.x - snapshot.px, latestPin.z - snapshot.pz) * metersPerWorldUnit;
          const pinDistStr =
            pinDistM < 1000
              ? `${Math.max(1, Math.round(pinDistM))} m`
              : pinDistM < 10000
                ? `${(pinDistM / 1000).toFixed(2)} km`
                : pinDistM < 100000
                  ? `${(pinDistM / 1000).toFixed(1)} km`
                  : `${Math.round(pinDistM / 1000)} km`;
          return (
            <div
              style={{
                position: 'absolute',
                left: '50%',
                bottom: 10,
                transform: 'translateX(-50%)',
                zIndex: 18,
                display: 'flex',
                gap: 6,
              }}
            >
              <button
                type="button"
                className="lcd-map-float-btn is-active"
                style={{
                  background: '#ffd43b',
                  color: '#161420',
                  fontWeight: 900,
                  padding: '5px 12px',
                }}
                onClick={() => {
                  sound.play('confirm');
                  // Close map modal IMMEDIATELY on this paint frame, then kick off instant heading + async A*!
                  (onDismissTo3D ?? onClose)?.();
                  const tx = latestPin.x;
                  const tz = latestPin.z;
                  const lbl = `${l('地图标点', 'Map Pin', 'マップピン')} (${Math.round(tx)}, ${Math.round(tz)})`;
                  window.requestAnimationFrame(() => {
                    data.onAutoWalkTo?.(tx, tz, lbl);
                  });
                }}
              >
                🧭 {l(`自动寻路至最新标点 · 距离 ${pinDistStr}`, `Auto-Walk to Pin · ${pinDistStr}`, `最新ピンへ自動移動・${pinDistStr}`)}
              </button>
              {canTeleport && (
                <button
                  type="button"
                  className="lcd-map-float-btn is-active"
                  style={{
                    background: '#74c0fc',
                    color: '#161420',
                    fontWeight: 900,
                    padding: '5px 12px',
                    whiteSpace: 'nowrap',
                  }}
                  title={l('调试模式：直接传送至该标点位置', 'Dev Mode: Teleport directly to pin', '開発モード：ピン位置へワープ')}
                  onClick={() => {
                    sound.play('levelup');
                    (onDismissTo3D ?? onClose)?.();
                    const tx = latestPin.x;
                    const tz = latestPin.z;
                    const lbl = `${l('地图标点', 'Map Pin', 'マップピン')} (${Math.round(tx)}, ${Math.round(tz)})`;
                    window.requestAnimationFrame(() => {
                      data.onTeleportTo?.(tx, tz, lbl);
                    });
                  }}
                >
                  ⚡ {l('传送', 'Warp', 'ワープ')}
                </button>
              )}
            </div>
          );
        })()}

        {localMap && <div className="lcd-map-floor-control"><FloorPicker map={localMap} /></div>}

        {/* Bottom-Left Retro Pixel Compass Rose + Live Zoom Scale */}
        <div className="wm-compass-rose is-lcd" aria-label={l('指南针', 'Compass', 'コンパス')}>
          <svg viewBox="0 0 40 40" width="38" height="38" shapeRendering="crispEdges">
            <rect x="2" y="2" width="36" height="36" fill="#fffdf4" stroke="#161420" strokeWidth="2.5" />
            <rect x="5" y="5" width="30" height="30" fill="#f1ece0" stroke="#c8bfa8" strokeWidth="1" />
            <polygon points="20,8 23,20 17,20" fill="#e03131" stroke="#161420" strokeWidth="1" />
            <polygon points="20,32 23,20 17,20" fill="#adb5bd" stroke="#161420" strokeWidth="1" />
            <rect x="18.5" y="18.5" width="3" height="3" fill="#ffe066" stroke="#161420" strokeWidth="1" />
          </svg>
          <span className="wm-rose-lbl is-n">N</span>
          <span className="wm-rose-lbl is-s">S</span>
          <span className="wm-rose-lbl is-w">W</span>
          <span className="wm-rose-lbl is-e">E</span>
          <span className="wm-rose-zoom">
            ×{zoom >= 10 ? zoom.toFixed(0) : zoom < 0.01 ? zoom.toFixed(4).replace(/\.?0+$/, '') : zoom.toFixed(2).replace(/\.?0+$/, '')}
          </span>
        </div>

        {/* Bottom-Right Free Zoom + Locate Hero Controls */}
        <div className="wm-zoom-bar is-lcd">
          <button
            type="button"
            title={l('放大地图', 'Zoom In', '拡大')}
            onClick={() => {
              sound.play('cursor');
              const nz = Math.min(20, Number((zoomRef.current * 1.45).toFixed(6)));
              zoomRef.current = nz;
              isInteractingRef.current = false;
              setZoom(nz);
            }}
          >
            +
          </button>
          <button
            type="button"
            title={l('缩小地图', 'Zoom Out', '縮小')}
            onClick={() => {
              sound.play('cursor');
              const nz = Math.max(minZoom, Number((zoomRef.current / 1.45).toFixed(7)));
              zoomRef.current = nz;
              isInteractingRef.current = false;
              setZoom(nz);
            }}
          >
            −
          </button>
          <button
            type="button"
            className="wm-locate-btn"
            title={l('快速回到主角位置', 'Center on Player', '現在地へ移動')}
            onClick={() => {
              sound.play('confirm');
              setFocusedPoiId(null);
              if (localMap) localMap.select(localMap.current, true);
              panRef.current = { x: snapshot.px - centerX, z: snapshot.pz - centerZ };
              isInteractingRef.current = false;
              setPan({ ...panRef.current });
            }}
          >
            {l('定位', 'Me', '現在地')}
          </button>
          <button
            type="button"
            title={l('重置 1:1 比例并回到主角', 'Reset 1:1 Zoom & Center', '1:1にリセット')}
            onClick={() => {
              sound.play('cursor');
              setFocusedPoiId(null);
              zoomRef.current = 1.0;
              panRef.current = { x: 0, z: 0 };
              isInteractingRef.current = false;
              setZoom(1.0);
              setPan({ x: 0, z: 0 });
            }}
          >
            1:1
          </button>
        </div>

        {/* Collapsible Floating POI Navigation & Auto-Pathfinding Drawer */}
        {drawerOpen && (
          <aside className="lcd-map-drawer scroll-y">
            {data.onReturnToHubCity && (() => {
              const hubFullRaw = data.hubCityName ?? geoOrigin?.startCityName ?? regionName;
              const hubFull = trCityName(lang, hubFullRaw);
              const hubShort = lang === 'zh' ? hubFull.replace(/市$/, '') : hubFull;
              return (
                <>
                  <div className="lcd-map-side-head">
                    🏠 {l(`当前主城返回（${hubFull}）`, `Return to Hub (${hubFull})`, `拠点へ戻る（${hubFull}）`)}
                  </div>
                  <div className="lcd-map-poi-list">
                    <div style={{ display: 'flex', gap: 5, alignItems: 'stretch' }}>
                      <button
                        type="button"
                        className="lcd-map-poi-btn"
                        style={{
                          flex: 1,
                          justifyContent: 'center',
                          background: '#ffd43b',
                          color: '#161420',
                          fontWeight: 900,
                          padding: '6px 6px',
                        }}
                        title={l(`立即传送回当前主城「${hubFull}」中心广场`, `Warp to ${hubFull} Plaza`, `${hubFull}の中央広場へ移動`)}
                        onClick={() => {
                          sound.play('confirm');
                          (onDismissTo3D ?? onClose)?.();
                          data.onReturnToHubCity?.('plaza');
                        }}
                      >
                        🏙️ {l(`回${hubShort}主城`, `${hubShort} Plaza`, `${hubShort}広場へ`)}
                      </button>
                      <button
                        type="button"
                        className="lcd-map-poi-btn"
                        style={{
                          flex: 1,
                          justifyContent: 'center',
                          background: '#69db7c',
                          color: '#161420',
                          fontWeight: 900,
                          padding: '6px 6px',
                        }}
                        title={l(`立即传送回当前主城「${hubFull}」的家中室内`, `Warp inside ${hubFull} Home`, `${hubFull}の自宅室内へ移動`)}
                        onClick={() => {
                          sound.play('confirm');
                          (onDismissTo3D ?? onClose)?.();
                          data.onReturnToHubCity?.('home');
                        }}
                      >
                        🏠 {l(`回${hubShort}的家`, `${hubShort} Home`, `${hubShort}の自宅へ`)}
                      </button>
                    </div>
                  </div>
                </>
              );
            })()}
            {data.navTargets && data.navTargets.length > 0 && data.onAutoWalkTo && (
              <>
                <div className="lcd-map-side-head">
                  🧭 {l('城市设施自动寻路 (A* 避障直达门内)', 'City Auto-Nav (A* Pathfinding)', '都市施設オートナビ (A*経路)')}
                </div>
                <div className="lcd-map-poi-list">
                  {data.navTargets.map((item) => {
                    const distM = Math.round(
                      Math.hypot(item.x - snapshot.px, item.z - snapshot.pz) * metersPerWorldUnit,
                    );
                    const navLabel = trNavTargetText(lang, item.label);
                    const navSub = trNavTargetText(lang, item.subLabel);
                    return (
                      <div
                        key={item.id}
                        style={{ display: 'flex', gap: 4, alignItems: 'stretch' }}
                      >
                        <button
                          type="button"
                          className="lcd-map-poi-btn"
                          style={{ flex: 1, minWidth: 0 }}
                          onClick={() => {
                            sound.play('cursor');
                            const nextPan = { x: item.x - snapshot.px, z: item.z - snapshot.pz };
                            const nextZoom = Math.max(zoomRef.current, 1.35);
                            panRef.current = nextPan;
                            zoomRef.current = nextZoom;
                            isInteractingRef.current = false;
                            setPan(nextPan);
                            setZoom(nextZoom);
                            setDrawerOpen(false);
                          }}
                          title={l(`${navSub}（点击在地图上预览位置）`, `${navSub} (Click to preview on map)`, `${navSub}（クリックで地図プレビュー）`)}
                        >
                          <span className="lcd-map-poi-ico">
                            <PixelItemImg src={item.icon} size={13} />
                          </span>
                          <span className="lcd-map-poi-lbl">{navLabel}</span>
                          <em>
                            {distM < 1000
                              ? `${Math.max(1, distM)}m`
                              : distM < 10000
                                ? `${(distM / 1000).toFixed(2)}km`
                                : distM < 100000
                                  ? `${(distM / 1000).toFixed(1)}km`
                                  : `${Math.round(distM / 1000)}km`}
                          </em>
                        </button>
                        <button
                          type="button"
                          className="lcd-map-poi-btn"
                          style={{
                            width: 'auto',
                            flex: '0 0 auto',
                            flexShrink: 0,
                            justifyContent: 'center',
                            padding: '0 8px',
                            background: '#ffd43b',
                            color: '#161420',
                            fontWeight: 900,
                          }}
                          title={l(`自动寻路前往${navLabel}`, `Auto-walk to ${navLabel}`, `${navLabel}へ自動移動`)}
                          onClick={() => {
                            sound.play('confirm');
                            (onDismissTo3D ?? onClose)?.();
                            const tx = item.x;
                            const tz = item.z;
                            const lbl = navLabel;
                            window.requestAnimationFrame(() => {
                              data.onAutoWalkTo?.(tx, tz, lbl);
                            });
                          }}
                        >
                          {l('寻路', 'Go', '案内')}
                        </button>
                        {canTeleport && (
                          <button
                            type="button"
                            className="lcd-map-poi-btn"
                            style={{
                              width: 'auto',
                              flex: '0 0 auto',
                              flexShrink: 0,
                              justifyContent: 'center',
                              padding: '0 8px',
                              background: '#74c0fc',
                              color: '#161420',
                              fontWeight: 900,
                            }}
                            title={l(`直接传送至${navLabel}`, `Warp directly to ${navLabel}`, `${navLabel}へワープ`)}
                            onClick={() => {
                              sound.play('levelup');
                              (onDismissTo3D ?? onClose)?.();
                              const tx = item.x;
                              const tz = item.z;
                              const lbl = navLabel;
                              window.requestAnimationFrame(() => {
                                data.onTeleportTo?.(tx, tz, lbl);
                              });
                            }}
                          >
                            {l('传送', 'Warp', 'ワープ')}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
            {geoOrigin && (
              <>
                <div className="lcd-map-side-head">
                  {l('真实城市方位 (点击在地图上预览；跨城请前往全球航线)', 'Real Cities (Preview; use World Map to fly)', '実在都市の位置（プレビュー；長距離は世界地図から）')}
                </div>
                <div className="lcd-map-poi-list">
                  {getProjectedGeoCities()
                    .sort(
                      (a, b) =>
                        Math.hypot(a.x - snapshot.px, a.z - snapshot.pz) -
                        Math.hypot(b.x - snapshot.px, b.z - snapshot.pz),
                    )
                    .map((gc) => {
                      const dKm = Math.round(
                        Math.hypot(gc.x - snapshot.px, gc.z - snapshot.pz) / GEO_UNITS_PER_KM,
                      );
                      const isOriginCity = gc.city.id === (geoOrigin.startCityId ?? 'shanghai');
                      const isCurrent = isOriginCity && dKm < 2;
                      const cityLbl = trCityName(lang, gc.city.name);
                      return (
                        <div
                          key={gc.city.id}
                          style={{ display: 'flex', gap: 4, alignItems: 'stretch' }}
                        >
                          <button
                            type="button"
                            className={`lcd-map-poi-btn ${isOriginCity ? 'is-active' : ''}`}
                            style={{ flex: 1, minWidth: 0 }}
                            onClick={() => {
                              sound.play('confirm');
                              const nextPan = { x: gc.x - snapshot.px, z: gc.z - snapshot.pz };
                              panRef.current = nextPan;
                              zoomRef.current = 0.05;
                              isInteractingRef.current = false;
                              setPan(nextPan);
                              setZoom(0.05);
                              setDrawerOpen(false);
                            }}
                          >
                            <span className="lcd-map-poi-ico" style={{ borderColor: gc.city.accentColor }}>
                              <PixelItemImg src="/sprites/items/town-map.png" size={13} />
                            </span>
                            <span className="lcd-map-poi-lbl">
                              {cityLbl}
                              {isOriginCity ? l(' · 主城', ' · Hub', '・拠点') : ''}
                            </span>
                            <em>{isCurrent ? l('当前', 'Here', '現在地') : `${Math.max(1, dKm)}km`}</em>
                          </button>
                          {canTeleport && (
                            <button
                              type="button"
                              className="lcd-map-poi-btn"
                              style={{
                                width: 'auto',
                                flex: '0 0 auto',
                                flexShrink: 0,
                                justifyContent: 'center',
                                padding: '0 8px',
                                background: '#74c0fc',
                                color: '#161420',
                                fontWeight: 900,
                              }}
                              title={l(`直接传送至${cityLbl}`, `Warp to ${cityLbl}`, `${cityLbl}へワープ`)}
                              onClick={() => {
                                sound.play('levelup');
                                (onDismissTo3D ?? onClose)?.();
                                const tx = gc.x;
                                const tz = gc.z;
                                const lbl = cityLbl;
                                window.requestAnimationFrame(() => {
                                  data.onTeleportTo?.(tx, tz, lbl);
                                });
                              }}
                            >
                              {l('传送', 'Warp', 'ワープ')}
                            </button>
                          )}
                        </div>
                      );
                    })}
                </div>
              </>
            )}

            {(!localMap || localMap.labels.length > 0) && <div className="lcd-map-side-head">{l('地点导航 (点击定位)', 'Landmarks (Tap to Focus)', 'ランドマーク案内（タップで表示）')}</div>}
            <div className="lcd-map-poi-list">
              {localMap?.labels.map(place => (
                <button key={place.text} type="button" className="lcd-map-poi-btn" onClick={() => {
                  sound.play('confirm');
                  centerOnPlace(place.x, place.z);
                  setDrawerOpen(false);
                }}>{place.text}</button>
              ))}
              {!localMap && poiTypes.map((it) => {
                const active = highlightType === it.type;
                return (
                  <button
                    key={it.type}
                    type="button"
                    className={`lcd-map-poi-btn ${active ? 'is-active' : ''}`}
                    onClick={() => handleFocusPoiType(it.type)}
                  >
                    <span className="lcd-map-poi-ico" style={{ borderColor: it.color }}>
                      <PixelItemImg src={it.sprite} size={13} />
                    </span>
                    <span className="lcd-map-poi-lbl">{it.label}</span>
                    <em>×{it.count}</em>
                  </button>
                );
              })}
            </div>

            <div className="lcd-map-pin-bar">
              <strong>{l(`自定义标记 (${pins.length})`, `Custom Pins (${pins.length})`, `カスタムピン (${pins.length})`)}</strong>
              {pins.length > 0 && (
                <button
                  type="button"
                  className="wm-clear-btn"
                  onClick={() => {
                    sound.play('cancel');
                    setPins([]);
                  }}
                >
                  {l('清空', 'Clear', '消去')}
                </button>
              )}
            </div>

            <p className="lcd-map-hint">
              {l(
                '拖拽平移 · 滚轮自由缩放 · 点击地图放置/移除无限标记',
                'Drag to pan · Scroll/pinch to zoom · Tap map to place/remove pins',
                'ドラッグで移動・ホイールで拡大縮小・タップでピン配置/削除',
              )}
            </p>
          </aside>
        )}
      </div>
    </div>
  );
};
