#!/usr/bin/env bash
set -euo pipefail

# Reusable 1-command promo video builder for POKé POCKET 3D.
# Usage:
#   bash scripts/promo/build_promo.sh [config.json] [output.mp4]
#
# Example:
#   bash scripts/promo/build_promo.sh scripts/promo/vertical_en.json ./promo_vertical_en.mp4

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONFIG_PATH="${1:-$SCRIPT_DIR/vertical_en.json}"
OUT_MP4="${2:-$SCRIPT_DIR/out/poke_pocket_promo.mp4}"
export CLIPS_DIR="${CLIPS_DIR:-$SCRIPT_DIR/clips}"
WORK_DIR="$(dirname "$OUT_MP4")/.promo_work_$(basename "$CONFIG_PATH" .json)"

mkdir -p "$(dirname "$OUT_MP4")" "$WORK_DIR/overlays"

if ! command -v ffmpeg >/dev/null 2>&1; then
  echo "Error: ffmpeg is required (brew install ffmpeg)" >&2
  exit 1
fi
if ! command -v swift >/dev/null 2>&1; then
  echo "Error: swift (macOS Xcode CLT) is required to render crisp overlays" >&2
  exit 1
fi

echo "==> [1/4] Rendering pixel-art overlays & outro from $CONFIG_PATH..."
swift "$SCRIPT_DIR/render_overlays.swift" "$CONFIG_PATH" "$WORK_DIR/overlays"

echo "==> [2/4] Preparing chiptune BGM..."
TOTAL_SEC="$(python3 -c 'import json,sys; d=json.load(open(sys.argv[1])); t=float(d.get("transition",0.18)); durs=[float(s["duration"]) for s in d["scenes"]]+[float(d["outro"]["duration"])]; print(f"{sum(durs)-t*(len(durs)-1):.2f}")' "$CONFIG_PATH")"
BGM_PATH="$(python3 -c 'import json,os,sys; d=json.load(open(sys.argv[1])); print(os.path.expandvars(d.get("bgmPath") or ""))' "$CONFIG_PATH")"
if [ -z "$BGM_PATH" ] || [ ! -f "$BGM_PATH" ]; then
  BGM_PATH="$WORK_DIR/chiptune_bgm_${TOTAL_SEC}s.wav"
  if [ ! -f "$BGM_PATH" ]; then
    python3 "$SCRIPT_DIR/synth_bgm.py" "$BGM_PATH" "$TOTAL_SEC"
  fi
fi

echo "==> [3/4] Assembling video & audio via FFmpeg..."
python3 - "$CONFIG_PATH" "$WORK_DIR/overlays" "$BGM_PATH" "$OUT_MP4" <<'PY'
import json, os, subprocess, sys

cfg_path, overlay_dir, bgm_path, out_mp4 = sys.argv[1:5]
cfg = json.load(open(cfg_path))

W = int(cfg["width"])
H = int(cfg["height"])
FPS = int(cfg.get("fps", 30))
TRANS = float(cfg.get("transition", 0.18))
scenes = cfg["scenes"]
outro = cfg["outro"]
outro_dur = float(outro["duration"])

cmd = ["ffmpeg", "-y", "-v", "warning"]
filter_parts = []
input_idx = 0

scene_labels = []
scene_durs = []

