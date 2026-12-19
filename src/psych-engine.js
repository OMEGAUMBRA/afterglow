// Observable conversation metrics & transparent pattern lenses.
// All metrics are descriptive text heuristics (no clinical diagnoses, intent claims, or prescriptions).

const DRY_RE = /^(?:ok|k|kk|hmm+|hm|nice|cool|fine|sure|idk|whatever|alright|ya|yeah|oh|lol|haan|ha|acha|accha|thik|theek)\.?$/i;
const PLAYFUL_RE = /\b(?:haha+|lmao+|lol+|bro|dummy|fr+|peak|pagal|kutta|kamina|ullu|gadha|abe|oye|bakwas)\b|[😂😭💀😋]/i;
const REPAIR_RE = /\b(?:sorry|my\s+bad|apolog|didnt\s+mean|didn't\s+mean|forgive|patient|i\s+hear\s+you|thank\s+u\s+for|maaf|galti|bura\s+mat|samajh\s+gaya|samajh\s+gayi)\b/i;
const HEDGE_RE = /\b(?:maybe|sort\s+of|kind\s+of|probably|i\s+guess|perhaps|shayad|pta\s+nhi|pata\s+nahi|dekhte)\b/i;
const HINGLISH_RE = /\b(?:kya|kyu|kyun|nahi|nhi|thik|theek|acha|accha|yaar|bhai|bas|chal|kar|raha|rahi|haan|haa|bol|sun|pyaar|yaad|maaf|gussa|naraz|pagal|abe|oye|kaisa|kaisi|kaise|matlab|samajh|bata|dekh|chhod)\b/i;
const WE_RE = /\b(?:we|us|our|ours|let's|lets)\b/gi;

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

export function detectChatMode(messages, youName, partnerName) {
  if (!messages?.length) return 'friends';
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

  if (partnerCount === 0 || youShare >= 0.88 || youShare <= 0.12) return 'solo';
  if (linkRate >= 0.25 && altRate < 0.2) return 'solo';

  const loveRe = /\b(?:love\s+(?:you|u)|ily+|miss\s+(?:you|u)|baby|cute|cutest|trust|hug|kiss|sweet|adore|proud\s+of|good\s*night|goodnight)\b|[❤️💕🥹🫶]/i;
  const loveHits = messages.filter((m) => loveRe.test(m.text)).length;
  if (loveHits >= Math.max(2, Math.floor(messages.length * 0.015))) return 'romantic';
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
          concept: `Word cluster on lower-activity days: "${t.word}"`,
          source: 'Text Frequency Note (Topic Association)',
          kind: 'flood',
          signal: `${inLow} of ${t.count} mentions of "${t.word}" appeared on days scoring below 5.5`,
          evidenceDates: lowDays.filter((d) => d.moments.some((m) => re.test(m)) || d.topics.includes(t.word)).slice(0, 3).map((d) => d.date),
          meaning: `Messages mentioning "${t.word}" clustered more often on shorter or tense-worded days. This is a word association only and may simply reflect practical events or inside jokes.`,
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
      insufficientReason: `This archive spans ${days.length} active day(s) and ${messages.length.toLocaleString()} text messages. Pattern lenses require at least 7 active days and 150 messages so short bursts aren't mistaken for long-term habits.`,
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

  // 1. Reply length & question balance (purely factual comparison)
  cards.push({
    id: 'length-questions',
    concept: 'Message Length & Question Counts',
    source: 'Observed Text Statistics',
    kind: 'bids',
    signal: `${youName}: avg ${stats.youAvgChars} chars (${stats.youQuestionPct}% questions) · ${partnerName}: avg ${stats.partnerAvgChars} chars (${stats.partnerQuestionPct}% questions)`,
    evidenceDates: days.slice().sort((a, b) => b.total - a.total).slice(0, 3).map((d) => d.date),
    meaning: Math.abs(stats.youAvgChars - stats.partnerAvgChars) >= 18
      ? `Messages differ in average length by ~${Math.abs(stats.youAvgChars - stats.partnerAvgChars)} characters. Shorter texts often reflect busy typing rather than disinterest.`
      : `Both speakers keep similar average message lengths and question rates across text messages.`,
    fix: 'Note: Text averages exclude voice notes, images, and offline conversations.',
  });

  // 2. Brief replies after questions or long messages
  if (stats.promptsChecked >= 10) {
    const briefPct = Math.round((stats.briefRepliesAfterPrompt / stats.promptsChecked) * 100);
    cards.push({
      id: 'brief-replies',
      concept: 'Short Replies After Questions or Longer Texts',
      source: 'Turn-by-Turn Cadence',
      kind: 'bids',
      signal: `${stats.briefRepliesAfterPrompt} of ${stats.promptsChecked} prompts/long messages (${briefPct}%) followed by a 1-word or <=6-char reply`,
      evidenceDates: days.slice().sort((a, b) => b.total - a.total).slice(0, 3).map((d) => d.date),
      meaning: briefPct >= 25
        ? `Roughly ${briefPct}% of longer messages or questions received brief replies (like "ok", "hmm", or <=6 chars). Quick replies can happen while multitasking.`
        : `Most questions and longer notes (${100 - briefPct}%) were met with fuller multi-word responses.`,
      fix: '',
    });
  }

  // 3. Consecutive messages & turn pacing
  cards.push({
    id: 'turn-pacing',
    concept: 'Consecutive Messages & Reply Spacing',
    source: 'Turn Alternation Count',
    kind: 'pacing',
    signal: `${youName}: ${stats.youMsgsPerTurn} msgs/turn · ${partnerName}: ${stats.partnerMsgsPerTurn} msgs/turn · median reply gap ${stats.medianReplyMins}m`,
    evidenceDates: days.slice().sort((a, b) => b.total - a.total).slice(0, 2).map((d) => d.date),
    meaning: Math.abs(stats.youMsgsPerTurn - stats.partnerMsgsPerTurn) >= 0.7
      ? `One side tends to break thoughts into several short messages in a row while the other replies in fewer, single blocks.`
      : `Turn sizes and median reply times (${stats.medianReplyMins} minutes within same-day exchanges) stay relatively symmetrical.`,
    fix: '',
  });

  // 4. Apology / friction word counts (ONLY emitted if there are actual occurrences!)
  const repairDays = days.filter((d) => d.moments?.some((m) => REPAIR_RE.test(m)) || d.topics?.includes('repair'));
  const lowDays = days.filter((d) => d.score < 5.5 || d.topics?.includes('hurt'));
  if (repairDays.length >= 2 || lowDays.length >= 2) {
    const evidence = [...repairDays.slice(0, 2), ...lowDays.slice(0, 2)].map((d) => d.date).filter((v, i, a) => a.indexOf(v) === i).slice(0, 3);
    cards.push({
      id: 'apology-friction',
      concept: 'Apology & Friction Word Occurrences',
      source: 'Keyword Match Count (English & Hinglish)',
      kind: 'repair',
      signal: `${repairDays.length} day(s) with apology/reassurance words · ${lowDays.length} lower-scoring day(s)`,
      evidenceDates: evidence,
      meaning: `Counts days where apology words ("sorry", "maaf", "my bad") or tension keywords appeared. Text keywords can miss sarcasm or private context.`,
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
      concept: 'Late-Night Hours & Day-to-Day Variation',
      source: 'Clock Timestamp Summary',
      kind: 'flood',
      signal: `${totalLate.toLocaleString()} msgs (${lateAvg}%) between 12 AM–4:59 AM · ${swings} sharp day-to-day index swings`,
      evidenceDates: swingDates.length ? swingDates : days.slice().sort((a, b) => (b.rhythm?.late_pct || 0) - (a.rhythm?.late_pct || 0)).slice(0, 3).map((d) => d.date),
      meaning: `${lateAvg}% of messages carried local timestamps between 00:00 and 04:59${swings ? `, alongside ${swings} day-to-day index jumps >= 2.2 pts` : ''}. Export timestamps reflect device clock settings and schedules.`,
      fix: '',
    });
  }

  const discovered = discoverNewPatterns(days, messages, topTopics, phraseOverrides);
  const verdict = buildVerdict(days, messages, stats, youName, partnerName, mode, totalLate, lateAvg);
  return { mode, stats, insufficientData: false, insufficientReason: '', cards, discovered, verdict };
}

export function buildVerdict(days = [], messages = [], stats = {}, youName = 'You', partnerName = 'Partner', mode = 'friends', totalLate = 0, lateAvg = 0) {
  const totalMsgs = messages.length || days.reduce((s, d) => s + (d.total || 0), 0);
  if (mode === 'solo') {
    return {
      id: 'solo-vault',
      title: 'Main Character Notes',
      themeId: 'verdict-dads',
      themeLabel: 'Blueprint Slate',
      tagline: 'Just you, links, reminders, and late-night thoughts in one private feed.',
      traits: [`${days.length} active day(s)`, `${totalMsgs} entries logged`],
      evidence: days.slice(0, 3).map((d) => ({ date: d.date, quote: d.moments?.[0] || d.reading || d.tone_tag })),
      caveat: 'Playful reading based on your export — solo archive.',
    };
  }

  const textMsgs = messages.filter((m) => !m.isMediaOnly && (m.text || '').trim());
  const affectionHits = textMsgs.filter((m) => /\b(?:love u|love you|ily|miss u|miss you|promise|pookie|baby|jaan)\b/i.test(m.text)).length;
  const banterHits = textMsgs.filter((m) => PLAYFUL_RE.test(m.text)).length;
  const youTotal = days.reduce((s, d) => s + (d.you || 0), 0);
  const partnerTotal = days.reduce((s, d) => s + (d.partner || 0), 0);
  const youShare = Math.round((youTotal / Math.max(1, youTotal + partnerTotal)) * 100);
  const charGap = Math.abs((stats.youAvgChars || 0) - (stats.partnerAvgChars || 0));
  const qGap = Math.abs((stats.youQuestionPct || 0) - (stats.partnerQuestionPct || 0));
  const burstsTotal = (stats.bursts?.you || 0) + (stats.bursts?.partner || 0);

  let pick;
  if (affectionHits >= 8 && (stats.medianReplyMins || 99) <= 20) {
    pick = {
      id: 'should-get-married',
      title: 'Just Get Married Already',
      themeId: 'verdict-romance',
      themeLabel: 'Velvet Rose',
      tagline: 'Fast replies, recurring affection cues, and zero chill about checking in.',
    };
  } else if (lateAvg >= 20 && totalLate >= 25) {
    pick = {
      id: 'night-owls',
      title: '3 AM Overthinkers',
      themeId: 'verdict-owls',
      themeLabel: 'Midnight Streetlamp',
      tagline: `${lateAvg}% of your messages landed between midnight and 4:59 AM — your real chat starts when everyone else sleeps.`,
    };
  } else if (charGap >= 14 || qGap >= 12) {
    const lead = (stats.youAvgChars || 0) >= (stats.partnerAvgChars || 0) ? youName : partnerName;
    pick = {
      id: 'senpai-kohai',
      title: 'Senpai–Kohai Duo',
      themeId: 'verdict-senpai',
      themeLabel: 'Anime Schoolhouse',
      tagline: `${lead} drops full paragraphs and lore while the other reacts with crisp prompts and one-liners.`,
    };
  } else if (days.length >= 10 && Math.abs(youShare - 50) <= 12 && (stats.medianReplyMins || 99) <= 25 && banterHits >= 5) {
    pick = {
      id: 'married-couple',
      title: 'Old Married Couple',
      themeId: 'verdict-married',
      themeLabel: 'Warm Burgundy',
      tagline: 'Balanced split, effortless back-and-forth, and comfortable everyday teasing.',
    };
  } else if (burstsTotal >= 10 || banterHits >= 8) {
    pick = {
      id: 'chaotic-besties',
      title: 'Chaotic Besties',
      themeId: 'verdict-chaotic',
      themeLabel: 'Arcade Mint',
      tagline: 'Multi-text bursts, inside jokes, and zero filter when something happens.',
    };
  } else {
    pick = {
      id: 'divorced-dads',
      title: 'Two Old Divorced Dads',
      themeId: 'verdict-dads',
      themeLabel: 'Western Amber',
      tagline: 'Short, dry, matter-of-fact check-ins — straight to the point without extra fluff.',
    };
  }

  const evidence = [];
  const usedDates = new Set();
  const topDays = days.slice().sort((a, b) => b.total - a.total);
  for (const d of topDays) {
    if (evidence.length >= 3) break;
    if (usedDates.has(d.date)) continue;
    const rawQ = d.moments?.find((m) => !/Shared post\/reel|http/i.test(m)) || d.moments?.[0];
    if (rawQ) {
      usedDates.add(d.date);
      evidence.push({ date: d.date, quote: rawQ });
    }
  }
  if (!evidence.length && days[0]) {
    evidence.push({ date: days[0].date, quote: days[0].reading || `${days[0].total} messages exchanged` });
  }

  return {
    ...pick,
    traits: [
      `${youName} ${youShare}% · ${partnerName} ${100 - youShare}%`,
      `Median reply ${stats.medianReplyMins ?? 0}m`,
      `${lateAvg}% late-night (12–4 AM)`,
    ],
    evidence,
    caveat: days.length < 7
      ? `Short ${days.length}-day sample — playful snapshot only; longer chats sharpen the read.`
      : 'Playful Wrapped-style lens based on your chat timing, wording, and balance — not a diagnosis.',
  };
}

export function buildChatQuiz(days = [], story = {}, stats = {}, youName = 'You', partnerName = 'Partner', mode = 'friends') {
  const busiest = days.slice().sort((a, b) => b.total - a.total)[0];
  const peak = story?.archivePeak?.label || busiest?.rhythm?.peak_hour || '23:00';
  const youTotal = story?.you_total || 0;
  const partnerTotal = story?.partner_total || 0;
  const total = Math.max(1, youTotal + partnerTotal);
  const youPct = Math.round((youTotal / total) * 100);
  const starterLabel = (stats.youInitPct ?? 50) >= 55 ? youName : (stats.youInitPct ?? 50) <= 45 ? partnerName : 'Both equally';
  const topPhrase = (story?.phrases || []).slice().sort((a, b) => b.total - a.total).find((p) => p.total > 0);
  const fmtDate = (d) => d || 'Day 1';

  const questions = [
    {
      id: 'q-busiest',
      prompt: `Which day had the highest message volume (${busiest?.total || 0} msgs)?`,
      options: [...new Set([fmtDate(busiest?.date), fmtDate(days[0]?.date), fmtDate(days[Math.floor(days.length / 2)]?.date)].filter(Boolean))],
      answer: fmtDate(busiest?.date),
      fact: busiest ? `${busiest.date} peaked at ${busiest.total} messages (${busiest.tone_tag}).` : 'Based on message count per day.',
    },
    {
      id: 'q-pace',
      prompt: mode === 'solo'
        ? `What hour of the day do you log the most notes?`
        : `Who usually starts the conversation after a quiet gap?`,
      options: mode === 'solo'
        ? [...new Set([peak, '14:00', '23:00'])]
        : [youName, partnerName, 'Both equally'],
      answer: mode === 'solo' ? peak : starterLabel,
      fact: mode === 'solo'
        ? `Your archive-wide busiest hour is ${peak}.`
        : `${youName} starts ${stats.youInitPct ?? 50}% of conversations; median reply gap is ${stats.medianReplyMins ?? 0}m.`,
    },
    {
      id: 'q-balance',
      prompt: mode === 'solo'
        ? `How many active days are in this export?`
        : `Who sends longer messages on average?`,
      options: mode === 'solo'
        ? [...new Set([`${days.length} days`, `${Math.max(1, days.length - 2)} days`, `${days.length + 3} days`])]
        : [youName, partnerName, 'Roughly even'],
      answer: mode === 'solo'
        ? `${days.length} days`
        : Math.abs((stats.youAvgChars || 0) - (stats.partnerAvgChars || 0)) < 6
          ? 'Roughly even'
          : ((stats.youAvgChars || 0) > (stats.partnerAvgChars || 0) ? youName : partnerName),
      fact: mode === 'solo'
        ? `${days.length} active days logged (${youTotal} entries).`
        : `${youName} averages ${stats.youAvgChars ?? 0} chars (${youPct}% of volume) vs ${partnerName} ${stats.partnerAvgChars ?? 0} chars.`,
    },
    {
      id: 'q-vibe',
      prompt: topPhrase
        ? `Which tracked phrase showed up most (${topPhrase.total} times)?`
        : `What percentage of messages landed between 12 AM and 4:59 AM?`,
      options: topPhrase
        ? [...new Set([topPhrase.label, 'sorry', 'miss you', 'promise'])].slice(0, 3)
        : ['Under 10%', '10%–25%', 'Over 25%'],
      answer: topPhrase
        ? topPhrase.label
        : (() => {
            const late = Math.round((days.reduce((s, d) => s + (d.rhythm?.late_count || 0), 0) / total) * 100);
            return late < 10 ? 'Under 10%' : late <= 25 ? '10%–25%' : 'Over 25%';
          })(),
      fact: topPhrase
        ? `"${topPhrase.label}" appeared ${topPhrase.total} times (${youName} ${topPhrase.you}, ${partnerName} ${topPhrase.partner}).`
        : `Archive peak hour overall is ${peak}.`,
    },
  ];

  return {
    mode,
    questions,
    reflectionPrompt: mode === 'solo'
      ? 'Pick one pattern from your own notes that surprised you — what were you dealing with on your busiest day?'
      : `Share your quiz answers with ${partnerName} to compare what each of you noticed vs what the numbers show.`,
  };
}

export function classifyDayPsych(dayMsgs, youName, partnerName, latePct, hasShift, mode) {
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

  if (mode === 'solo') {
    return {
      concept: latePct >= 35 ? 'Late-night timestamps (12 AM–4:59 AM)' : 'Personal note summary',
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
  if (burstsYou >= 2 || burstsPartner >= 2 || dryReplies >= 2) {
    const multiSender = burstsYou >= burstsPartner ? youName : partnerName;
    const otherSender = multiSender === youName ? partnerName : youName;
    return {
      concept: 'Uneven turn lengths observed',
      pattern: `${multiSender} sent several consecutive multi-message turns while ${otherSender} had more short/single replies.`,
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
  return {
    concept: 'Balanced everyday exchange',
    pattern: 'Messages alternated steadily with few brief one-word cutoffs.',
    fix: '',
  };
}

export { PLAYFUL_RE, REPAIR_RE, HEDGE_RE };
