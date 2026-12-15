// 《他所不知道的事 · 未读回响》Cinematic v0.4
// 双人暗影轮廓美术系统（旅人 ＆ 远岸）＋ 异地分屏暗影蒙太奇 ＋ 触感器物交互

(function () {
  class CinemaStage {
    constructor(canvasId) {
      this.canvasId = canvasId;
      this.canvas = null;
      this.ctx = null;
      this.width = 900;
      this.height = 640;
      this.dpr = 1;

      this.scene = 'desk';
      this.clockText = '18:12';
      this.hasWarmTea = false;
      this.phoneUnread = false;
      this.innLampOn = true;
      this.archiveReviewMode = false;
      this.reviewChapter = 'p01';
      this.fearCrossedOut = false;
      this.epilogueSlipLine1 = '';
      this.epilogueSlipLine2 = '';
      this.epilogueCrossNote = '';

      // P01—P10 章节专属视觉状态
      this.p01FormFixed = false;
      this.p01Protected = false;
      this.p01ShieldAnim = 0;
      this.p01HeadlightSweep = -1;
      this.p01BoughtPastry = false;

      this.p02NoteRead = false;
      this.p03BookTouched = false;
      this.p04PostcardWritten = false;
      this.p05BootRested = false;
      this.p05PairVisible = true;
      this.p07EarphoneShared = false;
      this.p07FireworkLevel = 0; // 0: 待升空, 1: 第一束盛放, 2: 中场余光, 3: 终章冠菊与转暗
      this.p07PhotoTaken = false;
      this.p08BoardgameGifted = false;
      this.p08CableSuspended = false;
      this.p09TenSpeedTimer = 0;
      this.p09HugState = 'normal'; // 'normal' | 'embrace' | 'step_back'
      this.p09HugAnim = 0;
      this.p10MeetAnim = 0;
      this.p10Met = false;

      // 旅人姿态：'phone'（低头看屏幕） | 'window'（抬头看场景）
      this.travelerGaze = 'phone';

      // 远岸异地暗影分屏镜头
      this.farShoreCut = null;
      this.cutAlpha = 0;
      this._lastActiveCut = 'subway_1826';

      this.mouseX = 0;
      this.mouseY = 0;
      this.cursorPx = { x: 0, y: 0 };
      this.hoveredHotspot = null;

      // 桌面三大卷宗信物：第一幕（P01—P04）、第二幕（P05—P10 直至表白）、第四幕切片（P22）
      this.ginkgoCard = {
        x: 0.57,
        y: 0.36,
        dragging: false,
        inLampFocus: false
      };
      this.act2Card = {
        x: 0.65,
        y: 0.58,
        dragging: false,
        inLampFocus: false
      };
      this.ticket = {
        x: 0.74,
        y: 0.79,
        dragging: false,
        inLampFocus: false
      };
      this.lampTarget = { x: 0.35, y: 0.48, r: 0.155 };

      this.fogCanvas = document.createElement('canvas');
      this.fogCanvas.width = 320;
      this.fogCanvas.height = 200;
      this.fogCtx = this.fogCanvas.getContext('2d');
      this.fogClearedRatio = 0;
      this.fogRevealed = false;
      this.isWipingFog = false;

      this.rain = [];
      this.glassDrops = [];
      this.dust = [];
      this.harborLights = [];
      this.tick = 0;

      this.onInteract = null;
    }

    mount() {
      this.canvas = document.getElementById(this.canvasId);
      if (!this.canvas) return;
      this.ctx = this.canvas.getContext('2d');

      this.resetFog();
      this.resize();
      window.addEventListener('resize', () => this.resize());
      this._bindPointer();
      this._loop();
    }

    setFarShoreCut(cutMode) {
      this.farShoreCut = cutMode;
      if (cutMode) this._lastActiveCut = cutMode;
    }

    resize() {
      if (!this.canvas) return;
      const rect = this.canvas.parentElement.getBoundingClientRect();
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = Math.max(320, rect.width);
      this.height = Math.max(300, rect.height);
      this.canvas.width = this.width * this.dpr;
      this.canvas.height = this.height * this.dpr;
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this._initParticles();
    }

    resetFog() {
      const fctx = this.fogCtx;
      const fw = this.fogCanvas.width;
      const fh = this.fogCanvas.height;
      fctx.globalCompositeOperation = 'source-over';
      fctx.clearRect(0, 0, fw, fh);

      const g = fctx.createLinearGradient(0, 0, fw, fh);
      g.addColorStop(0, 'rgba(218, 228, 233, 0.94)');
      g.addColorStop(0.5, 'rgba(202, 215, 222, 0.96)');
      g.addColorStop(1, 'rgba(186, 201, 209, 0.93)');
      fctx.fillStyle = g;
      fctx.fillRect(0, 0, fw, fh);

      for (let i = 0; i < 220; i++) {
        fctx.fillStyle = `rgba(240, 246, 249, ${0.15 + Math.random() * 0.25})`;
        fctx.beginPath();
        fctx.arc(Math.random() * fw, Math.random() * fh, 1 + Math.random() * 3.5, 0, Math.PI * 2);
        fctx.fill();
      }
      this.fogClearedRatio = 0;
      this.fogRevealed = false;
    }

    resetTicket() {
      this.ginkgoCard.x = 0.57;
      this.ginkgoCard.y = 0.36;
      this.ginkgoCard.dragging = false;
      this.ginkgoCard.inLampFocus = false;

      this.act2Card.x = 0.65;
      this.act2Card.y = 0.58;
      this.act2Card.dragging = false;
      this.act2Card.inLampFocus = false;

      this.ticket.x = 0.74;
      this.ticket.y = 0.79;
      this.ticket.dragging = false;
      this.ticket.inLampFocus = false;
    }

    triggerP01ProtectionSweep() {
      this.p01Protected = true;
      this.p01HeadlightSweep = 0;
    }

    launchFireworkBurst(colorMain) {
      const w = this.width || 800;
      const h = this.height || 600;
      const cx = w * (0.28 + Math.random() * 0.42);
      const cy = h * (0.16 + Math.random() * 0.18);
      const sparks = [];
      const count = 38;
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.12;
        const spd = 1.1 + Math.random() * 2.4;
        sparks.push({
          x: cx,
          y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          alpha: 1,
          r: 1.4 + Math.random() * 1.8,
          color: colorMain || (i % 3 === 0 ? '#FFE7B3' : '#F59B44')
        });
      }
      if (!this.fireworkBursts) this.fireworkBursts = [];
      this.fireworkBursts.push({ cx, cy, alpha: 1, sparks });
    }

    triggerTenSpeedVisual() {
      this.p09TenSpeedTimer = 115;
    }

    _initParticles() {
      const w = this.width;
      const h = this.height;
      this.rain = Array.from({ length: 110 }, () => ({
        x: Math.random() * (w + 180) - 90,
        y: Math.random() * h,
        len: 18 + Math.random() * 28,
        speed: 10 + Math.random() * 8,
        alpha: 0.12 + Math.random() * 0.22
      }));
      this.glassDrops = Array.from({ length: 24 }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 1.5 + Math.random() * 2.2,
        vy: 0.15 + Math.random() * 0.35,
        alpha: 0.16 + Math.random() * 0.2
      }));
      this.dust = Array.from({ length: 36 }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 0.8 + Math.random() * 1.8,
        vx: (Math.random() - 0.5) * 0.18,
        vy: -0.08 - Math.random() * 0.15,
        alpha: 0.15 + Math.random() * 0.3
      }));
      this.harborLights = Array.from({ length: 14 }, (_, i) => ({
        x: (i / 14) * w + Math.random() * 80,
        y: h * (0.42 + Math.random() * 0.12),
        r: 6 + Math.random() * 18,
        warm: i % 3 !== 0
      }));
      this.ginkgoLeaves = Array.from({ length: 28 }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        size: 6 + Math.random() * 7,
        vx: -0.35 - Math.random() * 0.55,
        vy: 0.45 + Math.random() * 0.65,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.03,
        hue: Math.random() < 0.7 ? '#E2AF46' : '#C99232'
      }));
      this.fireworkBursts = [];
    }

    _getHotspots() {
      const w = this.width;
      const h = this.height;

      if (this.scene === 'desk') {
        const spots = [
          {
            id: 'cassette',
            label: '磁带机 · 切换配乐氛围',
            x: w * 0.72,
            y: h * 0.13,
            w: w * 0.2,
            h: h * 0.14
          },
          {
            id: 'ginkgo_card',
            label: this.archiveReviewMode
              ? '第一幕卷宗 · 银杏叶与博物馆明信片'
              : '【第一幕 P01—P04 · 被看见】拖至台灯光圈下（或点击按序游玩）',
            x: this.ginkgoCard.x * w - 76,
            y: this.ginkgoCard.y * h - 36,
            w: 152,
            h: 72
          },
          {
            id: 'act2_card',
            label: this.archiveReviewMode
              ? '第二幕卷宗 · 花火与山径告白档案'
              : '【第二幕 P05—P10 · 靠近的代价（直至表白）】拖至光圈下进入',
            x: this.act2Card.x * w - 76,
            y: this.act2Card.y * h - 36,
            w: 152,
            h: 72
          },
          {
            id: 'ticket',
            label: this.archiveReviewMode
              ? '第四幕 · 海岸支线雨夜车票'
              : '【第四幕切片 P22 · 雨中误读】拖至台灯光圈下（独立切片）',
            x: this.ticket.x * w - 68,
            y: this.ticket.y * h - 32,
            w: 136,
            h: 64
          }
        ];
        if (this.archiveReviewMode) {
          spots.push({
            id: 'fear_slip',
            label: this.fearCrossedOut ? '已划去的旧日滤镜便签' : '点击用红铅笔划去当年的单方臆测',
            x: w * 0.23,
            y: h * 0.43,
            w: 252,
            h: 92
          });
        } else {
          spots.push({
            id: 'corrupted_sheet',
            label: '损毁的聊天备份页 [0x31..]',
            x: w * 0.14,
            y: h * 0.62,
            w: 150,
            h: 95
          });
        }
        return spots;
      }

      if (this.scene === 'library_beam') {
        return [
          {
            id: 'p02_note',
            label: this.p02NoteRead ? '写满异国随笔批注的笔记本' : '桌上的阅读批注本 · 点击翻看',
            x: w * 0.36,
            y: h * 0.56,
            w: w * 0.15,
            h: h * 0.16
          },
          {
            id: 'phone_hand',
            label: '旅人掌中的手机（高频分享与逐条回复）',
            x: w * 0.48,
            y: h * 0.42,
            w: w * 0.14,
            h: h * 0.44
          }
        ];
      }

      if (this.scene === 'clinic_corridor') {
        return [{
          id: 'clinic_door',
          label: '东门内科诊所 · 走进候诊区',
          x: w * 0.58,
          y: h * 0.22,
          w: w * 0.28,
          h: h * 0.54
        }];
      }

      if (this.scene === 'train_journey') {
        return [
          {
            id: 'p03_book',
            label: this.p03BookTouched ? '已折角摘录的《共同阅读的书》' : '窗边摊开的平装书 · 点击折角画线',
            x: w * 0.28,
            y: h * 0.56,
            w: w * 0.16,
            h: h * 0.18
          },
          {
            id: 'phone_hand',
            label: '掌中手机（远岸 ／ 旧伴双线消息）',
            x: w * 0.48,
            y: h * 0.42,
            w: w * 0.14,
            h: h * 0.44
          }
        ];
      }

      if (this.scene === 'museum_postcard') {
        return [
          {
            id: 'p04_postcard',
            label: this.p04PostcardWritten
              ? '写有他短诗的博物馆纪念明信片（已收录物品匣）'
              : '纪念品台空白明信片与钢笔 · 点击与他一起落笔书写',
            x: w * 0.34,
            y: h * 0.52,
            w: w * 0.18,
            h: h * 0.18
          }
        ];
      }

      if (this.scene === 'skytree_walk') {
        return [
          {
            id: 'p05_bench',
            label: this.p05BootRested ? '街角暖灯长椅（已贴好创可贴）' : '老街转角长椅 · 点击坐下缓解新短靴磨脚',
            x: w * 0.08,
            y: h * 0.58,
            w: w * 0.22,
            h: h * 0.26
          }
        ];
      }

      if (this.scene === 'room_firework_draft') {
        return [
          {
            id: 'phone_hand',
            label: '发光的手机输入框（编辑周六花火大会邀请）',
            x: w * 0.42,
            y: h * 0.38,
            w: w * 0.18,
            h: h * 0.48
          }
        ];
      }

      if (this.scene === 'fireworks_bay') {
        return [
          {
            id: 'p07_earphone',
            label: this.p07EarphoneShared ? '正在播放同一首歌的共享耳机' : '连接两人的白色有线耳机 · 点击倾听',
            x: w * 0.33,
            y: h * 0.46,
            w: w * 0.18,
            h: h * 0.24
          },
          {
            id: 'p07_viewfinder',
            label: this.p07PhotoTaken ? '已定格的花火夜空画面' : '举起手机对准夜空花火 · 记录这一刻',
            x: w * 0.22,
            y: h * 0.12,
            w: w * 0.42,
            h: h * 0.28
          }
        ];
      }

      if (this.scene === 'post_and_map') {
        if (!this.p08CableSuspended) {
          return [
            {
              id: 'p08_boardgame',
              label: this.p08BoardgameGifted
                ? '中文桌游（已交到远岸手中）'
                : '帆布包里的【中文桌游】礼盒 · 点击拿出或收起',
              x: w * 0.35,
              y: h * 0.49,
              w: w * 0.17,
              h: h * 0.21
            }
          ];
        }
        return [];
      }

      if (this.scene === 'mountain_rain') {
        return [
          {
            id: 'p09_trail_rail',
            label: '风雨山径亭檐 · 深吸一口气',
            x: w * 0.24,
            y: h * 0.38,
            w: w * 0.36,
            h: h * 0.46
          }
        ];
      }

      if (this.scene === 'midnight_return') {
        return [
          {
            id: 'phone_hand',
            label: '凌晨亮起的手机屏幕',
            x: w * 0.44,
            y: h * 0.42,
            w: w * 0.16,
            h: h * 0.44
          }
        ];
      }

      if (this.scene === 'ginkgo_avenue') {
        return [
          {
            id: 'p01_form',
            label: this.p01FormFixed
              ? '已改好片假名的异国登记表'
              : '填错栏位的异国登记表 · 点击请教／核对写法',
            x: w * 0.34,
            y: h * 0.45,
            w: w * 0.15,
            h: h * 0.19
          }
        ];
      }

      if (this.scene === 'twilight_crossing') {
        return [
          {
            id: 'pastry_shop',
            label: this.p01BoughtPastry
              ? '街角秋栗点心铺（已买好回礼点心盒）'
              : '街角秋栗点心铺 · 买一盒栗子点心当场回礼',
            x: w * 0.04,
            y: h * 0.3,
            w: w * 0.2,
            h: h * 0.46
          },
          {
            id: 'phone_hand',
            label: '旅人掌中的手机（远岸 ／ 旧伴）',
            x: w * 0.45,
            y: h * 0.42,
            w: w * 0.14,
            h: h * 0.44
          }
        ];
      }

      if (this.scene === 'station') {
        return [
          {
            id: 'vending',
            label: this.hasWarmTea ? '自动贩卖机（手心已有热焙茶）' : '自动热饮机 · 买一罐热焙茶暖手',
            x: w * 0.05,
            y: h * 0.34,
            w: w * 0.16,
            h: h * 0.44
          },
          {
            id: 'fog_window',
            label: this.fogRevealed ? '北口 19:25 临客巴士通告牌' : '起雾的候车室玻璃（按住来回擦拭水汽）',
            x: w * 0.21,
            y: h * 0.27,
            w: w * 0.25,
            h: h * 0.36
          },
          {
            id: 'phone_hand',
            label: '旅人掌中的手机',
            x: w * 0.46,
            y: h * 0.42,
            w: w * 0.13,
            h: h * 0.44
          }
        ];
      }

      if (this.scene === 'inn') {
        return [
          {
            id: 'inn_phone',
            label: '充电中的手机',
            x: w * 0.46,
            y: h * 0.64,
            w: w * 0.18,
            h: h * 0.16
          },
          {
            id: 'inn_lamp',
            label: this.innLampOn ? '床头灯拉绳 · 熄灯入睡' : '床头灯已熄灭',
            x: w * 0.22,
            y: h * 0.24,
            w: w * 0.16,
            h: h * 0.38
          }
        ];
      }

      return [];
    }

    _hitTest(px, py) {
      const spots = this._getHotspots();
      for (let i = spots.length - 1; i >= 0; i--) {
        const s = spots[i];
        if (px >= s.x && px <= s.x + s.w && py >= s.y && py <= s.y + s.h) return s;
      }
      return null;
    }

    _bindPointer() {
      const getPos = (e) => {
        const rect = this.canvas.getBoundingClientRect();
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        return { x: clientX - rect.left, y: clientY - rect.top };
      };

      const onDown = (e) => {
        const pt = getPos(e);
        this.cursorPx = pt;
        if (window.CinemaAudio) window.CinemaAudio.init();

        const hit = this._hitTest(pt.x, pt.y);
        if (this.scene === 'desk' && hit && hit.id === 'ginkgo_card' && !this.archiveReviewMode) {
          this.ginkgoCard.dragging = true;
          this._dragMoved = false;
          return;
        }
        if (this.scene === 'desk' && hit && hit.id === 'act2_card' && !this.archiveReviewMode) {
          this.act2Card.dragging = true;
          this._dragMoved = false;
          return;
        }
        if (this.scene === 'desk' && hit && hit.id === 'ticket' && !this.archiveReviewMode) {
          this.ticket.dragging = true;
          this._dragMoved = false;
          return;
        }
        if (this.scene === 'station' && hit && hit.id === 'fog_window') {
          this.isWipingFog = true;
          this._wipeFogAt(pt.x, pt.y);
          return;
        }
        if (hit && this.onInteract) {
          this.onInteract(hit.id);
        }
      };

      const onMove = (e) => {
        const pt = getPos(e);
        this.cursorPx = pt;
        this.mouseX = (pt.x / this.width - 0.5) * 2;
        this.mouseY = (pt.y / this.height - 0.5) * 2;

        if (this.ginkgoCard.dragging) {
          this._dragMoved = true;
          this.ginkgoCard.x = Math.max(0.12, Math.min(0.88, pt.x / this.width));
          this.ginkgoCard.y = Math.max(0.18, Math.min(0.86, pt.y / this.height));
          const dx = this.ginkgoCard.x - this.lampTarget.x;
          const dy = this.ginkgoCard.y - this.lampTarget.y;
          this.ginkgoCard.inLampFocus = Math.hypot(dx, dy) < this.lampTarget.r;
          this.canvas.style.cursor = 'grabbing';
          return;
        }

        if (this.act2Card.dragging) {
          this._dragMoved = true;
          this.act2Card.x = Math.max(0.12, Math.min(0.88, pt.x / this.width));
          this.act2Card.y = Math.max(0.18, Math.min(0.86, pt.y / this.height));
          const dx = this.act2Card.x - this.lampTarget.x;
          const dy = this.act2Card.y - this.lampTarget.y;
          this.act2Card.inLampFocus = Math.hypot(dx, dy) < this.lampTarget.r;
          this.canvas.style.cursor = 'grabbing';
          return;
        }

        if (this.ticket.dragging) {
          this._dragMoved = true;
          this.ticket.x = Math.max(0.12, Math.min(0.88, pt.x / this.width));
          this.ticket.y = Math.max(0.18, Math.min(0.86, pt.y / this.height));
          const dx = this.ticket.x - this.lampTarget.x;
          const dy = this.ticket.y - this.lampTarget.y;
          this.ticket.inLampFocus = Math.hypot(dx, dy) < this.lampTarget.r;
          this.canvas.style.cursor = 'grabbing';
          return;
        }

        if (this.isWipingFog) {
          this._wipeFogAt(pt.x, pt.y);
          this.canvas.style.cursor = 'grabbing';
          return;
        }

        const hit = this._hitTest(pt.x, pt.y);
        this.hoveredHotspot = hit;
        this.canvas.style.cursor = hit ? 'pointer' : 'default';
      };

      const onUp = () => {
        if (this.ginkgoCard.dragging) {
          this.ginkgoCard.dragging = false;
          if (this.ginkgoCard.inLampFocus || !this._dragMoved) {
            if (this.onInteract) this.onInteract('ginkgo_enter');
          }
        }
        if (this.act2Card.dragging) {
          this.act2Card.dragging = false;
          if (this.act2Card.inLampFocus || !this._dragMoved) {
            if (this.onInteract) this.onInteract('act2_enter');
          }
        }
        if (this.act2Card.dragging) {
          this._dragMoved = true;
          this.act2Card.x = Math.max(0.12, Math.min(0.88, pt.x / this.width));
          this.act2Card.y = Math.max(0.18, Math.min(0.86, pt.y / this.height));
          const dx = this.act2Card.x - this.lampTarget.x;
          const dy = this.act2Card.y - this.lampTarget.y;
          this.act2Card.inLampFocus = Math.hypot(dx, dy) < this.lampTarget.r;
          this.canvas.style.cursor = 'grabbing';
          return;
        }

        if (this.ticket.dragging) {
          this.ticket.dragging = false;
          if (this.ticket.inLampFocus || !this._dragMoved) {
            if (this.onInteract) this.onInteract('ticket_enter');
          }
        }
        if (this.isWipingFog) {
          this.isWipingFog = false;
          this._measureFogCleared();
        }
        this.canvas.style.cursor = this.hoveredHotspot ? 'pointer' : 'default';
      };

      this.canvas.addEventListener('mousedown', onDown);
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
      this.canvas.addEventListener('touchstart', (e) => onDown(e), { passive: true });
      this.canvas.addEventListener('touchmove', (e) => onMove(e), { passive: true });
      window.addEventListener('touchend', onUp);
    }

    _wipeFogAt(px, py) {
      const w = this.width;
      const h = this.height;
      const winX = w * 0.21;
      const winY = h * 0.27;
      const winW = w * 0.25;
      const winH = h * 0.36;

      const fx = ((px - winX) / winW) * this.fogCanvas.width;
      const fy = ((py - winY) / winH) * this.fogCanvas.height;
      if (fx < -20 || fx > this.fogCanvas.width + 20 || fy < -20 || fy > this.fogCanvas.height + 20) return;

      const fctx = this.fogCtx;
      fctx.save();
      fctx.globalCompositeOperation = 'destination-out';
      const grad = fctx.createRadialGradient(fx, fy, 6, fx, fy, 30);
      grad.addColorStop(0, 'rgba(0,0,0,0.92)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      fctx.fillStyle = grad;
      fctx.beginPath();
      fctx.arc(fx, fy, 30, 0, Math.PI * 2);
      fctx.fill();
      fctx.restore();

      if (window.CinemaAudio) window.CinemaAudio.playGlassWipe();
      if (this.tick % 6 === 0) this._measureFogCleared();
    }

    _measureFogCleared() {
      const fw = this.fogCanvas.width;
      const fh = this.fogCanvas.height;
      const img = this.fogCtx.getImageData(
        Math.floor(fw * 0.15),
        Math.floor(fh * 0.2),
        Math.floor(fw * 0.7),
        Math.floor(fh * 0.6)
      );
      const data = img.data;
      let cleared = 0;
      const total = data.length / 4;
      for (let i = 3; i < data.length; i += 16) {
        if (data[i] < 110) cleared++;
      }
      this.fogClearedRatio = cleared / (total / 4);
      if (this.fogClearedRatio > 0.34 && !this.fogRevealed) {
        this.fogRevealed = true;
        if (this.onInteract) this.onInteract('fog_cleared');
      }
    }

    _loop() {
      this.tick++;
      const targetAlpha = this.farShoreCut ? 1 : 0;
      this.cutAlpha += (targetAlpha - this.cutAlpha) * 0.08;
      if (Math.abs(this.cutAlpha - targetAlpha) < 0.005) this.cutAlpha = targetAlpha;

      const shieldTarget = this.p01Protected ? 1 : 0;
      this.p01ShieldAnim += (shieldTarget - this.p01ShieldAnim) * 0.07;
      if (this.p01HeadlightSweep >= 0 && this.p01HeadlightSweep <= 1.4) {
        this.p01HeadlightSweep += 0.028;
      }

      if (this.p09TenSpeedTimer > 0) this.p09TenSpeedTimer--;
      const hugTarget = this.p09HugState === 'embrace' ? 1 : this.p09HugState === 'step_back' ? -0.35 : 0;
      this.p09HugAnim += (hugTarget - this.p09HugAnim) * 0.08;
      const meetTarget = this.p10Met ? 1 : 0;
      this.p10MeetAnim += (meetTarget - this.p10MeetAnim) * 0.06;
      if (this.scene === 'fireworks_bay' && this.p07FireworkLevel >= 1 && this.p07FireworkLevel <= 2) {
        if (this.tick % 95 === 0) {
          this.launchFireworkBurst(this.p07FireworkLevel === 1 ? '#F7A44C' : '#E8C57B');
        }
      }

      this._render();
      requestAnimationFrame(() => this._loop());
    }

    _render() {
      if (!this.ctx) return;
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.width, this.height);

      if (this.scene === 'desk') {
        this._drawDeskScene(ctx);
      } else if (this.scene === 'ginkgo_avenue') {
        this._drawGinkgoAvenueScene(ctx);
      } else if (this.scene === 'twilight_crossing') {
        this._drawTwilightCrossingScene(ctx);
      } else if (this.scene === 'library_beam') {
        this._drawLibraryBeamScene(ctx);
      } else if (this.scene === 'clinic_corridor') {
        this._drawClinicCorridorScene(ctx);
      } else if (this.scene === 'train_journey') {
        this._drawTrainJourneyScene(ctx);
      } else if (this.scene === 'museum_postcard') {
        this._drawMuseumPostcardScene(ctx);
      } else if (this.scene === 'skytree_walk') {
        this._drawSkytreeWalkScene(ctx);
      } else if (this.scene === 'room_firework_draft') {
        this._drawRoomFireworkDraftScene(ctx);
      } else if (this.scene === 'fireworks_bay') {
        this._drawFireworksBayScene(ctx);
      } else if (this.scene === 'post_and_map') {
        this._drawPostAndMapScene(ctx);
      } else if (this.scene === 'mountain_rain') {
        this._drawMountainRainScene(ctx);
      } else if (this.scene === 'midnight_return') {
        this._drawMidnightReturnScene(ctx);
      } else if (this.scene === 'station') {
        this._drawStationScene(ctx);
      } else if (this.scene === 'bus') {
        this._drawBusScene(ctx);
      } else if (this.scene === 'street_rain') {
        this._drawStreetRainScene(ctx);
      } else if (this.scene === 'inn') {
        this._drawInnScene(ctx);
      }

      // 若触发了远岸异地暗影分屏蒙太奇，叠加在画面左侧
      if (this.cutAlpha > 0.01) {
        this._drawFarShoreSplitCut(ctx, this._lastActiveCut, this.cutAlpha);
      }

      this._drawHotspotHint(ctx);
    }

    // ================= 双主角暗影轮廓精绘函数（不画五官，靠姿态、呼吸与边缘光传神） =================

    /**
     * 绘制「旅人（女）」全身／七分暗影轮廓（锚点 x, y 为脚底地面基准）
     * 视觉特征：及腰飘逸长发、纤细颈肩、收腰线条、随风微摆的 A 字中长裙摆、纤细小腿与短靴
     */
    _drawTravelerSilhouette(ctx, x, y, scale, opts) {
      const lookDown = opts.lookDown !== false;
      const rimColor = opts.rimColor || 'rgba(168, 212, 235, 0.68)';
      const fillDark = opts.fillDark || '#0F161B';
      const breath = Math.sin(this.tick * 0.04) * 1.2;
      const hairSway = Math.sin(this.tick * 0.048) * 4.5;
      const skirtSway = Math.sin(this.tick * 0.038 + 0.7) * 3.5;
      const headPitch = lookDown ? 0.15 : -0.04;

      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);

      // 地面微弱积水倒影
      ctx.fillStyle = 'rgba(12, 18, 23, 0.36)';
      ctx.beginPath();
      ctx.ellipse(0, 3, 28, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // 1. 手机屏幕投向胸口、下颌与裙摆前侧的柔和光晕
      if (opts.holdingPhone) {
        const pg = ctx.createRadialGradient(-36, -158, 2, -28, -172, 92);
        pg.addColorStop(0, opts.phoneBright ? 'rgba(182, 230, 250, 0.55)' : 'rgba(144, 194, 220, 0.34)');
        pg.addColorStop(1, 'rgba(16, 23, 28, 0)');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(-30, -168, 92, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. 纤细女性双腿与短靴剪影（从裙摆 -62 延伸至地面 0）
      ctx.fillStyle = fillDark;
      // 前侧微承重腿
      ctx.beginPath();
      ctx.moveTo(-13, -66);
      ctx.quadraticCurveTo(-15, -34, -12, -10);
      ctx.lineTo(-22, -2); // 女式短靴鞋尖（朝左）
      ctx.lineTo(-21, 1);
      ctx.lineTo(-5, 1);
      ctx.lineTo(-5, -12);
      ctx.quadraticCurveTo(-4, -36, -3, -66);
      ctx.closePath();
      ctx.fill();

      // 后侧微放松小腿（带自然交叉步态）
      ctx.beginPath();
      ctx.moveTo(5, -66);
      ctx.quadraticCurveTo(9, -35, 13, -11);
      ctx.lineTo(4, -2);
      ctx.lineTo(5, 1);
      ctx.lineTo(19, 1);
      ctx.lineTo(18, -12);
      ctx.quadraticCurveTo(17, -36, 15, -66);
      ctx.closePath();
      ctx.fill();

      // 小腿前缘细微轮廓高光
      ctx.strokeStyle = rimColor;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-13, -60);
      ctx.quadraticCurveTo(-15, -32, -13, -10);
      ctx.lineTo(-21, -2);
      ctx.stroke();

      // 3. 飘逸 A 字中长裙摆（收腰 -136 散开至波浪裙摆 -60，一目了然的女性裙装剪影）
      ctx.save();
      ctx.translate(0, breath * 0.4);
      ctx.fillStyle = fillDark;
      ctx.beginPath();
      ctx.moveTo(-13, -138); // 纤细前腰
      ctx.quadraticCurveTo(-28, -102, -41 + skirtSway * 0.5, -62); // 前裙摆外展弧线
      // 波浪百褶裙底边
      ctx.quadraticCurveTo(-22, -55, -4, -60);
      ctx.quadraticCurveTo(16, -64, 44 + skirtSway, -57); // 后裙摆随风轻扬
      ctx.quadraticCurveTo(28, -98, 15, -138); // 后腰收束
      ctx.closePath();
      ctx.fill();

      // 裙褶暗部层次线与前裙摆边缘光
      ctx.strokeStyle = rimColor;
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.moveTo(-13, -136);
      ctx.quadraticCurveTo(-28, -102, -40 + skirtSway * 0.5, -62);
      ctx.quadraticCurveTo(-18, -56, 6, -60);
      ctx.stroke();

      // 4. 女性纤巧上身与收腰针织／短外套轮廓（-194 肩颈 至 -136 细腰）
      ctx.fillStyle = fillDark;
      ctx.beginPath();
      ctx.moveTo(-11, -196); // 纤细前颈下端
      ctx.quadraticCurveTo(-21, -174, -19, -158); // 女性胸线柔和剪影
      ctx.quadraticCurveTo(-15, -146, -13, -136); // 明显收腰
      ctx.lineTo(15, -136);
      ctx.quadraticCurveTo(21, -165, 17, -192);   // 柔顺窄肩背
      ctx.closePath();
      ctx.fill();

      // 上身前缘轮廓光
      ctx.strokeStyle = rimColor;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(-12, -194);
      ctx.quadraticCurveTo(-21, -174, -19, -158);
      ctx.quadraticCurveTo(-15, -146, -13, -137);
      ctx.stroke();

      // 5. 披肩及腰长发（核心女性特征：从头顶倾泻至后背与腰际的波浪长发＋飘动发丝）
      ctx.save();
      ctx.translate(1, -210);
      ctx.rotate(-headPitch);

      // 脑后倾泻而下的及腰长发主体
      ctx.fillStyle = opts.hairDark || '#131C23';
      ctx.beginPath();
      ctx.moveTo(-4, -30);
      ctx.quadraticCurveTo(22, -32, 26, -6); // 后脑饱满弧度
      ctx.bezierCurveTo(
        29 + hairSway * 0.4,
        24,
        38 + hairSway * 0.8,
        48,
        32 + hairSway,
        74 // 长发一直垂落到腰际！
      );
      ctx.quadraticCurveTo(20 + hairSway * 0.7, 68, 15 + hairSway * 0.5, 52);
      ctx.quadraticCurveTo(10, 32, 6, 12);
      ctx.closePath();
      ctx.fill();

      // 长发外沿发丝飞扬与轮廓光
      ctx.strokeStyle = rimColor;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(21, -18);
      ctx.bezierCurveTo(28 + hairSway * 0.4, 18, 39 + hairSway * 0.8, 46, 33 + hairSway, 73);
      ctx.stroke();

      // 另一缕轻盈飘起的长发丝
      ctx.strokeStyle = opts.hairDark || '#131C23';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(22, 4);
      ctx.quadraticCurveTo(36 + hairSway * 0.9, 34, 41 + hairSway * 1.25, 62);
      ctx.stroke();

      // 女性柔和侧脸与纤细天鹅颈剪影
      ctx.fillStyle = fillDark;
      ctx.beginPath();
      ctx.moveTo(-14, -24); // 轻盈斜刘海
      ctx.quadraticCurveTo(-20, -14, -18, -6); // 柔和额线与秀气微翘鼻尖
      ctx.quadraticCurveTo(-22, -2, -18, 3);
      ctx.quadraticCurveTo(-19, 8, -14, 11);   // 精致小巧下巴
      ctx.quadraticCurveTo(-8, 12, -7, 20);    // 纤细颈线
      ctx.lineTo(7, 20);
      ctx.lineTo(12, -16);
      ctx.quadraticCurveTo(6, -31, -14, -24);
      ctx.closePath();
      ctx.fill();

      // 颊边垂落的一缕耳侧长发与侧颜高光
      ctx.strokeStyle = rimColor;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-15, -21);
      ctx.quadraticCurveTo(-20, -10, -18, -3);
      ctx.quadraticCurveTo(-19, 6, -14, 11);
      ctx.stroke();

      ctx.strokeStyle = fillDark;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-10, -10);
      ctx.quadraticCurveTo(-15 + hairSway * 0.25, 10, -12 + hairSway * 0.4, 28);
      ctx.stroke();
      ctx.restore();

      // 6. 纤细手臂与持握手机剪影
      if (opts.holdingPhone) {
        ctx.fillStyle = fillDark;
        ctx.beginPath();
        ctx.moveTo(-4, -182);
        ctx.lineTo(-18, -150);
        ctx.lineTo(-37, -158);
        ctx.lineTo(-35, -165);
        ctx.lineTo(-15, -158);
        ctx.lineTo(3, -184);
        ctx.closePath();
        ctx.fill();

        ctx.save();
        ctx.translate(-39, -163);
        ctx.rotate(-0.36);
        ctx.fillStyle = '#0B0F12';
        this._roundRect(ctx, -10, -4, 20, 8, 2, true, false);
        ctx.fillStyle = opts.phoneBright ? '#D9F0FC' : '#9CC4DA';
        ctx.fillRect(-8, -3.8, 16, 2.8);
        ctx.restore();
      }

      // 7. 热焙茶罐与袅袅白汽
      if (opts.hasTea) {
        ctx.fillStyle = '#8A4436';
        this._roundRect(ctx, -50, -154, 13, 20, 3, true, false);
        for (let s = 0; s < 3; s++) {
          const offset = (this.tick * 0.42 + s * 12) % 34;
          const sy = -159 - offset;
          const sx = -43 + Math.sin(this.tick * 0.06 + s) * 4;
          const a = Math.max(0, 0.34 - offset / 100);
          ctx.fillStyle = `rgba(244, 234, 216, ${a})`;
          ctx.beginPath();
          ctx.arc(sx, sy, 2.8 + s * 0.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
      ctx.restore();
    }

    /**
     * 绘制「远岸（男）」全身／七分暗影轮廓（锚点 x, y 为脚底地面基准，身高明显高于旅人）
     * 视觉特征：利落清爽男生短发、喉结与硬朗下颌线、挺拔宽肩风衣、笔直男装西裤双腿与皮鞋
     */
    _drawFarShoreSilhouette(ctx, x, y, scale, opts) {
      const rimColor = opts.rimColor || 'rgba(180, 214, 230, 0.58)';
      const fillDark = opts.fillDark || '#0C1116';
      const breath = Math.sin(this.tick * 0.034 + 1.2) * 1.1;
      const headPitch = opts.typing ? 0.18 : 0.08;

      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);

      // 地面暗影
      ctx.fillStyle = 'rgba(8, 12, 16, 0.42)';
      ctx.beginPath();
      ctx.ellipse(0, 3, 34, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // 1. 笔直修长的男装西裤双腿与男鞋（从风衣下摆 -106 延伸至地面 0，比旅人更高挺）
      ctx.fillStyle = fillDark;
      // 前迈右腿（笔直裤线）
      ctx.beginPath();
      ctx.moveTo(4, -112);
      ctx.lineTo(18, -112);
      ctx.lineTo(20, -11);
      ctx.lineTo(31, -3); // 男式皮鞋鞋尖（朝右）
      ctx.lineTo(30, 1);
      ctx.lineTo(7, 1);
      ctx.lineTo(6, -112);
      ctx.closePath();
      ctx.fill();

      // 站立左腿（分明的男装双腿裤管间隙）
      ctx.beginPath();
      ctx.moveTo(-20, -112);
      ctx.lineTo(-5, -112);
      ctx.lineTo(-4, -10);
      ctx.lineTo(4, -3);
      ctx.lineTo(4, 1);
      ctx.lineTo(-18, 1);
      ctx.lineTo(-19, -112);
      ctx.closePath();
      ctx.fill();

      // 西裤前裤线微光
      ctx.strokeStyle = rimColor;
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.moveTo(18, -104);
      ctx.lineTo(20, -11);
      ctx.lineTo(30, -3);
      ctx.stroke();

      ctx.save();
      ctx.translate(0, breath * 0.4);

      // 若在街头撑黑伞（19:22 出站口）
      if (opts.umbrella) {
        ctx.strokeStyle = '#1F2A32';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(14, -160);
        ctx.lineTo(8, -286);
        ctx.stroke();

        ctx.fillStyle = '#090E12';
        ctx.beginPath();
        ctx.moveTo(-82, -268);
        ctx.quadraticCurveTo(8, -310, 96, -264);
        ctx.quadraticCurveTo(44, -270, 8, -267);
        ctx.quadraticCurveTo(-36, -270, -82, -268);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = rimColor;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-78, -268);
        ctx.quadraticCurveTo(8, -308, 94, -264);
        ctx.stroke();
      }

      // 手机微光照亮胸前
      if (opts.phoneOn) {
        const pg = ctx.createRadialGradient(44, -172, 2, 34, -188, 86);
        pg.addColorStop(0, 'rgba(186, 226, 244, 0.44)');
        pg.addColorStop(1, 'rgba(12, 17, 21, 0)');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(36, -184, 86, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. 男性宽肩挺拔中长款风衣／外套（-218 宽肩领口 至 -104 直筒衣摆，硬朗直线条）
      ctx.fillStyle = fillDark;
      ctx.beginPath();
      ctx.moveTo(-30, -212); // 宽阔后肩角
      ctx.lineTo(-12, -226); // 男式立领后沿
      ctx.lineTo(15, -220);  // 前领口
      ctx.lineTo(25, -206);  // 前胸肩宽
      ctx.lineTo(28, -104);  // 利落直筒男装衣摆
      ctx.lineTo(-32, -104);
      ctx.lineTo(-33, -186);
      ctx.closePath();
      ctx.fill();

      // 斜挎通勤包带细节
      ctx.strokeStyle = '#1A252E';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(-20, -218);
      ctx.lineTo(24, -128);
      ctx.stroke();

      // 男装风衣前襟与立领硬朗高光线
      ctx.strokeStyle = rimColor;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(15, -220);
      ctx.lineTo(25, -206);
      ctx.lineTo(28, -105);
      ctx.stroke();

      // 3. 清爽利落男生短发与硬朗侧颜轮廓（清爽推剪后颈、眉骨、高鼻梁、下颌角与颈线）
      ctx.save();
      ctx.translate(1, -242);
      ctx.rotate(headPitch);

      ctx.fillStyle = fillDark;
      ctx.beginPath();
      // 男生短碎刘海与头顶蓬松短发层次
      ctx.moveTo(17, -24);
      ctx.lineTo(21, -18);
      ctx.lineTo(17, -15);
      ctx.quadraticCurveTo(22, -8, 22, -2); // 直挺鼻梁
      ctx.lineTo(19, 1);
      ctx.quadraticCurveTo(21, 7, 16, 12);  // 分明的男性下颌线
      ctx.lineTo(7, 13);
      ctx.lineTo(8, 17);                    // 微显喉结转折的男性颈部
      ctx.lineTo(6, 23);
      ctx.lineTo(-10, 23);
      ctx.lineTo(-12, 11);                  // 干净推短的后颈发际线（绝无长发拖尾）
      ctx.quadraticCurveTo(-22, 0, -20, -17);
      ctx.quadraticCurveTo(-14, -33, 6, -32);
      ctx.lineTo(12, -29);
      ctx.closePath();
      ctx.fill();

      // 男性侧额、鼻梁与下颌轮廓光
      ctx.strokeStyle = rimColor;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(18, -21);
      ctx.lineTo(22, -2);
      ctx.lineTo(16, 12);
      ctx.stroke();
      ctx.restore();

      // 4. 男性手臂与持握手机剪影
      ctx.fillStyle = fillDark;
      ctx.beginPath();
      ctx.moveTo(6, -192);
      ctx.lineTo(22, -162);
      ctx.lineTo(42, -170);
      ctx.lineTo(40, -178);
      ctx.lineTo(23, -171);
      ctx.lineTo(14, -196);
      ctx.closePath();
      ctx.fill();

      if (opts.phoneOn) {
        ctx.save();
        ctx.translate(44, -175);
        ctx.rotate(0.32);
        ctx.fillStyle = '#D2ECF9';
        this._roundRect(ctx, -10, -4, 20, 8, 2, true, false);
        ctx.restore();
      }

      ctx.restore();
      ctx.restore();
    }

    /**
     * 异地分屏暗影蒙太奇镜头（左侧切入远岸所在的空间：18:26 地铁站台 → 隧道断网 → 19:22 街灯伞下 → 20:16 夜窗）
     */
    _drawFarShoreSplitCut(ctx, mode, alpha) {
      const w = this.width;
      const h = this.height;
      const splitW = w * 0.37;

      ctx.save();
      ctx.globalAlpha = alpha;

      // 斜切电影分屏遮罩
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(splitW + 24, 0);
      ctx.lineTo(splitW - 22, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.clip();

      if (mode === 'subway_1826' || mode === 'tunnel_lost') {
        // 冷白偏青的地下铁站台／车厢光景
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#0E1519');
        g.addColorStop(0.5, mode === 'tunnel_lost' ? '#090D10' : '#1A272E');
        g.addColorStop(1, '#0A0E11');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, splitW + 30, h);

        // 飞速掠过的地下隧道灯带条纹
        const bandY = (this.tick * 9) % (h + 120) - 60;
        ctx.fillStyle = mode === 'tunnel_lost' ? 'rgba(130, 165, 180, 0.05)' : 'rgba(195, 232, 245, 0.14)';
        ctx.fillRect(18, bandY, splitW - 40, 56);

        // 车厢竖向不锈钢扶手剪影
        ctx.strokeStyle = 'rgba(160, 190, 205, 0.22)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(splitW * 0.72, 0);
        ctx.lineTo(splitW * 0.72, h);
        ctx.stroke();

        // 远岸通勤全身暗影轮廓（短发宽肩＋修长男装西裤，脚底落于 h * 0.89）
        this._drawFarShoreSilhouette(ctx, splitW * 0.45, h * 0.89, 1.0, {
          phoneOn: mode === 'subway_1826',
          typing: mode === 'subway_1826',
          umbrella: false,
          rimColor: mode === 'tunnel_lost' ? 'rgba(110, 136, 150, 0.25)' : 'rgba(190, 230, 245, 0.62)'
        });

        // 隧道信号中断时的细微暗角与提示文字
        ctx.fillStyle = 'rgba(220, 232, 238, 0.48)';
        ctx.font = '10.5px monospace';
        ctx.fillText(
          mode === 'tunnel_lost' ? 'METRO TUNNEL // NO SIGNAL' : '18:26 // 换乘站台',
          18,
          h - 22
        );
      } else if (mode === 'exit_1922') {
        // 19:22 远岸走出地铁站，另一座城市路灯与屋檐雨丝下撑伞打字的暗影
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#141D24');
        g.addColorStop(0.55, '#24333D');
        g.addColorStop(1, '#10161B');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, splitW + 30, h);

        // 城市街灯暖光晕照在他的伞顶
        const lamp = ctx.createRadialGradient(splitW * 0.65, h * 0.16, 6, splitW * 0.55, h * 0.35, splitW * 0.85);
        lamp.addColorStop(0, 'rgba(244, 198, 132, 0.34)');
        lamp.addColorStop(1, 'rgba(20, 29, 36, 0)');
        ctx.fillStyle = lamp;
        ctx.fillRect(0, 0, splitW + 30, h);

        this._drawFarShoreSilhouette(ctx, splitW * 0.45, h * 0.89, 0.98, {
          phoneOn: true,
          typing: true,
          umbrella: true,
          rimColor: 'rgba(242, 204, 146, 0.68)'
        });

        ctx.fillStyle = 'rgba(238, 224, 198, 0.58)';
        ctx.font = '10.5px monospace';
        ctx.fillText('19:22 // 地铁出站口 · 信号恢复', 18, h - 22);
      } else if (mode === 'night_2016') {
        // 20:16 远岸回到住处窗前的安静暗影，与旅馆暖灯遥相呼应
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#121820');
        g.addColorStop(1, '#1D2730');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, splitW + 30, h);

        this._drawFarShoreSilhouette(ctx, splitW * 0.45, h * 0.89, 0.98, {
          phoneOn: true,
          typing: false,
          umbrella: false,
          rimColor: 'rgba(168, 198, 218, 0.55)'
        });

        ctx.fillStyle = 'rgba(220, 228, 236, 0.48)';
        ctx.font = '10.5px monospace';
        ctx.fillText('20:16 // 另一座城市的窗前', 18, h - 22);
      } else if (mode === 'reading_split') {
        // P03 远方陪伴分屏：城市书桌暖灯下读着同一本书回复你的远岸剪影
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#1B2220');
        g.addColorStop(1, '#2C261F');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, splitW + 30, h);

        const warm = ctx.createRadialGradient(splitW * 0.62, h * 0.25, 8, splitW * 0.5, h * 0.45, splitW * 0.85);
        warm.addColorStop(0, 'rgba(248, 208, 138, 0.34)');
        warm.addColorStop(1, 'rgba(27, 34, 32, 0)');
        ctx.fillStyle = warm;
        ctx.fillRect(0, 0, splitW + 30, h);

        this._drawFarShoreSilhouette(ctx, splitW * 0.45, h * 0.89, 0.98, {
          phoneOn: true,
          typing: true,
          umbrella: false,
          rimColor: 'rgba(246, 212, 146, 0.72)'
        });

        ctx.fillStyle = 'rgba(242, 228, 198, 0.62)';
        ctx.font = '10.5px monospace';
        ctx.fillText('CITY DESK // 同一页书的回音', 18, h - 22);
      }

      ctx.restore();

      // 分屏胶片分割细线
      ctx.save();
      ctx.globalAlpha = alpha * 0.7;
      ctx.strokeStyle = 'rgba(224, 212, 190, 0.42)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(splitW + 24, 0);
      ctx.lineTo(splitW - 22, h);
      ctx.stroke();
      ctx.restore();
    }

    // ================= 四大主场景绘制 =================

    _drawDeskScene(ctx) {
      const w = this.width;
      const h = this.height;
      const px = this.mouseX * 8;
      const py = this.mouseY * 6;

      const bg = ctx.createRadialGradient(w * 0.36, h * 0.45, 30, w * 0.42, h * 0.5, w * 0.85);
      bg.addColorStop(0, '#3A3128');
      bg.addColorStop(0.55, '#221E1A');
      bg.addColorStop(1, '#121314');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // 桌面一角：旧日双人暗影速写卡（两个并肩却留有一寸空隙的背影轮廓，无真实照片）
      ctx.save();
      ctx.translate(w * 0.19 + px * 0.25, h * 0.31 + py * 0.25);
      ctx.rotate(-0.06);
      ctx.fillStyle = '#EAE3D3';
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 14;
      ctx.fillRect(-56, -66, 112, 126);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#2B373E';
      ctx.fillRect(-46, -56, 92, 88);
      // 卡内并肩一男一女暗影双轮廓（左：高个短发裤装男生；右：长发A字裙女生）
      ctx.fillStyle = '#0E1418';
      // 男生（远岸）：短发、宽肩外套、修长双腿裤管
      ctx.beginPath();
      ctx.arc(-16, -34, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-26, -25, 20, 27);
      ctx.fillRect(-24, 2, 7, 25);
      ctx.fillRect(-14, 2, 7, 25);

      // 女生（旅人）：披肩长发、收腰、伞状中长裙摆与纤细双腿
      ctx.beginPath();
      ctx.arc(15, -26, 6.8, 0, Math.PI * 2);
      ctx.fill();
      // 披肩长发轮廓
      ctx.beginPath();
      ctx.moveTo(9, -29);
      ctx.quadraticCurveTo(25, -26, 26, -4);
      ctx.lineTo(8, -6);
      ctx.closePath();
      ctx.fill();
      // 收腰与A字裙摆
      ctx.beginPath();
      ctx.moveTo(9, -18);
      ctx.lineTo(21, -18);
      ctx.lineTo(19, -7);
      ctx.lineTo(28, 13);
      ctx.lineTo(2, 13);
      ctx.lineTo(11, -7);
      ctx.closePath();
      ctx.fill();
      // 纤细小腿
      ctx.fillRect(10, 13, 3.2, 14);
      ctx.fillRect(17, 13, 3.2, 14);
      ctx.fillStyle = '#6A6256';
      ctx.font = '9.5px serif';
      ctx.fillText('重绘速写 · 并肩背影', -44, 48);
      ctx.restore();

      if (!this.archiveReviewMode) {
        ctx.save();
        ctx.translate(w * 0.21 + px * 0.3, h * 0.72 + py * 0.3);
        ctx.rotate(-0.08);
        ctx.fillStyle = '#D9D2C5';
        ctx.shadowColor = 'rgba(0,0,0,0.45)';
        ctx.shadowBlur = 16;
        ctx.fillRect(-75, -46, 150, 92);
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#5B554B';
        ctx.font = '11px monospace';
        ctx.fillText('BACKUP LOG // 62%', -58, -20);
        ctx.fillStyle = 'rgba(90, 82, 72, 0.35)';
        ctx.fillRect(-58, -6, 110, 8);
        ctx.fillRect(-58, 8, 74, 8);
        ctx.fillStyle = '#9E473B';
        ctx.fillText('[0x31..0x33 缺页]', -58, 30);
        ctx.restore();
      }

      // 磁带机
      ctx.save();
      const cx = w * 0.82 + px * 0.35;
      const cy = h * 0.24 + py * 0.35;
      ctx.translate(cx, cy);
      ctx.fillStyle = '#2A2D30';
      ctx.strokeStyle = '#595E63';
      ctx.lineWidth = 1.5;
      ctx.shadowColor = 'rgba(0,0,0,0.5)';
      ctx.shadowBlur = 18;
      this._roundRect(ctx, -84, -44, 168, 88, 6, true, true);
      ctx.shadowBlur = 0;

      ctx.fillStyle = '#191B1D';
      this._roundRect(ctx, -64, -26, 102, 46, 3, true, false);
      const trackMode = window.CinemaAudio ? window.CinemaAudio.tapeTrack : 0;
      const spin = trackMode === 2 ? 0 : this.tick * 0.03;

      [-34, 6].forEach((rx) => {
        ctx.save();
        ctx.translate(rx, -3);
        ctx.rotate(spin);
        ctx.strokeStyle = '#C9A875';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-8, 0);
        ctx.lineTo(8, 0);
        ctx.moveTo(0, -8);
        ctx.lineTo(0, 8);
        ctx.stroke();
        ctx.restore();
      });

      ctx.fillStyle = trackMode === 2 ? '#686D73' : trackMode === 1 ? '#E09F5A' : '#84B092';
      ctx.beginPath();
      ctx.arc(54, -14, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#B8B2A6';
      ctx.font = '10px sans-serif';
      const tNames = ['TAPE A · 雨夜钢琴', 'TAPE B · 暖灯磁带', 'TAPE 0 · 仅雨声'];
      ctx.fillText(tNames[trackMode], -64, 34);
      ctx.restore();

      const lx = this.lampTarget.x * w + px * 0.25;
      const ly = this.lampTarget.y * h + py * 0.25;
      if (!this.archiveReviewMode) {
        ctx.save();
        const activeFocus =
          this.ginkgoCard.inLampFocus || this.act2Card.inLampFocus || this.ticket.inLampFocus;
        ctx.strokeStyle = activeFocus
          ? 'rgba(236, 198, 132, 0.85)'
          : 'rgba(232, 214, 178, 0.24)';
        ctx.setLineDash([5, 6]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(lx, ly, 78, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(232, 214, 178, 0.48)';
        ctx.font = '12px serif';
        ctx.textAlign = 'center';
        ctx.fillText('台灯光圈 · 拖入右侧卷宗回溯（或点顶部章节胶片选关）', lx, ly + 98);
        ctx.restore();
      } else {
        ctx.save();
        ctx.translate(lx + 15, ly + 8);
        ctx.rotate(-0.03);
        ctx.fillStyle = '#F2ECE0';
        ctx.shadowColor = 'rgba(0,0,0,0.4)';
        ctx.shadowBlur = 14;
        ctx.fillRect(-126, -46, 252, 92);
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#4A453E';
        ctx.font = '12px serif';

        const isP01 = this.reviewChapter === 'p01';
        const line1 =
          this.epilogueSlipLine1 ||
          (isP01 ? '“他耐心帮我改表又替我挡车，' : '“18:26 已读不回 =');
        const line2 =
          this.epilogueSlipLine2 ||
          (isP01 ? '  是不是第一天起就对我有特别的意思？”' : '  他在用沉默提醒我别再越界。”');
        const crossNote =
          this.epilogueCrossNote ||
          (isP01
            ? '批注：那是他一贯的周到，而动摇和旧约是我自己的课题。'
            : '批注：那只是二十分钟没信号的地下铁。');

        ctx.fillText(line1, -112, -10);
        ctx.fillText(line2, -112, 12);

        if (this.fearCrossedOut) {
          ctx.strokeStyle = '#A64438';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(-112, -14);
          ctx.lineTo(104, -8);
          ctx.moveTo(-108, 9);
          ctx.lineTo(110, 14);
          ctx.stroke();
          ctx.fillStyle = '#A64438';
          ctx.font = '10.5px serif';
          ctx.fillText(crossNote, -112, 34);
        } else {
          ctx.fillStyle = '#9E473B';
          ctx.font = '11px sans-serif';
          ctx.fillText('［点击便签：用红铅笔划去当时的滤镜推测］', -112, 35);
        }
        ctx.restore();
      }

      // 信物一（第一幕 P01—P04）：夹着金黄银杏叶的初遇卷宗
      ctx.save();
      const gx = this.ginkgoCard.x * w + (this.ginkgoCard.dragging ? 0 : px * 0.38);
      const gy = this.ginkgoCard.y * h + (this.ginkgoCard.dragging ? 0 : py * 0.38);
      ctx.translate(gx, gy);
      ctx.rotate(this.ginkgoCard.dragging ? 0.01 : -0.04);
      ctx.fillStyle = '#F6F1E4';
      ctx.shadowColor = 'rgba(0,0,0,0.55)';
      ctx.shadowBlur = this.ginkgoCard.dragging ? 26 : 15;
      this._roundRect(ctx, -76, -36, 152, 72, 4, true, false);
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#C5A664';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(-70, -30, 140, 60);

      ctx.save();
      ctx.translate(48, -10);
      ctx.rotate(0.35);
      ctx.fillStyle = '#DFAA3C';
      ctx.beginPath();
      ctx.moveTo(0, 11);
      ctx.quadraticCurveTo(-14, -4, -11, -11);
      ctx.quadraticCurveTo(-3, -14, 0, -8);
      ctx.quadraticCurveTo(3, -14, 11, -11);
      ctx.quadraticCurveTo(14, -4, 0, 11);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#8C5B2B';
      ctx.font = 'bold 9.5px sans-serif';
      ctx.fillText('第一幕 P01—P04', -60, -13);
      ctx.fillStyle = '#243028';
      ctx.font = 'bold 13px serif';
      ctx.fillText('被看见 · 银杏与明信片', -60, 5);
      ctx.fillStyle = '#6E665C';
      ctx.font = '9.5px monospace';
      ctx.fillText('初遇 / 图书馆 / 列车 / 博物馆', -60, 21);
      ctx.restore();

      // 信物二（第二幕 P05—P10 直至表白）：冬夜花火与山径告白卷宗
      ctx.save();
      const ax = this.act2Card.x * w + (this.act2Card.dragging ? 0 : px * 0.39);
      const ay = this.act2Card.y * h + (this.act2Card.dragging ? 0 : py * 0.39);
      ctx.translate(ax, ay);
      ctx.rotate(this.act2Card.dragging ? -0.01 : 0.03);
      ctx.fillStyle = '#1E2938';
      ctx.shadowColor = 'rgba(0,0,0,0.58)';
      ctx.shadowBlur = this.act2Card.dragging ? 26 : 15;
      this._roundRect(ctx, -76, -36, 152, 72, 4, true, false);
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#E39A4C';
      ctx.lineWidth = 1.25;
      ctx.strokeRect(-70, -30, 140, 60);

      // 小朵橙金花火纹样
      ctx.strokeStyle = '#F5AD56';
      ctx.lineWidth = 1.2;
      for (let a = 0; a < 8; a++) {
        const rad = (Math.PI * a) / 4;
        ctx.beginPath();
        ctx.moveTo(48 + Math.cos(rad) * 3, -10 + Math.sin(rad) * 3);
        ctx.lineTo(48 + Math.cos(rad) * 11, -10 + Math.sin(rad) * 11);
        ctx.stroke();
      }

      ctx.fillStyle = '#F2B063';
      ctx.font = 'bold 9.5px sans-serif';
      ctx.fillText('第二幕 P05—P10', -60, -13);
      ctx.fillStyle = '#F5EFE2';
      ctx.font = 'bold 13px serif';
      ctx.fillText('靠近的代价 · 直至表白', -60, 5);
      ctx.fillStyle = '#9FB4C7';
      ctx.font = '9.5px monospace';
      ctx.fillText('晴空塔 / 花火 / 十倍速告白', -60, 21);
      ctx.restore();

      // 信物三（第四幕切片）：海岸支线雨夜车票（P22 雨中误读）
      ctx.save();
      const tx = this.ticket.x * w + (this.ticket.dragging ? 0 : px * 0.4);
      const ty = this.ticket.y * h + (this.ticket.dragging ? 0 : py * 0.4);
      ctx.translate(tx, ty);
      ctx.rotate(this.ticket.dragging ? -0.02 : 0.05);
      ctx.fillStyle = '#EFE8D8';
      ctx.shadowColor = 'rgba(0,0,0,0.55)';
      ctx.shadowBlur = this.ticket.dragging ? 26 : 14;
      this._roundRect(ctx, -68, -32, 136, 64, 4, true, false);
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#9C8E7B';
      ctx.lineWidth = 1;
      ctx.strokeRect(-62, -26, 124, 52);
      ctx.fillStyle = '#58707A';
      ctx.font = 'bold 9.5px sans-serif';
      ctx.fillText('第四幕切片 · P22', -48, -12);
      ctx.fillStyle = '#2F3E46';
      ctx.font = 'bold 12px serif';
      ctx.fillText('海汐  ➔  临港町', -48, 4);
      ctx.fillStyle = '#6E665C';
      ctx.font = '9.5px monospace';
      ctx.fillText('雨中误读 · 折返券', -48, 18);
      ctx.restore();

      const cone = ctx.createRadialGradient(w * 0.24, h * 0.12, 10, lx, ly, w * 0.55);
      cone.addColorStop(0, 'rgba(255, 232, 185, 0.34)');
      cone.addColorStop(0.45, 'rgba(245, 206, 142, 0.13)');
      cone.addColorStop(1, 'rgba(18, 19, 20, 0)');
      ctx.fillStyle = cone;
      ctx.fillRect(0, 0, w, h);

      for (const m of this.dust) {
        ctx.fillStyle = `rgba(248, 226, 184, ${m.alpha})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
        m.x += m.vx;
        m.y += m.vy;
        if (m.y < 0) m.y = h;
      }
    }

    _drawStationScene(ctx) {
      const w = this.width;
      const h = this.height;
      const px = this.mouseX * 10;
      const py = this.mouseY * 6;

      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#18232A');
      sky.addColorStop(0.55, '#263842');
      sky.addColorStop(1, '#141C21');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#151F25';
      ctx.fillRect(0, h * 0.58 + py * 0.2, w, h * 0.14);

      ctx.lineWidth = 1;
      for (const r of this.rain) {
        ctx.strokeStyle = `rgba(204, 222, 232, ${r.alpha})`;
        ctx.beginPath();
        ctx.moveTo(r.x, r.y);
        ctx.lineTo(r.x - r.len * 0.24, r.y + r.len);
        ctx.stroke();
        r.x -= r.speed * 0.24;
        r.y += r.speed;
        if (r.y > h + 20) {
          r.y = -25;
          r.x = Math.random() * (w + 150);
        }
      }

      ctx.fillStyle = '#1A2126';
      ctx.fillRect(0, 0, w, h * 0.13);
      // 候车室深色湿润地面放到 h * 0.89，完整露出旅人的裙摆与纤细小腿！
      ctx.fillStyle = '#141B20';
      ctx.fillRect(0, h * 0.88, w, h * 0.12);
      ctx.strokeStyle = 'rgba(155, 192, 210, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.88);
      ctx.lineTo(w, h * 0.88);
      ctx.stroke();

      ctx.fillStyle = '#1A2126';
      ctx.fillRect(w * 0.19, h * 0.13, 10, h * 0.75);
      ctx.fillRect(w * 0.47, h * 0.13, 10, h * 0.75);

      // 停运电子牌
      ctx.save();
      ctx.translate(w * 0.41 + px * 0.15, h * 0.17);
      ctx.fillStyle = '#121619';
      ctx.strokeStyle = '#3B4850';
      this._roundRect(ctx, -130, -24, 260, 44, 4, true, true);
      ctx.fillStyle = '#D95B4F';
      ctx.font = 'bold 12px monospace';
      ctx.fillText('● 海岸支线：雨量超标 暂停运行', -116, -2);
      ctx.fillStyle = '#9EC2D1';
      ctx.font = '11px monospace';
      ctx.fillText(`STATION CLOCK   ${this.clockText}`, -116, 13);
      ctx.restore();

      // 左侧自动热饮机
      const vx = w * 0.05 + px * 0.25;
      const vy = h * 0.35 + py * 0.2;
      const vw = w * 0.15;
      const vh = h * 0.42;

      const vGlow = ctx.createRadialGradient(
        vx + vw * 0.5,
        vy + vh * 0.5,
        10,
        vx + vw * 0.5,
        vy + vh * 0.6,
        vw * 1.4
      );
      vGlow.addColorStop(0, 'rgba(235, 176, 106, 0.25)');
      vGlow.addColorStop(1, 'rgba(24, 35, 42, 0)');
      ctx.fillStyle = vGlow;
      ctx.fillRect(vx - 50, vy - 40, vw + 100, vh + 100);

      ctx.fillStyle = '#2E3B42';
      ctx.strokeStyle = '#5B6E78';
      ctx.lineWidth = 1.5;
      this._roundRect(ctx, vx, vy, vw, vh, 5, true, true);
      ctx.fillStyle = '#F5DEB8';
      ctx.fillRect(vx + 9, vy + 14, vw - 18, vh * 0.48);
      const canColors = ['#B55446', '#6F8F72', '#C98A4B', '#58758C'];
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 4; col++) {
          ctx.fillStyle = canColors[(row + col) % canColors.length];
          ctx.fillRect(vx + 14 + col * ((vw - 30) / 4), vy + 24 + row * 28, 11, 20);
        }
      }
      ctx.fillStyle = '#C45544';
      ctx.fillRect(vx + 9, vy + vh * 0.66, vw - 18, 18);
      ctx.fillStyle = '#FFF5E6';
      ctx.font = '10px sans-serif';
      ctx.fillText('热饮 · HOT TEA', vx + 13, vy + vh * 0.66 + 13);
      ctx.fillStyle = '#151B1E';
      ctx.fillRect(vx + 13, vy + vh * 0.78, vw - 26, 22);

      // 起雾的玻璃窗与窗后通告牌
      const winX = w * 0.21;
      const winY = h * 0.27;
      const winW = w * 0.25;
      const winH = h * 0.36;

      ctx.save();
      ctx.beginPath();
      ctx.rect(winX, winY, winW, winH);
      ctx.clip();

      ctx.fillStyle = '#26343D';
      ctx.fillRect(winX, winY, winW, winH);

      const boardX = winX + winW * 0.1;
      const boardY = winY + winH * 0.18;
      const boardW = winW * 0.8;
      const boardH = winH * 0.64;
      ctx.fillStyle = '#EFECE4';
      ctx.fillRect(boardX, boardY, boardW, boardH);
      ctx.strokeStyle = '#736555';
      ctx.lineWidth = 2;
      ctx.strokeRect(boardX, boardY, boardW, boardH);

      ctx.fillStyle = '#9E473B';
      ctx.font = 'bold 11.5px sans-serif';
      ctx.fillText('【临时接驳运行通知】', boardX + 10, boardY + 22);
      ctx.fillStyle = '#1E262B';
      ctx.font = 'bold 13.5px serif';
      ctx.fillText('19:25  车站北口发车', boardX + 12, boardY + 46);
      ctx.font = '11.5px sans-serif';
      ctx.fillStyle = '#3B464D';
      ctx.fillText('海岸临客大巴 → 直达临港町', boardX + 12, boardY + 68);
      ctx.fillText('（请提前至北口排队检票）', boardX + 12, boardY + 88);

      ctx.drawImage(this.fogCanvas, winX, winY, winW, winH);

      if (!this.fogRevealed) {
        ctx.fillStyle = 'rgba(46, 62, 72, 0.65)';
        ctx.font = '11.5px serif';
        ctx.textAlign = 'center';
        ctx.fillText('（玻璃起雾 · 按住滑动擦开）', winX + winW * 0.5, winY + winH * 0.52);
        ctx.textAlign = 'left';
      }
      ctx.restore();

      ctx.strokeStyle = '#3A4A54';
      ctx.lineWidth = 3;
      ctx.strokeRect(winX, winY, winW, winH);

      // 旅人（女）全身精绘暗影轮廓：置于窗框右侧黄金位 w * 0.525（左右均无遮挡，完整展现及腰长发与飘逸裙摆）
      this._drawTravelerSilhouette(ctx, w * 0.525 + px * 0.35, h * 0.89 + py * 0.15, 1.04, {
        lookDown: this.travelerGaze === 'phone',
        holdingPhone: true,
        phoneBright: this.phoneUnread,
        hasTea: this.hasWarmTea,
        rimColor: 'rgba(174, 216, 238, 0.68)'
      });

      for (const d of this.glassDrops) {
        ctx.fillStyle = `rgba(220, 235, 242, ${d.alpha})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
        d.y += d.vy;
        if (d.y > h) d.y = -10;
      }
    }

    _drawBusScene(ctx) {
      const w = this.width;
      const h = this.height;

      const night = ctx.createLinearGradient(0, 0, 0, h);
      night.addColorStop(0, '#10181F');
      night.addColorStop(0.6, '#1B2A34');
      night.addColorStop(1, '#0E1317');
      ctx.fillStyle = night;
      ctx.fillRect(0, 0, w, h);

      for (const l of this.harborLights) {
        const rg = ctx.createRadialGradient(l.x, l.y, 1, l.x, l.y, l.r * 2.2);
        rg.addColorStop(0, l.warm ? 'rgba(232, 178, 112, 0.42)' : 'rgba(122, 176, 198, 0.34)');
        rg.addColorStop(1, 'rgba(16, 24, 31, 0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(l.x, l.y, l.r * 2.2, 0, Math.PI * 2);
        ctx.fill();
        l.x -= 2.2;
        if (l.x < -40) l.x = w + 40;
      }

      // 车窗玻璃上旅人淡淡的长发裙装倒影
      ctx.save();
      ctx.globalAlpha = 0.22;
      this._drawTravelerSilhouette(ctx, w * 0.44, h * 0.98, 0.96, {
        lookDown: false,
        holdingPhone: false,
        hasTea: false,
        rimColor: 'rgba(232, 188, 128, 0.45)'
      });
      ctx.restore();

      ctx.strokeStyle = 'rgba(210, 228, 238, 0.24)';
      ctx.lineWidth = 1.2;
      for (const r of this.rain) {
        ctx.beginPath();
        ctx.moveTo(r.x, r.y);
        ctx.lineTo(r.x - r.len * 1.1, r.y + r.len * 0.18);
        ctx.stroke();
        r.x -= r.speed * 0.9;
        r.y += r.speed * 0.15;
        if (r.x < -40) {
          r.x = w + 40;
          r.y = Math.random() * h;
        }
      }

      // 车厢内旅人长发与裙摆暗影轮廓
      this._drawTravelerSilhouette(ctx, w * 0.62, h * 0.98, 1.08, {
        lookDown: false,
        holdingPhone: false,
        hasTea: false,
        fillDark: '#0A0E12',
        hairDark: '#10171E',
        rimColor: 'rgba(242, 198, 134, 0.62)'
      });

      ctx.fillStyle = '#121518';
      ctx.fillRect(0, 0, w, h * 0.11);
      ctx.fillRect(0, h * 0.9, w, h * 0.1);
    }

    _drawInnScene(ctx) {
      const w = this.width;
      const h = this.height;

      if (this.innLampOn) {
        const bg = ctx.createRadialGradient(w * 0.3, h * 0.38, 20, w * 0.35, h * 0.48, w * 0.85);
        bg.addColorStop(0, '#4A3828');
        bg.addColorStop(0.55, '#261F1B');
        bg.addColorStop(1, '#131417');
        ctx.fillStyle = bg;
      } else {
        const bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#0E1318');
        bg.addColorStop(1, '#161E24');
        ctx.fillStyle = bg;
      }
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = this.innLampOn ? '#1D252C' : '#131B22';
      ctx.fillRect(w * 0.68, h * 0.1, w * 0.24, h * 0.56);

      ctx.fillStyle = this.innLampOn ? '#2D221B' : '#15181C';
      ctx.fillRect(0, h * 0.68, w, h * 0.32);

      const lx = w * 0.3;
      const ly = h * 0.38;
      ctx.strokeStyle = '#6E5D4F';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(lx, ly + 40);
      ctx.lineTo(lx, h * 0.68);
      ctx.stroke();

      ctx.strokeStyle = '#B8A68E';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(lx + 18, ly + 36);
      ctx.lineTo(lx + 18, ly + 86);
      ctx.stroke();
      ctx.fillStyle = '#D6BA8C';
      ctx.beginPath();
      ctx.arc(lx + 18, ly + 88, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = this.innLampOn ? '#F5DFB5' : '#3A3E42';
      ctx.beginPath();
      ctx.moveTo(lx - 34, ly - 32);
      ctx.lineTo(lx + 34, ly - 32);
      ctx.lineTo(lx + 46, ly + 38);
      ctx.lineTo(lx - 46, ly + 38);
      ctx.closePath();
      ctx.fill();

      if (this.innLampOn) {
        const glow = ctx.createRadialGradient(lx, ly + 10, 10, lx, ly + 30, w * 0.48);
        glow.addColorStop(0, 'rgba(255, 218, 156, 0.38)');
        glow.addColorStop(1, 'rgba(25, 20, 18, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, w, h);
      }

      // 床头充电手机
      const px = w * 0.5;
      const py = h * 0.71;
      ctx.strokeStyle = 'rgba(220, 215, 208, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px + 28, py + 8);
      ctx.quadraticCurveTo(px + 85, py + 28, px + 120, h);
      ctx.stroke();
      ctx.fillStyle = this.innLampOn ? '#8FB8CC' : '#2C3A42';
      this._roundRect(ctx, px - 28, py - 8, 56, 18, 3, true, false);

      // 旅馆暖灯前旅人全身长发长裙暗影（置于床头灯右侧不遮挡位置 w * 0.46，脚落 h * 0.91）
      this._drawTravelerSilhouette(ctx, w * 0.46, h * 0.91, 1.02, {
        lookDown: true,
        holdingPhone: false,
        hasTea: false,
        fillDark: '#120F0E',
        hairDark: '#1A1412',
        rimColor: this.innLampOn ? 'rgba(250, 210, 148, 0.72)' : 'rgba(130, 160, 184, 0.3)'
      });
    }

    // 分支二专属电影场景：19:35 错过末班大巴后的北口雨夜街角与便利店冷白屋檐
    _drawStreetRainScene(ctx) {
      const w = this.width;
      const h = this.height;

      const night = ctx.createLinearGradient(0, 0, 0, h);
      night.addColorStop(0, '#0C1217');
      night.addColorStop(0.62, '#17232B');
      night.addColorStop(1, '#0D1318');
      ctx.fillStyle = night;
      ctx.fillRect(0, 0, w, h);

      // 湿漉漉的柏油路面与远去末班巴士的两点红色尾灯倒影
      ctx.fillStyle = '#0F161B';
      ctx.fillRect(0, h * 0.72, w, h * 0.28);

      [w * 0.24, w * 0.29].forEach((tx) => {
        const tail = ctx.createRadialGradient(tx, h * 0.68, 1, tx, h * 0.74, 42);
        tail.addColorStop(0, 'rgba(220, 68, 56, 0.65)');
        tail.addColorStop(1, 'rgba(15, 22, 27, 0)');
        ctx.fillStyle = tail;
        ctx.fillRect(tx - 45, h * 0.62, 90, 120);
      });

      // 右上便利店屋檐冷白灯箱余光
      ctx.fillStyle = '#D7E8F0';
      ctx.fillRect(w * 0.52, 0, w * 0.48, h * 0.08);
      const awningGlow = ctx.createRadialGradient(w * 0.68, h * 0.08, 10, w * 0.64, h * 0.4, w * 0.52);
      awningGlow.addColorStop(0, 'rgba(205, 234, 248, 0.28)');
      awningGlow.addColorStop(1, 'rgba(15, 22, 27, 0)');
      ctx.fillStyle = awningGlow;
      ctx.fillRect(0, 0, w, h);

      // 倾盆夜雨
      ctx.lineWidth = 1.2;
      for (const r of this.rain) {
        ctx.strokeStyle = `rgba(196, 220, 232, ${r.alpha * 1.25})`;
        ctx.beginPath();
        ctx.moveTo(r.x, r.y);
        ctx.lineTo(r.x - r.len * 0.28, r.y + r.len * 1.15);
        ctx.stroke();
        r.x -= r.speed * 0.28;
        r.y += r.speed * 1.1;
        if (r.y > h + 20) {
          r.y = -25;
          r.x = Math.random() * (w + 150);
        }
      }

      // 站在便利店冷白屋檐下的旅人全身长发裙装剪影（w * 0.48 避开右侧手机叠画遮挡）
      this._drawTravelerSilhouette(ctx, w * 0.48, h * 0.89, 1.04, {
        lookDown: true,
        holdingPhone: true,
        phoneBright: true,
        hasTea: this.hasWarmTea,
        rimColor: 'rgba(205, 236, 250, 0.74)'
      });
    }

    // ================= 第一幕 · 第一节 P01 场景一：异国秋日银杏庭院与办事处台阶 =================
    _drawGinkgoAvenueScene(ctx) {
      const w = this.width;
      const h = this.height;
      const px = this.mouseX * 9;
      const py = this.mouseY * 5;

      // 第一幕配色（9.2）：银杏黄、纸张米白、深绿、秋日侧光
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#2C3D34'); // 深绿树冠剪影顶色
      sky.addColorStop(0.45, '#4F624D');
      sky.addColorStop(0.82, '#8A7E63');
      sky.addColorStop(1, '#222822');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // 秋日午后斜射暖金侧光束
      const sunBeam = ctx.createLinearGradient(0, 0, w * 0.78, h * 0.9);
      sunBeam.addColorStop(0, 'rgba(255, 224, 146, 0.34)');
      sunBeam.addColorStop(0.55, 'rgba(242, 198, 112, 0.14)');
      sunBeam.addColorStop(1, 'rgba(34, 40, 34, 0)');
      ctx.fillStyle = sunBeam;
      ctx.fillRect(0, 0, w, h);

      // 远景异国市政／校园低矮砖石连廊与银杏树冠虚焦团块
      ctx.fillStyle = 'rgba(218, 168, 66, 0.24)';
      ctx.beginPath();
      ctx.arc(w * 0.18 + px * 0.2, h * 0.2, 135, 0, Math.PI * 2);
      ctx.arc(w * 0.45 + px * 0.2, h * 0.14, 160, 0, Math.PI * 2);
      ctx.arc(w * 0.74 + px * 0.2, h * 0.22, 120, 0, Math.PI * 2);
      ctx.fill();

      // 办事大厅玻璃廊窗反射（几何窗格）
      ctx.fillStyle = 'rgba(244, 236, 220, 0.12)';
      ctx.fillRect(w * 0.08, h * 0.26, w * 0.56, h * 0.52);
      ctx.strokeStyle = 'rgba(244, 236, 220, 0.18)';
      ctx.lineWidth = 2;
      ctx.strokeRect(w * 0.08, h * 0.26, w * 0.56, h * 0.52);

      // 铺满落叶的石板地面
      ctx.fillStyle = '#1E241F';
      ctx.fillRect(0, h * 0.88, w, h * 0.12);

      // 远岸（男）与旅人（女）第一次同框：
      // 远岸站在左侧（帮忙改表时自然走近半步，但始终留着克制礼貌的分寸距离）
      const fsX = (this.p01FormFixed ? w * 0.33 : w * 0.27) + px * 0.32;
      this._drawFarShoreSilhouette(ctx, fsX, h * 0.89 + py * 0.15, 1.02, {
        phoneOn: false,
        typing: this.p01FormFixed,
        umbrella: false,
        fillDark: '#121916',
        rimColor: 'rgba(248, 214, 136, 0.72)'
      });

      // 旅人（女，长发＋A字中长裙）站在右侧，面向他微微低头看手里的登记单
      this._drawTravelerSilhouette(ctx, w * 0.51 + px * 0.35, h * 0.89 + py * 0.15, 1.02, {
        lookDown: true,
        holdingPhone: false,
        hasTea: false,
        fillDark: '#141B18',
        hairDark: '#1A231E',
        rimColor: 'rgba(252, 220, 145, 0.76)'
      });

      // 两人之间悬浮的可交互器物特写：填错片假名栏位的异国登记表
      const fx = w * 0.415 + px * 0.35;
      const fy = h * 0.54 + py * 0.2;
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(this.p01FormFixed ? 0.02 : -0.09);
      ctx.fillStyle = '#F7F2E7';
      ctx.shadowColor = 'rgba(0,0,0,0.38)';
      ctx.shadowBlur = 16;
      this._roundRect(ctx, -56, -42, 112, 84, 3, true, false);
      ctx.shadowBlur = 0;
      ctx.strokeStyle = this.p01FormFixed ? '#6E8F72' : '#B85A4B';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-50, -36, 100, 72);

      ctx.fillStyle = '#4B463E';
      ctx.font = 'bold 9.5px sans-serif';
      ctx.fillText('住民手続 · 窓口票', -42, -19);
      ctx.fillStyle = 'rgba(80, 75, 65, 0.3)';
      ctx.fillRect(-42, -9, 78, 5);
      if (!this.p01FormFixed) {
        ctx.fillStyle = '#B84A3C';
        ctx.font = 'bold 10px sans-serif';
        ctx.fillText('✕ フリガナ栏填错', -42, 10);
        ctx.fillStyle = '#8C6239';
        ctx.font = '9.5px serif';
        ctx.fillText('［点击请教写法］', -42, 27);
      } else {
        ctx.fillStyle = '#4C7355';
        ctx.font = 'bold 10px sans-serif';
        ctx.fillText('✓ 已补注片假名读音', -42, 10);
        ctx.fillStyle = '#6A6256';
        ctx.font = '9.5px serif';
        ctx.fillText('字迹干净工整', -42, 27);
      }
      ctx.restore();

      // 飘落的金黄扇形银杏叶
      for (const lf of this.ginkgoLeaves) {
        ctx.save();
        ctx.translate(lf.x, lf.y);
        ctx.rotate(lf.rot);
        ctx.fillStyle = lf.hue;
        ctx.globalAlpha = 0.78;
        ctx.beginPath();
        ctx.moveTo(0, lf.size * 0.7);
        ctx.quadraticCurveTo(-lf.size, -lf.size * 0.2, -lf.size * 0.8, -lf.size * 0.7);
        ctx.quadraticCurveTo(0, -lf.size * 0.9, lf.size * 0.8, -lf.size * 0.7);
        ctx.quadraticCurveTo(lf.size, -lf.size * 0.2, 0, lf.size * 0.7);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        lf.x += lf.vx;
        lf.y += lf.vy;
        lf.rot += lf.vrot;
        if (lf.y > h + 15) {
          lf.y = -15;
          lf.x = Math.random() * (w + 120);
        }
        if (lf.x < -20) lf.x = w + 20;
      }
    }

    // ================= 第一幕 · 第一节 P01 场景二：暮色十字路口「街头保护」与秋栗点心铺 =================
    _drawTwilightCrossingScene(ctx) {
      const w = this.width;
      const h = this.height;
      const px = this.mouseX * 8;
      const py = this.mouseY * 5;

      // 秋日傍晚蓝绿暮色与初亮街灯
      const dusk = ctx.createLinearGradient(0, 0, 0, h);
      dusk.addColorStop(0, '#162129');
      dusk.addColorStop(0.55, '#25363E');
      dusk.addColorStop(0.86, '#2E3430');
      dusk.addColorStop(1, '#15191B');
      ctx.fillStyle = dusk;
      ctx.fillRect(0, 0, w, h);

      // 街道路缘与人行道地面
      ctx.fillStyle = '#14181B';
      ctx.fillRect(0, h * 0.88, w, h * 0.12);
      ctx.strokeStyle = 'rgba(232, 198, 136, 0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.88);
      ctx.lineTo(w, h * 0.88);
      ctx.stroke();

      // 左侧热点：暖黄色街角秋栗点心铺橱窗（种下第十四章伏笔器物“点心盒与包装”）
      const sx = w * 0.04 + px * 0.25;
      const sy = h * 0.31 + py * 0.18;
      const sw = w * 0.19;
      const sh = h * 0.57;

      const shopGlow = ctx.createRadialGradient(
        sx + sw * 0.5,
        sy + sh * 0.45,
        12,
        sx + sw * 0.5,
        sy + sh * 0.5,
        sw * 1.35
      );
      shopGlow.addColorStop(0, 'rgba(248, 196, 116, 0.32)');
      shopGlow.addColorStop(1, 'rgba(22, 33, 41, 0)');
      ctx.fillStyle = shopGlow;
      ctx.fillRect(sx - 40, sy - 30, sw + 90, sh + 60);

      // 墨绿暖木点心铺雨篷与木格橱窗
      ctx.fillStyle = '#283D34';
      ctx.fillRect(sx - 4, sy, sw + 8, 24);
      ctx.fillStyle = '#F2E5C9';
      ctx.font = 'bold 10.5px serif';
      ctx.fillText('菓寮 · 秋栗点心铺', sx + 10, sy + 16);

      ctx.fillStyle = '#2B241E';
      ctx.fillRect(sx, sy + 24, sw, sh - 24);
      ctx.fillStyle = '#FAE7C3';
      ctx.fillRect(sx + 10, sy + 36, sw - 20, sh * 0.45);
      // 橱窗里陈列的系丝带小方点心盒
      ctx.fillStyle = '#C98A4B';
      ctx.fillRect(sx + 18, sy + 64, 24, 18);
      ctx.fillStyle = '#9E473B';
      ctx.fillRect(sx + 50, sy + 64, 24, 18);

      // 右上方温暖复古街灯光晕
      const lampX = w * 0.46 + px * 0.2;
      ctx.strokeStyle = '#273238';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(lampX, h * 0.16);
      ctx.lineTo(lampX, h * 0.88);
      ctx.stroke();
      const stGlow = ctx.createRadialGradient(lampX, h * 0.18, 4, lampX, h * 0.42, h * 0.55);
      stGlow.addColorStop(0, 'rgba(255, 222, 152, 0.46)');
      stGlow.addColorStop(1, 'rgba(22, 33, 41, 0)');
      ctx.fillStyle = stGlow;
      ctx.fillRect(0, 0, w, h);

      // 街头换侧保护走位：
      // 初始远岸在右后侧 w * 0.36，车灯掠过时平滑迈步换到外侧车道边缘 w * 0.29 替旅人挡住车流！
      const shield = this.p01ShieldAnim;
      const fsX = w * (0.35 - shield * 0.06) + px * 0.34;
      const trX = w * (0.48 + shield * 0.035) + px * 0.36;

      this._drawFarShoreSilhouette(ctx, fsX, h * 0.89 + py * 0.15, 1.03, {
        phoneOn: shield > 0.7,
        typing: false,
        umbrella: false,
        fillDark: '#0D1317',
        rimColor: 'rgba(248, 208, 138, 0.72)'
      });

      this._drawTravelerSilhouette(ctx, trX, h * 0.89 + py * 0.15, 1.03, {
        lookDown: this.travelerGaze === 'phone',
        holdingPhone: true,
        phoneBright: this.phoneUnread,
        hasTea: this.p01BoughtPastry, // 若买了点心盒，手边捧着暖色小盒
        fillDark: '#10161B',
        hairDark: '#161F26',
        rimColor: 'rgba(252, 214, 148, 0.76)'
      });

      // 迎面急转掠过的单车／车灯白色光束动画
      if (this.p01HeadlightSweep >= 0 && this.p01HeadlightSweep <= 1.2) {
        const sweepX = w * (0.9 - this.p01HeadlightSweep * 1.1);
        const beam = ctx.createRadialGradient(sweepX, h * 0.72, 8, sweepX, h * 0.72, 180);
        beam.addColorStop(0, 'rgba(255, 248, 220, 0.55)');
        beam.addColorStop(1, 'rgba(255, 248, 220, 0)');
        ctx.fillStyle = beam;
        ctx.fillRect(0, h * 0.45, w, h * 0.45);
      }

      // 零星飘落的夜色银杏叶
      for (let i = 0; i < 10; i++) {
        const lf = this.ginkgoLeaves[i];
        if (!lf) continue;
        ctx.save();
        ctx.translate(lf.x, lf.y);
        ctx.rotate(lf.rot);
        ctx.fillStyle = '#CFA044';
        ctx.globalAlpha = 0.45;
        ctx.beginPath();
        ctx.arc(0, 0, lf.size * 0.55, 0, Math.PI);
        ctx.fill();
        ctx.restore();
        lf.x += lf.vx * 0.7;
        lf.y += lf.vy * 0.7;
        if (lf.y > h + 10) lf.y = -10;
        if (lf.x < -10) lf.x = w + 10;
      }
    }

    // ================= P02《被看见》：秋日图书馆光束与尘埃 =================
    _drawLibraryBeamScene(ctx) {
      const w = this.width;
      const h = this.height;
      const px = this.mouseX * 7;
      const py = this.mouseY * 5;

      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#1B241E');
      bg.addColorStop(0.55, '#2A3429');
      bg.addColorStop(1, '#161B17');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // 后景三扇高挑拱形老图书馆长窗与窗外金黄银杏影
      [0.14, 0.34, 0.54].forEach((wx) => {
        const x0 = w * wx + px * 0.2;
        ctx.fillStyle = 'rgba(235, 206, 138, 0.2)';
        this._roundRect(ctx, x0, h * 0.12, w * 0.14, h * 0.52, 34, true, false);
        ctx.strokeStyle = 'rgba(244, 232, 204, 0.22)';
        ctx.lineWidth = 2;
        this._roundRect(ctx, x0, h * 0.12, w * 0.14, h * 0.52, 34, false, true);
      });

      // 斜射入馆的暖金光束
      ctx.save();
      const beam = ctx.createLinearGradient(w * 0.15, h * 0.1, w * 0.65, h * 0.9);
      beam.addColorStop(0, 'rgba(255, 226, 152, 0.26)');
      beam.addColorStop(0.6, 'rgba(242, 202, 122, 0.11)');
      beam.addColorStop(1, 'rgba(22, 27, 23, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(w * 0.14, h * 0.14);
      ctx.lineTo(w * 0.58, h * 0.14);
      ctx.lineTo(w * 0.78, h * 0.92);
      ctx.lineTo(w * 0.24, h * 0.92);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#151916';
      ctx.fillRect(0, h * 0.88, w, h * 0.12);

      // 远岸（左）与旅人（右）在长窗光束下
      this._drawFarShoreSilhouette(ctx, w * 0.29 + px * 0.3, h * 0.89 + py * 0.14, 1.01, {
        phoneOn: true,
        typing: true,
        umbrella: false,
        fillDark: '#101613',
        rimColor: 'rgba(248, 218, 146, 0.7)'
      });

      this._drawTravelerSilhouette(ctx, w * 0.53 + px * 0.34, h * 0.89 + py * 0.14, 1.02, {
        lookDown: this.travelerGaze === 'phone',
        holdingPhone: true,
        phoneBright: true,
        hasTea: false,
        fillDark: '#121916',
        hairDark: '#19221D',
        rimColor: 'rgba(252, 224, 154, 0.76)'
      });

      // 两人之间悬浮的阅读批注本与问诊备忘签
      ctx.save();
      ctx.translate(w * 0.42 + px * 0.32, h * 0.62 + py * 0.18);
      ctx.rotate(-0.04);
      ctx.fillStyle = '#F5EFE2';
      ctx.shadowColor = 'rgba(0,0,0,0.4)';
      ctx.shadowBlur = 14;
      this._roundRect(ctx, -52, -32, 104, 64, 3, true, false);
      ctx.shadowBlur = 0;
      ctx.strokeStyle = this.p02NoteRead ? '#7A9B7E' : '#C9A461';
      ctx.strokeRect(-47, -27, 94, 54);
      ctx.fillStyle = '#3B362E';
      ctx.font = 'bold 9.5px serif';
      ctx.fillText('阅读随笔与批注', -38, -10);
      ctx.fillStyle = '#756C5E';
      ctx.font = '9px sans-serif';
      ctx.fillText(this.p02NoteRead ? '✓ 已被逐条认真回应' : '［点击翻看页边字句］', -38, 12);
      ctx.restore();

      for (const m of this.dust) {
        ctx.fillStyle = `rgba(252, 232, 182, ${m.alpha * 1.15})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
        m.x += m.vx;
        m.y += m.vy;
        if (m.y < 0) m.y = h;
      }
    }

    _drawClinicCorridorScene(ctx) {
      const w = this.width;
      const h = this.height;
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#33383A');
      bg.addColorStop(0.58, '#262D30');
      bg.addColorStop(1, '#151B1D');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // 冷白走廊与尽头的诊室门，保留图书馆场景里两人相隔半步的剪影语言。
      ctx.fillStyle = 'rgba(225, 237, 232, 0.07)';
      ctx.beginPath();
      ctx.moveTo(w * 0.16, h * 0.12);
      ctx.lineTo(w * 0.84, h * 0.12);
      ctx.lineTo(w * 0.66, h * 0.83);
      ctx.lineTo(w * 0.34, h * 0.83);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#20282B';
      ctx.fillRect(w * 0.61, h * 0.23, w * 0.23, h * 0.53);
      ctx.strokeStyle = 'rgba(210, 220, 214, 0.26)';
      ctx.lineWidth = 2;
      ctx.strokeRect(w * 0.61, h * 0.23, w * 0.23, h * 0.53);
      ctx.fillStyle = 'rgba(224, 220, 195, 0.16)';
      ctx.fillRect(w * 0.64, h * 0.26, w * 0.17, h * 0.08);
      ctx.fillStyle = '#BEC5BE';
      ctx.font = '12px sans-serif';
      ctx.fillText('东门内科诊所', w * 0.65, h * 0.315);

      ctx.fillStyle = '#151A1C';
      ctx.fillRect(0, h * 0.88, w, h * 0.12);
      this._drawFarShoreSilhouette(ctx, w * 0.43, h * 0.89, 0.94, {
        phoneOn: false, typing: false, umbrella: false,
        fillDark: '#111719', rimColor: 'rgba(197, 210, 201, 0.54)'
      });
      this._drawTravelerSilhouette(ctx, w * 0.57, h * 0.89, 0.96, {
        lookDown: this.travelerGaze === 'phone', holdingPhone: this.travelerGaze === 'phone',
        phoneBright: true, fillDark: '#111719', hairDark: '#19201F',
        rimColor: 'rgba(197, 210, 201, 0.62)'
      });

      ctx.fillStyle = 'rgba(236, 229, 216, 0.54)';
      ctx.font = '13px serif';
      ctx.fillText('16:10  ·  诊所即将停诊', w * 0.08, h * 0.14);
    }

    // ================= P03《远方陪伴》：短途旅行列车暮色与《共同阅读的书》 =================
    _drawTrainJourneyScene(ctx) {
      const w = this.width;
      const h = this.height;
      const px = this.mouseX * 6;

      // 列车窗外秋日黄昏山脉与琥珀霞光
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.78);
      sky.addColorStop(0, '#232C38');
      sky.addColorStop(0.5, '#5E4B42');
      sky.addColorStop(0.85, '#B87E52');
      sky.addColorStop(1, '#2B2523');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // 滚动的远山与电线杆剪影
      ctx.fillStyle = '#1D232A';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.66);
      for (let x = 0; x <= w + 60; x += 60) {
        const wave = Math.sin((x + this.tick * 1.4) * 0.012) * 26;
        ctx.lineTo(x, h * 0.56 + wave);
      }
      ctx.lineTo(w, h * 0.76);
      ctx.lineTo(0, h * 0.76);
      ctx.closePath();
      ctx.fill();

      const poleX = w - ((this.tick * 4.5) % (w + 220));
      ctx.fillStyle = 'rgba(18, 20, 24, 0.72)';
      ctx.fillRect(poleX, h * 0.14, 5, h * 0.62);

      // 车厢深色窗框
      ctx.fillStyle = '#14171A';
      ctx.fillRect(0, 0, w, h * 0.13);
      ctx.fillRect(0, h * 0.76, w, h * 0.24);
      ctx.fillRect(0, 0, w * 0.06, h);

      // 窗边小桌板上的《共同阅读的书》
      ctx.save();
      ctx.translate(w * 0.36 + px * 0.25, h * 0.65);
      ctx.rotate(-0.05);
      ctx.fillStyle = '#F4EDE0';
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 14;
      this._roundRect(ctx, -56, -30, 112, 60, 3, true, false);
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#8C7A65';
      ctx.beginPath();
      ctx.moveTo(0, -28);
      ctx.lineTo(0, 28);
      ctx.stroke();
      if (this.p03BookTouched) {
        // 折角标记
        ctx.fillStyle = '#D49B54';
        ctx.beginPath();
        ctx.moveTo(36, -30);
        ctx.lineTo(56, -30);
        ctx.lineTo(56, -10);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#3E372F';
      ctx.font = 'bold 9.5px serif';
      ctx.fillText('共同阅读的书 · P.114', -46, -6);
      ctx.fillStyle = '#8C6239';
      ctx.font = '9px sans-serif';
      ctx.fillText(this.p03BookTouched ? '✓ 已折角摘录' : '［点击书页折角］', -46, 14);
      ctx.restore();

      // 靠窗旅人长发裙装暗影，镀着落日暖橙轮廓光
      this._drawTravelerSilhouette(ctx, w * 0.54 + px * 0.3, h * 0.92, 1.04, {
        lookDown: true,
        holdingPhone: true,
        phoneBright: true,
        hasTea: false,
        fillDark: '#121316',
        hairDark: '#1B191B',
        rimColor: 'rgba(250, 188, 122, 0.78)'
      });
    }

    // ================= P04《未来的歧义》：博物馆明信片长桌与深秋外苑 =================
    _drawMuseumPostcardScene(ctx) {
      const w = this.width;
      const h = this.height;
      const px = this.mouseX * 7;

      const wall = ctx.createLinearGradient(0, 0, 0, h);
      wall.addColorStop(0, '#26221D');
      wall.addColorStop(0.6, '#363028');
      wall.addColorStop(1, '#181613');
      ctx.fillStyle = wall;
      ctx.fillRect(0, 0, w, h);

      // 展厅画框柔光与落地窗外深秋红叶影
      ctx.save();
      ctx.translate(w * 0.22 + px * 0.2, h * 0.3);
      ctx.fillStyle = '#EAE2D3';
      ctx.fillRect(-58, -46, 116, 92);
      ctx.fillStyle = '#354A54';
      ctx.fillRect(-46, -34, 92, 68);
      ctx.restore();

      ctx.fillStyle = '#161412';
      ctx.fillRect(0, h * 0.88, w, h * 0.12);

      // 远岸与旅人并肩站在纪念品书写台两侧
      this._drawFarShoreSilhouette(ctx, w * 0.31 + px * 0.3, h * 0.89, 1.02, {
        phoneOn: false,
        typing: this.p04PostcardWritten,
        umbrella: false,
        fillDark: '#121110',
        rimColor: 'rgba(244, 214, 158, 0.68)'
      });

      this._drawTravelerSilhouette(ctx, w * 0.53 + px * 0.34, h * 0.89, 1.02, {
        lookDown: true,
        holdingPhone: false,
        hasTea: false,
        fillDark: '#151312',
        hairDark: '#1E1A17',
        rimColor: 'rgba(248, 220, 166, 0.74)'
      });

      // 中央特写：两张博物馆明信片与钢笔（14.5 核心物品）
      ctx.save();
      ctx.translate(w * 0.42 + px * 0.32, h * 0.59);
      ctx.rotate(0.03);
      ctx.fillStyle = '#F8F3E8';
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 16;
      this._roundRect(ctx, -62, -36, 124, 72, 3, true, false);
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#B89B67';
      ctx.strokeRect(-56, -30, 112, 60);
      ctx.fillStyle = '#3E3830';
      ctx.font = 'bold 10px serif';
      ctx.fillText('博物馆纪念明信片', -46, -11);
      ctx.fillStyle = this.p04PostcardWritten ? '#546E5A' : '#8C5B32';
      ctx.font = '9.5px serif';
      ctx.fillText(
        this.p04PostcardWritten ? '✓ 背面已留有他写的短诗' : '［点击与他一起提笔写明信片］',
        -46,
        12
      );
      ctx.restore();
    }

    // ================= P05《第一次主动消息与晴空塔》：冬夜高塔灯火与老街长椅 =================
    _drawSkytreeWalkScene(ctx) {
      const w = this.width;
      const h = this.height;
      const px = this.mouseX * 8;

      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#0C131F');
      sky.addColorStop(0.58, '#18273B');
      sky.addColorStop(1, '#10151C');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // 远处耸入冬夜晴空的发光高塔剪影（原创几何光塔，不复刻商标）
      const tx = w * 0.42 + px * 0.16;
      const towerGlow = ctx.createRadialGradient(tx, h * 0.28, 6, tx, h * 0.35, h * 0.45);
      towerGlow.addColorStop(0, 'rgba(186, 224, 250, 0.26)');
      towerGlow.addColorStop(1, 'rgba(12, 19, 31, 0)');
      ctx.fillStyle = towerGlow;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(214, 236, 252, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tx, h * 0.06);
      ctx.lineTo(tx - 26, h * 0.78);
      ctx.moveTo(tx, h * 0.06);
      ctx.lineTo(tx + 26, h * 0.78);
      ctx.stroke();
      // 展望台暖金灯环
      ctx.fillStyle = '#F7D08A';
      ctx.fillRect(tx - 16, h * 0.27, 32, 6);
      ctx.fillStyle = '#9ED4F5';
      ctx.fillRect(tx - 11, h * 0.18, 22, 4);

      // 左侧老街暖灯木长椅（新短靴磨脚歇脚处）
      const bx = w * 0.1 + px * 0.25;
      const by = h * 0.72;
      ctx.fillStyle = '#4A3525';
      ctx.fillRect(bx, by, w * 0.17, 10);
      ctx.fillRect(bx + 6, by - 22, w * 0.15, 16);
      ctx.fillRect(bx + 10, by + 10, 6, 22);
      ctx.fillRect(bx + w * 0.14, by + 10, 6, 22);

      ctx.fillStyle = '#10151B';
      ctx.fillRect(0, h * 0.88, w, h * 0.12);

      if (this.p05PairVisible) {
        this._drawFarShoreSilhouette(ctx, w * 0.34 + px * 0.32, h * 0.89, 1.02, {
          phoneOn: false,
          typing: false,
          umbrella: false,
          fillDark: '#0B1016',
          rimColor: 'rgba(190, 226, 248, 0.7)'
        });
      }

      this._drawTravelerSilhouette(ctx, w * 0.5 + px * 0.35, h * 0.89, 1.02, {
        lookDown: false,
        holdingPhone: true,
        phoneBright: true,
        hasTea: this.p05BootRested,
        fillDark: '#0D131A',
        hairDark: '#131C26',
        rimColor: 'rgba(246, 212, 148, 0.75)'
      });
    }

    // ================= P06《朋友推荐的花火》：深夜房间台灯与发送前犹豫 =================
    _drawRoomFireworkDraftScene(ctx) {
      const w = this.width;
      const h = this.height;
      const px = this.mouseX * 6;

      const room = ctx.createLinearGradient(0, 0, w, h);
      room.addColorStop(0, '#0E1624'); // 左窗冬夜深蓝
      room.addColorStop(0.55, '#1B1B20');
      room.addColorStop(1, '#2B211A'); // 右侧暖台灯余温
      ctx.fillStyle = room;
      ctx.fillRect(0, 0, w, h);

      // 冬夜窗户与墙上圈出周六花火的月历签
      ctx.fillStyle = '#132033';
      ctx.fillRect(w * 0.08, h * 0.14, w * 0.24, h * 0.46);
      ctx.strokeStyle = 'rgba(160, 194, 220, 0.25)';
      ctx.lineWidth = 2;
      ctx.strokeRect(w * 0.08, h * 0.14, w * 0.24, h * 0.46);

      // 墙上小日历
      ctx.save();
      ctx.translate(w * 0.38 + px * 0.2, h * 0.26);
      ctx.fillStyle = '#F2EBE0';
      ctx.fillRect(-34, -38, 68, 76);
      ctx.fillStyle = '#B84B3E';
      ctx.fillRect(-34, -38, 68, 16);
      ctx.fillStyle = '#FFF';
      ctx.font = 'bold 9px sans-serif';
      ctx.fillText('DEC · 周六', -24, -27);
      ctx.strokeStyle = '#D96B43';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(10, 10, 13, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#3A352F';
      ctx.font = '9px serif';
      ctx.fillText('冬花火', -4, 13);
      ctx.restore();

      ctx.fillStyle = '#121216';
      ctx.fillRect(0, h * 0.88, w, h * 0.12);

      this._drawTravelerSilhouette(ctx, w * 0.49 + px * 0.3, h * 0.9, 1.05, {
        lookDown: true,
        holdingPhone: true,
        phoneBright: true,
        hasTea: false,
        fillDark: '#0F1218',
        hairDark: '#161B24',
        rimColor: 'rgba(244, 192, 126, 0.74)'
      });
    }

    // ================= P07《花火下要不要表白》：冬夜海湾、共享耳机与花火三次停顿 =================
    _drawFireworksBayScene(ctx) {
      const w = this.width;
      const h = this.height;
      const px = this.mouseX * 7;

      const night = ctx.createLinearGradient(0, 0, 0, h);
      night.addColorStop(0, '#09111E');
      night.addColorStop(0.58, '#132238');
      night.addColorStop(0.75, '#0E1929');
      night.addColorStop(1, '#090E16');
      ctx.fillStyle = night;
      ctx.fillRect(0, 0, w, h);

      // 海面波光倒影
      for (let i = 0; i < 16; i++) {
        const wy = h * (0.66 + (i / 16) * 0.2);
        const shimmer = Math.sin(this.tick * 0.04 + i) * 18;
        ctx.fillStyle =
          this.p07FireworkLevel >= 1 && this.p07FireworkLevel <= 2
            ? 'rgba(245, 162, 78, 0.18)'
            : 'rgba(138, 178, 214, 0.1)';
        ctx.fillRect(w * 0.34 + shimmer - 36, wy, 72, 2.2);
      }

      // 动态绽放与消散的夜空花火粒子
      let flashBoost = 0;
      if (this.fireworkBursts && this.fireworkBursts.length) {
        for (let b = this.fireworkBursts.length - 1; b >= 0; b--) {
          const burst = this.fireworkBursts[b];
          flashBoost = Math.max(flashBoost, burst.alpha);
          const glow = ctx.createRadialGradient(burst.cx, burst.cy, 4, burst.cx, burst.cy, 150);
          glow.addColorStop(0, `rgba(255, 190, 108, ${burst.alpha * 0.32})`);
          glow.addColorStop(1, 'rgba(9, 17, 30, 0)');
          ctx.fillStyle = glow;
          ctx.fillRect(0, 0, w, h * 0.72);

          burst.sparks.forEach((sp) => {
            ctx.fillStyle = sp.color;
            ctx.globalAlpha = Math.max(0, burst.alpha);
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
            ctx.fill();
            sp.x += sp.vx;
            sp.y += sp.vy;
            sp.vy += 0.026; // 重力微垂形成礼花柳枝弧线
            sp.vx *= 0.985;
          });
          ctx.globalAlpha = 1;
          burst.alpha -= 0.0085;
          if (burst.alpha <= 0) this.fireworkBursts.splice(b, 1);
        }
      }

      // 海堤栏杆
      ctx.strokeStyle = 'rgba(168, 192, 216, 0.26)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.74);
      ctx.lineTo(w, h * 0.74);
      ctx.stroke();
      ctx.fillStyle = '#0B1017';
      ctx.fillRect(0, h * 0.88, w, h * 0.12);

      const fsX = w * 0.35 + px * 0.3;
      const trX = w * 0.49 + px * 0.32;
      const rim =
        flashBoost > 0.15
          ? `rgba(255, 198, 118, ${0.65 + flashBoost * 0.3})`
          : 'rgba(168, 206, 238, 0.64)';

      this._drawFarShoreSilhouette(ctx, fsX, h * 0.89, 1.03, {
        phoneOn: false,
        typing: false,
        umbrella: false,
        fillDark: '#090D13',
        rimColor: rim
      });

      this._drawTravelerSilhouette(ctx, trX, h * 0.89, 1.03, {
        lookDown: false,
        holdingPhone: this.p07PhotoTaken,
        phoneBright: this.p07PhotoTaken,
        hasTea: false,
        fillDark: '#0B1018',
        hairDark: '#121A26',
        rimColor: rim
      });

      // 连接两人耳畔的白色有线共享耳机线！
      ctx.save();
      ctx.strokeStyle = this.p07EarphoneShared
        ? 'rgba(255, 236, 196, 0.88)'
        : 'rgba(216, 228, 240, 0.48)';
      ctx.lineWidth = this.p07EarphoneShared ? 1.9 : 1.3;
      ctx.beginPath();
      ctx.moveTo(fsX + 8, h * 0.89 - 242);
      ctx.quadraticCurveTo((fsX + trX) * 0.5, h * 0.89 - 155, trX - 8, h * 0.89 - 214);
      ctx.stroke();
      ctx.restore();
    }

    // ================= P08《告白预案》：邮局桌游送出 & 登山缆车停运告示 =================
    _drawPostAndMapScene(ctx) {
      const w = this.width;
      const h = this.height;
      const px = this.mouseX * 7;

      const bg = ctx.createLinearGradient(0, 0, 0, h);
      if (!this.p08CableSuspended) {
        bg.addColorStop(0, '#232C30');
        bg.addColorStop(0.6, '#384346');
        bg.addColorStop(1, '#191F21');
      } else {
        bg.addColorStop(0, '#192126');
        bg.addColorStop(0.55, '#29353B');
        bg.addColorStop(1, '#13191C');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#13181A';
      ctx.fillRect(0, h * 0.88, w, h * 0.12);

      if (!this.p08CableSuspended) {
        // 邮局台阶外：中文桌游礼盒特写（14.6 核心物品）
        ctx.save();
        ctx.translate(w * 0.43 + px * 0.3, h * 0.58);
        ctx.rotate(-0.04);
        ctx.fillStyle = '#3B2822';
        ctx.shadowColor = 'rgba(0,0,0,0.45)';
        ctx.shadowBlur = 16;
        this._roundRect(ctx, -56, -40, 112, 80, 5, true, false);
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#D9A76A';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(-49, -33, 98, 66);
        ctx.fillStyle = '#F4E6CE';
        ctx.font = 'bold 11px serif';
        ctx.fillText('中文桌游礼盒', -36, -6);
        ctx.fillStyle = '#D9A76A';
        ctx.font = '9px sans-serif';
        ctx.fillText(this.p08BoardgameGifted ? '✓ 已送出（开局未知）' : '［点击拿出礼盒］', -38, 16);
        ctx.restore();
      } else {
        // 山脚缆车站：停运红牌与低垂雨云
        ctx.save();
        ctx.translate(w * 0.41 + px * 0.18, h * 0.22);
        ctx.fillStyle = '#111619';
        ctx.strokeStyle = '#4A5861';
        this._roundRect(ctx, -138, -26, 276, 50, 4, true, true);
        ctx.fillStyle = '#E05A4E';
        ctx.font = 'bold 12px monospace';
        ctx.fillText('● 山顶强风阵雨 · 登山缆车全线停运', -122, -3);
        ctx.fillStyle = '#A8C4D4';
        ctx.font = '10.5px monospace';
        ctx.fillText('仅开放林间步行山径 · 请注意防滑与返程时间', -122, 15);
        ctx.restore();
      }

      this._drawFarShoreSilhouette(ctx, w * 0.3 + px * 0.3, h * 0.89, 1.02, {
        phoneOn: false,
        typing: false,
        umbrella: this.p08CableSuspended,
        fillDark: '#0E1417',
        rimColor: 'rgba(206, 224, 234, 0.66)'
      });

      this._drawTravelerSilhouette(ctx, w * 0.54 + px * 0.34, h * 0.89, 1.02, {
        lookDown: !this.p08CableSuspended,
        holdingPhone: false,
        hasTea: false,
        fillDark: '#10171B',
        hairDark: '#172126',
        rimColor: 'rgba(222, 232, 238, 0.7)'
      });
    }

    // ================= P09《十倍速的告白》：风雨山径、十倍速掠影与低头结束的拥抱 =================
    _drawMountainRainScene(ctx) {
      const w = this.width;
      const h = this.height;
      const px = this.mouseX * 7;

      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#162123');
      sky.addColorStop(0.52, '#27383B');
      sky.addColorStop(1, '#11191A');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // 杉木山林远影
      ctx.fillStyle = 'rgba(15, 24, 25, 0.62)';
      for (let i = 0; i < 9; i++) {
        const tx = (i / 8) * w + px * 0.15;
        ctx.beginPath();
        ctx.moveTo(tx, h * 0.24 + (i % 3) * 25);
        ctx.lineTo(tx - 48, h * 0.88);
        ctx.lineTo(tx + 48, h * 0.88);
        ctx.closePath();
        ctx.fill();
      }

      // 流动的山雾带
      for (let m = 0; m < 3; m++) {
        const mx = ((this.tick * (0.7 + m * 0.3) + m * 240) % (w + 360)) - 180;
        const mg = ctx.createRadialGradient(mx, h * (0.42 + m * 0.14), 10, mx, h * (0.42 + m * 0.14), 210);
        mg.addColorStop(0, 'rgba(216, 230, 232, 0.16)');
        mg.addColorStop(1, 'rgba(22, 33, 35, 0)');
        ctx.fillStyle = mg;
        ctx.fillRect(0, 0, w, h);
      }

      // 山径斜雨
      ctx.lineWidth = 1;
      for (const r of this.rain) {
        ctx.strokeStyle = `rgba(202, 224, 228, ${r.alpha})`;
        ctx.beginPath();
        ctx.moveTo(r.x, r.y);
        ctx.lineTo(r.x - r.len * 0.3, r.y + r.len);
        ctx.stroke();
        r.x -= r.speed * 0.3;
        r.y += r.speed * 0.92;
        if (r.y > h + 20) {
          r.y = -20;
          r.x = Math.random() * (w + 150);
        }
      }

      // 【十倍速告白】高速残影掠过画面！
      if (this.p09TenSpeedTimer > 0) {
        ctx.save();
        const ratio = this.p09TenSpeedTimer / 115;
        ctx.globalAlpha = Math.min(0.88, ratio * 1.3);
        const fastLines = [
          '其实我知道，在这里约对方去看花火大会是什么意思——',
          '不是因为朋友推荐——我是因为喜欢你才约你去的——',
          '10x // 脑子一片空白 // 开弓没有回头箭'
        ];
        fastLines.forEach((txt, idx) => {
          const sx = w * 1.1 - (1 - ratio) * w * (1.8 + idx * 0.35);
          const sy = h * (0.24 + idx * 0.08);
          ctx.fillStyle = idx === 0 ? '#FFE2A8' : '#C8E4EC';
          ctx.font = idx === 0 ? 'italic bold 17px serif' : 'italic 13px serif';
          ctx.fillText(txt, sx, sy);
        });
        ctx.restore();
      }

      // 木栈道护栏与地面
      ctx.strokeStyle = 'rgba(124, 104, 86, 0.42)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.75);
      ctx.lineTo(w, h * 0.75);
      ctx.stroke();
      ctx.fillStyle = '#121819';
      ctx.fillRect(0, h * 0.88, w, h * 0.12);

      // 动态距离：正常对立 → 矛盾拥抱靠近 → “我低着头，残忍地结束了这个拥抱”抽身退开
      const shift = this.p09HugAnim; // 1 为拥抱贴近，-0.35 为低头退开
      const fsX = w * (0.36 + shift * 0.045) + px * 0.3;
      const trX = w * (0.5 - shift * 0.055) + px * 0.32;

      this._drawFarShoreSilhouette(ctx, fsX, h * 0.89, 1.03, {
        phoneOn: false,
        typing: false,
        umbrella: shift < 0.4,
        fillDark: '#0B1112',
        rimColor: 'rgba(186, 222, 228, 0.68)'
      });

      this._drawTravelerSilhouette(ctx, trX, h * 0.89, 1.03, {
        lookDown: this.p09HugState === 'step_back' || this.p09HugState === 'embrace',
        holdingPhone: false,
        hasTea: false,
        fillDark: '#0D1416',
        hairDark: '#141E20',
        rimColor: 'rgba(208, 234, 238, 0.74)'
      });
    }

    // ================= P10《折返以后》：凌晨一点街口车站暖光与双向奔赴 =================
    _drawMidnightReturnScene(ctx) {
      const w = this.width;
      const h = this.height;
      const px = this.mouseX * 7;

      const night = ctx.createLinearGradient(0, 0, 0, h);
      night.addColorStop(0, '#090D16');
      night.addColorStop(0.6, '#131D2E');
      night.addColorStop(1, '#0B1018');
      ctx.fillStyle = night;
      ctx.fillRect(0, 0, w, h);

      // 凌晨一点街口孤灯与清澈暖金光锥
      const lampX = w * 0.43 + px * 0.2;
      ctx.strokeStyle = '#2B3545';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(lampX, h * 0.14);
      ctx.lineTo(lampX, h * 0.88);
      ctx.stroke();

      const cone = ctx.createRadialGradient(lampX, h * 0.16, 4, lampX, h * 0.48, h * 0.62);
      cone.addColorStop(0, 'rgba(255, 226, 162, 0.46)');
      cone.addColorStop(0.5, 'rgba(244, 194, 118, 0.16)');
      cone.addColorStop(1, 'rgba(9, 13, 22, 0)');
      ctx.fillStyle = cone;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#0B0F16';
      ctx.fillRect(0, h * 0.88, w, h * 0.12);

      // 折返而来的远岸（当 p10Met 为 true 时，从车站台阶走近到路灯光圈下）
      if (this.p10Met || this.p10MeetAnim > 0.02) {
        const fsX = w * (0.2 + this.p10MeetAnim * 0.16) + px * 0.3;
        this._drawFarShoreSilhouette(ctx, fsX, h * 0.89, 1.03, {
          phoneOn: false,
          typing: false,
          umbrella: false,
          fillDark: '#0A0F17',
          rimColor: 'rgba(255, 220, 148, 0.82)'
        });
      }

      this._drawTravelerSilhouette(ctx, w * 0.5 + px * 0.33, h * 0.89, 1.03, {
        lookDown: !this.p10Met,
        holdingPhone: !this.p10Met,
        phoneBright: !this.p10Met,
        hasTea: false,
        fillDark: '#0D131D',
        hairDark: '#141D2B',
        rimColor: 'rgba(255, 224, 158, 0.85)'
      });
    }

    _drawHotspotHint(ctx) {
      if (!this.hoveredHotspot) return;
      const label = this.hoveredHotspot.label;
      ctx.save();
      ctx.font = '12.5px "PingFang SC", sans-serif';
      const tw = ctx.measureText(label).width + 24;
      const bx = Math.min(this.width - tw - 16, Math.max(16, this.cursorPx.x - tw * 0.5));
      const by = Math.max(24, this.cursorPx.y - 38);

      ctx.fillStyle = 'rgba(18, 22, 26, 0.86)';
      ctx.strokeStyle = 'rgba(216, 198, 168, 0.45)';
      ctx.lineWidth = 1;
      this._roundRect(ctx, bx, by, tw, 28, 14, true, true);
      ctx.fillStyle = '#F2ECE1';
      ctx.fillText(label, bx + 12, by + 18);
      ctx.restore();
    }

    _roundRect(ctx, x, y, w, h, r, fill, stroke) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
      if (fill) ctx.fill();
      if (stroke) ctx.stroke();
    }
  }

  window.CinemaStage = new CinemaStage('cinema-stage-canvas');
})();
