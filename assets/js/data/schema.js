/* 数据层：题库/故事/字幕的导入格式、归一化与派生查询 */
(function () {
  var BB = (window.BB = window.BB || {});
  var U = BB.utils;
  var PY = BB.pinyin;

  function arr(v) { return Array.isArray(v) ? v : (v == null ? [] : [v]); }
  function first() { for (var i = 0; i < arguments.length; i++) if (arguments[i] != null && arguments[i] !== '') return arguments[i]; return ''; }

  /* ---------- 题库归一化 ---------- */
  function normWord(w, card) {
    if (typeof w === 'string') {
      var t = w.trim(); if (!t) return null;
      return { text: t, pinyin: PY.line(t), sayAs: '' };
    }
    if (!w || typeof w !== 'object') return null;
    var text = String(first(w.text, w.word, w.词, w.词语, w.字, '')).trim();
    if (!text) return null;
    return {
      text: text,
      pinyin: String(first(w.pinyin, w.py, w.拼音, PY.line(text))).trim(),
      sayAs: String(first(w.sayAs, w.读法, w.朗读文本, '')).trim()
    };
  }

  function normCard(c, idx, volId) {
    if (typeof c === 'string') c = { char: c };
    if (!c || typeof c !== 'object') return null;
    var ch = String(first(c.char, c.zi, c.字, c.汉字, c.text, '')).trim().slice(0, 1);
    if (!U.isHan(ch)) return null;
    var words = arr(first(c.words, c.词语, c.词, null)).map(function (w) { return normWord(w, c); }).filter(Boolean);
    // 去重
    var seen = {}; words = words.filter(function (w) { if (seen[w.text]) return false; seen[w.text] = 1; return true; });
    var sentences = arr(first(c.sentences, c.例句, c.sentence, null)).map(function (s) {
      return String(typeof s === 'object' && s ? first(s.text, s.句, '') : s).trim();
    }).filter(Boolean);
    var readings = arr(first(c.readings, c.多音字读音, c.读音, null)).map(function (r) { return String(r).trim(); }).filter(Boolean);
    var pinyin = String(first(c.pinyin, c.py, c.拼音, PY.dict(ch) || '')).trim();
    if (!readings.length) readings = [pinyin].filter(Boolean);
    return {
      id: String(first(c.id, '') || U.uid()),
      char: ch,
      pinyin: pinyin,
      readings: readings,
      polyphonic: !!(c.polyphonic || c.多音字 || readings.length > 1),
      words: words,
      sentences: sentences,
      volumeId: volId
    };
  }

  function normVolume(v, i) {
    if (Array.isArray(v)) return { id: 'v' + (i + 1), name: '第' + (i + 1) + '册', cards: v.map(function (c, j) { return normCard(c, j, 'v' + (i + 1)); }).filter(Boolean) };
    if (!v || typeof v !== 'object') return null;
    var id = String(first(v.id, '') || 'v' + (i + 1));
    var name = String(first(v.name, v.title, v.册, v.册名, '第' + (i + 1) + '册'));
    var raw = first(v.cards, v.字卡, v.chars, v.汉字, null);
    var cards = arr(raw).map(function (c, j) { return normCard(c, j, id); }).filter(Boolean);
    return { id: id, name: name, cards: cards };
  }

  /* 支持 JSON（多种字段别名）与纯文本行格式 */
  function parseBankText(txt) {
    var volumes = [], cur = null;
    String(txt).split(/\r?\n/).forEach(function (raw) {
      var line = raw.trim();
      if (!line || line.charAt(0) === ';') return;
      if (line.charAt(0) === '#' || /^第.+册/.test(line) && line.indexOf('|') < 0) {
        cur = { id: 'v' + (volumes.length + 1), name: line.replace(/^#\s*/, ''), cards: [] };
        volumes.push(cur); return;
      }
      if (!cur) { cur = { id: 'v1', name: '第1册', cards: [] }; volumes.push(cur); }
      var f = line.split('|').map(function (x) { return x.trim(); });
      if (!f[0]) return;
      var words = (f[2] || '').split(/[,，、\s]+/).filter(Boolean).map(function (w) {
        var wp = w.split(':');
        return { text: wp[0], pinyin: wp[1] || PY.line(wp[0]), sayAs: '' };
      });
      var card = normCard({
        char: f[0], pinyin: f[1] || PY.dict(f[0]) || '', words: words,
        sentences: f.slice(3).filter(Boolean)
      }, 0, cur.id);
      if (card) cur.cards.push(card);
    });
    return volumes.filter(function (v) { return v.cards.length; });
  }

  function normalizeBank(input) {
    var obj = input, source = 'imported';
    if (typeof input === 'string') {
      var t = input.trim();
      if (t.charAt(0) === '{' || t.charAt(0) === '[') {
        try { obj = JSON.parse(t); } catch (e) { throw new Error('JSON 解析失败：' + e.message); }
      } else {
        return { volumes: parseBankText(t), source: source };
      }
    }
    var rawVols;
    if (Array.isArray(obj)) {
      // 纯字卡数组 / 纯汉字数组 / 册数组
      if (obj.length && (typeof obj[0] === 'string' || (obj[0] && (obj[0].char || obj[0].字 || obj[0].汉字)))) {
        rawVols = [{ name: '第1册', cards: obj }];
      } else rawVols = obj;
    } else if (isLessonBook(obj)) {
      /* 合订本：把 daily.newChars 收成一册字卡 */
      var lb = lessonBookBundle(obj);
      if (lb.bank) return normalizeBank(lb.bank);
      rawVols = [];
    } else {
      rawVols = first(obj.volumes, obj.册, obj.books, obj.字库, null);
      if (!rawVols) rawVols = first(obj.cards, obj.字卡, null) ? [{ name: '第1册', cards: arr(first(obj.cards, obj.字卡)) }] : [];
      if (obj.source) source = String(obj.source);
    }
    var volumes = arr(rawVols).map(normVolume).filter(Boolean);
    if (!volumes.length) throw new Error('没有识别到任何有效字卡：需要 volumes[].cards，或「按天排课」的 days[].newChars');
    // 保证 id 唯一
    var ids = {};
    volumes.forEach(function (v, i) {
      if (!v.id || ids[v.id]) v.id = 'v' + (i + 1) + '_' + U.uid();
      ids[v.id] = 1;
      var cids = {};
      v.cards.forEach(function (c, j) {
        if (!c.id || cids[c.id]) c.id = 'c' + (i + 1) + '_' + (j + 1) + '_' + U.uid();
        cids[c.id] = 1; c.volumeId = v.id;
      });
    });
    return { volumes: volumes, source: source };
  }

  /* ---------- 参考字库格式适配（dhjz/hanzi-study 的 {w,y,p,s}） ----------
     只做「格式适配」：把 w=汉字 / y=拼音 / p=词语 / s=例句 转成本站字卡。
     该来源的例句大量超出零基础范围，导入后一律标注「待家长逐条校正」，
     绝不把适配结果说成已校对过的正式题库。 */
  function parseHanziStudy(txt) {
    var raw = String(txt || '');
    var blocks = raw.match(/\{[^{}]*\}/g) || [];
    var cards = [];
    function field(block, key) {
      var m = block.match(new RegExp('\\b' + key + '\\s*:\\s*[\'"]([^\'"]*)[\'"]'));
      return m ? m[1].trim() : '';
    }
    blocks.forEach(function (b) {
      var ch = field(b, 'w') || field(b, 'zi');
      if (!ch) return;
      var word = field(b, 'p'), sen = field(b, 's');
      cards.push({
        char: ch.charAt(0),
        pinyin: field(b, 'y'),
        words: word ? [{ text: word }] : [],
        sentences: sen ? [sen] : []
      });
    });
    if (!cards.length) throw new Error('没有识别到 {w: 汉字, y: 拼音, p: 词语, s: 例句} 格式的字表');
    var bank = normalizeBank({ volumes: [{ name: '参考字库格式适配 · 待校正', cards: cards }] });
    bank.note = '按 dhjz/hanzi-study 的 {w,p,s,y} 格式适配；例句与词语未经校对，请家长逐条校正后再给孩子使用。';
    bank.origin = 'hanzi-study-format-adapter';
    return bank;
  }

  /* ---------- 合订本（教材式题库）：days[] 一天 = 若干新字 + 一篇故事 ----------
     常见于「儿童识字故事题库·第N册」这类稿件：
     { type:'story-library', book, days:[{ day, newChars:[{char,pinyin}], story:{ title, summary, pages:[{text,scene}] } }] }
     它既没有 volumes/cards（题库格式），也没有 pages/parts/episodes（故事格式），
     所以「导入题库」报「没有识别到任何有效字卡」、「追加故事」静默得到 0 篇。这里做格式适配。 */
  function lessonList(obj) {
    if (!obj || typeof obj !== 'object') return null;
    var ds = first(obj.days, obj.lessons, obj.课程, obj.课次, obj.lessonList, null);
    return Array.isArray(ds) && ds.length ? ds : null;
  }
  function isLessonBook(obj) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return false;
    if (String(obj.type || '').toLowerCase() === 'story-library') return true;
    var ds = lessonList(obj);
    return !!(ds && ds.some(function (d) { return d && (d.story || d.pages); }));
  }
  function lessonNo(d, i) {
    var v = first(d && (d.day != null ? d.day : (d.lesson != null ? d.lesson : d.课)), 0);
    var n = Number(v);
    return n > 0 ? n : (i + 1);
  }
  function sentencesWith(texts, ch, limit) {
    var out = [], seen = {};
    texts.forEach(function (t) {
      String(t || '').split(/(?<=[。！？!?；;])/).forEach(function (s) {
        s = s.trim();
        if (!s || s.indexOf(ch) < 0 || s.length > 20 || seen[s]) return;
        seen[s] = 1; out.push(s);
      });
    });
    out.sort(function (a, b) { return a.length - b.length; });
    return out.slice(0, limit || 2);
  }
  function lessonBookBundle(obj) {
    var rows = (lessonList(obj) || []).slice();
    var bookName = String(first(obj.book, obj.title, obj.名称, '导入合订本'));
    /* 同一本合订本在每台设备上导入时，id 必须一致：
       否则多设备同步会把 67 篇并集去重失败变成 134 篇，重导入也会丢掉已读记录 */
    function stableId(prefix, no) {
      var s = bookName + '#' + no, h = 2166136261;
      for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
      return prefix + h.toString(36) + '-' + no;
    }
    var allTexts = [];
    rows.forEach(function (d) {
      var t = arr(d && d.story && first(d.story.pages, d.story.页, null)).map(function (p) {
        return String((p && p.text) || p || '');
      }).join('');
      if (t) allTexts.push(t);
    });
    var stories = [], cards = [];
    rows.forEach(function (d, i) {
      if (!d || typeof d !== 'object') return;
      var no = lessonNo(d, i);
      var story = (d.story && typeof d.story === 'object') ? d.story : {};
      var pages = arr(first(story.pages, story.页, null)).map(normPage).filter(Boolean);
      if (!pages.length && story.text) pages = splitTextToPages(String(story.text)).map(normPage).filter(Boolean);
      var chs = arr(first(d.newChars, d.chars, d.字卡, null)).map(function (x) {
        if (typeof x === 'string') return { char: x.trim().charAt(0), pinyin: '' };
        if (!x || typeof x !== 'object') return null;
        return { char: String(first(x.char, x.字, x.汉字, '')).trim().charAt(0), pinyin: String(first(x.pinyin, x.拼音, '')).trim() };
      }).filter(function (x) { return x && U.isHan(x.char); });
      if (pages.length) {
        stories.push({
          id: stableId('lb', no),
          title: String(first(story.title, '第' + no + '课')),
          type: 'story',
          summary: String(first(story.summary, '')),
          theme: String(first(pages[0].scene, story.theme, 'default')),
          source: 'imported',
          subtitleStatus: 'none',
          note: bookName + ' · 第' + no + '课',
          lesson: no,
          lessonChars: chs.map(function (x) { return x.char; }),
          book: bookName,
          parts: [{ id: stableId('lbp', no), episode: '', title: '第' + no + '课', pages: pages }]
        });
      }
      var pageTexts = pages.map(function (p) { return p.text; });
      chs.forEach(function (x) {
        cards.push({
          char: x.char,
          pinyin: x.pinyin || PY.dict(x.char) || '',
          words: [],   // 不从正文猜词：单字相邻组合常不是词、量词还容易注错音，留给家长在「题库与字卡」补
          sentences: sentencesWith(pageTexts.length ? pageTexts : allTexts, x.char, 2)
        });
      });
    });
    return {
      book: bookName,
      stories: stories,
      bank: cards.length ? { volumes: [{ name: bookName, cards: cards }], source: 'imported' } : null,
      note: '由「按天排课」合订本转换：新字带拼音与故事里的例句；词语留空（正文相邻双字常不是词、量词易注错音），可在「题库与字卡」补充。'
    };
  }

  /* ---------- 故事归一化 ---------- */
  function normPage(p, i) {
    if (typeof p === 'string') p = { text: p };
    if (!p || typeof p !== 'object') return null;
    var text = String(first(p.text, p.正文, p.content, p.句子, '')).trim();
    if (!text) return null;
    var image = String(first(p.image, p.配图, p.img, p.图, '')).trim();
    return {
      id: String(first(p.id, '') || U.uid()),
      text: text,
      image: image,
      scene: String(first(p.scene, p.theme, p.场景, 'default')),
      imageKind: image ? 'provided' : 'generated',
      caption: String(first(p.caption, p.图注, image ? '配图（用户提供）' : '示意图 · 原创绘制'))
    };
  }

  function normPart(p, i, episode) {
    if (Array.isArray(p)) return { id: 'p' + (i + 1), episode: episode || '', title: '第' + (i + 1) + '篇', pages: p.map(normPage).filter(Boolean) };
    if (!p || typeof p !== 'object') return null;
    var pages = arr(first(p.pages, p.页, p.内容, null)).map(normPage).filter(Boolean);
    if (!pages.length && p.text) pages = [{ id: U.uid(), text: String(p.text), image: '', scene: 'default', imageKind: 'generated', caption: '示意图 · 原创绘制' }];
    return {
      id: String(first(p.id, '') || U.uid()),
      episode: String(first(p.episode, p.集, episode, '')),
      title: String(first(p.title, p.篇, p.name, '第' + (i + 1) + '篇')),
      pages: pages
    };
  }

  function splitTextToPages(text, perPage) {
    var clean = String(text).replace(/\r/g, '').trim();
    var chunks = clean.split(/\n\s*\n|\n+/).map(function (s) { return s.trim(); }).filter(Boolean);
    if (chunks.length <= 1) {
      // 按句号切分并合并为每页 1-2 句
      var sents = clean.split(/(?<=[。！？!?；;])/).map(function (s) { return s.trim(); }).filter(Boolean);
      chunks = [];
      for (var i = 0; i < sents.length; i += 2) chunks.push(sents.slice(i, i + 2).join(''));
    }
    return chunks.map(function (t) { return { text: t, scene: 'default' }; });
  }

  function normalizeStory(obj, i) {
    if (typeof obj === 'string') obj = { title: '故事 ' + (i + 1), text: obj };
    if (!obj || typeof obj !== 'object') return null;
    var type = String(first(obj.type, obj.类型, 'story'));
    if (type !== 'history') type = 'story';
    var parts = [];
    var rawParts = first(obj.parts, obj.篇章, obj.篇, null);
    var rawEpisodes = first(obj.episodes, obj.集, obj.集数, null);
    if (Array.isArray(rawParts) && rawParts.length) {
      parts = rawParts.map(function (p, k) { return normPart(p, k, ''); }).filter(Boolean);
    } else if (Array.isArray(rawEpisodes) && rawEpisodes.length) {
      rawEpisodes.forEach(function (ep, ei) {
        var epName = String(first(ep && (ep.title || ep.name || ep.集名), '第' + (ei + 1) + '集'));
        var eps = first(ep && (ep.parts || ep.篇章), null);
        if (Array.isArray(eps) && eps.length) {
          eps.forEach(function (p, k) { var np = normPart(p, k, epName); if (np) parts.push(np); });
        } else {
          var pages = first(ep && (ep.pages || ep.页), ep && ep.text, null);
          var plist = Array.isArray(pages) ? pages.map(normPage).filter(Boolean) : splitTextToPages(String(pages || ''));
          parts.push({ id: U.uid(), episode: epName, title: '全集', pages: plist });
        }
      });
    } else {
      var rawPages = first(obj.pages, obj.页, null);
      var pl;
      if (Array.isArray(rawPages) && rawPages.length) pl = rawPages.map(normPage).filter(Boolean);
      else pl = splitTextToPages(String(first(obj.text, obj.正文, obj.content, ''))).map(normPage).filter(Boolean);
      parts = [{ id: U.uid(), episode: '', title: String(first(obj.title, obj.名称, '完整故事')), pages: pl }];
    }
    parts = parts.filter(function (p) { return p.pages && p.pages.length; });
    if (!parts.length) return null;
    var ids = {};
    parts.forEach(function (p, k) { if (ids[p.id]) p.id = U.uid(); ids[p.id] = 1; });
    return {
      id: String(first(obj.id, '') || U.uid()),
      title: String(first(obj.title, obj.名称, obj.name, '未命名故事 ' + (i + 1))),
      type: type,
      summary: String(first(obj.summary, obj.简介, obj.desc, '')),
      theme: String(first(obj.theme, obj.coverTheme, obj.场景, 'default')),
      source: String(first(obj.source, 'imported')),
      subtitleStatus: String(first(obj.subtitleStatus, 'none')),
      note: String(first(obj.note, obj.备注, '')),
      parts: parts
    };
  }

  function normalizeStories(input) {
    return parseStoryInput(input).stories;
  }

  /* 故事导入入口：返回 { stories, bank, book, note }
     · 普通故事：pages / parts / episodes
     · 合订本：days[].story（顺带解析出配套字卡，交给调用方决定是否导入题库） */
  function parseStoryInput(input) {
    var obj = input;
    if (typeof input === 'string') {
      var t = String(input).trim();
      if (t.charAt(0) !== '{' && t.charAt(0) !== '[') throw new Error('看起来不是 JSON：请选择 .json 文件，或粘贴以 { 开头的内容');
      try { obj = JSON.parse(t); } catch (e) { throw new Error('故事 JSON 解析失败：' + e.message); }
    }
    var pack = { stories: [], bank: null, book: '', note: '' };
    if (isLessonBook(obj)) {
      var lb = lessonBookBundle(obj);
      pack.stories = lb.stories;
      pack.bank = lb.bank;
      pack.book = lb.book;
      pack.note = lb.note;
    } else {
      var list = Array.isArray(obj) ? obj : (Array.isArray(obj && obj.stories) ? obj.stories : [obj]);
      pack.stories = list.map(normalizeStory).filter(Boolean);
    }
    if (!pack.stories.length) {
      throw new Error('没有识别到任何故事：需要 pages / parts / episodes 结构，或「按天排课」的 days[].story');
    }
    return pack;
  }

  /* ---------- 视频字幕：提取与校对 ---------- */
  function parseSrt(txt) {
    var lines = String(txt).replace(/\r/g, '').split('\n');
    var out = [];
    lines.forEach(function (l) {
      var s = l.trim();
      if (!s) return;
      if (/^\d+$/.test(s)) return;                                   // 序号
      if (/^\d{1,2}:\d{2}[:.]\d{2}[,.]\d{3}\s*-->/i.test(s)) return; // 时间轴
      if (/^\[?(字幕|subtitle|注|注释|脚注|画面|音效|music|www\.|http)/i.test(s)) return;
      s = s.replace(/<[^>]+>/g, '').replace(/\{[^}]*\}/g, '').trim();
      if (s) out.push(s);
    });
    return out;
  }

  function cleanLines(lines, opts) {
    opts = opts || {};
    var out = [], seen = {};
    lines.forEach(function (raw) {
      var s = String(raw || '').trim();
      if (!s) return;
      if (opts.removeFootnotes !== false) {
        if (/^[\d\s.，,。、；;：:！!？?\-—…·※*#<>【】\[\]()（）]+$/.test(s)) return; // 纯符号/数字碎片
        if (/^[①②③④⑤⑥⑦⑧⑨⑩⑭⑮⑯⑰⑱⑲⑳]/.test(s)) return;                       // 脚注编号
        if (/(字幕组|校对|翻译|时间轴|压制|www\.|\.com|@|公众号|识别结果|未经校对)/i.test(s)) return;
        if (s.length <= 1 && !U.isHan(s)) return;
      }
      var key = s.replace(/[\s，,。.！!？?、；;：:~～]/g, '');
      if (opts.removeDuplicates !== false) { if (seen[key]) return; seen[key] = 1; }
      out.push(s);
    });
    if (opts.mergeShort) {
      var merged = [], buf = '';
      out.forEach(function (s) {
        buf = buf ? buf + s : s;
        if (buf.length >= 8 || /[。！？!?]$/.test(s)) { merged.push(buf); buf = ''; }
      });
      if (buf) merged.push(buf);
      out = merged;
    }
    return out;
  }

  /* ---------- 派生查询 ---------- */
  var cache = { sig: '', cards: null, map: null };
  function sig() {
    var b = BB.store.get().bank;
    return b.source + '|' + b.volumes.length + '|' + b.volumes.map(function (v) { return v.cards.length; }).join(',');
  }
  function build() {
    var s = sig();
    if (cache.sig === s && cache.cards) return cache;
    var cards = [], map = {};
    BB.store.get().bank.volumes.forEach(function (v) {
      v.cards.forEach(function (c) {
        var item = { volumeId: v.id, volumeName: v.name, card: c };
        cards.push(item);
        if (!map[c.char]) map[c.char] = c;
      });
    });
    cache = { sig: s, cards: cards, map: map };
    return cache;
  }

  var D = (BB.data = {
    /* 模板与说明 */
    templates: {
      bankJSON: JSON.stringify({
        title: '示例字库',
        volumes: [
          {
            name: '第1册',
            cards: [
              { char: '天', pinyin: 'tiān', words: [{ text: '天空', pinyin: 'tiān kōng' }, { text: '今天', pinyin: 'jīn tiān' }], sentences: ['今天天气好。', '天空真蓝。'] },
              { char: '乐', pinyin: 'lè', polyphonic: true, readings: ['lè', 'yuè'], words: [{ text: '快乐', pinyin: 'kuài lè' }, { text: '音乐', pinyin: 'yīn yuè' }], sentences: ['我很快乐。'] }
            ]
          }
        ]
      }, null, 2),
      bankText: '# 第1册\n天|tiān|天空,今天|今天天气好。|天空真蓝。\n地|dì|大地,地方|大地真宽。\n乐|lè|快乐:kuài lè,音乐:yīn yuè|我很快乐。',
      storyJSON: JSON.stringify({
        title: '上山看日出', type: 'story', theme: 'sunrise', summary: '一个关于登山的小故事',
        pages: [
          { text: '早上，太阳出来了。', scene: 'sunrise', caption: '示意图 · 原创绘制' },
          { text: '我们一起上山。', scene: 'mountain' }
        ]
      }, null, 2),
      historyJSON: JSON.stringify({
        title: '历史小故事', type: 'history', theme: 'history',
        episodes: [
          { title: '第1集', parts: [
            { title: '上篇', pages: [{ text: '第1页正文。', scene: 'history' }] },
            { title: '下篇', pages: [{ text: '第1页正文。', scene: 'history' }] }
          ] }
        ]
      }, null, 2),
      videoGuide: '① 粘贴或上传字幕/识别文本（.srt / .txt / 直接粘贴）\n② 系统标注为「原始识别 · 未校对」，不可作为正式正文\n③ 逐行校对：删脚注碎片、重复字幕、不通顺内容\n④ 点击「校对完成，生成阅读材料」后才进入故事库\n提示：本站所有插图均标注为「示意图 · 原创绘制」或「配图（用户提供）」，绝不冒充视频截图。'
    },

    normalizeBank: normalizeBank,
    normalizeStories: normalizeStories,
    parseStoryInput: parseStoryInput,
    isLessonBook: isLessonBook,
    lessonBookBundle: lessonBookBundle,
    parseHanziStudy: parseHanziStudy,
    parseBankText: parseBankText,
    parseSrt: parseSrt,
    cleanLines: cleanLines,
    normPage: normPage,

    volumes: function () { return BB.store.get().bank.volumes; },
    allCards: function () { return build().cards; },
    charMap: function () { return build().map; },
    charPinyin: function (ch) { var c = build().map[ch]; return c ? c.pinyin : (PY.dict(ch) || ''); },
    bankChars: function () { return U.uniq(build().cards.map(function (x) { return x.card.char; })); },
    knownSet: function () { return new Set(D.bankChars()); },
    bankCharCount: function () { return D.bankChars().length; },

    cardOf: function (ch) { return build().map[ch] || null; },
    wordsOf: function (ch) {
      var c = D.cardOf(ch);
      return c ? c.words.map(function (w) { return { text: w.text, pinyin: w.pinyin, sayAs: w.sayAs, char: ch }; }) : [];
    },
    sentencesOf: function (ch) { var c = D.cardOf(ch); return c ? c.sentences.slice() : []; },
    allWords: function () {
      var out = [];
      build().cards.forEach(function (x) {
        x.card.words.forEach(function (w) { out.push({ text: w.text, pinyin: w.pinyin, sayAs: w.sayAs, char: x.card.char, volumeId: x.volumeId }); });
      });
      return out;
    },
    invalidate: function () { cache = { sig: '', cards: null, map: null }; },

    storyById: function (id) { return BB.store.get().stories.find(function (s) { return s.id === id; }) || null; },
    partsOf: function (story) { return story ? story.parts : []; },
    partById: function (story, pid) { return story ? story.parts.find(function (p) { return p.id === pid; }) || null : null; },
    partText: function (part) { return part ? part.pages.map(function (p) { return p.text; }).join('') : ''; },
    storyText: function (story) { return story ? story.parts.map(D.partText).join('') : ''; },
    /* 某篇章包含目标汉字的数量 */
    partHitCount: function (part, chars) {
      var t = D.partText(part), set = new Set(Array.from(t).filter(U.isHan)), n = 0;
      U.uniq(chars).forEach(function (c) { if (set.has(c)) n++; });
      return n;
    }
  });
})();
