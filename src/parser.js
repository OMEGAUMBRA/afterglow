import { SCENE_VERSION } from './daily-scenes.js?v=183';
import { URL_RE, stripUrls, isLinkOnlyText } from './url-utils.js';
export { URL_RE, stripUrls, isLinkOnlyText };
import { recoverInstagramNames, isInstagramPlaceholder } from './instagram-names.js?v=154';
import { buildConversationChapters, CHAPTERS_VERSION } from './conversation-chapters.js';
// Client-side WhatsApp & Instagram chat parser, lazy media indexer, and deterministic skeleton builder.
import { analyzeDayBehavior, buildLocalArc, computeDayMatrices, rateFromMatrices, detectChatMode } from './reader.js?v=284';

const SYSTEM_RE = /^(?:Messages and calls are end-to-end encrypted|You created group|You changed the (?:subject|group|icon)|.+ added .+ to the group|.+ left$|.+ removed .+|.+ changed the subject|.+ changed this group|Waiting for this message|This message was deleted|You deleted this message|Missed (?:voice|video) call)/i;
const OMITTED_MEDIA_RE = /^(?:<Media omitted>|image omitted|video omitted|audio omitted|sticker omitted|GIF omitted|document omitted)$/i;
const MEDIA_ATTACH_RE = /(?:<attached:\s*([^>]+)>|(.+?\.(?:jpg|jpeg|png|webp|gif|mp4|mov|opus|ogg|m4a|mp3|heic|pdf))\s*\(file attached\))/i;
const isJunkPath = (p) => /(?:^|\/)__MACOSX(?:\/|$)|(?:^|\/)\._/i.test(String(p || ''));

export const isLateNightHour = (h) => h >= 0 && h <= 4;

export function summarizePeakHour(hourCounts) {
  if (!hourCounts?.length) return null;
  const max = Math.max(...hourCounts);
  if (max <= 0) return null;
  const tied = [];
  for (let h = 0; h < hourCounts.length; h++) {
    if (hourCounts[h] === max) tied.push(`${String(h).padStart(2, '0')}:00`);
  }
  return { hour: Number(tied[0].slice(0, 2)), label: tied[0], count: max, tiedCount: tied.length, tiedLabels: tied };
}

const PHRASES = [
  { label: 'love you / ily', re: /\b(?:(?:i\s+)?love\s+(?:you|u)|ily+)\b/i },
  { label: 'miss you', re: /\b(?:miss\s+you|miss\s+u)\b/i },
  { label: 'sorry', re: /\bsorry\b/i },
  { label: 'promise', re: /\bpromise\b/i },
  { label: 'trust', re: /\btrust\b/i },
  { label: 'sleep / nighty', re: /\b(?:good\s*night|goodnight|nighty|gn|sleep\s+well)\b/i },
];

const EMOJI_RE = /[\p{Extended_Pictographic}]/gu;

export function decodeMetaText(str) {
  if (typeof str !== 'string') return '';
  if (!/[\u00c2-\u00f4]/.test(str)) return str;
  try {
    const bytes = new Uint8Array([...str].map((c) => c.charCodeAt(0) & 0xff));
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return str;
  }
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function toIsoDate(year, month, day) {
  const y = year < 100 ? 2000 + year : year;
  return `${y}-${pad2(month)}-${pad2(day)}`;
}

function parseTime12or24(timeStr, ampm) {
  const parts = String(timeStr || '').split(/[:.]/).map(Number);
  let h = parts[0] || 0;
  const m = parts[1] || 0;
  if (ampm) {
    const up = String(ampm).replace(/[.\s\u00a0\u202f]/g, '').toUpperCase();
    if (up === 'PM' && h < 12) h += 12;
    if (up === 'AM' && h === 12) h = 0;
  }
  return { h, m, hhmm: `${pad2(h)}:${pad2(m)}` };
}

function parseWaDate(dStr, order = 'auto') {
  const clean = dStr.trim();
  const [p1, p2, p3] = clean.split(/[./-]/).map(Number);
  if (!p1 || !p2 || !p3) return null;
  if (p1 > 1900) return p2 <= 12 && p3 <= 31 ? toIsoDate(p1, p2, p3) : null;
  if (order === 'MDY') return p1 <= 12 && p2 <= 31 ? toIsoDate(p3, p1, p2) : null;
  if (order === 'DMY') return p2 <= 12 && p1 <= 31 ? toIsoDate(p3, p2, p1) : null;
  if (p2 > 12) return toIsoDate(p3, p1, p2);
  return toIsoDate(p3, p2, p1);
}

export function detectWaDateAmbiguity(text) {
  const lines = String(text || '').replace(/\r\n?/g, '\n').replace(WA_BIDI_RE, '').split('\n');
  const lineRe = /^\[?(\d{1,4}[./-]\d{1,2}[./-]\d{2,4})(?:,?\s+(?:at\s+)?)\d{1,2}[:.]\d{2}/i;
  let sawP1Over12 = false;
  let sawP2Over12 = false;
  let sawYmd = false;
  const samples = new Set();

  for (let i = 0; i < lines.length && i < 600; i++) {
    const m = lineRe.exec(lines[i]);
    if (!m) continue;
    const [p1, p2] = m[1].split(/[./-]/).map(Number);
    if (!p1 || !p2) continue;
    if (p1 > 1900) { sawYmd = true; break; }
    if (p1 > 12) sawP1Over12 = true;
    if (p2 > 12) sawP2Over12 = true;
    if (p1 <= 12 && p2 <= 12 && p1 !== p2 && samples.size < 3) samples.add(m[1]);
  }

  if (sawYmd) return { ambiguous: false, inferred: 'YMD', samples: [] };
  if (sawP2Over12 && !sawP1Over12) return { ambiguous: false, inferred: 'MDY', samples: [] };
  if (sawP1Over12 && !sawP2Over12) return { ambiguous: false, inferred: 'DMY', samples: [] };
  if (!sawP1Over12 && !sawP2Over12 && samples.size >= 1) {
    return { ambiguous: true, inferred: 'DMY', samples: [...samples] };
  }
  return { ambiguous: false, inferred: 'DMY', samples: [] };
}

const WA_IOS_RE = /^\[(\d{1,4}[./-]\d{1,2}[./-]\d{2,4})(?:,?\s+(?:at\s+)?)(\d{1,2}[:.]\d{2}(?::\d{2})?)\s*(a\.?\s*m\.?|p\.?\s*m\.?)?\]\s+([^:]+):\s*(.*)$/i;
const WA_AND_RE = /^(\d{1,4}[./-]\d{1,2}[./-]\d{2,4})(?:,?\s+(?:at\s+)?)(\d{1,2}[:.]\d{2}(?::\d{2})?)\s*(a\.?\s*m\.?|p\.?\s*m\.?)?\s+[-–—]\s+([^:]+):\s*(.*)$/i;
const WA_BIDI_RE = /[\u200b\u200e\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/g;

export function createWhatsAppLineParser(dateOrder = 'auto') {
  let resolvedOrder = dateOrder === 'auto' ? null : dateOrder;
  let pending = dateOrder === 'auto' ? [] : null;
  const messages = [];

  const consumeLine = (rawLine) => {
    const raw = String(rawLine || '').replace(/\r$/, '').replace(WA_BIDI_RE, '');
    const m = WA_IOS_RE.exec(raw) || WA_AND_RE.exec(raw);
    if (m) {
      const date = parseWaDate(m[1], resolvedOrder || 'DMY');
      if (!date) return;
      const { h, hhmm } = parseTime12or24(m[2], m[3]);
      const sender = m[4].trim();
      const body = m[5].trim();
      if (SYSTEM_RE.test(body)) return;
      if (OMITTED_MEDIA_RE.test(body)) {
        const low = body.toLowerCase();
        const mediaKind = low.includes('audio') ? 'audio' : low.includes('sticker') ? 'sticker' : low.includes('video') ? 'video' : 'omitted';
        messages.push({ date, hour: h, time: hhmm, sender, text: body, mediaFile: null, mediaKind, isMediaOnly: true });
        return;
      }
      const att = MEDIA_ATTACH_RE.exec(body);
      const mediaFile = att ? (att[1] || att[2]).trim() : null;
      messages.push({ date, hour: h, time: hhmm, sender, text: body, mediaFile, mediaKind: mediaFile ? 'attachment' : null, isMediaOnly: false });
    } else if (messages.length > 0 && raw.trim()) {
      const prev = messages[messages.length - 1];
      if (!prev.isMediaOnly) prev.text = `${prev.text}\n${raw.trim()}`;
    }
  };

  const flushPending = () => {
    if (!pending) return;
    const head = pending;
    pending = null;
    if (!resolvedOrder) resolvedOrder = detectWaDateAmbiguity(head.join('\n')).inferred;
    for (const l of head) consumeLine(l);
  };

  return {
    pushLine(line) {
      if (pending) {
        pending.push(line);
        if (pending.length >= 600) flushPending();
        return;
      }
      consumeLine(line);
    },
    finalize() {
      flushPending();
      return messages;
    },
    getMessages() {
      return messages;
    },
  };
}

export function parseWhatsAppText(text, dateOrder = 'auto') {
  const parser = createWhatsAppLineParser(dateOrder);
  const lines = String(text || '').replace(/\r\n/g, '\n').split('\n');
  for (const line of lines) parser.pushLine(line);
  return parser.finalize();
}

export async function parseWhatsAppStream(readableStream, dateOrder = 'auto', onProgress = null) {
  const reader = readableStream.getReader();
  const parser = createWhatsAppLineParser(dateOrder);
  let decoder = null;
  let pendingFirstByte = null;
  let carry = '';
  let bytesRead = 0;
  let linesRead = 0;
  let lastProgressAt = 0;
  const headLines = [];

  const emitProgress = (force = false) => {
    if (typeof onProgress !== 'function') return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (!force && now - lastProgressAt < 80) return;
    lastProgressAt = now;
    onProgress({ bytesRead, linesRead, messagesRead: parser.getMessages().length });
  };

  const feedText = (chunkText) => {
    if (!chunkText) return;
    const combined = (carry + chunkText).replace(/\r\n?/g, '\n');
    const parts = combined.split('\n');
    carry = parts.pop() || '';
    for (let i = 0; i < parts.length; i++) {
      const line = parts[i];
      if (headLines.length < 600) headLines.push(line);
      parser.pushLine(line);
      linesRead++;
    }
    emitProgress(false);
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (!value || !value.byteLength) continue;
      let bytes = value instanceof Uint8Array ? value : new Uint8Array(value);
      bytesRead += bytes.byteLength;

      if (!decoder) {
        if (pendingFirstByte !== null) {
          const merged = new Uint8Array(1 + bytes.byteLength);
          merged[0] = pendingFirstByte;
          merged.set(bytes, 1);
          bytes = merged;
          pendingFirstByte = null;
        } else if (bytes.byteLength === 1 && (bytes[0] === 0xff || bytes[0] === 0xfe)) {
          pendingFirstByte = bytes[0];
          continue;
        }
        let encoding = 'utf-8';
        if (bytes.byteLength >= 2) {
          if (bytes[0] === 0xff && bytes[1] === 0xfe) encoding = 'utf-16le';
          else if (bytes[0] === 0xfe && bytes[1] === 0xff) encoding = 'utf-16be';
        }
        decoder = new TextDecoder(encoding);
      }

      feedText(decoder.decode(bytes, { stream: true }));
    }

    if (pendingFirstByte !== null) {
      if (!decoder) decoder = new TextDecoder('utf-8');
      feedText(decoder.decode(new Uint8Array([pendingFirstByte]), { stream: true }));
      pendingFirstByte = null;
    }
    if (decoder) {
      feedText(decoder.decode());
    }
    if (carry) {
      if (headLines.length < 600) headLines.push(carry);
      parser.pushLine(carry);
      linesRead++;
      carry = '';
    }
  } finally {
    try { reader.releaseLock(); } catch {}
  }

  const messages = parser.finalize();
  emitProgress(true);
  const dateAmbiguity = dateOrder === 'auto'
    ? detectWaDateAmbiguity(headLines.join('\n'))
    : { ambiguous: false, inferred: dateOrder, samples: [] };
  return { messages, dateAmbiguity };
}

export function zipEntryToStream(entry) {
  return new ReadableStream({
    start(controller) {
      const stream = entry.internalStream('uint8array');
      stream
        .on('data', (chunk) => {
          controller.enqueue(chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk));
        })
        .on('error', (err) => controller.error(err))
        .on('end', () => controller.close())
        .resume();
    },
  });
}

export function parseInstagramJson(jsonItems) {
  const list = Array.isArray(jsonItems) ? jsonItems : [jsonItems];
  const rawMsgs = [];
  for (const data of list) {
    if (!data || !Array.isArray(data.messages)) continue;
    for (const item of data.messages) {
      if (!item.timestamp_ms || !item.sender_name) continue;
      const d = new Date(item.timestamp_ms);
      const date = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
      const hour = d.getHours();
      const time = `${pad2(hour)}:${pad2(d.getMinutes())}`;
      const sender = decodeMetaText(item.sender_name).replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g, '').trim();
      if (!sender) continue;
      const text = decodeMetaText(item.content || '');
      let mediaFile = null;
      let mediaKind = null;
      if (Array.isArray(item.photos) && item.photos[0]?.uri) {
        mediaFile = String(item.photos[0].uri).replace(/^\/+/, '');
        mediaKind = 'photo';
      } else if (Array.isArray(item.audio_files) && item.audio_files.length) {
        mediaKind = 'audio';
      } else if (item.sticker?.uri) {
        mediaKind = 'sticker';
      } else if (Array.isArray(item.videos) && item.videos.length) {
        mediaKind = 'video';
      } else if (item.share?.link) {
        mediaKind = 'shared_link';
      }
      if (!text && !mediaFile && !mediaKind) continue;
      const fallbackLabel = mediaKind === 'audio' ? '[Voice note]' : mediaKind === 'sticker' ? '[Sticker]' : mediaKind === 'video' ? '[Video]' : mediaKind === 'shared_link' ? `[Shared post/reel: ${item.share.link}]` : '[Photo]';
      rawMsgs.push({
        ts: item.timestamp_ms,
        date,
        hour,
        time,
        sender,
        text: text || fallbackLabel,
        mediaFile,
        mediaKind,
        isMediaOnly: !text,
      });
    }
  }
  rawMsgs.sort((a, b) => a.ts - b.ts);
  const messages = rawMsgs.map(({ ts, ...rest }) => rest);
  const metadata = list.filter(Boolean).map(data => ({
    title: data.title ? decodeMetaText(data.title) : '',
    participants: Array.isArray(data.participants)
      ? data.participants.map(p => ({ name: decodeMetaText(typeof p === 'string' ? p : p?.name || '') }))
      : []
  }));
  return recoverInstagramNames(messages, metadata).messages;
}

