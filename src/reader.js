// Personalized 3-voice chat reading engine + topic extraction + story arc builder.
import { buildArchivePsychology, classifyDayPsych, detectChatMode, PLAYFUL_RE } from './psych-engine.js?v=35';

const STOP = new Set([
  // English fillers & chat chrome
  'that', 'this', 'with', 'have', 'from', 'just', 'like', 'what', 'when', 'your', 'about', 'they', 'them', 'then',
  'were', 'been', 'will', 'would', 'could', 'should', 'there', 'their', 'here', 'some', 'more', 'very', 'really',
  'okay', 'okey', 'okie', 'yeah', 'yep', 'yup', 'nah', 'nope', 'bro', 'dude', 'also', 'into', 'only', 'even', 'still',
  'much', 'good', 'well', 'know', 'think', 'want', 'going', 'went', 'make', 'made', 'said', 'sent', 'tell', 'told',
  'message', 'deleted', 'edited', 'photo', 'image', 'video', 'audio', 'voice', 'sticker', 'attachment', 'omitted', 'null',
  'call', 'missed', 'https', 'http', 'www', 'com', 'instagram', 'reel', 'shared', 'react', 'liked', 'you', 'are', 'was',
  'for', 'the', 'and', 'but', 'not', 'all', 'get', 'got', 'can', 'did', 'does', 'out', 'too', 'now', 'one', 'two', 'see',
  'how', 'why', 'who', 'where', 'had', 'has', 'our', 'hers', 'his', 'its', 'she', 'him', 'her', 'been', 'being', 'done',
  'back', 'time', 'thing', 'things', 'stuff', 'feel', 'need', 'mean', 'look', 'looks', 'come', 'came', 'maybe', 'probably',
  'actually', 'literally', 'basically', 'always', 'never', 'ever', 'today', 'tomorrow', 'yesterday', 'night', 'again',
  'after', 'before', 'over', 'under', 'without', 'because', 'though', 'while', 'until', 'since', 'once', 'every', 'other',
  'another', 'many', 'most', 'same', 'sure', 'fine', 'cool', 'nice', 'true', 'real', 'wait', 'stop', 'bye', 'hello', 'helo',
  'hey', 'hii', 'hiii', 'hmm', 'hmmm', 'ohh', 'ohhh', 'ahh', 'uff', 'oof', 'btw', 'omg', 'wtf', 'wth', 'plz', 'pls',
  'please', 'thank', 'thanks', 'sorry', 'sry', 'dont', 'cant', 'didnt', 'wont', 'thats', 'isnt', 'wasnt', 'arent', 'wouldnt',
  'haha', 'hahaha', 'lmao', 'lmfao', 'rofl', 'idk', 'idc', 'tbh', 'ngl', 'istg', 'fr', 'rn', 'ya', 'yo',
  // Hinglish / Hindi-in-Latin fillers (so real Indian chats surface actual topics, not "nahi, raha, matlab")
  'kya', 'kyu', 'kyun', 'kyuki', 'kyunki', 'nahi', 'nahin', 'nhi', 'nai', 'haan', 'haa', 'han', 'thik', 'theek', 'acha',
  'accha', 'achha', 'yaar', 'yar', 'bhai', 'behen', 'dost', 'mein', 'main', 'mujhe', 'mujhse', 'mujko', 'mera', 'meri',
  'mere', 'tera', 'teri', 'tere', 'tujhe', 'tum', 'tumhe', 'tumhara', 'tumhari', 'aap', 'apna', 'apni', 'apne', 'hum',
  'hume', 'hamara', 'hamari', 'uska', 'uski', 'uske', 'usko', 'unka', 'unki', 'unke', 'isse', 'bhi', 'toh', 'kar', 'kro',
  'karo', 'karna', 'krna', 'karta', 'karti', 'karte', 'krta', 'krti', 'krega', 'kiya', 'liya', 'diya', 'gaya', 'gayi',
  'gaye', 'raha', 'rahi', 'rahe', 'rha', 'rhi', 'rhe', 'hoga', 'hogi', 'honge', 'hota', 'hoti', 'hote', 'tha', 'thi',
  'the', 'hun', 'hoon', 'hain', 'hai', 'kuch', 'kuchh', 'koi', 'sab', 'saare', 'yeh', 'ye', 'woh', 'wo', 'aur', 'par',
  'lekin', 'magar', 'isliye', 'wala', 'wali', 'wale', 'bahut', 'bhot', 'bohot', 'zyada', 'zada', 'thoda', 'thodi',
  'abhi', 'phir', 'fir', 'baad', 'pehle', 'aaj', 'kal', 'parso', 'kaise', 'kaisa', 'kaisi', 'kaha', 'kahan', 'kaun',
  'kitna', 'kitni', 'matlab', 'mtlb', 'samajh', 'smjh', 'dekh', 'dekho', 'suno', 'sun', 'bolo', 'bol', 'bata', 'batao',
  'pata', 'pta', 'idhar', 'udhar', 'yaha', 'yahan', 'waha', 'wahan', 'jab', 'tab', 'kab', 'agar', 'tak', 'saath', 'sath',
  'bina', 'sahi', 'galat', 'glt', 'chalo', 'chal', 'jao', 'aao', 'rakho', 'bhejo', 'bas', 'oye', 'abe', 'arre', 'arey',
  'bkl', 'mc', 'bc', 'chhod', 'waise', 'wese', 'sirf', 'lag', 'laga', 'lagi', 'raho', 'sakta', 'sakti', 'sakte',
]);

