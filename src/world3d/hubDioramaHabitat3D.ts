import type { SpeciesId } from '../types/pet';
import type { BiomeId } from '../data/worldTextures3D';
import { urbanGroundWeight, type UrbanRegion } from './urbanGround3D';

export type HubDioramaHabitatId =
  | 'urban_core'
  | 'urban_park'
  | 'suburb_edge'
  | 'coastal_water'
  | 'rocky_desert'
  | 'sky_glacier'
  | 'cinnabar_isle'
  | 'verdant_forest';

export interface HubFlybyTemplate {
  sp: SpeciesId;
  stg: 'baby' | 'teen' | 'adult';
  sc: number;
  laneZ: number;
  dirX: number;
  dirZ: number;
  alt: number;
  spd: number;
}

export interface HubDioramaHabitatProfile {
  id: HubDioramaHabitatId;
  /** Wild Pokémon strolling along open roads/paths (0 inside modern cities). */
  roadStrollCount: number;
  /** Wild Pokémon peacefully grazing nearby (0 on concrete downtown streets; small count in parks). */
  meadowGrazeCount: number;
  /** Subtle city-adapted companion/stray critters near sidewalk edges (at most 1 in dense downtown). */
  urbanStrayCount: number;
  /** Burrowing Diglett / Dugtrio popping out of natural soil or sand (0 on concrete or ice). */
  burrowCount: number;
  /** Maximum aquatic Pokémon spawned in real nearby lakes/rivers/coasts. */
  aquaticMaxCount: number;
  /** Habitat-appropriate sky flybys (altitude respects skyscrapers in urban areas). */
  flybys: HubFlybyTemplate[];
  /** Preferred species matching this location's real ecological character. */
  preferredSpecies: SpeciesId[];
  /** Whether meadow grazers should prefer keeping close to a park lawn / dry green ground. */
  preferParkBounds: boolean;
  /** Optional bounding park rectangle when standing inside an urban park. */
  parkBounds?: { x: number; z: number; halfW: number; halfD: number };
}

export interface HubHabitatProbeInput {
  anchorX: number;
  anchorZ: number;
  biome: BiomeId;
  realElevationM: number;
  nearbyWaterCount: number;
  urbanRegions: readonly UrbanRegion[];
  insideTownSafeZone: boolean;
}

const URBAN_STRAY_SPECIES: SpeciesId[] = ['pidgey', 'meowth', 'pikachu', 'eevee'];
const URBAN_PARK_SPECIES: SpeciesId[] = ['pikachu', 'eevee', 'bulbasaur', 'jigglypuff', 'oddish', 'clefairy', 'pidgey'];
const COASTAL_SPECIES: SpeciesId[] = ['squirtle', 'psyduck', 'slowpoke', 'krabby', 'poliwag', 'staryu', 'pidgey', 'pikachu'];
const DESERT_SPECIES: SpeciesId[] = ['sandshrew', 'geodude', 'cubone', 'rhyhorn', 'ponyta', 'growlithe', 'vulpix', 'charmander', 'ekans'];
const GLACIER_SPECIES: SpeciesId[] = ['vulpix', 'seel', 'lapras', 'shellder', 'clefairy', 'jynx', 'dratini', 'abra', 'porygon'];
const VOLCANIC_SPECIES: SpeciesId[] = ['charmander', 'vulpix', 'growlithe', 'ponyta', 'magmar', 'rhyhorn', 'flareon', 'gastly'];
const FOREST_SPECIES: SpeciesId[] = ['bulbasaur', 'pikachu', 'eevee', 'oddish', 'pidgey', 'caterpie', 'jigglypuff', 'bellsprout', 'clefairy', 'scyther'];

function findContainingUrbanPark(
  regions: readonly UrbanRegion[],
  x: number,
  z: number,
): { x: number; z: number; halfW: number; halfD: number } | undefined {
  for (const r of regions) {
    for (const p of r.parks) {
      if (Math.abs(x - p.x) <= p.halfW + 4 && Math.abs(z - p.z) <= p.halfD + 4) {
        return p;
      }
    }
  }
  return undefined;
}

