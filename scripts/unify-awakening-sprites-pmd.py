#!/usr/bin/env python3
"""Unify all 110 awakening form sprites in public/sprites/pokemon/forms/ (+ shiny/)
to match the repo's authentic 44x44 PMDCollab pixel-art style:
  1. Uses authentic hand-drawn PMDCollab SpriteCollab sprites wherever available (~50+ Mega/Primal/G-Max forms).
  2. Converts remaining 96x96 PokéAPI form sprites cleanly into crisp 44x44 PMD pixel art
     (mode/majority downsampling, binary alpha, crisp 1px dark PMD outline, vibrant GBA palette).
"""
from __future__ import annotations

import concurrent.futures
import json
import math
import pathlib
import re
import shutil
import struct
import subprocess
import urllib.request
import xml.etree.ElementTree as ET
import zlib

ROOT = pathlib.Path(__file__).resolve().parents[1]
FORMS_DIR = ROOT / "public" / "sprites" / "pokemon" / "forms"
SHINY_DIR = FORMS_DIR / "shiny"
BACKUP_DIR = pathlib.Path("/tmp/poke_pocket_forms_orig_96")
TRACKER_CACHE = pathlib.Path("/tmp/pmd_tracker.json")
PMD_RAW = "https://raw.githubusercontent.com/PMDCollab/SpriteCollab/master"
TARGET_SIZE = 44


def write_png_rgba(path: pathlib.Path, w: int, h: int, rgba: bytes) -> None:
    def chunk(tag: bytes, data: bytes) -> bytes:
        return (
            struct.pack(">I", len(data))
            + tag
            + data
            + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
        )

    raw_rows = bytearray()
    stride = w * 4
    for y in range(h):
        raw_rows.append(0)
        raw_rows.extend(rgba[y * stride : (y + 1) * stride])

    ihdr = struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0)
    png = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", ihdr)
        + chunk(b"IDAT", zlib.compress(bytes(raw_rows), 9))
        + chunk(b"IEND", b"")
    )
    path.write_bytes(png)


def decode_png_rgba(png_bytes: bytes) -> tuple[int, int, bytearray]:
    # Read width/height from IHDR header directly
    if png_bytes[:8] != b"\x89PNG\r\n\x1a\n":
        raise ValueError("Invalid PNG header")
    w, h = struct.unpack(">II", png_bytes[16:24])
    proc = subprocess.run(
        ["ffmpeg", "-v", "error", "-f", "image2pipe", "-vcodec", "png", "-i", "pipe:0", "-f", "rawvideo", "-pix_fmt", "rgba", "pipe:1"],
        input=png_bytes,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        check=True,
    )
    return w, h, bytearray(proc.stdout)


def fetch_bytes(url: str) -> bytes | None:
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "poke-pocket-pmd-unifier/1.0"})
        with urllib.request.urlopen(req, timeout=15) as resp:
            if resp.status != 200:
                return None
            return resp.read()
    except Exception:
        return None


def crop_rgba(w: int, h: int, rgba: bytearray, x0: int, y0: int, cw: int, ch: int) -> bytearray:
    out = bytearray(cw * ch * 4)
    for y in range(ch):
        sy = y0 + y
        if sy < 0 or sy >= h:
            continue
        for x in range(cw):
            sx = x0 + x
            if sx < 0 or sx >= w:
                continue
            si = (sy * w + sx) * 4
            di = (y * cw + x) * 4
            out[di : di + 4] = rgba[si : si + 4]
    return out


def find_bbox(w: int, h: int, rgba: bytearray, alpha_min: int = 32) -> tuple[int, int, int, int] | None:
    min_x, min_y, max_x, max_y = w, h, -1, -1
    for y in range(h):
        row = y * w * 4
        for x in range(w):
            if rgba[row + x * 4 + 3] >= alpha_min:
                if x < min_x:
                    min_x = x
                if x > max_x:
                    max_x = x
                if y < min_y:
                    min_y = y
                if y > max_y:
                    max_y = y
    if max_x < min_x or max_y < min_y:
        return None
    return min_x, min_y, max_x + 1, max_y + 1


