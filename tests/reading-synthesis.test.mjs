import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReadingPacket, buildReadingPrompt, validateReadingSynthesis, buildFallbackReading, applyReadingSynthesis } from '../src/reading-synthesis.js';

const day = { date: '2026-04-03', contexts: { existing: [{ text: 'earlier' }] } };
const messages = [
  { date: '2026-04-02', time: '10:00', sender: 'Mira', text: 'Yesterday was a different conversation.' },
  { date: '2026-04-03', time: '14:00', sender: 'Alex', text: 'Have you watched Spirited Away?' },
  { date: '2026-04-03', time: '14:02', sender: 'Mira', text: 'Spirited Away is my favorite film.' },
  { date: '2026-04-03', time: '14:05', sender: 'Mira', text: 'When I was 14 I watched it every summer.' },
  { date: '2026-04-03', time: '14:10', sender: 'Alex', text: "Let's watch Spirited Away on Saturday." },
  { date: '2026-04-03', time: '14:12', sender: 'Mira', text: 'Saturday works after lunch.' },
  { date: '2026-04-03', time: '14:15', sender: 'Mira', text: '[Sticker]', isMediaOnly: true }
];
const names = { youName: 'Alex', partnerName: 'Mira' };
const output = {
  summary: 'Alex asked about Spirited Away, and Mira called the film a favorite. Later Alex suggested watching it on Saturday.',
  summaryEvidenceIds: ['E1', 'E2', 'E4'],
  perspectives: [
    { sender: 'Alex', text: 'Alex opened the discussion by asking about Spirited Away.', evidenceIds: ['E1'] },
    { sender: 'Mira', text: 'Mira called Spirited Away a favorite film and recalled watching it in earlier years.', evidenceIds: ['E2', 'E3'] }
  ],
  takeaways: [{ text: 'The discussion moved from Spirited Away to a Saturday viewing plan.', evidenceIds: ['E1', 'E4'] }],
  moments: [{ id: 'E1' }, { id: 'E2' }]
};

test('packet scopes to the day, preserves exact source indexes and excludes media', () => {
  const packet = buildReadingPacket(day, messages, names);
  assert.deepEqual(packet.evidence.map(e => e.sourceIndex), [1, 2, 3, 4, 5]);
  assert.deepEqual(packet.evidence.map(e => e.id), ['E1', 'E2', 'E3', 'E4', 'E5']);
  assert.equal(packet.evidence[0].text, messages[1].text);
  assert.ok(packet.contexts[packet.evidence[0].text].some(m => m.hit && m.sender === 'Alex'));
  assert.ok(packet.events.some(e => e.kind === 'shared' && e.topic === 'Spirited Away'));
  const prompt = buildReadingPrompt(packet);
  assert.match(prompt, /Spirited Away/);
  assert.doesNotMatch(prompt, /Yesterday was a different conversation|\[Sticker\]/);
  assert.ok(!prompt.includes('"contexts":'));
});

test('valid synthesis keeps literal quotes and contexts, and application does not mutate the day', () => {
  const packet = buildReadingPacket(day, messages, names);
  const result = validateReadingSynthesis(JSON.stringify(output), packet);
  assert.ok(result);
  assert.equal(result.source, 'local-model');
  assert.equal(result.evidence[0].text, messages[1].text);
  const applied = applyReadingSynthesis(day, result);
  assert.notEqual(applied, day);
  assert.equal(day.synthesis, undefined);
  assert.equal(applied.synthesis.evidence[0].sourceIndex, 1);
  assert.ok(applied.contexts.existing);
  assert.ok(applied.contexts[messages[1].text]);
  assert.match(applied.you_text, /Alex opened/);
});