for i, sc in enumerate(scenes):
    clip_path = os.path.expandvars(sc["clip"])
    if not os.path.exists(clip_path):
        raise SystemExit(f"Missing clip file: {clip_path} (set CLIPS_DIR=/path/to/clips)")
    ov_path = os.path.join(overlay_dir, f"overlay_{sc['id']}.png")
    start = float(sc["start"])
    dur = float(sc["duration"])

    # Input: trimmed gameplay clip (+0.8s margin for sparse keyframes; exact trim in filtergraph)
    cmd += ["-ss", f"{start:.3f}", "-t", f"{dur + 0.8:.3f}", "-i", clip_path]
    v_in = input_idx
    input_idx += 1

    # Input: static PNG overlay
    cmd += ["-loop", "1", "-t", f"{dur + 0.2:.3f}", "-i", ov_path]
    ov_in = input_idx
    input_idx += 1

    fade_out_st = max(0.0, dur - 0.20)
    filter_parts.append(
        f"[{v_in}:v]setpts=PTS-STARTPTS,fps={FPS},trim=start=0:duration={dur:.3f},setpts=PTS-STARTPTS,"
        f"scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,"
        f"crop={W}:{H},setsar=1,format=rgba[bg{i}]"
    )
    filter_parts.append(
        f"[{ov_in}:v]setpts=PTS-STARTPTS,fps={FPS},trim=start=0:duration={dur:.3f},setpts=PTS-STARTPTS,"
        f"scale={W}:{H},format=rgba,"
        f"fade=t=in:st=0.05:d=0.18:alpha=1,fade=t=out:st={fade_out_st:.3f}:d=0.18:alpha=1[ov{i}]"
    )
    filter_parts.append(
        f"[bg{i}][ov{i}]overlay=0:0:shortest=1,format=yuv420p,settb=1/30000[sc{i}]"
    )
    scene_labels.append(f"sc{i}")
    scene_durs.append(dur)

# Outro card input
outro_png = os.path.join(overlay_dir, "outro.png")
cmd += ["-loop", "1", "-t", f"{outro_dur:.3f}", "-i", outro_png]
outro_in = input_idx
input_idx += 1
filter_parts.append(
    f"[{outro_in}:v]setpts=PTS-STARTPTS,fps={FPS},trim=start=0:duration={outro_dur:.3f},setpts=PTS-STARTPTS,"
    f"scale={W}:{H},setsar=1,format=yuv420p,"
    f"fade=t=out:st={max(0.0, outro_dur - 0.45):.3f}:d=0.45,settb=1/30000[sc_outro]"
)
scene_labels.append("sc_outro")
scene_durs.append(outro_dur)

# BGM input (looped so it always covers full video)
cmd += ["-stream_loop", "-1", "-i", bgm_path]
bgm_in = input_idx
input_idx += 1

# Chain xfade transitions cleanly
prev = scene_labels[0]
acc_dur = scene_durs[0]
for i in range(1, len(scene_labels)):
    nxt = scene_labels[i]
    offset = max(0.0, acc_dur - TRANS)
    out_lbl = f"xf{i}"
    t_kind = "fade" if i == len(scene_labels) - 1 else "smoothleft"
    # Keep crisp fade/dissolve transitions so pixel HUD never smears awkwardly
    t_kind = "fade"
    filter_parts.append(
        f"[{prev}][{nxt}]xfade=transition={t_kind}:duration={TRANS:.3f}:offset={offset:.3f}[{out_lbl}]"
    )
    prev = out_lbl
    acc_dur = offset + scene_durs[i]

total_dur = acc_dur
fade_audio_st = max(0.0, total_dur - 1.1)
filter_parts.append(
    f"[{bgm_in}:a]atrim=0:{total_dur:.3f},asetpts=PTS-STARTPTS,"
    f"volume=0.52,afade=t=in:st=0:d=0.35,afade=t=out:st={fade_audio_st:.3f}:d=1.05[aud]"
)

filter_complex = ";\n".join(filter_parts)
cmd += [
    "-filter_complex", filter_complex,
    "-map", f"[{prev}]",
    "-map", "[aud]",
    "-c:v", "libx264",
    "-preset", "medium",
    "-crf", "18",
    "-pix_fmt", "yuv420p",
    "-c:a", "aac",
    "-b:a", "192k",
    "-movflags", "+faststart",
    "-shortest",
    out_mp4,
]

print(f"Total expected duration: {total_dur:.2f}s ({W}x{H} @ {FPS}fps)")
subprocess.run(cmd, check=True)
PY

echo "==> [4/4] Generating verification contact sheet..."
PREVIEW_JPG="${OUT_MP4%.mp4}_preview.jpg"
ffmpeg -y -v error -i "$OUT_MP4" -vf "fps=1,scale=180:320,tile=7x4" -frames:v 1 "$PREVIEW_JPG"
ls -lh "$OUT_MP4" "$PREVIEW_JPG"
echo "Done! Video: $OUT_MP4"
