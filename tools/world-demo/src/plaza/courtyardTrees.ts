import {VoxelGrid3D} from '../../../../src/world3d/voxelMesher3D';
const leaves=[0x3c6051,0x4b7153,0x598457,0x709860,0x83a768,0x96b66e,0xa8c379];

// A clump of low, arching leaves at the base of the trees.
export function courtyardSedge(){
  const g=new VoxelGrid3D(15,10,15);
  for(let i=0;i<11;i++){
    const angle=i*2.4,reach=3+i%4,height=4+i%5;
    for(let j=0;j<=10;j++){
      const t=j/10,x=Math.round(7+Math.cos(angle)*reach*t),z=Math.round(7+Math.sin(angle)*reach*t);
      const y=Math.round(height*Math.sin(t*2));
      g.fillBox(x,y,z,x+(t<.75?1:0),y+1,z,leaves[2+i%4]);
    }
  }
  return g.toGreedyGeometry(1);
}
