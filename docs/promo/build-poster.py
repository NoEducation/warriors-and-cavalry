"""Builds the detailed scene of the intro poster.

Rewrites the <svg class="scene"> block inside intro-poster.html; the title, tagline, chips, sticker, bubbles and
footer stay in the HTML. Seeded, so every run draws the same picture.

    python build-poster.py
    chrome --headless=new --window-size=1920,1080 --screenshot=intro-poster-1920x1080.png intro-poster.html
"""
import math
import pathlib
import random
import re

rnd = random.Random(42)
HERE = pathlib.Path(__file__).parent
SUN = (1440, 560)


def r(a, b):
    return rnd.uniform(a, b)


def mix(c1, c2, t):
    a = [int(c1[i:i + 2], 16) for i in (1, 3, 5)]
    b = [int(c2[i:i + 2], 16) for i in (1, 3, 5)]
    return '#' + ''.join(f'{round(x + (y - x) * t):02x}' for x, y in zip(a, b))


defs = []
out = []


# ---------------------------------------------------------------- sky
def sky():
    out.append('<rect width="1920" height="1080" fill="url(#sky)"/>')
    out.append('<circle cx="1440" cy="560" r="680" fill="url(#sunGlow)"/>')
    # clouds: clusters of puffs, each lit from the side facing the sun
    clusters = [(330, 120, 300, 60), (760, 70, 360, 50), (1180, 140, 320, 70), (1640, 110, 380, 80),
                (1850, 300, 200, 60), (980, 300, 260, 45), (1700, 380, 240, 40), (560, 300, 240, 40),
                (1260, 400, 220, 30), (150, 380, 220, 40)]
    for i, (cx, cy, w, h) in enumerate(clusters):
        dx, dy = SUN[0] - cx, SUN[1] - cy
        d = math.hypot(dx, dy)
        near = max(0.0, 1 - d / 1300)
        fx, fy = 0.5 + 0.38 * dx / d, 0.5 + 0.38 * dy / d
        lit = mix('#9a3a2c', '#ffd690', near)
        mid = mix('#4a1420', '#d0603a', near)
        body = mix('#1e0610', '#5a1a24', min(1, cy / 450))
        defs.append(f'<radialGradient id="cl{i}" fx="{fx:.2f}" fy="{fy:.2f}" r=".6">'
                    f'<stop offset="0" stop-color="{lit}"/><stop offset=".45" stop-color="{mid}"/>'
                    f'<stop offset="1" stop-color="{body}"/></radialGradient>')
        puffs = []
        for _ in range(int(w / 8)):
            a = r(0, math.tau)
            k = math.sqrt(r(0, 1))
            px, py = cx + math.cos(a) * w * .5 * k, cy + math.sin(a) * h * .5 * k
            rad = r(18, 46) * (1.25 - k * .5)
            puffs.append((py, f'<ellipse cx="{px:.0f}" cy="{py:.0f}" rx="{rad * 1.7:.0f}" ry="{rad * .75:.0f}" fill="url(#cl{i})"/>'))
        puffs.sort()
        out.append(f'<g opacity=".8" filter="url(#cloudSoft)">' + ''.join(p for _, p in puffs) + '</g>')
    # thin lit streaks near the horizon
    out.append('<g fill="#ffbf6a" opacity=".6" filter="url(#blur1)">'
               '<ellipse cx="1500" cy="452" rx="380" ry="7"/><ellipse cx="1300" cy="488" rx="260" ry="5"/>'
               '<ellipse cx="1660" cy="512" rx="230" ry="5"/><ellipse cx="1120" cy="420" rx="200" ry="4"/></g>')
    out.append('<circle cx="1440" cy="560" r="96" fill="#fff4cf"/>')
    out.append('<circle cx="1440" cy="560" r="150" fill="#fff0b0" opacity=".35" filter="url(#blur18)"/>')
    rays = ''.join(f'<path d="M1440 560 L{x1} -40 L{x2} -40 Z"/>' for x1, x2 in
                   [(620, 700), (900, 980), (1150, 1210), (1420, 1500), (1680, 1780), (1950, 2080)])
    rays += '<path d="M1440 560 L2000 160 L2000 260 Z"/><path d="M1440 560 L2000 400 L2000 450 Z"/>'
    out.append(f'<g fill="#ffe3a0" opacity=".1" filter="url(#blur6)">{rays}</g>')
    birds = ''.join(f'<path d="M{x} {y} q{s} -{s} {2*s} 0 q{s} -{s} {2*s} 0"/>' for x, y, s in
                    [(1060, 250, 10), (1105, 280, 7), (1030, 290, 6), (1700, 230, 8), (1740, 250, 6)])
    out.append(f'<g stroke="#2a0a10" stroke-width="2.6" fill="none" stroke-linecap="round">{birds}</g>')


# ---------------------------------------------------------------- mountains
def ridge(x0, x1, base, amp, step, rough, seed):
    g = random.Random(seed)
    pts, y = [], base
    for x in range(x0, x1 + step, step):
        y += g.uniform(-rough, rough)
        y = min(base + amp * .3, max(base - amp, y))
        pts.append((x, y))
    return pts


