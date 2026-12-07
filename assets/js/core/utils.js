/* 通用工具 */
(function () {
  var BB = (window.BB = window.BB || {});
  BB.views = BB.views || {};   // 各视图模块在 app.js 之前加载，需提前初始化
  var U = (BB.utils = {});

  U.$ = function (sel, root) { return (root || document).querySelector(sel); };
  U.$$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  U.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ESC[c]; }); };

  U.uid = function () { return 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); };
  U.pad2 = function (n) { return String(n).padStart(2, '0'); };
  U.dateKey = function (d) {
    d = d || new Date();
    return d.getFullYear() + '-' + U.pad2(d.getMonth() + 1) + '-' + U.pad2(d.getDate());
  };
  U.parseDate = function (s) {
    var p = String(s).split('-').map(Number);
    return new Date(p[0], (p[1] || 1) - 1, p[2] || 1);
  };
  U.addDays = function (d, n) { var x = new Date(d.getTime()); x.setDate(x.getDate() + n); return x; };
  U.isWeekend = function (d) { var w = (d || new Date()).getDay(); return w === 0 || w === 6; };
  U.mondayOf = function (d) {
    var x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    var w = x.getDay(); // 0=周日
    return U.addDays(x, -(w === 0 ? 6 : w - 1));
  };
  U.weekDates = function (d) {
    var mon = U.mondayOf(d || new Date());
    return Array.from({ length: 7 }, function (_, i) { return U.addDays(mon, i); });
  };
  /* ISO 周键：周一所在周的年份 + 周序号，周六周日落在同一周 */
  U.weekKey = function (d) {
    d = d || new Date();
    var mon = U.mondayOf(d);
    var target = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate());
    var dayNr = (mon.getDay() + 6) % 7;
    target.setDate(target.getDate() - dayNr + 3); // 该周周四
    var firstThursday = new Date(target.getFullYear(), 0, 4);
    var fday = (firstThursday.getDay() + 6) % 7;
    firstThursday.setDate(firstThursday.getDate() - fday + 3);
    var week = 1 + Math.round((target - firstThursday) / (7 * 24 * 3600 * 1000));
    return target.getFullYear() + '-W' + U.pad2(week);
  };
  U.weekLabel = function (d) {
    var ds = U.weekDates(d || new Date());
    return (ds[0].getMonth() + 1) + '月' + ds[0].getDate() + '日 — ' + (ds[6].getMonth() + 1) + '月' + ds[6].getDate() + '日';
  };
  var WD = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  U.formatCN = function (d) {
    d = d || new Date();
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + WD[d.getDay()];
  };
  U.wdName = function (d) { return WD[(d || new Date()).getDay()]; };
  U.uniq = function (arr) { return Array.from(new Set(arr)); };
  U.clamp = function (n, a, b) { return Math.max(a, Math.min(b, n)); };
  U.deepClone = function (o) { return JSON.parse(JSON.stringify(o)); };
  U.isHan = function (ch) { return /[\u3400-\u4DBF\u4E00-\u9FFF]/.test(ch); };

  /* 稳定伪随机：同一 seed 得到同一结果，保证题目/伙伴分配可复现 */
  U.hash = function (str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  };
  U.rng = function (seed) {
    var a = U.hash(String(seed)) || 1;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  U.shuffle = function (arr, seed) {
    var a = arr.slice(), r = U.rng(seed);
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  };
  U.pick = function (arr, seed) { return arr[Math.floor(U.rng(seed)() * arr.length)]; };

  U.download = function (name, text, mime) {
    var blob = new Blob([text], { type: (mime || 'application/json') + ';charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 100);
  };
  U.readFile = function (file) {
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onload = function () { res(String(fr.result)); };
      fr.onerror = function () { rej(fr.error); };
      fr.readAsText(file, 'utf-8');
    });
  };
  U.debounce = function (fn, ms) {
    var t; return function () { var a = arguments, c = this; clearTimeout(t); t = setTimeout(function () { fn.apply(c, a); }, ms || 200); };
  };
  U.now = function () { return new Date().toISOString(); };
})();
