import * as THREE from 'three';

/** Local bounds of an interior, from floor to ceiling. Adjacent floors remain independent. */
export type AccessFogBounds = readonly [x0:number,y0:number,z0:number,x1:number,y1:number,z1:number];

/**
 * Draw a room-local extinction volume. Each screen pixel samples one fog depth
 * along its ray. A small ordered pattern gives a soft voxel edge, while regular
 * depth testing keeps door leaves, frames, glass and characters in front intact.
 */
export function createAccessFog(bounds:readonly AccessFogBounds[]){
  const material=new THREE.ShaderMaterial({
    side:THREE.BackSide,
    vertexShader:`
      varying vec3 exitPoint, rayOrigin, halfSize, center;
      void main(){
        center=instanceMatrix[3].xyz;
        halfSize=vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z)*0.5;
        exitPoint=position*2.0*halfSize;
        vec4 view=modelViewMatrix*vec4(center+exitPoint,1.0);
        vec3 start=isOrthographic?vec3(view.xy,0.0):vec3(0.0);
        rayOrigin=(inverse(modelViewMatrix)*vec4(start,1.0)).xyz-center;
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`
      uniform mat4 modelViewMatrix,projectionMatrix;
      varying vec3 exitPoint, rayOrigin, halfSize, center;
      float bayer2(vec2 p){
        vec2 a=mod(floor(p),2.0);
        return 2.0*a.x+3.0*a.y-4.0*a.x*a.y;
      }
      void main(){
        vec3 dir=normalize(exitPoint-rayOrigin);
        vec3 safeDir=mix(vec3(0.00001),dir,greaterThan(abs(dir),vec3(0.00001)));
        vec3 a=(-halfSize-rayOrigin)/safeDir,b=(halfSize-rayOrigin)/safeDir;
        vec3 t0=min(a,b);
        float enter=max(0.0,max(max(t0.x,t0.y),t0.z));
        float threshold=(4.0*bayer2(gl_FragCoord.xy)+bayer2(gl_FragCoord.xy*0.5)+0.5)/16.0;
        // A roof cutaway looks down through the full layer of mist. Doorways
        // seen at eye level have a softer threshold just behind the frame.
        float depthScale=t0.y>=max(t0.x,t0.z)&&dir.y<0.0?0.06:0.32;
        float t=enter+0.015-log(1.0-threshold)*depthScale;
        if(t>=length(exitPoint-rayOrigin))discard;
        vec3 p=center+rayOrigin+dir*t;
        vec4 clip=projectionMatrix*modelViewMatrix*vec4(p,1.0);
        gl_FragDepth=clamp(0.5*clip.z/clip.w+0.5,0.0,1.0);
        float cloud=0.5+0.25*sin(dot(p,vec3(1.3,0.8,0.47))+sin(p.z*1.15))
                       +0.25*sin(dot(p,vec3(-0.65,1.45,0.92)));
        gl_FragColor=vec4(mix(vec3(0.0024,0.0035,0.006),vec3(0.009,0.014,0.021),cloud),1.0);
        #include <colorspace_fragment>
      }`,
  });
  const fog=new THREE.InstancedMesh(new THREE.BoxGeometry(),material,bounds.length);
  fog.userData.accessFogBounds=bounds;
  fog.name='门禁迷雾';fog.userData.noGround=true;fog.userData.skipStaticMerge=true;
  // The mist is visual only. Ground picking, camera rays and input still use the real architecture.
  fog.raycast=()=>{};
  const matrix=new THREE.Matrix4();
  bounds.forEach(([x,y,z,X,Y,Z],i)=>{
    matrix.makeScale(X-x,Y-y,Z-z).setPosition((x+X)/2,(y+Y)/2,(z+Z)/2);
    fog.setMatrixAt(i,matrix);
  });
  fog.computeBoundingSphere();
  // The building disposer owns the geometry. Release its instance buffer on the same lifecycle.
  fog.geometry.addEventListener('dispose',()=>fog.dispose());
  return fog;
}

const localPoint=new THREE.Vector3();

/** Use the rendered room bounds for world-space interaction markers as well. */
export function concealedByAccessFog(volumes:readonly THREE.Object3D[],point:THREE.Vector3){
  return volumes.some(volume=>{
    for(let node:THREE.Object3D|null=volume;node;node=node.parent)if(!node.visible)return false;
    const p=volume.worldToLocal(localPoint.copy(point));
    const bounds=volume.userData.accessFogBounds as readonly AccessFogBounds[];
    return bounds.some(([x,y,z,X,Y,Z])=>p.x>x&&p.x<X&&p.y>y&&p.y<Y&&p.z>z&&p.z<Z);
  });
}
