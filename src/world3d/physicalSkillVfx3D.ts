import * as THREE from 'three';
import type { PokemonType18, SurvivorSkillMeta } from '../data/survivorsTactics';
import { PARTICLE_KIND, type PhysicalParticleField3D } from './physicalParticleField3D';
import { tagSceneCategory3D } from './pixelStylePipeline3D';

/**
 * Unified Cinematic Physical 3D Skill VFX Engine (`physicalSkillVfx3D`):
 *
 * Shared 1:1 between the Main 3D Open-World Game (`Survivors3DArena.tsx`) and the
 * Standalone Combat Lab Demo (`combatDestructionShowcase.ts`) so EVERY real Pokémon
 * move renders with authentic multi-stage 3D physical structures, terrain-hugging
 * motion curves, continuous physical particle emission, pooled dynamic PointLights
 * (zero shader recompiles!), and tactile camera-shake impulses — replacing single-mesh
 * cylinders, 1px lines, flat rings, and placeholder orbs forever.
 */

export type PhysicalSkillVfxArchetype =
  | 'fire_jet'
  | 'water_jet'
  | 'surf_wave'
  | 'ice_spears'
  | 'lightning_strike'
  | 'tectonic_quake'
  | 'rock_slide'
  | 'stone_edge'
  | 'gale_stream'
  | 'wind_vortex'
  | 'draco_meteor'
  | 'kinetic_strike'
  | 'psychic_telekinesis'
  | 'energy_beam';

export interface CastMoveVfxParams {
  skill?: Pick<SurvivorSkillMeta, 'id' | 'pokemonType' | 'behavior' | 'hex' | 'rawPower' | 'powerMult'>;
  skillType?: PokemonType18;
  skillId?: string;
  from: THREE.Vector3;
  to: THREE.Vector3;
  heavy?: boolean;
  areaMult?: number;
  biome?: string;
}

export interface PhysicalSkillVfx3D {
  castMoveVfx: (params: CastMoveVfxParams) => PhysicalSkillVfxArchetype;
  tick: (dt: number, camera?: THREE.Camera) => void;
  /** Returns and resets the accumulated camera-shake magnitude (0..1) for this frame */
  consumeCameraShake: () => number;
  getActiveCount: () => number;
  clearAll: () => void;
  dispose: () => void;
}

interface VfxActor {
  archetype: PhysicalSkillVfxArchetype;
  group: THREE.Group;
  age: number;
  duration: number;
  materials: THREE.Material[];
  lightIndex: number;
  update: (dt: number, age: number, progress: number) => void;
}

const MAX_ACTIVE_ACTORS = 18;
const POOLED_LIGHT_COUNT = 3;

const UP_VEC = new THREE.Vector3(0, 1, 0);
const TMP_A = new THREE.Vector3();
const TMP_B = new THREE.Vector3();
const TMP_DIR = new THREE.Vector3();
const TMP_MID = new THREE.Vector3();
const TMP_QUAT = new THREE.Quaternion();

const TYPE_VFX_PALETTE: Record<PokemonType18, [number, number, number]> = {
  fire: [0xfff4bd, 0xff7722, 0xc82808],
  water: [0xdcf7ff, 0x38bdf8, 0x1864ab],
  ice: [0xe8fbff, 0x7ce8ff, 0x3b8fd8],
  electric: [0xffffff, 0xffe438, 0x62e6ff],
  grass: [0xeeff9e, 0x69db4c, 0x2b8a3e],
  rock: [0xc8b9a6, 0x8d7e70, 0x5c524a],
  ground: [0xd8ad6e, 0x996d3f, 0x5c4228],
  flying: [0xf4fbff, 0xa8dcfa, 0x64a8d8],
  psychic: [0xffdbff, 0xe05cff, 0x7c3aed],
  fighting: [0xfff0c4, 0xff7b36, 0xc93b1e],
  dragon: [0xffd080, 0xff5a28, 0x7c4dff],
  steel: [0xf4f9ff, 0x9ab4cc, 0x55687a],
  poison: [0xf0b8ff, 0xb84ce0, 0x5f2585],
  dark: [0xd888c8, 0x6a3d8a, 0x261a32],
  ghost: [0xd8c4ff, 0x8654d8, 0x45287a],
  fairy: [0xfff0fa, 0xff8cd6, 0xd85aa8],
  bug: [0xf2ffa8, 0xa0d836, 0x568222],
  normal: [0xffffff, 0xe4dcc8, 0xa89f8c],
  stellar: [0xffffff, 0x8be8ff, 0xa466ff],
};

/** Maps any real Pokémon move (`SURVIVOR_SKILLS` metadata or type) to its authentic physical 3D VFX archetype. */
export function resolveSkillVfxArchetype3D(params: {
  skillId?: string;
  skillType?: PokemonType18;
  behavior?: string;
}): PhysicalSkillVfxArchetype {
  const id = (params.skillId ?? '').toLowerCase();
  const type = params.skillType ?? 'normal';
  const beh = params.behavior ?? '';

  if (id === 'surf' || id === 'muddy_water' || id === 'liquidation' || id === 'wave_crash' || id === 'razor_shell') {
    return 'surf_wave';
  }
  if (id === 'stone_edge' || id === 'rock_wrecker' || id === 'diamond_storm' || id === 'accelerock') {
    return 'stone_edge';
  }
  if (id === 'rock_slide' || id === 'rock_throw' || id === 'rock_blast' || id === 'ancient_power') {
    return 'rock_slide';
  }
  if (id === 'earthquake' || id === 'fissure' || id === 'bulldoze' || id === 'magnitude' || id === 'earth_power' || id === 'precipice_blades' || id === 'high_horsepower') {
    return 'tectonic_quake';
  }
  if (id === 'draco_meteor' || id === 'dragon_pulse' || id === 'outrage' || id === 'meteor_mash' || id === 'spacial_rend') {
    return 'draco_meteor';
  }
  if (id === 'thunderbolt' || id === 'thunder' || id === 'volt_tackle' || id === 'discharge' || id === 'wild_charge' || id === 'zap_cannon' || beh === 'sky_bolt') {
    return 'lightning_strike';
  }
  if (id === 'ice_beam' || id === 'blizzard' || id === 'icicle_crash' || id === 'freeze_dry' || id === 'sheer_cold' || id === 'glaciate') {
    return 'ice_spears';
  }
  if (id === 'flamethrower' || id === 'fire_blast' || id === 'heat_wave' || id === 'sacred_fire' || id === 'eruption' || id === 'ember' || id === 'overheat') {
    return 'fire_jet';
  }
  if (id === 'hydro_pump' || id === 'water_pulse' || id === 'scald' || id === 'water_gun' || id === 'bubble_beam' || id === 'origin_pulse') {
    return 'water_jet';
  }
  if (id === 'twister' || id === 'whirlwind' || id === 'sparkly_swirl' || id === 'magma_storm') {
    return 'wind_vortex';
  }
  if (id === 'hurricane' || id === 'air_slash' || id === 'gust' || id === 'brave_bird' || id === 'aeroblast' || id === 'tailwind' || id === 'ominous_wind') {
    return 'gale_stream';
  }
  if (id === 'close_combat' || id === 'brick_break' || id === 'mach_punch' || id === 'rock_smash' || id === 'cross_chop' || id === 'aura_sphere' || id === 'focus_blast') {
    return 'kinetic_strike';
  }
  if (id === 'psychic_nova' || id === 'psychic' || id === 'psyshock' || id === 'future_sight' || id === 'psystrike' || id === 'confusion') {
    return 'psychic_telekinesis';
  }
  if (id === 'flash_cannon' || id === 'solar_beam' || id === 'hyper_beam' || id === 'moonblast' || id === 'shadow_ball' || id === 'sludge_bomb' || id === 'energy_ball') {
    return 'energy_beam';
  }

  // Fallback purely by authentic Pokémon type (100% coverage across all 900+ national moves!)
  switch (type) {
    case 'fire':
      return 'fire_jet';
    case 'water':
      return beh === 'quake_ring' || beh === 'nova_ring' ? 'surf_wave' : 'water_jet';
    case 'ice':
      return 'ice_spears';
    case 'electric':
      return 'lightning_strike';
    case 'ground':
      return 'tectonic_quake';
    case 'rock':
      return beh === 'meteor_drop' ? 'rock_slide' : 'stone_edge';
    case 'flying':
      return 'gale_stream';
    case 'dragon':
      return 'draco_meteor';
    case 'fighting':
      return 'kinetic_strike';
    case 'psychic':
      return 'psychic_telekinesis';
    default:
      return 'energy_beam';
  }
}

function orientSegmentBetween(mesh: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, radius: number) {
  TMP_DIR.subVectors(b, a);
  const len = Math.max(0.02, TMP_DIR.length());
  TMP_MID.addVectors(a, b).multiplyScalar(0.5);
  mesh.position.copy(TMP_MID);
  TMP_DIR.multiplyScalar(1 / len);
  TMP_QUAT.setFromUnitVectors(UP_VEC, TMP_DIR);
  mesh.quaternion.copy(TMP_QUAT);
  mesh.scale.set(radius, len, radius);
}

function markNoGroundAndTag(obj: THREE.Object3D) {
  obj.traverse((child) => {
    child.userData.noGround = true;
  });
  tagSceneCategory3D(obj, 'vfx');
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const x = Math.max(0, Math.min(1, t)) - 1;
  return 1 + c3 * x * x * x + c1 * x * x;
}

function easeOutCubic(t: number): number {
  const u = 1 - Math.max(0, Math.min(1, t));
  return 1 - u * u * u;
}

