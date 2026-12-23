// IndexedDB persistence (skeleton + normalized raw messages + scoped media blobs) & portable HTML export.

const DB_NAME = 'afterglow_web_db';
const STORE = 'archives';
const KEY = 'latest';
const MAX_MEDIA_BYTES = 45 * 1024 * 1024; // 45 MB cap keeps mobile/browser quota safe

function openDb() {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) return reject(new Error('IndexedDB unavailable'));
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function createBlobMediaIndex(items = []) {
  const norm = (p) => String(p || '').replace(/^\/+/, '').replace(/\\/g, '/').toLowerCase();
  const byFull = new Map();
  const byBase = new Map();
  const urlCache = new Map();

  for (const item of items) {
    if (!item?.key || !item?.blob) continue;
    const k = norm(item.key);
    byFull.set(k, item.blob);
    const base = k.split('/').pop();
    if (!byBase.has(base)) byBase.set(base, item.blob);
  }

  const resolveBlob = (filename) => {
    if (!filename) return null;
    const k = norm(filename);
    if (byFull.has(k)) return { cacheKey: k, blob: byFull.get(k) };
    for (const [fullNorm, blob] of byFull.entries()) {
      if (fullNorm.endsWith(`/${k}`)) return { cacheKey: fullNorm, blob };
    }
    const base = k.split('/').pop();
    if (byBase.has(base)) return { cacheKey: base, blob: byBase.get(base) };
    return null;
  };

  return {
    count: byFull.size,
    has(filename) {
      return Boolean(resolveBlob(filename));
    },
    async getUrl(filename) {
      const hit = resolveBlob(filename);
      if (!hit) return null;
      if (urlCache.has(hit.cacheKey)) return urlCache.get(hit.cacheKey);
      const url = URL.createObjectURL(hit.blob);
      urlCache.set(hit.cacheKey, url);
      return url;
    },
    async exportBlobs() {
      return [...byFull.entries()].map(([key, blob]) => ({ key, blob }));
    },
    revokeAll() {
      for (const url of urlCache.values()) URL.revokeObjectURL(url);
      urlCache.clear();
    },
  };
}

async function collectMediaBlobs(mediaIndex) {
  if (!mediaIndex?.exportBlobs || !mediaIndex.count) return [];
  try {
    const raw = await mediaIndex.exportBlobs(MAX_MEDIA_BYTES);
    const kept = [];
    let total = 0;
    for (const item of raw) {
      if (!item?.blob || total + (item.blob.size || 0) > MAX_MEDIA_BYTES) continue;
      total += item.blob.size || 0;
      kept.push(item);
    }
    return kept;
  } catch {
    return [];
  }
}

async function putRecord(payload) {
  const db = await openDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(payload, KEY);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
}

export function normalizeLoadedArchive(raw) {
  if (!raw) return null;
  if (raw.version === 2 && raw.skeleton?.days?.length) {
    return {
      skeleton: raw.skeleton,
      messages: Array.isArray(raw.messages) ? raw.messages : [],
      mediaIndex: createBlobMediaIndex(raw.mediaBlobs || []),
    };
  }
  if (raw.days?.length) {
    return {
      skeleton: raw,
      messages: [],
      mediaIndex: createBlobMediaIndex([]),
    };
  }
  return null;
}

export async function saveArchive(skeleton, messages = [], mediaIndex = null) {
  try {
    globalThis.navigator?.storage?.persist?.().catch(() => {});
  } catch {}

  const mediaBlobs = await collectMediaBlobs(mediaIndex);
  try {
    await putRecord({ version: 2, skeleton, messages, mediaBlobs });
    return { saved: true, tier: mediaBlobs.length ? 'full' : 'messages' };
  } catch {
    try {
      await putRecord({ version: 2, skeleton, messages, mediaBlobs: [] });
      return { saved: true, tier: 'messages' };
    } catch {
      try {
        await putRecord({ version: 2, skeleton, messages: [], mediaBlobs: [] });
        return { saved: true, tier: 'summary' };
      } catch {
        return { saved: false, tier: 'none' };
      }
    }
  }
}

export async function loadArchive() {
  try {
    const db = await openDb();
    const raw = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).get(KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
    return normalizeLoadedArchive(raw);
  } catch {
    return null;
  }
}

export async function clearArchive() {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(KEY);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  } catch {}
}

function escHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[ch]));
}

export function exportPortableHtml(skeleton) {
  const safeJson = JSON.stringify(skeleton)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
  const you = escHtml(skeleton.meta.youName);
  const partner = escHtml(skeleton.meta.partnerName);
  const startDate = escHtml(skeleton.meta.startDate);
  const endDate = escHtml(skeleton.meta.endDate);
  const dayCount = escHtml(skeleton.meta.dayCount);
  const messageCount = escHtml(skeleton.meta.messageCount);
  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none';">
<title>${you} &amp; ${partner} — Afterglow Portable</title>
<style>
body{margin:0;background:#080a0f;color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,"Inter",sans-serif;padding:24px;max-width:780px;margin-inline:auto;line-height:1.55}
h1{font-size:22px;font-weight:600;margin:0 0 4px}
.meta{color:#94a3b8;font-size:13px;margin-bottom:24px}
.card{background:#10141c;border:1px solid rgba(255,255,255,.08);border-radius:12px;padding:16px 20px;margin-bottom:12px}
.row{display:flex;justify-content:space-between;align-items:baseline;gap:12px}
.date{font-size:12px;color:#94a3b8}
.score{font-size:13px;color:#10b981;font-weight:600}
.tone{font-size:16px;font-weight:600;margin:6px 0 8px}
.p{font-size:14px;color:#cbd5e1;margin:6px 0}
</style></head><body>
<h1>${you} &amp; ${partner}</h1>
<div class="meta">${startDate} – ${endDate} · ${dayCount} days · ${messageCount} messages</div>
${skeleton.arc?.summary ? `<div class="card"><div class="date">OVERALL ARC</div><div class="p">${escHtml(skeleton.arc.summary)}</div></div>` : ''}
${skeleton.days.map((d) => `<div class="card"><div class="row"><span class="date">${escHtml(d.date)}</span><span class="score">${escHtml(d.score)}/10</span></div><div class="tone">${escHtml(d.tone_tag)}</div><div class="p">${escHtml(d.reading)}</div></div>`).join('\n')}
<script id="afterglow-data" type="application/json">${safeJson}</script>
</body></html>`;
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `afterglow-${skeleton.meta.startDate || 'archive'}.html`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