test('rejects ungrounded IDs, numeric inventions, false quotations and diagnoses', () => {
  const packet = buildReadingPacket(day, messages, names);
  for (const patch of [
    { summaryEvidenceIds: ['E999'] },
    { summary: 'Alex and Mira spent 12 years watching Spirited Away.' },
    { summary: 'Mira said "I love this forever" about Spirited Away.' },
    { summary: 'Alex is a narcissist who asked Mira about Spirited Away.' },
    { summary: 'Alex asked Mira about Spirited Away and Jordan replied.' },
    { perspectives: [] },
    { takeaways: [] },
    { perspectives: [{ sender: 'Someone Else', text: 'Someone Else watched Spirited Away.', evidenceIds: ['E1'] }] }
  ]) assert.equal(validateReadingSynthesis({ ...output, ...patch }, packet), null);
  assert.equal(validateReadingSynthesis('not JSON', packet), null);
});

test('fallback keeps evidence grounded even without a model', () => {
  const packet = buildReadingPacket(day, messages, names);
  const result = buildFallbackReading(packet);
  assert.equal(result.source, 'local-rules');
  assert.ok(result.summary.includes('Spirited Away'));
  const ids = new Set(result.evidence.map(e => e.id));
  assert.ok(result.summaryEvidenceIds.every(id => ids.has(id)));
  assert.ok(result.perspectives.every(p => p.evidenceIds.every(id => ids.has(id))));
});

test('long days have bounded evidence and preserve actual message text', () => {
  const many = Array.from({ length: 1000 }, (_, i) => ({
    date: day.date, sender: i % 2 ? 'Mira' : 'Alex', time: `14:${String(i % 60).padStart(2, '0')}`,
    text: `A fictional update number ${i}. ` + 'details '.repeat(90)
  }));
  const packet = buildReadingPacket(day, many, names);
  assert.ok(packet.evidence.length <= 32);
  for (const e of packet.evidence) {
    assert.ok(e.text.length <= 400);
    assert.ok(many[e.sourceIndex].text.includes(e.text));
  }
});

test('scene rewriting rejects speaker swaps and unsupported times', async () => {
  const { applySceneParaphrases } = await import('../src/reading-synthesis.js');
  const packet = buildReadingPacket({ date: '2026-05-03' }, [
    { date: '2026-05-03', time: '11:15', sender: 'Asha', text: "Let's meet at the station." },
    { date: '2026-05-03', time: '11:17', sender: 'Kabir', text: 'Meet at the station at five.' }
  ], { youName: 'Asha', partnerName: 'Kabir' });
  assert.equal(applySceneParaphrases(packet, ['Asha said they should arrive at the station at five.']), null);
  assert.equal(applySceneParaphrases(packet, ['Kabir added six as the meeting time at the station.']), null);
  assert.ok(applySceneParaphrases(packet, ['Asha suggested the station and Kabir added five as the meeting time.']));
});

test('scene rewriting rejects unsupported uncertainty and accepts supported perspectives', async () => {
  const { applySceneParaphrases } = await import('../src/reading-synthesis.js');
  const packet = buildReadingPacket(day, messages, names);
  assert.equal(applySceneParaphrases(packet, ['Alex and Mira are unsure about Spirited Away.']), null);
  const reading = applySceneParaphrases(packet, [], {
    Alex: 'Alex asked about Spirited Away and suggested watching it on Saturday.'
  });
  assert.ok(reading);
  assert.equal(reading.source, 'local-model');
  assert.match(reading.perspectives.find(p => p.sender === 'Alex').text, /Saturday/);
});

test('scene rewriting rejects invented durations', async () => {
  const { applySceneParaphrases } = await import('../src/reading-synthesis.js');
  const packet = buildReadingPacket({ date: '2026-05-03' }, [
    { date: '2026-05-03', time: '11:10', sender: 'Kabir', text: "I'm sorry for changing the plan." },
    { date: '2026-05-03', time: '11:12', sender: 'Asha', text: 'Okay, six works for me.' }
  ], { youName: 'Asha', partnerName: 'Kabir' });
  assert.equal(applySceneParaphrases(packet, ['Kabir apologized and Asha agreed with six working hours.']), null);
});