export function parseTelegramJson(data) {
  if (!data || !Array.isArray(data.messages)) return [];
  const rawMsgs = [];
  for (const item of data.messages) {
    if (!item || item.type !== 'message' || !item.date) continue;
    const sender = String(item.from || item.actor || 'Unknown').trim();
    const text = Array.isArray(item.text)
      ? item.text.map((part) => (typeof part === 'string' ? part : (part?.text || ''))).join('').trim()
      : String(item.text || '').trim();
    const mediaKind = item.media_type === 'voice_message' ? 'audio'
      : item.media_type === 'sticker' ? 'sticker'
      : item.media_type === 'video_file' ? 'video'
      : item.photo ? 'photo'
      : null;
    if (!text && !mediaKind) continue;
    const d = new Date(item.date);
    if (Number.isNaN(d.getTime())) continue;
    const date = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
    const hour = d.getHours();
    const time = `${pad2(hour)}:${pad2(d.getMinutes())}`;
    const fallbackLabel = mediaKind === 'audio' ? '[Voice note]' : mediaKind === 'sticker' ? '[Sticker]' : mediaKind === 'video' ? '[Video]' : '[Photo]';
    rawMsgs.push({ ts: d.getTime(), date, hour, time, sender, text: text || fallbackLabel, mediaFile: null, mediaKind, isMediaOnly: !text });
  }
  rawMsgs.sort((a, b) => a.ts - b.ts);
  return rawMsgs.map(({ ts, ...rest }) => rest);
}

export function parseSnapchatJson(data) {
  const rows = [];
  const collect = (arr, fallbackPeer = '') => {
    if (!Array.isArray(arr)) return;
    for (const item of arr) {
      if (!item || typeof item !== 'object') continue;
      const created = item.Created || item.created || '';
      const sender = String(item.From || item.from || fallbackPeer || 'Unknown').trim();
      const rawText = String(item.Content || item.content || item.Text || '').trim();
      const mt = String(item['Media Type'] || item.media_type || '').toUpperCase();
      if (!created) continue;
      const d = new Date(String(created).replace(' UTC', 'Z').replace(' ', 'T'));
      if (Number.isNaN(d.getTime())) continue;
      const mediaKind = mt.includes('AUDIO') ? 'audio'
        : mt.includes('STICKER') ? 'sticker'
        : mt.includes('VIDEO') ? 'video'
        : mt.includes('IMAGE') || mt.includes('MEDIA') ? 'photo'
        : null;
      if (!rawText && !mediaKind) continue;
      const date = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
      const hour = d.getHours();
      const time = `${pad2(hour)}:${pad2(d.getMinutes())}`;
      const fallbackLabel = mediaKind === 'audio' ? '[Voice note]' : mediaKind === 'sticker' ? '[Sticker]' : mediaKind === 'video' ? '[Video]' : '[Snap/Media]';
      rows.push({ ts: d.getTime(), date, hour, time, sender, text: rawText || fallbackLabel, mediaFile: null, mediaKind, isMediaOnly: !rawText });
    }
  };
  if (Array.isArray(data)) {
    collect(data);
  } else if (data && typeof data === 'object') {
    for (const [k, v] of Object.entries(data)) {
      if (Array.isArray(v)) collect(v, k);
    }
  }
  rows.sort((a, b) => a.ts - b.ts);
  return rows.map(({ ts, ...rest }) => rest);
}

function parseDiscordJson(data) {
  const list = Array.isArray(data?.messages) ? data.messages : [];
  const rows = [];
  for (const item of list) {
    if (!item || !item.timestamp || !item.author) continue;
    const text = String(item.content || '').trim();
    const hasAtt = Array.isArray(item.attachments) && item.attachments.length > 0;
    if (!text && !hasAtt) continue;
    const d = new Date(item.timestamp);
    if (Number.isNaN(d.getTime())) continue;
    const date = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
    const hour = d.getHours();
    const time = `${pad2(hour)}:${pad2(d.getMinutes())}`;
    const sender = String(item.author.nickname || item.author.name || item.author.username || 'Unknown').trim();
    rows.push({ ts: d.getTime(), date, hour, time, sender, text: text || '[Attachment]', mediaFile: null, mediaKind: hasAtt ? 'photo' : null, isMediaOnly: !text });
  }
  rows.sort((a, b) => a.ts - b.ts);
  return rows.map(({ ts, ...rest }) => rest);
}

function parseMessengerE2eeJson(data) {
  const list = Array.isArray(data?.messages) ? data.messages : [];
  const rows = [];
  for (const item of list) {
    if (!item || !(item.senderName || item.sender_name) || !item.timestamp) continue;
    const text = String(item.text || item.content || '').trim();
    const hasMedia = Array.isArray(item.media) && item.media.length > 0;
    if (!text && !hasMedia) continue;
    const rawTs = Number(item.timestamp);
    const ms = Number.isFinite(rawTs) ? (rawTs > 1e12 ? rawTs : rawTs * 1000) : Date.parse(item.timestamp);
    if (!Number.isFinite(ms)) continue;
    const d = new Date(ms);
    const date = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
    const hour = d.getHours();
    const time = `${pad2(hour)}:${pad2(d.getMinutes())}`;
    const sender = decodeMetaText(String(item.senderName || item.sender_name || 'Unknown')).trim();
    rows.push({ ts: ms, date, hour, time, sender, text: decodeMetaText(text) || '[Media]', mediaFile: null, mediaKind: hasMedia ? 'photo' : null, isMediaOnly: !text });
  }
  rows.sort((a, b) => a.ts - b.ts);
  return rows.map(({ ts, ...rest }) => rest);
}

