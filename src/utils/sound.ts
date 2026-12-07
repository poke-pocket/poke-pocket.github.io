import { WeatherAmbienceEngine } from './weatherAmbience';
import type { ClimateZone, WeatherIntensity, WeatherKind, WorldSeason } from './weatherSystem';
import type { DayNightPhase } from './solarDayNight3D';
import {
  BGM_PLAY_MODE_LABELS,
  EXTRA_REGIONAL_SONGS,
  type BgmDrumHit,
  type BgmPlayMode,
  type BgmPlayerState,
  type BgmSongEntry,
  type BgmTrackId,
  type BgmVoiceTimbre,
  type ChiptuneTrack,
} from './bgmPlaylists';
import { COMPOSED_REGIONAL_SONGS } from './bgmComposer';

export { BGM_PLAY_MODE_LABELS };
export type { BgmPlayMode, BgmPlayerState, BgmSongEntry, BgmTrackId };

export type SfxKind =
  | 'cursor'
  | 'confirm'
  | 'cancel'
  | 'eat'
  | 'happy'
  | 'bath'
  | 'coin'
  | 'levelup'
  | 'hatch'
  | 'error'
  | 'sleep'
  | 'heal_jingle'
  | 'thunder'
  | 'fireball'
  | 'water'
  | 'hit'
  | 'impact'
  | 'ko'
  | 'pokeball'
  | 'jump'
  | 'beam'
  | 'ice'
  | 'slash'
  | 'psychic'
  | 'fairy'
  | 'quake'
  | 'wind'
  | 'meteor'
  | 'crit';

/** Shared canonical mapping from real Pokémon skill metadata/type to its authentic procedural SFX kind. */
export function resolveSkillSfxKind(params: {
  skillType?: string;
  skillId?: string;
  behavior?: string;
}): SfxKind {
  const id = (params.skillId ?? '').toLowerCase();
  const type = (params.skillType ?? '').toLowerCase();
  const beh = params.behavior ?? '';

  if (id === 'draco_meteor' || id === 'meteor_mash' || beh === 'meteor_drop') return 'meteor';
  if (id === 'hurricane' || id === 'twister' || id === 'gust' || id === 'tailwind' || id === 'whirlwind' || type === 'flying') {
    return 'wind';
  }
  if (id === 'earthquake' || id === 'fissure' || id === 'rock_slide' || id === 'stone_edge' || type === 'ground' || type === 'rock') {
    return 'quake';
  }
  if (type === 'electric' || beh === 'sky_bolt') return 'thunder';
  if (type === 'fire') return 'fireball';
  if (type === 'water') return 'water';
  if (type === 'ice') return 'ice';
  if (type === 'psychic' || type === 'ghost' || type === 'poison' || type === 'dark') return 'psychic';
  if (type === 'fairy') return 'fairy';
  if (type === 'dragon' || type === 'steel' || beh === 'beam_pierce') return 'beam';
  if (type === 'fighting') return 'hit';
  if (type === 'grass' || type === 'bug') return 'slash';
  return 'impact';
}

export const BGM_TRACK_LABELS: Record<BgmTrackId, string> = {
  hub: '晨曦序曲 · 掌上世界',
  town: '晴空微风 · 城镇漫步',
  town_night: '星夜霓虹 · 都市晚风',
  adventure: '翠绿原野 · 郊外远征',
  safezone: '乔伊治愈曲 · 宝可梦中心',
  pokemon_center: '乔伊治愈曲 · 宝可梦中心',
  poke_mart: '轻快购物曲 · 友好百货',
  restaurant: '午后波萨 · 树果料理屋',
  hotel: '八音盒小夜曲 · 驿站酒店',
  house: '温馨日常 · 居民公寓',
  battle: '热血激战 · 切磋与首领',
};

type VoiceTimbre = BgmVoiceTimbre;
type DrumHit = BgmDrumHit;

// Complete chromatic note frequencies (Hz) with sharp & flat enharmonics
export const BGM_NOTE_FREQS: Record<string, number> = {
  R: 0,
  G2: 98.0, Gs2: 103.83, Ab2: 103.83, A2: 110.0, Bb2: 116.54, B2: 123.47,
  C3: 130.81, Cs3: 138.59, Db3: 138.59, D3: 146.83, Ds3: 155.56, Eb3: 155.56, E3: 164.81,
  F3: 174.61, Fs3: 185.0, Gb3: 185.0, G3: 196.0, Gs3: 207.65, Ab3: 207.65, A3: 220.0, As3: 233.08, Bb3: 233.08, B3: 246.94,
  C4: 261.63, Cs4: 277.18, Db4: 277.18, D4: 293.66, Ds4: 311.13, Eb4: 311.13, E4: 329.63,
  F4: 349.23, Fs4: 369.99, Gb4: 369.99, G4: 392.0, Gs4: 415.3, Ab4: 415.3, A4: 440.0, As4: 466.16, Bb4: 466.16, B4: 493.88,
  C5: 523.25, Cs5: 554.37, Db5: 554.37, D5: 587.33, Ds5: 622.25, Eb5: 622.25, E5: 659.25,
  F5: 698.46, Fs5: 739.99, Gb5: 739.99, G5: 783.99, Gs5: 830.61, Ab5: 830.61, A5: 880.0, As5: 932.33, Bb5: 932.33, B5: 987.77,
  C6: 1046.5, Cs6: 1108.73, D6: 1174.66, Eb6: 1244.51, E6: 1318.51, F6: 1396.91, Fs6: 1479.98, G6: 1567.98,
};
const N = BGM_NOTE_FREQS;

const POKEMON_CENTER_TRACK: ChiptuneTrack = {
  // Iconic warm D-Major Pokémon Center healing & rest melody
  stepMs: 195,
  leadTimbre: 'bell',
  harmTimbre: 'flute',
  bassTimbre: 'bass_warm',
  leadGain: 0.052,
  harmGain: 0.028,
  bassGain: 0.055,
  gate: 0.94,
  lead: [
    'D5','A4','D5','A5','G5','Fs5','E5','Cs5',
    'E5','A4','E5','G5','Fs5','E5','D5','R',
    'D5','A4','D5','A5','G5','Fs5','E5','G5',
    'Fs5','G5','A5','Fs5','D5','R','R','R',
    'Fs5','R','A5','R','G5','Fs5','E5','R',
    'E5','R','G5','R','Fs5','E5','D5','R',
    'B4','D5','G5','B5','A5','G5','Fs5','E5',
    'D5','E5','Fs5','A5','D5','R','R','R',
  ],
  harmony: [
    'Fs4','R','A4','R','B4','R','G4','R',
    'G4','R','Cs5','R','A4','R','Fs4','R',
    'Fs4','R','A4','R','B4','R','Cs5','R',
    'A4','R','Cs5','R','Fs4','R','A4','R',
    'A4','D5','Fs4','A4','B4','D5','G4','B4',
    'G4','Cs5','E4','G4','Fs4','A4','Fs4','R',
    'G4','R','B4','R','Cs5','R','A4','R',
    'Fs4','R','A4','Cs5','Fs4','R','R','R',
  ],
  bass: [
    'D3','R','A3','R','G3','R','A3','R',
    'A3','R','E3','R','D3','R','A3','R',
    'D3','R','A3','R','G3','R','A3','R',
    'D3','R','A3','R','D3','R','A3','R',
    'D3','R','Fs3','R','G3','R','A3','R',
    'A3','R','E3','R','D3','R','Fs3','R',
    'G3','R','D3','R','A3','R','E3','R',
    'D3','R','A3','R','D3','R','R','R',
  ],
};

const TRACKS: Record<BgmTrackId, ChiptuneTrack> = {
  // 0. Hub Prelude — Airy C-Major Harp Arpeggios & Gentle Flute Overlook
  hub: {
    stepMs: 225,
    leadTimbre: 'flute',
    harmTimbre: 'harp',
    bassTimbre: 'bass_warm',
    leadGain: 0.044,
    harmGain: 0.032,
    bassGain: 0.048,
    gate: 0.96,
    lead: [
      'E5','R','G5','A5','G5','R','E5','C5',
      'D5','R','E5','G5','E5','R','R','R',
      'A5','R','G5','E5','D5','E5','G5','A5',
      'G5','R','D5','R','E5','R','R','R',
      'F5','R','A5','C6','B5','R','G5','D5',
      'E5','R','G5','C6','A5','R','E5','R',
      'F5','E5','D5','C5','G5','R','B4','D5',
      'C5','R','E5','R','C5','R','R','R',
    ],
    harmony: [
      'C4','G4','C5','G4','B3','G4','B4','G4',
      'A3','E4','A4','E4','G3','E4','G4','E4',
      'F4','A4','C5','A4','G4','B4','D5','B4',
      'E4','G4','B4','G4','A4','E4','C5','E4',
      'F4','A4','C5','A4','G4','B4','D5','B4',
      'E4','G4','C5','G4','A4','E4','C5','A4',
      'D4','F4','A4','F4','G4','B4','D5','F4',
      'E4','G4','C5','G4','E4','G4','C5','R',
    ],
    bass: [
      'C3','R','R','R','B2','R','R','R',
      'A2','R','R','R','G3','R','R','R',
      'F3','R','R','R','G3','R','R','R',
      'E3','R','G3','R','A3','R','E3','R',
      'F3','R','C3','R','G3','R','D3','R',
      'E3','R','B2','R','A2','R','E3','R',
      'D3','R','A3','R','G3','R','D3','R',
      'C3','R','G3','R','C3','R','R','R',
    ],
  },

  // 1. Town Day — Cozy Littleroot / Twinleaf G-Major Stroll
  town: {
    stepMs: 210,
    leadTimbre: 'flute',
    harmTimbre: 'woodwind',
    bassTimbre: 'bass_pluck',
    leadGain: 0.048,
    harmGain: 0.024,
    bassGain: 0.052,
    gate: 0.92,
    lead: [
      'G5','Fs5','E5','D5','B5','A5','G5','E5',
      'C5','D5','E5','G5','Fs5','R','D5','R',
      'E5','Fs5','G5','A5','B5','A5','G5','E5',
      'D5','E5','Fs5','D5','G5','R','R','R',
      'B5','A5','G5','Fs5','E5','Fs5','G5','R',
      'A5','G5','Fs5','E5','D5','R','B4','R',
      'C5','E5','G5','B5','A5','G5','Fs5','E5',
      'D5','Fs5','A5','Fs5','G5','R','R','R',
    ],
    harmony: [
      'B4','R','G4','R','D5','R','B4','R',
      'E4','R','G4','R','A4','R','Fs4','R',
      'G4','R','B4','R','D5','R','G4','R',
      'Fs4','R','A4','R','B4','D5','B4','R',
      'D5','R','B4','R','G4','R','B4','R',
      'C5','R','A4','R','Fs4','R','G4','R',
      'E4','R','C5','R','C5','R','A4','R',
      'Fs4','R','C5','R','B4','R','R','R',
    ],
    bass: [
      'G3','R','D3','R','G3','R','B3','R',
      'C3','R','G3','R','D3','R','A3','R',
      'E3','R','B3','R','G3','R','E3','R',
      'D3','R','A3','R','G3','R','D3','R',
      'G3','R','D3','R','E3','R','B3','R',
      'C3','R','G3','R','D3','R','G3','R',
      'C3','R','G3','R','A3','R','E3','R',
      'D3','R','A3','R','G3','R','D3','R',
    ],
  },

  // 2. Town Night — DS Diamond/Pearl Inspired Starry Rhodes & Celesta Nocturne (F Major7)
  town_night: {
    stepMs: 255,
    swing: 0.1,
    leadTimbre: 'bell',
    harmTimbre: 'rhodes',
    bassTimbre: 'bass_warm',
    leadGain: 0.044,
    harmGain: 0.034,
    bassGain: 0.048,
    gate: 1.08,
    lead: [
      'A5','R','G5','F5','E5','R','C5','R',
      'D5','E5','F5','A5','G5','R','R','R',
      'A5','R','C6','A5','G5','F5','E5','D5',
      'C5','R','D5','E5','F5','R','R','R',
      'Bb5','R','A5','G5','A5','R','F5','C5',
      'G5','R','F5','E5','F5','R','D5','R',
      'E5','G5','Bb5','A5','G5','F5','E5','C5',
      'D5','R','E5','R','F5','R','R','R',
    ],
    harmony: [
      'C5','A4','F4','A4','G4','E4','C4','E4',
      'Bb4','F4','D4','F4','B4','G4','D4','G4',
      'C5','A4','F4','A4','B4','G4','E4','G4',
      'Bb4','G4','E4','G4','A4','F4','C4','F4',
      'D5','Bb4','F4','Bb4','C5','A4','F4','A4',
      'B4','G4','D4','G4','A4','F4','D4','F4',
      'Bb4','G4','E4','G4','C5','A4','F4','A4',
      'Bb4','F4','G4','E4','A4','F4','C5','R',
    ],
    bass: [
      'F3','R','C3','R','A2','R','E3','R',
      'Bb2','R','F3','R','G3','R','D3','R',
      'F3','R','C3','R','E3','R','B2','R',
      'C3','R','G3','R','F3','R','C3','R',
      'Bb2','R','F3','R','F3','R','C3','R',
      'G3','R','D3','R','D3','R','A2','R',
      'G3','R','C3','R','F3','R','D3','R',
      'Bb2','R','C3','R','F3','R','R','R',
    ],
  },

  // 3. Wilderness / Route Adventure — Upbeat GBA Route 101/201 March
  adventure: {
    stepMs: 155,
    leadTimbre: 'brass_warm',
    harmTimbre: 'woodwind',
    bassTimbre: 'bass_pluck',
    leadGain: 0.044,
    harmGain: 0.025,
    bassGain: 0.056,
    gate: 0.86,
    lead: [
      'E5','R','E5','G5','A5','R','G5','E5',
      'D5','E5','Fs5','D5','E5','R','B4','R',
      'E5','R','G5','A5','B5','A5','G5','Fs5',
      'E5','D5','E5','Fs5','G5','R','R','R',
      'C6','R','B5','A5','G5','R','E5','G5',
      'A5','G5','Fs5','E5','D5','R','B4','D5',
      'E5','Fs5','G5','A5','B5','R','D6','R',
      'E6','D6','B5','G5','A5','R','B5','R',
    ],
    harmony: [
      'B4','G4','B4','E5','C5','A4','C5','E5',
      'A4','Fs4','A4','D5','B4','G4','E4','G4',
      'B4','G4','E5','C5','D5','B4','D5','A4',
      'B4','G4','B4','D5','E5','B4','G4','R',
      'E5','C5','E5','C5','B4','G4','B4','G4',
      'C5','A4','A4','Fs4','Fs4','D4','G4','D4',
      'G4','B4','B4','E5','D5','B4','Fs5','D5',
      'G5','Fs5','D5','B4','C5','A4','D5','B4',
    ],
    bass: [
      'E3','E3','G3','E3','A3','A3','C4','A3',
      'D3','D3','Fs3','D3','E3','B3','E3','G3',
      'E3','E3','G3','A3','B3','B3','G3','D3',
      'E3','B3','E3','Fs3','G3','D3','G3','B3',
      'C3','C3','G3','C3','G3','G3','D3','G3',
      'A3','A3','D3','D3','G3','D3','G3','B3',
      'E3','G3','B3','A3','G3','B3','D3','Fs3',
      'E3','G3','B3','E3','A3','E3','B3','Fs3',
    ],
    drums: [
      'K','H','S','H','K','H','S','H',
      'K','H','S','K','K','H','S','H',
      'K','H','S','H','K','K','S','H',
      'K','H','S','H','K','S','S','H',
      'K','H','S','H','K','H','S','H',
      'K','H','S','K','K','H','S','H',
      'K','H','S','H','K','K','S','H',
      'K','S','K','S','K','H','S','S',
    ],
  },

  // 4. Pokémon Center (Safe Zone & Walk-In Center)
  safezone: POKEMON_CENTER_TRACK,
  pokemon_center: POKEMON_CENTER_TRACK,

  // 5. Poké Mart — Bouncy Cheerful F-Major Staccato Swing Shop Theme
  poke_mart: {
    stepMs: 175,
    swing: 0.16,
    leadTimbre: 'woodwind',
    harmTimbre: 'bell',
    bassTimbre: 'bass_pluck',
    leadGain: 0.045,
    harmGain: 0.028,
    bassGain: 0.056,
    gate: 0.72,
    lead: [
      'C5','F5','A5','F5','G5','E5','C5','R',
      'D5','G5','Bb5','A5','G5','F5','E5','G5',
      'C5','F5','A5','C6','Bb5','A5','G5','F5',
      'E5','G5','C6','E5','F5','R','R','R',
      'A5','R','F5','A5','Bb5','A5','G5','R',
      'G5','R','E5','G5','A5','G5','F5','R',
      'D5','F5','Bb5','D6','C6','A5','G5','E5',
      'F5','A5','C6','A5','F5','R','R','R',
    ],
    harmony: [
      'R','A4','R','C5','R','Bb4','R','G4',
      'R','Bb4','R','D5','R','B4','C5','Bb4',
      'R','A4','R','Eb5','D5','C5','Bb4','A4',
      'R','Bb4','R','Bb4','A4','C5','A4','R',
      'C5','R','A4','C5','D5','C5','Bb4','R',
      'Bb4','R','G4','Bb4','C5','Bb4','A4','R',
      'Bb4','R','D5','F5','E5','C5','Bb4','G4',
      'A4','C5','F5','C5','A4','R','R','R',
    ],
    bass: [
      'F3','R','C3','R','C3','R','G3','R',
      'G3','R','D3','R','C3','R','G3','E3',
      'F3','R','Eb3','R','D3','R','Bb2','R',
      'C3','R','G3','C3','F3','C3','F3','R',
      'F3','C3','F3','A3','Gm' in N ? 'G3' : 'G3','D3','G3','Bb3',
      'C3','G3','C3','E3','F3','C3','F3','A3',
      'Bb2','F3','Bb2','D3','C3','G3','C3','Bb2',
      'F3','C3','A3','C3','F3','R','R','R',
    ],
    drums: [
      'K','B','H','B','K','B','S','B',
      'K','B','H','B','K','B','S','H',
      'K','B','H','B','K','B','S','B',
      'K','B','S','B','K','S','B','R' as DrumHit,
      'K','B','H','B','K','B','S','B',
      'K','B','H','B','K','B','S','B',
      'K','B','H','B','K','B','S','B',
      'K','S','H','B','K','R' as DrumHit,'' ,'' ,
    ].map((d) => (d === 'K' || d === 'S' || d === 'H' || d === 'B' ? d : '')),
  },

  // 6. Berry Restaurant — Warm Cozy C-Major7 Café Bossa-Nova
  restaurant: {
    stepMs: 195,
    swing: 0.08,
    leadTimbre: 'flute',
    harmTimbre: 'rhodes',
    bassTimbre: 'bass_pluck',
    leadGain: 0.046,
    harmGain: 0.034,
    bassGain: 0.054,
    gate: 0.94,
    lead: [
      'B5','R','A5','G5','E5','R','D5','E5',
      'G5','R','Fs5','G5','A5','R','R','R',
      'A5','R','G5','F5','D5','R','C5','D5',
      'F5','R','E5','F5','G5','R','E5','R',
      'C6','R','B5','A5','G5','E5','C5','E5',
      'A5','R','G5','F5','E5','D5','C5','R',
      'D5','F5','A5','C6','B5','G5','E5','D5',
      'E5','R','G5','R','C5','R','R','R',
    ],
    harmony: [
      'E5','R','B4','E5','R','B4','G4','R',
      'Cs5','R','G4','Cs5','R','G4','E4','R',
      'C5','R','A4','C5','R','A4','F4','R',
      'B4','R','F4','B4','R','A4','G4','R',
      'E5','R','B4','E5','Bb4','R','G4','Bb4',
      'C5','R','A4','C5','Ab4','R','F4','Ab4',
      'C5','R','A4','C5','B4','R','F4','B4',
      'B4','G4','E4','G4','E4','R','R','R',
    ],
    bass: [
      'C3','R','R','G3','C3','R','G3','R',
      'A2','R','R','E3','A2','R','E3','R',
      'D3','R','R','A3','D3','R','A3','R',
      'G3','R','R','D3','G3','R','D3','B2',
      'C3','R','R','G3','Gm' in N ? 'C3' : 'C3','R','Bb2','R',
      'F3','R','R','C3','F3','R','Ab3','R',
      'D3','R','R','A3','G3','R','D3','R',
      'C3','R','G3','R','C3','R','G3','R',
    ],
    drums: [
      'K','B','B','K','B','K','B','B',
      'K','B','B','K','B','K','B','B',
      'K','B','B','K','B','K','B','B',
      'K','B','B','K','B','K','B','H',
      'K','B','B','K','B','K','B','B',
      'K','B','B','K','B','K','B','B',
      'K','B','B','K','B','K','B','B',
      'K','B','K','B','K','B','','',
    ],
  },

  // 7. Station Grand Hotel — Elegant Eb-Major Music-Box & Harp Lounge Serenade
  hotel: {
    stepMs: 245,
    leadTimbre: 'bell',
    harmTimbre: 'harp',
    bassTimbre: 'bass_warm',
    leadGain: 0.048,
    harmGain: 0.032,
    bassGain: 0.046,
    gate: 1.1,
    lead: [
      'Bb5','R','G5','Eb5','F5','R','Bb4','R',
      'G5','Ab5','G5','F5','Eb5','R','R','R',
      'C6','R','Ab5','Eb5','Bb5','R','G5','Eb5',
      'F5','G5','Ab5','G5','F5','R','R','R',
      'Bb5','R','Eb6','D6','C6','R','Ab5','F5',
      'Bb5','R','G5','Eb5','F5','R','D5','Bb4',
      'Eb5','G5','Bb5','Eb6','D6','Bb5','Ab5','F5',
      'G5','R','F5','R','Eb5','R','R','R',
    ],
    harmony: [
      'Eb4','G4','Bb4','G4','D4','F4','Ab4','F4',
      'Eb4','G4','Bb4','G4','Bb3','Eb4','G4','Eb4',
      'Eb4','Ab4','C5','Ab4','Eb4','G4','Bb4','G4',
      'C4','F4','Ab4','F4','D4','F4','Bb4','Ab4',
      'Eb4','G4','Bb4','G4','F4','Ab4','C5','Ab4',
      'Eb4','G4','Bb4','G4','D4','F4','Bb4','F4',
      'C4','Eb4','Ab4','C5','D4','F4','Ab4','Bb4',
      'Eb4','G4','Ab4','D4','Eb4','G4','Bb4','R',
    ],
    bass: [
      'Eb3','R','Bb2','R','Bb2','R','F3','R',
      'Eb3','R','Bb2','R','Eb3','R','G3','R',
      'Ab2','R','Eb3','R','G3','R','Eb3','R',
      'F3','R','C3','R','Bb2','R','F3','R',
      'G3','R','Eb3','R','Ab2','R','F3','R',
      'Eb3','R','Bb2','R','Bb2','R','F3','R',
      'Ab2','R','Eb3','R','Bb2','R','F3','R',
      'Eb3','R','Bb2','R','Eb3','R','R','R',
    ],
  },

  // 8. Residential House / Pokéball Pod — Warm Homey A-Major Acoustic Chamber Melody
  house: {
    stepMs: 215,
    leadTimbre: 'flute',
    harmTimbre: 'harp',
    bassTimbre: 'bass_pluck',
    leadGain: 0.045,
    harmGain: 0.032,
    bassGain: 0.048,
    gate: 0.92,
    lead: [
      'Cs5','E5','A5','E5','Fs5','E5','D5','R',
      'B4','D5','Fs5','A5','Gs5','Fs5','E5','R',
      'Cs5','E5','A5','Cs6','B5','A5','Fs5','D5',
      'E5','Fs5','Gs5','B5','A5','R','R','R',
      'D6','Cs6','B5','A5','Gs5','E5','B5','R',
      'Cs6','B5','A5','Fs5','E5','Cs5','A5','R',
      'B4','D5','Fs5','A5','Gs5','B5','E5','Gs5',
      'A5','R','E5','Cs5','A4','R','R','R',
    ],
    harmony: [
      'A4','E4','Cs5','A4','A4','Fs4','Fs4','D4',
      'Fs4','D4','B4','Fs4','B4','Gs4','Gs4','E4',
      'A4','E4','E5','A4','D5','Fs4','A4','Fs4',
      'Gs4','E4','B4','D5','Cs5','E4','A4','R',
      'Fs4','A4','D5','Fs4','E4','Gs4','D5','Gs4',
      'E4','A4','Cs5','A4','Cs4','Fs4','Cs5','Fs4',
      'D4','Fs4','B4','D5','E4','Gs4','B4','D5',
      'Cs5','E4','A4','E4','Cs4','R','R','R',
    ],
    bass: [
      'A3','R','E3','R','D3','R','A3','R',
      'B2','R','Fs3','R','E3','R','B2','R',
      'A3','R','Gs3','R','Fs3','R','D3','R',
      'E3','R','E3','Gs3','A3','E3','A3','R',
      'D3','R','B2','R','E3','R','Gs3','R',
      'A3','R','E3','R','Fs3','R','Cs3','R',
      'B2','R','D3','R','E3','R','E3','R',
      'A3','R','E3','R','A2','R','R','R',
    ],
  },

  // 9. Street Trainer Duel & Boss Battle — Driving 156 BPM Rival/Gym Anthem
  battle: {
    stepMs: 132,
    leadTimbre: 'brass_warm',
    harmTimbre: 'woodwind',
    bassTimbre: 'bass_pluck',
    leadGain: 0.048,
    harmGain: 0.028,
    bassGain: 0.062,
    gate: 0.85,
    lead: [
      'A5','Ab5','G5','Fs5','F5','E5','Eb5','D5',
      'E5','R','A5','R','G5','E5','D5','C5',
      'A4','C5','D5','E5','G5','E5','A5','R',
      'B5','A5','G5','E5','Fs5','G5','A5','R',
      'C6','R','B5','A5','G5','A5','E5','R',
      'F5','G5','A5','C6','B5','G5','E5','R',
      'D5','F5','A5','D6','C6','B5','A5','G5',
      'A5','E5','C6','B5','A5','R','E5','R',
    ],
    harmony: [
      'E5','Eb5','D5','Cs5','C5','B4','Bb4','A4',
      'C5','A4','E5','C5','D5','B4','A4','E4',
      'E4','A4','B4','C5','D5','B4','E5','C5',
      'G5','E5','D5','B4','D5','E5','E5','R',
      'E5','C5','G5','E5','C5','E5','B4','G4',
      'A4','B4','C5','E5','D5','B4','B4','G4',
      'A4','D5','F5','A5','E5','D5','C5','B4',
      'C5','A4','E5','D5','C5','R','B4','R',
    ],
    bass: [
      'A3','A3','E3','A3','F3','F3','C3','F3',
      'G3','G3','D3','G3','A3','E3','A3','G3',
      'F3','F3','G3','G3','A3','A3','E3','A3',
      'G3','G3','E3','E3','D3','E3','A3','E3',
      'F3','F3','C3','F3','C3','C3','G3','C3',
      'D3','D3','A3','D3','E3','E3','B2','E3',
      'Bb2','Bb2','F3','Bb2','E3','E3','B2','E3',
      'A3','E3','A3','G3','A3','E3','A2','E3',
    ],
    drums: [
      'K','H','S','H','K','K','S','H',
      'K','H','S','H','K','S','S','H',
      'K','H','S','H','K','K','S','H',
      'K','S','K','S','K','S','S','S',
      'K','H','S','H','K','K','S','H',
      'K','H','S','K','K','H','S','H',
      'K','H','S','H','K','K','S','H',
      'K','S','K','S','K','H','S','S',
    ],
  },
};

