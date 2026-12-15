// 《他所不知道的事 · 未读回响》Cinematic v0.5
// 多分支电影剧本：四条截然不同的雨夜走向 · 自说自话连发 · 「未读 ↔ 已读」反转 · 双人暗影分屏

window.CINEMA_SCRIPT = {
  voices: {
    narrator: { name: '', color: '#EAE3D5' },
    perception: { name: '知觉', color: '#8BB4C7' },
    ache: { name: '痛感回响', color: '#D17B6C' },
    warmth: { name: '余温', color: '#D4A86A' },
    composure: { name: '镇定', color: '#8EB397' }
  },

  // 四大主分支路线印记（显示在回忆档案桌上，方便重玩探索不同决策线）
  routeCatalog: [
    { id: 'early_bus', name: '先走一步的人', desc: '擦开雾窗或问过朋友后，不等他 19:22 的回音便提前登车出发。' },
    { id: 'missed_bus', name: '错过的末班车', desc: '困在屏幕的已读与未读里错过 19:25 大巴，在北口便利店冷白雨檐下面对拉扯或止损。' },
    { id: 'flipped_unread', name: '翻转的「未读」', desc: '按下手机勿扰键独自走完雨夜——这一次，换他的消息在你的锁屏上停留在“未读”。' },
    { id: 'quiet_pact', name: '二十二分钟的留白协议', desc: '既照顾好现场路线又留出免责空间，睡前达成第一份“忙时不必秒回”的默契。' }
  ],

  p00Beats: [
    {
      voice: 'narrator',
      text: '新城市的深夜。搬家纸箱半敞在脚边，台灯在木桌上照出一小圈暖黄。'
    },
    {
      voice: 'perception',
      text: '旧手机的备份卡在 62% 中断了。跨度两年的聊天记录碎成大段空白，桌上只留下两样实体旧物：一张夹着金黄银杏叶的异国登记回执（故事的第一天），和一张被雨水洇过的海岸支线车票（分手后的第四幕）。'
    },
    {
      voice: 'composure',
      text: '把夹着银杏叶的第一幕卷宗拖进台灯光圈，从 P01 开始；也可以直接从档案桌进入 P02 或第二幕 P05，或翻开「左物右史」物品档案。'
    }
  ],

  stationOpeningBeats: [
    {
      voice: 'narrator',
      text: '海汐小站，傍晚 18:12。暴雨砸在站台顶棚上，电子牌亮着红字：【海岸支线暂停运行】。'
    },
    {
      voice: 'warmth',
      text: '上个月在公园说好退回“朋友”了。可被困在陌生小站的第一秒，你的拇指还是悬在了置顶的“远岸”头像上方——旁边是熟悉这片海岸线的“灯友”，右上角则是手机的“勿扰模式”月亮图标。'
    }
  ],

  preReadImpulse: '早知道出门前看一眼天气预报了，全身都是潮气……',

  readFlipBeats: [
    {
      voice: 'perception',
      text: '18:26。灰色的“未读”当面跳成了“已读”。顶栏浮出“正在输入…”，亮了三秒，随着另一头列车驶入黑暗，彻底灭了。'
    },
    {
      voice: 'ache',
      text: '他看见了。甚至打了一半字又删掉了——因为已经不是恋人了，在犹豫该怎么跟现在的你划清界限吧。'
    },
    {
      voice: 'composure',
      text: '现在你站在分岔口上：是盯着这块屏幕继续自说自话等他给个交代，还是按下勿扰键、去擦开候车室玻璃上的白雾自己找路？'
    }
  ],

  // 自说自话连续气泡流
  monologueStreams: {
    breezy: [
      {
        text: '哈哈没事，候车室有顶棚，没淋着雨',
        afterVoice: 'warmth',
        afterBeat: '气泡发出去，停在灰色的“未读”上。你像在替他的沉默找台阶。'
      },
      {
        text: '刚看见角落还有卖热焙茶的自动贩卖机',
        afterVoice: 'perception',
        afterBeat: '第二条“未读”叠在下面。右边全是你自己的气泡，左边空荡荡的。'
      },
      {
        text: '啊不对，你今天傍晚是不是有组会汇报？',
        afterVoice: 'ache',
        afterBeat: '你甚至开始替他回答为什么不回你了。三条“未读”排成一列。'
      },
      {
        text: '那你先忙你的不用回我！我自己在站里问问路就好',
        afterVoice: 'composure',
        afterBeat: '自说自话到第四句，总算把免责的退路给双方都铺上了。'
      }
    ],
    vulnerable: [
      {
        text: '刚才看显示已读了……那边是不方便打字吗',
        afterVoice: 'ache',
        afterBeat: '上面是改不掉的“已读 18:26”，下面是孤零零挂着的“未读”。'
      },
      {
        text: '其实我也不是非要麻烦你帮我查车',
        afterVoice: 'ache',
        afterBeat: '越描越黑。只要他不点进来，那两个字就永远是“未读”。（趁还是未读，点标签还能撤回……）'
      },
      {
        text: '就是一个人被困在小站稍微有点懵',
        afterVoice: 'warmth',
        afterBeat: '这句倒是最真的实话。雨声把这句话衬得很轻。'
      },
      {
        text: '算了当我没说吧，抱歉打扰。',
        afterVoice: 'ache',
        afterBeat: '一个人自问自答完一整场委屈，最后自己把门关上了。'
      }
    ]
  },

  worldEvents: {
    fog_cleared: [
      {
        voice: 'narrator',
        text: '手掌擦过冰凉的玻璃，白雾散开一道湿漉漉的扇形。'
      },
      {
        voice: 'perception',
        text: '窗外值班亭的木牌露出来了：【19:25 车站北口加开海岸临客大巴，19:10 开始检票上车】。'
      },
      {
        voice: 'composure',
        text: '新选择解锁了——你现在就可以直接背上包去北口提前上车，根本不必留在原地干等他回消息。'
      }
    ],
    vending_tea: [
      {
        voice: 'narrator',
        text: '硬币滑进投币口，“咚”的一声闷响，一罐滚烫的焙茶滚进取物槽。'
      },
      {
        voice: 'warmth',
        text: '双手捧住铝罐的瞬间，冻僵的指尖回暖了，呼吸也慢了下来。'
      }
    ],
    corrupted_sheet: [
      {
        voice: 'perception',
        text: '纸页上印着导出中断的校验码：0x31、0x33、0x36……有些夜晚注定拼不回完整的原话了。'
      }
    ],
    cassette_switch: [
      '磁带翻到了 A 面：稀疏的雨夜毛毡钢琴。',
      '磁带切到了 B 面：像深夜小酒馆一样柔和的暖灯电钢和弦。',
      '按下了停止键：只留下窗外的雨声与房间呼吸。'
    ]
  },

  dengyouIntro: [
    {
      id: 'dy_0',
      sender: 'other',
      time: '昨天',
      text: '去海滨线玩记得带伞，那边傍晚天气说变就变～有事随时喊我！'
    }
  ],
  dengyouTapLine: '海汐站支线突然暴雨停运了……你上次去遇到过吗？',
  dengyouReplies: [
    '海汐站对吧！那条老支线一下大雨必停，千万别在站台傻等铁道修好。',
    '直接去【北口】坐 19:25 的海岸临客大巴，19:10 就开门检票能上车吹暖气了！快去占个靠窗座，上车跟我说一声！'
  ]
};
