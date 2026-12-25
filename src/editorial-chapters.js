// Pure local editorial report chapters (no server, no uploads, zero extra dependencies).
import { stripUrls } from './url-utils.js';
import { isMetaNoiseText, FILLER_RE } from './daily-scenes.js?v=157';

const ODO_TONES = new Set(['navy', 'lavender', 'yellow', 'peach', 'coral']);

function escHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const EXTRA_STOP = new Set((
  'the and for you that with this have from not but are was were your they their them what when where which who how why can could would should will just really like good great got get going gone been being also into about over after before more some any all out off too very now then than here there its our his her she him yes yeah yea yep yup nah nope okay ok hmm hm haa haan hai hain tha thi the kya kyu kyun nahi nhi bhi toh aur par mein main mera meri mere tera teri tere hum tum aap koi kuch sab yeh woh abhi phir baat kar kro karo kiya diya liya gaya gayi gaye rha rhi rhe wala wali wale bhot bohot bahut zyada thoda acha accha thik theek yaar bro dude lol lmao omg tbh ngl fr rn idk ikr pls plz thx ty thanks sorry hi hey hello bye goodnight morning night today tomorrow yesterday much one two still know think feel want need make time back well come came let say said tell told see saw look even way right sure'
).split(/\s+/));

const EMOJI_RE = /\p{Extended_Pictographic}/gu;

function cleanText(s) {
  return String(s || '').replace(/\s+/g, ' ').trim();
}

function isUsable(m) {
  if (!m || m.isMediaOnly || !m.sender) return false;
  const txt = stripUrls(cleanText(m.text));
  return txt.length >= 2 && !isMetaNoiseText(txt);
}

function toTs(m) {
  if (Number.isFinite(m?.ts)) return m.ts;
  if (!m?.date) return 0;
  const [y, mo, d] = String(m.date).split('-').map(Number);
  const [h, mi] = String(m.time || '00:00').split(':').map(Number);
  return Date.UTC(y || 2020, (mo || 1) - 1, d || 1, h || 0, mi || 0);
}

function median(nums) {
  if (!nums.length) return 0;
  const s = nums.slice().sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2);
}

function fmtGap(mins) {
  if (!mins || mins <= 0) return '<1m';
  if (mins < 60) return `${Math.round(mins)}m`;
  const h = mins / 60;
  return h < 48 ? `${h.toFixed(h < 10 ? 1 : 0)}h` : `${Math.round(h / 24)}d`;
}

function dayDiff(a, b) {
  const [ay, am, ad] = String(a).split('-').map(Number);
  const [by, bm, bd] = String(b).split('-').map(Number);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86400000);
}

