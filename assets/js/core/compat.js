/* 兼容层：老 WebView 特性检测 + APK 原生能力桥接。
   安卓 8.0 投影的系统 WebView 固定为 Chrome 62 且无法升级（见参考项目
   lu8010252/baby-study 的投影兼容记录）。这里只做「补缺」，不改主逻辑。
   本文件必须在其它 core 脚本之前加载。 */
(function () {
  var BB = (window.BB = window.BB || {});
  var root = document.documentElement;

  /* ---------- 1. 特性检测：只给缺能力的内核挂降级 class ---------- */
  function supports(prop, val) {
    try {
      if (!window.CSS || !CSS.supports) return false;
      return CSS.supports(prop, val);
    } catch (e) { return false; }
  }
  function add(c) { root.className = (root.className ? root.className + ' ' : '') + c; }

  var hasGap = supports('gap', '1px');
  var hasFocusVisible = (function () {
    try { return !!(window.CSS && CSS.supports && CSS.supports('selector(:focus-visible)')); }
    catch (e) { return false; }
  })();
  var hasInset = supports('inset', '0');
  var hasRatio = supports('aspect-ratio', '1');
  var hasBlur = supports('backdrop-filter', 'blur(1px)') ||
                supports('-webkit-backdrop-filter', 'blur(1px)');
  var hasEnv = supports('padding', 'env(safe-area-inset-bottom)');

  /* flex gap 直到 Chrome 84 才支持；grid gap 更早，但 CSS.supports('gap')
     在 Chrome 66+ 就返回 true。这里做一次真实测量，避免 66-83 漏判。 */
  var flexGapWorks = (function () {
    if (!hasGap) return false;
    try {
      var d = document.createElement('div');
      d.style.cssText = 'display:flex;gap:8px;position:absolute;left:-9999px;top:0;';
      var a = document.createElement('div'), b = document.createElement('div');
      a.style.cssText = 'width:4px;height:1px;';
      b.style.cssText = 'width:4px;height:1px;';
      d.appendChild(a); d.appendChild(b);
      /* compat.js 在 <head> 中执行，此时 document.body 可能尚不存在 */
      var host = document.body || document.documentElement;
      host.appendChild(d);
      var ok = Math.round(b.getBoundingClientRect().left - a.getBoundingClientRect().right) >= 8;
      host.removeChild(d);
      return ok;
    } catch (e) { return false; }
  })();

  if (!flexGapWorks) add('bb-no-gap');
  if (!hasFocusVisible) add('bb-no-focus-visible');
  if (!hasInset) add('bb-no-inset');
  if (!hasRatio) add('bb-no-ratio');
  if (!hasBlur) add('bb-no-blur');
  if (!hasEnv) add('bb-no-env');
  var legacy = !flexGapWorks || !hasFocusVisible || !hasInset || !hasRatio;
  if (legacy) add('bb-legacy');

  /* ---------- 2. APK 原生桥 ----------
     Java 通过 addJavascriptInterface 注入 window.BeibeiNative。
     网页版没有该对象，所有能力自动回退到浏览器实现，行为不变。 */
  var N = window.BeibeiNative || null;
  /* 输入法是否已接管键盘（由 Java 回注 __bbTyping 设置）：
     为 true 时遥控器方向键 / 确定键要留给输入法，页面导航不再抢。 */
  var inputMode = false;
  var native = (BB.native = {
    available: !!N,
    /* 是否运行在投影 APK 中 */
    isApk: !!N,
    /* 原生中文语音是否可用（投影 WebView 常缺中文 TTS 语音包） */
    ttsAvailable: function () {
      try { return !!(N && N.ttsAvailable && N.ttsAvailable()); }
      catch (e) { return false; }
    },
    speak: function (text, rate) {
      if (!N) return false;
      try { N.speak(String(text), Number(rate) || 0.85); return true; }
      catch (e) { return false; }
    },
    stop: function () { try { if (N && N.stopTts) N.stopTts(); } catch (e) {} },
    /* 通知原生层页面已就绪（用于关闭启动遮罩、记录白屏诊断） */
    ready: function () { try { if (N && N.onPageReady) N.onPageReady(); } catch (e) {} },
    /* 输出诊断日志到 logcat，便于投影白屏时排查 */
    log: function (msg) { try { if (N && N.log) N.log(String(msg)); } catch (e) {} },
    /* 打开原生服务器地址设置页（菜单键 / 长按返回触发） */
    openSettings: function () { try { if (N && N.openSettings) N.openSettings(); } catch (e) {} },
    /* 返回键交给网页路由处理；返回 false 表示网页已到顶，原生可退出 */
    back: function () {
      try {
        if (BB.ui && !document.getElementById('overlay').hidden) { BB.ui.closeModal(); return true; }
      } catch (e) {}
      var hash = location.hash || '';
      if (hash && hash !== '#' && hash !== '#/' && hash !== '#/home') {
        BB.router.back(); return true;
      }
      return false;
    },
    /* 供 Java dispatchKeyEvent 注入按键：直接调用 tv.handle，
       不依赖合成 KeyboardEvent（旧 WebView 对 createEvent 的 key/keyCode 支持不稳）。 */
    key: function (key) {
      if (!key) return false;
      try { return !!(BB.tv && BB.tv.handle && BB.tv.handle(key, null)); }
      catch (e) { return false; }
    },
    /* 菜单键 / 长按返回：打开原生地址设置页 */
    settings: function () { native.openSettings(); },
    /* 告诉原生层「当前有没有输入框聚焦」：电视接了遥控器会被系统当成
       物理键盘，WebView 聚焦输入框也不会自动弹软键盘，需要原生层主动呼出 */
    setTyping: function (on) {
      try { if (N && N.setTyping) N.setTyping(!!on); } catch (e) {}
    },
    /* 主动呼出 / 收起系统输入法（输入框上的「确定」键由 Java 层处理） */
    showKeyboard: function () { try { if (N && N.showKeyboard) N.showKeyboard(); } catch (e) {} },
    hideKeyboard: function () { try { if (N && N.hideKeyboard) N.hideKeyboard(); } catch (e) {} },
    /* 输入法是否正在接管键盘 */
    inputMode: function () { return inputMode; }
  });

  /* Java 层统一调用的稳定入口（页面未加载 BB.tv 时安全返回 false） */
  window.__bbKey = function (key) { return native.key(key); };
  window.__bbBack = function () { return native.back(); };
  window.__bbSettings = function () { native.settings(); };

  /* ---------- 4. 输入框焦点 → 原生输入法 ---------- */
  function isEditable(el) {
    if (!el || !el.tagName) return false;
    var t = el.tagName;
    if (t === 'TEXTAREA' || t === 'SELECT') return true;
    if (t === 'INPUT') {
      var ty = String(el.getAttribute('type') || 'text').toLowerCase();
      return ty !== 'file' && ty !== 'checkbox' && ty !== 'radio'
        && ty !== 'button' && ty !== 'submit' && ty !== 'reset' && ty !== 'range' && ty !== 'color';
    }
    return !!el.isContentEditable;
  }
  if (N) {
    document.addEventListener('focusin', function (e) {
      try { native.setTyping(isEditable(e.target)); } catch (err) {}
    }, true);
    document.addEventListener('focusout', function () {
      /* 焦点在同一个输入框内移动时也会先 focusout 再 focusin，延后一拍再报 */
      setTimeout(function () {
        try { native.setTyping(isEditable(document.activeElement)); } catch (err) {}
      }, 0);
    }, true);
  }
  /* Java 在呼出 / 收起键盘时回注；输入法接管期间按键交给输入法 */
  window.__bbTyping = function (on) { inputMode = !!on; };
  /* Java 在返回键时调用：输入框失焦，遥控器方向键恢复页面导航 */
  window.__bbBlurInput = function () {
    try { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); } catch (e) {}
    inputMode = false;
    try { native.setTyping(false); } catch (e) {}
    return true;
  };

  /* ---------- 键盘收起自愈（双保险） ----------
     电视端输入法弹出时按返回，BACK 键常被输入法窗口优先消费，
     原生层收不到该按键，__bbTyping(false)/__bbBlurInput 未执行，
     导致 inputMode 残留为真、遥控器方向键永久失效（焦点卡死、选不了按钮）。
     这里通过视口高度变化检测键盘收起：innerHeight 明显变大且 inputMode 为真时，
     主动重置状态、让输入框失焦，导航即可恢复。与 MainActivity 的键盘检测互为冗余，
     即使 APK 未更新也能自愈。 */
  var lastVH = window.innerHeight;
  window.addEventListener('resize', function () {
    var vh = window.innerHeight;
    if (inputMode && vh - lastVH > 80) {
      inputMode = false;
      try { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); } catch (e) {}
      try { native.setTyping(false); } catch (e) {}
    }
    lastVH = vh;
  });

  BB.compat = {
    legacy: legacy, flexGapWorks: flexGapWorks, hasFocusVisible: hasFocusVisible,
    hasInset: hasInset, hasRatio: hasRatio, hasBlur: hasBlur, hasEnv: hasEnv,
    ua: navigator.userAgent
  };

  /* ---------- 3. 白屏诊断：把早期错误上报给原生层 ---------- */
  window.addEventListener('error', function (e) {
    native.log('JS ERROR: ' + (e.message || 'unknown') + ' @ ' + (e.filename || '') + ':' + (e.lineno || 0));
  });
  window.addEventListener('DOMContentLoaded', function () {
    setTimeout(function () { native.ready(); }, 60);
  });
})();
