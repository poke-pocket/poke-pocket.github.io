#!/usr/bin/env python3
"""Fetch crisp official 2D pixel-art Mega Evolution, Primal Reversion, Battle Bond,
Crowned, Ultra Burst, Legends Z-A Mega, and Gigantamax sprites (normal + shiny PNGs)
into public/sprites/pokemon/forms/.
"""
import concurrent.futures
import json
import pathlib
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "sprites" / "pokemon" / "forms"
SHINY_DIR = OUT / "shiny"
for d in (OUT, SHINY_DIR):
    d.mkdir(parents=True, exist_ok=True)

BASE = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon"

FORM_IDS = [
    # Classic Gen 6 Mega Evolutions (48)
    10033, 10034, 10035, 10036, 10037, 10038, 10039, 10040, 10041, 10042,
    10043, 10044, 10045, 10046, 10047, 10048, 10049, 10050, 10051, 10052,
    10053, 10054, 10055, 10056, 10057, 10058, 10059, 10060, 10062, 10063,
    10064, 10065, 10066, 10067, 10068, 10069, 10070, 10071, 10072, 10073,
    10074, 10075, 10076, 10079, 10087, 10088, 10089, 10090,
    # Primal Reversion, Battle Bond, Complete Zygarde, Ultra Necrozma, Crowned Zacian/Zamazenta
    10077, 10078, 10117, 10120, 10157, 10188, 10189,
    # Gigantamax Forms (Gen 8)
    10195, 10196, 10197, 10198, 10199, 10200, 10201, 10202, 10203, 10204,
    10205, 10206, 10207, 10208, 10209, 10210, 10211, 10212, 10213, 10214,
    10215, 10216, 10217, 10218, 10219, 10220, 10221, 10222, 10223, 10224,
    10225, 10226, 10227,
    # Legends Z-A Mega Forms
    10278, 10279, 10280, 10281, 10282, 10283, 10284, 10285, 10286, 10287,
    10291, 10292, 10293, 10294, 10300, 10301, 10302, 10304, 10305, 10309, 10310, 10312,
]


def fetch_one(url: str, dest: pathlib.Path) -> bool:
    if dest.exists() and dest.stat().st_size > 200:
        return True
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "poke-pocket-sprite-fetcher/1.0"})
        with urllib.request.urlopen(req, timeout=15) as resp:
            if resp.status != 200:
                return False
            data = resp.read()
            if len(data) < 200:
                return False
            dest.write_bytes(data)
            return True
    except Exception:
        return False


def download_form(fid: int) -> dict:
    has_png = fetch_one(f"{BASE}/{fid}.png", OUT / f"{fid}.png")
    has_shiny = fetch_one(f"{BASE}/shiny/{fid}.png", SHINY_DIR / f"{fid}.png")
    return {"id": fid, "png": has_png, "shiny": has_shiny}


def main():
    results = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=16) as ex:
        for res in ex.map(download_form, FORM_IDS):
            results.append(res)
    ok_png = [r["id"] for r in results if r["png"]]
    ok_shiny = [r["id"] for r in results if r["shiny"]]
    print(f"Pixel PNGs ready: normal={len(ok_png)}/{len(FORM_IDS)}, shiny={len(ok_shiny)}/{len(FORM_IDS)}")
    manifest = {str(r["id"]): {"png": r["png"], "shiny": r["shiny"]} for r in results if r["png"]}
    (OUT / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
