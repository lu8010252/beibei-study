/* 普通话朗读。
   优先顺序：服务器代理的微软 Azure 神经语音（音色自然、全设备共用、不依赖系统语音包）
            → APK 原生中文 TTS（投影 WebView 常缺中文语音包）
            → 浏览器 Web Speech API（网页 / 手机 / 电脑）。
   Azure 未配置、请求失败或旧 WebView 播不出声音时自动逐级回退，不影响学习流程。
   参考 lu8010252/baby-study 的 Azure REST + SSML + WAV 兜底思路；
   差异：其 Key 存在每台设备，本项目由服务器保管，家长中心配置一次即可。 */
(function () {
  var BB = (window.BB = window.BB || {});
  var synth = window.speechSynthesis || null;
  var voices = [];
  var current = null;
  var nativePending = null;   // 原生 TTS 的 onend 回调
  var nativeTimer = null;     // 兜底定时器：原生端未回调时不让流程卡死

  function refreshVoices() {
    if (!synth) return;
    try { voices = synth.getVoices() || []; } catch (e) { voices = []; }
  }
  if (synth) {
    refreshVoices();
    if (typeof synth.addEventListener === 'function') synth.addEventListener('voiceschanged', refreshVoices);
  }

  function pickVoice() {
    var s = BB.store.get();
    var wanted = s.settings.voiceURI;
    if (wanted) {
      var hit = voices.find(function (v) { return v.voiceURI === wanted; });
      if (hit) return hit;
    }
    var zh = voices.filter(function (v) { return /^(zh|cmn)/i.test(v.lang || '') || /中文|普通话|Chinese/i.test(v.name || ''); });
    if (!zh.length) return null;
    var cn = zh.find(function (v) { return /zh[-_]?(CN|Hans)/i.test(v.lang || ''); });
    return cn || zh[0];
  }

  function nativeAvailable() {
    return !!(BB.native && BB.native.ttsAvailable());
  }

  function finishNative() {
    if (nativeTimer) { clearTimeout(nativeTimer); nativeTimer = null; }
    var cb = nativePending;
    nativePending = null;
    if (cb) { try { cb(); } catch (e) {} }
  }

  /* 本地引擎：原生中文 TTS → 浏览器 Web Speech。Azure 不可用 / 失败时兜底。 */
  function speakLocal(text, rate, opts) {
    opts = opts || {};
    if (!text) { if (opts.onend) opts.onend(); return; }

    if (nativeAvailable()) {
      try { synth && synth.cancel(); } catch (e) {}
      if (nativeTimer) clearTimeout(nativeTimer);
      nativePending = opts.onend || null;
      var ok = BB.native.speak(String(text), rate);
      if (!ok) { finishNative(); return; }
      /* 兜底：原生端若未回调（语音包缺失 / 被系统打断），按字数估算后继续 */
      var ms = Math.max(700, String(text).length * 260 + 350);
      nativeTimer = setTimeout(finishNative, ms);
      return;
    }

    if (!synth || typeof SpeechSynthesisUtterance === 'undefined') {
      if (opts.onend) opts.onend(); return;
    }
    try { synth.cancel(); } catch (e) {}
    var u = new SpeechSynthesisUtterance(String(text));
    var v = pickVoice();
    if (v) u.voice = v;
    u.lang = (v && v.lang) || 'zh-CN';
    u.rate = rate;
    u.pitch = opts.pitch != null ? opts.pitch : 1.02;
    u.volume = 1;
    if (opts.onend) u.onend = opts.onend;
    if (opts.onerror) u.onerror = opts.onerror;
    current = u;
    try { synth.speak(u); } catch (e) { if (opts.onend) opts.onend(); }
  }

  var S = (BB.speech = {
    /* 当前朗读引擎（家长中心显示用） */
    engine: function () {
      if (BB.azure && BB.azure.status().enabled) return '微软 Azure 语音';
      return nativeAvailable() ? '原生中文语音' : (synth ? '浏览器语音' : '不可用');
    },
    voices: function () { refreshVoices(); return voices; },
    azureInfo: function () { return BB.azure ? BB.azure.status() : null; },

    /* 由 APK 的 UtteranceProgressListener 调用 */
    ttsDone: function () { if (nativePending) finishNative(); },

    /* 朗读文本。优先服务器代理的 Azure 神经语音，失败自动回退本地引擎。
       sayAs 可用于多音字词语级校正（家长可指定替代朗读文本）。 */
    speak: function (text, opts) {
      opts = opts || {};
      if (!text) { if (opts.onend) opts.onend(); return; }
      var rate = Number(opts.rate != null ? opts.rate : BB.store.get().settings.speechRate) || 0.85;
      if (BB.azure && BB.azure.play(String(text), { rate: rate, onend: opts.onend }, function () {
        speakLocal(String(text), rate, opts);
      })) return;
      speakLocal(String(text), rate, opts);
    },

    /* 逐句朗读，句子间短暂停顿；返回取消函数 */
    speakSequence: function (list, opts) {
      opts = opts || {};
      var i = 0, stopped = false;
      function next() {
        if (stopped || i >= list.length) { if (opts.ondone) opts.ondone(); return; }
        var t = list[i++];
        if (!t) { next(); return; }
        BB.speech.speak(t, { rate: opts.rate, onend: function () { setTimeout(next, opts.gap || 180); } });
      }
      next();
      return function () { stopped = true; BB.speech.stop(); };
    },

    stop: function () {
      try { synth && synth.cancel(); } catch (e) {}
      if (BB.native) BB.native.stop();
      if (BB.azure) BB.azure.stop();
      if (nativeTimer) { clearTimeout(nativeTimer); nativeTimer = null; }
      nativePending = null;
      current = null;
    },

    /* 朗读一个字卡/词语：优先使用词语级 sayAs 校正，否则朗读词语本身 */
    speakWord: function (item) {
      if (!item) return;
      var t = item.sayAs || item.text || item.char || '';
      BB.speech.speak(t);
    }
  });

  /* 兼容旧代码读取 BB.speech.supported：Azure 配好也算「可朗读」 */
  Object.defineProperty(S, 'supported', {
    get: function () {
      return !!synth || nativeAvailable() || !!(BB.azure && BB.azure.status().configured);
    }
  });
})();
