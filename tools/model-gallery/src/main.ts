import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import {
  applySteppedToonPixelStyle3D,
  computeActualWorldBounds3D,
  createChibiRigController3D,
  createDynamicModelPixelSplats3D,
  voxelizeModel3D,
  type DynamicModelPixelSplats3D,
} from '../../../src/world3d/skinnedModelPixelSplat3D';
import {
  GALLERY_CATEGORIES,
  INITIAL_GALLERY_CATALOG,
  type GalleryCategoryId,
  type GalleryModelEntry,
} from './catalog';

type RenderMode = 'native' | 'pixel_toon' | 'splat_cloud' | 'voxel';

interface LoadedAsset {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
}

const FAVS_STORAGE_KEY = 'pixel-pet-model-gallery-favs-v1';

function loadFavs(): Set<string> {
  try {
    const raw = JSON.parse(localStorage.getItem(FAVS_STORAGE_KEY) || '[]');
    return new Set(Array.isArray(raw) ? raw : []);
  } catch {
    return new Set();
  }
}

function saveFavs(favs: Set<string>) {
  try {
    localStorage.setItem(FAVS_STORAGE_KEY, JSON.stringify([...favs]));
  } catch {
    // ignore
  }
}

const catalog: GalleryModelEntry[] = [...INITIAL_GALLERY_CATALOG];
const favs = loadFavs();
const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const assetCache = new Map<string, LoadedAsset>();
const inflightCache = new Map<string, Promise<LoadedAsset>>();
const snapshotCache = new Map<string, string>(); // key = `${id}|${mode}|${chibi}`

let activeCategory: GalleryCategoryId = 'jp_q_human';
let globalMode: RenderMode = 'native';
let globalChibi = 0.85;
let searchQuery = '';

// Single shared offscreen WebGL2 renderer for fast batch snapshots (zero WebGL context exhaustion!)
const SNAP_W = 300;
const SNAP_H = 360;
const snapRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
snapRenderer.setSize(SNAP_W, SNAP_H, false);
snapRenderer.setPixelRatio(1);
snapRenderer.outputColorSpace = THREE.SRGBColorSpace;
snapRenderer.toneMapping = THREE.ACESFilmicToneMapping;
snapRenderer.toneMappingExposure = 1.06;

const snapScene = new THREE.Scene();
snapScene.add(new THREE.HemisphereLight(0xf6fbff, 0x8ea39a, 1.5));
const snapSun = new THREE.DirectionalLight(0xfff7e8, 1.35);
snapSun.position.set(3.2, 6.5, 5.5);
snapScene.add(snapSun);
const snapFill = new THREE.DirectionalLight(0xdbeafe, 0.55);
snapFill.position.set(-4.0, 3.0, 4.0);
snapScene.add(snapFill);

const snapPed = new THREE.Mesh(
  new THREE.CylinderGeometry(0.86, 0.94, 0.08, 24),
  new THREE.MeshLambertMaterial({ color: 0xe2e8f0 }),
);
snapPed.position.y = -0.04;
snapScene.add(snapPed);

const snapCam = new THREE.PerspectiveCamera(34, SNAP_W / SNAP_H, 0.05, 50);

// Downscale canvas used to produce crisp pixel-art thumbnails in pixel_toon/splat/voxel modes
const pixelCanvas = document.createElement('canvas');
pixelCanvas.width = 100;
pixelCanvas.height = 120;
const pixelCtx = pixelCanvas.getContext('2d')!;
pixelCtx.imageSmoothingEnabled = false;

