// Multi-adapter zero-cost AI synthesis pipeline:
// 1. Cloudflare Worker (Gemini + Groq + OpenRouter free tiers)
// 2. Direct Gemini API (BYO free key)
// 3. Puter.js (user-pays free cloud AI)
// 4. Chrome Built-in LanguageModel (offline Gemini Nano)
// 5. Copy-Paste JSON packet fallback

const DEFAULT_TEMPERATURE = 0.55;
const MIN_OUTPUT_TOKENS = 1024;
const MAX_OUTPUT_TOKENS = 8192;
const RETRYABLE_STATUSES = new Set([429, 502, 503, 504]);

function clampOutputTokens(raw) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return MAX_OUTPUT_TOKENS;
  return Math.min(MAX_OUTPUT_TOKENS, Math.max(MIN_OUTPUT_TOKENS, Math.round(n)));
}

function stripTrailingCommas(str) {
  let out = '';
  let inStr = false;
  let esc = false;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (esc) { out += ch; esc = false; continue; }
    if (ch === '\\' && inStr) { out += ch; esc = true; continue; }
    if (ch === '"') { inStr = !inStr; out += ch; continue; }
    if (!inStr && ch === ',') {
      let j = i + 1;
      while (j < str.length && /\s/.test(str[j])) j++;
      if (str[j] === '}' || str[j] === ']') continue;
    }
    out += ch;
  }
  return out;
}

function repairTruncatedJson(str) {
  let s = stripTrailingCommas(String(str || '').trim());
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
  if (inStr) {
    // Strip dangling odd backslash before closing string
    if (s.endsWith('\\')) s = s.slice(0, -1);
    s += '"';
  }
  // Drop dangling key/colon/comma tails in truncated objects (e.g. `,"foo":` or `,"foo"`)
  s = s.replace(/,\s*$/, '');
  if (stack[stack.length - 1] === '{') {
    s = s.replace(/,\s*"(?:\\.|[^"\\])*"\s*:\s*$/, '');
    s = s.replace(/,\s*"(?:\\.|[^"\\])*"\s*$/, '');
    s = s.replace(/{\s*"(?:\\.|[^"\\])*"\s*:\s*$/, '{');
  }
  s = s.replace(/,\s*$/, '');
  s = stripTrailingCommas(s);
  while (stack.length) {
    const open = stack.pop();
    s += open === '{' ? '}' : ']';
  }
  return s;
}

function salvageTruncatedArray(str) {
  const start = str.indexOf('[');
  if (start === -1) return null;
  let lastGood = -1;
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < str.length; i++) {
    const ch = str[i];
    if (esc) { esc = false; continue; }
    if (ch === '\\' && inStr) { esc = true; continue; }
    if (ch === '"') { inStr = !inStr; continue; }
    if (inStr) continue;
    if (ch === '[' || ch === '{') depth++;
    else if (ch === '}' || ch === ']') {
      depth--;
      if (depth === 1 && ch === '}') lastGood = i;
    }
  }
  if (lastGood <= start) return null;
  try {
    return JSON.parse(stripTrailingCommas(`${str.slice(start, lastGood + 1)}]`));
  } catch {
    return null;
  }
}

