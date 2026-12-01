import math
import random
import struct
import sys
import wave

SR = 44100
BPM = 140.0
BEAT = 60.0 / BPM
STEP = BEAT / 4.0  # 16th note
TOTAL_SEC = float(sys.argv[2]) if len(sys.argv) > 2 else 25.8
N_SAMPLES = int(SR * TOTAL_SEC)

def midi_to_hz(m):
    return 440.0 * (2.0 ** ((m - 69) / 12.0))

def pulse(phase, duty=0.25):
    return 1.0 if (phase % 1.0) < duty else -1.0

def triangle(phase):
    p = phase % 1.0
    return 4.0 * abs(p - 0.5) - 1.0

# Heroic upbeat GBA-adventure chord progression in F major (4 bars = 64 sixteenth steps, looped cleanly)
# Chords: Fmaj (F4,A4,C5), Cmaj (E4,G4,C5), Dm (F4,A4,D5), Bb (F4,Bb4,D5)
CHORDS = [
    (53, [65, 69, 72, 77]),  # F
    (48, [64, 67, 72, 76]),  # C
    (50, [65, 69, 74, 77]),  # Dm
    (46, [65, 70, 74, 77]),  # Bb
    (53, [65, 69, 72, 77]),  # F
    (48, [64, 67, 72, 79]),  # C
    (55, [67, 70, 74, 79]),  # Gm7
    (48, [64, 67, 70, 76]),  # C7
]

# Catchy 8-bar melody (pairs of (step_offset, duration_steps, midi_note))
MELODY = [
    # Bar 1 (F)
    (0, 2, 77), (2, 2, 76), (4, 2, 77), (6, 2, 81), (8, 4, 84), (12, 2, 81), (14, 2, 79),
    # Bar 2 (C)
    (16, 4, 79), (20, 2, 76), (22, 2, 79), (24, 6, 84), (30, 2, 81),
    # Bar 3 (Dm)
    (32, 2, 81), (34, 2, 79), (36, 2, 77), (38, 2, 79), (40, 4, 81), (44, 4, 77),
    # Bar 4 (Bb -> C pickup)
    (48, 3, 74), (51, 3, 77), (54, 2, 79), (56, 4, 82), (60, 4, 81),
    # Bar 5 (F - higher energy!)
    (64, 2, 84), (66, 2, 81), (68, 2, 84), (70, 2, 86), (72, 4, 89), (76, 2, 86), (78, 2, 84),
    # Bar 6 (C)
    (80, 4, 84), (84, 2, 81), (86, 2, 79), (88, 6, 84), (94, 2, 86),
    # Bar 7 (Gm)
    (96, 2, 86), (98, 2, 84), (100, 2, 82), (102, 2, 81), (104, 4, 79), (108, 4, 82),
    # Bar 8 (C7 -> F cadence)
    (112, 3, 81), (115, 3, 79), (118, 2, 76), (120, 4, 79), (124, 4, 84),
]

buf_l = [0.0] * N_SAMPLES
buf_r = [0.0] * N_SAMPLES

# 1. Arpeggio + Triangle Bass + Retro Drums across steps (up to outro resolution at ~18.6s)
total_steps = int(18.6 / STEP)
rng = random.Random(42)
noise_table = [rng.uniform(-1.0, 1.0) for _ in range(SR)]

