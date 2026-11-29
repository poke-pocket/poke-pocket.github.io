#!/usr/bin/env python3
"""
Generates:
  1. src/data/nationalMovesCatalog.ts — ALL 865 distinct official main-series Pokémon moves (Gen 1–Gen 9)
     with official Simplified Chinese names & descriptions, 18-type metadata, Physical/Special/Status classes,
     ailments, drain/heal/crit/priority/multi-hit flags, and compiled 3D combat archetypes.
  2. src/data/nationalMoveLearnsets.ts — Ultra-compact base64 delta-varint official learnset table
     for all 1,025 National Dex Pokémon species (deduplicated across Gen 1–Gen 9 + signature Z/special moves).

Usage:
  python3 scripts/generate-national-moves.py <pokeapi_csv_dir>
"""
import base64
import csv
import json
import os
import sys

CSV_DIR = (
    sys.argv[1]
    if len(sys.argv) > 1
    else "/Users/yijie/.gemini/antigravity/brain/10691944-86f6-461f-8240-b584f8ca6b53/scratch/pokeapi"
)
REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Exact 1-to-1 mapping from PokeAPI identifier -> existing handcrafted SurvivorSkillId (preserved at indices 0..43!)
LEGACY_IDENT_TO_ID = {
    "thunderbolt": "thunderbolt",
    "flame-burst": "fireball",
    "razor-leaf": "razor_leaf",
    "water-pulse": "water_pulse",
    "shadow-ball": "shadow_star",
    "dragon-pulse": "dragon_pulse",
    "swift": "swift_volley",
    "heal-bell": "heal_bell",
    "ice-beam": "ice_beam",
    "aura-sphere": "aura_sphere",
    "sacred-fire": "sacred_fire",
    "earthquake": "earthquake",
    "psychic": "psychic_nova",
    "moonblast": "moonblast",
    "night-slash": "dark_ruin",
    "solar-beam": "solar_beam",
    "flamethrower": "flamethrower",
    "hydro-pump": "hydro_pump",
    "blizzard": "blizzard",
    "iron-defense": "iron_defense",
    "giga-drain": "giga_drain",
    "draco-meteor": "draco_meteor",
    "sludge-bomb": "sludge_bomb",
    "stone-edge": "stone_edge",
    "flash-cannon": "flash_cannon",
    "brave-bird": "brave_bird",
    "dazzling-gleam": "dazzling_gleam",
    "volt-tackle": "volt_tackle",
    "close-combat": "close_combat",
    "bug-buzz": "bug_buzz",
    "hyper-beam": "hyper_beam",
    "protect": "protect_barrier",
    "thunder-wave": "thunder_wave",
    "tailwind": "tailwind",
    "swords-dance": "swords_dance",
    "calm-mind": "calm_mind",
    "will-o-wisp": "will_o_wisp",
    "synthesis": "synthesis",
    "aqua-ring": "aqua_ring",
    "reflect": "reflect_screen",
    "sleep-powder": "sleep_powder",
    "helping-hand": "helping_hand",
    "dragon-dance": "dragon_dance",
    "follow-me": "follow_me",
}

LEGACY_ORDER = [
    "thunderbolt", "fireball", "razor_leaf", "water_pulse", "shadow_star", "dragon_pulse",
    "swift_volley", "heal_bell", "ice_beam", "aura_sphere", "sacred_fire", "earthquake",
    "psychic_nova", "moonblast", "dark_ruin", "solar_beam", "flamethrower", "hydro_pump",
    "blizzard", "iron_defense", "giga_drain", "draco_meteor", "sludge_bomb", "stone_edge",
    "flash_cannon", "brave_bird", "dazzling_gleam", "volt_tackle", "close_combat", "bug_buzz",
    "hyper_beam", "protect_barrier", "thunder_wave", "tailwind", "swords_dance", "calm_mind",
    "will_o_wisp", "synthesis", "aqua_ring", "reflect_screen", "sleep_powder", "helping_hand",
    "dragon_dance", "follow_me",
]

# Type ID -> slug (1..19)
TYPE_ID_TO_SLUG = {
    1: "normal",
    2: "fighting",
    3: "flying",
    4: "poison",
    5: "ground",
    6: "rock",
    7: "bug",
    8: "ghost",
    9: "steel",
    10: "fire",
    11: "water",
    12: "grass",
    13: "electric",
    14: "psychic",
    15: "ice",
    16: "dragon",
    17: "dark",
    18: "fairy",
    19: "stellar",
}

FALLBACK_DESCS = {
    "blazing-torque": "以炽烈回旋引擎全力撞击目标，高概率令对手陷入灼伤状态。",
    "wicked-torque": "以暗黑引擎高速冲撞敌群，有概率使目标陷入沉睡状态。",
    "noxious-torque": "释放剧毒废气回旋冲撞，高概率令对手陷入剧毒状态。",
    "combat-torque": "以爆发格斗马力猛烈突击，有概率令目标陷入麻痹状态。",
    "magical-torque": "绽放妖精光华高速突撞敌阵，有概率使对手陷入混乱状态。",
}

