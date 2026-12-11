import fs from 'fs';
import zlib from 'zlib';

function createPNG(width, height, drawFn) {
  // RGBA buffer with 1 extra filter byte per scanline
  const stride = width * 4 + 1;
  const rawData = Buffer.alloc(stride * height);

  for (let y = 0; y < height; y++) {
    const rowOffset = y * stride;
    rawData[rowOffset] = 0; // Filter type 0 (None)
    for (let x = 0; x < width; x++) {
      const pxOffset = rowOffset + 1 + x * 4;
      const [r, g, b, a] = drawFn(x, y, width, height);
      rawData[pxOffset] = r;
      rawData[pxOffset + 1] = g;
      rawData[pxOffset + 2] = b;
      rawData[pxOffset + 3] = a;
    }
  }

  const compressed = zlib.deflateSync(rawData);

  function crc32(buf) {
    let crc = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
      const byte = buf[i];
      for (let j = 0; j < 8; j++) {
        const bit = (crc ^ (byte >> j)) & 1;
        crc = (crc >>> 1) ^ (bit ? 0xedb88320 : 0);
      }
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function makeChunk(type, data) {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const typeBuf = Buffer.from(type, 'ascii');
    const crcBuf = Buffer.alloc(4);
    const crc = crc32(Buffer.concat([typeBuf, data]));
    crcBuf.writeUInt32BE(crc, 0);
    return Buffer.concat([len, typeBuf, data, crcBuf]);
  }

  // PNG Signature
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  // IHDR chunk
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const ihdrChunk = makeChunk('IHDR', ihdr);
  const idatChunk = makeChunk('IDAT', compressed);
  const iendChunk = makeChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([signature, ihdrChunk, idatChunk, iendChunk]);
}

function drawBrandIcon(x, y, w, h) {
  const cx = w / 2;
  const cy = h / 2;
  const dx = x - cx;
  const dy = y - cy;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const radius = w * 0.44;

  // Background deep black #0B0E14
  let r = 11, g = 14, b = 20, a = 255;

  // Outer circle border emerald
  if (dist <= radius && dist >= radius - (w * 0.03)) {
    return [16, 185, 129, 255]; // #10B981
  }

  // Pitch center circle
  const pitchCircleR = w * 0.22;
  if (Math.abs(dist - pitchCircleR) < w * 0.012) {
    return [52, 211, 153, 200]; // #34D399
  }

  // Pitch horizontal line
  if (Math.abs(dy) < w * 0.012 && dist < radius) {
    return [52, 211, 153, 180];
  }

  // Central football node (pentagon / star)
  if (dist < w * 0.08) {
    return [16, 185, 129, 255]; // emerald core
  }

  // White glowing nodes (at 5 points of a football)
  const nodeDist = w * 0.22;
  const angles = [0, 72, 144, 216, 288].map(deg => (deg - 90) * Math.PI / 180);
  for (const ang of angles) {
    const nx = cx + Math.cos(ang) * nodeDist;
    const ny = cy + Math.sin(ang) * nodeDist;
    const nd = Math.sqrt((x - nx) * (x - nx) + (y - ny) * (y - ny));
    if (nd <= w * 0.035) {
      return [255, 255, 255, 255]; // white node
    }
    if (nd <= w * 0.05) {
      return [52, 211, 153, 220]; // glow
    }
  }

  return [r, g, b, a];
}

if (!fs.existsSync('public')) {
  fs.mkdirSync('public');
}

fs.writeFileSync('public/pwa-192x192.png', createPNG(192, 192, drawBrandIcon));
fs.writeFileSync('public/pwa-512x512.png', createPNG(512, 512, drawBrandIcon));
fs.writeFileSync('public/pwa-maskable-512x512.png', createPNG(512, 512, drawBrandIcon));
fs.writeFileSync('public/apple-touch-icon.png', createPNG(180, 180, drawBrandIcon));
fs.writeFileSync('public/favicon.ico', createPNG(32, 32, drawBrandIcon));

console.log('PNG Icons successfully generated in /public!');
