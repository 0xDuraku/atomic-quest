import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RELEASE_LABEL, RELEASE_NAME, VERSION } from '../src/version.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const json = (path) => JSON.parse(read(path));

test('the version in the app matches the package', () => {
  assert.equal(json('package.json').version, VERSION);
  assert.equal(json('package-lock.json').version, VERSION);
  assert.equal(json('package-lock.json').packages[''].version, VERSION);
});

test('the release is described in the changelog and the README', () => {
  assert.ok(read('CHANGELOG.md').includes(`## ${VERSION} “${RELEASE_NAME}”`));
  assert.ok(read('README.md').includes(`v${VERSION} “${RELEASE_NAME}”`));
  assert.equal(RELEASE_LABEL, `v${VERSION} · ${RELEASE_NAME}`);
});
