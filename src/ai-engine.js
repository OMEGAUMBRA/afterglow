// Multi-adapter zero-cost AI synthesis pipeline:
// 1. Cloudflare Worker (Gemini + Groq + OpenRouter free tiers)
// 2. Puter.js (user-pays free cloud AI)
// 3. Chrome Built-in LanguageModel (offline Gemini Nano)
// 4. Copy-Paste JSON packet fallback

export function extractJson(raw) {
  const cleaned = String(raw || '').replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
  const startArr = cleaned.indexOf('[');
  const startObj = cleaned.indexOf('{');
  let start = -1;
  let end = -1;
  if (startArr !== -1 && (startObj === -1 || startArr < startObj)) {
    start = startArr;
    end = cleaned.lastIndexOf(']');
  } else if (startObj !== -1) {
    start = startObj;
    end = cleaned.lastIndexOf('}');
  }
  if (start === -1 || end <= start) throw new Error('Model did not return valid JSON.');
  return JSON.parse(cleaned.slice(start, end + 1));
}

async function fetchWithRetry(url, options, signal, label) {
  if (signal?.aborted) throw new DOMException('Request cancelled by user.', 'AbortError');
  const opts = signal ? { ...options, signal } : options;
  let res = await fetch(url, opts);
  if (res.status === 429) {
    await new Promise((resolve, reject) => {
      const t = setTimeout(resolve, 1200);
      signal?.addEventListener('abort', () => {
        clearTimeout(t);
        reject(new DOMException('Request cancelled by user.', 'AbortError'));
      }, { once: true });
    });
    res = await fetch(url, opts);
    if (res.status === 429) {
      throw new Error(`${label} is rate-limited (HTTP 429). Wait a moment or use local mode / Copy-Paste.`);
    }
  }
  return res;
}

export function validateWorkerUrl(rawUrl) {
  const clean = String(rawUrl || '').trim();
  if (!clean) throw new Error('No Cloudflare Worker URL configured.');
  let parsed;
  try { parsed = new URL(clean); } catch { throw new Error('Enter a valid https:// Worker URL.'); }
  const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLocal)) {
    throw new Error('Worker URL must use https:// (http:// allowed only on localhost).');
  }
  if (parsed.username || parsed.password) {
    throw new Error('Worker URL must not contain embedded credentials.');
  }
  return parsed.toString();
}

