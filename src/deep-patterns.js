// Deep forensic conversation pattern engine (100% local, zero external deps, O(n) single-pass).
import { stripUrls, isLinkOnlyText } from './url-utils.js';
import { isMetaNoiseText, FILLER_RE } from './daily-scenes.js';
import { detectChatMode } from './psych-engine.js';

export const DEEP_PATTERNS_VERSION = 1;

const MAX_QUOTE_LEN = 180;
const MAX_TRACKED_WORDS = 25000;
const MAX_BAND_WORDS = 600;
const MAX_RESERVOIR = 3000;
const MAX_PERIOD_RESERVOIR = 1500;
const MAX_CANDIDATES = 10;

// Platform-generated placeholders beyond isMetaNoiseText()
const EXTRA_NOISE_RE = /^(?:(?:you|.+?)\s+(?:sent|shared|forwarded|liked|loved|laughed at|emphasized|disliked|questioned)\s+(?:a|an)\s+(?:attachment|reel|post|story|link|photo|video|message|sticker|audio|voice\s*note|voice\s*message|gif|media|file|contact|location|clip)\.?|(?:sent|shared)\s+(?:a|an)\s+(?:reel|post|story|photo|video|link|sticker|voice\s*(?:note|message)|audio|media|gif|clip|contact|attachment)\b.*|.+\s+has\s+invited\s+you\s+to\s+join\s+(?:a|the)\s+(?:blend|playlist|group|jam|session|room)\b.*|instagram[\s_]+user(?:\s*\d+)?|this\s+(?:message|story|reel|post|content|attachment)\s+is\s+(?:no longer\s+)?unavailable\.?|attachment\s+unavailable\.?|message\s+unavailable\.?|waiting\s+for\s+this\s+message\.?|tap\s+to\s+retry\.?|video\s+chat\s+(?:started|ended|missed)\.?|missed\s+(?:a\s+)?(?:call|video\s+chat|audio\s+call|voice\s+call)\.?|started\s+a\s+video\s+chat\.?|pinned\s+a\s+message\.?|you\s+unsent\s+a\s+message\.?|null|undefined)$/i;

const URL_HINT_RE = /https?:|www\.|youtu\.be|youtube\.com|instagram\.com|instagr\.am|spotify\.com|tiktok\.com|twitter\.com|x\.com\/|reddit\.com|pinterest\.com|facebook\.com|fb\.watch|bit\.ly|tinyurl\.com|t\.me\/|wa\.me\/|drive\.google|docs\.google|maps\.google|goo\.gl/i;

const DRY_REPLY_RE = /^(?:ok(?:ay)?|k+|kk+|hm+|hmm+|ha+|haa+n?|nah+|nope|yep|yup|yeah?|ya|nice|cool|fine|sure|idk|alr|aight|alright|oh+|ah+|lol+|lmao+|accha|acha|theek|thik)\W*$/i;

const APOLOGY_RE = /\b(?:i(?:'m| am)\s+sorry|sorry|my\s+bad|apologi[sz]\w*|forgive|didn'?t\s+mean|maaf|meri\s+galti|galti\s+ho|bura\s+mat\s+maan)\b/i;
const CARE_SOFT_RE = /\b(?:miss(?:ed|ing)?\s+(?:you|u|talking|home|ghar)|busy|call\s+(?:me|you|back|later|kar|kr)?|later|free\s+(?:now|today|tonight|later|hai|ho)|check(?:ing)?\s+in|are\s+you\s+(?:okay|ok|alright|safe|home|tired)|reached\s+home|take\s+care|rest\s+well|sleep\s+well|please|pls|plz|wish\s+(?:you|i)|baat\s+(?:kar|karni|hogi|hai)|thik\s+(?:hai|ho|h)|theek\s+(?:hai|ho|h)|bata(?:o|na)?|btao|suno?|tabiyat|dawai|khana\s+khaya|pareshan|thak\s+gaya|thak\s+gayi|neend|naraz|gussa|samajh)\b/i;
const MOOD_WORD_RE = /^(?:tired|exhausted|sleepy|stressed|anxious|worried|scared|sad|lonely|happy|excited|proud|calm|peaceful|bored|angry|upset|annoyed|hurt|grateful|thankful|missing|missed|sorry|laugh|funny|crazy|weird|busy|late|night|sleep|morning|dream|coffee|chai|home|food|work|study|exam|music|movie|rain|quiet|alone|safe|better|worse|heavy|light|okay|good|great|rough|tough|hard|soft|warm|cold|miss|love|care|hope|wish|trust|promise|nervous|proud|chill|mood|vibe|thaka|thaki|pareshan|khush|udas|dar|yaad|pyaar|neend|gussa|naraz|sukoon|tension|beemar|bukhar|aaram)$/i;

const STOPWORDS = new Set((
  // English function words & common chat verbs/adverbs
  'the and for you that with this have from not but are was were your they their them what when where which who whom whose how why can could would should shall will may might must just really like good great best better bad worse got get gets getting going gone been being also into about over after before more most some any all out off too very now then than here there its our ours his her hers she him yes yeah yea yep yup nah nope okay ok okie okey alright aight sure fine hmm hm haa haan hai hain tha thi the hey hello hi bye goodnight morning night afternoon evening today tomorrow yesterday tonight much many few both each every one two three still know knew known think thought feel felt want wanted need needed make made making time times back well come came coming let lets say said saying tell told see saw seen look looking even way right left same other another such only own next last first second third new old big small long short little high low own end put run set try tried ask asked call called keep kept give gave take took wait waiting done doing did does has had might must never always ever already often sometimes usually maybe probably actually literally basically honestly seriously really totally completely absolutely pretty quite rather almost barely hardly nearly just even though although because since while until unless during within without against between through under around along across upon toward towards behind beyond ' +
  'dont cant wont didnt isnt arent wasnt werent doesnt hasnt havent hadnt wouldnt couldnt shouldnt youre ive ill youve youll youd thats theres whats hes shes theyre weve aint gonna wanna gotta kinda sorta alot ' +
  'bro bruh dude man guy guys girl lol lmao lmfao rofl omg tbh ngl fr rn idk idc ikr pls plz thx ty tysm thanks thank sorry sry btw fyi asap lmk brb gtg ttyl smh nvm ' +
  // Platform / URL residue
  'http https www com org net io co in reel reels instagram insta youtube youtu spotify tiktok twitter reddit facebook whatsapp snapchat telegram link links attachment attached liked reacted message messages unsent deleted omitted media photo photos video videos audio voice note sticker gif image forwarded shared unavailable send sent null undefined file ' +
  // Hinglish / Hindi fillers, pronouns, auxiliaries, postpositions & discourse words
  'kya kyu kyun kyuki kyunki nahi nahin nhi nai naii ha han na naa thik theek acha accha achha yaar yar yaara bhai bhaiji bhi toh aur par lekin magar mein main mujhe mujhse mera meri mere tera teri tere tujhe tujhse tum tumhe tumhara tumhari tumhare aap aapka aapki aapke apna apni apne hum hume humara humari humare uska uski usko usse unka unki unko unse iska iski isko yeh ye woh wo koi kuch sab sabhi saare abhi phir fir baad pehle pahle kar kro karo karna krna karta karti karte kiya diya liya gaya gayi gaye raha rahi rahe rha rhi rhe hoga hogi hoge hota hoti hote hua hui hue hun hoon hu wala wali wale bhot bohot bahut zyada zada thoda thodi thode bas bass oye oi abe abey arre are arey waise vaise aise jaise sirf lag laga lagi lage raho sakta sakti sakte chahiye chaiye padega padegi hogya hogaya hogayi idhar udhar yaha yahan waha wahan jab tab kab agar tak saath sath bina kaisa kaisi kaise kaha kahan kaun kitna kitni kitne matlab mtlb samajh smjh samjha samjhi dekh dekho deko suno sun bolo bol bola boli bata batao btao pata pta puch puche soch socha sochi aaj kal parso din raat subah shaam waqt samay jao aao aaja chal chalo ruk ruko mat sahi galat bilkul pakka sach sachi sacchi baat bat baatein kaam kam neend nind de do le lo ja aa re ji jee beta beti mummy papa maa amma dad mom ' +
  // Common Hinglish verb auxiliaries, conjugations & time fillers (never standalone topics)
  'dena dene denge dengi deta deti dete dega degi dedu dede dedena lena lene lenge lengi leta leti lete lega legi lelu lele bhej bheja bheji bheje bhejo bhejna bhejne bhejenge bhejunga bhejungi aana aane aaya aayi aaye aaunga aaungi jayega jayegi jaunga jaungi jana jaana jane jaane rakh rakha rakhi rakhe rakho rakhna rakhne mil mila mili mile milna milne milenge pad pada padi pade padna padne reh rehna rehne rahiye hona hone karenge karunga karungi krte krti krta krne acche ache achhe baje aaspas aaspaas subha sham dophar dopahar jaldi aaram aram zaroor zarur seedha sidha khana khaya khayi kha sona sone soya soyi uth utha uthi uthna padh padha padhna bolna kehna keh kaha kahi sunna dekhna samajhna puchna pooch poochna batana maang mang waala waali waale kuchh cheez chiz jaise aise wese vaise jada jyada bura buri ekdum ekdam behen didi bhaiya ghar ' +
  'nice cool cute fun funny real fake true false weird crazy busy free late early sleep wake eat ate drink read write play work home house room bed day days week weeks month months year years hour hours min mins minute minutes sec secs'
).split(/\s+/).filter(Boolean));

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const BANDS = [
  { id: 'morning', label: 'Morning check-ins', hoursLabel: '06:00–10:59', test: (h) => h >= 6 && h <= 10 },
  { id: 'midday', label: 'Midday check-ins', hoursLabel: '11:00–14:59', test: (h) => h >= 11 && h <= 14 },
  { id: 'evening', label: 'Evening unwind', hoursLabel: '17:00–21:59', test: (h) => h >= 17 && h <= 21 },
  { id: 'late', label: 'Late-night hours', hoursLabel: '22:00–03:59', test: (h) => h >= 22 || h <= 3 },
];

const dateDayMsCache = new Map();
function dayMsFor(dateStr) {
  let v = dateDayMsCache.get(dateStr);
  if (v !== undefined) return v;
  const s = String(dateStr || '');
  const y = Number(s.slice(0, 4)) || 2020;
  const m = Number(s.slice(5, 7)) || 1;
  const d = Number(s.slice(8, 10)) || 1;
  v = Date.UTC(y, m - 1, d);
  if (dateDayMsCache.size < 4000) dateDayMsCache.set(dateStr, v);
  return v;
}

function fastHour(m) {
  if (Number.isFinite(m.hour) && m.hour >= 0 && m.hour < 24) return m.hour;
  const t = String(m.time || '');
  const colon = t.indexOf(':');
  if (colon <= 0) return 0;
  const h = Number(t.slice(0, colon));
  return Number.isFinite(h) && h >= 0 && h < 24 ? h : 0;
}

function fastMinute(m) {
  const t = String(m.time || '');
  const colon = t.indexOf(':');
  if (colon < 0) return 0;
  const mi = Number(t.slice(colon + 1, colon + 3));
  return Number.isFinite(mi) && mi >= 0 && mi < 60 ? mi : 0;
}

function fastTs(m) {
  if (Number.isFinite(m.ts) && m.ts > 0) return m.ts;
  return dayMsFor(m.date) + (fastHour(m) * 60 + fastMinute(m)) * 60000;
}

function cleanText(raw) {
  const collapsed = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!collapsed) return '';
  if (URL_HINT_RE.test(collapsed)) {
    if (isLinkOnlyText(collapsed)) return '';
    return stripUrls(collapsed);
  }
  return collapsed;
}