# Signature special/Z-moves not in pokemon_moves.csv -> attach to their authentic species Dex numbers
SIGNATURE_SPECIAL_LINKS = {
    "10-000-000-volt-thunderbolt": [25, 26, 172],
    "catastropika": [25, 26, 172],
    "pika-papow": [25, 26, 172],
    "stoked-sparksurfer": [26],
    "extreme-evoboost": [133, 134, 135, 136, 196, 197, 470, 471, 700],
    "veevee-volley": [133, 134, 135, 136, 196, 197, 470, 471, 700],
    "pulverizing-pancake": [143, 446],
    "genesis-supernova": [151],
    "sinister-arrow-raid": [722, 723, 724],
    "malicious-moonsault": [725, 726, 727],
    "oceanic-operetta": [728, 729, 730],
    "guardian-of-alola": [785, 786, 787, 788],
    "soul-stealing-7-star-strike": [802],
    "light-that-burns-the-sky": [800],
    "searing-sunraze-smash": [791],
    "menacing-moonraze-maelstrom": [792],
    "lets-snuggle-forever": [778],
    "splintered-stormshards": [744, 745],
    "clangorous-soulblaze": [782, 783, 784],
    "behemoth-blade": [888],
    "behemoth-bash": [889],
    "blazing-torque": [965, 966],
    "wicked-torque": [965, 966],
    "noxious-torque": [965, 966],
    "combat-torque": [965, 966],
    "magical-torque": [965, 966],
    "light-of-ruin": [669, 670, 671],
    "freeze-shock": [646],
    "ice-burn": [646],
    "hyperspace-fury": [720],
    "happy-hour": [25, 52, 133, 151, 235],
    "celebrate": [25, 133, 151, 385, 494],
    "hold-hands": [25, 133, 151, 311, 312],
    "hold-back": [1, 4, 7, 25, 133, 251],
}

BEHAVIOR_ENUM = [
    "sky_strike",       # 0
    "nova_ring",        # 1
    "piercing_beam",    # 2
    "multi_hit_burst",  # 3
    "fan_cone",         # 4
    "homing_orb",       # 5
    "dash_strike",      # 6
    "drain_siphon",     # 7
    "splash_bomb",      # 8
    "orbit_guard",      # 9
    "team_heal",        # 10
    "team_atk_buff",    # 11
    "team_speed_buff",  # 12
    "team_def_screen",  # 13
    "status_control",   # 14
    "debuff_wave",      # 15
    "taunt_guard",      # 16
    "ally_boost",       # 17
]
BEH_IDX = {b: i for i, b in enumerate(BEHAVIOR_ENUM)}

AILMENT_CODE = {
    "none": 0,
    "paralyze": 1,
    "burn": 2,
    "poison": 3,
    "sleep": 4,
    "freeze": 5,
    "flinch": 6,
    "confuse": 7,
    "weaken": 8,
}

HEAL_KEYWORDS = (
    "heal", "recover", "roost", "rest", "soft-boiled", "milk-drink", "slack-off",
    "moonlight", "morning-sun", "synthesis", "shore-up", "wish", "life-dew",
    "aromatherapy", "jungle-healing", "floral-healing", "lunar-blessing",
    "revival-blessing", "ingrain", "aqua-ring", "strength-sap", "purify",
    "swallow", "refresh",
)
TAUNT_KEYWORDS = ("follow-me", "rage-powder", "spotlight", "taunt", "torment", "encore", "ally-switch")
DEF_SCREEN_KEYWORDS = (
    "protect", "detect", "endure", "light-screen", "reflect", "aurora-veil",
    "safeguard", "mist", "substitute", "wide-guard", "quick-guard", "kings-shield",
    "spiky-shield", "baneful-bunker", "obstruct", "silk-trap", "burning-bulwark",
    "crafty-shield", "mat-block", "magic-coat", "defense-curl", "harden", "withdraw",
    "acid-armor", "barrier", "cotton-guard", "amnesia", "cosmic-power", "stockpile",
    "shelter", "iron-defense", "magnetic-flux", "minimize", "double-team",
)
SPEED_BUFF_KEYWORDS = (
    "tailwind", "agility", "rock-polish", "autotomize", "shift-gear", "quiver-dance",
    "shell-smash", "tidy-up", "victory-dance", "dragon-dance", "geomancy",
)
ATK_BUFF_KEYWORDS = (
    "swords-dance", "nasty-plot", "belly-drum", "bulk-up", "work-up", "hone-claws",
    "coil", "growth", "tail-glow", "focus-energy", "howl", "meditate", "sharpen",
    "fillet-away", "no-retreat", "clangorous-soul", "extreme-evoboost", "dragon-cheer",
    "charge", "calm-mind", "curse", "acupressure", "laser-focus", "mind-reader", "lock-on",
)
SKY_KEYWORDS = ("thunder", "meteor", "sky", "hurricane", "precipice", "draco", "astral", "dragon-ascent", "judgment", "bolt", "fly", "bounce", "drop", "crash", "collapse", "supernova", "sunraze", "moonraze", "starstorm")
BEAM_KEYWORDS = ("beam", "cannon", "laser", "ray", "pump", "pulse", "blast", "lazer", "hyper", "psystrike", "photon", "prismatic", "tachyon", "fickle", "eternabeam", "roar-of-time")
ORBIT_KEYWORDS = ("leaf", "spin", "whirl", "petal", "roll", "blade", "gyro", "twister", "storm", "vortex", "ring", "wheel", "torque")
CONE_KEYWORDS = ("flame", "wind", "wave", "voice", "breath", "slash", "claw", "cut", "air", "spray", "glare", "pulse", "snarl", "heat-wave", "icy-wind", "dazzling", "muddy", "sparkling", "glitter")
BOMB_KEYWORDS = ("bomb", "ball", "sphere", "rock", "stone", "mud", "sludge", "seed", "egg", "pollen", "energy", "focus-blast", "aura", "shadow", "dark", "explosion", "eruption", "flare")


