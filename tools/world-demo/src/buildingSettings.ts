import type { ResidentialOutdoorOptions } from '../../../src/world3d/residentialOutdoor3D';
import type { StorefrontStyle } from '../../../src/world3d/storefrontSign3D';
import { DEFAULT_MART_FEATURES, DEFAULT_MART_SHELF_SCALE, type MartFeatures } from '../../../src/world3d/interiors/martFixtures3D';
import {defaultHouseholdOptions,resolveHouseholdOptions,type HouseholdOptions} from './gallery/household';
import {DEFAULT_PARKING,EMPTY_PARKING,parkingTargets,type ParkingSettings,type ParkingSide} from './buildingParking';

import {arcadeTextLimit,resolveArcadeText,entranceSignStyles,type EntranceSignStyle,defaultGlassTowerOptions, officeFloorRange, resolveOptions as resolveTowerOptions, type GlassTowerOptions} from './glassTower/plan';

export interface GalleryOptions extends HouseholdOptions {drying:boolean;laundrySeed:number;railingStyle:'solid'|'slatted';railingColor:string;floors:number;corridorWidth:number}
export const DEFAULT_GALLERY_OPTIONS:GalleryOptions={...defaultHouseholdOptions,drying:true,laundrySeed:1,railingStyle:'solid',railingColor:'#3a4b4c',floors:2,corridorWidth:6.4};
export interface DemoBuildingOptions { storefrontStyle: StorefrontStyle; outdoor: ResidentialOutdoorOptions; posterWear: number; mart: MartFeatures; martShelfScale:number;gallery:GalleryOptions;tower:GlassTowerOptions;parking:ParkingSettings }
const KEY = 'pixel-world-demo-building-options-v1';
const defaults = ():DemoBuildingOptions => ({ storefrontStyle: 'friendly', outdoor: { frontYard: true, sideYard: false, parking: false }, posterWear: .4, mart:{...DEFAULT_MART_FEATURES},martShelfScale:DEFAULT_MART_SHELF_SCALE,gallery:{...DEFAULT_GALLERY_OPTIONS},tower:{...defaultGlassTowerOptions},parking:Object.fromEntries(Object.entries(DEFAULT_PARKING).map(([id,config])=>[id,{...config}])) });

export function readDemoBuildingOptions(): DemoBuildingOptions {
  const fallback=defaults();
  try {
    const value=JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (!value || typeof value !== 'object') return fallback;
    return {
      storefrontStyle: ['friendly','seven','lawson'].includes(value.storefrontStyle) ? value.storefrontStyle : fallback.storefrontStyle,
      posterWear: typeof value.posterWear==='number'&&Number.isFinite(value.posterWear) ? Math.max(0,Math.min(1,value.posterWear)) : fallback.posterWear,
      mart:Object.fromEntries((Object.keys(DEFAULT_MART_FEATURES) as (keyof MartFeatures)[]).map(key=>[key,typeof value.mart?.[key]==='boolean'?value.mart[key]:fallback.mart[key]])) as unknown as MartFeatures,
      martShelfScale:typeof value.martShelfScale==='number'&&Number.isFinite(value.martShelfScale)?Math.max(.8,Math.min(1.6,value.martShelfScale)):fallback.martShelfScale,
      parking:value.parking&&typeof value.parking==='object'?Object.fromEntries(Object.entries(value.parking).flatMap(([id,raw])=>{
        if(!raw||typeof raw!=='object')return [];const p=raw as Record<string,unknown>;
        const legacyHotel=id==='architecture:hotel'&&value.parkingDefaultsVersion!==2&&p.front===true&&p.back!==true&&p.left!==true&&p.right!==true&&p.count===2;
        return [[id,{front:p.front===true,back:legacyHotel||p.back===true,left:p.left===true,right:p.right===true,count:legacyHotel?4:typeof p.count==='number'&&Number.isSafeInteger(p.count)&&p.count>0?p.count:2}]];
      })):fallback.parking,
      tower:resolveTowerOptions(value.tower ?? {}),
      gallery:{
        ...resolveHouseholdOptions(value.gallery??{}),
        drying:typeof value.gallery?.drying==='boolean'?value.gallery.drying:fallback.gallery.drying,
        laundrySeed:Number.isInteger(value.gallery?.laundrySeed)?Math.abs(value.gallery.laundrySeed)%100000:fallback.gallery.laundrySeed,
        railingStyle:value.gallery?.railingStyle==='slatted'?'slatted':'solid',
        railingColor:typeof value.gallery?.railingColor==='string'&&/^#[0-9a-f]{6}$/i.test(value.gallery.railingColor)?value.gallery.railingColor:fallback.gallery.railingColor,
        floors:Number.isSafeInteger(value.gallery?.floors)&&value.gallery.floors>=2?value.gallery.floors:fallback.gallery.floors,
        corridorWidth:typeof value.gallery?.corridorWidth==='number'&&Number.isFinite(value.gallery.corridorWidth)&&value.gallery.corridorWidth>=3.2?value.gallery.corridorWidth:fallback.gallery.corridorWidth,
      },
      outdoor: {
        frontYard: typeof value.outdoor?.frontYard === 'boolean' ? value.outdoor.frontYard : fallback.outdoor.frontYard,
        sideYard: typeof value.outdoor?.sideYard === 'boolean' ? value.outdoor.sideYard : fallback.outdoor.sideYard,
        parking: typeof value.outdoor?.parking === 'boolean' ? value.outdoor.parking : fallback.outdoor.parking,
      },
    };
  } catch { return fallback; }
}