const THEMES = [
  { key: 'love', label: 'affection', re: /\b(?:love\s+(?:you|u)|ily+|miss\s+(?:you|u)|miss\s+kr|baby|babe|cute|cutie|cutest|trust|hug|kiss|sweet|adore|proud\s+of|good\s*night|goodnight|take\s+care|pyaar|yaad\s+aa|jaan|dil\s+se|apna\s+dhyan|accha\s+lagta|khana\s+khaya|ghar\s+pahunch|so\s+ja)\b|[❤️💕🥹🫶]/i, weight: 1.4 },
  { key: 'repair', label: 'making up', re: /\b(?:sorry|my\s+bad|apolog|promise|patient|forgive|understand|maaf|galti|bura\s+mat|bura\s+laga|sorry\s+yaar|sorry\s+na|maan\s+ja|manja)\b/i, weight: 0.9 },
  { key: 'plans', label: 'plans', re: /\b(?:trip|weekend|tomorrow|tickets|meet|coffee|dinner|lunch|visit|book|call|plan|milte|milna|chal\s+na|ghumne|bahar|sunday|saturday)\b/i, weight: 1.0 },
  { key: 'funny', label: 'jokes & banter', re: /\b(?:haha+|lmao+|lol+|fr+|dummy|peak|mid|crazy|pagal|abe|oye|mazak|mazaak|bakchodi|jhooth|funny|rofl|xd)\b|[😂😭💀😋]/i, weight: 0.9 },
  { key: 'work', label: 'work & study', re: /\b(?:code|coding|css|app|project|lab|exam|assignment|deadline|study|work|build|fix|bug|resume|class|kaam|padhai|college|lecture|hostel)\b/i, weight: 0.8 },
  { key: 'stress', label: 'stress & vents', re: /\b(?:exhausted|tired|overthinking|rough|busy|disappearing|stuck|scared|cry|anxious|stressed|thak|pareshan|neend|tension|mood\s+off|man\s+nhi|ro\s+rha|ro\s+rhi)\b/i, weight: 0.2 },
  { key: 'hurt', label: 'tension or distance', re: /\b(?:annoying|dry|quiet|ignore|upset|mad|angry|hurt|puzzles|cold|whatever|leave|left|block|lie|fake|pain|gussa|naraz|jhagda|bakwas|seen\s+pe|reply\s+nhi|baat\s+nhi|attitude)\b/i, weight: -1.7 },
];

