import { canonicalizeToken } from './psych-engine.js?v=152';
import { stripUrls, isLinkOnlyText } from './url-utils.js';

export const STORY_PIPELINE_VERSION = 1;
const notice = /^(?:messages and calls are end.to.end encrypted|waiting for this message|this message was deleted|you deleted this message|<.*(?:omitted|attached)>|.+ (?:created (?:the |this )?group|added .+ to (?:the |this )?group|left the group|changed the subject|changed this group|joined using this group|unsent a message)|(?:you|.+) (?:reacted|replied) to (?:a |your |their )?message|(?:you|.+) sent (?:an? (?:attachment|photo|video|reel|post|story|sticker)|a voice message)|missed (?:voice|video) call)[.! ]*$/i;
const media = /^(?:<media omitted>|(?:image|video|audio|sticker|gif|document|photo) omitted|\[(?:photo|video|audio|sticker|attachment|image|reel)\]|(?:photo|video|sticker|gif|voice message|attachment))\s*$/i;
const promo = /^(?:forwarded(?: many times)?[\s:]*|advertisement[\s:]*|sponsored[\s:]*)/i;
const sensitive = /^(?:(?:your |the )?(?:verification|login|one.time|security) (?:code|pin|password)(?: is|:)|(?:otp|password|pin)\s*[:=])\s*\S+/i;
const reaction = /^(?:(?:ha(?:ha)+|lol+|lmao|bruh|hmm+|ok(?:ay)?|k|yep|yeah|yes|no|nah|genuinely|soo+ basically)[\s.!?]*|[\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F\u200D\s]+)$/iu;

export function normalizeStoryText(text) {
  return stripUrls(text).replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim();
}
export function classifyStoryMessage(message = {}) {
  const raw = String(message.text || '').trim();
  const text = normalizeStoryText(raw);
  if (/^(?:reacted\s+.+\s+to your message|group name changed to .+|.+ changed (?:the chat theme|the group name|the chat name)|.+ (?:started|ended) (?:a |the )?(?:voice|video) call|.+ sent an attachment)[.! ]*$/i.test(raw) || notice.test(raw)) return { kind: 'system', text: '' };
  if (sensitive.test(raw)) return { kind: 'sensitive', text: '' };
  if (promo.test(raw)) return { kind: 'forwarded_or_promo', text: '' };
  if (message.isMediaOnly || media.test(raw)) return { kind: 'shared_media', text: '' };
  if (isLinkOnlyText(raw) || (!text && raw)) return { kind: 'link', text: '' };
  if (!text) return { kind: 'unclear', text: '' };
  if (/^(?:i used to have|i used to|i was going to|the people (?:in|at) my school used to call me)[.! ]*$/i.test(text)) return { kind: 'unclear', text: '' };
  if (reaction.test(text)) return { kind: 'reaction', text };
  return { kind: 'conversation', text };
}

