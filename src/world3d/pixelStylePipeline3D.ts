import * as THREE from 'three';
import {
  hasAnyPixelStyleTarget,
  type PixelDitherStyleId,
  type PixelOutlineMode,
  type PixelStyleCategory,
  type PixelStylePrefs,
} from '../types/pet';

export const PIXEL_STYLE_CAT_KEY = 'pixelStyleCat';

export const LAYER_NATIVE = 0;
export const LAYER_STYLIZED_WORLD = 1;
export const LAYER_STYLIZED_VFX = 2;

const DITHER_MODE_INDEX: Record<PixelDitherStyleId, number> = {
  off: 0,
  natural: 1,
  gba: 2,
  gbc: 3,
  ink: 4,
  neon: 5,
};

const OUTLINE_MODE_INDEX: Record<PixelOutlineMode, number> = {
  off: 0,
  thin: 1,
  bold: 2,
};

/**
 * Tag a 3D scene root or subtree with a PixelStyleCategory.
 * Child nodes tagged explicitly override their ancestor's category
 * (e.g., roads tagged 'terrain' and NPCs tagged 'characters' inside 'buildings' townsGroup).
 */
export function tagSceneCategory3D(obj: THREE.Object3D | null | undefined, category: PixelStyleCategory): void {
  if (!obj) return;
  obj.userData[PIXEL_STYLE_CAT_KEY] = category;
}

/**
 * Walk the Three.js scene graph and assign every Object3D to:
 * - LAYER_NATIVE (0): category is toggled OFF (or full bypass)
 * - LAYER_STYLIZED_WORLD (1): category is toggled ON (buildings / terrain / flora / characters / sky)
 * - LAYER_STYLIZED_VFX (2): 'vfx' category is toggled ON (rendered in its own pixelated overlay pass)
 *
 * All THREE.Light instances (and directional shadow cameras) get `.layers.enableAll()`
 * so lighting and shadows remain 100% consistent across every layer combination.
 */
export function syncPixelStyleLayers3D(
  scene: THREE.Scene,
  config: PixelStylePrefs,
): { hasStylizedWorld: boolean; hasStylizedVfx: boolean; bypass: boolean } {
  const isOff = config.preset === 'off' || !hasAnyPixelStyleTarget(config.targets);
  let hasStylizedWorld = false;
  let hasStylizedVfx = false;

  const walk = (node: THREE.Object3D, inheritedCat: PixelStyleCategory | null, depth: number): void => {
    if ((node as THREE.Light).isLight) {
      node.layers.enableAll();
      const shadowCam = (node as THREE.DirectionalLight).shadow?.camera;
      if (shadowCam) shadowCam.layers.enableAll();
    } else if (depth > 0) {
      const explicitCat = node.userData[PIXEL_STYLE_CAT_KEY] as PixelStyleCategory | undefined;
      // Top-level untagged dynamic objects (combat projectiles, shockwaves, loot orbs, Poké Balls) default to 'vfx'
      const effectiveCat: PixelStyleCategory = explicitCat ?? inheritedCat ?? 'vfx';

      if (isOff || !config.targets[effectiveCat]) {
        node.layers.set(LAYER_NATIVE);
      } else if (effectiveCat === 'vfx') {
        node.layers.set(LAYER_STYLIZED_VFX);
        hasStylizedVfx = true;
      } else {
        node.layers.set(LAYER_STYLIZED_WORLD);
        hasStylizedWorld = true;
      }

      for (let i = 0; i < node.children.length; i++) {
        walk(node.children[i], effectiveCat, depth + 1);
      }
      return;
    }

    for (let i = 0; i < node.children.length; i++) {
      walk(node.children[i], inheritedCat, depth + 1);
    }
  };

  walk(scene, null, 0);

  return {
    hasStylizedWorld,
    hasStylizedVfx,
    bypass: isOff || (!hasStylizedWorld && !hasStylizedVfx),
  };
}

const COMPOSITE_VERT_GLSL3 = /* glsl */ `
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const COMPOSITE_FRAG_GLSL3 = /* glsl */ `
precision highp float;
precision highp sampler2D;

uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform vec2 uResolution;
uniform float uNear;
uniform float uFar;
uniform int uDitherMode;
uniform int uOutlineMode;
uniform int uIsVfxPass;

in vec2 vUv;
out vec4 fragColor;

float linearizeDepth(float d) {
  float z = d * 2.0 - 1.0;
  return (2.0 * uNear * uFar) / max(0.0001, (uFar + uNear - z * (uFar - uNear)));
}

vec3 linearToSRGB(vec3 c) {
  c = max(c, vec3(0.0));
  vec3 lo = c * 12.92;
  vec3 hi = pow(c, vec3(1.0 / 2.4)) * 1.055 - 0.055;
  return mix(lo, hi, step(vec3(0.0031308), c));
}

float bayer4x4(vec2 pixelCoord) {
  ivec2 p = ivec2(mod(floor(pixelCoord), 4.0));
  int idx = p.y * 4 + p.x;
  float m[16] = float[16](
     0.0,  8.0,  2.0, 10.0,
    12.0,  4.0, 14.0,  6.0,
     3.0, 11.0,  1.0,  9.0,
    15.0,  7.0, 13.0,  5.0
  );
  return (m[idx] + 0.5) / 16.0 - 0.5;
}

vec3 applyPaletteAndDither(vec3 srgb, vec2 pxCoord, int mode) {
  if (mode == 0) return srgb; // off

  float d = bayer4x4(pxCoord);

  if (mode == 1) {
    // Natural Ink-Studio: subtle ordered Bayer dither + crisp 16-level per channel
    vec3 q = clamp(srgb + d * (1.0 / 22.0), 0.0, 1.0);
    return floor(q * 16.0 + 0.5) / 16.0;
  }

  if (mode == 2) {
    // GBA 15-bit handheld: punchy warm saturation + 10-step quantization
    float luma = dot(srgb, vec3(0.299, 0.587, 0.114));
    vec3 sat = mix(vec3(luma), srgb, 1.14);
    vec3 q = clamp(sat + d * (1.0 / 13.0), 0.0, 1.0);
    return floor(q * 10.0 + 0.5) / 10.0;
  }

  if (mode == 3) {
    // GBC 4-tone pocket olive/amber retro tint + bold Bayer dither
    float luma = clamp(dot(srgb, vec3(0.299, 0.587, 0.114)) + d * 0.22, 0.0, 1.0);
    vec3 c0 = vec3(0.075, 0.125, 0.095);
    vec3 c1 = vec3(0.220, 0.380, 0.255);
    vec3 c2 = vec3(0.555, 0.720, 0.420);
    vec3 c3 = vec3(0.895, 0.945, 0.765);
    vec3 pal;
    if (luma < 0.25) pal = c0;
    else if (luma < 0.52) pal = c1;
    else if (luma < 0.78) pal = c2;
    else pal = c3;
    // Keep 18% original hue hint so Poké Centers & type colors remain readable!
    return mix(pal, floor(srgb * 5.0 + 0.5) / 5.0, 0.18);
  }

  if (mode == 4) {
    // Ink Wash (水墨丹青): high-contrast rice-paper & sumi ink + muted vermilion/jade accents
    float luma = dot(srgb, vec3(0.299, 0.587, 0.114));
    float chroma = max(max(srgb.r, srgb.g), srgb.b) - min(min(srgb.r, srgb.g), srgb.b);
    float qLuma = clamp(floor((luma + d * 0.14) * 5.0 + 0.5) / 5.0, 0.0, 1.0);
    vec3 inkCol = mix(vec3(0.09, 0.09, 0.12), vec3(0.95, 0.93, 0.87), qLuma);
    float accentMask = smoothstep(0.24, 0.58, chroma);
    vec3 qTint = floor(srgb * 6.0 + 0.5) / 6.0;
    return mix(inkCol, mix(inkCol, qTint, 0.55), accentMask);
  }

  // mode == 5: Neon Cyber-Pixel (电玩霓虹)
  float luma = dot(srgb, vec3(0.299, 0.587, 0.114));
  vec3 boosted = mix(vec3(luma), srgb, 1.38);
  vec3 tint = mix(vec3(0.11, 0.08, 0.22), boosted * vec3(1.06, 0.96, 1.14), smoothstep(0.05, 0.85, luma));
  vec3 q = clamp(tint + d * (1.0 / 10.0), 0.0, 1.0);
  return floor(q * 8.0 + 0.5) / 8.0;
}

