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

// Safe minimum stroke counts (uses conservative minimums where casual handwriting
// may connect a hook or box corner, while preventing early pass on incomplete chars)
const MIN_STROKES = {
  // Hiragana (46)
  あ: 3, い: 2, う: 2, え: 2, お: 3,
  か: 3, き: 3, く: 1, け: 3, こ: 2,
  さ: 2, し: 1, す: 2, せ: 3, そ: 1,
  た: 4, ち: 2, つ: 1, て: 1, と: 2,
  な: 4, に: 3, ぬ: 2, ね: 2, の: 1,
  は: 3, ひ: 1, ふ: 3, へ: 1, ほ: 4,
  ま: 3, み: 2, む: 3, め: 2, も: 3,
  や: 3, ゆ: 2, よ: 2,
  ら: 2, り: 1, る: 1, れ: 2, ろ: 1,
  わ: 2, を: 3, ん: 1,
  // Katakana (46)
  ア: 2, イ: 2, ウ: 3, エ: 3, オ: 3,
  カ: 2, キ: 3, ク: 2, ケ: 3, コ: 2,
  サ: 3, シ: 3, ス: 2, セ: 2, ソ: 2,
  タ: 3, チ: 3, ツ: 3, テ: 3, ト: 2,
  ナ: 2, ニ: 2, ヌ: 2, ネ: 4, ノ: 1,
  ハ: 2, ヒ: 2, フ: 1, ヘ: 1, ホ: 4,
  マ: 2, ミ: 3, ム: 2, メ: 2, モ: 3,
  ヤ: 2, ユ: 2, ヨ: 3,
  ラ: 2, リ: 2, ル: 2, レ: 1, ロ: 2,
  ワ: 2, ヲ: 2, ン: 2,
  // Core N5/N4 Kanji (conservative safe minimums)
  一: 1, 二: 2, 三: 3, 四: 4, 五: 4, 六: 4, 七: 2, 八: 2, 九: 2, 十: 2,
  百: 5, 千: 3, 万: 3, 円: 3, 日: 3, 月: 3, 火: 4, 水: 4, 木: 4, 金: 7,
  土: 3, 年: 5, 時: 8, 分: 4, 半: 5, 今: 4, 入: 2, 出: 4, 口: 2, 上: 3,
  下: 3, 中: 3, 大: 3, 小: 3, 山: 3, 川: 3, 人: 2, 女: 3, 男: 6, 子: 3,
  左: 5, 右: 5, 東: 7, 西: 5, 南: 8, 北: 5, 天: 4, 気: 5, 雨: 7, 手: 4,
  目: 4, 心: 4, 力: 2, 本: 5, 立: 5, 正: 5, 生: 5, 田: 4, 白: 4, 石: 4,
  休: 5, 先: 5, 名: 5, 早: 5, 行: 6, 来: 6, 見: 6, 車: 6, 長: 7, 食: 8,
  飲: 10, 駅: 10, 電: 10, 買: 10, 売: 6, 安: 5, 高: 8, 新: 11, 古: 4,
};

function findConnectedComponents(mask, size, minPixels = 8) {
  const visited = new Uint8Array(size * size);
  const components = [];
  const stack = [];

  for (let i = 0; i < size * size; i++) {
    if (!mask[i] || visited[i]) continue;
    const pixels = [];
    visited[i] = 1;
    stack.push(i);

    while (stack.length) {
      const idx = stack.pop();
      pixels.push(idx);
      const x = idx % size;
      const y = (idx - x) / size;

      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= size) continue;
        const row = ny * size;
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          if (nx < 0 || nx >= size) continue;
          const nIdx = row + nx;
          if (mask[nIdx] && !visited[nIdx]) {
            visited[nIdx] = 1;
            stack.push(nIdx);
          }
        }
      }
    }

    if (pixels.length >= minPixels) {
      components.push(pixels);
    }
  }
  return components;
}

