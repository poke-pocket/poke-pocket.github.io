import * as THREE from 'three';

/**
 * Shared global time uniform driving all GPU-animated organic area aura fields
 * and their drifting 3D floating area particles (zero per-mesh CPU animation cost!).
 */
export const GLOBAL_ORGANIC_AREA_TIME = { value: 0 };

const ORGANIC_VEIL_VERT = /* glsl */ `
  varying vec2 vLocal;
  void main() {
    // PlaneGeometry(2, 2) rotated onto XZ -> uv mapped cleanly to [-1, 1]
    vLocal = uv * 2.0 - 1.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/**
 * Irregular, soft-feathered organic ground mist / elemental field shader:
 * - Multi-harmonic angular distortion + 2D organic noise eliminates ALL sharp geometric circles!
 * - Feathers smoothly to 0.0 at an undulating misty boundary with subtle living inner shimmer.
 */
const ORGANIC_VEIL_FRAG = /* glsl */ `
  precision highp float;

  uniform vec3 uColor;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uSeed;

  varying vec2 vLocal;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
      mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.55;
    for (int i = 0; i < 3; i++) {
      v += a * vnoise(p);
      p = p * 2.05 + vec2(11.3, -7.7);
      a *= 0.48;
    }
    return v;
  }

  void main() {
    float r = length(vLocal);
    if (r > 1.0) discard;

    float ang = atan(vLocal.y, vLocal.x);
    // Organic irregular boundary warp (undulates softly like mist/spores/water aura — NEVER a rigid circle!)
    float angWarp =
      sin(ang * 3.0 + uTime * 0.65 + uSeed) * 0.10 +
      cos(ang * 5.0 - uTime * 0.48 + uSeed * 1.7) * 0.065 +
      sin(ang * 7.0 + uTime * 0.92 - uSeed * 0.9) * 0.04;
    float nField = fbm(vLocal * 2.7 + vec2(uTime * 0.22, -uTime * 0.18) + vec2(uSeed * 3.1, uSeed * 1.9));
    float warpR = r + angWarp + (nField - 0.5) * 0.28;

    // Smooth feathery falloff from soft center haze -> organic wisps -> zero outside irregular edge
    float outerFade = 1.0 - smoothstep(0.46, 0.94, warpR);
    float innerWash = (1.0 - smoothstep(0.0, 0.88, warpR)) * 0.42;
    float wispBand = smoothstep(0.32, 0.64, warpR) * outerFade * (0.45 + 0.55 * nField);

    // Subtle organic twinkling ground dust motes embedded in the mist
    float speckN = vnoise(vLocal * 12.0 + vec2(uSeed * 5.0, uTime * 0.55));
    float speck = smoothstep(0.76, 0.92, speckN) * outerFade * 0.45;

    float alpha = (innerWash + wispBand * 0.65 + speck) * uOpacity * outerFade;
    if (alpha < 0.012) discard;

    vec3 col = mix(uColor * 0.92, mix(uColor, vec3(1.0), 0.36), clamp(speck + wispBand * 0.35, 0.0, 1.0));
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.58));
  }
