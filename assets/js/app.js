/* 应用外壳：顶栏、同步状态、导入提示、底部导航、路由注册、PWA */
(function () {
  var BB = (window.BB = window.BB || {});
  var U = BB.utils;
  var S = BB.store;
  var O = BB.ops;
  var I = BB.sprites.icon;

  var NAV = [
    { key: 'home',    path: '/home',    icon: 'home',    label: '探险地图' },
    { key: 'daily',   path: '/daily',   icon: 'learn',   label: '今日学习' },
    { key: 'review',  path: '/review',  icon: 'review',  label: '周末复习' },
    { key: 'reading', path: '/reading', icon: 'book',    label: '故事岛' },
    { key: 'unknown', path: '/unknown', icon: 'list',    label: '生字表' },
    { key: 'parent',  path: '/parent',  icon: 'parent',  label: '家长中心' }
  ];

  function syncPill(st) {
    var cls = { ok: 'ok', busy: 'busy', need: 'need', error: 'error', off: 'off' }[st.mode] || 'off';
    return '<button class="pill sync ' + cls + '" id="sync-pill" title="' + U.esc(st.detail || st.label) + '">' +
      '<span class="dot"></span><span class="sync-label">' + U.esc(st.label) + '</span></button>';
  }

  function topbar(st) {
    var lv = st.level;
    var syn = BB.sync ? BB.sync.status() : { mode: 'off', label: '仅本机', detail: '' };
    return '<header class="topbar"><div class="topbar-in">' +
      '<a class="brand" href="#/home" aria-label="贝贝学习中心 首页">' +
        '<span class="brand-mark">' + BB.sprites.svg('beibei') + '</span>' +
        '<span class="brand-txt"><strong>贝贝学习中心</strong><small>方块识字 · 伙伴收集</small></span>' +
      '</a>' +
      '<div class="topbar-spacer"></div>' +
      '<div class="top-stats">' +
        '<span class="pill level">' + I('sparkle', 16) + ' Lv.' + lv + '</span>' +
        '<span class="pill star">' + I('star', 16) + ' ' + st.stars + '</span>' +
        '<span class="pill hide-sm">' + I('chart', 16) + ' 已认识 ' + st.cumulative + ' 字</span>' +
        syncPill(syn) +
        '<button class="pill tv ' + (BB.store.get().settings.tvMode ? 'on' : '') + '" id="tv-toggle" title="电视遥控模式：放大界面并开启方向键导航">' + I('tv', 16) + ' TV</button>' +
      '</div>' +
    '</div></header>';
  }

  function banner() {
    var s = S.get();
    if (s.bank.source === 'demo') {
      return '<div class="notice warn" style="margin-bottom:18px;display:flex;align-items:center;gap:12px;flex-wrap:wrap">' +
        '<span style="flex:1"><strong>演示数据 · 非正式题库</strong>　当前显示的是自带的小样本字库与故事，仅用于体验功能，不代表你已导入任何内容。</span>' +
        '<a class="btn btn-sm btn-soft" href="#/parent/import">去导入我的内容</a></div>';
    }
    if (s.bank.source === 'starter') {
      return '<div class="notice info" style="margin-bottom:18px;display:flex;align-items:center;gap:12px;flex-wrap:wrap">' +
        '<span style="flex:1"><strong>内置起步字库 · 原创整理</strong>　面向零基础孩子的 ' + BB.data.bankCharCount() +
        ' 个基础字与 ' + s.stories.length + ' 篇完整故事，可正式使用；<strong>不是</strong> dhjz/hanzi-study 的数据，也不代表你导入了自己的题库。</span>' +
        '<a class="btn btn-sm btn-soft" href="#/parent/import">导入我的题库与故事</a></div>';
    }
    if (s.bank.source === 'none' || !s.bank.volumes.length) {
      return '<div class="notice info" style="margin-bottom:18px;display:flex;align-items:center;gap:10px;flex-wrap:wrap">' +
        '<span style="flex:1;min-width:220px"><strong>还没有导入题库</strong>　本站不会虚构或声称已导入内容。零基础可直接用内置起步字库，或导入你自己的题库与故事。</span>' +
        '<button class="btn btn-sm btn-primary" id="banner-starter">用起步字库开始</button>' +
        '<button class="btn btn-sm btn-soft" id="banner-demo">体验演示数据</button>' +
        '<a class="btn btn-sm btn-soft" href="#/parent/import">打开导入入口</a></div>';
    }
    return '';
  }

  function dock(active, st) {
    return '<nav class="dock" aria-label="主导航"><div class="dock-in">' +
      NAV.map(function (n) {
        var badge = (n.key === 'unknown' && st.unknown > 0) ? '<span class="badge">' + st.unknown + '</span>' : '';
        return '<a class="dock-item ' + (active === n.key ? 'active' : '') + '" href="#' + n.path + '">' + badge + I(n.icon, 24) + '<span>' + n.label + '</span></a>';
      }).join('') +
    '</div></nav>';
  }

  function updateSyncPill() {
    var el = U.$('#sync-pill');
    if (!el || !BB.sync) return;
    var s = BB.sync.status();
    var cls = { ok: 'ok', busy: 'busy', need: 'need', error: 'error', off: 'off' }[s.mode] || 'off';
    el.className = 'pill sync ' + cls;
    el.title = s.detail || s.label;
    var lab = el.querySelector('.sync-label');
    if (lab) lab.textContent = s.label;
  }

  function askPairCode() {
    if (!BB.ui || !U.$('#overlay')) return;
    BB.ui.modal({
      title: '输入家庭配对码',
      body: '<div class="notice info">服务器开启了家庭配对码，输入后这台设备就能和其它设备共用同一份学习进度。配对码在服务器的 BB_PAIR_CODE 环境变量里设置。</div>' +
        '<div class="field" style="margin-top:14px"><label>配对码</label>' +
        '<input type="text" id="pair-input" inputmode="numeric" autocomplete="off" data-autofocus placeholder="例如 123456"></div>',
      foot: '<button class="btn btn-soft" data-no>稍后</button><button class="btn btn-primary" data-yes>连接</button>',
      onMount: function (root) {
        root.querySelector('[data-no]').onclick = function () { BB.ui.closeModal(); };
        root.querySelector('[data-yes]').onclick = function () {
          var v = root.querySelector('#pair-input').value.trim();
          if (!v) { BB.ui.toast('请输入配对码'); return; }
          BB.ui.closeModal();
          if (BB.sync) BB.sync.configure({ pairCode: v, enabled: true });
          BB.ui.toast('正在连接…');
        };
      }
    });
  }

  var App = (BB.app = {
    render: function (content, opts) {
      opts = opts || {};
      var st = O.stats();
      var s = S.get();
      document.body.classList.toggle('tv-mode', !!s.settings.tvMode);
      document.title = (opts.title ? opts.title + ' · ' : '') + '贝贝学习中心';
      U.$('#app').innerHTML =
        '<div class="app-shell">' + topbar(st) +
          '<main class="view"><div class="container">' + banner() + content + '</div></main>' +
          dock(opts.active || 'home', st) +
        '</div>';
      var demoBtn = U.$('#banner-demo');
      if (demoBtn) demoBtn.onclick = function () {
        var r = BB.demo.load();
        BB.ui.toast('已载入演示数据：' + r.chars + ' 字 / ' + r.stories + ' 个故事（非正式题库）');
        BB.router.dispatch();
      };
      var starterBtn = U.$('#banner-starter');
      if (starterBtn) starterBtn.onclick = function () {
        var r = BB.starter.load();
        BB.ui.toast('已载入内置起步字库：' + r.chars + ' 字 / ' + r.stories + ' 篇故事（原创整理）');
        BB.router.dispatch();
      };
      var syncBtn = U.$('#sync-pill');
      if (syncBtn) syncBtn.onclick = function () { BB.router.go('/parent/sync'); };
      var tvBtn = U.$('#tv-toggle');
      if (tvBtn) tvBtn.onclick = function () {
        S.update(function (s) { s.settings.tvMode = !s.settings.tvMode; s.settings.tvModeUserSet = true; });
        BB.router.dispatch();
        BB.ui.toast(BB.store.get().settings.tvMode ? '已开启电视模式：方向键 + 确定键操作' : '已关闭电视模式');
      };
      updateSyncPill();
      BB.tv.refreshHint();
      BB.tv.autoFocus();
      window.scrollTo(0, 0);
      return U.$('#app');
    },

    updateSyncPill: updateSyncPill,

    /* 通用空状态：未导入内容时统一使用 */
    empty: function (opts) {
      return '<div class="empty-state">' +
        '<div class="es-sprite sprite-wrap bob">' + BB.sprites.svg(opts.sprite || 'beibei') + '</div>' +
        '<h3>' + U.esc(opts.title || '这里还是空的') + '</h3>' +
        '<p>' + (opts.text || '') + '</p>' +
        (opts.action || '') + '</div>';
    },

    backLink: function (path, label) {
      return '<a class="btn btn-sm btn-ghost" href="#' + path + '">' + I('left', 16) + (label || '返回') + '</a>';
    }
  });

  BB.views = BB.views || {};

  BB.router.add('/home', function (ctx) { BB.views.home(ctx); });
  BB.router.add('/daily', function (ctx) { BB.views.daily(ctx); });
  BB.router.add('/daily/:step', function (ctx) { BB.views.daily(ctx); });
  BB.router.add('/review', function (ctx) { BB.views.review(ctx); });
  BB.router.add('/reading', function (ctx) { BB.views.reading(ctx); });
  BB.router.add('/reading/:storyId', function (ctx) { BB.views.reading(ctx); });
  BB.router.add('/reading/:storyId/:partId', function (ctx) { BB.views.reading(ctx); });
  BB.router.add('/unknown', function (ctx) { BB.views.unknown(ctx); });
  BB.router.add('/learned', function (ctx) { BB.views.learned(ctx); });
  BB.router.add('/partners', function (ctx) { BB.views.partners(ctx); });
  BB.router.add('/subject/:id', function (ctx) { BB.views.subject(ctx); });
  BB.router.add('/parent', function (ctx) { BB.views.parent(ctx); });
  BB.router.add('/parent/:tab', function (ctx) { BB.views.parent(ctx); });
  BB.router.fallback(function () { BB.router.go('/home', true); });

  /* 投影 APK 内默认进入电视模式（遥控器是唯一输入方式）。
     只在从未显式设置过时自动开启，不覆盖家长的选择。 */
  if (BB.native && BB.native.isApk) {
    S.update(function (s) {
      if (!s.settings.tvMode && !s.settings.tvModeUserSet) s.settings.tvMode = true;
    });
  }
  /* 恢复 TV 模式显示 */
  document.body.classList.toggle('tv-mode', !!S.get().settings.tvMode);
  BB.router.start();

  /* 多设备同步：探测不到接口时自动退回纯本机，功能不受影响 */
  if (BB.sync) {
    BB.sync.onChange(updateSyncPill);
    var p = BB.sync.start();
    if (p && typeof p.then === 'function') {
      p.then(function () { if (BB.sync.status().mode === 'need') askPairCode(); });
    }
  }

  /* 微软 Azure 语音：探测服务器是否已配置；没配就静默走本机引擎 */
  if (BB.azure) BB.azure.probe();

  /* PWA：Service Worker 只在 HTTPS / localhost 下允许注册（浏览器安全策略）。
     局域网纯 HTTP 时站点照常用，只是没有离线缓存。 */
  try {
    if ('serviceWorker' in navigator &&
        (location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))) {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    }
  } catch (e) {}
})();
