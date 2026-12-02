#!/usr/bin/env python3
"""
Beat-synced GBA-adventure chiptune BGM + synchronized game SFX synthesizer.

Usage:
  python3 synth_bgm_v2.py <config.json> <output.wav>

Features:
- Scales dynamically to ANY total video duration (no hardcoded cutoff).
- 4-act trailer arrangement locked to config BPM (default 140 BPM):
    1. Retro 8-bit nostalgia intro + snare riser into the beat drop
    2. Full-energy heroic GBA adventure beat & dual-voice lead melody
    3. +2 semitone key-lift climax (F major -> G major) for the final montage
    4. Triumphant fanfare cadence over the animated Outro card
- Sample-accurate game SFX cues (gb_boot, drop_boom, shutter, whoosh, zap,
  levelup, wobble, gotcha, soar, pop).
"""
import json
import math
import random
import struct
import sys
import wave

SR = 44100


def midi_to_hz(m: float) -> float:
    return 440.0 * (2.0 ** ((m - 69.0) / 12.0))


def pulse(phase: float, duty: float = 0.25) -> float:
    return 1.0 if (phase % 1.0) < duty else -1.0


def triangle(phase: float) -> float:
    p = phase % 1.0
    return 4.0 * abs(p - 0.5) - 1.0


def add_stereo(buf_l, buf_r, idx, val, pan=0.5):
    if 0 <= idx < len(buf_l):
        buf_l[idx] += val * (1.0 - pan * 0.45)
        buf_r[idx] += val * (0.55 + pan * 0.45)


# 8-bar heroic progression in F major (transposed +2 on climax!)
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

# Catchy 8-bar melody (step_offset, duration_steps, midi_note)
MELODY = [
    # Bar 1 (F)
    (0, 2, 77), (2, 2, 76), (4, 2, 77), (6, 2, 81), (8, 4, 84), (12, 2, 81), (14, 2, 79),
    # Bar 2 (C)
    (16, 4, 79), (20, 2, 76), (22, 2, 79), (24, 6, 84), (30, 2, 81),
    # Bar 3 (Dm)
    (32, 2, 81), (34, 2, 79), (36, 2, 77), (38, 2, 79), (40, 4, 81), (44, 4, 77),
    # Bar 4 (Bb -> C pickup)
    (48, 3, 74), (51, 3, 77), (54, 2, 79), (56, 4, 82), (60, 4, 81),
    # Bar 5 (F - soar!)
    (64, 2, 84), (66, 2, 81), (68, 2, 84), (70, 2, 86), (72, 4, 89), (76, 2, 86), (78, 2, 84),
    # Bar 6 (C)
    (80, 4, 84), (84, 2, 81), (86, 2, 79), (88, 6, 84), (94, 2, 86),
    # Bar 7 (Gm)
    (96, 2, 86), (98, 2, 84), (100, 2, 82), (102, 2, 81), (104, 4, 79), (108, 4, 82),
    # Bar 8 (C7 -> F cadence)
    (112, 3, 81), (115, 3, 79), (118, 2, 76), (120, 4, 79), (124, 4, 84),
]