function relaxVrmArms(root: THREE.Object3D, version?: 'vrm0' | 'vrm1', isChibi = false) {
  if (!version) return;
  const lSign = version === 'vrm0' ? 1 : -1;
  const rSign = version === 'vrm0' ? -1 : 1;
  const angle = isChibi ? 0.84 : 1.12;
  let lArm: THREE.Object3D | undefined;
  let rArm: THREE.Object3D | undefined;
  root.traverse((obj) => {
    const n = (obj.name || '').toLowerCase();
    if (!lArm && /l_upperarm|leftupperarm|leftarm|upper_arm\.l|bip0*1[\s_]+l[\s_]+upperarm/.test(n)) lArm = obj;
    if (!rArm && /r_upperarm|rightupperarm|rightarm|upper_arm\.r|bip0*1[\s_]+r[\s_]+upperarm/.test(n)) rArm = obj;
  });
  if (lArm) lArm.rotation.z = lSign * angle;
  if (rArm) rArm.rotation.z = rSign * angle;
}

function prepareNormalizedModel(
  entry: GalleryModelEntry,
  asset: LoadedAsset,
  mode: RenderMode,
  chibi: number,
  clipName?: string,
): {
  root: THREE.Group;
  mixer: THREE.AnimationMixer | null;
  splats: DynamicModelPixelSplats3D | null;
  chibiRig: ReturnType<typeof createChibiRigController3D> | null;
  dispose: () => void;
} {
  const cloned = SkeletonUtils.clone(asset.scene);
  relaxVrmArms(cloned, entry.vrmVersion, entry.isNativeChibi);

  const wrapper = new THREE.Group();
  if (entry.faceOffsetY) cloned.rotation.y += entry.faceOffsetY;
  wrapper.add(cloned);
  wrapper.updateMatrixWorld(true);

  const box = computeActualWorldBounds3D(wrapper);
  const size = new THREE.Vector3();
  box.getSize(size);
  const targetH = 1.65;
  const maxSpan = 1.75;
  const scale = Math.min(targetH / Math.max(0.05, size.y), maxSpan / Math.max(0.05, size.x, size.z));
  cloned.scale.multiplyScalar(scale);
  wrapper.updateMatrixWorld(true);

  const box2 = computeActualWorldBounds3D(wrapper);
  const c2 = new THREE.Vector3();
  box2.getCenter(c2);
  cloned.position.x -= c2.x;
  cloned.position.z -= c2.z;
  cloned.position.y -= box2.min.y;
  wrapper.updateMatrixWorld(true);

  let mixer: THREE.AnimationMixer | null = null;
  if (asset.animations.length > 0) {
    mixer = new THREE.AnimationMixer(cloned);
    const clip =
      asset.animations.find((c) => c.name === clipName) ??
      asset.animations.find((c) => c.name === entry.defaultClip) ??
      asset.animations[0];
    mixer.clipAction(clip).play();
    mixer.update(0.25);
  }

  const chibiRig = createChibiRigController3D(wrapper, { isNativeChibi: entry.isNativeChibi });
  const effectiveChibi = chibi * (entry.chibiScale ?? 1.0);
  if (effectiveChibi > 0.01) {
    chibiRig.applyPostMixer(effectiveChibi);
    wrapper.updateMatrixWorld(true);
    // Re-ground feet flush onto y=0 after leg shortening / big-head deformation!
    const postBox = computeActualWorldBounds3D(wrapper);
    const postC = new THREE.Vector3();
    postBox.getCenter(postC);
    cloned.position.x -= postC.x;
    cloned.position.z -= postC.z;
    cloned.position.y -= postBox.min.y;
  }
  wrapper.updateMatrixWorld(true);

  let splats: DynamicModelPixelSplats3D | null = null;
  const container = new THREE.Group();

  if (mode === 'voxel') {
    const vox = voxelizeModel3D(wrapper, { resolution: 28 });
    vox.geometry.computeBoundingBox();
    const vb = vox.geometry.boundingBox;
    if (vb) vox.position.set(-(vb.min.x + vb.max.x) * 0.5, -vb.min.y, -(vb.min.z + vb.max.z) * 0.5);
    container.add(vox);
    return {
      root: container,
      mixer: null,
      splats: null,
      chibiRig: null,
      dispose: () => {
        vox.geometry.dispose();
        (vox.material as THREE.Material).dispose();
      },
    };
  }

  container.add(wrapper);
  if (mode === 'pixel_toon') {
    applySteppedToonPixelStyle3D(wrapper, 'buildings', {
      cartoonStrength: 1.0,
      outlineThickness: 0.014,
      outlineColor: 0x3b273c,
    });
  } else if (mode === 'splat_cloud') {
    splats = createDynamicModelPixelSplats3D(wrapper, {
      maxSplats: 2600,
      baseDiamRatio: 0.04,
      surfaceStyle: entry.category === 'creatures' ? 'fur' : 'fur',
      hideSourceMeshes: true,
      category: 'buildings',
      seed: 1337,
    });
    splats.setCartoonBoost(1.0);
    container.add(splats.splatMesh);
  }

  return {
    root: container,
    mixer,
    splats,
    chibiRig,
    dispose: () => {
      mixer?.stopAllAction();
      splats?.dispose();
    },
  };
}

