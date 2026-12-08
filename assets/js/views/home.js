/* 首页 / 探险地图 */
(function () {
  var BB = (window.BB = window.BB || {});
  var U = BB.utils, S = BB.store, O = BB.ops, D = BB.data, I = BB.sprites.icon;

  function statTile(k, v, unit, d, cls) {
    return '<div class="stat ' + (cls || '') + '"><div class="k">' + k + '</div>' +
      '<div class="v">' + v + (unit ? '<small>' + unit + '</small>' : '') + '</div>' +
      '<div class="d">' + (d || '') + '</div></div>';
  }

  function mapNode(date, i) {
    var s = S.get(), today = U.dateKey(), k = U.dateKey(date);
    var weekend = i >= 5;
    var cls = '', sub = '', ico = 'learn';
    if (weekend) {
      var wr = s.weekends[U.weekKey(date)];
      cls = 'weekend'; ico = 'review';
      sub = wr && wr.completedAt ? '已完成' : (k === today ? '复习中' : '共一套');
      if (wr && wr.completedAt) cls += ' done';
      if (k === today && !(wr && wr.completedAt)) cls += ' today';
    } else {
      var rec = s.days[k];
      sub = rec && rec.completedAt ? '已完成' : (k === today ? '今天' : '待学习');
      if (rec && rec.completedAt) cls += ' done';
      if (k === today) cls += ' today';
    }
    var label = ['周一','周二','周三','周四','周五','周六','周日'][i];
    return '<div class="map-node ' + cls + '">' +
      '<div class="map-dot">' + I(ico, 26) + '</div>' +
      '<div class="lbl">' + label + '</div><div class="sub">' + sub + '</div></div>';
  }

  BB.views.home = function () {
    var s = S.get(), st = O.stats(), now = new Date();
    var weekend = U.isWeekend(now);
    var today = U.dateKey(now);
    /* 始终走 ensureDay：题库若是当天后来才导入的，需要重排新字计划 */
    var dayRec = weekend ? (s.days[today] || null) : O.ensureDay(now);
    var wr = s.weekends[U.weekKey(now)];
    var newCount = dayRec ? dayRec.newChars.length : 0;
    var dailyDone = dayRec && !!dayRec.completedAt;

    var heroTitle = weekend ? '周末到啦，一起复习探险！' : '你好，小小探险家！';
    var heroText = weekend
      ? (wr && wr.completedAt ? '本周复习已经完成，想再练一遍也可以，不过奖励只发一次哦。' : '周六和周日共用一套复习，慢慢做，没做完周日接着来。')
      : (st.bankImported ? '今天认识 ' + newCount + ' 个新字，还能读一个完整的小故事。' : '先去家长中心导入题库，就能开始今天的探险啦。');

    var mainAction = weekend
      ? '<a class="btn btn-lg btn-accent" href="#/review">' + I('review', 20) + (wr && wr.completedAt ? '再练一遍' : '开始周末复习') + '</a>'
      : (st.bankImported
          ? '<a class="btn btn-lg btn-primary" href="#/daily">' + I('learn', 20) + (dailyDone ? '回看今日学习' : '开始今日学习') + '</a>'
          : '<a class="btn btn-lg btn-primary" href="#/parent/import">' + I('upload', 20) + '导入题库与故事</a>');

    var levelPct = Math.round(st.levelMod / st.levelStep * 100);

    var html =
      '<div class="section"><div class="hero">' +
        '<div class="hero-main">' +
          '<div class="eyebrow">' + U.formatCN(now) + ' · 探险日志</div>' +
          '<h1>' + heroTitle + '</h1>' +
          '<p>' + heroText + '</p>' +
          '<div class="hero-actions">' + mainAction +
            '<a class="btn btn-lg btn-soft" href="#/reading">' + I('book', 20) + '故事岛</a>' +
          '</div>' +
          '<div class="hero-mascot">' + BB.sprites.svg('beibei') + '</div>' +
        '</div>' +
        '<div class="hero-side">' +
          '<div class="level-card">' +
            '<div class="lv-label">当前等级</div>' +
            '<div class="lv">Lv.' + st.level + ' <small>探险家</small></div>' +
            '<div class="progress"><i style="width:' + levelPct + '%"></i></div>' +
            '<div class="lv-note">再学 ' + (st.levelStep - st.levelMod) + ' 个本站新字升级 · 基础已认识汉字不计入升级</div>' +
          '</div>' +
          '<div class="card soft" style="padding:16px 18px;flex:1">' +
            '<div class="row" style="justify-content:space-between"><strong>本周目标</strong>' +
              '<span class="chip ' + (st.weekLearned >= st.weekGoal ? 'green' : 'yellow') + '">' + st.weekLearned + ' / ' + st.weekGoal + ' 字</span></div>' +
            '<div class="progress yellow" style="margin-top:12px"><i style="width:' + Math.min(100, Math.round(st.weekLearned / Math.max(1, st.weekGoal) * 100)) + '%"></i></div>' +
            '<div class="tiny muted" style="margin-top:8px">周一至周五每天 ' + s.settings.dailyNewCount + ' 个新字（家长可调）· 周末复习另算</div>' +
          '</div>' +
        '</div>' +
      '</div></div>' +

      '<div class="section">' +
        '<div class="section-head"><div><div class="eyebrow">成长记录</div><h2>识字与探险数据</h2></div>' +
          '<a class="btn btn-sm btn-soft" href="#/learned">' + I('chart', 16) + ' 查看已学字列表</a></div>' +
        '<div class="stat-grid">' +
          statTile('累计已认识汉字', st.cumulative, '字', '含基础已认识 + 本站新学', '') +
          statTile('本站新增识字量', st.siteNew, '字', '仅在本站学会的字', 'hl') +
          statTile('完成学习天数', st.completedDays, '天', '完整走完四步才算', '') +
          statTile('本周目标', st.weekLearned + ' / ' + st.weekGoal, '字', '本周一至周五', '') +
        '</div>' +
        '<div class="row tight" style="margin-top:12px">' +
          '<span class="chip">题库去重字量（基础识字量）：' + (st.bankImported ? st.bankCount + ' 字' : '— 未导入') + '</span>' +
          '<span class="chip">基础已认识：' + st.baselineCount + ' 字</span>' +
          '<span class="chip">生字表：' + st.unknown + ' 条</span>' +
          '<span class="chip purple">已收集伙伴：' + st.partners + ' 只</span>' +
          '<span class="chip">故事：' + st.storiesCount + ' 篇</span>' +
        '</div>' +
      '</div>' +

      '<div class="section">' +
        '<div class="section-head"><div><div class="eyebrow">本周路线</div><h2>探险地图</h2>' +
          '<div class="sub">周六、周日共用同一套复习；进度会保存，周日可接着做。</div></div></div>' +
        '<div class="map-card"><div class="map-track">' +
          U.weekDates(now).map(mapNode).join('') +
        '</div></div>' +
      '</div>' +

      '<div class="section">' +
        '<div class="section-head"><div><div class="eyebrow">快捷入口</div><h2>今天想做什么</h2></div></div>' +
        '<div class="grid g2">' +
          '<div class="task-card"><div class="t-ico">' + I('learn', 32) + '</div>' +
            '<div class="t-body"><h3>认识新字</h3><p>看大字、听拼音、读词语和例句，会读就继续。</p></div>' +
            '<div class="t-side"><a class="btn btn-sm btn-primary" href="#/daily">去学习</a></div></div>' +
          '<div class="task-card"><div class="t-ico">' + I('book', 32) + '</div>' +
            '<div class="t-body"><h3>读一个完整故事</h3><p>不认识的圈起来，加入生字表慢慢练。</p></div>' +
            '<div class="t-side"><a class="btn btn-sm btn-primary" href="#/reading">去阅读</a></div></div>' +
          '<div class="task-card"><div class="t-ico">' + I('list', 32) + '</div>' +
            '<div class="t-body"><h3>生字表</h3><p>' + (st.unknown ? '还有 ' + st.unknown + ' 条需要再练。' : '目前没有不会的字词，真棒。') + '</p></div>' +
            '<div class="t-side"><a class="btn btn-sm btn-soft" href="#/unknown">去看看</a></div></div>' +
          '<div class="task-card"><div class="t-ico">' + I('sparkle', 32) + '</div>' +
            '<div class="t-body"><h3>伙伴图鉴</h3><p>每学会一个本站新字，就收下一只字灵。</p></div>' +
            '<div class="t-side"><a class="btn btn-sm btn-soft" href="#/partners">看图鉴</a></div></div>' +
        '</div>' +
      '</div>' +

      /* 学科地图：识字已开放；拼音 / 数学 / 英语只留位置，不假装已有内容 */
      '<div class="section">' +
        '<div class="section-head"><div><div class="eyebrow">学科地图</div><h2>以后还想学什么</h2>' +
          '<div class="sub">位置与接口已经留好，内容需要后续提供或整理。</div></div></div>' +
        '<div class="grid g2">' + BB.subjects.list().map(function (sub) {
          var locked = !sub.ready;
          return '<div class="subject-card' + (locked ? ' locked' : '') + '">' +
            '<div class="sc-ico">' + I(sub.icon, 28) + '</div>' +
            '<div class="sc-body"><h3>' + U.esc(sub.label) + '</h3>' +
              '<p>' + U.esc(sub.desc) + '</p>' +
              '<span class="chip ' + (locked ? '' : 'green') + '">' + U.esc(sub.status) + '</span></div>' +
            '<div class="sc-side"><a class="btn btn-sm ' + (locked ? 'btn-soft' : 'btn-primary') + '" href="#' + sub.path + '">' +
              (locked ? '看预留位置' : '进入学习') + '</a></div></div>';
        }).join('') + '</div>' +
        '<div class="tiny muted" style="margin-top:10px">未开放的学科不会显示任何题目、字卡或故事；新增学科通过 <code>BB.subjects.register()</code> 接入，不影响现有识字流程。</div>' +
      '</div>';

    BB.app.render(html, { active: 'home', title: '探险地图' });
  };
})();
