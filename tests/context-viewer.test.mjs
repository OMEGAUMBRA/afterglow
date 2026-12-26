import test from 'node:test';
import assert from 'node:assert/strict';
import {
  findAnchorMessageIndex,
  sliceContextWindow,
  normalizeMatchText,
  parseMomentLabel,
  CONTEXT_VIEWER_CSS,
} from '../src/context-viewer.js';

function makeArchive() {
  const base = Date.UTC(2026, 7, 13, 18, 0, 0);
  const msgs = [
    { ts: base, date: '2026-08-13', hour: 18, time: '18:00', sender: 'Yash', text: 'leaving office now', isMediaOnly: false },
    { ts: base + 5 * 60_000, date: '2026-08-13', hour: 18, time: '18:05', sender: 'Samah', text: 'okay reach safely', isMediaOnly: false },
    // 3h gap on same day
    { ts: base + 185 * 60_000, date: '2026-08-13', hour: 21, time: '21:05', sender: 'Yash', text: 'finally home and starving', isMediaOnly: false },
    // Next day (date break, ~25h later from 21:05 -> 2026-08-14 22:14)
    { ts: Date.UTC(2026, 7, 14, 22, 10, 0), date: '2026-08-14', hour: 22, time: '22:10', sender: 'Samah', text: 'hey where are you', isMediaOnly: false },
    { ts: Date.UTC(2026, 7, 14, 22, 14, 0), date: '2026-08-14', hour: 22, time: '22:14', sender: 'Yash', text: 'hey did you reach? check this https://instagram.com/reel/abc123', isMediaOnly: false },
    { ts: Date.UTC(2026, 7, 14, 22, 15, 0), date: '2026-08-14', hour: 22, time: '22:15', sender: 'Samah', text: 'yes just now', isMediaOnly: false },
    { ts: Date.UTC(2026, 7, 14, 22, 16, 0), date: '2026-08-14', hour: 22, time: '22:16', sender: 'Yash', text: 'Wait — I “literally” wrote a super long note so we can verify that context-viewer never truncates messages past two hundred and eighty characters: '.repeat(3).trim(), isMediaOnly: false },
    { ts: Date.UTC(2026, 7, 14, 22, 18, 0), date: '2026-08-14', hour: 22, time: '22:18', sender: 'Samah', text: 'same here ok', isMediaOnly: false },
    { ts: Date.UTC(2026, 7, 14, 22, 20, 0), date: '2026-08-14', hour: 22, time: '22:20', sender: 'Yash', text: 'yes/no maybe tomorrow morning?', isMediaOnly: false },
    // Duplicate text later on same day to test time/sender disambiguation
    { ts: Date.UTC(2026, 7, 14, 23, 50, 0), date: '2026-08-14', hour: 23, time: '23:50', sender: 'Samah', text: 'yes just now', isMediaOnly: false },
    // 2 days later
    { ts: Date.UTC(2026, 7, 16, 23, 55, 0), date: '2026-08-16', hour: 23, time: '23:55', sender: 'Yash', text: 'back from the trip!', isMediaOnly: false },
  ];
  return msgs;
}

test('normalizeMatchText strips smart quotes, punctuation, whitespace, and optional URLs', () => {
  assert.equal(
    normalizeMatchText('  “Wait” —   don’t go! https://example.com/x  ', { removeUrls: true }),
    'wait don t go'
  );
  assert.equal(
    normalizeMatchText('already   fine...'),
    'already fine'
  );
});

test('parseMomentLabel parses paired call-and-response without breaking inline slashes', () => {
  const paired = parseMomentLabel('[22:14] YOU: hey did you reach / SAMAH: yes just now');
  assert.deepEqual(paired, {
    time: '22:14',
    senderRaw: 'YOU',
    firstSnippet: 'hey did you reach',
    secondSenderRaw: 'SAMAH',
    secondSnippet: 'yes just now',
  });

  const single = parseMomentLabel('[22:20] YOU: yes/no maybe tomorrow morning?');
  assert.equal(single.time, '22:20');
  assert.equal(single.senderRaw, 'YOU');
  assert.equal(single.firstSnippet, 'yes/no maybe tomorrow morning?');
  assert.equal(single.secondSenderRaw, null);
});

test('findAnchorMessageIndex locates exact normalized match and disambiguates by time and sender', () => {
  const msgs = makeArchive();
  assert.equal(
    findAnchorMessageIndex(msgs, { date: '2026-08-14', time: '22:15', sender: 'Samah', text: 'yes just now' }),
    5
  );
  assert.equal(
    findAnchorMessageIndex(msgs, { date: '2026-08-14', time: '23:50', sender: 'Samah', text: 'yes just now' }),
    9
  );
  // Matches smart quotes normalized cleanly
  assert.equal(
    findAnchorMessageIndex(msgs, {
      date: '2026-08-14',
      text: msgs[6].text.replace('“literally”', '"literally"').replace('—', '-'),
    }),
    6
  );
});

test('findAnchorMessageIndex matches moment labels with stripped URLs and paired replies', () => {
  const msgs = makeArchive();
  const idx = findAnchorMessageIndex(msgs, {
    date: '2026-08-14',
    text: '[22:14] YOU: hey did you reach? check this / SAMAH: yes just now',
    youName: 'Yash',
  });
  assert.equal(idx, 4);

  const inlineSlashIdx = findAnchorMessageIndex(msgs, {
    date: '2026-08-14',
    label: '[22:20] YOU: yes/no maybe tomorrow morning?',
    youName: 'Yash',
  });
  assert.equal(inlineSlashIdx, 8);
});

