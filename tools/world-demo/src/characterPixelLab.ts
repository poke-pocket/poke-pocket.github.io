import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { tagSceneCategory3D } from '../../../src/world3d/pixelStylePipeline3D';
import {
  applySteppedToonPixelStyle3D,
  computeActualWorldBounds3D,
  createChibiRigController3D,
  createDynamicModelPixelSplats3D,
  voxelizeModel3D,
  type ChibiRigController3D,
  type DynamicModelPixelSplats3D,
  type ModelSplatSurfaceStyle,
} from '../../../src/world3d/skinnedModelPixelSplat3D';
import { createVoxelTree3D } from '../../../src/world3d/voxelTree3D';

export type CharacterModelId = 'fox' | 'parrot' | 'robot' | 'soldier';
export type CharacterLabLayout = 'compare_4' | 'ensemble';
export type CharacterRenderStyleId = 'native' | 'pixel_toon' | 'splat_cloud' | 'voxel';

export interface AvatarPalettePreset {
  id: string;
  label: string;
  hair: number | null;
  top: number | null;
  bottom: number | null;
  eye: number | null;
  atlasTint: number | null;
}

export const AVATAR_PALETTE_PRESETS: readonly AvatarPalettePreset[] = [
  { id: 'default', label: '原版配色', hair: null, top: null, bottom: null, eye: null, atlasTint: null },
  { id: 'sailor', label: '🌊 水手蓝', hair: 0x3a2d3c, top: 0xf7faff, bottom: 0x3b6cb7, eye: 0x3b82f6, atlasTint: 0xd8ecff },
  { id: 'sakura', label: '🌸 樱花粉', hair: 0xf2a6c4, top: 0xffeef4, bottom: 0xe67ea0, eye: 0xec4899, atlasTint: 0xffdceb },
  { id: 'mint', label: '🌿 薄荷绿', hair: 0x5d4037, top: 0xf4fff8, bottom: 0x43a884, eye: 0x2fb6a4, atlasTint: 0xd6ffeb },
  { id: 'sunflower', label: '🌻 向日葵', hair: 0xe3b15b, top: 0xfffce8, bottom: 0xd98a2b, eye: 0xd97706, atlasTint: 0xfff2c2 },
  { id: 'violet', label: '✨ 星夜紫', hair: 0x9f7aea, top: 0xf7f2ff, bottom: 0x553c9a, eye: 0x8b5cf6, atlasTint: 0xebd9ff },
];

export interface CharacterModelPreset {
  id: CharacterModelId;
  label: string;
  roleTag: string;
  url: string;
  isNativeChibi?: boolean;
  /** 'vrm0' faces -Z (Pixiv VRoid Studio 0.x), 'vrm1' faces +Z (VRM 1.0) */
  vrmVersion?: 'vrm0' | 'vrm1';
  targetHeight: number;
  maxSpan?: number;
  defaultClip: string;
  surfaceStyle: ModelSplatSurfaceStyle;
  splatDiamRatio: number;
  hoverY?: number;
  faceOffsetY?: number;
}

export const CHARACTER_MODEL_PRESETS: readonly CharacterModelPreset[] = [
  {
    id: 'fox',
    label: '🦊 狐狸精灵',
    roleTag: 'Khronos 骨骼四足精灵（Survey/Walk/Run）',
    url: '/models/characters-demo/fox.glb',
    targetHeight: 1.55,
    maxSpan: 2.55,
    defaultClip: 'Walk',
    surfaceStyle: 'fur',
    splatDiamRatio: 0.044,
  },
  {
    id: 'parrot',
    label: '🦜 彩羽飞鸟',
    roleTag: 'Three.js 拍翼飞鸟（MorphTarget 真实拍翼）',
    url: '/models/characters-demo/parrot.glb',
    targetHeight: 1.65,
    maxSpan: 2.35,
    defaultClip: 'parrot_A_',
    surfaceStyle: 'feather',
    splatDiamRatio: 0.045,
    hoverY: 0.72,
  },
  {
    id: 'robot',
    label: '🤖 风格化角色',
    roleTag: 'Three.js Q版拟人角色（多套骨骼动作）',
    url: '/models/characters-demo/robot.glb',
    targetHeight: 2.15,
    maxSpan: 2.25,
    defaultClip: 'Walking',
    surfaceStyle: 'pixel_cube',
    splatDiamRatio: 0.04,
  },
  {
    id: 'soldier',
    label: '🧑 人类 NPC',
    roleTag: 'Three.js 骨骼人类原型（Idle/Walk/Run）',
    url: '/models/characters-demo/soldier.glb',
    targetHeight: 2.15,
    maxSpan: 2.2,
    defaultClip: 'Walk',
    surfaceStyle: 'fur',
    splatDiamRatio: 0.038,
    faceOffsetY: Math.PI,
  },
];

const CHIBI_ENSEMBLE_IDS: readonly CharacterModelId[] = ['fox', 'parrot', 'robot', 'soldier'];

export const CHARACTER_LAB_SCENE_SPEC = {
  name: '3D 角色与精灵实验室',
  subtitle: '现成开源 VRoid 日系动漫 / Kenney / Mixamo 真实 3D 模型 × 像素描边 / 骨骼点云 / 体素对比',
  label: '现成开源真实 3D 动漫模型 · 四人同台选型 · 支持实时换色与 Q版头身比调节',
  origin: [-7.2, 0, 2.4] as const,
  points: [
    ['四模式对比台', -7.2, 0, 2.4],
    ['像素描边近景', -1.7, 0, 1.8],
    ['骨骼点云近景', 1.7, 0, 1.8],
    ['全景林荫舞台', -7.2, 0, 4.2],
  ] as const,
};

