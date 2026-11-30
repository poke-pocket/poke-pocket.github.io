import * as THREE from 'three';
import {cameraOrbitPosition,cameraRelativeMovement,SHARED_CAMERA_MODES,type SharedCameraMode} from '../../../src/utils/cameraRigShared3D';
import {sound,BGM_TRACK_LABELS,type BgmTrackId} from '../../../src/utils/sound';
import {computeSolarDayNight,type WorldTimeOverride} from '../../../src/utils/solarDayNight3D';
import {buildWeatherInfo,type WeatherKind} from '../../../src/utils/weatherSystem';
import {createNpcBillboard} from '../../../src/world3d/townAssetLoader';
import {createGameConsole} from './gameConsole';
import {createGameInteraction} from './gameInteraction';
import {createDemoHud} from './demoHud';
import {prepareDemoControls} from './demoControls';
import {orientDoorSwingAwayFromActor,updateProximityAutoDoors3D} from '../../../src/utils/architecturalBuildings3D';
import {computeCameraWallClipT,getHeldHotelKeycard,setHeldHotelKeycard,type TownCollider} from '../../../src/world3d/townTypes';
import type {TownInteractPoint} from '../../../src/world3d/townTypes';
import {closestVehiclePoint,nearestVehicleDoor,type DemoVehicle} from './vehicleInteractions';
import {InteractionDismissals} from '../../../src/world3d/interactionDismissals';
import {createSceneSelector} from './sceneSelector';
import type {DemoCurtain} from '../../../src/world3d/windowCurtains3D';
import type {DemoWindow} from '../../../src/world3d/interactiveWindow3D';
import {interactionBlocked} from './interactionVisibility';

type DemoEvent={type:string;scene:string;position:{x:number;y:number;z:number};detail?:unknown};
type DemoLadder={id:string;label:string;x:number;z:number;bottomY:number;topY:number;bottomZ:number;topZ:number};
type Interactable={id:string;type:string;label:string;position:THREE.Vector3;markerPosition?:THREE.Vector3;radius:number;detail?:unknown;point?:TownInteractPoint;vehicle?:DemoVehicle;curtain?:DemoCurtain;window?:DemoWindow;ladder?:{spec:DemoLadder;up:boolean}};

