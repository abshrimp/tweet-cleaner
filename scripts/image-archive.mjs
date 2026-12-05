import {
  readFile,
  writeFile
} from 'node:fs/promises';
import {
  encodeImage,
  decodeImage
} from './image-codec.mjs';
const [mode, input, output] = process.argv.slice(2);
if (!['encode', 'decode'].includes(mode) || !input || !output) {
  console.error('Usage: node scripts/image-archive.mjs encode|decode INPUT OUTPUT');
  process.exit(1);
}
const src = await readFile(input),
  result = mode === 'encode' ? encodeImage(src) : decodeImage(src);
await writeFile(output, result);
console.log(`${src.length} -> ${result.length} bytes`);
