import * as THREE from 'three';

export type FacadePosterKind = 'restaurant' | 'poke_mart' | 'hotel' | 'pokemon_center' | 'house' | 'recruitment';

let plaster: THREE.CanvasTexture | null = null;
let brick: THREE.CanvasTexture | null = null;
const posters = new Map<string, THREE.CanvasTexture>();

/** A shared, understated pixel plaster texture; color comes from each building's material. */
export function getFacadePlasterTexture(): THREE.CanvasTexture | null {
  if (plaster) return plaster;
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 256);
  let seed = 812437;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 1600; i++) {
    const x = Math.floor(random() * 128) * 2, y = Math.floor(random() * 128) * 2;
    const gray = 215 + Math.floor(random() * 35);
    ctx.fillStyle = `rgba(${gray},${gray},${gray},${0.09 + random() * 0.11})`;
    ctx.fillRect(x, y, random() > 0.8 ? 4 : 2, random() > 0.9 ? 6 : 2);
  }
  // Short, irregular weather marks, kept sparse enough for clean commercial buildings.
  for (let i = 0; i < 20; i++) {
    ctx.fillStyle = `rgba(112,103,89,${0.025 + random() * 0.025})`;
    ctx.fillRect(Math.floor(random() * 128) * 2, Math.floor(random() * 128) * 2, 2 + Math.floor(random() * 3) * 2, 4 + Math.floor(random() * 8) * 2);
  }
  plaster = new THREE.CanvasTexture(canvas);
  plaster.colorSpace = THREE.SRGBColorSpace;
  plaster.magFilter = THREE.NearestFilter;
  plaster.minFilter = THREE.NearestMipmapLinearFilter;
  return plaster;
}

/** Staggered masonry for low storefront plinths, shared across the city. */
export function getFacadeBrickTexture(): THREE.CanvasTexture | null {
  if (brick) return brick;
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#ded8cf'; ctx.fillRect(0, 0, 256, 128);
  for (let row = 0; row < 8; row++) {
    for (let column = -1; column < 9; column++) {
      const x = column * 32 + (row % 2) * 16;
      const variation = ((column * 23 + row * 31 + 512) % 11) - 5;
      const shade = 245 + variation;
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(x + 1, row * 16 + 1, 30, 14);
      ctx.fillStyle = 'rgba(112,103,93,0.06)';
      ctx.fillRect(x + 4 + ((column + row + 16) % 5) * 4, row * 16 + 4, 7, 2);
    }
  }
  brick = new THREE.CanvasTexture(canvas);
  brick.colorSpace = THREE.SRGBColorSpace;
  brick.magFilter = THREE.NearestFilter;
  brick.minFilter = THREE.NearestMipmapLinearFilter;
  return brick;
}

/** Pixel-styled posters shared by all buildings of the same use. */
export function getFacadePosterTexture(kind: FacadePosterKind, wear = .35): THREE.CanvasTexture | null {
  const level=Math.round(Math.max(0,Math.min(1,Number.isFinite(wear)?wear:.35))*10);
  const key=`${kind}:${level}`;
  const cached = posters.get(key);
  if (cached) return cached;
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 128; canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const data = {
    restaurant: { bg: '#f7e9ce', accent: '#bb4932', title: '今日推荐', subtitle: '新鲜 · 美味', icon: '#d97845' },
    poke_mart: { bg: '#eff7f3', accent: '#297ea7', title: '本周精选', subtitle: '好物 · 补给', icon: '#e9bc52' },
    hotel: { bg: '#f5ebd6', accent: '#8c6547', title: '欢迎光临', subtitle: '舒适 · 休憩', icon: '#dfb475' },
    pokemon_center: { bg: '#fbf3ea', accent: '#c34a42', title: '健康关怀', subtitle: '贴心 · 服务', icon: '#dc7467' },
    house: { bg: '#f5ecdd', accent: '#80705a', title: '社区公告', subtitle: '邻里 · 生活', icon: '#9dbb83' },
    recruitment: { bg: '#fff5db', accent: '#b54236', title: '诚聘伙伴', subtitle: '欢迎加入', icon: '#e3ac5b' },
  }[kind];
  ctx.fillStyle = data.bg; ctx.fillRect(0, 0, 128, 160);
  ctx.fillStyle = data.accent; ctx.fillRect(5, 5, 118, 30);
  ctx.fillStyle = '#fffdf6'; ctx.textAlign = 'center'; ctx.font = 'bold 16px sans-serif'; ctx.fillText(data.title, 64, 26);
  ctx.fillStyle = data.icon; ctx.fillRect(29, 49, 70, 48);
  ctx.fillStyle = data.accent;
  if (kind === 'restaurant') {
    ctx.fillRect(39, 74, 50, 7); ctx.fillRect(44, 81, 40, 8); ctx.fillRect(54, 56, 5, 13); ctx.fillRect(69, 53, 5, 16);
  } else if (kind === 'poke_mart') {
    ctx.fillRect(46, 58, 36, 30); ctx.fillStyle = data.bg; ctx.fillRect(53, 51, 22, 9); ctx.fillRect(52, 67, 24, 5);
  } else {
    ctx.fillRect(44, 58, 40, 30); ctx.fillStyle = data.bg; ctx.fillRect(50, 64, 28, 18);
  }
  ctx.fillStyle = data.accent; ctx.font = 'bold 12px sans-serif'; ctx.fillText(data.subtitle, 64, 119);
  ctx.fillStyle = '#a8a498'; ctx.fillRect(22, 130, 84, 3); ctx.fillRect(31, 139, 66, 3);
  // The wear is deterministic and pixel-aligned, including small torn edges.
  let seed=13291+kind.length*97;
  const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
  for(let i=0;i<level*34;i++){
    const x=Math.floor(rand()*64)*2,y=Math.floor(rand()*80)*2;
    ctx.fillStyle=rand()>.5?'rgba(95,76,50,0.18)':'rgba(255,250,224,0.25)';
    ctx.fillRect(x,y,2+Math.floor(rand()*3)*2,2+Math.floor(rand()*3)*2);
  }
  ctx.globalCompositeOperation='destination-out';
  for(let i=0;i<level*5;i++){
    const side=Math.floor(rand()*4),a=Math.floor(rand()*(side<2?80:64))*2,size=2+Math.floor(rand()*3)*2;
    if(side===0)ctx.fillRect(0,a,size,2);else if(side===1)ctx.fillRect(128-size,a,size,2);
    else if(side===2)ctx.fillRect(a,0,2,size);else ctx.fillRect(a,160-size,2,size);
  }
  ctx.globalCompositeOperation='source-over';
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestMipmapLinearFilter;
  posters.set(key, texture);
  return texture;
}