function parseSmsXml(xmlText) {
  const rows = [];
  const re = /<sms\b([^>]+?)\/?\s*>/gi;
  const attr = (str, name) => {
    const m = new RegExp(`\\b${name}="([^"]*)"`, 'i').exec(str);
    return m ? decodeHtmlEntities(m[1]) : '';
  };
  let m;
  while ((m = re.exec(xmlText)) !== null) {
    const a = m[1];
    const body = attr(a, 'body').trim();
    const rawDate = Number(attr(a, 'date'));
    if (!body || !Number.isFinite(rawDate)) continue;
    const type = attr(a, 'type');
    const contact = attr(a, 'contact_name') || attr(a, 'address') || 'Contact';
    const sender = type === '2' ? 'You' : (contact === '(Unknown)' ? (attr(a, 'address') || 'Contact') : contact);
    const d = new Date(rawDate);
    if (Number.isNaN(d.getTime())) continue;
    const date = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
    const hour = d.getHours();
    const time = `${pad2(hour)}:${pad2(d.getMinutes())}`;
    rows.push({ ts: rawDate, date, hour, time, sender, text: body, mediaFile: null, mediaKind: null, isMediaOnly: false });
  }
  rows.sort((a, b) => a.ts - b.ts);
  return rows.map(({ ts, ...rest }) => rest);
}

function parseAutoJson(parsed) {
  const list = Array.isArray(parsed) ? parsed : [parsed];
  const first = list[0];
  if (first && Array.isArray(first.chats?.list) && first.chats.list.length) {
    const picked = first.chats.list.slice().sort((a, b) => (b?.messages?.length || 0) - (a?.messages?.length || 0))[0];
    const tgMsgs = parseTelegramJson(picked);
    if (tgMsgs.length) return { source: 'telegram', messages: tgMsgs };
  }
  if (first && Array.isArray(first.messages) && first.messages.some((m) => m?.timestamp_ms)) {
    return { source: 'instagram', messages: parseInstagramJson(list) };
  }
  if (first && Array.isArray(first.messages) && first.messages.some((m) => m?.author?.name || m?.author?.username)) {
    const dcMsgs = parseDiscordJson(first);
    if (dcMsgs.length) return { source: 'discord', messages: dcMsgs };
  }
  if (first && Array.isArray(first.messages) && first.messages.some((m) => m?.senderName && m?.timestamp)) {
    const meMsgs = parseMessengerE2eeJson(first);
    if (meMsgs.length) return { source: 'instagram', messages: meMsgs };
  }
  if (first && Array.isArray(first.messages) && first.messages.some((m) => m?.type === 'message' || (m?.from && m?.date))) {
    return { source: 'telegram', messages: parseTelegramJson(first) };
  }
  // Handle multiple uploaded Snapchat JSON container objects cleanly
  const snapAll = [];
  for (const el of list) {
    const got = parseSnapchatJson(el);
    if (got.length) snapAll.push(...got);
  }
  if (snapAll.length) return { source: 'snapchat', messages: snapAll };
  return { source: 'instagram', messages: parseInstagramJson(list) };
}

export function createLazyMediaIndex(zipEntries = {}, allowedPrefix = '') {
  const norm = (p) => String(p || '').replace(/^\/+/, '').replace(/\\/g, '/').toLowerCase();
  const scope = norm(allowedPrefix).replace(/\/+$/, '');
  const byFull = new Map();
  const byBase = new Map();
  const urlCache = new Map();
  const isMedia = (p) => /\.(jpg|jpeg|png|webp|gif|mp4|mov)$/i.test(p);

  for (const [fullPath, entry] of Object.entries(zipEntries)) {
    if (entry.dir || isJunkPath(fullPath)) continue;
    const fullNorm = norm(fullPath);
    if (scope && !fullNorm.startsWith(`${scope}/`)) continue;
    if (!isMedia(fullNorm)) continue;
    byFull.set(fullNorm, entry);
    const base = fullNorm.split('/').pop();
    if (!byBase.has(base)) byBase.set(base, entry);
  }

  const resolveKey = (filename) => {
    if (!filename) return null;
    const k = norm(filename);
    if (byFull.has(k)) return { cacheKey: k, entry: byFull.get(k) };
    for (const [fullNorm, entry] of byFull.entries()) {
      if (fullNorm.endsWith(`/${k}`)) return { cacheKey: fullNorm, entry };
    }
    const base = k.split('/').pop();
    if (byBase.has(base)) return { cacheKey: base, entry: byBase.get(base) };
    return null;
  };

  return {
    count: byFull.size,
    has(filename) {
      return Boolean(resolveKey(filename));
    },
    async getUrl(filename) {
      const resolved = resolveKey(filename);
      if (!resolved) return null;
      if (urlCache.has(resolved.cacheKey)) return urlCache.get(resolved.cacheKey);
      const blob = await resolved.entry.async('blob');
      const url = URL.createObjectURL(blob);
      urlCache.set(resolved.cacheKey, url);
      return url;
    },
    async exportBlobs(maxBytes = 45 * 1024 * 1024) {
      const out = [];
      let total = 0;
      for (const [fullNorm, entry] of byFull.entries()) {
        if (!/\.(jpg|jpeg|png|webp|gif)$/i.test(fullNorm)) continue;
        const blob = await entry.async('blob');
        if (total + (blob?.size || 0) > maxBytes) break;
        total += blob?.size || 0;
        out.push({ key: fullNorm, blob });
      }
      return out;
    },
    revokeAll() {
      for (const url of urlCache.values()) URL.revokeObjectURL(url);
      urlCache.clear();
    },
  };
}

const MAX_UPLOAD_BYTES = 120 * 1024 * 1024;
const MAX_LARGE_ZIP_BYTES = 2 * 1024 * 1024 * 1024;
const MAX_ZIP_ENTRIES = 5000;
const MAX_ZIP_UNCOMPRESSED_BYTES = 150 * 1024 * 1024;

function zipMimeType(name) {
  const lower = String(name || '').toLowerCase();
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.mp4')) return 'video/mp4';
  if (lower.endsWith('.mov')) return 'video/quicktime';
  if (lower.endsWith('.json')) return 'application/json';
  if (lower.endsWith('.txt')) return 'text/plain';
  return 'application/octet-stream';
}

async function inflateRawStream(stream) {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('This browser cannot stream-decompress large .zip files. Export without media.');
  }
  return stream.pipeThrough(new DecompressionStream('deflate-raw'));
}

export async function readZipDirectory(file) {
  if (!file || typeof file.slice !== 'function') {
    throw new Error('Streaming .zip reading is unavailable for this file.');
  }
  const size = file.size;
  if (size < 22) throw new Error(`"${file.name}" is not a valid .zip archive.`);
  const tailLen = Math.min(size, 65557);
  const tailBuf = new Uint8Array(await file.slice(size - tailLen, size).arrayBuffer());
  const tailView = new DataView(tailBuf.buffer, tailBuf.byteOffset, tailBuf.byteLength);

  let eocdPos = -1;
  for (let i = tailBuf.length - 22; i >= 0; i--) {
    if (tailView.getUint32(i, true) === 0x06054b50) {
      const commentLen = tailView.getUint16(i + 20, true);
      if (i + 22 + commentLen === tailBuf.length) {
        eocdPos = i;
        break;
      }
    }
  }
  if (eocdPos < 0) throw new Error(`"${file.name}" is not a valid .zip archive (missing central directory).`);

  const totalEntries = tailView.getUint16(eocdPos + 10, true);
  const cdSize = tailView.getUint32(eocdPos + 12, true);
  const cdOffset = tailView.getUint32(eocdPos + 16, true);
  if (totalEntries === 0xffff || cdSize === 0xffffffff || cdOffset === 0xffffffff) {
    throw new Error('ZIP64 archives are not supported yet. Export the chat without media.');
  }
  if (totalEntries > MAX_ZIP_ENTRIES) {
    throw new Error(`Archive contains too many files (${totalEntries} > ${MAX_ZIP_ENTRIES}). Export without media.`);
  }
  if (cdOffset + cdSize > size) {
    throw new Error(`"${file.name}" appears truncated or corrupted.`);
  }

  const cdBuf = new Uint8Array(await file.slice(cdOffset, cdOffset + cdSize).arrayBuffer());
  const cdView = new DataView(cdBuf.buffer, cdBuf.byteOffset, cdBuf.byteLength);
  const decoder = new TextDecoder('utf-8');
  const files = {};
  let pos = 0;

  for (let i = 0; i < totalEntries && pos + 46 <= cdBuf.length; i++) {
    if (cdView.getUint32(pos, true) !== 0x02014b50) break;
    const flags = cdView.getUint16(pos + 8, true);
    const method = cdView.getUint16(pos + 10, true);
    const compSize = cdView.getUint32(pos + 20, true);
    const uncompSize = cdView.getUint32(pos + 24, true);
    const nameLen = cdView.getUint16(pos + 28, true);
    const extraLen = cdView.getUint16(pos + 30, true);
    const commentLen = cdView.getUint16(pos + 32, true);
    const localHeaderOffset = cdView.getUint32(pos + 42, true);
    const name = decoder.decode(cdBuf.subarray(pos + 46, pos + 46 + nameLen));
    pos += 46 + nameLen + extraLen + commentLen;
    if (!name || isJunkPath(name)) continue;
    const dir = name.endsWith('/');
    if (!dir && (flags & 1) && /\.(txt|json|html?|xml)$/i.test(name)) {
      throw new Error('This .zip archive is password-protected. Export without a password and try again.');
    }

    const getDataRange = async () => {
      const hdr = new Uint8Array(await file.slice(localHeaderOffset, localHeaderOffset + 30).arrayBuffer());
      const hv = new DataView(hdr.buffer, hdr.byteOffset, hdr.byteLength);
      if (hdr.length < 30 || hv.getUint32(0, true) !== 0x04034b50) {
        throw new Error(`Corrupted .zip entry: ${name}`);
      }
      const lNameLen = hv.getUint16(26, true);
      const lExtraLen = hv.getUint16(28, true);
      const start = localHeaderOffset + 30 + lNameLen + lExtraLen;
      return { start, end: start + compSize };
    };

    const makeStream = async () => {
      const { start, end } = await getDataRange();
      const rawSlice = file.slice(start, end);
      if (method === 0) return rawSlice.stream();
      if (method === 8) return inflateRawStream(rawSlice.stream());
      throw new Error(`Unsupported compression method (${method}) for ${name}.`);
    };

    const readBytes = async () => {
      const { start, end } = await getDataRange();
      const rawSlice = file.slice(start, end);
      if (method === 0) return new Uint8Array(await rawSlice.arrayBuffer());
      if (method === 8) {
        const inflated = await inflateRawStream(rawSlice.stream());
        return new Uint8Array(await new Response(inflated).arrayBuffer());
      }
      throw new Error(`Unsupported compression method (${method}) for ${name}.`);
    };

    files[name] = {
      dir,
      _data: { uncompressedSize: uncompSize },
      async async(type) {
        if (type === 'blob') {
          const mime = zipMimeType(name);
          if (method === 0) {
            const { start, end } = await getDataRange();
            return file.slice(start, end, mime);
          }
          const bytes = await readBytes();
          return new Blob([bytes], { type: mime });
        }
        const bytes = await readBytes();
        if (type === 'string') return decoder.decode(bytes);
        return bytes;
      },
      internalStream() {
        const listeners = { data: [], error: [], end: [] };
        let started = false;
        const api = {
          on(evt, fn) {
            if (listeners[evt]) listeners[evt].push(fn);
            return api;
          },
          resume() {
            if (started) return api;
            started = true;
            (async () => {
              try {
                const stream = await makeStream();
                const reader = stream.getReader();
                while (true) {
                  const { value, done } = await reader.read();
                  if (done) break;
                  if (value) for (const fn of listeners.data) fn(value);
                }
                for (const fn of listeners.end) fn();
              } catch (err) {
                for (const fn of listeners.error) fn(err);
              }
            })();
            return api;
          },
        };
        return api;
      },
    };
  }
  return { files, streaming: true };
}

