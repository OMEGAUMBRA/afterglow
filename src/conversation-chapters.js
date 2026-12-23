// Local, evidence-linked threads across an archive. No model or external service is used.
export const CHAPTERS_VERSION = 1;

const THREADS = [
  { id: 'check-in', title: 'Everyday care', re: /\b(?:khana\s+(?:khaya|khai|kha|khaaya)|kha\s+liya|tabiyat|tabiat|take\s+care|are\s+you\s+okay|got\s+home|reached\s+home|pahunch\w*|dawai|aaram\s+kar)\b/i },
  { id: 'plans', title: 'Making plans', re: /\b(?:milte|milna|meet\s+(?:at|tomorrow|up)|let'?s\s+(?:go|meet)|kal\s+mil\w*|book\s+(?:the\s+)?tickets?|plan\s+(?:kar\w*|for|to)|see\s+you\s+(?:at|tomorrow))\b/i },
  { id: 'repair', title: 'Apologies and repair', re: /\b(?:sorry|maaf|my\s+bad|didn'?t\s+mean|galti|forgive\s+me|let'?s\s+talk)\b/i },
  { id: 'study', title: 'Work and study', re: /\b(?:exam|assignment|deadline|lecture|viva|submission|padhai|project|meeting|interview|class)\b/i },
  { id: 'food', title: 'Food and meals', re: /\b(?:khana|chai|coffee|momos|lunch|dinner|breakfast|roti|maggi|biryani|pizza|nashta)\b/i },
  { id: 'money', title: 'Money and errands', re: /\b(?:upi|gpay|phonepe|paise|paisa|payment|rent|bill|refund|recharge|delivery|parcel)\b/i },
  { id: 'humor', title: 'Jokes and banter', re: /\b(?:haha+|lol+|lmao|mazak|mazaak|funny|joke|pagal|kamina|rofl)\b|[😂🤣]/i }
];

const STOP = new Set(('the a an and or but to of in on at for is it i you we he she they me my your our us this that these those be are was were do did not no yes ok okay so if as by with from have has had will would can could should just really very like what why when where how who all some any got get go going am im dont dont youre thats its hai hain ho hu hun ka ki ke ko se mein mai main me aur ya toh to bhi nahi nhi na ha haa han haan kya kyun ye yeh woh tum tumhara aap aapka hum ham ghar kar karo karna raha rahi raha tha thi the ek ab phir par pe hi bas acha accha thik theek love miss good morning night thank thanks care sweet dear please').split(/\s+/));
const words = text => (String(text || '').toLocaleLowerCase().match(/[\p{L}\p{N}]+(?:['’][\p{L}]+)?/gu) || []).slice(0, 14);
const useful = w => w.length >= 3 && !STOP.has(w) && !/^\d+$/.test(w);
const clean = text => String(text || '').replace(/\s+/g, ' ').trim();
const excerpt = text => {
  const t = clean(text);
  return t.length <= 160 ? t : t.slice(0, 157).replace(/\s+\S*$/, '') + '…';
};
const witness = m => ({ date: m.date, time: m.time || '', sender: m.sender || '', text: excerpt(m.text) });
const usable = m => m && !m.isMediaOnly && typeof m.text === 'string' && clean(m.text).length >= 4 && /^\d{4}-\d{2}-\d{2}$/.test(m.date || '');

function record(map, id, title, m, reply, extra = {}) {
  let item = map.get(id);
  if (!item) {
    item = { id, title, count: 0, days: new Map(), speakers: new Set(), exchanges: 0, ...extra };
    map.set(id, item);
  }
  item.count++;
  item.speakers.add(m.sender);
  if (reply) item.exchanges++;
  const example = { message: witness(m), next: reply ? witness(reply) : null };
  const old = item.days.get(m.date);
  // Prefer an exchange and a fuller message over a bare keyword.
  if (!old || (reply && !old.next) || (!!reply === !!old.next && example.message.text.length > old.message.text.length)) {
    item.days.set(m.date, example);
  }
}

function chooseExamples(days, limit = 3) {
  const entries = [...days.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  if (entries.length <= limit) return entries.map(([, x]) => x);
  const indexes = [...new Set(Array.from({ length: limit }, (_, i) => Math.round(i * (entries.length - 1) / (limit - 1))))];
  return indexes.map(i => entries[i][1]);
}

export function buildConversationChapters(messages = []) {
  const threads = new Map(), phrases = new Map();
  let textCount = 0;
  for (let i = 0; i < messages.length; i++) {
    const m = messages[i];
    if (!usable(m)) continue;
    textCount++;
    let next = null;
    // Adjacent runs from one sender are common. Keep only a nearby, same-day next turn.
    for (let j = i + 1; j < Math.min(messages.length, i + 5); j++) {
      const n = messages[j];
      if (n?.date !== m.date) break;
      if (usable(n) && n.sender !== m.sender) { next = n; break; }
    }
    for (const rule of THREADS) if (rule.re.test(m.text)) record(threads, rule.id, rule.title, m, next);
    // Count phrases first. Keep full excerpts only for the selected phrases.
    const tokens = words(m.text), seen = new Set();
    for (let size = 2; size <= 3; size++) {
      for (let j = 0; j + size <= tokens.length; j++) {
        const part = tokens.slice(j, j + size);
        if (!part.some(useful) || part.some(w => /^\d+$/.test(w))) continue;
        const phrase = part.join(' ');
        if (seen.has(phrase)) continue;
        seen.add(phrase);
        let p = phrases.get(phrase);
        if (!p) {
          if (phrases.size >= 25000) continue;
          p = { id: phrase, days: new Set(), count: 0 };
          phrases.set(phrase, p);
        }
        p.count++;
        p.days.add(m.date);
      }
    }
  }
  const rank = (a, b) => b.days.size - a.days.size || b.exchanges - a.exchanges || b.count - a.count || a.id.localeCompare(b.id);
  const rankedThreads = [...threads.values()].filter(t => t.days.size >= 2 && t.count >= 3).sort(rank);
  const rankedPhrases = [...phrases.values()]
    .filter(t => t.days.size >= 3 && t.count >= 4)
    .sort((a, b) => (b.days.size * Math.sqrt(b.count) * (b.id.split(' ').length === 2 ? 1 : .85)) -
      (a.days.size * Math.sqrt(a.count) * (a.id.split(' ').length === 2 ? 1 : .85)) || a.id.localeCompare(b.id));
  const selectedPhrases = [];
  for (const p of rankedPhrases) {
    if (selectedPhrases.some(x => x.id.includes(p.id) || p.id.includes(x.id))) continue;
    selectedPhrases.push(p);
    if (selectedPhrases.length === 2) break;
  }
  const phraseDetails = new Map();
  const wanted = new Set(selectedPhrases.map(p => p.id));
  if (wanted.size) for (let i = 0; i < messages.length; i++) {
    const m = messages[i];
    if (!usable(m)) continue;
    const tokens = words(m.text);
    const found = new Set();
    for (let size = 2; size <= 3; size++) for (let j = 0; j + size <= tokens.length; j++) {
      const phrase = tokens.slice(j, j + size).join(' ');
      if (wanted.has(phrase)) found.add(phrase);
    }
    if (!found.size) continue;
    let next = null;
    for (let j = i + 1; j < Math.min(messages.length, i + 5); j++) {
      const n = messages[j];
      if (n?.date !== m.date) break;
      if (usable(n) && n.sender !== m.sender) { next = n; break; }
    }
    for (const phrase of found) record(phraseDetails, phrase, phrase, m, next, { phrase: true });
  }
  // A repeated phrase gets a dedicated place when available, followed by distinct topics.
  const selected = [
    ...selectedPhrases.map(p => phraseDetails.get(p.id)).filter(Boolean),
    ...rankedThreads.slice(0, 4 - selectedPhrases.length)
  ];
  return selected.map(t => ({
    id: t.id,
    title: t.phrase ? `“${t.title}”` : t.title,
    kind: t.phrase ? 'phrase' : 'topic',
    count: t.count,
    dayCount: t.days.size,
    speakerCount: t.speakers.size,
    nearbyTurns: t.exchanges,
    examples: chooseExamples(t.days),
    textCount
  }));
}
