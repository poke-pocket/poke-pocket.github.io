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
import {
  createChibiStarterPetModel3D,
  createChibiTrainerModel3D,
  type ProceduralCartoonCharacterAsset,
} from '../../../src/world3d/cartoonChibiModels3D';
import {
  createJpSummerCharacter3D,
  JP_HAIR_COLORS,
  JP_OUTFIT_THEMES,
  JP_SUMMER_PRESETS,
  type JpFaceExpressionId,
  type JpHairStyleId,
  type JpHatStyleId,
  type JpOutfitStyleId,
  type JpSummerCharacterConfig,
  type JpSummerCharacterInstance,
} from '../../../src/world3d/jpSummerCharacters3D';
import { createVoxelTree3D } from '../../../src/world3d/voxelTree3D';

export type CharacterModelId =
  | 'jp_summer'
  | 'anime_vrm'
  | 'kenney_male'
  | 'kenney_female'
  | 'hvgirl'
  | 'xbot'
  | 'chibi_trainer'
  | 'chibi_pet'
  | 'fox'
  | 'parrot';
export type CharacterLabLayout = 'compare_4' | 'ensemble';
export type CharacterRenderStyleId = 'native' | 'pixel_toon' | 'splat_cloud' | 'voxel';

export interface AvatarPalettePreset {
  id: string;
  label: string;
  /** null means keep the model's original authored material colors untouched */
  hair: number | null;
  top: number | null;
  bottom: number | null;
  skin: number | null;
  eye: number | null;
  /** Gentle tint multiplier for single-colormap models (e.g. Kenney CC0 mini characters) */
  atlasTint: number | null;
}

export const AVATAR_PALETTE_PRESETS: readonly AvatarPalettePreset[] = [
  { id: 'default', label: '原版配色', hair: null, top: null, bottom: null, skin: null, eye: null, atlasTint: null },
  { id: 'red', label: '🔥 赤红训练家', hair: 0x2c1d18, top: 0xe83b42, bottom: 0x2f5da8, skin: 0xffd5b5, eye: 0x2a7fff, atlasTint: 0xffd8d0 },
  { id: 'leaf', label: '🌿 翠绿冒险家', hair: 0x6b3f23, top: 0x35b368, bottom: 0x3b4d6b, skin: 0xffe0c2, eye: 0x26a65b, atlasTint: 0xd8ffe0 },
  { id: 'aqua', label: '💧 蔚蓝水系', hair: 0x3b82f6, top: 0x38bdf8, bottom: 0x1e3a5f, skin: 0xffe6d4, eye: 0x0ea5e9, atlasTint: 0xd4f0ff },
  { id: 'violet', label: '✨ 星紫大师', hair: 0xc084fc, top: 0x7c3aed, bottom: 0x312e81, skin: 0xfde2cf, eye: 0xa855f7, atlasTint: 0xedd9ff },
  { id: 'gold', label: '⚡ 电系萌黄', hair: 0xf59e0b, top: 0xfacc15, bottom: 0x3f3f46, skin: 0xffdcb8, eye: 0xea580c, atlasTint: 0xfff3c4 },
];

