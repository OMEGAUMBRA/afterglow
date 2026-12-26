// Full Scrollable Conversation Context Viewer (Zero-dependency, CSP-safe)
// Replaces tiny inline quote snippets with a scrollable, paginated frosted-glass chat modal.

import { stripUrls } from './url-utils.js';

const DEFAULT_STEP = 35;
const GAP_THRESHOLD_MIN = 60;

function defaultEsc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

function normalizeSmartPunctuation(str) {
  return String(str ?? '')
    .normalize('NFKC')
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/[\u2013\u2014\u2212]/g, '-')
    .replace(/[\u2026]/g, '...')
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g, '');
}

/**
 * Normalize text for reliable matching across smart quotes, punctuation, whitespace, and optional URLs.
 */
export function normalizeMatchText(str, { removeUrls = false } = {}) {
  let s = normalizeSmartPunctuation(str);
  if (removeUrls) s = stripUrls(s);
  s = s.replace(/\.\.\.+$/g, '').trim();
  return s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseTimeToMinutes(time) {
  const raw = String(time ?? '').trim();
  if (!raw) return null;
  const m = raw.match(/^(\d{1,2}):(\d{2})(?::\d{2})?(?:\s*([AaPp][Mm]))?$/);
  if (!m) return null;
  let hours = Number(m[1]);
  const mins = Number(m[2]);
  const meridiem = m[3] ? m[3].toLowerCase() : null;
  if (!Number.isFinite(hours) || !Number.isFinite(mins) || mins < 0 || mins > 59) return null;
  if (meridiem) {
    if (hours < 1 || hours > 12) return null;
    if (meridiem === 'am') hours = hours === 12 ? 0 : hours;
    else hours = hours === 12 ? 12 : hours + 12;
  } else if (hours < 0 || hours > 23) {
    return null;
  }
  return hours * 60 + mins;
}

function parseDateToUtcMs(date) {
  const m = String(date ?? '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const ms = Date.UTC(y, mo - 1, d);
  return Number.isFinite(ms) ? ms : null;
}

function getGapMinutes(prevMsg, currMsg) {
  if (!prevMsg || !currMsg) return null;
  // Prefer raw epoch timestamps only when both messages carry them (avoids timezone skew vs date+time).
  if (Number.isFinite(prevMsg.ts) && Number.isFinite(currMsg.ts)) {
    const diff = (currMsg.ts - prevMsg.ts) / 60_000;
    return diff >= 0 ? diff : null;
  }
  const prevDateMs = parseDateToUtcMs(prevMsg.date);
  const currDateMs = parseDateToUtcMs(currMsg.date);
  if (prevDateMs === null || currDateMs === null) return null;
  const prevMin = parseTimeToMinutes(prevMsg.time) ?? 0;
  const currMin = parseTimeToMinutes(currMsg.time) ?? 0;
  const diff = (currDateMs - prevDateMs) / 60_000 + (currMin - prevMin);
  return diff >= 0 ? diff : null;
}

function formatGapLabel(prevMsg, currMsg) {
  const mins = getGapMinutes(prevMsg, currMsg);
  if (mins === null || mins < GAP_THRESHOLD_MIN) return '';
  if (mins >= 1440) {
    const days = mins < 2160 ? 1 : Math.round(mins / 1440);
    return days === 1 ? '1 day later' : `${days} days later`;
  }
  const hours = Math.floor(mins / 60);
  return `${hours}h later`;
}

function timeDistanceMinutes(a, b) {
  const ma = parseTimeToMinutes(a);
  const mb = parseTimeToMinutes(b);
  if (ma === null || mb === null) return Number.POSITIVE_INFINITY;
  return Math.abs(ma - mb);
}

function normalizeSenderKey(s) {
  return normalizeSmartPunctuation(s).trim().toLocaleLowerCase();
}

function isSameSender(msgSender, targetSender, youName) {
  if (!targetSender) return false;
  const ms = normalizeSenderKey(msgSender);
  const ts = normalizeSenderKey(targetSender);
  const yn = normalizeSenderKey(youName);
  if (!ms || !ts) return false;
  if (ms === ts) return true;
  if (ts === 'you' && (ms === 'you' || (yn && ms === yn))) return true;
  if (ms === 'you' && yn && ts === yn) return true;
  return false;
}

/**
 * Parse a moment label like "[22:14] YOU: hey did you reach / SAMAH: yes just now".
 */
export function parseMomentLabel(raw) {
  const s = normalizeSmartPunctuation(raw).trim();
  const m = s.match(/^\[(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[AaPp][Mm])?)\]\s*([^:\n]{1,60}):\s*([\s\S]+)$/);
  if (!m) return null;
  const time = m[1].trim();
  const senderRaw = m[2].trim();
  const rest = m[3].trim();

  // Split paired exchange only on " / SENDER: " so inline slashes like "yes/no" remain intact.
  const pairMatch = rest.match(/^([\s\S]+?)\s+\/\s+([^:/\n]{1,40}):\s+([\s\S]+)$/);
  if (pairMatch) {
    return {
      time,
      senderRaw,
      firstSnippet: pairMatch[1].trim(),
      secondSenderRaw: pairMatch[2].trim(),
      secondSnippet: pairMatch[3].trim(),
    };
  }
  return {
    time,
    senderRaw,
    firstSnippet: rest,
    secondSenderRaw: null,
    secondSnippet: null,
  };
}

function scoreCandidate(messages, idx, { targetTime, targetSender, youName, pairSender, pairSnippet, matchRank = 0, tieRatio = 0 }) {
  const msg = messages[idx];
  const senderOk = targetSender && isSameSender(msg.sender, targetSender, youName) ? 1 : 0;
  const tDist = targetTime ? timeDistanceMinutes(msg.time, targetTime) : Number.POSITIVE_INFINITY;
  const exactTime = targetTime && tDist === 0 ? 1 : 0;

  let pairMatch = 0;
  if (pairSnippet) {
    const next = messages[idx + 1];
    if (next) {
      const pairNorm = normalizeMatchText(pairSnippet, { removeUrls: true });
      const nextNorm = normalizeMatchText(next.text, { removeUrls: true });
      const nextSenderOk = !pairSender || isSameSender(next.sender, pairSender, youName);
      if (pairNorm.length >= 2 && nextNorm && (nextNorm.includes(pairNorm) || pairNorm.includes(nextNorm)) && nextSenderOk) {
        pairMatch = 2;
      } else if (nextSenderOk && next.sender !== msg.sender) {
        pairMatch = 1;
      }
    }
  }

  // Higher tuple elements win first.
  return [
    matchRank,
    pairMatch,
    exactTime,
    senderOk,
    -tDist,
    tieRatio,
  ];
}

function compareScores(a, b) {
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return 0;
}

function pickBest(messages, scored) {
  if (!scored.length) return -1;
  scored.sort((a, b) => compareScores(b.score, a.score));
  return scored[0].idx;
}

/**
 * Locate the exact anchor message index inside the full archive messages array.
 * Returns -1 instead of guessing a random unrelated message.
 */
export function findAnchorMessageIndex(messages, opts = {}) {
  if (!Array.isArray(messages) || !messages.length) return -1;
  const { date, time, sender, text, label, youName } = opts || {};

  // Scope by date when given; if that date has no messages at all, fail safely with -1.
  const targetDate = date ? String(date).trim() : '';
  const candidates = [];
  for (let i = 0; i < messages.length; i++) {
    if (!targetDate || messages[i]?.date === targetDate) candidates.push(i);
  }
  if (!candidates.length) return -1;

  const rawInput = String(label ?? text ?? '').trim();
  const parsedMoment = parseMomentLabel(rawInput);

  const targetTime = String(time || parsedMoment?.time || '').trim() || null;
  const targetSender = String(sender || parsedMoment?.senderRaw || '').trim() || null;
  const snippetText = parsedMoment ? parsedMoment.firstSnippet : rawInput;
  const pairSender = parsedMoment?.secondSenderRaw || null;
  const pairSnippet = parsedMoment?.secondSnippet || null;

  const normFull = normalizeMatchText(snippetText);
  const normNoUrl = normalizeMatchText(snippetText, { removeUrls: true });
  const hasSearchText = normFull.length > 0 || normNoUrl.length > 0;

  // Strategy 1: Exact normalized text match (preferring matching time, sender, and raw text).
  if (hasSearchText) {
    const exactMatches = [];
    for (const idx of candidates) {
      const msg = messages[idx];
      const msgFull = normalizeMatchText(msg.text);
      const msgNoUrl = normalizeMatchText(msg.text, { removeUrls: true });
      const exactFull = normFull.length > 0 && msgFull === normFull;
      const exactNoUrl = !exactFull && normNoUrl.length >= 4 && msgNoUrl === normNoUrl;
      if (exactFull || exactNoUrl) {
        exactMatches.push({
          idx,
          score: scoreCandidate(messages, idx, {
            targetTime,
            targetSender,
            youName,
            pairSender,
            pairSnippet,
            matchRank: exactFull ? 2 : 1,
          }),
        });
      }
    }
    const exactIdx = pickBest(messages, exactMatches);
    if (exactIdx !== -1) return exactIdx;
  }

  // Strategy 2: Moment label snippet match (parser slices snippets to 110 chars after stripping URLs).
  if (parsedMoment && (normNoUrl.length >= 2 || normFull.length >= 2)) {
    const momentMatches = [];
    const targetNeedle = normNoUrl || normFull;
    for (const idx of candidates) {
      const msg = messages[idx];
      const msgFull = normalizeMatchText(msg.text);
      const msgNoUrl = normalizeMatchText(msg.text, { removeUrls: true });
      const startsNoUrl = targetNeedle.length >= 2 && msgNoUrl.startsWith(targetNeedle);
      const startsFull = normFull.length >= 2 && msgFull.startsWith(normFull);
      const includesNoUrl = targetNeedle.length >= 4 && msgNoUrl.includes(targetNeedle);
      const includesFull = normFull.length >= 4 && msgFull.includes(normFull);
      if (!startsNoUrl && !startsFull && !includesNoUrl && !includesFull) continue;

      const tDist = targetTime ? timeDistanceMinutes(msg.time, targetTime) : Number.POSITIVE_INFINITY;
      const senderOk = !targetSender || isSameSender(msg.sender, targetSender, youName);
      // Avoid accidental tiny-token matches (e.g. "ok", "yes") on unrelated times/senders.
      if (targetNeedle.length < 10 && tDist > 2 && !senderOk) continue;
      if (targetNeedle.length < 6 && tDist !== 0) continue;

      const matchRank = (startsFull || startsNoUrl) ? 2 : 1;
      momentMatches.push({
        idx,
        score: scoreCandidate(messages, idx, {
          targetTime,
          targetSender,
          youName,
          pairSender,
          pairSnippet,
          matchRank,
        }),
      });
    }
    const momentIdx = pickBest(messages, momentMatches);
    if (momentIdx !== -1) return momentIdx;
  }

  // Strategy 3: Normalized substring match (>= 10 chars) on target date (closest time wins).
  const subNeedle = normNoUrl.length >= 10 ? normNoUrl : (normFull.length >= 10 ? normFull : '');
  if (subNeedle) {
    const subMatches = [];
    for (const idx of candidates) {
      const msg = messages[idx];
      const msgFull = normalizeMatchText(msg.text);
      const msgNoUrl = normalizeMatchText(msg.text, { removeUrls: true });
      const forwardMatch = msgNoUrl.includes(subNeedle) || (normFull.length >= 10 && msgFull.includes(normFull));
      const reverseMatch = !forwardMatch && (
        (msgNoUrl.length >= 10 && subNeedle.includes(msgNoUrl)) ||
        (msgFull.length >= 10 && normFull.includes(msgFull))
      );
      if (!forwardMatch && !reverseMatch) continue;

      const refLen = Math.max(msgNoUrl.length || msgFull.length, 1);
      const tieRatio = forwardMatch ? Math.min(subNeedle.length / refLen, 1) : 0;
      subMatches.push({
        idx,
        score: scoreCandidate(messages, idx, {
          targetTime,
          targetSender,
          youName,
          pairSender,
          pairSnippet,
          matchRank: forwardMatch ? 2 : 1,
          tieRatio,
        }),
      });
    }
    const subIdx = pickBest(messages, subMatches);
    if (subIdx !== -1) return subIdx;
  }

  // Strategy 4: Fallback ONLY when date + valid time are provided and no non-matching text was supplied.
  if (targetDate && targetTime && parseTimeToMinutes(targetTime) !== null && !hasSearchText) {
    const timeMatches = candidates.map((idx) => ({
      idx,
      score: scoreCandidate(messages, idx, {
        targetTime,
        targetSender,
        youName,
        matchRank: 0,
      }),
    }));
    return pickBest(messages, timeMatches);
  }

  return -1;
}

/**
 * Slice a full, untruncated conversation window around anchorIdx with date & time-gap markers.
 */
export function sliceContextWindow(messages, anchorIdx, before = DEFAULT_STEP, after = DEFAULT_STEP) {
  const total = Array.isArray(messages) ? messages.length : 0;
  if (!total || !Number.isInteger(anchorIdx) || anchorIdx < 0 || anchorIdx >= total) {
    return {
      items: [],
      startIdx: 0,
      endIdx: -1,
      total,
      anchorIdx: -1,
      hasEarlier: false,
      hasLater: false,
      earlierCount: 0,
      laterCount: 0,
    };
  }

  const safeBefore = Math.max(0, Number.isFinite(before) ? Math.floor(before) : DEFAULT_STEP);
  const safeAfter = Math.max(0, Number.isFinite(after) ? Math.floor(after) : DEFAULT_STEP);
  const startIdx = Math.max(0, anchorIdx - safeBefore);
  const endIdx = Math.min(total - 1, anchorIdx + safeAfter);

  const items = [];
  for (let idx = startIdx; idx <= endIdx; idx++) {
    const m = messages[idx] || {};
    const prev = idx > startIdx ? messages[idx - 1] : null;
    const dateBreak = idx === startIdx || String(m.date ?? '') !== String(prev?.date ?? '');
    const gapLabel = prev ? formatGapLabel(prev, m) : '';

    items.push({
      idx,
      ts: m.ts,
      date: String(m.date ?? ''),
      time: String(m.time ?? ''),
      sender: String(m.sender ?? ''),
      text: String(m.text ?? ''), // Full untruncated text — never sliced!
      isMediaOnly: Boolean(m.isMediaOnly),
      isHit: idx === anchorIdx,
      dateBreak,
      gapLabel,
    });
  }

  return {
    items,
    startIdx,
    endIdx,
    total,
    anchorIdx,
    hasEarlier: startIdx > 0,
    hasLater: endIdx < total - 1,
    earlierCount: startIdx,
    laterCount: total - 1 - endIdx,
  };
}

function prefersReducedMotion() {
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

/**
 * Pure DOM frosted-glass modal / slide-up sheet controller for full scrollable conversation context.
 * Zero inline event handlers (strict CSP compatible).
 */
export function buildContextModalController({ getMessages, getMeta, esc = defaultEsc } = {}) {
  let backdrop = null;
  let sheet = null;
  let titleEl = null;
  let subtitleEl = null;
  let noteEl = null;
  let scrollEl = null;
  let jumpBtn = null;
  let closeBtn = null;
  let lastFocus = null;
  let active = null; // { messages, anchorIdx, before, after, isFallback, date, youName }

  function ensureMounted() {
    if (backdrop && backdrop.isConnected) return;
    backdrop = document.createElement('div');
    backdrop.className = 'cv-backdrop hidden';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-labelledby', 'cv-modal-title');

    sheet = document.createElement('div');
    sheet.className = 'cv-sheet';

    const header = document.createElement('header');
    header.className = 'cv-header';

    const heading = document.createElement('div');
    heading.className = 'cv-heading';

    titleEl = document.createElement('h2');
    titleEl.className = 'cv-title';
    titleEl.id = 'cv-modal-title';
    titleEl.textContent = 'Conversation context';

    subtitleEl = document.createElement('div');
    subtitleEl.className = 'cv-subtitle';

    heading.append(titleEl, subtitleEl);

    const actions = document.createElement('div');
    actions.className = 'cv-actions';

    jumpBtn = document.createElement('button');
    jumpBtn.type = 'button';
    jumpBtn.className = 'cv-jump-btn';
    jumpBtn.textContent = 'Jump to quote';

    closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'cv-close-btn';
    closeBtn.setAttribute('aria-label', 'Close conversation context');
    closeBtn.textContent = '×';

    actions.append(jumpBtn, closeBtn);
    header.append(heading, actions);

    noteEl = document.createElement('div');
    noteEl.className = 'cv-note hidden';

    scrollEl = document.createElement('div');
    scrollEl.className = 'cv-scroll';
    scrollEl.tabIndex = 0;

    sheet.append(header, noteEl, scrollEl);
    backdrop.append(sheet);
    document.body.append(backdrop);

    // Event bindings (no inline handlers)
    closeBtn.addEventListener('click', close);
    jumpBtn.addEventListener('click', () => scrollToHit('smooth'));
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) close();
    });
    scrollEl.addEventListener('click', (e) => {
      const earlierBtn = e.target.closest?.('.cv-load-earlier');
      if (earlierBtn && active) {
        loadMore('earlier');
        return;
      }
      const laterBtn = e.target.closest?.('.cv-load-later');
      if (laterBtn && active) {
        loadMore('later');
      }
    });
  }

  function handleKeydown(e) {
    if (!backdrop || backdrop.classList.contains('hidden')) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
      return;
    }
    if (e.key === 'Tab' && sheet) {
      const focusable = Array.from(sheet.querySelectorAll('button:not([disabled]), [tabindex="0"]'))
        .filter((el) => !el.classList.contains('hidden') && el.offsetParent !== null);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  }

  function isYouSender(sender, youName) {
    const sk = normalizeSenderKey(sender);
    const yk = normalizeSenderKey(youName);
    return sk === 'you' || (Boolean(yk) && sk === yk);
  }

  function renderWindow() {
    if (!active || !scrollEl) return;
    const { messages, anchorIdx, before, after, youName, date } = active;
    const win = sliceContextWindow(messages, anchorIdx, before, after);

    if (!win.items.length) {
      subtitleEl.textContent = date || 'No matching message';
      jumpBtn.disabled = true;
      scrollEl.innerHTML = `<div class="cv-empty">Couldn't locate this exact message in the loaded archive.</div>`;
      return;
    }

    jumpBtn.disabled = false;
    const rangeStart = win.startIdx + 1;
    const rangeEnd = win.endIdx + 1;
    const labelDate = win.items.find((x) => x.isHit)?.date || date || '';
    const parts = [];
    if (labelDate) parts.push(labelDate);
    parts.push(`Showing ${rangeStart}–${rangeEnd} of ${win.total.toLocaleString()} messages`);
    subtitleEl.textContent = parts.join(' · ');

    const html = [];
    if (win.hasEarlier) {
      const nextStep = Math.min(DEFAULT_STEP, win.earlierCount);
      html.push(
        `<div class="cv-pager-wrap"><button type="button" class="cv-pager-btn cv-load-earlier">Load earlier (+${nextStep})</button></div>`
      );
    }

    for (const item of win.items) {
      if (item.dateBreak && item.date) {
        const dateLabel = item.gapLabel ? `${item.date} · ${item.gapLabel}` : item.date;
        html.push(`<div class="cv-divider cv-date-pill"><span>${esc(dateLabel)}</span></div>`);
      } else if (item.gapLabel) {
        html.push(`<div class="cv-divider cv-gap-pill"><span>${esc(item.gapLabel)}</span></div>`);
      }

      const side = isYouSender(item.sender, youName) ? 'you' : 'partner';
      const hitClass = item.isHit ? ' hit' : '';
      const mediaClass = item.isMediaOnly ? ' media-only' : '';
      const bodyHtml = esc(item.text).replace(/\n/g, '<br>');
      const hitBadge = item.isHit ? `<span class="cv-hit-pill">Matched line</span>` : '';

      html.push(
        `<div class="cv-row ${side}">` +
          `<article class="cv-bubble ${side}${hitClass}${mediaClass}"${item.isHit ? ' aria-current="true"' : ''}>` +
            `<div class="cv-meta"><span class="cv-sender">${esc(item.sender)}</span>${item.time ? `<span class="cv-time">${esc(item.time)}</span>` : ''}${hitBadge}</div>` +
            `<div class="cv-text">${bodyHtml}</div>` +
          `</article>` +
        `</div>`
      );
    }

    if (win.hasLater) {
      const nextStep = Math.min(DEFAULT_STEP, win.laterCount);
      html.push(
        `<div class="cv-pager-wrap"><button type="button" class="cv-pager-btn cv-load-later">Load later (+${nextStep})</button></div>`
      );
    }

    scrollEl.innerHTML = html.join('');
  }

  function loadMore(direction) {
    if (!active || !scrollEl) return;
    const prevHeight = scrollEl.scrollHeight;
    const prevTop = scrollEl.scrollTop;

    if (direction === 'earlier') {
      active.before += DEFAULT_STEP;
      renderWindow();
      // Keep the user anchored to the exact message they were reading when prepending earlier lines.
      scrollEl.scrollTop = prevTop + (scrollEl.scrollHeight - prevHeight);
    } else {
      active.after += DEFAULT_STEP;
      renderWindow();
      scrollEl.scrollTop = prevTop;
    }
  }

  function scrollToHit(behavior = 'smooth') {
    if (!scrollEl) return;
    const hitEl = scrollEl.querySelector('.cv-bubble.hit');
    if (!hitEl) return;
    const actualBehavior = prefersReducedMotion() ? 'instant' : behavior;
    hitEl.scrollIntoView({ block: 'center', behavior: actualBehavior });
  }

  function open(opts = {}) {
    ensureMounted();
    lastFocus = document.activeElement;

    const meta = typeof getMeta === 'function' ? (getMeta() || {}) : {};
    const youName = opts.youName || meta.youName || 'You';
    const rawArchive = typeof getMessages === 'function' ? getMessages() : [];
    const archive = Array.isArray(rawArchive) ? rawArchive : [];
    const fallbackMsgs = Array.isArray(opts.fallbackMsgs) ? opts.fallbackMsgs : [];

    let messages = [];
    let anchorIdx = -1;
    let noteText = '';
    let isFallback = false;

    if (archive.length > 0) {
      anchorIdx = findAnchorMessageIndex(archive, {
        date: opts.date,
        time: opts.time,
        sender: opts.sender,
        text: opts.text,
        label: opts.label,
        youName,
      });
      if (anchorIdx >= 0) {
        messages = archive;
      }
    }

    if (!messages.length && fallbackMsgs.length > 0) {
      isFallback = true;
      messages = fallbackMsgs.map((m) => ({
        ts: m.ts,
        date: String(m.date || opts.date || ''),
        time: String(m.time || ''),
        sender: String(m.sender || ''),
        text: String(m.text ?? ''),
        isMediaOnly: Boolean(m.isMediaOnly),
      }));
      const hitIdx = fallbackMsgs.findIndex((m) => Boolean(m?.hit));
      anchorIdx = hitIdx >= 0 ? hitIdx : Math.floor(messages.length / 2);
      noteText = archive.length > 0
        ? "Showing saved excerpt — exact line wasn't found in the full archive"
        : "Showing saved excerpt — full archive isn't loaded";
    } else if (!messages.length) {
      messages = archive;
      anchorIdx = -1;
      noteText = archive.length > 0
        ? "Couldn't pinpoint this exact quote in the full archive"
        : 'No saved messages are loaded yet';
    }

    active = {
      messages,
      anchorIdx,
      before: DEFAULT_STEP,
      after: DEFAULT_STEP,
      isFallback,
      date: String(opts.date || ''),
      youName,
    };

    if (noteText) {
      noteEl.textContent = noteText;
      noteEl.classList.remove('hidden');
    } else {
      noteEl.textContent = '';
      noteEl.classList.add('hidden');
    }

    renderWindow();
    backdrop.classList.remove('hidden');
    document.body.classList.add('cv-open');
    document.addEventListener('keydown', handleKeydown);

    requestAnimationFrame(() => {
      scrollToHit('instant');
      closeBtn.focus({ preventScroll: true });
    });
  }

  function close() {
    if (!backdrop || backdrop.classList.contains('hidden')) return;
    backdrop.classList.add('hidden');
    document.body.classList.remove('cv-open');
    document.removeEventListener('keydown', handleKeydown);
    active = null;
    if (lastFocus && typeof lastFocus.focus === 'function') {
      try {
        lastFocus.focus({ preventScroll: true });
      } catch {
        // Ignore if trigger element was unmounted while modal was open.
      }
    }
    lastFocus = null;
  }

  return { open, close };
}