export function createPhysicalSkillVfx3D(
  root: THREE.Object3D,
  particles: PhysicalParticleField3D,
  getTerrainHeight: (wx: number, wz: number) => number,
): PhysicalSkillVfx3D {
  // Shared low-poly faceted geometries (zero per-cast geometry allocation!)
  const unitCylGeo = new THREE.CylinderGeometry(1, 1, 1, 7, 1, false);
  const taperedCylGeo = new THREE.CylinderGeometry(0.55, 1.0, 1, 7, 1, false);
  const spikeGeo = new THREE.ConeGeometry(0.46, 1.0, 5, 1);
  spikeGeo.translate(0, 0.5, 0); // Base sits flush at y=0 for ground eruptions!
  const rockSlabGeo = new THREE.DodecahedronGeometry(0.58, 0);
  const billowGeo = new THREE.DodecahedronGeometry(0.52, 0);
  const meteorGeo = new THREE.IcosahedronGeometry(0.72, 1);
  const waveCrestGeo = new THREE.CylinderGeometry(0.36, 0.88, 1.15, 6, 1, false);
  waveCrestGeo.rotateZ(Math.PI * 0.5); // Horizontal rolling crest barrel!
  const ringArcGeo = new THREE.TorusGeometry(1.0, 0.13, 5, 16);
  ringArcGeo.rotateX(Math.PI * 0.5);
  const slashGeo = new THREE.ConeGeometry(0.18, 2.2, 4, 1);

  const sharedGeos = [
    unitCylGeo,
    taperedCylGeo,
    spikeGeo,
    rockSlabGeo,
    billowGeo,
    meteorGeo,
    waveCrestGeo,
    ringArcGeo,
    slashGeo,
  ];

  // Pooled dynamic PointLights so lighting flashes NEVER trigger WebGL shader recompiles!
  const lights: THREE.PointLight[] = [];
  const lightOwners: (VfxActor | null)[] = [];
  for (let i = 0; i < POOLED_LIGHT_COUNT; i++) {
    const pl = new THREE.PointLight(0xffffff, 0, 16, 1.6);
    pl.castShadow = false;
    pl.position.set(0, -100, 0);
    pl.userData.noGround = true;
    root.add(pl);
    lights.push(pl);
    lightOwners.push(null);
  }

  let nextLightSlot = 0;
  let pendingShake = 0;
  const actors: VfxActor[] = [];

  const addShake = (amount: number) => {
    pendingShake = Math.min(1.0, Math.max(pendingShake, amount));
  };

  const claimLight = (actor: VfxActor, colorHex: number, distance = 16): number => {
    let slot = lightOwners.findIndex((o) => o === null);
    if (slot < 0) {
      slot = nextLightSlot;
      nextLightSlot = (nextLightSlot + 1) % POOLED_LIGHT_COUNT;
    }
    lightOwners[slot] = actor;
    lights[slot].color.setHex(colorHex);
    lights[slot].distance = distance;
    return slot;
  };

  const releaseLight = (actor: VfxActor) => {
    if (actor.lightIndex >= 0 && lightOwners[actor.lightIndex] === actor) {
      lightOwners[actor.lightIndex] = null;
      lights[actor.lightIndex].intensity = 0;
      lights[actor.lightIndex].position.set(0, -100, 0);
    }
  };

  const destroyActorAt = (idx: number) => {
    const a = actors[idx];
    if (!a) return;
    releaseLight(a);
    root.remove(a.group);
    for (const m of a.materials) m.dispose();
    actors.splice(idx, 1);
  };

  const castMoveVfx: PhysicalSkillVfx3D['castMoveVfx'] = (params) => {
    const skill = params.skill;
    const skillType: PokemonType18 = skill?.pokemonType ?? params.skillType ?? 'normal';
    const skillId = skill?.id ?? params.skillId ?? '';
    const archetype = resolveSkillVfxArchetype3D({
      skillId,
      skillType,
      behavior: skill?.behavior,
    });

    while (actors.length >= MAX_ACTIVE_ACTORS) {
      destroyActorAt(0);
    }

    const from = params.from.clone();
    const to = params.to.clone();
    const heavy = Boolean(params.heavy);
    // Support wide dynamic scale multipliers (up to 2.8x for cataclysmic / charged moves!)
    const scaleBoost = (heavy ? 1.16 : 1.0) * Math.max(0.6, Math.min(2.8, params.areaMult ?? 1.0));
    const [colBright, colMid, colDeep] = TYPE_VFX_PALETTE[skillType] ?? TYPE_VFX_PALETTE.normal;
    const accentHex = skill?.hex ?? colMid;

    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const horizDist = Math.max(1.4, Math.hypot(dx, dz));
    const dirX = dx / horizDist;
    const dirZ = dz / horizDist;
    const perpX = -dirZ;
    const perpZ = dirX;
    const yaw = Math.atan2(dirX, dirZ);
    const groundAtTo = getTerrainHeight(to.x, to.z);

    const group = new THREE.Group();
    group.name = `PhysicalSkillVfx_${archetype}`;
    const materials: THREE.Material[] = [];

    const makeBasicMat = (
      color: number,
      opacity = 1.0,
      additive = false,
    ): THREE.MeshBasicMaterial => {
      const m = new THREE.MeshBasicMaterial({
        color,
        transparent: opacity < 0.99 || additive,
        opacity,
        depthWrite: !additive && opacity >= 0.95,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        side: THREE.DoubleSide,
      });
      materials.push(m);
      return m;
    };

    const makeLambertMat = (
      color: number,
      emissive = 0x000000,
      emissiveIntensity = 0,
      opacity = 1.0,
    ): THREE.MeshLambertMaterial => {
      const m = new THREE.MeshLambertMaterial({
        color,
        emissive,
        emissiveIntensity,
        transparent: opacity < 0.99,
        opacity,
        flatShading: true,
      });
      materials.push(m);
      return m;
    };

    let actor: VfxActor;

    // -------------------------------------------------------------------------
    // 1. FIRE JET — Continuous turbulent multi-temperature flame billows + ash
    // -------------------------------------------------------------------------
    if (archetype === 'fire_jet') {
      const duration = 0.82;
      const count = 18;
      const puffs: {
        mesh: THREE.Mesh;
        mat: THREE.MeshBasicMaterial;
        delay: number;
        travelDur: number;
        lat: number;
        rise: number;
        spin: number;
        baseR: number;
        tier: number;
      }[] = [];

      for (let i = 0; i < count; i++) {
        const tier = i % 4; // 0=white-hot core, 1=vivid orange, 2=crimson flame, 3=dark soot smoke
        const cHex =
          tier === 0 ? 0xfff3b8 : tier === 1 ? 0xff7b1c : tier === 2 ? 0xd92c08 : 0x382c2a;
        const mat = makeBasicMat(cHex, tier === 3 ? 0.72 : 0.92, tier <= 1);
        const mesh = new THREE.Mesh(billowGeo, mat);
        mesh.visible = false;
        group.add(mesh);
        puffs.push({
          mesh,
          mat,
          delay: (i / count) * 0.44,
          travelDur: 0.34 + (i % 3) * 0.05,
          lat: (((i * 73) % 19) / 18 - 0.5) * 1.45 * scaleBoost,
          rise: (tier === 3 ? 2.1 : 0.75 + (i % 4) * 0.35) * scaleBoost,
          spin: (i % 2 === 0 ? 1 : -1) * (4.5 + (i % 4) * 1.6),
          baseR: (tier === 0 ? 0.32 : tier === 3 ? 0.56 : 0.46) * scaleBoost,
          tier,
        });
      }

      let emitAcc = 0;
      actor = {
        archetype,
        group,
        age: 0,
        duration,
        materials,
        lightIndex: -1,
        update: (dt, age, p) => {
          emitAcc += dt;
          if (age < 0.58 && emitAcc >= 0.045) {
            emitAcc = 0;
            const streamT = Math.min(1, age / 0.36);
            const ex = from.x + dx * streamT * 0.22;
            const ez = from.z + dz * streamT * 0.22;
            particles.spawnBurst({
              x: ex,
              y: from.y + 0.15,
              z: ez,
              kind: PARTICLE_KIND.FIRE,
              count: 8,
              speedMin: Math.max(8, horizDist * 1.35),
              speedMax: Math.max(12, horizDist * 2.05),
              dirX,
              dirY: 0.06,
              dirZ,
              upBias: 1.5,
              spread: 0.32 * scaleBoost,
              radiusMin: 0.12,
              radiusMax: 0.24,
              lifeMin: 0.48,
              lifeMax: 0.92,
              palette: [0xfff2b2, 0xff881e, 0xe83b0e],
            });
            if (age > 0.14) {
              particles.spawnBurst({
                x: to.x + (Math.random() - 0.5) * 1.3,
                y: groundAtTo + 0.45,
                z: to.z + (Math.random() - 0.5) * 1.3,
                kind: PARTICLE_KIND.STEAM,
                count: 4,
                speedMin: 0.8,
                speedMax: 2.2,
                upBias: 3.6,
                radiusMin: 0.18,
                radiusMax: 0.34,
                lifeMin: 0.65,
                lifeMax: 1.25,
                palette: [0x403430, 0x564640, 0x2c2424],
              });
            }
          }

          for (const pf of puffs) {
            const localT = (age - pf.delay) / pf.travelDur;
            if (localT < 0 || localT > 1) {
              pf.mesh.visible = false;
              continue;
            }
            pf.mesh.visible = true;
            const u = easeOutCubic(localT);
            const coneSpread = (0.2 + u * 1.05) * pf.lat;
            const wobble = Math.sin(age * 16 + pf.delay * 25) * 0.28 * u;
            const px = from.x + dx * u + perpX * (coneSpread + wobble);
            const pz = from.z + dz * u + perpZ * (coneSpread + wobble);
            const gy = getTerrainHeight(px, pz);
            const py = Math.max(gy + 0.25, THREE.MathUtils.lerp(from.y, to.y + 0.25, u) + Math.pow(u, 1.7) * pf.rise);
            pf.mesh.position.set(px, py, pz);
            const rad = pf.baseR * (0.45 + Math.sin(localT * Math.PI) * 1.25 + u * 0.55);
            pf.mesh.scale.set(rad, rad * (1.1 + u * 0.35), rad);
            pf.mesh.rotation.x += dt * pf.spin;
            pf.mesh.rotation.y += dt * pf.spin * 0.7;
            pf.mat.opacity = Math.max(0, (1 - localT * localT) * (pf.tier === 3 ? 0.68 : 0.94));
          }

          if (actor.lightIndex >= 0) {
            const pl = lights[actor.lightIndex];
            const front = Math.min(1, age / 0.32);
            const lx = THREE.MathUtils.lerp(from.x, to.x, front);
            const lz = THREE.MathUtils.lerp(from.z, to.z, front);
            pl.position.set(lx, getTerrainHeight(lx, lz) + 1.5, lz);
            const flicker = 0.75 + 0.25 * Math.sin(age * 46);
            pl.intensity = Math.max(0, (1 - p) * 4.8 * flicker * scaleBoost);
          }
        },
      };
      actor.lightIndex = claimLight(actor, 0xff7b24, 15);
    }

    // -------------------------------------------------------------------------
    // 2. WATER JET — Helical pressurized water stream + 8-petal splash crown
    // -------------------------------------------------------------------------
    else if (archetype === 'water_jet') {
      const duration = 0.78;
      const segCount = 14;
      const coreSegs: THREE.Mesh[] = [];
      const helixSegs: THREE.Mesh[] = [];
      const coreMat = makeBasicMat(0xb8f2ff, 0.92, true);
      const helixMat = makeLambertMat(0x1f8be8, 0x1a68b8, 0.35, 0.88);
      for (let i = 0; i < segCount; i++) {
        const cm = new THREE.Mesh(unitCylGeo, coreMat);
        cm.visible = false;
        group.add(cm);
        coreSegs.push(cm);

        const hm = new THREE.Mesh(taperedCylGeo, helixMat);
        hm.visible = false;
        group.add(hm);
        helixSegs.push(hm);
      }

      const crownCount = 8;
      const crownMat = makeBasicMat(0xdcf7ff, 0.88, false);
      const crownSpikes: { mesh: THREE.Mesh; ang: number; tilt: number }[] = [];
      for (let i = 0; i < crownCount; i++) {
        const ang = (i / crownCount) * Math.PI * 2 + 0.2;
        const m = new THREE.Mesh(spikeGeo, crownMat);
        m.visible = false;
        group.add(m);
        crownSpikes.push({ mesh: m, ang, tilt: 0.42 + (i % 2) * 0.2 });
      }

      let emitAcc = 0;
      actor = {
        archetype,
        group,
        age: 0,
        duration,
        materials,
        lightIndex: -1,
        update: (dt, age, p) => {
          const headT = Math.min(1, age / 0.22);
          const tailT = Math.max(0, (age - 0.36) / 0.34);

          for (let i = 0; i < segCount; i++) {
            const t0 = i / segCount;
            const t1 = (i + 1) / segCount;
            const visible = t1 <= headT + 0.04 && t0 >= tailT - 0.04;
            coreSegs[i].visible = visible;
            helixSegs[i].visible = visible;
            if (!visible) continue;

            const arc0 = Math.sin(t0 * Math.PI) * 0.72;
            const arc1 = Math.sin(t1 * Math.PI) * 0.72;
            TMP_A.set(from.x + dx * t0, THREE.MathUtils.lerp(from.y, to.y + 0.3, t0) + arc0, from.z + dz * t0);
            TMP_B.set(from.x + dx * t1, THREE.MathUtils.lerp(from.y, to.y + 0.3, t1) + arc1, from.z + dz * t1);
            const pulse = (0.17 + 0.06 * Math.sin(age * 28 - t0 * 14)) * scaleBoost;
            orientSegmentBetween(coreSegs[i], TMP_A, TMP_B, pulse);

            const spinA = t0 * 14 - age * 26;
            const spinB = t1 * 14 - age * 26;
            const hr = (0.28 + t0 * 0.22) * scaleBoost;
            const a2 = TMP_A.clone();
            const b2 = TMP_B.clone();
            a2.x += perpX * Math.cos(spinA) * hr;
            a2.y += Math.sin(spinA) * hr;
            a2.z += perpZ * Math.cos(spinA) * hr;
            b2.x += perpX * Math.cos(spinB) * hr;
            b2.y += Math.sin(spinB) * hr;
            b2.z += perpZ * Math.cos(spinB) * hr;
            orientSegmentBetween(helixSegs[i], a2, b2, 0.16 * scaleBoost);
          }

          const fade = Math.max(0, 1 - Math.pow(Math.max(0, (p - 0.55) / 0.45), 1.6));
          coreMat.opacity = 0.92 * fade;
          helixMat.opacity = 0.88 * fade;

          // Splash crown erupts when jet arrives at target!
          const impactT = Math.max(0, (age - 0.14) / 0.58);
          if (impactT > 0 && impactT < 1) {
            const grow = Math.sin(impactT * Math.PI);
            for (const sp of crownSpikes) {
              sp.mesh.visible = true;
              const spreadR = (0.45 + impactT * 1.45) * scaleBoost;
              const sx = to.x + Math.cos(sp.ang) * spreadR;
              const sz = to.z + Math.sin(sp.ang) * spreadR;
              const sy = getTerrainHeight(sx, sz);
              sp.mesh.position.set(sx, sy - 0.05, sz);
              sp.mesh.rotation.set(Math.sin(sp.ang) * sp.tilt, -sp.ang, -Math.cos(sp.ang) * sp.tilt);
              const h = (0.85 + grow * 1.55) * scaleBoost;
              sp.mesh.scale.set(0.45 * scaleBoost, h, 0.45 * scaleBoost);
            }
            crownMat.opacity = Math.max(0, (1 - impactT * impactT) * 0.88);
          } else {
            for (const sp of crownSpikes) sp.mesh.visible = false;
          }

          emitAcc += dt;
          if (age >= 0.1 && age <= 0.62 && emitAcc >= 0.05) {
            emitAcc = 0;
            particles.spawnBurst({
              x: to.x,
              y: groundAtTo + 0.45,
              z: to.z,
              kind: PARTICLE_KIND.WATER,
              count: 10,
              speedMin: 3.4,
              speedMax: 7.8,
              upBias: 4.2,
              spread: 1.5,
              radiusMin: 0.1,
              radiusMax: 0.2,
              lifeMin: 1.4,
              lifeMax: 2.8,
              palette: [0x228be6, 0x4dabf7, 0xb8f0ff, 0xffffff],
            });
          }

          if (actor.lightIndex >= 0) {
            const pl = lights[actor.lightIndex];
            pl.position.set(to.x, groundAtTo + 1.4, to.z);
            pl.intensity = Math.max(0, Math.sin(Math.min(1, age / 0.65) * Math.PI) * 2.6 * scaleBoost);
          }
        },
      };
      actor.lightIndex = claimLight(actor, 0x4cc9ff, 13);
    }

    // -------------------------------------------------------------------------
    // 3. SURF WAVE — Wide sculpted 7-segment 3D rolling wave crest hugging terrain
    // -------------------------------------------------------------------------
    else if (archetype === 'surf_wave') {
      const duration = 0.92;
      const segs = 7;
      const bodyMat = makeLambertMat(0x1b76c8, 0x104a88, 0.35, 0.92);
      const foamMat = makeBasicMat(0xeafaff, 0.92, false);
      const waveCols: { body: THREE.Mesh; foam: THREE.Mesh; latFrac: number }[] = [];

      for (let i = 0; i < segs; i++) {
        const latFrac = (i / (segs - 1)) * 2 - 1; // -1..+1
        const body = new THREE.Mesh(waveCrestGeo, bodyMat);
        const foam = new THREE.Mesh(billowGeo, foamMat);
        group.add(body);
        group.add(foam);
        waveCols.push({ body, foam, latFrac });
      }

      const travelStartX = from.x - dirX * 1.0;
      const travelStartZ = from.z - dirZ * 1.0;
      const travelLen = horizDist + 3.2;
      let emitAcc = 0;
      addShake(0.28);

      actor = {
        archetype,
        group,
        age: 0,
        duration,
        materials,
        lightIndex: -1,
        update: (dt, _age, p) => {
          const prog = easeOutCubic(Math.min(1, p * 1.08));
          const crestEnv = Math.sin(Math.min(1, p) * Math.PI);
          const waveWidth = 4.6 * scaleBoost;
          const cx = travelStartX + dirX * (travelLen * prog);
          const cz = travelStartZ + dirZ * (travelLen * prog);

          for (let i = 0; i < waveCols.length; i++) {
            const col = waveCols[i];
            const arch = 1 - col.latFrac * col.latFrac * 0.42;
            const curveBack = -col.latFrac * col.latFrac * 0.85;
            const sx = cx + perpX * (col.latFrac * waveWidth * 0.5) + dirX * curveBack;
            const sz = cz + perpZ * (col.latFrac * waveWidth * 0.5) + dirZ * curveBack;
            const sy = getTerrainHeight(sx, sz);
            const h = (0.45 + crestEnv * 1.95 * arch) * scaleBoost;

            col.body.position.set(sx, sy + h * 0.48, sz);
            col.body.rotation.set(0, yaw, 0);
            col.body.scale.set(0.95 * scaleBoost, h, (0.72 + crestEnv * 0.55) * scaleBoost);

            const curlFwd = 0.55 * scaleBoost;
            col.foam.position.set(sx + dirX * curlFwd, sy + h * 0.96, sz + dirZ * curlFwd);
            const fr = (0.38 + crestEnv * 0.42 * arch) * scaleBoost;
            col.foam.scale.set(fr * 1.35, fr * 0.78, fr);
            col.foam.rotation.x += dt * 7;
          }

          bodyMat.opacity = Math.max(0, (1 - Math.pow(Math.max(0, (p - 0.65) / 0.35), 1.5)) * 0.92);
          foamMat.opacity = Math.max(0, (1 - Math.pow(Math.max(0, (p - 0.6) / 0.4), 1.4)) * 0.95);

          emitAcc += dt;
          if (p < 0.82 && emitAcc >= 0.055) {
            emitAcc = 0;
            particles.spawnBurst({
              x: cx + (Math.random() - 0.5) * waveWidth * 0.65,
              y: getTerrainHeight(cx, cz) + 1.3,
              z: cz + (Math.random() - 0.5) * waveWidth * 0.65,
              kind: PARTICLE_KIND.WATER,
              count: 10,
              speedMin: 2.8,
              speedMax: 6.4,
              dirX,
              dirY: 0.35,
              dirZ,
              upBias: 2.8,
              spread: 1.2,
              radiusMin: 0.11,
              radiusMax: 0.22,
              lifeMin: 1.2,
              lifeMax: 2.4,
              palette: [0x228be6, 0x66d9e8, 0xe8fbff],
            });
          }

          if (actor.lightIndex >= 0) {
            lights[actor.lightIndex].position.set(cx, getTerrainHeight(cx, cz) + 1.8, cz);
            lights[actor.lightIndex].intensity = crestEnv * 2.8;
          }
        },
      };
      actor.lightIndex = claimLight(actor, 0x38bdf8, 14);
    }

    // -------------------------------------------------------------------------
    // 4. ICE SPEARS — Volumetric zigzag frost beam + 10 erupting 3D ice spikes!
    // -------------------------------------------------------------------------
    else if (archetype === 'ice_spears') {
      const duration = 0.96;
      const isBlizzard = skillId === 'blizzard';
      const beamSegs: THREE.Mesh[] = [];
      const beamHaloSegs: THREE.Mesh[] = [];
      const beamCoreMat = makeBasicMat(0xf0fdff, 0.95, true);
      const beamHaloMat = makeBasicMat(0x5edcff, 0.58, true);

      if (!isBlizzard) {
        const joints = 6;
        const pts: THREE.Vector3[] = [];
        for (let i = 0; i <= joints; i++) {
          const f = i / joints;
          const zig = i === 0 || i === joints ? 0 : (i % 2 === 0 ? 1 : -1) * 0.42;
          const vZig = i === 0 || i === joints ? 0 : Math.sin(i * 2.4) * 0.24;
          pts.push(
            new THREE.Vector3(
              from.x + dx * f + perpX * zig,
              THREE.MathUtils.lerp(from.y, to.y + 0.4, f) + vZig,
              from.z + dz * f + perpZ * zig,
            ),
          );
        }
        for (let i = 0; i < joints; i++) {
          const c = new THREE.Mesh(unitCylGeo, beamCoreMat);
          orientSegmentBetween(c, pts[i], pts[i + 1], 0.11 * scaleBoost);
          group.add(c);
          beamSegs.push(c);

          const h = new THREE.Mesh(unitCylGeo, beamHaloMat);
          orientSegmentBetween(h, pts[i], pts[i + 1], 0.26 * scaleBoost);
          group.add(h);
          beamHaloSegs.push(h);
        }
      }

      // Erupting 3D ground crystalline ice spears along the frost ridge!
      const spikeCount = isBlizzard ? 12 : 10;
      const outerIceMat = makeLambertMat(0x88eeff, 0x3ec8f2, 0.45, 0.9);
      const innerIceMat = makeBasicMat(0xeefdff, 0.82, true);
      const spears: {
        outer: THREE.Mesh;
        inner: THREE.Mesh;
        x: number;
        z: number;
        y: number;
        delay: number;
        maxH: number;
        rad: number;
        shattered: boolean;
      }[] = [];

      for (let i = 0; i < spikeCount; i++) {
        const f = isBlizzard ? 0.35 + (i / spikeCount) * 0.7 : 0.22 + (i / (spikeCount - 1)) * 0.85;
        const spread = isBlizzard ? 3.2 * scaleBoost : 1.75 * scaleBoost;
        const lat = (Math.sin(i * 2.73 + to.x) * 0.5 + ((i % 3) - 1) * 0.28) * spread;
        const sx = from.x + dx * f + perpX * lat;
        const sz = from.z + dz * f + perpZ * lat;
        const sy = getTerrainHeight(sx, sz);

        const outer = new THREE.Mesh(spikeGeo, outerIceMat);
        const inner = new THREE.Mesh(spikeGeo, innerIceMat);
        const tiltX = (Math.cos(i * 3.1) * 0.34);
        const tiltZ = (Math.sin(i * 2.3) * 0.34);
        outer.position.set(sx, sy - 0.12, sz);
        outer.rotation.set(tiltX, i * 1.1, tiltZ);
        outer.scale.set(0.01, 0.01, 0.01);
        inner.position.copy(outer.position);
        inner.rotation.copy(outer.rotation);
        inner.scale.set(0.01, 0.01, 0.01);
        group.add(outer);
        group.add(inner);

        spears.push({
          outer,
          inner,
          x: sx,
          z: sz,
          y: sy,
          delay: 0.06 + (i / spikeCount) * 0.34,
          maxH: (1.25 + (i % 4) * 0.42) * scaleBoost,
          rad: (0.48 + (i % 3) * 0.16) * scaleBoost,
          shattered: false,
        });
      }

      let stormAcc = 0;
      actor = {
        archetype,
        group,
        age: 0,
        duration,
        materials,
        lightIndex: -1,
        update: (dt, age, p) => {
          // Beam phase (0.0..0.44s)
          const beamP = Math.min(1, age / 0.44);
          const beamVis = !isBlizzard && beamP < 1;
          for (let i = 0; i < beamSegs.length; i++) {
            const segReveal = (i + 1) / Math.max(1, beamSegs.length);
            const show = beamVis && age >= (segReveal - 0.2) * 0.16;
            beamSegs[i].visible = show;
            beamHaloSegs[i].visible = show;
          }
          beamCoreMat.opacity = Math.max(0, (1 - beamP * beamP) * 0.96);
          beamHaloMat.opacity = Math.max(0, (1 - beamP) * 0.62);

          // Sequential ice spear ground eruption + crisp crystal shatter!
          for (const sp of spears) {
            const localAge = age - sp.delay;
            if (localAge < 0) {
              sp.outer.visible = false;
              sp.inner.visible = false;
              continue;
            }
            const riseT = Math.min(1, localAge / 0.14);
            const shrinkT = Math.max(0, (age - 0.72) / 0.24);
            if (shrinkT > 0.15 && !sp.shattered) {
              sp.shattered = true;
              particles.spawnBurst({
                x: sp.x,
                y: sp.y + sp.maxH * 0.55,
                z: sp.z,
                kind: PARTICLE_KIND.ICE,
                count: 6,
                speedMin: 2.4,
                speedMax: 6.2,
                upBias: 3.1,
                radiusMin: 0.1,
                radiusMax: 0.18,
                lifeMin: 0.8,
                lifeMax: 1.6,
                palette: [0x78dcff, 0xc2f5ff, 0xffffff],
              });
            }
            const grow = easeOutBack(riseT) * (1 - shrinkT * shrinkT);
            sp.outer.visible = grow > 0.02;
            sp.inner.visible = grow > 0.02;
            sp.outer.scale.set(sp.rad * (0.4 + 0.6 * riseT), Math.max(0.02, sp.maxH * grow), sp.rad * (0.4 + 0.6 * riseT));
            sp.inner.scale.set(sp.rad * 0.52, Math.max(0.02, sp.maxH * grow * 0.88), sp.rad * 0.52);
          }

          outerIceMat.opacity = Math.max(0, (1 - Math.max(0, (p - 0.75) / 0.25)) * 0.92);
          innerIceMat.opacity = Math.max(0, (1 - Math.max(0, (p - 0.7) / 0.3)) * 0.8);

          stormAcc += dt;
          if (age < 0.62 && stormAcc >= (isBlizzard ? 0.04 : 0.08)) {
            stormAcc = 0;
            particles.spawnBurst({
              x: isBlizzard ? to.x + (Math.random() - 0.5) * 4.5 : from.x + dx * Math.min(1, age * 2.4),
              y: groundAtTo + (isBlizzard ? 2.6 : 0.9),
              z: isBlizzard ? to.z + (Math.random() - 0.5) * 4.5 : from.z + dz * Math.min(1, age * 2.4),
              kind: PARTICLE_KIND.ICE,
              count: isBlizzard ? 12 : 6,
              speedMin: 3.5,
              speedMax: 8.5,
              dirX: isBlizzard ? dirX * 0.6 : dirX,
              dirY: isBlizzard ? -0.45 : 0.1,
              dirZ: isBlizzard ? dirZ * 0.6 : dirZ,
              upBias: isBlizzard ? 0.5 : 1.8,
              spread: isBlizzard ? 1.4 : 0.6,
              radiusMin: 0.09,
              radiusMax: 0.17,
              lifeMin: 0.7,
              lifeMax: 1.5,
              palette: [0x6fd8ff, 0xb8f3ff, 0xffffff],
            });
          }

          if (actor.lightIndex >= 0) {
            const pl = lights[actor.lightIndex];
            const sweep = Math.min(1, age / 0.4);
            const lx = THREE.MathUtils.lerp(from.x, to.x, sweep);
            const lz = THREE.MathUtils.lerp(from.z, to.z, sweep);
            pl.position.set(lx, getTerrainHeight(lx, lz) + 1.8, lz);
            pl.intensity = Math.max(0, (1 - p) * 3.8 * scaleBoost);
          }
        },
      };
      actor.lightIndex = claimLight(actor, 0x74e8ff, 15);
    }

    // -------------------------------------------------------------------------
    // 5. LIGHTNING STRIKE — Thick volumetric forked sky bolt + 3 rapid re-strikes
    // -------------------------------------------------------------------------
    else if (archetype === 'lightning_strike') {
      const duration = 0.62;
      const trunkSegs = 9;
      const coreMat = makeBasicMat(0xffffff, 1.0, true);
      const haloMat = makeBasicMat(0xffe135, 0.72, true);
      const cyanMat = makeBasicMat(0x66e8ff, 0.55, true);

      const trunkCores: THREE.Mesh[] = [];
      const trunkHalos: THREE.Mesh[] = [];
      for (let i = 0; i < trunkSegs; i++) {
        const cm = new THREE.Mesh(unitCylGeo, coreMat);
        const hm = new THREE.Mesh(unitCylGeo, haloMat);
        group.add(cm);
        group.add(hm);
        trunkCores.push(cm);
        trunkHalos.push(hm);
      }

      // 4 mid-air branching forks (2 segments each) + 4 ground skittering arcs (2 segments each)
      const forkCount = 4;
      const forkSegs: THREE.Mesh[] = [];
      const groundArcs: THREE.Mesh[] = [];
      for (let i = 0; i < forkCount * 2; i++) {
        const fm = new THREE.Mesh(unitCylGeo, i % 2 === 0 ? haloMat : cyanMat);
        group.add(fm);
        forkSegs.push(fm);

        const gm = new THREE.Mesh(unitCylGeo, cyanMat);
        group.add(gm);
        groundArcs.push(gm);
      }

      const impactFlashMat = makeBasicMat(0xfff6b8, 0.9, true);
      const impactFlash = new THREE.Mesh(meteorGeo, impactFlashMat);
      impactFlash.position.set(to.x, groundAtTo + 0.5, to.z);
      group.add(impactFlash);

      const rebuildBoltGeometry = (seedVal: number) => {
        const pts: THREE.Vector3[] = [];
        const skyTop = groundAtTo + 15.5;
        for (let i = 0; i <= trunkSegs; i++) {
          const f = i / trunkSegs;
          const jitterAmp = i === 0 || i === trunkSegs ? 0 : Math.sin(f * Math.PI) * 1.35 * scaleBoost;
          const jx = Math.sin(seedVal * 13.7 + i * 5.9) * jitterAmp;
          const jz = Math.cos(seedVal * 17.3 + i * 6.7) * jitterAmp;
          pts.push(new THREE.Vector3(to.x + jx, THREE.MathUtils.lerp(skyTop, groundAtTo + 0.15, f), to.z + jz));
        }
        for (let i = 0; i < trunkSegs; i++) {
          orientSegmentBetween(trunkCores[i], pts[i], pts[i + 1], 0.13 * scaleBoost);
          orientSegmentBetween(trunkHalos[i], pts[i], pts[i + 1], 0.36 * scaleBoost);
        }

        // Branch forks off mid-trunk
        for (let fIdx = 0; fIdx < forkCount; fIdx++) {
          const anchorIdx = 2 + (fIdx % (trunkSegs - 3));
          const origin = pts[anchorIdx];
          const ang = (fIdx / forkCount) * Math.PI * 2 + seedVal * 1.9;
          const midPt = new THREE.Vector3(
            origin.x + Math.cos(ang) * 1.45 * scaleBoost,
            origin.y - 1.7,
            origin.z + Math.sin(ang) * 1.45 * scaleBoost,
          );
          const tipPt = new THREE.Vector3(
            midPt.x + Math.cos(ang + 0.5) * 1.25 * scaleBoost,
            Math.max(groundAtTo + 0.3, midPt.y - 2.1),
            midPt.z + Math.sin(ang + 0.5) * 1.25 * scaleBoost,
          );
          orientSegmentBetween(forkSegs[fIdx * 2], origin, midPt, 0.12 * scaleBoost);
          orientSegmentBetween(forkSegs[fIdx * 2 + 1], midPt, tipPt, 0.075 * scaleBoost);

          // Ground skittering arcs crawling along real terrain heightfield!
          const gAng = ang + 0.4;
          const g1x = to.x + Math.cos(gAng) * 1.55 * scaleBoost;
          const g1z = to.z + Math.sin(gAng) * 1.55 * scaleBoost;
          const g2x = to.x + Math.cos(gAng + 0.45) * 3.1 * scaleBoost;
          const g2z = to.z + Math.sin(gAng + 0.45) * 3.1 * scaleBoost;
          const g0 = new THREE.Vector3(to.x, groundAtTo + 0.25, to.z);
          const g1 = new THREE.Vector3(g1x, getTerrainHeight(g1x, g1z) + 0.3, g1z);
          const g2 = new THREE.Vector3(g2x, getTerrainHeight(g2x, g2z) + 0.15, g2z);
          orientSegmentBetween(groundArcs[fIdx * 2], g0, g1, 0.11 * scaleBoost);
          orientSegmentBetween(groundArcs[fIdx * 2 + 1], g1, g2, 0.065 * scaleBoost);
        }
      };

      let lastStrikeIndex = -1;
      const emitStrikeSparks = () => {
        addShake(0.45);
        particles.spawnBurst({
          x: to.x,
          y: groundAtTo + 0.4,
          z: to.z,
          kind: PARTICLE_KIND.ELECTRIC,
          count: 18,
          speedMin: 4.0,
          speedMax: 10.5,
          upBias: 3.8,
          spread: 1.8,
          radiusMin: 0.09,
          radiusMax: 0.18,
          lifeMin: 0.4,
          lifeMax: 0.95,
          palette: [0xffffff, 0xffe438, 0x68ebff],
        });
        particles.spawnBurst({
          x: to.x,
          y: groundAtTo + 0.3,
          z: to.z,
          kind: PARTICLE_KIND.STEAM,
          count: 6,
          speedMin: 0.8,
          speedMax: 2.2,
          upBias: 3.2,
          radiusMin: 0.18,
          radiusMax: 0.34,
          lifeMin: 0.7,
          lifeMax: 1.35,
          palette: [0x505660, 0x727a88, 0x363a42],
        });
      };

      rebuildBoltGeometry(1.1);
      emitStrikeSparks();
      lastStrikeIndex = 0;

      actor = {
        archetype,
        group,
        age: 0,
        duration,
        materials,
        lightIndex: -1,
        update: (_dt, age, p) => {
          // 3 rapid authentic electrical re-strikes at 0ms, 120ms, 250ms!
          const strikeIdx = age < 0.12 ? 0 : age < 0.25 ? 1 : 2;
          if (strikeIdx !== lastStrikeIndex) {
            lastStrikeIndex = strikeIdx;
            rebuildBoltGeometry(1.1 + strikeIdx * 3.7 + to.x * 0.2);
            emitStrikeSparks();
          }
          const subT = strikeIdx === 0 ? age / 0.12 : strikeIdx === 1 ? (age - 0.12) / 0.13 : (age - 0.25) / 0.37;
          const strobe = Math.max(0, 1 - subT * (strikeIdx < 2 ? 0.75 : 1.0)) * (0.78 + 0.22 * Math.sin(age * 95));

          coreMat.opacity = Math.min(1, strobe * 1.15);
          haloMat.opacity = strobe * 0.78;
          cyanMat.opacity = strobe * 0.65;

          const flashR = (0.65 + (1 - subT) * 1.25) * scaleBoost;
          impactFlash.scale.setScalar(Math.max(0.05, flashR));
          impactFlashMat.opacity = Math.max(0, (1 - subT) * 0.85 * (1 - p * 0.4));

          if (actor.lightIndex >= 0) {
            const pl = lights[actor.lightIndex];
            pl.position.set(to.x, groundAtTo + 2.4, to.z);
            pl.intensity = strobe * 7.2 * scaleBoost;
          }
        },
      };
      actor.lightIndex = claimLight(actor, 0xfff0a0, 18);
    }

    // -------------------------------------------------------------------------
    // 6. TECTONIC QUAKE — 14 chunky erupting fault rock slabs & dust columns
    // -------------------------------------------------------------------------
    else if (archetype === 'tectonic_quake') {
      const duration = 1.02;
      const slabCount = 14;
      const earthColors = [0x8b6743, 0x6f553b, 0xa88456, 0x5d4c3e];
      const slabs: {
        mesh: THREE.Mesh;
        mat: THREE.MeshLambertMaterial;
        sx: number;
        sz: number;
        sy: number;
        vx: number;
        vy: number;
        vz: number;
        rotV: THREE.Vector3;
        delay: number;
        bounced: boolean;
        baseScale: THREE.Vector3;
      }[] = [];

      for (let i = 0; i < slabCount; i++) {
        const along = ((i / (slabCount - 1)) * 2 - 1) * 4.4 * scaleBoost;
        const off = Math.sin(i * 3.17 + to.x) * 1.65 * scaleBoost;
        const sx = to.x + dirX * along + perpX * off;
        const sz = to.z + dirZ * along + perpZ * off;
        const sy = getTerrainHeight(sx, sz);

        const mat = makeLambertMat(earthColors[i % earthColors.length], 0x261a0e, 0.15, 1.0);
        const mesh = new THREE.Mesh(rockSlabGeo, mat);
        mesh.visible = false;
        mesh.position.set(sx, sy, sz);
        group.add(mesh);

        const distFrac = Math.min(1, Math.hypot(sx - to.x, sz - to.z) / (4.8 * scaleBoost));
        slabs.push({
          mesh,
          mat,
          sx,
          sz,
          sy,
          vx: (sx - to.x) * 0.55 + Math.cos(i * 2.4) * 1.1,
          vy: (4.6 + (1 - distFrac) * 4.4 + (i % 3) * 0.9) * scaleBoost,
          vz: (sz - to.z) * 0.55 + Math.sin(i * 2.4) * 1.1,
          rotV: new THREE.Vector3(4 + (i % 4), 3 + (i % 3) * 1.4, 5 - (i % 3)),
          delay: distFrac * 0.34,
          bounced: false,
          baseScale: new THREE.Vector3(
            (0.65 + (i % 3) * 0.28) * scaleBoost,
            (0.32 + (i % 2) * 0.24) * scaleBoost,
            (0.58 + ((i + 1) % 3) * 0.26) * scaleBoost,
          ),
        });
      }

      addShake(0.62);
      let dustAcc = 0;
      actor = {
        archetype,
        group,
        age: 0,
        duration,
        materials,
        lightIndex: -1,
        update: (dt, age, p) => {
          if (age < 0.48) addShake(0.38 * (1 - age / 0.48));
          dustAcc += dt;
          if (age < 0.52 && dustAcc >= 0.08) {
            dustAcc = 0;
            const ringR = (0.8 + (age / 0.52) * 3.8) * scaleBoost;
            const ang = age * 17;
            const px = to.x + Math.cos(ang) * ringR;
            const pz = to.z + Math.sin(ang) * ringR;
            particles.spawnBurst({
              x: px,
              y: getTerrainHeight(px, pz) + 0.25,
              z: pz,
              kind: PARTICLE_KIND.EARTH,
              count: 10,
              speedMin: 2.0,
              speedMax: 5.5,
              upBias: 4.5,
              spread: 1.2,
              radiusMin: 0.12,
              radiusMax: 0.24,
              lifeMin: 0.9,
              lifeMax: 1.9,
              palette: earthColors,
            });
          }

          for (const sl of slabs) {
            const lt = age - sl.delay;
            if (lt < 0) {
              sl.mesh.visible = false;
              continue;
            }
            sl.mesh.visible = true;
            const gx = sl.sx + sl.vx * lt;
            const gz = sl.sz + sl.vz * lt;
            const floorY = getTerrainHeight(gx, gz) + sl.baseScale.y * 0.32;
            const rawY = sl.sy + sl.vy * lt - 11.5 * lt * lt;
            if (rawY <= floorY && lt > 0.12) {
              if (!sl.bounced) {
                sl.bounced = true;
                particles.spawnBurst({
                  x: gx,
                  y: floorY + 0.15,
                  z: gz,
                  kind: PARTICLE_KIND.ROCK,
                  count: 4,
                  speedMin: 1.5,
                  speedMax: 3.8,
                  upBias: 2.2,
                  radiusMin: 0.09,
                  radiusMax: 0.16,
                  lifeMin: 0.8,
                  lifeMax: 1.5,
                  palette: earthColors,
                });
              }
              const sink = Math.max(0, (p - 0.72) / 0.28);
              sl.mesh.position.set(gx, floorY - sink * 0.45, gz);
              sl.mesh.scale.copy(sl.baseScale).multiplyScalar(Math.max(0.05, 1 - sink * 0.7));
            } else {
              sl.mesh.position.set(gx, Math.max(floorY, rawY), gz);
              sl.mesh.scale.copy(sl.baseScale);
              sl.mesh.rotation.x += dt * sl.rotV.x;
              sl.mesh.rotation.y += dt * sl.rotV.y;
              sl.mesh.rotation.z += dt * sl.rotV.z;
            }
          }
        },
      };
    }

    // -------------------------------------------------------------------------
    // 7. ROCK SLIDE — 9 staggered tumbling angular boulders crashing from sky
    // -------------------------------------------------------------------------
    else if (archetype === 'rock_slide') {
      const duration = 0.96;
      const count = 9;
      const stonePalette = [0x948678, 0x73685e, 0xb2a392, 0x5c534b];
      const boulders: {
        mesh: THREE.Mesh;
        tx: number;
        tz: number;
        ty: number;
        startY: number;
        delay: number;
        fallDur: number;
        landed: boolean;
        sc: THREE.Vector3;
        spin: THREE.Vector3;
      }[] = [];

      for (let i = 0; i < count; i++) {
        const ang = i * 2.39996;
        const rr = Math.sqrt(i / count) * 2.85 * scaleBoost;
        const tx = to.x + Math.cos(ang) * rr;
        const tz = to.z + Math.sin(ang) * rr;
        const ty = getTerrainHeight(tx, tz);
        const mat = makeLambertMat(stonePalette[i % stonePalette.length]);
        const mesh = new THREE.Mesh(rockSlabGeo, mat);
        mesh.visible = false;
        group.add(mesh);

        const base = (0.68 + (i % 3) * 0.26) * scaleBoost;
        boulders.push({
          mesh,
          tx,
          tz,
          ty,
          startY: ty + 11.5 + (i % 4) * 2.2,
          delay: (i / count) * 0.36,
          fallDur: 0.28 + (i % 3) * 0.04,
          landed: false,
          sc: new THREE.Vector3(base * 1.12, base * 0.88, base * 0.96),
          spin: new THREE.Vector3(6 + (i % 3) * 2, 5 + (i % 4), 4),
        });
      }

      actor = {
        archetype,
        group,
        age: 0,
        duration,
        materials,
        lightIndex: -1,
        update: (dt, age, p) => {
          for (const b of boulders) {
            const lt = age - b.delay;
            if (lt < 0) {
              b.mesh.visible = false;
              continue;
            }
            b.mesh.visible = true;
            const fallP = Math.min(1, lt / b.fallDur);
            if (fallP < 1) {
              const ease = fallP * fallP;
              const y = THREE.MathUtils.lerp(b.startY, b.ty + b.sc.y * 0.45, ease);
              const x = THREE.MathUtils.lerp(b.tx - dirX * 1.6, b.tx, fallP);
              const z = THREE.MathUtils.lerp(b.tz - dirZ * 1.6, b.tz, fallP);
              b.mesh.position.set(x, y, z);
              b.mesh.scale.copy(b.sc);
              b.mesh.rotation.x += dt * b.spin.x;
              b.mesh.rotation.y += dt * b.spin.y;
            } else {
              if (!b.landed) {
                b.landed = true;
                addShake(0.32);
                particles.spawnBurst({
                  x: b.tx,
                  y: b.ty + 0.35,
                  z: b.tz,
                  kind: PARTICLE_KIND.ROCK,
                  count: 8,
                  speedMin: 2.5,
                  speedMax: 6.5,
                  upBias: 3.4,
                  spread: 1.4,
                  radiusMin: 0.1,
                  radiusMax: 0.2,
                  lifeMin: 1.0,
                  lifeMax: 2.0,
                  palette: stonePalette,
                });
              }
              const postT = lt - b.fallDur;
              const hop = Math.max(0, Math.sin(Math.min(1, postT / 0.18) * Math.PI) * 0.65);
              const fade = Math.max(0, (p - 0.74) / 0.26);
              b.mesh.position.set(b.tx, b.ty + b.sc.y * 0.4 + hop - fade * 0.5, b.tz);
              b.mesh.scale.copy(b.sc).multiplyScalar(Math.max(0.05, 1 - fade * 0.75));
            }
          }
        },
      };
    }

    // -------------------------------------------------------------------------
    // 8. STONE EDGE — 8 sharp crystalline stone pillars thrusting out of ground
    // -------------------------------------------------------------------------
    else if (archetype === 'stone_edge') {
      const duration = 0.94;
      const count = 8;
      const stoneMat = makeLambertMat(0x887d72, 0x3b332d, 0.25, 1.0);
      const edgeRimMat = makeBasicMat(0xeae2d2, 0.72, false);
      const pillars: {
        mesh: THREE.Mesh;
        rim: THREE.Mesh;
        x: number;
        z: number;
        y: number;
        delay: number;
        maxH: number;
        rad: number;
        erupted: boolean;
      }[] = [];

      for (let i = 0; i < count; i++) {
        const f = 0.2 + (i / (count - 1)) * 0.95;
        const lat = (i % 2 === 0 ? 1 : -1) * (0.35 + (i % 3) * 0.45) * scaleBoost;
        const px = from.x + dx * f + perpX * lat;
        const pz = from.z + dz * f + perpZ * lat;
        const py = getTerrainHeight(px, pz);

        const mesh = new THREE.Mesh(spikeGeo, stoneMat);
        const rim = new THREE.Mesh(spikeGeo, edgeRimMat);
        // Lean slightly forward along attack direction like anime Stone Edge!
        mesh.position.set(px, py - 0.18, pz);
        mesh.rotation.set(dirZ * 0.24, yaw + i * 0.85, -dirX * 0.24);
        rim.position.copy(mesh.position);
        rim.rotation.copy(mesh.rotation);
        mesh.visible = false;
        rim.visible = false;
        group.add(mesh);
        group.add(rim);

        pillars.push({
          mesh,
          rim,
          x: px,
          z: pz,
          y: py,
          delay: (i / count) * 0.28,
          maxH: (1.75 + (i / count) * 1.45) * scaleBoost,
          rad: (0.58 + (i % 3) * 0.14) * scaleBoost,
          erupted: false,
        });
      }

      actor = {
        archetype,
        group,
        age: 0,
        duration,
        materials,
        lightIndex: -1,
        update: (_dt, age, p) => {
          for (const pl of pillars) {
            const lt = age - pl.delay;
            if (lt < 0) continue;
            if (!pl.erupted) {
              pl.erupted = true;
              addShake(0.28);
              particles.spawnBurst({
                x: pl.x,
                y: pl.y + 0.3,
                z: pl.z,
                kind: PARTICLE_KIND.ROCK,
                count: 7,
                speedMin: 2.2,
                speedMax: 5.5,
                upBias: 3.8,
                radiusMin: 0.1,
                radiusMax: 0.19,
                lifeMin: 0.9,
                lifeMax: 1.8,
                palette: [0x948678, 0x6f655c, 0xc9b9a6],
              });
            }
            const thrust = easeOutBack(Math.min(1, lt / 0.13));
            const crumble = Math.max(0, (p - 0.72) / 0.28);
            const h = Math.max(0.02, pl.maxH * thrust * (1 - crumble * crumble));
            const r = pl.rad * (1 - crumble * 0.45);
            pl.mesh.visible = crumble < 0.98;
            pl.rim.visible = crumble < 0.88;
            pl.mesh.scale.set(r, h, r);
            pl.rim.scale.set(r * 0.42, h * 1.03, r * 0.42);
          }
          edgeRimMat.opacity = Math.max(0, (1 - Math.max(0, (p - 0.65) / 0.35)) * 0.75);
        },
      };
    }

    // -------------------------------------------------------------------------
    // 9A. GALE STREAM (`hurricane` / `暴风`) — Fixed-direction roaring gust corridor!
    // -------------------------------------------------------------------------
    else if (archetype === 'gale_stream') {
      const duration = 0.96;
      const ribbonCount = 18;
      const ribbons: {
        mesh: THREE.Mesh;
        mat: THREE.MeshBasicMaterial;
        delay: number;
        travelDur: number;
        lat: number;
        heightOff: number;
        len: number;
        rad: number;
      }[] = [];

      const corridorLen = Math.max(12, horizDist + 9.5 * Math.min(1.8, scaleBoost));
      for (let i = 0; i < ribbonCount; i++) {
        const cHex = i % 3 === 0 ? 0xf6fcff : i % 3 === 1 ? 0xaee4ff : 0x72c8f2;
        const mat = makeBasicMat(cHex, 0.82, i % 3 === 0);
        const mesh = new THREE.Mesh(taperedCylGeo, mat);
        mesh.visible = false;
        group.add(mesh);
        ribbons.push({
          mesh,
          mat,
          delay: (i / ribbonCount) * 0.42,
          travelDur: 0.42 + (i % 4) * 0.04,
          lat: (((i * 73) % 19) / 18 - 0.5) * 5.6 * scaleBoost,
          heightOff: 0.45 + ((i * 37) % 13) / 12 * 2.6 * Math.min(1.7, scaleBoost),
          len: (2.6 + (i % 4) * 0.9) * Math.min(1.9, scaleBoost),
          rad: (0.1 + (i % 3) * 0.05) * Math.min(1.7, scaleBoost),
        });
      }

      let emitAcc = 0;
      addShake(0.24);
      actor = {
        archetype,
        group,
        age: 0,
        duration,
        materials,
        lightIndex: -1,
        update: (dt, age) => {
          emitAcc += dt;
          if (age < 0.72 && emitAcc >= 0.045) {
            emitAcc = 0;
            const spreadLat = (Math.random() - 0.5) * 4.4 * scaleBoost;
            const sx = from.x + dirX * 1.4 + perpX * spreadLat;
            const sz = from.z + dirZ * 1.4 + perpZ * spreadLat;
            particles.spawnBurst({
              x: sx,
              y: getTerrainHeight(sx, sz) + 0.55 + Math.random() * 1.4,
              z: sz,
              kind: PARTICLE_KIND.LEAF,
              count: 10,
              speedMin: 13.0,
              speedMax: 22.0,
              dirX,
              dirY: 0.06,
              dirZ,
              upBias: 0.6,
              spread: 0.22,
              radiusMin: 0.09,
              radiusMax: 0.18,
              lifeMin: 0.65,
              lifeMax: 1.25,
              palette: [0xf0fbff, 0x9cd8f5, 0x69db4c, 0xd8f3ff],
            });
          }

          for (const rb of ribbons) {
            const lt = (age - rb.delay) / rb.travelDur;
            if (lt < 0 || lt > 1) {
              rb.mesh.visible = false;
              continue;
            }
            rb.mesh.visible = true;
            const d0 = lt * corridorLen;
            const d1 = d0 + rb.len;
            const wobble = Math.sin(age * 18 + rb.delay * 22) * 0.22;
            const x0 = from.x + dirX * d0 + perpX * (rb.lat + wobble);
            const z0 = from.z + dirZ * d0 + perpZ * (rb.lat + wobble);
            const x1 = from.x + dirX * d1 + perpX * (rb.lat - wobble * 0.6);
            const z1 = from.z + dirZ * d1 + perpZ * (rb.lat - wobble * 0.6);
            const y0 = getTerrainHeight(x0, z0) + rb.heightOff;
            const y1 = getTerrainHeight(x1, z1) + rb.heightOff;
            TMP_A.set(x0, y0, z0);
            TMP_B.set(x1, y1, z1);
            orientSegmentBetween(rb.mesh, TMP_A, TMP_B, rb.rad * (0.65 + Math.sin(lt * Math.PI) * 0.6));
            rb.mat.opacity = Math.max(0, Math.sin(lt * Math.PI) * 0.85);
          }
        },
      };
    }

    // -------------------------------------------------------------------------
    // 9B. WIND VORTEX (`twister` / `龙卷风`) — Persistent 4.5s wandering suction tornado!
    // -------------------------------------------------------------------------
    else if (archetype === 'wind_vortex') {
      const duration = 4.5;
      const bandCount = 8;
      const bands: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; heightFrac: number; baseR: number; spinSpd: number }[] = [];
      for (let i = 0; i < bandCount; i++) {
        const hf = i / (bandCount - 1);
        const cHex = i % 2 === 0 ? 0xeaf8ff : 0x9cd8f5;
        const mat = makeBasicMat(cHex, 0.78 - hf * 0.16, false);
        const mesh = new THREE.Mesh(ringArcGeo, mat);
        group.add(mesh);
        bands.push({
          mesh,
          mat,
          heightFrac: hf,
          baseR: (0.68 + Math.pow(hf, 1.15) * 3.1) * scaleBoost,
          spinSpd: (i % 2 === 0 ? 1 : -1) * (9.5 + (1 - hf) * 7.5),
        });
      }

      const debrisCount = 18;
      const debrisMat = makeLambertMat(0x52a84c, 0x265c24, 0.2);
      const debrisChunks: { mesh: THREE.Mesh; phase: number; speed: number; hOff: number }[] = [];
      for (let i = 0; i < debrisCount; i++) {
        const m = new THREE.Mesh(rockSlabGeo, debrisMat);
        m.scale.set(0.32, 0.14, 0.4);
        group.add(m);
        debrisChunks.push({
          mesh: m,
          phase: (i / debrisCount) * Math.PI * 2,
          speed: 8.2 + (i % 5) * 2.2,
          hOff: i / debrisCount,
        });
      }

      let cx = to.x;
      let cz = to.z;
      const driftVx = dirX * 2.4;
      const driftVz = dirZ * 2.4;
      let emitAcc = 0;
      actor = {
        archetype,
        group,
        age: 0,
        duration,
        materials,
        lightIndex: -1,
        update: (dt, age, p) => {
          // Smooth ramp-up over 0.35s, full suction power until 3.9s, smooth dissipation over final 0.6s
          const fadeIn = Math.min(1, age / 0.35);
          const fadeOut = Math.min(1, (1 - p) / 0.14);
          const env = fadeIn * fadeOut;

          // Wander slowly along the cast heading with organic sinusoidal sway!
          const sway = Math.sin(age * 2.1) * 1.35;
          cx += (driftVx + perpX * sway) * dt;
          cz += (driftVz + perpZ * sway) * dt;
          const cy = getTerrainHeight(cx, cz);

          for (const b of bands) {
            const wobbleX = Math.cos(age * 8.5 + b.heightFrac * 5.2) * 0.45 * b.heightFrac * scaleBoost;
            const wobbleZ = Math.sin(age * 7.8 + b.heightFrac * 5.2) * 0.45 * b.heightFrac * scaleBoost;
            const y = cy + 0.35 + b.heightFrac * 8.2 * Math.min(1.8, scaleBoost);
            const r = b.baseR * (0.4 + env * 0.72);
            b.mesh.position.set(cx + wobbleX, y, cz + wobbleZ);
            b.mesh.scale.set(r, 0.9, r * 0.85);
            b.mesh.rotation.y += dt * b.spinSpd;
            b.mesh.rotation.z = Math.sin(age * 6 + b.heightFrac * 4) * 0.24;
            b.mat.opacity = Math.max(0, env * (0.78 - b.heightFrac * 0.16));
          }

          for (const d of debrisChunks) {
            const hFrac = (d.hOff + age * 0.78) % 1;
            const ang = d.phase + age * d.speed;
            const rr = (0.72 + hFrac * 3.15) * scaleBoost * (0.45 + env * 0.65);
            d.mesh.position.set(
              cx + Math.cos(ang) * rr,
              cy + 0.3 + hFrac * 7.8 * Math.min(1.8, scaleBoost),
              cz + Math.sin(ang) * rr,
            );
            d.mesh.rotation.x += dt * 11;
            d.mesh.rotation.y += dt * 9;
            d.mesh.visible = env > 0.08;
          }

          emitAcc += dt;
          if (env > 0.2 && emitAcc >= 0.075) {
            emitAcc = 0;
            const pullAng = Math.random() * Math.PI * 2;
            const pullR = (1.4 + Math.random() * 2.8) * scaleBoost;
            const px = cx + Math.cos(pullAng) * pullR;
            const pz = cz + Math.sin(pullAng) * pullR;
            particles.spawnBurst({
              x: px,
              y: getTerrainHeight(px, pz) + 0.35,
              z: pz,
              kind: PARTICLE_KIND.LEAF,
              count: 6,
              speedMin: 2.5,
              speedMax: 5.8,
              upBias: 4.2,
              radiusMin: 0.1,
              radiusMax: 0.18,
              lifeMin: 1.0,
              lifeMax: 1.9,
              palette: [0xdcf6ff, 0x90d4f8, 0x69db4c, 0xa89278],
            });
          }

          if (actor.lightIndex >= 0) {
            lights[actor.lightIndex].position.set(cx, cy + 2.8, cz);
            lights[actor.lightIndex].intensity = env * 2.2;
          }
        },
      };
      actor.lightIndex = claimLight(actor, 0x90d8ff, 15);
    }

    // -------------------------------------------------------------------------
    // 10. DRACO METEOR — 4 staggered oblique blazing magma meteors + smoke wakes
    // -------------------------------------------------------------------------
    else if (archetype === 'draco_meteor') {
      const duration = 1.08;
      const count = 4;
      const meteors: {
        holder: THREE.Group;
        coreMat: THREE.MeshLambertMaterial;
        auraMat: THREE.MeshBasicMaterial;
        wakeMat: THREE.MeshBasicMaterial;
        start: THREE.Vector3;
        end: THREE.Vector3;
        delay: number;
        fallDur: number;
        impacted: boolean;
      }[] = [];

      for (let i = 0; i < count; i++) {
        const offAng = (i / count) * Math.PI * 2 + 0.4;
        const offR = i === 0 ? 0.35 : (1.25 + (i % 2) * 0.95) * scaleBoost;
        const ex = to.x + Math.cos(offAng) * offR;
        const ez = to.z + Math.sin(offAng) * offR;
        const ey = getTerrainHeight(ex, ez) + 0.25;
        // Approach obliquely along cast vector so it aligns with `meteor_gouge` plow ridge!
        const start = new THREE.Vector3(ex - dirX * 9.5, ey + 14.5 + i * 1.6, ez - dirZ * 9.5);
        const end = new THREE.Vector3(ex, ey, ez);

        const holder = new THREE.Group();
        const coreMat = makeLambertMat(0x52261e, 0xff5a1f, 0.9, 1.0);
        const auraMat = makeBasicMat(0xff922b, 0.72, true);
        const wakeMat = makeBasicMat(0x9b5cff, 0.62, true);

        const core = new THREE.Mesh(meteorGeo, coreMat);
        const aura = new THREE.Mesh(meteorGeo, auraMat);
        aura.scale.setScalar(1.32);
        const wake = new THREE.Mesh(spikeGeo, wakeMat);
        wake.scale.set(1.35, 3.8, 1.35);
        // Point wake tail directly backward along trajectory
        TMP_DIR.subVectors(start, end).normalize();
        wake.quaternion.setFromUnitVectors(UP_VEC, TMP_DIR);

        holder.add(core);
        holder.add(aura);
        holder.add(wake);
        holder.scale.setScalar((i === 0 ? 1.15 : 0.85) * scaleBoost);
        holder.visible = false;
        group.add(holder);

        meteors.push({
          holder,
          coreMat,
          auraMat,
          wakeMat,
          start,
          end,
          delay: i * 0.11,
          fallDur: 0.34,
          impacted: false,
        });
      }

      let trailAcc = 0;
      let flashPeak = 0;
      const flashPos = new THREE.Vector3(to.x, groundAtTo + 1.8, to.z);

      actor = {
        archetype,
        group,
        age: 0,
        duration,
        materials,
        lightIndex: -1,
        update: (dt, age) => {
          trailAcc += dt;
          const emitTrailNow = trailAcc >= 0.04;
          if (emitTrailNow) trailAcc = 0;

          flashPeak = Math.max(0, flashPeak - dt * 11);

          for (const m of meteors) {
            const lt = age - m.delay;
            if (lt < 0) {
              m.holder.visible = false;
              continue;
            }
            const fallP = Math.min(1, lt / m.fallDur);
            if (fallP < 1) {
              m.holder.visible = true;
              const eased = fallP * fallP * 0.85 + fallP * 0.15;
              m.holder.position.lerpVectors(m.start, m.end, eased);
              m.holder.children[0].rotation.x += dt * 9;
              m.holder.children[0].rotation.y += dt * 7;
              if (emitTrailNow) {
                particles.spawnBurst({
                  x: m.holder.position.x,
                  y: m.holder.position.y,
                  z: m.holder.position.z,
                  kind: PARTICLE_KIND.FIRE,
                  count: 4,
                  speedMin: 0.8,
                  speedMax: 2.6,
                  upBias: 1.5,
                  radiusMin: 0.12,
                  radiusMax: 0.24,
                  lifeMin: 0.45,
                  lifeMax: 0.85,
                  palette: [0xfff0a6, 0xff6b24, 0x9b5cff],
                });
              }
            } else {
              if (!m.impacted) {
                m.impacted = true;
                addShake(0.68);
                flashPeak = 6.5;
                flashPos.copy(m.end).add(new THREE.Vector3(0, 1.8, 0));
                particles.spawnBurst({
                  x: m.end.x,
                  y: m.end.y + 0.35,
                  z: m.end.z,
                  kind: PARTICLE_KIND.FIRE,
                  count: 16,
                  speedMin: 3.5,
                  speedMax: 9.5,
                  upBias: 4.5,
                  spread: 1.6,
                  radiusMin: 0.14,
                  radiusMax: 0.26,
                  lifeMin: 0.65,
                  lifeMax: 1.25,
                  palette: [0xfff4bd, 0xff6b24, 0xd92c08, 0x8c5cff],
                });
                particles.spawnBurst({
                  x: m.end.x,
                  y: m.end.y + 0.25,
                  z: m.end.z,
                  kind: PARTICLE_KIND.ROCK,
                  count: 10,
                  speedMin: 3.0,
                  speedMax: 7.5,
                  upBias: 4.8,
                  spread: 1.4,
                  radiusMin: 0.12,
                  radiusMax: 0.22,
                  lifeMin: 1.1,
                  lifeMax: 2.2,
                  palette: [0x5c4238, 0x856652, 0x3b2c26],
                });
              }
              const postT = Math.min(1, (lt - m.fallDur) / 0.28);
              m.holder.position.copy(m.end);
              m.holder.children[2].visible = false; // Hide tail on ground
              const expand = 1 + postT * 1.3;
              m.holder.children[1].scale.setScalar(expand * 1.35);
              m.auraMat.opacity = Math.max(0, (1 - postT) * 0.78);
              m.coreMat.emissiveIntensity = Math.max(0, (1 - postT) * 1.1);
              m.holder.visible = postT < 0.98;
            }
          }

          if (actor.lightIndex >= 0) {
            const pl = lights[actor.lightIndex];
            pl.position.copy(flashPos);
            pl.intensity = flashPeak * scaleBoost;
          }
        },
      };
      actor.lightIndex = claimLight(actor, 0xff7024, 18);
    }

    // -------------------------------------------------------------------------
    // 11. KINETIC STRIKE — Rapid martial criss-cross slashes + 5-ray ground blast
    // -------------------------------------------------------------------------
    else if (archetype === 'kinetic_strike') {
      const duration = 0.66;
      const slashCount = 6;
      const slashes: {
        mesh: THREE.Mesh;
        mat: THREE.MeshBasicMaterial;
        delay: number;
        angZ: number;
        angY: number;
        offY: number;
        struck: boolean;
      }[] = [];

      for (let i = 0; i < slashCount; i++) {
        const mat = makeBasicMat(i % 2 === 0 ? 0xfff2c2 : 0xff6b2b, 0.95, true);
        const mesh = new THREE.Mesh(slashGeo, mat);
        mesh.visible = false;
        group.add(mesh);
        slashes.push({
          mesh,
          mat,
          delay: i * 0.055,
          angZ: ((i % 2 === 0 ? 1 : -1) * (0.55 + (i % 3) * 0.35)),
          angY: yaw + (i - 2.5) * 0.52,
          offY: 0.65 + (i % 3) * 0.45,
          struck: false,
        });
      }

      let finalSlamDone = false;
      actor = {
        archetype,
        group,
        age: 0,
        duration,
        materials,
        lightIndex: -1,
        update: (_dt, age, p) => {
          for (const s of slashes) {
            const lt = age - s.delay;
            if (lt < 0 || lt > 0.22) {
              s.mesh.visible = false;
              continue;
            }
            if (!s.struck) {
              s.struck = true;
              addShake(0.24);
              particles.spawnBurst({
                x: to.x,
                y: groundAtTo + s.offY,
                z: to.z,
                kind: PARTICLE_KIND.ENERGY,
                count: 6,
                speedMin: 4.5,
                speedMax: 9.2,
                upBias: 1.6,
                spread: 1.6,
                radiusMin: 0.09,
                radiusMax: 0.16,
                lifeMin: 0.35,
                lifeMax: 0.72,
                palette: [0xfff4c2, 0xff8c38, 0xe84824],
              });
            }
            const sp = lt / 0.22;
            s.mesh.visible = true;
            s.mesh.position.set(to.x, groundAtTo + s.offY, to.z);
            s.mesh.rotation.set(Math.PI * 0.5, s.angY, s.angZ + sp * 0.6);
            const len = (0.7 + Math.sin(sp * Math.PI) * 1.65) * scaleBoost;
            s.mesh.scale.set(0.85 * scaleBoost, len, 0.85 * scaleBoost);
            s.mat.opacity = Math.max(0, (1 - sp * sp) * 0.95);
          }

          // Final heavy ground shockwave emitting 5 radial dust jets matching `shock_crack` rays!
          if (!finalSlamDone && age >= 0.28) {
            finalSlamDone = true;
            addShake(0.55);
            for (let r = 0; r < 5; r++) {
              const rayAng = yaw + (r / 5) * Math.PI * 2;
              particles.spawnBurst({
                x: to.x + Math.cos(rayAng) * 0.5,
                y: groundAtTo + 0.25,
                z: to.z + Math.sin(rayAng) * 0.5,
                kind: PARTICLE_KIND.EARTH,
                count: 7,
                speedMin: 4.5,
                speedMax: 9.5,
                dirX: Math.cos(rayAng),
                dirY: 0.28,
                dirZ: Math.sin(rayAng),
                upBias: 2.2,
                spread: 0.24,
                radiusMin: 0.12,
                radiusMax: 0.22,
                lifeMin: 0.75,
                lifeMax: 1.45,
                palette: [0x8b6743, 0xb88c58, 0xff9b42],
              });
            }
          }

          if (actor.lightIndex >= 0) {
            const pl = lights[actor.lightIndex];
            pl.position.set(to.x, groundAtTo + 1.3, to.z);
            pl.intensity = Math.max(0, (1 - p) * 4.2 * scaleBoost);
          }
        },
      };
      actor.lightIndex = claimLight(actor, 0xff8838, 13);
    }

    // -------------------------------------------------------------------------
    // 12. PSYCHIC TELEKINESIS — 8 terrain rock chunks levitate, orbit & lance!
    // -------------------------------------------------------------------------
    else if (archetype === 'psychic_telekinesis') {
      const duration = 0.88;
      const chunkCount = 8;
      const rockMat = makeLambertMat(0x7c6a82, 0xb84dff, 0.65, 1.0);
      const rimMat = makeBasicMat(0xf08cff, 0.65, true);
      const chunks: {
        holder: THREE.Group;
        homeX: number;
        homeZ: number;
        homeY: number;
        orbitAng: number;
        orbitR: number;
        hoverH: number;
        launchedHit: boolean;
      }[] = [];

      for (let i = 0; i < chunkCount; i++) {
        const ang = (i / chunkCount) * Math.PI * 2;
        const rr = (1.6 + (i % 3) * 0.65) * scaleBoost;
        const hx = from.x + Math.cos(ang) * rr;
        const hz = from.z + Math.sin(ang) * rr;
        const hy = getTerrainHeight(hx, hz);

        const holder = new THREE.Group();
        const stone = new THREE.Mesh(rockSlabGeo, rockMat);
        const rim = new THREE.Mesh(rockSlabGeo, rimMat);
        rim.scale.setScalar(1.24);
        holder.add(stone);
        holder.add(rim);
        const sc = (0.38 + (i % 3) * 0.14) * scaleBoost;
        holder.scale.setScalar(sc);
        holder.position.set(hx, hy, hz);
        group.add(holder);

        chunks.push({
          holder,
          homeX: hx,
          homeZ: hz,
          homeY: hy,
          orbitAng: ang,
          orbitR: rr,
          hoverH: 1.55 + (i % 3) * 0.48,
          launchedHit: false,
        });
      }

      actor = {
        archetype,
        group,
        age: 0,
        duration,
        materials,
        lightIndex: -1,
        update: (dt, age, p) => {
          for (let i = 0; i < chunks.length; i++) {
            const c = chunks[i];
            if (age < 0.28) {
              // Phase 1: Rip up from terrain & levitate!
              const lt = easeOutCubic(age / 0.28);
              c.holder.position.set(c.homeX, c.homeY + lt * c.hoverH, c.homeZ);
            } else if (age < 0.5) {
              // Phase 2: Eerie hovering spin-orbit gathering psychic energy
              const ot = (age - 0.28) / 0.22;
              const ang = c.orbitAng + ot * 2.1;
              c.holder.position.set(
                from.x + Math.cos(ang) * c.orbitR,
                c.homeY + c.hoverH + Math.sin(age * 14 + i) * 0.22,
                from.z + Math.sin(ang) * c.orbitR,
              );
            } else {
              // Phase 3: High-velocity telekinetic lance straight into target!
              const lt = Math.min(1, (age - 0.5) / 0.24);
              const eased = lt * lt;
              const startAng = c.orbitAng + 2.1;
              const ox = from.x + Math.cos(startAng) * c.orbitR;
              const oz = from.z + Math.sin(startAng) * c.orbitR;
              const oy = c.homeY + c.hoverH;
              c.holder.position.set(
                THREE.MathUtils.lerp(ox, to.x, eased),
                THREE.MathUtils.lerp(oy, groundAtTo + 0.65, eased),
                THREE.MathUtils.lerp(oz, to.z, eased),
              );
              if (lt >= 1) {
                if (!c.launchedHit) {
                  c.launchedHit = true;
                  if (i === 0) addShake(0.36);
                  particles.spawnBurst({
                    x: to.x,
                    y: groundAtTo + 0.6,
                    z: to.z,
                    kind: PARTICLE_KIND.PSYCHIC,
                    count: 5,
                    speedMin: 3.0,
                    speedMax: 7.2,
                    upBias: 2.5,
                    radiusMin: 0.1,
                    radiusMax: 0.18,
                    lifeMin: 0.55,
                    lifeMax: 1.15,
                    palette: [0xffd8ff, 0xe05cff, 0x9b66ff],
                  });
                }
                c.holder.visible = false;
              }
            }
            c.holder.rotation.x += dt * 7.5;
            c.holder.rotation.y += dt * 6.0;
          }

          rimMat.opacity = Math.max(0, (1 - Math.max(0, (p - 0.72) / 0.28)) * 0.72);
          if (actor.lightIndex >= 0) {
            const pl = lights[actor.lightIndex];
            const lp = Math.max(0, Math.min(1, (age - 0.45) / 0.3));
            pl.position.set(
              THREE.MathUtils.lerp(from.x, to.x, lp),
              groundAtTo + 1.8,
              THREE.MathUtils.lerp(from.z, to.z, lp),
            );
            pl.intensity = Math.max(0, Math.sin(p * Math.PI) * 3.8 * scaleBoost);
          }
        },
      };
      actor.lightIndex = claimLight(actor, 0xe05cff, 15);
    }

    // -------------------------------------------------------------------------
    // 13. ENERGY BEAM — Charge orb -> dual-layer core+halo beam + racing rings
    // -------------------------------------------------------------------------
    else {
      const duration = 0.8;
      const chargeMat = makeBasicMat(colBright, 0.95, true);
      const chargeOrb = new THREE.Mesh(meteorGeo, chargeMat);
      chargeOrb.position.copy(from);
      group.add(chargeOrb);

      const coreMat = makeBasicMat(0xffffff, 0.96, true);
      const haloMat = makeBasicMat(accentHex || colMid, 0.62, true);
      const coreBeam = new THREE.Mesh(unitCylGeo, coreMat);
      const haloBeam = new THREE.Mesh(unitCylGeo, haloMat);
      orientSegmentBetween(coreBeam, from, to, 0.14 * scaleBoost);
      orientSegmentBetween(haloBeam, from, to, 0.38 * scaleBoost);
      coreBeam.visible = false;
      haloBeam.visible = false;
      group.add(coreBeam);
      group.add(haloBeam);

      const pulseRings: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phase: number }[] = [];
      for (let i = 0; i < 4; i++) {
        const rm = makeBasicMat(i % 2 === 0 ? colBright : colMid, 0.85, true);
        const mesh = new THREE.Mesh(ringArcGeo, rm);
        mesh.visible = false;
        group.add(mesh);
        pulseRings.push({ mesh, mat: rm, phase: i / 4 });
      }

      const beamDir = TMP_DIR.subVectors(to, from).normalize().clone();
      const ringQuat = new THREE.Quaternion().setFromUnitVectors(UP_VEC, beamDir);

      let emitAcc = 0;
      let firedBeam = false;
      actor = {
        archetype,
        group,
        age: 0,
        duration,
        materials,
        lightIndex: -1,
        update: (dt, age, p) => {
          if (age < 0.16) {
            // Phase 1: Charge-up orb pulsing at caster
            const cp = age / 0.16;
            chargeOrb.visible = true;
            chargeOrb.scale.setScalar((0.25 + cp * 0.72) * scaleBoost);
            chargeOrb.rotation.y += dt * 14;
            coreBeam.visible = false;
            haloBeam.visible = false;
          } else {
            if (!firedBeam) {
              firedBeam = true;
              addShake(0.32);
            }
            const bp = Math.min(1, (age - 0.16) / 0.64);
            const fade = Math.max(0, 1 - bp * bp);
            const widthPulse = (0.85 + 0.25 * Math.sin(age * 42)) * (1 - bp * 0.45);
            chargeOrb.scale.setScalar(Math.max(0.05, 0.75 * fade * scaleBoost));
            chargeMat.opacity = fade * 0.92;

            coreBeam.visible = fade > 0.04;
            haloBeam.visible = fade > 0.04;
            orientSegmentBetween(coreBeam, from, to, 0.15 * widthPulse * scaleBoost);
            orientSegmentBetween(haloBeam, from, to, 0.42 * widthPulse * scaleBoost);
            coreMat.opacity = fade * 0.98;
            haloMat.opacity = fade * 0.64;

            for (const pr of pulseRings) {
              const t = (pr.phase + (age - 0.16) * 2.6) % 1;
              pr.mesh.visible = fade > 0.06;
              pr.mesh.position.lerpVectors(from, to, t);
              pr.mesh.quaternion.copy(ringQuat);
              const rr = (0.35 + Math.sin(t * Math.PI) * 0.55) * scaleBoost;
              pr.mesh.scale.setScalar(rr);
              pr.mat.opacity = fade * 0.85;
            }

            emitAcc += dt;
            if (bp < 0.75 && emitAcc >= 0.06) {
              emitAcc = 0;
              particles.spawnBurst({
                x: to.x,
                y: groundAtTo + 0.5,
                z: to.z,
                kind: PARTICLE_KIND.ENERGY,
                count: 7,
                speedMin: 3.2,
                speedMax: 7.8,
                upBias: 2.5,
                spread: 1.5,
                radiusMin: 0.1,
                radiusMax: 0.19,
                lifeMin: 0.45,
                lifeMax: 0.95,
                palette: [colBright, colMid, colDeep],
              });
            }
          }

          if (actor.lightIndex >= 0) {
            const pl = lights[actor.lightIndex];
            const lp = age < 0.16 ? 0 : Math.min(1, (age - 0.16) / 0.18);
            pl.position.set(
              THREE.MathUtils.lerp(from.x, to.x, lp),
              groundAtTo + 1.5,
              THREE.MathUtils.lerp(from.z, to.z, lp),
            );
            pl.intensity = Math.max(0, (1 - p) * 4.4 * scaleBoost);
          }
        },
      };
      actor.lightIndex = claimLight(actor, accentHex || colMid, 15);
    }

    markNoGroundAndTag(group);
    root.add(group);
    actors.push(actor);
    // Run an initial 0-step pose sync so Frame #0 already displays properly positioned meshes!
    actor.update(0, 0, 0);
    return archetype;
  };

  const tick: PhysicalSkillVfx3D['tick'] = (dt) => {
    const safeDt = Math.max(0, Math.min(0.08, dt));
    for (let i = actors.length - 1; i >= 0; i--) {
      const a = actors[i];
      a.age += safeDt;
      const p = Math.min(1, a.age / Math.max(0.01, a.duration));
      a.update(safeDt, a.age, p);
      if (a.age >= a.duration) {
        destroyActorAt(i);
      }
    }
  };

  const consumeCameraShake = (): number => {
    const val = pendingShake;
    pendingShake = 0;
    return val;
  };

  const getActiveCount = () => actors.length;

  const clearAll = () => {
    while (actors.length > 0) {
      destroyActorAt(actors.length - 1);
    }
    pendingShake = 0;
  };

  const dispose = () => {
    clearAll();
    for (const pl of lights) root.remove(pl);
    lights.length = 0;
    lightOwners.length = 0;
    for (const g of sharedGeos) g.dispose();
  };

  return {
    castMoveVfx,
    tick,
    consumeCameraShake,
    getActiveCount,
    clearAll,
    dispose,
  };
}
