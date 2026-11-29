import * as THREE from 'three';

export interface ActiveShadowLamp3D {
  x: number;
  y: number;
  z: number;
}

export interface GlobalShadowLightState3D {
  /** Normalized direction FROM ground TOWARD the sun/moon */
  sunDirX: number;
  sunDirY: number;
  sunDirZ: number;
  /** 0 at full night -> 1 at bright midday */
  daylightFactor: number;
  /** 0 clear sky -> 1 thick overcast / storm */
  overcastSoftness: number;
  /** 0 lamps off (day) -> 1 streetlights fully lit (night) */
  lampGlow: number;
  /** Reusable pre-allocated slots for up to 16 nearest active 3-story streetlights */
  activeLamps: ActiveShadowLamp3D[];
  activeLampCount: number;
}

const MAX_ACTIVE_SHADOW_LAMPS = 16;

export const GLOBAL_SHADOW_LIGHT_STATE: GlobalShadowLightState3D = {
  sunDirX: 0.45,
  sunDirY: 0.78,
  sunDirZ: 0.42,
  daylightFactor: 1,
  overcastSoftness: 0,
  lampGlow: 0,
  activeLamps: Array.from({ length: MAX_ACTIVE_SHADOW_LAMPS }, () => ({ x: 0, y: 0, z: 0 })),
  activeLampCount: 0,
};

const SHARED_SHADOW_COLOR_UNIFORM = { value: new THREE.Color(0x0c1424) };

/**
 * Shared 2-triangle ground shadow quad anchored right behind the character's feet:
 * - X spans [-0.5, +0.5] (scaled by sprite width)
 * - Z spans [-0.14, +0.86] so sprite feet (v ≈ 0.14) sit directly at local (0, 0, 0)
 *   and the head (v = 1) projects cleanly along +Z when rotated by atan2(dirX, dirZ).
 */
export const GROUND_SILHOUETTE_SHADOW_GEO: THREE.BufferGeometry = (() => {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array([
    -0.5, 0, -0.14,
     0.5, 0, -0.14,
    -0.5, 0,  0.86,
     0.5, 0,  0.86,
  ]);
  const uvs = new Float32Array([
    0, 0,
    1, 0,
    0, 1,
    1, 1,
  ]);
  const normals = new Float32Array([
    0, 1, 0,
    0, 1, 0,
    0, 1, 0,
    0, 1, 0,
  ]);
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setIndex([0, 2, 1, 1, 2, 3]);
  geo.computeBoundingSphere();
  return geo;
})();

const SPRITE_SHADOW_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SPRITE_SHADOW_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uShadowColor;
  uniform float uOpacity;
  uniform float uContactStrength;
  uniform float uFlipX;
  uniform float uHasMap;
  varying vec2 vUv;

  void main() {
    float castAlpha = 0.0;
    if (uHasMap > 0.5) {
      vec2 sampleUv = vec2(uFlipX < 0.0 ? 1.0 - vUv.x : vUv.x, vUv.y);
      float spriteAlpha = texture2D(uMap, sampleUv).a;
      float silMask = smoothstep(0.16, 0.34, spriteAlpha);
      // Soft penumbra fade from crisp feet (v=0) toward the head tip (v=1)
      float penumbra = mix(1.0, 0.54, pow(vUv.y, 1.15));
      castAlpha = silMask * uOpacity * penumbra;
    }

    // Subtle grounded contact AO right under boots/paws (bridges sprite bottom padding & anchors weight at noon/overcast)
    vec2 footDelta = vec2((vUv.x - 0.5) / 0.25, (vUv.y - 0.14) / 0.12);
    float contactAlpha = exp(-dot(footDelta, footDelta) * 2.2) * uContactStrength;

    float finalAlpha = max(castAlpha, contactAlpha);
    if (finalAlpha < 0.015) discard;
    gl_FragColor = vec4(uShadowColor, finalAlpha);
  }
