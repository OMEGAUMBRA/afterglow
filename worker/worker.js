// Cloudflare Worker: Zero-cost AI router (Gemini Free Tier -> Groq Free Tier -> OpenRouter :free)
// Deploy: npx wrangler deploy
// Secrets: npx wrangler secret put GEMINI_API_KEY (and optionally GROQ_API_KEY, OPENROUTER_API_KEY)

// Optional env var: ALLOWED_ORIGINS="https://omegaumbra.github.io" (restrict in production instead of "*")
const ipHits = new Map();
const MAX_IP_HITS_ENTRIES = 5000;

const MAX_BODY_BYTES = 96 * 1024;
const MAX_PROMPT_CHARS = 48000;
const UPSTREAM_TIMEOUT_MS = 55000;
const DEFAULT_DAILY_LIMIT = 80;
const DEFAULT_TEMPERATURE = 0.55;
const MIN_OUTPUT_TOKENS = 1024;
const MAX_OUTPUT_TOKENS = 8192;
const textEncoder = new TextEncoder();

function securityHeaders(origin, allowed) {
  const allowList = !allowed || allowed === '*' ? null : allowed.split(',').map((s) => s.trim()).filter(Boolean);
  const originAllowed = !allowList || !origin || allowList.includes(origin);
  return {
    originAllowed,
    headers: {
      'Access-Control-Allow-Origin': !allowList ? '*' : (origin && allowList.includes(origin) ? origin : allowList[0]),
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Vary': 'Origin',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
      'Cache-Control': 'no-store',
    },
  };
}

function pruneIpHits(todaySuffix) {
  for (const k of ipHits.keys()) {
    if (!k.endsWith(todaySuffix)) ipHits.delete(k);
  }
  if (ipHits.size > MAX_IP_HITS_ENTRIES) {
    const excess = ipHits.size - MAX_IP_HITS_ENTRIES;
    let removed = 0;
    for (const k of ipHits.keys()) {
      ipHits.delete(k);
      if (++removed >= excess) break;
    }
  }
}

function checkRateLimit(ip, limit) {
  const day = new Date().toISOString().slice(0, 10);
  const suffix = `:${day}`;
  if (ipHits.size > MAX_IP_HITS_ENTRIES) pruneIpHits(suffix);
  const key = `${ip}${suffix}`;
  const count = ipHits.get(key) || 0;
  if (count >= limit) return false;
  ipHits.set(key, count + 1);
  return true;
}

function clampOutputTokens(raw) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return MAX_OUTPUT_TOKENS;
  return Math.min(MAX_OUTPUT_TOKENS, Math.max(MIN_OUTPUT_TOKENS, Math.round(n)));
}

function makeProviderError(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

async function callGemini(prompt, apiKey, model = 'gemini-3.5-flash-lite', jsonMode = false, maxOutputTokens = MAX_OUTPUT_TOKENS) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const generationConfig = {
    temperature: DEFAULT_TEMPERATURE,
    maxOutputTokens: clampOutputTokens(maxOutputTokens),
  };
  if (jsonMode) generationConfig.responseMimeType = 'application/json';
  const res = await fetch(url, {
    method: 'POST',
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig,
    }),
  });
  if (!res.ok) throw makeProviderError(`Gemini ${res.status}`, res.status);
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw makeProviderError('Gemini empty response', 502);
  return { text, provider: 'gemini' };
}

