// ══════════════════════════════════════
//  NERD MODE — animations/grover.js
//  Bar chart delle ampiezze con iterazioni di Grover.
//  Usa canvas 2D (no Three.js).
// ══════════════════════════════════════

export class GroverAnimation {
  constructor(container, params = {}) {
    this.container = container;
    this.params = {
      n: params.n || 4,
      marked: params.marked ?? 3,
      iterations: params.iterations || []
    };
    this.disposed = false;
    this.currentAmps = new Array(this.params.n).fill(1 / Math.sqrt(this.params.n));

    this._initCanvas();
    this._loop();

    this._onResize = this._onResize.bind(this);
    window.addEventListener('resize', this._onResize);

    this.ready = Promise.resolve(this);
  }

  _initCanvas() {
    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = 'display:block; width:100%; height:100%;';
    this.container.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d');
    this._resize();
  }

  _resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.container.clientWidth || 600;
    const h = this.container.clientHeight || 340;
    this.canvas.width = w * dpr;
    this.canvas.height = h * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.w = w; this.h = h;
  }

  _onResize() { this._resize(); }

  setAngle() { /* compat */ }

  async animateTo() {
    for (const step of this.params.iterations) {
      this.currentLabel = step.label;
      await this._tweenTo(step.amps, 900);
      await wait(350);
    }
    this.currentLabel = 'stato amplificato';
  }

  reset() {
    this.currentAmps = [1, 0, 0, 0];
    this.currentLabel = 'stato iniziale';
  }

  /**
   * step-by-step: step.amps è la distribuzione target di ampiezze.
   */
  async playStep(idx, step) {
    if (!step) return;
    this.currentLabel = step.label || '';
    const target = step.amps || this.currentAmps;
    if (idx === 0) {
      this.currentAmps = [...target];
      return;
    }
    await this._tweenTo(target, 900);
  }

  _tweenTo(target, duration) {
    const start = [...this.currentAmps];
    return new Promise(resolve => {
      const t0 = performance.now();
      const step = (now) => {
        if (this.disposed) return resolve();
        const k = Math.min(1, (now - t0) / duration);
        const e = easeOutCubic(k);
        for (let i = 0; i < this.params.n; i++) {
          this.currentAmps[i] = start[i] + (target[i] - start[i]) * e;
        }
        if (k < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
  }

  _loop() {
    if (this.disposed) return;
    requestAnimationFrame(() => this._loop());
    this._draw();
  }

  _draw() {
    const { ctx, w, h } = this;
    const n = this.params.n;

    ctx.clearRect(0, 0, w, h);

    // background glow
    const grad = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grad.addColorStop(0, 'rgba(0, 217, 255, 0.05)');
    grad.addColorStop(1, 'rgba(0, 217, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // area grafico
    const pad = 40;
    const topPad = 50;
    const botPad = 60;
    const gx = pad;
    const gw = w - pad * 2;
    const gy = topPad;
    const gh = h - topPad - botPad;

    // label titolo
    ctx.fillStyle = 'rgba(0, 217, 255, 0.8)';
    ctx.font = 'bold 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('AMPIEZZE', gx, 24);

    if (this.currentLabel) {
      ctx.fillStyle = 'rgba(255, 211, 92, 0.9)';
      ctx.textAlign = 'right';
      ctx.fillText('› ' + this.currentLabel, gx + gw, 24);
    }

    // asse centrale (zero ampiezza)
    const midY = gy + gh / 2;
    ctx.strokeStyle = 'rgba(120, 180, 240, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(gx, midY);
    ctx.lineTo(gx + gw, midY);
    ctx.stroke();

    // linee tratteggiate per ±1 e ±0.5
    ctx.setLineDash([2, 4]);
    [-1, -0.5, 0.5, 1].forEach(v => {
      const y = midY - (v * gh / 2);
      ctx.strokeStyle = 'rgba(120, 180, 240, 0.15)';
      ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx + gw, y); ctx.stroke();
      ctx.fillStyle = 'rgba(120, 180, 240, 0.4)';
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(v.toFixed(1), gx - 6, y + 4);
    });
    ctx.setLineDash([]);

    // barre
    const barGap = 14;
    const barW = (gw - barGap * (n - 1)) / n;
    for (let i = 0; i < n; i++) {
      const amp = this.currentAmps[i];
      const barH = (Math.abs(amp) * gh / 2);
      const x = gx + i * (barW + barGap);
      const y = amp >= 0 ? midY - barH : midY;

      const marked = (i === this.params.marked);
      // colore: marcato → verde/cyan, altri → blu tenue; segno negativo → rossastro
      let color;
      if (marked) {
        color = amp > 0.7 ? '#00ff9d' : '#00d9ff';
      } else {
        color = amp < 0 ? '#ff3b6b' : '#5c9dff';
      }

      // fill con gradient
      const bgrad = ctx.createLinearGradient(0, y, 0, y + barH);
      bgrad.addColorStop(0, color);
      bgrad.addColorStop(1, color + '22');
      ctx.fillStyle = bgrad;
      ctx.fillRect(x, y, barW, barH);

      // bordo
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 0.5, y + 0.5, barW - 1, barH - 1);

      // glow se marcato e ampiezza alta
      if (marked && Math.abs(amp) > 0.6) {
        ctx.shadowColor = color;
        ctx.shadowBlur = 18;
        ctx.fillRect(x, y, barW, barH);
        ctx.shadowBlur = 0;
      }

      // label in basso: |00⟩, |01⟩, |10⟩, |11⟩
      const binLen = Math.max(2, Math.ceil(Math.log2(n)));
      const binStr = i.toString(2).padStart(binLen, '0');
      ctx.fillStyle = marked ? '#00ff9d' : 'rgba(216, 230, 242, 0.7)';
      ctx.font = marked ? 'bold 14px "JetBrains Mono", monospace' : '13px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('|' + binStr + '⟩', x + barW / 2, h - 32);

      // valore numerico
      ctx.fillStyle = 'rgba(120, 180, 240, 0.7)';
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.fillText(amp.toFixed(3), x + barW / 2, h - 16);

      // indicatore "marcato"
      if (marked) {
        ctx.fillStyle = '#00ff9d';
        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.fillText('★ target', x + barW / 2, gy - 14);
      }
    }
  }

  destroy() {
    this.disposed = true;
    window.removeEventListener('resize', this._onResize);
    if (this.canvas.parentNode) this.canvas.parentNode.removeChild(this.canvas);
  }
}

function easeOutCubic(x) { return 1 - Math.pow(1 - x, 3); }
function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
