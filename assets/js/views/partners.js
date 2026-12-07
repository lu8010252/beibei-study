/* 字灵伙伴图鉴 */
(function () {
  var BB = (window.BB = window.BB || {});
  var U = BB.utils, S = BB.store, O = BB.ops, I = BB.sprites.icon;

  BB.views.partners = function () {
    var s = S.get(), st = O.stats();
    var bySprite = {};
    s.partners.forEach(function (p) { (bySprite[p.spriteId] = bySprite[p.spriteId] || []).push(p.char); });

    var codex = BB.sprites.list.map(function (c) {
      var got = bySprite[c.id] || [];
      return '<div class="partner-card ' + (got.length ? '' : 'locked') + '">' +
        '<div class="sprite-wrap" style="width:88px;height:88px;margin:0 auto">' + BB.sprites.svg(c.id) + '</div>' +
        '<div class="pn">' + (got.length ? BB.sprites.nameOf(c.id) : '???') + '</div>' +
        '<div class="pc">' + (got.length ? U.esc(U.uniq(got).join('')) : '未收集') + '</div>' +
        '<div class="tiny muted">' + (got.length ? '已收 ' + got.length + ' 次' : '继续学新字') + '</div></div>';
    }).join('');

    var collected = s.partners.slice().reverse().map(function (p) {
      return '<div class="partner-card"><div class="sprite-wrap" style="width:76px;height:76px;margin:0 auto">' + BB.sprites.svg(p.spriteId) + '</div>' +
        '<div class="pc">' + U.esc(p.char) + '</div><div class="pn">' + BB.sprites.nameOf(p.spriteId) + '</div>' +
        '<div class="tiny muted">' + U.esc(p.at) + '</div></div>';
    }).join('');

    BB.app.render(
      '<div class="section-head"><div><div class="eyebrow">收集伙伴</div><h2>字灵图鉴</h2>' +
        '<div class="sub">每在本站学会 1 个新字，就收下 1 只原创方块字灵。基础已认识汉字不解锁伙伴。</div></div>' +
        '<a class="btn btn-sm btn-ghost" href="#/home">' + I('home', 16) + ' 回地图</a></div>' +
      '<div class="row tight" style="margin-bottom:18px">' +
        '<span class="chip purple">已收 ' + st.partners + ' 只</span>' +
        '<span class="chip">图鉴 ' + Object.keys(bySprite).length + ' / ' + BB.sprites.list.length + ' 种</span>' +
        '<span class="chip yellow">' + I('star', 14) + ' ' + st.stars + ' 颗星</span>' +
      '</div>' +
      '<div class="section"><div class="section-head"><div><div class="eyebrow">全部种类</div><h2>图鉴</h2></div></div>' +
        '<div class="grid gauto">' + codex + '</div></div>' +
      '<div class="section"><div class="section-head"><div><div class="eyebrow">收下的伙伴</div><h2>伙伴队伍（' + st.partners + '）</h2></div></div>' +
        (collected ? '<div class="grid gauto">' + collected + '</div>' :
          BB.app.empty({ title: '还没有伙伴', sprite: 'beibei', text: '完成每日学习并点击「完成今日学习」，学会的新字就会变成字灵伙伴。', action: '<a class="btn btn-primary" href="#/daily">去今日学习</a>' })) +
      '</div>' +
      '<div class="notice info">奖励说明：完成每日学习、首次读完篇章、完成周末复习都会发星；<strong>回看已读内容</strong>与<strong>周末再练一遍</strong>不再发奖，整个周末的任务奖励只发一次。</div>',
      { active: 'home', title: '字灵图鉴' });
  };
})();