function loadEntryAsset(entry: GalleryModelEntry): Promise<LoadedAsset> {
  const cached = assetCache.get(entry.id);
  if (cached) return Promise.resolve(cached);
  const inflight = inflightCache.get(entry.id);
  if (inflight) return inflight;
  const p = loader.loadAsync(entry.url).then((gltf) => {
    const asset: LoadedAsset = { scene: gltf.scene, animations: gltf.animations ?? [] };
    assetCache.set(entry.id, asset);
    inflightCache.delete(entry.id);
    return asset;
  });
  inflightCache.set(entry.id, p);
  return p;
}

async function renderEntrySnapshot(entry: GalleryModelEntry, mode: RenderMode, chibi: number): Promise<string> {
  const key = `${entry.id}|${mode}|${chibi.toFixed(2)}`;
  const cached = snapshotCache.get(key);
  if (cached) return cached;

  const asset = await loadEntryAsset(entry);
  const built = prepareNormalizedModel(entry, asset, mode, chibi);
  snapScene.add(built.root);
  built.root.updateMatrixWorld(true);

  const box = computeActualWorldBounds3D(built.root);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  const maxDim = Math.max(0.6, size.y * 1.05, size.x * 0.85, size.z * 0.95);
  const dist = maxDim * 2.12;
  snapCam.position.set(dist * 0.22, center.y + maxDim * 0.14, dist * 0.97);
  snapCam.lookAt(center.x, center.y, center.z);
  snapCam.updateMatrixWorld(true);

  if (built.splats) {
    built.splats.syncFromModel({ cameraPos: snapCam.position, timeSec: 0.4, forceDeform: true });
  }

  snapRenderer.render(snapScene, snapCam);

  let dataUrl: string;
  if (mode === 'pixel_toon' || mode === 'splat_cloud' || mode === 'voxel') {
    // Give the thumbnail the exact crisp low-res Art-Pixel feel!
    pixelCtx.clearRect(0, 0, pixelCanvas.width, pixelCanvas.height);
    pixelCtx.drawImage(snapRenderer.domElement, 0, 0, pixelCanvas.width, pixelCanvas.height);
    dataUrl = pixelCanvas.toDataURL('image/png');
  } else {
    dataUrl = snapRenderer.domElement.toDataURL('image/png');
  }

  snapScene.remove(built.root);
  built.dispose();
  snapshotCache.set(key, dataUrl);
  return dataUrl;
}

// Concurrency queue so batch rendering stays responsive and smooth
const renderQueue: { entry: GalleryModelEntry; cardEl: HTMLElement; gen: number }[] = [];
const queuedKeys = new Set<string>();
let activeWorkers = 0;
const MAX_CONCURRENCY = 2;
let renderGen = 0;
let doneCount = 0;
let totalVisible = 0;

