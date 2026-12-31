"""Zamienia surowe piksele z renderera na WebP albo PNG: zapisz.py <plik.rgba> <wynik> [jakość]"""
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image

src, dst = Path(sys.argv[1]), Path(sys.argv[2])
w, h = map(int, re.search(r"-(\d+)x(\d+)\.rgba$", src.name).groups())
img = Image.fromarray(np.frombuffer(src.read_bytes(), np.uint8).reshape(h, w, 4), "RGBA")
if dst.suffix == ".webp":
    img.save(dst, quality=int(sys.argv[3]) if len(sys.argv) > 3 else 88, method=6, alpha_quality=95)
else:
    img.save(dst)
print(dst.name, img.size, dst.stat().st_size // 1024, "KB")
