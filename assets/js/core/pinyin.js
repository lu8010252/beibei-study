/* 拼音：离线词典 + 常见多音字/轻声词校正 + 阅读注音渲染 */
(function () {
  var BB = (window.BB = window.BB || {});
  var U = BB.utils;

  /* 常见多音字、轻声词：词 -> 逐字拼音（空格分隔，必须与字数一致） */
  var PHRASES = {
    '音乐':'yīn yuè','快乐':'kuài lè','长大':'zhǎng dà','长短':'cháng duǎn','长江':'cháng jiāng',
    '重复':'chóng fù','重要':'zhòng yào','重量':'zhòng liàng','发现':'fā xiàn','头发':'tóu fà',
    '睡觉':'shuì jiào','觉得':'jué de','银行':'yín háng','行走':'xíng zǒu','天空':'tiān kōng',
    '空气':'kōng qì','有空':'yǒu kòng','都是':'dōu shì','首都':'shǒu dū','还有':'hái yǒu',
    '归还':'guī huán','只是':'zhǐ shì','一只':'yī zhī','干净':'gān jìng','干活':'gàn huó',
    '出差':'chū chāi','参差':'cēn cī','好奇':'hào qí','好人':'hǎo rén','爱好':'ài hào',
    '少年':'shào nián','多少':'duō shǎo','教书':'jiāo shū','教室':'jiào shì','中间':'zhōng jiān',
    '中奖':'zhòng jiǎng','种子':'zhǒng zi','种树':'zhòng shù','背包':'bēi bāo','背后':'bèi hòu',
    '兴奋':'xīng fèn','高兴':'gāo xìng','便宜':'pián yi','方便':'fāng biàn','着急':'zháo jí',
    '看着':'kàn zhe','睡着':'shuì zháo','地方':'dì fang','得到':'dé dào','跑得':'pǎo de',
    '朋友':'péng you','衣服':'yī fu','月亮':'yuè liang','太阳':'tài yáng','时候':'shí hou',
    '什么':'shén me','我们':'wǒ men','你们':'nǐ men','他们':'tā men','喜欢':'xǐ huan',
    '爸爸':'bà ba','妈妈':'mā ma','哥哥':'gē ge','弟弟':'dì di','妹妹':'mèi mei',
    '星星':'xīng xing','石头':'shí tou','木头':'mù tou','里头':'lǐ tou','孩子':'hái zi',
    '桌子':'zhuō zi','椅子':'yǐ zi','尾巴':'wěi ba','耳朵':'ěr duo','眼睛':'yǎn jing',
    '知道':'zhī dào','明白':'míng bai','漂亮':'piào liang','休息':'xiū xi','消息':'xiāo xi',
    '东西':'dōng xi','告诉':'gào su','收拾':'shōu shi','舒服':'shū fu','糊涂':'hú tu',
    '葡萄':'pú tao','萝卜':'luó bo','玻璃':'bō li','钥匙':'yào shi','衣裳':'yī shang',
    '商量':'shāng liang','结实':'jiē shi','暖和':'nuǎn huo','热闹':'rè nao','马虎':'mǎ hu',
    '一起':'yī qǐ','不同':'bù tóng','不对':'bú duì','不要':'bú yào','一个':'yī gè',
    '了':'le','的':'de','地':'de','得':'de','着':'zhe'
  };
  /* 过滤掉字数与拼音数不一致的条目，防止错位 */
  var PHRASE_LIST = [];
  Object.keys(PHRASES).forEach(function (w) {
    var arr = PHRASES[w].trim().split(/\s+/);
    if (arr.length === Array.from(w).length) PHRASE_LIST.push({ w: w, py: arr });
  });
  PHRASE_LIST.sort(function (a, b) { return b.w.length - a.w.length; });

  var DICT = window.BB_PINYIN || {};

  function dictPy(ch) { return DICT[ch] || ''; }
  function cardPy(ch) {
    try {
      var m = BB.data && BB.data.charMap && BB.data.charMap();
      var c = m && m[ch];
      return c && c.pinyin ? c.pinyin : '';
    } catch (e) { return ''; }
  }

  var P = (BB.pinyin = {
    of: function (ch) { return cardPy(ch) || dictPy(ch) || ''; },
    dict: function (ch) { return dictPy(ch); },
    phrases: function () { return PHRASE_LIST; },

    /* 为一段文本逐字求拼音（先匹配多音词，再回退单字） */
    readings: function (text) {
      var chars = Array.from(String(text || ''));
      var res = new Array(chars.length).fill('');
      var used = new Array(chars.length).fill(false);
      for (var i = 0; i < chars.length; i++) {
        for (var k = 0; k < PHRASE_LIST.length; k++) {
          var p = PHRASE_LIST[k];
          var w = p.w;
          if (i + w.length > chars.length) continue;
          var match = true;
          for (var j = 0; j < w.length; j++) { if (chars[i + j] !== w[j] || used[i + j]) { match = false; break; } }
          if (!match) continue;
          for (var q = 0; q < w.length; q++) { res[i + q] = p.py[q]; used[i + q] = true; }
          i += w.length - 1;
          break;
        }
      }
      for (var n = 0; n < chars.length; n++) {
        if (used[n]) continue;
        if (U.isHan(chars[n])) res[n] = P.of(chars[n]);
      }
      return { chars: chars, pinyin: res };
    },

    /* 生成阅读注音 HTML。
       knownSet: 题库内汉字集合；mode: auto|all|hide
       每个汉字包成 .rz，data-ch 供点选加入生字表。 */
    html: function (text, knownSet, mode) {
      mode = mode || 'auto';
      var r = P.readings(text);
      var out = '';
      for (var i = 0; i < r.chars.length; i++) {
        var ch = r.chars[i];
        if (!U.isHan(ch)) { out += '<span class="plain">' + U.esc(ch) + '</span>'; continue; }
        var isOut = !(knownSet && knownSet.has(ch));
        var show = mode === 'all' || (mode === 'auto' && isOut);
        var py = show ? (r.pinyin[i] || '') : '';
        out += '<span class="rz' + (isOut ? ' out' : '') + '" data-ch="' + U.esc(ch) + '" data-py="' + U.esc(r.pinyin[i] || '') + '" role="button" tabindex="0" aria-label="' + U.esc(ch) + '">' +
          '<span class="rz-py' + (py ? '' : ' blank') + '">' + U.esc(py) + '</span>' +
          '<span class="rz-ch">' + U.esc(ch) + '</span></span>';
      }
      return out;
    },

    /* 给词语/句子生成带声调拼音串（用于字卡展示） */
    line: function (text) {
      var r = P.readings(text), a = [];
      for (var i = 0; i < r.chars.length; i++) {
        if (U.isHan(r.chars[i])) a.push(r.pinyin[i] || '·');
      }
      return a.join(' ');
    }
  });
})();
