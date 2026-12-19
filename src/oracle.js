// Deterministic archive search + narrative local intelligence + live RAG Oracle with [[YYYY-MM-DD]] citations.
import { runPrompt } from './ai-engine.js?v=29';
import { buildArchivePsychology } from './psych-engine.js?v=35';

const MONTHS = { jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06', jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12' };
const STOPWORDS = new Set([
  'what', 'when', 'where', 'which', 'who', 'whom', 'whose', 'why', 'how', 'that', 'this', 'these', 'those',
  'there', 'about', 'with', 'from', 'into', 'between', 'happened', 'during', 'tell', 'show', 'give', 'find',
  'check', 'many', 'much', 'more', 'most', 'often', 'usually', 'ever', 'did', 'does', 'were', 'was', 'are',
  'the', 'and', 'for', 'our', 'you', 'your', 'they', 'them', 'have', 'has', 'had', 'see', 'can', 'could',
  'would', 'should', 'explain', 'pattern', 'patterns', 'psychology', 'really', 'actually', 'chat', 'archive',
]);

export function parseQueryDate(q, defaultYear = '2026') {
  const iso = /\b(20\d{2}-\d{2}-\d{2})\b/.exec(q);
  if (iso) return iso[1];
  const m1 = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})(?:\s*,?\s*(20\d{2}))?\b/i.exec(q);
  if (m1) return `${m1[3] || defaultYear}-${MONTHS[m1[1].toLowerCase()]}-${String(m1[2]).padStart(2, '0')}`;
  const m2 = /\b(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?:\s*,?\s*(20\d{2}))?\b/i.exec(q);
  if (m2) return `${m2[3] || defaultYear}-${MONTHS[m2[2].toLowerCase()]}-${String(m2[1]).padStart(2, '0')}`;
  return null;
}

export function searchRawMessages(q, messages, limit = 12) {
  if (!messages?.length) return { terms: [], totalHits: 0, hits: [] };
  const quoted = /"([^"]+)"|'([^']+)'/.exec(q);
  const terms = quoted
    ? [(quoted[1] || quoted[2]).toLowerCase()]
    : q.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((t) => t.length > 2 && !STOPWORDS.has(t));
  if (!terms.length) return { terms: [], totalHits: 0, hits: [] };

  const hits = [];
  for (let i = 0; i < messages.length; i++) {
    const m = messages[i];
    const low = m.text.toLowerCase();
    let score = 0;
    for (const t of terms) {
      if (low.includes(t)) score += t.length > 4 ? 2 : 1;
    }
    if (score > 0) hits.push({ idx: i, m, score });
  }
  hits.sort((a, b) => b.score - a.score || b.m.text.length - a.m.text.length);
  return { terms, totalHits: hits.length, hits: hits.slice(0, limit) };
}

export function searchArchiveDays(q, days, limit = 5) {
  if (!days?.length) return [];
  const defaultYear = days[0].date.slice(0, 4);
  const exactDate = parseQueryDate(q, defaultYear);
  if (exactDate) {
    const match = days.find((d) => d.date === exactDate);
    if (match) return [match];
  }

  const terms = q.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((t) => t.length > 2 && !STOPWORDS.has(t));
  if (!terms.length) return days.slice().sort((a, b) => b.total - a.total).slice(0, limit);

  const scored = days.map((d) => {
    const hay = `${d.tone_tag} ${d.reading} ${d.you_text} ${d.partner_text} ${d.topics.join(' ')} ${d.moments.join(' ')}`.toLowerCase();
    let score = 0;
    for (const t of terms) {
      if (hay.includes(t)) score += 2;
      if (d.moments.some((m) => m.toLowerCase().includes(t))) score += 2;
    }
    return { d, score };
  }).filter((x) => x.score > 0);

  scored.sort((a, b) => b.score - a.score || b.d.total - a.d.total);
  return (scored.length ? scored.map((x) => x.d) : days.slice().sort((a, b) => b.total - a.total)).slice(0, limit);
}

