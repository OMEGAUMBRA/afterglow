import test from 'node:test';
import assert from 'node:assert/strict';
import { isJunkFramedQuote, pickFramedLinesLocal, generateFramedLinesAI } from '../src/ai-engine.js';

test('isJunkFramedQuote rejects Meta AI bot prompts, filler lists, and vague fragments', () => {
  assert.equal(isJunkFramedQuote('Sorry for whatever i might do'), true);
  assert.equal(isJunkFramedQuote('Domestic girlfriend Rascal does not dream of bunny girl senpai Season 1 And um um um um um there are so many'), true);
  assert.equal(isJunkFramedQuote('@Meta AI give me suggestions of what I shall ask her?'), true);
  assert.equal(isJunkFramedQuote('https://example.com/some-random-link-here'), true);
  assert.equal(isJunkFramedQuote('ok sure fine'), true);
  assert.equal(isJunkFramedQuote('I still remember how safe it felt talking to you that night'), false);
});

test('pickFramedLinesLocal rejects junk and selects meaningful quotes across distinct days with context', () => {
  const msgs = [
    { date: '2026-03-10', time: '01:10', sender: 'Aryan', text: '@Meta AI give me suggestions of what I shall ask her?' },
    { date: '2026-03-12', time: '14:48', sender: 'Aryan', text: 'Domestic girlfriend Rascal does not dream of bunny girl senpai Season 1 And um um um um um there are so many' },
    { date: '2026-03-15', time: '23:20', sender: 'Sam', text: 'Are you actually going to disappear again tomorrow?' },
    { date: '2026-03-15', time: '23:21', sender: 'Aryan', text: 'I promise I am not disappearing, I just got scared of ruining this' },
    { date: '2026-03-18', time: '02:05', sender: 'Sam', text: 'You always know how to make me laugh even when my whole day went wrong' },
    { date: '2026-03-22', time: '03:23', sender: 'Aryan', text: 'Sorry for whatever i might do' },
    { date: '2026-03-24', time: '00:40', sender: 'Aryan', text: 'Honestly I just miss the version of us that talked without overthinking everything' },
  ];
  const picks = pickFramedLinesLocal(msgs, { youName: 'Aryan', partnerName: 'Sam' }, 3);
  assert.equal(picks.length, 3);
  for (const p of picks) {
    assert.ok(!/@Meta AI/i.test(p.text));
    assert.ok(!/um um/i.test(p.text));
    assert.ok(!/Sorry for whatever/i.test(p.text));
  }
  assert.equal(new Set(picks.map((p) => p.date)).size, 3);
  assert.ok(picks.some((p) => p.why.includes('In reply to Sam')));
});

test('generateFramedLinesAI sends context to deep tier and returns verified verbatim lines with why notes', async () => {
  const captured = [];
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (_url, init) => {
    captured.push(JSON.parse(init.body));
    return new Response(JSON.stringify({
      text: JSON.stringify({
        lines: [
          { id: 1, why: 'Said right after she worried he would pull away again.' },
          { id: 2, why: 'First honest moment admitting she felt comforted.' },
          { id: 3, why: 'Summing up how much the vibe had shifted.' },
        ],
      }),
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  const msgs = [
    { date: '2026-03-15', time: '23:20', sender: 'Sam', text: 'Are you actually going to disappear again tomorrow?' },
    { date: '2026-03-15', time: '23:21', sender: 'Aryan', text: 'I promise I am not disappearing, I just got scared of ruining this' },
    { date: '2026-03-18', time: '02:05', sender: 'Sam', text: 'You always know how to make me laugh even when my whole day went wrong' },
    { date: '2026-03-24', time: '00:40', sender: 'Aryan', text: 'Honestly I just miss the version of us that talked without overthinking everything' },
  ];
  try {
    const out = await generateFramedLinesAI(msgs, [], { youName: 'Aryan', partnerName: 'Sam', mode: 'romantic' }, {
      engine: 'worker',
      workerUrl: 'https://afterglow-ai-worker.afterglow-web.workers.dev',
    });
    assert.equal(captured.length, 1);
    assert.equal(captured[0].tier, 'deep');
    assert.equal(out.length, 3);
    assert.equal(out[0].aiCurated, true);
    assert.ok(out[0].why.length > 10);
    assert.ok(!/@Meta AI/i.test(out[0].text));
  } finally {
    globalThis.fetch = origFetch;
  }
});