def synth_sfx(buf_l, buf_r, noise_table, kind: str, t_sec: float, gain: float = 1.0):
    i0 = int(t_sec * SR)
    n_tot = len(buf_l)

    if kind == "gb_boot":
        # Iconic crisp 2-tone Game Boy chime: C6 -> C7
        notes = [(0.0, 0.085, 84), (0.085, 0.42, 96)]
        for off, dur, midi in notes:
            s0 = i0 + int(off * SR)
            n = int(dur * SR)
            hz = midi_to_hz(midi)
            for k in range(n):
                idx = s0 + k
                if idx >= n_tot:
                    break
                u = k / max(1, n)
                env = min(1.0, u * 40.0) * math.exp(-u * 4.5) * 0.30 * gain
                val = (0.65 * pulse((k / SR) * hz, 0.5) + 0.35 * math.sin(2 * math.pi * (k / SR) * hz)) * env
                buf_l[idx] += val
                buf_r[idx] += val

    elif kind == "drop_boom":
        # Massive cinematic sub-drop + bright crash + upward shimmer
        n = int(0.55 * SR)
        ph = 0.0
        for k in range(n):
            idx = i0 + k
            if idx >= n_tot:
                break
            u = k / n
            hz = 175.0 * (0.18 ** u) + 32.0
            ph += hz / SR
            sub = math.sin(ph * 2.0 * math.pi) * math.exp(-u * 3.8) * 0.52
            crash = noise_table[(k * 5) % SR] * math.exp(-u * 6.5) * 0.24
            val = (sub + crash) * gain
            buf_l[idx] += val
            buf_r[idx] += val

    elif kind == "shutter":
        # Mechanical Poké Ball iris snap (fast pitch pop + metallic click)
        n = int(0.22 * SR)
        ph = 0.0
        for k in range(n):
            idx = i0 + k
            if idx >= n_tot:
                break
            u = k / n
            hz = 220.0 + 720.0 * math.sin(u * math.pi)
            ph += hz / SR
            click = noise_table[(k * 9) % SR] * math.exp(-u * 14.0) * 0.26
            tone = pulse(ph, 0.25) * math.exp(-u * 8.5) * 0.22
            val = (click + tone) * gain
            buf_l[idx] += val
            buf_r[idx] += val

    elif kind == "whoosh":
        # Snappy transition air swoosh (swept noise envelope)
        n = int(0.24 * SR)
        lp = 0.0
        for k in range(n):
            idx = i0 + k
            if idx >= n_tot:
                break
            u = k / n
            env = math.sin(u * math.pi) ** 1.6 * 0.22 * gain
            cutoff = 0.04 + 0.32 * math.sin(u * math.pi)
            raw = noise_table[(k * 3 + 17) % SR]
            lp += cutoff * (raw - lp)
            pan = 0.2 + 0.6 * u
            add_stereo(buf_l, buf_r, idx, lp * env * 2.2, pan)

    elif kind == "zap":
        # Electric thunderbolt crackle + punch
        n = int(0.32 * SR)
        ph = 0.0
        for k in range(n):
            idx = i0 + k
            if idx >= n_tot:
                break
            u = k / n
            hz = 980.0 * (0.22 ** u) + 120.0 * math.sin(u * 45.0)
            ph += max(40.0, hz) / SR
            crackle = noise_table[(k * 11) % SR] * math.exp(-u * 7.0) * 0.25
            bolt = pulse(ph, 0.15) * math.exp(-u * 5.0) * 0.22
            sub = math.sin(2 * math.pi * (k / SR) * (95.0 - 50.0 * u)) * math.exp(-u * 6.0) * 0.28
            val = (crackle + bolt + sub) * gain
            buf_l[idx] += val
            buf_r[idx] += val

    elif kind == "wobble":
        # Iconic Poké Ball rock-wobble ("wub-tick")
        n = int(0.20 * SR)
        ph = 0.0
        for k in range(n):
            idx = i0 + k
            if idx >= n_tot:
                break
            u = k / n
            hz = 290.0 + 180.0 * math.sin(u * math.pi)
            ph += hz / SR
            env = math.sin(u * math.pi) * math.exp(-u * 2.8) * 0.26 * gain
            val = (0.7 * triangle(ph) + 0.3 * pulse(ph, 0.25)) * env
            buf_l[idx] += val
            buf_r[idx] += val

    elif kind == "gotcha":
        # Iconic 4-note celebratory catch chime + golden sparkle
        notes = [(0.00, 0.09, 76), (0.09, 0.09, 79), (0.18, 0.09, 84), (0.27, 0.52, 88)]
        for off, dur, midi in notes:
            s0 = i0 + int(off * SR)
            n = int(dur * SR)
            hz = midi_to_hz(midi)
            for k in range(n):
                idx = s0 + k
                if idx >= n_tot:
                    break
                u = k / max(1, n)
                env = min(1.0, u * 35.0) * math.exp(-u * 3.5) * 0.28 * gain
                val = (0.65 * pulse((k / SR) * hz, 0.25) + 0.35 * pulse((k / SR) * hz * 2.0, 0.125)) * env
                buf_l[idx] += val
                buf_r[idx] += val

    elif kind == "levelup":
        # Sparkling 5-note RPG level-up arpeggio
        notes = [72, 76, 79, 84, 88]
        for j, midi in enumerate(notes):
            s0 = i0 + int(j * 0.065 * SR)
            n = int((0.28 if j == len(notes) - 1 else 0.11) * SR)
            hz = midi_to_hz(midi)
            for k in range(n):
                idx = s0 + k
                if idx >= n_tot:
                    break
                u = k / max(1, n)
                env = min(1.0, u * 35.0) * math.exp(-u * 4.0) * 0.24 * gain
                val = pulse((k / SR) * hz, 0.25) * env
                add_stereo(buf_l, buf_r, idx, val, 0.25 + 0.12 * j)

    elif kind == "soar":
        # Warm rushing sky-wind lift + heroic fifth chime
        n = int(0.65 * SR)
        lp = 0.0
        for k in range(n):
            idx = i0 + k
            if idx >= n_tot:
                break
            u = k / n
            env = (math.sin(u * math.pi) ** 1.2) * 0.22 * gain
            raw = noise_table[(k * 2 + 53) % SR]
            lp += (0.03 + 0.16 * u) * (raw - lp)
            shimmer = math.sin(2 * math.pi * (k / SR) * (587.33 + 293.66 * u)) * math.exp(-u * 2.5) * 0.10 * gain
            buf_l[idx] += lp * env * 2.0 + shimmer
            buf_r[idx] += lp * env * 2.0 + shimmer

    elif kind == "pop":
        # Crisp UI snap / beat-cut punch
        n = int(0.08 * SR)
        ph = 0.0
        for k in range(n):
            idx = i0 + k
            if idx >= n_tot:
                break
            u = k / n
            hz = 520.0 * (0.35 ** u) + 140.0
            ph += hz / SR
            val = math.sin(ph * 2.0 * math.pi) * math.exp(-u * 8.0) * 0.22 * gain
            buf_l[idx] += val
            buf_r[idx] += val


