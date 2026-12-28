// Interactive Kana & Kanji Drawing Canvas with Real-Time Accuracy Evaluation
// Supports Mouse, Touch, Stylus + Multi-Round Fading Guide + IoU/Coverage Grading

function dilateMask(mask, size, radius) {
  const out = new Uint8Array(size * size);
  const r2 = radius * radius;
  const offsets = [];
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (dx * dx + dy * dy <= r2) offsets.push([dx, dy]);
    }
  }
  for (let y = 0; y < size; y++) {
    const row = y * size;
    for (let x = 0; x < size; x++) {
      if (!mask[row + x]) continue;
      for (let k = 0; k < offsets.length; k++) {
        const nx = x + offsets[k][0];
        const ny = y + offsets[k][1];
        if (nx >= 0 && nx < size && ny >= 0 && ny < size) {
          out[ny * size + nx] = 1;
        }
      }
    }
  }
  return out;
}

export class WritingCanvas {
  constructor(canvasEl, options = {}) {
    this.canvas = canvasEl;
    this.ctx = canvasEl.getContext('2d');
    this.guideChar = options.guideChar || 'あ';
    this.showGuide = options.showGuide !== false;
    this.guideOpacity = options.guideOpacity ?? 0.16;
    this.onStrokeEnd = typeof options.onStrokeEnd === 'function' ? options.onStrokeEnd : null;
    this.strokes = [];
    this.currentStroke = null;
    this.isDrawing = false;
    this.locked = false;

    this._bindEvents();
    this.resize();
  }

  setChar(char, options = {}) {
    this.guideChar = char || '';
    if (options.guideOpacity !== undefined) this.guideOpacity = options.guideOpacity;
    if (options.showGuide !== undefined) this.showGuide = options.showGuide;
    this.locked = false;
    this.clear();
  }

  setShowGuide(flag) {
    this.showGuide = Boolean(flag);
    this.render();
  }

  setGuideOpacity(opacity) {
    this.guideOpacity = Math.max(0, Math.min(0.4, Number(opacity) || 0));
    this.render();
  }

