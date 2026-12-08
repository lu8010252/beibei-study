/* 领域逻辑：学习计划、统计、等级、奖励、生字表、阅读进度、周末出题、篇章拆分 */
(function () {
  var BB = (window.BB = window.BB || {});
  var U = BB.utils;
  var D = BB.data;
  var S = BB.store;
  var LEVEL_STEP = 5;      // 每 5 个本站新学字升 1 级
  var REVIEW_TARGET = 30;  // 周末复习目标题量（按实际内容调整）

  function st() { return S.get(); }

  /* ---------- 统计 ---------- */
  function stats() {
    var s = st();
    var learned = Object.keys(s.learnedHere);
    var baseline = U.uniq(s.baselineKnown);
    var cumulative = U.uniq(baseline.concat(learned)).length;
    var completedDays = Object.keys(s.days).filter(function (k) { return s.days[k].completedAt; }).length;
    var wd = U.weekDates(new Date());
    var weekKeys = wd.map(U.dateKey);
    var weekLearned = learned.filter(function (ch) { return weekKeys.indexOf(s.learnedHere[ch].at) >= 0; }).length;
    var weekGoal = Number(s.settings.dailyNewCount || 2) * 5;
    return {
      bankCount: D.bankCharCount(),
      baselineCount: baseline.length,
      siteNew: learned.length,
      cumulative: cumulative,
      completedDays: completedDays,
      weekGoal: weekGoal,
      weekLearned: weekLearned,
      level: 1 + Math.floor(learned.length / LEVEL_STEP),
      levelMod: learned.length % LEVEL_STEP,
      levelStep: LEVEL_STEP,
      stars: s.rewards.stars,
      partners: s.partners.length,
      unknown: s.unknown.length,
      bankImported: s.bank.source !== 'none' && s.bank.volumes.length > 0,
      storiesCount: s.stories.length
    };
  }

  /* ---------- 奖励 ---------- */
  function reward(s, amount, reason) {
    s.rewards.stars += amount;
    s.rewards.log.unshift({ at: U.now(), amount: amount, reason: reason });
    if (s.rewards.log.length > 200) s.rewards.log.length = 200;
  }

  /* ---------- 生字表 ---------- */
  function addUnknown(s, items) {
    var added = 0;
    (items || []).forEach(function (it) {
      var text = String(it.text || '').trim();
      if (!text) return;
      var type = it.type || (Array.from(text).length === 1 ? 'char' : 'word');
      var key = type + ':' + text;
      var exist = s.unknown.find(function (u) { return (u.type + ':' + u.text) === key; });
      if (exist) { exist.hits = (exist.hits || 1) + 1; exist.lastAt = U.now(); return; }
      s.unknown.unshift({
        id: U.uid(), text: text, type: type,
        pinyin: it.pinyin || (D.charPinyin(text) || BB.pinyin.line(text)),
        from: it.from || '学习', addedAt: U.now(), lastAt: U.now(), hits: 1
      });
      added++;
    });
    return added;
  }
  function removeUnknown(s, id) {
    var i = s.unknown.findIndex(function (u) { return u.id === id; });
    if (i >= 0) s.unknown.splice(i, 1);
  }

  /* ---------- 每日学习 ---------- */
  function dayKey(d) { return U.dateKey(d); }

  /* 题库指纹：整体替换 / 清空 / 重新导入都会让 importedAt 或册数字卡数变化。
     当天的计划带上这个指纹，题库一换就能立刻发现并重排，不会被旧计划卡住。 */
  function bankSig(s) {
    var b = (s && s.bank) || {};
    var vols = b.volumes || [], cards = 0;
    vols.forEach(function (v) { cards += (v.cards || []).length; });
    return String(b.importedAt || '') + '|' + vols.length + '|' + cards;
  }

  function planChars(s, keep) {
    var known = new Set(U.uniq(s.baselineKnown.concat(Object.keys(s.learnedHere))));
    var n = U.clamp(Number(s.settings.dailyNewCount) || 2, 1, 8);
    var out = [];
    /* keep：已经排进当天且孩子可能已经看过的字，优先保留，避免调大数量时顺序全乱 */
    (keep || []).forEach(function (ch) {
      if (out.length < n && !known.has(ch) && out.indexOf(ch) < 0) out.push(ch);
    });
    D.allCards().forEach(function (x) {
      if (out.length >= n) return;
      var ch = x.card.char;
      if (known.has(ch) || out.indexOf(ch) >= 0) return;
      out.push(ch);
    });
    return out;
  }

  /* 当天是否已经动过（看过卡片 / 打过标记 / 勾过步骤） */
  function dayStarted(rec) {
    if (!rec) return false;
    if (Object.keys(rec.marks || {}).length) return true;
    return ['new', 'reading', 'wordReview', 'sentenceReview'].some(function (x) {
      return !!(rec.steps && rec.steps[x]);
    });
  }

  function ensureDay(date) {
    var s = st();
    date = date || new Date();
    var k = dayKey(date);
    var n = U.clamp(Number(s.settings.dailyNewCount) || 2, 1, 8);
    var sig = bankSig(s);
    if (!s.days[k]) {
      s.days[k] = {
        date: k, newChars: planChars(s), planCount: n, bankSig: sig,
        steps: { new: false, reading: false, wordReview: false, sentenceReview: false },
        marks: {}, recommendation: null, completedAt: '', reward: 0
      };
      S.save();
      return s.days[k];
    }

    var rec = s.days[k];
    if (rec.completedAt) {
      /* 历史日子不改内容，只记下当前题库指纹，避免以后误重排 */
      if (rec.bankSig !== sig) { rec.bankSig = sig; S.save(); }
      return rec;
    }

    var bankChanged = rec.bankSig !== sig;
    var hasChars = rec.newChars && rec.newChars.length;
    var need = bankChanged || (rec.planCount !== n) || !hasChars;

    if (!need) return rec;

    if (bankChanged) {
      /* 题库整体更换 / 清空：今天的计划按新题库重排，配套阅读也重新挑，
         同名字的标记（会读 / 不会）自动保留，其他字卡的旧标记丢掉避免错乱 */
      rec.newChars = planChars(s);
      rec.planCount = n;
      rec.bankSig = sig;
      rec.recommendation = null;
      var inPlan = {};
      rec.newChars.forEach(function (ch) { inPlan['char:' + ch] = 1; });
      Object.keys(rec.marks || {}).forEach(function (key) {
        if (key.indexOf('char:') === 0 && !inPlan[key]) delete rec.marks[key];
      });
      S.save();
      return rec;
    }

    if (!hasChars) {
      /* 题库是当天后来才导入 / 之前没有计划：直接按当前设置生成 */
      rec.newChars = planChars(s);
    } else if (!dayStarted(rec)) {
      /* 还没开始学：家长改了每日字数就按新数量重排，今天的首页 / 学习立刻跟着变 */
      rec.newChars = planChars(s);
    } else if (n > rec.newChars.length) {
      /* 已经开始学了又调大：保留已学的字，只补足差额 */
      rec.newChars = planChars(s, rec.newChars);
    }
    /* 调小且已开始：保留原有字，不丢孩子已看过的记录（改动只影响之后的日子） */
    rec.planCount = n;
    rec.bankSig = sig;
    S.save();
    return rec;
  }

  /* 统一标记一个条目（单字 / 词语 / 句子），「不会」时写入生字表 */
  function markItem(date, item, value) {
    S.update(function (s) {
      var k = dayKey(date || new Date());
      if (!s.days[k]) ensureDay(date);
      var rec = s.days[k];
      rec.marks = rec.marks || {};
      rec.marks[item.key] = value;
      if (value === 'unknown') {
        addUnknown(s, [{
          text: item.text,
          type: item.type || (Array.from(item.text).length === 1 ? 'char' : 'word'),
          from: '今日学习 · ' + k
        }]);
      }
    });
  }

  function setMark(date, key, value) {
    var text = key.indexOf(':') >= 0 ? key.slice(key.indexOf(':') + 1) : key;
    return markItem(date, { key: key, text: text, type: Array.from(text).length === 1 ? 'char' : 'word' }, value);
  }

  function setStep(date, step, value) {
    S.update(function (s) {
      var k = dayKey(date || new Date());
      if (!s.days[k]) ensureDay(date);
      s.days[k].steps = s.days[k].steps || {};
      s.days[k].steps[step] = !!value;
    });
  }

  function completeDay(date) {
    var s = st();
    date = date || new Date();
    var k = dayKey(date), rec = s.days[k];
    if (!rec) return null;
    var all = ['new', 'reading', 'wordReview', 'sentenceReview'].every(function (x) { return rec.steps && rec.steps[x]; });
    if (!all) return null;
    if (rec.completedAt) return { already: true, rec: rec };

    var gained = 0, newChars = [];
    S.update(function (s) {
      rec = s.days[k];
      rec.newChars.forEach(function (ch) {
        if (rec.marks && rec.marks['char:' + ch] === 'unknown') return; // 明确「不会」→生字表，不计新学
        if (s.baselineKnown.indexOf(ch) >= 0) return;                   // 基础已认识，不计入升级
        if (s.learnedHere[ch]) return;
        s.learnedHere[ch] = { at: k, volumeId: (D.cardOf(ch) || {}).volumeId || '' };
        newChars.push(ch);
        s.partners.push({ char: ch, spriteId: BB.sprites.pick(ch), at: k });
        gained++;
      });
      rec.completedAt = U.now();
      var stars = 5 + gained;
      rec.reward = stars;
      reward(s, stars, '完成 ' + k + ' 的每日学习');
      var before = 1 + Math.floor((Object.keys(s.learnedHere).length - gained) / LEVEL_STEP);
      var after = 1 + Math.floor(Object.keys(s.learnedHere).length / LEVEL_STEP);
      if (after > before) { reward(s, (after - before) * 5, '升到 ' + after + ' 级'); stars += (after - before) * 5; }
      rec.reward = stars;
    });
    return { already: false, newChars: newChars, gained: gained, stars: rec.reward, level: stats().level };
  }

  /* ---------- 阅读进度 ---------- */
  function recOf(storyId) {
    var s = st();
    if (!s.reading[storyId]) s.reading[storyId] = { completedParts: [], rewardedParts: [], lastPartId: '', lastPage: 0 };
    return s.reading[storyId];
  }
  function isPartRead(story, part) { return recOf(story.id).completedParts.indexOf(part.id) >= 0; }
  function isPartUnlocked(story, part) {
    var idx = story.parts.findIndex(function (p) { return p.id === part.id; });
    if (idx <= 0) return true;
    return isPartRead(story, story.parts[idx - 1]);
  }
  function nextPart(story) {
    for (var i = 0; i < story.parts.length; i++) {
      if (!isPartRead(story, story.parts[i])) return story.parts[i];
    }
    return story.parts[0];
  }

  function completePart(story, part, ctx) {
    ctx = ctx || {};
    var s = st(), reread = isPartRead(story, part);
    var stars = 0;
    S.update(function (s) {
      var r = recOf(story.id);
      if (!reread) {
        r.completedParts.push(part.id);
        r.rewardedParts.push(part.id);
        stars = 3;
        reward(s, stars, '读完《' + story.title + '》· ' + part.title);
      }
      r.lastPartId = part.id;
      r.lastPage = Math.max(0, part.pages.length - 1);
      /* 来自「配套阅读」：标记当天步骤完成 */
      if (ctx.dailyDate && ctx.dailyStep) {
        var k = dayKey(ctx.dailyDate), rec = s.days[k];
        if (rec) { rec.steps = rec.steps || {}; rec.steps[ctx.dailyStep] = true; rec.pendingReading = null; }
      }
    });
    return { reread: reread, stars: stars };
  }

  /* ---------- 配套阅读推荐 ---------- */
  /* 优先：包含当天新字的完整篇章；无匹配：历史类拓展阅读。绝不截取孤立句子。 */
  function recommendFor(chars) {
    var s = st();
    chars = U.uniq(chars || []);
    var hits = [];
    s.stories.forEach(function (story) {
      var lessonChars = Array.isArray(story.lessonChars) ? story.lessonChars : null;
      story.parts.forEach(function (part) {
        var n = D.partHitCount(part, chars);
        if (n <= 0) return;
        /* 合订本里每篇故事都对应教材某一课：本课新字命中越多，越该今天读 */
        var ln = 0;
        if (lessonChars) lessonChars.forEach(function (c) { if (chars.indexOf(c) >= 0) ln++; });
        hits.push({ story: story, part: part, n: n, ln: ln, read: isPartRead(story, part), unlocked: isPartUnlocked(story, part) });
      });
    });
    /* 排序：本课命中 > 没读过 > 命中更多；同分保持教材顺序 */
    hits.sort(function (a, b) {
      if (b.ln !== a.ln) return b.ln - a.ln;
      if (a.read !== b.read) return (a.read ? 1 : 0) - (b.read ? 1 : 0);
      if (b.n !== a.n) return b.n - a.n;
      return 0;
    });
    if (hits.length) {
      var best = hits[0];
      var why = best.ln ? '这是本课（第' + best.story.lesson + '课）的配套故事' : ('包含今天的新字（' + best.n + '/' + chars.length + '）');
      if (best.unlocked) {
        return { storyId: best.story.id, partId: best.part.id, kind: 'match', hits: best.n, reason: why + '，读完整篇章' };
      }
      // 命中篇章未解锁 → 顺着该故事顺序读当前可读篇章
      var p = nextPart(best.story);
      return { storyId: best.story.id, partId: p.id, kind: 'match', hits: best.n, reason: why + '，按顺序先读《' + p.title + '》' };
    }
    // 无匹配 → 历史类拓展阅读
    var hist = s.stories.find(function (x) { return x.type === 'history'; });
    if (hist) {
      var hp = nextPart(hist);
      return { storyId: hist.id, partId: hp.id, kind: 'history', hits: 0, reason: '今天没有匹配新字的故事，安排历史类拓展阅读' };
    }
    var any = s.stories[0];
    if (any) return { storyId: any.id, partId: nextPart(any).id, kind: 'history', hits: 0, reason: '今天没有匹配新字的故事，安排拓展阅读' };
    return { storyId: '', partId: '', kind: 'none', hits: 0, reason: '故事库还是空的，去家长中心导入故事' };
  }

  /* ---------- 周末复习 ---------- */
  function weekInfo(d) {
    d = d || new Date();
    var key = U.weekKey(d);
    var ds = U.weekDates(d).slice(0, 5);
    var s = st();
    var chars = [];
    ds.forEach(function (day) {
      var rec = s.days[U.dateKey(day)];
      if (rec && rec.newChars) chars = chars.concat(rec.newChars);
    });
    chars = U.uniq(chars);
    var words = [], wseen = {};
    chars.forEach(function (ch) {
      D.wordsOf(ch).forEach(function (w) { if (!wseen[w.text]) { wseen[w.text] = 1; words.push(w); } });
    });
    return { key: key, dates: ds, chars: chars, words: words, label: U.weekLabel(d) };
  }

  function sentencesPool(chars) {
    var out = [], seen = {};
    chars.forEach(function (ch) {
      D.sentencesOf(ch).forEach(function (t) { if (!seen[t]) { seen[t] = 1; out.push({ text: t, char: ch }); } });
    });
    return out;
  }

  /* 去声调：听音题里读音相同的字 / 词不能当干扰项，否则听到的音分不出是哪个 */
  function plainPy(py) {
    return String(py || '').toLowerCase()
      .replace(/[āáǎà]/g, 'a').replace(/[ōóǒò]/g, 'o').replace(/[ēéěè]/g, 'e')
      .replace(/[īíǐì]/g, 'i').replace(/[ūúǔù]/g, 'u').replace(/[ǖǘǚǜü]/g, 'v')
      .replace(/[^a-z]/g, '');
  }
  /* pool 里可以是字符串（汉字）或 {text, pinyin}（词语）；排除答案本身与同音项 */
  function pickDistractors(pool, keepText, keepPy, n, seed) {
    var bad = pool.filter(function (x) {
      var t = typeof x === 'string' ? x : x.text;
      var py = (typeof x === 'string' || x.pinyin == null) ? D.charPinyin(t) : x.pinyin;
      return t !== keepText && plainPy(py) !== keepPy;
    });
    return U.shuffle(bad, seed).slice(0, n).map(function (x) { return typeof x === 'string' ? x : x.text; });
  }

  function buildReview(d) {
    var info = weekInfo(d);
    var seed = 'review-' + info.key;
    var qs = [], n = 0;
    function q(o) { o.id = 'q' + (++n); qs.push(o); return o; }

    /* 阶段 1 · 听音选字（客观题）：播放读音，从 4 个字里选出听到的那个。
       题库太小凑不出干扰项时 options 留空，前端自动降级为自评式「认识 / 不认识」。 */
    var charPool = U.uniq(info.chars.concat(D.bankChars()));
    var p1 = info.chars.length > 20 ? U.shuffle(info.chars, seed + '-p1').slice(0, 20) : info.chars.slice();
    p1.forEach(function (ch, i1) {
      var py = D.charPinyin(ch);
      var opts = U.shuffle(U.uniq([ch].concat(pickDistractors(charPool, ch, plainPy(py), 3, seed + '-d1-' + i1))), seed + '-o1-' + i1);
      q({
        phase: 1, type: 'listen-char', answer: ch, pinyin: py,
        options: opts.length >= 2 ? opts : [],
        words: [ch], title: '听一听，选出你听到的字'
      });
    });

    /* 阶段 2 · 听词选词（客观题）：播放词语读音，从 4 个词里选出听到的那个 */
    var wordPool = [], wseen = {};
    info.words.forEach(function (x) { if (!wseen[x.text]) { wseen[x.text] = 1; wordPool.push(x); } });
    D.allWords().forEach(function (x) { if (!wseen[x.text]) { wseen[x.text] = 1; wordPool.push(x); } });
    var p2 = U.shuffle(info.words.slice(), seed + '-p2').slice(0, Math.min(info.words.length, 8));
    p2.forEach(function (w, i2) {
      var py = w.pinyin || BB.pinyin.line(w.text);
      var opts = U.shuffle(U.uniq([w.text].concat(pickDistractors(wordPool, w.text, plainPy(py), 3, seed + '-d2-' + i2))), seed + '-o2-' + i2);
      q({
        phase: 2, type: 'listen-word', answer: w.text, pinyin: py,
        options: opts.length >= 2 ? opts : [],
        words: [w.text], title: '听一听，选出你听到的词'
      });
    });

    /* 阶段 3 · 选择正确词语组合（该字没有词语时不硬凑，跳过这一题） */
    var p3chars = U.shuffle(info.chars, seed + '-p3').slice(0, 6);
    var allWordTexts = info.words.map(function (x) { return x.text; });
    p3chars.forEach(function (ch, idx) {
      var own = info.words.filter(function (x) { return x.char === ch && x.text.indexOf(ch) >= 0 && x.text !== ch; });
      if (!own.length) return;
      var correct = own[0].text;
      var distract = U.shuffle(allWordTexts.filter(function (t) { return t.indexOf(ch) < 0 && t !== correct; }), seed + '-d3-' + idx).slice(0, 3);
      var opts = U.shuffle(U.uniq([correct].concat(distract)), seed + '-o3-' + idx);
      if (opts.length < 2) return;
      q({ phase: 3, type: 'choose', main: ch, pinyin: D.charPinyin(ch), answer: correct, options: opts, words: opts, title: '哪个词里有「' + ch + '」？' });
    });

    /* 阶段 4 · 短句填空：优先填词语；句子不含本周词语时退回填本周的字，
       绝不用「句子开头两个字」之类的片段冒充词语。 */
    var pool = U.shuffle(sentencesPool(info.chars), seed + '-p4').slice(0, 8);
    pool.forEach(function (sen, idx) {
      var candidates = info.words.filter(function (x) { return x.text.length >= 2 && sen.text.indexOf(x.text) >= 0; });
      candidates.sort(function (a, b) { return b.text.length - a.text.length; });
      var target = candidates[0];
      var correct = target ? target.text : '';
      if (!correct) {
        correct = Array.from(sen.text).filter(function (c) { return info.chars.indexOf(c) >= 0; })[0] || '';
      }
      if (!correct) return;
      var isChar = target ? false : true;
      var parts = sen.text.split(correct);
      var src = isChar ? charPool : info.words;
      var distract = pickDistractors(src, correct, plainPy(isChar ? D.charPinyin(correct) : (target.pinyin || BB.pinyin.line(correct))), 2, seed + '-d4-' + idx);
      var opts = U.shuffle(U.uniq([correct].concat(distract)), seed + '-o4-' + idx);
      if (opts.length < 2) return;
      q({
        phase: 4, type: 'fill', before: parts[0] || '', after: parts.slice(1).join(correct), answer: correct,
        options: opts, words: opts, fillKind: isChar ? 'char' : 'word',
        title: isChar ? '选一个字填进句子' : '选一个词填进句子'
      });
    });

    /* 题量在每关生成时已限量：认字 ≤20 + 认词 ≤8 + 组词 6 + 填空 ≤8，最多 42 题。
       默认每天 3 字（本周 15 字）时是 15 + 8 + 6 + 8 = 37 题。 */

    return { weekKey: info.key, label: info.label, chars: info.chars, words: info.words.map(function (x) { return x.text; }), questions: qs, target: REVIEW_TARGET };
  }

  function ensureWeekend(d) {
    d = d || new Date();
    var s = st(), key = U.weekKey(d), sig = bankSig(s);
    var rec = s.weekends[key];
    if (!rec) {
      var built = buildReview(d);
      s.weekends[key] = {
        weekKey: key, label: built.label, questions: built.questions,
        chars: built.chars, words: built.words, target: built.target,
        answers: {}, index: 0, completedAt: '', rewardClaimed: false,
        practiceRuns: 0, createdAt: U.now(), bankSig: sig
      };
      S.save();
      return s.weekends[key];
    }
    /* 题库换了：还没做过的这套复习按新题库重出题；做过的保持原样 */
    if (rec.bankSig !== sig) {
      if (!rec.completedAt && !Object.keys(rec.answers || {}).length) {
        var rebuilt = buildReview(d);
        rec.label = rebuilt.label; rec.questions = rebuilt.questions;
        rec.chars = rebuilt.chars; rec.words = rebuilt.words; rec.target = rebuilt.target;
        rec.index = 0;
      }
      rec.bankSig = sig;
      S.save();
    }
    return rec;
  }

  /* 复习成绩单：只统计有标准答案的客观题；自评题与「标了不会」的字词单独列出。
     老版本复习记录里没有 correct 字段，objTotal 为 0 时前端显示「无客观题成绩」，不会算成 0 分。 */
  function reviewReport(rec) {
    if (!rec) return null;
    var qs = rec.questions || [], ans = rec.answers || {};
    var byPhase = {};
    var obj = 0, right = 0, wrong = 0, wrongList = [], unknown = [], seenW = {}, seenU = {};
    qs.forEach(function (q) {
      var a = ans[q.id];
      if (!a || !a.done) return;
      var isObj = !!(q.answer && q.options && q.options.length);
      if (isObj) {
        obj++;
        var cell = byPhase[q.phase] || (byPhase[q.phase] = { obj: 0, right: 0 });
        cell.obj++;
        if (a.correct) { right++; cell.right++; }
        else {
          wrong++;
          if (!seenW[q.answer]) {
            seenW[q.answer] = 1;
            wrongList.push({ text: q.answer, pinyin: q.pinyin || '', phase: q.phase });
          }
        }
      }
      (a.unknown || []).forEach(function (t) {
        if (!seenU[t]) { seenU[t] = 1; unknown.push(t); }
      });
    });
    var acc = obj ? Math.round(right / obj * 100) : null;
    return {
      weekKey: rec.weekKey, label: rec.label || '', completed: !!rec.completedAt,
      total: qs.length, answered: Object.keys(ans).length,
      objTotal: obj, right: right, wrong: wrong, acc: acc,
      grade: acc == null ? '' : (acc === 100 ? '全对' : acc >= 85 ? '掌握良好' : acc >= 65 ? '基本掌握' : '需要再练'),
      wrongList: wrongList, unknown: unknown, byPhase: byPhase
    };
  }

  function completeWeekend(key) {
    var s = st(), rec = s.weekends[key];
    if (!rec) return null;
    var first = !rec.completedAt;
    var stars = 0;
    S.update(function (s) {
      rec = s.weekends[key];
      if (!rec.completedAt) {
        rec.completedAt = U.now();
        stars = 10;
        if (!rec.rewardClaimed) { reward(s, stars, '完成 ' + key + ' 周末复习'); rec.rewardClaimed = true; }
      }
    });
    return { first: first, stars: stars };
  }

  /* ---------- 历史故事：整集拆分为上下篇（每篇 14 页） */
  function splitToN(pages, n) {
    var segs = [];
    pages.forEach(function (p) {
      String(p.text || '').split(/(?<=[。！？!?；;])/).forEach(function (s) {
        s = s.trim(); if (s) segs.push(s);
      });
    });
    if (!segs.length) segs = ['（本页暂无正文）'];
    // 句子不足时，按逗号/顿号再切；仍不足则按字数切
    if (segs.length < n) {
      var more = [];
      segs.forEach(function (s) { s.split(/(?<=[，,、])/).forEach(function (x) { if (x.trim()) more.push(x.trim()); }); });
      segs = more.length >= n ? more : segs;
    }
    if (segs.length < n) {
      var expanded = [];
      segs.forEach(function (s) {
        var need = Math.max(1, Math.ceil(n / Math.max(1, segs.length)));
        var size = Math.max(1, Math.ceil(Array.from(s).length / need));
        var chars = Array.from(s);
        for (var i = 0; i < chars.length; i += size) { var t = chars.slice(i, i + size).join(''); if (t) expanded.push(t); }
      });
      segs = expanded;
    }
    var out = [], per = Math.ceil(segs.length / n);
    var imgs = pages.filter(function (p) { return p.image; });
    for (var i = 0; i < n; i++) {
      var text = segs.slice(i * per, (i + 1) * per).join('') || segs[Math.min(i, segs.length - 1)];
      var src = pages[Math.min(pages.length - 1, Math.floor(i * pages.length / n))] || {};
      var img = imgs.length ? imgs[i % imgs.length] : null;
      out.push({
        id: U.uid(), text: text,
        image: img ? img.image : (src.image || ''),
        scene: src.scene || 'history',
        imageKind: (img ? img.image : src.image) ? 'provided' : 'generated',
        caption: (img ? img.image : src.image) ? (img ? img.caption : src.caption) || '配图（用户提供）' : '示意图 · 原创绘制'
      });
    }
    return out;
  }

  function splitWholePart(story, part) {
    if (isPartRead(story, part)) return { ok: false, reason: '这一集已经读完，按规则保持原样，不强制拆篇' };
    if (story.parts.length > 1 && part.pages.length < 2) return { ok: false, reason: '内容不足，无法拆篇' };
    var pages = splitToN(part.pages, 28);
    var upper = { id: U.uid(), episode: part.episode || story.title, title: '上篇', pages: pages.slice(0, 14) };
    var lower = { id: U.uid(), episode: part.episode || story.title, title: '下篇', pages: pages.slice(14, 28) };
    S.update(function (s) {
      var t = s.stories.find(function (x) { return x.id === story.id; });
      if (!t) return;
      var i = t.parts.findIndex(function (p) { return p.id === part.id; });
      if (i < 0) return;
      t.parts.splice(i, 1, upper, lower);
    });
    return { ok: true, upper: upper, lower: lower };
  }

  BB.ops = {
    LEVEL_STEP: LEVEL_STEP,
    REVIEW_TARGET: REVIEW_TARGET,
    stats: stats,
    reward: reward,
    addUnknown: addUnknown,
    removeUnknown: removeUnknown,
    ensureDay: ensureDay,
    dayKey: dayKey,
    setMark: setMark,
    markItem: markItem,
    setStep: setStep,
    completeDay: completeDay,
    recOf: recOf,
    isPartRead: isPartRead,
    isPartUnlocked: isPartUnlocked,
    nextPart: nextPart,
    completePart: completePart,
    recommendFor: recommendFor,
    weekInfo: weekInfo,
    buildReview: buildReview,
    ensureWeekend: ensureWeekend,
    completeWeekend: completeWeekend,
    reviewReport: reviewReport,
    splitWholePart: splitWholePart,
    splitToN: splitToN
  };
})();
