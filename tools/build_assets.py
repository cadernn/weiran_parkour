#!/usr/bin/env python3
"""把 assets/ 里的素材大表加工成引擎可直接读取的帧序列。

- 抠洋红底：从四边 flood fill，判定放宽以吃掉物件底部的粉色投影
- 切帧：连通块自动切 / 固定网格切
- 角色动作用统一画布 + 底部对齐，避免动画抖动
- 缩放 1/3 输出到 public/assets/game/
- 同时在 assets/_slices/ 输出带编号的检查图

用法： python3 tools/build_assets.py
"""
import gc
import json
import os
import shutil
import sys
from collections import deque

from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter

from build_toy_pixels import build as build_toy_pixels

SRC = "assets"
OUT = "public/assets/game"
SCALE = 1 / 3.0
BG_SCALE = 0.60
DEBUG = "assets/_slices"


def edge_decontaminate(img):
    """快速定位透明边缘 3px 区域，去除洋红溢色与粉紫描边，同时保留物件内部设计颜色。"""
    img = img.convert("RGBA")
    alpha = img.split()[3]
    # 找出非透明区域中靠近透明背景的 3px 边界（alpha - eroded_alpha）
    eroded = alpha.filter(ImageFilter.MinFilter(5))
    edge_mask = ImageChops.subtract(alpha, eroded)
    w, h = img.size
    px = img.load()
    em = edge_mask.load()
    for y in range(h):
        for x in range(w):
            if em[x, y] == 0:
                continue
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            spill = min(r, b) - g
            if spill > 20 and r > 115 and b > 95:
                if spill > 55 and g < 135:
                    px[x, y] = (r, g, b, 0)
                else:
                    k = min(1.0, (spill - 20) / 55.0)
                    nr = max(0, int(r - spill * 0.72))
                    nb = max(0, int(b - spill * 0.72))
                    na = max(0, int(a * (1.0 - 0.58 * k)))
                    px[x, y] = (nr, g, nb, na)
    return img


def polish_rgba(img, sharpen=50, color=1.08, contrast=1.04):
    """高清现代色彩微调：通透清晰、去除发灰感，同时保持透明通道完好。"""
    img = img.convert("RGBA")
    rgb = img.convert("RGB")
    alpha = img.split()[3]
    if color != 1.0:
        rgb = ImageEnhance.Color(rgb).enhance(color)
    if contrast != 1.0:
        rgb = ImageEnhance.Contrast(rgb).enhance(contrast)
    if sharpen > 0:
        rgb = rgb.filter(ImageFilter.UnsharpMask(radius=1.0, percent=sharpen, threshold=4))
    out = rgb.convert("RGBA")
    out.putalpha(alpha)
    return out


def key_out(img, clear_holes=True):
    """从图像四边 flood fill 掉洋红背景与暗洋红地底投影，并清理闭合洋红孔洞与边缘溢色。"""
    img = img.convert("RGBA")
    w, h = img.size
    px = img.load()
    bg_r, bg_g, bg_b, _ = px[min(4, w - 1), min(4, h - 1)]

    def is_bg(p):
        r, g, b, a = p
        if a == 0:
            return False
        # 1. 明亮洋红背景（含轻微渐变/抗锯齿）
        if r > 115 and b > 75 and (r - g) > 48 and (b - g) > 25 and g < 175:
            return True
        # 2. 暗品红 / 紫红地底投影（AI 在洋红底上画的深玫红椭圆影）
        if r > 62 and b > 34 and (r - g) > 36 and (b - g) > 16 and g < 105 and b >= r * 0.36:
            return True
        return False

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

    # 清理闭合孔洞（磁铁圆环、钥匙孔、哨子挂绳内部与背景同色的洋红区域）
    if clear_holes and bg_r > 180 and bg_b > 95 and bg_g < 110:
        for y in range(h):
            for x in range(w):
                r, g, b, a = px[x, y]
                if a == 0:
                    continue
                dr, dg, db = r - bg_r, g - bg_g, b - bg_b
                if dr * dr + dg * dg + db * db < 40 * 40:
                    px[x, y] = (r, g, b, 0)

    return img


