/* 周一至周五 · 每日学习四步 */
(function () {
  var BB = (window.BB = window.BB || {});
  var U = BB.utils, S = BB.store, O = BB.ops, D = BB.data, I = BB.sprites.icon;

  var STEPS = ['new', 'reading', 'word', 'sentence'];
  /* 界面步骤名 -> 记录中的 steps 键名 */
  var STEP_KEY = { new: 'new', reading: 'reading', word: 'wordReview', sentence: 'sentenceReview' };
  function isDone(rec, s) { return !!(rec.steps && rec.steps[STEP_KEY[s]]); }
  var META = {
    new:      { n: 1, label: '认识新字', desc: '看大字、听读音、读词语和例句' },
    reading:  { n: 2, label: '配套阅读', desc: '读一个包含新字的完整篇章' },
    word:     { n: 3, label: '单字与词语复习', desc: '把不会的字词收进生字表' },
    sentence: { n: 4, label: '简单句子复习', desc: '读一读短短的句子' }
  };
  var local = { idx: 0, finished: false };

  function firstIncomplete(rec) {
    for (var i = 0; i < STEPS.length; i++) if (!isDone(rec, STEPS[i])) return STEPS[i];
    return 'done';
  }
  function stepBar(rec, current, allDone) {
    var fi = allDone ? 'done' : firstIncomplete(rec);
    var fiIdx = fi === 'done' ? 99 : STEPS.indexOf(fi);
    return '<div class="step-bar">' + STEPS.map(function (s, i) {
      var done = isDone(rec, s);
      var cls = done ? 'done' : (current === s ? 'active' : '');
      var canClick = done || allDone || i <= fiIdx;
      var inner = '<span class="n">' + (done ? '✓' : META[s].n) + '</span>' + META[s].label;
      return canClick
        ? '<a class="step-pill ' + cls + '" href="#/daily/' + s + '">' + inner + '</a>'
        : '<span class="step-pill ' + cls + '">' + inner + '</span>';
    }).join('') + '</div>';
  }
  function headline(title, sub) {
    return '<div class="section-head"><div><div class="eyebrow">今日探险 · ' + U.formatCN() + '</div><h2>' + title + '</h2>' +
      (sub ? '<div class="sub">' + sub + '</div>' : '') + '</div>' +
      '<a class="btn btn-sm btn-ghost" href="#/home">' + I('home', 16) + ' 回地图</a></div>';
  }
  /* 步骤页紧凑顶栏：步骤条与内层标题已说明当前步骤，这里只保留日期与回地图，
     避免「认识新字」在大标题 / 步骤条 / 内层小标题里重复出现、挤占垂直空间。 */
  function slimHead() {
    return '<div class="section-head slim-head"><div class="eyebrow">今日探险 · ' + U.formatCN() + '</div>' +
      '<a class="btn btn-sm btn-ghost" href="#/home">' + I('home', 16) + ' 回地图</a></div>';
  }
  function pinyinButton(py, text) {
    return '<button class="pinyin-btn" data-say="' + U.esc(text) + '">' + I('sound', 17) + U.esc(py || '听读音') + '</button>';
  }
  function sentenceHtml(text) {
    return '<div class="sentence-box">' + BB.pinyin.html(text, D.knownSet(), S.get().settings.pinyinMode) +
      '</div><div class="tiny muted" style="margin-top:6px">点句子里的字可以听读音；橙色拼音是题库外的字。</div>';
  }
  function bindSays(root) {
    U.$$('[data-say]', root).forEach(function (b) {
      b.onclick = function () { b.classList.add('speaking'); BB.speech.speak(b.getAttribute('data-say')); setTimeout(function () { b.classList.remove('speaking'); }, 700); };
    });
    U.$$('.rz', root).forEach(function (r) {
      r.onclick = function () { BB.speech.speak(r.getAttribute('data-ch')); };
    });
  }

  /* ---------------- 周末提示页 ---------------- */
  function renderWeekend() {
    var rec = S.get().weekends[U.weekKey(new Date())];
    BB.app.render(
      headline('周末是复习时间', '周一至周五学新字，周六、周日共用一套复习。'),
      '<div class="card center" style="padding:40px">' +
        '<div style="width:130px;height:130px;margin:0 auto 10px" class="sprite-wrap bob">' + BB.sprites.svg('yunduo') + '</div>' +
        '<h3 style="margin:8px 0">' + (rec && rec.completedAt ? '本周复习已经完成啦' : '一起来完成本周复习吧') + '</h3>' +
        '<p class="muted" style="max-width:520px;margin:0 auto 20px">周末不安排新字。复习覆盖本周全部新字与新词，进度会保存，周六没做完周日可以接着做。</p>' +
        '<a class="btn btn-lg btn-accent" href="#/review">' + I('review', 20) + (rec && rec.completedAt ? '再练一遍' : '去周末复习') + '</a>' +
      '</div>',
      { active: 'daily', title: '今日学习' }
    );
  }

  /* ---------------- 总览 ---------------- */
  function renderOverview(rec) {
    var done = STEPS.filter(function (s) { return isDone(rec, s); }).length;
    var fi = firstIncomplete(rec);
    var completed = !!rec.completedAt;
    var action = completed
      ? '<a class="btn btn-lg btn-soft" href="#/home">' + I('home', 20) + ' 回到探险地图</a>'
      : (fi === 'done'
          ? '<a class="btn btn-lg btn-primary" href="#/daily/done">' + I('check', 20) + ' 完成今日学习</a>'
          : '<a class="btn btn-lg btn-primary" href="#/daily/' + fi + '">' + I('play', 20) + (done ? '继续第 ' + (done + 1) + ' 步' : '开始今日学习') + '</a>');

    var stepsHtml = STEPS.map(function (s) {
      var d = isDone(rec, s);
      return '<div class="task-card" style="margin-bottom:10px"><div class="t-ico" style="background:' + (d ? 'var(--brand-soft)' : 'var(--surface-3)') + '">' +
        I(d ? 'check' : META[s].n === 2 ? 'book' : META[s].n === 3 ? 'list' : 'learn', 30) + '</div>' +
        '<div class="t-body"><h3>第 ' + META[s].n + ' 步 · ' + META[s].label + '</h3><p>' + META[s].desc + '</p></div>' +
        '<div class="t-side"><span class="chip ' + (d ? 'green' : '') + '">' + (d ? '已完成' : '待完成') + '</span></div></div>';
    }).join('');

    BB.app.render(
      headline('今日学习计划', '按顺序完成四步，才算完成今天的学习。') +
      '<div class="card" style="margin-bottom:18px">' +
        '<div class="spread"><div><strong>今天的新字</strong><div class="small muted">每天默认 ' + S.get().settings.dailyNewCount + ' 个，家长可在家长中心调整</div></div>' +
        '<span class="chip brand">' + done + ' / 4 步</span></div>' +
        '<div class="progress" style="margin-top:12px"><i style="width:' + (done / 4 * 100) + '%"></i></div>' +
        '<div class="char-grid" style="margin-top:16px">' +
          (rec.newChars.length ? rec.newChars.map(function (ch) {
            return '<div class="char-tile"><div class="c">' + U.esc(ch) + '</div><div class="p">' + U.esc(D.charPinyin(ch)) + '</div></div>';
          }).join('') : '<div class="tiny muted">还没有可学的新字，去家长中心导入题库吧。</div>') +
        '</div>' +
        '<div class="notice" style="margin-top:14px">只打开页面或中途退出 <strong>不计完成</strong>；必须走完四步并点击「完成今日学习」才会记录学习天数与新学汉字。点「继续」默认表示会读，明确点「不会」才进生字表。</div>' +
      '</div>' +
      stepsHtml +
      '<div class="row" style="margin-top:8px;justify-content:center">' + action + '</div>',
      { active: 'daily', title: '今日学习' }
    );
  }

  /* ---------------- 第 1 步：认识新字 ---------------- */
  function renderNew(rec, date, root) {
    var chars = rec.newChars;
    if (!chars.length) {
      root.innerHTML = BB.app.empty({
        title: '还没有新字可以学', sprite: 'beibei',
        text: '题库还没有导入，或者题库里的字都已经学过啦。本站不会虚构字卡，请先导入你自己的题库。',
        action: '<a class="btn btn-primary" href="#/parent/import">' + I('upload', 18) + ' 打开导入入口</a>'
      });
      return;
    }
    if (local.idx >= chars.length) local.idx = chars.length - 1;
    var ch = chars[local.idx], card = D.cardOf(ch);
    if (!card) { root.innerHTML = '<div class="notice warn">字卡数据缺失，请在家长中心检查题库。</div>'; return; }
    var words = card.words.map(function (w) {
      return '<div class="word-row"><div><div class="w-text">' + U.esc(w.text) + '</div>' +
        '<div class="w-py">' + U.esc(w.pinyin || BB.pinyin.line(w.text)) + '</div></div>' +
        '<div class="w-spacer"></div>' +
        '<button class="w-say" data-say="' + U.esc(w.sayAs || w.text) + '" aria-label="朗读 ' + U.esc(w.text) + '">' + I('sound', 17) + '</button></div>';
    }).join('') || '<div class="notice">这个字暂时没有合适的真实词语，不硬凑。</div>';
    var sents = (card.sentences || []).map(sentenceHtml).join('') || '<div class="notice">暂无例句。</div>';
    var readings = (card.readings || []).length > 1
      ? '<div class="row tight" style="margin-top:10px"><span class="tiny muted">多音字读音：</span>' + card.readings.map(function (r) { return '<span class="chip yellow">' + U.esc(r) + '</span>'; }).join('') + '</div>'
      : '';
    var sprite = BB.sprites.pick(ch);

    root.innerHTML =
      '<div class="section-head"><div><div class="eyebrow">第 1 步 · 认识新字（' + (local.idx + 1) + ' / ' + chars.length + '）</div>' +
        '<h2>认识「' + U.esc(ch) + '」</h2><div class="sub">点拼音听普通话读音；词语可以单独点小喇叭。</div></div></div>' +
      '<div class="char-stage">' +
        '<div class="char-hero">' +
          '<div class="big-char">' + U.esc(ch) + '</div>' +
          '<div class="big-pinyin">' + pinyinButton(card.pinyin, card.char) + '</div>' +
          readings +
          '<div class="partner-hint">' + BB.sprites.wrap(sprite, '', 'width:42px;height:42px') + '<span>学会后收下字灵「' + BB.sprites.nameOf(sprite) + '」</span></div>' +
        '</div>' +
        '<div class="card">' +
          '<div class="eyebrow">真实词语</div><div class="word-list" style="margin-bottom:16px">' + words + '</div>' +
          '<div class="eyebrow">简单例句</div>' + sents +
        '</div>' +
      '</div>' +
      '<div class="row step-actions" style="justify-content:center;margin-top:22px">' +
        (local.idx > 0 ? '<button class="btn btn-soft" data-prev>' + I('left', 18) + ' 上一个</button>' : '') +
        '<button class="btn btn-lg btn-primary" data-ok data-autofocus>' + I('check', 20) + ' 继续 · 会读</button>' +
        '<button class="btn btn-lg btn-soft" data-no>' + I('close', 18) + ' 不会，加入生字表</button>' +
      '</div>' +
      '<div class="notice center" style="margin-top:14px">「继续」默认表示会读；只有明确选择「不会」的字词才会进入生字表。</div>';

    bindSays(root);
    var prev = U.$('[data-prev]', root); if (prev) prev.onclick = function () { local.idx--; renderNew(rec, date, root); };
    U.$('[data-ok]', root).onclick = function () { answer(rec, date, ch, 'known'); };
    U.$('[data-no]', root).onclick = function () { answer(rec, date, ch, 'unknown'); };

    function answer(r, d, c, v) {
      O.markItem(d, { key: 'char:' + c, text: c, type: 'char' }, v);
      if (v === 'unknown') {
        S.update(function (s) {
          O.addUnknown(s, (D.wordsOf(c) || []).map(function (w) { return { text: w.text, type: 'word', from: '今日学习 · 认识新字' }; }));
        });
      }
      if (local.idx < chars.length - 1) { local.idx++; renderNew(r, d, root); }
      else { O.setStep(d, 'new', true); BB.router.go('/daily/reading'); }
    }
  }

  /* ---------------- 第 2 步：配套阅读 ---------------- */
  function renderReading(rec, date, root) {
    var k = U.dateKey(date);
    if (rec.steps && rec.steps.reading) {
      var rr = rec.recommendation;
      root.innerHTML = '<div class="card center" style="padding:40px">' +
        '<div style="width:110px;height:110px;margin:0 auto 10px" class="sprite-wrap bob">' + BB.sprites.svg('yaya') + '</div>' +
        '<h3>配套阅读已完成</h3><p class="muted">' + (rr && rr.kind === 'skip' ? '家长选择了暂时跳过，未计入阅读奖励。' : '读完了完整篇章，继续下一步吧。') + '</p>' +
        '<a class="btn btn-lg btn-primary" href="#/daily/word">' + I('right', 20) + ' 继续：单字与词语复习</a></div>';
      return;
    }
    var rcmd = rec.recommendation && rec.recommendation.kind !== 'none' ? rec.recommendation : O.recommendFor(rec.newChars);
    S.update(function (s) { if (s.days[k]) s.days[k].recommendation = rcmd; });

    if (rcmd.kind === 'none' || !rcmd.storyId) {
      root.innerHTML = '<div class="section-head"><div><div class="eyebrow">第 2 步 · 配套阅读</div><h2>今天读什么</h2></div></div>' +
        BB.app.empty({
          title: '故事库还是空的', sprite: 'paopao',
          text: '本站不会声称已导入任何故事。请到家长中心导入故事正文与配图；有视频时也请先提取并校对字幕。',
          action: '<a class="btn btn-primary" href="#/parent/import">' + I('upload', 18) + ' 去导入故事</a>'
        }) +
        '<div class="center" style="margin-top:16px"><button class="btn btn-soft" data-skip>暂时跳过阅读（家长确认）</button></div>' +
        '<div class="notice warn center" style="margin-top:10px">跳过不会获得阅读奖励，且会如实记录为「暂不阅读」。</div>';
      U.$('[data-skip]', root).onclick = function () {
        S.update(function (s) { s.days[k].recommendation = { kind: 'skip', reason: '家长暂时跳过' }; });
        O.setStep(date, 'reading', true); BB.router.go('/daily/word');
      };
      return;
    }

    var story = D.storyById(rcmd.storyId);
    var part = D.partById(story, rcmd.partId);
    if (!story || !part) { root.innerHTML = '<div class="notice warn">推荐的故事已不存在，请到家长中心检查。</div>'; return; }
    var isHistory = story.type === 'history' || rcmd.kind === 'history';
    var scene = part.pages[0] ? part.pages[0].scene : (story.theme || 'default');

    root.innerHTML = '<div class="section-head"><div><div class="eyebrow">第 2 步 · 配套阅读</div>' +
      '<h2>读一个完整篇章</h2><div class="sub">' + U.esc(rcmd.reason) + '</div></div></div>' +
      '<div class="story-card" style="max-width:640px;margin:0 auto">' +
        '<div class="story-cover">' + BB.sprites.scene(scene, story.id) + '</div>' +
        '<div class="story-body">' +
          '<div class="story-meta">' +
            '<span class="tag" style="background:var(--brand-soft);color:var(--brand-dark)">' + (isHistory ? '历史类拓展阅读' : '匹配今日新字') + '</span>' +
            '<span class="tag">完整篇章 · ' + part.pages.length + ' 页</span>' +
            '<span class="tag">' + U.esc(part.episode || '') + (part.episode ? ' · ' : '') + U.esc(part.title) + '</span>' +
          '</div>' +
          '<h3>《' + U.esc(story.title) + '》</h3>' +
          '<div class="desc">' + U.esc(story.summary || '优先推荐包含当天新字的完整故事或连贯篇章，不截取含生字的孤立句子。') + '</div>' +
          '<div class="notice info">' + U.esc(rcmd.reason) + (rcmd.hits ? '（命中 ' + rcmd.hits + ' 个新字）' : '') + '</div>' +
          '<button class="btn btn-lg btn-primary btn-block" data-start data-autofocus>' + I('book', 20) + ' 开始配套阅读</button>' +
        '</div>' +
      '</div>' +
      '<div class="notice center" style="margin-top:16px">阅读中可以点单字、选中多个字加入生字表；题库外的字会自动标拼音。示意图统一标注为原创绘制。</div>';

    U.$('[data-start]', root).onclick = function () {
      S.update(function (s) { if (s.days[k]) s.days[k].pendingReading = { storyId: story.id, partId: part.id }; });
      BB.router.go('/reading/' + encodeURIComponent(story.id) + '/' + encodeURIComponent(part.id) +
        '?from=daily&date=' + k + '&step=reading');
    };
  }

  /* ---------------- 第 3 步：单字与词语复习 ---------------- */
  function wordItems(rec) {
    var out = [], seen = {};
    rec.newChars.forEach(function (ch) {
      var key = 'char:' + ch;
      if (!seen[key]) { seen[key] = 1; out.push({ key: key, text: ch, type: 'char', pinyin: D.charPinyin(ch), label: '单字认读' }); }
      D.wordsOf(ch).forEach(function (w) {
        var k2 = 'word:' + w.text;
        if (seen[k2]) return; seen[k2] = 1;
        out.push({ key: k2, text: w.text, type: 'word', pinyin: w.pinyin, sayAs: w.sayAs, label: '词语认读' });
      });
    });
    return out;
  }

  function renderWord(rec, date, root) {
    var items = wordItems(rec);
    if (!items.length) {
      root.innerHTML = '<div class="notice">今天没有可复习的字词。</div>' +
        '<div class="center" style="margin-top:16px"><button class="btn btn-primary" data-next>继续下一步</button></div>';
      U.$('[data-next]', root).onclick = function () { O.setStep(date, 'wordReview', true); BB.router.go('/daily/sentence'); };
      return;
    }
    if (local.idx >= items.length) local.idx = items.length - 1;
    var it = items[local.idx];
    root.innerHTML = '<div class="section-head"><div><div class="eyebrow">第 3 步 · 单字与词语复习（' + (local.idx + 1) + ' / ' + items.length + '）</div>' +
      '<h2>' + it.label + '</h2><div class="sub">会读就继续，不会的字词会进生字表。</div></div></div>' +
      '<div class="quiz-card" style="max-width:620px;margin:0 auto">' +
        '<div class="q-label">' + it.label + '</div>' +
        '<div class="q-main' + (it.type === 'word' ? ' small' : '') + '">' + U.esc(it.text) + '</div>' +
        '<div class="q-py">' + pinyinButton(it.pinyin, it.sayAs || it.text) + '</div>' +
        '<div class="row" style="justify-content:center">' +
          '<button class="btn btn-lg btn-primary" data-ok data-autofocus>' + I('check', 20) + ' 会读</button>' +
          '<button class="btn btn-lg btn-soft" data-no>' + I('close', 18) + ' 不会</button>' +
        '</div>' +
      '</div>';
    bindSays(root);
    function go(v) {
      O.markItem(date, it, v);
      if (local.idx < items.length - 1) { local.idx++; renderWord(rec, date, root); }
      else { O.setStep(date, 'wordReview', true); BB.router.go('/daily/sentence'); }
    }
    U.$('[data-ok]', root).onclick = function () { go('known'); };
    U.$('[data-no]', root).onclick = function () { go('unknown'); };
  }

  /* ---------------- 第 4 步：简单句子复习 ---------------- */
  function sentenceItems(rec) {
    var out = [], seen = {};
    rec.newChars.forEach(function (ch) {
      D.sentencesOf(ch).forEach(function (t) { if (!seen[t]) { seen[t] = 1; out.push({ key: 'sentence:' + t, text: t, type: 'sentence' }); } });
    });
    return out.slice(0, 8);
  }

  function renderSentence(rec, date, root) {
    var items = sentenceItems(rec);
    if (!items.length) {
      root.innerHTML = '<div class="notice">题库里暂时没有例句，可在家长中心为字卡补充。</div><div id="daily-finish"></div>';
      renderFinish(rec, date, U.$('#daily-finish', root));
      return;
    }
    if (local.finished) { renderFinish(rec, date, root); return; }
    if (local.idx >= items.length) { local.finished = true; renderFinish(rec, date, root); return; }
    var it = items[local.idx];
    root.innerHTML = '<div class="section-head"><div><div class="eyebrow">第 4 步 · 简单句子复习（' + (local.idx + 1) + ' / ' + items.length + '）</div>' +
      '<h2>读一读句子</h2><div class="sub">例句优先使用题库内汉字；题库外的字会自动标拼音。</div></div></div>' +
      '<div class="card" style="max-width:680px;margin:0 auto">' + sentenceHtml(it.text) +
      '<div class="row" style="justify-content:center;margin-top:20px">' +
        '<button class="btn btn-soft" data-sayall>' + I('sound', 18) + ' 朗读整句</button>' +
        '<button class="btn btn-lg btn-primary" data-ok data-autofocus>' + I('check', 20) + ' 会读</button>' +
        '<button class="btn btn-lg btn-soft" data-no>' + I('close', 18) + ' 不会</button>' +
      '</div></div>';
    bindSays(root);
    U.$('[data-sayall]', root).onclick = function () { BB.speech.speak(it.text); };
    function go(v) {
      O.markItem(date, it, v);
      if (local.idx < items.length - 1) { local.idx++; renderSentence(rec, date, root); }
      else { local.finished = true; renderFinish(rec, date, root); }
    }
    U.$('[data-ok]', root).onclick = function () { go('known'); };
    U.$('[data-no]', root).onclick = function () { go('unknown'); };
  }

  function renderFinish(rec, date, root) {
    root.innerHTML = '<div class="card center" style="padding:38px;max-width:640px;margin:0 auto">' +
      '<div style="width:120px;height:120px;margin:0 auto 8px" class="sprite-wrap bob">' + BB.sprites.svg('xingzai') + '</div>' +
      '<h2 style="margin:8px 0">四步都走完啦</h2>' +
      '<p class="muted">现在点击「完成今日学习」，才会记录完成天数、本站新学汉字并发放奖励。</p>' +
      '<div class="notice" style="margin:14px 0">只打开页面或中途退出不计完成；必须由此处明确完成。</div>' +
      '<button class="btn btn-lg btn-accent" data-finish data-autofocus>' + I('trophy', 20) + ' 完成今日学习</button></div>';
    U.$('[data-finish]', root).onclick = function () {
      O.setStep(date, 'sentenceReview', true);
      BB.router.go('/daily/done');
    };
  }

  /* ---------------- 完成 ---------------- */
  function renderDone(date) {
    var res = O.completeDay(date);
    var st = O.stats();
    var rec = S.get().days[U.dateKey(date)];
    var newChars = res ? res.newChars : (rec ? rec.newChars : []);
    var partners = newChars.map(function (ch) {
      var sid = BB.sprites.pick(ch);
      return '<div class="partner-card"><div class="sprite-wrap" style="width:76px;height:76px;margin:0 auto">' + BB.sprites.svg(sid) + '</div>' +
        '<div class="pc">' + U.esc(ch) + '</div><div class="pn">' + BB.sprites.nameOf(sid) + '</div></div>';
    }).join('');

    BB.app.render(
      headline('今日学习完成', '完成天数 +1，等级只按本站新学字数增长。') +
      '<div class="card center" style="padding:36px">' +
        '<div style="width:130px;height:130px;margin:0 auto 8px" class="sprite-wrap bob">' + BB.sprites.svg('beibei') + '</div>' +
        '<h2 style="margin:8px 0">' + (res && res.already ? '今天已经完成过啦' : '做得好，探险家！') + '</h2>' +
        '<p class="muted">' + (res && res.already ? '重复打开不会再次发放奖励。' : '本次记录：完成学习天数 +1，新增识字 ' + newChars.length + ' 个，获得 ' + (res ? res.stars : 0) + ' 颗星。') + '</p>' +
        '<div class="row tight" style="justify-content:center;margin:14px 0">' +
          '<span class="chip brand">Lv.' + st.level + '</span>' +
          '<span class="chip yellow">' + I('star', 14) + ' ' + st.stars + ' 颗星</span>' +
          '<span class="chip">累计已认识 ' + st.cumulative + ' 字</span>' +
        '</div>' +
        (partners ? '<div class="eyebrow" style="margin-top:14px">本次收下的字灵伙伴</div><div class="grid g4" style="margin-top:8px">' + partners + '</div>' : '') +
        '<div class="row" style="justify-content:center;margin-top:22px">' +
          '<a class="btn btn-lg btn-primary" href="#/home">' + I('home', 20) + ' 回到探险地图</a>' +
          '<a class="btn btn-lg btn-soft" href="#/unknown">' + I('list', 20) + ' 看看生字表</a>' +
        '</div>' +
      '</div>',
      { active: 'daily', title: '今日学习完成' }
    );
  }

  /* ---------------- 入口 ---------------- */
  BB.views.daily = function (ctx) {
    local = { idx: 0, finished: false };
    var now = new Date();
    if (U.isWeekend(now)) { renderWeekend(); return; }
    var rec = O.ensureDay(now);
    var step = ctx.params.step || 'overview';
    var allDone = STEPS.every(function (s) { return isDone(rec, s); });
    var fi = allDone ? 'done' : firstIncomplete(rec);
    var fiIdx = fi === 'done' ? 99 : STEPS.indexOf(fi);

    if (step === 'done') { renderDone(now); return; }
    if (step !== 'overview') {
      var idx = STEPS.indexOf(step);
      if (idx < 0) { BB.router.go('/daily', true); return; }
      if (!allDone && idx > fiIdx) { BB.router.go('/daily/' + fi, true); return; }
    }
    if (step === 'overview') { renderOverview(rec); return; }

    var shell = slimHead() + stepBar(rec, step, allDone) +
      '<div id="daily-body"></div>';
    BB.app.render(shell, { active: 'daily', title: '今日学习 · ' + META[step].label });
    var root = U.$('#daily-body');
    if (step === 'new') renderNew(rec, now, root);
    else if (step === 'reading') renderReading(rec, now, root);
    else if (step === 'word') renderWord(rec, now, root);
    else if (step === 'sentence') renderSentence(rec, now, root);
  };
})();