const $ = <T extends HTMLElement>(s: string) => document.querySelector(s) as T;
const gridEl = $('#gallery-grid');
const tabsEl = $('#category-tabs');
const favCountEl = $('#fav-count');
const statusTextEl = $('#status-text');
const progressTextEl = $('#progress-text');

function updateProgress() {
  favCountEl.textContent = String(favs.size);
  progressTextEl.textContent =
    totalVisible > 0 ? `已渲染 ${Math.min(doneCount, totalVisible)} / ${totalVisible}` : '';
}

function enqueueCardRender(entry: GalleryModelEntry, cardEl: HTMLElement) {
  const key = `${renderGen}|${entry.id}|${globalMode}|${globalChibi.toFixed(2)}`;
  if (queuedKeys.has(key)) return;
  queuedKeys.add(key);
  renderQueue.push({ entry, cardEl, gen: renderGen });
  pumpQueue();
}

function pumpQueue() {
  while (activeWorkers < MAX_CONCURRENCY && renderQueue.length > 0) {
    const job = renderQueue.shift()!;
    if (job.gen !== renderGen) continue;
    activeWorkers++;
    const stateEl = job.cardEl.querySelector('.thumb-state') as HTMLElement | null;
    const imgEl = job.cardEl.querySelector('img') as HTMLImageElement | null;
    const wrapEl = job.cardEl.querySelector('.thumb-wrap') as HTMLElement | null;
    if (stateEl) {
      stateEl.classList.remove('is-error');
      stateEl.textContent = `渲染中… (${job.entry.approxSize ?? 'GLB'})`;
      stateEl.hidden = false;
    }

    renderEntrySnapshot(job.entry, globalMode, globalChibi)
      .then((url) => {
        if (job.gen !== renderGen) return;
        if (imgEl) imgEl.src = url;
        if (wrapEl) wrapEl.classList.toggle('is-pixel', globalMode !== 'native');
        if (stateEl) stateEl.hidden = true;
        doneCount++;
        updateProgress();
      })
      .catch((err) => {
        if (job.gen !== renderGen) return;
        console.warn('Model load failed:', job.entry.name, err);
        if (stateEl) {
          stateEl.classList.add('is-error');
          stateEl.textContent = '加载失败（点击重试）';
          stateEl.hidden = false;
        }
      })
      .finally(() => {
        activeWorkers--;
        pumpQueue();
      });
  }
}

const intersectionObserver = new IntersectionObserver(
  (entries) => {
    for (const io of entries) {
      if (!io.isIntersecting) continue;
      const el = io.target as HTMLElement;
      const id = el.dataset.modelId;
      const model = catalog.find((m) => m.id === id);
      if (model) {
        intersectionObserver.unobserve(el);
        enqueueCardRender(model, el);
      }
    }
  },
  { rootMargin: '220px 0px' },
);

function getFilteredCatalog(): GalleryModelEntry[] {
  const q = searchQuery.trim().toLowerCase();
  return catalog.filter((m) => {
    if (activeCategory === 'favs' && !favs.has(m.id)) return false;
    if (activeCategory !== 'all' && activeCategory !== 'favs' && m.category !== activeCategory) return false;
    if (q && !`${m.name} ${m.tags} ${m.source}`.toLowerCase().includes(q)) return false;
    return true;
  });
}

function renderTabs() {
  tabsEl.innerHTML = '';
  for (const cat of GALLERY_CATEGORIES) {
    const count =
      cat.id === 'all'
        ? catalog.length
        : cat.id === 'favs'
          ? favs.size
          : catalog.filter((m) => m.category === cat.id).length;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `tab ${activeCategory === cat.id ? 'active' : ''}`;
    btn.textContent = `${cat.label} (${count})`;
    btn.addEventListener('click', () => {
      activeCategory = cat.id;
      renderTabs();
      renderGrid();
    });
    tabsEl.appendChild(btn);
  }
}

