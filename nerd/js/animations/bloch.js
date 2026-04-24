// ══════════════════════════════════════
//  NERD MODE — animations/bloch.js
//  Bloch sphere interattiva in Three.js.
//  API:
//    const bloch = new BlochAnimation(container);
//    await bloch.ready;
//    bloch.setAngle(theta, phi);          // istantaneo
//    bloch.animateTo(theta, phi, { duration, axis });
//    bloch.destroy();
// ══════════════════════════════════════

import * as THREE from 'three';

export class BlochAnimation {
  constructor(container) {
    this.container = container;
    this.state = { theta: 0, phi: 0 };
    this.animating = false;
    this.disposed = false;

    this._initScene();
    this._buildBloch();
    this._loop();

    // resize
    this._onResize = this._onResize.bind(this);
    window.addEventListener('resize', this._onResize);
    this._onResize();

    this.ready = Promise.resolve(this);
  }

  _initScene() {
    const w = this.container.clientWidth || 400;
    const h = this.container.clientHeight || 340;

    this.scene = new THREE.Scene();
    this.scene.background = null;

    this.camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 100);
    this.camera.position.set(2.4, 1.6, 3.2);
    this.camera.lookAt(0, 0, 0);

    this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(w, h);
    this.renderer.setClearColor(0x000000, 0);
    this.container.appendChild(this.renderer.domElement);

