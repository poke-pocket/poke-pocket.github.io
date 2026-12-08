import * as THREE from 'three';
import { GLOBAL_FLORA_WEATHER_UNIFORMS } from './weatherFloraMaterial3D';

export interface ActiveShadowLamp3D {
  range?:number;
  strength?:number;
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

const SHARED_SHADOW_COLOR_UNIFORM = { value: new THREE.Color().setHex(0x0c1424, THREE.SRGBColorSpace) };

/** Shared per-frame sky shadow uniforms driving ALL GPU-projected tree, bush & park greenery silhouette shadows */
export const GLOBAL_FLORA_SHADOW_UNIFORMS = {
  uShadowDirXZ: { value: new THREE.Vector2(-0.62, -0.78) },
  uShadowLenMult: { value: 0.92 },
  uShadowOpacity: { value: 0.36 },
  uContactStrength: { value: 0.2 },
  uShadowColor: SHARED_SHADOW_COLOR_UNIFORM,
};

/**
 * Shared 2-triangle centered ground quad ([-1, +1] in XZ) supporting SINGLE-DRAW-CALL DUAL SILHOUETTE SHADOWS!
 * Scaled dynamically by `boundR` so up to 2 independent shadows (e.g. two streetlights, or streetlight + moonlight)
 * project in arbitrary directions with physically blended umbra overlap and ZERO extra meshes or draw calls.
 */
export const GROUND_SILHOUETTE_SHADOW_GEO: THREE.BufferGeometry = (() => {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array([
    -1, 0, -1,
     1, 0, -1,
    -1, 0,  1,
     1, 0,  1,
  ]);
  const normals = new Float32Array([
    0, 1, 0,
    0, 1, 0,
    0, 1, 0,
    0, 1, 0,
  ]);
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setIndex([0, 2, 1, 1, 2, 3]);
  geo.computeBoundingSphere();
  return geo;
})();

const SPRITE_SHADOW_VERT = /* glsl */ `
  uniform float uBoundR;
  varying vec2 vGroundOffset;
  void main() {
    // World-meter XZ offset from the character's feet (0, 0)
    vGroundOffset = position.xz * uBoundR;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SPRITE_SHADOW_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uShadowColor;
  uniform float uHasMap;
  uniform float uWidth;
  uniform float uContactStrength;

  // Primary projected shadow (dominant light: sun / nearest streetlight / moon)
  uniform vec2 uDir1;
  uniform float uLen1;
  uniform float uOff1;
  uniform float uOp1;
  uniform float uFlip1;

  // Secondary projected shadow (second streetlight or moonlight/dusk sun when multi-lit!)
  uniform vec2 uDir2;
  uniform float uLen2;
  uniform float uOff2;
  uniform float uOp2;
  uniform float uFlip2;

  varying vec2 vGroundOffset;

  float sampleSilhouette(vec2 dir, float len, float airOff, float op, float flipX) {
    if (uHasMap < 0.5 || op < 0.008 || len < 0.05) return 0.0;
    vec2 q = vGroundOffset - dir * airOff;
    // Right-handed Three.js basis matching rotation.y = atan2(dir.x, dir.y)
    vec2 right = vec2(dir.y, -dir.x);
    float across = dot(q, right);
    float along = dot(q, dir);
    float u = across / uWidth + 0.5;
    float v = along / len + 0.14;
    if (u < 0.0 || u > 1.0 || v < 0.0 || v > 1.0) return 0.0;
    vec2 uv = vec2(flipX < 0.0 ? 1.0 - u : u, v);
    float spriteAlpha = texture2D(uMap, clamp(uv, 0.001, 0.999)).a;
    float silMask = smoothstep(0.16, 0.34, spriteAlpha);
    // Gentle penumbra fade from crisp feet (v=0) toward the head tip (v=1)
    float penumbra = mix(1.0, 0.54, pow(v, 1.15));
    return silMask * op * penumbra;
  }

  void main() {
    float a1 = sampleSilhouette(uDir1, uLen1, uOff1, uOp1, uFlip1);
    float a2 = 0.0;
    if (uOp2 > 0.008) {
      a2 = sampleSilhouette(uDir2, uLen2, uOff2, uOp2, uFlip2);
    }

    // Physical optical transmittance combination: overlapping shadows naturally darken into a true umbra!
    float castAlpha = 1.0 - (1.0 - a1) * (1.0 - a2);

    // Subtle grounded contact AO right beneath the character's shoes/paws in true world meters
    float contactAlpha = 0.0;
    if (uContactStrength > 0.005) {
      vec2 footDelta = vGroundOffset / max(0.25, uWidth * 0.32);
      contactAlpha = exp(-dot(footDelta, footDelta) * 2.15) * uContactStrength;
    }

    float finalAlpha = max(castAlpha, contactAlpha);
    if (finalAlpha < 0.015) discard;
    gl_FragColor = vec4(uShadowColor, min(0.68, finalAlpha));
    #include <colorspace_fragment>
  }
`;

export interface SpriteShadowUniforms {
  uMap: { value: THREE.Texture | null };
  uShadowColor: { value: THREE.Color };
  uHasMap: { value: number };
  uBoundR: { value: number };
  uWidth: { value: number };
  uContactStrength: { value: number };
  uDir1: { value: THREE.Vector2 };
  uLen1: { value: number };
  uOff1: { value: number };
  uOp1: { value: number };
  uFlip1: { value: number };
  uDir2: { value: THREE.Vector2 };
  uLen2: { value: number };
  uOff2: { value: number };
  uOp2: { value: number };
  uFlip2: { value: number };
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