def components(img, min_area_ratio=0.0006, gap=6, sort_by_x=False):
    alpha = img.split()[-1]
    w, h = img.size
    ds = 4
    small = alpha.resize((max(1, w // ds), max(1, h // ds)))
    sw, sh = small.size
    m = small.load()
    seen = bytearray(sw * sh)
    boxes = []
    steps = ((-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (1, 1), (-1, 1), (1, -1))
    for y in range(sh):
        for x in range(sw):
            if seen[y * sw + x] or m[x, y] < 24:
                continue
            q = deque([(x, y)])
            seen[y * sw + x] = 1
            x0 = x1 = x
            y0 = y1 = y
            area = 0
            while q:
                cx, cy = q.popleft()
                area += 1
                x0, x1 = min(x0, cx), max(x1, cx)
                y0, y1 = min(y0, cy), max(y1, cy)
                for dx, dy in steps:
                    nx, ny = cx + dx, cy + dy
                    if 0 <= nx < sw and 0 <= ny < sh and not seen[ny * sw + nx] and m[nx, ny] >= 24:
                        seen[ny * sw + nx] = 1
                        q.append((nx, ny))
            if area >= min_area_ratio * sw * sh:
                boxes.append([x0 * ds, y0 * ds, (x1 + 1) * ds, (y1 + 1) * ds, area])

    changed = True
    while changed:
        changed = False
        for i in range(len(boxes)):
            for j in range(i + 1, len(boxes)):
                a, b = boxes[i], boxes[j]
                if a[0] - gap <= b[2] and b[0] - gap <= a[2] and a[1] - gap <= b[3] and b[1] - gap <= a[3]:
                    boxes[i] = [min(a[0], b[0]), min(a[1], b[1]), max(a[2], b[2]), max(a[3], b[3]), a[4] + b[4]]
                    boxes.pop(j)
                    changed = True
                    break
            if changed:
                break

    if sort_by_x:
        boxes.sort(key=lambda b: b[0])
    else:
        boxes.sort(key=lambda b: (round((b[1] + b[3]) / 2 / (h / 6)), b[0]))
    return [tuple(b[:4]) for b in boxes]


def grid_boxes(img, cols, rows):
    cw, ch = img.width // cols, img.height // rows
    out = []
    for ry in range(rows):
        for cx in range(cols):
            cell = img.crop((cx * cw, ry * ch, (cx + 1) * cw, (ry + 1) * ch))
            bb = cell.getbbox()
            if bb:
                out.append((cx * cw + bb[0], ry * ch + bb[1], cx * cw + bb[2], ry * ch + bb[3]))
    return out


def uniform(frames, size=None, pad=3):
    """统一画布，底部居中对齐（用于角色动画，避免上下抖动）。"""
    if not frames:
        return []
    if size:
        cw, ch = size
    else:
        cw = max(f.width for f in frames) + pad * 2
        ch = max(f.height for f in frames) + pad * 2
    out = []
    for f in frames:
        canvas = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
        canvas.paste(f, ((cw - f.width) // 2, ch - f.height - pad), f)
        out.append(canvas)
    return out


def save_frames(frames, sub, prefix, contact):
    d = os.path.join(OUT, sub)
    os.makedirs(d, exist_ok=True)
    for i, f in enumerate(frames):
        resized = f.resize((max(1, round(f.width * SCALE)), max(1, round(f.height * SCALE))), Image.LANCZOS)
        polish_rgba(edge_decontaminate(resized)).save(os.path.join(d, f"{prefix}_{i:02d}.png"))
    if contact and "--debug" in sys.argv:
        os.makedirs(DEBUG, exist_ok=True)
        cols = min(8, max(1, len(frames)))
        rows = (len(frames) + cols - 1) // cols
        cell = 180
        sheet = Image.new("RGBA", (cols * cell, rows * (cell + 20)), (40, 44, 62, 255))
        dr = ImageDraw.Draw(sheet)
        for i, f in enumerate(frames):
            t = f.copy()
            t.thumbnail((cell - 10, cell - 10), Image.LANCZOS)
            cx, cy = (i % cols) * cell, (i // cols) * (cell + 20)
            sheet.paste(t, (cx + (cell - t.width) // 2, cy + (cell - t.height) // 2), t)
            dr.text((cx + 5, cy + cell + 3), f"{prefix}_{i:02d}", fill=(235, 235, 245, 255))
        sheet.save(os.path.join(DEBUG, f"{prefix}_contact.png"))
    return len(frames)


def despill(img):
    """干掉残留的洋红/粉红描边（只对不含粉色设计的素材使用）。"""
    px = img.load()
    for y in range(img.height):
        for x in range(img.width):
            r, g, b, a = px[x, y]
            if a > 0 and (r - g) > 45 and (b - g) > 45 and g < 150:
                px[x, y] = (r, g, b, 0)
    return img


def mirror_tile(img):
    """把图片和它的镜像并排，得到左右完全无缝的长图。"""
    out = Image.new("RGBA", (img.width * 2, img.height), (0, 0, 0, 0))
    out.paste(img, (0, 0))
    out.paste(img.transpose(Image.FLIP_LEFT_RIGHT), (img.width, 0))
    return out


def load(rel, clear_holes=True):
    img = key_out(Image.open(os.path.join(SRC, rel)), clear_holes=clear_holes)
    bb = img.getbbox()
    return img.crop(bb) if bb else img


def crop_regions(img, regions):
    """按给定矩形区域切分并紧裁到非透明边界，适用于排布紧凑、AABB 有交叠的精灵表。"""
    out = []
    for rx0, ry0, rx1, ry1 in regions:
        cell = img.crop((rx0, ry0, rx1, ry1))
        bb = cell.getbbox()
        if bb:
            out.append(cell.crop(bb))
    return out


def find_biomes():
    """自动发现 assets/biomes/<id>/ 下同时具备天空/中景/图块表的景观。"""
    base = os.path.join(SRC, "biomes")
    if not os.path.isdir(base):
        return []
    out = []
    for name in sorted(os.listdir(base)):
        d = os.path.join(base, name)
        if all(os.path.isfile(os.path.join(d, f)) for f in ("bg_sky.png", "bg_mid.png", "tileset.png")):
            out.append(name)
    return out


def main():
    if os.path.isdir(OUT):
        shutil.rmtree(OUT)
    os.makedirs(OUT, exist_ok=True)
    m = {}

    # ---------- 主角 ----------
    img = load("player/boy_move_sheet.png")
    boxes = components(img, gap=10)
    rows = {0: [], 1: [], 2: []}
    for x0, y0, x1, y1 in boxes:
        rows[min(2, int(((y0 + y1) / 2) / (img.height / 3)))].append((x0, (x0, y0, x1, y1)))
    move = {k: [img.crop(b) for _, b in sorted(rows[i])] for i, k in enumerate(("idle", "run", "air"))}

    # 动作表顺序：滑铲 / 热气球 / 泡泡 / 欢呼 / 摔倒
    act_sheet = load("player/boy_action_sheet.png")
    act = [despill(act_sheet.crop(b)) for b in components(act_sheet, gap=10, sort_by_x=True)]
    # 从左到右依次：滑铲 / 摔倒 / 热气球 / 泡泡 / 欢呼
    slide, stumble, balloon, bubble, cheer = act[0], act[1], act[2], act[3], act[4]

    # 所有“身体姿态”共用同一张画布，碰撞体才不会跟着贴图尺寸漂移
    poses = move["idle"] + move["run"] + move["air"] + [slide, stumble]
    cw = max(f.width for f in poses) + 6
    ch = max(f.height for f in poses) + 6
    pad = lambda fs: uniform(fs, (cw, ch))

    for key in ("idle", "run", "air"):
        m[key] = save_frames(pad(move[key]), "player", key, key)
    m["slide"] = save_frames(pad([slide]), "player", "slide", "slide")
    m["stumble"] = save_frames(pad([stumble]), "player", "stumble", "stumble")

    # 大件演出（热气球/泡泡/欢呼）单独出图，当特效用，不参与物理
    for name, im in (("fx_balloon", balloon), ("fx_bubble", bubble), ("fx_cheer", cheer)):
        d = os.path.join(OUT, "player")
        resized = im.resize((round(im.width * SCALE), round(im.height * SCALE)), Image.LANCZOS)
        polish_rgba(edge_decontaminate(resized)).save(os.path.join(d, f"{name}.png"))
    m["player_canvas"] = [round(cw * SCALE), round(ch * SCALE)]

    # ---------- 单图素材（逐块裁切，不做统一画布） ----------
    jobs = [
        ("props/forest_props.png", "props", "fp", dict(gap=5)),
        ("props/desert_props.png", "props", "dp", dict(gap=5)),
        ("props/snow_props.png", "props", "sp", dict(grid=(5, 1))),
        ("props/fx_sheet.png", "props", "fx", dict(gap=6)),
        ("items/collectibles.png", "items", "it", dict(gap=5)),
        ("items/special_items.png", "items", "spit", dict(gap=5)),
        ("props/toy_train.png", "props", "train", dict(gap=60)),
    ]
    for rel, sub, prefix, opt in jobs:
        sheet = load(rel)
        boxes = grid_boxes(sheet, *opt["grid"]) if "grid" in opt else components(sheet, gap=opt.get("gap", 6))
        m[prefix] = save_frames([sheet.crop(b) for b in boxes], sub, prefix, prefix)

    # 终点道具（含粉色气球，不做内部洋红孔洞清理，且按 5 块精确区域切分避免拱门/热气球 AABB 粘连）
    goal_raw = key_out(Image.open(os.path.join(SRC, "props/goal_props.png")), clear_holes=False)
    goal_frames = crop_regions(
        goal_raw,
        [
            (40, 60, 640, 640),       # goal_00: 终点方格旗
            (660, 60, 1500, 680),     # goal_01: 彩虹气球拱门
            (40, 620, 620, 1260),     # goal_02: 热气球
            (720, 650, 1500, 1200),   # goal_03: 宝箱
            (320, 1180, 1220, 1500),  # goal_04: 星级条
        ],
    )
    m["goal"] = save_frames(goal_frames, "props", "goal", "goal")

    # 森林敌人：固定 2 行排序，保证 0=甲虫 1=鸽子 2=滚木 3=荆棘 4=蜗牛
    en_sheet = load("enemies/forest_enemies.png")
    en_boxes = components(en_sheet, gap=5)
    en_boxes.sort(key=lambda b: (0 if (b[1] + b[3]) / 2 < en_sheet.height * 0.5 else 1, b[0]))
    m["en"] = save_frames([en_sheet.crop(b) for b in en_boxes], "enemies", "en", "en")

    # ---------- 新场景的道具 / 敌人表（自动发现） ----------
    core_biomes = {"forest", "desert", "snow"}
    props_dir = os.path.join(SRC, "props")
    if os.path.isdir(props_dir):
        for fn in sorted(os.listdir(props_dir)):
            if not fn.endswith("_props.png"):
                continue
            bid = fn[: -len("_props.png")]
            if bid in core_biomes or not os.path.isdir(os.path.join(SRC, "biomes", bid)):
                continue
            sheet = load(f"props/{fn}")
            boxes = components(sheet, gap=6)
            prefix = f"{bid}_props"
            m[prefix] = save_frames([sheet.crop(b) for b in boxes], "props", prefix, prefix)

    enemies_dir = os.path.join(SRC, "enemies")
    if os.path.isdir(enemies_dir):
        for fn in sorted(os.listdir(enemies_dir)):
            if not fn.endswith("_enemies.png"):
                continue
            bid = fn[: -len("_enemies.png")]
            if bid in core_biomes or not os.path.isdir(os.path.join(SRC, "biomes", bid)):
                continue
            sheet = load(f"enemies/{fn}")
            boxes = components(sheet, gap=6)
            prefix = f"{bid}_enemies"
            m[prefix] = save_frames([sheet.crop(b) for b in boxes], "enemies", prefix, prefix)

    # ---------- 地形图块 ----------
    for biome in find_biomes():
        sheet = load(f"biomes/{biome}/tileset.png")
        boxes = components(sheet, gap=10, min_area_ratio=0.0012)
        tiles = [despill(sheet.crop(b)) for b in boxes]
        m[f"{biome}_tiles"] = save_frames(tiles, f"biomes/{biome}", "tile", f"{biome}_tiles")

        # 地面条：裁掉地砖左右描边与下缘，只留可横向平铺的草皮/沙面，避免拼接出现竖线
        x0, y0, x1, y1 = boxes[0]
        bw, bh = x1 - x0, y1 - y0
        strip = despill(sheet.crop((x0 + int(bw * 0.10), y0 + int(bh * 0.02), x1 - int(bw * 0.10), y0 + int(bh * 0.58))))
        strip = polish_rgba(strip.resize((round(strip.width * SCALE), round(strip.height * SCALE)), Image.LANCZOS), sharpen=45)
        strip.save(os.path.join(OUT, "biomes", biome, "ground_strip.png"))
        m[f"{biome}_strip"] = [strip.width, strip.height]
        del sheet, tiles, strip
        gc.collect()

    # ---------- 背景（高清导出，避免放大发糊） ----------
    for biome in find_biomes():
        d = os.path.join(OUT, "biomes", biome)
        os.makedirs(d, exist_ok=True)
        for name in ("bg_sky", "bg_mid"):
            s = Image.open(os.path.join(SRC, f"biomes/{biome}/{name}.png")).convert("RGBA")
            orig_w = s.width
            # 控制最大尺寸既高清又不占过多内存（bg_sky 宽 <= 1100，镜像后 2200；bg_mid 宽 <= 1400）
            max_w = 1100 if name == "bg_sky" else (960 if orig_w < 3000 else 1400)
            sc = min(BG_SCALE, max_w / max(1, s.width))
            s = s.resize((max(1, round(s.width * sc)), max(1, round(s.height * sc))), Image.LANCZOS)
            s = polish_rgba(s, sharpen=32, color=1.07, contrast=1.03)
            if name == "bg_sky":
                s = mirror_tile(s)
            if name == "bg_mid":
                # 顶部做 alpha 渐变（C 层向量化加速，瞬时完成）
                band = max(1, int(s.height * 0.30))
                grad = Image.new("L", (1, s.height), 255)
                gp = grad.load()
                for y in range(band):
                    gp[0, y] = int(255 * ((y / band) ** 1.6))
                mask = grad.resize((s.width, s.height), Image.NEAREST)
                alpha = ImageChops.multiply(s.split()[3], mask)
                s.putalpha(alpha)
                bb = alpha.getbbox()
                if bb:
                    s = s.crop((0, bb[1], s.width, bb[3]))
                if orig_w < 3000:
                    s = mirror_tile(s)
            s.save(os.path.join(d, f"{name}.png"))

    with open(os.path.join(OUT, "manifest.json"), "w") as f:
        json.dump(m, f, ensure_ascii=False, indent=1)
    # 玩具道具像素表由独立脚本加工，避免重建主素材时被清掉
    build_toy_pixels()
    print("done:", m)


if __name__ == "__main__":
    main()