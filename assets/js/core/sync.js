/* 多设备同步：可插拔 provider + 字段级合并。
   默认 provider 走同源 /api/*（Docker 同步服务）；探测不到接口时自动退回纯本机。
   未来接其它后端：BB.sync.register('name', { pull, push, probe }) 即可。 */
(function () {
  var BB = (window.BB = window.BB || {});
  var U = BB.utils, S = BB.store;
  var CFG_KEY = 'beibei_sync_v1';
  var LOCAL_ONLY = { tvMode: 1, voiceURI: 1 }; // 每台设备各自保留，不参与同步
  var cfg = loadCfg();
  var providers = {};
  var active = null;                 // 当前 provider 名
  var listeners = [];
  var applying = false, dirty = true, busy = false, pushQueued = false;
  var pushTimer = null, pollTimer = null;
  var baseRev = 0;
  var appliedRev = -1;      // 已经合并过的服务端版本：版本没变就不再合并、不再重绘页面
  var status = {
    mode: 'off', label: '仅本机', detail: '', rev: 0, lastAt: '',
    server: '', pairRequired: false, devices: {}, deviceName: cfg.deviceName, error: ''
  };

  function obj(x) { return x && typeof x === 'object' ? x : {}; }
  function arr(x) { return Array.isArray(x) ? x : []; }
  function earlier(a, b) { a = a || ''; b = b || ''; if (!a) return b; if (!b) return a; return a < b ? a : b; }
  function later(a, b) { return a < b ? b : a; }
  function maxNum(a, b) { return Math.max(Number(a) || 0, Number(b) || 0); }

  function guessName() {
    var ua = '';
    try { ua = navigator.userAgent || ''; } catch (e) {}
    if (/TV|SMART|Projector|投影/i.test(ua)) return '投影';
    if (/Android|iPhone|iPad|Mobile/i.test(ua)) return '手机';
    return '电脑';
  }

  function loadCfg() {
    var d = { enabled: true, serverUrl: '', pairCode: '', deviceId: U.uid(), deviceName: guessName(), auto: true };
    try {
      var raw = localStorage.getItem(CFG_KEY);
      if (raw) { var o = JSON.parse(raw); for (var k in d) if (o[k] !== undefined && o[k] !== null) d[k] = o[k]; }
    } catch (e) {}
    /* 一次性配置链接：/?pair=123456 或 /p/123456；srv= 指定另一台服务器 */
    try {
      var q = new URLSearchParams(location.search);
      if (q.get('pair')) { d.pairCode = String(q.get('pair')); d.enabled = true; d.auto = true; }
      if (q.get('srv')) d.serverUrl = String(q.get('srv'));
    } catch (e) {}
    return d;
  }
  function saveCfg() { try { localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); } catch (e) {} }

  function apiBase() {
    var s = String(cfg.serverUrl || '').trim().replace(/\/+$/, '');
    if (s) return s;
    if (location.protocol === 'file:' || location.protocol === 'about:') return '';
    return location.origin;
  }
  function available() {
    return !!cfg.enabled && typeof window.fetch === 'function' && !!apiBase();
  }

  function emit() { listeners.forEach(function (f) { try { f(statusObj()); } catch (e) {} }); }
  function statusObj() {
    return {
      mode: status.mode, label: status.label, detail: status.detail, rev: status.rev,
      lastAt: status.lastAt, server: status.server, pairRequired: status.pairRequired,
      devices: status.devices, deviceName: status.deviceName, error: status.error,
      enabled: !!cfg.enabled, auto: !!cfg.auto, pairCode: cfg.pairCode ? '******' : '',
      deviceId: cfg.deviceId, serverUrl: cfg.serverUrl
    };
  }
  function setMode(mode, label, detail, err) {
    status.mode = mode; status.label = label; status.detail = detail || '';
    status.error = err || ''; status.server = apiBase(); status.deviceName = cfg.deviceName;
    emit();
  }

  /* ---------------- 合并：以服务端为准 + 本地进度并集 ---------------- */
  function unionById(remote, local) {
    var out = arr(remote).slice(), seen = {};
    out.forEach(function (x) { if (x && x.id) seen[x.id] = 1; });
    arr(local).forEach(function (x) { if (x && x.id && !seen[x.id]) { out.push(x); seen[x.id] = 1; } });
    return out;
  }
  function bankScore(x) {
    if (!x || !arr(x.volumes).length) return 0;
    if (x.source === 'imported' || x.source === 'starter') return 2;
    if (x.source === 'demo') return 1;
    return 0;
  }
  function preferBank(local, remote) {
    var a = obj(local), b = obj(remote);
    var sa = bankScore(a), sb = bankScore(b);
    if (sa !== sb) return sa > sb ? U.deepClone(a) : U.deepClone(b);
    if (sa === 0) return U.deepClone(b);
    return String(a.importedAt || '') > String(b.importedAt || '') ? U.deepClone(a) : U.deepClone(b);
  }
  function mergeMarks(a, b) {
    var out = {}, la = obj(a), rb = obj(b), keys = U.uniq(Object.keys(la).concat(Object.keys(rb)));
    keys.forEach(function (k) {
      var x = la[k], y = rb[k];
      if (x == null) out[k] = y;
      else if (y == null) out[k] = x;
      else out[k] = (x === 'unknown' || y === 'unknown') ? 'unknown' : (y || x);
    });
    return out;
  }
  function mergeDay(local, remote) {
    var l = obj(local), r = U.deepClone(obj(remote));
    r.steps = {};
    ['new', 'reading', 'wordReview', 'sentenceReview'].forEach(function (k) {
      r.steps[k] = !!((l.steps && l.steps[k]) || (remote && remote.steps && remote.steps[k]));
    });
    r.marks = mergeMarks(l.marks, remote && remote.marks);
    /* 新字计划取「更完整」的一方：避免刚按新设置重排到 3 个，却被服务端旧的 2 个覆盖 */
    var rn = arr(remote && remote.newChars), ln = arr(l.newChars);
    r.newChars = rn.length >= ln.length ? rn.slice() : ln.slice();
    r.planCount = Math.max(Number((remote && remote.planCount) || 0),
                           Number(l.planCount || 0), r.newChars.length);
    r.completedAt = earlier(l.completedAt, remote && remote.completedAt);
    r.reward = maxNum(l.reward, remote && remote.reward);
    r.recommendation = (remote && remote.recommendation) || l.recommendation || null;
    return r;
  }
  function mergeAns(x, y) {
    x = obj(x); y = obj(y);
    return {
      unknown: U.uniq(arr(x.unknown).concat(arr(y.unknown))),
      chosen: (y.chosen !== undefined && y.chosen !== null) ? y.chosen : x.chosen,
      correct: !!(x.correct || y.correct), done: !!(x.done || y.done)
    };
  }
  function mergeWeekend(local, remote) {
    var l = obj(local), r = U.deepClone(obj(remote));
    ['weekKey', 'label', 'questions', 'chars', 'words', 'target', 'createdAt'].forEach(function (k) {
      if (r[k] === undefined || r[k] === null || (Array.isArray(r[k]) && !r[k].length)) r[k] = l[k];
    });
    var la = obj(l.answers), rb = obj(remote && remote.answers), answers = {};
    U.uniq(Object.keys(la).concat(Object.keys(rb))).forEach(function (k) {
      answers[k] = (la[k] && rb[k]) ? mergeAns(la[k], rb[k]) : U.deepClone(la[k] || rb[k]);
    });
    r.answers = answers;
    r.index = maxNum(l.index, remote && remote.index);
    r.completedAt = earlier(l.completedAt, remote && remote.completedAt);
    r.rewardClaimed = !!(l.rewardClaimed || (remote && remote.rewardClaimed));
    r.practiceRuns = maxNum(l.practiceRuns, remote && remote.practiceRuns);
    return r;
  }
  function mergeReading(local, remote) {
    var l = obj(local), r = U.deepClone(obj(remote));
    r.completedParts = U.uniq(arr(l.completedParts).concat(arr(r.completedParts)));
    r.rewardedParts = U.uniq(arr(l.rewardedParts).concat(arr(r.rewardedParts)));
    r.lastPartId = r.lastPartId || l.lastPartId || '';
    r.lastPage = maxNum(l.lastPage, r.lastPage);
    return r;
  }
  function mergeByKeyValue(local, remote, keyFn, mergeFn) {
    var out = {}, la = obj(local), rb = obj(remote);
    Object.keys(rb).forEach(function (k) { out[k] = U.deepClone(rb[k]); });
    Object.keys(la).forEach(function (k) {
      if (!out[k]) out[k] = U.deepClone(la[k]);
      else out[k] = mergeFn(la[k], rb[k], k);
    });
    return out;
  }

  function mergeStates(local, remote) {
    var a = obj(local), b = obj(remote), out = U.deepClone(b);

    /* 设置：学习参数按服务端；TV 模式与语音属于设备本身，保留本机 */
    var ls = obj(a.settings), rs = obj(b.settings), st = {};
    Object.keys(rs).forEach(function (k) { if (!LOCAL_ONLY[k]) st[k] = rs[k]; });
    Object.keys(ls).forEach(function (k) { if (!LOCAL_ONLY[k] && st[k] === undefined) st[k] = ls[k]; });
    Object.keys(LOCAL_ONLY).forEach(function (k) { st[k] = (k in ls) ? ls[k] : rs[k]; });
    out.settings = st;

    out.bank = preferBank(a.bank, b.bank);
    /* 内置演示数据已下线：并集时也剔除，避免旧设备 / 旧备份把演示故事推回来 */
    out.stories = unionById(b.stories, a.stories).filter(function (x) {
      return x && x.source !== 'demo';
    });
    out.subtitleDrafts = unionById(b.subtitleDrafts, a.subtitleDrafts);
    out.baselineKnown = U.uniq(arr(a.baselineKnown).concat(arr(b.baselineKnown)));
    out.introSeen = !!(a.introSeen || b.introSeen);

    /* 已学字：并集，重复时保留更早的学会时间 */
    out.learnedHere = mergeByKeyValue(a.learnedHere, b.learnedHere, null, function (x, y) {
      return String(obj(x).at || '') < String(obj(y).at || '') ? U.deepClone(x) : U.deepClone(y);
    });

    /* 生字表：并集，命中次数取大、时间取全 */
    var uk = {}, ul = arr(a.unknown).concat(arr(b.unknown));
    ul.forEach(function (u) {
      if (!u || !u.text) return;
      var k = (u.type || 'char') + ':' + u.text, e = uk[k];
      if (!e) { uk[k] = U.deepClone(u); return; }
      e.hits = maxNum(e.hits, u.hits);
      e.addedAt = earlier(e.addedAt, u.addedAt);
      e.lastAt = later(e.lastAt || '', u.lastAt || '');
      if (!e.from) e.from = u.from;
    });
    out.unknown = Object.keys(uk).map(function (k) { return uk[k]; });

    /* 伙伴：并集 */
    var pk = {};
    arr(a.partners).concat(arr(b.partners)).forEach(function (p) {
      if (!p || !p.char) return;
      if (!pk[p.char] || String(p.at || '') < String(pk[p.char].at || '')) pk[p.char] = U.deepClone(p);
    });
    out.partners = Object.keys(pk).map(function (k) { return pk[k]; });

    out.days = mergeByKeyValue(a.days, b.days, null, mergeDay);
    out.weekends = mergeByKeyValue(a.weekends, b.weekends, null, mergeWeekend);
    out.reading = mergeByKeyValue(a.reading, b.reading, null, mergeReading);
    /* 预留给拼音 / 数学 / 英语的进度空间，按学科合并，互不覆盖 */
    out.subjects = mergeByKeyValue(a.subjects, b.subjects, null, function (x, y) {
      return U.deepClone(y || x || {});
    });

    /* 奖励：星数取大，明细按时间去重 */
    var ra = obj(a.rewards), rb = obj(b.rewards), log = {}, rows = arr(ra.log).concat(arr(rb.log));
    rows.forEach(function (r) {
      if (!r) return;
      var k = String(r.at || '') + '|' + String(r.reason || '') + '|' + Number(r.amount || 0);
      if (!log[k]) log[k] = U.deepClone(r);
    });
    out.rewards = { stars: maxNum(ra.stars, rb.stars), log: Object.keys(log).map(function (k) { return log[k]; })
      .sort(function (x, y) { return String(y.at || '').localeCompare(String(x.at || '')); }).slice(0, 200) };

    out.version = 1;
    return out;
  }

  function outgoing(state) {
    var o = U.deepClone(state);
    if (o.settings) { delete o.settings.tvMode; delete o.settings.voiceURI; }
    return o;
  }
  function apply(merged) {
    applying = true;
    try {
      S.replace(merged);
      if (BB.data && BB.data.invalidate) BB.data.invalidate();
    } finally { applying = false; }
  }
  /* 只在「内容确实变了」且当前是首页 / 家长中心时才重绘：
     避开弹窗、输入框和学习流程，并保持滚动位置，避免页面看起来在自动刷新。 */
  function softRefresh() {
    try {
      if (document.querySelector('#overlay .modal')) return;        // 有弹窗正在填
      var ae = document.activeElement, tag = ae && ae.tagName ? ae.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (ae && ae.isContentEditable) return;
      var h = location.hash || '#/home';
      var ok = h === '#/home' || h.indexOf('#/home?') === 0 || h.indexOf('#/parent') === 0;
      if (!ok) return;
      var y = window.pageYOffset || document.documentElement.scrollTop || 0;
      BB.router.dispatch();
      window.scrollTo(0, y);
    } catch (e) {}
  }

  /* 粗比较：内容一致就不写盘、不重绘（题库上千张卡也只在这时才序列化一次） */
  function sameState(a, b) {
    try { return JSON.stringify(a) === JSON.stringify(b); } catch (e) { return false; }
  }

  /* ---------------- 网络层 ---------------- */
  function request(path, method, body) {
    var headers = { 'Content-Type': 'application/json' };
    if (cfg.pairCode) headers['X-BB-Code'] = cfg.pairCode;
    headers['X-BB-Device'] = cfg.deviceId;
    return window.fetch(apiBase() + path, {
      method: method || 'GET', headers: headers,
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store', credentials: 'omit'
    }).then(function (res) {
      return res.text().then(function (txt) {
        var j;
        try { j = JSON.parse(txt); } catch (e) { throw new Error('服务器返回的不是 JSON（可能只是普通静态页面）'); }
        if (!res.ok) {
          var err = new Error(j.message || ('HTTP ' + res.status));
          err.status = res.status; err.data = j; throw err;
        }
        return j;
      });
    });
  }

  function provider() { return providers[active] || null; }

  function probe() {
    var p = provider();
    setMode('busy', '连接中', '正在探测同步服务');
    return p.probe().then(function (h) {
      status.pairRequired = !!(h && h.pairRequired);
      if (status.pairRequired && !cfg.pairCode) {
        setMode('need', '需要配对码', '在家长中心 → 多设备同步 输入家庭配对码');
        return null;
      }
      return pull(true);
    }).catch(function (e) {
      setMode('error', '连接失败', e.message, e.message);
      return null;
    });
  }

  function pull(initial) {
    var p = provider();
    return p.pull().then(function (d) {
      var rev = Number(d.rev) || 0;
      baseRev = rev;
      status.rev = rev;
      status.devices = d.devices || {};
      if (d.state && typeof d.state === 'object') {
        /* 服务端版本没变 = 没有别的设备改过，直接跳过：不合并、不写本地、不重绘 */
        if (initial || rev !== appliedRev) {
          var merged = mergeStates(S.get(), d.state);
          if (initial || !sameState(merged, S.get())) {
            apply(merged);
            softRefresh();
          }
          appliedRev = rev;
        }
      }
      if (dirty || initial) return push(false);
      setMode('ok', '已同步', '所有设备共用同一份进度');
      status.lastAt = U.now(); emit();
      return true;
    }).catch(function (e) {
      setMode('error', '同步失败', e.message, e.message);
      return false;
    });
  }

  function push(force) {
    var p = provider();
    if (busy) { pushQueued = true; return Promise.resolve(false); }
    busy = true;
    var body = function (rev) {
      return { state: outgoing(S.get()), baseRev: rev, deviceId: cfg.deviceId, deviceName: cfg.deviceName };
    };
    var done = function (ok) {
      busy = false;
      if (pushQueued) { pushQueued = false; return push(false); }
      return ok;
    };
    return p.push(body(baseRev)).then(function (r) {
      baseRev = Number(r.rev) || baseRev;
      appliedRev = baseRev;      // 刚上传的就是本机内容，下一轮不必再合并重绘
      status.rev = baseRev; status.lastAt = U.now(); dirty = false;
      setMode('ok', '已同步', '所有设备共用同一份进度');
      return done(true);
    }).catch(function (e) {
      if (e.status === 409 && e.data && e.data.state) {
        /* 版本冲突：合并服务端最新，再重试一次 */
        baseRev = Number(e.data.rev) || baseRev;
        apply(mergeStates(S.get(), e.data.state));
        softRefresh();
        return p.push(body(baseRev)).then(function (r) {
          baseRev = Number(r.rev) || baseRev;
          appliedRev = baseRev;
          status.lastAt = U.now(); dirty = false;
          setMode('ok', '已同步', '已合并其它设备的进度');
          return done(true);
        }).catch(function (e2) {
          setMode('error', '同步失败', e2.message, e2.message);
          return done(false);
        });
      }
      setMode('error', '同步失败', e.message, e.message);
      return done(false);
    });
  }

  function schedulePush() {
    clearTimeout(pushTimer);
    pushTimer = setTimeout(function () { if (available()) push(false); }, 1200);
  }
  function onLocalChange() {
    if (applying) return;
    dirty = true;
    if (available()) schedulePush();
  }

  /* ---------------- 默认 provider：同源 /api/* ---------------- */
  providers.http = {
    probe: function () { return request('/api/health', 'GET'); },
    pull: function () { return request('/api/state', 'GET'); },
    push: function (body) {
      return request('/api/state', 'PUT', body).then(function (r) { return { rev: r.rev }; });
    }
  };

  var Sync = (BB.sync = {
    register: function (name, impl) { providers[name] = impl; },
    use: function (name) { if (providers[name]) active = name; },
    status: statusObj,
    config: function () { return { enabled: cfg.enabled, serverUrl: cfg.serverUrl, pairCode: cfg.pairCode, deviceId: cfg.deviceId, deviceName: cfg.deviceName, auto: cfg.auto }; },
    /* 供 Azure 语音等其它同源接口复用，避免各模块重复算服务器地址 */
    apiUrl: function (path) { return apiBase() + path; },
    hasServer: function () { return available(); },
    onChange: function (fn) { listeners.push(fn); },
    configure: function (opts) {
      opts = opts || {};
      ['enabled', 'serverUrl', 'pairCode', 'deviceId', 'deviceName', 'auto'].forEach(function (k) {
        if (opts[k] !== undefined) cfg[k] = opts[k];
      });
      saveCfg();
      return Sync.start();
    },
    disconnect: function () { cfg.enabled = false; saveCfg(); Sync.stop(); setMode('off', '仅本机', '已关闭同步，数据只存在这台设备'); },
    start: function () {
      Sync.stop();
      if (!available()) {
        status.server = apiBase();
        setMode('off', cfg.enabled ? '仅本机' : '已关闭同步', cfg.enabled ? '未检测到同步服务，数据存在本机' : '');
        return Promise.resolve(false);
      }
      dirty = true;
      var p = probe();
      if (cfg.auto) {
        pollTimer = setInterval(function () {
          if (available() && !busy && status.mode !== 'need') pull(false);
        }, 20000);
      }
      return p;
    },
    stop: function () {
      clearTimeout(pushTimer); clearInterval(pollTimer);
      pushTimer = null; pollTimer = null;
    },
    pullNow: function () { return available() ? pull(false) : Promise.resolve(false); },
    pushNow: function () { return available() ? push(true) : Promise.resolve(false); },
    /* 测试与未来 provider 复用 */
    _merge: mergeStates,
    _outgoing: outgoing
  });

  active = 'http';
  S.subscribe(onLocalChange);
  try {
    window.addEventListener('online', function () { if (available()) Sync.start(); });
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && available() && status.mode !== 'need') pull(false);
    });
  } catch (e) {}
})();
