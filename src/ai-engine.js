// Multi-adapter zero-cost AI synthesis pipeline:
// 1. Cloudflare Worker (Gemini + Groq + OpenRouter free tiers)
// 2. Puter.js (user-pays free cloud AI)
// 3. Chrome Built-in LanguageModel (offline Gemini Nano)
// 4. Copy-Paste JSON packet fallback

function repairTruncatedJson(str) {
  let s = str.trim().replace(/,\s*$/, '');
  const stack = [];
  let inStr = false;
  let esc = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (esc) { esc = false; continue; }
    if (ch === '\\' && inStr) { esc = true; continue; }
    if (ch === '"') { inStr = !inStr; continue; }
    if (inStr) continue;
    if (ch === '{' || ch === '[') stack.push(ch);
    else if (ch === '}' && stack[stack.length - 1] === '{') stack.pop();
    else if (ch === ']' && stack[stack.length - 1] === '[') stack.pop();
  }
  if (inStr) s += '"';
  s = s.replace(/,\s*([}\]]?)$/, '$1');
  while (stack.length) {
    const open = stack.pop();
    s += open === '{' ? '}' : ']';
  }
  return s;
}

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
  if (start === -1) throw new Error('Model did not return valid JSON.');
  const slice = end > start ? cleaned.slice(start, end + 1) : cleaned.slice(start);
  try { return JSON.parse(slice); } catch {}
  try { return JSON.parse(repairTruncatedJson(cleaned.slice(start))); } catch {}
  throw new Error('Model did not return valid JSON.');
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

