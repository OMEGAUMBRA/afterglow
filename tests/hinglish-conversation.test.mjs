import test from 'node:test';
import assert from 'node:assert/strict';
import { conversationTopics, summarizeConversationTopics, describeContribution } from '../src/conversation-semantics.js';
import { detectChatMode } from '../src/psych-engine.js';
import { isMetaNoiseText } from '../src/daily-scenes.js';

const m = (sender, text, date = '2026-01-01') => ({ sender, text, date, time: '10:00' });

test('Hinglish turns identify actions and subjects without promoting auxiliary verbs', () => {
  assert.match(describeContribution(m('Mummy', 'morning me 10 baje k aaspas code bhej dena')), /asked for code around 10/);
  assert.match(describeContribution(m('Mummy', 'acche se exam dena')), /wished.*exam/);
  assert.match(describeContribution(m('Mummy', 'khana khaya?')), /asked whether.*eaten/);
  assert.deepEqual(conversationTopics('ok bhej denge'), []);
  const themes = summarizeConversationTopics([
    m('Mummy', 'kal exam hai'), m('Me', 'exam ke liye padhai kar raha hu'),
    m('Mummy', 'acche se exam dena', '2026-01-02'),
    m('Me', 'Liked a message', '2026-01-02'),
    m('Mummy', 'Mummy has invited you to join a Blend', '2026-01-02')
  ]);
  assert.ok(themes.some(t => t.label === 'exams and study' && t.dayCount === 2));
  assert.ok(themes.every(t => !/dena|bhej|blend/i.test(t.label)));
});

test('platform reactions and invitations do not contribute themes', () => {
  for (const text of ['Liked a message', 'Asha liked a message', 'Asha has invited you to join a Blend', 'Spotify Blend invite']) {
    assert.deepEqual(conversationTopics(text), []);
  }
  assert.equal(isMetaNoiseText('Asha liked a message'), true);
});

test('family names and casual affection do not establish romance', () => {
  const turns = [
    m('Me', 'love you'), m('Mummy', 'love you beta'),
    m('Me', 'miss you'), m('Mummy', 'take care beta')
  ];
  assert.equal(detectChatMode(turns, 'Me', 'Mummy'), 'family');
  const friends = [m('Me', 'love you bro'), m('Aman', 'miss you bro'), m('Me', 'haha bro'), m('Aman', 'love you bro')];
  assert.equal(detectChatMode(friends, 'Me', 'Aman'), 'friends');
});
