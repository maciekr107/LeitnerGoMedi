"""Składa grafiki widżetów z gotowych grafik pudełka: python tools/pudelko/widzet.py"""
from PIL import Image

from ikony import BOX, D, L, ROOT, T, TABTOP, THICK, math, project, scale

OUT = ROOT / "assets/widget"
# Ile przegródek ma fiszki i jak pełne: od kilku fiszek na dziś do pełnego pudełka.
FILL = {"1": (4, 0, 0, 0, 0), "2": (10, 5, 0, 0, 0), "3": (20, 13, 8, 0, 0), "4": (31, 25, 16, 13, 8)}


def front(theme: str, levels: tuple) -> Image.Image:
    """Jak box() z ikony.py, ale przegródka może być pusta."""
    s0, s5 = scale(T), scale(L - T)
    z = [D * (1 / (s0 - k * (s0 - s5) / 5) - 1) for k in range(6)]
    img = Image.open(BOX / f"przod-{theme}.webp").convert("RGBA")
    for k in range(4, -1, -1):
        if not levels[k]:
            continue
        band = Image.open(BOX / f"pas-{theme}-{k + 1}-{levels[k]}.webp").convert("RGBA")
        top = math.ceil(project(TABTOP, z[k + 1] - THICK)) + 3
        half = math.ceil(462 * scale(z[k])) + 2
        img.alpha_composite(band, (640 - half, 1420 - top))
    return img


def save(img: Image.Image, name: str, height: int) -> None:
    img.resize((round(img.width * height / img.height), height), Image.LANCZOS).save(OUT / f"{name}.webp", quality=88, method=6)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for theme in ("jasny", "ciemny"):
        for name, levels in FILL.items():
            save(front(theme, levels).crop((110, 60, 1200, 1440)), f"pudelko-{name}-{theme}", 480)
        save(Image.open(BOX / f"paczka-zamknieta-{theme}.webp").convert("RGBA").crop((40, 0, 552, 505)), f"zamkniete-{theme}", 400)
        # Przednia ścianka długiego pudełka: stoi przed fiszką.
        save(Image.open(BOX / f"bok-{theme}.webp").convert("RGBA").crop((41, 194, 1182, 341)), f"scianka-{theme}", 147)


if __name__ == "__main__":
    main()
