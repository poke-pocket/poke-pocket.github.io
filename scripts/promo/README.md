# Promo Video Build Kit

Reusable one-command pipeline for generating vertical (`9:16`, `1080×1920`) or landscape (`16:9`, `1920×1080`) promo videos with crisp pixel-art captions, end-card CTA, and synthesized 140 BPM chiptune BGM.

## Requirements
- macOS with `swift` (Xcode Command Line Tools)
- `ffmpeg` (`brew install ffmpeg`)
- `python3`

## Usage

```bash
CLIPS_DIR=/path/to/recorded/clips \
  npm run promo:build -- scripts/promo/vertical_en.json ./out/promo_vertical_en.mp4
```

- Edit `scripts/promo/vertical_en.json` (or copy it to `vertical_zh.json` / `landscape_en.json`) to adjust scene trim ranges, captions, accent colors, resolution (`width`/`height`), or outro CTA text.
- If `BGM_PATH` is not provided, `synth_bgm.py` automatically synthesizes a fresh stereo chiptune track.
- Every build also emits `<output>_preview.jpg` (1-fps contact sheet) for instant visual QA.