async function callOpenAICompat(url, apiKey, model, prompt, provider, maxOutputTokens = MAX_OUTPUT_TOKENS) {
  const res = await fetch(url, {
    method: 'POST',
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model,
      messages: [{ role: 'user', content: prompt }],
      temperature: DEFAULT_TEMPERATURE,
      max_tokens: clampOutputTokens(maxOutputTokens),
    }),
  });
  if (!res.ok) throw makeProviderError(`${provider} ${res.status}`, res.status);
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;
  if (!text) throw makeProviderError(`${provider} empty response`, 502);
  return { text, provider };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const { originAllowed, headers } = securityHeaders(origin, env.ALLOWED_ORIGINS || 'https://omegaumbra.github.io');

    if (!originAllowed) return Response.json({ error: 'Origin not allowed', code: 'ORIGIN_FORBIDDEN', retryable: false }, { status: 403, headers });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') return Response.json({ error: 'POST required', code: 'METHOD_NOT_ALLOWED', retryable: false }, { status: 405, headers });

    const ip = request.headers.get('CF-Connecting-IP') || 'anon';
    const limit = Number(env.DAILY_LIMIT || DEFAULT_DAILY_LIMIT);
    // shortcut: in-memory Map resets on isolate recycle; pair with a Cloudflare WAF Rate Limiting rule in prod.
    if (!checkRateLimit(ip, limit)) {
      return Response.json({
        error: 'Daily free quota reached. Try a direct Gemini key, Puter.js, or Copy-Paste fallback.',
        code: 'RATE_LIMIT_DAILY',
        retryable: false,
      }, { status: 429, headers });
    }

    const contentType = request.headers.get('Content-Type') || '';
    if (!contentType.toLowerCase().includes('application/json')) {
      return Response.json({ error: 'Content-Type must be application/json', code: 'UNSUPPORTED_MEDIA_TYPE', retryable: false }, { status: 415, headers });
    }
    const contentLength = Number(request.headers.get('Content-Length') || 0);
    if (contentLength > MAX_BODY_BYTES) {
      return Response.json({ error: 'Request payload too large', code: 'PAYLOAD_TOO_LARGE', retryable: false }, { status: 413, headers });
    }

    let rawText;
    try {
      rawText = await request.text();
    } catch {
      return Response.json({ error: 'Unable to read request body', code: 'BAD_REQUEST', retryable: false }, { status: 400, headers });
    }
    if (textEncoder.encode(rawText).byteLength > MAX_BODY_BYTES) {
      return Response.json({ error: 'Request payload too large', code: 'PAYLOAD_TOO_LARGE', retryable: false }, { status: 413, headers });
    }

    let body;
    try {
      body = JSON.parse(rawText);
    } catch {
      return Response.json({ error: 'Invalid JSON', code: 'INVALID_JSON', retryable: false }, { status: 400, headers });
    }

    const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
    const jsonMode = body?.jsonMode === true;
    const maxOutputTokens = body?.maxOutputTokens !== undefined ? clampOutputTokens(body.maxOutputTokens) : MAX_OUTPUT_TOKENS;
    if (!prompt || prompt.length > MAX_PROMPT_CHARS) {
      return Response.json({ error: `Prompt must be 1–${MAX_PROMPT_CHARS} chars`, code: 'INVALID_PROMPT', retryable: false }, { status: 400, headers });
    }

    // Try configured providers in priority order; keep client errors generic and retry-aware.
    let sawRateLimit = false;
    if (env.GEMINI_API_KEY) {
      try {
        const out = await callGemini(
          prompt,
          env.GEMINI_API_KEY,
          env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
          jsonMode,
          maxOutputTokens,
        );
        return Response.json(out, { headers });
      } catch (e) {
        if (e?.status === 429) sawRateLimit = true;
        console.warn('Provider error:', e.message);
      }
    }
    if (env.GROQ_API_KEY) {
      try {
        const out = await callOpenAICompat(
          'https://api.groq.com/openai/v1/chat/completions',
          env.GROQ_API_KEY,
          env.GROQ_MODEL || 'llama-3.3-70b-versatile',
          prompt,
          'groq',
          maxOutputTokens,
        );
        return Response.json(out, { headers });
      } catch (e) {
        if (e?.status === 429) sawRateLimit = true;
        console.warn('Provider error:', e.message);
      }
    }
    if (env.OPENROUTER_API_KEY) {
      try {
        const out = await callOpenAICompat(
          'https://openrouter.ai/api/v1/chat/completions',
          env.OPENROUTER_API_KEY,
          env.OPENROUTER_MODEL || 'meta-llama/llama-3.3-70b-instruct:free',
          prompt,
          'openrouter',
          maxOutputTokens,
        );
        return Response.json(out, { headers });
      } catch (e) {
        if (e?.status === 429) sawRateLimit = true;
        console.warn('Provider error:', e.message);
      }
    }

    const retryHeaders = { ...headers, 'Retry-After': '2' };
    if (sawRateLimit) {
      return Response.json({
        error: 'AI provider is momentarily rate-limited. Retrying shortly.',
        code: 'UPSTREAM_RATE_LIMIT',
        retryable: true,
        retryAfterMs: 1800,
      }, { status: 429, headers: retryHeaders });
    }
    return Response.json({
      error: 'All AI providers are currently unavailable. Please retry in a moment.',
      code: 'UPSTREAM_UNAVAILABLE',
      retryable: true,
      retryAfterMs: 2000,
    }, { status: 503, headers: retryHeaders });
  },
};
