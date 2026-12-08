#!/usr/bin/env python3
"""把素材表切成单张 PNG（可选抠掉洋红底、去透明边、按比例缩放）。

用法：
  # 等宽网格切片（主角动作表：4 行，第一行 4 帧 / 第二行 6 帧 / 第三行 4 帧）
  python3 tools/slice_sheet.py assets/player/boy_move_sheet.png \
      --cols 4 --rows 3 --trim --outdir assets/player/frames

  # 自动按连通块切（道具/敌人/图标表，物件天然分离时最省事）
  python3 tools/slice_sheet.py assets/items/collectibles_transparent.png \
      --auto --trim --scale 0.25 --outdir assets/items/frames

  # 只抠洋红底，不切片
  python3 tools/slice_sheet.py assets/player/boy_action_sheet.png \
      --key-only --out assets/player/boy_action_alpha.png

依赖：pip install pillow
"""
import argparse
import os
import sys
from collections import deque

try:
    from PIL import Image
except ImportError:
    sys.exit("缺少 Pillow，请先执行： pip install pillow")


def strip_magenta(img, fuzz=60):
    """把接近洋红 (#FF00FF) 的像素置为全透明。fuzz 为 RGB 欧氏距离阈值。"""
    img = img.convert("RGBA")
    px = img.load()
    w, h = img.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            if abs(r - 255) < fuzz and g < fuzz and abs(b - 255) < fuzz:
                px[x, y] = (r, g, b, 0)
    return img


def trim(img, pad=2):
    """裁掉四周全透明像素，保留 pad 像素留白。"""
    box = img.getbbox()
    if not box:
        return img
    l, t, r, b = box
    l = max(0, l - pad)
    t = max(0, t - pad)
    r = min(img.width, r + pad)
    b = min(img.height, b + pad)
    return img.crop((l, t, r, b))


def split_grid(img, cols, rows):
    cw, ch = img.width // cols, img.height // rows
    out = []
    for ry in range(rows):
        for cx in range(cols):
            out.append(img.crop((cx * cw, ry * ch, (cx + 1) * cw, (ry + 1) * ch)))
    return out


def split_auto(img, min_area=0.001, gap=6):
    """基于 alpha 的连通块（带 gap 膨胀）自动切分，返回按阅读顺序排好的子图列表。"""
    alpha = img.split()[-1]
    w, h = img.size
    small = alpha.resize((w // 4, h // 4))  # 降采样加速
    sw, sh = small.size
    mask = small.load()
    seen = [[False] * sw for _ in range(sh)]
    boxes = []
    steps = [(-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (1, 1), (-1, 1), (1, -1)]
    for y in range(sh):
        for x in range(sw):
            if seen[y][x] or mask[x, y] < 16:
                continue
            q = deque([(x, y)])
            seen[y][x] = True
            x0 = x1 = x
            y0 = y1 = y
            count = 0
            while q:
                cx, cy = q.popleft()
                count += 1
                x0, x1 = min(x0, cx), max(x1, cx)
                y0, y1 = min(y0, cy), max(y1, cy)
                for dx, dy in steps:
                    nx, ny = cx + dx, cy + dy
                    if 0 <= nx < sw and 0 <= ny < sh and not seen[ny][nx] and mask[nx, ny] >= 16:
                        seen[ny][nx] = True
                        q.append((nx, ny))
            if count >= min_area * sw * sh:
                boxes.append((x0 * 4, y0 * 4, (x1 + 1) * 4, (y1 + 1) * 4, count))

    # 合并间距小于 gap 的框（一个物件的多个碎块）
    boxes.sort(key=lambda b: b[1])
    merged = True
    while merged:
        merged = False
        for i in range(len(boxes)):
            for j in range(i + 1, len(boxes)):
                a, b = boxes[i], boxes[j]
                if a[0] - gap <= b[2] and b[0] - gap <= a[2] and a[1] - gap <= b[3] and b[1] - gap <= a[3]:
                    boxes[i] = (min(a[0], b[0]), min(a[1], b[1]), max(a[2], b[2]), max(a[3], b[3]), a[4] + b[4])
                    boxes.pop(j)
                    merged = True
                    break
            if merged:
                break

    boxes.sort(key=lambda b: (round(b[1] / (h / 3)), b[0]))  # 先按行再按列
    return [img.crop((b[0], b[1], b[2], b[3])) for b in boxes]


def main():
    p = argparse.ArgumentParser()
    p.add_argument("input")
    p.add_argument("--cols", type=int)
    p.add_argument("--rows", type=int)
    p.add_argument("--auto", action="store_true", help="按连通块自动切分")
    p.add_argument("--trim", action="store_true", help="裁掉透明边")
    p.add_argument("--scale", type=float, default=1.0)
    p.add_argument("--key-fuzz", type=int, default=60, help="洋红底容差，0 表示不抠")
    p.add_argument("--key-only", action="store_true")
    p.add_argument("--out", default=None)
    p.add_argument("--outdir", default=None)
    p.add_argument("--prefix", default="frame")
    args = p.parse_args()

    img = Image.open(args.input)
    if args.key_fuzz > 0:
        img = strip_magenta(img, args.key_fuzz)

    if args.key_only:
        out = args.out or os.path.splitext(args.input)[0] + "_alpha.png"
        img.save(out)
        print("saved", out)
        return

    if args.auto:
        frames = split_auto(img)
    elif args.cols and args.rows:
        frames = split_grid(img, args.cols, args.rows)
    else:
        sys.exit("请指定 --cols/--rows 或 --auto")

    outdir = args.outdir or "frames"
    os.makedirs(outdir, exist_ok=True)
    n = 0
    for i, fr in enumerate(frames):
        if args.trim:
            fr = trim(fr)
        if fr.getbbox() is None:
            continue  # 全透明空帧跳过
        if args.scale != 1.0:
            fr = fr.resize((max(1, int(fr.width * args.scale)), max(1, int(fr.height * args.scale))), Image.NEAREST)
        fr.save(os.path.join(outdir, f"{args.prefix}_{n:02d}.png"))
        n += 1
    print(f"导出 {n} 帧 -> {outdir}")


if __name__ == "__main__":
    main()