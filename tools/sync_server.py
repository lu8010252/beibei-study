#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""贝贝学习中心 · 多设备同步服务（零依赖，仅 Python 标准库）

一个进程同时做两件事：
  1) 托管整个静态站点，电脑 / 投影 / 手机打开同一个地址；
  2) 提供版本化的学习进度接口，多设备自动同步。

运行方式：
  本地：   python tools/sync_server.py                 # 默认 8787
  Docker： docker compose up -d                      # 见 Dockerfile / docker-compose.yml

环境变量：
  PORT           监听端口，默认 8787
  BB_DATA_DIR    状态文件目录，默认 tools/data（Docker 中为 /app/data）
  BB_SITE_ROOT   站点根目录，默认本脚本上一级（Docker 中为 /app/site）
  BB_PAIR_CODE   家庭配对码；设置后所有 /api/state 请求必须带 X-BB-Code
  BB_QUIET       设为 1 关闭访问日志

接口：
  GET  /api/health   健康检查（无需配对码）
  GET  /api/state    取当前进度 { rev, updatedAt, state, devices }
  PUT  /api/state    提交进度 { state, baseRev, deviceId, deviceName }
                     baseRev 与服务端不一致时返回 409 + 服务端最新 state，
                     由前端做字段级合并后重试。
  GET  /p/<code>     短链跳转 /?pair=<code>，方便给投影 / 手机一次性配置

