import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { WorldJumpButton, WorldMenuButton, WorldStatusMain, worldPhaseIcon, worldWeatherIcon } from './ArenaHudParts';
import { buildWeatherInfo } from '../../utils/weatherSystem';

describe('shared world HUD', () => {
  it('shows weather, playback and solar information for either host', () => {
    const weather=buildWeatherInfo('rain',18,0,'fallback');
    const markup=renderToStaticMarkup(<WorldStatusMain locationLabel="测试地点" weather={weather} weatherIcon={worldWeatherIcon(weather.kind,'day')} weatherColor={weather.accentColor} isBgmOn={true} bgmTrackLabel="城镇音乐" clock="12:00" phaseLabel="白天" phaseIcon={worldPhaseIcon('day')} sunrise="06:00" sunset="18:00" onMusic={()=>{}} />);
    for(const value of ['测试地点',weather.label,'18°C','城镇音乐','12:00','06:00','18:00'])expect(markup).toContain(value);
    expect(worldWeatherIcon('clear','night')).toBe('weather_night_clear');
  });
  it('uses the same menu sprite and accessible pixel jump button', () => {
    const menu=renderToStaticMarkup(<WorldMenuButton onClick={()=>{}}/>);
    const jump=renderToStaticMarkup(<WorldJumpButton handlers={{onClick:()=>{}}}/>);
    expect(menu).toContain('/sprites/items/poke-radar.png');
    expect(jump).toContain('aria-label="跳跃"');
    expect(jump).toContain('moba-circle-bg');
    const flyBtn=renderToStaticMarkup(<WorldJumpButton isFlying={true} handlers={{onClick:()=>{}}}/>);
    expect(flyBtn).toContain('aria-label="双击降落"');
    expect(flyBtn).toContain('降落');
  });
});
