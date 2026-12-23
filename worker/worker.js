// Cloudflare Worker: Zero-cost AI router (Gemini Free Tier -> Groq Free Tier -> OpenRouter :free)
// Deploy: npx wrangler deploy
// Secrets: npx wrangler secret put GEMINI_API_KEY (and optionally GROQ_API_KEY, OPENROUTER_API_KEY)

// Optional env var: ALLOWED_ORIGINS="https://omegaumbra.github.io" (restrict in production instead of "*")
const ipHits = new Map();
const MAX_IP_HITS_ENTRIES = 5000;

function corsHeaders(origin, allowed) {
  const allow = !allowed || allowed === '*' ? '*' : allowed.split(',').map((s) => s.trim()).includes(origin) ? origin : 'null';
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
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

async function callGemini(prompt, apiKey, model = 'gemini-2.5-flash-lite') {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.4, maxOutputTokens: 4096 },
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
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.4,
      max_tokens: 4096,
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
    const headers = corsHeaders(origin, env.ALLOWED_ORIGINS || '*');

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') return Response.json({ error: 'POST required' }, { status: 405, headers });

    const ip = request.headers.get('CF-Connecting-IP') || 'anon';
    const limit = Number(env.DAILY_LIMIT || 40);
    if (!checkRateLimit(ip, limit)) {
      return Response.json({ error: 'Daily free quota reached. Try Puter.js or Copy-Paste fallback.' }, { status: 429, headers });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return Response.json({ error: 'Invalid JSON' }, { status: 400, headers });
    }

    const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
    if (!prompt || prompt.length > 32000) {
      return Response.json({ error: 'Prompt must be 1–32000 chars' }, { status: 400, headers });
    }

    const errors = [];
    if (env.GEMINI_API_KEY) {
      try {
        const out = await callGemini(prompt, env.GEMINI_API_KEY, env.GEMINI_MODEL || 'gemini-2.5-flash-lite');
        return Response.json(out, { headers });
      } catch (e) { errors.push(e.message); }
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
      } catch (e) { errors.push(e.message); }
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
      } catch (e) { errors.push(e.message); }
    }

    return Response.json({ error: `All providers unavailable (${errors.join('; ') || 'no API keys configured'})` }, { status: 503, headers });
  },
};
