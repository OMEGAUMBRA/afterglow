// Afterglow AI Quality Amplifier
// Single shared guide injected automatically into every AI call across the site
// so every field (Story, Daily, Mirror, Deep Reading, Quiz, Verdict, Report) stays
// accurate, simple-English, Hinglish-aware, and grounded in real chat facts.

export const AMPLIFIER_RULES = [
  '- REAL RELATIONSHIP FIRST: Infer the true bond from tone, names, and topics (family, friends, work/study, romantic, ex, solo). Never invent romance unless the chat clearly shows it.',
  '- SIMPLE EVERYDAY ENGLISH: Write clearly and warmly so anyone understands every line on the first read (zero fancy SAT words, zero therapy-speak, zero robotic stats).',
  '- HINDSIGHT & HIDDEN CLUES: Connect earlier jokes, promises, excuses, or habits to what happened weeks/months later ("this led to this"). Also call out promises or plans that quietly died ("what didn\'t lead anywhere"). Catch reply gaps, abrupt topic switches, unanswered texts, side people, handles, and Hinglish double-meanings.',
  '- PROPORTION DISCIPLINE: Never fixate on a one-off OTP, payment code, or errand ping. Judge themes by how many DIFFERENT days they appear across.',
  '- GREEN FLAGS & WATCH-OUTS MEMORY: Always give 3–4 genuinely useful, thoroughly checked items on EACH side (3–4 green_flags and 3–4 watch_outs). No vague horoscope filler or bare stat repeats. Check every point against the actual conversation, back it with a verbatim quote/date/sender when available, and include a real, practical "advice" line — warm, everyday guidance tailored to this specific bond that actually helps someone protect what works or fix what hurts.',
  '- VERBATIM PROOF ONLY: Every quote or receipt MUST be copied word-for-word from the chat lines provided. If unsure, omit the quote rather than inventing.',
];

export function buildArchiveFingerprint(messages = [], days = [], meta = {}) {
  const youName = meta?.youName || 'You';
  const partnerName = meta?.partnerName || 'Partner';
  const totalMsgs = meta?.messageCount || (messages || []).length;
  let youMsgs = 0;
  let partnerMsgs = 0;
  let lateNight = 0;
  let youStarts = 0;
  let partnerStarts = 0;
  let prevTs = 0;
  const dateSet = new Set();

  for (const m of messages || []) {
    if (!m) continue;
    if (m.sender === youName) youMsgs++;
    else if (m.sender === partnerName) partnerMsgs++;
    if (m.date) dateSet.add(m.date);
    const h = Number(String(m.time || '').slice(0, 2));
    if (Number.isFinite(h) && (h >= 23 || h < 5)) lateNight++;
    const ts = Number.isFinite(m.ts) ? m.ts : Date.parse(`${m.date || '2020-01-01'}T${m.time || '00:00'}:00Z`) || 0;
    if (!prevTs || (ts > prevTs && (ts - prevTs) >= 4 * 3600000)) {
      if (m.sender === youName) youStarts++;
      else if (m.sender === partnerName) partnerStarts++;
    }
    if (ts > 0) prevTs = ts;
  }

  const sortedDates = [...dateSet].sort();
  let longestGap = { days: 0, from: '', to: '' };
  for (let i = 1; i < sortedDates.length; i++) {
    const d1 = Date.parse(`${sortedDates[i - 1]}T00:00:00Z`);
    const d2 = Date.parse(`${sortedDates[i]}T00:00:00Z`);
    const diff = Math.round((d2 - d1) / 86400000) - 1;
    if (diff > longestGap.days) longestGap = { days: diff, from: sortedDates[i - 1], to: sortedDates[i] };
  }
  const endDate = sortedDates[sortedDates.length - 1] || meta?.endDate || '';
  const endTs = endDate ? Date.parse(`${endDate}T00:00:00Z`) : 0;
  const daysSinceEnd = endTs ? Math.max(0, Math.round((Date.now() - endTs) / 86400000)) : 0;

  return {
    youName,
    partnerName,
    totalMsgs,
    activeDays: days?.length || sortedDates.length || 1,
    startDate: sortedDates[0] || meta?.startDate || '',
    endDate,
    daysSinceEnd,
    longestGap,
    lateNightPct: totalMsgs ? Math.round((lateNight / totalMsgs) * 100) : 0,
    youMsgs,
    partnerMsgs,
    youStarts,
    partnerStarts,
  };
}

