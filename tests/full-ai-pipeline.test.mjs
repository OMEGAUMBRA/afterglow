import test from 'node:test';
import assert from 'node:assert/strict';

import {
  extractJson,
  applyAiDayReadings,
  generateAfterglowAI,
  generateUnifiedInsightsAI,
  generateEditorialReportAI,
  runPrompt,
} from '../src/ai-engine.js';
import { verifyMirrorReportQuotes, buildLocalMirrorReport } from '../src/mirror-report.js';
import worker from '../worker/worker.js';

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

test('generateEditorialReportAI runs Architect + per-chapter calls with perspective lock, side characters, and resume', async () => {
  const msgs = [
    { date: '2026-03-01', time: '22:10', sender: 'Riya', text: 'hey are you actually awake right now or pretending again' },
    { date: '2026-03-01', time: '22:11', sender: 'Riya', text: 'you told me about your cousin Kabir bhaiya earlier' },
    { date: '2026-03-01', time: '22:12', sender: 'Arjun', text: 'still awake, Kabir bhaiya just called me about the exam' },
    { date: '2026-03-01', time: '22:13', sender: 'Riya', text: 'sure sure, you never miss an excuse to stay up' },
    { date: '2026-03-10', time: '23:30', sender: 'Riya', text: 'promise me you will be honest about your schedule' },
    { date: '2026-03-10', time: '23:32', sender: 'Arjun', text: 'I promise yaar, Kabir bhaiya even laughed at me today' },
    { date: '2026-03-10', time: '23:33', sender: 'Riya', text: 'okay fair enough I trust you a little more now' },
    { date: '2026-03-20', time: '00:15', sender: 'Riya', text: 'honestly you disappear right when things get serious' },
    { date: '2026-03-20', time: '00:18', sender: 'Arjun', text: 'I hate when you say that, I am literally right here' },
    { date: '2026-03-20', time: '00:19', sender: 'Riya', text: 'khana khaya kya at least today?' },
  ];
  const days = [
    { date: '2026-03-01', total: 4 },
    { date: '2026-03-10', total: 3 },
    { date: '2026-03-20', total: 3 },
  ];
  const prompts = [];
  const origFetch = globalThis.fetch;
  let failCh2Once = true;

  try {
    globalThis.fetch = async (_url, opts) => {
      const body = JSON.parse(opts.body);
      prompts.push(body.prompt);
      if (body.prompt.includes('CAST & PRONOUNS sheet')) {
        return new Response(JSON.stringify({
          text: JSON.stringify({
            you: { pronouns: 'he/him', real_name: 'Arjun', why: 'Kabir bhaiya called me' },
            partner: { pronouns: 'she/her', real_name: 'Riya', why: 'female name' },
            side_people: [{ name: 'Kabir bhaiya', relation: 'cousin', role: 'called Arjun about the exam' }],
          }),
        }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      if (body.prompt.includes('STAGE 1')) {
        return new Response(JSON.stringify({
          text: JSON.stringify({
            title: 'Two Timezones and a Quiet Promise',
            tagline: 'Reading the late nights, the excuses, and the real care underneath.',
            intro_blocks: [
              { type: 'p', text: 'You kept insisting you had everything figured out even when the timestamps gave you away.' },
              {
                type: 'bubbles',
                items: [
                  { sender: 'Riya', text: 'hey are you actually awake right now or pretending again', isYou: false },
                  { sender: 'Arjun', text: 'this quote was totally invented and must be dropped', isYou: true },
                ],
              },
            ],
            outline: [
              { emoji: '🕰️', title: 'The Midnight Alibi', thesis: 'How late-night excuses turned into a running joke', time_focus: 'early', keywords: ['Kabir', 'awake'], beats: ['setup', 'joke', 'shift'] },
              { emoji: '🤝', title: 'Trust on a Budget', thesis: 'The push and pull between promises and disappearing acts', time_focus: 'late', keywords: ['promise', 'disappear'], beats: ['promise', 'silence', 'care'] },
            ],
          }),
        }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      if (body.prompt.includes('CHAPTER 2') && failCh2Once) {
        failCh2Once = false;
        return new Response(JSON.stringify({ error: 'daily cap reached', code: 'RATE_LIMIT_DAILY', retryable: false }), {
          status: 429,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({
        text: JSON.stringify({
          summary: 'Unpacked the running joke and trust cycle cleanly.',
          blocks: [
            { type: 'p', text: 'You leaned into the late-night routine like it was harmless, **until it became the whole rhythm between you two.** '.repeat(12) },
            { type: 'bubbles', items: [{ sender: 'Riya', text: 'khana khaya kya at least today?', isYou: false }] },
          ],
        }),
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    };

    const meta = { youName: 'Arjun', partnerName: 'Riya', modeOverride: 'friends', readerPerspectiveConfirmed: true };
    const partial = await generateEditorialReportAI(msgs, days, meta, {
      engine: 'worker',
      workerUrl: 'https://afterglow-ai-worker.afterglow-web.workers.dev',
    });

    assert.equal(partial.readerYou, 'Arjun');
    assert.equal(partial.readerPartner, 'Riya');
    assert.equal(partial.chapters.length, 1);
    assert.equal(partial.incomplete, true);
    assert.match(prompts[0], /CAST & PRONOUNS sheet/);
    assert.match(prompts[0], /Kabir bhaiya/);
    assert.match(prompts[1], /VERIFIED CAST & PRONOUNS/);
    assert.match(prompts[1], /he\/him/);
    assert.match(prompts[1], /she\/her/);
    assert.match(prompts[1], /The person reading this report is "Arjun"/);
    assert.match(prompts[1], /Kabir bhaiya \(cousin\)/);
    assert.equal(partial.intro_blocks[1].items.length, 1);
    assert.equal(partial.intro_blocks[1].items[0].text, 'hey are you actually awake right now or pretending again');

    const completed = await generateEditorialReportAI(msgs, days, meta, {
      engine: 'worker',
      workerUrl: 'https://afterglow-ai-worker.afterglow-web.workers.dev',
      resumeFrom: partial,
    });
    assert.equal(completed.chapters.length, 2);
    assert.equal(completed.incomplete, false);
    assert.equal(completed.chapters[1].title, 'Trust on a Budget');
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('worker falls back across Gemini models on 503 and ignores thought parts', async () => {
  const origFetch = globalThis.fetch;
  const calledUrls = [];
  try {
    globalThis.fetch = async (url) => {
      calledUrls.push(String(url));
      if (calledUrls.length === 1) {
        return new Response(JSON.stringify({ error: { status: 'UNAVAILABLE' } }), { status: 503 });
      }
      return new Response(JSON.stringify({
        candidates: [{
          content: {
            parts: [
              { thought: true, text: 'internal reasoning' },
              { text: '{"ok":true}' },
            ],
          },
        }],
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    };
    const res = await worker.fetch(new Request('https://w.example/', {
      method: 'POST',
      headers: { Origin: 'https://omegaumbra.github.io', 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: 'Return {"ok":true}', jsonMode: true }),
    }), {
      ALLOWED_ORIGINS: 'https://omegaumbra.github.io',
      GEMINI_API_KEY: 'test-key-placeholder',
      GEMINI_MODEL: 'gemini-3.5-flash-lite',
      GEMINI_FALLBACK_MODELS: 'gemini-3.1-flash-lite',
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.text, '{"ok":true}');
    assert.equal(body.model, 'gemini-3.1-flash-lite');
    assert.match(calledUrls[0], /gemini-3\.5-flash-lite/);
    assert.match(calledUrls[1], /gemini-3\.1-flash-lite/);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('auto cascade suppresses downloadable Chrome Nano noise and generateAfterglowAI splits failing batches', async () => {
  const origFetch = globalThis.fetch;
  const origLM = globalThis.LanguageModel;
  try {
    globalThis.LanguageModel = { availability: async () => 'downloadable' };
    globalThis.fetch = async () => new Response(JSON.stringify({ error: 'Worker busy', code: 'UPSTREAM_UNAVAILABLE' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    });
    await assert.rejects(
      () => runPrompt('hi', { engine: 'auto', workerUrl: 'https://afterglow-ai-worker.afterglow-web.workers.dev' }),
      (err) => !/downloadable/i.test(err.message) && /busy|503|unavailable/i.test(err.message),
    );

    const skel = {
      meta: { youName: 'Yash', partnerName: 'Samah', dayCount: 2 },
      arc: { summary: 'Already written' },
      days: [
        { date: '2026-12-10', total: 4, tone_tag: 'old1', aiEnriched: false },
        { date: '2026-12-11', total: 4, tone_tag: 'old2', aiEnriched: false },
      ],
    };
    const msgs = [
      { date: '2026-12-10', time: '12:00', sender: 'Yash', text: 'hey how did the exam go today' },
      { date: '2026-12-11', time: '12:05', sender: 'Samah', text: 'it went pretty well actually thank you' },
    ];
    globalThis.fetch = async (_url, opts) => {
      const { prompt } = JSON.parse(opts.body);
      // Fail combined 2-day batch and day 2, succeed on day 1 alone
      if (prompt.includes('2026-12-11')) {
        return new Response(JSON.stringify({ error: 'overloaded', code: 'UPSTREAM_UNAVAILABLE' }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({
        text: JSON.stringify([{
          date: '2026-12-10',
          score: 7.5,
          tone_tag: 'Exam check-in',
          you_text: 'Checked in right after the exam.',
          partner_text: 'Calm day overall.',
          reading: 'A short warm check-in.',
          takeaways: ['Checked in'],
          topics: ['exams'],
        }]),
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    };
    const out = await generateAfterglowAI(skel, {
      engine: 'worker',
      workerUrl: 'https://afterglow-ai-worker.afterglow-web.workers.dev',
      messages: msgs,
      batchSize: 2,
    });
    assert.equal(out.completedDays, 1);
    assert.equal(out.failedDays, 1);
    assert.equal(out.incomplete, true);
    assert.equal(skel.days[0].aiEnriched, true);
    assert.equal(skel.days[0].tone_tag, 'Exam check-in');
  } finally {
    globalThis.fetch = origFetch;
    if (origLM === undefined) delete globalThis.LanguageModel;
    else globalThis.LanguageModel = origLM;
  }
});
