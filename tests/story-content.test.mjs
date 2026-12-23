import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyStoryMessage, tagStoryIntent, buildStoryPipeline } from '../src/story-content.js';
import { buildSkeleton } from '../src/parser.js';
import { buildDailyPassages } from '../src/daily-narrative.js';

const message = (text, time = '14:00', sender = 'A', date = '2025-02-01') => ({ text, time, sender, date, hour: Number(time.slice(0, 2)) });
test('classifies app notices, shared items and reactions without changing source', () => {
  const examples = [
    ['Messages and calls are end-to-end encrypted', 'system'],
    ['Group name changed to Project Notes', 'system'],
    ['B changed the chat theme.', 'system'],
    ['Reacted ❤️ to your message', 'system'],
    ['A sent an attachment.', 'system'],
    ['Photo omitted', 'shared_media'],
    ['https://example.org/clip', 'link'],
    ['Watch this https://example.org/clip', 'link'],
    ['Forwarded: special offer, buy now', 'forwarded_or_promo'],
    ['Your one-time code is 123456. Do not share it.', 'sensitive'],
    ['☹️☹️', 'reaction'], ['bruh', 'reaction'],
    ['I used to have', 'unclear'],
    ['That trip was hilarious https://example.org/clip', 'conversation'],
    ['I love that film', 'conversation'],
    ['kal milte hain', 'conversation']
  ];
  for (const [text, kind] of examples) assert.equal(classifyStoryMessage(message(text)).kind, kind, text);
  const original = message('That trip was hilarious https://example.org/clip');
  assert.equal(classifyStoryMessage(original).text, 'That trip was hilarious');
  assert.match(original.text, /https:/);
});
test('tags multiple intents conservatively and handles Hinglish', () => {
  assert.deepEqual(tagStoryIntent('Sorry, can we meet tomorrow?').intents, ['question', 'plan', 'apology']);
  assert.ok(tagStoryIntent('maaf karo, kal milte hain').intents.includes('apology'));
  assert.equal(tagStoryIntent('I am not happy').sentiment, 'uncertain');
  assert.equal(tagStoryIntent('I love it but I feel hurt').sentiment, 'mixed');
});
test('splits conversations across midnight and long gaps with stable source IDs', () => {
  const msgs = [message('The film was wonderful', '23:55'), message('Photo omitted', '23:57'),
    message('The ending surprised me', '00:05', 'B', '2025-02-02'),
    message('Tomorrow we can talk', '12:00', 'A', '2025-02-02')];
  const p = buildStoryPipeline(msgs);
  assert.equal(p.conversations.length, 2);
  assert.deepEqual(p.conversations[0].messageIds, ['m:0', 'm:2']);
  assert.equal(p.messages[1].storySourceIndex, 2);
  assert.equal(msgs[1].text, 'Photo omitted');
});
test('noise-only days have no reading or rating and do not become low days', () => {
  const s = buildSkeleton([message('Photo omitted'), message('https://example.org/clip', '14:01', 'B')], 'A', 'B');
  assert.equal(s.days[0].score, null);
  assert.equal(s.days[0].hasStoryContent, false);
  assert.equal(s.days[0].synthesis, null);
  assert.equal(s.arc.metrics.peakWarmth, null);
});
test('daily passages describe sequence and avoid incomplete fragments', () => {
  const p = buildDailyPassages([
    { id: 'E1', sender: 'A', time: '14:00', text: 'Did you finish the lighthouse film?' },
    { id: 'E2', sender: 'B', time: '14:03', text: 'Yes, the last scene was lovely.' },
    { id: 'E3', sender: 'A', time: '14:08', text: "Let's watch the sequel on Saturday." },
    { id: 'E4', sender: 'B', time: '14:09', text: 'I used to have' }
  ]);
  assert.equal(p.length, 1);
  assert.match(p[0].text, /asked whether B had finished the lighthouse film/);
  assert.match(p[0].text, /replied that the last scene was lovely/);
  assert.match(p[0].text, /suggested watching the sequel on Saturday/);
  assert.ok(!p[0].evidenceIds.includes('E4'));
});
test('noise cannot enter daily evidence or topics', () => {
  const s = buildSkeleton([message('Forwarded: buy anime tickets'), message('Did you finish the film?', '14:02', 'B')], 'A', 'B');
  assert.ok(s.days[0].synthesis.evidence.every(e => !e.text.includes('Forwarded')));
  assert.ok(s.days[0].storyFindings.every(f => f.id !== 'm:0'));
});
