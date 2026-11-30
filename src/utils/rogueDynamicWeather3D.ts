import type { RoguePhysicalBiomeId } from '../world3d/rogueWorldGen3D';
import type { DayNightPhase } from './solarDayNight3D';
import {
  buildWeatherInfo,
  type LiveWeatherInfo,
  type WeatherIntensity,
  type WeatherKind,
} from './weatherSystem';

/**
 * Dynamic Weather Rotation Engine for Random Adventure World (`随机世界大冒险`).
 *
 * Rotates biome-authentic, time-aware weather smoothly every ~105 real seconds (~3.5 in-game hours
 * under the 12-minute 1:120 day-night cycle) so a single expedition experiences sun, clouds, rain,
 * thunderstorms, mountain winds, and alpine snowfalls without feeling chaotic or repetitive.
 */
export const ROGUE_WEATHER_CYCLE_REAL_SEC = 105;

export interface RogueWeatherSlotResult {
  slotIndex: number;
  info: LiveWeatherInfo;
  changeBanner: string;
}

interface WeightedWeatherCandidate {
  kind: WeatherKind;
  intensity: WeatherIntensity;
  weight: number;
}

function hashSeedInt(seedKey: string, salt: number): number {
  let h = (2166136261 ^ salt) >>> 0;
  for (let i = 0; i < seedKey.length; i++) {
    h ^= seedKey.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995) >>> 0;
  h ^= h >>> 15;
  return h >>> 0;
}

function seededUnit(seedKey: string, salt: number): number {
  return (hashSeedInt(seedKey, salt) % 100000) / 100000;
}