async function callWorker(prompt, workerUrl, signal) {
  const safeUrl = validateWorkerUrl(workerUrl);
  const res = await fetchWithRetry(safeUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt }),
  }, signal, 'Worker');
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Worker HTTP ${res.status}`);
  return data.text;
}

async function callPuter(prompt) {
  if (!globalThis.puter?.ai?.chat) throw new Error('Puter.js SDK not loaded.');
  const resp = await globalThis.puter.ai.chat(prompt);
  if (typeof resp === 'string') return resp;
  return resp?.message?.content || resp?.text || JSON.stringify(resp);
}

async function callChromeNano(prompt) {
  const lm = globalThis.LanguageModel || globalThis.ai?.languageModel;
  if (!lm) throw new Error('Chrome built-in LanguageModel not available on this browser.');
  if (typeof lm.availability === 'function') {
    const status = await lm.availability();
    if (status !== 'available' && status !== 'readily') {
      throw new Error(`Chrome LanguageModel is ${status}.`);
    }
  }
  const session = await lm.create();
  try {
    return await session.prompt(prompt);
  } finally {
    session.destroy?.();
  }
}

async function callDirectGemini(prompt, apiKey, signal) {
  if (!apiKey) throw new Error('No Gemini API key configured.');
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetchWithRetry(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.45, maxOutputTokens: 8192 },
    }),
  }, signal, 'Gemini API');
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message || `Gemini HTTP ${res.status}`);
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Gemini returned empty response.');
  return text;
}

export function describeProvider(engine = 'local', workerUrl = '', geminiKey = '') {
  if (engine === 'local' || engine === 'none') {
    return {
      engine: 'local',
      external: false,
      configured: true,
      badge: 'On your device · Local',
      providerName: 'Local browser rules',
      destination: 'Your browser only',
      dataShared: 'Nothing leaves your device.',
    };
  }
  if (engine === 'nano') {
    const hasNano = typeof globalThis !== 'undefined' && Boolean(globalThis.LanguageModel || globalThis.ai?.languageModel);
    return {
      engine: 'nano',
      external: false,
      configured: hasNano,
      badge: hasNano ? 'On your device · Chrome AI' : 'Chrome AI unavailable',
      providerName: 'Chrome built-in Gemini Nano',
      destination: 'Your browser (on-device model)',
      dataShared: 'No chat text leaves your device.',
    };
  }
  if (engine === 'gemini') {
    return {
      engine: 'gemini',
      external: true,
      configured: Boolean(geminiKey),
      badge: geminiKey ? 'External AI · Gemini' : 'External AI · Needs key',
      providerName: 'Google Gemini API (gemini-2.5-flash-lite)',
      destination: 'generativelanguage.googleapis.com',
      dataShared: 'Selected day summaries, counts, or relevant excerpts for this request.',
    };
  }
  if (engine === 'worker') {
    return {
      engine: 'worker',
      external: true,
      configured: Boolean(workerUrl),
      badge: workerUrl ? 'External AI · Worker' : 'External AI · Needs URL',
      providerName: 'Custom Cloudflare Worker',
      destination: workerUrl || 'Configured Worker endpoint',
      dataShared: 'Selected day summaries, counts, or relevant excerpts for this request.',
    };
  }
  if (engine === 'puter') {
    return {
      engine: 'puter',
      external: true,
      configured: typeof globalThis !== 'undefined' && Boolean(globalThis.puter?.ai?.chat),
      badge: 'External AI · Puter',
      providerName: 'Puter cloud relay',
      destination: 'js.puter.com',
      dataShared: 'Selected day summaries, counts, or relevant excerpts for this request.',
    };
  }
  const hasRemote = Boolean(geminiKey || workerUrl);
  const autoDest = geminiKey && workerUrl
    ? `Worker (${workerUrl}) -> Gemini API (generativelanguage.googleapis.com)`
    : workerUrl
      ? `Cloudflare Worker (${workerUrl})`
      : geminiKey
        ? 'Google Gemini API (generativelanguage.googleapis.com)'
        : 'Chrome AI (on-device) if available in this browser';
  return {
    engine: 'auto',
    external: hasRemote,
    configured: hasRemote || (typeof globalThis !== 'undefined' && Boolean(globalThis.LanguageModel || globalThis.ai?.languageModel)),
    badge: hasRemote ? 'External AI · Auto route' : 'On your device · Auto',
    providerName: 'Auto (Worker -> Gemini -> Chrome AI)',
    destination: autoDest,
    dataShared: hasRemote
      ? 'Selected day summaries, counts, or relevant excerpts for this request.'
      : 'No remote destination configured (uses local Chrome AI only if available).',
  };
}

export async function runPrompt(prompt, { engine = 'local', workerUrl = '', geminiKey = '', signal } = {}) {
  if (engine === 'local' || engine === 'none') {
    throw new Error('Local-only mode is active. Switch to Chrome AI or an external AI provider to run AI generation.');
  }
  if (engine === 'worker') return callWorker(prompt, workerUrl, signal);
  if (engine === 'gemini') return callDirectGemini(prompt, geminiKey, signal);
  if (engine === 'puter') return callPuter(prompt);
  if (engine === 'nano') return callChromeNano(prompt);

  // Auto cascade (zero-login): Worker -> Local Gemini Key -> Chrome Nano (never forces Puter signup)
  const errs = [];
  if (workerUrl) {
    try { return await callWorker(prompt, workerUrl, signal); } catch (e) { if (e.name === 'AbortError') throw e; errs.push(e.message); }
  }
  if (geminiKey) {
    try { return await callDirectGemini(prompt, geminiKey, signal); } catch (e) { if (e.name === 'AbortError') throw e; errs.push(e.message); }
  }
  if (globalThis.LanguageModel || globalThis.ai?.languageModel) {
    try { return await callChromeNano(prompt); } catch (e) { errs.push(e.message); }
  }
  throw new Error(errs.join(' · ') || 'No zero-login AI engine configured yet. Add a Worker URL, free Gemini key, or use Copy-Paste.');
}

function isPlaceholderName(name) {
  return /^(?:instagram[\s_]+user|facebook[\s_]+user|deleted[\s_]+user|unknown|partner)(?:\s*\d+)?$/i.test(String(name || '').trim());
}

export async function inferMissingNamesWithAI(skeleton, messages = [], { engine = 'auto', workerUrl = '', geminiKey = '', signal } = {}) {
  const youPlaceholder = isPlaceholderName(skeleton?.meta?.youName);
  const partnerPlaceholder = isPlaceholderName(skeleton?.meta?.partnerName);
  if (!youPlaceholder && !partnerPlaceholder) return null;
  const targetRole = partnerPlaceholder ? 'partner' : 'you';
  const targetLabel = partnerPlaceholder ? skeleton.meta.partnerName : skeleton.meta.youName;
  const otherLabel = partnerPlaceholder ? skeleton.meta.youName : skeleton.meta.partnerName;
  const nonMeta = (messages || []).filter((m) => m && !m.isMediaOnly && m.text && m.text.length >= 4 && !/sent an attachment|liked a message|reacted\s+.+\s+to your message/i.test(m.text));
  if (!nonMeta.length) return null;
  const vocativeRe = /\b(?:hey|hi|hii|hello|yo|bye|gm|gn|sorry|thanks|thank\s+you|happy\s+birthday|listen|sun|suno|oye|call\s+me|my\s+name\s+is|i'?m|i\s+am|naam|bhej|beta|beti|bhai|didi|yaar)\b/i;
  const priority = nonMeta.filter((m) => vocativeRe.test(m.text)).slice(0, 45);
  const sample = [...priority, ...nonMeta.slice(0, 15)].slice(0, 55);
  const lines = sample.map((m) => `[${m.date || ''} ${m.time || ''}] ${m.sender}: ${String(m.text).replace(/\s+/g, ' ').slice(0, 140)}`).join('\n');
  const prompt = [
    `Identify the real first name or nickname of "${targetLabel}" (${targetRole} in this 2-person chat with "${otherLabel}").`,
    'Rules:',
    '- Return ONLY a real person name directly supported by how the speakers address each other or introduce themselves in the lines below.',
    '- Understand English and Hinglish (e.g. "sun Priya", "happy birthday Rohan", "mera naam Aman hai").',
    '- NEVER return generic words (bro, babe, baby, jaan, yaar, dear, ghost, user, instagram, guy, dude) or guess names not present in the lines.',
    '- If no real name appears with clear evidence, return {"name":null,"confidence":"none","evidence":""}.',
    'Return ONLY JSON: {"name":"FirstName or null","confidence":"high|medium|low|none","evidence":"short exact quote"}',
    '',
    lines,
  ].join('\n');
  try {
    const raw = await runPrompt(prompt, { engine, workerUrl, geminiKey, signal });
    const parsed = extractJson(raw);
    const name = typeof parsed?.name === 'string' ? parsed.name.trim() : '';
    const conf = String(parsed?.confidence || '').toLowerCase();
    if (!name || !/^(high|medium)$/i.test(conf) || isPlaceholderName(name) || name.length < 2 || name.length > 26) return null;
    if (name.toLowerCase() === String(otherLabel || '').toLowerCase()) return null;
    return { role: targetRole, oldName: targetLabel, newName: name, confidence: conf, evidence: String(parsed?.evidence || '') };
  } catch (e) {
    if (e?.name === 'AbortError') throw e;
    return null;
  }
}

function buildBatchPrompt(batchDays, youName, partnerName) {
  const digests = batchDays.map((d) => d.digest).join('\n\n');
  return [
    `Write rich, deeply personal, magazine-quality daily stories for "${youName}" (You) and "${partnerName}".`,
    'Craft target (match the warmth and depth of a private memory journal):',
    '- Target length: you_text ~420-520 characters (4-6 vivid sentences), partner_text ~420-520 characters (4-6 vivid sentences), reading ~380-480 characters (3-5 flowing storytelling sentences).',
    '- Tell a STORY, not a timestamp log. Do NOT spam timestamps like "at 20:08... at 22:13... at 22:32". Use natural time cues ("early on", "later that evening", "by late night") and mention a time at most once if it genuinely matters.',
    '- Understand English and Hinglish (Hindi in Latin script) natively. Never mistake family, mom/dad, UPI/money, college, or friend banter for romance.',
    '- In "reading", explain the day\'s real arc, energy shift, humor/warmth/tension, and WHY this day earned its rating (score out of 10).',
    '- Weave 1-2 short memorable verbatim quotes naturally inside prose. Ignore attachment/reaction metadata and 1-word filler ("yea", "ok", "very", "cmon").',
    '- Ground EVERY detail strictly in the provided digests — never invent facts, events, or quotes.',
    '- Return ONLY a valid JSON array with one object per date:',
    '[{"date":"YYYY-MM-DD","score":0.0,"tone_tag":"evocative 4-7 word title","you_text":"4-6 rich storytelling sentences about You","partner_text":"4-6 rich storytelling sentences about Partner","reading":"3-5 flowing sentences capturing the full arc and rating rationale","takeaways":["sharp observation 1","sharp observation 2","sharp observation 3"],"topics":["tag1","tag2"]}]',
    '',
    digests,
  ].join('\n');
}

export function buildClipboardPacket(skeleton) {
  const sampleDays = skeleton.days.slice(0, 25);
  return buildBatchPrompt(sampleDays, skeleton.meta.youName, skeleton.meta.partnerName);
}

export function applyAiDayReadings(skeleton, readings) {
  const byDate = new Map(readings.map((r) => [r.date, r]));
  let updated = 0;
  for (const day of skeleton.days) {
    const r = byDate.get(day.date);
    if (!r) continue;
    if (typeof r.score === 'number') day.score = Math.min(10, Math.max(0, Number(r.score.toFixed(1))));
    if (r.tone_tag) day.tone_tag = String(r.tone_tag);
    if (r.you_text) day.you_text = String(r.you_text);
    if (r.partner_text) day.partner_text = String(r.partner_text);
    if (r.reading) day.reading = String(r.reading);
    if (Array.isArray(r.takeaways) && r.takeaways.length) day.takeaways = r.takeaways.map(String).slice(0, 4);
    if (Array.isArray(r.topics) && r.topics.length) day.topics = r.topics.map(String).slice(0, 4);
    day.aiEnriched = true;
    updated++;
  }
  return updated;
}

export async function generateAfterglowAI(skeleton, { engine = 'auto', workerUrl = '', geminiKey = '', signal, onProgress, onCheckpoint } = {}) {
  const batchSize = 8;
  const batches = [];
  for (let i = 0; i < skeleton.days.length; i += batchSize) {
    const slice = skeleton.days.slice(i, i + batchSize);
    if (slice.some((d) => !d.aiEnriched)) batches.push(slice);
  }

  let done = 0;
  const total = batches.length + 1;
  // Sequential with short backoff to stay safely inside free-tier RPM limits
  for (const batch of batches) {
    if (signal?.aborted) throw new DOMException('AI polish cancelled by user.', 'AbortError');
    onProgress?.(`Reading ${batch[0].date} – ${batch[batch.length - 1].date}`, Math.round((done / total) * 100));
    const prompt = buildBatchPrompt(batch, skeleton.meta.youName, skeleton.meta.partnerName);
    const raw = await runPrompt(prompt, { engine, workerUrl, geminiKey, signal });
    const parsed = extractJson(raw);
    if (Array.isArray(parsed)) applyAiDayReadings(skeleton, parsed);
    done++;
    await onCheckpoint?.(skeleton);
  }

  onProgress?.('Synthesizing overall arc', Math.round((done / total) * 100));
  const arcLines = skeleton.days.map((d) => `${d.date} (${d.score}/10): ${d.tone_tag}`).join('\n').slice(0, 12000);
  const arcPrompt = [
    `Summarize the overall relationship/conversation arc between "${skeleton.meta.youName}" and "${skeleton.meta.partnerName}" across ${skeleton.meta.dayCount} days.`,
    'Return ONLY JSON: {"summary":"3-4 sentence arc summary","pillars":["pillar 1","pillar 2","pillar 3"],"turning_points":["YYYY-MM-DD: short note"]}',
    '',
    arcLines,
  ].join('\n');

  const arcRaw = await runPrompt(arcPrompt, { engine, workerUrl, geminiKey, signal });
  const arc = extractJson(arcRaw);
  skeleton.arc = arc;
  onProgress?.('Complete', 100);
  await onCheckpoint?.(skeleton);
  return arc;
}