  // Cool slate-blue daytime shadows -> deeper indigo-black nocturnal shadows (converted sRGB -> true linear so HalfFloat pixelStyle RT never lifts shadows grey-blue!)
  const df = GLOBAL_SHADOW_LIGHT_STATE.daylightFactor;
  SHARED_SHADOW_COLOR_UNIFORM.value.setRGB(
    0.03 + df * 0.045,
    0.04 + df * 0.06,
    0.08 + df * 0.09,
    THREE.SRGBColorSpace,
  );

  // Sync unified sun/moon direction, length & weather softness for ALL tree & plant silhouette shadows!
  const skyClear = 1.0 - GLOBAL_SHADOW_LIGHT_STATE.overcastSoftness * 0.68;
  const wSky = (0.38 + df * 2.05) * skyClear;
  const totalIllum = 0.34 + GLOBAL_SHADOW_LIGHT_STATE.overcastSoftness * 1.15 + wSky;
  const hLen = Math.hypot(GLOBAL_SHADOW_LIGHT_STATE.sunDirX, GLOBAL_SHADOW_LIGHT_STATE.sunDirZ);
  if (hLen > 0.001) {
    GLOBAL_FLORA_SHADOW_UNIFORMS.uShadowDirXZ.value.set(
      -GLOBAL_SHADOW_LIGHT_STATE.sunDirX / hLen,
      -GLOBAL_SHADOW_LIGHT_STATE.sunDirZ / hLen,
    );
  } else {
    GLOBAL_FLORA_SHADOW_UNIFORMS.uShadowDirXZ.value.set(0.28, 0.96);
  }
  const rawLen = Math.min(2.35, Math.max(0.32, hLen / Math.max(0.24, GLOBAL_SHADOW_LIGHT_STATE.sunDirY)));
  GLOBAL_FLORA_SHADOW_UNIFORMS.uShadowLenMult.value = Math.min(1.65, rawLen * 0.88);
  const share = wSky / Math.max(0.12, totalIllum);
  const rawOp = Math.min(0.56, Math.pow(Math.max(0, share), 0.72) * 0.56);
  GLOBAL_FLORA_SHADOW_UNIFORMS.uShadowOpacity.value = rawOp * 0.92;
  GLOBAL_FLORA_SHADOW_UNIFORMS.uContactStrength.value = 0.14 + (1 - Math.min(1, share)) * 0.14;
}

/**
 * Populates the nearest active streetlights around the camera focus for zero-allocation night shadow projection.
 */
export function syncGlobalShadowActiveLamps3D(
  lamps: ReadonlyArray<ActiveShadowLamp3D>,
): void {
  const count = Math.min(MAX_ACTIVE_SHADOW_LAMPS, lamps.length);
  GLOBAL_SHADOW_LIGHT_STATE.activeLampCount = count;
  for (let i = 0; i < count; i++) {
    const src = lamps[i];
    const dst = GLOBAL_SHADOW_LIGHT_STATE.activeLamps[i];
    dst.x = src.x;
    dst.y = src.y;
    dst.z = src.z;
    dst.range=src.range;dst.strength=src.strength;
  }
}

/**
 * Creates a GPU-shared dual-light silhouette shadow mesh for any upright pixel-art character, Pokémon, or NPC.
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
      uHasMap: { value: initialMap ? 1.0 : 0.0 },
      uBoundR: { value: 2.8 },
      uWidth: { value: 2.0 },
      uContactStrength: { value: 0.2 },
      uDir1: { value: new THREE.Vector2(0, 1) },
      uLen1: { value: 2.0 },
      uOff1: { value: 0 },
      uOp1: { value: 0.42 },
      uFlip1: { value: 1.0 },
      uDir2: { value: new THREE.Vector2(0, -1) },
      uLen2: { value: 0 },
      uOff2: { value: 0 },
      uOp2: { value: 0 },
      uFlip2: { value: 1.0 },
    },
    vertexShader: SPRITE_SHADOW_VERT,
    fragmentShader: SPRITE_SHADOW_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -16,
    polygonOffsetUnits: -16,
  });
  mat.customProgramCacheKey = () => 'pk_hd2d_sprite_dual_silhouette_shadow_v2';
  const mesh = new THREE.Mesh(GROUND_SILHOUETTE_SHADOW_GEO, mat);
  mesh.scale.set(2.8, 1, 2.8);
  mesh.frustumCulled = false;
  // Render right after additive streetlight ground pools (renderOrder=6) and before volumetric cones (renderOrder=8)
  // so multi-light character silhouettes realistically carve dark shadows across the warm lit pavement!
  mesh.renderOrder = 7;
  mesh.userData.isDynamicSpriteShadow = true;
  return mesh;
}

export interface SingleShadowRay3D {
  /** Normalized horizontal direction along which the shadow stretches (away from light) */
  dirX: number;
  dirZ: number;
  /** Length multiplier relative to sprite height */
  lengthScale: number;
  /** Cast silhouette opacity (0 when inactive) */
  opacity: number;
  /** Horizontal offset per meter of airborne altitude */
  airOffsetScale: number;
}

