#!/usr/bin/env python3
"""把 assets/toys_pixel/ 里的六张三列像素大表加工成引擎可直接读取的帧。

每张表三列：0=拾取图标，1=使用态，2=动作态。
处理流程：抹掉右下角生成水印 → 洋红底抠透明 → 三等分切帧 →
按用途缩放（图标 80px 高、使用/动作态 128px 高）→ 输出到 public/assets/game/toys/。

复用方式：tools/build_assets.py 在重建资源时会调用本脚本的 build()。
"""
import os
from collections import deque

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "assets", "toys_pixel")
OUT = os.path.join(ROOT, "public", "assets", "game", "toys")

TOYS = (
    "toy_turtle_px",
    "toy_box_dino_px",
    "toy_cat_balloon_px",
    "toy_dino_balloon_px",
    "toy_bee_px",
    "toy_pig_px",
)

FRAME_NAMES = ("icon", "use", "action")
ICON_HEIGHT = 80
ACTION_HEIGHT = 128
PAD = 4


def is_bg(p):
    r, g, b, a = p
    return a > 0 and r > 120 and b > 85 and (r - g) > 50 and (b - g) > 28 and g < 175


def edge_despill(img):
    """对紧邻透明边缘 2px 内的像素做柔和洋红去溢色，保护内部粉色设计。"""
    w, h = img.size
    px = img.load()
    # 标记距离透明像素 2 步以内的边缘像素
    near = bytearray(w * h)
    for y in range(h):
        for x in range(w):
            if px[x, y][3] == 0:
                for dy in (-2, -1, 0, 1, 2):
                    ny = y + dy
                    if 0 <= ny < h:
                        for dx in (-2, -1, 0, 1, 2):
                            nx = x + dx
                            if 0 <= nx < w:
                                near[ny * w + nx] = 1
    for y in range(h):
        for x in range(w):
            if not near[y * w + x]:
                continue
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            spill = min(r, b) - g
            if spill > 24 and r > 125 and b > 105:
                # 极强洋红边缘直接变透明，中等洋红压低粉紫污染并柔化边缘
                if spill > 58 and g < 130:
                    px[x, y] = (r, g, b, 0)
                else:
                    k = min(1.0, (spill - 24) / 55.0)
                    nr = max(0, int(r - spill * 0.65))
                    nb = max(0, int(b - spill * 0.65))
                    na = max(0, int(a * (1.0 - 0.55 * k)))
                    px[x, y] = (nr, g, nb, na)
    return img


def polish_rgba(img):
    """现代高清微润色：温和提亮色彩饱和度与细节锐度，保持透明通道纯净。"""
    rgb = img.convert("RGB")
    alpha = img.split()[3]
    rgb = ImageEnhance.Color(rgb).enhance(1.08)
    rgb = ImageEnhance.Contrast(rgb).enhance(1.04)
    rgb = rgb.filter(ImageFilter.UnsharpMask(radius=1.0, percent=48, threshold=4))
    out = rgb.convert("RGBA")
    out.putalpha(alpha)
    return out


def key_out(img):
    """从四边 flood fill 掉洋红背景，保留物件内部同色区域。"""
    img = img.convert("RGBA")
    w, h = img.size
    px = img.load()
    visited = bytearray(w * h)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if not visited[y * w + x] and is_bg(px[x, y]):
                visited[y * w + x] = 1
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if not visited[y * w + x] and is_bg(px[x, y]):
                visited[y * w + x] = 1
                q.append((x, y))
    while q:
        x, y = q.popleft()
        r, g, b, _ = px[x, y]
        px[x, y] = (r, g, b, 0)
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if 0 <= nx < w and 0 <= ny < h and not visited[ny * w + nx]:
                visited[ny * w + nx] = 1
                if is_bg(px[nx, ny]):
                    q.append((nx, ny))
    # 护盾光环等闭合区域内部的洋红 flood fill 够不到，用严格阈值再清一遍。
    # 阈值刻意收紧，粉色腮红 / 猪身 / 猫耳不会被误伤。
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 0 and r > 150 and b > 150 and g < 170 and r - g > 50 and b - g > 50:
                px[x, y] = (r, g, b, 0)
    return img


def strip_watermark(img):
    """生成工具在右下角留了水印， Sprite 都集中在上方，直接整块抹回底色。"""
    img = img.convert("RGB")
    bg = img.getpixel((0, 0))
    ImageDraw.Draw(img).rectangle((1390, 920, img.width - 1, img.height - 1), fill=bg)
    return img


def resize_sprite(sprite, height):
    w = max(1, round(sprite.width * height / sprite.height))
    resized = sprite.resize((w, height), Image.LANCZOS)
    return polish_rgba(edge_despill(resized))


def bottom_align(frames):
    """使用态/动作态统一画布、底部居中，替换主角贴图时不会上下跳。"""
    cw = max(f.width for f in frames) + PAD * 2
    ch = max(f.height for f in frames) + PAD * 2
    out = []
    for f in frames:
        canvas = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
        canvas.paste(f, ((cw - f.width) // 2, ch - f.height - PAD), f)
        out.append(canvas)
    return out


def build():
    os.makedirs(OUT, exist_ok=True)
    manifest = {}
    for name in TOYS:
        path = os.path.join(SRC, name + ".png")
        if not os.path.exists(path):
            print(f"[toys] skip missing {path}")
            continue
        sheet = key_out(strip_watermark(Image.open(path)))
        sheet.save(os.path.join(SRC, name + "_transparent.png"))

        cols = []
        for c in range(3):
            cell = sheet.crop((c * sheet.width // 3, 0, (c + 1) * sheet.width // 3, sheet.height))
            bb = cell.getbbox()
            cols.append(cell.crop(bb) if bb else cell)

        icon = resize_sprite(cols[0], ICON_HEIGHT)
        poses = bottom_align([resize_sprite(cols[1], ACTION_HEIGHT),
                              resize_sprite(cols[2], ACTION_HEIGHT)])
        frames = [icon, *poses]

        for i, frame in enumerate(frames):
            frame.save(os.path.join(OUT, f"{name}_{i:02d}.png"))
        manifest[name] = [list(f.size) for f in frames]
        print(f"[toys] {name}: " + ", ".join(f"{FRAME_NAMES[i]}={f.size}" for i, f in enumerate(frames)))
    return manifest


if __name__ == "__main__":
    build()
