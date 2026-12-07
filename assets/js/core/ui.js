/* 通用 UI：提示、模态框、确认框 */
(function () {
  var BB = (window.BB = window.BB || {});
  var U = BB.utils;
  var toastTimer = null;
  var activeModal = null;

  var UI = (BB.ui = {
    toast: function (msg, ms) {
      var t = U.$('#toast');
      if (!t) return;
      t.textContent = msg;
      t.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { t.classList.remove('show'); }, ms || 2200);
    },

    /* opts: { title, body(HTML), foot(HTML), wide, onClose, onMount(root) } */
    modal: function (opts) {
      opts = opts || {};
      UI.closeModal();
      var ov = U.$('#overlay');
      ov.hidden = false;
      ov.innerHTML =
        '<div class="modal' + (opts.wide ? ' wide' : '') + '" role="dialog" aria-modal="true" aria-label="' + U.esc(opts.title || '对话框') + '">' +
          '<div class="modal-head"><h3>' + U.esc(opts.title || '') + '</h3>' +
            '<button class="btn btn-icon btn-ghost" data-modal-close aria-label="关闭">' + BB.sprites.icon('close', 20) + '</button></div>' +
          '<div class="modal-body">' + (opts.body || '') + '</div>' +
          (opts.foot ? '<div class="modal-foot">' + opts.foot + '</div>' : '') +
        '</div>';
      var root = ov.querySelector('.modal');
      ov.onclick = function (e) { if (e.target === ov) UI.closeModal(); };
      U.$$('[data-modal-close]', ov).forEach(function (b) { b.onclick = function () { UI.closeModal(); }; });
      var ctrl = {
        root: root,
        close: UI.closeModal,
        setBody: function (h) { root.querySelector('.modal-body').innerHTML = h; },
        setFoot: function (h) { root.querySelector('.modal-foot').innerHTML = h; }
      };
      activeModal = { ctrl: ctrl, onClose: opts.onClose };
      if (opts.onMount) opts.onMount(root, ctrl);
      var first = root.querySelector('[data-autofocus]') || root.querySelector('input,textarea,select') || root.querySelector('.modal-foot .btn-primary') || root.querySelector('button');
      if (first) setTimeout(function () { try { first.focus(); } catch (e) {} }, 30);
      return ctrl;
    },

    closeModal: function () {
      var ov = U.$('#overlay');
      if (!ov) return;
      if (!ov.hidden && activeModal && activeModal.onClose) { try { activeModal.onClose(); } catch (e) {} }
      ov.hidden = true; ov.innerHTML = ''; ov.onclick = null;
      activeModal = null;
    },

    /* Promise<boolean> */
    confirm: function (opts) {
      opts = opts || {};
      return new Promise(function (resolve) {
        var done = false;
        var m = UI.modal({
          title: opts.title || '请确认',
          body: '<div class="notice ' + (opts.danger ? 'danger' : 'info') + '">' + (opts.message || '') + '</div>' +
                (opts.extra || ''),
          foot: '<button class="btn btn-soft" data-no>' + U.esc(opts.cancelText || '取消') + '</button>' +
                '<button class="btn ' + (opts.danger ? 'btn-danger' : 'btn-primary') + '" data-yes data-autofocus>' + U.esc(opts.okText || '确定') + '</button>',
          onMount: function (root) {
            root.querySelector('[data-no]').onclick = function () { done = true; UI.closeModal(); resolve(false); };
            root.querySelector('[data-yes]').onclick = function () { done = true; UI.closeModal(); resolve(true); };
          },
          onClose: function () { if (!done) resolve(false); }
        });
      });
    },

    /* 大号结果弹窗 */
    celebrate: function (opts) {
      opts = opts || {};
      UI.modal({
        title: opts.title || '完成啦',
        body: '<div class="center">' +
          '<div style="width:120px;height:120px;margin:0 auto 8px">' + BB.sprites.svg(opts.sprite || 'beibei') + '</div>' +
          '<h2 style="margin:6px 0">' + U.esc(opts.heading || '做得好！') + '</h2>' +
          '<p class="muted" style="margin:0 0 12px">' + (opts.text || '') + '</p>' +
          (opts.badge || '') + '</div>',
        foot: '<button class="btn btn-primary" data-go data-autofocus>' + U.esc(opts.okText || '继续') + '</button>',
        onMount: function (root) {
          root.querySelector('[data-go]').onclick = function () { UI.closeModal(); if (opts.onOk) opts.onOk(); };
        }
      });
    },

    /* 绑定事件：root 内所有匹配 selector 的元素 */
    on: function (root, evt, selector, fn) {
      root.addEventListener(evt, function (e) {
        var t = e.target.closest ? e.target.closest(selector) : null;
        if (t && root.contains(t)) fn(e, t);
      });
    },

    icon: function (name, size) { return BB.sprites.icon(name, size); },
    esc: U.esc
  });
})();
