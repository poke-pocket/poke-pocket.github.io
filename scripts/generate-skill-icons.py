#!/usr/bin/env python3
"""
Generates crisp GBA/DS-style 32x32 RGBA pixel-art skill icons in public/sprites/skills/
matching the exact visual language of the original 8 icons (thunderbolt.png, fireball.png,
razor_leaf.png, water_pulse.png, shadow_star.png, dragon_pulse.png, swift_volley.png, heal_bell.png):
- True 32x32 pixel canvas with 2px safe margin
- Crisp 4-neighbor 1px dark outline (#161420)
- Bold silhouettes, 3-4 flat cel-shaded tones, white specular highlights, outlined sparkles
- Zero anti-aliasing, zero external dependencies (pure Python stdlib struct + zlib)
"""
import math
import os
import struct
import zlib

OUT_DIR = os.path.join(os.path.dirname(__file__), '..', 'public', 'sprites', 'skills')
OUTLINE = (22, 20, 32, 255)  # Exact outline color of existing skill sprites (#161420)
WHITE = (255, 255, 255, 255)
CREAM = (255, 249, 219, 255)

PRESERVE_EXISTING = {
    'thunderbolt',
    'fireball',
    'razor_leaf',
    'water_pulse',
    'shadow_star',
    'dragon_pulse',
    'swift_volley',
    'heal_bell',
}


def hex_rgba(h: str, a: int = 255):
    h = h.lstrip('#')
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


# Rich 4-tone palettes per Pokémon type: (dark, mid, bright, hi)
TYPE_PALETTES = {
    'fire':     (hex_rgba('#c92a2a'), hex_rgba('#ff5924'), hex_rgba('#ffa94d'), hex_rgba('#fff3bf')),
    'water':    (hex_rgba('#1864ab'), hex_rgba('#228be6'), hex_rgba('#74c0fc'), hex_rgba('#e7f5ff')),
    'electric': (hex_rgba('#e67700'), hex_rgba('#fcc419'), hex_rgba('#ffec99'), WHITE),
    'grass':    (hex_rgba('#2b8a3e'), hex_rgba('#40c057'), hex_rgba('#8ce99a'), hex_rgba('#ebfbee')),
    'ice':      (hex_rgba('#0c8599'), hex_rgba('#22b8cf'), hex_rgba('#99e9f2'), WHITE),
    'fighting': (hex_rgba('#a61e4d'), hex_rgba('#e03131'), hex_rgba('#ff8787'), hex_rgba('#ffe066')),
    'poison':   (hex_rgba('#5f3dc4'), hex_rgba('#9c36b5'), hex_rgba('#da77f2'), hex_rgba('#d8f5a2')),
    'ground':   (hex_rgba('#7f4f24'), hex_rgba('#c97a2b'), hex_rgba('#f59f00'), hex_rgba('#ffe8cc')),
    'flying':   (hex_rgba('#1971c2'), hex_rgba('#4dabf7'), hex_rgba('#a5d8ff'), WHITE),
    'psychic':  (hex_rgba('#a61e4d'), hex_rgba('#e64980'), hex_rgba('#faa2c1'), hex_rgba('#fff0f6')),
    'bug':      (hex_rgba('#5c940d'), hex_rgba('#82c91e'), hex_rgba('#c0eb75'), hex_rgba('#f4fce3')),
    'rock':     (hex_rgba('#5c4033'), hex_rgba('#9c6644'), hex_rgba('#d4a373'), hex_rgba('#faedcd')),
    'ghost':    (hex_rgba('#3b0764'), hex_rgba('#6741d9'), hex_rgba('#b197fc'), hex_rgba('#f3f0ff')),
    'dragon':   (hex_rgba('#364fc7'), hex_rgba('#4c6ef5'), hex_rgba('#91a7ff'), hex_rgba('#ffe066')),
    'dark':     (hex_rgba('#212529'), hex_rgba('#495057'), hex_rgba('#862e9c'), hex_rgba('#e599f7')),
    'steel':    (hex_rgba('#495057'), hex_rgba('#868e96'), hex_rgba('#ced4da'), WHITE),
    'fairy':    (hex_rgba('#c2255c'), hex_rgba('#f06595'), hex_rgba('#fcc2d7'), WHITE),
    'normal':   (hex_rgba('#5c6670'), hex_rgba('#adb5bd'), hex_rgba('#e9ecef'), WHITE),
    'stellar':  (hex_rgba('#0b7285'), hex_rgba('#20c997'), hex_rgba('#ffd43b'), WHITE),
}


class Canvas:
    def __init__(self, w=32, h=32):
        self.w = w
        self.h = h
        self.px = [[(0, 0, 0, 0) for _ in range(w)] for _ in range(h)]

    def set(self, x, y, col):
        xi, yi = int(round(x)), int(round(y))
        if 0 <= xi < self.w and 0 <= yi < self.h:
            self.px[yi][xi] = col

    def get(self, x, y):
        if 0 <= x < self.w and 0 <= y < self.h:
            return self.px[y][x]
        return (0, 0, 0, 0)

    def rect(self, x0, y0, x1, y1, col):
        for y in range(int(round(y0)), int(round(y1)) + 1):
            for x in range(int(round(x0)), int(round(x1)) + 1):
                self.set(x, y, col)

    def circle(self, cx, cy, r, col):
        r2 = r * r
        for y in range(int(math.floor(cy - r)), int(math.ceil(cy + r)) + 1):
            for x in range(int(math.floor(cx - r)), int(math.ceil(cx + r)) + 1):
                if (x - cx) ** 2 + (y - cy) ** 2 <= r2:
                    self.set(x, y, col)

    def ellipse(self, cx, cy, rx, ry, col):
        for y in range(int(math.floor(cy - ry)), int(math.ceil(cy + ry)) + 1):
            for x in range(int(math.floor(cx - rx)), int(math.ceil(cx + rx)) + 1):
                if ((x - cx) / max(0.1, rx)) ** 2 + ((y - cy) / max(0.1, ry)) ** 2 <= 1.0:
                    self.set(x, y, col)

    def ring(self, cx, cy, r_in, r_out, col, ang0=0.0, ang1=math.tau):
        for y in range(int(math.floor(cy - r_out)), int(math.ceil(cy + r_out)) + 1):
            for x in range(int(math.floor(cx - r_out)), int(math.ceil(cx + r_out)) + 1):
                dx, dy = x - cx, y - cy
                d2 = dx * dx + dy * dy
                if r_in * r_in <= d2 <= r_out * r_out:
                    if ang1 - ang0 >= math.tau - 1e-4:
                        self.set(x, y, col)
                    else:
                        a = math.atan2(dy, dx)
                        if a < 0:
                            a += math.tau
                        a0 = ang0 % math.tau
                        a1 = ang1 % math.tau
                        ok = (a0 <= a <= a1) if a0 <= a1 else (a >= a0 or a <= a1)
                        if ok:
                            self.set(x, y, col)

    def line(self, x0, y0, x1, y1, col, r=0.8):
        steps = max(1, int(math.hypot(x1 - x0, y1 - y0) * 3))
        for i in range(steps + 1):
            t = i / steps
            x = x0 + (x1 - x0) * t
            y = y0 + (y1 - y0) * t
            if r <= 0.6:
                self.set(x, y, col)
            else:
                self.circle(x, y, r, col)

    def poly(self, pts, col):
        ys = [p[1] for p in pts]
        xs = [p[0] for p in pts]
        min_y, max_y = max(0, int(math.floor(min(ys)))), min(self.h - 1, int(math.ceil(max(ys))))
        min_x, max_x = max(0, int(math.floor(min(xs)))), min(self.w - 1, int(math.ceil(max(xs))))
        n = len(pts)
        for y in range(min_y, max_y + 1):
            for x in range(min_x, max_x + 1):
                inside = False
                px, py = x + 0.01, y + 0.01
                j = n - 1
                for i in range(n):
                    xi, yi = pts[i]
                    xj, yj = pts[j]
                    if ((yi > py) != (yj > py)) and (px < (xj - xi) * (py - yi) / ((yj - yi) or 1e-9) + xi):
                        inside = not inside
                    j = i
                if inside:
                    self.set(x, y, col)

    def diamond(self, cx, cy, r, col):
        for y in range(int(cy - r), int(cy + r) + 1):
            for x in range(int(cx - r), int(cx + r) + 1):
                if abs(x - cx) + abs(y - cy) <= r:
                    self.set(x, y, col)

    def sparkle(self, cx, cy, col, core=WHITE, big=False):
        if big:
            self.diamond(cx, cy, 2, col)
            self.set(cx, cy, core)
        else:
            self.set(cx, cy, col)
            self.set(cx - 1, cy, col)
            self.set(cx + 1, cy, col)
            self.set(cx, cy - 1, col)
            self.set(cx, cy + 1, col)
            self.set(cx, cy, core)

    def dot_mote(self, cx, cy, col):
        self.set(cx, cy, col)

    def add_outline(self, col=OUTLINE):
        to_mark = []
        for y in range(self.h):
            for x in range(self.w):
                if self.px[y][x][3] == 0:
                    for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                        if 0 <= nx < self.w and 0 <= ny < self.h and self.px[ny][nx][3] > 0:
                            to_mark.append((x, y))
                            break
        for x, y in to_mark:
            self.px[y][x] = col

    def save_png(self, path):
        raw = bytearray()
        for y in range(self.h):
            raw.append(0)
            for x in range(self.w):
                raw.extend(self.px[y][x])

        def chunk(tag, data):
            return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)

        ihdr = struct.pack('>IIBBBBB', self.w, self.h, 8, 6, 0, 0, 0)
        png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', ihdr) + chunk(b'IDAT', zlib.compress(bytes(raw), 9)) + chunk(b'IEND', b'')
        with open(path, 'wb') as f:
            f.write(png)


# =====================================================================
# REUSABLE SILHOUETTE ARTISTS (Parameterized by 4-tone Type Palette!)
# =====================================================================

def draw_beam(pal, diag=True):
    d, m, b, h = pal
    c = Canvas()
    if diag:
        # Source energy orb bottom-left -> wide pulsing laser beam upper-right
        c.line(7, 24, 26, 5, d, 3.8)
        c.line(7, 24, 26, 5, m, 2.6)
        c.line(7, 24, 26, 5, b, 1.5)
        c.line(8, 23, 26, 5, h, 0.7)
        # 2 crisp perpendicular shock-rings wrapping the beam!
        for rx, ry in ((14, 17), (20, 11)):
            c.line(rx - 4, ry - 4, rx + 4, ry + 4, d, 1.3)
            c.line(rx - 3, ry - 3, rx + 3, ry + 3, h, 0.7)
        # Blazing origin starburst bottom-left
        c.circle(8, 23, 5.2, d)
        c.circle(8, 23, 3.8, m)
        c.diamond(8, 23, 3.2, b)
        c.diamond(8, 23, 1.6, h)
        # Impact flare head top-right
        c.diamond(25, 6, 3.8, b)
        c.diamond(25, 6, 1.8, h)
        c.sparkle(10, 10, b, h)
        c.sparkle(23, 22, m, h)
    else:
        c.line(5, 16, 27, 16, d, 4.6)
        c.line(5, 16, 27, 16, m, 3.3)
        c.line(6, 16, 27, 16, b, 2.0)
        c.line(7, 16, 27, 16, h, 0.9)
        # Vertical energy shock rings pulsing along horizontal beam!
        for rx in (15, 22):
            c.ellipse(rx, 16, 1.6, 6.4, d)
            c.ellipse(rx, 16, 0.8, 5.2, h)
        c.circle(8, 16, 5.8, d)
        c.circle(8, 16, 4.2, m)
        c.diamond(8, 16, 3.2, b)
        c.diamond(8, 16, 1.5, h)
        c.sparkle(19, 6, b, h)
        c.sparkle(23, 26, m, h)
    c.add_outline()
    return c


def draw_fist(pal):
    d, m, b, h = pal
    c = Canvas()
    # Speed shock streaks behind fist (bottom-left)
    c.line(4, 24, 11, 18, b, 1.3)
    c.line(7, 27, 14, 21, m, 1.1)
    # Chunky anime martial pixel fist punching top-right
    c.circle(18, 15, 7.6, d)
    c.circle(18, 14, 6.2, m)
    # 4 knuckle bumps across top-right
    for kx, ky in ((13, 10), (17, 9), (21, 10), (24, 13)):
        c.circle(kx, ky, 2.3, d)
        c.circle(kx, ky, 1.5, b)
    # Thumb tucked bottom-right
    c.ellipse(22, 19, 3.4, 2.2, d)
    c.ellipse(22, 18, 2.3, 1.4, b)
    # Bright knuckle highlight & wrist cuff
    c.rect(14, 11, 20, 14, b)
    c.rect(15, 11, 18, 12, h)
    c.rect(11, 18, 16, 22, d)
    c.rect(12, 19, 15, 21, m)
    c.sparkle(26, 6, b, h)
    c.sparkle(8, 9, m, h)
    c.add_outline()
    return c


