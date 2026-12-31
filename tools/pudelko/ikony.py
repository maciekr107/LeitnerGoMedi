"""Składa ikony aplikacji z gotowych grafik pudełka: python tools/pudelko/ikony.py"""
import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
BOX, OUT = ROOT / "assets/box", ROOT / "assets/images"
MINT = ((214, 234, 228), (150, 196, 184))  # jaśniej u góry, ciemniej u dołu; inne niż w LeitnerGO
# Mały, stonowany krzyż, jak na aptece. Czerwony na białym jest zastrzeżony dla Czerwonego Krzyża.
CROSS = ((96, 164, 143), (76, 143, 124))
CARD = (212, 560, 1062, 1156)  # fiszka z krzyżem na rysunku pudełka; dół stoi za przednią ścianką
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


def gradient(size: tuple[int, int], colors) -> Image.Image:
    line = Image.new("RGB", (1, size[1]))
    for y in range(size[1]):
        t = y / size[1]
        line.putpixel((0, y), tuple(round(a + (b - a) * t) for a, b in zip(*colors)))
    return line.resize(size).convert("RGBA")


def with_card(img: Image.Image) -> Image.Image:
    """Dokłada z przodu wysuniętą fiszkę z krzyżem: znak czytelny także w małej ikonie."""
    x0, y0, x1, y1 = CARD
    shape = Image.new("L", img.size)
    draw = ImageDraw.Draw(shape)
    draw.rounded_rectangle((x0, y0, x1, y1 + 60), 34, fill=255)
    draw.rectangle((0, y1, img.width, img.height), fill=0)
    shadow = Image.new("RGBA", img.size, (20, 40, 50, 0))
    shadow.putalpha(shape.filter(ImageFilter.GaussianBlur(20)).point(lambda a: a * 0.45))
    ImageDraw.Draw(shadow).rectangle((0, y1, img.width, img.height), fill=(0, 0, 0, 0))
    img.alpha_composite(shadow)
    img.paste(gradient(img.size, ((255, 255, 255), (236, 243, 244))), (0, 0), shape)
    cross = Image.new("L", img.size)
    draw = ImageDraw.Draw(cross)
    cx, cy, arm, half = (x0 + x1) // 2, (y0 + y1) // 2, 170, 40
    draw.rounded_rectangle((cx - arm, cy - half, cx + arm, cy + half), 20, fill=255)
    draw.rounded_rectangle((cx - half, cy - arm, cx + half, cy + arm), 20, fill=255)
    img.paste(gradient(img.size, CROSS), (0, 0), cross.filter(ImageFilter.GaussianBlur(1)))
    return img


def background(size: int) -> Image.Image:
    return gradient((size, size), MINT)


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
    art = with_card(box())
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
