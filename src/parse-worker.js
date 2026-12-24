import { parseWhatsAppText, parseWhatsAppStream, buildSkeleton } from './parser.js?v=151';

self.onmessage = async (e) => {
  const { id, task, file, text, dateOrder, messages, youName, partnerName, modeOverride, partnerFilter, phraseOverrides } = e.data || {};
  try {
    let result;
    if (task === 'parse_wa_file') {
      if (!file || typeof file.stream !== 'function') throw new Error('File stream unavailable in worker');
      result = await parseWhatsAppStream(file.stream(), dateOrder || 'auto', (progress) => {
        self.postMessage({ id, progress });
      });
    } else if (task === 'parse_wa') {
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