  setLocked(flag) {
    this.locked = Boolean(flag);
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const size = Math.max(200, Math.min(rect.width || 260, 320));
    const dpr = window.devicePixelRatio || 1;
    this.size = size;
    this.canvas.width = Math.round(size * dpr);
    this.canvas.height = Math.round(size * dpr);
    this.canvas.style.height = `${size}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.render();
  }

  clear() {
    this.strokes = [];
    this.currentStroke = null;
    this.render();
  }

  undo() {
    this.strokes.pop();
    this.render();
    if (this.onStrokeEnd) this.onStrokeEnd(this);
  }

  _getPoint(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * this.size,
      y: ((e.clientY - rect.top) / rect.height) * this.size,
    };
  }

  _bindEvents() {
    this.canvas.style.touchAction = 'none';

    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.locked) return;
      e.preventDefault();
      this.canvas.setPointerCapture?.(e.pointerId);
      this.isDrawing = true;
      const pt = this._getPoint(e);
      this.currentStroke = [pt];
      this.strokes.push(this.currentStroke);
      this.render();
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.isDrawing || !this.currentStroke || this.locked) return;
      e.preventDefault();
      this.currentStroke.push(this._getPoint(e));
      this.render();
    });

    const stop = () => {
      if (!this.isDrawing) return;
      this.isDrawing = false;
      this.currentStroke = null;
      if (this.onStrokeEnd && !this.locked) {
        this.onStrokeEnd(this);
      }
    };
    this.canvas.addEventListener('pointerup', stop);
    this.canvas.addEventListener('pointercancel', stop);
    this.canvas.addEventListener('pointerleave', stop);
  }

  // Evaluate how accurately user strokes match the target character
  evaluateDrawing() {
    if (!this.guideChar || !this.strokes.length) {
      return {
        ready: false,
        passed: false,
        score: 0,
        coverage: 0,
        precision: 0,
        hint: 'เริ่มลากเส้นตามรอยจางๆ ได้เลยครับ',
      };
    }

    const G = 64;
    const scale = G / (this.size || 260);

    // 1. Render target template glyph
    const tCanvas = document.createElement('canvas');
    tCanvas.width = G;
    tCanvas.height = G;
    const tCtx = tCanvas.getContext('2d');
    tCtx.fillStyle = '#000000';
    tCtx.font = `500 ${Math.round(G * 0.72)}px "Noto Sans JP", "Yu Gothic", "Meiryo", sans-serif`;
    tCtx.textAlign = 'center';
    tCtx.textBaseline = 'middle';
    tCtx.fillText(this.guideChar, G / 2, G / 2 + G * 0.04);
    const tData = tCtx.getImageData(0, 0, G, G).data;

    const targetMask = new Uint8Array(G * G);
    let targetCount = 0;
    for (let i = 0; i < G * G; i++) {
      if (tData[i * 4 + 3] > 40) {
        targetMask[i] = 1;
        targetCount += 1;
      }
    }

    if (targetCount < 10) {
      return { ready: true, passed: true, score: 100, coverage: 100, precision: 100, hint: 'เยี่ยมมาก!' };
    }

    // 2. Render user strokes normalized onto 64x64 grid
    const uCanvas = document.createElement('canvas');
    uCanvas.width = G;
    uCanvas.height = G;
    const uCtx = uCanvas.getContext('2d');
    uCtx.strokeStyle = '#000000';
    uCtx.lineWidth = Math.max(4.4, G * 0.075);
    uCtx.lineCap = 'round';
    uCtx.lineJoin = 'round';

    for (const stroke of this.strokes) {
      if (!stroke.length) continue;
      uCtx.beginPath();
      uCtx.moveTo(stroke[0].x * scale, stroke[0].y * scale);
      if (stroke.length === 1) {
        uCtx.lineTo(stroke[0].x * scale + 0.2, stroke[0].y * scale + 0.2);
      } else {
        for (let i = 1; i < stroke.length; i++) {
          uCtx.lineTo(stroke[i].x * scale, stroke[i].y * scale);
        }
      }
      uCtx.stroke();
    }

    const uData = uCtx.getImageData(0, 0, G, G).data;
    const userMask = new Uint8Array(G * G);
    let userCount = 0;
    for (let i = 0; i < G * G; i++) {
      if (uData[i * 4 + 3] > 40) {
        userMask[i] = 1;
        userCount += 1;
      }
    }

    if (userCount < 18) {
      return {
        ready: false,
        passed: false,
        score: 0,
        coverage: 0,
        precision: 0,
        hint: 'เขียนต่อให้ครบทุกเส้นนะครับ...',
      };
    }

    // Anti-scribble guard (filling >52% of box is invalid)
    if (userCount > G * G * 0.52) {
      return {
        ready: true,
        passed: false,
        score: 12,
        coverage: 100,
        precision: 12,
        hint: 'ขีดทับเต็มช่องเกินไป กดล้างแล้วลากเฉพาะเส้นตัวอักษรนะครับ',
      };
    }

    // 3. Dilated tolerance overlap (fair for mouse & finger while rejecting wrong shapes;
    // slightly more forgiving when guide is hidden for memory-mode practice)
    const isBlindMode = !this.showGuide || this.guideOpacity <= 0;
    const targetTol = dilateMask(targetMask, G, isBlindMode ? 6 : 5);
    const userTol = dilateMask(userMask, G, isBlindMode ? 5 : 4);

    let coveredTarget = 0;
    let accurateUser = 0;
    for (let i = 0; i < G * G; i++) {
      if (targetMask[i] && userTol[i]) coveredTarget += 1;
      if (userMask[i] && targetTol[i]) accurateUser += 1;
    }

    const coverage = coveredTarget / targetCount;
    const precision = accurateUser / userCount;
    const f1 = coverage + precision > 0 ? (2 * coverage * precision) / (coverage + precision) : 0;
    const score = Math.round(f1 * 100);
    const covPct = Math.round(coverage * 100);
    const precPct = Math.round(precision * 100);

    const minCov = isBlindMode ? 0.54 : 0.62;
    const minPrec = isBlindMode ? 0.50 : 0.56;
    const minScore = isBlindMode ? 56 : 62;
    const passed = coverage >= minCov && precision >= minPrec && score >= minScore;

    let hint = '';
    if (passed) {
      hint = score >= 85 ? '✨ เขียนสวยเป๊ะมาก!' : '✓ ถูกต้อง ผ่านแล้ว!';
    } else if (coverage < minCov && precision >= minPrec) {
      hint = `กำลังมาถูกทาง! เติมเส้นที่เหลือต่ออีกนิด (ครบแล้ว ${covPct}%)`;
    } else if (precision < minPrec) {
      hint = `ออกนอกกรอบเยอะไปนิด (${precPct}%) ลองกดล้างแล้วลากตามรอยจางๆ นะครับ`;
    } else {
      hint = `ใกล้ผ่านแล้ว (${score}%) ลองเติมเส้นให้ชัดขึ้นอีกนิดครับ`;
    }

    return {
      ready: true,
      passed,
      score,
      coverage: covPct,
      precision: precPct,
      hint,
    };
  }

  render() {
    const ctx = this.ctx;
    const s = this.size || 240;
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';

    ctx.clearRect(0, 0, s, s);

    // Washi practice box background
    ctx.fillStyle = isDark ? '#1B1F27' : '#FFFDF9';
    ctx.fillRect(0, 0, s, s);

    // Practice quadrant dashed crosshairs
    ctx.save();
    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.12)' : 'rgba(200,62,55,0.22)';
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(s / 2, 0);
    ctx.lineTo(s / 2, s);
    ctx.moveTo(0, s / 2);
    ctx.lineTo(s, s / 2);
    ctx.stroke();
    ctx.restore();

    // Ghost guide character with progressive round opacity
    if (this.showGuide && this.guideChar && this.guideOpacity > 0) {
      ctx.save();
      ctx.fillStyle = isDark
        ? `rgba(255,255,255,${this.guideOpacity})`
        : `rgba(26,35,50,${this.guideOpacity})`;
      ctx.font = `500 ${Math.round(s * 0.72)}px "Noto Sans JP", "Yu Gothic", "Meiryo", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.guideChar, s / 2, s / 2 + s * 0.04);
      ctx.restore();
    }

    // Ink strokes
    ctx.save();
    ctx.strokeStyle = isDark ? '#F3EFE6' : '#1E2430';
    ctx.lineWidth = Math.max(7, s * 0.036);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const stroke of this.strokes) {
      if (!stroke.length) continue;
      ctx.beginPath();
      ctx.moveTo(stroke[0].x, stroke[0].y);
      if (stroke.length === 1) {
        ctx.lineTo(stroke[0].x + 0.1, stroke[0].y + 0.1);
      } else {
        for (let i = 1; i < stroke.length; i++) {
          ctx.lineTo(stroke[i].x, stroke[i].y);
        }
      }
      ctx.stroke();
    }
    ctx.restore();
  }
}
