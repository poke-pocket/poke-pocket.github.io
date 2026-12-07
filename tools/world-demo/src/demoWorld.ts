import {createComputerSession} from './computerSession';
import {studyStations,type StudyStation} from './studyStations';
import {createDemoNavigator} from './demoNavigation';
import {createDemoMapStore} from './demoMapStore';
import * as THREE from 'three';
import {cameraOrbitPosition,cameraRelativeMovement,SHARED_CAMERA_MODES,type SharedCameraMode} from '../../../src/utils/cameraRigShared3D';
import {sound,BGM_TRACK_LABELS,type BgmTrackId} from '../../../src/utils/sound';
import {computeSolarDayNight,computeAcceleratedDayMinutes,type SolarDayNightState,type WorldTimeOverride} from '../../../src/utils/solarDayNight3D';
import {buildWeatherInfo,type WeatherKind} from '../../../src/utils/weatherSystem';
import {createNpcBillboard} from '../../../src/world3d/townAssetLoader';
import {DEFAULT_GAME_PREFS,normalizePixelStylePrefs,type GamePrefs} from '../../../src/types/pet';
import {tagSceneCategory3D} from '../../../src/world3d/pixelStylePipeline3D';
import {loadSharedSaveForDemo} from '../../../src/utils/sharedGameSettings';
import {createGameConsole} from './gameConsole';
import {createGameInteraction} from './gameInteraction';
import {createDemoHud} from './demoHud';
import {prepareDemoControls} from './demoControls';
import {orientDoorSwingAwayFromActor,updateProximityAutoDoors3D} from '../../../src/utils/architecturalBuildings3D';
import {canUseBuildingDoor,getHeldHotelKeycard,setHeldHotelKeycard,type TownCollider} from '../../../src/world3d/townTypes';
import type {TownInteractPoint} from '../../../src/world3d/townTypes';
import {closestVehiclePoint,nearestVehicleDoor,type DemoVehicle} from './vehicleInteractions';
import {InteractionDismissals} from '../../../src/world3d/interactionDismissals';
import {createSceneSelector} from './sceneSelector';
import type {DemoCurtain} from '../../../src/world3d/windowCurtains3D';
import type {DemoWindow} from '../../../src/world3d/interactiveWindow3D';
import {concealedByAccessFog} from '../../../src/world3d/accessFog3D';
import {colliderEntry,interactionBlocked} from './interactionVisibility';
import {firstPickSurface,furniturePartBlocked,ownsSurface} from './objectPicking';
import {furnitureHandleTargets,isCharacterInteraction,type NearbyInteractionTarget} from './nearbyInteraction';
import {ExteriorOrbit} from './exteriorOrbit';
import {bedPlaces,onMattress,seatLanding,type DemoSeat} from './demoSeats';

type DemoEvent={type:string;scene:string;position:{x:number;y:number;z:number};detail?:unknown};
type DemoLadder={id:string;label:string;x:number;z:number;bottomY:number;topY:number;bottomZ:number;topZ:number};
type DemoLift=import('./plaza/lift').PlazaLift;
type Interactable={id:string;type:string;label:string;position:THREE.Vector3;markerPosition?:THREE.Vector3;radius:number;detail?:unknown;point?:TownInteractPoint;seat?:DemoSeat;computer?:StudyStation;vehicle?:DemoVehicle;curtain?:DemoCurtain;window?:DemoWindow;lift?:{spec:DemoLift;from:number;control:'hall'|'cabin';marker:THREE.Object3D};ladder?:{spec:DemoLadder;up:boolean}};