`;

export interface SpriteShadowUniforms {
  uMap: { value: THREE.Texture | null };
  uShadowColor: { value: THREE.Color };
  uOpacity: { value: number };
  uContactStrength: { value: number };
  uFlipX: { value: number };
  uHasMap: { value: number };
}

/**
 * Updates global sun/moon direction, weather softness, shadow tint, and active nearby streetlights
 * once per frame from `applyLiveSolarAtmosphere` (zero per-frame heap allocations).
 */
export function syncGlobalSpriteShadowEnvironment3D(opts: {
  sunDirX: number;
  sunDirY: number;
  sunDirZ: number;
  daylightFactor: number;
  overcastSoftness: number;
  lampGlow: number;
}): void {
  const len = Math.hypot(opts.sunDirX, opts.sunDirY, opts.sunDirZ) || 1;
  GLOBAL_SHADOW_LIGHT_STATE.sunDirX = opts.sunDirX / len;
  GLOBAL_SHADOW_LIGHT_STATE.sunDirY = Math.max(0.22, opts.sunDirY / len);
  GLOBAL_SHADOW_LIGHT_STATE.sunDirZ = opts.sunDirZ / len;
  GLOBAL_SHADOW_LIGHT_STATE.daylightFactor = Math.max(0, Math.min(1, opts.daylightFactor));
  GLOBAL_SHADOW_LIGHT_STATE.overcastSoftness = Math.max(0, Math.min(1, opts.overcastSoftness));
  GLOBAL_SHADOW_LIGHT_STATE.lampGlow = Math.max(0, Math.min(1, opts.lampGlow));

  // Cool slate-blue daytime shadows -> deeper indigo-black nocturnal shadows
  const df = GLOBAL_SHADOW_LIGHT_STATE.daylightFactor;
  SHARED_SHADOW_COLOR_UNIFORM.value.setRGB(
    0.03 + df * 0.045,
    0.04 + df * 0.06,
    0.08 + df * 0.09,
  );
}

/**
 * Populates the nearest active streetlights around the camera focus for zero-allocation night shadow projection.
 */
export function syncGlobalShadowActiveLamps3D(
  lamps: ReadonlyArray<{ x: number; y: number; z: number }>,
): void {
  const count = Math.min(MAX_ACTIVE_SHADOW_LAMPS, lamps.length);
  GLOBAL_SHADOW_LIGHT_STATE.activeLampCount = count;
  for (let i = 0; i < count; i++) {
    const src = lamps[i];
    const dst = GLOBAL_SHADOW_LIGHT_STATE.activeLamps[i];
    dst.x = src.x;
    dst.y = src.y;
    dst.z = src.z;
  }
}

/**
 * Creates a GPU-shared silhouette shadow mesh for any upright pixel-art character, Pokémon, or NPC.
 * All instances share ONE compiled GLSL shader program and ONE 2-triangle geometry!
 */
export function createDynamicSpriteShadowMesh(
  sourceMat?: THREE.MeshBasicMaterial | null,
): THREE.Mesh {
  const initialMap = sourceMat?.map ?? null;
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: initialMap },
      uShadowColor: SHARED_SHADOW_COLOR_UNIFORM,
      uOpacity: { value: 0.42 },
      uContactStrength: { value: 0.22 },
      uFlipX: { value: 1.0 },
      uHasMap: { value: initialMap ? 1.0 : 0.0 },
    },
    vertexShader: SPRITE_SHADOW_VERT,
    fragmentShader: SPRITE_SHADOW_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -14,
    polygonOffsetUnits: -14,
  });
  mat.customProgramCacheKey = () => 'pk_hd2d_sprite_silhouette_shadow_v1';
  const mesh = new THREE.Mesh(GROUND_SILHOUETTE_SHADOW_GEO, mat);
  mesh.frustumCulled = false;
  // Render right after additive streetlight ground pools (renderOrder=6) and before volumetric cones (renderOrder=8)
  // so character silhouettes realistically darken the warm lit pavement underneath 3-story streetlights!
  mesh.renderOrder = 7;
  mesh.userData.isDynamicSpriteShadow = true;
  return mesh;
}

export interface SolvedShadowProjection3D {
  /** Normalized horizontal direction along which the shadow stretches (away from light) */
  dirX: number;
  dirZ: number;
  /** Length multiplier relative to sprite height */
  lengthScale: number;
  /** Cast silhouette opacity */
  opacity: number;
  /** Subtle foot contact AO opacity */
  contactStrength: number;
  /** Horizontal offset when character is airborne (jumps / flying) */
  airOffsetScale: number;
}

const SCRATCH_SOLVE: SolvedShadowProjection3D = {
  dirX: -0.6,
  dirZ: -0.8,
  lengthScale: 1.0,
  opacity: 0.42,
  contactStrength: 0.22,
  airOffsetScale: 0.45,
};

/**
 * Solves the physically driven shadow direction, stretch length, and softness at world position (wx, wy, wz)
 * using the live sun/moon vector, weather overcast diffusion, and irradiance-weighted nearby 3-story streetlights.
 */
export function solveDynamicShadowProjectionAt3D(
  wx: number,
  wy: number,
  wz: number,
  airHeight = 0,
  indoor = false,
  out: SolvedShadowProjection3D = SCRATCH_SOLVE,
): SolvedShadowProjection3D {
  const st = GLOBAL_SHADOW_LIGHT_STATE;
  const ah = Math.max(0, airHeight);
  const airFade = 1 / (1 + ah * 0.14);
  const contactAirFade = Math.max(0, 1 - ah * 1.45);

  if (indoor) {
    // Soft overhead interior ceiling lighting
    out.dirX = 0.22;
    out.dirZ = 0.975;
    out.lengthScale = 0.46;
    out.opacity = 0.28 * airFade;
    out.contactStrength = 0.24 * contactAirFade;
    out.airOffsetScale = 0.18;
    return out;
  }

  let lightX = st.sunDirX;
  let lightY = st.sunDirY;
  let lightZ = st.sunDirZ;
  let directionalStrength = 1.0 - st.overcastSoftness * 0.62;

  if (st.lampGlow > 0.04) {
    // At dusk/night: irradiance-weighted blend of ambient sun/moon + nearby 3-story streetlights.
    // Between two symmetric lamps, opposite horizontal components cancel smoothly -> ZERO 180-degree snap flips!
    const skyWeight = (0.20 + st.daylightFactor * 1.15) * (1.0 - st.overcastSoftness * 0.55);
    let sumX = st.sunDirX * skyWeight;
    let sumY = st.sunDirY * skyWeight;
    let sumZ = st.sunDirZ * skyWeight;
    let lampInfluence = 0;

    const lampCount = st.activeLampCount;
    const lamps = st.activeLamps;
    for (let i = 0; i < lampCount; i++) {
      const lm = lamps[i];
      const dx = lm.x - wx;
      const dz = lm.z - wz;
      const hDistSq = dx * dx + dz * dz;
      if (hDistSq > 961) continue; // > 31m away
      const dy = Math.max(2.2, lm.y - wy);
      const hDist = Math.sqrt(hDistSq);
      const t = 1 - hDist / 31;
      const w = st.lampGlow * 2.6 * t * t;
      const invD = 1 / Math.sqrt(hDistSq + dy * dy);
      sumX += dx * invD * w;
      sumY += dy * invD * w;
      sumZ += dz * invD * w;
      lampInfluence += w;
    }

    const sumLen = Math.hypot(sumX, sumY, sumZ) || 1;
    lightX = sumX / sumLen;
    lightY = Math.max(0.24, sumY / sumLen);
    lightZ = sumZ / sumLen;

    // Nighttime directional clarity rises strongly near lit streetlights and softens out in moonlit countryside
    const moonBase = 0.56 * (1.0 - st.overcastSoftness * 0.55);
    const lampBoost = Math.min(1.0, lampInfluence * 0.72);
    directionalStrength = Math.max(
      st.daylightFactor * directionalStrength,
      Math.min(1.0, moonBase + lampBoost * 0.58),
    );
  }

  // Shadow stretches strictly AWAY from the resolved light vector (-lightX, -lightZ)
  const hMag = Math.hypot(lightX, lightZ);
  if (hMag > 0.015) {
    out.dirX = -lightX / hMag;
    out.dirZ = -lightZ / hMag;
  } else {
    // Directly under an overhead light / zenith sun: keep a tiny stable lean so rotation never NaNs
    out.dirX = 0;
    out.dirZ = 1;
  }

  // Geometric projection length = cot(elevation) = hMag / lightY, gracefully clamped for HD-2D readability
  const tanRatio = hMag / Math.max(0.26, lightY);
  out.lengthScale = Math.max(0.36, Math.min(1.85, 0.34 + tanRatio * 0.78));

  // Crisp shadow under clear sun or bright streetlight; soft diffused shadow on rainy/overcast days or deep dark night
  const baseOpacity = 0.18 + directionalStrength * 0.31;
  out.opacity = baseOpacity * airFade;
  out.contactStrength = (0.16 + (1 - directionalStrength) * 0.11) * contactAirFade;
  out.airOffsetScale = Math.min(1.25, tanRatio * 0.62);
  return out;
}

export interface UpdateSpriteShadowOpts {
  /** World X/Y/Z used for streetlight & sun projection */
  worldX: number;
  worldY: number;
  worldZ: number;
  /** Local placement X/Y/Z (equals world coordinates for root-scene entities; town-local for town-group citizens) */
  localX?: number;
  localY?: number;
  localZ?: number;
  /** Height of the character's feet above groundY (jumps, hovering, flying) */
  airHeight?: number;
  /** Explicit sprite world width/height (defaults to Math.abs(sprite.scale.x / y)) */
  width?: number;
  height?: number;
  /** Whether the character is currently inside a building interior */
  indoor?: boolean;
}

/**
 * Syncs a dynamic silhouette shadow mesh with its character sprite's live animation frame,
 * horizontal facing flip, air altitude, and the dominant light source at its world position.
 */
export function updateDynamicSpriteShadow3D(
  shadow: THREE.Mesh | null | undefined,
  sprite: THREE.Mesh | null | undefined,
  opts: UpdateSpriteShadowOpts,
): void {
  if (!shadow || !sprite) return;
  const mat = shadow.material as THREE.ShaderMaterial;
  const uniforms = mat?.uniforms as unknown as SpriteShadowUniforms | undefined;
  const spriteMat = sprite.material as THREE.MeshBasicMaterial | undefined;
  const w = opts.width ?? Math.abs(sprite.scale.x);
  const h = opts.height ?? Math.abs(sprite.scale.y);
  const airH = Math.max(0, opts.airHeight ?? 0);

  const proj = solveDynamicShadowProjectionAt3D(
    opts.worldX,
    opts.worldY,
    opts.worldZ,
    airH,
    Boolean(opts.indoor),
  );

  const lx = opts.localX ?? opts.worldX;
  const ly = opts.localY ?? opts.worldY;
  const lz = opts.localZ ?? opts.worldZ;
  const airShift = airH * proj.airOffsetScale;

  const shadowYaw = Math.atan2(proj.dirX, proj.dirZ);
  shadow.position.set(
    lx + proj.dirX * airShift,
    ly + 0.055,
    lz + proj.dirZ * airShift,
  );
  shadow.rotation.set(0, shadowYaw, 0);
  shadow.scale.set(Math.max(0.25, w * 0.94), 1, Math.max(0.25, h * proj.lengthScale));

  if (uniforms && uniforms.uMap) {
    const tex = spriteMat?.map ?? null;
    if (uniforms.uMap.value !== tex) {
      uniforms.uMap.value = tex;
    }
    uniforms.uHasMap.value = tex ? 1.0 : 0.0;
    // Keep left/right silhouette limbs aligned with the upright billboard from any camera yaw & light angle!
    const baseFlip = sprite.scale.x < 0 ? -1.0 : 1.0;
    const alignMirror = Math.cos(shadowYaw - sprite.rotation.y) < 0 ? -1.0 : 1.0;
    uniforms.uFlipX.value = baseFlip * alignMirror;
    uniforms.uOpacity.value = proj.opacity;
    uniforms.uContactStrength.value = proj.contactStrength;
  }
}

export function disposeDynamicSpriteShadowMesh(shadow: THREE.Mesh | null | undefined): void {
  if (!shadow) return;
  if (shadow.userData?.isDynamicSpriteShadow && shadow.material instanceof THREE.Material) {
    shadow.material.dispose();
  }
}