export interface SolvedDualShadowProjection3D {
  /** Primary (strongest light source) shadow */
  primary: SingleShadowRay3D;
  /** Secondary (2nd streetlight or moonlight/dusk light) shadow — opacity 0 when single-source */
  secondary: SingleShadowRay3D;
  /** Subtle foot contact AO opacity */
  contactStrength: number;
  // Legacy convenience aliases matching primary shadow for callers/tests
  dirX: number;
  dirZ: number;
  lengthScale: number;
  opacity: number;
  airOffsetScale: number;
}

const SCRATCH_SOLVE: SolvedDualShadowProjection3D = {
  primary: { dirX: -0.6, dirZ: -0.8, lengthScale: 1.0, opacity: 0.42, airOffsetScale: 0.45 },
  secondary: { dirX: 0.6, dirZ: 0.8, lengthScale: 0, opacity: 0, airOffsetScale: 0 },
  contactStrength: 0.2,
  dirX: -0.6,
  dirZ: -0.8,
  lengthScale: 1.0,
  opacity: 0.42,
  airOffsetScale: 0.45,
};

function writeRayFromLight(
  lx: number,
  ly: number,
  lz: number,
  weight: number,
  totalIllum: number,
  airFade: number,
  out: SingleShadowRay3D,
): void {
  if (weight <= 0.02 || totalIllum <= 0.001) {
    out.dirX = 0;
    out.dirZ = 1;
    out.lengthScale = 0;
    out.opacity = 0;
    out.airOffsetScale = 0;
    return;
  }
  const hMag = Math.hypot(lx, lz);
  if (hMag > 0.015) {
    out.dirX = -lx / hMag;
    out.dirZ = -lz / hMag;
  } else {
    out.dirX = 0;
    out.dirZ = 1;
  }
  const tanRatio = hMag / Math.max(0.26, ly);
  out.lengthScale = Math.max(0.36, Math.min(1.88, 0.34 + tanRatio * 0.78));
  // Physical shadow contrast = share of total illumination blocked when this light is occluded!
  // Smooth nonlinear tone curve keeps dual shadows clearly readable without turning pitch black.
  const share = Math.min(1, weight / totalIllum);
  const rawOp = Math.min(0.49, 0.05 + Math.pow(share, 0.78) * 0.46) * Math.min(1, weight / 0.14);
  out.opacity = rawOp * airFade;
  out.airOffsetScale = Math.min(1.25, tanRatio * 0.62);
}

