/* 学科注册表：识字已开放；拼音 / 数学 / 英语只留位置与接口，不假装已有内容。
   后续添加学科时，实现 impl.render(ctx) 后调用 BB.subjects.register(id, impl) 即可，
   首页学科卡、路由、家长中心与进度数据都按同一注册表工作，不用改识字流程。 */
(function () {
  var BB = (window.BB = window.BB || {});

  var LIST = [
    {
      id: 'hanzi', label: '识字', icon: 'learn', ready: true, path: '/daily',
      status: '已开放', desc: '字卡、每日四步、周末复习、故事岛与伙伴收集。',
      hooks: ['dailyStep', 'stats', 'parentTab', 'dataKey'],
      planned: []
    },
    {
      id: 'pinyin', label: '拼音', icon: 'sound', ready: false, path: '/subject/pinyin',
      status: '位置已预留 · 内容未开放', desc: '预留给声母、韵母、声调与拼读练习。',
      hooks: ['dailyStep:afterNew', 'stats:pinyinCount', 'parentTab:pinyin', 'dataKey:pinyin'],
      planned: ['声母 / 韵母 / 整体认读', '拼读与声调练习', '与识字题库共用汉字拼音']
    },
    {
      id: 'math', label: '数学', icon: 'target', ready: false, path: '/subject/math',
      status: '位置已预留 · 内容未开放', desc: '预留给数数、比较、加减启蒙与图形。',
      hooks: ['dailyStep:afterReview', 'stats:mathCount', 'parentTab:math', 'dataKey:math'],
      planned: ['10 以内数数与比较', '加减启蒙', '图形与规律']
    },
    {
      id: 'english', label: '英语', icon: 'globe', ready: false, path: '/subject/english',
      status: '位置已预留 · 内容未开放', desc: '预留给字母、单词与简单听说。',
      hooks: ['dailyStep:afterReading', 'stats:englishCount', 'parentTab:english', 'dataKey:english'],
      planned: ['字母与发音', '高频词图卡', '简单听说']
    }
  ];

  var impls = {};

  BB.subjects = {
    list: function () { return LIST.map(function (x) {
      var y = {}; for (var k in x) y[k] = x[k]; y.ready = !!impls[x.id] || x.ready; return y;
    }); },
    get: function (id) { return LIST.find(function (x) { return x.id === id; }) || null; },
    isReady: function (id) { var s = BB.subjects.get(id); return !!(s && (s.ready || impls[id])); },
    impl: function (id) { return impls[id] || null; },
    /* 未来接入：BB.subjects.register('pinyin', { render: fn, stats: fn, parentTab: fn }) */
    register: function (id, impl) {
      if (!BB.subjects.get(id)) return false;
      impls[id] = impl || {};
      var s = BB.subjects.get(id);
      s.ready = true; s.status = '已开放';
      return true;
    },
    reserved: function () { return LIST.filter(function (x) { return !BB.subjects.isReady(x.id); }); },
    /* 每个学科在 store.state.subjects[id] 下有自己的数据空间，互不影响 */
    data: function (id) {
      var s = BB.store.get();
      if (!s.subjects) s.subjects = {};
      if (!s.subjects[id]) s.subjects[id] = {};
      return s.subjects[id];
    }
  };
})();