import re


def clean_flavor(text: str) -> str:
    t = text.replace("\r", "").replace("\n", "").replace("\u3000", "").strip()
    # Remove awkward spaces inserted by line-wraps between CJK characters / punctuation
    t = re.sub(r"(?<=[\u4e00-\u9fff，。！？、：；ＨＰ０-９])\s+(?=[\u4e00-\u9fff，。！？、：；ＨＰ０-９])", "", t)
    while "  " in t:
        t = t.replace("  ", " ")
    return t


def map_ailment(ailment_id: int, flinch_chance: int, ident: str) -> int:
    if ailment_id == 1:
        return AILMENT_CODE["paralyze"]
    if ailment_id == 2 or ailment_id == 14:
        return AILMENT_CODE["sleep"]
    if ailment_id == 3:
        return AILMENT_CODE["freeze"]
    if ailment_id == 4:
        return AILMENT_CODE["burn"]
    if ailment_id == 5 or ailment_id == 18:
        return AILMENT_CODE["poison"]
    if ailment_id in (6, 7):
        return AILMENT_CODE["confuse"]
    if ailment_id in (8, 9, 12, 13, 15, 19, 20, 24, 42):
        return AILMENT_CODE["weaken"]
    if flinch_chance >= 10:
        return AILMENT_CODE["flinch"]
    if "toxic" in ident or "poison" in ident:
        return AILMENT_CODE["poison"]
    if "sleep" in ident or "spore" in ident or "hypnosis" in ident or "dark-void" in ident or "sing" in ident or "grass-whistle" in ident:
        return AILMENT_CODE["sleep"]
    if "thunder-wave" in ident or "stun-spore" in ident or "glare" in ident or "nuzzle" in ident:
        return AILMENT_CODE["paralyze"]
    if "will-o-wisp" in ident or "blazing-torque" in ident:
        return AILMENT_CODE["burn"]
    return 0