/**
 * Solves the top 2 physically dominant light sources at world position (wx, wy, wz)
 * (e.g., two nearby 3-story streetlights, streetlight + moonlight, dusk sun + streetlight, or daytime sun alone)
 * using optical illuminance share so dual shadows appear naturally and transition with ZERO snapping!
 */
export function solveDynamicShadowProjectionAt3D(
  wx: number,
  wy: number,
  wz: number,
  airHeight = 0,
  indoor = false,
  out: SolvedDualShadowProjection3D = SCRATCH_SOLVE,
): SolvedDualShadowProjection3D {
  const st = GLOBAL_SHADOW_LIGHT_STATE;
  const ah = Math.max(0, airHeight);
  const airFade = 1 / (1 + ah * 0.14);
  const contactAirFade = Math.max(0, 1 - ah * 1.45);

  let hasLocalLamp=false;
  if(indoor)for(let i=0;i<st.activeLampCount;i++){
    const l=st.activeLamps[i];
    if(l.strength && wy<l.y && Math.hypot(wx-l.x,wy-l.y,wz-l.z)<(l.range??31)){hasLocalLamp=true;break}
  }
  if (indoor && !hasLocalLamp) {
    out.primary.dirX = 0.22;
    out.primary.dirZ = 0.975;
    out.primary.lengthScale = 0.46;
    out.primary.opacity = 0.28 * airFade;
    out.primary.airOffsetScale = 0.18;
    out.secondary.dirX = 0;
    out.secondary.dirZ = 1;
    out.secondary.lengthScale = 0;
    out.secondary.opacity = 0;
    out.secondary.airOffsetScale = 0;
    out.contactStrength = 0.24 * contactAirFade;
    out.dirX = out.primary.dirX;
    out.dirZ = out.primary.dirZ;
    out.lengthScale = out.primary.lengthScale;
    out.opacity = out.primary.opacity;
    out.airOffsetScale = out.primary.airOffsetScale;
    return out;
  }

  // Track the top 2 strongest distinct directional light contributors without heap allocations
  let w1 = 0, x1 = 0, y1 = 1, z1 = 0;
  let w2 = 0, x2 = 0, y2 = 1, z2 = 0;
  let totalIllum = 0.34 + st.overcastSoftness * 1.15;

  // 1. Sky directional light (Sun during day/dusk, Moonlight during clear/partly cloudy night)
  const skyClear = 1.0 - st.overcastSoftness * 0.68;
  const wSky = indoor ? 0 : (0.38 + st.daylightFactor * 2.05) * skyClear;
  if (wSky > 0.02) {
    totalIllum += wSky;
    w1 = wSky;
    x1 = st.sunDirX;
    y1 = st.sunDirY;
    z1 = st.sunDirZ;
  }

  // 2. Active nearby 3-story streetlights (smooth quadratic falloff hitting 0 at 31m -> zero pop!)
  if (st.activeLampCount > 0) {
    const lampCount = st.activeLampCount;
    const lamps = st.activeLamps;
    for (let i = 0; i < lampCount; i++) {
      const lm = lamps[i];
      const dx = lm.x - wx;
      const dz = lm.z - wz;
      const hDistSq = dx * dx + dz * dz;
      const range=lm.range??31,local=lm.strength!==undefined;
      if(indoor&&!local)continue;
      if(local&&(wy>=lm.y||hDistSq+(lm.y-wy)**2>range*range))continue;
      if(hDistSq>range*range)continue;
      const dy = Math.max(2.2, lm.y - wy);
      const hDist = Math.sqrt(hDistSq);
      const t = 1 - (local?Math.hypot(hDist,lm.y-wy):hDist) / range;
      const w = (lm.strength??st.lampGlow) * 2.55 * t * t;
      if (w <= 0.02) continue;

      const invD = 1 / Math.sqrt(hDistSq + dy * dy);
      const lx = dx * invD;
      const ly = dy * invD;
      const lz = dz * invD;
      totalIllum += w;

      if (w > w1) {
        w2 = w1; x2 = x1; y2 = y1; z2 = z1;
        w1 = w;  x1 = lx; y1 = ly; z1 = lz;
      } else if (w > w2) {
        w2 = w;  x2 = lx; y2 = ly; z2 = lz;
      }
    }
  }

  writeRayFromLight(x1, y1, z1, w1, totalIllum, airFade, out.primary);
  writeRayFromLight(x2, y2, z2, w2, totalIllum, airFade, out.secondary);

  // Subtle grounded contact AO right beneath feet (brighter on overcast days, fades out when jumping/flying)
  const dominantShare = Math.min(1, (w1 + w2) / Math.max(0.1, totalIllum));
  out.contactStrength = (0.14 + (1 - dominantShare) * 0.14) * contactAirFade;

  out.dirX = out.primary.dirX;
  out.dirZ = out.primary.dirZ;
  out.lengthScale = out.primary.lengthScale;
  out.opacity = out.primary.opacity;
  out.airOffsetScale = out.primary.airOffsetScale;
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
 * Syncs a single-draw-call dual-light silhouette shadow mesh with its character sprite's live animation frame,
 * horizontal facing flip, air altitude, and the top 2 dominant light sources at its world position.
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
  const w = Math.max(0.25, (opts.width ?? Math.abs(sprite.scale.x)) * 0.94);
  const h = Math.max(0.25, opts.height ?? Math.abs(sprite.scale.y));
  const airH = Math.max(0, opts.airHeight ?? 0);

  const proj = solveDynamicShadowProjectionAt3D(
    opts.worldX,
    opts.worldY,
    opts.worldZ,
    airH,
    Boolean(opts.indoor),
  );

  const p1 = proj.primary;
  const p2 = proj.secondary;
  const len1 = h * p1.lengthScale;
  const off1 = airH * p1.airOffsetScale;
  const len2 = p2.opacity > 0.008 ? h * p2.lengthScale : 0;
  const off2 = p2.opacity > 0.008 ? airH * p2.airOffsetScale : 0;

  // Tight world-space bounding square enclosing both projected silhouettes + foot contact AO
  const reach1 = len1 * 0.9 + off1;
  const reach2 = len2 * 0.9 + off2;
  const boundR = Math.max(w * 0.72, Math.max(reach1, reach2) + w * 0.56);

  const lx = opts.localX ?? opts.worldX;
  const ly = opts.localY ?? opts.worldY;
  const lz = opts.localZ ?? opts.worldZ;

  shadow.position.set(lx, ly + 0.085, lz);
  shadow.rotation.set(0, 0, 0);
  shadow.scale.set(boundR, 1, boundR);

  if (uniforms && uniforms.uMap) {
    const tex = spriteMat?.map ?? null;
    if (uniforms.uMap.value !== tex) {
      uniforms.uMap.value = tex;
    }
    const baseFlip = sprite.scale.x < 0 ? -1.0 : 1.0;
    const spriteYaw = sprite.rotation.y;
    const yaw1 = Math.atan2(p1.dirX, p1.dirZ);
    const yaw2 = Math.atan2(p2.dirX, p2.dirZ);

    uniforms.uHasMap.value = tex ? 1.0 : 0.0;
    uniforms.uBoundR.value = boundR;
    uniforms.uWidth.value = w;
    uniforms.uContactStrength.value = proj.contactStrength;

    uniforms.uDir1.value.set(p1.dirX, p1.dirZ);
    uniforms.uLen1.value = len1;
    uniforms.uOff1.value = off1;
    uniforms.uOp1.value = p1.opacity;
    uniforms.uFlip1.value = baseFlip * (Math.cos(yaw1 - spriteYaw) < 0 ? -1.0 : 1.0);

    uniforms.uDir2.value.set(p2.dirX, p2.dirZ);
    uniforms.uLen2.value = len2;
    uniforms.uOff2.value = off2;
    uniforms.uOp2.value = p2.opacity;
    uniforms.uFlip2.value = baseFlip * (Math.cos(yaw2 - spriteYaw) < 0 ? -1.0 : 1.0);
  }
}

