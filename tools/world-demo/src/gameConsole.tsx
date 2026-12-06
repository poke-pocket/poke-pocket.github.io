import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { DemoMapStore } from './demoMapStore';
import { createRoot } from 'react-dom/client';
import { HandheldConsole, type AppSettingsPatch } from '../../../src/components/HandheldConsole';
import { createPet, SAVE_STORAGE_KEY } from '../../../src/utils/petEngine';
import {
  loadSharedSaveForDemo,
  mergeGameSettings,
  persistDemoSettings,
  SETTINGS_CHANNEL,
  SHARED_SETTINGS_STORAGE_KEY,
} from '../../../src/utils/sharedGameSettings';
import { DEFAULT_GAME_PREFS } from '../../../src/types/pet';
import type { LcdMode } from '../../../src/types/pet';
import { PixelItemImg } from '../../../src/components/PixelSprite';
import { PixelIcon } from '../../../src/components/PixelSprite';
import { HandheldMainMenu } from '../../../src/components/lcd/HandheldMainMenu';
import gameStyles from '../../../src/index.css?inline';
import { showDemoControlPage, type DemoControlPage } from './demoControls';

const noSubscription = () => () => {};

export function createGameConsole(onEnvironment: (patch: AppSettingsPatch) => void, controlsPanel: HTMLElement, map: DemoMapStore) {
  const host = document.createElement('div');
  host.id = 'demo-game-console';
  host.style.cssText = 'position:fixed;inset:0;z-index:100;display:none';
  document.body.appendChild(host);
  // A slotted light-DOM panel remains accessible to the existing road controls,
  // while its visible location is inside the handheld LCD.
  controlsPanel.slot = 'demo-controls';
  controlsPanel.classList.add('demo-console-panel');
  host.appendChild(controlsPanel);
  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = gameStyles + '\n:host{font-family:var(--font-body)}.demo-console-backdrop{position:fixed;inset:0;background:rgba(5,8,16,.72);display:flex;justify-content:center;align-items:center}.demo-control-slot{flex:1;min-height:0;overflow:hidden}.demo-control-slot slot{display:block;height:100%}';
  shadow.appendChild(style);
  const mount = document.createElement('div'); shadow.appendChild(mount);
  // This world has no combat or companions; hide their controls in the reused settings view.
  new MutationObserver(() => {for(const card of shadow.querySelectorAll('.settings-card')){if(/宝可梦叫声|战斗技能音效/.test(card.textContent ?? ''))(card as HTMLElement).style.display='none'}}).observe(mount,{childList:true,subtree:true});
  const root = createRoot(mount);
  let resetMode:()=>void = () => {};
  let openDebug:(category:'time'|'weather')=>void = () => {};
  let syncAudio:(enabled:boolean)=>void = () => {};
  let updatePrefs:(prefs:NonNullable<AppSettingsPatch['prefs']>)=>void = () => {};
  let enterMap = () => {};
  let leaveMap = () => {};
  const close = () => { leaveMap(); host.style.display = 'none'; document.body.classList.remove('demo-handheld-open'); };
  function Console() {
    const [save, setSave] = useState(() => loadSharedSaveForDemo());
    const settingsSignature=(s:typeof save)=>JSON.stringify([s.prefs,s.muted,s.sfxVolume,s.bgmEnabled,s.bgmVolume,s.cryEnabled,s.cryVolume,s.combatSfxEnabled,s.showShell,s.shellTheme,s.keyBindings,s.trainerProfile]);
    const lastSettings=useRef(settingsSignature(save));
    const [mode,setMode] = useState<LcdMode>('menu');
    const [entry, setEntry] = useState<LcdMode>('menu');
    const mapData = useSyncExternalStore(mode === 'map' ? map.subscribe : noSubscription, map.getSnapshot);
    enterMap = () => { setEntry('map'); setMode('map'); setShowControls(false); };
    leaveMap = () => {setMode('menu'); setEntry('menu');};
    const [showControls,setShowControls] = useState(false);
    const [debugSettingsRequest,setDebugSettingsRequest] = useState<{seq:number;category:'time'|'weather'}>();
    openDebug=category=>{setShowControls(false);setMode('settings');setDebugSettingsRequest(previous=>({seq:(previous?.seq??0)+1,category}))};
    const [controlPage,setControlPage] = useState<DemoControlPage>('roads');
    resetMode=()=>{setEntry('menu');setMode('menu');setShowControls(false)};
    const pet = useRef(createPet('pikachu', 'Demo')).current;
    const analog = useRef({x:0,y:0});
    const update = (patch: AppSettingsPatch) => {
      setSave(s => mergeGameSettings(s,patch));
      persistDemoSettings(patch);
      onEnvironment(patch);
    };
    syncAudio=enabled=>update({bgmEnabled:enabled,muted:enabled?false:save.muted,bgmVolume:enabled&&save.bgmVolume<=0?48:save.bgmVolume});
    updatePrefs=prefs=>update({prefs});
    useEffect(()=>{onEnvironment({prefs:save.prefs,bgmEnabled:save.bgmEnabled,bgmVolume:save.bgmVolume,muted:save.muted})},[]);
    useEffect(()=>{lastSettings.current=settingsSignature(save)},[save]);
    useEffect(()=>{
      if(showControls) showDemoControlPage(controlsPanel, controlPage);
    },[showControls,controlPage]);
    useEffect(()=>{
      const onStorage=(event:StorageEvent)=>{
        if(
          event.key!==SHARED_SETTINGS_STORAGE_KEY&&
          event.key!==SAVE_STORAGE_KEY&&
          !(event.key&&event.key.startsWith('pocket_paw_slot_save_v2:'))
        )return;
        const next=loadSharedSaveForDemo();
        const signature=settingsSignature(next);if(signature===lastSettings.current)return;
        lastSettings.current=signature;setSave(next);
        onEnvironment({prefs:next.prefs,muted:next.muted,sfxVolume:next.sfxVolume,bgmEnabled:next.bgmEnabled,bgmVolume:next.bgmVolume});
      };
      window.addEventListener('storage',onStorage);
      let channel:BroadcastChannel|null=null;
      if(typeof BroadcastChannel!=='undefined'){
        channel=new BroadcastChannel(SETTINGS_CHANNEL);
        channel.onmessage=(event:MessageEvent<AppSettingsPatch>)=>{
          if(!event.data||typeof event.data!=='object')return;
          setSave(s=>mergeGameSettings(s,event.data));
          onEnvironment(event.data);
        };
      }
      return ()=>{window.removeEventListener('storage',onStorage);channel?.close()};
    },[]);
    const noop = () => {};
    const openControls=(page:DemoControlPage)=>{setControlPage(page);setShowControls(true)};
    const pageTitles:Record<DemoControlPage,string>={roads:'道路配置',vehicles:'车辆对比',facilities:'道路设施',buildings:'建筑配置'};
    const inert = Object.fromEntries(['onHomeIconClick','onDpad','onButtonA','onSelectButton','onStartButton','onPatPet','onCleanPoop','onHealPet','onHealParty','onReleaseBallToRoom','onStartBattle','onFinishBattle','onFinishSurvivors','onSpendCoinsInRun','onCaptureBoss','onSelectFood','onBuyFood','onStartGame','onFinishGame','onBuyAccessory','onEquipAccessory','onBuyPokeball','onAssignPetRoom','onPullGacha','onPullGachaTen','onReleasePet','onSwitchPet','onResetSave'].map(name=>[name,noop]));
    return <div className="demo-console-backdrop" onClick={e => {if(e.target===e.currentTarget)close()}}>
      <HandheldConsole {...inert as React.ComponentProps<typeof HandheldConsole>}
        demoDebug debugSettingsRequest={debugSettingsRequest}
        save={save} pet={pet} mode={mode} battleIsTrainer={false} actionAnim="idle" patSeq={0}
        activeFood={null} speech={null} effects={[]} bezelIndex={0} menuCursor={0}
        controlSignal={{seq:0,dir:null}} analogVecRef={analog} openedEntryMode={entry} worldMapData={mapData}
        onUpdateSettings={update} onCloseHandheldTo3D={close} onExitMode={close}
        onNavigateMode={next=>{if(next==='menu'||next==='settings'||next==='map')setMode(next)}} onButtonB={()=>mode==='map'&&entry==='map'?close():mode!=='menu'?setMode('menu'):showControls?setShowControls(false):close()}
        renderMenu={navigate=>showControls
          ? <div className="lcd-submenu"><div className="lcd-submenu-head"><span>{pageTitles[controlPage]}</span><button type="button" className="lcd-mini-close" onClick={()=>setShowControls(false)}>返回菜单</button></div><div className="demo-control-slot"><slot name="demo-controls" /></div></div>
          : <HandheldMainMenu
              header={<><span className="inline-icon-row"><PixelItemImg src="/sprites/items/poke-radar.png" size={15}/><span>Demo 世界菜单</span></span><button type="button" className="lcd-mini-close" onClick={close}>返回</button></>}
              footer={<div className="lcd-menu-run-actions"><button type="button" className="lcd-run-exit-btn" onClick={()=>{window.location.href=new URL('../../',window.location.href).href}}><PixelIcon name="arrow_left" size={11}/><span>返回游戏</span></button><button type="button" className="lcd-run-resume-btn" onClick={close}><PixelIcon name="play" size={11}/><span>继续体验</span></button></div>}
            >
              <div className="menu-row is-3">
                <button type="button" className="lcd-menu-tile" onClick={()=>openControls('roads')}><PixelItemImg src="/sprites/items/exp-share.png" size={28}/><strong>道路配置</strong><small>车道 / 路口 / 标线</small></button>
                <button type="button" className="lcd-menu-tile" onClick={()=>openControls('vehicles')}><PixelItemImg src="/sprites/items/quick-claw.png" size={28}/><strong>车辆对比</strong><small>车辆 / 尺寸 / 车门</small></button>
                <button type="button" className="lcd-menu-tile" onClick={()=>openControls('facilities')}><PixelItemImg src="/sprites/items/vs-seeker.png" size={28}/><strong>道路设施</strong><small>站台 / 路灯 / 绿化</small></button>
              </div>
              <div className="menu-row is-3">
                <button type="button" className="lcd-menu-tile" onClick={()=>navigate('map')}><PixelItemImg src="/sprites/items/town-map.png" size={28}/><strong>地图</strong></button>
                <button type="button" className="lcd-menu-tile" onClick={()=>openControls('buildings')}><PixelItemImg src="/sprites/items/soothe-bell.png" size={28}/><strong>建筑配置</strong><small>招牌 / 庭院 / 比例</small></button>
                <button type="button" className="lcd-menu-tile" onClick={()=>navigate('settings')}><PixelItemImg src="/sprites/items/exp-share.png" size={28}/><strong>系统设置</strong><small>音频 / 画面 / 世界</small></button>
              </div>
            </HandheldMainMenu>} />
    </div>;
  }
  const openMap = () => {
    if (!map.getSnapshot()) return;
    enterMap(); host.style.display='block'; document.body.classList.add('demo-handheld-open');
  };
  window.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.repeat || e.ctrlKey || e.altKey || e.metaKey || e.composedPath().some(el => el instanceof Element && el.matches('input,textarea,select,[contenteditable=true]'))) return;
    const mapKey = e.code === 'KeyM' || e.key.toLowerCase() === 'm' || e.code === 'Backquote' || e.key === '`' || e.key === '~';
    if (host.style.display !== 'none') {
      if (!shadow.querySelector('.lcd-map-stage') || (!mapKey && e.key !== 'Escape')) return;
      close();
    } else if (mapKey && !document.body.classList.contains('demo-curtain-open')) openMap();
    else return;
    e.preventDefault();
  });
  root.render(<Console />);
  return { openMap, open: () => {resetMode();host.style.display='block';document.body.classList.add('demo-handheld-open')}, openDebug:(category:'time'|'weather')=>{openDebug(category);host.style.display='block';document.body.classList.add('demo-handheld-open')}, close, syncAudio:(enabled:boolean)=>syncAudio(enabled), updatePrefs:(prefs:NonNullable<AppSettingsPatch['prefs']>)=>updatePrefs(prefs) };
}
