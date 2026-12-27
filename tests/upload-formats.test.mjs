import test from 'node:test';
import assert from 'node:assert/strict';
import { parseUploadedFiles, parseInstagramHtml, sniffFileKind } from '../src/parser.js';

function makeStoredZip(entries) {
  const encoder = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const [name, content] of Object.entries(entries)) {
    const nameBytes = encoder.encode(name);
    const dataBytes = content instanceof Uint8Array ? content : encoder.encode(content);
    const lh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lh.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(8, 0, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lh.set(nameBytes, 30);
    localParts.push(lh, dataBytes);

    const ch = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(10, 0, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    ch.set(nameBytes, 46);
    centralParts.push(ch);

    offset += lh.length + dataBytes.length;
  }

  const cdSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, centralParts.length, true);
  ev.setUint16(10, centralParts.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);

  const totalLen = offset + cdSize + eocd.length;
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const part of [...localParts, ...centralParts, eocd]) {
    out.set(part, pos);
    pos += part.length;
  }
  return out;
}

test('accepts extensionless and duplicate-suffixed WhatsApp exports (Android Brave/Files quirks)', async () => {
  const waText = '\uFEFF12/03/2026, 10:15 - Alex: hey!\n12/03/2026, 10:16 - Sam: hi there';

  const noExt = new File([waText], 'WhatsApp Chat with Sam', { type: '' });
  assert.equal(await sniffFileKind(noExt), 'txt');
  const res1 = await parseUploadedFiles([noExt]);
  assert.equal(res1.source, 'whatsapp');
  assert.equal(res1.messages.length, 2);

  const dupSuffix = new File([waText], 'WhatsApp Chat with Sam.txt (1)', { type: '' });
  const res2 = await parseUploadedFiles([dupSuffix]);
  assert.equal(res2.source, 'whatsapp');
  assert.equal(res2.messages.length, 2);
});

test('accepts .zip exports renamed to .bin or missing extension via PK magic bytes', async () => {
  const zipBytes = makeStoredZip({
    'WhatsApp Chat with Sam.txt': '12/03/2026, 10:15 - Alex: from zip\n12/03/2026, 10:16 - Sam: works!',
  });

  const binZip = new File([zipBytes], 'download.bin', { type: 'application/octet-stream' });
  assert.equal(await sniffFileKind(binZip), 'zip');
  const res1 = await parseUploadedFiles([binZip], null);
  assert.equal(res1.source, 'whatsapp');
  assert.equal(res1.messages.length, 2);

  const noExtZip = new File([zipBytes], 'WhatsApp Chat with Sam (1)', { type: '' });
  const res2 = await parseUploadedFiles([noExtZip], null);
  assert.equal(res2.source, 'whatsapp');
  assert.equal(res2.messages.length, 2);
});

test('accepts BOM-prefixed JSON and Instagram JSON wrapped with .txt extension', async () => {
  const jsonText = '\uFEFF' + JSON.stringify({
    title: 'Sam',
    messages: [
      { sender_name: 'Sam', timestamp_ms: 1773350000000, content: 'second' },
      { sender_name: 'Alex', timestamp_ms: 1773340000000, content: 'first' },
    ],
  });
  const wrapped = new File([jsonText], 'message_1.json.txt', { type: 'text/plain' });
  assert.equal(await sniffFileKind(wrapped), 'json');
  const res = await parseUploadedFiles([wrapped]);
  assert.equal(res.source, 'instagram');
  assert.equal(res.messages.length, 2);
  assert.equal(res.messages[0].text, 'first');
});

test('parses Meta/Instagram HTML exports directly and inside .zip archives', async () => {
  const igHtml = `<!DOCTYPE html><html><head><title>Sam</title></head><body>
    <div class="pam _3-95 _2ph- _a6-g uiBoxWhite noborder">
      <div class="_3-95 _2pim _a6-h _a6-i">Sam</div>
      <div class="_3-95 _a6-p"><div><div>hey from html &amp; coffee</div></div></div>
      <div class="_3-94 _a6-o">Nov 28, 2026 2:14 am</div>
    </div>
    <div class="pam _3-95 _2ph- _a6-g uiBoxWhite noborder">
      <div class="_3-95 _2pim _a6-h _a6-i">Alex</div>
      <div class="_3-95 _a6-p"><div><div>it actually works!</div></div></div>
      <div class="_3-94 _a6-o">Nov 28, 2026 2:15 am</div>
    </div>
  </body></html>`;

  const msgs = parseInstagramHtml(igHtml);
  assert.equal(msgs.length, 2);
  assert.equal(msgs[0].text, 'hey from html & coffee');

  const htmlFile = new File([igHtml], 'message_1.html', { type: 'text/html' });
  const res = await parseUploadedFiles([htmlFile]);
  assert.equal(res.source, 'instagram');
  assert.equal(res.messages.length, 2);

  const zipBytes = makeStoredZip({
    'your_instagram_activity/messages/inbox/sam_1/message_1.html': igHtml,
  });
  const zipFile = new File([zipBytes], 'instagram-html.zip', { type: 'application/zip' });
  const zipRes = await parseUploadedFiles([zipFile], null);
  assert.equal(zipRes.source, 'instagram');
  assert.equal(zipRes.messages.length, 2);
});

test('gives clear actionable messages instead of generic unsupported error for wrong files', async () => {
  const cryptFile = new File([new Uint8Array([0x01, 0x02, 0x00, 0x03])], 'msgstore.db.crypt14');
  await assert.rejects(() => parseUploadedFiles([cryptFile]), /encrypted WhatsApp backup/i);

  const rarFile = new File([new Uint8Array([0x52, 0x61, 0x72, 0x21, 0x1a, 0x07])], 'chat.rar');
  await assert.rejects(() => parseUploadedFiles([rarFile]), /Extract it first/i);

  const pngFile = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], 'screenshot.png');
  await assert.rejects(() => parseUploadedFiles([pngFile]), /photo\/media file/i);

  const snapHtml = new File(['<!doctype html><html><body>Snapchat chat_history</body></html>'], 'chat_history.html');
  await assert.rejects(() => parseUploadedFiles([snapHtml]), /JSON format/i);

  const badJson = new File(['{not valid json'], 'broken.json');
  await assert.rejects(() => parseUploadedFiles([badJson]), /not valid JSON/i);
});
