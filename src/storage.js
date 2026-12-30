// IndexedDB persistence (skeleton + normalized raw messages + scoped media blobs) & portable HTML export.

const DB_NAME = 'afterglow_web_db';
const DB_VERSION = 2;
const STORE = 'archives';
const SHARD_STORE = 'msg_shards';
const KEY = 'latest';
const MEDIA_KEY = 'media';
function isConstrainedDevice() {
  try {
    const devMem = Number(globalThis.navigator?.deviceMemory || 0);
    if (devMem > 0 && devMem <= 4) return true;
    const coarse = globalThis.matchMedia?.('(pointer: coarse)')?.matches;
    const small = typeof globalThis.innerWidth === 'number' && globalThis.innerWidth <= 860;
    return Boolean(coarse || small);
  } catch {
    return false;
  }
}

const LOW_MEM = isConstrainedDevice();
const MAX_MEDIA_BYTES = (LOW_MEM ? 8 : 30) * 1024 * 1024; // tighter cap on phones/low-RAM avoids iOS Jetsam & Android OOM
const MAX_CACHED_SHARDS = LOW_MEM ? 3 : 6;
const shardCache = new Map();

let dbPromise = null;
let dbWriteQueue = Promise.resolve();

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) return reject(new Error('IndexedDB unavailable'));
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      if (!db.objectStoreNames.contains(SHARD_STORE)) db.createObjectStore(SHARD_STORE);
    };
    req.onsuccess = () => {
      const db = req.result;
      const drop = () => { dbPromise = null; };
      db.onclose = drop;
      db.onversionchange = () => {
        drop();
        try { db.close(); } catch {}
      };
      resolve(db);
    };
    req.onerror = () => {
      dbPromise = null;
      reject(req.error);
    };
    req.onblocked = () => {
      dbPromise = null;
      reject(new Error('IndexedDB blocked'));
    };
  });
  return dbPromise;
}

// Serialize all mutating IndexedDB calls so saves, skeleton patches, and clears can never race.
function withDbWrite(fn) {
  const run = dbWriteQueue.then(fn, fn);
  dbWriteQueue = run.catch(() => {});
  return run;
}

export function groupMessagesByMonth(messages = []) {
  const groups = {};
  for (const m of messages || []) {
    const d = typeof m?.date === 'string' && /^\d{4}-\d{2}/.test(m.date) ? m.date.slice(0, 7) : 'unknown';
    if (!groups[d]) groups[d] = [];
    groups[d].push(m);
  }
  const sorted = {};
  for (const k of Object.keys(groups).sort()) sorted[k] = groups[k];
  return sorted;
}

export async function compressJson(obj) {
  if (typeof globalThis.CompressionStream !== 'function') {
    return { gz: false, data: obj };
  }
  try {
    const bytes = new TextEncoder().encode(JSON.stringify(obj));
    const cs = new globalThis.CompressionStream('gzip');
    const writer = cs.writable.getWriter();
    writer.write(bytes);
    writer.close();
    const out = new Uint8Array(await new Response(cs.readable).arrayBuffer());
    return { gz: true, data: out };
  } catch {
    return { gz: false, data: obj };
  }
}

export async function decompressJson(record) {
  if (record == null) return null;
  if (record.gz === false) return record.data;
  if (record.gz === true && record.data) {
    if (typeof globalThis.DecompressionStream !== 'function') {
      throw new Error('DecompressionStream unavailable');
    }
    const bytes = record.data instanceof Uint8Array ? record.data : new Uint8Array(record.data);
    const ds = new globalThis.DecompressionStream('gzip');
    const writer = ds.writable.getWriter();
    writer.write(bytes);
    writer.close();
    const text = new TextDecoder().decode(await new Response(ds.readable).arrayBuffer());
    return JSON.parse(text);
  }
  return record;
}

function cacheShard(ym, messages) {
  if (shardCache.has(ym)) shardCache.delete(ym);
  else if (shardCache.size >= MAX_CACHED_SHARDS) {
    shardCache.delete(shardCache.keys().next().value);
  }
  shardCache.set(ym, messages);
}