export function extractJson(raw) {
  const cleaned = String(raw || '')
    .replace(/^\uFEFF/, '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/```(?:json|JSON)?\s*/g, '')
    .replace(/```\s*/g, '')
    .trim();

  const startArr = cleaned.indexOf('[');
  const startObj = cleaned.indexOf('{');
  let start = -1;
  let end = -1;
  let isArrayRoot = false;
  if (startArr !== -1 && (startObj === -1 || startArr < startObj)) {
    start = startArr;
    end = cleaned.lastIndexOf(']');
    isArrayRoot = true;
  } else if (startObj !== -1) {
    start = startObj;
    end = cleaned.lastIndexOf('}');
  }
  if (start === -1) throw new Error('Model did not return valid JSON.');

  const tail = cleaned.slice(start);
  const slice = end > start ? cleaned.slice(start, end + 1) : tail;
  const candidates = [slice, stripTrailingCommas(slice)];
  for (const c of candidates) {
    try { return JSON.parse(c); } catch {}
  }
  if (isArrayRoot) {
    const salvaged = salvageTruncatedArray(tail);
    if (Array.isArray(salvaged) && salvaged.length) return salvaged;
  }
  try { return JSON.parse(repairTruncatedJson(tail)); } catch {}
  if (end > start) {
    try { return JSON.parse(repairTruncatedJson(slice)); } catch {}
  }
  throw new Error('Model did not return valid JSON.');
}

function abortableDelay(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException('Request cancelled by user.', 'AbortError'));
    const onAbort = () => {
      clearTimeout(t);
      reject(new DOMException('Request cancelled by user.', 'AbortError'));
    };
    const t = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function parseRetryAfterMs(res, attempt) {
  const raw = res?.headers?.get?.('Retry-After');
  const sec = raw ? Number(raw) : NaN;
  if (Number.isFinite(sec) && sec > 0) return Math.min(8000, Math.round(sec * 1000));
  const base = 1200 * Math.pow(2, attempt);
  const jitter = Math.floor(Math.random() * 400);
  return Math.min(8000, base + jitter);
}

async function fetchWithRetry(url, options, signal, label, maxRetries = 2) {
  let attempt = 0;
  while (true) {
    if (signal?.aborted) throw new DOMException('Request cancelled by user.', 'AbortError');
    const opts = signal ? { ...options, signal } : options;
    let res;
    try {
      res = await fetch(url, opts);
    } catch (err) {
      if (err?.name === 'AbortError') throw err;
      if (attempt < maxRetries) {
        await abortableDelay(parseRetryAfterMs(null, attempt), signal);
        attempt++;
        continue;
      }
      throw new Error(`${label} network error: ${err?.message || 'request failed'}`);
    }

    if (!RETRYABLE_STATUSES.has(res.status)) return res;

    // Don't retry non-retryable daily quota caps returned by the Worker
    if (res.status === 429) {
      const cloned = await res.clone().json().catch(() => null);
      if (cloned && (cloned.retryable === false || cloned.code === 'RATE_LIMIT_DAILY')) {
        return res;
      }
    }

    if (attempt >= maxRetries) {
      if (res.status === 429) {
        throw new Error(`${label} is rate-limited (HTTP 429). Wait a moment or use local mode / Copy-Paste.`);
      }
      throw new Error(`${label} is temporarily unavailable (HTTP ${res.status}). Please retry in a moment.`);
    }
    const waitMs = parseRetryAfterMs(res, attempt);
    attempt++;
    await abortableDelay(waitMs, signal);
  }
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

async function callWorker(prompt, workerUrl, signal, jsonMode = false, maxOutputTokens = MAX_OUTPUT_TOKENS) {
  const safeUrl = validateWorkerUrl(workerUrl);
  const payload = { prompt, maxOutputTokens: clampOutputTokens(maxOutputTokens) };
  if (jsonMode) payload.jsonMode = true;
  const res = await fetchWithRetry(safeUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  }, signal, 'Worker');
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Worker HTTP ${res.status}`);
    err.status = res.status;
    if (data.code) err.code = data.code;
    throw err;
  }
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

async function callDirectGemini(prompt, apiKey, signal, jsonMode = false, maxOutputTokens = MAX_OUTPUT_TOKENS) {
  if (!apiKey) throw new Error('No Gemini API key configured.');
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`;
  const generationConfig = {
    temperature: DEFAULT_TEMPERATURE,
    maxOutputTokens: clampOutputTokens(maxOutputTokens),
  };
  if (jsonMode) generationConfig.responseMimeType = 'application/json';
  const res = await fetchWithRetry(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig,
    }),
  }, signal, 'Gemini API');
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error?.message || `Gemini HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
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

export async function runPrompt(prompt, { engine = 'local', workerUrl = '', geminiKey = '', signal, jsonMode = false, maxOutputTokens = MAX_OUTPUT_TOKENS } = {}) {
  if (engine === 'local' || engine === 'none') {
    throw new Error('Local-only mode is active. Switch to Chrome AI or an external AI provider to run AI generation.');
  }
  if (engine === 'worker') return callWorker(prompt, workerUrl, signal, jsonMode, maxOutputTokens);
  if (engine === 'gemini') return callDirectGemini(prompt, geminiKey, signal, jsonMode, maxOutputTokens);
  if (engine === 'puter') return callPuter(prompt);
  if (engine === 'nano') return callChromeNano(prompt);

  // Auto cascade (zero-login): Worker -> Local Gemini Key -> Chrome Nano (never forces Puter signup)
  const errs = [];
  if (workerUrl) {
    try { return await callWorker(prompt, workerUrl, signal, jsonMode, maxOutputTokens); } catch (e) { if (e.name === 'AbortError') throw e; errs.push(e.message); }
  }
  if (geminiKey) {
    try { return await callDirectGemini(prompt, geminiKey, signal, jsonMode, maxOutputTokens); } catch (e) { if (e.name === 'AbortError') throw e; errs.push(e.message); }
  }
  if (globalThis.LanguageModel || globalThis.ai?.languageModel) {
    try { return await callChromeNano(prompt); } catch (e) { errs.push(e.message); }
  }
  throw new Error(errs.join(' · ') || 'No zero-login AI engine configured yet. Add a Worker URL, free Gemini key, or use Copy-Paste.');
}

function isPlaceholderName(name) {
  return /^(?:instagram[\s_]+user|facebook[\s_]+user|deleted[\s_]+user|unknown|partner)(?:\s*\d+)?$/i.test(String(name || '').trim());
}

const NOISE_LINE_RE = /^(?:https?:\/\/\S+|.*\bsent an attachment\b.*|.*\bliked a message\b.*|.*\breacted\s+.+\s+to your message\b.*|.*\binvited you to join a blend\b.*|.*<media omitted>.*|.*this message was deleted.*|.*you deleted this message.*|.*messages and calls are end-to-end encrypted.*|.*changed the (?:chat|group|theme|nickname).*|.*set the nickname for.*|.*missed (?:voice|video|audio) call.*|.*started a (?:video|audio) call.*|.*joined using this group's invite link.*|ok+|k+|kk+|hm+|hmm+|ha+n?|no+|ye[sp]|ya|yup|nope)$/i;

const SENSITIVE_LINE_RE = /\b(?:\d{4,8}\s+is\s+your\s+(?:otp|verification|security)\s+code|one[- ]time\s+password|otp\s*(?:is|:)\s*\d{4,8}|debited\s+(?:by|for|inr|rs)|credited\s+(?:by|to|inr|rs)|a\/c\s*(?:no\.?|ending|\*+)|card\s+ending\s+\d{4}|cvv\b)\b/i;

function cleanTextForPrompt(text, maxLen = 160) {
  return String(text || '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function isUsableConversationMessage(m) {
  if (!m || m.isMediaOnly || !m.text) return false;
  const t = cleanTextForPrompt(m.text, 400);
  if (t.length < 3) return false;
  if (NOISE_LINE_RE.test(t) || SENSITIVE_LINE_RE.test(t)) return false;
  return true;
}

function dayPartCue(timeStr) {
  const raw = String(timeStr || '').trim();
  const h = Number(raw.slice(0, 2));
  if (!Number.isFinite(h) || h < 0 || h > 23) return '';
  if (h < 5) return 'late-night';
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  if (h < 22) return 'evening';
  return 'night';
}

function cleanExcerpts(msgs, maxLines = 72) {
  const clean = (msgs || []).filter((m) => {
    if (!isUsableConversationMessage(m)) return false;
    return cleanTextForPrompt(m.text, 300).length >= 4;
  });
  if (!clean.length) return [];
  if (clean.length <= maxLines) return clean;
  // Stratified sampling across the full archive timeline
  const buckets = Math.min(5, maxLines);
  const per = Math.floor(maxLines / buckets);
  const picked = [];
  for (let b = 0; b < buckets; b++) {
    const count = b === buckets - 1 ? maxLines - picked.length : per;
    const ratio = buckets > 1 ? b / (buckets - 1) : 0;
    const start = Math.max(0, Math.min(clean.length - count, Math.floor((clean.length - count) * ratio)));
    picked.push(...clean.slice(start, start + count));
  }
  return picked;
}

const ERRAND_NOISE_RE = /\b(?:otp|one[\s-]?time[\s-]?password|verification\s+code|login\s+code|auth\s+code|security\s+code|passcode|pin\s+number|cvv|upi|gpay|phonepe|paytm|neft|imps|ifsc|tracking\s+(?:id|no|number)|awb|order\s+(?:id|no)|delivery\s+(?:code|otp)|wifi\s+password|hotspot\s+password|password\s+is|code\s+bhej|otp\s+bhej|otp\s+aaya|otp\s+de|send\s+otp)\b/i;

function isErrandMessage(m) {
  const t = String(m?.text || '').trim();
  return t.length > 0 && ERRAND_NOISE_RE.test(t);
}

function buildArchiveProportionSummary(messages, days) {
  const total = Math.max(1, (messages || []).length);
  const byMonth = new Map();
  let errandCount = 0;
  const errandDays = new Set();
  for (const m of messages || []) {
    if (!m || m.isMediaOnly) continue;
    const ym = String(m.date || '').slice(0, 7);
    if (ym) byMonth.set(ym, (byMonth.get(ym) || 0) + 1);
    if (isErrandMessage(m)) {
      errandCount++;
      if (m.date) errandDays.add(m.date);
    }
  }
  const monthLine = [...byMonth.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(-12).map(([ym, c]) => `${ym}:${c}`).join(', ');
  const errandPct = Math.round((errandCount / total) * 1000) / 10;
  const lines = [
    `FULL-ARCHIVE PROPORTIONS (computed across 100% of ${total.toLocaleString()} messages and ${(days || []).length} active days):`,
    monthLine ? `- Monthly volume: ${monthLine}` : '',
    errandCount > 0 ? `- Logistical errands (OTP/codes/UPI/passwords/tracking): ${errandCount} msgs (${errandPct}% of archive across ${errandDays.size} day(s)). DO NOT make the report, verdict, headline, or recurring themes about OTPs/codes/UPI unless it is genuinely >25% of the entire conversation — treat small counts as minor passing errands and focus on what the relationship is ACTUALLY about.` : '',
    '- Rule: Weight themes by how many DISTINCT DAYS/MONTHS they appear across, NEVER by a single busy day or one-off errand.',
  ].filter(Boolean);
  return lines.join('\n');
}

function buildExcerptBlock(messages, meta, { maxLines = 110, maxChars = 26000 } = {}) {
  const youName = meta?.youName || 'You';
  const partnerName = meta?.partnerName || 'Partner';
  const needName = isPlaceholderName(youName) || isPlaceholderName(partnerName);
  // Exclude one-off OTP/UPI/code errand lines from dominating the representative sample
  const substantive = (messages || []).filter((m) => isUsableConversationMessage(m) && !isErrandMessage(m));
  const pool = substantive.length >= Math.min(8, maxLines) ? substantive : (messages || []).filter(isUsableConversationMessage);

  // Per-day cap so one single busy day or errand thread cannot hijack the entire sample
  const dayCount = new Set(pool.map((m) => m.date).filter(Boolean)).size || 1;
  const perDayCap = dayCount >= 20 ? 3 : dayCount >= 8 ? 5 : 12;
  const dayUsed = new Map();
  const capped = [];
  for (const m of pool) {
    const dt = m.date || 'unknown';
    const used = dayUsed.get(dt) || 0;
    if (used >= perDayCap) continue;
    dayUsed.set(dt, used + 1);
    capped.push(m);
  }
  const source = capped.length >= 8 ? capped : pool;
  const sample = cleanExcerpts(source, maxLines);
  const vocativeLines = needName
    ? pool.filter((m) => /\b(?:hey|hi|hii|hello|sun|suno|oye|naam|call me|happy birthday|beta|beti|bhai|didi|yaar|sorry|thanks)\b/i.test(m.text)).slice(0, 14)
    : [];
  const seen = new Set();
  const merged = [];
  for (const m of [...sample, ...vocativeLines]) {
    const k = `${m.date}|${m.time}|${m.sender}|${String(m.text).slice(0, 40)}`;
    if (seen.has(k)) continue;
    seen.add(k);
    merged.push(m);
    if (merged.length >= maxLines + 12) break;
  }
  const header = buildArchiveProportionSummary(messages, []);
  const lines = merged
    .sort((a, b) => `${a.date || ''} ${a.time || ''}`.localeCompare(`${b.date || ''} ${b.time || ''}`))
    .map((m) => {
      const cue = dayPartCue(m.time);
      const tag = [m.date || '', cue].filter(Boolean).join(' · ');
      return `[${tag}] ${m.sender}: ${cleanTextForPrompt(m.text, 160)}`;
    })
    .join('\n');
  return `${header}\n\nREPRESENTATIVE EXCERPTS ACROSS THE FULL TIMELINE:\n${lines}`.slice(0, maxChars);
}

const SHARED_EDITORIAL_RULES = [
  '- FIRST infer the real relationship from tone, address terms, and topics (mother-son, father-child, siblings, best friends, friend group, coworkers, romantic, exes, solo). NEVER assume romance unless the chat itself clearly shows it.',
  '- Understand English and Hinglish (Romanised Hindi) natively (e.g., "khana khaya", "kal milte hain", "paper kaisa gaya"). Never treat helper verbs ("dena", "bhej", "karna", "lena", "hona", "raha", "baje", "aaspas") as topics.',
  '- PROPORTION DISCIPLINE (CRITICAL): Never fixate on a small 1-day errand (like OTPs, verification codes, UPI/payments, links, passwords, or delivery pings) and pretend the whole relationship is about it. Weigh themes by how many DIFFERENT days and months they recur across.',
  '- Write warm, clear, plain English — rich, detailed, and specific, yet effortless for anyone to read. Think thoughtful magazine feature meets a caring friend reading your archive with you.',
  '- ZERO robotic jargon (never say "forensic", "p90", "bids", "reinit", "trajectory", "attachment style", "avoidance", "sentiment score", "token", "metric"). ZERO word-count trivia ("423 words", "67% of texts"). ZERO timestamp spam ("at 20:08... at 22:13..."). Use natural cues ("early in the day", "later that evening", "late at night").',
  '- Ignore app metadata ("Liked a message", "sent an attachment", Spotify Blend invites, deleted notices, bare URLs) and never reveal sensitive codes/OTPs/bank details.',
  '- Every quote you include MUST be copied verbatim from the excerpts below. If unsure, omit the quote rather than inventing or paraphrasing.',
];

export async function inferMissingNamesWithAI(skeleton, messages = [], { engine = 'auto', workerUrl = '', geminiKey = '', signal } = {}) {
  const youPlaceholder = isPlaceholderName(skeleton?.meta?.youName);
  const partnerPlaceholder = isPlaceholderName(skeleton?.meta?.partnerName);
  if (!youPlaceholder && !partnerPlaceholder) return null;
  const targetRole = partnerPlaceholder ? 'partner' : 'you';
  const targetLabel = partnerPlaceholder ? skeleton.meta.partnerName : skeleton.meta.youName;
  const otherLabel = partnerPlaceholder ? skeleton.meta.youName : skeleton.meta.partnerName;
  const nonMeta = (messages || []).filter((m) => isUsableConversationMessage(m) && cleanTextForPrompt(m.text, 160).length >= 4);
  if (!nonMeta.length) return null;
  const vocativeRe = /\b(?:hey|hi|hii|hello|yo|bye|gm|gn|sorry|thanks|thank\s+you|happy\s+birthday|listen|sun|suno|oye|call\s+me|my\s+name\s+is|i'?m|i\s+am|naam|bhej|beta|beti|bhai|didi|yaar)\b/i;
  const priority = nonMeta.filter((m) => vocativeRe.test(m.text)).slice(0, 45);
  const sample = [...priority, ...nonMeta.slice(0, 15)].slice(0, 55);
  const lines = sample.map((m) => `[${m.date || ''}] ${m.sender}: ${cleanTextForPrompt(m.text, 140)}`).join('\n');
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
    const raw = await runPrompt(prompt, { engine, workerUrl, geminiKey, signal, jsonMode: true, maxOutputTokens: 1024 });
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

function normalizeThemes(rawThemes) {
  if (!Array.isArray(rawThemes)) return { structured: [], list: [] };
  const structured = rawThemes
    .map((t) => {
      if (typeof t === 'string') {
        const clean = t.trim();
        return clean ? { title: clean, detail: '' } : null;
      }
      const title = String(t?.title || t?.theme || '').trim();
      const detail = String(t?.detail || t?.note || '').trim();
      if (!title && !detail) return null;
      return { title: title || detail.slice(0, 42), detail };
    })
    .filter(Boolean)
    .slice(0, 6);
  const list = structured.map((t) => (t.detail ? `${t.title} — ${t.detail}` : t.title));
  return { structured, list };
}

function buildCoreStoryAndMirrorPrompt(messages, days, meta, excerptBlock) {
  const youName = meta?.youName || 'You';
  const partnerName = meta?.partnerName || 'Partner';
  const needName = isPlaceholderName(youName) || isPlaceholderName(partnerName);
  const avgMsgs = days.length ? Math.round(days.reduce((a, d) => a + (d.total || 0), 0) / days.length) : 0;
  const dateRange = days.length ? `${days[0].date} to ${days[days.length - 1].date}` : 'unknown range';

  return [
    `You are Afterglow's candid, warm, magazine-grade editor writing a thorough, deeply human portrait of the conversation between "${youName}" and "${partnerName}" (${days.length} active days, ${dateRange}, around ${avgMsgs} messages on an average day — quiet background context only, do NOT recite counts).`,
    'Let the prose breathe. Take your time to paint a vivid, specific, genuinely insightful picture grounded in real moments from the chat.',
    'RULES:',
    ...SHARED_EDITORIAL_RULES,
    needName ? `- Try to recover the real first name of the placeholder speaker ("${isPlaceholderName(partnerName) ? partnerName : youName}") if clearly supported by direct address or self-intro.` : '- Set "recovered_name" to null.',
    'Return ONLY valid JSON matching this exact shape:',
    '{',
    '  "inferred_relationship": {"type":"family|friends|work|romantic|ex|solo|other","label":"e.g. Mother and Son","confidence":"high|medium|low","evidence":"1-2 clear plain sentences explaining why"},',
    '  "recovered_name": null,',
    '  "story_arc": {',
    '    "headline": "vivid 6-10 word story headline",',
    '    "summary": "5-7 rich, flowing plain-English sentences telling the whole story of this chat from start to latest",',
    '    "pillars": [{"title":"real recurring theme","detail":"1-2 warm sentences explaining how it shows up"}],',
    '    "turning_points": [{"date":"YYYY-MM-DD","title":"short vivid moment title","note":"1-2 plain sentences on what shifted"}],',
    '    "vibe_summary": "2-3 warm plain sentences capturing the everyday feel of talking to each other"',
    '  },',
    '  "mirror_report": {',
    '    "headline": "vivid 6-10 word editorial title",',
    '    "verdict_line": "2 clear, warm sentences summing up the heart of this dynamic",',
    '    "voice_notes": {',
    '      "mirror": "2-3 candid, perceptive plain-English sentences telling the gentle truth",',
    '      "warmth": "2-3 warm, caring sentences highlighting what feels genuinely good here",',
    '      "coach": "2-3 practical, friendly sentences offering grounded perspective"',
    '    },',
    '    "dynamic": "5-7 flowing plain-English sentences capturing how these two really show up and relate",',
    '    "shift_over_time": "3-5 plain sentences comparing early vs middle vs recent chats without inventing causes",',
    '    "your_half": {',
    `      "summary": "3-5 vivid plain sentences about how ${youName} shows up in this chat",`,
    '      "strength": "2 warm specific sentences",',
    '      "blind_spot": "2 gentle, honest sentences"',
    '    },',
    '    "their_half": {',
    `      "summary": "3-5 vivid plain sentences about how ${partnerName} shows up in this chat",`,
    '      "strength": "2 warm specific sentences",',
    '      "blind_spot": "2 gentle, honest sentences"',
    '    },',
    '    "recurring_themes": [{"title":"real theme (4-6 themes total)","detail":"1-2 plain sentences grounded in the chat"}],',
    '    "green_flags": [{"point":"2 warm specific sentences (3-5 items)","quote":"verbatim line","date":"YYYY-MM-DD","sender":"name"}],',
    '    "watch_outs": [{"point":"2 gentle honest sentences (2-4 items)","quote":"verbatim line","date":"YYYY-MM-DD","sender":"name"}],',
    '    "unspoken": ["2-3 perceptive 1-2 sentence observations about what sits quietly underneath the surface"],',
    '    "next_moves": ["3 practical, warm 1-2 sentence ideas to keep or try"],',
    '    "receipts": [{"label":"short moment label (4-6 items)","quote":"verbatim line","date":"YYYY-MM-DD","sender":"name"}]',
    '  }',
    '}',
    '',
    'EXCERPTS:',
    excerptBlock,
  ].join('\n');
}

function buildDeepVerdictQuizPrompt(messages, days, meta, excerptBlock) {
  const youName = meta?.youName || 'You';
  const partnerName = meta?.partnerName || 'Partner';
  const avgMsgs = days.length ? Math.round(days.reduce((a, d) => a + (d.total || 0), 0) / days.length) : 0;
  const dateRange = days.length ? `${days[0].date} to ${days[days.length - 1].date}` : 'unknown range';

  return [
    `You are Afterglow's warm, razor-sharp storyteller reading the chat between "${youName}" and "${partnerName}" (${days.length} active days, ${dateRange}, around ${avgMsgs} messages on an average day — quiet context only, never recite counts robotically).`,
    'Write a rich, specific, plain-English deep reading, playful lenses, fitting vibe verdict, and a genuinely fun quiz built from real moments and inside jokes (ZERO boring date trivia).',
    'RULES:',
    ...SHARED_EDITORIAL_RULES,
    '- For "big_questions", write 4-6 vivid plain-English sentences per question with 1-3 real verbatim evidence lines.',
    '- For "keep_stop_ask", give 3-6 sharp items tagged exactly "KEEP", "STOP", or "ASK", each with 2 rich friendly sentences.',
    '- For "patterns" (4-6 items) and "story_lenses" (3-5 items), replace clinical psychology labels with warm everyday observations anyone recognizes immediately.',
    '- For "quiz_questions", create 8-10 fun, specific multiple-choice questions about actual moments, phrases, habits, and reactions from the excerpts — NO "what date did X happen" trivia.',
    'Return ONLY valid JSON matching this exact shape:',
    '{',
    '  "deep_reading": {',
    '    "headline": "warm 6-10 word deep-reading headline",',
    '    "subhead": "2 plain inviting sentences introducing what stands out in this archive",',
    '    "big_questions": [',
    '      {"num":1,"question":"When does this chat really come alive?","statPill":"short warm human label","prose":"4-6 vivid plain-English sentences","evidence":[{"sender":"name","date":"YYYY-MM-DD","text":"verbatim line"}]},',
    '      {"num":2,"question":"How do you two show up for each other?","statPill":"short warm human label","prose":"4-6 vivid plain-English sentences","evidence":[{"sender":"name","date":"YYYY-MM-DD","text":"verbatim line"}]},',
    '      {"num":3,"question":"What real topics and worries keep coming back?","statPill":"short warm human label","prose":"4-6 vivid plain-English sentences","evidence":[{"sender":"name","date":"YYYY-MM-DD","text":"verbatim line"}]},',
    '      {"num":4,"question":"How has the vibe shifted from start to now?","statPill":"short warm human label","prose":"4-6 vivid plain-English sentences","evidence":[{"sender":"name","date":"YYYY-MM-DD","text":"verbatim line"}]}',
    '    ],',
    '    "keep_stop_ask": {',
    '      "title": "A few honest notes worth keeping in mind",',
    '      "items": [{"tag":"KEEP|STOP|ASK","text":"2 rich, caring, plain sentences"}]',
    '    },',
    '    "shift_summary": "3-4 plain sentences summarizing how the conversation evolved",',
    '    "patterns": [{"title":"memorable everyday pattern title (4-6 items)","tag":"short plain tag","prose":"2-3 plain sentences explaining how it plays out","quote":"verbatim line","date":"YYYY-MM-DD","sender":"name"}],',
    '    "rituals": [{"title":"real habit or check-in (2-4 items)","detail":"2 warm plain sentences"}]',
    '  },',
    '  "story_lenses": [{"title":"plain-English observation title (3-5 items)","summary":"2-3 warm non-clinical sentences","tag":"short human tag"}],',
    '  "verdict_override": {',
    '    "title": "fun fitting 2-4 word vibe title",',
    '    "tagline": "2 rich memorable plain sentences",',
    '    "traits": ["plain trait 1","plain trait 2","plain trait 3","plain trait 4"],',
    '    "caveat": "1 friendly plain sentence noting this is a warm reading of text messages, not the whole life behind them"',
    '  },',
    '  "quiz_questions": [',
    '    {"prompt":"fun specific question about a real moment/habit/phrase (8-10 items)","options":["opt1","opt2","opt3","opt4"],"answer":0,"fact":"1-2 warm punchy sentences"}',
    '  ],',
    '  "reflection_prompt": "1 thoughtful, gentle question for the reader to sit with"',
    '}',
    '',
    'EXCERPTS:',
    excerptBlock,
  ].join('\n');
}

export async function generateCoreStoryAndMirrorAI(messages = [], days = [], meta = {}, { engine = 'auto', workerUrl = '', geminiKey = '', signal } = {}) {
  const sample = cleanExcerpts(messages, 4);
  if (sample.length < 4) return null;
  const excerptBlock = buildExcerptBlock(messages, meta, { maxLines: 84, maxChars: 24000 });
  const prompt = buildCoreStoryAndMirrorPrompt(messages, days, meta, excerptBlock);
  const raw = await runPrompt(prompt, { engine, workerUrl, geminiKey, signal, jsonMode: true, maxOutputTokens: MAX_OUTPUT_TOKENS });
  const parsed = extractJson(raw);
  if (parsed?.mirror_report) {
    const { structured, list } = normalizeThemes(parsed.mirror_report.recurring_themes);
    if (structured.length) {
      parsed.mirror_report.recurring_themes = structured;
      parsed.mirror_report.recurring_themes_list = list;
    }
  }
  return parsed;
}

export async function generateDeepVerdictQuizAI(messages = [], days = [], meta = {}, { engine = 'auto', workerUrl = '', geminiKey = '', signal } = {}) {
  const sample = cleanExcerpts(messages, 4);
  if (sample.length < 4) return null;
  const excerptBlock = buildExcerptBlock(messages, meta, { maxLines: 84, maxChars: 24000 });
  const prompt = buildDeepVerdictQuizPrompt(messages, days, meta, excerptBlock);
  const raw = await runPrompt(prompt, { engine, workerUrl, geminiKey, signal, jsonMode: true, maxOutputTokens: MAX_OUTPUT_TOKENS });
  return extractJson(raw);
}

export async function generateUnifiedInsightsAI(messages = [], days = [], meta = {}, { engine = 'auto', workerUrl = '', geminiKey = '', signal, onProgress } = {}) {
  const sample = cleanExcerpts(messages, 4);
  if (sample.length < 4) return null;

  const opts = { engine, workerUrl, geminiKey, signal };
  onProgress?.('Reading your story and big-picture dynamic…', 15);

  const [resA, resB] = await Promise.allSettled([
    generateCoreStoryAndMirrorAI(messages, days, meta, opts),
    generateDeepVerdictQuizAI(messages, days, meta, opts),
  ]);

  if (signal?.aborted) throw new DOMException('Request cancelled by user.', 'AbortError');

  let core = resA.status === 'fulfilled' ? resA.value : null;
  let deep = resB.status === 'fulfilled' ? resB.value : null;

  // Sequential retry if one side hit a transient error (e.g. burst 429)
  if (!core && resA.reason?.name !== 'AbortError') {
    onProgress?.('Retrying story portrait…', 45);
    try {
      await abortableDelay(1200, signal);
      core = await generateCoreStoryAndMirrorAI(messages, days, meta, opts);
    } catch (e) {
      if (e?.name === 'AbortError') throw e;
    }
  }
  if (!deep && resB.reason?.name !== 'AbortError') {
    onProgress?.('Retrying deep reading and quiz…', 70);
    try {
      await abortableDelay(1200, signal);
      deep = await generateDeepVerdictQuizAI(messages, days, meta, opts);
    } catch (e) {
      if (e?.name === 'AbortError') throw e;
    }
  }

  if (!core && !deep) {
    throw resA.reason || resB.reason || new Error('Could not generate AI insights right now.');
  }

  onProgress?.('Story portrait ready', 100);

  const deepReading = deep?.deep_reading || null;
  const bigQuestions = Array.isArray(deepReading?.big_questions)
    ? deepReading.big_questions.slice(0, 4)
    : (Array.isArray(deep?.deep_questions) ? deep.deep_questions.slice(0, 4) : []);
  const quizQuestions = Array.isArray(deep?.quiz_questions)
    ? deep.quiz_questions.slice(0, 10)
    : (Array.isArray(deep?.quiz_moments) ? deep.quiz_moments.slice(0, 10) : []);

  return {
    inferred_relationship: core?.inferred_relationship || null,
    recovered_name: core?.recovered_name || null,
    story_arc: core?.story_arc || null,
    mirror_report: core?.mirror_report || null,
    deep_reading: deepReading,
    story_lenses: Array.isArray(deep?.story_lenses) ? deep.story_lenses.slice(0, 5) : [],
    verdict_override: deep?.verdict_override || null,
    quiz_questions: quizQuestions,
    reflection_prompt: typeof deep?.reflection_prompt === 'string' ? deep.reflection_prompt : '',
    // Backward-compatible aliases for existing callers
    deep_questions: bigQuestions,
    quiz_moments: quizQuestions,
  };
}

function getCleanDayMessages(day, byDateMsgs) {
  return (byDateMsgs.get(day.date) || []).filter(isUsableConversationMessage);
}

function buildDayDigestFromMessages(day, byDateMsgs, avgDaily) {
  const raw = getCleanDayMessages(day, byDateMsgs);
  if (raw.length) {
    const pick = raw.length <= 20 ? raw : [
      ...raw.slice(0, 6),
      ...raw.slice(Math.max(6, Math.floor(raw.length / 2) - 4), Math.max(6, Math.floor(raw.length / 2) - 4) + 8),
      ...raw.slice(-6),
    ];
    // Deduplicate while preserving chronological order
    const seen = new Set();
    const chosen = [];
    for (const m of pick) {
      const k = `${m.time || ''}|${m.sender}|${String(m.text).slice(0, 32)}`;
      if (seen.has(k)) continue;
      seen.add(k);
      chosen.push(m);
    }
    const lines = chosen.map((m) => {
      const cue = dayPartCue(m.time);
      return `${cue ? `[${cue}] ` : ''}${m.sender}: ${cleanTextForPrompt(m.text, 150)}`;
    }).join('\n');
    const pace = raw.length <= 5
      ? 'very quiet'
      : day.total >= avgDaily * 1.4
        ? 'busy'
        : day.total <= avgDaily * 0.5
          ? 'quiet'
          : 'normal';
    const mediaHint = (day.mediaCount || 0) > 0 ? ', includes shared media' : '';
    return `DATE ${day.date} (context: ${pace} day${mediaHint}; ${raw.length} written lines shown from ${day.total} total — do NOT recite counts):\n${lines}`;
  }
  return String(day.digest || `DATE ${day.date} (quiet day)`)
    .replace(/\[\d{1,2}:\d{2}\]/g, '')
    .replace(/https?:\/\/\S+/g, '')
    .slice(0, 1200);
}

function buildBatchPrompt(batchDays, youName, partnerName, { mode = '', avgDaily = 20, byDateMsgs = new Map() } = {}) {
  const digests = batchDays.map((d) => buildDayDigestFromMessages(d, byDateMsgs, avgDaily)).join('\n\n').slice(0, 34000);
  return [
    `You are Afterglow writing rich, warm, plain-English daily diary entries for "${youName}" and "${partnerName}".`,
    mode ? `Detected relationship context: ${mode} (never assume romance unless the chat itself clearly shows it).` : 'Infer the real relationship from tone and topics — never assume romance for family, friends, or work.',
    `For quiet background calibration only: a typical day in this chat averages around ${Math.max(1, Math.round(avgDaily))} messages. Score each day (0.0–10.0) relative to THEIR normal.`,
    'Voice & depth rules (critical):',
    '- Write like a caring, observant friend telling the story of the day in order: how it started -> what shifted -> how it ended, connecting action and reply naturally.',
    '- Busy or normal days: give real room to breathe — "you_text": 4-6 vivid plain sentences (~450-650 chars), "partner_text": 4-6 vivid plain sentences (~450-650 chars), "reading": 4-5 flowing sentences (~380-550 chars) explaining what connects the day AND why the score matches this chat\'s normal.',
    '- Very quiet days (1-5 short written lines): stay completely honest in 2-3 crisp sentences per field. NEVER pad or invent fiction.',
    '- "tone_tag": a vivid, warm 4-7 word headline showing how the day MOVED (e.g. "Quick errand turns into warm check-in").',
    '- "takeaways": 2-4 sharp, plain-English insights.',
    '- "topics": 2-4 REAL conversation topics only (never Hinglish helper verbs like "dena", "bhej", "karna", "lena", "hona", never URLs, never attachments or metadata).',
    '- Weave 1-2 short exact quotes inside double quotes when helpful (never invent quotes or narrate "Liked a message", "sent an attachment", Spotify Blend invites, or bare URLs).',
    '- ZERO robotic stat dumps ("2 texts (67%)", "Peak window 10:00–12:00", "Recurring words:"). ZERO timestamp spam ("at 20:08... at 22:13..."). Use natural cues ("early on", "later that afternoon", "that evening", "late at night").',
    '- Native English & Hinglish (Romanised Hindi): understand phrases like "khana khaya", "code bhej dena", "exam dena" naturally.',
    '- Return ONLY a valid JSON array with one object per date requested:',
    '[{"date":"YYYY-MM-DD","score":0.0,"tone_tag":"warm evocative 4-7 word headline","you_text":"4-6 rich plain sentences about ' + youName + '","partner_text":"4-6 rich plain sentences about ' + partnerName + '","reading":"4-5 flowing sentences covering the story arc and score rationale","takeaways":["plain insight 1","plain insight 2"],"topics":["real topic 1","real topic 2"]}]',
    '',
    digests,
  ].join('\n');
}

function buildMediaOnlyDayNote(day) {
  const hasLinks = (day.linkCount || 0) > 0;
  return {
    tone_tag: hasLinks ? 'Mostly shared links and media' : 'Shared photos and media only',
    you_text: hasLinks
      ? 'No written conversation showed up here — just shared links, photos, or app notices.'
      : 'No written conversation showed up here — just shared photos, videos, or app notices.',
    partner_text: 'Nothing written to read between the lines on this day, so we left the story clean instead of guessing.',
    reading: 'A media-only day without real text messages. Rather than stretching noise into a story, we kept the count intact and skipped the narrative.',
    takeaways: [],
    topics: [],
    mediaOnlyDay: true,
    aiEnriched: true,
  };
}

export async function generateEditorialReportAI(messages = [], days = [], meta = {}, { engine = 'auto', workerUrl = '', geminiKey = '', signal } = {}) {
  const cleanAll = (messages || []).filter((m) => isUsableConversationMessage(m) && cleanTextForPrompt(m.text, 220).length >= 3);
  if (cleanAll.length < 4) return null;

  const youName = meta?.youName || 'You';
  const partnerName = meta?.partnerName || 'Partner';
  const dayCount = days?.length || meta?.dayCount || 1;
  const totalMsgs = meta?.messageCount || messages.length;
  const youCount = messages.filter((m) => m?.sender === youName).length;
  const partnerCount = messages.filter((m) => m?.sender === partnerName).length;
  const startDate = meta?.startDate || days?.[0]?.date || '';
  const endDate = meta?.endDate || days?.[days.length - 1]?.date || '';

  const nonErrand = cleanAll.filter((m) => !isErrandMessage(m));
  const pool = nonErrand.length >= 10 ? nonErrand : cleanAll;
  const proportionBlock = buildArchiveProportionSummary(messages, days);
  // Sample richly across the ENTIRE timeline with per-day caps so one busy errand day never dominates
  const dayCap = dayCount >= 20 ? 4 : dayCount >= 8 ? 6 : 16;
  const dayUsed = new Map();
  const picked = [];
  const seen = new Set();
  const addMsg = (m, force = false) => {
    const k = `${m.date}|${m.time}|${m.sender}|${String(m.text).slice(0, 40)}`;
    if (seen.has(k)) return;
    const dt = m.date || 'unknown';
    const used = dayUsed.get(dt) || 0;
    if (!force && used >= dayCap) return;
    dayUsed.set(dt, used + 1);
    seen.add(k);
    picked.push(m);
  };
  pool.slice(0, 22).forEach((m) => addMsg(m, false));
  const midTarget = 100;
  const buckets = Math.min(10, Math.max(1, Math.floor(pool.length / 4)));
  const per = Math.max(2, Math.floor(midTarget / buckets));
  for (let b = 0; b < buckets; b++) {
    const start = Math.min(pool.length - 1, Math.floor((pool.length * 0.08) + ((pool.length * 0.78) * (b / buckets))));
    pool.slice(start, start + per).forEach((m) => addMsg(m, false));
  }
  const livelyRe = /\b(?:haha+|lol+|lmao+|wtf|bro|bhai|mummy|papa|didi|bhaiya|yaar|sorry|miss|love|exam|college|hostel|block|call|sleep|khana|gussa|pagal|dream|promise|trust|always|never|birthday|funny|joke|weird|crazy|remember)\b|[😂🤣😭💀❤️🥹😱😡]/i;
  pool.filter((m) => livelyRe.test(m.text) || String(m.text).length >= 75).slice(0, 32).forEach((m) => addMsg(m, false));
  pool.slice(-22).forEach((m) => addMsg(m, true));

  picked.sort((a, b) => `${a.date || ''} ${a.time || ''}`.localeCompare(`${b.date || ''} ${b.time || ''}`));
  const transcript = picked
    .slice(0, 175)
    .map((m) => `[${m.date || ''}${m.time ? ` ${m.time}` : ''}] ${m.sender}: ${cleanTextForPrompt(m.text, 165)}`)
    .join('\n')
    .slice(0, 26000);

  const relHint = meta?.inferredLabel || meta?.mode || 'infer honestly from the chat';
  const prompt = [
    `You are writing a breathtaking, brutally honest, funny, novel-quality editorial report about the real chat between "${youName}" (You) and "${partnerName}".`,
    `Archive facts: ${totalMsgs.toLocaleString()} total messages (${youName}: ${youCount.toLocaleString()}, ${partnerName}: ${partnerCount.toLocaleString()}) across ${dayCount} active days (${startDate} to ${endDate}). Relationship hint: ${relHint}.`,
    proportionBlock,
    '',
    'STYLE & VOICE (THIS IS EVERYTHING — READ CAREFULLY):',
    '- Write like a brilliant, witty, deeply observant magazine essayist who ACTUALLY read the entire chat — zero robotic templates, zero corporate jargon, zero therapy-speak, zero stat recitation.',
    '- CATCH THE HUMOR, IRONY, SARCASM, RUNNING JOKES, CONTRADICTIONS, HINGLISH SLANG, AND SIDE CHARACTERS mentioned in the messages (friends, siblings, accounts, handles, habits).',
    '- Start at the sharpest possible hook (e.g., the ending, a hilarious running bit, an unspoken gap, or a crazy contradiction) — NEVER start with "Here is an analysis of..." or "Across X days...".',
    '- Match the TRUE relationship faithfully:',
    '  * Family / Mother-Son: warm, wry, affectionately funny about check-ins, hostel meals, exams, late-night sleep reminders. NEVER imply romance.',
    '  * Best friends / Friend group: hilarious, sharp, fond roasting of their inside jokes and chaos.',
    '  * Work / Study: witty observations on deadlines, procrastination, and quiet solidarity.',
    '  * Romantic / Ex / Situationship: cinematic, razor-sharp, emotionally literate, candid about contradictions and shifts.',
    '- Write LONG, vivid, effortless prose paragraphs — let the story breathe! Use inline **bold** for punchlines, *italics* for tone/emphasis, and `backticks` only for handles/accounts/exact slang keywords.',
    '- Between paragraphs, weave exact verbatim chat bubble stacks using {"type":"bubbles","items":[{"sender":"exact name","text":"exact verbatim quote","isYou":true/false}]}. ONLY use lines copied verbatim from the transcript below. Never invent quotes, dates, or events.',
    '- Divide the report into an opening hook (intro_blocks) PLUS 3 to 4 unforgettable named chapters (each with a fitting single emoji, a witty literary title like "The Swiss Med Student and the Pocket Boyfriend" or "Hostel Food and the 1 AM Audit", and 3-5 blocks mixing p paragraphs and bubbles receipts).',
    '',
    'Return ONLY valid JSON matching this exact schema:',
    '{',
    '  "title": "evocative editorial headline (4-8 words, e.g. 194,450 Messages and an Empty Room)",',
    '  "tagline": "1 witty candid subtitle describing this exact report",',
    '  "intro_blocks": [',
    '    {"type":"p","text":"opening paragraph with **bold** and *italic* emphasis"},',
    '    {"type":"bubbles","items":[{"sender":"exact sender","text":"verbatim line","isYou":true}]}',
    '  ],',
    '  "chapters": [',
    '    {',
    '      "emoji": "🎭",',
    '      "title": "Memorable Literary Chapter Title",',
    '      "blocks": [',
    '        {"type":"p","text":"rich multi-sentence storytelling paragraph catching context and humor..."},',
    '        {"type":"bubbles","items":[{"sender":"exact sender","text":"verbatim line","isYou":false}]}',
    '      ]',
    '    }',
    '  ]',
    '}',
    '',
    'TRANSCRIPT EXCERPTS:',
    transcript,
  ].join('\n');

  const raw = await runPrompt(prompt, { engine, workerUrl, geminiKey, signal, jsonMode: true, maxOutputTokens: MAX_OUTPUT_TOKENS });
  const parsed = extractJson(raw);
  if (!parsed || typeof parsed !== 'object' || (!parsed.intro_blocks?.length && !parsed.chapters?.length)) return null;

  // Verify every chat bubble verbatim against real messages so zero fabricated quotes survive
  const norm = (t) => String(t || '').toLowerCase().replace(/https?:\/\/\S+/g, '').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const hay = (messages || []).filter((m) => m && !m.isMediaOnly && m.text).map((m) => norm(m.text)).filter((s) => s.length >= 2);
  const exists = (q) => {
    const nq = norm(q);
    if (nq.length < 2) return false;
    return hay.some((h) => h === nq || h.includes(nq) || (nq.length >= 16 && nq.includes(h) && h.length >= 10));
  };
  const cleanBlocks = (blocks) => (Array.isArray(blocks) ? blocks : [])
    .map((b) => {
      if (!b || typeof b !== 'object') return null;
      if (b.type === 'bubbles' && Array.isArray(b.items)) {
        const kept = b.items
          .filter((it) => it && it.text && exists(it.text))
          .slice(0, 6)
          .map((it) => ({
            sender: String(it.sender || ''),
            text: String(it.text).slice(0, 260),
            isYou: typeof it.isYou === 'boolean' ? it.isYou : String(it.sender || '') === youName,
          }));
        return kept.length ? { type: 'bubbles', items: kept } : null;
      }
      const text = String(b.text || '').trim();
      return text ? { type: 'p', text } : null;
    })
    .filter(Boolean);

  return {
    title: String(parsed.title || `${totalMsgs.toLocaleString()} Messages`).trim(),
    tagline: String(parsed.tagline || 'An AI with no filter that reads the jokes, the silence, and everything in between.').trim(),
    intro_blocks: cleanBlocks(parsed.intro_blocks),
    chapters: (Array.isArray(parsed.chapters) ? parsed.chapters : [])
      .map((ch) => ({
        emoji: String(ch?.emoji || '✨').slice(0, 6),
        title: String(ch?.title || 'Chapter').trim(),
        blocks: cleanBlocks(ch?.blocks),
      }))
      .filter((ch) => ch.blocks.length)
      .slice(0, 5),
    generatedAt: new Date().toISOString(),
  };
}

export function buildClipboardPacket(skeleton, messages = []) {
  const byDateMsgs = new Map();
  for (const m of messages || []) {
    if (!m?.date) continue;
    if (!byDateMsgs.has(m.date)) byDateMsgs.set(m.date, []);
    byDateMsgs.get(m.date).push(m);
  }
  const avgDaily = skeleton.days.length
    ? skeleton.days.reduce((a, d) => a + (d.total || 0), 0) / skeleton.days.length
    : 20;
  const sampleDays = skeleton.days.slice(0, 12);
  return buildBatchPrompt(sampleDays, skeleton.meta.youName, skeleton.meta.partnerName, {
    mode: skeleton.meta.mode || '',
    avgDaily,
    byDateMsgs,
  });
}

const BAD_TOPIC_RE = /^(?:https?:\/\/|dena|bhej|bhejna|karna|karo|lena|hona|raha|rahi|rha|hai|hain|tha|thi|baje|aaspas|attachment|media|liked|reacted|message|link|reel|ok|kk|hmm|haan|yes|no)$/i;

export function applyAiDayReadings(skeleton, readings) {
  const byDate = new Map((readings || []).map((r) => [r.date, r]));
  let updated = 0;
  for (const day of skeleton.days) {
    const r = byDate.get(day.date);
    if (!r) continue;
    if (typeof r.score === 'number' && Number.isFinite(r.score)) {
      day.score = Math.min(10, Math.max(0, Number(r.score.toFixed(1))));
    }
    if (r.tone_tag || r.headline) day.tone_tag = String(r.tone_tag || r.headline).trim();
    if (r.you_text) day.you_text = String(r.you_text).trim();
    if (r.partner_text) day.partner_text = String(r.partner_text).trim();
    if (r.reading) day.reading = String(r.reading).trim();
    if (Array.isArray(r.takeaways)) {
      const cleanTakeaways = r.takeaways.map((s) => String(s || '').trim()).filter(Boolean).slice(0, 4);
      if (cleanTakeaways.length) day.takeaways = cleanTakeaways;
    }
    if (Array.isArray(r.topics)) {
      const cleanTopics = r.topics
        .map((s) => String(s || '').replace(/https?:\/\/\S+/g, '').trim())
        .filter((s) => s.length >= 2 && !BAD_TOPIC_RE.test(s))
        .slice(0, 4);
      if (cleanTopics.length) day.topics = cleanTopics;
    }
    day.aiEnriched = true;
    updated++;
  }
  return updated;
}

export async function generateAfterglowAI(
  skeleton,
  {
    engine = 'auto',
    workerUrl = '',
    geminiKey = '',
    signal,
    onProgress,
    onCheckpoint,
    messages = [],
    maxBatches = 0,
    batchSize = 6,
  } = {},
) {
  const byDateMsgs = new Map();
  for (const m of messages || []) {
    if (!m?.date) continue;
    if (!byDateMsgs.has(m.date)) byDateMsgs.set(m.date, []);
    byDateMsgs.get(m.date).push(m);
  }
  const hasRawMsgs = byDateMsgs.size > 0;
  const avgDaily = skeleton.days.length
    ? skeleton.days.reduce((a, d) => a + (d.total || 0), 0) / skeleton.days.length
    : 20;

  // Separate empty/media-only days from real written days when raw messages are supplied
  const pendingDays = [];
  for (const day of skeleton.days) {
    if (day.aiEnriched) continue;
    if (hasRawMsgs && getCleanDayMessages(day, byDateMsgs).length === 0) {
      Object.assign(day, buildMediaOnlyDayNote(day));
      continue;
    }
    pendingDays.push(day);
  }

  const size = Math.min(8, Math.max(1, Math.round(Number(batchSize) || 6)));
  const batches = [];
  for (let i = 0; i < pendingDays.length; i += size) {
    batches.push(pendingDays.slice(i, i + size));
    if (maxBatches > 0 && batches.length >= maxBatches) break;
  }

  const totalDays = batches.reduce((acc, b) => acc + b.length, 0);
  const needsArc = !skeleton.arc?.summary;
  const totalSteps = totalDays + (needsArc ? 1 : 0);
  let doneDays = 0;

  for (const batch of batches) {
    if (signal?.aborted) throw new DOMException('AI polish cancelled by user.', 'AbortError');
    const firstIdx = doneDays + 1;
    const lastIdx = doneDays + batch.length;
    const label = totalDays === 1
      ? `Day 1 of 1 (${batch[0].date})`
      : `Day ${firstIdx}–${lastIdx} of ${totalDays} (${batch[0].date} – ${batch[batch.length - 1].date})`;
    const pct = totalSteps ? Math.round((doneDays / totalSteps) * 100) : 0;
    onProgress?.(`Writing ${label}…`, pct, doneDays, totalDays);

    const prompt = buildBatchPrompt(batch, skeleton.meta.youName, skeleton.meta.partnerName, {
      mode: skeleton.meta.mode || '',
      avgDaily,
      byDateMsgs,
    });
    const raw = await runPrompt(prompt, {
      engine,
      workerUrl,
      geminiKey,
      signal,
      jsonMode: true,
      maxOutputTokens: MAX_OUTPUT_TOKENS,
    });
    const parsed = extractJson(raw);
    if (Array.isArray(parsed)) applyAiDayReadings(skeleton, parsed);
    doneDays += batch.length;
    await onCheckpoint?.(skeleton);
  }

  if (needsArc) {
    const pct = totalSteps ? Math.round((doneDays / totalSteps) * 100) : 95;
    onProgress?.('Weaving the overall story arc…', pct, doneDays, totalDays);
    const arcLines = skeleton.days
      .slice(0, 90)
      .map((d) => `${d.date} (${d.score}/10): ${d.tone_tag || ''}`)
      .join('\n')
      .slice(0, 18000);
    const arcPrompt = [
      `Summarize the real story between "${skeleton.meta.youName}" and "${skeleton.meta.partnerName}" across ${skeleton.meta.dayCount || skeleton.days.length} days in warm, rich, plain English (zero jargon, zero timestamp spam, zero ungrounded romance assumptions).`,
      'Return ONLY valid JSON:',
      '{"headline":"vivid 6-10 word story headline","summary":"5-7 flowing plain-English sentences","pillars":[{"title":"real theme","detail":"1-2 warm sentences"}],"turning_points":[{"date":"YYYY-MM-DD","title":"short moment title","note":"1-2 plain sentences"}],"vibe_summary":"2-3 warm plain sentences"}',
      '',
      arcLines,
    ].join('\n');
    try {
      const arcRaw = await runPrompt(arcPrompt, {
        engine,
        workerUrl,
        geminiKey,
        signal,
        jsonMode: true,
        maxOutputTokens: 4096,
      });
      skeleton.arc = extractJson(arcRaw);
    } catch (e) {
      if (e?.name === 'AbortError') throw e;
    }
  }

  onProgress?.('Complete', 100, doneDays, totalDays);
  await onCheckpoint?.(skeleton);
  return skeleton.arc;
}