function ensurePsychology(skeleton, messages) {
  if ((skeleton.psychology?.length || skeleton.insufficientData !== undefined) && skeleton.psychStats) return skeleton;
  const { youName, partnerName, mode } = skeleton.meta;
  const psychResult = buildArchivePsychology(skeleton.days || [], messages || [], youName, partnerName, mode || 'friends', []);
  return {
    ...skeleton,
    psychStats: skeleton.psychStats || psychResult.stats,
    insufficientData: skeleton.insufficientData ?? psychResult.insufficientData,
    insufficientReason: skeleton.insufficientReason ?? psychResult.insufficientReason,
    psychology: skeleton.psychology?.length ? skeleton.psychology : psychResult.cards,
    discoveredPatterns: skeleton.discoveredPatterns?.length ? skeleton.discoveredPatterns : psychResult.discovered,
  };
}

function voiceIntro(persona, oracleLine, analystLine, friendLine) {
  if (persona === 'analyst') return analystLine;
  if (persona === 'friend') return friendLine;
  return oracleLine;
}

function formatDayNarrative(d, skeleton, persona, prefix = '') {
  const { youName, partnerName } = skeleton.meta;
  const pct = d.total ? Math.round((d.you / d.total) * 100) : 50;
  const moments = (d.moments || []).slice(0, 3);
  const opener = prefix || voiceIntro(
    persona,
    `Here is what stood out on [[${d.date}]] — ${d.tone_tag} (${d.score}/10).`,
    `[[${d.date}]] logged ${d.total.toLocaleString()} messages (${youName} ${pct}%, ${partnerName} ${100 - pct}%), peaking at ${d.rhythm.peak_hour} with ${d.rhythm.late_pct}% late-night volume.`,
    `Looking closely at [[${d.date}]]: the vibe ran ${d.tone_tag.toLowerCase()} (${d.score}/10).`,
  );
  const body = [
    opener,
    d.reading,
    moments.length ? `Notable moments:\n${moments.map((m) => `• ${m}`).join('\n')}` : '',
    d.psych?.pattern ? `Pattern note: ${d.psych.pattern}` : '',
  ];
  return body.filter(Boolean).join('\n\n');
}

function formatPsychNarrative(skeleton, persona) {
  const { youName, partnerName, dayCount } = skeleton.meta;
  const stats = skeleton.psychStats || {};
  const cards = (skeleton.psychology || []).slice(0, 4);
  const discovered = (skeleton.discoveredPatterns || []).slice(0, 2);

  if (skeleton.insufficientData || !cards.length) {
    return [
      voiceIntro(
        persona,
        skeleton.insufficientReason || `Not enough data across ${dayCount} day(s) to summarize multi-week patterns.`,
        `Insufficient sample (${dayCount} days). Observable message stats only — no pattern summary computed.`,
        `There isn't enough history here yet (${dayCount} day(s)) to draw real pattern conclusions without guessing.`,
      ),
      `Observed counts so far: ${youName} averages ${stats.youAvgChars ?? 0} chars/msg (${stats.youQuestionPct ?? 0}% questions), ${partnerName} averages ${stats.partnerAvgChars ?? 0} chars/msg (${stats.partnerQuestionPct ?? 0}% questions), with a median reply gap of ${stats.medianReplyMins ?? 0} min. Note: text counts miss tone, sarcasm, voice notes, and offline context.`,
    ].join('\n\n');
  }

  const opener = voiceIntro(
    persona,
    `Across ${dayCount} days between ${youName} and ${partnerName}, here are the measurable communication habits observed in the exported text (as optional lenses, not diagnoses):`,
    `Timing & text metrics across ${dayCount} days: avg length ${stats.youAvgChars ?? 0}/${stats.partnerAvgChars ?? 0} chars (${youName}/${partnerName}), median reply ${stats.medianReplyMins ?? 0} min, conversation starts ${stats.youInitPct ?? 50}% ${youName}.`,
    `Zooming out across ${dayCount} days, here's what stands out in the message timing and word patterns:`,
  );

  const sections = cards.map((c) => {
    const cites = (c.evidenceDates || []).slice(0, 2).map((d) => `[[${d}]]`).join(', ');
    const citeNote = cites ? ` (seen on ${cites})` : '';
    return `**${c.concept}**${citeNote}\n${c.signal}. ${c.meaning}`;
  });

  if (discovered.length) {
    sections.push(...discovered.map((c) => {
      const cites = (c.evidenceDates || []).slice(0, 2).map((d) => `[[${d}]]`).join(', ');
      return `**${c.concept}**${cites ? ` (${cites})` : ''}\n${c.signal}. ${c.meaning}`;
    }));
  }

  sections.push('Note: Text metrics only track what was written; sarcasm, cultural context, media, and in-person life are outside the export.');

  return [opener, ...sections].join('\n\n');
}

