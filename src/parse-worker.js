import { parseWhatsAppText, buildSkeleton } from './parser.js?v=140';

self.onmessage = (e) => {
  const { id, task, text, dateOrder, messages, youName, partnerName, modeOverride, partnerFilter, phraseOverrides } = e.data || {};
  try {
    let result;
    if (task === 'parse_wa') {
      result = parseWhatsAppText(text, dateOrder || 'auto');
    } else if (task === 'build') {
      result = buildSkeleton(messages, youName, partnerName, modeOverride || 'auto', partnerFilter || 'all', phraseOverrides || {});
    } else {
      throw new Error(`Unknown worker task: ${task}`);
    }
    self.postMessage({ id, ok: true, result });
  } catch (err) {
    self.postMessage({ id, ok: false, error: err?.message || 'Worker failed' });
  }
};
