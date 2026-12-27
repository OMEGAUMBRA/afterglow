import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMirrorEvidencePacket,
  buildLocalMirrorReport,
  buildMirrorAiPrompt,
  verifyMirrorReportQuotes,
  parsePastedMirrorReport,
} from '../src/mirror-report.js';

function makeLongChat(count = 150) {
  const msgs = [];
  const startMs = Date.UTC(2026, 0, 1, 9, 0);
  for (let i = 0; i < count; i++) {
    const dayOffset = Math.floor(i / 4);
    const ts = startMs + dayOffset * 86400000 + (i % 4) * 3600000 * 3;
    const d = new Date(ts);
    const date = d.toISOString().slice(0, 10);
    const hh = String(d.getUTCHours()).padStart(2, '0');
    const mm = String(d.getUTCMinutes()).padStart(2, '0');
    const sender = i % 3 === 0 ? 'Sam' : 'Alex';
    const text = i === 10
      ? 'https://instagram.com/reel/abc123'
      : i === 20
        ? 'Check this https://youtu.be/xyz789 amazing song though'
        : i < 50
          ? `Early period note number ${i}: I am glad we started talking about the trip plans?`
          : i < 100
            ? `Middle stretch check-in ${i}: honestly I felt frustrated when plans kept shifting.`
            : `Late stretch note ${i}: sorry for the slow reply, I miss talking like this!`;
    msgs.push({ date, time: `${hh}:${mm}`, hour: d.getUTCHours(), ts, sender, text });
  }
  const byDate = new Map();
  for (const m of msgs) {
    if (!byDate.has(m.date)) byDate.set(m.date, { date: m.date, total: 0, score: 6.5, tone_tag: 'Steady check-in' });
    byDate.get(m.date).total++;
  }
  const days = [...byDate.values()];
  if (days[5]) { days[5].score = 9.2; days[5].tone_tag = 'Peak warmth'; }
  if (days[18]) { days[18].score = 3.8; days[18].tone_tag = 'Rough patch'; }
  return { msgs, days, meta: { youName: 'Alex', partnerName: 'Sam', mode: 'romantic', startDate: days[0].date, endDate: days[days.length - 1].date, dayCount: days.length, messageCount: msgs.length } };
}

