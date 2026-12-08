/**
 * 零外部依賴 PNG 圖示產生器（供 PWA manifest 與 iOS 主畫面使用）
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const iconsDir = path.resolve(__dirname, '..', 'icons');

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0))
  ]);
}

function renderIcon(size) {
  const buf = Buffer.alloc(size * size * 4);
  const BG = [0xF6, 0xF3, 0xEE, 255];
  const CARD = [0xFF, 0xFF, 0xFF, 255];
  const BORDER = [0xE5, 0xDF, 0xD5, 255];
  const CUP_BG = [0xF7, 0xEC, 0xE5, 255];
  const ACCENT = [0x8C, 0x4A, 0x27, 255];
  const LID = [0x1F, 0x1A, 0x17, 255];

  function inRoundRect(px, py, x, y, w, h, r) {
    const cx = Math.max(x + r, Math.min(px, x + w - r));
    const cy = Math.max(y + r, Math.min(py, y + h - r));
    const dx = px - cx;
    const dy = py - cy;
    return px >= x && px <= x + w && py >= y && py <= y + h && (dx * dx + dy * dy <= r * r);
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // 正規化至 512 座標系
      const nx = (x + 0.5) * (512 / size);
      const ny = (y + 0.5) * (512 / size);

      let color = BG;

      // 外卡片與細邊框
      if (inRoundRect(nx, ny, 28, 28, 456, 456, 84)) {
        color = inRoundRect(nx, ny, 40, 40, 432, 432, 74) ? CARD : BORDER;
      }

      // 搖搖杯梯形本體（y: 148..422）
      if (ny >= 148 && ny <= 422) {
        const t = (ny - 148) / (422 - 148);
        const leftOuter = 168 + 20 * t;
        const rightOuter = 344 - 20 * t;
        const stroke = 16;
        if (nx >= leftOuter && nx <= rightOuter) {
          const isBorder = nx < leftOuter + stroke || nx > rightOuter - stroke || ny > 422 - stroke || ny < 148 + stroke;
          if (isBorder) {
            color = ACCENT;
          } else if (ny >= 256) {
            color = ACCENT;
          } else {
            color = CUP_BG;
          }
        }
      }

      // 兩個小冰塊（浮在液面之上）
      if (inRoundRect(nx, ny, 206, 198, 42, 42, 8)) {
        color = inRoundRect(nx, ny, 214, 206, 26, 26, 4) ? CARD : ACCENT;
      }
      if (inRoundRect(nx, ny, 262, 206, 40, 40, 8)) {
        color = inRoundRect(nx, ny, 270, 214, 24, 24, 4) ? CARD : ACCENT;
      }

      // 杯蓋與飲口蓋
      if (inRoundRect(nx, ny, 148, 108, 216, 36, 14) || inRoundRect(nx, ny, 218, 84, 76, 28, 10)) {
        color = LID;
      }

      const idx = (y * size + x) * 4;
      buf[idx] = color[0];
      buf[idx + 1] = color[1];
      buf[idx + 2] = color[2];
      buf[idx + 3] = color[3];
    }
  }
  return encodePng(size, size, buf);
}

fs.mkdirSync(iconsDir, { recursive: true });
for (const sz of [192, 512]) {
  const out = path.join(iconsDir, `icon-${sz}.png`);
  fs.writeFileSync(out, renderIcon(sz));
  console.log(`已產出圖示：${out}`);
}