export interface CharacterModelPreset {
  id: CharacterModelId;
  label: string;
  roleTag: string;
  url?: string;
  proceduralBuilder?: () => ProceduralCartoonCharacterAsset;
  isNativeChibi?: boolean;
  isVrmPose?: boolean;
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
    id: 'jp_summer',
    label: '🌻 日系夏日定制',
    roleTag: '全年龄日系夏日可配置角色（5发型 × 5夏装 × 4表情 × 5头饰 × 头身/身高/肩宽滑块）',
    isNativeChibi: true,
    targetHeight: 2.08,
    maxSpan: 1.9,
    defaultClip: 'Walk',
    surfaceStyle: 'fur',
    splatDiamRatio: 0.039,
  },
  {
    id: 'anime_vrm',
    label: '🎀 VRM动漫素体',
    roleTag: 'Pixiv VRoid 官方 VRM 1.0 动漫素体（13个独立可换色材质槽：肤/发/瞳/上衣/下装/鞋）',
    url: '/models/characters-demo/anime_vrm_base.glb',
    isVrmPose: true,
    targetHeight: 2.2,
    maxSpan: 1.95,
    defaultClip: '',
    surfaceStyle: 'fur',
    splatDiamRatio: 0.036,
  },
  {
    id: 'kenney_male',
    label: '🧍 Kenney男',
    roleTag: '现成 CC0 卡通Q版素体（239KB · 12套动作 · 分头/身网格）',
    url: '/models/characters-demo/kenney_male.glb',
    isNativeChibi: true,
    targetHeight: 2.05,
    maxSpan: 1.9,
    defaultClip: 'walk',
    surfaceStyle: 'fur',
    splatDiamRatio: 0.04,
  },
  {
    id: 'kenney_female',
    label: '🧍‍♀️ Kenney女',
    roleTag: '现成 CC0 卡通Q版素体（252KB · 12套动作 · 分头/身网格）',
    url: '/models/characters-demo/kenney_female.glb',
    isNativeChibi: true,
    targetHeight: 2.05,
    maxSpan: 1.9,
    defaultClip: 'walk',
    surfaceStyle: 'fur',
    splatDiamRatio: 0.04,
  },
  {
    id: 'hvgirl',
    label: '👧 卡通少女',
    roleTag: '现成卡通骨骼少女（11个独立可换色材质槽 + 实时Q版大头）',
    url: '/models/characters-demo/hvgirl.glb',
    targetHeight: 2.15,
    maxSpan: 1.95,
    defaultClip: 'Walking',
    surfaceStyle: 'fur',
    splatDiamRatio: 0.039,
  },
  {
    id: 'xbot',
    label: '🤖 通用人偶',
    roleTag: 'Mixamo 标准人形素体（身体/关节双通道换色 + 7套动作）',
    url: '/models/characters-demo/xbot.glb',
    targetHeight: 2.15,
    maxSpan: 1.95,
    defaultClip: 'walk',
    surfaceStyle: 'pixel_cube',
    splatDiamRatio: 0.038,
  },
  {
    id: 'chibi_trainer',
    label: '🧢 Q版训练家',
    roleTag: '程序化 2.5头身宝可梦训练家原型',
    proceduralBuilder: createChibiTrainerModel3D,
    isNativeChibi: true,
    targetHeight: 2.05,
    maxSpan: 1.9,
    defaultClip: 'Walk',
    surfaceStyle: 'fur',
    splatDiamRatio: 0.04,
  },
  {
    id: 'chibi_pet',
    label: '⚡ Q版萌宠',
    roleTag: '程序化 Q版电系萌宠原型',
    proceduralBuilder: createChibiStarterPetModel3D,
    isNativeChibi: true,
    targetHeight: 1.72,
    maxSpan: 1.85,
    defaultClip: 'Hop',
    surfaceStyle: 'fur',
    splatDiamRatio: 0.042,
  },
  {
    id: 'fox',
    label: '🦊 狐狸',
    roleTag: '四足精灵 GLB（支持实时 Q版大头化）',
    url: '/models/characters-demo/fox.glb',
    targetHeight: 1.55,
    maxSpan: 2.55,
    defaultClip: 'Walk',
    surfaceStyle: 'fur',
    splatDiamRatio: 0.044,
  },
  {
    id: 'parrot',
    label: '🦜 飞鸟',
    roleTag: '飞行精灵 GLB（真实拍翼形变）',
    url: '/models/characters-demo/parrot.glb',
    targetHeight: 1.65,
    maxSpan: 2.35,
    defaultClip: 'parrot_A_',
    surfaceStyle: 'feather',
    splatDiamRatio: 0.045,
    hoverY: 0.72,
  },
];