def fit_pmd_frame_to_44(w: int, h: int, rgba: bytearray) -> bytes:
    """Center an authentic PMDCollab frame cleanly onto 44x44 (bottom-aligned, crisp nearest if > 42px)."""
    bbox = find_bbox(w, h, rgba, 32)
    if not bbox:
        return bytes(TARGET_SIZE * TARGET_SIZE * 4)
    x0, y0, x1, y1 = bbox
    bw, bh = x1 - x0, y1 - y0
    cropped = crop_rgba(w, h, rgba, x0, y0, bw, bh)

    # Fit inside 40x40 (leaving 2px margin just like public/sprites/pokemon/131.png & 6.png!)
    max_dim = 40
    scale = min(1.0, max_dim / max(bw, bh))
    nw = max(1, int(round(bw * scale)))
    nh = max(1, int(round(bh * scale)))

    out = bytearray(TARGET_SIZE * TARGET_SIZE * 4)
    ox = (TARGET_SIZE - nw) // 2
    oy = TARGET_SIZE - 2 - nh  # bottom-anchored like all 44x44 PMD sprites!
    oy = max(1, min(TARGET_SIZE - nh - 1, oy))

    for dy in range(nh):
        sy = min(bh - 1, int((dy + 0.5) / scale))
        for dx in range(nw):
            sx = min(bw - 1, int((dx + 0.5) / scale))
            si = (sy * bw + sx) * 4
            if cropped[si + 3] < 64:
                continue
            di = ((oy + dy) * TARGET_SIZE + (ox + dx)) * 4
            out[di] = cropped[si]
            out[di + 1] = cropped[si + 1]
            out[di + 2] = cropped[si + 2]
            out[di + 3] = 255
    return bytes(out)


def boost_retro_rgb(r: int, g: int, b: int) -> tuple[int, int, int]:
    # Gentle saturation lift + crisp 6-bit-per-channel GBA color snapping for cohesive PMD punch
    avg = (r + g + b) / 3.0
    sat = 1.12
    nr = int(max(0, min(255, round(avg + (r - avg) * sat))))
    ng = int(max(0, min(255, round(avg + (g - avg) * sat))))
    nb = int(max(0, min(255, round(avg + (b - avg) * sat))))
    # Snap lightly to 24 steps per channel so smooth gradients become clean retro pixel ramps
    nr = int(round(nr / 11.0) * 11)
    ng = int(round(ng / 11.0) * 11)
    nb = int(round(nb / 11.0) * 11)
    return min(255, nr), min(255, ng), min(255, nb)


