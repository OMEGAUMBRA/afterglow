import test from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { buildDeepReport, DEEP_PATTERNS_VERSION } from '../src/deep-patterns.js';

function mkMsg(date, time, sender, text, extra = {}) {
  const [y, mo, d] = date.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  return {
    date,
    time,
    hour: h,
    ts: Date.UTC(y, mo - 1, d, h, mi),
    sender,
    text,
    ...extra,
  };
}

function addDays(iso, offset) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + offset));
  return dt.toISOString().slice(0, 10);
}

function buildRichEnglishChat() {
  const msgs = [];
  const start = '2026-01-01';
  // Early days (0..5): fast replies, warm longer notes, recurring topic "coffee" + "concert"
  for (let d = 0; d < 6; d++) {
    const date = addDays(start, d);
    msgs.push(mkMsg(date, '08:15', 'Maya', `Good morning! Are we still on for that Saturday coffee spot before the concert rehearsal?`));
    msgs.push(mkMsg(date, '08:20', 'Arjun', `Yeah definitely, I already saved two seats near the window and brought the coffee beans.`));
    msgs.push(mkMsg(date, '13:10', 'Maya', `I was worried I sounded annoying yesterday, sorry about rushing off before lunch.`));
    msgs.push(mkMsg(date, '13:16', 'Arjun', `Not at all, you were exhausted. Let us grab coffee after class tomorrow too.`));
    msgs.push(mkMsg(date, '19:40', 'Maya', `Just got back and I honestly miss those slow Sunday walks we used to take around the lake.`));
    msgs.push(mkMsg(date, '19:45', 'Arjun', `Me too, let us call later tonight and lock the concert tickets before they sell out.`));
    msgs.push(mkMsg(date, '23:25', 'Maya', `Still awake thinking about the concert playlist and feeling pretty tired after lab.`));
    msgs.push(mkMsg(date, '23:32', 'Arjun', `ok`));
  }

  // Silence gap of 4 full days (Jan 7..Jan 10 silent -> resume Jan 11)
  const midStart = addDays(start, 10);
  for (let d = 0; d < 6; d++) {
    const date = addDays(midStart, d);
    if (d === 0) {
      msgs.push(mkMsg(date, '09:05', 'Maya', `Hey, it went quiet for a few days. Everything okay on your end?`));
      msgs.push(mkMsg(date, '12:40', 'Arjun', `Hey sorry, week got crazy with deadlines. Still thinking about coffee though.`));
    } else {
      msgs.push(mkMsg(date, '08:30', 'Maya', `Heading to the library early, want me to grab coffee on the way?`));
      msgs.push(mkMsg(date, '10:50', 'Maya', `No rush, I am busy until noon anyway. Just call me later when you are free?`));
      msgs.push(mkMsg(date, '11:30', 'Arjun', `Just saw this, skipping coffee today because of meetings.`));
    }
    msgs.push(mkMsg(date, '18:55', 'Maya', `Are you coming to the concert this weekend or should I sell the extra pass?`));
    msgs.push(mkMsg(date, '23:45', 'Maya', `Sleepy already, let me know tomorrow about the concert tickets.`));
    msgs.push(mkMsg(date, '23:55', 'Maya', `Also forgot to mention I grabbed your jacket from the cafe.`));
    msgs.push(mkMsg(date, '00:12', 'Arjun', `hmm`, { date: addDays(date, 1), hour: 0, ts: Date.UTC(2026, 0, 11 + d + 1, 0, 12) }));
  }

  // Late days (17..23): slower replies, shorter Arjun texts, Maya double-texting, late night spike
  const lateStart = addDays(start, 17);
  for (let d = 0; d < 6; d++) {
    const date = addDays(lateStart, d);
    msgs.push(mkMsg(date, '12:15', 'Maya', `Quick check-in — did you still want to do our coffee catch-up before flying out?`));
    msgs.push(mkMsg(date, '15:30', 'Arjun', `Maybe later, pretty busy right now.`));
    msgs.push(mkMsg(date, '22:40', 'Maya', `Hey sorry to bug you again late, I just really wanted to talk about the concert plan before midnight.`));
    msgs.push(mkMsg(date, '22:42', 'Maya', `Even a five minute call works whenever you are free.`));
    msgs.push(mkMsg(date, '22:45', 'Maya', `Or we can push coffee to next week if you are exhausted.`));
    msgs.push(mkMsg(date, '23:50', 'Arjun', `yeah`));
    msgs.push(mkMsg(date, '01:10', 'Maya', `Still thinking about that old concert photo, hope tomorrow goes lighter for you.`, { date: addDays(date, 1), hour: 1, ts: Date.UTC(2026, 0, 18 + d + 1, 1, 10) }));
    msgs.push(mkMsg(date, '01:25', 'Arjun', `fine`, { date: addDays(date, 1), hour: 1, ts: Date.UTC(2026, 0, 18 + d + 1, 1, 25) }));
  }

  // Inject noise that must NEVER show up anywhere
  msgs.push(mkMsg('2026-01-03', '14:00', 'Maya', 'Liked a message'));
  msgs.push(mkMsg('2026-01-03', '14:01', 'Arjun', 'https://instagram.com/reel/abc123xyz'));
  msgs.push(mkMsg('2026-01-04', '14:02', 'Maya', 'You sent an attachment.'));
  msgs.push(mkMsg('2026-01-04', '14:03', 'Arjun', 'Instagram user sent an attachment.'));
  msgs.push(mkMsg('2026-01-04', '14:04', 'Maya', 'Reacted ❤️ to your message'));
  msgs.push(mkMsg('2026-01-05', '14:05', 'Arjun', 'Check this out https://youtu.be/dQw4w9WgXcQ'));
  msgs.push(mkMsg('2026-01-05', '14:06', 'Maya', 'Great point https://example.com/secret-url-should-vanish'));

  msgs.sort((a, b) => a.ts - b.ts);
  const byDay = new Map();
  for (const m of msgs) byDay.set(m.date, (byDay.get(m.date) || 0) + 1);
  const days = [...byDay.entries()].sort().map(([date, total]) => ({ date, total }));
  return { msgs, days };
}