export const CHARACTER_LAB_SCENE_SPEC = {
  name: '3D 角色与精灵实验室',
  subtitle: '真实骨骼 GLB 模型 × 原版 3D / 像素描边 / 骨骼点云 / 实时体素四模式对比',
  label: '真实 GLB 模型 · 四模式同屏对比 · 滚轮或点击下方视角按钮凑近看骨骼点云细分',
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

interface StageActorEntry {
  pedestalGroup: THREE.Group;
  turntable: THREE.Group;
  modelRoot: THREE.Object3D;
  mixer: THREE.AnimationMixer | null;
  clips: THREE.AnimationClip[];
  activeAction: THREE.AnimationAction | null;
  splats: DynamicModelPixelSplats3D | null;
  chibiRig: ChibiRigController3D | null;
  jpInstance?: JpSummerCharacterInstance | null;
  isVrmPose?: boolean;
  vrmBones?: { lArm?: THREE.Object3D; rArm?: THREE.Object3D; head?: THREE.Object3D };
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
  setJpConfig: (patch: Partial<JpSummerCharacterConfig>, liveOnly?: boolean) => void;
  applyJpPreset: (presetId: string) => void;
  setClipName: (name: string) => void;
  setSteppedFps: (fps: number) => void;
  setAutoSpin: (spin: boolean) => void;
  setChibiMode: (enabled: boolean) => void;
  setCartoonMode: (enabled: boolean) => void;
  setSplatDensity: (density: number) => void;
  setSplatSize: (size: number) => void;
  getState: () => {
    activeModel: CharacterModelId;
    layout: CharacterLabLayout;
    ensembleStyle: CharacterRenderStyleId;
    paletteId: string;
    jpPresetId: string;
    jpConfig: JpSummerCharacterConfig;
    clipNames: string[];
    activeClip: string;
    steppedFps: number;
    autoSpin: boolean;
    chibiMode: boolean;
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
  c.width = 384;
  c.height = 112;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#18202c';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, c.width - 8, c.height - 8);
  ctx.fillStyle = accent;
  ctx.fillRect(10, 10, c.width - 20, 10);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px "Fusion Pixel 12px Proportional SC", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, c.width / 2, 50);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 20px "Fusion Pixel 12px Proportional SC", monospace';
  ctx.fillText(subtitle, c.width / 2, 86);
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
 * Applies a configurable outfit / hair / skin / eye palette directly onto any ready-made base body
 * (`anime_vrm`, `hvgirl`, `xbot`, `kenney_male`, `kenney_female`) by cloning its materials and
 * mapping semantic slots (`hair`, `top`, `bottom`, `skin`, `iris`, `colormap`).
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
      } else if (/skin/.test(mn) && palette.skin !== null) {
        m.color.setHex(palette.skin);
      } else if (/iris/.test(mn) && palette.eye !== null) {
        m.color.setHex(palette.eye);
      } else if (/colormap/.test(mn) && palette.atlasTint !== null) {
        // Kenney CC0 single-atlas models: tint body vs head cleanly
        if (/body/.test(obj.name.toLowerCase()) && palette.top !== null) {
          m.color.setHex(palette.atlasTint);
        } else if (palette.atlasTint !== null) {
          m.color.setHex(0xffffff).lerp(new THREE.Color(palette.atlasTint), 0.35);
        }
      }
      return m;
    });
    obj.material = Array.isArray(obj.material) ? next : next[0];
  });
}

function findVrmIdleBones(root: THREE.Object3D): {
  lArm?: THREE.Object3D;
  rArm?: THREE.Object3D;
  head?: THREE.Object3D;
} {
  const out: { lArm?: THREE.Object3D; rArm?: THREE.Object3D; head?: THREE.Object3D } = {};
  root.traverse((obj) => {
    const n = (obj.name || '').toLowerCase();
    if (!out.lArm && /l_upperarm|leftupperarm|leftarm/.test(n)) out.lArm = obj;
    if (!out.rArm && /r_upperarm|rightupperarm|rightarm/.test(n)) out.rArm = obj;
    if (!out.head && /(^|[_:])head$/.test(n)) out.head = obj;
  });
  return out;
}

