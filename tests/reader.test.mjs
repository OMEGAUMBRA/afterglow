import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseWhatsAppText, buildSkeleton, reanalyzeSkeleton } from '../src/parser.js';
import { buildChatQuiz } from '../src/psych-engine.js';

test('sample_chat.txt is internally consistent and marks short 3-day sample as insufficient for habit lenses', () => {
  const txt = fs.readFileSync(new URL('../sample_chat.txt', import.meta.url), 'utf8');
  const msgs = parseWhatsAppText(txt);
  const skel = buildSkeleton(msgs, 'Jamie', 'Alex');

  assert.equal(skel.meta.dayCount, 3);
  assert.equal(skel.insufficientData, true);
  assert.equal(skel.psychology.length, 0);
  assert.ok(skel.arc?.summary.includes('3 active days'));
  assert.ok(skel.arc?.metrics?.longestStreak >= 1);
  assert.equal(skel.arc?.metrics?.whiplash, null);
  // Clarifies archive-wide busiest hour separately from single-day peak
  assert.match(skel.arc.summary, /Across all days combined, 04:00 was the busiest hour/i);
  assert.doesNotMatch(skel.days[0].you_text, /Run AI synthesis/);
  assert.match(skel.days[0].reading, /started at/i);
  assert.match(skel.days[0].you_text, /'[^']+'/);
  assert.ok(Object.keys(skel.days[0].contexts).length >= 2);
  assert.equal(typeof skel.psychStats?.youAvgChars, 'number');
  assert.equal(typeof skel.psychStats?.medianReplyMins, 'number');
});

test('local reader tracks intraday mood shifts cleanly without diagnostic or prescriptive labels', () => {
  const txt = [
    '[12/03/26, 10:00:00] Maya: love you so much haha today was great 🥹',
    '[12/03/26, 10:02:00] Rohan: miss you already',
    '[12/03/26, 10:05:00] Maya: proud of u fr',
    '[12/03/26, 22:10:00] Rohan: why are u being so dry and quiet tonight',
    '[12/03/26, 22:15:00] Maya: sorry everything feels annoying rn',
    '[12/03/26, 22:20:00] Rohan: upset you didnt tell me earlier',
    '[13/03/26, 14:00:00] Maya: haha bro stop being a dummy 😭😂',
    '[13/03/26, 14:01:00] Rohan: lmao peak delusion bro',
  ].join('\n');
  const msgs = parseWhatsAppText(txt);
  const skel = buildSkeleton(msgs, 'Maya', 'Rohan');
  assert.match(skel.days[0].tone_tag, /tension|shift/i);
  assert.doesNotMatch(skel.days[1].tone_tag, /tension|friction|flood/i);
  assert.ok(skel.days[0].psych?.concept);
  assert.equal(skel.days[0].psych?.fix, '');
  assert.equal(skel.insufficientData, true);

  const friendMode = reanalyzeSkeleton(msgs, 'Maya', 'Rohan', 'friends');
  assert.equal(friendMode.meta.mode, 'friends');
  assert.equal(friendMode.meta.modeOverride, 'friends');
});

test('multi-week archive produces neutral observable lenses with evidence dates and zero clinical claims', () => {
  const lines = [];
  for (let d = 1; d <= 10; d++) {
    const dd = String(d).padStart(2, '0');
    for (let m = 0; m < 16; m++) {
      const hr = m % 3 === 0 ? '01' : '14';
      const min = String(m).padStart(2, '0');
      const sender = m % 2 === 0 ? 'Maya' : 'Rohan';
      const text = m % 5 === 0 ? 'sorry about earlier, did you get home safe?' : `catching up on day ${d} plan number ${m}?`;
      lines.push(`[${dd}/09/26, ${hr}:${min}:00] ${sender}: ${text}`);
    }
  }
  lines.push('[11/09/26, 10:00:00] Maya: <Media omitted>');
  const msgs = parseWhatsAppText(lines.join('\n'), 'DMY');
  const skel = buildSkeleton(msgs, 'Maya', 'Rohan');

  assert.equal(skel.insufficientData, false);
  assert.ok(skel.psychology.length >= 3);
  assert.ok(skel.verdict?.title);
  assert.ok(['anime', 'bubblegum', 'cafe'].includes(skel.verdict?.themeId));
  assert.ok(Array.isArray(skel.verdict?.evidence) && skel.verdict.evidence.length >= 1);

  const quiz = buildChatQuiz(skel.days, skel.story, skel.psychStats, 'Maya', 'Rohan', skel.meta.mode);
  assert.equal(quiz.questions.length, 4);
  assert.ok(quiz.questions.every((q) => q.options.includes(q.answer)));
  assert.ok(skel.meta.mediaSummary.omitted >= 1);
  const allCopy = skel.psychology.map((c) => `${c.concept} ${c.source} ${c.meaning} ${c.fix}`).join('\n');
  assert.doesNotMatch(allCopy, /FBI|Gottman|Levine|anxious-avoidant|What helps/i);
  assert.match(skel.psychology[0].concept, /Long Texts|Message Length|Turn-Taking|Conversation Starts/i);
});

test('local reader adapts cleanly to solo/self-chat archives without romantic assumptions', () => {
  const txt = [
    '[12/03/26, 23:10:00] Yash: need to fix the parser bug tomorrow https://github.com/test/repo',
    '[12/03/26, 23:40:00] Yash: also check parser performance on large zip files',
    '[13/03/26, 01:15:00] Yash: late night idea about parser caching https://example.com/a',
  ].join('\n');
  const msgs = parseWhatsAppText(txt);
  const skel = buildSkeleton(msgs, 'Yash', 'Partner');
  assert.equal(skel.arc.mode, 'solo');
  assert.match(skel.arc.summary, /parser/i);
});

test('local reader detects Hinglish code-switching and applies user phraseOverrides', () => {
  const txt = [
    '[12/03/26, 10:00:00] Maya: kya scene hai bhai aaj milte hai',
    '[12/03/26, 10:02:00] Rohan: abe pagal haha 😂 thik hai yaar chal',
    '[12/03/26, 10:05:00] Maya: maaf kar yaar galti ho gayi sorry',
    '[13/03/26, 14:00:00] Rohan: yaad aa rhi thi teri aaj',
  ].join('\n');
  const msgs = parseWhatsAppText(txt);
  const skel = buildSkeleton(msgs, 'Maya', 'Rohan', 'auto', 'all', { pagal: 'banter' });
  assert.equal(skel.psychStats.languageProfile.code, 'hinglish');
  assert.doesNotMatch(skel.days[0].tone_tag, /friction|tension/i);
  assert.equal(skel.meta.phraseOverrides.pagal, 'banter');
});
