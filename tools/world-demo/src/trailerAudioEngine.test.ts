import { existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  TRAILER_CRY_DEX_IDS,
  createTrailerAudioEngine,
  getPokemonCryUrl,
  quantizeShotDurationToBeats,
  type TrailerBgmMood,
  type TrailerFoleyKind,
} from './trailerAudioEngine';

const ALL_FOLEY_KINDS: readonly TrailerFoleyKind[] = [
  'whoosh',
  'pokeball',
  'pokeball_wobble',
  'pokeball_gotcha',
  'boss_roar',
  'chime',
  'riser',
  'thunder',
  'slash',
];

const ALL_BGM_MOODS: readonly TrailerBgmMood[] = [
  'none',
  'sunrise_diorama',
  'calm_meadow',
  'cyber_pulse',
  'epic_montage',
  'kaiju_omen',
  'boss_omen',
  'boss_climax',
  'epic_climax',
  'dawn_anthem',
];

interface MockAudioParam {
  value: number;
  setValues: Array<{ value: number; time: number }>;
  linearRamps: Array<{ value: number; time: number }>;
  expRamps: Array<{ value: number; time: number }>;
  setValueAtTime: (value: number, time: number) => void;
  linearRampToValueAtTime: (value: number, time: number) => void;
  exponentialRampToValueAtTime: (value: number, time: number) => void;
}

interface MockNode {
  kind: string;
  connections: unknown[];
  disconnected: boolean;
  connect: (dest: unknown) => unknown;
  disconnect: () => void;
}

interface MockGainNode extends MockNode {
  kind: 'gain';
  gain: MockAudioParam;
}

interface MockOscillatorNode extends MockNode {
  kind: 'oscillator';
  type: OscillatorType;
  frequency: MockAudioParam;
  detune: MockAudioParam;
  startedAt: number | null;
  stoppedAt: number | null;
  start: (when?: number) => void;
  stop: (when?: number) => void;
}

interface MockBufferSourceNode extends MockNode {
  kind: 'bufferSource';
  buffer: AudioBuffer | null;
  loop: boolean;
  playbackRate: MockAudioParam;
  startedAt: number | null;
  stoppedAt: number | null;
  onended: (() => void) | null;
  start: (when?: number, offset?: number) => void;
  stop: (when?: number) => void;
}

interface MockFilterNode extends MockNode {
  kind: 'filter';
  type: BiquadFilterType;
  frequency: MockAudioParam;
  Q: MockAudioParam;
}

interface MockDelayNode extends MockNode {
  kind: 'delay';
  delayTime: MockAudioParam;
}

function createMockParam(initial = 0): MockAudioParam {
  const param: MockAudioParam = {
    value: initial,
    setValues: [],
    linearRamps: [],
    expRamps: [],
    setValueAtTime(value, time) {
      param.value = value;
      param.setValues.push({ value, time });
    },
    linearRampToValueAtTime(value, time) {
      param.value = value;
      param.linearRamps.push({ value, time });
    },
    exponentialRampToValueAtTime(value, time) {
      param.value = value;
      param.expRamps.push({ value, time });
    },
  };
  return param;
}

