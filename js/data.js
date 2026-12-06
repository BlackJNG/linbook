/* 布克 AI —— 数据层：内置书源 / 拼音表 / 拼读练习 */

// ---------- 1. 内置书源（书名+封面+链接，不抓正文） ----------
// 说明：bookln / bookniu 为微信环境动态页，书名静态抓不到，先给可编辑占位，扫码后补全即可。
const DEFAULT_BOOKS = [
  {
    id: 'b1',
    title: '儿童自我保护启蒙绘本',
    author: '宝葫芦童书',
    emoji: 'shield',
    color: ['#FF9A8B', '#FF6A88'],
    tag: '微信合集',
    url: 'https://mp.weixin.qq.com/mp/appmsgalbum?__biz=MzI0MzYxNzc2OQ==&action=getalbum&album_id=2374926047869091843#wechat_redirect'
  },
  {
    id: 'b2',
    title: '拼音专项大挑战',
    author: '专项大挑战系列',
    emoji: 'abc',
    color: ['#43CEA2', '#185A9D'],
    tag: '专项训练',
    url: 'http://book.whbjswh.com/pages/nbook/spages?id=W4BcFG'
  },
  {
    id: 'b2m',
    title: '记忆力专项大挑战',
    author: '专项大挑战系列',
    emoji: 'brain',
    color: ['#A18CD1', '#7B68C8'],
    tag: '专项训练',
    url: 'http://book.whbjswh.com/pages/nbook/spages?id=25Bd88'
  },
  {
    id: 'b2v',
    title: '视觉专项大挑战',
    author: '专项大挑战系列',
    emoji: 'eye',
    color: ['#4FACFE', '#3B82D6'],
    tag: '专项训练',
    url: 'http://book.whbjswh.com/pages/nbook/spages?id=35BdSL'
  },
  {
    id: 'b2g',
    title: '迷宫专项大挑战',
    author: '专项大挑战系列',
    emoji: 'maze',
    color: ['#FFC93C', '#FF9A3C'],
    tag: '专项训练',
    url: 'http://book.whbjswh.com/pages/nbook/spages?id=X4BcPS'
  },
  {
    id: 'b2h',
    title: '听觉专项大挑战',
    author: '专项大挑战系列',
    emoji: 'ear',
    color: ['#FF6B9D', '#C44E79'],
    tag: '专项训练',
    url: 'http://book.whbjswh.com/pages/nbook/spages?id=45Bd7J'
  },
  {
    id: 'b2n',
    title: '数字专项大挑战（待补链接）',
    author: '专项大挑战系列',
    emoji: 'hash',
    color: ['#43CEA2', '#2FA37E'],
    tag: '专项训练',
    url: ''
  },
];

// ---------- 2. 拼音数据：speech 字段是给浏览器 TTS 用的谐音汉字，保证读音准确 ----------
const SHENGMU = [
  { p: 'b', say: '波', ex: '爸 bà' }, { p: 'p', say: '坡', ex: '妈 mā' },
  { p: 'm', say: '摸', ex: '马 mǎ' }, { p: 'f', say: '佛', ex: '飞 fēi' },
  { p: 'd', say: '得', ex: '大 dà' }, { p: 't', say: '特', ex: '兔 tù' },
  { p: 'n', say: '讷', ex: '牛 niú' }, { p: 'l', say: '勒', ex: '梨 lí' },
  { p: 'g', say: '哥', ex: '狗 gǒu' }, { p: 'k', say: '科', ex: '卡 kǎ' },
  { p: 'h', say: '喝', ex: '花 huā' }, { p: 'j', say: '基', ex: '鸡 jī' },
  { p: 'q', say: '七', ex: '气球' }, { p: 'x', say: '西', ex: '西瓜' },
  { p: 'zh', say: '知', ex: '猪 zhū' }, { p: 'ch', say: '吃', ex: '车 chē' },
  { p: 'sh', say: '狮', ex: '书 shū' }, { p: 'r', say: '日', ex: '热 rè' },
  { p: 'z', say: '资', ex: '字 zì' }, { p: 'c', say: '次', ex: '草 cǎo' },
  { p: 's', say: '思', ex: '三 sān' }, { p: 'y', say: '衣', ex: '鸭 yā' },
  { p: 'w', say: '屋', ex: '娃 wá' }
];