`;

const AREA_PARTICLES_VERT = /* glsl */ `
  attribute vec4 aMote; // x = angle, y = radialFrac (0.18..1.05), z = phase, w = speed/size seed

  uniform float uTime;
  uniform float uRadius;
  uniform float uOpacity;
  uniform float uPointScale;

  varying float vAlpha;
  varying float vWarm;

  void main() {
    float cycle = fract(uTime * (0.24 + aMote.w * 0.22) + aMote.z);
    float ang = aMote.x + uTime * (0.22 + (aMote.w - 0.5) * 0.26);
    // Irregular organic radial drift so particles form a natural cloud rather than a perfect ring!
    float jitterR = sin(ang * 3.0 + aMote.z * 6.28) * 0.14 + cos(aMote.z * 19.0 + uTime * 0.7) * 0.08;
    float rad = uRadius * clamp(aMote.y + jitterR, 0.12, 1.08);
    float h = 0.08 + cycle * (0.65 + aMote.w * 0.75);
    float sway = sin(cycle * 6.28318 + aMote.z * 11.0) * 0.16;

    vec3 pos = vec3(
      cos(ang) * rad + sway,
      h,
      sin(ang) * rad - sway * 0.7
    );

    // Smooth fade-in near ground, gentle fade-out as particles rise & dissolve
    float env = smoothstep(0.0, 0.18, cycle) * (1.0 - smoothstep(0.68, 1.0, cycle));
    vAlpha = env * clamp(uOpacity * 1.45, 0.15, 0.95);
    vWarm = fract(aMote.z * 7.31);

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    float persp = clamp(24.0 / max(2.5, -mvPos.z), 0.7, 2.8);
    gl_PointSize = (2.6 + aMote.w * 2.6) * uPointScale * persp;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const AREA_PARTICLES_FRAG = /* glsl */ `
  precision highp float;

  uniform vec3 uColor;
  varying float vAlpha;
  varying float vWarm;

  void main() {
    vec2 q = gl_PointCoord * 2.0 - 1.0;
    float r2 = dot(q, q);
    if (r2 > 1.0) discard;
    float soft = exp(-r2 * 2.2);
    vec3 col = mix(uColor, vec3(1.0, 0.99, 0.92), 0.28 + vWarm * 0.35);
    gl_FragColor = vec4(col, soft * vAlpha);
  }
`;

export interface OrganicAreaFieldOptions {
  x: number;
  y: number;
  z: number;
  radius: number;
  colorHex: number;
  /** Soft ground veil intensity (kept delicate and atmospheric, never a harsh solid ring!) */
  veilOpacity?: number;
  /** Floating 3D particle count inside the area */
  particleCount?: number;
  /** Optional point size scale (default 1.0) */
  pointScale?: number;
}

const SHARED_VEIL_GEO = new THREE.PlaneGeometry(2, 2);

/**
 * Replaces rigid geometric `RingGeometry` circles with an irregular, soft-feathered
 * organic ground mist veil + gently rising 3D area particles!
 */
export function createOrganicAreaField3D(opts: OrganicAreaFieldOptions): THREE.Group {
  const {
    x,
    y,
    z,
    radius,
    colorHex,
    veilOpacity = 0.42,
    particleCount = Math.max(14, Math.min(44, Math.round(radius * 7.5))),
    pointScale = 1.0,
  } = opts;

  const group = new THREE.Group();
  const baseColor = new THREE.Color(colorHex);
  const seed = ((Math.abs(Math.round(x * 13 + z * 29 + radius * 17)) % 997) + 1) * 0.037;

  // 1. Soft irregular noise-warped ground mist veil (ZERO sharp geometric circle border!)
  const veilMat = new THREE.ShaderMaterial({
    vertexShader: ORGANIC_VEIL_VERT,
    fragmentShader: ORGANIC_VEIL_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: baseColor.clone() },
      uTime: GLOBAL_ORGANIC_AREA_TIME,
      uOpacity: { value: Math.max(0.08, Math.min(0.62, veilOpacity)) },
      uSeed: { value: seed },
    },
  });
  const veilMesh = new THREE.Mesh(SHARED_VEIL_GEO, veilMat);
  veilMesh.rotation.x = -Math.PI / 2;
  const span = Math.max(0.6, radius * 1.18);
  veilMesh.scale.set(span, span, 1);
  veilMesh.renderOrder = 1;
  group.add(veilMesh);

  // 2. Drifting 3D Area Particles floating organically across the zone!
  const pCount = Math.max(8, particleCount);
  const posArr = new Float32Array(pCount * 3);
  const moteArr = new Float32Array(pCount * 4);
  for (let i = 0; i < pCount; i++) {
    const t = i / pCount;
    // Golden-angle quasi-random spread across the interior & misty fringe (never lined up on a hard circle!)
    const ang = i * 2.3999632 + seed * 3.1;
    const radialFrac = 0.22 + Math.sqrt(((i * 0.6180339) % 1 + t * 0.35) % 1) * 0.78;
    const phase = (i * 0.371 + seed) % 1;
    const sizeSeed = ((i * 0.739 + 0.19) % 1);
    moteArr[i * 4] = ang;
    moteArr[i * 4 + 1] = radialFrac;
    moteArr[i * 4 + 2] = phase;
    moteArr[i * 4 + 3] = sizeSeed;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  pGeo.setAttribute('aMote', new THREE.BufferAttribute(moteArr, 4));
  // Expand bounding sphere so frustum culling never clips GPU-displaced motes
  pGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.7, 0), radius * 1.4 + 1.5);

  const pMat = new THREE.ShaderMaterial({
    vertexShader: AREA_PARTICLES_VERT,
    fragmentShader: AREA_PARTICLES_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: baseColor.clone() },
      uTime: GLOBAL_ORGANIC_AREA_TIME,
      uRadius: { value: Math.max(0.5, radius) },
      uOpacity: { value: Math.max(0.22, Math.min(0.95, veilOpacity * 1.55)) },
      uPointScale: { value: pointScale },
    },
  });
  const pts = new THREE.Points(pGeo, pMat);
  pts.frustumCulled = false;
  pts.renderOrder = 2;
  group.add(pts);

  group.position.set(x, y + 0.08, z);
  group.userData.organicAreaMaterials = [veilMat, pMat];
  group.userData.organicAreaBaseOpacity = veilOpacity;
  return group;
}

/** Smoothly updates opacity of an organic area field created by `createOrganicAreaField3D`. */
export function setOrganicAreaFieldOpacity3D(obj: THREE.Object3D | null | undefined, opacity: number): void {
  if (!obj) return;
  const mats = obj.userData?.organicAreaMaterials as THREE.ShaderMaterial[] | undefined;
  if (mats && mats.length >= 2) {
    mats[0].uniforms.uOpacity.value = Math.max(0.05, Math.min(0.62, opacity));
    mats[1].uniforms.uOpacity.value = Math.max(0.18, Math.min(0.95, opacity * 1.65));
    return;
  }
  const mesh = obj as THREE.Mesh;
  if (mesh.material && 'opacity' in mesh.material) {
    (mesh.material as THREE.MeshBasicMaterial).opacity = opacity;
  }
}

/** Cleanly disposes geometries & materials of an organic area field (preserving SHARED_VEIL_GEO). */
export function disposeOrganicAreaField3D(obj: THREE.Object3D | null | undefined): void {
  if (!obj) return;
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh | THREE.Points;
    if (mesh.geometry && mesh.geometry !== SHARED_VEIL_GEO) {
      mesh.geometry.dispose();
    }
    if (Array.isArray(mesh.material)) {
      mesh.material.forEach((m) => m?.dispose?.());
    } else if (mesh.material) {
      mesh.material.dispose();
    }
  });
}
