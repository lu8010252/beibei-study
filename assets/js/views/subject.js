/* 学科占位页：明确「位置已预留、内容未开放」，不展示任何虚构的学习内容。 */
(function () {
  var BB = (window.BB = window.BB || {});
  var U = BB.utils, I = BB.sprites.icon;

  BB.views.subject = function (ctx) {
    var id = ctx.params.id || '';
    /* 识字是已开放学科，本身没有独立占位页：直接进今日学习，避免出现「内容尚未开放」 */
    if (id === 'hanzi') { BB.router.go('/daily', true); return; }
    var s = BB.subjects.get(id);
    if (!s) { BB.router.go('/home', true); return; }

    var impl = BB.subjects.impl(id);
    if (BB.subjects.isReady(id) && impl && typeof impl.render === 'function') {
      impl.render(ctx);
      return;
    }

    var html =
      '<div class="section"><div class="card" style="text-align:center;padding:36px 24px">' +
        '<div class="es-sprite sprite-wrap bob" style="width:120px;height:120px;margin:0 auto 12px">' +
          I('lock', 72) + '</div>' +
        '<div class="eyebrow">学科扩展位</div>' +
        '<h2 style="margin:6px 0 8px;font-size:26px">' + U.esc(s.label) + ' · 内容尚未开放</h2>' +
        '<p class="small muted" style="max-width:520px;margin:0 auto 18px">' + U.esc(s.desc) +
          '<br>本站不会假装有内容，也不会把占位页显示成「已导入」。</p>' +
        '<div class="row" style="justify-content:center">' +
          '<a class="btn btn-primary" href="#/home">' + I('home', 18) + ' 回到识字</a>' +
          '<a class="btn btn-soft" href="#/parent/help">' + I('help', 18) + ' 查看规则</a>' +
        '</div>' +
      '</div></div>' +
      '<div class="grid g2">' +
        '<div class="card"><div class="eyebrow">已经留好的位置</div>' +
          '<div class="notice info" style="margin-top:10px;line-height:2">' +
            '· 首页学科卡与独立路由：<code>#/subject/' + U.esc(id) + '</code><br>' +
            '· 进度数据空间：<code>state.subjects.' + U.esc(id) + '</code><br>' +
            '· 学科注册表：<code>BB.subjects.register()</code><br>' +
            '· 每日流程、统计、家长中心均已按学科维度预留挂钩。' +
          '</div>' +
          '<div class="tiny muted" style="margin-top:10px">新增学科只需注册渲染与数据实现，不会改动现有识字流程。</div>' +
        '</div>' +
        '<div class="card"><div class="eyebrow">规划中的内容方向（尚未实现）</div>' +
          '<div class="notice" style="margin-top:10px;line-height:2">' +
            (s.planned.length ? s.planned.map(function (x) { return '· ' + U.esc(x); }).join('<br>') : '· 暂无') +
          '</div>' +
          '<div class="tiny muted" style="margin-top:10px">以上是预留方向，不是已提供的内容；具体教材需要你提供或后续整理。</div>' +
        '</div>' +
      '</div>' +
      '<div class="notice warn" style="margin-top:16px"><strong>状态：</strong>' + U.esc(s.status) +
        '　题库、故事、题目一律以实际导入为准。</div>';

    BB.app.render(html, { active: 'home', title: s.label + ' · 尚未开放' });
  };
})();
