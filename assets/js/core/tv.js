/* 电视遥控 / 键盘方向键导航。
   投影 APK 与浏览器中的遥控器按键都会归一到这里。
   参考 lu8010252/baby-study：旧 WebView 的确认键不触发 click，
   必须主动调用 document.activeElement.click()，不能依赖浏览器默认行为。 */
(function () {
  var BB = (window.BB = window.BB || {});
  var U = BB.utils;

  /* 模态打开时只在模态内导航（焦点陷阱）：避免背景元素抢焦点、
     输入法收起 blur 后焦点跳到弹窗背后导致「选不了按钮」。 */
  function navScope() {
    var ov = document.getElementById('overlay');
    if (ov && !ov.hidden) {
      var modal = ov.querySelector('.modal');
      if (modal) return modal;
    }
    return document;
  }
  function focusables() {
    var sel = 'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [role="button"], [tabindex]:not([tabindex="-1"])';
    return Array.prototype.slice.call(navScope().querySelectorAll(sel)).filter(function (e) {
      if (e.closest && e.closest('[hidden]')) return false;
      var r = e.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return false;
      var st = getComputedStyle(e);
      return st.visibility !== 'hidden' && st.display !== 'none' && r.bottom > -10 && r.top < window.innerHeight + 10;
    });
  }

  function center(e) {
    var r = e.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r };
  }

  function move(dir) {
    var list = focusables();
    var cur = document.activeElement;
    var from = (cur && list.indexOf(cur) >= 0) ? center(cur) : null;
    if (!from) {
      /* 焦点不在可导航元素上（如 blur 后落到 body）：优先回到模态内的
         data-autofocus，保证方向键能在弹窗内继续工作，而不是跳到背景。 */
      var af = navScope().querySelector('[data-autofocus]');
      if (af && af !== cur) { try { af.focus(); } catch (e) {} return true; }
      if (list.length) { try { list[0].focus(); } catch (e) {} return true; }
      return false;
    }
    var best = null, bestScore = Infinity;
    list.forEach(function (e) {
      if (e === cur) return;
      var c = center(e), dx = c.x - from.x, dy = c.y - from.y;
      var along, cross;
      if (dir === 'left') { along = -dx; cross = Math.abs(dy); }
      else if (dir === 'right') { along = dx; cross = Math.abs(dy); }
      else if (dir === 'up') { along = -dy; cross = Math.abs(dx); }
      else { along = dy; cross = Math.abs(dx); }
      if (along <= 6) return;
      var score = along + cross * 1.8;
      if (score < bestScore) { bestScore = score; best = e; }
    });
    if (best) { best.focus(); return true; }
    return false;
  }

  var OK_KEYS = { Enter: 1, Select: 1, Accept: 1, ' ': 1, Spacebar: 1, DPadCenter: 1, NumpadEnter: 1 };
  var BACK_KEYS = { Escape: 1, Backspace: 1, BrowserBack: 1, GoBack: 1, MediaStop: 1, AndroidBack: 1 };
  var DIRS = {
    ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
    DPadLeft: 'left', DPadRight: 'right', DPadUp: 'up', DPadDown: 'down',
    Left: 'left', Right: 'right', Up: 'up', Down: 'down'
  };
  /* 安卓 8.0 投影 / 电视盒常只给 keyCode（DPAD 19-23、BACK 4），
     e.key 为 'Unidentified'；这里统一归一成标准键名。 */
  var KC = {
    19: 'ArrowUp', 20: 'ArrowDown', 21: 'ArrowLeft', 22: 'ArrowRight',
    23: 'Enter', 66: 'Enter', 13: 'Enter', 4: 'Escape', 111: 'Escape',
    37: 'ArrowLeft', 38: 'ArrowUp', 39: 'ArrowRight', 40: 'ArrowDown',
    8: 'Backspace', 27: 'Escape', 32: ' '
  };
  function keyOf(e) {
    if (e.key && e.key !== 'Unidentified' && e.key !== 'Unknown') return e.key;
    return KC[e.keyCode || e.which] || '';
  }

  /* 统一按键入口：DOM 键盘事件与 APK 原生转发都走这里。
     返回 true 表示已处理（Java 层据此决定是否消费）。 */
  function handle(k, e) {
    /* 系统输入法已接管键盘：方向键归输入法选候选字、确定键归输入法上屏，
       页面导航一律让路，否则会在输入法背后偷偷挪焦点。 */
    if (BB.native && BB.native.inputMode && BB.native.inputMode()) return false;

    var tag = (e && e.target && e.target.tagName || '').toLowerCase();
    var typing = tag === 'input' || tag === 'textarea' || tag === 'select' ||
                 (e && e.target && e.target.isContentEditable);
    /* 输入框内若没有焦点元素，按 activeElement 判断一次，防止原生转发时 target 为 document */
    var ae = document.activeElement;
    if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT')) typing = true;

    if (BACK_KEYS[k]) {
      if (typing && k === 'Backspace') return false;   // 输入框内退格正常删除
      var ov = document.getElementById('overlay');
      if (BB.ui && ov && !ov.hidden) {
        if (e && e.preventDefault) e.preventDefault();
        BB.ui.closeModal(); return true;
      }
      if (e && e.preventDefault) e.preventDefault();
      BB.router.back(); return true;
    }
    if (DIRS[k]) {
      if (typing && (k === 'ArrowLeft' || k === 'ArrowRight')) return false;
      var moved = move(DIRS[k]);
      if (moved && e && e.preventDefault) e.preventDefault();
      return moved;
    }
    if (OK_KEYS[k]) {
      if (typing) return false;  // 输入框交给系统 / 输入法
      if (e && e.repeat) return true;  // 长按连发不重复提交
      var a = document.activeElement;
      if (!a || a === document.body) return false;
      /* 旧 WebView 里 BUTTON / role=button 按确定键不会自动 click，
         这里主动触发并阻止默认，避免「没反应」或「触发两次」。 */
      if (a.tagName === 'BUTTON' || a.getAttribute('role') === 'button' ||
          (a.hasAttribute && a.hasAttribute('tabindex'))) {
        if (e && e.preventDefault) e.preventDefault();
        a.click();
        return true;
      }
      /* a[href] 保留浏览器原生的 Enter 激活（含 hash 路由跳转） */
    }
    return false;
  }

  /* APK 的 dispatchKeyEvent 消费原生按键后调用 BB.native.key()，
     compat.js 派发的事件同样到达这里，因此只有一条处理路径。 */
  document.addEventListener('keydown', function (e) {
    handle(keyOf(e), e);
  }, true);

  BB.tv = {
    _keyOf: keyOf,
    handle: handle,
    move: move,
    autoFocus: function () {
      if (!BB.store.get().settings.tvMode && !(BB.native && BB.native.isApk)) return;
      var root = U.$('#app');
      var el = root && (root.querySelector('[data-autofocus]') || root.querySelector('.btn-primary') || root.querySelector('.dock-item.active'));
      if (el) setTimeout(function () { try { el.focus(); } catch (e) {} }, 60);
    },
    refreshHint: function () {
      var h = U.$('#tv-hint');
      if (h) h.hidden = !(BB.store.get().settings.tvMode || (BB.native && BB.native.isApk));
    }
  };
})();
