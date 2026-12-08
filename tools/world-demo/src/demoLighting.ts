import * as THREE from 'three';
import {type SolarDayNightState,solarKeyDirection} from '../../../src/utils/solarDayNight3D';
import {getWeatherAtmosphereProfile,type WeatherKind} from '../../../src/utils/weatherSystem';
import {createDynamicSpriteShadowMesh,disposeDynamicSpriteShadowMesh,syncGlobalShadowActiveLamps3D,syncGlobalSpriteShadowEnvironment3D,updateDynamicSpriteShadow3D,type ActiveShadowLamp3D} from '../../../src/world3d/dynamicSpriteShadow3D';
import {tagSceneCategory3D} from '../../../src/world3d/pixelStylePipeline3D';
import {setGlobalNightLampGlow3D} from '../../../src/world3d/townAssetLoader';

export function demoLighting(renderer:THREE.WebGLRenderer,scene:THREE.Scene,sun:THREE.DirectionalLight,sky:THREE.HemisphereLight,hero:THREE.Mesh){
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;renderer.shadowMap.autoUpdate=false;
  sun.castShadow=true;sun.shadow.mapSize.set(1280,1280);
  Object.assign(sun.shadow.camera,{left:-74,right:74,top:74,bottom:-74,near:6,far:165});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.0008;sun.shadow.normalBias=.045;scene.add(sun.target);
  const direction=new THREE.Vector3(),position=new THREE.Vector3(),snap=new THREE.Vector3();
  let shadowLamp:THREE.PointLight|undefined;
  let glow=0,age=1,model:THREE.Object3D|null=null,roadside:THREE.Object3D|null=null;
  const shadows=new Map<THREE.Mesh,{mesh:THREE.Mesh,width:number,height:number}>();
  let localLights:THREE.PointLight[]=[],heads:THREE.Object3D[]=[];
  const roadLights=Array.from({length:3},()=>{
    const lamp=new THREE.PointLight(0xffd398,0,36,1.55);scene.add(lamp);return lamp;
  });
  function environment(solar:SolarDayNightState,weather:WeatherKind){
    const atmosphere=getWeatherAtmosphereProfile(weather);
    solarKeyDirection(solar,direction);
    sun.color.setHex(solar.sunHex);sun.intensity=solar.sunIntensity*atmosphere.sunDim;
    sky.color.setHex(solar.hemiSkyHex);sky.groundColor.setHex(solar.hemiGroundHex);sky.intensity=solar.hemiIntensity*atmosphere.hemiMult;
    glow=solar.lampGlow;setGlobalNightLampGlow3D(glow);
    syncGlobalSpriteShadowEnvironment3D({sunDirX:direction.x,sunDirY:direction.y,sunDirZ:direction.z,
      daylightFactor:solar.daylightFactor,lampGlow:glow,overcastSoftness:Math.max(atmosphere.cloudDarkness,atmosphere.overcastTintStrength)});
    age=1;
  }
  function attach(sprite:THREE.Mesh){
    const mesh=createDynamicSpriteShadowMesh(sprite.material as THREE.MeshBasicMaterial);
    tagSceneCategory3D(mesh,'characters');
    sprite.geometry.computeBoundingBox();
    const size=sprite.geometry.boundingBox!.getSize(new THREE.Vector3());
    shadows.set(sprite,{mesh,width:size.x,height:size.y});scene.add(mesh);
  }
  function tick(root:THREE.Object3D|null,overlay:THREE.Object3D|null,airHeight:number,dt:number){
    if(root!==model){
      shadows.forEach(({mesh})=>{scene.remove(mesh);disposeDynamicSpriteShadowMesh(mesh)});shadows.clear();attach(hero);
      const crowd=new Set<THREE.Mesh>(root?.userData.demoNpcs??[]);
      const generic=scene.getObjectByName('Demo_NPC');if(generic instanceof THREE.Mesh)crowd.add(generic);
      for(const actor of crowd)attach(actor);
      model=root;localLights=[];root?.traverse(o=>{if(o instanceof THREE.PointLight)localLights.push(o)});age=1;
    }
    if(overlay!==roadside){
      roadside=overlay;heads=[];overlay?.traverse(o=>{if(o.userData.streetLampHead)heads.push(o)});age=1;
    }
    age+=dt;
    const refresh=age>=.15;
    if(refresh){
      age=0;
      const bounds:THREE.Sphere|undefined=root?.userData.sunShadowBounds;
      let radius=50;
      if(bounds&&root){
        snap.copy(bounds.center).applyMatrix4(root.matrixWorld);
        radius=bounds.radius*root.matrixWorld.getMaxScaleOnAxis();
      }else snap.copy(hero.position).multiplyScalar(.5).round().multiplyScalar(2);
      const lens=sun.shadow.camera;
      if(lens.right!==radius){
        Object.assign(lens,{left:-radius,right:radius,top:radius,bottom:-radius,far:radius*3+5});
        lens.updateProjectionMatrix();
      }
      sun.target.position.copy(snap);sun.position.copy(snap).addScaledVector(direction,radius+15);
      renderer.shadowMap.needsUpdate=true;
      const nearest=heads.map(o=>o.getWorldPosition(new THREE.Vector3())).sort((a,b)=>a.distanceToSquared(hero.position)-b.distanceToSquared(hero.position));
      roadLights.forEach((light,i)=>{if(nearest[i])light.position.copy(nearest[i]);light.intensity=nearest[i]?32*glow:0});
    }
    root?.userData.updateFixtureLighting?.(glow);
    const lamps:ActiveShadowLamp3D[]=[];
    let nearestLight:THREE.PointLight|undefined,nearestDistance=Infinity;
    for(const l of [...localLights,...roadLights]){
      if(l.userData.nightIntensity!==undefined)l.intensity=l.userData.nightIntensity*glow;
      if(l.intensity<=.01||!l.visible)continue;
      let parent=l.parent;while(parent&&parent.visible)parent=parent.parent;if(parent)continue;
      l.getWorldPosition(position);
      const ds=position.distanceToSquared(hero.position);
      if(ds<nearestDistance&&ds<(l.distance||24)**2){nearestLight=l;nearestDistance=ds}
      lamps.push({x:position.x,y:position.y,z:position.z,strength:Math.min(1,l.intensity/12),range:l.distance||24});
    }
    if(refresh&&nearestLight!==shadowLamp){
      if(shadowLamp){shadowLamp.castShadow=false;shadowLamp.shadow.dispose();shadowLamp.shadow.map=null}
      shadowLamp=nearestLight;
      if(shadowLamp){
        shadowLamp.castShadow=true;shadowLamp.shadow.mapSize.set(384,384);
        shadowLamp.shadow.camera.near=.10;shadowLamp.shadow.normalBias=.025;shadowLamp.shadow.bias=-.0004;
      }
    }
    const distanceSq=(p:ActiveShadowLamp3D)=>(p.x-hero.position.x)**2+(p.y-hero.position.y)**2+(p.z-hero.position.z)**2;
    lamps.sort((a,b)=>distanceSq(a)-distanceSq(b));
    syncGlobalShadowActiveLamps3D(lamps);
    for(const [sprite,{mesh,width,height}] of shadows){
      mesh.visible=sprite.visible&&!!sprite.parent&&sprite.parent.visible;if(!mesh.visible)continue;
      sprite.getWorldPosition(position);const y=position.y-(sprite===hero?airHeight:0);
      if(root?.userData.shadowLampsAt)syncGlobalShadowActiveLamps3D(root.userData.shadowLampsAt(position));
      const scale=sprite.getWorldScale(snap);
      updateDynamicSpriteShadow3D(mesh,sprite,{worldX:position.x,worldY:y,worldZ:position.z,
        width:width*scale.x,height:height*scale.y,airHeight:sprite===hero?airHeight:0,
        indoor:root?.userData.isCoveredAt?.(position)??false});
    }
  }
  return {environment,tick};
}
