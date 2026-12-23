// Evaluate only the development split. The final split is never passed to the engine.
import { readFileSync } from 'node:fs';
import { buildStoryPipeline } from '../src/story-content.js';
import { buildSkeleton } from '../src/parser.js';

const cases = JSON.parse(readFileSync(new URL('../tests/fixtures/offline-story-phase1.json', import.meta.url), 'utf8'))
  .filter(c => c.split === 'dev');
const result = { days: cases.length, conversation: 0, kept: 0, dropped: 0, noise: 0, noiseKept: 0,
  intent: { correct: 0, total: 0 }, sentiment: { correct: 0, total: 0 }, mistakes: [], samples: [] };
for (const c of cases) {
  const pipeline = buildStoryPipeline(c.messages);
  for (const label of c.labels.messages) {
    const r = pipeline.records[label.index];
    const kept = r.kind === 'conversation';
    if (label.class !== 'conversation') {
      result.noise++;
      if (kept) { result.noiseKept++; result.mistakes.push({ day: c.id, index: label.index, expected: label.class, got: r.kind }); }
      continue;
    }
    result.conversation++;
    if (!kept) {
      result.dropped++;
      result.mistakes.push({ day: c.id, index: label.index, expected: label.class, got: r.kind });
      continue;
    }
    result.kept++;
    result.intent.total++;
    if (label.intent === 'unknown' ? !r.intents.length : r.intents.includes(label.intent)) result.intent.correct++;
    result.sentiment.total++;
    if (r.sentiment === label.sentiment || (label.sentiment === 'neutral' && r.sentiment === 'unclear')) result.sentiment.correct++;
  }
  const day = buildSkeleton(c.messages, 'A', 'B', c.chatType === 'group' ? 'friends' : c.chatType).days[0];
  if (['friends-06', 'family-06', 'work-06'].includes(c.id)) {
    result.samples.push({ id: c.id, summary: day.synthesis?.summary || null, passages: day.synthesis?.takeaways || [] });
  }
}
console.log(JSON.stringify(result, null, 2));