function formatSuperlativeNarrative(kind, days, skeleton, persona) {
  const sorted = days.slice().sort((a, b) => {
    if (kind === 'busiest') return b.total - a.total;
    if (kind === 'best') return b.score - a.score || b.total - a.total;
    if (kind === 'late') return b.rhythm.late_pct - a.rhythm.late_pct || b.total - a.total;
    return a.score - b.score || a.total - b.total;
  });
  const top = sorted[0];
  if (!top) return 'No days available in this archive yet.';

  const leadMap = {
    busiest: voiceIntro(
      persona,
      `Your heaviest conversation day was [[${top.date}]] with ${top.total.toLocaleString()} messages (${skeleton.meta.youName} ${top.you}, ${skeleton.meta.partnerName} ${top.partner}).`,
      `Volume peaked on [[${top.date}]] (${top.total.toLocaleString()} msgs, ${top.you}/${top.partner} split, score ${top.score}/10).`,
      `[[${top.date}]] was easily the loudest day in the chat — ${top.total.toLocaleString()} messages flying back and forth.`,
    ),
    best: voiceIntro(
      persona,
      `The warmest stretch peaked on [[${top.date}]] (${top.score}/10 — ${top.tone_tag}).`,
      `Highest composite warmth & engagement occurred on [[${top.date}]] (${top.score}/10 across ${top.total} msgs).`,
      `If you want to know when things felt easiest and closest, look at [[${top.date}]] (${top.score}/10).`,
    ),
    worst: voiceIntro(
      persona,
      `The roughest or quietest dip landed on [[${top.date}]] (${top.score}/10 across ${top.total} msgs — ${top.tone_tag}).`,
      `Lowest engagement/warmth index fell on [[${top.date}]] (${top.score}/10, ${top.total} msgs).`,
      `The driest, heaviest day to sit through was [[${top.date}]] (${top.score}/10).`,
    ),
    late: voiceIntro(
      persona,
      `Late-night hours (12 AM–4 AM) hit hardest on [[${top.date}]] (${top.rhythm.late_pct}% of ${top.total} msgs).`,
      `Peak circadian drift occurred on [[${top.date}]]: ${top.rhythm.late_pct}% between 00:00 and 04:59.`,
      `You two were wide awake when you shouldn't have been on [[${top.date}]] (${top.rhythm.late_pct}% after midnight).`,
    ),
  };

  const runners = sorted.slice(1, 3).map((d) => `• [[${d.date}]] — ${d.total} msgs · ${d.score}/10 (${d.tone_tag})`).join('\n');
  const quote = top.moments?.[0] ? `Standout line from that day:\n• ${top.moments[0]}` : '';
  return [leadMap[kind], top.reading, quote, runners ? `Close runner-ups:\n${runners}` : ''].filter(Boolean).join('\n\n');
}

