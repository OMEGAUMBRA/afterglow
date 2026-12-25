import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEditorialChapters, odometerHtml } from '../src/editorial-chapters.js';

const sampleMessages = [
  { sender: 'Asha', text: 'Hey did you reach home safely tonight?', date: '2026-01-01', time: '22:10', hour: 22, ts: Date.UTC(2026, 0, 1, 22, 10) },
  { sender: 'Rohan', text: 'Yes just walked in and making chai right now ☕', date: '2026-01-01', time: '22:15', hour: 22, ts: Date.UTC(2026, 0, 1, 22, 15) },
  { sender: 'Asha', text: 'https://instagram.com/reel/xyz', date: '2026-01-01', time: '22:20', hour: 22, ts: Date.UTC(2026, 0, 1, 22, 20) },
  { sender: 'Asha', text: 'Liked a message', date: '2026-01-01', time: '22:21', hour: 22, ts: Date.UTC(2026, 0, 1, 22, 21) },
  { sender: 'Asha', text: 'Honestly I keep thinking about our weekend trip and how peaceful that mountain coffee shop felt after the rain ☕', date: '2026-01-02', time: '09:00', hour: 9, ts: Date.UTC(2026, 0, 2, 9, 0) },
  { sender: 'Rohan', text: 'Same here, we should definitely plan another weekend coffee run next month!', date: '2026-01-02', time: '09:12', hour: 9, ts: Date.UTC(2026, 0, 2, 9, 12) },
  { sender: 'Rohan', text: 'Are you free this Sunday morning for coffee?', date: '2026-01-05', time: '23:30', hour: 23, ts: Date.UTC(2026, 0, 5, 23, 30) },
  { sender: 'Asha', text: 'Always free for coffee ☕☕', date: '2026-01-06', time: '00:05', hour: 0, ts: Date.UTC(2026, 0, 6, 0, 5) },
];

const sampleDays = [
  { date: '2026-01-01', total: 4 },
  { date: '2026-01-02', total: 2 },
  { date: '2026-01-05', total: 1 },
  { date: '2026-01-06', total: 1 },
];

test('buildEditorialChapters computes share, starters, replies, streak, silence, and late-night %', () => {
  const ed = buildEditorialChapters(sampleMessages, sampleDays);

  // Meta noise ('Liked a message') and URL-only messages are filtered out -> 6 readable messages
  const totalCounted = ed.speakers.reduce((a, b) => a + b.count, 0);
  assert.equal(totalCounted, 6);
  assert.equal(ed.signal.tone, 'low');

  // Starters: Asha (first msg), Asha (after >10h gap on Jan 2), Rohan (after 3d gap on Jan 5)
  const ashaStart = ed.starters.find((s) => s.name === 'Asha');
  const rohanStart = ed.starters.find((s) => s.name === 'Rohan');
  assert.equal(ashaStart.count, 2);
  assert.equal(rohanStart.count, 1);

  // Median reply times: Rohan replies in 5m and 12m -> median 9m; Asha replies in 35m -> 35m
  const rohanReply = ed.medianReplies.find((r) => r.name === 'Rohan');
  const ashaReply = ed.medianReplies.find((r) => r.name === 'Asha');
  assert.equal(rohanReply.mins, 9);
  assert.equal(ashaReply.mins, 35);

  // Streak Jan 1-2 (2d) and Jan 5-6 (2d), silence between Jan 2 and Jan 5 is 2 quiet days (Jan 3, Jan 4)
  assert.equal(ed.streakDays, 2);
  assert.equal(ed.longestSilenceDays, 2);
  assert.equal(ed.recordDay.date, '2026-01-01');
  assert.equal(ed.recordDay.total, 4);

  // 4 of 6 readable messages are >=22 or <4 -> 67%
  assert.equal(ed.after10Pct, 67);

  // Longest message skips URL & meta noise
  const ashaLongest = ed.longestBySpeaker.find((x) => x.sender === 'Asha');
  assert.match(ashaLongest.text, /mountain coffee shop/);
  assert.ok(ashaLongest.wordCount >= 18);

  // Opening and latest excerpts
  assert.equal(ed.firstExchange[0].sender, 'Asha');
  assert.equal(ed.lastExchange[ed.lastExchange.length - 1].date, '2026-01-06');

  // Top word & emoji
  assert.equal(ed.topWords[0].word, 'coffee');
  assert.equal(ed.topEmojis[0].emoji, '☕');
  assert.equal(ed.topEmojis[0].count, 4);
});

test('buildEditorialChapters handles empty input cleanly', () => {
  const ed = buildEditorialChapters([], []);
  assert.equal(ed.signal.label, 'Light sample');
  assert.deepEqual(ed.speakers, []);
  assert.equal(ed.recordDay, null);
  assert.equal(ed.hourly.length, 24);
});

test('buildEditorialChapters upgrades signal tier for larger archives', () => {
  const big = Array.from({ length: 850 }, (_, i) => ({
    sender: i % 2 ? 'A' : 'B',
    text: `Real conversation line number ${i} about plans`,
    date: `2026-01-${String((i % 20) + 1).padStart(2, '0')}`,
    time: '14:00',
    hour: 14,
  }));
  const days = Array.from({ length: 20 }, (_, i) => ({
    date: `2026-01-${String(i + 1).padStart(2, '0')}`,
    total: 42,
  }));
  const ed = buildEditorialChapters(big, days);
  assert.equal(ed.signal.label, 'Excellent signal');
  assert.equal(ed.signal.tone, 'high');
});

test('buildEditorialChapters guarantees speaker and starter percentages sum to 100', () => {
  const msgs = [
    ...Array.from({ length: 101 }, (_, i) => ({
      sender: 'Jamie', text: `Good message number ${i} from Jamie`, date: '2026-01-01', time: '10:00', hour: 10, ts: Date.UTC(2026, 0, 1, 10, 0) + i * 60000,
    })),
    ...Array.from({ length: 99 }, (_, i) => ({
      sender: 'Alex', text: `Good message number ${i} from Alex`, date: '2026-01-01', time: '10:01', hour: 10, ts: Date.UTC(2026, 0, 1, 10, 1) + i * 60000,
    })),
  ];
  const ed = buildEditorialChapters(msgs, [{ date: '2026-01-01', total: 200 }]);
  assert.equal(ed.speakers.reduce((a, b) => a + b.pct, 0), 100);
  assert.equal(ed.starters.reduce((a, b) => a + b.pct, 0), 100);
});

test('odometerHtml renders digit tiles and escapes text and tone', () => {
  const html = odometerHtml('1,234', '<script>alert(1)</script>', 'active & fun', 'bogus');
  assert.match(html, /ed-tone-navy/);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html, /active &amp; fun/);
  assert.equal((html.match(/class="ed-digit"/g) || []).length, 4);
  assert.equal((html.match(/class="ed-sep"/g) || []).length, 1);
});
