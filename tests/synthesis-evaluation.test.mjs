import test from 'node:test';
import assert from 'node:assert/strict';
import { fixtures, scoreReading } from '../scripts/evaluate-readings.mjs';
import { packetForFixture, readingForScoring } from '../scripts/evaluate-synthesis.mjs';
import { buildReadingPrompt, buildFallbackReading, validateReadingSynthesis, applyReadingSynthesis } from '../src/reading-synthesis.js';

for (const fixture of fixtures) test(`synthesis evidence round-trip: ${fixture.id}`, () => {
  const packet = packetForFixture(fixture);
  assert.ok(packet.evidence.length > 0 && packet.evidence.length <= 32);
  for (const e of packet.evidence) {
    const original = fixture.messages[e.sourceIndex];
    assert.ok(original, e.id);
    assert.equal(e.sender, original.sender);
    assert.equal(e.time, original.time);
    assert.ok(original.text.startsWith(e.text));
  }
  const fallback = buildFallbackReading(packet);
  assert.equal(fallback.source, 'local-rules');
  const scored = scoreReading(fixture, readingForScoring(fallback));
  const [valid, total] = scored.quoteFidelity.split('/').map(Number);
  assert.equal(valid, total);
  assert.ok(scored.chronological);
  assert.deepEqual(scored.reviewFlags, []);
  assert.ok(buildReadingPrompt(packet).includes('Conversation data:'));
  const day = { date: fixture.date, contexts: { original: [] } };
  const applied = applyReadingSynthesis(day, fallback);
  assert.equal(applied.reading, fallback.summary);
  assert.ok(applied.contexts.original);
  assert.ok(!day.reading, 'application must not mutate the source day');
});

test('model output with fabricated citations, numbers or a wrong speaker is rejected', () => {
  const packet = packetForFixture(fixtures[0]);
  const valid = {
    summary: 'Nina asked about Moonlit Harbor, and Dev called it his favorite film.',
    summaryEvidenceIds: ['E1', 'E2'],
    perspectives: [
      { sender: 'Nina', text: 'Nina asked about Moonlit Harbor.', evidenceIds: ['E1'] },
      { sender: 'Dev', text: 'Dev called Moonlit Harbor his favorite film.', evidenceIds: ['E2'] }
    ],
    takeaways: [{ text: 'Dev called Moonlit Harbor his favorite film.', evidenceIds: ['E2'] }],
    moments: [{ id: 'E1' }, { id: 'E2' }]
  };
  assert.ok(validateReadingSynthesis(valid, packet));
  assert.equal(validateReadingSynthesis({ ...valid, summaryEvidenceIds: ['E999'] }, packet), null);
  assert.equal(validateReadingSynthesis({ ...valid, summary: 'Nina watched Moonlit Harbor 999 times.' }, packet), null);
  assert.equal(validateReadingSynthesis({ ...valid, perspectives: [
    { sender: 'Nina', text: 'Nina asked about Moonlit Harbor.', evidenceIds: ['E1'] },
    { sender: 'Dev', text: 'Dev asked about Moonlit Harbor.', evidenceIds: ['E1'] }
  ] }, packet), null);
  assert.equal(validateReadingSynthesis({ ...valid, summary: 'Nina secretly wanted to manipulate Dev.' }, packet), null);
});

test('day-scoped evidence excludes other dates in an archive', () => {
  const f = fixtures[0];
  const packet = packetForFixture(f);
  const combined = [...f.messages, { date: '2026-06-02', time: '10:00', sender: 'Nina', text: 'Unrelated tomorrow.' }];
  const scoped = packetForFixture({ ...f, messages: combined });
  assert.equal(scoped.evidence.length, packet.evidence.length);
  assert.ok(scoped.evidence.every(e => e.date === f.date));
});