def main():
    if len(sys.argv) < 3:
        raise SystemExit("Usage: synth_bgm_v2.py <config.json> <out.wav>")

    cfg = json.load(open(sys.argv[1]))
    out_path = sys.argv[2]

    bpm = float(cfg.get("bpm", 140.0))
    beat = 60.0 / bpm
    step = beat / 4.0  # 16th note

    scenes = cfg["scenes"]
    outro = cfg["outro"]
    outro_dur = float(outro["duration"])

    # Compute exact scene start times (hard-cut timeline; transitions are rendered on top!)
    scene_starts = []
    acc = 0.0
    for sc in scenes:
        scene_starts.append(acc)
        acc += float(sc["duration"])
    outro_start = acc
    total_sec = outro_start + outro_dur

    drop_sec = float(cfg.get("dropTime", scene_starts[1] if len(scene_starts) > 1 else 1.714))
    climax_sec = float(cfg.get("climaxTime", max(drop_sec + 4.0, outro_start - 5.2)))

    n_samples = int(round(total_sec * SR))
    buf_l = [0.0] * n_samples
    buf_r = [0.0] * n_samples

    rng = random.Random(2026)
    noise_table = [rng.uniform(-1.0, 1.0) for _ in range(SR)]

    # ---- ACT 1: Retro 8-bit Nostalgia Intro (0 .. drop_sec) ----
    intro_steps = max(0, int(round(drop_sec / step)))
    intro_arp = [65, 69, 72, 77, 72, 69, 65, 72]
    for st in range(intro_steps):
        t0 = st * step
        i0 = int(t0 * SR)
        dur_s = int(step * SR)
        midi = intro_arp[st % len(intro_arp)]
        hz = midi_to_hz(midi)
        # Lo-fi gentle 8-bit pulse
        for k in range(dur_s):
            idx = i0 + k
            if idx >= n_samples:
                break
            u = k / max(1, dur_s)
            env = math.exp(-u * 4.0) * 0.085
            s = pulse((k / SR) * hz, 0.5) * env
            buf_l[idx] += s
            buf_r[idx] += s

        # Rising snare roll on the last 4 sixteenth steps right before the drop!
        if st >= intro_steps - 4:
            ramp = (st - (intro_steps - 4) + 1) / 4.0
            sn_len = int(0.075 * SR)
            for k in range(sn_len):
                idx = i0 + k
                if idx >= n_samples:
                    break
                u = k / sn_len
                s = noise_table[(k * 5) % SR] * math.exp(-u * 7.5) * 0.22 * ramp
                buf_l[idx] += s
                buf_r[idx] += s

    # Pitch riser leading straight into drop_sec
    riser_dur = min(0.50, drop_sec * 0.4)
    riser_i0 = int(max(0.0, drop_sec - riser_dur) * SR)
    riser_n = int(riser_dur * SR)
    rph = 0.0
    for k in range(riser_n):
        idx = riser_i0 + k
        if idx >= n_samples:
            break
        u = k / max(1, riser_n)
        hz = 220.0 * (4.0 ** u)
        rph += hz / SR
        val = pulse(rph, 0.25) * (u ** 1.8) * 0.14
        buf_l[idx] += val
        buf_r[idx] += val

    # ---- ACT 2 & 3: Driving GBA Heroic BGM (drop_sec .. outro_start) ----
    music_steps = max(0, int((outro_start - drop_sec) / step))
    climax_step = int(max(0.0, climax_sec - drop_sec) / step)

    for st in range(music_steps):
        t0 = drop_sec + st * step
        i0 = int(t0 * SR)
        dur_s = int(step * SR)
        in_climax = st >= climax_step
        transpose = 2 if in_climax else 0  # +2 semitones F -> G major adrenaline boost!

        bar_idx = (st // 16) % len(CHORDS)
        bass_m, arp_notes = CHORDS[bar_idx]
        bass_m += transpose
        arp_note = arp_notes[st % len(arp_notes)] + transpose
        arp_hz = midi_to_hz(arp_note)

        # Sparkling 16th-note chiptune arpeggio
        arp_amp = 0.095 if in_climax else 0.08
        for k in range(dur_s):
            idx = i0 + k
            if idx >= n_samples:
                break
            u = k / max(1, dur_s)
            env = math.exp(-u * 4.6) * arp_amp
            s = pulse((k / SR) * arp_hz, 0.125) * env
            pan = 0.28 if (st % 2 == 0) else 0.72
            add_stereo(buf_l, buf_r, idx, s, pan)

        # Bouncy octave triangle bass (8th notes)
        if st % 2 == 0:
            b_note = bass_m + (12 if (st % 4 == 2) else 0)
            b_hz = midi_to_hz(b_note)
            b_len = int(step * 1.9 * SR)
            for k in range(b_len):
                idx = i0 + k
                if idx >= n_samples:
                    break
                u = k / max(1, b_len)
                env = min(1.0, u * 28.0) * math.exp(-u * 2.1) * (0.27 if in_climax else 0.24)
                s = triangle((k / SR) * b_hz) * env
                buf_l[idx] += s
                buf_r[idx] += s

        # Driving kick drum (4-on-the-floor in climax, energetic syncopation in Act 2)
        kick_hit = (st % 4 == 0) if in_climax else (st % 8 == 0 or st % 16 == 10)
        if kick_hit:
            k_len = int(0.095 * SR)
            ph = 0.0
            for k in range(k_len):
                idx = i0 + k
                if idx >= n_samples:
                    break
                u = k / k_len
                hz = 152.0 * (0.25 ** u) + 36.0
                ph += hz / SR
                s = math.sin(ph * 2.0 * math.pi) * math.exp(-u * 5.0) * 0.34
                buf_l[idx] += s
                buf_r[idx] += s

        # Crisp snare on beats 2 & 4
        if st % 8 == 4:
            sn_len = int(0.090 * SR)
            for k in range(sn_len):
                idx = i0 + k
                if idx >= n_samples:
                    break
                u = k / sn_len
                s = noise_table[(k * 3) % SR] * math.exp(-u * 7.2) * (0.18 if in_climax else 0.15)
                buf_l[idx] += s
                buf_r[idx] += s
        elif st % 2 == 1 or in_climax:
            # Hi-hat drive (16ths in climax, offbeat 8ths in Act 2)
            hh_len = int(0.022 * SR)
            hh_amp = 0.055 if (st % 2 == 1) else 0.032
            for k in range(hh_len):
                idx = i0 + k
                if idx >= n_samples:
                    break
                u = k / hh_len
                s = noise_table[(k * 7) % SR] * math.exp(-u * 11.5) * hh_amp
                buf_l[idx] += s * 0.85
                buf_r[idx] += s * 1.15

    # Heroic Lead Melody + Climax Harmony (automatically loops cleanly across full Act 2 & 3!)
    loop_steps = 128
    n_loops = (music_steps // loop_steps) + 2
    for loop_idx in range(n_loops):
        for m_st, m_dur, m_midi in MELODY:
            abs_st = loop_idx * loop_steps + m_st
            if abs_st >= music_steps:
                continue
            in_climax = abs_st >= climax_step
            transpose = 2 if in_climax else 0
            t0 = drop_sec + abs_st * step
            i0 = int(t0 * SR)
            n_len = int(min(m_dur * step, (music_steps - abs_st) * step) * SR)
            base_hz = midi_to_hz(m_midi + transpose)
            harm_hz = midi_to_hz(m_midi + transpose - 5)  # heroic 4th/5th below in climax
            ph = 0.0
            ph2 = 0.0
            for k in range(n_len):
                idx = i0 + k
                if idx >= n_samples:
                    break
                t_loc = k / SR
                u = k / max(1, n_len)
                vib = 1.0 + 0.006 * math.sin(2.0 * math.pi * 6.2 * t_loc) * min(1.0, t_loc * 5.0)
                ph += (base_hz * vib) / SR
                env = min(1.0, u * 20.0) * (1.0 - 0.30 * u) * (1.0 if u < 0.88 else (1.0 - u) / 0.12)
                s = pulse(ph, 0.25) * env * 0.19
                if in_climax:
                    ph2 += harm_hz / SR
                    s += pulse(ph2, 0.5) * env * 0.07
                buf_l[idx] += s * 1.06
                buf_r[idx] += s * 0.94

    # ---- ACT 4: Triumphant G-Major Fanfare on Animated Outro ----
    outro_i0 = int(outro_start * SR)
    outro_len = max(1, n_samples - outro_i0)
    # G major celebratory fanfare chord + bright sparkling cascade
    fanfare_notes = [55, 67, 71, 74, 79, 83, 86, 91]
    for n_idx, nm in enumerate(fanfare_notes):
        hz = midi_to_hz(nm)
        delay = int(n_idx * 0.032 * SR)
        for k in range(delay, outro_len):
            idx = outro_i0 + k
            if idx >= n_samples:
                break
            u = (k - delay) / max(1, outro_len - delay)
            env = min(1.0, u * 24.0) * math.exp(-u * 1.9) * (0.095 if nm >= 67 else 0.18)
            s = (triangle(((k - delay) / SR) * hz) if nm < 67 else pulse(((k - delay) / SR) * hz, 0.25)) * env
            pan = 0.25 + 0.5 * (n_idx / max(1, len(fanfare_notes) - 1))
            add_stereo(buf_l, buf_r, idx, s, pan)

    # ---- SYNCHRONIZED SFX LAYER ----
    # Auto-add subtle whooshes / shutters at scene cuts if not overridden
    for idx_sc, sc in enumerate(scenes):
        t_sc = scene_starts[idx_sc]
        trans_in = sc.get("transitionIn", "")
        if idx_sc > 0:
            if trans_in == "pokeball_iris":
                synth_sfx(buf_l, buf_r, noise_table, "shutter", max(0.0, t_sc - 0.08), 1.05)
                synth_sfx(buf_l, buf_r, noise_table, "drop_boom", t_sc, 1.1)
            elif trans_in in ("flash", "white_flash"):
                synth_sfx(buf_l, buf_r, noise_table, "drop_boom", t_sc, 0.85)
            elif trans_in in ("whip_left", "whip_up", "zoom_burst"):
                synth_sfx(buf_l, buf_r, noise_table, "whoosh", max(0.0, t_sc - 0.10), 0.9)
            else:
                synth_sfx(buf_l, buf_r, noise_table, "pop", t_sc, 0.65)

        # Scene-local custom SFX list: [{"kind": "wobble", "at": 0.4, "gain": 1.0}, ...]
        for cue in sc.get("sfx", []):
            synth_sfx(
                buf_l,
                buf_r,
                noise_table,
                cue["kind"],
                t_sc + float(cue.get("at", 0.0)),
                float(cue.get("gain", 1.0)),
            )

    # Outro transition impact
    synth_sfx(buf_l, buf_r, noise_table, "shutter", max(0.0, outro_start - 0.06), 0.95)
    synth_sfx(buf_l, buf_r, noise_table, "drop_boom", outro_start, 0.85)

    # Extra global SFX cues if any
    for cue in cfg.get("sfx", []):
        synth_sfx(buf_l, buf_r, noise_table, cue["kind"], float(cue["at"]), float(cue.get("gain", 1.0)))

    # Normalize & soft-clip + crisp intro/outro fades
    peak = max(0.01, max(max(abs(x) for x in buf_l), max(abs(x) for x in buf_r)))
    gain = 0.88 / peak
    fade_in = int(0.06 * SR)
    fade_out = int(0.65 * SR)

    with wave.open(out_path, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        raw = bytearray(n_samples * 4)
        for i in range(n_samples):
            g = gain
            if i < fade_in:
                g *= i / max(1, fade_in)
            elif i > n_samples - fade_out:
                g *= (n_samples - i) / max(1, fade_out)
            lv = max(-0.98, min(0.98, math.tanh(buf_l[i] * g)))
            rv = max(-0.98, min(0.98, math.tanh(buf_r[i] * g)))
            struct.pack_into("<hh", raw, i * 4, int(lv * 32767), int(rv * 32767))
        wf.writeframes(raw)

    print(f"Wrote beat-synced BGM+SFX: {out_path} ({total_sec:.2f}s @ {bpm:.0f} BPM, drop={drop_sec:.2f}s, climax={climax_sec:.2f}s)")


if __name__ == "__main__":
    main()