function renderGrid() {
  renderGen++;
  renderQueue.length = 0;
  queuedKeys.clear();
  intersectionObserver.disconnect();

  const items = getFilteredCatalog();
  totalVisible = items.length;
  doneCount = 0;
  gridEl.innerHTML = '';

  if (items.length === 0) {
    gridEl.innerHTML =
      '<div style="grid-column:1/-1;padding:40px;text-align:center;color:#94a3b8;font-size:14px;">当前分类下没有模型。你可以切换分类，或直接拖入本地 .glb / .vrm 文件！</div>';
    updateProgress();
    return;
  }

  for (const entry of items) {
    const card = document.createElement('article');
    card.className = `card ${favs.has(entry.id) ? 'is-fav' : ''}`;
    card.dataset.modelId = entry.id;

    const snapKey = `${entry.id}|${globalMode}|${globalChibi.toFixed(2)}`;
    const existingSnap = snapshotCache.get(snapKey);

    card.innerHTML = `
      <div class="thumb-wrap ${globalMode !== 'native' ? 'is-pixel' : ''}">
        <img alt="${entry.name}" ${existingSnap ? `src="${existingSnap}"` : ''} />
        <div class="thumb-state" ${existingSnap ? 'hidden' : ''}>等待渲染…</div>
        <span class="thumb-badge">${entry.source}</span>
        <button type="button" class="fav-pill ${favs.has(entry.id) ? 'active' : ''}" title="收藏 / 选中">${favs.has(entry.id) ? '❤️' : '🤍'}</button>
      </div>
      <div class="card-body">
        <div class="card-title-row">
          <span class="card-title" title="${entry.name}">${entry.name}</span>
          <span class="card-size">${entry.approxSize ?? ''}</span>
        </div>
        <div class="card-meta" title="${entry.tags}">${entry.tags}</div>
        <div class="card-actions">
          <button type="button" class="act-inspect">🔍 360° 细看</button>
          <button type="button" class="act-fav">${favs.has(entry.id) ? '已选 ✓' : '❤️ 选这个'}</button>
        </div>
      </div>
    `;

    const toggleFav = (e: Event) => {
      e.stopPropagation();
      if (favs.has(entry.id)) favs.delete(entry.id);
      else favs.add(entry.id);
      saveFavs(favs);
      const isFav = favs.has(entry.id);
      card.classList.toggle('is-fav', isFav);
      const fp = card.querySelector('.fav-pill') as HTMLElement;
      fp.classList.toggle('active', isFav);
      fp.textContent = isFav ? '❤️' : '🤍';
      const ab = card.querySelector('.act-fav') as HTMLElement;
      ab.textContent = isFav ? '已选 ✓' : '❤️ 选这个';
      renderTabs();
      updateProgress();
    };

    card.querySelector('.fav-pill')!.addEventListener('click', toggleFav);
    card.querySelector('.act-fav')!.addEventListener('click', toggleFav);
    card.querySelector('.act-inspect')!.addEventListener('click', () => openInspectModal(entry));
    card.querySelector('.thumb-wrap')!.addEventListener('click', () => {
      const st = card.querySelector('.thumb-state') as HTMLElement;
      if (st.classList.contains('is-error')) {
        enqueueCardRender(entry, card);
      } else {
        openInspectModal(entry);
      }
    });

    gridEl.appendChild(card);

    if (existingSnap) {
      doneCount++;
    } else {
      intersectionObserver.observe(card);
    }
  }
  updateProgress();
}

// ===== Interactive 360° Modal Inspector =====
const modalEl = $('#inspect-modal');
const modalStageEl = $('#modal-stage');
const modalTitleEl = $('#modal-title');
const modalMetaEl = $('#modal-meta');
const modalFavBtn = $('#modal-fav-btn');
const modalDlLink = $('#modal-dl-link') as HTMLAnchorElement;
const modalChibiInput = $('#modal-chibi') as HTMLInputElement;
const modalClipsEl = $('#modal-clips');
const modalSpinBtn = $('#modal-spin');

