// Afterglow Mirror Report — 100% free, zero-server, anti-hallucination relationship/chat reflection engine.
// Supports instant offline forensic synthesis, 3 distinct voices (mirror, warmth, coach),
// full-timeline stratified AI packets, copy-paste JSON import, and verbatim quote verification.
import { runPrompt, extractJson, describeProvider } from './ai-engine.js?v=284';
import { buildDeepReport } from './deep-patterns.js?v=284';
import { summarizeConversationTopics } from './conversation-semantics.js?v=183';
import { stripUrls, isLinkOnlyText } from './url-utils.js';
import { isMetaNoiseText, FILLER_RE } from './daily-scenes.js?v=183';
import { detectChatMode } from './psych-engine.js?v=276';
import { AMPLIFIER_RULES } from './ai-amplifier.js?v=242';

export const MIRROR_REPORT_VERSION = 1;
export const MIRROR_VOICES = ['mirror', 'warmth', 'coach'];

const EXTRA_NOISE_RE = /^(?:(?:you|.+?)\s+(?:sent|shared|forwarded|liked|loved|laughed at|emphasized|disliked|questioned)\s+(?:a|an)\s+(?:attachment|reel|post|story|link|photo|video|message|sticker|audio|voice\s*note|voice\s*message|gif|media|file|contact|location|clip)\.?|(?:sent|shared)\s+(?:a|an)\s+(?:reel|post|story|photo|video|link|sticker|voice\s*(?:note|message)|audio|media|gif|clip|contact|attachment)\b.*|.+\s+has\s+invited\s+you\s+to\s+join\s+(?:a|the)\s+(?:blend|playlist|group|jam|session|room)\b.*|instagram[\s_]+user(?:\s*\d+)?|this\s+(?:message|story|reel|post|content|attachment)\s+is\s+(?:no longer\s+)?unavailable\.?|attachment\s+unavailable\.?|message\s+unavailable\.?|waiting\s+for\s+this\s+message\.?|tap\s+to\s+retry\.?|video\s+chat\s+(?:started|ended|missed)\.?|missed\s+(?:a\s+)?(?:call|video\s+chat|audio\s+call|voice\s+call)\.?|started\s+a\s+video\s+chat\.?|pinned\s+a\s+message\.?|you\s+unsent\s+a\s+message\.?|null|undefined)$/i;

const MIRROR_STOPWORDS = new Set((
  'the and for you that with this have from not but are was were your they their them what when where which who whom whose how why can could would should shall will may might must just really like good great best better bad worse got get gets getting going gone been being also into about over after before more most some any all out off too very now then than here there its our ours his her hers she him yes yeah yea yep yup nah nope okay ok okie okey alright aight sure fine hmm hm haa haan hai hain tha thi hey hello hi bye goodnight morning night afternoon evening today tomorrow yesterday tonight much many few both each every one two three still know knew known think thought feel felt want wanted need needed make made making time times back well come came coming let lets say said saying tell told see saw seen look looking even way right left same other another such only own next last first second third new old big small long short little high low end put run set try tried ask asked call called keep kept give gave take took wait waiting done doing did does has had never always ever already often sometimes usually maybe probably actually literally basically honestly seriously totally completely absolutely pretty quite rather almost barely hardly nearly though although because since while until unless during within without against between through under around along across ' +
  'dont cant wont didnt isnt arent wasnt werent doesnt hasnt havent hadnt wouldnt couldnt shouldnt youre ive ill youve youll youd thats theres whats hes shes theyre weve aint gonna wanna gotta kinda sorta alot ' +
  'bro bruh dude man guy guys girl lol lmao lmfao rofl omg tbh ngl fr rn idk idc ikr pls plz thx ty tysm thanks thank sry btw fyi asap lmk brb gtg ttyl smh nvm ' +
  'http https www com org net io co in reel reels instagram insta youtube youtu spotify tiktok twitter reddit facebook whatsapp snapchat telegram link links attachment attached liked reacted message messages unsent deleted omitted media photo photos video videos audio voice note sticker gif image forwarded shared unavailable send sent null undefined file ' +
  'kya kyu kyun kyuki kyunki nahi nahin nhi nai naii ha han na naa thik theek acha accha achha yaar yar yaara bhai bhi toh aur par lekin magar mein main mujhe mujhse mera meri mere tera teri tere tujhe tujhse tum tumhe tumhara tumhari tumhare aap aapka aapki aapke apna apni apne hum hume humara humari humare uska uski usko usse unka unki unko unse iska iski isko yeh ye woh wo koi kuch sab sabhi saare abhi phir fir baad pehle pahle kar kro karo karna krna karta karti karte kiya diya liya gaya gayi gaye raha rahi rahe rha rhi rhe hoga hogi hoge hota hoti hote hua hui hue hun hoon hu wala wali wale bhot bohot bahut zyada zada thoda thodi thode bas bass oye oi abe abey arre are arey waise vaise aise jaise sirf lag laga lagi lage raho sakta sakti sakte chahiye chaiye padega padegi hogya hogaya hogayi idhar udhar yaha yahan waha wahan jab tab kab agar tak saath sath bina kaisa kaisi kaise kaha kahan kaun kitna kitni kitne matlab mtlb samajh smjh samjha samjhi dekh dekho deko suno sun bolo bol bola boli bata batao btao pata pta puch puche soch socha sochi aaj kal parso din raat subah shaam waqt samay jao aao aaja chal chalo ruk ruko mat sahi galat bilkul pakka sach sachi sacchi baat bat baatein kaam kam de do le lo ja aa re ji jee beta beti ' +
  'dena dene denge dengi deta deti dete dega degi dedu dede dedena lena lene lenge lengi leta leti lete lega legi lelu lele bhej bheja bheji bheje bhejo bhejna bhejne bhejenge bhejunga bhejungi aana aane aaya aayi aaye aaunga aaungi jayega jayegi jaunga jaungi jana jaana jane jaane rakh rakha rakhi rakhe rakho rakhna rakhne mil mila mili mile milna milne milenge pad pada padi pade padna padne reh rehna rehne rahiye hona hone karenge karunga karungi krte krti krta krne acche ache achhe baje aaspas aaspaas subha sham dophar dopahar jaldi aaram aram zaroor zarur seedha sidha khana khaya khayi kha sona sone soya soyi uth utha uthi uthna padh padha padhna bolna kehna keh kaha kahi sunna dekhna samajhna puchna pooch poochna batana maang mang waala waali waale kuchh cheez chiz jada jyada bura buri ekdum ekdam behen didi bhaiya ghar'
).split(/\s+/).filter(Boolean));