def mountains():
    pts = ridge(-40, 1960, 545, 120, 34, 30, 3)
    # lift a few peaks
    for c, h in [(520, 70), (860, 50), (1780, 90), (1150, 40)]:
        pts = [(x, y - h * math.exp(-((x - c) / 110) ** 2)) for x, y in pts]
    d = 'M' + ' L'.join(f'{x:.0f} {y:.0f}' for x, y in pts) + ' L1960 700 L-40 700 Z'
    out.append(f'<path d="{d}" fill="url(#mtn)"/>')
    # snow and lit faces on the sun side of each peak
    snow = []
    for i in range(1, len(pts) - 1):
        (xa, ya), (x, y), (xb, yb) = pts[i - 1], pts[i], pts[i + 1]
        if y < ya and y < yb and y < 500:
            depth = (500 - y) * .45 + 10
            snow.append(f'M{x:.0f} {y:.0f} L{x - depth * .7:.0f} {y + depth:.0f} '
                        f'L{x - depth * .3:.0f} {y + depth * .8:.0f} L{x:.0f} {y + depth * 1.1:.0f} '
                        f'L{x + depth * .4:.0f} {y + depth * .75:.0f} L{x + depth * .8:.0f} {y + depth:.0f} Z')
    out.append(f'<path d="{" ".join(snow)}" fill="#e7a89a" opacity=".55"/>')
    lit = 'M' + ' L'.join(f'{x:.0f} {y:.0f}' for x, y in pts)
    out.append(f'<path d="{lit}" fill="none" stroke="#ffb07a" stroke-width="2" opacity=".55" filter="url(#blur1)"/>')
    out.append('<rect x="0" y="470" width="1920" height="200" fill="url(#haze)"/>')


# ---------------------------------------------------------------- forest hills
def hill_y(x):
    return 612 + 18 * math.sin(x / 150) + 12 * math.sin(x / 61 + 1)


def pine(x, y, h, col, lit):
    w = h * .38
    p = (f'<path d="M{x:.1f} {y - h:.1f} L{x + w * .55:.1f} {y - h * .6:.1f} L{x + w * .3:.1f} {y - h * .6:.1f} '
         f'L{x + w * .8:.1f} {y - h * .25:.1f} L{x + w * .45:.1f} {y - h * .25:.1f} L{x + w:.1f} {y:.1f} '
         f'L{x - w:.1f} {y:.1f} L{x - w * .45:.1f} {y - h * .25:.1f} L{x - w * .8:.1f} {y - h * .25:.1f} '
         f'L{x - w * .3:.1f} {y - h * .6:.1f} L{x - w * .55:.1f} {y - h * .6:.1f} Z" fill="{col}"/>')
    p += (f'<path d="M{x:.1f} {y - h:.1f} L{x + w * .55:.1f} {y - h * .6:.1f} L{x + w * .2:.1f} {y - h * .6:.1f} Z" '
          f'fill="{lit}" opacity=".5"/>')
    return p


def forest():
    d = 'M0 700 ' + ' '.join(f'L{x} {hill_y(x):.0f}' for x in range(0, 1941, 20)) + ' L1920 700 Z'
    out.append(f'<path d="{d}" fill="url(#hillFar)"/>')
    trees = []
    for _ in range(420):
        x = r(-10, 1930)
        if 1180 < x < 1720:
            continue
        y = hill_y(x) + r(0, 60)
        h = r(16, 36) * (1 + (y - 600) / 160)
        t = (y - 600) / 80
        trees.append((y, pine(x, y, h, mix('#5a1d28', '#2a0b12', min(1, t)), '#ff9a5a')))
    trees.sort()
    out.append('<g>' + ''.join(t for _, t in trees) + '</g>')


