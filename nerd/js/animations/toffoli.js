// ══════════════════════════════════════
//  NERD MODE — animations/toffoli.js
//  Diagramma circuito 3 qubit + lightbulb truth table.
//  Canvas 2D.
// ══════════════════════════════════════

export class ToffoliAnimation {
  constructor(container, params = {}) {
    this.container = container;
    this.disposed = false;
    this.params = {
      wires: params.wires || 3,
      initial: params.initial || [0, 0, 0],
      pre_ops: params.pre_ops || [],
      final_op: params.final_op || { type: 'Toffoli', controls: [0, 1], target: 2 },
      final_state: params.final_state || [1, 1, 1]
    };
    this.state = [...this.params.initial];
    this.phase = 'idle'; // idle | pre | ccnot | done
    this.t = 0;
    this.preProgress = 0;
    this.ccnotProgress = 0;
    this.pulseTime = 0;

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

  setAngle() {}

  async animateTo() {
    // step 1: applica tutti i pre_ops (X sui controlli)
    this.phase = 'pre';
    for (let i = 0; i < this.params.pre_ops.length; i++) {
      const op = this.params.pre_ops[i];
      await this._tween(600, (k) => {
        this.preProgress = (i + k) / this.params.pre_ops.length;
      });
      this.state[op.wire] = 1 - this.state[op.wire];
    }
    await wait(200);

    // step 2: applica Toffoli
    this.phase = 'ccnot';
    await this._tween(1100, (k) => {
      this.ccnotProgress = k;
    });
    // applica effetto Toffoli
    const { controls, target } = this.params.final_op;
    if (controls.every(c => this.state[c] === 1)) {
      this.state[target] = 1 - this.state[target];
    }

    this.phase = 'done';
    this.pulseTime = performance.now();
  }

  reset() {
    this.state = [...this.params.initial];
    this.phase = 'idle';
    this.preProgress = 0;
    this.ccnotProgress = 0;
  }

  /**
   * step-by-step API.
   * step = { label, state, op? }
   */
  async playStep(idx, step) {
    if (!step) return;
    if (idx === 0) {
      this.state = [...(step.state || this.params.initial)];
      this.phase = 'idle';
      return;
    }
    const op = step.op;
    if (op && (op.type === 'X' || op.type === 'PauliX')) {
      this.phase = 'pre';
      await this._tween(600, (k) => { this.preProgress = k; });
      this.state = [...step.state];
      this.preProgress = 1;
      return;
    }
    if (op && op.type === 'Toffoli') {
      this.phase = 'ccnot';
      await this._tween(1100, (k) => { this.ccnotProgress = k; });
      this.state = [...step.state];
      this.phase = 'done';
      this.pulseTime = performance.now();
    }
  }

  _tween(duration, onStep) {
    return new Promise(resolve => {
      const t0 = performance.now();
      const step = (now) => {
        if (this.disposed) return resolve();
        const k = Math.min(1, (now - t0) / duration);
        onStep(easeOutCubic(k));
        if (k < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
  }

  _loop() {
    if (this.disposed) return;
    requestAnimationFrame(() => this._loop());
    this.t = performance.now() * 0.001;
    this._draw();
  }

  _draw() {
    const { ctx, w, h } = this;
    ctx.clearRect(0, 0, w, h);

    const nWires = this.params.wires;
    const leftPad = 90;
    const rightPad = 130;
    const topPad = 40;
    const botPad = 50;
    const laneH = (h - topPad - botPad) / nWires;

    // header
    ctx.fillStyle = 'rgba(0, 217, 255, 0.8)';
    ctx.font = 'bold 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('CIRCUITO', leftPad - 70, 24);
    ctx.textAlign = 'right';
    ctx.fillStyle = this.phase === 'done' ? '#00ff9d' : 'rgba(255, 211, 92, 0.8)';
    const phaseLabel = {
      idle: '› pronto',
      pre: '› preparazione |110⟩',
      ccnot: '› Toffoli attivo',
      done: '› output |111⟩'
    }[this.phase];
    ctx.fillText(phaseLabel, w - 20, 24);

    // posizioni X colonne
    const xStart = leftPad;
    const xEnd = w - rightPad;
    const nOps = this.params.pre_ops.length + 1;
    const xCols = [];
    for (let i = 0; i < nOps; i++) {
      const t = (i + 0.5) / nOps;
      xCols.push(xStart + 30 + (xEnd - xStart - 60) * t);
    }
    const xCCNOT = xCols[xCols.length - 1];

    // disegna wires
    for (let q = 0; q < nWires; q++) {
      const y = topPad + laneH * (q + 0.5);

      // label qubit a sinistra + stato
      ctx.fillStyle = 'rgba(216, 230, 242, 0.85)';
      ctx.font = 'bold 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText('q' + q, xStart - 22, y + 4);

      // input stato a sinistra
      ctx.fillStyle = 'rgba(120, 180, 240, 0.7)';
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.fillText('|' + this.params.initial[q] + '⟩', xStart - 4, y + 4);

      // linea wire
      ctx.strokeStyle = 'rgba(120, 180, 240, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(xStart, y); ctx.lineTo(xEnd, y);
      ctx.stroke();

      // output stato a destra + lightbulb
      this._drawBulb(xEnd + 40, y, this.state[q], this.phase === 'done');
    }

    // pre_ops (X gates)
    this.params.pre_ops.forEach((op, i) => {
      const x = xCols[i];
      const y = topPad + laneH * (op.wire + 0.5);
      const applied = this.preProgress > (i + 0.5) / this.params.pre_ops.length || this.phase !== 'pre';
      this._drawGate(x, y, 'X', applied ? '#ff5cc8' : 'rgba(120,180,240,0.3)');
    });

    // Toffoli
    this._drawToffoli(xCCNOT, topPad, laneH);
  }

  _drawGate(x, y, label, color) {
    const { ctx } = this;
    const s = 28;
    ctx.fillStyle = '#05080f';
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.fillRect(x - s / 2, y - s / 2, s, s);
    ctx.strokeRect(x - s / 2, y - s / 2, s, s);
    ctx.fillStyle = color;
    ctx.font = 'bold 14px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x, y + 1);
    ctx.textBaseline = 'alphabetic';
  }

  _drawToffoli(x, topPad, laneH) {
    const { ctx } = this;
    const { controls, target } = this.params.final_op;
    const active = this.phase === 'ccnot' || this.phase === 'done';
    const progress = this.phase === 'ccnot' ? this.ccnotProgress
                   : this.phase === 'done' ? 1 : 0;
    const color = !active ? 'rgba(120,180,240,0.3)'
                : this.phase === 'done' ? '#00ff9d' : '#ffd35c';

    // linea verticale che connette i 3 wire
    const yMin = topPad + laneH * (Math.min(...controls, target) + 0.5);
    const yMax = topPad + laneH * (Math.max(...controls, target) + 0.5);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, yMin); ctx.lineTo(x, yMax);
    ctx.stroke();

    // control dots
    controls.forEach(c => {
      const y = topPad + laneH * (c + 0.5);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.fill();
    });

    // target ⊕
    const yT = topPad + laneH * (target + 0.5);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, yT, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 12, yT); ctx.lineTo(x + 12, yT);
    ctx.moveTo(x, yT - 12); ctx.lineTo(x, yT + 12);
    ctx.stroke();

    // effetto pulse sul target durante ccnot
    if (this.phase === 'ccnot') {
      const pulseR = 12 + progress * 24;
      ctx.strokeStyle = `rgba(255, 211, 92, ${1 - progress})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, yT, pulseR, 0, Math.PI * 2);
      ctx.stroke();
    }

    // label sotto
    ctx.fillStyle = color;
    ctx.font = 'bold 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('Toffoli', x, yMax + 18);
  }

  _drawBulb(x, y, state, glowed) {
    const { ctx } = this;
    const r = 14;
    const on = state === 1;
    const tPulse = (performance.now() - this.pulseTime) / 1000;
    const pulse = glowed && on ? Math.max(0, 1 - tPulse * 0.6) : 0;

    // alone
    if (on) {
      const color = glowed ? '#00ff9d' : '#ffd35c';
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * (3 + pulse * 2));
      g.addColorStop(0, color + 'aa');
      g.addColorStop(1, color + '00');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r * (3 + pulse * 2), 0, Math.PI * 2);
      ctx.fill();
    }

    // cerchio
    ctx.fillStyle = on ? (glowed ? '#00ff9d' : '#ffd35c') : '#1a2638';
    ctx.strokeStyle = on ? (glowed ? '#00ff9d' : '#ffd35c') : 'rgba(120,180,240,0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // valore
    ctx.fillStyle = on ? '#05080f' : 'rgba(120,180,240,0.6)';
    ctx.font = 'bold 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.toString(), x, y + 1);
    ctx.textBaseline = 'alphabetic';
  }

  destroy() {
    this.disposed = true;
    window.removeEventListener('resize', this._onResize);
    if (this.canvas.parentNode) this.canvas.parentNode.removeChild(this.canvas);
  }
}

function easeOutCubic(x) { return 1 - Math.pow(1 - x, 3); }
function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
