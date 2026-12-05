import { VoxelGrid3D } from '../../../../src/world3d/voxelMesher3D';

type Package = 'bottle'|'carton'|'can'|'jar'|'box'|'bag'|'cup'|'jug'|'pump'|'tissues'|'tray';
type Product = [shape:Package, width:number, height:number, body:number, accent:number, print:number];
const products = {
  water:    ['bottle',5,12,0x9dd9df,0x247caf,0xf5f8e9],
  tea:      ['bottle',5,11,0x9e813e,0x38744b,0xe5ecbc],
  juice:    ['carton',7,10,0xedaa3e,0x267d64,0xffe3a0],
  milk:     ['carton',6,12,0xf2eee2,0x386eb1,0x91c8df],
  cherry:   ['can',5,7,0xae3044,0xf9d48b,0xffebc5],
  soda:     ['can',5,7,0x288d9d,0xf3c849,0xf6eed4],
  oil:      ['jug',9,12,0xe5b64f,0x377442,0xf9e5a0],
  soy:      ['bottle',5,12,0x583f32,0xa73836,0xffdf88],
  pasta:    ['box',8,12,0x2f577f,0xe8bc6a,0xf6dba1],
  tomatoes: ['can',6,6,0xc0b68a,0xb74436,0x4a7952],
  jam:      ['jar',6,6,0x8e425e,0xb84965,0xf7d4bb],
  pickles:  ['jar',6,8,0x65804b,0xe4bd5d,0xe5e9bf],
  cereal:   ['box',9,11,0xd47b37,0x9d4535,0xf5d376],
  cocoa:    ['box',8,10,0x633d4a,0x5397a3,0xf6dcb6],
  chips:    ['bag',8,10,0xc44c37,0xf4bc49,0xffde8d],
  nori:     ['bag',7,9,0x30645b,0xacc36b,0xf3e4a7],
  ramen:    ['cup',8,7,0xffe9b7,0xbc4937,0x48573e],
  tissues:  ['tissues',10,6,0x69a1a6,0xe2c784,0xf1ecdc],
  laundry:  ['jug',9,12,0x437a9b,0xf19c4d,0xe8f2df],
  softener: ['jug',8,10,0xaf79a1,0x66496f,0xf4dfc0],
  soap:     ['pump',6,10,0x67b29d,0x365761,0xf5eed7],
  shampoo:  ['pump',5,12,0xd99f8e,0x74547b,0xefe2c9],
  yoghurt:  ['cup',6,5,0xf3e5d4,0x905587,0xc45c68],
  bento:    ['tray',10,5,0x37474b,0xb96846,0xe3dcaf],
  tofu:     ['tray',8,4,0xd5d6bf,0x448a76,0xf7efd5],
} as const satisfies Record<string, Product>;
type Sku=keyof typeof products;

// Each row is a small family of products. Heavy bottles occupy lower levels.
const departments: Sku[][][] = [
  [['water','tea','juice'],['tea','water','soda'],['juice','cherry','tea'],['soda','juice','cherry']],
  [['oil','soy','pickles'],['tomatoes','pasta','soy'],['pickles','jam','tomatoes'],['pasta','soy','jam']],
  [['cereal','cocoa','ramen'],['chips','nori','ramen'],['ramen','cocoa','chips'],['nori','cereal','chips']],
  [['laundry','softener','tissues'],['tissues','laundry','soap'],['soap','shampoo','softener'],['shampoo','soap','tissues']],
  [['milk','juice','water'],['bento','tofu','yoghurt'],['yoghurt','milk','tea']],
];

const layoutsPerRow=3, tiersPerAisle=4, baysPerAisle=12;
const chilledAisle=departments.length-1;

export function groceryBay(x:number,z:number,module:number,chilled:boolean){
  // The drawing has four parallel grocery aisles and two end displays.
  const aisle=chilled?chilledAisle:Math.max(0,Math.min(3,Math.round((x-14.725)/3.4)));
  return aisle*baysPerAisle+(Math.round(x*7)+Math.round(z*11)+module*5)%baysPerAisle;
}

