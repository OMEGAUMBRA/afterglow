import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildSkeleton } from '../src/parser.js';

const cases = JSON.parse(readFileSync(new URL('./fixtures/verdict-quality.json', import.meta.url), 'utf8'));
for (const f of cases) test(`verdict evaluation: ${f.id}`, () => {
  const verdict = buildSkeleton(f.messages.map(m => ({ ...m, hour: Number(m.time.slice(0, 2)) })),
    'Nina', 'Dev', 'friends').verdict;
  assert.equal(verdict.title.toLowerCase().includes(f.topic.toLowerCase()), f.shouldNameTopic);
  if (f.shouldNameTopic) {
    assert.ok(new Set(verdict.evidence.map(e => e.date)).size >= 2);
    for (const e of verdict.evidence) {
      const source = f.messages.filter(m => m.date === e.date && m.text.includes(f.topic));
      assert.ok(source.some(m => e.quote.includes(m.text)), 'verdict quote should match a source turn');
    }
  }
});
