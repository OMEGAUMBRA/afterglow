import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPatternDetectiveSheet } from '../src/ai-engine.js';
import worker from '../worker/worker.js';

test('buildPatternDetectiveSheet catches receipts across all 6 patterns', () => {
  const pool = [
    { date: '2026-03-10', time: '23:01', sender: 'Sam', text: 'u came off way too strong too soon' },
    { date: '2026-03-10', time: '23:02', sender: 'Aryan', text: 'BLOODY BURDEN ON U' },
    { date: '2026-03-10', time: '23:03', sender: 'Aryan', text: 'Block me right now' },
    { date: '2026-03-11', time: '00:10', sender: 'Sam', text: 'I blocked and unblocked you again because I felt guilty' },
    { date: '2026-03-12', time: '01:00', sender: 'Aryan', text: 'Block me' },
    { date: '2026-03-12', time: '01:05', sender: 'Aryan', text: 'text me on @samahlicious instead' },
    { date: '2026-03-14', time: '02:00', sender: 'Aryan', text: 'ChatGPT literally told me you are avoidant' },
    { date: '2026-03-15', time: '02:10', sender: 'Aryan', text: 'Block me' },
    { date: '2026-03-16', time: '02:15', sender: 'Aryan', text: 'Block me' },
    { date: '2026-03-16', time: '09:00', sender: 'Aryan', text: 'good morning' },
    { date: '2026-03-17', time: '09:00', sender: 'Aryan', text: 'good morning' },
    { date: '2026-03-18', time: '09:00', sender: 'Aryan', text: 'good morning' },
  ];

  const sheet = buildPatternDetectiveSheet(pool, 'Aryan', 'Sam');
  assert.equal(sheet.counts.blocks, 5);
  assert.ok(sheet.counts.ultimatums >= 3);
  assert.equal(sheet.counts.switches, 1);
  assert.equal(sheet.counts.boundaryFlips, 1);
  assert.equal(sheet.counts.tools, 1);
  assert.equal(sheet.counts.capsYou, 1);
  assert.match(sheet.text, /@samahlicious/);
  assert.match(sheet.text, /ChatGPT/);
  assert.match(sheet.text, /Boundary -> immediate reaction/);
  assert.ok(sheet.repeatedPhrases.some((p) => /block me/i.test(p.phrase)));
  assert.ok(!sheet.repeatedPhrases.some((p) => /good morning/i.test(p.phrase)));
});

test('worker smart-routes deep vs fast and skips Groq on oversized prompts', async () => {
  const calls = [];
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), body: JSON.parse(init.body) });
    return new Response(JSON.stringify({
      choices: [{ message: { content: '{"ok":true}' } }],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };

  try {
    const env = {
      ALLOWED_ORIGINS: 'https://omegaumbra.github.io',
      GROQ_API_KEY: 'test-groq',
      OPENROUTER_API_KEY: 'test-or',
    };
    const mkReq = (body, ip) => new Request('https://afterglow-ai-worker.afterglow-web.workers.dev/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://omegaumbra.github.io',
        'CF-Connecting-IP': ip,
      },
      body: JSON.stringify(body),
    });

    // 1. Compact deep prompt -> hits Groq openai/gpt-oss-120b
    const r1 = await worker.fetch(mkReq({ prompt: 'deep test', tier: 'deep' }, '1.1.1.1'), env);
    assert.equal(r1.status, 200);
    const j1 = await r1.json();
    assert.equal(j1.provider, 'groq');
    assert.equal(j1.model, 'openai/gpt-oss-120b');

    // 2. Compact fast prompt -> hits Groq qwen/qwen3.8-27b
    const r2 = await worker.fetch(mkReq({ prompt: 'fast test', tier: 'fast' }, '1.1.1.2'), env);
    assert.equal(r2.status, 200);
    const j2 = await r2.json();
    assert.equal(j2.provider, 'groq');
    assert.equal(j2.model, 'qwen/qwen3.8-27b');

    // 3. Oversized (>22k chars, <96k chars) -> skips Groq (8k TPM safety) and hits OpenRouter
    const bigPrompt = 'x'.repeat(25000);
    const r3 = await worker.fetch(mkReq({ prompt: bigPrompt, tier: 'deep' }, '1.1.1.3'), env);
    assert.equal(r3.status, 200);
    const j3 = await r3.json();
    assert.equal(j3.provider, 'openrouter');
    assert.equal(j3.model, 'openrouter/free');
  } finally {
    globalThis.fetch = origFetch;
  }
});
