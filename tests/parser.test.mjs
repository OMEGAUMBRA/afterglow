import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseWhatsAppText,
  detectWaDateAmbiguity,
  parseInstagramJson,
  parseUploadedFiles,
  decodeMetaText,
  detectParticipants,
  buildSkeleton,
  createLazyMediaIndex,
} from '../src/parser.js';
import { normalizeLoadedArchive, createBlobMediaIndex } from '../src/storage.js';

test('parses iOS and Android WhatsApp lines including multi-line and media', () => {
  const txt = [
    '12/03/2026, 10:15 - Messages and calls are end-to-end encrypted.',
    '[12/03/26, 2:19:00 PM] Alex: hey did u see this?',
    'still thinking about it',
    '12/03/2026, 23:45 - Sam: yes <attached: IMG-20260312.jpg>',
  ].join('\n');

  const msgs = parseWhatsAppText(txt);
  assert.equal(msgs.length, 2);
  assert.equal(msgs[0].date, '2026-03-12');
  assert.equal(msgs[0].time, '14:19');
  assert.match(msgs[0].text, /still thinking about it/);
  assert.equal(msgs[1].mediaFile, 'IMG-20260312.jpg');
});

test('parses Instagram JSON with UTF-8 mojibake decoding and chronological sort', () => {
  const raw = [
    {
      messages: [
        { timestamp_ms: 1773350000000, sender_name: 'Sam', content: 'can\u00e2\u0080\u0099t wait' },
        { timestamp_ms: 1773340000000, sender_name: 'Alex', content: 'first msg' },
      ],
    },
  ];
  const msgs = parseInstagramJson(raw);
  assert.equal(msgs[0].text, 'first msg');
  assert.equal(decodeMetaText('can\u00e2\u0080\u0099t wait'), 'can’t wait');
  assert.equal(msgs[1].text, 'can’t wait');
});

test('buildSkeleton computes participants, hourly rhythm, phrases, and 17-msg context windows', () => {
  const lines = [];
  for (let i = 0; i < 20; i++) {
    const sender = i % 2 === 0 ? 'Alex' : 'Sam';
    const text = i === 10 ? 'i love you and sorry for earlier?' : `message number ${i}`;
    lines.push(`[12/03/26, 01:${String(i).padStart(2, '0')}:00] ${sender}: ${text}`);
  }
  const msgs = parseWhatsAppText(lines.join('\n'));
  const parts = detectParticipants(msgs);
  assert.equal(parts.length, 2);

  const skel = buildSkeleton(msgs, 'Alex', 'Sam');
  assert.equal(skel.meta.dayCount, 1);
  assert.equal(skel.story.you_total, 10);
  assert.equal(skel.story.partner_total, 10);
  assert.equal(skel.story.hourly[1].total, 20);
  assert.equal(skel.days[0].rhythm.late_pct, 100);
  assert.ok(skel.days[0].moments.length >= 1);
  const firstMoment = skel.days[0].moments[0];
  assert.ok(skel.days[0].contexts[firstMoment].length <= 17);
  assert.ok(skel.story.phrases.find((p) => p.label === 'sorry').total === 1);
});

test('lazy media index defers blob extraction until requested', async () => {
  let extracted = 0;
  const fakeZip = {
    'media/photo.jpg': {
      dir: false,
      async async() {
        extracted++;
        return new Blob(['abc'], { type: 'image/jpeg' });
      },
    },
  };
  const idx = createLazyMediaIndex(fakeZip);
  assert.equal(idx.count, 1);
  assert.equal(idx.has('photo.jpg'), true);
  assert.equal(extracted, 0);
});