export function stockRow(bay:number,tier:number,back:boolean){
  const aisle=Math.floor(bay/baysPerAisle),layout=bay%baysPerAisle;
  const row=back&&aisle!==chilledAisle&&(tier===1||tier===2)?3-tier:tier;
  const arrangement=(layout+Math.floor(layout/3)*tier+tier+(back?2:0))%layoutsPerRow;
  return (aisle*tiersPerAisle+row)*layoutsPerRow+arrangement;
}

// Printed at twice the resolution of the package silhouette; dots leave the wrapper visible.
const artwork = {
  leaf:   ['....aaa','.a.aaab','aa.aab.','abaab..','.bbb...','..b....'],
  berry:  ['..b.b..','...b...','.aa.aa.','acaaaca','.aa.aa.'],
  orange: ['...bb..','..aaaa.','.acacaa','.aaccca','..aaaa.'],
  drop:   ['...a...','..aaa..','.aaaca.','aaacaaa','aacaaaa','.aaaaa.'],
  wheat:  ['..a.b..','..ab.aa','.aabaa.','..abb..','..ab.a.','...ba..','...b...'],
  bowl:   ['..a.a..','.a.a...','bbbbbbb','bccbccb','.bbbbb.','..bbb..'],
  wave:   ['....aa.','...acaa','.aaccca','aacccaa','bbbaabb'],
  flower: ['..aa...','ab.aa..','aabbbba','.abb.aa','..bba..','..a.a..'],
  chips:  ['....aaa','...acaa','.aaaac.','aacaa..','acaa...','.aa....'],
};
type Wrapper = [keyof typeof artwork, number, number, number];
const wrappers: Partial<Record<Sku,Wrapper>> = {
  water:['wave',0x417fb1,0x73c4ce,0xf6fcf0], tea:['leaf',0x508343,0x345a37,0xc1df87],
  juice:['orange',0xf5872c,0x487a3c,0xffdf87], milk:['wave',0x437cae,0x7cae84,0xfaf6e6],
  cherry:['berry',0xaf3250,0x476844,0xffbba3], soda:['orange',0x87ad45,0x3d794d,0xe8ea91],
  oil:['wheat',0xd89c37,0x628146,0xf9dd7a], soy:['leaf',0xffcf68,0x9d3430,0xfeefb7],
  tomatoes:['orange',0xb9302b,0x448347,0xf08558], jam:['berry',0xa5375c,0x59844b,0xf1949c],
  pickles:['leaf',0x588d4b,0x336751,0xe8d18d], cereal:['wheat',0xffdb71,0x854e2a,0xe9b44c],
  cocoa:['bowl',0xffe8b7,0x55aaae,0x704749], chips:['chips',0xe9b844,0x8f542d,0xffe8a3],
  nori:['leaf',0x9aba62,0xf2d98d,0x2f6751], ramen:['bowl',0xab452f,0x9d3937,0xfbe7a1],
  laundry:['drop',0x408baf,0x548f9c,0xa3dfe4], softener:['flower',0xb96e99,0xf1b853,0xf2cbda],
  soap:['drop',0x2f837f,0x6ea79e,0x95d5c0], shampoo:['flower',0xae718e,0xffda91,0xe4b0b1],
};

