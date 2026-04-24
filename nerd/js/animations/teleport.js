// ══════════════════════════════════════
//  NERD MODE — animations/teleport.js
//  Alice-Bob teleportation diagram with pet sprites.
//  Canvas 2D.
// ══════════════════════════════════════

export class TeleportAnimation {
  constructor(container, params = {}) {
    this.container = container;
    this.disposed = false;
    this.params = {
      theta: params.theta ?? Math.PI / 3,
      initial_probs: params.initial_probs || [0.75, 0.25]
    };
    this.phase = 'idle';
    this.alicePet = null;
    this.bobPet = null;
    this.stateProgress = 0;  // 0 = Alice, 1 = Bob
    this.bellGlow = 0;
    this.measureFlash = 0;
    this.t = 0;

    this._initCanvas();
    this._loadPets();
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

  _loadPets() {
    this.alicePet = new Image();
    this.alicePet.src = '../assets/pet/idle_front.png';
    this.bobPet = new Image();
    this.bobPet.src = '../assets/pet/idle_front.png';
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
    // step 1: Bell pair creation glow
    this.phase = 'bell';
    await this._tween(900, (k) => { this.bellGlow = k; });
    await wait(200);

    // step 2: misura (flash su Alice)
    this.phase = 'measure';
    await this._tween(700, (k) => { this.measureFlash = 1 - Math.abs(k * 2 - 1); });
    await wait(150);

    // step 3: state transfer
    this.phase = 'transfer';
    await this._tween(1200, (k) => { this.stateProgress = k; });

    // step 4: done
    this.phase = 'done';
  }

  reset() {
    this.phase = 'idle';
    this.stateProgress = 0;
    this.bellGlow = 0;
    this.measureFlash = 0;
  }

  /**
   * step-by-step API.
   * step.phase: 'prepare' | 'bell' | 'measure' | 'correct' | 'done'
   */
  async playStep(idx, step) {
    if (!step) return;
    const phase = step.phase;

    if (phase === 'prepare') {
      this.phase = 'idle';
      this.bellGlow = 0;
      this.stateProgress = 0;
      await wait(300);
      return;
    }
    if (phase === 'bell') {
      this.phase = 'bell';
      await this._tween(900, (k) => { this.bellGlow = k; });
      return;
    }
    if (phase === 'measure') {
      this.phase = 'measure';
      await this._tween(700, (k) => { this.measureFlash = 1 - Math.abs(k * 2 - 1); });
      return;
    }
    if (phase === 'correct' || phase === 'done') {
      this.phase = 'transfer';
      await this._tween(1200, (k) => { this.stateProgress = k; });
      this.phase = 'done';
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

    // header
    ctx.fillStyle = 'rgba(0, 217, 255, 0.8)';
    ctx.font = 'bold 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('TELEPORTATION CHANNEL', 20, 24);

    const phaseLabel = {
      idle: '› standby',
      bell: '› creazione coppia di Bell (q1, q2)',
      measure: '› misura su q0, q1',
      transfer: '› |ψ⟩ trasferito via canale classico',
      done: '› teleportazione completata'
    }[this.phase];
    ctx.textAlign = 'right';
    ctx.fillStyle = this.phase === 'done' ? '#00ff9d' : 'rgba(255, 211, 92, 0.85)';
    ctx.fillText(phaseLabel, w - 20, 24);

    // ── posizioni
    const aliceX = w * 0.22;
    const bobX = w * 0.78;
    const midY = h * 0.52;
    const petSize = Math.min(w * 0.18, 130);

    // ── filo di Bell (curvo) tra Alice e Bob
    this._drawBellWire(aliceX, bobX, midY);

    // ── pets
    this._drawPet('Alice', aliceX, midY, petSize, 'q₀, q₁');
    this._drawPet('Bob', bobX, midY, petSize, 'q₂');

    // ── quantum state disk (si sposta)
    this._drawStateDisk(aliceX, bobX, midY - petSize / 2 - 30);

    // ── bit classici durante la misura
    if (this.phase === 'measure' || this.phase === 'transfer' || this.phase === 'done') {
      this._drawClassicalBits(aliceX, bobX, midY + petSize / 2 + 24);
    }

    // ── distribuzione probabilità a Bob (quando arriva)
    if (this.phase === 'done' || this.phase === 'transfer') {
      this._drawProbs(bobX, midY - petSize / 2 - 30, this.params.initial_probs);
    }
  }

  _drawBellWire(x1, x2, y) {
    const { ctx } = this;
    const active = this.bellGlow > 0;
    const baseOpacity = this.phase === 'idle' ? 0.08
      : this.phase === 'bell' ? this.bellGlow * 0.6
      : 0.6;

    // curva bezier
    ctx.strokeStyle = `rgba(0, 217, 255, ${baseOpacity})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x1, y);
    const cpY = y - 40 + Math.sin(this.t * 1.3) * 6;
    ctx.quadraticCurveTo((x1 + x2) / 2, cpY, x2, y);
    ctx.stroke();

    // particelle che scorrono
    if (active || this.phase !== 'idle') {
      for (let i = 0; i < 6; i++) {
        const ph = ((this.t * 0.4 + i / 6) % 1);
        const t = ph;
        const px = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * (x1 + x2) / 2 + t * t * x2;
        const py = (1 - t) * (1 - t) * y + 2 * (1 - t) * t * cpY + t * t * y;
        ctx.fillStyle = `rgba(0, 217, 255, ${(1 - Math.abs(ph * 2 - 1)) * baseOpacity * 1.5})`;
        ctx.beginPath();
        ctx.arc(px, py, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // label al centro
    ctx.fillStyle = active ? 'rgba(0, 217, 255, 0.8)' : 'rgba(120, 180, 240, 0.4)';
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('|Φ⁺⟩', (x1 + x2) / 2, cpY - 8);
  }

  _drawPet(name, x, y, size, label) {
    const { ctx } = this;
    const flash = name === 'Alice' ? this.measureFlash : 0;

    // alone
    const baseGlow = name === 'Bob' && (this.phase === 'done')
      ? 0.6
      : name === 'Alice' && (this.phase !== 'done') ? 0.35 : 0.2;
    const glowR = size * (0.7 + flash * 0.5);
    const glowColor = name === 'Alice' ? '#00d9ff' : (this.phase === 'done' ? '#00ff9d' : '#ff5cc8');
    const g = ctx.createRadialGradient(x, y, 0, x, y, glowR);
    g.addColorStop(0, glowColor + Math.floor((baseGlow + flash * 0.4) * 255).toString(16).padStart(2, '0'));
    g.addColorStop(1, glowColor + '00');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, glowR, 0, Math.PI * 2);
    ctx.fill();

    // sprite pet
    const img = name === 'Alice' ? this.alicePet : this.bobPet;
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.drawImage(img, x - size / 2, y - size / 2, size, size);
      ctx.restore();
    } else {
      // fallback: cerchio
      ctx.fillStyle = glowColor;
      ctx.beginPath();
      ctx.arc(x, y, size * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // nome
    ctx.fillStyle = glowColor;
    ctx.font = 'bold 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(name.toUpperCase(), x, y + size / 2 + 16);
    ctx.fillStyle = 'rgba(120, 180, 240, 0.6)';
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.fillText(label, x, y + size / 2 + 32);
  }

  _drawStateDisk(aliceX, bobX, y) {
    const { ctx } = this;
    if (this.phase === 'idle') {
      this._drawDisk(aliceX, y, '|ψ⟩', '#ffd35c');
      return;
    }
    if (this.phase === 'bell') {
      this._drawDisk(aliceX, y, '|ψ⟩', '#ffd35c');
      return;
    }
    if (this.phase === 'measure') {
      // disk si dissolve su Alice (no-cloning)
      const alpha = 1 - this.measureFlash;
      this._drawDisk(aliceX, y, '|ψ⟩', '#ffd35c', alpha);
      return;
    }
    if (this.phase === 'transfer') {
      const x = aliceX + (bobX - aliceX) * this.stateProgress;
      this._drawDisk(x, y, '|ψ⟩', '#00ff9d');
      return;
    }
    if (this.phase === 'done') {
      this._drawDisk(bobX, y, '|ψ⟩', '#00ff9d');
    }
  }

  _drawDisk(x, y, label, color, alpha = 1) {
    const { ctx } = this;
    const r = 22;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.2);
    g.addColorStop(0, color + Math.floor(alpha * 200).toString(16).padStart(2, '0'));
    g.addColorStop(1, color + '00');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#05080f';
    ctx.font = 'bold 14px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x, y + 1);
    ctx.textBaseline = 'alphabetic';
    ctx.globalAlpha = 1;
  }

  _drawClassicalBits(x1, x2, y) {
    const { ctx } = this;
    // due linee tratteggiate da Alice a Bob
    ctx.setLineDash([4, 6]);
    ctx.strokeStyle = 'rgba(255, 211, 92, 0.6)';
    ctx.lineWidth = 1.5;
    [0, 10].forEach(dy => {
      ctx.beginPath();
      ctx.moveTo(x1, y + dy);
      ctx.lineTo(x2, y + dy);
      ctx.stroke();
    });
    ctx.setLineDash([]);

    // labels
    ctx.fillStyle = '#ffd35c';
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('m₁, m₂ (2 bit classici)', x1 + 10, y - 4);
  }

  _drawProbs(x, y, probs) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(0, 255, 157, 0.9)';
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`P(0)=${probs[0].toFixed(2)}  P(1)=${probs[1].toFixed(2)}`, x, y - 44);
  }

  destroy() {
    this.disposed = true;
    window.removeEventListener('resize', this._onResize);
    if (this.canvas.parentNode) this.canvas.parentNode.removeChild(this.canvas);
  }
}

function easeOutCubic(x) { return 1 - Math.pow(1 - x, 3); }
function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