function isUsableRecord(m) {
  if (!m || m.isMediaOnly || !m.sender) return null;
  const raw = String(m.text || '').replace(/\s+/g, ' ').trim();
  if (!raw || raw.length < 2) return null;
  if (isMetaNoiseText(raw) || EXTRA_NOISE_RE.test(raw)) return null;
  const txt = cleanText(raw);
  if (!txt || txt.length < 2) return null;
  if (isMetaNoiseText(txt) || EXTRA_NOISE_RE.test(txt)) return null;
  return txt;
}

function shortQuote(text, max = MAX_QUOTE_LEN) {
  const t = stripUrls(String(text || '').replace(/\s+/g, ' ').trim());
  if (t.length <= max) return t;
  const sliced = t.slice(0, max - 1);
  const cut = sliced.lastIndexOf(' ');
  return (cut > max * 0.6 ? sliced.slice(0, cut) : sliced) + '…';
}

function inlineQuote(text, max = 96) {
  return shortQuote(text, max).replace(/^["“]+|["”]+$/g, '');
}

function evidenceItem(rec) {
  if (!rec) return null;
  return {
    date: rec.date || '',
    time: rec.time || '',
    sender: rec.sender || '',
    text: shortQuote(rec.text, MAX_QUOTE_LEN),
  };
}

