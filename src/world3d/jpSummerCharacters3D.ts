import * as THREE from 'three';

export type JpHairStyleId = 'bob' | 'ponytail' | 'twintails' | 'long' | 'short';
export type JpOutfitStyleId = 'sailor' | 'sundress' | 'yukata' | 'summer_tee' | 'overalls';
export type JpHatStyleId = 'straw_hat' | 'ribbon' | 'cap' | 'hairpin' | 'none';
export type JpFaceExpressionId = 'smile' | 'happy' | 'wink' | 'surprised';

export interface JpSummerCharacterConfig {
  /** 0.68 (4.2-head light anime) .. 1.32 (2.0-head cute SD chibi) */
  headScale: number;
  /** 0.80 (petite SD) .. 1.26 (tall teen/adult) */
  heightScale: number;
  /** 0.84 (slender) .. 1.18 (broad/athletic) */
  shoulderWidth: number;
  hairStyle: JpHairStyleId;
  outfitStyle: JpOutfitStyleId;
  hatStyle: JpHatStyleId;
  expression: JpFaceExpressionId;
  hairColor: number;
  eyeColor: number;
  skinColor: number;
  topColor: number;
  bottomColor: number;
  accentColor: number;
  hasBackpack: boolean;
}

export interface JpSummerPreset {
  id: string;
  label: string;
  desc: string;
  config: JpSummerCharacterConfig;
}

export const JP_SUMMER_PRESETS: readonly JpSummerPreset[] = [
  {
    id: 'sd_sailor',
    label: '🌻 2.2头身 · 夏日水手服',
    desc: '经典日系像素 RPG 2.2头身 SD 比例，草帽 + 高马尾 + 清爽水手服',
    config: {
      headScale: 1.12,
      heightScale: 0.94,
      shoulderWidth: 0.96,
      hairStyle: 'ponytail',
      outfitStyle: 'sailor',
      hatStyle: 'straw_hat',
      expression: 'smile',
      hairColor: 0x3b2c38,
      eyeColor: 0x3b82f6,
      skinColor: 0xffe6d4,
      topColor: 0xfffaf2,
      bottomColor: 0x355c96,
      accentColor: 0xe84a5f,
      hasBackpack: false,
    },
  },
  {
    id: 'anime_yukata',
    label: '🎐 3.8头身 · 夏祭浴衣',
    desc: '日系轻比例 3.8头身，长直发 + 夏日祭浴衣 + 蝴蝶结发带',
    config: {
      headScale: 0.82,
      heightScale: 1.2,
      shoulderWidth: 0.94,
      hairStyle: 'long',
      outfitStyle: 'yukata',
      hatStyle: 'hairpin',
      expression: 'wink',
      hairColor: 0x4b3342,
      eyeColor: 0x9b6be8,
      skinColor: 0xffead9,
      topColor: 0xffd7e4,
      bottomColor: 0xf4a8c4,
      accentColor: 0xe6496b,
      hasBackpack: false,
    },
  },
  {
    id: 'sd_sundress',
    label: '🎀 2.4头身 · 田园连衣裙',
    desc: '软萌田园风，双马尾 + 蝴蝶结发带 + 奶油色连衣裙',
    config: {
      headScale: 1.06,
      heightScale: 0.98,
      shoulderWidth: 0.95,
      hairStyle: 'twintails',
      outfitStyle: 'sundress',
      hatStyle: 'ribbon',
      expression: 'happy',
      hairColor: 0xd18a47,
      eyeColor: 0x2fb6a4,
      skinColor: 0xffe7d5,
      topColor: 0xfff4d9,
      bottomColor: 0x9ed8b8,
      accentColor: 0xf06578,
      hasBackpack: false,
    },
  },
  {
    id: 'sd_boy',
    label: '🧢 2.2头身 · 乡间少年',
    desc: '经典夏日乡间少年主角，短发 + 草帽 + 白T短裤 + 冒险背包',
    config: {
      headScale: 1.1,
      heightScale: 0.94,
      shoulderWidth: 1.04,
      hairStyle: 'short',
      outfitStyle: 'summer_tee',
      hatStyle: 'straw_hat',
      expression: 'happy',
      hairColor: 0x2f2a38,
      eyeColor: 0x2f855a,
      skinColor: 0xfcdcc0,
      topColor: 0xfffdf7,
      bottomColor: 0x486b8f,
      accentColor: 0xef5350,
      hasBackpack: true,
    },
  },
];

export const JP_HAIR_COLORS: readonly { label: string; hex: number }[] = [
  { label: '黑茶', hex: 0x382a34 },
  { label: '栗棕', hex: 0x7c4a32 },
  { label: '奶油金', hex: 0xe6b663 },
  { label: '樱粉', hex: 0xf29cb8 },
  { label: '天蓝', hex: 0x5c9ce6 },
  { label: '薰衣紫', hex: 0x9575cd },
];

