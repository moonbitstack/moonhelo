"""Orthographic line drawing for the cover. Each plate is a real link."""

from html import escape
from math import cos, pi, sin


def sphere():
    # Project latitude rings and meridians on a sphere tilted towards the reader.
    r, tilt = 65, .32
    rings = []
    for i in range(-6, 7):
        a = i * pi / 14
        y = -r * sin(a) * cos(tilt)
        rings.append(f'<ellipse cy="{y:.1f}" rx="{r*cos(a):.1f}" ry="{r*cos(a)*sin(tilt):.1f}"/>')
    for i in range(12):
        a = i * pi / 12
        rings.append(f'<circle r="{r}" transform="matrix({cos(a):.4f} {sin(tilt)*sin(a):.4f} 0 {cos(tilt):.4f} 0 0)"/>')
    return "".join(rings)


def drawing(tracks):
    """Space the leaves so new tracks share the same footprint."""
    layers = []
    step = min(41, 210 / max(1, len(tracks) - 1))
    for i, t in reversed(list(enumerate(tracks))):
        y = 166 + i * step
        layers.append(f"""
<a href="{t["href"]}" data-plate="{t["id"]}" transform="translate(0 {y:.1f})"
   aria-label="{t["num"]} · {escape(t["name"]["en"])}">
  <rect x="459" y="-21" width="125" height="30" stroke="none" fill="transparent"/>
  <g class="leaf">
    <path d="M88 0v6l188 72 188-72V0" fill="var(--edge)"/>
    <path d="M88 0l188 72v6L88 6Z" fill="var(--face)"/>
    <use href="#sheet" fill="var(--leaf)"/>
    <use href="#sheet" fill="url(#mesh)" stroke="none"/>
    <path d="M116 0l160 61 160-61-160-61Z" fill="none" opacity=".55" stroke-width=".8"/>
    <path d="M94 0h364M276 -68V68" stroke-dasharray="3 4" stroke-width=".8"/>
    <path d="M464 0h34l10 -10h22" stroke-width="1" fill="none"/>
    <circle cx="464" r="3" fill="currentColor"/>
    <text x="540" y="-4">{t["num"]}</text>
  </g>
</a>""")
    return f"""<svg class="plate" viewBox="0 0 590 474" xmlns="http://www.w3.org/2000/svg"
  fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round">
  <defs>
    <path id="sheet" d="M88 0l188 72 188-72-188-72Z"/>
    <pattern id="mesh" width="37.6" height="14.4" patternUnits="userSpaceOnUse" x="88">
      <path d="M0 0l37.6 14.4M0 14.4L37.6 0" stroke-width=".65" opacity=".45"/>
    </pattern>
    <pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse">
      <path d="M0 5L5 0" stroke-width="1" opacity=".65"/>
    </pattern>
    <path id="cross" d="M-6 0H6M0 -6V6"/>
  </defs>
  <g opacity=".56" stroke-width="1">
    <use href="#cross" x="26" y="33"/><use href="#cross" x="564" y="33"/>
    <use href="#cross" x="26" y="441"/><use href="#cross" x="564" y="441"/>
    <path d="M88 123v282M464 123v282M276 12v455M30 392L523 204M30 204l493 188" stroke-dasharray="4 5"/>
    <path d="M61 166v{step*(len(tracks)-1):.1f}m-5 0h10M56 166h10"/>
    <use href="#sheet" transform="translate(276 {186+step*(len(tracks)-1):.1f}) scale(.94) translate(-276 0)" fill="url(#hatch)" stroke="none"/>
  </g>
{"".join(layers)}
  <g class="globe" transform="translate(276 92)" pointer-events="none">
    <ellipse cy="74" rx="74" ry="26" fill="url(#hatch)" stroke-width=".8"/>
    <ellipse cy="74" rx="93" ry="33" stroke-dasharray="4 5" stroke-width="1"/>
    <path d="M-65 0v74M65 0v74" stroke-dasharray="3 5" opacity=".6"/>
    <circle r="65" fill="var(--orb)" stroke="var(--copper)"/>
    <g stroke="var(--copper)" stroke-width=".95" transform="rotate(24)">{sphere()}</g>
    <g transform="rotate(-19)">
      <path d="M-124 0A124 24 0 1 0 124 0M-124 0Q-124 -16 -63 -21M124 0Q124 -16 63 -21"/>
      <circle cx="108" cy="12" r="5" fill="currentColor"/>
    </g>
  </g>
</svg>"""