export class WritingCanvas {
  constructor(canvasEl, options = {}) {
    this.canvas = canvasEl;
    this.ctx = canvasEl.getContext('2d');
    this.guideChar = options.guideChar || 'あ';
    this.showGuide = options.showGuide !== false;
    this.guideOpacity = options.guideOpacity ?? 0.16;
    this.onStrokeStart = typeof options.onStrokeStart === 'function' ? options.onStrokeStart : null;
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
      if (this.onStrokeStart) {
        this.onStrokeStart(this);
      }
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
    let minX = G;
    let maxX = 0;
    let minY = G;
    let maxY = 0;
    for (let y = 0; y < G; y++) {
      const row = y * G;
      for (let x = 0; x < G; x++) {
        const i = row + x;
        if (tData[i * 4 + 3] > 40) {
          targetMask[i] = 1;
          targetCount += 1;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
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
    uCtx.lineWidth = Math.max(4.2, G * 0.066);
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

    if (userCount < 16) {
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

    // 3. Asymmetric dilated tolerance overlap:
    // - targetTol (for precision): forgiving for normal mouse/finger wobble
    // - userTol (for coverage): tight enough so one stroke never falsely covers an untouched adjacent stroke
    const isBlindMode = !this.showGuide || this.guideOpacity <= 0;
    const targetTol = dilateMask(targetMask, G, isBlindMode ? 5 : 4);
    const userTol = dilateMask(userMask, G, isBlindMode ? 3 : 2);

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

    // 4. Connected-component completeness (prevents skipping dots or disconnected strokes)
    const components = findConnectedComponents(targetMask, G, 8);
    const minCompReq = isBlindMode ? 0.52 : 0.65;
    let missingPart = false;
    for (const comp of components) {
      let compCov = 0;
      for (let k = 0; k < comp.length; k++) {
        if (userTol[comp[k]]) compCov += 1;
      }
      if (compCov / comp.length < minCompReq) {
        missingPart = true;
        break;
      }
    }

    // 5. Bounding-box quadrant completeness (prevents stopping halfway on connected loops/tails)
    let missingQuadrant = false;
    if (maxX - minX >= 10 && maxY - minY >= 10) {
      const midX = (minX + maxX) / 2;
      const midY = (minY + maxY) / 2;
      const qTotal = [0, 0, 0, 0];
      const qCov = [0, 0, 0, 0];
      for (let y = minY; y <= maxY; y++) {
        const row = y * G;
        const qy = y <= midY ? 0 : 2;
        for (let x = minX; x <= maxX; x++) {
          const i = row + x;
          if (!targetMask[i]) continue;
          const qIdx = qy + (x <= midX ? 0 : 1);
          qTotal[qIdx] += 1;
          if (userTol[i]) qCov[qIdx] += 1;
        }
      }
      const minQuadReq = isBlindMode ? 0.52 : 0.62;
      for (let q = 0; q < 4; q++) {
        if (qTotal[q] >= targetCount * 0.14 && qCov[q] / qTotal[q] < minQuadReq) {
          missingQuadrant = true;
          break;
        }
      }
    }

    // 6. Minimum stroke count check
    const minStrokes = Math.max(MIN_STROKES[this.guideChar] || 1, components.length > 1 ? Math.min(components.length, 3) : 1);
    const drawnStrokes = this.strokes.length;
    const enoughStrokes = drawnStrokes >= minStrokes;

    const minCov = isBlindMode ? 0.65 : 0.74;
    const minPrec = isBlindMode ? 0.50 : 0.56;
    const minScore = isBlindMode ? 58 : 68;
    const passed =
      enoughStrokes &&
      !missingPart &&
      !missingQuadrant &&
      coverage >= minCov &&
      precision >= minPrec &&
      score >= minScore;

    let hint = '';
    if (passed) {
      hint = score >= 86 ? '✨ เขียนสวยเป๊ะมาก!' : '✓ ถูกต้อง ผ่านแล้ว!';
    } else if (precision < minPrec) {
      hint = `ออกนอกกรอบเยอะไปนิด (${precPct}%) ลองกดล้างแล้วลากตามรอยจางๆ นะครับ`;
    } else if (!enoughStrokes) {
      hint = `กำลังมาถูกทาง! เขียนไป ${drawnStrokes}/${minStrokes} เส้นแล้ว ลากเส้นที่เหลือต่อเลยครับ`;
    } else if (missingPart || missingQuadrant || coverage < minCov) {
      hint = `ยังลากไม่ครบทุกส่วน (ครบแล้ว ${covPct}%) เติมเส้นที่เหลือต่อได้เลยครับ`;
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