function pack(g:VoxelGrid3D,sku:Sku,x:number,base:number,z:number){
  const [shape,width,height,body,accent,print]=products[sku];
  const right=width-1,mid=Math.floor(right/2),top=height-1;
  const box=(l:number,b:number,back:number,r:number,t:number,front:number,color:number)=>
    g.fillBox((x+l)*2,(base+b)*2,z+back,(x+r)*2+1,(base+t)*2+1,z+front,color);
  const metal=0xc2cdcc,paper=0xf9efda;
  switch(shape){
    case 'bottle':
    case 'pump':
      box(1,0,0,right-1,top-4,4,body);box(0,1,1,right,top-4,3,body);
      box(1,top-3,1,right-1,top-3,3,body);
      box(mid,top-2,2,mid+1,top-1,3,body);
      if(shape==='pump'){
        box(mid,top-1,2,mid,top,2,accent);box(mid-1,top,2,right,top,2,accent);
      }else box(mid,top-1,2,mid+1,top,3,accent);
      box(1,2,4,right-1,4,4,print);box(mid,3,4,right-1,3,4,accent);
      break;
    case 'carton':
      box(0,0,0,right,top-3,4,body);box(0,top-2,1,right,top-2,3,body);
      box(0,top-1,2,right,top,2,accent);box(0,0,4,right,1,4,accent);
      for(let i=0;i<3;i++)box(mid-1+i,3+i,4,mid+i,4+i,4,accent);
      box(1,top-4,4,mid,top-4,4,print);
      break;
    case 'can':
    case 'jar': {
      const lid=shape==='jar'?accent:metal;
      box(1,0,0,right-1,top-1,4,body);box(0,0,1,right,top-1,3,body);
      box(1,top,0,right-1,top,4,lid);box(0,top,1,right,top,3,lid);
      box(1,1,4,right-1,top-2,4,shape==='jar'?paper:accent);
      box(mid,2,4,mid+1,3,4,print);
      if(shape==='can')box(mid,top,2,mid+1,top,2,0x717c77);
      break;
    }
    case 'box':
      box(0,0,0,right,top,3,body);
      box(0,top-2,3,right,top,3,accent);box(1,top-1,3,right-2,top-1,3,paper);
      if(sku==='pasta'){
        box(2,1,3,right-2,top-4,3,0x9c783e);
        for(let i=2;i<=right-2;i+=2)box(i,2,3,i,top-4,3,print);
      }else{
        box(1,3,3,right-1,4,3,print);box(2,2,3,right-2,2,3,print);
        box(mid,5,3,mid+2,6,3,paper);
      }
      break;
    case 'bag':
      box(0,0,2,right,0,3,accent);box(1,1,1,right-1,top-1,4,body);
      box(0,2,2,right,top-2,3,body);box(2,2,4,right-2,top-2,5,body);
      box(0,top,2,right,top,3,accent);box(2,3,5,mid,5,5,print);
      box(mid+1,4,5,right-2,6,5,accent);
      break;
    case 'cup':
      box(2,0,1,right-2,1,3,body);box(1,2,0,right-1,top-1,4,body);
      box(1,top-2,4,right-1,top-2,4,accent);
      box(0,top,0,right,top,4,accent);box(1,top,1,right-2,top,3,print);
      box(right,top,4,right,top,5,paper);
      break;
    case 'jug':
      box(1,0,0,right-1,top-4,5,body);box(0,1,1,right,top-4,4,body);
      box(0,top-3,1,mid,top-2,4,body);box(1,top-1,2,2,top,3,accent);
      // Recessed carry handle, with daylight visible through the loop.
      box(right-1,top-3,2,right,top-1,3,body);box(mid,top-1,2,right-1,top-1,3,body);
      box(1,2,5,mid+2,top-5,5,print);box(mid,3,5,mid+1,4,5,accent);
      break;
    case 'tissues':
      box(0,0,0,right,top-2,5,body);box(1,top-2,1,right-1,top-2,4,print);
      box(2,top-2,2,right-2,top-2,3,accent);box(mid-1,top-1,2,mid+2,top-1,3,paper);
      box(mid+1,top,2,mid+2,top,2,paper);box(1,1,5,mid,1,5,accent);
      break;
    case 'tray':
      box(1,0,0,right-1,top-2,5,body);box(0,top-1,0,right,top-1,5,paper);
      box(1,top,1,mid,top,4,print);box(mid+1,top,1,right-1,top,3,accent);
      box(right-3,top,3,right-1,top,4,0x68935a);
      break;
  }
  const wrapper=wrappers[sku];
  if(!wrapper)return;
  const [design,ink,accentInk,highlight]=wrapper;
  const pixels=artwork[design];
  const left=x*2+Math.floor((width*2-pixels[0].length)/2);
  const bottom=base*2+(height>=10?4:2);
  pixels.forEach((line,i)=>{
    for(let j=0;j<line.length;j++){
      const pixel=line[j];
      if(pixel==='.')continue;
      const px=left+j,py=bottom+pixels.length-1-i;
      for(let face=z+5;face>=z;face--){
        if(!g.isSolid(px,py,face))continue;
        g.set(px,py,face,pixel==='a'?ink:pixel==='b'?accentInk:highlight);
        break;
      }
    }
  });
}

