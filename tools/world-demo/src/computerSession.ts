import {MathUtils,Mesh,PerspectiveCamera,Quaternion,Vector3,type Object3D} from 'three';
import {setStudyDisplayAwake} from '../../../src/world3d/interiors/studyComputer3D';
import {createComputerDesktop} from './computerDesktop';
import type {StudyStation} from './studyStations';

export function createComputerSession(camera:PerspectiveCamera,hero:Object3D,canvas:HTMLCanvasElement){
  const desktop=createComputerDesktop(leave);
  const startCamera=new Vector3(),startRotation=new Quaternion(),startHero=new Vector3(),chair=new Vector3();
  const center=new Vector3(),normal=new Vector3(),eye=new Vector3(),scale=new Vector3(),rotation=new Quaternion();
  const waypoint=new Vector3(),nearEye=new Vector3(),curveEnd=new Vector3();
  let session:{station:StudyStation;landing:Vector3;key:string}|undefined;
  let time=0,leaving=false,lit=false,opened=false,startFov=0,heroVisible=true,heroOpacity=1;
  const material=hero instanceof Mesh&&!Array.isArray(hero.material)?hero.material:undefined;

  let lastWidth=0,lastHeight=0;
  function leave(){if(!session||leaving)return;leaving=true;desktop.hide()}
  function reset(){
    if(!session)return;
    setStudyDisplayAwake(session.station.screen,false);
    hero.position.copy(startHero);hero.visible=heroVisible;if(material)material.opacity=heroOpacity;
    camera.position.copy(startCamera);camera.quaternion.copy(startRotation);camera.fov=startFov;camera.updateProjectionMatrix();
    desktop.close();session=undefined;
  }
  function tick(dt:number){
    if(!session)return false;
    if(time===1&&!leaving&&lastWidth===canvas.clientWidth&&lastHeight===canvas.clientHeight)return true;
    time=MathUtils.clamp(time+(leaving?-1:1)*dt/1.05,0,1);
    if(time===0&&leaving){reset();return true}
    const t=MathUtils.smootherstep(time,0,1);
    const {station,key}=session,screen=station.screen;
    screen.getWorldPosition(center);screen.getWorldQuaternion(rotation);screen.getWorldScale(scale);
    normal.set(0,0,1).applyQuaternion(rotation);
    const width=screen.geometry.parameters.width*scale.x,height=screen.geometry.parameters.height*scale.y;
    const distance=1.38*scale.z;
    eye.copy(center).addScaledVector(normal,distance);
    // Approach the chair from the aisle before leaning into the display. Reverse
    // the same curve on departure, even if the player cancels halfway through.
    waypoint.copy(chair);waypoint.y+=2.2*scale.y;waypoint.addScaledVector(normal,.60*scale.z);
    nearEye.lerpVectors(startCamera,waypoint,t);curveEnd.lerpVectors(waypoint,eye,t);
    camera.position.lerpVectors(nearEye,curveEnd,t);
    camera.quaternion.copy(startRotation).slerp(rotation,t);
    // The canvas can resize one frame before the renderer's ResizeObserver updates the lens.
    const aspect=canvas.clientWidth/Math.max(1,canvas.clientHeight);
    camera.aspect=aspect;
    const fit=Math.max(height/.68,width/((aspect<1?.92:.78)*aspect));
    const fov=MathUtils.radToDeg(2*Math.atan(fit/(2*distance)));
    camera.fov=MathUtils.lerp(startFov,fov,t);camera.updateProjectionMatrix();
    hero.position.lerpVectors(startHero,chair,MathUtils.smootherstep(time,.06,.65));
    const fade=1-MathUtils.smoothstep(time,.24,.66);
    hero.visible=heroVisible&&fade>0;if(material)material.opacity=heroOpacity*fade;
    if(!lit&&!leaving&&time>=.78){setStudyDisplayAwake(screen,true);lit=true}
    if(lit&&leaving&&time<.78){setStudyDisplayAwake(screen,false);lit=false}
    if(time===1&&!leaving){
      lastWidth=canvas.clientWidth;lastHeight=canvas.clientHeight;
      const pixels=lastHeight/fit;
      desktop.size(width*pixels,height*pixels);
      if(!opened){desktop.open(station.label,key);opened=true}
    }
    return true;
  }
  return {tick,reset,leave,desktop,get active(){return !!session},
    get pose(){return session?{seat:session.station.seat,landing:session.landing}:undefined},
    start(station:StudyStation,key:string,model:Object3D,landing:Vector3){
      if(session)return;
      startCamera.copy(camera.position);startRotation.copy(camera.quaternion);startHero.copy(hero.position);
      startFov=camera.fov;heroVisible=hero.visible;heroOpacity=material?.opacity??1;
      chair.set(station.seat.x,station.seat.y,station.seat.z);model.localToWorld(chair);
      time=0;leaving=false;lit=false;opened=false;session={station,key,landing};desktop.begin();
    },
  };
}
