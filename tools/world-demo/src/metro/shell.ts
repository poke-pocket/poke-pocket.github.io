import * as THREE from 'three';
import type { TownCollider } from '../../../../src/world3d/townTypes';
import { pixelSign } from '../plaza/signs';
import { masonryFinish } from '../plaza/finishes';
import plan from './layout.json';

export const palette = {
  ink: 0x24494b, teal: 0x257e79, mint: 0x92c6b6, cream: 0xe3dfc7, stone: 0xbcc8bd,
  brass: 0xd6a64e, red: 0xba6249, steel: 0x78918c, dark: 0x32484b, white: 0xffefc7,
};

type Finish = 'paint' | 'tiles' | 'light' | 'glass';
export type Rect = {minX:number; maxX:number; minZ:number; maxZ:number};
export type Stair = typeof plan.streetStair;
const unit = () => new THREE.BoxGeometry(1, 1, 1);

export function group(parent: THREE.Group, name: string) {
  const g = new THREE.Group();
  g.name = name;
  parent.add(g);
  return g;
}

function slabPanels(bounds:Rect,holes:Rect[]):Rect[] {
  const panels:Rect[]=[];
  const xs=[...new Set([bounds.minX,bounds.maxX,...holes.flatMap(h=>[h.minX,h.maxX])])].sort((a,b)=>a-b);
  for(let i=1;i<xs.length;i++){
    const mid=(xs[i-1]+xs[i])/2;
    const cuts=holes.filter(r=>r.minX<mid&&mid<r.maxX).sort((a,b)=>a.minZ-b.minZ);
    let z=bounds.minZ;
    for(const next of [...cuts,{minZ:bounds.maxZ,maxZ:bounds.maxZ}]){
      if(next.minZ>z)panels.push({minX:xs[i-1],maxX:xs[i],minZ:z,maxZ:next.minZ});
      z=Math.max(z,next.maxZ);
    }
  }
  return panels;
}

export class StationShell {
  readonly street:THREE.Group;
  readonly hall:THREE.Group;
  readonly platform:THREE.Group;
  readonly surfaces: THREE.Object3D[] = [];
  readonly colliders: TownCollider[] = [];
  readonly cameraWalls: TownCollider[] = [];
  // Only hide the physical part intersecting the third-person sightline.
  readonly cutaways: {object:THREE.Group; box:THREE.Box3}[] = [];
  private readonly cube = unit();
  private readonly soffit=new THREE.PlaneGeometry(1,1);
  private readonly ceilingMaterial=new THREE.MeshLambertMaterial({color:0xcbd0be,emissive:0x252923});
  private readonly poses = new Map<THREE.Group, Map<Finish, {m:THREE.Matrix4; c:number}[]>>();
  private readonly materials = {
    paint: new THREE.MeshLambertMaterial({emissive:0x172122}),
    tiles: masonryFinish(false),
    light: new THREE.MeshBasicMaterial({toneMapped:false}),
    glass: new THREE.MeshLambertMaterial({transparent:true, opacity:.28, depthWrite:false}),
  };
  private readonly floors = new Map<number, THREE.Material>();
  private readonly pose = new THREE.Object3D();
  private readonly signs = new Map<string,THREE.Material>();

  constructor(readonly root = new THREE.Group()) {
    this.street=group(root,'1F · 站前街区');
    this.hall=group(root,'B1 · 检票站厅');
    this.platform=group(root,'B2 · 侧式站台');
    this.root.name = '汐桥站';
    this.materials.tiles.emissive.setHex(0x202723);
    this.root.userData.groundSurfaces = this.surfaces;
    this.root.userData.demoColliders = this.colliders;
    this.root.userData.getCameraColliders = () => this.cameraWalls;
  }

  // All dimensions and collider coordinates are station-local. Y is the underside.
  box(g:THREE.Group, x:number, y:number, z:number, w:number, h:number, d:number, color:number,
      finish:Finish='paint') {
    let byFinish = this.poses.get(g);
    if (!byFinish) this.poses.set(g, byFinish = new Map());
    let entries = byFinish.get(finish);
    if (!entries) byFinish.set(finish, entries = []);
    this.pose.position.set(x,y+h/2,z);
    this.pose.scale.set(w,h,d);
    this.pose.updateMatrix();
    entries.push({m:this.pose.matrix.clone(),c:color});
  }

