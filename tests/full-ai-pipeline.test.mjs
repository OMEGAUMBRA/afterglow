import test from 'node:test';
import assert from 'node:assert/strict';

import {
  extractJson,
  applyAiDayReadings,
  generateAfterglowAI,
  generateUnifiedInsightsAI,
  runPrompt,
} from '../src/ai-engine.js';
import { verifyMirrorReportQuotes, buildLocalMirrorReport } from '../src/mirror-report.js';

test('extractJson strips fences, prose, BOM, and repairs truncated JSON', () => {
  const fenced = '\uFEFFSure! Here it is:\n```json\n{"headline":"Warm check-ins","items":["a","b",],}\n```\nHope that helps!';
  assert.deepEqual(extractJson(fenced), { headline: 'Warm check-ins', items: ['a', 'b'] });

  const truncatedObj = '{"headline":"Still going","nested":{"a":1,"b":"hello world';
  const repaired = extractJson(truncatedObj);
  assert.equal(repaired.headline, 'Still going');
  assert.equal(repaired.nested.a, 1);

  const truncatedArr = '[{"date":"2026-12-10","score":8},{"date":"2026-12-11","score":';
  const arr = extractJson(truncatedArr);
  assert.ok(Array.isArray(arr) && arr.length >= 1);
  assert.equal(arr[0].date, '2026-12-10');

  assert.throws(() => extractJson('not json at all'));
});

test('applyAiDayReadings sets aiEnriched, clamps score, and filters Hinglish helper topics', () => {
  const skel = {
    days: [
      { date: '2026-12-10', score: 5, tone_tag: 'old', you_text: '', partner_text: '', reading: '', topics: [], takeaways: [] },
      { date: '2026-12-11', score: 5, tone_tag: 'old2', you_text: '', partner_text: '', reading: '', topics: [], takeaways: [] },
    ],
  };
  const updated = applyAiDayReadings(skel, [
    {
      date: '2026-12-10',
      score: 14.2,
      headline: 'Morning code and exam luck',
      you_text: 'You replied warmly with "ok mummy bhej denge".',
      partner_text: 'Mummy wished you luck with "acche se exam dena beta".',
      reading: 'A grounded morning check-in full of quiet care.',
      takeaways: ['Exam encouragement', 'Quick practical ping'],
      topics: ['dena', 'bhej', 'exam prep', 'https://example.com', 'hostel life'],
    },
    { date: '2026-12-11', score: -2, tone_tag: 'Quiet pause', reading: 'Brief day.' },
  ]);
  assert.equal(updated, 2);
  assert.equal(skel.days[0].aiEnriched, true);
  assert.equal(skel.days[0].score, 10);
  assert.equal(skel.days[0].tone_tag, 'Morning code and exam luck');
  assert.ok(!skel.days[0].topics.includes('dena'));
  assert.ok(!skel.days[0].topics.includes('bhej'));
  assert.ok(skel.days[0].topics.includes('exam prep'));
  assert.equal(skel.days[1].score, 0);
});

test('verifyMirrorReportQuotes keeps real English/Hinglish quotes and drops hallucinations', () => {
  const msgs = [
    { date: '2026-12-10', time: '09:40', sender: 'Mummy', text: 'morning me 10 baje k aaspas code bhej dena beta' },
    { date: '2026-12-10', time: '10:04', sender: 'Mummy', text: 'acche se exam dena beta' },
    { date: '2026-12-12', time: '21:15', sender: 'Mummy', text: 'khana khaya kya' },
  ];
  const report = {
    source: 'ai',
    headline: 'Motherly check-ins',
    receipts: [
      { label: 'Exam luck', quote: 'acche se exam dena beta', date: '2026-12-10', sender: 'Mummy' },
      { label: 'Fabricated', quote: 'let us fly to mars tomorrow morning', date: '2026-12-10', sender: 'Mummy' },
    ],
    green_flags: [
      { point: 'Warm daily care', quote: 'khana khaya kya', date: '2026-12-12', sender: 'Mummy' },
      { point: 'Made up quote', quote: 'never existed in the archive at all', date: '2026-12-12', sender: 'Mummy' },
    ],
    watch_outs: [],
  };
  const checked = verifyMirrorReportQuotes(report, msgs);
  assert.equal(checked.receipts.length, 1);
  assert.equal(checked.receipts[0].quote, 'acche se exam dena beta');
  assert.equal(checked.quoteAudit.verified >= 1, true);
  assert.equal(checked.quoteAudit.dropped >= 1, true);
  assert.equal(checked.green_flags[0].verified, true);
  assert.equal(checked.green_flags[1].verified, false);
  assert.equal(checked.green_flags[1].quote, '');
});

test('empty chats and transient 429/503 errors fail cleanly without crashing', async () => {
  const emptyMirror = buildLocalMirrorReport([], []);
  assert.ok(emptyMirror && typeof emptyMirror.headline === 'string');

  const emptyUnified = await generateUnifiedInsightsAI([], [], { youName: 'A', partnerName: 'B' }, { engine: 'auto', workerUrl: 'https://afterglow-ai-worker.afterglow-web.workers.dev' });
  assert.equal(emptyUnified, null);

  const origFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response(JSON.stringify({ error: 'busy', code: 'UPSTREAM_UNAVAILABLE', retryable: true }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    });
    await assert.rejects(
      () => runPrompt('hi', { engine: 'worker', workerUrl: 'https://afterglow-ai-worker.afterglow-web.workers.dev' }),
      /busy|503|unavailable/i,
    );

    const skel = { meta: { youName: 'Yash', partnerName: 'Mummy', dayCount: 1 }, days: [{ date: '2026-12-10', total: 0, tone_tag: 'Media', aiEnriched: false }] };
    await generateAfterglowAI(skel, {
      engine: 'worker',
      workerUrl: 'https://afterglow-ai-worker.afterglow-web.workers.dev',
      messages: [{ date: '2026-12-10', sender: 'Mummy', isMediaOnly: true, text: '' }],
    });
    assert.equal(skel.days[0].mediaOnlyDay, true);
    assert.equal(skel.days[0].aiEnriched, true);
  } finally {
    globalThis.fetch = origFetch;
  }
});