void main() {
  vec2 texel = 1.0 / max(uResolution, vec2(1.0));
  vec2 pxCoord = floor(vUv * uResolution);
  vec2 snappedUv = (pxCoord + 0.5) * texel;

  vec4 rawCol = texture(tColor, snappedUv);
  float rawDepth = texture(tDepth, snappedUv).r;

  // Empty background pixel in RT -> discard so backbuffer depth stays intact
  if (rawDepth >= 0.9999 && rawCol.a < 0.01) {
    discard;
  }

  vec3 srgb = linearToSRGB(rawCol.rgb);

  // Depth-based Ink-Studio pixel silhouette outline (world pass only)
  if (uIsVfxPass == 0 && uOutlineMode > 0 && rawDepth < 0.9998) {
    float cDist = linearizeDepth(rawDepth);
    float distFade = 1.0 - smoothstep(85.0, 210.0, cDist);
    if (distFade > 0.01) {
      float dL = linearizeDepth(texture(tDepth, snappedUv + vec2(-texel.x, 0.0)).r);
      float dR = linearizeDepth(texture(tDepth, snappedUv + vec2( texel.x, 0.0)).r);
      float dU = linearizeDepth(texture(tDepth, snappedUv + vec2(0.0,  texel.y)).r);
      float dD = linearizeDepth(texture(tDepth, snappedUv + vec2(0.0, -texel.y)).r);

      // Foreground edge detection: outline sits cleanly on the closer object's outer edge
      float maxJump = max(
        max(dL - cDist, dR - cDist),
        max(dU - cDist, dD - cDist)
      );
      float relJump = maxJump / max(cDist, 2.2);
      float threshold = uOutlineMode == 2 ? 0.11 : 0.18;
      float strength = uOutlineMode == 2 ? 0.78 : 0.56;

      if (relJump > threshold) {
        float edge = clamp((relJump - threshold) * 5.0, 0.0, 1.0) * distFade * strength;
        vec3 inkTone = uDitherMode == 5 ? vec3(0.06, 0.04, 0.14) : vec3(0.08, 0.07, 0.12);
        srgb = mix(srgb, inkTone, edge);
      }
    }
  }

  srgb = applyPaletteAndDither(srgb, pxCoord, uDitherMode);

  if (uIsVfxPass == 1) {
    // Solid / 3D splat VFX write real depth so hardware depth test occludes behind buildings & actors;
    // Additive glow VFX with depthWrite:false (rawDepth >= 0.9999) render softly above.
    gl_FragDepth = rawDepth < 0.9999 ? rawDepth : 0.0001;
    fragColor = vec4(srgb, rawCol.a);
  } else {
    gl_FragDepth = rawDepth < 0.9999 ? rawDepth : 0.99985;
    fragColor = vec4(srgb, rawCol.a);
  }
}
`;

export interface PixelStylePipeline3D {
  render: (
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    config: PixelStylePrefs,
  ) => void;
  dispose: () => void;
}

export function createPixelStylePipeline3D(): PixelStylePipeline3D {
  let worldRT: THREE.WebGLRenderTarget | null = null;
  let vfxRT: THREE.WebGLRenderTarget | null = null;
  let rtWidth = 0;
  let rtHeight = 0;
  let lastLayersBypass = true;

  const drawSize = new THREE.Vector2();
  const savedClearColor = new THREE.Color();

  const fsScene = new THREE.Scene();
  const fsCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const fsGeo = new THREE.PlaneGeometry(2, 2);

  const worldMat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: COMPOSITE_VERT_GLSL3,
    fragmentShader: COMPOSITE_FRAG_GLSL3,
    depthTest: true,
    depthWrite: true,
    transparent: true,
    uniforms: {
      tColor: { value: null },
      tDepth: { value: null },
      uResolution: { value: new THREE.Vector2(320, 180) },
      uNear: { value: 0.5 },
      uFar: { value: 22000 },
      uDitherMode: { value: 1 },
      uOutlineMode: { value: 1 },
      uIsVfxPass: { value: 0 },
    },
  });

  const vfxMat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: COMPOSITE_VERT_GLSL3,
    fragmentShader: COMPOSITE_FRAG_GLSL3,
    depthTest: true,
    depthWrite: false,
    transparent: true,
    uniforms: {
      tColor: { value: null },
      tDepth: { value: null },
      uResolution: { value: new THREE.Vector2(320, 180) },
      uNear: { value: 0.5 },
      uFar: { value: 22000 },
      uDitherMode: { value: 1 },
      uOutlineMode: { value: 0 },
      uIsVfxPass: { value: 1 },
    },
  });

  const fsQuad = new THREE.Mesh(fsGeo, worldMat);
  fsQuad.frustumCulled = false;
  fsScene.add(fsQuad);

  const createRT = (w: number, h: number, renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget => {
    const canHalfFloat =
      renderer.capabilities.isWebGL2 &&
      (renderer.extensions.has('EXT_color_buffer_half_float') ||
        renderer.extensions.has('EXT_color_buffer_float'));

    const depthTexture = new THREE.DepthTexture(w, h);
    depthTexture.format = THREE.DepthFormat;
    depthTexture.type = THREE.UnsignedIntType;
    depthTexture.minFilter = THREE.NearestFilter;
    depthTexture.magFilter = THREE.NearestFilter;

    return new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      type: canHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
      depthBuffer: true,
      stencilBuffer: false,
      depthTexture,
    });
  };

  const disposeTargets = (): void => {
    if (worldRT) {
      worldRT.depthTexture?.dispose();
      worldRT.dispose();
      worldRT = null;
    }
    if (vfxRT) {
      vfxRT.depthTexture?.dispose();
      vfxRT.dispose();
      vfxRT = null;
    }
    rtWidth = 0;
    rtHeight = 0;
  };

  const ensureTargets = (
    renderer: THREE.WebGLRenderer,
    w: number,
    h: number,
    needWorld: boolean,
    needVfx: boolean,
  ): void => {
    if (rtWidth !== w || rtHeight !== h) {
      disposeTargets();
      rtWidth = w;
      rtHeight = h;
    }
    if (needWorld && !worldRT) {
      worldRT = createRT(w, h, renderer);
    }
    if (needVfx && !vfxRT) {
      vfxRT = createRT(w, h, renderer);
    }
  };

  const render = (
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    config: PixelStylePrefs,
  ): void => {
    const isWebGL2 = renderer.capabilities.isWebGL2;
    const isOff = !isWebGL2 || config.preset === 'off' || !hasAnyPixelStyleTarget(config.targets);

    // Zero-overhead bypass path when OFF
    if (isOff) {
      if (!lastLayersBypass) {
        syncPixelStyleLayers3D(scene, {
          ...config,
          preset: 'off',
        });
        disposeTargets();
        lastLayersBypass = true;
      }
      camera.layers.set(LAYER_NATIVE);
      renderer.render(scene, camera);
      return;
    }

    lastLayersBypass = false;
    const { hasStylizedWorld, hasStylizedVfx, bypass } = syncPixelStyleLayers3D(scene, config);

    if (bypass) {
      camera.layers.set(LAYER_NATIVE);
      renderer.render(scene, camera);
      return;
    }

    renderer.getDrawingBufferSize(drawSize);
    const scale = Math.max(1, Math.min(4, config.pixelScale));
    const lowW = Math.max(64, Math.floor(drawSize.x / scale));
    const lowH = Math.max(48, Math.floor(drawSize.y / scale));
    ensureTargets(renderer, lowW, lowH, hasStylizedWorld, hasStylizedVfx);

    const prevAutoClear = renderer.autoClear;
    const savedBg = scene.background;
    renderer.getClearColor(savedClearColor);
    const savedClearAlpha = renderer.getClearAlpha();

    const ditherIdx = DITHER_MODE_INDEX[config.ditherMode] ?? 1;
    const outlineIdx = OUTLINE_MODE_INDEX[config.outlineMode] ?? 1;

    try {
      // Clear final screen backbuffer once with scene sky background
      renderer.setRenderTarget(null);
      if (savedBg && (savedBg as THREE.Color).isColor) {
        renderer.setClearColor(savedBg as THREE.Color, 1);
      } else {
        renderer.setClearColor(savedClearColor, 1);
      }
      renderer.autoClear = false;
      renderer.clear(true, true, true);

      // PASS 1 + 2: Stylized World Categories (buildings / terrain / flora / characters / sky)
      if (hasStylizedWorld && worldRT) {
        scene.background = config.targets.sky ? savedBg : null;
        renderer.setRenderTarget(worldRT);
        if (config.targets.sky && savedBg && (savedBg as THREE.Color).isColor) {
          renderer.setClearColor(savedBg as THREE.Color, 1);
        } else {
          renderer.setClearColor(0x000000, 0);
        }
        renderer.clear(true, true, false);
        camera.layers.set(LAYER_STYLIZED_WORLD);
        renderer.render(scene, camera);

        // Composite stylized world to screen with Ink-Studio shader + hardware gl_FragDepth writeback!
        renderer.setRenderTarget(null);
        worldMat.uniforms.tColor.value = worldRT.texture;
        worldMat.uniforms.tDepth.value = worldRT.depthTexture;
        worldMat.uniforms.uResolution.value.set(lowW, lowH);
        worldMat.uniforms.uNear.value = camera.near;
        worldMat.uniforms.uFar.value = camera.far;
        worldMat.uniforms.uDitherMode.value = ditherIdx;
        worldMat.uniforms.uOutlineMode.value = outlineIdx;
        fsQuad.material = worldMat;
        renderer.render(fsScene, fsCamera);
      }

      // PASS 3: Crisp Native Layer 0 (untoggled categories + crisp 2D Pokémon sprites & NPCs!)
      // Hardware depth test automatically occludes native actors behind Pass 2's stylized buildings!
      scene.background = null;
      renderer.setRenderTarget(null);
      camera.layers.set(LAYER_NATIVE);
      renderer.render(scene, camera);

      // PASS 4: Stylized Pixel VFX Layer 2 (depth-tested against merged screen depth buffer!)
      if (hasStylizedVfx && vfxRT) {
        scene.background = null;
        renderer.setRenderTarget(vfxRT);
        renderer.setClearColor(0x000000, 0);
        renderer.clear(true, true, false);
        camera.layers.set(LAYER_STYLIZED_VFX);
        renderer.render(scene, camera);

        renderer.setRenderTarget(null);
        vfxMat.uniforms.tColor.value = vfxRT.texture;
        vfxMat.uniforms.tDepth.value = vfxRT.depthTexture;
        vfxMat.uniforms.uResolution.value.set(lowW, lowH);
        vfxMat.uniforms.uNear.value = camera.near;
        vfxMat.uniforms.uFar.value = camera.far;
        vfxMat.uniforms.uDitherMode.value = ditherIdx;
        vfxMat.uniforms.uOutlineMode.value = 0;
        fsQuad.material = vfxMat;
        renderer.render(fsScene, fsCamera);
      }
    } finally {
      scene.background = savedBg;
      camera.layers.set(LAYER_NATIVE);
      renderer.setRenderTarget(null);
      renderer.setClearColor(savedClearColor, savedClearAlpha);
      renderer.autoClear = prevAutoClear;
    }
  };

  const dispose = (): void => {
    disposeTargets();
    fsGeo.dispose();
    worldMat.dispose();
    vfxMat.dispose();
  };

  return { render, dispose };
}
