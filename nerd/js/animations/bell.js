// ══════════════════════════════════════
//  NERD MODE — animations/bell.js
//  Due sfere di Bloch affiancate + filo di entanglement
//  che si illumina quando i qubit vengono correlati.
// ══════════════════════════════════════

import * as THREE from 'three';

export class BellAnimation {
  constructor(container) {
    this.container = container;
    this.disposed = false;
    this.animating = false;
    this.entangled = false;

    this._initScene();
    this._buildScene();
    this._loop();

    this._onResize = this._onResize.bind(this);
    window.addEventListener('resize', this._onResize);
    this._onResize();

    this.ready = Promise.resolve(this);
  }

  _initScene() {
    const w = this.container.clientWidth || 600;
    const h = this.container.clientHeight || 340;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, w / h, 0.1, 100);
    this.camera.position.set(0, 1.4, 5.4);
    this.camera.lookAt(0, 0, 0);

    this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(w, h);
    this.renderer.setClearColor(0x000000, 0);
    this.container.appendChild(this.renderer.domElement);

    this.scene.add(new THREE.AmbientLight(0xffffff, 0.8));
  }

  _buildScene() {
    this.q0 = this._buildQubit(-1.6, 0x00d9ff, 'q₀');
    this.q1 = this._buildQubit(1.6, 0xff5cc8, 'q₁');
    this.scene.add(this.q0.group);
    this.scene.add(this.q1.group);

    // filo di entanglement
    this._buildWire();
  }

  _buildQubit(xOffset, color, labelText) {
    const group = new THREE.Group();
    group.position.x = xOffset;

    const R = 0.9;

    // sfera wireframe
    const sphereGeo = new THREE.SphereGeometry(R, 28, 20);
    const wire = new THREE.MeshBasicMaterial({
      color, wireframe: true, transparent: true, opacity: 0.18
    });
    group.add(new THREE.Mesh(sphereGeo, wire));
    const fill = new THREE.MeshBasicMaterial({
      color: 0x051626, transparent: true, opacity: 0.5, depthWrite: false
    });
    group.add(new THREE.Mesh(sphereGeo, fill));

    // equatore + assi
    group.add(this._circle(R, 0x5c9dff, 0.5, 'z'));
    const axisLen = R * 1.25;
    group.add(this._axis([axisLen, 0, 0], 0xff5cc8));
    group.add(this._axis([0, axisLen, 0], 0xffd35c));
    group.add(this._axis([0, 0, axisLen], 0x00ff9d));

    // label nome qubit
    group.add(this._label(labelText, [0, -R - 0.25, 0], color, 0.45));
    // labels polari
    group.add(this._label('|0⟩', [0, 0, R + 0.25], 0x00ff9d, 0.3));
    group.add(this._label('|1⟩', [0, 0, -(R + 0.25)], 0x00ff9d, 0.3));

    // state vector
    const arrow = new THREE.ArrowHelper(
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(0, 0, 0),
      R,
      color,
      R * 0.18,
      R * 0.1
    );
    group.add(arrow);

    // pallino
    const tipMat = new THREE.MeshBasicMaterial({ color });
    const tip = new THREE.Mesh(new THREE.SphereGeometry(R * 0.05, 12, 10), tipMat);
    tip.position.set(0, 0, R);
    group.add(tip);

    // alone per entanglement
    const glowMat = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0
    });
    const glow = new THREE.Mesh(new THREE.SphereGeometry(R * 1.15, 24, 16), glowMat);
    group.add(glow);

    return { group, arrow, tip, tipMat, glow, glowMat, color, R, state: { theta: 0, phi: 0 } };
  }

  _buildWire() {
    const N = 40;
    this.wirePoints = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const x = -1.6 + 3.2 * t;
      const y = 0;
      const z = 0;
      this.wirePoints.push(new THREE.Vector3(x, y, z));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(this.wirePoints);
    this.wireMat = new THREE.LineBasicMaterial({
      color: 0x00d9ff, transparent: true, opacity: 0
    });
    this.wire = new THREE.Line(geo, this.wireMat);
    this.scene.add(this.wire);

    // particelle sul filo
    this.wireParticles = [];
    const pMat = new THREE.MeshBasicMaterial({ color: 0x00d9ff, transparent: true, opacity: 0 });
    for (let i = 0; i < 6; i++) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), pMat.clone());
      this.scene.add(p);
      this.wireParticles.push(p);
    }
  }

  _circle(radius, color, opacity, normalAxis) {
    const pts = [];
    const N = 64;
    for (let i = 0; i <= N; i++) {
      const t = (i / N) * Math.PI * 2;
      if (normalAxis === 'z') pts.push(new THREE.Vector3(Math.cos(t) * radius, Math.sin(t) * radius, 0));
      if (normalAxis === 'y') pts.push(new THREE.Vector3(Math.cos(t) * radius, 0, Math.sin(t) * radius));
      if (normalAxis === 'x') pts.push(new THREE.Vector3(0, Math.cos(t) * radius, Math.sin(t) * radius));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity });
    return new THREE.Line(geo, mat);
  }

  _axis(end, color) {
    const pts = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(...end)];
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.55 });
    return new THREE.Line(geo, mat);
  }

  _label(text, pos, color, scale = 0.35) {
    const canvas = document.createElement('canvas');
    canvas.width = 128; canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.font = 'bold 36px JetBrains Mono, monospace';
    ctx.fillStyle = '#' + color.toString(16).padStart(6, '0');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.9)';
    ctx.shadowBlur = 6;
    ctx.fillText(text, 64, 32);
    const tex = new THREE.CanvasTexture(canvas);
    tex.minFilter = THREE.LinearFilter;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(...pos);
    sprite.scale.set(scale, scale * 0.5, 1);
    return sprite;
  }

  _setQubitAngle(q, theta, phi = 0) {
    q.state = { theta, phi };
    const x = Math.sin(theta) * Math.cos(phi);
    const y = Math.sin(theta) * Math.sin(phi);
    const z = Math.cos(theta);
    q.arrow.setDirection(new THREE.Vector3(x, y, z).normalize());
    q.tip.position.set(x * q.R, y * q.R, z * q.R);
  }

  setAngle(theta, phi) {
    // compat: applica a q0 solo (non usato per Bell ma richiesto dall'engine)
    this._setQubitAngle(this.q0, theta, phi);
  }

  /**
   * Anima la sequenza Bell: H su q0 → entanglement (arrow al centro).
   */
  async animateTo() {
    this.animating = true;

    // step 1: Hadamard su q0 — θ: 0 → π/2
    await this._animateProp({
      duration: 900,
      onStep: (k) => {
        this._setQubitAngle(this.q0, Math.PI / 2 * ease(k), 0);
      }
    });

    // breve pausa
    await wait(200);

    // step 2: CNOT entangling — i due state arrow collassano verso l'origine
    // (gli stati ridotti di qubit entangled sono massimamente misti → centro Bloch)
    await this._animateProp({
      duration: 1100,
      onStep: (k) => {
        const e = ease(k);
        // q0: da (π/2,0) verso il centro (shrink effettuato tramite ArrowHelper length)
        this.q0.arrow.setLength(this.q0.R * (1 - e), this.q0.R * 0.18 * (1 - e), this.q0.R * 0.1 * (1 - e));
        this.q0.tip.position.multiplyScalar(Math.max(0.0001, 1 - e * 0.02));

        // q1: da |0⟩ anch'esso shrink
        this.q1.arrow.setLength(this.q1.R * (1 - e), this.q1.R * 0.18 * (1 - e), this.q1.R * 0.1 * (1 - e));

        // filo che si illumina
        this.wireMat.opacity = e * 0.85;
        this.wireParticles.forEach(p => { p.material.opacity = e * 0.9; });

        // glow
        this.q0.glowMat.opacity = e * 0.35;
        this.q1.glowMat.opacity = e * 0.35;
      }
    });

    this.entangled = true;
    this.animating = false;
  }

  reset() {
    this._setQubitAngle(this.q0, 0, 0);
    this._setQubitAngle(this.q1, 0, 0);
    this.q0.arrow.setLength(this.q0.R, this.q0.R * 0.18, this.q0.R * 0.1);
    this.q1.arrow.setLength(this.q1.R, this.q1.R * 0.18, this.q1.R * 0.1);
    this.wireMat.opacity = 0;
    this.wireParticles.forEach(p => { p.material.opacity = 0; });
    this.q0.glowMat.opacity = 0;
    this.q1.glowMat.opacity = 0;
    this.entangled = false;
  }

  /**
   * step-by-step API.
   * step.phase: 'init' | 'hadamard' | 'cnot'
   */
  async playStep(idx, step) {
    if (!step) return;
    const phase = step.phase || ['init', 'hadamard', 'cnot'][idx];

    if (phase === 'init') {
      this.reset();
      return;
    }
    if (phase === 'hadamard') {
      await this._animateProp({
        duration: 900,
        onStep: (k) => this._setQubitAngle(this.q0, Math.PI / 2 * ease(k), 0)
      });
      return;
    }
    if (phase === 'cnot') {
      await this._animateProp({
        duration: 1100,
        onStep: (k) => {
          const e = ease(k);
          this.q0.arrow.setLength(this.q0.R * (1 - e), this.q0.R * 0.18 * (1 - e), this.q0.R * 0.1 * (1 - e));
          this.q0.tip.position.multiplyScalar(Math.max(0.0001, 1 - e * 0.02));
          this.q1.arrow.setLength(this.q1.R * (1 - e), this.q1.R * 0.18 * (1 - e), this.q1.R * 0.1 * (1 - e));
          this.wireMat.opacity = e * 0.85;
          this.wireParticles.forEach(p => { p.material.opacity = e * 0.9; });
          this.q0.glowMat.opacity = e * 0.35;
          this.q1.glowMat.opacity = e * 0.35;
        }
      });
      this.entangled = true;
    }
  }

  _animateProp({ duration, onStep }) {
    return new Promise((resolve) => {
      const t0 = performance.now();
      const step = (now) => {
        if (this.disposed) return resolve();
        const k = Math.min(1, (now - t0) / duration);
        onStep(k);
        if (k < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
  }

  _onResize() {
    if (this.disposed) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  _loop() {
    if (this.disposed) return;
    requestAnimationFrame(() => this._loop());
    const t = performance.now() * 0.001;

    if (this.entangled) {
      // pulse sulle particelle
      this.wireParticles.forEach((p, i) => {
        const ph = (t * 0.6 + i / this.wireParticles.length) % 1;
        const idx = Math.floor(ph * this.wirePoints.length);
        const pt = this.wirePoints[idx];
        p.position.set(pt.x, Math.sin(ph * Math.PI * 2) * 0.1, pt.z);
      });
      this.q0.glowMat.opacity = 0.28 + Math.sin(t * 2.2) * 0.08;
      this.q1.glowMat.opacity = 0.28 + Math.sin(t * 2.2 + 1) * 0.08;
    }

    // leggera rotazione orbitale della camera
    this.camera.position.x = Math.sin(t * 0.15) * 0.15;
    this.camera.lookAt(0, 0, 0);

    this.renderer.render(this.scene, this.camera);
  }

  destroy() {
    this.disposed = true;
    window.removeEventListener('resize', this._onResize);
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
  }
}

function ease(x) { return 1 - Math.pow(1 - x, 3); }
function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