/**
 * Classifies the player's current 3D world location into an authentic ecological habitat
 * so the Hub diorama mirrors local geography:
 * - Dense urban streets show minimal wild Pokémon (letting taxis, citizens, streetlights & your squad shine).
 * - Urban parks host a few friendly park Pokémon.
 * - Suburbs, coasts, deserts, alpine snowfields, volcanoes, and countryside forests each showcase matching native wildlife.
 */
export function classifyHubDioramaHabitat3D(input: HubHabitatProbeInput): HubDioramaHabitatProfile {
  const { anchorX, anchorZ, biome, realElevationM, nearbyWaterCount, urbanRegions, insideTownSafeZone } = input;
  const park = findContainingUrbanPark(urbanRegions, anchorX, anchorZ);
  if (park) {
    return {
      id: 'urban_park',
      roadStrollCount: 0,
      meadowGrazeCount: 3,
      urbanStrayCount: 0,
      burrowCount: 0,
      aquaticMaxCount: nearbyWaterCount > 0 ? 1 : 0,
      flybys: [
        { sp: 'pidgey', stg: 'baby', sc: 1.9, laneZ: -18, dirX: 0.94, dirZ: 0.34, alt: 22.0, spd: 5.2 },
      ],
      preferredSpecies: URBAN_PARK_SPECIES,
      preferParkBounds: true,
      parkBounds: park,
    };
  }

  const urbanW = urbanRegions.length > 0 ? urbanGroundWeight([...urbanRegions], anchorX, anchorZ) : 0;
  const isDenseUrban = urbanW > 0.22 || insideTownSafeZone;
  if (isDenseUrban) {
    return {
      id: 'urban_core',
      roadStrollCount: 0,
      meadowGrazeCount: 0,
      urbanStrayCount: 1,
      burrowCount: 0,
      aquaticMaxCount: nearbyWaterCount >= 3 ? 1 : 0,
      // Single high-altitude urban bird soaring cleanly above office towers — never low-flying dragons clipping buildings!
      flybys: [
        { sp: 'pidgey', stg: 'baby', sc: 1.85, laneZ: -26, dirX: 0.95, dirZ: -0.31, alt: 28.0, spd: 5.6 },
      ],
      preferredSpecies: URBAN_STRAY_SPECIES,
      preferParkBounds: false,
    };
  }

  const isSuburbEdge = urbanRegions.some(
    (r) => Math.hypot(anchorX - r.x, anchorZ - r.z) <= r.treeExclusionRadius + 85,
  );
  if (isSuburbEdge) {
    return {
      id: 'suburb_edge',
      roadStrollCount: 2,
      meadowGrazeCount: 2,
      urbanStrayCount: 0,
      burrowCount: 1,
      aquaticMaxCount: nearbyWaterCount > 0 ? 2 : 0,
      flybys: [
        { sp: 'pidgey', stg: 'teen', sc: 2.35, laneZ: -22, dirX: 0.92, dirZ: 0.39, alt: 17.5, spd: 5.5 },
      ],
      preferredSpecies: FOREST_SPECIES,
      preferParkBounds: false,
    };
  }

  if (biome === 'cinnabar_isle') {
    return {
      id: 'cinnabar_isle',
      roadStrollCount: 2,
      meadowGrazeCount: 4,
      urbanStrayCount: 0,
      burrowCount: 1,
      aquaticMaxCount: 0,
      flybys: [
        { sp: 'charmander', stg: 'adult', sc: 4.8, laneZ: -20, dirX: 0.96, dirZ: 0.28, alt: 12.0, spd: 5.8 },
        { sp: 'aerodactyl', stg: 'adult', sc: 4.2, laneZ: -32, dirX: -0.92, dirZ: 0.39, alt: 15.0, spd: 6.4 },
      ],
      preferredSpecies: VOLCANIC_SPECIES,
      preferParkBounds: false,
    };
  }

  if (biome === 'sky_glacier' || realElevationM >= 1400) {
    return {
      id: 'sky_glacier',
      roadStrollCount: 1,
      meadowGrazeCount: 4,
      urbanStrayCount: 0,
      burrowCount: 0,
      aquaticMaxCount: nearbyWaterCount > 0 ? 2 : 0,
      flybys: [
        { sp: 'dratini', stg: 'adult', sc: 5.2, laneZ: -28, dirX: -0.94, dirZ: 0.34, alt: 14.5, spd: 6.2 },
        { sp: 'aerodactyl', stg: 'adult', sc: 4.0, laneZ: -18, dirX: 0.9, dirZ: -0.43, alt: 16.5, spd: 6.0 },
      ],
      preferredSpecies: GLACIER_SPECIES,
      preferParkBounds: false,
    };
  }

  if (biome === 'rocky_desert') {
    return {
      id: 'rocky_desert',
      roadStrollCount: 2,
      meadowGrazeCount: 3,
      urbanStrayCount: 0,
      burrowCount: 4,
      aquaticMaxCount: nearbyWaterCount >= 2 ? 1 : 0,
      flybys: [
        { sp: 'charmander', stg: 'adult', sc: 4.9, laneZ: -24, dirX: 0.95, dirZ: 0.31, alt: 13.0, spd: 5.9 },
      ],
      preferredSpecies: DESERT_SPECIES,
      preferParkBounds: false,
    };
  }

  if (biome === 'storm_coast' || nearbyWaterCount >= 6) {
    return {
      id: 'coastal_water',
      roadStrollCount: 1,
      meadowGrazeCount: 3,
      urbanStrayCount: 0,
      burrowCount: 0,
      aquaticMaxCount: 4,
      flybys: [
        { sp: 'dratini', stg: 'adult', sc: 5.1, laneZ: -28, dirX: -0.94, dirZ: 0.34, alt: 13.0, spd: 6.1 },
        { sp: 'pidgey', stg: 'adult', sc: 2.9, laneZ: -16, dirX: 0.91, dirZ: -0.41, alt: 10.5, spd: 5.4 },
      ],
      preferredSpecies: COASTAL_SPECIES,
      preferParkBounds: false,
    };
  }

  return {
    id: 'verdant_forest',
    roadStrollCount: 3,
    meadowGrazeCount: 5,
    urbanStrayCount: 0,
    burrowCount: 3,
    aquaticMaxCount: nearbyWaterCount > 0 ? 3 : 0,
    flybys: [
      { sp: 'charmander', stg: 'adult', sc: 4.9, laneZ: -22, dirX: 0.96, dirZ: 0.28, alt: 11.5, spd: 5.8 },
      { sp: 'dratini', stg: 'adult', sc: 5.3, laneZ: -32, dirX: -0.94, dirZ: 0.34, alt: 14.0, spd: 6.3 },
    ],
    preferredSpecies: FOREST_SPECIES,
    preferParkBounds: false,
  };
}

/**
 * Selects species that match BOTH the local region's native wildPool and the immediate habitat
 * (e.g., snow species in alpine areas, coastal species by water, tiny urban critters in cities).
 */
export function selectHabitatSpeciesPool(
  profile: HubDioramaHabitatProfile,
  regionalWildPool: readonly SpeciesId[],
): SpeciesId[] {
  const regionalSet = new Set(regionalWildPool);
  const intersection = profile.preferredSpecies.filter((sp) => regionalSet.has(sp));
  if (intersection.length >= 2) {
    return intersection;
  }
  if (profile.id === 'urban_core' || profile.id === 'urban_park') {
    return [...new Set([...intersection, ...profile.preferredSpecies])];
  }
  if (intersection.length === 1) {
    return [...new Set([...intersection, ...profile.preferredSpecies.slice(0, 4)])];
  }
  if (profile.id === 'verdant_forest' || profile.id === 'suburb_edge') {
    return regionalWildPool.length > 0 ? [...regionalWildPool] : [...profile.preferredSpecies];
  }
  return [...profile.preferredSpecies];
}