test('buildMirrorEvidencePacket stratifies across full timeline, strips URLs, and includes extraContext', () => {
  const { msgs, days, meta } = makeLongChat(150);
  const packet = buildMirrorEvidencePacket(msgs, days, { ...meta, reportFocus: 'repair', reportLang: 'English' }, 'We talked on calls every Sunday.');

  assert.equal(packet.mode, 'romantic');
  assert.equal(packet.reportFocus, 'repair');
  assert.equal(packet.reportLang, 'English');
  assert.equal(packet.extraContext, 'We talked on calls every Sunday.');
  assert.ok(packet.excerpts.early.length > 0, 'early excerpts present');
  assert.ok(packet.excerpts.middle.length > 0, 'middle excerpts present');
  assert.ok(packet.excerpts.late.length > 0, 'late excerpts present');

  const allText = [...packet.excerpts.early, ...packet.excerpts.middle, ...packet.excerpts.late].map((e) => e.text).join(' ');
  assert.ok(!/https?:\/\//i.test(allText), 'URLs stripped from excerpts');
  assert.ok(packet.excerpts.early[0].date < packet.excerpts.middle[0].date, 'early precedes middle');
  assert.ok(packet.excerpts.middle[0].date < packet.excerpts.late[0].date, 'middle precedes late');
  assert.ok(packet.stats.share.you.pct + packet.stats.share.partner.pct === 100);
  assert.ok(packet.stats.longestStreak >= 1);
  assert.ok(packet.topWords.length > 0);
});

test('buildLocalMirrorReport populates all sections and stays non-sycophantic', () => {
  const { msgs, days, meta } = makeLongChat(150);
  const report = buildLocalMirrorReport(msgs, days, meta, 'We met up in person twice.');

  assert.equal(report.source, 'local');
  assert.equal(report.extraContextUsed, true);
  assert.ok(report.headline.length > 10);
  assert.ok(report.verdict_line.length > 10);
  assert.ok(report.voice_notes.mirror && report.voice_notes.warmth && report.voice_notes.coach);
  assert.ok(report.dynamic.length > 20);
  assert.ok(report.your_half?.strength, 'your_half has real strength');
  assert.ok(report.your_half?.blind_spot, 'your_half has honest blind spot');
  assert.ok(report.their_half?.strength && report.their_half?.blind_spot);
  assert.ok(report.turning_point?.date);
  assert.ok(report.green_flags.length >= 2);
  assert.ok(report.watch_outs.length >= 2);
  assert.ok(report.receipts.length >= 3);
  assert.ok(report.receipts.every((r) => r.verified === true));
  assert.match(report.unspoken, /observable|don't show up/i);
  assert.equal(report.next_moves.length, 3);
});

test('buildLocalMirrorReport respects family, friends, work, and solo modes without romantic drift', () => {
  const familyMsgs = [
    { date: '2026-02-01', time: '09:00', hour: 9, sender: 'Alex', text: 'Morning Maa, reached college safely.' },
    { date: '2026-02-01', time: '09:05', hour: 9, sender: 'Mom', text: 'Good beta, khana khaya kya?' },
    { date: '2026-02-02', time: '20:10', hour: 20, sender: 'Mom', text: 'Take care and call me after dinner.' },
    { date: '2026-02-02', time: '20:18', hour: 20, sender: 'Alex', text: 'Will call you at 9, thanks Maa!' },
    { date: '2026-02-03', time: '10:00', hour: 10, sender: 'Alex', text: 'Sent the electricity bill receipt.' },
    { date: '2026-02-03', time: '10:04', hour: 10, sender: 'Mom', text: 'Received, thank you.' },
  ];
  const fam = buildLocalMirrorReport(familyMsgs, [], { youName: 'Alex', partnerName: 'Mom', mode: 'family' });
  const famBlob = JSON.stringify(fam).toLowerCase();
  assert.equal(fam.mode, 'family');
  assert.equal(fam.isSolo, false);
  assert.ok(!/\b(situationship|flirt|dating|romance|romantic|crush|partner)\b/.test(famBlob), 'family report avoids romantic terminology');

  const workMsgs = familyMsgs.map((m) => ({ ...m, sender: m.sender === 'Mom' ? 'Priya' : 'Alex', text: m.text.replace('Maa', 'Priya').replace('beta, khana khaya kya?', 'pushed the PR for review today?') }));
  const work = buildLocalMirrorReport(workMsgs, [], { youName: 'Alex', partnerName: 'Priya', mode: 'work' });
  assert.equal(work.mode, 'work');
  assert.ok(work.next_moves.length === 3);

  const friends = buildLocalMirrorReport(workMsgs, [], { youName: 'Alex', partnerName: 'Priya', mode: 'friends' });
  assert.equal(friends.mode, 'friends');

  const soloMsgs = familyMsgs.map((m) => ({ ...m, sender: 'Alex' }));
  const solo = buildLocalMirrorReport(soloMsgs, [], { youName: 'Alex', partnerName: 'Alex', mode: 'solo' });
  assert.equal(solo.mode, 'solo');
  assert.equal(solo.isSolo, true);
  assert.equal(solo.their_half, null);
  assert.ok(solo.your_half?.blind_spot);
});

test('verifyMirrorReportQuotes keeps real quotes (normalized) and drops fabricated quotes', () => {
  const messages = [
    { date: '2026-03-01', time: '12:00', sender: 'Alex', text: 'I am sorry I forgot to call you last night' },
    { date: '2026-03-02', time: '14:15', sender: 'Sam', text: 'Honestly, it felt weirdly quiet after dinner.' },
  ];
  const draft = {
    headline: 'Test report',
    receipts: [
      { date: '2026-03-01', sender: 'Alex', quote: '“i am   sorry I forgot to call you last night”', note: 'Smart quotes + extra spaces' },
      { date: '2026-03-02', sender: 'Sam', quote: 'You are my soulmate forever and ever', note: 'Fabricated quote' },
    ],
    turning_point: { date: '2026-03-02', label: 'Shift', sender: 'Sam', quote: 'This never happened in the chat log at all', note: 'Fake quote' },
    green_flags: [{ point: 'Owns mistakes', date: '2026-03-01', sender: 'Alex', quote: 'I am sorry I forgot to call you last night' }],
    watch_outs: [{ point: 'Silence', date: '2026-03-02', sender: 'Sam', quote: 'Completely invented line about leaving' }],
  };
  const verified = verifyMirrorReportQuotes(draft, messages);
  assert.equal(verified.quoteAudit.total, 2);
  assert.equal(verified.quoteAudit.verified, 1);
  assert.equal(verified.quoteAudit.dropped, 1);
  assert.equal(verified.receipts.length, 1);
  assert.equal(verified.receipts[0].verified, true);
  assert.equal(verified.turning_point.quote, '');
  assert.equal(verified.turning_point.verified, false);
  assert.equal(verified.green_flags[0].verified, true);
  assert.equal(verified.watch_outs[0].quote, '');
  assert.equal(verified.watch_outs[0].verified, false);
});

test('parsePastedMirrorReport handles fenced JSON, verifies quotes, and rejects invalid payloads', () => {
  const messages = [
    { date: '2026-04-01', time: '18:00', sender: 'Alex', text: 'Thanks for waiting outside the station today' },
  ];
  const fenced = 'Here you go!\n```json\n' + JSON.stringify({
    headline: 'Two clocks, one good habit',
    verdict_line: 'Uneven openers, solid repair.',
    voice_notes: { mirror: 'Plain truth.', warmth: 'Kind lens.', coach: 'Do this next.' },
    dynamic: 'Steady back and forth across the month.',
    your_half: { summary: 'You show up.', strength: 'Reliable', blind_spot: 'Impatient' },
    their_half: { summary: 'They listen.', strength: 'Calm', blind_spot: 'Slow to start' },
    receipts: [
      { date: '2026-04-01', sender: 'Alex', quote: 'Thanks for waiting outside the station today', note: 'Real line' },
      { date: '2026-04-02', sender: 'Alex', quote: 'Hallucinated promise nobody ever wrote', note: 'Fake line' },
    ],
    unspoken: 'Observation only: short pauses.',
    next_moves: ['Ask directly', 'Keep calls short', 'Check in early'],
  }) + '\n```';

  const parsed = parsePastedMirrorReport(fenced, messages, { mode: 'friends' });
  assert.equal(parsed.source, 'pasted');
  assert.equal(parsed.headline, 'Two clocks, one good habit');
  assert.equal(parsed.quoteAudit.verified, 1);
  assert.equal(parsed.quoteAudit.dropped, 1);

  assert.throws(() => parsePastedMirrorReport('not json at all', messages), /JSON/i);
  assert.throws(() => parsePastedMirrorReport('{"foo":"bar"}', messages), /missing expected Mirror Report fields/i);
  assert.throws(() => parsePastedMirrorReport('[1, 2, 3]', messages), /must be an object/i);
});

test('buildMirrorAiPrompt differs distinctly across voices and enforces Hinglish + anti-hallucination rules', () => {
  const { msgs, days, meta } = makeLongChat(40);
  const packet = buildMirrorEvidencePacket(msgs, days, meta);
  const pMirror = buildMirrorAiPrompt(packet, 'mirror');
  const pWarmth = buildMirrorAiPrompt(packet, 'warmth');
  const pCoach = buildMirrorAiPrompt(packet, 'coach');

  assert.notEqual(pMirror, pWarmth);
  assert.notEqual(pWarmth, pCoach);
  assert.notEqual(pMirror, pCoach);

  assert.match(pMirror, /unfiltered observer/i);
  assert.match(pWarmth, /steady warmth/i);
  assert.match(pCoach, /action & growth playbook/i);

  for (const p of [pMirror, pWarmth, pCoach]) {
    assert.match(p, /Hinglish/i);
    assert.match(p, /NEVER hallucinate/i);
    assert.match(p, /Seen, not diagnosed\. Hopeful, not flattered\./);
    assert.match(p, /your_half/);
  }
});