const BGM_MODE_STORAGE_KEY = 'poke_pocket_bgm_play_mode_v1';

const REGIONAL_PLAYLISTS: Record<Exclude<BgmTrackId, 'safezone'>, BgmSongEntry[]> = {
  hub: [
    { id: 'hub_prelude', title: BGM_TRACK_LABELS.hub, track: TRACKS.hub },
    ...EXTRA_REGIONAL_SONGS.hub,
    ...COMPOSED_REGIONAL_SONGS.hub,
  ],
  town: [
    { id: 'town_stroll', title: BGM_TRACK_LABELS.town, track: TRACKS.town },
    ...EXTRA_REGIONAL_SONGS.town,
    ...COMPOSED_REGIONAL_SONGS.town,
  ],
  town_night: [
    { id: 'town_night_nocturne', title: BGM_TRACK_LABELS.town_night, track: TRACKS.town_night },
    ...EXTRA_REGIONAL_SONGS.town_night,
    ...COMPOSED_REGIONAL_SONGS.town_night,
  ],
  adventure: [
    { id: 'adventure_route', title: BGM_TRACK_LABELS.adventure, track: TRACKS.adventure },
    ...EXTRA_REGIONAL_SONGS.adventure,
    ...COMPOSED_REGIONAL_SONGS.adventure,
  ],
  pokemon_center: [
    { id: 'pc_classic', title: BGM_TRACK_LABELS.pokemon_center, track: TRACKS.pokemon_center },
    ...EXTRA_REGIONAL_SONGS.pokemon_center,
    ...COMPOSED_REGIONAL_SONGS.pokemon_center,
  ],
  poke_mart: [
    { id: 'mart_swing', title: BGM_TRACK_LABELS.poke_mart, track: TRACKS.poke_mart },
    ...EXTRA_REGIONAL_SONGS.poke_mart,
    ...COMPOSED_REGIONAL_SONGS.poke_mart,
  ],
  restaurant: [
    { id: 'rest_bossa', title: BGM_TRACK_LABELS.restaurant, track: TRACKS.restaurant },
    ...EXTRA_REGIONAL_SONGS.restaurant,
    ...COMPOSED_REGIONAL_SONGS.restaurant,
  ],
  hotel: [
    { id: 'hotel_serenade', title: BGM_TRACK_LABELS.hotel, track: TRACKS.hotel },
    ...EXTRA_REGIONAL_SONGS.hotel,
    ...COMPOSED_REGIONAL_SONGS.hotel,
  ],
  house: [
    { id: 'house_home', title: BGM_TRACK_LABELS.house, track: TRACKS.house },
    ...EXTRA_REGIONAL_SONGS.house,
    ...COMPOSED_REGIONAL_SONGS.house,
  ],
  battle: [
    { id: 'battle_rival', title: BGM_TRACK_LABELS.battle, track: TRACKS.battle },
    ...EXTRA_REGIONAL_SONGS.battle,
    ...COMPOSED_REGIONAL_SONGS.battle,
  ],
};

export function getRegionalBgmPlaylist(zone: BgmTrackId): BgmSongEntry[] {
  const key: Exclude<BgmTrackId, 'safezone'> = zone === 'safezone' ? 'pokemon_center' : zone;
  return REGIONAL_PLAYLISTS[key] ?? REGIONAL_PLAYLISTS.town;
}

