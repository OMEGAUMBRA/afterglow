// Phase 1 baseline. The final test split is deliberately never passed to the engine.
import { readFileSync } from 'node:fs';
import { buildSkeleton } from '../src/parser.js';
import { readingForScoring } from './evaluate-synthesis.mjs';
import { scoreReading } from './evaluate-readings.mjs';

const cases = JSON.parse(readFileSync(new URL('../tests/fixtures/offline-story-phase1.json', import.meta.url), 'utf8'));
const dev = cases.filter(c => c.split === 'dev');
let quotes = 0, correct = 0, noise = 0, noiseQuoted = 0, conversation = 0, conversationDropped = 0;
const samples = [];
for (const fixture of dev) {
  const messages = fixture.messages;
  const day = buildSkeleton(messages, 'A', 'B', fixture.chatType === 'group' ? 'friends' : fixture.chatType).days[0];
  const reading = readingForScoring(day.synthesis);
  const ids = new Set([
    ...(day.synthesis?.summaryEvidenceIds || []),
    ...(day.synthesis?.perspectives || []).flatMap(p => p.evidenceIds || []),
    ...(day.synthesis?.takeaways || []).flatMap(p => p.evidenceIds || []),
    ...(day.synthesis?.moments || []).map(m => m.id)
  ]);
  const used = (day.synthesis?.evidence || []).filter(e => ids.has(e.id));
  const usedIndices = new Set(used.map(e => e.sourceIndex));
  for (const e of used) {
    quotes++;
    const m = messages[e.sourceIndex];
    if (m && m.sender === e.sender && m.time === e.time && m.text.includes(e.text)) correct++;
    if (fixture.labels.messages[e.sourceIndex]?.class !== 'conversation') noiseQuoted++;
  }
  for (const label of fixture.labels.messages) {
    if (label.class === 'conversation') {
      conversation++;
      // The baseline does not expose a classifier decision. This is not a drop rate.
    } else noise++;
  }
  const score = scoreReading({
    ...fixture, anchors: fixture.labels.topics, avoid: [],
    events: [{ label: fixture.labels.event, indices: fixture.labels.messages.filter(l => l.class === 'conversation').map(l => l.index) }]
  }, reading);
  samples.push({
    id: fixture.id, date: fixture.date, headline: day.tone_tag,
    summary: day.synthesis?.summary || day.reading, topics: day.topics,
    perspectives: day.synthesis?.perspectives || [], score
  });
}
console.log(JSON.stringify({
  split: 'dev only', days: dev.length,
  quoteFidelity: { correct, total: quotes },
  noiseEvidenceUsed: { used: noiseQuoted, available: noise },
  conversationMessages: conversation,
  classifierFalseDropRate: 'Not measurable before a classifier exists',
  humanRubric: 'Not scored; independent review required',
  samples
}, null, 2));