export function disposeDynamicSpriteShadowMesh(shadow: THREE.Mesh | null | undefined): void {
  if (!shadow) return;
  if (shadow.userData?.isDynamicSpriteShadow && shadow.material instanceof THREE.Material) {
    shadow.material.dispose();
  }
}

// ==================== GPU SUN-PROJECTED FLORA SILHOUETTE SHADOWS (TREES, BUSHES, PARK GREENERY) ====================

function makeFloraShadowQuadGeo(flipU: boolean): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.translate(0, 0.5, 0);
  if (flipU) {
    const uvAttr = geo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uvAttr.count; i++) {
      uvAttr.setX(i, 1 - uvAttr.getX(i));
    }
    uvAttr.needsUpdate = true;
  }
  // Generous bounding sphere so frustum culling stays active without ever clipping long dawn/dusk shadows!
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 3.4);
  return geo;
}

export const FLORA_SHADOW_QUAD_GEO = makeFloraShadowQuadGeo(false);
export const FLORA_SHADOW_QUAD_FLIPPED_GEO = makeFloraShadowQuadGeo(true);

const FLORA_SHADOW_VERT = /* glsl */ `
  uniform vec2 uShadowDirXZ;
  uniform float uShadowLenMult;
  uniform float uTime;
  uniform float uWindSway;
  varying vec2 vUv;
  varying float vFogDepth;
  varying vec2 vLocalUnit;
  void main() {
    vUv = uv;
    vLocalUnit = vec2(position.x, position.y);
    #ifdef USE_INSTANCING
      mat4 M = modelMatrix * instanceMatrix;
    #else
      mat4 M = modelMatrix;
    #endif
    vec3 originW = (M * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    float worldW = length(vec3(M[0][0], M[0][1], M[0][2]));
    float worldH = length(vec3(M[1][0], M[1][1], M[1][2]));
    vec3 groundN = normalize(vec3(M[1][0], M[1][1], M[1][2]));

    // Gentle per-plant canopy sway synced with wind
    float seed = fract(sin(dot(originW.xz, vec2(12.9898, 78.233))) * 43758.5453);
    float sway = sin(uTime * 2.0 + seed * 6.2831) * 0.038 * min(3.0, uWindSway) * position.y;

    float dLen = length(uShadowDirXZ);
    vec2 dir = dLen > 0.001 ? (uShadowDirXZ / dLen) : vec2(-0.62, -0.78);
    vec2 right = vec2(dir.y, -dir.x);

    float along = (position.y - 0.05) * worldH * uShadowLenMult;
    float across = (position.x + sway) * worldW * 0.88;
    vec2 groundOff = right * across + dir * along;

    // Hug local terrain hillside slope flush to the ground (no floating half-discs on hills!)
    float slopeDy = -(groundN.x * groundOff.x + groundN.z * groundOff.y) / max(0.38, groundN.y);
    vec4 wp = vec4(originW.x + groundOff.x, originW.y + 0.055 + slopeDy, originW.z + groundOff.y, 1.0);
    vec4 mv = viewMatrix * wp;
    vFogDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const FLORA_SHADOW_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uShadowColor;
  uniform float uShadowOpacity;
  uniform float uContactStrength;
  varying vec2 vUv;
  varying float vFogDepth;
  varying vec2 vLocalUnit;
  void main() {
    float spriteA = texture2D(uMap, clamp(vUv, 0.001, 0.999)).a;
    float silMask = smoothstep(0.18, 0.42, spriteA);
    // Crisp trunk base -> softer dappled penumbra at outer canopy edge
    float penumbra = mix(1.0, 0.50, pow(clamp(vUv.y, 0.0, 1.0), 1.1));
    float castAlpha = silMask * uShadowOpacity * penumbra;

    // Soft ambient contact AO right at trunk/bush root (replaces hard circular disc!)
    vec2 baseD = vec2(vLocalUnit.x / 0.23, (vLocalUnit.y - 0.06) / 0.14);
    float contactAlpha = exp(-dot(baseD, baseD) * 2.3) * uContactStrength;

    // Dissolve smoothly before horizon fog
    float distFade = 1.0 - smoothstep(62.0, 145.0, vFogDepth);
    float finalAlpha = max(castAlpha, contactAlpha) * distFade;
    if (finalAlpha < 0.015) discard;
    gl_FragColor = vec4(uShadowColor, min(0.56, finalAlpha));
    #include <colorspace_fragment>
  }
`;

