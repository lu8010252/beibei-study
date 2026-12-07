#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""生成 Android TV 所需位图资源（纯标准库，无第三方依赖）。

  - res/drawable-xhdpi/tv_banner.png   320x180 电视启动器横幅
  - res/mipmap-xxxhdpi/ic_launcher.png 192x192 应用图标

横幅刻意不写中文文字（避免依赖字体），由系统启动器叠加应用名。
用法：python tools/make_android_assets.py [android/app/src/main/res 目录]
"""
import os
import struct
import sys
import zlib

BG = (245, 242, 233)
TEAL = (47, 143, 131)
TEAL_D = (32, 107, 98)
WHITE = (255, 255, 255)
DARK = (44, 43, 53)
YELLOW = (242, 185, 60)
CORAL = (239, 131, 80)
PURPLE = (135, 121, 207)


def png(path, w, h, pixels):
    """pixels: 每行是 [(r,g,b,a), ...] 的列表"""
    def chunk(tag, data):
        c = struct.pack('>I', len(data)) + tag + data
        return c + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)

    raw = bytearray()
    for y in range(h):
        raw.append(0)
        for x in range(w):
            raw.extend(pixels[y][x])
    ihdr = struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0)
    data = (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', ihdr)
            + chunk(b'IDAT', zlib.compress(bytes(raw), 9)) + chunk(b'IEND', b''))
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'wb') as f:
        f.write(data)
    return len(data)


def solid(w, h, c):
    return [[(c[0], c[1], c[2], 255) for _ in range(w)] for _ in range(h)]


def rect(px, w, h, x0, y0, x1, y1, c, radius=0):
    for y in range(max(0, y0), min(h, y1)):
        for x in range(max(0, x0), min(w, x1)):
            ok = True
            if radius:
                cx = min(max(x, x0 + radius), x1 - radius - 1)
                cy = min(max(y, y0 + radius), y1 - radius - 1)
                if (x - cx) ** 2 + (y - cy) ** 2 > radius * radius:
                    ok = False
            if ok:
                px[y][x] = (c[0], c[1], c[2], 255)


def disc(px, w, h, cx, cy, r, c):
    for y in range(max(0, int(cy - r)), min(h, int(cy + r) + 1)):
        for x in range(max(0, int(cx - r)), min(w, int(cx + r) + 1)):
            if (x - cx) ** 2 + (y - cy) ** 2 <= r * r:
                px[y][x] = (c[0], c[1], c[2], 255)


def draw_mascot(px, w, h, ox, oy, size):
    """方块「贝贝」：圆角青绿身体 + 眼睛 + 微笑 + 星角"""
    s = size
    rect(px, w, h, ox, oy, ox + s, oy + s, TEAL_D, int(s * 0.22))
    rect(px, w, h, ox, oy, ox + s, oy + int(s * 0.82), TEAL, int(s * 0.22))
    # 高光
    rect(px, w, h, ox + int(s * .12), oy + int(s * .12),
         ox + int(s * .30), oy + int(s * .30),
         tuple(int(v * .72 + 255 * .28) for v in TEAL), int(s * .05))
    # 眼睛
    for ex in (0.36, 0.64):
        disc(px, w, h, ox + int(s * ex), oy + int(s * .45), int(s * .085), WHITE)
        disc(px, w, h, ox + int(s * (ex + .025)), oy + int(s * .45), int(s * .042), DARK)
    # 微笑
    for i in range(int(s * .30)):
        t = i / max(1, int(s * .30))
        x = ox + int(s * (.38 + .24 * t))
        y = oy + int(s * (.60 + .16 * (2 * t - 1) ** 2))
        disc(px, w, h, x, y, max(1, int(s * .018)), DARK)
    # 右上星角
    sx, sy = ox + int(s * .80), oy + int(s * .17)
    for i in range(int(s * .13)):
        disc(px, w, h, sx + i, sy - i, max(1, int(s * .022)), YELLOW)
        disc(px, w, h, sx - i, sy - i, max(1, int(s * .022)), YELLOW)


def banner(path):
    w, h = 320, 180
    px = solid(w, h, BG)
    # 背景装饰：几个柔和色块
    rect(px, w, h, 0, h - 22, w, h, (232, 224, 205))
    rect(px, w, h, 250, 0, 320, 8, YELLOW)
    rect(px, w, h, 0, 0, 10, h, TEAL)
    disc(px, w, h, 285, 40, 26, (222, 238, 233))
    disc(px, w, h, 42, 150, 18, (253, 232, 220))
    # 三个小方块伙伴
    for i, (c, x) in enumerate([(CORAL, 205), (PURPLE, 240), (YELLOW, 275)]):
        rect(px, w, h, x, 118, x + 24, 142, c, 6)
        disc(px, w, h, x + 8, 128, 2, WHITE)
        disc(px, w, h, x + 16, 128, 2, WHITE)
    # 主体吉祥物
    draw_mascot(px, w, h, 46, 28, 118)
    # 右侧「文字占位」用条块表示，启动器会叠加应用名
    rect(px, w, h, 182, 52, 292, 66, TEAL, 7)
    rect(px, w, h, 182, 76, 262, 86, (200, 195, 183), 5)
    rect(px, w, h, 182, 94, 240, 102, (216, 211, 199), 4)
    return png(path, w, h, px)


def icon(path):
    w = h = 192
    px = solid(w, h, BG)
    rect(px, w, h, 0, 0, w, h, BG, 42)
    draw_mascot(px, w, h, 24, 24, 144)
    return png(path, w, h, px)


def main():
    root = sys.argv[1] if len(sys.argv) > 1 else os.path.join(
        os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
        'android', 'app', 'src', 'main', 'res')
    a = banner(os.path.join(root, 'drawable-xhdpi', 'tv_banner.png'))
    b = icon(os.path.join(root, 'mipmap-xxxhdpi', 'ic_launcher.png'))
    print('tv_banner.png %d bytes, ic_launcher.png %d bytes' % (a, b))


if __name__ == '__main__':
    main()