export function tagStoryIntent(text) {
  const s = normalizeStoryText(text).toLowerCase().replace(/\b[a-z]+\b/g, canonicalizeToken)
    .replace(/([a-z])\1{2,}/g, '$1$1');
  const tags = [];
  const rules = [
    ['question', /[?？]|\b(?:why|when|where|how|what|kyun|kyu|kya|kab|kaise)\b/],
    ['plan', /\b(?:let'?s|shall we|(?:i|we)(?:'ll| will) (?:meet|go|watch|print|bring)|meet (?:at|on|tomorrow)|wanna (?:meet|go|watch)|kal mil\w*|chalo (?:mil\w*|chalte))\b/],
    ['apology', /\b(?:sorry|my bad|didn'?t mean|did not mean|maaf|meri galti|bura mat maan)\b/],
    ['congratulations', /\b(?:congrats|congratulations|well done|so proud of you)\b/],
    ['good_news', /\b(?:i (?:got|passed|won|finished) (?:the|my|a)|i got accepted|i got in)\b/],
    ['teasing', /\b(?:again|whole library|favorite snack)\b.*(?:😂|🤣)|(?:😂|🤣).*\b(?:again|seriously)\b/i],
    ['thanks', /\b(?:thank(?:s| you)|shukriya|dhanyavaad)\b/],
    ['affection', /\b(?:love you|love u|miss you|miss u|proud of you|pyaar|yaad aa)\b/],
    ['support', /\b(?:here for you|you (?:can|will) do it|take care|you got this|i can help|sab theek|tension mat)\b/],
    ['complaint', /\b(?:you (?:lied|ignored|hurt)|i (?:am|feel|felt) (?:hurt|upset|angry|ignored)|i(?:'m| am) stuck|wrong (?:platform|time|number)|so annoying|gussa|naraz|jhagda)\b/],
    ['laughter', /\b(?:haha+|lol+|lmao)\b|😂|🤣/],
    ['answer', /^(?:yes|no|yeah|yep|nah|haan|nahi|haanji)\b/],
    ['goodbye', /\b(?:good\s*night|bye|gn|shubh ratri|so ja)\b/]
  ];
  for (const [tag, re] of rules) if (re.test(s)) tags.push(tag);
  const negative = /\b(?:not|never|don'?t|didn'?t|nahi|nahin)\b/.test(s);
  const positiveWord = /\b(?:happy|love|lovely|great|glad|thanks|proud|khush|accha|acha)\b/.test(s);
  const negativeWord = /\b(?:hurt|upset|angry|annoying|sad|hate|gussa|naraz|bura)\b/.test(s);
  const sentiment = negative && positiveWord ? 'uncertain' : negative && negativeWord ? 'uncertain'
    : positiveWord && negativeWord ? 'mixed' : positiveWord ? 'positive' : negativeWord ? 'negative' : 'neutral';
  return { intents: tags, sentiment };
}

function timestamp(m) {
  const t = Date.parse(`${m.date}T${m.time || '00:00'}:00Z`);
  return Number.isFinite(t) ? t / 60000 : null;
}

export function buildStoryPipeline(messages = [], sourceIndices = null) {
  const records = messages.map((m, index) => {
    const classification = classifyStoryMessage(m);
    return { index, sourceIndex: sourceIndices?.[index] ?? index, id: `m:${sourceIndices?.[index] ?? index}`, kind: classification.kind, text: classification.text,
      ...tagStoryIntent(classification.text), conversationId: null };
  });
  const candidates = records.filter(r => r.kind === 'conversation');
  const gaps = [];
  for (let i = 1; i < candidates.length; i++) {
    const a = timestamp(messages[candidates[i - 1].index]);
    const b = timestamp(messages[candidates[i].index]);
    if (a !== null && b !== null && b > a && b - a <= 180) gaps.push(b - a);
  }
  gaps.sort((a, b) => a - b);
  const threshold = Math.max(30, Math.min(180, (gaps[Math.floor(gaps.length / 2)] || 15) * 3));
  const conversations = [];
  const storyMessages = [];
  let previous = null;
  for (const r of candidates) {
    const m = messages[r.index];
    const now = timestamp(m);
    if (!previous || (now !== null && previous.time !== null && (now < previous.time || now - previous.time > threshold))) {
      conversations.push({ id: `c:${conversations.length}`, messageIds: [] });
    }
    if (previous && previous.sender !== m.sender && previous.conversationId === conversations.at(-1).id &&
        previous.intents.includes('question') && !r.intents.includes('question') && !r.intents.includes('answer')) {
      r.intents.push('answer');
    }
    const conversation = conversations.at(-1);
    r.conversationId = conversation.id;
    conversation.messageIds.push(r.id);
    storyMessages.push({ ...m, text: r.text, originalText: m.text, storySourceIndex: r.sourceIndex, storyId: r.id, conversationId: r.conversationId,
      storyIntents: r.intents, storySentiment: r.sentiment });
    previous = { time: now, sender: m.sender, conversationId: conversation.id, intents: r.intents };
  }
  return { version: STORY_PIPELINE_VERSION, records, conversations, messages: storyMessages, threshold };
}