export async function parseFromUrl(url, JSZipLib) {
  const clean = String(url || '').trim();
  let parsed;
  try { parsed = new URL(clean); } catch { throw new Error('Enter a valid https:// link to a .txt, .json, or .zip export.'); }
  const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLocal)) {
    throw new Error('Only https:// links are allowed (http:// is allowed only on localhost).');
  }
  // Convert GitHub blob URLs to raw.githubusercontent.com automatically
  const rawUrl = parsed.toString().replace(/^https:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/(.+)$/, 'https://raw.githubusercontent.com/$1/$2/$3');
  const signal = typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(20000) : undefined;
  const res = await fetch(rawUrl, signal ? { signal } : undefined);
  if (!res.ok) throw new Error(`Could not fetch link (HTTP ${res.status}).`);
  const contentLen = Number(res.headers?.get?.('content-length') || 0);
  if (contentLen > MAX_UPLOAD_BYTES) throw new Error('Remote file exceeds the 120 MB limit.');
  const name = rawUrl.split('?')[0].split('/').pop() || 'chat.txt';
  const blob = await res.blob();
  if (blob.size > MAX_UPLOAD_BYTES) throw new Error('Remote file exceeds the 120 MB limit.');
  const file = new File([blob], name, { type: blob.type || 'text/plain' });
  return parseUploadedFiles([file], JSZipLib);
}

function decodeHtmlEntities(str) {
  return String(str || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0*39;|&#x0*27;|&apos;/gi, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => {
      const code = Number(n);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => {
      const code = parseInt(h, 16);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : '';
    })
    .trim();
}

function parseMetaDateMs(raw) {
  const clean = decodeHtmlEntities(raw).replace(/\s+/g, ' ').replace(/\b(\d{1,2})\s+([A-Za-z]{3,})\s+(\d{4})\b/, '$2 $1, $3');
  const d = new Date(clean);
  if (!Number.isNaN(d.getTime())) return d.getTime();
  // Fallback for "Nov 28, 2026 2:14 am" or "28 Nov 2026 at 02:14"
  const m = /([A-Za-z]{3,9})\s+(\d{1,2}),?\s+(\d{4})(?:,?\s+(?:at\s+)?(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm)?)?/i.exec(clean);
  if (!m) return NaN;
  let hh = Number(m[4] || 0);
  const mm = Number(m[5] || 0);
  const ap = (m[6] || '').toLowerCase();
  if (ap === 'pm' && hh < 12) hh += 12;
  if (ap === 'am' && hh === 12) hh = 0;
  const fallback = new Date(`${m[1]} ${m[2]}, ${m[3]} ${pad2(hh)}:${pad2(mm)}:00`);
  return fallback.getTime();
}

export function parseInstagramHtml(htmlItems) {
  const list = Array.isArray(htmlItems) ? htmlItems : [htmlItems];
  const rawMsgs = [];
  const blockSplitRe = /<div\b[^>]*class="[^"]*\bpam\b[^"]*\buiBoxWhite\b[^"]*"[^>]*>/i;
  const senderRe = /<(?:h2|div)\b[^>]*class="[^"]*(?:_2pio|_a6-h)[^"]*"[^>]*>([\s\S]*?)<\/(?:h2|div)>/i;
  const bodyRe = /<div\b[^>]*class="[^"]*(?:_2let|_a6-p)[^"]*"[^>]*>([\s\S]*?)<\/div>\s*<\/div>|<div\b[^>]*class="[^"]*(?:_2let|_a6-p)[^"]*"[^>]*>([\s\S]*?)<\/div>/i;
  const timeRe = /<div\b[^>]*class="[^"]*(?:_2lem|_a6-o)[^"]*"[^>]*>([\s\S]*?)<\/div>/i;
  const titleRe = /<title[^>]*>([\s\S]*?)<\/title>/i;
  const metadata = [];

  for (const html of list) {
    const src = String(html || '');
    if (!src) continue;
    const tMatch = titleRe.exec(src);
    if (tMatch) metadata.push({ title: decodeHtmlEntities(tMatch[1]), participants: [] });
    const parts = src.split(blockSplitRe);
    for (let i = 1; i < parts.length; i++) {
      const chunk = parts[i].slice(0, 12000);
      const sm = senderRe.exec(chunk);
      const tm = timeRe.exec(chunk);
      if (!sm || !tm) continue;
      const sender = decodeHtmlEntities(sm[1]).replace(WA_BIDI_RE, '').trim();
      const ts = parseMetaDateMs(tm[1]);
      if (!sender || Number.isNaN(ts)) continue;
      const bm = bodyRe.exec(chunk);
      const bodyRaw = bm ? (bm[1] ?? bm[2] ?? '') : '';
      let mediaFile = null;
      let mediaKind = null;
      const imgM = /<img\b[^>]*src="([^"]+)"/i.exec(bodyRaw);
      const vidM = /<video\b[^>]*src="([^"]+)"/i.exec(bodyRaw);
      const audM = /<audio\b[^>]*src="([^"]+)"/i.exec(bodyRaw);
      if (imgM) { mediaFile = imgM[1].replace(/^\/+/, ''); mediaKind = 'photo'; }
      else if (vidM) { mediaKind = 'video'; }
      else if (audM) { mediaKind = 'audio'; }
      const text = decodeHtmlEntities(bodyRaw);
      if (!text && !mediaFile && !mediaKind) continue;
      const d = new Date(ts);
      const date = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
      const hour = d.getHours();
      const time = `${pad2(hour)}:${pad2(d.getMinutes())}`;
      const fallbackLabel = mediaKind === 'audio' ? '[Voice note]' : mediaKind === 'video' ? '[Video]' : '[Photo]';
      rawMsgs.push({ ts, date, hour, time, sender, text: text || fallbackLabel, mediaFile, mediaKind, isMediaOnly: !text });
    }
  }
  rawMsgs.sort((a, b) => a.ts - b.ts);
  const messages = rawMsgs.map(({ ts, ...rest }) => rest);
  return recoverInstagramNames(messages, metadata).messages;
}

function normalizeUploadExt(name) {
  const cleaned = String(name || '')
    .trim()
    .toLowerCase()
    .replace(/\s*\(\d+\)\s*$/, '')
    .replace(/[\s.]+$/, '');
  const m = /\.(zip|txt|text|log|md|json|html?|crypt\d+|db|rar|7z|tar|gz|pdf|docx?|xlsx?|png|jpe?g|gif|webp|heic|mp4|mov|mp3|ogg|opus|m4a|vcf)$/.exec(cleaned);
  return m ? m[1] : '';
}

function parseJsonText(raw) {
  return JSON.parse(String(raw || '').replace(/^\uFEFF/, ''));
}

function isPkZipMagic(buf) {
  return buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b &&
    ((buf[2] === 0x03 && buf[3] === 0x04) || (buf[2] === 0x05 && buf[3] === 0x06) || (buf[2] === 0x07 && buf[3] === 0x08));
}

function hasUtf16Bom(buf) {
  return buf.length >= 2 && ((buf[0] === 0xff && buf[1] === 0xfe) || (buf[0] === 0xfe && buf[1] === 0xff));
}

