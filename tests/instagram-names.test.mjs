import test from 'node:test';
import assert from 'node:assert/strict';
import { recoverInstagramNames } from '../src/instagram-names.js';
import { parseInstagramJson } from '../src/parser.js';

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
