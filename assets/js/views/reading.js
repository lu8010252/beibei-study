/* 阅读系统：故事岛、篇章解锁、注音阅读、圈选生字、视频字幕校对产物 */
(function () {
  var BB = (window.BB = window.BB || {});
  var U = BB.utils, S = BB.store, O = BB.ops, D = BB.data, I = BB.sprites.icon;

  var R = null;

  function headline(title, sub, back) {
    /* 故事岛首页标题本身就是「故事岛」，与固定 eyebrow 重复，此时不渲染 eyebrow */
    var eb = (title === '故事岛') ? '' : '<div class="eyebrow">故事岛</div>';
    return '<div class="section-head"><div>' + eb + '<h2>' + U.esc(title) + '</h2>' +
      (sub ? '<div class="sub">' + sub + '</div>' : '') + '</div>' +
      '<a class="btn btn-sm btn-ghost" href="#' + (back || '/reading') + '">' + I('left', 16) + ' 返回</a></div>';
  }

  function figure(page, seed) {
    var cap = page.caption || (page.image ? '配图（用户提供）' : '示意图 · 原创绘制');
    var scene = BB.sprites.scene(page.scene || 'default', seed);
    var img = page.image
      ? '<img src="' + U.esc(page.image) + '" alt="' + U.esc(cap) + '" style="width:100%;max-height:300px;object-fit:cover;display:block" ' +
        'onerror="this.style.display=\'none\';var f=this.nextElementSibling;if(f)f.style.display=\'block\'">'
      : '';
    var fallback = '<div style="' + (page.image ? 'display:none' : '') + '">' + scene + '</div>';
    return '<div class="reader-figure">' + img + fallback +
      '<div class="figure-caption">' + U.esc(cap) + '</div></div>';
  }

  /* ---------------- 故事库 ---------------- */
  function renderLibrary() {
    var s = S.get();
    /* 未经校对的识别结果绝不进入正式阅读 */
    var stories = s.stories.filter(function (x) { return x.subtitleStatus !== 'raw'; });
    if (!stories.length) {
      BB.app.render(headline('故事岛', '读完整故事和连贯篇章，不截取孤立句子。', '/home') +
        BB.app.empty({
          title: '故事库还是空的', sprite: 'paopao',
          text: '本站不会声称已导入任何故事或视频。请到家长中心导入故事正文与配图；如果提供视频，会先提取并校对字幕，再把校对后的内容整理成阅读材料。',
          action: '<a class="btn btn-primary" href="#/parent/import">' + I('upload', 18) + ' 打开导入入口</a>'
        }) +
        '<div class="notice warn" style="margin-top:18px"><strong>关于插图：</strong>本站所有插图统一标注为「示意图 · 原创绘制」或「配图（用户提供）」，绝不冒充视频截图。未经校对的语音识别结果也不会当作正式正文展示。</div>',
        { active: 'reading', title: '故事岛' });
      return;
    }
    function card(story) {
      var read = O.recOf(story.id).completedParts.length;
      var total = story.parts.length;
      var nxt = O.nextPart(story);
      var allRead = read >= total;
      var cover = (story.parts[0] && story.parts[0].pages[0] && story.parts[0].pages[0].scene) || story.theme || 'default';
      var locked = !O.isPartUnlocked(story, nxt) && !allRead;
      return '<div class="story-card">' +
        '<div class="story-cover">' + BB.sprites.scene(cover, story.id) +
          (locked ? '<span class="badge-locked">' + I('lock', 12) + ' 按顺序解锁</span>' : '') + '</div>' +
        '<div class="story-body">' +
          '<div class="story-meta">' +
            '<span class="tag" style="background:' + (story.type === 'history' ? '#eeeafb;color:#5c4aa6' : 'var(--brand-soft);color:var(--brand-dark)') + '">' +
              (story.type === 'history' ? '历史故事' : '普通故事') + '</span>' +
            '<span class="tag">' + total + ' 篇 · ' + story.parts.reduce(function (a, p) { return a + p.pages.length; }, 0) + ' 页</span>' +
            (story.source === 'demo' ? '<span class="tag">演示数据</span>' : '') +
          '</div>' +
          '<h3>《' + U.esc(story.title) + '》</h3>' +
          '<div class="desc">' + U.esc(story.summary || story.note || '完整故事 / 连贯篇章') + '</div>' +
          '<div class="progress thin"><i style="width:' + Math.round(read / total * 100) + '%"></i></div>' +
          '<div class="tiny muted">已读 ' + read + ' / ' + total + ' 篇' + (allRead ? ' · 回看不再获得奖励' : '') + '</div>' +
          '<a class="btn btn-sm ' + (allRead ? 'btn-soft' : 'btn-primary') + ' btn-block" href="#/reading/' + encodeURIComponent(story.id) + '">' +
            (allRead ? '回看故事' : '查看篇章') + '</a>' +
        '</div></div>';
    }
    var normal = stories.filter(function (x) { return x.type !== 'history'; });
    var history = stories.filter(function (x) { return x.type === 'history'; });
    var section = function (title, sub, list) {
      if (!list.length) return '';
      return '<div class="section"><div class="section-head"><div><div class="eyebrow">' + sub + '</div><h2>' + title + '</h2></div></div>' +
        '<div class="grid g3">' + list.map(card).join('') + '</div></div>';
    };
    BB.app.render(headline('故事岛', '共 ' + stories.length + ' 个故事。每天优先推荐包含当天新字的完整篇章；没有匹配时安排历史类拓展阅读。', '/home') +
      section('普通故事', '完整故事', normal) +
      section('历史故事', '可分上下篇 · 每篇 14 页', history) +
      '<div class="notice info">历史故事支持每集分上、下篇，每篇 14 页；已经读完的原有整集保持原样，不强制拆篇。按顺序完成当前篇才能解锁后续篇章；回看已读内容不再获得任何奖励。</div>',
      { active: 'reading', title: '故事岛' });
  }

  /* ---------------- 篇章列表 ---------------- */
  function renderStory(storyId) {
    var story = D.storyById(storyId);
    if (!story) { BB.app.render(headline('找不到这个故事', '', '/reading') + BB.app.empty({ title: '故事不存在', text: '可能已被删除。' }), { active: 'reading', title: '故事岛' }); return; }
    var rows = story.parts.map(function (part, i) {
      var read = O.isPartRead(story, part);
      var unlocked = O.isPartUnlocked(story, part);
      var status = read ? '<span class="chip green">已读 · 可回看</span>' : (unlocked ? '<span class="chip brand">可阅读</span>' : '<span class="chip">未解锁</span>');
      return '<div class="task-card" style="margin-bottom:10px">' +
        '<div class="t-ico" style="background:' + (read ? 'var(--brand-soft)' : 'var(--surface-3)') + '">' + I(read ? 'check' : (unlocked ? 'book' : 'lock'), 30) + '</div>' +
        '<div class="t-body"><h3>' + (/^第\d+课$/.test(part.title) ? U.esc(part.title) : '第 ' + (i + 1) + ' 篇 · ' + U.esc(part.episode ? part.episode + ' · ' : '') + U.esc(part.title)) + '</h3>' +
          '<p>' + part.pages.length + ' 页 · ' + (read ? '回看不再发奖励' : (unlocked ? '按顺序读完解锁下一篇' : '请先完成前一篇')) + '</p></div>' +
        '<div class="t-side">' + status +
          (unlocked ? '<a class="btn btn-sm ' + (read ? 'btn-soft' : 'btn-primary') + '" href="#/reading/' + encodeURIComponent(story.id) + '/' + encodeURIComponent(part.id) + '">' + (read ? '回看' : '开始读') + '</a>' : '<button class="btn btn-sm btn-soft" disabled>未解锁</button>') +
        '</div></div>';
    }).join('');

    /* 家长工具：整集拆分为上下篇（已读整集不强制拆） */
    var splitTools = story.type === 'history' ? story.parts.map(function (part, i) {
      if (O.isPartRead(story, part) || part.title === '上篇' || part.title === '下篇') return '';
      return '<div class="mini-row" style="justify-content:space-between;border-top:1px dashed var(--line);padding-top:10px">' +
        '<span class="small muted">第 ' + (i + 1) + ' 篇《' + U.esc(part.title) + '》目前是完整整集（' + part.pages.length + ' 页）</span>' +
        '<button class="btn btn-sm btn-soft" data-split="' + U.esc(part.id) + '">' + I('scissors', 14) + ' 家长：拆分为上下篇</button></div>';
    }).join('') : '';

    BB.app.render(headline('《' + U.esc(story.title) + '》', U.esc(story.summary || ''), '/reading') +
      '<div class="card" style="margin-bottom:18px">' +
        '<div class="row tight">' +
          '<span class="chip ' + (story.type === 'history' ? 'purple' : 'brand') + '">' + (story.type === 'history' ? '历史故事' : '普通故事') + '</span>' +
          '<span class="chip">' + story.parts.length + ' 篇</span>' +
          '<span class="chip">' + story.parts.reduce(function (a, p) { return a + p.pages.length; }, 0) + ' 页</span>' +
          (story.source === 'demo' ? '<span class="chip yellow">演示数据</span>' : '') +
        '</div>' +
        (story.note ? '<div class="notice" style="margin-top:12px">' + U.esc(story.note) + '</div>' : '') +
        '<div class="notice info" style="margin-top:12px">按顺序完成当前篇，才能解锁后续篇章。已读内容随时可以回看，但回看不再获得任何奖励。</div>' +
      '</div>' +
      rows +
      (splitTools ? '<div class="card soft"><div class="eyebrow">家长工具 · 历史故事分篇</div>' + splitTools +
        '<div class="tiny muted">拆分为上、下篇，每篇 14 页。已经读完的原有整集保持原样，不强制拆篇。</div></div>' : ''),
      { active: 'reading', title: story.title });

    U.$$('[data-split]').forEach(function (b) {
      b.onclick = function () {
        var part = D.partById(story, b.getAttribute('data-split'));
        BB.ui.confirm({
          title: '拆分为上、下篇？',
          message: '将《' + U.esc(part.title) + '》拆成上篇、下篇，每篇 14 页。该操作只改篇章结构，不改动正文内容。',
          okText: '确认拆分'
        }).then(function (ok) {
          if (!ok) return;
          var res = O.splitWholePart(story, part);
          if (!res.ok) BB.ui.toast(res.reason); else { BB.ui.toast('已拆分为上、下篇，各 14 页'); BB.router.dispatch(); }
        });
      };
    });
  }

  /* ---------------- 阅读器 ---------------- */
  function modeLabel(m) { return m === 'all' ? '全部显示' : (m === 'hide' ? '隐藏拼音' : '自动标注'); }

  function renderReader() {
    var story = R.story, part = R.part, ctx = R.ctx;
    var root = U.$('#reader-root');
    if (!root) return;
    var page = part.pages[R.pageIdx];
    var known = D.knownSet();
    var mode = S.get().settings.pinyinMode;
    var isRead = O.isPartRead(story, part);
    var selN = R.selected.size;

    if (R.finished) {
      root.innerHTML = '<div class="card center" style="padding:38px;max-width:680px;margin:0 auto">' +
        '<div style="width:130px;height:130px;margin:0 auto 8px" class="sprite-wrap bob">' + BB.sprites.svg(isRead ? 'yunduo' : 'xingzai') + '</div>' +
        '<h2 style="margin:8px 0">' + (R.reread ? '回看结束' : '这一篇读完啦') + '</h2>' +
        '<p class="muted">' + (R.reread ? '回看已读内容不再获得任何奖励。' : '获得 ' + R.stars + ' 颗星；按顺序完成本篇后，下一篇已解锁。') + '</p>' +
        '<div class="row" style="justify-content:center;margin-top:20px">' +
          (R.nextPart ? '<a class="btn btn-lg btn-primary" href="#/reading/' + encodeURIComponent(story.id) + '/' + encodeURIComponent(R.nextPart.id) + '">' + I('book', 20) + ' 读下一篇</a>' : '') +
          '<a class="btn btn-lg btn-soft" href="#/reading/' + encodeURIComponent(story.id) + '">返回篇章</a>' +
          (ctx.from === 'daily' ? '<a class="btn btn-lg btn-primary" href="#/daily/reading">' + I('right', 20) + ' 回到今日学习</a>' : '') +
        '</div></div>';
      return;
    }

    var segBtns = ['auto', 'all', 'hide'].map(function (m) {
      return '<button class="btn btn-sm ' + (mode === m ? 'btn-primary' : 'btn-soft') + '" data-mode="' + m + '">' + modeLabel(m) + '</button>';
    }).join('');

    var dots = part.pages.map(function (_, i) {
      return '<button class="page-dot ' + (i === R.pageIdx ? 'cur' : (i < R.pageIdx ? 'done' : '')) + '" data-page="' + i + '">' + (i + 1) + '</button>';
    }).join('');

    root.innerHTML =
      '<div class="reader-layout">' +
        '<div class="reader-main">' +
          '<div class="reader-top">' +
            '<a class="btn btn-icon btn-ghost" href="#/reading/' + encodeURIComponent(story.id) + '" aria-label="返回篇章">' + I('left', 18) + '</a>' +
            '<h3>《' + U.esc(story.title) + '》 · ' + U.esc(part.episode ? part.episode + ' · ' : '') + U.esc(part.title) + '</h3>' +
            '<span class="chip">第 ' + (R.pageIdx + 1) + ' / ' + part.pages.length + ' 页</span>' +
            (isRead ? '<span class="chip yellow">回看 · 无奖励</span>' : '') +
          '</div>' +
          figure(page, story.id + part.id + R.pageIdx) +
          '<div class="reader-text" id="reader-text">' + BB.pinyin.html(page.text, known, mode) + '</div>' +
          '<div class="reader-foot">' +
            '<div class="row tight">' +
              '<button class="btn btn-sm btn-soft" data-prev ' + (R.pageIdx === 0 ? 'disabled' : '') + '>' + I('left', 16) + ' 上一页</button>' +
              '<span class="small muted">' + (mode === 'auto' ? '题库外的字自动标拼音（橙色）' : (mode === 'all' ? '全部汉字显示拼音' : '拼音已隐藏')) + '</span>' +
            '</div>' +
            (R.pageIdx < part.pages.length - 1
              ? '<button class="btn btn-primary" data-next>' + I('right', 18) + ' 下一页</button>'
              : '<button class="btn btn-lg btn-accent" data-finish data-autofocus>' + I('check', 20) + (isRead ? '回看结束' : '读完了') + '</button>') +
          '</div>' +
        '</div>' +
        '<div class="reader-side">' +
          '<div class="card soft"><div class="eyebrow">拼音与朗读</div>' +
            '<div class="row tight" style="margin-bottom:10px">' + segBtns + '</div>' +
            '<button class="btn btn-sm btn-soft btn-block" data-readpage>' + I('volume', 16) + ' 朗读这一页</button>' +
            '<div class="tiny muted" style="margin-top:8px">点正文里的单字可以选中；选中多个字后一起加入生字表。</div>' +
          '</div>' +
          (selN ? '<div class="selection-bar"><span>已选 <strong>' + selN + '</strong> 个字</span>' +
            '<button class="btn btn-sm btn-soft" data-readsel>' + I('sound', 14) + ' 朗读选中</button>' +
            '<button class="btn btn-sm btn-accent" data-addsel>' + I('plus', 14) + ' 加入生字表</button>' +
            '<button class="btn btn-sm btn-ghost" data-clear>取消</button></div>' : '') +
          '<div class="card soft"><div class="eyebrow">本篇进度</div>' +
            '<div class="page-dots">' + dots + '</div>' +
            '<div class="tiny muted" style="margin-top:10px">按顺序完成当前篇才能解锁后续篇章。已读内容可随时回看，回看不再获得任何奖励。</div>' +
          '</div>' +
          (ctx.from === 'daily' ? '<div class="notice info">这一步是今日学习的「配套阅读」。读完后会回到今日学习流程，继续单字与词语复习。</div>' : '') +
        '</div>' +
      '</div>';

    /* 恢复已选中的字（重绘后保持圈选状态） */
    U.$$('#reader-text .rz', root).forEach(function (el) {
      if (R.selected.has(el.getAttribute('data-ch'))) el.classList.add('selected');
    });

    /* 事件 */
    U.$$('[data-mode]', root).forEach(function (b) {
      b.onclick = function () { S.update(function (s) { s.settings.pinyinMode = b.getAttribute('data-mode'); }); renderReader(); };
    });
    U.$('[data-readpage]', root).onclick = function () { BB.speech.speak(page.text); };
    var readSel = U.$('[data-readsel]', root);
    if (readSel) readSel.onclick = function () { BB.speech.speak(Array.from(R.selected).join('')); };
    var clear = U.$('[data-clear]', root);
    if (clear) clear.onclick = function () { R.selected.clear(); renderReader(); };
    var addSel = U.$('[data-addsel]', root);
    if (addSel) addSel.onclick = function () {
      var chars = Array.from(R.selected);
      S.update(function (s) {
        O.addUnknown(s, chars.map(function (ch) {
          return { text: ch, type: 'char', from: '阅读 · 《' + story.title + '》' + part.title + ' · 第' + (R.pageIdx + 1) + '页' };
        }));
      });
      BB.ui.toast('已把 ' + chars.length + ' 个字加入生字表');
      R.selected.clear(); renderReader();
    };

    U.$$('.rz', root).forEach(function (el) {
      el.onclick = function () {
        var ch = el.getAttribute('data-ch');
        if (R.selected.has(ch)) R.selected.delete(ch); else R.selected.add(ch);
        el.classList.toggle('selected');
        /* 只局部更新选择条，避免整页重绘打断阅读 */
        var bar = U.$('.selection-bar', root);
        var n = R.selected.size;
        if (!n) { if (bar) bar.remove(); renderReader(); return; }
        if (bar) {
          bar.querySelector('strong').textContent = n;
        } else {
          renderReader();
        }
      };
    });

    U.$$('[data-page]', root).forEach(function (b) {
      b.onclick = function () { R.pageIdx = Number(b.getAttribute('data-page')); R.selected.clear(); savePage(); renderReader(); };
    });
    var prev = U.$('[data-prev]', root); if (prev) prev.onclick = function () { if (R.pageIdx > 0) { R.pageIdx--; R.selected.clear(); savePage(); renderReader(); } };
    var next = U.$('[data-next]', root); if (next) next.onclick = function () { if (R.pageIdx < part.pages.length - 1) { R.pageIdx++; R.selected.clear(); savePage(); renderReader(); } };
    var fin = U.$('[data-finish]', root); if (fin) fin.onclick = doFinish;

    function savePage() {
      S.update(function (s) {
        var r = O.recOf(story.id);
        r.lastPartId = part.id; r.lastPage = R.pageIdx;
      });
    }
    function doFinish() {
      var res = O.completePart(story, part, ctx.from === 'daily' ? { dailyDate: U.parseDate(ctx.date), dailyStep: ctx.step || 'reading' } : {});
      R.reread = res.reread; R.stars = res.stars; R.finished = true;
      var idx = story.parts.findIndex(function (p) { return p.id === part.id; });
      var nxt = story.parts[idx + 1];
      R.nextPart = (nxt && O.isPartUnlocked(story, nxt)) ? nxt : null;
      renderReader();
      if (!res.reread) BB.ui.toast('读完这一篇，获得 ' + res.stars + ' 颗星');
    }
  }

  /* ---------------- 入口 ---------------- */
  BB.views.reading = function (ctx) {
    var storyId = ctx.params.storyId, partId = ctx.params.partId;
    if (!storyId) { renderLibrary(); return; }
    var story = D.storyById(storyId);
    if (!story) { renderLibrary(); return; }
    if (story.subtitleStatus === 'raw') {
      BB.app.render(headline('内容尚未校对', '', '/reading') +
        '<div class="notice danger">这份内容还是「原始识别 · 未校对」，不能作为正式正文。请到家长中心完成字幕校对后再阅读。</div>',
        { active: 'reading', title: '内容尚未校对' });
      return;
    }
    if (!partId) { renderStory(storyId); return; }
    var part = D.partById(story, partId);
    if (!part) { renderStory(storyId); return; }
    if (!O.isPartUnlocked(story, part)) {
      BB.app.render(headline('这一篇还没解锁', '', '/reading/' + encodeURIComponent(story.id)) +
        '<div class="notice warn">按顺序完成当前篇，才能解锁后续篇章。先读前一篇吧。</div>' +
        '<div class="center" style="margin-top:18px"><a class="btn btn-primary" href="#/reading/' + encodeURIComponent(story.id) + '">查看篇章顺序</a></div>',
        { active: 'reading', title: '未解锁' });
      return;
    }
    var rec = O.recOf(story.id);
    var startPage = (rec.lastPartId === part.id) ? U.clamp(rec.lastPage || 0, 0, part.pages.length - 1) : 0;
    R = {
      story: story, part: part, pageIdx: startPage, selected: new Set(), finished: false,
      reread: false, stars: 0, nextPart: null,
      ctx: {
        from: ctx.query.from || '',
        date: ctx.query.date || '',
        step: ctx.query.step || 'reading'
      }
    };
    /* 阅读器自带 reader-top（返回 + 标题 + 页码），不再额外渲染外层 headline，
       避免两层头部与两个返回按钮挤占正文空间。 */
    BB.app.render('<div id="reader-root"></div>', { active: 'reading', title: story.title });
    renderReader();
  };
})();
