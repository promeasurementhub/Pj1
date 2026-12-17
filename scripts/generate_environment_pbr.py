#!/usr/bin/env python3
"""Generate deterministic, tileable high-resolution PBR maps for the nature-rich environment pack."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parents[1] / "public" / "nature-pbr"
OUT.mkdir(parents=True, exist_ok=True)
S = 1024


def tile_noise(seed: int, cells: int, size: int = S) -> np.ndarray:
    rng = np.random.default_rng(seed)
    small = rng.random((cells, cells), dtype=np.float32)
    im = Image.fromarray(np.uint8(small * 255), "L").resize((size, size), Image.Resampling.BICUBIC)
    a = np.asarray(im, dtype=np.float32) / 255.0
    return a


def fbm(seed: int, size: int = S) -> np.ndarray:
    weights = [0.48, 0.26, 0.15, 0.075, 0.035]
    cells = [5, 11, 23, 47, 95]
    out = np.zeros((size, size), np.float32)
    for i, (w, c) in enumerate(zip(weights, cells)):
        out += tile_noise(seed + i * 131, c, size) * w
    out -= out.min(); out /= max(1e-6, out.max())
    return out


def normal_from_height(h: np.ndarray, strength: float = 7.0) -> Image.Image:
    dx = np.roll(h, -1, axis=1) - np.roll(h, 1, axis=1)
    dy = np.roll(h, -1, axis=0) - np.roll(h, 1, axis=0)
    nx = -dx * strength
    ny = dy * strength
    nz = np.ones_like(h)
    inv = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz)
    rgb = np.stack(((nx * inv * .5 + .5), (ny * inv * .5 + .5), (nz * inv * .5 + .5)), axis=-1)
    return Image.fromarray(np.uint8(np.clip(rgb * 255, 0, 255)), "RGB")


def save_rgb(name: str, arr: np.ndarray):
    Image.fromarray(np.uint8(np.clip(arr, 0, 255)), "RGB").save(OUT / name, "JPEG", quality=96, subsampling=0, optimize=True)


def save_gray(name: str, arr: np.ndarray):
    Image.fromarray(np.uint8(np.clip(arr, 0, 255)), "L").save(OUT / name, "JPEG", quality=96, optimize=True)


def asphalt(seed: int, wet: bool = False):
    n1, n2, n3 = fbm(seed), tile_noise(seed + 40, 180), tile_noise(seed + 41, 330)
    grit = np.random.default_rng(seed + 8).normal(0, 10, (S, S)).astype(np.float32)
    h = np.clip(.48 * n1 + .34 * n2 + .18 * n3, 0, 1)
    base = np.stack((38 + h * 44 + grit, 43 + h * 45 + grit, 44 + h * 43 + grit), axis=-1)
    # Fine aggregate chips and a few shallow, tile-safe seams.
    chips = (n3 > .91).astype(np.float32)
    base += chips[..., None] * np.array([18, 19, 17], np.float32)
    if wet:
        damp = np.clip(.45 + .45 * n1 + .2 * n2, 0, 1)[..., None]
        base = base * (0.78 + 0.22 * damp) + np.array([14, 20, 23], np.float32) * (1 - damp)
        rough = 28 + h * 58 + (1 - damp[..., 0]) * 30
    else:
        rough = 142 + h * 72
    prefix = "wet_asphalt" if wet else "road_asphalt"
    save_rgb(prefix + "_basecolor.jpg", base)
    normal_from_height(h, 8.5 if not wet else 6.5).save(OUT / (prefix + "_normal.jpg"), "JPEG", quality=96, subsampling=0, optimize=True)
    save_gray(prefix + "_roughness.jpg", rough)


def wet_concrete(seed: int):
    n = fbm(seed); fine = tile_noise(seed + 1, 180); tiny = tile_noise(seed + 2, 350)
    h = np.clip(.58 * n + .28 * fine + .14 * tiny, 0, 1)
    rng = np.random.default_rng(seed + 3)
    grain = rng.normal(0, 4.5, (S, S)).astype(np.float32)
    damp = np.clip(.25 + .5 * n + .22 * fine, 0, 1)
    base = np.stack((116 + h * 54 + grain, 124 + h * 53 + grain, 119 + h * 49 + grain), axis=-1)
    base *= (0.82 + .18 * damp)[..., None]
    save_rgb("wet_concrete_basecolor.jpg", base)
    normal_from_height(h, 6.4).save(OUT / "wet_concrete_normal.jpg", "JPEG", quality=96, subsampling=0, optimize=True)
    save_gray("wet_concrete_roughness.jpg", 58 + h * 68 + (1 - damp) * 36)



def concrete(seed: int):
    n = fbm(seed); fine = tile_noise(seed + 1, 150); tiny = tile_noise(seed + 2, 320)
    h = np.clip(.55 * n + .30 * fine + .15 * tiny, 0, 1)
    rng = np.random.default_rng(seed + 3)
    grain = rng.normal(0, 5.5, (S, S)).astype(np.float32)
    base = np.stack((133 + h * 56 + grain, 137 + h * 54 + grain, 129 + h * 48 + grain), axis=-1)
    # Fine aggregate, tiny pores and subtle mineral flecks.
    flecks = (tiny > .92).astype(np.float32)
    base += flecks[..., None] * np.array([12, 13, 14], np.float32)
    save_rgb("concrete_basecolor.jpg", base)
    normal_from_height(h, 7.2).save(OUT / "concrete_normal.jpg", "JPEG", quality=96, subsampling=0, optimize=True)
    save_gray("concrete_roughness.jpg", 174 + h * 62)


def grass(seed: int):
    n = fbm(seed); fine = tile_noise(seed + 3, 160); tiny = tile_noise(seed + 4, 360)
    h = np.clip(.45 * n + .38 * fine + .17 * tiny, 0, 1)
    rng = np.random.default_rng(seed + 5)
    grain = rng.normal(0, 7, (S, S)).astype(np.float32)
    base = np.stack((36 + 38 * h + grain, 76 + 75 * h + grain, 34 + 28 * h + grain), axis=-1)
    # Dense individual grass blades drawn into the tile with wrapped margins.
    layer = Image.new("RGBA", (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(layer)
    for i in range(18000):
        x = int(rng.integers(0, S)); y = int(rng.integers(0, S)); length = int(rng.integers(4, 22))
        bend = int(rng.integers(-4, 5)); col = (int(rng.integers(70, 145)), int(rng.integers(105, 176)), int(rng.integers(48, 94)), int(rng.integers(28, 100)))
        d.line((x, y, (x + bend) % S, (y - length) % S), fill=col, width=1)
    lay = np.asarray(layer, dtype=np.float32)
    alpha = lay[..., 3:4] / 255.0
    base = base * (1 - alpha * .42) + lay[..., :3] * alpha * .42
    save_rgb("grass_basecolor.jpg", base)
    normal_from_height(h, 8.0).save(OUT / "grass_normal.jpg", "JPEG", quality=96, subsampling=0, optimize=True)
    save_gray("grass_roughness.jpg", 190 + h * 54)


def bark(seed: int):
    n = fbm(seed); fine = tile_noise(seed + 1, 40); tiny = tile_noise(seed + 2, 160)
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
    ridges = .5 + .5 * np.sin(xx * .075 + np.sin(yy * .012 + n * 3) * 2.4 + fine * 2.0)
    h = np.clip(.56 * ridges + .27 * n + .17 * tiny, 0, 1)
    base = np.stack((65 + h * 83, 43 + h * 59, 27 + h * 38), axis=-1)
    save_rgb("tree_bark_basecolor.jpg", base)
    normal_from_height(h, 10.0).save(OUT / "tree_bark_normal.jpg", "JPEG", quality=96, subsampling=0, optimize=True)
    save_gray("tree_bark_roughness.jpg", 165 + h * 78)


def foliage(seed: int):
    rng = np.random.default_rng(seed)
    img = Image.new("RGB", (S, S), (27, 66, 34)); d = ImageDraw.Draw(img)
    palette = [(42, 91, 49), (57, 112, 56), (78, 133, 64), (96, 148, 76), (34, 78, 45), (117, 151, 79)]
    # Overlapping leaflets form a seamless dense canopy atlas.
    for i in range(26000):
        x = int(rng.integers(0, S)); y = int(rng.integers(0, S)); rx = int(rng.integers(3, 13)); ry = int(rng.integers(5, 20))
        c = palette[int(rng.integers(0, len(palette)))]
        d.ellipse((x-rx, y-ry, x+rx, y+ry), fill=c)
        d.line((x, y-ry+2, x+int(rng.integers(-3, 4)), y+ry-2), fill=tuple(max(0, v-20) for v in c), width=1)
    img = img.filter(ImageFilter.GaussianBlur(0.35))
    rgb = np.asarray(img, dtype=np.float32)
    h = fbm(seed + 11) * .65 + tile_noise(seed + 12, 260) * .35
    rgb *= (0.84 + h[..., None] * .28)
    save_rgb("foliage_basecolor.jpg", rgb)
    normal_from_height(h, 4.8).save(OUT / "foliage_normal.jpg", "JPEG", quality=96, subsampling=0, optimize=True)
    save_gray("foliage_roughness.jpg", 185 + h * 58)


def water(seed: int):
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
    # Two overlapping directions of fine wind ripples, plus broad low-frequency undulation.
    wave = .5 + .20 * np.sin(xx * .060 + np.sin(yy * .023) * 1.6) + .17 * np.sin(yy * .083 + xx * .013) + .13 * fbm(seed)
    wave = np.clip(wave, 0, 1)
    normal_from_height(wave, 12.0).save(OUT / "water_normal.jpg", "JPEG", quality=96, subsampling=0, optimize=True)
    save_gray("water_roughness.jpg", 18 + wave * 42)


asphalt(1201, False)
asphalt(1202, True)
wet_concrete(2201)
concrete(2251)
grass(3201)
bark(4201)
foliage(5201)
water(6201)

(OUT / "README-TH.md").write_text("""# ชุดเท็กซ์เจอร์ธรรมชาติและวัสดุ PBR\n\nไฟล์ภาพ JPEG ขนาด 1024×1024 แบบ tileable สำหรับใช้งานจริงในฉาก Three.js\n\n- road_asphalt: ผิวถนนแห้ง\n- wet_asphalt: ผิวถนนเปียกและแอ่งน้ำ\n- wet_concrete: คอนกรีตเปียก\n- grass: หญ้าและสนาม\n- tree_bark: เปลือกไม้\n- foliage: ใบไม้/พุ่มไม้\n- water: normal และ roughness สำหรับผิวน้ำ\n\nไฟล์ *_basecolor ใช้ sRGB ส่วน *_normal และ *_roughness ใช้ linear space\nสร้างซ้ำได้ด้วย `python scripts/generate_environment_pbr.py`\n""", encoding="utf-8")
print(f"Generated PBR assets in {OUT}")
