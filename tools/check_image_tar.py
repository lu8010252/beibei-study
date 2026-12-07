#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""校验 docker save 导出的镜像包（.tar.gz）是否完整、架构与 tag 是否正确。

用法：python3 tools/check_image_tar.py <包路径>:<期望架构> [...]
仅用 Python 标准库，CI 与本地都可运行，不需要安装 Docker。

docker save 的 tar 里 manifest.json / config 路径可能带或不带 "./" 前缀，
因此成员查找做了容错，避免 GNU tar 精确路径匹配失败。
"""
import gzip
import io
import json
import sys
import tarfile


def member(tf, name):
    """在 tar 中找到成员名，兼容 'manifest.json' / './manifest.json' / 'a/manifest.json'。"""
    if not name:
        return None
    for n in tf.getnames():
        if n == name or n.lstrip('./') == name or n.endswith('/' + name):
            return n
    return None


def check(path, expect):
    with open(path, 'rb') as f:
        data = f.read()
    if not data:
        raise RuntimeError('%s 为空' % path)
    raw = gzip.decompress(data)
    tf = tarfile.open(fileobj=io.BytesIO(raw))

    m = member(tf, 'manifest.json')
    if not m:
        raise RuntimeError('%s 找不到 manifest.json；成员示例：%s' % (path, tf.getnames()[:8]))
    man = json.loads(tf.extractfile(m).read().decode('utf-8'))
    if not man:
        raise RuntimeError('%s manifest.json 为空' % path)
    entry = man[0]

    tags = [t for t in (entry.get('RepoTags') or []) if t]
    if not any('beibei-study:latest' in t for t in tags):
        raise RuntimeError('%s 镜像 tag 不对：%s' % (path, tags))

    c = member(tf, entry.get('Config'))
    if not c:
        raise RuntimeError('%s 找不到 config：%s' % (path, entry.get('Config')))
    cfg = json.loads(tf.extractfile(c).read().decode('utf-8'))
    arch = cfg.get('architecture')
    if arch != expect:
        raise RuntimeError('%s 架构不符：期望 %s，实际 %s' % (path, expect, arch))
    if cfg.get('os') != 'linux':
        raise RuntimeError('%s os 不符：%s' % (path, cfg.get('os')))
    layers = entry.get('Layers') or []
    if not layers:
        raise RuntimeError('%s 无镜像层' % path)
    cmd = cfg.get('config', {}).get('Cmd')
    if not cmd:
        raise RuntimeError('%s 无启动命令' % path)

    print('OK  %s | %d bytes | arch=%s os=%s | tags=%s | %d 层 | CMD=%s'
          % (path, len(data), arch, cfg.get('os'), ','.join(tags), len(layers), cmd))
    return arch


def main():
    if len(sys.argv) < 2:
        print('::error::用法：check_image_tar.py <包>:<期望架构> [...]')
        return 2
    arches = []
    for arg in sys.argv[1:]:
        if ':' not in arg:
            print('::error::参数格式错误：%s' % arg)
            return 2
        path, expect = arg.rsplit(':', 1)
        try:
            arches.append(check(path, expect))
        except Exception as e:
            print('::error::%s' % e)
            return 1
    if len(arches) == 2 and arches[0] == arches[1]:
        print('::error::两个包架构相同：%s' % arches)
        return 1
    print('校验通过，架构：%s' % arches)
    return 0


if __name__ == '__main__':
    sys.exit(main())