function buildHinglishFamilyChat() {
  const msgs = [];
  const start = '2026-02-01';
  for (let d = 0; d < 10; d++) {
    const date = addDays(start, d);
    msgs.push(mkMsg(date, '08:20', 'Mummy', `Beta uth gaye? Nashta aur dawai time se le lena aaj.`));
    msgs.push(mkMsg(date, '08:45', 'Yash', `Haan mummy uth gaya, chai aur paratha kha liya hostel mein.`));
    msgs.push(mkMsg(date, '13:15', 'Mummy', `Khana khaya beta? Mess ka khana theek lag raha hai ya bahar se mangwaya?`));
    msgs.push(mkMsg(date, '13:30', 'Yash', `Khana kha liya mummy, sab theek hai. Shaam ko padhai ke baad call karunga.`));
    msgs.push(mkMsg(date, '19:40', 'Mummy', `Papa pooch rahe the hostel fees aur paise bhej diye kya UPI se?`));
    msgs.push(mkMsg(date, '19:50', 'Yash', `Abhi check nahi kiya, kal subah bata dunga. Aapki tabiyat kaisi hai?`));
    msgs.push(mkMsg(date, '22:10', 'Mummy', `Meri tabiyat theek hai beta, zyada der raat tak mat jaago, so jao time se.`));
    msgs.push(mkMsg(date, '22:18', 'Yash', `Haan mummy, bas assignment khatam karke sota hoon. Accha theek hai yaar.`));
  }
  // Add a 3-day quiet gap then check-in
  const resumed = addDays(start, 13);
  msgs.push(mkMsg(resumed, '09:10', 'Mummy', `Beta teen din se call nahi aaya, hostel pahunch gaye na safe?`));
  msgs.push(mkMsg(resumed, '09:40', 'Yash', `Sorry mummy exam ki wajah se busy tha, bilkul theek hoon aur ghar agle weekend aaunga.`));
  msgs.push(mkMsg(resumed, '09:45', 'Mummy', `Accha beta dhyan rakhna, dawai khatam ho toh bata dena.`));
  msgs.push(mkMsg(resumed, '09:50', 'Yash', `Haan bilkul, train ka ticket confirm hote hi bhej dunga.`));

  const byDay = new Map();
  for (const m of msgs) byDay.set(m.date, (byDay.get(m.date) || 0) + 1);
  const days = [...byDay.entries()].sort().map(([date, total]) => ({ date, total }));
  return { msgs, days };
}

