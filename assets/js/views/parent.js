/* 家长中心：导入、字卡校正、故事管理、视频字幕校对、设置、数据、帮助 */
(function () {
  var BB = (window.BB = window.BB || {});
  var U = BB.utils, S = BB.store, O = BB.ops, D = BB.data, I = BB.sprites.icon;

  var TABS = [
    { id: 'overview', label: '总览', icon: 'home' },
    { id: 'import',   label: '导入入口', icon: 'upload' },
    { id: 'bank',     label: '题库与字卡', icon: 'archive' },
    { id: 'stories',  label: '故事管理', icon: 'book' },
    { id: 'subtitle', label: '视频字幕校对', icon: 'film' },
    { id: 'settings', label: '学习设置', icon: 'settings' },
    { id: 'voice',    label: '朗读设置', icon: 'sound' },
    { id: 'sync',     label: '多设备同步', icon: 'globe' },
    { id: 'subjects', label: '学科扩展位', icon: 'lock' },
    { id: 'data',     label: '数据备份', icon: 'save' },
    { id: 'help',     label: '规则与帮助', icon: 'help' }
  ];

  function tabsHtml(cur) {
    return '<div class="tabs">' + TABS.map(function (t) {
      return '<a class="tab ' + (cur === t.id ? 'active' : '') + '" href="#/parent/' + t.id + '">' + I(t.icon, 16) + ' ' + t.label + '</a>';
    }).join('') + '</div>';
  }
  function head() {
    return '<div class="section-head"><div><div class="eyebrow">家长中心</div><h2>内容与管理</h2>' +
      '<div class="sub">题库、故事、视频字幕都需要你导入；本站不会虚构或声称已导入任何内容。</div></div>' +
      '<a class="btn btn-sm btn-ghost" href="#/home">' + I('home', 16) + ' 回地图</a></div>';
  }
  function importStatus() {
    var s = S.get();
    if (s.bank.source === 'none' || !s.bank.volumes.length) return '<span class="chip red">题库：未导入</span>';
    if (s.bank.source === 'demo') return '<span class="chip yellow">题库：演示数据（非正式题库）</span>';
    if (s.bank.source === 'starter') return '<span class="chip green">题库：内置起步字库 · 原创整理 · 去重 ' + D.bankCharCount() + ' 字</span>';
    return '<span class="chip green">题库：已导入 ' + s.bank.volumes.length + ' 册 · 去重 ' + D.bankCharCount() + ' 字</span>';
  }
  function attachFile(inputId, textareaId) {
    var f = U.$(inputId), t = U.$(textareaId);
    if (!f || !t) return;
    f.onchange = function () {
      if (!f.files || !f.files[0]) return;
      U.readFile(f.files[0]).then(function (txt) { t.value = txt; BB.ui.toast('已读入文件，检查后点击导入按钮'); })
        .catch(function () { BB.ui.toast('文件读取失败'); });
    };
  }

  /* 一键清空题库：只删字卡，不动故事 / 生字表 / 已学记录与等级 */
  function clearBank() {
    var s = S.get();
    var vols = (s.bank.volumes || []).length;
    if (!vols) { BB.ui.toast('题库已经是空的'); return; }
    var count = D.bankCharCount();
    BB.ui.confirm({
      title: '一键清空题库？',
      message: '将删除当前 <strong>' + vols + ' 册 · 去重 ' + count + ' 字</strong>的全部字卡，今天还没完成的新字计划会一起清空。' +
        '故事、生字表、已学记录与等级不会删除；清空后可以立即导入新题库。',
      danger: true, okText: '清空题库'
    }).then(function (ok) {
      if (!ok) return;
      S.update(function (s) { s.bank = { volumes: [], source: 'none', importedAt: '' }; });
      D.invalidate();
      BB.ui.toast('题库已清空，可以导入新题库了');
      BB.router.dispatch();
    });
  }

  /* ================= 总览 ================= */
  function viewOverview() {
    var st = O.stats();
    return '<div class="grid g2">' +
      '<div class="card"><div class="eyebrow">当前状态</div>' +
        '<div class="row tight" style="margin:10px 0 14px">' + importStatus() +
          '<span class="chip">故事 ' + st.storiesCount + ' 篇</span>' +
          '<span class="chip">生字表 ' + st.unknown + ' 条</span></div>' +
        '<div class="notice">基础识字量（题库去重）：<strong>' + (st.bankImported ? st.bankCount + ' 字' : '— 尚未导入') + '</strong>。该数字由导入题库实时计算，没有写死。</div>' +
      '</div>' +
      '<div class="card"><div class="eyebrow">常用操作</div>' +
        '<div class="row" style="margin-top:12px">' +
          '<a class="btn btn-primary" href="#/parent/import">' + I('upload', 18) + ' 导入内容</a>' +
          '<a class="btn btn-soft" href="#/parent/bank">' + I('edit', 18) + ' 校正字卡</a>' +
          '<a class="btn btn-soft" href="#/parent/settings">' + I('settings', 18) + ' 学习设置</a>' +
          '<a class="btn btn-soft" href="#/parent/sync">' + I('globe', 18) + ' 多设备同步</a>' +
          '<a class="btn btn-soft" href="#/parent/subtitle">' + I('film', 18) + ' 字幕校对</a>' +
        '</div></div>' +
      '</div>' +
      '<div class="card soft" style="margin-top:16px"><div class="eyebrow">一开始就走对的流程</div>' +
        '<div class="notice info" style="margin-top:10px">① 导入题库（册 / 字卡）→ ② 导入故事正文与配图（可含历史类）→ ③ 如有视频，先提取并校对字幕再生成阅读材料 → ④ 在学习设置里调整每天新字数、勾选基础已认识汉字 → ⑤ 回到首页开始学习。</div>' +
        '<div class="tiny muted">未导入的题库、故事或视频，界面会显示明确的导入入口，绝不会显示成「已导入」。</div>' +
      '</div>' +
      reviewPanel();
  }

  /* ================= 本周复习成绩 ================= */
  function reviewPanel() {
    var s = S.get();
    var wk = U.weekKey(new Date());
    var rec = s.weekends[wk];
    var out = '<div class="card" style="margin-top:16px"><div class="spread">' +
      '<div class="eyebrow">本周复习成绩（' + U.esc(wk) + '）</div>' +
      '<a class="btn btn-sm btn-ghost" href="#/review">' + I('target', 16) + ' 打开复习</a></div>';

    if (!rec) {
      out += '<div class="notice" style="margin-top:10px">本周还没有生成复习。周一至周五学完新字后，周末打开「周末复习」会按本周全部新字新词自动出题。</div></div>';
    } else {
      var rep = O.reviewReport(rec);
      out += '<div class="row tight" style="margin:10px 0">' +
        (rec.completedAt ? '<span class="chip green">已完成</span>' : (rep.answered ? '<span class="chip yellow">进行中 ' + rep.answered + '/' + rep.total + '</span>' : '<span class="chip">未开始</span>')) +
        '<span class="chip">' + rep.total + ' 题</span>' +
        '<span class="chip">新字 ' + (rec.chars || []).length + ' · 新词 ' + (rec.words || []).length + '</span>' +
        (rep.acc == null ? '' : '<span class="chip brand">正确率 ' + rep.acc + '%</span>') +
        '</div>';

      if (rep.objTotal) {
        var phaseName = { 1: '听音选字', 2: '听词选词', 3: '选词语', 4: '选词填空' };
        out += '<div class="row tight" style="margin-bottom:8px">' + [1, 2, 3, 4].filter(function (p) {
          return rep.byPhase[p] && rep.byPhase[p].obj;
        }).map(function (p) {
          var c = rep.byPhase[p], pct = Math.round(c.right / c.obj * 100);
          return '<span class="chip ' + (pct >= 85 ? 'green' : (pct >= 65 ? 'yellow' : 'red')) + '">' + phaseName[p] + ' ' + c.right + '/' + c.obj + '</span>';
        }).join('') + '</div>' +
          '<div class="progress thin"><i style="width:' + rep.acc + '%"></i></div>' +
          '<div class="small" style="margin-top:8px">客观题答对 <strong>' + rep.right + ' / ' + rep.objTotal + '</strong> 题，评级：<strong>' + U.esc(rep.grade) + '</strong></div>' +
          (rep.wrongList.length
            ? '<div class="notice warn" style="margin-top:12px;text-align:left"><strong>答错的字词：</strong>' +
                rep.wrongList.map(function (w) { return U.esc(w.text); }).join('、') + '</div>'
            : '<div class="notice info" style="margin-top:12px;text-align:left">客观题没有答错。</div>');
      } else {
        out += '<div class="notice" style="margin-top:10px">这套复习是老版本记录，没有客观题成绩；下一次复习开始会记录正确率。</div>';
      }

      if (rep.unknown.length) {
        out += '<div class="notice" style="margin-top:10px;text-align:left">孩子主动标了「不会」的 ' + rep.unknown.length + ' 个字词（已进生字表）：' +
          rep.unknown.map(U.esc).join('、') + '</div>';
      }
      out += '</div>';
    }

    /* 最近几周趋势：家长能看出是进步还是原地打转 */
    var keys = Object.keys(s.weekends || {}).sort().reverse().slice(0, 8);
    if (keys.length) {
      out += '<div class="card" style="margin-top:16px"><div class="eyebrow">最近 ' + keys.length + ' 周复习记录</div>' +
        '<div style="margin-top:8px">' + keys.map(function (k) {
          var r = s.weekends[k], p = O.reviewReport(r);
          var st = r.completedAt ? '已完成' : (p.answered ? '进行中' : '未开始');
          return '<div class="spread small" style="padding:8px 0;border-bottom:1px solid var(--line)">' +
            '<span><strong>' + U.esc(k) + '</strong> · ' + p.total + ' 题 · ' + st + '</span>' +
            '<span>' + (p.acc == null ? '<span class="muted">无客观题</span>' : '<strong>' + p.acc + '%</strong>（' + p.right + '/' + p.objTotal + '）') + '</span></div>';
        }).join('') + '</div>' +
        '<div class="tiny muted" style="margin-top:10px">正确率只统计有标准答案的选择题；孩子点「我不会」的题算答错，并把那个字词写进生字表。</div></div>';
    }
    return out;
  }

  /* ================= 导入入口 ================= */
  function viewImport() {
    return '<div class="grid g2">' +
      '<div class="card"><div class="eyebrow">① 题库</div><h3 style="margin:6px 0 4px">导入字库</h3>' +
        '<div class="small muted" style="margin-bottom:12px">支持 JSON（册 → 字卡）、纯文本行格式，或「按天排课」的合订本（<code>days[]</code>，会自动取每天的新字）。导入会替换当前题库，请先备份。</div>' +
        '<div class="field"><label>选择文件（.json / .txt）</label><input type="file" id="bank-file" accept=".json,.txt,.text"></div>' +
        '<div class="field"><label>或直接粘贴内容</label><textarea id="bank-text" class="mono" placeholder="' + U.esc('粘贴题库 JSON，或用行格式：\n# 第1册\n天|tiān|天空,今天|今天天气好。') + '"></textarea></div>' +
        '<div class="row"><button class="btn btn-primary" id="bank-import">' + I('upload', 18) + ' 导入题库</button>' +
          '<button class="btn btn-sm btn-soft" id="tpl-bank-json">下载 JSON 模板</button>' +
          '<button class="btn btn-sm btn-soft" id="tpl-bank-text">下载文本模板</button></div>' +
        '<div class="tiny muted" style="margin-top:10px">字段：汉字 / 拼音 / 多音字读音 / 词语（可带词语级拼音与朗读替代文本）/ 例句。家长之后可逐项校正。</div>' +
        '<div class="divider"></div>' +
        '<button class="btn btn-sm btn-danger" id="bank-clear">' + I('trash', 16) + ' 一键清空题库</button>' +
        '<div class="tiny muted" style="margin-top:8px">只删题库里的字卡；故事、生字表、已学记录与等级都保留。清空后首页会立刻回到「未导入题库」状态，可直接导入新题库。</div>' +
      '</div>' +
      '<div class="card"><div class="eyebrow">② 故事</div><h3 style="margin:6px 0 4px">导入故事正文与配图</h3>' +
        '<div class="small muted" style="margin-bottom:12px">支持单个故事、故事数组、历史故事（集 / 上下篇），以及「按天排课」的合订本（<code>days[].story</code>，如「儿童识字故事题库·第N册」）。同名的故事会自动跳过。</div>' +
        '<div class="field"><label>选择文件（.json）</label><input type="file" id="story-file" accept=".json,.txt"></div>' +
        '<div class="field"><label>或直接粘贴 JSON</label><textarea id="story-text" class="mono" placeholder="粘贴故事 JSON（单个对象或数组）"></textarea></div>' +
        '<div class="row"><button class="btn btn-primary" id="story-import">' + I('upload', 18) + ' 追加故事</button>' +
          '<button class="btn btn-sm btn-soft" id="tpl-story">下载故事模板</button>' +
          '<button class="btn btn-sm btn-soft" id="tpl-history">下载历史模板</button></div>' +
        '<div class="tiny muted" style="margin-top:10px">每页配图可用 image 字段提供 URL 或 data URL；不提供则由本站生成「示意图 · 原创绘制」，并明确标注，绝不冒充视频截图。</div>' +
      '</div>' +
      '<div class="card"><div class="eyebrow">③ 视频</div><h3 style="margin:6px 0 4px">字幕先校对，再成正文</h3>' +
        '<p class="small muted">如果提供视频，流程是：提取字幕 / 识别文本 → 逐行校对（删脚注碎片、重复字幕、不通顺内容）→ 生成阅读材料。<strong>未经校对的识别结果不会作为正式正文，也不会进入故事库。</strong></p>' +
        '<a class="btn btn-soft" href="#/parent/subtitle">' + I('film', 18) + ' 打开字幕校对</a>' +
      '</div>' +
      '<div class="card"><div class="eyebrow">参考字库 · 格式适配</div><h3 style="margin:6px 0 4px">hanzi-study 格式入口</h3>' +
        '<p class="small muted">你提到的 <code>dhjz/hanzi-study</code> 用 <code>{w: 汉字, y: 拼音, p: 词语, s: 例句}</code> 约千条、含重复，例句大量超出零基础范围。<strong>本站没有直接拿它当起步字库</strong>；这里只留一个格式适配入口，导入后词语与例句仍需家长逐条校正。</p>' +
        '<div class="field"><label>选择 dataList 文件（.js / .json / .txt）</label><input type="file" id="hzs-file" accept=".js,.json,.txt"></div>' +
        '<div class="field"><label>或直接粘贴内容</label><textarea id="hzs-text" class="mono" placeholder="粘贴 window.dataList = [ ... ] 的内容"></textarea></div>' +
        '<button class="btn btn-soft" id="hzs-import">' + I('upload', 18) + ' 按该格式适配导入（待校正）</button>' +
        '<div class="tiny muted" style="margin-top:10px">适配结果标为「参考字库格式适配 · 待校正」，不会声称内容已校对或已正式导入。</div>' +
      '</div>' +
      '</div>' +
      '<div class="notice warn" style="margin-top:16px"><strong>当前状态：</strong><span id="import-state">' + importStatus() + '</span>　没有提供的题库、故事或视频，本站一律不会声称已导入。</div>';
  }

  /* ================= 题库与字卡 ================= */
  function viewBank() {
    var s = S.get();
    if (!s.bank.volumes.length) {
      return BB.app.empty({ title: '还没有题库', sprite: 'beibei', text: '完整展示每册全部字卡、校正汉字/拼音/词语/例句，都需要先导入题库。', action: '<a class="btn btn-primary" href="#/parent/import">去导入题库</a>' });
    }
    var vols = s.bank.volumes.map(function (v, vi) {
      return '<div class="section"><div class="section-head"><div><div class="eyebrow">第 ' + (vi + 1) + ' 册 · 全部字卡</div>' +
        '<h2>' + U.esc(v.name) + '</h2><div class="sub">' + v.cards.length + ' 张字卡 · 点任意字卡可校正</div></div>' +
        '<div class="row tight"><button class="btn btn-sm btn-soft" data-addcard="' + U.esc(v.id) + '">' + I('plus', 16) + ' 新增字卡</button>' +
        '<button class="btn btn-sm btn-ghost" data-delvol="' + U.esc(v.id) + '">' + I('trash', 16) + ' 删除本册</button></div></div>' +
        '<div class="char-grid">' + (v.cards.length ? v.cards.map(function (c) {
          return '<button class="char-tile" data-edit="' + U.esc(c.id) + '" data-vol="' + U.esc(v.id) + '">' +
            '<div class="c">' + U.esc(c.char) + '</div><div class="p">' + U.esc(c.pinyin) + '</div></button>';
        }).join('') : '<div class="tiny muted">本册还没有字卡</div>') + '</div></div>';
    }).join('');
    return '<div class="row tight" style="margin-bottom:16px">' + importStatus() +
      '<span class="chip">题库去重字量（基础识字量）：' + D.bankCharCount() + ' 字</span>' +
      '<button class="btn btn-sm btn-soft" id="add-vol">' + I('plus', 16) + ' 新增一册</button>' +
      '<button class="btn btn-sm btn-danger" id="bank-clear">' + I('trash', 16) + ' 一键清空题库</button></div>' +
      '<div class="notice info" style="margin-bottom:18px">这里<strong>完整展示每册全部字卡</strong>。点击字卡可校正汉字、拼音、多音字读音、每个词语的拼音与朗读替代文本，以及例句。<br>多音字请在词语层级校正：例如「乐」主读音 lè，词语「快乐」标 kuài lè、「音乐」标 yīn yuè。</div>' +
      vols;
  }

  /* ---------- 字卡编辑器 ---------- */
  function openCardEditor(volumeId, cardId) {
    var s = S.get();
    var vol = s.bank.volumes.find(function (v) { return v.id === volumeId; });
    if (!vol) return;
    var idx = cardId ? vol.cards.findIndex(function (c) { return c.id === cardId; }) : -1;
    var ed = idx >= 0 ? U.deepClone(vol.cards[idx]) : {
      id: U.uid(), char: '', pinyin: '', polyphonic: false, readings: [], words: [], sentences: [], volumeId: volumeId
    };
    ed.words = ed.words || []; ed.sentences = ed.sentences || []; ed.readings = ed.readings || [];

    var ctrl = BB.ui.modal({
      title: idx >= 0 ? '校正字卡 · ' + ed.char : '新增字卡', wide: true,
      body: '<div id="ed-root"></div>',
      foot: '<button class="btn btn-soft" id="ed-cancel">取消</button>' +
            (idx >= 0 ? '<button class="btn btn-danger" id="ed-del">删除字卡</button>' : '') +
            '<button class="btn btn-primary" id="ed-save" data-autofocus>保存</button>',
      onMount: function (root) {
        root.querySelector('#ed-cancel').onclick = function () { BB.ui.closeModal(); };
        var del = root.querySelector('#ed-del');
        if (del) del.onclick = function () {
          BB.ui.confirm({ title: '删除这张字卡？', message: '将从题库中移除「' + U.esc(ed.char) + '」及其词语、例句。', danger: true, okText: '删除' })
            .then(function (ok) {
              if (!ok) return;
              S.update(function (s) {
                var v = s.bank.volumes.find(function (x) { return x.id === volumeId; });
                v.cards = v.cards.filter(function (c) { return c.id !== cardId; });
              });
              D.invalidate(); BB.ui.closeModal(); BB.router.dispatch(); BB.ui.toast('已删除字卡');
            });
        };
        root.querySelector('#ed-save').onclick = function () {
          collect(root);
          var ch = String(ed.char || '').trim().slice(0, 1);
          if (!U.isHan(ch)) { BB.ui.toast('请填写一个汉字'); return; }
          ed.char = ch;
          if (!ed.pinyin) ed.pinyin = BB.pinyin.dict(ch) || '';
          if (!ed.readings.length) ed.readings = [ed.pinyin].filter(Boolean);
          S.update(function (s) {
            var v = s.bank.volumes.find(function (x) { return x.id === volumeId; });
            if (idx >= 0) v.cards[idx] = ed; else v.cards.push(ed);
          });
          D.invalidate(); BB.ui.closeModal(); BB.router.dispatch(); BB.ui.toast('字卡已保存');
        };
        render(root);
      }
    });

    function collect(root) {
      ed.char = U.$('#ed-char', root).value;
      ed.pinyin = U.$('#ed-py', root).value.trim();
      ed.polyphonic = U.$('#ed-poly', root).checked;
      ed.readings = U.$('#ed-readings', root).value.split(/[,，\s]+/).map(function (x) { return x.trim(); }).filter(Boolean);
      ed.words = U.$$('#ed-words .wrow', root).map(function (r) {
        return {
          text: r.querySelector('.w-text').value.trim(),
          pinyin: r.querySelector('.w-py').value.trim(),
          sayAs: r.querySelector('.w-say').value.trim()
        };
      }).filter(function (w) { return w.text; });
      ed.sentences = U.$$('#ed-sents .srow input', root).map(function (i) { return i.value.trim(); }).filter(Boolean);
    }

    function render(root) {
      var words = ed.words.map(function (w) {
        return '<div class="mini-row wrow"><input class="w-text" type="text" value="' + U.esc(w.text) + '" placeholder="词语">' +
          '<input class="w-py" type="text" value="' + U.esc(w.pinyin || '') + '" placeholder="词语拼音">' +
          '<input class="w-say" type="text" value="' + U.esc(w.sayAs || '') + '" placeholder="朗读替代文本（可空）">' +
          '<button class="del" data-delw aria-label="删除">' + I('close', 14) + '</button></div>';
      }).join('');
      var sents = ed.sentences.map(function (t) {
        return '<div class="mini-row srow"><input type="text" value="' + U.esc(t) + '" placeholder="简单例句">' +
          '<button class="del" data-dels aria-label="删除">' + I('close', 14) + '</button></div>';
      }).join('');
      U.$('#ed-root', root).innerHTML =
        '<div class="form-row">' +
          '<div class="field"><label>汉字</label><input type="text" id="ed-char" value="' + U.esc(ed.char) + '" maxlength="1"></div>' +
          '<div class="field"><label>拼音（主读音）</label><input type="text" id="ed-py" value="' + U.esc(ed.pinyin) + '" placeholder="tiān"></div>' +
        '</div>' +
        '<div class="field"><label class="switch"><input type="checkbox" id="ed-poly" ' + (ed.polyphonic ? 'checked' : '') + '> 这是多音字</label>' +
          '<div class="hint">勾选后请填所有读音，并在下方每个词语里单独校正读音。</div></div>' +
        '<div class="field"><label>所有读音（逗号分隔）</label><input type="text" id="ed-readings" value="' + U.esc((ed.readings || []).join('，')) + '" placeholder="lè，yuè"></div>' +
        '<div class="divider"></div>' +
        '<div class="eyebrow">真实词语（每个词可单独校正拼音 / 朗读替代文本）</div>' +
        '<div id="ed-words">' + words + '</div>' +
        '<button class="btn btn-sm btn-soft" id="ed-addw">' + I('plus', 14) + ' 添加词语</button>' +
        '<div class="divider"></div>' +
        '<div class="eyebrow">简单例句</div>' +
        '<div id="ed-sents">' + sents + '</div>' +
        '<button class="btn btn-sm btn-soft" id="ed-adds">' + I('plus', 14) + ' 添加例句</button>' +
        '<div class="notice" style="margin-top:14px">例句优先使用题库内汉字；没有合适词语时不要硬凑，留空即可。题库外的字在阅读时会自动标注拼音。</div>';

      U.$('#ed-addw', root).onclick = function () { collect(root); ed.words.push({ text: '', pinyin: '', sayAs: '' }); render(root); };
      U.$('#ed-adds', root).onclick = function () { collect(root); ed.sentences.push(''); render(root); };
      U.$$('[data-delw]', root).forEach(function (b, i) { b.onclick = function () { collect(root); ed.words.splice(i, 1); render(root); }; });
      U.$$('[data-dels]', root).forEach(function (b, i) { b.onclick = function () { collect(root); ed.sentences.splice(i, 1); render(root); }; });
    }
  }

  /* ================= 故事管理 ================= */
  function viewStories() {
    var s = S.get();
    var rows = s.stories.map(function (story) {
      var pages = story.parts.reduce(function (a, p) { return a + p.pages.length; }, 0);
      var split = story.type === 'history' ? story.parts.map(function (p) {
        if (O.isPartRead(story, p) || p.title === '上篇' || p.title === '下篇') return '';
        return '<button class="btn btn-sm btn-soft" data-split-story="' + U.esc(story.id) + '" data-split-part="' + U.esc(p.id) + '">' + I('scissors', 14) + ' 拆为上下篇</button>';
      }).join('') : '';
      return '<div class="item-row"><div class="it-body">' +
        '<strong>《' + U.esc(story.title) + '》</strong> ' +
        '<span class="tag">' + (story.type === 'history' ? '历史' : '普通') + '</span> ' +
        '<span class="tag">' + (story.source === 'demo' ? '演示数据' : story.source === 'video' ? '视频字幕校对产物' : '已导入') + '</span>' +
        '<div class="it-meta">' + (story.lesson ? '第 ' + story.lesson + ' 课 · ' : '') + story.parts.length + ' 篇 · ' + pages + ' 页 · ' + U.esc(story.book || story.note || story.summary || '') + '</div>' +
        (split ? '<div class="row tight" style="margin-top:8px">' + split + '</div>' : '') +
        '</div><div class="row tight">' +
          '<a class="btn btn-sm btn-soft" href="#/reading/' + encodeURIComponent(story.id) + '">查看</a>' +
          '<button class="btn btn-sm btn-danger" data-delstory="' + U.esc(story.id) + '">' + I('trash', 14) + ' 删除</button>' +
        '</div></div>';
    }).join('');

    return '<div class="card"><div class="eyebrow">手动添加故事</div>' +
      '<div class="form-row g3">' +
        '<div class="field"><label>标题</label><input type="text" id="ns-title" placeholder="例如：上山看日出"></div>' +
        '<div class="field"><label>类型</label><select id="ns-type"><option value="story">普通故事</option><option value="history">历史类故事（后续可加）</option></select></div>' +
        '<div class="field"><label>插画场景</label><select id="ns-theme">' +
          ['default','sunrise','mountain','river','moon','forest','history','home'].map(function (t) { return '<option value="' + t + '">' + t + '</option>'; }).join('') +
        '</select></div>' +
      '</div>' +
      '<div class="field"><label>简介</label><input type="text" id="ns-summary" placeholder="一句话说明"></div>' +
      '<div class="field"><label>正文（每行一页；每行是一段完整文字，不要只截取含生字的孤立句子）</label>' +
        '<textarea id="ns-text" placeholder="早上，日出了。&#10;我和爸爸上山。&#10;山上有很多树木。"></textarea></div>' +
      '<div class="field"><label>配图（可选）：填图片 URL 或 data URL，留空则生成标注为「示意图 · 原创绘制」的插画</label>' +
        '<input type="text" id="ns-image" placeholder="留空即使用原创示意图"></div>' +
      '<button class="btn btn-primary" id="ns-add">' + I('plus', 18) + ' 添加故事</button>' +
      '<div class="tiny muted" style="margin-top:8px">历史类故事也可以之后用 JSON 导入「集 / 上篇 / 下篇 / 每篇 14 页」的结构；已读完的整集不会被强制拆篇。</div>' +
    '</div>' +
    '<div class="section" style="margin-top:20px"><div class="section-head"><div><div class="eyebrow">故事库</div><h2>共 ' + s.stories.length + ' 个故事</h2></div></div>' +
      (rows ? '<div class="item-list">' + rows + '</div>' : '<div class="notice">还没有故事。没有提供的故事不会被声称已导入。</div>') +
    '</div>';
  }

  /* ================= 视频字幕校对 ================= */
  function viewSubtitle() {
    var s = S.get();
    var drafts = s.subtitleDrafts.map(function (d) {
      return '<div class="item-row"><div class="it-body"><strong>' + U.esc(d.title) + '</strong> ' +
        '<span class="chip ' + (d.status === 'raw' ? 'red' : 'green') + '">' + (d.status === 'raw' ? '原始识别 · 未校对' : '已校对 · 已生成阅读材料') + '</span>' +
        '<div class="it-meta">提取 ' + (d.rawLines || []).length + ' 行 · 校对后 ' + ((d.cleanLines || []).length || '—') + ' 行 · ' + String(d.createdAt).slice(0, 10) + '</div></div>' +
        '<div class="row tight">' +
          (d.status === 'raw' ? '<button class="btn btn-sm btn-primary" data-proof="' + U.esc(d.id) + '">' + I('edit', 14) + ' 打开校对</button>' : '<a class="btn btn-sm btn-soft" href="#/reading/' + encodeURIComponent(d.storyId || '') + '">查看材料</a>') +
          '<button class="btn btn-sm btn-ghost" data-deldraft="' + U.esc(d.id) + '">' + I('trash', 14) + '</button>' +
        '</div></div>';
    }).join('');

    return '<div class="notice danger" style="margin-bottom:18px"><strong>流程约束：</strong>视频需先提取字幕并<strong>逐行校对</strong>，再整理成阅读材料。标注为「原始识别 · 未校对」的内容<strong>绝不会</strong>进入故事库，也不会被当作正式正文。所有插图明确标注为「示意图 · 原创绘制」或「配图（用户提供）」，<strong>不能冒充视频截图</strong>。</div>' +
      '<div class="grid g2">' +
        '<div class="card"><div class="eyebrow">① 提取字幕 / 识别文本</div>' +
          '<div class="field" style="margin-top:10px"><label>材料标题</label><input type="text" id="sub-title" placeholder="例如：第1集 字幕"></div>' +
          '<div class="field"><label>上传 .srt / .txt</label><input type="file" id="sub-file" accept=".srt,.txt,.text,.vtt"></div>' +
          '<div class="field"><label>或直接粘贴字幕 / 语音识别结果</label><textarea id="sub-text" class="mono" placeholder="粘贴字幕内容，序号与时间轴会被自动去掉"></textarea></div>' +
          '<button class="btn btn-primary" id="sub-create">' + I('film', 18) + ' 提取并创建「未校对」草稿</button>' +
          '<div class="tiny muted" style="margin-top:10px">纯静态站点不直接解码视频文件；请把已提取的字幕或识别文本粘贴进来。自动去除序号、时间轴、HTML 标签。</div>' +
        '</div>' +
        '<div class="card"><div class="eyebrow">② 校对工具会做什么</div>' +
          '<div class="notice" style="margin-top:10px;line-height:2">· 删除脚注碎片、纯符号 / 编号碎片、字幕组水印<br>· 删除重复字幕行<br>· 合并过短、不通顺的识别内容<br>· 逐行人工改写，确认后才生成正文</div>' +
          '<pre class="notice mono" style="white-space:pre-wrap;font-size:12px">' + U.esc(D.templates.videoGuide) + '</pre>' +
        '</div>' +
      '</div>' +
      '<div class="section" style="margin-top:20px"><div class="section-head"><div><div class="eyebrow">草稿</div><h2>' + s.subtitleDrafts.length + ' 份</h2></div></div>' +
        (drafts ? '<div class="item-list">' + drafts + '</div>' : '<div class="notice">还没有字幕草稿。没有提供的视频不会被声称已导入。</div>') +
      '</div>';
  }

  function openProof(draftId) {
    var s = S.get();
    var d = s.subtitleDrafts.find(function (x) { return x.id === draftId; });
    if (!d) return;
    var lines = (d.cleanLines && d.cleanLines.length ? d.cleanLines : d.rawLines || []).slice();
    var ctrl = BB.ui.modal({
      title: '字幕校对 · ' + d.title, wide: true,
      body: '<div id="pf-root"></div>',
      foot: '<button class="btn btn-soft" id="pf-close">关闭</button>' +
            '<button class="btn btn-soft" id="pf-save">保存校对进度</button>' +
            '<button class="btn btn-primary" id="pf-generate" data-autofocus>校对完成，生成阅读材料</button>',
      onMount: function (root) {
        root.querySelector('#pf-close').onclick = function () { BB.ui.closeModal(); };
        root.querySelector('#pf-save').onclick = function () {
          collect(root);
          S.update(function (s) { s.subtitleDrafts.find(function (x) { return x.id === draftId; }).cleanLines = lines; });
          BB.ui.closeModal(); BB.ui.toast('校对进度已保存（仍未生成正式正文）'); BB.router.dispatch();
        };
        root.querySelector('#pf-generate').onclick = function () {
          collect(root);
          if (!lines.length) { BB.ui.toast('没有可用的正文行'); return; }
          var story = D.normalizeStories({
            title: d.title, type: 'story', theme: 'default', source: 'video',
            subtitleStatus: 'proofread',
            summary: '由视频字幕校对整理而成',
            note: '本材料来自视频字幕的人工校对结果；所有插图均为「示意图 · 原创绘制」，非视频截图。',
            pages: lines.map(function (t) { return { text: t, scene: 'default' }; })
          })[0];
          if (!story) { BB.ui.toast('生成失败，请检查正文'); return; }
          S.update(function (s) {
            var dr = s.subtitleDrafts.find(function (x) { return x.id === draftId; });
            dr.cleanLines = lines; dr.status = 'proofread'; dr.storyId = story.id;
            s.stories.push(story);
          });
          BB.ui.closeModal(); BB.ui.toast('已生成正式阅读材料，可在故事岛阅读'); BB.router.dispatch();
        };
        render(root);
      }
    });

    function collect(root) {
      lines = U.$$('#pf-root .pfrow input', root).map(function (i) { return i.value.trim(); }).filter(Boolean);
    }
    function applyClean(root, opts) {
      collect(root);
      lines = D.cleanLines(lines, opts);
      S.update(function (s) { s.subtitleDrafts.find(function (x) { return x.id === draftId; }).cleanLines = lines; });
      render(root);
    }
    function render(root) {
      U.$('#pf-root', root).innerHTML =
        '<div class="notice warn" style="margin-bottom:12px">当前为<strong>校对工作区</strong>。只有点击「校对完成，生成阅读材料」后，内容才会成为正式正文并进入故事库。</div>' +
        '<div class="row tight" style="margin-bottom:12px">' +
          '<button class="btn btn-sm btn-soft" id="pf-dedupe">去除重复行</button>' +
          '<button class="btn btn-sm btn-soft" id="pf-foot">清除脚注碎片</button>' +
          '<button class="btn btn-sm btn-soft" id="pf-merge">合并短句</button>' +
          '<button class="btn btn-sm btn-primary" id="pf-all">一键整理（以上全部）</button>' +
        '</div>' +
        '<div id="pf-lines">' + lines.map(function (t, i) {
          return '<div class="mini-row pfrow"><span class="tiny muted" style="width:28px">' + (i + 1) + '</span>' +
            '<input type="text" value="' + U.esc(t) + '">' +
            '<button class="del" data-pfdel aria-label="删除">' + I('close', 14) + '</button></div>';
        }).join('') + '</div>' +
        '<button class="btn btn-sm btn-soft" id="pf-addline">' + I('plus', 14) + ' 添加一行</button>' +
        '<div class="tiny muted" style="margin-top:10px">共 ' + lines.length + ' 行。删掉脚注碎片、重复字幕和不通顺的识别内容后，再生成正文。</div>';
      U.$('#pf-dedupe', root).onclick = function () { applyClean(root, { removeDuplicates: true, removeFootnotes: false, mergeShort: false }); };
      U.$('#pf-foot', root).onclick = function () { applyClean(root, { removeDuplicates: false, removeFootnotes: true, mergeShort: false }); };
      U.$('#pf-merge', root).onclick = function () { applyClean(root, { removeDuplicates: false, removeFootnotes: false, mergeShort: true }); };
      U.$('#pf-all', root).onclick = function () { applyClean(root, { removeDuplicates: true, removeFootnotes: true, mergeShort: true }); };
      U.$('#pf-addline', root).onclick = function () { collect(root); lines.push(''); render(root); };
      U.$$('[data-pfdel]', root).forEach(function (b, i) { b.onclick = function () { collect(root); lines.splice(i, 1); render(root); }; });
    }
  }

  /* ================= 学习设置 ================= */
  function viewSettings() {
    var s = S.get(), st = O.stats();
    var chars = D.bankChars();
    var baseSet = new Set(s.baselineKnown);
    var voices = BB.speech.voices();
    var zhVoices = voices.filter(function (v) { return /^(zh|cmn)/i.test(v.lang || '') || /中文|普通话|Chinese/i.test(v.name || ''); });
    return '<div class="grid g2">' +
      '<div class="card"><div class="eyebrow">学习安排</div>' +
        '<div class="field" style="margin-top:10px"><label>周一至周五 · 每天新字数</label>' +
          '<input type="number" id="set-daily" min="1" max="8" value="' + Number(s.settings.dailyNewCount) + '">' +
          '<div class="hint">默认 2 个，可由家长调整。当天<strong>还没开始学</strong>时改了立即生效；已经学了一部分则只补足差额、不删孩子看过的字。本周目标 = 每天新字数 × 5。</div></div>' +
        '<button class="btn btn-primary" id="set-daily-save">保存学习安排</button>' +
        '<div class="divider"></div>' +
        '<div class="eyebrow">基础已认识汉字</div>' +
        '<p class="small muted">勾选孩子来本站之前就认识的字。它们计入「累计已认识汉字」，但<strong>不计入升级</strong>、不计入「本站新增识字量」，也不生成每日新字计划与伙伴。</p>' +
        (chars.length ? '<div class="row tight" style="max-height:190px;overflow:auto;margin:10px 0">' + chars.map(function (ch) {
          return '<button class="chip ' + (baseSet.has(ch) ? 'brand' : '') + '" data-base="' + U.esc(ch) + '">' + U.esc(ch) + '</button>';
        }).join('') + '</div>' : '<div class="notice">还没有导入题库，无法勾选。</div>') +
        '<div class="small">已勾选 <strong id="base-count">' + st.baselineCount + '</strong> 字</div>' +
      '</div>' +
      '<div class="card"><div class="eyebrow">显示与朗读</div>' +
        '<div class="field" style="margin-top:10px"><label class="switch"><input type="checkbox" id="set-tv" ' + (s.settings.tvMode ? 'checked' : '') + '> 电视遥控模式（放大界面 + 方向键导航）</label>' +
          '<div class="hint">方向键移动焦点、确定键进入、返回键回上一页；手机与电脑触屏 / 鼠标也始终可用。</div></div>' +
        '<div class="field"><label>朗读语速</label><input type="number" id="set-rate" step="0.05" min="0.5" max="1.5" value="' + Number(s.settings.speechRate) + '"></div>' +
        '<div class="field"><label>阅读默认拼音模式</label><select id="set-pmode">' +
          [['auto','自动（只给题库外汉字标注）'],['all','全部显示'],['hide','隐藏']].map(function (o) {
            return '<option value="' + o[0] + '" ' + (s.settings.pinyinMode === o[0] ? 'selected' : '') + '>' + o[1] + '</option>';
          }).join('') + '</select></div>' +
        (zhVoices.length ? '<div class="field"><label>普通话语音</label><select id="set-voice">' +
          '<option value="">自动选择</option>' + zhVoices.map(function (v) {
            return '<option value="' + U.esc(v.voiceURI) + '" ' + (s.settings.voiceURI === v.voiceURI ? 'selected' : '') + '>' + U.esc(v.name + ' · ' + v.lang) + '</option>';
          }).join('') + '</select><div class="hint">这是回退用的浏览器内置普通话语音；已在「朗读设置」启用微软 Azure 时，朗读优先走服务器代理的神经语音。</div></div>' : '<div class="notice">当前浏览器未检测到中文语音，回退朗读将使用系统默认；可在「朗读设置」启用微软 Azure 语音。</div>') +
        '<button class="btn btn-primary" id="set-display-save">保存显示设置</button>' +
        '<div class="divider"></div>' +
        '<button class="btn btn-danger" id="set-reset">' + I('refresh', 18) + ' 重置学习进度（保留题库与故事）</button>' +
        '<div class="tiny muted" style="margin-top:8px">会清空每日记录、周末复习、本站新学汉字、生字表、伙伴、奖励与阅读进度；题库、故事和设置保留。</div>' +
      '</div></div>';
  }

  /* ================= 朗读设置（微软 Azure 语音） ================= */
  function viewVoice() {
    var s = S.get();
    var a = BB.azure ? BB.azure.status() : null;
    var engine = BB.speech ? BB.speech.engine() : '不可用';
    var state;
    if (!a || !a.available) {
      state = '<div class="notice info" id="az-status">当前使用 <strong>' + U.esc(engine) +
        '</strong>。服务器还没配置微软 Azure 语音，系统自带语音在投影上往往生硬或干脆没有中文包。填好下面的 Key 即可换成更自然的神经语音。</div>';
    } else if (a.paused) {
      state = '<div class="notice warn" id="az-status">上次朗读失败，已暂时回退到 ' + U.esc(engine) +
        '：' + U.esc(a.lastError || '未知原因') + '。点「重试」可再试一次。</div>';
    } else if (a.enabled) {
      state = '<div class="notice info" id="az-status">已启用 <strong>微软 Azure 神经语音</strong> · 区域 ' +
        U.esc(a.region) + ' · 音色 ' + U.esc(a.voice) + '。所有设备共用这一份配置，不用逐台填写。</div>';
    } else {
      state = '<div class="notice warn" id="az-status">已配置但已停用，当前使用 ' + U.esc(engine) + '。</div>';
    }
    var presets = (a && a.voices && a.voices.length) ? a.voices : [];
    var dataWarn = (a && a.dataWritable === false)
      ? '<div class="notice warn" style="margin-bottom:10px"><strong>服务器数据目录不可写，配置暂时保存不了</strong><br>' +
        U.esc(a.dataHint || '请在服务器把 data 目录属主改为 1000:1000 后重启容器。') +
        (a.dataDir ? '<br>目录：<code>' + U.esc(a.dataDir) + '</code>' : '') + '</div>'
      : '';
    return '<div class="grid g2">' +
      '<div class="card"><div class="eyebrow">微软 Azure 语音（可选）</div>' + dataWarn + state +
        (a && a.readOnly ? '<div class="notice">密钥由服务器环境变量 AZURE_SPEECH_KEY 提供，此页只读；要修改请在 compose / 面板里改。</div>' : '') +
        '<div class="field" style="margin-top:10px"><label>Azure 语音资源所在区域</label>' +
          '<input type="text" id="az-region" value="' + U.esc((a && a.region) || 'japaneast') +
          '" placeholder="japaneast / koreacentral / eastasia" autocomplete="off">' +
          '<div class="hint">必须和 Azure 门户里语音资源的「区域」一致；韩国服务器建的资源通常填 koreacentral。</div></div>' +
        '<div class="field"><label>中文音色</label>' +
          '<input type="text" id="az-voice" value="' + U.esc(s.settings.azureVoice || (a && a.voice) || 'zh-CN-XiaoxiaoNeural') +
          '" placeholder="zh-CN-XiaoxiaoNeural" autocomplete="off">' +
          (presets.length ? '<select id="az-voice-preset" style="margin-top:8px"><option value="">从常用音色里选…</option>' +
            presets.map(function (v) {
              return '<option value="' + U.esc(v.id) + '">' + U.esc(v.name) + ' · ' + U.esc(v.id) + '</option>';
            }).join('') + '</select>' : '') +
          '<div class="hint">也可以直接填音色名。低龄孩子可试「晓双」童声；音色在该区域不可用时会自动回退系统语音。</div></div>' +
        '<div class="field"><label>Azure 密钥（Key）</label>' +
          '<input type="password" id="az-key" value="" autocomplete="off" placeholder="' +
          (a && a.configured ? '已配置，留空 = 不修改' : '粘贴 Azure 语音资源的 Key 1 或 Key 2') + '">' +
          '<div class="hint">只保存在服务器的 <code>data/azure_tts.json</code>（Docker 挂载卷），不下发到网页 / 投影 APK，也不会写进导出的备份。</div></div>' +
        '<div class="row tight" style="margin-top:12px">' +
          '<button class="btn btn-primary" id="az-save">保存配置</button>' +
          '<button class="btn btn-soft" id="az-test">测试朗读</button>' +
          '<button class="btn btn-soft" id="az-retry">重试</button>' +
          '<button class="btn btn-soft" id="az-refresh">刷新状态</button>' +
        '</div>' +
        '<div class="divider"></div>' +
        '<div class="row tight">' +
          '<button class="btn btn-soft" id="az-toggle">' +
            (a && a.configured && !a.serverEnabled ? '启用 Azure 语音' : '停用 Azure 语音') + '</button>' +
          '<button class="btn btn-danger" id="az-clear">清除服务器上的 Key</button>' +
        '</div>' +
        '<div class="tiny muted" style="margin-top:10px">没配置或朗读失败时会自动回退：投影 APK 的原生中文 TTS → 浏览器语音，学习流程不受影响。</div>' +
      '</div>' +
      '<div class="card"><div class="eyebrow">怎么拿到 Key</div>' +
        '<div class="small" style="line-height:1.9;margin-top:10px">' +
          '① 在 Azure 门户创建「语音服务 / Speech」资源，定价层选免费 <strong>F0</strong>；<br>' +
          '② 记下资源的<strong>区域</strong>（如 koreacentral）与「密钥和终结点」里的 <strong>Key 1</strong>；<br>' +
          '③ 把区域和 Key 填到左边保存，点「测试朗读」听一句；<br>' +
          '④ 之后电脑、手机、投影打开同一个地址就都用这个声音，不用每台设备重填。' +
        '</div>' +
        '<div class="divider"></div>' +
        '<div class="eyebrow">与参考项目的区别</div>' +
        '<div class="small muted" style="line-height:1.9;margin-top:8px">' +
          '参考项目把 Key 存在每台设备的浏览器里，投影上要用遥控器逐台输入。本项目由服务器代跑 Azure 请求：密钥只留在服务器，家长中心配置一次全设备生效；同一句话服务器还会缓存，重复点读不会重复计费。' +
        '</div>' +
        '<div class="divider"></div>' +
        '<div class="eyebrow">语速与回退语音</div>' +
        '<div class="small muted" style="line-height:1.9;margin-top:8px">' +
          '当前朗读语速 <strong>' + Number(s.settings.speechRate) +
          '</strong>（在「学习设置」里调整），Azure 会按同一数值放慢 / 加快，幼儿跟读建议 0.8~0.9。<br>' +
          '当前引擎：<strong>' + U.esc(engine) + '</strong>。停用 Azure 后，可在「学习设置」里挑浏览器自带的普通话语音。' +
        '</div>' +
        (a && a.lastError ? '<div class="notice warn" style="margin-top:12px">最近一次错误：' + U.esc(a.lastError) + '</div>' : '') +
      '</div></div>';
  }

  /* ================= 多设备同步 ================= */
  function fmtTime(t) {
    if (!t) return '—';
    try {
      var d = new Date(t);
      return d.getFullYear() + '-' + U.pad2(d.getMonth() + 1) + '-' + U.pad2(d.getDate()) +
        ' ' + U.pad2(d.getHours()) + ':' + U.pad2(d.getMinutes());
    } catch (e) { return String(t); }
  }

  function viewSync() {
    var s = BB.sync ? BB.sync.status() : { mode: 'off', label: '仅本机', detail: '', rev: 0, lastAt: '', server: '', devices: {}, pairRequired: false, deviceName: '', enabled: false, auto: true, pairCode: '', deviceId: '', serverUrl: '' };
    var chipCls = { ok: 'green', busy: 'yellow', need: 'yellow', error: 'red', off: '' }[s.mode] || '';
    var devs = s.devices || {};
    var addr = (s.server || location.origin) + '/';

    return '<div class="grid g2">' +
      '<div class="card"><div class="eyebrow">当前同步状态</div>' +
        '<div class="row tight" style="margin:12px 0 14px">' +
          '<span class="chip ' + chipCls + '">' + U.esc(s.label) + '</span>' +
          '<span class="chip">版本 rev.' + Number(s.rev || 0) + '</span>' +
          '<span class="chip">上次同步：' + U.esc(fmtTime(s.lastAt)) + '</span>' +
        '</div>' +
        '<div class="notice ' + (s.mode === 'ok' ? 'info' : '') + '">' +
          '<strong>服务器：</strong>' + U.esc(s.server || '未检测到') + '<br>' +
          '<strong>本机名称：</strong>' + U.esc(s.deviceName || '—') + '<br>' +
          '<strong>家庭配对码：</strong>' + (s.pairRequired ? '服务器已开启，需要填写' : '服务器未开启（同一地址可直接连接）') + '<br>' +
          '<span class="tiny">' + U.esc(s.detail || '') + '</span>' +
        '</div>' +
        '<div class="field" style="margin-top:14px"><label>本机访问地址（可复制给其它设备）</label>' +
          '<input type="text" id="sync-addr" readonly value="' + U.esc(addr) + '"></div>' +
        '<div class="row tight"><button class="btn btn-sm btn-soft" id="sync-copy">' + I('copy', 16) + ' 复制地址</button>' +
          '<button class="btn btn-sm btn-soft" id="sync-now">' + I('refresh', 16) + ' 立即同步</button></div>' +
        '<div class="divider"></div>' +
        '<div class="eyebrow">已连接的设备</div>' +
        (Object.keys(devs).length ? '<div class="row tight" style="margin-top:10px">' + Object.keys(devs).map(function (k) {
          return '<span class="chip">' + U.esc(devs[k].name || k) + ' · ' + U.esc(fmtTime(devs[k].at)) + '</span>';
        }).join('') + '</div>' : '<div class="tiny muted" style="margin-top:8px">还没有其它设备上报。电脑、投影、手机打开同一个地址后会自动出现在这里。</div>') +
      '</div>' +

      '<div class="card"><div class="eyebrow">连接设置</div>' +
        '<p class="small muted">默认自动探测「当前页面的地址 + /api/*」。若站点由 GitHub Pages 等其它地址提供，在这里填你服务器的地址即可（服务端已允许跨域）。</p>' +
        '<div class="field"><label>服务器地址（留空 = 当前站点同源）</label>' +
          '<input type="text" id="sync-server" value="' + U.esc(s.serverUrl || '') + '" placeholder="http://192.168.1.10:8787"></div>' +
        '<div class="field"><label>家庭配对码（服务器设置了才需要）</label>' +
          '<input type="text" id="sync-code" inputmode="numeric" value="' + U.esc(s.pairCode === '******' ? '' : (s.pairCode || '')) + '" placeholder="例如 123456"></div>' +
        '<div class="field"><label>这台设备叫什么</label>' +
          '<input type="text" id="sync-name" value="' + U.esc(s.deviceName || '') + '" placeholder="投影 / 手机 / 电脑"></div>' +
        '<div class="field"><label class="switch"><input type="checkbox" id="sync-auto" ' + (s.auto ? 'checked' : '') + '> 自动同步（每 20 秒检查一次，改动后自动上传）</label></div>' +
        '<div class="row tight"><button class="btn btn-primary" id="sync-save">' + I('globe', 18) + ' 保存并连接</button>' +
          '<button class="btn btn-sm btn-soft" id="sync-off">关闭同步，只用本机</button></div>' +
        '<div class="tiny muted" style="margin-top:10px">每台设备的「TV 模式」和「语音选择」各自保留，不参与同步；学习进度、题库、故事、生字表、设置会合并同步。</div>' +
      '</div>' +

      '<div class="card"><div class="eyebrow">服务器部署（Docker）</div>' +
        '<div class="notice" style="line-height:2">' +
          '服务器 7×24 常驻请用 Docker 容器（<code>restart: unless-stopped</code>，随 Docker 开机自启）：<br>' +
          '① 服务器先执行 <code>uname -m</code> 选架构：<code>x86_64</code> 下 <code>beibei-study-image-amd64.tar.gz</code>，<code>aarch64 / arm64</code> 下 <code>beibei-study-image-arm64.tar.gz</code>（<code>v1.0.0</code> 和 <code>image-latest</code> 两个 Release 都有，<code>v1.0.0</code> 与 APK 同页）；<code>docker load -i 对应包名</code> 导入现成镜像，两个包的镜像名都是 <code>beibei-study:latest</code>，不用构建、不用拉基础镜像，下错架构会报 <code>exec format error</code><br>' +
          '② 放好 <code>docker-compose.yml</code> 后执行：<code>BB_PAIR_CODE="123456" docker compose up -d</code><br>' +
          '也可以一条命令：<code>docker run -d --restart unless-stopped -p 8787:8787 -v ./data:/app/data -e BB_PAIR_CODE=123456 beibei-study:latest</code><br>' +
          '默认端口 <code>8787</code>（可用 <code>BB_PORT=9000</code> 改）；进度存在挂载的 <code>./data/state.json</code>，容器重建不丢。<br>' +
          '健康检查：<code>/api/health</code>；状态接口：<code>/api/state</code>。<br>' +
          '同一地址打开 = 同一份进度；不跑服务时（例如 GitHub Pages）站点自动退回本机存储。' +
        '</div>' +
        '<div class="tiny muted" style="margin-top:10px">短链：设置了配对码后，可用 <code>http://服务器:端口/p/123456</code> 给投影 / 手机一次性带上配对码。<br>配对码按纯字符串比较：命令行加引号最稳妥；网页 / 投影输入框里<strong>直接填数字，不要带引号</strong>。</div>' +
      '</div>' +

      '<div class="card"><div class="eyebrow">投影怎么用（安卓 8.0）</div>' +
        '<div class="notice info" style="line-height:2">' +
          '① 服务器上跑好 Docker，投影和电脑连到能访问服务器的网络。<br>' +
          '② <strong>推荐安装本站的投影 APK</strong>：仓库 <code>android/</code> 是纯原生 WebView 壳，在 GitHub Actions「构建投影 APK」出包后装到投影。出包时可预置服务器地址，首次打开直接进学习页，不用遥控器艰难打字。<br>' +
          '③ 首次打开填一次地址（例如 <code>http://192.168.1.10:8787/</code>）；之后遥控器方向键移动焦点、确定键进入、返回键回上一页。菜单键 / 长按返回键可回到地址设置页。<br>' +
          '④ APK 由原生层接管遥控按键并调用系统中文 TTS，解决老 WebView 确定键不触发点击、拼音点读不出声的问题；连不上会自动显示诊断页。<br>' +
          '⑤ 若服务器开了配对码，会弹出输入框，输入一次即可，之后自动同步。<br>' +
          '⑥ <strong>也可以不装 APK</strong>：投影装浏览器（安卓 8.0 最高 Chrome 138，139 起要求 Android 10），打开同一地址后点顶栏 <strong>TV</strong> 开启电视模式；触屏 / 鼠标也一直可用。这种方式下拼音朗读依赖系统中文语音包，建议装「Google 文字转语音」并下载中文语音包；更省事的是在家长中心「朗读设置」启用微软 Azure 语音，由服务器代跑，不依赖投影上的语音包。' +
        '</div>' +
        '<div class="tiny muted" style="margin-top:10px">APK 里不含题库与故事，运行时从你的服务器加载网页，更新内容不用重装 App。「添加到主屏幕 / 离线缓存」需要 HTTPS：可在 compose 里启用 --profile https（Caddy 反代）。纯 HTTP 局域网下站点照常使用，只是没有离线缓存。若页面是 HTTPS，服务器也必须 HTTPS，否则浏览器会拦截跨域请求。</div>' +
      '</div>' +
      '</div>';
  }

  /* ================= 学科扩展位 ================= */
  function viewSubjects() {
    return '<div class="card"><div class="eyebrow">学科注册表</div>' +
      '<div class="notice info" style="margin-top:10px">识字已开放；拼音、数学、英语<strong>只预留位置与接口，内容尚未开放</strong>。本站不会显示虚构的题目、字卡或故事，也不会把占位页显示成「已导入」。</div></div>' +
      '<div class="grid g2" style="margin-top:16px">' + BB.subjects.list().map(function (sub) {
        return '<div class="card"><div class="row" style="justify-content:space-between">' +
          '<h3 style="margin:0">' + I(sub.icon, 22) + ' ' + U.esc(sub.label) + '</h3>' +
          '<span class="chip ' + (sub.ready ? 'green' : 'yellow') + '">' + U.esc(sub.status) + '</span></div>' +
          '<p class="small muted" style="margin:10px 0">' + U.esc(sub.desc) + '</p>' +
          '<div class="tiny muted">挂钩：' + U.esc(sub.hooks.join(' · ')) + '</div>' +
          '<div class="row" style="margin-top:12px"><a class="btn btn-sm btn-soft" href="#' + sub.path + '">打开</a></div></div>';
      }).join('') + '</div>' +
      '<div class="notice warn" style="margin-top:16px">数据空间：<code>state.subjects.&lt;学科id&gt;</code> 已为各学科预留；后续实现 <code>render(ctx)</code> 后调用 <code>BB.subjects.register(id, impl)</code> 即可接入，不用改动现有识字流程与数据。</div>';
  }

  /* ================= 数据备份 ================= */
  function viewData() {
    return '<div class="grid g2">' +
      '<div class="card"><div class="eyebrow">导出</div><h3 style="margin:6px 0">备份全部数据</h3>' +
        '<p class="small muted">包含题库、故事、字幕草稿、学习记录、生字表、等级与设置，导出为一个 JSON 文件。</p>' +
        '<button class="btn btn-primary" id="dt-export">' + I('download', 18) + ' 导出 JSON 备份</button></div>' +
      '<div class="card"><div class="eyebrow">恢复</div><h3 style="margin:6px 0">导入备份</h3>' +
        '<div class="field"><label>选择备份文件</label><input type="file" id="dt-file" accept=".json"></div>' +
        '<div class="field"><label>或粘贴备份 JSON</label><textarea id="dt-text" class="mono" placeholder="粘贴之前导出的 JSON"></textarea></div>' +
        '<button class="btn btn-primary" id="dt-import">' + I('upload', 18) + ' 恢复备份（覆盖当前）</button></div>' +
      '<div class="card"><div class="eyebrow">清空</div><h3 style="margin:6px 0">清空全部数据</h3>' +
        '<p class="small muted">回到全新未导入状态。此操作不可撤销，请先导出备份。</p>' +
        '<button class="btn btn-danger" id="dt-clear">' + I('trash', 18) + ' 清空全部数据</button></div>' +
      '</div>' +
      '<div class="notice info" style="margin-top:16px">每台设备先存本地；检测到同步服务时自动与你自己的服务器合并同步（<strong>不经过任何第三方云服务</strong>）。服务器进度文件在 Docker 挂载的 <code>./data/state.json</code>，每次覆盖前自动留备份。没跑服务时换设备仍需导出 / 导入备份，建议定期导出。</div>';
  }

  /* ================= 帮助 ================= */
  function viewHelp() {
    return '<div class="card"><div class="eyebrow">已实现的规则</div>' +
      '<div class="notice info" style="line-height:2.1;margin-top:10px">' +
        '<strong>认字与学习</strong><br>' +
        '· 题库按册导入，完整展示每册全部字卡，家长可校正汉字、拼音、词语、例句。<br>' +
        '· 基础识字量（题库去重字量）由导入题库实时计算，没有写死数字。<br>' +
        '· 周一至周五每天默认 2 个新字，家长可调；顺序固定为：认识新字 → 配套阅读 → 单字与词语复习 → 简单句子复习。<br>' +
        '· 调整每日字数、更换或清空题库后，<strong>当天还没完成的学习计划会自动重排</strong>，首页与学习页立即跟着变；已完成的日子保留原样。<br>' +
        '· 每个新字尽量配 2 个真实词语与简单例句；例句优先用题库内汉字，没有合适词语时不硬凑。<br>' +
        '· 拼音点击发普通话声音（优先微软 Azure 神经语音，未配置时用浏览器 / 原生语音）；多音字支持词语级拼音 / 朗读替代文本校正。<br>' +
        '· 点「继续」默认会读；明确点「不会」才进生字表。只打开页面或中途退出不计完成。<br>' +
        '· 展示累计已认识汉字、本站新增识字量、完成学习天数、本周目标与已学字列表。<br>' +
        '· 等级从 1 开始，仅按本站新学字数增长；基础已认识汉字不计入升级。<br><br>' +
        '<strong>周末复习</strong><br>' +
        '· 周六、周日共用一套复习，覆盖本周新字与新词；每天 3 字时约 37 题（认字全部覆盖，认词最多 8 题）。<br>' +
        '· 四关都带判分：<strong>听音选字</strong>（听读音选字，4 选 1）→ <strong>听词选词</strong>（听读音选词）→ <strong>选择正确词语组合</strong> → <strong>短句选词填空</strong>；干扰项已排除同音字词，听音不会分不出。<br>' +
        '· 每题必须选一个才能下一题；点「我不会」记为答错，并把该字词写进生字表；听不到声音可点「看拼音提示」（会记为用了提示）。<br>' +
        '· 做完给成绩单：总正确率、评级、每关对几题、答错的字词清单；家长中心「总览」可看最近 8 周正确率趋势。<br>' +
        '· 一题中不同词语可分别标记「不会」；进度随时保存，周六没做完周日继续；周六完成周日显示已完成。<br>' +
        '· 可再练一遍，但整个周末只发放一次任务奖励。<br><br>' +
        '<strong>阅读系统</strong><br>' +
        '· 每天优先推荐包含当天新字的完整故事或连贯篇章，不截取孤立句子；无匹配时安排历史类拓展阅读。<br>' +
        '· 阅读中点单字或选中多个字加入生字表；题库外汉字自动标拼音，可显示 / 隐藏拼音并朗读。<br>' +
        '· 每篇配帮助理解的图片；示意图统一标注「示意图 · 原创绘制」，用户提供的图标注「配图（用户提供）」，绝不冒充视频截图。<br>' +
        '· 历史故事支持每集上、下篇，每篇 14 页；已读完的原有整集保持原样，不强制拆篇。<br>' +
        '· 按顺序完成当前篇才解锁后续篇章；已读内容随时回看，回看不再获得任何奖励。<br>' +
        '· 视频流程：提取字幕 → 逐行校对（删脚注碎片、重复字幕、不通顺内容）→ 生成正式正文；未经校对的识别结果不当作正文。<br>' +
        '· 未提供的题库 / 故事 / 视频绝不声称已导入，一律先给出清晰导入入口。' +
      '</div></div>' +
      '<div class="card" style="margin-top:16px"><div class="eyebrow">操作方式 · 三端</div>' +
        '<div class="notice" style="line-height:2;margin-top:10px">' +
          '· 投影 / 电视（安卓 8.0）：推荐安装仓库 <code>android/</code> 出的投影 APK（原生接管遥控按键 + 原生中文 TTS + 全屏），在 GitHub Actions「构建投影 APK」出包，可预置服务器地址；也可装 Chrome（最高 138 版，139 起要求 Android 10）打开同一地址并点顶栏 <strong>TV</strong>。遥控器方向键移动焦点、确定键进入、返回键回上一页。<br>' +
          '· 手机 / 平板：触屏点按；底部导航固定。<br>' +
          '· 电脑：鼠标点击，也支持键盘方向键 + 回车。<br>' +
          '· 遥控器只给 keyCode（DPAD 19–23 / BACK 4）时也能识别，不依赖浏览器给出标准键名。' +
        '</div></div>' +
      '<div class="card" style="margin-top:16px"><div class="eyebrow">多设备同步与内容来源</div>' +
        '<div class="notice info" style="line-height:2;margin-top:10px">' +
          '· 同步跑在你自己的服务器（Docker：静态站点 + <code>/api/state</code>），不接第三方云服务；探测不到服务时自动退回纯本机。<br>' +
          '· 学习进度按字段合并（已学字、生字表、每日 / 周末记录、阅读进度、伙伴、奖励取并集），冲突时以服务器为准并自动重试；每台设备的 TV 模式与语音各自保留。<br>' +
          '· 本站<strong>不内置示例题库或演示故事</strong>：所有内容都来自你自己导入的字卡与故事，界面不会把任何内容标成「已导入」除非它确实是你给的；<code>dhjz/hanzi-study</code> 只在导入页提供格式适配入口，未直接采用其数据。<br>' +
          '· 拼音 / 数学 / 英语只预留位置、路由与数据空间，内容<strong>尚未开放</strong>，不显示任何虚构内容。' +
        '</div></div>' +
      '<div class="card" style="margin-top:16px"><div class="eyebrow">几个实现上的取舍（可讨论调整）</div>' +
        '<div class="notice warn" style="line-height:2;margin-top:10px">· 无第三方后端依赖；进度文件在你服务器挂载卷里，离线时本机照常可用。<br>' +
        '· 拼音词典内置 2 万余常用汉字（含声调），离线可用；多音字以「常见词表 + 家长词语级校正」兜底。<br>' +
        '· 朗读优先级：<strong>服务器代理的微软 Azure 神经语音</strong>（家长中心「朗读设置」配置一次、全设备共用，密钥只留服务器）→ 投影 APK 原生中文 TTS（<code>BeibeiNative.speak</code>）→ 浏览器内置普通话语音；老 WebView 播不了 mp3 时自动换 WAV，任一环节失败都会继续回退，不自带音频文件。<br>' +
        '· 每 5 个本站新学字升 1 级；每日完成 5 星 + 每新字 1 星，首次读完篇章 3 星，周末复习 10 星。<br>' +
        '· 站点不解码视频文件，需先自行提取字幕 / 识别文本再粘贴校对。<br>' +
        '· 「添加到主屏幕 / 离线缓存」需 HTTPS（compose 的 --profile https 用 Caddy 反代）；纯 HTTP 局域网仍可正常使用。</div></div>';
  }

  /* ================= 绑定 ================= */
  function bind(tab) {
    if (tab === 'import') {
      attachFile('#bank-file', '#bank-text'); attachFile('#story-file', '#story-text');
      U.$('#tpl-bank-json').onclick = function () { U.download('题库模板.json', D.templates.bankJSON); };
      U.$('#tpl-bank-text').onclick = function () { U.download('题库文本格式.txt', D.templates.bankText, 'text/plain'); };
      U.$('#tpl-story').onclick = function () { U.download('故事模板.json', D.templates.storyJSON); };
      U.$('#tpl-history').onclick = function () { U.download('历史故事模板.json', D.templates.historyJSON); };
      U.$('#bank-import').onclick = function () {
        var txt = U.$('#bank-text').value.trim();
        if (!txt) { BB.ui.toast('请先选择文件或粘贴内容'); return; }
        try {
          var bank = D.normalizeBank(txt);
          BB.ui.confirm({ title: '替换当前题库？', message: '将导入 ' + bank.volumes.length + ' 册，去重 ' + U.uniq(bank.volumes.reduce(function (a, v) { return a.concat(v.cards.map(function (c) { return c.char; })); }, [])).length + ' 字。当前题库会被替换（学习记录保留）。', okText: '确认导入' })
            .then(function (ok) {
              if (!ok) return;
              S.update(function (s) { s.bank = { volumes: bank.volumes, source: 'imported', importedAt: U.now() }; });
              D.invalidate(); BB.ui.toast('题库已导入'); BB.router.dispatch();
            });
        } catch (e) { BB.ui.toast('导入失败：' + e.message); }
      };
      U.$('#story-import').onclick = function () {
        var txt = U.$('#story-text').value.trim();
        if (!txt) { BB.ui.toast('请先选择文件或粘贴内容'); return; }
        var pack;
        try { pack = D.parseStoryInput(txt); } catch (e) { BB.ui.toast('导入失败：' + e.message); return; }
        var have = {};
        S.get().stories.forEach(function (x) { have[x.title] = 1; });
        var fresh = pack.stories.filter(function (x) { return !have[x.title]; });
        var skipped = pack.stories.length - fresh.length;
        if (!fresh.length) { BB.ui.toast('这 ' + pack.stories.length + ' 篇都已在故事库里（同名跳过），没有新增'); return; }
        var cardCount = pack.bank ? U.uniq(pack.bank.volumes.reduce(function (a, v) { return a.concat(v.cards.map(function (c) { return c.char; })); }, [])).length : 0;
        var bankEmpty = !S.get().bank.volumes.length;
        /* 只有在题库为空时才顺带导入字卡：合订本字卡的词语是空的（不猜词），
           不能悄悄把家长已经补好词语的题库换掉 */
        var takeBank = !!cardCount && bankEmpty;
        var msg = (pack.book ? '识别为合订本《' + pack.book + '》，' : '') +
          '将导入 <strong>' + fresh.length + ' 篇故事</strong>' + (skipped ? '（' + skipped + ' 篇同名已跳过）' : '') + '。' +
          (takeBank ? '<br>文件里还带 <strong>' + cardCount + ' 个新字</strong>，当前题库为空，会一并导入（词语留空，可在题库与字卡补充）。'
            : (cardCount ? '<br>文件里还带 ' + cardCount + ' 个新字，<strong>不会改动现有题库</strong>；需要的话到上方 ① 题库单独导入。' : ''));
        BB.ui.confirm({
          title: takeBank ? '导入故事 + 题库？' : '追加故事？',
          message: msg,
          okText: takeBank ? '一并导入' : '确认导入'
        }).then(function (ok) {
          if (!ok) return;
          S.update(function (s) {
            s.stories = s.stories.concat(fresh);
            if (takeBank) s.bank = { volumes: pack.bank.volumes, source: 'imported', importedAt: U.now(), note: pack.note };
          });
          if (takeBank) D.invalidate();
          BB.ui.toast('已导入 ' + fresh.length + ' 篇故事' + (skipped ? '，跳过 ' + skipped + ' 篇同名' : '') + (takeBank ? '，题库 ' + cardCount + ' 字' : ''));
          BB.router.dispatch();
        });
      };
      var bankClear = U.$('#bank-clear');
      if (bankClear) bankClear.onclick = clearBank;
      attachFile('#hzs-file', '#hzs-text');
      U.$('#hzs-import').onclick = function () {
        var txt = U.$('#hzs-text').value.trim();
        if (!txt) { BB.ui.toast('请先选择文件或粘贴 dataList 内容'); return; }
        try {
          var bank = D.parseHanziStudy(txt);
          var n = U.uniq(bank.volumes.reduce(function (a, v) { return a.concat(v.cards.map(function (c) { return c.char; })); }, [])).length;
          BB.ui.confirm({
            title: '按该格式适配导入？',
            message: '识别到 ' + n + ' 个去重汉字。这只是格式适配：词语与例句<strong>未经校对</strong>，导入后请在「题库与字卡」逐条校正；当前题库会被替换。',
            okText: '确认适配导入'
          }).then(function (ok) {
            if (!ok) return;
            S.update(function (s) {
              s.bank = { volumes: bank.volumes, source: 'imported', importedAt: U.now(), origin: bank.origin || 'format-adapter', note: bank.note || '待家长校正' };
            });
            D.invalidate(); BB.ui.toast('已按格式适配导入，请逐条校正'); BB.router.dispatch();
          });
        } catch (e) { BB.ui.toast('适配失败：' + e.message); }
      };
    }

    if (tab === 'sync') {
      U.$('#sync-copy').onclick = function () {
        var v = U.$('#sync-addr').value;
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(v);
          else { var el = U.$('#sync-addr'); el.select(); document.execCommand('copy'); }
          BB.ui.toast('访问地址已复制');
        } catch (e) { BB.ui.toast('复制失败，请手动选中地址'); }
      };
      U.$('#sync-now').onclick = function () {
        if (!BB.sync) return;
        BB.sync.pushNow().then(function () { BB.ui.toast('已发起同步'); BB.router.dispatch(); });
      };
      U.$('#sync-save').onclick = function () {
        if (!BB.sync) return;
        BB.sync.configure({
          enabled: true,
          serverUrl: U.$('#sync-server').value.trim(),
          pairCode: U.$('#sync-code').value.trim(),
          deviceName: U.$('#sync-name').value.trim() || '未命名设备',
          auto: U.$('#sync-auto').checked
        });
        BB.ui.toast('设置已保存，正在连接'); BB.router.dispatch();
      };
      U.$('#sync-off').onclick = function () {
        if (!BB.sync) return;
        BB.ui.confirm({ title: '关闭同步？', message: '这台设备将只使用本机存储，不再与其它设备共用进度。之后可随时重新开启。', okText: '关闭同步' })
          .then(function (ok) { if (ok) { BB.sync.disconnect(); BB.ui.toast('已关闭同步'); BB.router.dispatch(); } });
      };
    }

    if (tab === 'bank') {
      var bankClear2 = U.$('#bank-clear');
      if (bankClear2) bankClear2.onclick = clearBank;
      U.$$('[data-edit]').forEach(function (b) {
        b.onclick = function () { openCardEditor(b.getAttribute('data-vol'), b.getAttribute('data-edit')); };
      });
      U.$$('[data-addcard]').forEach(function (b) {
        b.onclick = function () { openCardEditor(b.getAttribute('data-addcard'), null); };
      });
      U.$$('[data-delvol]').forEach(function (b) {
        b.onclick = function () {
          BB.ui.confirm({ title: '删除这一册？', message: '该册全部字卡会被移除。', danger: true, okText: '删除' }).then(function (ok) {
            if (!ok) return;
            S.update(function (s) { s.bank.volumes = s.bank.volumes.filter(function (v) { return v.id !== b.getAttribute('data-delvol'); }); });
            D.invalidate(); BB.router.dispatch();
          });
        };
      });
      var addVol = U.$('#add-vol');
      if (addVol) addVol.onclick = function () {
        BB.ui.modal({
          title: '新增一册',
          body: '<div class="field"><label>册名</label><input type="text" id="nv-name" value="新的一册" data-autofocus></div>',
          foot: '<button class="btn btn-soft" data-no>取消</button><button class="btn btn-primary" data-yes>添加</button>',
          onMount: function (root) {
            root.querySelector('[data-no]').onclick = function () { BB.ui.closeModal(); };
            root.querySelector('[data-yes]').onclick = function () {
              var name = root.querySelector('#nv-name').value.trim() || '新的一册';
              S.update(function (s) { s.bank.volumes.push({ id: U.uid(), name: name, cards: [] }); });
              D.invalidate(); BB.ui.closeModal(); BB.router.dispatch();
            };
          }
        });
      };
    }

    if (tab === 'stories') {
      U.$('#ns-add').onclick = function () {
        var title = U.$('#ns-title').value.trim();
        var text = U.$('#ns-text').value.trim();
        if (!title || !text) { BB.ui.toast('请填写标题和正文'); return; }
        var type = U.$('#ns-type').value, theme = U.$('#ns-theme').value;
        var img = U.$('#ns-image').value.trim();
        var pages = text.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean).map(function (t) {
          return { text: t, scene: theme, image: img, caption: img ? '配图（用户提供）' : '示意图 · 原创绘制' };
        });
        var story = D.normalizeStories({
          title: title, type: type, theme: theme, summary: U.$('#ns-summary').value.trim(),
          source: 'imported', note: '完整篇章；未截取孤立句子。', pages: pages
        })[0];
        S.update(function (s) { s.stories.push(story); });
        BB.ui.toast('故事已添加'); BB.router.dispatch();
      };
      U.$$('[data-delstory]').forEach(function (b) {
        b.onclick = function () {
          BB.ui.confirm({ title: '删除这个故事？', message: '故事及其篇章会被移除，阅读进度也会一并清理。', danger: true, okText: '删除' }).then(function (ok) {
            if (!ok) return;
            S.update(function (s) {
              var id = b.getAttribute('data-delstory');
              s.stories = s.stories.filter(function (x) { return x.id !== id; });
              delete s.reading[id];
            });
            BB.router.dispatch();
          });
        };
      });
      U.$$('[data-split-story]').forEach(function (b) {
        b.onclick = function () {
          var story = D.storyById(b.getAttribute('data-split-story'));
          var part = D.partById(story, b.getAttribute('data-split-part'));
          BB.ui.confirm({ title: '拆分为上、下篇？', message: '每篇 14 页，共 28 页；已读完的整集不会强制拆篇。', okText: '确认拆分' }).then(function (ok) {
            if (!ok) return;
            var res = O.splitWholePart(story, part);
            if (!res.ok) BB.ui.toast(res.reason); else { BB.ui.toast('已拆分'); BB.router.dispatch(); }
          });
        };
      });
    }

    if (tab === 'subtitle') {
      attachFile('#sub-file', '#sub-text');
      U.$('#sub-create').onclick = function () {
        var txt = U.$('#sub-text').value.trim();
        if (!txt) { BB.ui.toast('请先粘贴或上传字幕内容'); return; }
        var lines = D.parseSrt(txt);
        if (!lines.length) { BB.ui.toast('没有提取到有效字幕行'); return; }
        S.update(function (s) {
          s.subtitleDrafts.unshift({
            id: U.uid(), title: U.$('#sub-title').value.trim() || '未命名字幕 ' + (s.subtitleDrafts.length + 1),
            rawLines: lines, cleanLines: [], status: 'raw', createdAt: U.now(), storyId: ''
          });
        });
        BB.ui.toast('已创建「原始识别 · 未校对」草稿，请逐行校对'); BB.router.dispatch();
      };
      U.$$('[data-proof]').forEach(function (b) { b.onclick = function () { openProof(b.getAttribute('data-proof')); }; });
      U.$$('[data-deldraft]').forEach(function (b) {
        b.onclick = function () {
          S.update(function (s) { s.subtitleDrafts = s.subtitleDrafts.filter(function (x) { return x.id !== b.getAttribute('data-deldraft'); }); });
          BB.router.dispatch();
        };
      });
    }

    if (tab === 'settings') {
      U.$('#set-daily-save').onclick = function () {
        var n = U.clamp(Number(U.$('#set-daily').value) || 2, 1, 8);
        S.update(function (s) { s.settings.dailyNewCount = n; });
        BB.ui.toast('已设为每天 ' + n + ' 个新字'); BB.router.dispatch();
      };
      U.$$('[data-base]').forEach(function (b) {
        b.onclick = function () {
          var ch = b.getAttribute('data-base');
          S.update(function (s) {
            var i = s.baselineKnown.indexOf(ch);
            if (i >= 0) s.baselineKnown.splice(i, 1); else s.baselineKnown.push(ch);
          });
          BB.router.dispatch();
        };
      });
      U.$('#set-display-save').onclick = function () {
        var rate = U.clamp(Number(U.$('#set-rate').value) || 0.85, 0.5, 1.5);
        var pmode = U.$('#set-pmode').value;
        var tv = U.$('#set-tv').checked;
        var voice = U.$('#set-voice') ? U.$('#set-voice').value : '';
        S.update(function (s) {
          s.settings.tvMode = tv; s.settings.speechRate = rate; s.settings.pinyinMode = pmode; s.settings.voiceURI = voice;
        });
        BB.ui.toast('显示与朗读设置已保存'); BB.router.dispatch();
      };
      U.$('#set-reset').onclick = function () {
        BB.ui.confirm({ title: '重置学习进度？', message: '会清空每日记录、周末复习、本站新学汉字、生字表、伙伴、奖励与阅读进度；题库与故事保留。', danger: true, okText: '确认重置' }).then(function (ok) {
          if (!ok) return;
          S.update(function (s) {
            s.days = {}; s.weekends = {}; s.learnedHere = {}; s.unknown = []; s.partners = [];
            s.reading = {}; s.rewards = { stars: 0, log: [] };
          });
          BB.ui.toast('学习进度已重置'); BB.router.dispatch();
        });
      };
    }

    if (tab === 'voice') {
      var preset = U.$('#az-voice-preset');
      if (preset) preset.onchange = function () {
        if (preset.value) U.$('#az-voice').value = preset.value;
      };
      U.$('#az-save').onclick = function () {
        var cfg = {
          region: U.$('#az-region').value.trim(),
          voice: U.$('#az-voice').value.trim()
        };
        var key = U.$('#az-key').value.trim();
        if (key) cfg.key = key;              // 留空 = 保留服务器上已有的 Key
        BB.azure.save(cfg).then(function () {
          S.update(function (s) { s.settings.azureVoice = cfg.voice; });
          BB.ui.toast('Azure 语音配置已保存，所有设备共用');
          BB.router.dispatch();
        }).catch(function (e) {
          BB.ui.toast('保存失败：' + (e && e.message ? e.message : '未知错误'));
        });
      };
      U.$('#az-test').onclick = function () {
        BB.azure.probe(true).then(function () {
          BB.ui.toast('正在试听（' + BB.speech.engine() + '）…');
          BB.speech.speak('你好，小朋友，我们一起学汉字吧');
        });
      };
      U.$('#az-retry').onclick = function () {
        BB.azure.retry().then(function () {
          BB.ui.toast('已重新连接 Azure 语音'); BB.router.dispatch();
        });
      };
      U.$('#az-refresh').onclick = function () {
        BB.azure.probe(true).then(function () { BB.router.dispatch(); });
      };
      U.$('#az-toggle').onclick = function () {
        var on = !BB.azure.status().serverEnabled;
        BB.azure.save({ enabled: on }).then(function () {
          BB.ui.toast(on ? '已启用微软 Azure 语音' : '已停用，改用系统语音');
          BB.router.dispatch();
        }).catch(function (e) {
          BB.ui.toast('操作失败：' + (e && e.message ? e.message : '未知错误'));
        });
      };
      U.$('#az-clear').onclick = function () {
        BB.ui.confirm({
          title: '清除服务器上的 Azure 密钥？',
          message: '清除后所有设备会回退到系统语音；学习进度与题库不受影响。',
          danger: true, okText: '确认清除'
        }).then(function (ok) {
          if (!ok) return;
          BB.azure.save({ key: '' }).then(function () {
            S.update(function (s) { s.settings.azureVoice = ''; });
            BB.azure.clearWavPreference();
            BB.ui.toast('已清除 Azure 配置'); BB.router.dispatch();
          }).catch(function (e) {
            BB.ui.toast('清除失败：' + (e && e.message ? e.message : '未知错误'));
          });
        });
      };
    }

    if (tab === 'data') {
      U.$('#dt-export').onclick = function () { U.download('贝贝学习中心-备份-' + U.dateKey() + '.json', S.exportData()); BB.ui.toast('备份已导出'); };
      attachFile('#dt-file', '#dt-text');
      U.$('#dt-import').onclick = function () {
        var txt = U.$('#dt-text').value.trim();
        if (!txt) { BB.ui.toast('请选择或粘贴备份文件'); return; }
        BB.ui.confirm({ title: '恢复备份？', message: '当前全部数据会被备份内容覆盖，请先导出当前数据。', danger: true, okText: '确认恢复' }).then(function (ok) {
          if (!ok) return;
          try { S.importData(txt); D.invalidate(); BB.ui.toast('备份已恢复'); BB.router.dispatch(); }
          catch (e) { BB.ui.toast('恢复失败：' + e.message); }
        });
      };
      U.$('#dt-clear').onclick = function () {
        BB.ui.confirm({ title: '清空全部数据？', message: '将回到全新未导入状态，所有内容不可恢复。', danger: true, okText: '确认清空' }).then(function (ok) {
          if (!ok) return;
          S.reset(); D.invalidate(); BB.ui.toast('已清空全部数据'); BB.router.go('/home');
        });
      };
    }
  }

  /* ================= 入口 ================= */
  BB.views.parent = function (ctx) {
    var tab = ctx.params.tab || 'overview';
    if (!TABS.some(function (t) { return t.id === tab; })) tab = 'overview';
    var body = {
      overview: viewOverview, import: viewImport, bank: viewBank, stories: viewStories,
      subtitle: viewSubtitle, settings: viewSettings, voice: viewVoice,
      sync: viewSync, subjects: viewSubjects,
      data: viewData, help: viewHelp
    }[tab]();
    BB.app.render(head() + tabsHtml(tab) + '<div id="parent-body">' + body + '</div>',
      { active: 'parent', title: '家长中心 · ' + (TABS.find(function (t) { return t.id === tab; }) || {}).label });
    bind(tab);
  };
})();