class RetroSoundEngine {
  private ctx: AudioContext | null = null;
  private bgmBusGain: GainNode | null = null;
  private bgmBusInput: AudioNode | null = null;
  private bgmVoiceBus: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private muted = false;
  private sfxVolume = 75;
  private bgmEnabled = true;
  private bgmVolume = 42;
  private bgmPaused = false;
  private bgmPlayMode: BgmPlayMode = 'list_loop';
  private cryEnabled = true;
  private cryVolume = 80;
  private combatSfxEnabled = true;
  private masterVolume = 80;
  private muteOnBlur = true;
  private pageHidden = false;
  private currentTrack: Exclude<BgmTrackId, 'safezone'> = 'hub';
  private currentSongIdx = 0;
  private songCycleCount = 0;
  private shuffleHistory: number[] = [];
  private bgmListeners = new Set<(state: BgmPlayerState) => void>();
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private nextStepTime = 0;
  private lastBgmBusGain = -1;
  private activeCry: HTMLAudioElement | null = null;
  private activeCryNode: AudioBufferSourceNode | null = null;
  private cryCache = new Map<string, HTMLAudioElement>();
  private cryBufferCache = new Map<string, AudioBuffer>();
  private cryToneMode: 'warm' | 'cute' | 'raw' = 'warm';
  private unlockListenersBound = false;
  private weatherAmbience = new WeatherAmbienceEngine();

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const saved = window.localStorage.getItem(BGM_MODE_STORAGE_KEY);
        if (saved === 'list_loop' || saved === 'single_loop' || saved === 'shuffle') {
          this.bgmPlayMode = saved;
        }
      } catch {
        // ignore storage errors
      }
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.onVisibilityChange);
    }
    this.bindGestureUnlockListeners();
  }

  private readonly onVisibilityChange = () => {
    this.pageHidden = document.hidden;
    if (this.pageHidden && this.muteOnBlur && this.activeCry) {
      this.activeCry.pause();
    }
    this.syncBgmBusGain();
    this.weatherAmbience.setAudioConfig({ pageHidden: this.pageHidden });
  };

  private bindGestureUnlockListeners() {
    if (typeof window === 'undefined' || this.unlockListenersBound) return;
    this.unlockListenersBound = true;
    const onGesture = () => {
      this.unlock();
      if (this.ctx && this.ctx.state === 'running') {
        window.removeEventListener('pointerdown', onGesture, true);
        window.removeEventListener('keydown', onGesture, true);
        window.removeEventListener('touchstart', onGesture, true);
      }
    };
    window.addEventListener('pointerdown', onGesture, { capture: true, passive: true });
    window.addEventListener('keydown', onGesture, { capture: true, passive: true });
    window.addEventListener('touchstart', onGesture, { capture: true, passive: true });
  }

  private isSilenceActive(): boolean {
    return this.muted || this.masterVolume <= 0 || (this.muteOnBlur && this.pageHidden);
  }

  private ensureBgmBus(ctx: AudioContext): AudioNode {
    if (this.bgmBusInput && this.bgmBusGain) {
      if (!this.bgmVoiceBus) {
        this.bgmVoiceBus = ctx.createGain();
        this.bgmVoiceBus.gain.value = 1.0;
        this.bgmVoiceBus.connect(this.bgmBusInput);
      }
      return this.bgmVoiceBus;
    }
    // Warm GBA/NDS Mastering Chain for BGM: Highpass @ 65Hz -> Warm Lowpass @ 3200Hz -> Gentle Glue Compressor -> Master BGM Gain
    const hpf = ctx.createBiquadFilter();
    hpf.type = 'highpass';
    hpf.frequency.value = 65;

    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.value = 3200;
    lpf.Q.value = 0.55;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 14;
    comp.ratio.value = 3;
    comp.attack.value = 0.008;
    comp.release.value = 0.16;

    const masterGain = ctx.createGain();
    const initialGain = this.computeTargetBgmGain();
    masterGain.gain.value = initialGain;
    this.lastBgmBusGain = initialGain;

    const voiceBus = ctx.createGain();
    voiceBus.gain.value = 1.0;

    voiceBus.connect(hpf);
    hpf.connect(lpf);
    lpf.connect(comp);
    comp.connect(masterGain);
    masterGain.connect(ctx.destination);

    this.bgmVoiceBus = voiceBus;
    this.bgmBusInput = hpf;
    this.bgmBusGain = masterGain;
    return voiceBus;
  }

  private computeTargetBgmGain(): number {
    if (this.isSilenceActive() || !this.bgmEnabled || this.bgmPaused || this.bgmVolume <= 0) {
      return 0.0001;
    }
    return Math.max(0.0001, (this.bgmVolume / 100) * (this.masterVolume / 100) * 1.15);
  }

  private syncBgmBusGain(fadeSec = 0.06, force = false) {
    if (!this.ctx || !this.bgmBusGain) return;
    const target = this.computeTargetBgmGain();
    if (!force && this.lastBgmBusGain >= 0 && Math.abs(target - this.lastBgmBusGain) < 0.0004) {
      return;
    }
    this.lastBgmBusGain = target;
    const now = this.ctx.currentTime;
    try {
      this.bgmBusGain.gain.cancelScheduledValues(now);
      this.bgmBusGain.gain.setValueAtTime(Math.max(0.0001, this.bgmBusGain.gain.value), now);
      this.bgmBusGain.gain.linearRampToValueAtTime(target, now + fadeSec);
    } catch {
      this.bgmBusGain.gain.value = target;
    }
  }

  private getActiveSongEntry(): BgmSongEntry {
    const list = getRegionalBgmPlaylist(this.currentTrack);
    const safeIdx = ((this.currentSongIdx % list.length) + list.length) % list.length;
    return list[safeIdx] ?? list[0];
  }

  private emitBgmState() {
    const state = this.getBgmState();
    for (const fn of this.bgmListeners) {
      try {
        fn(state);
      } catch {
        // ignore listener errors
      }
    }
  }

  private triggerTrackCrossfade() {
    if (this.ctx && this.ctx.state === 'running') {
      const now = this.ctx.currentTime;
      // Cleanly fade out & sever the previous song's voice bus so pre-scheduled lookahead notes NEVER overlap with the new song!
      if (this.bgmVoiceBus && this.bgmBusInput) {
        const oldBus = this.bgmVoiceBus;
        try {
          oldBus.gain.cancelScheduledValues(now);
          oldBus.gain.setValueAtTime(Math.max(0.0001, oldBus.gain.value), now);
          oldBus.gain.linearRampToValueAtTime(0.0001, now + 0.045);
          window.setTimeout(() => {
            try {
              oldBus.disconnect();
            } catch {
              // ignore
            }
          }, 90);
        } catch {
          try {
            oldBus.disconnect();
          } catch {
            // ignore
          }
        }
        const freshBus = this.ctx.createGain();
        freshBus.gain.setValueAtTime(0.0001, now);
        freshBus.gain.linearRampToValueAtTime(1.0, now + 0.14);
        freshBus.connect(this.bgmBusInput);
        this.bgmVoiceBus = freshBus;
      }
      this.nextStepTime = now + 0.06;
    }
  }

  private pickRandomNextIndex(len: number, excludeIdx: number): number {
    if (len <= 1) return 0;
    const pool: number[] = [];
    for (let i = 0; i < len; i++) {
      if (i !== excludeIdx) pool.push(i);
    }
    return pool[Math.floor(Math.random() * pool.length)] ?? 0;
  }

  subscribeBgmState(listener: (state: BgmPlayerState) => void): () => void {
    this.bgmListeners.add(listener);
    return () => {
      this.bgmListeners.delete(listener);
    };
  }

  getBgmState(): BgmPlayerState {
    const list = getRegionalBgmPlaylist(this.currentTrack);
    const safeIdx = ((this.currentSongIdx % list.length) + list.length) % list.length;
    const song = list[safeIdx] ?? list[0];
    return {
      zone: this.currentTrack,
      songId: song.id,
      songTitle: song.title,
      songIndex: safeIdx,
      playlistLength: list.length,
      playMode: this.bgmPlayMode,
      paused: this.bgmPaused,
      audible: this.isBgmAudible(),
    };
  }

  getTrack(): BgmTrackId {
    return this.currentTrack;
  }

  getTrackLabel(): string {
    return this.getActiveSongEntry().title;
  }

  isBgmAudible(): boolean {
    return !this.muted && this.bgmEnabled && !this.bgmPaused && this.bgmVolume > 0 && this.masterVolume > 0;
  }

  isBgmPaused(): boolean {
    return this.bgmPaused;
  }

  setBgmPaused(paused: boolean) {
    if (this.bgmPaused === paused) return;
    this.bgmPaused = paused;
    this.syncBgmBusGain(0.08);
    if (!paused && this.bgmEnabled && this.bgmVolume > 0) {
      this.unlock();
      this.startBgmLoop();
    } else if (paused) {
      this.stopBgmLoop();
    }
    this.emitBgmState();
  }

  toggleBgmPause(): boolean {
    this.setBgmPaused(!this.bgmPaused);
    return this.bgmPaused;
  }

  getBgmPlayMode(): BgmPlayMode {
    return this.bgmPlayMode;
  }

  setBgmPlayMode(mode: BgmPlayMode) {
    if (this.bgmPlayMode === mode) return;
    this.bgmPlayMode = mode;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(BGM_MODE_STORAGE_KEY, mode);
      } catch {
        // ignore
      }
    }
    this.emitBgmState();
  }

  cycleBgmPlayMode(): BgmPlayMode {
    const order: BgmPlayMode[] = ['list_loop', 'single_loop', 'shuffle'];
    const next = order[(order.indexOf(this.bgmPlayMode) + 1) % order.length];
    this.setBgmPlayMode(next);
    return next;
  }

  nextBgmSong(): BgmPlayerState {
    const list = getRegionalBgmPlaylist(this.currentTrack);
    if (list.length > 1) {
      this.shuffleHistory.push(this.currentSongIdx);
      if (this.shuffleHistory.length > 16) this.shuffleHistory.shift();
      this.currentSongIdx =
        this.bgmPlayMode === 'shuffle'
          ? this.pickRandomNextIndex(list.length, this.currentSongIdx)
          : (this.currentSongIdx + 1) % list.length;
    }
    this.bgmStep = 0;
    this.songCycleCount = 0;
    if (this.bgmPaused) {
      this.bgmPaused = false;
    }
    this.unlock();
    this.triggerTrackCrossfade();
    if (this.bgmEnabled && this.bgmVolume > 0 && this.bgmTimer === null) {
      this.startBgmLoop();
    }
    this.emitBgmState();
    return this.getBgmState();
  }

  prevBgmSong(): BgmPlayerState {
    const list = getRegionalBgmPlaylist(this.currentTrack);
    if (list.length > 1) {
      if (this.bgmPlayMode === 'shuffle' && this.shuffleHistory.length > 0) {
        const prevIdx = this.shuffleHistory.pop()!;
        this.currentSongIdx = ((prevIdx % list.length) + list.length) % list.length;
      } else {
        this.currentSongIdx = (this.currentSongIdx - 1 + list.length) % list.length;
      }
    }
    this.bgmStep = 0;
    this.songCycleCount = 0;
    if (this.bgmPaused) {
      this.bgmPaused = false;
    }
    this.unlock();
    this.triggerTrackCrossfade();
    if (this.bgmEnabled && this.bgmVolume > 0 && this.bgmTimer === null) {
      this.startBgmLoop();
    }
    this.emitBgmState();
    return this.getBgmState();
  }

  setMasterVolume(vol: number) {
    this.masterVolume = Math.max(0, Math.min(100, Math.round(vol)));
    this.syncBgmBusGain();
    this.weatherAmbience.setAudioConfig({ masterVolume: this.masterVolume });
    this.emitBgmState();
  }

  setMuteOnBlur(enabled: boolean) {
    this.muteOnBlur = enabled;
    this.syncBgmBusGain();
    this.weatherAmbience.setAudioConfig({ muteOnBlur: this.muteOnBlur });
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    this.syncBgmBusGain();
    this.weatherAmbience.setAudioConfig({ muted: this.muted });
    this.emitBgmState();
  }

  setAmbient(enabled: boolean, volume: number) {
    this.weatherAmbience.setAudioConfig({
      enabled,
      volume: Math.max(0, Math.min(100, Math.round(volume))),
    });
    if (this.ctx && this.ctx.state === 'running') {
      this.weatherAmbience.attachContext(this.ctx);
    }
  }

  setWeatherAmbience(
    kind: WeatherKind | null,
    opts?: {
      indoor?: boolean;
      isNight?: boolean;
      dayPhase?: DayNightPhase;
      intensity?: WeatherIntensity;
      season?: WorldSeason;
      climateZone?: ClimateZone;
      seasonManual?: boolean;
      tempC?: number;
    },
  ) {
    const ctx = this.ctx && this.ctx.state === 'running' ? this.ctx : null;
    this.weatherAmbience.setWeather(kind, opts, ctx);
  }

  triggerStormThunder(isNear: boolean) {
    this.weatherAmbience.triggerSyncedThunder(isNear);
  }

  setSfxVolume(vol: number) {
    this.sfxVolume = Math.max(0, Math.min(100, Math.round(vol)));
  }

  setCry(enabled: boolean, volume: number) {
    this.cryEnabled = enabled;
    this.cryVolume = Math.max(0, Math.min(100, Math.round(volume)));
  }

  setCryToneMode(mode: 'warm' | 'cute' | 'raw') {
    this.cryToneMode = mode;
  }

  /** Audition any species cry with an optional tone mode override */
  previewCry(dexId: number, modeOverride?: 'warm' | 'cute' | 'raw') {
    const mode = modeOverride ?? this.cryToneMode;
    if (mode === 'cute') {
      this.playCuteChirp(dexId, true);
      return;
    }
    const url = this.resolveCryUrl(dexId);
    this.playAudioUrl(url, true, mode);
  }

  private lastImpactTs = 0;

  private resolveCryUrl(dexId: number): string {
    return `/cries/${dexId}.mp3`;
  }

  private stopActiveCry() {
    if (this.activeCry) {
      try {
        this.activeCry.pause();
        this.activeCry.currentTime = 0;
      } catch {
        // ignore
      }
      this.activeCry = null;
    }
    if (this.activeCryNode) {
      try {
        this.activeCryNode.stop();
        this.activeCryNode.disconnect();
      } catch {
        // ignore
      }
      this.activeCryNode = null;
    }
  }

  /** Cozy Animal-Crossing / Tamagotchi style velvety melodic chirp (zero harsh synth frequencies!) */
  private playCuteChirp(dexId: number, forcePreview = false) {
    if (!forcePreview && (this.isSilenceActive() || !this.cryEnabled || this.cryVolume <= 0)) return;
    const ctx = this.getCtx(true);
    if (!ctx) return;
    this.stopActiveCry();
    const volScale = forcePreview
      ? Math.max(0.3, (this.cryVolume / 100) * (this.masterVolume / 100))
      : (this.cryVolume / 100) * (this.masterVolume / 100);
    if (volScale <= 0) return;

    const scale = [392.0, 440.0, 493.88, 523.25, 587.33, 659.25, 783.99];
    const baseHz = scale[dexId % scale.length];
    const secondHz = baseHz * (dexId % 2 === 0 ? 1.25 : 1.189);
    const now = ctx.currentTime;

    const playSoftNote = (f0: number, f1: number, start: number, dur: number, peak: number) => {
      const osc = ctx.createOscillator();
      const sub = ctx.createOscillator();
      const lpf = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      sub.type = 'sine';
      osc.frequency.setValueAtTime(f0, start);
      osc.frequency.exponentialRampToValueAtTime(f1, start + dur);
      sub.frequency.setValueAtTime(f0 * 0.5, start);
      sub.frequency.exponentialRampToValueAtTime(f1 * 0.5, start + dur);

      lpf.type = 'lowpass';
      lpf.frequency.setValueAtTime(1900, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(peak * volScale, start + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

      osc.connect(lpf);
      sub.connect(lpf);
      lpf.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      sub.start(start);
      osc.stop(start + dur + 0.02);
      sub.stop(start + dur + 0.02);
    };

    playSoftNote(baseHz, baseHz * 1.12, now, 0.11, 0.075);
    playSoftNote(secondHz, secondHz * 1.06, now + 0.1, 0.16, 0.082);
  }

  private playAudioUrl(
    url: string,
    forcePreview = false,
    toneOverride?: 'warm' | 'cute' | 'raw',
  ) {
    if (!forcePreview && (this.isSilenceActive() || !this.cryEnabled || this.cryVolume <= 0)) return;
    if (typeof window === 'undefined') return;
    const tone = toneOverride ?? this.cryToneMode;
    const volBase = forcePreview
      ? Math.max(0.28, (this.cryVolume / 100) * (this.masterVolume / 100))
      : (this.cryVolume / 100) * (this.masterVolume / 100);
    if (volBase <= 0) return;

    const ctx = this.getCtx(true);
    if (ctx && tone === 'warm') {
      this.stopActiveCry();
      const playDecoded = (buf: AudioBuffer) => {
        try {
          if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
          this.stopActiveCry();
          const src = ctx.createBufferSource();
          src.buffer = buf;

          const hpf = ctx.createBiquadFilter();
          hpf.type = 'highpass';
          hpf.frequency.value = 120;

          const deHarsh = ctx.createBiquadFilter();
          deHarsh.type = 'peaking';
          deHarsh.frequency.value = 2850;
          deHarsh.Q.value = 1.0;
          deHarsh.gain.value = -7.5;

          const warmShelf = ctx.createBiquadFilter();
          warmShelf.type = 'highshelf';
          warmShelf.frequency.value = 4000;
          warmShelf.gain.value = -8.5;

          const lpf = ctx.createBiquadFilter();
          lpf.type = 'lowpass';
          lpf.frequency.value = 5000;
          lpf.Q.value = 0.65;

          const comp = ctx.createDynamicsCompressor();
          comp.threshold.value = -18;
          comp.knee.value = 12;
          comp.ratio.value = 4;
          comp.attack.value = 0.005;
          comp.release.value = 0.12;

          const gain = ctx.createGain();
          const targetGain = Math.max(0.02, Math.min(0.65, volBase * 0.42));
          const now = ctx.currentTime;
          const dur = Math.max(0.08, buf.duration);
          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.linearRampToValueAtTime(targetGain, now + 0.012);
          if (dur > 0.06) {
            gain.gain.setValueAtTime(targetGain, now + dur - 0.035);
            gain.gain.linearRampToValueAtTime(0.0001, now + dur);
          }

          src.connect(hpf);
          hpf.connect(deHarsh);
          deHarsh.connect(warmShelf);
          warmShelf.connect(lpf);
          lpf.connect(comp);
          comp.connect(gain);
          gain.connect(ctx.destination);

          this.activeCryNode = src;
          src.onended = () => {
            if (this.activeCryNode === src) this.activeCryNode = null;
          };
          src.start(now);
        } catch {
          this.playHtmlAudioFallback(url, volBase * 0.4);
        }
      };

      const cached = this.cryBufferCache.get(url);
      if (cached) {
        playDecoded(cached);
        return;
      }
      fetch(url)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('cry fetch failed'))))
        .then((ab) => ctx.decodeAudioData(ab))
        .then((decoded) => {
          this.cryBufferCache.set(url, decoded);
          playDecoded(decoded);
        })
        .catch(() => {
          this.playHtmlAudioFallback(url, volBase * 0.4);
        });
      return;
    }

    this.playHtmlAudioFallback(url, volBase * 0.48);
  }

  private playHtmlAudioFallback(url: string, volume: number) {
    try {
      this.stopActiveCry();
      let audio = this.cryCache.get(url);
      if (!audio) {
        audio = new Audio(url);
        audio.preload = 'auto';
        this.cryCache.set(url, audio);
      }
      audio.volume = Math.max(0.03, Math.min(1, volume));
      audio.currentTime = 0;
      this.activeCry = audio;
      void audio.play().catch(() => {});
    } catch {
      // Ignore autoplay errors gracefully
    }
  }

  setCombatSfx(enabled: boolean) {
    this.combatSfxEnabled = enabled;
  }

  setTrack(track: BgmTrackId, preferredSongIdx?: number) {
    const normalized: Exclude<BgmTrackId, 'safezone'> =
      track === 'safezone' ? 'pokemon_center' : track;
    if (this.currentTrack === normalized) return;
    this.currentTrack = normalized;
    const list = getRegionalBgmPlaylist(normalized);
    if (typeof preferredSongIdx === 'number' && list.length > 0) {
      this.currentSongIdx = ((preferredSongIdx % list.length) + list.length) % list.length;
    } else if (this.bgmPlayMode === 'shuffle' && list.length > 1) {
      this.currentSongIdx = Math.floor(Math.random() * list.length);
    } else {
      this.currentSongIdx = 0;
    }
    this.shuffleHistory = [];
    this.bgmStep = 0;
    this.songCycleCount = 0;
    this.triggerTrackCrossfade();
    if (this.bgmEnabled && !this.bgmPaused && this.bgmVolume > 0 && this.bgmTimer === null) {
      this.startBgmLoop();
    }
    this.emitBgmState();
  }

  setBgm(enabled: boolean, volume: number) {
    this.bgmEnabled = enabled;
    this.bgmVolume = Math.max(0, Math.min(100, Math.round(volume)));
    if (enabled && this.bgmVolume > 0 && this.bgmPaused) {
      // Enabling music from settings or top HUD resumes playback cleanly
      this.bgmPaused = false;
    }
    this.syncBgmBusGain();
    if (enabled && !this.bgmPaused && this.bgmVolume > 0) {
      this.startBgmLoop();
    } else {
      this.stopBgmLoop();
    }
    this.emitBgmState();
  }

  private getCtx(createIfMissing = true): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      if (!createIfMissing) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuf && this.noiseBuf.sampleRate === ctx.sampleRate) {
      return this.noiseBuf;
    }
    const len = Math.floor(ctx.sampleRate * 0.25);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.65;
    }
    this.noiseBuf = buf;
    return buf;
  }

  /** Rich GBA/NDS Multi-Timbre Voice Scheduled Directly on WebAudio Hardware Clock */
  private scheduleBgmVoice(
    ctx: AudioContext,
    bus: AudioNode,
    freq: number,
    startTime: number,
    duration: number,
    timbre: VoiceTimbre,
    peakGain: number,
  ) {
    if (freq <= 0 || duration <= 0.01) return;
    const outGain = ctx.createGain();
    const osc1 = ctx.createOscillator();
    let osc2: OscillatorNode | null = null;
    let osc2Gain: GainNode | null = null;
    let filter: BiquadFilterNode | null = null;

    let attack = 0.012;
    let releasePad = 0.03;

    switch (timbre) {
      case 'flute': {
        osc1.type = 'triangle';
        osc1.frequency.setValueAtTime(freq, startTime);
        osc2 = ctx.createOscillator();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(freq * 2, startTime);
        osc2Gain = ctx.createGain();
        osc2Gain.gain.setValueAtTime(0.22, startTime);
        attack = 0.024;
        outGain.gain.setValueAtTime(0.0001, startTime);
        outGain.gain.linearRampToValueAtTime(peakGain, startTime + attack);
        outGain.gain.setValueAtTime(peakGain * 0.82, Math.max(startTime + attack, startTime + duration * 0.72));
        outGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration + 0.025);
        break;
      }
      case 'bell': {
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(freq, startTime);
        osc2 = ctx.createOscillator();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(freq * 2, startTime);
        osc2Gain = ctx.createGain();
        osc2Gain.gain.setValueAtTime(0.32, startTime);
        osc2Gain.gain.exponentialRampToValueAtTime(0.02, startTime + duration);
        attack = 0.006;
        releasePad = 0.08;
        outGain.gain.setValueAtTime(0.0001, startTime);
        outGain.gain.linearRampToValueAtTime(peakGain, startTime + attack);
        outGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration + releasePad);
        break;
      }
      case 'rhodes': {
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(freq, startTime);
        osc2 = ctx.createOscillator();
        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(freq, startTime);
        osc2.detune.setValueAtTime(3.5, startTime);
        osc2Gain = ctx.createGain();
        osc2Gain.gain.setValueAtTime(0.45, startTime);
        attack = 0.009;
        releasePad = 0.06;
        outGain.gain.setValueAtTime(0.0001, startTime);
        outGain.gain.linearRampToValueAtTime(peakGain, startTime + attack);
        outGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration + releasePad);
        break;
      }
      case 'harp': {
        osc1.type = 'triangle';
        osc1.frequency.setValueAtTime(freq, startTime);
        filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(Math.min(2600, freq * 3.8), startTime);
        filter.frequency.exponentialRampToValueAtTime(Math.max(400, freq * 1.4), startTime + duration);
        attack = 0.006;
        releasePad = 0.07;
        outGain.gain.setValueAtTime(0.0001, startTime);
        outGain.gain.linearRampToValueAtTime(peakGain, startTime + attack);
        outGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration + releasePad);
        break;
      }
      case 'woodwind': {
        osc1.type = 'square';
        osc1.frequency.setValueAtTime(freq, startTime);
        filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(Math.min(2300, freq * 2.7), startTime);
        attack = 0.014;
        outGain.gain.setValueAtTime(0.0001, startTime);
        outGain.gain.linearRampToValueAtTime(peakGain * 0.72, startTime + attack);
        outGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration + 0.02);
        break;
      }
      case 'brass_warm': {
        osc1.type = 'sawtooth';
        osc1.frequency.setValueAtTime(freq, startTime);
        osc2 = ctx.createOscillator();
        osc2.type = 'square';
        osc2.frequency.setValueAtTime(freq, startTime);
        osc2.detune.setValueAtTime(4.0, startTime);
        osc2Gain = ctx.createGain();
        osc2Gain.gain.setValueAtTime(0.45, startTime);
        filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(2450, startTime);
        attack = 0.011;
        outGain.gain.setValueAtTime(0.0001, startTime);
        outGain.gain.linearRampToValueAtTime(peakGain * 0.68, startTime + attack);
        outGain.gain.setValueAtTime(peakGain * 0.52, Math.max(startTime + attack, startTime + duration * 0.7));
        outGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration + 0.02);
        break;
      }
      case 'bass_pluck': {
        osc1.type = 'triangle';
        osc1.frequency.setValueAtTime(freq, startTime);
        osc2 = ctx.createOscillator();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(freq, startTime);
        osc2Gain = ctx.createGain();
        osc2Gain.gain.setValueAtTime(0.55, startTime);
        attack = 0.007;
        outGain.gain.setValueAtTime(0.0001, startTime);
        outGain.gain.linearRampToValueAtTime(peakGain, startTime + attack);
        outGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration + 0.025);
        break;
      }
      case 'bass_warm':
      default: {
        osc1.type = 'triangle';
        osc1.frequency.setValueAtTime(freq, startTime);
        attack = 0.016;
        releasePad = 0.04;
        outGain.gain.setValueAtTime(0.0001, startTime);
        outGain.gain.linearRampToValueAtTime(peakGain, startTime + attack);
        outGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration + releasePad);
        break;
      }
    }

    const destNode = filter ?? outGain;
    osc1.connect(destNode);
    if (osc2 && osc2Gain) {
      osc2.connect(osc2Gain);
      osc2Gain.connect(destNode);
    }
    if (filter) {
      filter.connect(outGain);
    }
    outGain.connect(bus);

    const stopAt = startTime + duration + releasePad + 0.02;
    osc1.start(startTime);
    osc1.stop(stopAt);
    if (osc2) {
      osc2.start(startTime);
      osc2.stop(stopAt);
    }
  }

  private scheduleBgmDrum(ctx: AudioContext, bus: AudioNode, hit: DrumHit, startTime: number) {
    if (!hit) return;
    if (hit === 'K') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(125, startTime);
      osc.frequency.exponentialRampToValueAtTime(42, startTime + 0.068);
      gain.gain.setValueAtTime(0.055, startTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.072);
      osc.connect(gain);
      gain.connect(bus);
      osc.start(startTime);
      osc.stop(startTime + 0.08);
      return;
    }
    const dur = hit === 'S' ? 0.055 : hit === 'B' ? 0.042 : 0.024;
    const hpHz = hit === 'S' ? 1500 : hit === 'B' ? 2800 : 4600;
    const peak = hit === 'S' ? 0.024 : hit === 'B' ? 0.011 : 0.013;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(hpHz, startTime);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(peak, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(bus);
    src.start(startTime);
    src.stop(startTime + dur + 0.01);
  }

  private tone(
    freq: number,
    duration: number,
    delay = 0,
    type: OscillatorType = 'square',
    gainPeak = 0.06,
    isBgm = false,
    endFreq?: number,
  ) {
    if (this.isSilenceActive()) return;
    const volScale = ((isBgm ? this.bgmVolume : this.sfxVolume) / 100) * (this.masterVolume / 100);
    if (volScale <= 0) return;
    const ctx = this.getCtx(!isBgm);
    if (!ctx || (isBgm && ctx.state !== 'running')) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const peak = Math.max(0.0005, gainPeak * volScale);
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.015);
  }

  private noise(duration: number, delay = 0, gainPeak = 0.05, highpassHz = 1200, isBgm = false) {
    if (this.isSilenceActive()) return;
    const volScale = ((isBgm ? this.bgmVolume : this.sfxVolume) / 100) * (this.masterVolume / 100);
    if (volScale <= 0) return;
    const ctx = this.getCtx(!isBgm);
    if (!ctx || (isBgm && ctx.state !== 'running')) return;
    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(highpassHz, now);
    const gain = ctx.createGain();
    const peak = Math.max(0.0004, gainPeak * volScale);
    gain.gain.setValueAtTime(peak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.01);
  }

  /** Precision WebAudio Lookahead Scheduler — Zero Main-Thread Frame Jitter! */
  private startBgmLoop() {
    if (typeof window === 'undefined' || this.bgmTimer !== null || this.bgmPaused) return;
    if (this.ctx && this.ctx.state === 'running') {
      this.nextStepTime = Math.max(this.ctx.currentTime + 0.04, this.nextStepTime);
    }
    this.bgmTimer = window.setInterval(() => {
      if (!this.bgmEnabled || this.bgmPaused || this.bgmVolume <= 0 || this.isSilenceActive()) return;
      const ctx = this.ctx;
      if (!ctx || ctx.state !== 'running') return;
      const bus = this.ensureBgmBus(ctx);

      const now = ctx.currentTime;
      if (this.nextStepTime < now - 0.25 || this.nextStepTime > now + 1.8) {
        this.nextStepTime = now + 0.04;
      }

      // Schedule notes up to 260ms ahead on WebAudio's sample-accurate audio thread clock
      while (this.nextStepTime < now + 0.26) {
        const song = this.getActiveSongEntry();
        const t = song.track;
        const idx = this.bgmStep % t.lead.length;
        const stepSec = t.stepMs / 1000;
        const swingOffset = t.swing && idx % 2 === 1 ? stepSec * t.swing : 0;
        const noteStart = this.nextStepTime + swingOffset;
        const dur = stepSec * (t.gate ?? 0.9);

        const leadFreq = N[t.lead[idx]] ?? 0;
        const harmFreq = N[t.harmony[idx]] ?? 0;
        const bassFreq = N[t.bass[idx]] ?? 0;
        const drum = t.drums?.[idx] ?? '';

        if (leadFreq > 0) {
          this.scheduleBgmVoice(ctx, bus, leadFreq, noteStart, dur, t.leadTimbre, t.leadGain ?? 0.045);
        }
        if (harmFreq > 0) {
          this.scheduleBgmVoice(ctx, bus, harmFreq, noteStart, dur * 0.92, t.harmTimbre, t.harmGain ?? 0.026);
        }
        if (bassFreq > 0) {
          this.scheduleBgmVoice(ctx, bus, bassFreq, noteStart, dur * 1.05, t.bassTimbre, t.bassGain ?? 0.052);
        }
        if (drum) {
          this.scheduleBgmDrum(ctx, bus, drum, noteStart);
        }

        this.nextStepTime += stepSec;
        this.bgmStep += 1;
        if (this.bgmStep >= t.lead.length) {
          this.bgmStep = 0;
          this.songCycleCount += 1;
          const list = getRegionalBgmPlaylist(this.currentTrack);
          // Let each song play for ~90 seconds (min 4 full loops) instead of abruptly jumping tracks every ~20 seconds!
          const minCyclesForFullPlay = Math.max(4, Math.ceil(90000 / Math.max(4000, t.lead.length * t.stepMs)));
          if (this.songCycleCount >= minCyclesForFullPlay && list.length > 1 && this.bgmPlayMode !== 'single_loop') {
            this.songCycleCount = 0;
            this.shuffleHistory.push(this.currentSongIdx);
            if (this.shuffleHistory.length > 16) this.shuffleHistory.shift();
            this.currentSongIdx =
              this.bgmPlayMode === 'shuffle'
                ? this.pickRandomNextIndex(list.length, this.currentSongIdx)
                : (this.currentSongIdx + 1) % list.length;
            this.emitBgmState();
          }
        }
      }
    }, 65);
  }

  private stopBgmLoop() {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  /** Unlock WebAudio on user gesture so BGM & procedural weather ambience begin immediately if enabled */
  unlock() {
    const ctx = this.getCtx(true);
    if (ctx) {
      this.ensureBgmBus(ctx);
      this.syncBgmBusGain();
      if (ctx.state === 'running') {
        this.weatherAmbience.attachContext(ctx);
      } else {
        void ctx
          .resume()
          .then(() => this.weatherAmbience.attachContext(ctx))
          .catch(() => {});
      }
    }
    if (this.bgmEnabled && !this.bgmPaused && this.bgmVolume > 0) {
      this.startBgmLoop();
    }
  }

  /** Play authentic official Pokémon cry unified with gentle Switch-style warm de-harshing EQ */
  playCry(dexId: number) {
    this.playAudioUrl(this.resolveCryUrl(dexId), false, 'warm');
  }

  /**
   * True continuous Web Audio seismic / rock-shifting stream (`playSustainedTerrainShift`) — ZERO staccato loop
   * or repetitive pulsing! Generates ONE unbroken, lowpass-swept crustal rumble + sub-bass earth groan +
   * irregular non-periodic stone-cracking transients that escalate organically from hairline crack to full upheaval
   * and fade smoothly out over the exact `durationSec` of the 3D terrain transformation.
   */
  playSustainedTerrainShift(kind: 'rift' | 'fill', durationSec: number, strength = 1.0) {
    this.unlock();
    if (this.isSilenceActive() || !this.combatSfxEnabled) return;
    const volScale = (this.sfxVolume / 100) * (this.masterVolume / 100);
    if (volScale <= 0) return;
    const ctx = this.getCtx(true);
    if (!ctx) return;

    const dur = Math.max(0.55, Math.min(12.0, Number.isFinite(durationSec) ? durationSec : 1.4));
    const powerGain = Math.max(0.55, Math.min(1.45, 0.78 + Math.log1p(Math.max(0, strength)) * 0.28));
    const now = ctx.currentTime + 0.01;
    const end = now + dur;

    // 1. Continuous looping noise buffer shaped with a sweeping LOWPASS filter (deep warm earth roar, ZERO harsh hiss!)
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = this.getNoiseBuffer(ctx);
    noiseSrc.loop = true;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.setValueAtTime(kind === 'rift' ? 2.4 : 1.4, now);
    if (kind === 'rift') {
      // Hairline crack (low muffled 110Hz) -> escalating violent tear (340Hz) -> heavy settling close (75Hz)
      lp.frequency.setValueAtTime(105, now);
      lp.frequency.exponentialRampToValueAtTime(165, now + dur * 0.24);
      lp.frequency.exponentialRampToValueAtTime(Math.min(440, 295 + strength * 24), now + dur * 0.68);
      lp.frequency.exponentialRampToValueAtTime(72, end);
    } else {
      // Tumbling boulders & scree packing into chasm
      lp.frequency.setValueAtTime(220, now);
      lp.frequency.exponentialRampToValueAtTime(480, now + dur * 0.45);
      lp.frequency.exponentialRampToValueAtTime(135, end);
    }

    // Gentle organic non-mechanical LFO modulation on filter cutoff so the rumble breathes like real geology
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(kind === 'rift' ? 2.1 + Math.random() * 1.1 : 3.4 + Math.random() * 1.4, now);
    lfoGain.gain.setValueAtTime(kind === 'rift' ? 42 : 75, now);
    lfo.connect(lfoGain);
    lfoGain.connect(lp.frequency);

    const rumbleGain = ctx.createGain();
    const peakNoise = Math.max(0.001, (kind === 'rift' ? 0.24 : 0.17) * powerGain * volScale);
    rumbleGain.gain.setValueAtTime(0.0004, now);
    if (kind === 'rift') {
      // Hairline initiation -> accelerating escalation -> deep tectonic climax -> smooth settle
      rumbleGain.gain.exponentialRampToValueAtTime(peakNoise * 0.36, now + dur * 0.18);
      rumbleGain.gain.exponentialRampToValueAtTime(peakNoise, now + dur * 0.68);
      rumbleGain.gain.setValueAtTime(peakNoise * 0.9, now + dur * 0.82);
      rumbleGain.gain.exponentialRampToValueAtTime(0.0001, end + 0.08);
    } else {
      rumbleGain.gain.exponentialRampToValueAtTime(peakNoise, now + dur * 0.28);
      rumbleGain.gain.exponentialRampToValueAtTime(peakNoise * 0.72, now + dur * 0.75);
      rumbleGain.gain.exponentialRampToValueAtTime(0.0001, end + 0.06);
    }

    noiseSrc.connect(lp);
    lp.connect(rumbleGain);
    rumbleGain.connect(ctx.destination);
    noiseSrc.start(now);
    lfo.start(now);
    noiseSrc.stop(end + 0.12);
    lfo.stop(end + 0.12);

    // 2. Continuous deep sub-bass crustal groan (triangle + detuned lowpass drone — ZERO re-trigger clicks!)
    if (kind === 'rift') {
      const subOsc = ctx.createOscillator();
      subOsc.type = 'triangle';
      const startSubHz = Math.max(38, 62 - Math.min(16, strength * 3.2));
      subOsc.frequency.setValueAtTime(startSubHz, now);
      subOsc.frequency.exponentialRampToValueAtTime(startSubHz * 1.18, now + dur * 0.62);
      subOsc.frequency.exponentialRampToValueAtTime(28, end + 0.06);

      const subGain = ctx.createGain();
      const peakSub = Math.max(0.001, 0.14 * powerGain * volScale);
      subGain.gain.setValueAtTime(0.0004, now);
      subGain.gain.exponentialRampToValueAtTime(peakSub * 0.45, now + dur * 0.22);
      subGain.gain.exponentialRampToValueAtTime(peakSub, now + dur * 0.68);
      subGain.gain.exponentialRampToValueAtTime(0.0001, end + 0.1);

      subOsc.connect(subGain);
      subGain.connect(ctx.destination);
      subOsc.start(now);
      subOsc.stop(end + 0.14);
    }

    // 3. Sparse, irregular (non-periodic!) organic rock-fracture cracks scattered along the escalation phase
    const crackCount = Math.max(2, Math.min(6, Math.round(1.5 + dur * 1.1)));
    let cursor = dur * 0.16;
    for (let i = 0; i < crackCount; i++) {
      const stepSpan = (dur * 0.74) / crackCount;
      const offset = cursor + stepSpan * (0.18 + Math.random() * 0.62);
      cursor += stepSpan;
      if (offset >= dur * 0.94) break;
      const tAt = now + offset;
      const frac = offset / dur;
      const crackSrc = ctx.createBufferSource();
      crackSrc.buffer = this.getNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime((kind === 'rift' ? 520 : 380) + Math.random() * 980, tAt);
      bp.Q.setValueAtTime(1.8 + Math.random() * 2.2, tAt);
      const cGain = ctx.createGain();
      const cPeak = Math.max(0.0005, (0.045 + frac * 0.065) * powerGain * volScale * (0.7 + Math.random() * 0.5));
      const cDur = 0.055 + Math.random() * 0.09;
      cGain.gain.setValueAtTime(0.0004, tAt);
      cGain.gain.linearRampToValueAtTime(cPeak, tAt + 0.008);
      cGain.gain.exponentialRampToValueAtTime(0.0001, tAt + cDur);
      crackSrc.connect(bp);
      bp.connect(cGain);
      cGain.connect(ctx.destination);
      crackSrc.start(tAt);
      crackSrc.stop(tAt + cDur + 0.02);
    }
  }

  private lastStreamByFamily = new Map<string, number>();

  /**
   * Continuous, non-repetitive Web Audio elemental stream synthesizer for ALL sustained / heavy skills
   * (fire jet/vortex, water torrent/surf, blizzard/ice beam, rolling thunder, wind/twister howl,
   * resonant energy beams, meteor barrage, rock/stone eruption, psychic swell, kinetic barrage).
   * Uses ONE smooth looping noise/oscillator stream with organic filter sweeps & sparse irregular accents —
   * ZERO harsh clicks, ZERO staccato repetition, ZERO abrupt cutoff while VFX are still roaring!
   */
  private playSustainedElementalStream(
    family:
      | 'fire'
      | 'water'
      | 'ice'
      | 'electric'
      | 'wind'
      | 'beam'
      | 'meteor'
      | 'rock'
      | 'psychic'
      | 'fighting'
      | 'grass'
      | 'poison'
      | 'ghost'
      | 'dark'
      | 'fairy'
      | 'bug'
      | 'steel'
      | 'normal'
      | 'chomp'
      | 'siphon'
      | 'status_weather'
      | 'status_heal'
      | 'status_barrier'
      | 'status_buff'
      | 'status_hex'
      | 'coin_rain'
      | 'explosion'
      | 'melody'
      | 'steam'
      | 'spear_volley'
      | 'blade_slash'
      | 'heavy_slam'
      | 'comet_dash'
      | 'speed_zip'
      | 'drill_pierce'
      | 'fist_barrage'
      | 'spin_wheel'
      | 'whip_crack'
      | 'orb_bomb'
      | 'pillar_erupt'
      | 'prism_pulse'
      | 'bubble_pop'
      | 'heat_sweep',
    durationSec: number,
    strength = 1.0,
    meta?: { skillId?: string; skillType?: string; burstWaves?: number },
  ) {
    if (this.isSilenceActive() || !this.combatSfxEnabled) return;
    const volScale = (this.sfxVolume / 100) * (this.masterVolume / 100);
    if (volScale <= 0) return;
    const ctx = this.getCtx(true);
    if (!ctx) return;

    // Gentle 80ms per-family dedupe so multi-follower salvos in the main game stay crisp without phase clipping!
    const famKey = `${family}:${meta?.skillType ?? ''}`;
    const prevAt = this.lastStreamByFamily.get(famKey) ?? -99;
    if (ctx.currentTime - prevAt < 0.08) return;
    this.lastStreamByFamily.set(famKey, ctx.currentTime);

    const dur = Math.max(0.55, Math.min(8.0, Number.isFinite(durationSec) ? durationSec : 1.65));
    const powerGain = Math.max(0.6, Math.min(1.45, 0.78 + Math.log1p(Math.max(0, strength)) * 0.26));
    const now = ctx.currentTime + 0.01;
    const end = now + dur;

    // Elemental register + deterministic per-move harmonic ratio + subtle organic per-cast micro-variation
    // so every move within the same type sounds distinctly sculpted and alive (never copy-pasted!).
    const TYPE_PITCH: Record<string, number> = {
      ice: 1.28,
      fairy: 1.34,
      electric: 1.22,
      psychic: 1.18,
      steel: 1.15,
      bug: 1.12,
      flying: 1.1,
      poison: 1.06,
      water: 1.04,
      grass: 1.02,
      normal: 1.0,
      fighting: 0.94,
      fire: 0.91,
      ghost: 0.88,
      dragon: 0.85,
      dark: 0.82,
      rock: 0.78,
      ground: 0.75,
    };
    const mType = (meta?.skillType ?? '').toLowerCase();
    const mId = (meta?.skillId ?? '').toLowerCase();
    let idHash = 0;
    for (let ci = 0; ci < mId.length; ci++) {
      idHash = (idHash * 31 + mId.charCodeAt(ci)) | 0;
    }
    const idNorm = (Math.abs(idHash) % 1000) / 1000; // 0..1 deterministic per move
    const idRatio = 0.89 + idNorm * 0.24; // ±12% unique musical interval per move
    const castJitter = 0.965 + Math.random() * 0.07; // organic live micro-detune per cast
    const pitch = Math.max(0.65, Math.min(1.58, (TYPE_PITCH[mType] ?? 1.0) * idRatio * castJitter));
    const waves = Math.max(1, Math.min(7, meta?.burstWaves ?? 3));

    const spawnFilteredNoise = (opts: {
      filterType: BiquadFilterType;
      fStart: number;
      fPeak: number;
      fEnd: number;
      q: number;
      lfoHz: number;
      lfoDepth: number;
      gainPeak: number;
      attackFrac?: number;
      peakFrac?: number;
    }) => {
      const src = ctx.createBufferSource();
      src.buffer = this.getNoiseBuffer(ctx);
      src.loop = true;

      const flt = ctx.createBiquadFilter();
      flt.type = opts.filterType;
      flt.Q.setValueAtTime(opts.q, now);
      flt.frequency.setValueAtTime(Math.max(40, Math.min(9000, opts.fStart * pitch)), now);
      flt.frequency.exponentialRampToValueAtTime(Math.max(50, Math.min(9500, opts.fPeak * pitch)), now + dur * (opts.peakFrac ?? 0.55));
      flt.frequency.exponentialRampToValueAtTime(Math.max(40, Math.min(9000, opts.fEnd * pitch)), end);

      const lfo = ctx.createOscillator();
      const lfoG = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(opts.lfoHz * (0.9 + Math.random() * 0.2), now);
      lfoG.gain.setValueAtTime(opts.lfoDepth, now);
      lfo.connect(lfoG);
      lfoG.connect(flt.frequency);

      const g = ctx.createGain();
      const peak = Math.max(0.0008, opts.gainPeak * powerGain * volScale);
      const atk = Math.max(0.04, dur * (opts.attackFrac ?? 0.16));
      g.gain.setValueAtTime(0.0004, now);
      g.gain.exponentialRampToValueAtTime(peak, now + atk);
      g.gain.setValueAtTime(peak * 0.88, now + dur * 0.76);
      g.gain.exponentialRampToValueAtTime(0.0001, end + 0.08);

      src.connect(flt);
      flt.connect(g);
      g.connect(ctx.destination);
      src.start(now);
      lfo.start(now);
      src.stop(end + 0.12);
      lfo.stop(end + 0.12);
    };

    const spawnSparseAccents = (count: number, fMin: number, fMax: number, q: number, peakMult: number, dMin: number, dMax: number) => {
      let cursor = dur * 0.12;
      const stepSpan = (dur * 0.76) / Math.max(1, count);
      for (let i = 0; i < count; i++) {
        const tAt = now + cursor + stepSpan * (0.18 + Math.random() * 0.64);
        cursor += stepSpan;
        if (tAt >= end - 0.08) break;
        const src = ctx.createBufferSource();
        src.buffer = this.getNoiseBuffer(ctx);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(fMin + Math.random() * (fMax - fMin), tAt);
        bp.Q.setValueAtTime(q, tAt);
        const g = ctx.createGain();
        const pk = Math.max(0.0005, peakMult * powerGain * volScale * (0.72 + Math.random() * 0.5));
        const cd = dMin + Math.random() * (dMax - dMin);
        g.gain.setValueAtTime(0.0004, tAt);
        g.gain.linearRampToValueAtTime(pk, tAt + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, tAt + cd);
        src.connect(bp);
        bp.connect(g);
        g.connect(ctx.destination);
        src.start(tAt);
        src.stop(tAt + cd + 0.02);
      }
    };

    if (family === 'fire') {
      // Warm roaring blaze + organic flame-lick LFO + sparse irregular ember crackles
      spawnFilteredNoise({
        filterType: 'lowpass',
        fStart: 155,
        fPeak: 580,
        fEnd: 140,
        q: 1.9,
        lfoHz: 4.1,
        lfoDepth: 95,
        gainPeak: 0.2,
        attackFrac: 0.14,
        peakFrac: 0.48,
      });
      spawnSparseAccents(Math.min(6, Math.max(2, Math.round(dur * 1.4))), 1100, 2600, 3.0, 0.042, 0.04, 0.085);
    } else if (family === 'water') {
      // Sweeping pressurized hydro torrent / rolling ocean wave crest
      spawnFilteredNoise({
        filterType: 'bandpass',
        fStart: 250,
        fPeak: 820,
        fEnd: 185,
        q: 1.2,
        lfoHz: 2.3,
        lfoDepth: 115,
        gainPeak: 0.21,
        attackFrac: 0.2,
        peakFrac: 0.52,
      });
      spawnFilteredNoise({
        filterType: 'lowpass',
        fStart: 120,
        fPeak: 260,
        fEnd: 90,
        q: 1.1,
        lfoHz: 1.6,
        lfoDepth: 35,
        gainPeak: 0.11,
        attackFrac: 0.22,
        peakFrac: 0.55,
      });
    } else if (family === 'ice') {
      // Arctic crystalline wind sweep + delicate non-periodic frost chimes
      spawnFilteredNoise({
        filterType: 'bandpass',
        fStart: 680,
        fPeak: 2050,
        fEnd: 540,
        q: 1.8,
        lfoHz: 2.6,
        lfoDepth: 220,
        gainPeak: 0.14,
        attackFrac: 0.18,
        peakFrac: 0.55,
      });
      const chimes = Math.min(5, Math.max(2, Math.round(dur * 1.1)));
      const notes = [1318.5, 1567.9, 1760.0, 2093.0, 2349.3];
      for (let i = 0; i < chimes; i++) {
        const delay = dur * (0.14 + (i / chimes) * 0.65) + Math.random() * 0.14;
        const f = notes[(i + Math.floor(Math.random() * notes.length)) % notes.length];
        this.tone(f, 0.16, delay, 'triangle', 0.03 * powerGain, false, f * 1.12);
      }
    } else if (family === 'electric') {
      // Crisp initial electric arc snap -> continuous rolling lowpass thunder boom (ZERO staccato!)
      this.tone(1520, 0.08, 0.0, 'sawtooth', 0.055 * powerGain, false, 240);
      spawnSparseAccents(2, 1600, 3400, 2.5, 0.065, 0.04, 0.09);
      spawnFilteredNoise({
        filterType: 'lowpass',
        fStart: 420,
        fPeak: 240,
        fEnd: 68,
        q: 2.2,
        lfoHz: 3.1,
        lfoDepth: 55,
        gainPeak: 0.24,
        attackFrac: 0.08,
        peakFrac: 0.35,
      });
    } else if (family === 'wind') {
      // Continuous haunting sweeping wind/vortex howl with slow organic Doppler modulation
      spawnFilteredNoise({
        filterType: 'bandpass',
        fStart: 220,
        fPeak: 660,
        fEnd: 175,
        q: 2.8,
        lfoHz: 1.55,
        lfoDepth: 145,
        gainPeak: 0.18,
        attackFrac: 0.22,
        peakFrac: 0.52,
      });
    } else if (family === 'beam') {
      // Smooth charge-up hum -> sustained dual-detuned resonant laser roar -> clean power-down
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      oscA.type = 'sawtooth';
      oscB.type = 'triangle';
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(360, now);
      lp.frequency.exponentialRampToValueAtTime(1450, now + dur * 0.28);
      lp.frequency.exponentialRampToValueAtTime(320, end);
      oscA.frequency.setValueAtTime(155, now);
      oscA.frequency.exponentialRampToValueAtTime(248, now + dur * 0.25);
      oscA.frequency.exponentialRampToValueAtTime(118, end);
      oscB.frequency.setValueAtTime(312, now);
      oscB.frequency.exponentialRampToValueAtTime(498, now + dur * 0.25);
      oscB.frequency.exponentialRampToValueAtTime(220, end);
      const g = ctx.createGain();
      const pk = Math.max(0.001, 0.095 * powerGain * volScale);
      g.gain.setValueAtTime(0.0004, now);
      g.gain.exponentialRampToValueAtTime(pk, now + dur * 0.24);
      g.gain.setValueAtTime(pk * 0.85, now + dur * 0.78);
      g.gain.exponentialRampToValueAtTime(0.0001, end + 0.07);
      oscA.connect(lp);
      oscB.connect(lp);
      lp.connect(g);
      g.connect(ctx.destination);
      oscA.start(now);
      oscB.start(now);
      oscA.stop(end + 0.1);
      oscB.stop(end + 0.1);
      spawnFilteredNoise({
        filterType: 'bandpass',
        fStart: 420,
        fPeak: 1150,
        fEnd: 280,
        q: 1.6,
        lfoHz: 5.2,
        lfoDepth: 85,
        gainPeak: 0.11,
        attackFrac: 0.2,
        peakFrac: 0.45,
      });
    } else if (family === 'meteor') {
      // Descending atmospheric entry whoosh -> rolling heavy staggered meteor impacts
      spawnFilteredNoise({
        filterType: 'lowpass',
        fStart: 780,
        fPeak: 240,
        fEnd: 78,
        q: 1.9,
        lfoHz: 2.2,
        lfoDepth: 55,
        gainPeak: 0.22,
        attackFrac: 0.18,
        peakFrac: 0.62,
      });
      const hits = Math.min(5, Math.max(2, Math.round(1.6 + dur * 0.9)));
      for (let i = 0; i < hits; i++) {
        const delay = dur * (0.22 + (i / hits) * 0.56) + Math.random() * 0.09;
        const base = 95 - i * 8 + Math.random() * 18;
        this.tone(base, 0.24, delay, 'triangle', 0.08 * powerGain, false, 34);
      }
    } else if (family === 'rock') {
      // Cascading rock avalanche & sharp irregular crystalline stone fractures
      spawnFilteredNoise({
        filterType: 'lowpass',
        fStart: 220,
        fPeak: 460,
        fEnd: 130,
        q: 1.6,
        lfoHz: 3.3,
        lfoDepth: 75,
        gainPeak: 0.18,
        attackFrac: 0.15,
        peakFrac: 0.5,
      });
      spawnSparseAccents(Math.min(5, Math.max(2, Math.round(dur * 1.6))), 480, 1450, 2.1, 0.068, 0.05, 0.11);
    } else if (family === 'psychic') {
      // Eerie dual-detuned harmonic telekinetic swell + phase shimmer
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o1.type = 'sine';
      o2.type = 'triangle';
      o1.frequency.setValueAtTime(340, now);
      o1.frequency.exponentialRampToValueAtTime(640, now + dur * 0.55);
      o1.frequency.exponentialRampToValueAtTime(280, end);
      o2.frequency.setValueAtTime(345, now);
      o2.frequency.exponentialRampToValueAtTime(652, now + dur * 0.55);
      o2.frequency.exponentialRampToValueAtTime(284, end);
      const g = ctx.createGain();
      const pk = Math.max(0.001, 0.078 * powerGain * volScale);
      g.gain.setValueAtTime(0.0004, now);
      g.gain.exponentialRampToValueAtTime(pk, now + dur * 0.32);
      g.gain.setValueAtTime(pk * 0.82, now + dur * 0.72);
      g.gain.exponentialRampToValueAtTime(0.0001, end + 0.08);
      o1.connect(g);
      o2.connect(g);
      g.connect(ctx.destination);
      o1.start(now);
      o2.start(now);
      o1.stop(end + 0.1);
      o2.stop(end + 0.1);
    } else if (family === 'grass') {
      // Rustling dense forest canopy wind + woody creeping root snaps & petal flutter
      spawnFilteredNoise({
        filterType: 'bandpass',
        fStart: 380,
        fPeak: 1280,
        fEnd: 290,
        q: 1.35,
        lfoHz: 3.4,
        lfoDepth: 210,
        gainPeak: 0.17,
        attackFrac: 0.18,
        peakFrac: 0.52,
      });
      spawnSparseAccents(Math.min(6, Math.max(2, Math.round(dur * 1.8))), 260, 780, 2.8, 0.062, 0.045, 0.095);
    } else if (family === 'poison') {
      // Viscous bubbling low-mid toxic cauldron gurgle + irregular popping acid hiss
      spawnFilteredNoise({
        filterType: 'bandpass',
        fStart: 190,
        fPeak: 540,
        fEnd: 155,
        q: 3.2,
        lfoHz: 5.8,
        lfoDepth: 165,
        gainPeak: 0.19,
        attackFrac: 0.16,
        peakFrac: 0.48,
      });
      const pops = Math.min(6, Math.max(2, Math.round(dur * 1.7)));
      for (let i = 0; i < pops; i++) {
        const delay = dur * (0.14 + (i / pops) * 0.68) + Math.random() * 0.1;
        const f0 = 210 + Math.random() * 240;
        this.tone(f0, 0.085, delay, 'sine', 0.045 * powerGain, false, f0 * 1.85);
      }
      spawnSparseAccents(Math.min(4, Math.max(2, Math.round(dur * 1.1))), 1400, 3100, 2.4, 0.036, 0.05, 0.11);
    } else if (family === 'ghost') {
      // Haunting hollow tritone/minor-third phantom choir + eerie airy spectral sweep
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoG = ctx.createGain();
      o1.type = 'sine';
      o2.type = 'triangle';
      o1.frequency.setValueAtTime(246.94, now);
      o1.frequency.exponentialRampToValueAtTime(369.99, now + dur * 0.48);
      o1.frequency.exponentialRampToValueAtTime(196.0, end);
      o2.frequency.setValueAtTime(293.66, now);
      o2.frequency.exponentialRampToValueAtTime(440.0, now + dur * 0.5);
      o2.frequency.exponentialRampToValueAtTime(220.0, end);
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(4.8, now);
      lfoG.gain.setValueAtTime(14, now);
      lfo.connect(lfoG);
      lfoG.connect(o1.frequency);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(980, now);
      const g = ctx.createGain();
      const pk = Math.max(0.001, 0.082 * powerGain * volScale);
      g.gain.setValueAtTime(0.0004, now);
      g.gain.exponentialRampToValueAtTime(pk, now + dur * 0.3);
      g.gain.setValueAtTime(pk * 0.8, now + dur * 0.72);
      g.gain.exponentialRampToValueAtTime(0.0001, end + 0.1);
      o1.connect(lp);
      o2.connect(lp);
      lp.connect(g);
      g.connect(ctx.destination);
      o1.start(now);
      o2.start(now);
      lfo.start(now);
      o1.stop(end + 0.14);
      o2.stop(end + 0.14);
      lfo.stop(end + 0.14);
      spawnFilteredNoise({
        filterType: 'bandpass',
        fStart: 540,
        fPeak: 1180,
        fEnd: 320,
        q: 2.6,
        lfoHz: 1.9,
        lfoDepth: 160,
        gainPeak: 0.11,
        attackFrac: 0.28,
        peakFrac: 0.56,
      });
    } else if (family === 'dark') {
      // Gravitational sub-bass vacuum pull -> jagged obsidian shockwave tear
      const sub = ctx.createOscillator();
      sub.type = 'sawtooth';
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.setValueAtTime(3.0, now);
      lp.frequency.setValueAtTime(240, now);
      lp.frequency.exponentialRampToValueAtTime(95, now + dur * 0.34);
      lp.frequency.exponentialRampToValueAtTime(620, now + dur * 0.52);
      lp.frequency.exponentialRampToValueAtTime(80, end);
      sub.frequency.setValueAtTime(118, now);
      sub.frequency.exponentialRampToValueAtTime(52, now + dur * 0.36);
      sub.frequency.exponentialRampToValueAtTime(84, now + dur * 0.52);
      sub.frequency.exponentialRampToValueAtTime(36, end);
      const g = ctx.createGain();
      const pk = Math.max(0.001, 0.11 * powerGain * volScale);
      g.gain.setValueAtTime(0.0004, now);
      g.gain.exponentialRampToValueAtTime(pk * 0.75, now + dur * 0.32);
      g.gain.linearRampToValueAtTime(pk, now + dur * 0.48);
      g.gain.exponentialRampToValueAtTime(0.0001, end + 0.08);
      sub.connect(lp);
      lp.connect(g);
      g.connect(ctx.destination);
      sub.start(now);
      sub.stop(end + 0.12);
      spawnFilteredNoise({
        filterType: 'lowpass',
        fStart: 160,
        fPeak: 680,
        fEnd: 110,
        q: 2.1,
        lfoHz: 2.7,
        lfoDepth: 95,
        gainPeak: 0.18,
        attackFrac: 0.3,
        peakFrac: 0.52,
      });
    } else if (family === 'fairy') {
      // Shimmering warm celesta/moonlight pad + delicate non-periodic pentatonic star chimes
      const padA = ctx.createOscillator();
      const padB = ctx.createOscillator();
      padA.type = 'sine';
      padB.type = 'triangle';
      padA.frequency.setValueAtTime(523.25, now);
      padA.frequency.exponentialRampToValueAtTime(783.99, now + dur * 0.55);
      padA.frequency.exponentialRampToValueAtTime(659.25, end);
      padB.frequency.setValueAtTime(783.99, now);
      padB.frequency.exponentialRampToValueAtTime(1046.5, now + dur * 0.55);
      padB.frequency.exponentialRampToValueAtTime(987.77, end);
      const g = ctx.createGain();
      const pk = Math.max(0.001, 0.062 * powerGain * volScale);
      g.gain.setValueAtTime(0.0004, now);
      g.gain.exponentialRampToValueAtTime(pk, now + dur * 0.25);
      g.gain.setValueAtTime(pk * 0.78, now + dur * 0.72);
      g.gain.exponentialRampToValueAtTime(0.0001, end + 0.12);
      padA.connect(g);
      padB.connect(g);
      g.connect(ctx.destination);
      padA.start(now);
      padB.start(now);
      padA.stop(end + 0.16);
      padB.stop(end + 0.16);
      const scale = [1046.5, 1174.66, 1318.51, 1567.98, 1760.0, 2093.0];
      const count = Math.min(6, Math.max(3, Math.round(dur * 1.6)));
      for (let i = 0; i < count; i++) {
        const delay = dur * (0.1 + (i / count) * 0.7) + Math.random() * 0.1;
        const f = scale[(i * 2 + Math.floor(Math.random() * 2)) % scale.length];
        this.tone(f, 0.2, delay, 'triangle', 0.032 * powerGain, false, f * 1.04);
      }
    } else if (family === 'bug') {
      // Organic fluttering insect-swarm hum (modulated narrow sawtooth + airy wing whoosh)
      const buzz = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoG = ctx.createGain();
      buzz.type = 'sawtooth';
      buzz.frequency.setValueAtTime(175, now);
      buzz.frequency.exponentialRampToValueAtTime(248, now + dur * 0.48);
      buzz.frequency.exponentialRampToValueAtTime(150, end);
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(22 + Math.random() * 5, now);
      lfoG.gain.setValueAtTime(18, now);
      lfo.connect(lfoG);
      lfoG.connect(buzz.frequency);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(860, now);
      bp.frequency.exponentialRampToValueAtTime(1550, now + dur * 0.5);
      bp.frequency.exponentialRampToValueAtTime(640, end);
      bp.Q.setValueAtTime(2.6, now);
      const g = ctx.createGain();
      const pk = Math.max(0.001, 0.072 * powerGain * volScale);
      g.gain.setValueAtTime(0.0004, now);
      g.gain.exponentialRampToValueAtTime(pk, now + dur * 0.2);
      g.gain.setValueAtTime(pk * 0.85, now + dur * 0.75);
      g.gain.exponentialRampToValueAtTime(0.0001, end + 0.08);
      buzz.connect(bp);
      bp.connect(g);
      g.connect(ctx.destination);
      buzz.start(now);
      lfo.start(now);
      buzz.stop(end + 0.12);
      lfo.stop(end + 0.12);
      spawnSparseAccents(Math.min(5, Math.max(2, Math.round(dur * 1.5))), 1600, 3200, 2.2, 0.044, 0.04, 0.085);
    } else if (family === 'steel') {
      // Cold resonant metallic blade ring (inharmonic overtone pair) + razor steel swoosh
      const m1 = ctx.createOscillator();
      const m2 = ctx.createOscillator();
      m1.type = 'triangle';
      m2.type = 'sine';
      m1.frequency.setValueAtTime(680, now);
      m1.frequency.exponentialRampToValueAtTime(1020, now + dur * 0.25);
      m1.frequency.exponentialRampToValueAtTime(540, end);
      m2.frequency.setValueAtTime(1515, now);
      m2.frequency.exponentialRampToValueAtTime(2260, now + dur * 0.25);
      m2.frequency.exponentialRampToValueAtTime(1180, end);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(420, now);
      const g = ctx.createGain();
      const pk = Math.max(0.001, 0.075 * powerGain * volScale);
      g.gain.setValueAtTime(0.0004, now);
      g.gain.exponentialRampToValueAtTime(pk, now + dur * 0.14);
      g.gain.exponentialRampToValueAtTime(0.0001, end + 0.1);
      m1.connect(hp);
      m2.connect(hp);
      hp.connect(g);
      g.connect(ctx.destination);
      m1.start(now);
      m2.start(now);
      m1.stop(end + 0.14);
      m2.stop(end + 0.14);
      spawnFilteredNoise({
        filterType: 'bandpass',
        fStart: 1200,
        fPeak: 2800,
        fEnd: 820,
        q: 2.4,
        lfoHz: 4.5,
        lfoDepth: 260,
        gainPeak: 0.14,
        attackFrac: 0.12,
        peakFrac: 0.44,
      });
      spawnSparseAccents(Math.min(4, Math.max(2, Math.round(dur * 1.4))), 2200, 4200, 4.2, 0.055, 0.035, 0.08);
    } else if (family === 'normal') {
      // Rising air-compression rush -> deep supersonic Mach shockwave boom!
      spawnFilteredNoise({
        filterType: 'lowpass',
        fStart: 950,
        fPeak: 320,
        fEnd: 95,
        q: 1.8,
        lfoHz: 2.5,
        lfoDepth: 75,
        gainPeak: 0.22,
        attackFrac: 0.14,
        peakFrac: 0.45,
      });
      this.tone(185, 0.28, dur * 0.22, 'triangle', 0.095 * powerGain, false, 42);
      this.tone(128, 0.34, dur * 0.42, 'sine', 0.085 * powerGain, false, 34);
    } else if (family === 'chomp') {
      // Heavy hinged jaw tension -> sharp percussive bone/metallic bite snap & crunch!
      this.tone(240, 0.14, 0.04, 'triangle', 0.055 * powerGain, false, 130);
      this.tone(180, 0.18, dur * 0.34, 'sawtooth', 0.1 * powerGain, false, 46);
      spawnSparseAccents(3, 620, 1900, 2.2, 0.09, 0.045, 0.095);
      spawnFilteredNoise({
        filterType: 'lowpass',
        fStart: 280,
        fPeak: 540,
        fEnd: 95,
        q: 1.8,
        lfoHz: 4.0,
        lfoDepth: 80,
        gainPeak: 0.17,
        attackFrac: 0.28,
        peakFrac: 0.44,
      });
    } else if (family === 'siphon') {
      // Smooth upward harmonic vitality absorption glissando + shimmering energy droplets
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o1.type = 'sine';
      o2.type = 'triangle';
      o1.frequency.setValueAtTime(293.66, now);
      o1.frequency.exponentialRampToValueAtTime(659.25, now + dur * 0.72);
      o1.frequency.exponentialRampToValueAtTime(783.99, end);
      o2.frequency.setValueAtTime(440, now);
      o2.frequency.exponentialRampToValueAtTime(987.77, now + dur * 0.75);
      const g = ctx.createGain();
      const pk = Math.max(0.001, 0.068 * powerGain * volScale);
      g.gain.setValueAtTime(0.0004, now);
      g.gain.exponentialRampToValueAtTime(pk, now + dur * 0.35);
      g.gain.exponentialRampToValueAtTime(0.0001, end + 0.1);
      o1.connect(g);
      o2.connect(g);
      g.connect(ctx.destination);
      o1.start(now);
      o2.start(now);
      o1.stop(end + 0.14);
      o2.stop(end + 0.14);
      const drops = [523.25, 659.25, 783.99, 1046.5];
      for (let i = 0; i < 4; i++) {
        this.tone(drops[i], 0.14, dur * (0.18 + i * 0.16), 'triangle', 0.032 * powerGain, false, drops[i] * 1.15);
      }
    } else if (family === 'status_weather') {
      // Majestic skyward atmospheric summoning swell
      spawnFilteredNoise({
        filterType: 'bandpass',
        fStart: 200,
        fPeak: 960,
        fEnd: 280,
        q: 1.9,
        lfoHz: 1.4,
        lfoDepth: 120,
        gainPeak: 0.19,
        attackFrac: 0.32,
        peakFrac: 0.62,
      });
      this.tone(261.63, dur * 0.7, 0.08, 'triangle', 0.055 * powerGain, false, 523.25);
      this.tone(392.0, dur * 0.65, 0.2, 'sine', 0.05 * powerGain, false, 783.99);
    } else if (family === 'status_heal') {
      // Soothing healing bell chord bloom
      const chord = [523.25, 659.25, 783.99, 1046.5, 1318.51];
      for (let i = 0; i < chord.length; i++) {
        this.tone(chord[i], 0.38, i * 0.09, 'triangle', 0.044 * powerGain, false, chord[i] * 1.02);
      }
    } else if (family === 'status_barrier') {
      // Crisp crystalline prism shield assembly hum
      this.tone(660, 0.25, 0.0, 'triangle', 0.06 * powerGain, false, 990);
      this.tone(990, 0.35, 0.1, 'sine', 0.055 * powerGain, false, 1320);
      spawnFilteredNoise({
        filterType: 'highpass',
        fStart: 1600,
        fPeak: 3200,
        fEnd: 1200,
        q: 2.2,
        lfoHz: 6.0,
        lfoDepth: 220,
        gainPeak: 0.075,
        attackFrac: 0.12,
        peakFrac: 0.4,
      });
    } else if (family === 'status_buff') {
      // Ascending heroic war-cry / swords-dance power surge
      const arp = [392.0, 493.88, 587.33, 783.99, 987.77];
      for (let i = 0; i < arp.length; i++) {
        this.tone(arp[i], 0.22, i * 0.075, 'sawtooth', 0.036 * powerGain, false, arp[i] * 1.06);
      }
      spawnFilteredNoise({
        filterType: 'bandpass',
        fStart: 420,
        fPeak: 1450,
        fEnd: 520,
        q: 1.8,
        lfoHz: 4.2,
        lfoDepth: 160,
        gainPeak: 0.11,
        attackFrac: 0.22,
        peakFrac: 0.58,
      });
    } else if (family === 'status_hex') {
      // Eerie hushed curse mist sweep
      this.tone(311.13, dur * 0.6, 0.04, 'sine', 0.055 * powerGain, false, 233.08);
      this.tone(440.0, dur * 0.55, 0.16, 'triangle', 0.04 * powerGain, false, 311.13);
      spawnFilteredNoise({
        filterType: 'bandpass',
        fStart: 480,
        fPeak: 920,
        fEnd: 260,
        q: 2.8,
        lfoHz: 2.4,
        lfoDepth: 130,
        gainPeak: 0.12,
        attackFrac: 0.25,
        peakFrac: 0.5,
      });
    } else if (family === 'coin_rain') {
      // Sparkling cascade of glittering golden coin clinks!
      const coins = [1318.51, 1567.98, 1975.53, 2093.0, 2637.02, 1760.0, 2349.32, 3135.96];
      const count = Math.min(10, Math.max(5, Math.round(dur * 4.5)));
      for (let i = 0; i < count; i++) {
        const delay = 0.04 + (i / count) * (dur * 0.72) + Math.random() * 0.06;
        const f = coins[(i * 3 + Math.floor(Math.random() * 2)) % coins.length];
        this.tone(f, 0.12, delay, 'triangle', 0.042 * powerGain, false, f * 1.18);
      }
    } else if (family === 'explosion') {
      // Cataclysmic nuclear detonation: sub-bass slam + roaring blast debris tail!
      this.tone(130, 0.45, 0.04, 'sawtooth', 0.13 * powerGain, false, 28);
      this.tone(84, 0.55, 0.08, 'triangle', 0.12 * powerGain, false, 24);
      spawnFilteredNoise({
        filterType: 'lowpass',
        fStart: 1200,
        fPeak: 380,
        fEnd: 65,
        q: 1.6,
        lfoHz: 2.2,
        lfoDepth: 75,
        gainPeak: 0.28,
        attackFrac: 0.06,
        peakFrac: 0.28,
      });
    } else if (family === 'melody') {
      // Resonant harmonic vocal/boomburst soundwave chorus
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o1.type = 'triangle';
      o2.type = 'sine';
      o1.frequency.setValueAtTime(329.63, now);
      o1.frequency.exponentialRampToValueAtTime(659.25, now + dur * 0.45);
      o1.frequency.exponentialRampToValueAtTime(440, end);
      o2.frequency.setValueAtTime(493.88, now);
      o2.frequency.exponentialRampToValueAtTime(987.77, now + dur * 0.48);
      o2.frequency.exponentialRampToValueAtTime(659.25, end);
      const g = ctx.createGain();
      const pk = Math.max(0.001, 0.082 * powerGain * volScale);
      g.gain.setValueAtTime(0.0004, now);
      g.gain.exponentialRampToValueAtTime(pk, now + dur * 0.2);
      g.gain.exponentialRampToValueAtTime(0.0001, end + 0.1);
      o1.connect(g);
      o2.connect(g);
      g.connect(ctx.destination);
      o1.start(now);
      o2.start(now);
      o1.stop(end + 0.14);
      o2.stop(end + 0.14);
      spawnFilteredNoise({
        filterType: 'bandpass',
        fStart: 420,
        fPeak: 1200,
        fEnd: 320,
        q: 2.0,
        lfoHz: 5.5,
        lfoDepth: 150,
        gainPeak: 0.12,
        attackFrac: 0.14,
        peakFrac: 0.48,
      });
    } else if (family === 'steam') {
      // Pressurized boiling hydro jet + high-frequency hissing white steam cloud!
      spawnFilteredNoise({
        filterType: 'highpass',
        fStart: 1200,
        fPeak: 2900,
        fEnd: 950,
        q: 1.4,
        lfoHz: 3.2,
        lfoDepth: 280,
        gainPeak: 0.18,
        attackFrac: 0.16,
        peakFrac: 0.48,
      });
      spawnFilteredNoise({
        filterType: 'bandpass',
        fStart: 280,
        fPeak: 720,
        fEnd: 190,
        q: 1.3,
        lfoHz: 2.1,
        lfoDepth: 90,
        gainPeak: 0.14,
        attackFrac: 0.18,
        peakFrac: 0.5,
      });
    } else if (family === 'spear_volley') {
      // Rapid rhythmic high-velocity piercing spears/icicles/arrows/needles ("zip-zip-zip-zip-zip!")
      const shots = Math.max(4, Math.min(8, waves + 2));
      const span = Math.min(dur * 0.68, 0.92);
      for (let i = 0; i < shots; i++) {
        const d = (i / shots) * span + Math.random() * 0.025;
        const fHi = (1280 + i * 75 + Math.random() * 140) * pitch;
        const fLo = (360 + i * 24) * pitch;
        this.tone(fHi, 0.085, d, mType === 'electric' ? 'sawtooth' : 'triangle', 0.052 * powerGain, false, fLo);
        // Crisp crystalline / metallic impact ping shortly after each spear lands
        const pingF = (mType === 'ice' ? 1960 : mType === 'steel' ? 1680 : 1120) * pitch * (0.94 + Math.random() * 0.14);
        this.tone(pingF, 0.09, d + 0.09, 'sine', 0.032 * powerGain, false, pingF * 1.15);
      }
      spawnSparseAccents(shots, 1200 * pitch, 3100 * pitch, 2.8, 0.045, 0.028, 0.055);
    } else if (family === 'blade_slash') {
      // Razor-sharp metallic / wind / energy crescent blade slashes ("SHING-SHING!")
      const cuts = Math.max(2, Math.min(4, waves));
      for (let i = 0; i < cuts; i++) {
        const d = i * 0.15 + Math.random() * 0.02;
        const fStart = (1650 + i * 180) * pitch;
        this.tone(fStart, 0.13, d, 'sawtooth', 0.048 * powerGain, false, 320 * pitch);
        this.tone(fStart * 1.45, 0.16, d + 0.015, 'triangle', 0.035 * powerGain, false, fStart * 0.72);
      }
      spawnFilteredNoise({
        filterType: 'highpass',
        fStart: 1500,
        fPeak: 3400,
        fEnd: 900,
        q: 2.2,
        lfoHz: 7.5,
        lfoDepth: 340,
        gainPeak: 0.13,
        attackFrac: 0.06,
        peakFrac: 0.25,
      });
    } else if (family === 'heavy_slam') {
      // Rising leap whoosh -> colossal sub-bass overhead slam THUD + ground fracture crack!
      spawnFilteredNoise({
        filterType: 'bandpass',
        fStart: 420,
        fPeak: 180,
        fEnd: 65,
        q: 1.5,
        lfoHz: 2.2,
        lfoDepth: 50,
        gainPeak: 0.2,
        attackFrac: 0.25,
        peakFrac: 0.45,
      });
      const hitAt = Math.min(0.42, dur * 0.34);
      this.tone(360 * pitch, hitAt * 0.85, 0.0, 'sine', 0.035 * powerGain, false, 120 * pitch);
      this.tone(138 * pitch, 0.34, hitAt, 'triangle', 0.14 * powerGain, false, 32);
      this.tone(72, 0.42, hitAt + 0.015, 'sine', 0.13 * powerGain, false, 24);
      spawnSparseAccents(3, 520, 1650, 2.2, 0.072, 0.04, 0.09);
    } else if (family === 'comet_dash') {
      // Accelerating Doppler jet whoosh -> blazing high-momentum crash burst!
      spawnFilteredNoise({
        filterType: 'bandpass',
        fStart: 240,
        fPeak: 1480,
        fEnd: 220,
        q: 2.1,
        lfoHz: 6.2,
        lfoDepth: 190,
        gainPeak: 0.19,
        attackFrac: 0.12,
        peakFrac: 0.42,
      });
      this.tone(240 * pitch, 0.28, 0.02, 'sawtooth', 0.045 * powerGain, false, 780 * pitch);
      const crashAt = Math.min(0.46, dur * 0.4);
      this.tone(165 * pitch, 0.28, crashAt, 'triangle', 0.115 * powerGain, false, 40);
      if (mType === 'electric') {
        this.tone(1820 * pitch, 0.09, crashAt, 'sawtooth', 0.055 * powerGain, false, 310);
      }
    } else if (family === 'speed_zip') {
      // Snappy supersonic flash-step zip + crisp impact snap!
      this.tone(620 * pitch, 0.11, 0.0, 'triangle', 0.068 * powerGain, false, 1880 * pitch);
      this.tone(1420 * pitch, 0.09, 0.1, 'sawtooth', 0.052 * powerGain, false, 260 * pitch);
      spawnFilteredNoise({
        filterType: 'highpass',
        fStart: 1800,
        fPeak: 3800,
        fEnd: 1100,
        q: 1.8,
        lfoHz: 9.0,
        lfoDepth: 260,
        gainPeak: 0.12,
        attackFrac: 0.05,
        peakFrac: 0.2,
      });
    } else if (family === 'drill_pierce') {
      // Revving helical FM spiral drill whine plunging into an armor-piercing crunch!
      const osc = ctx.createOscillator();
      const mod = ctx.createOscillator();
      const modG = ctx.createGain();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      mod.type = 'sine';
      osc.frequency.setValueAtTime(190 * pitch, now);
      osc.frequency.exponentialRampToValueAtTime(520 * pitch, now + dur * 0.48);
      osc.frequency.exponentialRampToValueAtTime(135 * pitch, end);
      mod.frequency.setValueAtTime(24, now);
      mod.frequency.exponentialRampToValueAtTime(58, now + dur * 0.5);
      modG.gain.setValueAtTime(75 * pitch, now);
      const pk = Math.max(0.001, 0.082 * powerGain * volScale);
      g.gain.setValueAtTime(0.0004, now);
      g.gain.exponentialRampToValueAtTime(pk, now + dur * 0.16);
      g.gain.setValueAtTime(pk * 0.85, now + dur * 0.7);
      g.gain.exponentialRampToValueAtTime(0.0001, end + 0.05);
      mod.connect(modG);
      modG.connect(osc.frequency);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      mod.start(now);
      osc.stop(end + 0.08);
      mod.stop(end + 0.08);
      this.tone(130 * pitch, 0.2, dur * 0.45, 'triangle', 0.095 * powerGain, false, 42);
    } else if (family === 'fist_barrage') {
      // Rapid rhythmic combo punches ("BAM-BAM-BAM-KABAM!") ascending into a finisher!
      const hits = Math.max(3, Math.min(6, waves + 1));
      const span = Math.min(dur * 0.65, 0.78);
      for (let i = 0; i < hits; i++) {
        const d = (i / hits) * span;
        const isLast = i === hits - 1;
        const fBase = (isLast ? 165 : 132 + i * 16) * pitch;
        this.tone(fBase, isLast ? 0.24 : 0.11, d, 'triangle', (isLast ? 0.13 : 0.085) * powerGain, false, isLast ? 34 : 52);
        this.tone(fBase * 3.2, 0.045, d, 'square', 0.026 * powerGain, false, fBase * 1.4);
      }
      spawnSparseAccents(hits, 600, 1850, 1.8, 0.055, 0.03, 0.065);
    } else if (family === 'spin_wheel') {
      // Rhythmic whirring rotary buzz / spinning wheel Doppler!
      spawnFilteredNoise({
        filterType: 'bandpass',
        fStart: 360,
        fPeak: 980,
        fEnd: 280,
        q: 3.2,
        lfoHz: 11.5,
        lfoDepth: 290,
        gainPeak: 0.17,
        attackFrac: 0.12,
        peakFrac: 0.45,
      });
      const turns = 5;
      for (let i = 0; i < turns; i++) {
        const d = (i / turns) * Math.min(0.85, dur * 0.72);
        this.tone((280 + i * 32) * pitch, 0.12, d, 'triangle', 0.048 * powerGain, false, (420 + i * 38) * pitch);
      }
    } else if (family === 'whip_crack') {
      // Flexible air-swoop culminating in a razor-sharp supersonic whip CRACK!
      spawnFilteredNoise({
        filterType: 'bandpass',
        fStart: 320,
        fPeak: 2400,
        fEnd: 650,
        q: 2.0,
        lfoHz: 5.0,
        lfoDepth: 140,
        gainPeak: 0.14,
        attackFrac: 0.14,
        peakFrac: 0.35,
      });
      const crackAt = Math.min(0.32, dur * 0.32);
      this.tone(2200 * pitch, 0.065, crackAt, 'sawtooth', 0.09 * powerGain, false, 180 * pitch);
      spawnSparseAccents(2, 1800, 4200, 1.6, 0.095, 0.025, 0.055);
    } else if (family === 'orb_bomb') {
      // Lobbed whistling parabolic energy/boulder arc -> deep resonant detonation boom!
      const detAt = Math.min(0.46, dur * 0.38);
      this.tone(680 * pitch, detAt * 0.9, 0.0, 'sine', 0.042 * powerGain, false, 310 * pitch);
      this.tone(145 * pitch, 0.36, detAt, 'triangle', 0.13 * powerGain, false, 34);
      spawnFilteredNoise({
        filterType: 'lowpass',
        fStart: 220,
        fPeak: 780,
        fEnd: 95,
        q: 1.8,
        lfoHz: 3.1,
        lfoDepth: 80,
        gainPeak: 0.2,
        attackFrac: 0.32,
        peakFrac: 0.45,
      });
    } else if (family === 'pillar_erupt') {
      // Staggered sequential elemental pillars erupting around the arena ("BOOM-BOOM-BOOM-BOOM!")
      const cols = Math.max(4, Math.min(6, waves));
      const span = Math.min(dur * 0.64, 0.96);
      for (let i = 0; i < cols; i++) {
        const d = (i / cols) * span;
        const fCol = (120 + i * 28) * pitch;
        this.tone(fCol, 0.24, d, 'triangle', 0.095 * powerGain, false, 42);
        this.tone(fCol * 2.5, 0.16, d + 0.02, 'sawtooth', 0.032 * powerGain, false, fCol * 4.2);
      }
      spawnFilteredNoise({
        filterType: 'lowpass',
        fStart: 260,
        fPeak: 820,
        fEnd: 130,
        q: 1.7,
        lfoHz: 5.2,
        lfoDepth: 140,
        gainPeak: 0.19,
        attackFrac: 0.14,
        peakFrac: 0.56,
      });
    } else if (family === 'prism_pulse') {
      // Radiant crystalline harmonic chord swell + phase-modulated pulse rings!
      const chord = [523.25, 659.25, 783.99, 1046.5];
      for (let i = 0; i < chord.length; i++) {
        const f = chord[i] * pitch * 0.85;
        this.tone(f, Math.min(0.62, dur * 0.52), i * 0.055, i % 2 === 0 ? 'triangle' : 'sine', 0.042 * powerGain, false, f * 1.18);
      }
      spawnFilteredNoise({
        filterType: 'bandpass',
        fStart: 950,
        fPeak: 2450,
        fEnd: 780,
        q: 2.6,
        lfoHz: 4.6,
        lfoDepth: 320,
        gainPeak: 0.11,
        attackFrac: 0.18,
        peakFrac: 0.45,
      });
    } else if (family === 'bubble_pop') {
      // Playful cascade of bouncy pitch-bent liquid bubble bloop-pops!
      const pops = 8;
      const span = Math.min(dur * 0.72, 0.95);
      for (let i = 0; i < pops; i++) {
        const d = (i / pops) * span + Math.random() * 0.04;
        const f0 = (340 + Math.random() * 380) * pitch;
        this.tone(f0, 0.085, d, 'sine', 0.062 * powerGain, false, f0 * 2.15);
      }
      spawnFilteredNoise({
        filterType: 'bandpass',
        fStart: 420,
        fPeak: 1120,
        fEnd: 320,
        q: 1.4,
        lfoHz: 4.8,
        lfoDepth: 150,
        gainPeak: 0.11,
        attackFrac: 0.16,
        peakFrac: 0.5,
      });
    } else if (family === 'heat_sweep') {
      // Wide sweeping atmospheric wave curtain + fluttering elemental sparks/petals!
      spawnFilteredNoise({
        filterType: 'bandpass',
        fStart: 280,
        fPeak: 1380,
        fEnd: 240,
        q: 1.5,
        lfoHz: 2.9,
        lfoDepth: 240,
        gainPeak: 0.19,
        attackFrac: 0.18,
        peakFrac: 0.48,
      });
      spawnSparseAccents(5, 900 * pitch, 2400 * pitch, 2.4, 0.048, 0.045, 0.11);
    } else {
      // Fighting kinetic wind-whoosh flurry + heavy finisher shockwave thud
      spawnFilteredNoise({
        filterType: 'bandpass',
        fStart: 320,
        fPeak: 920,
        fEnd: 200,
        q: 1.5,
        lfoHz: 6.4,
        lfoDepth: 160,
        gainPeak: 0.16,
        attackFrac: 0.1,
        peakFrac: 0.55,
      });
      this.tone(145 * pitch, 0.22, dur * 0.58, 'triangle', 0.095 * powerGain, false, 44);
    }
  }

  /** Play authentic multi-layered elemental skill SFX (shared across main 3D game & Combat Lab!) */
  playSkillSfx(params: {
    skillType?: string;
    skillId?: string;
    behavior?: string;
    audioVariant?: string;
    subStyle?: string;
    burstWaves?: number;
    heavy?: boolean;
    durationSec?: number;
    strength?: number;
  }) {
    this.unlock();
    if (this.muted || this.sfxVolume <= 0 || !this.combatSfxEnabled) return;
    const id = (params.skillId ?? '').toLowerCase();
    const type = (params.skillType ?? '').toLowerCase();
    const behavior = (params.behavior ?? '').toLowerCase();
    const audioVariant = (params.audioVariant ?? '').toLowerCase();
    const subStyle = (params.subStyle ?? '').toLowerCase();
    const str = params.strength ?? 1.0;
    const sfxMeta = { skillId: id, skillType: type, burstWaves: params.burstWaves };

    // Tectonic rifting moves hand off directly to `playSustainedTerrainShift` for one unbroken continuous roar —
    // play only a subtle crisp trigger thud here so there is ZERO double-triggered or repetitive audio!
    if (id === 'earthquake' || id === 'fissure') {
      this.tone(112, 0.14, 0, 'triangle', 0.065, false, 48);
      return;
    }

    // 1. Route dedicated cross-type move audio variants FIRST (chomp, siphon, coin rain, explosion, melody, steam, status rituals!)
    const variantDur = params.durationSec ?? 1.55;
    if (
      audioVariant === 'chomp' ||
      audioVariant === 'siphon' ||
      audioVariant === 'status_weather' ||
      audioVariant === 'status_heal' ||
      audioVariant === 'status_barrier' ||
      audioVariant === 'status_buff' ||
      audioVariant === 'status_hex' ||
      audioVariant === 'coin_rain' ||
      audioVariant === 'explosion' ||
      audioVariant === 'melody' ||
      audioVariant === 'steam'
    ) {
      this.playSustainedElementalStream(audioVariant, variantDur, str, sfxMeta);
      return;
    }

    // 2. Route move-action `subStyle` to its distinct physical/acoustic instrument family (layered with elemental pitch/timbre!)
    //    So e.g. Ice Spear vs Ice Hammer vs Ice Spinner vs Ice Punch vs Freeze-Dry vs Blizzard ALL sound unmistakably different!
    if (subStyle && subStyle !== 'default') {
      if (subStyle === 'star_volley' || subStyle === 'seed_barrage' || subStyle === 'astral_barrage') {
        this.playSustainedElementalStream('spear_volley', variantDur, str, sfxMeta);
        return;
      }
      if (subStyle === 'blade_cleave' || subStyle === 'x_scissor_cleave' || subStyle === 'toxic_stabs' || subStyle === 'leaf_boomerang') {
        this.playSustainedElementalStream('blade_slash', variantDur, str, sfxMeta);
        return;
      }
      if (subStyle === 'anvil_slam' || subStyle === 'seismic_stomp' || subStyle === 'timber_smash') {
        this.playSustainedElementalStream('heavy_slam', variantDur, str, sfxMeta);
        return;
      }
      if (subStyle === 'sky_lightning_strike' || subStyle === 'electric_arc_nova') {
        this.playSustainedElementalStream('electric', variantDur, str * 1.15, sfxMeta);
        return;
      }
      if (subStyle === 'electric_web_field') {
        this.playSustainedElementalStream('electric', Math.min(2.6, variantDur), str * 0.85, sfxMeta);
        return;
      }
      if (subStyle === 'electric_ball_arc') {
        this.playSustainedElementalStream('orb_bomb', variantDur, str, sfxMeta);
        return;
      }
      if (subStyle === 'comet_dash' || subStyle === 'v_emblem_dive' || subStyle === 'sacred_flame') {
        this.playSustainedElementalStream('comet_dash', variantDur, str, sfxMeta);
        return;
      }
      if (subStyle === 'speed_dash' || subStyle === 'shadow_ambush') {
        this.playSustainedElementalStream('speed_zip', variantDur, str, sfxMeta);
        return;
      }
      if (subStyle === 'drill_horn') {
        this.playSustainedElementalStream('drill_pierce', variantDur, str, sfxMeta);
        return;
      }
      if (subStyle === 'elemental_fist_barrage' || subStyle === 'rapid_flurry') {
        this.playSustainedElementalStream('fist_barrage', variantDur, str, sfxMeta);
        return;
      }
      if (subStyle === 'flame_wheel_roll' || subStyle === 'play_rough_tumble') {
        this.playSustainedElementalStream('spin_wheel', variantDur, str, sfxMeta);
        return;
      }
      if (subStyle === 'whip_lash') {
        this.playSustainedElementalStream('whip_crack', variantDur, str, sfxMeta);
        return;
      }
      if (subStyle === 'blazing_orb_bomb' || subStyle === 'gunk_boulder' || subStyle === 'landmine_trap_detonate' || subStyle === 'fire_blast_kanji') {
        this.playSustainedElementalStream('orb_bomb', variantDur, str, sfxMeta);
        return;
      }
      if (subStyle === 'flame_pillar_ring' || subStyle === 'volcanic_eruption') {
        this.playSustainedElementalStream('pillar_erupt', variantDur, str, sfxMeta);
        return;
      }
      if (subStyle === 'prism_starburst' || subStyle === 'abyssal_pulse' || subStyle === 'fiery_orbit_dance' || subStyle === 'thermal_supernova') {
        this.playSustainedElementalStream('prism_pulse', variantDur, str, sfxMeta);
        return;
      }
      if (subStyle === 'bubble_stream') {
        this.playSustainedElementalStream('bubble_pop', variantDur, str, sfxMeta);
        return;
      }
      if (subStyle === 'artillery_cannon' || subStyle === 'tri_element_beam') {
        this.playSustainedElementalStream('beam', variantDur, str, sfxMeta);
        return;
      }
      if (subStyle === 'elemental_heat_sweep' || subStyle === 'petal_storm' || subStyle === 'pollen_burst' || subStyle === 'acid_mist') {
        this.playSustainedElementalStream('heat_sweep', variantDur, str, sfxMeta);
        return;
      }
    }

    // 3. Route canonical marquee sustained / heavy elemental archetypes with move-specific pitch/timbre coloration!
    const isHeavyOrSustained =
      Boolean(params.heavy) ||
      (params.durationSec ?? 0) >= 1.1 ||
      id === 'flamethrower' ||
      id === 'fire_spin' ||
      id === 'magma_storm' ||
      id === 'hydro_pump' ||
      id === 'surf' ||
      id === 'whirlpool' ||
      id === 'ice_beam' ||
      id === 'blizzard' ||
      id === 'thunderbolt' ||
      id === 'thunder' ||
      id === 'hurricane' ||
      id === 'twister' ||
      id === 'sand_tomb' ||
      id === 'flash_cannon' ||
      id === 'solar_beam' ||
      id === 'hyper_beam' ||
      id === 'draco_meteor' ||
      id === 'rock_slide' ||
      id === 'stone_edge' ||
      id === 'psychic_nova' ||
      id === 'close_combat' ||
      type === 'grass' ||
      type === 'poison' ||
      type === 'ghost' ||
      type === 'dark' ||
      type === 'fairy' ||
      type === 'bug' ||
      type === 'steel' ||
      type === 'normal';

    if (isHeavyOrSustained) {
      const dur = params.durationSec ?? (
        id === 'twister' || id === 'fire_spin' || id === 'whirlpool' || id === 'sand_tomb' || id === 'magma_storm'
          ? 4.6
          : id === 'blizzard'
            ? 3.4
            : id === 'hurricane' || id === 'draco_meteor'
              ? 2.6
              : 1.75
      );
      if (id === 'draco_meteor' || behavior === 'meteor_drop') {
        this.playSustainedElementalStream('meteor', dur, str, sfxMeta);
        return;
      }
      if (id === 'flash_cannon' || id === 'solar_beam' || id === 'hyper_beam' || id === 'steel_beam' || behavior === 'beam_pierce') {
        this.playSustainedElementalStream('beam', dur, str, sfxMeta);
        return;
      }
      if (id === 'twister' || id === 'hurricane' || id === 'sand_tomb' || type === 'flying') {
        this.playSustainedElementalStream('wind', dur, str, sfxMeta);
        return;
      }
      if (type === 'fire' || id === 'fire_spin' || id === 'magma_storm' || id === 'flamethrower') {
        this.playSustainedElementalStream('fire', dur, str, sfxMeta);
        return;
      }
      if (type === 'water' || id === 'hydro_pump' || id === 'surf' || id === 'whirlpool') {
        this.playSustainedElementalStream('water', dur, str, sfxMeta);
        return;
      }
      if (type === 'ice' || id === 'ice_beam' || id === 'blizzard') {
        this.playSustainedElementalStream('ice', dur, str, sfxMeta);
        return;
      }
      if (type === 'electric' || id === 'thunderbolt' || id === 'thunder') {
        this.playSustainedElementalStream('electric', Math.max(1.45, dur), str, sfxMeta);
        return;
      }
      if (type === 'rock' || id === 'rock_slide' || id === 'stone_edge') {
        this.playSustainedElementalStream('rock', dur, str, sfxMeta);
        return;
      }
      if (type === 'psychic' || id === 'psychic_nova') {
        this.playSustainedElementalStream('psychic', dur, str, sfxMeta);
        return;
      }
      if (type === 'fighting' || id === 'close_combat') {
        this.playSustainedElementalStream('fighting', dur, str, sfxMeta);
        return;
      }
      if (type === 'grass') {
        this.playSustainedElementalStream('grass', dur, str, sfxMeta);
        return;
      }
      if (type === 'poison') {
        this.playSustainedElementalStream('poison', dur, str, sfxMeta);
        return;
      }
      if (type === 'ghost') {
        this.playSustainedElementalStream('ghost', dur, str, sfxMeta);
        return;
      }
      if (type === 'dark') {
        this.playSustainedElementalStream('dark', dur, str, sfxMeta);
        return;
      }
      if (type === 'fairy') {
        this.playSustainedElementalStream('fairy', dur, str, sfxMeta);
        return;
      }
      if (type === 'bug') {
        this.playSustainedElementalStream('bug', dur, str, sfxMeta);
        return;
      }
      if (type === 'steel') {
        this.playSustainedElementalStream('steel', dur, str, sfxMeta);
        return;
      }
      if (type === 'normal') {
        this.playSustainedElementalStream('normal', dur, str, sfxMeta);
        return;
      }
    }

    const primary = resolveSkillSfxKind(params);
    this.play(primary);
  }

  /**
   * Tactile physical shatter SFX for destructible 3D ice spires, stone spikes, and shattered boulders!
   * - `'ice'`: crisp high-frequency crystal crack + staggered sparkling icicle shard tinkles
   * - `'stone'`: heavy rock fracture crunch + irregular tumbling granite rubble knocks
   */
  playShatterSfx(kind: 'ice' | 'stone', intensity = 1.0) {
    this.unlock();
    if (this.isSilenceActive() || !this.combatSfxEnabled) return;
    const volScale = (this.sfxVolume / 100) * (this.masterVolume / 100);
    if (volScale <= 0) return;
    const ctx = this.getCtx(true);
    if (!ctx) return;

    const dedupeKey = `shatter:${kind}`;
    const prevAt = this.lastStreamByFamily.get(dedupeKey) ?? -99;
    if (ctx.currentTime - prevAt < 0.065) return;
    this.lastStreamByFamily.set(dedupeKey, ctx.currentTime);

    const now = ctx.currentTime + 0.004;
    const powerGain = Math.max(0.55, Math.min(1.45, intensity));

    if (kind === 'ice') {
      // 1. Sharp glassy crystal fracture burst (bandpass noise 3.2kHz -> 6.2kHz)
      const src = ctx.createBufferSource();
      src.buffer = this.getNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(3400 + Math.random() * 800, now);
      bp.frequency.exponentialRampToValueAtTime(6400, now + 0.11);
      bp.Q.setValueAtTime(2.8, now);
      const ng = ctx.createGain();
      const nPeak = Math.max(0.001, 0.18 * powerGain * volScale);
      ng.gain.setValueAtTime(nPeak, now);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.17);

      // 2. 6 staggered sparkling crystalline shard tinkles cascading onto snow!
      const shardNotes = [2093, 2489, 2793, 3136, 3520, 4186];
      for (let i = 0; i < 6; i++) {
        const t0 = now + i * 0.022 + Math.random() * 0.018;
        const f0 = shardNotes[i % shardNotes.length] * (0.93 + Math.random() * 0.16);
        const dur = 0.075 + Math.random() * 0.08;
        const osc = ctx.createOscillator();
        const og = ctx.createGain();
        osc.type = i % 2 === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(f0, t0);
        osc.frequency.exponentialRampToValueAtTime(f0 * 0.86, t0 + dur);
        const pk = Math.max(0.001, (0.068 - i * 0.006) * powerGain * volScale);
        og.gain.setValueAtTime(0.0004, t0);
        og.gain.exponentialRampToValueAtTime(pk, t0 + 0.008);
        og.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(og);
        og.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + dur + 0.02);
      }
    } else {
      // 1. Deep heavy granite split thump + mid-band gravel fracture crack
      const thump = ctx.createOscillator();
      const tg = ctx.createGain();
      thump.type = 'triangle';
      thump.frequency.setValueAtTime(148 + Math.random() * 24, now);
      thump.frequency.exponentialRampToValueAtTime(38, now + 0.19);
      const tPeak = Math.max(0.001, 0.17 * powerGain * volScale);
      tg.gain.setValueAtTime(tPeak, now);
      tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.21);
      thump.connect(tg);
      tg.connect(ctx.destination);
      thump.start(now);
      thump.stop(now + 0.23);

      const src = ctx.createBufferSource();
      src.buffer = this.getNoiseBuffer(ctx);
      const lp = ctx.createBiquadFilter();
      lp.type = 'bandpass';
      lp.frequency.setValueAtTime(980 + Math.random() * 260, now);
      lp.frequency.exponentialRampToValueAtTime(280, now + 0.24);
      lp.Q.setValueAtTime(1.3, now);
      const ng = ctx.createGain();
      const nPeak = Math.max(0.001, 0.22 * powerGain * volScale);
      ng.gain.setValueAtTime(nPeak, now);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
      src.connect(lp);
      lp.connect(ng);
      ng.connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.28);

      // 2. 5 irregular tumbling rubble/stone clacks
      for (let i = 0; i < 5; i++) {
        const t0 = now + 0.02 + i * 0.032 + Math.random() * 0.024;
        const f0 = 230 + Math.random() * 340;
        const dur = 0.048 + Math.random() * 0.045;
        const osc = ctx.createOscillator();
        const og = ctx.createGain();
        osc.type = 'square';
        const lpf = ctx.createBiquadFilter();
        lpf.type = 'lowpass';
        lpf.frequency.setValueAtTime(900, t0);
        osc.frequency.setValueAtTime(f0, t0);
        osc.frequency.exponentialRampToValueAtTime(f0 * 0.52, t0 + dur);
        const pk = Math.max(0.001, (0.052 - i * 0.006) * powerGain * volScale);
        og.gain.setValueAtTime(pk, t0);
        og.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(lpf);
        lpf.connect(og);
        og.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + dur + 0.02);
      }
    }
  }

  play(kind: SfxKind) {
    if (this.muted || this.sfxVolume <= 0) return;
    if (
      !this.combatSfxEnabled &&
      (kind === 'thunder' ||
        kind === 'fireball' ||
        kind === 'water' ||
        kind === 'hit' ||
        kind === 'impact' ||
        kind === 'ko' ||
        kind === 'jump' ||
        kind === 'beam' ||
        kind === 'ice' ||
        kind === 'slash' ||
        kind === 'psychic' ||
        kind === 'fairy' ||
        kind === 'quake' ||
        kind === 'wind' ||
        kind === 'meteor' ||
        kind === 'crit')
    ) {
      return;
    }
    switch (kind) {
      case 'cursor':
        this.tone(740, 0.038, 0, 'square', 0.048);
        break;
      case 'confirm':
        this.tone(587.33, 0.05, 0, 'square', 0.058);
        this.tone(880, 0.085, 0.045, 'square', 0.06);
        break;
      case 'cancel':
        this.tone(440, 0.05, 0, 'square', 0.052);
        this.tone(293.66, 0.085, 0.045, 'square', 0.05);
        break;
      case 'eat':
        this.tone(360, 0.055, 0, 'square', 0.055, false, 480);
        this.tone(480, 0.055, 0.085, 'square', 0.055, false, 620);
        this.tone(660, 0.1, 0.17, 'triangle', 0.075);
        break;
      case 'happy':
        this.tone(587.33, 0.07, 0, 'square', 0.055);
        this.tone(739.99, 0.07, 0.06, 'square', 0.055);
        this.tone(880, 0.14, 0.12, 'square', 0.065);
        break;
      case 'bath':
        this.tone(520, 0.05, 0, 'triangle', 0.07, false, 700);
        this.tone(680, 0.05, 0.06, 'triangle', 0.07, false, 880);
        this.tone(860, 0.06, 0.12, 'triangle', 0.07, false, 1120);
        break;
      case 'coin':
        this.tone(987.77, 0.055, 0, 'square', 0.06);
        this.tone(1318.51, 0.16, 0.055, 'square', 0.065);
        break;
      case 'levelup':
        this.tone(523.25, 0.075, 0, 'square', 0.065);
        this.tone(659.25, 0.075, 0.075, 'square', 0.065);
        this.tone(783.99, 0.075, 0.15, 'square', 0.065);
        this.tone(1046.5, 0.28, 0.225, 'square', 0.075);
        this.tone(523.25, 0.28, 0.225, 'triangle', 0.065);
        break;
      case 'heal_jingle':
        this.tone(987.77, 0.11, 0.0, 'triangle', 0.085);
        this.tone(987.77, 0.11, 0.14, 'triangle', 0.085);
        this.tone(987.77, 0.11, 0.28, 'triangle', 0.085);
        this.tone(830.61, 0.12, 0.42, 'triangle', 0.085);
        this.tone(1318.51, 0.34, 0.56, 'triangle', 0.095);
        this.tone(659.25, 0.34, 0.56, 'square', 0.04);
        break;
      case 'thunder':
        this.noise(0.11, 0, 0.075, 1400);
        this.tone(1280, 0.09, 0, 'sawtooth', 0.06, false, 240);
        this.tone(920, 0.08, 0.04, 'square', 0.05, false, 180);
        break;
      case 'fireball':
        this.noise(0.09, 0, 0.055, 600);
        this.tone(420, 0.085, 0, 'sawtooth', 0.055, false, 150);
        break;
      case 'water':
        this.tone(320, 0.09, 0, 'triangle', 0.075, false, 780);
        this.tone(760, 0.1, 0.07, 'triangle', 0.065, false, 380);
        this.noise(0.08, 0.02, 0.035, 2200);
        break;
      case 'hit':
        this.noise(0.055, 0, 0.065, 500);
        this.tone(180, 0.06, 0, 'square', 0.06, false, 70);
        break;
      case 'impact': {
        const nowTs = performance.now();
        if (nowTs - this.lastImpactTs < 85) return;
        this.lastImpactTs = nowTs;
        this.tone(320, 0.045, 0, 'triangle', 0.05, false, 140);
        this.noise(0.03, 0, 0.025, 1100);
        break;
      }
      case 'ko':
        this.tone(480, 0.07, 0, 'square', 0.055, false, 180);
        this.tone(240, 0.12, 0.06, 'sawtooth', 0.05, false, 85);
        break;
      case 'pokeball':
        this.tone(260, 0.12, 0, 'triangle', 0.065, false, 780);
        this.tone(640, 0.06, 0.13, 'square', 0.055);
        break;
      case 'jump':
        this.tone(280, 0.11, 0, 'square', 0.055, false, 640);
        break;
      case 'beam':
        // Deep plasma beam roar + shimmering high harmonic core
        this.noise(0.16, 0, 0.065, 950);
        this.tone(540, 0.18, 0, 'sawtooth', 0.058, false, 140);
        this.tone(1120, 0.16, 0.02, 'triangle', 0.05, false, 480);
        break;
      case 'ice':
        // Crystalline frost chime + sharp ice crackle
        this.tone(1320, 0.06, 0, 'triangle', 0.06, false, 1760);
        this.tone(1760, 0.08, 0.045, 'triangle', 0.055, false, 1046);
        this.noise(0.065, 0.02, 0.04, 3400);
        break;
      case 'slash':
        // Razor-fast metallic anime blade whip
        this.noise(0.07, 0, 0.06, 2800);
        this.tone(980, 0.065, 0, 'sawtooth', 0.048, false, 310);
        this.tone(1480, 0.045, 0.02, 'square', 0.036, false, 640);
        break;
      case 'psychic':
        // Classic eerie warbling PSI dual sweep
        this.tone(620, 0.08, 0, 'triangle', 0.062, false, 960);
        this.tone(960, 0.08, 0.065, 'triangle', 0.058, false, 520);
        this.tone(520, 0.09, 0.13, 'sine', 0.052, false, 840);
        break;
      case 'fairy':
        // Sparkling celesta / bell arpeggio chime
        this.tone(880, 0.06, 0, 'triangle', 0.055);
        this.tone(1108.73, 0.065, 0.045, 'triangle', 0.055);
        this.tone(1318.51, 0.11, 0.09, 'triangle', 0.06);
        break;
      case 'quake':
        // Heavy seismic bass rumble + crumbling gravel
        this.noise(0.24, 0, 0.095, 260);
        this.tone(135, 0.22, 0, 'sawtooth', 0.078, false, 52);
        this.tone(92, 0.18, 0.07, 'square', 0.058, false, 44);
        break;
      case 'wind':
        // Swirling howling vortex wind whoosh
        this.noise(0.32, 0, 0.078, 720);
        this.tone(320, 0.26, 0, 'sine', 0.052, false, 780);
        this.tone(680, 0.24, 0.09, 'triangle', 0.044, false, 290);
        break;
      case 'meteor':
        // Oblique whistling meteor descent -> heavy seismic detonation
        this.tone(1180, 0.22, 0, 'sawtooth', 0.062, false, 210);
        this.noise(0.18, 0.02, 0.055, 1100);
        this.noise(0.28, 0.2, 0.1, 240);
        this.tone(140, 0.26, 0.2, 'sawtooth', 0.085, false, 46);
        break;
      case 'crit': {
        const nowTs = performance.now();
        if (nowTs - this.lastImpactTs < 110) return;
        this.lastImpactTs = nowTs;
        this.tone(1046.5, 0.045, 0, 'square', 0.055);
        this.tone(1567.98, 0.09, 0.04, 'triangle', 0.065);
        break;
      }
      case 'hatch':
        this.tone(392, 0.08, 0, 'square', 0.06);
        this.tone(493.88, 0.08, 0.09, 'square', 0.06);
        this.tone(587.33, 0.08, 0.18, 'square', 0.06);
        this.tone(783.99, 0.1, 0.27, 'square', 0.065);
        this.tone(1046.5, 0.3, 0.38, 'triangle', 0.085);
        break;
      case 'sleep':
        this.tone(440, 0.13, 0, 'triangle', 0.055);
        this.tone(349.23, 0.18, 0.13, 'triangle', 0.05);
        break;
      case 'error':
        this.tone(200, 0.11, 0, 'sawtooth', 0.055);
        this.tone(145, 0.16, 0.1, 'sawtooth', 0.055);
        break;
    }
  }
  /** Cleanly tears down timers, listeners & AudioContext during Vite HMR so two BGM engines NEVER play simultaneously! */
  disposeForHmr() {
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
    }
    this.stopBgmLoop();
    this.stopActiveCry();
    this.weatherAmbience.stop();
    if (this.bgmVoiceBus) {
      try {
        this.bgmVoiceBus.disconnect();
      } catch {
        // ignore
      }
      this.bgmVoiceBus = null;
    }
    if (this.ctx) {
      const prevCtx = this.ctx;
      this.ctx = null;
      this.bgmBusInput = null;
      this.bgmBusGain = null;
      void prevCtx.close().catch(() => {});
    }
  }
}

const SOUND_GLOBAL_KEY = '__POKE_SOUND_ENGINE_INSTANCE_V2__';
const gSound = globalThis as unknown as Record<string, RetroSoundEngine | undefined>;
if (gSound[SOUND_GLOBAL_KEY]) {
  try {
    gSound[SOUND_GLOBAL_KEY]!.disposeForHmr();
  } catch {
    // ignore
  }
}
export const sound = new RetroSoundEngine();
gSound[SOUND_GLOBAL_KEY] = sound;

const viteHot = (import.meta as unknown as { hot?: { dispose: (cb: () => void) => void } }).hot;
if (viteHot) {
  viteHot.dispose(() => {
    sound.disposeForHmr();
  });
}
