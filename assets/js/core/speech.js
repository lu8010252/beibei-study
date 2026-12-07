/* 普通话朗读。
   优先顺序：APK 原生中文 TTS（投影 WebView 常缺中文语音包）
            → 浏览器 Web Speech API（网页 / 手机 / 电脑）。
   参考 lu8010252/baby-study：Android/电视优先用原生系统语音，Web 用浏览器语音兜底。 */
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

  var S = (BB.speech = {
    supported: !!synth || nativeAvailable(),
    /* 原生 TTS 是否正在使用（家长中心显示用） */
    engine: function () { return nativeAvailable() ? '原生中文语音' : (synth ? '浏览器语音' : '不可用'); },
    voices: function () { refreshVoices(); return voices; },

    /* 由 APK 的 UtteranceProgressListener 调用 */
    ttsDone: function () { if (nativePending) finishNative(); },

    /* 朗读文本。sayAs 可用于多音字词语级校正（家长可指定替代朗读文本） */
    speak: function (text, opts) {
      opts = opts || {};
      if (!text) { if (opts.onend) opts.onend(); return; }
      var rate = Number(opts.rate != null ? opts.rate : BB.store.get().settings.speechRate) || 0.85;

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
})();
