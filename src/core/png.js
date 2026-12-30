// PNG mínimo (ler e gravar RGBA), para repintar as texturas do próprio jogo sem dependências.
const zlib = require('zlib');
const CHANNELS = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };

function read(buf) {
  let w, h, depth, type, plte, trns;
  const idat = [];
  for (let at = 8; at < buf.length;) {
    const len = buf.readUInt32BE(at), name = buf.toString('ascii', at + 4, at + 8), d = buf.subarray(at + 8, at + 8 + len);
    if (name === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); depth = d[8]; type = d[9]; if (d[12] || depth > 8) throw new Error('PNG não suportado'); }
    if (name === 'PLTE') plte = d;
    if (name === 'tRNS') trns = d;
    if (name === 'IDAT') idat.push(d);
    at += len + 12;
  }
  const bits = CHANNELS[type] * depth, line = Math.ceil(w * bits / 8), bpp = Math.max(1, bits >> 3);
  const raw = zlib.inflateSync(Buffer.concat(idat)), px = Buffer.alloc(w * h * 4);
  let prev = Buffer.alloc(line);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (line + 1)], row = Buffer.from(raw.subarray(y * (line + 1) + 1, (y + 1) * (line + 1)));
    for (let i = 0; i < line; i++) {
      const a = i >= bpp ? row[i - bpp] : 0, b = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      row[i] += [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][f];
    }
    prev = row;
    for (let x = 0; x < w; x++) {
      const v = n => depth === 8 ? row[x * CHANNELS[type] + n] : (row[(x * depth) >> 3] >> (8 - depth - (x * depth) % 8)) & ((1 << depth) - 1);
      let c;
      if (type === 3) { const i = v(0); c = [plte[i * 3], plte[i * 3 + 1], plte[i * 3 + 2], trns && i < trns.length ? trns[i] : 255]; }
      else if (type === 0 || type === 4) { const g = v(0) * (255 / ((1 << depth) - 1)); c = [g, g, g, type === 4 ? v(1) : trns && v(0) === trns.readUInt16BE(0) ? 0 : 255]; }
      else c = [v(0), v(1), v(2), type === 6 ? v(3) : 255];
      px.set(c, (y * w + x) * 4);
    }
  }
  return { w, h, px };
}

function chunk(name, data) {
  const out = Buffer.alloc(data.length + 12);
  out.writeUInt32BE(data.length, 0); out.write(name, 4, 'ascii'); data.copy(out, 8);
  out.writeUInt32BE(zlib.crc32(out.subarray(4, data.length + 8)), data.length + 8);
  return out;
}

function write({ w, h, px }) {
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 6;
  const raw = Buffer.alloc(h * (w * 4 + 1));
  for (let y = 0; y < h; y++) px.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
module.exports = { read, write };