export async function loadMonthShard(ym) {
  if (!ym) return [];
  if (shardCache.has(ym)) {
    const cached = shardCache.get(ym);
    shardCache.delete(ym);
    shardCache.set(ym, cached);
    return cached;
  }
  try {
    const db = await openDb();
    const raw = await new Promise((resolve, reject) => {
      const tx = db.transaction(SHARD_STORE, 'readonly');
      const req = tx.objectStore(SHARD_STORE).get(ym);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error);
    });
    const decoded = raw ? await decompressJson(raw) : [];
    const msgs = Array.isArray(decoded) ? decoded : [];
    cacheShard(ym, msgs);
    return msgs;
  } catch {
    return [];
  }
}

export async function loadAllMonthShards(monthKeys = null) {
  let keys = Array.isArray(monthKeys) ? monthKeys : null;
  if (!keys) {
    try {
      const db = await openDb();
      const raw = await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, 'readonly');
        const req = tx.objectStore(STORE).get(KEY);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
      keys = Array.isArray(raw?.months) ? raw.months : [];
    } catch {
      keys = [];
    }
  }
  const all = [];
  for (const ym of keys) {
    const chunk = await loadMonthShard(ym);
    if (chunk.length) all.push(...chunk);
  }
  return all;
}

export async function* iterArchiveMonths(monthKeys = []) {
  for (const ym of monthKeys) {
    const messages = await loadMonthShard(ym);
    yield { ym, messages };
  }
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

async function putShard(db, ym, record) {
  await new Promise((resolve, reject) => {
    const tx = db.transaction(SHARD_STORE, 'readwrite');
    tx.objectStore(SHARD_STORE).put(record, ym);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
}

async function pruneStaleShards(db, validKeysSet) {
  try {
    const existingKeys = await new Promise((resolve, reject) => {
      const tx = db.transaction(SHARD_STORE, 'readonly');
      const req = tx.objectStore(SHARD_STORE).getAllKeys();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
    const stale = existingKeys.filter((k) => !validKeysSet.has(String(k)));
    if (!stale.length) return;
    await new Promise((resolve, reject) => {
      const tx = db.transaction(SHARD_STORE, 'readwrite');
      const store = tx.objectStore(SHARD_STORE);
      for (const k of stale) store.delete(k);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  } catch {}
}

export function normalizeLoadedArchive(raw) {
  if (!raw) return null;
  if (raw.version === 3 && raw.skeleton?.days?.length) {
    const months = Array.isArray(raw.months) ? raw.months : [];
    return {
      version: 3,
      skeleton: raw.skeleton,
      months,
      messages: [],
      mediaIndex: createBlobMediaIndex(raw.mediaBlobs || []),
      loadMonth: loadMonthShard,
      iterMonths: () => iterArchiveMonths(months),
      ensureAllLoaded: () => loadAllMonthShards(months),
    };
  }
  if (raw.version === 2 && raw.skeleton?.days?.length) {
    return {
      version: 2,
      skeleton: raw.skeleton,
      messages: Array.isArray(raw.messages) ? raw.messages : [],
      mediaIndex: createBlobMediaIndex(raw.mediaBlobs || []),
    };
  }
  if (raw.days?.length) {
    return {
      version: 1,
      skeleton: raw,
      messages: [],
      mediaIndex: createBlobMediaIndex([]),
    };
  }
  return null;
}

export function saveArchive(skeleton, messages = [], mediaIndex = null) {
  return withDbWrite(async () => {
    try {
      globalThis.navigator?.storage?.persist?.().catch(() => {});
    } catch {}

    const mediaBlobs = await collectMediaBlobs(mediaIndex);
    const grouped = groupMessagesByMonth(messages);
    const monthKeys = Object.keys(grouped);
    shardCache.clear();

    let db;
    try {
      db = await openDb();
    } catch {
      return { saved: false, tier: 'none' };
    }

    let keptMedia = mediaBlobs;
    let archiveSaved = false;
    // Keep media blobs under MEDIA_KEY so saveArchiveSkeleton never reads/rewrites MBs of images per checkpoint.
    try {
      await putRecord({ version: 3, skeleton, months: monthKeys, hasMediaKey: keptMedia.length > 0 });
      archiveSaved = true;
    } catch {
      try {
        await putRecord({ version: 3, skeleton, months: [], hasMediaKey: false });
        return { saved: true, tier: 'summary' };
      } catch {
        return { saved: false, tier: 'none' };
      }
    }

    if (!archiveSaved) return { saved: false, tier: 'none' };

    if (keptMedia.length) {
      try {
        await new Promise((resolve, reject) => {
          const tx = db.transaction(STORE, 'readwrite');
          tx.objectStore(STORE).put(keptMedia, MEDIA_KEY);
          tx.oncomplete = resolve;
          tx.onerror = () => reject(tx.error);
        });
      } catch {
        keptMedia = [];
        try { await putRecord({ version: 3, skeleton, months: monthKeys, hasMediaKey: false }); } catch {}
      }
    } else {
      try {
        await new Promise((resolve) => {
          const tx = db.transaction(STORE, 'readwrite');
          tx.objectStore(STORE).delete(MEDIA_KEY);
          tx.oncomplete = resolve;
          tx.onerror = resolve;
        });
      } catch {}
    }

    const validSet = new Set(monthKeys);
    await pruneStaleShards(db, validSet);

    const savedMonths = [];
    let quotaHit = false;
    for (const ym of monthKeys) {
      if (quotaHit) break;
      try {
        const record = await compressJson(grouped[ym]);
        await putShard(db, ym, record);
        savedMonths.push(ym);
        // Yield between month shards so mobile UI never hits ANR/freeze on large archives
        await new Promise((r) => setTimeout(r, 0));
      } catch {
        quotaHit = true;
      }
    }

    if (savedMonths.length !== monthKeys.length) {
      try {
        await putRecord({ version: 3, skeleton, months: savedMonths, hasMediaKey: keptMedia.length > 0 });
      } catch {}
    }

    if (savedMonths.length === 0 && monthKeys.length > 0) {
      return { saved: true, tier: 'summary' };
    }
    return { saved: true, tier: keptMedia.length ? 'full' : 'messages' };
  });
}

export function saveArchiveSkeleton(skeleton) {
  if (!skeleton?.days?.length) return Promise.resolve({ saved: false });
  return withDbWrite(async () => {
    try {
      const db = await openDb();
      return await new Promise((resolve) => {
        const tx = db.transaction(STORE, 'readwrite');
        const store = tx.objectStore(STORE);
        const req = store.get(KEY);
        let result = { saved: false };
        req.onsuccess = () => {
          const raw = req.result || null;
          if (!raw) return;
          result = { saved: true, tier: raw.version === 3 ? 'v3-skeleton' : 'v2-skeleton' };
          store.put({ ...raw, skeleton }, KEY);
        };
        req.onerror = () => resolve({ saved: false });
        tx.oncomplete = () => resolve(result);
        tx.onerror = () => resolve({ saved: false });
      });
    } catch {
      return { saved: false };
    }
  });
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
    if (!raw) return null;
    if (raw.hasMediaKey && !raw.mediaBlobs?.length) {
      try {
        const mediaBlobs = await new Promise((resolve) => {
          const tx = db.transaction(STORE, 'readonly');
          const req = tx.objectStore(STORE).get(MEDIA_KEY);
          req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
          req.onerror = () => resolve([]);
        });
        return normalizeLoadedArchive({ ...raw, mediaBlobs });
      } catch {}
    }
    return normalizeLoadedArchive(raw);
  } catch {
    return null;
  }
}

export function clearArchive() {
  return withDbWrite(async () => {
    shardCache.clear();
    try {
      const db = await openDb();
      await new Promise((resolve, reject) => {
        const stores = db.objectStoreNames.contains(SHARD_STORE) ? [STORE, SHARD_STORE] : [STORE];
        const tx = db.transaction(stores, 'readwrite');
        const st = tx.objectStore(STORE);
        st.delete(KEY);
        st.delete(MEDIA_KEY);
        if (db.objectStoreNames.contains(SHARD_STORE)) {
          tx.objectStore(SHARD_STORE).clear();
        }
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
      });
    } catch {}
  });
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
