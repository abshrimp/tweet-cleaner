import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {encodeImage,decodeImage} from '../scripts/image-codec.mjs';
for(const [name,raw] of [['empty',Buffer.alloc(0)],['UTF-8',Buffer.from('日本語 한국어 中文 English 🌱')],['all byte values',Buffer.from(Array.from({length:256},(_,i)=>i))],['large random payload',randomBytes(150000)]]){
 test(`PNG archive round trip: ${name}`,()=>assert.deepEqual(decodeImage(encodeImage(raw)),raw));
}
test('reject corrupt PNG and truncation',()=>{const png=encodeImage(Buffer.from('source'));const bad=Buffer.from(png);bad[45]^=1;assert.throws(()=>decodeImage(bad),/CRC/);assert.throws(()=>decodeImage(png.subarray(0,-1)),/Incomplete|Truncated/);});
test('reject non-PNG',()=>assert.throws(()=>decodeImage(Buffer.from('text')),/Invalid PNG/));