function dedupeEvidence(items, limit = 3) {
  const out = [];
  const seenKeys = new Set();
  const seenTexts = new Set();
  const fallback = [];
  for (const item of items) {
    if (!item || !item.text) continue;
    const norm = item.text.toLowerCase().slice(0, 64);
    const key = `${item.date}|${item.sender}|${norm}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    if (seenTexts.has(norm)) {
      fallback.push(item);
      continue;
    }
    seenTexts.add(norm);
    out.push(item);
    if (out.length >= limit) return out;
  }
  for (const item of fallback) {
    out.push(item);
    if (out.length >= limit) break;
  }
  return out;
}

function isMeaningfulToken(tok, nameTokens) {
  if (!tok || tok.length < 3 || tok.length > 24) return false;
  if (nameTokens.has(tok)) return false;
  if (STOPWORDS.has(tok)) return false;
  const dedupEnd = tok.replace(/([\p{L}])\1$/u, '$1');
  if (dedupEnd !== tok && STOPWORDS.has(dedupEnd)) return false;
  const dedupTriple = tok.replace(/([\p{L}])\1{2,}/gu, '$1');
  if (dedupTriple !== tok && (dedupTriple.length < 3 || STOPWORDS.has(dedupTriple))) return false;
  if (/(.)\1{3,}/u.test(tok)) return false;
  return true;
}

function pushTopCandidate(arr, item, max = MAX_CANDIDATES) {
  if (!item) return;
  if (arr.length < max) {
    arr.push(item);
    return;
  }
  let minIdx = 0;
  for (let i = 1; i < arr.length; i++) {
    if (arr[i].score < arr[minIdx].score) minIdx = i;
  }
  if (item.score > arr[minIdx].score) {
    // Prefer date diversity when scores are close
    const sameDate = arr.findIndex((x) => x.date === item.date && item.score >= x.score);
    arr[sameDate >= 0 ? sameDate : minIdx] = item;
  }
}

function bestFrom(arr, excludeKeys = null) {
  if (!arr?.length) return null;
  const sorted = arr.slice().sort((a, b) => b.score - a.score);
  if (!excludeKeys) return sorted[0];
  for (const item of sorted) {
    const key = `${item.date}|${item.time}|${item.sender}`;
    if (!excludeKeys.has(key)) return item;
  }
  return sorted[0];
}

function addReservoir(arr, val, seenCount, cap) {
  if (arr.length < cap) {
    arr.push(val);
    return;
  }
  // Deterministic stride-like replacement so tests & reports stay reproducible without Math.random()
  const idx = ((seenCount * 2654435761) >>> 0) % seenCount;
  if (idx < cap) arr[idx] = val;
}

function percentile(nums, p) {
  if (!nums.length) return 0;
  const s = nums.slice().sort((a, b) => a - b);
  if (s.length === 1) return s[0];
  const idx = Math.min(s.length - 1, Math.max(0, Math.round((p / 100) * (s.length - 1))));
  return s[idx];
}

function fmtGap(mins) {
  if (!Number.isFinite(mins) || mins <= 0) return '<1m';
  if (mins < 60) return `${Math.round(mins)}m`;
  const h = mins / 60;
  if (h < 48) return `${h.toFixed(h < 10 ? 1 : 0)}h`;
  return `${Math.round(h / 24)}d`;
}

function fmtHour(h) {
  const hr = ((h % 24) + 24) % 24;
  if (hr === 0) return '12:00 AM';
  if (hr === 12) return '12:00 PM';
  return hr < 12 ? `${hr}:00 AM` : `${hr - 12}:00 PM`;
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

function quoteQuality(text, wordCount, isQuestion) {
  if (FILLER_RE.test(text) || DRY_REPLY_RE.test(text)) return -5;
  let score = 0;
  if (text.length >= 24 && text.length <= 165) score += 4;
  else if (text.length >= 14) score += 2.2;
  else if (text.length >= 8) score += 0.8;
  score += Math.min(3.5, Math.max(0, wordCount - 2) * 0.45);
  if (isQuestion) score += 1.4;
  if (APOLOGY_RE.test(text)) score += 1.5;
  if (CARE_SOFT_RE.test(text)) score += 1.2;
  if (text.length > 210) score -= 1;
  return score;
}

function countWords(text) {
  let count = 0;
  let inWord = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    const ws = ch === 32 || ch === 9 || ch === 10 || ch === 13;
    if (!ws && !inWord) {
      inWord = true;
      count++;
    } else if (ws) {
      inWord = false;
    }
  }
  return count;
}

function resolveMode(clean, youName, partnerName, meta) {
  const explicit = String(meta?.mode || '').toLowerCase();
  if (explicit === 'family' || explicit === 'friends' || explicit === 'work' || explicit === 'romantic' || explicit === 'solo') {
    return explicit;
  }
  if (!clean.length) return 'friends';
  const maxSample = 6000;
  if (clean.length <= maxSample) return detectChatMode(clean, youName, partnerName);
  const step = clean.length / maxSample;
  const sampled = [];
  for (let i = 0; i < maxSample; i++) sampled.push(clean[Math.floor(i * step)]);
  return detectChatMode(sampled, youName, partnerName);
}

function emptyReport(note) {
  return {
    headline: 'Not enough readable messages yet',
    subhead: 'Add a fuller chat export to uncover timing shifts, recurring themes, and grounded quotes.',
    confidenceNote: note || '0 readable messages — no patterns inferred.',
    mode: 'friends',
    bigQuestions: [],
    shift: { rows: [], shiftSummary: '', periods: null },
    microPatterns: [],
    rituals: [],
    comeback: null,
    keepStopAsk: { title: 'Waiting for more conversation', items: [] },
  };
}

function topMoodWord(map, exclude = null) {
  let bestWord = '';
  let bestCount = 0;
  for (const [word, count] of map) {
    if (exclude && exclude.has(word)) continue;
    if (count > bestCount && MOOD_WORD_RE.test(word)) {
      bestCount = count;
      bestWord = word;
    }
  }
  return bestCount >= 2 ? { word: bestWord, count: bestCount } : null;
}

function topWordFromMap(map, minCount = 2) {
  let best = '';
  let bestCount = 0;
  for (const [w, c] of map) {
    if (c > bestCount) {
      bestCount = c;
      best = w;
    }
  }
  return bestCount >= minCount ? { word: best, count: bestCount } : null;
}

function modeCopy(mode) {
  if (mode === 'family') {
    return {
      q1: 'When did the sharpest energy show up — and who got the tired replies?',
      q2: 'Who usually reached back first when things went quiet?',
      q3: 'What topic kept coming back between you — and did it ever settle?',
      q4: 'What got asked gently — and which check-ins slipped past?',
      ksaTitle: 'Small things worth noticing at home',
      tags: ["I'D KEEP", "I'D STOP", "I'D ASK"],
    };
  }
  if (mode === 'work') {
    return {
      q1: 'When did the clearest thinking happen — and when did replies turn terse?',
      q2: 'Who kept following up when threads went quiet?',
      q3: 'What thread kept resurfacing — and did it actually wrap up?',
      q4: 'What stayed open-ended, hedged, or waited on an answer?',
      ksaTitle: 'Working rhythm takeaways',
      tags: ['KEEP', 'ADJUST', 'CHECK'],
    };
  }
  if (mode === 'solo') {
    return {
      q1: 'When is your mind sharpest in these notes — and when does it run thin?',
      q2: 'What pulled you back to writing after a quiet stretch?',
      q3: 'What subject kept pulling you back across these pages?',
      q4: 'What kept coming up as a question you hadn’t answered yet?',
      ksaTitle: 'Notes from your own rhythm',
      tags: ['KEEP', 'ADJUST', 'CHECK'],
    };
  }
  if (mode === 'romantic') {
    return {
      q1: 'Who gave their best energy — and who got what was left?',
      q2: 'Who kept showing up, even when it went quiet?',
      q3: 'What kept coming back — and did it ever settle?',
      q4: 'What stayed half-said or asked carefully?',
      ksaTitle: 'What I would do with this',
      tags: ["I'D KEEP", "I'D STOP", "I'D ASK"],
    };
  }
  // friends
  return {
    q1: 'Who brought the fresh energy — and who answered half-asleep?',
    q2: 'Who kept nudging the thread back to life after a quiet stretch?',
    q3: 'What kept looping back into your chat — and did it ever fade?',
    q4: 'What got softened, apologized for, or left hanging?',
    ksaTitle: 'What stands out in this friendship',
    tags: ["I'D KEEP", "I'D STOP", "I'D ASK"],
  };
}

function buildHeadline(mode, totalMsgs, peakHour, latePct, comeback, leadStarter, starterPct, A, B, dayCount) {
  const countStr = totalMsgs.toLocaleString();
  const peakStr = fmtHour(peakHour);
  if (mode === 'solo') {
    return {
      headline: `${countStr} entries, ${peakStr} peaks, and the threads you kept returning to`,
      subhead: `A local reading of ${dayCount} active ${dayCount === 1 ? 'day' : 'days'} — tracking when you write, what repeats, and where quiet stretches fall.`,
    };
  }
  if (mode === 'family') {
    if (latePct >= 28) {
      return {
        headline: `${countStr} messages, ${peakStr} check-ins, and who stayed up replying`,
        subhead: `${A} and ${B} across ${dayCount} active days — the everyday rhythm of showing up, checking in, and answering after a busy day.`,
      };
    }
    return {
      headline: `${countStr} messages, ${peakStr} check-ins, and who kept calling back`,
      subhead: `${A} and ${B} across ${dayCount} active days — tracking who nudged the thread, what topics stayed in rotation, and how replies shifted over time.`,
    };
  }
  if (mode === 'work') {
    return {
      headline: `${countStr} messages, ${peakStr} sprints, and who kept threads moving`,
      subhead: `${A} and ${B} across ${dayCount} active days — timing, follow-ups, reply lag, and the topics that kept coming back.`,
    };
  }
  if (mode === 'romantic') {
    if (latePct >= 25) {
      return {
        headline: `${countStr} messages, ${peakStr} bursts, and who kept coming back`,
        subhead: `Across ${dayCount} active days between ${A} and ${B}, ${latePct}% landed between 10:00 PM and 3:59 AM — here is what the timing and quotes actually show.`,
      };
    }
    if (comeback && comeback.daysGap >= 5) {
      return {
        headline: `${countStr} messages, a ${comeback.daysGap}-day silence, and who broke it first`,
        subhead: `Across ${dayCount} active days between ${A} and ${B} — exact patterns in effort, pacing, recurring words, and the moments that stood still.`,
      };
    }
    return {
      headline: `${countStr} messages, ${leadStarter} opening ${starterPct}% of turns, and what lingered`,
      subhead: `Across ${dayCount} active days between ${A} and ${B} — tracing where the energy peaked, who followed up, and what stayed half-said.`,
    };
  }
  // friends
  if (latePct >= 25) {
    return {
      headline: `${countStr} messages, ${peakStr} bursts, and who kept the thread alive`,
      subhead: `${A} and ${B} across ${dayCount} active days — ${latePct}% of it happened after 10:00 PM, with clear patterns in who opens and what loops back.`,
    };
  }
  return {
    headline: `${countStr} messages, ${peakStr} peaks, and who kept coming back`,
    subhead: `${A} and ${B} across ${dayCount} active days — real counts on pacing, silence breaks, recurring words, and the small habits underneath.`,
  };
}

function makeSpeakerAcc(name) {
  return {
    name,
    count: 0,
    words: 0,
    questions: 0,
    apologies: 0,
    softBids: 0,
    unansweredQuestions: 0,
    unansweredBids: 0,
    starts: 0,
    reinit12h: 0,
    reinit24h: 0,
    turns: 0,
    doubleTurns: 0,
    tripleTurns: 0,
    maxBurst: 0,
    maxBurstSample: null,
    nightCount: 0,
    nightWords: 0,
    dayCount: 0,
    dayWords: 0,
    peakCount: 0,
    peakWords: 0,
    lateClippedCount: 0,
    replySeen: 0,
    replyGaps: [],
    hourCounts: new Int32Array(24),
    peakCandidates: [],
    clippedCandidates: [],
    comebackCandidates: [],
    unansweredCandidates: [],
    repairCandidates: [],
    softCandidates: [],
    apologyCandidates: [],
    unansweredQCandidates: [],
  };
}

function makePeriodAcc() {
  return {
    count: 0,
    words: 0,
    lateCount: 0,
    startsTotal: 0,
    startsBy: new Map(),
    replySeen: 0,
    replyGaps: [],
    firstDate: '',
    lastDate: '',
  };
}

export function buildDeepReport(messages = [], days = [], meta = {}) {
  if (!Array.isArray(messages) || !messages.length) {
    return emptyReport('0 readable messages — add a chat export with conversation text to unlock pattern analysis.');
  }

  // Pass 0: clean usable records & verify chronological order without sorting if already sorted
  const clean = [];
  const speakerCounts = new Map();
  let prevTs = -Infinity;
  let outOfOrder = false;

  for (let i = 0; i < messages.length; i++) {
    const m = messages[i];
    const text = isUsableRecord(m);
    if (!text) continue;
    const ts = fastTs(m);
    if (ts < prevTs) outOfOrder = true;
    prevTs = ts;
    const hour = fastHour(m);
    clean.push({
      date: m.date || '',
      time: m.time || '',
      hour,
      ts,
      sender: m.sender,
      text,
    });
    speakerCounts.set(m.sender, (speakerCounts.get(m.sender) || 0) + 1);
  }

  const total = clean.length;
  if (!total) {
    return emptyReport('All entries were empty, URL-only, media placeholders, or platform meta noise.');
  }
  if (outOfOrder) {
    clean.sort((a, b) => a.ts - b.ts);
  }

  const rankedSpeakers = [...speakerCounts.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name);
  const A = (meta?.youName && speakerCounts.has(meta.youName)) ? meta.youName : (rankedSpeakers[0] || 'Speaker A');
  const B = (meta?.partnerName && speakerCounts.has(meta.partnerName) && meta.partnerName !== A)
    ? meta.partnerName
    : (rankedSpeakers.find((s) => s !== A) || '');

  const mode = resolveMode(clean, A, B || A, meta);
  const isSolo = mode === 'solo' || !B;
  const copy = modeCopy(mode);

  const nameTokens = new Set();
  for (const s of rankedSpeakers.slice(0, 8)) {
    for (const part of String(s).toLocaleLowerCase().match(/[\p{L}]{2,24}/gu) || []) {
      nameTokens.add(part);
    }
  }

  // Single linear pass accumulators
  const spMap = new Map();
  const getSp = (name) => {
    let acc = spMap.get(name);
    if (!acc) {
      acc = makeSpeakerAcc(name);
      spMap.set(name, acc);
    }
    return acc;
  };
  getSp(A);
  if (B) getSp(B);

  const hourly = new Int32Array(24);
  const weekdayCounts = new Int32Array(7);
  let weekendCount = 0;
  let after10Count = 0;
  let activeDays = 0;
  let lastSeenDate = '';

  const t1 = Math.floor(total / 3);
  const t2 = Math.floor((total * 2) / 3);
  const mid = Math.floor(total / 2);
  const periods = [makePeriodAcc(), makePeriodAcc(), makePeriodAcc()];

  const wordStats = new Map(); // word -> { total, early, late, countA, countB, dayCount, lastDayIdx, dayCountA, lastDayA, dayCountB, lastDayB }
  const nightMood = new Map();
  const dayMood = new Map();
  const nightSamples = [];
  const daySamples = [];
  const weekendSamples = [];

  const bandAcc = BANDS.map((b) => ({
    ...b,
    count: 0,
    activeDays: 0,
    lastDayIdx: -1,
    words: new Map(),
    bigrams: new Map(),
    samples: [],
  }));

  let longestGapMs = 0;
  let longestGapBefore = null;
  let longestGapAfter = null;

  // Burst & unanswered-turn tracking
  let runSender = null;
  let runCount = 0;
  let runBestMsg = null;
  let runBestScore = -999;
  let runHasQuestion = false;
  let runHasPrompt = false;
  let runPromptMsg = null;
  let runLastMsg = null;
  let runAnswered = false;
  let prev = null;
  let dayIdx = -1;

  for (let i = 0; i < total; i++) {
    const m = clean[i];
    const sp = getSp(m.sender);
    const hr = m.hour;
    const txt = m.text;
    const wc = countWords(txt);
    const isQ = txt.indexOf('?') >= 0 || txt.indexOf('？') >= 0;
    const isDry = wc <= 2 && DRY_REPLY_RE.test(txt);
    const isApol = APOLOGY_RE.test(txt);
    const isSoft = !isApol && CARE_SOFT_RE.test(txt);
    const qScore = quoteQuality(txt, wc, isQ);
    const isLate22 = hr >= 22 || hr < 4;
    const isNight23 = hr >= 23 || hr < 5;
    const isDay = hr >= 7 && hr <= 21;
    const isSecondHalf = i >= mid;

    if (m.date !== lastSeenDate) {
      lastSeenDate = m.date;
      activeDays++;
      dayIdx = activeDays;
    }

    sp.count++;
    sp.words += wc;
    sp.hourCounts[hr]++;
    if (isQ) sp.questions++;
    if (isApol) sp.apologies++;
    if (isSoft || isApol) sp.softBids++;
    if (isNight23) {
      sp.nightCount++;
      sp.nightWords += wc;
      if (isDry || wc <= 3) sp.lateClippedCount++;
    } else if (isDay) {
      sp.dayCount++;
      sp.dayWords += wc;
    }

    hourly[hr]++;
    if (isLate22) after10Count++;

    const wd = new Date(dayMsFor(m.date)).getUTCDay();
    weekdayCounts[wd]++;
    if (wd === 0 || wd === 6) {
      weekendCount++;
      if (qScore >= 3.5) pushTopCandidate(weekendSamples, { ...m, score: qScore }, 6);
    }

    // Period drift tracking
    const pIdx = i < t1 ? 0 : i < t2 ? 1 : 2;
    const pAcc = periods[pIdx];
    pAcc.count++;
    pAcc.words += wc;
    if (isLate22) pAcc.lateCount++;
    if (!pAcc.firstDate) pAcc.firstDate = m.date;
    pAcc.lastDate = m.date;

    // Inter-message gap & turn tracking
    if (!prev) {
      sp.starts++;
      pAcc.startsTotal++;
      pAcc.startsBy.set(m.sender, (pAcc.startsBy.get(m.sender) || 0) + 1);
      runSender = m.sender;
      runCount = 1;
      sp.turns++;
      runBestMsg = m;
      runBestScore = qScore;
      runHasQuestion = isQ;
      runHasPrompt = isQ || wc >= 6;
      runPromptMsg = runHasPrompt ? m : null;
      runLastMsg = m;
      runAnswered = false;
    } else {
      const gapMs = m.ts - prev.ts;
      const gapMins = gapMs / 60000;
      const sameSender = m.sender === prev.sender;

      if (gapMs > longestGapMs) {
        longestGapMs = gapMs;
        longestGapBefore = prev;
        longestGapAfter = m;
      }

      if (gapMins >= 240) {
        sp.starts++;
        pAcc.startsTotal++;
        pAcc.startsBy.set(m.sender, (pAcc.startsBy.get(m.sender) || 0) + 1);
      }

      if (gapMins >= 720) {
        sp.reinit12h++;
        if (qScore >= 1.5) pushTopCandidate(sp.comebackCandidates, { ...m, score: qScore + (gapMins >= 1440 ? 2 : 0) }, 8);
      }
      if (gapMins >= 1440) {
        sp.reinit24h++;
        if (qScore >= 1) pushTopCandidate(sp.repairCandidates, { ...m, score: qScore + Math.min(3, gapMins / 2880) }, 6);
      }

      if (!sameSender) {
        // Close previous sender's burst
        const prevSp = getSp(prev.sender);
        if (runCount >= 2) prevSp.doubleTurns++;
        if (runCount >= 3) prevSp.tripleTurns++;
        if (runCount > prevSp.maxBurst) {
          prevSp.maxBurst = runCount;
          prevSp.maxBurstSample = runBestMsg;
        }
        // Check unanswered question/bid: delayed reply >= 2h counts as lingering
        if (runHasQuestion && gapMins >= 120 && runPromptMsg) {
          prevSp.unansweredQuestions++;
          pushTopCandidate(prevSp.unansweredQCandidates, { ...runPromptMsg, score: quoteQuality(runPromptMsg.text, countWords(runPromptMsg.text), true) + 1 }, 6);
        }
        if (gapMins > 0 && gapMins <= 720) {
          sp.replySeen++;
          addReservoir(sp.replyGaps, gapMins, sp.replySeen, MAX_RESERVOIR);
          pAcc.replySeen++;
          addReservoir(pAcc.replyGaps, gapMins, pAcc.replySeen, MAX_PERIOD_RESERVOIR);
        }
        // Start new turn
        sp.turns++;
        runSender = m.sender;
        runCount = 1;
        runBestMsg = m;
        runBestScore = qScore;
        runHasQuestion = isQ;
        runHasPrompt = isQ || wc >= 6;
        runPromptMsg = runHasPrompt ? m : null;
        runLastMsg = m;
        runAnswered = true;
      } else {
        // Same sender continuing
        if (gapMins >= 120 && runHasPrompt && !runAnswered && runPromptMsg) {
          sp.unansweredBids++;
          pushTopCandidate(sp.unansweredCandidates, { ...runPromptMsg, score: quoteQuality(runPromptMsg.text, countWords(runPromptMsg.text), runHasQuestion) + Math.min(3, gapMins / 360) }, 8);
          if (runHasQuestion) {
            sp.unansweredQuestions++;
            pushTopCandidate(sp.unansweredQCandidates, { ...runPromptMsg, score: quoteQuality(runPromptMsg.text, countWords(runPromptMsg.text), true) + 1.5 }, 6);
          }
          // Reset prompt after recording so one silence doesn't triple-count
          runHasPrompt = false;
          runHasQuestion = false;
          runPromptMsg = null;
        }
        // Separate turn on a 4h+ self-re-initiation
        if (gapMins >= 240) {
          if (runCount >= 2) sp.doubleTurns++;
          if (runCount >= 3) sp.tripleTurns++;
          if (runCount > sp.maxBurst) {
            sp.maxBurst = runCount;
            sp.maxBurstSample = runBestMsg;
          }
          sp.turns++;
          runCount = 1;
          runBestMsg = m;
          runBestScore = qScore;
          runHasQuestion = isQ;
          runHasPrompt = isQ || wc >= 6;
          runPromptMsg = runHasPrompt ? m : null;
          runAnswered = false;
        } else {
          runCount++;
          if (qScore > runBestScore) {
            runBestScore = qScore;
            runBestMsg = m;
          }
          if (isQ) {
            runHasQuestion = true;
            runHasPrompt = true;
            runPromptMsg = m;
          } else if (!runHasPrompt && wc >= 6) {
            runHasPrompt = true;
            runPromptMsg = m;
          }
        }
        runLastMsg = m;
      }
    }

    // Quote candidate buckets
    if (isDay && wc >= 5 && qScore >= 2.5) {
      pushTopCandidate(sp.peakCandidates, { ...m, score: qScore + Math.min(2, wc / 12) }, 8);
      if (daySamples.length < 6 || qScore >= 5) pushTopCandidate(daySamples, { ...m, score: qScore }, 6);
    }
    if (isNight23) {
      if (qScore >= 2.5) pushTopCandidate(nightSamples, { ...m, score: qScore }, 6);
      if ((isDry || wc <= 4) && txt.length >= 2) {
        const clipScore = isDry ? 4 : Math.max(1, 5 - wc);
        pushTopCandidate(sp.clippedCandidates, { ...m, score: clipScore }, 6);
      }
    }
    if (isApol && qScore >= 0.5) pushTopCandidate(sp.apologyCandidates, { ...m, score: qScore + 1.5 }, 6);
    if ((isSoft || isApol) && qScore >= 1.5) pushTopCandidate(sp.softCandidates, { ...m, score: qScore + (isQ ? 1 : 0) }, 8);

    // Tokenize once for word stats, mood maps, and rituals
    const rawTokens = txt.toLocaleLowerCase().match(/[\p{L}]{3,24}/gu);
    let prevTok = '';
    let bandBigram = '';
    if (rawTokens && rawTokens.length) {
      const seenInMsg = new Set();
      for (let k = 0; k < rawTokens.length; k++) {
        const tok = rawTokens[k];
        if (!isMeaningfulToken(tok, nameTokens)) {
          prevTok = '';
          continue;
        }
        if (prevTok && prevTok !== tok && !bandBigram) {
          bandBigram = `${prevTok} ${tok}`;
        }
        prevTok = tok;

        if (!seenInMsg.has(tok)) {
          seenInMsg.add(tok);
          let ws = wordStats.get(tok);
          if (!ws) {
            if (wordStats.size < MAX_TRACKED_WORDS) {
              ws = { total: 0, early: 0, late: 0, countA: 0, countB: 0, dayCount: 0, lastDayIdx: -1, dayCountA: 0, lastDayA: -1, dayCountB: 0, lastDayB: -1 };
              wordStats.set(tok, ws);
            }
          }
          if (ws) {
            ws.total++;
            if (isSecondHalf) ws.late++;
            else ws.early++;
            if (ws.lastDayIdx !== dayIdx) {
              ws.lastDayIdx = dayIdx;
              ws.dayCount++;
            }
            if (m.sender === A) {
              ws.countA++;
              if (ws.lastDayA !== dayIdx) {
                ws.lastDayA = dayIdx;
                ws.dayCountA++;
              }
            } else if (m.sender === B) {
              ws.countB++;
              if (ws.lastDayB !== dayIdx) {
                ws.lastDayB = dayIdx;
                ws.dayCountB++;
              }
            }
          }
        }

        if (isNight23 && (nightMood.has(tok) || nightMood.size < MAX_BAND_WORDS) && MOOD_WORD_RE.test(tok)) {
          nightMood.set(tok, (nightMood.get(tok) || 0) + 1);
        } else if (isDay && (dayMood.has(tok) || dayMood.size < MAX_BAND_WORDS) && MOOD_WORD_RE.test(tok)) {
          dayMood.set(tok, (dayMood.get(tok) || 0) + 1);
        }
      }
    }

    // Time-of-day ritual bands
    for (let b = 0; b < bandAcc.length; b++) {
      const band = bandAcc[b];
      if (!band.test(hr)) continue;
      band.count++;
      if (band.lastDayIdx !== dayIdx) {
        band.lastDayIdx = dayIdx;
        band.activeDays++;
      }
      if (qScore >= 2) pushTopCandidate(band.samples, { ...m, score: qScore }, 6);
      if (rawTokens && rawTokens.length) {
        for (let k = 0; k < rawTokens.length; k++) {
          const tok = rawTokens[k];
          if (!isMeaningfulToken(tok, nameTokens)) continue;
          if (band.words.has(tok) || band.words.size < MAX_BAND_WORDS) {
            band.words.set(tok, (band.words.get(tok) || 0) + 1);
          }
        }
      }
      if (bandBigram && (band.bigrams.has(bandBigram) || band.bigrams.size < MAX_BAND_WORDS)) {
        band.bigrams.set(bandBigram, (band.bigrams.get(bandBigram) || 0) + 1);
      }
      break;
    }

    prev = m;
  }

  // Flush final burst
  if (runSender) {
    const lastSp = getSp(runSender);
    if (runCount >= 2) lastSp.doubleTurns++;
    if (runCount >= 3) lastSp.tripleTurns++;
    if (runCount > lastSp.maxBurst) {
      lastSp.maxBurst = runCount;
      lastSp.maxBurstSample = runBestMsg;
    }
  }

  const spA = getSp(A);
  const spB = B ? getSp(B) : null;

  // Peak hour across archive
  let peakHour = 0;
  for (let h = 1; h < 24; h++) if (hourly[h] > hourly[peakHour]) peakHour = h;
  const latePct = Math.round((after10Count / Math.max(1, total)) * 100);

  // Peak hours per speaker (top 3 active hours)
  const topPeakHours = (sp) => {
    const idxs = Array.from({ length: 24 }, (_, h) => h).sort((a, b) => sp.hourCounts[b] - sp.hourCounts[a]);
    return idxs.slice(0, 3).filter((h) => sp.hourCounts[h] > 0);
  };
  const peakHoursA = topPeakHours(spA);
  const peakHoursB = spB ? topPeakHours(spB) : [];

  // Longest silence comeback (>= 2 days / >= 48h)
  const gapHours = longestGapMs / 3600000;
  const comeback = (gapHours >= 48 && longestGapBefore && longestGapAfter)
    ? {
        daysGap: Math.max(2, Math.round(gapHours / 24)),
        before: evidenceItem(longestGapBefore),
        after: evidenceItem(longestGapAfter),
        note: `${longestGapAfter.sender} broke a ${Math.max(2, Math.round(gapHours / 24))}-day quiet stretch on ${fmtShortDate(longestGapAfter.date)}.`,
      }
    : null;

  // Starter share summary
  const totalStarts = (spA.starts + (spB ? spB.starts : 0)) || 1;
  const startPctA = Math.round((spA.starts / totalStarts) * 100);
  const startPctB = spB ? (100 - startPctA) : 0;
  const leadStarter = !spB || startPctA >= startPctB ? A : B;
  const leadStarterPct = Math.max(startPctA, startPctB);

  // Confidence note
  const dayLabel = `${activeDays} active ${activeDays === 1 ? 'day' : 'days'}`;
  const confidenceNote = total >= 1500 && activeDays >= 21
    ? `High confidence — ${total.toLocaleString()} clean messages across ${dayLabel} (URLs, reactions, and meta noise removed).`
    : total >= 120 && activeDays >= 5
      ? `Solid signal — ${total.toLocaleString()} clean messages across ${dayLabel}. Patterns reflect text only, not calls or in-person moments.`
      : `Light sample — ${total.toLocaleString()} clean messages across ${dayLabel}. Treat observations gently until more history is added.`;

  const { headline, subhead } = buildHeadline(mode, total, peakHour, latePct, comeback, leadStarter, leadStarterPct, A, B || A, activeDays);

  // Too tiny for honest multi-card forensic essays
  if (total < 12) {
    return {
      headline,
      subhead,
      confidenceNote,
      mode,
      bigQuestions: [],
      shift: { rows: [], shiftSummary: 'Not enough readable history yet to compare early, middle, and latest stretches.', periods: null },
      microPatterns: [],
      rituals: [],
      comeback,
      keepStopAsk: { title: copy.ksaTitle, items: [] },
    };
  }

  // Pick recurring topic (Q3) and mutual callback word (MicroPattern #8)
  let bestTopic = null;
  let bestTopicScore = -1;
  let bestCallback = null;
  let bestCallbackScore = -1;

  for (const [word, ws] of wordStats) {
    if (ws.total < 4 || ws.dayCount < 2) continue;
    const bothHalves = ws.early >= 1 && ws.late >= 1;
    const changeRatio = ws.early > 0 ? Math.abs(ws.late - ws.early) / ws.early : 1;
    const topicScore = ws.dayCount * 3 + Math.min(20, ws.total * 0.6) + (bothHalves ? 4 : 0) + (changeRatio >= 0.4 ? 2.5 : 0);
    if (topicScore > bestTopicScore) {
      bestTopicScore = topicScore;
      bestTopic = { word, ...ws };
    }

    if (!isSolo && ws.countA >= 2 && ws.countB >= 2 && ws.dayCount >= 3) {
      const balance = Math.min(ws.countA, ws.countB) / Math.max(ws.countA, ws.countB);
      const cbScore = ws.dayCount * 4 + ws.total * 0.5 + balance * 6;
      if (cbScore > bestCallbackScore) {
        bestCallbackScore = cbScore;
        bestCallback = { word, ...ws };
      }
    }
  }

  // Fast targeted scan for best verbatim quotes containing winning words (Q3 & callback)
  const targetWords = new Set();
  if (bestTopic) targetWords.add(bestTopic.word);
  if (bestCallback) targetWords.add(bestCallback.word);
  const wordQuotes = new Map(); // word -> { early: [], late: [], byA: [], byB: [] }
  if (targetWords.size) {
    for (const tw of targetWords) wordQuotes.set(tw, { early: [], late: [], byA: [], byB: [] });
    const reList = [...targetWords].map((w) => ({ w, re: new RegExp(`(?<![\\p{L}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}])`, 'iu') }));
    for (let i = 0; i < total; i++) {
      const m = clean[i];
      const low = m.text.toLocaleLowerCase();
      for (const { w, re } of reList) {
        if (!low.includes(w) || !re.test(low)) continue;
        const wc = countWords(m.text);
        const sc = quoteQuality(m.text, wc, m.text.includes('?'));
        if (sc < 0.5) continue;
        const bucket = wordQuotes.get(w);
        if (i < mid) pushTopCandidate(bucket.early, { ...m, score: sc }, 4);
        else pushTopCandidate(bucket.late, { ...m, score: sc }, 4);
        if (m.sender === A) pushTopCandidate(bucket.byA, { ...m, score: sc }, 3);
        else if (m.sender === B) pushTopCandidate(bucket.byB, { ...m, score: sc }, 3);
      }
    }
  }

  // Helper stats
  const avgWordsA = spA.count ? +(spA.words / spA.count).toFixed(1) : 0;
  const avgWordsB = spB?.count ? +(spB.words / spB.count).toFixed(1) : 0;
  const medReplyA = spA.replyGaps.length ? percentile(spA.replyGaps, 50) : 0;
  const p90ReplyA = spA.replyGaps.length ? percentile(spA.replyGaps, 90) : 0;
  const medReplyB = spB?.replyGaps.length ? percentile(spB.replyGaps, 50) : 0;
  const p90ReplyB = spB?.replyGaps.length ? percentile(spB.replyGaps, 90) : 0;

  // === 1. BIG QUESTIONS (4 cards) ===
  const bigQuestions = [];

  // Q1: Energy & effort (peak vs late/clipped)
  {
    const dayAvgA = spA.dayCount ? +(spA.dayWords / spA.dayCount).toFixed(1) : avgWordsA;
    const nightAvgA = spA.nightCount ? +(spA.nightWords / spA.nightCount).toFixed(1) : 0;
    const dayAvgB = spB?.dayCount ? +(spB.dayWords / spB.dayCount).toFixed(1) : avgWordsB;
    const nightAvgB = spB?.nightCount ? +(spB.nightWords / spB.nightCount).toFixed(1) : 0;
    const peakQuote = !isSolo
      ? (avgWordsA >= avgWordsB ? (bestFrom(spA.peakCandidates) || bestFrom(daySamples)) : (bestFrom(spB.peakCandidates) || bestFrom(daySamples)))
      : (bestFrom(spA.peakCandidates) || bestFrom(daySamples));
    const clipPool = !isSolo
      ? (avgWordsA >= avgWordsB ? spB.clippedCandidates : spA.clippedCandidates)
      : spA.clippedCandidates;
    const clipQuote = bestFrom(clipPool) || (!isSolo ? bestFrom(spA.clippedCandidates) || bestFrom(spB.clippedCandidates) : null);

    let prose = '';
    let statPill = '';
    if (isSolo) {
      const topHr = peakHoursA.length ? fmtHour(peakHoursA[0]) : fmtHour(peakHour);
      prose = `Your writing hits its fullest stride around ${topHr}, averaging ${dayAvgA} words per daytime note` +
        (spA.nightCount >= 2 ? ` compared with ${nightAvgA} words after 11:00 PM.` : '.');
      if (peakQuote) prose += ` At your clearest, a note reads like "${inlineQuote(peakQuote.text)}".`;
      if (clipQuote && clipQuote.text !== peakQuote?.text) prose += ` Later on, entries tighten down to quick lines like "${inlineQuote(clipQuote.text)}".`;
      statPill = `${dayAvgA}w day · ${spA.nightCount ? `${nightAvgA}w night` : `${peakHoursA[0] !== undefined ? fmtHour(peakHoursA[0]) : 'steady'}`}`;
    } else {
      const writer = avgWordsA >= avgWordsB ? A : B;
      const briefer = writer === A ? B : A;
      const wAvg = Math.max(avgWordsA, avgWordsB);
      const bAvg = Math.min(avgWordsA, avgWordsB);
      const wQ = writer === A ? spA.questions : spB.questions;
      const bQ = writer === A ? spB.questions : spA.questions;
      const gap = +(wAvg - bAvg).toFixed(1);
      if (gap >= 1.5) {
        prose = `${writer} carried the longer paragraphs here, averaging ${wAvg} words a message and asking ${wQ} questions, while ${briefer} stayed tighter at ${bAvg} words and ${bQ} questions.`;
      } else {
        prose = `${A} (${avgWordsA} words/msg, ${spA.questions} questions) and ${B} (${avgWordsB} words/msg, ${spB.questions} questions) matched each other closely in raw effort.`;
      }
      if (peakQuote) {
        prose += ` When the energy was fresh, ${peakQuote.sender} wrote lines like "${inlineQuote(peakQuote.text)}".`;
      }
      if (spA.nightCount >= 3 || spB.nightCount >= 3) {
        const moreNight = spA.nightCount >= spB.nightCount ? A : B;
        const nAvg = moreNight === A ? nightAvgA : nightAvgB;
        const dAvg = moreNight === A ? dayAvgA : dayAvgB;
        prose += ` Late after 11:00 PM, ${moreNight}'s average moved from ${dAvg} words in the daytime to ${nAvg} words` +
          (clipQuote ? `, including quick replies like "${inlineQuote(clipQuote.text)}".` : '.');
      } else if (clipQuote && clipQuote.text !== peakQuote?.text) {
        prose += ` In quicker moments, the thread shrank down to "${inlineQuote(clipQuote.text)}".`;
      }
      statPill = `${A} ${avgWordsA}w · ${B} ${avgWordsB}w`;
    }

    bigQuestions.push({
      num: '01',
      tone: 'coral',
      question: copy.q1,
      prose,
      statPill,
      evidence: dedupeEvidence([evidenceItem(peakQuote), evidenceItem(clipQuote)], 2),
    });
  }

  // Q2: Who kept showing up after quiet stretches
  {
    const r12A = spA.reinit12h;
    const r12B = spB ? spB.reinit12h : 0;
    const totalR12 = r12A + r12B;
    const r24A = spA.reinit24h;
    const r24B = spB ? spB.reinit24h : 0;
    const unansA = spA.unansweredBids;
    const unansB = spB ? spB.unansweredBids : 0;

    const leadSp = !spB || r12A >= r12B ? spA : spB;
    const otherSp = !spB ? null : (leadSp === spA ? spB : spA);
    const cbQuote = bestFrom(leadSp.comebackCandidates) || (otherSp ? bestFrom(otherSp.comebackCandidates) : null);
    const unQuote = bestFrom(leadSp.unansweredCandidates) || (otherSp ? bestFrom(otherSp.unansweredCandidates) : null);

    let prose = '';
    let statPill = '';
    if (isSolo) {
      prose = `Across ${activeDays} active days, you reopened the log ${r12A} ${r12A === 1 ? 'time' : 'times'} after a gap of 12 hours or longer (${r24A} after a full day or more).`;
      if (cbQuote) prose += ` One of those restarts opened with "${inlineQuote(cbQuote.text)}".`;
      statPill = `${r12A} restarts after 12h+`;
    } else {
      if (totalR12 === 0) {
        prose = `This chat barely went quiet long enough to need rescuing — there were no 12-hour silences in this window, just steady turns where ${A} sent ${spA.doubleTurns} multi-message bursts and ${B} sent ${spB.doubleTurns}.`;
      } else {
        const l12 = leadSp.reinit12h;
        const o12 = otherSp.reinit12h;
        prose = `After gaps of 12 hours or longer, ${leadSp.name} spoke first ${l12} of ${totalR12} times (${Math.round((l12 / totalR12) * 100)}%), compared with ${o12} for ${otherSp.name}`;
        if (r24A + r24B > 0) prose += `; after a full 24-hour pause it was ${leadSp.name} ${leadSp.reinit24h} vs ${otherSp.name} ${otherSp.reinit24h}.`;
        else prose += '.';
      }
      if (unansA + unansB > 0) {
        const moreUn = unansA >= unansB ? spA : spB;
        prose += ` ${moreUn.name} also followed back up ${moreUn.unansweredBids} ${moreUn.unansweredBids === 1 ? 'time' : 'times'} after leaving a message sitting unanswered` +
          (unQuote ? `, like returning after "${inlineQuote(unQuote.text)}".` : '.');
      } else {
        const moreDouble = spA.doubleTurns >= spB.doubleTurns ? spA : spB;
        if (moreDouble.doubleTurns > 0) {
          prose += ` When momentum picked up, ${moreDouble.name} leaned on rapid follow-ups (${moreDouble.doubleTurns} multi-text bursts, peaking at ${moreDouble.maxBurst} in a row).`;
        } else {
          prose += ` Neither side relied on rapid multi-text stacks — turns traded cleanly one message at a time.`;
        }
      }
      if (cbQuote && cbQuote.text !== unQuote?.text) {
        prose += ` A typical nudge back in sounded like "${inlineQuote(cbQuote.text)}".`;
      }
      statPill = totalR12 > 0
        ? `${leadSp.name} ${leadSp.reinit12h}/${totalR12} after 12h+`
        : `${A} ${spA.doubleTurns} · ${B} ${spB.doubleTurns} bursts`;
    }

    bigQuestions.push({
      num: '02',
      tone: 'lavender',
      question: copy.q2,
      prose,
      statPill,
      evidence: dedupeEvidence([evidenceItem(cbQuote), evidenceItem(unQuote)], 2),
    });
  }

  // Q3: Recurring word/topic across early vs late halves
  {
    let prose = '';
    let statPill = '';
    let ev = [];
    if (bestTopic) {
      const wq = wordQuotes.get(bestTopic.word);
      const earlyQ = bestFrom(wq?.early);
      const lateQ = bestFrom(wq?.late);
      const trend = bestTopic.early === 0
        ? 'only surfaced later'
        : bestTopic.late === 0
          ? 'faded out after the first half'
          : bestTopic.late >= bestTopic.early * 1.35
            ? 'grew louder over time'
            : bestTopic.early >= bestTopic.late * 1.35
              ? 'gradually quieted down'
              : 'stayed remarkably steady';
      prose = `"${bestTopic.word}" kept showing up across ${bestTopic.dayCount} separate days (${bestTopic.total} messages total), moving from ${bestTopic.early} mentions in the first half to ${bestTopic.late} in the second — it ${trend}.`;
      if (earlyQ) prose += ` Early on, ${earlyQ.sender} wrote "${inlineQuote(earlyQ.text)}".`;
      if (lateQ && lateQ.text !== earlyQ?.text) prose += ` Later in the archive, ${lateQ.sender} came back to it with "${inlineQuote(lateQ.text)}".`;
      statPill = `"${bestTopic.word}" · ${bestTopic.early} → ${bestTopic.late}`;
      ev = dedupeEvidence([evidenceItem(earlyQ), evidenceItem(lateQ)], 2);
    } else {
      const fallback = bestFrom(daySamples) || bestFrom(spA.peakCandidates);
      prose = `No single keyword repeated heavily across enough separate days to dominate the archive — the conversation moved from topic to topic instead of circling one fixed thread.`;
      if (fallback) prose += ` One representative note reads "${inlineQuote(fallback.text)}".`;
      statPill = 'Wide topic spread';
      ev = dedupeEvidence([evidenceItem(fallback)], 1);
    }

    bigQuestions.push({
      num: '03',
      tone: 'yellow',
      question: copy.q3,
      prose,
      statPill,
      evidence: ev,
    });
  }

  // Q4: What stayed half-said or asked carefully (soft bids, apologies, unanswered questions)
  {
    const softA = spA.softBids;
    const softB = spB ? spB.softBids : 0;
    const totalSoft = softA + softB;
    const apolTotal = spA.apologies + (spB ? spB.apologies : 0);
    const totalQ = spA.questions + (spB ? spB.questions : 0);
    const totalUnQ = spA.unansweredQuestions + (spB ? spB.unansweredQuestions : 0);
    const unQPct = totalQ > 0 ? Math.round((totalUnQ / totalQ) * 100) : 0;

    const leadSoft = !spB || softA >= softB ? spA : spB;
    const softQuote = bestFrom(leadSoft.apologyCandidates) || bestFrom(leadSoft.softCandidates) || (!isSolo ? bestFrom(spA.softCandidates) || bestFrom(spB.softCandidates) : null);
    const unQQuote = bestFrom(spA.unansweredQCandidates) || (spB ? bestFrom(spB.unansweredQCandidates) : null);

    let prose = '';
    if (isSolo) {
      prose = `There are ${totalQ} questions written in this log and ${totalSoft} softer self-check or apology phrases.`;
      if (softQuote) prose += ` One quieter line stands out: "${inlineQuote(softQuote.text)}".`;
    } else if (totalSoft === 0 && totalUnQ === 0) {
      prose = `Very little went unspoken or apologized for in this slice — ${totalQ} questions came up across ${total} messages, and most got quick direct answers without hedging.`;
    } else {
      prose = `Soft bids and checking-in words (things like "sorry", "busy", "call", "later", "theek", "baat", or "bata") showed up ${totalSoft} times (${A} ${softA}, ${B} ${softB}), including ${apolTotal} direct apology ${apolTotal === 1 ? 'line' : 'lines'}.`;
      if (totalQ > 0) {
        prose += ` Out of ${totalQ} questions asked, ${totalUnQ} (${unQPct}%) sat unanswered for 2+ hours or had the same person double back.`;
      }
      if (softQuote) prose += ` A clear example of that careful tone came from ${softQuote.sender}: "${inlineQuote(softQuote.text)}".`;
      if (unQQuote && unQQuote.text !== softQuote?.text) prose += ` One question that lingered was "${inlineQuote(unQQuote.text)}".`;
    }

    bigQuestions.push({
      num: '04',
      tone: 'peach',
      question: copy.q4,
      prose,
      statPill: totalQ > 0 ? `${totalUnQ}/${totalQ} Qs lingered` : `${totalSoft} soft bids`,
      evidence: dedupeEvidence([evidenceItem(softQuote), evidenceItem(unQQuote)], 2),
    });
  }

  // === 2. SHIFT (Early vs Middle vs Latest thirds) ===
  const canShift = total >= 18 && activeDays >= 3;
  const periodLabels = {
    early: `${fmtShortDate(periods[0].firstDate)}–${fmtShortDate(periods[0].lastDate)}`,
    middle: `${fmtShortDate(periods[1].firstDate)}–${fmtShortDate(periods[1].lastDate)}`,
    latest: `${fmtShortDate(periods[2].firstDate)}–${fmtShortDate(periods[2].lastDate)}`,
  };
  const shiftRows = [];
  let shiftSummary = '';

  if (canShift) {
    const pMed = periods.map((p) => (p.replyGaps.length ? percentile(p.replyGaps, 50) : null));
    const pWords = periods.map((p) => +(p.words / Math.max(1, p.count)).toFixed(1));
    const pLate = periods.map((p) => Math.round((p.lateCount / Math.max(1, p.count)) * 100));

    // Starter leader consistently tracked by overall leadStarter so % is apples-to-apples
    const pLeadPct = periods.map((p) => Math.round(((p.startsBy.get(leadStarter) || 0) / Math.max(1, p.startsTotal)) * 100));

    // Row 1: Reply speed
    const validMed = pMed.filter((v) => v !== null);
    const medDir = (pMed[0] !== null && pMed[2] !== null)
      ? (pMed[2] > pMed[0] * 1.25 + 2 ? 'up' : pMed[2] < pMed[0] * 0.75 - 1 ? 'down' : 'steady')
      : 'steady';
    shiftRows.push({
      label: 'Typical reply speed',
      early: pMed[0] !== null ? fmtGap(pMed[0]) : '—',
      middle: pMed[1] !== null ? fmtGap(pMed[1]) : '—',
      latest: pMed[2] !== null ? fmtGap(pMed[2]) : '—',
      direction: medDir,
      takeaway: validMed.length < 2
        ? 'Not enough same-day back-and-forth to compare gaps.'
        : medDir === 'up'
          ? 'Replies got noticeably slower in the latest stretch.'
          : medDir === 'down'
            ? 'Replies sped up by the latest stretch.'
            : 'Reply speed stayed fairly consistent across all three periods.',
    });

    // Row 2: Average message length
    const wordDir = pWords[2] > pWords[0] + 1.2 ? 'up' : pWords[2] < pWords[0] - 1.2 ? 'down' : 'steady';
    shiftRows.push({
      label: 'Average message length',
      early: `${pWords[0]}w`,
      middle: `${pWords[1]}w`,
      latest: `${pWords[2]}w`,
      direction: wordDir,
      takeaway: wordDir === 'up'
        ? 'Messages stretched longer later in the archive.'
        : wordDir === 'down'
          ? 'Messages grew shorter and clipped over time.'
          : 'Message length held steady from start to finish.',
    });

    // Row 3: Conversation starter %
    const stDir = pLeadPct[2] >= pLeadPct[0] + 10 ? 'up' : pLeadPct[2] <= pLeadPct[0] - 10 ? 'down' : 'steady';
    shiftRows.push({
      label: isSolo ? 'Restart share' : `Starts led by ${leadStarter}`,
      early: `${pLeadPct[0]}%`,
      middle: `${pLeadPct[1]}%`,
      latest: `${pLeadPct[2]}%`,
      direction: stDir,
      takeaway: isSolo
        ? 'Tracks how consistently you reopened notes across each third.'
        : stDir === 'up'
          ? `${leadStarter} took on even more of the opening turns later on.`
          : stDir === 'down'
            ? 'Opening turns balanced out more in the latest stretch.'
            : `${leadStarter} kept a similar share of openings throughout.`,
    });

    // Row 4: Late-night share (22:00–03:59)
    const lateDir = pLate[2] >= pLate[0] + 8 ? 'up' : pLate[2] <= pLate[0] - 8 ? 'down' : 'steady';
    shiftRows.push({
      label: 'Late-night share (10pm–4am)',
      early: `${pLate[0]}%`,
      middle: `${pLate[1]}%`,
      latest: `${pLate[2]}%`,
      direction: lateDir,
      takeaway: lateDir === 'up'
        ? 'More of the conversation drifted into late-night hours.'
        : lateDir === 'down'
          ? 'Late-night texting eased off compared with the start.'
          : 'Clock habits barely budged from early to latest.',
    });

    // Plain-English 2-sentence trajectory
    const parts = [];
    if (medDir === 'up') parts.push(`replies slowed from ${fmtGap(pMed[0])} to ${fmtGap(pMed[2])}`);
    else if (medDir === 'down') parts.push(`replies sped up from ${fmtGap(pMed[0])} to ${fmtGap(pMed[2])}`);
    if (wordDir === 'up') parts.push(`messages lengthened from ${pWords[0]} to ${pWords[2]} words`);
    else if (wordDir === 'down') parts.push(`messages shortened from ${pWords[0]} to ${pWords[2]} words`);
    if (lateDir === 'up') parts.push(`late-night share climbed from ${pLate[0]}% to ${pLate[2]}%`);
    else if (lateDir === 'down') parts.push(`late-night share dropped from ${pLate[0]}% to ${pLate[2]}%`);

    shiftSummary = parts.length
      ? `Between ${periodLabels.early} and ${periodLabels.latest}, ${parts.join(', ')}. ${stDir === 'steady' ? (isSolo ? 'Your writing pace stayed familiar.' : `${leadStarter} held onto a similar share of opening turns (${pLeadPct[0]}% → ${pLeadPct[2]}%).`) : `${leadStarter}'s opening share shifted from ${pLeadPct[0]}% to ${pLeadPct[2]}%.`}`
      : `From ${periodLabels.early} to ${periodLabels.latest}, the rhythm stayed remarkably steady — replies hovered near ${pMed[2] !== null ? fmtGap(pMed[2]) : 'the same pace'} and messages averaged ${pWords[0]}–${pWords[2]} words. Whatever changed in this chat happened more in topic than in tempo.`;
  } else {
    shiftSummary = 'Not enough active days yet to measure how early, middle, and latest stretches drifted.';
  }

  // === 3. MICRO-PATTERNS (up to 8 sharp cards, skip any without real evidence) ===
  const microPatterns = [];

  // 1. Unanswered Bids & Comebacks
  if (!isSolo && (spA.unansweredBids + spB.unansweredBids > 0 || spA.reinit12h + spB.reinit12h >= 2)) {
    const more = spA.unansweredBids >= spB.unansweredBids ? spA : spB;
    const ev = bestFrom(more.unansweredCandidates) || bestFrom(more.comebackCandidates);
    microPatterns.push({
      id: 'unanswered-bids',
      category: 'Follow-through',
      title: 'Unanswered Bids & Comebacks',
      metric: `${spA.unansweredBids + spB.unansweredBids} unanswered · ${spA.reinit12h + spB.reinit12h} 12h+ restarts`,
      body: `${A} doubled back after silence ${spA.unansweredBids} times (${spA.reinit12h} restarts after 12h+); ${B} did the same ${spB.unansweredBids} times (${spB.reinit12h} restarts).`,
      evidence: dedupeEvidence([evidenceItem(ev)], 1),
    });
  }

  // 2. Reply-Speed Gap (median + p90 per speaker)
  if (!isSolo && (spA.replyGaps.length >= 2 || spB.replyGaps.length >= 2)) {
    const evA = bestFrom(spA.peakCandidates);
    const evB = bestFrom(spB.peakCandidates);
    microPatterns.push({
      id: 'reply-speed-gap',
      category: 'Timing',
      title: 'Reply-Speed Gap',
      metric: `${A}: ${fmtGap(medReplyA)} (p90 ${fmtGap(p90ReplyA)}) · ${B}: ${fmtGap(medReplyB)} (p90 ${fmtGap(p90ReplyB)})`,
      body: Math.abs(medReplyA - medReplyB) >= 8
        ? `${medReplyA < medReplyB ? A : B} typically answered faster, while the slower side stretched to ${fmtGap(Math.max(p90ReplyA, p90ReplyB))} on longer gaps (same-day replies under 12h).`
        : `Both sides answered on a similar clock during active exchanges, with occasional stretches up to ${fmtGap(Math.max(p90ReplyA, p90ReplyB))}.`,
      evidence: dedupeEvidence([evidenceItem(evA), evidenceItem(evB)], 2),
    });
  }

  // 3. Effort Balance
  if (!isSolo && spA.count >= 5 && spB.count >= 5) {
    const evA = bestFrom(spA.peakCandidates);
    const evB = bestFrom(spB.peakCandidates);
    microPatterns.push({
      id: 'effort-balance',
      category: 'Balance',
      title: 'Effort Balance',
      metric: `${A}: ${avgWordsA}w, ${spA.questions} Qs · ${B}: ${avgWordsB}w, ${spB.questions} Qs`,
      body: Math.abs(avgWordsA - avgWordsB) >= 2
        ? `${avgWordsA > avgWordsB ? A : B} wrote longer messages on average by ${Math.abs(avgWordsA - avgWordsB).toFixed(1)} words, shaping the detail level of the thread.`
        : `Message length stayed closely balanced between ${A} and ${B}, with questions spread at ${spA.questions} vs ${spB.questions}.`,
      evidence: dedupeEvidence([evidenceItem(evA), evidenceItem(evB)], 2),
    });
  }

  // 4. Repair After Silence (gaps >= 24h)
  if (!isSolo && spA.reinit24h + spB.reinit24h >= 1) {
    const leader = spA.reinit24h >= spB.reinit24h ? spA : spB;
    const ev = bestFrom(leader.repairCandidates) || bestFrom(leader.comebackCandidates);
    microPatterns.push({
      id: 'repair-after-silence',
      category: 'Silence',
      title: 'Repair After Silence',
      metric: `${A}: ${spA.reinit24h} · ${B}: ${spB.reinit24h} after 24h+`,
      body: `Whenever a full day or more went by quietly, ${leader.name} was the one who usually typed first (${leader.reinit24h} of ${spA.reinit24h + spB.reinit24h} returns).`,
      evidence: dedupeEvidence([evidenceItem(ev)], 1),
    });
  }

  // 5. Night vs. Day Voice
  if ((spA.nightCount + (spB?.nightCount || 0)) >= 4 && (spA.dayCount + (spB?.dayCount || 0)) >= 4) {
    const totalNightCount = spA.nightCount + (spB?.nightCount || 0);
    const totalNightWords = spA.nightWords + (spB?.nightWords || 0);
    const totalDayCount = spA.dayCount + (spB?.dayCount || 0);
    const totalDayWords = spA.dayWords + (spB?.dayWords || 0);
    const nAvg = +(totalNightWords / totalNightCount).toFixed(1);
    const dAvg = +(totalDayWords / totalDayCount).toFixed(1);
    const nMood = topMoodWord(nightMood);
    const dMood = topMoodWord(dayMood);
    const moodNote = nMood || dMood
      ? ` Common tone words: ${nMood ? `"${nMood.word}" at night (${nMood.count}x)` : ''}${nMood && dMood ? ' vs ' : ''}${dMood ? `"${dMood.word}" by day (${dMood.count}x)` : ''}.`
      : '';
    microPatterns.push({
      id: 'night-vs-day-voice',
      category: 'Clock',
      title: 'Night vs. Day Voice',
      metric: `${dAvg}w daytime · ${nAvg}w after 11 PM`,
      body: `Messages between 11:00 PM and 4:59 AM averaged ${nAvg} words compared with ${dAvg} words in daytime (7:00 AM–9:59 PM).${moodNote}`,
      evidence: dedupeEvidence([evidenceItem(bestFrom(nightSamples)), evidenceItem(bestFrom(daySamples))], 2),
    });
  }

  // 6. Weekday vs. Weekend Energy
  if (activeDays >= 4) {
    let busiestDay = 0;
    for (let d = 1; d < 7; d++) if (weekdayCounts[d] > weekdayCounts[busiestDay]) busiestDay = d;
    const wkndPct = Math.round((weekendCount / Math.max(1, total)) * 100);
    microPatterns.push({
      id: 'weekday-weekend-energy',
      category: 'Rhythm',
      title: 'Weekday vs. Weekend Energy',
      metric: `Busiest: ${WEEKDAYS[busiestDay]} · ${wkndPct}% weekend`,
      body: `${WEEKDAYS[busiestDay]} carried the heaviest volume (${weekdayCounts[busiestDay].toLocaleString()} messages), while Saturdays and Sundays made up ${wkndPct}% of the archive.`,
      evidence: dedupeEvidence([evidenceItem(bestFrom(weekendSamples))], 1),
    });
  }

  // 7. Double-Text Instinct
  if (spA.maxBurst >= 2 || (spB && spB.maxBurst >= 2)) {
    const aMpt = +(spA.count / Math.max(1, spA.turns)).toFixed(1);
    const bMpt = spB ? +(spB.count / Math.max(1, spB.turns)).toFixed(1) : 0;
    const evA = spA.maxBurstSample;
    const evB = spB?.maxBurstSample;
    microPatterns.push({
      id: 'double-text-instinct',
      category: 'Cadence',
      title: 'Double-Text Instinct',
      metric: isSolo
        ? `Peak burst: ${spA.maxBurst} · ${aMpt} msgs/turn`
        : `${A}: ${aMpt}/turn (max ${spA.maxBurst}) · ${B}: ${bMpt}/turn (max ${spB.maxBurst})`,
      body: isSolo
        ? `You sent up to ${spA.maxBurst} consecutive entries in one burst, averaging ${aMpt} lines per sitting.`
        : `${aMpt >= bMpt ? A : B} tended to send thoughts in rapid-fire stacks, with the longest uninterrupted streak reaching ${Math.max(spA.maxBurst, spB.maxBurst)} messages.`,
      evidence: dedupeEvidence([evidenceItem(spA.maxBurst >= (spB?.maxBurst || 0) ? evA : evB)], 1),
    });
  }

  // 8. Callback / Inside-Word Signature (3+ days by BOTH speakers)
  if (bestCallback) {
    const cbq = wordQuotes.get(bestCallback.word);
    microPatterns.push({
      id: 'callback-signature',
      category: 'Language',
      title: 'Inside-Word Signature',
      metric: `"${bestCallback.word}" · ${bestCallback.dayCount} days (${A} ${bestCallback.countA} / ${B} ${bestCallback.countB})`,
      body: `Both of you kept circling back to "${bestCallback.word}" across ${bestCallback.dayCount} separate days — a shared shorthand built right into the thread.`,
      evidence: dedupeEvidence([evidenceItem(bestFrom(cbq?.byA)), evidenceItem(bestFrom(cbq?.byB))], 2),
    });
  }

  // === 4. RITUALS (up to 4 recurring time-of-day anchors) ===
  const rituals = [];
  const minBandDays = activeDays >= 6 ? 2 : 1;
  const minBandCount = total >= 40 ? 4 : 3;
  for (const band of bandAcc) {
    if (band.activeDays < minBandDays || band.count < minBandCount) continue;
    const topBi = topWordFromMap(band.bigrams, 2);
    const topUni = topWordFromMap(band.words, 2);
    const phrase = topBi ? topBi.word : topUni ? topUni.word : '';
    const phraseHits = topBi ? topBi.count : topUni ? topUni.count : 0;
    const ev = dedupeEvidence(
      band.samples.slice().sort((a, b) => b.score - a.score).map(evidenceItem),
      2
    );
    if (!ev.length) continue;
    rituals.push({
      id: band.id,
      label: band.label,
      hoursLabel: band.hoursLabel,
      activeDays: band.activeDays,
      messageCount: band.count,
      topPhrase: phrase,
      topPhraseCount: phraseHits,
      summary: phrase
        ? `Active on ${band.activeDays} ${band.activeDays === 1 ? 'day' : 'days'} (${band.count.toLocaleString()} msgs). Most repeated anchor: "${phrase}" (${phraseHits}x).`
        : `Active on ${band.activeDays} ${band.activeDays === 1 ? 'day' : 'days'} with ${band.count.toLocaleString()} messages in this window.`,
      evidence: ev,
    });
  }

  // === 5. KEEP / STOP / ASK (3 crisp, strictly data-tied items) ===
  const [tag1, tag2, tag3] = copy.tags;
  const ksaItems = [];

  if (isSolo) {
    const topHrLabel = fmtHour(peakHoursA[0] !== undefined ? peakHoursA[0] : peakHour);
    ksaItems.push({
      tag: tag1,
      text: `Your ${topHrLabel} window carries ${spA.hourCounts[peakHoursA[0] ?? peakHour]} notes and your fullest phrasing — protect that habit when you want to think on paper.`,
    });
    ksaItems.push({
      tag: tag2,
      text: latePct >= 20
        ? `Try noticing when late-night entries (${latePct}% between 10pm–4am) turn shorter or repetitive instead of resolving what is on your mind.`
        : `Watch for long quiet stretches (${comeback ? `your longest was ${comeback.daysGap} days` : 'gaps between entries'}) if you want a steadier log.`,
    });
    ksaItems.push({
      tag: tag3,
      text: bestTopic
        ? `Re-read the thread around "${bestTopic.word}" (${bestTopic.dayCount} days, ${bestTopic.total} mentions) — is that still live, or ready to close?`
        : `Look back at the ${spA.questions} open questions in these notes and pick one worth answering directly.`,
    });
  } else {
    const moreConsistentStarter = startPctA >= startPctB ? A : B;
    const moreWords = avgWordsA >= avgWordsB ? A : B;
    const topRitual = rituals.slice().sort((a, b) => b.activeDays - a.activeDays)[0];
    const totalUnQ = spA.unansweredQuestions + spB.unansweredQuestions;
    const totalQ = spA.questions + spB.questions;

    // Item 1: KEEP
    if (topRitual) {
      ksaItems.push({
        tag: tag1,
        text: `The ${topRitual.label.toLowerCase()} (${topRitual.hoursLabel}) showed up on ${topRitual.activeDays} days${topRitual.topPhrase ? ` around "${topRitual.topPhrase}"` : ''} — that steady anchor is doing real work here.`,
      });
    } else {
      ksaItems.push({
        tag: tag1,
        text: `${moreWords} keeps the detail alive at ${Math.max(avgWordsA, avgWordsB)} words per message, and the median reply pace (${fmtGap(Math.min(medReplyA || 999, medReplyB || 999))}) keeps the thread easy to return to.`,
      });
    }

    // Item 2: STOP / ADJUST
    if (spA.unansweredBids + spB.unansweredBids >= 2) {
      const heavy = spA.unansweredBids >= spB.unansweredBids ? spA : spB;
      const other = heavy === spA ? B : A;
      ksaItems.push({
        tag: tag2,
        text: `Letting ${heavy.name}'s ${heavy.unansweredBids} unanswered follow-ups sit until another restart — a quick two-word reply from ${other} keeps the thread from hanging.`,
      });
    } else if (latePct >= 25) {
      ksaItems.push({
        tag: tag2,
        text: `Saving heavier threads for the ${latePct}% late-night window (10pm–4am), when replies naturally run shorter and patience runs thinner.`,
      });
    } else if (Math.abs(startPctA - startPctB) >= 24) {
      const lessStarter = moreConsistentStarter === A ? B : A;
      ksaItems.push({
        tag: tag2,
        text: `Leaving ${moreConsistentStarter} to open ${Math.max(startPctA, startPctB)}% of conversations — ${lessStarter} taking a few more turns levels the rhythm without changing the tone.`,
      });
    } else {
      ksaItems.push({
        tag: tag2,
        text: `Over-reading short replies when someone is busy — ${mode === 'work' ? 'async lags up to ' + fmtGap(Math.max(p90ReplyA, p90ReplyB)) + ' are mostly calendar noise.' : 'a clipped text at odd hours rarely tells the full story.'}`,
      });
    }

    // Item 3: ASK / CHECK
    if (bestTopic) {
      ksaItems.push({
        tag: tag3,
        text: `"${bestTopic.word}" came up across ${bestTopic.dayCount} days (${bestTopic.early} early → ${bestTopic.late} late). Worth a direct check-in on where that stands now?`,
      });
    } else if (totalUnQ >= 2) {
      ksaItems.push({
        tag: tag3,
        text: `${totalUnQ} of ${totalQ} questions sat unanswered for 2+ hours or got double-texted past — worth circling back to the ones that actually mattered.`,
      });
    } else if (comeback) {
      ksaItems.push({
        tag: tag3,
        text: `What shifted during that ${comeback.daysGap}-day quiet stretch before ${comeback.after.sender} wrote back on ${fmtShortDate(comeback.after.date)}?`,
      });
    } else {
      ksaItems.push({
        tag: tag3,
        text: mode === 'work'
          ? `Which recurring topics here should move to a quick call instead of another ${Math.max(spA.maxBurst, spB.maxBurst)}-message thread?`
          : `Whether the current pace (${fmtGap(Math.round((medReplyA + medReplyB) / 2))} typical reply) actually feels easy for both of you.`,
      });
    }
  }

  return {
    headline,
    subhead,
    confidenceNote,
    mode,
    bigQuestions,
    shift: {
      rows: shiftRows,
      shiftSummary,
      periods: canShift ? periodLabels : null,
    },
    microPatterns: microPatterns.slice(0, 8),
    rituals: rituals.slice(0, 4),
    comeback,
    keepStopAsk: {
      title: copy.ksaTitle,
      items: ksaItems.slice(0, 3),
    },
  };
}
