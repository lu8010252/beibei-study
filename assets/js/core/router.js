/* Hash 路由 */
(function () {
  var BB = (window.BB = window.BB || {});
  var routes = [];
  var fallback = null;
  var currentCtx = null;

  function parse() {
    var h = String(location.hash || '#/home').replace(/^#/, '');
    if (h.charAt(0) !== '/') h = '/' + h;
    var qi = h.indexOf('?');
    var query = {};
    if (qi >= 0) {
      h.slice(qi + 1).split('&').forEach(function (kv) {
        if (!kv) return;
        var p = kv.split('=');
        query[decodeURIComponent(p[0])] = decodeURIComponent(p.slice(1).join('=') || '');
      });
      h = h.slice(0, qi);
    }
    var parts = h.split('/').filter(Boolean).map(decodeURIComponent);
    return { path: '/' + parts.join('/'), parts: parts, query: query, raw: h };
  }

  function add(pattern, handler) {
    var keys = [];
    var re = '^' + pattern.replace(/:([A-Za-z0-9_]+)/g, function (_, k) { keys.push(k); return '([^/]+)'; }) + '$';
    routes.push({ re: new RegExp(re), keys: keys, handler: handler });
  }

  function dispatch() {
    var ctx = parse();
    currentCtx = ctx;
    for (var i = 0; i < routes.length; i++) {
      var r = routes[i], m = ctx.path.match(r.re);
      if (m) {
        var params = {};
        r.keys.forEach(function (k, j) { params[k] = m[j + 1]; });
        ctx.params = params;
        try { r.handler(ctx); }
        catch (e) { console.error('[route error]', ctx.path, e); BB.ui.toast('页面出错了：' + e.message); }
        return;
      }
    }
    if (fallback) fallback(ctx); else go('/home', true);
  }

  function go(path, replace) {
    var target = '#' + (path.charAt(0) === '/' ? path : '/' + path);
    if (location.hash === target) { dispatch(); return; }
    if (replace) location.replace(target); else location.hash = target;
  }

  BB.router = {
    add: add,
    fallback: function (fn) { fallback = fn; },
    go: go,
    current: function () { return currentCtx || parse(); },
    back: function () {
      if (history.length > 1) history.back();
      else go('/home');
    },
    start: function () {
      window.addEventListener('hashchange', dispatch);
      if (!location.hash) location.replace('#/home');
      dispatch();
    },
    dispatch: dispatch
  };
})();
