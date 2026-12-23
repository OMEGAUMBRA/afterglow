import test from 'node:test';
import assert from 'node:assert/strict';
import { runLocalReadings } from '../src/local-reading-runner.js';

const days = [{ date: '2026-04-03' }, { date: '2026-04-04' }];
const messages = [
  { date: days[0].date, time: '14:00', sender: 'Alex', text: 'Have you watched Spirited Away?' },
  { date: days[0].date, time: '14:02', sender: 'Mira', text: 'Spirited Away is my favorite film.' },
  { date: days[1].date, time: '15:00', sender: 'Alex', text: 'The garden looks lovely today.' },
  { date: days[1].date, time: '15:02', sender: 'Mira', text: 'The garden flowers look lovely.' }
];

test('bounded scene generation saves grounded text and disposes once', async () => {
  let calls = 0, disposed = 0;
  const saved = [], progress = [];
  const result = await runLocalReadings({
    days: days.slice(0, 1), messages, youName: 'Alex', partnerName: 'Mira', provider: 'chrome',
    createModel: async () => ({
      generate: async () => { calls++; return 'Alex asked about Spirited Away and Mira called it a favorite film.'; },
      dispose: async () => { disposed++; }
    }),
    onDay: day => saved.push(day), onProgress: p => progress.push(p)
  });
  assert.deepEqual(result, { accepted: 1, skipped: 0 });
  assert.ok(calls >= 1 && calls <= 3);
  assert.equal(disposed, 1);
  assert.equal(saved[0].synthesis.source, 'local-model');
  assert.equal(days[0].synthesis, undefined);
  assert.equal(progress.at(-1).phase, 'complete');
});

test('invalid output preserves existing readings', async () => {
  let disposed = 0;
  const result = await runLocalReadings({
    days: [{ ...days[0], synthesis: { source: 'local-rules' } }],
    messages, youName: 'Alex', partnerName: 'Mira',
    createModel: async () => ({ generate: async () => '{}', dispose: () => { disposed++; } }),
    onDay: () => assert.fail('Invalid output must not be saved')
  });
  assert.deepEqual(result, { accepted: 0, skipped: 1 });
  assert.equal(disposed, 1);
});

test('cancellation releases the model and preserves already accepted days', async () => {
  const controller = new AbortController();
  let disposed = 0, saved = 0;
  await assert.rejects(runLocalReadings({
    days, messages, youName: 'Alex', partnerName: 'Mira', signal: controller.signal,
    createModel: async () => ({ generate: async () => 'Alex asked about Spirited Away and Mira called it a favorite film.', dispose: () => { disposed++; } }),
    onDay: () => { saved++; controller.abort(); }
  }), { name: 'AbortError' });
  assert.equal(saved, 1);
  assert.equal(disposed, 1);
});

test('generation errors release the model', async () => {
  let disposed = 0;
  await assert.rejects(runLocalReadings({
    days, messages, youName: 'Alex', partnerName: 'Mira',
    createModel: async () => ({ generate: async () => { throw Error('device lost'); }, dispose: () => { disposed++; } })
  }), /device lost/);
  assert.equal(disposed, 1);
});
