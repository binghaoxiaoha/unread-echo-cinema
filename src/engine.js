// 《他所不知道的事 · 未读回响》Cinematic v0.6
// 支持从【第一幕 · 第一节 P01《城市同行》】按序游玩，并衔接【第四幕 · 切片 P22《雨中误读》】与跨幕回响

(function () {
  const SCRIPT = window.CINEMA_SCRIPT;
  const P01 = window.SCRIPT_P01;
  const ACT1 = window.SCRIPT_ACT1;
  const ACT2A = window.SCRIPT_ACT2A;
  const ACT2B = window.SCRIPT_ACT2B;
  const ITEMS = window.ITEMS_ARCHIVE;
  const SAVE_KEY = 'unread_echo_cinema_v6';

  function createState() {
    return {
      currentChapter: 'p01', // 'p01' | 'p22'
      phase: 'p00_intro',
      storyChapter: null,
      storyStep: 0,
      storyRoute: null,
      p02Flow: 'intro',
      p02ShareIndex: 0,
      p02Route: null,
      archiveItem: null,
      itemNotes: {},
      largeFont: false,

      reelHistory: [],
      beatQueue: [],

      // 通用时钟与手机状态
      clockMinutes: 16 * 60 + 15,
      phoneVisible: false,
      phoneTab: 'farshore', // P01: 'farshore' | 'oldpartner' ; P22: 'farshore' | 'dengyou'
      phoneUnread: false,
      farShoreTyping: false,
      farShoreSubstatus: '刚添加',

      // ============ P01 专属状态 ============
      p01FormFixed: false,
      p01BoughtPastry: false,
      p01OldPartnerOpened: false, // 点开标签即从「未读」变为对方眼里的「已读」！
      p01OldPartnerReplyMode: null, // null | 'honest_video' | 'tired_excuse'
      p01FlutterIdx: 0,
      p01Resolved: false,
      p01OldPartnerChat: JSON.parse(JSON.stringify(P01.oldPartnerInitialUnread)),

      // ============ P22 专属状态 ============
      hasWarmTea: false,
      wipedWindow: false,
      talkedDengyou: false,
      dndActive: false,
      sent1812First: false,
      sent1812Second: false,
      breezyIdx: 0,
      vulnerableIdx: 0,
      recalledUnreadCount: 0,
      recalledAfterReadAttempted: false,
      dengyouChat: JSON.parse(JSON.stringify(SCRIPT.dengyouIntro)),
      dengyouTyping: false,
      dengyouAsked: false,
      busEarlyReplied: false,
      streetResolved: false,
      innReplied: false,
      innWaitingReply: false,

      farShoreChat: [],

      // 归档与多分支跨幕记忆
      activeRoute: null,
      fearCrossedOut: false,
      epilogueNote: '',
      unlockedP01Routes: [],
      unlockedP22Routes: [],
      lastP01Echo: null,
      lastSealedNote: null
    };
  }

  let state = createState();
  let timers = [];
  let storyAdvanceTimer = null;

  function clearAllTimers() {
    timers.forEach((t) => clearTimeout(t));
    timers = [];
    if (storyAdvanceTimer) { clearTimeout(storyAdvanceTimer); storyAdvanceTimer = null; }
  }

  function loadSaved() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const p = JSON.parse(raw);
      if (p) {
        if (Array.isArray(p.unlockedP01Routes)) state.unlockedP01Routes = p.unlockedP01Routes;
        if (Array.isArray(p.unlockedP22Routes)) state.unlockedP22Routes = p.unlockedP22Routes;
        if (p.lastP01Echo) state.lastP01Echo = p.lastP01Echo;
        if (p.lastSealedNote) state.lastSealedNote = p.lastSealedNote;
      }
    } catch (e) {}
  }

  function saveProgress() {
    try {
      localStorage.setItem(
        SAVE_KEY,
        JSON.stringify({
          unlockedP01Routes: state.unlockedP01Routes,
          unlockedP22Routes: state.unlockedP22Routes,
          lastP01Echo: state.lastP01Echo,
          lastSealedNote: state.lastSealedNote
        })
      );
    } catch (e) {}
  }

  function unlockP01Stamp(routeId) {
    state.activeRoute = routeId;
    state.lastP01Echo = routeId;
    if (!state.unlockedP01Routes.includes(routeId)) {
      state.unlockedP01Routes.push(routeId);
    }
    saveProgress();
  }

  function unlockP22Stamp(routeId) {
    state.activeRoute = routeId;
    if (!state.unlockedP22Routes.includes(routeId)) {
      state.unlockedP22Routes.push(routeId);
    }
    saveProgress();
  }

  function formatClock(mins) {
    const m = Math.min(22 * 60, mins);
    const hh = String(Math.floor(m / 60)).padStart(2, '0');
    const mm = String(m % 60).padStart(2, '0');
    return `${hh}:${mm}`;
  }

  function enqueueBeats(beats, afterCb) {
    if (!beats || !beats.length) return;
    beats.forEach((b) => state.beatQueue.push(b));
    state._afterQueue = afterCb || null;
    stepNextBeat();
  }

  function stepNextBeat() {
    if (storyAdvanceTimer) { clearTimeout(storyAdvanceTimer); storyAdvanceTimer = null; }
    if (window.CinemaAudio) window.CinemaAudio.playStepSoft();
    if (state.beatQueue.length > 0) {
      const next = state.beatQueue.shift();
      state.reelHistory.push(next);
      render();
      scrollReel();
      if (state.phase.startsWith('story_') && state.beatQueue.length > 0) {
        const length = String(next.text || '').length;
        const delay = Math.max(3200, Math.min(7200, 2600 + length * 42));
        storyAdvanceTimer = setTimeout(() => { storyAdvanceTimer = null; stepNextBeat(); }, delay);
      }
      if (state.beatQueue.length === 0 && state._afterQueue) {
        const cb = state._afterQueue;
        state._afterQueue = null;
        cb();
        render();
      }
    }
  }

  function pushVoice(voice, text) {
    state.reelHistory.push({ voice, text });
    render();
    scrollReel();
  }

  function appendDivider() {
    state.reelHistory.push({ divider: true });
  }

  function scrollReel() {
    requestAnimationFrame(() => {
      const el = document.getElementById('reel-scroll');
      if (el) el.scrollTop = el.scrollHeight;
    });
  }

  function hasLocalBusIntel() {
    return state.wipedWindow || state.talkedDengyou;
  }

  function syncStage() {
    const stage = window.CinemaStage;
    if (!stage) return;

    if (state.phase === 'p00_intro' || state.phase === 'p00_free') {
      stage.scene = 'desk';
      stage.archiveReviewMode = false;
      stage.setFarShoreCut(null);
    } else if (state.phase === 'desk_epilogue') {
      stage.scene = 'desk';
      stage.archiveReviewMode = true;
      stage.reviewChapter = state.currentChapter;
      stage.fearCrossedOut = state.fearCrossedOut;
      stage.setFarShoreCut(null);
    } else if (state.phase.startsWith('story_')) {
      const scenes = { p02: state.p02Flow.startsWith('clinic') ? 'clinic_corridor' : 'library_beam', p03: 'train_journey', p04: 'museum_postcard', p05: 'skytree_walk', p06: 'room_firework_draft', p07: 'fireworks_bay', p08: 'post_and_map', p09: 'mountain_rain', p10: 'midnight_return' };
      stage.scene = scenes[state.storyChapter] || 'desk';
      stage.travelerGaze = state.phoneVisible ? 'phone' : 'window';
      stage.setFarShoreCut(null);
    } else if (state.phase === 'p01_avenue') {
      stage.scene = 'ginkgo_avenue';
      stage.p01FormFixed = state.p01FormFixed;
      stage.setFarShoreCut(null);
    } else if (state.phase === 'p01_crossing' || state.phase === 'p01_street_phone') {
      stage.scene = 'twilight_crossing';
      stage.p01BoughtPastry = state.p01BoughtPastry;
      stage.travelerGaze = state.phoneVisible ? 'phone' : 'window';
      stage.phoneUnread = !state.p01OldPartnerOpened;
      stage.setFarShoreCut(null);
    } else if (state.phase.startsWith('station_')) {
      stage.scene = 'station';
      stage.clockText = formatClock(state.clockMinutes);
      stage.hasWarmTea = state.hasWarmTea;
      stage.phoneUnread = state.phoneUnread;
      stage.travelerGaze = state.phoneVisible ? 'phone' : 'window';
    } else if (state.phase === 'bus_early' || state.phase === 'bus_normal') {
      stage.scene = 'bus';
    } else if (state.phase === 'street_missed') {
      stage.scene = 'street_rain';
      stage.hasWarmTea = state.hasWarmTea;
    } else if (state.phase.startsWith('inn_')) {
      stage.scene = 'inn';
    }

    if (window.CinemaAudio) {
      window.CinemaAudio.setScene(stage.scene === 'street_rain' ? 'station' : stage.scene);
    }
  }

  function preservePersistentFields() {
    return {
      unlockedP01Routes: state.unlockedP01Routes.slice(),
      unlockedP22Routes: state.unlockedP22Routes.slice(),
      lastP01Echo: state.lastP01Echo,
      lastSealedNote: state.lastSealedNote,
      largeFont: state.largeFont,
      reelHistory: state.reelHistory.slice()
    };
  }

  function applyPersistentFields(keep) {
    state.unlockedP01Routes = keep.unlockedP01Routes;
    state.unlockedP22Routes = keep.unlockedP22Routes;
    state.lastP01Echo = keep.lastP01Echo;
    state.lastSealedNote = keep.lastSealedNote;
    state.largeFont = keep.largeFont;
    state.reelHistory = keep.reelHistory;
  }

  // ================= 场景画布交互回调 =================
  function handleStageInteract(spotId) {
    if (window.CinemaAudio) window.CinemaAudio.init();

    if (spotId === 'cassette') {
      const track = window.CinemaAudio ? window.CinemaAudio.cycleTapeTrack() : 0;
      pushVoice('perception', SCRIPT.worldEvents.cassette_switch[track]);
      return;
    }

    if (state.phase.startsWith('story_')) {
      const handlers = {
        p02_note: () => { window.CinemaStage.p02NoteRead = true; runStoryBeats(ACT1.p02.noteInspectBeats, '手机的屏幕亮起，分享今天读到的段落'); },
        p03_book: () => { window.CinemaStage.p03BookTouched = true; runStoryBeats(ACT1.p03.bookTouchBeats, '继续'); },
        p04_postcard: () => { window.CinemaStage.p04PostcardWritten = true; runStoryBeats(ACT1.p04.postcardWriteBeats, '夜里'); },
        p05_bench: () => { window.CinemaStage.p05BootRested = true; runStoryBeats(ACT2A.p05.bootRestBeats, '继续走向夜塔'); },
        p07_earphone: () => { window.CinemaStage.p07EarphoneShared = true; runStoryBeats(ACT2A.p07.earphoneBeats, '仰头看第一束花火'); },
        p07_viewfinder: () => { window.CinemaStage.p07PhotoTaken = true; runStoryBeats(ACT2A.p07.firstFireworkBeats, '停一会儿'); },
        p08_boardgame: () => { window.CinemaStage.p08BoardgameGifted = true; runStoryBeats(ACT2B.p08.postOfficeBeats.concat(ACT2B.p08.planAndCableCarBeats), '缆车停运'); },
        p09_trail_rail: () => runStoryBeats(ACT2B.p09.trailOpeningBeats.concat(ACT2B.p09.afterTenSpeedBeats), '拥抱')
      };
      if (spotId === 'p02_note') { p02OpenNotes(); return; }
      if (spotId === 'clinic_door' && state.storyChapter === 'p02' && state.p02Flow === 'clinic_walk') { p02ArriveClinic(); return; }
      if (spotId === 'phone_hand' && state.storyChapter === 'p02') { p02StartSharing(); return; }
      if (spotId === 'phone_hand' || spotId === 'inn_phone') { state.phoneVisible = !state.phoneVisible; render(); return; }
      if (handlers[spotId]) { handlers[spotId](); return; }
    }

    if (spotId === 'corrupted_sheet') {
      enqueueBeats(SCRIPT.worldEvents.corrupted_sheet);
      return;
    }

    if (spotId === 'ginkgo_enter' || spotId === 'ginkgo_card') {
      if (state.phase === 'desk_epilogue') return;
      enterP01Chapter();
      return;
    }

    if (spotId === 'act2_enter' || spotId === 'act2_card') { startStoryChapter('p05'); return; }

    if (spotId === 'ticket_enter' || spotId === 'ticket') {
      if (state.phase === 'desk_epilogue') return;
      enterStation1812();
      return;
    }

    // P01 器物一：点击填错片假名的异国登记表
    if (spotId === 'p01_form') {
      if (state.p01FormFixed || state.phase !== 'p01_avenue') return;
      state.p01FormFixed = true;
      state.clockMinutes = 16 * 60 + 28;
      if (window.CinemaAudio) window.CinemaAudio.playStepSoft();
      syncStage();
      enqueueBeats(P01.formHelpedBeats);
      return;
    }

    // P01 器物二：点击街角秋栗点心铺买一盒回礼
    if (spotId === 'pastry_shop') {
      if (state.phase !== 'p01_street_phone' && state.phase !== 'p01_crossing') return;
      if (state.p01BoughtPastry) {
        pushVoice('warmth', '系着麻绳的秋栗点心盒已经在手心里了，纸盒还带着烘烤的余温。');
        return;
      }
      state.p01BoughtPastry = true;
      state.clockMinutes = 17 * 60 + 43;
      if (window.CinemaAudio) window.CinemaAudio.playVendingWarmCan();
      syncStage();
      enqueueBeats(P01.pastryBoughtBeats);
      return;
    }

    // P22 器物交互
    if (spotId === 'fog_cleared') {
      if (state.wipedWindow) return;
      state.wipedWindow = true;
      if (state.phase === 'station_free' || state.phase === 'station_dnd_walk') {
        state.clockMinutes = Math.min(19 * 60 + 12, state.clockMinutes + 6);
      }
      syncStage();
      enqueueBeats(SCRIPT.worldEvents.fog_cleared);
      return;
    }

    if (spotId === 'vending') {
      if (state.hasWarmTea) {
        pushVoice('warmth', '掌心里的焙茶罐还是温热的。');
        return;
      }
      state.hasWarmTea = true;
      if (window.CinemaAudio) window.CinemaAudio.playVendingWarmCan();
      if (state.phase === 'station_free' || state.phase === 'station_dnd_walk') {
        state.clockMinutes = Math.min(19 * 60 + 14, state.clockMinutes + 5);
      }
      syncStage();
      enqueueBeats(SCRIPT.worldEvents.vending_tea);
      return;
    }

    if (spotId === 'phone_hand' || spotId === 'inn_phone') {
      state.phoneVisible = true;
      state.phoneUnread = false;
      syncStage();
      render();
      return;
    }

    if (spotId === 'inn_lamp') {
      if (state.phase === 'inn_night' && !state.innReplied) {
        state.phoneVisible = true;
        render();
        return;
      }
      if (window.CinemaStage && window.CinemaStage.innLampOn) {
        window.CinemaStage.innLampOn = false;
        window.CinemaStage.setFarShoreCut(null);
        if (window.CinemaAudio) window.CinemaAudio.playCassetteClick();
        pushVoice('narrator', '“咔哒。”床头暖灯熄灭，临港町的雨声被关在窗外。');
        timers.push(setTimeout(() => enterDeskEpilogue(), 1200));
      }
      return;
    }

    if (spotId === 'fear_slip') {
      if (!state.fearCrossedOut) {
        state.fearCrossedOut = true;
        if (window.CinemaAudio) window.CinemaAudio.playStepSoft();
        syncStage();
        const msg =
          state.currentChapter === 'p01'
            ? '红铅笔划过便签。他那天的周到是真实的善意，不需要提前替它加上“命中注定”的滤镜。'
            : '红铅笔划过纸面。当年让你屏住呼吸的那行“已读”，终于不再是审判你的证词。';
        pushVoice('composure', msg);
      }
    }
  }

  const STORY = {
    p02: { data: () => ACT1.p02, scene: '图书馆', beats: 'openingBeats', action: '翻看阅读批注本', choices: ['把“他喜欢我”暂存为猜测', '温和问他是不是也这样照顾朋友', '把陪诊直接当成心意'] },
    p03: { data: () => ACT1.p03, scene: '短途列车', beats: 'openingBeats', action: '折角摘录这本书', choices: ['收起手机，先回复旧伴', '只围绕书页继续交流', '让两条消息都留在屏幕上'] },
    p04: { data: () => ACT1.p04, scene: '博物馆', beats: 'openingBeats', action: '一起写下明信片', choices: ['先结束旧关系，再靠近远岸', '问清“明年春天”的意思', '把那句话留在心里'] },
    p05: { data: () => ACT2A.p05, scene: '晴空塔与老街', beats: 'part1Beats', action: '接住他的文章反馈', choices: ACT2A.p05.articleReplyChoices.map(x => x.label) },
    p06: { data: () => ACT2A.p06, scene: '花火邀请草稿', beats: 'openingBeats', action: '编辑并发送邀请', choices: ['坦白说想和他看花火', '朋友推荐＋请吃饭＋哈哈哈', '商量着分担晚饭', '把邀请写得像顺路经过', '先存草稿，找灯友聊聊'] },
    p07: { data: () => ACT2A.p07, scene: '冬夜海湾', beats: 'prepBeats', action: '连接共享耳机，抬头看花火', choices: ['说出喜欢', '把话留到散场以后', '只说“看！花火！”'] },
    p08: { data: () => ACT2B.p08, scene: '邮局与山路', beats: 'postOfficeBeats', action: '拿出中文桌游', choices: ACT2B.p08.boardgameChoices.map(x => x.label) },
    p09: { data: () => ACT2B.p09, scene: '风雨山径', beats: 'trailOpeningBeats', action: '在雨里说出花火的含义', choices: ['十倍速说完，不要求即时答复', '停下来把想说的话慢慢说完', '先后退一步，承认自己太紧张'] },
    p10: { data: () => ACT2B.p10, scene: '凌晨街口', beats: 'midnightOpeningBeats', action: '走到路灯下见他', choices: ACT2B.p10.routeCatalog.map(x => x.name) }
  };

  function startStoryChapter(id) {
    state.storyChapter = id;
    state.storyStep = 0;
    state.storyRoute = null;
    state.currentChapter = id;
    state.phoneVisible = false;
    if (id === 'p02') { state.p02Flow = 'intro'; state.p02ShareIndex = 0; state.p02Route = null; }
    const config = STORY[id];
    state.phase = `story_${id}`;
    syncStage();
    let opening = config.data()[config.beats];
    if (id === 'p05') opening = opening.concat([{ voice: 'perception', tier: 'A', text: `远岸主动发来消息：「${ACT2A.p05.proactiveArticleMsg.text}」` }]);
    if (id === 'p06') opening = opening.concat([{ voice: 'ache', tier: 'B', text: `心里真正想说的是：「${ACT2A.p06.innerTruth}」` }]);
    runStoryBeats(opening, config.action);
  }

  function p02OpenNotes() {
    state.p02Flow = 'after_note';
    enqueueBeats(ACT1.p02.noteInspectBeats);
  }

  function p02StartSharing() {
    state.p02Flow = 'sharing';
    state.p02ShareIndex = 0;
    pushVoice('perception', '你抬起手机。屏幕上没有准备好的台词，只有刚读到、确实想和他分享的那句话。');
    render();
  }

  function p02SendShare() {
    const item = ACT1.p02.shareMonologues[state.p02ShareIndex];
    if (!item) return;
    pushVoice('warmth', `旅人 · ${item.text}`);
    pushVoice(item.afterVoice, `远岸 · ${item.reply}`);
    pushVoice('perception', item.afterBeat);
    state.p02ShareIndex += 1;
    if (state.p02ShareIndex >= ACT1.p02.shareMonologues.length) {
      state.p02Flow = 'clinic_offer';
      pushVoice('perception', '远岸把笔记本合上，起身走近了两步：“东门诊所四点半停诊。你要是难受，我陪你过去填问诊单？”');
      if (window.CinemaAudio) window.CinemaAudio.playMessageChime(true);
    }
    render();
  }

  function p02ChooseClinicRoute(index) {
    const route = ACT1.p02.routeCatalog[index] || ACT1.p02.routeCatalog[0];
    state.p02Route = route;
    state.storyRoute = route;
    state.activeRoute = route.id;
    state.p02Flow = 'clinic_walk';
    syncStage();
    const actions = [
      '你答应一起去。路上，你们仍聊着刚才那本书；那句邀请的原因没有被自动写成答案。',
      '你问：“你平时也会这样陪朋友去诊所吗？”他想了一下：“身边的人不舒服，我一般都会帮把手。你先去看诊吧。”',
      '你没有把心里的猜想说出口，只在心里把这次照顾记成偏爱。远岸把问诊单递来，没有替这份猜想作证。',
      '你说谢谢，接过他写好的症状备忘，约好在诊所门口见；问诊时由你自己说明身体状况。'
    ];
    enqueueBeats([{ voice: 'composure', tier: 'D', text: actions[index] }, ...ACT1.p02.clinicDecisionBeats,
      { voice: 'narrator', tier: 'D', text: '你们离开图书馆，沿银杏树影下的小路走向东门诊所。风从外套袖口钻进来，他把写有体温、症状和开始时间的纸递给你。诊所玻璃门里亮着冷白的灯。' }
    ]);
    render();
  }

  function p02FinishClinic(accompany) {
    state.p02Flow = 'complete';
    state.p02Accompanied = accompany;
    pushVoice('narrator', accompany
      ? '你请他陪你走到问诊台前。登记时，他站在半步外等你开口；医生问诊的内容留在诊室里，没有被这份陪伴代答。'
      : '你接过那张症状备忘，向他道谢后独自走进诊室。他留在门外，没有追问你想保留的部分。');
    pushVoice('warmth', accompany
      ? '走出诊室时，他把温水递给你。你记得的是一起走过来的事实，至于它意味着什么，仍由你决定。'
      : '看完诊，你在门口和他道别。照顾没有被兑换成承诺，你也没有因此欠下什么。');
    render();
  }

  function p02ArriveClinic() {
    state.p02Flow = 'clinic_arrival';
    enqueueBeats([{ voice: 'narrator', tier: 'A', text: '诊所走廊有淡淡的消毒水气味。远岸把问诊纸递给你，在候诊区停下脚步，把接下来的决定留给你。' }]);
    render();
  }

  function skipStoryBeats() {
    if (!state.phase.startsWith('story_')) return;
    if (storyAdvanceTimer) { clearTimeout(storyAdvanceTimer); storyAdvanceTimer = null; }
    while (state.beatQueue.length) state.reelHistory.push(state.beatQueue.shift());
    if (state._afterQueue) { const cb = state._afterQueue; state._afterQueue = null; cb(); }
    render(); scrollReel();
  }

  function renderStoryControls() {
    if (!state.phase.startsWith('story_')) return '';
    if (state.beatQueue.length) return `<div class="stage-story-actions"><span class="story-action-hint">画面正在展开</span><button class="story-action-btn story-skip-btn" data-action="story-skip">快进到动作</button></div>`;
    if (state.storyChapter === 'p02') {
      const buttons = {
        intro: [['翻看笔记本边的字句', 'p02-notes'], ['拿起手机，把读到的话发给远岸', 'p02-share-start']],
        after_note: [['把今天读到的句子发给远岸', 'p02-share-start']],
        sharing: [[state.p02ShareIndex === 0 ? '发送第一条分享' : '再分享一条刚读到的句子', 'p02-send-share']],
        clinic_offer: ACT1.p02.routeCatalog.map((r, i) => [
          ['好，一起去；我现在不太舒服。', '问他平时是否也会陪朋友看诊', '把这份照顾记成特别的信号', '接过症状备忘，自己进诊室'][i], `p02-route-${i}`
        ]),
        clinic_walk: [['到诊所门口了', 'p02-arrive']],
        clinic_arrival: [['请他陪你走到问诊台前', 'p02-accompany'], ['谢谢他陪到门口，自己进去问诊', 'p02-alone']],
        complete: [['夜车已经进站 · 继续 P03《远方陪伴》', 'p02-to-p03']]
      }[state.p02Flow] || [];
      return `<div class="stage-story-actions"><span class="story-action-hint">${state.p02Flow.startsWith('clinic') ? '东门诊所 · 16:10' : '老图书馆 · 14:10'}</span>${buttons.map(([label, id], i) => `<button class="story-action-btn ${i === 0 ? 'primary' : ''}" data-story-action="${id}">${label}</button>`).join('')}</div>`;
    }
    const cfg = STORY[state.storyChapter];
    if (state.storyChapter === 'p10' && state.storyPrompt === '走到路灯下见他') {
      return `<div class="stage-story-actions"><button class="story-action-btn primary" data-action="story-reveal">走到街口，看他写来的消息</button></div>`;
    }
    if (state.storyStep === 0 && cfg.choices) {
      return `<div class="stage-story-actions"><span class="story-action-hint">动作会留下不同的回声</span>${cfg.choices.map((x, i) => `<button class="story-action-btn" data-story-choice="${i}">${x}</button>`).join('')}</div>`;
    }
    if (state.storyPrompt) return `<div class="stage-story-actions"><button class="story-action-btn primary" data-action="story-action">${state.storyPrompt}</button></div>`;
    return '';
  }

  function runStoryBeats(beats, prompt) {
    if (!beats || !beats.length) { state.storyStep += 1; render(); return; }
    state.storyPrompt = prompt;
    enqueueBeats(beats);
    render();
  }

  function chooseStoryAction(index) {
    const id = state.storyChapter;
    const config = STORY[id];
    const data = config.data();
    if (state.storyStep > 0 && id === 'p05') { state.storyStep = 0; startStoryChapter('p06'); return; }
    if (state.storyStep > 0 && id === 'p06') { state.storyStep = 0; startStoryChapter('p07'); return; }
    if (state.storyStep > 0 && id === 'p07') { state.storyStep = 0; startStoryChapter('p08'); return; }
    if (state.storyStep > 0 && id === 'p08') { state.storyStep = 0; startStoryChapter('p09'); return; }
    if (state.storyStep > 0 && id === 'p09') { state.storyStep = 0; startStoryChapter('p10'); return; }
    const choice = config.choices[index] || config.choices[0];
    state.storyRoute = data.routeCatalog[Math.min(index, data.routeCatalog.length - 1)];
    state.activeRoute = state.storyRoute && state.storyRoute.id;
    state.storyStep += 1;
    pushVoice('composure', `你的动作留下了痕迹：${choice}。这会改变你如何进入下一段记忆。`);
    if (id === 'p05') {
      const reply = data.articleReplyChoices[index] || data.articleReplyChoices[0];
      pushVoice(reply.voice, `你发出：「${reply.selfText}」远岸回：「${reply.fsReply}」${reply.beat}`);
    } else if (id === 'p06') {
      const texts = [data.directText, data.canonText, data.equalText, data.overExcuseText, '你先把邀请存进草稿，第二天和灯友聊过后再发出。'];
      pushVoice('perception', `你发送：「${texts[index] || data.equalText}」远岸回复：「${index === 1 ? data.farShoreReplyCanon : data.farShoreReplyDirect}」`);
    } else if (id === 'p08') {
      const pick = data.boardgameChoices[index] || data.boardgameChoices[0];
      pushVoice('warmth', pick.note || pick.label);
    }
    if (id === 'p02') startStoryChapter('p03');
    else if (id === 'p03') startStoryChapter('p04');
    else if (id === 'p04') startStoryChapter('p05');
    else if (id === 'p05') { runStoryBeats(data.skytreeInviteBeats.concat(data.skytreeWalkBeats), '继续到 P06 花火邀请'); }
    else if (id === 'p06') { runStoryBeats([{ voice: 'perception', tier: 'A', text: data.farShoreReplyCanon }, ...data.openingBeats.slice(-1)], '继续到 P07 花火现场'); }
    else if (id === 'p07') { runStoryBeats(data.secondPauseBeats.concat(data.thirdPauseBeats), '继续到 P08 告白预案'); }
    else if (id === 'p08') { runStoryBeats(data.cableCarShockBeats, '继续到 P09 风雨山径'); }
    else if (id === 'p09') { runStoryBeats(data.embraceSceneBeats, '继续到 P10 凌晨折返'); }
    else if (id === 'p10') {
      state.phase = 'p00_free'; state.storyChapter = null;
      const final = data.routeCatalog[Math.min(index, data.routeCatalog.length - 1)];
      state.activeRoute = final.id;
      pushVoice('warmth', `档案暂存：「${final.name}」。这不是结局判分，而是你们此刻共同选择的关系起点。`);
      syncStage(); render();
    }
  }

  function openItemsArchive() {
    state.archiveItem = state.archiveItem || ITEMS.catalog[0].id;
    render();
  }

  function renderItemsArchive() {
    if (!state.archiveItem) return '';
    const item = ITEMS.catalog.find(x => x.id === state.archiveItem) || ITEMS.catalog[0];
    return `<div class="cinema-modal-backdrop" data-action="close-archive"><section class="cinema-modal-panel" onclick="event.stopPropagation()"><header class="cm-header"><span class="cm-title">左物右史 · 物品档案</span><button class="ghost-btn" data-action="close-archive">合上</button></header><div class="cm-body item-split-layout"><nav class="item-left-list">${ITEMS.catalog.map(x => `<button class="item-tab-btn ${x.id === item.id ? 'active' : ''}" data-item-id="${x.id}">${x.name}</button>`).join('')}</nav><article class="item-right-history"><div class="milestone-summary-card"><b>现在状态</b><p>${item.defaultStatus}</p><b>归属</b><p>${item.owner}</p><b>相关章节</b><p>${item.chapters}</p></div><b>可以确认的经历</b>${item.confirmedFacts.map(x => `<p class="item-fact-block">${x}</p>`).join('')}<b>我的解释 · 个人批注</b><p>${item.defaultInterpretation}</p><textarea id="item-note" class="archive-note-input" rows="3" placeholder="写下你的解释；它不是对方心意的事实">${state.itemNotes[item.id] || ''}</textarea><button class="ghost-btn" data-action="save-item-note">保存这条批注</button></article></div></section></div>`;
  }

  // =========================================================================
  // 第一幕 · 第一节 P01《城市同行》完整剧情与四分支控制器
  // =========================================================================

  function enterP01Chapter() {
    clearAllTimers();
    const keep = preservePersistentFields();
    state = createState();
    applyPersistentFields(keep);

    state.currentChapter = 'p01';
    state.phase = 'p01_avenue';
    state.clockMinutes = 16 * 60 + 15;
    state.farShoreChat = JSON.parse(JSON.stringify(P01.farShoreInitialChat));
    state.epilogueNote = '异国的第一个秋日傍晚，金黄银杏叶和街角那一步换侧挡车，是我第一次强烈感到被接住——也是道德摇摆的起点。';

    if (window.CinemaStage) {
      window.CinemaStage.p01FormFixed = false;
      window.CinemaStage.p01Protected = false;
      window.CinemaStage.p01ShieldAnim = 0;
      window.CinemaStage.p01HeadlightSweep = -1;
      window.CinemaStage.p01BoughtPastry = false;
    }

    appendDivider();
    syncStage();
    enqueueBeats(P01.avenueIntroBeats);
  }

  // 从银杏办事大厅迈入暮色街口（触发「街头保护」动画！）
  function stepIntoTwilightCrossing() {
    state.phase = 'p01_crossing';
    state.clockMinutes = 17 * 60 + 28;
    syncStage();
    appendDivider();

    if (window.CinemaAudio) window.CinemaAudio.playStreetBellWhoosh();
    if (window.CinemaStage) window.CinemaStage.triggerP01ProtectionSweep();

    enqueueBeats(P01.crossingProtectionBeats, () => {
      state.phase = 'p01_street_phone';
      state.clockMinutes = 17 * 60 + 40;
      state.farShoreSubstatus = '刚添加 · 站在三步外路灯下';
      enqueueBeats(P01.phoneMomentBeats, () => {
        state.phoneVisible = true;
        state.phoneTab = 'farshore';
        syncStage();
        render();
      });
    });
  }

  // P01 切换手机标签：若首次点开「旧伴」标签，旧伴的两条未读立即跳变为「已读」！
  function switchP01Tab(tabName) {
    state.phoneTab = tabName;
    if (window.CinemaAudio) window.CinemaAudio.playKeyTap();

    if (tabName === 'oldpartner' && !state.p01OldPartnerOpened) {
      state.p01OldPartnerOpened = true;
      if (window.CinemaAudio) window.CinemaAudio.playReadFlip();
      syncStage();
      pushVoice(
        'perception',
        '手指点进置顶对话框的那一秒，旧伴那边跳出了“已读”。现在不回一句，就变成真正的“已读不回”了。'
      );
    }
    render();
  }

  // P01 回复旧伴的两种态度：坦诚约晚上视频 vs 借口太累推掉视频
  function replyOldPartnerInP01(mode) {
    if (state.p01OldPartnerReplyMode) return;
    state.p01OldPartnerReplyMode = mode;

    const text =
      mode === 'honest_video'
        ? '手续办完啦！刚在窗口差点填错假名，幸好遇到个热心同胞顺路指了车站方向。我快到地铁口了，回宿舍给你拨视频看新书架！'
        : '手续总算跑完了……今天折腾得实在太累了，今晚先不视频啦，我回去洗洗早点睡。';

    const msgObj = {
      id: 'op_self_1',
      sender: 'self',
      time: '17:42',
      text,
      readState: 'unread',
      readLabel: '未读',
      justFlipped: false
    };
    state.p01OldPartnerChat.push(msgObj);
    if (window.CinemaAudio) window.CinemaAudio.playBubbleSend();
    render();

    timers.push(
      setTimeout(() => {
        msgObj.readState = 'read';
        msgObj.readLabel = '已读 17:42';
        msgObj.justFlipped = true;
        if (window.CinemaAudio) window.CinemaAudio.playReadFlip();
        render();
      }, 600)
    );

    timers.push(
      setTimeout(() => {
        msgObj.justFlipped = false;
        const reply =
          mode === 'honest_video'
            ? '太好了，出门在外遇到好心人真幸运！路上注意安全，晚上等你视频～'
            : '好吧，看你这么累就不闹你了，早点休息，明天再聊。';
        state.p01OldPartnerChat.push({
          id: 'op_reply_2',
          sender: 'other',
          time: '17:43',
          text: reply
        });
        if (window.CinemaAudio) window.CinemaAudio.playMessageChime(true);
        pushVoice(
          mode === 'honest_video' ? 'composure' : 'ache',
          mode === 'honest_video'
            ? '把刚才的帮忙坦坦荡荡告诉了旧伴，心头那点微妙的慌乱落回了实处。'
            : '旧伴秒回了一句懂事的“早点休息”。看着那行字，你心里反而泛起一阵说不清的闷涩。'
        );
      }, 1500)
    );
  }

  // P01 对远岸连发轻快／试探的自说自话气泡（三步外路灯下秒跳已读！）
  function tapP01FlutterMonologue() {
    if (state.phase !== 'p01_street_phone' || state.p01Resolved) return;
    const item = P01.flutterMonologues[state.p01FlutterIdx];
    if (!item) return;

    state.p01FlutterIdx++;
    state.clockMinutes = Math.min(17 * 60 + 52, state.clockMinutes + 2);
    const msgObj = {
      id: 'p01_fl_' + state.p01FlutterIdx,
      sender: 'self',
      time: formatClock(state.clockMinutes),
      text: item.text,
      readState: 'unread',
      readLabel: '未读',
      justFlipped: false
    };
    state.farShoreChat.push(msgObj);
    if (window.CinemaAudio) window.CinemaAudio.playBubbleSend();
    render();

    // 他就站在三步外的路灯下：0.75 秒直接从「未读」跳成「已读」
    timers.push(
      setTimeout(() => {
        msgObj.readState = 'read';
        msgObj.readLabel = '已读';
        msgObj.justFlipped = true;
        if (window.CinemaAudio) window.CinemaAudio.playReadFlip();
        pushVoice(item.afterVoice, item.afterBeat);
      }, 750)
    );
  }

  // P01 四大收束分支结算
  function resolveP01Ending(choiceType) {
    if (state.p01Resolved) return;
    state.p01Resolved = true;

    if (choiceType === 'mention_partner') {
      // 分支一：【坦荡的界碑】
      unlockP01Stamp('transparent_partner');
      const m = {
        id: 'p01_end_1',
        sender: 'self',
        time: '17:46',
        text: '指南收到了，太实用啦！正好我男朋友刚还在问我手续顺不顺利，今天多亏遇到你帮忙解围。',
        readState: 'read',
        readLabel: '已读',
        justFlipped: true
      };
      state.farShoreChat.push(m);
      if (window.CinemaAudio) window.CinemaAudio.playBubbleSend();
      render();

      timers.push(
        setTimeout(() => {
          state.farShoreChat.push({
            id: 'p01_fs_end_1',
            sender: 'other',
            time: '17:47',
            text: '不客气，安顿顺利就好。前门进去就是东区地铁线，早点回去跟家里报平安吧。'
          });
          if (window.CinemaAudio) window.CinemaAudio.playMessageChime(true);
          pushVoice(
            'composure',
            '【初遇印记 · 坦荡的界碑】路灯下，高个男生的暗影礼貌地点了点头，退开半步向你挥手道别。你既接住了异乡的善意，也没有把已有的承诺藏进阴影里。'
          );
          state.epilogueNote = '第一天在街口道谢时，我就自然提起了当时已有的伴侣。那份清澈的坦诚，让后来的每一步都不必靠隐瞒开场。';
          timers.push(setTimeout(() => enterDeskEpilogue(state.epilogueNote), 2800));
        }, 1200)
      );
    } else if (choiceType === 'gift_pastry') {
      // 分支二：【两不相欠的秋栗盒】
      unlockP01Stamp('clear_reciprocation');
      const m = {
        id: 'p01_end_2',
        sender: 'self',
        time: '17:46',
        text: '指南存好啦！刚在旁边点心铺买了盒热乎的秋栗点心放你手边，今天耽误你半小时，谢礼两清啦！',
        readState: 'read',
        readLabel: '已读',
        justFlipped: true
      };
      state.farShoreChat.push(m);
      if (window.CinemaAudio) window.CinemaAudio.playBubbleSend();
      render();

      timers.push(
        setTimeout(() => {
          state.farShoreChat.push({
            id: 'p01_fs_end_2',
            sender: 'other',
            time: '17:47',
            text: '太客气了……这家栗子点心确实很有名，那我就不推辞了，谢谢。回去路上小心单车。'
          });
          if (window.CinemaAudio) window.CinemaAudio.playMessageChime(true);
          pushVoice(
            'warmth',
            '【初遇印记 · 两不相欠的秋栗盒】你把系着麻绳的点心纸盒递过去，他微怔了一下双手接过。清清爽爽的一码归一码——只是谁也没想到，那只点心纸盒后来会被留很久。'
          );
          state.epilogueNote = '那天在车站口买了一小盒秋栗点心当场还他的人情，以为这样就能两不相欠。';
          timers.push(setTimeout(() => enterDeskEpilogue(state.epilogueNote), 2800));
        }, 1200)
      );
    } else if (!state.p01OldPartnerOpened) {
      // 分支三：【藏起的「未读」】（全程故意没点开旧伴的 2 条未读消息，只跟远岸约下次图书馆！）
      unlockP01Stamp('hidden_unread');
      if (state.p01FlutterIdx < 3) {
        state.farShoreChat.push({
          id: 'p01_end_3',
          sender: 'self',
          time: '17:46',
          text: '指南太详细了！对了，第二页标的那家图书馆，周末去自习的人多吗？',
          readState: 'read',
          readLabel: '已读',
          justFlipped: true
        });
      }
      if (window.CinemaAudio) window.CinemaAudio.playBubbleSend();
      render();

      timers.push(
        setTimeout(() => {
          state.farShoreChat.push({
            id: 'p01_fs_end_3',
            sender: 'other',
            time: '17:47',
            text: '周六下午二楼靠银杏树那排位置很安静，我一般也在那边看书。要是办借书证遇到问题可以随时问我。'
          });
          if (window.CinemaAudio) window.CinemaAudio.playMessageChime(true);
          pushVoice(
            'ache',
            '【初遇印记 · 藏起的「未读」】走下地铁台阶时，你的嘴角还带着秋风里的笑意；可手机屏幕右上角，旧伴那两条没被点开的【未读 (2)】，像两颗小小的沙砾留在了口袋深处。'
          );
          state.epilogueNote = '那个秋夜我故意没点开旧伴的对话框，假装只要不变成“已读”，心里的那点动摇就不算发生过。';
          timers.push(setTimeout(() => enterDeskEpilogue(state.epilogueNote), 2900));
        }, 1200)
      );
    } else {
      // 分支四：【双线已读的温差】（已读了旧伴/推掉了视频，转头跟远岸约周末图书馆）
      unlockP01Stamp('split_guilt');
      state.farShoreChat.push({
        id: 'p01_end_4',
        sender: 'self',
        time: '17:48',
        text: '收到了，今天从窗口到路口都特别感谢你！周末去那家图书馆的话，到时候再向你请教借书卡的事～',
        readState: 'read',
        readLabel: '已读',
        justFlipped: true
      });
      if (window.CinemaAudio) window.CinemaAudio.playBubbleSend();
      render();

      timers.push(
        setTimeout(() => {
          state.farShoreChat.push({
            id: 'p01_fs_end_4',
            sender: 'other',
            time: '17:49',
            text: '举手之劳，刚来这边都会手忙脚乱的。周末图书馆见，回去早点休息。'
          });
          if (window.CinemaAudio) window.CinemaAudio.playMessageChime(true);
          pushVoice(
            'ache',
            '【初遇印记 · 双线已读的温差】同一块发亮的玻璃屏幕上，两个置顶与新会话都标着“已读”——一边是刚刚敷衍过去的旧承诺，一边是刚开始发芽的新期待。'
          );
          state.epilogueNote = '同一晚的两个“已读”之间，一边是推托掉的旧视频，一边是顺水推舟约下的周末图书馆。';
          timers.push(setTimeout(() => enterDeskEpilogue(state.epilogueNote), 2900));
        }, 1200)
      );
    }
  }

  // =========================================================================
  // 第四幕 · 切片 P22《雨中误读》完整四分支控制器（衔接 P01 跨幕回响）
  // =========================================================================

  function enterStation1812() {
    clearAllTimers();
    const keep = preservePersistentFields();
    state = createState();
    applyPersistentFields(keep);

    state.currentChapter = 'p22';
    state.phase = 'station_1812';
    state.clockMinutes = 18 * 60 + 12;
    state.farShoreSubstatus = '置顶会话';
    state.epilogueNote = '那天在海汐小站，怎么对待那二十分钟的空白，原来可以走出完全不同的夜晚。';

    if (window.CinemaStage) {
      window.CinemaStage.resetFog();
      window.CinemaStage.innLampOn = true;
      window.CinemaStage.setFarShoreCut(null);
    }

    appendDivider();
    syncStage();

    const intro = SCRIPT.stationOpeningBeats.slice();
    // 跨幕延迟回响：若玩家先玩过第一节 P01，海汐雨夜会自动唤起第一幕初遇的具体记忆！
    if (state.lastP01Echo === 'clear_reciprocation') {
      intro.push({
        voice: 'warmth',
        text: '（跨幕回响：恍惚想起认识的第一天，你在银杏街口买过一盒秋栗点心非要跟他“两清”——谁能想到后来会纠缠这么久，退回朋友后还是第一个想找他。）'
      });
    } else if (state.lastP01Echo === 'hidden_unread' || state.lastP01Echo === 'split_guilt') {
      intro.push({
        voice: 'ache',
        text: '（跨幕回响：认识他的第一个秋夜，你曾把别人的消息留在“未读”里只盼着他的回复；如今风水轮转，轮到你站在雨里等他的“已读”了。）'
      });
    } else if (state.lastP01Echo === 'transparent_partner') {
      intro.push({
        voice: 'perception',
        text: '（跨幕回响：从初遇那个银杏路口开始，他就是那种会替你挡住车流、也会守住分寸距离的人。如今退回朋友，这份克制反而让人拿不准了。）'
      });
    }

    enqueueBeats(intro, () => {
      state.phoneVisible = true;
      syncStage();
      render();
    });
  }

  function tapSend1812ToFarShore() {
    if (state.sent1812First) return;
    state.sent1812First = true;
    state.farShoreChat.push({
      id: 'm_1812_1',
      sender: 'self',
      time: '18:12',
      text: '［照片：海岸支线暂停运行］大雨把支线停了，今晚可能赶不上回城了……',
      readState: 'unread',
      readLabel: '未读',
      justFlipped: false
    });
    if (window.CinemaAudio) window.CinemaAudio.playBubbleSend();
    pushVoice('perception', '照片发出去了，气泡旁挂着灰色的“未读”。');

    timers.push(
      setTimeout(() => {
        if (state.phase === 'station_1812') execute1826ReadFlip();
      }, 3600)
    );
  }

  function tapSend1812Second() {
    if (state.sent1812Second || state.phase !== 'station_1812') return;
    state.sent1812Second = true;
    state.clockMinutes = 18 * 60 + 13;
    state.farShoreChat.push({
      id: 'm_1812_2',
      sender: 'self',
      time: '18:13',
      text: SCRIPT.preReadImpulse,
      readState: 'unread',
      readLabel: '未读',
      justFlipped: false
    });
    if (window.CinemaAudio) window.CinemaAudio.playBubbleSend();
    syncStage();
    render();
  }

  function choose1812AskDengyouInstead() {
    clearAllTimers();
    state.phase = 'station_free';
    state.clockMinutes = 18 * 60 + 18;
    state.phoneVisible = true;
    state.phoneTab = 'dengyou';
    syncStage();
    pushVoice(
      'composure',
      '你的拇指在远岸的头像上停了两秒，还是移开了——既然已经退回朋友，今晚先问真正熟悉这条海岸线的灯友吧。'
    );
    tapDengyouSend();
  }

  function activateDndRoute() {
    clearAllTimers();
    state.dndActive = true;
    state.phoneVisible = false;
    state.phase = 'station_dnd_walk';
    state.clockMinutes = Math.max(state.clockMinutes, 18 * 60 + 42);
    if (window.CinemaStage) window.CinemaStage.setFarShoreCut(null);
    if (window.CinemaAudio) window.CinemaAudio.playCassetteClick();
    syncStage();

    appendDivider();
    enqueueBeats([
      {
        voice: 'composure',
        text: '你按下了右上角那弯小小的月亮图标——【勿扰模式：已开启】。无论那边会不会跳成“已读”，今晚都不再由它决定你的心跳了。'
      },
      {
        voice: 'perception',
        text: '把手机揣回口袋。擦开面前候车室玻璃上的白雾看看替代班次（或买罐热焙茶暖手），然后自己出发吧。'
      }
    ]);
  }

  function execute1826ReadFlip() {
    clearAllTimers();
    state.phase = 'station_flipping';
    state.clockMinutes = 18 * 60 + 26;
    syncStage();

    state.farShoreChat.forEach((m) => {
      if (m.sender === 'self' && m.readState === 'unread') {
        m.readState = 'read';
        m.readLabel = '已读 18:26';
        m.justFlipped = true;
      }
    });
    state.farShoreTyping = true;
    state.farShoreSubstatus = '正在输入…';
    if (window.CinemaStage) window.CinemaStage.setFarShoreCut('subway_1826');
    if (window.CinemaAudio) window.CinemaAudio.playReadFlip();
    render();

    timers.push(
      setTimeout(() => {
        state.farShoreTyping = false;
        state.farShoreSubstatus = '18:26 曾在线';
        state.clockMinutes = 18 * 60 + 40;
        if (window.CinemaStage) window.CinemaStage.setFarShoreCut('tunnel_lost');
        state.farShoreChat.forEach((m) => (m.justFlipped = false));
        syncStage();
        render();

        timers.push(
          setTimeout(() => {
            if (window.CinemaStage && state.phase === 'station_free') {
              window.CinemaStage.setFarShoreCut(null);
            }
          }, 3000)
        );

        enqueueBeats(SCRIPT.readFlipBeats, () => {
          state.phase = 'station_free';
          syncStage();
          render();
        });
      }, 2700)
    );
  }

  function tapMonologue(streamKey) {
    if (state.phase !== 'station_free') return;
    const list = SCRIPT.monologueStreams[streamKey];
    const idx = streamKey === 'breezy' ? state.breezyIdx : state.vulnerableIdx;
    if (!list || idx >= list.length) return;

    const item = list[idx];
    if (streamKey === 'breezy') state.breezyIdx++;
    else state.vulnerableIdx++;

    state.clockMinutes = Math.min(19 * 60 + 18, state.clockMinutes + 6);
    state.farShoreChat.push({
      id: `mono_${streamKey}_${idx}_${Date.now()}`,
      streamKey,
      sender: 'self',
      time: formatClock(state.clockMinutes),
      text: item.text,
      readState: 'unread',
      readLabel: '未读 · 点此撤回',
      justFlipped: false
    });

    if (window.CinemaAudio) window.CinemaAudio.playBubbleSend();
    syncStage();
    pushVoice(item.afterVoice, item.afterBeat);
  }

  function tapReadBadge(msgId) {
    if (state.phase !== 'station_free') return;
    const idx = state.farShoreChat.findIndex((m) => m.id === msgId);
    if (idx === -1) return;
    const msg = state.farShoreChat[idx];

    if (msg.readState === 'read') {
      if (!state.recalledAfterReadAttempted) {
        state.recalledAfterReadAttempted = true;
        pushVoice('perception', '18:26 就已经显示“已读”的消息，早过了撤回时限了。');
      }
      return;
    }

    state.recalledUnreadCount++;
    state.farShoreChat[idx] = {
      id: msgId,
      sender: 'system',
      time: msg.time,
      text: `${msg.time} 你撤回了一条未读消息`
    };
    if (window.CinemaAudio) window.CinemaAudio.playRecallSwoosh();
    pushVoice('ache', '趁还没跳成“已读”，你一把将那句自说自话拽了回来，只留下一条灰色的撤回痕迹。');
  }

  function tapDengyouSend() {
    if (state.dengyouAsked || state.dengyouTyping) return;
    state.dengyouAsked = true;
    state.talkedDengyou = true;

    const msgObj = {
      id: 'dy_self_1',
      sender: 'self',
      time: formatClock(state.clockMinutes),
      text: SCRIPT.dengyouTapLine,
      readState: 'unread',
      readLabel: '未读',
      justFlipped: false
    };
    state.dengyouChat.push(msgObj);
    if (window.CinemaAudio) window.CinemaAudio.playBubbleSend();
    render();

    timers.push(
      setTimeout(() => {
        msgObj.readState = 'read';
        msgObj.readLabel = '已读';
        msgObj.justFlipped = true;
        state.dengyouTyping = true;
        if (window.CinemaAudio) window.CinemaAudio.playReadFlip();
        render();
      }, 650)
    );

    timers.push(
      setTimeout(() => {
        state.dengyouTyping = false;
        msgObj.justFlipped = false;
        SCRIPT.dengyouReplies.forEach((line) => {
          state.dengyouChat.push({
            id: 'dy_r_' + Math.random(),
            sender: 'other',
            time: formatClock(state.clockMinutes + 1),
            text: line
          });
        });
        if (window.CinemaAudio) window.CinemaAudio.playMessageChime(true);
        state.clockMinutes = Math.min(19 * 60 + 12, state.clockMinutes + 5);
        syncStage();
        pushVoice(
          'warmth',
          '不到一秒，“未读”就跳成了“已读”——灯友告诉你北口大巴 19:10 就能提前检票上车！现在你可以不等远岸回信，直接先走了。'
        );
      }, 1600)
    );
  }

  function branchBoardEarly1912(leaveNote) {
    clearAllTimers();
    unlockP22Stamp('early_bus');
    state.clockMinutes = 19 * 60 + 12;

    if (leaveNote) {
      state.farShoreChat.push({
        id: 'early_leave_note',
        sender: 'self',
        time: '19:12',
        text: '我看到北口有临客大巴先上车走啦，你忙完不用担心。',
        readState: 'unread',
        readLabel: '未读',
        justFlipped: false
      });
    }

    state.phoneVisible = false;
    state.phase = 'bus_early';
    if (window.CinemaStage) window.CinemaStage.setFarShoreCut(null);
    syncStage();
    appendDivider();

    enqueueBeats(
      [
        {
          voice: 'narrator',
          text: '19:12。你没有留在候车室里继续等那个对话框亮起来，而是背起包检票登上了北口的临客大巴。'
        },
        {
          voice: 'perception',
          text: '十分钟后（19:22），车过防波堤时，口袋里的手机才震动起来——另一座城市刚走出地铁口的远岸，终于读到了你的消息。'
        }
      ],
      () => {
        state.clockMinutes = 19 * 60 + 22;
        state.farShoreChat.forEach((m) => {
          if (m.sender === 'self' && m.readState === 'unread') {
            m.readState = 'read';
            m.readLabel = '已读 19:22';
            m.justFlipped = true;
          }
        });
        const earlyReply = leaveNote
          ? '刚出地下铁隧道，前面一直没信号！一出来看到你说 19:12 已经坐上北口大巴了，太好了，我还正急着截时刻表给你。路上注意安全。'
          : '抱歉回晚了！刚出地下铁，前面隧道断了二十多分钟网。我刚查到海汐站北口 19:25 有临客大巴去临港町，你现在还在站里吗？';

        state.farShoreChat.push({
          id: 'fs_early_1922',
          sender: 'other',
          time: '19:22',
          text: earlyReply
        });
        state.phoneVisible = true;
        state.phoneTab = 'farshore';
        if (window.CinemaStage) window.CinemaStage.setFarShoreCut('exit_1922');
        if (window.CinemaAudio) window.CinemaAudio.playMessageChime(true);
        render();
      }
    );
  }

  function replyFromEarlyBus() {
    if (state.busEarlyReplied) return;
    state.busEarlyReplied = true;
    state.farShoreChat.push({
      id: 'early_bus_ack',
      sender: 'self',
      time: '19:24',
      text: '已经在那班大巴上啦，刚看到通告就先上车了。你也早点回家！',
      readState: 'read',
      readLabel: '已读 19:24',
      justFlipped: true
    });
    if (window.CinemaAudio) window.CinemaAudio.playBubbleSend();
    pushVoice(
      'warmth',
      '【夜路印记 · 先走一步的人】这一次，你没有站在原地等他来救，他也不必背着“让你淋雨干等”的愧疚。'
    );
    timers.push(
      setTimeout(() => {
        state.phoneVisible = false;
        if (window.CinemaStage) window.CinemaStage.setFarShoreCut(null);
        enterDeskEpilogue('那天我没在原地等那两个字跳成“已读”，而是先一步坐上了去临港町的车。');
      }, 2600)
    );
  }

  function proceedDndToInn() {
    clearAllTimers();
    unlockP22Stamp('flipped_unread');
    state.phase = 'inn_dnd_choice';
    state.clockMinutes = 20 * 60 + 15;
    state.phoneVisible = true;
    if (window.CinemaStage) {
      window.CinemaStage.innLampOn = true;
      window.CinemaStage.setFarShoreCut(null);
    }
    syncStage();
    appendDivider();

    enqueueBeats([
      {
        voice: 'narrator',
        text: '靠着擦开玻璃看到的通告，你一个人安静坐完大巴、在 20:15 办好了旅馆入住。洗完热水澡出来，床头充电的手机屏幕微亮着——'
      },
      {
        voice: 'perception',
        text: '勿扰模式的锁屏通知栏里静静躺着两行字：【远岸 · 19:22 发来 2 条消息（未读）】。这一次，握着“未读”决定权的人变成了你。'
      }
    ]);
  }

  function resolveDndNight(keepUnreadUntilMorning) {
    state.phoneVisible = false;
    if (keepUnreadUntilMorning) {
      pushVoice(
        'composure',
        '【夜路印记 · 翻转的「未读」】你没有滑开屏幕。不是为了报复，只是今晚你已经安顿好了自己，那两条消息完全可以留到明天晒着太阳吃早饭时再读。'
      );
      state.epilogueNote = '那晚我开了勿扰模式，让他的消息在锁屏上停了一整夜“未读”。天没有塌，我也睡得很好。';
    } else {
      if (window.CinemaStage) window.CinemaStage.setFarShoreCut('night_2016');
      pushVoice(
        'warmth',
        '【夜路印记 · 翻转的「未读」】你心平气和地滑开屏幕，看完了他解释地铁断网和发来的时刻表，只简短回了一句“刚开勿扰在赶车，已平安住下，晚安”。'
      );
      state.epilogueNote = '按下勿扰键自己走完那段夜路之后，再点开他的消息时，心里已经没有委屈了。';
    }
    state.phase = 'inn_lamp_ready';
    render();
  }

  function trigger1922StationOutcome() {
    if (state.phase === 'station_1922_cascade' || state.phase === 'station_1922_done') return;
    clearAllTimers();
    state.phase = 'station_1922_cascade';
    state.clockMinutes = 19 * 60 + 22;
    state.phoneVisible = true;
    state.phoneTab = 'farshore';
    if (window.CinemaStage) window.CinemaStage.setFarShoreCut('exit_1922');
    syncStage();
    render();

    const unreadItems = state.farShoreChat.filter((m) => m.sender === 'self' && m.readState === 'unread');
    unreadItems.forEach((msg, idx) => {
      timers.push(
        setTimeout(() => {
          msg.readState = 'read';
          msg.readLabel = '已读 19:22';
          msg.justFlipped = true;
          if (window.CinemaAudio) window.CinemaAudio.playReadFlip();
          render();
        }, 280 + idx * 300)
      );
    });

    const afterMs = 420 + unreadItems.length * 300;
    timers.push(
      setTimeout(() => {
        state.farShoreTyping = true;
        state.farShoreSubstatus = '正在输入…';
        render();
      }, afterMs)
    );

    timers.push(
      setTimeout(() => {
        state.farShoreTyping = false;
        state.farShoreSubstatus = '在线';
        state.farShoreChat.forEach((m) => (m.justFlipped = false));

        const replyText = buildFarShore1922Reply(unreadItems.length);
        state.farShoreChat.push({
          id: 'fs_1922_reply',
          sender: 'other',
          time: '19:22',
          text: replyText
        });
        state.phase = 'station_1922_done';
        if (window.CinemaAudio) window.CinemaAudio.playMessageChime(true);
        appendDivider();

        if (!hasLocalBusIntel()) {
          pushVoice(
            'ache',
            '19:22，一串“未读”终于全翻成了“已读”——可你之前光顾着盯屏幕，根本没去看北口在哪儿！距离 19:25 末班大巴发车只剩最后三分钟了！'
          );
        } else {
          pushVoice(
            'perception',
            '19:22，屏幕上的“未读”翻成了“已读”。好在你早就摸清了北口临客的位置，检票口就在前面不远处。'
          );
        }
      }, afterMs + 1650)
    );
  }

  function buildFarShore1922Reply(stackedCount) {
    if (state.vulnerableIdx >= 4) {
      return '抱歉，刚散会进地铁前点开图片，进地下隧道就彻底断网了。一出来刷出你一串消息和那句“抱歉打扰”，心里很不是滋味……不是故意不回。我查到海汐站北口 19:25 有末班临客大巴去临港町，你现在跑过去还来得及吗？！';
    }
    if (state.recalledUnreadCount > 0) {
      return '刚出地下铁通道，前面二十多分钟隧道里完全没网，抱歉让你干等。看到屏幕上有撤回记录，出什么急事了吗？官网说海汐站北口 19:25 有末班临客大巴去临港町，快去北口看看！';
    }
    if (state.breezyIdx >= 3) {
      return '刚换乘出地面，地铁隧道里断了二十多分钟网。看到你说有顶棚和热焙茶稍微放心一点——我也查到海汐站北口 19:25 有临客大巴直达你住的街区，快去检票吧。';
    }
    if (stackedCount > 0) {
      return '抱歉，刚进地铁闸机时点开看了一眼，进隧道就断网了。海汐站北口 19:25 有临时加开的末班大巴直达临港町，现在去北口应该刚好！';
    }
    return '抱歉回晚了，刚坐地下铁出来，隧道里断了二十多分钟网。趁换乘查了下官网：海汐站北口 19:25 有末班临客大巴去临港町，你现在去北口还来得及吗？';
  }

  function resolve1925Departure() {
    if (!hasLocalBusIntel()) {
      unlockP22Stamp('missed_bus');
      state.phase = 'street_missed';
      state.clockMinutes = 19 * 60 + 34;
      state.phoneVisible = true;
      if (window.CinemaStage) window.CinemaStage.setFarShoreCut('exit_1922');
      syncStage();
      appendDivider();

      state.farShoreChat.push({
        id: 'missed_self',
        sender: 'self',
        time: '19:27',
        text: '跑错天桥出口了……刚冲到北口，眼睁睁看着 19:25 那班大巴尾灯开走了。',
        readState: 'read',
        readLabel: '已读 19:27'
      });
      state.farShoreChat.push({
        id: 'missed_fs',
        sender: 'other',
        time: '19:28',
        text: '……对不起，都怪我刚才进地铁前没先回你一句。北口便利店屋檐下能避雨吗？把定位发我，我帮你远程叫辆长途出租车送你去旅馆吧。'
      });
      if (window.CinemaAudio) window.CinemaAudio.playMessageChime(true);

      enqueueBeats([
        {
          voice: 'narrator',
          text: '19:34，北口街角。末班大巴的两点红色尾灯消失在暴雨尽头，你站在便利店冷白色的屋檐下。'
        },
        {
          voice: 'ache',
          text: '屏幕那头的他满是愧疚，急着要替你叫长途车补偿。在这一刻，你要继续接下这份带着负罪感的照顾，还是在雨檐下把这层模糊的依赖彻底说破？'
        }
      ]);
    } else {
      unlockP22Stamp('quiet_pact');
      state.phoneVisible = false;
      state.phase = 'bus_normal';
      if (window.CinemaStage) window.CinemaStage.setFarShoreCut(null);
      syncStage();
      appendDivider();

      enqueueBeats([
        {
          voice: 'narrator',
          text: '19:25，因为早就摸清了北口的位置，你在车门关闭前稳稳坐进了温暖的车厢。'
        },
        {
          voice: 'perception',
          text: '18:26 熄灭的“正在输入…”，和 19:22 翻过来的“已读”之间，只是一段没有信号的地下铁隧道。'
        }
      ]);
    }
  }

  function chooseStreetResolution(mode) {
    if (state.streetResolved) return;
    state.streetResolved = true;

    if (mode === 'accept_taxi') {
      state.farShoreChat.push({
        id: 'st_1',
        sender: 'self',
        time: '19:36',
        text: '好……我在北口便利店门口，麻烦你了。',
        readState: 'read',
        readLabel: '已读 19:36'
      });
      pushVoice(
        'ache',
        '【夜路印记 · 错过的末班车（愧疚回环）】二十分钟后出租车来了。他用远方的愧疚替你兜了底，可这种“一个受困干等、一个负罪补救”的拉扯还会继续。'
      );
      state.epilogueNote = '那晚我盯着已读不回错过了末班车，又接下了他愧疚叫来的出租车。温暖是真的，越来越沉的债务感也是真的。';
    } else {
      state.farShoreChat.push({
        id: 'st_2',
        sender: 'self',
        time: '19:36',
        text: '不用帮我叫车啦，旁边就有车站出租车亭。刚才在雨里干等的时候我想明白了——以后遇到事我会先自己找路，我们最近也先保持一点普通朋友的距离吧。',
        readState: 'read',
        readLabel: '已读 19:36'
      });
      state.farShoreChat.push({
        id: 'st_3',
        sender: 'other',
        time: '19:38',
        text: '……好，我明白你的意思了。上车记一下车牌，平安到了就行，照顾好自己。'
      });
      pushVoice(
        'composure',
        '【夜路印记 · 错过的末班车（雨檐止损）】错过了那班大巴，却在冷白色的便利店屋檐下第一次把“不再原地等他”说出了口。'
      );
      state.epilogueNote = '虽然错过了 19:25 的末班大巴，但也是在那个便利店雨檐下，我第一次亲口结束了漫无止境的等待。';
    }

    if (window.CinemaAudio) window.CinemaAudio.playBubbleSend();
    timers.push(
      setTimeout(() => {
        state.phoneVisible = false;
        if (window.CinemaStage) window.CinemaStage.setFarShoreCut(null);
        enterDeskEpilogue(state.epilogueNote);
      }, 2800)
    );
  }

  function goToInnPact() {
    state.phase = 'inn_night';
    state.clockMinutes = 20 * 60 + 15;
    if (window.CinemaStage) window.CinemaStage.innLampOn = true;
    syncStage();
    appendDivider();

    enqueueBeats(
      [
        {
          voice: 'narrator',
          text: '20:15，临港町旅馆。暖灯亮着，手机充上了电。经历过傍晚那二十二分钟的地铁盲区，今晚睡前你想和他定下一个怎样的默契？'
        }
      ],
      () => {
        state.phoneVisible = true;
        render();
      }
    );
  }

  function tapInnPactChoice(choiceKey) {
    if (state.innReplied || state.innWaitingReply) return;
    state.innWaitingReply = true;

    const map = {
      pact: {
        self: '已经住下啦，谢谢你的时刻表！对了，以后如果你在忙或坐地铁，晚回完全不用道歉；我真有急事会写清楚截止时间，平时先自己搞定。',
        other: '好，这个约定很清楚，听你这么说我也松了一口气。旅途后面几天玩得开心，晚安。',
        voice: 'composure',
        beat: '【夜路印记 · 二十二分钟的留白协议】你们把一次差点擦枪走火的雨夜误读，谈成了一份彼此都能呼吸的免责小协议。',
        note: '那晚我们约好“忙时晚回不必道歉，急事写清截止时间”。后来异地很远的日子里，这句话救了我们很多次。'
      },
      polite: {
        self: '顺利到旅馆啦，傍晚站里和朋友也帮我指了北口那班车，谢谢你的截图。早点休息，晚安。',
        other: '嗯，顺利安顿下来就放心了。希望明天海岸放晴，晚安。',
        voice: 'warmth',
        beat: '【夜路印记 · 二十二分钟的留白协议】克制、礼貌、不把全部重量压在一个对话框上。',
        note: '原来不把一个人当成雨夜里唯一的救生圈之后，“未读”和“已读”都变得轻盈多了。'
      }
    };

    const picked = map[choiceKey] || map.pact;
    const msgObj = {
      id: 'inn_pact_self',
      sender: 'self',
      time: '20:16',
      text: picked.self,
      readState: 'unread',
      readLabel: '未读',
      justFlipped: false
    };
    state.farShoreChat.push(msgObj);
    if (window.CinemaAudio) window.CinemaAudio.playBubbleSend();
    render();

    timers.push(
      setTimeout(() => {
        msgObj.readState = 'read';
        msgObj.readLabel = '已读 20:16';
        msgObj.justFlipped = true;
        state.farShoreTyping = true;
        state.farShoreSubstatus = '正在输入…';
        if (window.CinemaStage) window.CinemaStage.setFarShoreCut('night_2016');
        if (window.CinemaAudio) window.CinemaAudio.playReadFlip();
        render();
      }, 800)
    );

    timers.push(
      setTimeout(() => {
        state.farShoreTyping = false;
        state.farShoreSubstatus = '在线';
        msgObj.justFlipped = false;
        state.innWaitingReply = false;
        state.innReplied = true;
        state.epilogueNote = picked.note;
        state.farShoreChat.push({
          id: 'inn_pact_fs',
          sender: 'other',
          time: '20:17',
          text: picked.other
        });
        state.phase = 'inn_lamp_ready';
        if (window.CinemaAudio) window.CinemaAudio.playMessageChime(true);
        pushVoice(picked.voice, picked.beat);
      }, 2000)
    );
  }

  function enterDeskEpilogue(customNote) {
    state.phoneVisible = false;
    state.phase = 'desk_epilogue';
    state.fearCrossedOut = false;
    if (customNote) state.epilogueNote = customNote;
    syncStage();
    appendDivider();

    const chName = state.currentChapter === 'p01' ? '第一节《P01 城市同行》' : '第四幕《P22 雨中误读》';
    enqueueBeats([
      {
        voice: 'narrator',
        text: `视线从回忆里浮上来，重新落回新城市深夜的台灯下（刚完成：${chName}）。`
      },
      {
        voice: 'composure',
        text: '点击左边桌上的旧便签可以用红铅笔划去当时的滤镜推测；写下页边批注收进档案夹吧。'
      }
    ]);
  }

  function sealMemoryFolder() {
    const inp = document.getElementById('epilogue-note-input');
    if (inp && inp.value.trim()) state.epilogueNote = inp.value.trim();
    state.lastSealedNote = state.epilogueNote;
    saveProgress();
    if (window.CinemaAudio) window.CinemaAudio.playStepSoft();

    state.phase = 'p00_free';
    if (window.CinemaStage) window.CinemaStage.resetTicket();
    syncStage();
    appendDivider();
    pushVoice(
      'warmth',
      `已归档（P01 分支 ${state.unlockedP01Routes.length}/4 ｜ P22 分支 ${state.unlockedP22Routes.length}/4）。批注：“${state.lastSealedNote}”`
    );
  }

  // =========================================================================
  // 界面渲染
  // =========================================================================

  function renderGlassPhone() {
    if (!state.phoneVisible) return '';

    // ---------- P01 第一节专属双对话框界面（远岸 vs 旧伴未读） ----------
    if (state.phase === 'p01_street_phone') {
      const isFS = state.phoneTab === 'farshore';
      const list = isFS ? state.farShoreChat : state.p01OldPartnerChat;
      const subText = isFS
        ? '刚添加 · 站在三步外路灯下'
        : state.p01OldPartnerOpened
        ? '你已点开会话（对方已见“已读”）'
        : '置顶 · 当前状态仍为【未读】';

      const streamHtml = list
        .map((m) => {
          if (m.sender === 'self') {
            const isUnread = m.readState === 'unread';
            const badgeCls = `read-state-badge ${isUnread ? 'is-unread' : 'is-read'} ${
              m.justFlipped ? 'just-flipped' : ''
            }`;
            return `
              <div class="msg-unit self">
                <div class="msg-line-wrap">
                  <span class="${badgeCls}">${m.readLabel || (isUnread ? '未读' : '已读')}</span>
                  <div class="msg-bubble self">${m.text}</div>
                </div>
                <span class="msg-time-sub">${m.time}</span>
              </div>
            `;
          }
          return `
            <div class="msg-unit other">
              <div class="msg-line-wrap">
                <div class="msg-bubble other">${m.text}</div>
              </div>
              <span class="msg-time-sub">${m.time}</span>
            </div>
          `;
        })
        .join('');

      let bottomHtml = '';
      if (state.p01Resolved) {
        bottomHtml = `<div class="monologue-tap-zone"><div class="tap-hint-caption"><span>街灯渐亮，准备转身进站…</span></div></div>`;
      } else if (!isFS) {
        // 旧伴标签页
        bottomHtml = `
          <div class="monologue-tap-zone">
            <div class="tap-hint-caption"><span>已点开「旧伴」的消息（已变为已读），如何回复？</span></div>
            ${
              !state.p01OldPartnerReplyMode
                ? `
                  <button class="floating-thought-btn" data-p01-op="honest_video">
                    <span>坦诚讲刚才被帮了忙：“回宿舍给你拨视频看新书架！”</span>
                    <span class="send-arrow-hint">坦诚回复 ▴</span>
                  </button>
                  <button class="floating-thought-btn vulnerable-tone" data-p01-op="tired_excuse">
                    <span>借口推掉：“今天跑手续太累啦，今晚先不视频早点睡了”</span>
                    <span class="send-arrow-hint">敷衍推托 ▴</span>
                  </button>
                `
                : `<div style="font-size:0.76rem; color:rgba(236,229,216,0.58); margin-bottom:6px;">已回复旧伴，可切回「远岸」道别。</div>`
            }
          </div>
        `;
      } else {
        // 远岸标签页
        const nextFlutter = P01.flutterMonologues[state.p01FlutterIdx];
        bottomHtml = `
          <div class="monologue-tap-zone">
            <div class="tap-hint-caption">
              <span>街口道别 · 坦白已有伴侣、回礼、或藏起旧伴的未读？</span>
            </div>
            ${
              nextFlutter
                ? `<button class="floating-thought-btn" data-p01-flutter="1">
                    <span>［自说自话／顺势多聊一句］“${nextFlutter.text}”</span>
                    <span class="send-arrow-hint">点屏发出 ▴</span>
                  </button>`
                : ''
            }
            <button class="floating-thought-btn" style="border-color:var(--sage);" data-p01-end="mention_partner">
              <span>道谢并自然提及伴侣：“正好我男朋友刚还在问手续顺不顺利，多亏你帮忙！”</span>
              <span class="send-arrow-hint">坦荡划界 ▸</span>
            </button>
            ${
              state.p01BoughtPastry
                ? `<button class="floating-thought-btn" style="border-color:var(--amber); background:rgba(212,168,106,0.14);" data-p01-end="gift_pastry">
                    <span>递上刚买的秋栗点心盒：“耽误你半小时，谢礼当场两清啦！”</span>
                    <span class="send-arrow-hint">不欠人情 ▸</span>
                  </button>`
                : ''
            }
            <button class="floating-thought-btn vulnerable-tone" data-p01-end="ambiguous_goodbye">
              <span>${
                !state.p01OldPartnerOpened
                  ? '［故意不点开旧伴的未读］只字不提伴侣，和他约好周末图书馆见'
                  : '只字不提自己已有伴侣，和他顺势约下周末图书馆见'
              }</span>
              <span class="send-arrow-hint">留白道别 ▸</span>
            </button>
            <div class="lower-phone-actions">
              <button class="subtle-screen-btn" data-tap="hide-phone">移开视线 · 看街角秋栗点心铺</button>
            </div>
          </div>
        `;
      }

      return `
        <div class="glass-phone-dock">
          <div class="gp-header">
            <div class="gp-contact-status">
              <div class="gp-contact-name">${isFS ? '远岸' : '旧伴'}</div>
              <div class="gp-substatus">${subText}</div>
            </div>
            <div style="display:flex; align-items:center; gap:8px;">
              <span style="font-family:var(--font-mono); font-size:0.72rem; opacity:0.62;">
                ${formatClock(state.clockMinutes)}
              </span>
              <button class="ghost-btn" data-tap="hide-phone">收起</button>
            </div>
          </div>
          <div class="gp-tabs">
            <button class="gp-tab ${isFS ? 'active' : ''}" data-p01-tab="farshore">
              远岸（刚添加）
            </button>
            <button class="gp-tab ${!isFS ? 'active' : ''}" data-p01-tab="oldpartner">
              旧伴 ${!state.p01OldPartnerOpened ? '<span style="color:var(--rust); font-weight:700;">● 2 未读</span>' : '（已读）'}
            </button>
          </div>
          <div class="gp-stream" id="gp-stream-scroll">
            ${streamHtml}
          </div>
          ${bottomHtml}
        </div>
      `;
    }

    // ---------- P22 旅馆锁屏「翻转的未读」特写 ----------
    if (state.phase === 'inn_dnd_choice') {
      return `
        <div class="glass-phone-dock">
          <div class="gp-header">
            <div class="gp-contact-status">
              <div class="gp-contact-name">🌙 勿扰模式锁屏</div>
              <div class="gp-substatus">20:15 · 临港旅馆 Wi-Fi</div>
            </div>
            <span style="font-family:var(--font-mono); font-size:0.72rem; opacity:0.65;">⚡52%</span>
          </div>
          <div class="gp-stream">
            <div class="dnd-lock-card">
              <div style="font-size:0.75rem; color:var(--slate-cyan); margin-bottom:6px;">19:22 静默拦截的通知</div>
              <div style="font-size:0.95rem; font-weight:600; margin-bottom:6px;">远岸（2 条未读消息）</div>
              <div style="font-size:0.8rem; color:rgba(236,229,216,0.62); line-height:1.5;">
                预览已隐藏 · 对方界面当前显示为【未读】
              </div>
            </div>
          </div>
          <div class="monologue-tap-zone">
            <div class="tap-hint-caption"><span>这一次，“未读”的决定权在你手里：</span></div>
            <button class="floating-thought-btn" data-dnd-end="keep-unread">
              <span>今晚不点开了——让它留在“未读”里，明早天亮再说</span>
              <span class="send-arrow-hint">锁屏入睡 ▸</span>
            </button>
            <button class="floating-thought-btn" data-dnd-end="read-calmly">
              <span>滑开屏幕看完，心平气和地简短回一句平安</span>
              <span class="send-arrow-hint">点开已读 ▸</span>
            </button>
          </div>
        </div>
      `;
    }

    // ---------- P22 常规雨夜叠画手机界面 ----------
    const isInn = state.phase.startsWith('inn_');
    const isStreet = state.phase === 'street_missed';
    const isBusEarly = state.phase === 'bus_early';
    const isFarShore = state.phoneTab === 'farshore' || isInn || isStreet || isBusEarly;
    const list = isFarShore ? state.farShoreChat : state.dengyouChat;

    const subText = isFarShore
      ? state.farShoreTyping
        ? `<span class="typing-indicator">正在输入 · · ·</span>`
        : state.farShoreSubstatus
      : state.dengyouTyping
      ? `<span class="typing-indicator">正在输入 · · ·</span>`
      : '在线 · 熟悉海岸线';

    const streamHtml = list
      .map((m) => {
        if (m.sender === 'system') {
          return `<div class="msg-unit system"><span class="recall-trace-pill">${m.text}</span></div>`;
        }
        if (m.sender === 'self') {
          const isUnread = m.readState === 'unread';
          const badgeCls = `read-state-badge ${isUnread ? 'is-unread' : 'is-read'} ${
            m.justFlipped ? 'just-flipped' : ''
          }`;
          return `
            <div class="msg-unit self">
              <div class="msg-line-wrap">
                <span class="${badgeCls}" data-badge-id="${m.id}">${
            m.readLabel || (isUnread ? '未读' : '已读')
          }</span>
                <div class="msg-bubble self">${m.text}</div>
              </div>
              <span class="msg-time-sub">${m.time}</span>
            </div>
          `;
        }
        return `
          <div class="msg-unit other">
            <div class="msg-line-wrap">
              <div class="msg-bubble other">${m.text}</div>
            </div>
            <span class="msg-time-sub">${m.time}</span>
          </div>
        `;
      })
      .join('');

    let bottomZone = '';

    if (state.phase === 'station_1812') {
      if (!state.sent1812First) {
        bottomZone = `
          <div class="monologue-tap-zone">
            <div class="tap-hint-caption"><span>分岔口一（18:12）· 第一反应找谁？</span></div>
            <button class="floating-thought-btn" data-tap="send-1812-fs">
              <span>发给「远岸」：“大雨把支线停了，今晚可能赶不上回城了……”</span>
              <span class="send-arrow-hint">发出 ▴</span>
            </button>
            <button class="floating-thought-btn" data-tap="switch-1812-dy">
              <span>忍住不找前任，直接切去问熟悉当地的「灯友」</span>
              <span class="send-arrow-hint">找朋友 ▸</span>
            </button>
            <button class="subtle-screen-btn" style="width:100%; margin-top:2px;" data-tap="turn-on-dnd">
              🌙 开启手机「勿扰模式」——今晚谁也不等，自己找路
            </button>
          </div>
        `;
      } else {
        bottomZone = `
          <div class="monologue-tap-zone">
            <div class="tap-hint-caption"><span>状态：未读 · 可顺手再补一句自语</span></div>
            ${
              !state.sent1812Second
                ? `<button class="floating-thought-btn" data-tap="send-1812-2">
                    <span>“${SCRIPT.preReadImpulse}”</span>
                    <span class="send-arrow-hint">自说自话 ▴</span>
                  </button>`
                : ''
            }
            <div class="lower-phone-actions">
              <button class="subtle-screen-btn" data-tap="force-1826">盯着屏幕等他已读 ▸</button>
            </div>
          </div>
        `;
      }
    } else if (state.phase === 'station_free') {
      if (isFarShore) {
        const nextBreezy = SCRIPT.monologueStreams.breezy[state.breezyIdx];
        const nextVuln = SCRIPT.monologueStreams.vulnerable[state.vulnerableIdx];
        bottomZone = `
          <div class="monologue-tap-zone">
            <div class="tap-hint-caption">
              <span>轻点自说自话（点“未读”可撤回）或选择其他分岔：</span>
            </div>
            ${
              hasLocalBusIntel()
                ? `<button class="floating-thought-btn" style="border-color:var(--amber); background:rgba(212,168,106,0.14);" data-tap="board-early-note">
                    <span>［不等他回了］留一句“我找到北口大巴先走啦”，现在就上车</span>
                    <span class="send-arrow-hint">提前出发 ▸</span>
                  </button>`
                : ''
            }
            ${
              nextBreezy
                ? `<button class="floating-thought-btn" data-mono="breezy">
                    <span>“${nextBreezy.text}”</span>
                    <span class="send-arrow-hint">点屏发出 ▴</span>
                  </button>`
                : ''
            }
            ${
              nextVuln
                ? `<button class="floating-thought-btn vulnerable-tone" data-mono="vulnerable">
                    <span>“${nextVuln.text}”</span>
                    <span class="send-arrow-hint">点屏发出 ▴</span>
                  </button>`
                : ''
            }
            <div class="lower-phone-actions">
              <button class="subtle-screen-btn" data-tap="hide-phone">看候车室（擦雾窗）</button>
              <button class="subtle-screen-btn" data-tap="turn-on-dnd">🌙 开启勿扰锁屏</button>
              <button class="subtle-screen-btn" data-tap="wait-1922">死守到 19:22 ▸</button>
            </div>
          </div>
        `;
      } else {
        bottomZone = `
          <div class="monologue-tap-zone">
            ${
              !state.dengyouAsked
                ? `<button class="floating-thought-btn" data-tap="send-dengyou">
                    <span>“${SCRIPT.dengyouTapLine}”</span>
                    <span class="send-arrow-hint">点屏发出 ▴</span>
                  </button>`
                : `<button class="floating-thought-btn" style="border-color:var(--amber); background:rgba(212,168,106,0.14);" data-tap="board-early-silent">
                    <span>听灯友的，不等远岸回信了，现在（19:12）直接去北口上大巴！</span>
                    <span class="send-arrow-hint">提前登车 ▸</span>
                  </button>`
            }
            <div class="lower-phone-actions">
              <button class="subtle-screen-btn" data-tap="hide-phone">移开视线 · 看候车室</button>
            </div>
          </div>
        `;
      }
    } else if (state.phase === 'station_1922_done') {
      bottomZone = `
        <div class="monologue-tap-zone">
          <button class="continue-film-btn" data-tap="resolve-1925">
            <span>${
              hasLocalBusIntel()
                ? '19:24 · 从容检票登上北口临客大巴'
                : '19:23 · 抓起包冲向北口找那班末班车！'
            }</span>
            <span>▸</span>
          </button>
        </div>
      `;
    } else if (isBusEarly) {
      bottomZone = `
        <div class="monologue-tap-zone">
          ${
            !state.busEarlyReplied
              ? `<button class="floating-thought-btn" data-tap="reply-early-bus">
                  <span>“已经在那班大巴上啦，刚看到通告就先上车了，你也早点回家！”</span>
                  <span class="send-arrow-hint">从车上回复 ▴</span>
                </button>`
              : `<div style="font-size:0.76rem; color:rgba(236,229,216,0.6);">大巴正驶向临港町…</div>`
          }
        </div>
      `;
    } else if (isStreet) {
      bottomZone = `
        <div class="monologue-tap-zone">
          <div class="tap-hint-caption"><span>北口便利店雨檐下 · 面对他的愧疚补救：</span></div>
          ${
            !state.streetResolved
              ? `
                <button class="floating-thought-btn" data-street="stop-cycle">
                  <span>婉拒叫车，坦白“这种半退不退的等待太消耗了，最近先保持距离吧”</span>
                  <span class="send-arrow-hint">清醒止损 ▴</span>
                </button>
                <button class="floating-thought-btn vulnerable-tone" data-street="accept_taxi">
                  <span>“好……我在北口便利店门口，麻烦你了。”（继续接下愧疚的照顾）</span>
                  <span class="send-arrow-hint">接受补救 ▴</span>
                </button>
              `
              : `<div style="font-size:0.76rem; color:rgba(236,229,216,0.6);">雨声渐缓…</div>`
          }
        </div>
      `;
    } else if (isInn) {
      if (!state.innReplied && !state.innWaitingReply) {
        bottomZone = `
          <div class="monologue-tap-zone">
            <div class="tap-hint-caption"><span>20:16 · 睡前最后一句：</span></div>
            <button class="floating-thought-btn" data-pact="pact">
              <span>定下小约定：“以后在地铁或忙晚回不用道歉，我有急事会写清截止时间”</span>
              <span class="send-arrow-hint">达成默契 ▴</span>
            </button>
            <button class="floating-thought-btn" data-pact="polite">
              <span>简短礼貌报平安：“已经住下啦，谢谢你的截图，早点休息晚安”</span>
              <span class="send-arrow-hint">克制晚安 ▴</span>
            </button>
          </div>
        `;
      } else if (state.innReplied) {
        bottomZone = `
          <div class="monologue-tap-zone">
            <button class="continue-film-btn" data-tap="hide-and-lamp">
              <span>放下手机 · 拉灭左侧床头灯入睡</span>
              <span>▸</span>
            </button>
          </div>
        `;
      }
    }

    return `
      <div class="glass-phone-dock">
        <div class="gp-header">
          <div class="gp-contact-status">
            <div class="gp-contact-name">${isFarShore ? '远岸' : '灯友'}</div>
            <div class="gp-substatus">${subText}</div>
          </div>
          <div style="display:flex; align-items:center; gap:8px;">
            <span style="font-family:var(--font-mono); font-size:0.72rem; opacity:0.62;">
              ${formatClock(state.clockMinutes)}
            </span>
            ${
              state.phase === 'station_free' || state.phase === 'station_1812'
                ? `<button class="ghost-btn" data-tap="turn-on-dnd" title="开启勿扰模式锁屏">🌙 勿扰</button>`
                : ''
            }
            ${
              state.phase === 'station_free'
                ? `<button class="ghost-btn" data-tap="hide-phone">收起</button>`
                : ''
            }
          </div>
        </div>

        ${
          state.phase === 'station_free'
            ? `
              <div class="gp-tabs">
                <button class="gp-tab ${state.phoneTab === 'farshore' ? 'active' : ''}" data-ptab="farshore">
                  远岸
                </button>
                <button class="gp-tab ${state.phoneTab === 'dengyou' ? 'active' : ''}" data-ptab="dengyou">
                  灯友（在线）
                </button>
              </div>
            `
            : ''
        }

        <div class="gp-stream" id="gp-stream-scroll">
          ${
            streamHtml ||
            `<div style="text-align:center; font-size:0.78rem; color:rgba(236,229,216,0.36); margin-top:36px;">18:12 · 暴雨停运</div>`
          }
        </div>

        ${bottomZone}
      </div>
    `;
  }

  function renderAllRouteStamps() {
    const p01Chips = P01.routeCatalog
      .map((r) => {
        const ok = state.unlockedP01Routes.includes(r.id);
        return `<span class="route-stamp-chip ${ok ? 'unlocked' : ''}" title="${r.desc}">${
          ok ? '✓ ' : '○ '
        }${r.name}</span>`;
      })
      .join('');

    const p22Chips = SCRIPT.routeCatalog
      .map((r) => {
        const ok = state.unlockedP22Routes.includes(r.id);
        return `<span class="route-stamp-chip ${ok ? 'unlocked' : ''}" title="${r.desc}">${
          ok ? '✓ ' : '○ '
        }${r.name}</span>`;
      })
      .join('');

    return `
      <div class="route-stamps-bar">
        <span style="font-size:0.71rem; color:rgba(236,229,216,0.55); width:100%;">
          第一幕 · 第一节 P01《城市同行》（${state.unlockedP01Routes.length}/4）：
        </span>
        ${p01Chips}
        <span style="font-size:0.71rem; color:rgba(236,229,216,0.55); width:100%; margin-top:4px;">
          第四幕 · 切片 P22《雨中误读》（${state.unlockedP22Routes.length}/4）：
        </span>
        ${p22Chips}
      </div>
    `;
  }

  function renderReelFooter() {
    if (state.beatQueue.length > 0) {
      if (state.phase.startsWith('story_')) return `<div class="story-reel-hint">画面与对白正在自动展开 · 可在场景里选择动作</div>`;
      return `
        <button class="continue-film-btn" data-action="next-beat">
          <span>继续</span>
          <span style="opacity:0.6; font-size:0.8rem;">［空格 / 点击 ▸］</span>
        </button>
      `;
    }

    if (state.phase === 'p00_free') {
      return `
        <button class="dialogue-line-btn branch-turn" data-action="enter-p01">
          ▸ 【从第一节开始】把夹着银杏叶的登记回执拖进光圈 · 进入第一幕《P01 城市同行》
        </button>
        <button class="dialogue-line-btn" data-action="enter-ticket">
          ▸ 【跳至第四幕切片】把海岸支线旧车票拖进光圈 · 进入第四幕《P22 雨中误读》
        </button>
        <button class="dialogue-line-btn branch-calm" data-action="enter-p02">▸ 继续第一幕 · 从 P02《被看见》开始</button>
        <button class="dialogue-line-btn branch-turn" data-action="enter-p05">▸ 进入第二幕 · 从 P05《第一次主动消息与晴空塔》开始</button>
        <button class="dialogue-line-btn" data-action="open-archive">▸ 打开「左物右史」物品档案</button>
        ${renderAllRouteStamps()}
      `;
    }

    if (state.phase.startsWith('story_')) {
      return `<div class="story-reel-hint">看着场景里的两个人；在画面内直接行动，叙事会跟着你的动作走。</div>`;
    }

    // P01 阶段一：银杏庭院改表后迈入黄昏同行
    if (state.phase === 'p01_avenue') {
      if (!state.p01FormFixed) {
        return `
          <button class="dialogue-line-btn branch-turn" data-action="fix-p01-form">
            ▸ 把画了红圈的异国登记表递过去，请教假名该怎么填
          </button>
        `;
      }
      return `
        <button class="continue-film-btn" data-action="p01-go-crossing">
          <span>17:28 · 办完手续，和他并肩往东区车站方向走</span>
          <span>▸</span>
        </button>
      `;
    }

    // P01 阶段三：街角点心铺与双对话框抉择
    if (state.phase === 'p01_street_phone' && !state.p01Resolved) {
      return `
        ${
          !state.p01BoughtPastry
            ? `<button class="dialogue-line-btn branch-turn" data-action="buy-p01-pastry">
                1. ［先买回礼］走进左侧亮着暖灯的「秋栗点心铺」，买一盒点心当场还清人情
              </button>`
            : ''
        }
        ${
          !state.phoneVisible
            ? `<button class="dialogue-line-btn" data-action="show-phone">
                2. 低头看掌中的手机屏幕（远岸 ／ 旧伴未读消息）
              </button>`
            : `<button class="dialogue-line-btn" data-action="hide-phone">
                2. 暂时收起手机，看看街角点心铺与路灯下的他
              </button>`
        }
      `;
    }

    if (state.phase === 'station_free') {
      return `
        ${
          hasLocalBusIntel()
            ? `<button class="dialogue-line-btn branch-turn" data-action="board-early-now">
                1. ［先走一步］既然已经知道了北口大巴，不等他回消息了，现在（19:12）就直接登车出发
              </button>`
            : `<button class="dialogue-line-btn" data-action="hide-phone">
                1. ［移开视线］放下屏幕，去擦开候车室起雾的玻璃窗看看外面有没有通告
              </button>`
        }
        <button class="dialogue-line-btn branch-calm" data-action="turn-on-dnd">
          2. ［按下勿扰键］开启手机勿扰模式揣进口袋，今晚不看任何“已读／未读”
        </button>
        <button class="dialogue-line-btn ${hasLocalBusIntel() ? '' : 'branch-danger'}" data-action="wait-1922">
          3. ${
            hasLocalBusIntel()
              ? '［留到发车前］在站里捧着热茶再等一会儿，看看 19:22 他会不会出地铁回信'
              : '［原地死守］哪儿也不去查，就盯着他的对话框等一个回应（可能错过末班车）'
          }
        </button>
      `;
    }

    if (state.phase === 'station_dnd_walk') {
      return `
        <button class="continue-film-btn" data-action="dnd-go-inn">
          <span>独自坐上北口大巴，前往临港町旅馆（20:15）</span>
          <span>▸</span>
        </button>
      `;
    }

    if (state.phase === 'bus_normal') {
      return `
        <button class="continue-film-btn" data-action="go-inn-pact">
          <span>20:15 · 大巴驶入临港町街口</span>
          <span>▸</span>
        </button>
      `;
    }

    if (state.phase === 'inn_lamp_ready') {
      return `
        <button class="continue-film-btn" data-action="pull-lamp">
          <span>拉灭床头暖灯，结束这一夜</span>
          <span>▸</span>
        </button>
      `;
    }

    if (state.phase === 'desk_epilogue') {
      return `
        <textarea id="epilogue-note-input" class="archive-note-input" rows="2">${state.epilogueNote}</textarea>
        <button class="continue-film-btn" data-action="seal-folder">
          <span>把这一页与批注夹进档案夹</span>
          <span>▸</span>
        </button>
        ${renderAllRouteStamps()}
      `;
    }

    return '';
  }

  function render() {
    document.body.classList.toggle('font-large', state.largeFont);

    const topBarEl = document.getElementById('topbar-slot');
    const stageHudEl = document.getElementById('stage-hud-slot');
    const phoneSlotEl = document.getElementById('phone-overlay-slot');
    const reelScrollEl = document.getElementById('reel-scroll');
    const reelFooterEl = document.getElementById('reel-footer');
    if (!topBarEl) return;

    const muted = window.CinemaAudio ? window.CinemaAudio.muted : false;
    const audioReady = window.CinemaAudio && window.CinemaAudio.ctx;
    const labels = {
      p00_intro: '序幕 · 深夜回忆档案桌',
      p00_free: '深夜回忆档案桌（选择桌面信物进入章节）',
      p01_avenue: '第一幕 · 第一节 P01《城市同行》· 16:15 银杏办事庭院',
      p01_crossing: '第一幕 · 第一节 P01《城市同行》· 17:28 暮色街口',
      p01_street_phone: `第一幕 · 第一节 P01《城市同行》· ${formatClock(state.clockMinutes)} 街角点心铺前`,
      station_1812: '第四幕 · P22《雨中误读》· 18:12 海汐小站',
      station_flipping: '第四幕 · P22《雨中误读》· 18:26',
      station_free: `第四幕 · P22《雨中误读》· ${formatClock(state.clockMinutes)}`,
      station_dnd_walk: `第四幕 · 海汐小站（🌙 勿扰模式）· ${formatClock(state.clockMinutes)}`,
      station_1922_cascade: '第四幕 · 海汐小站 · 19:22',
      station_1922_done: '第四幕 · 海汐小站 · 19:22',
      bus_early: 'P22 分支一 · 19:12 提前驶离的大巴',
      bus_normal: '第四幕 · 19:25 海岸临客大巴',
      street_missed: 'P22 分支二 · 19:34 北口便利店冷白雨檐',
      inn_night: 'P22 分支四 · 20:15 临港旅馆暖灯',
      inn_dnd_choice: 'P22 分支三 · 20:15 翻转的「未读」锁屏',
      inn_lamp_ready: '第四幕 · 临港旅馆 · 熄灯前',
      desk_epilogue: '终幕回望 · 深夜回忆档案桌'
    };
    if (state.phase.startsWith('story_')) labels[state.phase] = `${STORY[state.storyChapter].data().title} · ${STORY[state.storyChapter].scene}`;

    topBarEl.innerHTML = `
      <div class="film-title-group">
        <span class="film-title">他所不知道的事 · 未读回响</span>
        <span class="film-chapter-tag">${labels[state.phase] || ''}</span>
      </div>
      <div class="film-controls">
        ${
          !state.phase.startsWith('p00_')
            ? `<button class="ghost-btn" data-action="return-desk">回到档案桌</button>`
            : ''
        }
        <button class="ghost-btn" data-action="toggle-sound">
          ${!audioReady ? '开启声音' : muted ? '声音：关' : '声音：开'}
        </button>
        <button class="ghost-btn ${state.largeFont ? 'active' : ''}" data-action="toggle-font">大字号</button>
      </div>
    `;

    let pillHtml = '';
    if ((state.phase === 'station_free' || state.phase === 'p01_street_phone') && !state.phoneVisible) {
      pillHtml = `<button class="prop-pill" data-action="show-phone"><span>低头看手机屏幕</span></button>`;
    }

    stageHudEl.innerHTML = `
      <div class="scene-caption">${labels[state.phase] || ''}</div>
      <div class="diegetic-triggers">${pillHtml}</div>
      ${renderStoryControls()}
    `;

    phoneSlotEl.innerHTML = renderGlassPhone();
    let archiveEl = document.getElementById('archive-modal-slot');
    if (!archiveEl) { archiveEl = document.createElement('div'); archiveEl.id = 'archive-modal-slot'; document.body.appendChild(archiveEl); }
    archiveEl.innerHTML = renderItemsArchive();

    reelScrollEl.innerHTML = state.reelHistory
      .map((item, idx) => {
        if (item.divider) return `<div class="beat-divider"></div>`;
        const isLatest = idx === state.reelHistory.length - 1;
        const vInfo = SCRIPT.voices[item.voice] || SCRIPT.voices.narrator;
        const vTag = vInfo.name
          ? `<span class="voice-tag" style="color:${vInfo.color};">${vInfo.name} —</span>`
          : '';
        return `<div class="beat-entry ${isLatest ? 'latest' : ''}">${vTag}${item.text}</div>`;
      })
      .join('');

    reelFooterEl.innerHTML = renderReelFooter();

    bindEvents();

    const gpStream = document.getElementById('gp-stream-scroll');
    if (gpStream) gpStream.scrollTop = gpStream.scrollHeight;
  }

  function bindEvents() {
    document.querySelectorAll('[data-action]').forEach((btn) => {
      btn.onclick = () => {
        const act = btn.getAttribute('data-action');
        if (window.CinemaAudio) window.CinemaAudio.init();

        if (act === 'next-beat') stepNextBeat();
        else if (act === 'story-skip') skipStoryBeats();
        else if (act === 'enter-p01') enterP01Chapter();
        else if (act === 'enter-p02') startStoryChapter('p02');
        else if (act === 'enter-p05') startStoryChapter('p05');
        else if (act === 'open-archive') openItemsArchive();
        else if (act === 'close-archive') { state.archiveItem = null; render(); }
        else if (act === 'save-item-note') { const input = document.getElementById('item-note'); if (input) state.itemNotes[state.archiveItem] = input.value; pushVoice('composure', '这条关于物品的个人解释已留在当前档案页。'); render(); }
        else if (act === 'story-action') chooseStoryAction(0);
        else if (act === 'story-reveal') { runStoryBeats(ACT2B.p10.midnightIncoming.concat(ACT2B.p10.turnBackMeetBeats), '选择你们的关系起点'); }
        else if (act === 'fix-p01-form') handleStageInteract('p01_form');
        else if (act === 'p01-go-crossing') stepIntoTwilightCrossing();
        else if (act === 'buy-p01-pastry') handleStageInteract('pastry_shop');
        else if (act === 'enter-ticket') enterStation1812();
        else if (act === 'show-phone') {
          state.phoneVisible = true;
          syncStage();
          render();
        } else if (act === 'hide-phone') {
          state.phoneVisible = false;
          syncStage();
          render();
        } else if (act === 'board-early-now') branchBoardEarly1912(true);
        else if (act === 'turn-on-dnd') activateDndRoute();
        else if (act === 'dnd-go-inn') proceedDndToInn();
        else if (act === 'wait-1922') trigger1922StationOutcome();
        else if (act === 'go-inn-pact') goToInnPact();
        else if (act === 'pull-lamp') {
          state.phoneVisible = false;
          handleStageInteract('inn_lamp');
        } else if (act === 'seal-folder') sealMemoryFolder();
        else if (act === 'return-desk') {
          clearAllTimers();
          state.phoneVisible = false;
          state.phase = 'p00_free';
          if (window.CinemaStage) window.CinemaStage.resetTicket();
          syncStage();
          render();
        } else if (act === 'toggle-sound') {
          if (window.CinemaAudio) {
            window.CinemaAudio.toggleMute();
            syncStage();
          }
          render();
        } else if (act === 'toggle-font') {
          state.largeFont = !state.largeFont;
          render();
        }
      };
    });

    document.querySelectorAll('[data-story-choice]').forEach(btn => btn.onclick = () => chooseStoryAction(Number(btn.getAttribute('data-story-choice'))));
    document.querySelectorAll('[data-story-action]').forEach(btn => btn.onclick = () => {
      const action = btn.getAttribute('data-story-action');
      if (action === 'p02-notes') p02OpenNotes();
      else if (action === 'p02-share-start') p02StartSharing();
      else if (action === 'p02-send-share') p02SendShare();
      else if (action.startsWith('p02-route-')) p02ChooseClinicRoute(Number(action.split('-').pop()));
      else if (action === 'p02-arrive') p02ArriveClinic();
      else if (action === 'p02-accompany') p02FinishClinic(true);
      else if (action === 'p02-alone') p02FinishClinic(false);
      else if (action === 'p02-to-p03') startStoryChapter('p03');
    });
    document.querySelectorAll('[data-item-id]').forEach(btn => btn.onclick = () => { state.archiveItem = btn.getAttribute('data-item-id'); render(); });

    // P01 手机事件绑定
    document.querySelectorAll('[data-p01-tab]').forEach((btn) => {
      btn.onclick = () => switchP01Tab(btn.getAttribute('data-p01-tab'));
    });

    document.querySelectorAll('[data-p01-op]').forEach((btn) => {
      btn.onclick = () => replyOldPartnerInP01(btn.getAttribute('data-p01-op'));
    });

    document.querySelectorAll('[data-p01-flutter]').forEach((btn) => {
      btn.onclick = () => tapP01FlutterMonologue();
    });

    document.querySelectorAll('[data-p01-end]').forEach((btn) => {
      btn.onclick = () => resolveP01Ending(btn.getAttribute('data-p01-end'));
    });

    // P22 手机事件绑定
    document.querySelectorAll('[data-tap]').forEach((btn) => {
      btn.onclick = () => {
        const t = btn.getAttribute('data-tap');
        if (window.CinemaAudio) window.CinemaAudio.init();

        if (t === 'send-1812-fs') tapSend1812ToFarShore();
        else if (t === 'send-1812-2') tapSend1812Second();
        else if (t === 'switch-1812-dy') choose1812AskDengyouInstead();
        else if (t === 'turn-on-dnd') activateDndRoute();
        else if (t === 'force-1826') execute1826ReadFlip();
        else if (t === 'hide-phone') {
          state.phoneVisible = false;
          syncStage();
          render();
        } else if (t === 'board-early-note') branchBoardEarly1912(true);
        else if (t === 'board-early-silent') branchBoardEarly1912(false);
        else if (t === 'reply-early-bus') replyFromEarlyBus();
        else if (t === 'wait-1922') trigger1922StationOutcome();
        else if (t === 'send-dengyou') tapDengyouSend();
        else if (t === 'resolve-1925') resolve1925Departure();
        else if (t === 'hide-and-lamp') {
          state.phoneVisible = false;
          handleStageInteract('inn_lamp');
        }
      };
    });

    document.querySelectorAll('[data-mono]').forEach((btn) => {
      btn.onclick = () => tapMonologue(btn.getAttribute('data-mono'));
    });

    document.querySelectorAll('[data-badge-id]').forEach((el) => {
      el.onclick = () => tapReadBadge(el.getAttribute('data-badge-id'));
    });

    document.querySelectorAll('[data-ptab]').forEach((btn) => {
      btn.onclick = () => {
        state.phoneTab = btn.getAttribute('data-ptab');
        if (window.CinemaAudio) window.CinemaAudio.playKeyTap();
        render();
      };
    });

    document.querySelectorAll('[data-street]').forEach((btn) => {
      btn.onclick = () => chooseStreetResolution(btn.getAttribute('data-street'));
    });

    document.querySelectorAll('[data-dnd-end]').forEach((btn) => {
      btn.onclick = () => resolveDndNight(btn.getAttribute('data-dnd-end') === 'keep-unread');
    });

    document.querySelectorAll('[data-pact]').forEach((btn) => {
      btn.onclick = () => tapInnPactChoice(btn.getAttribute('data-pact'));
    });
  }

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && state.beatQueue.length > 0) {
      if (document.activeElement && document.activeElement.tagName === 'TEXTAREA') return;
      e.preventDefault();
      stepNextBeat();
    }
  });

  window.addEventListener('DOMContentLoaded', () => {
    loadSaved();
    if (window.CinemaStage) {
      window.CinemaStage.onInteract = handleStageInteract;
      window.CinemaStage.mount();
    }
    syncStage();
    enqueueBeats(SCRIPT.p00Beats, () => {
      state.phase = 'p00_free';
    });
    if (state.lastSealedNote) {
      state.beatQueue.push({
        voice: 'warmth',
        text: `（档案夹已记录 P01 分支 ${state.unlockedP01Routes.length}/4 · P22 分支 ${state.unlockedP22Routes.length}/4）`
      });
    }
    render();
  });
})();
