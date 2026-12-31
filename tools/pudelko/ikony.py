"""Składa ikony aplikacji z gotowych grafik pudełka: python tools/pudelko/ikony.py"""
import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
BOX, OUT = ROOT / "assets/box", ROOT / "assets/images"
SKY = ((222, 240, 250), (160, 208, 236))  # jaśniej u góry, ciemniej u dołu
# Lewy górny róg pasa na rysunku; te same liczby daje bandRect() z src/lib/box.ts.
W, L, T, HB, BODY, TABTOP, THICK, H, D = 1000, 1900, 40, 240, 372, 462, 12, 3860, 5400


def scale(z: float) -> float:
    return D / (D + z)


def project(h: float, z: float) -> float:
    return H - (H - h) * scale(z)


def box(levels=(20, 16, 13, 10, 6)) -> Image.Image:
    s0, s5 = scale(T), scale(L - T)
    z = [D * (1 / (s0 - k * (s0 - s5) / 5) - 1) for k in range(6)]
    img = Image.open(BOX / "przod-jasny.webp").convert("RGBA")
    for k in range(4, -1, -1):
        band = Image.open(BOX / f"pas-jasny-{k + 1}-{levels[k]}.webp").convert("RGBA")
        top = math.ceil(project(TABTOP, z[k + 1] - THICK)) + 3
        half = math.ceil(462 * scale(z[k])) + 2
        img.alpha_composite(band, (640 - half, 1420 - top))
    return img


def background(size: int) -> Image.Image:
    line = Image.new("RGB", (1, size))
    for y in range(size):
        t = y / size
        line.putpixel((0, y), tuple(round(a + (b - a) * t) for a, b in zip(*SKY)))
    return line.resize((size, size)).convert("RGBA")


def put(canvas: Image.Image, art: Image.Image, height: float) -> Image.Image:
    """Wstawia pudełko na środek; height to wysokość samego pudełka jako część obrazu."""
    size = canvas.width
    k = size * height / 1345  # pudełko ma na rysunku 1345 jednostek wysokości
    small = art.resize((round(art.width * k), round(art.height * k)), Image.LANCZOS)
    y = round(size / 2 - (1420 - 1345 / 2) * k)
    canvas.alpha_composite(small, (round(size / 2 - 640 * k), max(0, y))) if y >= 0 else canvas.alpha_composite(
        small.crop((0, -y, small.width, small.height)), (round(size / 2 - 640 * k), 0))
    return canvas


def main() -> None:
    art = box()
    OUT.mkdir(parents=True, exist_ok=True)
    put(background(1024), art, 0.80).convert("RGB").save(OUT / "icon.png")
    # Android przycina ikonę do koła albo kropli: bezpieczny jest środek, około 60%.
    put(Image.new("RGBA", (1024, 1024)), art, 0.58).save(OUT / "android-icon-foreground.png")
    put(Image.new("RGBA", (800, 800)), art, 0.92).save(OUT / "splash-icon.png")
    fav = put(background(256), art, 0.86)
    mask = Image.new("L", (256, 256))
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, 255, 255), 56, fill=255)
    fav.putalpha(mask.filter(ImageFilter.GaussianBlur(0.6)))
    fav.resize((64, 64), Image.LANCZOS).save(OUT / "favicon.png")


if __name__ == "__main__":
    main()