function summarizePeriod(daysSlice, label, youName, partnerName) {
  if (!daysSlice.length) return null;
  const totalMsgs = daysSlice.reduce((s, d) => s + d.total, 0);
  const avgMsgs = Math.round(totalMsgs / daysSlice.length);
  const avgScore = Number((daysSlice.reduce((s, d) => s + d.score, 0) / daysSlice.length).toFixed(1));
  const avgLate = Math.round(daysSlice.reduce((s, d) => s + (d.rhythm?.late_pct || 0), 0) / daysSlice.length);
  const youCount = daysSlice.reduce((s, d) => s + d.you, 0);
  const youPct = Math.round((youCount / Math.max(1, totalMsgs)) * 100);
  const peak = daysSlice.slice().sort((a, b) => b.score - a.score || b.total - a.total)[0];
  const low = daysSlice.slice().sort((a, b) => a.score - b.score || a.total - b.total)[0];
  return { label, days: daysSlice, dayCount: daysSlice.length, totalMsgs, avgMsgs, avgScore, avgLate, youPct, peak, low };
}

function buildComparisonContext(query, skeleton) {
  const days = skeleton.days || [];
  const q = query.toLowerCase();
  const monthMatches = [...q.matchAll(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/gi)]
    .map((m) => MONTHS[m[1].toLowerCase().slice(0, 3)])
    .filter((v, i, arr) => v && arr.indexOf(v) === i);

  const isTrendQuery = monthMatches.length >= 2 || /\b(change|changed|shift|colder|warmer|distant|pulling away|drift|compare|between|vs|versus|over time|trend|before vs after|early vs late)\b/i.test(q);
  if (!isTrendQuery) return null;

  if (days.length < 4) {
    return { insufficient: true, count: days.length };
  }

  let periodA = null;
  let periodB = null;
  if (monthMatches.length >= 2) {
    const mA = monthMatches[0];
    const mB = monthMatches[1];
    const daysA = days.filter((d) => d.date.slice(5, 7) === mA);
    const daysB = days.filter((d) => d.date.slice(5, 7) === mB);
    if (daysA.length && daysB.length) {
      const labelFor = (d) => new Date(`${d.date}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
      periodA = summarizePeriod(daysA, labelFor(daysA[0]), skeleton.meta.youName, skeleton.meta.partnerName);
      periodB = summarizePeriod(daysB, labelFor(daysB[0]), skeleton.meta.youName, skeleton.meta.partnerName);
    }
  }

  if (!periodA || !periodB) {
    const mid = Math.floor(days.length / 2);
    const first = days.slice(0, mid);
    const second = days.slice(mid);
    periodA = summarizePeriod(first, `Early (${first[0].date} to ${first[first.length - 1].date})`, skeleton.meta.youName, skeleton.meta.partnerName);
    periodB = summarizePeriod(second, `Recent (${second[0].date} to ${second[second.length - 1].date})`, skeleton.meta.youName, skeleton.meta.partnerName);
  }

  return { insufficient: false, periodA, periodB };
}

function formatComparisonNarrative(comp, skeleton, persona) {
  if (comp.insufficient) {
    return `Not enough evidence yet — comparing periods reliably requires at least 4 active days, and this archive currently spans ${comp.count} active day(s).`;
  }
  const { periodA: a, periodB: b } = comp;
  const { youName, partnerName } = skeleton.meta;
  const scoreDiff = Number((b.avgScore - a.avgScore).toFixed(1));
  const msgDiff = b.avgMsgs - a.avgMsgs;
  const lateDiff = b.avgLate - a.avgLate;

  const opener = voiceIntro(
    persona,
    `Comparing **${a.label}** vs **${b.label}** between ${youName} and ${partnerName}:`,
    `Multi-period delta (**${a.label}** -> **${b.label}**): avg score ${scoreDiff >= 0 ? `+${scoreDiff}` : scoreDiff}, volume ${msgDiff >= 0 ? `+${msgDiff}` : msgDiff}/day, late-night ${lateDiff >= 0 ? `+${lateDiff}` : lateDiff}%.`,
    `Here is what actually changed between **${a.label}** and **${b.label}**:`,
  );

  const observed = [
    `**Observed shifts (facts in the archive):**`,
    `• **${a.label}** (${a.dayCount}d): ${a.avgMsgs} msgs/day · avg score ${a.avgScore}/10 · ${a.avgLate}% late-night · ${youName} sent ${a.youPct}%`,
    `• **${b.label}** (${b.dayCount}d): ${b.avgMsgs} msgs/day · avg score ${b.avgScore}/10 · ${b.avgLate}% late-night · ${youName} sent ${b.youPct}%`,
    a.peak?.moments?.[0] ? `• Anchor moment in ${a.label} on [[${a.peak.date}]]: ${a.peak.moments[0]}` : '',
    b.low?.moments?.[0] ? `• Lowest/coolest point in ${b.label} on [[${b.low.date}]] (${b.low.score}/10): ${b.low.moments[0]}` : '',
  ].filter(Boolean).join('\n');

  const reasons = [];
  if (scoreDiff <= -0.5) reasons.push(`Average tone dipped by ${Math.abs(scoreDiff)} points`);
  else if (scoreDiff >= 0.5) reasons.push(`Average tone warmed up by +${scoreDiff} points`);
  if (msgDiff <= -4) reasons.push(`daily volume slowed down from ${a.avgMsgs} to ${b.avgMsgs} msgs/day`);
  if (lateDiff >= 8) reasons.push(`late-night texting climbed from ${a.avgLate}% to ${b.avgLate}%`);
  if (Math.abs(b.youPct - a.youPct) >= 8) reasons.push(`message initiation balance shifted (${youName} ${a.youPct}% -> ${b.youPct}%)`);

  const interpretation = reasons.length
    ? `**Possible explanation (uncertain without offline context):** ${reasons.join(', ')}. Real-life schedules, stress, or unresolved friction from [[${b.low?.date || b.peak?.date}]] could explain the shift just as much as emotional cooling.`
    : `**Possible explanation (uncertain without offline context):** Volume and tone stayed fairly consistent overall (${a.avgScore} -> ${b.avgScore}/10), so any perceived chill likely reflects specific isolated days rather than a collapse across the whole period.`;

  return [opener, observed, interpretation].join('\n\n');
}

function buildLocalAnswer(query, rawSkeleton, messages, persona = 'oracle', lastDate = null) {
  const skeleton = ensurePsychology(rawSkeleton, messages);
  const q = query.toLowerCase().trim();
  const days = skeleton.days || [];
  const { youName, partnerName } = skeleton.meta;
  const defaultYear = days[0]?.date?.slice(0, 4) || '2026';

  // 1. Conversational greeting / high-level overview
  if (/^(?:hi|hey|hello|yo|sup|what'?s up|summarize|overview|tell me about this chat)\b/i.test(q) && q.length < 48) {
    const topDay = days.slice().sort((a, b) => b.score - a.score)[0];
    const leadCard = skeleton.psychology?.[0];
    return [
      voiceIntro(
        persona,
        `Here's the big picture across ${days.length} active days between ${youName} and ${partnerName}. ${skeleton.arc?.summary || ''}`,
        `Archive snapshot: ${skeleton.meta.messageCount.toLocaleString()} messages across ${days.length} days. Mode: ${skeleton.meta.mode || 'friends'}. ${skeleton.arc?.summary || ''}`,
        `Alright, looking across ${days.length} days between ${youName} and ${partnerName}: ${skeleton.arc?.summary || ''}`,
      ),
      leadCard ? `Strongest observable lens: ${leadCard.concept} — ${leadCard.signal}.` : '',
      topDay ? `Highest-activity day was [[${topDay.date}]] (${topDay.score}/10). Ask about specific dates, timing patterns, or search exact words.` : '',
    ].filter(Boolean).join('\n\n');
  }

  // 2. Follow-up referencing previous date ("after that", "why did that happen", "more about that day")
  const exactDate = parseQueryDate(query, defaultYear);
  if (!exactDate && lastDate && /\b(after that|next day|following day)\b/i.test(q)) {
    const idx = days.findIndex((d) => d.date === lastDate);
    const next = idx >= 0 && idx + 1 < days.length ? days[idx + 1] : null;
    if (next) return formatDayNarrative(next, skeleton, persona, `Moving to the next active day, [[${next.date}]] (${next.tone_tag}, ${next.score}/10):`);
  }
  if (!exactDate && lastDate && /\b(that day|why was that|what happened then|same day|elaborate|tell me more|what led to)\b/i.test(q)) {
    const prev = days.find((d) => d.date === lastDate);
    if (prev) return formatDayNarrative(prev, skeleton, persona, `Diving deeper into [[${prev.date}]]:`);
  }

  // 3. Exact date lookup
  if (exactDate) {
    const d = days.find((x) => x.date === exactDate);
    if (!d) return `Nothing was logged on ${exactDate}. Your archive runs from [[${skeleton.meta.startDate}]] to [[${skeleton.meta.endDate}]].`;
    return formatDayNarrative(d, skeleton, persona);
  }

  // 3b. Multi-period comparison & change-over-time queries
  const comp = buildComparisonContext(query, skeleton);
  if (comp) {
    return formatComparisonNarrative(comp, skeleton, persona);
  }

  // 3c. Guided couple / solo reflection prompts
  if (persona === 'coach' || /\b(reflection|reflect|counsell?ing|therap|coach|prompt|understand each other)\b/i.test(q)) {
    const busiest = days.slice().sort((a, b) => b.total - a.total)[0];
    const stats = skeleton.psychStats || {};
    const gap = Math.abs((stats.youAvgChars || 0) - (stats.partnerAvgChars || 0));
    const isSolo = skeleton.meta.mode === 'solo';
    return [
      isSolo
        ? `Solo reflection snapshot across ${days.length} day(s): your busiest entry day was [[${busiest?.date || skeleton.meta.startDate}]] (${busiest?.total || 0} entries).`
        : `Couple reflection check-in across ${days.length} day(s) between ${youName} and ${partnerName}: median reply gap sits around ${stats.medianReplyMins ?? 0} min${gap >= 12 ? `, with message lengths differing by ~${gap} chars` : ''}.`,
      busiest ? `Anchor day: [[${busiest.date}]] (${busiest.tone_tag}).` : '',
      isSolo
        ? `Prompt to sit with: Looking back at [[${busiest?.date || skeleton.meta.startDate}]], what was taking up the most headspace — and what changed afterward?`
        : `Questions to ask each other:\n1. On [[${busiest?.date || skeleton.meta.startDate}]], what felt easiest about how you both talked?\n2. When replies get short or delayed, what do you usually assume vs what's actually going on?`,
      'Note: Guided prompts are for reflection — not therapy or clinical diagnosis.',
    ].filter(Boolean).join('\n\n');
  }

  // 4. Psychology, dynamics, patterns, red flags, advice
  if (/\b(psych(?:ology|ological)?|patterns?|attachment|gottman|bids?|repairs?|toxic|healthy|red flags?|fix|improve|advice|wrong with|dynamics?|sync|lsm|pulling away|stonewall|behaviou?rs?)\b/i.test(q)) {
    return formatPsychNarrative(skeleton, persona);
  }

  // 5. Superlatives
  if (/\b(busiest|most active|peak day|most messages|longest day)\b/i.test(q)) {
    return formatSuperlativeNarrative('busiest', days, skeleton, persona);
  }
  if (/\b(best|happiest|highest|favorite|favourite|top day|warmest)\b/i.test(q)) {
    return formatSuperlativeNarrative('best', days, skeleton, persona);
  }
  if (/\b(worst|lowest|hardest|fight|dry|quietest|least|roughest)\b/i.test(q)) {
    return formatSuperlativeNarrative('worst', days, skeleton, persona);
  }
  if (/\b(late|night|3am|2am|sleep|hour)\b/i.test(q) && !/\b(trip|say|said|mention)\b/i.test(q)) {
    return formatSuperlativeNarrative('late', days, skeleton, persona);
  }

  // 6. Who texts / phrases / balance / initiation
  if (/\b(who|balance|ratio|more|sorry|love|miss|promise|trust|initiates|starts)\b/i.test(q)) {
    const phraseHit = skeleton.story?.phrases?.find((p) => q.includes(p.label.split(' ')[0]));
    if (phraseHit) {
      const topNote = phraseHit.top_day ? ` It spiked hardest on [[${phraseHit.top_day}]] (${phraseHit.top_count} times).` : '';
      const leader = phraseHit.you === phraseHit.partner ? 'Both of you used it equally' : `${phraseHit.you > phraseHit.partner ? youName : partnerName} leaned on it more`;
      return `"${phraseHit.label}" appeared ${phraseHit.total.toLocaleString()} times: ${youName} ${phraseHit.you} vs ${partnerName} ${phraseHit.partner}. ${leader}.${topNote}`;
    }
    if (/\b(who texts|who talks|more messages|balance|ratio|initiates|starts)\b/i.test(q)) {
      const tot = (skeleton.story.you_total + skeleton.story.partner_total) || 1;
      const yPct = Math.round((skeleton.story.you_total / tot) * 100);
      const stats = skeleton.psychStats || {};
      return [
        voiceIntro(
          persona,
          `Message volume splits ${yPct}% ${youName} (${skeleton.story.you_total.toLocaleString()}) to ${100 - yPct}% ${partnerName} (${skeleton.story.partner_total.toLocaleString()}) across ${skeleton.meta.dayCount} days.`,
          `Turn-taking stats: ${youName} sent ${yPct}% of messages (${stats.youMsgsPerTurn ?? 1} msgs/turn, ${stats.youInitPct ?? yPct}% conversation starts); ${partnerName} sent ${100 - yPct}% (${stats.partnerMsgsPerTurn ?? 1} msgs/turn).`,
          `Split check: ${youName} is at ${yPct}% (${skeleton.story.you_total.toLocaleString()}) vs ${partnerName} at ${100 - yPct}% (${skeleton.story.partner_total.toLocaleString()}). ${Math.abs(yPct - 50) <= 8 ? 'Pretty balanced back-and-forth.' : `${yPct > 50 ? youName : partnerName} clearly carries more of the texting weight.`}`,
        ),
      ].join('\n');
    }
  }

  // 7. Topic / keyword search across raw messages
  const rawSearch = searchRawMessages(query, messages, 8);
  if (rawSearch.totalHits > 0) {
    const youHits = rawSearch.hits.filter((h) => h.m.sender === youName).length;
    const label = rawSearch.terms.join(' / ');
    const leadDate = rawSearch.hits[0]?.m.date;
    const quotes = rawSearch.hits.slice(0, 5).map((h) => `• [[${h.m.date}]] ${h.m.time} ${h.m.sender}: ${h.m.text.slice(0, 140)}`).join('\n');
    return [
      voiceIntro(
        persona,
        `"${label}" came up ${rawSearch.totalHits} time(s) in the archive, showing up strongest around [[${leadDate}]].`,
        `Found ${rawSearch.totalHits} matches for "${label}" (sample split: ${youName} ${youHits}, ${partnerName} ${rawSearch.hits.length - youHits}).`,
        `"${label}" popped up ${rawSearch.totalHits} times — especially around [[${leadDate}]]. Here are the actual lines:`,
      ),
      quotes,
    ].join('\n\n');
  }

  // 8. Semantic day fallback
  const hits = searchArchiveDays(query, days, 3);
  if (!hits.length) return 'Could not find matching moments for that in this archive. Try asking about a specific date, a recurring topic, or your psychology patterns.';
  return formatDayNarrative(hits[0], skeleton, persona, `The closest match sits around [[${hits[0].date}]] (${hits[0].tone_tag}, ${hits[0].score}/10):`);
}

