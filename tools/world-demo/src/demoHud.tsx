import React from 'react';
import { createRoot } from 'react-dom/client';
import { WorldStatusMain, WorldMenuButton, WorldJumpButton, worldWeatherIcon, worldPhaseIcon } from '../../../src/components/arena3d/ArenaHudParts';
import type { LiveWeatherInfo } from '../../../src/utils/weatherSystem';
import type { SolarDayNightState } from '../../../src/utils/solarDayNight3D';
import gameStyles from '../../../src/index.css?inline';

type HudState={weather:LiveWeatherInfo;solar:SolarDayNightState;musicOn:boolean;track:string};
export function createDemoHud(viewport:HTMLElement, actions:{onMenu:()=>void;onMusic:()=>void;onJump:()=>void;onWeather:()=>void;onTime:()=>void}) {
 const host=document.createElement('div');host.id='demo-shared-hud';host.style.cssText='position:absolute;inset:0;pointer-events:none;z-index:16';viewport.appendChild(host);
 const shadow=host.attachShadow({mode:'open'}),style=document.createElement('style');
 style.textContent=gameStyles+'\n:host{font-family:var(--font-body)}.demo-hud-center{position:absolute;top:12px;left:50%;transform:translateX(-50%);pointer-events:auto}.demo-hud-right{position:absolute;top:12px;right:16px;pointer-events:auto}@media(max-width:700px){.demo-hud-center{left:8px;transform:none;max-width:calc(100% - 90px);overflow:hidden}.demo-hud-right{right:8px}}';shadow.appendChild(style);
 const mount=document.createElement('div');shadow.appendChild(mount);const root=createRoot(mount);
 return {update:(s:HudState)=>root.render(<><div className="demo-hud-center"><div className="surv-top-status-deck"><WorldStatusMain locationLabel="Demo 世界" weather={s.weather} weatherIcon={worldWeatherIcon(s.weather.kind,s.solar.phase)} weatherColor={s.weather.kind==='clear'&&s.solar.phase==='night'?'#364fc7':s.weather.accentColor} isBgmOn={s.musicOn} bgmTrackLabel={s.track} clock={s.solar.localTimeStr} phaseLabel={s.solar.phaseLabel} phaseIcon={worldPhaseIcon(s.solar.phase)} sunrise={s.solar.sunriseStr} sunset={s.solar.sunsetStr} onMusic={actions.onMusic} onLocation={actions.onWeather} onTime={actions.onTime}/></div></div><div className="demo-hud-right"><div className="surv-right-stats"><WorldMenuButton onClick={actions.onMenu} label="Demo 菜单与设置" title="打开 Demo 菜单与设置"/></div></div><div className="surv-moba-wheel"><WorldJumpButton handlers={{onClick:actions.onJump}}/></div></>)};
}
