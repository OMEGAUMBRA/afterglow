// Personalized 3-voice chat reading engine + topic extraction + story arc builder.
import { buildArchivePsychology, classifyDayPsych, detectChatMode, PLAYFUL_RE, STOP_WORDS, canonicalizeToken } from './psych-engine.js?v=115';

const STOP = STOP_WORDS;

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

function hashStr(str) {
  let h = 2166136261;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function normText(str) {
  return String(str || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export function extractChatTopics(messages, limit = 6) {
  const counts = new Map();
  const surfCounts = new Map();
  const bigramCounts = new Map();
  let links = 0;

  for (const m of messages) {
    if (!m || !m.text) continue;
    if (/https?:\/\//i.test(m.text)) links++;
    const rawWords = m.text.toLowerCase().replace(/https?:\/\/\S+/g, ' ').match(/[a-z][a-z0-9_]{2,}/g) || [];
    const kept = [];
    for (const raw of rawWords) {
      const canon = canonicalizeToken(raw);
      if (!canon || canon.length < 3 || STOP.has(raw) || STOP.has(canon)) {
        kept.push(null);
        continue;
      }
      kept.push(raw);
      if (canon.length >= 4) {
        counts.set(canon, (counts.get(canon) || 0) + 1);
        let sMap = surfCounts.get(canon);
        if (!sMap) { sMap = new Map(); surfCounts.set(canon, sMap); }
        sMap.set(raw, (sMap.get(raw) || 0) + 1);
      }
    }
    for (let i = 0; i < kept.length - 1; i++) {
      const a = kept[i];
      const b = kept[i + 1];
      if (!a || !b || a === b) continue;
      if (a.length < 3 || b.length < 3) continue;
      const pair = `${a} ${b}`;
      bigramCounts.set(pair, (bigramCounts.get(pair) || 0) + 1);
    }
  }

  const bigrams = [...bigramCounts.entries()]
    .filter(([, c]) => c >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([word, count]) => ({ word, count }));

  const unigrams = [...counts.entries()]
    .filter(([, c]) => c >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit * 2)
    .map(([canon, count]) => {
      const sMap = surfCounts.get(canon);
      const word = sMap ? [...sMap.entries()].sort((a, b) => b[1] - a[1])[0][0] : canon;
      return { word, count };
    });

  // Prefer crisp unigrams; surface top repeated bigrams when they add real specificity
  const topWords = [];
  const used = new Set();
  for (const bi of bigrams.slice(0, Math.min(2, limit))) {
    topWords.push(bi);
    used.add(bi.word);
  }
  for (const uni of unigrams) {
    if (topWords.length >= limit) break;
    if (used.has(uni.word)) continue;
    if (topWords.some((t) => t.word.includes(uni.word) && t.count >= uni.count * 0.4)) continue;
    topWords.push(uni);
    used.add(uni.word);
  }

  return { topWords: topWords.slice(0, limit), bigrams, links };
}

function pickQuotesForPerson(dayMsgs, targetSender, themeRe, limit = 2, usedTexts = new Set()) {
  const pool = [];
  for (let i = 0; i < dayMsgs.length; i++) {
    const m = dayMsgs[i];
    if (m.sender !== targetSender) continue;
    const t = m.text.trim();
    if (t.length < 10 || t.length > 160 || t.startsWith('<attached:') || t === '[Photo]') continue;
    const key = normText(t);
    if (!key || usedTexts.has(key)) continue;
    let w = Math.min(t.length, 110);
    if (themeRe && themeRe.test(t)) w += 70;
    if (m.text.includes('?')) w += 20;
    if (m.hour >= 0 && m.hour <= 4) w += 20;
    pool.push({ idx: i, m, w, key });
  }
  pool.sort((a, b) => b.w - a.w);
  const picked = [];
  const localSeen = new Set();
  for (const item of pool) {
    if (picked.length >= limit) break;
    if (localSeen.has(item.key)) continue;
    if (picked.some((p) => Math.abs(p.idx - item.idx) < 3)) continue;
    localSeen.add(item.key);
    picked.push(item);
  }
  for (const item of picked) usedTexts.add(item.key);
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

function buildPersonNarrative(personName, otherName, dayMsgs, youName, partnerName, stats, contexts, usedQuotes = new Set(), mode = 'friends') {
  const personMsgs = dayMsgs.filter((m) => m.sender === personName);
  if (!personMsgs.length) {
    return `${personName} stayed quiet today while ${otherName} sent ${dayMsgs.length} messages.`;
  }

  const count = personMsgs.length;
  const pct = Math.round((count / dayMsgs.length) * 100);
  const questions = personMsgs.filter((m) => m.text.includes('?')).length;
  const late = personMsgs.filter((m) => m.hour >= 0 && m.hour <= 4).length;
  const links = personMsgs.filter((m) => /https?:\/\//i.test(m.text)).length;
  const avgLen = Math.round(personMsgs.reduce((s, m) => s + m.text.length, 0) / count);

  const hits = THEMES.map((t) => ({ ...t, n: countTheme(personMsgs, t) })).filter((t) => t.n > 0).sort((a, b) => b.n - a.n);
  const dayTopics = extractChatTopics(personMsgs, 3).topWords.map((x) => x.word);
  const started = dayMsgs[0]?.sender === personName;
  const opener = started ? `started things off at ${dayMsgs[0].time}` : `jumped in after ${otherName}`;
  const style = avgLen > 75 ? 'longer messages' : avgLen < 26 ? 'short quick texts' : 'easy back-and-forth';
  const topTheme = hits[0];
  const quotes = pickQuotesForPerson(dayMsgs, personName, topTheme?.re, 2, usedQuotes);

  for (const q of quotes) {
    const key = cleanQuote(q.m.text, 95);
    if (!contexts[key]) contexts[key] = buildContextSlice(dayMsgs, q.idx, youName, partnerName);
  }

  const unit = count === 1 ? 'text' : 'texts';
  const topicTail = dayTopics.length ? ` (${dayTopics.join(', ')})` : '';
  const themeLabel = topTheme
    ? (topTheme.key === 'love' && mode === 'family' ? 'family care & check-ins' : topTheme.label)
    : '';
  const themeBit = themeLabel ? ` leaning into ${themeLabel}` : '';
  const seed = hashStr(`${dayMsgs[0]?.date || ''}:${personName}:${count}`);
  const s1Templates = [
    `${personName} ${opener} — ${count} ${unit} (${pct}%), mostly ${style}${themeBit}${topicTail}.`,
    `${count} ${unit} from ${personName} (${pct}% of the day), starting when they ${opener}. Mostly ${style}${themeBit}${topicTail}.`,
    `${personName} accounted for ${pct}% of today (${count} ${unit}) and ${opener}, keeping things to ${style}${themeBit}${topicTail}.`,
    `Today ${personName} ${opener} and sent ${count} ${unit} (${pct}%), mostly ${style}${themeBit}${topicTail}.`,
  ];
  const s1 = s1Templates[seed % s1Templates.length];

  const q1Leads = ['Standout line', 'One line from', 'At', 'Memorable note at'];
  const q1 = quotes[0]
    ? (seed % 4 === 2
      ? `At ${quotes[0].m.time}: '${cleanQuote(quotes[0].m.text, 95)}'.`
      : `${q1Leads[seed % q1Leads.length]} ${quotes[0].m.time}: '${cleanQuote(quotes[0].m.text, 95)}'.`)
    : '';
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
  if (top === 'love' && latePct >= 30) return mode === 'family' ? 'Late-night family check-in' : 'Late-night warmth and closeness';
  if (top === 'love') return mode === 'family' ? 'Warm family care and check-ins' : 'Warm connection and affection';
  if (top === 'plans' && second === 'funny') return 'Playful banter and making plans';
  if (top === 'plans') return 'Planning ahead together';
  if (top === 'work') return mode === 'work' ? 'Focused work & study thread' : 'Trading ideas and work check-ins';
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
  const usedQuotes = new Set();
  const you_text = buildPersonNarrative(youName, partnerName, dayMsgs, youName, partnerName, { peakHour }, contexts, usedQuotes, mode);
  const partner_text = buildPersonNarrative(partnerName, youName, dayMsgs, youName, partnerName, { peakHour }, contexts, usedQuotes, mode);

  const openerName = dayMsgs[0].sender === youName ? youName : partnerName;
  const closerName = dayMsgs[total - 1].sender === youName ? youName : partnerName;
  const paceNote = volRatio >= 1.5 ? `${volRatio.toFixed(1)}x busier than average` : volRatio <= 0.55 ? 'quieter than usual' : 'at your usual pace';

  const displayThemeLabel = (t) => (t.key === 'love' && mode === 'family' ? 'family care & check-ins' : t.label);
  const topThemesText = themeHits.slice(0, 2).map(displayThemeLabel).join(' and ');
  const dayWords = extractChatTopics(dayMsgs, 4).topWords.map((x) => x.word);
  const keyQuote = pickQuotesForPerson(dayMsgs, openerName, themeHits[0]?.re, 1, usedQuotes)[0] || pickQuotesForPerson(dayMsgs, partnerName, null, 1, usedQuotes)[0];

  const daySeed = hashStr(`${dayMsgs[0]?.date || ''}:${total}`);
  const soloOpeners = [
    `${total} notes from ${dayMsgs[0].time} to ${dayMsgs[total - 1].time} (${paceNote}, busiest around ${peakHour}).`,
    `You jotted down ${total} notes between ${dayMsgs[0].time} and ${dayMsgs[total - 1].time}, peaking near ${peakHour} (${paceNote}).`,
    `A ${paceNote} day of notes: ${total} entries from ${dayMsgs[0].time} until ${dayMsgs[total - 1].time}, mostly around ${peakHour}.`,
  ];
  const duoOpeners = [
    `${openerName} started at ${dayMsgs[0].time}; last message from ${closerName} at ${dayMsgs[total - 1].time} (${total} total, ${paceNote}, busiest at ${peakHour}).`,
    `The day kicked off when ${openerName} started at ${dayMsgs[0].time}, wrapping with ${closerName} at ${dayMsgs[total - 1].time} — ${total} messages, ${paceNote}, peaking at ${peakHour}.`,
    `${openerName} started at ${dayMsgs[0].time} and you traded ${total} messages (${paceNote}) until ${closerName} closed it out at ${dayMsgs[total - 1].time}, busiest around ${peakHour}.`,
    `It ran until ${dayMsgs[total - 1].time} (${closerName}) after ${openerName} started at ${dayMsgs[0].time} — ${total} messages, ${paceNote}, with peak chatter at ${peakHour}.`,
  ];
  const readingParts = [
    mode === 'solo' ? soloOpeners[daySeed % soloOpeners.length] : duoOpeners[daySeed % duoOpeners.length],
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
  const approxWords = messages.reduce((s, m) => s + (m?.text ? String(m.text).trim().split(/\s+/).filter(Boolean).length : 0), 0);
  const approxBookPages = approxWords >= 250 ? Math.max(1, Math.round(approxWords / 250)) : 0;
  const bookAnchor = approxBookPages
    ? `That adds up to roughly ${approxWords.toLocaleString()} words — about ${approxBookPages} book ${approxBookPages === 1 ? 'page' : 'pages'} of reading.`
    : '';

  const summary = mode === 'solo'
    ? [
        `Across ${meta.dayCount} active days (${meta.startDate} to ${meta.endDate}), you logged ${meta.messageCount.toLocaleString()} entries. Overall, the busiest hour across all days was ${peakHourLabel} (${peakHourCount} entries)${topWords.length ? `, with common words including ${topWords.join(', ')}` : ''}. Busiest calendar day was ${busiest.date} (${busiest.total.toLocaleString()} entries).`,
        bookAnchor,
      ].filter(Boolean).join(' ')
    : [
        `Across ${meta.dayCount} active days (${meta.startDate} to ${meta.endDate}), ${meta.youName} (${youPct}%) and ${meta.partnerName} (${100 - youPct}%) exchanged ${meta.messageCount.toLocaleString()} messages${topWords.length ? `, with common topics including ${topWords.join(', ')}` : ''}.`,
        `Across all days combined, ${peakHourLabel} was the busiest hour (${peakHourCount} msgs total), while individual days peaked at their own times.`,
        `Busiest calendar day was ${busiest.date} (${busiest.total.toLocaleString()} msgs; ${best.date === busiest.date ? `activity index ${best.score}/10` : `highest activity index on ${best.date} at ${best.score}/10`}).`,
        bookAnchor,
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
        approxWords,
        approxBookPages,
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