test('findAnchorMessageIndex matches substring >= 10 chars with closest time tie-breaker', () => {
  const msgs = [
    { date: '2026-08-14', time: '09:00', sender: 'Yash', text: 'that coffee shop was genuinely unforgettable today' },
    { date: '2026-08-14', time: '21:00', sender: 'Yash', text: 'seriously that coffee shop was genuinely unforgettable' },
  ];
  assert.equal(
    findAnchorMessageIndex(msgs, {
      date: '2026-08-14',
      time: '20:58',
      text: 'coffee shop was genuinely unforgettable',
    }),
    1
  );
});

test('findAnchorMessageIndex never returns a random unrelated message', () => {
  const msgs = makeArchive();
  // Completely missing text on existing date (with or without time)
  assert.equal(findAnchorMessageIndex(msgs, { date: '2026-08-14', text: 'completely unrelated bogus phrase' }), -1);
  assert.equal(findAnchorMessageIndex(msgs, { date: '2026-08-14', time: '22:14', text: 'completely unrelated bogus phrase' }), -1);
  // Missing date even if text exists elsewhere
  assert.equal(findAnchorMessageIndex(msgs, { date: '2026-09-01', text: 'yes just now' }), -1);
  // Empty array
  assert.equal(findAnchorMessageIndex([], { date: '2026-08-14', time: '22:14' }), -1);
  // Time-only fallback works when no text is provided on a real date
  assert.equal(findAnchorMessageIndex(msgs, { date: '2026-08-14', time: '22:13' }), 4);
});

test('sliceContextWindow preserves full untruncated text, dateBreak, gapLabel, and pagination metadata', () => {
  const msgs = makeArchive();
  const win = sliceContextWindow(msgs, 5, 3, 5);

  assert.equal(win.startIdx, 2);
  assert.equal(win.endIdx, 10);
  assert.equal(win.total, msgs.length);
  assert.equal(win.anchorIdx, 5);
  assert.equal(win.hasEarlier, true);
  assert.equal(win.earlierCount, 2);
  assert.equal(win.hasLater, false);
  assert.equal(win.laterCount, 0);

  // Full untruncated message (> 280 chars!)
  const longItem = win.items.find((x) => x.idx === 6);
  assert.ok(longItem.text.length > 280);
  assert.equal(longItem.text, msgs[6].text);

  // Exact hit marker
  assert.equal(win.items.filter((x) => x.isHit).length, 1);
  assert.equal(win.items.find((x) => x.isHit).idx, 5);

  // Date breaks & gap labels
  assert.equal(win.items[0].dateBreak, true); // first item in window
  assert.equal(win.items[0].gapLabel, '');
  const nextDayItem = win.items.find((x) => x.idx === 3);
  assert.equal(nextDayItem.dateBreak, true);
  assert.equal(nextDayItem.gapLabel, '1 day later');
  const twoDaysLater = win.items.find((x) => x.idx === 10);
  assert.equal(twoDaysLater.dateBreak, true);
  assert.equal(twoDaysLater.gapLabel, '2 days later');
});

test('sliceContextWindow computes same-day hour gaps even without epoch ts (WhatsApp format)', () => {
  const waMsgs = [
    { date: '2026-08-14', hour: 10, time: '10:00', sender: 'Yash', text: 'good morning', isMediaOnly: false },
    { date: '2026-08-14', hour: 13, time: '13:20', sender: 'Samah', text: 'hey sorry just saw this', isMediaOnly: false },
    { date: '2026-08-14', hour: 13, time: '13:50', sender: 'Yash', text: 'all good!', isMediaOnly: false },
  ];
  const win = sliceContextWindow(waMsgs, 1, 10, 10);
  assert.equal(win.items[1].dateBreak, false);
  assert.equal(win.items[1].gapLabel, '3h later');
  assert.equal(win.items[2].gapLabel, '');
  assert.equal(win.hasEarlier, false);
  assert.equal(win.hasLater, false);
});

test('sliceContextWindow handles default 35/35 window pagination on large archive', () => {
  const big = Array.from({ length: 120 }, (_, i) => ({
    date: '2026-08-14',
    time: `${String(Math.floor(i / 60) + 10).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}`,
    sender: i % 2 === 0 ? 'Yash' : 'Samah',
    text: `message number ${i}`,
    isMediaOnly: false,
  }));
  const win = sliceContextWindow(big, 60);
  assert.equal(win.startIdx, 25);
  assert.equal(win.endIdx, 95);
  assert.equal(win.items.length, 71);
  assert.equal(win.hasEarlier, true);
  assert.equal(win.earlierCount, 25);
  assert.equal(win.hasLater, true);
  assert.equal(win.laterCount, 24);
});

test('CONTEXT_VIEWER_CSS exports theme-aware frosted-glass styles', () => {
  assert.ok(CONTEXT_VIEWER_CSS.includes('var(--glass'));
  assert.ok(CONTEXT_VIEWER_CSS.includes('var(--accent)'));
  assert.ok(CONTEXT_VIEWER_CSS.includes('overscroll-behavior: contain'));
  assert.ok(CONTEXT_VIEWER_CSS.includes('-webkit-overflow-scrolling: touch'));
});
