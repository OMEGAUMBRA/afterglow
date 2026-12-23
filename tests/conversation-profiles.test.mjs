import test from 'node:test';
import assert from 'node:assert/strict';
import { buildConversationProfiles, renderConversationProfiles, PROFILE_METRICS } from '../src/conversation-profiles.js';

const msg = (sender, time, text, date = '2026-03-12') => ({ sender, time, text, date });

test('measures observable cues for each speaker and excludes notices and media', () => {
  const messages = [];
  for (let i = 0; i < 6; i++) {
    messages.push(msg('Maya', '22:' + String(i * 4).padStart(2, '0'), 'thank you, how are you?'));
    messages.push(msg('Rohan', '22:' + String(i * 4 + 1).padStart(2, '0'), 'okay'));
  }
  messages.push(msg('Third', '22:30', 'hello there'));
  messages.push({ ...msg('Maya', '22:31', '[Photo]'), isMediaOnly: true });
  messages.push(msg('Maya', '22:32', 'https://example.org/watch'));
  messages.push(msg('Maya', '22:33', 'Group changed the chat theme'));
  const [maya, rohan, third] = buildConversationProfiles(messages, ['Maya', 'Rohan']);
  assert.equal(maya.count, 6);
  assert.equal(maya.values.warmth, 100);
  assert.equal(maya.values.engagement, 100);
  assert.equal(rohan.values.warmth, 0);
  assert.equal(rohan.values.speed, 94);
  assert.equal(maya.values.starts, null);
  assert.equal(third.count, 1);
});

test('small samples show unavailable values and escape names', () => {
  const profiles = buildConversationProfiles([msg('<Maya>', '12:00', 'hello')], ['<Maya>']);
  assert.equal(profiles[0].values.depth, null);
  assert.equal(profiles[0].values.speed, null);
  const html = renderConversationProfiles(profiles);
  assert.match(html, /&lt;Maya&gt;/);
  assert.doesNotMatch(html, /<Maya>/);
  assert.match(html, /too few messages/);
  assert.match(html, /What the bars mean/);
});

test('starts use six-hour gaps across dates and bars are bounded', () => {
  const messages = [
    msg('A', '22:00', 'hello'), msg('B', '22:10', 'hi'),
    msg('B', '08:00', 'morning', '2026-03-13'), msg('A', '08:02', 'hey', '2026-03-13'),
    msg('A', '17:00', 'hello', '2026-03-13'), msg('B', '17:01', 'hi', '2026-03-13')
  ];
  const [a, b] = buildConversationProfiles(messages, ['A', 'B']);
  assert.equal(a.starts, 2);
  assert.equal(b.starts, 1);
  assert.equal(a.values.starts, 67);
  assert.equal(b.values.starts, 33);
  for (const p of [a, b]) for (const value of Object.values(p.values)) {
    assert.ok(value === null || (value >= 0 && value <= 100));
  }
  assert.equal(PROFILE_METRICS.length, 5);
});

test('links are removed from counting and group display is capped explicitly', () => {
  const messages = Array.from({ length: 8 }, (_, i) => msg('Person ' + i, '12:00', 'hello https://example.org/one'));
  const profiles = buildConversationProfiles(messages);
  assert.equal(profiles.length, 8);
  assert.equal(profiles[0].avgWords, 1);
  const html = renderConversationProfiles(profiles);
  assert.match(html, /Show 2 more participants/);
  assert.equal((html.match(/<article class="cp-card /g) || []).length, 8);
});

test('invalid timestamps do not create reply speed measurements', () => {
  const [a] = buildConversationProfiles([msg('A', '99:00', 'hello'), msg('B', '12:00', 'hi')]);
  assert.equal(a.values.speed, null);
  assert.equal(renderConversationProfiles([]), '');
});

test('primary titles do not repeat the supporting traits', () => {
  const messages = Array.from({ length: 6 }, (_, i) =>
    msg('A', '22:' + String(i * 3).padStart(2, '0'), 'Thank you, how are you?'));
  const [profile] = buildConversationProfiles(messages);
  assert.ok(profile.titles.every(t => t.title !== profile.title));
});

test('the archive builder includes separate profiles for group members', async () => {
  const { buildSkeleton } = await import('../src/parser.js');
  const messages = [
    { ...msg('A', '12:00', 'Can we meet?'), hour: 12 },
    { ...msg('B', '12:02', 'Thanks for asking'), hour: 12 },
    { ...msg('C', '12:04', 'I can bring tea'), hour: 12 }
  ];
  const archive = buildSkeleton(messages, 'A', 'B', 'friends');
  assert.deepEqual(archive.conversationProfiles.map(p => p.name), ['A', 'B', 'C']);
  assert.equal(archive.conversationProfiles.reduce((n, p) => n + p.count, 0), 3);
});
