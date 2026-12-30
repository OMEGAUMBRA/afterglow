// Multi-adapter zero-cost AI synthesis pipeline:
// 1. Cloudflare Worker (Gemini + Groq + OpenRouter free tiers)
// 2. Direct Gemini API (BYO free key)
// 3. Puter.js (user-pays free cloud AI)
// 4. Chrome Built-in LanguageModel (offline Gemini Nano)
// 5. Copy-Paste JSON packet fallback
import { AMPLIFIER_RULES, buildArchiveFingerprint, formatFingerprintHeader, amplifyVerdict } from './ai-amplifier.js?v=242';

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
  if (start === -1) throw new Error('Could not read valid JSON from response.');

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
  throw new Error('Could not read valid JSON from response.');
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

const REQUEST_TIMEOUT_MS = 45000;

async function fetchWithRetry(url, options, signal, label, maxRetries = 2, timeoutMs = REQUEST_TIMEOUT_MS) {
  let attempt = 0;
  while (true) {
    if (signal?.aborted) throw new DOMException('Request cancelled by user.', 'AbortError');
    const attemptAc = new AbortController();
    let timedOut = false;
    const onParentAbort = () => attemptAc.abort(signal.reason);
    if (signal) signal.addEventListener('abort', onParentAbort, { once: true });
    const timer = timeoutMs > 0
      ? setTimeout(() => { timedOut = true; attemptAc.abort(new Error('Request timed out')); }, timeoutMs)
      : 0;
    const opts = { ...options, signal: attemptAc.signal };
    let res;
    try {
      res = await fetch(url, opts);
    } catch (err) {
      if (signal?.aborted) throw new DOMException('Request cancelled by user.', 'AbortError');
      if (err?.name === 'AbortError' && !timedOut) throw err;
      if (attempt < maxRetries) {
        await abortableDelay(parseRetryAfterMs(null, attempt), signal);
        attempt++;
        continue;
      }
      throw new Error(timedOut
        ? `${label} took too long to respond. Please retry in a moment.`
        : `${label} network error: ${err?.message || 'request failed'}`);
    } finally {
      if (timer) clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onParentAbort);
    }

    if (!RETRYABLE_STATUSES.has(res.status)) return res;

    // Don't retry non-retryable daily quota caps or blocked responses returned by the Worker
    if (res.status === 429 || res.status === 502 || res.status === 503) {
      const cloned = await res.clone().json().catch(() => null);
      if (cloned && (cloned.retryable === false || cloned.code === 'RATE_LIMIT_DAILY')) {
        return res;
      }
    }

    if (attempt >= maxRetries) {
      if (res.status === 429) {
        throw new Error(`${label} is busy right now (HTTP 429). Please retry in a moment.`);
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
  if (!clean) throw new Error('No endpoint URL configured.');
  let parsed;
  try { parsed = new URL(clean); } catch { throw new Error('Enter a valid https:// endpoint URL.'); }
  const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLocal)) {
    throw new Error('Endpoint URL must use https:// (http:// allowed only on localhost).');
  }
  if (parsed.username || parsed.password) {
    throw new Error('Endpoint URL must not contain embedded credentials.');
  }
  return parsed.toString();
}

async function callWorker(prompt, workerUrl, signal, jsonMode = false, maxOutputTokens = MAX_OUTPUT_TOKENS, tier = 'fast', thinkingLevel = '') {
  const safeUrl = validateWorkerUrl(workerUrl);
  const payload = { prompt, maxOutputTokens: clampOutputTokens(maxOutputTokens) };
  if (jsonMode) payload.jsonMode = true;
  if (tier === 'deep') payload.tier = 'deep';
  if (thinkingLevel) payload.thinkingLevel = thinkingLevel;
  // Worker already cascades across 4 Gemini models + Groq/OpenRouter inside its deadline budget; 1 client retry is plenty.
  const res = await fetchWithRetry(safeUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  }, signal, 'Service', 1, REQUEST_TIMEOUT_MS);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Service HTTP ${res.status}`);
    err.status = res.status;
    if (data.code) err.code = data.code;
    throw err;
  }
  return data.text;
}

async function callPuter(prompt) {
  if (!globalThis.puter?.ai?.chat) throw new Error('Relay service not loaded.');
  const resp = await globalThis.puter.ai.chat(prompt);
  if (typeof resp === 'string') return resp;
  return resp?.message?.content || resp?.text || JSON.stringify(resp);
}

async function callChromeNano(prompt) {
  const lm = globalThis.LanguageModel || globalThis.ai?.languageModel;
  if (!lm) throw new Error('Built-in browser reader is not available on this browser.');
  if (typeof lm.availability === 'function') {
    const status = await lm.availability();
    if (status !== 'available' && status !== 'readily') {
      throw new Error(`Built-in browser reader is ${status}.`);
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
  if (!apiKey) throw new Error('No API key configured.');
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
  }, signal, 'Reading service');
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error?.message || `Service HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  const parts = data?.candidates?.[0]?.content?.parts;
  const text = Array.isArray(parts)
    ? parts.filter((p) => p && !p.thought && typeof p.text === 'string').map((p) => p.text).join('').trim()
    : '';
  if (!text) throw new Error('Received an empty response. Please try again.');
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
      badge: hasNano ? 'On your device' : 'Unavailable in this browser',
      providerName: 'Built-in browser reader',
      destination: 'Your browser only',
      dataShared: 'No chat text leaves your device.',
    };
  }
  if (engine === 'gemini') {
    return {
      engine: 'gemini',
      external: true,
      configured: Boolean(geminiKey),
      badge: geminiKey ? 'Connected service' : 'Needs key',
      providerName: 'External reading service',
      destination: 'generativelanguage.googleapis.com',
      dataShared: 'Selected day summaries, counts, or relevant excerpts for this request.',
    };
  }
  if (engine === 'worker') {
    return {
      engine: 'worker',
      external: true,
      configured: Boolean(workerUrl),
      badge: workerUrl ? 'Connected service' : 'Needs URL',
      providerName: 'Custom reading endpoint',
      destination: workerUrl || 'Configured endpoint',
      dataShared: 'Selected day summaries, counts, or relevant excerpts for this request.',
    };
  }
  if (engine === 'puter') {
    return {
      engine: 'puter',
      external: true,
      configured: typeof globalThis !== 'undefined' && Boolean(globalThis.puter?.ai?.chat),
      badge: 'Connected service',
      providerName: 'Cloud relay',
      destination: 'js.puter.com',
      dataShared: 'Selected day summaries, counts, or relevant excerpts for this request.',
    };
  }
  const hasRemote = Boolean(geminiKey || workerUrl);
  const autoDest = geminiKey && workerUrl
    ? `${workerUrl} -> generativelanguage.googleapis.com`
    : workerUrl
      ? workerUrl
      : geminiKey
        ? 'generativelanguage.googleapis.com'
        : 'On your device if available in this browser';
  return {
    engine: 'auto',
    external: hasRemote,
    configured: hasRemote || (typeof globalThis !== 'undefined' && Boolean(globalThis.LanguageModel || globalThis.ai?.languageModel)),
    badge: hasRemote ? 'Connected service · Auto' : 'On your device · Auto',
    providerName: hasRemote ? 'External reading service' : 'Local browser reader',
    destination: autoDest,
    dataShared: hasRemote
      ? 'Selected day summaries, counts, or relevant excerpts for this request.'
      : 'No remote destination configured (stays on your device).',
  };
}

