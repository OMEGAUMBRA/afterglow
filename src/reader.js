import { buildDailyScenes, summarizeDailyScenes } from './daily-scenes.js?v=152';
import { buildReadingPacket, buildFallbackReading, applyReadingSynthesis } from './reading-synthesis.js?v=152';
import { stripUrls, isLinkOnlyText } from './url-utils.js';
// Personalized 3-voice chat reading engine + Hinglish micro-topics + 6-matrix scoring + cross-day pattern detector.
import {
  buildArchivePsychology,
  classifyDayPsych,
  detectChatMode,
  PLAYFUL_RE,
  REPAIR_RE,
  STOP_WORDS,
  canonicalizeToken,
  HINGLISH_PHRASE_GLOSSES,
} from './psych-engine.js?v=152';

const STOP = STOP_WORDS;

const KEEP_SHORT_TOKENS = new Set([
  'upi', 'otp', 'cab', 'bus', 'tea', 'gym', 'pdf', 'ppt', 'doc', 'mom', 'dad',
  'fee', 'tax', 'emi', 'pin', 'atm', 'app', 'bug', 'api', 'mic', 'car', 'ola',
  'ac', 'pc', 'qr', 'pg', 'vc', 'id', 'hr', 'cv', 'rs', 'inr',
]);

// 14 granular, Hinglish-aware micro-topics (keeping 'repair' & 'hurt' keys compatible with app filters!)
const MICRO_TOPICS = [
  { key: 'money', label: 'money & UPI', weight: 1.5, re: /\b(?:upi|gpay|paytm|phonepe|bhim|qr|neft|imps|bank|account|balance|paisa|paise|rupee|rupees|rs\.?|inr|bhej(?:\s*paay[ea]?|\s*di(?:ya|ye)?|\s*do|\s*de)?|transfer|payment|paid|pay\s+kar|split|bill|rent|fee|fees|emi|salary|refund|cash|loan|udha+r|kharcha|amount|otp|pin\s+code|upi\s+code|qr\s+code|pocket\s+money)\b|₹\s*\d+/i },
  { key: 'meals', label: 'food & meal check-ins', weight: 1.35, re: /\b(?:khana|khaya|khai|kha\s+liya|kha\s+le|roti|dal|sab[zj]i|chawal|maggi|chai|coffee|tea|nashta|breakfast|lunch|dinner|tiffin|bhookh?|swiggy|zomato|cook(?:ing)?|banaya|recipe|cake|ice\s*cream|pizza|momos|biryani|hungry|eat|ate|meal)\b/i },
  { key: 'travel', label: 'travel & pickup', weight: 1.3, re: /\b(?:pahunch\w*|pohch\w*|reach(?:ed|ing)?|station|train|flight|airport|metro|bus|cab|auto|uber|ola|rapido|pick\s*up|drop\s+kar|nikal\w*|ra?ste|traffic|gate|platform|ticket|luggage|location|ghar\s+aa\w*|aa\s+gay[aei]|drive)\b/i },
  { key: 'health', label: 'health, meds & sleep', weight: 1.25, re: /\b(?:dawa(?:i|yi)?|medicine|tablet|doctor|clinic|hospital|fever|bukhar|sardi|khansi|cough|cold|headache|sar\s+dard|pet\s+dard|pain|sick|ill|bimar|beemar|tabiyat|tabiat|checkup|report|rest|aaram|neend|so\s+ja(?:o)?|soya|soyi|uth\s+jao|utha|alarm)\b/i },
  { key: 'errands', label: 'errands & deliveries', weight: 1.2, re: /\b(?:amazon|flipkart|myntra|blinkit|zepto|instamart|parcel|deliver(?:y|ed)?|order(?:ed)?|otp\s+bata|market|bazaar|bazar|dukaan|shop|kirana|doodh|paneer|fruits|le\s+aana|mangwa\w*|recharge|bill\s+pay|gas|cylinder|laundry|keys|chabi)\b/i },
  { key: 'calls', label: 'calls & voice pings', weight: 1.2, re: /\b(?:missed\s+call|call\s+me|call\s+kar|call\s+kro|call\s+back|phone\s+utha|uthao|ring(?:ing)?|network|awaz|voice\s+note|vc|video\s+call|zoom|meet\s+link|callback|baat\s+kar)\b/i },
  { key: 'study_work', label: 'work & exams', weight: 1.15, re: /\b(?:exam|exams|paper|quiz|viva|midsem|endsem|assignment|deadline|submit|submission|ppt|pptx|pdf|notes|syllabus|marks|result|grade|attendance|class|lecture|prof|sir|maam|college|hostel|library|code|coding|css|app|project|lab|build|fix|bug|deploy|office|client|meeting|interview|resume|internship|kaam|padhai)\b/i },
  { key: 'scolding', label: 'playful scolding & reminders', weight: 1.15, re: /\b(?:la[sk]?shan|lakshn|sudhar\w*|padh\s+le|time\s+pe|phir\s+se|itna\s+late|kitni\s+baar|samjhaya|daant|dant|sharam|zyada\s+mat|mat\s+kar|subah\s+uth|jaldi\s+so|jaldi\s+aa|bewakoo?f|nalayak|serious\s+ho)\b/i },
  { key: 'plans', label: 'upcoming plans', weight: 1.0, re: /\b(?:trip|weekend|saturday|sunday|goa|movie|concert|show|book(?:ing|ed)?|tickets|ghumne|bahar|milte|milna|chal\s+na|hangout|plan|plans|itinerary|venue|cafe|party|wedding|shaadi|bday|birthday)\b/i },
  { key: 'repair', label: 'making up', weight: 1.2, re: REPAIR_RE },
  { key: 'hurt', label: 'tension or distance', weight: -1.6, re: /\b(?:annoying|dry|quiet|ignore|upset|mad|angry|hurt|puzzles|cold|whatever|leave|left|block|lie|fake|pain|gussa|naraz|jhagda|seen\s+pe|reply\s+nhi|baat\s+nhi|attitude)\b/i },
  { key: 'affection', label: 'warmth & affection', weight: 1.25, re: /\b(?:love\s+(?:you|u)|ily+|miss\s+(?:you|u)|miss\s+kr|baby|babe|cute|cutie|cutest|trust|hug|kiss|sweet|adore|proud\s+of|pyaar|yaad\s+aa|jaan|dil\s+se|accha\s+lagta|apna\s+dhyan|take\s+care|beta|beti|ashirwad|blessed)\b|[❤️💕🥹🫶]/i },
  { key: 'banter', label: 'jokes & banter', weight: 1.0, re: PLAYFUL_RE },
  { key: 'stress', label: 'stress & venting', weight: -0.25, re: /\b(?:exhausted|tired|overthinking|rough|busy|disappearing|stuck|scared|cry|anxious|stressed|thak\w*|pareshan|preshan|tension|mood\s+off|man\s+nhi|ro\s+rha|ro\s+rhi|burnt?\s+out|drained|overwhelmed)\b/i },
];

const BOILERPLATE_RE = /^(?:good\s*(?:morning|night|evening)|gm|gn|ok+|okay+|hmm+|haa+n?|accha|acha|theek\s+hai|thik\s+hai|bye|take\s+care|miss\s+u|hello|hi+|hey+|yes|no|yup|nope)\W*$/i;
const CARE_WARM_RE = /\b(?:khana|khaya|nashta|roti|dawa(?:i|yi)?|medicine|tabiyat|ghar\s+pahunch\w*|pahunch\s+gay[aei]|home\s+safe|so\s+ja(?:o)?|aaram|dhyan|take\s+care|proud\s+of|thank(?:s|\s+you)?|shukriya|love\s+(?:you|u)|ily+|miss\s+(?:you|u)|glad|happy|excited|awesome|best|bless|ashirwad|dua|sorry|maaf|safe|hug|sweet|cute|beta|beti)\b|[❤️💕🥹🫶😊🥰🙏]/i;
const MONEY_CLUSTER_RE = /\b(?:rs\.?|inr|upi|gpay|phonepe|paytm|bhim|qr|neft|imps|rent|bill|split|settle|owe|paid|paise|paisa|fees?|transfer|bhej\s*paay[ea]?|emi|refund|budget|expense|kharcha|recharge|order(?:ed)?|delivery|otp|tracking|ticket(?:s)?|booking|invoice|receipt)\b|[₹$€£]/i;
const EXCL_BURST_RE = /!|\?\?/;
const EMOJI_PLAY_RE = /[😂🤣😭💀😋😜😝🤪🤭😏]/u;