export function formatFingerprintHeader(fp) {
  return [
    `CHAT FACTS (${fp.startDate} to ${fp.endDate}, ${fp.activeDays} active days, ${fp.totalMsgs.toLocaleString()} msgs):`,
    `- "${fp.youName}" (the reader): ${fp.youMsgs.toLocaleString()} msgs, restarted ~${fp.youStarts} times`,
    `- "${fp.partnerName}": ${fp.partnerMsgs.toLocaleString()} msgs, restarted ~${fp.partnerStarts} times`,
    `- Late-night share (11 PM–5 AM): ~${fp.lateNightPct}%`,
    fp.longestGap.days >= 2 ? `- Longest quiet gap inside chat: ${fp.longestGap.days} days (${fp.longestGap.from} -> ${fp.longestGap.to})` : '',
    fp.daysSinceEnd >= 2 ? `- Quiet since last message: ~${fp.daysSinceEnd} days` : '',
  ].filter(Boolean).join('\n');
}

function normMatch(t) {
  return String(t || '')
    .toLocaleLowerCase()
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function amplifyVerdict(raw, messages = []) {
  if (!raw || typeof raw !== 'object') return null;
  const title = String(raw.title || '').trim().slice(0, 68);
  if (!title) return null;
  const allowedCats = new Set(['family', 'friends', 'colleague', 'work', 'romantic', 'ex', 'solo', 'other']);
  const catRaw = String(raw.category || '').trim().toLowerCase();
  const category = allowedCats.has(catRaw) ? catRaw : '';
  const emoji = String(raw.emoji || '✨').trim().slice(0, 6) || '✨';
  const tagline = String(raw.tagline || '').trim().slice(0, 420);
  const full_read = String(raw.full_read || '').trim().slice(0, 2200);
  const unspoken_truth = String(raw.unspoken_truth || '').trim().slice(0, 320);
  const arc = (Array.isArray(raw.arc) ? raw.arc : [])
    .map((step) => {
      if (!step || typeof step !== 'object') return null;
      const text = String(step.text || step.summary || '').trim().slice(0, 300);
      if (!text) return null;
      return {
        phase: String(step.phase || step.label || '').trim().slice(0, 42),
        date: String(step.date || '').trim().slice(0, 16),
        text,
      };
    })
    .filter(Boolean)
    .slice(0, 4);
  const dynamicRaw = (raw.dynamic && typeof raw.dynamic === 'object') ? raw.dynamic : null;
  const dynamic = dynamicRaw && (dynamicRaw.effort || dynamicRaw.pattern)
    ? {
        effort: String(dynamicRaw.effort || '').trim().slice(0, 360),
        pattern: String(dynamicRaw.pattern || '').trim().slice(0, 360),
      }
    : null;
  const traits = Array.isArray(raw.traits)
    ? raw.traits.map((t) => String(t || '').trim().slice(0, 48)).filter(Boolean).slice(0, 5)
    : [];
  const caveat = String(raw.caveat || '').trim().slice(0, 200)
    || 'A warm, honest reading based on your text messages — not the whole story outside the chat.';

  const hay = (messages || [])
    .filter((m) => m && !m.isMediaOnly && m.text)
    .map((m) => ({ date: m.date || '', sender: m.sender || '', norm: normMatch(m.text) }))
    .filter((x) => x.norm.length >= 3);

  const verified = (Array.isArray(raw.evidence) ? raw.evidence : [])
    .map((ev) => {
      const q = String(ev?.quote || '').trim();
      const nq = normMatch(q);
      if (nq.length < 3) return null;
      const hit = hay.find((h) => h.norm === nq || h.norm.includes(nq) || (nq.length >= 16 && nq.includes(h.norm) && h.norm.length >= 10));
      if (!hit) return null;
      return {
        date: String(ev?.date || hit.date || '').trim(),
        sender: String(ev?.sender || hit.sender || '').trim(),
        quote: q.slice(0, 240),
        note: String(ev?.note || ev?.reason || '').trim().slice(0, 180),
      };
    })
    .filter(Boolean);

  // Prefer proof lines spread across different dates so receipts span the whole story
  const evidence = [];
  const seenDates = new Set();
  for (const ev of verified) {
    if (evidence.length >= 5) break;
    if (!seenDates.has(ev.date)) {
      evidence.push(ev);
      if (ev.date) seenDates.add(ev.date);
    }
  }
  for (const ev of verified) {
    if (evidence.length >= 5) break;
    if (!evidence.includes(ev)) evidence.push(ev);
  }

  return {
    title,
    category,
    emoji,
    tagline,
    full_read,
    unspoken_truth,
    arc,
    dynamic,
    traits,
    evidence,
    caveat,
    customAi: true,
    generatedAt: new Date().toISOString(),
  };
}
