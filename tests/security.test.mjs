import test from 'node:test';
import assert from 'node:assert/strict';
import { parseUploadedFiles, parseFromUrl } from '../src/parser.js';
import { validateWorkerUrl } from '../src/ai-engine.js';
import { exportPortableHtml } from '../src/storage.js';
import worker from '../worker/worker.js';

test('upload validation rejects fake .zip and binary .txt files', async () => {
  const fakeZip = new File([new TextEncoder().encode('not a real zip')], 'chat.zip', { type: 'application/zip' });
  await assert.rejects(() => parseUploadedFiles([fakeZip], {}), /not a valid \.zip archive/i);

  const binBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x00, 0x00, 0x01, 0x02]);
  const fakeTxt = new File([binBytes], 'chat.txt', { type: 'text/plain' });
  await assert.rejects(() => parseUploadedFiles([fakeTxt]), /binary file/i);

  const goodWa = new File(['12/03/2026, 10:15 - Alex: hello\n12/03/2026, 10:16 - Sam: hey there!'], 'wa.txt', { type: 'text/plain' });
  const res = await parseUploadedFiles([goodWa]);
  assert.equal(res.source, 'whatsapp');
  assert.equal(res.messages.length, 2);
});

test('zip-bomb guard rejects archives with too many entries or oversized expansion', async () => {
  const pkHeader = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x00, 0x00]);
  const zipFile = new File([pkHeader], 'bomb.zip', { type: 'application/zip' });

  const manyEntries = {};
  for (let i = 0; i < 5005; i++) manyEntries[`f_${i}.txt`] = { dir: false };
  await assert.rejects(
    () => parseUploadedFiles([zipFile], { loadAsync: async () => ({ files: manyEntries }) }),
    /too many files/i,
  );

  const hugeFiles = { 'chat.txt': { dir: false, _data: { uncompressedSize: 200 * 1024 * 1024 } } };
  await assert.rejects(
    () => parseUploadedFiles([zipFile], { loadAsync: async () => ({ files: hugeFiles }) }),
    /150 MB safety limit/i,
  );
});

test('parseFromUrl and validateWorkerUrl reject insecure or malformed URLs', async () => {
  await assert.rejects(() => parseFromUrl('http://example.com/chat.txt'), /https:\/\//i);
  await assert.rejects(() => parseFromUrl('javascript:alert(1)'), /https:\/\//i);

  assert.throws(() => validateWorkerUrl('http://evil.example/worker'), /https:\/\//i);
  assert.throws(() => validateWorkerUrl('https://user:pass@example.com/w'), /credentials/i);
  assert.equal(validateWorkerUrl('https://my-worker.workers.dev'), 'https://my-worker.workers.dev/');
  assert.equal(validateWorkerUrl('http://localhost:8787/'), 'http://localhost:8787/');
});

test('exportPortableHtml escapes untrusted chat fields and sets locked CSP', () => {
  const origDoc = globalThis.document;
  const origBlob = globalThis.Blob;
  const origCreate = URL.createObjectURL;
  const origRevoke = URL.revokeObjectURL;
  let captured = '';
  globalThis.Blob = class {
    constructor(parts) { captured = parts.join(''); }
  };
  URL.createObjectURL = () => 'blob:test';
  URL.revokeObjectURL = () => {};
  globalThis.document = {
    createElement: () => ({ click() {}, set href(v) {}, set download(v) {} }),
  };
  try {
    exportPortableHtml({
      meta: { youName: '<img src=x onerror=alert(1)>', partnerName: 'Sam', startDate: '2026-01-01', endDate: '2026-01-01', dayCount: 1, messageCount: 1 },
      arc: { summary: '<script>alert(2)</script>' },
      days: [{ date: '2026-01-01', score: 8, tone_tag: '<b>x</b>', reading: 'safe & sound' }],
    });
    assert.ok(!captured.includes('<img src=x'));
    assert.ok(!captured.includes('<script>alert(2)</script>'));
    assert.ok(captured.includes('&lt;img src=x onerror=alert(1)&gt;'));
    assert.ok(captured.includes("default-src 'none'"));
  } finally {
    globalThis.document = origDoc;
    globalThis.Blob = origBlob;
    URL.createObjectURL = origCreate;
    URL.revokeObjectURL = origRevoke;
  }
});

test('worker blocks disallowed origins, non-JSON, oversized payloads, and sets security headers', async () => {
  const env = { ALLOWED_ORIGINS: 'https://omegaumbra.github.io', DAILY_LIMIT: '10' };

  const badOrigin = await worker.fetch(new Request('https://w.example/', {
    method: 'POST',
    headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt: 'hi' }),
  }), env);
  assert.equal(badOrigin.status, 403);
  assert.equal(badOrigin.headers.get('X-Content-Type-Options'), 'nosniff');
  assert.equal(badOrigin.headers.get('X-Frame-Options'), 'DENY');
  assert.equal(badOrigin.headers.get('Referrer-Policy'), 'no-referrer');
  assert.equal(badOrigin.headers.get('Cache-Control'), 'no-store');

  const badType = await worker.fetch(new Request('https://w.example/', {
    method: 'POST',
    headers: { Origin: 'https://omegaumbra.github.io', 'Content-Type': 'text/plain' },
    body: 'hi',
  }), env);
  assert.equal(badType.status, 415);

  const tooBig = await worker.fetch(new Request('https://w.example/', {
    method: 'POST',
    headers: { Origin: 'https://omegaumbra.github.io', 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt: 'a'.repeat(100000) }),
  }), env);
  assert.equal(tooBig.status, 413);
});
