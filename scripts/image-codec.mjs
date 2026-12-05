import {
  createHash,
  timingSafeEqual
} from 'node:crypto';
import {
  gzipSync,
  gunzipSync,
  deflateSync,
  inflateSync
} from 'node:zlib';

// Lossless RGB PNG archive, version 1. The runtime loader is implemented separately.
const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const MAGIC = Buffer.from('TCIM');
const HEADER = 48,
  MAX_RAW = 16 * 1024 * 1024,
  MAX_PIXELS = 8 * 1024 * 1024;
const crcTable = Uint32Array.from({
  length: 256
}, (_, n) => {
  for (let i = 0; i < 8; i++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});

function crc32(buf) {
  let n = 0xffffffff;
  for (const b of buf) n = crcTable[(n ^ b) & 255] ^ (n >>> 8);
  return (n ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const t = Buffer.from(type),
    head = Buffer.alloc(8),
    tail = Buffer.alloc(4);
  head.writeUInt32BE(data.length);
  t.copy(head, 4);
  tail.writeUInt32BE(crc32(Buffer.concat([t, data])));
  return Buffer.concat([head, data, tail]);
}
const hash = data => createHash('sha256').update(data).digest();
export function encodeImage(input) {
  const raw = Buffer.from(input);
  if (raw.length > MAX_RAW) throw Error('Source exceeds size limit');
  const packed = gzipSync(raw, {
    level: 9
  });
  const header = Buffer.alloc(HEADER);
  MAGIC.copy(header);
  header[4] = 1;
  header[5] = 1;
  header.writeUInt32BE(raw.length, 8);
  header.writeUInt32BE(packed.length, 12);
  hash(raw).copy(header, 16);
  const payload = Buffer.concat([header, packed]);
  const pixels = Math.ceil(payload.length / 3);
  if (pixels > MAX_PIXELS) throw Error('Image exceeds size limit');
  const width = Math.ceil(Math.sqrt(pixels)),
    height = Math.ceil(pixels / width),
    stride = width * 3;
  const scan = Buffer.alloc(height * (stride + 1));
  for (let y = 0; y < height; y++) payload.copy(scan, y * (stride + 1) + 1, y * stride, Math.min(
    payload.length, (y + 1) * stride));
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([SIGNATURE, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(scan, {
    level: 9
  })), chunk('IEND', Buffer.alloc(0))]);
}
export function decodeImage(input) {
  const png = Buffer.from(input);
  if (png.length > MAX_PIXELS * 4 + 1024 || !png.subarray(0, 8).equals(SIGNATURE)) throw Error(
    'Invalid PNG');
  let off = 8,
    width = 0,
    height = 0,
    ended = false;
  const idat = [];
  while (off + 12 <= png.length) {
    const len = png.readUInt32BE(off),
      type = png.toString('ascii', off + 4, off + 8),
      end = off + 12 + len;
    if (end > png.length) throw Error('Truncated PNG chunk');
    if (crc32(png.subarray(off + 4, end - 4)) !== png.readUInt32BE(end - 4)) throw Error(
      'PNG CRC mismatch');
    const d = png.subarray(off + 8, end - 4);
    if (type === 'IHDR') {
      if (off !== 8 || len !== 13 || d[8] !== 8 || d[9] !== 2 || d[10] || d[11] || d[12])
      throw Error('Unsupported PNG format');
      width = d.readUInt32BE(0);
      height = d.readUInt32BE(4);
      if (!width || !height || width * height > MAX_PIXELS) throw Error('Invalid dimensions');
    } else if (type === 'IDAT') {
      if (!width) throw Error('Missing header');
      idat.push(d);
    } else if (type === 'IEND') {
      if (len || end !== png.length) throw Error('Invalid PNG end');
      ended = true;
      break;
    } else throw Error('Unsupported PNG chunk');
    off = end;
  }
  if (!ended || !width || !idat.length) throw Error('Incomplete PNG');
  const stride = width * 3,
    expected = height * (stride + 1),
    scan = inflateSync(Buffer.concat(idat), {
      maxOutputLength: expected
    });
  if (scan.length !== expected) throw Error('Invalid pixel length');
  const rgb = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y++) {
    if (scan[y * (stride + 1)] !== 0) throw Error('Unsupported PNG filter');
    scan.copy(rgb, y * stride, y * (stride + 1) + 1, (y + 1) * (stride + 1));
  }
  if (rgb.length < HEADER || !rgb.subarray(0, 4).equals(MAGIC) || rgb[4] !== 1 || rgb[5] !== 1 ||
    rgb[6] || rgb[7]) throw Error('Unknown archive format');
  const rawLength = rgb.readUInt32BE(8),
    packedLength = rgb.readUInt32BE(12);
  if (rawLength > MAX_RAW || !packedLength || packedLength > rgb.length - HEADER) throw Error(
    'Invalid payload length');
  const raw = gunzipSync(rgb.subarray(HEADER, HEADER + packedLength), {
    maxOutputLength: Math.max(rawLength, 1)
  });
  if (raw.length !== rawLength || !timingSafeEqual(hash(raw), rgb.subarray(16, 48))) throw Error(
    'Payload integrity mismatch');
  return raw;
}
