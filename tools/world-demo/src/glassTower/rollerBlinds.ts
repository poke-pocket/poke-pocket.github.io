import * as THREE from 'three';
import type {DemoCurtain} from '../../../../src/world3d/windowCurtains3D';
import type {PlazaGeometry} from '../plaza/geometry';

const box=new THREE.BoxGeometry();
const finishes=new WeakMap<THREE.Group,{linen:THREE.MeshLambertMaterial;aluminum:THREE.MeshLambertMaterial}>();
/** One fabric, rail and pull batch per run. Every bay still has its own control and opening. */
export function addRollerBlinds(g:PlazaGeometry,owner:THREE.Group,parent:THREE.Group,id:string,
  x:number,z:number,X:number,Z:number,inX:number,inZ:number,base:number,head:number,bays:number){
  const length=Math.hypot(X-x,Z-z),dx=(X-x)/length,dz=(Z-z)/length;
  const angle=-Math.atan2(dz,dx),bay=length/bays,width=bay-.15,top=head-.055,sill=.17;
  if(!finishes.has(owner))finishes.set(owner,{linen:new THREE.MeshLambertMaterial({color:0xd3c8ae}),aluminum:new THREE.MeshLambertMaterial({color:0x87918b})});
  const {linen,aluminum}=finishes.get(owner)!;
  const cloth=new THREE.InstancedMesh(box,linen,bays),rail=new THREE.InstancedMesh(box,aluminum,bays);
  const pulls=new THREE.InstancedMesh(box,aluminum,bays);
  for(const [m,name] of [[cloth,'卷帘织物'],[rail,'卷帘下梁'],[pulls,'卷帘拉柄']] as const){
    m.name=name;m.receiveShadow=true;parent.add(m);
  }
  const pose=new THREE.Object3D(),curtains:DemoCurtain[]=owner.userData.demoCurtains??=[];
  for(let i=0;i<bays;i++){
    const cx=x+(i+.5)*bay*dx+inX*.18,cz=z+(i+.5)*bay*dz+inZ*.18;
    const hx=cx+dx*(width/2-.04)+inX*.066,hz=cz+dz*(width/2-.04)+inZ*.066;
    const handleY=1.28;
    g.part('卷帘盒',cx,base+top,cz,width+.055,.085,.13,0x728079,angle,false,parent);
    g.part('卷帘拉绳',hx,base+handleY,hz,.015,top-handleY,.015,0x8c8a7c,0,false,parent);
    g.part('卷帘拉绳',hx-dx*.035,base+handleY,hz-dz*.035,.015,top-handleY,.015,0x8c8a7c,0,false,parent);
    function place(mesh:THREE.InstancedMesh,px:number,y:number,pz:number,w:number,h:number,d:number){
      pose.position.set(px,base+y,pz);pose.rotation.y=angle;pose.scale.set(w,h,d);pose.updateMatrix();
      mesh.setMatrixAt(i,pose.matrix);mesh.instanceMatrix.needsUpdate=true;
    }
    place(pulls,hx-dx*.017,handleY,hz-dz*.017,.095,.135,.064);
    const key=id+'-'+i;
    let open=100;
    try{const v=localStorage.getItem(key);if(v!==null&&Number.isFinite(+v))open=THREE.MathUtils.clamp(+v,0,100)}catch{}
    function draw(){
      const drop=.085+(top-sill-.085)*(1-open/100);
      place(cloth,cx,top-drop/2,cz,width,drop,.022);
      place(rail,cx,top-drop,cz,width+.012,.034,.034);
      // A different drop changes the union of instances used by raycasting and frustum culling.
      cloth.boundingSphere=rail.boundingSphere=null;
    }
    draw();
    const px=g.worldX(hx),pz=g.worldZ(hz);
    curtains.push({id:key,roller:true,label:'升降卷帘',x:px,y:2*(base+handleY)-1.3,z:pz,radius:3.3,
      canInteract:(ax,az)=>(ax-px)*inX+(az-pz)*inZ>-.10,
      picksInstance:(object,index)=>index===i&&(object===cloth||object===rail||object===pulls),
      getOpen:()=>open,setOpen:value=>{if(!Number.isFinite(value)||open===value)return;
        open=THREE.MathUtils.clamp(value,0,100);draw();try{localStorage.setItem(key,String(open))}catch{}
      }});
  }
}