function describeUnsupportedBinary(name, ext, buf) {
  if (/^crypt\d+$/.test(ext) || ext === 'db' || /\.crypt\d+/i.test(name)) {
    return `"${name}" is an encrypted WhatsApp backup database. Afterglow can't unlock those — open the chat in WhatsApp, tap ⋮ → More → Export chat, and drop that .zip or .txt file.`;
  }
  const isRar = ext === 'rar' || (buf.length >= 4 && buf[0] === 0x52 && buf[1] === 0x61 && buf[2] === 0x72 && buf[3] === 0x21);
  const is7z = ext === '7z' || (buf.length >= 2 && buf[0] === 0x37 && buf[1] === 0x7a);
  const isGz = ext === 'gz' || (buf.length >= 2 && buf[0] === 0x1f && buf[1] === 0x8b);
  if (isRar || is7z || ext === 'tar' || isGz) {
    return `"${name}" is a .${ext || 'compressed'} archive. Extract it first and upload the chat .txt or .json file (or compress it as .zip).`;
  }
  const isPdf = ext === 'pdf' || (buf.length >= 4 && buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46);
  if (isPdf || ext === 'doc' || ext === 'docx' || ext === 'xls' || ext === 'xlsx') {
    return `"${name}" is a document file, not a chat export. Export your chat from WhatsApp (.txt/.zip), Instagram/Snapchat/Telegram (.json/.zip), or use an Afterglow .html report.`;
  }
  const isPng = buf.length >= 4 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  const isJpg = buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isGif = buf.length >= 4 && buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46;
  if (isPng || isJpg || isGif || /^(png|jpe?g|gif|webp|heic|mp4|mov|mp3|ogg|opus|m4a)$/.test(ext)) {
    return `"${name}" is a photo/media file, not a chat export. Drop the chat export .zip, .txt, or .json instead.`;
  }
  return null;
}

export async function sniffFileKind(file) {
  const name = String(file?.name || 'file');
  const ext = normalizeUploadExt(name);
  const mime = String(file?.type || '').toLowerCase();

  // Sniff magic bytes FIRST so renamed zips (.json/.html/.txt/.bin) always work!
  if (typeof file?.slice === 'function') {
    const buf = new Uint8Array(await file.slice(0, 16384).arrayBuffer());
    if (isPkZipMagic(buf)) return 'zip';
    if (ext === 'zip') return 'zip';
    if (ext === 'json') return 'json';
    if (ext === 'html' || ext === 'htm') return 'html';
    if (ext === 'xml') return 'xml';
    if (ext === 'txt' || ext === 'text' || ext === 'log' || ext === 'md') {
      if (buf.length && (hasUtf16Bom(buf) || !buf.includes(0x00))) {
        const encoding = buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xfe ? 'utf-16le'
          : buf.length >= 2 && buf[0] === 0xfe && buf[1] === 0xff ? 'utf-16be' : 'utf-8';
        const head = new TextDecoder(encoding).decode(buf).replace(/^\uFEFF/, '').trimStart();
        if ((head.startsWith('{') || head.startsWith('[')) && /"(?:messages|participants|timestamp_ms|Created|From|Media Type|chats|senderName|author)"/.test(head)) {
          return 'json';
        }
        if (/^<\?xml\b|^<smses\b/i.test(head)) return 'xml';
      }
      return 'txt';
    }
    const binaryHint = describeUnsupportedBinary(name, ext, buf);
    if (binaryHint) return 'unsupported-binary';
    if (buf.length && (hasUtf16Bom(buf) || !buf.includes(0x00))) {
      const encoding = buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xfe ? 'utf-16le'
        : buf.length >= 2 && buf[0] === 0xfe && buf[1] === 0xff ? 'utf-16be' : 'utf-8';
      const head = new TextDecoder(encoding).decode(buf).replace(/^\uFEFF/, '').trimStart();
      if (head.startsWith('{') || head.startsWith('[')) return 'json';
      if (/^<\?xml\b|^<smses\b/i.test(head)) return 'xml';
      if (/^<!doctype\s+html|^<html\b|id="afterglow-data"|const\s+DAYS\s*=|_a6-[hpo]|class="[^"]*\bpam\b/i.test(head)) return 'html';
      if (head.split(/\r?\n/).some((line) => {
        const clean = line.replace(WA_BIDI_RE, '');
        return WA_IOS_RE.test(clean) || WA_AND_RE.test(clean);
      })) return 'txt';
      if (mime.startsWith('text/plain')) return 'txt';
    }
  }
  if (ext === 'zip') return 'zip';
  if (ext === 'json') return 'json';
  if (ext === 'html' || ext === 'htm') return 'html';
  if (ext === 'xml') return 'xml';
  if (ext === 'txt' || ext === 'text' || ext === 'log' || ext === 'md') return 'txt';
  if (mime === 'application/zip' || mime === 'application/x-zip-compressed') return 'zip';
  if (mime === 'application/json') return 'json';
  if (mime === 'text/html') return 'html';
  if (mime === 'text/plain') return 'txt';
  return 'unknown';
}

export async function validateUploadFile(file, { allowLargeTxt = false, allowLargeZip = false, kindHint = null } = {}) {
  if (!file) return;
  const name = String(file.name || 'file');
  const ext = normalizeUploadExt(name);
  const lower = name.toLowerCase();
  const isZipLike = kindHint === 'zip' || ext === 'zip' || lower.endsWith('.zip');
  const isTxtLike = kindHint === 'txt' || ext === 'txt' || lower.endsWith('.txt');
  const skipSizeCap = (allowLargeTxt && isTxtLike) || (allowLargeZip && isZipLike);
  const maxBytes = skipSizeCap && isZipLike ? MAX_LARGE_ZIP_BYTES : MAX_UPLOAD_BYTES;
  if (!skipSizeCap && typeof file.size === 'number' && file.size > maxBytes) {
    throw new Error(`"${name}" is over 120 MB. Export the chat without media or split it into smaller files.`);
  }
  if (skipSizeCap && isZipLike && typeof file.size === 'number' && file.size > MAX_LARGE_ZIP_BYTES) {
    throw new Error(`"${name}" is over 2 GB. Export the chat without media or split it into smaller files.`);
  }
  if (typeof file.slice !== 'function') return;
  const headBuf = new Uint8Array(await file.slice(0, 512).arrayBuffer());
  if (!headBuf.length) return;
  if (isZipLike) {
    const isPk = headBuf.length >= 2 && headBuf[0] === 0x50 && headBuf[1] === 0x4b;
    if (!isPk) {
      throw new Error(`"${name}" is not a valid .zip archive (unexpected file header).`);
    }
    return;
  }
  if (isTxtLike || ext === 'json' || ext === 'html' || ext === 'htm' || kindHint === 'json' || kindHint === 'html') {
    if (!hasUtf16Bom(headBuf) && headBuf.includes(0x00)) {
      throw new Error(`"${name}" looks like a binary file, not a plain-text chat export.`);
    }
  }
}