export type CharacterLabCameraView = 'overview' | 'pixel_toon' | 'splat_cloud' | 'voxel';

interface LoadedGltfAsset {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
}

interface VrmPoseRig {
  lArm?: THREE.Object3D;
  rArm?: THREE.Object3D;
  head?: THREE.Object3D;
  lArmSign: number;
  rArmSign: number;
  relaxAngle: number;
}

interface StageActorEntry {
  pedestalGroup: THREE.Group;
  turntable: THREE.Group;
  modelRoot: THREE.Object3D;
  mixer: THREE.AnimationMixer | null;
  clips: THREE.AnimationClip[];
  activeAction: THREE.AnimationAction | null;
  splats: DynamicModelPixelSplats3D | null;
  chibiRig: ChibiRigController3D | null;
  vrmPoseRig?: VrmPoseRig;
  style: CharacterRenderStyleId;
  steppedAcc: number;
  hoverY: number;
  bobPhase: number;
}

export interface CharacterPixelLabController {
  root: THREE.Group;
  tick: (dt: number, nowSec: number, camera: THREE.Camera) => void;
  setActiveModel: (id: CharacterModelId) => void;
  setLayout: (layout: CharacterLabLayout) => void;
  setEnsembleStyle: (style: CharacterRenderStyleId) => void;
  setPaletteId: (paletteId: string) => void;
  setClipName: (name: string) => void;
  setSteppedFps: (fps: number) => void;
  setAutoSpin: (spin: boolean) => void;
  setChibiStrength: (strength: number) => void;
  setCartoonMode: (enabled: boolean) => void;
  setSplatDensity: (density: number) => void;
  setSplatSize: (size: number) => void;
  getState: () => {
    activeModel: CharacterModelId;
    layout: CharacterLabLayout;
    ensembleStyle: CharacterRenderStyleId;
    paletteId: string;
    clipNames: string[];
    activeClip: string;
    steppedFps: number;
    autoSpin: boolean;
    chibiStrength: number;
    cartoonMode: boolean;
    splatDensity: number;
    splatSize: number;
    loading: boolean;
    liveSplatCount: number;
    liveDiamScale: number;
    camDist: number;
  };
  onStateChange: (cb: () => void) => void;
  dispose: () => void;
}

function makeFloorLabelTexture(title: string, subtitle: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 440;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, c.width, 10);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, c.width - 4, c.height - 4);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 34px "Fusion Pixel 12px Proportional SC", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, c.width / 2, 54);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 20px "Fusion Pixel 12px Proportional SC", monospace';
  ctx.fillText(subtitle, c.width / 2, 94);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  return tex;
}

function normalizeModelToUnitHeight(
  clone: THREE.Object3D,
  targetHeight: number,
  faceOffsetY = 0,
  maxSpan?: number,
): THREE.Group {
  const wrapper = new THREE.Group();
  clone.rotation.y += faceOffsetY;
  wrapper.add(clone);
  wrapper.updateMatrixWorld(true);
  const box = computeActualWorldBounds3D(wrapper);
  const size = new THREE.Vector3();
  box.getSize(size);
  const scaleByH = targetHeight / Math.max(0.05, size.y);
  const horizSpan = Math.max(0.05, size.x, size.z);
  const scale = maxSpan ? Math.min(scaleByH, maxSpan / horizSpan) : scaleByH;
  clone.scale.multiplyScalar(scale);
  wrapper.updateMatrixWorld(true);
  const box2 = computeActualWorldBounds3D(wrapper);
  const c2 = new THREE.Vector3();
  box2.getCenter(c2);
  clone.position.x -= c2.x;
  clone.position.z -= c2.z;
  clone.position.y -= box2.min.y;
  wrapper.updateMatrixWorld(true);
  return wrapper;
}

/**
 * Applies color overrides cleanly onto VRoid / HVGirl / XBot / Kenney semantic material slots
 * (`hair`, `tops`, `bottoms`, `shoes`, `iris`, `colormap`).
 */
function applyAvatarPaletteToClone(root: THREE.Object3D, palette: AvatarPalettePreset): void {
  if (palette.id === 'default') return;
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || obj.userData.isCartoonOutline) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const next = mats.map((orig) => {
      const m = orig.clone() as THREE.MeshStandardMaterial;
      if (!m.color) return m;
      const mn = `${m.name || ''} ${obj.name || ''}`.toLowerCase();
      if (/hair|brow/.test(mn) && palette.hair !== null) {
        m.color.setHex(palette.hair);
      } else if (/top|t-shirt|shirt|jacket|highlimbs|surface/.test(mn) && palette.top !== null) {
        m.color.setHex(palette.top);
      } else if (/bottom|short|pants|skirt|shoes|joints|belt/.test(mn) && palette.bottom !== null) {
        m.color.setHex(palette.bottom);
      } else if (/iris/.test(mn) && palette.eye !== null) {
        m.color.setHex(palette.eye);
      } else if (/colormap/.test(mn) && palette.atlasTint !== null) {
        if (/body/.test(obj.name.toLowerCase())) {
          m.color.setHex(palette.atlasTint);
        } else {
          m.color.setHex(0xffffff).lerp(new THREE.Color(palette.atlasTint), 0.32);
        }
      }
      return m;
    });
    obj.material = Array.isArray(obj.material) ? next : next[0];
  });
}

