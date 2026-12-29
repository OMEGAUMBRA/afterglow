// Observable conversation metrics & transparent pattern lenses.
// All metrics are descriptive text heuristics (no clinical diagnoses, intent claims, or prescriptions).
import { URL_RE, stripUrls, isLinkOnlyText } from './url-utils.js';

const DRY_RE = /^(?:ok|k|kk|hmm+|hm|nice|cool|fine|sure|idk|whatever|alright|ya|yeah|oh|lol|haan|ha|acha|accha|thik|theek)\.?$/i;
const PLAYFUL_RE = /\b(?:haha+|lmao+|lol+|bro|dummy|fr+|peak|pagal|kutta|kamina|ullu|gadha|abe|oye|bakwas|mazak|mazaak|drama)\b|[😂😭💀😋]/i;
const REPAIR_RE = /\b(?:sorry|my\s+bad|apolog|didnt\s+mean|didn't\s+mean|forgive|patient|i\s+hear\s+you|thank\s+u\s+for|maaf|galti|bura\s+mat|samajh\s+gaya|samajh\s+gayi|maan\s+ja)\b/i;
const HEDGE_RE = /\b(?:maybe|sort\s+of|kind\s+of|probably|i\s+guess|perhaps|shayad|pta\s+nhi|pata\s+nahi|dekhte)\b/i;
const HINGLISH_RE = /\b(?:kya|kyu|kyun|nahi|nhi|thik|theek|acha|accha|yaar|bhai|bas|chal|kar|raha|rahi|haan|haa|bol|sun|pyaar|yaad|maaf|gussa|naraz|pagal|abe|oye|kaisa|kaisi|kaise|matlab|samajh|bata|dekh|chhod|bhot|bahut|bhej|paaye|paye|paise|paisa|khana|khaya|dawai|tabiyat|ghar|padhai|lakshan|laskshan|sudhar|daant|beta|mummy|papa)\b/i;
const WE_RE = /\b(?:we|us|our|ours|let's|lets)\b/gi;

export const VERDICT_VERSION = 5;

export function detectLanguageProfile(messages) {
  if (!messages?.length) return { code: 'english', label: 'English', hinglishPct: 0 };
  let hits = 0;
  for (const m of messages) {
    if (HINGLISH_RE.test(m.text)) hits++;
  }
  const hinglishPct = Math.round((hits / messages.length) * 100);
  return hinglishPct >= 10
    ? { code: 'hinglish', label: `Hinglish / Code-switched (~${hinglishPct}% of messages)`, hinglishPct }
    : { code: 'english', label: 'English', hinglishPct };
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

export const FAMILY_STRONG_NAME_RE = /\b(?:(?:mom|mum|mummy|mumma|mamma|mama|maa|amma|ammi|aai|papa|pappa|appa|dad|daddy|pitaji|mataji|abbu|baba|nana|nanu|nani|dada|dadu|dadi|didi|bhaiya|bhaiyya|bhaijaan|behen|behna|bahen|sis|sister|brother|aunty|uncle|chacha|chachi|mami|mausa|masi|mausi|bua|fufa|fufi|tau|tai|jiju|bhabhi)(?:ji)?|family|home|ghar)\b/i;
const FAMILY_SOFT_NAME_RE = /\b(?:di|bhai|bro|anna|akka|bhau)\b/i;
export const FAMILY_STRONG_CUE_RE = /\b(?:beta|beti|bach(?:a|ha|he|e|o)|khana(?:\s+kha(?:ya|na|lo|le|liya)?)?|kha\s+liya|nashta|roti|sab[zj]i|doodh|tiffin|ghar\s+(?:pahunch\w*|aa\w*|pe|se|me)|pahunch\s+gay[aei]|nikal\s+gay[aei]|kab\s+aa\w*|so\s+ja(?:o)?|uth\s+jao|aaram|dawa(?:i|yi)?|goli|tabiyat|tabiat|bimar|beemar|bukhar|sardi|khansi|neend|paise|paisa|fees|upi\s*(?:code|id|pin)?|gpay|phonepe|paytm|paise\s+bhej\w*|bhej\s*paay?e|recharge|rent|pocket\s+money|la[sk]?shan|lakshn|sudhar|daant|dant|nalayak|tamiz|tameez|padh\s+le|padhai\s+kar\w*|hostel|mummy|papa|ammi|abbu|didi|bhaiya|behen|nani|dadi|chacha|mausi|bua|eat\s+well|dinner\s+ready|did\s+you\s+eat)\b/i;
const FAMILY_SOFT_CUE_RE = /\b(?:call\s+me|home\s+safe|reached\s+home|breakfast|lunch|dinner|medicine|doctor|chai|gussa|bill|ghar|dal)\b/i;
const WORK_CUE_RE = /\b(?:exams?|assignments?|lectures?|labs?|submissions?|syllabus|notes|pdf|ppt|pptx|projects?|deadlines?|meetings?|clients?|office|boss|internships?|resumes?|viva|padhai|college|class(?:es)?|attendance|deploy(?:ed|ment)?|commits?|repos?|bugs?)\b/i;
const ROMANTIC_STRONG_RE = /\b(?:ily+|jaaneman|pookie|cuddle|kiss(?:es|ed|ing)?|date\s+night|boyfriend|girlfriend|husband|wife|anniversary|soulmate|valentines?)\b/i;
const ROMANTIC_AMBIG_RE = /\b(?:love\s+(?:you|u)|miss\s+(?:you|u)|baby|babe|jaan|sweetheart|my\s+love|pyaar|dil\s+se|darling|habibi)\b/i;
const ROMANTIC_PHRASE_RE = /\b(?:love\s+(?:you|u)|ily+|miss\s+(?:you|u)|baby|babe|jaan|jaaneman|pookie|sweetheart|cuddle|kiss(?:es|ed|ing)?|date\s+night|my\s+love|boyfriend|girlfriend|husband|wife|anniversary|pyaar|dil\s+se)\b/i;
const FAMILY_AFFECTION_GUARD_RE = /\b(?:(?:love|miss)\s+(?:you|u)\s+(?:beta|beti|mummy|mama|mom|papa|dad|didi|bhaiya|bhai|bro|maa|amma|ghar|home|all|family|guys)|sister'?s\s+baby|brother'?s\s+baby|dil\s+se\s+(?:thank|thanks|shukriya|dhanyavad)|take\s+care|miss\s+(?:you|u).{0,24}ghar\s+aaja|love\s+(?:this|that|the)\s+(?:song|movie|book|show|place|food|game|video|reel|cat|dog))\b/i;
const ROMANTIC_EMOJI_RE = /[❤️💕😘🥰💋😍]/u;

export function detectChatMode(messages, youName, partnerName) {
  if (!messages?.length) return 'friends';
  const namesText = `${youName || ''} ${partnerName || ''}`;
  // Generic contact labels such as Home and Bro are also used by friends.
  const kinName = /\b(?:mom|mum|mummy|mumma|mamma|mama|maa|amma|ammi|aai|papa|pappa|appa|dad|daddy|pitaji|mataji|abbu|nani|dadi|didi|bhaiya|bhaiyya|behen|behna|bahen|sis|sister|brother|aunty|uncle|chacha|chachi|mami|mausi|bua|bhabhi)(?:ji)?\b/i;
  const hasStrongFamilyName = kinName.test(namesText);
  const hasSoftFamilyName = /\b(?:di|bhai|anna|akka|bhau)\b/i.test(namesText);

  const youCount = messages.filter((m) => m.sender === youName).length;
  const partnerCount = messages.length - youCount;
  const youShare = youCount / messages.length;

  let alternations = 0;
  let linkCount = 0;
  for (let i = 0; i < messages.length; i++) {
    if (/https?:\/\//i.test(messages[i].text)) linkCount++;
    if (i > 0 && messages[i].sender !== messages[i - 1].sender) alternations++;
  }
  const altRate = alternations / Math.max(1, messages.length - 1);
  const linkRate = linkCount / messages.length;

  // Never turn a clear parent/family contact into 'solo' just because one side calls instead of texting
  if (partnerCount === 0) return 'solo';
  if (hasStrongFamilyName) return 'family';
  if (youShare >= 0.88 || youShare <= 0.12) return 'solo';
  if (linkRate >= 0.25 && altRate < 0.2) return 'solo';

  const total = messages.length;
  let familyStrongHits = 0;
  let familySoftHits = 0;
  let workHits = 0;
  let romanticStrongHits = 0;
  let romanticAmbigHits = 0;
  let romanticEmojiHits = 0;
  let familyAddressHits = 0;
  let directedRomanceHits = 0;

  for (const m of messages) {
    const t = m.text || '';
    const isFamGuard = FAMILY_AFFECTION_GUARD_RE.test(t);
    const hasFamCue = FAMILY_STRONG_CUE_RE.test(t);
    if (/\b(?:beta|beti|mummy|mumma|papa|ammi|abbu|didi|bhaiya|behen|nani|dadi|chacha|mausi|bua)\b/i.test(t)) familyAddressHits++;
    // Require relationship-specific language directed at the other speaker.
    // Affection, hearts and food check-ins are common in many relationships.
    if (/\b(?:date night|our anniversary|you(?:'re| are) my (?:love|boyfriend|girlfriend|husband|wife)|(?:kiss|cuddle) (?:you|me)|(?:love|miss) you (?:babe|baby|sweetheart|jaaneman)|(?:babe|baby|sweetheart|jaaneman)[, ]+ (?:i )?(?:love|miss) you)\b/i.test(t) && !isFamGuard) directedRomanceHits++;
    if (hasFamCue) familyStrongHits++;
    else if (FAMILY_SOFT_CUE_RE.test(t)) familySoftHits++;
    if (WORK_CUE_RE.test(t)) workHits++;
    if (!isFamGuard && !hasFamCue) {
      if (ROMANTIC_STRONG_RE.test(t)) romanticStrongHits++;
      else if (ROMANTIC_AMBIG_RE.test(t)) romanticAmbigHits++;
    }
    if (ROMANTIC_EMOJI_RE.test(t)) romanticEmojiHits++;
  }

  const familyTotal = familyStrongHits * 2 + familySoftHits;
  // Require real romantic words (never flip a chat on hearts/emojis alone!)
  const romanticPhraseHits = romanticStrongHits * 2 + romanticAmbigHits;

  // Repeated kinship address is useful even when a parent is saved by name.
  if (familyAddressHits >= 2 && familyTotal >= romanticPhraseHits) return 'family';

  // A nickname alone is insufficient to identify a family relationship.
  if (hasSoftFamilyName && familyAddressHits > 0 && directedRomanceHits === 0) return 'family';

  if (workHits >= Math.max(2, Math.floor(total * 0.03)) &&
      workHits > romanticPhraseHits * 1.5 && familyAddressHits === 0) return 'work';

  // General affection and emojis never establish a romantic relationship.
  if (directedRomanceHits >= 2 && familyAddressHits === 0) return 'romantic';

  return 'friends';
}

export function computeConversationStats(messages, youName, partnerName) {
  if (!messages?.length) {
    return {
      youAvgChars: 0,
      partnerAvgChars: 0,
      youQuestionPct: 0,
      partnerQuestionPct: 0,
      youMsgsPerTurn: 1,
      partnerMsgsPerTurn: 1,
      medianReplyMins: 0,
      youInitPct: 50,
      promptsChecked: 0,
      briefRepliesAfterPrompt: 0,
      unansweredBurstPct: 0,
      bursts: 0,
      languageProfile: { code: 'english', label: 'English', hinglishPct: 0 },
    };
  }

  let youTurns = 0;
  let partnerTurns = 0;
  let youMsgs = 0;
  let partnerMsgs = 0;
  let youChars = 0;
  let partnerChars = 0;
  let youQ = 0;
  let partnerQ = 0;
  let youInits = 0;
  let partnerInits = 0;
  let promptsChecked = 0;
  let briefRepliesAfterPrompt = 0;
  let bursts = 0;
  let burstsBrief = 0;
  const replyGaps = [];

  let run = 0;
  let prevSender = null;

  for (let idx = 0; idx < messages.length; idx++) {
    const m = messages[idx];
    const isYou = m.sender === youName;
    if (isYou) {
      youMsgs++;
      youChars += m.text.length;
      if (m.text.includes('?')) youQ++;
    } else {
      partnerMsgs++;
      partnerChars += m.text.length;
      if (m.text.includes('?')) partnerQ++;
    }

    if (idx === 0) {
      prevSender = m.sender;
      run = 1;
      if (isYou) { youTurns++; youInits++; }
      else { partnerTurns++; partnerInits++; }
      continue;
    }

    const prev = messages[idx - 1];
    const sameDay = m.date === prev.date;
    const gapMins = sameDay ? Math.max(0, toMins(m.time) - toMins(prev.time)) : 360;

    if (!sameDay || gapMins >= 360) {
      if (isYou) youInits++;
      else partnerInits++;
    }

    if (m.sender === prevSender) {
      run++;
    } else {
      if (run >= 3) {
        bursts++;
        if (DRY_RE.test(m.text.trim()) || gapMins >= 120) burstsBrief++;
      }
      if (sameDay && gapMins <= 180) replyGaps.push(gapMins);
      if (prev.text.includes('?') || prev.text.length >= 35) {
        promptsChecked++;
        if (DRY_RE.test(m.text.trim()) || m.text.trim().length <= 6) briefRepliesAfterPrompt++;
      }
      prevSender = m.sender;
      run = 1;
      if (isYou) youTurns++;
      else partnerTurns++;
    }
  }

  return {
    youAvgChars: Math.round(youChars / Math.max(1, youMsgs)),
    partnerAvgChars: Math.round(partnerChars / Math.max(1, partnerMsgs)),
    youQuestionPct: Math.round((youQ / Math.max(1, youMsgs)) * 100),
    partnerQuestionPct: Math.round((partnerQ / Math.max(1, partnerMsgs)) * 100),
    youMsgsPerTurn: Number((youMsgs / Math.max(1, youTurns)).toFixed(1)),
    partnerMsgsPerTurn: Number((partnerMsgs / Math.max(1, partnerTurns)).toFixed(1)),
    medianReplyMins: median(replyGaps),
    youInitPct: Math.round((youInits / Math.max(1, youInits + partnerInits)) * 100),
    promptsChecked,
    briefRepliesAfterPrompt,
    unansweredBurstPct: bursts ? Math.round((burstsBrief / bursts) * 100) : 0,
    bursts,
    languageProfile: detectLanguageProfile(messages),
  };
}

export function discoverNewPatterns(days, messages, topTopics = [], phraseOverrides = {}) {
  const discoveries = [];
  if (days.length < 7 || messages.length < 150) return discoveries;

  const lowDays = days.filter((d) => d.score < 5.5);
  const highDays = days.filter((d) => d.score >= 8.0);

  if (lowDays.length >= 2 && topTopics.length) {
    const lowSet = new Set(lowDays.map((d) => d.date));
    for (const t of topTopics.slice(0, 6)) {
      if (phraseOverrides[t.word]) continue;
      const re = new RegExp(`\\b${t.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      const inLow = messages.filter((m) => lowSet.has(m.date) && re.test(m.text)).length;
      const shareLow = inLow / Math.max(1, t.count);
      if (inLow >= 3 && shareLow >= 0.55) {
        discoveries.push({
          id: `topic-low-${t.word}`,
          triggerWord: t.word,
          concept: `Word that showed up on quieter days: "${t.word}"`,
          source: 'Word Spotter',
          kind: 'flood',
          signal: `${inLow} of ${t.count} times "${t.word}" came up on quieter days`,
          evidenceDates: lowDays.filter((d) => d.moments.some((m) => re.test(m)) || d.topics.includes(t.word)).slice(0, 3).map((d) => d.date),
          meaning: `"${t.word}" popped up more on quieter or shorter days — could just be a practical errand, a busy week, or an inside joke.`,
          fix: '',
        });
        break;
      }
    }
  }

  const mid = Math.floor(messages.length / 2);
  const firstWe = messages.slice(0, mid).reduce((s, m) => s + (m.text.match(WE_RE) || []).length, 0);
  const secondWe = messages.slice(mid).reduce((s, m) => s + (m.text.match(WE_RE) || []).length, 0);
  if (firstWe >= 8 && secondWe <= firstWe * 0.5) {
    const dropPct = Math.round(((firstWe - secondWe) / firstWe) * 100);
    discoveries.push({
      id: 'we-pronoun-drop',
      concept: 'Shift in plural pronouns ("we / us / our")',
      source: 'Pronoun Frequency Count',
      kind: 'pacing',
      signal: `"we/us/our" count moved from ${firstWe} in the first half to ${secondWe} in the second half (-${dropPct}%)`,
      evidenceDates: [days[Math.floor(days.length * 0.65)]?.date, days[days.length - 1]?.date].filter(Boolean),
      meaning: `Fewer "we/us" pronouns appeared in later messages. Topic changes (more solo updates or work chatter) can lower plural pronouns without signaling conflict.`,
      fix: '',
    });
  }

  if (!discoveries.length && highDays.length >= 2 && topTopics.length) {
    const highSet = new Set(highDays.map((d) => d.date));
    for (const t of topTopics.slice(0, 5)) {
      const re = new RegExp(`\\b${t.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      const inHigh = messages.filter((m) => highSet.has(m.date) && re.test(m.text)).length;
      if (inHigh >= 4 && inHigh / Math.max(1, t.count) >= 0.5) {
        discoveries.push({
          id: `topic-peak-${t.word}`,
          concept: `Recurring topic on high-activity days: "${t.word}"`,
          source: 'Text Frequency Note',
          kind: 'repair',
          signal: `${inHigh} of ${t.count} mentions of "${t.word}" appeared on days scoring 8.0+`,
          evidenceDates: highDays.slice(0, 3).map((d) => d.date),
          meaning: `"${t.word}" showed up frequently during your busier, higher-energy conversation days.`,
          fix: '',
        });
        break;
      }
    }
  }

  return discoveries;
}

export function buildArchivePsychology(days, messages, youName, partnerName, mode = 'friends', topTopics = [], phraseOverrides = {}) {
  const stats = computeConversationStats(messages, youName, partnerName);
  if (!days.length) {
    return {
      mode,
      stats,
      insufficientData: true,
      insufficientReason: 'No messages available to analyze.',
      cards: [],
      discovered: [],
    };
  }

  if (days.length < 7 || messages.length < 150) {
    const totalAllShort = Math.max(1, days.reduce((s, d) => s + d.total, 0));
    const totalLateShort = days.reduce((s, d) => s + (d.rhythm?.late_count ?? Math.round(((d.rhythm?.late_pct || 0) / 100) * d.total)), 0);
    const lateAvgShort = Math.round((totalLateShort / totalAllShort) * 100);
    return {
      mode,
      stats,
      insufficientData: true,
      insufficientReason: `Only ${days.length} day(s) and ${messages.length.toLocaleString()} messages so far. We wait for at least 7 active days and 150 messages so a quick burst doesn't give the wrong picture.`,
      cards: [],
      discovered: [],
      verdict: buildVerdict(days, messages, stats, youName, partnerName, mode, totalLateShort, lateAvgShort),
    };
  }

  const totalAll = Math.max(1, days.reduce((s, d) => s + d.total, 0));
  const totalLate = days.reduce((s, d) => s + (d.rhythm?.late_count ?? Math.round(((d.rhythm?.late_pct || 0) / 100) * d.total)), 0);
  const lateAvg = Math.round((totalLate / totalAll) * 100);
  const links = messages.filter((m) => /https?:\/\//i.test(m.text)).length;

  if (mode === 'solo') {
    const cards = [
      {
        id: 'solo-vault',
        concept: 'Personal Notes & Link Counts',
        source: 'Observed Text Summary',
        kind: 'bids',
        signal: `${messages.length.toLocaleString()} text entries · ${links.toLocaleString()} URLs`,
        evidenceDates: days.slice().sort((a, b) => b.total - a.total).slice(0, 3).map((d) => d.date),
        meaning: `Most entries come from a single sender, functioning like a personal log. Frequent topics: ${topTopics.slice(0, 4).map((t) => t.word).join(', ') || 'everyday notes'}.`,
        fix: '',
      },
    ];
    if (lateAvg >= 20) {
      cards.push({
        id: 'solo-circadian',
        concept: 'Late-Night Timestamps (12 AM–4:59 AM)',
        source: 'Clock Hour Distribution',
        kind: 'flood',
        signal: `${totalLate.toLocaleString()} entries (${lateAvg}%) between 00:00 and 04:59`,
        evidenceDates: days.slice().sort((a, b) => (b.rhythm?.late_pct || 0) - (a.rhythm?.late_pct || 0)).slice(0, 3).map((d) => d.date),
        meaning: 'Based purely on export clock timestamps; travel across timezones or late schedules can shift hours.',
        fix: '',
      });
    }
    return {
      mode,
      stats,
      insufficientData: false,
      insufficientReason: '',
      cards,
      discovered: discoverNewPatterns(days, messages, topTopics, phraseOverrides),
      verdict: buildVerdict(days, messages, stats, youName, partnerName, mode, totalLate, lateAvg),
    };
  }

  const cards = [];

  // 1. Reply length & question balance
  cards.push({
    id: 'length-questions',
    concept: 'Long Texts vs Short Replies',
    source: 'Message Style',
    kind: 'bids',
    signal: `${youName}: ~${stats.youAvgChars} letters/msg (${stats.youQuestionPct}% questions) · ${partnerName}: ~${stats.partnerAvgChars} letters/msg (${stats.partnerQuestionPct}% questions)`,
    evidenceDates: days.slice().sort((a, b) => b.total - a.total).slice(0, 3).map((d) => d.date),
    meaning: Math.abs(stats.youAvgChars - stats.partnerAvgChars) >= 18
      ? `One of you tends to write longer messages by about ${Math.abs(stats.youAvgChars - stats.partnerAvgChars)} letters — short replies usually just mean someone is busy or typing fast.`
      : `You both write about the same length and ask questions at a similar pace.`,
    fix: 'Voice notes, photos, and real-life talks aren’t counted here.',
  });

  // 2. Brief replies after questions or long messages
  if (stats.promptsChecked >= 10) {
    const briefPct = Math.round((stats.briefRepliesAfterPrompt / stats.promptsChecked) * 100);
    cards.push({
      id: 'brief-replies',
      concept: 'Quick One-Word Replies',
      source: 'Back-and-Forth Flow',
      kind: 'bids',
      signal: `${stats.briefRepliesAfterPrompt} of ${stats.promptsChecked} questions or longer texts (${briefPct}%) got a quick 1-word reply`,
      evidenceDates: days.slice().sort((a, b) => b.total - a.total).slice(0, 3).map((d) => d.date),
      meaning: briefPct >= 25
        ? `About ${briefPct}% of longer notes got a quick "ok" or "hmm" style reply — pretty normal when multitasking.`
        : `Most questions and longer notes (${100 - briefPct}%) got full, thoughtful replies back.`,
      fix: '',
    });
  }

  // 3. Consecutive messages & turn pacing
  cards.push({
    id: 'turn-pacing',
    concept: 'Rapid-Fire Texts & Reply Speed',
    source: 'Texting Flow',
    kind: 'pacing',
    signal: `${youName}: ${stats.youMsgsPerTurn} in a row · ${partnerName}: ${stats.partnerMsgsPerTurn} in a row · usually replies in ${stats.medianReplyMins}m`,
    evidenceDates: days.slice().sort((a, b) => b.total - a.total).slice(0, 2).map((d) => d.date),
    meaning: Math.abs(stats.youMsgsPerTurn - stats.partnerMsgsPerTurn) >= 0.7
      ? `One of you sends a bunch of quick texts in a row while the other usually replies in one message.`
      : `You both trade messages at a similar pace, usually replying within ${stats.medianReplyMins} minutes.`,
    fix: '',
  });

  // 4. Apology / friction word counts (ONLY emitted if there are actual occurrences!)
  const repairDays = days.filter((d) => d.moments?.some((m) => REPAIR_RE.test(m)) || d.topics?.includes('repair'));
  const lowDays = days.filter((d) => d.score < 5.5 || d.topics?.includes('hurt'));
  if (repairDays.length >= 2 || lowDays.length >= 2) {
    const evidence = [...repairDays.slice(0, 2), ...lowDays.slice(0, 2)].map((d) => d.date).filter((v, i, a) => a.indexOf(v) === i).slice(0, 3);
    cards.push({
      id: 'apology-friction',
      concept: 'Making Up & Tougher Days',
      source: 'Word Check',
      kind: 'repair',
      signal: `${repairDays.length} day(s) with "sorry" or reassuring words · ${lowDays.length} quieter or lower-scoring day(s)`,
      evidenceDates: evidence,
      meaning: `Counts days where words like "sorry", "maaf", or "my bad" showed up — text alone can’t tell jokes apart from real moments.`,
      fix: '',
    });
  }

  // 5. Late-night messages (ONLY emitted if >= 15% of total messages fell between 00:00 and 04:59)
  let swings = 0;
  const swingDates = [];
  for (let i = 1; i < days.length; i++) {
    if (Math.abs(days[i].score - days[i - 1].score) >= 2.2) {
      swings++;
      if (swingDates.length < 2) swingDates.push(days[i].date);
    }
  }
  if (lateAvg >= 15 || swings >= 3) {
    cards.push({
      id: 'late-night-activity',
      concept: 'Late-Night Chats & Mood Swings',
      source: 'Clock & Timing',
      kind: 'flood',
      signal: `${totalLate.toLocaleString()} texts (${lateAvg}%) between midnight–5 AM · ${swings} big day-to-day jumps`,
      evidenceDates: swingDates.length ? swingDates : days.slice().sort((a, b) => (b.rhythm?.late_pct || 0) - (a.rhythm?.late_pct || 0)).slice(0, 3).map((d) => d.date),
      meaning: `${lateAvg}% of your messages were sent after midnight${swings ? `, with ${swings} big activity shifts between back-to-back days` : ''}.`,
      fix: '',
    });
  }

  const discovered = discoverNewPatterns(days, messages, topTopics, phraseOverrides);
  const verdict = buildVerdict(days, messages, stats, youName, partnerName, mode, totalLate, lateAvg);
  return { mode, stats, insufficientData: false, insufficientReason: '', cards, discovered, verdict };
}

function collectVerdictEvidence(days = [], limit = 3) {
  const evidence = [];
  const usedDates = new Set();
  const usedNorms = new Set();
  const norm = (s) => stripMomentPrefix(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const isClean = (m) => {
    if (!m || /Shared post\/reel/i.test(m)) return false;
    URL_RE.lastIndex = 0;
    const hasUrl = URL_RE.test(m);
    URL_RE.lastIndex = 0;
    return !hasUrl && stripUrls(m).length >= 6;
  };
  const topDays = days.slice().sort((a, b) => (b.total || 0) - (a.total || 0));

  // Pass 1: one clean quote per distinct day
  for (const d of topDays) {
    if (evidence.length >= limit) break;
    if (usedDates.has(d.date)) continue;
    const rawQ = (d.moments || []).find((m) => isClean(m) && !usedNorms.has(norm(m))) || (d.moments || []).find((m) => m && !usedNorms.has(norm(m)));
    if (rawQ) {
      usedDates.add(d.date);
      usedNorms.add(norm(rawQ));
      evidence.push({ date: d.date, quote: rawQ });
    }
  }

  // Pass 2: if fewer than `limit` days, pull additional distinct moments from top days
  if (evidence.length < limit) {
    for (const d of topDays) {
      for (const m of d.moments || []) {
        if (evidence.length >= limit) break;
        const key = norm(m);
        if (!key || usedNorms.has(key) || !isClean(m)) continue;
        usedNorms.add(key);
        evidence.push({ date: d.date, quote: m });
      }
      if (evidence.length >= limit) break;
    }
  }

  // Pass 3: fallback summary if moments were empty
  if (!evidence.length && days[0]) {
    evidence.push({ date: days[0].date, quote: days[0].reading || `${days[0].total} messages exchanged` });
  }
  return evidence;
}

// Titles are earned by repeated, observable cues. Keep the existing emblem IDs
// so the artwork stays consistent with the selected verdict family.
const VERDICT_MOTIFS = [
  { key: 'tea or coffee', re: /\b(?:chai|tea|coffee|cafe|caf[eé])\b/i, titles: {
    family: 'The Chai Check-In Line', friends: 'The Chai Break Club', romantic: 'The Café Regulars', work: 'The Coffee Break Desk'
  } },
  { key: 'food', re: /\b(?:khana|khaya|khai|roti|dinner|lunch|breakfast|pizza|biryani|food|hungry)\b/i, titles: {
    family: 'The Kitchen Check-In Line', friends: 'The Food Plan Club', romantic: 'The Dinner-Date Notes'
  } },
  { key: 'money', re: /\b(?:upi|gpay|paytm|phonepe|paise|paisa|rent|bill|recharge|fees)\b/i, titles: {
    family: 'The Money Check-In Line', friends: 'The Money Thread', work: 'The Payment Updates Desk'
  } },
  { key: 'study', re: /\b(?:exam|viva|assignment|syllabus|lecture|padhai|notes|submission)\b/i, titles: {
    work: 'The Exam Notes Exchange', friends: 'The Revision Club', family: 'The Study Update Line'
  } },
  { key: 'project', re: /\b(?:project|deadline|client|meeting|slides|presentation|handoff)\b/i, titles: {
    work: 'The Deadline Desk', friends: 'The Project Planning Crew'
  } },
  { key: 'media', re: /\b(?:playlist|song|movie|episode|series)\b/i, titles: {
    friends: 'The Media Exchange', romantic: 'The Media Duet', family: 'The Family Screen Club'
  } },
  { key: 'travel', re: /\b(?:trip|tickets|train|flight|hotel|vacation|travel|ghumne)\b/i, titles: {
    friends: 'The Trip Planning Desk', romantic: 'The Getaway Planners', family: 'The Family Travel Desk'
  } },
  { key: 'games', re: /\b(?:gaming|game|match|ranked|valorant|minecraft|chess|cricket)\b/i, titles: {
    friends: 'The Match-Day Lobby', romantic: 'The Two-Player Club', family: 'The Match-Day Thread'
  } },
];

function verdictMotif(messages, mode) {
  const ranked = [];
  for (const motif of VERDICT_MOTIFS) {
    if (!motif.titles[mode]) continue;
    const hits = messages.filter(m => motif.re.test(m.text || ''));
    const dates = new Set(hits.map(m => m.date).filter(Boolean));
    if (hits.length >= 3 && dates.size >= 2) ranked.push({ ...motif, hits, days: dates.size });
  }
  return ranked.sort((a, b) => b.days - a.days || b.hits.length - a.hits.length)[0] || null;
}

function motifEvidence(motif, fallback, limit = 3) {
  if (!motif) return fallback;
  const found = [], dates = new Set(), speakers = new Set();
  const candidates = motif.hits.filter(m => {
    const t = stripUrls(m.text);
    return m.date && t.length >= 12 && t.length <= 180 && !m.isMediaOnly && !isLinkOnlyText(m.text);
  });
  for (const m of candidates) {
    if (found.length >= limit) break;
    if (dates.has(m.date)) continue;
    found.push({ date: m.date, quote: `${m.sender ? m.sender + ': ' : ''}${String(m.text).trim()}` });
    dates.add(m.date); speakers.add(m.sender);
  }
  return found.length ? found : fallback;
}

// A named subject shared on multiple days gives the verdict a concrete thread.
function sharedSceneVerdict(days, youName, partnerName) {
  const topics = new Map();
  for (const day of days) for (const scene of day.scenes || []) {
    if (scene.kind !== 'shared' || !scene.specific || scene.refs?.length < 2) continue;
    if (!scene.refs.every(r => r.sender === youName || r.sender === partnerName)) continue;
    const key = scene.topic.toLocaleLowerCase();
    if (!topics.has(key)) topics.set(key, { topic: scene.topic, days: new Map() });
    const item = topics.get(key);
    if (!item.days.has(day.date)) item.days.set(day.date, scene);
  }
  return [...topics.values()].filter(t => t.days.size >= 2)
    .sort((a, b) => b.days.size - a.days.size || a.topic.localeCompare(b.topic))[0] || null;
}

// Only use model-selected evidence when it supports a recurring shared subject.
function sharedReadingVerdict(days, youName, partnerName) {
  const topics = new Map();
  for (const day of days) {
    const evidence = day.synthesis?.source === 'local-model' ? day.synthesis.evidence || [] : [];
    const groups = new Map();
    for (const e of evidence) {
      if (e.kind !== 'shared' || !e.topic || ![youName, partnerName].includes(e.sender)) continue;
      const key = e.topic.toLocaleLowerCase();
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(e);
    }
    for (const [key, refs] of groups) {
      if (new Set(refs.map(e => e.sender)).size < 2) continue;
      if (!day.scenes?.some(s => s.kind === 'shared' && s.specific && s.topic.toLocaleLowerCase() === key)) continue;
      if (!topics.has(key)) topics.set(key, { topic: refs[0].topic, days: new Map() });
      topics.get(key).days.set(day.date, refs);
    }
  }
  return [...topics.values()].filter(t => t.days.size >= 2)
    .sort((a, b) => b.days.size - a.days.size || a.topic.localeCompare(b.topic))[0] || null;
}

export function buildVerdict(days = [], messages = [], stats = {}, youName = 'You', partnerName = 'Partner', mode = 'friends', totalLate = 0, lateAvg = 0) {
  const totalMsgs = messages.length || days.reduce((s, d) => s + (d.total || 0), 0);
  const textMsgs = messages.filter((m) => !m.isMediaOnly && (m.text || '').trim());
  const linksCount = messages.filter((m) => /https?:\/\//i.test(m.text || '')).length;
  const mediaOrLinkHits = messages.filter((m) => m.isMediaOnly || /https?:\/\/|reel|meme|post/i.test(m.text || '')).length;
  const evidence = collectVerdictEvidence(days, 3);
  const caveat = days.length < 7
    ? `Short ${days.length}-day sample — playful snapshot only; longer chats sharpen the read.`
    : 'Playful recap-style lens based on your chat timing, wording, and balance — not a diagnosis.';

  if (mode === 'solo') {
    return {
      version: VERDICT_VERSION,
      id: 'solo-vault',
      title: 'Main Character Notes',
      category: 'solo',
      emoji: '📓',
      themeId: 'cafe',
      themeLabel: 'Cozy Café',
      tagline: `${totalMsgs.toLocaleString()} personal entries across ${days.length} active day(s) — ${linksCount} link(s) saved and ${lateAvg}% written after midnight.`,
      traits: [
        `${days.length} active day(s)`,
        `${totalMsgs.toLocaleString()} entries logged`,
        linksCount ? `${linksCount} link(s) saved` : `${lateAvg}% late-night`,
      ],
      evidence,
      caveat: 'Playful reading based on your export — solo archive.',
    };
  }

  // Defensive guard: a clear family contact name can NEVER receive a romantic or non-family verdict
  if (mode !== 'family' && FAMILY_STRONG_NAME_RE.test(partnerName || '')) {
    mode = 'family';
  }

  const youTotal = days.reduce((s, d) => s + (d.you || 0), 0);
  const partnerTotal = days.reduce((s, d) => s + (d.partner || 0), 0);
  const youShare = Math.round((youTotal / Math.max(1, youTotal + partnerTotal)) * 100);
  const youAvgChars = stats.youAvgChars || 0;
  const partnerAvgChars = stats.partnerAvgChars || 0;
  const avgCharsAll = Math.round((youAvgChars + partnerAvgChars) / 2);
  const charGap = Math.abs(youAvgChars - partnerAvgChars);
  const qGap = Math.abs((stats.youQuestionPct || 0) - (stats.partnerQuestionPct || 0));
  const medianReply = stats.medianReplyMins ?? 0;
  const burstsTotal = typeof stats.bursts === 'number'
    ? stats.bursts
    : ((stats.bursts?.you || 0) + (stats.bursts?.partner || 0));
  const safeTextCount = Math.max(1, textMsgs.length);

  const countHits = (re) => textMsgs.filter((m) => re.test(m.text)).length;
  const affectionHits = countHits(ROMANTIC_PHRASE_RE) + countHits(ROMANTIC_EMOJI_RE);
  const gmGnHits = countHits(/\b(?:good\s*morn(?:ing)?|gm|good\s*night|gn|sweet\s*dreams|sleep\s*well|shubh\s*ratri|morning\s+baby)\b/i);
  const teasingHits = countHits(/\b(?:miss\s+u|miss\s+you|blush|cute|teas|shy|wait\s+stop|stoppp|hehe+|hihi|pookie|aww+)\b|[🙈😊😌🌸]/i);
  const banterHits = countHits(PLAYFUL_RE);
  const laughHits = countHits(/\b(?:haha+|lmao+|lmfao+|rofl+|lol+|xd+|meme|reel)\b|[😂🤣😭💀]/i);
  const planHits = countHits(/\b(?:plan|plans|weekend|saturday|sunday|tomorrow|trip|tickets|meet|meetup|coffee|lunch|dinner|movie|hangout|milte|milna|chal(?:te|o)?|ghumne|bahar)\b/i);
  const foodCareHits = countHits(/\b(?:khana(?:\s+kha(?:ya|na|lo|le|liya)?)?|kha\s+liya|nashta|roti|sab[zj]i|doodh|tiffin|eat\s+well|did\s+you\s+eat|dinner\s+ready|breakfast|lunch|dinner|dawa(?:i|yi)?|medicine|doctor|tabiyat|tabiat|bukhar|bimar|chai|khaya|khai|bhookh?|hungry|aaram)\b/i);
  const homeCheckHits = countHits(/\b(?:ghar\s+pahunch\w*|pahunch\s+gay[aei]|home\s+safe|reached\s+home|ghar\s+aa\w*|ghar\s+pe|so\s+ja(?:o)?|uth\s+jao|neend|call\s+me|beta|beti|bach(?:a|ha|he|e)|paise|paisa|fees|upi|gpay|phonepe|paytm|bhej\w*|recharge|rent|la[sk]?shan|sudhar|daant|hostel)\b/i);
  const adviceHits = countHits(/\b(?:advice|tension\s+mat|chinta\s+mat|sab\s+thik|sab\s+theek|don'?t\s+worry|take\s+care|proud\s+of|samajh|bharosa|rest\s+kar|focus\s+kar|padhai|decision|step\s+by\s+step)\b/i);
  const deadlineHits = countHits(/\b(?:deadline|exam|exams|submission|submit|tomorrow|urgent|viva|deploy|bug|fix|tonight|all\s+nighter|presentation|ppt)\b/i);
  const fileShareHits = countHits(/\b(?:pdf|ppt|pptx|doc|docs|drive|link|repo|github|notes|slides|syllabus|sheet|screenshot)\b/i);
  const workLateHits = textMsgs.filter((m) => m.hour >= 0 && m.hour <= 4 && WORK_CUE_RE.test(m.text)).length;

  let pick;
  if (mode === 'family') {
    if (foodCareHits >= 2 && foodCareHits >= homeCheckHits) {
      pick = {
        id: 'khana-hotline',
        title: 'The "Did You Eat?" Hotline',
        category: 'family',
        emoji: '🍲',
        themeId: 'cafe',
        themeLabel: 'Cozy Café',
        tagline: `${foodCareHits} food, meal, or health check-ins across ${days.length} day(s) — food and care mentions in the text.`,
      };
    } else if (Math.max(youAvgChars, partnerAvgChars) >= 60 || (adviceHits >= 2 && Math.max(youAvgChars, partnerAvgChars) >= 40)) {
      const advisor = youAvgChars >= partnerAvgChars ? youName : partnerName;
      pick = {
        id: 'family-advice',
        title: 'Life Advisor & Safe Space',
        category: 'family',
        emoji: '🌼',
        themeId: 'anime',
        themeLabel: 'Anime Sakura',
        tagline: `${advisor} averages ~${Math.max(youAvgChars, partnerAvgChars)} letters a text with ${adviceHits || 'steady'} reassuring check-ins across ${days.length} day(s).`,
      };
    } else if (homeCheckHits >= 2 || (days.length >= 3 && (homeCheckHits + foodCareHits) >= 1)) {
      pick = {
        id: 'home-base',
        title: 'Home Base & Daily Check-Ins',
        category: 'family',
        emoji: '🏡',
        themeId: 'cafe',
        themeLabel: 'Cozy Café',
        tagline: `${homeCheckHits + foodCareHits} safe-home and daily care pings across ${days.length} active day(s) (${totalMsgs} texts total).`,
      };
    } else {
      pick = {
        id: 'family-anchor',
        title: 'Short Texts, Big Care',
        category: 'family',
        emoji: '☎️',
        themeId: 'cafe',
        themeLabel: 'Cozy Café',
        tagline: `Crisp family pings (~${avgCharsAll} letters/msg) with a ${medianReply}m usual reply across ${days.length} active day(s).`,
      };
    }
  } else if (mode === 'colleague') {
    if (linksCount / Math.max(1, totalMsgs) >= 0.08 || fileShareHits >= 2 || (avgCharsAll <= 36 && linksCount >= 1)) {
      pick = {
        id: 'notes-network',
        title: 'Polite & Practical Connection',
        category: 'colleague',
        emoji: '🤝',
        themeId: 'anime',
        themeLabel: 'Anime Sakura',
        tagline: `Mostly practical pings (${linksCount} link(s), ${fileShareHits} note/file mention(s)) with polite ${medianReply}m replies across ${days.length} day(s).`,
      };
    } else if (lateAvg >= 12 || (avgCharsAll >= 38 && medianReply <= 25 && days.length >= 3)) {
      pick = {
        id: 'build-duo',
        title: 'Slowly Warming Up',
        category: 'colleague',
        emoji: '✨',
        themeId: 'bubblegum',
        themeLabel: 'Bubblegum Pop',
        tagline: `More than just notes — ${youShare}% / ${100 - youShare}% split across ${totalMsgs} texts (~${medianReply}m typical reply), edging past small talk.`,
      };
    } else {
      pick = {
        id: 'build-duo',
        title: 'Casual Acquaintance Vibe',
        category: 'colleague',
        emoji: '👋',
        themeId: 'cafe',
        themeLabel: 'Cozy Café',
        tagline: `Light, low-pressure back-and-forth (~${avgCharsAll} letters/msg, ${medianReply}m usual reply) across ${days.length} active day(s).`,
      };
    }
  } else if (mode === 'work') {
    if (lateAvg >= 15 || (burstsTotal >= 4 && workLateHits >= 1) || (deadlineHits >= 2 && lateAvg >= 10)) {
      pick = {
        id: 'exam-warriors',
        title: 'Deadline Survival Partners',
        category: 'work',
        emoji: '📚',
        themeId: 'cafe',
        themeLabel: 'Cozy Café',
        tagline: `${lateAvg}% after-midnight chatter and ${deadlineHits} deadline or submission mention(s) across ${days.length} day(s).`,
      };
    } else if (linksCount / Math.max(1, totalMsgs) >= 0.08 || fileShareHits >= 2 || (avgCharsAll <= 36 && linksCount >= 1)) {
      pick = {
        id: 'notes-network',
        title: 'The Study & Updates Channel',
        category: 'work',
        emoji: '📝',
        themeId: 'anime',
        themeLabel: 'Anime Sakura',
        tagline: `${linksCount} link(s) and ${fileShareHits} notes/file mention(s) in ${totalMsgs} concise texts (~${avgCharsAll} letters/msg).`,
      };
    } else {
      pick = {
        id: 'build-duo',
        title: 'Brainstorm & Build Duo',
        category: 'work',
        emoji: '💻',
        themeId: 'bubblegum',
        themeLabel: 'Bubblegum Pop',
        tagline: `${youShare}% / ${100 - youShare}% split across ${totalMsgs} project texts, replying in about ${medianReply}m.`,
      };
    }
  } else if (mode === 'romantic') {
    if (affectionHits >= Math.max(4, Math.floor(safeTextCount * 0.06)) && medianReply <= 20) {
      pick = {
        id: 'should-get-married',
        title: 'The Affectionate Dispatch',
        category: 'romantic',
        emoji: '💘',
        themeId: 'anime',
        themeLabel: 'Anime Sakura',
        tagline: `${affectionHits} affectionate moment(s) and fast ${medianReply}m replies across ${days.length} active day(s).`,
      };
    } else if (gmGnHits >= 3 || (gmGnHits >= 2 && days.length >= 2)) {
      pick = {
        id: 'goodnight-ritual',
        title: 'Goodmorning–Goodnight Ritual',
        category: 'romantic',
        emoji: '🌅',
        themeId: 'anime',
        themeLabel: 'Anime Sakura',
        tagline: `${gmGnHits} morning/night bookends across ${days.length} active day(s) — starting and ending the clock together.`,
      };
    } else if (days.length >= 7 && Math.abs(youShare - 50) <= 15 && medianReply <= 30) {
      pick = {
        id: 'old-married',
        title: 'The Steady Reply Duo',
        category: 'romantic',
        emoji: '☕',
        themeId: 'cafe',
        themeLabel: 'Cozy Café',
        tagline: `Steady ${youShare}% / ${100 - youShare}% balance across ${days.length} days with easy ${medianReply}m replies.`,
      };
    } else {
      pick = {
        id: 'soft-launch',
        title: 'Soft-Launch Specialists',
        category: 'romantic',
        emoji: '🌸',
        themeId: 'bubblegum',
        themeLabel: 'Bubblegum Pop',
        tagline: `${affectionHits} sweet cue(s) and ${teasingHits} teasing/warm check-in(s) across ${totalMsgs} messages.`,
      };
    }
  } else if (lateAvg >= 20 && totalLate >= Math.min(25, Math.max(8, Math.floor(totalMsgs * 0.2)))) {
    pick = {
      id: 'night-owls',
      title: 'After-Midnight Correspondents',
      category: 'friends',
      emoji: '🌙',
      themeId: 'cafe',
      themeLabel: 'Cozy Café',
      tagline: `${lateAvg}% of your messages (${totalLate} texts) landed between midnight and 4:59 AM during the midnight–5 AM window.`,
    };
  } else if ((laughHits >= Math.max(4, Math.floor(safeTextCount * 0.08)) && (mediaOrLinkHits >= 2 || laughHits >= 8)) || mediaOrLinkHits / Math.max(1, totalMsgs) >= 0.15) {
    pick = {
      id: 'reel-merchants',
      title: 'Laugh & Meme Merchants',
      category: 'friends',
      emoji: '😂',
      themeId: 'bubblegum',
      themeLabel: 'Bubblegum Pop',
      tagline: `${laughHits} laugh/joke hits and ${mediaOrLinkHits} link(s) or media drops across ${totalMsgs} texts.`,
    };
  } else if (planHits >= Math.max(3, Math.floor(safeTextCount * 0.06))) {
    pick = {
      id: 'plan-makers',
      title: 'Weekend Plan Architects',
      category: 'friends',
      emoji: '🗺️',
      themeId: 'bubblegum',
      themeLabel: 'Bubblegum Pop',
      tagline: `${planHits} plan, meetup, or trip mention(s) in ${totalMsgs} texts (${youShare}% / ${100 - youShare}% split).`,
    };
  } else if (charGap >= 14 || qGap >= 14) {
    const lead = youAvgChars >= partnerAvgChars ? youName : partnerName;
    pick = {
      id: 'senpai-kohai',
      title: 'Essay Writer & One-Line Reactor',
      category: 'friends',
      emoji: '🎭',
      themeId: 'anime',
      themeLabel: 'Anime Sakura',
      tagline: `${lead} averages ~${Math.max(youAvgChars, partnerAvgChars)} letters a message vs ~${Math.min(youAvgChars, partnerAvgChars)} on the other side.`,
    };
  } else if (burstsTotal >= 6 || banterHits >= Math.max(5, Math.floor(safeTextCount * 0.08))) {
    pick = {
      id: 'chaotic-besties',
      title: 'Chaotic Besties',
      category: 'friends',
      emoji: '⚡',
      themeId: 'bubblegum',
      themeLabel: 'Bubblegum Pop',
      tagline: `${burstsTotal} multi-text burst(s) and ${banterHits} banter hit(s) — zero filter when something happens.`,
    };
  } else {
    pick = {
      id: 'quick-checkin',
      title: 'No-Fluff Check-In Crew',
      category: 'friends',
      emoji: '🤝',
      themeId: 'cafe',
      themeLabel: 'Cozy Café',
      tagline: `Crisp ~${avgCharsAll}-letter pings and ${medianReply}m replies across ${days.length} active day(s) — straight to the point.`,
    };
  }

  const readingMotif = sharedReadingVerdict(days, youName, partnerName);
  const sceneMotif = readingMotif || sharedSceneVerdict(days, youName, partnerName);
  const motif = verdictMotif(textMsgs.filter(m => m.sender === youName || m.sender === partnerName), mode);
  let sceneEvidence = null;
  if (sceneMotif) {
    const entries = [...sceneMotif.days.entries()].sort(([a], [b]) => a.localeCompare(b));
    pick = { ...pick, title: `The ${sceneMotif.topic} Chapters`,
      tagline: `${youName} and ${partnerName} returned to ${sceneMotif.topic} from ${entries[0][0]} to ${entries[entries.length - 1][0]}. The subject appears in both of their turns.` };
    sceneEvidence = entries.slice(0, 3).map(([date, scene]) => ({
      date, quote: (readingMotif ? scene : scene.refs).map(r => `${r.sender} at ${r.time}: ${r.text}`).join(' / ')
    }));
  } else if (motif) {
    pick = {
      ...pick,
      title: motif.titles[mode],
      tagline: `${motif.hits.length} messages across ${motif.days} active days mention ${motif.key}. ${pick.tagline}`
    };
  }
  return {
    version: VERDICT_VERSION,
    ...pick,
    traits: [
      `${youName} ${youShare}% · ${partnerName} ${100 - youShare}%`,
      `Median reply ${medianReply}m`,
      `${lateAvg}% late-night (12–4 AM)`,
    ],
    evidence: sceneEvidence || motifEvidence(motif, evidence),
    caveat,
  };
}

export const STOP_WORDS = new Set([
  // English fillers & chat chrome
  'that', 'this', 'with', 'have', 'from', 'just', 'like', 'what', 'when', 'your', 'about', 'they', 'them', 'then',
  'were', 'been', 'will', 'would', 'could', 'should', 'there', 'their', 'here', 'some', 'more', 'very', 'really',
  'okay', 'okey', 'okie', 'yeah', 'yep', 'yup', 'nah', 'nope', 'bro', 'dude', 'also', 'into', 'only', 'even', 'still',
  'much', 'good', 'well', 'know', 'think', 'want', 'going', 'went', 'make', 'made', 'said', 'sent', 'tell', 'told',
  'message', 'deleted', 'edited', 'photo', 'image', 'video', 'audio', 'voice', 'sticker', 'attachment', 'omitted', 'null',
  'call', 'missed', 'https', 'http', 'www', 'com', 'org', 'net', 'app', 'web', 'site', 'page', 'link', 'links', 'url', 'urls',
  'instagram', 'insta', 'reel', 'reels', 'youtube', 'youtu', 'watch', 'shorts', 'spotify', 'track', 'embed', 'tiktok', 'twitter',
  'reddit', 'pinterest', 'snapchat', 'whatsapp', 'telegram', 'facebook', 'redirect', 'share', 'shared', 'shares', 'open',
  'utm', 'source', 'feature', 'fbclid', 'igsh', 'igshid', 'bit', 'tinyurl', 'goo', 'react', 'liked', 'you', 'are', 'was',
  'for', 'the', 'and', 'but', 'not', 'all', 'get', 'got', 'can', 'did', 'does', 'out', 'too', 'now', 'one', 'two', 'see',
  'how', 'why', 'who', 'where', 'had', 'has', 'our', 'hers', 'his', 'its', 'she', 'him', 'her', 'being', 'done',
  'back', 'time', 'thing', 'things', 'stuff', 'feel', 'need', 'mean', 'look', 'looks', 'come', 'came', 'maybe', 'probably',
  'actually', 'literally', 'basically', 'always', 'never', 'ever', 'today', 'tomorrow', 'yesterday', 'night', 'again',
  'after', 'before', 'over', 'under', 'without', 'because', 'though', 'while', 'until', 'since', 'once', 'every', 'other',
  'another', 'many', 'most', 'same', 'sure', 'fine', 'cool', 'nice', 'true', 'real', 'wait', 'stop', 'bye', 'hello', 'helo',
  'hey', 'hii', 'hiii', 'hmm', 'hmmm', 'ohh', 'ohhh', 'ahh', 'uff', 'oof', 'btw', 'omg', 'wtf', 'wth', 'plz', 'pls',
  'please', 'thank', 'thanks', 'sorry', 'sry', 'dont', 'cant', 'didnt', 'wont', 'thats', 'isnt', 'wasnt', 'arent', 'wouldnt',
  'haha', 'hahaha', 'lmao', 'lmfao', 'rofl', 'idk', 'idc', 'tbh', 'ngl', 'istg', 'fr', 'rn', 'ya', 'yo',
  // Noisy generic conversational words
  'sounds', 'pretty', 'thinking', 'must', 'definitely', 'totally', 'getting', 'having', 'doing', 'trying',
  'making', 'coming', 'looking', 'saying', 'wanted', 'needed', 'feels', 'felt', 'little', 'great', 'better', 'right',
  'which', 'place', 'just', 'bad', 'now', 'bit', 'new', 'finally', 'any', 'grab', 'want', 'text',
  'those', 'these', 'send', 'later', 'still', 'also', 'already', 'always', 'never', 'every', 'about',
  // Hinglish / Hindi-in-Latin fillers
  'kya', 'kyu', 'kyun', 'kyuki', 'kyunki', 'nahi', 'nahin', 'nhi', 'nai', 'haan', 'haa', 'han', 'thik', 'theek', 'acha',
  'accha', 'achha', 'yaar', 'yar', 'bhai', 'behen', 'dost', 'mein', 'main', 'mujhe', 'mujhse', 'mujko', 'mera', 'meri',
  'mere', 'tera', 'teri', 'tere', 'tujhe', 'tum', 'tumhe', 'tumhara', 'tumhari', 'aap', 'apna', 'apni', 'apne', 'hum',
  'hume', 'hamara', 'hamari', 'uska', 'uski', 'uske', 'usko', 'unka', 'unki', 'unke', 'isse', 'bhi', 'toh', 'kar', 'kro',
  'karo', 'karna', 'krna', 'karta', 'karti', 'karte', 'krta', 'krti', 'krega', 'kiya', 'liya', 'diya', 'gaya', 'gayi',
  'gaye', 'raha', 'rahi', 'rahe', 'rha', 'rhi', 'rhe', 'hoga', 'hogi', 'honge', 'hota', 'hoti', 'hote', 'tha', 'thi',
  'hun', 'hoon', 'hain', 'hai', 'kuch', 'kuchh', 'koi', 'sab', 'saare', 'yeh', 'ye', 'woh', 'wo', 'aur', 'par',
  'lekin', 'magar', 'isliye', 'wala', 'wali', 'wale', 'bahut', 'bhot', 'bohot', 'zyada', 'zada', 'thoda', 'thodi',
  'abhi', 'phir', 'fir', 'baad', 'pehle', 'aaj', 'kal', 'parso', 'kaise', 'kaisa', 'kaisi', 'kaha', 'kahan', 'kaun',
  'kitna', 'kitni', 'matlab', 'mtlb', 'samajh', 'smjh', 'dekh', 'dekho', 'suno', 'sun', 'bolo', 'bol', 'bata', 'batao',
  'pata', 'pta', 'idhar', 'udhar', 'yaha', 'yahan', 'waha', 'wahan', 'jab', 'tab', 'kab', 'agar', 'tak', 'saath', 'sath',
  'bina', 'sahi', 'galat', 'glt', 'chalo', 'chal', 'jao', 'aao', 'rakho', 'bas', 'oye', 'abe', 'arre', 'arey',
  'bkl', 'mc', 'bc', 'chhod', 'waise', 'wese', 'sirf', 'lag', 'laga', 'lagi', 'raho', 'sakta', 'sakti', 'sakte',
  'hai', 'ho', 'ko', 'ka', 'ki', 'ke', 'se', 'me', 'pe', 'ne', 'na', 'hi', 'to', 'he', 'ha', 'hu', 'hn',
  'yh', 'vh', 'the', 'hua', 'hui', 'hue', 'kr', 'de', 'le', 'aa', 'ja', 'jaana', 'aana', 'ni', 'ky', 'kch',
  'ab', 'abi', 'aj', 'kl', 'kb', 'jb', 'tb', 'bht', 'jada', 'thda', 'thk', 'blkl', 'ap', 'apko', 'aapko',
  'apka', 'apki', 'tm', 'mra', 'mri', 'mre', 'tra', 'tri', 'tre', 'agr', 'lkn', 'mgr', 'islye', 'mt', 'bss',
  'bta', 'btao', 'gya', 'gyi', 'li', 'di', 'lo', 'do', 'rkha', 'rkho', 'wla', 'yr', 'gm', 'gn',
]);

// Compact Hinglish (Romanized Hindi) lexicon: canonical -> [englishGloss, variantArray]
export const HINGLISH_LEXICON = {
  nahi:      ['no / not',          ['nhi', 'nahin', 'nai', 'ni', 'naahi', 'nahii']],
  haan:      ['yes',               ['haa', 'han', 'hnn', 'haanji', 'hnji']],
  hmm:       ['mm / okay',         ['hm', 'hmmm']],
  hai:       ['is / are',          ['h', 'ha', 'he', 'hain', 'haii']],
  hun:       ['am',                ['hoon', 'hn', 'hu']],
  hoga:      ['will be / became',  ['hogi', 'honge', 'hona', 'hua', 'hui', 'hue', 'hogaya', 'hogya']],
  tha:       ['was / were',        ['thi']],
  raha:      ['doing / -ing',      ['rha', 'rhi', 'rhe', 'rahi', 'rahe']],
  kya:       ['what',              ['ky', 'kyaa']],
  kyun:      ['why',               ['kyu', 'kyuu', 'kyon']],
  kyunki:    ['because',           ['kyuki', 'qki', 'kyoki']],
  kaise:     ['how',               ['kese', 'kse', 'kaisa', 'kaisi']],
  kahan:     ['where',             ['kaha', 'kidhar', 'kdhr', 'khaan']],
  kaun:      ['who',               ['kon', 'koun', 'kn']],
  kitna:     ['how much',          ['ktna', 'kitni', 'kitne', 'ktni']],
  kab:       ['when',              ['kb']],
  jab:       ['when / while',      ['jb']],
  tab:       ['then',              ['tb']],
  mera:      ['my / mine',         ['meri', 'mere', 'mra', 'mri', 'mre']],
  tera:      ['your',              ['teri', 'tere', 'tra', 'tri', 'tre']],
  tum:       ['you',               ['tm', 'tumhe', 'tumko', 'tujhe', 'tjhe']],
  tumhara:   ['your / yours',      ['tumhari', 'tumhare', 'tmhara', 'tmhari', 'tmhare']],
  aap:       ['you (respectful)',  ['ap', 'aapko', 'apko', 'aapka', 'apka', 'aapki', 'apki']],
  apna:      ['own / self',        ['apni', 'apne', 'apn']],
  hum:       ['we / us',           ['hume', 'humko', 'hamara', 'hamari', 'hamare', 'hmara', 'hmari']],
  uska:      ['their / his',       ['uski', 'uske', 'usko', 'unka', 'unki', 'unke', 'unko']],
  mujhe:     ['to me',             ['mjhe', 'mujhko', 'mjko', 'mujhse', 'mujse']],
  mein:      ['I / in',            ['main', 'mn']],
  yeh:       ['this',              ['ye', 'yh']],
  woh:       ['that',              ['wo', 'vh']],
  kuch:      ['something',         ['kch', 'kuchh', 'kchh']],
  koi:       ['someone / any',     ['koii', 'koyi']],
  sab:       ['all / everyone',    ['sb', 'saare', 'sare', 'sbb']],
  wala:      ['one who / type',    ['wali', 'wale', 'wla']],
  sirf:      ['only',              ['srf', 'sirff']],
  bas:       ['just / enough',     ['bss', 'bass']],
  bahut:     ['very / a lot',      ['bhot', 'bht', 'bohot', 'bhut', 'boht', 'baut']],
  zyada:     ['too much / more',   ['zada', 'jada', 'zyaada', 'jyada', 'zyadaa']],
  thoda:     ['a little',          ['thda', 'thodi', 'thode', 'thodaa']],
  bilkul:    ['totally',           ['blkl', 'bilkl', 'bilkull']],
  zaroor:    ['surely',            ['zrur', 'zarur', 'jrur', 'jaroor']],
  shayad:    ['maybe',             ['shyd', 'sayad', 'shaydd']],
  pakka:     ['for sure',          ['pka', 'pakkaa']],
  abhi:      ['right now',         ['abi', 'abhii']],
  aaj:       ['today',             ['aj', 'aajj']],
  kal:       ['tomorrow / yday',   ['kl', 'kall']],
  parso:     ['day after/before',  ['prso', 'parsoo']],
  pehle:     ['before / first',    ['phle', 'phly', 'phele', 'pahle']],
  baad:      ['later / after',     ['badd', 'baadme']],
  phir:      ['again / then',      ['fir', 'phrr']],
  waise:     ['by the way',        ['wese', 'wse', 'vaise']],
  agar:      ['if',                ['agr', 'aggr']],
  lekin:     ['but',               ['lkn', 'lekn']],
  magar:     ['but / however',     ['mgr']],
  isliye:    ['that is why',       ['islye', 'islie', 'isliya', 'isiliy']],
  saath:     ['with / together',   ['sath', 'sth']],
  bina:      ['without',           ['bna', 'binaa']],
  idhar:     ['here',              ['idhr', 'yaha', 'yahan', 'yha']],
  udhar:     ['there',             ['udhr', 'waha', 'wahan', 'wha']],
  matlab:    ['meaning',           ['mtlb', 'matlb', 'mtlab']],
  kar:       ['do',                ['kr', 'kro', 'karo', 'karna', 'krna', 'karta', 'karti', 'karte', 'krta', 'krti', 'krega', 'krungi', 'krunga', 'kiya']],
  dekh:      ['look / see',        ['dkh', 'dekho', 'dekhna', 'dekha', 'dkho']],
  sun:       ['listen',            ['suno', 'suna', 'sunna']],
  bol:       ['say / speak',       ['bolo', 'bola', 'boli', 'bolna']],
  bata:      ['tell / explain',    ['bta', 'batao', 'btao', 'batana', 'btana']],
  pata:      ['know / aware',      ['pta', 'ptaa']],
  samajh:    ['understand',        ['smjh', 'samjho', 'smjho', 'samjha', 'smjha', 'samajhna']],
  baat:      ['talk / matter',     ['baatein', 'baate', 'baten', 'baaten']],
  bhej:      ['send',              ['bhejo', 'bhj', 'bhjo', 'bhejna', 'bheja', 'bheji', 'bhjna']],
  paaye:     ['managed / able',    ['paye', 'paaya', 'paya', 'payi', 'payii']],
  mil:       ['meet / get',        ['milte', 'milna', 'mila', 'mili', 'mile', 'milenge', 'milunga']],
  aaja:      ['come over',         ['aajao', 'ajao', 'aa', 'aao', 'aana', 'aaya', 'aayi', 'aaye']],
  chal:      ['let’s go',          ['chalo', 'chl', 'chlo', 'chalte', 'chalna', 'chale']],
  jaao:      ['go',                ['jao', 'jaana', 'jana', 'gaya', 'gayi', 'gaye', 'gya', 'gyi']],
  pahunch:   ['reach / arrive',    ['pohoch', 'pahuch', 'pohch', 'pahunche', 'pahuncha', 'pahunchi', 'pohocha', 'pohochi']],
  rakh:      ['keep / put',        ['rkho', 'rakho', 'rkhna', 'rakhna', 'rakha', 'rkha']],
  le:        ['take / buy',        ['lelo', 'lena', 'liya', 'liye', 'li']],
  de:        ['give',              ['dedo', 'dena', 'diya', 'diye']],
  laa:       ['bring',             ['lao', 'lana', 'laana', 'laaya', 'laya']],
  ruk:       ['wait / stop',       ['ruko', 'rukna', 'ruka']],
  chhod:     ['leave / drop',      ['chod', 'chhodo', 'chodo', 'chhodna']],
  soja:      ['go to sleep',       ['sojao', 'sona', 'soya', 'soyi']],
  uth:       ['wake up',           ['utho', 'uthna', 'utha', 'uthi', 'uthgaya']],
  bula:      ['call / invite',     ['bulao', 'bulaya', 'bulana']],
  puch:      ['ask',               ['pucho', 'puchna', 'pucha', 'poocho', 'pooch']],
  accha:     ['good / okay',       ['acha', 'achha', 'acchaa', 'achaa']],
  theek:     ['okay / fine',       ['thik', 'thk', 'thek']],
  sahi:      ['right / true',      ['shii', 'sahii']],
  galat:     ['wrong',             ['glt', 'glat']],
  maaf:      ['forgive / sorry',   ['maafi', 'maafkaro']],
  galti:     ['mistake',           ['glti', 'galtiyan']],
  khush:     ['happy',             ['khushi', 'kush']],
  pareshan:  ['worried / stressed',['preshan', 'pareshani', 'preshani']],
  tension:   ['stress / worry',    ['tnsn', 'tensn']],
  shukriya:  ['thank you',         ['thx', 'tnx', 'ty', 'thanks']],
  please:    ['please',            ['plz', 'pls', 'plss', 'plzz']],
  khana:     ['food / meal',       ['khanna', 'khaana', 'khaya', 'khayi', 'khaye', 'khalia']],
  bhook:     ['hungry',            ['bhookh', 'bhuk', 'bhukh', 'bhukha', 'bhooka']],
  paani:     ['water',             ['pani', 'panii']],
  chai:      ['tea / chai',        ['chay', 'chaai']],
  roti:      ['roti / bread',      ['rotii', 'chapati']],
  sabji:     ['vegetables',        ['sabzi', 'sbji', 'sbzi']],
  dawai:     ['medicine',          ['dawa', 'dawayi', 'dawaiya', 'dawaiyan']],
  tabiyat:   ['health / feeling',  ['tbiyat', 'tabyt', 'tabiat']],
  bimar:     ['sick / unwell',     ['beemar', 'bimaar']],
  bukhar:    ['fever',             ['bukhaar', 'bkhar']],
  neend:     ['sleep / sleepy',    ['nind', 'neendh']],
  dhyan:     ['care / attention',  ['dhiyan', 'dhyann']],
  thak:      ['tired',             ['thaka', 'thaki', 'thakgaya', 'thakgayi']],
  aaram:     ['rest',              ['aram', 'araam']],
  lakshan:   ['habits / behaviour',['laskshan', 'lakshn', 'laksan', 'laskhan']],
  sudhar:    ['behave / improve',  ['sudhr', 'sudharo', 'sudharja', 'sudharjao']],
  daant:     ['scolding',          ['dant', 'daat', 'daanta', 'daantna']],
  gussa:     ['angry / mad',       ['gusa', 'gussaa', 'gussail']],
  naraz:     ['upset / sulking',   ['naraaz', 'naraj']],
  nalayak:   ['naughty / scamp',   ['nalayk', 'nalaayak']],
  pagal:     ['crazy / silly',     ['pgl', 'pagla', 'pagli']],
  bewakoof:  ['silly / foolish',   ['bewakuf', 'bwkuf', 'bewkoof']],
  bakwas:    ['nonsense',          ['bkwas', 'bakwaas', 'bkwass']],
  mazak:     ['joke / joking',     ['mazaak', 'mzak', 'mjk']],
  drama:     ['drama',             ['draama', 'drame']],
  mast:      ['awesome / fun',     ['mst', 'masst']],
  zabardast: ['amazing',           ['zbrdast', 'jabardast', 'zabardst']],
  yaar:      ['friend / dude',     ['yar', 'yr', 'yaarr']],
  arre:      ['hey / oh come on',  ['arey', 'arry', 'arrey']],
  paise:     ['money',             ['paisa', 'pese', 'pisa', 'paisey', 'rupee', 'rupees', 'rupaye', 'rupya']],
  upi:       ['UPI payment',       ['upiid', 'bhim']],
  gpay:      ['Google Pay',        ['gpe', 'tez']],
  phonepe:   ['PhonePe',           ['phnpe', 'phonpe', 'ppe']],
  paytm:     ['Paytm',             ['ptm', 'pytm']],
  balance:   ['account balance',   ['bal', 'blnc']],
  recharge:  ['phone recharge',    ['rchrge', 'rchg']],
  kharcha:   ['expense / spend',   ['kharch', 'khrcha']],
  udhar:     ['borrowed / loan',   ['udhaar', 'udhari']],
  hisab:     ['bill / split',      ['hisaab', 'hsb']],
  bijli:     ['electricity',       ['bijlee']],
  padhai:    ['studies',           ['pdhai', 'padai', 'padhayi', 'pdai', 'padh', 'padho']],
  kaam:      ['work / task',       ['kam', 'kamm']],
  ghar:      ['home',              ['ghr', 'gharr']],
  bazaar:    ['market',            ['bazar', 'bajar', 'bzaar']],
  gaadi:     ['car / vehicle',     ['gadi', 'gaddi']],
  dost:      ['friend',            ['dst', 'dosti']],
  beta:      ['child (affection)', ['betu', 'beti', 'bache', 'bachha', 'baccha']],
  mummy:     ['mom',               ['mmi', 'mumma', 'maa', 'amma', 'mami']],
  papa:      ['dad',               ['ppa', 'pitaji', 'abbu']],
  didi:      ['older sister',      ['ddi', 'jiji']],
  bhaiya:    ['older brother',     ['bhaya', 'bhiya', 'bhaiyaa']],
  sorry:     ['sorry',             ['sry', 'srry', 'sori']],
  message:   ['message',           ['msg', 'msgs', 'mssg']],
  waqt:      ['time / moment',     ['wqt', 'samay']],
};

const CANON_MAP = Object.create(null);
export const HINGLISH_GLOSS_MAP = Object.create(null);
for (const [canon, [gloss, variants]] of Object.entries(HINGLISH_LEXICON)) {
  CANON_MAP[canon] = canon;
  HINGLISH_GLOSS_MAP[canon] = gloss;
  for (let i = 0; i < variants.length; i++) CANON_MAP[variants[i]] = canon;
}

export const HINGLISH_PHRASE_GLOSSES = [
  { re: /\bupi\s*(?:code|id|pin|qr)\b|\b(?:gpay|phonepe|paytm|qr\s*bhej)\b/i, gloss: 'a UPI/payment exchange' },
  { re: /\bbhej\s*paay[ea]?\b|\bpaise\s+(?:bhej|de|dal|daal)\b/i, gloss: 'sending money or an update' },
  { re: /\bla[sk]?shan\s+(?:th[ei]+k|sahi)\s+n(?:a)?hi\b|\bsudhar\s+ja(?:o)?\b/i, gloss: 'playful scolding & teasing' },
  { re: /\bkhana\s+(?:kha|liya|banaya)\b|\bkha\s+liya\b|\bnashta\b/i, gloss: 'checking in about meals' },
  { re: /\bghar\s+(?:pahunch|aa|aaja)\b|\bpahunch\s+gay[aei]\b|\bnikal\s+gay[aei]\b/i, gloss: 'a travel/arrival update' },
  { re: /\bso\s+ja(?:o)?\b|\bneend\s+aa\s+rh?i\b/i, gloss: 'wrapping up for sleep' },
  { re: /\bpadh\s+le\b|\bkal\s+exam\b|\bpaper\s+hai\b/i, gloss: 'an exam/study reminder' },
  { re: /\bcall\s+kar\b|\bmissed\s+call\b|\bphone\s+utha\b/i, gloss: 'trying to hop on a call' },
  { re: /\bdawa(?:i)?\s+(?:le|kha|li)\b|\btabiyat\s+kaisi\b|\bbukhar\b/i, gloss: 'checking on health & meds' },
  { re: /\botp\s+(?:bata|bhej|aaya)\b|\border\s+aa\s+gaya\b/i, gloss: 'a delivery/OTP check' },
  { re: /\bmaan\s+ja\b|\bsorry\s+na\b|\bgalti\s+ho\b/i, gloss: 'smoothing things over' },
  { re: /\bmilte\s+hain\b|\bchal\s+na\b|\bghumne\s+chal\b/i, gloss: 'figuring out plans to meet' },
];

function dedupRuns(s, maxRun) {
  let out = '';
  let run = 1;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (i > 0 && c === s.charCodeAt(i - 1)) {
      run++;
      if (run <= maxRun) out += s[i];
    } else {
      run = 1;
      out += s[i];
    }
  }
  return out;
}

export function canonicalizeToken(raw) {
  if (!raw) return '';
  const lower = String(raw).toLowerCase();
  let hit = CANON_MAP[lower];
  if (hit !== undefined) return hit;
  let hasRepeat = false;
  for (let i = 1; i < lower.length; i++) {
    if (lower.charCodeAt(i) === lower.charCodeAt(i - 1)) { hasRepeat = true; break; }
  }
  if (!hasRepeat) return lower;
  const d2 = dedupRuns(lower, 2);
  hit = CANON_MAP[d2];
  if (hit !== undefined) return hit;
  const d1 = dedupRuns(d2, 1);
  hit = CANON_MAP[d1];
  return hit !== undefined ? hit : d2;
}

export function computeSignatureWords(messages = [], youName = 'You', partnerName = 'Partner', options = {}) {
  const alpha0 = options.alpha0 ?? 500;
  const minCount = options.minCount ?? 3;
  const minZ = options.minZ ?? 1.5;
  const limit = options.limit ?? 8;

  const countsYou = new Map();
  const countsPartner = new Map();
  const surfaceCounts = new Map();
  let totalYou = 0;
  let totalPartner = 0;

  for (const m of messages || []) {
    if (!m || m.isMediaOnly || !m.text) continue;
    const isYou = m.sender === youName;
    const cleaned = stripUrls(m.text).replace(/<attached:[^>]+>/gi, ' ');
    const tokens = cleaned.toLowerCase().match(/[a-z][a-z0-9_]{2,}/g) || [];
    for (const raw of tokens) {
      const canon = canonicalizeToken(raw);
      if (!canon || canon.length < 3 || STOP_WORDS.has(raw) || STOP_WORDS.has(canon)) continue;
      if (isYou) {
        countsYou.set(canon, (countsYou.get(canon) || 0) + 1);
        totalYou++;
      } else {
        countsPartner.set(canon, (countsPartner.get(canon) || 0) + 1);
        totalPartner++;
      }
      let sMap = surfaceCounts.get(canon);
      if (!sMap) { sMap = new Map(); surfaceCounts.set(canon, sMap); }
      sMap.set(raw, (sMap.get(raw) || 0) + 1);
    }
  }

  const nBg = totalYou + totalPartner;
  if (!nBg || !totalYou || !totalPartner) return { you: [], partner: [], all: [] };

  const allKeys = new Set([...countsYou.keys(), ...countsPartner.keys()]);
  const effAlpha0 = Math.min(alpha0, Math.max(10, Math.round(nBg * 0.25)));
  const scored = [];
  for (const canon of allKeys) {
    const y = countsYou.get(canon) || 0;
    const p = countsPartner.get(canon) || 0;
    const total = y + p;
    if (total < minCount) continue;
    const alphaW = Math.max(0.01, effAlpha0 * (total / nBg));
    const denomY = Math.max(1, totalYou + effAlpha0 - y - alphaW);
    const denomP = Math.max(1, totalPartner + effAlpha0 - p - alphaW);
    const delta = Math.log((y + alphaW) / denomY) - Math.log((p + alphaW) / denomP);
    const z = delta / Math.sqrt(1 / (y + alphaW) + 1 / (p + alphaW));
    if (Math.abs(z) < minZ) continue;
    const sMap = surfaceCounts.get(canon);
    const word = [...sMap.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || canon;
    scored.push({
      word,
      canon,
      you: y,
      partner: p,
      total,
      z: Number(z.toFixed(2)),
      leader: z >= 0 ? youName : partnerName,
    });
  }

  return {
    you: scored.filter((x) => x.z > 0).sort((a, b) => b.z - a.z).slice(0, limit),
    partner: scored.filter((x) => x.z < 0).sort((a, b) => a.z - b.z).slice(0, limit),
    all: scored.slice().sort((a, b) => Math.abs(b.z) - Math.abs(a.z)).slice(0, limit * 2),
  };
}

function hashSeed(str) {
  let h = 2166136261;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededShuffle(arr, seedStr) {
  const out = arr.slice();
  let s = hashSeed(seedStr);
  for (let i = out.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function uniqOpts(items, max = 4) {
  const seen = new Set();
  const out = [];
  for (const item of items) {
    const val = String(item ?? '').trim();
    if (!val || seen.has(val)) continue;
    seen.add(val);
    out.push(val);
    if (out.length >= max) break;
  }
  return out;
}

function fmtHour(h) {
  const hr = ((Number(h) % 24) + 24) % 24;
  if (hr === 0) return '12 AM';
  if (hr < 12) return `${hr} AM`;
  if (hr === 12) return '12 PM';
  return `${hr - 12} PM`;
}

function stripMomentPrefix(line) {
  return String(line || '')
    .replace(/^\[\d{1,2}:\d{2}\]\s*[^:]+:\s*/, '')
    .split(/\s*\/\s*[A-Z][A-Z0-9 _'-]*:\s*/)[0]
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildChatQuiz(days = [], story = {}, stats = {}, youName = 'You', partnerName = 'Partner', mode = 'friends', messages = []) {
  const safeDays = Array.isArray(days) ? days : [];
  const safeMsgs = Array.isArray(messages) ? messages : [];
  const duoMsgs = mode === 'solo' ? safeMsgs.filter(m => m?.sender === youName)
    : safeMsgs.filter(m => m && (m.sender === youName || m.sender === partnerName));
  const textMsgs = duoMsgs.filter((m) => m && !m.isMediaOnly && String(m.text || '').trim());
  const byVol = safeDays.slice().sort((a, b) => (b.total || 0) - (a.total || 0));
  const busiest = byVol[0];
  const byScore = safeDays.slice().sort((a, b) => (b.score || 0) - (a.score || 0) || (b.total || 0) - (a.total || 0));
  const warmest = byScore[0];
  const totalAll = Math.max(1, (story?.you_total || 0) + (story?.partner_total || 0) || safeDays.reduce((s, d) => s + (d.total || 0), 0));
  const lateCount = safeDays.reduce((s, d) => s + (d.rhythm?.late_count ?? Math.round(((d.rhythm?.late_pct || 0) / 100) * (d.total || 0))), 0);
  const latePct = Math.round((lateCount / totalAll) * 100);
  const seedBase = `${safeDays[0]?.date || ''}:${safeDays.length}:${totalAll}:${youName}:${partnerName}`;
  const isSolo = mode === 'solo';

  const questions = [];
  const pushQ = (q) => {
    if (!q || !q.prompt || !q.answer) return;
    const opts = uniqOpts(q.options, 4);
    if (opts.length < 2 || !opts.includes(String(q.answer).trim())) return;
    questions.push({
      id: q.id,
      prompt: q.prompt,
      options: q.keepOrder ? opts : seededShuffle(opts, `${seedBase}:${q.id}`),
      answer: String(q.answer).trim(),
      fact: q.fact || '',
    });
  };

  const GENERIC_AUTO_RE = /\b(?:can'?t\s+talk\s+now|call\s+me\s+(?:later|back|when)|i'?ll\s+call\s+you|missed\s+(?:voice\s+)?call|in\s+a\s+meeting|busy\s+right\s+now|talk\s+later|on\s+my\s+way|ok+|okay+|hi+|hey+|hello+|good\s*(?:morning|night)|gm|gn|hmm+|haan?)\b/i;

  // Compute fun per-sender dynamics once
  let youBursts = 0; let partnerBursts = 0;
  let youMaxRun = 1; let partnerMaxRun = 1;
  let youLaughs = 0; let partnerLaughs = 0;
  let youLate = 0; let partnerLate = 0;
  let youCare = 0; let partnerCare = 0;
  let youMoney = 0; let partnerMoney = 0;
  const youReplyGaps = []; const partnerReplyGaps = [];
  const laughRe = /\b(?:haha+|lmao+|lmfao+|rofl+|lol+|xd+|mazak|mazaak)\b|[😂🤣😭💀]/i;
  const careRe = /\b(?:khana|khaya|nashta|roti|dawa(?:i)?|tabiyat|so\s+ja(?:o)?|neend|ghar\s+pahunch\w*|take\s+care|dhyan|aaram|eat\s+well|did\s+you\s+eat)\b/i;
  const moneyRe = /\b(?:upi|gpay|paytm|phonepe|paise|paisa|bhej\s*paay[ea]?|transfer|bill|recharge|fees|rent|qr|rs\.?|inr)\b|₹\s*\d+/i;

  if (duoMsgs.length) {
    let run = 1;
    let prev = duoMsgs[0];
    for (let i = 0; i < duoMsgs.length; i++) {
      const m = duoMsgs[i];
      const isYou = m.sender === youName;
      const t = String(m.text || '');
      if (laughRe.test(t)) { if (isYou) youLaughs++; else partnerLaughs++; }
      if (m.hour >= 0 && m.hour <= 4) { if (isYou) youLate++; else partnerLate++; }
      if (careRe.test(t)) { if (isYou) youCare++; else partnerCare++; }
      if (moneyRe.test(t)) { if (isYou) youMoney++; else partnerMoney++; }
      if (i > 0) {
        if (m.sender === prev.sender) {
          run++;
        } else {
          const prevIsYou = prev.sender === youName;
          if (prevIsYou) { if (run >= 2) youBursts++; if (run > youMaxRun) youMaxRun = run; }
          else { if (run >= 2) partnerBursts++; if (run > partnerMaxRun) partnerMaxRun = run; }
          if (m.date === prev.date) {
            const diff = toMins(m.time) - toMins(prev.time);
            if (diff >= 0 && diff <= 180) {
              if (isYou) youReplyGaps.push(diff);
              else partnerReplyGaps.push(diff);
            }
          }
          run = 1;
        }
        prev = m;
      }
    }
    const lastIsYou = prev.sender === youName;
    if (lastIsYou) { if (run >= 2) youBursts++; if (run > youMaxRun) youMaxRun = run; }
    else { if (run >= 2) partnerBursts++; if (run > partnerMaxRun) partnerMaxRun = run; }
  }

  // 1. Inside-line / "Who actually said this?" (prioritize funny/spicy/Hinglish/unique quotes — NO dates in prompt!)
  if (!isSolo) {
    let quotePick = null;
    if (textMsgs.length) {
      const speakersByNorm = new Map();
      for (const m of textMsgs) {
        const clean = m.text.replace(/\s+/g, ' ').trim();
        const key = clean.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
        if (!key) continue;
        let entry = speakersByNorm.get(key);
        if (!entry) { entry = { speakers: new Set(), sample: m }; speakersByNorm.set(key, entry); }
        entry.speakers.add(m.sender === youName ? youName : partnerName);
      }
      const candidates = [...speakersByNorm.values()]
        .filter(({ speakers, sample }) => {
          if (speakers.size !== 1) return false;
          const t = sample.text.replace(/\s+/g, ' ').trim();
          if (GENERIC_AUTO_RE.test(t) && t.length < 40) return false;
          return t.length >= 18 && t.length <= 130 && !/https?:\/\/|<attached:|\[Photo\]|\[Video\]|\[Voice note\]|\[Sticker\]/i.test(t);
        })
        .sort((a, b) => {
          const score = (m) => {
            const t = m.text;
            let s = Math.min(t.length, 75);
            if (laughRe.test(t)) s += 45;
            if (PLAYFUL_RE.test(t)) s += 38;
            if (HINGLISH_RE.test(t)) s += 26;
            if (t.includes('!')) s += 16;
            if (t.includes('?')) s += 14;
            if (m.hour >= 0 && m.hour <= 4) s += 18;
            if (/[❤️🥹😂😭💀🙏🔥👀]/u.test(t)) s += 22;
            return s;
          };
          return score(b.sample) - score(a.sample);
        });
      if (candidates.length) {
        const picked = candidates[hashSeed(seedBase) % Math.min(candidates.length, 6)];
        const m = picked.sample;
        const who = m.sender === youName ? youName : partnerName;
        quotePick = { text: m.text.replace(/\s+/g, ' ').trim(), who, when: `${m.date} at ${m.time}` };
      }
    }
    if (!quotePick && !textMsgs.length) {
      for (const d of byVol) {
        for (const rawM of d.moments || []) {
          const m = /^(?:\[\d{1,2}:\d{2}\])\s*([^:]+):\s*(.*)$/.exec(rawM);
          if (!m) continue;
          const rawWho = m[1].trim().toUpperCase();
          const who = rawWho === 'YOU' || rawWho === youName.toUpperCase() ? youName : partnerName;
          const text = stripMomentPrefix(rawM);
          if (text.length >= 18 && text.length <= 130 && !/https?:\/\/|Shared post\/reel/i.test(text) && !GENERIC_AUTO_RE.test(text)) {
            quotePick = { text, who, when: d.date };
            break;
          }
        }
        if (quotePick) break;
      }
    }
    if (quotePick) {
      pushQ({
        id: 'q-who-said',
        prompt: `Who actually dropped this line: "${quotePick.text}"?`,
        options: [youName, partnerName],
        answer: quotePick.who,
        fact: `${quotePick.who} sent this one (${quotePick.when}).`,
      });
    }
  }

  // A real exchange makes a better memory question than an arbitrary date.
  // Require an unambiguous prompt and real, distinct replies as distractors.
  if (!isSolo && youName !== partnerName) {
    const cleanLine = m => {
      const t = String(m?.text || '').replace(/\s+/g, ' ').trim();
      return !m?.isMediaOnly && t.length >= 18 && t.length <= 100 &&
        !GENERIC_AUTO_RE.test(t) && !/https?:\/\/|<attached:|\[(?:Photo|Video|Voice note|Sticker)\]/i.test(t) ? t : '';
    };
    const normLine = t => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    const exchanges = [];
    const promptReplies = new Map();
    for (let i = 1; i < safeMsgs.length; i++) {
      const a = safeMsgs[i - 1], b = safeMsgs[i];
      if (!a || !b || ![youName, partnerName].includes(a.sender) ||
          ![youName, partnerName].includes(b.sender) || a.sender === b.sender ||
          !a.date || a.date !== b.date || !a.time || !b.time) continue;
      const gap = toMins(b.time) - toMins(a.time);
      const prompt = cleanLine(a), reply = cleanLine(b);
      if (gap < 0 || gap > 30 || !prompt || !reply) continue;
      const key = `${a.sender}:${normLine(prompt)}`;
      if (!promptReplies.has(key)) promptReplies.set(key, new Set());
      promptReplies.get(key).add(normLine(reply));
      exchanges.push({ prompt, reply, sender: a.sender, responder: b.sender, key, date: b.date });
    }
    const candidates = exchanges.filter(e => promptReplies.get(e.key)?.size === 1);
    const linesBySender = new Map();
    for (const m of textMsgs) {
      const t = cleanLine(m), key = normLine(t);
      if (!t || !key) continue;
      if (!linesBySender.has(m.sender)) linesBySender.set(m.sender, new Map());
      linesBySender.get(m.sender).set(key, t);
    }
    const start = candidates.length ? hashSeed(seedBase + ':callback') % candidates.length : 0;
    for (let i = 0; i < candidates.length; i++) {
      const e = candidates[(start + i) % candidates.length];
      const answerKey = normLine(e.reply);
      const alternatives = [];
      for (const [k, t] of linesBySender.get(e.responder) || []) {
        if (k === answerKey || k === normLine(e.prompt)) continue;
        alternatives.push(t);
        alternatives.sort((a, b) => Math.abs(a.length - e.reply.length) - Math.abs(b.length - e.reply.length));
        if (alternatives.length > 3) alternatives.pop();
      }
      if (alternatives.length < 2) continue;
      pushQ({
        id: 'q-next-line',
        prompt: `After ${e.sender} said “${e.prompt}”, what did ${e.responder} reply?`,
        options: [e.reply, ...alternatives], answer: e.reply,
        fact: `On ${e.date}, ${e.responder} replied “${e.reply}”.`
      });
      break;
    }
  }

  // 2. Signature word / catchphrase battle (Monroe's log-odds or tracked phrases)
  if (!isSolo) {
    const sig = computeSignatureWords(textMsgs, youName, partnerName, { minCount: 3, minZ: 1.5, limit: 6 });
    const sigPick = sig.all.find((x) => x.you !== x.partner);
    if (sigPick) {
      pushQ({
        id: 'q-word-battle',
        prompt: `Whose catchphrase is "${sigPick.word}"?`,
        options: [youName, partnerName],
        answer: sigPick.leader,
        fact: `"${sigPick.word}" showed up ${sigPick.total} times (${youName}: ${sigPick.you}, ${partnerName}: ${sigPick.partner}).`,
      });
    } else {
      const phraseLead = (story?.phrases || [])
        .filter((p) => p.total >= 2 && p.you !== p.partner)
        .sort((a, b) => b.total - a.total)[0];
      if (phraseLead) {
        const leader = phraseLead.you > phraseLead.partner ? youName : partnerName;
        pushQ({
          id: 'q-word-battle',
          prompt: `Who says "${phraseLead.label}" way more often?`,
          options: [youName, partnerName],
          answer: leader,
          fact: `"${phraseLead.label}" appeared ${phraseLead.total} times (${youName}: ${phraseLead.you}, ${partnerName}: ${phraseLead.partner}).`,
        });
      }
    }
  } else {
    const wCounts = new Map();
    const wSurf = new Map();
    for (const m of textMsgs) {
      const toks = stripUrls(m.text).toLowerCase().match(/[a-z][a-z0-9_]{3,}/g) || [];
      for (const raw of toks) {
        const canon = canonicalizeToken(raw);
        if (!canon || STOP_WORDS.has(raw) || STOP_WORDS.has(canon)) continue;
        wCounts.set(canon, (wCounts.get(canon) || 0) + 1);
        if (!wSurf.has(canon)) wSurf.set(canon, raw);
      }
    }
    const rankedWords = [...wCounts.entries()].filter(([, c]) => c >= 2).sort((a, b) => b[1] - a[1]);
    if (rankedWords.length >= 2 && rankedWords[0][1] > rankedWords[1][1]) {
      const topOpts = rankedWords.slice(0, 4).map(([k]) => wSurf.get(k));
      pushQ({
        id: 'q-word-battle',
        prompt: `Which word popped up most in your notes?`,
        options: topOpts,
        answer: wSurf.get(rankedWords[0][0]),
        fact: `"${wSurf.get(rankedWords[0][0])}" appeared ${rankedWords[0][1]} times (next: "${wSurf.get(rankedWords[1][0])}" at ${rankedWords[1][1]}).`,
      });
    }
  }

  // 3. Longest rapid-fire text streak record (super memorable!)
  if (!isSolo && Math.max(youMaxRun, partnerMaxRun) >= 5 && youMaxRun !== partnerMaxRun) {
    const champ = youMaxRun > partnerMaxRun ? youName : partnerName;
    const maxRun = Math.max(youMaxRun, partnerMaxRun);
    const runnerUp = Math.min(youMaxRun, partnerMaxRun);
    pushQ({
      id: 'q-longest-streak',
      prompt: `Who once spammed ${maxRun} messages in a row without waiting for a reply?`,
      options: [youName, partnerName],
      answer: champ,
      fact: `${champ}'s longest unfiltered streak hit ${maxRun} texts straight (vs ${runnerUp} on the other side).`,
    });
  }

  // 4. Inside-joke repeated bigram quiz (2-word phrase that keeps coming back)
  if (textMsgs.length >= 12) {
    const biCounts = new Map();
    const biYou = new Map();
    for (const m of textMsgs) {
      const toks = stripUrls(m.text).toLowerCase().match(/[a-z]{3,}/g) || [];
      const seenPairs = new Set();
      for (let i = 0; i < toks.length - 1; i++) {
        const a = toks[i], b = toks[i + 1];
        if (a === b || (STOP_WORDS.has(a) && STOP_WORDS.has(b))) continue;
        const pair = `${a} ${b}`;
        if (seenPairs.has(pair)) continue;
        seenPairs.add(pair);
        biCounts.set(pair, (biCounts.get(pair) || 0) + 1);
        if (m.sender === youName) biYou.set(pair, (biYou.get(pair) || 0) + 1);
      }
    }
    const topBi = [...biCounts.entries()].filter(([, c]) => c >= 3).sort((a, b) => b[1] - a[1])[0];
    if (topBi && !isSolo) {
      const [phrase, total] = topBi;
      const yC = biYou.get(phrase) || 0;
      const pC = total - yC;
      if (yC !== pC) {
        const who = yC > pC ? youName : partnerName;
        pushQ({
          id: 'q-inside-phrase',
          prompt: `Who keeps bringing up "${phrase}" the most?`,
          options: [youName, partnerName],
          answer: who,
          fact: `"${phrase}" popped up ${total} times (${youName}: ${yC}, ${partnerName}: ${pC}).`,
        });
      }
    }
  }

  // 5. Who laughs / drops banter more?
  if (!isSolo && youLaughs !== partnerLaughs && (youLaughs + partnerLaughs) >= 4) {
    const champ = youLaughs > partnerLaughs ? youName : partnerName;
    pushQ({
      id: 'q-laugh-champ',
      prompt: `Who laughs harder in this chat (haha, lmao, 😂)?`,
      options: [youName, partnerName],
      answer: champ,
      fact: `${youName}: ${youLaughs} laugh cues vs ${partnerName}: ${partnerLaughs}.`,
    });
  }

  // 6. Mode-aware care / money / late-night dynamic champion
  if (!isSolo) {
    if (mode === 'family' && youCare !== partnerCare && (youCare + partnerCare) >= 3) {
      const champ = youCare > partnerCare ? youName : partnerName;
      pushQ({
        id: 'q-care-champ',
        prompt: `Who checks in on food, sleep, or health more?`,
        options: [youName, partnerName],
        answer: champ,
        fact: `${youName} had ${youCare} care check-ins vs ${partnerName}'s ${partnerCare}.`,
      });
    } else if (youMoney !== partnerMoney && (youMoney + partnerMoney) >= 3) {
      const champ = youMoney > partnerMoney ? youName : partnerName;
      pushQ({
        id: 'q-money-champ',
        prompt: `Who brings up UPI, bills, or money more often?`,
        options: [youName, partnerName],
        answer: champ,
        fact: `${youName}: ${youMoney} money/UPI mentions vs ${partnerName}: ${partnerMoney}.`,
      });
    } else if (youLate !== partnerLate && (youLate + partnerLate) >= 6) {
      const owl = youLate > partnerLate ? youName : partnerName;
      pushQ({
        id: 'q-night-owl',
        prompt: `Who is the real night owl (texting after midnight)?`,
        options: [youName, partnerName],
        answer: owl,
        fact: `${owl} sent ${Math.max(youLate, partnerLate)} after-midnight texts vs ${Math.min(youLate, partnerLate)}.`,
      });
    }
  }

  // 7. Faster replier showdown (per-sender real reply gaps)
  if (!isSolo && youReplyGaps.length >= 4 && partnerReplyGaps.length >= 4) {
    const yMed = median(youReplyGaps);
    const pMed = median(partnerReplyGaps);
    if (Math.abs(yMed - pMed) >= 2) {
      const faster = yMed < pMed ? youName : partnerName;
      pushQ({
        id: 'q-faster-reply',
        prompt: `Who usually replies faster when the other person texts?`,
        options: [youName, partnerName],
        answer: faster,
        fact: `${youName} median reply: ${yMed}m vs ${partnerName}: ${pMed}m.`,
      });
    }
  }

  // 8. 20 Questions / Curiosity Award
  if (!isSolo && typeof stats.youQuestionPct === 'number' && typeof stats.partnerQuestionPct === 'number' && Math.abs(stats.youQuestionPct - stats.partnerQuestionPct) >= 6) {
    const asker = stats.youQuestionPct > stats.partnerQuestionPct ? youName : partnerName;
    pushQ({
      id: 'q-asker',
      prompt: `Who has the higher share of questions (20 Questions)?`,
      options: [youName, partnerName],
      answer: asker,
      fact: `${stats.youQuestionPct}% of ${youName}'s texts were questions vs ${stats.partnerQuestionPct}% of ${partnerName}'s.`,
    });
  }

  // 9. Top emoji showdown
  const emojiTotals = new Map();
  for (const row of [...(story?.top_emojis_you || []), ...(story?.top_emojis_partner || [])]) {
    if (!row?.e || !row?.c) continue;
    emojiTotals.set(row.e, (emojiTotals.get(row.e) || 0) + row.c);
  }
  const rankedEmojis = [...emojiTotals.entries()].sort((a, b) => b[1] - a[1]);
  if (rankedEmojis.length >= 2 && rankedEmojis[0][1] > rankedEmojis[1][1]) {
    const top4 = rankedEmojis.slice(0, 4).map(([e]) => e);
    pushQ({
      id: 'q-emoji',
      prompt: isSolo ? `Which emoji did you drop the most?` : `Which emoji basically defines this chat?`,
      options: top4,
      answer: rankedEmojis[0][0],
      fact: `${rankedEmojis[0][0]} appeared ${rankedEmojis[0][1]} times (runner-up: ${rankedEmojis[1][0]} with ${rankedEmojis[1][1]}).`,
    });
  }

  // 10. Who starts convos after a quiet gap?
  if (!isSolo && typeof stats.youInitPct === 'number' && Math.abs(stats.youInitPct - 50) >= 4) {
    const starter = stats.youInitPct > 50 ? youName : partnerName;
    pushQ({
      id: 'q-starter',
      prompt: `After a quiet gap, who usually texts first?`,
      options: [youName, partnerName],
      answer: starter,
      fact: `${youName} started ${stats.youInitPct}% of new conversations vs ${partnerName}'s ${100 - stats.youInitPct}%.`,
    });
  }

  // 11. Bigger double-texter (when not redundant with longest streak)
  if (!isSolo && youBursts !== partnerBursts && (youBursts >= 2 || partnerBursts >= 2)) {
    const champ = youBursts > partnerBursts ? youName : partnerName;
    pushQ({
      id: 'q-double-text',
      prompt: `Who double-texts (2+ messages in a row) more often?`,
      options: [youName, partnerName],
      answer: champ,
      fact: `${youName} had ${youBursts} back-to-back runs (longest: ${youMaxRun}) vs ${partnerName}'s ${partnerBursts} (longest: ${partnerMaxRun}).`,
    });
  }

  // 12. Longer messages
  const charDiff = Math.abs((stats.youAvgChars || 0) - (stats.partnerAvgChars || 0));
  if (!isSolo && charDiff >= 3) {
    const longer = (stats.youAvgChars || 0) > (stats.partnerAvgChars || 0) ? youName : partnerName;
    pushQ({
      id: 'q-longer',
      prompt: `Who writes longer messages on average?`,
      options: [youName, partnerName],
      answer: longer,
      fact: `${youName} averages ${stats.youAvgChars ?? 0} letters/msg vs ${partnerName}'s ${stats.partnerAvgChars ?? 0} letters/msg.`,
    });
  }

  // 13. True peak chat hour
  const peakInfo = story?.archivePeak;
  const hourly = Array.isArray(story?.hourly) ? story.hourly : [];
  if (peakInfo && (peakInfo.tiedCount || 1) === 1 && (peakInfo.count || 0) > 0) {
    const peakH = peakInfo.hour ?? Number(String(peakInfo.label || '00:00').slice(0, 2));
    const shifts = [3, 7, 13, 17, 10, 5];
    const distractors = [];
    for (const sh of shifts) {
      if (distractors.length >= 3) break;
      const h = (peakH + sh) % 24;
      if ((hourly[h]?.total || 0) >= peakInfo.count) continue;
      const lbl = fmtHour(h);
      if (!distractors.includes(lbl) && lbl !== fmtHour(peakH)) distractors.push(lbl);
    }
    if (distractors.length >= 2) {
      pushQ({
        id: 'q-peak-hour',
        prompt: isSolo ? `What time of day do you write the most notes?` : `When do you two actually peak in this chat?`,
        options: [fmtHour(peakH), ...distractors],
        answer: fmtHour(peakH),
        fact: `${fmtHour(peakH)} led the whole chat with ${peakInfo.count} messages.`,
      });
    }
  }

  // 14. Late-night share
  if (totalAll >= 10) {
    const pctAns = `${latePct}%`;
    const candidates = latePct <= 10
      ? [latePct + 14, latePct + 29, latePct + 45]
      : latePct >= 80
        ? [latePct - 18, latePct - 35, latePct - 52]
        : [Math.max(0, latePct - 15), Math.min(99, latePct + 16), latePct >= 45 ? Math.max(0, latePct - 32) : Math.min(99, latePct + 33)];
    const pctOpts = uniqOpts([pctAns, ...candidates.map((v) => `${Math.max(0, Math.min(99, v))}%`)], 4);
    pushQ({
      id: 'q-late-night',
      prompt: `Roughly what share of messages happened after midnight (12–5 AM)?`,
      options: pctOpts,
      answer: pctAns,
      keepOrder: false,
      fact: `${lateCount.toLocaleString()} of ${totalAll.toLocaleString()} messages (${latePct}%) were sent between midnight and 5 AM.`,
    });
  }

  // 15. Special-moment day only (when ONE standout day truly exploded — framed by its vibe/topic, NOT bare date!)
  const avgVol = totalAll / Math.max(1, safeDays.length);
  if (busiest && byVol.length >= 3 && (busiest.total || 0) >= Math.max(12, avgVol * 1.9)) {
    const eventLabel = (d) => `${d.tone_tag || 'Casual day'} (${d.date})`;
    const others = byVol.slice(1).filter((d) => d.date !== busiest.date).slice(0, 3);
    const ansLabel = eventLabel(busiest);
    pushQ({
      id: 'q-busiest',
      prompt: `Which standout moment exploded into your biggest day (${busiest.total} texts)?`,
      options: [ansLabel, ...others.map(eventLabel)],
      answer: ansLabel,
      fact: `${busiest.date} spiked to ${busiest.total} messages — ${(busiest.total / Math.max(1, avgVol)).toFixed(1)}× your usual day.`,
    });
  }

  if (isSolo && safeDays.length >= 1) {
    const dCount = safeDays.length;
    const dAns = `${dCount} ${dCount === 1 ? 'day' : 'days'}`;
    const dOpts = [dAns, `${dCount + 3} days`, `${Math.max(1, dCount + (dCount > 3 ? -2 : 6))} days`, `${dCount + 8} days`];
    pushQ({
      id: 'q-active-days',
      prompt: `How many active days are in this notebook?`,
      options: dOpts,
      answer: dAns,
      fact: `${dCount} active ${dCount === 1 ? 'day' : 'days'} logged (${totalAll} total entries).`,
    });
  }

  return {
    mode,
    questions: questions.slice(0, 10),
    reflectionPrompt: isSolo
      ? 'Pick one pattern from your own notes that surprised you — what were you dealing with on your busiest day?'
      : `Share your quiz answers with ${partnerName} to compare what each of you noticed vs what the numbers show.`,
  };
}

export function classifyDayPsych(dayMsgs, youName, partnerName, latePct, hasShift, mode, metaHints = {}) {
  const total = dayMsgs.length;
  const blameRe = /\b(?:you\s+always|you\s+never|your\s+fault|why\s+do\s+u|why\s+do\s+you)\b/i;
  let burstsYou = 0;
  let burstsPartner = 0;
  let dryReplies = 0;
  let run = 1;
  for (let i = 1; i < total; i++) {
    if (dayMsgs[i].sender === dayMsgs[i - 1].sender) {
      run++;
      if (run === 3) {
        if (dayMsgs[i].sender === youName) burstsYou++;
        else burstsPartner++;
      }
    } else {
      run = 1;
      if (DRY_RE.test(dayMsgs[i].text.trim())) dryReplies++;
    }
  }
  const hasBlame = dayMsgs.some((m) => blameRe.test(m.text) && !PLAYFUL_RE.test(m.text));
  const hasRepair = dayMsgs.some((m) => REPAIR_RE.test(m.text));
  const topKey = metaHints.topTopicKey || '';
  const topLabel = metaHints.topTopicLabel || '';
  const medReply = metaHints.medianGapMins;
  const maxBurst = metaHints.maxBurstLen || 0;

  if (mode === 'solo') {
    return {
      concept: latePct >= 35 ? 'Late-night timestamps (12 AM–4:59 AM)' : (topLabel ? `Focus: ${topLabel}` : 'Personal note summary'),
      pattern: latePct >= 35 ? `${latePct}% of entries today were logged between midnight and 4:59 AM.` : 'Single-sender notes and saved references.',
      fix: '',
    };
  }
  if (hasShift || (hasBlame && !hasRepair)) {
    return {
      concept: 'Tone word shift observed',
      pattern: 'Warmer or playful lines earlier were followed by briefer or tenser-worded messages later in the day.',
      fix: '',
    };
  }
  if (hasRepair) {
    return {
      concept: 'Apology or reassurance words appeared',
      pattern: 'Repair-related words (such as "sorry", "my bad", or "maaf") appeared in this thread.',
      fix: '',
    };
  }
  if (topKey === 'money') {
    return {
      concept: 'Practical logistics & money day',
      pattern: 'Most of the exchange centred around UPI, transfers, bills, or amounts rather than emotional chat.',
      fix: '',
    };
  }
  if (topKey === 'scolding') {
    return {
      concept: mode === 'family' ? 'Playful family reminders' : 'Teasing nudge & banter',
      pattern: 'Firm or teasing reminders showed up ("lakshan", "late", "time") — read in context, not as hostility.',
      fix: '',
    };
  }
  if (topKey === 'meals' || topKey === 'health' || topKey === 'travel') {
    return {
      concept: `Care & check-in focus (${topLabel})`,
      pattern: `Messages checked in around ${topLabel.toLowerCase()} — typical everyday looking-out-for-each-other rhythm.`,
      fix: '',
    };
  }
  if (burstsYou >= 2 || burstsPartner >= 2 || dryReplies >= 2) {
    const multiSender = burstsYou >= burstsPartner ? youName : partnerName;
    const otherSender = multiSender === youName ? partnerName : youName;
    return {
      concept: 'Uneven turn lengths observed',
      pattern: `${multiSender} sent several consecutive multi-message turns${maxBurst >= 4 ? ` (up to ${maxBurst} in a row)` : ''} while ${otherSender} had more short replies.`,
      fix: '',
    };
  }
  if (latePct >= 35 && total >= 8) {
    return {
      concept: 'Late-night clock cluster (12 AM–4:59 AM)',
      pattern: `${latePct}% of today’s messages carried timestamps between midnight and 4:59 AM.`,
      fix: '',
    };
  }
  if (medReply !== null && medReply !== undefined && medReply <= 3 && total >= 8) {
    return {
      concept: 'Live ping-pong pacing',
      pattern: `Replies landed quickly (median ~${medReply}m gap), keeping the conversation active in real time.`,
      fix: '',
    };
  }
  return {
    concept: topLabel ? `Steady exchange (${topLabel})` : 'Balanced everyday exchange',
    pattern: medReply !== null && medReply !== undefined
      ? `Messages alternated steadily with a median gap of ~${medReply}m between turns.`
      : 'Messages alternated steadily with few brief one-word cutoffs.',
    fix: '',
  };
}

export { PLAYFUL_RE, REPAIR_RE, HEDGE_RE };