test('rich multi-week English chat builds all forensic sections cleanly', () => {
  const { msgs, days } = buildRichEnglishChat();
  const report = buildDeepReport(msgs, days, { youName: 'Maya', partnerName: 'Arjun', mode: 'romantic' });

  assert.equal(DEEP_PATTERNS_VERSION, 1);
  assert.ok(report.headline.length > 10);
  assert.ok(report.subhead.length > 10);
  assert.ok(report.confidenceNote.length > 10);

  // All 4 big questions with prose, statPill, and verbatim evidence
  assert.equal(report.bigQuestions.length, 4);
  for (const q of report.bigQuestions) {
    assert.ok(q.num && q.tone && q.question && q.statPill);
    assert.ok(q.prose.length > 40, `Prose too short for Q${q.num}: ${q.prose}`);
    assert.ok(q.evidence.length >= 1, `Missing evidence for Q${q.num}`);
    for (const ev of q.evidence) {
      assert.ok(ev.date && ev.sender && ev.text);
    }
  }

  // Shift has 4 crisp drift rows + 2-sentence trajectory
  assert.equal(report.shift.rows.length, 4);
  for (const row of report.shift.rows) {
    assert.ok(row.label && row.early && row.middle && row.latest && row.direction && row.takeaway);
  }
  assert.ok(report.shift.shiftSummary.length > 30);

  // Micro-patterns strongly evidenced (expect >= 6 on this rich archive)
  assert.ok(report.microPatterns.length >= 6 && report.microPatterns.length <= 8, `Got ${report.microPatterns.length}`);
  const ids = new Set(report.microPatterns.map((p) => p.id));
  assert.ok(ids.has('reply-speed-gap'));
  assert.ok(ids.has('effort-balance'));
  assert.ok(ids.has('repair-after-silence'));
  assert.ok(ids.has('double-text-instinct'));
  assert.ok(ids.has('callback-signature'));

  // Rituals (at least morning & late-night)
  assert.ok(report.rituals.length >= 2 && report.rituals.length <= 4);

  // Comeback captures the 4-day quiet stretch
  assert.ok(report.comeback);
  assert.ok(report.comeback.daysGap >= 4, `Expected >=4d gap, got ${report.comeback.daysGap}`);
  assert.equal(report.comeback.after.sender, 'Maya');

  // Keep/Stop/Ask has 3 tied items
  assert.equal(report.keepStopAsk.items.length, 3);
  assert.deepEqual(report.keepStopAsk.items.map((x) => x.tag), ["I'D KEEP", "I'D STOP", "I'D ASK"]);
});

test('Hinglish Mother-Son family chat avoids romantic assumptions and filters Hinglish fillers', () => {
  const { msgs, days } = buildHinglishFamilyChat();
  const report = buildDeepReport(msgs, days, { youName: 'Yash', partnerName: 'Mummy' });

  assert.equal(report.mode, 'family');
  const serialized = JSON.stringify(report).toLowerCase();
  for (const banned of ['romantic', 'lover', 'boyfriend', 'girlfriend', 'crush', 'date night', 'soulmate', 'intimate', 'affair', 'heartbreak', 'mixed signals']) {
    assert.ok(!serialized.includes(banned), `Found romantic/inappropriate assumption "${banned}" in family report`);
  }

  // Ensure common Hinglish fillers did not become the callback signature or Q3 topic pill
  const fillers = new Set(['haan', 'accha', 'acha', 'theek', 'thik', 'yaar', 'bhai', 'kya', 'nahi', 'nhi', 'bahut', 'bhot', 'mein', 'toh', 'aur', 'par']);
  const cb = report.microPatterns.find((p) => p.id === 'callback-signature');
  if (cb) {
    const wordMatch = /"([^"]+)"/.exec(cb.metric);
    assert.ok(wordMatch && !fillers.has(wordMatch[1].toLowerCase()), `Filler leaked into callback: ${cb.metric}`);
  }
  const q3 = report.bigQuestions.find((q) => q.num === '03');
  if (q3) {
    const pillMatch = /"([^"]+)"/.exec(q3.statPill);
    if (pillMatch) assert.ok(!fillers.has(pillMatch[1].toLowerCase()), `Filler leaked into Q3 topic: ${q3.statPill}`);
  }

  assert.equal(report.bigQuestions.length, 4);
  assert.ok(report.comeback && report.comeback.daysGap >= 3);
});

test('empty and tiny chats degrade honestly without crashing or hallucinating', () => {
  const empty = buildDeepReport([], []);
  assert.equal(empty.bigQuestions.length, 0);
  assert.equal(empty.shift.rows.length, 0);
  assert.equal(empty.microPatterns.length, 0);
  assert.equal(empty.rituals.length, 0);
  assert.equal(empty.comeback, null);
  assert.equal(empty.keepStopAsk.items.length, 0);

  const tiny = [
    mkMsg('2026-03-01', '10:00', 'A', 'Hey how is it going today?'),
    mkMsg('2026-03-01', '10:05', 'B', 'Doing well, just grabbing lunch.'),
    mkMsg('2026-03-01', '10:07', 'A', 'Nice, talk later!'),
  ];
  const tinyReport = buildDeepReport(tiny, [{ date: '2026-03-01', total: 3 }]);
  assert.match(tinyReport.confidenceNote, /Light sample/i);
  assert.equal(tinyReport.bigQuestions.length, 0);
  assert.equal(tinyReport.shift.rows.length, 0);
  assert.equal(tinyReport.comeback, null);
});

