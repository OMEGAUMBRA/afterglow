import test from 'node:test';
import assert from 'node:assert/strict';
import { fixtures, baselineReading, scoreReading } from '../scripts/evaluate-readings.mjs';

test('fictional fixtures have valid evidence annotations and chronological input', () => {
  assert.ok(fixtures.length >= 6);
  assert.equal(new Set(fixtures.map(f => f.id)).size, fixtures.length);
  for (const f of fixtures) {
    assert.ok(f.messages.length >= 2 && f.events.length);
    assert.ok(f.events.every(e => e.indices.length && e.indices.every(i => f.messages[i])));
    assert.ok(f.messages.every((m, i) => !i || m.time >= f.messages[i - 1].time));
    const score = scoreReading(f, baselineReading(f));
    assert.ok(score.chronological, f.id);
    assert.deepEqual(score.reviewFlags, [], f.id);
    assert.match(score.quoteFidelity, /^(\d+)\/\1$/);
  }
});

test('scorer catches altered quotes, reversed chronology and potentially unsupported claims', () => {
  const f = fixtures[0];
  const result = scoreReading(f, {
    summary: 'They were jealous.',
    sections: [
      { text: 'Later', quotes: [{ ...f.messages[4], idx: 4 }] },
      { text: 'Earlier', quotes: [{ sender: 'Dev', time: '14:02', text: 'Invented statement', idx: 1 }] }
    ]
  });
  assert.equal(result.quoteFidelity, '1/2');
  assert.equal(result.chronological, false);
  assert.deepEqual(result.reviewFlags, ['jealous']);
  assert.ok(result.unrepresentedEvents.includes('school-age memory'));
});
