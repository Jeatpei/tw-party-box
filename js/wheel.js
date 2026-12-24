// 高質感 Canvas 物理減速命運大轉盤（含跨格指針彈跳＋木質棘輪音效）

const WHEEL_COLORS = [
  '#D93829',
  '#F2B705',
  '#1E6B52',
  '#235789',
  '#E06D22',
  '#FAF0D7',
  '#B83227',
  '#2F855A',
  '#D69E2E',
  '#2B6CB0'
];

export class SpinningWheel {
  constructor(canvas, pointerEl, onTick, onFinish) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.pointerEl = pointerEl;
    this.onTick = onTick;
    this.onFinish = onFinish;

    this.items = [];
    this.angle = 0; // radians
    this.velocity = 0;
    this.spinning = false;
    this.lastSliceIndex = -1;
    this.rafId = null;

    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  setItems(items) {
    this.items = items.filter((s) => s.trim().length > 0);
    if (this.items.length === 0) {
      this.items = ['請先在右側輸入轉盤項目'];
    }
    this.draw();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const size = Math.max(240, Math.min(rect.width || 380, 520));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(size * dpr);
    this.canvas.height = Math.round(size * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.size = size;
    this.draw();
  }

  getCurrentIndex() {
    const n = this.items.length;
    if (n === 0) return 0;
    const arc = (Math.PI * 2) / n;
    // Pointer is at top (-PI/2)
    const normalized = ((-Math.PI / 2 - this.angle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    return Math.floor(normalized / arc) % n;
  }

  spin() {
    if (this.spinning || this.items.length === 0) return;
    this.spinning = true;
    // Strong random initial velocity
    this.velocity = 0.32 + Math.random() * 0.24;
    this.lastSliceIndex = this.getCurrentIndex();

    const step = () => {
      this.angle += this.velocity;
      // Smooth exponential friction
      this.velocity *= 0.985;

      const idx = this.getCurrentIndex();
      if (idx !== this.lastSliceIndex) {
        this.lastSliceIndex = idx;
        if (this.onTick) this.onTick();
        if (this.pointerEl) {
          this.pointerEl.classList.add('tick');
          clearTimeout(this._tickTimer);
          this._tickTimer = setTimeout(() => this.pointerEl.classList.remove('tick'), 70);
        }
      }

      this.draw();

      if (this.velocity > 0.0022) {
        this.rafId = requestAnimationFrame(step);
      } else {
        this.velocity = 0;
        this.spinning = false;
        const winnerIndex = this.getCurrentIndex();
        if (this.onFinish) {
          this.onFinish(this.items[winnerIndex], winnerIndex);
        }
      }
    };

    this.rafId = requestAnimationFrame(step);
  }

  draw() {
    const ctx = this.ctx;
    const size = this.size || 360;
    const cx = size / 2;
    const cy = size / 2;
    const r = size / 2 - 12;
    const n = this.items.length;
    const arc = (Math.PI * 2) / Math.max(1, n);

    ctx.clearRect(0, 0, size, size);

    // Outer wooden/gold carnival rim
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r + 9, 0, Math.PI * 2);
    ctx.fillStyle = '#2C261F';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, r + 6, 0, Math.PI * 2);
    ctx.fillStyle = '#E8A925';
    ctx.fill();
    ctx.restore();

    // Slices
    for (let i = 0; i < n; i++) {
      const start = this.angle + i * arc;
      const end = start + arc;
      const color = WHEEL_COLORS[i % WHEEL_COLORS.length];

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, start, end);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#2C261F';
      ctx.stroke();

      // Label
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(start + arc / 2);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';

      const isLightBg = color === '#FAF0D7' || color === '#F2B705' || color === '#D69E2E';
      ctx.fillStyle = isLightBg ? '#1F1B16' : '#FFFDF8';

      const fontSize = n > 18 ? 11 : n > 12 ? 12.5 : n > 8 ? 14 : 16;
      ctx.font = `900 ${fontSize}px "Noto Sans TC", sans-serif`;

      const maxChars = n > 14 ? 7 : 10;
      const raw = this.items[i];
      const text = raw.length > maxChars ? raw.slice(0, maxChars - 1) + '…' : raw;
      ctx.fillText(text, r - 14, 0);
      ctx.restore();
    }

    // Rim festive rivets
    const rivetCount = Math.max(12, Math.min(24, n * 2));
    for (let j = 0; j < rivetCount; j++) {
      const a = this.angle + (j / rivetCount) * Math.PI * 2;
      const rx = cx + Math.cos(a) * (r + 3);
      const ry = cy + Math.sin(a) * (r + 3);
      ctx.beginPath();
      ctx.arc(rx, ry, 2.3, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFDF8';
      ctx.fill();
    }
  }
}
