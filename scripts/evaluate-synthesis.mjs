// Compare the deterministic baseline and evidence-linked synthesis on fictional inputs.
import { readFileSync } from 'node:fs';
import { fixtures, baselineReading, scoreReading } from './evaluate-readings.mjs';
import { buildReadingPacket, buildFallbackReading, validateReadingSynthesis } from '../src/reading-synthesis.js';

export function packetForFixture(fixture) {
  return buildReadingPacket({ date: fixture.date }, fixture.messages, {
    youName: fixture.messages[0]?.sender || '',
    partnerName: fixture.messages.find(m => m.sender !== fixture.messages[0]?.sender)?.sender || ''
  });
}

// Normalize citations for the independent evaluator. The displayed quotations come from source evidence.
export function readingForScoring(synthesis) {
  if (!synthesis) return null;
  const byId = new Map(synthesis.evidence.map(e => [e.id, e]));
  const quotes = ids => (ids || []).map(id => byId.get(id)).filter(Boolean).map(e => ({
    idx: e.sourceIndex, sender: e.sender, time: e.time, text: e.text
  }));
  return {
    summary: synthesis.summary,
    sections: synthesis.takeaways.map(t => ({ text: t.text, quotes: quotes(t.evidenceIds) })),
    perspectives: synthesis.perspectives.map(p => ({ sender: p.sender, text: p.text, quotes: quotes(p.evidenceIds) }))
  };
}

if (process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]) {
  // Optional JSON file maps fixture IDs to raw model JSON objects or strings.
  const generated = process.argv[2] ? JSON.parse(readFileSync(process.argv[2], 'utf8')) : null;
  for (const f of fixtures) {
    const packet = packetForFixture(f);
    const fallback = buildFallbackReading(packet);
    const model = generated ? validateReadingSynthesis(generated[f.id], packet) : null;
    console.log(JSON.stringify({
      id: f.id, baseline: scoreReading(f, baselineReading(f)),
      fallback: scoreReading(f, readingForScoring(fallback)),
      ...(generated ? { model: model ? scoreReading(f, readingForScoring(model)) : 'rejected or missing' } : {})
    }));
  }
}