test('noise rejection strips URLs and blocks meta placeholders from quotes and words', () => {
  const { msgs, days } = buildRichEnglishChat();
  const report = buildDeepReport(msgs, days, { youName: 'Maya', partnerName: 'Arjun', mode: 'romantic' });
  const serialized = JSON.stringify(report);

  assert.ok(!/https?:\/\//i.test(serialized), 'URL leaked into report output');
  assert.ok(!/liked a message/i.test(serialized), '"Liked a message" leaked into report');
  assert.ok(!/sent an attachment/i.test(serialized), '"sent an attachment" leaked into report');
  assert.ok(!/instagram user/i.test(serialized), '"Instagram user" leaked into report');
  assert.ok(!/reacted .* to your message/i.test(serialized), 'reaction placeholder leaked into report');
  assert.ok(!/secret-url-should-vanish/i.test(serialized), 'URL path leaked into report');
  // The clean text beside a stripped URL IS allowed to remain, without the URL
  assert.ok(!/youtu\.be/i.test(serialized), 'Short URL leaked into report');
});

test('work and solo modes use crisp non-romantic tags', () => {
  const workMsgs = Array.from({ length: 40 }, (_, i) => {
    const day = addDays('2026-04-01', Math.floor(i / 4));
    const hr = 9 + (i % 4) * 2;
    return mkMsg(day, `${String(hr).padStart(2, '0')}:10`, i % 2 ? 'Priya' : 'Dev',
      i % 2
        ? `Can you review the deployment PR for sprint ${Math.floor(i / 4)} before standup?`
        : `Deployed the patch and updated the repo notes; deadline looks clear for tomorrow.`);
  });
  const workReport = buildDeepReport(workMsgs, [], { youName: 'Dev', partnerName: 'Priya', mode: 'work' });
  assert.equal(workReport.mode, 'work');
  assert.deepEqual(workReport.keepStopAsk.items.map((x) => x.tag), ['KEEP', 'ADJUST', 'CHECK']);

  const soloMsgs = Array.from({ length: 30 }, (_, i) => {
    const day = addDays('2026-05-01', Math.floor(i / 3));
    return mkMsg(day, i % 3 === 2 ? '23:30' : '10:00', 'Yash', `Journal note ${i}: working on the portfolio design and keeping momentum steady.`);
  });
  const soloReport = buildDeepReport(soloMsgs, [], { youName: 'Yash', mode: 'solo' });
  assert.equal(soloReport.mode, 'solo');
  assert.deepEqual(soloReport.keepStopAsk.items.map((x) => x.tag), ['KEEP', 'ADJUST', 'CHECK']);
});

test('50,000-message archive completes well under 1.5s', () => {
  const count = 50000;
  const msgs = new Array(count);
  const startMs = Date.UTC(2025, 0, 1, 9, 0);
  const pool = [
    'Just finished class and grabbing chai near the station, what about you?',
    'Same here, heading home in twenty minutes and making dinner.',
    'Wait did you see the exam schedule update they posted earlier today?',
    'Yeah looks rough, let us revise chapter four together tonight around ten.',
    'Sorry I missed your call earlier, battery died on the metro ride.',
    'All good, text me once you reach home safely and get some rest.',
    'Haha that movie scene still cracks me up every single time.',
    'ok',
    'https://instagram.com/reel/xyz987',
    'Liked a message',
  ];
  for (let i = 0; i < count; i++) {
    const ts = startMs + i * 300000; // 5m apart (~173 days)
    const dt = new Date(ts);
    const date = dt.toISOString().slice(0, 10);
    const hour = dt.getUTCHours();
    const min = dt.getUTCMinutes();
    msgs[i] = {
      date,
      time: `${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}`,
      hour,
      ts,
      sender: i % 3 === 0 ? 'Kabir' : 'Naina',
      text: pool[i % pool.length],
    };
  }

  const t0 = performance.now();
  const report = buildDeepReport(msgs, [], { youName: 'Kabir', partnerName: 'Naina' });
  const elapsedMs = performance.now() - t0;
  console.log(`50k benchmark: ${elapsedMs.toFixed(1)} ms`);

  assert.ok(elapsedMs < 1500, `50k run too slow: ${elapsedMs.toFixed(1)}ms`);
  assert.equal(report.bigQuestions.length, 4);
  assert.equal(report.shift.rows.length, 4);
  assert.ok(report.microPatterns.length >= 4);
  assert.ok(report.rituals.length >= 2);
});
