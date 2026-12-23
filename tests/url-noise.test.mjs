import test from 'node:test';
import assert from 'node:assert/strict';
import { stripUrls, isLinkOnlyText } from '../src/url-utils.js';
import { buildSkeleton } from '../src/parser.js';
import { extractChatTopics } from '../src/reader.js';
import { buildDailyScenes } from '../src/daily-scenes.js';
import { STOP_WORDS } from '../src/psych-engine.js';

test('stripUrls removes full URLs and bare social/YouTube links cleanly', () => {
  assert.equal(stripUrls('check https://www.youtube.com/watch?v=dQw4w9WgXcQ&si=abc nice'), 'check nice');
  assert.equal(stripUrls('youtu.be/xyz123'), '');
  assert.equal(stripUrls('instagram.com/reel/abc999/'), '');
  assert.equal(isLinkOnlyText('https://youtu.be/dQw4w9WgXcQ'), true);
  assert.equal(isLinkOnlyText('watch this https://youtube.com/watch?v=abc'), true);
  assert.equal(isLinkOnlyText('we should plan the Goa trip this weekend!'), false);
});

test('URLs and YouTube/Spotify links do not become top topics, scenes, or daily moments', () => {
  const msgs = [
    { date: '2026-12-01', hour: 20, time: '20:01', sender: 'Ghost', text: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PL1234567890&index=1', mediaFile: null, mediaKind: null, isMediaOnly: false },
    { date: '2026-12-01', hour: 20, time: '20:02', sender: 'Riya', text: 'youtu.be/abcd1234', mediaFile: null, mediaKind: null, isMediaOnly: false },
    { date: '2026-12-01', hour: 20, time: '20:03', sender: 'Ghost', text: 'https://open.spotify.com/track/1234567890?si=xyz', mediaFile: null, mediaKind: null, isMediaOnly: false },
    { date: '2026-12-01', hour: 20, time: '20:04', sender: 'Riya', text: 'Also we should definitely plan coffee tomorrow after college!', mediaFile: null, mediaKind: null, isMediaOnly: false },
    { date: '2026-12-01', hour: 20, time: '20:05', sender: 'Ghost', text: 'Yes! Coffee at the usual cafe sounds awesome, let us meet at 5.', mediaFile: null, mediaKind: null, isMediaOnly: false },
  ];
  const topics = extractChatTopics(msgs, 6);
  const topicWords = [...topics.topWords, ...topics.bigrams].map((t) => String(t.word || '').toLowerCase());
  assert.ok(!topicWords.some((w) => /youtube|youtu|spotify|https|watch/.test(w)), `Unexpected link topic in: ${topicWords.join(', ')}`);

  const skel = buildSkeleton(msgs, 'Ghost', 'Riya', 'friends');
  const moments = skel.days[0].moments || [];
  assert.ok(moments.length > 0);
  assert.ok(!moments.some((m) => /youtube\.com|youtu\.be|spotify\.com/i.test(m)), `URL leaked into moments: ${moments.join(' | ')}`);

  const scenes = buildDailyScenes(msgs);
  const sceneText = JSON.stringify(scenes);
  assert.ok(!/youtube|youtu\.be|spotify/i.test(sceneText), `URL leaked into scenes: ${sceneText}`);

  for (const noisy of ['youtube', 'youtu', 'spotify', 'tiktok', 'watch', 'shorts', 'link', 'url']) {
    assert.ok(STOP_WORDS.has(noisy), `Missing ${noisy} in STOP_WORDS`);
  }
});
