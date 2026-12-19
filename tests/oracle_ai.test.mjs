import test from 'node:test';
import assert from 'node:assert/strict';
import { extractJson, applyAiDayReadings, describeProvider } from '../src/ai-engine.js';
import { parseQueryDate, searchArchiveDays, searchRawMessages, askOracle } from '../src/oracle.js';
import { createSampleArchive, buildSkeleton } from '../src/parser.js';

test('extractJson parses fenced JSON arrays cleanly', () => {
  const raw = '```json\n[{"date":"2026-03-12","score":8.5,"tone_tag":"Warm catch-up"}]\n```';
  const parsed = extractJson(raw);
  assert.equal(parsed[0].score, 8.5);
});

test('applyAiDayReadings updates matching day without touching others', () => {
  const { messages } = createSampleArchive();
  const skel = buildSkeleton(messages, 'Alex', 'Sam');
  const count = applyAiDayReadings(skel, [
    { date: '2026-03-12', score: 9.1, tone_tag: 'Late prototype banter', reading: 'Grounded reading.' },
  ]);
  assert.equal(count, 1);
  assert.equal(skel.days[0].score, 9.1);
  assert.equal(skel.days[0].aiEnriched, true);
  assert.equal(skel.days[1].aiEnriched, false);
});

test('oracle searches raw messages, dates, superlatives, and phrases', async () => {
  assert.equal(parseQueryDate('what happened on Mar 13', '2026'), '2026-03-13');
  assert.equal(parseQueryDate('check 2026-03-14 please'), '2026-03-14');

  const { messages } = createSampleArchive();
  const skel = buildSkeleton(messages, 'Alex', 'Sam');
  const hits = searchArchiveDays('summer trip', skel.days, 3);
  assert.equal(hits[0].date, '2026-03-13');

  const rawHits = searchRawMessages('prototype', messages, 5);
  assert.equal(rawHits.totalHits, 1);

  const busiest = await askOracle({ query: 'what was our busiest day', skeleton: skel, messages });
  assert.match(busiest, /\[\[2026-03-12\]\]/);

  const phrase = await askOracle({ query: 'who says sorry more', skeleton: skel, messages });
  assert.match(phrase, /Sam 1/);

  const exact = await askOracle({ query: 'what happened on Mar 13', skeleton: skel, messages });
  assert.match(exact, /\[\[2026-03-13\]\]/);

  const coach = await askOracle({ query: 'Give us a guided reflection prompt', persona: 'coach', skeleton: skel, messages });
  assert.match(coach, /reflection|Questions to ask each other/i);
});

test('describeProvider distinguishes local, Chrome AI, and external destinations clearly', () => {
  const local = describeProvider('local', '', 'secret');
  assert.equal(local.external, false);
  assert.match(local.badge, /Local/);

  const gemini = describeProvider('gemini', '', 'key123');
  assert.equal(gemini.external, true);
  assert.match(gemini.destination, /generativelanguage\.googleapis\.com/);

  const worker = describeProvider('worker', 'https://my-worker.example.dev', '');
  assert.equal(worker.external, true);
  assert.match(worker.destination, /my-worker\.example\.dev/);
});

test('oracle hydrates missing stats on cached archives, reports insufficient short samples honestly, and remembers follow-up dates', async () => {
  const { messages } = createSampleArchive();
  const skel = buildSkeleton(messages, 'Alex', 'Sam');
  const stripped = { ...skel, psychology: undefined, psychStats: undefined, insufficientData: undefined, discoveredPatterns: undefined };

  const psychReply = await askOracle({
    query: 'What psychology patterns do you see?',
    persona: 'analyst',
    skeleton: stripped,
    messages,
  });
  assert.doesNotMatch(psychReply, /Found \d+ matching message/);
  assert.doesNotMatch(psychReply, /Closest match sits around/);
  assert.match(psychReply, /Insufficient sample \(3 days\)/i);
  assert.match(psychReply, /avg|averages/i);

  const friendPsych = await askOracle({
    query: 'What psychology patterns do you see?',
    persona: 'oracle',
    skeleton: stripped,
    messages,
  });
  assert.match(friendPsych, /at least 7 active days|3 active day\(s\)/i);

  const followUp = await askOracle({
    query: 'What happened the next day after that?',
    persona: 'friend',
    skeleton: stripped,
    messages,
    lastDate: '2026-03-12',
  });
  assert.match(followUp, /\[\[2026-03-13\]\]/);

  const tooShort = await askOracle({
    query: 'Why did things get colder between March and April?',
    skeleton: stripped,
    messages,
  });
  assert.match(tooShort, /Not enough evidence/i);
});

test('oracle compares periods with observed shifts and possible explanations on longer archives', async () => {
  const lines = [];
  for (let i = 1; i <= 6; i++) {
    lines.push(`[0${i}/09/26, 14:00:00] Maya: miss you so much today was great ❤️`);
    lines.push(`[0${i}/09/26, 14:05:00] Rohan: love you too haha`);
  }
  for (let i = 1; i <= 6; i++) {
    lines.push(`[0${i}/10/26, 23:30:00] Maya: sorry feeling upset and quiet today`);
    lines.push(`[0${i}/10/26, 23:45:00] Rohan: ok`);
  }
  const { parseWhatsAppText } = await import('../src/parser.js');
  const msgs = parseWhatsAppText(lines.join('\n'), 'DMY');
  const skel = buildSkeleton(msgs, 'Maya', 'Rohan');
  const comp = await askOracle({
    query: 'Why did things get colder between Sep and Oct?',
    persona: 'oracle',
    skeleton: skel,
    messages: msgs,
  });
  assert.match(comp, /Observed shifts/i);
  assert.match(comp, /Possible explanation/i);
  assert.match(comp, /\[\[2026-09-/);
  assert.match(comp, /\[\[2026-10-/);
});