for st in range(total_steps):
    t0 = st * STEP
    i0 = int(t0 * SR)
    dur_s = int(STEP * SR)
    bar_idx = (st // 16) % len(CHORDS)
    bass_m, arp_notes = CHORDS[bar_idx]

    # Fast sparkling chiptune arpeggio (16th notes)
    arp_note = arp_notes[st % len(arp_notes)]
    arp_hz = midi_to_hz(arp_note)
    for k in range(dur_s):
        idx = i0 + k
        if idx >= N_SAMPLES:
            break
        u = k / max(1, dur_s)
        env = math.exp(-u * 4.5) * 0.085
        s = pulse((k / SR) * arp_hz, 0.125) * env
        # Slight stereo bounce
        pan = 0.35 if (st % 2 == 0) else 0.65
        buf_l[idx] += s * (1.0 - pan * 0.4)
        buf_r[idx] += s * (0.6 + pan * 0.4)

    # Bouncy octave triangle bass on 8th notes
    if st % 2 == 0:
        b_note = bass_m + (12 if (st % 4 == 2) else 0)
        b_hz = midi_to_hz(b_note)
        b_len = int(STEP * 1.9 * SR)
        for k in range(b_len):
            idx = i0 + k
            if idx >= N_SAMPLES:
                break
            u = k / max(1, b_len)
            env = min(1.0, u * 25.0) * math.exp(-u * 2.2) * 0.24
            s = triangle((k / SR) * b_hz) * env
            buf_l[idx] += s
            buf_r[idx] += s

    # Kick drum on beats 1 & 3 (st % 8 == 0) and syncopated pickup
    if st % 8 == 0 or st % 16 == 10:
        k_len = int(0.095 * SR)
        ph = 0.0
        for k in range(k_len):
            idx = i0 + k
            if idx >= N_SAMPLES:
                break
            u = k / k_len
            hz = 145.0 * (0.28 ** u) + 36.0
            ph += hz / SR
            env = math.exp(-u * 5.2) * 0.32
            s = math.sin(ph * 2.0 * math.pi) * env
            buf_l[idx] += s
            buf_r[idx] += s

    # Crisp snare on beats 2 & 4 (st % 8 == 4)
    if st % 8 == 4:
        sn_len = int(0.085 * SR)
        for k in range(sn_len):
            idx = i0 + k
            if idx >= N_SAMPLES:
                break
            u = k / sn_len
            env = math.exp(-u * 7.5) * 0.15
            s = noise_table[(k * 3) % SR] * env
            buf_l[idx] += s
            buf_r[idx] += s
    elif st % 2 == 1:
        # Subtle chiptune hi-hat tick
        hh_len = int(0.024 * SR)
        for k in range(hh_len):
            idx = i0 + k
            if idx >= N_SAMPLES:
                break
            u = k / hh_len
            env = math.exp(-u * 11.0) * 0.045
            s = noise_table[(k * 7) % SR] * env
            buf_l[idx] += s * 0.85
            buf_r[idx] += s * 1.15

# 2. Heroic Lead Melody (looped cleanly over 18.6s)
loop_steps = 128
for loop_idx in range(2):
    for m_st, m_dur, m_midi in MELODY:
        abs_st = loop_idx * loop_steps + m_st
        if abs_st >= total_steps:
            continue
        t0 = abs_st * STEP
        i0 = int(t0 * SR)
        n_len = int(min(m_dur * STEP, (total_steps - abs_st) * STEP) * SR)
        base_hz = midi_to_hz(m_midi)
        ph = 0.0
        for k in range(n_len):
            idx = i0 + k
            if idx >= N_SAMPLES:
                break
            t_loc = k / SR
            u = k / max(1, n_len)
            vib = 1.0 + 0.0055 * math.sin(2.0 * math.pi * 6.0 * t_loc) * min(1.0, t_loc * 5.0)
            ph += (base_hz * vib) / SR
            env = min(1.0, u * 18.0) * (1.0 - 0.35 * u) * (1.0 if u < 0.88 else (1.0 - u) / 0.12) * 0.18
            s = pulse(ph, 0.25) * env
            buf_l[idx] += s * 1.05
            buf_r[idx] += s * 0.95

# 3. Triumphant Final F-Major Fanfare Chord on the Outro Title Card
outro_i0 = int(max(0.0, TOTAL_SEC - 3.0) * SR)
outro_len = N_SAMPLES - outro_i0
outro_notes = [53, 65, 69, 72, 77, 81, 84]
for n_idx, nm in enumerate(outro_notes):
    hz = midi_to_hz(nm)
    delay = int(n_idx * 0.025 * SR)
    for k in range(delay, outro_len):
        idx = outro_i0 + k
        if idx >= N_SAMPLES:
            break
        u = (k - delay) / max(1, outro_len - delay)
        env = min(1.0, u * 22.0) * math.exp(-u * 2.2) * (0.095 if nm >= 65 else 0.16)
        s = (triangle(((k - delay) / SR) * hz) if nm < 65 else pulse(((k - delay) / SR) * hz, 0.25)) * env
        buf_l[idx] += s
        buf_r[idx] += s

# Normalize & soft-clip + 0.15s intro fade-in + 0.5s outro fade-out
peak = max(0.01, max(max(abs(x) for x in buf_l), max(abs(x) for x in buf_r)))
gain = 0.78 / peak
fade_in = int(0.12 * SR)
fade_out = int(0.55 * SR)

out_path = sys.argv[1] if len(sys.argv) > 1 else 'chiptune_bgm.wav'
with wave.open(out_path, 'wb') as wf:
    wf.setnchannels(2)
    wf.setsampwidth(2)
    wf.setframerate(SR)
    raw = bytearray()
    for i in range(N_SAMPLES):
        g = gain
        if i < fade_in:
            g *= i / fade_in
        elif i > N_SAMPLES - fade_out:
            g *= (N_SAMPLES - i) / fade_out
        l = max(-0.98, min(0.98, math.tanh(buf_l[i] * g)))
        r = max(-0.98, min(0.98, math.tanh(buf_r[i] * g)))
        raw += struct.pack('<hh', int(l * 32767), int(r * 32767))
    wf.writeframes(bytes(raw))

print('Wrote chiptune BGM:', out_path, f'{TOTAL_SEC:.1f}s')
