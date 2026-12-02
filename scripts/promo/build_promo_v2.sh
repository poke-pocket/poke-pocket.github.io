#!/usr/bin/env bash
set -euo pipefail

# Kinetic beat-synced promo video builder V2 for POKé POCKET 3D.
# Supports:
#   - 16-core Swift per-frame kinetic motion graphics, Poké Ball iris shutter,
#     anime speed-lines, impact flashes, and animated Outro card
#   - Per-scene speed ramps, dynamic punch-in zoom, impact micro-shake & color pop
#   - 4-act beat-synced chiptune BGM + synchronized SFX cues
#
# Usage:
#   CLIPS_DIR=/path/to/clips bash scripts/promo/build_promo_v2.sh <config.json> <output.mp4>

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONFIG_PATH="${1:?Usage: build_promo_v2.sh <config.json> <output.mp4>}"
OUT_MP4="${2:?Usage: build_promo_v2.sh <config.json> <output.mp4>}"
export CLIPS_DIR="${CLIPS_DIR:-$SCRIPT_DIR/clips}"
WORK_DIR="$(dirname "$OUT_MP4")/.promo_v2_$(basename "$CONFIG_PATH" .json)"
mkdir -p "$(dirname "$OUT_MP4")" "$WORK_DIR"

BIN_PATH="/tmp/poke_pocket_render_motion_bin"
SRC_PATH="$SCRIPT_DIR/render_motion.swift"

if [ ! -x "$BIN_PATH" ] || [ "$SRC_PATH" -nt "$BIN_PATH" ]; then
  echo "==> [0/4] Compiling Swift kinetic renderer (-O)..."
  swiftc -O -swift-version 5 -framework Cocoa "$SRC_PATH" -o "$BIN_PATH"
fi

echo "==> [1/4] Synthesizing beat-synced BGM + SFX..."
BGM_WAV="$WORK_DIR/bgm_sfx.wav"
python3 "$SCRIPT_DIR/synth_bgm_v2.py" "$CONFIG_PATH" "$BGM_WAV"

echo "==> [2/4] Rendering 30fps kinetic overlay & transition track..."
OV_MOV="$WORK_DIR/overlay_track.mov"
read -r VID_W VID_H VID_FPS < <(python3 -c 'import json,sys; d=json.load(open(sys.argv[1])); print(d["width"], d["height"], d.get("fps", 30))' "$CONFIG_PATH")
"$BIN_PATH" "$CONFIG_PATH" | ffmpeg -y -v warning \
  -f rawvideo -pix_fmt rgba -s "${VID_W}x${VID_H}" -r "$VID_FPS" -i pipe:0 \
  -c:v utvideo -pix_fmt rgba "$OV_MOV"

echo "==> [3/4] Compositing dynamic camera gameplay + kinetic overlays + audio..."
python3 - "$CONFIG_PATH" "$OV_MOV" "$BGM_WAV" "$OUT_MP4" <<'PY'
import json, os, subprocess, sys

cfg_path, ov_mov, bgm_wav, out_mp4 = sys.argv[1:5]
cfg = json.load(open(cfg_path))

W = int(cfg["width"])
H = int(cfg["height"])
FPS = int(cfg.get("fps", 30))
scenes = cfg["scenes"]
outro_dur = float(cfg["outro"]["duration"])

cmd = ["ffmpeg", "-y", "-v", "warning"]
filter_parts = []
concat_labels = []
input_idx = 0

total_gameplay_dur = 0.0

