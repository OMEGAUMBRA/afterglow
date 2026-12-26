// Local concept evidence for English and Romanized Hindi conversations.
// Labels represent subjects discussed in messages, never inferred intentions.
import { stripUrls } from './url-utils.js';
import { isMetaNoiseText } from './daily-scenes.js?v=183';

const subjects = [
  ['meals and food', /\b(?:khana|khane|khaya|khayi|kha\s+liya|nashta|roti|paratha|tiffin|breakfast|lunch|dinner|food|meal|restaurant|momos|pizza)\b/i],
  ['tea and coffee', /\b(?:chai|coffee|tea|espresso|latte)\b/i],
  ['health and medicine', /\b(?:tabiyat|tabiat|dawai|dawa|bukhar|bimar|beemar|doctor|hospital|medicine|fever|sick|headache|health|khansi)\b/i],
  ['sleep and rest', /\b(?:neend|so\s+ja\w*|soya|soyi|sone|so\s+raha|so\s+rahi|aaram|aram|sleep\w*|slept|rest\w*|exhausted|tired)\b/i],
  ['payments and money', /\b(?:upi|gpay|phonepe|paytm|paise|paisa|rupees|payment|pay|paid|transfer\w*|refund\w*|rent|fees|salary|bill|balance)\b|₹/i],
  ['codes and files', /\b(?:otp|pdf|code|file|files|document|documents)\b/i],
  ['exams and study', /\b(?:exam\w*|assignment\w*|viva|lecture\w*|class(?:es)?|padhai|padhna|padh\s+raha|padh\s+rahi|revision|college|school|notes|test)\b/i],
  ['software development', /\b(?:parser|debug\w*|compiler|typescript|javascript|repository|repo|deploy\w*|commit\w*|bug\w*)\b/i],
  ['work and deadlines', /\b(?:deadline\w*|project\w*|meeting\w*|office|client\w*|invoice\w*|work(?:ing|ed)?|presentation\w*|report\w*|sprint\w*|boss|colleague\w*)\b/i],
  ['travel and arrivals', /\b(?:train|flight|metro|cab|station|airport|ticket\w*|bus|travel\w*|trip|pahunch\w*|nikal\s+gaye|raaste|rasta)\b/i],
  ['home and family logistics', /\b(?:hostel|ghar\s+(?:aa\w*|pahunch\w*|ja\w*|par|pe)|family|parents|sibling\w*|gharwale|household)\b/i],
  ['movies and shows', /\b(?:movie\w*|film\w*|anime|series|episode\w*|cinema|jujutsu\s+kaisen|chainsaw\s+man|jjk|demon\s+slayer)\b/i],
  ['music and playlists', /\b(?:music|song\w*|playlist\w*|album\w*|concert\w*|gaana|gaane|gaana\s+sun)\b/i],
  ['games and sports', /\b(?:gaming|game\w*|valorant|minecraft|cricket|football|chess|match|tournament)\b/i],
  ['meeting up', /\b(?:let'?s\s+meet|meet\s+(?:at|tomorrow|up)|kal\s+mil\w*|milte\s+hain|milna|milne|hang\s*out|plan\s+(?:for|to|kal)|weekend\s+plans?)\b/i],
  ['calls and availability', /\b(?:call\s+(?:me|you|back|later|kar\w*)|phone\s+utha\w*|free\s+(?:now|today|ho|hai)|baat\s+kar\w*|busy\s+(?:today|now|tha|thi))\b/i],
  ['apologies and repair', /\b(?:sorry\s+(?:for|about|if|yaar)|my\s+bad|meri\s+galti|maaf\s+(?:kar\w*|karo)|bura\s+mat\s+maan|didn'?t\s+mean)\b/i],
  ['frustration and misunderstandings', /\b(?:mujhe\s+(?:bura|gussa)|tumne\s+(?:ignore|jhooth)|bura\s+laga|naraz|jhagda|you\s+(?:ignored|lied|hurt)\s+me|i\s+feel\s+(?:ignored|hurt|upset|confused)|why\s+did\s+you\s+ignore)\b/i],
];
const titles = [
  ['parser development', /\bparser\b/i],
  ['Jujutsu Kaisen', /\b(?:jujutsu\s+kaisen|jjk)\b/i],
  ['Chainsaw Man', /\b(?:chainsaw\s+man|csm)\b/i],
  ['Attack on Titan', /\b(?:attack\s+on\s+titan|aot)\b/i],
  ['Demon Slayer', /\bdemon\s+slayer\b/i],
  ['One Piece', /\bone\s+piece\b/i],
  ['Minecraft', /\bminecraft\b/i], ['Valorant', /\bvalorant\b/i],
];
export function conversationTopics(text, cache) {
  const key = String(text || '');
  if (cache?.has(key)) return cache.get(key);
  const result = findConversationTopics(key);
  if (cache && key.length <= 500 && cache.size < 4096) cache.set(key, result);
  return result;
}

function findConversationTopics(text) {
  const t = stripUrls(String(text || '')).trim();
  if (!t || isMetaNoiseText(t) || /\b(?:has\s+invited\s+you\s+to\s+join|liked\s+a\s+message|spotify\s+blend)\b/i.test(t)) return [];
  const specific = titles.filter(([, re]) => re.test(t)).map(([label]) => label);
  return [...specific, ...subjects.filter(([, re]) => re.test(t)).map(([label]) => label)];
}

// Count distinct messages and days, retain source lines and speaker ownership.
// A topic must recur on separate days to become a recurring theme.
export function summarizeConversationTopics(messages = [], { minDays = 2, limit = 6, cache = new Map() } = {}) {
  const groups = new Map();
  const usable = messages.filter(m => m && !m.isMediaOnly && m.sender && !isMetaNoiseText(m.text));
  const mid = Math.floor(usable.length / 2);
  usable.forEach((m, i) => {
    for (const label of conversationTopics(m.text, cache)) {
      let g = groups.get(label);
      if (!g) groups.set(label, g = { label, total: 0, early: 0, late: 0, dates: new Set(), speakers: new Map(), evidence: [] });
      g.total++; if (i < mid) g.early++; else g.late++;
      if (m.date) g.dates.add(m.date);
      g.speakers.set(m.sender, (g.speakers.get(m.sender) || 0) + 1);
      // Preserve the beginning and the most recent evidence.
      if (g.evidence.length < 8) g.evidence.push(m);
      else g.evidence[7] = m;
    }
  });
  return [...groups.values()].filter(g => g.dates.size >= minDays)
    .sort((a, b) => b.dates.size - a.dates.size || b.speakers.size - a.speakers.size || b.total - a.total || a.label.localeCompare(b.label))
    .slice(0, limit).map(g => ({
      label: g.label, total: g.total, dayCount: g.dates.size, early: g.early, late: g.late,
      speakers: Object.fromEntries(g.speakers), evidence: g.evidence
    }));
}

// Conservative phrase-level readings for common Hindi-in-Latin-script turns.
// When a turn does not match, callers retain the original words as evidence.
export function describeContribution(message) {
  const t = stripUrls(String(message?.text || '')).trim();
  const name = message?.sender;
  if (!name || !t) return '';
  const question = /[?？]/.test(t);
  const has = re => re.test(t);
  const topic = conversationTopics(t)[0];
  if (has(/\b(?:khana|khane)\s+(?:khaya|khayi|kha\s+liya)\b/i) && question)
    return `${name} asked whether the other person had eaten`;
  if (has(/\b(?:khana\s+)?(?:kha\s+liya|khaya\s+hai|kha\s+li|kha\s+liya\s+hai)\b/i) && !question)
    return `${name} said they had eaten`;
  if (has(/\b(?:dawai|dawa)\b.*\b(?:le\s+lena|lelo|le\s+lo|lena|khao)\b/i) && !question)
    return `${name} reminded the other person about taking medicine`;
  if (has(/\b(?:ghar|hostel)\s+pahunch\w*\b/i) && question)
    return `${name} checked whether the other person had arrived`;
  if (has(/\b(?:code|otp|upi|paise|pdf|notes)\b/i) && has(/\b(?:bhej\w*)\b/i)) {
    const item = /\b(?:otp|code|paise|pdf|notes)\b/i.exec(t)?.[0] || 'UPI details';
    const time = /\b(\d{1,2})\s*baje\b/i.exec(t);
    if (has(/\b(?:bhej\s+(?:dena|do|dena|de)|bhejna|bhejo)\b/i))
      return `${name} asked for ${item}${time ? ` around ${time[1]} o’clock` : ''}`;
    if (has(/\b(?:bhej\s+(?:denge|dunga|dungi|raha|rahi)|bhejunga|bhejungi|bheje)\b/i))
      return `${name} said they would send ${item}`;
  }
  if (has(/\b(?:acc?he\s+se|achhe\s+se)\s+exam\s+dena\b/i))
    return `${name} wished the other person well for the exam`;
  if (has(/\b(?:kal|tomorrow)\s+exam\b/i))
    return `${name} mentioned an exam coming up`;
  if (has(/\b(?:ticket|train)\b/i) && question)
    return `${name} asked about the travel arrangements`;
  if (has(/\b(?:kal\s+mil\w*|milte\s+hain|let'?s\s+meet)\b/i))
    return `${name} suggested meeting up`;
  if (has(/\b(?:sorry|meri\s+galti|maaf\s+kar\w*)\b/i))
    return `${name} offered an apology`;
  if (question && topic) return `${name} asked about ${topic}`;
  return '';
}
