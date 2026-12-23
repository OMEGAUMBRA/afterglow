import test from 'node:test';
import assert from 'node:assert/strict';
import { buildVerdict, buildChatQuiz, VERDICT_VERSION } from '../src/psych-engine.js';

const days = [
  { date: '2026-01-01', total: 4, you: 2, partner: 2, score: 6, moments: [] },
  { date: '2026-01-02', total: 4, you: 2, partner: 2, score: 7, moments: [] },
];
const message = (sender, text, date, time = '12:00') => ({ sender, text, date, time, hour: 12 });

test('recurring topics produce a specific title and matching dated evidence', () => {
  const messages = [
    message('A', 'Chai before the library closes?', days[0].date),
    message('B', 'I can bring chai from downstairs', days[0].date),
    message('B', 'The chai stall is open again', days[1].date),
    message('A', 'Meet at the chai stall at four', days[1].date),
  ];
  const v = buildVerdict(days, messages, {}, 'A', 'B', 'friends');
  assert.equal(v.version, VERDICT_VERSION);
  assert.equal(v.title, 'The Chai Break Club');
  assert.match(v.tagline, /4 messages across 2 active days/);
  assert.equal(new Set(v.evidence.map(e => e.date)).size, 2);
  assert.ok(v.evidence.every(e => /chai/i.test(e.quote)));
});

test('one-off or third-party topic mentions do not earn a duo title', () => {
  const messages = [
    message('A', 'Would you like some chai?', days[0].date),
    message('C', 'I can bring chai from downstairs', days[0].date),
    message('C', 'The chai stall is open again', days[1].date),
    message('C', 'Meet at the chai stall at four', days[1].date),
  ];
  const v = buildVerdict(days, messages, {}, 'A', 'B', 'friends');
  assert.notEqual(v.title, 'The Chai Break Club');
});

test('callback quiz uses an actual reply and excludes unrelated speakers', () => {
  const messages = [
    message('A', 'Which movie are we watching tonight?', days[0].date, '12:00'),
    message('B', 'The detective movie with the train', days[0].date, '12:02'),
    message('B', 'Bring the tickets from yesterday', days[0].date, '12:03'),
    message('B', 'Meet me outside the old cinema', days[0].date, '12:04'),
    message('C', 'A completely unrelated third person', days[0].date, '12:05'),
    message('A', 'I can book the seats right now', days[0].date, '12:06'),
    message('B', 'Please get the seats near the aisle', days[0].date, '12:08'),
  ];
  const quiz = buildChatQuiz(days, {}, {}, 'A', 'B', 'friends', messages);
  const q = quiz.questions.find(q => q.id === 'q-next-line');
  assert.ok(q);
  assert.ok(q.options.includes(q.answer));
  assert.equal(new Set(q.options).size, q.options.length);
  assert.ok(messages.some(m => m.text === q.answer));
  assert.ok(q.options.every(t => messages.some(m => m.sender === 'B' && m.text === t) ||
    messages.some(m => m.sender === 'A' && m.text === t)));
  assert.ok(!q.options.includes(messages[4].text));
});