const floraShadowMatCache = new WeakMap<THREE.Texture, THREE.ShaderMaterial>();

/**
 * Shared cached GPU ShaderMaterial projecting any pixel-art tree/bush sprite's EXACT silhouette
 * along the live sun/moon vector with weather softness, wind sway, and zero per-frame CPU work!
 */
export function createFloraSilhouetteShadowMaterial3D(tex: THREE.Texture): THREE.ShaderMaterial {
  const existing = floraShadowMatCache.get(tex);
  if (existing) return existing;
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: tex },
      uShadowColor: GLOBAL_FLORA_SHADOW_UNIFORMS.uShadowColor,
      uShadowDirXZ: GLOBAL_FLORA_SHADOW_UNIFORMS.uShadowDirXZ,
      uShadowLenMult: GLOBAL_FLORA_SHADOW_UNIFORMS.uShadowLenMult,
      uShadowOpacity: GLOBAL_FLORA_SHADOW_UNIFORMS.uShadowOpacity,
      uContactStrength: GLOBAL_FLORA_SHADOW_UNIFORMS.uContactStrength,
      uTime: GLOBAL_FLORA_WEATHER_UNIFORMS.uTime,
      uWindSway: GLOBAL_FLORA_WEATHER_UNIFORMS.uWindSway,
    },
    vertexShader: FLORA_SHADOW_VERT,
    fragmentShader: FLORA_SHADOW_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -10,
    polygonOffsetUnits: -10,
  });
  mat.customProgramCacheKey = () => 'pk_hd2d_flora_sun_silhouette_shadow_v1';
  floraShadowMatCache.set(tex, mat);
  return mat;
}