function createMockAudioHarness() {
  const gains: MockGainNode[] = [];
  const oscillators: MockOscillatorNode[] = [];
  const bufferSources: MockBufferSourceNode[] = [];
  const filters: MockFilterNode[] = [];
  const delays: MockDelayNode[] = [];
  const destination = { kind: 'destination' };
  const mediaStreamDestination = { kind: 'mediaStreamDestination', stream: { id: 'mock-stream' } };
  let closed = false;
  let currentTime = 1.0;

  const makeBase = <K extends string>(kind: K): MockNode & { kind: K } => ({
    kind,
    connections: [],
    disconnected: false,
    connect(this: MockNode, dest: unknown) {
      this.connections.push(dest);
      return dest;
    },
    disconnect(this: MockNode) {
      this.disconnected = true;
    },
  });

  const decodeAudioData = vi.fn(async (buf: ArrayBuffer) => {
    return {
      duration: Math.max(0.25, buf.byteLength / 1000),
      length: Math.max(1, buf.byteLength),
      numberOfChannels: 1,
      sampleRate: 44100,
      getChannelData: () => new Float32Array(Math.max(1, buf.byteLength)),
    } as unknown as AudioBuffer;
  });

  class MockAudioContext {
    state: AudioContextState = 'running';
    sampleRate = 44100;
    destination = destination;
    get currentTime() {
      return currentTime;
    }
    resume = vi.fn(async () => {
      this.state = 'running';
    });
    close = vi.fn(async () => {
      closed = true;
      this.state = 'closed';
    });
    createGain = vi.fn(() => {
      const g: MockGainNode = {
        ...makeBase('gain'),
        gain: createMockParam(1),
      };
      gains.push(g);
      return g;
    });
    createOscillator = vi.fn(() => {
      const o: MockOscillatorNode = {
        ...makeBase('oscillator'),
        type: 'sine',
        frequency: createMockParam(440),
        detune: createMockParam(0),
        startedAt: null,
        stoppedAt: null,
        start(when = currentTime) {
          o.startedAt = when;
        },
        stop(when = currentTime) {
          o.stoppedAt = when;
        },
      };
      oscillators.push(o);
      return o;
    });
    createBufferSource = vi.fn(() => {
      const s: MockBufferSourceNode = {
        ...makeBase('bufferSource'),
        buffer: null,
        loop: false,
        playbackRate: createMockParam(1),
        startedAt: null,
        stoppedAt: null,
        onended: null,
        start(when = currentTime) {
          s.startedAt = when;
        },
        stop(when = currentTime) {
          s.stoppedAt = when;
        },
      };
      bufferSources.push(s);
      return s;
    });
    createBiquadFilter = vi.fn(() => {
      const f: MockFilterNode = {
        ...makeBase('filter'),
        type: 'lowpass',
        frequency: createMockParam(1000),
        Q: createMockParam(1),
      };
      filters.push(f);
      return f;
    });
    createDelay = vi.fn(() => {
      const d: MockDelayNode = {
        ...makeBase('delay'),
        delayTime: createMockParam(0),
      };
      delays.push(d);
      return d;
    });
    createBuffer = vi.fn((_channels: number, length: number, sampleRate: number) => {
      const data = new Float32Array(length);
      return {
        duration: length / sampleRate,
        length,
        numberOfChannels: 1,
        sampleRate,
        getChannelData: () => data,
      } as unknown as AudioBuffer;
    });
    createMediaStreamDestination = vi.fn(() => mediaStreamDestination);
    decodeAudioData = decodeAudioData;
  }

  return {
    MockAudioContext,
    gains,
    oscillators,
    bufferSources,
    filters,
    delays,
    destination,
    mediaStreamDestination,
    decodeAudioData,
    isClosed: () => closed,
    advanceTime: (deltaSec: number) => {
      currentTime += deltaSec;
    },
    clearRecordedNodes: () => {
      oscillators.length = 0;
      bufferSources.length = 0;
      filters.length = 0;
      delays.length = 0;
    },
  };
}

