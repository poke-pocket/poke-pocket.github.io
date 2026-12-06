import * as THREE from 'three';
import {
  PARTICLE_KIND,
  type PhysicalParticleField3D,
} from './physicalParticleField3D';
import { tagSceneCategory3D } from './pixelStylePipeline3D';
import type {
  DestructionWeatherContext,
  TerrainDeformationRegion,
  WorldDestructionRecoverySpeed,
} from './worldDestructionState3D';

/**
 * Shared Real 3D Surface Accumulation Engine (`worldSurfaceAccumulation3D`):
 *
 * Keeps **non-bedrock elemental accumulation layers** (Snow/Frost Drifts from Blizzard/Ice Beam
 * and Pooled Water Sheets from Hydro Pump/Surf) COMPLETELY SEPARATE from solid ground bedrock
 * deformation (`terrainMesh`):
 *  - Underlying grass/dirt/rock terrain stays genuinely untouched (never fake-lifted green ground!).
 *  - Dedicated terrain-conforming translucent 3D `snowMesh` (crisp pixel-shaded snowdrifts & ice crust)
 *    and `waterMesh` (animated rippled translucent water sheets with foam edges that naturally pool
 *    deeper into valleys & player-carved Earthquake/Meteor craters!) grow dynamically ON TOP of terrain.
 *  - Supports **unlimited additive stacking**, smooth kinetic buildup with continuous settling snow/water
 *    particles into `PhysicalParticleField3D`, natural weather melting/evaporation, and cross-element
 *    reactions (Fire melts Snow -> Water + Steam; Ice freezes Water -> Snow/Ice crust!).
 *  - Both meshes are marked `noGround = true` so characters genuinely wade through piled snow & pooled water!
 */

export type SurfaceAccumulationKind = 'snow' | 'water';

export interface SurfaceAccumulationDeposit {
  id: string;
  kind: SurfaceAccumulationKind;
  x: number;
  z: number;
  radius: number;
  thickness: number;
  originalThickness: number;
  dirAngle: number;
  seed: number;
  animProgress: number;
  animDuration: number;
}

export interface WorldSurfaceAccumulation3D {
  group: THREE.Group;
  snowMesh: THREE.Mesh;
  waterMesh: THREE.Mesh;
  /** Re-center the high-res local accumulation grid when player/arena center moves */
  setCenter: (cx: number, cz: number) => void;
  /** Deposit a new snowdrift or water pool layer (stacks infinitely & animates smoothly!) */
  addDeposit: (params: {
    kind: SurfaceAccumulationKind;
    x: number;
    z: number;
    radius: number;
    thickness: number;
    dirAngle?: number;
    seed?: number;
    instant?: boolean;
  }) => SurfaceAccumulationDeposit;
  /** Fire melts snow -> water + steam & evaporates water; Ice freezes water -> snow! */
  applyElementalReaction: (params: {
    kind: 'fire' | 'ice';
    x: number;
    z: number;
    radius: number;
    power: number;
  }) => { meltedSnow: number; evaporatedWater: number; frozenWater: number };
  /** Sample real accumulated snow & water thickness (meters) at world `(wx, wz)` */
  sampleDepthAt: (wx: number, wz: number) => { snow: number; water: number };
  /** Re-conform snow & water meshes onto updated terrain geometry (e.g. after Earthquake/Rock Slide!) */
  syncToTerrain: (bounds?: TerrainDeformationRegion) => void;
  /** Step smooth buildup animations, settling particles, and weather-driven melting/evaporation */
  tick: (
    dt: number,
    nowSec: number,
    weather: DestructionWeatherContext,
    recoverySpeed: WorldDestructionRecoverySpeed,
  ) => { changed: boolean };
  getDepositCount: () => number;
  clearAll: () => void;
  dispose: () => void;
}

const MAX_DEPOSITS = 320;

const RECOVERY_MULT: Record<WorldDestructionRecoverySpeed, number> = {
  permanent: 0,
  slow: 0.45,
  normal: 1.0,
  fast: 2.6,
};

function smoothstep01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