let modalRenderer: THREE.WebGLRenderer | null = null;
let modalScene: THREE.Scene | null = null;
let modalCam: THREE.PerspectiveCamera | null = null;
let modalControls: OrbitControls | null = null;
let modalRaf = 0;
let modalEntry: GalleryModelEntry | null = null;
let modalMode: RenderMode = 'native';
let modalChibi = 0;
let modalSpin = true;
let modalClipName = '';
let modalBuilt: ReturnType<typeof prepareNormalizedModel> | null = null;

function ensureModalRenderer() {
  if (modalRenderer) return;
  modalRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  modalRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  modalRenderer.outputColorSpace = THREE.SRGBColorSpace;
  modalRenderer.toneMapping = THREE.ACESFilmicToneMapping;
  modalRenderer.toneMappingExposure = 1.06;
  modalStageEl.appendChild(modalRenderer.domElement);

  modalScene = new THREE.Scene();
  modalScene.add(new THREE.HemisphereLight(0xf6fbff, 0x8ea39a, 1.55));
  const sun = new THREE.DirectionalLight(0xfff7e8, 1.4);
  sun.position.set(3.2, 7.0, 6.0);
  modalScene.add(sun);
  const fill = new THREE.DirectionalLight(0xdbeafe, 0.58);
  fill.position.set(-4.5, 3.0, 4.5);
  modalScene.add(fill);
  const ped = new THREE.Mesh(
    new THREE.CylinderGeometry(1.05, 1.15, 0.12, 28),
    new THREE.MeshLambertMaterial({ color: 0xe2e8f0 }),
  );
  ped.position.y = -0.06;
  modalScene.add(ped);

  modalCam = new THREE.PerspectiveCamera(38, 1, 0.05, 80);
  modalControls = new OrbitControls(modalCam, modalRenderer.domElement);
  modalControls.enableDamping = true;
  modalControls.dampingFactor = 0.08;
  modalControls.minDistance = 1.2;
  modalControls.maxDistance = 12;

  new ResizeObserver(() => {
    if (!modalRenderer || !modalCam) return;
    const w = modalStageEl.clientWidth;
    const h = modalStageEl.clientHeight;
    if (w && h) {
      modalRenderer.setSize(w, h, false);
      modalCam.aspect = w / h;
      modalCam.updateProjectionMatrix();
    }
  }).observe(modalStageEl);
}

async function rebuildModalModel() {
  if (!modalEntry || !modalScene || !modalCam || !modalControls) return;
  if (modalBuilt) {
    modalScene.remove(modalBuilt.root);
    modalBuilt.dispose();
    modalBuilt = null;
  }
  const asset = await loadEntryAsset(modalEntry);
  if (!modalEntry) return;
  modalBuilt = prepareNormalizedModel(modalEntry, asset, modalMode, modalChibi, modalClipName);
  modalScene.add(modalBuilt.root);

  const box = computeActualWorldBounds3D(modalBuilt.root);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  const maxDim = Math.max(0.7, size.y, size.x * 1.1, size.z * 1.1);
  modalControls.target.copy(center);
  modalCam.position.set(center.x + maxDim * 0.4, center.y + maxDim * 0.2, center.z + maxDim * 2.15);
  modalControls.update();

  modalClipsEl.innerHTML = '';
  for (const c of asset.animations.slice(0, 8)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = c.name;
    b.className = (modalClipName || modalEntry.defaultClip || asset.animations[0]?.name) === c.name ? 'active' : '';
    b.addEventListener('click', () => {
      modalClipName = c.name;
      void rebuildModalModel();
    });
    modalClipsEl.appendChild(b);
  }
}

function syncModalFavUi() {
  if (!modalEntry) return;
  const isFav = favs.has(modalEntry.id);
  modalFavBtn.textContent = isFav ? '❤️ 已收藏' : '🤍 收藏';
}