function cleanQuote(text, max = 100) {
  const s = String(text || '').replace(/\s+/g, ' ').replace(/'/g, '’').trim();
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

function toMins(hhmm) {
  const [h, m] = String(hhmm || '00:00').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function extractChatTopics(messages, limit = 6) {
  const counts = new Map();
  let links = 0;
  for (const m of messages) {
    if (/https?:\/\//i.test(m.text)) links++;
    const words = m.text.toLowerCase().replace(/https?:\/\/\S+/g, ' ').match(/[a-z][a-z0-9_]{3,}/g) || [];
    for (const w of words) {
      if (STOP.has(w)) continue;
      counts.set(w, (counts.get(w) || 0) + 1);
    }
  }
  const topWords = [...counts.entries()]
    .filter(([, c]) => c >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([word, count]) => ({ word, count }));
  return { topWords, links };
}

function pickQuotesForPerson(dayMsgs, targetSender, themeRe, limit = 2) {
  const pool = [];
  for (let i = 0; i < dayMsgs.length; i++) {
    const m = dayMsgs[i];
    if (m.sender !== targetSender) continue;
    const t = m.text.trim();
    if (t.length < 10 || t.length > 160 || t.startsWith('<attached:') || t === '[Photo]') continue;
    let w = Math.min(t.length, 110);
    if (themeRe && themeRe.test(t)) w += 70;
    if (m.text.includes('?')) w += 20;
    if (m.hour >= 0 && m.hour <= 4) w += 20;
    pool.push({ idx: i, m, w });
  }
  pool.sort((a, b) => b.w - a.w);
  const picked = [];
  for (const item of pool) {
    if (picked.length >= limit) break;
    if (picked.some((p) => Math.abs(p.idx - item.idx) < 3)) continue;
    picked.push(item);
  }
  return picked.sort((a, b) => a.idx - b.idx);
}

function buildContextSlice(dayMsgs, idx, youName, partnerName) {
  const start = Math.max(0, idx - 8);
  const end = Math.min(dayMsgs.length, idx + 9);
  return dayMsgs.slice(start, end).map((x, k) => ({
    time: x.time,
    sender: x.sender === youName ? 'You' : partnerName,
    text: x.text.slice(0, 280),
    hit: start + k === idx,
  }));
}

function countTheme(msgs, theme, phraseOverrides = {}) {
  const positiveOverrideWords = Object.entries(phraseOverrides)
    .filter(([, kind]) => kind === 'banter' || kind === 'warm' || kind === 'neutral')
    .map(([w]) => w.toLowerCase());
  const hasPosOverride = (txt) => positiveOverrideWords.some((w) => txt.toLowerCase().includes(w));

  if (theme.key === 'hurt') {
    // Disambiguate playful teasing ("bro ur crazy 😂" / Hinglish "abe pagal") & user overrides from genuine friction
    return msgs.filter((m) => theme.re.test(m.text) && !PLAYFUL_RE.test(m.text) && !hasPosOverride(m.text)).length;
  }
  return msgs.filter((m) => theme.re.test(m.text)).length;
}

function buildPersonNarrative(personName, otherName, dayMsgs, youName, partnerName, stats, contexts) {
  const personMsgs = dayMsgs.filter((m) => m.sender === personName);
  if (!personMsgs.length) {
    return `${personName} stayed silent today while ${otherName} logged ${dayMsgs.length} messages.`;
  }

  const count = personMsgs.length;
  const pct = Math.round((count / dayMsgs.length) * 100);
  const questions = personMsgs.filter((m) => m.text.includes('?')).length;
  const late = personMsgs.filter((m) => m.hour >= 0 && m.hour <= 4).length;
  const links = personMsgs.filter((m) => /https?:\/\//i.test(m.text)).length;
  const avgLen = Math.round(personMsgs.reduce((s, m) => s + m.text.length, 0) / count);

  const hits = THEMES.map((t) => ({ ...t, n: countTheme(personMsgs, t) })).filter((t) => t.n > 0).sort((a, b) => b.n - a.n);
  const dayTopics = extractChatTopics(personMsgs, 3).topWords.map((x) => x.word);
  const opener = dayMsgs[0]?.sender === personName ? `started the day at ${dayMsgs[0].time}` : `replied after ${otherName}`;
  const style = avgLen > 75 ? 'longer messages' : avgLen < 26 ? 'short quick texts' : 'normal back-and-forth';
  const topTheme = hits[0];
  const quotes = pickQuotesForPerson(dayMsgs, personName, topTheme?.re, 2);

  for (const q of quotes) {
    const key = cleanQuote(q.m.text, 95);
    if (!contexts[key]) contexts[key] = buildContextSlice(dayMsgs, q.idx, youName, partnerName);
  }

  const s1 = `${personName} ${opener} — ${count} ${count === 1 ? 'text' : 'texts'} (${pct}%), mostly ${style}${topTheme ? ` about ${topTheme.label}` : ''}${dayTopics.length ? ` (${dayTopics.join(', ')})` : ''}.`;
  const q1 = quotes[0] ? `At ${quotes[0].m.time}: '${cleanQuote(quotes[0].m.text, 95)}'.` : '';
  const extra = [];
  if (questions >= 2) extra.push(`${questions} questions`);
  if (late >= 3) extra.push(`${late} texts after midnight`);
  if (links >= 1) extra.push(`${links} link${links > 1 ? 's' : ''}`);
  const s2 = quotes[1]
    ? `Later (${quotes[1].m.time}): '${cleanQuote(quotes[1].m.text, 95)}'${extra.length ? ` · ${extra.join(', ')}` : ''}.`
    : (extra.length ? `${extra.join(', ')}.` : '');

  return [s1, q1, s2].filter(Boolean).join(' ');
}

function chooseToneTag(themes, dayMsgs, latePct, volRatio, hasShift, mode) {
  const top = themes[0]?.key;
  const second = themes[1]?.key;
  if (mode === 'solo') {
    if (top === 'work') return 'Solo deep-work notes & ideas';
    if (latePct >= 30) return 'Late-night thoughts & saved links';
    return dayMsgs.length >= 15 ? 'Active self-log & brain dump' : 'Quick personal note';
  }
  if (hasShift) return 'Warm start shifting into tension';
  if (top === 'hurt') return 'Friction and cautious distance';
  if (top === 'repair' && themes.some((t) => t.key === 'love')) return 'Honest repair and reassurance';
  if (top === 'repair') return 'Clearing the air and checking in';
  if (top === 'love' && latePct >= 30) return 'Late-night warmth and closeness';
  if (top === 'love') return 'Warm connection and affection';
  if (top === 'plans' && second === 'funny') return 'Playful banter and making plans';
  if (top === 'plans') return 'Planning ahead together';
  if (top === 'work') return 'Trading ideas and work check-ins';
  if (top === 'funny' && latePct >= 30) return 'Midnight banter and inside jokes';
  if (top === 'funny') return 'Lighthearted banter and laughs';
  if (top === 'stress') return 'Venting through a busy day';
  if (volRatio >= 1.6) return 'High-energy back-and-forth';
  if (dayMsgs.length <= 6) return 'Brief, quiet check-in';
  return 'Steady everyday catch-up';
}

export function analyzeDayBehavior(dayMsgs, youName, partnerName, archiveAvg, contexts = {}, mode = 'friends', phraseOverrides = {}) {
  const total = dayMsgs.length;
  const youMsgs = dayMsgs.filter((m) => m.sender === youName);
  const partnerMsgs = dayMsgs.filter((m) => m.sender !== youName);

  const themeHits = THEMES.map((t) => ({ ...t, n: countTheme(dayMsgs, t, phraseOverrides) })).filter((t) => t.n > 0).sort((a, b) => b.n - a.n);

  let maxGapMins = 0;
  let gapWho = null;
  let gapAt = null;
  for (let i = 1; i < dayMsgs.length; i++) {
    const diff = toMins(dayMsgs[i].time) - toMins(dayMsgs[i - 1].time);
    if (diff > maxGapMins) {
      maxGapMins = diff;
      gapWho = dayMsgs[i].sender === youName ? youName : partnerName;
      gapAt = dayMsgs[i].time;
    }
  }

  const mid = Math.floor(total / 2);
  const firstWarm = dayMsgs.slice(0, mid).some((m) => /love|miss|proud|haha|😂|🥹/i.test(m.text));
  const lateTense = dayMsgs.slice(mid).some((m) => /\b(?:annoying|dry|upset|hurt|quiet|cold)\b/i.test(m.text) && !PLAYFUL_RE.test(m.text));
  const hasShift = mode !== 'solo' && total >= 6 && firstWarm && lateTense;

  const lateCount = dayMsgs.filter((m) => m.hour >= 0 && m.hour <= 4).length;
  const latePct = Math.round((lateCount / total) * 100);
  const hourCounts = new Array(24).fill(0);
  for (const m of dayMsgs) hourCounts[m.hour]++;
  const peakHour = `${String(hourCounts.indexOf(Math.max(...hourCounts))).padStart(2, '0')}:00`;

  const volRatio = archiveAvg > 0 ? total / archiveAvg : 1;
  const balance = mode === 'solo' ? 0.7 : 1 - Math.abs(youMsgs.length - partnerMsgs.length) / total;
  let sentimentDelta = 0;
  for (const t of themeHits) sentimentDelta += Math.min(3, t.n) * t.weight * 0.35;
  const rawScore = 3.8 + Math.min(2.0, volRatio * 1.0) + balance * 1.3 + sentimentDelta - (hasShift ? 1.8 : 0);
  let clamped = Math.min(9.5, Math.max(2.0, rawScore));
  if (hasShift) clamped = Math.min(clamped, 7.0);
  if (themeHits[0]?.key === 'hurt') clamped = Math.min(clamped, 5.6);
  const score = Number(clamped.toFixed(1));

  const tone_tag = chooseToneTag(themeHits, dayMsgs, latePct, volRatio, hasShift, mode);
  const you_text = buildPersonNarrative(youName, partnerName, dayMsgs, youName, partnerName, { peakHour }, contexts);
  const partner_text = buildPersonNarrative(partnerName, youName, dayMsgs, youName, partnerName, { peakHour }, contexts);

  const openerName = dayMsgs[0].sender === youName ? youName : partnerName;
  const closerName = dayMsgs[total - 1].sender === youName ? youName : partnerName;
  const paceNote = volRatio >= 1.5 ? `${volRatio.toFixed(1)}x busier than average` : volRatio <= 0.55 ? 'quieter than usual' : 'at your usual pace';

  const topThemesText = themeHits.slice(0, 2).map((t) => t.label).join(' and ');
  const dayWords = extractChatTopics(dayMsgs, 4).topWords.map((x) => x.word);
  const keyQuote = pickQuotesForPerson(dayMsgs, openerName, themeHits[0]?.re, 1)[0] || pickQuotesForPerson(dayMsgs, partnerName, null, 1)[0];

  const readingParts = [
    mode === 'solo'
      ? `${total} notes from ${dayMsgs[0].time} to ${dayMsgs[total - 1].time} (${paceNote}, busiest around ${peakHour}).`
      : `${openerName} started at ${dayMsgs[0].time}; last message from ${closerName} at ${dayMsgs[total - 1].time} (${total} total, ${paceNote}, busiest at ${peakHour}).`,
  ];
  if (topThemesText || dayWords.length) {
    const what = [topThemesText, dayWords.length ? `words that kept coming up: ${dayWords.join(', ')}` : ''].filter(Boolean).join(' — ');
    readingParts.push(`Mostly ${what}${hasShift ? ', turning tense later on' : ''}.`);
  }
  if (maxGapMins >= 180 && gapWho && mode !== 'solo') {
    readingParts.push(`Quiet gap of ~${Math.round(maxGapMins / 60)}h before ${gapWho} texted again at ${gapAt}.`);
  }
  if (keyQuote) {
    const qClean = cleanQuote(keyQuote.m.text, 100);
    if (!contexts[qClean]) contexts[qClean] = buildContextSlice(dayMsgs, keyQuote.idx, youName, partnerName);
    const qSender = keyQuote.m.sender === youName ? youName : partnerName;
    readingParts.push(`${qSender} at ${keyQuote.m.time}: '${qClean}'.`);
  }

  const takeaways = [
    `${openerName} opened (${dayMsgs[0].time}); ${closerName} closed (${dayMsgs[total - 1].time}).`,
    dayWords.length ? `Top words: ${dayWords.join(', ')}.` : (topThemesText ? `Main theme: ${topThemesText}.` : `Balanced pace at ${peakHour}.`),
    latePct >= 20 ? `${latePct}% of activity landed late at night.` : `Mostly daytime and evening activity.`,
  ];

  const topics = dayWords.length ? dayWords.slice(0, 4) : themeHits.slice(0, 4).map((t) => t.key);
  if (!topics.length) topics.push(latePct >= 25 ? 'late-night' : 'everyday');

  const psych = classifyDayPsych(dayMsgs, youName, partnerName, latePct, hasShift, mode);
  return { score, tone_tag, you_text, partner_text, reading: readingParts.join(' '), takeaways, topics, psych };
}

export function buildLocalArc(days, story, meta, messages = [], mode = 'friends', phraseOverrides = {}) {
  if (!days.length) return null;
  const dayNum = (d) => Math.floor(new Date(`${d}T00:00:00Z`).getTime() / 86400000);

  let maxStreak = 1;
  let curStreak = 1;
  let maxDrop = 0;
  let whiplashDay = null;
  for (let i = 1; i < days.length; i++) {
    if (dayNum(days[i].date) - dayNum(days[i - 1].date) === 1) {
      curStreak++;
      if (curStreak > maxStreak) maxStreak = curStreak;
    } else {
      curStreak = 1;
    }
    const diff = days[i].score - days[i - 1].score;
    if (diff < maxDrop) {
      maxDrop = diff;
      whiplashDay = days[i];
    }
  }

  const best = days.slice().sort((a, b) => b.score - a.score || b.total - a.total)[0];
  const busiest = days.slice().sort((a, b) => b.total - a.total)[0];
  const quietest = days.slice().sort((a, b) => a.score - b.score || a.total - b.total)[0];
  const totalAll = Math.max(1, days.reduce((s, d) => s + d.total, 0));
  const totalLate = days.reduce((s, d) => s + (d.rhythm?.late_count ?? Math.round(((d.rhythm?.late_pct || 0) / 100) * d.total)), 0);
  const avgLate = Math.round((totalLate / totalAll) * 100);
  const archivePeak = story.archivePeak || story.hourly.slice().sort((a, b) => b.total - a.total)[0];
  const peakHourLabel = archivePeak.label || `${String(archivePeak.h).padStart(2, '0')}:00`;
  const peakHourCount = archivePeak.count ?? archivePeak.total ?? 0;

  const tot = story.you_total + story.partner_total || 1;
  const youPct = Math.round((story.you_total / tot) * 100);
  const topTopics = extractChatTopics(messages, 8).topWords;
  const topWords = topTopics.slice(0, 4).map((t) => t.word);
  const topPhrase = story.phrases.slice().sort((a, b) => b.total - a.total)[0];

  const summary = mode === 'solo'
    ? `Across ${meta.dayCount} active days (${meta.startDate} to ${meta.endDate}), you logged ${meta.messageCount.toLocaleString()} entries. Overall, the busiest hour across all days was ${peakHourLabel} (${peakHourCount} entries)${topWords.length ? `, with common words including ${topWords.join(', ')}` : ''}. Busiest calendar day was ${busiest.date} (${busiest.total.toLocaleString()} entries).`
    : [
        `Across ${meta.dayCount} active days (${meta.startDate} to ${meta.endDate}), ${meta.youName} (${youPct}%) and ${meta.partnerName} (${100 - youPct}%) exchanged ${meta.messageCount.toLocaleString()} messages${topWords.length ? `, with common topics including ${topWords.join(', ')}` : ''}.`,
        `Across all days combined, ${peakHourLabel} was the busiest hour (${peakHourCount} msgs total), while individual days peaked at their own times.`,
        `Busiest calendar day was ${busiest.date} (${busiest.total.toLocaleString()} msgs; ${best.date === busiest.date ? `activity index ${best.score}/10` : `highest activity index on ${best.date} at ${best.score}/10`}).`,
        topPhrase?.total ? `Tracked phrase "${topPhrase.label}" appeared ${topPhrase.total} times (${meta.youName} ${topPhrase.you}, ${meta.partnerName} ${topPhrase.partner}).` : '',
      ].filter(Boolean).join(' ');

  const psychResult = buildArchivePsychology(days, messages, meta.youName, meta.partnerName, mode, topTopics, phraseOverrides);

  return {
    arc: {
      summary,
      mode,
      topTopics: topWords,
      metrics: {
        longestStreak: maxStreak,
        biggestFlood: { date: busiest.date, total: busiest.total },
        peakWarmth: { date: best.date, score: best.score },
        nightOwlAvg: avgLate,
        whiplash: whiplashDay && Math.abs(maxDrop) >= 2.0 ? { date: whiplashDay.date, drop: Number(maxDrop.toFixed(1)) } : null,
      },
      turning_points: [
        `${busiest.date}: Busiest day (${busiest.total} msgs)`,
        best.date !== busiest.date ? `${best.date}: Highest activity day (${best.score}/10)` : null,
        whiplashDay && Math.abs(maxDrop) >= 2.0 ? `${whiplashDay.date}: Largest single-day dip (${maxDrop.toFixed(1)} pts)` : null,
      ].filter(Boolean),
    },
    psychResult,
  };
}

export { detectChatMode };
