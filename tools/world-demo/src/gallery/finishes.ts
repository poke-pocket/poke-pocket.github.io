import * as THREE from 'three';

/** A single top-facing mesh per finish. The narrow joints expose the solid subfloor. */
const finishMaterial = new THREE.MeshLambertMaterial({ vertexColors:true });
const panels = new Map<string,THREE.BufferGeometry>();
export type Finish = 'oak'|'entry'|'bath'|'shower'|'balcony'|'woven';
const styles={
  oak:{w:4.2,d:.72,gap:.023,stagger:true,colors:[0xd8b38b,0xd6b18a,0xdbba92,0xd3af87]},
  entry:{w:.88,d:.88,gap:.032,stagger:false,colors:[0xc8c7bb,0xcdcabe,0xc7c7bc]},
  bath:{w:.72,d:.72,gap:.022,stagger:false,colors:[0xd9e4de,0xd3dfd9,0xd8e2dc]},
  shower:{w:.30,d:.30,gap:.018,stagger:false,colors:[0x98b9b4,0x9bbcb7,0x96b7b4]},
  balcony:{w:1.12,d:1.12,gap:.033,stagger:false,colors:[0xc4c5b9,0xc9c9bd,0xc3c6bb]},
  woven:{w:1.66,d:.115,gap:.012,stagger:true,colors:[0xc9bda4,0xcfbfa4,0xc8baa0]},
};

export function floorFinish(style:Finish,width:number,depth:number){
  const id=`${style}/${width.toFixed(4)}/${depth.toFixed(4)}`;
  let geometry=panels.get(id);
  if(!geometry){
    const s=styles[style],vertices:number[]=[],colors:number[]=[],indices:number[]=[],color=new THREE.Color();
    for(let row=0;row*s.d<depth;row++){
      const z=row*s.d,offset=s.stagger?(row%3)*s.w/3:0;
      for(let col=0;col*s.w-offset<width;col++){
        const x=col*s.w-offset,lo=Math.max(0,x)+s.gap/2,hi=Math.min(width,x+s.w)-s.gap/2;
        const north=z+s.gap/2,south=Math.min(depth,z+s.d)-s.gap/2;
        if(hi<=lo||south<=north)continue;
        const i=vertices.length/3;
        vertices.push(lo-width/2,0,north-depth/2,lo-width/2,0,south-depth/2,hi-width/2,0,south-depth/2,hi-width/2,0,north-depth/2);
        indices.push(i,i+1,i+2,i,i+2,i+3);
        color.setHex(s.colors[(row*7+col*3+Math.floor(col/2))%s.colors.length]);
        for(let v=0;v<4;v++)colors.push(color.r,color.g,color.b);
      }
    }
    geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geometry.setIndex(indices);geometry.computeVertexNormals();panels.set(id,geometry);
  }
  const mesh=new THREE.Mesh(geometry,finishMaterial);mesh.receiveShadow=true;mesh.userData.noGround=true;
  return mesh;
}