const YUNMU = {
  '单韵母': [
    { p: 'a', say: '啊' }, { p: 'o', say: '哦' }, { p: 'e', say: '鹅' },
    { p: 'i', say: '衣' }, { p: 'u', say: '乌' }, { p: 'ü', say: '鱼' }
  ],
  '复韵母': [
    { p: 'ai', say: '爱' }, { p: 'ei', say: '欸' }, { p: 'ui', say: '威' },
    { p: 'ao', say: '熬' }, { p: 'ou', say: '欧' }, { p: 'iu', say: '优' },
    { p: 'ie', say: '耶' }, { p: 'üe', say: '约' }, { p: 'er', say: '儿' }
  ],
  '前鼻韵母': [
    { p: 'an', say: '安' }, { p: 'en', say: '恩' }, { p: 'in', say: '因' },
    { p: 'un', say: '温' }, { p: 'ün', say: '晕' }
  ],
  '后鼻韵母': [
    { p: 'ang', say: '昂' }, { p: 'eng', say: '鞥' }, { p: 'ing', say: '英' },
    { p: 'ong', say: '轰' }
  ]
};

const ZHENGTI = [
  { p: 'zhi', say: '知' }, { p: 'chi', say: '吃' }, { p: 'shi', say: '狮' }, { p: 'ri', say: '日' },
  { p: 'zi', say: '资' }, { p: 'ci', say: '次' }, { p: 'si', say: '丝' },
  { p: 'yi', say: '衣' }, { p: 'wu', say: '屋' }, { p: 'yu', say: '鱼' },
  { p: 'ye', say: '耶' }, { p: 'yue', say: '月' }, { p: 'yuan', say: '冤' },
  { p: 'yin', say: '因' }, { p: 'yun', say: '云' }, { p: 'ying', say: '英' }
];

// 拼读小练习：声母+韵母 -> 音节 -> 例字
const PINDU_QUIZ = [
  { s: 'b', y: 'a', full: 'bā', word: '八', emoji: 'hash' },
  { s: 'm', y: 'a', full: 'mā', word: '妈', emoji: 'user' },
  { s: 'd', y: 'a', full: 'dà', word: '大', emoji: 'star' },
  { s: 'h', y: 'ua', full: 'huā', word: '花', emoji: 'brush' },
  { s: 'n', y: 'iu', full: 'niú', word: '牛', emoji: 'star' },
  { s: 'y', y: 'u', full: 'yú', word: '鱼', emoji: 'star' },
  { s: 'sh', y: 'u', full: 'shū', word: '书', emoji: 'book' },
  { s: 'x', y: 'i', full: 'xī', word: '西', emoji: 'star' },
  { s: 'l', y: 'i', full: 'lí', word: '梨', emoji: 'star' },
  { s: 't', y: 'u', full: 'tù', word: '兔', emoji: 'star' }
];

// ---------- 3. 原创点读文本（点单个字/词即发音，复刻"点哪里读哪里"体验） ----------
// 每篇：[{t:汉字/词, p:拼音}]，逐格点击 TTS 发音
const READ_TEXTS = [
  {
    id:'r1', title:'小星星', emoji:'star', tag:'儿歌',
    lines:[
      [{t:'一',p:'yī'},{t:'闪',p:'shǎn'},{t:'一',p:'yī'},{t:'闪',p:'shǎn'},{t:'亮',p:'liàng'},{t:'晶',p:'jīng'},{t:'晶',p:'jīng'}],
      [{t:'挂',p:'guà'},{t:'在',p:'zài'},{t:'天',p:'tiān'},{t:'边',p:'biān'},{t:'放',p:'fàng'},{t:'光',p:'guāng'},{t:'明',p:'míng'}]
    ]
  },
  {
    id:'r2', title:'春天来了', emoji:'brush', tag:'短文',
    lines:[
      [{t:'春',p:'chūn'},{t:'天',p:'tiān'},{t:'来',p:'lái'},{t:'了',p:'le'},{t:'小',p:'xiǎo'},{t:'草',p:'cǎo'},{t:'绿',p:'lǜ'},{t:'了',p:'le'}],
      [{t:'花',p:'huā'},{t:'儿',p:'ér'},{t:'开',p:'kāi'},{t:'了',p:'le'},{t:'小',p:'xiǎo'},{t:'鸟',p:'niǎo'},{t:'唱',p:'chàng'},{t:'歌',p:'gē'}]
    ]
  },
  {
    id:'r3', title:'拼音声调歌', emoji:'volume', tag:'拼音',
    lines:[
      [{t:'妈',p:'mā'},{t:'麻',p:'má'},{t:'马',p:'mǎ'},{t:'骂',p:'mà'}],
      [{t:'一',p:'yī'},{t:'移',p:'yí'},{t:'已',p:'yǐ'},{t:'意',p:'yì'}]
    ]
  },
  {
    id:'r4', title:'数一数', emoji:'hash', tag:'认知',
    lines:[
      [{t:'一',p:'yī'},{t:'二',p:'èr'},{t:'三',p:'sān'},{t:'四',p:'sì'},{t:'五',p:'wǔ'}],
      [{t:'六',p:'liù'},{t:'七',p:'qī'},{t:'八',p:'bā'},{t:'九',p:'jiǔ'},{t:'十',p:'shí'}]
    ]
  }
];


