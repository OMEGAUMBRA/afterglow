// Descriptive, local-only summaries of observable texting habits.
import { stripUrls, isLinkOnlyText } from './url-utils.js';

const WORDS = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;
const WARM = /\b(?:thank(?:s| you)?|appreciate|proud of|take care|miss you|love you|you okay|you ok|shukriya|pyaar|khayal|dhyan|khushi)\b|[❤️💕🥰🫶😘💗]/iu;
const FUN = /\b(?:ha(?:ha)+|lol+|lmao+|rofl|mazak|mazaak|hahaha|joking)\b|[😂🤣💀]/iu;
const FOLLOW = /\b(?:what happened|how did|how was|how are|are you|tell me|why|kya|kaise|kyun|kyu|bata)\b/iu;
const CARE = /\b(?:how are you|you okay|you ok|take care|did you eat|khana khaya|tabiyat)\b/iu;
const PLAN = /\b(?:let'?s|meet|hang out|tomorrow|weekend|plan|milte|chale|kal|kab chale)\b/iu;
const SYSTEM = /^(?:messages and calls are end-to-end encrypted|you created group|you changed|.+ added .+|.+ left(?: the group)?[.!]?$|.+ removed .+|.+ changed (?:the subject|this group|the chat)|waiting for this message|this message was deleted|you deleted this message|.+ sent (?:an? (?:attachment|photo|video|sticker)|a message)[.!]?$|reacted .+ to (?:your|a) message)/i;
const clamp = n => Math.max(0, Math.min(100, Math.round(n)));
const pct = (n, d) => d ? clamp(n / d * 100) : null;
const median = a => {
  if (!a.length) return null;
  const s = a.slice().sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

function timestamp(m) {
  const match = /^(\d{1,2}):(\d{2})/.exec(String(m.time || ''));
  if (!match || +match[1] > 23 || +match[2] > 59 || !/^\d{4}-\d{2}-\d{2}$/.test(m.date || '')) return null;
  const day = Date.parse(m.date + 'T00:00:00Z');
  return Number.isFinite(day) ? day / 60000 + +match[1] * 60 + +match[2] : null;
}

export const PROFILE_METRICS = [
  { key: 'speed', label: 'Reply speed', color: 'rose', help: 'Based on the median time between consecutive speakers within 6 hours. A 15-minute median gives 50%; faster replies give a higher bar. At least 3 replies are needed.' },
  { key: 'depth', label: 'Message length', color: 'violet', help: 'Average words per message, with 30 words or more shown as 100%. Length does not measure emotional depth.' },
  { key: 'warmth', label: 'Warm messages', color: 'amber', help: 'Share of messages containing common words or emoji for thanks, care or affection. Context can change their meaning.' },
  { key: 'starts', label: 'Chat starts', color: 'mint', help: 'Share of conversation starts after a gap of at least 6 hours, including the first message. At least 3 starts are needed.' },
  { key: 'engagement', label: 'Questions', color: 'blue', help: 'Share of messages containing a question mark or common follow-up phrase.' },
];

function usableText(m) {
  if (!m || m.isMediaOnly || typeof m.sender !== 'string' || !m.sender.trim() || typeof m.text !== 'string') return '';
  const raw = m.text.trim();
  if (!raw || SYSTEM.test(raw) || isLinkOnlyText(raw) || /^\[?(?:photo|video|audio|sticker|voice note|media|image)(?: omitted)?\]?$/i.test(raw)) return '';
  return stripUrls(raw);
}

// Names are an optional display order. Other participants are retained for group chats.
// Messages should be in their original chronological order.
export function buildConversationProfiles(messages = [], names = []) {
  const stats = new Map();
  const ensure = name => {
    if (!stats.has(name)) stats.set(name, {
      name, count: 0, words: 0, warm: 0, questions: 0, funny: 0, late: 0, plans: 0,
      care: 0, starts: 0, gaps: [], long: 0, short: 0
    });
    return stats.get(name);
  };
  for (const name of names) if (typeof name === 'string' && name.trim()) ensure(name);
  let previous = null, totalStarts = 0;
  for (const m of messages) {
    const text = usableText(m);
    if (!text) continue;
    const p = ensure(m.sender);
    const words = (text.match(WORDS) || []).length;
    p.count++;
    p.words += words;
    if (words >= 20) p.long++;
    if (words <= 5) p.short++;
    if (WARM.test(text)) p.warm++;
    if (FUN.test(text)) p.funny++;
    if (CARE.test(text)) p.care++;
    if (PLAN.test(text)) p.plans++;
    if (text.includes('?') || FOLLOW.test(text)) p.questions++;
    const time = timestamp(m);
    if (time !== null && (time % 1440 >= 1320 || time % 1440 < 300)) p.late++;
    const gap = time !== null && previous?.time !== null && previous?.time !== undefined ? time - previous.time : null;
    if (!previous || (gap !== null && gap >= 360)) {
      p.starts++;
      totalStarts++;
    } else if (previous.sender !== m.sender && gap !== null && gap >= 0 && gap <= 360) {
      p.gaps.push(gap);
    }
    previous = { sender: m.sender, time };
  }
  return [...stats.values()].filter(p => p.count).map(p => {
    const enough = p.count >= 5, avgWords = p.words / p.count, replyMins = median(p.gaps);
    const values = {
      speed: p.gaps.length >= 3 ? clamp(100 / (1 + replyMins / 15)) : null,
      depth: enough ? clamp(avgWords / 30 * 100) : null,
      warmth: enough ? pct(p.warm, p.count) : null,
      starts: totalStarts >= 3 ? pct(p.starts, totalStarts) : null,
      engagement: enough ? pct(p.questions, p.count) : null,
    };
    const candidates = [];
    const add = (condition, title, note, weight) => { if (condition) candidates.push({ title, note, weight }); };
    if (enough) {
      add(p.late >= 3 && p.late / p.count >= .35, 'Texts at night', `${p.late} of ${p.count} messages arrived between 10 pm and 5 am.`, p.late / p.count);
      add(p.warm >= 3 && p.warm / p.count >= .12, 'Sends warm messages', `Care, thanks or affection cues appear in ${p.warm} messages.`, p.warm / p.count + .1);
      add(p.questions >= 3 && p.questions / p.count >= .22, 'Often asks questions', `${p.questions} messages contain questions or follow-up phrases.`, p.questions / p.count);
      add(p.funny >= 3 && p.funny / p.count >= .15, 'Uses playful language', `${p.funny} messages include laughter cues.`, p.funny / p.count);
      add(p.care >= 3 && p.care / p.count >= .12, 'Checks in often', `${p.care} messages contain common check-in phrases.`, p.care / p.count + .1);
      add(p.plans >= 3 && p.plans / p.count >= .12, 'Often discusses plans', `${p.plans} messages mention common planning phrases.`, p.plans / p.count);
      add(p.long >= 3 && p.long / p.count >= .35, 'Writes longer messages', `${p.long} messages contain at least 20 words.`, p.long / p.count);
      add(p.short >= 4 && p.short / p.count >= .55, 'Keeps messages brief', `${p.short} messages contain five words or fewer.`, p.short / p.count);
      add(p.gaps.length >= 3 && replyMins <= 3, 'Replies quickly', `The median observed reply took ${Number(replyMins?.toFixed(1) ?? 0)} minutes.`, .75);
      add(totalStarts >= 3 && p.starts / totalStarts >= .65, 'Often starts chats', `Started ${p.starts} of ${totalStarts} conversation starts, including the first message.`, p.starts / totalStarts);
    }
    candidates.sort((a, b) => b.weight - a.weight || a.title.localeCompare(b.title));
    const titles = candidates.slice(1, 3).map(({ title, note }) => ({ title, note }));
    return { name: p.name, count: p.count, values, replyMins, replySamples: p.gaps.length,
      avgWords: Number(avgWords.toFixed(1)), starts: p.starts, titles,
      title: candidates[0]?.title || (enough ? 'Everyday texting' : 'Limited sample') };
  });
}

const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[c]);

export function renderConversationProfiles(profiles = []) {
  const all = profiles.filter(p => p.count > 0);
  if (!all.length) return '';
  const visible = all.slice(0, 6);
  const card = (p, i) => `<article class="cp-card cp-person-${i % 6}">
        <div class="cp-head"><span class="cp-avatar" aria-hidden="true">${escapeHtml([...p.name][0]?.toUpperCase() || '?')}</span>
          <div><h3 class="cp-name">${escapeHtml(p.name)}</h3><p class="cp-subtitle">${escapeHtml(p.title)}</p></div></div>
        ${(p.titles || []).map(t => `<div class="cp-trait"><strong class="cp-trait-title">${escapeHtml(t.title)}</strong><small class="cp-trait-note">${escapeHtml(t.note)}</small></div>`).join('')}
        <div class="cp-summary">${p.count < 5 ? 'There are too few messages to describe a texting style.' : `Averages ${p.avgWords} words per message${p.replySamples >= 3 && p.replyMins !== null ? ` and ${Number(p.replyMins.toFixed(1))} minutes per observed reply` : ''}.`}</div>
        <div class="cp-metrics">${PROFILE_METRICS.map(m => {
          const value = p.values[m.key];
          return `<div class="cp-metric" data-tone="${m.color}"><span class="cp-metric-label">${m.label}</span>
            <span class="cp-track" aria-hidden="true"><i class="cp-fill ${value > 0 ? 'cp-lit' : ''}" style="width:${value ?? 0}%"></i></span>
            <strong class="cp-value">${value === null ? '<span aria-label="Insufficient data">—</span>' : value + '%'}</strong></div>`;
        }).join('')}</div>
        <div class="cp-chips"><span class="cp-chip">${p.count.toLocaleString()} messages</span>
          ${p.count >= 5 ? `<span class="cp-chip">${p.avgWords} words per message</span>` : ''}
          ${p.replySamples >= 3 ? `<span class="cp-chip">${Number(p.replyMins.toFixed(1))} min median reply</span>` : ''}</div>
      </article>`;
  return `<section class="cp-section" aria-labelledby="cp-title">
    <header class="cp-heading"><div><p>Per person</p><h2 id="cp-title">Texting styles</h2></div><span>Based on this chat</span></header>
    <div class="cp-grid ${visible.length === 1 ? 'cp-single' : ''}">
      ${visible.map(card).join('')}
    </div>
    ${all.length > visible.length ? `<details class="cp-more"><summary>Show ${all.length - visible.length} more participants</summary>
      <div class="cp-grid">${all.slice(6).map((p, i) => card(p, i + 6)).join('')}</div></details>` : ''}
    <details class="cp-method"><summary>What the bars mean</summary>
      <p>These bars describe observed texting habits. They cannot establish how someone feels about the relationship. A dash means there are too few observations.</p>
      <dl>${PROFILE_METRICS.map(m => `<div><dt>${m.label}</dt><dd>${escapeHtml(m.help)}</dd></div>`).join('')}</dl>
    </details>
  </section>`;
}
