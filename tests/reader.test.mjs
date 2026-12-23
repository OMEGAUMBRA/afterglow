import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseWhatsAppText, buildSkeleton, reanalyzeSkeleton } from '../src/parser.js';
import { buildChatQuiz, computeSignatureWords, canonicalizeToken, detectChatMode } from '../src/psych-engine.js';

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
  assert.match(skel.days[0].reading, /\b(?:texts|messages|peak window|started at|kicked off)\b/i);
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
  assert.ok(quiz.questions.length >= 3);
  assert.ok(quiz.questions.every((q) => q.options.includes(q.answer)));
  assert.ok(quiz.questions.every((q) => new Set(q.options).size === q.options.length));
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

test('v114 quiz & dedup: sample_chat.txt avoids duplicate moments/quotes and builds >= 7 fair distinct quiz questions', () => {
  const txt = fs.readFileSync(new URL('../sample_chat.txt', import.meta.url), 'utf8');
  const msgs = parseWhatsAppText(txt);
  const skel = buildSkeleton(msgs, 'Jamie', 'Alex');

  // Verify moments are deduplicated by normalized primary message text within each day
  for (const d of skel.days) {
    const primaryNorms = d.moments.map((line) =>
      line
        .replace(/^\[\d{1,2}:\d{2}\]\s*[^:]+:\s*/, '')
        .split(/\s*\/\s*[A-Z][A-Z0-9 _'-]*:\s*/)[0]
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim()
    );
    assert.equal(new Set(primaryNorms).size, primaryNorms.length, `Duplicate moment found on ${d.date}`);
  }

  // Verify no duplicate quoted line appears inside a day's you_text + partner_text + reading
  for (const d of skel.days) {
    const combined = `${d.you_text} ${d.partner_text} ${d.reading}`;
    const quotes = [...combined.matchAll(/'([^']{10,})'/g)].map((m) => m[1].toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim());
    assert.equal(new Set(quotes).size, quotes.length, `Duplicate quote in narrative on ${d.date}: ${quotes.join(' | ')}`);
  }

  // Book page anchor present for >= 250 words
  assert.match(skel.arc.summary, /book pages?/i);
  assert.ok(skel.arc.metrics.approxBookPages >= 1);

  const quiz = buildChatQuiz(skel.days, skel.story, skel.psychStats, 'Jamie', 'Alex', skel.meta.mode, msgs);
  assert.ok(quiz.questions.length >= 7, `Expected >= 7 quiz questions, got ${quiz.questions.length}`);
  const ids = quiz.questions.map((q) => q.id);
  assert.equal(new Set(ids).size, ids.length, 'Quiz question IDs must be unique');
  for (const q of quiz.questions) {
    assert.ok(q.options.includes(q.answer), `Answer missing from options for ${q.id}`);
    assert.equal(new Set(q.options).size, q.options.length, `Duplicate options in ${q.id}`);
  }
  // Must not include ambiguous who-said fallback when every quote is shared by both speakers
  assert.ok(!ids.includes('q-who-said'));
});

test('v114 Hinglish canonicalizer, signature words, and full 9-10 question quiz on rich chat', () => {
  assert.equal(canonicalizeToken('nhi'), 'nahi');
  assert.equal(canonicalizeToken('bht'), 'bahut');
  assert.equal(canonicalizeToken('bohot'), 'bahut');
  assert.equal(canonicalizeToken('acchaaa'), 'accha');
  assert.equal(canonicalizeToken('plz'), 'please');

  const lines = [
    '[01/05/26, 23:10:00] Kabir: literally cannot wait for the monsoon roadtrip tomorrow! 😂😂',
    '[01/05/26, 23:11:00] Kabir: roadtrip roadtrip playlists are already ready 😂',
    '[01/05/26, 23:12:00] Kabir: seriously packing snacks for the roadtrip rn 🔥',
    '[01/05/26, 23:15:00] Mira: wait check the hotel booking confirmation before leaving 😭',
    '[01/05/26, 23:17:00] Mira: hotel guys said breakfast starts early too ✨',
    '[02/05/26, 00:40:00] Kabir: roadtrip music is elite no debate 😂',
    '[02/05/26, 00:42:00] Kabir: also bringing film camera for the roadtrip',
    '[02/05/26, 00:45:00] Mira: love that idea, hotel terrace has sunset views 🥹',
    '[02/05/26, 00:46:00] Mira: did you confirm the hotel parking pass? 😭',
    '[02/05/26, 00:47:00] Mira: also hotel check-in closes at 11pm just checking',
    '[02/05/26, 00:48:00] Mira: hotel front desk sent the voucher link too',
    '[02/05/26, 00:49:00] Mira: hotel pool is open till 9pm hotel lobby looks neat',
    '[02/05/26, 14:20:00] Kabir: confirmed! roadtrip starts at 6am sharp 😂',
    '[02/05/26, 14:25:00] Mira: perfect, sleep early tonight promise? 🥹',
    '[03/05/26, 01:10:00] Mira: best weekend ever, still thinking about that sunset view',
  ];
  const msgs = parseWhatsAppText(lines.join('\n'), 'DMY');
  const sig = computeSignatureWords(msgs, 'Kabir', 'Mira');
  assert.ok(sig.all.some((w) => w.word === 'roadtrip' && w.leader === 'Kabir'));
  assert.ok(sig.all.some((w) => w.word === 'hotel' && w.leader === 'Mira'));

  const skel = buildSkeleton(msgs, 'Kabir', 'Mira');
  const quiz = buildChatQuiz(skel.days, skel.story, skel.psychStats, 'Kabir', 'Mira', skel.meta.mode, msgs);
  assert.ok(quiz.questions.length >= 8, `Expected >= 8 rich quiz questions, got ${quiz.questions.length}`);
  assert.ok(quiz.questions.every((q) => q.options.includes(q.answer)));
  assert.ok(quiz.questions.every((q) => new Set(q.options).size === q.options.length));
  // Ensure no [HH:MM] WHO: prefix leaks into prompts
  assert.ok(quiz.questions.every((q) => !/^\[\d{2}:\d{2}\]/.test(q.prompt)));
});

test('detectChatMode & buildVerdict classify family, work, romantic, friends, and solo accurately', () => {
  const checkVerdictShape = (v, expectedCategory) => {
    assert.ok(v?.id, 'verdict.id required');
    assert.ok(v?.title, 'verdict.title required');
    assert.equal(v?.category, expectedCategory);
    assert.ok(v?.emoji, 'verdict.emoji required');
    assert.ok(['bubblegum', 'anime', 'cafe'].includes(v?.themeId));
    assert.ok(v?.themeLabel, 'verdict.themeLabel required');
    assert.ok(v?.tagline, 'verdict.tagline required');
    assert.equal(v?.traits?.length, 3, `expected 3 traits for ${v?.id}`);
    assert.ok(Array.isArray(v?.evidence) && v.evidence.length >= 1);
    assert.ok(v?.caveat, 'verdict.caveat required');
  };

  // 1. Mother–son Hinglish chat saved as "Mummy" (must NEVER be romantic even with "love you" / "miss you")
  const mummyTxt = [
    '[01/05/26, 09:00:00] Mummy: beta khana khaya kya aaj?',
    '[01/05/26, 09:05:00] Yash: haan mummy kha liya, love you',
    '[01/05/26, 13:30:00] Mummy: dawai time pe le lena aur ghar pahunch kar call karna',
    '[01/05/26, 14:00:00] Yash: miss you mummy, fees submit ho gayi',
    '[02/05/26, 21:00:00] Mummy: dinner ready hai, beta jaldi ghar aa jao',
    '[02/05/26, 21:04:00] Yash: pahunch gaya mummy, sab thik hai',
    '[03/05/26, 22:30:00] Mummy: so jao beta ab late ho gaya',
    '[03/05/26, 22:32:00] Yash: good night mummy',
  ].join('\n');
  const mummyMsgs = parseWhatsAppText(mummyTxt, 'DMY');
  assert.equal(detectChatMode(mummyMsgs, 'Yash', 'Mummy'), 'family');
  const mummySkel = buildSkeleton(mummyMsgs, 'Yash', 'Mummy');
  assert.equal(mummySkel.meta.mode, 'family');
  checkVerdictShape(mummySkel.verdict, 'family');
  assert.equal(mummySkel.verdict.id, 'home-base');
  assert.doesNotMatch(mummySkel.verdict.title, /married|soft-launch|goodnight ritual/i);
  assert.doesNotMatch(mummySkel.days[0].you_text, /leaning into affection/i);

  // 1b. Food/care-heavy family chat -> khana-hotline
  const khanaTxt = [
    '[01/05/26, 09:00:00] Mom: did you eat breakfast today?',
    '[01/05/26, 09:02:00] Yash: yes mom had chai and toast',
    '[01/05/26, 13:30:00] Mom: khana khaya? lunch time ho gaya',
    '[01/05/26, 13:35:00] Yash: haan kha liya, dawai bhi le li',
    '[01/05/26, 20:00:00] Mom: dinner ready hai, eat well',
  ].join('\n');
  const khanaMsgs = parseWhatsAppText(khanaTxt, 'DMY');
  const khanaSkel = buildSkeleton(khanaMsgs, 'Yash', 'Mom');
  assert.equal(khanaSkel.meta.mode, 'family');
  checkVerdictShape(khanaSkel.verdict, 'family');
  assert.equal(khanaSkel.verdict.id, 'khana-hotline');

  // 2. Parent saved under real first name with Hinglish family cues (still family, never romantic)
  const parentFirstNameTxt = [
    '[01/05/26, 10:00:00] Sunita: beta khana khaya?',
    '[01/05/26, 10:02:00] Yash: haan kha liya, love you',
    '[01/05/26, 18:00:00] Sunita: ghar pahunch gaye kya? dawai le lena',
    '[01/05/26, 18:05:00] Yash: haan pahunch gaya, paise aa gaye',
    '[02/05/26, 20:00:00] Sunita: so jao jaldi beta, kal subah uthna hai',
    '[02/05/26, 20:03:00] Yash: theek hai, miss you',
  ].join('\n');
  const parentMsgs = parseWhatsAppText(parentFirstNameTxt, 'DMY');
  assert.equal(detectChatMode(parentMsgs, 'Yash', 'Sunita'), 'family');

  // 3. College / study chat -> work mode and study verdict
  const studyTxt = [
    '[01/05/26, 22:00:00] Ankit: bhai assignment submission deadline tomorrow hai',
    '[01/05/26, 22:02:00] Yash: haan pdf notes bhej de syllabus ke',
    '[01/05/26, 22:05:00] Ankit: repo mein commit kar diya, ek bug fix karna hai https://github.com/team/lab',
    '[02/05/26, 01:15:00] Yash: viva aur exam ki padhai chal rahi hai abhi',
    '[02/05/26, 01:18:00] Ankit: lecture ppt bhi check kar lena lab attendance ke liye',
    '[02/05/26, 01:20:00] Yash: deploy done, project submission ready',
  ].join('\n');
  const studyMsgs = parseWhatsAppText(studyTxt, 'DMY');
  assert.equal(detectChatMode(studyMsgs, 'Yash', 'Ankit'), 'work');
  const studySkel = buildSkeleton(studyMsgs, 'Yash', 'Ankit');
  assert.equal(studySkel.meta.mode, 'work');
  checkVerdictShape(studySkel.verdict, 'work');
  assert.ok(['exam-warriors', 'build-duo', 'notes-network'].includes(studySkel.verdict.id));

  // 4. Genuine romantic chat -> romantic mode and romantic verdict
  const romTxt = [
    '[01/05/26, 08:30:00] Maya: good morning baby, miss you already',
    '[01/05/26, 08:32:00] Rohan: good morning jaan, love you so much',
    '[01/05/26, 23:45:00] Maya: can we do date night this weekend pookie?',
    '[01/05/26, 23:46:00] Rohan: yes my love, goodnight sweetheart',
    '[02/05/26, 09:00:00] Maya: ily, cuddle later?',
    '[02/05/26, 09:02:00] Rohan: love u too, happy anniversary month',
  ].join('\n');
  const romMsgs = parseWhatsAppText(romTxt, 'DMY');
  assert.equal(detectChatMode(romMsgs, 'Maya', 'Rohan'), 'romantic');
  const romSkel = buildSkeleton(romMsgs, 'Maya', 'Rohan');
  assert.equal(romSkel.meta.mode, 'romantic');
  checkVerdictShape(romSkel.verdict, 'romantic');
  assert.ok(['should-get-married', 'goodnight-ritual', 'soft-launch', 'old-married'].includes(romSkel.verdict.id));

  // 5. Friends banter chat (generic "love this song" and "cute cat" must NOT trigger romantic!)
  const friendsTxt = [
    '[01/05/26, 16:00:00] Kabir: dude I love this song so much haha 😂',
    '[01/05/26, 16:02:00] Dev: lmao saw a cute cat outside the cafe',
    '[01/05/26, 16:04:00] Kabir: bro weekend trip plan confirm kar de',
    '[01/05/26, 16:05:00] Dev: haha yes saturday meetup at 5pm',
    '[02/05/26, 18:10:00] Kabir: lmao that reel was hilarious 😂',
    '[02/05/26, 18:12:00] Dev: fr peak comedy bro',
  ].join('\n');
  const friendsMsgs = parseWhatsAppText(friendsTxt, 'DMY');
  assert.equal(detectChatMode(friendsMsgs, 'Kabir', 'Dev'), 'friends');
  const friendsSkel = buildSkeleton(friendsMsgs, 'Kabir', 'Dev');
  assert.equal(friendsSkel.meta.mode, 'friends');
  checkVerdictShape(friendsSkel.verdict, 'friends');

  // 6. Solo chat -> solo mode and solo-vault verdict
  const soloTxt = [
    '[01/05/26, 11:00:00] Yash: buy groceries and check bank statement',
    '[01/05/26, 14:20:00] Yash: save this article https://example.com/read-later',
    '[02/05/26, 02:10:00] Yash: late night app idea reminder',
  ].join('\n');
  const soloMsgs = parseWhatsAppText(soloTxt, 'DMY');
  assert.equal(detectChatMode(soloMsgs, 'Yash', 'Partner'), 'solo');
  const soloSkel = buildSkeleton(soloMsgs, 'Yash', 'Partner');
  assert.equal(soloSkel.meta.mode, 'solo');
  checkVerdictShape(soloSkel.verdict, 'solo');
  assert.equal(soloSkel.verdict.id, 'solo-vault');
});

test('v119 Hinglish Mummy chat never triggers romantic, heals stale verdicts, builds unique daily titles & 6-matrix patterns', async () => {
  const { buildVerdict, VERDICT_VERSION } = await import('../src/psych-engine.js');
  // 1. Exact Hinglish quotes from user's Mummy screenshot (including ❤️, "love you beta", UPI, scolding)
  const mummyTxt = [
    '[11/11/26, 01:46:00] Yashvardhan Aryan: Very very late u is up',
    '[11/11/26, 01:47:00] Mummy: haan neend nhi aa rahi thi, so jaao ab ❤️',
    '[11/11/26, 01:48:00] Yashvardhan Aryan: ok love you ❤️',
    '[24/11/26, 18:33:00] Mummy: bhot tumhara laskshan thik nhi hai ❤️',
    '[24/11/26, 18:34:00] Yashvardhan Aryan: arre haha sorry mummy',
    '[24/11/26, 18:35:00] Mummy: time pe khana khaya karo aur dawai le lena',
    '[01/12/26, 10:00:00] Yashvardhan Aryan: kal exam hai padhai chal rahi hai',
    '[01/12/26, 10:02:00] Mummy: all the best beta ❤️ tension mat lo',
    '[03/12/26, 10:01:00] Yashvardhan Aryan: Upi code?',
    '[03/12/26, 10:02:00] Mummy: shayad 13 hi bhej paaye',
    '[03/12/26, 10:04:00] Yashvardhan Aryan: ok thanks mil gaya paise',
    '[05/12/26, 19:10:00] Mummy: ghar kab aaoge? train ticket book hua?',
    '[05/12/26, 19:12:00] Yashvardhan Aryan: saturday nikalunga station se call karunga',
    '[07/12/26, 12:15:00] Mummy: upi bill recharge kar diya hai check kar lo',
    '[07/12/26, 12:17:00] Yashvardhan Aryan: haan mil gaya shukriya',
  ].join('\n');
  const msgs = parseWhatsAppText(mummyTxt, 'DMY');
  assert.equal(detectChatMode(msgs, 'Yashvardhan Aryan', 'Mummy'), 'family');
  const skel = buildSkeleton(msgs, 'Yashvardhan Aryan', 'Mummy');
  assert.equal(skel.meta.mode, 'family');
  assert.equal(skel.verdict.category, 'family');
  assert.equal(skel.verdict.version, VERDICT_VERSION);
  assert.notEqual(skel.verdict.category, 'romantic');

  // 2. Defensive guard: even if a stale pre-v115 skeleton passes mode='romantic' for Mummy, buildVerdict overrides to family!
  const healed = buildVerdict(skel.days, msgs, skel.psychStats, 'Yashvardhan Aryan', 'Mummy', 'romantic', 0, 0);
  assert.equal(healed.category, 'family');
  assert.equal(healed.version, VERDICT_VERSION);

  // 3. Emoji-only ❤️ chat with real-name contact must NEVER flip to romantic
  const heartOnly = [
    '[01/05/26, 10:00:00] Priya: happy birthday ❤️❤️',
    '[01/05/26, 10:02:00] Yash: thank you so much ❤️',
    '[02/05/26, 11:00:00] Priya: nice photo ❤️',
    '[02/05/26, 11:02:00] Yash: thanks ❤️',
  ].join('\n');
  assert.equal(detectChatMode(parseWhatsAppText(heartOnly, 'DMY'), 'Yash', 'Priya'), 'friends');

  // 4. Every day gets a unique tone_tag & Hinglish UPI day mentions UPI/payment
  const titles = skel.days.map((d) => d.tone_tag);
  for (let i = 1; i < titles.length; i++) {
    assert.notEqual(titles[i], titles[i - 1], `Adjacent days repeated title: ${titles[i]}`);
  }
  const upiDay = skel.days.find((d) => d.date === '2026-12-03');
  assert.ok(upiDay && /upi|payment|transfer|money/i.test(`${upiDay.tone_tag} ${upiDay.reading}`), `Expected UPI gloss on 2026-12-03, got: ${upiDay?.tone_tag} | ${upiDay?.reading}`);

  // 5. All 6 matrices present & within valid bounds (0-100) + cross-day money cluster detected
  for (const d of skel.days) {
    assert.ok(d.matrices);
    for (const k of ['volume', 'warmth', 'balance', 'playfulness', 'nightOwl']) {
      if (d.matrices[k] !== null) assert.ok(d.matrices[k] >= 0 && d.matrices[k] <= 100, `${k}=${d.matrices[k]}`);
    }
    assert.ok(d.score >= 1 && d.score <= 10);
  }
  assert.ok(Array.isArray(skel.crossDayPatterns));
  assert.ok(skel.crossDayPatterns.some((p) => p.id === 'money-logistics'), 'Expected money-logistics cross-day pattern');
});

test('v120 quiz skips boring date/auto-reply trivia and asks fun dynamic & streak questions', async () => {
  const { buildChatQuiz } = await import('../src/psych-engine.js');
  const txt = [
    "[03/11/26, 13:27:00] Yashvardhan Aryan: Can't talk now. Call me later?",
    '[03/11/26, 13:30:00] Mummy: haan beta khana khaya?',
    '[04/11/26, 18:10:00] Yashvardhan Aryan: bhai 1',
    '[04/11/26, 18:10:00] Yashvardhan Aryan: bhai 2',
    '[04/11/26, 18:10:00] Yashvardhan Aryan: bhai 3',
    '[04/11/26, 18:10:00] Yashvardhan Aryan: bhai 4',
    '[04/11/26, 18:10:00] Yashvardhan Aryan: bhai 5',
    '[04/11/26, 18:10:00] Yashvardhan Aryan: bhai 6',
    '[04/11/26, 18:12:00] Mummy: bhot tumhara laskshan thik nhi hai haha 😂',
    '[05/11/26, 12:00:00] Mummy: khana khaya? dawai le li?',
    '[05/11/26, 12:05:00] Yashvardhan Aryan: haan mummy khaya',
    '[06/11/26, 19:00:00] Mummy: ghar kab aaoge? so jaao time pe',
  ].join('\n');
  const msgs = parseWhatsAppText(txt, 'DMY');
  const skel = buildSkeleton(msgs, 'Yashvardhan Aryan', 'Mummy');
  const quiz = buildChatQuiz(skel.days, skel.story, skel.psychStats, 'Yashvardhan Aryan', 'Mummy', 'family', msgs);
  assert.ok(quiz.questions.length >= 4);
  assert.ok(!quiz.questions.some((q) => /broke the ice on/i.test(q.prompt)), 'Should not ask boring date-based first-message trivia');
  assert.ok(!quiz.questions.some((q) => /can't talk now/i.test(q.prompt)), 'Should skip auto-reply text in quote trivia');
  assert.ok(quiz.questions.some((q) => q.id === 'q-longest-streak'), 'Expected fun longest-streak record question');
});
