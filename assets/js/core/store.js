/* 状态存储：localStorage 持久化 + 备份导入导出 */
(function () {
  var BB = (window.BB = window.BB || {});
  var KEY = 'beibei_state_v1';
  var VERSION = 1;

  function defaults() {
    return {
      version: VERSION,
      settings: {
        dailyNewCount: 2,
        tvMode: false,
        speechRate: 0.85,
        pinyinMode: 'auto',
        voiceURI: '',
        azureVoice: ''               // 留空 = 用服务器配置的音色（家长中心「朗读设置」）
      },
      /* 题库：source = none | imported | demo */
      bank: { volumes: [], source: 'none', importedAt: '' },
      stories: [],
      subtitleDrafts: [],
      baselineKnown: [],           // 基础已认识汉字（不计入升级）
      learnedHere: {},             // char -> { at, volumeId, cardId }
      unknown: [],                 // { id, text, type, pinyin, from, addedAt }
      days: {},                    // dateKey -> 每日学习记录
      weekends: {},                // weekKey -> 周末复习记录
      reading: {},                 // storyId -> { completedParts:[], rewardedParts:[], lastPartId, lastPage }
      subjects: {},                // 预留：拼音 / 数学 / 英语各自的进度空间
      rewards: { stars: 0, log: [] },
      partners: [],                // { char, spriteId, at }
      introSeen: false
    };
  }

  var state = null;
  var listeners = [];

  /* 内置演示数据已下线：清掉历史遗留的演示故事 / 演示题库（含指向它们的阅读进度与推荐），
     幂等，每次加载或同步后都会跑一遍，旧设备也不会再把演示内容带回来。 */
  function purgeDemo(s) {
    var gone = {};
    if (Array.isArray(s.stories)) {
      s.stories = s.stories.filter(function (x) {
        if (x && x.source === 'demo') { gone[x.id] = 1; return false; }
        return true;
      });
    }
    if (s.bank && s.bank.source === 'demo') {
      s.bank = { volumes: [], source: 'none', importedAt: '' };
    }
    if (s.reading) Object.keys(gone).forEach(function (id) { delete s.reading[id]; });
    Object.keys(s.days || {}).forEach(function (k) {
      var rec = s.days[k];
      if (rec && rec.recommendation && gone[rec.recommendation.storyId]) rec.recommendation = null;
    });
    return gone;
  }

  function fill(s) {
    var d = defaults();
    for (var k in d) if (!(k in s)) s[k] = d[k];
    for (var sk in d.settings) if (!(sk in (s.settings || {}))) { s.settings = s.settings || {}; s.settings[sk] = d.settings[sk]; }
    if (!s.bank) s.bank = d.bank;
    if (!Array.isArray(s.bank.volumes)) s.bank.volumes = [];
    if (!s.rewards) s.rewards = d.rewards;
    if (!Array.isArray(s.rewards.log)) s.rewards.log = [];
    ['stories', 'subtitleDrafts', 'baselineKnown', 'unknown', 'partners'].forEach(function (k) { if (!Array.isArray(s[k])) s[k] = []; });
    ['learnedHere', 'days', 'weekends', 'reading', 'subjects'].forEach(function (k) { if (!s[k] || typeof s[k] !== 'object') s[k] = {}; });
    s.version = VERSION;
    purgeDemo(s);
    return s;
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      state = raw ? fill(JSON.parse(raw)) : defaults();
    } catch (e) { state = defaults(); }
    return state;
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) { if (window.BB.ui) BB.ui.toast('本地存储写入失败，请检查浏览器设置'); }
  }

  var Store = (BB.store = {
    get: function () { return state || load(); },
    load: load,
    save: save,
    update: function (fn) {
      var s = Store.get();
      fn(s);
      save();
      listeners.forEach(function (f) { try { f(s); } catch (e) {} });
      return s;
    },
    subscribe: function (f) { listeners.push(f); },
    notify: function () { listeners.forEach(function (f) { try { f(Store.get()); } catch (e) {} }); },
    /* 同步专用：整体替换状态（会通知订阅者，由 sync 层自行忽略） */
    replace: function (o) { state = fill(o || {}); save(); Store.notify(); return state; },
    reset: function () { state = defaults(); save(); Store.notify(); },
    exportData: function () { return JSON.stringify(Store.get(), null, 2); },
    importData: function (txt) {
      var obj = JSON.parse(txt);
      if (!obj || typeof obj !== 'object') throw new Error('文件内容不是有效对象');
      state = fill(obj);
      save(); Store.notify();
      return state;
    }
  });

  load();
})();
