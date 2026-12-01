import React from 'react';
import { PixelGrid, PixelIcon } from '../PixelSprite';
import { TrimmedSpriteImg } from '../TrimmedSpriteImg';
import type { PixelIconName } from '../../data/pixelIcons';
import type { LiveWeatherInfo } from '../../utils/weatherSystem';

export function worldWeatherIcon(kind:LiveWeatherInfo['kind'],phase:string):PixelIconName {
 return kind==='cloudy'?'weather_cloudy':kind==='rain'?'weather_rain':kind==='storm'?'weather_storm':kind==='hail'?'weather_hail':kind==='snow'?'weather_snow':kind==='windy'?'weather_windy':phase==='night'?'weather_night_clear':'weather_clear';
}
export function worldPhaseIcon(phase:string):PixelIconName {return phase==='night'?'moon':phase==='dawn'?'sunrise':phase==='dusk'?'sunset':'sun'}

export const MOBA_CIRCLE_GRID: string[] = [
  '........KKKKKKKK........',
  '......KKHHHHHHHHKK......',
  '....KKHHFFFFFFFFHHKK....',
  '...KHHFFFFFFFFFFFFSSK...',
  '..KHHFFFFFFFFFFFFFFSSK..',
  '..KHFFFFFFFFFFFFFFFFSK..',
  '.KHHFFFFFFFFFFFFFFFFSSK.',
  '.KHFFFFFFFFFFFFFFFFFFSK.',
  'KHFFFFFFFFFFFFFFFFFFFFSK',
  'KHFFFFFFFFFFFFFFFFFFFFSK',
  'KHFFFFFFFFFFFFFFFFFFFFSK',
  'KHFFFFFFFFFFFFFFFFFFFFSK',
  'KFFFFFFFFFFFFFFFFFFFFFFK',
  'KFFFFFFFFFFFFFFFFFFFFFSK',
  'KFFFFFFFFFFFFFFFFFFFFFSK',
  'KFFFFFFFFFFFFFFFFFFFFFSK',
  '.KFFFFFFFFFFFFFFFFFFSSK.',
  '.KFFFFFFFFFFFFFFFFFFSSK.',
  '..KFFFFFFFFFFFFFFFFSSK..',
  '..KSSFFFFFFFFFFFFFFSSK..',
  '...KSSFFFFFFFFFFFFSSK...',
  '....KKSSSSSSSSSSSSKK....',
  '......KKSSSSSSSSKK......',
  '........KKKKKKKK........',
];

export const MOBA_CIRCLE_PALETTES: Record<
  'jump' | 'fly' | 'ball' | 'salvo' | 'heal' | 'boost',
  Record<string, string>
> = {
  jump: { K: '#12101a', H: '#fff9db', F: '#ffe066', S: '#f0b429' },
  fly: { K: '#12101a', H: '#e3fafc', F: '#66d9e8', S: '#15aabf' },
  ball: { K: '#12101a', H: '#ffffff', F: '#fffdf4', S: '#ded4b4' },
  salvo: { K: '#12101a', H: '#e7f5ff', F: '#74c0fc', S: '#339af0' },
  heal: { K: '#12101a', H: '#ebfbee', F: '#8ce99a', S: '#40c057' },
  boost: { K: '#12101a', H: '#fff4e6', F: '#ffc078', S: '#fd7e14' },
};

/** 16x16 GBA pixel-art spread wings + downward descent chevron for active Flight mode */
const FLY_DESCENT_PIXEL_GRID: string[] = [
  '................',
  '.KKKK......KKKK.',
  'KWWWWK....KWWWWK',
  'KWWCCCK..KCCCWWK',
  '.KWWCCCKKCCCWWK.',
  '..KWWCCCCCCWWK..',
  '...KKCCCCCCKK...',
  '.....KKKKKK.....',
  '......KYYK......',
  '....KKYYYYKK....',
  '...KYYYYYYYYK...',
  '....KKYYYYKK....',
  '.....KYYYYK.....',
  '......KYYK......',
  '.......KK.......',
  '................',
];

const FLY_DESCENT_PIXEL_PALETTE: Record<string, string> = {
  K: '#12101a',
  W: '#ffffff',
  C: '#a5f3fc',
  Y: '#ffe066',
};