export function buildEditorialChapters(messages = [], days = [], meta = {}) {
  const clean = (messages || []).filter(isUsable);
  const totalCount = clean.length;
  const dayCount = (days || []).length;

  // Signal rating
  const signal = totalCount >= 800 && dayCount >= 14
    ? { label: 'Excellent signal', tone: 'high', note: `${totalCount.toLocaleString()} readable messages across ${dayCount} days` }
    : totalCount >= 120 && dayCount >= 4
      ? { label: 'Strong signal', tone: 'mid', note: `${totalCount.toLocaleString()} readable messages across ${dayCount} days` }
      : { label: 'Light sample', tone: 'low', note: `${totalCount.toLocaleString()} readable messages — add more history for deeper patterns` };

  if (!clean.length) {
    return { signal, speakers: [], longestBySpeaker: [], starters: [], medianReplies: [], recordDay: null, streakDays: 0, longestSilenceDays: 0, after10Pct: 0, peakHour: 0, firstExchange: [], lastExchange: [], topWords: [], topEmojis: [], hourly: Array(24).fill(0) };
  }

  // Speaker share of voice
  const countMap = new Map();
  const replyGaps = new Map();
  const startMap = new Map();
  const longestMap = new Map();
  const wordMap = new Map();
  const emojiMap = new Map();
  const hourly = Array(24).fill(0);
  let after10 = 0;

  let prev = null;
  for (const m of clean) {
    const sp = m.sender;
    countMap.set(sp, (countMap.get(sp) || 0) + 1);
    const hr = Number.isFinite(m.hour) ? m.hour : Number(String(m.time || '0').split(':')[0]) || 0;
    if (hr >= 0 && hr < 24) {
      hourly[hr]++;
      if (hr >= 22 || hr < 4) after10++;
    }

    const body = stripUrls(cleanText(m.text));
    const words = body.split(/\s+/).filter(Boolean);
    if (!FILLER_RE.test(body) && words.length >= 4) {
      const curBest = longestMap.get(sp);
      if (!curBest || words.length > curBest.wordCount) {
        longestMap.set(sp, {
          sender: sp,
          date: m.date || '',
          time: m.time || '',
          wordCount: words.length,
          text: body.length > 340 ? `${body.slice(0, 337).replace(/\s+\S*$/, '')}…` : body,
        });
      }
    }

    // Meaningful words
    for (const raw of body.toLocaleLowerCase().match(/[\p{L}]{3,24}/gu) || []) {
      if (EXTRA_STOP.has(raw) || raw.length < 3) continue;
      wordMap.set(raw, (wordMap.get(raw) || 0) + 1);
    }
    // Emojis
    for (const em of body.match(EMOJI_RE) || []) {
      if (em === '️' || em === '‍') continue;
      emojiMap.set(em, (emojiMap.get(em) || 0) + 1);
    }

    const ts = toTs(m);
    if (!prev) {
      startMap.set(sp, (startMap.get(sp) || 0) + 1);
    } else {
      const gapMins = (ts - toTs(prev)) / 60000;
      if (gapMins >= 240) {
        startMap.set(sp, (startMap.get(sp) || 0) + 1);
      } else if (prev.sender !== sp && gapMins > 0 && gapMins <= 720) {
        if (!replyGaps.has(sp)) replyGaps.set(sp, []);
        replyGaps.get(sp).push(gapMins);
      }
    }
    prev = m;
  }

  const rawPalette = ['var(--accent)', 'var(--accent-2)', 'var(--accent-3)', 'var(--green)', 'var(--photo-ring, var(--accent-3))'];
  const youName = meta?.youName || '';
  const partnerName = meta?.partnerName || '';
  const colorFor = (name, idx) => {
    if (youName && name === youName) return 'var(--accent)';
    if (partnerName && name === partnerName) return 'var(--accent-2)';
    return rawPalette[idx % rawPalette.length];
  };
  const rawSpeakers = [...countMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);
  const spSum = rawSpeakers.reduce((a, [, c]) => a + c, 0) || 1;
  // Largest-remainder rounding so percentages sum cleanly to 100%
  const exactPcts = rawSpeakers.map(([, c]) => (c / spSum) * 100);
  const floored = exactPcts.map((p) => Math.floor(p));
  let rem = 100 - floored.reduce((a, b) => a + b, 0);
  const order = exactPcts.map((p, i) => ({ i, frac: p - floored[i] })).sort((a, b) => b.frac - a.frac);
  for (let k = 0; k < order.length && rem > 0; k++, rem--) floored[order[k].i]++;
  const speakers = rawSpeakers.map(([name, count], idx) => ({
    name,
    count,
    pct: floored[idx],
    color: colorFor(name, idx),
  }));

  const totalStarts = [...startMap.values()].reduce((a, b) => a + b, 0) || 1;
  const rawStarts = speakers.map((s) => ({ ...s, sc: startMap.get(s.name) || 0 })).sort((a, b) => b.sc - a.sc);
  const stExact = rawStarts.map((s) => (s.sc / totalStarts) * 100);
  const stFloor = stExact.map((p) => Math.floor(p));
  let stRem = 100 - stFloor.reduce((a, b) => a + b, 0);
  const stOrder = stExact.map((p, i) => ({ i, frac: p - stFloor[i] })).sort((a, b) => b.frac - a.frac);
  for (let k = 0; k < stOrder.length && stRem > 0; k++, stRem--) stFloor[stOrder[k].i]++;
  const starters = rawStarts.map((s, idx) => ({
    name: s.name, count: s.sc, pct: stFloor[idx], color: s.color,
  })).sort((a, b) => b.pct - a.pct);

  const medianReplies = speakers.map((s) => {
    const gaps = replyGaps.get(s.name) || [];
    const med = median(gaps);
    return { name: s.name, mins: med, label: gaps.length ? fmtGap(med) : '—', color: s.color };
  });

  const longestBySpeaker = [...longestMap.values()]
    .sort((a, b) => b.wordCount - a.wordCount)
    .slice(0, 4);

  // Record day, longest streak & longest silence
  let recordDay = null;
  const sortedDates = [...new Set((days || []).map((d) => d.date).filter(Boolean))].sort();
  for (const d of days || []) {
    if (!recordDay || (d.total || 0) > (recordDay.total || 0)) {
      recordDay = { date: d.date, total: d.total || 0 };
    }
  }
  let streakDays = sortedDates.length ? 1 : 0;
  let curStreak = sortedDates.length ? 1 : 0;
  let longestSilenceDays = 0;
  for (let i = 1; i < sortedDates.length; i++) {
    const gap = dayDiff(sortedDates[i - 1], sortedDates[i]);
    if (gap === 1) {
      curStreak++;
      if (curStreak > streakDays) streakDays = curStreak;
    } else if (gap > 1) {
      curStreak = 1;
      if (gap - 1 > longestSilenceDays) longestSilenceDays = gap - 1;
    }
  }

  let peakHour = 0;
  for (let h = 1; h < 24; h++) if (hourly[h] > hourly[peakHour]) peakHour = h;

  const firstExchange = clean.slice(0, 4).map((m) => ({
    sender: m.sender, date: m.date, time: m.time, text: cleanText(m.text).slice(0, 140),
  }));
  const lastExchange = clean.slice(-4).map((m) => ({
    sender: m.sender, date: m.date, time: m.time, text: cleanText(m.text).slice(0, 140),
  }));

  const topWords = [...wordMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([word, count]) => ({ word, count }));
  const topEmojis = [...emojiMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([emoji, count]) => ({ emoji, count }));

  return {
    signal,
    speakers,
    starters,
    medianReplies,
    longestBySpeaker,
    recordDay,
    streakDays,
    longestSilenceDays,
    after10Pct: Math.round((after10 / totalCount) * 100),
    peakHour,
    hourly,
    firstExchange,
    lastExchange,
    topWords,
    topEmojis,
  };
}

export function odometerHtml(value, label, sub = '', tone = 'navy') {
  const safeTone = ODO_TONES.has(tone) ? tone : 'navy';
  const str = String(value ?? 0);
  const tiles = [...str].map((ch, i) => (
    /\d/.test(ch)
      ? `<span class="ed-digit" style="--w:${i}">${escHtml(ch)}</span>`
      : `<span class="ed-sep">${escHtml(ch)}</span>`
  )).join('');
  return `
    <div class="ed-odo-card ed-tone-${safeTone}">
      <div class="ed-odo-digits" aria-label="${escHtml(str)}">${tiles}</div>
      <div class="ed-odo-label">${escHtml(label)}</div>
      ${sub ? `<div class="ed-odo-sub">${escHtml(sub)}</div>` : ''}
    </div>
  `;
}
