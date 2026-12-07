/* 演示数据：仅用于体验功能，界面会显著标注「演示数据 · 非正式题库」。
   用户没有提供的题库/故事/视频一律不得声称已导入。 */
(function () {
  var BB = (window.BB = window.BB || {});
  var U = BB.utils;

  var BANK = {
    title: '贝贝演示字库',
    volumes: [
      { name: '第1册 · 自然', cards: [
        c('天', 'tiān', [['天空','tiān kōng'],['今天','jīn tiān']], ['今天天气好。','天空真蓝。']),
        c('地', 'dì',   [['大地','dà dì'],['地方','dì fang']], ['大地真宽。','山上有好地方。']),
        c('人', 'rén',  [['人们','rén men'],['好人','hǎo rén']], ['人们上山。','好人多。']),
        c('日', 'rì',   [['日出','rì chū'],['生日','shēng rì']], ['日出了。','今天是我的生日。']),
        c('月', 'yuè',  [['月亮','yuè liang'],['月光','yuè guāng']], ['月亮出来了。','月光很亮。']),
        c('水', 'shuǐ', [['河水','hé shuǐ'],['水果','shuǐ guǒ']], ['我喝水。','河水很大。']),
        c('火', 'huǒ',  [['火车','huǒ chē'],['大火','dà huǒ']], ['火车来了。','大火很红。']),
        c('山', 'shān', [['上山','shàng shān'],['大山','dà shān']], ['我们上山。','大山真高。']),
        c('木', 'mù',   [['木头','mù tou'],['树木','shù mù']], ['木头小小的。','山上有树木。']),
        c('口', 'kǒu',  [['开口','kāi kǒu'],['门口','mén kǒu']], ['开口说话。','门口有人。'])
      ]},
      { name: '第2册 · 我和家人', cards: [
        c('大', 'dà',   [['长大','zhǎng dà'],['大人','dà ren']], ['大山真大。','我长大了。']),
        c('小', 'xiǎo', [['小手','xiǎo shǒu'],['大小','dà xiǎo']], ['小手真小。','大小不一样。']),
        c('上', 'shàng',[['上山','shàng shān'],['上面','shàng miàn']], ['上山看日出。','上面有月亮。']),
        c('下', 'xià',  [['下山','xià shān'],['下面','xià miàn']], ['下山回家。','下面有水。']),
        c('手', 'shǒu', [['小手','xiǎo shǒu'],['手心','shǒu xīn']], ['小手拍一拍。','手心热热的。']),
        c('目', 'mù',   [['目光','mù guāng'],['题目','tí mù']], ['目光很好。','题目不难。']),
        c('爸', 'bà',   [['爸爸','bà ba'],['爸妈','bà mā']], ['爸爸上山。','爸妈爱我。']),
        c('妈', 'mā',   [['妈妈','mā ma']], ['妈妈喝水。']), // 只有一个真实词语：不硬凑
        c('好', 'hǎo',  [['好人','hǎo rén'],['好看','hǎo kàn']], ['好人多。','好看的月亮。']),
        c('我', 'wǒ',   [['我们','wǒ men'],['我家','wǒ jiā']], ['我们上山。','我家有爸爸和妈妈。']),
        c('乐', 'lè',   [['快乐','kuài lè'],['音乐','yīn yuè']], ['我很快乐。','音乐真好听。'], ['lè','yuè'])
      ]}
    ]
  };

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

  var STORIES = [
    {
      title: '上山看日出', type: 'story', theme: 'sunrise',
      summary: '和爸爸一起上山，看太阳慢慢出来。', source: 'demo',
      note: '完整故事，不是截取的孤立句子。',
      pages: [
        p('早上，日出了。', 'sunrise'),
        p('我和爸爸上山，脚下的大地真宽。', 'mountain'),
        p('山上有很多树木。', 'forest'),
        p('我们看见大河的水。', 'river'),
        p('月亮还在天边。', 'sunrise'),
        p('今天真好。', 'home')
      ]
    },
    {
      title: '月亮和水', type: 'story', theme: 'moon',
      summary: '晚上，月亮落在水上。', source: 'demo',
      note: '完整故事，不是截取的孤立句子。',
      pages: [
        p('天黑了，月亮出来了。', 'moon'),
        p('月光落在水上。', 'river'),
        p('水里有小小的月亮。', 'moon'),
        p('我用手摸一摸水。', 'river'),
        p('妈妈叫我回家。', 'home')
      ]
    },
    {
      title: '木头火车', type: 'story', theme: 'forest',
      summary: '一块大木头，变成小火车。', source: 'demo',
      note: '完整故事，不是截取的孤立句子。',
      pages: [
        p('爸爸有一块大木头。', 'forest'),
        p('小手把木头推上山。', 'mountain'),
        p('木头做成小火车。', 'home'),
        p('火车开到门口。', 'home'),
        p('我们都好快乐。', 'forest')
      ]
    },
    {
      title: '司马光砸缸', type: 'history', theme: 'history',
      summary: '历史小故事：遇到事情不慌张，先想办法。', source: 'demo',
      note: '历史类故事，每集分上、下篇，每篇 14 页。',
      episodes: [
        {
          title: '第1集',
          parts: [
            { title: '上篇', pages: pages([
              '很久以前，有个小朋友叫司马光。',
              '他和小伙伴在院子里玩。',
              '院子里有一口大水缸。',
              '水缸里装满了水。',
              '大家跑来跑去，很快乐。',
              '一个小朋友爬到缸边。',
              '他想看看缸里的水。',
              '脚下一滑，掉进了水缸。',
              '水很深，他大声喊救命。',
              '别的小朋友都吓坏了。',
              '有人跑去找大人。',
              '有人站在那里哭。',
              '司马光没有跑开。',
              '他看着大水缸，想了一个办法。'
            ], 'history') },
            { title: '下篇', pages: pages([
              '院子边有一块大石头。',
              '司马光跑过去搬石头。',
              '石头很重，他用力推。',
              '一下，两下，石头动了。',
              '他举起石头砸向水缸。',
              '「咚」的一声，缸破了。',
              '缸里的水一下流了出来。',
              '水少了，小伙伴露出头来。',
              '大家把他拉了上来。',
              '大人赶来了，都夸司马光。',
              '有人问他为什么不怕。',
              '他说：想办法比着急有用。',
              '这个故事一直传到今天。',
              '读完啦，你记住了吗？'
            ], 'history') }
          ]
        }
      ]
    }
  ];

  BB.demo = {
    note: '演示数据 · 非正式题库',
    load: function () {
      var bank = BB.data.normalizeBank(BANK);
      var stories = BB.data.normalizeStories(STORIES);
      BB.store.update(function (s) {
        s.bank = { volumes: bank.volumes, source: 'demo', importedAt: U.now() };
        s.stories = stories;
        s.introSeen = true;
      });
      BB.data.invalidate();
      return { chars: BB.data.bankCharCount(), stories: stories.length };
    },
    isDemo: function () { return BB.store.get().bank.source === 'demo'; }
  };
})();