    // luci soft (anche se usiamo MeshBasic, alcune parti sono Phong)
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.7));
    const dir = new THREE.DirectionalLight(0x88ccff, 0.6);
    dir.position.set(3, 4, 2);
    this.scene.add(dir);
  }

  _buildBloch() {
    const root = new THREE.Group();
    this.root = root;
    this.scene.add(root);

    // Sfera wireframe
    const sphereGeo = new THREE.SphereGeometry(1, 32, 24);
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0x00d9ff,
      wireframe: true,
      transparent: true,
      opacity: 0.18
    });
    root.add(new THREE.Mesh(sphereGeo, wireMat));

    // Sfera riempita leggerissima (per profondità)
    const fillMat = new THREE.MeshBasicMaterial({
      color: 0x051626,
      transparent: true,
      opacity: 0.45,
      depthWrite: false
    });
    root.add(new THREE.Mesh(sphereGeo, fillMat));

    // Equatore (cerchio XY del Bloch = equatore θ=π/2)
    root.add(this._circle(1, 0x5c9dff, 0.6, 'z'));
    // Meridiano XZ
    root.add(this._circle(1, 0x3d5872, 0.35, 'y'));
    // Meridiano YZ
    root.add(this._circle(1, 0x3d5872, 0.35, 'x'));

    // Assi
    const axisLen = 1.35;
    root.add(this._axis([axisLen, 0, 0], 0xff5cc8)); // X (magenta)
    root.add(this._axis([0, axisLen, 0], 0xffd35c)); // Y (yellow)
    root.add(this._axis([0, 0, axisLen], 0x00ff9d)); // Z (green)

    // Labels (sprite canvas)
    root.add(this._label('|0⟩', [0, 0, 1.55], 0x00ff9d));
    root.add(this._label('|1⟩', [0, 0, -1.55], 0x00ff9d));
    root.add(this._label('|+⟩', [1.55, 0, 0], 0xff5cc8));
    root.add(this._label('|−⟩', [-1.55, 0, 0], 0xff5cc8));
    root.add(this._label('+i', [0, 1.55, 0], 0xffd35c));
    root.add(this._label('−i', [0, -1.55, 0], 0xffd35c));

    // State vector (freccia)
    this.stateArrow = new THREE.ArrowHelper(
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(0, 0, 0),
      1,
      0x00d9ff,
      0.15,
      0.08
    );
    // boost visibility
    this.stateArrow.line.material.linewidth = 3;
    this.stateArrow.setColor(new THREE.Color(0x00d9ff));
    root.add(this.stateArrow);

    // Pallino sulla punta
    const tipGeo = new THREE.SphereGeometry(0.04, 16, 12);
    this.tipMat = new THREE.MeshBasicMaterial({ color: 0x00d9ff });
    this.tip = new THREE.Mesh(tipGeo, this.tipMat);
    this.tip.position.set(0, 0, 1);
    root.add(this.tip);

    // Glow alone
    const glowGeo = new THREE.SphereGeometry(0.1, 16, 12);
    this.glowMat = new THREE.MeshBasicMaterial({
      color: 0x00d9ff,
      transparent: true,
      opacity: 0.25
    });
    this.glow = new THREE.Mesh(glowGeo, this.glowMat);
    this.glow.position.copy(this.tip.position);
    root.add(this.glow);

    // rotazione cinematica del root per dare movimento iniziale
    this.autoRotate = true;
  }

  _circle(radius, color, opacity, normalAxis) {
    const pts = [];
    const N = 96;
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
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.6 });
    return new THREE.Line(geo, mat);
  }

  _label(text, pos, color) {
    const canvas = document.createElement('canvas');
    canvas.width = 128; canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.font = 'bold 40px JetBrains Mono, monospace';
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
    sprite.scale.set(0.4, 0.2, 1);
    return sprite;
  }

  /**
   * Posiziona istantaneamente la freccia di stato a (θ, φ) del Bloch.
   * Convenzione: θ=0 → +Z (|0⟩), θ=π/2 φ=0 → +X (|+⟩).
   */
  setAngle(theta, phi = 0) {
    this.state = { theta, phi };
    const x = Math.sin(theta) * Math.cos(phi);
    const y = Math.sin(theta) * Math.sin(phi);
    const z = Math.cos(theta);
    const dir = new THREE.Vector3(x, y, z).normalize();
    this.stateArrow.setDirection(dir);
    this.tip.position.set(x, y, z);
    this.glow.position.set(x, y, z);
  }

  /**
   * Anima la freccia fino a (theta, phi) lungo l'arco geodetico.
   * opts: { duration_ms, onComplete }
   */
  animateTo(theta, phi = 0, opts = {}) {
    const duration = opts.duration_ms ?? 1200;
    const start = { ...this.state };
    const end = { theta, phi };
    const t0 = performance.now();
    this.animating = true;
    // pump the color to signal "active"
    this.tipMat.color.setHex(0xffd35c);

    return new Promise((resolve) => {
      const step = (now) => {
        if (this.disposed) return resolve();
        const k = Math.min(1, (now - t0) / duration);
        const e = easeOutCubic(k);
        const th = start.theta + (end.theta - start.theta) * e;
        const ph = start.phi + (end.phi - start.phi) * e;
        this.setAngle(th, ph);
        if (k < 1) {
          requestAnimationFrame(step);
        } else {
          this.animating = false;
          // flash verde di successo
          this._flashTip(0x00ff9d);
          if (opts.onComplete) opts.onComplete();
          resolve();
        }
      };
      requestAnimationFrame(step);
    });
  }

  _flashTip(colorHex) {
    this.tipMat.color.setHex(colorHex);
    const glow0 = 0.25;
    const t0 = performance.now();
    const DUR = 900;
    const step = (now) => {
      if (this.disposed) return;
      const k = Math.min(1, (now - t0) / DUR);
      this.glowMat.opacity = glow0 + (1 - k) * 0.6;
      this.glow.scale.setScalar(1 + k * 2);
      if (k < 1) requestAnimationFrame(step);
      else {
        this.glow.scale.setScalar(1);
        this.glowMat.opacity = glow0;
        this.tipMat.color.setHex(0x00d9ff);
      }
    };
    requestAnimationFrame(step);
  }

  reset() {
    this.setAngle(0, 0);
    this.tipMat.color.setHex(0x00d9ff);
  }

  /**
   * API step-by-step chiamata dall'engine.
   * step = { theta, phi, label, highlight_axis? }
   */
  async playStep(idx, step) {
    if (!step) return;
    const theta = step.theta ?? 0;
    const phi = step.phi ?? 0;

    if (idx === 0) {
      // step 0: stato iniziale istantaneo
      this.setAngle(theta, phi);
      return;
    }
    // altri step: anima dal corrente al target
    await this.animateTo(theta, phi, { duration_ms: 1200 });
  }

  _onResize() {
    if (this.disposed) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w === 0 || h === 0) return;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  _loop() {
    if (this.disposed) return;
    requestAnimationFrame(() => this._loop());
    if (this.autoRotate && !this.animating) {
      this.root.rotation.y += 0.004;
    } else if (this.animating) {
      this.root.rotation.y += 0.002;
    }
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

function easeOutCubic(x) {
  return 1 - Math.pow(1 - x, 3);
}
