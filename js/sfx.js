// 100% 離線 Web Audio API 綜藝音效合成引擎 — 免下載 MP3、零延遲秒響！

export const SFX_LIST = [
  { id: 'correct', emoji: '🎉', name: '答對叮咚', sub: '清脆得分和弦', key: '1' },
  { id: 'wrong', emoji: '❌', name: '答錯逼逼', sub: '綜藝鴨子蜂鳴', key: '2' },
  { id: 'badum', emoji: '🥁', name: '冷笑話打鼓', sub: 'Ba-Dum-Tss!', key: '3' },
  { id: 'sad', emoji: '🎺', name: '悲劇登登登', sub: 'Wah-Wah-Waaah', key: '4' },
  { id: 'applause', emoji: '👏', name: '全場熱烈掌聲', sub: '歡呼拍手聲', key: '5' },
  { id: 'fanfare', emoji: '🎊', name: '過關勝利號角', sub: '冠軍頒獎曲', key: '6' },
  { id: 'whistle', emoji: '📢', name: '體育老師哨音', sub: '逼逼逼！集合', key: '7' },
  { id: 'shock', emoji: '😱', name: '綜藝震驚', sub: '戲劇性大驚訝', key: '8' },
  { id: 'countdown', emoji: '⏰', name: '緊迫倒數滴', sub: '緊張倒數提示', key: '9' },
  { id: 'gong', emoji: '💣', name: '時間到大鑼', sub: '哐！回合結束', key: '0' },
  { id: 'quack', emoji: '🦆', name: '爆笑尖叫鴨', sub: '滑稽嘎嘎叫', key: '-' },
  { id: 'cny', emoji: '🧧', name: '過年咚咚鏘', sub: '喜氣舞獅鑼鼓', key: '=' }
];

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.volume = 0.85;
  }

  ensureCtx() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
  }

  setMuted(m) {
    this.muted = Boolean(m);
  }

  createNoiseBuffer(ctx, durationSec = 1.0) {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  play(id) {
    if (this.muted || this.volume <= 0.001) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const master = ctx.createGain();
    master.gain.value = this.volume;
    master.connect(ctx.destination);

    const now = ctx.currentTime;

    switch (id) {
      case 'correct':
        this._dingDong(ctx, master, now);
        break;
      case 'wrong':
        this._buzzer(ctx, master, now);
        break;
      case 'badum':
        this._baDumTss(ctx, master, now);
        break;
      case 'sad':
        this._wahWah(ctx, master, now);
        break;
      case 'applause':
        this._applause(ctx, master, now);
        break;
      case 'fanfare':
        this._fanfare(ctx, master, now);
        break;
      case 'whistle':
        this._whistle(ctx, master, now);
        break;
      case 'shock':
        this._shock(ctx, master, now);
        break;
      case 'countdown':
        this._countdown(ctx, master, now);
        break;
      case 'gong':
        this._gong(ctx, master, now);
        break;
      case 'quack':
        this._quack(ctx, master, now);
        break;
      case 'cny':
        this._cnyDrums(ctx, master, now);
        break;
      case 'tick':
        this._wheelTick(ctx, master, now);
        break;
      case 'pass':
        this._whooshPass(ctx, master, now);
        break;
      case 'buzzin':
        this._buzzIn(ctx, master, now);
        break;
      default:
        this._dingDong(ctx, master, now);
    }
  }

  _tone(ctx, dest, type, freq, start, dur, peak = 0.4, endFreq = null) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + dur);
    }
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(peak, start + Math.min(0.02, dur * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  _dingDong(ctx, dest, t) {
    this._tone(ctx, dest, 'triangle', 880, t, 0.24, 0.45);
    this._tone(ctx, dest, 'sine', 1318.5, t + 0.09, 0.42, 0.5);
    this._tone(ctx, dest, 'sine', 1760, t + 0.09, 0.35, 0.22);
  }

  _buzzIn(ctx, dest, t) {
    this._tone(ctx, dest, 'triangle', 587.3, t, 0.14, 0.45);
    this._tone(ctx, dest, 'triangle', 880, t + 0.07, 0.18, 0.5);
    this._tone(ctx, dest, 'sine', 1174.6, t + 0.14, 0.38, 0.55);
  }

  _whooshPass(ctx, dest, t) {
    this._tone(ctx, dest, 'sine', 420, t, 0.16, 0.3, 210);
  }

  _buzzer(ctx, dest, t) {
    [0, 0.18].forEach((offset) => {
      this._tone(ctx, dest, 'sawtooth', 155, t + offset, 0.16, 0.36, 132);
      this._tone(ctx, dest, 'square', 118, t + offset, 0.16, 0.22, 102);
    });
  }

  _baDumTss(ctx, dest, t) {
    // Tom 1 (Ba)
    this._tone(ctx, dest, 'sine', 180, t, 0.14, 0.6, 85);
    // Tom 2 + snare (Dum)
    this._tone(ctx, dest, 'sine', 145, t + 0.17, 0.17, 0.65, 65);
    // Cymbal crash (Tss!)
    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.75);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 5200;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t + 0.34);
    g.gain.linearRampToValueAtTime(0.45, t + 0.36);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.05);
    noise.connect(hp);
    hp.connect(g);
    g.connect(dest);
    noise.start(t + 0.34);
  }

  _wahWah(ctx, dest, t) {
    const notes = [
      { f1: 311.1, f2: 293.7, s: 0, d: 0.26 },
      { f1: 293.7, f2: 277.2, s: 0.28, d: 0.26 },
      { f1: 277.2, f2: 261.6, s: 0.56, d: 0.26 },
      { f1: 261.6, f2: 215.0, s: 0.84, d: 0.72 }
    ];
    notes.forEach((n) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(n.f1, t + n.s);
      osc.frequency.exponentialRampToValueAtTime(n.f2, t + n.s + n.d);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(950, t + n.s);
      filter.frequency.exponentialRampToValueAtTime(420, t + n.s + n.d);
      filter.Q.value = 3.2;

      g.gain.setValueAtTime(0.001, t + n.s);
      g.gain.linearRampToValueAtTime(0.5, t + n.s + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, t + n.s + n.d);

      osc.connect(filter);
      filter.connect(g);
      g.connect(dest);
      osc.start(t + n.s);
      osc.stop(t + n.s + n.d + 0.03);
    });
  }

  _applause(ctx, dest, t) {
    // Layered burst claps
    for (let i = 0; i < 18; i++) {
      const offset = i * 0.065 + Math.random() * 0.04;
      const src = ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer(ctx, 0.14);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1100 + Math.random() * 1400;
      bp.Q.value = 1.4;
      const g = ctx.createGain();
      const envPeak = 0.24 * Math.sin(((i + 1) / 19) * Math.PI);
      g.gain.setValueAtTime(0.001, t + offset);
      g.gain.linearRampToValueAtTime(Math.max(0.08, envPeak), t + offset + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.11);
      src.connect(bp);
      bp.connect(g);
      g.connect(dest);
      src.start(t + offset);
    }
  }

  _fanfare(ctx, dest, t) {
    const seq = [
      { f: 523.25, s: 0.0, d: 0.14 },
      { f: 659.25, s: 0.13, d: 0.14 },
      { f: 783.99, s: 0.26, d: 0.14 },
      { f: 1046.5, s: 0.40, d: 0.58 }
    ];
    seq.forEach((n) => {
      this._tone(ctx, dest, 'triangle', n.f, t + n.s, n.d, 0.42);
      this._tone(ctx, dest, 'sawtooth', n.f * 0.5, t + n.s, n.d, 0.16);
    });
  }

  _whistle(ctx, dest, t) {
    // Realistic PE referee pea-whistle with FM warble
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const g = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(2850, t);
    lfo.frequency.setValueAtTime(42, t);
    lfoGain.gain.setValueAtTime(160, t);

    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.38, t + 0.02);
    g.gain.setValueAtTime(0.36, t + 0.22);
    g.gain.linearRampToValueAtTime(0.001, t + 0.26);
    g.gain.linearRampToValueAtTime(0.4, t + 0.32);
    g.gain.setValueAtTime(0.38, t + 0.62);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.72);

    osc.connect(g);
    g.connect(dest);
    osc.start(t);
    lfo.start(t);
    osc.stop(t + 0.75);
    lfo.stop(t + 0.75);
  }

  _shock(ctx, dest, t) {
    // Dramatic variety-show "DUN-DUN!"
    [220, 233.08, 311.13, 440].forEach((f) => {
      this._tone(ctx, dest, 'sawtooth', f, t, 0.18, 0.2, f * 0.96);
      this._tone(ctx, dest, 'sawtooth', f * 0.89, t + 0.2, 0.6, 0.24, f * 0.78);
    });
  }

  _countdown(ctx, dest, t) {
    this._tone(ctx, dest, 'square', 980, t, 0.08, 0.24);
  }

  _gong(ctx, dest, t) {
    // Resonant low metallic gong
    const freqs = [110, 165, 226, 338, 472];
    freqs.forEach((f, idx) => {
      this._tone(ctx, dest, idx % 2 === 0 ? 'sine' : 'triangle', f, t, 1.4 - idx * 0.15, 0.35 / (idx + 1), f * 0.97);
    });
    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.6);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1400;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    noise.connect(bp);
    bp.connect(g);
    g.connect(dest);
    noise.start(t);
  }

  _quack(ctx, dest, t) {
    [0, 0.2].forEach((offset) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(520, t + offset);
      osc.frequency.exponentialRampToValueAtTime(260, t + offset + 0.15);
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1750, t + offset);
      filter.frequency.exponentialRampToValueAtTime(680, t + offset + 0.15);
      filter.Q.value = 4.5;
      g.gain.setValueAtTime(0.001, t + offset);
      g.gain.linearRampToValueAtTime(0.55, t + offset + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.17);
      osc.connect(filter);
      filter.connect(g);
      g.connect(dest);
      osc.start(t + offset);
      osc.stop(t + offset + 0.19);
    });
  }

  _cnyDrums(ctx, dest, t) {
    // Festive lion-dance 咚・咚・咚咚・鏘！
    const hits = [0, 0.2, 0.38, 0.50];
    hits.forEach((h) => {
      this._tone(ctx, dest, 'sine', 150, t + h, 0.16, 0.65, 62);
    });
    // Cymbal 鏘!
    const crashTime = t + 0.66;
    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.7);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 3400;
    bp.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, crashTime);
    g.gain.linearRampToValueAtTime(0.52, crashTime + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, crashTime + 0.65);
    noise.connect(bp);
    bp.connect(g);
    g.connect(dest);
    noise.start(crashTime);
    this._tone(ctx, dest, 'triangle', 784, crashTime, 0.45, 0.25);
  }

  _wheelTick(ctx, dest, t) {
    this._tone(ctx, dest, 'triangle', 1200, t, 0.032, 0.28, 480);
  }
}

export const sfx = new SoundEngine();
