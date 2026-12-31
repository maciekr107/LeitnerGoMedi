"""Zamienia surowe piksele z renderera na grafiki aplikacji i spis do kodu.

Użycie: python tools/pudelko/grafiki.py <folder z plikami .rgba>
"""
import re
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "assets/box"
LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 10, 13, 16, 20, 25, 31, 37, 44]


def convert(src: Path) -> int:
    name, w, h = re.fullmatch(r"(.+)-(\d+)x(\d+)\.rgba", src.name).groups()
    data = np.frombuffer(src.read_bytes(), np.uint8).reshape(int(h), int(w), 4)
    dst = OUT / f"{name}.webp"
    Image.fromarray(data, "RGBA").save(dst, quality=86, method=6, alpha_quality=95)
    return dst.stat().st_size


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    files = sorted(Path(sys.argv[1]).glob("*.rgba"))
    files = [f for f in files if re.match(r"(przod|bok|pas|paczka)-", f.name)]
    with ThreadPoolExecutor(6) as pool:
        total = sum(pool.map(convert, files))
    lines = ["// Plik tworzy tools/pudelko/grafiki.py; nie poprawiaj ręcznie.", "", "export const BOX_IMAGES = {"]
    for scheme, theme in (("light", "jasny"), ("dark", "ciemny")):
        def req(name: str) -> str:
            assert (OUT / f"{name}.webp").exists(), name
            return f"require('../../assets/box/{name}.webp')"
        lines += [
            f"  {scheme}: {{",
            f"    front: {req(f'przod-{theme}')},",
            f"    side: {req(f'bok-{theme}')},",
            f"    sideCards: {req(f'bok-fiszki-{theme}')},",
            f"    packOpen: {req(f'paczka-otwarta-{theme}')},",
            f"    packClosed: {req(f'paczka-zamknieta-{theme}')},",
            "    bands: [",
        ]
        for k in range(1, 6):
            lines.append("      {")
            lines += [f"        {n}: {req(f'pas-{theme}-{k}-{n}')}," for n in LEVELS]
            lines.append("      },")
        lines += ["    ] as Record<number, number>[],", "  },"]
    lines.append("};")
    target = ROOT / "src/constants/box-images.ts"
    target.parent.mkdir(exist_ok=True)
    target.write_text("\n".join(lines) + "\n", "utf8", newline="\n")
    print(len(files), "grafik,", total // 1024, "KB")


if __name__ == "__main__":
    main()