/**
 * Ready-to-paste stylesheet using Afterglow's frosted-glass theme tokens
 * so Bubblegum, Anime, and Café all feel native.
 */
export const CONTEXT_VIEWER_CSS = `
/* ---------- Full Scrollable Conversation Context Modal ---------- */
body.cv-open {
  overflow: hidden;
}

.cv-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1200;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(10, 8, 18, 0.48);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  animation: cv-fade-in 0.18s ease-out;
}

.cv-backdrop.hidden {
  display: none;
}

.cv-sheet {
  width: min(760px, 100%);
  max-height: min(86vh, 820px);
  display: flex;
  flex-direction: column;
  border-radius: var(--radius-xl, 28px);
  background: var(--glass, var(--surface-solid));
  border: 1px solid var(--border);
  box-shadow: var(--shadow-lg, 0 24px 64px -18px rgba(0, 0, 0, 0.55));
  color: var(--text);
  overflow: hidden;
  backdrop-filter: blur(22px) saturate(1.3);
  -webkit-backdrop-filter: blur(22px) saturate(1.3);
  animation: cv-rise-in 0.22s cubic-bezier(0.22, 1, 0.36, 1);
}

.cv-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 20px;
  border-bottom: 1px solid var(--border);
  background: var(--surface-solid);
  flex-shrink: 0;
}

.cv-heading {
  min-width: 0;
}

.cv-title {
  margin: 0;
  font-family: var(--font-display, inherit);
  font-size: 1.05rem;
  font-weight: 700;
  line-height: 1.2;
  color: var(--text);
}

.cv-subtitle {
  margin-top: 3px;
  font-size: 0.78rem;
  color: var(--muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cv-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.cv-jump-btn {
  appearance: none;
  border: 1px solid var(--border);
  background: var(--surface-2);
  color: var(--text);
  font: inherit;
  font-size: 0.78rem;
  font-weight: 600;
  padding: 7px 12px;
  border-radius: 999px;
  cursor: pointer;
  transition: transform 0.14s ease, background 0.14s ease, border-color 0.14s ease;
}

.cv-jump-btn:hover:not(:disabled) {
  background: var(--accent-soft, var(--surface-2));
  border-color: var(--accent);
}

.cv-jump-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.cv-close-btn {
  appearance: none;
  width: 34px;
  height: 34px;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: var(--surface-2);
  color: var(--text);
  font-size: 1.25rem;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background 0.14s ease, border-color 0.14s ease;
}

.cv-close-btn:hover {
  border-color: var(--accent);
  color: var(--accent);
}

.cv-note {
  padding: 8px 20px;
  font-size: 0.78rem;
  color: var(--muted);
  background: var(--surface-2);
  border-bottom: 1px solid var(--border);
  flex-shrink: 0;
}

.cv-note.hidden {
  display: none;
}

.cv-scroll {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  padding: 18px 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.cv-scroll:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}

.cv-pager-wrap {
  display: flex;
  justify-content: center;
  padding: 6px 0 10px;
}

.cv-pager-btn {
  appearance: none;
  border: 1px solid var(--border);
  background: var(--surface-solid);
  color: var(--text);
  font: inherit;
  font-size: 0.8rem;
  font-weight: 600;
  padding: 8px 16px;
  border-radius: 999px;
  cursor: pointer;
  box-shadow: var(--shadow-sm, 0 2px 10px rgba(0, 0, 0, 0.08));
  transition: border-color 0.14s ease, transform 0.14s ease, background 0.14s ease;
}

.cv-pager-btn:hover {
  border-color: var(--accent);
  background: var(--surface-2);
  transform: translateY(-1px);
}

.cv-divider {
  display: flex;
  justify-content: center;
  margin: 10px 0 4px;
}

.cv-date-pill span {
  font-size: 0.72rem;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: var(--muted);
  background: var(--surface-solid);
  border: 1px solid var(--border);
  padding: 4px 12px;
  border-radius: 999px;
}

.cv-gap-pill span {
  font-size: 0.71rem;
  color: var(--dim, var(--muted));
  padding: 2px 10px;
  border-radius: 999px;
  background: var(--surface-2);
}

.cv-row {
  display: flex;
  width: 100%;
}

.cv-row.you {
  justify-content: flex-end;
}

.cv-row.partner {
  justify-content: flex-start;
}

.cv-bubble {
  max-width: min(82%, 520px);
  padding: 10px 14px;
  border-radius: 18px;
  border: 1px solid var(--border);
  font-size: 0.92rem;
  line-height: 1.46;
  word-wrap: break-word;
  overflow-wrap: anywhere;
  position: relative;
}

.cv-bubble.you {
  background: var(--accent);
  color: var(--accent-ink);
  border-color: transparent;
  border-bottom-right-radius: 6px;
}

.cv-bubble.partner {
  background: var(--surface-solid);
  color: var(--text);
  border-bottom-left-radius: 6px;
}

.cv-bubble.media-only .cv-text {
  font-style: italic;
  opacity: 0.85;
}

.cv-bubble.hit {
  box-shadow: 0 0 0 3px var(--accent-2), 0 0 22px -2px var(--accent-2);
  border-color: var(--accent-2);
}

.cv-bubble.you.hit {
  box-shadow: 0 0 0 3px var(--accent-ink), 0 0 0 6px var(--accent-2), 0 0 24px -2px var(--accent-2);
}

.cv-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 0.72rem;
  margin-bottom: 4px;
  opacity: 0.82;
}

.cv-sender {
  font-weight: 700;
}

.cv-time {
  font-variant-numeric: tabular-nums;
}

.cv-hit-pill {
  font-size: 0.66rem;
  font-weight: 700;
  padding: 1px 7px;
  border-radius: 999px;
  background: var(--accent-2);
  color: #ffffff;
  opacity: 1;
}

.cv-bubble.you .cv-hit-pill {
  background: var(--accent-ink);
  color: var(--accent);
}

.cv-empty {
  margin: auto;
  text-align: center;
  color: var(--muted);
  font-size: 0.92rem;
  padding: 36px 20px;
}

@keyframes cv-fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes cv-rise-in {
  from { opacity: 0; transform: translateY(14px) scale(0.985); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

@media (max-width: 640px) {
  .cv-backdrop {
    align-items: flex-end;
    padding: 0;
  }

  .cv-sheet {
    width: 100%;
    max-height: 90dvh;
    border-bottom-left-radius: 0;
    border-bottom-right-radius: 0;
    border-bottom: 0;
    animation: cv-sheet-up 0.24s cubic-bezier(0.22, 1, 0.36, 1);
  }

  .cv-header {
    padding: 14px 16px;
  }

  .cv-scroll {
    padding: 14px 12px 24px;
  }

  .cv-bubble {
    max-width: 88%;
    font-size: 0.9rem;
  }
}

@keyframes cv-sheet-up {
  from { opacity: 0.4; transform: translateY(28px); }
  to { opacity: 1; transform: translateY(0); }
}

@media (prefers-reduced-motion: reduce) {
  .cv-backdrop,
  .cv-sheet,
  .cv-jump-btn,
  .cv-close-btn,
  .cv-pager-btn {
    animation: none;
    transition: none;
  }
}
`;