function openInspectModal(entry: GalleryModelEntry) {
  ensureModalRenderer();
  modalEntry = entry;
  modalMode = globalMode;
  modalChibi = globalChibi;
  modalClipName = entry.defaultClip ?? '';
  modalTitleEl.textContent = entry.name;
  modalMetaEl.textContent = `${entry.source} · ${entry.tags} ${entry.approxSize ? `· ${entry.approxSize}` : ''}`;
  modalDlLink.href = entry.url;
  modalChibiInput.value = modalChibi.toFixed(2);
  syncModalFavUi();

  document.querySelectorAll('#modal-mode-seg button').forEach((b) => {
    b.classList.toggle('active', (b as HTMLElement).dataset.mode === modalMode);
  });

  modalEl.hidden = false;
  void rebuildModalModel();

  let prev = performance.now();
  const loop = (now: number) => {
    modalRaf = requestAnimationFrame(loop);
    const dt = Math.min(0.06, (now - prev) / 1000);
    prev = now;
    if (modalBuilt) {
      if (modalSpin) modalBuilt.root.rotation.y += dt * 0.55;
      modalBuilt.mixer?.update(dt);
      const effModalChibi = modalChibi * (modalEntry?.chibiScale ?? 1.0);
      modalBuilt.chibiRig?.applyPostMixer(effModalChibi);
      if (modalBuilt.splats && modalCam) {
        modalBuilt.splats.syncFromModel({
          cameraPos: modalCam.position,
          timeSec: now * 0.001,
          forceDeform: true,
        });
      }
    }
    modalControls?.update();
    if (modalRenderer && modalScene && modalCam) {
      modalRenderer.render(modalScene, modalCam);
    }
  };
  cancelAnimationFrame(modalRaf);
  modalRaf = requestAnimationFrame(loop);
}

function closeInspectModal() {
  cancelAnimationFrame(modalRaf);
  modalEl.hidden = true;
  if (modalBuilt && modalScene) {
    modalScene.remove(modalBuilt.root);
    modalBuilt.dispose();
    modalBuilt = null;
  }
  modalEntry = null;
}

$('#modal-close').addEventListener('click', closeInspectModal);
modalEl.addEventListener('click', (e) => {
  if (e.target === modalEl) closeInspectModal();
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !modalEl.hidden) closeInspectModal();
});
modalFavBtn.addEventListener('click', () => {
  if (!modalEntry) return;
  if (favs.has(modalEntry.id)) favs.delete(modalEntry.id);
  else favs.add(modalEntry.id);
  saveFavs(favs);
  syncModalFavUi();
  renderTabs();
  renderGrid();
});
modalSpinBtn.addEventListener('click', () => {
  modalSpin = !modalSpin;
  modalSpinBtn.classList.toggle('active', modalSpin);
  modalSpinBtn.textContent = modalSpin ? '🔄 自动旋转' : '⏸ 已暂停';
});
modalChibiInput.addEventListener('input', () => {
  modalChibi = Number(modalChibiInput.value);
});
modalChibiInput.addEventListener('change', () => {
  modalChibi = Number(modalChibiInput.value);
  void rebuildModalModel();
});
document.querySelectorAll('#modal-mode-seg button').forEach((btn) => {
  btn.addEventListener('click', () => {
    modalMode = ((btn as HTMLElement).dataset.mode as RenderMode) ?? 'native';
    document.querySelectorAll('#modal-mode-seg button').forEach((b) =>
      b.classList.toggle('active', (b as HTMLElement).dataset.mode === modalMode),
    );
    void rebuildModalModel();
  });
});