/** Demo-specific controls retain the game's setting-card and button styles. */
export function createBuildingOptionsControl(): HTMLElement {
  const container=document.createElement('div'); container.className='demo-building-options settings-stack';
  const styleCard=document.createElement('section');styleCard.className='settings-card';
  styleCard.innerHTML='<div class="settings-card-head is-stacked"><strong>商店风格</strong><small>调整便利店外观和招牌</small><div class="inline-icon-row" data-building-style></div></div>';
  const options=styleCard.querySelector<HTMLElement>('[data-building-style]')!;
  let state=readDemoBuildingOptions();
  const styleButtons:{value:StorefrontStyle;button:HTMLButtonElement}[]=[];
  const toggles:{key:keyof ResidentialOutdoorOptions;button:HTMLButtonElement}[]=[];
  const martToggles:{key:keyof MartFeatures;button:HTMLButtonElement}[]=[];
  const railingButtons:{value:GalleryOptions['railingStyle'];button:HTMLButtonElement}[]=[];
  let dryingButton:HTMLButtonElement|undefined;
  let updateParkingControls=()=>{};
  const refresh=()=>{
    for(const {value,button} of styleButtons){const selected=state.storefrontStyle===value;button.className=`lcd-subtab${selected?' active':''}`;button.setAttribute('aria-pressed',String(selected))}
    for(const {key,button} of toggles){const on=state.outdoor[key];button.className=`px-switch${on?' is-on':''}`;button.textContent=on?'开':'关';button.setAttribute('aria-checked',String(on))}
    for(const {key,button} of martToggles){const on=state.mart[key];button.className=`px-switch${on?' is-on':''}`;button.textContent=on?'开':'关';button.setAttribute('aria-checked',String(on))}
    for(const {value,button} of railingButtons){const selected=state.gallery.railingStyle===value;button.className=`lcd-subtab${selected?' active':''}`;button.setAttribute('aria-pressed',String(selected))}
    if(dryingButton){dryingButton.className=`px-switch${state.gallery.drying?' is-on':''}`;dryingButton.textContent=state.gallery.drying?'开':'关';dryingButton.setAttribute('aria-checked',String(state.gallery.drying))}
    updateParkingControls();
  };
  const apply=()=>{try{localStorage.setItem(KEY,JSON.stringify({...state,parkingDefaultsVersion:2}))}catch{}refresh();window.dispatchEvent(new CustomEvent('demo-building-options',{detail:state}))};
  for(const [value,label] of [['friendly','友好商店'],['seven','7-ELEVEN 风格'],['lawson','LAWSON 风格']] as const){
    const button=document.createElement('button');button.type='button';button.textContent=label;button.addEventListener('click',()=>{state={...state,storefrontStyle:value};apply()});options.appendChild(button);styleButtons.push({value,button});
  }
  const wearCard=document.createElement('section');wearCard.className='settings-card';
  wearCard.innerHTML='<div class="settings-card-head"><strong>贴纸新旧程度</strong><span data-poster-wear-value></span></div><input class="pkb-range is-amber" type="range" min="0" max="100" step="10" aria-label="贴纸新旧程度"><small>越旧，边缘磨损和褪色越明显</small>';
  const wear=wearCard.querySelector<HTMLInputElement>('input')!,wearValue=wearCard.querySelector<HTMLElement>('[data-poster-wear-value]')!;
  wear.value=String(Math.round(state.posterWear*100));wear.style.setProperty('--val',`${wear.value}%`);wearValue.textContent=`${wear.value}%`;
  wear.addEventListener('input',()=>{wearValue.textContent=`${wear.value}%`;wear.style.setProperty('--val',`${wear.value}%`)});
  wear.addEventListener('change',()=>{state={...state,posterWear:Number(wear.value)/100};apply()});
  const martCard=document.createElement('section');martCard.className='settings-card';
  martCard.innerHTML='<div class="settings-card-head is-stacked"><strong>便利店设施</strong><small>独立选择陈设，保留入口和货架间的通道</small></div>';
  for(const [key,label] of [['checkout','收银台'],['atm','ATM'],['drinks','饮料柜'],['chilled','冷藏柜'],['freezer','卧式冰柜']] as const){
    const row=document.createElement('div');row.className='settings-card-head';const text=document.createElement('span');text.textContent=label;
    const button=document.createElement('button');button.type='button';button.setAttribute('role','switch');button.setAttribute('aria-label',label);
    button.addEventListener('click',()=>{state={...state,mart:{...state.mart,[key]:!state.mart[key]}};apply()});row.append(text,button);martCard.appendChild(row);martToggles.push({key,button});
  }
  const shelfRow=document.createElement('div');shelfRow.innerHTML='<div class="settings-card-head"><span>货架高度</span><span data-shelf-value></span></div><input class="pkb-range is-amber" type="range" min="80" max="160" step="10" aria-label="货架高度">';
  const shelf=shelfRow.querySelector<HTMLInputElement>('input')!,shelfValue=shelfRow.querySelector<HTMLElement>('[data-shelf-value]')!;
  shelf.value=String(Math.round(state.martShelfScale*100));shelfValue.textContent=`${shelf.value}%`;shelf.style.setProperty('--val',`${(Number(shelf.value)-80)/80*100}%`);
  shelf.addEventListener('input',()=>{shelfValue.textContent=`${shelf.value}%`;shelf.style.setProperty('--val',`${(Number(shelf.value)-80)/80*100}%`)});
  shelf.addEventListener('change',()=>{state={...state,martShelfScale:Number(shelf.value)/100};apply()});martCard.appendChild(shelfRow);
  const yardCard=document.createElement('section');yardCard.className='settings-card';
  yardCard.innerHTML='<div class="settings-card-head is-stacked"><strong>住宅用地</strong><small>调整建筑街区住宅；前院、侧院和停车位可组合，预留通往大门的步道</small></div>';
  for(const [key,label] of [['frontYard','前院'],['sideYard','侧院'],['parking','停车位']] as const){
    const row=document.createElement('div');row.className='settings-card-head';
    const text=document.createElement('span');text.textContent=label;
    const button=document.createElement('button');button.type='button';button.setAttribute('role','switch');button.setAttribute('aria-label',label);
    button.addEventListener('click',()=>{state={...state,outdoor:{...state.outdoor,[key]:!state.outdoor[key]}};apply()});
    row.append(text,button);yardCard.appendChild(row);toggles.push({key,button});
  }
  const towerCard=document.createElement('section');
  towerCard.className='settings-card';towerCard.dataset.sceneSettings='tower';
  towerCard.innerHTML='<div class="settings-card-head"><strong>玻璃大楼</strong></div><label class="demo-scene-config-row">办公层数<input type="number" aria-label="办公层数"></label><label class="demo-scene-config-row">办公布局<select aria-label="办公布局"><option value="studio">开放工作室</option><option value="meeting">会议套间</option></select></label>';
  const officeFloors=towerCard.querySelector('input')!,officeLayout=towerCard.querySelector('select')!;
  officeFloors.min=String(officeFloorRange.min);officeFloors.max=String(officeFloorRange.max);officeFloors.step=String(officeFloorRange.step);
  const signLabel=document.createElement('label');signLabel.className='demo-scene-config-row';signLabel.textContent='入口标识';
  const signPicker=document.createElement('select');signPicker.setAttribute('aria-label','入口标识');
  for(const [id,name] of Object.entries(entranceSignStyles))signPicker.add(new Option(name,id));
  signLabel.append(signPicker);towerCard.append(signLabel);
  signPicker.addEventListener('change',()=>{
    state={...state,tower:{...state.tower,entranceSign:signPicker.value as EntranceSignStyle}};apply();
  });
  const arcadeLabel=document.createElement('label');arcadeLabel.className='demo-scene-config-row';arcadeLabel.textContent='商廊门头文字';
  const arcadeInput=document.createElement('input');arcadeInput.type='text';arcadeInput.maxLength=arcadeTextLimit;
  arcadeInput.placeholder=defaultGlassTowerOptions.arcadeEntranceText;
  arcadeLabel.append(arcadeInput);towerCard.append(arcadeLabel);
  arcadeInput.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229)arcadeInput.blur()});
  arcadeInput.addEventListener('change',()=>{
    const text=resolveArcadeText(arcadeInput.value);
    arcadeInput.value=text;
    if(text===state.tower.arcadeEntranceText)return;
    state={...state,tower:{...state.tower,arcadeEntranceText:text}};apply();
  });
  const showTowerOptions=()=>{officeFloors.value=String(state.tower.officeFloors);officeLayout.value=state.tower.officeLayout;signPicker.value=state.tower.entranceSign;arcadeInput.value=state.tower.arcadeEntranceText};
  showTowerOptions();
  officeFloors.addEventListener('change',()=>{
    const n=officeFloors.valueAsNumber;
    if(!Number.isFinite(n)){showTowerOptions();return}
    state={...state,tower:resolveTowerOptions({...state.tower,officeFloors:n})};apply();
  });
  officeLayout.addEventListener('change',()=>{
    state={...state,tower:{...state.tower,officeLayout:officeLayout.value==='meeting'?'meeting':'studio'}};apply();
  });
  const residentCard=document.createElement('section');residentCard.className='settings-card gallery-resident-options';
  residentCard.dataset.sceneSettings='gallery-apartment';
  const residentTitle=document.createElement('strong');residentTitle.textContent='住户陈设';residentCard.append(residentTitle);
  const residentInputs: (()=>void)[]=[];
  function residentRow(label:string,input:HTMLInputElement) {
    const row=document.createElement('label');row.className='demo-scene-config-row';
    input.setAttribute('aria-label',label);row.append(label,input);residentCard.append(row);return row;
  }
  const seed=document.createElement('input');seed.type='number';seed.min='0';seed.max='4294967295';seed.step='1';
  residentRow('陈设种子',seed);
  residentInputs.push(()=>{seed.value=String(state.gallery.interiorSeed)});
  seed.addEventListener('change',()=>{
    if(!seed.value||!seed.validity.valid){seed.value=String(state.gallery.interiorSeed);return}
    state={...state,gallery:{...state.gallery,interiorSeed:seed.valueAsNumber}};apply();
  });
  const shuffle=document.createElement('button');shuffle.type='button';shuffle.className='lcd-subtab';shuffle.textContent='换一组陈设';
  shuffle.addEventListener('click',()=>{
    const next=crypto.getRandomValues(new Uint32Array(1))[0];
    state={...state,gallery:{...state.gallery,interiorSeed:next===state.gallery.interiorSeed?(next+1)>>>0:next}};apply();
  });
  residentCard.append(shuffle);
  for(const [key,label] of [['eastBedShare','床靠东墙的比例'],['furnitureSize','沙发与茶几尺寸'],['gamingDeskShare','电竞桌比例'],['floorTowerShare','台式主机落地比例'],['woodWarmth','木色深暖程度'],['storageDensity','收纳家具配备率'],['applianceDensity','小家电配备率'],['decorDensity','装饰疏密']] as const){
    const input=document.createElement('input');input.type='range';input.min='0';input.max='100';input.step='1';
    const row=residentRow(label,input),value=document.createElement('span');row.append(value);
    input.addEventListener('input',()=>{value.textContent=input.value+'%'});
    input.addEventListener('change',()=>{state={...state,gallery:{...state.gallery,[key]:input.valueAsNumber/100}};apply()});
    residentInputs.push(()=>{input.value=String(Math.round(state.gallery[key]*100));value.textContent=input.value+'%'});
  }
  const showResidents=()=>residentInputs.forEach(sync=>sync());showResidents();
  const galleryCard=document.createElement('section');galleryCard.className='settings-card';
  galleryCard.innerHTML='<div class="settings-card-head is-stacked"><strong>公寓外廊</strong><small>栏杆与晾晒物品只影响外廊公寓，走道保持畅通</small></div><div class="settings-card-head"><span>晾衣设施</span></div><div class="settings-card-head"><span>栏杆风格</span></div><div class="inline-icon-row" data-railing-style></div><label class="settings-card-head"><span>栏杆颜色</span><input type="color" aria-label="栏杆颜色"></label><button type="button" class="lcd-subtab" data-laundry-shuffle>重新搭配衣物</button>';
  const dimensions=document.createElement('div');dimensions.className='demo-gallery-dimensions';dimensions.innerHTML='<label>公寓楼层 <input type="number" min="2" step="1" aria-label="公寓楼层"></label><label>走廊宽度 <input type="number" min="3.2" step="0.2" aria-label="走廊宽度"></label>';
  const [floorInput,widthInput]=Array.from(dimensions.querySelectorAll('input'));floorInput.value=String(state.gallery.floors);widthInput.value=String(state.gallery.corridorWidth);
  floorInput.addEventListener('change',()=>{const n=Number(floorInput.value);if(!Number.isSafeInteger(n)||n<2){floorInput.value=String(state.gallery.floors);return}state={...state,gallery:{...state.gallery,floors:n}};apply()});
  widthInput.addEventListener('change',()=>{const n=Number(widthInput.value);if(!Number.isFinite(n)||n<3.2){widthInput.value=String(state.gallery.corridorWidth);return}state={...state,gallery:{...state.gallery,corridorWidth:n}};apply()});
  galleryCard.insertBefore(dimensions,galleryCard.children[1]);
  dryingButton=document.createElement('button');dryingButton.type='button';dryingButton.setAttribute('role','switch');dryingButton.setAttribute('aria-label','晾衣设施');
  dryingButton.addEventListener('click',()=>{state={...state,gallery:{...state.gallery,drying:!state.gallery.drying}};apply()});galleryCard.querySelectorAll('.settings-card-head')[1].appendChild(dryingButton);
  for(const [value,label] of [['solid','实心护栏'],['slatted','竖栅栏']] as const){const button=document.createElement('button');button.type='button';button.textContent=label;button.addEventListener('click',()=>{state={...state,gallery:{...state.gallery,railingStyle:value}};apply()});galleryCard.querySelector('[data-railing-style]')!.appendChild(button);railingButtons.push({value,button})}
  const color=galleryCard.querySelector<HTMLInputElement>('input[type=color]')!;color.value=state.gallery.railingColor;color.addEventListener('change',()=>{state={...state,gallery:{...state.gallery,railingColor:color.value}};apply()});
  galleryCard.querySelector('[data-laundry-shuffle]')!.addEventListener('click',()=>{state={...state,gallery:{...state.gallery,laundrySeed:(state.gallery.laundrySeed+1)%100000}};apply()});
  const parkingCard=document.createElement('section');parkingCard.className='settings-card';
  parkingCard.innerHTML='<div class="settings-card-head is-stacked"><strong>建筑停车位</strong><small>选建筑及位置；预留门前通道，空间不足时按实际地块减少车位。</small></div><label class="demo-scene-config-row">建筑 <select aria-label="停车位建筑"></select></label><div class="demo-parking-sides"></div><label class="demo-scene-config-row">每侧车位数 <input type="number" min="1" step="1" aria-label="每侧车位数"></label><small data-parking-status aria-live="polite"></small>';
  const parkingSelect=parkingCard.querySelector<HTMLSelectElement>('select')!,parkingCount=parkingCard.querySelector<HTMLInputElement>('input')!,parkingStatus=parkingCard.querySelector<HTMLElement>('[data-parking-status]')!;
  const parkingChecks=new Map<ParkingSide,HTMLInputElement>();let parkingScene='architecture',parkingReport:Record<string,Record<ParkingSide,{requested:number;placed:number}>>={};
  for(const [side,label] of [['front','前方'],['back','后方'],['left','左侧'],['right','右侧']] as const){
    const row=document.createElement('label');row.className='demo-scene-config-row';row.textContent=label;
    const check=document.createElement('input');check.type='checkbox';check.setAttribute('aria-label',`${label}停车位`);row.appendChild(check);parkingCard.querySelector('.demo-parking-sides')!.appendChild(row);parkingChecks.set(side,check);
    check.addEventListener('change',()=>{const id=parkingSelect.value;if(!id)return;const current=state.parking[id]??EMPTY_PARKING;state={...state,parking:{...state.parking,[id]:{...current,[side]:check.checked}}};apply()});
  }
  parkingCount.addEventListener('change',()=>{const id=parkingSelect.value,n=Number(parkingCount.value);if(!id||!Number.isSafeInteger(n)||n<1){updateParkingControls();return}state={...state,parking:{...state.parking,[id]:{...(state.parking[id]??EMPTY_PARKING),count:n}}};apply()});
  updateParkingControls=()=>{const config=state.parking[parkingSelect.value]??EMPTY_PARKING;for(const [side,check] of parkingChecks)check.checked=config[side];parkingCount.value=String(config.count);const stats=parkingReport[parkingSelect.value];const requested=stats?Object.values(stats).reduce((sum,s)=>sum+s.requested,0):0,placed=stats?Object.values(stats).reduce((sum,s)=>sum+s.placed,0):0;parkingStatus.textContent=requested?`已划 ${placed} / ${requested} 个车位${placed<requested?'；部分位置空间不足或与道路、建筑冲突':''}`:'选择需要设置车位的位置';};
  const selectParkingScene=(scene:string)=>{parkingScene=scene;const targets=parkingTargets(scene,state.gallery.corridorWidth),old=parkingSelect.value;parkingSelect.replaceChildren(...targets.map(target=>{const option=document.createElement('option');option.value=target.id;option.textContent=target.label;return option}));if(targets.some(target=>target.id===old))parkingSelect.value=old;updateParkingControls()};
  parkingSelect.addEventListener('change',updateParkingControls);
  window.addEventListener('demo-scene-change',event=>selectParkingScene((event as CustomEvent<string>).detail));
  window.addEventListener('demo-parking-report',event=>{const data=(event as CustomEvent<{scene:string;report:typeof parkingReport}>).detail;if(data.scene===parkingScene){parkingReport=data.report;updateParkingControls()}});
  parkingCard.dataset.sceneSettings='architecture gallery-apartment sunken-plaza tower bridged rural medieval cyberpunk modern';selectParkingScene('architecture');
  styleCard.dataset.sceneSettings='architecture sunken-plaza';martCard.dataset.sceneSettings='architecture sunken-plaza';wearCard.dataset.sceneSettings='architecture sunken-plaza';yardCard.dataset.sceneSettings='architecture';galleryCard.dataset.sceneSettings='gallery-apartment';
  window.addEventListener('demo-building-options',event=>{state=(event as CustomEvent<DemoBuildingOptions>).detail;showResidents();showTowerOptions();floorInput.value=String(state.gallery.floors);widthInput.value=String(state.gallery.corridorWidth);color.value=state.gallery.railingColor;wear.value=String(Math.round(state.posterWear*100));wearValue.textContent=`${wear.value}%`;wear.style.setProperty('--val',`${wear.value}%`);shelf.value=String(Math.round(state.martShelfScale*100));shelfValue.textContent=`${shelf.value}%`;shelf.style.setProperty('--val',`${(Number(shelf.value)-80)/80*100}%`);refresh()});
  container.append(parkingCard,styleCard,martCard,wearCard,yardCard,residentCard,galleryCard,towerCard);refresh();return container;
}