def stylize_96_to_pmd44(w: int, h: int, rgba: bytearray) -> bytes:
    """Convert a 96x96 PokeAPI/Smogon sprite into crisp 44x44 PMDCollab pixel art:
    - Tight bbox crop -> mode/majority area downsample into 38x38 inside 44x44
    - Strict binary alpha (zero soft anti-aliased fringe)
    - Authentic 1px PMD dark-ink silhouette outline around the body!
    """
    bbox = find_bbox(w, h, rgba, 80)
    if not bbox:
        return bytes(TARGET_SIZE * TARGET_SIZE * 4)
    x0, y0, x1, y1 = bbox
    bw, bh = x1 - x0, y1 - y0
    cropped = crop_rgba(w, h, rgba, x0, y0, bw, bh)

    # Leave 1px outline + 2px breathing room -> fit content inside 38x38!
    max_dim = 38
    scale = min(1.0, max_dim / max(bw, bh))
    nw = max(1, int(round(bw * scale)))
    nh = max(1, int(round(bh * scale)))

    ox = (TARGET_SIZE - nw) // 2
    oy = TARGET_SIZE - 3 - nh
    oy = max(2, min(TARGET_SIZE - nh - 2, oy))

    body = bytearray(TARGET_SIZE * TARGET_SIZE * 4)

    for dy in range(nh):
        sy0 = max(0, int(math.floor(dy / scale)))
        sy1 = min(bh, max(sy0 + 1, int(math.ceil((dy + 1) / scale))))
        for dx in range(nw):
            sx0 = max(0, int(math.floor(dx / scale)))
            sx1 = min(bw, max(sx0 + 1, int(math.ceil((dx + 1) / scale))))
            opaque = []
            total = 0
            for sy in range(sy0, sy1):
                for sx in range(sx0, sx1):
                    total += 1
                    si = (sy * bw + sx) * 4
                    a = cropped[si + 3]
                    if a >= 100:
                        opaque.append((cropped[si], cropped[si + 1], cropped[si + 2]))
            # Coverage threshold preserves delicate accents (horns, eyes, aurora rings) while dropping edge fluff
            if not opaque or len(opaque) < max(1, int(total * 0.34)):
                continue

            # Pick the most representative vibrant interior pixel (preferring non-dark fill over thin dark lines
            # when mixed, so the body stays bright & clean before we stamp the crisp 1px PMD outline!)
            non_dark = [c for c in opaque if (c[0] + c[1] + c[2]) > 95]
            pool = non_dark if len(non_dark) >= len(opaque) * 0.45 else opaque
            # Bucketed mode selection (prevents muddy gray averaging!)
            buckets: dict[tuple[int, int, int], list[tuple[int, int, int]]] = {}
            for c in pool:
                key = (c[0] >> 4, c[1] >> 4, c[2] >> 4)
                buckets.setdefault(key, []).append(c)
            best_group = max(buckets.values(), key=len)
            mr = sum(c[0] for c in best_group) // len(best_group)
            mg = sum(c[1] for c in best_group) // len(best_group)
            mb = sum(c[2] for c in best_group) // len(best_group)
            rr, gg, bb = boost_retro_rgb(mr, mg, mb)

            di = ((oy + dy) * TARGET_SIZE + (ox + dx)) * 4
            body[di] = rr
            body[di + 1] = gg
            body[di + 2] = bb
            body[di + 3] = 255

    # Remove single isolated 1px orphan specks
    cleaned = bytearray(body)
    for y in range(1, TARGET_SIZE - 1):
        for x in range(1, TARGET_SIZE - 1):
            di = (y * TARGET_SIZE + x) * 4
            if body[di + 3] == 0:
                continue
            nb = 0
            for ddx, ddy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                if body[((y + ddy) * TARGET_SIZE + (x + ddx)) * 4 + 3] > 0:
                    nb += 1
            if nb == 0:
                cleaned[di + 3] = 0

    # Stamp crisp 1px 4-connected PMD dark-ink silhouette outline around the sprite!
    out = bytearray(cleaned)
    for y in range(TARGET_SIZE):
        for x in range(TARGET_SIZE):
            di = (y * TARGET_SIZE + x) * 4
            if cleaned[di + 3] > 0:
                continue
            adj_cols = []
            for ddx, ddy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                nx, ny = x + ddx, y + ddy
                if 0 <= nx < TARGET_SIZE and 0 <= ny < TARGET_SIZE:
                    ni = (ny * TARGET_SIZE + nx) * 4
                    if cleaned[ni + 3] > 0:
                        adj_cols.append((cleaned[ni], cleaned[ni + 1], cleaned[ni + 2]))
            if adj_cols:
                # Authentic PMD dark charcoal-indigo outline (slightly tinted by neighbor so glowing accents stay crisp)
                ar = sum(c[0] for c in adj_cols) // len(adj_cols)
                ag = sum(c[1] for c in adj_cols) // len(adj_cols)
                ab = sum(c[2] for c in adj_cols) // len(adj_cols)
                out[di] = max(12, int(ar * 0.14))
                out[di + 1] = max(10, int(ag * 0.14))
                out[di + 2] = max(20, int(ab * 0.18))
                out[di + 3] = 255

    return bytes(out)


def parse_forms_from_ts() -> list[dict]:
    ts_text = (ROOT / "src" / "data" / "awakeningForms.ts").read_text(encoding="utf-8")
    forms = []
    pat = re.compile(
        r"makeForm\(\{\s*formKey:\s*'([^']+)',\s*kind:\s*'([^']+)',\s*spriteId:\s*(\d+),[^}]*en:\s*'([^']+)'"
    )
    for m in pat.finditer(ts_text):
        forms.append({"formKey": m.group(1), "kind": m.group(2), "spriteId": int(m.group(3)), "en": m.group(4)})
    return forms


