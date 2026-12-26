// Cloudflare Worker: Zero-cost AI router (Gemini Free Tier -> Groq Free Tier -> OpenRouter :free)
// Deploy: npx wrangler deploy
// Secrets: npx wrangler secret put GEMINI_API_KEY (and optionally GROQ_API_KEY, OPENROUTER_API_KEY)

// Optional env var: ALLOWED_ORIGINS="https://omegaumbra.github.io" (restrict in production instead of "*")
const ipHits = new Map();
const MAX_IP_HITS_ENTRIES = 5000;

const MAX_BODY_BYTES = 64 * 1024;
const UPSTREAM_TIMEOUT_MS = 45000;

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

async function callGemini(prompt, apiKey, model = 'gemini-3.5-flash-lite', jsonMode = false) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const generationConfig = { temperature: 0.45, maxOutputTokens: 8192 };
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
  if (!res.ok) throw new Error(`Gemini ${res.status}`);
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Gemini empty response');
  return { text, provider: 'gemini' };
}

async function callOpenAICompat(url, apiKey, model, prompt, provider) {
  const res = await fetch(url, {
    method: 'POST',
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.45,
      max_tokens: 8192,
    }),
  });
  if (!res.ok) throw new Error(`${provider} ${res.status}`);
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;
  if (!text) throw new Error(`${provider} empty response`);
  return { text, provider };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const { originAllowed, headers } = securityHeaders(origin, env.ALLOWED_ORIGINS || 'https://omegaumbra.github.io');

    if (!originAllowed) return Response.json({ error: 'Origin not allowed' }, { status: 403, headers });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') return Response.json({ error: 'POST required' }, { status: 405, headers });

    const ip = request.headers.get('CF-Connecting-IP') || 'anon';
    const limit = Number(env.DAILY_LIMIT || 40);
    // shortcut: in-memory Map resets on isolate recycle; pair with a Cloudflare WAF Rate Limiting rule in prod.
    if (!checkRateLimit(ip, limit)) {
      return Response.json({ error: 'Daily free quota reached. Try Puter.js or Copy-Paste fallback.' }, { status: 429, headers });
    }

    const contentType = request.headers.get('Content-Type') || '';
    if (!contentType.toLowerCase().includes('application/json')) {
      return Response.json({ error: 'Content-Type must be application/json' }, { status: 415, headers });
    }
    const contentLength = Number(request.headers.get('Content-Length') || 0);
    if (contentLength > MAX_BODY_BYTES) {
      return Response.json({ error: 'Request payload too large' }, { status: 413, headers });
    }

    let rawText;
    try {
      rawText = await request.text();
    } catch {
      return Response.json({ error: 'Unable to read request body' }, { status: 400, headers });
    }
    if (rawText.length > MAX_BODY_BYTES) {
      return Response.json({ error: 'Request payload too large' }, { status: 413, headers });
    }

    let body;
    try {
      body = JSON.parse(rawText);
    } catch {
      return Response.json({ error: 'Invalid JSON' }, { status: 400, headers });
    }

    const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
    const jsonMode = body?.jsonMode === true;
    if (!prompt || prompt.length > 32000) {
      return Response.json({ error: 'Prompt must be 1–32000 chars' }, { status: 400, headers });
    }

    // Try configured providers in priority order; keep client error generic.
    if (env.GEMINI_API_KEY) {
      try {
        const out = await callGemini(prompt, env.GEMINI_API_KEY, env.GEMINI_MODEL || 'gemini-3.5-flash-lite', jsonMode);
        return Response.json(out, { headers });
      } catch (e) { console.warn('Provider error:', e.message); }
    }
    if (env.GROQ_API_KEY) {
      try {
        const out = await callOpenAICompat(
          'https://api.groq.com/openai/v1/chat/completions',
          env.GROQ_API_KEY,
          env.GROQ_MODEL || 'llama-3.3-70b-versatile',
          prompt,
          'groq',
        );
        return Response.json(out, { headers });
      } catch (e) { console.warn('Provider error:', e.message); }
    }
    if (env.OPENROUTER_API_KEY) {
      try {
        const out = await callOpenAICompat(
          'https://openrouter.ai/api/v1/chat/completions',
          env.OPENROUTER_API_KEY,
          env.OPENROUTER_MODEL || 'meta-llama/llama-3.3-70b-instruct:free',
          prompt,
          'openrouter',
        );
        return Response.json(out, { headers });
      } catch (e) { console.warn('Provider error:', e.message); }
    }

    return Response.json({ error: 'All AI providers are currently unavailable.' }, { status: 503, headers });
  },
};