export async function parseUploadedFiles(fileList, JSZipLib, _depth = 0) {
  const files = Array.from(fileList || []).filter((f) => f && !isJunkPath(f.name));
  if (!files.length) throw new Error('Select a WhatsApp, Instagram, Snapchat, or Telegram chat export file.');
  const classified = await Promise.all(files.map(async (f) => ({ file: f, kind: await sniffFileKind(f) })));
  for (const { file, kind } of classified) {
    if (kind === 'unsupported-binary' && typeof file.slice === 'function') {
      const buf = new Uint8Array(await file.slice(0, 64).arrayBuffer());
      const hint = describeUnsupportedBinary(String(file.name || 'file'), normalizeUploadExt(file.name), buf);
      if (hint) throw new Error(hint);
    }
    await validateUploadFile(file, {
      allowLargeTxt: true,
      allowLargeZip: typeof file.slice === 'function',
      kindHint: kind === 'zip' || kind === 'txt' || kind === 'json' || kind === 'html' || kind === 'xml' ? kind : null,
    });
  }

  const zipEntry = classified.find((c) => c.kind === 'zip');
  const zipFile = zipEntry?.file;
  if (zipFile) {
    // Always stream zip central directory via file.slice() first — avoids loading 40–120 MB zips into JS RAM on phones.
    const canStreamZip = typeof zipFile.slice === 'function';
    if (!canStreamZip && !JSZipLib) throw new Error('JSZip is required to read .zip archives.');
    let zip;
    if (canStreamZip) {
      try {
        zip = await readZipDirectory(zipFile);
      } catch (e) {
        if (JSZipLib && zipFile.size <= MAX_UPLOAD_BYTES) zip = await JSZipLib.loadAsync(zipFile);
        else throw e;
      }
    } else {
      zip = await JSZipLib.loadAsync(zipFile);
    }
    const zipNames = Object.keys(zip.files || {}).filter((p) => !isJunkPath(p));
    if (zipNames.length > MAX_ZIP_ENTRIES) {
      throw new Error(`Archive contains too many files (${zipNames.length} > ${MAX_ZIP_ENTRIES}). Export without media.`);
    }
    let declaredBytes = 0;
    const isChatTextEntry = (p) => /\.(json|txt|html?|xml)$/i.test(p);
    for (const p of zipNames) {
      // Never count embedded photos/videos against the text-expansion zip-bomb limit!
      if (!isChatTextEntry(p)) continue;
      const sz = Number(zip.files[p]?._data?.uncompressedSize || 0);
      if (sz > 0) declaredBytes += sz;
      if (declaredBytes > MAX_ZIP_UNCOMPRESSED_BYTES) {
        throw new Error('Archive expands beyond the 150 MB safety limit. Export without media.');
      }
    }
    const jsonEntries = zipNames
      .filter((p) => /message_\d+\.json$/i.test(p) && !zip.files[p].dir)
      .sort();

    if (jsonEntries.length) {
      const threadsMap = new Map();
      for (const p of jsonEntries) {
        const dir = p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '';
        if (!threadsMap.has(dir)) threadsMap.set(dir, []);
        threadsMap.get(dir).push(p);
      }

      const loadThread = async (dir) => {
        const paths = (threadsMap.get(dir) || []).slice().sort();
        const parsed = await Promise.all(paths.map(async (p) => parseJsonText(await zip.files[p].async('string'))));
        return {
          source: 'instagram',
          threadDir: dir,
          messages: parseInstagramJson(parsed),
          mediaIndex: createLazyMediaIndex(zip.files, dir),
        };
      };

      if (threadsMap.size === 1) {
        return loadThread([...threadsMap.keys()][0]);
      }

      const zipThreads = await Promise.all([...threadsMap.entries()].map(async ([dir, paths]) => {
        const firstPath = paths.slice().sort()[0];
        let title = dir.split('/').pop() || 'Conversation';
        let latestTs = 0;
        let sampleCount = 0;
        try {
          const head = parseJsonText(await zip.files[firstPath].async('string'));
          if (head?.title) title = decodeMetaText(head.title);
          sampleCount = head?.messages?.length || 0;
          latestTs = head?.messages?.[0]?.timestamp_ms || 0;
        } catch {}
        const mediaIndex = createLazyMediaIndex(zip.files, dir);
        return { dir, title, fileCount: paths.length, sampleCount, mediaCount: mediaIndex.count, latestTs };
      }));
      zipThreads.sort((a, b) => b.latestTs - a.latestTs || b.fileCount - a.fileCount);
      return { source: 'instagram-multi', zipThreads, messages: [], selectThread: loadThread, mediaIndex: createLazyMediaIndex() };
    }

    const chatJsonEntry = zipNames.find((p) => /(?:chat_history|snap_history|result|messages?)(?:_\d+)?\.json$/i.test(p) && !/ai_conversations/i.test(p) && !zip.files[p].dir);
    if (chatJsonEntry) {
      const data = parseJsonText(await zip.files[chatJsonEntry].async('string'));
      const auto = parseAutoJson(data);
      if (auto.messages.length) {
        return { source: auto.source, messages: auto.messages, mediaIndex: createLazyMediaIndex() };
      }
    }

    const txtCandidates = zipNames.filter((p) => p.toLowerCase().endsWith('.txt') && !zip.files[p].dir);
    const WA_TXT_RE = /(?:^|\/)(?:_chat|(?:whatsapp[\s_-]*chat|chat[\s_-]*(?:de|do|di|avec)[\s_-]*whatsapp|whatsapp[\s_-]*sohbeti|conversa[\s_-]*do[\s_-]*whatsapp).*)\.txt$/i;
    txtCandidates.sort((a, b) => {
      const ap = WA_TXT_RE.test(a) ? 1 : 0;
      const bp = WA_TXT_RE.test(b) ? 1 : 0;
      if (ap !== bp) return bp - ap;
      return (zip.files[b]?._data?.uncompressedSize || 0) - (zip.files[a]?._data?.uncompressedSize || 0);
    });
    const txtEntry = txtCandidates[0];
    if (txtEntry) {
      const waDir = txtEntry.includes('/') ? txtEntry.slice(0, txtEntry.lastIndexOf('/')) : '';
      const entry = zip.files[txtEntry];
      let parsedWa;
      if (typeof entry.internalStream === 'function') {
        parsedWa = await parseWhatsAppStream(zipEntryToStream(entry), 'auto');
      } else {
        const text = await entry.async('string');
        parsedWa = {
          messages: parseWhatsAppText(text, 'auto'),
          dateAmbiguity: detectWaDateAmbiguity(text),
        };
      }
      return {
        source: 'whatsapp',
        messages: parsedWa.messages,
        dateAmbiguity: parsedWa.dateAmbiguity,
        rawWaText: null,
        zipTxtEntry: parsedWa.dateAmbiguity.ambiguous ? entry : null,
        mediaIndex: createLazyMediaIndex(zip.files, waDir),
      };
    }

    const xmlEntry = zipNames.find((p) => /\.xml$/i.test(p) && !zip.files[p].dir);
    if (xmlEntry) {
      const smsMsgs = parseSmsXml(await zip.files[xmlEntry].async('string'));
      if (smsMsgs.length) return { source: 'sms', messages: smsMsgs, mediaIndex: createLazyMediaIndex() };
    }

    // Handle nested .zip archives (e.g., WhatsApp .zip re-zipped by Google Drive, iCloud, or email)
    if (_depth < 2) {
      const innerZipPath = zipNames.find((p) => p.toLowerCase().endsWith('.zip') && !zip.files[p].dir);
      if (innerZipPath) {
        const blob = await zip.files[innerZipPath].async('blob');
        const baseName = innerZipPath.split('/').pop() || 'nested.zip';
        const innerFile = new File([blob], baseName, { type: 'application/zip' });
        return parseUploadedFiles([innerFile], JSZipLib, _depth + 1);
      }
    }

    const htmlMsgEntries = zipNames.filter((p) => /message_\d+\.html?$/i.test(p) && !zip.files[p].dir).sort();
    if (htmlMsgEntries.length) {
      const threadsMap = new Map();
      for (const p of htmlMsgEntries) {
        const dir = p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '';
        if (!threadsMap.has(dir)) threadsMap.set(dir, []);
        threadsMap.get(dir).push(p);
      }
      const loadHtmlThread = async (dir) => {
        const paths = (threadsMap.get(dir) || []).slice().sort();
        const htmls = await Promise.all(paths.map((p) => zip.files[p].async('string')));
        const messages = parseInstagramHtml(htmls);
        if (!messages.length) {
          throw new Error('This Instagram/Meta archive is in HTML format and could not be parsed. Re-export your messages choosing JSON format.');
        }
        return { source: 'instagram', threadDir: dir, messages, mediaIndex: createLazyMediaIndex(zip.files, dir) };
      };
      if (threadsMap.size === 1) return loadHtmlThread([...threadsMap.keys()][0]);
      const zipThreads = await Promise.all([...threadsMap.entries()].map(async ([dir, paths]) => {
        let title = dir.split('/').pop() || 'Conversation';
        try {
          const head = await zip.files[paths[0]].async('string');
          const m = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(head);
          if (m) title = decodeHtmlEntities(m[1]) || title;
        } catch {}
        const mediaIndex = createLazyMediaIndex(zip.files, dir);
        return { dir, title, fileCount: paths.length, sampleCount: 0, mediaCount: mediaIndex.count, latestTs: 0 };
      }));
      return { source: 'instagram-multi', zipThreads, messages: [], selectThread: loadHtmlThread, mediaIndex: createLazyMediaIndex() };
    }

    const otherHtml = zipNames.find((p) => /(?:chat_history|messages?)\.html?$/i.test(p) && !zip.files[p].dir);
    if (otherHtml) {
      throw new Error(`This archive contains HTML chat data (${otherHtml}). Re-export choosing JSON format instead of HTML.`);
    }
    throw new Error('No chat file (.txt, message_*.json, chat_history.json, or result.json) was found inside that .zip archive.');
  }

  const jsonFiles = classified.filter((c) => c.kind === 'json').map((c) => c.file);
  if (jsonFiles.length) {
    let parsed;
    try {
      parsed = await Promise.all(jsonFiles.map(async (f) => parseJsonText(await f.text())));
    } catch {
      throw new Error(`"${jsonFiles[0].name}" is not valid JSON. Make sure you uploaded the full exported .json file.`);
    }
    const auto = parseAutoJson(parsed.length === 1 ? parsed[0] : parsed);
    if (!auto.messages.length) {
      throw new Error(`No chat messages found in "${jsonFiles[0].name}". Check that it's a message_1.json (Instagram), chat_history.json (Snapchat), or result.json (Telegram) file.`);
    }
    return { source: auto.source, messages: auto.messages, mediaIndex: createLazyMediaIndex() };
  }

  const xmlFile = classified.find((c) => c.kind === 'xml')?.file;
  if (xmlFile) {
    const smsMsgs = parseSmsXml(await xmlFile.text());
    if (smsMsgs.length) return { source: 'sms', messages: smsMsgs, mediaIndex: createLazyMediaIndex() };
  }

  const txtFile = classified.find((c) => c.kind === 'txt')?.file;
  if (txtFile) {
    const parsedWa = typeof txtFile.stream === 'function'
      ? await parseWhatsAppStream(txtFile.stream(), 'auto')
      : (() => { throw new Error('Streaming is unavailable for this file.'); })();
    return {
      source: 'whatsapp',
      messages: parsedWa.messages,
      dateAmbiguity: parsedWa.dateAmbiguity,
      rawWaText: null,
      sourceFile: parsedWa.dateAmbiguity.ambiguous ? txtFile : null,
      mediaIndex: createLazyMediaIndex(),
    };
  }

  const htmlFiles = classified.filter((c) => c.kind === 'html').map((c) => c.file);
  if (htmlFiles.length) {
    const htmlTexts = await Promise.all(htmlFiles.map((f) => f.text()));
    if (htmlTexts.length === 1) {
      const imported = parseAfterglowHtml(htmlTexts[0]);
      if (imported) return { source: 'afterglow-html', importedSkeleton: imported, messages: [], mediaIndex: createLazyMediaIndex() };
    }
    const igMsgs = parseInstagramHtml(htmlTexts);
    if (igMsgs.length) {
      return { source: 'instagram', messages: igMsgs, mediaIndex: createLazyMediaIndex() };
    }
    if (htmlTexts.some((t) => /snapchat|chat_history|telegram|export_results|_a6-[hpo]|meta\s+platforms/i.test(t))) {
      throw new Error(`"${htmlFiles[0].name}" looks like an HTML chat export. Re-export your messages choosing JSON format (or upload the .zip if it contains message_1.json).`);
    }
    throw new Error(`"${htmlFiles[0].name}" isn't a recognised Afterglow or Instagram HTML export. Export as JSON or .txt/.zip instead.`);
  }

  const sampleName = String(files[0]?.name || 'that file');
  throw new Error(`We couldn't recognise "${sampleName}". Upload a WhatsApp .zip/.txt, Instagram/Snapchat/Telegram/Discord .json/.zip, SMS .xml, or an Afterglow .html export.`);
}