const TITLE_POOLS = {
  money: {
    family: ['Quick UPI & transfer check', 'Sorting out a money transfer', 'Payment code & amount tally', 'Money & UPI ping from home'],
    friends: ['Settling up over UPI', 'Splitting costs & quick pay', 'Money & QR swap'],
    work: ['Invoice & payment follow-up', 'Budget & expense check', 'Transfer & receipt thread'],
    default: ['UPI ping & payment talk', 'Quick transfer & code check'],
  },
  meals: {
    family: ['Checking in on meals', 'What’s for dinner? check-in', 'Home food & kitchen chat', 'Mealtime check-in'],
    friends: ['Food talk & meal plans', 'Chai, snacks & lunch chat', 'Cravings & food run'],
    romantic: ['Cozy meal check-in', 'Dinner talk & cravings'],
    default: ['Quick food check-in', 'Snacks & meal chat'],
  },
  travel: {
    family: ['Safe-arrival & commute ping', 'Pickup & route coordination', 'Checking you got back okay'],
    friends: ['On-the-move location updates', 'Catching up mid-commute', 'Route & arrival check'],
    default: ['Travel timing & arrival ping', 'Commute & location update'],
  },
  health: {
    family: ['Health, meds & rest check', 'Checking you slept okay', 'Rest & tabiyat update'],
    romantic: ['Take-it-easy & sleep check-in', 'Cozy rest check-in'],
    default: ['Rest, sleep & health update', 'Checking in on how you feel'],
  },
  errands: {
    family: ['Household errands & OTPs', 'Quick shopping & delivery list', 'Groceries & parcel ping'],
    default: ['Orders, parcels & quick asks', 'Errands & delivery check'],
  },
  calls: {
    default: ['Tagging each other for a call', 'Missed call & quick callback', 'Moving things to a phone call'],
  },
  study_work: {
    work: ['Sprint notes & task triage', 'Focused work sync', 'Deadline & blocker check', 'Build progress check-in'],
    family: ['College & exam update', 'Study check-in & prep', 'Checking in on classes'],
    friends: ['Exam prep & project rant', 'Trading notes & deadlines', 'Study huddle & stress check'],
    solo: ['Solo deep-work scratchpad', 'Project notes & build log', 'Task checklist & ideas'],
  },
  scolding: {
    family: ['Gentle lecturing & reminders', 'Classic "do it on time" ping', 'Playful scolding from home', 'Parent-mode reminders'],
    friends: ['Playful roasting & reminders', 'Friendly reality check'],
    default: ['Teasing nudge & reminders', 'Gentle nudge to stay on track'],
  },
  media_drop: {
    solo: ['Saved links & quick bookmarks', 'Visual dump & reference log'],
    friends: ['Reels, photos & link drop', 'Memes & media swap', 'Trading links & voice notes'],
    family: ['Photo share & voice-note catch-up', 'Sharing snaps & clips'],
    default: ['Links & media swap', 'Photo & clip exchange'],
  },
  plans: {
    friends: ['Sketching out the next hangout', 'Weekend logistics & tickets', 'Coordinating when to meet'],
    family: ['Sorting family visit dates', 'Calendar & weekend logistics', 'Planning the next trip home'],
    romantic: ['Setting up time together', 'Planning the next outing'],
    default: ['Sketching out upcoming plans', 'Calendar & meetup check'],
  },
  affection: {
    family: ['Warm check-in from home', 'Everyday family warmth', 'Sweet ping from family'],
    romantic: ['Soft, affectionate check-in', 'Late-night closeness', 'Sweet back-and-forth'],
    friends: ['Genuine appreciation & hype', 'Warm hype & check-in'],
    default: ['Warm, caring check-in'],
  },
  banter: {
    friends: ['Fast banter & inside jokes', 'Unfiltered jokes & teasing', 'Chaotic laugh thread'],
    romantic: ['Flirty teasing & laughs', 'Playful banter & grins'],
    family: ['Light teasing at home', 'Jokes & family banter'],
    default: ['Lighthearted banter & laughs'],
  },
  stress: {
    default: ['Unpacking a tiring day', 'Rough day vent session', 'Talking through the pressure'],
  },
  repair: {
    default: ['Clearing the air calmly', 'Apology & quiet reset', 'Repairing a bumpy patch'],
  },
  hurt: {
    default: ['Short tempers & distance', 'Friction and cooler replies', 'A tense exchange'],
  },
  shift: {
    default: ['Warm start turning tense', 'Energy shifted later on', 'Mood dip mid-conversation'],
  },
  quick_ping: {
    default: ['Short logistics ping', 'Two-minute status check', 'Brief tap on the shoulder', 'Quick hello & sign-off', 'Passing nod & update'],
  },
  long_catchup: {
    default: ['Proper back-and-forth catch-up', 'Long, unhurried catch-up', 'Trading updates all day', 'Big story-trading session'],
  },
  monologue_burst: {
    default: ['One-sided update burst', 'Story-time monologue & replies', 'Long vent with quick nods'],
  },
  late_night_spiral: {
    default: ['Past-midnight chatter', 'After-hours thoughts', 'Late-night rabbit hole'],
  },
  everyday: {
    default: ['Steady back-and-forth', 'Everyday check-in & notes', 'Casual rhythm through the day', 'Low-key daily catch-up'],
  },
  solo: {
    default: ['Quick personal memo', 'Midday brain dump', 'Late-night note to self', 'Bookmarks & reminders', 'Quiet scratchpad entry'],
  },
};

