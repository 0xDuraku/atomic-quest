import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SOUNDS, duration, play } from '../src/audio.js';

test('every sound the game asks for is defined', () => {
  const code = ['game.js', 'partner.js'].map((f) => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8')).join('\n');
  const used = [...code.matchAll(/(?<![.\w])(?:play|duration)\('(\w+)'/g)].map((m) => m[1]);
  const mapped = [...code.match(/const sound=\{([^}]*)\}/)[1].matchAll(/'(\w+)'/g)].map((m) => m[1]);
  assert.ok(used.length > 20 && mapped.length === 4);
  assert.deepEqual([...used, ...mapped].filter((name) => !SOUNDS[name]), []);
});

test('sounds are short and use valid settings', () => {
  for (const [name, voices] of Object.entries(SOUNDS)) {
    assert.ok(duration(name) > 0 && duration(name) < 2, name);
    for (const v of voices) {
      assert.ok(v.gain > 0 && v.gain <= 0.5 && v.dur > 0 && v.at >= 0, name);
      if (v.wave === 'noise') assert.ok(v.from > 0 && v.to > 0, name);
      else assert.ok(v.note > 0, name);
    }
  }
});

test('playing without browser audio is a silent no-op', () => {
  assert.doesNotThrow(() => play('quest'));
});
