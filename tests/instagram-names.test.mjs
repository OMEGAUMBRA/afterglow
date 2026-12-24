import test from 'node:test';
import assert from 'node:assert/strict';
import { recoverInstagramNames } from '../src/instagram-names.js';
import { parseInstagramJson, buildSkeleton } from '../src/parser.js';

const msg = (sender, text) => ({ sender, text });
const base = [
  msg('Alex', 'Hey Sana, how was class?'),
  msg('Instagram User', 'It was good!'),
  msg('Alex', 'Sana, did you get home?'),
  msg('Instagram User', 'Just got in.')
];

test('repeated direct address restores a single missing name and preserves exported sender', () => {
  const { messages, suggestions } = recoverInstagramNames(base);
  assert.deepEqual(suggestions, [{ original: 'Instagram User', name: 'Sana', reason: 'repeated direct address', evidenceCount: 2 }]);
  assert.equal(messages[1].sender, 'Sana');
  assert.equal(messages[1].originalSender, 'Instagram User');
  assert.equal(messages[1].nameRecoveryReason, 'repeated direct address');
  assert.equal(messages[0], base[0]);
  assert.equal(base[1].sender, 'Instagram User');
});

test('self introduction and participant metadata are recognized', () => {
  const self = recoverInstagramNames([msg('Alex', 'Hello'), msg('Instagram User', 'My name is Sana.')]);
  assert.equal(self.messages[1].sender, 'Sana');
  const meta = recoverInstagramNames([msg('Alex', 'Hello'), msg('Instagram User', 'Hi')], [
    { participants: [{ name: 'Alex' }, { name: 'Sana Khan' }] }
  ]);
  assert.equal(meta.messages[1].sender, 'Sana Khan');
  assert.equal(meta.suggestions[0].reason, 'export participant list');
});

test('ambiguous, generic, isolated and group evidence remains unchanged', () => {
  for (const messages of [
    [msg('Alex', 'Hey Sana!'), msg('Instagram User', 'Hello')],
    [msg('Alex', 'Hey Bro!'), msg('Instagram User', 'Hello'), msg('Alex', 'Bro, what happened?')],
    [msg('Alex', 'Hey Sana!'), msg('Instagram User', 'Hello'), msg('Alex', 'Hey Riya!')],
    [msg('Alex', 'Hey Sana!'), msg('Instagram User', 'Hello'), msg('Riya', 'Hey')],
    [msg('Alex', 'Hey Sana!'), msg('Instagram User 1', 'Hello'), msg('Instagram User 2', 'Hey')]
  ]) {
    assert.deepEqual(recoverInstagramNames(messages).messages, messages);
    assert.equal(recoverInstagramNames(messages).suggestions.length, 0);
  }
});

test('Instagram parser uses evidence across export pages', () => {
  const page = (rows, participants = []) => ({
    participants,
    messages: rows.map(([sender_name, content], i) => ({ sender_name, content, timestamp_ms: 1700000000000 + i * 1000 }))
  });
  const parsed = parseInstagramJson([
    page([['Alex', 'Hey Sana!'], ['Instagram User', 'Hi']]),
    page([['Alex', 'Sana, how are you?'], ['Instagram User', 'Good']])
  ]);
  assert.ok(parsed.some(m => m.sender === 'Sana' && m.originalSender === 'Instagram User'));
});

test('recovers lowercase/Hinglish direct address and dominant partner over stray mention', () => {
  const hinglish = [
    msg('Ghost', 'oye riya sun'),
    msg('Instagram User', 'haan बोलो'),
    msg('Ghost', 'riya yaar kal chalte hain'),
    msg('Instagram User', 'thik hai'),
    msg('Ghost', 'good night riya'),
    msg('Ghost', 'riya?'),
    msg('Ghost', 'hey priya told me about the notes'),
  ];
  const { messages, suggestions } = recoverInstagramNames(hinglish);
  assert.equal(suggestions.length, 1);
  assert.equal(suggestions[0].name, 'Riya');
  assert.equal(messages[1].sender, 'Riya');
  assert.equal(messages[1].originalSender, 'Instagram User');
});

test('ignores filler starters and pet names so real name wins in long romantic chats', () => {
  const longChat = [
    ...Array.from({ length: 12 }, () => msg('GHOST', 'Yeah, I know right')),
    ...Array.from({ length: 8 }, () => msg('GHOST', 'No, not really')),
    ...Array.from({ length: 6 }, () => msg('GHOST', 'Oh, wait really?')),
    ...Array.from({ length: 5 }, () => msg('GHOST', 'Babu, eat something')),
    ...Array.from({ length: 5 }, () => msg('GHOST', 'Shona, sleep now')),
    ...Array.from({ length: 4 }, () => msg('GHOST', 'Hmm, okay')),
    msg('Instagram user', 'haha stop'),
    msg('GHOST', 'I love you, Ananya'),
    msg('GHOST', 'Goodnight Ananya'),
    msg('GHOST', 'Ananyaaa?'),
    msg('GHOST', 'Sleep well, Ananya'),
  ];
  const { suggestions, messages } = recoverInstagramNames(longChat);
  assert.equal(suggestions.length, 1);
  assert.equal(suggestions[0].name, 'Ananya');
  assert.ok(messages.some((m) => m.sender === 'Ananya' && m.originalSender === 'Instagram user'));
});

