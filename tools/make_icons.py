#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""生成 PWA 的 PNG 后备图标（纯标准库，无第三方依赖）。

用法：python tools/make_icons.py [输出目录，默认 assets]
Docker 构建时会自动执行；本地也可以随时重新生成。
仓库里只提交 SVG 矢量图标（assets/icon.svg），PNG 由本脚本生成。
"""
import os
import struct
import sys
import zlib

BG = (246, 243, 234)
TEAL = (47, 143, 131)
TEAL_D = (32, 110, 101)
WHITE = (255, 255, 255)
DARK = (44, 43, 53)
YELLOW = (255, 201, 71)


def rounded(x, y, x0, y0, x1, y1, r):
    if x < x0 or x > x1 or y < y0 or y > y1:
        return False
    cx = min(max(x, x0 + r), x1 - r)
    cy = min(max(y, y0 + r), y1 - r)
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r


def color(nx, ny):
    c = BG
    if rounded(nx, ny, 0.13, 0.15, 0.87, 0.89, 0.17):
        c = TEAL_D if ny > 0.80 else TEAL
    if 0.19 < nx < 0.31 and 0.21 < ny < 0.33:
        c = tuple(int(v * 0.75 + 255 * 0.25) for v in TEAL)
    for ex in (0.385, 0.615):
        if (nx - ex) ** 2 + (ny - 0.455) ** 2 < 0.011:
            c = WHITE
        if (nx - ex - 0.012) ** 2 + (ny - 0.455) ** 2 < 0.0032:
            c = DARK
    d = ((nx - 0.5) / 0.205) ** 2 + ((ny - 0.545) / 0.205) ** 2
    if 0.80 < d < 1.05 and ny > 0.585:
        c = DARK
    if abs(nx - 0.78) + abs(ny - 0.22) < 0.085:
        c = YELLOW
    if abs(nx - 0.78) * 2.4 + abs(ny - 0.22) * 2.4 < 0.085:
        c = YELLOW
    return c


def chunk(tag, data):
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xffffffff)


def make(size, path):
    rows = []
    for j in range(size):
        ny = (j + 0.5) / size
        row = bytearray()
        for i in range(size):
            nx = (i + 0.5) / size
            r, g, b = color(nx, ny)
            row += bytes((r, g, b, 255))
        rows.append(b"\x00" + bytes(row))
    png = (b"\x89PNG\r\n\x1a\n" +
           chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)) +
           chunk(b"IDAT", zlib.compress(b"".join(rows), 9)) +
           chunk(b"IEND", b""))
    with open(path, "wb") as f:
        f.write(png)
    print("  已生成 %s (%d bytes)" % (path, len(png)))


def main():
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets")
    os.makedirs(out, exist_ok=True)
    make(192, os.path.join(out, "icon-192.png"))
    make(512, os.path.join(out, "icon-512.png"))


if __name__ == "__main__":
    main()