export function parseAfterglowHtml(html) {
  const jsonMatch = /<script[^>]*id="afterglow-data"[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/i.exec(html);
  if (jsonMatch) {
    try {
      const data = JSON.parse(jsonMatch[1]);
      if (data?.days?.length) return data;
    } catch {}
  }
  const daysMatch = /const\s+DAYS\s*=\s*(\[[\s\S]*?\]);\s*\nconst\s+STORY\s*=/.exec(html);
  const storyMatch = /const\s+STORY\s*=\s*(\{[\s\S]*?\});/.exec(html);
  if (!daysMatch || !storyMatch) return null;
  try {
    const rawDays = JSON.parse(daysMatch[1]);
    const rawStory = JSON.parse(storyMatch[1]);
    const titleMatch = /<title>([^<]+)<\/title>/i.exec(html);
    const partnerKey = Object.keys(rawStory).find((k) => k.endsWith('_total') && k !== 'you_total') || 'partner_total';
    const partnerName = partnerKey === 'samah_total' ? 'Samah' : partnerKey.replace(/_total$/, '');
    const days = rawDays.map((d) => ({
      ...d,
      partner: d.partner ?? d.samah ?? 0,
      partner_text: d.partner_text ?? d.samah_text ?? '',
      aiEnriched: true,
    }));
    const totalMsgs = (rawStory.you_total || 0) + (rawStory[partnerKey] || 0);
    return {
      meta: {
        youName: 'You',
        partnerName: partnerName.charAt(0).toUpperCase() + partnerName.slice(1),
        title: titleMatch?.[1] || '',
        startDate: days[0]?.date || '',
        endDate: days[days.length - 1]?.date || '',
        dayCount: days.length,
        messageCount: totalMsgs,
      },
      days,
      story: {
        you_total: rawStory.you_total || 0,
        partner_total: rawStory[partnerKey] || 0,
        hourly: (rawStory.hourly || []).map((h) => ({ ...h, partner: h.partner ?? h.samah ?? 0 })),
        phrases: (rawStory.phrases || []).map((p) => ({ ...p, partner: p.partner ?? p.samah ?? 0 })),
        top_emojis_you: rawStory.top_emojis_you || [],
        top_emojis_partner: rawStory.top_emojis_partner || rawStory.top_emojis_samah || [],
      },
    };
  } catch {
    return null;
  }
}

export function detectParticipants(messages) {
  const counts = new Map();
  for (const m of messages) {
    counts.set(m.sender, (counts.get(m.sender) || 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count }));
}

function pickMomentsAndContexts(dayMsgs, youName, partnerName) {
  const scored = dayMsgs.map((m, idx) => {
    const cleanText = stripUrls(m.text);
    const hasLink = /https?:\/\/|www\.|youtu\.be\/|youtube\.com\/|instagram\.com\/|open\.spotify\.com\//i.test(m.text || '');
    const linkOnly = m.isMediaOnly || (hasLink && isLinkOnlyText(m.text));
    if (linkOnly) return { idx, w: -100, m, cleanText };
    let w = Math.min(cleanText.length, 240);
    if (hasLink) w -= 50;
    if (cleanText.includes('?')) w += 40;
    if (m.hour >= 0 && m.hour <= 4) w += 55;
    if (/love|miss|sorry|promise|always|never|feel|hurt|happy/i.test(cleanText)) w += 65;
    return { idx, w, m, cleanText };
  });
  scored.sort((a, b) => b.w - a.w);

  const chosen = [];
  const seenTexts = new Set();
  const minGap = Math.min(8, Math.max(1, Math.floor(dayMsgs.length / 4)));
  for (const item of scored) {
    if (chosen.length >= 5) break;
    if (item.w < 0 && chosen.length > 0) continue;
    const norm = String(item.cleanText || item.m.text || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (norm && seenTexts.has(norm)) continue;
    if (chosen.some((c) => Math.abs(c.idx - item.idx) < minGap)) continue;
    if (norm) seenTexts.add(norm);
    chosen.push(item);
  }
  chosen.sort((a, b) => a.idx - b.idx);

  const moments = [];
  const contexts = {};
  for (const { idx, m, cleanText } of chosen) {
    const who = m.sender === youName ? 'YOU' : m.sender.toUpperCase();
    const displayText = cleanText.length >= 4 ? cleanText : m.text.replace(/\s+/g, ' ');
    const snippet = displayText.slice(0, 110);
    // Pair rapid call-and-response exchanges (<= 3 mins apart from opposite sender)
    const next = dayMsgs[idx + 1];
    let label = `[${m.time}] ${who}: ${snippet}`;
    const nextClean = next ? stripUrls(next.text) : '';
    if (next && next.sender !== m.sender && nextClean.length >= 2 && !isLinkOnlyText(next.text)) {
      const nextWho = next.sender === youName ? 'YOU' : next.sender.toUpperCase();
      label = `[${m.time}] ${who}: ${snippet} / ${nextWho}: ${nextClean.slice(0, 80)}`;
    }
    moments.push(label);
    const start = Math.max(0, idx - 8);
    const end = Math.min(dayMsgs.length, idx + 9);
    contexts[label] = dayMsgs.slice(start, end).map((x, k) => ({
      time: x.time,
      sender: x.sender === youName ? 'You' : x.sender,
      text: x.text.slice(0, 280),
      hit: start + k === idx,
    }));
  }
  return { moments, contexts };
}

export function buildSkeleton(allMessages, youName, partnerName = 'Partner', modeOverride = 'auto', partnerFilter = 'all', phraseOverrides = {}) {
  const activeFilter = partnerFilter && partnerFilter !== 'all' ? partnerFilter : null;
  let scopedMessages = activeFilter
    ? allMessages.filter((m) => m.sender === youName || m.sender === activeFilter)
    : allMessages;
  if (isInstagramPlaceholder(youName) || isInstagramPlaceholder(partnerName) || scopedMessages.some((m) => isInstagramPlaceholder(m?.sender))) {
    const recovery = recoverInstagramNames(scopedMessages);
    if (recovery.suggestions.length) {
      const lookup = (name) => {
        const key = String(name || '').normalize('NFKC').replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g, '').trim().toLocaleLowerCase();
        return recovery.suggestions.find((x) => String(x.original || '').normalize('NFKC').replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g, '').trim().toLocaleLowerCase() === key)?.name || name;
      };
      if (activeFilter) {
        scopedMessages = recovery.messages;
        allMessages = allMessages.map((m) => (m.sender === youName || m.sender === activeFilter) && isInstagramPlaceholder(m?.sender)
          ? { ...m, originalSender: m.sender, sender: lookup(m.sender) }
          : m);
        partnerFilter = lookup(partnerFilter);
      } else {
        allMessages = recovery.messages;
      }
      youName = lookup(youName);
      partnerName = lookup(partnerName);
    }
  }
  const speakers = detectParticipants(allMessages).map((p) => ({
    name: p.name,
    count: p.count,
    pct: allMessages.length ? Math.round((p.count / allMessages.length) * 100) : 0,
  }));
  const activePartner = partnerFilter && partnerFilter !== 'all' ? partnerFilter : partnerName;
  const messages = partnerFilter && partnerFilter !== 'all'
    ? allMessages.filter((m) => m.sender === youName || m.sender === partnerFilter)
    : allMessages;
  const byDate = new Map();
  const hourly = Array.from({ length: 24 }, (_, h) => ({ h, you: 0, partner: 0, total: 0 }));
  const phraseMap = PHRASES.map((p) => ({ label: p.label, you: 0, partner: 0, total: 0, dayCounts: new Map() }));
  const emojiYou = new Map();
  const emojiPartner = new Map();

  let youTotal = 0;
  let partnerTotal = 0;
  const mediaSummary = { photos: 0, audio: 0, stickers: 0, videos: 0, sharedLinks: 0, omitted: 0, unAnalyzedCount: 0 };

  for (const m of messages) {
    if (!byDate.has(m.date)) byDate.set(m.date, []);
    byDate.get(m.date).push(m);

    if (m.mediaKind === 'photo') mediaSummary.photos++;
    else if (m.mediaKind === 'audio') { mediaSummary.audio++; mediaSummary.unAnalyzedCount++; }
    else if (m.mediaKind === 'sticker') { mediaSummary.stickers++; mediaSummary.unAnalyzedCount++; }
    else if (m.mediaKind === 'video') { mediaSummary.videos++; mediaSummary.unAnalyzedCount++; }
    else if (m.mediaKind === 'shared_link') { mediaSummary.sharedLinks++; mediaSummary.unAnalyzedCount++; }
    else if (m.mediaKind === 'omitted') { mediaSummary.omitted++; mediaSummary.unAnalyzedCount++; }

    const isYou = m.sender === youName;
    if (isYou) {
      youTotal++;
      hourly[m.hour].you++;
    } else {
      partnerTotal++;
      hourly[m.hour].partner++;
    }
    hourly[m.hour].total++;

    if (!m.isMediaOnly) {
      for (const pm of phraseMap) {
        if (PHRASES.find((p) => p.label === pm.label).re.test(m.text)) {
          pm.total++;
          if (isYou) pm.you++;
          else pm.partner++;
          pm.dayCounts.set(m.date, (pm.dayCounts.get(m.date) || 0) + 1);
        }
      }
      const emojis = m.text.match(EMOJI_RE);
      if (emojis) {
        const target = isYou ? emojiYou : emojiPartner;
        for (const e of emojis) target.set(e, (target.get(e) || 0) + 1);
      }
    }
  }

  const dates = [...byDate.keys()].sort();
  const textMsgs = messages.filter((m) => !m.isMediaOnly);
  const textArchiveAvg = textMsgs.length / Math.max(1, dates.length);
  const archiveAvgChars = textMsgs.length
    ? Math.round(textMsgs.reduce((s, m) => s + (m.text?.length || 0), 0) / textMsgs.length)
    : 32;
  const archiveCtx = {
    recentQuotes: [],
    globalQuoteCounts: new Map(),
    recentTitles: [],
    titleCounts: new Map(),
    archiveAvgChars,
  };
  const mode = modeOverride && modeOverride !== 'auto' ? modeOverride : detectChatMode(textMsgs.length ? textMsgs : messages, youName, partnerName);

  const dayRawMetrics = [];
  const days = dates.map((date, dayIdx) => {
    const dayMsgs = byDate.get(date);
    const dayTextMsgs = dayMsgs.filter((m) => !m.isMediaOnly);
    let you = 0;
    let partner = 0;
    let late = 0;
    let unAnalyzed = 0;
    const hourCounts = new Array(24).fill(0);
    const photos = [];

    for (const m of dayMsgs) {
      if (m.sender === youName) you++;
      else partner++;
      if (isLateNightHour(m.hour)) late++;
      if (m.mediaKind && m.mediaKind !== 'photo' && m.mediaKind !== 'attachment') unAnalyzed++;
      hourCounts[m.hour]++;
      if (m.mediaFile) {
        photos.push({ file: m.mediaFile, sender: m.sender === youName ? 'You' : partnerName, time: m.time });
      }
    }

    const peakInfo = summarizePeakHour(hourCounts) || { label: '00:00', count: 0, tiedCount: 0, tiedLabels: ['00:00'] };
    const latePct = Math.round((late / dayMsgs.length) * 100);
    const { moments, contexts } = pickMomentsAndContexts(dayMsgs, youName, activePartner);
    const behavior = analyzeDayBehavior(
      dayTextMsgs.length ? dayTextMsgs : dayMsgs,
      youName,
      activePartner,
      textArchiveAvg,
      contexts,
      mode,
      phraseOverrides,
      { fullDayMsgs: dayMsgs, dayIdx, archiveCtx },
    );
    dayRawMetrics.push({ total: dayMsgs.length, hasShift: behavior.hasShift, metrics: behavior.metrics });

    const digest = `${date} (${dayMsgs.length} msgs: ${you} ${youName}, ${partner} ${activePartner}; day peak ${peakInfo.label}; late ${latePct}%)\n` +
      moments.slice(0, 4).map((x) => `- ${x}`).join('\n');

    return {
      date,
      score: behavior.score,
      tone_tag: behavior.tone_tag,
      you_text: behavior.you_text,
      partner_text: behavior.partner_text,
      reading: behavior.reading,
      scenes: behavior.scenes,
      sceneSummary: behavior.sceneSummary,
      synthesis: behavior.synthesis,
      takeaways: behavior.takeaways,
      topics: behavior.topics,
      psych: behavior.psych,
      opener: behavior.opener,
      matrices: behavior.matrices,
      moments,
      contexts,
      total: dayMsgs.length,
      you,
      partner,
      unAnalyzedMediaCount: unAnalyzed,
      rhythm: {
        first: dayMsgs[0].time,
        last: dayMsgs[dayMsgs.length - 1].time,
        peak_hour: peakInfo.label,
        peak_count: peakInfo.count,
        peak_tied: peakInfo.tiedCount > 1,
        late_pct: latePct,
        late_count: late,
      },
      photos,
      digest: digest.slice(0, 1200),
      aiEnriched: false,
    };
  });

  // Recompute exact 6-matrix ratings against this chat's true medians & baselines
  if (days.length) {
    const med = (arr) => {
      if (!arr.length) return 0;
      const s = arr.slice().sort((a, b) => a - b);
      const mid = Math.floor(s.length / 2);
      return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
    };
    const allGaps = dayRawMetrics.flatMap((x) => x.metrics.replyGaps || []);
    const playRates = dayRawMetrics.map((x) => (x.metrics.playHits + 0.35 * x.metrics.emojiPlayHits + 0.2 * x.metrics.exclHits) / Math.max(1, x.total)).sort((a, b) => a - b);
    const warmNets = dayRawMetrics.map((x) => (x.metrics.warmHits - 1.35 * x.metrics.negHits) / (x.total + 3));
    const totalAllMsgs = Math.max(1, days.reduce((s, d) => s + d.total, 0));
    const totalLateMsgs = days.reduce((s, d) => s + (d.rhythm?.late_count || 0), 0);
    const baselines = {
      medMsgs: Math.max(1, med(dayRawMetrics.map((x) => x.total))),
      medWords: Math.max(1, med(dayRawMetrics.map((x) => x.metrics.wordsTotal))),
      medReplyMins: allGaps.length >= 3 ? Math.round(med(allGaps)) : null,
      p90PlayRate: playRates.length ? playRates[Math.min(playRates.length - 1, Math.floor(playRates.length * 0.9))] : 0.18,
      baseWarmNet: med(warmNets),
      baseLatePct: Math.round((totalLateMsgs / totalAllMsgs) * 100),
    };
    for (let i = 0; i < days.length; i++) {
      const m = computeDayMatrices(dayRawMetrics[i].metrics, dayRawMetrics[i].total, baselines, mode);
      days[i].matrices = m;
      days[i].score = rateFromMatrices(m, mode, dayRawMetrics[i].hasShift);
    }
  }

  const topEmojis = (map) => [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([e, c]) => ({ e, c }));
  const phrases = phraseMap.map((p) => {
    const top = [...p.dayCounts.entries()].sort((a, b) => b[1] - a[1])[0];
    return { label: p.label, you: p.you, partner: p.partner, total: p.total, top_day: top?.[0] || null, top_count: top?.[1] || 0 };
  });
  const archivePeak = summarizePeakHour(hourly.map((x) => x.total));

  const meta = {
    youName,
    partnerName: activePartner,
    mode,
    modeOverride: modeOverride || 'auto',
    partnerFilter: partnerFilter || 'all',
    phraseOverrides: phraseOverrides || {},
    dataConfidence: (days.length >= 7 && textMsgs.length >= 150) ? 'normal' : 'limited',
    mediaSummary,
    startDate: dates[0] || '',
    endDate: dates[dates.length - 1] || '',
    dayCount: days.length,
    messageCount: messages.length,
  };
  const story = {
    you_total: youTotal,
    partner_total: partnerTotal,
    speakers,
    hourly,
    archivePeak,
    phrases,
    top_emojis_you: topEmojis(emojiYou),
    top_emojis_partner: topEmojis(emojiPartner),
  };

  const { arc, psychResult, crossDayPatterns } = buildLocalArc(days, story, meta, textMsgs.length ? textMsgs : messages, mode, phraseOverrides);

  return {
    meta,
    days,
    story,
    arc,
    crossDayPatterns,
    chaptersVersion: CHAPTERS_VERSION,
    sceneVersion: SCENE_VERSION,
    conversationChapters: buildConversationChapters(textMsgs),
    insufficientData: psychResult.insufficientData,
    insufficientReason: psychResult.insufficientReason,
    psychStats: psychResult.stats,
    psychology: psychResult.cards,
    discoveredPatterns: psychResult.discovered,
    verdict: psychResult.verdict,
  };
}