// Mesh a whole shelf row at once. Its fixed coordinate system retains gaps,
// differences in package heights, and price tickets aligned with actual stock.
export function makeStockRow(id:number){
  const arrangement=id%layoutsPerRow,line=Math.floor(id/layoutsPerRow);
  const aisle=Math.floor(line/tiersPerAisle),tier=line%tiersPerAisle;
  const list=departments[aisle][tier],g=new VoxelGrid3D(128,28,12);
  let x=1,group=0;
  while(x<61){
    const sku=list[(group+arrangement)%list.length],width=products[sku][1];
    const count=1+(group+arrangement+tier)%3, first=x;
    for(let copy=0;copy<count&&x+width<=63;copy++){
      const z=4+(group+tier+arrangement)%2;
      pack(g,sku,x,1,z);
      if((sku==='tomatoes'||sku==='yoghurt'||sku==='tofu')&&(group+copy)%2===0){
        pack(g,sku,x,1+products[sku][2],z);
      }
      x+=width+1;
    }
    if(x===first)break;
    g.fillBox(first*2,0,11,first*2+7,1,11,group===0&&arrangement===1?0xecad43:0xf4e8c7);
    g.fillBox(first*2+3,0,11,first*2+4,0,11,0x786d55);
    x+=1+(group+arrangement)%2;
    group++;
  }
  return g.toGreedyGeometry(1/128,1/28,1/12);
}

export function produceDisplay(variant:number){
  const grid=new VoxelGrid3D(36,15,22),box=grid.fillBox.bind(grid);
  box(0,0,0,35,1,21,0x916640);
  for(const x of [0,17,35])box(x,2,0,x,4,21,0xb68854);
  for(const z of [0,21])box(0,2,z,35,3,z,0xbd9764);
  for(let bin=0;bin<2;bin++){
    const crop=(variant+bin)%6;
    const x0=bin*18;
    for(let row=0;row<3;row++)for(let i=0;i<2;i++){
      const x=x0+2+i*7+(row%2),z=2+row*6,b=2;
      if(crop===0||crop===1){
        const tint=crop===0?(row===1?0xaf3936:0xd25343):0xea9d37;
        box(x+1,b,z+1,x+4,b+4,z+4,tint);
        box(x,b+1,z+1,x+5,b+3,z+3,tint);box(x+1,b+1,z,x+4,b+3,z+5,tint);
        grid.set(x+1,b+3,z+4,crop===0?0xef8d63:0xf3c15a);
        grid.set(x+3,b+5,z+2,crop===0?0x75573b:0x8d963a);
        if(crop===0)grid.set(x+4,b+5,z+3,0x618248);
      }else if(crop===2){ // Leafy carrot tops at the broad end of each root.
        box(x,b+1,z+1,x+1,b+1,z+2,0xd77330);box(x+2,b,z+2,x+4,b+2,z+3,0xe38832);
        box(x+4,b,z+2,x+5,b+2,z+4,0xefa544);
        box(x+5,b+3,z+3,x+5,b+5,z+3,0x4f8448);box(x+6,b+4,z+2,x+6,b+5,z+3,0x739f52);
      }else if(crop===3){
        box(x+1,b,z+1,x+4,b+4,z+4,0x79a75c);box(x,b+1,z+1,x+1,b+4,z+3,0x53864c);
        box(x+4,b+1,z,x+5,b+3,z+4,0x61974f);box(x+2,b+4,z+2,x+4,b+5,z+3,0xa8c87c);
        box(x+2,b+1,z+4,x+3,b+3,z+5,0x96b966);
      }else if(crop===4){
        box(x,b+1,z+1,x+2,b+3,z+4,0x69446f);box(x+1,b,z+2,x+4,b+3,z+4,0x79537c);
        box(x+3,b+2,z+3,x+5,b+4,z+4,0x513d63);box(x+5,b+3,z+3,x+6,b+4,z+3,0x608044);
      }else{
        for(let finger=0;finger<3;finger++){
          box(x+1,b,z+finger,x+3,b+1,z+finger,0xeac544);
          box(x+3,b+1,z+finger,x+4,b+2,z+finger,0xf3d456);
          grid.set(x+5,b+3,z+finger,0x9e8a38);
        }
        box(x,b+1,z,x,b+2,z+2,0xb7a044);
      }
    }
    box(x0+3,3,21,x0+8,4,21,0xf0e5c3);box(x0+5,3,21,x0+6,3,21,0x685644);
  }
  return grid.toGreedyGeometry(1);
}