async function callWorker(prompt, workerUrl, signal, jsonMode = false) {
  const safeUrl = validateWorkerUrl(workerUrl);
  const res = await fetchWithRetry(safeUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(jsonMode ? { prompt, jsonMode: true } : { prompt }),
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
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`;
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
      providerName: 'Google Gemini API (gemini-3.5-flash-lite)',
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

export async function runPrompt(prompt, { engine = 'local', workerUrl = '', geminiKey = '', signal, jsonMode = false } = {}) {
  if (engine === 'local' || engine === 'none') {
    throw new Error('Local-only mode is active. Switch to Chrome AI or an external AI provider to run AI generation.');
  }
  if (engine === 'worker') return callWorker(prompt, workerUrl, signal, jsonMode);
  if (engine === 'gemini') return callDirectGemini(prompt, geminiKey, signal);
  if (engine === 'puter') return callPuter(prompt);
  if (engine === 'nano') return callChromeNano(prompt);

  // Auto cascade (zero-login): Worker -> Local Gemini Key -> Chrome Nano (never forces Puter signup)
  const errs = [];
  if (workerUrl) {
    try { return await callWorker(prompt, workerUrl, signal, jsonMode); } catch (e) { if (e.name === 'AbortError') throw e; errs.push(e.message); }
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

const NOISE_LINE_RE = /^(?:https?:\/\/\S+|.*\bsent an attachment\b.*|.*\bliked a message\b.*|.*\breacted\s+.+\s+to your message\b.*|.*\binvited you to join a blend\b.*|.*<media omitted>.*|ok+|k+|kk+|hm+|hmm+|ha+n?|no+|ye[sp]|ya|yup|nope)$/i;

function cleanExcerpts(msgs, maxLines = 48) {
  const clean = (msgs || []).filter((m) => {
    if (!m || m.isMediaOnly || !m.text) return false;
    const t = String(m.text).replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim();
    if (t.length < 4 || NOISE_LINE_RE.test(t)) return false;
    return true;
  });
  if (!clean.length) return [];
  if (clean.length <= maxLines) return clean;
  const third = Math.floor(maxLines / 3);
  const early = clean.slice(0, third);
  const midStart = Math.max(third, Math.floor((clean.length - third) / 2));
  const mid = clean.slice(midStart, midStart + third);
  const late = clean.slice(clean.length - (maxLines - early.length - mid.length));
  return [...early, ...mid, ...late];
}

function buildDayDigestFromMessages(day, byDateMsgs, avgDaily) {
  const raw = (byDateMsgs.get(day.date) || []).filter((m) => {
    if (!m || m.isMediaOnly || !m.text) return false;
    const t = String(m.text).replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim();
    return t.length >= 3 && !NOISE_LINE_RE.test(t);
  });
  if (raw.length) {
    const pick = raw.length <= 14 ? raw : [
      ...raw.slice(0, 5),
      ...raw.slice(Math.floor(raw.length / 2) - 2, Math.floor(raw.length / 2) + 2),
      ...raw.slice(-5),
    ];
    const lines = pick.map((m) => {
      const h = Number(String(m.time || '').slice(0, 2));
      const cue = Number.isFinite(h) ? (h < 5 ? 'late-night' : h < 12 ? 'morning' : h < 17 ? 'afternoon' : h < 22 ? 'evening' : 'night') : '';
      return `${cue ? `[${cue}] ` : ''}${m.sender}: ${String(m.text).replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim().slice(0, 130)}`;
    }).join('\n');
    const pace = day.total >= avgDaily * 1.4 ? 'busy' : day.total <= avgDaily * 0.5 ? 'quiet' : 'normal';
    return `DATE ${day.date} (${pace} day, ${day.total} msgs):\n${lines}`;
  }
  return String(day.digest || `DATE ${day.date} (${day.total} msgs)`).replace(/\[\d{1,2}:\d{2}\]/g, '').slice(0, 900);
}

function buildBatchPrompt(batchDays, youName, partnerName, { mode = '', avgDaily = 20, byDateMsgs = new Map() } = {}) {
  const digests = batchDays.map((d) => buildDayDigestFromMessages(d, byDateMsgs, avgDaily)).join('\n\n').slice(0, 26000);
  return [
    `You are Afterglow writing warm, vivid, plain-English daily story entries for "${youName}" and "${partnerName}".`,
    mode ? `Detected relationship context: ${mode} (never assume romance unless the chat itself clearly shows it).` : 'Infer the real relationship from tone and topics — never assume romance for family, friends, or work.',
    `Normal day for this chat averages ~${Math.max(1, Math.round(avgDaily))} messages; score each day (0.0–10.0) relative to THEIR normal.`,
    'Voice rules (critical):',
    '- Tell each day as a chronological story (how it started -> what shifted -> how it ended), linking cause and reply naturally.',
    '- NO robotic stat dumps ("2 texts (67%)", "Peak window 10:00–12:00", "Recurring words:"). NO timestamp spam ("at 20:08... at 22:13..."). Use natural cues ("early on", "later that evening", "late at night").',
    '- Native English & Hinglish (Romanised Hindi): understand phrases like "khana khaya", "code bhej dena", "exam dena" naturally. Never treat auxiliary verbs ("dena", "bhej", "karna") as topics.',
    '- Quiet days: keep it short and honest (2-3 crisp sentences, zero padding). Busy days: ~3-5 vivid sentences per perspective.',
    '- In "reading", explain what connects the day AND why it earned its score.',
    '- Weave 1-2 exact short quotes from the chat inside double quotes (never invent quotes or narrate "Liked a message" / attachments / URLs).',
    '- Return ONLY a valid JSON array with one object per date:',
    '[{"date":"YYYY-MM-DD","score":0.0,"tone_tag":"warm evocative 4-6 word headline","you_text":"storytelling sentences about ' + youName + '","partner_text":"storytelling sentences about ' + partnerName + '","reading":"story arc + score rationale","takeaways":["short plain observation 1","observation 2"],"topics":["real topic 1","real topic 2"]}]',
    '',
    digests,
  ].join('\n');
}

export async function generateUnifiedInsightsAI(messages = [], days = [], meta = {}, { engine = 'auto', workerUrl = '', geminiKey = '', signal } = {}) {
  const youName = meta?.youName || 'You';
  const partnerName = meta?.partnerName || 'Partner';
  const needName = isPlaceholderName(youName) || isPlaceholderName(partnerName);
  const sample = cleanExcerpts(messages, 54);
  if (sample.length < 4) return null;

  const vocativeLines = needName
    ? (messages || []).filter((m) => m?.text && /\b(?:hey|hi|hii|hello|sun|suno|oye|naam|call me|happy birthday|beta|beti|bhai|didi|yaar|sorry|thanks|bhej)\b/i.test(m.text)).slice(0, 16)
    : [];
  const merged = [...sample, ...vocativeLines].slice(0, 68);
  const excerptBlock = merged.map((m) => `[${m.date || ''}] ${m.sender}: ${String(m.text).replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim().slice(0, 130)}`).join('\n').slice(0, 18000);

  const avgMsgs = days.length ? Math.round(days.reduce((a, d) => a + (d.total || 0), 0) / days.length) : 0;
  const prompt = [
    `You are Afterglow's candid, warm, magazine-grade editor. Read these real excerpts between "${youName}" and "${partnerName}" (${days.length} active days, ~${avgMsgs} msgs/day average).`,
    'Write like a sharp, emotionally literate human — plain, friendly English anyone immediately understands.',
    'STRICT RULES:',
    '- FIRST infer the true relationship from tone, address terms, and topics (mother-son, parent-child, siblings, best friends, friend group, coworkers, romantic, exes, solo). NEVER assume romance without clear romantic evidence.',
    '- Understand English and Hinglish (Hindi typed in English) natively. Never treat helper verbs ("dena", "bhej", "karna", "lena", "baje", "aaspas") as topics.',
    '- ZERO robotic jargon (no "forensic", "p90", "bids", "reinit", "trajectory", "attachment", "avoidance"). ZERO word-count trivia. ZERO timestamp spam ("at 20:08").',
    '- Ignore metadata ("Liked a message", "sent an attachment", Spotify Blend invites, bare URLs).',
    '- Every quote you include MUST be copied verbatim from the excerpts below. If unsure, omit the quote.',
    needName ? `- Also try to identify the real first name of the placeholder speaker ("${isPlaceholderName(partnerName) ? partnerName : youName}") if clearly supported by direct address or self-intro.` : '- Set "recovered_name" to null.',
    'Return ONLY valid JSON matching this exact shape:',
    '{',
    '  "inferred_relationship": {"type":"family|friends|work|romantic|ex|solo|other","label":"e.g. Mother and Son","confidence":"high|medium|low","evidence":"short plain reason"},',
    '  "recovered_name": null or {"role":"partner|you","oldName":"Instagram user","newName":"FirstName","confidence":"high|medium","evidence":"exact quote"},',
    '  "mirror_report": {',
    '    "headline": "punchy 5-8 word editorial headline",',
    '    "verdict_line": "1 crisp warm sentence summing up the whole dynamic",',
    '    "voice_notes": {"mirror":"1 candid sentence","warmth":"1 warm caring sentence","coach":"1 practical friendly tip"},',
    '    "dynamic": "3-4 flowing sentences capturing how they really relate",',
    '    "shift_over_time": "2-3 plain sentences on how early vs recent chats feel",',
    '    "your_half": {"summary":"2 plain sentences about ' + youName + '","strength":"1 short sentence","blind_spot":"1 gentle honest sentence"},',
    '    "their_half": {"summary":"2 plain sentences about ' + partnerName + '","strength":"1 short sentence","blind_spot":"1 gentle honest sentence"},',
    '    "recurring_themes": ["real theme 1","real theme 2","real theme 3"],',
    '    "green_flags": [{"point":"warm specific strength","quote":"verbatim line","date":"YYYY-MM-DD","sender":"name"}],',
    '    "watch_outs": [{"point":"gentle honest friction or pattern","quote":"verbatim line","date":"YYYY-MM-DD","sender":"name"}],',
    '    "unspoken": ["1-2 subtle things underneath the surface"],',
    '    "next_moves": ["2 short friendly ideas to keep or try"],',
    '    "receipts": [{"label":"short moment label","quote":"verbatim line","date":"YYYY-MM-DD","sender":"name"}]',
    '  },',
    '  "deep_questions": [',
    '    {"num":1,"question":"When does this chat really come alive?","statPill":"short human label","prose":"2-3 vivid plain sentences"},',
    '    {"num":2,"question":"How do you two show up for each other?","statPill":"short human label","prose":"2-3 vivid plain sentences"},',
    '    {"num":3,"question":"What real topics keep coming back?","statPill":"short human label","prose":"2-3 vivid plain sentences"},',
    '    {"num":4,"question":"How has the vibe shifted over time?","statPill":"short human label","prose":"2-3 vivid plain sentences"}',
    '  ],',
    '  "verdict_override": {"title":"fun fitting 2-4 word vibe title","tagline":"1 memorable plain sentence","traits":["trait 1","trait 2","trait 3"]},',
    '  "quiz_moments": [',
    '    {"prompt":"fun question about an actual moment/inside joke/dynamic (NO date trivia)","options":["opt1","opt2","opt3","opt4"],"answer":0,"fact":"short warm punchline"}',
    '  ]',
    '}',
    '',
    'EXCERPTS:',
    excerptBlock,
  ].join('\n');

  const raw = await runPrompt(prompt, { engine, workerUrl, geminiKey, signal, jsonMode: true });
  return extractJson(raw);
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
    if (r.tone_tag || r.headline) day.tone_tag = String(r.headline || r.tone_tag);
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

export async function generateAfterglowAI(skeleton, { engine = 'auto', workerUrl = '', geminiKey = '', signal, onProgress, onCheckpoint, messages = [], maxBatches = 2 } = {}) {
  const batchSize = 12;
  const byDateMsgs = new Map();
  for (const m of messages || []) {
    if (!m?.date) continue;
    if (!byDateMsgs.has(m.date)) byDateMsgs.set(m.date, []);
    byDateMsgs.get(m.date).push(m);
  }
  const avgDaily = skeleton.days.length ? skeleton.days.reduce((a, d) => a + (d.total || 0), 0) / skeleton.days.length : 20;
  const batches = [];
  for (let i = 0; i < skeleton.days.length; i += batchSize) {
    const slice = skeleton.days.slice(i, i + batchSize);
    if (slice.some((d) => !d.aiEnriched)) batches.push(slice);
    if (maxBatches > 0 && batches.length >= maxBatches) break;
  }

  let done = 0;
  const total = batches.length + 1;
  for (const batch of batches) {
    if (signal?.aborted) throw new DOMException('AI polish cancelled by user.', 'AbortError');
    onProgress?.(`Reading ${batch[0].date} – ${batch[batch.length - 1].date}`, Math.round((done / total) * 100));
    const prompt = buildBatchPrompt(batch, skeleton.meta.youName, skeleton.meta.partnerName, {
      mode: skeleton.meta.mode || '',
      avgDaily,
      byDateMsgs,
    });
    const raw = await runPrompt(prompt, { engine, workerUrl, geminiKey, signal, jsonMode: true });
    const parsed = extractJson(raw);
    if (Array.isArray(parsed)) applyAiDayReadings(skeleton, parsed);
    done++;
    await onCheckpoint?.(skeleton);
  }

  if (!skeleton.arc?.summary) {
    onProgress?.('Synthesizing overall story', Math.round((done / total) * 100));
    const arcLines = skeleton.days.slice(0, 60).map((d) => `${d.date} (${d.score}/10): ${d.tone_tag}`).join('\n').slice(0, 12000);
    const arcPrompt = [
      `Summarize the real story between "${skeleton.meta.youName}" and "${skeleton.meta.partnerName}" across ${skeleton.meta.dayCount} days in warm, plain English (zero jargon or romance assumptions).`,
      'Return ONLY JSON: {"summary":"3-4 warm sentences","pillars":["real theme 1","real theme 2","real theme 3"],"turning_points":["YYYY-MM-DD: short plain note"]}',
      '',
      arcLines,
    ].join('\n');
    try {
      const arcRaw = await runPrompt(arcPrompt, { engine, workerUrl, geminiKey, signal, jsonMode: true });
      skeleton.arc = extractJson(arcRaw);
    } catch {}
  }
  onProgress?.('Complete', 100);
  await onCheckpoint?.(skeleton);
  return skeleton.arc;
}
