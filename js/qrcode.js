// Pure JavaScript QR Code SVG Generator (Zero external dependencies)
// Spec-compliant Byte mode, Error Correction Level L, Versions 1..10 (up to 271 bytes)

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const root = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
  }
  return poly;
}

function rsEncode(data, ecCount) {
  const gen = rsGeneratorPoly(ecCount);
  const res = new Uint8Array(ecCount);
  for (const b of data) {
    const factor = b ^ res[0];
    res.copyWithin(0, 1);
    res[ecCount - 1] = 0;
    for (let j = 0; j < ecCount; j++) {
      res[j] ^= gfMul(gen[j + 1], factor);
    }
  }
  return Array.from(res);
}

// Level L specs for versions 1..10 (ISO/IEC 18004)
// groups: [[blockCount, dataCodewordsPerBlock], ...]
const VERSION_SPECS = [
  null,
  { size: 21, dataBytes: 19, ecPerBlock: 7, groups: [[1, 19]], align: [], verInfo: 0 },
  { size: 25, dataBytes: 34, ecPerBlock: 10, groups: [[1, 34]], align: [6, 18], verInfo: 0 },
  { size: 29, dataBytes: 55, ecPerBlock: 15, groups: [[1, 55]], align: [6, 22], verInfo: 0 },
  { size: 33, dataBytes: 80, ecPerBlock: 20, groups: [[1, 80]], align: [6, 26], verInfo: 0 },
  { size: 37, dataBytes: 108, ecPerBlock: 26, groups: [[1, 108]], align: [6, 30], verInfo: 0 },
  { size: 41, dataBytes: 136, ecPerBlock: 18, groups: [[2, 68]], align: [6, 34], verInfo: 0 },
  { size: 45, dataBytes: 156, ecPerBlock: 20, groups: [[2, 78]], align: [6, 22, 38], verInfo: 0x07c94 },
  { size: 49, dataBytes: 194, ecPerBlock: 24, groups: [[2, 97]], align: [6, 24, 42], verInfo: 0x085bc },
  { size: 53, dataBytes: 232, ecPerBlock: 30, groups: [[2, 116]], align: [6, 26, 46], verInfo: 0x09a99 },
  { size: 57, dataBytes: 274, ecPerBlock: 18, groups: [[2, 68], [2, 69]], align: [6, 28, 50], verInfo: 0x0a4d3 },
];

// Precomputed 15-bit BCH format info for EC Level L (01) and masks 0..7
const FORMAT_L = [
  0x77c4, 0x72f3, 0x7daa, 0x789d, 0x662f, 0x6318, 0x6c41, 0x6976,
];

