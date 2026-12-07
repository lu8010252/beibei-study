/* 电视遥控 / 键盘方向键导航。
   遥控器的方向键、确定键、返回键在浏览器中通常表现为键盘事件。 */
(function () {
  var BB = (window.BB = window.BB || {});
  var U = BB.utils;

  function focusables() {
    var sel = 'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [role="button"], [tabindex]:not([tabindex="-1"])';
    return U.$$(sel).filter(function (e) {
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
      // 没有焦点时，取第一个可聚焦元素
      if (list.length) { list[0].focus(); return true; }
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
      // 主方向距离 + 偏离惩罚，避免跳到斜对角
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

  document.addEventListener('keydown', function (e) {
    var k = keyOf(e);
    var tag = (e.target && e.target.tagName || '').toLowerCase();
    var typing = tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable);

    if (BACK_KEYS[k]) {
      if (typing && k === 'Backspace') return; // 输入框内退格正常删除
      if (BB.ui && !U.$('#overlay').hidden) { BB.ui.closeModal(); e.preventDefault(); return; }
      e.preventDefault(); BB.router.back(); return;
    }
    if (DIRS[k]) {
      if (typing && (k === 'ArrowLeft' || k === 'ArrowRight')) return;
      if (move(DIRS[k])) e.preventDefault();
      return;
    }
    if (OK_KEYS[k]) {
      if (typing && (k === 'Enter' || k === ' ' || k === 'Spacebar')) return;
      var a = document.activeElement;
      if (a && a.getAttribute('role') === 'button') { e.preventDefault(); a.click(); return; }
      if (a && a.tagName === 'BUTTON') return; // 浏览器原生处理
    }
  }, true);

  /* 每次渲染后，在 TV 模式下自动给首个主要按钮焦点 */
  BB.tv = {
    _keyOf: keyOf,
    autoFocus: function () {
      if (!BB.store.get().settings.tvMode) return;
      var root = U.$('#app');
      var el = root && (root.querySelector('[data-autofocus]') || root.querySelector('.btn-primary') || root.querySelector('.dock-item.active'));
      if (el) setTimeout(function () { try { el.focus(); } catch (e) {} }, 60);
    },
    refreshHint: function () {
      var h = U.$('#tv-hint');
      if (h) h.hidden = !BB.store.get().settings.tvMode;
    }
  };
})();
