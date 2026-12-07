/* 已学字列表（含基础已认识 vs 本站新学） */
(function () {
  var BB = (window.BB = window.BB || {});
  var U = BB.utils, S = BB.store, O = BB.ops, D = BB.data, I = BB.sprites.icon;

  function grid(chars, cls, emptyText) {
    if (!chars.length) return '<div class="notice">' + (emptyText || '暂无内容') + '</div>';
    return '<div class="char-grid">' + chars.map(function (ch) {
      return '<div class="char-tile ' + cls + '" data-say="' + U.esc(ch) + '" role="button" tabindex="0">' +
        '<div class="c">' + U.esc(ch) + '</div><div class="p">' + U.esc(D.charPinyin(ch)) + '</div></div>';
    }).join('') + '</div>';
  }

  BB.views.learned = function () {
    var s = S.get(), st = O.stats();
    var siteNew = Object.keys(s.learnedHere).sort(function (a, b) { return String(s.learnedHere[a].at).localeCompare(String(s.learnedHere[b].at)); });
    var baseline = U.uniq(s.baselineKnown);
    var cumulative = U.uniq(baseline.concat(siteNew));

    BB.app.render(
      '<div class="section-head"><div><div class="eyebrow">识字档案</div><h2>已学字列表</h2>' +
        '<div class="sub">点字可以听读音。所有数字按导入题库与学习记录实时计算，没有写死。</div></div>' +
        '<a class="btn btn-sm btn-ghost" href="#/home">' + I('home', 16) + ' 回地图</a></div>' +
      '<div class="stat-grid" style="margin-bottom:20px">' +
        '<div class="stat"><div class="k">累计已认识汉字</div><div class="v">' + st.cumulative + '<small>字</small></div><div class="d">基础已认识 ∪ 本站新学（去重）</div></div>' +
        '<div class="stat hl"><div class="k">本站新增识字量</div><div class="v">' + st.siteNew + '<small>字</small></div><div class="d">仅计入升级与伙伴收集</div></div>' +
        '<div class="stat"><div class="k">基础已认识</div><div class="v">' + st.baselineCount + '<small>字</small></div><div class="d">家长预设，不计入升级</div></div>' +
        '<div class="stat"><div class="k">题库去重字量</div><div class="v">' + (st.bankImported ? st.bankCount : '—') + '<small>字</small></div><div class="d">按导入题库去重计算</div></div>' +
      '</div>' +
      '<div class="section"><div class="section-head"><div><div class="eyebrow">在本站学会的</div><h2>本站新学（' + siteNew.length + ' 字）</h2></div>' +
        '<span class="chip brand">Lv.' + st.level + '</span></div>' +
        grid(siteNew, 'new', '还没有本站新学的字。完成每日学习四步并点击「完成今日学习」后，这里才会增加。') + '</div>' +
      '<div class="section"><div class="section-head"><div><div class="eyebrow">来之前就会的</div><h2>基础已认识（' + baseline.length + ' 字）</h2></div>' +
        '<a class="btn btn-sm btn-soft" href="#/parent/settings">去家长中心设定</a></div>' +
        grid(baseline, 'baseline', '还没有设定。家长可在「家长中心 → 学习设置」里勾选孩子本来就认识的字。') +
        '<div class="notice" style="margin-top:12px">基础已认识汉字计入「累计已认识汉字」，但<strong>不计入等级</strong>，也不计入「本站新增识字量」。等级从 1 开始，仅按本站新学字数增长。</div></div>' +
      '<div class="section"><div class="section-head"><div><div class="eyebrow">合并去重</div><h2>累计已认识（' + cumulative.length + ' 字）</h2></div></div>' +
        grid(cumulative, '', '暂无') + '</div>',
      { active: 'home', title: '已学字列表' });

    U.$$('[data-say]').forEach(function (e) {
      e.onclick = function () { BB.speech.speak(e.getAttribute('data-say')); };
    });
  };
})();
