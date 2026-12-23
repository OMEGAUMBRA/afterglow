import test from 'node:test';
import assert from 'node:assert/strict';
import { parseUploadedFiles } from '../src/parser.js';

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
