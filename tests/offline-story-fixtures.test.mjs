import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const cases = JSON.parse(readFileSync(new URL('./fixtures/offline-story-phase1.json', import.meta.url), 'utf8'));
test('fictional story set covers the requested chat types and splits', () => {
  assert.ok(cases.length >= 40);
  assert.equal(new Set(cases.map(c => c.id)).size, cases.length);
  for (const type of ['friends', 'romantic', 'family', 'work', 'group']) {
    assert.ok(cases.some(c => c.chatType === type));
  }
  for (const split of ['train', 'dev', 'test']) assert.ok(cases.some(c => c.split === split));
  assert.ok(cases.some(c => c.language === 'Hinglish'));
  assert.ok(cases.some(c => c.messages.length >= 100));
});
test('training and development labels align with source messages', () => {
  for (const c of cases.filter(c => c.split !== 'test')) {
    assert.equal(c.labels.messages.length, c.messages.length, c.id);
    for (const [i, label] of c.labels.messages.entries()) {
      assert.equal(label.index, i, c.id);
      assert.ok(label.intent && label.sentiment && label.class, c.id);
    }
  }
});
test('final examples await independent labels', () => {
  for (const c of cases.filter(c => c.split === 'test')) assert.equal(c.labels, undefined);
});
