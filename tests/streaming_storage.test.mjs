import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createWhatsAppLineParser,
  parseWhatsAppText,
  parseWhatsAppStream,
  readZipDirectory,
  parseUploadedFiles,
} from '../src/parser.js';
import {
  groupMessagesByMonth,
  compressJson,
  decompressJson,
  normalizeLoadedArchive,
} from '../src/storage.js';

function chunkBytes(bytes, chunkSize) {
  return new ReadableStream({
    start(controller) {
      for (let i = 0; i < bytes.length; i += chunkSize) {
        controller.enqueue(bytes.slice(i, i + chunkSize));
      }
      controller.close();
    },
  });
}

test('parseWhatsAppStream matches parseWhatsAppText byte-for-byte across mid-line, mid-UTF8 emoji, and CRLF splits', async () => {
  const sample = [
    '12/03/2026, 10:15 - Messages and calls are end-to-end encrypted.',
    '[12/03/26, 2:19:00 PM] Alex: hey did u see this? 😭🔥✨',
    'still thinking about it ❤️',
    '12/03/2026, 23:45 - Sam: yes <attached: IMG-20260312.jpg>',
    '13/03/2026, 00:02 - Alex: image omitted',
    '[13/03/26, 09:05:12 AM] Sam: morning! 🫶🏽 coffee?',
  ].join('\r\n');

  const expected = parseWhatsAppText(sample, 'auto');
  const utf8Bytes = new TextEncoder().encode(sample);

  // Split every 3 bytes (forces splits mid-CRLF, mid-line, and mid-4-byte UTF-8 emoji)
  let progressCalls = 0;
  const streamed = await parseWhatsAppStream(chunkBytes(utf8Bytes, 3), 'auto', () => {
    progressCalls++;
  });
  assert.deepEqual(streamed.messages, expected);
  assert.equal(streamed.dateAmbiguity.ambiguous, false);
  assert.ok(progressCalls >= 1);

  // Also check single-byte chunks
  const singleByte = await parseWhatsAppStream(chunkBytes(utf8Bytes, 1), 'auto');
  assert.deepEqual(singleByte.messages, expected);

  // Check UTF-16LE with BOM
  const u16 = new Uint8Array(2 + sample.length * 2);
  u16[0] = 0xff;
  u16[1] = 0xfe;
  for (let i = 0; i < sample.length; i++) {
    const code = sample.charCodeAt(i);
    u16[2 + i * 2] = code & 0xff;
    u16[2 + i * 2 + 1] = code >> 8;
  }
  const streamedU16 = await parseWhatsAppStream(chunkBytes(u16, 5), 'auto');
  assert.deepEqual(streamedU16.messages, expected);
});

test('createWhatsAppLineParser supports incremental pushLine and finalize', () => {
  const parser = createWhatsAppLineParser('DMY');
  parser.pushLine('[04/05/26, 10:00:00] Alex: first line');
  parser.pushLine('second line');
  parser.pushLine('[04/05/26, 10:01:00] Sam: reply');
  const msgs = parser.finalize();
  assert.equal(msgs.length, 2);
  assert.equal(msgs[0].date, '2026-05-04');
  assert.equal(msgs[0].text, 'first line\nsecond line');
  assert.equal(msgs[1].sender, 'Sam');
});

test('groupMessagesByMonth groups chronologically by YYYY-MM', () => {
  const msgs = [
    { date: '2026-04-02', sender: 'Sam', text: 'april' },
    { date: '2026-02-14', sender: 'Alex', text: 'feb' },
    { date: '2026-04-10', sender: 'Alex', text: 'april 2' },
    { date: 'bad-date', sender: 'Alex', text: 'fallback' },
  ];
  const grouped = groupMessagesByMonth(msgs);
  assert.deepEqual(Object.keys(grouped), ['2026-02', '2026-04', 'unknown']);
  assert.equal(grouped['2026-02'].length, 1);
  assert.equal(grouped['2026-04'].length, 2);
  assert.equal(grouped.unknown.length, 1);
});