const DRY_RE = /^(?:ok(?:ay)?|k+|kk+|hm+|hmm+|ha+|haa+n?|nah+|nope|yep|yup|yeah?|ya|nice|cool|fine|sure|idk|alr|aight|alright|oh+|ah+|lol+|lmao+|accha|acha|theek|thik)\W*$/i;
const APOLOGY_RE = /\b(?:i(?:'m| am)\s+sorry|sorry|my\s+bad|apologi[sz]\w*|forgive|didn'?t\s+mean|maaf|meri\s+galti|galti\s+ho|bura\s+mat\s+maan)\b/i;
const WARMTH_RE = /\b(?:miss(?:ed|ing)?\s+(?:you|u|talking|home|ghar)|proud\s+of|thank\s+you|thanks|grateful|appreciate|love\s+(?:you|u|this|talking)|care\s+about|glad\s+you|reached\s+home|take\s+care|rest\s+well|sleep\s+well|khana\s+khaya|yaad\s+aa|shukriya|khush|sukoon|safe\s+trip|always\s+here)\b/i;
const FRICTION_RE = /\b(?:whatever|never\s*mind|nvm|leave\s+it|forget\s+it|annoyed|upset|frustrated|tired\s+of|sick\s+of|why\s+did\s+you|you\s+never|you\s+always|don'?t\s+care|gussa|naraz|chhod(?:o)?|rehne\s+de|pareshan|jhagda|galat|bura\s+laga|thak\s+gaya|thak\s+gayi)\b/i;

function dayMs(iso) {
  const s = String(iso || '');
  const y = Number(s.slice(0, 4)) || 2020;
  const m = Number(s.slice(5, 7)) || 1;
  const d = Number(s.slice(8, 10)) || 1;
  return Date.UTC(y, m - 1, d);
}

function getHour(m) {
  if (Number.isFinite(m?.hour) && m.hour >= 0 && m.hour < 24) return m.hour;
  const t = String(m?.time || '');
  const c = t.indexOf(':');
  if (c <= 0) return 0;
  const h = Number(t.slice(0, c));
  return Number.isFinite(h) && h >= 0 && h < 24 ? h : 0;
}

function getTs(m) {
  if (Number.isFinite(m?.ts) && m.ts > 0) return m.ts;
  const t = String(m?.time || '');
  const c = t.indexOf(':');
  const mi = c >= 0 ? (Number(t.slice(c + 1, c + 3)) || 0) : 0;
  return dayMs(m?.date) + (getHour(m) * 60 + mi) * 60000;
}

function cleanMessageText(m) {
  if (!m || m.isMediaOnly || !m.sender) return '';
  const raw = String(m.text || '').replace(/\s+/g, ' ').trim();
  if (!raw || raw.length < 2) return '';
  if (isMetaNoiseText(raw) || EXTRA_NOISE_RE.test(raw)) return '';
  if (isLinkOnlyText(raw)) return '';
  const stripped = stripUrls(raw).trim();
  if (!stripped || stripped.length < 2) return '';
  if (isMetaNoiseText(stripped) || EXTRA_NOISE_RE.test(stripped)) return '';
  return stripped;
}

function clipText(str, max = 180) {
  const s = stripUrls(String(str || '').replace(/\s+/g, ' ').trim());
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  const sp = cut.lastIndexOf(' ');
  return `${sp > max * 0.6 ? cut.slice(0, sp) : cut}…`;
}

function fmtMinutes(mins) {
  if (!Number.isFinite(mins) || mins <= 0) return '<1m';
  if (mins < 60) return `${Math.round(mins)}m`;
  const h = mins / 60;
  if (h < 48) return `${h.toFixed(h < 10 ? 1 : 0)}h`;
  return `${Math.round(h / 24)}d`;
}

function fmtShortDate(iso) {
  const s = String(iso || '');
  if (s.length < 10) return s;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const mo = Number(s.slice(5, 7));
  const d = Number(s.slice(8, 10));
  if (!mo || !d || mo < 1 || mo > 12) return s;
  return `${months[mo - 1]} ${d}`;
}

function medianOf(nums) {
  if (!nums.length) return 0;
  const s = nums.slice().sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function wordCount(text) {
  const t = String(text || '').trim();
  return t ? t.split(/\s+/).length : 0;
}

function resolveChatMode(clean, youName, partnerName, meta) {
  const explicit = String(meta?.modeOverride || meta?.mode || '').toLowerCase();
  if (explicit === 'family' || explicit === 'friends' || explicit === 'colleague' || explicit === 'work' || explicit === 'romantic' || explicit === 'solo') {
    return explicit;
  }
  if (!clean.length) return 'friends';
  const sample = clean.length <= 4000
    ? clean
    : Array.from({ length: 4000 }, (_, i) => clean[Math.floor((i * clean.length) / 4000)]);
  return detectChatMode(sample, youName, partnerName || youName);
}

function computeLongestStreak(dateSet) {
  if (!dateSet.size) return 0;
  const sorted = [...dateSet].filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
  if (!sorted.length) return 0;
  let best = 1;
  let cur = 1;
  for (let i = 1; i < sorted.length; i++) {
    const diff = Math.round((dayMs(sorted[i]) - dayMs(sorted[i - 1])) / 86400000);
    if (diff === 1) {
      cur++;
      if (cur > best) best = cur;
    } else if (diff > 1) {
      cur = 1;
    }
  }
  return best;
}

function msgRichnessScore(m) {
  const t = m.text;
  const wc = wordCount(t);
  if (FILLER_RE.test(t) || DRY_RE.test(t)) return -4;
  let score = 0;
  if (t.length >= 26 && t.length <= 170) score += 4;
  else if (t.length >= 14) score += 2.2;
  else if (t.length >= 8) score += 0.8;
  score += Math.min(3.5, Math.max(0, wc - 3) * 0.45);
  if (t.includes('?')) score += 1.2;
  if (APOLOGY_RE.test(t)) score += 1.8;
  if (WARMTH_RE.test(t)) score += 1.5;
  if (FRICTION_RE.test(t)) score += 1.6;
  return score;
}

function pickStratifiedSlice(clean, startIdx, endIdx, targetCount = 12) {
  const sliceLen = endIdx - startIdx;
  if (sliceLen <= 0) return [];
  const candidates = [];
  const step = Math.max(1, Math.floor(sliceLen / 350));
  for (let i = startIdx; i < endIdx; i += step) {
    const m = clean[i];
    if (!m) continue;
    const score = msgRichnessScore(m);
    if (score >= 1.5) candidates.push({ idx: i, m, score });
  }
  if (!candidates.length) {
    for (let i = startIdx; i < endIdx && candidates.length < targetCount; i += Math.max(1, Math.floor(sliceLen / targetCount))) {
      if (clean[i]) candidates.push({ idx: i, m: clean[i], score: 0 });
    }
  }
  // Pick top-scoring messages while keeping chronological diversity across the segment
  const picked = [];
  const chosenDates = new Map();
  candidates.sort((a, b) => b.score - a.score);
  for (const c of candidates) {
    const used = chosenDates.get(c.m.date) || 0;
    if (used >= 2 && candidates.length > targetCount * 1.5) continue;
    picked.push(c);
    chosenDates.set(c.m.date, used + 1);
    if (picked.length >= targetCount) break;
  }
  picked.sort((a, b) => a.idx - b.idx);
  return picked.map(({ m }) => ({
    date: m.date || '',
    time: m.time || '',
    sender: m.sender,
    text: clipText(m.text, 180),
  }));
}

function buildCleanRecords(messages = []) {
  const clean = [];
  const counts = new Map();
  let prevTs = -Infinity;
  let outOfOrder = false;
  for (let i = 0; i < messages.length; i++) {
    const m = messages[i];
    const text = cleanMessageText(m);
    if (!text) continue;
    const ts = getTs(m);
    if (ts < prevTs) outOfOrder = true;
    prevTs = ts;
    clean.push({
      date: m.date || '',
      time: m.time || '',
      hour: getHour(m),
      ts,
      sender: m.sender,
      text,
    });
    counts.set(m.sender, (counts.get(m.sender) || 0) + 1);
  }
  if (outOfOrder) clean.sort((a, b) => a.ts - b.ts);
  return { clean, counts };
}

function normalizeQuoteForMatch(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[\u2018\u2019\u201a\u201b`´]/g, "'")
    .replace(/[\u201c\u201d\u201e\u201f]/g, '"')
    .replace(/\u2026/g, '...')
    .replace(/\.{3,}/g, ' ')
    .replace(/["'“”‘’]+/g, '')
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function analyzeInternal(messages = [], days = [], meta = {}, extraContext = '') {
  const { clean, counts } = buildCleanRecords(Array.isArray(messages) ? messages : []);
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([n]) => n);
  const A = (meta?.youName && counts.has(meta.youName)) ? meta.youName : (meta?.youName || ranked[0] || 'You');
  const B = (meta?.partnerName && meta.partnerName !== A && (counts.has(meta.partnerName) || !ranked.find((s) => s !== A)))
    ? meta.partnerName
    : (ranked.find((s) => s !== A) || '');

  const mode = resolveChatMode(clean, A, B || A, meta);
  const isSolo = mode === 'solo' || !B || B === A;

  const deep = clean.length ? buildDeepReport(messages, days, { ...meta, mode, youName: A, partnerName: B || A }) : null;

  const per = {
    [A]: { count: 0, chars: 0, words: 0, starts4h: 0, reinit12h: 0, reinit24h: 0, replies: [], turns: 0, doubleTurns: 0, maxBurst: 0, questions: 0, apologies: 0, warmth: 0, friction: 0, late: 0, unansweredQ: 0 },
  };
  if (!isSolo) {
    per[B] = { count: 0, chars: 0, words: 0, starts4h: 0, reinit12h: 0, reinit24h: 0, replies: [], turns: 0, doubleTurns: 0, maxBurst: 0, questions: 0, apologies: 0, warmth: 0, friction: 0, late: 0, unansweredQ: 0 };
  }
  const getPer = (sender) => {
    if (per[sender]) return per[sender];
    if (isSolo) return per[A];
    return null;
  };

  const dayCounts = new Map();
  const dateSet = new Set();

  let lateCount = 0;
  let longestGapMs = 0;
  let longestGapBefore = null;
  let longestGapAfter = null;
  let gapCount24h = 0;
  let prev = null;
  let runSender = null;
  let runLen = 0;
  let runHasQ = false;

  const warmthSamples = [];
  const frictionSamples = [];
  const apologySamples = [];
  const questionSamples = [];
  const bestByA = [];
  const bestByB = [];

  for (let i = 0; i < clean.length; i++) {
    const m = clean[i];
    const sp = getPer(m.sender);
    const wc = wordCount(m.text);
    const isQ = m.text.includes('?') || m.text.includes('？');
    const isLate = m.hour >= 22 || m.hour < 4;
    const isWarm = WARMTH_RE.test(m.text);
    const isFric = FRICTION_RE.test(m.text);
    const isApol = APOLOGY_RE.test(m.text);
    const qScore = msgRichnessScore(m);

    if (m.date) {
      dateSet.add(m.date);
      dayCounts.set(m.date, (dayCounts.get(m.date) || 0) + 1);
    }
    if (isLate) lateCount++;

    if (sp) {
      sp.count++;
      sp.chars += m.text.length;
      sp.words += wc;
      if (isQ) sp.questions++;
      if (isLate) sp.late++;
      if (isApol) sp.apologies++;
      if (isWarm) sp.warmth++;
      if (isFric) sp.friction++;
    }

    const pushBounded = (arr, item, max) => {
      if (arr.length < max) arr.push(item);
      else {
        let minIdx = 0;
        for (let k = 1; k < arr.length; k++) {
          if (arr[k].score < arr[minIdx].score) minIdx = k;
        }
        if (item.score > arr[minIdx].score) arr[minIdx] = item;
      }
    };
    if (isWarm && qScore >= 1.5) pushBounded(warmthSamples, { ...m, score: qScore + 1 }, 24);
    if (isFric && qScore >= 1.2) pushBounded(frictionSamples, { ...m, score: qScore + 1.2 }, 24);
    if (isApol && qScore >= 0.8) pushBounded(apologySamples, { ...m, score: qScore + 1 }, 18);
    if (isQ && qScore >= 2.2) pushBounded(questionSamples, { ...m, score: qScore }, 18);
    if (m.sender === A && qScore >= 2.5) pushBounded(bestByA, { ...m, score: qScore }, 30);
    if (!isSolo && m.sender === B && qScore >= 2.5) pushBounded(bestByB, { ...m, score: qScore }, 30);

    if (!prev) {
      if (sp) { sp.starts4h++; sp.turns++; }
      runSender = m.sender;
      runLen = 1;
      runHasQ = isQ;
    } else {
      const gapMs = m.ts - prev.ts;
      const gapMins = gapMs / 60000;
      if (gapMs > longestGapMs) {
        longestGapMs = gapMs;
        longestGapBefore = prev;
        longestGapAfter = m;
      }
      if (gapMins >= 1440) gapCount24h++;
      if (sp && gapMins >= 240) sp.starts4h++;
      if (sp && gapMins >= 720) sp.reinit12h++;
      if (sp && gapMins >= 1440) sp.reinit24h++;

      if (m.sender !== prev.sender) {
        const prevSp = getPer(prev.sender);
        if (prevSp) {
          if (runLen >= 2) prevSp.doubleTurns++;
          if (runLen > prevSp.maxBurst) prevSp.maxBurst = runLen;
          if (runHasQ && gapMins >= 120) prevSp.unansweredQ++;
        }
        if (sp) {
          sp.turns++;
          if (gapMins > 0 && gapMins <= 720 && sp.replies.length < 4000) sp.replies.push(gapMins);
        }
        runSender = m.sender;
        runLen = 1;
        runHasQ = isQ;
      } else if (gapMins >= 240) {
        if (sp) {
          if (runLen >= 2) sp.doubleTurns++;
          if (runLen > sp.maxBurst) sp.maxBurst = runLen;
          sp.turns++;
        }
        runLen = 1;
        runHasQ = isQ;
      } else {
        runLen++;
        if (isQ) runHasQ = true;
      }
    }

    prev = m;
  }

  if (runSender) {
    const lastSp = getPer(runSender);
    if (lastSp) {
      if (runLen >= 2) lastSp.doubleTurns++;
      if (runLen > lastSp.maxBurst) lastSp.maxBurst = runLen;
    }
  }

  const spA = per[A];
  const spB = isSolo ? null : per[B];
  const totalClean = clean.length || 1;
  const totalCounted = spA.count + (spB?.count || 0) || 1;
  const shareAPct = isSolo ? 100 : Math.round((spA.count / totalCounted) * 100);
  const shareBPct = isSolo ? 0 : 100 - shareAPct;
  const totalStarts = spA.starts4h + (spB?.starts4h || 0) || 1;
  const startAPct = isSolo ? 100 : Math.round((spA.starts4h / totalStarts) * 100);
  const startBPct = isSolo ? 0 : 100 - startAPct;

  const themes = summarizeConversationTopics(clean, { minDays: 2 });
  const topical = themes.length ? themes : summarizeConversationTopics(clean, { minDays: 1 });
  // Keep the existing packet field for compatibility with saved reports.
  const topWords = topical.map(t => ({
    word: t.label, count: t.total, dayCount: t.dayCount,
    byYou: t.speakers[A] || 0, byPartner: t.speakers[B] || 0
  }));
  const topBigrams = [];

  // Key turning points from days + clean messages
  const dayList = Array.isArray(days) ? days.filter((d) => d && d.date) : [];
  let peakDay = null;
  let dipDay = null;
  let busiestDay = null;
  for (const d of dayList) {
    if (!busiestDay || (d.total || 0) > (busiestDay.total || 0)) busiestDay = d;
    if (typeof d.score === 'number') {
      if (!peakDay || d.score > peakDay.score || (d.score === peakDay.score && (d.total || 0) > (peakDay.total || 0))) peakDay = d;
      if (!dipDay || d.score < dipDay.score || (d.score === dipDay.score && (d.total || 0) > (dipDay.total || 0))) dipDay = d;
    }
  }
  if (!busiestDay && dayCounts.size) {
    const [bDate, bTotal] = [...dayCounts.entries()].sort((a, b) => b[1] - a[1])[0];
    busiestDay = { date: bDate, total: bTotal, score: null, tone_tag: '' };
  }

  const pickBestQuoteOnDate = (dateStr) => {
    if (!dateStr) return null;
    let best = null;
    let bestSc = -999;
    for (let i = 0; i < clean.length; i++) {
      const m = clean[i];
      if (m.date !== dateStr) continue;
      const sc = msgRichnessScore(m);
      if (sc > bestSc) {
        bestSc = sc;
        best = m;
      }
    }
    return best;
  };

  // Full-timeline stratified excerpts (early / middle / late)
  const third = Math.floor(clean.length / 3);
  const excerpts = clean.length <= 36
    ? {
        early: clean.slice(0, Math.ceil(clean.length / 3)).map((m) => ({ date: m.date, time: m.time, sender: m.sender, text: clipText(m.text, 180) })),
        middle: clean.slice(Math.ceil(clean.length / 3), Math.ceil((clean.length * 2) / 3)).map((m) => ({ date: m.date, time: m.time, sender: m.sender, text: clipText(m.text, 180) })),
        late: clean.slice(Math.ceil((clean.length * 2) / 3)).map((m) => ({ date: m.date, time: m.time, sender: m.sender, text: clipText(m.text, 180) })),
      }
    : {
        early: pickStratifiedSlice(clean, 0, third, 12),
        middle: pickStratifiedSlice(clean, third, third * 2, 12),
        late: (() => {
          const picked = pickStratifiedSlice(clean, third * 2, clean.length, 14);
          const seen = new Set(picked.map((m) => `${m.date}|${m.time}|${m.sender}|${m.text}`));
          for (const tm of clean.slice(-5)) {
            const item = { date: tm.date, time: tm.time, sender: tm.sender, text: clipText(tm.text, 180) };
            const k = `${item.date}|${item.time}|${item.sender}|${item.text}`;
            if (!seen.has(k)) { picked.push(item); seen.add(k); }
          }
          return picked;
        })(),
      };

  const startDate = meta?.startDate || clean[0]?.date || '';
  const endDate = meta?.endDate || clean[clean.length - 1]?.date || '';
  const longestGapDays = longestGapMs >= 86400000 ? Math.max(1, Math.round(longestGapMs / 86400000)) : 0;
  const longestStreak = computeLongestStreak(dateSet);
  const latePct = Math.round((lateCount / totalClean) * 100);

  return {
    clean,
    deep,
    mode,
    isSolo,
    A,
    B: isSolo ? '' : B,
    spA,
    spB,
    stats: {
      messageCount: Number(meta?.messageCount) || (Array.isArray(messages) ? messages.length : 0),
      cleanCount: clean.length,
      activeDays: dateSet.size || Number(meta?.dayCount) || 0,
      dateRange: { start: startDate, end: endDate },
      share: {
        you: { name: A, count: spA.count, pct: shareAPct },
        partner: isSolo ? null : { name: B, count: spB.count, pct: shareBPct },
      },
      starters: {
        you: { name: A, count: spA.starts4h, pct: startAPct, reinit12h: spA.reinit12h, reinit24h: spA.reinit24h },
        partner: isSolo ? null : { name: B, count: spB.starts4h, pct: startBPct, reinit12h: spB.reinit12h, reinit24h: spB.reinit24h },
      },
      medianReplyMins: {
        you: +medianOf(spA.replies).toFixed(1),
        partner: isSolo ? null : +medianOf(spB.replies).toFixed(1),
      },
      avgChars: {
        you: Math.round(spA.chars / Math.max(1, spA.count)),
        partner: isSolo ? null : Math.round(spB.chars / Math.max(1, spB.count)),
      },
      avgWords: {
        you: +(spA.words / Math.max(1, spA.count)).toFixed(1),
        partner: isSolo ? null : +(spB.words / Math.max(1, spB.count)).toFixed(1),
      },
      burstiness: {
        youMsgsPerTurn: +(spA.count / Math.max(1, spA.turns)).toFixed(2),
        partnerMsgsPerTurn: isSolo ? null : +(spB.count / Math.max(1, spB.turns)).toFixed(2),
        youMaxBurst: spA.maxBurst,
        partnerMaxBurst: isSolo ? null : spB.maxBurst,
        youDoubleTurns: spA.doubleTurns,
        partnerDoubleTurns: isSolo ? null : spB.doubleTurns,
      },
      questions: {
        you: spA.questions,
        partner: isSolo ? null : spB.questions,
        unansweredYou: spA.unansweredQ,
        unansweredPartner: isSolo ? null : spB.unansweredQ,
      },
      apologies: { you: spA.apologies, partner: isSolo ? null : spB.apologies },
      warmthHits: { you: spA.warmth, partner: isSolo ? null : spB.warmth },
      frictionHits: { you: spA.friction, partner: isSolo ? null : spB.friction },
      lateNightPct: latePct,
      longestStreak,
      silenceGaps: {
        longestDays: longestGapDays,
        gapCount24h,
        before: longestGapBefore ? { date: longestGapBefore.date, sender: longestGapBefore.sender, text: clipText(longestGapBefore.text, 150) } : null,
        after: longestGapAfter ? { date: longestGapAfter.date, sender: longestGapAfter.sender, text: clipText(longestGapAfter.text, 150) } : null,
      },
    },
    topWords,
    topBigrams,
    turningPoints: {
      peakDay: peakDay ? {
        date: peakDay.date,
        score: peakDay.score,
        total: peakDay.total || dayCounts.get(peakDay.date) || 0,
        tone_tag: peakDay.tone_tag || '',
        quote: pickBestQuoteOnDate(peakDay.date),
      } : null,
      dipDay: dipDay && dipDay.date !== peakDay?.date ? {
        date: dipDay.date,
        score: dipDay.score,
        total: dipDay.total || dayCounts.get(dipDay.date) || 0,
        tone_tag: dipDay.tone_tag || '',
        quote: pickBestQuoteOnDate(dipDay.date),
      } : null,
      busiestDay: busiestDay ? {
        date: busiestDay.date,
        score: busiestDay.score ?? null,
        total: busiestDay.total || dayCounts.get(busiestDay.date) || 0,
        tone_tag: busiestDay.tone_tag || '',
        quote: pickBestQuoteOnDate(busiestDay.date),
      } : null,
    },
    samples: {
      warmth: warmthSamples.sort((a, b) => b.score - a.score),
      friction: frictionSamples.sort((a, b) => b.score - a.score),
      apology: apologySamples.sort((a, b) => b.score - a.score),
      questions: questionSamples.sort((a, b) => b.score - a.score),
      byA: bestByA.sort((a, b) => b.score - a.score),
      byB: bestByB.sort((a, b) => b.score - a.score),
    },
    excerpts,
    reportFocus: String(meta?.reportFocus || 'balanced').trim(),
    reportLang: String(meta?.reportLang || 'auto').trim(),
    extraContext: String(extraContext ?? meta?.mirrorContext ?? '').trim().slice(0, 1200),
    relationshipDetail: Array.isArray(meta?.relationshipDetail)
      ? [...new Set(meta.relationshipDetail.map((d) => String(d || '').trim().toLowerCase()).filter(Boolean))]
      : String(meta?.relationshipDetail || '').split(',').map((d) => d.trim().toLowerCase()).filter(Boolean),
  };
}

export function buildMirrorEvidencePacket(messages = [], days = [], meta = {}, extraContext = '') {
  const a = analyzeInternal(messages, days, meta, extraContext);
  const tpClean = (tp) => tp ? {
    date: tp.date,
    score: tp.score,
    total: tp.total,
    tone_tag: tp.tone_tag,
    excerpt: tp.quote ? { sender: tp.quote.sender, text: clipText(tp.quote.text, 160) } : null,
  } : null;

  return {
    version: MIRROR_REPORT_VERSION,
    mode: a.mode,
    isSolo: a.isSolo,
    youName: a.A,
    partnerName: a.B || null,
    reportFocus: a.reportFocus,
    reportLang: a.reportLang,
    extraContext: a.extraContext,
    relationshipDetail: a.relationshipDetail || [],
    stats: a.stats,
    topWords: a.topWords,
    topBigrams: a.topBigrams,
    shiftSummary: a.deep?.shift?.shiftSummary || '',
    shiftRows: a.deep?.shift?.rows || [],
    turningPoints: {
      peakDay: tpClean(a.turningPoints.peakDay),
      dipDay: tpClean(a.turningPoints.dipDay),
      busiestDay: tpClean(a.turningPoints.busiestDay),
    },
    excerpts: a.excerpts,
    signals: {
      warmthQuotes: a.samples.warmth.slice(0, 3).map((m) => ({ date: m.date, sender: m.sender, text: clipText(m.text, 160) })),
      frictionQuotes: a.samples.friction.slice(0, 3).map((m) => ({ date: m.date, sender: m.sender, text: clipText(m.text, 160) })),
      apologyQuotes: a.samples.apology.slice(0, 2).map((m) => ({ date: m.date, sender: m.sender, text: clipText(m.text, 160) })),
    },
  };
}

function dedupeByQuote(items, limit = 5) {
  const out = [];
  const seen = new Set();
  for (const it of items) {
    if (!it || !it.quote) continue;
    const key = normalizeQuoteForMatch(it.quote).slice(0, 60);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(it);
    if (out.length >= limit) break;
  }
  return out;
}

function modeNoun(mode) {
  if (mode === 'family') return 'family bond';
  if (mode === 'colleague') return 'acquaintance vibe';
  if (mode === 'work') return 'working rhythm';
  if (mode === 'solo') return 'personal notebook';
  if (mode === 'romantic') return 'connection';
  return 'friendship';
}

export function buildLocalMirrorReport(messages = [], days = [], meta = {}, extraContext = '') {
  const a = analyzeInternal(messages, days, meta, extraContext);
  const { A, B, mode, isSolo, stats, topWords, turningPoints, samples, deep } = a;
  const noun = modeNoun(mode);

  if (!a.clean.length) {
    return {
      version: MIRROR_REPORT_VERSION,
      source: 'local',
      voice: 'mirror',
      mode,
      isSolo,
      headline: 'Not enough readable text to hold up the mirror yet',
      verdict_line: 'Upload a chat export with real text lines (beyond links or media notices) to generate your Mirror Report.',
      voice_notes: {
        mirror: 'Nothing to roast or praise yet — feed me an actual conversation first.',
        warmth: 'Once a few days of real messages are loaded, we can look gently at how you both show up.',
        coach: 'Next step: import a fuller export with text messages included.',
      },
      dynamic: 'No readable conversation text was found after stripping platform noise, media placeholders, and URL-only drops.',
      your_half: { summary: 'Waiting on text data before drawing any line about your habits.', strength: '', blind_spot: '' },
      their_half: isSolo ? null : { summary: 'Waiting on text data before describing their pattern.', strength: '', blind_spot: '' },
      turning_point: null,
      green_flags: [],
      watch_outs: [],
      receipts: [],
      unspoken: 'Observation withheld — zero readable messages.',
      next_moves: ['Import a chat export with text messages included.', 'Keep at least a week of history for trend comparisons.', 'Add optional off-chat context if calls or in-person time matter.'],
      extraContextUsed: Boolean(a.extraContext),
      quoteAudit: { total: 0, verified: 0, dropped: 0 },
      generatedAt: new Date().toISOString(),
    };
  }

  const spA = a.spA;
  const spB = a.spB;
  const youPct = stats.share.you.pct;
  const partnerPct = stats.share.partner?.pct ?? 0;
  const youStart = stats.starters.you.pct;
  const partnerStart = stats.starters.partner?.pct ?? 0;
  const medA = stats.medianReplyMins.you;
  const medB = stats.medianReplyMins.partner ?? 0;
  const avgChA = stats.avgChars.you;
  const avgChB = stats.avgChars.partner ?? 0;
  const mptA = stats.burstiness.youMsgsPerTurn;
  const mptB = stats.burstiness.partnerMsgsPerTurn ?? 0;
  const latePct = stats.lateNightPct;
  const gapDays = stats.silenceGaps.longestDays;
  const topW = topWords.find(t => t.dayCount >= 2) || null;
  const topBi = a.topBigrams[0] || null;

  // Determine clear asymmetric patterns without inventing drama
  const moreVolume = !isSolo && youPct !== partnerPct ? (youPct > partnerPct ? A : B) : '';
  const volDiff = isSolo ? 0 : Math.abs(youPct - partnerPct);
  const moreStarter = !isSolo && youStart !== partnerStart ? (youStart > partnerStart ? A : B) : '';
  const startDiff = isSolo ? 0 : Math.abs(youStart - partnerStart);
  const longerWriter = !isSolo && Math.abs(avgChA - avgChB) >= 8 ? (avgChA > avgChB ? A : B) : '';
  const fasterReplier = !isSolo && Math.abs(medA - medB) >= 6 ? (medA < medB ? A : B) : '';

  // Headline — crisp, non-corny, strictly mode-safe
  let headline;
  if (isSolo) {
    headline = `${stats.cleanCount.toLocaleString()} entries of your own pattern, unedited`;
  } else if (startDiff >= 24) {
    headline = `${moreStarter} keeps knocking; ${moreStarter === A ? B : A} decides when the door opens`;
  } else if (volDiff >= 20) {
    headline = `${moreVolume} carries ${Math.max(youPct, partnerPct)}% of the words — here’s what that actually buys`;
  } else if (gapDays >= 5) {
    headline = `A ${gapDays}-day silence tells you more than a hundred casual texts`;
  } else if (latePct >= 28) {
    headline = `Almost ${latePct}% of this ${noun} happens after 10 PM — when filters drop`;
  } else if (mode === 'family') {
    headline = `Short texts, real check-ins, and the rhythm holding home together`;
  } else if (mode === 'colleague') {
    headline = volDiff >= 20
      ? `${moreVolume} keeps the casual thread alive (${Math.max(youPct, partnerPct)}%) — polite distance or real interest?`
      : `Reading between the polite lines: how warm this batchmate vibe actually feels`;
  } else if (mode === 'work') {
    headline = `Who keeps things moving, who slows down, and where replies stall`;
  } else if (mode === 'romantic') {
    headline = `Balanced on the surface, specific underneath — the tape doesn’t lie`;
  } else {
    headline = `Two distinct texting styles keeping one ${noun} in motion`;
  }

  // Verdict line
  const verdict_line = isSolo
    ? `Across ${stats.activeDays} active days (${stats.longestStreak}-day peak streak), your log peaks around ${latePct >= 25 ? 'late-night hours' : 'regular daytime windows'}${topW ? ` and keeps circling "${topW.word}" (${topW.count}×)` : ''}.`
    : startDiff >= 24
      ? `One side initiates ${Math.max(youStart, partnerStart)}% of fresh stretches while median replies sit at ${fmtMinutes(medA)} vs ${fmtMinutes(medB)} — steady enough to continue, uneven enough to name.`
      : volDiff >= 18
        ? `${moreVolume} supplies ${Math.max(youPct, partnerPct)}% of the volume at ${moreVolume === A ? avgChA : avgChB} chars/msg vs ${moreVolume === A ? avgChB : avgChA} — clear energy lead, not necessarily equal investment.`
        : `Volume sits near ${youPct}/${partnerPct} and openings near ${youStart}/${partnerStart}, so the real story is in tone, timing, and who stays after a lull.`;

  // 3 distinct free voices
  const voice_notes = isSolo
    ? {
        mirror: `You wrote ${stats.cleanCount.toLocaleString()} clean notes across ${stats.activeDays} days — averaging ${avgChA} characters a pop. Notice what you return to when nobody else is watching.`,
        warmth: `Keeping a private log through ${stats.activeDays} days takes quiet honesty. Your writing shows real self-tracking, especially when you pause long enough to ask yourself questions (${spA.questions} total).`,
        coach: `Your strongest habit is consistency (${stats.longestStreak}-day peak streak). Pick your single loudest recurring thread${topW ? ` ("${topW.word}")` : ''} and write one concrete decision next to it this week.`,
      }
    : {
        mirror: startDiff >= 20
          ? `Let’s not dress it up: ${moreStarter} opens ${Math.max(youStart, partnerStart)}% of conversations after a 4-hour gap. That doesn’t automatically make anyone the villain, just don’t pretend it’s a coin flip.`
          : `Nobody gets to hide behind vibes here — ${A} sends ${youPct}% of the text (${avgChA} chars avg, ${fmtMinutes(medA)} median reply), ${B} sends ${partnerPct}% (${avgChB} chars avg, ${fmtMinutes(medB)} median reply). Read that beside the quotes.`,
        warmth: mode === 'family'
          ? `Family chats rarely look symmetric — love and logistics show up in quick check-ins just as much as long paragraphs. What stands out is how you both keep returning after ${gapDays >= 3 ? `${gapDays}-day stretches` : 'ordinary busy days'}.`
          : mode === 'colleague'
            ? `Early or casual connections often live in subtle cues — who goes beyond favors, who matches jokes, and whether replies stay polite (${fmtMinutes(medA)} vs ${fmtMinutes(medB)}) or actually open up.`
            : mode === 'work'
              ? `Good working threads blend clarity with reliable follow-through. Even where reply pacing differs (${fmtMinutes(medA)} vs ${fmtMinutes(medB)}), noticing who carries context helps both sides stay aligned without friction.`
            : `Every ${noun} has two clocks. Where pacing differs (${fmtMinutes(medA)} vs ${fmtMinutes(medB)}), the goal isn’t keeping score — it’s spotting which habits build trust and which ones quietly drain it.`,
        coach: `Cut the guesswork to three levers: match opening effort (${youStart}%/${partnerStart}%), answer lingering questions (${spA.unansweredQ + (spB?.unansweredQ || 0)} sat 2h+), and keep serious topics out of the ${latePct}% late-night window.`,
      };

  // Dynamic synthesis
  const dynamicParts = [];
  if (isSolo) {
    dynamicParts.push(`Across ${stats.activeDays} active days (${stats.dateRange.start} to ${stats.dateRange.end}), you logged ${stats.cleanCount.toLocaleString()} readable entries averaging ${avgChA} characters (${stats.avgWords.you} words) with a peak streak of ${stats.longestStreak} days.`);
    if (latePct >= 20) dynamicParts.push(`${latePct}% landed between 10 PM and 4 AM, where thoughts tend to run sharper and less filtered.`);
    if (topW) dynamicParts.push(`The subject of ${topW.word} appeared in ${topW.count} entries across ${topW.dayCount} days.`);
  } else {
    dynamicParts.push(`Between ${stats.dateRange.start} and ${stats.dateRange.end} (${stats.activeDays} active days, ${stats.longestStreak}-day peak streak), ${A} sent ${youPct}% of clean messages (${spA.count.toLocaleString()}) and ${B} sent ${partnerPct}% (${spB.count.toLocaleString()}).`);
    if (longerWriter) {
      dynamicParts.push(`${longerWriter} carries the detail (${longerWriter === A ? avgChA : avgChB} chars/msg vs ${longerWriter === A ? avgChB : avgChA}), while ${fasterReplier || (longerWriter === A ? B : A)} keeps the ${fasterReplier ? `faster median reply (${fmtMinutes(fasterReplier === A ? medA : medB)} vs ${fmtMinutes(fasterReplier === A ? medB : medA)})` : 'shorter turns'}.`);
    } else {
      dynamicParts.push(`Both sides write at a fairly similar length (${avgChA} vs ${avgChB} chars/msg), with median replies of ${fmtMinutes(medA)} for ${A} and ${fmtMinutes(medB)} for ${B}.`);
    }
    if (gapDays >= 2 && stats.silenceGaps.after) {
      dynamicParts.push(`Your longest quiet stretch lasted ${gapDays} days before ${stats.silenceGaps.after.sender} broke it on ${fmtShortDate(stats.silenceGaps.after.date)}.`);
    }
    if (latePct >= 22) dynamicParts.push(`${latePct}% of the archive happened after 10 PM — late hours heavily color the tone here.`);
  }
  if (a.extraContext) {
    dynamicParts.push(`Off-chat context you noted ("${clipText(a.extraContext, 90)}") stays separated from the message counts below so nothing gets blended carelessly.`);
  }
  const dynamic = dynamicParts.join(' ');

  // Your half — honest blind spot + real strength (NEVER sycophantic!)
  let yourStrength = '';
  let yourBlindSpot = '';
  if (isSolo) {
    yourStrength = `You kept coming back across ${stats.activeDays} active days (longest streak: ${stats.longestStreak} days) instead of abandoning the log on dull stretches.`;
    yourBlindSpot = latePct >= 25
      ? `${latePct}% of your entries cluster late at night (10 PM–4 AM) — when exhaustion easily bends a passing mood into a verdict.`
      : spA.questions >= 5
        ? `You asked ${spA.questions} questions to yourself across these entries; notice how many stayed open loops rather than decisions.`
        : `Short entries (${avgChA} chars avg) capture headlines quickly but skip the feeling underneath the fact.`;
  } else {
    if (youStart >= 60) {
      yourStrength = `You aren't afraid to go first — opening ${youStart}% of fresh stretches (${spA.starts4h} times) keeps the ${noun} from drifting on inertia.`;
      yourBlindSpot = `When you initiate ${youStart}% of the time, it's easy to confuse "keeping the thread alive" with "being met halfway." Notice whether you give them space to step toward you.`;
    } else if (youStart <= 40) {
      yourStrength = `You tend to reply without flooding — averaging ${mptA} messages per turn and letting conversations breathe.`;
      yourBlindSpot = `You only opened ${youStart}% of fresh stretches after a 4-hour gap. Even if you care, letting ${B} restart most threads quietly shifts the effort bill onto them.`;
    } else if (avgChA >= avgChB + 12) {
      yourStrength = `You bring real substance (${avgChA} chars/msg, ${spA.questions} questions), giving ${B} actual hooks to engage with.`;
      yourBlindSpot = `Carrying the longer essays (${avgChA} vs ${avgChB} chars) can mask whether the other person is equally invested — or just coasting on your momentum.`;
    } else if (mptA >= 2.2 && mptA > mptB + 0.5) {
      yourStrength = `Your real-time energy keeps threads lively (${mptA} msgs/turn, max burst ${spA.maxBurst}).`;
      yourBlindSpot = `Stacking rapid-fire bursts (up to ${spA.maxBurst} in a row) can crowd out pause space before ${B} finishes a thought.`;
    } else if (spA.unansweredQ >= 2) {
      yourStrength = `You stay curious — asking ${spA.questions} questions across the archive and matching ${B}'s pacing (${fmtMinutes(medA)} median reply).`;
      yourBlindSpot = `${spA.unansweredQ} of your questions sat 2+ hours or got doubled past — sometimes the pattern isn't your phrasing, it's asking heavy things at busy moments.`;
    } else {
      yourStrength = `You show steady baseline effort (${youPct}% of text, ${fmtMinutes(medA)} median reply) without wildly swinging between extremes.`;
      yourBlindSpot = spA.apologies === 0 && spB.friction > 0
        ? `Zero explicit apologies logged on your side while friction cues appeared — worth checking if you explain your intent when you could just own the moment.`
        : `Steady texting can quietly turn into autopilot. Check how much of your ${spA.count} messages actually asks something fresh vs repeating the same loop.`;
    }
  }
  const your_half = {
    summary: isSolo
      ? `Your log shows genuine momentum paired with a clear habit worth questioning.`
      : `Honest read on ${A}: real consistency where it counts, and one blind spot worth owning instead of explaining away.`,
    strength: yourStrength,
    blind_spot: yourBlindSpot,
  };

  // Their half — balanced & fair
  let their_half = null;
  if (!isSolo) {
    let theirStrength = '';
    let theirBlindSpot = '';
    if (partnerStart >= 60) {
      theirStrength = `${B} repeatedly steps up first — opening ${partnerStart}% of new stretches (${spB.starts4h} times) and keeping the thread anchored.`;
      theirBlindSpot = `Carrying ${partnerStart}% of openings can start feeling tiring or unfair if the balance stays lopsided.`;
    } else if (partnerStart <= 40) {
      theirStrength = medB > 0 && medB <= 15
        ? `When engaged, ${B} answers briskly (${fmtMinutes(medB)} median reply), keeping active exchanges fluid.`
        : `${B} stays steady when replying without spamming the thread (${mptB} msgs/turn).`;
      theirBlindSpot = `Waiting for you to start ${youStart}% of fresh stretches makes warmth look reactive — low initiation leaves ambiguity sitting on the table.`;
    } else if (avgChB >= avgChA + 12) {
      theirStrength = `${B} puts real thought into replies (${avgChB} chars/msg, ${spB.questions} questions).`;
      theirBlindSpot = `Writing longer messages doesn't always replace timely follow-up — check the ${fmtMinutes(medB)} median reply gap when threads stall.`;
    } else if (medB >= 45 && medB > medA * 1.8) {
      theirStrength = `${B} keeps replies measured (${avgChB} chars/msg) instead of dropping zero-effort filler.`;
      theirBlindSpot = `A ${fmtMinutes(medB)} median reply pace (vs your ${fmtMinutes(medA)}) sets a slower clock that can feel like hesitation over time.`;
    } else {
      theirStrength = `${B} matches your presence fairly closely (${partnerPct}% share, ${fmtMinutes(medB)} median reply).`;
      theirBlindSpot = spB.questions < spA.questions * 0.65 && spA.questions >= 4
        ? `${B} asks noticeably fewer questions (${spB.questions} vs your ${spA.questions}), leaning more on responding than steering curiosity.`
        : `Even balanced chats drift into routine — watch for clipped replies when schedules tighten.`;
    }
    their_half = {
      summary: `Fair read on ${B}: neither a saint nor a villain — just a measurable rhythm beside yours.`,
      strength: theirStrength,
      blind_spot: theirBlindSpot,
    };
  }

  // Turning point (dated message/shift with real quote)
  let turning_point = null;
  if (deep?.comeback && gapDays >= 3) {
    turning_point = {
      date: deep.comeback.after.date,
      label: `${gapDays}-day silence broken`,
      sender: deep.comeback.after.sender,
      quote: clipText(deep.comeback.after.text, 160),
      note: `${deep.comeback.after.sender} ended the longest pause (${gapDays} days) on ${fmtShortDate(deep.comeback.after.date)}.`,
    };
  } else if (turningPoints.dipDay?.quote) {
    turning_point = {
      date: turningPoints.dipDay.date,
      label: `Lowest-energy day (${turningPoints.dipDay.score}/10)`,
      sender: turningPoints.dipDay.quote.sender,
      quote: clipText(turningPoints.dipDay.quote.text, 160),
      note: `Score dipped to ${turningPoints.dipDay.score}/10 on ${fmtShortDate(turningPoints.dipDay.date)} (${turningPoints.dipDay.total} messages).`,
    };
  } else if (turningPoints.peakDay?.quote) {
    turning_point = {
      date: turningPoints.peakDay.date,
      label: `Peak day (${turningPoints.peakDay.score}/10)`,
      sender: turningPoints.peakDay.quote.sender,
      quote: clipText(turningPoints.peakDay.quote.text, 160),
      note: `Highest-rated day in this window (${turningPoints.peakDay.total} messages).`,
    };
  } else if (turningPoints.busiestDay?.quote) {
    turning_point = {
      date: turningPoints.busiestDay.date,
      label: `Busiest day (${turningPoints.busiestDay.total} msgs)`,
      sender: turningPoints.busiestDay.quote.sender,
      quote: clipText(turningPoints.busiestDay.quote.text, 160),
      note: `Volume peaked here with ${turningPoints.busiestDay.total} messages in one day.`,
    };
  }

  // Green flags (3–4 concrete evidenced items with practical advice)
  const green_flags = [];
  if (samples.warmth[0]) {
    const w = samples.warmth[0];
    green_flags.push({
      point: mode === 'family'
        ? `Explicit care shows up in plain words (${spA.warmth + (spB?.warmth || 0)} warm/check-in cues logged).`
        : mode === 'colleague'
          ? `Steady friendliness beyond pure favors/notes shows up here (${spA.warmth + (spB?.warmth || 0)} warm cues) — a solid sign the rapport is genuine, not just transactional.`
          : mode === 'work'
            ? `Direct appreciation and check-ins keep collaboration grounded (${spA.warmth + (spB?.warmth || 0)} cues).`
          : `Genuine warmth shows up explicitly instead of staying implied (${spA.warmth + (spB?.warmth || 0)} warm cues).`,
      advice: `Keep naming appreciation out loud in small moments — specific lines like this stay memorable long after busy weeks pass.`,
      date: w.date,
      sender: w.sender,
      quote: clipText(w.text, 140),
    });
  }
  if (!isSolo && volDiff <= 18) {
    const rep = samples.byB[0] || samples.byA[0];
    green_flags.push({
      point: `Near-even participation (${youPct}% vs ${partnerPct}%) — neither side is carrying the whole archive alone.`,
      advice: `Protect this balance when life gets hectic: even a quick real update beats letting weeks of silence build up.`,
      date: rep?.date || '',
      sender: rep?.sender || '',
      quote: rep ? clipText(rep.text, 140) : '',
    });
  } else if (stats.longestStreak >= 3) {
    const rep = turningPoints.peakDay?.quote || samples.byA[0];
    green_flags.push({
      point: `${stats.longestStreak}-day uninterrupted streak shows reliable momentum across ordinary days.`,
      advice: `Lean on those easy everyday check-ins — consistency on normal days matters more than long dramatic talks once a month.`,
      date: rep?.date || '',
      sender: rep?.sender || '',
      quote: rep ? clipText(rep.text, 140) : '',
    });
  }
  if (!isSolo && (spA.apologies + spB.apologies > 0) && samples.apology[0]) {
    const ap = samples.apology[0];
    green_flags.push({
      point: `Willingness to own slip-ups directly (${spA.apologies + spB.apologies} apology line${spA.apologies + spB.apologies === 1 ? '' : 's'}).`,
      advice: `Reward honest apologies by keeping things calm and moving forward instead of replaying the mistake later.`,
      date: ap.date,
      sender: ap.sender,
      quote: clipText(ap.text, 140),
    });
  }
  if (topW && topW.count >= 4 && topW.dayCount >= 2 && green_flags.length < 4) {
    green_flags.push({
      point: `The subject of ${topW.word} appeared in ${topW.count} messages across ${topW.dayCount} days${!isSolo && topW.byYou && topW.byPartner ? `, with contributions from both ${A} and ${B}` : ''}.`,
      advice: `Shared routines and recurring inside topics keep you connected — keep checking in on the small things you both care about.`,
      date: turningPoints.busiestDay?.date || '',
      sender: '',
      quote: '',
    });
  }
  if (green_flags.length < 3) {
    const rep = turningPoints.peakDay?.quote || samples.byA[0] || a.clean[0];
    green_flags.push({
      point: `Consistent active history across ${stats.activeDays} days with ${stats.cleanCount.toLocaleString()} readable lines.`,
      advice: `You already have real history to build on — when a week feels off, remember the easy tone you naturally hit on good days.`,
      date: rep?.date || '',
      sender: rep?.sender || '',
      quote: rep ? clipText(rep.text, 140) : '',
    });
  }
  if (green_flags.length < 3 && !isSolo) {
    const faster = medA <= medB ? A : B;
    green_flags.push({
      point: `Reliable reply pace overall — ${faster} answers in around ${fmtMinutes(Math.min(medA, medB))}, keeping threads warm instead of stalled.`,
      advice: `If you ever can't reply properly, drop a quick heads-up ("busy till tonight") so fast-reply habits don't turn into silent guessing.`,
      date: samples.byA[0]?.date || '',
      sender: samples.byA[0]?.sender || '',
      quote: '',
    });
  }

  // Watch outs (3–4 honest friction/imbalance items with practical advice)
  const watch_outs = [];
  if (!isSolo && startDiff >= 20) {
    const lessStarter = moreStarter === A ? B : A;
    watch_outs.push({
      point: `Lopsided initiation: ${moreStarter} starts ${Math.max(youStart, partnerStart)}% of fresh stretches after 4h+ pauses.`,
      advice: `Pause once in a while and give ${lessStarter} room to reach out first — or say warmly that you'd love them to kick off conversations too.`,
      date: stats.silenceGaps.after?.date || '',
      sender: stats.silenceGaps.after?.sender || '',
      quote: stats.silenceGaps.after?.text ? clipText(stats.silenceGaps.after.text, 140) : '',
    });
  }
  if (samples.friction[0]) {
    const f = samples.friction[0];
    watch_outs.push({
      point: `Friction language surfaced ${spA.friction + (spB?.friction || 0)}× — worth checking if tensions actually resolved or just got dropped.`,
      advice: `After a tense thread cools down, send one short line checking you're actually okay instead of pretending nothing happened.`,
      date: f.date,
      sender: f.sender,
      quote: clipText(f.text, 140),
    });
  }
  if (gapDays >= 3 && stats.silenceGaps.before) {
    watch_outs.push({
      point: `A ${gapDays}-day silence gap interrupted the thread (${stats.silenceGaps.gapCount24h} pause${stats.silenceGaps.gapCount24h === 1 ? '' : 's'} of 24h+ overall).`,
      advice: `Break long quiet stretches with something direct and light instead of waiting until it feels awkward to text back.`,
      date: stats.silenceGaps.before.date,
      sender: stats.silenceGaps.before.sender,
      quote: clipText(stats.silenceGaps.before.text, 140),
    });
  }
  if (!isSolo && (spA.unansweredQ + spB.unansweredQ >= 2)) {
    const q = samples.questions[0];
    watch_outs.push({
      point: `${spA.unansweredQ + spB.unansweredQ} questions waited 2+ hours or passed by without an immediate answer.`,
      advice: `If a question comes during a rushed moment, swipe-reply to it later so neither of you feels quietly brushed past.`,
      date: q?.date || '',
      sender: q?.sender || '',
      quote: q ? clipText(q.text, 140) : '',
    });
  }
  if (latePct >= 25 && watch_outs.length < 4) {
    watch_outs.push({
      point: `${latePct}% of messages landed between 10 PM and 4 AM — tired phrasing easily reads sharper than intended.`,
      advice: `Save sensitive or unclear talks for daylight hours — most misunderstandings vanish when nobody is half-asleep.`,
      date: turningPoints.dipDay?.date || '',
      sender: '',
      quote: turningPoints.dipDay?.quote ? clipText(turningPoints.dipDay.quote.text, 140) : '',
    });
  }
  if (watch_outs.length < 3) {
    watch_outs.push({
      point: isSolo
        ? `Watch for pattern blind spots when notes lean brief (${avgChA} chars avg) without pausing to reflect.`
        : `Text hides tone and calls — don’t treat ${stats.cleanCount} messages as the whole relationship without checking off-chat context.`,
      advice: isSolo
        ? `Add one extra sentence explaining what you actually meant or felt so future-you gets the full picture.`
        : `When a reply feels flat or short, assume they're busy first and ask gently — don't fill the silence with worst-case guesses.`,
      date: turningPoints.dipDay?.date || '',
      sender: '',
      quote: '',
    });
  }
  if (watch_outs.length < 3 && !isSolo) {
    watch_outs.push({
      point: `Even steady chats can fall into autopilot when updates stay purely practical or repetitive.`,
      advice: `Once a week, ask one real open question (beyond "wyd" or errands) to keep hearing what's actually on each other's mind.`,
      date: '',
      sender: '',
      quote: '',
    });
  }

  // Receipts (3–5 verbatim quoted lines with date, sender, note, optional frequency)
  const rawReceipts = [];
  if (samples.warmth[0]) {
    rawReceipts.push({
      date: samples.warmth[0].date,
      sender: samples.warmth[0].sender,
      quote: clipText(samples.warmth[0].text, 170),
      note: 'Warmth cue caught in plain text.',
      count: spA.warmth + (spB?.warmth || 0),
    });
  }
  if (samples.friction[0]) {
    rawReceipts.push({
      date: samples.friction[0].date,
      sender: samples.friction[0].sender,
      quote: clipText(samples.friction[0].text, 170),
      note: 'Friction or fatigue signal.',
      count: spA.friction + (spB?.friction || 0),
    });
  }
  if (turningPoints.peakDay?.quote) {
    rawReceipts.push({
      date: turningPoints.peakDay.date,
      sender: turningPoints.peakDay.quote.sender,
      quote: clipText(turningPoints.peakDay.quote.text, 170),
      note: `From peak-rated day (${turningPoints.peakDay.score}/10).`,
    });
  }
  if (stats.silenceGaps.after && gapDays >= 2) {
    rawReceipts.push({
      date: stats.silenceGaps.after.date,
      sender: stats.silenceGaps.after.sender,
      quote: clipText(stats.silenceGaps.after.text, 170),
      note: `Broke a ${gapDays}-day quiet stretch.`,
    });
  }
  if (samples.questions[0]) {
    rawReceipts.push({
      date: samples.questions[0].date,
      sender: samples.questions[0].sender,
      quote: clipText(samples.questions[0].text, 170),
      note: 'Open question worth noting.',
    });
  }
  if (topW && a.clean.length) {
    const hit = summarizeConversationTopics(a.clean, { minDays: 1 }).find(t => t.label === topW.word)?.evidence[0];
    if (hit) {
      rawReceipts.push({
        date: hit.date,
        sender: hit.sender,
        quote: clipText(hit.text, 170),
        note: `Example of the subject: ${topW.word}.`,
        count: topW.count,
      });
    }
  }
  if (rawReceipts.length < 4) {
    for (const m of [...samples.byA, ...samples.byB, ...a.clean]) {
      if (rawReceipts.length >= 5) break;
      rawReceipts.push({
        date: m.date,
        sender: m.sender,
        quote: clipText(m.text, 170),
        note: 'Representative verbatim line.',
      });
    }
  }
  const receipts = dedupeByQuote(rawReceipts, 5);

  // Unspoken — strictly framed as observable timing/silence pattern, never mind-reading
  const unspokenParts = [];
  if (gapDays >= 2) {
    unspokenParts.push(`The clearest pause was a ${gapDays}-day gap (${stats.silenceGaps.gapCount24h} pause${stats.silenceGaps.gapCount24h === 1 ? '' : 's'} of 24h+ overall).`);
  }
  if (!isSolo && (spA.unansweredQ + spB.unansweredQ > 0)) {
    unspokenParts.push(`${spA.unansweredQ + spB.unansweredQ} question${spA.unansweredQ + spB.unansweredQ === 1 ? '' : 's'} waited 2+ hours or got scrolled past — observable lag, not proof of motive.`);
  }
  if (deep?.shift?.shiftSummary) {
    unspokenParts.push(deep.shift.shiftSummary);
  } else if (topBi) {
    unspokenParts.push(`The phrase "${topBi.phrase}" surfaced ${topBi.count}× — often shorthand for context that happens off-screen.`);
  }
  if (!unspokenParts.length) {
    unspokenParts.push(`Reply timing stayed fairly tight (${fmtMinutes(medA)}${isSolo ? '' : ` vs ${fmtMinutes(medB)}`}), so very little shows up as prolonged avoidance in the timestamps alone.`);
  }
  const unspoken = `${unspokenParts.join(' ')} (Calls, voice notes, and in-person time don't show up here.)`;

  // 3 concrete next moves tailored to chat mode
  const next_moves = isSolo
    ? [
        `Re-read your highest-activity day${turningPoints.busiestDay ? ` (${fmtShortDate(turningPoints.busiestDay.date)})` : ''} beside your quietest gap and write one sentence on what changed.`,
        topW ? `Close the loop on "${topW.word}" (${topW.count} mentions): decide whether it needs action or letting go.` : `Pick one unanswered question from your ${spA.questions} entries and answer it cleanly this week.`,
        latePct >= 20 ? `Try one daytime check-in before noon to compare clarity against your ${latePct}% late-night entries.` : `Protect the habit that drove your ${stats.longestStreak}-day streak — even one honest line counts.`,
      ]
    : mode === 'family'
      ? [
          startDiff >= 20 ? `Trade one extra unprompted check-in this week so ${moreStarter} isn't always carrying the opening ping (${Math.max(youStart, partnerStart)}%).` : `Keep the short check-in rhythm — add one specific question beyond the usual routine once this week.`,
          gapDays >= 3 ? `After a ${gapDays}-day pause, pick a quick voice call over catching up solely by text.` : `Move any practical or emotional mix-up out of late-night replies (${latePct}% after 10 PM).`,
          topW ? `Follow up directly on "${topW.word}" (${topW.count}×) if it's still unresolved at home.` : `Name one thing you appreciated plainly — even brief family chats feel warmer when gratitude isn't implied.`,
        ]
      : mode === 'colleague'
        ? [
            startDiff >= 20 ? `Notice the one-sided effort: let ${moreStarter === A ? B : A} open the next casual thread once before carrying ${Math.max(youStart, partnerStart)}% again.` : `Test one step past favors or class/work notes — a light, specific follow-up tells you quickly if they want to actually talk.`,
            spA.unansweredQ + (spB?.unansweredQ || 0) >= 2 ? `Watch how they treat open questions (${spA.unansweredQ + (spB?.unansweredQ || 0)} stalled 2h+) — polite people still reply cleanly when they care to keep rapport warm.` : `Keep tone easy and unhurried when median replies sit at ${fmtMinutes(medA)} vs ${fmtMinutes(medB)} — match energy rather than over-texting.`,
            gapDays >= 3 ? `After a ${gapDays}-day lull, a relaxed reason-free opener (or shared context) reveals quickly whether they're genuinely warm or just polite.` : `Read consistency over a single friendly day — steady follow-through matters more than one enthusiastic reply.`,
          ]
        : mode === 'work'
          ? [
            spA.unansweredQ + (spB?.unansweredQ || 0) >= 2 ? `Turn the lingering open questions (${spA.unansweredQ + (spB?.unansweredQ || 0)} stalled 2h+) into a crisp bullet list with an owner and date.` : `Summarize key decisions at the end of fast multi-text bursts (peak ${Math.max(spA.maxBurst, spB?.maxBurst || 0)} msgs).`,
            startDiff >= 20 ? `Clarify handoff ownership so ${moreStarter} isn't doing ${Math.max(youStart, partnerStart)}% of the thread follow-ups.` : `Keep async expectations explicit when median replies sit at ${fmtMinutes(medA)} vs ${fmtMinutes(medB)}.`,
            latePct >= 15 ? `Shift non-urgent pings out of the ${latePct}% post-10 PM window to protect focus.` : `Batch recurring threads${topW ? ` like "${topW.word}"` : ''} into a single short sync instead of scattering context.`,
          ]
        : [
            startDiff >= 18 ? `Test the balance directly: let ${moreStarter === A ? B : A} open the next couple of fresh stretches instead of ${moreStarter} always carrying ${Math.max(youStart, partnerStart)}%.` : `Protect the steady rhythm you already have — match each other's curiosity with one specific follow-up question.`,
            spA.unansweredQ + (spB?.unansweredQ || 0) >= 2 ? `Circle back to one question that slid past unanswered (${spA.unansweredQ + (spB?.unansweredQ || 0)} waited 2h+) instead of letting it sit.` : `Keep heavier topics out of the ${latePct}% late-night window (10 PM–4 AM), where clipped replies trigger guesses.`,
            gapDays >= 3 ? `Next time a ${gapDays}-day lull happens, break it cleanly with something direct — no vague "hey" testing the water.` : `Name the one pattern you actually noticed from your half (${youPct}% share, ${fmtMinutes(medA)} median reply) out loud without keeping score.`,
          ];

  const draft = {
    version: MIRROR_REPORT_VERSION,
    source: 'local',
    voice: 'mirror',
    mode,
    isSolo,
    headline,
    verdict_line,
    voice_notes,
    dynamic,
    your_half,
    their_half,
    turning_point,
    green_flags: green_flags.slice(0, 4),
    watch_outs: watch_outs.slice(0, 4),
    receipts,
    unspoken,
    next_moves: next_moves.slice(0, 3),
    extraContextUsed: Boolean(a.extraContext),
    generatedAt: new Date().toISOString(),
  };

  return verifyMirrorReportQuotes(draft, messages);
}

const VOICE_GUIDES = {
  mirror: [
    'VOICE — "Mirror" (candid, witty, unfiltered observer):',
    '- Write like a sharp, perceptive friend who read every single page and refuses to sugarcoat it.',
    '- Tone: "Seen, not diagnosed. Hopeful, not flattered." Dry wit is welcome; cruelty and therapy-speak are banned.',
    '- Call out asymmetry, double-standards, and "Your half" plainly — zero sycophancy, zero fake reassurance.',
  ].join('\n'),
  warmth: [
    'VOICE — "Warmth" (kind, grounded, honest):',
    '- Write with steady warmth and empathy — never cheesy, never blindly flattering.',
    '- Notice small moments of reaching out, checking in, softening language, and making up after tense moments (adapted cleanly for family/friends/work/solo — NEVER inject romance into non-romantic chats!).',
    '- Still hold "Your half" accountable, framed through kindness and mutual understanding.',
  ].join('\n'),
  coach: [
    'VOICE — "Coach" (crisp, no-fluff action & growth playbook):',
    '- Write like a sharp strategist delivering a clear brief: tight sentences, high signal, zero filler.',
    '- Focus on leverage points: communication habits, follow-through, pacing, boundaries, and concrete next moves.',
    '- Make every takeaway specific enough to actually try this week.',
  ].join('\n'),
};

export function buildMirrorAiPrompt(packet, voice = 'mirror') {
  const safeVoice = MIRROR_VOICES.includes(voice) ? voice : 'mirror';
  const mode = packet?.mode || 'friends';
  const modeRule = mode === 'family'
    ? 'MODE LOCK — FAMILY: This is a family chat. NEVER use romantic, dating, flirting, or "situationship" framing.'
    : mode === 'colleague'
      ? 'MODE LOCK — COLLEAGUE / BATCHMATE (ACQUAINTANCE): They are NOT super close yet — NEVER force romance, deep intimacy, or best-friend framing. Read politely-distant vs genuinely warming up, favor-only vs casual texting, reliability, effort balance, awkward gaps, and real rapport.'
      : mode === 'work'
        ? 'MODE LOCK — WORK/STUDY: This is a work or study chat. NEVER use romantic framing; read pacing, follow-through, and clarity.'
      : mode === 'solo'
        ? 'MODE LOCK — SOLO: This is a single-person notebook/log. Set "their_half" to null and reflect purely on the writer’s own patterns.'
        : mode === 'romantic'
          ? 'MODE LOCK — ROMANTIC: Read warmth, reply pace, give-and-take, making up, and tense moments honestly without diagnosing anyone.'
          : 'MODE LOCK — FRIENDS: This is a friendship. Keep framing platonic unless explicit verbatim quotes say otherwise.';

  const LANG_NAMES = {
    en: 'English',
    hinglish: 'Hinglish (natural Hindi written in Latin/English script)',
    hi: 'Hindi (हिन्दी, Devanagari script)',
    bn: 'Bengali (বাংলা)',
    ta: 'Tamil (தமிழ்)',
    te: 'Telugu (తెలుగు)',
    mr: 'Marathi (मराठी)',
    es: 'Spanish (Español)',
    pt: 'Portuguese (Português)',
    fr: 'French (Français)',
    id: 'Indonesian (Bahasa Indonesia)',
    de: 'German (Deutsch)',
    ar: 'Arabic (العربية)',
  };
  const langKey = String(packet?.reportLang || 'auto').trim().toLowerCase();
  const langName = LANG_NAMES[langKey] || (langKey !== 'auto' ? packet.reportLang : '');
  const langHint = langName
    ? `LANGUAGE: Write all prose, headings, and advice in ${langName} while keeping quoted receipts verbatim in their original script/words. Keep JSON keys in English.`
    : 'LANGUAGE: Understand English, Hinglish (Hindi in Latin script), and multilingual chats natively. Write prose in clear, natural English and keep quoted receipts verbatim in the original wording.';

  const focusHint = packet?.reportFocus && packet.reportFocus !== 'balanced'
    ? `USER FOCUS: Emphasize "${packet.reportFocus}" in your reading without losing honesty or balance.`
    : '';

  const detailKeys = Array.isArray(packet?.relationshipDetail)
    ? [...new Set(packet.relationshipDetail.map((d) => String(d || '').trim().toLowerCase()).filter(Boolean))]
    : String(packet?.relationshipDetail || '').split(',').map((d) => d.trim().toLowerCase()).filter(Boolean);
  const detailMap = {
    'long-distance': 'LONG-DISTANCE: Account for time zones, high text volume replacing hangouts, missing each other, and visit plans — never confuse distance delays with disinterest.',
    'online-only': 'ONLINE-ONLY (NEVER MET YET): Read trust-building over text and whether real-life meeting plans are moving or stalling.',
    'talking-stage': 'TALKING STAGE / SITUATIONSHIP: Read mixed signals, effort balance, clarity vs ambiguity honestly.',
    ex: 'EX / PAST RELATIONSHIP: Read unresolved loops, nostalgia, closure attempts, and boundaries honestly.',
    'in-person': 'SAME CITY / IN PERSON: Remember brief logistics texts sit between real offline hangouts.',
  };
  const detailLines = detailKeys.map((k) => detailMap[k]).filter(Boolean);
  const detailRule = detailLines.length ? `\nDISTANCE/STAGE CONTEXT:\n- ${detailLines.join('\n- ')}\n` : '';
  const extraBlock = (packet?.extraContext
    ? `\nOFF-CHAT CONTEXT (user-supplied, NOT inside chat logs — reference transparently as user context, never pretend it came from messages):\n"${clipText(packet.extraContext, 1000)}"\n`
    : '') + detailRule;

  return [
    `You are writing Afterglow's "Mirror Report" — a deeply honest, razor-sharp reading of the conversation between "${packet?.youName || 'You'}" (You) and ${packet?.partnerName ? `"${packet.partnerName}"` : 'themselves (solo log)'}.`,
    '',
    VOICE_GUIDES[safeVoice],
    '',
    'CORE CRAFT RULES:',
    ...AMPLIFIER_RULES,
    '- Motto: "Seen, not diagnosed. Hopeful, not flattered."',
    '- NEVER spam timestamps (avoid "at 20:08... at 22:13..."). Tell a vivid human story with natural time cues.',
    '- NEVER invent clinical diagnoses (no "avoidant attachment", "narcissist", "love-bombing"). Stick to observable behavior.',
    '- NEVER hallucinate or paraphrase quotes! Every string inside "quote" fields MUST be copied verbatim from the excerpts or signals in the evidence packet below, with its exact "date" and "sender".',
    '- "your_half" MUST include both a genuine strength AND an honest blind spot — never blindly flatter the user.',
    '- Include distinct voice summaries in "voice_notes" for all three lenses: "mirror", "warmth", and "coach".',
    '- Frame "unspoken" strictly as an observation grounded in silences, reply shifts, or timing — never claim to read minds.',
    modeRule,
    langHint,
    focusHint,
    extraBlock,
    'Return ONLY valid JSON matching this exact schema (no markdown commentary outside the JSON):',
    '{',
    '  "headline": "Sharp, memorable 6-14 word title",',
    '  "verdict_line": "One candid sentence summing up the whole tape",',
    '  "voice_notes": { "mirror": "2 concise candid sentences", "warmth": "2 concise warm repair-lens sentences", "coach": "2 concise action-brief sentences" },',
    '  "dynamic": "3-5 flowing sentences capturing how the conversation actually runs across early, middle, and late history",',
    '  "your_half": { "summary": "1-2 honest sentences about You", "strength": "1 real evidenced strength", "blind_spot": "1 honest blind spot You should own" },',
    `  "their_half": ${packet?.isSolo ? 'null' : '{ "summary": "1-2 fair sentences about Partner", "strength": "1 real evidenced strength", "blind_spot": "1 fair friction/pattern note" }'},`,
    '  "turning_point": { "date": "YYYY-MM-DD", "label": "Short shift title", "sender": "Speaker name", "quote": "Exact verbatim quote from packet", "note": "Why this moment marks a shift" },',
    '  "green_flags": [ { "point": "Concrete strength backed by chat (give 3-4 thoroughly checked items)", "advice": "1 genuine, practical suggestion to protect or build on this strength", "date": "YYYY-MM-DD", "sender": "Speaker", "quote": "Exact verbatim quote from packet" } ],',
    '  "watch_outs": [ { "point": "Honest friction/imbalance note backed by chat (give 3-4 thoroughly checked items)", "advice": "1 genuine, practical, kind suggestion they can actually try next", "date": "YYYY-MM-DD", "sender": "Speaker", "quote": "Exact verbatim quote from packet" } ],',
    '  "receipts": [ { "date": "YYYY-MM-DD", "sender": "Speaker", "quote": "Exact verbatim quote from packet", "note": "Why this line matters", "count": null } ],',
    '  "unspoken": "One honest clue spotted from pauses, reply shifts, or unanswered questions (remember calls and in-person time are not in the chat)",',
    '  "next_moves": [ "Concrete practical move 1", "Concrete practical move 2", "Concrete practical move 3" ]',
    '}',
    '',
    'EVIDENCE PACKET (full-timeline stratified across early, middle, and late history):',
    JSON.stringify(packet, null, 2),
  ].filter(Boolean).join('\n');
}

export function verifyMirrorReportQuotes(report, messages = []) {
  if (!report || typeof report !== 'object') return report;
  const indexed = [];
  for (let i = 0; i < (messages || []).length; i++) {
    const m = messages[i];
    if (!m || m.isMediaOnly) continue;
    const raw = stripUrls(String(m.text || '').replace(/\s+/g, ' ').trim());
    if (!raw) continue;
    const norm = normalizeQuoteForMatch(raw);
    if (!norm) continue;
    indexed.push({ date: m.date || '', sender: m.sender || '', raw, norm });
  }

  const findMatch = (quote, hintDate = '', hintSender = '') => {
    const qNorm = normalizeQuoteForMatch(quote);
    if (!qNorm || qNorm.length < 3) return null;
    const isHit = (rec) => rec.norm === qNorm || (qNorm.length >= 6 && rec.norm.includes(qNorm));
    if (hintDate) {
      for (const rec of indexed) {
        if (rec.date === hintDate && (!hintSender || rec.sender === hintSender) && isHit(rec)) return rec;
      }
      for (const rec of indexed) {
        if (rec.date === hintDate && isHit(rec)) return rec;
      }
    }
    for (const rec of indexed) {
      if (isHit(rec)) return rec;
    }
    return null;
  };

  let total = 0;
  let verified = 0;
  let dropped = 0;
  const droppedQuotes = [];

  const next = { ...report };

  // Verify receipts strictly: drop fabricated quotes!
  if (Array.isArray(report.receipts)) {
    const kept = [];
    for (const r of report.receipts) {
      if (!r || typeof r !== 'object') continue;
      const q = String(r.quote || r.text || '').trim();
      if (!q) continue;
      total++;
      const hit = indexed.length ? findMatch(q, r.date || '', r.sender || '') : null;
      if (hit) {
        verified++;
        kept.push({
          ...r,
          quote: q,
          date: hit.date || r.date || '',
          sender: hit.sender || r.sender || '',
          verified: true,
        });
      } else {
        dropped++;
        droppedQuotes.push(q);
      }
    }
    next.receipts = kept;
  }

  // Verify quotes inside turning_point, green_flags, watch_outs (strip fabricated quote text, keep observation)
  if (report.turning_point && typeof report.turning_point === 'object') {
    const tp = { ...report.turning_point };
    if (tp.quote) {
      const hit = indexed.length ? findMatch(tp.quote, tp.date || '', tp.sender || '') : null;
      if (hit) {
        tp.date = hit.date || tp.date;
        tp.sender = hit.sender || tp.sender;
        tp.verified = true;
      } else {
        tp.quote = '';
        tp.verified = false;
      }
    }
    next.turning_point = tp;
  }

  const verifyList = (list) => {
    if (!Array.isArray(list)) return [];
    return list.map((item) => {
      if (typeof item === 'string') return { point: item, date: '', sender: '', quote: '', verified: true };
      if (!item || typeof item !== 'object') return null;
      const out = { ...item, point: String(item.point || item.text || item.title || '').trim(), advice: String(item.advice || '').trim() };
      if (!out.point) return null;
      if (out.quote) {
        const hit = indexed.length ? findMatch(out.quote, out.date || '', out.sender || '') : null;
        if (hit) {
          out.date = hit.date || out.date || '';
          out.sender = hit.sender || out.sender || '';
          out.verified = true;
        } else {
          out.quote = '';
          out.verified = false;
        }
      }
      return out;
    }).filter(Boolean);
  };

  next.green_flags = verifyList(report.green_flags);
  next.watch_outs = verifyList(report.watch_outs);

  next.quoteAudit = {
    total,
    verified,
    dropped,
    droppedQuotes,
  };
  return next;
}

function normalizeHalf(val) {
  if (!val) return null;
  if (typeof val === 'string') {
    return { summary: val.trim(), strength: '', blind_spot: '' };
  }
  if (typeof val === 'object') {
    const summary = String(val.summary || '').trim();
    const strength = String(val.strength || '').trim();
    const blind_spot = String(val.blind_spot || val.blindSpot || '').trim();
    if (!summary && !strength && !blind_spot) return null;
    return { summary, strength, blind_spot };
  }
  return null;
}

function normalizeParsedReport(parsed, { source = 'ai', voice = 'mirror', mode = 'friends', provider = null } = {}) {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Mirror Report JSON must be an object with headline, dynamic, and receipts.');
  }
  const hasCore = Boolean(parsed.headline || parsed.dynamic || parsed.verdict_line || (Array.isArray(parsed.receipts) && parsed.receipts.length));
  if (!hasCore) {
    throw new Error('JSON is missing expected Mirror Report fields (headline, dynamic, receipts).');
  }
  const vn = parsed.voice_notes && typeof parsed.voice_notes === 'object' ? parsed.voice_notes : {};
  const isSolo = mode === 'solo';
  return {
    version: MIRROR_REPORT_VERSION,
    source,
    provider,
    voice: MIRROR_VOICES.includes(voice) ? voice : 'mirror',
    mode,
    isSolo,
    headline: String(parsed.headline || 'Your Mirror Report').trim(),
    verdict_line: String(parsed.verdict_line || '').trim(),
    voice_notes: {
      mirror: String(vn.mirror || parsed.verdict_line || '').trim(),
      warmth: String(vn.warmth || parsed.verdict_line || '').trim(),
      coach: String(vn.coach || parsed.verdict_line || '').trim(),
    },
    dynamic: String(parsed.dynamic || '').trim(),
    your_half: normalizeHalf(parsed.your_half),
    their_half: isSolo ? null : normalizeHalf(parsed.their_half),
    turning_point: parsed.turning_point && typeof parsed.turning_point === 'object' ? {
      date: String(parsed.turning_point.date || '').trim(),
      label: String(parsed.turning_point.label || 'Turning point').trim(),
      sender: String(parsed.turning_point.sender || '').trim(),
      quote: String(parsed.turning_point.quote || '').trim(),
      note: String(parsed.turning_point.note || '').trim(),
    } : null,
    green_flags: Array.isArray(parsed.green_flags) ? parsed.green_flags.slice(0, 4).map((x) => (x && typeof x === 'object' ? { ...x, point: String(x.point || x.text || x.title || '').trim(), advice: String(x.advice || '').trim() } : x)) : [],
    watch_outs: Array.isArray(parsed.watch_outs) ? parsed.watch_outs.slice(0, 4).map((x) => (x && typeof x === 'object' ? { ...x, point: String(x.point || x.text || x.title || '').trim(), advice: String(x.advice || '').trim() } : x)) : [],
    receipts: Array.isArray(parsed.receipts) ? parsed.receipts.slice(0, 6).map((r) => ({
      date: String(r?.date || '').trim(),
      sender: String(r?.sender || '').trim(),
      quote: String(r?.quote || r?.text || '').trim(),
      note: String(r?.note || '').trim(),
      count: Number.isFinite(r?.count) ? r.count : null,
    })).filter((r) => r.quote) : [],
    unspoken: String(parsed.unspoken || '').trim(),
    next_moves: Array.isArray(parsed.next_moves) ? parsed.next_moves.map((x) => String(x || '').trim()).filter(Boolean).slice(0, 4) : [],
    generatedAt: new Date().toISOString(),
  };
}

export function parsePastedMirrorReport(rawJson, messages = [], meta = {}) {
  const parsed = extractJson(rawJson);
  const mode = String(parsed?.mode || meta?.modeOverride || meta?.mode || 'friends').toLowerCase();
  const normalized = normalizeParsedReport(parsed, { source: 'pasted', voice: 'mirror', mode, provider: 'Imported notes' });
  return verifyMirrorReportQuotes(normalized, messages);
}

export async function generateMirrorReportAI(messages = [], days = [], meta = {}, { voice = 'mirror', extraContext = '', engine = 'auto', workerUrl = '', geminiKey = '', signal } = {}) {
  if (!Array.isArray(messages) || !messages.length) {
    throw new Error('Load a chat export with readable messages before building the Mirror Report.');
  }
  const effectiveEngine = engine === 'local' ? 'auto' : engine;
  const info = describeProvider(effectiveEngine, workerUrl, geminiKey);
  if (!info.configured) {
    throw new Error('Reading service is not available right now. Please try again later.');
  }
  const packet = buildMirrorEvidencePacket(messages, days, meta, extraContext);
  const prompt = buildMirrorAiPrompt(packet, voice);
  const raw = await runPrompt(prompt, { engine: effectiveEngine, workerUrl, geminiKey, signal });
  const parsed = extractJson(raw);
  const normalized = normalizeParsedReport(parsed, {
    source: 'ai',
    voice,
    mode: packet.mode,
    provider: info.providerName,
  });
  normalized.extraContextUsed = Boolean(packet.extraContext);
  return verifyMirrorReportQuotes(normalized, messages);
}
