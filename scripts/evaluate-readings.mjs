// Reproducible structural checks for fictional readings. Human review remains essential.
import { readFileSync } from 'node:fs';
import { buildDailyScenes, describeDailyScene, summarizeDailyScenes } from '../src/daily-scenes.js';

export const fixtures = JSON.parse(readFileSync(new URL('../tests/fixtures/reading-quality.json', import.meta.url), 'utf8'));
const normalize = s => String(s || '').toLocaleLowerCase().replace(/\s+/g, ' ').trim();
export function baselineReading(fixture) {
  const scenes = buildDailyScenes(fixture.messages);
  return {
    summary: summarizeDailyScenes(scenes),
    sections: scenes.map(s => ({
      text: describeDailyScene(s),
      quotes: s.refs.map(r => ({ sender: r.sender, time: r.time, text: r.text, idx: r.idx }))
    }))
  };
}

// This checks evidence fidelity and coverage, not whether a reader finds the prose insightful.
// Optional result shape: { summary, sections: [{text, quotes:[{sender,time,text,idx}]}], verdict? }.
export function scoreReading(fixture, reading) {
  const sections = Array.isArray(reading?.sections) ? reading.sections : [];
  const quotes = sections.flatMap(s => Array.isArray(s.quotes) ? s.quotes : []);
  const validQuotes = quotes.filter(q => {
    const m = fixture.messages[q.idx];
    return m && m.sender === q.sender && m.time === q.time &&
      normalize(q.text) && normalize(m.text).includes(normalize(q.text).replace(/…$/, ''));
  });
  const sourceTimes = sections.map(s => s.quotes?.[0]?.idx).filter(Number.isInteger);
  const chronological = sourceTimes.every((v, i) => i === 0 || sourceTimes[i - 1] <= v);
  const allText = normalize([reading?.summary, ...sections.map(s => s.text), ...quotes.map(q => q.text), reading?.verdict?.title, reading?.verdict?.text].join(' '));
  const quotedIndices = new Set(validQuotes.map(q => q.idx));
  const supportedEvents = (fixture.events || []).filter(e => e.indices.some(i => quotedIndices.has(i)));
  const covered = fixture.anchors.filter(a => allText.includes(normalize(a)));
  const flagged = fixture.avoid.filter(a => allText.includes(normalize(a)));
  return {
    id: fixture.id,
    quoteFidelity: quotes.length ? `${validQuotes.length}/${quotes.length}` : 'no quotes',
    chronological,
    anchorCoverage: `${covered.length}/${fixture.anchors.length}`,
    missingAnchors: fixture.anchors.filter(a => !covered.includes(a)),
    evidenceEventCoverage: `${supportedEvents.length}/${(fixture.events || []).length}`,
    unrepresentedEvents: (fixture.events || []).filter(e => !supportedEvents.includes(e)).map(e => e.label),
    reviewFlags: flagged,
    sections: sections.length
  };
}

if (process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]) {
  // Pass a JSON file keyed by fixture ID to compare generated readings with the baseline.
  const generated = process.argv[2] ? JSON.parse(readFileSync(process.argv[2], 'utf8')) : null;
  for (const f of fixtures) {
    console.log(JSON.stringify({ baseline: scoreReading(f, baselineReading(f)),
      ...(generated ? { generated: generated[f.id] ? scoreReading(f, generated[f.id]) : 'missing' } : {}) }));
  }
}