const PERSONAS = {
  oracle: 'Calm, observant archivist. Speak naturally in short paragraphs, cite [[YYYY-MM-DD]] dates and exact quotes, separate facts from guesses, and never diagnose people.',
  analyst: 'Analytical archivist focused on measurable timing, message counts, and topic occurrences. Separate observed facts from interpretations cleanly.',
  friend: 'Honest close friend. Plainspoken, warm, practical, zero fluff or diagnostic claims.',
  coach: 'Reflective communication guide for couples or solo journaling. Ground every observation in [[YYYY-MM-DD]] dates, ask 1–2 gentle open questions to help both sides understand each other, and avoid diagnosing.',
};

export async function askOracle({ query, persona = 'oracle', skeleton, messages = [], engine = 'local', workerUrl = '', geminiKey = '', lastDate = null, signal }) {
  const hydrated = ensurePsychology(skeleton, messages);
  const comp = buildComparisonContext(query, hydrated);
  const dayHits = comp && !comp.insufficient
    ? [comp.periodA.peak, comp.periodA.low, comp.periodB.peak, comp.periodB.low].filter(Boolean)
    : searchArchiveDays(query, hydrated.days, 5);
  const rawSearch = searchRawMessages(query, messages, 10);

  if (engine === 'local' || engine === 'none') {
    return buildLocalAnswer(query, hydrated, messages, persona, lastDate);
  }

  const evidence = dayHits.map((d) =>
    `[[${d.date}]] (${d.total} msgs, score ${d.score}/10, peak ${d.rhythm.peak_hour}): ${d.tone_tag}\n` +
    `Reading: ${d.reading}\nMoments:\n${(d.moments || []).slice(0, 3).join('\n')}`,
  ).join('\n\n');

  const compBlock = comp && !comp.insufficient
    ? `Period Comparison:\n- ${comp.periodA.label}: ${comp.periodA.dayCount}d, ${comp.periodA.avgMsgs} msgs/d, avg ${comp.periodA.avgScore}/10, ${comp.periodA.avgLate}% late\n- ${comp.periodB.label}: ${comp.periodB.dayCount}d, ${comp.periodB.avgMsgs} msgs/d, avg ${comp.periodB.avgScore}/10, ${comp.periodB.avgLate}% late`
    : '';

  const psychSummary = (hydrated.psychology || []).slice(0, 4).map((p) => `- ${p.concept}: ${p.signal} | ${p.meaning}`).join('\n');

  const rawBlock = rawSearch.totalHits
    ? `\nExact message matches (${rawSearch.totalHits} total):\n` +
      rawSearch.hits.slice(0, 8).map((h) => `[${h.m.date} ${h.m.time}] ${h.m.sender}: ${h.m.text.slice(0, 160)}`).join('\n')
    : '';

  const statsBlock = `Overall: ${hydrated.meta.messageCount} msgs across ${hydrated.meta.dayCount} days (${hydrated.meta.youName}: ${hydrated.story.you_total}, ${hydrated.meta.partnerName}: ${hydrated.story.partner_total}). Mode: ${hydrated.meta.mode || 'friends'}.`;

  const prompt = [
    `Persona: ${PERSONAS[persona] || PERSONAS.oracle}`,
    `Answer in natural conversational prose (never bullet-dump raw search stats) about the chat between ${hydrated.meta.youName} and ${hydrated.meta.partnerName}.`,
    'Separate directly observed facts (dates, counts, quotes) from possible explanations, and say "Not enough evidence" if evidence is thin. Cite relevant dates as [[YYYY-MM-DD]]. Never invent facts.',
    lastDate ? `Previous discussed date in conversation: [[${lastDate}]].` : '',
    statsBlock,
    compBlock,
    hydrated.arc?.summary ? `Overall arc: ${hydrated.arc.summary}` : '',
    psychSummary ? `Observable Pattern Lenses:\n${psychSummary}` : '',
    `Day Evidence:\n${evidence}${rawBlock}`,
    `Question: ${query}`,
  ].filter(Boolean).join('\n\n');

  try {
    return await runPrompt(prompt, { engine, workerUrl, geminiKey, signal });
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    const localReply = buildLocalAnswer(query, hydrated, messages, persona, lastDate);
    return `[AI provider unavailable: ${err?.message || 'request failed'} — showing local archive summary instead]\n\n${localReply}`;
  }
}