def classify_behavior_and_tag(m, meta, stats_list, ailment_code):
    ident = m["identifier"]
    cls = int(m["damage_class_id"])  # 1=status, 2=physical, 3=special
    pwr = int(m["power"]) if m["power"] else 0
    prio = int(m["priority"]) if m["priority"] else 0
    acc = int(m["accuracy"]) if m["accuracy"] else 0
    target_id = int(m["target_id"]) if m["target_id"] else 10
    type_slug = TYPE_ID_TO_SLUG.get(int(m["type_id"]), "normal")

    healing = int(meta["healing"]) if meta and meta["healing"] else 0
    drain = int(meta["drain"]) if meta and meta["drain"] else 0
    min_hits = int(meta["min_hits"]) if meta and meta["min_hits"] else 0
    crit_rate = int(meta["crit_rate"]) if meta and meta["crit_rate"] else 0
    flinch = int(meta["flinch_chance"]) if meta and meta["flinch_chance"] else 0

    pos_stats = [int(s["stat_id"]) for s in stats_list if int(s["change"]) > 0]
    neg_stats = [int(s["stat_id"]) for s in stats_list if int(s["change"]) < 0]

    # STATUS / SUPPORT MOVES
    if cls == 1:
        if healing > 0 or any(k in ident for k in HEAL_KEYWORDS):
            return "team_heal", "回复"
        if any(k in ident for k in TAUNT_KEYWORDS):
            return "taunt_guard", "援护"
        if ailment_code in (1, 2, 3, 4, 5, 7):
            tag_map = {1: "麻痹", 2: "灼伤", 3: "剧毒", 4: "催眠", 5: "冰封", 7: "混乱"}
            return "status_control", tag_map[ailment_code]
        if any(k in ident for k in DEF_SCREEN_KEYWORDS):
            return "team_def_screen", "守护"
        if any(k in ident for k in SPEED_BUFF_KEYWORDS) or (6 in pos_stats and target_id in (7, 4, 13, 5)):
            return "team_speed_buff", "加速"
        if any(k in ident for k in ATK_BUFF_KEYWORDS) or (any(s in pos_stats for s in (2, 4)) and target_id in (7, 5, 13, 3)):
            return "team_atk_buff", "增攻"
        if any(s in pos_stats for s in (3, 5, 8)) and target_id in (7, 4, 5, 13):
            return "team_def_screen", "强化"
        if neg_stats or target_id in (6, 10, 11) and ("spikes" in ident or "web" in ident or "rock" in ident or neg_stats or ailment_code == 8):
            return "debuff_wave", "削弱"
        if target_id in (12, 4, 3, 5, 13, 15) or "terrain" in ident or "room" in ident or "rain" in ident or "sunny" in ident or "sandstorm" in ident or "snow" in ident or "hail" in ident:
            return "ally_boost", "场地"
        if target_id in (10, 11, 9):
            return "debuff_wave", "干扰"
        return "ally_boost", "辅助"

    # ATTACK MOVES (Physical / Special)
    if drain > 0:
        return "drain_siphon", "吸血"
    if min_hits >= 2:
        return "multi_hit_burst", "连击"
    if prio > 0:
        return "dash_strike", "先制"
    if target_id in (9, 11, 14):
        if pwr >= 100 and any(k in ident for k in SKY_KEYWORDS):
            return "sky_strike", "天降"
        return "nova_ring", "范围"
    if any(k in ident for k in SKY_KEYWORDS) and pwr >= 75:
        return "sky_strike", "天降"
    if cls == 3 and (any(k in ident for k in BEAM_KEYWORDS) or pwr >= 110):
        return "piercing_beam", "贯通"
    if any(k in ident for k in ORBIT_KEYWORDS):
        return "orbit_guard", "旋斩"
    if cls == 3 and acc == 0 and pwr > 0:
        return "homing_orb", "必中"
    if any(k in ident for k in CONE_KEYWORDS):
        return "fan_cone", "扇射"
    if any(k in ident for k in BOMB_KEYWORDS):
        return "splash_bomb", "爆裂"
    if crit_rate >= 1:
        return "dash_strike" if cls == 2 else "piercing_beam", "暴击"
    if flinch >= 20:
        return "dash_strike", "震击"
    if cls == 2:
        return ("dash_strike" if pwr >= 70 or type_slug in ("fighting", "flying", "bug", "dark", "steel") else "fan_cone"), "物理"
    return ("splash_bomb" if pwr >= 85 else "homing_orb"), "特殊"


def compute_cd_and_mult(cls: int, pwr: int, pp: int, prio: int, beh: str, min_hits: int, max_hits: int):
    if cls == 1:
        # Balanced real-time support cooldowns (4.4s .. 7.6s)
        if beh in ("status_control", "debuff_wave"):
            cd = 4.6 if pp >= 15 else 5.4
        elif beh in ("taunt_guard",):
            cd = 5.4
        elif beh in ("team_heal",):
            cd = 6.4 if pp >= 10 else 7.0
        elif beh in ("team_def_screen",):
            cd = 6.8 if pp >= 15 else 7.4
        else:
            cd = 6.2 if pp >= 15 else 7.2
        return round(cd, 2), 0.0

    # Effective base power for variable/multi-hit/OHKO/fixed moves
    eff_pwr = pwr
    if eff_pwr <= 0:
        eff_pwr = 85 if pp <= 10 else 65
    if min_hits >= 2:
        avg_hits = (min_hits + max(min_hits, max_hits)) / 2.0
        eff_pwr = int(eff_pwr * min(3.4, avg_hits * 0.88))

    # Scale smoothly: 20..250 -> 0.62..1.85
    mult = 0.58 + min(1.30, (eff_pwr / 150.0) * 1.05)
    if prio > 0:
        mult = max(0.68, mult * 0.94)
    mult = round(min(1.88, max(0.60, mult)), 2)

    # Cooldown scales with effective power & low PP, faster for priority moves
    cd = 0.92 + (eff_pwr / 140.0) * 1.12
    if pp <= 5:
        cd += 0.32
    elif pp <= 10:
        cd += 0.14
    if prio > 0:
        cd *= 0.78
    if beh == "nova_ring" or beh == "sky_strike":
        cd += 0.18
    cd = round(min(2.65, max(0.68, cd)), 2)
    return cd, mult