export function reanalyzeSkeleton(messages, youName, partnerName = 'Partner', modeOverride = 'auto', partnerFilter = 'all', phraseOverrides = {}) {
  return buildSkeleton(messages, youName, partnerName, modeOverride, partnerFilter, phraseOverrides);
}

let workerSeq = 0;
export function runWorkerParseStream({ file, dateOrder = 'auto', onProgress = null }) {
  const fallback = () => parseWhatsAppStream(file.stream(), dateOrder, onProgress);
  if (typeof globalThis.Worker !== 'function') return fallback();
  return new Promise((resolve, reject) => {
    try {
      const w = new globalThis.Worker(new URL('./parse-worker.js?v=285', import.meta.url), { type: 'module' });
      const id = ++workerSeq;
      w.onmessage = (e) => {
        if (e.data?.id !== id) return;
        if (e.data?.progress) {
          onProgress?.(e.data.progress);
          return;
        }
        w.terminate();
        if (e.data?.ok && e.data?.result) resolve(e.data.result);
        else reject(new Error(e.data?.error || 'Could not read that chat file.'));
      };
      w.onerror = () => {
        w.terminate();
        fallback().then(resolve, reject);
      };
      w.postMessage({ id, task: 'parse_wa_file', file, dateOrder });
    } catch {
      fallback().then(resolve, reject);
    }
  });
}

export function runWorkerBuild({ messages, youName, partnerName = 'Partner', modeOverride = 'auto', partnerFilter = 'all', phraseOverrides = {} }) {
  if (typeof globalThis.Worker !== 'function') {
    return Promise.resolve(buildSkeleton(messages, youName, partnerName, modeOverride, partnerFilter, phraseOverrides));
  }
  return new Promise((resolve) => {
    try {
      const w = new globalThis.Worker(new URL('./parse-worker.js?v=285', import.meta.url), { type: 'module' });
      const id = ++workerSeq;
      w.onmessage = (e) => {
        if (e.data?.id !== id) return;
        w.terminate();
        if (e.data?.ok && e.data?.result) resolve(e.data.result);
        else resolve(buildSkeleton(messages, youName, partnerName, modeOverride, partnerFilter, phraseOverrides));
      };
      w.onerror = () => {
        w.terminate();
        resolve(buildSkeleton(messages, youName, partnerName, modeOverride, partnerFilter, phraseOverrides));
      };
      w.postMessage({ id, task: 'build', messages, youName, partnerName, modeOverride, partnerFilter, phraseOverrides });
    } catch {
      resolve(buildSkeleton(messages, youName, partnerName, modeOverride, partnerFilter, phraseOverrides));
    }
  });
}

export function createSampleArchive() {
  const sample = [
    '[12/03/26, 14:19:00] Alex: wait did u actually finish that prototype at 3am',
    '[12/03/26, 14:20:00] Sam: somehow yes 😭 coffee kept me alive',
    '[12/03/26, 14:21:00] Alex: proud of u fr, send screenshots',
    '[12/03/26, 23:42:00] Sam: ok i miss you already even tho we talked an hour ago',
    '[12/03/26, 23:44:00] Alex: goodnight sam, sleep well',
    '[13/03/26, 01:12:00] Sam: cant sleep, thinking about the summer trip',
    '[13/03/26, 01:14:00] Alex: promise we will actually book tickets this weekend',
    '[13/03/26, 19:05:00] Sam: sorry for disappearing today, lab ran way over',
    '[13/03/26, 19:07:00] Alex: all good, love you',
    '[14/03/26, 22:30:00] Sam: i love you too, today felt way calmer',
  ].join('\n');
  const messages = parseWhatsAppText(sample);
  return { source: 'sample', messages, mediaIndex: createLazyMediaIndex() };
}