def match_pmd_path(form: dict, tracker: dict) -> tuple[str | None, str | None]:
    """Find (normal_rel_path, shiny_rel_path) in PMDCollab SpriteCollab if a real PMD sprite exists."""
    fk = form["formKey"].lower()
    en = form["en"].lower()

    # Determine base Pokémon English name & expected PMD subgroup name keywords
    want_sub = ""
    base_name = ""
    if fk.endswith("_mega_x"):
        base_name = fk[: -len("_mega_x")]
        want_sub = "mega_x"
    elif fk.endswith("_mega_y"):
        base_name = fk[: -len("_mega_y")]
        want_sub = "mega_y"
    elif fk.endswith("_mega_z"):
        base_name = fk[: -len("_mega_z")]
        want_sub = "mega_z"
    elif fk.endswith("_mega"):
        base_name = fk[: -len("_mega")]
        want_sub = "mega"
    elif fk.endswith("_primal"):
        base_name = fk[: -len("_primal")]
        want_sub = "primal"
    elif fk.endswith("_gmax"):
        base_name = fk[: -len("_gmax")]
        if base_name.startswith("urshifu"):
            base_name = "urshifu"
        want_sub = "gigantamax"
    elif fk == "greninja_ash":
        base_name, want_sub = "greninja", "ash"
    elif fk == "zygarde_complete":
        base_name, want_sub = "zygarde", "complete"
    elif fk == "necrozma_ultra":
        base_name, want_sub = "necrozma", "ultra"
    elif fk.endswith("_crowned"):
        base_name = fk[: -len("_crowned")]
        want_sub = "crowned"

    if not base_name:
        return None, None

    # Locate matching dex entry in tracker.json
    dex_id = None
    entry = None
    for k, v in tracker.items():
        if (v.get("name") or "").lower().replace("-", "").replace(" ", "") == base_name.replace("_", ""):
            dex_id = k
            entry = v
            break
    if not dex_id or not entry:
        return None, None

    for sk, sub in (entry.get("subgroups") or {}).items():
        sn = (sub.get("name") or "").lower().replace(" ", "_")
        if sn == want_sub or (want_sub == "crowned" and "crowned" in sn):
            has_normal = bool((sub.get("sprite_credit") or {}).get("primary"))
            shiny_sub = (sub.get("subgroups") or {}).get("0001") or {}
            has_shiny = bool((shiny_sub.get("sprite_credit") or {}).get("primary"))
            # Also check nested 0000/0001 shiny convention in SpriteCollab
            shiny_rel = None
            if has_shiny:
                shiny_rel = f"{dex_id}/{sk}/0001"
            else:
                nest0 = (sub.get("subgroups") or {}).get("0000") or {}
                nest_sh = (nest0.get("subgroups") or {}).get("0001") or {}
                if (nest_sh.get("sprite_credit") or {}).get("primary"):
                    shiny_rel = f"{dex_id}/{sk}/0000/0001"
            if has_normal:
                return f"{dex_id}/{sk}", shiny_rel
    return None, None


def fetch_pmd_frame_44(rel_path: str) -> bytes | None:
    xml_bytes = fetch_bytes(f"{PMD_RAW}/sprite/{rel_path}/AnimData.xml")
    if not xml_bytes:
        return None
    try:
        root = ET.fromstring(xml_bytes)
    except Exception:
        return None

    # Prefer Idle, fallback Walk
    anims = {}
    for anim in root.findall("./Anims/Anim"):
        name_el = anim.find("Name")
        fw_el = anim.find("FrameWidth")
        fh_el = anim.find("FrameHeight")
        if name_el is not None and fw_el is not None and fh_el is not None:
            anims[name_el.text.strip()] = (int(fw_el.text), int(fh_el.text))

    for pick_name in ("Idle", "Walk"):
        if pick_name not in anims:
            continue
        fw, fh = anims[pick_name]
        sheet = fetch_bytes(f"{PMD_RAW}/sprite/{rel_path}/{pick_name}-Anim.png")
        if not sheet:
            continue
        sw, sh, rgba = decode_png_rgba(sheet)
        # Row 0 = front-facing South (0°); Col 0 = first neutral frame!
        frame = crop_rgba(sw, sh, rgba, 0, 0, min(fw, sw), min(fh, sh))
        return fit_pmd_frame_to_44(min(fw, sw), min(fh, sh), frame)
    return None