def encode_delta_varint_b64(sorted_indices):
    out = bytearray()
    prev = 0
    for idx in sorted_indices:
        d = idx - prev
        prev = idx
        while True:
            b = d & 0x7F
            d >>= 7
            if d:
                out.append(b | 0x80)
            else:
                out.append(b)
                break
    return base64.b64encode(bytes(out)).decode("ascii")


def main():
    names_zh = {}
    with open(f"{CSV_DIR}/move_names.csv", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            if r["local_language_id"] == "12":
                names_zh[int(r["move_id"])] = r["name"]

    # Pick newest CLEAN zh-Hans flavor text (skipping SwSh cut-move warnings!)
    flavor_zh = {}
    with open(f"{CSV_DIR}/move_flavor_text.csv", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            if r["language_id"] != "12":
                continue
            mid = int(r["move_id"])
            vg = int(r["version_group_id"])
            txt = clean_flavor(r["flavor_text"])
            if not txt or "无法使用" in txt or "建议忘记" in txt:
                continue
            prev = flavor_zh.get(mid)
            if prev is None or vg >= prev[0]:
                flavor_zh[mid] = (vg, txt)

    meta_by_id = {}
    with open(f"{CSV_DIR}/move_meta.csv", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            meta_by_id[int(r["move_id"])] = r

    stat_changes_by_id = {}
    with open(f"{CSV_DIR}/move_meta_stat_changes.csv", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            stat_changes_by_id.setdefault(int(r["move_id"]), []).append(r)

    with open(f"{CSV_DIR}/moves.csv", encoding="utf-8") as f:
        raw_moves = [m for m in csv.DictReader(f) if int(m["id"]) < 10000]

    kept = [
        m for m in raw_moves
        if not m["identifier"].endswith("--special")
        and not m["identifier"].endswith("--physical")
        and not m["identifier"].startswith("max-")
    ]

    # Build ordered list: first our 44 legacy IDs in exact LEGACY_ORDER, then all remaining moves sorted by moveNo
    ident_to_row = {m["identifier"]: m for m in kept}
    legacy_id_to_ident = {v: k for k, v in LEGACY_IDENT_TO_ID.items()}
    ordered_entries = []
    used_pokeapi_ids = set()

    for leg_id in LEGACY_ORDER:
        ident = legacy_id_to_ident[leg_id]
        row = ident_to_row[ident]
        ordered_entries.append((leg_id, row))
        used_pokeapi_ids.add(int(row["id"]))

    for row in sorted(kept, key=lambda x: int(x["id"])):
        mid = int(row["id"])
        if mid in used_pokeapi_ids:
            continue
        ident = row["identifier"]
        slug = ident.replace("-", "_")
        if slug[0].isdigit():
            slug = "m_" + slug
        ordered_entries.append((slug, row))
        used_pokeapi_ids.add(mid)

    # Map PokeAPI move_id -> catalog index (0..len-1)
    pokeapi_id_to_idx = {}
    catalog_rows = []

    for idx, (skill_id, m) in enumerate(ordered_entries):
        mid = int(m["id"])
        pokeapi_id_to_idx[mid] = idx
        ident = m["identifier"]
        zh_name = names_zh[mid]
        cls = int(m["damage_class_id"])  # 1=status, 2=physical, 3=special
        type_id = int(m["type_id"])
        if type_id not in TYPE_ID_TO_SLUG:
            type_id = 1
        pwr = int(m["power"]) if m["power"] else 0
        pp = int(m["pp"]) if m["pp"] else 15
        acc = int(m["accuracy"]) if m["accuracy"] else 0
        prio = int(m["priority"]) if m["priority"] else 0
        gen = int(m["generation_id"]) if m["generation_id"] else 1

        meta = meta_by_id.get(mid)
        stats_list = stat_changes_by_id.get(mid, [])
        ailment_id = int(meta["meta_ailment_id"]) if meta and meta["meta_ailment_id"] else 0
        ailment_chance = int(meta["ailment_chance"]) if meta and meta["ailment_chance"] else 0
        flinch = int(meta["flinch_chance"]) if meta and meta["flinch_chance"] else 0
        drain = int(meta["drain"]) if meta and meta["drain"] else 0
        healing = int(meta["healing"]) if meta and meta["healing"] else 0
        min_hits = int(meta["min_hits"]) if meta and meta["min_hits"] else 0
        max_hits = int(meta["max_hits"]) if meta and meta["max_hits"] else 0
        crit_rate = int(meta["crit_rate"]) if meta and meta["crit_rate"] else 0

        ail_code = map_ailment(ailment_id, flinch, ident)
        if ail_code > 0 and ailment_chance == 0:
            ailment_chance = flinch if ail_code == AILMENT_CODE["flinch"] else (100 if cls == 1 else 25)

        beh_name, tag = classify_behavior_and_tag(m, meta, stats_list, ail_code)
        cd, mult = compute_cd_and_mult(cls, pwr, pp, prio, beh_name, min_hits, max_hits)

        desc = flavor_zh[mid][1] if mid in flavor_zh else FALLBACK_DESCS.get(ident, f"施展{zh_name}应对战局。")

        # Enrich Gen 9 moves (id > 826, missing from PokeAPI move_meta.csv) directly from official Chinese flavor text!
        if meta is None:
            if "回复" in desc and ("一半ＨＰ" in desc or "部分伤害" in desc or "伤害的ＨＰ" in desc):
                drain = 50
            elif cls == 1 and "回复" in desc and "ＨＰ" in desc:
                healing = 50
            if "容易击中要害" in desc:
                crit_rate = 1
            if "连续２次" in desc or "连续2次" in desc:
                min_hits, max_hits = 2, 2
            elif "连续３次" in desc or "连续3次" in desc:
                min_hits, max_hits = 3, 3
            elif "２～５次" in desc or "2～5次" in desc or "连续攻击" in desc:
                min_hits, max_hits = 2, 5
            if ail_code == 0:
                if "灼伤" in desc:
                    ail_code, ailment_chance = AILMENT_CODE["burn"], 100 if cls == 1 else 30
                elif "麻痹" in desc:
                    ail_code, ailment_chance = AILMENT_CODE["paralyze"], 100 if cls == 1 else 30
                elif "剧毒" in desc or "中毒" in desc:
                    ail_code, ailment_chance = AILMENT_CODE["poison"], 100 if cls == 1 else 30
                elif "睡眠" in desc or "瞌睡" in desc or "沉睡" in desc:
                    ail_code, ailment_chance = AILMENT_CODE["sleep"], 100 if cls == 1 else 30
                elif "冰冻" in desc:
                    ail_code, ailment_chance = AILMENT_CODE["freeze"], 20
                elif "混乱" in desc:
                    ail_code, ailment_chance = AILMENT_CODE["confuse"], 30
                elif "畏缩" in desc:
                    ail_code, ailment_chance = AILMENT_CODE["flinch"], 30
            beh_name, tag = classify_behavior_and_tag(m, {
                "healing": str(healing),
                "drain": str(drain),
                "min_hits": str(min_hits) if min_hits else "",
                "crit_rate": str(crit_rate),
                "flinch_chance": str(flinch),
            }, stats_list, ail_code)
            cd, mult = compute_cd_and_mult(cls, pwr, pp, prio, beh_name, min_hits, max_hits)

        # Keep concise single-sentence crisp flavor (max ~54 chars)
        if len(desc) > 56:
            p_pos = desc.find("。")
            if 16 <= p_pos <= 54:
                desc = desc[: p_pos + 1]
            else:
                desc = desc[:53] + "…"

        # Compact packed flags tuple:
        # [skillId, moveNo, name, typeId(1..19), cls(1=status,2=phys,3=spec), behIdx(0..17),
        #  rawPwr, acc, pp, prio, gen, cd, mult, ailCode, ailChance, drain, heal, crit, hits, tag, desc]
        hits = max_hits if min_hits >= 2 else 0
        # Normalize drain (only positive lifesteal; recoil stays 0)
        lifesteal = max(0, drain)
        catalog_rows.append([
            skill_id, mid, zh_name, type_id, cls, BEH_IDX[beh_name],
            pwr, acc, pp, prio, gen, cd, mult, ail_code, ailment_chance,
            lifesteal, max(0, healing), max(0, crit_rate), hits, tag, desc
        ])

    # Build official learnsets per National Dex ID 1..1025
    dex_to_indices = {d: set() for d in range(1, 1026)}
    with open(f"{CSV_DIR}/pokemon_moves.csv", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            pid = int(r["pokemon_id"])
            if 1 <= pid <= 1025:
                mid = int(r["move_id"])
                idx = pokeapi_id_to_idx.get(mid)
                if idx is not None:
                    dex_to_indices[pid].add(idx)

    # Link signature Z/special/boss moves to their authentic species
    for ident, dex_list in SIGNATURE_SPECIAL_LINKS.items():
        row = ident_to_row.get(ident)
        if not row:
            continue
        idx = pokeapi_id_to_idx.get(int(row["id"]))
        if idx is None:
            continue
        for d in dex_list:
            if d in dex_to_indices:
                dex_to_indices[d].add(idx)

    # Emit src/data/nationalMovesCatalog.ts
    catalog_path = os.path.join(REPO_ROOT, "src/data/nationalMovesCatalog.ts")
    with open(catalog_path, "w", encoding="utf-8") as f:
        f.write("/* Auto-generated from official PokeAPI Gen 1–Gen 9 move datasets by scripts/generate-national-moves.py */\n")
        f.write("import type { PokemonElement } from '../types/pet';\n\n")
        f.write(
            "export type PokemonType18 =\n"
            "  | 'normal' | 'fighting' | 'flying' | 'poison' | 'ground' | 'rock'\n"
            "  | 'bug' | 'ghost' | 'steel' | 'fire' | 'water' | 'grass'\n"
            "  | 'electric' | 'psychic' | 'ice' | 'dragon' | 'dark' | 'fairy' | 'stellar';\n\n"
        )
        f.write("export type SkillDamageClass = 'physical' | 'special' | 'status';\n")
        f.write("export type SkillAilmentKind = 'paralyze' | 'burn' | 'poison' | 'sleep' | 'freeze' | 'flinch' | 'confuse' | 'weaken';\n")
        f.write(
            "export type SkillBehavior3D =\n"
            + "\n".join(f"  | '{b}'" for b in BEHAVIOR_ENUM)
            + ";\n\n"
        )
        f.write(
            "export const POKEMON_TYPE_18_META: Record<PokemonType18, { label: string; color: string; hex: number; element: PokemonElement; sprite: string }> = {\n"
            "  normal:   { label: '一般', color: '#868e96', hex: 0xadb5bd, element: 'normal',   sprite: '/sprites/items/tm-normal.png' },\n"
            "  fighting: { label: '格斗', color: '#c92a2a', hex: 0xff6b6b, element: 'normal',   sprite: '/sprites/items/tm-fighting.png' },\n"
            "  flying:   { label: '飞行', color: '#15aabf', hex: 0x66d9e8, element: 'normal',   sprite: '/sprites/items/tm-flying.png' },\n"
            "  poison:   { label: '毒',   color: '#9c36b5', hex: 0xda77f2, element: 'grass',    sprite: '/sprites/items/tm-poison.png' },\n"
            "  ground:   { label: '地面', color: '#d97724', hex: 0xf08c00, element: 'normal',   sprite: '/sprites/items/everstone.png' },\n"
            "  rock:     { label: '岩石', color: '#b07d3b', hex: 0xd9a05b, element: 'normal',   sprite: '/sprites/items/tm-rock.png' },\n"
            "  bug:      { label: '虫',   color: '#74b816', hex: 0xa9e34b, element: 'grass',    sprite: '/sprites/items/tm-bug.png' },\n"
            "  ghost:    { label: '幽灵', color: '#7048e8', hex: 0x9775fa, element: 'ghost',    sprite: '/sprites/items/spell-tag.png' },\n"
            "  steel:    { label: '钢',   color: '#5c7080', hex: 0xced4da, element: 'normal',   sprite: '/sprites/items/tm-steel.png' },\n"
            "  fire:     { label: '火',   color: '#f76707', hex: 0xff6b2b, element: 'fire',     sprite: '/sprites/items/tm-fire.png' },\n"
            "  water:    { label: '水',   color: '#1c7ed6', hex: 0x339af0, element: 'water',    sprite: '/sprites/items/tm-water.png' },\n"
            "  grass:    { label: '草',   color: '#2f9e44', hex: 0x69db7c, element: 'grass',    sprite: '/sprites/items/tm-grass.png' },\n"
            "  electric: { label: '电',   color: '#f59f00', hex: 0xffe066, element: 'electric', sprite: '/sprites/items/tm-electric.png' },\n"
            "  psychic:  { label: '超能', color: '#e64980', hex: 0xf783ac, element: 'psychic',  sprite: '/sprites/items/tm-psychic.png' },\n"
            "  ice:      { label: '冰',   color: '#1098ad', hex: 0x99e9f2, element: 'water',    sprite: '/sprites/items/tm-ice.png' },\n"
            "  dragon:   { label: '龙',   color: '#4263eb', hex: 0x748ffc, element: 'dragon',   sprite: '/sprites/items/tm-dragon.png' },\n"
            "  dark:     { label: '恶',   color: '#495057', hex: 0x862e9c, element: 'ghost',    sprite: '/sprites/items/black-glasses.png' },\n"
            "  fairy:    { label: '妖精', color: '#d6336c', hex: 0xfaa2c1, element: 'fairy',    sprite: '/sprites/items/tm-fairy.png' },\n"
            "  stellar:  { label: '星晶', color: '#20c997', hex: 0x63e6be, element: 'psychic',  sprite: '/sprites/items/bright-powder.png' },\n"
            "};\n\n"
        )
        f.write("export const TYPE_ID_ORDER: PokemonType18[] = [\n")
        f.write("  'normal','fighting','flying','poison','ground','rock','bug','ghost','steel',\n")
        f.write("  'fire','water','grass','electric','psychic','ice','dragon','dark','fairy','stellar',\n")
        f.write("];\n\n")
        f.write("export const BEHAVIOR_ORDER: SkillBehavior3D[] = " + json.dumps(BEHAVIOR_ENUM) + ";\n")
        f.write("export const AILMENT_ORDER: (SkillAilmentKind | undefined)[] = [undefined,'paralyze','burn','poison','sleep','freeze','flinch','confuse','weaken'];\n\n")
        f.write(
            "/** Compact row: [id, moveNo, name, typeId(1..19), cls(1=status,2=phys,3=spec), behIdx, rawPower, acc, pp, prio, gen, cd, mult, ailCode, ailChance, drain, heal, crit, hits, tag, desc] */\n"
            "export type CompactMoveTuple = [\n"
            "  string, number, string, number, 1 | 2 | 3, number,\n"
            "  number, number, number, number, number, number, number,\n"
            "  number, number, number, number, number, number, string, string\n"
            "];\n\n"
        )
        f.write("export const NATIONAL_MOVE_TUPLES: CompactMoveTuple[] = [\n")
        for row in catalog_rows:
            f.write("  " + json.dumps(row, ensure_ascii=False, separators=(",", ":")) + ",\n")
        f.write("];\n")

    # Emit src/data/nationalMoveLearnsets.ts
    learnsets_path = os.path.join(REPO_ROOT, "src/data/nationalMoveLearnsets.ts")
    encoded_list = []
    for d in range(1, 1026):
        s = sorted(dex_to_indices[d])
        encoded_list.append(encode_delta_varint_b64(s))

    with open(learnsets_path, "w", encoding="utf-8") as f:
        f.write("/* Auto-generated from official PokeAPI Gen 1–Gen 9 pokemon_moves.csv (1,025 National Dex Pokémon) */\n")
        f.write("import { NATIONAL_MOVE_TUPLES } from './nationalMovesCatalog';\n\n")
        f.write("// Index (dexNo - 1) -> base64 delta-varint encoded sorted move indices into NATIONAL_MOVE_TUPLES\n")
        f.write("const ENCODED_LEARNSETS_BY_DEX: string[] = [\n")
        # Write 8 per line for neat readability
        for i in range(0, len(encoded_list), 8):
            chunk = encoded_list[i : i + 8]
            f.write("  " + ",".join(json.dumps(x) for x in chunk) + ",\n")
        f.write("];\n\n")
        f.write(
            "const decodedCache = new Map<number, string[]>();\n\n"
            "function decodeB64Bytes(b64: string): Uint8Array {\n"
            "  if (typeof atob === 'function') {\n"
            "    const bin = atob(b64);\n"
            "    const arr = new Uint8Array(bin.length);\n"
            "    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);\n"
            "    return arr;\n"
            "  }\n"
            "  // Node / Vitest fallback\n"
            "  return Uint8Array.from(Buffer.from(b64, 'base64'));\n"
            "}\n\n"
            "export function getOfficialMoveIdsForDexNo(dexNo: number): string[] {\n"
            "  if (!Number.isInteger(dexNo) || dexNo < 1 || dexNo > ENCODED_LEARNSETS_BY_DEX.length) return [];\n"
            "  const cached = decodedCache.get(dexNo);\n"
            "  if (cached) return cached;\n"
            "  const b64 = ENCODED_LEARNSETS_BY_DEX[dexNo - 1];\n"
            "  if (!b64) return [];\n"
            "  const bytes = decodeB64Bytes(b64);\n"
            "  const ids: string[] = [];\n"
            "  let acc = 0;\n"
            "  let val = 0;\n"
            "  let shift = 0;\n"
            "  for (let i = 0; i < bytes.length; i++) {\n"
            "    const b = bytes[i];\n"
            "    val |= (b & 0x7f) << shift;\n"
            "    if ((b & 0x80) === 0) {\n"
            "      acc += val;\n"
            "      const tuple = NATIONAL_MOVE_TUPLES[acc];\n"
            "      if (tuple) ids.push(tuple[0]);\n"
            "      val = 0;\n"
            "      shift = 0;\n"
            "    } else {\n"
            "      shift += 7;\n"
            "    }\n"
            "  }\n"
            "  decodedCache.set(dexNo, ids);\n"
            "  return ids;\n"
            "}\n"
        )

    cat_kb = os.path.getsize(catalog_path) / 1024
    ls_kb = os.path.getsize(learnsets_path) / 1024
    print(f"Generated {len(catalog_rows)} official moves -> {catalog_path} ({cat_kb:.1f} KB)")
    print(f"Generated 1025 official learnsets -> {learnsets_path} ({ls_kb:.1f} KB)")
    # Print behavior distribution
    beh_dist = {}
    for row in catalog_rows:
        bn = BEHAVIOR_ENUM[row[5]]
        beh_dist[bn] = beh_dist.get(bn, 0) + 1
    print("Behavior archetype distribution:", json.dumps(beh_dist, indent=2))


if __name__ == "__main__":
    main()