test('compressJson and decompressJson round-trip cleanly with gzip', async () => {
  const payload = [
    { date: '2026-03-12', hour: 14, time: '14:19', sender: 'Alex', text: 'hello world 😭🔥' },
    { date: '2026-03-12', hour: 14, time: '14:20', sender: 'Sam', text: 'hey back! ' + 'repeat '.repeat(40) },
  ];
  const compressed = await compressJson(payload);
  assert.equal(typeof compressed.gz, 'boolean');
  const restored = await decompressJson(compressed);
  assert.deepEqual(restored, payload);

  const fallback = await decompressJson({ gz: false, data: payload });
  assert.deepEqual(fallback, payload);
});

test('normalizeLoadedArchive supports version 3 sharded archives with lazy hooks', () => {
  const skel = { meta: { youName: 'Alex', partnerName: 'Sam' }, days: [{ date: '2026-03-12', total: 2 }] };
  const v3 = normalizeLoadedArchive({ version: 3, skeleton: skel, months: ['2026-03', '2026-04'], mediaBlobs: [] });
  assert.equal(v3.version, 3);
  assert.deepEqual(v3.months, ['2026-03', '2026-04']);
  assert.equal(typeof v3.loadMonth, 'function');
  assert.equal(typeof v3.iterMonths, 'function');
  assert.equal(typeof v3.ensureAllLoaded, 'function');
});

function buildStoreZip(entries) {
  const enc = new TextEncoder();
  const chunks = [];
  const cdChunks = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const nb = enc.encode(name);
    const db = typeof data === 'string' ? enc.encode(data) : data;
    const lfh = new Uint8Array(30 + nb.length);
    const lv = new DataView(lfh.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint32(18, db.length, true);
    lv.setUint32(22, db.length, true);
    lv.setUint16(26, nb.length, true);
    lfh.set(nb, 30);
    chunks.push(lfh, db);

    const cd = new Uint8Array(46 + nb.length);
    const cv = new DataView(cd.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint32(20, db.length, true);
    cv.setUint32(24, db.length, true);
    cv.setUint16(28, nb.length, true);
    cv.setUint32(42, offset, true);
    cd.set(nb, 46);
    cdChunks.push(cd);
    offset += lfh.length + db.length;
  }
  const cdSize = cdChunks.reduce((a, b) => a + b.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);
  const all = [...chunks, ...cdChunks, eocd];
  const total = all.reduce((a, b) => a + b.length, 0);
  const out = new Uint8Array(total);
  let pos = 0;
  for (const c of all) { out.set(c, pos); pos += c.length; }
  return new File([out], 'large-ig.zip', { type: 'application/zip' });
}

test('readZipDirectory and parseUploadedFiles parse Instagram zips lazily without JSZip', async () => {
  const igJson = JSON.stringify({
    title: 'Alex & Sam',
    participants: [{ name: 'Alex' }, { name: 'Sam' }],
    messages: [
      { sender_name: 'Sam', timestamp_ms: Date.UTC(2026, 2, 12, 10, 16), content: 'hey!' },
      { sender_name: 'Alex', timestamp_ms: Date.UTC(2026, 2, 12, 10, 15), content: 'hello' },
    ],
  });
  const zip = buildStoreZip([
    { name: 'your_instagram_activity/messages/inbox/sam_1/message_1.json', data: igJson },
    { name: 'your_instagram_activity/messages/inbox/sam_1/photos/a.jpg', data: new Uint8Array([0xff, 0xd8, 0xff]) },
  ]);
  const dir = await readZipDirectory(zip);
  assert.equal(dir.streaming, true);
  const parsed = await parseUploadedFiles([zip], null);
  assert.equal(parsed.source, 'instagram');
  assert.equal(parsed.messages.length, 2);
  assert.equal(parsed.mediaIndex.count, 1);
  assert.equal(parsed.mediaIndex.has('photos/a.jpg'), true);
});