def main() -> None:
    if not TRACKER_CACHE.exists():
        data = fetch_bytes(f"{PMD_RAW}/tracker.json")
        if not data:
            raise RuntimeError("Failed to download PMDCollab tracker.json")
        TRACKER_CACHE.write_bytes(data)
    tracker = json.loads(TRACKER_CACHE.read_text(encoding="utf-8"))

    # Back up original 96x96 sprites once so repeated runs always start from clean 96x96 originals!
    if not BACKUP_DIR.exists():
        shutil.copytree(FORMS_DIR, BACKUP_DIR)

    forms = parse_forms_from_ts()
    print(f"Found {len(forms)} awakening forms in awakeningForms.ts")

    def process_one(form: dict) -> tuple[int, str, str]:
        fid = form["spriteId"]
        norm_src = BACKUP_DIR / f"{fid}.png"
        shiny_src = BACKUP_DIR / "shiny" / f"{fid}.png"
        norm_dst = FORMS_DIR / f"{fid}.png"
        shiny_dst = SHINY_DIR / f"{fid}.png"

        pmd_norm_rel, pmd_shiny_rel = match_pmd_path(form, tracker)
        norm_mode = "stylized44"
        shiny_mode = "stylized44"

        pmd_norm = fetch_pmd_frame_44(pmd_norm_rel) if pmd_norm_rel else None
        if pmd_norm:
            norm_dst.write_bytes(write_png_bytes(TARGET_SIZE, TARGET_SIZE, pmd_norm))
            norm_mode = f"pmd({pmd_norm_rel})"
        elif norm_src.exists():
            w, h, rgba = decode_png_rgba(norm_src.read_bytes())
            out_rgba = stylize_96_to_pmd44(w, h, rgba)
            write_png_rgba(norm_dst, TARGET_SIZE, TARGET_SIZE, out_rgba)

        pmd_shiny = fetch_pmd_frame_44(pmd_shiny_rel) if pmd_shiny_rel else None
        if pmd_shiny:
            shiny_dst.write_bytes(write_png_bytes(TARGET_SIZE, TARGET_SIZE, pmd_shiny))
            shiny_mode = f"pmd({pmd_shiny_rel})"
        elif shiny_src.exists():
            w, h, rgba = decode_png_rgba(shiny_src.read_bytes())
            out_rgba = stylize_96_to_pmd44(w, h, rgba)
            write_png_rgba(shiny_dst, TARGET_SIZE, TARGET_SIZE, out_rgba)

        return fid, norm_mode, shiny_mode

    pmd_norm_cnt = 0
    pmd_shiny_cnt = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=12) as ex:
        for fid, nm, sm in ex.map(process_one, forms):
            if nm.startswith("pmd("):
                pmd_norm_cnt += 1
            if sm.startswith("pmd("):
                pmd_shiny_cnt += 1
    print(f"Done! All {len(forms)} forms unified to 44x44 PMD pixel style (authentic PMDCollab: normal={pmd_norm_cnt}, shiny={pmd_shiny_cnt}; crisp 44x44 PMD-stylized fallback: normal={len(forms)-pmd_norm_cnt}).")


def write_png_bytes(w: int, h: int, rgba: bytes) -> bytes:
    def chunk(tag: bytes, data: bytes) -> bytes:
        return (
            struct.pack(">I", len(data))
            + tag
            + data
            + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
        )

    raw_rows = bytearray()
    stride = w * 4
    for y in range(h):
        raw_rows.append(0)
        raw_rows.extend(rgba[y * stride : (y + 1) * stride])

    ihdr = struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0)
    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", ihdr)
        + chunk(b"IDAT", zlib.compress(bytes(raw_rows), 9))
        + chunk(b"IEND", b"")
    )


if __name__ == "__main__":
    main()
