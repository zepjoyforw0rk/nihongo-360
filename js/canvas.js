// Interactive Kana & Kanji Drawing Canvas (Mouse + Touch + Stylus)

export class WritingCanvas {
  constructor(canvasEl, options = {}) {
    this.canvas = canvasEl;
    this.ctx = canvasEl.getContext('2d');
    this.guideChar = options.guideChar || 'あ';
    this.showGuide = options.showGuide !== false;
    this.strokes = [];
    this.currentStroke = null;
    this.isDrawing = false;

    this._bindEvents();
    this.resize();
  }

  setChar(char) {
    this.guideChar = char || '';
    this.clear();
  }

  setShowGuide(flag) {
    this.showGuide = Boolean(flag);
    this.render();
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
      e.preventDefault();
      this.canvas.setPointerCapture?.(e.pointerId);
      this.isDrawing = true;
      const pt = this._getPoint(e);
      this.currentStroke = [pt];
      this.strokes.push(this.currentStroke);
      this.render();
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.isDrawing || !this.currentStroke) return;
      e.preventDefault();
      this.currentStroke.push(this._getPoint(e));
      this.render();
    });

    const stop = () => {
      this.isDrawing = false;
      this.currentStroke = null;
    };
    this.canvas.addEventListener('pointerup', stop);
    this.canvas.addEventListener('pointercancel', stop);
    this.canvas.addEventListener('pointerleave', stop);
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

    // Ghost guide character
    if (this.showGuide && this.guideChar) {
      ctx.save();
      ctx.fillStyle = isDark ? 'rgba(255,255,255,0.12)' : 'rgba(26,35,50,0.11)';
      ctx.font = `500 ${Math.round(s * 0.72)}px "Noto Sans JP", "Yu Gothic", "Meiryo", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.guideChar, s / 2, s / 2 + s * 0.04);
      ctx.restore();
    }

    // Ink strokes
    ctx.save();
    ctx.strokeStyle = isDark ? '#F3EFE6' : '#1E2430';
    ctx.lineWidth = Math.max(6, s * 0.032);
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