function getBiomeWeatherTable(
  biome: RoguePhysicalBiomeId,
  phase: DayNightPhase,
): { baseTempC: number; candidates: WeightedWeatherCandidate[] } {
  const nightCool = phase === 'night' ? -5 : phase === 'dawn' || phase === 'dusk' ? -2 : 2;
  switch (biome) {
    case 'polar_ice':
    case 'alpine_snow':
      return {
        baseTempC: -5 + nightCool,
        candidates: [
          { kind: 'snow', intensity: 'moderate', weight: 34 },
          { kind: 'snow', intensity: 'heavy', weight: 16 },
          { kind: 'hail', intensity: 'light', weight: 14 },
          { kind: 'clear', intensity: 'light', weight: 20 },
          { kind: 'windy', intensity: 'moderate', weight: 16 },
        ],
      };
    case 'tundra':
      return {
        baseTempC: 1 + nightCool,
        candidates: [
          { kind: 'snow', intensity: 'light', weight: 24 },
          { kind: 'windy', intensity: 'moderate', weight: 24 },
          { kind: 'cloudy', intensity: 'moderate', weight: 22 },
          { kind: 'clear', intensity: 'light', weight: 20 },
          { kind: 'hail', intensity: 'light', weight: 10 },
        ],
      };
    case 'desert':
      return {
        baseTempC: 31 + nightCool * 1.4,
        candidates: [
          { kind: 'clear', intensity: 'moderate', weight: 52 },
          { kind: 'windy', intensity: 'moderate', weight: 26 },
          { kind: 'windy', intensity: 'heavy', weight: 10 },
          { kind: 'cloudy', intensity: 'light', weight: 12 },
        ],
      };
    case 'cold_desert':
      return {
        baseTempC: 14 + nightCool * 1.2,
        candidates: [
          { kind: 'clear', intensity: 'moderate', weight: 40 },
          { kind: 'windy', intensity: 'moderate', weight: 30 },
          { kind: 'cloudy', intensity: 'light', weight: 20 },
          { kind: 'snow', intensity: 'light', weight: 10 },
        ],
      };
    case 'volcanic_caldera':
      return {
        baseTempC: 33 + nightCool * 0.6,
        candidates: [
          { kind: 'clear', intensity: 'heavy', weight: 40 },
          { kind: 'cloudy', intensity: 'heavy', weight: 26 },
          { kind: 'windy', intensity: 'moderate', weight: 18 },
          { kind: 'storm', intensity: 'moderate', weight: 16 },
        ],
      };
    case 'tropical_rainforest':
      return {
        baseTempC: 27 + nightCool * 0.5,
        candidates: [
          { kind: 'rain', intensity: 'moderate', weight: 32 },
          { kind: 'rain', intensity: 'heavy', weight: 16 },
          { kind: 'storm', intensity: 'moderate', weight: 16 },
          { kind: 'cloudy', intensity: 'moderate', weight: 18 },
          { kind: 'clear', intensity: 'light', weight: 18 },
        ],
      };
    case 'deep_ocean':
    case 'shallow_ocean':
    case 'beach':
      return {
        baseTempC: 22 + nightCool * 0.6,
        candidates: [
          { kind: 'clear', intensity: 'moderate', weight: 30 },
          { kind: 'windy', intensity: 'moderate', weight: 24 },
          { kind: 'rain', intensity: 'moderate', weight: 22 },
          { kind: 'storm', intensity: 'moderate', weight: 14 },
          { kind: 'cloudy', intensity: 'light', weight: 10 },
        ],
      };
    case 'river':
    case 'inland_lake':
      return {
        baseTempC: 20 + nightCool * 0.8,
        candidates: [
          { kind: 'clear', intensity: 'moderate', weight: 30 },
          { kind: 'cloudy', intensity: 'light', weight: 22 },
          { kind: 'rain', intensity: 'moderate', weight: 26 },
          { kind: 'storm', intensity: 'light', weight: 12 },
          { kind: 'windy', intensity: 'light', weight: 10 },
        ],
      };
    case 'savanna':
      return {
        baseTempC: 26 + nightCool,
        candidates: [
          { kind: 'clear', intensity: 'moderate', weight: 46 },
          { kind: 'windy', intensity: 'moderate', weight: 22 },
          { kind: 'cloudy', intensity: 'light', weight: 18 },
          { kind: 'storm', intensity: 'light', weight: 14 },
        ],
      };
    case 'alpine_rock':
      return {
        baseTempC: 8 + nightCool,
        candidates: [
          { kind: 'windy', intensity: 'moderate', weight: 30 },
          { kind: 'cloudy', intensity: 'moderate', weight: 24 },
          { kind: 'clear', intensity: 'light', weight: 22 },
          { kind: 'snow', intensity: 'light', weight: 14 },
          { kind: 'storm', intensity: 'light', weight: 10 },
        ],
      };
    case 'taiga':
      return {
        baseTempC: 7 + nightCool,
        candidates: [
          { kind: 'cloudy', intensity: 'moderate', weight: 26 },
          { kind: 'clear', intensity: 'light', weight: 26 },
          { kind: 'rain', intensity: 'light', weight: 20 },
          { kind: 'snow', intensity: 'light', weight: 16 },
          { kind: 'windy', intensity: 'light', weight: 12 },
        ],
      };
    default:
      // temperate_forest / temperate_grassland
      return {
        baseTempC: 19 + nightCool,
        candidates: [
          { kind: 'clear', intensity: 'moderate', weight: 34 },
          { kind: 'cloudy', intensity: 'light', weight: 20 },
          { kind: 'rain', intensity: 'moderate', weight: 22 },
          { kind: 'windy', intensity: 'moderate', weight: 12 },
          { kind: 'storm', intensity: 'moderate', weight: 12 },
        ],
      };
  }
}

