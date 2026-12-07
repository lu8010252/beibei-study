/* 周末复习：周六、周日共用一套；进度保存；只发一次任务奖励 */
(function () {
  var BB = (window.BB = window.BB || {});
  var U = BB.utils, S = BB.store, O = BB.ops, D = BB.data, I = BB.sprites.icon;

  var PH = { 1: '单字认读', 2: '词语认读', 3: '选择正确词语组合', 4: '短句选词填空' };
  var pmode = { active: false, idx: 0, answers: {}, done: false };
  var qState = { unknown: {}, chosen: null, answered: false };

  function pinyinBtn(py, text) {
    return '<button class="pinyin-btn" data-say="' + U.esc(text) + '">' + I('sound', 17) + U.esc(py || '听读音') + '</button>';
  }
  function bindSays(root) {
    U.$$('[data-say]', root).forEach(function (b) {
      b.onclick = function (e) { e.stopPropagation(); BB.speech.speak(b.getAttribute('data-say')); };
    });
  }
  function headline() {
    return '<div class="section-head"><div><div class="eyebrow">周末复习 · ' + U.weekLabel() + '</div>' +
      '<h2>本周探险复习</h2><div class="sub">单字认读 → 词语认读 → 选择正确词语组合 → 短句选词填空</div></div>' +
      '<a class="btn btn-sm btn-ghost" href="#/home">' + I('home', 16) + ' 回地图</a></div>';
  }

  /* ---------- 工作日提示 ---------- */
  function renderWeekday() {
    var info = O.weekInfo(new Date());
    BB.app.render(headline() +
      '<div class="card center" style="padding:40px">' +
        '<div style="width:130px;height:130px;margin:0 auto 10px" class="sprite-wrap bob">' + BB.sprites.svg('xingzai') + '</div>' +
        '<h3 style="margin:8px 0">周末复习将在周六开放</h3>' +
        '<p class="muted" style="max-width:540px;margin:0 auto 18px">周一至周五学新字，周六和周日共用同一套复习。这套复习会覆盖本周全部新字与新词，题量约 30 题，按实际内容调整。</p>' +
        '<div class="row tight" style="justify-content:center;margin-bottom:20px">' +
          '<span class="chip brand">本周新字 ' + info.chars.length + ' 个</span>' +
          '<span class="chip">本周新词 ' + info.words.length + ' 个</span>' +
          '<span class="chip">题目约 ' + O.REVIEW_TARGET + ' 题</span>' +
        '</div>' +
        '<a class="btn btn-lg btn-primary" href="#/daily">' + I('learn', 20) + ' 回到今日学习</a>' +
      '</div>', { active: 'review', title: '周末复习' });
  }

  /* ---------- 已完成页 ---------- */
  function renderDone(rec) {
    var unknownWords = {};
    Object.keys(rec.answers || {}).forEach(function (id) {
      (rec.answers[id].unknown || []).forEach(function (w) { unknownWords[w] = 1; });
    });
    var list = Object.keys(unknownWords);
    BB.app.render(headline() +
      '<div class="card center" style="padding:38px">' +
        '<div style="width:130px;height:130px;margin:0 auto 8px" class="sprite-wrap bob">' + BB.sprites.svg('beibei') + '</div>' +
        '<h2 style="margin:8px 0">本周复习已完成</h2>' +
        '<p class="muted">' + (U.isWeekend(new Date()) ? (new Date().getDay() === 0 ? '周日显示已完成：周六做完，周日就完成了。' : '周六完成啦，周日会显示已完成。') : '这是上周的复习记录。') + '</p>' +
        '<div class="row tight" style="justify-content:center;margin:14px 0">' +
          '<span class="chip brand">' + rec.questions.length + ' 题</span>' +
          '<span class="chip yellow">' + I('star', 14) + ' 任务奖励已发放（整个周末仅一次）</span>' +
          '<span class="chip">完成于 ' + U.esc(String(rec.completedAt).slice(0, 10)) + '</span>' +
        '</div>' +
        (list.length ? '<div class="notice warn" style="text-align:left;margin:14px 0"><strong>这批复习里标过「不会」的词（已进入生字表）：</strong><br>' + list.map(U.esc).join('、') + '</div>' : '<div class="notice info">整批复习没有标「不会」，很棒。</div>') +
        '<div class="notice">可以再练一遍，但整个周末只发放一次任务奖励；再练不会重复发奖。</div>' +
        '<div class="row" style="justify-content:center;margin-top:20px">' +
          '<a class="btn btn-lg btn-soft" href="#/review?practice=1">' + I('refresh', 20) + ' 再练一遍（练习模式）</a>' +
          '<a class="btn btn-lg btn-primary" href="#/home">' + I('home', 20) + ' 回到地图</a>' +
        '</div>' +
      '</div>', { active: 'review', title: '周末复习已完成' });
  }

  /* ---------- 空内容页 ---------- */
  function renderEmpty(rec) {
    BB.app.render(headline() +
      BB.app.empty({
        title: '本周没有可复习的新字', sprite: 'paopao',
        text: '站点不会虚构学习记录。只有周一至周五实际安排过的新字与新词，才会进入周末复习。请先导入题库并完成每日学习。',
        action: '<a class="btn btn-primary" href="#/parent/import">' + I('upload', 18) + ' 检查题库导入</a> <a class="btn btn-soft" href="#/home">回地图</a>'
      }), { active: 'review', title: '周末复习' });
  }

  /* ---------- 出题 ---------- */
  function unknownToggle(word, on) {
    return '<button class="mini-unknown ' + (on ? 'on' : '') + '" data-unknown="' + U.esc(word) + '" ' +
      'title="把这个词单独标记为不会" aria-label="标记 ' + U.esc(word) + ' 不会">' + (on ? '!' : '?') + '</button>';
  }
  function optionHtml(word, idx) {
    var on = !!qState.unknown[word];
    return '<button class="option ' + (qState.chosen === word ? 'chosen' : '') + '" data-opt="' + U.esc(word) + '">' +
      U.esc(word) + unknownToggle(word, on) + '</button>';
  }
  function wordChip(word, py, sayAs) {
    var on = !!qState.unknown[word];
    return '<div class="option" style="display:flex;align-items:center;justify-content:center;gap:12px">' +
      '<span>' + U.esc(word) + '</span>' +
      '<button class="w-say" data-say="' + U.esc(sayAs || word) + '" aria-label="朗读">' + I('sound', 17) + '</button>' +
      '<span class="w-py tiny">' + U.esc(py || '') + '</span>' +
      unknownToggle(word, on) + '</div>';
  }

  function phaseBar(cur) {
    return '<div class="step-bar">' + [1, 2, 3, 4].map(function (p) {
      var cls = p === cur ? 'active' : (p < cur ? 'done' : '');
      return '<span class="step-pill ' + cls + '"><span class="n">' + (p < cur ? '✓' : p) + '</span>' + PH[p] + '</span>';
    }).join('') + '</div>';
  }

  function renderQuestion(rec, key, root) {
    var questions = rec.questions;
    var idx = pmode.active ? pmode.idx : rec.index;
    if (idx >= questions.length) { finish(rec, key); return; }
    var q = questions[idx];
    var total = questions.length;
    var answered = Object.keys(rec.answers || {}).length;

    /* 恢复本题草稿（中途退出也能续上） */
    qState = { unknown: {}, chosen: null, answered: false };
    var draft = (!pmode.active && rec.draft && rec.draft.qid === q.id) ? rec.draft : null;
    var savedAns = rec.answers && rec.answers[q.id];
    var src = draft ? (draft.unknown || []) : (savedAns ? (savedAns.unknown || []) : []);
    src.forEach(function (w) { qState.unknown[w] = 1; });

    var body = '';
    if (q.phase === 1) {
      body = '<div class="quiz-card" style="max-width:600px;margin:0 auto">' +
        '<div class="q-label">第 1 关 · 单字认读</div>' +
        '<div class="q-main">' + U.esc(q.main) + '</div>' +
        '<div class="q-py"><button class="btn btn-sm btn-soft" data-reveal>' + I('sound', 16) + ' 听一听 / 看拼音</button>' +
          '<span id="py-reveal" class="muted small" hidden>' + U.esc(q.pinyin) + '</span></div>' +
        '<div class="row" style="justify-content:center">' +
          '<button class="btn btn-lg btn-primary" data-next data-autofocus>' + I('check', 20) + ' 认识，下一题</button>' +
          '<button class="btn btn-lg btn-soft" data-nochar>' + I('close', 18) + ' 不认识</button>' +
        '</div></div>' +
        '<div class="notice center" style="margin-top:14px">点「认识」默认会读；明确点「不认识」才会把字收进生字表。</div>';
    } else if (q.phase === 2) {
      body = '<div class="quiz-card" style="max-width:720px;margin:0 auto">' +
        '<div class="q-label">第 2 关 · 词语认读</div>' +
        '<h3 style="margin:10px 0 18px">' + q.title + '</h3>' +
        '<div class="options">' + q.wordMeta.map(function (w) { return wordChip(w.text, w.pinyin, w.sayAs); }).join('') + '</div>' +
        '<button class="btn btn-lg btn-primary" data-next data-autofocus>' + I('check', 20) + ' 都认识，下一题</button>' +
        '</div>' +
        '<div class="notice center" style="margin-top:14px">一题里的每个词都能单独点「?」标记不会，互不影响。</div>';
    } else if (q.phase === 3) {
      body = '<div class="quiz-card" style="max-width:720px;margin:0 auto">' +
        '<div class="q-label">第 3 关 · 选择正确词语组合</div>' +
        '<h3 style="margin:10px 0 6px">' + U.esc(q.title) + '</h3>' +
        '<div class="q-py">' + U.esc(q.pinyin || '') + '</div>' +
        '<div class="options">' + q.options.map(optionHtml).join('') + '</div>' +
        '<div id="q-feedback"></div>' +
        '<button class="btn btn-lg btn-primary" data-next data-autofocus>' + I('right', 20) + ' 下一题</button>' +
        '</div>' +
        '<div class="notice center" style="margin-top:14px">每个选项词都能单独标记不会；选错也没关系，可以继续。</div>';
    } else {
      body = '<div class="quiz-card" style="max-width:720px;margin:0 auto">' +
        '<div class="q-label">第 4 关 · 短句选词填空</div>' +
        '<h3 style="margin:10px 0 6px">' + U.esc(q.title) + '</h3>' +
        '<div class="fill-sentence">' + U.esc(q.before) + '<span class="blank">？</span>' + U.esc(q.after) + '</div>' +
        '<div class="options">' + q.options.map(optionHtml).join('') + '</div>' +
        '<div id="q-feedback"></div>' +
        '<button class="btn btn-lg btn-primary" data-next data-autofocus>' + I('right', 20) + ' 下一题</button>' +
        '</div>' +
        '<div class="notice center" style="margin-top:14px">先选词填空，不认识的词也可以单独标记不会。</div>';
    }

    root.innerHTML =
      '<div class="spread" style="margin-bottom:14px">' +
        '<div class="row tight"><span class="chip ' + (pmode.active ? 'purple' : 'brand') + '">' + (pmode.active ? '练习模式 · 无奖励' : '正式复习') + '</span>' +
        '<span class="chip">第 ' + (idx + 1) + ' / ' + total + ' 题</span>' +
        '<span class="chip">本周新字 ' + rec.chars.length + ' · 新词 ' + rec.words.length + '</span></div>' +
        '<span class="small muted">题量按实际内容自动调整（目标约 ' + rec.target + ' 题）</span>' +
      '</div>' +
      '<div class="progress" style="margin-bottom:18px"><i style="width:' + Math.round((pmode.active ? pmode.idx : answered) / total * 100) + '%"></i></div>' +
      phaseBar(q.phase) + body +
      (pmode.active ? '<div class="center" style="margin-top:18px"><a class="btn btn-sm btn-ghost" href="#/review">退出练习，返回正式复习</a></div>' : '');

    bindSays(root);
    var reveal = U.$('[data-reveal]', root);
    if (reveal) reveal.onclick = function () {
      U.$('#py-reveal', root).hidden = false;
      BB.speech.speak(q.main);
    };

    /* 词语级「不会」标记：独立、可撤销，中途状态写入草稿 */
    U.$$('[data-unknown]', root).forEach(function (b) {
      b.onclick = function (e) {
        e.stopPropagation();
        var w = b.getAttribute('data-unknown');
        if (qState.unknown[w]) delete qState.unknown[w]; else qState.unknown[w] = 1;
        b.classList.toggle('on'); b.textContent = qState.unknown[w] ? '!' : '?';
        if (!pmode.active) S.update(function (s) { s.weekends[key].draft = { qid: q.id, unknown: Object.keys(qState.unknown) }; });
      };
    });

    /* 选项选择 */
    U.$$('[data-opt]', root).forEach(function (b) {
      b.onclick = function (e) {
        if (e.target.closest('[data-unknown]')) return;
        qState.chosen = b.getAttribute('data-opt');
        qState.answered = true;
        U.$$('[data-opt]', root).forEach(function (x) {
          x.classList.remove('chosen', 'correct', 'wrong');
          if (x.getAttribute('data-opt') === q.answer) x.classList.add('correct');
          else if (x.getAttribute('data-opt') === qState.chosen) x.classList.add('wrong');
        });
        var fb = U.$('#q-feedback', root);
        if (fb) fb.innerHTML = '<div class="notice ' + (qState.chosen === q.answer ? 'info' : 'warn') + '">' +
          (qState.chosen === q.answer ? '选对啦！' : '正确答案是「' + U.esc(q.answer) + '」，记住它就好。') + '</div>';
      };
    });

    var noChar = U.$('[data-nochar]', root);
    if (noChar) noChar.onclick = function () {
      qState.unknown[q.main] = 1;
      BB.ui.toast('「' + q.main + '」已加入生字表');
      commit(rec, key, q, idx, true);
    };

    U.$('[data-next]', root).onclick = function () { commit(rec, key, q, idx, false); };

    function commit(r, k, q, i, skipRest) {
      var unknown = Object.keys(qState.unknown);
      if (pmode.active) {
        pmode.answers[q.id] = { unknown: unknown, chosen: qState.chosen, correct: qState.chosen === q.answer };
        pmode.idx = i + 1;
        if (pmode.idx >= r.questions.length) { pmode.done = true; finishPractice(r); return; }
        renderQuestion(r, k, root);
        return;
      }
      S.update(function (s) {
        var w = s.weekends[k];
        w.answers[q.id] = { unknown: unknown, chosen: qState.chosen, correct: qState.chosen === q.answer, done: true };
        w.index = i + 1;
        w.draft = null;
        O.addUnknown(s, unknown.map(function (t) { return { text: t, type: Array.from(t).length === 1 ? 'char' : 'word', from: '周末复习 · ' + k }; }));
      });
      if (i + 1 >= r.questions.length) { finish(r, k); return; }
      renderQuestion(S.get().weekends[k], k, root);
    }
  }

  function finishPractice(rec) {
    BB.app.render(headline() +
      '<div class="card center" style="padding:38px">' +
        '<div style="width:120px;height:120px;margin:0 auto 8px" class="sprite-wrap bob">' + BB.sprites.svg('yunduo') + '</div>' +
        '<h2>练习完成</h2><p class="muted">这是练习模式，没有发放任务奖励（整个周末只发一次）。</p>' +
        '<div class="row" style="justify-content:center;margin-top:18px"><a class="btn btn-lg btn-primary" href="#/review">返回复习</a></div>' +
      '</div>', { active: 'review', title: '练习完成' });
  }

  function finish(rec, key) {
    if (pmode.active) { finishPractice(rec); return; }
    var res = O.completeWeekend(key);
    rec = S.get().weekends[key];
    renderDone(rec);
    if (res && res.first) BB.ui.toast('周末复习完成！获得 ' + res.stars + ' 颗星（本周末仅一次）');
  }

  /* ---------- 入口 ---------- */
  BB.views.review = function (ctx) {
    var now = new Date();
    if (!U.isWeekend(now)) { renderWeekday(); return; }
    var rec = O.ensureWeekend(now);
    var key = rec.weekKey;

    pmode = {
      active: ctx.query.practice === '1', idx: 0, answers: {}, done: false
    };

    if (!pmode.active && rec.completedAt) { renderDone(rec); return; }
    if (!rec.questions.length) { renderEmpty(rec); return; }

    var shell = headline() +
      '<div class="notice info" style="margin-bottom:18px">整个周六、周日 <strong>共用这一套复习</strong>（' + rec.questions.length + ' 题）。' +
      '进度随时保存：周六没做完，周日接着做；周六做完，周日显示已完成。再练一遍不会重复发奖。</div>' +
      '<div id="review-body"></div>';
    BB.app.render(shell, { active: 'review', title: '周末复习' });
    renderQuestion(rec, key, U.$('#review-body'));
  };
})();
