// Generates the app icons (a simple hanger) as PNGs without any image deps.
// Run: node scripts/gen-icons.mjs
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const BG = [28, 28, 30];
const FG = [245, 245, 244];

function hangerSegments() {
  const segs = [];
  const cx = 0.5, cy = 0.335, r = 0.068;
  let prev = null;
  for (let i = 0; i <= 40; i++) {
    const t = Math.PI + (i / 40) * 1.5 * Math.PI;
    const p = [cx + r * Math.cos(t), cy + r * Math.sin(t)];
    if (prev) segs.push([prev, p]);
    prev = p;
  }
  const neck = [0.5, cy + r];
  const point = [0.5, 0.48];
  const left = [0.16, 0.72];
  const right = [0.84, 0.72];
  segs.push([neck, point], [point, left], [point, right], [left, right]);
  return segs;
}

function distToSeg(px, py, [[ax, ay], [bx, by]]) {
  const dx = bx - ax, dy = by - ay;
  const len = dx * dx + dy * dy;
  let t = len ? ((px - ax) * dx + (py - ay) * dy) / len : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function png(size, scale = 1) {
  const segs = hangerSegments();
  const stroke = 0.048 * scale;
  const raw = Buffer.alloc(size * (size * 3 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      // scale geometry around the centre (used for maskable padding)
      const u = 0.5 + ((x + 0.5) / size - 0.5) / scale;
      const v = 0.5 + ((y + 0.5) / size - 0.5) / scale;
      let d = Infinity;
      for (const s of segs) d = Math.min(d, distToSeg(u, v, s));
      const px = (d * scale - stroke / 2) * size;
      const a = Math.max(0, Math.min(1, 0.5 - px));
      const o = y * (size * 3 + 1) + 1 + x * 3;
      for (let i = 0; i < 3; i++) raw[o + i] = Math.round(BG[i] + (FG[i] - BG[i]) * a);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ]);
}

writeFileSync('public/icons/icon-192.png', png(192));
writeFileSync('public/icons/icon-512.png', png(512));
writeFileSync('public/icons/maskable-512.png', png(512, 0.8));
writeFileSync('public/icons/apple-touch-icon.png', png(180));
writeFileSync('public/favicon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="rgb(${BG})"/><path d="M43.2 33.5a6.8 6.8 0 1 1 6.8 6.8V48L16 72h68L50 48" fill="none" stroke="rgb(${FG})" stroke-width="4.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`);
console.log('icons written');
