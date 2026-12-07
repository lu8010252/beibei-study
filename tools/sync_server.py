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
  AZURE_SPEECH_KEY     可选，微软 Azure 语音服务密钥（也可用家长中心「朗读设置」填，全设备共用）
  AZURE_SPEECH_REGION  可选，Azure 语音资源区域，默认 japaneast
  AZURE_SPEECH_VOICE   可选，中文音色，默认 zh-CN-XiaoxiaoNeural
  AZURE_TTS_TIMEOUT    可选，请求 Azure 的超时秒数，默认 10

接口：
  GET  /api/health   健康检查（无需配对码，含 dataWritable 挂载卷自检）
  GET  /api/state    取当前进度 { rev, updatedAt, state, devices }
  PUT  /api/state    提交进度 { state, baseRev, deviceId, deviceName }
                     baseRev 与服务端不一致时返回 409 + 服务端最新 state，
                     由前端做字段级合并后重试。
  GET  /p/<code>     短链跳转 /?pair=<code>，方便给投影 / 手机一次性配置
  GET  /api/tts/status        Azure 语音配置状态（不返回密钥）
  POST /api/tts/config        设置 / 清除 Azure 语音配置（需配对码）
  GET  /api/tts?text=...&voice=...&rate=...&format=mp3|wav
                     由服务器代理请求 Azure 神经语音，返回音频二进制。
                     Key 只留在服务器，不下发到网页 / APK；未配置时返回 503，
                     前端自动回退到原生中文 TTS / 浏览器语音。

