import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';

const file = (path) => new URL(`../${path}`, import.meta.url);
const html = readFileSync(file('index.html'), 'utf8');
const meta = (key) => html.match(new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)">`))?.[1];

/* width and height from the first frame header of a JPEG */
function jpegSize(bytes) {
  let at = 2;
  while (at < bytes.length) {
    const marker = bytes[at + 1];
    if (marker >= 0xc0 && marker <= 0xc3) return [bytes.readUInt16BE(at + 7), bytes.readUInt16BE(at + 5)];
    at += 2 + bytes.readUInt16BE(at + 2);
  }
  return null;
}

test('the link preview points at an image that exists and has the declared size', () => {
  const image = new URL(meta('og:image'));
  assert.equal(image.protocol, 'https:', 'chat apps need a full address');
  assert.equal(image.origin, new URL(meta('og:url')).origin);
  const path = `public${image.pathname}`;
  assert.deepEqual(jpegSize(readFileSync(file(path))), [Number(meta('og:image:width')), Number(meta('og:image:height'))]);
  assert.ok(statSync(file(path)).size < 300 * 1024, 'small enough for every chat app');
});

test('the link preview has a title, a description and a large card', () => {
  assert.ok(meta('og:title') && meta('og:description') && meta('og:image:alt'));
  assert.equal(meta('twitter:card'), 'summary_large_image');
});