function findVrmPoseRig(root: THREE.Object3D, version: 'vrm0' | 'vrm1', isChibi = false): VrmPoseRig {
  const rig: VrmPoseRig = {
    // VRM 0.x faces -Z (left arm extends -X -> +Z rot lowers arm); VRM 1.0 faces +Z (left arm +X -> -Z rot lowers arm)
    lArmSign: version === 'vrm0' ? 1 : -1,
    rArmSign: version === 'vrm0' ? -1 : 1,
    relaxAngle: isChibi ? 0.86 : 1.14,
  };
  root.traverse((obj) => {
    const n = (obj.name || '').toLowerCase();
    if (!rig.lArm && /l_upperarm|leftupperarm|leftarm/.test(n)) rig.lArm = obj;
    if (!rig.rArm && /r_upperarm|rightupperarm|rightarm/.test(n)) rig.rArm = obj;
    if (!rig.head && /(^|[_:])head$/.test(n)) rig.head = obj;
  });
  return rig;
}

export function buildCharacterPixelLabShowcase(): CharacterPixelLabController {
  const root = new THREE.Group();
  root.name = 'PixelLabStageRoot';

  const loader = new GLTFLoader();
  const assetCache = new Map<CharacterModelId, LoadedGltfAsset>();
  const pendingLoads = new Map<CharacterModelId, Promise<LoadedGltfAsset>>();

  let activeModel: CharacterModelId = 'fox';
  let layout: CharacterLabLayout = 'compare_4';
  let ensembleStyle: CharacterRenderStyleId = 'pixel_toon';
  let paletteId = 'default';
  let activeClip = 'Walk';
  let steppedFps = 10;
  let autoSpin = true;
  let chibiStrength = 0.0; // Default 0 = authentic VRoid artist proportions; slide up to 1.2 for Q-version SD!
  let cartoonMode = true;
  let splatDensity = 1.0;
  let splatSize = 1.0;
  let loading = true;
  let liveSplatCount = 0;
  let liveDiamScale = 1.0;
  let camDist = 16.0;
  let disposed = false;
  let rebuildGen = 0;
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((fn) => fn());

  // 1. Sunlit Meadow Stage + Cozy Stone Deck + Swaying Voxel Trees Backdrop
  const stageGroup = new THREE.Group();
  root.add(stageGroup);

  const grassMat = new THREE.MeshLambertMaterial({ color: 0x5c9446 });
  const grassMesh = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), grassMat);
  grassMesh.rotation.x = -Math.PI / 2;
  grassMesh.position.y = 0;
  grassMesh.receiveShadow = true;
  tagSceneCategory3D(grassMesh, 'terrain');
  stageGroup.add(grassMesh);

  const deckMat = new THREE.MeshLambertMaterial({ color: 0xded3bd });
  const deckRimMat = new THREE.MeshLambertMaterial({ color: 0x8d7b68 });
  const mainDeck = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.22, 6.2), deckMat);
  mainDeck.position.set(0, 0.11, -1.6);
  mainDeck.receiveShadow = true;
  tagSceneCategory3D(mainDeck, 'buildings');
  stageGroup.add(mainDeck);

  const deckRim = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.16, 6.6), deckRimMat);
  deckRim.position.set(0, 0.08, -1.6);
  deckRim.receiveShadow = true;
  tagSceneCategory3D(deckRim, 'buildings');
  stageGroup.add(deckRim);

  const stageFillLight = new THREE.DirectionalLight(0xfff9ee, 0.78);
  stageFillLight.position.set(2.5, 7.5, 13.0);
  stageGroup.add(stageFillLight);

  const treeCoords: [number, number, number, string, number][] = [
    [-11.5, -9.5, 6.4, '#5fa352', 11],
    [-6.2, -11.8, 7.2, '#7db857', 23],
    [0.4, -12.6, 6.8, '#d97a38', 37],
    [6.6, -11.4, 7.4, '#5a994d', 53],
    [11.8, -8.8, 6.2, '#e38ab4', 71],
    [-13.2, -2.5, 5.8, '#6ca654', 89],
    [13.4, -2.0, 6.0, '#629c50', 103],
  ];
  const bgTrees: THREE.Mesh[] = [];
  for (const [tx, tz, th, col, seed] of treeCoords) {
    const tr = createVoxelTree3D({ seed, leafColor: col, leafDensity: 1.15, branchCount: 9 });
    tr.scale.setScalar(th);
    tr.position.set(tx, 0, tz);
    tagSceneCategory3D(tr, 'flora');
    stageGroup.add(tr);
    bgTrees.push(tr);
  }

  const actorsGroup = new THREE.Group();
  root.add(actorsGroup);
  const stageActors: StageActorEntry[] = [];
  const disposableTextures: THREE.Texture[] = [];
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  const pedTopMat = new THREE.MeshLambertMaterial({ color: 0xf4eee0 });
  const pedSideMat = new THREE.MeshLambertMaterial({ color: 0x6c7a89 });
  const pedGeo = new THREE.CylinderGeometry(1.18, 1.32, 0.24, 16);
  disposableGeos.push(pedGeo);
  disposableMats.push(grassMat, deckMat, deckRimMat, pedTopMat, pedSideMat);

  const clearActors = () => {
    for (const a of stageActors) {
      a.mixer?.stopAllAction();
      a.splats?.dispose();
    }
    stageActors.length = 0;
    while (actorsGroup.children.length > 0) {
      actorsGroup.remove(actorsGroup.children[0]);
    }
  };

  const loadAsset = (id: CharacterModelId): Promise<LoadedGltfAsset> => {
    const cached = assetCache.get(id);
    if (cached) return Promise.resolve(cached);
    const inflight = pendingLoads.get(id);
    if (inflight) return inflight;
    const preset = CHARACTER_MODEL_PRESETS.find((p) => p.id === id) ?? CHARACTER_MODEL_PRESETS[0];
    const p = loader.loadAsync(preset.url).then((gltf) => {
      const asset: LoadedGltfAsset = {
        scene: gltf.scene,
        animations: gltf.animations ?? [],
      };
      assetCache.set(id, asset);
      pendingLoads.delete(id);
      return asset;
    });
    pendingLoads.set(id, p);
    return p;
  };

  const buildSinglePedestal = (opts: {
    x: number;
    z: number;
    title: string;
    subtitle: string;
    accent: string;
    preset: CharacterModelPreset;
    asset: LoadedGltfAsset;
    style: CharacterRenderStyleId;
    clipPreference?: string;
    phaseOffset: number;
  }) => {
    const pedGroup = new THREE.Group();
    pedGroup.position.set(opts.x, 0.22, opts.z);
    actorsGroup.add(pedGroup);

    const pedMesh = new THREE.Mesh(pedGeo, pedSideMat);
    pedMesh.position.y = 0.12;
    pedMesh.receiveShadow = true;
    pedMesh.castShadow = true;
    tagSceneCategory3D(pedMesh, 'buildings');
    pedGroup.add(pedMesh);

    const capMesh = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.12, 0.04, 16), pedTopMat);
    capMesh.position.y = 0.25;
    capMesh.receiveShadow = true;
    tagSceneCategory3D(capMesh, 'buildings');
    pedGroup.add(capMesh);
    disposableGeos.push(capMesh.geometry);

    const plaqueTex = makeFloorLabelTexture(opts.title, opts.subtitle, opts.accent);
    disposableTextures.push(plaqueTex);
    const plaqueMat = new THREE.MeshBasicMaterial({ map: plaqueTex });
    disposableMats.push(plaqueMat);
    const plaqueGeo = new THREE.PlaneGeometry(2.55, 0.74);
    disposableGeos.push(plaqueGeo);
    const plaque = new THREE.Mesh(plaqueGeo, plaqueMat);
    plaque.position.set(0, 0.04, 1.62);
    plaque.rotation.x = -Math.PI / 2 + 0.34;
    plaque.userData.pixelStyleAlwaysNative = true;
    pedGroup.add(plaque);

    const turntable = new THREE.Group();
    turntable.position.y = 0.27 + (opts.preset.hoverY ?? 0);
    pedGroup.add(turntable);

    const cloned = SkeletonUtils.clone(opts.asset.scene);
    const activePalette =
      AVATAR_PALETTE_PRESETS.find((p) => p.id === paletteId) ?? AVATAR_PALETTE_PRESETS[0];
    if (opts.style !== 'native' || layout === 'ensemble') {
      applyAvatarPaletteToClone(cloned, activePalette);
    }

    const vrmPoseRig = opts.preset.vrmVersion
      ? findVrmPoseRig(cloned, opts.preset.vrmVersion, Boolean(opts.preset.isNativeChibi))
      : undefined;
    if (vrmPoseRig) {
      if (vrmPoseRig.lArm) vrmPoseRig.lArm.rotation.z = vrmPoseRig.lArmSign * vrmPoseRig.relaxAngle;
      if (vrmPoseRig.rArm) vrmPoseRig.rArm.rotation.z = vrmPoseRig.rArmSign * vrmPoseRig.relaxAngle;
    }

    const normalized = normalizeModelToUnitHeight(
      cloned,
      opts.preset.targetHeight,
      opts.preset.faceOffsetY ?? 0,
      opts.preset.maxSpan,
    );
    const chibiRig = createChibiRigController3D(normalized, {
      isNativeChibi: opts.preset.isNativeChibi,
    });
    const effectiveChibi = opts.style === 'native' && layout === 'compare_4' ? 0 : chibiStrength;

    let mixer: THREE.AnimationMixer | null = null;
    let activeAction: THREE.AnimationAction | null = null;
    const clips = opts.asset.animations;

    if (opts.style === 'voxel') {
      if (clips.length > 0) {
        const tmpMix = new THREE.AnimationMixer(cloned);
        const targetClip =
          clips.find((c) => c.name === opts.clipPreference) ??
          clips.find((c) => c.name === opts.preset.defaultClip) ??
          clips[0];
        const act = tmpMix.clipAction(targetClip);
        act.play();
        tmpMix.update(0.35);
      }
      if (effectiveChibi > 0.01) {
        chibiRig.applyPostMixer(effectiveChibi);
      }
      normalized.updateMatrixWorld(true);
      const voxelMesh = voxelizeModel3D(normalized, { resolution: 30 });
      voxelMesh.geometry.computeBoundingBox();
      const vb = voxelMesh.geometry.boundingBox;
      if (vb) {
        voxelMesh.position.set(
          -(vb.min.x + vb.max.x) * 0.5,
          -vb.min.y,
          -(vb.min.z + vb.max.z) * 0.5,
        );
      }
      turntable.add(voxelMesh);
      stageActors.push({
        pedestalGroup: pedGroup,
        turntable,
        modelRoot: voxelMesh,
        mixer: null,
        clips,
        activeAction: null,
        splats: null,
        chibiRig: null,
        style: 'voxel',
        steppedAcc: 0,
        hoverY: opts.preset.hoverY ?? 0,
        bobPhase: opts.phaseOffset,
      });
      return;
    }

    turntable.add(normalized);
    if (clips.length > 0) {
      mixer = new THREE.AnimationMixer(cloned);
      const targetClip =
        clips.find((c) => c.name === opts.clipPreference) ??
        clips.find((c) => c.name === opts.preset.defaultClip) ??
        clips[0];
      activeAction = mixer.clipAction(targetClip);
      activeAction.play();
      mixer.update(0.12);
    }
    chibiRig.applyPostMixer(effectiveChibi);

    let splats: DynamicModelPixelSplats3D | null = null;
    if (opts.style === 'native') {
      normalized.traverse((n) => {
        n.userData.pixelStyleAlwaysNative = true;
        if (n instanceof THREE.Mesh) {
          n.castShadow = true;
          n.receiveShadow = true;
        }
      });
    } else if (opts.style === 'pixel_toon') {
      applySteppedToonPixelStyle3D(normalized, 'buildings', {
        cartoonStrength: cartoonMode ? 1.0 : 0.2,
        outlineThickness: cartoonMode ? 0.015 : 0.0,
        outlineColor: 0x3b273c,
      });
    } else if (opts.style === 'splat_cloud') {
      splats = createDynamicModelPixelSplats3D(normalized, {
        maxSplats: 3000,
        baseDiamRatio: opts.preset.splatDiamRatio,
        surfaceStyle: opts.preset.surfaceStyle,
        hideSourceMeshes: true,
        category: 'buildings',
        seed: 2026 + Math.round(opts.phaseOffset * 100),
      });
      splats.setDensityScale(splatDensity);
      splats.setSplatSizeScale(splatSize);
      splats.setCartoonBoost(cartoonMode ? 1.0 : 0.15);
      turntable.add(splats.splatMesh);
    }

    stageActors.push({
      pedestalGroup: pedGroup,
      turntable,
      modelRoot: normalized,
      mixer,
      clips,
      activeAction,
      splats,
      chibiRig,
      vrmPoseRig,
      style: opts.style,
      steppedAcc: 0,
      hoverY: opts.preset.hoverY ?? 0,
      bobPhase: opts.phaseOffset,
    });
  };

  const rebuildStage = async () => {
    const gen = ++rebuildGen;
    loading = true;
    notify();

    try {
      if (layout === 'compare_4') {
        const preset =
          CHARACTER_MODEL_PRESETS.find((p) => p.id === activeModel) ?? CHARACTER_MODEL_PRESETS[0];
        const asset = await loadAsset(preset.id);
        if (disposed || gen !== rebuildGen) return;
        clearActors();
        const availableNames = asset.animations.map((c) => c.name);
        if (!availableNames.includes(activeClip)) {
          activeClip = availableNames.includes(preset.defaultClip)
            ? preset.defaultClip
            : (availableNames[0] ?? '');
        }
        const cols: { x: number; style: CharacterRenderStyleId; title: string; sub: string; accent: string }[] = [
          { x: -5.1, style: 'native', title: '原版 3D 模型', sub: '60fps 原始光滑网格', accent: '#94a3b8' },
          { x: -1.7, style: 'pixel_toon', title: '路线一 · 动漫像素', sub: '日系赛璐珞 + 暖紫柔边', accent: '#f472b6' },
          { x: 1.7, style: 'splat_cloud', title: '路线二 · 骨骼点云', sub: '实时蒙皮点云 + 近细远粗', accent: '#4ade80' },
          { x: 5.1, style: 'voxel', title: '路线三 · 3D 体素', sub: '实时自动贪心体素网格', accent: '#fbbf24' },
        ];
        cols.forEach((col, i) => {
          buildSinglePedestal({
            x: col.x,
            z: -1.6,
            title: col.title,
            subtitle: col.sub,
            accent: col.accent,
            preset,
            asset,
            style: col.style,
            clipPreference: activeClip,
            phaseOffset: i * 0.7,
          });
        });
      } else {
        const ensemblePresets = CHIBI_ENSEMBLE_IDS.map(
          (id) => CHARACTER_MODEL_PRESETS.find((p) => p.id === id) ?? CHARACTER_MODEL_PRESETS[0],
        );
        const assets = await Promise.all(ensemblePresets.map((p) => loadAsset(p.id)));
        if (disposed || gen !== rebuildGen) return;
        clearActors();
        const styleTag =
          ensembleStyle === 'native'
            ? '原版 Q版 3D'
            : ensembleStyle === 'pixel_toon'
              ? 'Q版动漫像素'
              : ensembleStyle === 'splat_cloud'
                ? '骨骼毛绒点云'
                : '3D 实时体素';
        const styleColor =
          ensembleStyle === 'native'
            ? '#94a3b8'
            : ensembleStyle === 'pixel_toon'
              ? '#f472b6'
              : ensembleStyle === 'splat_cloud'
                ? '#4ade80'
                : '#fbbf24';
        const xs = [-5.1, -1.7, 1.7, 5.1];
        ensemblePresets.forEach((preset, idx) => {
          buildSinglePedestal({
            x: xs[idx],
            z: -1.6,
            title: preset.label,
            subtitle: styleTag,
            accent: styleColor,
            preset,
            asset: assets[idx],
            style: ensembleStyle,
            clipPreference: preset.defaultClip,
            phaseOffset: idx * 1.1,
          });
        });
      }
    } finally {
      if (!disposed && gen === rebuildGen) {
        loading = false;
        notify();
      }
    }
  };

  void rebuildStage();

  const tmpCamPos = new THREE.Vector3();
  const tmpPedPos = new THREE.Vector3();

  const tick: CharacterPixelLabController['tick'] = (dt, nowSec, camera) => {
    const safeDt = Math.max(0, Math.min(0.08, dt));
    camera.getWorldPosition(tmpCamPos);

    let maxSplatSeen = 0;
    let diamSeen = 1.0;
    let nearestDist = 99;

    for (const a of stageActors) {
      if (autoSpin) {
        a.turntable.rotation.y += safeDt * 0.44;
      }
      if (a.hoverY > 0) {
        a.turntable.position.y = 0.27 + a.hoverY + Math.sin(nowSec * 2.8 + a.bobPhase) * 0.16;
      }

      a.pedestalGroup.getWorldPosition(tmpPedPos);
      const d = tmpCamPos.distanceTo(tmpPedPos);
      if (d < nearestDist) nearestDist = d;

      let steppedTicked = false;
      if (a.mixer) {
        if (a.style === 'native' || steppedFps >= 55) {
          a.mixer.update(safeDt);
          steppedTicked = true;
        } else {
          const stepSec = 1 / Math.max(4, steppedFps);
          a.steppedAcc += safeDt;
          if (a.steppedAcc >= stepSec) {
            const advance = Math.floor(a.steppedAcc / stepSec) * stepSec;
            a.steppedAcc -= advance;
            a.mixer.update(advance);
            steppedTicked = true;
          }
        }
      }

      if (a.vrmPoseRig) {
        const tPose =
          a.style === 'native' || steppedFps >= 55
            ? nowSec
            : Math.floor(nowSec * Math.max(4, steppedFps)) / Math.max(4, steppedFps);
        const sway = Math.sin(tPose * 2.0 + a.bobPhase) * 0.06;
        if (a.vrmPoseRig.lArm) a.vrmPoseRig.lArm.rotation.z = a.vrmPoseRig.lArmSign * (a.vrmPoseRig.relaxAngle + sway);
        if (a.vrmPoseRig.rArm) a.vrmPoseRig.rArm.rotation.z = a.vrmPoseRig.rArmSign * (a.vrmPoseRig.relaxAngle + sway);
        if (a.vrmPoseRig.head) a.vrmPoseRig.head.rotation.y = Math.sin(tPose * 1.2 + a.bobPhase) * 0.15;
        steppedTicked = true;
      }

      if (a.chibiRig) {
        const eff = a.style === 'native' && layout === 'compare_4' ? 0 : chibiStrength;
        a.chibiRig.applyPostMixer(eff);
      }

      if (a.splats) {
        a.splats.syncFromModel({
          cameraPos: tmpCamPos,
          timeSec: nowSec,
          forceDeform: steppedTicked || autoSpin,
        });
        if (a.splats.getActiveSplatCount() > maxSplatSeen) {
          maxSplatSeen = a.splats.getActiveSplatCount();
          diamSeen = a.splats.getCurrentDiamScale();
        }
      }
    }

    liveSplatCount = maxSplatSeen;
    liveDiamScale = diamSeen;
    camDist = nearestDist < 90 ? nearestDist : 16.0;
  };

  const ctrl: CharacterPixelLabController = {
    root,
    tick,
    setActiveModel: (id) => {
      if (activeModel === id && layout === 'compare_4') return;
      activeModel = id;
      layout = 'compare_4';
      void rebuildStage();
    },
    setLayout: (next) => {
      if (layout === next) return;
      layout = next;
      void rebuildStage();
    },
    setEnsembleStyle: (st) => {
      ensembleStyle = st;
      layout = 'ensemble';
      void rebuildStage();
    },
    setPaletteId: (nextId) => {
      if (paletteId === nextId) return;
      paletteId = nextId;
      void rebuildStage();
    },
    setClipName: (name) => {
      activeClip = name;
      for (const a of stageActors) {
        if (!a.mixer || a.clips.length === 0) continue;
        const nextClip = a.clips.find((c) => c.name === name);
        if (nextClip) {
          a.mixer.stopAllAction();
          a.activeAction = a.mixer.clipAction(nextClip);
          a.activeAction.play();
          a.mixer.update(0.05);
        }
      }
      notify();
    },
    setSteppedFps: (fps) => {
      steppedFps = fps;
      notify();
    },
    setAutoSpin: (spin) => {
      autoSpin = spin;
      notify();
    },
    setChibiStrength: (strength) => {
      chibiStrength = Math.max(0, Math.min(1.25, strength));
      notify();
    },
    setCartoonMode: (enabled) => {
      if (cartoonMode === enabled) return;
      cartoonMode = enabled;
      void rebuildStage();
    },
    setSplatDensity: (density) => {
      splatDensity = Math.max(0.3, Math.min(1.0, density));
      for (const a of stageActors) a.splats?.setDensityScale(splatDensity);
      notify();
    },
    setSplatSize: (size) => {
      splatSize = Math.max(0.6, Math.min(1.6, size));
      for (const a of stageActors) a.splats?.setSplatSizeScale(splatSize);
      notify();
    },
    getState: () => {
      const cached = assetCache.get(activeModel);
      return {
        activeModel,
        layout,
        ensembleStyle,
        paletteId,
        clipNames: cached ? cached.animations.map((c) => c.name) : [],
        activeClip,
        steppedFps,
        autoSpin,
        chibiStrength,
        cartoonMode,
        splatDensity,
        splatSize,
        loading,
        liveSplatCount,
        liveDiamScale,
        camDist,
      };
    },
    onStateChange: (cb) => {
      listeners.add(cb);
    },
    dispose: () => {
      disposed = true;
      listeners.clear();
      clearActors();
      for (const tr of bgTrees) {
        tr.geometry.dispose();
        (tr.material as THREE.Material).dispose();
      }
      for (const t of disposableTextures) t.dispose();
      for (const g of disposableGeos) g.dispose();
      for (const m of disposableMats) m.dispose();
    },
  };
  root.userData.characterLab = ctrl;
  return ctrl;
}

