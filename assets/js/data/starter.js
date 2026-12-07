/* 内置起步字库：面向「一个字都不认识」的孩子，原创整理，可正式使用。
   明确标注来源：不是 dhjz/hanzi-study 的数据，也不是用户导入的题库。
   例句中超出字库的汉字会在阅读器里自动标注拼音，不为凑字硬编词语。 */
(function () {
  var BB = (window.BB = window.BB || {});
  var U = BB.utils;

  function c(ch, py, words, sentences, readings) {
    return {
      char: ch, pinyin: py,
      polyphonic: !!(readings && readings.length > 1),
      readings: readings || [py],
      words: words.map(function (w) { return { text: w[0], pinyin: w[1], sayAs: '' }; }),
      sentences: sentences
    };
  }
  function p(text, scene) { return { text: text, scene: scene || 'default', caption: '示意图 · 原创绘制' }; }
  function pages(list, scene) { return list.map(function (t) { return p(t, scene); }); }

  var BANK = {
    volumes: [
      { name: '第1册 · 天地人和我', cards: [
        c('人', 'rén', [['大人','dà ren'],['人们','rén men']], ['山上有人。','爸爸是大人。']),
        c('口', 'kǒu', [['开口','kāi kǒu'],['门口','mén kǒu']], ['我在门口。','开口说话。']),
        c('手', 'shǒu', [['小手','xiǎo shǒu'],['手心','shǒu xīn']], ['小手拍一拍。','我用手开门。']),
        c('大', 'dà',   [['大人','dà ren'],['大山','dà shān']], ['大山真大。','爸爸是大人。']),
        c('小', 'xiǎo', [['小手','xiǎo shǒu'],['小鸟','xiǎo niǎo']], ['小鸟真小。','小手真小。']),
        c('上', 'shàng',[['上山','shàng shān'],['上面','shàng miàn']], ['我们上山。','月亮在上面。']),
        c('下', 'xià',  [['下山','xià shān'],['下面','xià miàn']], ['下山回家。','水在下面。']),
        c('日', 'rì',   [['日出','rì chū'],['生日','shēng rì']], ['日出了。','今天是我的生日。']),
        c('月', 'yuè',  [['月亮','yuè liang'],['月光','yuè guāng']], ['月亮出来了。','月光很亮。']),
        c('水', 'shuǐ', [['喝水','hē shuǐ'],['河水','hé shuǐ']], ['我喝水。','河里有水。']),
        c('火', 'huǒ',  [['火车','huǒ chē'],['大火','dà huǒ']], ['火车来了。','大火很红。']),
        c('山', 'shān', [['大山','dà shān'],['上山','shàng shān']], ['山上有树木。','我们上山。']),
        c('木', 'mù',   [['木头','mù tou'],['树木','shù mù']], ['木头小小的。','山上有树木。']),
        c('天', 'tiān', [['天空','tiān kōng'],['今天','jīn tiān']], ['今天天气好。','天上有一朵白云。']),
        c('地', 'dì',   [['大地','dà dì'],['地上','dì shang']], ['大地真宽。','地上有一只小鸟。']),
        c('爸', 'bà',   [['爸爸','bà ba'],['爸妈','bà mā']], ['爸爸上山。','我爱爸爸。']),
        c('妈', 'mā',   [['妈妈','mā ma'],['爸妈','bà mā']], ['妈妈喝水。','妈妈爱我。']),
        c('我', 'wǒ',   [['我们','wǒ men'],['我家','wǒ jiā']], ['我们上山。','我家有爸爸和妈妈。']),
        c('你', 'nǐ',   [['你好','nǐ hǎo'],['你们','nǐ men']], ['你好！','你们好。']),
        c('好', 'hǎo',  [['好人','hǎo rén'],['好看','hǎo kàn']], ['好人多。','月亮真好看。'])
      ]},
      { name: '第2册 · 家里家外', cards: [
        c('一', 'yī',   [['一天','yī tiān'],['第一','dì yī']], ['一天，我和爸爸上山。','我家有一只小鸟。']),
        c('二', 'èr',   [['二月','èr yuè'],['十二','shí èr']], ['一、二、三。','二月里，山上还有雪。']),
        c('三', 'sān',  [['三个','sān gè'],['三月','sān yuè']], ['一、二、三，上山。','我有三个小木头。']),
        c('不', 'bù',   [['不要','bù yào'],['不好','bù hǎo']], ['我不怕。','今天不好。']),
        c('有', 'yǒu',  [['有人','yǒu rén'],['没有','méi yǒu']], ['山上有人。','我有一只小手。']),
        c('在', 'zài',  [['在家','zài jiā'],['现在','xiàn zài']], ['爸爸在家。','我现在上山。']),
        c('是', 'shì',  [['是的','shì de'],['不是','bù shì']], ['这是我的小手。','不是大山，是小山。']),
        c('的', 'de',   [['我的','wǒ de'],['好的','hǎo de']], ['这是我的小手。','好的，我们走。']),
        c('了', 'le',   [['好了','hǎo le'],['来了','lái le']], ['火车来了。','月亮出来了。']),
        c('和', 'hé',   [['和平','hé píng'],['和好','hé hǎo']], ['我和爸爸上山。','我和妈妈在家。']),
        c('中', 'zhōng',[['中间','zhōng jiān'],['中文','zhōng wén']], ['我在中间。','山中有水。']),
        c('门', 'mén',  [['门口','mén kǒu'],['开门','kāi mén']], ['门口有人。','我开门。']),
        c('家', 'jiā',  [['我家','wǒ jiā'],['回家','huí jiā']], ['我家有三口人。','下山回家。']),
        c('看', 'kàn',  [['看见','kàn jiàn'],['好看','hǎo kàn']], ['我看见月亮。','月亮真好看。']),
        c('见', 'jiàn', [['看见','kàn jiàn'],['再见','zài jiàn']], ['我看见一只小鸟。','再见！']),
        c('来', 'lái',  [['来了','lái le'],['回来','huí lái']], ['火车来了。','爸爸回来了。']),
        c('去', 'qù',   [['出去','chū qù'],['去年','qù nián']], ['我们上山去。','爸爸出去了。']),
        c('吃', 'chī',  [['吃饭','chī fàn'],['好吃','hǎo chī']], ['我吃饭。','水果真好吃。']),
        c('白', 'bái',  [['白云','bái yún'],['白天','bái tiān']], ['白天有太阳。','天上有一朵白云。']),
        c('云', 'yún',  [['白云','bái yún'],['云朵','yún duǒ']], ['白云在天上。','山上有云。']),
        c('乐', 'lè',   [['快乐','kuài lè'],['音乐','yīn yuè']], ['我很快乐。','音乐真好听。'], ['lè','yuè'])
      ]}
    ]
  };

  var STORIES = [
    {
      title: '上山看日出', type: 'story', theme: 'sunrise', source: 'starter',
      summary: '和爸爸一起上山，看太阳慢慢出来。',
      note: '完整篇章，不是截取的孤立句子。',
      pages: [
        p('早上，日出了。','sunrise'),
        p('我和爸爸上山，脚下的大地真宽。','mountain'),
        p('山上有很多树木。','forest'),
        p('我们看见天上的白云。','sunrise'),
        p('月亮还在天边。','sunrise'),
        p('今天真好，我很快乐。','home')
      ]
    },
    {
      title: '月亮和水', type: 'story', theme: 'moon', source: 'starter',
      summary: '晚上，月亮落在水上。',
      note: '完整篇章，不是截取的孤立句子。',
      pages: [
        p('天黑了，月亮出来了。','moon'),
        p('月光落在水上。','river'),
        p('水里有小小的月亮。','moon'),
        p('我用手摸一摸水。','river'),
        p('妈妈叫我回家。','home')
      ]
    },
    {
      title: '我家门口', type: 'story', theme: 'home', source: 'starter',
      summary: '门口来了一只小鸟。',
      note: '完整篇章，不是截取的孤立句子。',
      pages: [
        p('我家门口有一只小鸟。','home'),
        p('小鸟小小的，很好看。','home'),
        p('我开门，小鸟不飞。','home'),
        p('我给它一点水。','home'),
        p('妈妈说我是一个好人。','home')
      ]
    },
    {
      title: '孔融让梨', type: 'history', theme: 'history', source: 'starter',
      summary: '历史小故事：懂得把好的让给别人。',
      note: '历史类拓展阅读；每集分上、下篇，每篇 14 页。',
      episodes: [{
        title: '第1集', parts: [
          { title: '上篇', pages: pages([
            '古时候，有个小朋友叫孔融。',
            '他家有七个孩子。',
            '孔融排行第六。',
            '他从小就很懂礼貌。',
            '有一天，父亲带回一筐梨。',
            '梨子又大又黄。',
            '哥哥们都很高兴。',
            '父亲让孔融先挑。',
            '孔融走到筐边。',
            '他没有拿最大的。',
            '他挑了一个最小的梨。',
            '父亲觉得很奇怪。',
            '父亲问他为什么。',
            '孔融说：我年纪小，应该吃小的。'
          ], 'history') },
          { title: '下篇', pages: pages([
            '哥哥们听见了这句话。',
            '大家都夸孔融懂事。',
            '父亲也笑了。',
            '这件事传了出去。',
            '邻居们都知道孔融让梨。',
            '后来，孔融长大了。',
            '他读书很用功。',
            '他成了有名的人。',
            '这个故事一直传到今天。',
            '小朋友，你会怎么挑呢？',
            '大的梨让给谁？',
            '小的梨留给自己？',
            '想一想，再回答。',
            '读完啦，你记住了吗？'
          ], 'history') }
        ]
      }]
    }
  ];

  BB.starter = {
    note: '内置起步字库 · 原创整理（非外部题库导入）',
    origin: 'builtin-starter',
    load: function () {
      var bank = BB.data.normalizeBank(BANK);
      var stories = BB.data.normalizeStories(STORIES);
      BB.store.update(function (s) {
        s.bank = {
          volumes: bank.volumes, source: 'starter', importedAt: U.now(),
          origin: BB.starter.origin, note: BB.starter.note
        };
        s.stories = stories;
        s.introSeen = true;
      });
      BB.data.invalidate();
      return { chars: BB.data.bankCharCount(), stories: stories.length };
    },
    isStarter: function () { return BB.store.get().bank.source === 'starter'; }
  };
})();