// ===== Global Controls =====
document.querySelectorAll('#render-mode-seg button').forEach((btn) => {
  btn.addEventListener('click', () => {
    globalMode = ((btn as HTMLElement).dataset.mode as RenderMode) ?? 'native';
    document.querySelectorAll('#render-mode-seg button').forEach((b) =>
      b.classList.toggle('active', (b as HTMLElement).dataset.mode === globalMode),
    );
    renderGrid();
  });
});

const globalChibiInput = $('#global-chibi') as HTMLInputElement;
const globalChibiVal = $('#global-chibi-val');
globalChibiInput.addEventListener('input', () => {
  globalChibi = Number(globalChibiInput.value);
  globalChibiVal.textContent = `${Math.round(globalChibi * 100)}%`;
});
globalChibiInput.addEventListener('change', () => {
  renderGrid();
});

($('#search-input') as HTMLInputElement).addEventListener('input', (e) => {
  searchQuery = (e.target as HTMLInputElement).value;
  renderGrid();
});

$('#btn-render-all').addEventListener('click', () => {
  const cards = gridEl.querySelectorAll<HTMLElement>('.card');
  cards.forEach((card) => {
    const id = card.dataset.modelId;
    const entry = catalog.find((m) => m.id === id);
    if (entry) enqueueCardRender(entry, card);
  });
  statusTextEl.textContent = `已把当前分类全部 ${cards.length} 个模型加入批量渲染队列…`;
});

$('#btn-copy-favs').addEventListener('click', async () => {
  const picked = catalog.filter((m) => favs.has(m.id));
  if (picked.length === 0) {
    statusTextEl.textContent = '你还没有收藏任何模型，先点卡片右上角的 🤍 标记心仪模型吧！';
    return;
  }
  const text = picked.map((m) => `- ${m.name} (${m.source}): ${m.url}`).join('\n');
  try {
    await navigator.clipboard.writeText(text);
    statusTextEl.textContent = `已复制 ${picked.length} 个收藏模型清单到剪贴板，直接发给我就好！`;
  } catch {
    window.prompt('复制下面你选中的模型清单：', text);
  }
});

// ===== Local Drag & Drop Batch Import =====
function importLocalFiles(files: FileList | File[]) {
  let added = 0;
  for (const file of Array.from(files)) {
    if (!/\.(glb|gltf|vrm)$/i.test(file.name)) continue;
    const blobUrl = URL.createObjectURL(file);
    const isVrm = /\.vrm$/i.test(file.name);
    catalog.unshift({
      id: `local_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: file.name.replace(/\.(glb|gltf|vrm)$/i, ''),
      category: 'local',
      source: '本地导入',
      tags: isVrm ? '本地 VRM 模型' : '本地 GLB 模型',
      url: blobUrl,
      approxSize: `${(file.size / 1024 / 1024).toFixed(1)} MB`,
      vrmVersion: isVrm ? 'vrm0' : undefined,
      faceOffsetY: isVrm ? Math.PI : 0,
    });
    added++;
  }
  if (added > 0) {
    activeCategory = 'local';
    renderTabs();
    renderGrid();
    statusTextEl.textContent = `已导入 ${added} 个本地模型，正在批量渲染缩略图…`;
  }
}

($('#local-file-input') as HTMLInputElement).addEventListener('change', (e) => {
  const input = e.target as HTMLInputElement;
  if (input.files?.length) importLocalFiles(input.files);
  input.value = '';
});

const dropOverlay = $('#drop-overlay');
let dragDepth = 0;
window.addEventListener('dragenter', (e) => {
  e.preventDefault();
  dragDepth++;
  dropOverlay.hidden = false;
});
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('dragleave', () => {
  dragDepth = Math.max(0, dragDepth - 1);
  if (dragDepth === 0) dropOverlay.hidden = true;
});
window.addEventListener('drop', (e) => {
  e.preventDefault();
  dragDepth = 0;
  dropOverlay.hidden = true;
  if (e.dataTransfer?.files?.length) importLocalFiles(e.dataTransfer.files);
});

renderTabs();
renderGrid();