状态只落在 BB_DATA_DIR/state.json，每次覆盖前自动留备份（最多 30 份）。
Azure 配置落在 BB_DATA_DIR/azure_tts.json（同在挂载卷，容器重建不丢）。
"""
import json
import os
import re
import socket
import struct
import sys
import threading
import time
import urllib.error
import urllib.request
from collections import OrderedDict, deque
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, quote, parse_qs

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


DATA_HINT = (
    '服务器数据目录 %s 不可写（%s）。容器内服务以 UID 1000 运行，'
    '而面板创建的 data 目录属主通常是 root：请在服务器执行 '
    'chown -R 1000:1000 <该目录> 后 docker restart beibei-study，'
    '或在面板「文件管理」里把 data 目录权限设为 777；'
    '也可以重新拉取新版镜像并重建容器，新版会在启动时自动修正属主。'
)


def data_diagnostics():
    """检查挂载卷是否真的可写。

    面板 / compose 自动创建的 ./data 常为 root:root 755，而容器内服务以
    UID 1000 运行，写 state.json / azure_tts.json 会报 Permission denied。
    做一次真实试写，用于启动自检、健康检查与错误提示（不做缓存，chown 后
    无需重启进程即可恢复）。
    """
    out = {'writable': False, 'dir': DATA_DIR,
           'uid': getattr(os, 'getuid', lambda: -1)(), 'hint': '', 'error': ''}
    try:
        os.makedirs(DATA_DIR, exist_ok=True)
        probe = os.path.join(DATA_DIR, '.write-test-%d' % os.getpid())
        with open(probe, 'w', encoding='utf-8') as f:
            f.write('ok')
        os.remove(probe)
        out['writable'] = True
    except Exception as e:
        out['error'] = str(e)
        out['hint'] = DATA_HINT % (DATA_DIR, e)
    return out


def friendly_write_error(e):
    """把 PermissionError / 只读文件系统变成家长能照做的修复提示。"""
    if isinstance(e, PermissionError) or getattr(e, 'errno', None) in (13, 30):
        return DATA_HINT % (DATA_DIR, e)
    return str(e)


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


# ---------------- 微软 Azure 神经语音（可选，服务器代理） ----------------
# Key 只留在服务器（环境变量或 data/azure_tts.json），网页 / APK 只请求同源
# /api/tts 拿音频：全设备共用一次配置，密钥不下发、不进 APK、不用每台设备重填。
AZURE_ENV_KEY = (os.environ.get('AZURE_SPEECH_KEY') or '').strip()
AZURE_ENV_REGION = (os.environ.get('AZURE_SPEECH_REGION') or '').strip() or 'japaneast'
AZURE_ENV_VOICE = (os.environ.get('AZURE_SPEECH_VOICE') or '').strip() or 'zh-CN-XiaoxiaoNeural'
try:
    AZURE_TTS_TIMEOUT = max(3.0, min(30.0, float(os.environ.get('AZURE_TTS_TIMEOUT') or '10')))
except ValueError:
    AZURE_TTS_TIMEOUT = 10.0

AZURE_CONFIG_FILE = os.path.join(DATA_DIR, 'azure_tts.json')
AZURE_REGION_RE = re.compile(r'^[a-z0-9]{2,32}$')
AZURE_VOICE_RE = re.compile(r'^[A-Za-z0-9\-]{1,64}$')
AZURE_CACHE_LIMIT = 200
AZURE_RATE_LIMIT = 240          # 每分钟最多合成次数，防止公网被刷
AZURE_MAX_TEXT = 200

AZURE_VOICES = [
    {'id': 'zh-CN-XiaoxiaoNeural', 'name': '晓晓 · 温和女声（推荐）'},
    {'id': 'zh-CN-XiaoyiNeural', 'name': '晓伊 · 亲切女声'},
    {'id': 'zh-CN-XiaoshuangNeural', 'name': '晓双 · 童声（低龄更亲切）'},
    {'id': 'zh-CN-YunxiNeural', 'name': '云希 · 活泼男声'},
    {'id': 'zh-CN-YunyangNeural', 'name': '云扬 · 播音男声'},
    {'id': 'zh-CN-YunjianNeural', 'name': '云健 · 沉稳男声'},
]

_azure_cache = OrderedDict()
_azure_cache_lock = threading.Lock()
_azure_hits = deque()
_azure_hits_lock = threading.Lock()
_azure_last_error = ''
_azure_error_lock = threading.Lock()


def azure_config():
    """环境变量优先；否则读家长中心保存在挂载卷里的配置。"""
    cfg = {'key': '', 'region': AZURE_ENV_REGION, 'voice': AZURE_ENV_VOICE,
           'enabled': True, 'source': 'file', 'readOnly': False}
    if AZURE_ENV_KEY:
        cfg.update({'key': AZURE_ENV_KEY, 'source': 'env', 'readOnly': True})
        return cfg
    try:
        with open(AZURE_CONFIG_FILE, 'r', encoding='utf-8') as f:
            d = json.load(f)
        if isinstance(d, dict):
            cfg['key'] = str(d.get('key') or '').strip()
            cfg['region'] = str(d.get('region') or AZURE_ENV_REGION).strip()
            cfg['voice'] = str(d.get('voice') or AZURE_ENV_VOICE).strip()
            cfg['enabled'] = bool(d.get('enabled', True))
    except Exception:
        pass
    if not cfg['key']:
        cfg['source'] = 'none'
    return cfg


def azure_status():
    c = azure_config()
    with _azure_error_lock:
        err = _azure_last_error
    with _azure_cache_lock:
        n = len(_azure_cache)
    dw = data_diagnostics()
    return {
        'enabled': bool(c['key'] and c['enabled']),
        'configured': bool(c['key']),
        'source': c['source'], 'readOnly': c['readOnly'],
        'region': c['region'], 'voice': c['voice'],
        'voices': AZURE_VOICES, 'lastError': err, 'cacheSize': n,
        'dataWritable': dw['writable'], 'dataHint': dw['hint'],
        'dataDir': dw['dir'],
        'pairRequired': bool(PAIR_CODE)
    }


def azure_save_config(patch):
    global _azure_last_error
    if AZURE_ENV_KEY:
        return 409, {'error': 'readonly',
                     'message': '密钥由服务器环境变量 AZURE_SPEECH_KEY 提供，请在 compose / 面板里修改'}
    cur = azure_config()
    # 只有显式传 key 才改密钥：空字符串 = 清除配置；不传 = 保留现有 Key。
    # 这样家长中心只改音色 / 区域时不必再输一遍密钥。
    key = str(patch['key']).strip() if 'key' in patch else cur['key']
    region = str(patch.get('region') or '').strip().lower() or cur['region']
    voice = str(patch.get('voice') or '').strip() or cur['voice']
    enabled = ((patch.get('enabled') is not False) if 'enabled' in patch
               else cur['enabled'])
    if len(key) > 256:
        return 400, {'error': 'bad_key', 'message': '密钥过长'}
    if not AZURE_REGION_RE.match(region):
        return 400, {'error': 'bad_region', 'message': '区域只能是小写字母和数字，例如 japaneast / koreacentral'}
    if not AZURE_VOICE_RE.match(voice):
        return 400, {'error': 'bad_voice', 'message': '音色名不合法，例如 zh-CN-XiaoxiaoNeural'}
    try:
        os.makedirs(DATA_DIR, exist_ok=True)
        if not key:
            if os.path.isfile(AZURE_CONFIG_FILE):
                os.remove(AZURE_CONFIG_FILE)
        else:
            tmp = AZURE_CONFIG_FILE + '.tmp'
            with open(tmp, 'w', encoding='utf-8') as f:
                json.dump({'key': key, 'region': region, 'voice': voice,
                           'enabled': enabled}, f, ensure_ascii=False)
            os.replace(tmp, AZURE_CONFIG_FILE)
        with _azure_cache_lock:
            _azure_cache.clear()
        with _azure_error_lock:
            _azure_last_error = ''
    except Exception as e:
        return 500, {'error': 'save_failed', 'message': friendly_write_error(e)}
    return 200, azure_status()


def _xml_escape(s):
    return (s.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')
             .replace('"', '&quot;').replace("'", '&apos;'))


def build_ssml(text, voice, percent):
    """幼儿跟读要慢一点：rate 由前端语速 0.5~1.5 映射为 -50%~+50%。"""
    prosody = '%+d%%' % percent
    return ('<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="zh-CN">'
            '<voice name="%s"><prosody rate="%s">%s</prosody></voice></speak>'
            % (voice, prosody, _xml_escape(text)))


def pcm_to_wav(pcm):
    """Azure 的 raw PCM 没有文件头，旧 WebView 播不了，补 44 字节标准 WAV 头。"""
    n = len(pcm)
    header = (b'RIFF' + struct.pack('<I', 36 + n) + b'WAVEfmt ' +
              struct.pack('<IHHIIHH', 16, 1, 1, 16000, 32000, 2, 16) +
              b'data' + struct.pack('<I', n))
    return header + pcm


def describe_azure_error(e):
    if isinstance(e, urllib.error.HTTPError):
        code = e.code
        if code in (401, 403):
            return 'Azure 密钥或区域不对（HTTP %d），请核对 Key 与资源所在区域' % code
        if code == 429:
            return 'Azure 请求太频繁或免费额度已用完（HTTP 429）'
        if code == 400:
            return 'Azure 拒绝了请求（HTTP 400），请检查音色名是否在该区域可用'
        return 'Azure 返回 HTTP %d' % code
    s = str(e)
    low = s.lower()
    if 'timed out' in low or isinstance(e, socket.timeout):
        return '连接 Azure 超时（服务器到 tts.speech.microsoft.com 不通或网络慢）'
    if 'ssl' in low or 'certificate' in low:
        return 'HTTPS 证书校验失败，请检查服务器时间 / CA 证书：' + s
    if isinstance(e, urllib.error.URLError):
        return '连不上 Azure：' + str(getattr(e, 'reason', e))
    return '朗读失败：' + s


def azure_synthesize(cfg, text, voice, percent, fmt):
    out_fmt = ('raw-16khz-16bit-mono-pcm' if fmt == 'wav'
               else 'audio-16khz-64kbitrate-mono-mp3')
    url = 'https://%s.tts.speech.microsoft.com/cognitiveservices/v1' % cfg['region']
    req = urllib.request.Request(url, data=build_ssml(text, voice, percent).encode('utf-8'),
                                 method='POST', headers={
        'Ocp-Apim-Subscription-Key': cfg['key'],
        'Content-Type': 'application/ssml+xml; charset=utf-8',
        'X-Microsoft-OutputFormat': out_fmt,
        'User-Agent': 'BeibeiStudy/1.0',
    })
    with urllib.request.urlopen(req, timeout=AZURE_TTS_TIMEOUT) as r:
        data = r.read(3 * 1024 * 1024)
    if not data:
        raise RuntimeError('Azure 没有返回声音数据')
    return pcm_to_wav(data) if fmt == 'wav' else data


def _cache_get(k):
    with _azure_cache_lock:
        if k in _azure_cache:
            _azure_cache.move_to_end(k)
            return _azure_cache[k]
    return None


def _cache_put(k, v):
    with _azure_cache_lock:
        _azure_cache[k] = v
        _azure_cache.move_to_end(k)
        while len(_azure_cache) > AZURE_CACHE_LIMIT:
            _azure_cache.popitem(last=False)


def _rate_ok():
    now = time.time()
    with _azure_hits_lock:
        while _azure_hits and _azure_hits[0] < now - 60:
            _azure_hits.popleft()
        if len(_azure_hits) >= AZURE_RATE_LIMIT:
            return False
        _azure_hits.append(now)
    return True


def _set_azure_error(msg):
    global _azure_last_error
    with _azure_error_lock:
        _azure_last_error = msg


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
        self.send_header('Access-Control-Allow-Methods', 'GET, PUT, POST, OPTIONS')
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

    def _audio(self, data, fmt):
        self.send_response(200)
        self.send_header('Content-Type', 'audio/wav' if fmt == 'wav' else 'audio/mpeg')
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Access-Control-Allow-Origin', '*')
        self.end_headers()
        try:
            self.wfile.write(data)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def _tts_code_ok(self, q):
        if not PAIR_CODE:
            return True
        got = (q.get('code', [''])[0] or self.headers.get('X-BB-Code') or '').strip()
        return got == PAIR_CODE

    def handle_tts(self, q):
        cfg = azure_config()
        if not cfg['key'] or not cfg['enabled']:
            return self._json(503, {'error': 'azure_not_configured',
                                    'message': '服务器还没配置微软 Azure 语音，前端会回退到系统语音'})
        if not self._tts_code_ok(q):
            return self._json(401, {'error': 'pair_code_required', 'message': '需要家庭配对码'})
        text = (q.get('text', [''])[0] or '').strip()
        if not text or len(text) > AZURE_MAX_TEXT:
            return self._json(400, {'error': 'bad_text',
                                    'message': '朗读文本为空或超过 %d 字' % AZURE_MAX_TEXT})
        voice = (q.get('voice', [''])[0] or '').strip() or cfg['voice']
        if not AZURE_VOICE_RE.match(voice):
            return self._json(400, {'error': 'bad_voice', 'message': '音色名不合法'})
        try:
            rate = float(q.get('rate', ['0.85'])[0])
        except (TypeError, ValueError):
            rate = 0.85
        rate = max(0.5, min(1.5, rate))
        percent = int(round((rate - 1) * 100))
        fmt = 'wav' if (q.get('format', [''])[0] or '').strip().lower() == 'wav' else 'mp3'
        ck = (text, voice, percent, fmt, cfg['key'][-8:])
        hit = _cache_get(ck)
        if hit is not None:
            return self._audio(hit, fmt)
        if not _rate_ok():
            return self._json(429, {'error': 'too_many_requests', 'message': '朗读请求太频繁，请稍后再试'})
        try:
            data = azure_synthesize(cfg, text, voice, percent, fmt)
            _set_azure_error('')
        except Exception as e:
            msg = describe_azure_error(e)
            _set_azure_error(msg)
            return self._json(502, {'error': 'azure_failed', 'message': msg})
        _cache_put(ck, data)
        return self._audio(data, fmt)

    def handle_tts_config(self):
        if not self._code_ok():
            return self._json(401, {'error': 'pair_code_required', 'message': '需要家庭配对码'})
        code, obj = azure_save_config(self._body())
        return self._json(code, obj)

    def do_OPTIONS(self):
        self._json(200, {'ok': True})

    def do_GET(self):
        u = urlparse(self.path)
        p = u.path
        if p == '/api/health':
            ts = azure_status()
            return self._json(200, {
                'ok': True, 'service': 'beibei-sync', 'version': 1,
                'pairRequired': bool(PAIR_CODE), 'time': now_iso(),
                'dataWritable': data_diagnostics()['writable'],
                'tts': {'enabled': ts['enabled'], 'source': ts['source'], 'voice': ts['voice']}
            })
        if p == '/api/tts/status':
            return self._json(200, azure_status())
        if p == '/api/tts':
            return self.handle_tts(parse_qs(u.query))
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

    def do_POST(self):
        p = urlparse(self.path).path
        if p == '/api/tts/config':
            return self.handle_tts_config()
        return self._json(404, {'error': 'not_found'})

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
            try:
                write_state(d)
            except Exception as e:
                return self._json(500, {'error': 'save_failed',
                                        'message': friendly_write_error(e)})
            rev = d['rev']
        return self._json(200, {'ok': True, 'rev': rev, 'updatedAt': now_iso()})


def main():
    dw = data_diagnostics()
    srv = ThreadingHTTPServer(('0.0.0.0', PORT), Handler)
    print('')
    print('  贝贝学习中心 · 多设备同步服务已启动')
    print('  ────────────────────────────────────────────')
    print('  站点根目录：        %s' % SITE_ROOT)
    print('  进度文件：          %s' % STATE_FILE)
    print('  本机打开：          http://127.0.0.1:%d/' % PORT)
    print('  监听地址：          0.0.0.0:%d（局域网 / 公网均可访问）' % PORT)
    print('  家庭配对码：        %s' % (PAIR_CODE if PAIR_CODE else '未开启（可直接连接）'))
    ts = azure_status()
    print('  微软 Azure 语音：    %s' % (
        ('已启用（来源：%s，音色 %s）' % (ts['source'], ts['voice'])) if ts['enabled']
        else '未配置（自动使用原生 / 浏览器语音，可在家长中心「朗读设置」里填 Key）'))
    print('  数据目录可写：       %s' % ('是' if dw['writable'] else '否'))
    if not dw['writable']:
        print('')
        print('  [!] 保存学习进度 / Azure 配置会失败：%s' % dw['error'])
        print('      %s' % dw['hint'])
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