export async function runPrompt(prompt, { engine = 'local', workerUrl = '', geminiKey = '', signal, jsonMode = false, maxOutputTokens = MAX_OUTPUT_TOKENS, tier = 'fast', thinkingLevel = '' } = {}) {
  if (engine === 'local' || engine === 'none') {
    throw new Error('Offline mode is active. Switch settings to finish the full reading.');
  }
  if (engine === 'worker') return callWorker(prompt, workerUrl, signal, jsonMode, maxOutputTokens, tier, thinkingLevel);
  if (engine === 'gemini') return callDirectGemini(prompt, geminiKey, signal, jsonMode, maxOutputTokens);
  if (engine === 'puter') return callPuter(prompt);
  if (engine === 'nano') return callChromeNano(prompt);

  // Auto cascade (zero-login): Worker -> Local Gemini Key -> Chrome Nano (never forces Puter signup)
  const errs = [];
  if (workerUrl) {
    try { return await callWorker(prompt, workerUrl, signal, jsonMode, maxOutputTokens, tier, thinkingLevel); } catch (e) { if (e.name === 'AbortError') throw e; errs.push(e.message); }
  }
  if (geminiKey) {
    try { return await callDirectGemini(prompt, geminiKey, signal, jsonMode, maxOutputTokens); } catch (e) { if (e.name === 'AbortError') throw e; errs.push(e.message); }
  }
  if (globalThis.LanguageModel || globalThis.ai?.languageModel) {
    try {
      return await callChromeNano(prompt);
    } catch (e) {
      // Don't append confusing internal availability errors (e.g. "downloadable") onto a real Worker/Gemini failure
      const msg = String(e?.message || '');
      if (!errs.length || !/downloadable|unavailable|not available/i.test(msg)) errs.push(msg);
    }
  }
  throw new Error(errs.join(' · ') || 'Reading service is not available right now. Please try again later.');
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
  ...AMPLIFIER_RULES,
  '- ZERO robotic jargon (never say "forensic", "p90", "bids", "reinit", "trajectory", "attachment style", "avoidance", "sentiment score", "token", "metric"). ZERO word-count trivia ("423 words", "67% of texts"). ZERO timestamp spam ("at 20:08... at 22:13..."). Use natural cues ("early in the day", "later that evening", "late at night").',
  '- Ignore app metadata ("Liked a message", "sent an attachment", Spotify Blend invites, deleted notices, bare URLs) and never reveal sensitive codes/OTPs/bank details.',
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

const REPORT_LANG_LABELS = {
  auto: '',
  en: 'English',
  hinglish: 'Hinglish (natural Hindi written in Latin/English script)',
  hi: 'Hindi (हिन्दी, Devanagari script)',
  bn: 'Bengali (বাংলা)',
  ta: 'Tamil (தமிழ்)',
  te: 'Telugu (తెలుగు)',
  mr: 'Marathi (मराठी)',
  es: 'Spanish (Español)',
  pt: 'Portuguese (Português)',
  fr: 'French (Français)',
  id: 'Indonesian (Bahasa Indonesia)',
  de: 'German (Deutsch)',
  ar: 'Arabic (العربية)',
};

function formatReportLangRule(langId) {
  const key = String(langId || 'auto').trim().toLowerCase();
  const label = REPORT_LANG_LABELS[key] || (key && key !== 'auto' ? key : '');
  if (!label) return '';
  return `- OUTPUT LANGUAGE (IMPORTANT): Write all prose, titles, summaries, traits, and advice in ${label}. Keep verbatim quotes strictly in their original wording and script from the chat. Keep JSON keys in English exactly as specified.`;
}

function buildCoreStoryAndMirrorPrompt(messages, days, meta, excerptBlock) {
  const youName = meta?.youName || 'You';
  const partnerName = meta?.partnerName || 'Partner';
  const needName = isPlaceholderName(youName) || isPlaceholderName(partnerName);
  const avgMsgs = days.length ? Math.round(days.reduce((a, d) => a + (d.total || 0), 0) / days.length) : 0;
  const dateRange = days.length ? `${days[0].date} to ${days[days.length - 1].date}` : 'unknown range';

  const langRule = formatReportLangRule(meta?.reportLang);
  return [
    `You are Afterglow — a smart, honest friend reading the chat between "${youName}" and "${partnerName}" (${days.length} active days, ${dateRange}, around ${avgMsgs} messages on a usual day — just for context, do NOT recite counts).`,
    'Tell the real story in simple, everyday English grounded in actual moments from the chat.',
    'RULES:',
    ...SHARED_EDITORIAL_RULES,
    langRule,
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
    '    "verdict_line": "2 clear, honest sentences summing up what this bond really comes down to",',
    '    "voice_notes": {',
    '      "mirror": "2-3 honest, sharp, everyday sentences telling the plain truth",',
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
    '    "green_flags": [{"point":"2 warm, specific plain-English sentences naming a real strength backed by the chat (give 3-4 thoroughly checked items)","advice":"1 genuine, practical everyday suggestion to protect or build on this strength","quote":"verbatim line","date":"YYYY-MM-DD","sender":"name"}],',
    '    "watch_outs": [{"point":"2 gentle, honest plain-English sentences naming a real friction, drift, or imbalance backed by the chat (give 3-4 thoroughly checked items)","advice":"1 genuine, practical, kind suggestion they can actually try next","quote":"verbatim line","date":"YYYY-MM-DD","sender":"name"}],',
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

export async function generateCoreStoryAndMirrorAI(messages = [], days = [], meta = {}, { engine = 'auto', workerUrl = '', geminiKey = '', signal, excerptBlock = '' } = {}) {
  if (!excerptBlock) {
    const sample = cleanExcerpts(messages, 4);
    if (sample.length < 4) return null;
  }
  const block = excerptBlock || buildExcerptBlock(messages, meta, { maxLines: 84, maxChars: 24000 });
  const prompt = buildCoreStoryAndMirrorPrompt(messages, days, meta, block);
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

export async function generateDeepVerdictQuizAI(messages = [], days = [], meta = {}, { engine = 'auto', workerUrl = '', geminiKey = '', signal, excerptBlock = '' } = {}) {
  if (!excerptBlock) {
    const sample = cleanExcerpts(messages, 4);
    if (sample.length < 4) return null;
  }
  const block = excerptBlock || buildExcerptBlock(messages, meta, { maxLines: 84, maxChars: 24000 });
  const prompt = buildDeepVerdictQuizPrompt(messages, days, meta, block);
  const raw = await runPrompt(prompt, { engine, workerUrl, geminiKey, signal, jsonMode: true, maxOutputTokens: MAX_OUTPUT_TOKENS });
  return extractJson(raw);
}

function buildVerdictTimelineDigest(days = [], meta = {}) {
  const parts = [];
  if (Array.isArray(days) && days.length >= 3) {
    const thirds = [
      { label: 'Early stretch', slice: days.slice(0, Math.ceil(days.length / 3)) },
      { label: 'Middle stretch', slice: days.slice(Math.ceil(days.length / 3), Math.ceil((days.length * 2) / 3)) },
      { label: 'Final stretch', slice: days.slice(Math.ceil((days.length * 2) / 3)) },
    ];
    const phaseLines = thirds.map(({ label, slice }) => {
      if (!slice.length) return '';
      const avgMsgs = Math.round(slice.reduce((a, d) => a + (d.total || 0), 0) / slice.length);
      const scored = slice.filter((d) => Number.isFinite(d?.score));
      const avgScore = scored.length ? (scored.reduce((a, d) => a + d.score, 0) / scored.length).toFixed(1) : null;
      return `- ${label} (${slice[0].date} to ${slice[slice.length - 1].date}, ${slice.length} active days): ~${avgMsgs} msgs/day${avgScore ? `, avg closeness ${avgScore}/10` : ''}`;
    }).filter(Boolean);
    if (phaseLines.length) {
      parts.push(`ARCHIVE ARC SUMMARY:\n${phaseLines.join('\n')}`);
    }

    const noted = days.filter((d) => d?.date && (d?.tone_tag || d?.reading || d?.aiNote || d?.aiSummary || d?.summary));
    if (noted.length) {
      const picks = [];
      const stride = Math.max(1, Math.floor(noted.length / 12));
      for (let i = 0; i < noted.length && picks.length < 14; i += stride) picks.push(noted[i]);
      const lines = picks.map((d) => `- ${d.date}: ${cleanTextForPrompt(d.tone_tag || d.reading || d.aiSummary || d.aiNote || d.summary, 150)}`);
      parts.push(`DAY-BY-DAY HIGHLIGHTS:\n${lines.join('\n')}`);
    }
  }

  const edChapters = meta?.editorialReport?.chapters;
  const mr = meta?.mirrorAiReport;
  const reportChapters = Array.isArray(edChapters) && edChapters.length ? edChapters : (Array.isArray(mr?.chapters) ? mr.chapters : []);
  if ((mr && (mr.headline || mr.verdict_line)) || reportChapters.length) {
    const chLines = reportChapters.slice(0, 14).map((c, idx) => `  Ch ${idx + 1}: ${c.title || ''}${c.dateRange ? ` (${c.dateRange})` : ''}`).join('\n');
    parts.push([
      'COMPILED REPORT CONTEXT (already read across this whole chat):',
      (meta?.editorialReport?.title || mr?.headline) ? `- Report title: ${cleanTextForPrompt(meta?.editorialReport?.title || mr?.headline, 160)}` : '',
      (meta?.editorialReport?.tagline || mr?.verdict_line) ? `- Main takeaway: ${cleanTextForPrompt(meta?.editorialReport?.tagline || mr?.verdict_line, 260)}` : '',
      chLines ? `- Chapters:\n${chLines}` : '',
    ].filter(Boolean).join('\n'));
  }

  const deepShift = meta?.aiExtras?.deep_reading?.shift_summary;
  if (deepShift) {
    parts.push(`EARLIER DEEP SHIFT NOTE:\n${cleanTextForPrompt(deepShift, 320)}`);
  }

  return parts.join('\n\n').slice(0, 5000);
}

export async function generateVerdictAI(messages = [], days = [], meta = {}, { engine = 'auto', workerUrl = '', geminiKey = '', signal } = {}) {
  const sample = cleanExcerpts(messages, 4);
  if (sample.length < 4) return null;
  const fp = buildArchiveFingerprint(messages, days, meta);
  const fpHeader = formatFingerprintHeader(fp);
  const pool = (messages || []).filter((m) => isUsableConversationMessage(m) && !isErrandMessage(m));
  const usablePool = pool.length >= 8 ? pool : (messages || []).filter(isUsableConversationMessage);
  const dossier = buildEditorialDossier(messages, usablePool, days, meta);
  const timelineDigest = buildVerdictTimelineDigest(days, meta);
  const relHint = (meta?.modeOverride && meta.modeOverride !== 'auto')
    ? `${meta.modeOverride} (confirmed by reader)`
    : (meta?.inferredLabel || meta?.mode || 'infer strictly from the chat');
  const prompt = [
    `You are writing a sharp, honest "What Are We?" read for "${fp.youName}" (the reader) and "${fp.partnerName}" after reading their full chat together.`,
    'Aim for the feeling where the reader thinks: "Yeah, that actually sounds exactly like us." Specific beats dramatic.',
    'HOW TO ACHIEVE THAT:',
    '- Compile the ENTIRE arc together: how it opened, the inside jokes/comfort routines, what shifted in the middle, any silences or unfinished plans, who carried the energy, and where things genuinely sit today.',
    '- Do NOT squeeze them into a boring generic label! Invent an original, unforgettable, dead-accurate 2–5 word title right on the spot that nails their exact bond (e.g. "Midnight Panic Hotline", "Mutual Hostel Support", "The Slow-Fade Situationship", "Chai & Exam Survival Duo").',
    '- Name the ONE quiet, unspoken truth neither person says out loud — strictly grounded in observable behavior from the chat (not generic horoscopes or guesses).',
    '- Be warm, sharp, human, and painfully accurate. Zero fluff, zero therapy-speak, zero robotic stat dumps.',
    `Relationship hint: ${relHint}${meta?.modeOverride === 'colleague' || meta?.mode === 'colleague' ? ' (Colleague/Batchmate — someone you aren\'t super close with yet; read politeness vs genuine warmth, favor-based vs friendly texting, reliability, and whether the vibe is opening up or staying guarded. Never force romance or best-friend intimacy!)' : ''}`,
    formatRelationshipDetailRule(meta?.relationshipDetail),
    meta?.reportContext ? `Reader note (trust this context): "${String(meta.reportContext).slice(0, 240)}"` : '',
    'RULES:',
    ...AMPLIFIER_RULES,
    formatReportLangRule(meta?.reportLang),
    '- Return ONLY valid JSON matching this exact shape:',
    '{"title":"original unforgettable 2-5 word title","category":"family|friends|work|romantic|ex|solo|other","emoji":"1 fitting emoji","tagline":"1-2 razor-sharp sentences summing up what this actually is","full_read":"2-3 vivid, simple-English paragraphs (separated by \\n\\n) compiling the ENTIRE chat from first message to last — the real bond, the vibe underneath the routine, the shifts, and what makes these two specifically them","unspoken_truth":"1 jaw-dropping, honest sentence naming the quiet pattern neither person says out loud","arc":[{"phase":"How it started","date":"YYYY-MM-DD","text":"1-2 crisp sentences"},{"phase":"The shift","date":"YYYY-MM-DD","text":"1-2 crisp sentences"},{"phase":"Where it sits now","date":"YYYY-MM-DD","text":"1-2 crisp sentences"}],"dynamic":{"effort":"1-2 honest sentences on who carries, checks in, restarts, or pulls back","pattern":"1-2 sharp sentences on the repeating loop between these two"},"traits":["hyper-specific trait 1","hyper-specific trait 2","hyper-specific trait 3","hyper-specific trait 4","hyper-specific trait 5"],"evidence":[{"date":"YYYY-MM-DD","sender":"exact name","quote":"exact verbatim line copied word-for-word from below","note":"sharp 1-line reason why this line nails the whole dynamic"}],"caveat":"1 warm honest sentence reminding them texts are only part of real life"}',
    '',
    fpHeader,
    '',
    dossier.dossierHeader,
    timelineDigest ? `\n${timelineDigest}` : '',
    '',
    'FULL-CHAT MULTI-TURN SCENES (opening, peaks, silences, turning points, checkpoints, ending):',
    dossier.windowsText,
  ].filter(Boolean).join('\n');

  const raw = await runPrompt(prompt, {
    engine,
    workerUrl,
    geminiKey,
    signal,
    jsonMode: true,
    maxOutputTokens: 4608,
    tier: 'deep',
  });
  return amplifyVerdict(extractJson(raw), messages);
}

export async function generateUnifiedInsightsAI(messages = [], days = [], meta = {}, { engine = 'auto', workerUrl = '', geminiKey = '', signal, onProgress } = {}) {
  const sample = cleanExcerpts(messages, 4);
  if (sample.length < 4) return null;

  const sharedExcerptBlock = buildExcerptBlock(messages, meta, { maxLines: 84, maxChars: 24000 });
  const opts = { engine, workerUrl, geminiKey, signal, excerptBlock: sharedExcerptBlock };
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
    throw resA.reason || resB.reason || new Error('Could not finish reading insights right now.');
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

const SAMPLING_FILLER_RE = /^(?:lol+|lmao+|rofl+|accha+|acha+|theek+|thik+|hn+|oh+|ah+|uh+|umm+|gm|gn|good\s*morning|good\s*night|bye+|same|true|nice|cool|ok+|k+|kk+|hm+|hmm+|ha+n?|bro|dude|ya+|yup|nope|yeah|yes|no)$/i;

function scoreMessageSubstance(m) {
  const txt = String(m?.text || '').trim();
  if (!txt || SAMPLING_FILLER_RE.test(txt)) return 0;
  let score = Math.min(40, Math.floor(txt.length / 8));
  if (/\?/.test(txt)) score += 14;
  if (/\b(?:miss|love|sorry|promise|angry|hurt|upset|scared|worried|tired|happy|proud|cry|cried|fight|argue|exam|result|job|money|plan|meet|flight|hospital|doctor|family|mom|mum|dad|papa|bhai|didi|home|sleep|dream|remember|feel|feeling|truth|honest|why|please)\b/i.test(txt)) score += 22;
  if (/\b(?:yaad|gussa|pyaar|dukhi|pareshan|tension|chinta|ghar|neend|milna|plan|maa|mummy|papa|khana|tabiyat|paisa|result|exam|bhai|behen|sach|batao|suno)\b/i.test(txt)) score += 22;
  if (/[😭😢❤️💔🥺😤😠😡😂🥲🫂🙏]/.test(txt)) score += 8;
  return score;
}

function parseDateGapDays(prevDate, currDate) {
  if (!prevDate || !currDate) return null;
  const a = Date.parse(`${prevDate}T00:00:00Z`);
  const b = Date.parse(`${currDate}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.round((b - a) / 86400000));
}

function parseMinOfDay(timeStr) {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(timeStr || ''));
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

function buildDayDigestFromMessages(day, byDateMsgs, avgDaily, prevDay = null) {
  const raw = getCleanDayMessages(day, byDateMsgs);
  if (raw.length) {
    const MAX_LINES = 48;
    const MAX_PER_DAY_CHARS = 8200;
    const substantive = raw.filter((m) => !SAMPLING_FILLER_RE.test(String(m?.text || '').trim()));
    const source = substantive.length >= 4 ? substantive : raw;
    let chosenIdx = new Set();

    if (source.length <= MAX_LINES) {
      for (let i = 0; i < source.length; i++) chosenIdx.add(i);
    } else {
      for (let i = 0; i < Math.min(7, source.length); i++) chosenIdx.add(i);
      for (let i = Math.max(0, source.length - 7); i < source.length; i++) chosenIdx.add(i);

      for (let i = 1; i < source.length; i++) {
        const prevT = parseMinOfDay(source[i - 1].time);
        const curT = parseMinOfDay(source[i].time);
        if (prevT !== null && curT !== null && (curT - prevT) >= 120) {
          chosenIdx.add(i - 1);
          chosenIdx.add(i);
          if (i + 1 < source.length) chosenIdx.add(i + 1);
        }
      }

      const ranked = source
        .map((m, idx) => ({ idx, score: scoreMessageSubstance(m) }))
        .sort((a, b) => b.score - a.score);
      for (const { idx } of ranked) {
        if (chosenIdx.size >= MAX_LINES) break;
        chosenIdx.add(idx);
        if (idx > 0 && chosenIdx.size < MAX_LINES) chosenIdx.add(idx - 1);
        if (idx + 1 < source.length && chosenIdx.size < MAX_LINES) chosenIdx.add(idx + 1);
      }
    }

    const ordered = [...chosenIdx].sort((a, b) => a - b);
    const seen = new Set();
    const linesArr = [];
    let usedChars = 0;
    for (const idx of ordered) {
      const m = source[idx];
      const k = `${m.time || ''}|${m.sender}|${String(m.text).slice(0, 32)}`;
      if (seen.has(k)) continue;
      seen.add(k);
      const cue = dayPartCue(m.time);
      const line = `${cue ? `[${cue}] ` : ''}${m.sender}: ${cleanTextForPrompt(m.text, 260)}`;
      if (usedChars + line.length + 1 > MAX_PER_DAY_CHARS && linesArr.length >= 6) break;
      linesArr.push(line);
      usedChars += line.length + 1;
    }

    const pace = raw.length <= 5
      ? 'very quiet'
      : day.total >= avgDaily * 2.0
        ? 'huge'
        : day.total >= avgDaily * 1.35
          ? 'busy'
          : day.total <= avgDaily * 0.5
            ? 'quiet'
            : 'normal';
    const gapDays = prevDay ? parseDateGapDays(prevDay.date, day.date) : null;
    const gapNote = gapDays && gapDays >= 2 ? `, follows a ${gapDays}-day silence` : '';
    const prevToneNote = prevDay?.tone_tag ? `, previous active day was "${cleanTextForPrompt(prevDay.tone_tag, 70)}"` : '';
    const opener = raw[0]?.sender ? `, opened by ${raw[0].sender}` : '';
    const closer = raw.length > 1 && raw[raw.length - 1]?.sender ? `, closed by ${raw[raw.length - 1].sender}` : '';
    const mediaHint = (day.mediaCount || 0) > 0 ? ', includes shared media' : '';
    return `DATE ${day.date} (context: ${pace} day${gapNote}${prevToneNote}${opener}${closer}${mediaHint}; ${linesArr.length} key lines from ${raw.length} written / ${day.total} total — do NOT recite raw counts):\n${linesArr.join('\n')}`;
  }
  return String(day.digest || `DATE ${day.date} (quiet day)`)
    .replace(/\[\d{1,2}:\d{2}\]/g, '')
    .replace(/https?:\/\/\S+/g, '')
    .slice(0, 1800);
}

function buildBatchPrompt(
  batchDays,
  youName,
  partnerName,
  {
    mode = '',
    inferredLabel = '',
    avgDaily = 20,
    byDateMsgs = new Map(),
    reportLang = 'auto',
    reportTone = 'direct',
    reportContext = '',
    readerConfirmed = false,
    prevDayByDate = new Map(),
  } = {},
) {
  const digests = batchDays
    .map((d) => buildDayDigestFromMessages(d, byDateMsgs, avgDaily, prevDayByDate.get(d.date) || null))
    .join('\n\n')
    .slice(0, 39000);
  const relCtx = inferredLabel || mode || '';
  const toneLine = reportTone === 'warm'
    ? '- TONE: Warm, caring, and observant — speak with empathy and closeness while staying honest about what happened.'
    : reportTone === 'funny'
      ? '- TONE: Witty, sharp, and human — catch the genuinely funny habits, banter, and timing without flattening real emotions.'
      : '- TONE: Candid, perceptive, and personal — tell the real truth of the day with zero fluff, zero vague filler, and zero robotic summaries.';
  const langRule = formatReportLangRule(reportLang);

  return [
    `You are Afterglow writing deeply specific, personal, magazine-quality daily entries for "${youName}"${readerConfirmed ? ' (the reader)' : ''} and "${partnerName}".`,
    relCtx ? `Relationship context: ${relCtx} (never assume romance unless the chat itself clearly shows it).` : 'Infer the real relationship from tone and topics — never assume romance for family, friends, or work.',
    reportContext ? `Reader note (trust this real-life context): "${String(reportContext).slice(0, 240)}"` : '',
    `For quiet background calibration only: a typical day in this chat averages around ${Math.max(1, Math.round(avgDaily))} messages. Score each day (0.0–10.0) relative to THEIR normal.`,
    'Voice, specificity & depth rules (CRITICAL — do NOT generalize or compress!):',
    '- Read the actual SITUATION of each day like someone who was sitting right next to them: what started the day, what concrete topic/event/mood drove it, who pushed or pulled back, where the energy shifted, what joke/frustration/care showed up underneath the surface, and how the conversation landed.',
    '- NEVER write vague filler that could apply to any two people on earth (banned: "they chatted casually", "shared updates", "kept the conversation going", "friendly banter", "checking in on daily life"). Every sentence must name something SPECIFIC that actually happened on THAT date.',
    '- NO artificial word ceiling: write as richly and thoroughly as the day deserves. On rich/normal/busy days, let "you_text", "partner_text", and "reading" breathe into full, vivid, flowing multi-sentence portraits (6–10+ sentences when the day has real substance — do NOT cut the story short!).',
    '- On genuinely tiny quiet days (1–5 short written lines), stay completely honest and grounded in 2–4 sharp sentences — never pad or invent things that did not happen.',
    '- If there was a silence gap before this day or a mood shift from the previous active day, weave that naturally into the story.',
    toneLine,
    langRule,
    '- "tone_tag": a sharp, vivid 5–9 word headline naming the specific event or shift of THAT day (e.g. "Late-night exam panic turns into calm reassurance").',
    '- "takeaways": 3–6 sharp, specific, genuinely insightful observations about THIS day.',
    '- "topics": 2–6 REAL specific topics only (never Hinglish helper verbs like "dena", "bhej", "karna", "lena", "hona", never URLs, attachments, or metadata).',
    '- Weave exact short quotes inside double quotes right into the narrative when they capture the voice or turning point. NEVER invent quotes or narrate "Liked a message", "sent an attachment", Spotify Blend invites, or bare URLs.',
    '- ZERO robotic stat dumps ("2 texts (67%)", "Peak window 10:00–12:00", "Recurring words:"). ZERO timestamp spam ("at 20:08... at 22:13..."). Use natural cues ("early on", "later that afternoon", "after a long quiet stretch", "late at night").',
    '- Native English & Hinglish (Romanised Hindi): understand everyday phrases like "khana khaya", "code bhej dena", "exam dena", "tabiyat kaisi hai" effortlessly.',
    '- Return ONLY a valid JSON array with one object per date requested:',
    '[{"date":"YYYY-MM-DD","score":0.0,"tone_tag":"specific vivid 5-9 word headline","you_text":"rich, specific, unhurried story of ' + youName + ' on this exact day","partner_text":"rich, specific, unhurried story of ' + partnerName + ' on this exact day","reading":"deep, flowing synthesis explaining what actually happened, the emotional undercurrent, how it connects to surrounding days, and why the score fits","takeaways":["specific insight 1","specific insight 2","specific insight 3"],"topics":["specific topic 1","specific topic 2","specific topic 3"]}]',
    '',
    digests,
  ].filter(Boolean).join('\n');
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

const EDITORIAL_STOPWORDS = new Set((
  'the and for you that with this have from not but are was were your they their them what when where which who how why can could would should will just really like good great got get going gone been being also into about over after before more some any all out off too very now then than here there its our his her she him yes yeah yea yep yup nah nope okay ok hmm hm haa haan hai hain tha thi kya kyu kyun nahi nhi bhi toh aur par mein main mera meri mere tera teri tere hum tum aap koi kuch sab yeh woh abhi phir baat kar kro karo kiya diya liya gaya gayi gaye rha rhi rhe wala wali wale bhot bohot bahut zyada thoda acha accha thik theek yaar bro dude lol lmao omg tbh ngl fr rn idk ikr pls plz thx ty thanks sorry hi hey hello bye goodnight morning night today tomorrow yesterday much one two still know think feel want need make time back well come came let say said tell told see saw look even way right sure just maybe wait actually literally please really gonna wanna kinda gotta'
).split(/\s+/));

function normForQuoteMatch(t) {
  return String(t || '')
    .toLocaleLowerCase()
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildQuoteVerifier(messages = []) {
  const hay = (messages || [])
    .filter((m) => m && !m.isMediaOnly && m.text)
    .map((m) => ({
      norm: normForQuoteMatch(m.text),
      raw: String(m.text).replace(/\s+/g, ' ').trim(),
      sender: String(m.sender || ''),
      date: String(m.date || ''),
    }))
    .filter((rec) => rec.norm.length >= 2);
  const findHit = (q, hintSender = '') => {
    const nq = normForQuoteMatch(q);
    if (!nq) return null;
    const isHit = (h) => h === nq || (nq.length >= 5 && h.includes(nq));
    if (hintSender) {
      const hs = hintSender.toLocaleLowerCase();
      for (const rec of hay) {
        if (rec.sender.toLocaleLowerCase() === hs && isHit(rec.norm)) return rec;
      }
    }
    for (const rec of hay) {
      if (isHit(rec.norm)) return rec;
    }
    return null;
  };
  const fn = (q) => Boolean(findHit(q));
  fn.find = findHit;
  return fn;
}

function countProseWords(blocks = []) {
  let words = 0;
  for (const b of blocks || []) {
    if (b?.type === 'p' && b.text) {
      words += String(b.text).trim().split(/\s+/).filter(Boolean).length;
    }
  }
  return words;
}

function cleanEditorialBlocks(blocks, exists, youName) {
  const youLc = String(youName || '').trim().toLocaleLowerCase();
  return (Array.isArray(blocks) ? blocks : [])
    .map((b) => {
      if (!b || typeof b !== 'object') return null;
      if (b.type === 'bubbles' && Array.isArray(b.items)) {
        const kept = b.items
          .map((it) => {
            if (!it || !it.text) return null;
            const hit = typeof exists?.find === 'function' ? exists.find(it.text, it.sender || '') : null;
            if (!hit && !exists(it.text)) return null;
            const sender = hit?.sender || String(it.sender || '');
            return {
              sender,
              text: String(it.text).slice(0, 280),
              isYou: sender ? sender.toLocaleLowerCase() === youLc : Boolean(it.isYou),
            };
          })
          .filter(Boolean)
          .slice(0, 6);
        return kept.length ? { type: 'bubbles', items: kept } : null;
      }
      const text = String(b.text || '').trim();
      return text ? { type: 'p', text } : null;
    })
    .filter(Boolean);
}

function formatMessageLine(m, maxLen = 175) {
  const cue = m?.time ? `${m.date || ''} ${m.time}` : (m?.date || '');
  return `[${cue.trim()}] ${m.sender}: ${cleanTextForPrompt(m.text, maxLen)}`;
}

function extractContiguousWindow(pool, centerIdx, before = 2, after = 5) {
  const start = Math.max(0, centerIdx - before);
  const end = Math.min(pool.length, centerIdx + after + 1);
  return pool.slice(start, end);
}

const SELF_MALE_RE = /\b(?:i\s*am\s+a\s+(?:guy|boy|man|brother|son|husband|dad|father)|i'?m\s+(?:his|her)\s+(?:bf|boyfriend|brother|son|husband|dad)|main\s+[\w\s]{0,18}\b(?:raha|gaya|karta|jaunga|aaunga|karunga|bolunga|bataunga|soya|utha|baitha|khada|pareshan\s+tha|akela)\b|\b(?:raha\s+h(?:u|oon)|gaya\s+tha|karta\s+h(?:u|oon)|jaunga|aaunga|karunga|bolunga|bataunga|soya\s+tha|utha\s+tha|thak\s+gaya|samajh\s+gaya|bhool\s+gaya|aa\s+gaya|chala\s+gaya|pak\s+gaya|darr\s+gaya|ho\s+gaya\s+tha))\b/i;
const SELF_FEMALE_RE = /\b(?:i\s*am\s+a\s+(?:girl|woman|lady|sister|daughter|wife|mom|mother)|i'?m\s+(?:his|her)\s+(?:gf|girlfriend|sister|daughter|wife|mom)|main\s+[\w\s]{0,18}\b(?:rahi|gayi|karti|jaungi|aaungi|karungi|bolungi|bataungi|soyi|uthi|baithi|khadi|pareshan\s+thi|akeli)\b|\b(?:rahi\s+h(?:u|oon)|gayi\s+thi|karti\s+h(?:u|oon)|jaungi|aaungi|karungi|bolungi|bataungi|soyi\s+thi|uthi\s+thi|thak\s+gayi|samajh\s+gayi|bhool\s+gayi|aa\s+gayi|chali\s+gayi|pak\s+gayi|darr\s+gayi|ho\s+gayi\s+thi))\b/i;
const PARTNER_MALE_RE = /\b(?:tu|tum|aap)\s+[\w\s]{0,14}\b(?:raha|gaya|karta|kar\s+raha|aa\s+raha|ja\s+raha|so\s+raha|kar\s+rha|rha\s+hai|gya\s+tha|thak\s+gaya|samajh\s+gaya|bhool\s+gaya|handsome|boyfriend|bhai|bhaiya|beta|raja\s+beta)\b|\b(?:good\s+boy|my\s+boy|mera\s+beta|mera\s+bhai|mere\s+pati|my\s+husband|my\s+bf)\b/i;
const PARTNER_FEMALE_RE = /\b(?:tu|tum|aap)\s+[\w\s]{0,14}\b(?:rahi|gayi|karti|kar\s+rahi|aa\s+rahi|ja\s+rahi|so\s+rahi|kar\s+rhi|rhi\s+hai|gayi\s+thi|thak\s+gayi|samajh\s+gayi|bhool\s+gayi|pretty|gorgeous|girlfriend|didi|behen|beti)\b|\b(?:good\s+girl|my\s+girl|meri\s+beti|meri\s+behen|meri\s+didi|meri\s+wife|my\s+wife|my\s+gf|meri\s+gf|mummy|mom|mama|maa)\b/i;
const REL_CLUE_RE = /\b(best\s*friend|bestie|roommate|flatmate|hostel\s*mate|classmate|school\s*friend|college\s*friend|childhood\s*friend|ex[- ]?(?:gf|bf|girlfriend|boyfriend|wife|husband)?|crush|gf|girlfriend|bf|boyfriend|wife|husband|partner|fianc[eé]|sister|brother|sibling|cousin|twin|mom|mum|mummy|mother|dad|papa|father|uncle|aunt(?:y|ie)?|boss|manager|professor|prof|teacher|mentor|colleague|coworker|teammate|client|neighbor|neighbour|doctor|therapist|bhaiya|bhai|didi|behen|chacha|chachi|mama|mami|bua|mausi|nani|nana|dadi|dada|sir|ma'?am)\b/i;

function inferPronounClues(pool, youName, partnerName) {
  const stats = {
    [youName]: { he: 0, she: 0, samples: [] },
    [partnerName]: { he: 0, she: 0, samples: [] },
  };
  const add = (who, side, txt) => {
    const s = stats[who];
    if (!s) return;
    s[side]++;
    if (s.samples.length < 4) s.samples.push(cleanTextForPrompt(txt, 110));
  };
  if (/\b(?:mummy|mom|mum|maa|mother|didi|behen|sis|sister|aunt|aunty|bua|mausi|nani|dadi)\b/i.test(partnerName)) stats[partnerName].she += 6;
  if (/\b(?:papa|dad|father|bhaiya|bhai|bro|brother|uncle|chacha|mama|nana|dada)\b/i.test(partnerName)) stats[partnerName].he += 6;

  for (const m of pool) {
    const txt = String(m?.text || '').trim();
    if (!txt || txt.length < 4) continue;
    const isYou = m.sender === youName;
    const isOther = m.sender === partnerName;
    if (!isYou && !isOther) continue;
    const self = isYou ? youName : partnerName;
    const other = isYou ? partnerName : youName;
    if (SELF_MALE_RE.test(txt)) add(self, 'he', `${m.sender}: ${txt}`);
    if (SELF_FEMALE_RE.test(txt)) add(self, 'she', `${m.sender}: ${txt}`);
    if (PARTNER_MALE_RE.test(txt)) add(other, 'he', `${m.sender}: ${txt}`);
    if (PARTNER_FEMALE_RE.test(txt)) add(other, 'she', `${m.sender}: ${txt}`);
  }

  const summarize = (who) => {
    const s = stats[who] || { he: 0, she: 0, samples: [] };
    let guess = 'unclear';
    if (s.he >= 2 && s.he > s.she * 1.8) guess = 'he/him';
    else if (s.she >= 2 && s.she > s.he * 1.8) guess = 'she/her';
    else if (s.he >= 1 && s.she === 0) guess = 'likely he/him';
    else if (s.she >= 1 && s.he === 0) guess = 'likely she/her';
    return { name: who, guess, he: s.he, she: s.she, total: s.he + s.she, samples: s.samples };
  };
  return { you: summarize(youName), partner: summarize(partnerName) };
}

function detectSideCharactersAndMotifs(pool, excludedNames = new Set()) {
  const daySets = new Map();
  const counts = new Map();
  const display = new Map();
  const snippets = new Map();
  const relHints = new Map();
  const excludeLower = new Set([...excludedNames].map((n) => String(n || '').toLocaleLowerCase().trim()).filter(Boolean));
  const genericCaps = new Set(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday', 'january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december', 'india', 'indian', 'english', 'hindi', 'whatsapp', 'instagram', 'snapchat', 'telegram', 'youtube', 'google', 'spotify', 'netflix', 'amazon', 'iphone', 'android', 'happy', 'sorry', 'hello', 'good', 'morning', 'night', 'today', 'tomorrow', 'yesterday', 'because', 'maybe', 'always', 'never', 'really', 'actually', 'okay', 'please', 'thanks', 'thank', 'wait', 'stop', 'listen', 'bro', 'dude', 'yeah', 'yup', 'nope', 'literally', 'everyone', 'someone', 'nothing', 'something', 'everything', 'anything', 'anyway', 'though', 'also', 'just', 'like', 'very', 'still', 'back', 'come', 'going', 'been', 'here', 'there', 'when', 'what', 'where', 'which', 'while', 'after', 'before', 'about', 'from', 'with', 'into', 'over', 'this', 'that', 'these', 'those', 'have', 'will', 'would', 'could', 'should', 'must', 'dont', 'didnt', 'cant', 'wont', 'im', 'ive', 'youre', 'thats', 'its', 'lol', 'lmao', 'omg', 'wtf', 'tbh', 'ngl', 'btw', 'idk']);
  const relationRe = /\b([A-Za-z]{2,18})\s+(bhaiya|bhayya|bhai|didi|di|auntie|aunty|uncle|chacha|chachi|mama|mami|bua|fufa|mausi|nana|nani|dada|dadi|sir|mam|ma'am|maam)\b/gi;
  const handleRe = /@([A-Za-z0-9._]{3,24})/g;

  const record = (label, day, boost = 1, line = '', sender = '') => {
    const clean = String(label || '').trim();
    const key = clean.toLocaleLowerCase();
    if (key.length < 3 || excludeLower.has(key) || EDITORIAL_STOPWORDS.has(key) || genericCaps.has(key)) return;
    counts.set(key, (counts.get(key) || 0) + boost);
    if (!display.has(key)) display.set(key, clean);
    if (!daySets.has(key)) daySets.set(key, new Set());
    if (day) daySets.get(key).add(day);
    if (line) {
      if (!snippets.has(key)) snippets.set(key, []);
      const arr = snippets.get(key);
      const rc = REL_CLUE_RE.exec(line);
      if (rc) {
        if (!relHints.has(key)) relHints.set(key, new Set());
        relHints.get(key).add(rc[1].toLowerCase());
      }
      if (arr.length < 2 || (rc && arr.length < 3)) {
        const snippet = `${sender ? `${sender}: ` : ''}${cleanTextForPrompt(line, 120)}`;
        if (!arr.includes(snippet)) arr.push(snippet);
      }
    }
  };

  for (const m of pool) {
    const raw = String(m?.text || '').replace(/https?:\/\/\S+/g, ' ');
    const day = m?.date || '';
    const sender = m?.sender || '';
    for (const hit of raw.matchAll(handleRe)) record(`@${hit[1]}`, day, 2, raw, sender);
    for (const hit of raw.matchAll(relationRe)) record(`${hit[1]} ${hit[2]}`, day, 2, raw, sender);
    const tokens = raw.split(/\s+/);
    for (let i = 1; i < tokens.length; i++) {
      const prev = tokens[i - 1];
      if (/[.!?…]$/.test(prev)) continue;
      const w = tokens[i].replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, '');
      if (w.length >= 3 && w.length <= 20 && /^[A-Z][a-z]+$/.test(w)) {
        record(w, day, 1, raw, sender);
      }
    }
  }

  return [...counts.entries()]
    .map(([key, count]) => ({
      name: display.get(key),
      count,
      days: daySets.get(key)?.size || 0,
      relHints: [...(relHints.get(key) || [])].slice(0, 3),
      samples: (snippets.get(key) || []).slice(0, 2),
    }))
    .filter((x) => x.days >= 2 || x.count >= 4 || x.relHints.length > 0)
    .sort((a, b) => (b.days * 3 + b.count + b.relHints.length * 4) - (a.days * 3 + a.count + a.relHints.length * 4))
    .slice(0, 14);
}

const DETECTIVE_BLOCK_RE = /\b(?:block(?:ed|ing|s)?|unblock(?:ed|ing|s)?|mute[ds]?|restrict(?:ed)?|removed me|unfollow(?:ed)?)\b/i;
const DETECTIVE_SWITCH_RE = /(?:\B@[a-z0-9_.]{3,28}\b|\b(?:alt\s*acc(?:ount)?|second\s*acc(?:ount)?|main\s*acc(?:ount)?|other\s*acc(?:ount)?|new\s*number|switch(?:ed|ing)?\s+to|text\s+me\s+on|dm\s+me\s+on|snapchat|whatsapp|telegram|discord)\b)/i;
const DETECTIVE_ULTIMATUM_RE = /\b(?:block\s+me|burden|hate\s+me|hate\s+myself|leave\s+me|forget\s+me|done\s+with\s+(?:this|you|u|me)|last\s+time|never\s+again|tired\s+of|don'?t\s+care\s+anymore|ruin(?:ed|ing)?|my\s+fault|i'?m\s+the\s+problem|kill\s+myself|end\s+it|no\s+point|throw\s+me\s+away)\b/i;
const DETECTIVE_TOOL_RE = /\b(?:chatgpt|chat\s*gpt|\bgpt\b|gemini|claude|screenshot(?:s|ted)?|screen\s*record(?:ed|ing)?|\bss\b|therapist|therapy|reddit|quora|google[ds]?)\b/i;
const DETECTIVE_BOUNDARY_RE = /\b(?:too\s+strong|need\s+(?:space|time|a\s+break)|give\s+me\s+space|slow\s+down|uncomfortable|not\s+ready|can'?t\s+do\s+this|leave\s+me\s+alone|please\s+stop|stop\s+saying|heart\s+heavy|hurts?\s+me|overwhelm(?:ed|ing)?|boundaries|boundary|don'?t\s+want\s+to\s+hurt\s+you)\b/i;
const DETECTIVE_REACTION_RE = /\b(?:burden|block\s+me|sorry|hate\s+myself|my\s+fault|leave|die|fine\.?|whatever|dramatic|overreact(?:ing)?|crazy|pagal|always\s+like\s+this|never\s+enough|throw\s+me\s+away|unloveable|ruin)\b/i;
const DETECTIVE_FILLER_PHRASE_RE = /^(?:good\s+(?:morning|night|evening|afternoon)|how\s+are\s+you|what\s+are\s+you\s+doing|where\s+are\s+you|ok+\s+ok+|haan+\s+haan+|yes+\s+yes+|no+\s+no+|i\s+don'?t\s+know|wait\s+a\s+sec|on\s+my\s+way|call\s+me|talk\s+later|see\s+you|thank\s+you|take\s+care)$/i;

export function buildPatternDetectiveSheet(pool, youName = 'You', partnerName = 'Partner') {
  const blockEvents = [];
  const blockBySpeaker = { you: 0, partner: 0 };
  const switchEvents = [];
  const handleCounts = new Map();
  const ultimatumEvents = [];
  const ultimatumBySpeaker = { you: 0, partner: 0 };
  const toolEvents = [];
  const boundaryFlips = [];
  const capsSpikes = { you: 0, partner: 0 };
  const phraseStats = new Map();
  let lastBoundary = null;

  const cleanQuote = (t, max = 110) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, max);
  const whoKey = (sender) => (sender === youName ? 'you' : (sender === partnerName ? 'partner' : 'other'));
  const pushSample = (arr, item, limit = 4) => {
    if (arr.length >= limit) return;
    if (arr.some((x) => x.date === item.date && x.quote === item.quote)) return;
    arr.push(item);
  };

  for (let i = 0; i < (pool || []).length; i++) {
    const m = pool[i];
    const raw = String(m?.text || '').trim();
    if (!raw || m?.isMediaOnly) continue;
    const sender = String(m?.sender || '');
    const date = String(m?.date || '');
    const side = whoKey(sender);

    if (DETECTIVE_BLOCK_RE.test(raw)) {
      if (side === 'you' || side === 'partner') blockBySpeaker[side]++;
      pushSample(blockEvents, { date, sender, quote: cleanQuote(raw) }, 4);
    }

    if (DETECTIVE_SWITCH_RE.test(raw)) {
      const handles = raw.match(/\B@[a-z0-9_.]{3,28}\b/gi) || [];
      for (const h of handles) {
        const key = h.toLowerCase();
        handleCounts.set(key, (handleCounts.get(key) || 0) + 1);
      }
      pushSample(switchEvents, { date, sender, quote: cleanQuote(raw) }, 4);
    }

    if (DETECTIVE_ULTIMATUM_RE.test(raw)) {
      if (side === 'you' || side === 'partner') ultimatumBySpeaker[side]++;
      pushSample(ultimatumEvents, { date, sender, quote: cleanQuote(raw) }, 4);
    }

    if (DETECTIVE_TOOL_RE.test(raw)) {
      pushSample(toolEvents, { date, sender, quote: cleanQuote(raw) }, 3);
    }

    // Track ALL-CAPS shouting bursts (ignores short acronyms like "OK"/"LOL")
    const letters = raw.replace(/[^a-zA-Z]/g, '');
    if (letters.length >= 10 && raw.includes(' ') && letters === letters.toUpperCase()) {
      if (side === 'you' || side === 'partner') capsSpikes[side]++;
    }

    // Track boundary -> immediate reaction reversal within next 6 messages
    if (lastBoundary && i - lastBoundary.idx <= 6 && side !== 'other' && side !== lastBoundary.side && DETECTIVE_REACTION_RE.test(raw)) {
      pushSample(boundaryFlips, {
        date: lastBoundary.date || date,
        fromSender: lastBoundary.sender,
        boundary: lastBoundary.quote,
        replySender: sender,
        reply: cleanQuote(raw),
      }, 4);
      lastBoundary = null;
    } else if (side !== 'other' && raw.length >= 12 && DETECTIVE_BOUNDARY_RE.test(raw)) {
      lastBoundary = { idx: i, date, sender, side, quote: cleanQuote(raw, 95) };
    }

    // Repeated dramatic/distinct short phrases (2-6 words) across >=2 separate days
    const norm = raw.toLowerCase().replace(/[^a-z0-9\s']/g, ' ').replace(/\s+/g, ' ').trim();
    const wc = norm ? norm.split(' ').length : 0;
    if (wc >= 2 && wc <= 6 && norm.length >= 8 && norm.length <= 48 && !DETECTIVE_FILLER_PHRASE_RE.test(norm)) {
      const k = `${side}|${norm}`;
      let st = phraseStats.get(k);
      if (!st) {
        if (phraseStats.size >= 12000) continue; // cap memory on huge archives
        st = { sender, phrase: cleanQuote(raw, 52), count: 0, days: new Set() };
        phraseStats.set(k, st);
      }
      st.count++;
      if (date) st.days.add(date);
    }
  }

  const repeatedPhrases = [...phraseStats.values()]
    .filter((s) => s.count >= 3 && s.days.size >= 2)
    .sort((a, b) => (b.days.size * 2 + b.count) - (a.days.size * 2 + a.count))
    .slice(0, 6);

  const totalBlocks = blockBySpeaker.you + blockBySpeaker.partner;
  const totalUltimatums = ultimatumBySpeaker.you + ultimatumBySpeaker.partner;
  const topHandles = [...handleCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([h, c]) => `${h} (${c}x)`);

  const lines = [];
  if (totalBlocks > 0) {
    lines.push(`- Block/unblock/mute mentions: ${totalBlocks}x (${youName}: ${blockBySpeaker.you}, ${partnerName}: ${blockBySpeaker.partner}) — ${blockEvents.slice(0, 3).map((e) => `[${e.date}] ${e.sender}: "${e.quote}"`).join(' | ')}`);
  }
  if (switchEvents.length || topHandles.length) {
    lines.push(`- Account/handle/platform switches:${topHandles.length ? ` handles ${topHandles.join(', ')};` : ''} ${switchEvents.slice(0, 3).map((e) => `[${e.date}] ${e.sender}: "${e.quote}"`).join(' | ')}`);
  }
  if (totalUltimatums > 0) {
    lines.push(`- Self-blame / dramatic ultimatum phrases: ${totalUltimatums}x (${youName}: ${ultimatumBySpeaker.you}, ${partnerName}: ${ultimatumBySpeaker.partner}) — ${ultimatumEvents.slice(0, 3).map((e) => `[${e.date}] ${e.sender}: "${e.quote}"`).join(' | ')}`);
  }
  if (boundaryFlips.length) {
    lines.push(`- Boundary -> immediate reaction loops (${boundaryFlips.length} caught): ${boundaryFlips.slice(0, 3).map((b) => `[${b.date}] ${b.fromSender}: "${b.boundary}" -> ${b.replySender}: "${b.reply}"`).join(' | ')}`);
  }
  if (toolEvents.length) {
    lines.push(`- Outside tools / screenshots cited: ${toolEvents.map((e) => `[${e.date}] ${e.sender}: "${e.quote}"`).join(' | ')}`);
  }
  if (capsSpikes.you + capsSpikes.partner >= 3) {
    lines.push(`- ALL-CAPS shouting bursts: ${youName} ${capsSpikes.you}x, ${partnerName} ${capsSpikes.partner}x`);
  }
  if (repeatedPhrases.length) {
    lines.push(`- Recurring short phrases across multiple days: ${repeatedPhrases.map((p) => `${p.sender} "${p.phrase}" (${p.count}x / ${p.days.size}d)`).join(' · ')}`);
  }

  return {
    text: lines.length
      ? `FULL-ARCHIVE PATTERN DETECTIVE SHEET (scanned across 100% of ${pool.length.toLocaleString()} usable messages — weave real receipts naturally, never dump raw counts like a spreadsheet!):\n${lines.join('\n')}`.slice(0, 1800)
      : '',
    counts: {
      blocks: totalBlocks,
      ultimatums: totalUltimatums,
      switches: switchEvents.length,
      boundaryFlips: boundaryFlips.length,
      tools: toolEvents.length,
      capsYou: capsSpikes.you,
      capsPartner: capsSpikes.partner,
    },
    repeatedPhrases,
  };
}

function buildEditorialDossier(messages, pool, days, meta) {
  const youName = meta?.youName || 'You';
  const partnerName = meta?.partnerName || 'Partner';
  const totalMsgs = meta?.messageCount || messages.length;
  const youMsgs = messages.filter((m) => m?.sender === youName);
  const partnerMsgs = messages.filter((m) => m?.sender === partnerName);
  const avgLen = (arr) => {
    const txt = arr.filter((m) => !m?.isMediaOnly && m?.text);
    if (!txt.length) return 0;
    return Math.round(txt.reduce((s, m) => s + String(m.text).trim().length, 0) / txt.length);
  };
  const lateNightCount = pool.filter((m) => {
    const h = Number(String(m?.time || '').slice(0, 2));
    return Number.isFinite(h) && (h >= 23 || h < 5);
  }).length;
  const lateNightPct = pool.length ? Math.round((lateNightCount / pool.length) * 100) : 0;

  // Who usually restarts conversations after >=4h gap?
  let youStarts = 0;
  let partnerStarts = 0;
  let prevTs = 0;
  for (const m of pool) {
    const ts = Number.isFinite(m?.ts) ? m.ts : Date.parse(`${m?.date || '2020-01-01'}T${m?.time || '00:00'}:00Z`) || 0;
    if (!prevTs || (ts > prevTs && (ts - prevTs) >= 4 * 3600000)) {
      if (m.sender === youName) youStarts++;
      else if (m.sender === partnerName) partnerStarts++;
    }
    if (ts > 0) prevTs = ts;
  }

  // Peak days + biggest silence gap comeback + emotionally charged long turns
  const dayCounts = new Map();
  for (const m of pool) {
    if (m?.date) dayCounts.set(m.date, (dayCounts.get(m.date) || 0) + 1);
  }
  const peakDays = [...dayCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([d, c]) => `${d} (${c} lines)`);
  const sortedDates = [...dayCounts.keys()].sort();
  let biggestGap = { days: 0, from: '', to: '' };
  for (let i = 1; i < sortedDates.length; i++) {
    const d1 = Date.parse(`${sortedDates[i - 1]}T00:00:00Z`);
    const d2 = Date.parse(`${sortedDates[i]}T00:00:00Z`);
    const diff = Math.round((d2 - d1) / 86400000) - 1;
    if (diff > biggestGap.days) biggestGap = { days: diff, from: sortedDates[i - 1], to: sortedDates[i] };
  }

  // Cast, pronouns (English + Hinglish grammar!) & side characters with relationship snippets
  const pronounClues = inferPronounClues(pool, youName, partnerName);
  const sideChars = detectSideCharactersAndMotifs(pool, new Set([youName, partnerName, youName.split(/\s+/)[0], partnerName.split(/\s+/)[0]]));
  const patternSheet = buildPatternDetectiveSheet(pool, youName, partnerName);

  // Sample contiguous multi-turn scenes across the archive for the Architect call
  // Reserve Opening + Latest + Comeback first so the ending of a long chat is never chopped off!
  const pickedIdx = new Set();
  const reserved = [];
  const extras = [];
  const addWindow = (centerIdx, label, before = 2, after = 5, isPriority = false) => {
    if (centerIdx < 0 || centerIdx >= pool.length || pickedIdx.has(centerIdx)) return;
    const w = extractContiguousWindow(pool, centerIdx, before, after);
    if (!w.length) return;
    for (let i = Math.max(0, centerIdx - before); i <= Math.min(pool.length - 1, centerIdx + after); i++) pickedIdx.add(i);
    const obj = { label, start: w[0]?.date || '', lines: w.map((m) => formatMessageLine(m, 165)) };
    (isPriority ? reserved : extras).push(obj);
  };

  if (pool.length) {
    addWindow(Math.min(2, pool.length - 1), 'Opening scene', 2, 7, true);
    addWindow(Math.max(0, pool.length - 4), 'Latest scene', 5, 4, true);
    if (biggestGap.days >= 3 && biggestGap.to) {
      const comebackIdx = pool.findIndex((m) => m.date === biggestGap.to);
      if (comebackIdx >= 0) addWindow(comebackIdx, `After ${biggestGap.days}-day silence (${biggestGap.to})`, 1, 6, true);
    }
    const highDates = [...dayCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([d]) => d);
    for (const d of highDates) {
      const idx = pool.findIndex((m) => m.date === d);
      if (idx >= 0) addWindow(idx + 1, `High-activity day ${d}`, 1, 6);
    }
    const tensionRe = /\b(?:trust|lie|lied|lying|truth|promise|sorry|apolog|miss|hurt|block|unblock|fight|angry|gussa|leave|leaving|goodbye|done|over|weird|crazy|secret|honest|feel|cry|cried|scared|jealous|alone|forever|always|never|exam|result|hostel|doctor|hospital|money|parents|mummy|papa|marry|love|hate|stupid|pagal|cheat|explain|understand)\b/i;
    const turningCandidates = [];
    for (let i = 0; i < pool.length; i++) {
      const txt = String(pool[i]?.text || '');
      if (txt.length >= 65 || tensionRe.test(txt)) turningCandidates.push(i);
    }
    const stride = Math.max(1, Math.floor(turningCandidates.length / 8));
    for (let k = 0; k < turningCandidates.length && (reserved.length + extras.length) < 18; k += stride) {
      const idx = turningCandidates[k];
      addWindow(idx, `Turning moment (${pool[idx].date || ''})`, 2, 5);
    }
    for (const frac of [0.18, 0.35, 0.52, 0.68, 0.84]) {
      const idx = Math.floor(pool.length * frac);
      addWindow(idx, `Timeline window (${pool[idx]?.date || ''})`, 2, 4);
    }
  }

  const MAX_WINDOWS_CHARS = 56000;
  const chosenWindows = [...reserved];
  let usedWinChars = chosenWindows.reduce((n, w) => n + w.label.length + w.lines.join('\n').length + 12, 0);
  for (const w of extras) {
    const cost = w.label.length + w.lines.join('\n').length + 12;
    if (usedWinChars + cost > MAX_WINDOWS_CHARS) continue;
    chosenWindows.push(w);
    usedWinChars += cost;
  }
  let windowsText = chosenWindows
    .sort((a, b) => a.start.localeCompare(b.start))
    .map((w) => `--- ${w.label} ---\n${w.lines.join('\n')}`)
    .join('\n\n');

  const formatPronounSummary = (p) => {
    const clueBit = p.samples.length ? ` (clues: ${p.samples.slice(0, 2).map((x) => `"${x}"`).join(' · ')})` : '';
    return `${p.name}: ${p.guess} [he:${p.he}/she:${p.she}]${clueBit}`;
  };

  const todayIso = new Date().toISOString().slice(0, 10);
  const firstDate = sortedDates[0] || '';
  const lastDate = sortedDates[sortedDates.length - 1] || '';
  const spanDays = (firstDate && lastDate) ? Math.max(1, Math.round((Date.parse(`${lastDate}T00:00:00Z`) - Date.parse(`${firstDate}T00:00:00Z`)) / 86400000) + 1) : (days?.length || 1);
  const youSharePct = (youMsgs.length + partnerMsgs.length) ? Math.round((youMsgs.length / (youMsgs.length + partnerMsgs.length)) * 100) : 50;
  const msgsPerDay = Math.max(1, Math.round(totalMsgs / Math.max(1, spanDays)));
  const lastTs = lastDate ? Date.parse(`${lastDate}T00:00:00Z`) : 0;
  const daysSinceLast = lastTs ? Math.max(0, Math.round((Date.now() - lastTs) / 86400000)) : 0;

  const dossierHeader = [
    `REAL-TIME SCALE & RHYTHM FACTS (weave the biggest facts naturally like a storyteller — NEVER dump bulleted stat tables!):`,
    `- Today's date: ${todayIso}${lastDate && daysSinceLast >= 2 ? ` (${daysSinceLast} days since the very last message on ${lastDate})` : ''}`,
    `- Total scale: ${totalMsgs.toLocaleString()} messages across ${spanDays} calendar days (${days?.length || sortedDates.length || 1} active days, ${firstDate} to ${lastDate}), roughly ${msgsPerDay} messages a day.`,
    `- Reader ("you"): ${youName} (${youSharePct}% of texts, ${youMsgs.length.toLocaleString()} msgs, avg ~${avgLen(youMsgs)} chars/msg, restarted ~${youStarts} times)`,
    `- Other person: ${partnerName} (${100 - youSharePct}% of texts, ${partnerMsgs.length.toLocaleString()} msgs, avg ~${avgLen(partnerMsgs)} chars/msg, restarted ~${partnerStarts} times)`,
    `- Pronouns detected from chat grammar (English + Hinglish): ${formatPronounSummary(pronounClues.you)} | ${formatPronounSummary(pronounClues.partner)}`,
    `- Late-night share (11 PM–5 AM): ~${lateNightPct}%`,
    peakDays.length ? `- Busiest days: ${peakDays.join(', ')}` : '',
    biggestGap.days >= 2 ? `- Longest silence inside the chat: ${biggestGap.days} days (${biggestGap.from} -> ${biggestGap.to})` : '',
    sideChars.length ? `- Side people / handles mentioned (with clues):\n${sideChars.map((c) => `  * ${c.name} (${c.days}d${c.relHints.length ? `, clues: ${c.relHints.join('/')}` : ''})${c.samples[0] ? ` — "${c.samples[0]}"` : ''}`).join('\n')}` : '',
    patternSheet.text ? `\n${patternSheet.text}` : '',
    pool.length ? `- EXACT OPENING LINES:\n${pool.slice(0, 5).map((m) => '  ' + formatMessageLine(m, 140)).join('\n')}` : '',
    pool.length > 5 ? `- EXACT FINAL LINES:\n${pool.slice(-6).map((m) => '  ' + formatMessageLine(m, 140)).join('\n')}` : '',
  ].filter(Boolean).join('\n');

  const compactHeader = [
    `REAL-TIME SCALE: ${totalMsgs.toLocaleString()} msgs across ${spanDays} calendar days (${days?.length || sortedDates.length || 1} active, ${firstDate} to ${lastDate}, ~${msgsPerDay}/day). Today: ${todayIso}${lastDate && daysSinceLast >= 2 ? ` (${daysSinceLast}d since last msg)` : ''}.`,
    `- Reader ("you"): ${youName} (${youSharePct}%, avg ~${avgLen(youMsgs)} chars, restarted ~${youStarts}x) | Other: ${partnerName} (${100 - youSharePct}%, avg ~${avgLen(partnerMsgs)} chars, restarted ~${partnerStarts}x) | Late-night: ~${lateNightPct}%`,
    `- Pronouns: ${formatPronounSummary(pronounClues.you)} | ${formatPronounSummary(pronounClues.partner)}`,
    biggestGap.days >= 2 ? `- Longest silence: ${biggestGap.days}d (${biggestGap.from} -> ${biggestGap.to})` : '',
    patternSheet.text ? patternSheet.text.slice(0, 850) : '',
  ].filter(Boolean).join('\n');

  if (!windowsText) {
    windowsText = pool.slice(0, 80).map((m) => formatMessageLine(m, 165)).join('\n');
  }

  return { dossierHeader, compactHeader, windowsText, pronounClues, sideChars, patternSheet };
}

function buildChapterEvidenceBlock(pool, chapter, { maxChars = 28000, globalUsedCenters = null } = {}) {
  const kws = (Array.isArray(chapter?.keywords) ? chapter.keywords : [])
    .map((k) => String(k || '').toLocaleLowerCase().trim())
    .filter((k) => k.length >= 3 && !EDITORIAL_STOPWORDS.has(k));
  const dateKws = new Set(kws.filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k)));
  const wordKws = kws
    .filter((k) => !dateKws.has(k))
    .map((k) => {
      const escKw = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return /^[a-z0-9_]+$/i.test(k) ? new RegExp(`\\b${escKw}\\b`, 'i') : null;
    });
  const textKws = kws.filter((k) => !dateKws.has(k));
  const focus = String(chapter?.time_focus || 'recurring').toLowerCase();

  let sliceStart = 0;
  let sliceEnd = pool.length;
  if (focus === 'opening') { sliceEnd = Math.max(20, Math.floor(pool.length * 0.25)); }
  else if (focus === 'early') { sliceEnd = Math.max(25, Math.floor(pool.length * 0.42)); }
  else if (focus === 'middle') { sliceStart = Math.floor(pool.length * 0.22); sliceEnd = Math.max(sliceStart + 25, Math.floor(pool.length * 0.78)); }
  else if (focus === 'late') { sliceStart = Math.floor(pool.length * 0.58); }

  const matchIndices = [];
  if (textKws.length || dateKws.size) {
    for (let i = 0; i < pool.length; i++) {
      const m = pool[i];
      const txt = String(m.text || '');
      const txtLc = txt.toLocaleLowerCase();
      let hits = 0;
      if (dateKws.has(m.date || '')) hits += 2;
      for (let ki = 0; ki < textKws.length; ki++) {
        const re = wordKws[ki];
        if (re ? re.test(txt) : txtLc.includes(textKws[ki])) hits++;
      }
      if (hits > 0) {
        const inEra = i >= sliceStart && i < sliceEnd;
        const alreadyUsed = globalUsedCenters?.has(i) ? -4 : 0;
        const score = hits * 3 + (inEra ? 4 : 0) + (txt.length >= 60 ? 1 : 0) + alreadyUsed;
        matchIndices.push({ idx: i, score, date: m.date || 'unknown' });
      }
    }
    matchIndices.sort((a, b) => b.score - a.score);
  }

  const chosenCenters = [];
  const usedIdx = new Set();
  const perDay = new Map();
  const tryAdd = (idx, maxPerDay = 3) => {
    if (idx < 0 || idx >= pool.length || usedIdx.has(idx)) return false;
    const d = pool[idx].date || 'unknown';
    if ((perDay.get(d) || 0) >= maxPerDay) return false;
    perDay.set(d, (perDay.get(d) || 0) + 1);
    chosenCenters.push(idx);
    for (let j = Math.max(0, idx - 3); j <= Math.min(pool.length - 1, idx + 4); j++) {
      usedIdx.add(j);
      globalUsedCenters?.add(j);
    }
    return true;
  };

  for (const m of matchIndices) {
    if (chosenCenters.length >= 22) break;
    tryAdd(m.idx, 3);
  }

  // Always add chronological multi-turn anchors from the chapter's time_focus so scenes read smoothly
  const eraLen = Math.max(1, sliceEnd - sliceStart);
  const anchorCount = Math.max(6, 16 - Math.min(10, chosenCenters.length));
  for (let k = 0; k < anchorCount; k++) {
    const idx = sliceStart + Math.floor((eraLen - 1) * (anchorCount > 1 ? k / (anchorCount - 1) : 0));
    tryAdd(idx, 2);
  }

  chosenCenters.sort((a, b) => a - b);
  const blocks = [];
  let chars = 0;
  for (const c of chosenCenters) {
    const win = extractContiguousWindow(pool, c, 2, 5);
    const label = `--- Scene around ${win[0]?.date || 'unknown'} ---`;
    const body = win.map((m) => formatMessageLine(m, 180)).join('\n');
    const chunk = `${label}\n${body}`;
    if (chars + chunk.length > maxChars && blocks.length >= 3) break;
    blocks.push(chunk);
    chars += chunk.length + 2;
  }
  return blocks.join('\n\n');
}

function buildEraSessionDigest(pool, startIdx, endIdx, { maxChars = 28000 } = {}) {
  const slice = pool.slice(Math.max(0, startIdx), Math.min(pool.length, endIdx));
  if (!slice.length) return '';

  // Group into real ~1-hour conversation sessions so the model sees the WHOLE stretch moving forward
  const sessions = [];
  let cur = [slice[0]];
  for (let i = 1; i < slice.length; i++) {
    const prev = slice[i - 1];
    const m = slice[i];
    const prevTs = Number.isFinite(prev?.ts) ? prev.ts : Date.parse(`${prev.date || ''}T${prev.time || '00:00'}:00Z`);
    const curTs = Number.isFinite(m?.ts) ? m.ts : Date.parse(`${m.date || ''}T${m.time || '00:00'}:00Z`);
    const gapMins = (Number.isFinite(prevTs) && Number.isFinite(curTs)) ? (curTs - prevTs) / 60000 : (m.date !== prev.date ? 999 : 5);
    if (gapMins >= 60) {
      sessions.push(cur);
      cur = [m];
    } else {
      cur.push(m);
    }
  }
  sessions.push(cur);

  // Pick evenly spread + highest-substance sessions across the ENTIRE era (never just 5 messages!)
  const maxSessions = Math.min(sessions.length, 26);
  const pickedIdx = new Set();
  if (sessions.length <= maxSessions) {
    for (let i = 0; i < sessions.length; i++) pickedIdx.add(i);
  } else {
    pickedIdx.add(0);
    pickedIdx.add(sessions.length - 1);
    const step = (sessions.length - 1) / Math.max(1, maxSessions - 1);
    for (let k = 1; k < maxSessions - 1; k++) pickedIdx.add(Math.round(k * step));
    const heaviest = sessions
      .map((s, idx) => ({ idx, w: s.length + s.reduce((a, m) => a + Math.min(30, String(m.text || '').length / 6), 0) }))
      .sort((a, b) => b.w - a.w);
    for (const h of heaviest) {
      if (pickedIdx.size >= maxSessions) break;
      pickedIdx.add(h.idx);
    }
  }

  const ordered = [...pickedIdx].sort((a, b) => a - b);
  const linesPerSession = Math.max(3, Math.min(7, Math.floor(110 / Math.max(1, ordered.length))));
  const blocks = [];
  let used = 0;
  for (const si of ordered) {
    const sess = sessions[si];
    const startT = sess[0]?.time ? ` ${sess[0].time}` : '';
    const endT = sess[sess.length - 1]?.time && sess[sess.length - 1].time !== sess[0]?.time ? `–${sess[sess.length - 1].time}` : '';
    const starter = sess[0]?.sender || '';
    const header = `[Session · ${sess[0]?.date || ''}${startT}${endT} · ${sess.length} msgs · started by ${starter}]`;

    // Representative macro sweep of each session: opening, key substance, closing
    let chosen;
    if (sess.length <= linesPerSession) {
      chosen = sess;
    } else {
      const idxSet = new Set([0, sess.length - 1]);
      const ranked = sess
        .map((m, idx) => ({ idx, sc: scoreMessageSubstance(m) }))
        .sort((a, b) => b.sc - a.sc);
      for (const r of ranked) {
        if (idxSet.size >= linesPerSession) break;
        idxSet.add(r.idx);
      }
      chosen = [...idxSet].sort((a, b) => a - b).map((idx) => sess[idx]);
    }
    const body = chosen.map((m) => `  ${m.sender}: ${cleanTextForPrompt(m.text, 165)}`).join('\n');
    const chunk = `${header}\n${body}`;
    if (used + chunk.length > maxChars && blocks.length >= 4) break;
    blocks.push(chunk);
    used += chunk.length + 2;
  }
  return blocks.join('\n\n');
}

export function formatRelationshipDetailRule(detail = '') {
  const keys = Array.isArray(detail)
    ? [...new Set(detail.map((d) => String(d || '').trim().toLowerCase()).filter(Boolean))]
    : String(detail || '').split(',').map((d) => d.trim().toLowerCase()).filter(Boolean);
  const rules = {
    'long-distance': 'LONG-DISTANCE: They live in different cities/countries or time zones! Account for delayed morning/night replies, higher texting volume (texting replaces hangouts), missing each other, video/call mentions, and visit/travel plans — do NOT misread distance gaps as coldness or lack of effort.',
    'online-only': 'ONLINE-ONLY (NEVER MET YET): Read trust-building, comfort opening up over screens, imagination vs real-life follow-through, and whether concrete plans to meet are moving forward or stalling.',
    'talking-stage': 'TALKING STAGE / SITUATIONSHIP: Still figuring things out — read mixed signals, effort balance, flirting vs pullback, clarity vs ambiguity, and whether the bond is moving toward something real or stalling.',
    'in-person': 'SAME CITY / MEET IN PERSON: Texts are only the in-between-hangouts layer, so do not over-interpret brief logistics pings as emotional distance when they see each other offline.',
    ex: 'EX / PAST RELATIONSHIP: Read unresolved loops, nostalgia, closure attempts, boundaries, and honestly examine why contact continued or stopped.',
  };
  const lines = keys.map((k) => rules[k]).filter(Boolean);
  if (!lines.length) return '';
  return `DISTANCE / STAGE CONTEXT (combine all that apply):\n- ${lines.join('\n- ')}`;
}

function buildPerspectiveAndVoiceBlock({ youName, partnerName, relHint, relationshipDetail = '', readerConfirmed, reportTone = 'direct', reportContext = '', reportLang = 'auto' }) {
  const toneLine = reportTone === 'warm'
    ? '- TONE: Warm, caring, and honest — like a close friend telling the real story kindly.'
    : reportTone === 'funny'
      ? '- TONE: Light, witty, and real — tease the funny habits while still being fair about what actually mattered.'
      : '- TONE: Honest, clear, and straight — tell the truth plainly without sugarcoating or being mean.';
  return [
    `READER PERSPECTIVE LOCK (NON-NEGOTIABLE):`,
    `- The person reading this report is "${youName}"${readerConfirmed ? ' (selected by the user)' : ''}.`,
    `- Speak DIRECTLY TO "${youName}" face-to-face using "I" and "you"/"your" from the very first sentence to the very last ("I'm not going to soften this for you...", "Look at what you did on...", "Notice how ${partnerName} reacted when you...").`,
    `- Address "${youName}" by name in the title when it lands harder, and speak to them like a real person talking straight to them — NEVER write a detached third-person summary about "${youName}".`,
    `- Use the detected **real names and pronouns (he/him or she/her)** naturally whenever the chat clues support it! Only fall back to "${partnerName}" or they/them when truly unclear — never awkwardly dodge "he" or "she" when Hinglish/English grammar (raha/rahi, gaya/gayi, bhai/didi, gf/bf, name) clearly tells you.`,
    '- Whenever a side person or handle is mentioned and matters to the story, name WHO they are (friend, sister, roommate, ex, professor, crush, etc.) using the chat clues.',
    `- NEVER flip who "you" is, even if "${partnerName}" sent more messages.`,
    '',
    `RELATIONSHIP CONTEXT: ${relHint}`,
    formatRelationshipDetailRule(relationshipDetail),
    reportContext ? `EXTRA NOTE FROM READER: "${String(reportContext).slice(0, 240)}" (use this to understand the real story behind the texts).` : '',
    toneLine,
    formatReportLangRule(reportLang),
    '- Fit the true relationship completely:',
    '  * Family / Parent-Child / Siblings: warm and lightly funny about check-ins, meals, exams, worry, and family habits. NEVER imply romance.',
    '  * Best friends / Friend group: honest, funny, real talk about running jokes, plans, chaos, and loyalty.',
    '  * Colleague / Batchmate (acquaintance — not super close yet): NEVER assume deep intimacy, romance, or best-friend loyalty. Read the real surface-to-subtext vibe honestly: how warm vs formal they are, who puts in effort beyond favors/notes/logistics, whether replies feel polite-distant or genuinely opening up, reliability, awkward pauses, and subtle humor or green lights.',
    '  * Work / Study team: clear and relatable about deadlines, stress, putting things off, and backing each other up.',
    '  * Romantic / Ex / Situationship: real, honest storytelling about mixed signals, who tries harder, silent gaps, accountability, and what actually shifted.',
    '',
    'BIG-PICTURE STORYTELLING RULES (CRITICAL):',
    '- Write like a smart, honest friend stepping back and telling the BIG PICTURE of the whole conversation — NOT a textbook line-by-line summary of individual texts.',
    '- NEVER paraphrase one text message sentence by sentence ("Sam admitted X. Sam didn\'t stop there, adding Y. There was an admission about typos..."). Zoom out to what the WHOLE conversation was actually about during that stretch and how things moved.',
    '- Once you cover a moment, topic, or habit, move forward. NEVER repeat the same story, theme, or quote in another chapter.',
    '- Use simple everyday words a friend would say out loud. Easy to read on the first try even if English is a second language.',
    '- Connect cause and effect ("this led to this") and point out promises/plans that faded or went nowhere — ONLY when the chat truly backs it up.',
    '- Notice big patterns across sessions: who keeps reaching out, where momentum speeds up or dies, recurring jokes or tension, sudden topic shifts, and long quiet gaps.',
    '- Never use numbered list transitions ("First, ... Second, ... Ninth, ...") or roadmap previews ("I\'m going to walk you through chapter by chapter").',
    '- Use 1–2 short exact `bubbles` drops right after a setup line ending with a colon (e.g. "You shouted that you were a:" -> bubble: "BLOODY BURDEN ON U") — then immediately react to what that line caused! Never dump random unrelated bubbles.',
    '- Use contrast & "what actually flipped": compare what most people would do vs what actually happened ("Most people hearing that would dial back. Look at what you did instead.").',
    '- Use *italics* for sharp role-reversal contrast ("Within minutes, *she* was reassuring *you*..."). Use **bold** once on the sharpest thesis line ("My read is that **...**").',
    '- End each chapter with one short curiosity bridge handing off to what comes next ("That was only week one. Next comes the part that actually changed everything.").',
    '- Never dump dry stat tables — DO weave real scale naturally like a storyteller ("thirty-two thousand messages in fifty-five days, and you sent two thirds of them — roughly six hundred a day").',
    '- ZERO therapy-speak. ZERO invented quotes, dates, or events.',
  ].filter(Boolean).join('\n');
}

export async function generateEditorialReportAI(
  messages = [],
  days = [],
  meta = {},
  { engine = 'auto', workerUrl = '', geminiKey = '', signal, onProgress, onCheckpoint, resumeFrom = null } = {},
) {
  const cleanAll = (messages || []).filter((m) => isUsableConversationMessage(m) && cleanTextForPrompt(m.text, 240).length >= 3);
  if (cleanAll.length < 4) return null;

  const youName = meta?.youName || 'You';
  const partnerName = meta?.partnerName || 'Partner';
  const dayCount = days?.length || meta?.dayCount || 1;
  const startDate = meta?.startDate || days?.[0]?.date || '';
  const endDate = meta?.endDate || days?.[days.length - 1]?.date || '';
  const relHint = (meta?.modeOverride && meta.modeOverride !== 'auto')
    ? `${meta.modeOverride}${meta.inferredLabel ? ` (${meta.inferredLabel})` : ''} (explicitly chosen by user)`
    : (meta?.inferredLabel || meta?.mode || 'infer honestly from the chat itself');
  const readerConfirmed = Boolean(meta?.readerPerspectiveConfirmed);

  const isResuming = Boolean(resumeFrom?.outline?.length && Array.isArray(resumeFrom?.chapters));
  const nonErrand = cleanAll.filter((m) => !isErrandMessage(m));
  const pool = nonErrand.length >= 10 ? nonErrand : cleanAll;
  const proportionBlock = isResuming ? '' : buildArchiveProportionSummary(messages, days);
  const { dossierHeader, compactHeader, windowsText, pronounClues, sideChars } = buildEditorialDossier(messages, pool, days, meta);
  const voiceBlock = buildPerspectiveAndVoiceBlock({
    youName,
    partnerName,
    relHint,
    relationshipDetail: meta?.relationshipDetail || '',
    readerConfirmed,
    reportTone: meta?.reportTone || 'direct',
    reportContext: meta?.reportContext || '',
    reportLang: meta?.reportLang || 'auto',
  });
  const quoteExists = buildQuoteVerifier(messages);
  const opts = { engine, workerUrl, geminiKey, signal, jsonMode: true, maxOutputTokens: MAX_OUTPUT_TOKENS, tier: 'deep' };

  // Dedicated Cast & Pronoun Overclock Pass (spot he/she, real names & WHO every side person is!)
  let castBlock = String(resumeFrom?.castBlock || '');
  if (!castBlock && !resumeFrom?.outline?.length && pool.length >= 4) try {
    const castPrompt = [
      `You are building the accurate CAST & PRONOUNS sheet for a chat between "${youName}" and "${partnerName}".`,
      'Use English AND Hinglish grammar (raha/rahi, gaya/gayi, karta/karti, jaunga/jaungi, beta/beti, bhai/didi, names, self-intros, gf/bf/mummy/papa) to identify:',
      '1. Pronouns (he/him, she/her, or unclear) and real first name (if a username/handle hides it) for BOTH speakers.',
      '2. Every real side person mentioned (ignore places/apps/random capitalized words) — WHO they are (friend, roommate, sister, brother, ex, crush, boss, teacher, cousin, etc.) and their relation to each speaker.',
      'Return ONLY valid JSON:',
      '{"you":{"pronouns":"he/him|she/her|unclear","real_name":"","why":"short clue"},"partner":{"pronouns":"he/him|she/her|unclear","real_name":"","why":"short clue"},"side_people":[{"name":"exact name","relation":"e.g. roommate / best friend / sister / ex / crush / professor","role":"1 short line on why they come up"}]}',
      '',
      `GRAMMAR PRONOUN CLUES: ${youName} => ${pronounClues.you.guess} (he:${pronounClues.you.he}, she:${pronounClues.you.she}) | ${partnerName} => ${pronounClues.partner.guess} (he:${pronounClues.partner.he}, she:${pronounClues.partner.she})`,
      pronounClues.you.samples.length ? `${youName} sample clues:\n- ${pronounClues.you.samples.join('\n- ')}` : '',
      pronounClues.partner.samples.length ? `${partnerName} sample clues:\n- ${pronounClues.partner.samples.join('\n- ')}` : '',
      sideChars.length ? `MENTIONED NAMES / HANDLES WITH SAMPLE LINES:\n${sideChars.map((c) => `- ${c.name} (${c.days}d${c.relHints.length ? `, hints: ${c.relHints.join('/')}` : ''}): ${c.samples.map((x) => `"${x}"`).join(' | ')}`).join('\n')}` : '',
      '',
      'OPENING + ENDING SAMPLE:',
      pool.slice(0, 12).map((m) => formatMessageLine(m, 140)).join('\n'),
      '---',
      pool.slice(-12).map((m) => formatMessageLine(m, 140)).join('\n'),
    ].filter(Boolean).join('\n');
    const rawCast = await runPrompt(castPrompt, { ...opts, maxOutputTokens: 3584, thinkingLevel: 'low' });
    const parsedCast = extractJson(rawCast);
    if (parsedCast && typeof parsedCast === 'object') {
      const yLine = `- ${youName}: ${parsedCast.you?.pronouns || pronounClues.you.guess}${parsedCast.you?.real_name ? ` (real name: ${parsedCast.you.real_name})` : ''}${parsedCast.you?.why ? ` — ${parsedCast.you.why}` : ''}`;
      const pLine = `- ${partnerName}: ${parsedCast.partner?.pronouns || pronounClues.partner.guess}${parsedCast.partner?.real_name ? ` (real name: ${parsedCast.partner.real_name})` : ''}${parsedCast.partner?.why ? ` — ${parsedCast.partner.why}` : ''}`;
      const peopleLines = Array.isArray(parsedCast.side_people)
        ? parsedCast.side_people.slice(0, 14).filter((sp) => sp?.name).map((sp) => `  * ${sp.name} (${sp.relation || 'mentioned'})${sp.role ? `: ${sp.role}` : ''}`)
        : [];
      castBlock = [
        'VERIFIED CAST & PRONOUNS (use these naturally — he/she, real names, exact relationships!):',
        yLine,
        pLine,
        peopleLines.length ? `- Side people mentioned:\n${peopleLines.join('\n')}` : '',
      ].filter(Boolean).join('\n');
    }
  } catch {
    // Non-fatal: fall back cleanly to regex pronounClues + sideChars in dossierHeader
  }
  const fullDossierHeader = castBlock ? `${castBlock}\n\n${dossierHeader}` : dossierHeader;
  const chapterDossierHeader = castBlock ? `${castBlock}\n\n${compactHeader}` : compactHeader;

  // Scale chapter count honestly with full chat size — even 100k–130k+ message archives get full room!
  const targetChapters = pool.length >= 80000
    ? '22 to 28'
    : pool.length >= 35000
      ? '16 to 22'
      : pool.length >= 10000
        ? '12 to 16'
        : pool.length >= 2500
          ? '8 to 12'
          : pool.length >= 500
            ? '5 to 7'
            : pool.length >= 120
              ? '4 to 5'
              : '3';

  let report = isResuming ? {
    ...resumeFrom,
    chapters: [...resumeFrom.chapters],
    outline: [...resumeFrom.outline],
  } : null;

  if (!report) {
    onProgress?.('Reading your full timeline and planning chapters…', 8, null);
    const architectPrompt = [
      `You are planning a rich, multi-chapter, easy-to-read story report about the real chat between "${youName}" (the reader) and "${partnerName}" (${startDate} to ${endDate}, ${dayCount} active days).`,
      voiceBlock,
      '',
      proportionBlock,
      fullDossierHeader,
      '',
      'YOUR TASK FOR STAGE 1 (FULL BRIEFING + CHAPTER PLAN):',
      `Plan ${targetChapters} sequential chapters walking cleanly from the start of the chat all the way to the end. Each chapter covers its own non-overlapping stretch of time — ZERO repeating earlier moments, ZERO zooming into just 5 texts!`,
      'Also write a STOP-SCROLLING, unforgettable OPENING (`intro_blocks`) speaking straight to "${youName}" by name:',
      '- **Paragraph 1 (the hook):** Open straight on the real scale woven naturally in words (total messages, calendar days, who sent the bigger share, roughly how many texts a day). Connect any real alt-account/handle, major silence gap, or switch you spotted in the data. Note how long it has been from the final message until today\'s date. End Paragraph 1 with **one bold sentence dropping the single clearest, most honest truth from the whole chat** — don\'t make them wait till the end! (Match the real chat honestly: if it\'s toxic, controlling, or one-sided, call it out plainly without softening; if it\'s loving, warm, or funny family/friends, name that real bond sharply without forcing drama.)',
      '- **Paragraphs 2–3:** Step back and frame the **big-picture pattern** that explains how the whole chat actually moved — NEVER dissect a single text line by line, NEVER use numbered transitions ("First:", "Second:", ..., "Twelfth:"), and NEVER preview the chapter list.',
      '- Drop 1 to 2 short exact `bubbles` stacks only as proof.',
      '- For every chapter blueprint, include `title`, `emoji`, and `thesis` (1 simple clear sentence telling what that stretch is really about).',
      '',
      'Return ONLY valid JSON matching this exact schema:',
      '{',
      `  "title": "direct, punchy, hard-hitting title speaking to ${youName} by name when it fits (5-10 words)",`,
      '  "tagline": "1 clear, unfiltered line describing this real relationship in plain words",',
      '  "intro_blocks": [',
      '    {"type":"p","text":"full 5-8 sentence paragraph speaking directly to the reader with **bold** punchlines and *italic* emphasis"},',
      '    {"type":"bubbles","items":[{"sender":"exact speaker","text":"verbatim line","isYou":true}]}',
      '  ],',
      '  "outline": [',
      '    {',
      '      "emoji": "🎭",',
      '      "title": "Catchy Simple Chapter Title",',
      '      "thesis": "One simple sentence saying what this chapter is really about"',
      '    }',
      '  ]',
      '}',
      '',
      'CONTIGUOUS SCENE WINDOWS ACROSS THE ARCHIVE:',
      windowsText,
    ].join('\n');

    const parseJsonWithRetry = async (promptText) => {
      const raw = await runPrompt(promptText, opts);
      try {
        return extractJson(raw);
      } catch (firstErr) {
        if (signal?.aborted) throw firstErr;
        const retryPrompt = `${promptText}\n\nIMPORTANT: Your previous response could not be parsed as valid JSON. Return ONLY the single valid JSON object matching the schema above, with properly escaped double quotes inside string values and zero text outside JSON.`;
        const rawRetry = await runPrompt(retryPrompt, opts);
        return extractJson(rawRetry);
      }
    };

    const arch = await parseJsonWithRetry(architectPrompt);
    if (!arch || typeof arch !== 'object') {
      throw new Error('Could not build the chapter outline right now. Please try again.');
    }

    const outline = (Array.isArray(arch.outline) ? arch.outline : [])
      .map((ch) => ({
        emoji: String(ch?.emoji || '✨').slice(0, 6),
        title: String(ch?.title || 'Chapter').trim(),
        thesis: String(ch?.thesis || '').trim(),
        time_focus: String(ch?.time_focus || 'recurring').trim().toLowerCase(),
        keywords: Array.isArray(ch?.keywords) ? ch.keywords.map((k) => String(k || '').trim()).filter(Boolean).slice(0, 10) : [],
        beats: Array.isArray(ch?.beats) ? ch.beats.map((b) => String(b || '').trim()).filter(Boolean).slice(0, 6) : [],
      }))
      .filter((ch) => ch.title)
      .slice(0, 30);

    if (!outline.length) {
      throw new Error('Returned an empty chapter plan. Please try again.');
    }

    report = {
      title: String(arch.title || `Your Story with ${partnerName}`).trim(),
      tagline: String(arch.tagline || 'The jokes, the mixed signals, and the stuff nobody said out loud.').trim(),
      intro_blocks: cleanEditorialBlocks(arch.intro_blocks, quoteExists, youName),
      chapters: [],
      outline,
      incomplete: true,
      castBlock,
      readerYou: youName,
      readerPartner: partnerName,
      version: 2,
      generatedAt: new Date().toISOString(),
    };

    await onCheckpoint?.(report);
    onProgress?.(`Opening written · planning ${outline.length} chapters…`, 18, report);
  }

  const outline = report.outline;
  const pendingIndices = outline
    .map((bp, i) => ({ bp, i }))
    .filter(({ bp, i }) => !report.chapters.some((c) => c.index === i || c.title === bp.title));
  const byIdx = new Map();
  for (const ch of report.chapters) {
    const idx = Number.isInteger(ch.index) ? ch.index : outline.findIndex((bp) => bp.title === ch.title);
    if (idx >= 0) byIdx.set(idx, ch);
  }
  const otherChaptersList = outline
    .map((c, j) => `  ${j + 1}. "${c.title}" — ${c.thesis}`)
    .join('\n');
  let failedChapterError = null;
  let concurrency = 3;
  let saw429Downshift = false;
  let cursor = 0;
  let inFlight = 0;
  let activeLabels = new Set();

  // Sliding bounded-concurrency pool: zero pair-barrier stalling, adaptive downshift on 429!
  const runChapterTask = async ({ bp, i }) => {
    if (signal?.aborted) throw new DOMException('Report generation cancelled.', 'AbortError');
    activeLabels.add(i + 1);
    const pctNow = 20 + Math.round((byIdx.size / Math.max(1, outline.length)) * 75);
    onProgress?.(`Writing Chapter${activeLabels.size > 1 ? 's' : ''} ${[...activeLabels].sort((a, b) => a - b).join(', ')} of ${outline.length}…`, pctNow, report);

    const livePrior = outline
      .map((obp, j) => (j < i && byIdx.has(j) ? `Ch ${j + 1} "${obp.title}": ${byIdx.get(j).summary || obp.thesis}` : ''))
      .filter(Boolean);
    // Partition the ENTIRE chat chronologically into non-overlapping slices so every chapter owns a fresh stretch!
    const sliceStart = Math.floor((pool.length * i) / Math.max(1, outline.length));
    const sliceEnd = Math.max(sliceStart + 1, Math.floor((pool.length * (i + 1)) / Math.max(1, outline.length)));
    const sessionEvidence = buildEraSessionDigest(pool, sliceStart, sliceEnd, { maxChars: 48000 });
    const chapterPrompt = [
      `You are writing CHAPTER ${i + 1} of ${outline.length} in the report "${report.title}" (${report.tagline}).`,
      voiceBlock,
      '',
      chapterDossierHeader,
      '',
      `FULL REPORT MAP (stay strictly in YOUR chapter — NEVER repeat moments, topics, or quotes from earlier chapters!):`,
      otherChaptersList,
      livePrior.length ? `\nALREADY COVERED (move strictly FORWARD — do NOT re-tell or re-quote anything below):\n${livePrior.join('\n')}` : '',
      '',
      `YOUR CHAPTER FOCUS:`,
      `- Title: ${bp.emoji} ${bp.title}`,
      `- Big picture: ${bp.thesis}`,
      '',
      'HOW TO WRITE THIS CHAPTER (BIG PICTURE, NOT LINE-BY-LINE):',
      '- Read the full flow across these 1-hour conversation SESSIONS — zoom out to what defined this stretch, mood shifts, recurring habits, and what happened as a result (never paraphrase texts line-by-line!).',
      `- Write ${pool.length >= 120 ? '4 to 6' : '3 to 4'} crisp, easy-to-read paragraphs (3–5 natural sentences each; around **400 to 700 words**). Zero filler, zero repeating earlier chapters.`,
      '- Use the rhythm: setup line ending in a colon -> **1 single sharp verbatim bubble** (or 2 max) -> immediate reaction explaining what that moment *flipped* or proved.',
      '- Include **1 to 2 short verbatim `bubbles` drops** woven RIGHT into the story — copied word-for-word from the sessions below.',
      '- End on one short forward bridge handing off cleanly to the next stretch.',
      '',
      'Return ONLY valid JSON matching this exact schema:',
      '{',
      '  "summary": "1 short sentence summarizing what this stretch covered (so the next chapter never repeats it)",',
      '  "blocks": [',
      '    {"type":"p","text":"natural big-picture paragraph in simple everyday English with rare **bold** only where it truly lands"},',
      '    {"type":"bubbles","items":[{"sender":"exact speaker","text":"verbatim quote","isYou":true}]}',
      '  ]',
      '}',
      '',
      `CHRONOLOGICAL 1-HOUR CONVERSATION SESSIONS FOR CHAPTER ${i + 1} (move across the whole stretch):`,
      sessionEvidence,
    ].filter(Boolean).join('\n');

    try {
      let parsedCh = null;
      const chOpts = { ...opts, maxOutputTokens: 3584 };
      const rawCh = await runPrompt(chapterPrompt, chOpts);
      try {
        parsedCh = extractJson(rawCh);
      } catch (firstErr) {
        if (signal?.aborted) throw firstErr;
        const retryPrompt = `${chapterPrompt}\n\nIMPORTANT: Your previous reply could not be parsed as valid JSON (likely truncated or unescaped quote). Return ONLY a single valid JSON object with properly escaped quotes inside strings, slightly tighter paragraphs so it finishes cleanly inside JSON.`;
        const rawRetry = await runPrompt(retryPrompt, chOpts);
        parsedCh = extractJson(rawRetry);
      }
      const cleaned = cleanEditorialBlocks(parsedCh?.blocks, quoteExists, youName);
      if (!cleaned.length) return;
      byIdx.set(i, {
        index: i,
        emoji: bp.emoji,
        title: bp.title,
        thesis: bp.thesis,
        summary: String(parsedCh?.summary || bp.thesis || '').trim(),
        blocks: cleaned,
        wordCount: countProseWords(cleaned),
      });
      report.chapters = outline.map((_, idx) => byIdx.get(idx)).filter(Boolean);
      report.wordCount = countProseWords(report.intro_blocks) + report.chapters.reduce((s, c) => s + (c.wordCount || countProseWords(c.blocks)), 0);
      // Fire checkpoint asynchronously so the next chapter launches without blocking on disk I/O
      Promise.resolve(onCheckpoint?.(report)).catch(() => {});
      onProgress?.(
        report.chapters.length < outline.length
          ? `Loaded ${report.chapters.length} of ${outline.length} chapters — writing the rest…`
          : 'Your full report is ready',
        20 + Math.round((report.chapters.length / Math.max(1, outline.length)) * 78),
        report,
      );
    } catch (err) {
      if (err?.name === 'AbortError') throw err;
      failedChapterError = err;
      if (!saw429Downshift && (err?.status === 429 || /429|rate.?limit/i.test(String(err?.message || '')))) {
        saw429Downshift = true;
        concurrency = 2;
      }
    } finally {
      activeLabels.delete(i + 1);
    }
  };

  await new Promise((resolve, reject) => {
    let aborted = false;
    const pump = () => {
      if (aborted) return;
      if (signal?.aborted) {
        aborted = true;
        reject(new DOMException('Report generation cancelled.', 'AbortError'));
        return;
      }
      if (cursor >= pendingIndices.length && inFlight === 0) {
        resolve();
        return;
      }
      while (inFlight < concurrency && cursor < pendingIndices.length) {
        const item = pendingIndices[cursor++];
        const launchDelay = cursor <= concurrency ? (inFlight * 80) : 0;
        inFlight++;
        (async () => {
          try {
            if (launchDelay > 0) await abortableDelay(launchDelay, signal);
            await runChapterTask(item);
          } catch (e) {
            if (e?.name === 'AbortError' && !aborted) {
              aborted = true;
              reject(e);
              return;
            }
          } finally {
            inFlight--;
            pump();
          }
        })();
      }
    };
    pump();
  });

  report.incomplete = report.chapters.length < outline.length;
  const rawErrMsg = failedChapterError ? String(failedChapterError.message || '') : '';
  report.lastError = rawErrMsg
    ? (/json|parse|empty|truncat/i.test(rawErrMsg)
      ? 'One chapter got cut off before finishing — tap Finish remaining to pick it right back up.'
      : rawErrMsg)
    : '';
  report.wordCount = countProseWords(report.intro_blocks) + report.chapters.reduce((s, c) => s + (c.wordCount || countProseWords(c.blocks)), 0);
  report.generatedAt = new Date().toISOString();

  if (!report.chapters.length) {
    throw failedChapterError || new Error('Could not generate any chapters right now.');
  }
  await onCheckpoint?.(report);
  onProgress?.(report.incomplete ? `Saved ${report.chapters.length} of ${outline.length} chapters` : 'Your full report is ready', 100, report);
  return report;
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
  const sampleDays = skeleton.days.slice(0, 8);
  const prevDayByDate = new Map();
  for (let i = 1; i < skeleton.days.length; i++) prevDayByDate.set(skeleton.days[i].date, skeleton.days[i - 1]);
  return buildBatchPrompt(sampleDays, skeleton.meta.youName, skeleton.meta.partnerName, {
    mode: skeleton.meta.mode || '',
    inferredLabel: skeleton.meta.inferredLabel || '',
    avgDaily,
    byDateMsgs,
    reportLang: skeleton.meta.reportLang || 'auto',
    reportTone: skeleton.meta.reportTone || 'direct',
    reportContext: skeleton.meta.reportContext || '',
    readerConfirmed: Boolean(skeleton.meta.readerPerspectiveConfirmed),
    prevDayByDate,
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
      const cleanTakeaways = r.takeaways.map((s) => String(s || '').trim()).filter(Boolean).slice(0, 8);
      if (cleanTakeaways.length) day.takeaways = cleanTakeaways;
    }
    if (Array.isArray(r.topics)) {
      const cleanTopics = r.topics
        .map((s) => String(s || '').replace(/https?:\/\/\S+/g, '').trim())
        .filter((s) => s.length >= 2 && !BAD_TOPIC_RE.test(s))
        .slice(0, 6);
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
    batchSize = 3,
    concurrency = 2,
    maxTotalMs = 0,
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
  const prevDayByDate = new Map();
  for (let i = 1; i < skeleton.days.length; i++) {
    prevDayByDate.set(skeleton.days[i].date, skeleton.days[i - 1]);
  }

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
  let failedDays = 0;
  let consecutiveFailures = 0;
  let lastError = '';
  let quotaStopped = false;
  const startedAt = Date.now();
  const isDeadlineHit = () => maxTotalMs > 0 && (Date.now() - startedAt) >= maxTotalMs;
  const isNonSplittableError = (err) => {
    const code = String(err?.code || '');
    const msg = String(err?.message || '');
    if (code === 'RATE_LIMIT_DAILY' || code === 'UPSTREAM_RATE_LIMIT') return true;
    return err?.status === 429
      || /rate[- ]?limit|daily limit|busy right now|network error|took too long|http 429/i.test(msg);
  };

  const runBatchResilient = async (batch) => {
    if (signal?.aborted) throw new DOMException('Reading cancelled by user.', 'AbortError');
    if (quotaStopped || isDeadlineHit()) return false;
    const prompt = buildBatchPrompt(batch, skeleton.meta.youName, skeleton.meta.partnerName, {
      mode: skeleton.meta.mode || '',
      inferredLabel: skeleton.meta.inferredLabel || '',
      avgDaily,
      byDateMsgs,
      reportLang: skeleton.meta.reportLang || 'auto',
      reportTone: skeleton.meta.reportTone || 'direct',
      reportContext: skeleton.meta.reportContext || '',
      readerConfirmed: Boolean(skeleton.meta.readerPerspectiveConfirmed),
      prevDayByDate,
    });
    try {
      const raw = await runPrompt(prompt, {
        engine,
        workerUrl,
        geminiKey,
        signal,
        jsonMode: true,
        maxOutputTokens: MAX_OUTPUT_TOKENS,
      });
      const parsed = extractJson(raw);
      const updatedCount = Array.isArray(parsed) ? applyAiDayReadings(skeleton, parsed) : 0;
      const missingDays = updatedCount < batch.length ? batch.filter((d) => !d.aiEnriched) : [];
      doneDays += updatedCount || (missingDays.length ? 0 : batch.length);
      if (missingDays.length && batch.length > 1 && !isDeadlineHit()) {
        for (const md of missingDays) {
          await abortableDelay(200, signal);
          await runBatchResilient([md]);
        }
      } else if (missingDays.length) {
        failedDays += missingDays.length;
      }
      consecutiveFailures = 0;
      const pctNow = totalSteps ? Math.round(((doneDays + failedDays) / totalSteps) * 100) : 100;
      onProgress?.(`Saved ${doneDays} of ${totalDays} days…`, pctNow, doneDays, totalDays);
      await onCheckpoint?.(skeleton);
      return true;
    } catch (err) {
      if (err?.name === 'AbortError') throw err;
      // Never recursively split into a storm of failing calls on rate-limits, outages, or timeouts!
      if (isNonSplittableError(err)) {
        failedDays += batch.length;
        consecutiveFailures += 3;
        quotaStopped = true;
        lastError = String(err?.message || 'Service paused briefly.');
        return false;
      }
      // Split failing multi-day batches only for malformed JSON / oversized single-day issues
      if (batch.length > 1 && !isDeadlineHit()) {
        const mid = Math.ceil(batch.length / 2);
        const leftOk = await runBatchResilient(batch.slice(0, mid));
        await abortableDelay(300, signal);
        const rightOk = await runBatchResilient(batch.slice(mid));
        return leftOk || rightOk;
      }
      failedDays += batch.length;
      consecutiveFailures += 1;
      lastError = String(err?.message || 'Could not finish a daily batch.');
      return false;
    }
  };

  const step = Math.max(1, Math.min(3, Math.round(Number(concurrency) || 2)));
  for (let bIdx = 0; bIdx < batches.length; bIdx += step) {
    if (signal?.aborted) throw new DOMException('Reading cancelled by user.', 'AbortError');
    if (quotaStopped || isDeadlineHit()) break;
    const wave = batches.slice(bIdx, bIdx + step);
    const firstIdx = doneDays + failedDays + 1;
    const waveDays = wave.reduce((n, b) => n + b.length, 0);
    const lastIdx = firstIdx + waveDays - 1;
    const label = totalDays === 1
      ? `Day 1 of 1 (${wave[0][0].date})`
      : `Day ${firstIdx}–${lastIdx} of ${totalDays} (${wave[0][0].date} – ${wave[wave.length - 1][wave[wave.length - 1].length - 1].date})`;
    const pct = totalSteps ? Math.round(((doneDays + failedDays) / totalSteps) * 100) : 0;
    onProgress?.(`Writing ${label}…`, pct, doneDays, totalDays);

    await Promise.all(wave.map(async (batch, slot) => {
      if (slot > 0) await abortableDelay(slot * 160, signal);
      return runBatchResilient(batch);
    }));
    if (consecutiveFailures >= 3 || quotaStopped || isDeadlineHit()) break;
    // Brief pause between parallel waves to stay friendly to free-tier RPM limits
    if (bIdx + step < batches.length && !signal?.aborted) {
      await abortableDelay(220, signal);
    }
  }

  if (needsArc && !quotaStopped && !isDeadlineHit()) {
    const pct = totalSteps ? Math.round(((doneDays + failedDays) / totalSteps) * 100) : 95;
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

  onProgress?.(failedDays ? `Saved ${doneDays} of ${totalDays} days` : 'Complete', 100, doneDays, totalDays);
  await onCheckpoint?.(skeleton);
  return {
    arc: skeleton.arc,
    completedDays: doneDays,
    failedDays,
    incomplete: failedDays > 0 || (doneDays + failedDays) < totalDays,
    lastError,
  };
}

export const QUIZ_ROUND_DECKS = [
  {
    id: 'who-said-it',
    emoji: '🎤',
    name: 'Who Said It?',
    vibe: 'Verbatim quotes, catchphrases, classic comebacks, and who actually dropped that line.',
    focus: 'Build a playful mix of "Who actually said...?", "Finish this exact line...", and "What was the immediate reply to...?" questions using real memorable phrases and inside jokes.',
  },
  {
    id: 'plot-twists',
    emoji: '🎬',
    name: 'Plot Twists & Receipts',
    vibe: 'Sudden turns, silence comebacks, forgotten promises, and moments nobody forgot.',
    focus: 'Focus on turning points, what happened right after a quiet gap or disagreement, plans that actually happened vs quietly vanished, and funny contradictions or reversals.',
  },
  {
    id: 'habits-vibes',
    emoji: '⚡',
    name: 'Habits & Mind-Reader',
    vibe: 'Late-night energy, texting quirks, who breaks the silence first, and tiny rituals.',
    focus: 'Focus on real habits: who restarts conversations, who types longer essays vs quick replies, late-night moods, signature emojis/slang, apology styles, and recurring rituals.',
  },
  {
    id: 'side-cast',
    emoji: '🍿',
    name: 'Side Cast & Chaos',
    vibe: 'Side characters, random obsessions, iconic topics, and wild tangents from the chat.',
    focus: 'Focus on side people/handles mentioned, recurring topics (food, exams, movies, travel, gossip, work, family), funny Hinglish/slang moments, and wildest side quests.',
  },
  {
    id: 'unspoken-rules',
    emoji: '🪩',
    name: 'Hot Takes & Unspoken Rules',
    vibe: 'Playful dynamic reads, soft spots, teasing loops, and things only you two know.',
    focus: 'Focus on the dynamic between these two: what reliably makes them laugh, what reliably sparks teasing or tension, secret soft spots, and "Which move is SO them?" scenarios.',
  },
];

function shuffleQuizOptions(options, answerIdx) {
  const safeOpts = options.map((o) => String(o || '').trim()).filter(Boolean).slice(0, 4);
  if (safeOpts.length < 2) return null;
  const safeIdx = Number.isInteger(answerIdx) && answerIdx >= 0 && answerIdx < safeOpts.length ? answerIdx : 0;
  const tagged = safeOpts.map((text, idx) => ({ text, isCorrect: idx === safeIdx }));
  for (let i = tagged.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [tagged[i], tagged[j]] = [tagged[j], tagged[i]];
  }
  return {
    options: tagged.map((t) => t.text),
    answer: tagged.findIndex((t) => t.isCorrect),
  };
}

export async function generateFreshQuizAI(
  messages = [],
  days = [],
  meta = {},
  { round = 1, previousPrompts = [], engine = 'auto', workerUrl = '', geminiKey = '', signal } = {},
) {
  const cleanAll = (messages || []).filter((m) => isUsableConversationMessage(m) && cleanTextForPrompt(m.text, 200).length >= 3);
  if (cleanAll.length < 4) return null;

  const deck = QUIZ_ROUND_DECKS[(Math.max(1, Number(round) || 1) - 1) % QUIZ_ROUND_DECKS.length];
  const youName = meta?.youName || 'You';
  const partnerName = meta?.partnerName || 'Partner';
  const relHint = (meta?.modeOverride && meta.modeOverride !== 'auto')
    ? `${meta.modeOverride} (confirmed by reader)`
    : (meta?.inferredLabel || meta?.mode || 'infer strictly from the chat');
  const pool = cleanAll.filter((m) => !isErrandMessage(m));
  const usablePool = pool.length >= 10 ? pool : cleanAll;
  const dossier = buildEditorialDossier(messages, usablePool, days, meta);
  const patternSheet = dossier.patternSheet || buildPatternDetectiveSheet(usablePool, youName, partnerName);
  const avoidList = (previousPrompts || []).map((p) => String(p || '').trim()).filter(Boolean).slice(-24);

  // Pull a randomized slice of real lines alongside dossier scenes so every reshuffle sees fresh moments!
  const shuffledLines = [];
  const stride = Math.max(1, Math.floor(usablePool.length / 40));
  const offset = Math.floor(Math.random() * stride);
  for (let i = offset; i < usablePool.length && shuffledLines.length < 42; i += stride) {
    shuffledLines.push(formatMessageLine(usablePool[i], 150));
  }

  const prompt = [
    `You are designing Round ${Math.max(1, Number(round) || 1)} of a FUN, hyper-personal multiple-choice chat quiz for "${youName}" and "${partnerName}".`,
    `THIS ROUND'S GAME MODE: ${deck.emoji} ${deck.name} — ${deck.vibe}`,
    `QUESTION STYLE INSTRUCTION: ${deck.focus}`,
    `Relationship vibe: ${relHint}. (Match the tone honestly — funny & warm for friends/family/couples; playful yet honest if it's chaotic or complicated!)`,
    formatRelationshipDetailRule(meta?.relationshipDetail),
    'RULES:',
    '- Create 8 BRAND-NEW, ultra-specific questions grounded ONLY in real lines, habits, jokes, reactions, people, and moments from the chat below.',
    '- NO boring "what date did X happen?" trivia, NO generic questions that could fit any random chat!',
    '- Vary the question format inside this round (e.g. "who_said", "finish_line", "plot_twist", "habit_check", "side_cast", "scenario").',
    '- Make wrong options believable and funny (things that almost sound right!), never silly gibberish.',
    '- Every "fact" (revealed after answering) should be 1–2 lively, punchy sentences citing the actual moment/quote plainly.',
    '- Every quote MUST be copied verbatim from the chat below — never invent quotes.',
    formatReportLangRule(meta?.reportLang),
    avoidList.length ? `ALREADY ASKED (DO NOT repeat or rephrase any of these):\n- ${avoidList.join('\n- ')}` : '',
    'Return ONLY valid JSON:',
    '{"deck_name":"short fun name","deck_emoji":"1 emoji","deck_vibe":"1 punchy playful line","questions":[{"type":"who_said|finish_line|plot_twist|habit_check|side_cast|scenario","prompt":"fun specific question","options":["opt1","opt2","opt3","opt4"],"answer":0,"fact":"1-2 lively sentences revealing the real receipt"}],"reflection_prompt":"1 fresh playful question to discuss together"}',
    '',
    dossier.dossierHeader,
    patternSheet.text ? `\n${patternSheet.text}` : '',
    '',
    'FRESH RANDOMIZED ARCHIVE MOMENTS (mine these first for never-before-asked questions!):',
    shuffledLines.join('\n'),
    '',
    'ADDITIONAL FULL-CHAT SCENES:',
    dossier.windowsText.slice(0, 14000),
  ].filter(Boolean).join('\n');

  const raw = await runPrompt(prompt, {
    engine,
    workerUrl,
    geminiKey,
    signal,
    jsonMode: true,
    maxOutputTokens: 4096,
    tier: 'deep',
  });
  const parsed = extractJson(raw);
  const rawList = Array.isArray(parsed?.questions) ? parsed.questions : [];
  const normAvoid = new Set(avoidList.map((p) => p.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()));
  const seenLocal = new Set();
  const questions = [];
  for (const item of rawList) {
    const qPrompt = String(item?.prompt || '').trim().slice(0, 240);
    if (!qPrompt || !Array.isArray(item?.options)) continue;
    const normP = qPrompt.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (normAvoid.has(normP) || seenLocal.has(normP)) continue;
    const rawAns = typeof item.answer === 'number'
      ? item.answer
      : item.options.findIndex((o) => String(o || '').trim() === String(item.answer || '').trim());
    const shuffled = shuffleQuizOptions(item.options, rawAns >= 0 ? rawAns : 0);
    if (!shuffled) continue;
    seenLocal.add(normP);
    questions.push({
      type: String(item.type || deck.id).trim().slice(0, 24),
      prompt: qPrompt,
      options: shuffled.options,
      answer: shuffled.answer,
      fact: String(item.fact || '').trim().slice(0, 320),
    });
    if (questions.length >= 10) break;
  }
  if (questions.length < 4) return null;
  return {
    deck: {
      id: deck.id,
      emoji: String(parsed?.deck_emoji || deck.emoji).trim().slice(0, 6) || deck.emoji,
      name: String(parsed?.deck_name || deck.name).trim().slice(0, 48) || deck.name,
      vibe: String(parsed?.deck_vibe || deck.vibe).trim().slice(0, 120) || deck.vibe,
      round: Math.max(1, Number(round) || 1),
    },
    questions,
    reflection_prompt: String(parsed?.reflection_prompt || '').trim().slice(0, 260),
  };
}

const FRAMED_JUNK_RE = /(?:@meta\s*ai|\bmeta\s*ai\b|\bchatgpt\b|\bchat\s*gpt\b|\bgemini\b|\bclaude\b|\bgpt\b|https?:\/\/|www\.|\b(um+|uh+|hmm+|hm+|ah+|er+)\b(?:\s+\1\b)+|<media\s+omitted>|this\s+message\s+was\s+deleted|you\s+deleted\s+this\s+message|missed\s+(?:voice|video)\s+call|\botp\b|\bupi\b|\bpaytm\b|\bgpay\b|\bpassword\b|\bverify\s+code\b)/i;
const FRAMED_FILLER_LIST_RE = /\b(?:season\s+\d+|ep(?:isode)?\s+\d+|chapter\s+\d+|part\s+\d+|and\s+(?:um|uh)\b)/i;
const FRAMED_EMOTION_RE = /\b(?:love|miss|promise|always|never|sorry|forgive|thank|grateful|proud|scared|afraid|honest|truth|trust|heart|safe|home|feel|felt|hurt|laugh|smile|dream|wish|remember|changed|stay|leave|alone|matter|care|forever|real|special|pyaar|yaad|dil|bharosa|maaf|sach|khush|dar|rona|hasi|matlab|zindagi|apna|samajh|baat)\b/i;

export function isJunkFramedQuote(rawText) {
  const t = String(rawText || '').replace(/\s+/g, ' ').trim();
  if (!t || t.length < 22 || t.length > 155) return true;
  const words = t.split(' ').filter(Boolean);
  if (words.length < 5) return true;
  if (FRAMED_JUNK_RE.test(t)) return true;
  if (FRAMED_FILLER_LIST_RE.test(t) && !FRAMED_EMOTION_RE.test(t)) return true;
  // Reject repeated single-word spam ("um um um um" or "haha haha haha")
  const normWords = words.map((w) => w.toLowerCase().replace(/[^a-z0-9]/g, '')).filter(Boolean);
  const uniqRatio = normWords.length ? (new Set(normWords).size / normWords.length) : 0;
  if (normWords.length >= 5 && uniqRatio < 0.58) return true;
  // Reject vague zero-context apologetic fragments like "Sorry for whatever i might do"
  if (/^sorry\s+for\s+(?:whatever|anything|everything|that|it)\b/i.test(t) && t.length < 36) return true;
  return false;
}

function scoreFramedCandidate(text) {
  let score = 0;
  const len = text.length;
  if (len >= 34 && len <= 125) score += 4;
  else if (len >= 22 && len <= 145) score += 2;
  if (FRAMED_EMOTION_RE.test(text)) score += 6;
  if (/[?!]/.test(text)) score += 1.5;
  if (/\b(?:you|your|u|we|us|tum|tu|mera|meri|mere|tera|teri|tere|hum)\b/i.test(text)) score += 2.5;
  if (/\b(?:because|actually|honestly|even if|still|never|always|promised?|realize|finally|sometimes|whenever)\b/i.test(text)) score += 2.5;
  return score;
}

export function pickFramedLinesLocal(messages = [], meta = {}, limit = 3) {
  const candidates = [];
  for (let i = 0; i < (messages || []).length; i++) {
    const m = messages[i];
    if (!m || m.isMediaOnly || !m.text) continue;
    const text = String(m.text).replace(/\s+/g, ' ').trim();
    if (isJunkFramedQuote(text)) continue;
    const sc = scoreFramedCandidate(text);
    if (sc < 4) continue;
    const prev = messages[i - 1];
    const context = (prev && prev.date === m.date && !prev.isMediaOnly && prev.text && prev.sender !== m.sender)
      ? `In reply to ${prev.sender}: "${String(prev.text).replace(/\s+/g, ' ').trim().slice(0, 56)}${String(prev.text).length > 56 ? '…' : ''}"`
      : '';
    candidates.push({
      who: m.sender || meta?.youName || 'Speaker',
      date: m.date || '',
      time: m.time || '',
      text,
      why: context,
      score: sc,
    });
  }
  candidates.sort((a, b) => b.score - a.score);
  const picks = [];
  const usedDates = new Set();
  const usedTexts = new Set();
  // Prefer distinct dates & balanced speakers first
  for (const c of candidates) {
    const k = c.text.toLowerCase();
    if (usedTexts.has(k) || (c.date && usedDates.has(c.date))) continue;
    picks.push(c);
    usedTexts.add(k);
    if (c.date) usedDates.add(c.date);
    if (picks.length >= limit) return picks;
  }
  for (const c of candidates) {
    const k = c.text.toLowerCase();
    if (usedTexts.has(k)) continue;
    picks.push(c);
    usedTexts.add(k);
    if (picks.length >= limit) break;
  }
  return picks;
}

export async function generateFramedLinesAI(
  messages = [],
  days = [],
  meta = {},
  { engine = 'auto', workerUrl = '', geminiKey = '', signal } = {},
) {
  const pool = [];
  for (let i = 0; i < (messages || []).length; i++) {
    const m = messages[i];
    if (!m || m.isMediaOnly || !m.text) continue;
    const text = String(m.text).replace(/\s+/g, ' ').trim();
    if (isJunkFramedQuote(text)) continue;
    const sc = scoreFramedCandidate(text);
    if (sc < 3) continue;
    pool.push({ idx: i, m, text, sc });
  }
  if (pool.length < 3) return pickFramedLinesLocal(messages, meta, 3);

  // Sample top-scoring candidates spread chronologically across the WHOLE chat (never just one day!)
  const buckets = 6;
  const perBucket = 12;
  const picked = [];
  const bucketSize = Math.max(1, Math.ceil(pool.length / buckets));
  for (let b = 0; b < buckets; b++) {
    const slice = pool.slice(b * bucketSize, (b + 1) * bucketSize).sort((x, y) => y.sc - x.sc).slice(0, perBucket);
    picked.push(...slice);
  }
  const unique = [];
  const seenKey = new Set();
  for (const item of picked) {
    const k = item.text.toLowerCase();
    if (seenKey.has(k)) continue;
    seenKey.add(k);
    unique.push(item);
  }
  const sample = unique.sort((a, b) => a.idx - b.idx).slice(0, 65);
  const candidateBlock = sample.map((item, n) => {
    const prev = messages[item.idx - 1];
    const next = messages[item.idx + 1];
    const before = (prev && prev.date === item.m.date && !prev.isMediaOnly && prev.text)
      ? `  [before] ${prev.sender}: ${cleanTextForPrompt(prev.text, 90)}`
      : '';
    const after = (next && next.date === item.m.date && !next.isMediaOnly && next.text)
      ? `  [after] ${next.sender}: ${cleanTextForPrompt(next.text, 90)}`
      : '';
    return `#${n + 1} [${item.m.date || ''} ${item.m.time || ''}] ${item.m.sender}: "${cleanTextForPrompt(item.text, 160)}"${before ? `\n${before}` : ''}${after ? `\n${after}` : ''}`;
  }).join('\n\n');

  const youName = meta?.youName || 'You';
  const partnerName = meta?.partnerName || 'Partner';
  const relHint = (meta?.modeOverride && meta.modeOverride !== 'auto')
    ? meta.modeOverride
    : (meta?.inferredLabel || meta?.mode || 'infer from the chat');
  const prompt = [
    `You are curating the 3 BEST "Lines worth framing" cards from the full chat between "${youName}" and "${partnerName}" (${relHint}).`,
    formatRelationshipDetailRule(meta?.relationshipDetail),
    'WHAT MAKES A LINE WORTH FRAMING:',
    '- Genuine emotional weight, unforgettable humor, honest confession, sweet promise, sharp reality-check, or a line that sums up their WHOLE relationship.',
    '- Must make sense the instant someone reads the card! Include a crisp 1-sentence "why" giving the real context (what was happening right then or why this line mattered).',
    '- Spread the 3 picks across DIFFERENT days (and ideally both speakers when both have great lines).',
    '- NEVER pick AI/bot prompts (@Meta AI, ChatGPT), random anime/movie lists, stuttering ("um um um"), OTPs/errands, or vague throwaway lines.',
    formatReportLangRule(meta?.reportLang),
    'Return ONLY valid JSON:',
    '{"lines":[{"id":1,"why":"1 short, vivid plain-English sentence explaining the real context & why this line hits hard"}]}',
    '',
    'CANDIDATE LINES WITH REAL BEFORE/AFTER CONTEXT:',
    candidateBlock,
  ].filter(Boolean).join('\n');

  const raw = await runPrompt(prompt, {
    engine,
    workerUrl,
    geminiKey,
    signal,
    jsonMode: true,
    maxOutputTokens: 2560,
    tier: 'deep',
    thinkingLevel: 'low',
  });
  const parsed = extractJson(raw);
  const items = Array.isArray(parsed?.lines) ? parsed.lines : [];
  const chosen = [];
  const usedIds = new Set();
  for (const it of items) {
    const id = Number(it?.id);
    if (!Number.isInteger(id) || id < 1 || id > sample.length || usedIds.has(id)) continue;
    const hit = sample[id - 1];
    usedIds.add(id);
    chosen.push({
      who: hit.m.sender || youName,
      date: hit.m.date || '',
      time: hit.m.time || '',
      text: hit.text,
      why: String(it?.why || '').replace(/\s+/g, ' ').trim().slice(0, 140),
      aiCurated: true,
    });
    if (chosen.length >= 3) break;
  }
  return chosen.length >= 2 ? chosen : pickFramedLinesLocal(messages, meta, 3);
}
