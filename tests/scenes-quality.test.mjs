import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseWhatsAppText, buildSkeleton } from '../src/parser.js';
import { buildDailyScenes, describeDailyScene, summarizeDailyScenes } from '../src/daily-scenes.js';

test('daily reading follows specific moments in order with exact source context', () => {
  const messages = parseWhatsAppText(readFileSync(new URL('../sample_story.txt', import.meta.url), 'utf8'), 'DMY');
  const skel = buildSkeleton(messages, 'Asha', 'Kabir', 'friends');
  const day = skel.days[0];
  assert.ok(day.scenes.some(s => s.kind === 'shared' && s.topic === 'Spirited Away'));
  assert.ok(day.scenes.some(s => s.kind === 'memory'));
  assert.ok(day.scenes.some(s => s.kind === 'tension'));
  assert.ok(day.sceneSummary);
  const indexes = day.scenes.map(s => s.idx);
  assert.deepEqual(indexes, indexes.slice().sort((a, b) => a - b));
  for (const scene of day.scenes) for (const ref of scene.refs) {
    assert.ok(day.contexts[ref.text]?.some(m => m.hit));
    assert.ok(messages.some(m => m.date === day.date && m.sender === ref.sender && m.time === ref.time));
  }
  assert.match(skel.verdict.title, /Spirited Away/);
  assert.ok(skel.verdict.evidence.every(e => /Spirited Away/i.test(e.quote)));
});

test('sparse and unrelated messages do not create a shared scene', () => {
  const messages = [
    { sender: 'A', time: '09:00', text: 'The exam is tomorrow' },
    { sender: 'B', time: '09:01', text: 'I am making dinner' }
  ];
  const scenes = buildDailyScenes(messages);
  assert.ok(scenes.every(s => s.kind !== 'shared'));
  assert.ok(summarizeDailyScenes(scenes));
  assert.ok(describeDailyScene(scenes[0]));
  assert.deepEqual(buildDailyScenes([{ sender: 'A', text: '[Sticker]', isMediaOnly: true }]), []);
});
