/* 生字表 */
(function () {
  var BB = (window.BB = window.BB || {});
  var U = BB.utils, S = BB.store, O = BB.ops, I = BB.sprites.icon;

  var TYPE = { char: '单字', word: '词语', sentence: '句子' };

  function practice(u) {
    BB.ui.modal({
      title: '再练一练',
      body: '<div class="center">' +
        '<div class="q-main" style="font-size:54px;font-family:Kaiti SC,STKaiti,KaiTi,serif">' + U.esc(u.text) + '</div>' +
        '<div class="q-py">' + U.esc(u.pinyin || '') + '</div>' +
        '<button class="btn btn-soft" id="pp-say">' + I('sound', 18) + ' 听读音</button>' +
        '<div class="notice" style="margin-top:16px;text-align:left">会读就点「我会了」从生字表移除；还不会就保留，下次再练。</div>' +
      '</div>',
      foot: '<button class="btn btn-soft" id="pp-keep">还不会，先留着</button>' +
            '<button class="btn btn-primary" id="pp-ok" data-autofocus>我会了，移除</button>',
      onMount: function (root) {
        root.querySelector('#pp-say').onclick = function () { BB.speech.speak(u.text); };
        root.querySelector('#pp-keep').onclick = function () { BB.ui.closeModal(); };
        root.querySelector('#pp-ok').onclick = function () {
          S.update(function (s) { O.removeUnknown(s, u.id); });
          BB.ui.closeModal(); BB.ui.toast('「' + u.text + '」已从生字表移除'); BB.router.dispatch();
        };
      }
    });
  }

  BB.views.unknown = function () {
    var s = S.get();
    var list = s.unknown;
    var rows = list.map(function (u) {
      return '<div class="item-row">' +
        '<div><div class="it-main">' + U.esc(u.text) + '</div>' +
          '<div class="it-py">' + U.esc(u.pinyin || '') + '</div></div>' +
        '<div class="it-body"><span class="chip ' + (u.type === 'sentence' ? 'purple' : u.type === 'word' ? 'brand' : '') + '">' + (TYPE[u.type] || '字') + '</span>' +
          '<div class="it-meta">来源：' + U.esc(u.from) + ' · ' + String(u.addedAt || '').slice(0, 10) + ' · 标记 ' + (u.hits || 1) + ' 次</div></div>' +
        '<div class="row tight">' +
          '<button class="btn btn-sm btn-icon btn-soft" data-say="' + U.esc(u.text) + '" aria-label="朗读">' + I('sound', 16) + '</button>' +
          '<button class="btn btn-sm btn-soft" data-practice="' + U.esc(u.id) + '">再练</button>' +
          '<button class="btn btn-sm btn-primary" data-master="' + U.esc(u.id) + '">我会了</button>' +
        '</div></div>';
    }).join('');

    BB.app.render(
      '<div class="section-head"><div><div class="eyebrow">需要再练</div><h2>生字表</h2>' +
        '<div class="sub">只有明确选择「不会」的字词句才会进来；打开页面或中途退出不会写入。</div></div>' +
        '<span class="chip red">共 ' + list.length + ' 条</span></div>' +
      (list.length ? '<div class="item-list">' + rows + '</div>' :
        BB.app.empty({ title: '生字表是空的', sprite: 'yaya', text: '目前没有标记「不会」的字词。阅读时点单字或选中多个字，也可以把它们加进来。', action: '<a class="btn btn-primary" href="#/reading">' + I('book', 18) + ' 去故事岛</a>' })) +
      '<div class="card soft" style="margin-top:18px">' +
        '<div class="eyebrow">手动添加</div>' +
        '<div class="row"><input type="text" id="unk-add" placeholder="输入一个不认识的字或词，例如：森 或 森林" style="flex:1;min-width:180px">' +
        '<button class="btn btn-primary" id="unk-btn">' + I('plus', 18) + ' 加入生字表</button></div>' +
        '<div class="tiny muted" style="margin-top:8px">生字表里的字不计入等级；等级只按本站新学字数增长。</div>' +
      '</div>',
      { active: 'unknown', title: '生字表' });

    U.$$('[data-say]').forEach(function (b) { b.onclick = function () { BB.speech.speak(b.getAttribute('data-say')); }; });
    U.$$('[data-practice]').forEach(function (b) {
      b.onclick = function () { var u = S.get().unknown.find(function (x) { return x.id === b.getAttribute('data-practice'); }); if (u) practice(u); };
    });
    U.$$('[data-master]').forEach(function (b) {
      b.onclick = function () {
        S.update(function (s) { O.removeUnknown(s, b.getAttribute('data-master')); });
        BB.ui.toast('已移除'); BB.router.dispatch();
      };
    });
    U.$('#unk-btn').onclick = function () {
      var t = U.$('#unk-add').value.trim();
      if (!t) { BB.ui.toast('请先输入内容'); return; }
      S.update(function (s) { O.addUnknown(s, [{ text: t, type: Array.from(t).length === 1 ? 'char' : 'word', from: '家长手动添加' }]); });
      BB.ui.toast('已加入生字表'); BB.router.dispatch();
    };
  };
})();