test('recovers name from Q&A exchange, system notices, thread title, and guards self-intro false positives', () => {
  const qa = recoverInstagramNames([
    msg('GHOST', "hey what's your name?"),
    msg('Instagram user', "it's Meera"),
    msg('GHOST', 'nice to meet you'),
  ]);
  assert.equal(qa.suggestions[0]?.name, 'Meera');
  assert.equal(qa.suggestions[0]?.reason, 'name question reply');

  const notice = recoverInstagramNames([
    msg('GHOST', 'hii'),
    msg('Instagram user', 'Sana sent an attachment.'),
  ]);
  assert.equal(notice.suggestions[0]?.name, 'Sana');
  assert.equal(notice.suggestions[0]?.reason, 'Instagram system notice');

  const title = recoverInstagramNames(
    [msg('GHOST', 'hi'), msg('Instagram user', 'hello')],
    [{ title: 'Kavya', participants: [{ name: 'GHOST' }, { name: 'Instagram user' }] }],
  );
  assert.equal(title.suggestions[0]?.name, 'Kavya');
  assert.equal(title.suggestions[0]?.reason, 'export thread title');

  const noFalse = recoverInstagramNames([
    msg('GHOST', 'talk soon'),
    msg('Instagram user', 'call me later'),
    msg('Instagram user', 'this is crazy'),
  ]);
  assert.equal(noFalse.suggestions.length, 0);
});

test('buildSkeleton replaces Instagram user automatically when chat text identifies the person', () => {
  const msgs = [
    { date: '2026-08-01', hour: 23, time: '23:10', sender: 'GHOST', text: 'Goodnight Ananya' },
    { date: '2026-08-01', hour: 23, time: '23:11', sender: 'Instagram user', text: 'goodnight!' },
    { date: '2026-08-02', hour: 9, time: '09:00', sender: 'GHOST', text: 'Good morning Ananya' },
    { date: '2026-08-02', hour: 9, time: '09:02', sender: 'Instagram user', text: 'morning :)' },
  ];
  const skel = buildSkeleton(msgs, 'GHOST', 'Instagram user');
  assert.equal(skel.meta.youName, 'GHOST');
  assert.equal(skel.meta.partnerName, 'Ananya');
  assert.ok(skel.story.speakers.some((s) => s.name === 'Ananya'));
});

test('red-team regression guards: im <adj>, capitalized suffixes, emojis, 2-letter names, 3rd person, mixed-case & Meta AI', () => {
  // 1. Bare "im <adj>" and capitalized suffix words must NOT become names.
  for (const text of ['im honest', 'im shy', 'im insane', 'im single', 'im indian', 'im broke']) {
    assert.equal(recoverInstagramNames([msg('GHOST', 'hi'), msg('Instagram user', text)]).suggestions.length, 0, text);
  }
  for (const word of ['Honestly!', 'Obsessed!', 'Confused!', 'Crying!', 'Waiting!']) {
    const msgs = [msg('GHOST', word), msg('GHOST', word), msg('GHOST', word), msg('Instagram user', 'ok')];
    assert.equal(recoverInstagramNames(msgs).suggestions.length, 0, word);
  }

  // 2. 3rd-person mentions must not be treated as direct address.
  assert.equal(
    recoverInstagramNames([
      msg('GHOST', 'hey priya is coming'),
      msg('GHOST', 'bye priya went home'),
      msg('Instagram user', 'nice'),
    ]).suggestions.length,
    0,
  );

  // 3. Emoji variation selector (❤️) and skin tone modifier (👋🏽) standalone calls work.
  assert.equal(
    recoverInstagramNames([
      msg('GHOST', 'Ananya ❤️'),
      msg('GHOST', 'Ananya ❤️'),
      msg('GHOST', 'Ananya 👋🏽'),
      msg('Instagram user', 'haan?'),
    ]).suggestions[0]?.name,
    'Ananya',
  );

  // 4. Quoted nickname, "name is ...", and capitalized 2-letter names work.
  assert.equal(
    recoverInstagramNames([msg('GHOST', 'hi'), msg('Instagram user', 'call me "Riya"')]).suggestions[0]?.name,
    'Riya',
  );
  assert.equal(
    recoverInstagramNames([msg('GHOST', 'what is your name?'), msg('Instagram user', 'name is ananya')]).suggestions[0]?.name,
    'Ananya',
  );
  assert.equal(
    recoverInstagramNames([msg('GHOST', 'hey Om'), msg('GHOST', 'goodnight Om'), msg('Instagram user', 'gn')]).suggestions[0]?.name,
    'Om',
  );

  // 5. Mixed-case placeholder, zero-width char, and stray Meta AI sender still recover.
  const messy = recoverInstagramNames([
    msg('GHOST', 'Goodnight Ananya'),
    msg('Instagram\u200b user', 'gn!'),
    msg('GHOST', 'Good morning Ananya'),
    msg('Instagram User', 'gm'),
    msg('Meta AI', 'Here is a summary'),
  ]);
  assert.equal(messy.suggestions[0]?.name, 'Ananya');
  assert.equal(messy.messages[1].sender, 'Ananya');
  assert.equal(messy.messages[3].sender, 'Ananya');
  assert.equal(messy.messages[4].sender, 'Meta AI');
});