export const JP_OUTFIT_THEMES: readonly {
  id: string;
  label: string;
  top: number;
  bottom: number;
  accent: number;
  eye: number;
}[] = [
  { id: 'sailor_blue', label: '水手蓝', top: 0xfffaf2, bottom: 0x355c96, accent: 0xe84a5f, eye: 0x3b82f6 },
  { id: 'sakura', label: '樱花粉', top: 0xffe2ec, bottom: 0xe88ca8, accent: 0xd93f66, eye: 0xec4899 },
  { id: 'mint', label: '薄荷绿', top: 0xf7fff9, bottom: 0x48a885, accent: 0xf6ad55, eye: 0x2fb6a4 },
  { id: 'sunflower', label: '向日葵', top: 0xfffbe6, bottom: 0xd98a2b, accent: 0x3b82f6, eye: 0xd97706 },
  { id: 'crimson', label: '夏祭红', top: 0xfff5f5, bottom: 0xc93b4b, accent: 0xf6c445, eye: 0xe53e3e },
  { id: 'lavender', label: '星夜紫', top: 0xf8f5ff, bottom: 0x5f4b8b, accent: 0x63b3ed, eye: 0x8b5cf6 },
];

export interface JpSummerCharacterInstance {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
  applyProportions: (
    cfg: Pick<JpSummerCharacterConfig, 'headScale' | 'heightScale' | 'shoulderWidth'>,
  ) => void;
}

function hexToCss(hex: number): string {
  return `#${(hex & 0xffffff).toString(16).padStart(6, '0')}`;
}

function shadeHexCss(hex: number, mult: number): string {
  const r = Math.max(0, Math.min(255, Math.round(((hex >> 16) & 0xff) * mult)));
  const g = Math.max(0, Math.min(255, Math.round(((hex >> 8) & 0xff) * mult)));
  const b = Math.max(0, Math.min(255, Math.round((hex & 0xff) * mult)));
  return `rgb(${r},${g},${b})`;
}

/**
 * Sculpts a clean Japanese anime/SD head silhouette (soft round skull, cute cheeks, gentle anime chin).
 */
function createSculptedAnimeHeadGeo(radius = 0.35): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(radius, 24, 18);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const yn = v.y / radius;
    let sx = 1.04;
    let sz = 0.95;
    let dy = 0;
    let dz = 0;
    if (yn < -0.15) {
      const t = Math.min(1, (-0.15 - yn) / 0.85);
      sx = 1.04 - t * 0.27;
      sz = 0.95 - t * 0.15;
      if (v.z > 0) dz = t * 0.028 * radius;
      dy = -t * 0.038 * radius;
    } else if (yn < 0.15) {
      sx = 1.06;
    }
    pos.setXYZ(i, v.x * sx, v.y + dy, v.z * sz + dz);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Draws a crisp Japanese pixel-anime face onto an equirectangular texture (`u = 0.25` = front `+Z`).
 */
