import {
  imageLoader
} from '../src/image-loader.mjs';
export function makeImageBookmarklet(url, sha256) {
  if (!/^[0-9a-f]{64}$/.test(sha256)) throw Error('Invalid source SHA-256');
  const args = [url, sha256].map(v => JSON.stringify(v)).join(',');
  const source = imageLoader.toString().split('\n').map(s => s.trim()).join('');
  return 'javascript:void(' + encodeURIComponent('(' + source + ')(' + args + ')') + ')';
}
