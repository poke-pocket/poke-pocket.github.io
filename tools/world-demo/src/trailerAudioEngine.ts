/**
 * Cinema Trailer Audio Engine:
 * - Authentic Pokémon Cry MP3 playback via WebAudio `fetch` + `decodeAudioData` cached in-memory and routed through `masterGain` (speakers + `.webm` muxing!)
 * - Local MP3 / OGG / WAV BGM file import via WebAudio `decodeAudioData` (routed to BOTH speakers & `.webm` export!)
 * - BPM Beat-Sync quantization so every montage cut snaps crisply to musical bars (2 / 4 / 6 / 8 / 10 beats)
 * - Peaceful morning meadow pentatonic chime/pad, punchy cinema percussion/orchestral BGM, and iconic Pokéball capture foley cues
 */

export const TRAILER_CRY_DEX_IDS = ['1', '3', '6', '25', '133', '143', '334', '384'] as const;

export type TrailerCryDexId = (typeof TRAILER_CRY_DEX_IDS)[number];

/** Resolves the public static URL for an authentic Pokémon cry MP3 (`/cries/<dexId>.mp3`). */
export function getPokemonCryUrl(dexId: string): string {
  return `/cries/${dexId.trim()}.mp3`;
}

export type TrailerBgmMood =
  | 'none'
  | 'sunrise_diorama'
  | 'calm_meadow'
  | 'cyber_pulse'
  | 'epic_montage'
  | 'kaiju_omen'
  | 'boss_omen'
  | 'boss_climax'
  | 'epic_climax'
  | 'dawn_anthem';

export type TrailerFoleyKind =
  | 'whoosh'
  | 'pokeball'
  | 'pokeball_wobble'
  | 'pokeball_gotcha'
  | 'boss_roar'
  | 'chime'
  | 'riser'
  | 'thunder'
  | 'slash';

export interface PlayPokemonCryOptions {
  volume?: number;
  playbackRate?: number;
}

/**
 * Snaps a raw shot duration (seconds) to the nearest clean musical beat count for the given BPM.
 * Ensures every montage cut lands directly on a musical bar / half-bar beat.
 */
export function quantizeShotDurationToBeats(
  rawDurationSec: number,
  bpm: number,
  beatGrid = 2,
  minBeats = 4,
): number {
  const safeBpm = Number.isFinite(bpm) ? Math.max(60, Math.min(200, bpm)) : 128;
  const beatSec = 60 / safeBpm;
  const rawBeats = rawDurationSec / beatSec;
  const grid = Math.max(1, Math.round(beatGrid));
  const snappedBeats = Math.max(minBeats, Math.round(rawBeats / grid) * grid);
  return snappedBeats * beatSec;
}

export interface TrailerAudioEngine {
  setEnabled: (enabled: boolean) => void;
  isEnabled: () => boolean;
  setBpm: (bpm: number) => void;
  getBpm: () => number;
  setBeatSyncEnabled: (enabled: boolean) => void;
  isBeatSyncEnabled: () => boolean;
  setMood: (mood: TrailerBgmMood) => void;
  /** Decodes & attaches a user-selected local MP3/OGG/WAV file for beat-synced playback & .webm muxing. */
  loadCustomAudioFile: (file: File) => Promise<{ name: string; durationSec: number }>;
  clearCustomAudio: () => void;
  getCustomAudioInfo: () => { name: string; durationSec: number } | null;
  /** Starts the custom uploaded BGM track (if loaded) from offsetSec. */
  startCustomTrack: (offsetSec?: number) => void;
  stopCustomTrack: () => void;
  /** Preloads & caches authentic Pokémon cry MP3s into an in-memory AudioBuffer map (deduplicated; safe no-op in headless/muted environments). */
  preloadCries: (dexIds?: readonly string[]) => Promise<void>;
  /** Plays an authentic Pokémon cry through a dedicated GainNode -> masterGain (routed to speakers + .webm recordings). */
  playPokemonCry: (dexId: string, opts?: PlayPokemonCryOptions) => void;
  /** Advances the built-in cinematic percussion/orchestral soundtrack & beat pulse clock. Returns true on a downbeat. */
  step: (dt: number) => boolean;
  playFoley: (kind: TrailerFoleyKind) => void;
  playBassBoom: (strength?: number) => void;
  getMediaStreamDestination: () => MediaStreamAudioDestinationNode | null;
  dispose: () => void;
}