test('instagram zip scoping isolates threads and excludes account-wide or other chats media', async () => {
  const threadA = JSON.stringify({
    title: 'Maya',
    messages: [{ timestamp_ms: 1773340000000, sender_name: 'Maya', content: 'look', photos: [{ uri: 'your_instagram_activity/messages/inbox/maya_1/photos/pic.jpg' }] }],
  });
  const threadB = JSON.stringify({
    title: 'Other Person',
    messages: [{ timestamp_ms: 1773350000000, sender_name: 'Other', content: 'unrelated', photos: [{ uri: 'your_instagram_activity/messages/inbox/other_2/photos/other_pic.jpg' }] }],
  });
  const fakeZipFiles = {
    'your_instagram_activity/messages/inbox/maya_1/message_1.json': { dir: false, async: async () => threadA },
    'your_instagram_activity/messages/inbox/maya_1/photos/pic.jpg': { dir: false, async: async () => new Blob(['maya']) },
    'your_instagram_activity/messages/inbox/other_2/message_1.json': { dir: false, async: async () => threadB },
    'your_instagram_activity/messages/inbox/other_2/photos/other_pic.jpg': { dir: false, async: async () => new Blob(['other']) },
    'media/posts/account_post.jpg': { dir: false, async: async () => new Blob(['post']) },
  };
  const fakeJSZip = { loadAsync: async () => ({ files: fakeZipFiles }) };
  const fakeZipFile = { name: 'ig-export.zip' };

  const res = await parseUploadedFiles([fakeZipFile], fakeJSZip);
  assert.equal(res.source, 'instagram-multi');
  assert.equal(res.zipThreads.length, 2);

  const pickedMaya = await res.selectThread('your_instagram_activity/messages/inbox/maya_1');
  assert.equal(pickedMaya.messages.length, 1);
  assert.equal(pickedMaya.messages[0].sender, 'Maya');
  assert.equal(pickedMaya.mediaIndex.count, 1);
  assert.equal(pickedMaya.mediaIndex.has('your_instagram_activity/messages/inbox/maya_1/photos/pic.jpg'), true);
  assert.equal(pickedMaya.mediaIndex.has('other_pic.jpg'), false);
  assert.equal(pickedMaya.mediaIndex.has('account_post.jpg'), false);
});

test('detectWaDateAmbiguity flags ambiguous <=12 dates and respects DMY vs MDY override', () => {
  const txt = [
    '[04/05/26, 10:00:00] Alex: good morning',
    '[06/07/26, 11:00:00] Sam: hey there',
  ].join('\n');
  const amb = detectWaDateAmbiguity(txt);
  assert.equal(amb.ambiguous, true);
  assert.equal(parseWhatsAppText(txt, 'DMY')[0].date, '2026-05-04');
  assert.equal(parseWhatsAppText(txt, 'MDY')[0].date, '2026-04-05');
});

test('group chats preserve all speakers and allow partner focus filtering', () => {
  const txt = [
    '[12/03/26, 10:00:00] Yash: hey everyone',
    '[12/03/26, 10:02:00] Maya: yo what time',
    '[12/03/26, 10:05:00] Kabir: leaving at 5',
  ].join('\n');
  const msgs = parseWhatsAppText(txt);
  const full = buildSkeleton(msgs, 'Yash', 'Maya', 'auto', 'all');
  assert.equal(full.story.speakers.length, 3);
  const focused = buildSkeleton(msgs, 'Yash', 'Maya', 'auto', 'Maya');
  assert.equal(focused.meta.messageCount, 2);
  assert.equal(focused.meta.partnerName, 'Maya');
});

test('normalizeLoadedArchive handles v2 message/blob persistence and legacy v1 format', async () => {
  const skel = { meta: { youName: 'A', partnerName: 'B' }, days: [{ date: '2026-03-12', total: 1 }] };
  const blob = new Blob(['img'], { type: 'image/png' });
  const v2 = normalizeLoadedArchive({ version: 2, skeleton: skel, messages: [{ date: '2026-03-12', sender: 'A', text: 'hi' }], mediaBlobs: [{ key: 'photos/p1.png', blob }] });
  assert.equal(v2.messages.length, 1);
  assert.equal(v2.mediaIndex.count, 1);
  assert.equal(v2.mediaIndex.has('p1.png'), true);

  const v1 = normalizeLoadedArchive(skel);
  assert.equal(v1.skeleton.days.length, 1);
  assert.equal(v1.messages.length, 0);

  const idx = createBlobMediaIndex([{ key: 'dir/a.jpg', blob }]);
  assert.equal(idx.has('a.jpg'), true);
});