describe('trailerAudioEngine', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('exports all 8 trailer Pokémon cry dex IDs, resolves /cries/<dexId>.mp3 URLs, and verifies files exist in public/cries', () => {
    expect(TRAILER_CRY_DEX_IDS).toEqual(['1', '3', '6', '25', '133', '143', '334', '384']);
    expect(getPokemonCryUrl('384')).toBe('/cries/384.mp3');
    expect(getPokemonCryUrl('25')).toBe('/cries/25.mp3');
    expect(getPokemonCryUrl(' 1 ')).toBe('/cries/1.mp3');

    const publicDir = resolve(process.cwd(), 'public');
    for (const dexId of TRAILER_CRY_DEX_IDS) {
      const cryFile = resolve(publicDir, getPokemonCryUrl(dexId).replace(/^\//, ''));
      expect(existsSync(cryFile), `Missing cry asset for dexId=${dexId}: ${cryFile}`).toBe(true);
      expect(statSync(cryFile).size).toBeGreaterThan(500);
    }
  });

  it('quantizes shot durations cleanly to BPM musical beat grids and clamps invalid BPM values', () => {
    const beat128 = 60 / 128;
    expect(Math.round(quantizeShotDurationToBeats(2.8, 128, 2, 4) / beat128)).toBe(6);
    expect(Math.round(quantizeShotDurationToBeats(3.6, 128, 2, 6) / beat128)).toBe(8);
    expect(Math.round(quantizeShotDurationToBeats(0.2, 128, 2, 4) / beat128)).toBe(4);

    // Clamps low/high/NaN BPMs safely
    const beat60 = 60 / 60;
    expect(quantizeShotDurationToBeats(4.0, 20, 2, 4)).toBeCloseTo(4 * beat60, 6);
    const beat200 = 60 / 200;
    expect(quantizeShotDurationToBeats(1.2, 999, 2, 4)).toBeCloseTo(4 * beat200, 6);
    expect(quantizeShotDurationToBeats(2.8, Number.NaN, 2, 4)).toBeCloseTo(6 * beat128, 6);
  });

  it('executes preloadCries, playPokemonCry, all TrailerFoleyKinds, and all moods safely in headless Node without throwing', async () => {
    const engine = createTrailerAudioEngine();
    expect(engine.isEnabled()).toBe(true);
    expect(engine.getBpm()).toBe(128);
    expect(engine.getMediaStreamDestination()).toBeNull();

    await expect(engine.preloadCries()).resolves.toBeUndefined();
    await expect(engine.preloadCries(['384', '25', ''])).resolves.toBeUndefined();

    for (const dexId of TRAILER_CRY_DEX_IDS) {
      expect(() => engine.playPokemonCry(dexId)).not.toThrow();
    }
    expect(() => engine.playPokemonCry('384', { volume: 0.55, playbackRate: 0.9 })).not.toThrow();
    expect(() => engine.playPokemonCry('')).not.toThrow();

    for (const kind of ALL_FOLEY_KINDS) {
      expect(() => engine.playFoley(kind)).not.toThrow();
    }
    expect(() => engine.playBassBoom(1.2)).not.toThrow();

    for (const mood of ALL_BGM_MOODS) {
      engine.setMood(mood);
      expect(() => {
        for (let s = 0; s < 16; s++) engine.step(0.12);
      }).not.toThrow();
    }

    engine.setEnabled(false);
    expect(engine.isEnabled()).toBe(false);
    await expect(engine.preloadCries()).resolves.toBeUndefined();
    expect(() => engine.playPokemonCry('384')).not.toThrow();
    expect(() => engine.playFoley('pokeball_gotcha')).not.toThrow();
    expect(() => engine.dispose()).not.toThrow();
  });

  it('routes masterGain to both speakers and MediaStreamDestination, deduplicates cry fetches, caches buffers, and plays cries via dedicated GainNode -> masterGain', async () => {
    const harness = createMockAudioHarness();
    const fetchMock = vi.fn(async (url: string) => {
      const payload = new Uint8Array(url.includes('384') ? 4096 : 2048).buffer;
      return {
        ok: true,
        arrayBuffer: async () => payload,
      };
    });

    vi.stubGlobal('window', { AudioContext: harness.MockAudioContext });
    vi.stubGlobal('fetch', fetchMock);

    const engine = createTrailerAudioEngine();

    // Concurrent preload calls with duplicates should deduplicate fetches
    await Promise.all([
      engine.preloadCries(['384', '25', '384']),
      engine.preloadCries(['384', '6']),
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock).toHaveBeenCalledWith('/cries/384.mp3');
    expect(fetchMock).toHaveBeenCalledWith('/cries/25.mp3');
    expect(fetchMock).toHaveBeenCalledWith('/cries/6.mp3');
    expect(harness.decodeAudioData).toHaveBeenCalledTimes(3);

    // Master gain bus must fan out to BOTH speakers (ctx.destination) and .webm MediaStreamAudioDestinationNode
    const masterGain = harness.gains[0];
    expect(masterGain).toBeDefined();
    expect(masterGain.connections).toContain(harness.destination);
    expect(masterGain.connections).toContain(harness.mediaStreamDestination);
    expect(engine.getMediaStreamDestination()).toBe(harness.mediaStreamDestination);

    // Subsequent preload hits cache with 0 new fetches
    await engine.preloadCries(['384', '25', '6']);
    expect(fetchMock).toHaveBeenCalledTimes(3);

    // Play cached Rayquaza cry with default pitch (0.92 deeper colossal pitch)
    engine.playPokemonCry('384', { volume: 0.55 });
    expect(harness.bufferSources).toHaveLength(1);
    const raySrc = harness.bufferSources[0];
    expect(raySrc.playbackRate.value).toBeCloseTo(0.92, 5);
    expect(raySrc.startedAt).toBe(1.0);
    // Dedicated GainNode -> masterGain (NOT directly to ctx.destination)
    expect(raySrc.connections).toHaveLength(1);
    const rayGain = raySrc.connections[0] as MockGainNode;
    expect(rayGain.kind).toBe('gain');
    expect(rayGain.connections).toEqual([masterGain]);
    expect(rayGain.gain.linearRamps[0]?.value).toBeCloseTo(0.55, 5);

    // Explicit playbackRate overrides default
    engine.playPokemonCry('384', { volume: 0.6, playbackRate: 0.88 });
    expect(harness.bufferSources[1].playbackRate.value).toBeCloseTo(0.88, 5);

    // Non-boss cry defaults to 1.0 playbackRate
    engine.playPokemonCry('25', { volume: 0.48 });
    expect(harness.bufferSources[2].playbackRate.value).toBeCloseTo(1.0, 5);

    // Lazy play for an uncached dexId fetches once and plays after decode
    engine.playPokemonCry('1', { volume: 0.45 });
    await vi.waitFor(() => {
      expect(harness.bufferSources).toHaveLength(4);
    });
    expect(fetchMock).toHaveBeenCalledWith('/cries/1.mp3');
    expect((harness.bufferSources[3].connections[0] as MockGainNode).connections).toEqual([masterGain]);

    // Muting silences masterGain, stops active cries, and blocks subsequent cries/preloads
    engine.setEnabled(false);
    expect(masterGain.gain.value).toBe(0);
    expect(raySrc.stoppedAt).not.toBeNull();
    engine.playPokemonCry('384');
    await engine.preloadCries(['133']);
    expect(harness.bufferSources).toHaveLength(4);
    expect(fetchMock).toHaveBeenCalledTimes(4);

    engine.dispose();
    expect(harness.isClosed()).toBe(true);
    expect(masterGain.disconnected).toBe(true);
  });

  it('safely handles cry fetch failures, non-OK HTTP responses, and decode errors without rejecting or throwing', async () => {
    const harness = createMockAudioHarness();
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes('404')) {
        return { ok: false, arrayBuffer: async () => new ArrayBuffer(0) };
      }
      if (url.includes('999')) {
        throw new Error('network down');
      }
      return { ok: true, arrayBuffer: async () => new ArrayBuffer(64) };
    });
    harness.decodeAudioData.mockRejectedValueOnce(new Error('corrupt mp3'));

    vi.stubGlobal('window', { AudioContext: harness.MockAudioContext });
    vi.stubGlobal('fetch', fetchMock);

    const engine = createTrailerAudioEngine();
    await expect(engine.preloadCries(['404', '999', '25'])).resolves.toBeUndefined();
    expect(() => engine.playPokemonCry('404')).not.toThrow();
    expect(() => engine.playPokemonCry('999')).not.toThrow();
    engine.dispose();
  });

  it('synthesizes pokeball_wobble with tension-rising pitch and pokeball_gotcha with C5->E5->G5->C6 bell fanfare + reverb tail routed through masterGain', () => {
    const harness = createMockAudioHarness();
    vi.stubGlobal('window', { AudioContext: harness.MockAudioContext });

    const engine = createTrailerAudioEngine();

    // Three consecutive wobbles rising in pitch tension
    engine.playFoley('pokeball_wobble');
    const firstWobbleFreq = harness.oscillators[0].frequency.setValues[0].value;
    harness.advanceTime(0.65);
    engine.playFoley('pokeball_wobble');
    const secondWobbleStartIdx = harness.oscillators.length - 2;
    const secondWobbleFreq = harness.oscillators[secondWobbleStartIdx].frequency.setValues[0].value;
    harness.advanceTime(0.65);
    engine.playFoley('pokeball_wobble');
    const thirdWobbleStartIdx = harness.oscillators.length - 2;
    const thirdWobbleFreq = harness.oscillators[thirdWobbleStartIdx].frequency.setValues[0].value;

    expect(secondWobbleFreq).toBeGreaterThan(firstWobbleFreq);
    expect(thirdWobbleFreq).toBeGreaterThan(secondWobbleFreq);
    expect(harness.bufferSources.length).toBeGreaterThanOrEqual(3); // tactile spring-latch clicks

    // Now test pokeball_gotcha 4-note C5 -> E5 -> G5 -> C6 fanfare + reverb tail
    harness.clearRecordedNodes();
    engine.playFoley('pokeball_gotcha');

    const oscStartFreqs = harness.oscillators
      .map((o) => o.frequency.setValues[0]?.value)
      .filter((f): f is number => typeof f === 'number');

    expect(oscStartFreqs).toContain(523.25); // C5
    expect(oscStartFreqs).toContain(659.25); // E5
    expect(oscStartFreqs).toContain(783.99); // G5
    expect(oscStartFreqs).toContain(1046.5); // C6
    // Gentle multi-tap reverb tail via DelayNodes connected onward to masterGain
    expect(harness.delays.length).toBeGreaterThanOrEqual(2);

    // Every remaining foley kind works cleanly too
    for (const kind of ALL_FOLEY_KINDS) {
      expect(() => engine.playFoley(kind)).not.toThrow();
    }

    engine.dispose();
  });

  it('keeps peaceful morning meadow moods (sunrise_diorama / calm_meadow) free of harsh kicks and noise drums for dramatic contrast with omen/climax moods', () => {
    const harness = createMockAudioHarness();
    vi.stubGlobal('window', { AudioContext: harness.MockAudioContext });

    const engine = createTrailerAudioEngine();
    const sixteenthSec = 60 / 128 / 4;

    for (const peacefulMood of ['sunrise_diorama', 'calm_meadow'] as const) {
      harness.clearRecordedNodes();
      engine.setMood(peacefulMood);
      // Advance 2 full bars (32 sixteenths = 3.75s, covering the entire peaceful 2.4s opening)
      for (let i = 0; i < 32; i++) {
        engine.step(sixteenthSec + 0.0001);
      }

      // Warm pads & pentatonic chimes should play
      expect(harness.oscillators.length).toBeGreaterThan(0);
      // ZERO noise percussion (snare/hat)
      expect(harness.bufferSources).toHaveLength(0);
      // ZERO sawtooth harshness and ZERO low-frequency sub kicks (< 200 Hz)
      for (const osc of harness.oscillators) {
        expect(osc.type).not.toBe('sawtooth');
        const startFreq = osc.frequency.setValues[0]?.value ?? 0;
        expect(startFreq).toBeGreaterThanOrEqual(200);
      }
    }

    // Contrasting boss_omen / kaiju_omen & epic_climax / boss_climax MUST trigger heavy sub-kicks & percussion
    for (const intenseMood of ['kaiju_omen', 'boss_omen', 'boss_climax', 'epic_climax'] as const) {
      harness.clearRecordedNodes();
      engine.setMood(intenseMood);
      for (let i = 0; i < 16; i++) {
        engine.step(sixteenthSec + 0.0001);
      }
      const hasSubKick = harness.oscillators.some((osc) => {
        const startFreq = osc.frequency.setValues[0]?.value ?? 999;
        const endFreq = osc.frequency.expRamps[0]?.value ?? 999;
        return startFreq <= 165 && endFreq <= 45;
      });
      expect(hasSubKick, `${intenseMood} should drop deep taiko/sub kicks`).toBe(true);
      expect(harness.bufferSources.length, `${intenseMood} should include dramatic percussion`).toBeGreaterThan(0);
    }

    engine.dispose();
  });
});
