import * as THREE from 'three';
import { createRaisedLetters, mountRaisedLetters } from './signage/raisedLetters';

export type StorefrontStyle = 'friendly' | 'seven' | 'lawson';
export type CommercialSignKind = 'poke_mart' | 'restaurant' | 'hotel';
const textures = new Map<string, THREE.CanvasTexture>();

/** Rasterise the glyphs into actual 3D blocks, without a rectangular sign backing. */
export function createVoxelLetterSign(text:string,width:number,height:number,color:number,glow=0):THREE.Group {
  const group=new THREE.Group();group.name='Voxel_floating_letters';
  const letters=createRaisedLetters(text,width,height,color);
  letters.material.emissive.setHex(color);letters.material.emissiveIntensity=glow;
  letters.name='Pixel_raised_letters';group.add(letters);
  return group;
}

/** Draw the shop identity separately from the building geometry. */
export function getCommercialSignTexture(kind: CommercialSignKind, style: StorefrontStyle = 'friendly', printName = true): THREE.CanvasTexture | null {
  const key = `${kind}:${kind === 'poke_mart' ? style : 'default'}:${printName}`;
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
    ctx.fillStyle = '#db4a2f'; ctx.font = '900 150px sans-serif'; if(printName)ctx.fillText('7', 210, 117);
    ctx.fillStyle = '#24774c'; ctx.font = '900 88px sans-serif'; if(printName)ctx.fillText('ELEVEN', 484, 113);
    ctx.fillStyle = '#24774c'; ctx.fillRect(0, 181, 768, 11);
  } else if (kind === 'poke_mart' && style === 'lawson') {
    ctx.fillStyle = '#f7fbff'; ctx.fillRect(0, 0, 768, 192);
    ctx.fillStyle = '#145a9e'; ctx.fillRect(0, 14, 768, 164);
    ctx.fillStyle = '#fff'; ctx.font = '900 82px sans-serif'; if(printName)ctx.fillText('LAWSON', 384, 88);
    ctx.font = 'bold 30px sans-serif'; ctx.fillText('STATION', 384, 146);
    ctx.fillStyle = '#43a4d3'; ctx.fillRect(0, 0, 768, 12); ctx.fillRect(0, 180, 768, 12);
  } else if (kind === 'poke_mart') {
    ctx.fillStyle = '#f5fbf8'; ctx.fillRect(0, 0, 768, 192);
    ctx.fillStyle = '#1d6584'; ctx.fillRect(0, 0, 768, 22); ctx.fillRect(0, 170, 768, 22);
    ctx.fillStyle = '#287d98'; ctx.beginPath(); ctx.arc(111, 96, 53, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 60px sans-serif'; ctx.fillText('✦', 111, 97);
    ctx.fillStyle = '#20596d'; ctx.font = 'bold 75px sans-serif'; if(printName)ctx.fillText('友好商店', 463, 103);
  } else if (kind === 'restaurant') {
    ctx.fillStyle = '#5c2723'; ctx.fillRect(0, 0, 768, 192);
    ctx.strokeStyle = '#ddb576'; ctx.lineWidth = 8; ctx.strokeRect(12, 12, 744, 168);
    ctx.fillStyle = '#f5dfa9'; ctx.beginPath(); ctx.arc(108, 96, 49, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7b3029'; ctx.font = 'bold 51px sans-serif'; ctx.fillText('味', 108, 99);
    ctx.fillStyle = '#fff0d1'; ctx.font = 'bold 78px sans-serif'; if(printName)ctx.fillText('树果饭店', 454, 100);
  } else {
    ctx.fillStyle = '#24343a'; ctx.fillRect(0, 0, 768, 192);
    ctx.strokeStyle = '#d6b878'; ctx.lineWidth = 7; ctx.strokeRect(13, 13, 742, 166);
    ctx.fillStyle = '#ddc58d'; ctx.font = 'bold 43px serif'; ctx.fillText('✦', 110, 96);
    ctx.font = 'bold 76px sans-serif'; if(printName)ctx.fillText('驿站酒店', 432, 83);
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
  const face = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: getCommercialSignTexture(kind, style, false) ?? fallback }));
  face.name = 'Storefront_sign'; face.position.z = .13; face.renderOrder = 6;
  group.add(frame, face);
  // Brand bands, crests and secondary captions are printed enamel. Leave blank metal
  // under each applied word so its sidewalls stay distinct in a grazing view.
  function word(text:string,cx:number,cy:number,w:number,h:number,color:number) {
    mountRaisedLetters(group,text,(cx-.5)*width,(.5-cy)*height,.132,width*w,height*h,0,color);
  }
  if(kind==='poke_mart' && style==='seven'){
    word('7',.28,.55,.19,.66,0xd3482e);
    word('ELEVEN',.65,.57,.59,.42,0x226d49);
  }else if(kind==='poke_mart' && style==='lawson'){
    word('LAWSON',.5,.44,.84,.43,0xf8f8f4);
  }else if(kind==='poke_mart'){
    word('友好商店',.60,.51,.65,.56,0x235d72);
  }else if(kind==='restaurant'){
    word('树果饭店',.60,.51,.65,.58,0xffe8d0);
  }else{
    word('驿站酒店',.57,.42,.68,.49,0xf1ce8e);
  }
  return group;
}