def draw_kick(pal):
    d, m, b, h = pal
    c = Canvas()
    # Dynamic anime sweeping crescent heel-kick slash + fiery impact star!
    c.ring(13, 19, 7.2, 11.4, d, 4.3, 6.25)
    c.ring(13, 19, 8.2, 10.6, m, 4.4, 6.15)
    c.ring(13, 19, 9.0, 10.2, h, 4.6, 5.95)
    # Martial leg & foot striking upper-right
    c.poly([(5, 25), (14, 15), (20, 19), (11, 27)], d)
    c.poly([(7, 24), (14, 16), (18, 19), (11, 25)], m)
    c.poly([(14, 15), (23, 12), (24, 16), (18, 20)], d)
    c.poly([(15, 16), (22, 13), (23, 15), (18, 18)], b)
    # Explosive impact burst at foot tip
    c.diamond(25, 12, 4.2, d)
    c.diamond(25, 12, 2.8, b)
    c.diamond(25, 12, 1.4, h)
    c.sparkle(8, 10, b, h)
    c.add_outline()
    return c


def draw_claw(pal):
    d, m, b, h = pal
    c = Canvas()
    # Triple PARALLEL curved fierce beast claw gashes (perpendicular offsets!)
    for idx, (ox, oy, scale) in enumerate(((-5.2, 4.6, 0.86), (0.0, 0.0, 1.0), (5.2, -4.6, 0.86))):
        pts = []
        for t_i in range(16):
            t = t_i / 15.0
            span = 16.0 * scale
            x = (16 - span * 0.5) + ox + t * span
            y = (16 - span * 0.5) + oy + t * span - math.sin(t * math.pi) * 2.4
            pts.append((x, y))
        for i in range(len(pts) - 1):
            t = (i + 0.5) / len(pts)
            rad = 0.65 + math.sin(t * math.pi) * 1.45
            c.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], d, rad + 0.45)
        for i in range(len(pts) - 1):
            t = (i + 0.5) / len(pts)
            rad = 0.35 + math.sin(t * math.pi) * 0.95
            c.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], m if idx != 1 else b, rad)
        for i in range(4, len(pts) - 4):
            c.set(pts[i][0], pts[i][1], h)
    c.sparkle(25, 22, b, h)
    c.sparkle(7, 9, m, h)
    c.add_outline()
    return c


def draw_blade(pal):
    d, m, b, h = pal
    c = Canvas()
    # Radiant diagonal sword / energy blade + sweeping crescent arc
    c.ring(15, 16, 8.5, 11.2, m, 3.6, 5.7)
    c.ring(15, 16, 9.3, 10.5, h, 3.9, 5.4)
    # Sword blade from bottom-left hilt to top-right point
    c.poly([(9, 22), (24, 5), (26, 7), (12, 24)], d)
    c.poly([(11, 21), (24, 6), (25, 7), (13, 22)], b)
    c.line(12, 20, 24, 7, h, 0.6)
    # Crossguard + handle
    c.line(7, 19, 14, 26, hex_rgba('#e67700'), 1.3)
    c.line(8, 20, 13, 25, hex_rgba('#ffd43b'), 0.7)
    c.line(5, 27, 9, 23, hex_rgba('#5c4033'), 1.4)
    c.sparkle(25, 18, b, h)
    c.add_outline()
    return c


def draw_fang(pal):
    d, m, b, h = pal
    c = Canvas()
    # Fierce elemental jaws biting inward with glowing aura
    c.circle(16, 16, 10.5, d)
    c.circle(16, 16, 8.2, m)
    c.ellipse(16, 16, 8.0, 4.8, hex_rgba('#1c1926'))
    # Upper fangs pointing down
    for fx, fh in ((10, 7), (14, 5), (18, 5), (22, 7)):
        c.poly([(fx - 2, 10), (fx + 2, 10), (fx, 10 + fh)], WHITE)
        c.set(fx, 11, b)
    # Lower fangs pointing up
    for fx, fh in ((10, 6), (14, 4), (18, 4), (22, 6)):
        c.poly([(fx - 2, 22), (fx + 2, 22), (fx, 22 - fh)], WHITE)
        c.set(fx, 21, h)
    c.sparkle(6, 7, b, h)
    c.sparkle(26, 25, b, h)
    c.add_outline()
    return c


def draw_orb(pal):
    d, m, b, h = pal
    c = Canvas()
    # Luminous multi-ring elemental energy orb + orbiting motes
    c.circle(16, 16, 9.2, d)
    c.circle(16, 16, 7.2, m)
    c.circle(15, 15, 5.0, b)
    c.circle(14, 14, 2.6, h)
    c.ring(16, 16, 10.6, 11.6, b, 0.3, 2.2)
    c.ring(16, 16, 10.6, 11.6, m, 3.4, 5.3)
    c.sparkle(6, 7, b, h)
    c.sparkle(25, 24, b, h)
    c.add_outline()
    return c


def draw_star_blast(pal):
    d, m, b, h = pal
    c = Canvas()
    # Sharp 8-point blazing starburst explosion
    pts = []
    for i in range(16):
        a = i * math.pi / 8.0 - math.pi / 2
        r = 12.2 if i % 2 == 0 else 5.4
        pts.append((16 + math.cos(a) * r, 16 + math.sin(a) * r))
    c.poly(pts, d)
    pts2 = []
    for i in range(16):
        a = i * math.pi / 8.0 - math.pi / 2
        r = 9.4 if i % 2 == 0 else 4.2
        pts2.append((16 + math.cos(a) * r, 16 + math.sin(a) * r))
    c.poly(pts2, m)
    c.diamond(16, 16, 5.2, b)
    c.diamond(16, 16, 2.6, h)
    c.add_outline()
    return c


def draw_wave_ring(pal):
    d, m, b, h = pal
    c = Canvas()
    # Concentric 3D-tilted shockwave / sonic rings
    c.ellipse(16, 18, 12.0, 8.2, d)
    c.ellipse(16, 18, 9.5, 6.2, m)
    c.ellipse(16, 18, 7.0, 4.4, hex_rgba('#1c1926'))
    c.ellipse(16, 15, 9.5, 6.4, b)
    c.ellipse(16, 15, 6.8, 4.3, h)
    c.ellipse(16, 15, 4.2, 2.5, m)
    c.sparkle(7, 8, b, h)
    c.sparkle(25, 9, h, WHITE)
    c.add_outline()
    return c


def draw_meteor(pal):
    d, m, b, h = pal
    c = Canvas()
    # Diagonal plunging blazing meteor comet
    c.poly([(16, 5), (27, 4), (26, 15), (12, 24), (7, 19)], d)
    c.poly([(17, 7), (25, 6), (24, 14), (13, 22), (9, 18)], m)
    c.line(24, 7, 13, 19, b, 2.4)
    c.circle(11, 21, 6.5, d)
    c.circle(11, 21, 5.0, m)
    c.circle(10, 21, 3.4, b)
    c.circle(9, 21, 1.8, h)
    c.sparkle(8, 8, b, h)
    c.sparkle(24, 23, m, h)
    c.add_outline()
    return c


def draw_shield(pal):
    d, m, b, h = pal
    c = Canvas()
    # Classic RPG crest shield with gleaming specular cross
    c.poly([(7, 6), (25, 6), (25, 17), (16, 27), (7, 17)], d)
    c.poly([(9, 8), (23, 8), (23, 16), (16, 24), (9, 16)], m)
    c.poly([(10, 9), (16, 9), (16, 22), (10, 16)], b)
    c.rect(14, 9, 17, 22, h)
    c.rect(10, 13, 22, 15, h)
    c.sparkle(6, 25, b, h)
    c.sparkle(26, 24, b, h)
    c.add_outline()
    return c


def draw_vortex(pal):
    d, m, b, h = pal
    c = Canvas()
    # Swirling elemental cyclone / tornado funnel
    for tier, (y, rx, ry) in enumerate([(8, 10.5, 3.2), (14, 8.2, 2.8), (20, 5.8, 2.4), (25, 3.2, 1.8)]):
        c.ellipse(16, y, rx, ry, d)
        c.ellipse(16, y - 0.5, rx - 1.4, max(1.0, ry - 0.8), m if tier % 2 == 0 else b)
        c.line(16 - rx + 2, y - 0.5, 16 + rx - 2, y - 0.5, h if tier < 2 else b, 0.6)
    c.sparkle(6, 15, b, h)
    c.sparkle(26, 17, b, h)
    c.add_outline()
    return c


def draw_spike_pillars(pal):
    d, m, b, h = pal
    c = Canvas()
    # 3 sharp angled rock/ice/crystal pillars bursting from ground
    c.poly([(4, 26), (9, 11), (14, 26)], d)
    c.poly([(6, 25), (9, 13), (12, 25)], m)
    c.poly([(18, 26), (23, 12), (28, 26)], d)
    c.poly([(20, 25), (23, 14), (26, 25)], m)
    c.poly([(10, 26), (16, 5), (22, 26)], d)
    c.poly([(12, 25), (16, 7), (20, 25)], b)
    c.poly([(14, 24), (16, 9), (17, 24)], h)
    c.rect(5, 25, 27, 27, d)
    c.sparkle(7, 7, b, h)
    c.sparkle(25, 8, b, h)
    c.add_outline()
    return c


def draw_droplet_splash(pal):
    d, m, b, h = pal
    c = Canvas()
    # Teardrop / glob splashing with rising bubbles
    c.circle(16, 19, 8.2, d)
    c.poly([(9, 16), (16, 5), (23, 16)], d)
    c.circle(16, 19, 6.4, m)
    c.poly([(11, 16), (16, 8), (21, 16)], m)
    c.circle(14, 18, 3.8, b)
    c.circle(13, 17, 1.8, h)
    c.circle(7, 9, 2.3, b)
    c.set(7, 8, h)
    c.circle(25, 11, 2.6, m)
    c.set(24, 10, h)
    c.circle(24, 25, 2.0, b)
    c.add_outline()
    return c


def draw_wing_gust(pal):
    d, m, b, h = pal
    c = Canvas()
    # Dynamic soaring feather wing + rushing wind ribbons
    c.poly([(5, 22), (11, 8), (26, 5), (23, 14), (16, 22)], d)
    c.poly([(7, 20), (12, 10), (24, 7), (21, 13), (15, 20)], m)
    c.line(10, 17, 23, 8, b, 1.4)
    c.line(12, 13, 22, 7, h, 0.7)
    # Twin curved gale ribbons below
    c.line(7, 25, 22, 21, b, 1.3)
    c.line(11, 27, 26, 24, h, 0.9)
    c.sparkle(25, 17, b, h)
    c.add_outline()
    return c


def draw_heal_heart(pal):
    d, m, b, h = pal
    c = Canvas()
    # Chunky pixel heart + rising green heal cross
    c.circle(12, 13, 5.5, d)
    c.circle(20, 13, 5.5, d)
    c.poly([(7, 15), (25, 15), (16, 26)], d)
    c.circle(12, 13, 4.1, m)
    c.circle(20, 13, 4.1, m)
    c.poly([(9, 15), (23, 15), (16, 24)], m)
    c.circle(11, 12, 2.2, b)
    c.set(10, 11, h)
    c.set(11, 11, h)
    # Crisp white/emerald plus sparkle in corner
    c.rect(22, 6, 26, 8, hex_rgba('#40c057'))
    c.rect(23, 5, 25, 9, hex_rgba('#40c057'))
    c.set(24, 7, WHITE)
    c.sparkle(7, 23, b, h)
    c.add_outline()
    return c