interface AudioGraph {
  ctx: AudioContext;
  masterGain: GainNode;
  dest: MediaStreamAudioDestinationNode | null;
}

export function createTrailerAudioEngine(): TrailerAudioEngine {
  let audioCtx: AudioContext | null = null;
  let masterGain: GainNode | null = null;
  let audioDest: MediaStreamAudioDestinationNode | null = null;
  let noiseBuf: AudioBuffer | null = null;
  let customBuffer: AudioBuffer | null = null;
  let customName = '';
  let customSource: AudioBufferSourceNode | null = null;
  let customGain: GainNode | null = null;

  const cryBufferCache = new Map<string, AudioBuffer>();
  const pendingCryLoads = new Map<string, Promise<AudioBuffer | null>>();
  const activeCrySources = new Set<AudioBufferSourceNode>();

  let enabled = true;
  let bpm = 128;
  let beatSyncEnabled = true;
  let mood: TrailerBgmMood = 'none';
  let stepAcc = 0;
  let stepIdx = 0;
  let lastWobbleTime = -1;
  let wobbleStreak = 0;

  const ensureAudio = (allowWhenDisabled = false): AudioGraph | null => {
    if ((!enabled && !allowWhenDisabled) || typeof window === 'undefined') return null;
    try {
      if (!audioCtx || !masterGain) {
        const Ctor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return null;
        audioCtx = new Ctor();
        masterGain = audioCtx.createGain();
        const initialGain = enabled ? 1 : 0;
        masterGain.gain.value = initialGain;
        if (typeof masterGain.gain.setValueAtTime === 'function') {
          masterGain.gain.setValueAtTime(initialGain, audioCtx.currentTime);
        }
        masterGain.connect(audioCtx.destination);
        if (typeof audioCtx.createMediaStreamDestination === 'function') {
          audioDest = audioCtx.createMediaStreamDestination();
          masterGain.connect(audioDest);
        }
      }
      if (enabled && audioCtx.state === 'suspended') {
        void audioCtx.resume();
      }
      if (!noiseBuf) {
        const len = Math.floor(audioCtx.sampleRate * 0.6);
        noiseBuf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
        const ch = noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
      }
      return { ctx: audioCtx, masterGain, dest: audioDest };
    } catch {
      return null;
    }
  };

  const connectOut = (node: AudioNode, master: GainNode) => {
    node.connect(master);
  };

  const stopCustomTrack = () => {
    if (customSource) {
      try {
        customSource.stop();
        customSource.disconnect();
      } catch {
        // already stopped
      }
      customSource = null;
    }
    if (customGain) {
      try {
        customGain.disconnect();
      } catch {
        // ignore
      }
      customGain = null;
    }
  };

  const stopActiveCries = () => {
    for (const src of activeCrySources) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // already stopped
      }
    }
    activeCrySources.clear();
  };

  const startCustomTrack = (offsetSec = 0) => {
    stopCustomTrack();
    if (!customBuffer || !enabled) return;
    const a = ensureAudio();
    if (!a) return;
    const { ctx, masterGain: master } = a;
    const src = ctx.createBufferSource();
    src.buffer = customBuffer;
    src.loop = true;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.76, ctx.currentTime + 0.14);
    src.connect(gain);
    connectOut(gain, master);
    const safeOffset = customBuffer.duration > 0.2 ? offsetSec % customBuffer.duration : 0;
    src.start(ctx.currentTime, safeOffset);
    customSource = src;
    customGain = gain;
  };

  const loadCryBuffer = (dexId: string): Promise<AudioBuffer | null> => {
    const key = dexId.trim();
    if (!key) return Promise.resolve(null);
    const cached = cryBufferCache.get(key);
    if (cached) return Promise.resolve(cached);
    const pending = pendingCryLoads.get(key);
    if (pending) return pending;

    if (!enabled || typeof window === 'undefined' || typeof fetch !== 'function') {
      return Promise.resolve(null);
    }
    const a = ensureAudio();
    if (!a) return Promise.resolve(null);
    const { ctx } = a;

    let settled = false;
    const loadTask = async (): Promise<AudioBuffer | null> => {
      try {
        const res = await fetch(getPokemonCryUrl(key));
        if (!res || !res.ok) return null;
        const arr = await res.arrayBuffer();
        if (audioCtx !== ctx) return null;
        const decoded = await ctx.decodeAudioData(arr);
        if (audioCtx !== ctx) return null;
        cryBufferCache.set(key, decoded);
        return decoded;
      } catch {
        return null;
      }
    };

    const task = loadTask().finally(() => {
      settled = true;
      if (pendingCryLoads.get(key) === task) {
        pendingCryLoads.delete(key);
      }
    });

    if (!settled) {
      pendingCryLoads.set(key, task);
    }
    return task;
  };

  const preloadCries = async (dexIds: readonly string[] = TRAILER_CRY_DEX_IDS): Promise<void> => {
    if (!enabled || typeof window === 'undefined' || typeof fetch !== 'function') return;
    const uniqueIds = Array.from(new Set(dexIds.map((id) => id.trim()).filter((id) => id.length > 0)));
    if (uniqueIds.length === 0) return;
    await Promise.all(uniqueIds.map((id) => loadCryBuffer(id)));
  };

  const playDecodedCry = (buffer: AudioBuffer, dexId: string, opts?: PlayPokemonCryOptions) => {
    if (!enabled) return;
    const a = ensureAudio();
    if (!a) return;
    const { ctx, masterGain: master } = a;

    const rawVol = opts?.volume ?? 0.52;
    const safeVol = Number.isFinite(rawVol) ? Math.max(0, Math.min(1.5, rawVol)) : 0.52;
    if (safeVol <= 0) return;

    const defaultRate = dexId === '384' ? 0.92 : 1.0;
    const rawRate = opts?.playbackRate ?? defaultRate;
    const safeRate = Number.isFinite(rawRate) ? Math.max(0.4, Math.min(2.5, rawRate)) : defaultRate;

    const t0 = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    if (src.playbackRate) {
      src.playbackRate.value = safeRate;
      if (typeof src.playbackRate.setValueAtTime === 'function') {
        src.playbackRate.setValueAtTime(safeRate, t0);
      }
    }

    const cryGain = ctx.createGain();
    cryGain.gain.value = safeVol;
    cryGain.gain.setValueAtTime(0.0001, t0);
    cryGain.gain.linearRampToValueAtTime(safeVol, t0 + 0.008);

    src.connect(cryGain);
    connectOut(cryGain, master);

    activeCrySources.add(src);
    src.onended = () => {
      activeCrySources.delete(src);
      try {
        src.disconnect();
        cryGain.disconnect();
      } catch {
        // ignore
      }
    };
    src.start(t0);
  };

  const playPokemonCry = (dexId: string, opts?: PlayPokemonCryOptions) => {
    if (!enabled) return;
    const key = dexId.trim();
    if (!key) return;
    const a = ensureAudio();
    if (!a) return;

    const cached = cryBufferCache.get(key);
    if (cached) {
      playDecodedCry(cached, key, opts);
      return;
    }

    const ctxAtCall = a.ctx;
    void loadCryBuffer(key).then((decoded) => {
      if (!decoded || !enabled || audioCtx !== ctxAtCall) return;
      playDecodedCry(decoded, key, opts);
    });
  };

  const playKick = (vol = 0.28, pitchStart = 148, pitchEnd = 36, dur = 0.26) => {
    const a = ensureAudio();
    if (!a) return;
    const { ctx, masterGain: master } = a;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitchStart, t0);
    osc.frequency.exponentialRampToValueAtTime(pitchEnd, t0 + dur * 0.72);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    connectOut(gain, master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  };

  const playSnareOrHat = (isSnare: boolean, vol = 0.11) => {
    const a = ensureAudio();
    if (!a || !noiseBuf) return;
    const { ctx, masterGain: master } = a;
    const t0 = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const filt = ctx.createBiquadFilter();
    filt.type = isSnare ? 'bandpass' : 'highpass';
    filt.frequency.setValueAtTime(isSnare ? 1450 : 6800, t0);
    filt.Q.setValueAtTime(isSnare ? 1.1 : 0.9, t0);
    const gain = ctx.createGain();
    const dur = isSnare ? 0.19 : 0.055;
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filt);
    filt.connect(gain);
    connectOut(gain, master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
    if (isSnare) {
      playKick(vol * 0.75, 220, 115, 0.11);
    }
  };

  const playPadChord = (freqs: readonly number[], dur: number, vol: number, cutoff = 1600) => {
    const a = ensureAudio();
    if (!a) return;
    const { ctx, masterGain: master } = a;
    const t0 = ctx.currentTime;
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(cutoff * 0.45, t0);
    filt.frequency.linearRampToValueAtTime(cutoff, t0 + Math.min(0.22, dur * 0.35));
    filt.frequency.exponentialRampToValueAtTime(Math.max(240, cutoff * 0.38), t0 + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.045);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    filt.connect(gain);
    connectOut(gain, master);

    for (const f of freqs) {
      for (const det of [-5, 5]) {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f, t0);
        osc.detune.setValueAtTime(det, t0);
        osc.connect(filt);
        osc.start(t0);
        osc.stop(t0 + dur + 0.03);
      }
    }
  };

  /** Silky warm triangle+sine pad for peaceful morning meadow scenes (zero harsh sawtooth edge). */
  const playWarmPadChord = (freqs: readonly number[], dur: number, vol: number, cutoff = 1150) => {
    const a = ensureAudio();
    if (!a) return;
    const { ctx, masterGain: master } = a;
    const t0 = ctx.currentTime;
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(cutoff * 0.55, t0);
    filt.frequency.linearRampToValueAtTime(cutoff, t0 + Math.min(0.32, dur * 0.4));
    filt.frequency.exponentialRampToValueAtTime(Math.max(260, cutoff * 0.45), t0 + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.14, dur * 0.22));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    filt.connect(gain);
    connectOut(gain, master);

    for (const f of freqs) {
      const warm = ctx.createOscillator();
      warm.type = 'triangle';
      warm.frequency.setValueAtTime(f, t0);
      warm.detune.setValueAtTime(-3, t0);
      warm.connect(filt);
      warm.start(t0);
      warm.stop(t0 + dur + 0.03);

      const air = ctx.createOscillator();
      air.type = 'sine';
      air.frequency.setValueAtTime(f, t0);
      air.detune.setValueAtTime(3, t0);
      air.connect(filt);
      air.start(t0);
      air.stop(t0 + dur + 0.03);
    }
  };

  const playPluck = (freq: number, dur: number, vol: number, wave: OscillatorType = 'triangle', cutoff = 2400) => {
    const a = ensureAudio();
    if (!a || freq <= 0) return;
    const { ctx, masterGain: master } = a;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, t0);
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(cutoff, t0);
    filt.frequency.exponentialRampToValueAtTime(Math.max(260, cutoff * 0.28), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(filt);
    filt.connect(gain);
    connectOut(gain, master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  };

  const step = (dt: number): boolean => {
    if (!enabled || mood === 'none') return false;
    // 16th-note pulse synchronized directly to the active BPM!
    const sixteenthSec = 60 / Math.max(60, Math.min(200, bpm)) / 4;
    stepAcc += dt;
    if (stepAcc < sixteenthSec) return false;
    stepAcc -= sixteenthSec;
    const i = stepIdx++;
    const isBeat = i % 4 === 0;

    // If user uploaded a custom MP3/OGG/WAV BGM track, let their real music play undisturbed!
    if (customBuffer && customSource) return isBeat;

    const barStep = i % 16;

    if (mood === 'sunrise_diorama' || mood === 'calm_meadow') {
      // Gentle, warm, airy pentatonic morning chime/pad — ZERO harsh kicks or percussion before Rayquaza arrives!
      if (barStep === 0) playWarmPadChord([261.63, 329.63, 392.0, 493.88], sixteenthSec * 16, 0.026, 1180);
      if (barStep === 8) playWarmPadChord([220.0, 261.63, 329.63, 392.0], sixteenthSec * 9, 0.022, 1120);
      const pentatonicChime = [523.25, 0, 0, 659.25, 0, 783.99, 0, 0, 880.0, 0, 783.99, 0, 659.25, 0, 587.33, 0];
      if (pentatonicChime[barStep] > 0) {
        playPluck(pentatonicChime[barStep], 0.48, 0.028, 'sine', 2400);
      }
      if (barStep === 6) playPluck(1046.5, 0.56, 0.015, 'triangle', 2600);
      if (barStep === 14) playPluck(783.99, 0.5, 0.014, 'triangle', 2400);
    } else if (mood === 'cyber_pulse') {
      // Punchy synthwave sidechain pulse for neon rain city!
      if (barStep % 4 === 0) playKick(0.24, 142, 38, 0.22);
      if (barStep === 4 || barStep === 12) playSnareOrHat(true, 0.11);
      if (barStep % 2 === 1) playSnareOrHat(false, 0.032);
      const bassSeq = [65.41, 65.41, 130.81, 65.41, 77.78, 77.78, 155.56, 77.78];
      playPluck(bassSeq[(i >> 1) % bassSeq.length], 0.14, 0.068, 'sawtooth', 620);
      if (barStep === 0) playPadChord([261.63, 311.13, 392.0], sixteenthSec * 14, 0.026, 1750);
    } else if (mood === 'epic_montage') {
      // Driving hybrid trailer taiko + heroic staccato strings!
      if (barStep === 0 || barStep === 6 || barStep === 8 || barStep === 14) playKick(0.26, 148, 36, 0.24);
      if (barStep === 4 || barStep === 12) playSnareOrHat(true, 0.13);
      if (barStep % 2 === 0) playSnareOrHat(false, 0.035);
      const ost = [146.83, 146.83, 220.0, 146.83, 174.61, 146.83, 196.0, 220.0];
      playPluck(ost[barStep % ost.length], 0.14, 0.055, 'sawtooth', 980);
      if (barStep === 0) playPadChord([293.66, 349.23, 440.0], sixteenthSec * 15, 0.034, 2100);
    } else if (mood === 'kaiju_omen' || mood === 'boss_omen') {
      // Deep ominous sub brass + heartbeat taiko!
      if (barStep === 0 || barStep === 3 || barStep === 8) playKick(0.32, 118, 30, 0.38);
      if (barStep === 0) playPadChord([73.42, 110.0, 155.56], sixteenthSec * 16, 0.048, 520);
      if (barStep === 12) playSnareOrHat(true, 0.12);
    } else if (mood === 'boss_climax' || mood === 'epic_climax') {
      // Max-energy anime climax double-time percussion + heroic lead!
      if (barStep === 0 || barStep === 3 || barStep === 6 || barStep === 8 || barStep === 11 || barStep === 14) {
        playKick(0.28, 156, 35, 0.22);
      }
      if (barStep === 4 || barStep === 12) playSnareOrHat(true, 0.15);
      playSnareOrHat(false, barStep % 2 === 0 ? 0.042 : 0.022);
      const lead = [587.33, 0, 698.46, 880.0, 783.99, 698.46, 659.25, 0, 587.33, 659.25, 698.46, 880.0, 1046.5, 0, 880.0, 783.99];
      if (lead[barStep] > 0) playPluck(lead[barStep], 0.18, 0.042, 'sawtooth', 2200);
      if (barStep === 0) playPadChord([146.83, 220.0, 293.66], sixteenthSec * 15, 0.038, 1950);
    } else if (mood === 'dawn_anthem') {
      if (barStep === 0) playPadChord([293.66, 369.99, 440.0, 587.33], sixteenthSec * 16, 0.036, 2400);
      const melody = [587.33, 0, 739.99, 0, 880.0, 0, 1174.66, 0, 1318.5, 0, 1174.66, 0, 880.0, 0, 739.99, 0];
      if (melody[barStep] > 0) playPluck(melody[barStep], 0.42, 0.042, 'triangle', 2800);
      if (barStep === 0 || barStep === 8) playKick(0.18, 120, 42, 0.26);
    }

    return isBeat;
  };

  const playFoley = (kind: TrailerFoleyKind) => {
    const a = ensureAudio();
    if (!a) return;
    const { ctx, masterGain: master } = a;
    const t0 = ctx.currentTime;

    if (kind === 'chime') {
      playPadChord([587.33, 739.99, 880.0, 1174.66], 1.15, 0.055, 3200);
      return;
    }
    if (kind === 'pokeball') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(360, t0);
      osc.frequency.exponentialRampToValueAtTime(1620, t0 + 0.16);
      gain.gain.setValueAtTime(0.16, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.25);
      osc.connect(gain);
      connectOut(gain, master);
      osc.start(t0);
      osc.stop(t0 + 0.27);
      return;
    }
    if (kind === 'pokeball_wobble') {
      if (lastWobbleTime >= 0 && t0 - lastWobbleTime < 2.0) {
        wobbleStreak = Math.min(3, wobbleStreak + 1);
      } else {
        wobbleStreak = 0;
      }
      lastWobbleTime = t0;
      const tensionPitch = 1 + wobbleStreak * 0.075;

      // 1) Crisp tactile low-mid wobble thud + subtle shell rock-back rebound
      const bodyOsc = ctx.createOscillator();
      const bodyFilt = ctx.createBiquadFilter();
      const bodyGain = ctx.createGain();
      bodyOsc.type = 'triangle';
      bodyOsc.frequency.setValueAtTime(168 * tensionPitch, t0);
      bodyOsc.frequency.exponentialRampToValueAtTime(92 * tensionPitch, t0 + 0.085);
      bodyOsc.frequency.exponentialRampToValueAtTime(132 * tensionPitch, t0 + 0.155);
      bodyFilt.type = 'lowpass';
      bodyFilt.frequency.setValueAtTime(720, t0);
      bodyGain.gain.setValueAtTime(0.0001, t0);
      bodyGain.gain.linearRampToValueAtTime(0.19, t0 + 0.01);
      bodyGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.175);
      bodyOsc.connect(bodyFilt);
      bodyFilt.connect(bodyGain);
      connectOut(bodyGain, master);
      bodyOsc.start(t0);
      bodyOsc.stop(t0 + 0.19);

      // 2) Subtle metallic spring-latch click rising in tension
      const clickStart = t0 + 0.07;
      if (noiseBuf) {
        const clickSrc = ctx.createBufferSource();
        clickSrc.buffer = noiseBuf;
        const clickFilt = ctx.createBiquadFilter();
        clickFilt.type = 'bandpass';
        clickFilt.frequency.setValueAtTime(2850 * tensionPitch, clickStart);
        clickFilt.Q.setValueAtTime(2.6, clickStart);
        const clickGain = ctx.createGain();
        clickGain.gain.setValueAtTime(0.0001, clickStart);
        clickGain.gain.linearRampToValueAtTime(0.068, clickStart + 0.005);
        clickGain.gain.exponentialRampToValueAtTime(0.0001, clickStart + 0.036);
        clickSrc.connect(clickFilt);
        clickFilt.connect(clickGain);
        connectOut(clickGain, master);
        clickSrc.start(clickStart);
        clickSrc.stop(clickStart + 0.045);
      }

      const latchOsc = ctx.createOscillator();
      const latchGain = ctx.createGain();
      latchOsc.type = 'sine';
      latchOsc.frequency.setValueAtTime(590 * tensionPitch, clickStart);
      latchOsc.frequency.exponentialRampToValueAtTime(920 * tensionPitch, clickStart + 0.125);
      latchGain.gain.setValueAtTime(0.0001, clickStart);
      latchGain.gain.linearRampToValueAtTime(0.075, clickStart + 0.012);
      latchGain.gain.exponentialRampToValueAtTime(0.0001, clickStart + 0.14);
      latchOsc.connect(latchGain);
      connectOut(latchGain, master);
      latchOsc.start(clickStart);
      latchOsc.stop(clickStart + 0.155);
      return;
    }
    if (kind === 'pokeball_gotcha') {
      wobbleStreak = 0;
      lastWobbleTime = -1;

      // 1) Crisp capture lock-in snap
      if (noiseBuf) {
        const snapSrc = ctx.createBufferSource();
        snapSrc.buffer = noiseBuf;
        const snapFilt = ctx.createBiquadFilter();
        snapFilt.type = 'bandpass';
        snapFilt.frequency.setValueAtTime(3600, t0);
        snapFilt.Q.setValueAtTime(3.0, t0);
        const snapGain = ctx.createGain();
        snapGain.gain.setValueAtTime(0.0001, t0);
        snapGain.gain.linearRampToValueAtTime(0.085, t0 + 0.004);
        snapGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.032);
        snapSrc.connect(snapFilt);
        snapFilt.connect(snapGain);
        connectOut(snapGain, master);
        snapSrc.start(t0);
        snapSrc.stop(t0 + 0.04);
      }

      const lockOsc = ctx.createOscillator();
      const lockGain = ctx.createGain();
      lockOsc.type = 'triangle';
      lockOsc.frequency.setValueAtTime(880, t0);
      lockOsc.frequency.exponentialRampToValueAtTime(1318.51, t0 + 0.055);
      lockGain.gain.setValueAtTime(0.0001, t0);
      lockGain.gain.linearRampToValueAtTime(0.095, t0 + 0.008);
      lockGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.075);
      lockOsc.connect(lockGain);
      connectOut(lockGain, master);
      lockOsc.start(t0);
      lockOsc.stop(t0 + 0.085);

      // 2) Bell fanfare bus with gentle multi-tap reverb tail -> masterGain
      const bellBus = ctx.createGain();
      bellBus.gain.setValueAtTime(1.0, t0);
      connectOut(bellBus, master);

      if (typeof ctx.createDelay === 'function') {
        const reverbTaps: ReadonlyArray<{ delaySec: number; wet: number; cutoff: number }> = [
          { delaySec: 0.115, wet: 0.28, cutoff: 2100 },
          { delaySec: 0.24, wet: 0.14, cutoff: 1550 },
        ];
        for (const tap of reverbTaps) {
          const delay = ctx.createDelay(0.5);
          delay.delayTime.setValueAtTime(tap.delaySec, t0);
          const damp = ctx.createBiquadFilter();
          damp.type = 'lowpass';
          damp.frequency.setValueAtTime(tap.cutoff, t0);
          const wetGain = ctx.createGain();
          wetGain.gain.setValueAtTime(tap.wet, t0);
          bellBus.connect(delay);
          delay.connect(damp);
          damp.connect(wetGain);
          connectOut(wetGain, master);
        }
      }

      // 3) Iconic joyful 4-note major capture fanfare chime: C5 -> E5 -> G5 -> C6
      const fanfareNotes: ReadonlyArray<{ freq: number; offset: number; dur: number; vol: number }> = [
        { freq: 523.25, offset: 0.065, dur: 0.24, vol: 0.105 }, // C5
        { freq: 659.25, offset: 0.175, dur: 0.24, vol: 0.11 },  // E5
        { freq: 783.99, offset: 0.285, dur: 0.27, vol: 0.115 }, // G5
        { freq: 1046.5, offset: 0.405, dur: 0.96, vol: 0.13 },  // C6
      ];

      for (const note of fanfareNotes) {
        const ns = t0 + note.offset;
        const body = ctx.createOscillator();
        const overtone = ctx.createOscillator();
        const sparkle = ctx.createOscillator();
        const filt = ctx.createBiquadFilter();
        const env = ctx.createGain();
        const ovGain = ctx.createGain();
        const spGain = ctx.createGain();

        body.type = 'triangle';
        body.frequency.setValueAtTime(note.freq, ns);
        overtone.type = 'sine';
        overtone.frequency.setValueAtTime(note.freq * 2, ns);
        sparkle.type = 'sine';
        sparkle.frequency.setValueAtTime(note.freq * 3, ns);

        ovGain.gain.setValueAtTime(0.42, ns);
        ovGain.gain.exponentialRampToValueAtTime(0.05, ns + note.dur * 0.85);
        spGain.gain.setValueAtTime(0.15, ns);
        spGain.gain.exponentialRampToValueAtTime(0.001, ns + Math.min(0.28, note.dur * 0.55));

        filt.type = 'lowpass';
        filt.frequency.setValueAtTime(5400, ns);
        filt.frequency.exponentialRampToValueAtTime(1950, ns + note.dur);

        env.gain.setValueAtTime(0.0001, ns);
        env.gain.linearRampToValueAtTime(note.vol, ns + 0.01);
        env.gain.exponentialRampToValueAtTime(0.0001, ns + note.dur);

        body.connect(filt);
        overtone.connect(ovGain);
        ovGain.connect(filt);
        sparkle.connect(spGain);
        spGain.connect(filt);
        filt.connect(env);
        env.connect(bellBus);

        body.start(ns);
        overtone.start(ns);
        sparkle.start(ns);
        body.stop(ns + note.dur + 0.03);
        overtone.stop(ns + note.dur + 0.03);
        sparkle.stop(ns + note.dur + 0.03);
      }

      // 4) Soft sparkling harmonic stars on triumphant C6 hold (E6 + G6)
      const sparkles: ReadonlyArray<{ freq: number; offset: number }> = [
        { freq: 1318.51, offset: 0.45 },
        { freq: 1567.98, offset: 0.52 },
      ];
      for (const sp of sparkles) {
        const ss = t0 + sp.offset;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(sp.freq, ss);
        gain.gain.setValueAtTime(0.0001, ss);
        gain.gain.linearRampToValueAtTime(0.042, ss + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, ss + 0.58);
        osc.connect(gain);
        gain.connect(bellBus);
        osc.start(ss);
        osc.stop(ss + 0.6);
      }
      return;
    }
    if (kind === 'boss_roar') {
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filt = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc2.type = 'square';
      osc.frequency.setValueAtTime(180, t0);
      osc.frequency.exponentialRampToValueAtTime(48, t0 + 0.85);
      osc2.frequency.setValueAtTime(92, t0);
      osc2.frequency.exponentialRampToValueAtTime(32, t0 + 0.85);
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(920, t0);
      filt.frequency.exponentialRampToValueAtTime(180, t0 + 0.85);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.22, t0 + 0.07);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.88);
      osc.connect(filt);
      osc2.connect(filt);
      filt.connect(gain);
      connectOut(gain, master);
      osc.start(t0);
      osc2.start(t0);
      osc.stop(t0 + 0.9);
      osc2.stop(t0 + 0.9);
      return;
    }
    if (kind === 'thunder') {
      playBassBoom(1.25);
      if (noiseBuf) {
        const src = ctx.createBufferSource();
        src.buffer = noiseBuf;
        const filt = ctx.createBiquadFilter();
        filt.type = 'bandpass';
        filt.frequency.setValueAtTime(2200, t0);
        filt.frequency.exponentialRampToValueAtTime(240, t0 + 0.55);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.24, t0);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.58);
        src.connect(filt);
        filt.connect(gain);
        connectOut(gain, master);
        src.start(t0);
        src.stop(t0 + 0.6);
      }
      return;
    }
    if (kind === 'slash' || kind === 'whoosh') {
      if (noiseBuf) {
        const src = ctx.createBufferSource();
        src.buffer = noiseBuf;
        const filt = ctx.createBiquadFilter();
        filt.type = 'bandpass';
        filt.frequency.setValueAtTime(kind === 'slash' ? 2800 : 900, t0);
        filt.frequency.exponentialRampToValueAtTime(kind === 'slash' ? 420 : 220, t0 + 0.24);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.linearRampToValueAtTime(kind === 'slash' ? 0.19 : 0.14, t0 + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.28);
        src.connect(filt);
        filt.connect(gain);
        connectOut(gain, master);
        src.start(t0);
        src.stop(t0 + 0.3);
      }
      return;
    }
    if (kind === 'riser') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(110, t0);
      osc.frequency.exponentialRampToValueAtTime(660, t0 + 0.55);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.09, t0 + 0.5);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.58);
      osc.connect(gain);
      connectOut(gain, master);
      osc.start(t0);
      osc.stop(t0 + 0.6);
    }
  };

  const playBassBoom = (strength = 1.0) => {
    playKick(Math.min(0.42, 0.30 * strength), 138, 30, 0.52);
  };

  const loadCustomAudioFile = async (file: File): Promise<{ name: string; durationSec: number }> => {
    const a = ensureAudio(true);
    if (!a) throw new Error('WebAudio API 不可用');
    const arr = await file.arrayBuffer();
    const decoded = await a.ctx.decodeAudioData(arr);
    stopCustomTrack();
    customBuffer = decoded;
    customName = file.name;
    return { name: customName, durationSec: decoded.duration };
  };

  const clearCustomAudio = () => {
    stopCustomTrack();
    customBuffer = null;
    customName = '';
  };

  const dispose = () => {
    stopCustomTrack();
    stopActiveCries();
    cryBufferCache.clear();
    pendingCryLoads.clear();
    customBuffer = null;
    noiseBuf = null;
    lastWobbleTime = -1;
    wobbleStreak = 0;
    if (masterGain) {
      try {
        masterGain.disconnect();
      } catch {
        // ignore
      }
      masterGain = null;
    }
    if (audioCtx) {
      void audioCtx.close().catch(() => {});
      audioCtx = null;
      audioDest = null;
    }
  };

  return {
    setEnabled: (v) => {
      enabled = v;
      if (masterGain && audioCtx) {
        try {
          masterGain.gain.value = v ? 1 : 0;
          if (typeof masterGain.gain.setValueAtTime === 'function') {
            masterGain.gain.setValueAtTime(v ? 1 : 0, audioCtx.currentTime);
          }
        } catch {
          // ignore
        }
      }
      if (!v) {
        stopCustomTrack();
        stopActiveCries();
      }
    },
    isEnabled: () => enabled,
    setBpm: (next) => {
      bpm = Number.isFinite(next) ? Math.max(60, Math.min(200, Math.round(next))) : 128;
    },
    getBpm: () => bpm,
    setBeatSyncEnabled: (v) => {
      beatSyncEnabled = v;
    },
    isBeatSyncEnabled: () => beatSyncEnabled,
    setMood: (m) => {
      if (m !== mood) {
        mood = m;
        stepIdx = 0;
        wobbleStreak = 0;
        lastWobbleTime = -1;
      }
    },
    loadCustomAudioFile,
    clearCustomAudio,
    getCustomAudioInfo: () => (customBuffer ? { name: customName, durationSec: customBuffer.duration } : null),
    startCustomTrack,
    stopCustomTrack,
    preloadCries,
    playPokemonCry,
    step,
    playFoley,
    playBassBoom,
    getMediaStreamDestination: () => ensureAudio()?.dest ?? null,
    dispose,
  };
}
