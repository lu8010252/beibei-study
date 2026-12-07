/* 微软 Azure 神经语音客户端（服务器代理版）。
   参考 lu8010252/baby-study 的 Azure REST + SSML 思路，但把密钥留在服务器：
   网页 / 投影 APK 只请求同源 /api/tts 拿音频，不接触 Key、不用每台设备各填一次。
   播放用 <audio>（Chrome 62 / 安卓 8.0 WebView 也支持）；mp3 播不了时自动换
   raw PCM + WAV 头，并记住这台设备的偏好；彻底失败才退回原生 / 浏览器语音。 */
(function () {
  var BB = (window.BB = window.BB || {});
  var WAV_KEY = 'beibei_tts_wav_v1';
  var info = null;            // /api/tts/status 返回，绝不含密钥
  var probing = null;
  var audio = null;
  var playTimer = null;
  var disabledUntil = 0;      // 连续失败时短暂改用本地语音，避免每句都等超时
  var lastError = '';
  var seq = 0;                // 令牌：stop() 后让在途回调失效
  var nonce = 0;              // 仅用于给音频 URL 去缓存

  function api(path) {
    if (!BB.sync || !BB.sync.apiUrl || !BB.sync.hasServer || !BB.sync.hasServer()) return '';
    return BB.sync.apiUrl(path);
  }
  function pairCode() {
    try { return String(BB.sync.config().pairCode || '').trim(); } catch (e) { return ''; }
  }
  function preferWav() {
    try { return localStorage.getItem(WAV_KEY) === '1'; } catch (e) { return false; }
  }
  function setPreferWav(on) {
    try { localStorage.setItem(WAV_KEY, on ? '1' : '0'); } catch (e) {}
  }
  function ready() {
    return !!(info && info.enabled && Date.now() >= disabledUntil);
  }
  function pause(seconds) { disabledUntil = Date.now() + (seconds || 60) * 1000; }

  function status() {
    return {
      available: !!(info && info.configured),
      enabled: ready(),
      configured: !!(info && info.configured),
      serverEnabled: !!(info && info.enabled),
      source: info ? info.source : 'unknown',
      region: info ? info.region : '',
      voice: info ? info.voice : '',
      voices: info ? (info.voices || []) : [],
      readOnly: !!(info && info.readOnly),
      lastError: lastError || (info && info.lastError) || '',
      cacheSize: info ? info.cacheSize : 0,
      paused: Date.now() < disabledUntil,
      preferWav: preferWav(),
      dataWritable: info ? info.dataWritable !== false : true,
      dataHint: (info && info.dataHint) || '',
      dataDir: (info && info.dataDir) || '',
      pairRequired: !!(info && info.pairRequired)
    };
  }

  /* 探测服务端是否已配置 Azure。静态托管 / 没开同步时静默返回未配置。 */
  function probe(force) {
    var url = api('/api/tts/status');
    if (!url || typeof window.fetch !== 'function') { info = null; return Promise.resolve(status()); }
    if (probing && !force) return probing;
    probing = window.fetch(url, { cache: 'no-store', credentials: 'omit' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        info = (j && typeof j === 'object') ? j : null;
        if (info && info.enabled) lastError = '';
        return status();
      })
      .catch(function () { info = null; return status(); })
      .then(function (s) { probing = null; return s; });
    return probing;
  }

  /* 家长中心保存 / 清除配置（Key 只在这一次请求里出现在请求体，随后只存服务器卷）。 */
  function save(cfg) {
    var url = api('/api/tts/config');
    if (!url || typeof window.fetch !== 'function') {
      return Promise.reject(new Error('没有连接到同步服务器，无法保存 Azure 配置'));
    }
    var headers = { 'Content-Type': 'application/json' };
    if (pairCode()) headers['X-BB-Code'] = pairCode();
    return window.fetch(url, {
      method: 'POST', headers: headers, body: JSON.stringify(cfg || {}),
      cache: 'no-store', credentials: 'omit'
    }).then(function (r) {
      return r.text().then(function (t) {
        var j;
        try { j = JSON.parse(t); } catch (e) { throw new Error('服务器返回异常'); }
        if (!r.ok) throw new Error(j.message || ('HTTP ' + r.status));
        return j;
      });
    }).then(function (j) {
      info = j; disabledUntil = 0; lastError = ''; setPreferWav(false);
      return status();
    }).catch(function (e) {
      lastError = (e && e.message) ? e.message : String(e);
      throw e;
    });
  }

  function ttsUrl(text, rate, fmt, voice) {
    var q = ['text=' + encodeURIComponent(String(text)),
             'rate=' + encodeURIComponent(String(rate)),
             'format=' + fmt, 'n=' + (++nonce)];
    if (voice) q.push('voice=' + encodeURIComponent(voice));
    if (pairCode()) q.push('code=' + encodeURIComponent(pairCode()));
    return api('/api/tts') + '?' + q.join('&');
  }

  function stopAudio() {
    seq++;
    if (playTimer) { clearTimeout(playTimer); playTimer = null; }
    if (audio) {
      try { audio.pause(); } catch (e) {}
      try { audio.removeAttribute('src'); audio.load(); } catch (e) {}
      audio = null;
    }
  }

  /* 播放一句。接管成功返回 true；不可用返回 false（由 speech.js 走本地引擎）。
     fallback 在音频彻底失败时调用；onend 只在 Azure 正常播完后触发。 */
  function play(text, opts, fallback) {
    opts = opts || {};
    if (!ready()) return false;
    var base = api('/api/tts');
    if (!base) return false;
    var s = BB.store.get();
    var rate = Number(opts.rate != null ? opts.rate : s.settings.speechRate) || 0.85;
    var voice = String(s.settings.azureVoice || (info && info.voice) || '').trim();
    stopAudio();
    var token = seq;
    var settled = false;
    var failed = false;
    var detachCurrent = null;
    var firstFmt = preferWav() ? 'wav' : 'mp3';
    var fmtNow = firstFmt;
    var timeoutMs = Math.max(15000, Math.min(60000, String(text).length * 500 + 5000));

    function clearTimer() {
      if (playTimer) { clearTimeout(playTimer); playTimer = null; }
    }
    function cancelled() { return settled || token !== seq; }
    function finish(ok) {
      if (cancelled()) return;
      settled = true;
      clearTimer();
      stopAudio();
      if (ok) { if (opts.onend) opts.onend(); }
      else if (fallback) fallback();
    }
    function fail(why) {
      if (cancelled() || failed) return;
      failed = true;
      clearTimer();
      lastError = why;
      /* 异步拉一次服务端诊断，家长中心能看到 401 / 超时 / 429 的具体原因 */
      if (typeof window.fetch === 'function') {
        window.setTimeout(function () { probe(true); }, 0);
      }
      if (fmtNow === 'mp3') {
        /* 老投影 WebView 常播不了 mp3，换 raw PCM + WAV 再试一次 */
        if (detachCurrent) { detachCurrent(); detachCurrent = null; }
        setPreferWav(true);
        attempt('wav');
      } else {
        pause(60);
        finish(false);
      }
    }
    function attempt(fmt) {
      if (cancelled()) return;
      fmtNow = fmt;
      failed = false;
      var a = new Audio();
      var live = true;
      detachCurrent = function () { live = false; };
      audio = a;
      playTimer = setTimeout(function () {
        fail('播放超时或设备不支持该音频格式');
      }, timeoutMs);
      a.addEventListener('ended', function () {
        if (!live || cancelled() || failed) return;
        failed = true;
        clearTimer();
        finish(true);
      }, false);
      a.addEventListener('error', function () {
        if (!live) return;
        fail('音频加载失败（服务器未配置 / 网络不通 / Azure 报错）');
      }, false);
      try {
        a.src = ttsUrl(text, rate, fmt, voice);
        a.preload = 'auto';
        a.load();
        a.play();
      } catch (e) {
        fail('无法开始播放：' + (e && e.message ? e.message : '未知错误'));
      }
    }
    attempt(firstFmt);
    return true;
  }

  BB.azure = {
    probe: probe,
    status: status,
    save: save,
    play: play,
    stop: function () { stopAudio(); },
    /* 家长中心「重试」：清掉暂停并重新探测服务器状态 */
    retry: function () {
      disabledUntil = 0; lastError = '';
      return probe(true);
    },
    clearWavPreference: function () { setPreferWav(false); }
  };
})();
