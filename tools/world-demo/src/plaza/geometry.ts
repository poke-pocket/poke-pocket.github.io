import { defaultVoxelTree,type VoxelTreeOptions } from '../../../../src/world3d/voxelTree3D';
import { masonryFinish } from './finishes';
import { FittedProps,steppedDisc } from './voxelFixtures';
import {pixelSign} from './signs';
import * as THREE from 'three';
import { makeObbCollider, type TownCollider } from '../../../../src/world3d/townTypes';

export const B1 = -4;
export const worldX = (x: number) => (x - 50) * 2;
export const worldZ = (z: number) => (z - 38) * 2;
type Batch = { matrices: THREE.Matrix4[]; colors: THREE.Color[]; parent: THREE.Group; round: boolean };

export class PlazaGeometry {
  readonly root = new THREE.Group();
  readonly plan = new THREE.Group();
  readonly deck = new THREE.Group();
  readonly streetTiles:THREE.Mesh[]=[];
  readonly ground: THREE.Object3D[] = [];
  readonly fixtureShadows: {x:number;z:number;w:number;d:number;angle:number;top:number}[]=[];
  readonly colliders: TownCollider[] = [];
  readonly walls: TownCollider[] = [];
  private readonly batches = new Map<string, Batch>();
  private readonly cube = new THREE.BoxGeometry(1,1,1);
  private readonly cylinder = steppedDisc();
  readonly props=new FittedProps();
  private readonly finish = new THREE.MeshLambertMaterial();
  private readonly diffuser=new THREE.MeshBasicMaterial({toneMapped:false});
  private readonly tileFloor=masonryFinish(true);
  private readonly tileWall=masonryFinish(false);
  readonly glass = new THREE.MeshLambertMaterial({color:0x9bcbd0,transparent:true,opacity:.24,depthWrite:false});
  readonly stone = new THREE.MeshLambertMaterial({color:0xc5c5b8});
  private readonly transform = new THREE.Object3D();

  worldX(x:number) { return 2*(x-this.originX); }
  worldZ(z:number) { return 2*(z-this.originZ); }

  constructor(readonly treeOptions:VoxelTreeOptions=defaultVoxelTree, private readonly originX=50,
    private readonly originZ=38, private readonly buildingId='sunken-plaza') {
    this.plan.position.set(this.worldX(0),0,this.worldZ(0));
    this.plan.scale.setScalar(2);
    this.root.add(this.plan);
    this.deck.name='1F · 广场盖板'; this.plan.add(this.deck);
    this.root.userData.demoColliders=this.colliders;
    this.root.userData.getCameraColliders=()=>this.walls;
    this.root.userData.groundSurfaces=this.ground;
  }

  // Plan coordinates are in metres. y is always the underside, including for collision.
  part(group: string,x:number,y:number,z:number,w:number,h:number,d:number,color:number,rotation=0,round=false,parent=this.plan) {
    const key=parent.uuid+group+round;
    let batch=this.batches.get(key);
    if(!batch){batch={matrices:[],colors:[],round,parent};this.batches.set(key,batch)}
    this.transform.position.set(x,y+h/2,z);this.transform.scale.set(w,h,d);this.transform.rotation.set(0,rotation,0);
    this.transform.updateMatrix();batch.matrices.push(this.transform.matrix.clone());batch.colors.push(new THREE.Color(color));
  }

  mesh<M extends THREE.Material|THREE.Material[]>(name:string,x:number,y:number,z:number,w:number,h:number,d:number,mat:M,parent=this.plan) {
    const mesh=new THREE.Mesh(this.cube,mat);mesh.name=name;mesh.scale.set(w,h,d);
    mesh.position.set(x,y+h/2,z);parent.add(mesh);return mesh;
  }

  block(x:number,y:number,z:number,w:number,h:number,d:number,angle=0,camera=false) {
    const c=makeObbCollider(this.worldX(x),this.worldZ(z),w,d,angle,h*2,this.buildingId,2*y-.015,2*(y+h));
    this.colliders.push(c);if(camera)this.walls.push(c);return c;
  }

  slab(name:string,x:number,top:number,z:number,w:number,d:number,mat:THREE.Material=this.stone,parent=this.plan,thickness=.14) {
    const mesh=this.mesh(name,x,top-thickness,z,w,thickness,d,mat,parent);this.ground.push(mesh);return mesh;
  }

  line(name:string,x:number,z:number,X:number,Z:number,base:number,height:number,width:number,color:number,camera=false) {
    const a=-Math.atan2(Z-z,X-x),length=Math.hypot(X-x,Z-z);
    this.part(name,(x+X)/2,base,(z+Z)/2,length,height,width,color,a);
    return this.block((x+X)/2,base,(z+Z)/2,length,height,width,a,camera);
  }

  sign(label:string,x:number,y:number,z:number,w:number,h:number,angle:number,background:string,parent=this.plan) {
    const texture=pixelSign(label,w,h,background);
    const material=new THREE.MeshBasicMaterial(texture?{map:texture}:{color:background});
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),material);
    mesh.name=label;mesh.position.set(x,y,z);mesh.rotation.y=angle;parent.add(mesh);
    return mesh;
  }

  finishBatches() {
    this.props.finish(this.plan);
    for(const [key,b] of this.batches){
      const name=key.slice(b.parent.uuid.length).replace(/(true|false)$/,'');
      const luminous=name.endsWith('壁灯')||['卖场灯管','店内吸顶灯','环廊灯','卫生间面板灯'].includes(name);
      const mat=luminous?this.diffuser:name==='临街石材墙带'?masonryFinish('limestone'):['店内地面','公共环廊'].includes(name)?this.tileFloor:
        ['隔墙','楼梯侧墙','橱窗上墙','环廊柱'].includes(name)?this.tileWall:this.finish;
      const mesh=new THREE.InstancedMesh(b.round?this.cylinder:this.cube,mat,b.matrices.length);
      b.matrices.forEach((m,i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,b.colors[i])});
      mesh.computeBoundingSphere();mesh.name=name;b.parent.add(mesh);
    }
    this.batches.clear();
  }
}