// ---------- 4. 学习/微信分类工具书（原版链接内嵌 / 微信打开） ----------
const TOOLS_BOOKS = [{"id":"t_py","title":"学拼音","cat":"学习","url":"https://mp.zhizhuma.com/webappv2/studySpell/index.htm","icon":"abc","kind":"embed"},{"id":"t_yyb","title":"学音标","cat":"学习","url":"https://mp.zhizhuma.com/webappv2/studyPhoneticSymbols/index.htm","icon":"abc","kind":"embed"},{"id":"t_zm","title":"学字母","cat":"学习","url":"https://apph5.bookln.cn/webappv2/learnLetters/index.htm","icon":"abc","kind":"embed"},{"id":"t_bh","title":"学笔画","cat":"学习","url":"https://mp.zhizhuma.com/webappv2/studyStroke/index.htm","icon":"brush","kind":"embed"},{"id":"t_pp","title":"学偏旁部首","cat":"学习","url":"https://mp.zhizhuma.com/webappv2/studyCharacter/index.htm","icon":"brush","kind":"embed"},{"id":"t_sz","title":"学数字","cat":"学习","url":"https://mp.bookln.cn/q?c=120N4MJR29F","icon":"hash","kind":"embed"},{"id":"t_hy","title":"学汉字","cat":"学习","url":"https://mp.bookln.cn/q?c=120MZZCY750","icon":"book","kind":"embed"},{"id":"t_yt","title":"汉语听写","cat":"学习","url":"https://mp.bookln.cn/q?c=120N00D4552","icon":"pen","kind":"embed"},{"id":"t_kw","title":"课文朗读","cat":"学习","url":"https://mp.bookln.cn/q?c=120N00EHF34","icon":"book","kind":"embed"},{"id":"t_eyt","title":"英语听写","cat":"学习","url":"https://mp.bookln.cn/q?c=120N84MT4A7","icon":"abc","kind":"embed"},{"id":"t_czd","title":"初中朗读","cat":"学习","url":"https://mp.bookln.cn/q?c=120N84O341B","icon":"book","kind":"embed"},{"id":"t_fy","title":"英汉互译","cat":"学习","url":"https://mp.zhizhuma.com/webappv2/translation/index.htm","icon":"abc","kind":"embed"},{"id":"t_xhy","title":"歇后语","cat":"学习","file":"games/歇后语常识包.html","icon":"book","kind":"local"},{"id":"t_wxcs","title":"文学常识","cat":"学习","file":"games/文学常识.html","icon":"book","kind":"local"},{"id":"t_bkcs","title":"百科常识","cat":"学习","file":"games/百科常识.html","icon":"eye","kind":"local"},{"id":"t_sp","title":"算盘","cat":"学习","file":"games/算盘.html","icon":"hash","kind":"local"},{"id":"t_rmb","title":"认识人民币","cat":"学习","file":"games/认识人民币.html","icon":"hash","kind":"local"},{"id":"t_fs","title":"分数配对","cat":"学习","file":"games/分数配对.html","icon":"hash","kind":"local"},{"id":"t_dbfs","title":"等比分数","cat":"学习","file":"games/等比分数.html","icon":"hash","kind":"local"},{"id":"t_cyc","title":"看视频猜成语","cat":"学习","file":"games/看视频猜成语.html","icon":"eye","kind":"local"},{"id":"t_jp","title":"键盘练习","cat":"学习","file":"games/键盘练习.html","icon":"abc","kind":"local"},{"id":"w_bhl","title":"宝葫芦图书·自我保护绘本","cat":"微信","url":"https://mp.weixin.qq.com/mp/appmsgalbum?__biz=MzI0MzYxNzc2OQ==&action=getalbum&album_id=2374926047869091843#wechat_redirect","icon":"shield","wx":true},{"id":"w_sync","title":"同步学习（书链）","cat":"微信","url":"https://mp.bookln.cn/webappv2/book/synchronousLearning.htm","icon":"book","wx":true},{"id":"w_dict","title":"单词听写","cat":"微信","url":"https://mp.zhizhuma.com/app/bukeai/packResDetail.htm?sceneId=15&activeSubSceneCode=dictation&f=1&chapterId=37446&learnPkgId=1395&channelCode=webappv2_syncLearTab_tools","icon":"abc","wx":true},{"id":"w_game","title":"剩余游戏","cat":"微信","url":"https://mp.zhizhuma.com/app/bukeai/packResDetail.htm?sceneId=15&activeSubSceneCode=remainingGames&f=1&chapterId=37529&learnPkgId=1397&channelCode=webappv2_syncLearTab_tools","icon":"trophy","wx":true}];