def draw_buff_arrows(pal):
    d, m, b, h = pal
    c = Canvas()
    # Triple rising RPG stat-up chevrons + aura base
    for ax, ay, sc in ((9, 18, 0.8), (16, 12, 1.0), (23, 18, 0.8)):
        w = int(round(4 * sc))
        c.poly([(ax, ay - w - 2), (ax - w - 1, ay), (ax + w + 1, ay)], d)
        c.rect(ax - w // 2 - 1, ay, ax + w // 2 + 1, ay + 6, d)
        c.poly([(ax, ay - w), (ax - w + 1, ay - 1), (ax + w - 1, ay - 1)], b)
        c.rect(ax - w // 2, ay - 1, ax + w // 2, ay + 5, m)
        c.set(ax, ay - w + 1, h)
    c.ellipse(16, 26, 10, 2.2, b)
    c.add_outline()
    return c


def draw_debuff_down(pal):
    d, m, b, h = pal
    c = Canvas()
    # Downward purple/amber debuff arrows + cracked ring
    for ax, ay in ((10, 13), (22, 13), (16, 19)):
        c.rect(ax - 2, ay - 6, ax + 2, ay, d)
        c.poly([(ax - 4, ay), (ax + 4, ay), (ax, ay + 5)], d)
        c.rect(ax - 1, ay - 5, ax + 1, ay, m)
        c.poly([(ax - 2.5, ay), (ax + 2.5, ay), (ax, ay + 3.5)], b)
        c.set(ax, ay + 1, h)
    c.sparkle(7, 24, b, h)
    c.sparkle(25, 24, b, h)
    c.add_outline()
    return c


# =====================================================================
# BESPOKE ICON CATALOG (~100+ Distinct 32x32 Pixel-Art Skill Icons!)
# =====================================================================

def build_all_icons():
    icons = {}

    # --- 1. ALL 36 REMAINING HANDCRAFTED SIGNATURE SKILLS ---

    # ice_beam: Diagonal frost laser + 6-point snowflake crystal head
    c = draw_beam(TYPE_PALETTES['ice'], diag=True)
    # Add crisp snowflake spikes at head
    for dx, dy in ((0, -4), (0, 4), (-4, 0), (4, 0)):
        c.line(23, 8, 23 + dx, 8 + dy, WHITE, 0.6)
    c.add_outline()
    icons['ice_beam'] = c

    # aura_sphere: Cobalt-cyan glowing chi sphere with tilted orbit ring
    c = Canvas()
    d, m, b, h = (hex_rgba('#1864ab'), hex_rgba('#228be6'), hex_rgba('#66d9e8'), WHITE)
    c.circle(16, 16, 8.6, d)
    c.circle(16, 16, 6.8, m)
    c.circle(15, 15, 4.6, b)
    c.circle(14, 14, 2.4, h)
    # Tilted glowing energy orbit
    for t_i in range(36):
        a = t_i * math.tau / 36
        ox = 16 + math.cos(a) * 11.5 * math.cos(0.55) - math.sin(a) * 4.2 * math.sin(0.55)
        oy = 16 + math.cos(a) * 11.5 * math.sin(0.55) + math.sin(a) * 4.2 * math.cos(0.55)
        if math.sin(a) > -0.2:
            c.circle(ox, oy, 0.9, h if t_i % 3 == 0 else b)
    c.sparkle(6, 7, b, h)
    c.sparkle(25, 24, b, h)
    c.add_outline()
    icons['aura_sphere'] = c

    # sacred_fire: Ho-Oh rainbow-gold sacred flame plume
    c = Canvas()
    c.circle(16, 19, 8.6, hex_rgba('#c92a2a'))
    c.poly([(8, 17), (16, 4), (24, 17)], hex_rgba('#e03131'))
    c.poly([(11, 20), (16, 6), (22, 20)], hex_rgba('#ff922b'))
    c.circle(16, 20, 6.2, hex_rgba('#ff5924'))
    c.poly([(12, 21), (16, 10), (20, 21)], hex_rgba('#ffd43b'))
    c.circle(16, 21, 3.6, hex_rgba('#fff9db'))
    c.circle(16, 21, 1.8, WHITE)
    # Rainbow sacred embers
    c.sparkle(6, 11, hex_rgba('#ffd43b'), WHITE)
    c.sparkle(25, 9, hex_rgba('#ff6b9d'), WHITE)
    c.sparkle(25, 23, hex_rgba('#66d9e8'), WHITE)
    c.add_outline()
    icons['sacred_fire'] = c

    # earthquake: Erupting earthen spikes + jagged fissure shockwave
    c = draw_spike_pillars(TYPE_PALETTES['ground'])
    c.line(5, 27, 27, 27, hex_rgba('#f59f00'), 1.0)
    c.add_outline()
    icons['earthquake'] = c

    # psychic_nova: Concentric glowing pink-violet PSI rings + star core
    c = Canvas()
    d, m, b, h = TYPE_PALETTES['psychic']
    c.circle(16, 16, 11.2, d)
    c.circle(16, 16, 9.2, m)
    c.circle(16, 16, 6.8, hex_rgba('#2b1535'))
    c.circle(16, 16, 5.4, b)
    c.diamond(16, 16, 3.4, h)
    c.sparkle(5, 7, b, WHITE)
    c.sparkle(26, 24, b, WHITE)
    c.add_outline()
    icons['psychic_nova'] = c

    # moonblast: Glowing crescent moon + pink lunar aura sparkles
    c = Canvas()
    d, m, b, h = (hex_rgba('#ae3ec9'), hex_rgba('#e599f7'), hex_rgba('#ffe066'), WHITE)
    c.circle(15, 16, 10.4, d)
    c.circle(15, 16, 9.0, b)
    c.circle(13, 14, 6.5, h)
    # Carve crescent shadow
    c.circle(20, 12, 7.6, (0, 0, 0, 0))
    # Restore moon tip glow & pink sparkles
    c.sparkle(23, 10, hex_rgba('#ff85c0'), WHITE, big=True)
    c.sparkle(24, 22, m, WHITE)
    c.sparkle(7, 25, m, WHITE)
    c.add_outline()
    icons['moonblast'] = c

    # dark_ruin: Triple dark-violet crescent slashes
    icons['dark_ruin'] = draw_claw(TYPE_PALETTES['dark'])

    # solar_beam: Blazing sun core + emerald-gold concentrated beam
    c = Canvas()
    c.line(8, 23, 26, 6, hex_rgba('#2b8a3e'), 4.2)
    c.line(8, 23, 26, 6, hex_rgba('#51cf66'), 2.8)
    c.line(8, 23, 26, 6, hex_rgba('#ffe066'), 1.6)
    c.line(9, 22, 26, 6, WHITE, 0.7)
    c.circle(9, 22, 5.6, hex_rgba('#f59f00'))
    c.circle(9, 22, 3.8, hex_rgba('#ffe066'))
    c.circle(9, 22, 2.0, WHITE)
    c.sparkle(13, 8, hex_rgba('#8ce99a'), WHITE)
    c.sparkle(24, 19, hex_rgba('#ffe066'), WHITE)
    c.add_outline()
    icons['solar_beam'] = c

    # flamethrower: Roaring multi-plume flame stream
    c = Canvas()
    d, m, b, h = TYPE_PALETTES['fire']
    for cx, cy, r in ((8, 20, 4.2), (13, 17, 5.5), (19, 14, 6.8), (24, 11, 5.2)):
        c.circle(cx, cy, r, d)
    for cx, cy, r in ((8, 20, 3.0), (13, 17, 4.2), (19, 14, 5.2), (24, 11, 3.6)):
        c.circle(cx, cy, r, m)
    for cx, cy, r in ((10, 19, 2.0), (16, 15, 3.0), (21, 13, 2.6)):
        c.circle(cx, cy, r, b)
    c.line(9, 19, 21, 13, h, 1.0)
    c.sparkle(10, 9, b, h)
    c.sparkle(23, 23, m, h)
    c.add_outline()
    icons['flamethrower'] = c

    # hydro_pump: Pressurized high-power water jet stream + spray droplets
    c = draw_beam(TYPE_PALETTES['water'], diag=False)
    c.circle(26, 10, 2.2, hex_rgba('#74c0fc'))
    c.circle(26, 22, 2.2, hex_rgba('#74c0fc'))
    c.add_outline()
    icons['hydro_pump'] = c

    # blizzard: Swirling icy tornado + bright snowflake
    c = draw_vortex(TYPE_PALETTES['ice'])
    c.sparkle(16, 8, hex_rgba('#99e9f2'), WHITE, big=True)
    c.add_outline()
    icons['blizzard'] = c

    # iron_defense: Heavy riveted steel knight shield
    icons['iron_defense'] = draw_shield(TYPE_PALETTES['steel'])

    # giga_drain: Emerald swirl with glowing drain orbs pulled to center
    c = Canvas()
    d, m, b, h = TYPE_PALETTES['grass']
    c.ring(16, 16, 7.5, 10.6, d, 0.2, 2.4)
    c.ring(16, 16, 7.5, 10.6, d, 3.3, 5.5)
    c.ring(16, 16, 8.2, 9.8, m, 0.3, 2.3)
    c.ring(16, 16, 8.2, 9.8, m, 3.4, 5.4)
    c.circle(16, 16, 5.2, d)
    c.circle(16, 16, 3.8, b)
    c.circle(15, 15, 1.8, h)
    for ox, oy in ((7, 9), (25, 10), (8, 24), (24, 23)):
        c.circle(ox, oy, 2.1, m)
        c.set(ox, oy, h)
    c.add_outline()
    icons['giga_drain'] = c

    # draco_meteor: Indigo-gold plunging dragon meteor
    icons['draco_meteor'] = draw_meteor(TYPE_PALETTES['dragon'])

    # sludge_bomb: Bubbling violet-acid sludge glob
    c = Canvas()
    d, m, b, h = TYPE_PALETTES['poison']
    c.circle(16, 18, 8.5, d)
    c.circle(15, 18, 6.8, m)
    c.circle(12, 13, 4.2, m)
    c.circle(21, 14, 3.6, m)
    c.circle(12, 12, 2.3, b)
    c.circle(18, 19, 2.8, h)  # Acid green toxic bubble
    c.set(17, 18, WHITE)
    c.circle(24, 8, 2.4, h)
    c.set(24, 7, WHITE)
    c.circle(8, 8, 1.9, b)
    c.add_outline()
    icons['sludge_bomb'] = c

    # stone_edge: Sharp crystalline rock spears
    icons['stone_edge'] = draw_spike_pillars(TYPE_PALETTES['rock'])

    # flash_cannon: Chrome-cyan metallic laser starburst
    icons['flash_cannon'] = draw_beam(TYPE_PALETTES['steel'], diag=True)

    # brave_bird: Blazing sky-blue & gold dive wing
    c = draw_wing_gust(TYPE_PALETTES['flying'])
    c.line(8, 21, 22, 9, hex_rgba('#ffd43b'), 1.2)
    c.add_outline()
    icons['brave_bird'] = c

    # dazzling_gleam: 8-point radiant fairy starburst
    icons['dazzling_gleam'] = draw_star_blast(TYPE_PALETTES['fairy'])

    # volt_tackle: High-voltage golden rushing meteor wrapped in bolts
    c = draw_meteor(TYPE_PALETTES['electric'])
    c.line(7, 13, 13, 11, WHITE, 0.7)
    c.line(18, 22, 25, 19, hex_rgba('#74c0fc'), 0.8)
    c.add_outline()
    icons['volt_tackle'] = c

    # close_combat: Blazing crimson martial fist
    icons['close_combat'] = draw_fist(TYPE_PALETTES['fighting'])

    # bug_buzz: Neon-lime concentric acoustic sonic wave rings
    icons['bug_buzz'] = draw_wave_ring(TYPE_PALETTES['bug'])

    # hyper_beam: Massive golden-crimson-white ultimate laser
    icons['hyper_beam'] = draw_beam((hex_rgba('#d9480f'), hex_rgba('#ff922b'), hex_rgba('#ffe066'), WHITE), diag=False)

    # protect_barrier: Luminous emerald-teal energy dome shield
    c = Canvas()
    d, m, b, h = (hex_rgba('#099268'), hex_rgba('#20c997'), hex_rgba('#96f2d7'), WHITE)
    c.circle(16, 17, 10.6, d)
    c.circle(16, 17, 8.8, m)
    c.circle(16, 17, 6.4, b)
    c.rect(5, 23, 27, 26, (0, 0, 0, 0))
    c.rect(6, 22, 26, 24, d)
    c.line(8, 23, 24, 23, h, 0.6)
    c.circle(12, 13, 2.2, h)
    c.sparkle(24, 8, b, h)
    c.add_outline()
    icons['protect_barrier'] = c

    # thunder_wave: Horizontal crackling zigzag electric pulse
    c = Canvas()
    d, m, b, h = TYPE_PALETTES['electric']
    pts = [(5, 16), (10, 10), (14, 21), (19, 10), (23, 21), (27, 15)]
    for i in range(len(pts) - 1):
        c.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], d, 2.4)
    for i in range(len(pts) - 1):
        c.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], m, 1.5)
    for i in range(len(pts) - 1):
        c.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], h, 0.6)
    c.sparkle(7, 8, hex_rgba('#74c0fc'), WHITE)
    c.sparkle(25, 24, b, WHITE)
    c.add_outline()
    icons['thunder_wave'] = c

    # tailwind: Sweeping S-curved twin sky-cyan gale wind ribbons with spiral curls!
    c = Canvas()
    d, m, b, h = TYPE_PALETTES['flying']
    for base_y, curl_dir, col_fill in ((12, -1, b), (21, 1, m)):
        prev_pt = None
        for t_i in range(18):
            t = t_i / 17.0
            x = 5 + t * 17
            y = base_y + math.sin(t * math.pi * 1.6) * 2.6 * curl_dir
            if prev_pt:
                c.line(prev_pt[0], prev_pt[1], x, y, d, 1.9)
                c.line(prev_pt[0], prev_pt[1], x, y, col_fill, 1.0)
                if t > 0.25:
                    c.set(x, y, h)
            prev_pt = (x, y)
        # Spiral curl loop at tip
        cx_c, cy_c = 22.5, base_y + curl_dir * 2.2
        c.ring(cx_c, cy_c, 2.2, 4.2, d, 0.2 if curl_dir > 0 else 2.2, 4.5 if curl_dir > 0 else 6.0)
        c.ring(cx_c, cy_c, 2.8, 3.6, h, 0.4 if curl_dir > 0 else 2.4, 4.2 if curl_dir > 0 else 5.8)
    c.sparkle(9, 6, b, WHITE)
    c.sparkle(13, 27, m, WHITE)
    c.add_outline()
    icons['tailwind'] = c

    # swords_dance: Crossed gleaming crimson-silver twin swords
    c = Canvas()
    # Left-to-right & right-to-left crossed blades
    c.line(7, 25, 25, 7, hex_rgba('#c92a2a'), 2.2)
    c.line(8, 24, 24, 8, hex_rgba('#dee2e6'), 1.3)
    c.line(9, 23, 24, 8, WHITE, 0.5)
    c.line(25, 25, 7, 7, hex_rgba('#c92a2a'), 2.2)
    c.line(24, 24, 8, 8, hex_rgba('#dee2e6'), 1.3)
    c.line(23, 23, 8, 8, WHITE, 0.5)
    # Golden hilts at bottom corners
    c.line(6, 20, 12, 26, hex_rgba('#f59f00'), 1.4)
    c.line(26, 20, 20, 26, hex_rgba('#f59f00'), 1.4)
    c.sparkle(16, 6, hex_rgba('#ff8787'), WHITE)
    c.add_outline()
    icons['swords_dance'] = c

    # calm_mind: Serene glowing violet-pink psychic eye/lotus aura
    c = Canvas()
    d, m, b, h = (hex_rgba('#7048e8'), hex_rgba('#ae3ec9'), hex_rgba('#f783ac'), WHITE)
    c.ellipse(16, 16, 11.2, 6.8, d)
    c.ellipse(16, 16, 9.2, 5.2, m)
    c.ellipse(16, 16, 6.8, 3.8, b)
    c.circle(16, 16, 3.2, hex_rgba('#3b0764'))
    c.circle(15, 15, 1.6, h)
    c.sparkle(16, 6, b, WHITE)
    c.sparkle(16, 26, b, WHITE)
    c.add_outline()
    icons['calm_mind'] = c

    # will_o_wisp: Trio of eerie spectral blue-violet ghost flames
    c = Canvas()
    for fx, fy, sc in ((10, 19, 0.8), (22, 18, 0.8), (16, 13, 1.0)):
        c.circle(fx, fy + 2, 4.4 * sc, hex_rgba('#4c6ef5'))
        c.poly([(fx - 4 * sc, fy + 1), (fx, fy - 7 * sc), (fx + 4 * sc, fy + 1)], hex_rgba('#7950f2'))
        c.circle(fx, fy + 2, 2.8 * sc, hex_rgba('#74c0fc'))
        c.circle(fx, fy + 2, 1.4 * sc, WHITE)
    c.add_outline()
    icons['will_o_wisp'] = c

    # synthesis: Radiant golden pixel sun over fresh emerald sprouts
    c = Canvas()
    c.circle(16, 12, 6.2, hex_rgba('#f59f00'))
    c.circle(16, 12, 4.4, hex_rgba('#ffd43b'))
    c.circle(15, 11, 2.2, WHITE)
    for ang in range(8):
        a = ang * math.pi / 4
        c.line(16 + math.cos(a) * 7.2, 12 + math.sin(a) * 7.2, 16 + math.cos(a) * 9.5, 12 + math.sin(a) * 9.5, hex_rgba('#ffe066'), 0.8)
    # Sprouting green leaves underneath
    c.ellipse(11, 23, 4.8, 2.8, hex_rgba('#2b8a3e'))
    c.ellipse(11, 22, 3.4, 1.8, hex_rgba('#69db7c'))
    c.ellipse(21, 23, 4.8, 2.8, hex_rgba('#2b8a3e'))
    c.ellipse(21, 22, 3.4, 1.8, hex_rgba('#69db7c'))
    c.rect(15, 21, 17, 27, hex_rgba('#2b8a3e'))
    c.add_outline()
    icons['synthesis'] = c

    # aqua_ring: Luminous circling aqua water halo ring + droplets
    c = Canvas()
    d, m, b, h = TYPE_PALETTES['water']
    c.ring(16, 16, 7.2, 11.4, d)
    c.ring(16, 16, 8.2, 10.4, m)
    c.ring(16, 16, 8.6, 9.8, b, 2.2, 5.2)
    c.circle(11, 9, 1.7, h)
    c.circle(23, 21, 2.0, b)
    c.sparkle(16, 16, b, h, big=True)
    c.add_outline()
    icons['aqua_ring'] = c

    # reflect_screen: Prismatic tilted reflective wall panel
    c = Canvas()
    c.poly([(8, 8), (24, 5), (24, 24), (8, 27)], hex_rgba('#364fc7'))
    c.poly([(10, 10), (22, 7), (22, 22), (10, 25)], hex_rgba('#748ffc'))
    c.line(11, 20, 21, 10, hex_rgba('#a5d8ff'), 2.0)
    c.line(13, 22, 21, 14, WHITE, 0.9)
    c.sparkle(6, 7, hex_rgba('#a5d8ff'), WHITE)
    c.sparkle(26, 24, hex_rgba('#ffd43b'), WHITE)
    c.add_outline()
    icons['reflect_screen'] = c

    # sleep_powder: Spore cloud puff + cute pixel Zzz
    c = Canvas()
    for cx, cy, r in ((11, 19, 5.2), (17, 21, 5.4), (21, 17, 4.6), (14, 15, 4.5)):
        c.circle(cx, cy, r, hex_rgba('#74b816'))
    for cx, cy, r in ((11, 19, 3.6), (17, 20, 3.8), (21, 17, 3.0), (14, 15, 3.2)):
        c.circle(cx, cy, r, hex_rgba('#c0eb75'))
    c.circle(14, 16, 2.0, hex_rgba('#f4fce3'))
    # Cute pixel "Z" floating upper-right
    c.rect(19, 6, 25, 7, hex_rgba('#9775fa'))
    c.line(25, 7, 19, 12, hex_rgba('#d0bfff'), 0.8)
    c.rect(19, 12, 25, 13, hex_rgba('#9775fa'))
    c.sparkle(7, 10, hex_rgba('#d0bfff'), WHITE)
    c.add_outline()
    icons['sleep_powder'] = c

    # helping_hand: Radiant pink-gold cheer starburst heart-clap
    c = Canvas()
    c.circle(16, 16, 10.2, hex_rgba('#d6336c'))
    c.circle(16, 16, 8.2, hex_rgba('#f783ac'))
    c.diamond(16, 16, 6.2, hex_rgba('#ffe066'))
    c.diamond(16, 16, 3.2, WHITE)
    c.sparkle(6, 7, hex_rgba('#ffe066'), WHITE)
    c.sparkle(26, 7, hex_rgba('#ffdeeb'), WHITE)
    c.sparkle(6, 25, hex_rgba('#ffdeeb'), WHITE)
    c.sparkle(26, 25, hex_rgba('#ffe066'), WHITE)
    c.add_outline()
    icons['helping_hand'] = c

    # dragon_dance: Coiling mystical purple-gold dragon aura vortex
    icons['dragon_dance'] = draw_vortex(TYPE_PALETTES['dragon'])

    # follow_me: Glowing crimson-pink target reticle spotlight
    c = Canvas()
    d, m, b, h = (hex_rgba('#c2255c'), hex_rgba('#f06595'), hex_rgba('#ffe066'), WHITE)
    c.ring(16, 16, 8.4, 11.4, d)
    c.ring(16, 16, 9.2, 10.6, m)
    c.ring(16, 16, 4.4, 6.6, b)
    c.circle(16, 16, 2.6, h)
    c.rect(15, 4, 17, 9, d)
    c.rect(15, 23, 17, 28, d)
    c.rect(4, 15, 9, 17, d)
    c.rect(23, 15, 28, 17, d)
    c.add_outline()
    icons['follow_me'] = c

    # --- 2. SEMANTIC MOVE-FAMILY PIXEL ICONS (Covering ALL 821 National Dex Moves!) ---

    # Elemental Fists (Fire / Ice / Electric / Steel / Normal)
    for t in ('fire', 'ice', 'electric', 'steel', 'normal', 'ghost', 'poison', 'grass'):
        icons[f'fist_{t}'] = draw_fist(TYPE_PALETTES[t])

    # Elemental Kicks
    for t in ('fighting', 'fire', 'normal', 'electric', 'dark'):
        icons[f'kick_{t}'] = draw_kick(TYPE_PALETTES[t])

    # Elemental Claws
    for t in ('dragon', 'ghost', 'normal', 'steel', 'ground', 'ice', 'poison'):
        icons[f'claw_{t}'] = draw_claw(TYPE_PALETTES[t])

    # Elemental Blades / Swords
    for t in ('grass', 'steel', 'psychic', 'flying', 'fighting', 'bug', 'water', 'fire', 'dark', 'normal'):
        icons[f'blade_{t}'] = draw_blade(TYPE_PALETTES[t])

    # Elemental Fangs / Bites
    for t in ('dark', 'fire', 'ice', 'electric', 'poison', 'psychic', 'dragon', 'normal', 'bug'):
        icons[f'fang_{t}'] = draw_fang(TYPE_PALETTES[t])

    # Elemental Beams / Rays / Cannons
    for t in ('normal', 'electric', 'psychic', 'water', 'dragon', 'bug', 'ghost', 'dark', 'fairy', 'poison', 'fire'):
        icons[f'beam_{t}'] = draw_beam(TYPE_PALETTES[t], diag=(t not in ('normal', 'water', 'dragon')))

    # Elemental Energy Orbs / Balls / Bombs
    for t in ('electric', 'grass', 'fire', 'water', 'psychic', 'ghost', 'dark', 'fairy', 'steel', 'normal', 'ice', 'rock', 'ground', 'bug', 'fighting', 'poison', 'dragon', 'flying'):
        icons[f'orb_{t}'] = draw_orb(TYPE_PALETTES[t])

    # Elemental Waves / Pulses / Novas
    for t in ('water', 'electric', 'fire', 'psychic', 'dark', 'dragon', 'ghost', 'poison', 'ground', 'normal', 'fairy', 'steel', 'ice', 'grass'):
        icons[f'wave_{t}'] = draw_wave_ring(TYPE_PALETTES[t])

    # Elemental Vortexes / Storms
    for t in ('flying', 'fire', 'water', 'ground', 'psychic', 'ghost', 'dark', 'bug', 'grass'):
        icons[f'vortex_{t}'] = draw_vortex(TYPE_PALETTES[t])

    # Elemental Shields / Barriers
    for t in ('psychic', 'ice', 'water', 'grass', 'fire', 'rock', 'normal', 'fairy', 'dragon', 'dark'):
        icons[f'shield_{t}'] = draw_shield(TYPE_PALETTES[t])

    # Elemental Wings / Feathers
    for t in ('flying', 'steel', 'dragon', 'bug', 'fire', 'fairy', 'dark'):
        icons[f'wing_{t}'] = draw_wing_gust(TYPE_PALETTES[t])

    # Elemental Spikes / Pillars
    for t in ('ice', 'steel', 'poison', 'grass', 'dark'):
        icons[f'pillar_{t}'] = draw_spike_pillars(TYPE_PALETTES[t])

    # Elemental Droplets / Splashes
    for t in ('water', 'poison', 'ground', 'fire', 'ice'):
        icons[f'drop_{t}'] = draw_droplet_splash(TYPE_PALETTES[t])

    # Elemental Starbursts / Explosions
    for t in ('fire', 'normal', 'electric', 'rock', 'psychic', 'stellar', 'dragon', 'ice'):
        icons[f'star_{t}'] = draw_star_blast(TYPE_PALETTES[t])

    # Elemental Meteors / Diving Crashes
    for t in ('fire', 'rock', 'steel', 'flying', 'psychic', 'ice'):
        icons[f'meteor_{t}'] = draw_meteor(TYPE_PALETTES[t])

    # Elemental Stat Buffs & Debuffs
    for t in ('fire', 'water', 'electric', 'grass', 'psychic', 'dragon', 'steel', 'normal', 'fighting', 'flying', 'fairy', 'dark', 'rock', 'bug'):
        icons[f'buff_{t}'] = draw_buff_arrows(TYPE_PALETTES[t])
    for t in ('dark', 'poison', 'ghost', 'psychic', 'normal', 'ground', 'ice', 'bug', 'fairy', 'steel'):
        icons[f'debuff_{t}'] = draw_debuff_down(TYPE_PALETTES[t])

    # Elemental Heal Hearts
    for t in ('grass', 'fairy', 'water', 'normal', 'psychic'):
        icons[f'heal_{t}'] = draw_heal_heart(TYPE_PALETTES[t])

    # --- 3. SPECIAL ICONIC THEME PIXEL ART (Sound, Coins, Seeds, Flowers, Web, Weather, Hazards, Substitute, Skull, Horn, Tail!) ---

    # sound_note: Bright musical eighth-note + sound arcs (Sing, Perish Song, Boomburst, Hyper Voice, Round)
    c = Canvas()
    c.ellipse(10, 23, 4.2, 3.2, hex_rgba('#f06595'))
    c.ellipse(10, 22, 2.5, 1.8, hex_rgba('#ffdeeb'))
    c.ellipse(21, 20, 4.2, 3.2, hex_rgba('#339af0'))
    c.ellipse(21, 19, 2.5, 1.8, hex_rgba('#a5d8ff'))
    c.rect(13, 9, 15, 22, hex_rgba('#f06595'))
    c.rect(24, 6, 26, 19, hex_rgba('#339af0'))
    c.poly([(13, 8), (26, 5), (26, 10), (13, 13)], hex_rgba('#ffd43b'))
    c.sparkle(7, 10, hex_rgba('#ffe066'), WHITE)
    c.add_outline()
    icons['sound_note'] = c

    # gold_coin: Gleaming golden pixel coin + sparkles (Pay Day, Make It Rain, Happy Hour)
    c = Canvas()
    c.circle(16, 16, 10.2, hex_rgba('#e67700'))
    c.circle(16, 16, 8.2, hex_rgba('#fcc419'))
    c.circle(15, 15, 6.2, hex_rgba('#ffe066'))
    c.rect(14, 11, 18, 21, hex_rgba('#e67700'))
    c.rect(15, 12, 17, 20, WHITE)
    c.sparkle(6, 7, hex_rgba('#ffe066'), WHITE)
    c.sparkle(25, 24, hex_rgba('#ffd43b'), WHITE)
    c.add_outline()
    icons['gold_coin'] = c

    # grass_seed: Trio of glowing emerald seeds (Leech Seed, Bullet Seed, Seed Bomb)
    c = Canvas()
    for sx, sy in ((10, 12), (21, 11), (15, 22)):
        c.ellipse(sx, sy, 4.2, 5.2, hex_rgba('#2b8a3e'))
        c.ellipse(sx, sy, 2.8, 3.6, hex_rgba('#69db7c'))
        c.set(sx - 1, sy - 1, WHITE)
    c.add_outline()
    icons['grass_seed'] = c

    # flower_petal: Blooming pink-emerald pixel blossom (Petal Dance, Petal Blizzard, Aromatherapy)
    c = Canvas()
    for a_i in range(5):
        a = a_i * math.tau / 5 - math.pi / 2
        px = 16 + math.cos(a) * 6.5
        py = 16 + math.sin(a) * 6.5
        c.circle(px, py, 4.6, hex_rgba('#f06595'))
        c.circle(px, py, 3.0, hex_rgba('#fcc2d7'))
    c.circle(16, 16, 3.8, hex_rgba('#fcc419'))
    c.circle(15, 15, 1.8, WHITE)
    c.add_outline()
    icons['flower_petal'] = c

    # vine_whip: Coiling vibrant emerald vines with thorns
    c = Canvas()
    for t_i in range(28):
        t = t_i / 27.0
        x = 6 + t * 20
        y = 24 - t * 17 + math.sin(t * math.pi * 2.5) * 4.2
        c.circle(x, y, 2.2, hex_rgba('#2b8a3e'))
        c.circle(x, y, 1.2, hex_rgba('#69db7c'))
    c.sparkle(25, 7, hex_rgba('#b2f2bb'), WHITE)
    c.add_outline()
    icons['vine_whip'] = c

    # toxic_skull: Ominous purple-acid pixel skull (Toxic, Gastro Acid, Venoshock)
    c = Canvas()
    c.circle(16, 14, 8.2, hex_rgba('#9c36b5'))
    c.circle(16, 14, 6.6, hex_rgba('#da77f2'))
    c.rect(11, 20, 21, 25, hex_rgba('#9c36b5'))
    c.rect(12, 20, 20, 24, hex_rgba('#e599f7'))
    c.circle(13, 14, 2.1, hex_rgba('#1c1926'))
    c.circle(19, 14, 2.1, hex_rgba('#1c1926'))
    c.set(13, 14, hex_rgba('#d8f5a2'))
    c.set(19, 14, hex_rgba('#d8f5a2'))
    c.rect(14, 21, 14, 24, hex_rgba('#1c1926'))
    c.rect(18, 21, 18, 24, hex_rgba('#1c1926'))
    c.sparkle(6, 7, hex_rgba('#d8f5a2'), WHITE)
    c.add_outline()
    icons['toxic_skull'] = c

    # silk_web: Crisp silver-lime spider web (String Shot, Sticky Web, Electroweb)
    c = Canvas()
    for a_i in range(8):
        a = a_i * math.pi / 4
        c.line(16, 16, 16 + math.cos(a) * 11, 16 + math.sin(a) * 11, hex_rgba('#dee2e6'), 0.7)
    c.ring(16, 16, 4.5, 5.5, WHITE)
    c.ring(16, 16, 8.8, 9.8, hex_rgba('#c0eb75'))
    c.circle(16, 16, 2.0, WHITE)
    c.add_outline()
    icons['silk_web'] = c

    # bug_sting: Sharp twin toxic-lime stinger needles (Pin Missile, Twineedle, Fell Stinger)
    c = Canvas()
    for ox, oy in ((-4, -3), (3, 3)):
        c.poly([(7 + ox, 21 + oy), (22 + ox, 8 + oy), (13 + ox, 23 + oy)], hex_rgba('#5c940d'))
        c.line(9 + ox, 20 + oy, 21 + ox, 9 + oy, hex_rgba('#c0eb75'), 1.0)
        c.set(21 + ox, 9 + oy, WHITE)
    c.add_outline()
    icons['bug_sting'] = c

    # weather_sun: Blazing sun (Sunny Day, Morning Sun, Solar Blade)
    c = Canvas()
    c.circle(16, 16, 7.2, hex_rgba('#ff5924'))
    c.circle(16, 16, 5.5, hex_rgba('#fcc419'))
    c.circle(15, 15, 3.0, WHITE)
    for i in range(8):
        a = i * math.pi / 4
        c.line(16 + math.cos(a) * 8.4, 16 + math.sin(a) * 8.4, 16 + math.cos(a) * 11.4, 16 + math.sin(a) * 11.4, hex_rgba('#ffd43b'), 1.1)
    c.add_outline()
    icons['weather_sun'] = c

    # weather_rain: Rainstorm cloud + blue droplets (Rain Dance, Thunder, Hurricane)
    c = Canvas()
    for cx, cy, r in ((11, 13, 5.0), (17, 11, 5.6), (22, 14, 4.4)):
        c.circle(cx, cy, r, hex_rgba('#495057'))
    for cx, cy, r in ((11, 13, 3.5), (17, 11, 4.2), (22, 14, 3.0)):
        c.circle(cx, cy, r, hex_rgba('#adb5bd'))
    for rx in (10, 16, 22):
        c.line(rx, 20, rx - 1, 25, hex_rgba('#339af0'), 1.1)
        c.set(rx, 21, hex_rgba('#a5d8ff'))
    c.add_outline()
    icons['weather_rain'] = c

    # weather_snow: Frosty snowflake cloud (Hail, Snowscape, Powder Snow)
    c = Canvas()
    for cx, cy, r in ((11, 12, 4.8), (17, 10, 5.4), (22, 13, 4.2)):
        c.circle(cx, cy, r, hex_rgba('#74c0fc'))
    for cx, cy, r in ((11, 12, 3.4), (17, 10, 4.0), (22, 13, 2.8)):
        c.circle(cx, cy, r, WHITE)
    c.sparkle(10, 23, hex_rgba('#99e9f2'), WHITE)
    c.sparkle(17, 25, hex_rgba('#66d9e8'), WHITE)
    c.sparkle(23, 22, hex_rgba('#99e9f2'), WHITE)
    c.add_outline()
    icons['weather_snow'] = c

    # power_gem: Sparkling faceted crystal gem (Power Gem, Diamond Storm, Crystal moves)
    c = Canvas()
    c.poly([(16, 4), (26, 13), (21, 26), (11, 26), (6, 13)], hex_rgba('#b07d3b'))
    c.poly([(16, 6), (24, 13), (20, 24), (12, 24), (8, 13)], hex_rgba('#ffd43b'))
    c.poly([(16, 6), (12, 13), (16, 22), (20, 13)], hex_rgba('#fff9db'))
    c.set(15, 11, WHITE)
    c.sparkle(6, 7, hex_rgba('#ffe066'), WHITE)
    c.sparkle(26, 23, hex_rgba('#ffe066'), WHITE)
    c.add_outline()
    icons['power_gem'] = c

    # rock_boulder: Chunky faceted pixel boulder (Rock Throw, Rock Slide, Rollout)
    c = Canvas()
    c.poly([(7, 13), (13, 6), (23, 8), (26, 17), (21, 26), (10, 25), (6, 19)], hex_rgba('#5c4033'))
    c.poly([(9, 14), (14, 8), (22, 10), (24, 17), (20, 24), (11, 23), (8, 19)], hex_rgba('#9c6644'))
    c.poly([(10, 13), (14, 9), (20, 11), (18, 16), (11, 16)], hex_rgba('#d4a373'))
    c.line(13, 10, 18, 11, hex_rgba('#faedcd'), 0.8)
    c.line(14, 16, 20, 21, hex_rgba('#5c4033'), 0.8)
    c.add_outline()
    icons['rock_boulder'] = c

    # steel_gear: Spinning metallic gear (Shift Gear, Gear Grind, Iron Head, Gyro Ball)
    c = Canvas()
    c.circle(16, 16, 8.6, hex_rgba('#495057'))
    for i in range(8):
        a = i * math.pi / 4
        c.circle(16 + math.cos(a) * 9.6, 16 + math.sin(a) * 9.6, 2.3, hex_rgba('#495057'))
    c.circle(16, 16, 7.0, hex_rgba('#adb5bd'))
    for i in range(8):
        a = i * math.pi / 4
        c.circle(16 + math.cos(a) * 9.4, 16 + math.sin(a) * 9.4, 1.4, hex_rgba('#dee2e6'))
    c.circle(16, 16, 3.4, hex_rgba('#212529'))
    c.circle(14, 11, 1.5, WHITE)
    c.add_outline()
    icons['steel_gear'] = c

    # ghost_eye: Eerie glowing cursed eye (Mean Look, Glare, Night Shade, Hex, Shadow Sneak)
    c = Canvas()
    c.ellipse(16, 16, 11.2, 7.4, hex_rgba('#3b0764'))
    c.ellipse(16, 16, 9.2, 5.6, hex_rgba('#7950f2'))
    c.ellipse(16, 16, 6.2, 4.4, hex_rgba('#ffec99'))
    c.ellipse(16, 16, 2.2, 4.0, hex_rgba('#c92a2a'))
    c.set(14, 14, WHITE)
    c.sparkle(6, 8, hex_rgba('#b197fc'), WHITE)
    c.sparkle(26, 24, hex_rgba('#b197fc'), WHITE)
    c.add_outline()
    icons['ghost_eye'] = c

    # trick_room: Glowing neon-magenta warp cube grid (Trick Room, Magic Room, Wonder Room, Gravity)
    c = Canvas()
    c.rect(6, 6, 26, 26, hex_rgba('#5f3dc4'))
    c.rect(8, 8, 24, 24, hex_rgba('#2b1535'))
    for g in (12, 16, 20):
        c.line(8, g, 24, g, hex_rgba('#f06595'), 0.6)
        c.line(g, 8, g, 24, hex_rgba('#74c0fc'), 0.6)
    c.diamond(16, 16, 4.0, hex_rgba('#ffe066'))
    c.diamond(16, 16, 1.8, WHITE)
    c.add_outline()
    icons['trick_room'] = c

    # substitute_doll: Iconic cute green Pokémon Substitute plushie doll!!
    c = Canvas()
    c.ellipse(16, 20, 7.8, 6.2, hex_rgba('#2b8a3e'))
    c.ellipse(16, 20, 6.2, 4.8, hex_rgba('#51cf66'))
    c.ellipse(16, 21, 4.0, 3.0, hex_rgba('#fff9db'))
    c.circle(16, 12, 5.8, hex_rgba('#2b8a3e'))
    c.circle(16, 12, 4.5, hex_rgba('#69db7c'))
    # Cute ears
    c.circle(11, 7, 2.2, hex_rgba('#2b8a3e'))
    c.circle(21, 7, 2.2, hex_rgba('#2b8a3e'))
    c.set(14, 11, hex_rgba('#1c1926'))
    c.set(18, 11, hex_rgba('#1c1926'))
    c.add_outline()
    icons['substitute_doll'] = c

    # horn_drill: Spiraling silver-gold piercing drill horn (Horn Drill, Megahorn, Drill Run, Smart Strike)
    c = Canvas()
    c.poly([(7, 24), (25, 6), (17, 25)], hex_rgba('#5c6670'))
    c.poly([(9, 23), (24, 7), (16, 24)], hex_rgba('#ced4da'))
    c.line(10, 21, 17, 23, hex_rgba('#868e96'), 0.8)
    c.line(13, 17, 19, 19, hex_rgba('#868e96'), 0.8)
    c.line(16, 13, 21, 15, hex_rgba('#868e96'), 0.8)
    c.line(11, 21, 23, 8, WHITE, 0.7)
    c.sparkle(25, 7, hex_rgba('#ffe066'), WHITE)
    c.add_outline()
    icons['horn_drill'] = c

    # tail_whip: Sweeping curved kinetic tail strike (Iron Tail, Aqua Tail, Dragon Tail, Tail Glow)
    c = Canvas()
    for t_i in range(28):
        t = t_i / 27.0
        a = 0.6 + t * 3.9
        r = 9.5 - t * 3.0
        x = 16 + math.cos(a) * r
        y = 16 + math.sin(a) * r
        w = 1.2 + (1 - t) * 2.2
        c.circle(x, y, w + 0.5, hex_rgba('#e67700'))
        c.circle(x, y, w - 0.3, hex_rgba('#ffe066') if t < 0.5 else WHITE)
    c.sparkle(24, 9, hex_rgba('#ffe066'), WHITE)
    c.add_outline()
    icons['tail_whip'] = c

    # hazard_spikes: Scattered sharp caltrop spikes (Spikes, Toxic Spikes, Stealth Rock)
    c = Canvas()
    for sx, sy, col_d, col_b in (
        (10, 21, hex_rgba('#5c4033'), hex_rgba('#d4a373')),
        (22, 21, hex_rgba('#5c4033'), hex_rgba('#d4a373')),
        (16, 15, hex_rgba('#7f4f24'), hex_rgba('#ffe8cc')),
    ):
        c.poly([(sx - 5, sy + 4), (sx, sy - 6), (sx + 5, sy + 4)], col_d)
        c.poly([(sx - 3, sy + 3), (sx, sy - 4), (sx + 2, sy + 3)], col_b)
        c.set(sx, sy - 3, WHITE)
    c.add_outline()
    icons['hazard_spikes'] = c

    # speed_dash: Twin golden-cyan lightning speed streaks (Quick Attack, Extreme Speed, Agility)
    c = Canvas()
    c.poly([(5, 22), (24, 8), (19, 17), (27, 14), (10, 26), (14, 18)], hex_rgba('#1971c2'))
    c.poly([(8, 21), (22, 10), (17, 17), (24, 15), (12, 24), (15, 18)], hex_rgba('#74c0fc'))
    c.line(10, 20, 22, 10, WHITE, 0.8)
    c.sparkle(25, 7, hex_rgba('#ffe066'), WHITE)
    c.add_outline()
    icons['speed_dash'] = c

    # fairy_kiss: Glowing sweet pink kiss / charm hearts (Draining Kiss, Sweet Kiss, Attract, Charm)
    c = Canvas()
    for hx, hy, r, col_d, col_b in (
        (13, 18, 5.2, hex_rgba('#c2255c'), hex_rgba('#ff85c0')),
        (21, 11, 3.8, hex_rgba('#e64980'), hex_rgba('#fcc2d7')),
    ):
        c.circle(hx - r * 0.48, hy - r * 0.25, r * 0.65, col_d)
        c.circle(hx + r * 0.48, hy - r * 0.25, r * 0.65, col_d)
        c.poly([(hx - r * 1.05, hy - r * 0.05), (hx + r * 1.05, hy - r * 0.05), (hx, hy + r * 1.1)], col_d)
        c.circle(hx - r * 0.45, hy - r * 0.25, r * 0.45, col_b)
        c.circle(hx + r * 0.45, hy - r * 0.25, r * 0.45, col_b)
        c.poly([(hx - r * 0.78, hy), (hx + r * 0.78, hy), (hx, hy + r * 0.82)], col_b)
        c.set(hx - r * 0.45, hy - r * 0.35, WHITE)
    c.sparkle(7, 8, hex_rgba('#ffe066'), WHITE)
    c.sparkle(25, 24, hex_rgba('#ffdeeb'), WHITE)
    c.add_outline()
    icons['fairy_kiss'] = c

    # --- 4. NEW HIGH-CONTRAST SILHOUETTE FAMILIES (Eliminating same-type repetition!) ---

    def draw_tackle_crash(pal):
        d, m, b, h = pal
        c = Canvas()
        # Directional motion streaks (bottom-left -> center)
        c.line(4, 24, 13, 17, m, 1.4)
        c.line(6, 27, 15, 20, b, 1.1)
        c.line(4, 19, 11, 14, d, 1.0)
        # Spiky cartoon impact burst upper-right
        pts = []
        for i in range(16):
            a = i * math.tau / 16
            r = 10.6 if i % 2 == 0 else 5.0
            pts.append((18 + math.cos(a) * r, 14 + math.sin(a) * r))
        c.poly(pts, d)
        pts2 = []
        for i in range(16):
            a = i * math.tau / 16
            r = 8.2 if i % 2 == 0 else 3.8
            pts2.append((18 + math.cos(a) * r, 14 + math.sin(a) * r))
        c.poly(pts2, m)
        c.circle(18, 14, 4.2, b)
        c.diamond(18, 14, 2.2, h)
        c.sparkle(8, 8, b, h)
        c.add_outline()
        return c

    def draw_terrain_field(pal):
        d, m, b, h = pal
        c = Canvas()
        # Isometric glowing terrain floor diamond + 3 rising energy motes
        c.poly([(16, 13), (28, 19), (16, 26), (4, 19)], d)
        c.poly([(16, 15), (25, 19), (16, 24), (7, 19)], m)
        c.line(10, 19, 22, 19, b, 0.7)
        c.line(16, 16, 16, 23, b, 0.7)
        # Rising vertical terrain aura streams
        for sx, top_y in ((10, 8), (16, 5), (22, 9)):
            c.line(sx, 18, sx, top_y, b, 1.1)
            c.line(sx, 17, sx, top_y + 1, h, 0.6)
            c.sparkle(sx, top_y, b, h)
        c.add_outline()
        return c

    def draw_aura_flare(pal):
        d, m, b, h = pal
        c = Canvas()
        # Sweeping rising twin energy ribbons wrapping a glowing spirit core
        for side in (-1, 1):
            for t_i in range(22):
                t = t_i / 21.0
                x = 16 + side * (8.5 * math.sin(t * math.pi * 1.15) * (1.0 - t * 0.35))
                y = 26 - t * 20
                w = 1.1 + (1.0 - t) * 1.8
                c.circle(x, y, w + 0.6, d)
                c.circle(x, y, w - 0.2, m if t < 0.5 else b)
        c.circle(16, 18, 5.2, d)
        c.circle(16, 18, 3.8, b)
        c.diamond(16, 18, 2.0, h)
        c.sparkle(16, 6, b, h, big=True)
        c.add_outline()
        return c

    def draw_ring_pulse(pal):
        d, m, b, h = pal
        c = Canvas()
        # Forward-propagating 3 crescent sonic/energy wave arcs (left -> right!)
        for cx, r_in, r_out in ((7, 4.2, 6.2), (11, 7.6, 10.0), (14, 11.2, 13.6)):
            c.ring(cx, 16, r_in - 0.5, r_out + 0.5, d, -0.95, 0.95)
            c.ring(cx, 16, r_in + 0.2, r_out - 0.2, m, -0.88, 0.88)
            c.ring(cx, 16, r_in + 0.7, r_out - 0.7, b, -0.75, 0.75)
        c.circle(7, 16, 3.2, b)
        c.diamond(7, 16, 1.5, h)
        c.sparkle(25, 7, b, h)
        c.sparkle(25, 25, m, h)
        c.add_outline()
        return c

    def draw_cross_slash(pal):
        d, m, b, h = pal
        c = Canvas()
        # Fierce X-shaped twin curved slash blades
        for (x0, y0, x1, y1) in ((6, 6, 26, 26), (26, 6, 6, 26)):
            c.line(x0, y0, x1, y1, d, 2.9)
            c.line(x0, y0, x1, y1, m, 1.9)
            c.line(x0, y0, x1, y1, b, 1.0)
        c.diamond(16, 16, 4.4, b)
        c.diamond(16, 16, 2.2, h)
        c.sparkle(16, 5, b, h)
        c.sparkle(16, 27, b, h)
        c.add_outline()
        return c

    def draw_rain_barrage(pal):
        d, m, b, h = pal
        c = Canvas()
        # Trio of parallel diagonal energy darts / shards flying down-right
        for ox, oy in ((-5, -4), (1, 1), (6, -5)):
            x0, y0 = 10 + ox, 10 + oy
            x1, y1 = 19 + ox, 22 + oy
            c.poly([(x0 - 2, y0), (x0 + 2, y0 - 2), (x1, y1), (x0 - 3, y0 + 3)], d)
            c.line(x0, y0, x1 - 1, y1 - 1, m, 1.5)
            c.line(x0 + 1, y0, x1 - 2, y1 - 2, b, 0.8)
            c.set(x1 - 1, y1 - 1, h)
        c.sparkle(7, 24, b, h)
        c.sparkle(25, 8, b, h)
        c.add_outline()
        return c

    def draw_sigil_hex(pal):
        d, m, b, h = pal
        c = Canvas()
        # Mystical hexagon seal + inner rune diamond
        pts = [(16 + math.cos(i * math.tau / 6 - math.pi / 2) * 10.6,
                16 + math.sin(i * math.tau / 6 - math.pi / 2) * 10.6) for i in range(6)]
        c.poly(pts, d)
        pts_in = [(16 + math.cos(i * math.tau / 6 - math.pi / 2) * 8.2,
                   16 + math.sin(i * math.tau / 6 - math.pi / 2) * 8.2) for i in range(6)]
        c.poly(pts_in, m)
        c.ring(16, 16, 5.2, 6.6, b)
        c.diamond(16, 16, 4.0, b)
        c.diamond(16, 16, 1.8, h)
        c.sparkle(6, 7, b, h)
        c.sparkle(26, 25, b, h)
        c.add_outline()
        return c

    # Parameterized family expansions
    for t in ('normal', 'fire', 'electric', 'water', 'fighting', 'rock', 'steel', 'ground', 'dragon', 'dark', 'grass', 'ice', 'bug', 'flying'):
        icons[f'crash_{t}'] = draw_tackle_crash(TYPE_PALETTES[t])
    for t in ('electric', 'grass', 'fairy', 'psychic', 'ground', 'ice'):
        icons[f'terrain_{t}'] = draw_terrain_field(TYPE_PALETTES[t])
    for t in ('fire', 'electric', 'water', 'grass', 'fighting', 'psychic', 'dragon', 'dark', 'ghost', 'fairy', 'steel', 'normal', 'ice', 'poison', 'flying', 'rock'):
        icons[f'aura_{t}'] = draw_aura_flare(TYPE_PALETTES[t])
    for t in ('dark', 'dragon', 'water', 'electric', 'psychic', 'fire', 'fairy', 'normal', 'ghost', 'bug', 'ice', 'steel', 'fighting', 'grass', 'poison', 'ground'):
        icons[f'pulse_{t}'] = draw_ring_pulse(TYPE_PALETTES[t])
    for t in ('fighting', 'bug', 'dark', 'steel', 'fire', 'electric', 'grass', 'psychic', 'dragon', 'normal', 'poison', 'water', 'ghost', 'flying', 'ice', 'rock'):
        icons[f'cross_{t}'] = draw_cross_slash(TYPE_PALETTES[t])
    for t in ('ice', 'rock', 'fire', 'water', 'electric', 'grass', 'bug', 'fairy', 'dragon', 'normal', 'dark', 'psychic', 'steel', 'poison', 'flying', 'ground'):
        icons[f'barrage_{t}'] = draw_rain_barrage(TYPE_PALETTES[t])
    for t in ('psychic', 'ghost', 'dark', 'fairy', 'electric', 'fire', 'ice', 'poison', 'normal', 'dragon', 'grass', 'water', 'steel', 'fighting'):
        icons[f'sigil_{t}'] = draw_sigil_hex(TYPE_PALETTES[t])

    # Fill missing high-demand type entries in existing families
    for t in ('fighting', 'dark', 'dragon', 'rock', 'ground'):
        icons[f'fist_{t}'] = draw_fist(TYPE_PALETTES[t])
    for t in ('grass', 'ice', 'steel', 'dragon'):
        icons[f'kick_{t}'] = draw_kick(TYPE_PALETTES[t])
    for t in ('fire', 'dark', 'bug', 'fighting', 'electric'):
        icons[f'claw_{t}'] = draw_claw(TYPE_PALETTES[t])
    for t in ('electric', 'ghost', 'ice', 'dragon'):
        icons[f'blade_{t}'] = draw_blade(TYPE_PALETTES[t])
    for t in ('ice', 'grass', 'steel', 'rock', 'fighting'):
        icons[f'beam_{t}'] = draw_beam(TYPE_PALETTES[t], diag=True)
    for t in ('electric', 'fighting', 'dragon'):
        icons[f'vortex_{t}'] = draw_vortex(TYPE_PALETTES[t])
    for t in ('electric', 'fighting', 'steel'):
        icons[f'shield_{t}'] = draw_shield(TYPE_PALETTES[t])
    for t in ('electric', 'fire', 'water', 'rock'):
        icons[f'pillar_{t}'] = draw_spike_pillars(TYPE_PALETTES[t])
    for t in ('ghost', 'ice', 'poison', 'ground'):
        icons[f'buff_{t}'] = draw_buff_arrows(TYPE_PALETTES[t])
    for t in ('electric', 'fire', 'water', 'grass', 'fighting', 'flying', 'dragon', 'rock'):
        icons[f'debuff_{t}'] = draw_debuff_down(TYPE_PALETTES[t])

    # --- 5. BESPOKE SIGNATURE MOVE PIXEL SILHOUETTES (Electric / Water / Fire / Combat / Psychic) ---

    # thunder_cloud: Dark storm cloud + dramatic vertical lightning strike (Thunder, Wildbolt Storm)
    c = Canvas()
    for cx, cy, r in ((10, 10, 4.6), (16, 8, 5.2), (22, 10, 4.4)):
        c.circle(cx, cy, r, hex_rgba('#343a40'))
    for cx, cy, r in ((10, 10, 3.2), (16, 8, 3.8), (22, 10, 3.0)):
        c.circle(cx, cy, r, hex_rgba('#868e96'))
    c.poly([(16, 11), (11, 19), (16, 19), (13, 28), (22, 17), (17, 17), (20, 11)], hex_rgba('#e67700'))
    c.poly([(16, 12), (12, 18), (17, 18), (14, 26), (20, 18), (16, 18), (19, 12)], hex_rgba('#ffd43b'))
    c.line(16, 13, 15, 22, WHITE, 0.6)
    c.add_outline()
    icons['thunder_cloud'] = c

    # volt_surge: Twin crossing cyan-gold electrical discharge arcs (Discharge, Shock Wave, Thunder Shock)
    c = Canvas()
    c.circle(16, 16, 5.4, hex_rgba('#e67700'))
    c.circle(16, 16, 3.8, hex_rgba('#ffd43b'))
    for pts in (
        [(16, 16), (10, 10), (13, 8), (6, 5)],
        [(16, 16), (22, 10), (19, 8), (26, 5)],
        [(16, 16), (10, 22), (13, 24), (6, 27)],
        [(16, 16), (22, 22), (19, 24), (26, 27)],
    ):
        for i in range(len(pts) - 1):
            c.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], hex_rgba('#e67700'), 1.3)
            c.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], hex_rgba('#ffec99'), 0.6)
    c.diamond(16, 16, 2.2, WHITE)
    c.add_outline()
    icons['volt_surge'] = c

    # volt_switch: Circular electric swap arrows (Volt Switch, Spark, Zippy Zap)
    c = Canvas()
    c.ring(16, 16, 7.0, 10.2, hex_rgba('#e67700'), 0.3, 2.8)
    c.ring(16, 16, 7.6, 9.6, hex_rgba('#ffd43b'), 0.4, 2.7)
    c.ring(16, 16, 7.0, 10.2, hex_rgba('#1971c2'), 3.45, 5.95)
    c.ring(16, 16, 7.6, 9.6, hex_rgba('#74c0fc'), 3.55, 5.85)
    c.poly([(24, 15), (27, 21), (20, 20)], hex_rgba('#ffd43b'))
    c.poly([(8, 17), (5, 11), (12, 12)], hex_rgba('#74c0fc'))
    c.diamond(16, 16, 3.6, hex_rgba('#ffd43b'))
    c.diamond(16, 16, 1.8, WHITE)
    c.add_outline()
    icons['volt_switch'] = c

    # volt_crown: Radiant multi-bolt golden starburst (10,000,000 Volt Thunderbolt, Rising Voltage, Catastropika)
    c = Canvas()
    for a_i in range(6):
        a = a_i * math.tau / 6
        x1, y1 = 16 + math.cos(a) * 11.5, 16 + math.sin(a) * 11.5
        xm, ym = 16 + math.cos(a + 0.22) * 6.0, 16 + math.sin(a + 0.22) * 6.0
        c.line(16, 16, xm, ym, hex_rgba('#e67700'), 1.8)
        c.line(xm, ym, x1, y1, hex_rgba('#e67700'), 1.5)
        c.line(16, 16, xm, ym, hex_rgba('#ffd43b'), 0.9)
        c.line(xm, ym, x1, y1, WHITE, 0.7)
    c.circle(16, 16, 5.0, hex_rgba('#ff922b'))
    c.circle(16, 16, 3.4, hex_rgba('#fff3bf'))
    c.diamond(16, 16, 1.8, WHITE)
    c.add_outline()
    icons['volt_crown'] = c

    # magnet_rise: Classic horseshoe magnet with cyan levitation field (Magnet Rise, Magnetic Flux)
    c = Canvas()
    c.ring(16, 14, 5.5, 9.6, hex_rgba('#c92a2a'), math.pi, math.tau)
    c.ring(16, 14, 6.4, 8.7, hex_rgba('#ff6b6b'), math.pi, math.tau)
    c.rect(7, 14, 11, 22, hex_rgba('#c92a2a'))
    c.rect(8, 14, 10, 21, hex_rgba('#ff6b6b'))
    c.rect(21, 14, 25, 22, hex_rgba('#1864ab'))
    c.rect(22, 14, 24, 21, hex_rgba('#4dabf7'))
    c.rect(7, 21, 11, 24, hex_rgba('#dee2e6'))
    c.rect(21, 21, 25, 24, hex_rgba('#dee2e6'))
    c.line(10, 27, 22, 27, hex_rgba('#66d9e8'), 1.1)
    c.sparkle(16, 20, hex_rgba('#ffd43b'), WHITE)
    c.add_outline()
    icons['magnet_rise'] = c

    # battery_charge: Glowing electric power cell (Charge, Parabolic Charge, Overdrive)
    c = Canvas()
    c.rect(13, 5, 19, 8, hex_rgba('#868e96'))
    c.rect(14, 6, 18, 7, hex_rgba('#dee2e6'))
    c.rect(9, 8, 23, 26, hex_rgba('#495057'))
    c.rect(10, 9, 22, 25, hex_rgba('#2b2d42'))
    c.rect(11, 11, 21, 15, hex_rgba('#51cf66'))
    c.rect(11, 16, 21, 20, hex_rgba('#ffd43b'))
    c.rect(11, 21, 21, 24, hex_rgba('#ff922b'))
    c.poly([(17, 10), (13, 17), (16, 17), (14, 24), (20, 16), (17, 16)], WHITE)
    c.sparkle(6, 12, hex_rgba('#ffd43b'), WHITE)
    c.sparkle(26, 20, hex_rgba('#69db7c'), WHITE)
    c.add_outline()
    icons['battery_charge'] = c

    # spark_surf: Electrified ocean surf crest (Stoked Sparksurfer, Zippy Zap)
    c = Canvas()
    c.poly([(4, 24), (9, 13), (18, 9), (26, 13), (22, 16), (16, 14), (15, 20), (27, 22), (25, 26), (4, 26)], hex_rgba('#1864ab'))
    c.poly([(6, 24), (11, 14), (18, 11), (24, 13), (18, 14), (14, 20), (25, 23), (24, 25), (6, 25)], hex_rgba('#339af0'))
    c.line(10, 14, 19, 10, WHITE, 1.0)
    c.poly([(19, 5), (15, 13), (19, 13), (16, 21), (24, 11), (20, 11)], hex_rgba('#ffd43b'))
    c.line(19, 7, 18, 17, WHITE, 0.6)
    c.add_outline()
    icons['spark_surf'] = c

    # surf_wave: Big curling tsunami ocean wave with foam crest (Surf, Muddy Water, Liquidation)
    c = Canvas()
    c.poly([(4, 25), (7, 13), (14, 7), (24, 9), (26, 15), (20, 14), (16, 16), (18, 22), (27, 23), (26, 26), (4, 26)], hex_rgba('#1864ab'))
    c.poly([(6, 24), (9, 14), (15, 9), (22, 10), (22, 13), (16, 13), (13, 18), (16, 23), (25, 24), (6, 24)], hex_rgba('#228be6'))
    c.line(10, 12, 16, 8, hex_rgba('#a5d8ff'), 1.3)
    c.line(14, 9, 23, 10, WHITE, 1.1)
    c.sparkle(25, 14, hex_rgba('#a5d8ff'), WHITE)
    c.sparkle(9, 21, hex_rgba('#74c0fc'), WHITE)
    c.add_outline()
    icons['surf_wave'] = c

    # bubble_cluster: Triple glossy iridescent water bubbles (Bubble, Bubble Beam, Water Gun, Chilling Water)
    c = Canvas()
    for bx, by, br in ((11, 18, 6.2), (21, 11, 4.8), (21, 22, 3.8)):
        c.circle(bx, by, br, hex_rgba('#1971c2'))
        c.circle(bx, by, br - 1.2, hex_rgba('#4dabf7'))
        c.circle(bx - br * 0.25, by - br * 0.25, br * 0.36, hex_rgba('#e7f5ff'))
        c.set(bx - br * 0.35, by - br * 0.35, WHITE)
    c.sparkle(7, 8, hex_rgba('#a5d8ff'), WHITE)
    c.add_outline()
    icons['bubble_cluster'] = c

    # waterfall_rush: Ascending torrential waterfall pillar + spray (Waterfall, Aqua Jet, Dive)
    c = Canvas()
    c.rect(10, 6, 22, 25, hex_rgba('#1864ab'))
    c.rect(12, 6, 20, 25, hex_rgba('#339af0'))
    c.line(14, 7, 14, 24, hex_rgba('#a5d8ff'), 0.9)
    c.line(18, 7, 18, 24, WHITE, 0.8)
    for sx, sy, sr in ((8, 24, 3.5), (16, 25, 4.0), (24, 24, 3.5)):
        c.circle(sx, sy, sr, hex_rgba('#74c0fc'))
        c.circle(sx, sy - 0.5, sr * 0.55, WHITE)
    c.add_outline()
    icons['waterfall_rush'] = c

    # flame_wheel: Spinning circular blazing fire wheel (Flame Wheel, Flame Charge, Flare Blitz)
    c = Canvas()
    c.ring(16, 16, 5.5, 11.0, hex_rgba('#c92a2a'))
    c.ring(16, 16, 6.6, 9.8, hex_rgba('#ff5924'))
    c.ring(16, 16, 7.6, 8.8, hex_rgba('#ffd43b'))
    for i in range(6):
        a = i * math.tau / 6
        x1, y1 = 16 + math.cos(a) * 10.5, 16 + math.sin(a) * 10.5
        x2, y2 = 16 + math.cos(a + 0.45) * 12.2, 16 + math.sin(a + 0.45) * 12.2
        c.line(x1, y1, x2, y2, hex_rgba('#ff922b'), 1.4)
        c.set(x2, y2, WHITE)
    c.circle(16, 16, 3.2, hex_rgba('#fff3bf'))
    c.add_outline()
    icons['flame_wheel'] = c

    # ember_sparks: Dancing triad of lively fire embers (Ember, Incinerate, Mystical Fire)
    c = Canvas()
    for ex, ey, er in ((10, 20, 4.6), (21, 18, 4.4), (16, 10, 5.0)):
        c.circle(ex, ey + 1, er, hex_rgba('#c92a2a'))
        c.poly([(ex - er, ey + 1), (ex, ey - er * 1.45), (ex + er, ey + 1)], hex_rgba('#ff5924'))
        c.circle(ex, ey + 1, er * 0.62, hex_rgba('#ffd43b'))
        c.set(ex, ey, WHITE)
    c.add_outline()
    icons['ember_sparks'] = c

    # eruption_volcano: Erupting magma cone & lava bursts (Eruption, Magma Storm, Overheat, Blast Burn)
    c = Canvas()
    c.poly([(5, 26), (11, 15), (21, 15), (27, 26)], hex_rgba('#5c4033'))
    c.poly([(8, 25), (12, 16), (20, 16), (24, 25)], hex_rgba('#8d5b4c'))
    c.poly([(11, 15), (16, 5), (21, 15)], hex_rgba('#ff5924'))
    c.poly([(13, 15), (16, 7), (19, 15)], hex_rgba('#ffd43b'))
    c.circle(10, 9, 2.4, hex_rgba('#ff5924'))
    c.circle(22, 9, 2.4, hex_rgba('#ff5924'))
    c.set(10, 9, WHITE)
    c.set(22, 9, WHITE)
    c.add_outline()
    icons['eruption_volcano'] = c

    # blue_flare: Azure-cyan sacred flame plume (Blue Flare, Fusion Flare, Mind Blown)
    c = Canvas()
    c.circle(16, 19, 8.2, hex_rgba('#1864ab'))
    c.poly([(8, 19), (16, 4), (24, 19)], hex_rgba('#1971c2'))
    c.circle(16, 19, 6.2, hex_rgba('#339af0'))
    c.poly([(10, 19), (16, 7), (22, 19)], hex_rgba('#74c0fc'))
    c.circle(16, 20, 3.6, hex_rgba('#e7f5ff'))
    c.diamond(16, 18, 2.0, WHITE)
    c.sparkle(7, 9, hex_rgba('#99e9f2'), WHITE)
    c.sparkle(25, 10, hex_rgba('#74c0fc'), WHITE)
    c.add_outline()
    icons['blue_flare'] = c

    # body_slam: Heavy downward anvil/weight drop with ground shockwave (Body Slam, Heavy Slam, Stomp)
    c = Canvas()
    c.poly([(12, 5), (20, 5), (20, 13), (25, 13), (16, 22), (7, 13), (12, 13)], hex_rgba('#7f4f24'))
    c.poly([(13, 6), (19, 6), (19, 14), (22, 14), (16, 20), (10, 14), (13, 14)], hex_rgba('#f59f00'))
    c.line(16, 7, 16, 18, hex_rgba('#fff3bf'), 1.0)
    c.ellipse(16, 25, 11.2, 2.6, hex_rgba('#c97a2b'))
    c.ellipse(16, 25, 8.2, 1.4, hex_rgba('#ffe8cc'))
    c.add_outline()
    icons['body_slam'] = c

    # double_slap: Twin crisp cartoon open-palm strike marks (Double Slap, Fake Out, Wake-Up Slap, Knock Off)
    c = Canvas()
    for ox, oy, col_d, col_b in ((-4, 3, hex_rgba('#e8590c'), hex_rgba('#ffc078')), (4, -3, hex_rgba('#d9480f'), hex_rgba('#ffe8cc'))):
        c.circle(15 + ox, 18 + oy, 4.6, col_d)
        c.circle(15 + ox, 18 + oy, 3.4, col_b)
        for fx, fy in ((-3, -5), (-1, -6), (1, -6), (3, -5)):
            c.line(15 + ox + fx * 0.6, 16 + oy, 15 + ox + fx, 16 + oy + fy, col_d, 1.2)
            c.line(15 + ox + fx * 0.6, 16 + oy, 15 + ox + fx, 16 + oy + fy, col_b, 0.6)
    c.sparkle(25, 22, hex_rgba('#ffe066'), WHITE)
    c.add_outline()
    icons['double_slap'] = c

    # martial_throw: Circular judo grapple/throw twin curved arrows (Seismic Toss, Vital Throw, Circle Throw)
    c = Canvas()
    c.ring(16, 16, 6.4, 10.2, hex_rgba('#a61e4d'), 0.4, 2.8)
    c.ring(16, 16, 7.2, 9.4, hex_rgba('#ff6b6b'), 0.5, 2.7)
    c.ring(16, 16, 6.4, 10.2, hex_rgba('#d9480f'), 3.55, 5.95)
    c.ring(16, 16, 7.2, 9.4, hex_rgba('#ffa94d'), 3.65, 5.85)
    c.poly([(23, 13), (27, 19), (20, 19)], hex_rgba('#ff8787'))
    c.poly([(9, 19), (5, 13), (12, 13)], hex_rgba('#ffe066'))
    c.circle(16, 16, 3.4, hex_rgba('#ffe066'))
    c.set(16, 16, WHITE)
    c.add_outline()
    icons['martial_throw'] = c

    # roar_shout: Jagged fierce sonic roar cone (Roar, Snarl, Hyper Voice, Screech, Uproar)
    c = Canvas()
    c.poly([(5, 16), (25, 5), (21, 13), (27, 16), (21, 19), (25, 27)], hex_rgba('#c92a2a'))
    c.poly([(7, 16), (22, 8), (19, 14), (24, 16), (19, 18), (22, 24)], hex_rgba('#ff922b'))
    c.poly([(9, 16), (18, 12), (20, 16), (18, 20)], hex_rgba('#fff3bf'))
    c.circle(8, 16, 2.6, WHITE)
    c.add_outline()
    icons['roar_shout'] = c

    # scary_face: Menacing glowing demon-glare mask (Scary Face, Leer, Glare, Taunt, Torment)
    c = Canvas()
    c.ellipse(16, 16, 10.4, 9.4, hex_rgba('#3b0764'))
    c.ellipse(16, 16, 8.6, 7.6, hex_rgba('#5f3dc4'))
    # Angry slanted glowing yellow eyes
    c.poly([(8, 11), (14, 14), (10, 16)], hex_rgba('#ffd43b'))
    c.poly([(24, 11), (18, 14), (22, 16)], hex_rgba('#ffd43b'))
    c.set(11, 14, hex_rgba('#c92a2a'))
    c.set(21, 14, hex_rgba('#c92a2a'))
    # Jagged grin
    c.poly([(10, 20), (13, 22), (16, 20), (19, 22), (22, 20), (20, 24), (12, 24)], WHITE)
    c.add_outline()
    icons['scary_face'] = c

    # copy_mirror: Twin overlapping mirror reflection cards (Transform, Mimic, Trick, Skill Swap, Role Play)
    c = Canvas()
    c.rect(5, 8, 17, 23, hex_rgba('#364fc7'))
    c.rect(7, 10, 15, 21, hex_rgba('#74c0fc'))
    c.rect(14, 6, 26, 21, hex_rgba('#c2255c'))
    c.rect(16, 8, 24, 19, hex_rgba('#fcc2d7'))
    c.line(17, 15, 23, 9, WHITE, 0.8)
    c.sparkle(10, 14, hex_rgba('#e7f5ff'), WHITE)
    c.sparkle(21, 15, hex_rgba('#ffe066'), WHITE)
    c.add_outline()
    icons['copy_mirror'] = c

    # rest_zzz: Dreamy crescent night moon + cozy Zzz (Rest, Slack Off, Yawn, Hypnosis)
    c = Canvas()
    c.circle(13, 18, 7.8, hex_rgba('#364fc7'))
    c.circle(13, 18, 6.2, hex_rgba('#ffd43b'))
    c.circle(16, 15, 5.2, (0, 0, 0, 0))
    # Clear floating lavender Zzz
    c.rect(17, 7, 23, 8, hex_rgba('#b197fc'))
    c.line(23, 8, 17, 13, hex_rgba('#e5dbff'), 0.7)
    c.rect(17, 13, 23, 14, hex_rgba('#b197fc'))
    c.rect(22, 16, 26, 17, hex_rgba('#d0bfff'))
    c.line(26, 17, 22, 20, WHITE, 0.6)
    c.rect(22, 20, 26, 21, hex_rgba('#d0bfff'))
    c.add_outline()
    icons['rest_zzz'] = c

    # wish_star: Golden shooting wishing star with bright tail (Wish, Recover, Soft-Boiled, Moonlight)
    c = Canvas()
    c.line(5, 25, 19, 13, hex_rgba('#f59f00'), 2.6)
    c.line(6, 24, 19, 13, hex_rgba('#ffe066'), 1.5)
    c.line(8, 22, 19, 13, WHITE, 0.7)
    pts = []
    for i in range(10):
        a = i * math.tau / 10 - math.pi / 2
        r = 7.4 if i % 2 == 0 else 3.2
        pts.append((20 + math.cos(a) * r, 11 + math.sin(a) * r))
    c.poly(pts, hex_rgba('#e67700'))
    pts2 = []
    for i in range(10):
        a = i * math.tau / 10 - math.pi / 2
        r = 5.4 if i % 2 == 0 else 2.4
        pts2.append((20 + math.cos(a) * r, 11 + math.sin(a) * r))
    c.poly(pts2, hex_rgba('#ffd43b'))
    c.diamond(20, 11, 2.0, WHITE)
    c.sparkle(9, 10, hex_rgba('#ffe066'), WHITE)
    c.add_outline()
    icons['wish_star'] = c

    # encore_clap: Golden stage spotlight applause star (Encore, Baton Pass, After You, Instruct)
    c = Canvas()
    c.poly([(16, 4), (27, 26), (5, 26)], hex_rgba('#f59f00'))
    c.poly([(16, 6), (24, 24), (8, 24)], hex_rgba('#fff3bf'))
    c.circle(16, 19, 5.2, hex_rgba('#f06595'))
    c.circle(16, 19, 3.4, hex_rgba('#fcc2d7'))
    c.diamond(16, 19, 1.8, WHITE)
    c.sparkle(8, 10, hex_rgba('#ffd43b'), WHITE)
    c.sparkle(24, 10, hex_rgba('#ffd43b'), WHITE)
    c.add_outline()
    icons['encore_clap'] = c

    # shadow_hand: Reaching ghostly dark-violet spectral hand (Shadow Sneak, Phantom Force, Astonish, Grudge)
    c = Canvas()
    c.circle(16, 20, 6.2, hex_rgba('#3b0764'))
    c.circle(16, 20, 4.6, hex_rgba('#7950f2'))
    for fx, fy in ((8, 10), (13, 7), (19, 7), (24, 11)):
        c.line(16, 18, fx, fy, hex_rgba('#3b0764'), 1.8)
        c.line(16, 18, fx, fy, hex_rgba('#b197fc'), 0.9)
        c.set(fx, fy, WHITE)
    c.circle(16, 20, 2.0, hex_rgba('#f3f0ff'))
    c.add_outline()
    icons['shadow_hand'] = c

    # psychic_spiral: Hypnotic magenta-violet concentric mind spiral (Psychic, Confusion, Psybeam, Psyshock)
    c = Canvas()
    for t_i in range(44):
        t = t_i / 43.0
        a = t * math.tau * 2.15
        r = 1.2 + t * 10.2
        x = 16 + math.cos(a) * r
        y = 16 + math.sin(a) * r
        c.circle(x, y, 1.7, hex_rgba('#a61e4d'))
        c.circle(x, y, 1.0, hex_rgba('#f783ac') if t < 0.6 else hex_rgba('#fff0f6'))
    c.diamond(16, 16, 2.0, WHITE)
    c.add_outline()
    icons['psychic_spiral'] = c

    # telekinesis_spoon: Bent glowing psychic spoon + psi waves (Kinesis, Teleport, Ally Switch, Future Sight)
    c = Canvas()
    c.ellipse(21, 9, 5.2, 3.8, hex_rgba('#868e96'))
    c.ellipse(21, 9, 3.6, 2.4, hex_rgba('#e9ecef'))
    c.line(18, 12, 14, 16, hex_rgba('#adb5bd'), 1.6)
    c.line(14, 16, 9, 25, hex_rgba('#adb5bd'), 1.5)
    c.line(18, 11, 14, 15, WHITE, 0.7)
    c.ring(15, 15, 6.2, 7.4, hex_rgba('#e64980'), 2.2, 4.1)
    c.sparkle(9, 10, hex_rgba('#faa2c1'), WHITE)
    c.sparkle(24, 21, hex_rgba('#e64980'), WHITE)
    c.add_outline()
    icons['telekinesis_spoon'] = c

    # dig_burrow: Earth mound & underground tunnel arrow (Dig, Sand Tomb, Bulldoze, Spikes)
    c = Canvas()
    c.ellipse(16, 23, 10.6, 4.4, hex_rgba('#7f4f24'))
    c.ellipse(16, 23, 8.2, 3.0, hex_rgba('#c97a2b'))
    c.ellipse(16, 24, 4.8, 1.8, hex_rgba('#2b1d14'))
    c.poly([(13, 6), (19, 6), (19, 14), (23, 14), (16, 21), (9, 14), (13, 14)], hex_rgba('#d9822b'))
    c.poly([(14, 7), (18, 7), (18, 15), (20, 15), (16, 19), (12, 15), (14, 15)], hex_rgba('#ffe8cc'))
    c.add_outline()
    icons['dig_burrow'] = c

    # fissure_crack: Jagged glowing magma earth chasm crack (Fissure, Precipice Blades, Earth Power)
    c = Canvas()
    c.poly([(4, 23), (11, 13), (27, 13), (27, 25), (4, 25)], hex_rgba('#5c4033'))
    c.poly([(6, 22), (12, 14), (25, 14), (25, 24), (6, 24)], hex_rgba('#9c6644'))
    # Glowing magma zigzag fissure splitting right through!
    pts = [(7, 22), (12, 18), (15, 20), (19, 15), (24, 16)]
    for i in range(len(pts) - 1):
        c.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], hex_rgba('#ff5924'), 1.8)
        c.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], hex_rgba('#ffe066'), 0.8)
    c.sparkle(16, 9, hex_rgba('#ffa94d'), WHITE)
    c.add_outline()
    icons['fissure_crack'] = c

    # icicle_spear: Trio of razor-sharp glacier icicle spears (Icicle Spear, Ice Shard, Icicle Crash, Freeze-Dry)
    c = Canvas()
    for sx, sy, length in ((9, 8, 14), (16, 5, 19), (23, 9, 14)):
        c.poly([(sx - 3, sy), (sx + 3, sy), (sx, sy + length)], hex_rgba('#0c8599'))
        c.poly([(sx - 2, sy + 1), (sx + 1, sy + 1), (sx, sy + length - 2)], hex_rgba('#99e9f2'))
        c.line(sx - 1, sy + 2, sx, sy + length - 3, WHITE, 0.5)
    c.sparkle(7, 24, hex_rgba('#99e9f2'), WHITE)
    c.sparkle(25, 24, hex_rgba('#99e9f2'), WHITE)
    c.add_outline()
    icons['icicle_spear'] = c

    return icons


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    icons = build_all_icons()
    written = 0
    for name, canvas in sorted(icons.items()):
        if name in PRESERVE_EXISTING:
            continue
        out_path = os.path.join(OUT_DIR, f'{name}.png')
        canvas.save_png(out_path)
        written += 1

    # Also build a contact sheet PNG in scratch so we can visually inspect every single icon!
    all_names = sorted(PRESERVE_EXISTING | set(icons.keys()))
    cols = 14
    rows = (len(all_names) + cols - 1) // cols
    cell = 36
    sheet = Canvas(cols * cell, rows * cell)
    # Checkerboard light background for crisp outline inspection
    for y in range(sheet.h):
        for x in range(sheet.w):
            v = 242 if ((x // 8 + y // 8) % 2 == 0) else 228
            sheet.px[y][x] = (v, v, v, 255)
    for idx, name in enumerate(all_names):
        if name not in icons:
            continue
        gx = (idx % cols) * cell + 2
        gy = (idx // cols) * cell + 2
        ic = icons[name]
        for y in range(32):
            for x in range(32):
                px = ic.px[y][x]
                if px[3] > 0:
                    sheet.px[gy + y][gx + x] = px
    sheet_path = '/Users/yijie/.gemini/antigravity/brain/10691944-86f6-461f-8240-b584f8ca6b53/scratch/skill_icons_contact_sheet.png'
    os.makedirs(os.path.dirname(sheet_path), exist_ok=True)
    sheet.save_png(sheet_path)
    print(f'Generated {written} new 32x32 pixel-art skill icons (+ {len(PRESERVE_EXISTING)} preserved = {written + len(PRESERVE_EXISTING)} total)!')
    print(f'Contact sheet saved to: {sheet_path}')


if __name__ == '__main__':
    main()
