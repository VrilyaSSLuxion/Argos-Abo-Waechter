"""Argos Abo-Waechter logo: same symbol as ABEM Vault / ARGOS-Tracker, only the ring text is replaced.
@param argv[1] output file, argv[2] top text, argv[3] bottom text, argv[4] inner words (comma-separated)
"""
import math, re, sys
SRC = "vault_logo_vorlage.svg"
DST, TOP, BOTTOM, RING = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4].split(",")
C = 48.0
OUTER_SIZE, OUTER_R, INNER_SIZE, GAP = 6.8, 43.86, 5.1, 8.96
STEP, NARROW = 7.35, 4.6

def letter(x, y, rot, ch, size, weight, fill, dy):
    ch = {"&": "&amp;", "<": "&lt;"}.get(ch, ch)
    return (f'<text x="{x:.2f}" y="{y:.2f}" transform="rotate({rot:.2f} {x:.2f} {y:.2f})" font-family="Arial" '
            f'font-size="{size}" font-weight="{weight}" fill="{fill}" text-anchor="middle" dy="{dy}">{ch}</text>')

def arc_angles(text):
    widths = [NARROW if ch in "- " else STEP for ch in text]
    total = sum(widths) - widths[0] / 2 - widths[-1] / 2
    a, out = -total / 2, []
    for i, w in enumerate(widths):
        if i: a += (widths[i - 1] + w) / 2
        out.append(a)
    return out, total / 2

def top_arc(text):
    out = []
    for ch, a in zip(text, arc_angles(text)[0]):
        if ch == " ": continue
        r = math.radians(a)
        out.append(letter(C + OUTER_R * math.sin(r), C - OUTER_R * math.cos(r), a, ch, OUTER_SIZE, 800, "#16161b", 2.35))
    return out

def bottom_arc(text):
    out = []
    for ch, a in zip(text, arc_angles(text)[0]):
        if ch == " ": continue
        a = -a; r = math.radians(a)
        out.append(letter(C - OUTER_R * math.sin(r), C + OUTER_R * math.cos(r), a, ch, OUTER_SIZE, 800, "#16161b", 2.35))
    return out

def ring(words, r):
    letters = sum(len(w) for w in words)
    unit = 360 / (letters + 3 * len(words) * 0.62)
    seq = []
    for w in words:
        seq += [(ch, unit) for ch in w] + [(" ", unit * .62), ("·", unit * .62), (" ", unit * .62)]
    a = -sum(s for _, s in seq[:len(words[0])]) / 2 + unit / 2
    out = []
    for ch, s in seq:
        if ch != " ":
            rad = math.radians(a)
            out.append(letter(C + r * math.sin(rad), C - r * math.cos(rad), a, ch, INNER_SIZE, 700, "#d4a017", 1.8))
        a += s
    return out

DT = min(arc_angles(TOP)[1] + GAP, 80)
DB = min(arc_angles(BOTTOM)[1] + GAP, 80)

def move_diamond(m):
    x, y = float(m.group(1)), float(m.group(2))
    if abs(y - C) < 1: return m.group(0)
    right, top = x > C, y < C
    if top: a = DT if right else -DT
    else: a = 180 - DB if right else 180 + DB
    rad = math.radians(a)
    return f'transform="translate({C + 43.853 * math.sin(rad):.3f} {C - 43.853 * math.cos(rad):.3f}) rotate({a})"'

svg = open(SRC, encoding="utf-8").read()
svg = re.sub(r"<text\b[^>]*>.*?</text>", "", svg, flags=re.S)
svg = re.sub(r"<!--.*?-->", "<!-- Argos Abo-Waechter · Symbol aus der ABEM Vault, Schrift ersetzt -->", svg, count=1, flags=re.S)
svg = re.sub(r'transform="translate\(([\d.]+) ([\d.]+)\) rotate\([-\d.]+\)"', move_diamond, svg)
i = svg.index('<g opacity="0.85">')
svg = svg[:i] + "".join(top_arc(TOP) + bottom_arc(BOTTOM) + ring(RING, 35.95)) + svg[i:]
open(DST, "w", encoding="utf-8").write(svg)
print(DST, f"top ±{DT:.1f} bottom ±{DB:.1f}")