const FLORA_SHADOW_UP = new THREE.Vector3(0, 1, 0);
const FLORA_SHADOW_NORM_TMP = new THREE.Vector3();

/** Tilts a flora silhouette shadow mesh's local +Y basis to match the terrain hillside normal (dh/dx, dh/dz) */
export function alignFloraShadowToSlope3D(
  shadow: THREE.Mesh,
  gradX: number,
  gradZ: number,
  parentScaleX = 1,
  parentScaleY = 1,
): void {
  const ratio = parentScaleX > 0.01 ? parentScaleY / parentScaleX : 1;
  const sx = Math.max(-0.85, Math.min(0.85, gradX * ratio));
  const sz = Math.max(-0.85, Math.min(0.85, gradZ * ratio));
  FLORA_SHADOW_NORM_TMP.set(-sx, 1, -sz).normalize();
  shadow.quaternion.setFromUnitVectors(FLORA_SHADOW_UP, FLORA_SHADOW_NORM_TMP);
}

/** Creates a lightweight GPU sun-projected silhouette shadow mesh for an individual wild tree, bush, or stump */
export function createFloraSilhouetteShadowMesh3D(
  tex: THREE.Texture,
  width: number,
  height: number,
  flipX = false,
  gradX = 0,
  gradZ = 0,
): THREE.Mesh {
  const geo = flipX ? FLORA_SHADOW_QUAD_FLIPPED_GEO : FLORA_SHADOW_QUAD_GEO;
  const mesh = new THREE.Mesh(geo, createFloraSilhouetteShadowMaterial3D(tex));
  mesh.scale.set(Math.abs(width), Math.abs(height), 1);
  mesh.renderOrder = 4;
  if (Math.abs(gradX) > 0.01 || Math.abs(gradZ) > 0.01) {
    alignFloraShadowToSlope3D(mesh, gradX, gradZ);
  }
  return mesh;
}