function buildWeatherChangeBanner(kind: WeatherKind, intensity: WeatherIntensity, locationLabel: string): string {
  switch (kind) {
    case 'rain':
      return intensity === 'heavy'
        ? `🌧️ ${locationLabel}乌云翻涌，下起倾盆大雨！水系与草系野生宝可梦变得异常活跃！`
        : `🌦️ ${locationLabel}飘起细雨，水系与林间宝可梦纷纷现身！`;
    case 'storm':
      return `⛈️ ${locationLabel}雷云聚集、电闪雷鸣！电系与乘风宝可梦正被雷暴吸引而来！`;
    case 'snow':
      return `❄️ ${locationLabel}寒流来袭，飘落漫天雪花！冰系宝可梦开始在原野游弋！`;
    case 'hail':
      return `🧊 ${locationLabel}骤降冰雹！严寒吸引冰系与强韧宝可梦现身！`;
    case 'windy':
      return `💨 ${locationLabel}山风骤起！飞行系与龙系宝可梦乘风掠过原野！`;
    case 'cloudy':
      return `☁️ ${locationLabel}云层渐厚，柔和天色让幽灵、超能与格斗宝可梦蠢蠢欲动！`;
    default:
      return `☀️ ${locationLabel}云开雾散、暖阳重现，火系与草系宝可梦沐浴日光而出！`;
  }
}

/**
 * Resolves the active dynamic weather for Random Adventure World at `elapsedSec` and `physicalBiome`.
 * Deterministic per `(seedKey, slotIndex)` while gently avoiding repeating the exact same weather twice in a row.
 */
export function resolveRogueDynamicWeather3D(params: {
  seedKey: string;
  elapsedSec: number;
  physicalBiome: RoguePhysicalBiomeId;
  phase: DayNightPhase;
  locationLabel: string;
  prevKind?: WeatherKind;
  manualTempC?: number;
}): RogueWeatherSlotResult {
  const { seedKey, elapsedSec, physicalBiome, phase, locationLabel, prevKind, manualTempC } = params;
  const slotIndex = Math.max(0, Math.floor(Math.max(0, elapsedSec) / ROGUE_WEATHER_CYCLE_REAL_SEC));
  const { baseTempC, candidates } = getBiomeWeatherTable(physicalBiome, phase);

  // Slot 0 starts welcoming (usually Clear / Light Cloudy / biome signature) so runs begin readable!
  let picked: WeightedWeatherCandidate;
  if (slotIndex === 0) {
    const clearOpt = candidates.find((c) => c.kind === 'clear');
    const snowOpt = candidates.find((c) => c.kind === 'snow');
    picked =
      (physicalBiome === 'polar_ice' || physicalBiome === 'alpine_snow') && snowOpt
        ? snowOpt
        : clearOpt ?? candidates[0];
  } else {
    // Reduce weight of the previous weather kind slightly so weather noticeably rotates!
    const adjusted = candidates.map((c) => ({
      ...c,
      weight: prevKind && c.kind === prevKind ? Math.max(4, Math.round(c.weight * 0.35)) : c.weight,
    }));
    const total = adjusted.reduce((acc, c) => acc + c.weight, 0);
    let r = seededUnit(seedKey, slotIndex * 97 + physicalBiome.length * 13) * total;
    picked = adjusted[adjusted.length - 1];
    for (const c of adjusted) {
      r -= c.weight;
      if (r <= 0) {
        picked = c;
        break;
      }
    }
  }

  const tempJitter = Math.round((seededUnit(seedKey, slotIndex * 31 + 7) - 0.5) * 4);
  const weatherTempShift =
    picked.kind === 'snow' || picked.kind === 'hail'
      ? -5
      : picked.kind === 'rain' || picked.kind === 'storm'
        ? -3
        : picked.kind === 'clear'
          ? 2
          : 0;
  const finalTempC =
    manualTempC !== undefined
      ? manualTempC
      : Math.round(baseTempC + weatherTempShift + tempJitter);
  const windKmh =
    picked.kind === 'storm'
      ? 36
      : picked.kind === 'windy'
        ? picked.intensity === 'heavy'
          ? 48
          : 34
        : picked.kind === 'rain' || picked.kind === 'snow'
          ? 18
          : 9;

  const info = buildWeatherInfo(
    picked.kind,
    finalTempC,
    windKmh,
    'fallback',
    locationLabel,
    picked.kind === 'clear' ? 'moderate' : picked.intensity,
  );

  return {
    slotIndex,
    info,
    changeBanner: buildWeatherChangeBanner(picked.kind, picked.intensity, locationLabel),
  };
}
