import * as THREE from 'three';
import { VoxelGrid3D } from './voxelMesher3D';

export type StorefrontStyle = 'friendly' | 'seven' | 'lawson';
export type CommercialSignKind = 'poke_mart' | 'restaurant' | 'hotel';
const textures = new Map<string, THREE.CanvasTexture>();

/** Rasterise the glyphs into actual 3D blocks, without a rectangular sign backing. */
export function createVoxelLetterSign(text:string,width:number,height:number,color:number):THREE.Group {
  const group=new THREE.Group();group.name='Voxel_floating_letters';
  if(typeof document==='undefined')return group;
  const canvas=document.createElement('canvas');canvas.width=128;canvas.height=32;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)return group;
  ctx.clearRect(0,0,128,32);ctx.fillStyle='#fff';ctx.textBaseline='middle';ctx.textAlign='center';ctx.font='bold 28px sans-serif';ctx.fillText(text,64,16,124);
  const pixels=ctx.getImageData(0,0,128,32).data,grid=new VoxelGrid3D(128,32,3);
  const filled=(x:number,y:number)=>x>=0&&x<128&&y>=0&&y<32&&pixels[(y*128+x)*4+3]>120;
  for(let y=0;y<32;y++)for(let x=0;x<128;x++){
    if(filled(x,y)){grid.set(x,31-y,1,color);grid.set(x,31-y,2,color)}
    if(filled(x,y)||filled(x-1,y)||filled(x+1,y)||filled(x,y-1)||filled(x,y+1))grid.set(x,31-y,0,0x59401f);
  }
  const letters=new THREE.Mesh(grid.toGreedyGeometry(width/128,height/32,.10),new THREE.MeshBasicMaterial({vertexColors:true}));
  letters.name='Pixel_raised_letters';letters.position.y=-height/2;group.add(letters);return group;
}

/** Draw the shop identity separately from the building geometry. */
export function getCommercialSignTexture(kind: CommercialSignKind, style: StorefrontStyle = 'friendly'): THREE.CanvasTexture | null {
  const key = `${kind}:${kind === 'poke_mart' ? style : 'default'}`;
  const cached = textures.get(key); if (cached) return cached;
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas'); canvas.width = 768; canvas.height = 192;
  const ctx = canvas.getContext('2d'); if (!ctx) return null;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (kind === 'poke_mart' && style === 'seven') {
    ctx.fillStyle = '#fffaf0'; ctx.fillRect(0, 0, 768, 192);
    ctx.fillStyle = '#f08b28'; ctx.fillRect(0, 0, 768, 14);
    ctx.fillStyle = '#c72d2d'; ctx.fillRect(0, 14, 768, 12);
    ctx.fillStyle = '#23734d'; ctx.fillRect(0, 26, 768, 11);
    ctx.fillStyle = '#db4a2f'; ctx.font = '900 150px sans-serif'; ctx.fillText('7', 210, 117);
    ctx.fillStyle = '#24774c'; ctx.font = '900 88px sans-serif'; ctx.fillText('ELEVEN', 484, 113);
    ctx.fillStyle = '#24774c'; ctx.fillRect(0, 181, 768, 11);
  } else if (kind === 'poke_mart' && style === 'lawson') {
    ctx.fillStyle = '#f7fbff'; ctx.fillRect(0, 0, 768, 192);
    ctx.fillStyle = '#145a9e'; ctx.fillRect(0, 14, 768, 164);
    ctx.fillStyle = '#fff'; ctx.font = '900 82px sans-serif'; ctx.fillText('LAWSON', 384, 88);
    ctx.font = 'bold 30px sans-serif'; ctx.fillText('STATION', 384, 146);
    ctx.fillStyle = '#43a4d3'; ctx.fillRect(0, 0, 768, 12); ctx.fillRect(0, 180, 768, 12);
  } else if (kind === 'poke_mart') {
    ctx.fillStyle = '#f5fbf8'; ctx.fillRect(0, 0, 768, 192);
    ctx.fillStyle = '#1d6584'; ctx.fillRect(0, 0, 768, 22); ctx.fillRect(0, 170, 768, 22);
    ctx.fillStyle = '#287d98'; ctx.beginPath(); ctx.arc(111, 96, 53, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 60px sans-serif'; ctx.fillText('✦', 111, 97);
    ctx.fillStyle = '#20596d'; ctx.font = 'bold 75px sans-serif'; ctx.fillText('友好商店', 463, 103);
  } else if (kind === 'restaurant') {
    ctx.fillStyle = '#5c2723'; ctx.fillRect(0, 0, 768, 192);
    ctx.strokeStyle = '#ddb576'; ctx.lineWidth = 8; ctx.strokeRect(12, 12, 744, 168);
    ctx.fillStyle = '#f5dfa9'; ctx.beginPath(); ctx.arc(108, 96, 49, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7b3029'; ctx.font = 'bold 51px sans-serif'; ctx.fillText('味', 108, 99);
    ctx.fillStyle = '#fff0d1'; ctx.font = 'bold 78px sans-serif'; ctx.fillText('树果饭店', 454, 100);
  } else {
    ctx.fillStyle = '#24343a'; ctx.fillRect(0, 0, 768, 192);
    ctx.strokeStyle = '#d6b878'; ctx.lineWidth = 7; ctx.strokeRect(13, 13, 742, 166);
    ctx.fillStyle = '#ddc58d'; ctx.font = 'bold 43px serif'; ctx.fillText('✦', 110, 96);
    ctx.font = 'bold 76px sans-serif'; ctx.fillText('驿站酒店', 432, 83);
    ctx.font = 'bold 24px sans-serif'; ctx.fillText('TRAVELLER HOTEL', 432, 143);
  }
  const pixelCanvas=document.createElement('canvas');pixelCanvas.width=192;pixelCanvas.height=48;
  const pixelCtx=pixelCanvas.getContext('2d');if(!pixelCtx)return null;
  pixelCtx.imageSmoothingEnabled=false;pixelCtx.drawImage(canvas,0,0,192,48);
  const tex = new THREE.CanvasTexture(pixelCanvas); tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.LinearMipmapLinearFilter;
  textures.set(key, tex); return tex;
}

/** Thin framed, wall-mounted sign: the frame and lettering share one position. */
export function createCommercialSign3D(kind: CommercialSignKind, style: StorefrontStyle, width: number, height: number, fallback: THREE.Texture): THREE.Group {
  const group = new THREE.Group(); group.name = `Commercial_sign_${kind}_${style}`;
  const frameColor = kind === 'restaurant' ? 0x49231e : kind === 'hotel' ? 0xb2985f : 0x274653;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(width + .25, height + .25, .24), new THREE.MeshLambertMaterial({ color: frameColor }));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: getCommercialSignTexture(kind, style) ?? fallback }));
  face.name = 'Storefront_sign'; face.position.z = .13; face.renderOrder = 6;
  group.add(frame, face); return group;
}