export function createCharacterLabPanel(
  viewport: HTMLElement,
  onSelectView?: (view: CharacterLabCameraView) => void,
) {
  let controller: CharacterPixelLabController | null = null;
  let visible = false;
  let collapsed = false;
  let activeView: CharacterLabCameraView = 'overview';

  const dock = document.createElement('div');
  dock.className = 'combat-lab-dock';
  dock.hidden = true;

  const panel = document.createElement('aside');
  panel.className = 'combat-lab-panel';
  panel.setAttribute('aria-label', '3D 角色与精灵像素实验室');
  panel.innerHTML = `
    <div class="clab-head">
      <div class="clab-head-title">
        <strong>🧬 现成开源 3D 模型选型台</strong>
        <span class="clab-active-pill" id="charlab-pill">VRoid四人</span>
      </div>
      <div class="clab-head-actions">
        <a href="/tools/model-gallery/" target="_blank" class="clab-toggle" style="text-decoration:none">🖼️ 批量选型墙</a>
        <button type="button" class="clab-toggle" id="charlab-spin">🔄 自转</button>
        <button type="button" class="clab-toggle" id="charlab-collapse">收起</button>
      </div>
    </div>
    <div class="clab-stats" id="charlab-stats">正在加载 Pixiv VRoid 日系模型…</div>
    <div class="clab-body" id="charlab-body">
      <div class="clab-log" id="charlab-tip">全部为网上现成开源模型（Pixiv VRoid / Kenney / Babylon / Mixamo），可切单人四路线对比、换色或拖动下方 Q版头身滑块！</div>
      <div class="clab-type-bar" id="charlab-models"></div>
      <div class="clab-type-bar" id="charlab-modes"></div>
      <div class="clab-type-bar" id="charlab-palettes"></div>
      <div class="clab-type-bar" id="charlab-style"></div>
      <div class="clab-type-bar" id="charlab-views"></div>
      <div class="clab-type-bar" id="charlab-clips"></div>
      <div class="clab-type-bar" id="charlab-fps"></div>
      <div class="clab-slider-row">
        <label><span>Q版头身比</span><input type="range" id="charlab-chibi" min="0" max="1.25" step="0.05" value="0" /></label>
        <label><span>点云密度</span><input type="range" id="charlab-density" min="0.35" max="1" step="0.05" value="1" /></label>
        <label><span>颗粒大小</span><input type="range" id="charlab-size" min="0.65" max="1.5" step="0.05" value="1" /></label>
      </div>
    </div>
  `;
  dock.appendChild(panel);
  viewport.appendChild(dock);

  const statsEl = panel.querySelector('#charlab-stats') as HTMLElement;
  const pillEl = panel.querySelector('#charlab-pill') as HTMLElement;
  const bodyEl = panel.querySelector('#charlab-body') as HTMLElement;
  const modelsBar = panel.querySelector('#charlab-models') as HTMLElement;
  const modesBar = panel.querySelector('#charlab-modes') as HTMLElement;
  const palettesBar = panel.querySelector('#charlab-palettes') as HTMLElement;
  const styleBar = panel.querySelector('#charlab-style') as HTMLElement;
  const viewsBar = panel.querySelector('#charlab-views') as HTMLElement;
  const clipsBar = panel.querySelector('#charlab-clips') as HTMLElement;
  const fpsBar = panel.querySelector('#charlab-fps') as HTMLElement;
  const spinBtn = panel.querySelector('#charlab-spin') as HTMLButtonElement;
  const collapseBtn = panel.querySelector('#charlab-collapse') as HTMLButtonElement;
  const chibiInput = panel.querySelector('#charlab-chibi') as HTMLInputElement;
  const densityInput = panel.querySelector('#charlab-density') as HTMLInputElement;
  const sizeInput = panel.querySelector('#charlab-size') as HTMLInputElement;

  collapseBtn.addEventListener('click', () => {
    collapsed = !collapsed;
    bodyEl.hidden = collapsed;
    collapseBtn.textContent = collapsed ? '展开' : '收起';
  });
  spinBtn.addEventListener('click', () => {
    if (!controller) return;
    controller.setAutoSpin(!controller.getState().autoSpin);
  });
  chibiInput.addEventListener('input', () => controller?.setChibiStrength(Number(chibiInput.value)));
  densityInput.addEventListener('input', () => controller?.setSplatDensity(Number(densityInput.value)));
  sizeInput.addEventListener('input', () => controller?.setSplatSize(Number(sizeInput.value)));

  const renderControls = () => {
    if (!controller) return;
    const st = controller.getState();
    spinBtn.textContent = st.autoSpin ? '🔄 自转' : '⏸ 暂停';
    spinBtn.classList.toggle('active', st.autoSpin);
    pillEl.textContent = st.layout === 'compare_4' ? '四模式对比' : 'Q版小人四连';
    chibiInput.value = st.chibiStrength.toFixed(2);

    modelsBar.innerHTML = '';
    const allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.className = `clab-type-chip ${st.layout === 'ensemble' ? 'active' : ''}`;
    allBtn.textContent = '🌟 Q版小人四连';
    allBtn.addEventListener('click', () => controller?.setLayout('ensemble'));
    modelsBar.appendChild(allBtn);

    for (const p of CHARACTER_MODEL_PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `clab-type-chip ${st.layout === 'compare_4' && st.activeModel === p.id ? 'active' : ''}`;
      btn.textContent = p.label;
      btn.title = p.roleTag;
      btn.addEventListener('click', () => controller?.setActiveModel(p.id));
      modelsBar.appendChild(btn);
    }

    modesBar.innerHTML = '';
    if (st.layout === 'ensemble') {
      const styleItems: { id: CharacterRenderStyleId; label: string }[] = [
        { id: 'native', label: '全员 · 原版VRoid' },
        { id: 'pixel_toon', label: '全员 · 动漫像素' },
        { id: 'splat_cloud', label: '全员 · 骨骼点云' },
        { id: 'voxel', label: '全员 · 3D体素' },
      ];
      for (const item of styleItems) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `clab-type-chip ${st.ensembleStyle === item.id ? 'active' : ''}`;
        b.textContent = item.label;
        b.addEventListener('click', () => controller?.setEnsembleStyle(item.id));
        modesBar.appendChild(b);
      }
      modesBar.hidden = false;
    } else {
      modesBar.hidden = true;
    }

    palettesBar.innerHTML = '';
    const pLbl = document.createElement('span');
    pLbl.className = 'clab-chip-label';
    pLbl.textContent = '换色:';
    palettesBar.appendChild(pLbl);
    for (const pal of AVATAR_PALETTE_PRESETS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `clab-type-chip ${st.paletteId === pal.id ? 'active' : ''}`;
      b.textContent = pal.label;
      b.addEventListener('click', () => controller?.setPaletteId(pal.id));
      palettesBar.appendChild(b);
    }

    styleBar.innerHTML = '';
    const sLbl = document.createElement('span');
    sLbl.className = 'clab-chip-label';
    sLbl.textContent = '风格:';
    styleBar.appendChild(sLbl);
    const chibiBtn = document.createElement('button');
    chibiBtn.type = 'button';
    chibiBtn.className = `clab-type-chip ${st.chibiStrength > 0.4 ? 'active' : ''}`;
    chibiBtn.textContent = st.chibiStrength > 0.4 ? '🎭 Q版大头:开' : '🎭 Q版大头:关';
    chibiBtn.addEventListener('click', () =>
      controller?.setChibiStrength(st.chibiStrength > 0.4 ? 0 : 1.0),
    );
    styleBar.appendChild(chibiBtn);
    const cartoonBtn = document.createElement('button');
    cartoonBtn.type = 'button';
    cartoonBtn.className = `clab-type-chip ${st.cartoonMode ? 'active' : ''}`;
    cartoonBtn.textContent = st.cartoonMode ? '🎨 动漫描边:浓' : '🎨 动漫描边:淡';
    cartoonBtn.addEventListener('click', () => controller?.setCartoonMode(!st.cartoonMode));
    styleBar.appendChild(cartoonBtn);

    viewsBar.innerHTML = '';
    if (onSelectView) {
      const vLbl = document.createElement('span');
      vLbl.className = 'clab-chip-label';
      vLbl.textContent = '视角:';
      viewsBar.appendChild(vLbl);
      const viewItems: { id: CharacterLabCameraView; label: string }[] = [
        { id: 'overview', label: '📷 四台总览' },
        { id: 'pixel_toon', label: '🔎 2号近景' },
        { id: 'splat_cloud', label: '🔎 3号近景' },
        { id: 'voxel', label: '🔎 4号近景' },
      ];
      for (const v of viewItems) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `clab-type-chip ${activeView === v.id ? 'active' : ''}`;
        b.textContent = v.label;
        b.addEventListener('click', () => {
          activeView = v.id;
          onSelectView(v.id);
          renderControls();
        });
        viewsBar.appendChild(b);
      }
      viewsBar.hidden = false;
    } else {
      viewsBar.hidden = true;
    }

    clipsBar.innerHTML = '';
    if (st.layout === 'compare_4' && st.clipNames.length > 0) {
      const lbl = document.createElement('span');
      lbl.className = 'clab-chip-label';
      lbl.textContent = '动作:';
      clipsBar.appendChild(lbl);
      for (const clip of st.clipNames.slice(0, 7)) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `clab-type-chip ${st.activeClip === clip ? 'active' : ''}`;
        b.textContent = clip;
        b.addEventListener('click', () => controller?.setClipName(clip));
        clipsBar.appendChild(b);
      }
      clipsBar.hidden = false;
    } else {
      clipsBar.hidden = true;
    }

    fpsBar.innerHTML = '';
    const fpsLbl = document.createElement('span');
    fpsLbl.className = 'clab-chip-label';
    fpsLbl.textContent = '抽帧:';
    fpsBar.appendChild(fpsLbl);
    for (const fps of [8, 10, 12, 60]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `clab-type-chip ${st.steppedFps === fps ? 'active' : ''}`;
      b.textContent = fps >= 60 ? '60fps流畅' : `${fps}fps像素`;
      b.addEventListener('click', () => controller?.setSteppedFps(fps));
      fpsBar.appendChild(b);
    }
  };

  let telemetryTimer = 0;
  const syncLiveStats = (dt: number) => {
    if (!visible || !controller) return;
    telemetryTimer += dt;
    if (telemetryTimer < 0.25) return;
    telemetryTimer = 0;
    const st = controller.getState();
    statsEl.textContent = st.loading
      ? '正在加载 Pixiv VRoid 日系动漫模型（首次约需几秒）…'
      : `距展台 ${st.camDist.toFixed(1)}m · 骨骼点云 ${st.liveSplatCount} 簇（颗粒 ${st.liveDiamScale.toFixed(2)}×）· Q版 ${Math.round(st.chibiStrength * 100)}%`;
  };

  return {
    attachController: (ctrl: CharacterPixelLabController | null) => {
      controller = ctrl;
      ctrl?.onStateChange(renderControls);
      renderControls();
    },
    setVisible: (next: boolean) => {
      visible = next;
      dock.hidden = !next;
      if (next) renderControls();
    },
    tickStats: syncLiveStats,
  };
}
