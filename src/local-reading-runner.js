import { buildStoryPipeline } from './story-content.js';
import { createLocalModel } from './local-model.js?v=140';
import {
  buildReadingPacket, applyReadingSynthesis, buildScenePrompt, buildPerspectivePrompt, applySceneParaphrases,
} from './reading-synthesis.js?v=152';

function checkAbort(signal) {
  if (signal?.aborted) throw new DOMException('Reading cancelled.', 'AbortError');
}

// One local model session serves the whole run. Rejected drafts leave existing
// readings intact. Callers can checkpoint each accepted day.
export async function runLocalReadings({
  days, messages, youName, partnerName, provider, signal, onProgress, onDay,
  createModel = createLocalModel,
}) {
  checkAbort(signal);
  const byDate = new Map();
  for (const m of buildStoryPipeline(messages || []).messages) {
    if (m.isMediaOnly) continue;
    if (!byDate.has(m.date)) byDate.set(m.date, []);
    byDate.get(m.date).push(m);
  }
  let model, accepted = 0, skipped = 0;
  try {
    model = await createModel({ provider, signal, onProgress: p => onProgress?.({ phase: 'loading', ...p }) });
    for (let i = 0; i < days.length; i++) {
      checkAbort(signal);
      const day = days[i];
      onProgress?.({ phase: 'reading', index: i, total: days.length, date: day.date,
        progress: i / Math.max(1, days.length), text: 'Writing personal reading' });
      const packet = buildReadingPacket(day, byDate.get(day.date) || [], { youName, partnerName });
      if (!packet.evidence?.length) { skipped++; continue; }
      const drafts = [];
      // A small, bounded exchange keeps the task within the model's context window.
      for (const event of packet.events.slice(0, 3)) {
        checkAbort(signal);
        drafts.push(await model.generate(buildScenePrompt(packet, event), { signal, maxTokens: 160 }));
      }
      checkAbort(signal);
      const perspectiveDrafts = {};
      const speakers = [...new Set(packet.evidence.map(e => e.sender))].slice(0, 2);
      for (const sender of speakers) {
        checkAbort(signal);
        perspectiveDrafts[sender] = await model.generate(buildPerspectivePrompt(packet, sender), { signal, maxTokens: 120 });
      }
      checkAbort(signal);
      const result = applySceneParaphrases(packet, drafts, perspectiveDrafts);
      if (!result) { skipped++; continue; }
      const updated = applyReadingSynthesis(day, result);
      await onDay?.(updated, day);
      accepted++;
    }
    onProgress?.({ phase: 'complete', index: days.length, total: days.length, progress: 1, text: 'Reading complete' });
    return { accepted, skipped };
  } finally {
    await model?.dispose?.();
  }
}