export function buildCharacterPixelLabShowcase(): CharacterPixelLabController {
  const root = new THREE.Group();
  root.name = 'PixelLabStageRoot';

  const loader = new GLTFLoader();
  const assetCache = new Map<CharacterModelId, LoadedGltfAsset>();
  const pendingLoads = new Map<CharacterModelId, Promise<LoadedGltfAsset>>();

  let activeModel: CharacterModelId = 'jp_summer';
  let layout: CharacterLabLayout = 'ensemble';
  let ensembleStyle: CharacterRenderStyleId = 'pixel_toon';
  let paletteId = 'default';
  let jpPresetId = JP_SUMMER_PRESETS[0].id;
  let jpConfig: JpSummerCharacterConfig = { ...JP_SUMMER_PRESETS[0].config };
  let activeClip = 'Walk';
  let steppedFps = 10;
  let autoSpin = true;
  let chibiMode = true;
  let cartoonMode = true;
  let splatDensity = 1.0;
  let splatSize = 1.0;
  let loading = true;
  let liveSplatCount = 0;
  let liveDiamScale = 1.0;
  let camDist = 7.5;
  let disposed = false;
  let rebuildGen = 0;
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((fn) => fn());

  // 1. Lush Meadow Stage + Cozy Stone Courtyard & Swaying Background Trees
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

  // Soft warm studio front-fill light so front-facing character details & dark uniforms stay vivid
  const stageFillLight = new THREE.DirectionalLight(0xfff9ee, 0.72);
  stageFillLight.position.set(2.5, 7.5, 13.0);
  stageGroup.add(stageFillLight);

  // Scenic swaying voxel trees ringing the backdrop so character lighting & pixel aesthetic feel cohesive!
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

  // Dynamic actors container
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
    if (id === 'jp_summer') {
      const built = createJpSummerCharacter3D(jpConfig);
      return Promise.resolve({ scene: built.scene, animations: built.animations });
    }
    const cached = assetCache.get(id);
    if (cached) return Promise.resolve(cached);
    const inflight = pendingLoads.get(id);
    if (inflight) return inflight;
    const preset = CHARACTER_MODEL_PRESETS.find((p) => p.id === id) ?? CHARACTER_MODEL_PRESETS[0];
    if (preset.proceduralBuilder) {
      const built = preset.proceduralBuilder();
      const asset: LoadedGltfAsset = {
        scene: built.scene,
        animations: built.animations,
      };
      assetCache.set(id, asset);
      return Promise.resolve(asset);
    }
    const p = loader.loadAsync(preset.url!).then((gltf) => {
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
    jpOverrideConfig?: JpSummerCharacterConfig;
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

    // Crisp floor plaque right in front of each pedestal (native resolution so Chinese text stays razor sharp!)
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

    let jpInstance: JpSummerCharacterInstance | null = null;
    let cloned: THREE.Object3D;
    let clips = opts.asset.animations;
    if (opts.preset.id === 'jp_summer' || opts.jpOverrideConfig) {
      jpInstance = createJpSummerCharacter3D(opts.jpOverrideConfig ?? jpConfig);
      cloned = jpInstance.scene;
      clips = jpInstance.animations;
    } else if (opts.preset.proceduralBuilder) {
      cloned = opts.preset.proceduralBuilder().scene;
    } else {
      cloned = SkeletonUtils.clone(opts.asset.scene);
    }
    const activePalette =
      AVATAR_PALETTE_PRESETS.find((p) => p.id === paletteId) ?? AVATAR_PALETTE_PRESETS[0];
    if (!jpInstance && (opts.style !== 'native' || layout === 'ensemble')) {
      applyAvatarPaletteToClone(cloned, activePalette);
    }
    const vrmBones = opts.preset.isVrmPose ? findVrmIdleBones(cloned) : undefined;
    if (vrmBones) {
      // Relax VRM 1.0 T-pose arms down into a natural standing A-pose immediately
      if (vrmBones.lArm) vrmBones.lArm.rotation.z = -1.12;
      if (vrmBones.rArm) vrmBones.rArm.rotation.z = 1.12;
    }
    const normalized = normalizeModelToUnitHeight(
      cloned,
      opts.preset.targetHeight,
      opts.preset.faceOffsetY ?? 0,
      opts.preset.maxSpan,
    );
    const chibiRig = jpInstance
      ? null
      : createChibiRigController3D(normalized, {
          isNativeChibi: opts.preset.isNativeChibi,
        });
    const useChibiNow = chibiMode && opts.style !== 'native';

    let mixer: THREE.AnimationMixer | null = null;
    let activeAction: THREE.AnimationAction | null = null;

    if (opts.style === 'voxel') {
      // Pose briefly into the selected clip frame so the voxelized model shows an active stance!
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
      if (useChibiNow && chibiRig) {
        chibiRig.applyPostMixer(1.0);
      }
      normalized.updateMatrixWorld(true);
      const voxelMesh = voxelizeModel3D(normalized, {
        resolution: 30,
      });
      // Center voxel mesh horizontally on pedestal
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
    chibiRig?.applyPostMixer(useChibiNow ? 1.0 : 0.0);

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
        outlineThickness: cartoonMode ? (jpInstance ? 0.015 : 0.018) : 0.0,
        outlineColor: jpInstance ? 0x3b273c : 0x1e1529,
      });
    } else if (opts.style === 'splat_cloud') {
      // Sample live deforming GPU point-cloud fur/feather/pixel tufts directly from the animated skeleton!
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
      jpInstance,
      isVrmPose: opts.preset.isVrmPose,
      vrmBones,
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
          { x: -5.1, style: 'native', title: '原版 3D 模型', sub: '60fps 原始比例与网格', accent: '#94a3b8' },
          { x: -1.7, style: 'pixel_toon', title: '路线一 · 卡通像素', sub: '动漫赛璐珞 + 墨线 + Q版', accent: '#38bdf8' },
          { x: 1.7, style: 'splat_cloud', title: '路线二 · 骨骼点云', sub: '毛绒点云 + 近细远粗', accent: '#4ade80' },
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
        // Default Japanese Summer 4-Character Comparison Showcase (4 distinct silhouettes & ratios side-by-side!)
        const jpBasePreset = CHARACTER_MODEL_PRESETS[0];
        const dummyAsset: LoadedGltfAsset = { scene: new THREE.Group(), animations: [] };
        if (disposed || gen !== rebuildGen) return;
        clearActors();
        const styleTag =
          ensembleStyle === 'native'
            ? '原版 3D'
            : ensembleStyle === 'pixel_toon'
              ? '日系柔彩像素'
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
        JP_SUMMER_PRESETS.forEach((jpPreset, idx) => {
          buildSinglePedestal({
            x: xs[idx],
            z: -1.6,
            title: jpPreset.label,
            subtitle: styleTag,
            accent: styleColor,
            preset: {
              ...jpBasePreset,
              targetHeight: jpPreset.config.heightScale > 1.1 ? 2.28 : 1.98,
            },
            asset: dummyAsset,
            jpOverrideConfig: jpPreset.config,
            style: ensembleStyle,
            clipPreference: idx === 1 ? 'Wave' : 'Walk',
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
        a.turntable.rotation.y += safeDt * 0.48;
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
          // Discrete stepped retro animation (8 / 10 / 12 fps) — eliminates plastic 60fps glide!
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

      if (a.isVrmPose && a.vrmBones) {
        const tPose =
          a.style === 'native' || steppedFps >= 55
            ? nowSec
            : Math.floor(nowSec * Math.max(4, steppedFps)) / Math.max(4, steppedFps);
        if (a.vrmBones.lArm) a.vrmBones.lArm.rotation.z = -1.12 + Math.sin(tPose * 2.1 + a.bobPhase) * 0.08;
        if (a.vrmBones.rArm) a.vrmBones.rArm.rotation.z = 1.12 - Math.sin(tPose * 2.1 + a.bobPhase) * 0.08;
        if (a.vrmBones.head) a.vrmBones.head.rotation.y = Math.sin(tPose * 1.3 + a.bobPhase) * 0.16;
        steppedTicked = true;
      }

      if (a.chibiRig) {
        a.chibiRig.applyPostMixer(chibiMode && a.style !== 'native' ? 1.0 : 0.0);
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
    camDist = nearestDist < 90 ? nearestDist : 7.5;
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
    setJpConfig: (patch, liveOnly = false) => {
      jpConfig = { ...jpConfig, ...patch };
      jpPresetId = 'custom';
      activeModel = 'jp_summer';
      if (liveOnly && layout === 'compare_4') {
        let updatedAny = false;
        for (const a of stageActors) {
          if (a.jpInstance) {
            a.jpInstance.applyProportions(jpConfig);
            updatedAny = true;
          }
        }
        if (updatedAny) {
          notify();
          return;
        }
      }
      layout = 'compare_4';
      void rebuildStage();
    },
    applyJpPreset: (presetId) => {
      const found = JP_SUMMER_PRESETS.find((p) => p.id === presetId) ?? JP_SUMMER_PRESETS[0];
      jpPresetId = found.id;
      jpConfig = { ...found.config };
      activeModel = 'jp_summer';
      layout = 'compare_4';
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
    setChibiMode: (enabled) => {
      if (chibiMode === enabled) return;
      chibiMode = enabled;
      // Rebuild so voxel column also updates its Q-version silhouette cleanly
      void rebuildStage();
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
        jpPresetId,
        jpConfig: { ...jpConfig },
        clipNames:
          activeModel === 'jp_summer'
            ? ['Walk', 'Wave', 'Idle']
            : cached
              ? cached.animations.map((c) => c.name)
              : [],
        activeClip,
        steppedFps,
        autoSpin,
        chibiMode,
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

/**
 * Compact bottom-left GBA pixel control deck for `character-lab` (mirrors Combat Lab styling!).
 */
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
        <strong>🧬 3D 素体与卡通实验室</strong>
        <span class="clab-active-pill" id="charlab-pill">四模式对比</span>
      </div>
      <div class="clab-head-actions">
        <button type="button" class="clab-toggle" id="charlab-spin">🔄 自转</button>
        <button type="button" class="clab-toggle" id="charlab-collapse">收起</button>
      </div>
    </div>
    <div class="clab-stats" id="charlab-stats">正在加载现成可配置 3D 素体…</div>
    <div class="clab-body" id="charlab-body">
      <div class="clab-log" id="charlab-tip">点「🌟 日系四款选型」对比 2.2~3.8 头身夏日角色，点「🌻 日系夏日定制」可细调发型、服装、表情、头饰与比例！</div>
      <div class="clab-type-bar" id="charlab-models"></div>
      <div class="clab-type-bar" id="charlab-modes"></div>
      <div class="clab-type-bar" id="charlab-jp-presets"></div>
      <div class="clab-type-bar" id="charlab-jp-hair"></div>
      <div class="clab-type-bar" id="charlab-jp-outfit"></div>
      <div class="clab-type-bar" id="charlab-jp-face"></div>
      <div class="clab-type-bar" id="charlab-jp-colors"></div>
      <div class="clab-slider-row" id="charlab-jp-sliders" hidden>
        <label><span>头身比</span><input type="range" id="charlab-jp-head" min="0.68" max="1.32" step="0.02" value="1.12" /></label>
        <label><span>身高</span><input type="range" id="charlab-jp-height" min="0.80" max="1.26" step="0.02" value="0.94" /></label>
        <label><span>肩宽</span><input type="range" id="charlab-jp-width" min="0.84" max="1.18" step="0.02" value="0.96" /></label>
      </div>
      <div class="clab-type-bar" id="charlab-palettes"></div>
      <div class="clab-type-bar" id="charlab-style"></div>
      <div class="clab-type-bar" id="charlab-views"></div>
      <div class="clab-type-bar" id="charlab-clips"></div>
      <div class="clab-type-bar" id="charlab-fps"></div>
      <div class="clab-slider-row">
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
  const jpPresetsBar = panel.querySelector('#charlab-jp-presets') as HTMLElement;
  const jpHairBar = panel.querySelector('#charlab-jp-hair') as HTMLElement;
  const jpOutfitBar = panel.querySelector('#charlab-jp-outfit') as HTMLElement;
  const jpFaceBar = panel.querySelector('#charlab-jp-face') as HTMLElement;
  const jpColorsBar = panel.querySelector('#charlab-jp-colors') as HTMLElement;
  const jpSlidersRow = panel.querySelector('#charlab-jp-sliders') as HTMLElement;
  const jpHeadInput = panel.querySelector('#charlab-jp-head') as HTMLInputElement;
  const jpHeightInput = panel.querySelector('#charlab-jp-height') as HTMLInputElement;
  const jpWidthInput = panel.querySelector('#charlab-jp-width') as HTMLInputElement;
  const palettesBar = panel.querySelector('#charlab-palettes') as HTMLElement;
  const styleBar = panel.querySelector('#charlab-style') as HTMLElement;
  const viewsBar = panel.querySelector('#charlab-views') as HTMLElement;
  const clipsBar = panel.querySelector('#charlab-clips') as HTMLElement;
  const fpsBar = panel.querySelector('#charlab-fps') as HTMLElement;
  const spinBtn = panel.querySelector('#charlab-spin') as HTMLButtonElement;
  const collapseBtn = panel.querySelector('#charlab-collapse') as HTMLButtonElement;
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
  densityInput.addEventListener('input', () => controller?.setSplatDensity(Number(densityInput.value)));
  sizeInput.addEventListener('input', () => controller?.setSplatSize(Number(sizeInput.value)));
  jpHeadInput.addEventListener('input', () =>
    controller?.setJpConfig({ headScale: Number(jpHeadInput.value) }, true),
  );
  jpHeightInput.addEventListener('input', () =>
    controller?.setJpConfig({ heightScale: Number(jpHeightInput.value) }, true),
  );
  jpWidthInput.addEventListener('input', () =>
    controller?.setJpConfig({ shoulderWidth: Number(jpWidthInput.value) }, true),
  );

  const renderControls = () => {
    if (!controller) return;
    const st = controller.getState();
    spinBtn.textContent = st.autoSpin ? '🔄 自转' : '⏸ 暂停';
    spinBtn.classList.toggle('active', st.autoSpin);
    pillEl.textContent = st.layout === 'compare_4' ? '四模式对比' : '日系四款选型';

    modelsBar.innerHTML = '';
    const allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.className = `clab-type-chip ${st.layout === 'ensemble' ? 'active' : ''}`;
    allBtn.textContent = '🌟 日系四款选型';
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
        { id: 'native', label: '全员 · 原版3D' },
        { id: 'pixel_toon', label: '全员 · 日系柔彩像素' },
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

    const showJpDetail = st.layout === 'compare_4' && st.activeModel === 'jp_summer';
    jpPresetsBar.hidden = !showJpDetail;
    jpHairBar.hidden = !showJpDetail;
    jpOutfitBar.hidden = !showJpDetail;
    jpFaceBar.hidden = !showJpDetail;
    jpColorsBar.hidden = !showJpDetail;
    jpSlidersRow.hidden = !showJpDetail;

    if (showJpDetail) {
      const jc = st.jpConfig;
      jpHeadInput.value = jc.headScale.toFixed(2);
      jpHeightInput.value = jc.heightScale.toFixed(2);
      jpWidthInput.value = jc.shoulderWidth.toFixed(2);

      const addChipRow = (
        container: HTMLElement,
        labelText: string,
        items: { label: string; active: boolean; onClick: () => void }[],
      ) => {
        container.innerHTML = '';
        const l = document.createElement('span');
        l.className = 'clab-chip-label';
        l.textContent = labelText;
        container.appendChild(l);
        for (const it of items) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = `clab-type-chip ${it.active ? 'active' : ''}`;
          b.textContent = it.label;
          b.addEventListener('click', it.onClick);
          container.appendChild(b);
        }
      };

      addChipRow(
        jpPresetsBar,
        '模板:',
        JP_SUMMER_PRESETS.map((pr) => ({
          label: pr.label.replace(/^.+·\s*/, ''),
          active: st.jpPresetId === pr.id,
          onClick: () => controller?.applyJpPreset(pr.id),
        })),
      );

      const hairOpts: { id: JpHairStyleId; label: string }[] = [
        { id: 'bob', label: '波波头' },
        { id: 'ponytail', label: '高马尾' },
        { id: 'twintails', label: '双马尾' },
        { id: 'long', label: '长直发' },
        { id: 'short', label: '短发' },
      ];
      addChipRow(
        jpHairBar,
        '发型:',
        hairOpts.map((h) => ({
          label: h.label,
          active: jc.hairStyle === h.id,
          onClick: () => controller?.setJpConfig({ hairStyle: h.id }),
        })),
      );

      const outfitOpts: { id: JpOutfitStyleId; label: string }[] = [
        { id: 'sailor', label: '水手服' },
        { id: 'sundress', label: '连衣裙' },
        { id: 'yukata', label: '夏祭浴衣' },
        { id: 'summer_tee', label: '白T短裤' },
        { id: 'overalls', label: '背带装' },
      ];
      addChipRow(
        jpOutfitBar,
        '服装:',
        outfitOpts.map((o) => ({
          label: o.label,
          active: jc.outfitStyle === o.id,
          onClick: () => controller?.setJpConfig({ outfitStyle: o.id }),
        })),
      );

      const exprOpts: { id: JpFaceExpressionId; label: string }[] = [
        { id: 'smile', label: '😊微笑' },
        { id: 'happy', label: '😄开心' },
        { id: 'wink', label: '😌眯眼' },
        { id: 'surprised', label: '😮惊讶' },
      ];
      const hatOpts: { id: JpHatStyleId; label: string }[] = [
        { id: 'straw_hat', label: '👒草帽' },
        { id: 'ribbon', label: '🎀发带' },
        { id: 'cap', label: '🧢鸭舌帽' },
        { id: 'hairpin', label: '⭐发卡' },
        { id: 'none', label: '无头饰' },
      ];
      addChipRow(jpFaceBar, '神态/饰:', [
        ...exprOpts.map((e) => ({
          label: e.label,
          active: jc.expression === e.id,
          onClick: () => controller?.setJpConfig({ expression: e.id }),
        })),
        ...hatOpts.map((h) => ({
          label: h.label,
          active: jc.hatStyle === h.id,
          onClick: () => controller?.setJpConfig({ hatStyle: h.id }),
        })),
        {
          label: jc.hasBackpack ? '🎒背包:开' : '🎒背包:关',
          active: jc.hasBackpack,
          onClick: () => controller?.setJpConfig({ hasBackpack: !jc.hasBackpack }),
        },
      ]);

      addChipRow(jpColorsBar, '发色/配色:', [
        ...JP_HAIR_COLORS.map((hc) => ({
          label: hc.label,
          active: jc.hairColor === hc.hex,
          onClick: () => controller?.setJpConfig({ hairColor: hc.hex }),
        })),
        ...JP_OUTFIT_THEMES.map((th) => ({
          label: th.label,
          active: jc.bottomColor === th.bottom && jc.accentColor === th.accent,
          onClick: () =>
            controller?.setJpConfig({
              topColor: th.top,
              bottomColor: th.bottom,
              accentColor: th.accent,
              eyeColor: th.eye,
            }),
        })),
      ]);
    }

    palettesBar.innerHTML = '';
    if (!showJpDetail && st.layout === 'compare_4') {
      const pLbl = document.createElement('span');
      pLbl.className = 'clab-chip-label';
      pLbl.textContent = '换装:';
      palettesBar.appendChild(pLbl);
      for (const pal of AVATAR_PALETTE_PRESETS) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `clab-type-chip ${st.paletteId === pal.id ? 'active' : ''}`;
        b.textContent = pal.label;
        b.addEventListener('click', () => controller?.setPaletteId(pal.id));
        palettesBar.appendChild(b);
      }
      palettesBar.hidden = false;
    } else {
      palettesBar.hidden = true;
    }

    styleBar.innerHTML = '';
    const sLbl = document.createElement('span');
    sLbl.className = 'clab-chip-label';
    sLbl.textContent = '卡通:';
    styleBar.appendChild(sLbl);
    const chibiBtn = document.createElement('button');
    chibiBtn.type = 'button';
    chibiBtn.className = `clab-type-chip ${st.chibiMode ? 'active' : ''}`;
    chibiBtn.textContent = st.chibiMode ? '🎭 Q版大头:开' : '🎭 Q版大头:关';
    chibiBtn.addEventListener('click', () => controller?.setChibiMode(!st.chibiMode));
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
        { id: 'pixel_toon', label: '🔎 像素描边' },
        { id: 'splat_cloud', label: '🔎 骨骼点云' },
        { id: 'voxel', label: '🔎 3D体素' },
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
      ? '正在加载真实 GLB 骨骼模型…'
      : `距展台 ${st.camDist.toFixed(1)}m · 骨骼点云 ${st.liveSplatCount} 簇（颗粒 ${st.liveDiamScale.toFixed(2)}×）· 抽帧 ${st.steppedFps}fps`;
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
