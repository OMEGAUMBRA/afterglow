import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseWhatsAppText, buildSkeleton } from '../src/parser.js';

test('imports automatically create source-linked readings without a model', () => {
  const messages = parseWhatsAppText(readFileSync(new URL('../sample_story.txt', import.meta.url), 'utf8'), 'DMY');
  const archive = buildSkeleton(messages, 'Asha', 'Kabir');
  for (const day of archive.days) {
    assert.equal(day.synthesis.source, 'local-rules');
    assert.ok(day.synthesis.takeaways.length);
    for (const evidence of day.synthesis.evidence) {
      assert.ok(day.contexts[evidence.text]?.some(m => m.hit));
      assert.ok(messages.some(m => m.date === day.date && m.sender === evidence.sender && m.text.startsWith(evidence.text)));
    }
  }
});