/** Standalone event and camera adapter; world content can register its own events. */
export function createDemoWorld(opts:{scene:THREE.Scene;camera:THREE.PerspectiveCamera;canvas:HTMLCanvasElement;controls:{enabled:boolean};hero:THREE.Object3D;sun:THREE.DirectionalLight;ambient:THREE.HemisphereLight;surface:(x:number,z:number,hint:number)=>number;onJump:()=>void;getVehicles:()=>DemoVehicle[]}){
 const panel=document.createElement('div');panel.className='demo-panel';panel.innerHTML='<div class="demo-heading" hidden><strong>互动 Demo</strong><label><input id="demo-enabled" type="checkbox" checked> 游戏视角</label></div><div class="demo-row" hidden><label for="demo-camera">镜头</label><select id="demo-camera"><option value="hd2d">HD-2D 俯视</option><option value="chase">跟随</option><option value="free">自由环绕</option><option value="overhead">高空鸟瞰</option></select></div><p id="demo-prompt">靠近 NPC，按 E 交互</p><button id="demo-interact" type="button" disabled>交互 · E</button><div id="demo-log" aria-live="polite">事件：等待触发</div>';
 const viewport=document.querySelector('.viewport') as HTMLElement,drawer=document.querySelector('.panel') as HTMLElement;
 drawer.prepend(panel);
 createSceneSelector(viewport,drawer.querySelector<HTMLElement>('#scene-list')!);
 let gameConsole:ReturnType<typeof createGameConsole>;let toggleMusic=()=>{};
 const hud=createDemoHud(viewport,{onMenu:()=>gameConsole.open(),onMusic:()=>toggleMusic(),onJump:opts.onJump,onTime:()=>gameConsole.openDebug('time'),onWeather:()=>gameConsole.openDebug('weather')});
 const eventPanel=document.createElement('div');eventPanel.hidden=true;viewport.appendChild(eventPanel);
 const curtainPanel=document.createElement('section');curtainPanel.className='demo-curtain-controls';curtainPanel.hidden=true;curtainPanel.innerHTML='<div class="demo-curtain-head"><strong></strong><button type="button" aria-label="关闭窗帘设置">返回</button></div><label>打开程度 <output>50%</output><input type="range" min="0" max="100" step="1" value="50" aria-label="窗帘打开程度"></label><div class="demo-curtain-buttons"><button type="button" data-open="0">全部关上</button><button type="button" data-open="100">全部打开</button></div>';viewport.appendChild(curtainPanel);
 let activeCurtain:DemoCurtain|null=null;
 const curtainRange=curtainPanel.querySelector('input')!,curtainOutput=curtainPanel.querySelector('output')!;
 const syncCurtain=(value:number)=>{if(!activeCurtain)return;activeCurtain.setOpen(value);curtainRange.value=String(Math.round(activeCurtain.getOpen()));curtainOutput.textContent=`${curtainRange.value}%`};
 const closeCurtain=()=>{curtainPanel.hidden=true;activeCurtain=null;document.body.classList.remove('demo-curtain-open');curtainRange.blur()};
 curtainPanel.querySelector('.demo-curtain-head button')!.addEventListener('click',closeCurtain);
 curtainRange.addEventListener('input',()=>syncCurtain(Number(curtainRange.value)));
 curtainPanel.querySelectorAll<HTMLButtonElement>('[data-open]').forEach(el=>el.addEventListener('click',()=>syncCurtain(Number(el.dataset.open))));
 for(const selector of ['#demo-prompt','#demo-interact','#demo-log'])eventPanel.appendChild(panel.querySelector(selector)!);
 const env=document.createElement('section');env.className='settings demo-environment';env.innerHTML='<strong>音乐试听</strong><div class="setting-row" hidden><label for="demo-weather">天气</label><select id="demo-weather"><option value="clear">晴天</option><option value="cloudy">多云</option><option value="rain">雨天</option><option value="storm">雷雨</option><option value="hail">冰雹</option><option value="snow">下雪</option><option value="windy">大风</option></select></div><div class="setting-row" hidden><label for="demo-time">时间</label><input id="demo-time" type="time" value="12:00"></div><div class="setting-row"><label for="demo-track">背景音乐</label><select id="demo-track"><option value="town">城镇漫步</option><option value="town_night">都市晚风</option><option value="adventure">郊外远征</option><option value="restaurant">餐厅</option><option value="house">居民住宅</option></select></div>';
 drawer.insertBefore(env,panel.nextSibling);drawer.querySelectorAll('details').forEach(d=>d.open=false);
 prepareDemoControls(drawer);
 const weatherSelect=env.querySelector('#demo-weather') as HTMLSelectElement,timeInput=env.querySelector('#demo-time') as HTMLInputElement,trackSelect=env.querySelector('#demo-track') as HTMLSelectElement;
 const particlesGeo=new THREE.BufferGeometry(),particlePositions=new Float32Array(700*3);
 for(let i=0;i<700;i++){particlePositions[i*3]=(Math.random()-.5)*60;particlePositions[i*3+1]=Math.random()*22;particlePositions[i*3+2]=(Math.random()-.5)*60}
 particlesGeo.setAttribute('position',new THREE.BufferAttribute(particlePositions,3));const particleMat=new THREE.PointsMaterial({color:0xbadfff,size:.22,transparent:true,opacity:.7,depthWrite:false});const particles=new THREE.Points(particlesGeo,particleMat);particles.name='Demo_weather';particles.frustumCulled=false;particles.visible=false;opts.scene.add(particles);
 let weather:WeatherKind='clear',audioEnabled=false,bgmEnabled=false,bgmMuted=false,bgmVolume=42,ambientEnabled=true,ambientVolume=68,syncingCamera=false,tempMode:'auto'|'manual'='auto',manualTemp=22,timeMode:WorldTimeOverride='auto',customMinutes=720;
 sound.setBgm(false,42);sound.setAmbient(false,55);sound.setTrack('town');
 const applyEnvironment=()=>{
  weather=weatherSelect.value as WeatherKind;
  const solar=computeSolarDayNight(31.23,121.47,Date.now(),timeMode,customMinutes);timeInput.value=solar.localTimeStr;const cloud=weather==='storm'?.56:weather==='rain'?.72:weather==='cloudy'?.84:1;
  opts.scene.background=new THREE.Color(solar.skyHex);if(opts.scene.fog instanceof THREE.Fog)opts.scene.fog.color.setHex(solar.fogHex);
  opts.sun.color.setHex(solar.sunHex);opts.sun.intensity=solar.sunIntensity*cloud;opts.ambient.color.setHex(solar.hemiSkyHex);opts.ambient.groundColor.setHex(solar.hemiGroundHex);opts.ambient.intensity=solar.hemiIntensity*cloud;
  particles.visible=['rain','storm','hail','snow'].includes(weather);particleMat.color.setHex(weather==='snow'||weather==='hail'?0xf1f7ff:0x9dc8e8);particleMat.size=weather==='snow'?.34:weather==='hail'?.4:.17;
  sound.setWeatherAmbience(weather,{indoor:false,isNight:solar.phase==='night'});
  hud.update({weather:buildWeatherInfo(weather,tempMode==='manual'?manualTemp:22,0,'fallback','Demo 世界'),solar,musicOn:audioEnabled,track:BGM_TRACK_LABELS[trackSelect.value as BgmTrackId]});
 };
 weatherSelect.addEventListener('change',()=>{applyEnvironment();dispatch('weather.change',{weather})});timeInput.addEventListener('change',()=>{applyEnvironment();dispatch('time.change',{time:timeInput.value})});
 gameConsole=createGameConsole(patch=>{
  const p=patch.prefs;
  if(p?.worldWeatherMode){weatherSelect.value=p.worldWeatherMode!=='auto'?p.worldWeatherMode:'clear';weatherSelect.dispatchEvent(new Event('change'))}
  if(p?.worldTimeMode!==undefined)timeMode=p.worldTimeMode;
  if(p?.worldTimeMinutes!==undefined)customMinutes=p.worldTimeMinutes;
  if(p?.cameraFollowMode){const cam=panel.querySelector('#demo-camera') as HTMLSelectElement;if(cam.value!==p.cameraFollowMode){syncingCamera=true;cam.value=p.cameraFollowMode;cam.dispatchEvent(new Event('change'));syncingCamera=false}}
  if(p?.worldTempMode!==undefined)tempMode=p.worldTempMode;
  if(p?.worldTempC!==undefined)manualTemp=p.worldTempC;
  if(p?.masterVolume!==undefined)sound.setMasterVolume(p.masterVolume);
  if(p?.muteOnBlur!==undefined)sound.setMuteOnBlur(p.muteOnBlur);
  if(p?.ambientEnabled!==undefined)ambientEnabled=p.ambientEnabled;
  if(p?.ambientVolume!==undefined)ambientVolume=p.ambientVolume;
  if(patch.sfxVolume!==undefined)sound.setSfxVolume(patch.sfxVolume);
  if(patch.bgmEnabled!==undefined)bgmEnabled=patch.bgmEnabled;
  if(patch.muted!==undefined)bgmMuted=patch.muted;
  if(patch.bgmVolume!==undefined)bgmVolume=patch.bgmVolume;
  audioEnabled=bgmEnabled&&!bgmMuted&&bgmVolume>0;
  sound.setBgm(bgmEnabled,bgmVolume);sound.setMuted(bgmMuted);sound.setAmbient(ambientEnabled,ambientVolume);applyEnvironment();
 },drawer);
 trackSelect.addEventListener('change',()=>{sound.setTrack(trackSelect.value as BgmTrackId);applyEnvironment();dispatch('music.track',{track:trackSelect.value})});
 toggleMusic=()=>{const enabled=!audioEnabled;sound.unlock();gameConsole.syncAudio(enabled);dispatch('audio.toggle',{enabled})};
 applyEnvironment();
 const enabled=panel.querySelector('#demo-enabled') as HTMLInputElement,select=panel.querySelector('#demo-camera') as HTMLSelectElement,prompt=eventPanel.querySelector('#demo-prompt') as HTMLElement,button=eventPanel.querySelector('#demo-interact') as HTMLButtonElement,log=eventPanel.querySelector('#demo-log') as HTMLElement;
 const content=new THREE.Group();content.name='Demo_world_interactions';content.userData.noGround=true;opts.scene.add(content);
 let currentModel:THREE.Object3D|null=null,currentScene='',currentScale=1,items:Interactable[]=[],nearby:Interactable[]=[],nearest:Interactable|undefined,insideZone=false,messageUntil=0,message='',climb:{spec:DemoLadder;up:boolean;elapsed:number;start:THREE.Vector3}|null=null;
 const dismissed=new InteractionDismissals();
 const failedDoors=new Set<string>();
 let mode:SharedCameraMode='hd2d',yaw=0,pitch=SHARED_CAMERA_MODES.hd2d.pitch,zoom=1,smoothedDist=SHARED_CAMERA_MODES.hd2d.dist,smoothedPitch=pitch,dragging=false,lastX=0,lastY=0;
 const pivot=new THREE.Vector3(),cameraRay=new THREE.Raycaster(),cameraDirection=new THREE.Vector3(),listeners=new Set<(e:DemoEvent)=>void>();
 const dispatch=(type:string,detail?:unknown)=>{const p=opts.hero.position,e:DemoEvent={type,scene:currentScene,position:{x:p.x,y:p.y,z:p.z},detail};log.textContent='事件：'+type;for(const fn of listeners)fn(e);window.dispatchEvent(new CustomEvent('pixel-world:event',{detail:e}));return e};
 const interaction=createGameInteraction(viewport,opts.camera,(action,targetId)=>{
  const target=nearby.find(item=>item.id===targetId);if(!target)return;
  const point=target.point,door=point?.doorRef;
  if(action==='ladder_climb'&&target.ladder){climb={...target.ladder,elapsed:0,start:opts.hero.position.clone()};yaw=Math.PI;interaction.dismiss();dispatch('ladder.climb',{id:target.ladder.spec.id,up:target.ladder.up});return}
  if(action==='curtain_adjust'&&target.curtain){activeCurtain=target.curtain;curtainPanel.querySelector('strong')!.textContent=activeCurtain.label;curtainPanel.hidden=false;document.body.classList.add('demo-curtain-open');syncCurtain(activeCurtain.getOpen());curtainRange.focus();return}
  if(action==='window_toggle'&&target.window){target.window.toggle();dispatch('window.toggle',{id:target.window.id,open:target.window.getOpen()});return}
  if(action.startsWith('furniture_toggle_')&&door?.furnitureParts){const index=Number(action.slice('furniture_toggle_'.length)),part=door.furnitureParts[index];if(part){part.door.isOpen=!part.door.isOpen;interaction.speak(`${part.label}已${part.door.isOpen?'打开':'关闭'}。`,target.position);dispatch('furniture.toggle',{id:part.door.id,open:part.door.isOpen})}return}
  let response=action==='chat'?(point?.npcProfile?.greeting??'你好，欢迎来到这里。'):(point?.hint??'沿着道路走，可以看看附近的建筑。');
  if(target.vehicle){const vehicle=target.vehicle;if(action==='vehicle_toggle'){const selected=nearestVehicleDoor(vehicle,opts.hero.position);if(!selected)return;const open=selected.door.target<.5;selected.door.target=open?1:0;response=`${selected.door.label}已${open?'打开':'关闭'}。`;dispatch('vehicle.door',{id:vehicle.id,doorId:selected.door.id,doorLabel:selected.door.label,open})}else response=`这是一辆${vehicle.label}。`}
  if(action==='door_inspect'&&door)response=door.inspectNote??'一扇室内门。';
  if(action==='door_toggle'&&door){
   const held=getHeldHotelKeycard(door.hotelId);
   if(door.mode==='hotel_keycard'&&!door.isOpen&&held!==door.roomNumber){failedDoors.add(target.id);response=`需要 ${door.roomNumber??''} 号房卡，请先到前台办理入住。`}
   else {failedDoors.delete(target.id);if(!door.isOpen&&!door.interactionKind)orientDoorSwingAwayFromActor(door,opts.hero.position.x/currentScale,opts.hero.position.z/currentScale);door.isOpen=!door.isOpen;response=door.interactionKind?(door.isOpen?'已打开。':'已关上。'):(door.isOpen?'门已打开。':'门已关上。')}
  }
  if(action==='hotel_checkin'&&point?.hotelId){const rooms=['201','202','203'],held=getHeldHotelKeycard(point.hotelId),room=rooms[(rooms.indexOf(held??'')+1)%rooms.length];setHeldHotelKeycard(point.hotelId,room);response=`已领取 ${room} 号房卡，可再到前台换房。`}
  if(action==='hotel_checkout'&&point?.hotelId){setHeldHotelKeycard(point.hotelId,null);response='已办理退房。'}
  if(action==='rest'&&point){const held=getHeldHotelKeycard(point.hotelId);response=held===point.roomNumber?'客房已准备好，可以休息。':`请先在前台领取 ${point.roomNumber??''} 号房卡。`}
  dispatch(target.type,{id:target.id,action,...(target.detail as object??{})});interaction.speak(response,target.position);
 });
 const setScene=(model:THREE.Object3D|null,id:string)=>{
  if(model===currentModel&&id===currentScene&&(model?.scale.x??1)===currentScale)return;
  currentModel=model;currentScene=id;currentScale=model?.scale.x??1;items=[];nearby=[];nearest=undefined;insideZone=false;climb=null;dismissed.clear();failedDoors.clear();interaction.dismiss();closeCurtain();
  while(content.children.length){const child=content.children[0];content.remove(child);child.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material.dispose()}})}
  if(!model)return;
  const p=opts.hero.position,ix=p.x+3.2,iz=p.z-2.0,iy=opts.surface(ix,iz,p.y)+.02;
  // Architectural scenes already have their own residents and staff. A
  // sample spawned beside a restored player could appear inside the villa.
  if(id!=='architecture'){
   const npc=createNpcBillboard('/sprites/people/youngster.png',ix,iy,iz,2.45);npc.name='Demo_NPC';content.add(npc);
   items.push({id:'demo-npc',type:'npc.interact',label:'与示例 NPC 交谈',position:new THREE.Vector3(ix,iy,iz),radius:2.4,detail:{npcId:'demo-npc'}});
  }
  const zx=p.x-4,zz=p.z-2,zy=opts.surface(zx,zz,p.y)+.02;
  items.push({id:'demo-zone',type:id==='tower'?'building.inspect':'road.inspect',label:id==='tower'?'检查建筑入口':'检查道路',position:new THREE.Vector3(zx,zy,zz),radius:2.1,detail:{sample:true}});
  for(const point of (model.userData.demoInteractables??[]) as TownInteractPoint[]){const scaled={...point,x:point.x*currentScale,y:(point.y??0)*currentScale,z:point.z*currentScale,radius:point.radius*currentScale};items.push({id:point.id,type:'building.interact',label:point.label,position:new THREE.Vector3(scaled.x,scaled.y,scaled.z),radius:scaled.radius,point:scaled})}
  const windows=(model.userData.demoWindows??[]) as DemoWindow[],windowCurtains=new Set(windows.map(w=>w.curtain.id));
  for(const win of windows)items.push({id:win.id,type:'window.interact',label:win.label,position:new THREE.Vector3(win.x*currentScale,win.y*currentScale,win.z*currentScale),radius:win.radius*currentScale,window:win,curtain:win.curtain});
  for(const curtain of (model.userData.demoCurtains??[]) as DemoCurtain[])if(!windowCurtains.has(curtain.id))items.push({id:curtain.id,type:'curtain.interact',label:curtain.label,position:new THREE.Vector3(curtain.x*currentScale,curtain.y*currentScale,curtain.z*currentScale),radius:curtain.radius*currentScale,curtain});
  for(const spec of (model.userData.demoLadders??[]) as DemoLadder[])for(const up of [true,false])items.push({id:`${spec.id}-${up?'bottom':'top'}`,type:'ladder.interact',label:spec.label,position:new THREE.Vector3(spec.x*currentScale,(up?spec.bottomY:spec.topY)*currentScale,(up?spec.bottomZ:spec.topZ)*currentScale),radius:2.5*currentScale,ladder:{spec,up}});
  pivot.set(p.x,p.y+1.52,p.z);dispatch('scene.ready');
 };
 const interact=()=>{if(!enabled.checked||!nearest)return;interaction.execute()};
 button.addEventListener('click',interact);
 window.addEventListener('keydown',e=>{const target=e.target;if(e.key==='Escape'&&!curtainPanel.hidden){closeCurtain();e.preventDefault();return}if(climb||document.body.classList.contains('demo-handheld-open')||!curtainPanel.hidden||(target instanceof Element&&target.matches('input,select,textarea'))||e.repeat)return;if(e.key==='Escape'){if(interaction.closeMenu()){e.preventDefault();return}const ids=nearby.map(item=>item.id);const hadBubble=interaction.dismiss();for(const id of ids)dismissed.dismiss(id);if(ids.length){nearby=[];nearest=undefined;dispatch('interaction.dismiss',{ids})}if(ids.length||hadBubble){e.preventDefault();interaction.update([])}}else if(e.key.toLowerCase()==='e'){e.preventDefault();interact()}else if(e.key==='Tab'&&nearest){e.preventDefault();interaction.next()}});
 enabled.addEventListener('change',()=>{opts.controls.enabled=!enabled.checked;content.visible=enabled.checked;dispatch(enabled.checked?'demo.enabled':'demo.disabled')});
 select.addEventListener('change',()=>{mode=select.value as SharedCameraMode;pitch=SHARED_CAMERA_MODES[mode].pitch;if(!syncingCamera)gameConsole.updatePrefs({cameraFollowMode:mode});dispatch('camera.mode',{mode})});
 opts.canvas.addEventListener('pointerdown',e=>{if(!enabled.checked||e.button!==0)return;dragging=true;lastX=e.clientX;lastY=e.clientY;opts.canvas.setPointerCapture(e.pointerId)});
 opts.canvas.addEventListener('pointermove',e=>{if(!enabled.checked||!dragging)return;yaw-=(e.clientX-lastX)*.006;pitch=Math.max(-.16,Math.min(1.35,pitch+(e.clientY-lastY)*.005));lastX=e.clientX;lastY=e.clientY});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])opts.canvas.addEventListener(type,()=>{dragging=false});
 opts.canvas.addEventListener('wheel',e=>{if(!enabled.checked||e.ctrlKey||e.metaKey)return;e.preventDefault();zoom=Math.max(.58,Math.min(1.48,zoom+e.deltaY*.00085))},{passive:false});
 const reset=()=>{yaw=0;pitch=SHARED_CAMERA_MODES[mode].pitch;zoom=1;const p=opts.hero.position;pivot.set(p.x,p.y+1.52,p.z)};
 const movement=(side:number,forward:number)=>cameraRelativeMovement(side,-forward,yaw);
 let lastLiveMinute=-1;
 const tick=(dt:number,model:THREE.Object3D|null,id:string,move:{x:number;z:number})=>{
  const liveMinute=Math.floor(Date.now()/60000);if(timeMode==='auto'&&liveMinute!==lastLiveMinute){lastLiveMinute=liveMinute;applyEnvironment()}
  if(particles.visible){particles.position.set(opts.hero.position.x,opts.hero.position.y,opts.hero.position.z);for(let i=0;i<700;i++){const k=i*3+1;particlePositions[k]-=dt*(weather==='snow'?3:weather==='hail'?22:16);if(particlePositions[k]<0)particlePositions[k]+=22}(particlesGeo.attributes.position as THREE.BufferAttribute).needsUpdate=true}
  setScene(model,id);if(!enabled.checked)return;
  if(climb){
   climb.elapsed+=dt;const t=Math.min(1,climb.elapsed/2.8),s=currentScale,{spec,up,start}=climb;
   const anchor=new THREE.Vector3(spec.x*s,(up?spec.bottomY:spec.topY+.02)*s,(spec.z-.22)*s);
   const end=new THREE.Vector3(spec.x*s,(up?spec.topY+.02:spec.bottomY)*s,(up?spec.topZ:spec.bottomZ)*s);
   if(t<.15)opts.hero.position.lerpVectors(start,anchor,t/.15);
   else if(t<.85)opts.hero.position.set(anchor.x,THREE.MathUtils.lerp(anchor.y,end.y,(t-.15)/.7),anchor.z);
   else opts.hero.position.lerpVectors(new THREE.Vector3(anchor.x,end.y,anchor.z),end,(t-.85)/.15);
   if(t>=1)climb=null;
  }
  const p=opts.hero.position;
  model?.userData.updateInterior?.(p,opts.camera.position,dt);
  if(model?.userData.demoDoors)updateProximityAutoDoors3D(model.userData.demoDoors,[{x:p.x/currentScale,y:p.y/currentScale,z:p.z/currentScale}],dt);
  for(const win of (model?.userData.demoWindows??[]) as DemoWindow[])win.tick(dt);
  for(const mesh of model?.userData.demoNpcs??[])mesh.rotation.y=opts.camera.rotation.y;
  const npc=content.getObjectByName('Demo_NPC');if(npc)npc.rotation.y=opts.camera.rotation.y;
  const vehicleItems:Interactable[]=opts.getVehicles().map(vehicle=>({id:`vehicle:${vehicle.id}`,type:'vehicle.interact',label:vehicle.label,position:closestVehiclePoint(vehicle,p),radius:2.5,vehicle,detail:{vehicleId:vehicle.id}}));
  const sightColliders=(model?.userData.demoColliders??[]) as TownCollider[];
  nearby=[...items,...vehicleItems].filter(item=>{
   const distance=Math.hypot(p.x-item.position.x,p.z-item.position.z),height=Math.abs(p.y-item.position.y),hidden=dismissed.isDismissed(item.id,distance<=item.radius+1&&height<3.5);
   if(item.id==='demo-zone'||hidden||distance>item.radius||height>=2.5||(item.curtain?.canInteract&&!item.curtain.canInteract(p.x/currentScale,p.z/currentScale)))return false;
   const s=currentScale,ignore=[...(item.window?.colliders??[]),...(item.point?.doorRef?.collider?[item.point.doorRef.collider]:[])];
   const marker=item.point?.markerObject??item.window?.markerObject,vehicleDoor=item.vehicle?nearestVehicleDoor(item.vehicle,p):undefined;
   const position=marker?marker.getWorldPosition(new THREE.Vector3()):vehicleDoor?.position.clone()??item.position.clone();
   if(item.window?.markerObject)position.y+=1.2*s;else if(!marker&&!vehicleDoor)position.y=(item.point?.markerY!==undefined?item.point.markerY*s:position.y+1.3*s);
   item.markerPosition=position;
   return !interactionBlocked({x:p.x/s,y:p.y/s+1.2,z:p.z/s},{x:position.x/s,y:position.y/s,z:position.z/s},sightColliders,ignore);
  }).sort((a,b)=>Math.hypot(p.x-a.position.x,p.z-a.position.z)-Math.hypot(p.x-b.position.x,p.z-b.position.z));
  nearest=nearby[0];
  // At the rear wall the default camera would look through the building and
  // end up inside the wall. Face the exterior while approaching the ladder.
  if(nearest?.ladder?.up&&!dragging&&p.z<nearest.ladder.spec.z*currentScale&&Math.cos(yaw)>0)yaw=Math.PI;
  interaction.update(climb?[]:nearby.map(item=>{
   const vehicleDoor=item.vehicle?nearestVehicleDoor(item.vehicle,p):undefined;
   const character=item.type==='npc.interact'||Boolean(item.point?.npcProfile)||['npc_chat','hotel_desk','pokemon_center','poke_mart','restaurant'].includes(item.point?.kind??'');
   return {id:item.id,position:character?item.position:item.markerPosition,character,showInspect:failedDoors.has(item.id),point:item.point,vehicle:item.vehicle?{label:item.vehicle.label,doorLabel:vehicleDoor?.door.label,isOpen:(vehicleDoor?.door.target??0)>=.5}:undefined,curtain:item.curtain,ladder:item.ladder?{label:item.ladder.spec.label,up:item.ladder.up}:undefined,window:item.window?{label:item.window.label,mechanism:item.window.mechanism,isOpen:item.window.getOpen()}:undefined};
  }));
  button.disabled=!nearest;prompt.textContent=Date.now()<messageUntil?message:nearest?'按 E：'+nearest.label:'靠近 NPC 或标记，按 E 交互';
  const inZone=items.some(item=>item.id==='demo-zone'&&Math.hypot(p.x-item.position.x,p.z-item.position.z)<1.15);
  if(inZone&&!insideZone)dispatch('zone.enter',{id:'demo-zone'});insideZone=inZone;
  pivot.lerp(new THREE.Vector3(p.x,p.y+1.52,p.z),Math.min(1,dt*14));
  if(mode==='chase'&&!dragging&&Math.hypot(move.x,move.z)>.12){const desired=Math.atan2(-move.x,-move.z);let diff=desired-yaw;while(diff>Math.PI)diff-=Math.PI*2;while(diff< -Math.PI)diff+=Math.PI*2;yaw+=diff*Math.min(1,dt*2.6)}
  const spec=SHARED_CAMERA_MODES[mode],damp=Math.min(1,dt*8.5);smoothedDist+=(spec.dist*zoom-smoothedDist)*damp;smoothedPitch+=(pitch-smoothedPitch)*damp;
  const pos=cameraOrbitPosition(pivot,yaw,smoothedPitch,smoothedDist);
  if(model?.userData.demoColliders){const s=currentScale;const cameraColliders=(model.userData.getCameraColliders?.()??model.userData.demoColliders) as TownCollider[];const t=computeCameraWallClipT(pivot.x/s,pivot.y/s,pivot.z/s,pos.x/s,pos.y/s,pos.z/s,p.y/s,cameraColliders);pos.x=pivot.x+(pos.x-pivot.x)*t;pos.y=pivot.y+(pos.y-pivot.y)*t;pos.z=pivot.z+(pos.z-pivot.z)*t}
  const occluders=model?.userData.previewCameraOccluders as THREE.Object3D[]|undefined;
  if(occluders?.length){cameraDirection.set(pos.x-pivot.x,pos.y-pivot.y,pos.z-pivot.z);const distance=cameraDirection.length();if(distance>.01){cameraRay.set(pivot,cameraDirection.normalize());cameraRay.far=distance;const hit=cameraRay.intersectObjects(occluders,false).find(item=>item.object.visible);if(hit){const t=Math.max(.12,(hit.distance-.5)/distance);pos.x=pivot.x+(pos.x-pivot.x)*t;pos.y=pivot.y+(pos.y-pivot.y)*t;pos.z=pivot.z+(pos.z-pivot.z)*t}}}
  const floor=opts.surface(pos.x,pos.z,p.y);opts.camera.position.set(pos.x,Math.max(pos.y,floor+1.05),pos.z);
  const sky=Math.max(0,(.24-smoothedPitch)*8.5);opts.camera.lookAt(pivot.x,pivot.y+.68+sky,pivot.z);
 };
 const api={on:(fn:(e:DemoEvent)=>void)=>{listeners.add(fn);return()=>listeners.delete(fn)},emit:dispatch,addInteractable:(item:{id:string;type:string;label:string;x:number;y:number;z:number;radius?:number;detail?:unknown})=>{items.push({id:item.id,type:item.type,label:item.label,position:new THREE.Vector3(item.x,item.y,item.z),radius:item.radius??2.5,detail:item.detail})},getState:()=>({enabled:enabled.checked,scene:currentScene,mode,nearby:nearest?.id??null,position:opts.hero.position.toArray()})};
 (window as typeof window & {pixelWorldDemo?:typeof api}).pixelWorldDemo=api;
 opts.controls.enabled=false;
 return {tick,movement,reset,emit:dispatch,rotate:(delta:number)=>{yaw+=delta},isEnabled:()=>enabled.checked,isClimbing:()=>Boolean(climb)};
}
