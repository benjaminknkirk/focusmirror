"""Generate the FocusMirror Chrome icons (navy disc, gold ring, white pause bars).
Run from the repo root: python3 scripts/generate_icons.py
Icons are generated, not committed as binaries, so the repo stays text-only."""
from PIL import Image, ImageDraw
import os

OUT = os.path.join(os.path.dirname(__file__), "..", "chrome", "icons")
os.makedirs(OUT, exist_ok=True)

for size in (16, 32, 48, 128):
    img = Image.new("RGBA", (size, size), (14, 30, 58, 255))
    d = ImageDraw.Draw(img)
    m = max(1, size // 10)
    d.ellipse([m, m, size - m - 1, size - m - 1], outline=(201, 162, 39, 255), width=max(1, size // 12))
    bw = max(1, size // 10)
    gap = max(1, size // 12)
    h = size // 3
    cx, cy = size // 2, size // 2
    d.rectangle([cx - gap - bw, cy - h // 2, cx - gap, cy + h // 2], fill=(255, 255, 255, 255))
    d.rectangle([cx + gap, cy - h // 2, cx + gap + bw, cy + h // 2], fill=(255, 255, 255, 255))
    img.save(os.path.join(OUT, f"icon{size}.png"))
print("icons written to", OUT)
