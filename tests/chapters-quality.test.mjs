import test from 'node:test';
import assert from 'node:assert/strict';
import { buildConversationChapters, CHAPTERS_VERSION } from '../src/conversation-chapters.js';

const message = (date, sender, text, time = '12:00') => ({ date, sender, text, time });

test('recurring threads carry dated, verbatim evidence and nearby turns', () => {
  const messages = [
    message('2026-01-01', 'A', 'Kal chai pe milte hain'),
    message('2026-01-01', 'B', 'The station stall works'),
    message('2026-01-02', 'A', 'Kal chai pe milte hain'),
    message('2026-01-02', 'B', 'After the lecture at four'),
    message('2026-01-03', 'B', 'Kal chai pe milte hain'),
    message('2026-01-03', 'A', 'I will bring the cups')
  ];
  const chapters = buildConversationChapters(messages);
  assert.ok(CHAPTERS_VERSION > 0);
  assert.ok(chapters.length > 0 && chapters.length <= 4);
  const food = chapters.find(c => c.id === 'food');
  assert.equal(food.dayCount, 3);
  assert.equal(food.count, 3);
  assert.equal(food.speakerCount, 2);
  assert.equal(food.examples.length, 3);
  for (const c of chapters) for (const ex of c.examples) {
    assert.ok(messages.some(m => m.date === ex.message.date && m.text === ex.message.text && m.sender === ex.message.sender));
    if (ex.next) {
      assert.equal(ex.next.date, ex.message.date);
      assert.notEqual(ex.next.sender, ex.message.sender);
      assert.ok(messages.some(m => m.date === ex.next.date && m.text === ex.next.text));
    }
  }
});

test('short chats and generic greetings do not create invented recurring threads', () => {
  assert.deepEqual(buildConversationChapters([]), []);
  const messages = [
    message('2026-01-01', 'A', 'Good morning'),
    message('2026-01-02', 'B', 'Good morning'),
    message('2026-01-03', 'A', 'Good morning'),
    message('2026-01-04', 'B', 'Good morning')
  ];
  assert.deepEqual(buildConversationChapters(messages), []);
});

test('a message on another day is never presented as the next turn', () => {
  const chapters = buildConversationChapters([
    message('2026-01-01', 'A', 'The exam is tomorrow'),
    message('2026-01-02', 'B', 'The exam is over'),
    message('2026-01-03', 'A', 'The exam went well')
  ]);
  const study = chapters.find(c => c.id === 'study');
  assert.ok(study);
  assert.ok(study.examples.every(ex => ex.next === null));
});