  block(x:number,y:number,z:number,w:number,h:number,d:number,camera=false) {
    const c:TownCollider = {cx:x,cz:z,halfW:w/2,halfD:d/2,minX:x-w/2,maxX:x+w/2,
      minZ:z-d/2,maxZ:z+d/2,minY:y-.01,maxY:y+h,height:h,interiorId:'metro-station'};
    this.colliders.push(c);
    if (camera) this.cameraWalls.push(c);
    return c;
  }

  solid(g:THREE.Group,x:number,y:number,z:number,w:number,h:number,d:number,color:number,
        camera=false,finish:Finish='paint') {
    this.box(g,x,y,z,w,h,d,color,finish);
    return this.block(x,y,z,w,h,d,camera);
  }

  surface(g:THREE.Group,name:string,r:Rect,top:number,color:number,thickness=.24) {
    let mat = this.floors.get(color);
    if (!mat) {
      mat = new THREE.MeshLambertMaterial({color, emissive:top<0?0x232824:0x000000});
      if(!name.startsWith('楼梯')&&!name.startsWith('列车')&&name!=='街区绿地') {
        // Keep paving joints continuous across the slab pieces around stairs and lift shafts.
        mat.customProgramCacheKey=()=>top<0?'metro-terrazzo':'metro-street-paving';
        mat.onBeforeCompile=shader=>{
          shader.vertexShader='varying vec2 vStationFloor;\n'+shader.vertexShader.replace('#include <begin_vertex>',
            '#include <begin_vertex>\n vStationFloor=(modelMatrix*vec4(position,1.)).xz;');
          shader.fragmentShader='varying vec2 vStationFloor;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
            #include <color_fragment>
            vec2 uv=vStationFloor/${top<0?'1.8':'3.5'}, cell=abs(fract(uv+0.5)-0.5);
            float joint=1.0-smoothstep(0.006,0.018+fwidth(uv.x)+fwidth(uv.y),min(cell.x,cell.y));
            float fade=1.0-smoothstep(0.02,0.07,max(fwidth(uv.x),fwidth(uv.y)));
            diffuseColor.rgb*=1.0-0.15*joint*fade;`);
        };
      }
      this.floors.set(color,mat);
    }
    const mesh = new THREE.Mesh(this.cube,mat);
    mesh.name = name;
    mesh.position.set((r.minX+r.maxX)/2,top-thickness/2,(r.minZ+r.maxZ)/2);
    mesh.scale.set(r.maxX-r.minX,thickness,r.maxZ-r.minZ);
    mesh.receiveShadow = true;
    g.add(mesh);
    this.surfaces.push(mesh);
  }

  floor(g:THREE.Group,name:string,r:Rect,top:number,color:number,holes:Rect[]) {
    for(const panel of slabPanels(r,holes))this.surface(g,name,panel,top,color);
  }

  ceiling(parent:THREE.Group,top:number,holes:Rect[]){
    const panels=slabPanels(plan.bounds,holes);
    const mesh=new THREE.InstancedMesh(this.soffit,this.ceilingMaterial,panels.length);
    mesh.name='楼板底面';
    panels.forEach((r,i)=>{
      this.pose.rotation.x=Math.PI/2;
      this.pose.scale.set(r.maxX-r.minX,r.maxZ-r.minZ,1);
      this.pose.position.set((r.minX+r.maxX)/2,top-.242,(r.minZ+r.maxZ)/2);
      this.pose.updateMatrix();
      mesh.setMatrixAt(i,this.pose.matrix);
    });
    this.pose.rotation.x=0;
    mesh.computeBoundingSphere();mesh.receiveShadow=true;parent.add(mesh);
  }

  sign(g:THREE.Group,words:string,x:number,y:number,z:number,w:number,h:number,angle=0,bg='#24494b') {
    const key = [words,w,h,bg].join('/');
    let mat = this.signs.get(key);
    if (!mat) {
      const texture = typeof document==='undefined' ? undefined : pixelSign(words,w,h,bg);
      mat = new THREE.MeshBasicMaterial(texture?{map:texture,toneMapped:false}:{color:bg});
      this.signs.set(key,mat);
    }
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat);
    face.name = words;
    face.position.set(x,y,z);
    face.rotation.y = angle;
    g.add(face);
    return face;
  }

  cutaway(object:THREE.Group,x:number,y:number,z:number,w:number,h:number,d:number) {
    const box=new THREE.Box3(new THREE.Vector3(x-w/2,y,z-d/2),new THREE.Vector3(x+w/2,y+h,z+d/2));
    this.cutaways.push({object,box:box.expandByScalar(.44)});
  }

  litMaterials() { return [this.materials.paint,this.materials.tiles,this.materials.glass,this.ceilingMaterial,...this.floors.values()] }

  finish() {
    for (const [g,byFinish] of this.poses) for (const [type,entries] of byFinish) {
      const mesh = new THREE.InstancedMesh(this.cube,this.materials[type],entries.length);
      mesh.name = g.name+' · '+type;
      const tint = new THREE.Color();
      entries.forEach(({m,c},i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,tint.setHex(c));});
      mesh.computeBoundingSphere();
      mesh.castShadow = type==='paint'||type==='tiles';
      mesh.receiveShadow = type!=='light';
      g.add(mesh);
    }
    this.poses.clear();
    this.root.userData.disposePreview = () => this.root.traverse(o=>{
      if (o instanceof THREE.InstancedMesh) o.dispose();
    });
  }
}

export function opening(s:Stair,z:number):Rect {
  return {minX:s.startX,maxX:s.endX,minZ:z-s.width/2,maxZ:z+s.width/2};
}

export function flight(g:StationShell, parent:THREE.Group, stair:Stair, z:number, top:number, bottom:number) {
  const s=group(parent,top===0?'街道入口直梯':'付费厅站台直梯'),{startX,endX,steps,width}=stair;
  const depth=(endX-startX)/steps,rise=(top-bottom)/steps,half=width/2;
  const sides=[-1,1].map(side=>{
    const wall=group(s,'梯井侧壁');
    g.cutaway(wall,(startX+endX)/2,bottom,z+side*half,endX-startX,top-bottom+1.46,.35);
    return {wall,side};
  });
  for (let i=0;i<steps;i++) {
    const x=startX+i*depth,y=top-(i+.5)*rise;
    g.surface(s,'楼梯踏面 · 汐桥站',{minX:x,maxX:x+depth,minZ:z-half,maxZ:z+half},y,0xb7b29a,.20);
    g.box(s,x+depth-.044,y+.001,z,.085,.014,width-.2,palette.brass);
    for (const {wall,side} of sides) {
      const edge=z+side*half;
      g.box(wall,x+depth/2,bottom-.25,edge,depth+.002,y-bottom+.29,.18,palette.stone,'tiles');
      g.box(wall,x+depth/2,y+.98,edge-side*.12,depth+.012,.12,.12,palette.brass);
      if (i%3===0) g.box(wall,x+depth/2,y,edge-side*.12,.10,1,.10,palette.ink);
    }
  }
  for (const {wall,side} of sides) {
    const edge=z+side*half,mid=(startX+endX)/2;
    // Retaining walls carry the upper guard. The stair cannot be entered from a flank.
    g.solid(wall,mid,bottom-.25,edge,endX-startX,top-bottom+.25,.19,palette.cream,false,'tiles');
    g.box(wall,mid,top,edge,endX-startX,.22,.30,palette.teal);
    g.box(wall,mid,top+1.32,edge,endX-startX,.11,.16,palette.ink);
    for (let x=startX;x<=endX;x+=2) g.box(wall,x,top+.19,edge,.10,1.15,.10,palette.ink);
    g.block(mid,top,edge,endX-startX,3.5,.20);
  }
  // Cap the top above the lower outlet; the head and the first tread remain open.
  g.box(s,endX,top,z,.22,.22,width,palette.teal);
  g.box(s,endX,top+1.32,z,.15,.11,width,palette.ink);
  for (const dz of [-half,0,half]) g.box(s,endX,top+.20,z+dz,.10,1.12,.10,palette.ink);
  g.block(endX,top-.20,z,.18,3.7,width);
  g.solid(s,startX,bottom,z,.16,top-bottom-1.65,width,palette.cream,true,'tiles');
  return s;
}