/** Standalone event and camera adapter; world content can register its own events. */
export function createDemoWorld(opts:{scene:THREE.Scene;camera:THREE.PerspectiveCamera;canvas:HTMLCanvasElement;controls:{enabled:boolean};hero:THREE.Object3D;applyLighting:(solar:SolarDayNightState,weather:WeatherKind)=>void;surface:(x:number,z:number,hint:number,fallback?:number)=>number;grounded:()=>boolean;onJump:()=>void;getVehicles:()=>DemoVehicle[]}){
 const panel=document.createElement('div');panel.className='demo-panel';panel.innerHTML='<div class="demo-heading" hidden><strong>互动 Demo</strong><label><input id="demo-enabled" type="checkbox" checked> 游戏视角</label></div><div class="demo-row" hidden><label for="demo-camera">镜头</label><select id="demo-camera"><option value="hd2d">HD-2D 俯视</option><option value="chase">跟随</option><option value="free">自由环绕</option><option value="overhead">高空鸟瞰</option></select></div><p id="demo-prompt">靠近 NPC，按 E 交互</p><button id="demo-interact" type="button" disabled>交互 · E</button><div id="demo-log" aria-live="polite">事件：等待触发</div>';
 const viewport=document.querySelector('.viewport') as HTMLElement,drawer=document.querySelector('.panel') as HTMLElement;
 drawer.prepend(panel);
 const showCredentials=createSceneSelector(viewport,drawer.querySelector<HTMLElement>('#scene-list')!);
 const computer=createComputerSession(opts.camera,opts.hero,opts.canvas);
 let gameConsole:ReturnType<typeof createGameConsole>;let toggleMusic=()=>{};
 const navigator=createDemoNavigator(text=>interaction.speak(text,opts.hero.position),{call:(spec,_up,from)=>callLift(spec,from),depart:(spec,_up,from,to)=>rideLift(spec,from,to)});
 let pendingComputerTrip: ReturnType<typeof createDemoNavigator>['destination'];
 window.addEventListener('demo-credential-simulation',()=>{navigator.cancel();failedDoors.clear();interaction.dismiss()});
 const mapStore=createDemoMapStore(target=>{if(standUp())navigator.start(target,opts.hero.position)});
 const hud=createDemoHud(viewport,mapStore,{onMap:()=>gameConsole.openMap(),onMenu:()=>gameConsole.open(),onMusic:()=>toggleMusic(),onJump:opts.onJump,onTime:()=>gameConsole.openDebug('time'),onWeather:()=>gameConsole.openDebug('weather')});
 const eventPanel=document.createElement('div');eventPanel.hidden=true;viewport.appendChild(eventPanel);
 const curtainPanel=document.createElement('section');curtainPanel.className='demo-curtain-controls';curtainPanel.hidden=true;curtainPanel.innerHTML='<div class="demo-curtain-head"><strong></strong><button type="button" aria-label="关闭窗帘设置">返回</button></div><label><span>打开程度</span> <output>50%</output><input type="range" min="0" max="100" step="1" value="50" aria-label="窗帘打开程度"></label><div class="demo-curtain-buttons"><button type="button" data-open="0">全部关上</button><button type="button" data-open="100">全部打开</button></div>';viewport.appendChild(curtainPanel);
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
 particlesGeo.setAttribute('position',new THREE.BufferAttribute(particlePositions,3));const particleMat=new THREE.PointsMaterial({color:0xbadfff,size:.22,transparent:true,opacity:.7,depthWrite:false});const particles=new THREE.Points(particlesGeo,particleMat);particles.name='Demo_weather';particles.frustumCulled=false;particles.visible=false;particles.userData.pixelStyleAlwaysNative=true;opts.scene.add(particles);
 let weather:WeatherKind='clear',audioEnabled=false,bgmEnabled=false,bgmMuted=false,bgmVolume=42,ambientEnabled=true,ambientVolume=68,syncingCamera=false,tempMode:'auto'|'manual'='auto',manualTemp=22,timeMode:WorldTimeOverride='auto',customMinutes=720,lastSolarPhase:'day'|'dawn'|'dusk'|'night'='day';
 const initialDemoSave=loadSharedSaveForDemo();
 let renderPrefs:Pick<GamePrefs,'pixelStyle'|'powerSaver'|'graphicsQuality'>={
  pixelStyle:normalizePixelStylePrefs(initialDemoSave.prefs?.pixelStyle??DEFAULT_GAME_PREFS.pixelStyle),
  powerSaver:initialDemoSave.prefs?.powerSaver??DEFAULT_GAME_PREFS.powerSaver,
  graphicsQuality:initialDemoSave.prefs?.graphicsQuality??DEFAULT_GAME_PREFS.graphicsQuality,
 };
 sound.setMasterVolume(initialDemoSave.prefs?.masterVolume??80);
 sound.setMuteOnBlur(initialDemoSave.prefs?.muteOnBlur??true);
 sound.setSfxVolume(initialDemoSave.sfxVolume??72);
 sound.setCombatSfx(initialDemoSave.combatSfxEnabled??true);
 sound.setCry(initialDemoSave.cryEnabled??true,initialDemoSave.cryVolume??80);
 sound.setMuted(Boolean(initialDemoSave.muted));
 bgmMuted=Boolean(initialDemoSave.muted);
 sound.setBgm(false,42);sound.setAmbient(false,55);sound.setTrack('town');
 const unlockDemoAudio=()=>sound.unlock();
 window.addEventListener('pointerdown',unlockDemoAudio,{once:true});
 window.addEventListener('keydown',unlockDemoAudio,{once:true});
 const applyEnvironment=()=>{
  weather=weatherSelect.value as WeatherKind;
  const solar=computeSolarDayNight(31.23,121.47,Date.now(),timeMode,timeMode==='cycle'?computeAcceleratedDayMinutes(performance.now()/1000):customMinutes);timeInput.value=solar.localTimeStr;
  opts.scene.background=new THREE.Color(solar.skyHex);if(opts.scene.fog instanceof THREE.Fog)opts.scene.fog.color.setHex(solar.fogHex);
  opts.applyLighting(solar,weather);
  particles.visible=['rain','storm','hail','snow'].includes(weather);particleMat.color.setHex(weather==='snow'||weather==='hail'?0xf1f7ff:0x9dc8e8);particleMat.size=weather==='snow'?.34:weather==='hail'?.4:.17;
  sound.setWeatherAmbience(weather,{indoor:false,isNight:solar.phase==='night'});
  computer.desktop.clock(solar);
  hud.update({weather:buildWeatherInfo(weather,tempMode==='manual'?manualTemp:22,0,'fallback','Demo 世界'),solar,musicOn:audioEnabled,track:BGM_TRACK_LABELS[trackSelect.value as BgmTrackId]});
  const effectiveTemp=tempMode==='manual'?manualTemp:22;
  const approxTime: 'day'|'dusk'|'night'=solar.phase==='night'?'night':solar.phase==='sunset'||solar.phase==='sunrise'?'dusk':'day';
  lastSolarPhase=solar.phase==='night'?'night':solar.phase==='sunrise'?'dawn':solar.phase==='sunset'?'dusk':'day';
  window.dispatchEvent(new CustomEvent('demo-env-sync',{detail:{weather,tempC:effectiveTemp,timeMode:approxTime,solarPhase:lastSolarPhase}}));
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
  if(p?.pixelStyle!==undefined||p?.powerSaver!==undefined||p?.graphicsQuality!==undefined){
   renderPrefs={
    pixelStyle:p.pixelStyle!==undefined?normalizePixelStylePrefs({...renderPrefs.pixelStyle,...p.pixelStyle,targets:{...(renderPrefs.pixelStyle?.targets??{}),...(p.pixelStyle.targets??{})}}):renderPrefs.pixelStyle,
    powerSaver:p.powerSaver!==undefined?p.powerSaver:renderPrefs.powerSaver,
    graphicsQuality:p.graphicsQuality!==undefined?p.graphicsQuality:renderPrefs.graphicsQuality,
   };
   window.dispatchEvent(new CustomEvent('demo-render-prefs',{detail:{prefs:renderPrefs}}));
  }
  if(patch.sfxVolume!==undefined)sound.setSfxVolume(patch.sfxVolume);
  if(patch.combatSfxEnabled!==undefined)sound.setCombatSfx(patch.combatSfxEnabled);
  if(patch.cryEnabled!==undefined||patch.cryVolume!==undefined)sound.setCry(patch.cryEnabled??true,patch.cryVolume??80);
  if(patch.bgmEnabled!==undefined)bgmEnabled=patch.bgmEnabled;
  if(patch.muted!==undefined)bgmMuted=patch.muted;
  if(patch.bgmVolume!==undefined)bgmVolume=patch.bgmVolume;
  audioEnabled=bgmEnabled&&!bgmMuted&&bgmVolume>0;
  sound.setBgm(bgmEnabled,bgmVolume);sound.setMuted(bgmMuted);sound.setAmbient(ambientEnabled,ambientVolume);applyEnvironment();
 },drawer,mapStore);
 trackSelect.addEventListener('change',()=>{sound.setTrack(trackSelect.value as BgmTrackId);applyEnvironment();dispatch('music.track',{track:trackSelect.value})});
 toggleMusic=()=>{const enabled=!audioEnabled;sound.unlock();gameConsole.syncAudio(enabled);dispatch('audio.toggle',{enabled})};
 applyEnvironment();
 const enabled=panel.querySelector('#demo-enabled') as HTMLInputElement,select=panel.querySelector('#demo-camera') as HTMLSelectElement,prompt=eventPanel.querySelector('#demo-prompt') as HTMLElement,button=eventPanel.querySelector('#demo-interact') as HTMLButtonElement,log=eventPanel.querySelector('#demo-log') as HTMLElement;
 const content=new THREE.Group();content.name='Demo_world_interactions';content.userData.noGround=true;tagSceneCategory3D(content,'vfx');opts.scene.add(content);
 let currentModel:THREE.Object3D|null=null,currentScene='',currentScale=1,items:Interactable[]=[],nearby:Interactable[]=[],nearest:Interactable|undefined,insideZone=false,messageUntil=0,message='',climb:{spec:DemoLadder;up:boolean;elapsed:number;start:THREE.Vector3}|null=null;
 let picked:{item:Interactable;mesh?:THREE.Object3D;local:THREE.Vector3;door?:NonNullable<ReturnType<typeof nearestVehicleDoor>>}|undefined;
 let vehicleItems:Interactable[]=[];
 const dismissed=new InteractionDismissals();
 const failedDoors=new Set<string>();
 const accessVolumes:THREE.Object3D[]=[];
 let mode:SharedCameraMode='hd2d',yaw=0,pitch=SHARED_CAMERA_MODES.hd2d.pitch,zoom=1,smoothedDist=SHARED_CAMERA_MODES.hd2d.dist,smoothedPitch=pitch,dragging=false,lastX=0,lastY=0;
 let cameraFocusOverride:THREE.Vector3|null=null;
 let ride:{spec:DemoLift;from:number;to:number}|null=null;
 let seated:{seat:DemoSeat;landing:THREE.Vector3}|undefined;
 const cabinFocus=new THREE.Vector3(),exteriorFov=opts.camera.fov;
 const exterior=new ExteriorOrbit(),normalNear=opts.camera.near;
 function setNear(near:number){
  if(opts.camera.near===near)return;
  opts.camera.near=near;opts.camera.updateProjectionMatrix();
 }
 function setFov(fov:number){
  if(opts.camera.fov===fov)return;
  opts.camera.fov=fov;opts.camera.updateProjectionMatrix();
 }
 function resetExterior(){
  setNear(normalNear);setFov(exteriorFov);exterior.reset(yaw);
 }
 const pivot=new THREE.Vector3(),cameraRay=new THREE.Raycaster(),cameraDirection=new THREE.Vector3(),listeners=new Set<(e:DemoEvent)=>void>();
 const dispatch=(type:string,detail?:unknown)=>{const p=opts.hero.position,e:DemoEvent={type,scene:currentScene,position:{x:p.x,y:p.y,z:p.z},detail};log.textContent='事件：'+type;for(const fn of listeners)fn(e);window.dispatchEvent(new CustomEvent('pixel-world:event',{detail:e}));return e};
 function callLift(spec:DemoLift,from:number){
  spec.call(from);dispatch('lift.call',{id:spec.id,up:from===0,from});
 }
 function rideLift(spec:DemoLift,from:number,to:number){
  if(!spec.available(from)||!spec.stops[to]||from===to)return;
  ride={spec,from,to};spec.depart(from,to);dispatch('lift.depart',{id:spec.id,up:to>from,from,to});
 }
 function followLift(){
  if(!ride)return;
  const {spec,from,to}=ride;
  opts.hero.position.y=spec.getHeight()*currentScale+.02;
  if(spec.available(to)){ride=null;dispatch('lift.arrive',{id:spec.id,up:to>from,from,to})}
 }
 function standUp(){
  if(!seated)return true;
  const landing=currentModel&&seatLanding(currentModel,seated.seat,opts.surface,seated.landing);
  if(!landing){interaction.speak(seated.seat.bed?'床边没有起身空间。':'座前有人或物品挡住了。',opts.hero.position);return false}
  opts.hero.position.copy(landing);opts.hero.position.y+=.02;
  const {seat}=seated;seated=undefined;dispatch(seat.bed?'bed.stand':'seat.stand',{id:seat.id});
  return true;
 }
 function walkToSeat(seat:DemoSeat){
  const model=currentModel;
  if(!model||!opts.grounded()||climb||ride)return;
  function mayUse(){
   const key=seat.bed?.key;
   if(!key||getHeldHotelKeycard(key.hotelId)===key.roomNumber)return true;
   interaction.speak(`请先在前台领取 ${key.roomNumber} 号房卡。`,opts.hero.position);return false;
  }
  if(!mayUse())return;
  const landing=seatLanding(model,seat,opts.surface,opts.hero.position);
  if(!landing){interaction.speak(seat.bed?'床边没有可通行的位置。':'座前通道被挡住了。',opts.hero.position);return}
  function sit(){
   if(currentModel!==model||!model||!opts.grounded())return;
   const stand=seatLanding(model,seat,opts.surface,landing);
   if(!stand||(!onMattress(seat,opts.hero.position)&&stand.distanceTo(opts.hero.position)>.30)||!mayUse())return;
   const local=model.worldToLocal(stand.clone());
   const denied=model.userData.checkPreviewJump?.(local.x,local.y,local.z);
   if(denied){interaction.speak(denied,opts.hero.position);return}
   seated={seat,landing:stand};
   opts.hero.position.copy(model.localToWorld(new THREE.Vector3(seat.x,seat.y,seat.z)));
   interaction.dismiss();dispatch(seat.bed?'bed.lie':'seat.sit',{id:seat.id});
  }
  navigator.cancel();
  if(onMattress(seat,opts.hero.position)||landing.distanceTo(opts.hero.position)<.18){sit();return}
  const local=model.worldToLocal(landing.clone());
  const target=mapStore.destinationAt(local.x,local.y,local.z,seat.label);
  if(target)navigator.start(target,opts.hero.position,sit);
 }
 const interaction=createGameInteraction(viewport,opts.camera,(action,targetId)=>{
  const pointerTarget=picked?.item.id===targetId?picked:undefined;
  if(pointerTarget&&!pickedVisible(true))return;
  const target=pointerTarget?.item??nearby.find(item=>item.id===targetId);
  if(!target||computer.active)return;
  if(action==='computer_use'&&target.computer&&currentModel){
   const station=target.computer,model=currentModel;
   const landing=seatLanding(model,station.seat,opts.surface);
   if(!landing||!opts.grounded()){interaction.speak('椅前需要留出入座空间。',opts.hero.position);return}
   const use=()=>{
    if(currentModel!==model||!opts.grounded()||opts.hero.position.distanceTo(landing)>.35)return;
    interaction.dismiss();interaction.update([]);setNear(normalNear);computer.start(station,currentScene+'/'+station.id,model,landing);dispatch('computer.use',{id:station.id});
   };
   navigator.cancel();
   if(opts.hero.position.distanceTo(landing)<.22)use();
   else{const local=model.worldToLocal(landing.clone());const to=mapStore.destinationAt(local.x,local.y,local.z,station.label);if(to){pendingComputerTrip=to;navigator.start(to,opts.hero.position,use)}}
   return;
  }
  if(target.seat){if(action==='stand')standUp();else if(action==='sit'||action==='lie')walkToSeat(target.seat);return}
  const point=target.point,door=point?.doorRef;
  if(point?.objectActions){
   const command=point.objectActions.find(entry=>entry.id===action);
   if(!command)return;
   const response=command.run();
   dispatch(target.type,{id:target.id,action});
   interaction.closeMenu();interaction.speak(response,target.position);return;
  }
  if(action==='lift_call'&&target.lift?.control==='hall'){
   const {spec,from}=target.lift;callLift(spec,from);interaction.dismiss();return
  }
  if(action==='lift_open'&&target.lift?.control==='cabin'){
   const {spec,from}=target.lift;spec.openDoors(from);interaction.dismiss();return
  }
  if((action==='lift_ride'||action.startsWith('lift_ride_'))&&target.lift?.control==='cabin'){
   const {spec,from}=target.lift,to=action==='lift_ride'?(from===0?1:0):Number(action.slice('lift_ride_'.length));
   navigator.cancel();rideLift(spec,from,to);interaction.dismiss();return
  }
  if(action==='ladder_climb'&&target.ladder){navigator.cancel();climb={...target.ladder,elapsed:0,start:opts.hero.position.clone()};yaw=Math.PI;interaction.dismiss();dispatch('ladder.climb',{id:target.ladder.spec.id,up:target.ladder.up});return}
  if(action==='curtain_adjust'&&target.curtain){
   activeCurtain=target.curtain;const roller=activeCurtain.roller;
   curtainPanel.querySelector('strong')!.textContent=activeCurtain.label;
   curtainPanel.querySelector('label span')!.textContent=roller?'升起高度':'打开程度';
   curtainRange.setAttribute('aria-label',roller?'卷帘升起高度':'窗帘打开程度');
   curtainPanel.querySelector('[data-open="0"]')!.textContent=roller?'降到底':'全部关上';
   curtainPanel.querySelector('[data-open="100"]')!.textContent=roller?'升到顶':'全部打开';
   curtainPanel.hidden=false;document.body.classList.add('demo-curtain-open');syncCurtain(activeCurtain.getOpen());curtainRange.focus();return;
  }
  if(action==='window_toggle'&&target.window){target.window.toggle();dispatch('window.toggle',{id:target.window.id,open:target.window.getOpen()});return}
  if(action.startsWith('furniture_toggle_')&&door?.furnitureParts){const index=Number(action.slice('furniture_toggle_'.length)),part=door.furnitureParts[index];if(part){part.door.isOpen=!part.door.isOpen;interaction.speak(`${part.label}已${part.door.isOpen?'打开':'关闭'}。`,target.position);dispatch('furniture.toggle',{id:part.door.id,open:part.door.isOpen})}return}
  let response=action==='chat'?(point?.npcProfile?.greeting??'你好，欢迎来到这里。'):(point?.hint??'沿着道路走，可以看看附近的建筑。');
  if(target.vehicle){const vehicle=target.vehicle;if(action==='vehicle_toggle'){const selected=pointerTarget?.door??nearestVehicleDoor(vehicle,opts.hero.position);if(!selected)return;const open=selected.door.target<.5;selected.door.target=open?1:0;response=`${selected.door.label}已${open?'打开':'关闭'}。`;dispatch('vehicle.door',{id:vehicle.id,doorId:selected.door.id,doorLabel:selected.door.label,open})}else response=`这是一辆${vehicle.label}。`}
  if(action==='door_inspect'&&door)response=door.inspectNote??'一扇室内门。';
  if(action==='door_toggle'&&door){
   if(!door.isOpen&&!canUseBuildingDoor(door)){failedDoors.add(target.id);response=door.mode==='staff'?(door.inspectNote??'仅限员工通行。'):`需要 ${door.roomNumber??''} 号房卡，请先到前台办理入住。`}
   else {failedDoors.delete(target.id);if(!door.isOpen&&!door.interactionKind)orientDoorSwingAwayFromActor(door,opts.hero.position.x/currentScale,opts.hero.position.z/currentScale);door.isOpen=!door.isOpen;response=door.interactionKind?(door.isOpen?'已打开。':'已关上。'):(door.isOpen?'门已打开。':'门已关上。')}
  }
  if(action==='hotel_checkin'&&point?.hotelId){const rooms=['201','202','203'],held=getHeldHotelKeycard(point.hotelId),room=rooms[(rooms.indexOf(held??'')+1)%rooms.length];setHeldHotelKeycard(point.hotelId,room);currentModel?.userData.credentials?.changed();response=`已领取 ${room} 号房卡，可再到前台换房。`}
  if(action==='hotel_checkout'&&point?.hotelId){setHeldHotelKeycard(point.hotelId,null);currentModel?.userData.credentials?.changed();response='已办理退房。'}
  if(action==='rest'&&point){const held=getHeldHotelKeycard(point.hotelId);response=held===point.roomNumber?'客房已准备好，可以休息。':`请先在前台领取 ${point.roomNumber??''} 号房卡。`}
  dispatch(target.type,{id:target.id,action,...(target.detail as object??{})});interaction.speak(response,target.position);
 });
 const setScene=(model:THREE.Object3D|null,id:string)=>{
  if(model===currentModel&&id===currentScene&&(model?.scale.x??1)===currentScale)return;
  const previousSeat=id===currentScene && model?.scale.x===currentScale ? seated?.seat.id : undefined;
  pendingComputerTrip=undefined;computer.reset();resetExterior();picked=undefined;vehicleItems=[];seated=undefined;
  currentModel=model;currentScene=id;currentScale=model?.scale.x??1;items=[];nearby=[];nearest=undefined;insideZone=false;climb=null;ride=null;dismissed.clear();failedDoors.clear();interaction.dismiss();closeCurtain();
  while(content.children.length){const child=content.children[0];content.remove(child);child.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material.dispose()}})}
  accessVolumes.length=0;
  showCredentials(model?.userData.credentials);
  if(!model)return;
  model.traverse(o=>{if(o.userData.accessFogBounds)accessVolumes.push(o)});
  const p=opts.hero.position,ix=p.x+3.2,iz=p.z-2.0,iy=opts.surface(ix,iz,p.y)+.02;
  // Architectural scenes already have their own residents and staff. A
  // sample spawned beside a restored player could appear inside the villa.
  const hasVenueInteractions=Array.isArray(model.userData.demoInteractables) || !!model.userData.mapAreas?.length;
  if(id!=='architecture'&&id!=='character-lab'&&!hasVenueInteractions){
   const npc=createNpcBillboard('/sprites/people/youngster.png',ix,iy,iz,2.45);npc.name='Demo_NPC';tagSceneCategory3D(npc,'characters');content.add(npc);
   items.push({id:'demo-npc',type:'npc.interact',label:'与示例 NPC 交谈',position:new THREE.Vector3(ix,iy,iz),radius:2.4,detail:{npcId:'demo-npc'}});
  }
  const zx=p.x-4,zz=p.z-2,zy=opts.surface(zx,zz,p.y)+.02;
  if(!hasVenueInteractions)items.push({id:'demo-zone',type:'road.inspect',label:'检查道路',position:new THREE.Vector3(zx,zy,zz),radius:2.1,detail:{sample:true}});
  for(const station of studyStations(model)){
   const {seat}=station;
   items.push({id:station.id,type:'computer.use',label:station.label,computer:station,radius:3.25*currentScale,
    position:model.localToWorld(new THREE.Vector3(seat.x,seat.y-.56,seat.z))});
  }
  const beds=bedPlaces(model),bedIds=new Set(beds.map(bed=>bed.id));
  for(const seat of [...(model.userData.demoSeats??[]) as DemoSeat[],...beds]){
   const position=model.localToWorld(new THREE.Vector3(seat.x,seat.y,seat.z));
   if(seat.id===previousSeat){
    const landing=seatLanding(model,seat,opts.surface);
    if(landing){seated={seat,landing};opts.hero.position.copy(position)}
   }
   items.push({id:seat.id,type:seat.bed?'bed.interact':'seat.interact',label:seat.label,seat,position,radius:Math.max(3.6,Math.hypot(seat.x-seat.approachX,seat.z-seat.approachZ)+.5)*currentScale});
  }
  for(const point of ((model.userData.demoInteractables??[]) as TownInteractPoint[]).flatMap(furnitureHandleTargets)){if(bedIds.has(point.id))continue;const scaled={...point,x:point.x*currentScale,y:(point.y??0)*currentScale,z:point.z*currentScale,radius:point.radius*currentScale};items.push({id:point.id,type:'building.interact',label:point.label,position:new THREE.Vector3(scaled.x,scaled.y,scaled.z),radius:scaled.radius,point:scaled})}
  const windows=(model.userData.demoWindows??[]) as DemoWindow[],windowCurtains=new Set(windows.map(w=>w.curtain.id));
  for(const win of windows)items.push({id:win.id,type:'window.interact',label:win.label,position:new THREE.Vector3(win.x*currentScale,win.y*currentScale,win.z*currentScale),radius:win.radius*currentScale,window:win,curtain:win.curtain});
  for(const curtain of (model.userData.demoCurtains??[]) as DemoCurtain[])if(!windowCurtains.has(curtain.id))items.push({id:curtain.id,type:'curtain.interact',label:curtain.label,position:new THREE.Vector3(curtain.x*currentScale,curtain.y*currentScale,curtain.z*currentScale),radius:curtain.radius*currentScale,curtain});
  for(const spec of (model.userData.demoLadders??[]) as DemoLadder[])for(const up of [true,false])items.push({id:`${spec.id}-${up?'bottom':'top'}`,type:'ladder.interact',label:spec.label,position:new THREE.Vector3(spec.x*currentScale,(up?spec.bottomY:spec.topY)*currentScale,(up?spec.bottomZ:spec.topZ)*currentScale),radius:2.5*currentScale,ladder:{spec,up}});
  for(const spec of (model.userData.demoLifts??[]) as DemoLift[])for(const [from,{y,label}] of spec.stops.entries()){
   const controls=[spec.callButtons[from],...spec.cabinButtons];
   for(const [index,marker] of controls.entries()){
    const control=index===0?'hall':'cabin';
    const position=marker.getWorldPosition(new THREE.Vector3());
    position.y=y*currentScale;
    const suffix=index===0?'hall':index===1?'cabin-left':'cabin-right';
    items.push({id:`${spec.id}-${label.toLowerCase()}-${suffix}`,type:'lift.interact',
      label:index===0?spec.label:`${spec.label} · 轿厢面板`,position,
      radius:(control==='hall'?2.5:spec.cabinRadius)*currentScale,lift:{spec,from,control,marker}});
   }
  }
  if(cameraFocusOverride)pivot.copy(cameraFocusOverride);else pivot.set(p.x,p.y+1.52,p.z);dispatch('scene.ready');
 };
 const interact=()=>{
  if(!enabled.checked)return;
  if(seated){standUp();return}
  if(nearest||interaction.menuTargetId)interaction.execute();
 };
 button.addEventListener('click',interact);
 window.addEventListener('keydown',e=>{const target=e.target;if(computer.active)return;if(e.key==='Escape'&&!curtainPanel.hidden){closeCurtain();e.preventDefault();return}if(ride||climb||document.body.classList.contains('demo-handheld-open')||!curtainPanel.hidden||(target instanceof Element&&target.matches('input,select,textarea'))||e.repeat)return;if(e.key==='Escape'){if(pendingComputerTrip&&navigator.destination===pendingComputerTrip)navigator.cancel();if(interaction.closeMenu()){e.preventDefault();return}const ids=nearby.map(item=>item.id);const hadBubble=interaction.dismiss();for(const id of ids)dismissed.dismiss(id);if(ids.length){nearby=[];nearest=undefined;dispatch('interaction.dismiss',{ids})}if(ids.length||hadBubble){e.preventDefault();interaction.update([])}}else if(e.key.toLowerCase()==='e'){e.preventDefault();interact()}else if(e.key==='Tab'&&(nearest||interaction.menuTargetId)){e.preventDefault();interaction.next()}});
 enabled.addEventListener('change',()=>{resetExterior();opts.controls.enabled=!enabled.checked;content.visible=enabled.checked;dispatch(enabled.checked?'demo.enabled':'demo.disabled')});
 select.addEventListener('change',()=>{mode=select.value as SharedCameraMode;pitch=SHARED_CAMERA_MODES[mode].pitch;if(!syncingCamera)gameConsole.updatePrefs({cameraFollowMode:mode});dispatch('camera.mode',{mode})});
 let pointerId:number|null=null,originX=0,originY=0,moved=false;
 opts.canvas.addEventListener('pointerdown',e=>{
  if(!enabled.checked||e.button!==0||!e.isPrimary)return;
  pointerId=e.pointerId;dragging=true;moved=false;originX=lastX=e.clientX;originY=lastY=e.clientY;
  opts.canvas.setPointerCapture(e.pointerId);
 });
 opts.canvas.addEventListener('pointermove',e=>{
  if(!enabled.checked||!dragging||e.pointerId!==pointerId)return;
  moved ||= Math.hypot(e.clientX-originX,e.clientY-originY)>5;
  if(!moved)return;
  yaw-=(e.clientX-lastX)*.006;
  pitch=THREE.MathUtils.clamp(pitch+(e.clientY-lastY)*.005,-.16,1.35);
  lastX=e.clientX;lastY=e.clientY;
 });
 opts.canvas.addEventListener('pointerup',e=>{
  if(e.pointerId!==pointerId)return;
  dragging=false;pointerId=null;
  if(!moved&&Math.hypot(e.clientX-originX,e.clientY-originY)<=5)pickAt(e.clientX,e.clientY);
 });
 for(const type of ['pointercancel','lostpointercapture'] as const)opts.canvas.addEventListener(type,e=>{
  if(e.pointerId===pointerId){pointerId=null;dragging=false}
 });
 opts.canvas.addEventListener('wheel',e=>{
  if(!enabled.checked||e.ctrlKey||e.metaKey)return;
  e.preventDefault();
  zoom=THREE.MathUtils.clamp(zoom+e.deltaY*.00085,.58,1.48);
 },{passive:false});
 const reset=()=>{yaw=0;pitch=SHARED_CAMERA_MODES[mode].pitch;zoom=1;resetExterior();const p=opts.hero.position;pivot.set(p.x,p.y+1.52,p.z)};
 const movement=(side:number,forward:number)=>cameraRelativeMovement(side,-forward,exterior.yaw);
 const probeEye=new THREE.Vector3(),probeOrigin=new THREE.Vector3(),probeLocalEnd=new THREE.Vector3();
 function asTarget(item:Interactable):NearbyInteractionTarget{
   if(item.computer)return {id:item.id,position:item.markerPosition,computer:{label:item.label}};
   if(item.seat)return {id:item.id,position:item.markerPosition,seat:{label:item.label,occupied:seated?.seat===item.seat,lying:!!item.seat.bed}};
   const vehicleDoor=item.vehicle?(picked?.item===item&&picked.door)||nearestVehicleDoor(item.vehicle,opts.hero.position):undefined;
   const character=isCharacter(item);
   return {id:item.id,position:character?item.position:item.markerPosition,character,showInspect:failedDoors.has(item.id),point:item.point,vehicle:item.vehicle?{label:item.vehicle.label,doorLabel:vehicleDoor?.door.label,isOpen:(vehicleDoor?.door.target??0)>=.5}:undefined,curtain:item.curtain,lift:item.lift?{label:item.label,up:item.lift.from===0,destinations:item.lift.spec.stops.map((stop,index)=>({label:stop.label,index})).filter(stop=>stop.index!==item.lift!.from),control:item.lift.control,openDoors:!item.lift.spec.available(item.lift.from)}:undefined,ladder:item.ladder?{label:item.ladder.spec.label,up:item.ladder.up}:undefined,window:item.window?{label:item.window.label,mechanism:item.window.mechanism,isOpen:item.window.getOpen()}:undefined};
 }
 function isCharacter(item:Interactable){
  return isCharacterInteraction({id:item.id,character:item.type==='npc.interact',point:item.point});
 }
 function available(item:Interactable){
  if(seated)return item.seat===seated.seat;
  if(item.id==='demo-zone')return false;
  const p=opts.hero.position,s=currentScale;
  if(item.lift){
   const {spec,control,from}=item.lift,inside=spec.inside(p.x/s,p.z/s);
   if(control==='hall'?(inside||!spec.canCall(from)):(!inside||!spec.parkedAt(from)))return false;
  }
  return !item.curtain?.canInteract||item.curtain.canInteract(p.x/s,p.z/s);
 }
 function markerAt(item:Interactable){
  if(item.seat) return item.position.clone().addScaledVector(new THREE.Vector3(Math.sin(item.seat.facing)*.24,.19,Math.cos(item.seat.facing)*.24),currentScale);
  const marker=item.computer?.screen??item.point?.markerObject??item.window?.markerObject??item.lift?.marker;
  if(marker){const v=marker.getWorldPosition(new THREE.Vector3());if(item.window)v.y+=1.2*currentScale;return v}
  const door=item.vehicle?nearestVehicleDoor(item.vehicle,opts.hero.position):undefined;
  if(door)return door.position.clone();
  const v=item.position.clone();v.y=item.point?.markerY!==undefined?item.point.markerY*currentScale:v.y+1.3*currentScale;
  return v;
 }
 const furnitureRay=new THREE.Raycaster(),interactionEye=new THREE.Vector3();
 function clearFromPlayer(item:Interactable,position:THREE.Vector3){
  if(seated&&item.seat===seated.seat)return true;
  const p=opts.hero.position,s=currentScale,point=item.point;
  const eyeHeight=point?.npcProfile&&point.markerY!==undefined?point.markerY-(point.y??0)/s:1.2;
  const ignore=[...(item.window?.colliders??[])];
  if(point?.furnitureBody&&point.pickObjects){
   interactionEye.copy(p).y+=eyeHeight*s;
   if(furniturePartBlocked(furnitureRay,interactionEye,position,point.furnitureBody.object,point.pickObjects,.025*s))return false;
   ignore.push(point.furnitureBody.collider);
  }
  if(item.computer?.deskCollider)ignore.push(item.computer.deskCollider);
  if(point?.doorRef?.collider)ignore.push(point.doorRef.collider);
  return !concealedByAccessFog(accessVolumes,position)&&!interactionBlocked(
   {x:p.x/s,y:p.y/s+eyeHeight,z:p.z/s},{x:position.x/s,y:position.y/s,z:position.z/s},
   currentModel?.userData.demoColliders??[],ignore);
 }
 function pickRoots(item:Interactable):THREE.Object3D[]{
  if(item.seat?.pickObject)return [item.seat.pickObject];
  if(item.seat?.bed)return [item.seat.bed.object];
  if(item.computer)return [item.computer.device];
  if(item.point?.pickObjects)return item.point.pickObjects;
  return [item.point?.markerObject,item.window?.markerObject,item.curtain?.group,item.lift?.marker,item.vehicle?.object].filter((o):o is THREE.Object3D=>!!o);
 }
 const pointerRay=new THREE.Raycaster(),pointerNdc=new THREE.Vector2();
 function sceneSurfaces(){
  const roots=currentModel?[currentModel]:[];
  for(const item of vehicleItems){
   const object=item.vehicle!.object;
   if(!ownsSurface(roots,object))roots.push(object);
  }
  return roots;
 }
 function ownsHit(item:Interactable,hit:THREE.Intersection){
  return item.curtain?.picksInstance?item.curtain.picksInstance(hit.object,hit.instanceId):ownsSurface(pickRoots(item),hit.object);
 }
 function pickedVisible(checkGeometry:boolean){
  if(!picked||!available(picked.item))return false;
  const {item,mesh,local}=picked,world=mesh?mesh.localToWorld(local.clone()):local;
  for(let node=mesh;node;node=node.parent??undefined)if(!node.visible)return false;
  const ndc=world.clone().project(opts.camera);
  if(ndc.z< -1||ndc.z>1||Math.abs(ndc.x)>1||Math.abs(ndc.y)>1||!clearFromPlayer(item,world))return false;
  if(checkGeometry){
   pointerRay.setFromCamera(pointerNdc.set(ndc.x,ndc.y),opts.camera);
   const roots=sceneSurfaces(),hit=firstPickSurface(pointerRay,roots);
   if(hit&&hit.distance+currentScale*.10<pointerRay.ray.origin.distanceTo(world)&&!ownsHit(item,hit))return false;
   // Cutaway walls still block the actor through their colliders. Check physical
   // floors as well, even when the camera has hidden the slab above the player.
   const eye=opts.hero.position.clone();eye.y+=1.2*currentScale;
   const delta=world.clone().sub(eye);
   const actorRay=new THREE.Raycaster(eye,delta.clone().normalize(),.02,Math.max(.02,delta.length()-.12*currentScale));
   actorRay.camera=opts.camera;
   const obstacle=firstPickSurface(actorRay,roots,true);
   if(obstacle&&!ownsHit(item,obstacle))return false;
  }
  return true;
 }
 function pickAt(x:number,y:number){
  if(!enabled.checked||!currentModel||ride||climb||!curtainPanel.hidden||document.body.classList.contains('demo-handheld-open'))return;
  const rect=opts.canvas.getBoundingClientRect();
  pointerNdc.set((x-rect.left)/rect.width*2-1,1-(y-rect.top)/rect.height*2);
  opts.camera.updateMatrixWorld();
  pointerRay.setFromCamera(pointerNdc,opts.camera);
  const hit=firstPickSurface(pointerRay,sceneSurfaces());
  let best:Interactable|undefined,at:THREE.Vector3|undefined,mesh:THREE.Object3D|undefined,bestPixels=12;
  for(const item of [...items,...vehicleItems]){
   if(isCharacter(item)||!available(item)||(item.ladder&&!nearby.includes(item)))continue;
   const roots=pickRoots(item);
   if(hit&&item.seat && Math.abs(hit.point.y-item.position.y)<.10*currentScale &&
     Math.hypot(hit.point.x-item.position.x,hit.point.z-item.position.z)<.78*currentScale){
    best=item;at=hit.point;break;
   }
   if(hit&&ownsHit(item,hit)){
    best=item;at=hit.point;mesh=hit.object;break;
   }
   // Older interactables can register a location without a dedicated picking mesh.
   if(roots.length||item.curtain?.picksInstance)continue;
   const anchor=markerAt(item),screen=anchor.clone().project(opts.camera);
   if(screen.z< -1||screen.z>1)continue;
   const pixels=Math.hypot((screen.x-pointerNdc.x)*rect.width/2,(screen.y-pointerNdc.y)*rect.height/2);
   if(pixels>=bestPixels||(hit&&hit.distance+.12*currentScale<pointerRay.ray.origin.distanceTo(anchor)))continue;
   best=item;at=anchor;bestPixels=pixels;
  }
  if(!best||!at)return;
  const door=best.vehicle?nearestVehicleDoor(best.vehicle,new THREE.Vector3(at.x,best.position.y,at.z)):undefined;
  const previous=picked;
  picked={item:best,mesh,local:mesh?mesh.worldToLocal(at.clone()):at.clone(),door};
  if(!pickedVisible(true)){picked=previous;return}
  best.markerPosition=at.clone();
  interaction.activateObject(asTarget(best));
 }
 let lastLiveMinute=-1;
 const tick=(dt:number,model:THREE.Object3D|null,id:string,move:{x:number;z:number},jumpOffset:number,sceneName:string)=>{
  mapStore.update(model,sceneName,opts.hero.position,move,jumpOffset);
  const liveMinute=timeMode==='cycle'?Math.floor(performance.now()/1000):Math.floor(Date.now()/60000);if((timeMode==='auto'||timeMode==='realtime'||timeMode==='cycle')&&liveMinute!==lastLiveMinute){lastLiveMinute=liveMinute;applyEnvironment()}
  if(particles.visible){particles.position.set(opts.hero.position.x,opts.hero.position.y,opts.hero.position.z);for(let i=0;i<700;i++){const k=i*3+1;particlePositions[k]-=dt*(weather==='snow'?3:weather==='hail'?22:16);if(particlePositions[k]<0)particlePositions[k]+=22}(particlesGeo.attributes.position as THREE.BufferAttribute).needsUpdate=true}
  setScene(model,id);
  if(pendingComputerTrip&&navigator.destination!==pendingComputerTrip)pendingComputerTrip=undefined;
  if(!enabled.checked){
   if(model?.userData.demoLifts?.length){model.userData.updateInterior?.(opts.hero.position,opts.camera.position,dt);followLift()}
   return;
  }
  if(computer.tick(dt)){model?.userData.updateInterior?.(opts.hero.position,opts.camera.position,dt,opts.hero.scale.y);return}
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
  model?.userData.updateInterior?.(p,opts.camera.position,dt,opts.hero.scale.y);
  followLift();
  if(model?.userData.demoDoors)updateProximityAutoDoors3D(model.userData.demoDoors,[{x:p.x/currentScale,y:p.y/currentScale,z:p.z/currentScale}],dt);
  for(const win of (model?.userData.demoWindows??[]) as DemoWindow[])win.tick(dt);
  if(id!=='sunken-plaza')for(const mesh of model?.userData.demoNpcs??[])mesh.rotation.y=opts.camera.rotation.y;
  const npc=content.getObjectByName('Demo_NPC');if(npc)npc.rotation.y=opts.camera.rotation.y;
  vehicleItems=opts.getVehicles().map(vehicle=>({id:`vehicle:${vehicle.id}`,type:'vehicle.interact',label:vehicle.label,position:closestVehiclePoint(vehicle,p),radius:2.5,vehicle,detail:{vehicleId:vehicle.id}}));
  nearby=[...items,...vehicleItems].filter(item=>{
   const distance=Math.hypot(p.x-item.position.x,p.z-item.position.z),height=Math.abs(p.y-item.position.y);
   const hidden=dismissed.isDismissed(item.id,distance<=item.radius+1&&height<3.5);
   if(hidden||distance>item.radius||height>=2.5||!available(item))return false;
   item.markerPosition=markerAt(item);
   return clearFromPlayer(item,item.markerPosition);
  }).sort((a,b)=>Math.hypot(p.x-a.position.x,p.z-a.position.z)-Math.hypot(p.x-b.position.x,p.z-b.position.z));
  nearest=nearby[0];
  // At the rear wall the default camera would look through the building and
  // end up inside the wall. Face the exterior while approaching the ladder.
  if(nearest?.ladder?.up&&!dragging&&p.z<nearest.ladder.spec.z*currentScale&&Math.cos(yaw)>0)yaw=Math.PI;
  if(picked&&picked.item.id!==interaction.menuTargetId)picked=undefined;
  if(picked&&!pickedVisible(false)){interaction.closeMenu();picked=undefined}
  interaction.update(ride||climb?[]:nearby.map(asTarget),picked?asTarget(picked.item):undefined);
  button.disabled=!nearest;prompt.textContent=Date.now()<messageUntil?message:nearest?'按 E：'+nearest.label:'靠近 NPC 或标记，按 E 交互';
  const inZone=items.some(item=>item.id==='demo-zone'&&Math.hypot(p.x-item.position.x,p.z-item.position.z)<1.15);
  if(inZone&&!insideZone)dispatch('zone.enter',{id:'demo-zone'});insideZone=inZone;
  if(cameraFocusOverride&&Math.hypot(move.x,move.z)>.05)cameraFocusOverride=null;
  const focusGoal=cameraFocusOverride?cameraFocusOverride:new THREE.Vector3(p.x,p.y+1.52,p.z);
  pivot.lerp(focusGoal,Math.min(1,dt*14));
  const lifts=model?.userData.demoLifts as DemoLift[]|undefined;
  let cabinWeight=0,activeLift:DemoLift|undefined;
  for(const lift of lifts??[]){
    cabinWeight=lift.passengerFocus(p,cabinFocus);
    if(cabinWeight>0){activeLift=lift;break}
  }
  // Use one orbit through the doorway. The lens depends on room scale, never on yaw.
  const cabinFov=THREE.MathUtils.lerp(86,78,THREE.MathUtils.smoothstep(currentScale,.4,1));
  const wantedFov=THREE.MathUtils.lerp(exteriorFov,cabinFov,cabinWeight);
  const nextFov=THREE.MathUtils.damp(opts.camera.fov,wantedFov,8,dt);
  setFov(Math.abs(nextFov-wantedFov)<.03?wantedFov:nextFov);
  if(cabinWeight)pivot.lerp(cabinFocus,cabinWeight);
  if(mode==='chase'&&!dragging&&Math.hypot(move.x,move.z)>.12){const desired=Math.atan2(-move.x,-move.z);let diff=desired-yaw;while(diff>Math.PI)diff-=Math.PI*2;while(diff< -Math.PI)diff+=Math.PI*2;yaw+=diff*Math.min(1,dt*2.6)}
  const spec=SHARED_CAMERA_MODES[mode],damp=Math.min(1,dt*8.5);
  const desiredDistance=THREE.MathUtils.lerp(spec.dist,3.15,cabinWeight)*zoom;
  const desiredPitch=THREE.MathUtils.lerp(pitch,THREE.MathUtils.clamp(pitch*.55,.16,.46),cabinWeight);
  smoothedDist+=(desiredDistance-smoothedDist)*damp;smoothedPitch+=(desiredPitch-smoothedPitch)*damp;
  const cameraColliders=(model?.userData.getCameraColliders?.()??model?.userData.demoColliders??[]) as TownCollider[];
  const occluders=model?.userData.previewCameraOccluders as THREE.Object3D[]|undefined;
  probeOrigin.copy(pivot).divideScalar(currentScale);
  const near=normalNear,half=near*Math.tan(THREE.MathUtils.degToRad(opts.camera.fov/2));
  const padding=Math.max(.24,Math.hypot(near,half,half*opts.camera.aspect)+.035)/currentScale;
  const base=p.y/currentScale;
  const clearance=(angle:number,elevation:number)=>{
    const pos=cameraOrbitPosition(pivot,angle,elevation,smoothedDist);
    probeEye.set(pos.x,pos.y,pos.z);
    probeLocalEnd.copy(probeEye).divideScalar(currentScale);
    let fraction=1;
    for(const wall of cameraColliders){
      const height=wall.height??9.5;
      if(wall.disabled||height<2.85)continue;
      fraction=Math.min(fraction,colliderEntry(probeOrigin,probeLocalEnd,wall,
        (wall.minY??base-1)-padding,(wall.maxY??base+height)+padding,padding));
    }
    if(lifts)for(const lift of lifts){
      fraction=Math.min(fraction,lift.hallClipFraction(p,pivot,probeEye),lift.cameraClip(probeOrigin,probeLocalEnd,padding,lift===activeLift?cabinWeight:0));
    }
    let distance=smoothedDist*fraction;
    if(occluders?.length){
      cameraRay.set(pivot,cameraDirection.subVectors(probeEye,pivot).normalize());cameraRay.far=distance;
      const hit=cameraRay.intersectObjects(occluders,false).find(item=>item.object.visible);
      if(hit)distance=Math.max(0,hit.distance-.5);
    }
    return distance;
  };
  exterior.update(yaw,smoothedPitch,dt,clearance);
  const pos=cameraOrbitPosition(pivot,exterior.yaw,exterior.pitch,exterior.distance);
  const close=1-THREE.MathUtils.smoothstep(exterior.distance,.7,3.7);
  const nearHeight=p.y+Math.min(3.6,4.1*currentScale);
  pos.y+=(1-cabinWeight)*close*Math.max(0,nearHeight-pos.y);
  const floor=opts.surface(pos.x,pos.z,p.y);
  if(floor<=p.y+1.01)pos.y+=(1-cabinWeight)*Math.max(0,floor+1.05-pos.y);
  opts.camera.position.set(pos.x,pos.y,pos.z);
  const sky=Math.max(0,(.24-exterior.pitch)*8.5);
  cabinFocus.set(pivot.x,pivot.y+.68+sky,pivot.z);
  cabinFocus.x-=close*.12*Math.sin(exterior.yaw);
  cabinFocus.z-=close*.12*Math.cos(exterior.yaw);
  cabinFocus.y=THREE.MathUtils.lerp(cabinFocus.y,p.y+1.35,close);
  cabinFocus.lerp(pivot,cabinWeight);
  opts.camera.lookAt(cabinFocus);
  const forward=opts.camera.getWorldDirection(cameraDirection);
  const pivotDepth=probeEye.subVectors(pivot,opts.camera.position).dot(forward);
  const footDepth=probeEye.subVectors(p,opts.camera.position).dot(forward);
  setNear(exterior.foregroundNear(normalNear,pivotDepth,footDepth+Math.min(0,forward.y*opts.hero.scale.y)));

 };
 const api={on:(fn:(e:DemoEvent)=>void)=>{listeners.add(fn);return()=>listeners.delete(fn)},emit:dispatch,addInteractable:(item:{id:string;type:string;label:string;x:number;y:number;z:number;radius?:number;detail?:unknown})=>{items.push({id:item.id,type:item.type,label:item.label,position:new THREE.Vector3(item.x,item.y,item.z),radius:item.radius??2.5,detail:item.detail})},getState:()=>({enabled:enabled.checked,scene:currentScene,mode,nearby:nearest?.id??null,seat:computer.pose?.seat.id??seated?.seat.id??null,position:opts.hero.position.toArray()})};
 (window as typeof window & {pixelWorldDemo?:typeof api}).pixelWorldDemo=api;
 opts.controls.enabled=false;
 const setEnvironmentPreset=(preset:{weather?:WeatherKind;tempC?:number;timeMode?:'day'|'dusk'|'night'})=>{
  if(preset.weather!==undefined)weatherSelect.value=preset.weather;
  if(preset.tempC!==undefined){tempMode='manual';manualTemp=preset.tempC}
  if(preset.timeMode!==undefined){
   timeMode='custom';
   customMinutes=preset.timeMode==='day'?720:preset.timeMode==='dusk'?1095:1380;
  }
  applyEnvironment();
 };
 const getEnvironmentState=()=>({
  weather,
  tempC:tempMode==='manual'?manualTemp:22,
  timeMode:(customMinutes>=1260||customMinutes<330?'night':customMinutes>=1020?'dusk':'day') as 'day'|'dusk'|'night',
  solarPhase:lastSolarPhase,
 });
 const getRenderPrefs=()=>renderPrefs;
 let lastWeatherHudOverrideKey='';
 const setWeatherHudOverride=(ov:{kind:WeatherKind;labelZh:string;tempDeltaC:number}|null)=>{
  const nextKey=ov?`${ov.kind}|${ov.labelZh}|${ov.tempDeltaC}`:'';
  if(nextKey===lastWeatherHudOverrideKey)return;
  lastWeatherHudOverrideKey=nextKey;
  const solar=computeSolarDayNight(31.23,121.47,Date.now(),timeMode,timeMode==='cycle'?computeAcceleratedDayMinutes(performance.now()/1000):customMinutes);
  const baseTemp=tempMode==='manual'?manualTemp:22;
  const wInfo=ov
   ? {...buildWeatherInfo(ov.kind,baseTemp+ov.tempDeltaC,0,'fallback','Demo 世界'),label:ov.labelZh}
   : buildWeatherInfo(weather,baseTemp,0,'fallback','Demo 世界');
  hud.update({weather:wInfo,solar,musicOn:audioEnabled,track:BGM_TRACK_LABELS[trackSelect.value as BgmTrackId]});
 };
 const setCameraView=(view:{zoom?:number;yaw?:number;pitch?:number;focus?:THREE.Vector3|null;snap?:boolean})=>{
  if(view.focus!==undefined)cameraFocusOverride=view.focus?view.focus.clone():null;
  if(view.zoom!==undefined)zoom=Math.max(0.26,Math.min(2.4,view.zoom));
  if(view.yaw!==undefined)yaw=view.yaw;
  if(view.pitch!==undefined)pitch=Math.max(0.14,Math.min(1.15,view.pitch));
  if(view.snap){
   if(cameraFocusOverride)pivot.copy(cameraFocusOverride);
   smoothedDist=SHARED_CAMERA_MODES[mode].dist*zoom;
   smoothedPitch=pitch;
   exterior.reset(yaw);
  }
 };
 return {tick,movement,reset,navigator,standUp,setEnvironmentPreset,getEnvironmentState,getRenderPrefs,setWeatherHudOverride,setCameraView,get seated(){return computer.pose??seated},get usingComputer(){return computer.active},clearSeat:()=>{computer.reset();seated=undefined},announce:(text:string)=>interaction.speak(text,opts.hero.position),emit:dispatch,rotate:(delta:number)=>{yaw+=delta},isEnabled:()=>enabled.checked,isClimbing:()=>Boolean(climb||ride)};
}