function createJpFaceTexture(cfg: JpSummerCharacterConfig): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = hexToCss(cfg.skinColor);
  ctx.fillRect(0, 0, c.width, c.height);

  const cx = 128;
  const eyeY = 145;
  const eyeSep = 28;
  const isShort = cfg.hairStyle === 'short';
  const eyeW = isShort ? 16 : 19.5;
  const eyeH = isShort ? 19 : 23.5;

  // Soft pastel blush cheeks
  for (const side of [-1, 1]) {
    const bx = cx + side * (eyeSep + 8);
    const by = eyeY + 19;
    const grad = ctx.createRadialGradient(bx, by, 2, bx, by, 14);
    grad.addColorStop(0, 'rgba(255, 132, 152, 0.54)');
    grad.addColorStop(1, 'rgba(255, 132, 152, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(bx, by, 15, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const side of [-1, 1]) {
    const ex = cx + side * eyeSep;
    const closedArc = cfg.expression === 'wink' || (cfg.expression === 'happy' && false);

    if (closedArc) {
      // Gentle happy crescent eyes (^ ^)
      ctx.strokeStyle = '#382534';
      ctx.lineWidth = 4.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(ex, eyeY + 7, eyeW * 0.68, Math.PI * 1.18, Math.PI * 1.82);
      ctx.stroke();
    } else {
      // White sclera
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(ex, eyeY + 2, eyeW * 0.72, eyeH * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();

      // Japanese two-tone luminous iris gradient
      const irisGrad = ctx.createLinearGradient(ex, eyeY - eyeH * 0.5, ex, eyeY + eyeH * 0.65);
      irisGrad.addColorStop(0, shadeHexCss(cfg.eyeColor, 0.4));
      irisGrad.addColorStop(0.55, hexToCss(cfg.eyeColor));
      irisGrad.addColorStop(1, shadeHexCss(cfg.eyeColor, 1.52));
      ctx.fillStyle = irisGrad;
      ctx.beginPath();
      ctx.ellipse(ex, eyeY + 1.5, eyeW * 0.56, eyeH * 0.58, 0, 0, Math.PI * 2);
      ctx.fill();

      // Soft dark pupil
      ctx.fillStyle = shadeHexCss(cfg.eyeColor, 0.24);
      ctx.beginPath();
      ctx.ellipse(ex, eyeY + 1, eyeW * 0.27, eyeH * 0.29, 0, 0, Math.PI * 2);
      ctx.fill();

      // Twin anime sparkle catchlights
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(ex - eyeW * 0.22, eyeY - eyeH * 0.22, 4.4, 4.9, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ex + eyeW * 0.22, eyeY + eyeH * 0.26, 2.3, 0, Math.PI * 2);
      ctx.fill();

      // Warm dark-plum eyelash arch
      ctx.strokeStyle = '#382534';
      ctx.lineWidth = isShort ? 3.8 : 4.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(ex, eyeY + 4, eyeW * 0.78, Math.PI * 1.14, Math.PI * 1.86);
      ctx.stroke();

      if (!isShort) {
        ctx.lineWidth = 3.0;
        ctx.beginPath();
        ctx.moveTo(ex + side * eyeW * 0.68, eyeY - 3);
        ctx.lineTo(ex + side * (eyeW * 0.88), eyeY - 6);
        ctx.stroke();
      }
    }

    // Gentle eyebrows tinted to hair color
    ctx.strokeStyle = shadeHexCss(cfg.hairColor, 0.82);
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(ex, eyeY - 12, eyeW * 0.54, Math.PI * 1.24, Math.PI * 1.76);
    ctx.stroke();
  }

  // Tiny anime nose dot
  ctx.fillStyle = shadeHexCss(cfg.skinColor, 0.82);
  ctx.beginPath();
  ctx.arc(cx, eyeY + 18, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Expression-matched mouth
  ctx.strokeStyle = '#c4606e';
  ctx.fillStyle = '#f28b9b';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  if (cfg.expression === 'happy') {
    ctx.beginPath();
    ctx.arc(cx, eyeY + 23, 8.5, 0.08 * Math.PI, 0.92 * Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (cfg.expression === 'surprised') {
    ctx.beginPath();
    ctx.ellipse(cx, eyeY + 28, 4.5, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(cx, eyeY + 23, 7.5, Math.PI * 0.16, Math.PI * 0.84);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function makeMat(hex: number, roughness = 0.76): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: hex,
    roughness,
    metalness: 0.02,
  });
}

function addMesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  opts?: {
    rx?: number;
    ry?: number;
    rz?: number;
    sx?: number;
    sy?: number;
    sz?: number;
    name?: string;
    noOutline?: boolean;
  },
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (opts?.rx) m.rotation.x = opts.rx;
  if (opts?.ry) m.rotation.y = opts.ry;
  if (opts?.rz) m.rotation.z = opts.rz;
  if (opts?.sx !== undefined || opts?.sy !== undefined || opts?.sz !== undefined) {
    m.scale.set(opts.sx ?? 1, opts.sy ?? 1, opts.sz ?? 1);
  }
  if (opts?.name) m.name = opts.name;
  if (opts?.noOutline) m.userData.noCartoonOutline = true;
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/**
 * Builds a wholesome, fully clothed, richly configurable Japanese Summer Pixel-Anime 3D character
 * (`🌻 日系夏日可配置角色`) supporting 2.0-head SD to 4.2-head anime proportions, 5 hairstyles,
 * 5 summer outfits (including Sailor Uniform, Sundress, Yukata, Summer Tee, Overalls),
 * 4 expressions, 5 accessories, backpack toggle, and smooth real-time proportion sliders!
 */
export function createJpSummerCharacter3D(cfg: JpSummerCharacterConfig): JpSummerCharacterInstance {
  const root = new THREE.Group();
  root.name = 'JpSummerCharacterRoot';

  const skinMat = makeMat(cfg.skinColor, 0.8);
  const hairMat = makeMat(cfg.hairColor, 0.7);
  const topMat = makeMat(cfg.topColor, 0.78);
  const bottomMat = makeMat(cfg.bottomColor, 0.78);
  const accentMat = makeMat(cfg.accentColor, 0.65);
  const whiteMat = makeMat(0xffffff, 0.72);
  const shoeMat = makeMat(cfg.outfitStyle === 'yukata' ? 0xb57b4c : cfg.outfitStyle === 'sailor' ? 0x3d2b30 : 0xd8576b, 0.68);
  const strawMat = makeMat(0xf2cf78, 0.82);
  const packMat = makeMat(0x2fb6a4, 0.74);

  const faceTex = createJpFaceTexture(cfg);
  const faceMat = new THREE.MeshStandardMaterial({
    color: faceTex ? 0xffffff : cfg.skinColor,
    map: faceTex,
    roughness: 0.8,
    metalness: 0.0,
  });

  const pelvis = new THREE.Group();
  pelvis.name = 'PelvisJoint';
  pelvis.position.set(0, 0.61, 0);
  root.add(pelvis);

  const hipsMesh = addMesh(
    pelvis,
    new THREE.SphereGeometry(0.185, 16, 12),
    cfg.outfitStyle === 'sundress' || cfg.outfitStyle === 'yukata' ? topMat : bottomMat,
    0,
    0.02,
    0,
    { sx: 1.05, sy: 0.82, sz: 0.92 },
  );

  const lowerGarmentGroup = new THREE.Group();
  lowerGarmentGroup.name = 'LowerGarmentGroup';
  pelvis.add(lowerGarmentGroup);

  if (cfg.outfitStyle === 'sailor') {
    addMesh(lowerGarmentGroup, new THREE.CylinderGeometry(0.185, 0.305, 0.34, 16), bottomMat, 0, -0.08, 0);
    addMesh(lowerGarmentGroup, new THREE.CylinderGeometry(0.285, 0.3, 0.032, 16), whiteMat, 0, -0.215, 0, {
      noOutline: true,
    });
  } else if (cfg.outfitStyle === 'sundress') {
    addMesh(lowerGarmentGroup, new THREE.CylinderGeometry(0.17, 0.345, 0.44, 18), bottomMat, 0, -0.12, 0);
    addMesh(lowerGarmentGroup, new THREE.TorusGeometry(0.175, 0.026, 8, 18), accentMat, 0, 0.08, 0, {
      rx: Math.PI / 2,
      noOutline: true,
    });
    addMesh(lowerGarmentGroup, new THREE.SphereGeometry(0.052, 8, 6), accentMat, 0, 0.075, -0.19, {
      sx: 1.75,
      sy: 0.85,
      sz: 0.62,
      noOutline: true,
    });
  } else if (cfg.outfitStyle === 'yukata') {
    // Graceful traditional Japanese summer festival yukata skirt + wide patterned obi sash & back bow!
    addMesh(lowerGarmentGroup, new THREE.CylinderGeometry(0.185, 0.255, 0.56, 18), topMat, 0, -0.18, 0);
    addMesh(lowerGarmentGroup, new THREE.CylinderGeometry(0.242, 0.256, 0.06, 18), bottomMat, 0, -0.43, 0, {
      noOutline: true,
    });
    // Wide summer obi sash around waist
    addMesh(lowerGarmentGroup, new THREE.CylinderGeometry(0.195, 0.198, 0.15, 18), accentMat, 0, 0.11, 0, {
      noOutline: true,
    });
    addMesh(lowerGarmentGroup, new THREE.BoxGeometry(0.26, 0.16, 0.08), accentMat, 0, 0.11, -0.2, {
      noOutline: true,
    });
  } else if (cfg.outfitStyle === 'overalls') {
    addMesh(lowerGarmentGroup, new THREE.CylinderGeometry(0.195, 0.27, 0.28, 16), bottomMat, 0, -0.06, 0);
  }

  // Articulated Slender Legs
  const legs: THREE.Group[] = [];
  for (const side of [-1, 1] as const) {
    const leg = new THREE.Group();
    leg.name = side < 0 ? 'LegL' : 'LegR';
    leg.position.set(side * 0.1, -0.04, 0);
    pelvis.add(leg);
    legs.push(leg);

    if (cfg.outfitStyle === 'summer_tee') {
      addMesh(leg, new THREE.CylinderGeometry(0.095, 0.092, 0.19, 12), bottomMat, 0, -0.08, 0);
    }
    addMesh(leg, new THREE.CylinderGeometry(0.07, 0.055, 0.44, 12), skinMat, 0, -0.24, 0);
    if (cfg.outfitStyle !== 'yukata') {
      addMesh(leg, new THREE.CylinderGeometry(0.059, 0.057, 0.12, 12), whiteMat, 0, -0.46, 0, {
        noOutline: true,
      });
    }
    if (cfg.outfitStyle === 'yukata') {
      // Cute wooden summer geta sandals with colored strap
      addMesh(leg, new THREE.BoxGeometry(0.125, 0.055, 0.21), shoeMat, 0, -0.555, 0.025);
      addMesh(leg, new THREE.TorusGeometry(0.042, 0.015, 6, 10, Math.PI), accentMat, 0, -0.525, 0.05, {
        noOutline: true,
      });
    } else {
      addMesh(leg, new THREE.SphereGeometry(0.08, 12, 10), shoeMat, 0, -0.54, 0.03, {
        sx: 0.86,
        sy: 0.62,
        sz: 1.36,
      });
      addMesh(leg, new THREE.BoxGeometry(0.132, 0.035, 0.2), whiteMat, 0, -0.575, 0.03, {
        noOutline: true,
      });
    }
  }

  // Articulated Torso (fully clothed!)
  const torso = new THREE.Group();
  torso.name = 'TorsoJoint';
  torso.position.set(0, 0.08, 0);
  pelvis.add(torso);

  addMesh(torso, new THREE.CylinderGeometry(0.158, 0.145, 0.22, 14), topMat, 0, 0.11, 0, {
    sx: 1.05,
    sz: 0.85,
  });
  addMesh(torso, new THREE.CylinderGeometry(0.175, 0.158, 0.22, 14), topMat, 0, 0.3, 0, {
    sx: 1.04,
    sz: 0.86,
  });
  addMesh(torso, new THREE.SphereGeometry(0.172, 14, 10), topMat, 0, 0.39, 0, {
    sx: 1.05,
    sy: 0.56,
    sz: 0.84,
  });

  // Outfit collar & front details
  if (cfg.outfitStyle === 'sailor') {
    addMesh(torso, new THREE.BoxGeometry(0.32, 0.16, 0.05), bottomMat, 0, 0.36, -0.145, { rx: 0.12 });
    addMesh(torso, new THREE.TorusGeometry(0.14, 0.036, 8, 16), bottomMat, 0, 0.425, 0.01, {
      rx: Math.PI / 2,
    });
    addMesh(torso, new THREE.SphereGeometry(0.036, 8, 6), accentMat, 0, 0.34, 0.16, {
      sx: 1.35,
      noOutline: true,
    });
    addMesh(torso, new THREE.BoxGeometry(0.042, 0.12, 0.02), accentMat, -0.025, 0.265, 0.168, {
      rz: 0.18,
      noOutline: true,
    });
    addMesh(torso, new THREE.BoxGeometry(0.042, 0.12, 0.02), accentMat, 0.025, 0.265, 0.168, {
      rz: -0.18,
      noOutline: true,
    });
  } else if (cfg.outfitStyle === 'yukata') {
    // Classic overlapped kimono/yukata V collar!
    addMesh(torso, new THREE.BoxGeometry(0.05, 0.22, 0.04), whiteMat, -0.045, 0.34, 0.145, {
      rz: -0.45,
      noOutline: true,
    });
    addMesh(torso, new THREE.BoxGeometry(0.05, 0.22, 0.04), whiteMat, 0.045, 0.34, 0.148, {
      rz: 0.45,
      noOutline: true,
    });
  } else if (cfg.outfitStyle === 'overalls') {
    addMesh(torso, new THREE.BoxGeometry(0.22, 0.24, 0.045), bottomMat, 0, 0.22, 0.138, { noOutline: true });
    for (const side of [-1, 1] as const) {
      addMesh(torso, new THREE.BoxGeometry(0.045, 0.22, 0.22), bottomMat, side * 0.095, 0.35, 0, {
        noOutline: true,
      });
      addMesh(torso, new THREE.SphereGeometry(0.02, 8, 6), strawMat, side * 0.08, 0.31, 0.164, {
        noOutline: true,
      });
    }
  } else if (cfg.outfitStyle === 'sundress') {
    addMesh(torso, new THREE.TorusGeometry(0.125, 0.028, 8, 16), whiteMat, 0, 0.42, 0.01, {
      rx: Math.PI / 2,
      noOutline: true,
    });
    addMesh(torso, new THREE.SphereGeometry(0.03, 8, 6), accentMat, 0, 0.355, 0.16, {
      sx: 1.5,
      noOutline: true,
    });
  } else {
    addMesh(torso, new THREE.TorusGeometry(0.118, 0.024, 8, 16), accentMat, 0, 0.425, 0.01, {
      rx: Math.PI / 2,
      noOutline: true,
    });
  }

  // Optional Adventure Backpack
  if (cfg.hasBackpack) {
    const bp = new THREE.Group();
    bp.position.set(0, 0.22, -0.2);
    torso.add(bp);
    addMesh(bp, new THREE.BoxGeometry(0.28, 0.32, 0.16), packMat, 0, 0, -0.02);
    addMesh(bp, new THREE.BoxGeometry(0.24, 0.11, 0.05), strawMat, 0, -0.06, -0.1, { noOutline: true });
  }

  // Neck
  addMesh(torso, new THREE.CylinderGeometry(0.068, 0.075, 0.12, 12), skinMat, 0, 0.47, 0);

  // Articulated Arms (with wide kimono sleeves for Yukata!)
  const armJoints: THREE.Group[] = [];
  for (const side of [-1, 1] as const) {
    const arm = new THREE.Group();
    arm.name = side < 0 ? 'ArmL' : 'ArmR';
    arm.position.set(side * 0.21, 0.38, 0);
    arm.rotation.z = side * 0.18;
    torso.add(arm);
    armJoints.push(arm);

    if (cfg.outfitStyle === 'yukata') {
      // Flowing traditional yukata wide sleeve
      addMesh(arm, new THREE.BoxGeometry(0.13, 0.28, 0.16), topMat, side * 0.025, -0.14, 0);
    } else {
      addMesh(arm, new THREE.SphereGeometry(0.088, 12, 10), topMat, side * 0.01, -0.04, 0, { sy: 1.15 });
    }
    addMesh(arm, new THREE.CylinderGeometry(0.052, 0.045, 0.31, 10), skinMat, side * 0.015, -0.22, 0.01);
    addMesh(arm, new THREE.SphereGeometry(0.056, 10, 8), skinMat, side * 0.015, -0.39, 0.015, { sy: 1.08 });
  }

  // Sculpted Japanese Anime Head + Layered Hair + Accessories
  const head = new THREE.Group();
  head.name = 'HeadJoint';
  head.userData.chibiHeadJoint = true;
  head.position.set(0, 0.51, 0);
  torso.add(head);

  addMesh(head, createSculptedAnimeHeadGeo(0.35), faceMat, 0, 0.32, 0, { name: 'JpAnimeFaceHead' });
  addMesh(head, new THREE.SphereGeometry(0.062, 10, 8), skinMat, -0.355, 0.28, -0.02, { sz: 0.58 });
  addMesh(head, new THREE.SphereGeometry(0.062, 10, 8), skinMat, 0.355, 0.28, -0.02, { sz: 0.58 });

  const hairGroup = new THREE.Group();
  hairGroup.name = 'HairGroup';
  head.add(hairGroup);

  addMesh(
    hairGroup,
    new THREE.SphereGeometry(0.378, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat,
    0,
    0.345,
    -0.02,
    { sx: 1.05, sy: 1.0, sz: 0.99 },
  );
  addMesh(
    hairGroup,
    new THREE.SphereGeometry(0.376, 18, 14, Math.PI * 0.96, Math.PI * 1.08, Math.PI * 0.16, Math.PI * 0.72),
    hairMat,
    0,
    0.33,
    -0.025,
    { sx: 1.05, sz: 0.99 },
  );

  // Layered Japanese Front Bangs
  const bangSpecs: readonly [number, number, number, number, number][] =
    cfg.hairStyle === 'short'
      ? [
          [-0.21, 0.43, 0.28, 0.35, 0.18],
          [-0.08, 0.46, 0.33, 0.14, 0.22],
          [0.06, 0.46, 0.335, -0.1, 0.21],
          [0.2, 0.43, 0.28, -0.32, 0.18],
        ]
      : [
          [-0.24, 0.42, 0.26, 0.3, 0.24],
          [-0.12, 0.45, 0.32, 0.1, 0.25],
          [0.0, 0.46, 0.335, -0.02, 0.24],
          [0.12, 0.45, 0.32, -0.12, 0.25],
          [0.24, 0.42, 0.26, -0.3, 0.24],
        ];
  for (const [bx, by, bz, rz, h] of bangSpecs) {
    addMesh(hairGroup, new THREE.ConeGeometry(0.075, h, 8), hairMat, bx, by, bz, {
      rx: Math.PI * 0.92,
      rz,
      sz: 0.55,
    });
  }

  if (cfg.hairStyle !== 'short') {
    const lockLen = cfg.hairStyle === 'long' ? 0.54 : 0.38;
    for (const side of [-1, 1] as const) {
      addMesh(hairGroup, new THREE.CylinderGeometry(0.062, 0.028, lockLen, 10), hairMat, side * 0.325, 0.33 - lockLen * 0.42, 0.12, {
        rz: side * 0.12,
        sz: 0.72,
      });
    }
  }

  const hairTailGroup = new THREE.Group();
  hairTailGroup.name = 'HairTailJoint';
  head.add(hairTailGroup);

  if (cfg.hairStyle === 'bob') {
    addMesh(hairTailGroup, new THREE.CylinderGeometry(0.365, 0.4, 0.34, 18, 1, false, Math.PI * 0.65, Math.PI * 1.7), hairMat, 0, 0.15, -0.04, {
      ry: Math.PI / 2,
    });
  } else if (cfg.hairStyle === 'ponytail') {
    hairTailGroup.position.set(0, 0.46, -0.33);
    addMesh(hairTailGroup, new THREE.TorusGeometry(0.072, 0.026, 8, 14), accentMat, 0, 0, -0.02, {
      rx: 0.5,
      noOutline: true,
    });
    addMesh(hairTailGroup, new THREE.SphereGeometry(0.15, 14, 12), hairMat, 0, -0.12, -0.14, {
      sx: 0.9,
      sy: 1.55,
      sz: 0.85,
      rx: 0.38,
    });
    addMesh(hairTailGroup, new THREE.ConeGeometry(0.115, 0.34, 10), hairMat, 0, -0.4, -0.22, {
      rx: Math.PI - 0.18,
    });
  } else if (cfg.hairStyle === 'twintails') {
    hairTailGroup.position.set(0, 0.4, -0.08);
    for (const side of [-1, 1] as const) {
      addMesh(hairTailGroup, new THREE.SphereGeometry(0.055, 8, 6), accentMat, side * 0.39, 0.04, -0.04, {
        sx: 0.7,
        sy: 1.25,
        noOutline: true,
      });
      addMesh(hairTailGroup, new THREE.SphereGeometry(0.12, 12, 10), hairMat, side * 0.46, -0.1, -0.06, {
        sx: 0.85,
        sy: 1.5,
        sz: 0.85,
        rz: side * 0.25,
      });
      addMesh(hairTailGroup, new THREE.ConeGeometry(0.095, 0.36, 10), hairMat, side * 0.54, -0.36, -0.07, {
        rx: Math.PI,
        rz: -side * 0.14,
      });
    }
  } else if (cfg.hairStyle === 'long') {
    hairTailGroup.position.set(0, 0.28, -0.22);
    addMesh(hairTailGroup, new THREE.CylinderGeometry(0.32, 0.39, 0.84, 16, 1, false, Math.PI * 0.7, Math.PI * 1.6), hairMat, 0, -0.38, 0.14, {
      ry: Math.PI / 2,
      sz: 0.72,
    });
    addMesh(hairTailGroup, new THREE.BoxGeometry(0.64, 0.74, 0.14), hairMat, 0, -0.36, -0.08, { rx: 0.08 });
  } else {
    for (const [tx, ty, tz, rx, rz] of [
      [-0.24, 0.24, -0.26, -0.5, 0.3],
      [0, 0.22, -0.34, -0.55, 0],
      [0.24, 0.24, -0.26, -0.5, -0.3],
    ] as const) {
      addMesh(hairTailGroup, new THREE.ConeGeometry(0.1, 0.22, 8), hairMat, tx, ty, tz, { rx, rz });
    }
  }

  // Summer Head Accessories
  if (cfg.hatStyle === 'straw_hat') {
    const hat = new THREE.Group();
    hat.position.set(0, 0.59, -0.02);
    hat.rotation.x = -0.14;
    head.add(hat);
    addMesh(hat, new THREE.CylinderGeometry(0.66, 0.72, 0.045, 24), strawMat, 0, 0.02, 0);
    addMesh(hat, new THREE.CylinderGeometry(0.33, 0.39, 0.22, 20), strawMat, 0, 0.14, 0);
    addMesh(hat, new THREE.SphereGeometry(0.335, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), strawMat, 0, 0.24, 0, {
      sy: 0.45,
    });
    addMesh(hat, new THREE.CylinderGeometry(0.385, 0.4, 0.075, 20), accentMat, 0, 0.08, 0, { noOutline: true });
    addMesh(hat, new THREE.SphereGeometry(0.068, 10, 8), accentMat, 0, 0.085, -0.4, {
      sx: 1.9,
      sy: 0.85,
      sz: 0.55,
      noOutline: true,
    });
  } else if (cfg.hatStyle === 'ribbon') {
    const rib = new THREE.Group();
    rib.position.set(0, 0.69, 0.04);
    head.add(rib);
    addMesh(rib, new THREE.TorusGeometry(0.38, 0.028, 8, 20, Math.PI), accentMat, 0, -0.34, -0.02, {
      noOutline: true,
    });
    addMesh(rib, new THREE.SphereGeometry(0.072, 10, 8), accentMat, -0.1, 0.03, 0.02, {
      sx: 1.45,
      sy: 0.9,
      sz: 0.6,
      rz: 0.28,
    });
    addMesh(rib, new THREE.SphereGeometry(0.072, 10, 8), accentMat, 0.1, 0.03, 0.02, {
      sx: 1.45,
      sy: 0.9,
      sz: 0.6,
      rz: -0.28,
    });
    addMesh(rib, new THREE.SphereGeometry(0.044, 8, 6), whiteMat, 0, 0.025, 0.04, { noOutline: true });
  } else if (cfg.hatStyle === 'cap') {
    const cap = new THREE.Group();
    cap.position.set(0, 0.46, -0.01);
    cap.rotation.x = -0.1;
    head.add(cap);
    addMesh(cap, new THREE.SphereGeometry(0.4, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), accentMat, 0, -0.01, 0);
    addMesh(
      cap,
      new THREE.CylinderGeometry(0.41, 0.45, 0.042, 18, 1, false, -Math.PI * 0.34, Math.PI * 0.68),
      accentMat,
      0,
      0.0,
      0.08,
      { rx: 0.15, sz: 1.22 },
    );
  } else if (cfg.hatStyle === 'hairpin') {
    // Cute pastel flower/star side hairpin (classic summer festival touch!)
    addMesh(head, new THREE.OctahedronGeometry(0.068, 0), accentMat, 0.28, 0.49, 0.23, {
      sz: 0.42,
      noOutline: true,
    });
    addMesh(head, new THREE.SphereGeometry(0.032, 8, 6), strawMat, 0.28, 0.49, 0.26, { noOutline: true });
  }

  // Wholesome All-Ages Proportion Applier (headScale, heightScale, shoulderWidth)
  const applyProportions: JpSummerCharacterInstance['applyProportions'] = (p) => {
    const hScale = Math.max(0.78, Math.min(1.28, p.heightScale));
    const headS = Math.max(0.66, Math.min(1.36, p.headScale));
    const width = Math.max(0.82, Math.min(1.2, p.shoulderWidth));

    const legScaleY = 0.78 + (hScale - 0.78) * 1.18;
    const torsoScaleY = 0.86 + (hScale - 0.78) * 0.62;
    pelvis.position.y = 0.61 * legScaleY;
    for (const leg of legs) {
      leg.scale.set(width * 0.96, legScaleY, width * 0.96);
    }
    hipsMesh.scale.set(1.05 * width, 0.82, 0.92 * width);
    lowerGarmentGroup.scale.set(width, 0.94 + (hScale - 1.0) * 0.22, width);
    torso.scale.set(width, torsoScaleY, width);
    for (const arm of armJoints) {
      arm.scale.set(1 / Math.sqrt(width), 0.94 + (hScale - 1.0) * 0.22, 1 / Math.sqrt(width));
    }
    head.scale.set(headS / width, headS / torsoScaleY, headS / width);
  };
  applyProportions(cfg);

  const tWalk = [0, 0.22, 0.44, 0.66, 0.88];
  const walkClip = new THREE.AnimationClip('Walk', 0.88, [
    new THREE.NumberKeyframeTrack('LegL.rotation[x]', tWalk, [0, 0.45, 0, -0.45, 0]),
    new THREE.NumberKeyframeTrack('LegR.rotation[x]', tWalk, [0, -0.45, 0, 0.45, 0]),
    new THREE.NumberKeyframeTrack('ArmL.rotation[x]', tWalk, [0, -0.36, 0, 0.36, 0]),
    new THREE.NumberKeyframeTrack('ArmR.rotation[x]', tWalk, [0, 0.36, 0, -0.36, 0]),
    new THREE.NumberKeyframeTrack('TorsoJoint.rotation[z]', tWalk, [0, 0.042, 0, -0.042, 0]),
    new THREE.NumberKeyframeTrack('HeadJoint.rotation[z]', tWalk, [0, -0.038, 0, 0.038, 0]),
    new THREE.NumberKeyframeTrack('HairTailJoint.rotation[x]', tWalk, [0.04, 0.18, 0.04, 0.16, 0.04]),
    new THREE.NumberKeyframeTrack('HairTailJoint.rotation[z]', tWalk, [0, -0.09, 0, 0.09, 0]),
  ]);

  const tWave = [0, 0.26, 0.52, 0.78, 1.04];
  const waveClip = new THREE.AnimationClip('Wave', 1.04, [
    new THREE.NumberKeyframeTrack('ArmR.rotation[z]', tWave, [2.25, 2.68, 2.15, 2.68, 2.25]),
    new THREE.NumberKeyframeTrack('ArmR.rotation[x]', tWave, [-0.2, -0.2, -0.2, -0.2, -0.2]),
    new THREE.NumberKeyframeTrack('ArmL.rotation[z]', tWave, [-0.18, -0.24, -0.18, -0.24, -0.18]),
    new THREE.NumberKeyframeTrack('HeadJoint.rotation[z]', tWave, [0.1, 0.15, 0.08, 0.15, 0.1]),
    new THREE.NumberKeyframeTrack('HairTailJoint.rotation[z]', tWave, [-0.08, 0.12, -0.08, 0.12, -0.08]),
  ]);

  const tIdle = [0, 0.65, 1.3];
  const idleClip = new THREE.AnimationClip('Idle', 1.3, [
    new THREE.NumberKeyframeTrack('TorsoJoint.rotation[x]', tIdle, [0, 0.025, 0]),
    new THREE.NumberKeyframeTrack('ArmL.rotation[z]', tIdle, [-0.16, -0.22, -0.16]),
    new THREE.NumberKeyframeTrack('ArmR.rotation[z]', tIdle, [0.16, 0.22, 0.16]),
    new THREE.NumberKeyframeTrack('HeadJoint.rotation[y]', tIdle, [-0.1, 0.1, -0.1]),
    new THREE.NumberKeyframeTrack('HairTailJoint.rotation[x]', tIdle, [0.02, 0.12, 0.02]),
  ]);

  return { scene: root, animations: [walkClip, waveClip, idleClip], applyProportions };
}
