import * as THREE from 'three';
import { linearizeVoxelPalette, VoxelGrid3D } from '../voxelMesher3D';
import letterforms from './letterforms.json';

// 28 px Noto Serif CJK SC Bold, rasterized once for the names used by the models.
// The font license ships in public/fonts/licenses/noto-serif-cjk.txt.
// Columns: Unicode scalar, decimal advance, then 36 hexadecimal scanlines (LSB is left).
const glyphs = new Map<string, string[]>();
for (const line of letterforms) {
  const [code, advance, ...scanlines] = line.split(' ');
  glyphs.set(String.fromCodePoint(parseInt(code, 16)), scanlines.map(row =>
    parseInt(row, 16).toString(2).padStart(Number(advance), '0').split('').reverse().join('')
      .replace(/0/g, '.').replace(/1/g, '#')));
}

// New tenant names can use the same model without adding an entry to the atlas.
function glyph(ch: string): string[] {
  const known = glyphs.get(ch);
  if (known) return known;
  const canvas = typeof document !== 'undefined' && document.createElement('canvas');
  const ctx = canvas && canvas.getContext('2d');
  if (!ctx) return glyphs.get('?')!;
  ctx.font = 'bold 28px "Songti SC", "Noto Serif CJK SC", serif';
  const width = Math.max(1, Math.ceil(ctx.measureText(ch).width));
  ctx.fillText(ch, 0, 30);
  const {data} = ctx.getImageData(0, 0, width, 36);
  const rows = Array.from({length:36}, (_, y) => Array.from({length:width},
    (_, x) => data[(y*width+x)*4+3] >= 106 ? '#' : '.').join(''));
  glyphs.set(ch, rows);
  return rows;
}

type Finish = { face:number; edge:number; highlight:number; side:number; back:number };
export const bronzeFinish: Finish = {face:0xeab578, edge:0xfacb8a, highlight:0xffe2ab, side:0xab733e, back:0x604124};

function enamel(color: number): Finish {
  const face = new THREE.Color(color);
  return {
    face:color, edge:face.clone().lerp(new THREE.Color(0xffffff), .16).getHex(),
    highlight:face.clone().lerp(new THREE.Color(0xffffff), .43).getHex(),
    side:face.clone().multiplyScalar(.43).getHex(), back:face.clone().multiplyScalar(.17).getHex(),
  };
}

// The back of the casting is exactly at local Z=0. The entire inscription is one mesh.
function castPixelGeometry(rows: string[], pitch: number, layer: number, finish: Finish) {
  const grid = new VoxelGrid3D(rows[0].length, rows.length+2, 3);
  rows.forEach((line, row) => {
    for (let x=0; x<line.length; x++) {
      if (line[x] !== '#') continue;
      const y=rows.length-row;
      grid.set(x,y,0,finish.back);
      grid.set(x,y,1,finish.side);
      grid.set(x,y,2,rows[row-1]?.[x] !== '#' ? finish.highlight : line[x-1] !== '#' ? finish.edge : finish.face);
    }
  });
  const geometry = grid.toGreedyGeometry(pitch,pitch,layer);
  geometry.translate(0, -grid.ny*pitch/2, grid.nz*layer/2);
  linearizeVoxelPalette(geometry);
  return geometry;
}

const castMaterial=()=>new THREE.MeshStandardMaterial({vertexColors:true,metalness:.06,roughness:.55});

export function castPixelLetters(rows:string[],pitch:number,layer:number,finish:Finish){
  return new THREE.Mesh(castPixelGeometry(rows,pitch,layer,finish),castMaterial());
}

function inscription(text:string, icon?:string[], tracking=4) {
  const letters = [...text].map(glyph);
  const gap='.'.repeat(tracking);
  const lines = Array.from({length:36}, (_, y) => letters.map(letter => letter[y]).join(gap));
  if (icon?.length) {
    // Keep the shop pictogram on the same baseline as the name, at about one em.
    const scale = Math.max(1, Math.floor(25 / Math.max(icon.length, icon[0].length)));
    const top = 28 - icon.length*scale, blank = '.'.repeat(icon[0].length*scale);
    lines.forEach((line,y) => {
      const row = icon[Math.floor((y-top)/scale)];
      lines[y] = (row ? [...row].map(bit => (bit === '#' ? '#' : '.').repeat(scale)).join('') : blank)+'........'+line;
    });
  }
  const top = lines.findIndex(row => row.includes('#'));
  if (top < 0) return ['.'];
  let bottom = lines.length-1;
  while (!lines[bottom].includes('#')) bottom--;
  const ink = lines.slice(top, bottom+1);
  const left = Math.min(...ink.map(row => row.indexOf('#')).filter(x => x >= 0));
  const right = Math.max(...ink.map(row => row.lastIndexOf('#'))) + 1;
  return ink.map(row => row.slice(left, right));
}

export function createRaisedLetterGeometry(text:string,width:number,height:number,finish:number|Finish,icon?:string[],tracking=4){
  let rows=inscription(text,icon,tracking);
  const gaps=Array.from(text).length-1;
  const excess=rows[0].length-width*rows.length/height;
  if(tracking>4&&gaps>0&&excess>0)rows=inscription(text,icon,Math.max(4,tracking-Math.ceil(excess/gaps)));
  const pitch=Math.min(width/rows[0].length,height/rows.length);
  return castPixelGeometry(rows,pitch,pitch*.96,typeof finish==='number'?enamel(finish):finish);
}

export function createRaisedLetters(text:string, width:number, height:number, finish:number|Finish, icon?:string[], tracking=4) {
  const mesh=new THREE.Mesh(createRaisedLetterGeometry(text,width,height,finish,icon,tracking),castMaterial());
  mesh.name=text;
  return mesh;
}

export function mountRaisedLetters(parent:THREE.Object3D, text:string, x:number,y:number,z:number,
  width:number,height:number,angle:number,finish:number|Finish,icon?:string[],tracking=4) {
  const letters=createRaisedLetters(text,width,height,finish,icon,tracking);
  letters.position.set(x,y,z);
  letters.rotation.y=angle;
  parent.add(letters);
  return letters;
}