for i, sc in enumerate(scenes):
    clip_path = os.path.expandvars(sc["clip"])
    if not os.path.exists(clip_path):
        raise SystemExit(f"Missing clip file: {clip_path} (set CLIPS_DIR=...)")

    start = float(sc["start"])
    dur = float(sc["duration"])
    speed = float(sc.get("speed", 1.0))
    z0 = float(sc.get("zoomStart", 1.0))
    z1 = float(sc.get("zoomEnd", z0))
    shake_at = sc.get("shakeAt", None)
    shake_dur = float(sc.get("shakeDur", 0.35))
    shake_amp = float(sc.get("shakeAmp", 0.0))

    # Add small scale margin whenever camera shake is enabled so crop never hits edge
    if shake_amp > 0:
        margin = max(0.03, (shake_amp * 2.4) / min(W, H))
        z0 = max(z0, 1.0 + margin)
        z1 = max(z1, 1.0 + margin)

    # Read enough source footage to cover speed-ramped duration (+1.0s keyframe cushion)
    src_needed = dur * speed + 1.0
    cmd += ["-ss", f"{start:.3f}", "-t", f"{src_needed:.3f}", "-i", clip_path]
    v_in = input_idx
    input_idx += 1

    # Step 1: exact speed ramp & trim to exact beat duration at target FPS
    pts_expr = f"(PTS-STARTPTS)/{speed:.4f}" if abs(speed - 1.0) > 1e-4 else "PTS-STARTPTS"
    chain = [
        f"setpts={pts_expr}",
        f"fps={FPS}",
        f"trim=start=0:duration={dur:.4f}",
        "setpts=PTS-STARTPTS",
        # Normalize base to exact WxH cover first so zoom/shake math is identical for every clip
        f"scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos",
        f"crop={W}:{H}",
        "setsar=1",
        # Crisp, vibrant Nintendo-Direct-style color pop
        "eq=contrast=1.05:saturation=1.13:brightness=0.01",
    ]

    # Step 2: Smooth dynamic punch-in / pull-out zoom + optional impact micro-shake!
    needs_zoom = abs(z0 - 1.0) > 1e-4 or abs(z1 - 1.0) > 1e-4
    needs_shake = shake_at is not None and shake_amp > 0.0
    if needs_zoom or needs_shake:
        if abs(z1 - z0) > 1e-4:
            z_expr = f"({z0:.4f}+({z1 - z0:.4f})*min(1,t/{dur:.4f}))"
            chain.append(f"scale=w='trunc({W}*{z_expr}/2)*2':h='trunc({H}*{z_expr}/2)*2':eval=frame:flags=bilinear")
        else:
            sw = int(round(W * z0 / 2.0)) * 2
            sh = int(round(H * z0 / 2.0)) * 2
            chain.append(f"scale={sw}:{sh}:flags=lanczos")

        if needs_shake:
            sa = float(shake_at)
            sd = max(0.05, shake_dur)
            sb = sa + sd
            sx = f"if(between(t,{sa:.3f},{sb:.3f}),{shake_amp:.1f}*sin((t-{sa:.3f})*98)*exp(-(t-{sa:.3f})*7.5),0)"
            sy = f"if(between(t,{sa:.3f},{sb:.3f}),{shake_amp * 0.85:.1f}*cos((t-{sa:.3f})*114)*exp(-(t-{sa:.3f})*7.5),0)"
            chain.append(f"crop={W}:{H}:'max(0,min(iw-{W},(iw-{W})/2+{sx}))':'max(0,min(ih-{H},(ih-{H})/2+{sy}))'")
        else:
            chain.append(f"crop={W}:{H}:(iw-{W})/2:(ih-{H})/2")

    chain.append("setsar=1")
    chain.append("format=yuv420p")
    filter_parts.append(f"[{v_in}:v]" + ",".join(chain) + f"[sc{i}]")
    concat_labels.append(f"[sc{i}]")
    total_gameplay_dur += dur

# Solid navy base behind the full-screen animated Outro card
filter_parts.append(f"color=c=#0a0f22:s={W}x{H}:r={FPS}:d={outro_dur:.4f},format=yuv420p[outro_bg]")
concat_labels.append("[outro_bg]")

# Concatenate all dynamic gameplay scenes + outro backdrop
n_concat = len(concat_labels)
filter_parts.append(f"{''.join(concat_labels)}concat=n={n_concat}:v=1:a=0[base_v]")

# Overlay input (kinetic graphics + Poké Ball iris transitions + animated outro)
cmd += ["-i", ov_mov]
ov_in = input_idx
input_idx += 1

# Audio input (beat-synced BGM + SFX)
cmd += ["-i", bgm_wav]
aud_in = input_idx
input_idx += 1

total_dur = total_gameplay_dur + outro_dur

# Composite RGBA overlay track directly on top of base video
filter_parts.append(f"[base_v][{ov_in}:v]overlay=0:0:shortest=1:format=auto,format=yuv420p[vout]")
filter_parts.append(f"[{aud_in}:a]atrim=0:{total_dur:.4f},asetpts=PTS-STARTPTS,volume=0.88[aout]")

cmd += [
    "-filter_complex", ";\n".join(filter_parts),
    "-map", "[vout]",
    "-map", "[aout]",
    "-c:v", "libx264",
    "-preset", "medium",
    "-crf", "17",
    "-pix_fmt", "yuv420p",
    "-c:a", "aac",
    "-b:a", "192k",
    "-movflags", "+faststart",
    "-t", f"{total_dur:.4f}",
    out_mp4,
]

print(f"Total expected duration: {total_dur:.2f}s ({W}x{H} @ {FPS}fps, {len(scenes)} kinetic scenes + animated outro)")
subprocess.run(cmd, check=True)
PY

echo "==> [4/4] Generating verification contact sheet..."
PREVIEW_JPG="${OUT_MP4%.mp4}_preview.jpg"
if [ "$VID_W" -gt "$VID_H" ]; then
  ffmpeg -y -v error -i "$OUT_MP4" -vf "fps=1,scale=320:180,tile=5x6" -frames:v 1 "$PREVIEW_JPG"
else
  ffmpeg -y -v error -i "$OUT_MP4" -vf "fps=1,scale=180:320,tile=7x4" -frames:v 1 "$PREVIEW_JPG"
fi
ls -lh "$OUT_MP4" "$PREVIEW_JPG"
echo "Done! Video: $OUT_MP4"