const SNOW_DRIFT_VERT = /* glsl */ `
attribute float aDepth;
varying float vDepth;
varying vec3 vWorldPos;
varying vec3 vNormalW;

void main() {
  vDepth = aDepth;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const SNOW_DRIFT_FRAG = /* glsl */ `
uniform float uTime;
uniform float uLightScale;

varying float vDepth;
varying vec3 vWorldPos;
varying vec3 vNormalW;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  if (vDepth < 0.025) discard;

  // Pixel-aligned frosty micro-grain (no blurry smears!)
  vec2 pxCell = floor(vWorldPos.xz * 4.5);
  float grain = hash21(pxCell);
  float sparkle = step(0.955, hash21(pxCell + floor(uTime * 1.6) * 0.13));

  vec3 sunDir = normalize(vec3(0.45, 0.85, 0.35));
  float ndl = clamp(dot(normalize(vNormalW), sunDir), 0.0, 1.0);
  // Quantized cel-pixel shading for crisp GBA/Ink-Style snowdrifts
  float band = floor(ndl * 4.0 + 0.35) / 4.0;

  vec3 shadowBlue = vec3(0.60, 0.82, 0.96);
  vec3 snowWhite = vec3(0.95, 0.99, 1.00);
  vec3 glacierCore = vec3(0.70, 0.93, 1.00);

  float thickFactor = clamp(vDepth / 1.4, 0.0, 1.0);
  vec3 baseCol = mix(snowWhite, glacierCore, thickFactor * 0.36);
  vec3 col = mix(shadowBlue, baseCol, 0.42 + band * 0.58);
  col += (grain - 0.5) * 0.05;
  col += vec3(0.18, 0.24, 0.28) * sparkle;
  col *= clamp(uLightScale, 0.45, 1.18);

  // Soft crisp snow edge fade
  float edgeAlpha = smoothstep(0.025, 0.11, vDepth);
  gl_FragColor = vec4(col, edgeAlpha * 0.96);
}
`;

const POOL_WATER_VERT = /* glsl */ `
attribute float aDepth;
uniform float uTime;

varying float vDepth;
varying vec3 vWorldPos;