状态只落在 BB_DATA_DIR/state.json，每次覆盖前自动留备份（最多 30 份）。
"""
import json
import os
import sys
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, quote

HERE = os.path.dirname(os.path.abspath(__file__))
SITE_ROOT = os.path.abspath(os.environ.get('BB_SITE_ROOT') or os.path.dirname(HERE))
DATA_DIR = os.path.abspath(os.environ.get('BB_DATA_DIR') or os.path.join(HERE, 'data'))
STATE_FILE = os.path.join(DATA_DIR, 'state.json')
BACKUP_DIR = os.path.join(DATA_DIR, 'backups')
PAIR_CODE = (os.environ.get('BB_PAIR_CODE') or '').strip()
PORT = int(os.environ.get('PORT', '8787'))
QUIET = os.environ.get('BB_QUIET', '') == '1'

_lock = threading.Lock()

# 不允许通过静态服务直接读到进度文件 / 配置
DENY_PREFIXES = ('/tools/data', '/.git', '/.workbuddy', '/data/')
DENY_FILES = ('/dockerfile', '/docker-compose.yml', '/.dockerignore',
              '/.gitignore', '/tools/caddyfile.example', '/caddyfile')


def now_iso():
    off = -time.timezone  # UTC 以东为正
    sign = '+' if off >= 0 else '-'
    off = abs(off)
    tz = '%s%02d:%02d' % (sign, off // 3600, (off % 3600) // 60)
    return time.strftime('%Y-%m-%dT%H:%M:%S', time.localtime()) + tz


def initial_state():
    return {'rev': 0, 'updatedAt': '', 'state': None, 'devices': {}, 'createdAt': now_iso()}


def read_state():
    if not os.path.isfile(STATE_FILE):
        return initial_state()
    try:
        with open(STATE_FILE, 'r', encoding='utf-8') as f:
            d = json.load(f)
        if not isinstance(d, dict) or 'rev' not in d:
            return initial_state()
        d.setdefault('devices', {})
        return d
    except Exception:
        return initial_state()


def write_state(d):
    os.makedirs(DATA_DIR, exist_ok=True)
    tmp = STATE_FILE + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(d, f, ensure_ascii=False, separators=(',', ':'))
    os.replace(tmp, STATE_FILE)


def backup(d):
    """每次接收新版本前留一份快照，便于找回误操作前的数据。"""
    try:
        os.makedirs(BACKUP_DIR, exist_ok=True)
        if d.get('state'):
            p = os.path.join(BACKUP_DIR, 'rev-%04d.json' % int(d.get('rev', 0)))
            with open(p, 'w', encoding='utf-8') as f:
                json.dump({'rev': d.get('rev'), 'updatedAt': d.get('updatedAt'),
                           'state': d.get('state')}, f, ensure_ascii=False)
            files = sorted(x for x in os.listdir(BACKUP_DIR) if x.startswith('rev-'))
            for old in files[:-30]:
                os.remove(os.path.join(BACKUP_DIR, old))
    except Exception:
        pass


def local_ips():
    ips = []
    try:
        import socket
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(('223.5.5.5', 80))
        ips.append(s.getsockname()[0])
        s.close()
    except Exception:
        pass
    try:
        import socket
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ip = info[4][0]
            if ip not in ips and not ip.startswith('127.'):
                ips.append(ip)
    except Exception:
        pass
    return ips


class Handler(SimpleHTTPRequestHandler):
    server_version = 'BeibeiSync/1.0'

    def __init__(self, *a, **kw):
        super().__init__(*a, directory=SITE_ROOT, **kw)

    def log_message(self, fmt, *args):
        if QUIET:
            return
        sys.stderr.write('  %s\n' % (fmt % args))

    def end_headers(self):
        # 静态资源不强制缓存，更新站点后各设备刷新即可拿到新版本
        if not urlparse(self.path).path.startswith('/api/'):
            self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def _json(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type, X-BB-Code, X-BB-Device')
        self.send_header('Access-Control-Allow-Methods', 'GET, PUT, OPTIONS')
        self.end_headers()
        self.wfile.write(body)

    def _body(self):
        n = int(self.headers.get('Content-Length') or 0)
        if n <= 0 or n > 12 * 1024 * 1024:
            return {}
        try:
            return json.loads(self.rfile.read(n).decode('utf-8'))
        except Exception:
            return {}

    def _code_ok(self):
        if not PAIR_CODE:
            return True
        return (self.headers.get('X-BB-Code') or '').strip() == PAIR_CODE

    def _deny(self, p):
        low = p.lower()
        return any(low.startswith(x) for x in DENY_PREFIXES) or low in DENY_FILES

    def do_OPTIONS(self):
        self._json(200, {'ok': True})

    def do_GET(self):
        p = urlparse(self.path).path
        if p == '/api/health':
            return self._json(200, {
                'ok': True, 'service': 'beibei-sync', 'version': 1,
                'pairRequired': bool(PAIR_CODE), 'time': now_iso()
            })
        if p == '/api/state':
            if not self._code_ok():
                return self._json(401, {'error': 'pair_code_required', 'message': '需要家庭配对码'})
            with _lock:
                d = read_state()
            return self._json(200, {
                'rev': d['rev'], 'updatedAt': d.get('updatedAt', ''),
                'state': d.get('state'), 'devices': d.get('devices', {}),
                'pairRequired': bool(PAIR_CODE), 'serverTime': now_iso()
            })
        if p.startswith('/p/') and 0 < len(p) - 3 <= 32:
            code = quote(p[3:].strip())
            self.send_response(302)
            self.send_header('Location', '/?pair=' + code)
            self.send_header('Content-Length', '0')
            self.end_headers()
            return
        if p.startswith('/api/'):
            return self._json(404, {'error': 'not_found'})
        if self._deny(p):
            return self.send_error(404, 'Not Found')
        return super().do_GET()

    def do_PUT(self):
        p = urlparse(self.path).path
        if p != '/api/state':
            return self._json(404, {'error': 'not_found'})
        if not self._code_ok():
            return self._json(401, {'error': 'pair_code_required', 'message': '需要家庭配对码'})
        body = self._body()
        state = body.get('state')
        if not isinstance(state, dict):
            return self._json(400, {'error': 'bad_state', 'message': 'state 必须是对象'})
        try:
            base_rev = int(body.get('baseRev') or 0)
        except Exception:
            base_rev = 0
        dev_id = str(body.get('deviceId') or 'unknown')[:64]
        dev_name = str(body.get('deviceName') or '未命名设备')[:40]
        with _lock:
            d = read_state()
            if base_rev != d['rev'] and d.get('state') is not None:
                return self._json(409, {
                    'error': 'conflict', 'rev': d['rev'],
                    'updatedAt': d.get('updatedAt', ''), 'state': d.get('state')
                })
            backup(d)
            d['rev'] = d['rev'] + 1
            d['updatedAt'] = now_iso()
            d['state'] = state
            d['devices'][dev_id] = {'name': dev_name, 'at': now_iso()}
            if len(d['devices']) > 12:
                keep = sorted(d['devices'].items(), key=lambda kv: kv[1].get('at', ''))[-12:]
                d['devices'] = dict(keep)
            write_state(d)
            rev = d['rev']
        return self._json(200, {'ok': True, 'rev': rev, 'updatedAt': now_iso()})


def main():
    os.makedirs(DATA_DIR, exist_ok=True)
    srv = ThreadingHTTPServer(('0.0.0.0', PORT), Handler)
    print('')
    print('  贝贝学习中心 · 多设备同步服务已启动')
    print('  ────────────────────────────────────────────')
    print('  站点根目录：        %s' % SITE_ROOT)
    print('  进度文件：          %s' % STATE_FILE)
    print('  本机打开：          http://127.0.0.1:%d/' % PORT)
    print('  监听地址：          0.0.0.0:%d（局域网 / 公网均可访问）' % PORT)
    print('  家庭配对码：        %s' % (PAIR_CODE if PAIR_CODE else '未开启（可直接连接）'))
    print('  ────────────────────────────────────────────')
    print('  电脑 / 投影 / 手机打开同一个地址，学习进度自动同步。')
    print('  只开静态页面（如 GitHub Pages）时会自动退回本机存储，功能不受影响。')
    print('')
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print('\n  已停止。')
    finally:
        srv.server_close()


if __name__ == '__main__':
    main()
