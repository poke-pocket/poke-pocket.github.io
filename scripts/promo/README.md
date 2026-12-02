# Promo Video Build Kit

Reusable one-command kinetic promo pipeline for generating vertical (`9:16`, `1080×1920`) and landscape (`16:9`, `1920×1080`) showcase videos in English (`en`), Simplified Chinese (`zh`), and Japanese (`ja`), with 140 BPM beat-synced chiptune BGM + synchronized game SFX, Poké Ball iris shutter transitions, dynamic zoom/shake, and animated Outro cards.

## Requirements
- macOS with `swiftc` (Xcode Command Line Tools)
- `ffmpeg` (`brew install ffmpeg`)
- `python3`

## Usage (V2 Kinetic Engine)

```bash
# Vertical 9:16 (TikTok / Reels / Shorts / Xiaohongshu)
CLIPS_DIR=/path/to/clips bash scripts/promo/build_promo_v2.sh scripts/promo/vertical_v2_en.json ./out/promo_vertical_en.mp4
CLIPS_DIR=/path/to/clips bash scripts/promo/build_promo_v2.sh scripts/promo/vertical_v2_zh.json ./out/promo_vertical_zh.mp4
CLIPS_DIR=/path/to/clips bash scripts/promo/build_promo_v2.sh scripts/promo/vertical_v2_ja.json ./out/promo_vertical_ja.mp4

# Landscape 16:9 (YouTube / Bilibili / X / GitHub)
CLIPS_DIR=/path/to/clips bash scripts/promo/build_promo_v2.sh scripts/promo/landscape_v2_en.json ./out/promo_landscape_en.mp4
CLIPS_DIR=/path/to/clips bash scripts/promo/build_promo_v2.sh scripts/promo/landscape_v2_zh.json ./out/promo_landscape_zh.mp4
CLIPS_DIR=/path/to/clips bash scripts/promo/build_promo_v2.sh scripts/promo/landscape_v2_ja.json ./out/promo_landscape_ja.mp4
```

- `render_motion.swift` compiles automatically with `swiftc -O` and renders per-frame 16-core RGBA kinetic captions, anime speed-lines, Poké Ball shutter / flash / whip transitions, and the animated Outro card.
- `synth_bgm_v2.py` synthesizes a 4-act 140 BPM chiptune score (+2 semitone key-lift climax) mixed with sample-accurate SFX cues (`gb_boot`, `drop_boom`, `shutter`, `zap`, `levelup`, `wobble`, `gotcha`, `soar`).
- Every build automatically emits `<output>_preview.jpg` (1-fps contact sheet) for instant visual QA.