export function WorldStatusMain(p:{locationLabel:string;weather:LiveWeatherInfo;weatherIcon:PixelIconName;weatherColor:string;difficultyId?:string;difficultyLabel?:string;isBgmOn:boolean;bgmTrackLabel:string;clock:string;phaseLabel:string;phaseIcon:PixelIconName;sunrise:string;sunset:string;onLocation?:()=>void;onMusic:()=>void;onTime?:()=>void;musicContent?:React.ReactNode}) {
 return <div className="surv-top-status-main">
  <div className="top-deck-wing is-left" style={{cursor:p.onLocation?'pointer':undefined}} onClick={p.onLocation} title={`当前位置：${p.locationLabel}`}><strong>{p.locationLabel}</strong><div className="top-deck-sub"><span className="top-weather-chip" style={{backgroundColor:p.weatherColor}} title={`${p.weather.label} ${p.weather.tempC}°C · ${p.weather.buffText}`}><PixelIcon name={p.weatherIcon} size={12}/><span>{p.weather.label} {p.weather.tempC}°C</span></span>{p.difficultyLabel&&<span className={`top-diff-tag is-${p.difficultyId}`}>{p.difficultyLabel}</span>}</div></div>
  {p.musicContent ?? (<div className={`top-deck-center is-bgm-deck ${p.isBgmOn?'is-playing':'is-muted'}`} style={{borderRight:'2px solid #2b2d44',cursor:'pointer'}} onClick={p.onMusic} title={p.isBgmOn?`正在播放：${p.bgmTrackLabel}（点击静音背景音乐）`:'背景音乐已静音（点击开启背景音乐）'}><div className="top-bgm-head"><PixelIcon name={p.isBgmOn?'music_note':'sound_off'} size={12}/><span>{p.isBgmOn?'正在播放':'音乐已静音'}</span>{p.isBgmOn&&<span className="top-bgm-eq" aria-hidden="true"><i/><i/><i/></span>}</div><strong className="top-bgm-title">{p.isBgmOn?p.bgmTrackLabel:'点击开启音乐'}</strong></div>)}
  <div className="top-deck-wing is-right" style={{cursor:p.onTime?'pointer':undefined}} onClick={p.onTime} title="昼夜时间"><div className="top-time-phase-row"><strong className="top-live-clock">{p.clock}</strong><span className="top-trainer-tag is-phase-pill" style={{borderColor:'#ffe066',color:'#ffe066'}}><PixelIcon name={p.phaseIcon} size={11}/><span>{p.phaseLabel}</span></span></div><div className="top-badge-mini"><PixelIcon name="sunrise" size={11}/><span>{p.sunrise}</span><span style={{opacity:.55}}>·</span><PixelIcon name="sunset" size={11}/><span>{p.sunset}</span></div></div>
 </div>;
}
export function WorldMenuButton({onClick,label='训练家菜单与设置',title='训练家菜单与系统设置（镜头视角可在设置中切换）'}:{onClick:()=>void;label?:string;title?:string}) {return <button type="button" className="surv-top-btn is-lg is-gear-btn" onClick={onClick} aria-label={label} title={title}><TrimmedSpriteImg src="/sprites/items/poke-radar.png" alt={label} size={70} fillRatio={.9} className="top-hud-bare-icon"/></button>}
export function WorldJumpButton({handlers,isFlying=false}:{handlers:React.ButtonHTMLAttributes<HTMLButtonElement>;isFlying?:boolean}) {
 return (
  <button
   type="button"
   className={`moba-btn is-pixel-circle is-primary is-jump-main ${isFlying?'is-flying-active':''}`}
   {...handlers}
   aria-label={isFlying?'双击降落':'跳跃'}
   title={isFlying?'飞行中：连点两次跳跃按钮或空格退出飞行开始下降':'跳跃：3D 跳跃翻越台阶（连点两次展翼起飞）'}
  >
   <PixelGrid grid={MOBA_CIRCLE_GRID} palette={isFlying?MOBA_CIRCLE_PALETTES.fly:MOBA_CIRCLE_PALETTES.jump} size={112} className="moba-circle-bg"/>
   {isFlying?(
    <>
     <PixelGrid grid={FLY_DESCENT_PIXEL_GRID} palette={FLY_DESCENT_PIXEL_PALETTE} size={68} className="moba-icon-fill"/>
     <em className="moba-badge">降落</em>
    </>
   ):(
    <PixelIcon name="jump_leap" size={72} className="moba-icon-fill"/>
   )}
  </button>
 );
}