# ---------------------------------------------------------------- castle & village
def crenels(x, y, w, size=12):
    n = int(w // (size * 2))
    s = f'M{x} {y}'
    for i in range(n):
        s += f' h{size} v-{size} h{size} v{size}'
    return s + f' H{x + w} v8 H{x} Z'


def tower(x, y, w, h, roof=True):
    s = f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="url(#stone)"/>'
    s += f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="url(#bricks)" opacity=".5"/>'
    s += f'<rect x="{x}" y="{y}" width="{w * .28:.0f}" height="{h}" fill="#ffb070" opacity=".18"/>'
    if roof:
        s += (f'<path d="M{x - 8} {y + 2} L{x + w / 2} {y - w * 1.15:.0f} L{x + w + 8} {y + 2} Z" fill="url(#roof)"/>'
              f'<path d="M{x - 8} {y + 2} L{x + w / 2} {y - w * 1.15:.0f}" stroke="#ffbe78" stroke-width="2" opacity=".7"/>'
              f'<line x1="{x + w / 2}" y1="{y - w * 1.15:.0f}" x2="{x + w / 2}" y2="{y - w * 1.15 - 30:.0f}" stroke="#2a0c12" stroke-width="3"/>'
              f'<path d="M{x + w / 2} {y - w * 1.15 - 30:.0f} l30 4 q-6 7 2 14 l-32 -2 Z" fill="#b51d22"/>')
    else:
        s += f'<path d="{crenels(x - 4, y, w + 8, 9)}" fill="url(#stone)"/>'
    for wy in range(int(y + 22), int(y + h - 20), 38):
        s += f'<rect x="{x + w / 2 - 3}" y="{wy}" width="6" height="13" rx="3" fill="#ffcf6a"/>'
    return s


def castle():
    g = ['<g>']
    g.append('<path d="M1150 650 C 1240 560, 1370 530, 1470 532 S 1660 560, 1750 650 Z" fill="url(#castleHill)"/>')
    g.append(f'<rect x="1262" y="494" width="380" height="72" fill="url(#stone)"/>')
    g.append(f'<rect x="1262" y="494" width="380" height="72" fill="url(#bricks)" opacity=".5"/>')
    g.append(f'<path d="{crenels(1262, 494, 380)}" fill="url(#stone)"/>')
    g.append('<path d="M1262 494 H1642" stroke="#ffbf7a" stroke-width="2" opacity=".6"/>')
    # gate
    g.append('<path d="M1420 566 V530 a22 22 0 0 1 44 0 V566 Z" fill="#1a0508"/>')
    g.append('<path d="M1424 566 V532 a18 18 0 0 1 36 0 V566 Z" fill="none" stroke="#ff9a4a" stroke-width="1.5" opacity=".6"/>')
    g.append(''.join(f'<line x1="{x}" y1="516" x2="{x}" y2="566" stroke="#4a1a10" stroke-width="2"/>' for x in range(1428, 1460, 7)))
    g.append(tower(1236, 440, 56, 126))
    g.append(tower(1612, 448, 56, 118))
    g.append(tower(1320, 470, 40, 96, roof=False))
    g.append(tower(1550, 466, 40, 100, roof=False))
    # the keep
    g.append(tower(1386, 360, 118, 160, roof=False))
    g.append(tower(1428, 300, 36, 64))
    g.append('</g>')
    out.append(''.join(g))


def village():
    houses = []
    for _ in range(16):
        x = r(1120, 1330) if rnd.random() < .6 else r(1600, 1760)
        y = r(600, 660)
        w, h = r(26, 44), r(16, 26)
        houses.append((y, x, w, h))
    houses.sort()
    s = []
    for y, x, w, h in houses:
        s.append(f'<rect x="{x:.0f}" y="{y - h:.0f}" width="{w:.0f}" height="{h:.0f}" fill="#5a2a22"/>')
        s.append(f'<rect x="{x:.0f}" y="{y - h:.0f}" width="{w * .3:.0f}" height="{h:.0f}" fill="#a8583a" opacity=".55"/>')
        s.append(f'<path d="M{x - 5:.0f} {y - h:.0f} L{x + w / 2:.0f} {y - h - w * .55:.0f} L{x + w + 5:.0f} {y - h:.0f} Z" fill="#3a1018"/>')
        s.append(f'<path d="M{x - 5:.0f} {y - h:.0f} L{x + w / 2:.0f} {y - h - w * .55:.0f}" stroke="#ff9a5a" stroke-width="1.6" opacity=".7"/>')
        s.append(f'<rect x="{x + w * .55:.0f}" y="{y - h * .65:.0f}" width="5" height="6" fill="#ffcf6a"/>')
        if rnd.random() < .45:
            sx, sy = x + w * .75, y - h - w * .3
            s.append(f'<path d="M{sx:.0f} {sy:.0f} c -10 -20, 14 -30, 0 -50 c -12 -16, 10 -28, 4 -44" fill="none" '
                     f'stroke="#c88a8a" stroke-width="7" opacity=".22" stroke-linecap="round" filter="url(#blur3)"/>')
    out.append(''.join(s))


# ---------------------------------------------------------------- army
def soldier(x, y, s, body, shield):
    return (f'<g transform="translate({x:.1f} {y:.1f}) scale({s:.2f})">'
            f'<line x1="9" y1="-128" x2="13" y2="6" stroke="{body}" stroke-width="2.6"/>'
            f'<path d="M9 -140 L5.5 -126 L12.5 -126 Z" fill="#ffd98a"/>'
            f'<path d="M-9 -18 L-13 0 L-7 0 L-2 -15 Z M9 -18 L12 0 L6 0 L2 -15 Z" fill="{body}"/>'
            f'<path d="M-10 -47 L10 -47 L12 -17 L-12 -17 Z" fill="{body}"/>'
            f'<circle cx="0" cy="-56" r="7.5" fill="{body}"/>'
            f'<path d="M-8.5 -58 Q0 -72 8.5 -58 Z" fill="#6a6a78"/><circle cx="4" cy="-64" r="1.8" fill="#ffe0a0"/>'
            f'<ellipse cx="-11" cy="-33" rx="9" ry="16" fill="{shield}"/>'
            f'<ellipse cx="-11" cy="-33" rx="9" ry="16" fill="none" stroke="#e0a850" stroke-width="1.2" opacity=".8"/>'
            f'<circle cx="-11" cy="-33" r="2.5" fill="#f0c060"/></g>')


def banner(x, y, s=1.0):
    return (f'<g transform="translate({x} {y}) scale({s})"><line x1="0" y1="0" x2="0" y2="-160" stroke="#1a0608" stroke-width="3.5"/>'
            f'<path d="M0 -160 L50 -156 Q42 -138 52 -118 L0 -120 Z" fill="#a8161c"/>'
            f'<path d="M0 -160 L50 -156" stroke="#ffbe78" stroke-width="2" opacity=".6"/>'
            f'<path d="M16 -150 L34 -148 L32 -132 L18 -132 Z" fill="#f0b94a"/></g>')


def block(bx, by, s, body, shield, rows=3, cols=11):
    parts = []
    for row in range(rows):
        for col in range(cols):
            parts.append(soldier(bx + col * 25 * s + row * 9 * s + r(-2, 2), by + row * 13 * s + r(-1.5, 1.5),
                                 s, body, shield))
    return ''.join(parts)


def army():
    out.append('<path d="M0 712 C 260 674, 480 700, 700 692 S 1100 664, 1300 700 S 1700 708, 1920 680 L1920 1080 L0 1080 Z" fill="url(#hillMid)"/>')
    # ploughed field stripes
    out.append('<g stroke="#6a2a26" stroke-width="2" opacity=".35" fill="none">' +
               ''.join(f'<path d="M{x} {700 + i} q 120 -8 240 4"/>' for i, x in
                       [(10, 80), (20, 60), (30, 40), (14, 1640), (26, 1620), (38, 1600)]) + '</g>')
    for bx, by in [(610, 740), (890, 728), (1160, 744)]:
        out.append(block(bx, by, .95, '#2a0a10', '#6a1418'))
    for x, y in [(700, 750), (990, 738), (1260, 755)]:
        out.append(banner(x, y))
    out.append('<rect x="540" y="690" width="1040" height="110" fill="url(#dust)"/>')


# ---------------------------------------------------------------- ground and road
def ground():
    out.append('<path d="M0 800 C 300 770, 600 790, 900 785 S 1500 800, 1920 770 L1920 1080 L0 1080 Z" fill="url(#ground)"/>')
    out.append('<path d="M640 1080 C 780 930, 1030 840, 1230 790 L1290 790 C 1120 850, 950 950, 990 1080 Z" fill="url(#road)"/>')
    puddles = [(820, 990, 46, 7), (940, 900, 30, 5), (1080, 850, 24, 4), (760, 1050, 60, 8), (1190, 805, 16, 3)]
    out.append('<g>' + ''.join(f'<ellipse cx="{x}" cy="{y}" rx="{a}" ry="{b}" fill="#ff9a4a" opacity=".45"/>'
                               f'<ellipse cx="{x - a * .2:.0f}" cy="{y - 1}" rx="{a * .5:.0f}" ry="{b * .3:.1f}" fill="#ffe0a0" opacity=".5"/>'
                               for x, y, a, b in puddles) + '</g>')
    out.append('<g stroke="#120406" stroke-width="2" fill="none" opacity=".6">'
               '<path d="M700 1080 C 820 960, 1000 870, 1240 795"/><path d="M930 1080 C 960 960, 1080 870, 1270 795"/></g>')
    out.append(block(150, 856, 1.15, '#14050a', '#4a0e12', rows=2, cols=10))
    out.append(banner(250, 868, 1.1))


# ---------------------------------------------------------------- catapult
def catapult():
    s = ['<g transform="translate(520 868)" style="filter: drop-shadow(-3px -2px 2px rgba(255,170,70,.75))">']
    s.append('<rect x="-120" y="-44" width="240" height="20" rx="3" fill="url(#wood)"/>')
    s.append('<rect x="-120" y="-44" width="240" height="4" fill="#c88a50" opacity=".5"/>')
    s.append('<path d="M-66 -44 L-22 -160 L-6 -160 L-36 -44 Z M66 -44 L22 -160 L6 -160 L36 -44 Z" fill="url(#wood)"/>')
    s.append('<rect x="-30" y="-166" width="60" height="12" rx="2" fill="#3a1a0e"/>')
    for wx in (-84, 84):
        s.append(f'<circle cx="{wx}" cy="-12" r="30" fill="none" stroke="#3a1a0e" stroke-width="9"/>')
        s.append(f'<circle cx="{wx}" cy="-12" r="30" fill="none" stroke="#a86a3a" stroke-width="2" opacity=".6" stroke-dasharray="40 150"/>')
        s.append(''.join(f'<line x1="{wx}" y1="-12" x2="{wx + 27 * math.cos(a):.1f}" y2="{-12 + 27 * math.sin(a):.1f}" stroke="#4a2412" stroke-width="4"/>'
                         for a in [i * math.pi / 4 for i in range(8)]))
        s.append(f'<circle cx="{wx}" cy="-12" r="7" fill="#7a4a2a"/>')
    s.append('<g fill="none" stroke="#8a6a40" stroke-width="3">' +
             ''.join(f'<ellipse cx="0" cy="{-104 + i * 6}" rx="26" ry="5"/>' for i in range(5)) + '</g>')
    s.append('<path d="M-8 -150 L128 -312" stroke="#3a1a0e" stroke-width="15" stroke-linecap="round"/>')
    s.append('<path d="M-8 -150 L128 -312" stroke="#b07a48" stroke-width="4" stroke-linecap="round" opacity=".7"/>')
    s.append('<path d="M118 -330 q24 -8 34 14 q-10 18 -34 10 z" fill="#5a3a22"/>')
    # proud operator
    s.append('<g transform="translate(-160 -24)">'
             '<path d="M-10 -18 L-14 0 L-6 0 L-2 -14 Z M10 -18 L14 0 L6 0 L2 -14 Z" fill="#2a1a12"/>'
             '<path d="M-13 -52 L13 -52 L16 -16 L-16 -16 Z" fill="#7a4a2a"/>'
             '<rect x="-14" y="-30" width="28" height="4" fill="#3a2214"/>'
             '<circle cx="0" cy="-64" r="11" fill="#d89a70"/><path d="M-11 -66 Q0 -82 11 -66 Z" fill="#5a3a22"/>'
             '<path d="M-6 -60 Q0 -54 6 -60" stroke="#3a1a0e" stroke-width="2" fill="none"/>'
             '<line x1="11" y1="-46" x2="34" y2="-76" stroke="#7a4a2a" stroke-width="7" stroke-linecap="round"/>'
             '<line x1="-11" y1="-46" x2="-32" y2="-74" stroke="#7a4a2a" stroke-width="7" stroke-linecap="round"/>'
             '<circle cx="35" cy="-78" r="5" fill="#d89a70"/><circle cx="-33" cy="-76" r="5" fill="#d89a70"/></g>')
    s.append('</g>')
    out.append(''.join(s))
    out.append('<path d="M652 545 C 780 280, 960 150, 1160 165" fill="none" stroke="#ffe7b0" stroke-width="4" '
               'stroke-dasharray="4 18" stroke-linecap="round" opacity=".7"/>')


def sheep():
    out.append('''<g transform="translate(1175 165) rotate(-14)">
    <g stroke="#ffe7b0" stroke-width="4" stroke-linecap="round" opacity=".8">
      <line x1="-90" y1="-10" x2="-130" y2="-14"/><line x1="-86" y1="12" x2="-140" y2="12"/><line x1="-80" y1="32" x2="-118" y2="36"/></g>
    <g fill="#2a1410">
      <rect x="-40" y="28" width="9" height="26" rx="4" transform="rotate(-30 -36 28)"/>
      <rect x="-16" y="32" width="9" height="26" rx="4" transform="rotate(20 -12 32)"/>
      <rect x="18" y="30" width="9" height="26" rx="4" transform="rotate(-25 22 30)"/>
      <rect x="38" y="26" width="9" height="26" rx="4" transform="rotate(30 42 26)"/></g>
    <g fill="url(#wool)">
      <circle cx="-40" cy="0" r="30"/><circle cx="-10" cy="-18" r="32"/><circle cx="24" cy="-12" r="30"/>
      <circle cx="-22" cy="20" r="28"/><circle cx="18" cy="18" r="28"/><circle cx="48" cy="6" r="22"/></g>
    <g fill="none" stroke="#e8c8a0" stroke-width="2" opacity=".6">
      <path d="M-50 -6 q6 -8 12 0 q6 -8 12 0"/><path d="M-18 -24 q6 -8 12 0 q6 -8 12 0"/><path d="M0 14 q6 -8 12 0 q6 -8 12 0"/></g>
    <ellipse cx="74" cy="-6" rx="24" ry="18" fill="#2a1410" transform="rotate(20 74 -6)"/>
    <ellipse cx="66" cy="-22" rx="12" ry="6" fill="#2a1410" transform="rotate(-40 66 -22)"/>
    <circle cx="82" cy="-12" r="7" fill="#fff"/><circle cx="84" cy="-11" r="3.4" fill="#111"/>
    <circle cx="70" cy="-14" r="6" fill="#fff"/><circle cx="72" cy="-13" r="3" fill="#111"/>
    <ellipse cx="88" cy="6" rx="6" ry="4" fill="#ff8c8c"/></g>''')


# ---------------------------------------------------------------- foreground rock, knight, grass
FLEUR = ('<path d="M0 -16 C 6 -8, 6 -2, 0 4 C -6 -2, -6 -8, 0 -16 Z M-2 2 C -10 -6, -18 -4, -16 4 C -14 8, -8 6, -4 4 Z '
         'M2 2 C 10 -6, 18 -4, 16 4 C 14 8, 8 6, 4 4 Z M-8 3 h16 v3 h-16 Z M-3 6 L0 14 L3 6 Z"/>')


def rock():
    out.append('<path d="M1060 1080 C 1110 960, 1220 900, 1380 890 S 1700 880, 1820 930 S 1920 1000, 1920 1080 Z" fill="url(#rock)"/>')
    out.append('<path d="M1380 890 C 1520 884, 1680 884, 1820 930" fill="none" stroke="#ff9d45" stroke-width="3" opacity=".6" filter="url(#blur1)"/>')
    out.append('<g stroke="#3a1a1a" stroke-width="2" fill="none" opacity=".7">'
               '<path d="M1300 940 l40 30 l-10 40"/><path d="M1600 920 l-30 40 l20 50"/><path d="M1760 960 l30 30"/>'
               '<path d="M1460 990 l50 -20 l30 30"/></g>')


def knight():
    hem = 'L132 -64'
    x, up = 132, False
    while x > -96:
        nx = x - 22
        hem += f' Q{x - 11} {-52 if not up else -60} {nx} -64'
        x = nx
    out.append(f'''<g transform="translate(1575 905) scale(1.5)" style="filter: drop-shadow(-2.5px -2.5px 1.6px rgba(255,186,90,.95))">
  <!-- far legs and tail -->
  <path d="M-54 -88 L-44 -46 L-36 -6 L-28 0 L-46 0 L-50 -8 L-60 -46 L-72 -86 Z" fill="#2a120c"/>
  <path d="M70 -90 L82 -52 L74 -8 L80 0 L62 0 L62 -8 L68 -50 L56 -86 Z" fill="#2a120c"/>
  <path d="M126 -148 C 168 -128, 170 -62, 150 -28 C 146 -70, 138 -104, 118 -124 Z" fill="#1a0a08"/>
  <g stroke="#5a3020" stroke-width="1.2" fill="none" opacity=".8"><path d="M130 -140 C 156 -120, 158 -80, 150 -40"/><path d="M124 -132 C 146 -110, 150 -80, 144 -50"/></g>
  <!-- horse -->
  <path d="M100 -160 C 125 -158, 136 -135, 130 -110 C 128 -95, 118 -88, 110 -85 L 112 -50 L 104 -8 L 110 0 L 90 0 L 90 -10 L 96 -48 L 88 -80
           C 40 -86, -20 -86, -60 -88 L -62 -50 L -66 -8 L -58 0 L -80 0 L -82 -8 L -82 -50 L -90 -95
           C -112 -110, -118 -140, -112 -165 C -120 -195, -140 -212, -160 -222 L -188 -200 C -198 -194, -204 -206, -198 -214
           L -174 -262 L -170 -282 L -161 -265 L -154 -282 L -149 -262 C -120 -252, -95 -215, -70 -172 C -30 -160, 50 -166, 100 -160 Z" fill="url(#coat)"/>
  <path d="M-80 -60 L-80 -10 M100 -60 L100 -10" stroke="#a86a44" stroke-width="2" opacity=".6"/>
  <path d="M-82 -10 h24 v10 h-24 Z M88 -10 h22 v10 h-22 Z" fill="#140806"/>
  <!-- caparison -->
  <path d="M-112 -160 C -100 -168, -80 -172, -70 -172 C -30 -162, 50 -168, 100 -162 C 126 -158, 138 -134, 133 -108 {hem} L -112 -70 C -118 -100, -118 -140, -112 -160 Z" fill="url(#cloth)"/>
  <path d="M-112 -160 C -120 -192, -140 -210, -160 -222 L -150 -262 C -122 -250, -96 -214, -70 -172 Z" fill="url(#cloth)"/>
  <g stroke="#0a1838" stroke-width="5" fill="none" opacity=".45" stroke-linecap="round">
    <path d="M-70 -150 C -76 -120, -66 -90, -74 -70"/><path d="M-20 -150 C -26 -120, -16 -90, -24 -70"/>
    <path d="M40 -152 C 34 -120, 44 -92, 36 -70"/><path d="M100 -150 C 96 -120, 106 -92, 100 -70"/></g>
  <g stroke="#6a92ff" stroke-width="2.5" fill="none" opacity=".35" stroke-linecap="round">
    <path d="M-92 -150 C -98 -120, -88 -92, -96 -72"/><path d="M-44 -150 C -50 -120, -40 -90, -48 -70"/><path d="M14 -152 C 8 -120, 18 -92, 10 -72"/></g>
  <path d="M133 -108 {hem}" fill="none" stroke="#e8b84a" stroke-width="4"/>
  <path d="M-112 -160 C -100 -168, -80 -172, -70 -172 C -30 -162, 50 -168, 100 -162" fill="none" stroke="#e8b84a" stroke-width="3"/>
  <path d="M-150 -262 C -122 -250, -96 -214, -70 -172" fill="none" stroke="#e8b84a" stroke-width="3"/>
  <g fill="#f0c45a">
    <g transform="translate(-74 -112) scale(.9)">{FLEUR}</g><g transform="translate(-14 -106) scale(.9)">{FLEUR}</g>
    <g transform="translate(46 -110) scale(.9)">{FLEUR}</g><g transform="translate(104 -110) scale(.8)">{FLEUR}</g>
    <g transform="translate(-122 -200) scale(.7) rotate(-30)">{FLEUR}</g></g>
  <!-- mane, chanfron, eye, reins -->
  <g stroke="#140806" stroke-width="3" stroke-linecap="round">
    <path d="M-146 -264 l-8 -8"/><path d="M-132 -252 l-8 -10"/><path d="M-118 -236 l-10 -8"/><path d="M-104 -216 l-10 -6"/><path d="M-90 -196 l-10 -4"/></g>
  <path d="M-172 -258 L-196 -212 L-188 -204 L-164 -228 L-156 -256 Z" fill="url(#steel)"/>
  <path d="M-172 -258 L-196 -212" stroke="#fff4d8" stroke-width="1.5" opacity=".8"/>
  <circle cx="-180" cy="-226" r="1.8" fill="#f0c45a"/><circle cx="-168" cy="-246" r="1.8" fill="#f0c45a"/>
  <ellipse cx="-168" cy="-236" rx="6" ry="4" fill="#fff0d0"/><circle cx="-170" cy="-235" r="2.6" fill="#140806"/>
  <path d="M-176 -241 L-160 -243 L-160 -237 L-176 -236 Z" fill="#3a1a10"/>
  <path d="M-190 -204 Q -120 -168, -52 -174" stroke="#3a1a0e" stroke-width="2.4" fill="none"/>
  <!-- cape -->
  <path d="M-10 -244 C 20 -246, 50 -226, 74 -198 C 88 -182, 96 -166, 102 -146 C 80 -154, 52 -162, 30 -170 C 14 -180, 0 -196, -8 -210 Z" fill="url(#cape)"/>
  <path d="M74 -198 C 88 -182, 96 -166, 102 -146" stroke="#e8b84a" stroke-width="2.5" fill="none"/>
  <g stroke="#0a1838" stroke-width="3" fill="none" opacity=".5"><path d="M14 -232 C 34 -212, 48 -190, 56 -164"/><path d="M40 -222 C 62 -200, 76 -180, 84 -156"/></g>
  <!-- saddle -->
  <path d="M8 -166 C 16 -192, 4 -198, -2 -170 Z" fill="#5a2a14"/><path d="M-48 -168 C -54 -186, -42 -186, -40 -168 Z" fill="#5a2a14"/>
  <!-- near leg -->
  <path d="M-28 -166 L-8 -160 L-40 -128 L-54 -136 Z" fill="url(#steel)"/>
  <circle cx="-48" cy="-130" r="7" fill="url(#steel)"/>
  <path d="M-55 -130 L-41 -128 L-43 -96 L-55 -98 Z" fill="url(#steel)"/>
  <path d="M-57 -97 L-41 -96 L-30 -89 L-58 -88 Z" fill="#6a7684"/>
  <path d="M-58 -86 L-46 -78 L-34 -86" stroke="#c8a050" stroke-width="2" fill="none"/>
  <!-- tabard skirt, torso -->
  <path d="M-44 -198 L0 -198 L8 -150 L-10 -156 L-30 -150 L-50 -156 Z" fill="url(#cloth)"/>
  <path d="M8 -150 L-10 -156 L-30 -150 L-50 -156" stroke="#e8b84a" stroke-width="2" fill="none"/>
  <path d="M-40 -196 C -44 -226, -36 -248, -22 -250 C -8 -250, -2 -232, -4 -196 Z" fill="url(#steel)"/>
  <path d="M-36 -200 C -38 -222, -32 -238, -24 -240 C -16 -240, -10 -226, -10 -200 Z" fill="url(#cloth)"/>
  <g fill="#f0c45a" transform="translate(-23 -222) scale(.6)">{FLEUR}</g>
  <rect x="-41" y="-202" width="38" height="5" fill="#3a1a0e"/><rect x="-24" y="-203" width="6" height="7" fill="#f0c45a"/>
  <!-- helm and plume -->
  <path d="M-22 -280 C -8 -316, 34 -318, 58 -290 C 36 -300, 14 -296, -6 -276 Z" fill="#2a52c8"/>
  <path d="M-18 -282 C -2 -306, 30 -310, 50 -296 C 30 -300, 10 -294, -6 -280 Z" fill="#f4efe6"/>
  <path d="M-14 -286 C 6 -330, 40 -326, 66 -302 C 40 -312, 16 -306, -2 -284 Z" fill="#3a6ae0" opacity=".9"/>
  <path d="M-36 -256 L-36 -282 C -36 -296, -6 -296, -6 -282 L-6 -256 C -12 -250, -30 -250, -36 -256 Z" fill="url(#steel)"/>
  <path d="M-36 -282 C -36 -296, -6 -296, -6 -282" fill="none" stroke="#f0c45a" stroke-width="3"/>
  <rect x="-37" y="-275" width="22" height="3.2" fill="#0a0204"/>
  <g fill="#0a0204"><circle cx="-30" cy="-264" r="1.2"/><circle cx="-26" cy="-264" r="1.2"/><circle cx="-30" cy="-260" r="1.2"/><circle cx="-26" cy="-260" r="1.2"/></g>
  <path d="M-36 -282 L-36 -256" stroke="#fff4d8" stroke-width="1.6" opacity=".85"/>
  <path d="M-38 -236 C -36 -252, -6 -254, -2 -236 C -12 -240, -28 -240, -38 -236 Z" fill="url(#steel)"/>
  <!-- sword arm -->
  <path d="M-24 -238 L-48 -264 L-68 -298" stroke="#6a7684" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  <path d="M-24 -238 L-48 -264 L-68 -298" stroke="#e6edf5" stroke-width="3" stroke-linecap="round" fill="none" opacity=".8" transform="translate(-3 1)"/>
  <circle cx="-48" cy="-264" r="6" fill="url(#steel)"/>
  <circle cx="-70" cy="-300" r="7.5" fill="#4a5664"/>
  <path d="M-62 -294 L-58 -284" stroke="#5a2a14" stroke-width="5" stroke-linecap="round"/><circle cx="-57" cy="-281" r="4" fill="#f0c45a"/>
  <path d="M-88 -296 L-52 -309" stroke="#f0c45a" stroke-width="5" stroke-linecap="round"/>
  <path d="M-78 -307 L-102 -410 L-96 -420 L-91 -412 L-66 -310 Z" fill="url(#blade)"/>
  <path d="M-72 -310 L-96 -410" stroke="#7a8696" stroke-width="1.2"/>
  <g transform="translate(-96 -418)">
    <circle r="20" fill="#fff6d0" opacity=".6" filter="url(#blur3)"/>
    <path d="M0 -30 L3 -3 L30 0 L3 3 L0 30 L-3 3 L-30 0 L-3 -3 Z" fill="#fffbe8"/></g>
</g>''')
    # mud kicked up by the horse
    mud = []
    for _ in range(26):
        mx, my = 1575 + r(-160, 200), 905 + r(-90, 0)
        rr = r(2, 7)
        mud.append(f'<ellipse cx="{mx:.0f}" cy="{my:.0f}" rx="{rr:.1f}" ry="{rr * .7:.1f}" fill="#2a1208"/>'
                   f'<circle cx="{mx - rr * .3:.1f}" cy="{my - rr * .3:.1f}" r="{rr * .3:.1f}" fill="#c87a4a" opacity=".7"/>')
    out.append(''.join(mud))


def grass():
    blades = []
    def tuft(x0, x1, y0, y1, n, scale):
        for _ in range(n):
            x, y = r(x0, x1), r(y0, y1)
            h = r(16, 46) * scale
            lean = r(-14, 14) * scale
            w = r(1.6, 3.4) * scale
            col = mix('#2a0e0a', '#120406', rnd.random())
            blades.append((y, f'<path d="M{x - w:.1f} {y:.1f} Q{x + lean * .3:.1f} {y - h * .6:.1f} {x + lean:.1f} {y - h:.1f} '
                              f'Q{x + lean * .3 + w:.1f} {y - h * .6:.1f} {x + w:.1f} {y:.1f} Z" fill="{col}"/>'
                              f'<path d="M{x + lean * .6:.1f} {y - h * .7:.1f} Q{x + lean * .85:.1f} {y - h * .9:.1f} {x + lean:.1f} {y - h:.1f}" '
                              f'stroke="#d0702e" stroke-width="{w * .5:.1f}" opacity=".6" fill="none"/>'))
    tuft(1100, 1920, 900, 1080, 260, 1.2)
    tuft(0, 700, 960, 1080, 220, 1.1)
    tuft(0, 1920, 790, 830, 160, .55)
    blades.sort()
    out.append(''.join(b for _, b in blades))
    # dark framing bushes in the lower corners
    bush = ''.join(f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{rr:.0f}"/>' for x, y, rr in
                   [(r(-40, 260), r(1010, 1100), r(40, 90)) for _ in range(9)])
    out.append(f'<g fill="#0a0204">{bush}</g>')


def embers():
    e = []
    for _ in range(110):
        x, y = r(0, 1920), r(200, 1060)
        near = (y - 200) / 860
        rr = r(.8, 2.2) + near * r(0, 2.4)
        col = rnd.choice(['#ffcf7a', '#ffb050', '#ff8a3a', '#ffe8b0'])
        e.append(f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{rr:.1f}" fill="{col}" opacity="{r(.4, .9):.2f}"/>')
    out.append(f'<g style="filter: drop-shadow(0 0 3px #ff9a3a)">{"".join(e)}</g>')


STATIC_DEFS = '''
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#1c0610"/><stop offset=".28" stop-color="#5a0f17"/><stop offset=".5" stop-color="#b8331c"/>
      <stop offset=".64" stop-color="#ee7a25"/><stop offset=".72" stop-color="#ffc35a"/></linearGradient>
    <radialGradient id="sunGlow" cx="1440" cy="560" r="680" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#fff4c4"/><stop offset=".1" stop-color="#ffd877" stop-opacity=".9"/>
      <stop offset=".35" stop-color="#ff8a2a" stop-opacity=".35"/><stop offset="1" stop-color="#ff5a1a" stop-opacity="0"/></radialGradient>
    <linearGradient id="mtn" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#8a3a48"/><stop offset=".5" stop-color="#9a4440"/><stop offset="1" stop-color="#c06040"/></linearGradient>
    <linearGradient id="haze" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ff9a5a" stop-opacity="0"/><stop offset=".7" stop-color="#ffa060" stop-opacity=".45"/>
      <stop offset="1" stop-color="#ff9a5a" stop-opacity="0"/></linearGradient>
    <linearGradient id="hillFar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6a2430"/><stop offset="1" stop-color="#3a1018"/></linearGradient>
    <linearGradient id="castleHill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a1c24"/><stop offset="1" stop-color="#3a1018"/></linearGradient>
    <linearGradient id="hillMid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a1620"/><stop offset="1" stop-color="#22080d"/></linearGradient>
    <linearGradient id="ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a0c10"/><stop offset="1" stop-color="#0b0305"/></linearGradient>
    <linearGradient id="road" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#1a0a08"/><stop offset="1" stop-color="#7a3a26"/></linearGradient>
    <linearGradient id="rock" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1012"/><stop offset=".3" stop-color="#14060a"/><stop offset="1" stop-color="#080203"/></linearGradient>
    <linearGradient id="stone" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7a3a36"/><stop offset=".35" stop-color="#4e1e24"/><stop offset="1" stop-color="#36121a"/></linearGradient>
    <linearGradient id="roof" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4a3a6a"/><stop offset="1" stop-color="#1e1630"/></linearGradient>
    <pattern id="bricks" width="24" height="12" patternUnits="userSpaceOnUse">
      <path d="M0 0 H24 M0 6 H24 M6 0 V6 M18 6 V12" stroke="#1e0608" stroke-width="1" fill="none"/></pattern>
    <linearGradient id="dust" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffb35a" stop-opacity="0"/><stop offset=".6" stop-color="#ff9a4a" stop-opacity=".38"/>
      <stop offset="1" stop-color="#ff9a4a" stop-opacity="0"/></linearGradient>
    <linearGradient id="wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a5430"/><stop offset="1" stop-color="#3a1a0e"/></linearGradient>
    <radialGradient id="wool" fx=".3" fy=".3"><stop offset="0" stop-color="#fffdf6"/><stop offset=".7" stop-color="#f6e6cc"/><stop offset="1" stop-color="#d8b090"/></radialGradient>
    <linearGradient id="coat" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8a5030"/><stop offset=".5" stop-color="#4a2214"/><stop offset="1" stop-color="#22100a"/></linearGradient>
    <linearGradient id="cloth" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3a64d8"/><stop offset=".55" stop-color="#1e3a96"/><stop offset="1" stop-color="#0e1e52"/></linearGradient>
    <linearGradient id="cape" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a4cb8"/><stop offset="1" stop-color="#0c1a48"/></linearGradient>
    <linearGradient id="steel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f1ea"/><stop offset=".35" stop-color="#a8b2be"/>
      <stop offset=".7" stop-color="#4e5a68"/><stop offset="1" stop-color="#2a323c"/></linearGradient>
    <linearGradient id="blade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fffbee"/><stop offset=".5" stop-color="#c8d0da"/><stop offset="1" stop-color="#6a7684"/></linearGradient>
    <radialGradient id="vignette" cx="50%" cy="48%" r="75%"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".78"/></radialGradient>
    <linearGradient id="titleShade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0d0306" stop-opacity=".72"/>
      <stop offset=".45" stop-color="#0d0306" stop-opacity=".25"/><stop offset=".6" stop-color="#0d0306" stop-opacity="0"/></linearGradient>
    <filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="7"/>
      <feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncA type="table" tableValues="0 .09"/></feComponentTransfer></filter>
    <filter id="cloudSoft"><feGaussianBlur stdDeviation="5"/></filter>
    <filter id="blur1"><feGaussianBlur stdDeviation="1.5"/></filter>
    <filter id="blur3"><feGaussianBlur stdDeviation="3"/></filter>
    <filter id="blur6"><feGaussianBlur stdDeviation="6"/></filter>
    <filter id="blur18"><feGaussianBlur stdDeviation="18"/></filter>
'''

sky(); mountains(); forest(); castle(); village(); army(); ground(); catapult(); sheep(); rock(); knight(); grass(); embers()
out.append('<rect width="1920" height="1080" fill="url(#titleShade)"/>')
out.append('<rect width="1920" height="1080" fill="url(#vignette)"/>')
out.append('<rect width="1920" height="1080" filter="url(#grain)"/>')

svg = ('<svg class="scene" width="1920" height="1080" viewBox="0 0 1920 1080" xmlns="http://www.w3.org/2000/svg">\n<defs>'
       + STATIC_DEFS + '\n'.join(defs) + '</defs>\n' + '\n'.join(out) + '\n</svg>')
page = HERE / 'intro-poster.html'
html = page.read_text(encoding='utf-8')
html = re.sub(r'<svg class="scene".*?</svg>', lambda _: svg, html, count=1, flags=re.S)
page.write_text(html, encoding='utf-8')
print('scene written:', len(svg), 'bytes')