void main() {
  vDepth = aDepth;
  vec3 pos = position;
  if (aDepth > 0.02) {
    float ripple = sin(pos.x * 2.1 + uTime * 3.4) * cos(pos.z * 1.9 - uTime * 2.8) * 0.025;
    pos.y += ripple * clamp(aDepth * 2.2, 0.0, 1.0);
  }
  vec4 wp = modelMatrix * vec4(pos, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const POOL_WATER_FRAG = /* glsl */ `
uniform float uTime;
uniform float uLightScale;

varying float vDepth;
varying vec3 vWorldPos;

void main() {
  if (vDepth < 0.02) discard;

  // Pixelated animated caustic ripples & shallow shoreline foam rim!
  vec2 uvPx = floor(vWorldPos.xz * 4.0) * 0.25;
  float w1 = sin(uvPx.x * 2.6 + uTime * 2.7 + sin(uvPx.y * 1.8));
  float w2 = cos(uvPx.y * 2.9 - uTime * 2.3 + cos(uvPx.x * 1.5));
  float caustic = smoothstep(0.52, 0.88, (w1 + w2) * 0.5 + 0.5);

  vec3 shallowCol = vec3(0.32, 0.78, 0.96);
  vec3 deepCol = vec3(0.09, 0.39, 0.72);
  vec3 foamCol = vec3(0.92, 0.98, 1.00);

  float depthT = clamp(vDepth / 1.1, 0.0, 1.0);
  vec3 col = mix(shallowCol, deepCol, depthT);

  // Crisp frothy shoreline foam band where water laps shallowly over terrain
  float shoreFoam = 1.0 - smoothstep(0.02, 0.13, vDepth);
  float foamNoise = step(0.42, sin(uvPx.x * 3.5 + uvPx.y * 3.1 + uTime * 2.2) * 0.5 + 0.5);
  col = mix(col, foamCol, clamp(shoreFoam * 0.82 + caustic * 0.26 + shoreFoam * foamNoise * 0.25, 0.0, 0.92));
  col *= clamp(uLightScale, 0.45, 1.18);

  float alpha = mix(0.58, 0.86, depthT) * smoothstep(0.02, 0.075, vDepth);
  gl_FragColor = vec4(col, alpha);
}
`;

export function createWorldSurfaceAccumulation3D(params: {
  root: THREE.Object3D;
  particles: PhysicalParticleField3D;
  getTerrainHeight: (wx: number, wz: number) => number;
  span?: number;
  segs?: number;
}): WorldSurfaceAccumulation3D {
  const { root, particles, getTerrainHeight } = params;
  const span = params.span ?? 148;
  const segs = params.segs ?? 108;
  const halfSpan = span * 0.5;
  const step = span / segs;

  const group = new THREE.Group();
  group.name = 'World_Surface_Accumulation_3D';
  group.userData.noGround = true;

  const createLayerMesh = (
    name: string,
    vertShader: string,
    fragShader: string,
    renderOrder: number,
  ) => {
    const geo = new THREE.PlaneGeometry(span, span, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const cnt = geo.attributes.position.count;
    const depthArr = new Float32Array(cnt);
    const depthAttr = new THREE.BufferAttribute(depthArr, 1);
    depthAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aDepth', depthAttr);

    const hasDom = typeof document !== 'undefined';
    const mat: THREE.Material = hasDom
      ? new THREE.ShaderMaterial({
          vertexShader: vertShader,
          fragmentShader: fragShader,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -2,
          uniforms: {
            uTime: { value: 0 },
            uLightScale: { value: 1.0 },
          },
        })
      : new THREE.MeshBasicMaterial({
          color: name.includes('Snow') ? 0xeefaff : 0x38bdf8,
          transparent: true,
          opacity: 0.78,
        });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    mesh.visible = false;
    mesh.renderOrder = renderOrder;
    mesh.userData.noGround = true;
    mesh.frustumCulled = false;
    tagSceneCategory3D(mesh, 'vfx');
    group.add(mesh);
    return { geo, mat, mesh, depthAttr, depthArr };
  };

  const snowLayer = createLayerMesh('Accumulation_Snow_Layer', SNOW_DRIFT_VERT, SNOW_DRIFT_FRAG, 2);
  const waterLayer = createLayerMesh('Accumulation_Water_Layer', POOL_WATER_VERT, POOL_WATER_FRAG, 3);
  root.add(group);

  const deposits: SurfaceAccumulationDeposit[] = [];
  let centerX = 0;
  let centerZ = 0;
  let nextSeq = 1;
  let dirty = false;

  const evalSingleDeposit = (d: SurfaceAccumulationDeposit, wx: number, wz: number): number => {
    const dx = wx - d.x;
    const dz = wz - d.z;
    const r = Math.max(0.5, d.radius);
    const maxR = r * 1.48;
    if (dx * dx + dz * dz >= maxR * maxR) return 0;

    const animT =
      d.animProgress < 1
        ? 1 - Math.pow(1 - Math.max(0, Math.min(1, d.animProgress)), 2.8)
        : 1;
    if (animT <= 0.002) return 0;

    const cosA = Math.cos(-d.dirAngle);
    const sinA = Math.sin(-d.dirAngle);
    const lx = dx * cosA - dz * sinA;
    const lz = dx * sinA + dz * cosA;
    const ang = Math.atan2(dz, dx);

    // Organic irregular snowdrift / puddle outline (never a sterile circle!)
    const warp =
      1.0 +
      0.22 * Math.sin(ang * 3 + d.seed * 1.17) +
      0.13 * Math.cos(ang * 5 - d.seed * 1.83) +
      0.08 * Math.sin(ang * 7 + d.seed * 2.51);

    if (d.kind === 'snow') {
      // Wind-sculpted elongated snowdrift mound + subtle frosty chevron ridges!
      const stretchX = lx * 0.82;
      const stretchZ = lz * 1.08;
      const effD = Math.hypot(stretchX, stretchZ) / Math.max(0.4, r * warp);
      if (effD >= 1.15) return 0;
      const mound = Math.pow(1.0 - smoothstep01(effD / 1.15), 1.35);
      const driftRipple = 0.84 + 0.16 * Math.sin(lx * 1.45 - Math.abs(lz) * 0.85 + d.seed);
      return d.thickness * animT * mound * driftRipple;
    }

    // Pooled water sheet: wider organic puddle spread that smoothly floods dips!
    const stretchX = lx * 0.78;
    const stretchZ = lz * 1.04;
    const effD = Math.hypot(stretchX, stretchZ) / Math.max(0.4, r * warp);
    if (effD >= 1.2) return 0;
    const sheet = Math.pow(1.0 - smoothstep01(effD / 1.2), 0.9);
    return d.thickness * animT * sheet;
  };

  const sampleDepthAt = (wx: number, wz: number): { snow: number; water: number } => {
    if (deposits.length === 0) return { snow: 0, water: 0 };
    let snow = 0;
    let water = 0;
    for (let i = 0; i < deposits.length; i++) {
      const dep = deposits[i];
      const v = evalSingleDeposit(dep, wx, wz);
      if (v <= 0) continue;
      if (dep.kind === 'snow') snow += v;
      else water += v;
    }
    return { snow, water };
  };

  const syncToTerrain = (bounds?: TerrainDeformationRegion) => {
    const hasSnow = deposits.some((d) => d.kind === 'snow' && d.thickness > 0.015);
    const hasWater = deposits.some((d) => d.kind === 'water' && d.thickness > 0.015);
    snowLayer.mesh.visible = hasSnow;
    waterLayer.mesh.visible = hasWater;

    if (!hasSnow && !hasWater) {
      dirty = false;
      return;
    }

    const sPos = snowLayer.geo.attributes.position as THREE.BufferAttribute;
    const sArr = sPos.array as Float32Array;
    const wPos = waterLayer.geo.attributes.position as THREE.BufferAttribute;
    const wArr = wPos.array as Float32Array;
    const cnt = sPos.count;

    const pad = step * 2.5;
    const useBounds = Boolean(bounds);
    const minX = bounds ? bounds.minX - pad : -Infinity;
    const maxX = bounds ? bounds.maxX + pad : Infinity;
    const minZ = bounds ? bounds.minZ - pad : -Infinity;
    const maxZ = bounds ? bounds.maxZ + pad : Infinity;

    for (let i = 0, p = 0; i < cnt; i++, p += 3) {
      const wx = centerX + sArr[p];
      const wz = centerZ + sArr[p + 2];
      if (useBounds && (wx < minX || wx > maxX || wz < minZ || wz > maxZ)) continue;

      const groundY = getTerrainHeight(wx, wz);
      const { snow, water } = sampleDepthAt(wx, wz);

      // Snow sits ON TOP of untouched ground (+0.03m bias when present, tucked under ground when zero!)
      snowLayer.depthArr[i] = snow;
      if (snow > 0.018) {
        sArr[p + 1] = groundY + 0.03 + snow;
      } else {
        sArr[p + 1] = groundY - 0.3;
      }

      // Water pools realistically ON TOP of ground & slightly thicker in local dips/craters!
      let pooledWater = water;
      if (pooledWater > 0.015) {
        // Sample 4 neighbors to detect concave basin/crater pocket so water pools slightly deeper inside depressions!
        const avgNbr =
          (getTerrainHeight(wx + step * 2, wz) +
            getTerrainHeight(wx - step * 2, wz) +
            getTerrainHeight(wx, wz + step * 2) +
            getTerrainHeight(wx, wz - step * 2)) *
          0.25;
        const basinBonus = Math.max(0, Math.min(0.65, (avgNbr - groundY) * 0.55));
        pooledWater += basinBonus;
        waterLayer.depthArr[i] = pooledWater;
        wArr[p + 1] = groundY + 0.025 + pooledWater;
      } else {
        waterLayer.depthArr[i] = 0;
        wArr[p + 1] = groundY - 0.3;
      }
    }

    if (hasSnow) {
      sPos.needsUpdate = true;
      snowLayer.depthAttr.needsUpdate = true;
      snowLayer.geo.computeVertexNormals();
    }
    if (hasWater) {
      wPos.needsUpdate = true;
      waterLayer.depthAttr.needsUpdate = true;
    }
    dirty = false;
  };

  const setCenter = (cx: number, cz: number) => {
    centerX = cx;
    centerZ = cz;
    snowLayer.mesh.position.set(cx, 0, cz);
    waterLayer.mesh.position.set(cx, 0, cz);
    dirty = true;
    syncToTerrain();
  };

  const addDeposit: WorldSurfaceAccumulation3D['addDeposit'] = ({
    kind,
    x,
    z,
    radius,
    thickness,
    dirAngle = 0,
    seed,
    instant = false,
  }) => {
    const chosenSeed =
      typeof seed === 'number' && Number.isFinite(seed)
        ? seed
        : (((nextSeq * 7.31 + x * 0.41 + z * 0.59) % 97) + 97) % 97;

    const dep: SurfaceAccumulationDeposit = {
      id: `acc_${kind}_${nextSeq++}`,
      kind,
      x,
      z,
      radius: Math.max(1.4, Math.min(9.5, radius)),
      thickness: Math.max(0.14, Math.min(1.65, thickness)),
      originalThickness: Math.max(0.14, Math.min(1.65, thickness)),
      dirAngle,
      seed: chosenSeed,
      animProgress: instant ? 1 : 0,
      animDuration: kind === 'snow' ? 0.68 : 0.54,
    };

    deposits.push(dep);
    if (deposits.length > MAX_DEPOSITS) {
      // Coalesce oldest overflow deposit into a nearby settled deposit of the same kind (uncapped stacking!)
      const oldest = deposits.shift()!;
      for (let i = 0; i < deposits.length; i++) {
        const tgt = deposits[i];
        if (
          tgt.kind === oldest.kind &&
          tgt.animProgress >= 1 &&
          Math.hypot(tgt.x - oldest.x, tgt.z - oldest.z) <= Math.max(tgt.radius, oldest.radius) * 0.85
        ) {
          tgt.thickness += oldest.thickness;
          tgt.originalThickness = Math.max(tgt.originalThickness, tgt.thickness);
          tgt.radius = Math.max(tgt.radius, oldest.radius);
          break;
        }
      }
    }

    // Immediate realistic settling particle blanket (snow flurries / water spray ripples)!
    const gy = getTerrainHeight(x, z);
    if (kind === 'snow') {
      particles.spawnBurst({
        x,
        y: gy + 1.4,
        z,
        kind: PARTICLE_KIND.ICE,
        count: 26,
        speedMin: 1.2,
        speedMax: 4.2,
        upBias: 1.6,
        spread: Math.min(2.6, dep.radius * 0.55),
        radiusMin: 0.08,
        radiusMax: 0.16,
        lifeMin: 1.4,
        lifeMax: 2.8,
        palette: [0xffffff, 0xe8f9ff, 0xa8e6ff, 0x74d4ff],
      });
    } else {
      particles.spawnBurst({
        x,
        y: gy + 0.45,
        z,
        kind: PARTICLE_KIND.WATER,
        count: 28,
        speedMin: 2.4,
        speedMax: 6.4,
        upBias: 2.8,
        spread: Math.min(2.5, dep.radius * 0.52),
        radiusMin: 0.09,
        radiusMax: 0.18,
        lifeMin: 1.5,
        lifeMax: 3.2,
        palette: [0x228be6, 0x4dabf7, 0xb8f0ff, 0xf2fbff],
      });
    }

    dirty = true;
    const pad = dep.radius * 1.5;
    if (instant) {
      syncToTerrain({ minX: x - pad, maxX: x + pad, minZ: z - pad, maxZ: z + pad });
    }
    return dep;
  };

  const applyElementalReaction: WorldSurfaceAccumulation3D['applyElementalReaction'] = ({
    kind,
    x,
    z,
    radius,
    power,
  }) => {
    let meltedSnow = 0;
    let evaporatedWater = 0;
    let frozenWater = 0;
    const reach = Math.max(1.5, radius);
    const factor = Math.max(0.35, Math.min(1.0, power / 80));

    for (let i = deposits.length - 1; i >= 0; i--) {
      const d = deposits[i];
      if (Math.hypot(d.x - x, d.z - z) > reach + d.radius * 0.75) continue;

      if (kind === 'fire' && d.kind === 'snow') {
        const meltAmt = Math.min(d.thickness, 0.45 * factor);
        d.thickness -= meltAmt;
        meltedSnow += meltAmt;
        if (d.thickness <= 0.03) {
          deposits.splice(i, 1);
        }
        // Melted snow turns into real pooled meltwater + billowing steam!
        addDeposit({
          kind: 'water',
          x: d.x,
          z: d.z,
          radius: d.radius * 0.92,
          thickness: Math.max(0.14, meltAmt * 0.55),
          dirAngle: d.dirAngle,
        });
        particles.spawnBurst({
          x: d.x,
          y: getTerrainHeight(d.x, d.z) + 0.5,
          z: d.z,
          kind: PARTICLE_KIND.STEAM,
          count: 14,
          speedMin: 1.0,
          speedMax: 2.8,
          upBias: 3.8,
          radiusMin: 0.16,
          radiusMax: 0.32,
          lifeMin: 0.9,
          lifeMax: 1.8,
          palette: [0xeaf4ff, 0xd4e8f8, 0xffffff],
        });
        dirty = true;
      } else if (kind === 'fire' && d.kind === 'water') {
        const evapAmt = Math.min(d.thickness, 0.38 * factor);
        d.thickness -= evapAmt;
        evaporatedWater += evapAmt;
        if (d.thickness <= 0.03) {
          deposits.splice(i, 1);
        }
        particles.spawnBurst({
          x: d.x,
          y: getTerrainHeight(d.x, d.z) + 0.4,
          z: d.z,
          kind: PARTICLE_KIND.STEAM,
          count: 16,
          speedMin: 1.2,
          speedMax: 3.2,
          upBias: 4.2,
          radiusMin: 0.18,
          radiusMax: 0.34,
          lifeMin: 1.0,
          lifeMax: 2.0,
          palette: [0xf2f8ff, 0xd8ecfc, 0xffffff],
        });
        dirty = true;
      } else if (kind === 'ice' && d.kind === 'water') {
        // Flash-freeze pooled water straight into a raised crystalline snow/ice layer!
        d.kind = 'snow';
        d.thickness = Math.min(2.2, d.thickness * 1.15 + 0.12);
        d.animProgress = 0.25;
        frozenWater += d.thickness;
        dirty = true;
      }
    }

    if (dirty) {
      syncToTerrain({ minX: x - reach * 1.8, maxX: x + reach * 1.8, minZ: z - reach * 1.8, maxZ: z + reach * 1.8 });
    }
    return { meltedSnow, evaporatedWater, frozenWater };
  };

  let settleEmitAcc = 0;

  const tick: WorldSurfaceAccumulation3D['tick'] = (dt, nowSec, weather, recoverySpeed) => {
    const safeDt = Math.max(0, Math.min(0.25, dt));
    const speedMult = RECOVERY_MULT[recoverySpeed] ?? 1.0;

    if (snowLayer.mat instanceof THREE.ShaderMaterial) {
      snowLayer.mat.uniforms.uTime.value = nowSec;
      snowLayer.mat.uniforms.uLightScale.value = 1.0 - weather.wetness * 0.12;
    }
    if (waterLayer.mat instanceof THREE.ShaderMaterial) {
      waterLayer.mat.uniforms.uTime.value = nowSec;
      waterLayer.mat.uniforms.uLightScale.value = 1.0 - weather.wetness * 0.1;
    }

    let animChanged = false;
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    settleEmitAcc += safeDt;
    const emitNow = settleEmitAcc >= 0.08;
    if (emitNow) settleEmitAcc = 0;

    for (let i = deposits.length - 1; i >= 0; i--) {
      const d = deposits[i];
      if (d.animProgress < 1 && safeDt > 0) {
        d.animProgress = Math.min(1, d.animProgress + safeDt / Math.max(0.15, d.animDuration));
        animChanged = true;
        const pad = d.radius * 1.5;
        if (d.x - pad < minX) minX = d.x - pad;
        if (d.x + pad > maxX) maxX = d.x + pad;
        if (d.z - pad < minZ) minZ = d.z - pad;
        if (d.z + pad > maxZ) maxZ = d.z + pad;

        // Emit soft settling flakes / ripples while surface accumulates!
        if (emitNow) {
          const ang = Math.random() * Math.PI * 2;
          const rr = Math.random() * d.radius * 0.85;
          const px = d.x + Math.cos(ang) * rr;
          const pz = d.z + Math.sin(ang) * rr;
          const py = getTerrainHeight(px, pz);
          if (d.kind === 'snow') {
            particles.spawnBurst({
              x: px,
              y: py + 1.2 + d.thickness,
              z: pz,
              kind: PARTICLE_KIND.ICE,
              count: 4,
              speedMin: 0.4,
              speedMax: 1.6,
              upBias: 0.6,
              radiusMin: 0.07,
              radiusMax: 0.14,
              lifeMin: 0.9,
              lifeMax: 1.8,
              palette: [0xffffff, 0xe8f9ff, 0xa8e6ff],
            });
          } else {
            particles.spawnBurst({
              x: px,
              y: py + 0.15 + d.thickness,
              z: pz,
              kind: PARTICLE_KIND.WATER,
              count: 4,
              speedMin: 1.0,
              speedMax: 2.8,
              upBias: 1.6,
              radiusMin: 0.08,
              radiusMax: 0.14,
              lifeMin: 0.7,
              lifeMax: 1.5,
              palette: [0x38bdf8, 0xb8f0ff, 0xffffff],
            });
          }
        }
      }

      // Natural weather-driven melting (snow) & evaporation (water)
      if (speedMult > 0 && safeDt > 0) {
        let decayPerSec = 0;
        if (d.kind === 'snow') {
          if (weather.tempC <= 0 || weather.snowCover > 0.45) {
            decayPerSec = (1 / 1200) * speedMult;
          } else {
            const meltBoost = 1 + Math.max(0, weather.tempC - 8) * 0.12 + weather.heatDry * 2.0;
            decayPerSec = (1 / 210) * meltBoost * speedMult;
          }
        } else {
          if (weather.wetness > 0.45) {
            decayPerSec = (1 / 650) * speedMult;
          } else {
            const evapBoost = 1 + weather.heatDry * 2.4 + Math.max(0, weather.tempC - 16) * 0.09;
            decayPerSec = (1 / 180) * evapBoost * speedMult;
          }
        }
        const prevStep = Math.floor(d.thickness * 18);
        d.thickness = Math.max(0, d.thickness - d.originalThickness * decayPerSec * safeDt);
        if (d.thickness <= 0.025) {
          deposits.splice(i, 1);
          dirty = true;
        } else if (Math.floor(d.thickness * 18) !== prevStep) {
          dirty = true;
        }
      }
    }

    const changed = animChanged || dirty;
    if (dirty) {
      syncToTerrain();
    } else if (animChanged && Number.isFinite(minX)) {
      syncToTerrain({ minX, maxX, minZ, maxZ });
    }
    return { changed };
  };

  const getDepositCount = () => deposits.length;

  const clearAll = () => {
    deposits.length = 0;
    snowLayer.depthArr.fill(0);
    waterLayer.depthArr.fill(0);
    snowLayer.depthAttr.needsUpdate = true;
    waterLayer.depthAttr.needsUpdate = true;
    snowLayer.mesh.visible = false;
    waterLayer.mesh.visible = false;
    dirty = false;
  };

  const dispose = () => {
    clearAll();
    root.remove(group);
    snowLayer.geo.dispose();
    snowLayer.mat.dispose();
    waterLayer.geo.dispose();
    waterLayer.mat.dispose();
  };

  // Suppress unused variable lint if halfSpan only needed later
  void halfSpan;

  return {
    group,
    snowMesh: snowLayer.mesh,
    waterMesh: waterLayer.mesh,
    setCenter,
    addDeposit,
    applyElementalReaction,
    sampleDepthAt,
    syncToTerrain,
    tick,
    getDepositCount,
    clearAll,
    dispose,
  };
}