function createQRMatrix(text) {
  const bytes = Array.from(new TextEncoder().encode(text));
  let ver = 1;
  while (ver <= 10) {
    const lenBits = ver >= 10 ? 16 : 8;
    const overheadBytes = Math.ceil((4 + lenBits) / 8);
    if (bytes.length + overheadBytes <= VERSION_SPECS[ver].dataBytes) break;
    ver += 1;
  }
  if (ver > 10) throw new Error('Text too long for QR');

  const spec = VERSION_SPECS[ver];
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };

  // Byte mode indicator (0100) + character count (8 bits for V1-9, 16 bits for V10)
  pushBits(0b0100, 4);
  pushBits(bytes.length, ver >= 10 ? 16 : 8);
  for (const b of bytes) pushBits(b, 8);

  const totalDataBits = spec.dataBytes * 8;
  const term = Math.min(4, totalDataBits - bits.length);
  pushBits(0, term);
  while (bits.length % 8 !== 0) bits.push(0);

  const data = [];
  for (let i = 0; i < bits.length; i += 8) {
    let val = 0;
    for (let j = 0; j < 8; j++) val = (val << 1) | bits[i + j];
    data.push(val);
  }
  const pads = [0xec, 0x11];
  let pIdx = 0;
  while (data.length < spec.dataBytes) {
    data.push(pads[pIdx % 2]);
    pIdx += 1;
  }

  // Split into RS blocks (handles unequal block sizes like V10)
  const dataBlocks = [];
  const ecBlocks = [];
  let cursor = 0;
  let maxDataLen = 0;
  for (const [count, len] of spec.groups) {
    maxDataLen = Math.max(maxDataLen, len);
    for (let b = 0; b < count; b++) {
      const slice = data.slice(cursor, cursor + len);
      cursor += len;
      dataBlocks.push(slice);
      ecBlocks.push(rsEncode(slice, spec.ecPerBlock));
    }
  }

  const codewords = [];
  for (let i = 0; i < maxDataLen; i++) {
    for (let b = 0; b < dataBlocks.length; b++) {
      if (i < dataBlocks[b].length) codewords.push(dataBlocks[b][i]);
    }
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (let b = 0; b < ecBlocks.length; b++) {
      codewords.push(ecBlocks[b][i]);
    }
  }

  const size = spec.size;
  const mod = Array.from({ length: size }, () => new Uint8Array(size));
  const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

  const setFunc = (r, c, dark) => {
    if (r < 0 || r >= size || c < 0 || c >= size) return;
    mod[r][c] = dark ? 1 : 0;
    isFunc[r][c] = 1;
  };

  // Finder patterns + separators
  const drawFinder = (tr, tc) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = tr + dr;
        const c = tc + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const dark =
          inOuter &&
          (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        setFunc(r, c, dark);
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Alignment patterns (skip corners overlapping finder patterns)
  for (const ar of spec.align) {
    for (const ac of spec.align) {
      if (isFunc[ar][ac]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          setFunc(ar + dr, ac + dc, dark);
        }
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    if (!isFunc[6][i]) setFunc(6, i, i % 2 === 0);
    if (!isFunc[i][6]) setFunc(i, 6, i % 2 === 0);
  }

  // Version info blocks for V7..V10
  if (spec.verInfo) {
    for (let i = 0; i < 18; i++) {
      const bit = (spec.verInfo >>> i) & 1;
      const r = Math.floor(i / 3);
      const c = size - 11 + (i % 3);
      setFunc(r, c, bit);
      setFunc(c, r, bit);
    }
  }

  // Reserve format info + dark module
  for (let i = 0; i <= 8; i++) {
    if (!isFunc[8][i]) setFunc(8, i, false);
    if (!isFunc[i][8]) setFunc(i, 8, false);
  }
  for (let i = size - 8; i < size; i++) {
    setFunc(8, i, false);
    setFunc(i, 8, false);
  }
  setFunc(size - 8, 8, true);

  // Place data bits with mask 0: (r + c) % 2 === 0
  const maskId = 0;
  let bitIdx = 0;
  let upward = true;
  for (let col = size - 1; col >= 1; col -= 2) {
    if (col === 6) col = 5;
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step;
      for (let dx = 0; dx < 2; dx++) {
        const c = col - dx;
        if (isFunc[r][c]) continue;
        let bit = 0;
        if (bitIdx < codewords.length * 8) {
          bit = (codewords[bitIdx >> 3] >>> (7 - (bitIdx & 7))) & 1;
          bitIdx += 1;
        }
        const maskBit = (r + c) % 2 === 0 ? 1 : 0;
        mod[r][c] = bit ^ maskBit;
      }
    }
    upward = !upward;
  }

  // Write format info bits for Level L, Mask 0
  const fmt = FORMAT_L[maskId];
  for (let i = 0; i <= 5; i++) setFunc(8, i, (fmt >>> (14 - i)) & 1);
  setFunc(8, 7, (fmt >>> 8) & 1);
  setFunc(8, 8, (fmt >>> 7) & 1);
  setFunc(7, 8, (fmt >>> 6) & 1);
  for (let i = 0; i <= 5; i++) setFunc(5 - i, 8, (fmt >>> (5 - i)) & 1);

  for (let i = 0; i <= 7; i++) setFunc(8, size - 1 - i, (fmt >>> i) & 1);
  for (let i = 0; i <= 6; i++) setFunc(size - 1 - i, 8, (fmt >>> (14 - i)) & 1);

  return mod;
}

export function generateQrSvg(text, pixelSize = 208) {
  try {
    const matrix = createQRMatrix(text);
    const n = matrix.length;
    const quiet = 3;
    const total = n + quiet * 2;
    let pathD = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (matrix[r][c]) {
          pathD += `M${c + quiet},${r + quiet}h1v1h-1z`;
        }
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${pixelSize}" height="${pixelSize}" viewBox="0 0 ${total} ${total}" role="img" aria-label="QR Code"><rect width="${total}" height="${total}" fill="#FFFFFF" rx="2"/><path d="${pathD}" fill="#111827"/></svg>`;
  } catch {
    return `<div class="qr-fallback" style="padding:12px;font-size:12.5px;color:#5C6574;">URL ยาวเกินขนาด QR Code — กดปุ่มคัดลอกลิงก์ด้านข้างแทนได้เลยครับ</div>`;
  }
}