function cleanQuote(text, max = 100) {
  const s = String(text || '').replace(/\s+/g, ' ').replace(/'/g, '’').trim();
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

function toMins(hhmm) {
  const [h, m] = String(hhmm || '00:00').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function median(nums) {
  if (!nums.length) return 0;
  const s = nums.slice().sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2);
}

function clamp01(x) {
  return Math.max(0, Math.min(1, x));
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

function jaccard(aSet, bSet) {
  if (!aSet.size || !bSet.size) return 0;
  let inter = 0;
  for (const x of aSet) if (bSet.has(x)) inter++;
  return inter / (aSet.size + bSet.size - inter);
}

function tokenSetOf(str) {
  const parts = normText(str).split(' ').filter((w) => w.length >= 2);
  return new Set(parts);
}

function extractDayEntities(dayMsgs) {
  const ents = [];
  const seen = new Set();
  const push = (val) => {
    const k = val.toLowerCase();
    if (!k || seen.has(k) || ents.length >= 3) return;
    seen.add(k);
    ents.push(val);
  };
  for (const m of dayMsgs) {
    const t = m.text || '';
    const moneyRe = /(?:₹\s?\d+(?:,\d+)*|\b\d+(?:,\d+)*\s?(?:rs\.?|rupees?|inr|k|hazar|lakh|baje)\b)/gi;
    let match;
    while ((match = moneyRe.exec(t))) push(match[0].trim());
    // Bare numbers paired with money/transfer verbs (e.g. "shayad 13 hi bhej paaye")
    if (/\b(?:upi|gpay|phonepe|paytm|bhej\w*|pay|transfer|send|split|code|rs|balance|cash)\b/i.test(t)) {
      const bare = t.match(/\b\d{1,6}\b/g);
      if (bare) for (const b of bare) push(b);
    }
  }
  return ents;
}

export function extractChatTopics(messages, limit = 6) {
  const counts = new Map();
  const surfCounts = new Map();
  const bigramCounts = new Map();
  let links = 0;
  const isShort = (messages?.length || 0) <= 20;

  for (const m of messages || []) {
    if (!m || !m.text) continue;
    if (/https?:\/\//i.test(m.text)) links++;
    const rawWords = stripUrls(m.text).toLowerCase().match(/[a-z][a-z0-9_]{1,}/g) || [];
    const kept = [];
    for (const raw of rawWords) {
      const canon = canonicalizeToken(raw);
      const keepShort = KEEP_SHORT_TOKENS.has(raw) || KEEP_SHORT_TOKENS.has(canon);
      if (!canon || (!keepShort && (canon.length < 3 || STOP.has(raw) || STOP.has(canon)))) {
        kept.push(null);
        continue;
      }
      // Push CANON into kept[] so "bhej paye" and "bhej paaye" merge cleanly
      kept.push(canon);
      if (canon.length >= 4 || keepShort) {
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
      if (a.length < 2 || b.length < 2) continue;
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
    .filter(([canon, c]) => c >= 2 || (isShort && KEEP_SHORT_TOKENS.has(canon) && c >= 1))
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit * 2)
    .map(([canon, count]) => {
      const sMap = surfCounts.get(canon);
      const word = sMap ? [...sMap.entries()].sort((a, b) => b[1] - a[1])[0][0] : canon;
      return { word, count };
    });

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

function pickQuotesForPerson(dayMsgs, targetSender, themeRe, limit = 2, usedTexts = new Set(), archiveCtx = null, dayIdx = 0) {
  const pool = [];
  const recent = archiveCtx?.recentQuotes || [];
  const globalCounts = archiveCtx?.globalQuoteCounts || null;

  for (let i = 0; i < dayMsgs.length; i++) {
    const m = dayMsgs[i];
    if (m.sender !== targetSender) continue;
    const t = String(m.text || '').trim();
    const isShortPunchy = (t.includes('?') || /\d|₹/.test(t) || (themeRe && themeRe.test(t))) && t.length >= 5;
    if ((!isShortPunchy && t.length < 10) || t.length > 160 || t.startsWith('<attached:') || t === '[Photo]' || isLinkOnlyText(t)) continue;
    if (BOILERPLATE_RE.test(t) && dayMsgs.length > 2) continue;
    const key = normText(t);
    if (!key || usedTexts.has(key)) continue;

    const toks = tokenSetOf(t);
    // Score: punchy bell-curve length + topic match + Q/entity anchors + cross-day dedup penalty
    const lenScore = t.length >= 20 && t.length <= 92 ? 42 : t.length < 20 ? 18 + t.length : Math.max(10, 50 - (t.length - 92) * 0.5);
    let w = lenScore;
    if (themeRe && themeRe.test(t)) w += 90;
    if (t.includes('?')) w += 30;
    if (/\d|₹/.test(t)) w += 28;
    if (m.hour >= 0 && m.hour <= 4) w += 15;

    let repeatPenalty = 0;
    for (let r = recent.length - 1; r >= 0; r--) {
      const prev = recent[r];
      if (prev.key === key || jaccard(toks, prev.tokens) >= 0.75) {
        const gap = dayIdx - prev.dateIdx;
        repeatPenalty = Math.max(repeatPenalty, gap <= 1 ? 1000 : gap <= 5 ? 260 : 80);
      }
    }
    if (globalCounts && globalCounts.has(key)) {
      repeatPenalty += 50 * globalCounts.get(key);
    }
    w -= repeatPenalty;

    pool.push({ idx: i, m, w, key, tokens: toks });
  }
  pool.sort((a, b) => b.w - a.w);
  const picked = [];
  const localSeen = new Set();
  for (const item of pool) {
    if (picked.length >= limit) break;
    if (localSeen.has(item.key)) continue;
    if (picked.some((p) => Math.abs(p.idx - item.idx) < 3)) continue;
    if (picked.some((p) => jaccard(p.tokens, item.tokens) >= 0.75)) continue;
    localSeen.add(item.key);
    picked.push(item);
  }
  for (const item of picked) {
    usedTexts.add(item.key);
    if (archiveCtx) {
      archiveCtx.recentQuotes.push({ dateIdx: dayIdx, key: item.key, tokens: item.tokens });
      if (archiveCtx.recentQuotes.length > 48) archiveCtx.recentQuotes.shift();
      archiveCtx.globalQuoteCounts.set(item.key, (archiveCtx.globalQuoteCounts.get(item.key) || 0) + 1);
    }
  }
  return picked.sort((a, b) => a.idx - b.idx);
}

function buildContextSlice(dayMsgs, idx, youName, partnerName) {
  const start = Math.max(0, idx - 8);
  const end = Math.min(dayMsgs.length, idx + 9);
  return dayMsgs.slice(start, end).map((x, k) => ({
    time: x.time,
    sender: x.sender === youName ? 'You' : x.sender,
    text: x.text.slice(0, 280),
    hit: start + k === idx,
  }));
}

export function buildDailySceneReading(messages, youName, partnerName, contexts = {}) {
  const scenes = buildDailyScenes(messages);
  for (const scene of scenes) for (const ref of scene.refs) {
    if (!contexts[ref.text]) contexts[ref.text] = buildContextSlice(messages, ref.idx, youName, partnerName);
  }
  const base = { date: messages[0]?.date || '', scenes, sceneSummary: summarizeDailyScenes(scenes) };
  const packet = buildReadingPacket(base, messages, { youName, partnerName, narrative: true });
  if (!packet.evidence.length) return base;
  const reading = buildFallbackReading(packet);
  Object.assign(contexts, reading.contexts);
  const applied = applyReadingSynthesis(base, reading);
  return { ...base, synthesis: applied.synthesis };
}

function hasPositiveOverride(txt, phraseOverrides = {}) {
  const low = txt.toLowerCase();
  for (const [w, kind] of Object.entries(phraseOverrides || {})) {
    if ((kind === 'banter' || kind === 'warm' || kind === 'neutral') && low.includes(w.toLowerCase())) return true;
  }
  return false;
}

function countTheme(msgs, theme, phraseOverrides = {}) {
  if (theme.key === 'hurt') {
    return msgs.filter((m) => theme.re.test(m.text) && !PLAYFUL_RE.test(m.text) && !hasPositiveOverride(m.text, phraseOverrides)).length;
  }
  return msgs.filter((m) => theme.re.test(m.text)).length;
}

function computePeakWindow(hourCounts) {
  let bestStart = 0;
  let bestSum = -1;
  for (let h = 0; h < 24; h++) {
    const sum = hourCounts[h] + hourCounts[(h + 1) % 24];
    if (sum > bestSum) { bestSum = sum; bestStart = h; }
  }
  const endH = (bestStart + 2) % 24;
  const label = `${String(bestStart).padStart(2, '0')}:00–${String(endH).padStart(2, '0')}:00`;
  const part = bestStart <= 4 ? 'after-midnight'
    : bestStart <= 10 ? 'morning'
    : bestStart <= 14 ? 'midday'
    : bestStart <= 17 ? 'afternoon'
    : bestStart <= 20 ? 'evening'
    : 'late-night';
  return { bestStart, label, part };
}

function computeDayMetrics(dayMsgs, fullDayMsgs, youName, partnerName, archiveCtx = null) {
  const total = dayMsgs.length;
  const openerName = dayMsgs[0].sender === youName ? youName : partnerName;
  const closerName = dayMsgs[total - 1].sender === youName ? youName : partnerName;
  const firstTime = dayMsgs[0].time;
  const lastTime = dayMsgs[total - 1].time;
  const spanMins = Math.max(0, toMins(lastTime) - toMins(firstTime));

  const replyGaps = [];
  let maxGapMins = 0;
  let gapWho = null;
  let gapAt = null;
  let maxBurstLen = 1;
  let maxBurstSender = openerName;
  let curRun = 1;
  let bursts3Plus = 0;
  let questionsYou = 0;
  let questionsPartner = 0;
  let charsYou = 0;
  let charsPartner = 0;
  let countYou = 0;
  let countPartner = 0;
  let wordsTotal = 0;
  let wordsYou = 0;
  let wordsPartner = 0;
  let playHits = 0;
  let emojiPlayHits = 0;
  let exclHits = 0;
  let warmHits = 0;
  let negHits = 0;

  const hourCounts = new Array(24).fill(0);
  for (let i = 0; i < total; i++) {
    const m = dayMsgs[i];
    const t = String(m.text || '');
    const isYou = m.sender === youName;
    const wc = t.trim() ? t.trim().split(/\s+/).length : 0;
    wordsTotal += wc;
    if (isYou) { countYou++; charsYou += t.length; wordsYou += wc; if (t.includes('?')) questionsYou++; }
    else { countPartner++; charsPartner += t.length; wordsPartner += wc; if (t.includes('?')) questionsPartner++; }
    hourCounts[m.hour || 0]++;

    if (PLAYFUL_RE.test(t)) playHits++;
    if (EMOJI_PLAY_RE.test(t)) emojiPlayHits++;
    if (EXCL_BURST_RE.test(t)) exclHits++;
    if (CARE_WARM_RE.test(t)) warmHits++;
    if (MICRO_TOPICS[10].re.test(t) && !PLAYFUL_RE.test(t)) negHits++;

    if (i > 0) {
      const diff = toMins(m.time) - toMins(dayMsgs[i - 1].time);
      if (diff > maxGapMins) { maxGapMins = diff; gapWho = isYou ? youName : partnerName; gapAt = m.time; }
      if (m.sender !== dayMsgs[i - 1].sender) {
        if (diff >= 0 && diff <= 180) replyGaps.push(diff);
        curRun = 1;
      } else {
        curRun++;
        if (curRun === 3) bursts3Plus++;
        if (curRun > maxBurstLen) { maxBurstLen = curRun; maxBurstSender = isYou ? youName : partnerName; }
      }
    }
  }

  const medianGapMins = replyGaps.length ? median(replyGaps) : null;
  const replyPace = medianGapMins === null ? 'single-turn'
    : medianGapMins <= 3 ? 'instant'
    : medianGapMins <= 20 ? 'steady'
    : medianGapMins <= 90 ? 'unhurried'
    : 'spaced';

  const avgCharsYou = countYou ? Math.round(charsYou / countYou) : 0;
  const avgCharsPartner = countPartner ? Math.round(charsPartner / countPartner) : 0;
  const avgCharsDay = total ? Math.round((charsYou + charsPartner) / total) : 0;
  const baseChars = archiveCtx?.archiveAvgChars || avgCharsDay || 1;
  const lenDeltaPct = baseChars > 0 ? Math.round(((avgCharsDay - baseChars) / baseChars) * 100) : 0;

  let mediaTotal = 0;
  for (const m of fullDayMsgs || dayMsgs) {
    if (m.isMediaOnly || (m.mediaKind && m.mediaKind !== 'none')) mediaTotal++;
  }

  const peakWindow = computePeakWindow(hourCounts);
  const lateCount = dayMsgs.filter((m) => m.hour >= 0 && m.hour <= 4).length;
  const latePct = Math.round((lateCount / Math.max(1, total)) * 100);
  const peakHour = `${String(hourCounts.indexOf(Math.max(...hourCounts))).padStart(2, '0')}:00`;

  return {
    openerName, closerName, firstTime, lastTime, spanMins,
    questionsYou, questionsPartner, questionsTotal: questionsYou + questionsPartner,
    replyGaps, medianGapMins, maxGapMins, gapWho, gapAt, replyPace,
    maxBurstLen, maxBurstSender, bursts3Plus,
    avgCharsYou, avgCharsPartner, avgCharsDay, lenDeltaPct,
    wordsTotal, wordsYou, wordsPartner, countYou, countPartner,
    playHits, emojiPlayHits, exclHits, warmHits, negHits,
    mediaTotal, peakWindow, peakHour, lateCount, latePct,
  };
}

// Find an observable exchange without assuming the reply resolved the question.
// A shared topic is required, so adjacent but unrelated messages are not linked.
function findTopicExchanges(dayMsgs) {
  const exchanges = [];
  for (let i = 0; i < dayMsgs.length - 1; i++) {
    const question = dayMsgs[i];
    if (!/[?]/.test(question.text || '') && !/\b(?:kya|kab|kaise|kyun|kyu|kitne|kitni|kahan)\b/i.test(question.text || '')) continue;
    for (let j = i + 1; j < Math.min(dayMsgs.length, i + 5); j++) {
      const reply = dayMsgs[j];
      const gap = toMins(reply.time) - toMins(question.time);
      if (gap < 0 || gap > 45) break;
      if (reply.sender === question.sender) continue;
      const shared = MICRO_TOPICS.filter(t =>
        !['hurt', 'stress', 'affection', 'banter', 'scolding', 'repair'].includes(t.key) &&
        t.re.test(question.text || '') && t.re.test(reply.text || ''));
      if (shared.length) {
        const topic = shared.sort((a, b) => b.weight - a.weight)[0];
        const score = topic.weight + (j === i + 1 ? .3 : 0) + (gap <= 10 ? .2 : 0);
        exchanges.push({ question, reply, topic, gap, score, questionIdx: i, replyIdx: j });
      }
      // Only the next other speaker's message is a candidate.
      break;
    }
  }
  return exchanges.sort((a, b) => b.score - a.score || a.questionIdx - b.questionIdx);
}

// Topic changes need repeated evidence on each side of the day.
function findTopicTransition(dayMsgs) {
  if (dayMsgs.length < 8) return null;
  const topics = MICRO_TOPICS.filter(t => !['hurt', 'stress', 'affection', 'banter', 'scolding', 'repair'].includes(t.key));
  const midpoint = Math.floor(dayMsgs.length / 2);
  const dominant = (part) => topics.map(t => ({ topic: t, count: part.filter(m => t.re.test(m.text || '')).length }))
    .filter(t => t.count >= 2)
    .sort((a, b) => b.count - a.count || b.topic.weight - a.topic.weight)[0];
  const early = dominant(dayMsgs.slice(0, midpoint));
  const late = dominant(dayMsgs.slice(midpoint));
  if (!early || !late || early.topic.key === late.topic.key) return null;
  return { early: early.topic, late: late.topic, at: dayMsgs[midpoint].time };
}

function buildPersonNarrative(personName, otherName, dayMsgs, youName, partnerName, contexts, usedQuotes, mode, phraseOverrides, archiveCtx, dayIdx, metrics, exchanges = []) {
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

  const hits = MICRO_TOPICS.map((t) => ({ ...t, n: countTheme(personMsgs, t, phraseOverrides) })).filter((t) => t.n > 0).sort((a, b) => b.n - a.n);
  const dayTopics = extractChatTopics(personMsgs, 3).topWords.map((x) => x.word);
  const started = dayMsgs[0]?.sender === personName;
  const opener = started ? `opened at ${dayMsgs[0].time}` : `replied after ${otherName}`;

  const style = avgLen > 78 ? 'longer, detailed messages'
    : (metrics.maxBurstSender === personName && metrics.maxBurstLen >= 4) ? `multi-text runs (up to ${metrics.maxBurstLen} straight)`
    : avgLen < 22 ? 'short messages'
    : 'medium-length messages';

  const topTheme = hits[0];
  const quotes = pickQuotesForPerson(dayMsgs, personName, topTheme?.re, 2, usedQuotes, archiveCtx, dayIdx);

  for (const q of quotes) {
    const key = cleanQuote(q.m.text, 95);
    if (!contexts[key]) contexts[key] = buildContextSlice(dayMsgs, q.idx, youName, partnerName);
  }

  const unit = count === 1 ? 'text' : 'texts';
  const topicTail = dayTopics.length ? ` (${dayTopics.join(', ')})` : '';
  const themeLabel = topTheme
    ? (topTheme.key === 'affection' && mode === 'family' ? 'family care & warmth' : topTheme.label)
    : '';
  const themeBit = themeLabel ? ` on ${themeLabel}` : '';
  const seedS1 = hashStr(`${dayMsgs[0]?.date || ''}:${personName}:s1`);
  const s1Templates = [
    `${personName} ${opener} — ${count} ${unit} (${pct}%), mostly ${style}${themeBit}${topicTail}.`,
    `${count} ${unit} from ${personName} (${pct}% share), who ${opener} with ${style}${themeBit}${topicTail}.`,
    `${personName} carried ${pct}% of the day (${count} ${unit}) and ${opener}, keeping it to ${style}${themeBit}${topicTail}.`,
    `Today ${personName} ${opener}: ${count} ${unit} (${pct}%), leaning toward ${style}${themeBit}${topicTail}.`,
  ];
  const s1 = s1Templates[seedS1 % s1Templates.length];

  const seedQ1 = hashStr(`${dayMsgs[0]?.date || ''}:${personName}:q1`);
  const q1Leads = ['Standout line at', 'Key quote at', `${personName} at`, 'Highlighted note at'];
  const q1 = quotes[0]
    ? `${q1Leads[seedQ1 % q1Leads.length]} ${quotes[0].m.time}: '${cleanQuote(quotes[0].m.text, 95)}'.`
    : '';
  const extra = [];
  if (questions >= 2) extra.push(`${questions} questions`);
  if (late >= 3) extra.push(`${late} after midnight`);
  if (links >= 1) extra.push(`${links} link${links > 1 ? 's' : ''}`);
  const s2 = quotes[1]
    ? `Later (${quotes[1].m.time}): '${cleanQuote(quotes[1].m.text, 95)}'${extra.length ? ` · ${extra.join(', ')}` : ''}.`
    : (extra.length ? `${extra.join(', ')}.` : '');

  const asked = exchanges.filter(e => e.question.sender === personName);
  const followed = exchanges.filter(e => e.reply.sender === personName);
  const personalExchange = asked[0] || followed[0];
  let exchangeLine = '';
  if (personalExchange && mode !== 'solo') {
    const initiated = personalExchange.question.sender === personName;
    const counterpart = initiated ? personalExchange.reply : personalExchange.question;
    const idx = initiated ? personalExchange.replyIdx : personalExchange.questionIdx;
    const quote = cleanQuote(counterpart.text, 95);
    if (!contexts[quote]) contexts[quote] = buildContextSlice(dayMsgs, idx, youName, partnerName);
    const topic = personalExchange.topic.key === 'affection' && mode === 'family'
      ? 'family care & warmth' : personalExchange.topic.label;
    exchangeLine = initiated
      ? `On ${topic}, ${personName} asked at ${personalExchange.question.time}; ${counterpart.sender} next wrote at ${counterpart.time}: '${quote}'.`
      : `On ${topic}, ${personName}'s message at ${personalExchange.reply.time} followed ${counterpart.sender}'s question: '${quote}'.`;
  }
  return [s1, q1, exchangeLine, s2].filter(Boolean).join(' ');
}

function displayShortTopic(theme, mode) {
  return theme.key === 'affection' && mode === 'family' ? 'family care' : theme.label;
}

function pickUniqueToneTag(themeHits, dayMsgs, metrics, volRatio, hasShift, mode, entities, archiveCtx, date) {
  const topKey = hasShift ? 'shift'
    : (mode === 'solo' && themeHits[0]?.key === 'study_work') ? 'study_work'
    : (metrics.mediaTotal >= 2 && metrics.mediaTotal / Math.max(1, dayMsgs.length + metrics.mediaTotal) >= 0.4) ? 'media_drop'
    : themeHits[0]?.key
    || (mode === 'solo' ? 'solo'
      : metrics.latePct >= 30 ? 'late_night_spiral'
      : metrics.maxBurstLen >= 5 && Math.min(metrics.countYou, metrics.countPartner) <= 1 ? 'monologue_burst'
      : volRatio >= 1.55 ? 'long_catchup'
      : dayMsgs.length <= 7 ? 'quick_ping'
      : 'everyday');

  const bucket = TITLE_POOLS[topKey] || TITLE_POOLS.everyday;
  const modeList = bucket[mode] || [];
  const defaultList = bucket.default || [];
  const candidates = [...new Set([...modeList, ...defaultList])];
  if (!candidates.length) candidates.push('Everyday check-in');

  const recentTitles = archiveCtx?.recentTitles || [];
  const lastTitle = recentTitles.at(-1)?.title || '';
  const lastFamily = recentTitles.at(-1)?.family || '';
  const recentSet = new Set(recentTitles.slice(-5).map((r) => r.title));
  const titleCounts = archiveCtx?.titleCounts || new Map();

  let pool = candidates.filter((t) => !recentSet.has(t));
  if (!pool.length) pool = candidates.filter((t) => t !== lastTitle);
  if (!pool.length) pool = candidates;

  // Prefer different family than the immediately preceding day when another topic also showed up
  if (lastFamily === topKey && themeHits[1] && TITLE_POOLS[themeHits[1].key]) {
    const altBucket = TITLE_POOLS[themeHits[1].key];
    const altList = [...(altBucket[mode] || []), ...(altBucket.default || [])].filter((t) => !recentSet.has(t));
    if (altList.length && themeHits[1].n >= themeHits[0]?.n * 0.5) {
      pool = altList;
    }
  }

  pool.sort((a, b) => {
    const ca = titleCounts.get(a) || 0;
    const cb = titleCounts.get(b) || 0;
    if (ca !== cb) return ca - cb;
    return hashStr(`${date}:${a}`) - hashStr(`${date}:${b}`);
  });

  let chosen = pool[0];
  // A handful of messages cannot establish a sustained rhythm.
  if (dayMsgs.length <= 3) {
    const label = themeHits[0] ? displayShortTopic(themeHits[0], mode) : '';
    const prefix = dayMsgs.length === 1 ? (mode === 'solo' ? 'One note' : 'One message') : 'Brief exchange';
    chosen = label ? `${prefix} · ${label}` : prefix;
  }
  // Guarantee adjacent-day uniqueness even on 100-day archives that exhaust a pool
  if (chosen === lastTitle || (titleCounts.get(chosen) || 0) >= 2) {
    const suffix = entities[0] ? `(${entities[0]})` : `· ${metrics.peakWindow.part}`;
    const candidateSynth = `${chosen} ${suffix}`;
    if (candidateSynth !== lastTitle) chosen = candidateSynth;
  }

  if (archiveCtx) {
    archiveCtx.recentTitles.push({ title: chosen, family: topKey });
    if (archiveCtx.recentTitles.length > 8) archiveCtx.recentTitles.shift();
    archiveCtx.titleCounts.set(chosen, (archiveCtx.titleCounts.get(chosen) || 0) + 1);
  }
  return { title: chosen, family: topKey };
}

export function computeDayMatrices(dayMetrics, totalMsgs, baselines, mode = 'friends') {
  const medMsgs = Math.max(1, baselines.medMsgs || 1);
  const medWords = Math.max(1, baselines.medWords || 1);
  const medReply = baselines.medReplyMins;
  const p90Play = Math.max(0.18, baselines.p90PlayRate || 0.18);
  const baseNet = baselines.baseWarmNet || 0;
  const baseLate = baselines.baseLatePct || 0;

  // 1. Activity & Volume (log-scaled so flood days don't crush normal days)
  const volRaw = 0.55 * (totalMsgs / medMsgs) + 0.45 * ((dayMetrics.wordsTotal || 1) / medWords);
  const volume = Math.round(clamp01(0.5 + 0.25 * Math.log2(Math.max(0.125, volRaw))) * 100);

  // 2. Warmth & Care (Empirical-Bayes damped so 1 message doesn't swing 0->100)
  const net = (dayMetrics.warmHits - 1.35 * dayMetrics.negHits) / (totalMsgs + 3);
  const warmth = Math.round(clamp01(0.5 + (net - baseNet) * 2.6 + (dayMetrics.warmHits > 0 ? 0.08 : 0) - (dayMetrics.negHits > 0 ? 0.12 : 0)) * 100);

  // 3. Balance (50/50 = 100; null for solo)
  let balance = null;
  if (mode !== 'solo') {
    const msgBal = 1 - Math.abs(dayMetrics.countYou - dayMetrics.countPartner) / Math.max(1, totalMsgs);
    const wordBal = 1 - Math.abs(dayMetrics.wordsYou - dayMetrics.wordsPartner) / Math.max(1, dayMetrics.wordsYou + dayMetrics.wordsPartner);
    balance = Math.round((0.6 * msgBal + 0.4 * wordBal) * 100);
  }

  // 4. Responsiveness (vs chat's own median reply; null if <2 turn switches)
  let responsiveness = null;
  if (dayMetrics.replyGaps.length >= 2 && medReply !== null && medReply !== undefined) {
    const ratio = (dayMetrics.medianGapMins + 1) / (medReply + 1);
    responsiveness = Math.round(clamp01(0.5 - 0.25 * Math.log2(Math.max(0.125, ratio))) * 100);
  }

  // 5. Playfulness & Banter
  const playRate = (dayMetrics.playHits + 0.35 * dayMetrics.emojiPlayHits + 0.2 * dayMetrics.exclHits) / Math.max(1, totalMsgs);
  const playfulness = Math.round(clamp01(playRate / p90Play) * 100);

  // 6. Night-Owl Factor (raw % after midnight — descriptive, never penalized)
  const nightOwl = dayMetrics.latePct;

  return {
    volume,
    warmth,
    balance,
    responsiveness,
    playfulness,
    nightOwl,
    raw: {
      words: dayMetrics.wordsTotal,
      dayMedReply: dayMetrics.medianGapMins,
      baselineReplyMins: medReply,
      playHits: dayMetrics.playHits + dayMetrics.emojiPlayHits,
      lateCount: dayMetrics.lateCount,
      lateDelta: nightOwl - baseLate,
      warmHits: dayMetrics.warmHits,
      negHits: dayMetrics.negHits,
    },
  };
}

export function rateFromMatrices(m, mode = 'friends', hasShift = false) {
  const weights = mode === 'family'
    ? { warmth: 0.35, responsiveness: 0.25, balance: 0.20, volume: 0.12, playfulness: 0.08 }
    : mode === 'work'
      ? { volume: 0.25, responsiveness: 0.25, balance: 0.25, warmth: 0.15, playfulness: 0.10 }
      : mode === 'solo'
        ? { volume: 0.45, warmth: 0.30, playfulness: 0.25 }
        : { warmth: 0.30, balance: 0.22, volume: 0.18, responsiveness: 0.15, playfulness: 0.15 };

  let sum = 0;
  let wSum = 0;
  for (const [k, w] of Object.entries(weights)) {
    const v = m[k];
    if (v === null || v === undefined) continue;
    sum += (v / 100) * w;
    wSum += w;
  }
  const base = wSum > 0 ? (sum / wSum) * 9.0 + 1.0 : 5.0;
  const shifted = hasShift ? base - 0.8 : base;
  return Number(Math.max(1.0, Math.min(10.0, shifted)).toFixed(1));
}

export function analyzeDayBehavior(dayMsgs, youName, partnerName, archiveAvg, contexts = {}, mode = 'friends', phraseOverrides = {}, opts = {}) {
  const total = dayMsgs.length;
  const fullDayMsgs = opts.fullDayMsgs || dayMsgs;
  const dayIdx = opts.dayIdx ?? 0;
  const archiveCtx = opts.archiveCtx || null;

  const metrics = computeDayMetrics(dayMsgs, fullDayMsgs, youName, partnerName, archiveCtx);
  const themeHits = MICRO_TOPICS.map((t) => ({ ...t, n: countTheme(dayMsgs, t, phraseOverrides) }))
    .filter((t) => t.n > 0)
    .sort((a, b) => (b.n * Math.max(0.5, Math.abs(b.weight))) - (a.n * Math.max(0.5, Math.abs(a.weight))));

  const mid = Math.floor(total / 2);
  const firstWarm = dayMsgs.slice(0, mid).some((m) => /\b(?:love|miss|proud|haha+)\b|😂|🥹/i.test(m.text));
  const lateTense = dayMsgs.slice(mid).filter((m) => /\b(?:annoying|upset|hurt|angry|gussa|naraz|jhagda|ignored)\b/i.test(m.text) && !PLAYFUL_RE.test(m.text) && !hasPositiveOverride(m.text, phraseOverrides));
  const hasShift = mode !== 'solo' && total >= 6 && firstWarm && lateTense.length >= 2;

  const volRatio = archiveAvg > 0 ? total / archiveAvg : 1;
  const entities = extractDayEntities(dayMsgs);

  // Hinglish phrase-level gloss hint (e.g. "a UPI/payment exchange", "playful scolding & teasing")
  // Match a gloss within a message about the leading topic, rather than the
  // first Hindi phrase anywhere in the day.
  const glossHit = themeHits[0] && dayMsgs
    .filter(m => themeHits[0].re.test(m.text || ''))
    .map(m => HINGLISH_PHRASE_GLOSSES.find(g => g.re.test(m.text || '')))
    .find(Boolean);

  // Initial score (recomputed cleanly against exact chat baselines in parser.js when available)
  const interimMatrices = computeDayMatrices(metrics, total, {
    medMsgs: Math.max(1, archiveAvg || total),
    medWords: Math.max(1, archiveAvg * 6),
    medReplyMins: metrics.medianGapMins,
    p90PlayRate: 0.25,
    baseWarmNet: 0.05,
    baseLatePct: metrics.latePct,
  }, mode);
  const score = rateFromMatrices(interimMatrices, mode, hasShift);

  const pickedTag = pickUniqueToneTag(themeHits, dayMsgs, metrics, volRatio, hasShift, mode, entities, archiveCtx, dayMsgs[0]?.date || '');
  const tone_tag = pickedTag.title;

  const exchanges = mode !== 'solo' ? findTopicExchanges(dayMsgs) : [];
  const usedQuotes = new Set();
  const you_text = buildPersonNarrative(youName, partnerName, dayMsgs, youName, partnerName, contexts, usedQuotes, mode, phraseOverrides, archiveCtx, dayIdx, metrics, exchanges);
  const partner_text = buildPersonNarrative(partnerName, youName, dayMsgs, youName, partnerName, contexts, usedQuotes, mode, phraseOverrides, archiveCtx, dayIdx, metrics, exchanges);

  const otherName = metrics.openerName === youName ? partnerName : youName;
  const paceNote = volRatio >= 1.5 ? `${volRatio.toFixed(1)}× busier than usual` : volRatio <= 0.55 ? 'quieter than usual' : 'around your normal pace';
  const displayThemeLabel = (t) => (t.key === 'affection' && mode === 'family' ? 'family care & warmth' : t.label);
  const topThemesText = themeHits.slice(0, 2).map(displayThemeLabel).join(' and ');
  const dayWords = extractChatTopics(dayMsgs, 4).topWords.map((x) => x.word);
  const keyQuote = pickQuotesForPerson(dayMsgs, metrics.openerName, themeHits[0]?.re, 1, usedQuotes, archiveCtx, dayIdx)[0]
    || pickQuotesForPerson(dayMsgs, otherName, null, 1, usedQuotes, archiveCtx, dayIdx)[0];

  const seedOpen = hashStr(`${dayMsgs[0]?.date || ''}:${total}:open`);
  const leadTopic = glossHit
    ? `${glossHit.gloss}${entities.length ? ` (mentioning ${entities[0]})` : ''}`
    : (topThemesText || (dayWords.length ? dayWords.slice(0, 2).join(' & ') : 'a casual check-in'));

  const soloOpeners = [
    `${total} entries between ${metrics.firstTime} and ${metrics.lastTime} (${paceNote}) — mostly ${leadTopic}.`,
    `A ${paceNote} personal log: ${total} notes centred on ${leadTopic}, peaking ${metrics.peakWindow.label}.`,
    `Mostly ${leadTopic} today (${total} notes, busiest window ${metrics.peakWindow.label}).`,
  ];
  const duoOpeners = [
    `Mostly ${leadTopic} — ${total} texts between ${metrics.firstTime} and ${metrics.lastTime} (${paceNote}).`,
    `${metrics.openerName} kicked off ${leadTopic} at ${metrics.firstTime}; ${total} texts traded until ${metrics.lastTime} (${paceNote}).`,
    `${total} messages across ${metrics.spanMins >= 60 ? `${Math.round(metrics.spanMins / 60)}h` : `${Math.max(1, metrics.spanMins)}m`} centred on ${leadTopic} (${paceNote}).`,
    `Peak window ${metrics.peakWindow.label}: ${metrics.openerName} and ${otherName} spent the day on ${leadTopic} (${total} texts).`,
  ];
  const readingParts = [
    mode === 'solo' ? soloOpeners[seedOpen % soloOpeners.length] : duoOpeners[seedOpen % duoOpeners.length],
  ];
  const exchange = exchanges[0] || null;
  if (total <= 3) {
    readingParts.push('This is a short snapshot, so it cannot establish a usual pattern.');
  } else if (exchange) {
    readingParts.push(`${exchange.question.sender} asked about ${displayThemeLabel(exchange.topic)} at ${exchange.question.time}; ${exchange.reply.sender}'s next message at ${exchange.reply.time} mentioned the same topic.`);
  } else if (dayWords.length) {
    readingParts.push(`Repeated words in the messages: ${dayWords.join(', ')}.`);
  }
  if (metrics.maxGapMins >= 120 && metrics.gapWho && mode !== 'solo') {
    readingParts.push(`Longest quiet pause was ~${Math.round(metrics.maxGapMins / 60)}h before ${metrics.gapWho} picked it back up at ${metrics.gapAt}.`);
  }
  if (hasShift) readingParts.push('Warm words appeared in the first half; several later messages used words associated with frustration.');
  const transition = findTopicTransition(dayMsgs);
  if (transition) {
    readingParts.push(`The earlier messages focused more on ${displayThemeLabel(transition.early)}; after roughly ${transition.at}, ${displayThemeLabel(transition.late)} appeared more often.`);
  }
  if (keyQuote) {
    const qClean = cleanQuote(keyQuote.m.text, 100);
    if (!contexts[qClean]) contexts[qClean] = buildContextSlice(dayMsgs, keyQuote.idx, youName, partnerName);
    const qSender = keyQuote.m.sender === youName ? youName : partnerName;
    readingParts.push(`${qSender} at ${keyQuote.m.time}: '${qClean}'.`);
  }

  const rhythmLine = mode === 'solo'
    ? `Average note length: ~${metrics.avgCharsDay} chars${metrics.mediaTotal ? ` · ${metrics.mediaTotal} media item(s)` : ''}.`
    : [
        metrics.medianGapMins !== null ? `Median reply ~${metrics.medianGapMins}m` : 'Single-turn exchange',
        metrics.maxBurstLen >= 4 ? `longest run ${metrics.maxBurstLen} straight from ${metrics.maxBurstSender}` : null,
      ].filter(Boolean).join(' · ') + '.';
  const detailLine = [
    metrics.questionsTotal ? `${metrics.questionsTotal} question${metrics.questionsTotal > 1 ? 's' : ''}` : null,
    Math.abs(metrics.lenDeltaPct) >= 22 ? `messages ${Math.abs(metrics.lenDeltaPct)}% ${metrics.lenDeltaPct > 0 ? 'longer' : 'shorter'} than usual` : null,
    metrics.mediaTotal ? `${metrics.mediaTotal} media item${metrics.mediaTotal > 1 ? 's' : ''}` : null,
  ].filter(Boolean).join(' · ') || (dayWords.length ? `Top words: ${dayWords.slice(0, 3).join(', ')}` : `Active window: ${metrics.peakWindow.label}`);
  const timeLine = metrics.latePct >= 20
    ? `${metrics.latePct}% landed after midnight (peak ${metrics.peakWindow.label}).`
    : `Busiest in the ${metrics.peakWindow.part} (${metrics.peakWindow.label}).`;

  const takeaways = [rhythmLine, detailLine.charAt(0).toUpperCase() + detailLine.slice(1) + '.', timeLine];

  // Keep 'hurt'/'repair' keys in topics for mood-filter compatibility
  const topics = [...new Set([
    ...dayWords.slice(0, 3),
    ...themeHits.filter((t) => t.key === 'hurt' || t.key === 'repair' || t.key === 'money' || t.key === 'scolding').map((t) => t.key),
    ...themeHits.slice(0, 2).map((t) => t.key),
  ])].slice(0, 5);
  if (!topics.length) topics.push(metrics.latePct >= 25 ? 'late-night' : 'everyday');

  const psych = classifyDayPsych(dayMsgs, youName, partnerName, metrics.latePct, hasShift, mode, {
    topTopicKey: themeHits[0]?.key || '',
    topTopicLabel: themeHits[0] ? displayThemeLabel(themeHits[0]) : '',
    medianGapMins: metrics.medianGapMins,
    maxBurstLen: metrics.maxBurstLen,
  });

    return {
    score,
    tone_tag,
    you_text,
    partner_text,
    ...buildDailySceneReading(dayMsgs, youName, partnerName, contexts),
    reading: readingParts.join(' '),
    takeaways,
    topics,
    psych,
    opener: metrics.openerName,
    hasShift,
    metrics: {
      wordsTotal: metrics.wordsTotal,
      wordsYou: metrics.wordsYou,
      wordsPartner: metrics.wordsPartner,
      countYou: metrics.countYou,
      countPartner: metrics.countPartner,
      replyGaps: metrics.replyGaps,
      medianGapMins: metrics.medianGapMins,
      playHits: metrics.playHits,
      emojiPlayHits: metrics.emojiPlayHits,
      exclHits: metrics.exclHits,
      warmHits: metrics.warmHits,
      negHits: metrics.negHits,
      lateCount: metrics.lateCount,
      latePct: metrics.latePct,
    },
    matrices: interimMatrices,
  };
}

export function detectCrossDayPatterns(days = [], messages = [], youName = 'You', partnerName = 'Partner', mode = 'friends') {
  if (!days.length) return [];
  const patterns = [];
  const dayNum = (d) => Math.floor(new Date(`${d}T00:00:00Z`).getTime() / 86400000);
  const medMsgs = Math.max(1, median(days.map((d) => d.total || 0)));

  // 1. Money & Logistics Cluster Days (works >= 3 days)
  const moneyDays = [];
  for (const d of days) {
    const dayText = (d.moments || []).join(' ') + ' ' + (d.reading || '');
    const hits = (dayText.match(new RegExp(MONEY_CLUSTER_RE.source, 'gi')) || []).length;
    if (d.topics?.includes('money') || hits >= 2) moneyDays.push(d.date);
  }
  if (moneyDays.length >= 2) {
    patterns.push({
      id: 'money-logistics',
      kind: 'money',
      icon: '💸',
      title: 'Money & UPI Cluster Days',
      summary: `${moneyDays.length} day(s) focused on money, UPI, bills, or transfers — practical logistics rather than mood dips.`,
      metric: `${moneyDays.length} day${moneyDays.length > 1 ? 's' : ''}`,
      evidenceDates: moneyDays.slice(0, 4),
      confidence: moneyDays.length >= 3 ? 'strong' : 'moderate',
    });
  }

  // 2. Tension -> Bounce-Back Pairs (works >= 3 days)
  const bouncePairs = [];
  const bounceGaps = [];
  for (let i = 0; i < days.length; i++) {
    const d = days[i];
    const isLow = (d.score < 4.5 || d.topics?.includes('hurt') || (d.matrices?.warmth <= 38 && (d.matrices?.raw?.negHits || 0) >= 1));
    if (!isLow) continue;
    for (let j = i + 1; j < Math.min(days.length, i + 3); j++) {
      const nxt = days[j];
      if (nxt.score - d.score >= 1.8 || nxt.topics?.includes('repair')) {
        bouncePairs.push({ from: d.date, to: nxt.date, jump: +(nxt.score - d.score).toFixed(1) });
        bounceGaps.push(dayNum(nxt.date) - dayNum(d.date));
        break;
      }
    }
  }
  if (bouncePairs.length >= 1 && days.length >= 3) {
    const avgJump = (bouncePairs.reduce((s, x) => s + Math.max(0, x.jump), 0) / bouncePairs.length).toFixed(1);
    patterns.push({
      id: 'tension-bounce',
      kind: 'repair',
      icon: '🔁',
      title: 'Quick Bounce-Back After Tense Days',
      summary: `${bouncePairs.length} tense day(s) recovered within ~${median(bounceGaps)} day(s), climbing about +${avgJump} pts on average.`,
      metric: `${median(bounceGaps)}d avg recovery`,
      evidenceDates: bouncePairs.slice(0, 2).flatMap((p) => [p.from, p.to]),
      confidence: bouncePairs.length >= 2 ? 'strong' : 'moderate',
    });
  }

  if (days.length < 5) return patterns;

  // 3. Weekend Spike vs Weekday Check-Ins
  const wknd = days.filter((d) => { const dow = new Date(`${d.date}T00:00:00Z`).getUTCDay(); return dow === 0 || dow === 6; });
  const wkdy = days.filter((d) => { const dow = new Date(`${d.date}T00:00:00Z`).getUTCDay(); return dow >= 1 && dow <= 5; });
  if (wknd.length >= 2 && wkdy.length >= 4) {
    const avgW = wknd.reduce((s, d) => s + d.total, 0) / wknd.length;
    const avgD = wkdy.reduce((s, d) => s + d.total, 0) / wkdy.length;
    const ratio = avgW / Math.max(1, avgD);
    if (ratio >= 1.4 || ratio <= 0.7) {
      const weekendMore = ratio >= 1.4;
      patterns.push({
        id: 'weekend-vs-weekday',
        kind: 'rhythm',
        icon: weekendMore ? '🎉' : '📅',
        title: weekendMore ? 'Weekend Spike vs Weekday Pings' : 'Weekday-Heavy Rhythm',
        summary: weekendMore
          ? `Weekends average ${Math.round(avgW)} msgs vs ${Math.round(avgD)} on weekdays (${ratio.toFixed(1)}× busier).`
          : `Weekdays average ${Math.round(avgD)} msgs vs ${Math.round(avgW)} on weekends — your talk peaks mid-week.`,
        metric: `${weekendMore ? ratio.toFixed(1) : (1 / ratio).toFixed(1)}× split`,
        evidenceDates: (weekendMore ? wknd : wkdy).slice().sort((a, b) => b.total - a.total).slice(0, 3).map((d) => d.date),
        confidence: Math.abs(ratio - 1) >= 0.65 ? 'strong' : 'moderate',
      });
    }
  }

  // 4. Care-Loop Streak
  let bestStreak = [];
  let cur = [];
  for (let i = 0; i < days.length; i++) {
    const d = days[i];
    const warmOk = ((d.matrices?.raw?.warmHits || 0) >= 1 && (d.matrices?.raw?.negHits || 0) === 0);
    if (warmOk) {
      if (!cur.length || dayNum(d.date) - dayNum(cur.at(-1).date) <= 2) cur.push(d);
      else cur = [d];
      if (cur.length > bestStreak.length) bestStreak = cur.slice();
    } else cur = [];
  }
  if (bestStreak.length >= 3) {
    patterns.push({
      id: 'care-loop-streak',
      kind: 'warmth',
      icon: '💛',
      title: 'Care-Loop Streak',
      summary: `${bestStreak.length} active days in a row of warm check-ins (${bestStreak[0].date} → ${bestStreak.at(-1).date}).`,
      metric: `${bestStreak.length} days`,
      evidenceDates: [bestStreak[0].date, bestStreak.at(-1).date],
      confidence: bestStreak.length >= 5 ? 'strong' : 'moderate',
    });
  }

  // 5. Quiet Stretch -> Big Catch-Up Rebound
  const rebounds = [];
  for (let i = 1; i < days.length; i++) {
    const gap = dayNum(days[i].date) - dayNum(days[i - 1].date);
    if ((gap >= 3 || (i >= 2 && days[i - 1].total <= medMsgs * 0.5 && days[i - 2].total <= medMsgs * 0.5)) && days[i].total >= Math.max(12, medMsgs * 1.75)) {
      rebounds.push({ date: days[i].date, ratio: days[i].total / medMsgs, gap });
    }
  }
  if (rebounds.length >= 1) {
    const topR = rebounds.sort((a, b) => b.ratio - a.ratio)[0];
    patterns.push({
      id: 'quiet-rebound',
      kind: 'rhythm',
      icon: '⚡',
      title: 'Quiet Stretch → Catch-Up Rebound',
      summary: topR.gap >= 3
        ? `After a ${topR.gap - 1}-day quiet gap, ${topR.date} jumped back to ${topR.ratio.toFixed(1)}× your usual volume.`
        : `Following two quiet days, ${topR.date} rebounded to ${topR.ratio.toFixed(1)}× your typical message count.`,
      metric: `${topR.ratio.toFixed(1)}× rebound`,
      evidenceDates: [topR.date],
      confidence: topR.ratio >= 2.2 ? 'strong' : 'moderate',
    });
  }

  // 6. Late-Night Drift (requires >= 8 days)
  if (days.length >= 8) {
    const half = Math.floor(days.length / 2);
    const pctLate = (slice) => {
      const tot = slice.reduce((s, d) => s + d.total, 0) || 1;
      const late = slice.reduce((s, d) => s + (d.rhythm?.late_count || 0), 0);
      return Math.round((late / tot) * 100);
    };
    const l1 = pctLate(days.slice(0, half));
    const l2 = pctLate(days.slice(half));
    if (Math.abs(l2 - l1) >= 12) {
      patterns.push({
        id: 'late-night-drift',
        kind: 'clock',
        icon: '🌙',
        title: l2 > l1 ? 'Shifting Later Into the Night' : 'Moving Earlier in the Day',
        summary: `After-midnight chatting moved from ${l1}% earlier on to ${l2}% more recently (${l2 > l1 ? '+' : ''}${l2 - l1} pts).`,
        metric: `${l2 > l1 ? '+' : ''}${l2 - l1} pts`,
        evidenceDates: days.slice(half).sort((a, b) => (b.rhythm?.late_pct || 0) - (a.rhythm?.late_pct || 0)).slice(0, 2).map((d) => d.date),
        confidence: Math.abs(l2 - l1) >= 20 ? 'strong' : 'moderate',
      });
    }
  }

  // 7. Topic Evolution (early half vs recent half)
  if (days.length >= 7 && messages.length >= 40) {
    const splitDate = days[Math.floor(days.length / 2)].date;
    const earlyMsgs = messages.filter((m) => m.date < splitDate && !m.isMediaOnly);
    const lateMsgs = messages.filter((m) => m.date >= splitDate && !m.isMediaOnly);
    if (earlyMsgs.length >= 15 && lateMsgs.length >= 15) {
      const eTop = extractChatTopics(earlyMsgs, 5).topWords.map((x) => x.word);
      const lTop = extractChatTopics(lateMsgs, 5).topWords.map((x) => x.word);
      const fading = eTop.filter((w) => !lTop.includes(w)).slice(0, 3);
      const rising = lTop.filter((w) => !eTop.includes(w)).slice(0, 3);
      if (fading.length && rising.length) {
        patterns.push({
          id: 'topic-evolution',
          kind: 'topics',
          icon: '📈',
          title: 'How Topics Shifted Over Time',
          summary: `Early on you talked more about ${fading.join(', ')}; more recently it shifted to ${rising.join(', ')}.`,
          metric: 'Early → Now',
          evidenceDates: [days[0].date, days.at(-1).date],
          confidence: 'moderate',
        });
      }
    }
  }

  // 8. Who Starts Conversations Over Time
  if (mode !== 'solo' && days.length >= 8) {
    const half = Math.floor(days.length / 2);
    const shareOpen = (slice) => {
      let yOpen = 0;
      let valid = 0;
      for (const d of slice) {
        if (d.opener) { valid++; if (d.opener === youName) yOpen++; }
        else if (d.reading && d.reading.startsWith(youName)) { valid++; yOpen++; }
      }
      return valid ? Math.round((yOpen / valid) * 100) : 50;
    };
    const o1 = shareOpen(days.slice(0, half));
    const o2 = shareOpen(days.slice(half));
    if (Math.abs(o2 - o1) >= 18) {
      patterns.push({
        id: 'initiator-shift',
        kind: 'balance',
        icon: '⚖️',
        title: 'Initiator Shift Over Time',
        summary: `${youName} kicked off more early days (${o1}%), then ${partnerName} / recent balance moved to ${o2}% (${o2 > o1 ? '+' : ''}${o2 - o1} pts).`,
        metric: `${o1}% → ${o2}%`,
        evidenceDates: [days[0].date, days.at(-1).date],
        confidence: Math.abs(o2 - o1) >= 28 ? 'strong' : 'moderate',
      });
    }
  }

  return patterns.slice(0, 6);
}

export function buildLocalArc(days, story, meta, messages = [], mode = 'friends', phraseOverrides = {}) {
  if (!days.length) return null;
  const dayNum = (d) => Math.floor(new Date(`${d}T00:00:00Z`).getTime() / 86400000);

  const ratedDays = days.filter(d => Number.isFinite(d.score));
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
    const diff = Number.isFinite(days[i].score) && Number.isFinite(days[i - 1].score) ? days[i].score - days[i - 1].score : 0;
    if (diff < maxDrop) {
      maxDrop = diff;
      whiplashDay = days[i];
    }
  }

  const best = ratedDays.slice().sort((a, b) => b.score - a.score || b.total - a.total)[0] || null;
  const busiest = days.slice().sort((a, b) => b.total - a.total)[0];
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
        `Busiest calendar day was ${busiest.date} (${busiest.total.toLocaleString()} msgs; ${!best ? 'no conversation rating' : best.date === busiest.date ? `day rating ${best.score}/10` : `highest day rating on ${best.date} at ${best.score}/10`}).`,
        bookAnchor,
        topPhrase?.total ? `Tracked phrase "${topPhrase.label}" appeared ${topPhrase.total} times (${meta.youName} ${topPhrase.you}, ${meta.partnerName} ${topPhrase.partner}).` : '',
      ].filter(Boolean).join(' ');

  const psychResult = buildArchivePsychology(days, messages, meta.youName, meta.partnerName, mode, topTopics, phraseOverrides);
  const crossDayPatterns = detectCrossDayPatterns(days, messages, meta.youName, meta.partnerName, mode);

  return {
    arc: {
      summary,
      mode,
      topTopics: topWords,
      metrics: {
        longestStreak: maxStreak,
        biggestFlood: { date: busiest.date, total: busiest.total },
        peakWarmth: best ? { date: best.date, score: best.score } : null,
        nightOwlAvg: avgLate,
        approxWords,
        approxBookPages,
        whiplash: whiplashDay && Math.abs(maxDrop) >= 2.0 ? { date: whiplashDay.date, drop: Number(maxDrop.toFixed(1)) } : null,
      },
      turning_points: [
        `${busiest.date}: Busiest day (${busiest.total} msgs)`,
        best && best.date !== busiest.date ? `${best.date}: Highest day rating (${best.score}/10)` : null,
        whiplashDay && Math.abs(maxDrop) >= 2.0 ? `${whiplashDay.date}: Largest single-day dip (${maxDrop.toFixed(1)} pts)` : null,
      ].filter(Boolean),
    },
    psychResult,
    crossDayPatterns,
  };
}

export { detectChatMode };
