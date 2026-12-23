import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseWhatsAppText, buildSkeleton } from '../src/parser.js';
import { addIllustrativeStoryReading } from '../src/story-example-reading.js';

test('fictional example has a clearly labeled, grounded first-day reading', () => {
  const messages = parseWhatsAppText(readFileSync(new URL('../sample_story.txt', import.meta.url), 'utf8'), 'DMY');
  const skeleton = buildSkeleton(messages, 'Asha', 'Kabir');
  assert.equal(addIllustrativeStoryReading(skeleton, messages), true);
  const reading = skeleton.days.find(d => d.date === '2026-05-02').synthesis;
  assert.equal(reading.source, 'illustrative');
  assert.match(reading.summary, /Spirited Away/);
  assert.ok(reading.evidence.every(e => messages[e.sourceIndex].text.includes(e.text)));
  assert.equal(skeleton.days.find(d => d.date === '2026-05-03').synthesis.source, 'local-rules');
});
