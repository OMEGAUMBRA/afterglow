import test from 'node:test';
import assert from 'node:assert/strict';
import { parseWhatsAppText, buildSkeleton } from '../src/parser.js';

function read(lines) {
  const msgs = parseWhatsAppText(lines.join('\n'), 'DMY');
  return buildSkeleton(msgs, 'Asha', 'Kabir').days[0];
}

test('shared-topic question and next reply are grounded in actual times', () => {
  const day = read([
    '[04/06/26, 18:00:00] Asha: khana khaya?',
    '[04/06/26, 18:03:00] Kabir: haan khana kha liya',
    '[04/06/26, 18:10:00] Asha: kal milte hain',
    '[04/06/26, 18:12:00] Kabir: haan kal milte hain',
    '[04/06/26, 18:15:00] Asha: chai pe?',
    '[04/06/26, 18:18:00] Kabir: chai pe theek hai'
  ]);
  assert.match(day.reading, /asked about .+ at \d\d:\d\d; .+ next message at \d\d:\d\d mentioned the same topic/);
});

test('a short exchange does not claim a recurring pattern', () => {
  const day = read(['[04/06/26, 18:00:00] Asha: khana khaya?', '[04/06/26, 18:03:00] Kabir: haan khana kha liya']);
  assert.match(day.tone_tag, /Brief exchange/);
  assert.match(day.reading, /short snapshot/);
  assert.doesNotMatch(day.reading, /grew noticeably|long, unhurried/i);
});

test('leading Hinglish topic is not replaced by an unrelated earlier gloss', () => {
  const day = read([
    '[04/06/26, 09:00:00] Asha: khana khaya?',
    '[04/06/26, 09:02:00] Kabir: haan',
    '[04/06/26, 09:05:00] Asha: UPI code bhej do',
    '[04/06/26, 09:06:00] Kabir: UPI code abhi bhej raha',
    '[04/06/26, 09:08:00] Asha: UPI code mila',
    '[04/06/26, 09:09:00] Kabir: UPI code check karo'
  ]);
  assert.match(day.reading, /UPI|payment/i);
  assert.doesNotMatch(day.reading.split('.')[0], /checking in about meals/);
});

test('a topic transition is supported by repeated messages in both halves', () => {
  const day = read([
    '[04/06/26, 09:00:00] Asha: breakfast ready?',
    '[04/06/26, 09:02:00] Kabir: breakfast in ten',
    '[04/06/26, 09:05:00] Asha: chai with breakfast?',
    '[04/06/26, 09:07:00] Kabir: yes chai please',
    '[04/06/26, 14:00:00] Asha: project deadline tomorrow',
    '[04/06/26, 14:02:00] Kabir: project notes ready',
    '[04/06/26, 14:04:00] Asha: send the project notes',
    '[04/06/26, 14:07:00] Kabir: sent project notes'
  ]);
  assert.match(day.reading, /earlier messages focused more on food.*work & exams/i);
});

test('person readings cite the other speaker’s actual nearby turn', () => {
  const day = read([
    '[04/06/26, 18:00:00] Asha: chai pe milna hai?',
    '[04/06/26, 18:03:00] Kabir: chai at the station stall',
    '[04/06/26, 18:10:00] Asha: bring your notebook please',
    '[04/06/26, 18:12:00] Kabir: notebook packed for class'
  ]);
  assert.match(day.you_text, /Asha asked at 18:00; Kabir next wrote at 18:03: 'chai at the station stall'/);
  assert.match(day.partner_text, /Kabir's message at 18:03 followed Asha's question: 'chai pe milna hai\?'/);
  assert.ok(day.contexts['chai at the station stall']);
  assert.ok(day.contexts['chai pe milna hai?']);
});

test('unrelated next turns are not linked in personal readings', () => {
  const day = read([
    '[04/06/26, 18:00:00] Asha: chai pe milna hai?',
    '[04/06/26, 18:03:00] Kabir: assignment deadline tomorrow',
    '[04/06/26, 18:05:00] Asha: project notes ready',
    '[04/06/26, 18:08:00] Kabir: okay noted'
  ]);
  assert.doesNotMatch(day.you_text, /Kabir next wrote/);
  assert.doesNotMatch(day.partner_text, /followed Asha's question/);
});
