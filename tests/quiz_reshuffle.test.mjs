import test from 'node:test';
import assert from 'node:assert/strict';
import { generateFreshQuizAI, QUIZ_ROUND_DECKS } from '../src/ai-engine.js';

test('QUIZ_ROUND_DECKS defines 5 distinct themed question styles', () => {
  assert.equal(QUIZ_ROUND_DECKS.length, 5);
  const ids = new Set(QUIZ_ROUND_DECKS.map((d) => d.id));
  assert.equal(ids.size, 5);
});

test('generateFreshQuizAI rotates deck mode, excludes previous prompts, and uses deep tier', async () => {
  const captured = [];
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(init.body);
    captured.push(body);
    return new Response(JSON.stringify({
      text: JSON.stringify({
        deck_name: 'Plot Twists & Receipts',
        deck_emoji: '🎬',
        deck_vibe: 'Every plot twist from this chat.',
        questions: [
          { type: 'plot_twist', prompt: 'Old question already asked?', options: ['A', 'B', 'C', 'D'], answer: 0, fact: 'Should be skipped' },
          { type: 'plot_twist', prompt: 'Who broke the 3-day silence first?', options: ['Aryan', 'Sam', 'Both', 'Nobody'], answer: 1, fact: 'Sam texted first.' },
          { type: 'who_said', prompt: 'Who said "chai fixes everything"?', options: ['Aryan', 'Sam', 'Riya', 'Mom'], answer: 0, fact: 'Aryan dropped it twice.' },
          { type: 'finish_line', prompt: 'Finish the line: "block me if..."', options: ['you dare', 'you are tired', 'it hurts', 'no'], answer: 0, fact: 'Classic line.' },
          { type: 'habit_check', prompt: 'Who writes longer late-night texts?', options: ['Aryan', 'Sam', 'Equal', 'Neither'], answer: 0, fact: 'Aryan wrote essays.' },
        ],
        reflection_prompt: 'What twist surprised you most?',
      }),
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };

  const messages = [
    { date: '2026-03-01', time: '23:10', sender: 'Aryan', text: 'chai fixes everything honestly' },
    { date: '2026-03-01', time: '23:12', sender: 'Sam', text: 'haha maybe for you' },
    { date: '2026-03-05', time: '00:15', sender: 'Sam', text: 'okay fine you were right' },
    { date: '2026-03-05', time: '00:16', sender: 'Aryan', text: 'block me if you dare' },
    { date: '2026-03-06', time: '01:02', sender: 'Aryan', text: 'writing a whole essay at 1am again' },
    { date: '2026-03-06', time: '01:05', sender: 'Sam', text: 'go to sleep already' },
    { date: '2026-03-07', time: '22:00', sender: 'Sam', text: 'still thinking about that twist' },
    { date: '2026-03-07', time: '22:01', sender: 'Aryan', text: 'same tbh' },
  ];
  const days = [
    { date: '2026-03-01', total: 2, score: 7.5 },
    { date: '2026-03-05', total: 2, score: 5.2 },
    { date: '2026-03-06', total: 2, score: 6.8 },
    { date: '2026-03-07', total: 2, score: 8.1 },
  ];

  try {
    const res = await generateFreshQuizAI(messages, days, { youName: 'Aryan', partnerName: 'Sam', mode: 'friends' }, {
      round: 2,
      previousPrompts: ['Old question already asked?'],
      engine: 'worker',
      workerUrl: 'https://afterglow-ai-worker.afterglow-web.workers.dev',
    });

    assert.equal(captured.length, 1);
    assert.equal(captured[0].tier, 'deep');
    assert.match(captured[0].prompt, /Plot Twists & Receipts/);
    assert.match(captured[0].prompt, /Old question already asked\?/);
    assert.ok(res);
    assert.equal(res.deck.id, 'plot-twists');
    assert.equal(res.questions.length, 4);
    assert.ok(!res.questions.some((q) => /Old question already asked/i.test(q.prompt)));
    // Verify shuffled options still contain the right answer at q.answer
    const silenceQ = res.questions.find((q) => /3-day silence/i.test(q.prompt));
    assert.equal(silenceQ.options[silenceQ.answer], 'Sam');
  } finally {
    globalThis.fetch = origFetch;
  }
});
