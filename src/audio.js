// 《他所不知道的事 · 未读回响》Cinematic v0.2
// 电影级环境音、磁带钢琴氛围与触感拟音引擎（Web Audio API）

(function () {
  class CinemaAudio {
    constructor() {
      this.ctx = null;
      this.enabled = false;
      this.muted = false;
      this.masterGain = null;
      this.rainGain = null;
      this.roomGain = null;
      this.padGain = null;
      this.scene = 'desk'; // 'desk' | 'station' | 'bus' | 'inn'
      this.tapeTrack = 0;  // 0: 雨夜留白钢琴, 1: 暖灯磁带和弦, 2: 仅自然环境音
      this.timers = [];
      this.lastWipeSoundAt = 0;
    }

    init() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.62;
      this.masterGain.connect(this.ctx.destination);

      this._setupLayers();
      this.enabled = true;
      this.setScene(this.scene);
    }

    _makeNoiseBuffer(seconds) {
      const sr = this.ctx.sampleRate;
      const len = sr * seconds;
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.96900 * b2 + w * 0.1538520;
        b3 = 0.86650 * b3 + w * 0.3104856;
        b4 = 0.55000 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.036;
        b6 = w * 0.115926;
      }
      return buf;
    }

    _setupLayers() {
      const buf = this._makeNoiseBuffer(6);

      // 雨声层
      const rainSrc = this.ctx.createBufferSource();
      rainSrc.buffer = buf;
      rainSrc.loop = true;
      const rainBp = this.ctx.createBiquadFilter();
      rainBp.type = 'bandpass';
      rainBp.frequency.value = 1100;
      rainBp.Q.value = 0.5;
      this.rainFilter = this.ctx.createBiquadFilter();
      this.rainFilter.type = 'lowpass';
      this.rainFilter.frequency.value = 2400;
      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = 0.04;

      rainSrc.connect(rainBp);
      rainBp.connect(this.rainFilter);
      this.rainFilter.connect(this.rainGain);
      this.rainGain.connect(this.masterGain);
      rainSrc.start();

      // 室内/车厢暖底噪（磁带空气感）
      const roomSrc = this.ctx.createBufferSource();
      roomSrc.buffer = buf;
      roomSrc.loop = true;
      const roomLp = this.ctx.createBiquadFilter();
      roomLp.type = 'lowpass';
      roomLp.frequency.value = 260;
      this.roomGain = this.ctx.createGain();
      this.roomGain.gain.value = 0.11;

      roomSrc.connect(roomLp);
      roomLp.connect(this.roomGain);
      this.roomGain.connect(this.masterGain);
      roomSrc.start();

      // 定时水滴、远方电车与电影配乐动机
      this.timers.push(
        setInterval(() => {
          if (!this.enabled || this.muted) return;
          if ((this.scene === 'station' || this.scene === 'inn') && Math.random() < 0.55) {
            this._playRainDrop();
          }
        }, 1750)
      );

      this.timers.push(
        setInterval(() => {
          if (!this.enabled || this.muted) return;
          if (this.scene === 'station' && Math.random() < 0.36) {
            this._playDistantTrain();
          }
        }, 14500)
      );

      this.timers.push(
        setInterval(() => {
          if (!this.enabled || this.muted || this.tapeTrack === 2) return;
          if (Math.random() < 0.65) {
            this._playCinemaMotif();
          }
        }, 6200)
      );
    }

    setScene(scene) {
      this.scene = scene;
      if (!this.ctx || !this.rainGain) return;
      const now = this.ctx.currentTime;
      if (scene === 'station') {
        this.rainFilter.frequency.setTargetAtTime(2600, now, 1.0);
        this.rainGain.gain.setTargetAtTime(0.34, now, 1.2);
        this.roomGain.gain.setTargetAtTime(0.06, now, 1.0);
      } else if (scene === 'bus') {
        this.rainFilter.frequency.setTargetAtTime(900, now, 1.0);
        this.rainGain.gain.setTargetAtTime(0.22, now, 1.2);
        this.roomGain.gain.setTargetAtTime(0.22, now, 1.2); // 大巴引擎低频暖噪
      } else if (scene === 'inn') {
        this.rainFilter.frequency.setTargetAtTime(720, now, 1.0); // 隔窗闷雨声
        this.rainGain.gain.setTargetAtTime(0.13, now, 1.2);
        this.roomGain.gain.setTargetAtTime(0.09, now, 1.0);
      } else if (
        scene === 'ginkgo_avenue' ||
        scene === 'twilight_crossing' ||
        scene === 'library_beam' ||
        scene === 'museum_postcard'
      ) {
        // 第一幕秋日微风、图书馆与博物馆静谧空气感
        this.rainFilter.frequency.setTargetAtTime(480, now, 1.0);
        this.rainGain.gain.setTargetAtTime(0.038, now, 1.2);
        this.roomGain.gain.setTargetAtTime(0.08, now, 1.0);
      } else if (scene === 'train_journey') {
        // 傍晚短途列车铁轨低频暖声
        this.rainFilter.frequency.setTargetAtTime(620, now, 1.0);
        this.rainGain.gain.setTargetAtTime(0.09, now, 1.2);
        this.roomGain.gain.setTargetAtTime(0.19, now, 1.0);
      } else if (
        scene === 'skytree_walk' ||
        scene === 'room_firework_draft' ||
        scene === 'fireworks_bay' ||
        scene === 'post_and_map' ||
        scene === 'midnight_return'
      ) {
        // 第二幕冬夜清冽空气底噪（发送前与花火停顿留出呼吸空白）
        this.rainFilter.frequency.setTargetAtTime(540, now, 1.0);
        this.rainGain.gain.setTargetAtTime(0.045, now, 1.2);
        this.roomGain.gain.setTargetAtTime(0.085, now, 1.0);
      } else if (scene === 'mountain_rain') {
        // P09 风雨山径：林间风声与细雨沙沙声
        this.rainFilter.frequency.setTargetAtTime(1950, now, 1.0);
        this.rainGain.gain.setTargetAtTime(0.26, now, 1.2);
        this.roomGain.gain.setTargetAtTime(0.12, now, 1.0);
      } else {
        // desk
        this.rainFilter.frequency.setTargetAtTime(650, now, 1.0);
        this.rainGain.gain.setTargetAtTime(0.05, now, 1.2);
        this.roomGain.gain.setTargetAtTime(0.11, now, 1.0);
      }
    }

    cycleTapeTrack() {
      this.init();
      this.tapeTrack = (this.tapeTrack + 1) % 3;
      this.playCassetteClick();
      if (this.tapeTrack !== 2) {
        setTimeout(() => this._playCinemaMotif(), 220);
      }
      return this.tapeTrack;
    }

    toggleMute() {
      if (!this.ctx) {
        this.muted = false;
        this.init();
        return this.muted;
      }
      this.muted = !this.muted;
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.62, this.ctx.currentTime, 0.15);
      return this.muted;
    }

    _playCinemaMotif() {
      if (!this.ctx) return;
      if (this.tapeTrack === 1) {
        // VA-11 Hall-A 风格柔和暖色电钢琴七和弦 (Fmaj7 / Dm9)
        const chords = [
          [174.61, 220.0, 261.63, 329.63], // Fmaj7
          [146.83, 220.0, 261.63, 329.63], // Dm9
          [196.0, 246.94, 293.66, 349.23]  // G7sus
        ];
        const chord = chords[Math.floor(Math.random() * chords.length)];
        chord.forEach((f, idx) => {
          setTimeout(() => {
            if (!this.muted) this._feltNote(f, 0.026, 4.4, 'sine');
          }, idx * 90);
        });
        return;
      }

      // 第一幕旋律开放明亮（Dmaj9 暖秋银杏感）；第二幕加入不解决挂留和弦（Asus4 / Fmaj7#11）；第四幕偏留白小调
      const isAct1 =
        this.scene === 'ginkgo_avenue' ||
        this.scene === 'twilight_crossing' ||
        this.scene === 'library_beam' ||
        this.scene === 'train_journey' ||
        this.scene === 'museum_postcard';
      const isAct2 =
        this.scene === 'skytree_walk' ||
        this.scene === 'room_firework_draft' ||
        this.scene === 'fireworks_bay' ||
        this.scene === 'post_and_map' ||
        this.scene === 'mountain_rain' ||
        this.scene === 'midnight_return';
      const scale = isAct1
        ? [293.66, 369.99, 440.0, 493.88, 587.33, 659.25] // Dmaj9 开放明亮
        : isAct2
        ? [220.0, 293.66, 329.63, 392.0, 493.88, 523.25] // 第二幕不解决挂留音阶
        : this.scene === 'station'
        ? [246.94, 293.66, 329.63, 369.99, 440.0]
        : [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
      const f1 = scale[Math.floor(Math.random() * scale.length)];
      this._feltNote(f1, isAct1 ? 0.058 : 0.052, 3.8, 'triangle');
      if (Math.random() < (isAct1 ? 0.72 : 0.52)) {
        const f2 = scale[Math.floor(Math.random() * scale.length)];
        setTimeout(() => {
          if (!this.muted) this._feltNote(f2, 0.042, 4.1, 'triangle');
        }, 380 + Math.random() * 340);
      }
    }

    _feltNote(freq, peak, dur, wave) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const sub = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();

      osc.type = wave || 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      sub.type = 'sine';
      sub.frequency.setValueAtTime(freq * 2, now);

      const subG = this.ctx.createGain();
      subG.gain.setValueAtTime(0.14, now);
      subG.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1050, now);
      lp.frequency.exponentialRampToValueAtTime(310, now + dur);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(peak, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc.connect(lp);
      sub.connect(subG);
      subG.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);

      osc.start(now);
      sub.start(now);
      osc.stop(now + dur + 0.05);
      sub.stop(now + dur + 0.05);
    }

    _playRainDrop() {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const f = 820 + Math.random() * 620;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.28, now + 0.06);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.024, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.17);
    }

    _playDistantTrain() {
      const now = this.ctx.currentTime;
      const o1 = this.ctx.createOscillator();
      const o2 = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      o1.type = 'sawtooth';
      o2.type = 'triangle';
      o1.frequency.setValueAtTime(72, now);
      o1.frequency.linearRampToValueAtTime(66, now + 5.2);
      o2.frequency.setValueAtTime(108, now);
      o2.frequency.linearRampToValueAtTime(99, now + 5.2);
      lp.type = 'lowpass';
      lp.frequency.value = 175;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.042, now + 1.8);
      g.gain.linearRampToValueAtTime(0.0001, now + 5.5);
      o1.connect(lp);
      o2.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      o1.start(now);
      o2.start(now);
      o1.stop(now + 5.6);
      o2.stop(now + 5.6);
    }

    // 拟音：擦拭起雾玻璃（柔和摩擦声）
    playGlassWipe() {
      if (!this.ctx || this.muted) return;
      const nowMs = Date.now();
      if (nowMs - this.lastWipeSoundAt < 90) return;
      this.lastWipeSoundAt = nowMs;

      const now = this.ctx.currentTime;
      const len = Math.floor(this.ctx.sampleRate * 0.07);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 950 + Math.random() * 350;
      bp.Q.value = 1.8;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.035, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      src.start(now);
    }

    // 拟音：自动贩卖机投币与热饮罐落下
    playVendingWarmCan() {
      this.init();
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      // 硬币清脆叮声
      this._feltNote(1760, 0.04, 0.25, 'sine');
      setTimeout(() => this._feltNote(2349, 0.03, 0.3, 'sine'), 75);
      // 铝罐滚落沉闷咚声
      setTimeout(() => {
        if (!this.ctx || this.muted) return;
        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(145, t);
        osc.frequency.exponentialRampToValueAtTime(52, t + 0.16);
        g.gain.setValueAtTime(0.14, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.19);
      }, 360);
    }

    // 拟音：磁带机按键声 / 台灯开关
    playCassetteClick() {
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(90, now + 0.035);
      g.gain.setValueAtTime(0.06, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.045);
    }

    // 拟音：打字轻敲
    playKeyTap() {
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520 + Math.random() * 140, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.025);
      g.gain.setValueAtTime(0.035, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.03);
    }

    // 拟音：纸张／胶片推进柔声
    playStepSoft() {
      this.init();
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      const len = Math.floor(this.ctx.sampleRate * 0.055);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1400;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.045, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      src.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      src.start(now);
    }

    playMessageChime(incoming) {
      this.init();
      if (!this.ctx || this.muted) return;
      const a = incoming ? 587.33 : 440.0;
      const b = incoming ? 783.99 : 523.25;
      this._feltNote(a, 0.055, 0.6, 'sine');
      setTimeout(() => this._feltNote(b, 0.048, 0.85, 'sine'), 105);
    }

    playRecallSwoosh() {
      if (!this.ctx || this.muted) return;
      this._feltNote(349.23, 0.05, 0.45, 'triangle');
      setTimeout(() => this._feltNote(261.63, 0.04, 0.7, 'triangle'), 115);
    }

    // 拟音：「未读」跳变为「已读」那一瞬的细微水晶心跳声
    playReadFlip() {
      this.init();
      if (!this.ctx || this.muted) return;
      this._feltNote(1046.5, 0.028, 0.42, 'sine');
      setTimeout(() => this._feltNote(1318.5, 0.022, 0.55, 'sine'), 55);
    }

    // 拟音：轻点屏幕发出一条自说自话气泡
    playBubbleSend() {
      this.init();
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(580, now + 0.055);
      g.gain.setValueAtTime(0.05, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.08);
    }

    // 拟音：街头急促单车铃声＋风声掠过（P01 街头护住瞬间）
    playStreetBellWhoosh() {
      this.init();
      if (!this.ctx || this.muted) return;
      this._feltNote(1567.98, 0.06, 0.35, 'sine');
      setTimeout(() => this._feltNote(1567.98, 0.055, 0.45, 'sine'), 95);
    }

    // 拟音：钢笔在明信片／书页上书写沙沙声（P02/P03/P04）
    playPenWrite() {
      this.init();
      if (!this.ctx || this.muted) return;
      for (let k = 0; k < 3; k++) {
        setTimeout(() => {
          this.playGlassWipe();
        }, k * 110);
      }
    }

    // 拟音：共享一只耳机里流出的温柔八音盒短动机（P07 海滨漫步）
    playEarphoneMelody() {
      this.init();
      if (!this.ctx || this.muted) return;
      const notes = [523.25, 659.25, 783.99, 987.77, 783.99];
      notes.forEach((n, idx) => {
        setTimeout(() => {
          if (!this.muted) this._feltNote(n, 0.036, 1.5, 'sine');
        }, idx * 240);
      });
    }

    // 拟音：冬夜花火远空升腾与低频绽放（P07“看！花火！”）
    playFireworkBloom() {
      this.init();
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      // 升空细微哨音
      const whistle = this.ctx.createOscillator();
      const wg = this.ctx.createGain();
      whistle.type = 'sine';
      whistle.frequency.setValueAtTime(360, now);
      whistle.frequency.exponentialRampToValueAtTime(1180, now + 0.42);
      wg.gain.setValueAtTime(0.018, now);
      wg.gain.exponentialRampToValueAtTime(0.0001, now + 0.44);
      whistle.connect(wg);
      wg.connect(this.masterGain);
      whistle.start(now);
      whistle.stop(now + 0.45);

      // 0.45s 后远处海面夜空低沉温暖的礼花绽放声
      setTimeout(() => {
        if (!this.ctx || this.muted) return;
        const t = this.ctx.currentTime;
        const boom = this.ctx.createOscillator();
        const bg = this.ctx.createGain();
        boom.type = 'sine';
        boom.frequency.setValueAtTime(118, t);
        boom.frequency.exponentialRampToValueAtTime(36, t + 0.85);
        bg.gain.setValueAtTime(0.18, t);
        bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
        boom.connect(bg);
        bg.connect(this.masterGain);
        boom.start(t);
        boom.stop(t + 0.95);
        // 星火散落泛音
        this._feltNote(880, 0.022, 1.4, 'sine');
        setTimeout(() => this._feltNote(659.25, 0.018, 1.6, 'sine'), 140);
      }, 440);
    }

    // 拟音：P09 山径「十倍速告白」急促掠过的心跳与耳鸣留白
    playTenSpeedRush() {
      this.init();
      if (!this.ctx || this.muted) return;
      // 十倍速密集快掠音流
      const fastNotes = [392, 440, 493.88, 523.25, 587.33, 659.25, 783.99, 880];
      fastNotes.forEach((f, i) => {
        setTimeout(() => {
          if (!this.muted) this._feltNote(f, 0.028, 0.22, 'triangle');
        }, i * 55);
      });
      // 紧接着两声重重的心跳低频
      [520, 920].forEach((delay) => {
        setTimeout(() => {
          if (!this.ctx || this.muted) return;
          const t = this.ctx.currentTime;
          const hb = this.ctx.createOscillator();
          const hg = this.ctx.createGain();
          hb.type = 'sine';
          hb.frequency.setValueAtTime(78, t);
          hb.frequency.exponentialRampToValueAtTime(40, t + 0.18);
          hg.gain.setValueAtTime(0.16, t);
          hg.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
          hb.connect(hg);
          hg.connect(this.masterGain);
          hb.start(t);
          hb.stop(t + 0.22);
        }, delay);
      });
    }

    // 拟音：P10 凌晨街灯折返确认时的温暖解决和弦
    playMidnightWarmChord() {
      this.init();
      if (!this.ctx || this.muted) return;
      const chord = [261.63, 329.63, 392.0, 493.88, 587.33]; // Cmaj9
      chord.forEach((f, idx) => {
        setTimeout(() => {
          if (!this.muted) this._feltNote(f, 0.036, 4.2, 'sine');
        }, idx * 115);
      });
    }
  }

  window.CinemaAudio = new CinemaAudio();
})();
