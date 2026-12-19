import {
  parseUploadedFiles,
  parseFromUrl,
  parseWhatsAppText,
  detectParticipants,
  buildSkeleton,
  reanalyzeSkeleton,
  runWorkerBuild,
  createSampleArchive,
  createLazyMediaIndex,
} from './parser.js?v=29';
import { buildArchivePsychology, buildChatQuiz } from './psych-engine.js?v=35';
import {
  generateAfterglowAI,
  buildClipboardPacket,
  applyAiDayReadings,
  extractJson,
  describeProvider,
} from './ai-engine.js?v=29';
import { askOracle } from './oracle.js?v=35';
import { saveArchive, loadArchive, clearArchive, exportPortableHtml } from './storage.js?v=29';
import { initOneko } from './oneko.js?v=29';

const shellEl = document.getElementById('shell');
const sidebarEl = document.getElementById('sidebar');
const sbArchiveEl = document.getElementById('sb-archive');
const sbModeWrap = document.getElementById('sb-mode-wrap');
const sbExportBtn = document.getElementById('sb-export');
const sbNewBtn = document.getElementById('sb-new');
const sbPet = document.getElementById('sb-pet');
const appEl = document.getElementById('app');
const tabBar = document.getElementById('tab-bar');
const headerMeta = document.getElementById('header-meta');
const btnExport = document.getElementById('btn-export');
const btnNew = document.getElementById('btn-new');
const selPet = document.getElementById('sel-pet');
const lightbox = document.getElementById('lightbox');

const persistSavedGemini = localStorage.getItem('ag_persist_gemini_key') === 'true';

const savedEngine = localStorage.getItem('ag_engine');
const defaultEngine = savedEngine && savedEngine !== 'auto' ? savedEngine : 'local';

const THEME_NAMES = {
  midnight: 'Midnight',
  sakura: 'Sakura',
  cyber: 'Cyber',
  csm: 'Chainsaw Man',
  ironman: 'Iron Man',
  spiderman: 'Spider-Man',
  aot: 'Survey Corps',
  bubblegum: 'Pop',
  paper: 'Paper',
  slate: 'Slate',
  night: 'Midnight',
};
const BASE_THEMES = ['midnight', 'sakura', 'cyber', 'csm', 'ironman', 'spiderman', 'aot', 'bubblegum', 'paper', 'slate', 'night'];
const savedRawTheme = localStorage.getItem('ag_theme');
const initialTheme = savedRawTheme === 'night' ? 'midnight' : (BASE_THEMES.includes(savedRawTheme) ? savedRawTheme : 'midnight');

const SPLASH_FACTS = [
  'Data stays on your device!',
  '9 atmospheres — tap a dot!',
  'Pull the Ripcord for a random day!',
  'Zero sign-up needed!',
  'Verdict roulette unlocked inside!',
  'Tap anywhere — cat follows!',
];

const ROULETTE_LABELS = [
  '3 AM Overthinkers',
  'Married Couple Energy',
  'Chaotic Besties',
  'Senpai & Kohai',
  'Slow-Burn Romance',
  'Cozy Dads Energy',
];

const state = {
  parsed: null,
  participants: [],
  skeleton: null,
  savedArchive: null,
  tab: 'timeline',
  search: '',
  moodFilter: 'all',
  theme: initialTheme,
  baseTheme: initialTheme,
  verdictRevealed: false,
  verdictAnimating: false,
  verdictJustRevealed: false,
  verdictSpinText: ROULETTE_LABELS[0],
  quizAnswers: {},
  quizSubmitted: false,
  splashIdx: 0,
  selectedDate: null,
  graphRange: 'all',
  urlBusy: false,
  engine: defaultEngine,
  workerUrl: localStorage.getItem('ag_worker_url') || '',
  persistGeminiKey: persistSavedGemini,
  geminiKey: (persistSavedGemini ? localStorage.getItem('ag_gemini_key') : '') || '',
  aiBusy: false,
  aiStatus: '',
  aiPct: 0,
  aiAbort: null,
  oracleLog: [],
  oraclePersona: 'oracle',
  oracleBusy: false,
  oracleAbort: null,
  pendingAiAction: null,
  showAiSettings: false,
  showClipboardModal: false,
  timelineLimit: 25,
  monthFilter: 'all',
  modeOverride: 'auto',
  partnerFilter: 'all',
  phraseOverrides: (() => { try { return JSON.parse(localStorage.getItem('ag_phrase_overrides') || '{}'); } catch { return {}; } })(),
  dismissedInsights: (() => { try { return JSON.parse(localStorage.getItem('ag_dismissed_insights') || '[]'); } catch { return []; } })(),
  threadSearch: '',
  zipThreadBusy: false,
  parsingBusy: false,
};

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function formatOracleText(txt) {
  return esc(txt)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[\[(\d{4}-\d{2}-\d{2})\]\]/g, '<button class="date-chip" data-jump="$1">$1</button>');
}

function renderNarrativeWithQuotes(text, dateStr, contexts) {
  const escaped = esc(text);
  return escaped.replace(/&#39;([^&#]{7,120})&#39;/g, (full, inner) => {
    const rawKey = inner.replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
    const hasCtx = contexts && Object.keys(contexts).some((k) => k === rawKey || k.includes(rawKey.slice(0, 24)));
    if (!hasCtx) return `'${inner}'`;
    return `<button class="q-chip" data-qdate="${dateStr}" data-qkey="${esc(rawKey)}">'${inner}'</button>`;
  });
}

function scoreRingHtml(score) {
  const s = Number(score) || 0;
  const pct = Math.max(0, Math.min(100, s * 10));
  const r = 16;
  const c = 2 * Math.PI * r;
  const offset = c - (pct / 100) * c;
  const col = scoreColor(s);
  return `
    <div class="score-ring" title="Day score ${score}/10">
      <svg width="40" height="40" viewBox="0 0 40 40">
        <circle cx="20" cy="20" r="${r}" fill="none" stroke="var(--surface-2)" stroke-width="3" />
        <circle cx="20" cy="20" r="${r}" fill="none" stroke="${col}" stroke-width="3"
          stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}" stroke-linecap="round" />
      </svg>
      <span>${score}</span>
    </div>
  `;
}

function psychKind(concept = '') {
  const c = concept.toLowerCase();
  if (c.includes('repair') || c.includes('recovery')) return 'repair';
  if (c.includes('push') || c.includes('chasing') || c.includes('restart') || c.includes('trajectory')) return 'pacing';
  if (c.includes('flood') || c.includes('midnight') || c.includes('swings')) return 'flood';
  return 'bids';
}

function providerInfo() {
  return describeProvider(state.engine, state.workerUrl, state.geminiKey);
}

function peakArchiveHour(hourly = []) {
  if (!hourly.length) return { label: '—', total: 0 };
  const top = hourly.slice().sort((a, b) => b.total - a.total)[0];
  if (!top || !top.total) return { label: '—', total: 0 };
  return { label: `${String(top.h).padStart(2, '0')}:00`, total: top.total };
}

function hydrateArchive(skel) {
  if (!skel?.days?.length) return skel;
  const staleClinical = skel.psychology?.some((c) => /gottman|fbi|levine|attachment pacing/i.test(`${c.concept} ${c.source || ''}`));
  if (skel.insufficientData === undefined || !skel.psychStats || !skel.verdict || staleClinical) {
    const mode = skel.meta.mode || 'friends';
    const res = buildArchivePsychology(skel.days, [], skel.meta.youName, skel.meta.partnerName, mode, []);
    skel.psychStats = res.stats;
    skel.insufficientData = res.insufficientData;
    skel.insufficientReason = res.insufficientReason;
    skel.psychology = res.cards;
    skel.discoveredPatterns = res.discovered;
    skel.verdict = res.verdict;
    skel.meta.mode = skel.meta.mode || res.mode;
  }
  return skel;
}

function setTheme(theme) {
  const normalized = theme === 'night' ? 'midnight' : theme;
  state.theme = normalized;
  document.documentElement.setAttribute('data-theme', normalized);
  if (BASE_THEMES.includes(normalized)) {
    state.baseTheme = normalized;
    localStorage.setItem('ag_theme', normalized);
  }
  const themeColors = {
    midnight: '#07080c', sakura: '#0c070b', cyber: '#030508', csm: '#09070a',
    ironman: '#070507', spiderman: '#04050a', aot: '#050a08', slate: '#13161d',
    bubblegum: '#f6f4ef', paper: '#f6f3ec',
  };
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', themeColors[normalized] || '#07080c');
  document.querySelectorAll('.th-btn').forEach((b) => b.classList.toggle('active', b.dataset.th === normalized));
  if (state.skeleton) {
    const g = document.getElementById('day-line-graph');
    if (g) buildDayLineGraph(g, state.skeleton.days);
  }
}

function moodMeta(s) {
  const vId = s?.verdict?.id;
  if (vId === 'night-owls') return { emoji: '🌙', label: 'Late-night energy — most activity peaks after midnight.' };
  if (vId === 'should-get-married') return { emoji: '💘', label: 'High warmth — quick replies and strong affection cues.' };
  if (vId === 'senpai-kohai') return { emoji: '🌸', label: 'Asymmetric pacing — one writes stories, the other reacts.' };
  if (vId === 'married-couple') return { emoji: '☕', label: 'Cozy balance — steady rhythm and everyday banter.' };
  if (vId === 'chaotic-besties') return { emoji: '⚡', label: 'Fast chaotic bursts — lots of multi-text ping-pong.' };
  if (vId === 'solo-vault') return { emoji: '📓', label: 'Personal notebook vibe — reminders, thoughts, and saved links.' };
  return { emoji: '🤠', label: 'Dry & direct vibe — crisp check-ins with low fluff.' };
}

function spawnConfetti() {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const layer = document.createElement('div');
  layer.className = 'confetti-layer';
  const colors = ['#ff6b9d', '#3b82f6', '#a855f7', '#34d399', '#ffd166'];
  for (let i = 0; i < 32; i++) {
    const p = document.createElement('span');
    p.className = 'confetti-piece';
    p.style.left = `${(Math.random() * 96 + 2).toFixed(1)}vw`;
    p.style.background = colors[i % colors.length];
    p.style.setProperty('--dur', `${(1.5 + Math.random() * 0.9).toFixed(2)}s`);
    p.style.setProperty('--delay', `${(Math.random() * 0.25).toFixed(2)}s`);
    p.style.setProperty('--drift', `${(Math.random() * 160 - 80).toFixed(0)}px`);
    if (i % 3 === 0) p.style.borderRadius = '50%';
    layer.appendChild(p);
  }
  document.body.appendChild(layer);
  setTimeout(() => layer.remove(), 2600);
}

function splashTagHtml() {
  return `<button type="button" class="splash-tag" id="btn-splash" title="Click for next fact">${esc(SPLASH_FACTS[state.splashIdx % SPLASH_FACTS.length])}</button>`;
}

function jumpToDate(dateStr) {
  state.tab = 'timeline';
  state.selectedDate = dateStr;
  state.moodFilter = 'all';
  state.search = '';
  const idx = (state.skeleton?.days || []).findIndex((d) => d.date === dateStr);
  if (idx >= state.timelineLimit) state.timelineLimit = idx + 15;
  render();
  setTimeout(() => document.getElementById(`day-${dateStr}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 40);
}

function scoreColor(s) {
  if (s >= 8) return 'var(--green)';
  if (s >= 6) return 'var(--accent)';
  if (s >= 4) return 'var(--amber)';
  return 'var(--rose)';
}

function buildDayLineGraph(container, allDays) {
  if (!container || !allDays.length) return;
  const days = state.graphRange === '7' ? allDays.slice(-7)
    : state.graphRange === '14' ? allDays.slice(-14)
    : state.graphRange === '30' ? allDays.slice(-30)
    : allDays;
  const H = 260;
  const PAD_L = 34;
  const PAD_R = 22;
  const PAD_T = 20;
  const PAD_B = 34;
  const PLOT_H = H - PAD_T - PAD_B;
  const dayNum = (d) => Math.floor(new Date(`${d}T00:00:00Z`).getTime() / 86400000);

  const units = [0];
  const gapIdx = [];
  for (let i = 1; i < days.length; i++) {
    const diff = dayNum(days[i].date) - dayNum(days[i - 1].date);
    if (diff > 1) { units.push(units[i - 1] + 2.0); gapIdx.push(i); }
    else units.push(units[i - 1] + 1);
  }

  const STEP_PX = days.length < 15 ? 56 : 28;
  const W = Math.max(container.clientWidth || 720, PAD_L + PAD_R + Math.max(1, units[units.length - 1]) * STEP_PX);
  const xAt = (i) => days.length === 1 ? PAD_L + (W - PAD_L - PAD_R) / 2 : PAD_L + units[i] * STEP_PX;
  const yAt = (s) => PAD_T + ((10 - Math.max(0, Math.min(10, s))) / 10) * PLOT_H;

  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('width', W);
  svg.setAttribute('height', H);
  svg.style.display = 'block';
  const el = (tag, attrs, parent = svg) => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    parent.appendChild(n);
    return n;
  };

  const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#ff6b9d';
  const photoRing = getComputedStyle(document.documentElement).getPropertyValue('--photo-ring').trim() || '#a855f7';
  const defs = el('defs', {});
  const grad = el('linearGradient', { id: 'ag-area-grad', x1: '0', y1: '0', x2: '0', y2: '1' }, defs);
  el('stop', { offset: '0%', 'stop-color': accent, 'stop-opacity': '0.32' }, grad);
  el('stop', { offset: '100%', 'stop-color': accent, 'stop-opacity': '0.02' }, grad);
  const glow = el('filter', { id: 'ag-line-glow', x: '-10%', y: '-30%', width: '120%', height: '160%' }, defs);
  el('feGaussianBlur', { stdDeviation: '3.2', result: 'blur' }, glow);
  const merge = el('feMerge', {}, glow);
  el('feMergeNode', { in: 'blur' }, merge);
  el('feMergeNode', { in: 'SourceGraphic' }, merge);

  [0, 5, 10].forEach((v) => {
    const y = yAt(v);
    el('line', { x1: PAD_L, y1: y, x2: W - PAD_R, y2: y, stroke: 'rgba(148,163,184,0.16)', 'stroke-dasharray': '2 4' });
    const t = el('text', { x: PAD_L - 8, y: y + 3, 'text-anchor': 'end', fill: 'var(--dim)', 'font-size': '11', 'font-family': 'Inter, -apple-system, sans-serif' });
    t.textContent = v;
  });

  gapIdx.forEach((i) => {
    const gx = (xAt(i - 1) + xAt(i)) / 2;
    el('line', { x1: gx, y1: PAD_T, x2: gx, y2: H - PAD_B, stroke: 'rgba(148,163,184,0.2)', 'stroke-dasharray': '2 4' });
  });

  const baseY = yAt(0);
  let seg = [];
  const flush = () => {
    if (seg.length > 1) {
      const pts = seg.map((idx, k) => `${k === 0 ? 'M' : 'L'}${xAt(idx).toFixed(1)},${yAt(days[idx].score).toFixed(1)}`).join(' ');
      const firstX = xAt(seg[0]).toFixed(1);
      const lastX = xAt(seg[seg.length - 1]).toFixed(1);
      el('path', { d: `${pts} L${lastX},${baseY.toFixed(1)} L${firstX},${baseY.toFixed(1)} Z`, fill: 'url(#ag-area-grad)' });
      el('path', { class: 'ag-line-anim', d: pts, fill: 'none', stroke: accent, 'stroke-width': '2.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', filter: 'url(#ag-line-glow)' });
    }
    seg = [];
  };
  for (let i = 0; i < days.length; i++) {
    if (i > 0 && gapIdx.includes(i)) {
      flush();
      el('line', {
        x1: xAt(i - 1).toFixed(1),
        y1: yAt(days[i - 1].score).toFixed(1),
        x2: xAt(i).toFixed(1),
        y2: yAt(days[i].score).toFixed(1),
        stroke: accent,
        'stroke-width': '2',
        'stroke-dasharray': '5 4',
        'stroke-opacity': '0.7',
        'stroke-linecap': 'round',
      });
    }
    seg.push(i);
  }
  flush();

  const tipEl = document.getElementById('graph-tip');
  const crosshairColor = getComputedStyle(document.documentElement).getPropertyValue('--crosshair').trim() || 'rgba(148,163,184,0.28)';
  const crosshair = el('line', { x1: 0, y1: PAD_T, x2: 0, y2: H - PAD_B, stroke: crosshairColor, 'stroke-dasharray': '2 3', visibility: 'hidden' });

  const selIdx = Math.max(0, days.findIndex((d) => d.date === state.selectedDate));
  const labelEvery = days.length > 24 ? 3 : 1;
  days.forEach((d, i) => {
    const cx = xAt(i);
    const cy = yAt(d.score);
    const isSel = d.date === state.selectedDate;
    const showTick = isSel || (i % labelEvery === 0 && (labelEvery === 1 || selIdx < 0 || Math.abs(i - selIdx) >= 2));
    if (showTick) {
      const lbl = new Date(`${d.date}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
      const t = el('text', { x: cx, y: H - 10, 'text-anchor': 'middle', fill: isSel ? accent : 'var(--dim)', 'font-size': '11', 'font-weight': isSel ? '600' : '400', 'font-family': 'Inter, -apple-system, sans-serif' });
      t.textContent = lbl;
    }
    if ((d.photos || []).length > 0) {
      el('circle', { cx, cy, r: isSel ? 9.5 : 7.8, fill: 'none', stroke: photoRing, 'stroke-width': '1.8', opacity: '0.88' });
    }
    const dot = el('circle', {
      cx, cy, r: isSel ? 6.2 : 4.2,
      fill: isSel ? '#ffffff' : accent,
      stroke: isSel ? accent : 'var(--bg)', 'stroke-width': isSel ? 2.6 : 1.6,
    });
    const hit = el('circle', { cx, cy, r: 18, fill: 'transparent', style: 'cursor:pointer;' });
    hit.onmouseenter = () => {
      dot.setAttribute('r', '7');
      crosshair.setAttribute('x1', cx);
      crosshair.setAttribute('x2', cx);
      crosshair.setAttribute('visibility', 'visible');
      if (tipEl) {
        tipEl.textContent = `${d.date} · ${d.score}/10 · ${d.total} msgs`;
        tipEl.classList.remove('hidden');
      }
    };
    hit.onmouseleave = () => {
      dot.setAttribute('r', isSel ? '6.2' : '4.5');
      crosshair.setAttribute('visibility', 'hidden');
      tipEl?.classList.add('hidden');
    };
    hit.onclick = () => jumpToDate(d.date);
  });

  container.innerHTML = '';
  container.appendChild(svg);
  container.scrollLeft = Math.max(0, xAt(selIdx) - container.clientWidth / 2);
}

async function handleFiles(fileList) {
  try {
    state.parsed?.mediaIndex?.revokeAll?.();
    state.parsed = await parseUploadedFiles(fileList, globalThis.JSZip);
    if (state.parsed.importedSkeleton) {
      state.skeleton = hydrateArchive(state.parsed.importedSkeleton);
      state.oracleLog = [];
      saveArchive(state.skeleton, state.parsed?.messages || [], state.parsed?.mediaIndex);
      render();
      return;
    }
    if (state.parsed.source === 'instagram-multi') {
      state.threadSearch = '';
      render();
      return;
    }
    if (!state.parsed.messages.length) throw new Error('No messages detected in that export.');
    state.participants = detectParticipants(state.parsed.messages);
    if (state.participants.length <= 2) {
      finalizeSkeleton(state.participants[0]?.name || 'You', state.participants[1]?.name || 'Partner');
    } else {
      render();
    }
  } catch (err) {
    alert(err.message || 'Could not read that file.');
  }
}

async function finalizeSkeleton(youName, partnerName) {
  state.modeOverride = 'auto';
  state.partnerFilter = 'all';
  state.timelineLimit = 25;
  state.monthFilter = 'all';
  state.parsingBusy = true;
  render();
  try {
    state.skeleton = await runWorkerBuild({
      messages: state.parsed.messages,
      youName,
      partnerName,
      modeOverride: 'auto',
      partnerFilter: 'all',
      phraseOverrides: state.phraseOverrides,
    });
    state.oracleLog = [];
    await saveArchive(state.skeleton, state.parsed.messages, state.parsed.mediaIndex);
  } finally {
    state.parsingBusy = false;
    render();
  }
}

function renderLanding() {
  shellEl?.classList.remove('has-archive');
  sidebarEl?.classList.add('hidden');
  tabBar.classList.add('hidden');
  document.getElementById('muse-fab')?.classList.add('hidden');
  btnExport.classList.add('hidden');
  btnNew.classList.add('hidden');
  headerMeta.textContent = providerInfo().badge;

  if (state.parsed?.source === 'instagram-multi' && !state.skeleton) {
    const q = state.threadSearch.toLowerCase();
    const threads = state.parsed.zipThreads.filter((t) => !q || t.title.toLowerCase().includes(q) || t.dir.toLowerCase().includes(q));
    appEl.innerHTML = `
      <div class="panel">
        <div class="row-between">
          <div>
            <div class="card-title">Pick a conversation from this Instagram export</div>
            <p class="card-sub">Found ${state.parsed.zipThreads.length} chat threads. Only the conversation you select (and its own folder's media) will be loaded.</p>
          </div>
          <button class="btn-ghost" id="btn-cancel-zip">Back</button>
        </div>
        ${state.parsed.zipThreads.length > 6 ? `<input class="input" id="inp-thread-search" style="margin-top:12px" placeholder="Filter by person or group..." value="${esc(state.threadSearch)}" />` : ''}
        <div class="thread-list">
          ${threads.map((t) => `
            <button class="thread-row pick-thread" data-dir="${esc(t.dir)}" ${state.zipThreadBusy ? 'disabled' : ''}>
              <div>
                <div class="thread-name">${esc(t.title)}</div>
                <div class="card-sub">${t.sampleCount}${t.fileCount > 1 ? '+' : ''} msgs · ${t.fileCount} JSON file(s)</div>
              </div>
              <span class="thread-meta">${t.mediaCount} scoped media</span>
            </button>
          `).join('') || '<div class="card-sub" style="padding:12px 0">No matching conversations.</div>'}
        </div>
      </div>
    `;
    document.getElementById('btn-cancel-zip')?.addEventListener('click', () => { state.parsed = null; render(); });
    const ts = document.getElementById('inp-thread-search');
    if (ts) ts.oninput = (e) => {
      const pos = e.target.selectionStart;
      state.threadSearch = e.target.value;
      render();
      const el = document.getElementById('inp-thread-search');
      if (el) { el.focus(); el.setSelectionRange(pos, pos); }
    };
    appEl.querySelectorAll('.pick-thread').forEach((btn) => {
      btn.onclick = async () => {
        if (state.zipThreadBusy) return;
        state.zipThreadBusy = true;
        render();
        try {
          state.parsed = await state.parsed.selectThread(btn.dataset.dir);
          state.participants = detectParticipants(state.parsed.messages);
          if (state.participants.length <= 2) {
            finalizeSkeleton(state.participants[0]?.name || 'You', state.participants[1]?.name || 'Partner');
          }
        } catch (err) {
          alert(err.message || 'Could not load that thread.');
        } finally {
          state.zipThreadBusy = false;
          render();
        }
      };
    });
    return;
  }

  if (state.parsed?.dateAmbiguity?.ambiguous && !state.skeleton) {
    const sampleTxt = state.parsed.dateAmbiguity.samples.slice(0, 2).join(', ');
    appEl.innerHTML = `
      <div class="panel">
        <div class="card-title">Confirm this WhatsApp export's date format</div>
        <p class="card-sub">All dates sampled (${esc(sampleTxt)}) sit at 12 or under, so month and day could be swapped.</p>
        <div class="row-gap" style="margin-top:16px">
          <button class="btn-secondary pick-date-fmt" data-fmt="DMY">DD/MM/YYYY (day first)</button>
          <button class="btn-secondary pick-date-fmt" data-fmt="MDY">MM/DD/YYYY (month first)</button>
        </div>
      </div>
    `;
    appEl.querySelectorAll('.pick-date-fmt').forEach((btn) => {
      btn.onclick = () => {
        const fmt = btn.dataset.fmt;
        state.parsed.messages = parseWhatsAppText(state.parsed.rawWaText, fmt);
        state.parsed.rawWaText = null;
        state.parsed.dateAmbiguity = { ambiguous: false, inferred: fmt, samples: [] };
        state.participants = detectParticipants(state.parsed.messages);
        if (state.participants.length <= 2) {
          finalizeSkeleton(state.participants[0]?.name || 'You', state.participants[1]?.name || 'Partner');
        } else {
          render();
        }
      };
    });
    return;
  }

  if (state.parsed && !state.skeleton) {
    if (state.parsingBusy) {
      appEl.innerHTML = `<div class="panel"><div class="card-title">Analyzing chat...</div><p class="card-sub">Processing ${state.parsed.messages.length.toLocaleString()} messages locally inside a background worker.</p></div>`;
      return;
    }
    appEl.innerHTML = `
      <div class="panel">
        <div class="card-title">Which person are you?</div>
        <p class="card-sub">Found ${state.parsed.messages.length.toLocaleString()} messages. Pick your name so we can label your side of the chat.</p>
        <div class="row-gap" style="margin-top:16px">
          ${state.participants.slice(0, 6).map((p) => `
            <button class="btn-secondary pick-you" data-name="${esc(p.name)}">${esc(p.name)} (${p.count.toLocaleString()})</button>
          `).join('')}
        </div>
      </div>
    `;
    appEl.querySelectorAll('.pick-you').forEach((btn) => {
      btn.onclick = () => {
        const you = btn.dataset.name;
        const partner = state.participants.find((p) => p.name !== you)?.name || 'Partner';
        finalizeSkeleton(you, partner);
      };
    });
    return;
  }

  appEl.innerHTML = `
    <div class="landing-grid">
      <section class="hero">
        <div class="eyebrow"><span class="eyebrow-dot" aria-hidden="true"></span>100% local · WhatsApp &amp; Instagram exports</div>
        <h1>Your chat history, remembered <span class="hl">as a story</span></h1>
        <p>Turn an exported chat into a moody timeline, glowing rhythm curves, searchable threads, and an optional Wrapped-style verdict. Everything stays on your device.</p>

        <div class="dropzone" id="dropzone" tabindex="0">
          <div class="dropzone-top">
            <div class="drop-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
            </div>
            <div>
              <div class="dropzone-title">Drop your chat export</div>
              <p class="dropzone-sub">WhatsApp (.txt, .zip), Instagram (message_1.json, .zip), or Afterglow .html</p>
            </div>
          </div>
          <div class="hero-actions">
            <button class="btn-primary" id="btn-choose">Choose file</button>
            <button class="btn-secondary" id="btn-sample">Try sample chat</button>
            ${state.savedArchive?.skeleton ? `<button class="btn-ghost" id="btn-resume">Resume ${esc(state.savedArchive.skeleton.meta.youName)} &amp; ${esc(state.savedArchive.skeleton.meta.partnerName)} (${state.savedArchive.skeleton.meta.dayCount}d · ${state.savedArchive.messages?.length ? 'full' : 'summaries'})</button>` : ''}
          </div>
          <input type="file" id="file-input" class="hidden" multiple accept=".zip,.txt,.json,.html,.htm" />
        </div>

        <details class="link-disclosure">
          <summary>Or import from a public link (best-effort)</summary>
          <div class="url-card" style="margin-bottom:0">
            <div class="card-sub">Works with direct public raw links (.txt, .json, .zip). Google Drive, Dropbox, and private links usually block browser CORS access.</div>
            <form class="url-form" id="url-form">
              <input class="input" id="inp-chat-url" placeholder="https://raw.githubusercontent.com/.../sample_chat.txt" />
              <button class="btn-secondary" type="submit" style="white-space:nowrap" ${state.urlBusy ? 'disabled' : ''}>${state.urlBusy ? 'Loading...' : 'Load link'}</button>
            </form>
          </div>
        </details>
      </section>

      <div class="preview-col">
        <aside class="preview-card" aria-label="Example preview">
          ${splashTagHtml()}
          <div class="preview-visual-wrap">
            <img class="hero-visual" src="assets/hero-scene.jpg" alt="Late-night journal and smartphone under a warm desk lamp" onerror="this.remove()" />
            <div class="preview-visual-scrim">
              <svg class="preview-pulse-svg" viewBox="0 0 320 52" fill="none" aria-hidden="true">
                <defs>
                  <linearGradient id="pvGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.35"/>
                    <stop offset="100%" stop-color="var(--accent)" stop-opacity="0"/>
                  </linearGradient>
                </defs>
                <path d="M0 38L44 34L86 24L128 32L172 10L214 28L258 18L320 26L320 52L0 52Z" fill="url(#pvGrad)"/>
                <path d="M0 38L44 34L86 24L128 32L172 10L214 28L258 18L320 26" stroke="var(--accent)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" style="filter:drop-shadow(0 0 7px var(--accent))"/>
                <circle cx="172" cy="10" r="6" fill="none" stroke="var(--photo-ring)" stroke-width="1.6" opacity="0.85"/>
                <circle cx="172" cy="10" r="3.6" fill="#FFFFFF"/>
              </svg>
            </div>
          </div>
          <div class="preview-head">
            <div>
              <div class="mono">2026-08-10 · 412 msgs · peak 23:00</div>
              <div class="card-title" style="margin-top:3px">Late-night catch-up</div>
            </div>
            ${scoreRingHtml(8.8)}
          </div>
          <div class="bubble-pair">
            <div class="bubble partner">cant sleep, still thinking about the summer trip</div>
            <div class="bubble you">promise we will book tickets this weekend</div>
          </div>
        </aside>
        <div class="preview-themes">
          <span class="mono" style="font-size:11px">Preview atmosphere</span>
          <div class="theme-dots" role="group" aria-label="Preview theme">
            <button class="th-btn ${state.theme === 'midnight' ? 'active' : ''}" data-th="midnight" title="Midnight" style="--sw:#ff6b9d"></button>
            <button class="th-btn ${state.theme === 'sakura' ? 'active' : ''}" data-th="sakura" title="Sakura" style="--sw:#f472b6"></button>
            <button class="th-btn ${state.theme === 'cyber' ? 'active' : ''}" data-th="cyber" title="Cyber" style="--sw:#22d3ee"></button>
            <button class="th-btn ${state.theme === 'csm' ? 'active' : ''}" data-th="csm" title="Chainsaw Man" style="--sw:#e11d48"></button>
            <button class="th-btn ${state.theme === 'ironman' ? 'active' : ''}" data-th="ironman" title="Iron Man" style="--sw:#f59e0b"></button>
            <button class="th-btn ${state.theme === 'spiderman' ? 'active' : ''}" data-th="spiderman" title="Spider-Man" style="--sw:#ef4444"></button>
            <button class="th-btn ${state.theme === 'aot' ? 'active' : ''}" data-th="aot" title="Survey Corps" style="--sw:#10b981"></button>
            <button class="th-btn ${state.theme === 'bubblegum' ? 'active' : ''}" data-th="bubblegum" title="Pop" style="--sw:#ff5c00"></button>
            <button class="th-btn ${state.theme === 'paper' ? 'active' : ''}" data-th="paper" title="Paper" style="--sw:#e6dfd3"></button>
          </div>
        </div>
      </div>
    </div>

    <section class="feature-bento" aria-label="Key features">
      <div class="feat-tile">
        <span class="feat-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="11" width="18" height="10" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg></span>
        <strong>100% Local</strong>Parses in a Web Worker &amp; saves in IndexedDB. Zero accounts or uploads.
      </div>
      <div class="feat-tile">
        <span class="feat-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg></span>
        <strong>Pulse Timeline</strong>Glowing day curve, photo markers, inline quote drawers &amp; Ripcord jump.
      </div>
      <div class="feat-tile">
        <span class="feat-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 4.5 1.5c0 1.5-2 2-2 3.5"/><circle cx="12" cy="17" r=".5" fill="currentColor"/></svg></span>
        <strong>What are we? Verdict</strong>Opt-in archetype roulette, confetti burst, mood theme morph &amp; Chat Quiz.
      </div>
      <div class="feat-tile">
        <span class="feat-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg></span>
        <strong>Oracle &amp; Coach</strong>Evidence-backed search, clickable date citations &amp; reflection prompts.
      </div>
    </section>
  `;

  const dz = document.getElementById('dropzone');
  const fi = document.getElementById('file-input');
  document.getElementById('btn-splash')?.addEventListener('click', (e) => {
    e.stopPropagation();
    state.splashIdx = (state.splashIdx + 1) % SPLASH_FACTS.length;
    e.currentTarget.textContent = SPLASH_FACTS[state.splashIdx];
  });
  appEl.querySelectorAll('.preview-themes .th-btn').forEach((b) => {
    b.onclick = () => setTheme(b.dataset.th);
  });
  document.getElementById('btn-choose').onclick = (e) => { e.stopPropagation(); fi.click(); };
  dz.onclick = () => fi.click();
  fi.onchange = (e) => handleFiles(e.target.files);
  dz.ondragover = (e) => { e.preventDefault(); dz.classList.add('drag'); };
  dz.ondragleave = () => dz.classList.remove('drag');
  dz.ondrop = (e) => { e.preventDefault(); dz.classList.remove('drag'); handleFiles(e.dataTransfer.files); };
  document.getElementById('url-form').onsubmit = async (e) => {
    e.preventDefault();
    const url = document.getElementById('inp-chat-url').value.trim();
    if (!url || state.urlBusy) return;
    state.urlBusy = true;
    render();
    try {
      state.parsed?.mediaIndex?.revokeAll?.();
      state.parsed = await parseFromUrl(url, globalThis.JSZip);
      if (state.parsed.importedSkeleton) {
        state.skeleton = hydrateArchive(state.parsed.importedSkeleton);
        state.oracleLog = [];
        saveArchive(state.skeleton, state.parsed?.messages || [], state.parsed?.mediaIndex);
      } else if (state.parsed.source === 'instagram-multi') {
        state.threadSearch = '';
      } else {
        if (!state.parsed.messages.length) throw new Error('No messages detected at that link.');
        state.participants = detectParticipants(state.parsed.messages);
        if (state.participants.length <= 2) {
          finalizeSkeleton(state.participants[0]?.name || 'You', state.participants[1]?.name || 'Partner');
        }
      }
    } catch (err) {
      alert(err.message || 'Could not load that link.');
    } finally {
      state.urlBusy = false;
      render();
    }
  };
  document.getElementById('btn-resume')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!state.savedArchive?.skeleton) return;
    state.skeleton = hydrateArchive(state.savedArchive.skeleton);
    state.modeOverride = state.skeleton.meta?.modeOverride || 'auto';
    state.partnerFilter = state.skeleton.meta?.partnerFilter || 'all';
    state.parsed = {
      messages: state.savedArchive.messages || [],
      mediaIndex: state.savedArchive.mediaIndex || createLazyMediaIndex(),
    };
    render();
  });
  document.getElementById('btn-sample').onclick = async (e) => {
    e.stopPropagation();
    try {
      const res = await fetch('sample_chat.txt');
      if (res.ok) {
        const txt = await res.text();
        const messages = parseWhatsAppText(txt);
        if (messages.length) {
          state.parsed = { source: 'sample', messages, mediaIndex: createLazyMediaIndex() };
          state.participants = detectParticipants(messages);
          finalizeSkeleton(state.participants[0]?.name || 'Alex', state.participants[1]?.name || 'Jamie');
          return;
        }
      }
    } catch {}
    state.parsed = createSampleArchive();
    state.participants = detectParticipants(state.parsed.messages);
    finalizeSkeleton('Alex', 'Sam');
  };
}

function renderConsentBanner(pInfo) {
  if (!state.pendingAiAction) return '';
  const isPolish = state.pendingAiAction.type === 'polish';
  const scopeText = isPolish
    ? `Compact digests for ${state.skeleton?.days?.length || 0} day(s) (counts, top phrases, short excerpts)`
    : `Your question + up to 5 day summaries + up to 8 matching excerpts`;
  return `
    <div class="consent-banner" role="region" aria-label="External AI data confirmation">
      <div>
        <div class="card-title" style="font-size:14px">Send excerpts to ${esc(pInfo.providerName)}?</div>
        <div class="card-sub" style="margin-top:4px"><strong>Destination:</strong> ${esc(pInfo.destination)}<br/><strong>What will be sent:</strong> ${esc(scopeText)}</div>
      </div>
      <div class="row-gap">
        <button class="btn-primary" id="btn-confirm-ai" style="padding:6px 12px;font-size:12px">Confirm &amp; send</button>
        <button class="btn-secondary" id="btn-local-instead" style="padding:6px 12px;font-size:12px">Keep local instead</button>
        <button class="btn-ghost" id="btn-cancel-consent" style="padding:6px 10px;font-size:12px">Cancel</button>
      </div>
    </div>
  `;
}

function renderAiPanel() {
  const s = state.skeleton;
  const pInfo = providerInfo();
  const enrichedCount = s.days.filter((d) => d.aiEnriched).length;
  const statusLine = state.aiStatus || (enrichedCount
    ? `${enrichedCount}/${s.days.length} days rewritten with AI · ${pInfo.badge}`
    : `${pInfo.badge} · Optional AI summaries off by default`);
  return `
    <div class="ai-bar">
      <div class="row-gap" style="gap:8px;min-width:0">
        <span class="ai-dot" aria-hidden="true"></span>
        <span class="card-sub" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(statusLine)}</span>
      </div>
      <div class="row-gap">
        <button class="btn-ghost" id="btn-ai-cfg" style="padding:5px 10px;font-size:12px">AI &amp; privacy</button>
        ${state.aiBusy
          ? `<button class="btn-secondary" id="btn-cancel-ai" style="padding:5px 12px;font-size:12px">Cancel</button>`
          : `<button class="btn-primary" id="btn-run-ai" style="padding:5px 12px;font-size:12px">Polish with AI</button>`}
      </div>
      ${state.aiBusy || state.aiPct > 0 ? `<div class="progress-track"><div class="progress-fill" style="width:${state.aiPct}%"></div></div>` : ''}
      ${state.pendingAiAction?.type === 'polish' ? renderConsentBanner(pInfo) : ''}
      ${state.showAiSettings ? `
        <div style="width:100%;margin-top:8px;padding-top:12px;border-top:1px solid var(--border);display:grid;gap:12px">
          <div class="row-gap">
            <label class="mono" style="min-width:120px">AI provider</label>
            <select class="select" id="sel-engine" style="max-width:300px">
              <option value="local" ${state.engine === 'local' ? 'selected' : ''}>Local only (default · stays on device)</option>
              <option value="nano" ${state.engine === 'nano' ? 'selected' : ''}>Chrome on-device AI (if supported)</option>
              <option value="gemini" ${state.engine === 'gemini' ? 'selected' : ''}>Google Gemini API (sends to Google)</option>
              <option value="worker" ${state.engine === 'worker' ? 'selected' : ''}>Custom Cloudflare Worker</option>
              <option value="puter" ${state.engine === 'puter' ? 'selected' : ''}>Puter cloud AI (third-party)</option>
            </select>
          </div>
          <div class="card-sub" style="font-size:12px">Active target: <strong>${esc(pInfo.destination)}</strong> — ${esc(pInfo.dataShared)}</div>
          <div style="display:grid;gap:6px">
            <div class="row-gap">
              <label class="mono" style="min-width:120px">Gemini key</label>
              <input class="input" id="inp-gemini" type="password" placeholder="Optional API key (stays in session memory unless saved below)" value="${esc(state.geminiKey)}" />
              ${(state.geminiKey || localStorage.getItem('ag_gemini_key')) ? `<button class="btn-xs" id="btn-clear-gemini" type="button">Clear key</button>` : ''}
            </div>
            <label class="card-sub" style="display:flex;align-items:center;gap:8px;font-size:12px;cursor:pointer;margin-left:128px">
              <input type="checkbox" id="chk-persist-gemini" ${state.persistGeminiKey ? 'checked' : ''} />
              Remember key in browser localStorage across refreshes (unchecked = cleared when tab closes)
            </label>
          </div>
          <div class="row-gap">
            <label class="mono" style="min-width:120px">Worker URL</label>
            <input class="input" id="inp-worker" placeholder="Optional self-hosted Cloudflare Worker URL" value="${esc(state.workerUrl)}" />
          </div>
          <div class="row-gap">
            <button class="btn-ghost" id="btn-copy-json">${state.showClipboardModal ? 'Hide' : 'Use'} manual copy-paste packet (no API key)</button>
          </div>
        </div>
      ` : ''}
      ${state.showClipboardModal ? `
        <div style="margin-top:16px;padding-top:16px;border-top:1px solid var(--border);display:grid;gap:10px">
          <div class="card-sub">Copy the prompt manually, review what is inside before pasting into another tool, then paste the JSON reply below.</div>
          <div class="row-gap">
            <button class="btn-secondary" id="btn-copy-packet">Copy prompt</button>
            <button class="btn-primary" id="btn-apply-json">Apply reply</button>
          </div>
          <textarea class="textarea" id="txt-paste-json" rows="4" placeholder="Paste the reply here..."></textarea>
        </div>
      ` : ''}
    </div>
  `;
}

async function hydrateLazyPhotos(container) {
  const media = state.parsed?.mediaIndex;
  if (!media) return;
  const imgs = container.querySelectorAll('img[data-media]');
  for (const img of imgs) {
    const url = await media.getUrl(img.dataset.media);
    if (url) {
      img.src = url;
      img.onclick = () => {
        document.getElementById('lb-img').src = url;
        document.getElementById('lb-cap').textContent = img.alt;
        lightbox.classList.remove('hidden');
      };
    } else {
      img.remove();
    }
  }
}

function matchesMoodFilter(d) {
  if (state.moodFilter === 'high') return d.score >= 8;
  if (state.moodFilter === 'tension') return d.topics?.includes('hurt') || /tension|friction|flood/i.test(`${d.tone_tag} ${d.psych?.concept || ''}`);
  if (state.moodFilter === 'repair') return d.topics?.includes('repair') || /repair/i.test(`${d.tone_tag} ${d.psych?.concept || ''}`);
  if (state.moodFilter === 'late') return (d.rhythm?.late_pct || 0) >= 25;
  return true;
}

function scoreTier(s) {
  if (s >= 8) return 'high';
  if (s >= 6) return 'mid';
  if (s >= 4) return 'low';
  return 'dip';
}

function renderTimeline() {
  const s = hydrateArchive(state.skeleton);
  const days = s.days.filter((d) => matchesMoodFilter(d) && (!state.search || `${d.date} ${d.tone_tag} ${d.reading} ${d.moments.join(' ')}`.toLowerCase().includes(state.search.toLowerCase())));
  const visibleDays = days.slice(0, state.timelineLimit);
  const filters = [['all', 'All'], ['high', 'High 8+'], ['tension', 'Friction'], ['repair', 'Apology'], ['late', 'Late night']];
  const modes = [['auto', `Auto (${s.meta.mode || 'friends'})`], ['romantic', 'Romantic'], ['friends', 'Friends'], ['solo', 'Solo']];
  const activeMode = state.modeOverride || s.meta.modeOverride || 'auto';
  const tpChips = (s.arc?.turning_points || []).map((tp) => {
    const m = /^(\d{4}-\d{2}-\d{2}):\s*(.+)$/.exec(tp);
    return m ? `<button class="tp-chip" data-jump="${m[1]}">${m[1]} · ${esc(m[2])}</button>` : '';
  }).join('');
  const st = s.psychStats || {};
  const avgPerDay = Math.round(s.meta.messageCount / Math.max(1, s.meta.dayCount));
  const peakHr = peakArchiveHour(s.story.hourly);
  const unAnalyzedMedia = s.meta.mediaSummary?.unAnalyzedCount || 0;

  return `
    <header class="horizon-head">
      <div class="row-between">
        <div>
          <div class="mono">${esc(s.meta.startDate)} – ${esc(s.meta.endDate)} · ${s.meta.dayCount} days · ${s.meta.messageCount.toLocaleString()} messages</div>
          <h1 class="horizon-title">${esc(s.meta.youName)} &amp; ${esc(s.meta.partnerName)}</h1>
          <div class="mode-strip" role="group" aria-label="Chat context mode">
            ${modes.map(([id, lbl]) => `<button class="mode-pill ${activeMode === id ? 'active' : ''}" data-mode="${id}">${esc(lbl)}</button>`).join('')}
          </div>
        </div>
        <div class="row-gap" style="gap:10px">
          <button type="button" class="ripcord-wrap" id="ripcord-btn" title="Pull to jump to a random day">
            <span class="ripcord-wire"></span>
            <span class="ripcord-ring">↻</span>
            <span class="ripcord-lbl">Ripcord</span>
          </button>
          ${s.arc?.metrics?.peakWarmth ? `<div class="score-pill" title="Highest single-day activity & keyword index (not a measure of relationship health)">Peak activity ${s.arc.metrics.peakWarmth.score} / 10</div>` : ''}
        </div>
      </div>
      ${s.arc?.summary ? `<p class="horizon-summary">${esc(s.arc.summary)}</p>` : ''}
      ${tpChips ? `<div class="tp-strip">${tpChips}</div>` : ''}
    </header>

    <div class="kpi-ribbon">
      <div class="kpi-cell">
        <div class="kpi-lbl">Messages</div>
        <div class="kpi-val">${s.meta.messageCount.toLocaleString()}</div>
        <div class="kpi-meta">${avgPerDay}/day avg</div>
      </div>
      <div class="kpi-cell">
        <div class="kpi-lbl">Median Reply</div>
        <div class="kpi-val">${st.medianReplyMins ? `${st.medianReplyMins}m` : '—'}</div>
        <div class="kpi-meta">Between speakers</div>
      </div>
      <div class="kpi-cell">
        <div class="kpi-lbl">Archive Peak Hour</div>
        <div class="kpi-val">${esc(peakHr.label)}</div>
        <div class="kpi-meta">${peakHr.total} msgs across all days</div>
      </div>
      <div class="kpi-cell">
        <div class="kpi-lbl">Story &amp; Habits</div>
        <div class="kpi-val" style="font-size:15px;line-height:1.35;margin-top:2px">${s.insufficientData ? 'Short sample' : `${s.psychology?.length || 0} lenses ready`}</div>
        <button class="signal-link" id="btn-goto-story">Open Story &amp; Insights →</button>
      </div>
    </div>

    ${unAnalyzedMedia > 0 ? `<div class="media-note">Note: ${unAnalyzedMedia.toLocaleString()} non-text or omitted media item(s) (voice notes, stickers, shared links, or WhatsApp &lt;Media omitted&gt;) are counted in the archive totals, but their audio/visual contents were not analyzed as text.</div>` : ''}

    ${renderAiPanel()}

    <div class="graph-card">
      <div class="row-between" style="margin-bottom:8px">
        <div>
          <div class="card-title">Day-by-day activity</div>
          <div class="card-sub">Click any point on the curve or step with arrows</div>
        </div>
        <div class="row-gap" style="gap:6px">
          <div class="seg-group" role="group" aria-label="Range">
            <button class="seg-btn ${state.graphRange === '7' ? 'active' : ''}" data-range="7">7D</button>
            <button class="seg-btn ${state.graphRange === '14' ? 'active' : ''}" data-range="14">14D</button>
            <button class="seg-btn ${state.graphRange === '30' ? 'active' : ''}" data-range="30">30D</button>
            <button class="seg-btn ${state.graphRange === 'all' ? 'active' : ''}" data-range="all">All</button>
          </div>
          <button class="stepper-btn" data-step="-1" title="Previous day" aria-label="Previous day">←</button>
          <button class="stepper-btn" data-step="1" title="Next day" aria-label="Next day">→</button>
        </div>
      </div>
      <div class="graph-wrap">
        <div class="graph-tip hidden" id="graph-tip"></div>
        <div class="graph-scroll" id="day-line-graph"></div>
      </div>
      <div class="legend-pill"><span class="legend-swatch"></span>Day score<span class="legend-ring"></span>Has photos${state.selectedDate ? ` · Selected ${esc(state.selectedDate)}` : ''}</div>
    </div>

    <div class="filter-bar">
      <div class="filter-strip">
        ${filters.map(([id, lbl]) => `<button class="filter-pill ${state.moodFilter === id ? 'active' : ''}" data-mood="${id}">${lbl}</button>`).join('')}
      </div>
      <div class="row-gap">
        <input class="input" id="inp-search" style="max-width:220px;padding:7px 12px" placeholder="Search days..." value="${esc(state.search)}" />
        <span class="mono">${visibleDays.length}/${days.length}</span>
      </div>
    </div>

    <div class="day-feed">
      ${visibleDays.map((d) => {
        const youPct = d.total ? Math.round((d.you / d.total) * 100) : 50;
        return `
          <article class="day-entry ${d.date === state.selectedDate ? 'selected' : ''}" data-tier="${scoreTier(d.score)}" id="day-${d.date}">
            <div class="day-head">
              <div>
                <div class="day-date">${d.date} · ${d.total} ${d.total === 1 ? 'msg' : 'msgs'} · day peak ${d.rhythm.peak_hour}${d.unAnalyzedMediaCount ? ` · ${d.unAnalyzedMediaCount} media omitted` : ''}</div>
                <div class="day-tone">${esc(d.tone_tag)}</div>
              </div>
              <span class="score-pill" title="Activity & keyword index (${d.score}/10): reflects daily volume, speaker balance, and word patterns — not relationship health" style="border-color:${scoreColor(d.score)}">${d.score} / 10</span>
            </div>
            <div class="split-bar">
              <div class="split-you" style="width:${youPct}%"></div>
              <div class="split-partner" style="width:${100 - youPct}%"></div>
            </div>
            <div class="split-labels">
              <span>${esc(s.meta.youName)} ${d.you} (${youPct}%)</span>
              <span>${esc(s.meta.partnerName)} ${d.partner} (${100 - youPct}%)</span>
            </div>
            <div class="perspective">
              <div class="persp-col"><div class="persp-lbl">${esc(s.meta.youName)}</div>${renderNarrativeWithQuotes(d.you_text, d.date, d.contexts)}</div>
              <div class="persp-col"><div class="persp-lbl">${esc(s.meta.partnerName)}</div>${renderNarrativeWithQuotes(d.partner_text, d.date, d.contexts)}</div>
            </div>
            <p class="reading-p">${renderNarrativeWithQuotes(d.reading, d.date, d.contexts)}</p>
            ${d.psych ? `
              <div class="psych-box" data-kind="${psychKind(d.psych.concept)}">
                <div class="psych-head">${esc(d.psych.concept)}</div>
                <div class="psych-body">${esc(d.psych.pattern)}</div>
              </div>
            ` : ''}
            <div class="ctx-drawer hidden" id="qctx-${d.date}"></div>
            ${d.moments.length ? `
              <div class="moments-list">
                ${d.moments.map((m, idx) => `
                  <div>
                    <button class="moment-btn" data-date="${d.date}" data-idx="${idx}">${esc(m)}</button>
                    <div class="ctx-drawer hidden" id="ctx-${d.date}-${idx}"></div>
                  </div>
                `).join('')}
              </div>
            ` : ''}
            ${d.photos.length && state.parsed?.mediaIndex?.count ? `
              <div class="media-row">
                ${d.photos.slice(0, 6).map((p) => `<img class="media-thumb" data-media="${esc(p.file)}" alt="${esc(d.date)} · ${esc(p.time)} · ${esc(p.sender)}" />`).join('')}
              </div>
            ` : ''}
          </article>
        `;
      }).join('')}
    </div>
    ${(days.length > visibleDays.length || visibleDays.length > 6) ? `
      <div class="load-more-wrap">
        ${days.length > visibleDays.length ? `<button class="btn-primary" id="btn-load-more">Show next 25 days (${days.length - visibleDays.length} left)</button>` : ''}
        ${visibleDays.length > 6 ? `<button class="btn-ghost" id="btn-scroll-top">↑ Top</button>` : ''}
      </div>
    ` : ''}
  `;
}

function renderAllDays() {
  const allDays = state.skeleton.days;
  const months = [];
  const byMonth = new Map();
  for (const d of allDays) {
    const ym = d.date.slice(0, 7);
    if (!byMonth.has(ym)) byMonth.set(ym, []);
    byMonth.get(ym).push(d);
  }
  for (const [ym, arr] of byMonth.entries()) {
    const avg = (arr.reduce((sum, x) => sum + x.score, 0) / arr.length).toFixed(1);
    const label = new Date(`${ym}-01T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' });
    months.push({ ym, label, count: arr.length, avg });
  }
  const filtered = state.monthFilter === 'all' ? allDays : allDays.filter((d) => d.date.startsWith(state.monthFilter));
  return `
    <div class="card">
      <div class="row-between">
        <div>
          <div class="card-title">Mood heatmap (${allDays.length} days)</div>
          <div class="card-sub">Hover or click any day square to jump straight to it</div>
        </div>
        <div class="row-gap mono">
          <span style="color:var(--green)">● 8+</span>
          <span style="color:var(--accent)">● 6.5+</span>
          <span style="color:var(--amber)">● 5+</span>
          <span style="color:var(--rose)">● &lt;5</span>
        </div>
      </div>
      <div class="heatmap-strip">
        ${allDays.map((d) => `<button class="heat-cell" data-jump="${d.date}" title="${d.date} · ${d.score}/10 (${d.total} msgs)" style="background:${scoreColor(d.score)}"></button>`).join('')}
      </div>
    </div>
    ${months.length > 1 ? `
      <div class="month-strip">
        <button class="month-pill ${state.monthFilter === 'all' ? 'active' : ''}" data-month="all"><strong>All months</strong><span>${allDays.length} days</span></button>
        ${months.map((m) => `<button class="month-pill ${state.monthFilter === m.ym ? 'active' : ''}" data-month="${m.ym}"><strong>${esc(m.label)}</strong><span>${m.count}d · avg ${m.avg}</span></button>`).join('')}
      </div>
    ` : ''}
    <div class="days-grid">
      ${filtered.map((d) => `
        <button class="mini-day" data-jump="${d.date}">
          <div class="day-head">
            <span class="mono">${d.date}</span>
            ${scoreRingHtml(d.score)}
          </div>
          <div class="card-title" style="margin-top:10px">${esc(d.tone_tag)}</div>
          <div class="mono" style="margin-top:4px">${d.total} ${d.total === 1 ? 'msg' : 'msgs'} · ${d.rhythm.late_pct}% late</div>
        </button>
      `).join('')}
    </div>
  `;
}

function renderStory() {
  const s = hydrateArchive(state.skeleton);
  const maxHour = Math.max(1, ...s.story.hourly.map((x) => x.total));
  const st = s.psychStats || {};
  const peakHr = peakArchiveHour(s.story.hourly);
  const totMsgs = (s.story.you_total + s.story.partner_total) || 1;
  const youPct = Math.round((s.story.you_total / totMsgs) * 100);
  const matchedPhrases = (s.story.phrases || []).filter((p) => p.total > 0);
  const zeroPhrases = (s.story.phrases || []).filter((p) => p.total === 0).map((p) => p.label);
  const topicCounts = {};
  for (const d of s.days || []) {
    for (const t of d.topics || []) topicCounts[t] = (topicCounts[t] || 0) + 1;
  }
  const topTopics = Object.entries(topicCounts).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const dismissed = new Set(state.dismissedInsights || []);
  const visibleLenses = (s.psychology || []).filter((p) => !dismissed.has(p.id || p.concept));
  const visibleSpotted = (s.discoveredPatterns || []).filter((p) => !dismissed.has(p.id || p.concept));
  const hiddenCount = (s.psychology?.length || 0) + (s.discoveredPatterns?.length || 0) - (visibleLenses.length + visibleSpotted.length);
  const mediaSum = s.meta.mediaSummary || {};

  return `
    <header class="horizon-head" style="margin-bottom:16px">
      <div class="row-between">
        <div>
          <div class="mono">${esc(s.meta.startDate)} – ${esc(s.meta.endDate)} · ${s.meta.dayCount} days · ${s.meta.messageCount.toLocaleString()} messages</div>
          <h1 class="horizon-title">Story &amp; insights</h1>
        </div>
      </div>
      ${(() => { const mm = moodMeta(s); return `<div class="mood-banner" style="margin-top:12px"><div class="row-gap" style="gap:10px;flex-wrap:nowrap"><span class="mood-emoji">${mm.emoji}</span><span>${esc(mm.label)}</span></div></div>`; })()}
      ${s.arc?.summary ? `<p class="horizon-summary">${esc(s.arc.summary)}</p>` : ''}
      <ul class="obs-list">
        <li><strong>Volume split:</strong> ${esc(s.meta.youName)} sent ${youPct}% (${s.story.you_total.toLocaleString()}) · ${esc(s.meta.partnerName)} sent ${100 - youPct}% (${s.story.partner_total.toLocaleString()}). Average message length: ${st.youAvgChars ?? 0} vs ${st.partnerAvgChars ?? 0} characters.</li>
        <li><strong>Timing:</strong> ${st.medianReplyMins ? `Median reply gap is ${st.medianReplyMins} min. ` : ''}Archive-wide busiest hour is ${esc(peakHr.label)} (${peakHr.total} msgs combined across all days).</li>
        ${mediaSum.unAnalyzedCount > 0 ? `<li><strong>Un-analyzed media:</strong> ${mediaSum.unAnalyzedCount.toLocaleString()} omitted media / voice / sticker / shared-link item(s) could not be read as text.</li>` : ''}
      </ul>
      <div class="card-sub" style="margin-top:10px">Text counts reflect messages in this export only — tone, sarcasm, cultural context, and offline conversations aren't captured.</div>
    </header>

    <div class="kpi-ribbon">
      <div class="kpi-cell"><div class="kpi-val">${s.meta.messageCount.toLocaleString()}</div><div class="kpi-lbl">Total messages</div></div>
      <div class="kpi-cell"><div class="kpi-val">${s.meta.dayCount}</div><div class="kpi-lbl">Active days</div></div>
      <div class="kpi-cell"><div class="kpi-val">${st.medianReplyMins ? `${st.medianReplyMins}m` : '—'}</div><div class="kpi-lbl">Median reply gap</div></div>
      <div class="kpi-cell"><div class="kpi-val">${esc(peakHr.label)}</div><div class="kpi-lbl">Archive peak hour</div></div>
    </div>

    ${s.insufficientData ? `
      <div class="notice-card">
        <div class="card-title" style="font-size:15px">Not enough data for habit patterns</div>
        <p class="card-sub" style="margin-top:6px">${esc(s.insufficientReason || `Short archive (${s.meta.dayCount} days).`)} Long-term habit lenses are hidden until at least 7 days and 150 text messages are present, so a brief weekend sample isn't over-interpreted.</p>
      </div>
    ` : ''}

    <details class="story-section" open>
      <summary class="story-summary">
        <span class="story-summary-title">24-hour rhythm, speaker balance &amp; media</span>
        <span class="story-summary-meta">Peak hour ${esc(peakHr.label)} · ${s.story.speakers?.length || 2} speakers</span>
      </summary>
      <div class="story-section-body">
        <div class="story-stage">
          <div class="card" style="margin-bottom:0">
            <div class="row-between">
              <div>
                <div class="card-title">24-hour clock (all days combined)</div>
                <p class="card-sub" id="hour-readout">Hover any bar (${esc(s.meta.youName)} vs ${esc(s.meta.partnerName)}) · single calendar days can peak at other hours</p>
              </div>
              <div class="row-gap mono">
                <span style="color:var(--you)">● ${esc(s.meta.youName)}</span>
                <span style="color:var(--partner)">● ${esc(s.meta.partnerName)}</span>
              </div>
            </div>
            <div class="hourly-chart">
              ${s.story.hourly.map((x) => {
                const yH = x.total ? Math.max(2, Math.round((x.you / maxHour) * 100)) : 0;
                const pH = x.total ? Math.max(2, Math.round((x.partner / maxHour) * 100)) : 0;
                const hh = String(x.h).padStart(2, '0');
                return `
                  <div class="hour-col" data-hour="${hh}:00 · ${x.total} msgs (${esc(s.meta.youName)} ${x.you}, ${esc(s.meta.partnerName)} ${x.partner})">
                    <div class="hour-stack">
                      ${pH ? `<div class="bar-partner" style="height:${pH}%"></div>` : ''}
                      ${yH ? `<div class="bar-you" style="height:${yH}%"></div>` : ''}
                    </div>
                    <span class="hour-lbl">${x.h % 4 === 0 ? x.h : ''}</span>
                  </div>
                `;
              }).join('')}
            </div>
          </div>

          <div class="card" style="margin-bottom:0">
            <div class="card-title">Balance &amp; milestones</div>
            <div class="card-sub">${esc(s.meta.youName)} (${st.youMsgsPerTurn ?? 1}/turn) vs ${esc(s.meta.partnerName)} (${st.partnerMsgsPerTurn ?? 1}/turn)</div>
            ${(() => {
              const partnerPct = 100 - youPct;
              const r = 38;
              const c = 2 * Math.PI * r;
              const youLen = (youPct / 100) * c;
              return `
                <div class="donut-wrap">
                  <div class="donut-ring">
                    <svg width="104" height="104" viewBox="0 0 104 104">
                      <circle cx="52" cy="52" r="${r}" fill="none" stroke="var(--partner)" stroke-width="12" />
                      <circle class="donut-arc" cx="52" cy="52" r="${r}" fill="none" stroke="var(--you)" stroke-width="12" stroke-dasharray="${youLen.toFixed(1)} ${c.toFixed(1)}" />
                    </svg>
                    <div class="donut-center">
                      <div class="donut-num">${s.meta.dayCount}</div>
                      <div class="donut-sub">days</div>
                    </div>
                  </div>
                  <div class="donut-legend">
                    <div class="donut-row"><span class="donut-key"><span class="legend-swatch" style="background:var(--you)"></span>${esc(s.meta.youName)}</span><span class="mono">${youPct}% (${s.story.you_total.toLocaleString()})</span></div>
                    <div class="donut-row"><span class="donut-key"><span class="legend-swatch" style="background:var(--partner)"></span>${esc(s.meta.partnerName)}</span><span class="mono">${partnerPct}% (${s.story.partner_total.toLocaleString()})</span></div>
                  </div>
                </div>
              `;
            })()}
            ${s.arc?.metrics ? `
              <div class="milestone-grid">
                <div class="milestone-btn" style="cursor:default"><div class="milestone-val">${s.arc.metrics.longestStreak}d</div><div class="milestone-lbl">Longest streak</div></div>
                <button class="milestone-btn" data-jump="${s.arc.metrics.biggestFlood.date}"><div class="milestone-val">${s.arc.metrics.biggestFlood.total}</div><div class="milestone-lbl">Busiest day (${s.arc.metrics.biggestFlood.date.slice(5)}) →</div></button>
                <div class="milestone-btn" style="cursor:default"><div class="milestone-val">${s.arc.metrics.nightOwlAvg}%</div><div class="milestone-lbl">00:00–04:59 share</div></div>
                ${s.arc.metrics.whiplash ? `<button class="milestone-btn" data-jump="${s.arc.metrics.whiplash.date}"><div class="milestone-val">${s.arc.metrics.whiplash.drop}</div><div class="milestone-lbl">Index dip (${s.arc.metrics.whiplash.date.slice(5)}) →</div></button>` : ''}
              </div>
            ` : ''}
          </div>
        </div>

        ${s.story.speakers?.length > 2 ? `
          <div class="card" style="margin-top:14px;margin-bottom:0">
            <div class="row-between">
              <div>
                <div class="card-title">Group speakers (${s.story.speakers.length})</div>
                <div class="card-sub">Select one person to isolate messages between ${esc(s.meta.youName)} and them${state.partnerFilter !== 'all' ? ` (currently ${esc(state.partnerFilter)})` : ''}</div>
              </div>
              ${state.partnerFilter !== 'all' ? `<button class="btn-ghost" data-partner="all">Show all speakers</button>` : ''}
            </div>
            <div class="row-gap" style="margin-top:12px">
              ${s.story.speakers.slice(0, 12).map((sp) => `
                <button class="filter-pill ${state.partnerFilter === sp.name ? 'active' : ''}" ${sp.name === s.meta.youName ? 'disabled' : `data-partner="${esc(sp.name)}"`}>${esc(sp.name)} · ${sp.count.toLocaleString()} (${sp.pct}%)</button>
              `).join('')}
            </div>
          </div>
        ` : ''}

        ${mediaSum.unAnalyzedCount > 0 ? `
          <div class="media-note" style="margin-top:14px;margin-bottom:0">
            <strong>Non-text &amp; omitted media (${mediaSum.unAnalyzedCount}):</strong>
            ${mediaSum.omitted ? `${mediaSum.omitted} omitted/unspecified media · ` : ''}
            ${mediaSum.audio ? `${mediaSum.audio} voice/audio · ` : ''}
            ${mediaSum.videos ? `${mediaSum.videos} video · ` : ''}
            ${mediaSum.stickers ? `${mediaSum.stickers} sticker · ` : ''}
            ${mediaSum.sharedLinks ? `${mediaSum.sharedLinks} shared reel/link · ` : ''}
            counted in chronology only (audio/video contents not transcribed).
          </div>
        ` : ''}
      </div>
    </details>

    <details class="story-section" open>
      <summary class="story-summary">
        <span class="story-summary-title">Topics, recurring phrases &amp; emojis</span>
        <span class="story-summary-meta">${matchedPhrases.length ? `${matchedPhrases.length} tracked matches` : '0 tracked phrase matches'}</span>
      </summary>
      <div class="story-section-body">
        <div class="story-split">
          <div class="card" style="margin-bottom:0">
            <div class="card-title">Tracked phrase counts</div>
            <div class="card-sub">Matches across both speakers — click any peak day pill to jump there</div>
            ${matchedPhrases.length ? `
              <div class="phrase-list">
                ${matchedPhrases.map((p) => {
                  const yW = Math.round((p.you / p.total) * 100);
                  const pW = 100 - yW;
                  return `
                    <div class="phrase-item">
                      <div class="phrase-top">
                        <span class="phrase-name">${esc(p.label)}</span>
                        <span class="phrase-counts">${esc(s.meta.youName)} ${p.you} · ${esc(s.meta.partnerName)} ${p.partner} · ${p.total} total</span>
                      </div>
                      <div class="phrase-bar"><div class="split-you" style="width:${yW}%"></div><div class="split-partner" style="width:${pW}%"></div></div>
                      ${p.top_day ? `<div class="phrase-foot"><span>Peak on</span><button class="date-chip" data-jump="${p.top_day}">${p.top_day}</button></div>` : ''}
                    </div>
                  `;
                }).join('')}
              </div>
              ${zeroPhrases.length ? `<div class="card-sub" style="margin-top:12px">No matches found (0 count): ${esc(zeroPhrases.join(', '))}</div>` : ''}
            ` : `
              <div class="empty-state" style="margin-top:12px">
                <strong>No matches found</strong> for the tracked phrase set (${esc(zeroPhrases.join(', ') || 'none')}) in this chat.
                ${topTopics.length ? `<div style="margin-top:8px">Detected themes present in the text: ${topTopics.map(([t, c]) => `${esc(t)} (${c}d)`).join(' · ')}.</div>` : ''}
              </div>
            `}
          </div>

          ${(s.story.top_emojis_you?.length || s.story.top_emojis_partner?.length) ? `
            <div class="card" style="margin-bottom:0">
              <div class="card-title">Frequent emojis</div>
              <div class="emoji-grid">
                <div>
                  <div class="mono">${esc(s.meta.youName)}</div>
                  <div class="emoji-pills">
                    ${(s.story.top_emojis_you || []).map((x) => `<span class="emoji-pill"><span class="emoji-glyph">${esc(x.e)}</span><span class="emoji-count">${x.c.toLocaleString()}</span></span>`).join('') || '<span class="card-sub">None found</span>'}
                  </div>
                </div>
                <div>
                  <div class="mono">${esc(s.meta.partnerName)}</div>
                  <div class="emoji-pills">
                    ${(s.story.top_emojis_partner || []).map((x) => `<span class="emoji-pill"><span class="emoji-glyph">${esc(x.e)}</span><span class="emoji-count">${x.c.toLocaleString()}</span></span>`).join('') || '<span class="card-sub">None found</span>'}
                  </div>
                </div>
              </div>
            </div>
          ` : ''}
        </div>
      </div>
    </details>

    ${(visibleLenses.length || visibleSpotted.length || hiddenCount > 0) ? `
      <details class="story-section" ${s.insufficientData ? '' : 'open'}>
        <summary class="story-summary">
          <span class="story-summary-title">Optional communication pattern lenses</span>
          <span class="story-summary-meta">${visibleLenses.length + visibleSpotted.length} shown${hiddenCount ? ` · ${hiddenCount} dismissed` : ''}</span>
        </summary>
        <div class="story-section-body">
          <div class="row-between" style="margin-bottom:12px">
            <p class="card-sub">Observational counts (length, reply gaps, questions, wording) shown as optional lenses — not diagnoses, intent judgments, or relationship advice.</p>
            <div class="row-gap">
              ${Object.keys(state.phraseOverrides || {}).length ? `<button class="btn-ghost" id="btn-reset-overrides">Reset banter marks (${Object.keys(state.phraseOverrides).length})</button>` : ''}
              ${hiddenCount > 0 ? `<button class="btn-ghost" id="btn-restore-insights">Restore ${hiddenCount} dismissed</button>` : ''}
            </div>
          </div>
          ${(visibleLenses.length || visibleSpotted.length) ? `
            <div class="psych-grid">
              ${[...visibleLenses, ...visibleSpotted].map((p) => {
                const key = p.id || p.concept;
                return `
                  <div class="psych-box" data-kind="${esc(p.kind || psychKind(p.concept))}">
                    <div class="row-between">
                      <div class="psych-head">${esc(p.concept)}</div>
                      <button class="btn-xs" data-dismiss-insight="${esc(key)}" title="Hide this lens">Dismiss</button>
                    </div>
                    ${p.source ? `<div class="psych-source">${esc(p.source)}${st.languageProfile?.code === 'hinglish' ? ` · ${esc(st.languageProfile.label)}` : ''}</div>` : ''}
                    <div class="mono" style="margin:4px 0 6px">${esc(p.signal)}</div>
                    <div class="psych-body">${esc(p.meaning)}</div>
                    <div class="evidence-row">
                      ${(p.evidenceDates || []).map((dt) => `<button class="date-chip" data-jump="${dt}">${dt}</button>`).join('')}
                      ${p.triggerWord ? `<button class="btn-xs" style="margin-left:auto" data-override-word="${esc(p.triggerWord)}">Mark "${esc(p.triggerWord)}" as inside banter</button>` : ''}
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          ` : `<div class="empty-state">All pattern lenses are currently dismissed. Click "Restore ${hiddenCount} dismissed" above to view them again.</div>`}
        </div>
      </details>
    ` : ''}
  `;
}

function renderOracle() {
  const pInfo = providerInfo();
  const starters = ['What patterns do you see?', 'Give us a guided reflection prompt', 'How did our chat change over time?', 'What was our busiest day?', 'Who texts more?'];
  return `
    <div class="oracle-wrap">
      <div class="horizon-head" style="margin-bottom:8px">
        <div class="row-between">
          <div>
            <h1 class="horizon-title" style="font-size:24px">Oracle</h1>
            <div class="card-sub">${esc(pInfo.badge)} · Ask about any date, timing shift, or switch to Reflection Coach for couple/solo prompts.</div>
          </div>
          <select class="select" id="sel-persona" style="max-width:170px">
            <option value="oracle" ${state.oraclePersona === 'oracle' ? 'selected' : ''}>Archivist</option>
            <option value="coach" ${state.oraclePersona === 'coach' ? 'selected' : ''}>Reflection Coach</option>
            <option value="analyst" ${state.oraclePersona === 'analyst' ? 'selected' : ''}>Analyst</option>
            <option value="friend" ${state.oraclePersona === 'friend' ? 'selected' : ''}>Plain friend</option>
          </select>
        </div>
        <div class="prompt-chips">
          ${starters.map((q) => `<button class="prompt-chip" data-ask="${esc(q)}">${esc(q)}</button>`).join('')}
        </div>
      </div>

      <div class="oracle-log">
        ${state.oracleLog.length ? state.oracleLog.map((m) => `
          <div class="${m.role === 'user' ? 'msg-user' : 'msg-bot'}">${m.role === 'user' ? esc(m.text) : formatOracleText(m.text)}</div>
        `).join('') : ''}
      </div>

      ${state.pendingAiAction?.type === 'oracle' ? renderConsentBanner(pInfo) : ''}

      <form id="oracle-form" class="oracle-form">
        <input class="input" id="oracle-input" style="flex:1" placeholder="Ask a question..." ${state.oracleBusy ? 'disabled' : ''} />
        ${state.oracleBusy
          ? `<button class="btn-secondary" id="btn-cancel-oracle" type="button">Cancel</button>`
          : `<button class="btn-primary" type="submit">Ask</button>`}
      </form>
    </div>
  `;
}

function renderVerdict() {
  const s = hydrateArchive(state.skeleton);
  const v = s.verdict || {
    title: 'Everyday Duo',
    themeId: state.baseTheme,
    themeLabel: 'Default',
    tagline: 'Consistent check-ins across the archive.',
    traits: [],
    evidence: [],
    caveat: 'Playful reading based on your chat stats.',
  };

  if (state.verdictAnimating) {
    return `
      <div class="verdict-stage">
        <header class="horizon-head" style="margin-bottom:8px">
          <div class="mono">${esc(s.meta.youName)} &amp; ${esc(s.meta.partnerName)} · ${s.meta.dayCount} days</div>
          <h1 class="horizon-title">What are we?</h1>
        </header>
        <div class="verdict-roulette" role="status" aria-live="polite">
          <div class="roulette-ring" aria-hidden="true"></div>
          <div class="mono" style="color:#0F0F0F;font-weight:700">Reading message balance, peaks &amp; banter...</div>
          <div class="roulette-title" id="roulette-text">${esc(state.verdictSpinText)}</div>
          <div class="roulette-bar"><div class="roulette-fill"></div></div>
        </div>
      </div>
    `;
  }

  if (!state.verdictRevealed) {
    return `
      <div class="verdict-stage">
        <header class="horizon-head" style="margin-bottom:8px">
          <div class="mono">${esc(s.meta.youName)} &amp; ${esc(s.meta.partnerName)} · ${s.meta.dayCount} days</div>
          <h1 class="horizon-title">What are we?</h1>
        </header>
        <div class="verdict-locked">
          <div class="card-title" style="font-size:20px">Ready to see the verdict?</div>
          <p class="card-sub" style="max-width:440px;color:#0F0F0F">We matched your message balance, reply timing, and banter cues to a playful Wrapped-style archetype with real chat receipts. Revealing it plays the roulette and shifts the app theme to match.</p>
          <button class="btn-primary" id="btn-reveal-verdict" style="margin-top:6px">Reveal verdict</button>
        </div>
      </div>
    `;
  }

  const themeActive = state.theme === v.themeId;
  const popCls = state.verdictJustRevealed ? ' reveal-pop' : '';
  return `
    <div class="verdict-stage">
      <header class="horizon-head" style="margin-bottom:8px">
        <div class="mono">${esc(s.meta.youName)} &amp; ${esc(s.meta.partnerName)} · ${s.meta.dayCount} days</div>
        <h1 class="horizon-title">What are we?</h1>
      </header>
      <section class="verdict-card${popCls}">
        ${(() => { const mm = moodMeta(s); return `<div class="mood-banner"><div class="row-gap" style="gap:10px;flex-wrap:nowrap"><span class="mood-emoji">${mm.emoji}</span><span>${esc(mm.label)}</span></div></div>`; })()}
        <div class="row-between">
          <span class="verdict-kicker">Verdict · ${esc(v.themeLabel)} theme</span>
          <div class="row-gap">
            ${themeActive
              ? `<button class="btn-xs" id="btn-reset-base-theme">Back to ${esc(THEME_NAMES[state.baseTheme] || state.baseTheme)} theme</button>`
              : `<button class="btn-xs" id="btn-apply-verdict-theme">Apply ${esc(v.themeLabel)} theme</button>`}
            <button class="btn-xs" id="btn-hide-verdict">Hide</button>
          </div>
        </div>
        <h2 class="verdict-title">${esc(v.title)}</h2>
        <p class="card-sub" style="font-size:15px;color:var(--text)">${esc(v.tagline)}</p>
        ${v.traits?.length ? `<div class="verdict-traits">${v.traits.map((t) => `<span class="verdict-trait">${esc(t)}</span>`).join('')}</div>` : ''}
        ${v.evidence?.length ? `
          <div>
            <div class="mono" style="margin-bottom:8px">Receipts from your chat</div>
            <div class="verdict-receipts">
              ${v.evidence.map((e) => `
                <div class="verdict-receipt">
                  <button class="date-chip" data-jump="${esc(e.date)}">${esc(e.date)}</button>
                  <span>${esc(e.quote)}</span>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}
        <div class="card-sub" style="font-size:12px">${esc(v.caveat)}</div>
      </section>

      ${(() => {
        const quiz = buildChatQuiz(s.days, s.story, s.psychStats, s.meta.youName, s.meta.partnerName, s.meta.mode);
        const answeredCount = quiz.questions.filter((q) => state.quizAnswers[q.id]).length;
        const score = quiz.questions.filter((q) => state.quizAnswers[q.id] === q.answer).length;
        const summaryLines = [
          `Afterglow Quiz · ${s.meta.youName} & ${s.meta.partnerName} (${s.meta.dayCount}d)`,
          `Verdict: ${v.title} (${score}/${quiz.questions.length} guessed right)`,
          ...quiz.questions.map((q, idx) => `${idx + 1}. ${q.prompt} -> Picked: ${state.quizAnswers[q.id] || '—'} (Actual: ${q.answer})`),
        ].join('\n');
        return `
          <section class="quiz-card" id="quiz-section">
            <div class="row-between">
              <div>
                <div class="card-title">Chat Quiz &amp; Shareable Summary</div>
                <p class="card-sub">${s.meta.mode === 'solo' ? 'Test how well you remember your own notes, then copy a summary.' : `Answer for yourself and share the summary with ${esc(s.meta.partnerName)} to compare perspectives.`}</p>
              </div>
              <span class="mono">${answeredCount}/${quiz.questions.length}</span>
            </div>
            <div class="quiz-list">
              ${quiz.questions.map((q, idx) => {
                const picked = state.quizAnswers[q.id];
                return `
                  <div class="quiz-q">
                    <div class="quiz-prompt">${idx + 1}. ${esc(q.prompt)}</div>
                    <div class="quiz-opts">
                      ${q.options.map((opt) => {
                        const isPicked = picked === opt;
                        const isRight = state.quizSubmitted && opt === q.answer;
                        const isWrong = state.quizSubmitted && isPicked && opt !== q.answer;
                        return `<button class="quiz-opt ${isPicked ? 'selected' : ''} ${isRight ? 'correct' : ''} ${isWrong ? 'wrong' : ''}" data-quiz-q="${esc(q.id)}" data-quiz-opt="${esc(opt)}" ${state.quizSubmitted ? 'disabled' : ''}>${esc(opt)}</button>`;
                      }).join('')}
                    </div>
                    ${state.quizSubmitted ? `<div class="card-sub" style="margin-top:6px;font-size:12px">${esc(q.fact)}</div>` : ''}
                  </div>
                `;
              }).join('')}
            </div>
            <div class="row-gap">
              ${!state.quizSubmitted
                ? `<button class="btn-primary" id="btn-submit-quiz" ${answeredCount < quiz.questions.length ? 'disabled' : ''}>Check answers &amp; build summary</button>`
                : `<button class="btn-secondary" id="btn-copy-quiz">Copy shareable summary</button><button class="btn-ghost" id="btn-reset-quiz">Retake quiz</button>`}
            </div>
            ${state.quizSubmitted ? `
              <div class="quiz-summary" id="quiz-summary-box">
                <div class="mono" style="margin-bottom:4px">Score: ${score}/${quiz.questions.length} · Reflection prompt</div>
                <div class="card-sub" style="color:var(--text)">${esc(quiz.reflectionPrompt)}</div>
                <pre class="quiz-pre" id="quiz-summary-text">${esc(summaryLines)}</pre>
              </div>
            ` : ''}
          </section>
        `;
      })()}
    </div>
  `;
}

function bindDashboardEvents() {
  const inpSearch = document.getElementById('inp-search');
  if (inpSearch) inpSearch.oninput = (e) => {
    const pos = e.target.selectionStart;
    state.search = e.target.value;
    state.timelineLimit = 25;
    render();
    const el = document.getElementById('inp-search');
    if (el) { el.focus(); el.setSelectionRange(pos, pos); }
  };

  document.getElementById('btn-splash')?.addEventListener('click', () => {
    state.splashIdx = (state.splashIdx + 1) % SPLASH_FACTS.length;
    const el = document.getElementById('btn-splash');
    if (el) el.textContent = SPLASH_FACTS[state.splashIdx];
  });
  document.getElementById('ripcord-btn')?.addEventListener('click', () => {
    const days = state.skeleton?.days || [];
    if (!days.length) return;
    shellEl?.classList.remove('revving');
    void shellEl?.offsetWidth;
    shellEl?.classList.add('revving');
    const photoDays = days.filter((d) => (d.photos || []).length > 0);
    const pool = photoDays.length >= 3 ? photoDays : days;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    setTimeout(() => jumpToDate(pick.date), 260);
  });
  document.getElementById('btn-goto-story')?.addEventListener('click', () => { state.tab = 'story'; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  document.getElementById('btn-load-more')?.addEventListener('click', () => { state.timelineLimit += 25; render(); });
  document.getElementById('btn-scroll-top')?.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

  const reanalyzeNow = async (mode = state.modeOverride, partnerFilter = state.partnerFilter) => {
    state.modeOverride = mode;
    state.partnerFilter = partnerFilter;
    if (state.parsed?.messages?.length) {
      state.skeleton = await runWorkerBuild({
        messages: state.parsed.messages,
        youName: state.skeleton.meta.youName,
        partnerName: state.skeleton.meta.partnerName,
        modeOverride: mode,
        partnerFilter,
        phraseOverrides: state.phraseOverrides,
      });
    } else {
      const res = buildArchivePsychology(state.skeleton.days, [], state.skeleton.meta.youName, state.skeleton.meta.partnerName, mode === 'auto' ? 'friends' : mode, [], state.phraseOverrides);
      state.skeleton.meta.mode = res.mode;
      state.skeleton.meta.modeOverride = mode;
      state.skeleton.psychology = res.cards;
      state.skeleton.discoveredPatterns = res.discovered;
      state.skeleton.psychStats = res.stats;
    }
    await saveArchive(state.skeleton, state.parsed?.messages || [], state.parsed?.mediaIndex);
    render();
  };

  document.querySelectorAll('[data-mode]').forEach((btn) => {
    btn.onclick = () => reanalyzeNow(btn.dataset.mode, state.partnerFilter);
  });
  appEl.querySelectorAll('[data-partner]').forEach((btn) => {
    btn.onclick = () => reanalyzeNow(state.modeOverride, btn.dataset.partner);
  });
  appEl.querySelectorAll('[data-override-word]').forEach((btn) => {
    btn.onclick = () => {
      state.phraseOverrides = { ...state.phraseOverrides, [btn.dataset.overrideWord]: 'banter' };
      localStorage.setItem('ag_phrase_overrides', JSON.stringify(state.phraseOverrides));
      reanalyzeNow(state.modeOverride, state.partnerFilter);
    };
  });
  document.getElementById('btn-reset-overrides')?.addEventListener('click', () => {
    state.phraseOverrides = {};
    localStorage.removeItem('ag_phrase_overrides');
    reanalyzeNow(state.modeOverride, state.partnerFilter);
  });
  appEl.querySelectorAll('[data-dismiss-insight]').forEach((btn) => {
    btn.onclick = () => {
      const id = btn.dataset.dismissInsight;
      if (!state.dismissedInsights.includes(id)) {
        state.dismissedInsights = [...state.dismissedInsights, id];
        localStorage.setItem('ag_dismissed_insights', JSON.stringify(state.dismissedInsights));
        render();
      }
    };
  });
  document.getElementById('btn-restore-insights')?.addEventListener('click', () => {
    state.dismissedInsights = [];
    localStorage.removeItem('ag_dismissed_insights');
    render();
  });

  appEl.querySelectorAll('[data-step]').forEach((btn) => {
    btn.onclick = () => {
      const days = state.skeleton.days;
      if (!days.length) return;
      const cur = days.findIndex((d) => d.date === state.selectedDate);
      const base = cur >= 0 ? cur : days.length - 1;
      const nextIdx = Math.max(0, Math.min(days.length - 1, base + Number(btn.dataset.step)));
      jumpToDate(days[nextIdx].date);
    };
  });

  appEl.querySelectorAll('[data-month]').forEach((btn) => {
    btn.onclick = () => { state.monthFilter = btn.dataset.month; render(); };
  });

  document.getElementById('btn-ai-cfg')?.addEventListener('click', () => { state.showAiSettings = !state.showAiSettings; render(); });
  document.getElementById('btn-copy-json')?.addEventListener('click', () => { state.showClipboardModal = !state.showClipboardModal; render(); });
  document.getElementById('sel-engine')?.addEventListener('change', (e) => {
    state.engine = e.target.value;
    state.pendingAiAction = null;
    localStorage.setItem('ag_engine', state.engine);
    render();
  });
  document.getElementById('inp-worker')?.addEventListener('change', (e) => {
    state.workerUrl = e.target.value.trim();
    localStorage.setItem('ag_worker_url', state.workerUrl);
    render();
  });
  document.getElementById('inp-gemini')?.addEventListener('change', (e) => {
    state.geminiKey = e.target.value.trim();
    if (state.persistGeminiKey && state.geminiKey) {
      localStorage.setItem('ag_gemini_key', state.geminiKey);
    } else {
      localStorage.removeItem('ag_gemini_key');
    }
    render();
  });
  document.getElementById('chk-persist-gemini')?.addEventListener('change', (e) => {
    state.persistGeminiKey = e.target.checked;
    localStorage.setItem('ag_persist_gemini_key', state.persistGeminiKey ? 'true' : 'false');
    if (state.persistGeminiKey && state.geminiKey) {
      localStorage.setItem('ag_gemini_key', state.geminiKey);
    } else {
      localStorage.removeItem('ag_gemini_key');
    }
    render();
  });
  document.getElementById('btn-clear-gemini')?.addEventListener('click', () => {
    state.geminiKey = '';
    state.persistGeminiKey = false;
    localStorage.removeItem('ag_gemini_key');
    localStorage.removeItem('ag_persist_gemini_key');
    render();
  });

  document.getElementById('btn-copy-packet')?.addEventListener('click', async () => {
    await navigator.clipboard.writeText(buildClipboardPacket(state.skeleton));
    state.aiStatus = 'Prompt copied to clipboard.';
    render();
  });

  document.getElementById('btn-apply-json')?.addEventListener('click', () => {
    try {
      const raw = document.getElementById('txt-paste-json').value;
      const arr = extractJson(raw);
      const n = applyAiDayReadings(state.skeleton, Array.isArray(arr) ? arr : [arr]);
      saveArchive(state.skeleton, state.parsed?.messages || [], state.parsed?.mediaIndex);
      state.aiStatus = `Updated ${n} day(s).`;
      state.showClipboardModal = false;
      render();
    } catch (err) {
      alert(err.message);
    }
  });

  const executeAiPolish = async (useLocalFallback = false) => {
    state.pendingAiAction = null;
    if (useLocalFallback) {
      state.aiStatus = 'Kept archive strictly local. Open AI & privacy to use manual Copy-Paste or Chrome AI.';
      render();
      return;
    }
    state.aiAbort = new AbortController();
    state.aiBusy = true;
    state.aiPct = 5;
    state.aiStatus = 'Sending batch summaries...';
    render();
    try {
      await generateAfterglowAI(state.skeleton, {
        engine: state.engine,
        workerUrl: state.workerUrl,
        geminiKey: state.geminiKey,
        signal: state.aiAbort.signal,
        onProgress: (msg, pct) => { state.aiStatus = msg; state.aiPct = pct; render(); },
        onCheckpoint: (skel) => saveArchive(skel, state.parsed?.messages || [], state.parsed?.mediaIndex),
      });
      state.aiStatus = 'AI summaries ready.';
    } catch (err) {
      state.aiStatus = err.name === 'AbortError' ? 'AI polish cancelled.' : err.message;
      if (!state.workerUrl && !state.geminiKey && err.name !== 'AbortError') state.showAiSettings = true;
    } finally {
      state.aiBusy = false;
      state.aiAbort = null;
      render();
    }
  };

  document.getElementById('btn-run-ai')?.addEventListener('click', () => {
    const pInfo = providerInfo();
    if (state.engine === 'local') {
      state.showAiSettings = true;
      state.aiStatus = 'Local-only mode is active. Choose Chrome AI, Gemini, Worker, or Copy-Paste below.';
      render();
      return;
    }
    if (pInfo.external) {
      state.pendingAiAction = { type: 'polish' };
      render();
      return;
    }
    executeAiPolish(false);
  });
  document.getElementById('btn-cancel-ai')?.addEventListener('click', () => {
    state.aiAbort?.abort();
  });

  appEl.querySelectorAll('.q-chip').forEach((btn) => {
    btn.onclick = () => {
      const d = state.skeleton.days.find((x) => x.date === btn.dataset.qdate);
      const drawer = document.getElementById(`qctx-${btn.dataset.qdate}`);
      if (!d || !drawer) return;
      const key = Object.keys(d.contexts || {}).find((k) => k === btn.dataset.qkey || k.includes(btn.dataset.qkey.slice(0, 24)));
      const msgs = key ? d.contexts[key] : [];
      if (!msgs.length) return;
      if (drawer.dataset.openKey === key && !drawer.classList.contains('hidden')) {
        drawer.classList.add('hidden');
        return;
      }
      drawer.dataset.openKey = key;
      drawer.innerHTML = msgs.map((m) => `
        <div class="ctx-bubble ${m.sender === 'You' ? 'you' : 'partner'} ${m.hit ? 'hit' : ''}">
          <div class="ctx-meta">${esc(m.sender)} · ${esc(m.time)}</div>
          <div>${esc(m.text)}</div>
        </div>
      `).join('');
      drawer.classList.remove('hidden');
    };
  });

  appEl.querySelectorAll('.moment-btn').forEach((btn) => {
    btn.onclick = () => {
      const d = state.skeleton.days.find((x) => x.date === btn.dataset.date);
      const label = d?.moments[Number(btn.dataset.idx)];
      const drawer = document.getElementById(`ctx-${btn.dataset.date}-${btn.dataset.idx}`);
      if (!drawer || !d || !label) return;
      if (!drawer.classList.contains('hidden')) return drawer.classList.add('hidden');
      const msgs = d.contexts[label] || [];
      drawer.innerHTML = msgs.map((m) => `
        <div class="ctx-bubble ${m.sender === 'You' ? 'you' : 'partner'} ${m.hit ? 'hit' : ''}">
          <div class="ctx-meta">${esc(m.sender)} · ${esc(m.time)}</div>
          <div>${esc(m.text)}</div>
        </div>
      `).join('');
      drawer.classList.remove('hidden');
    };
  });

  appEl.querySelectorAll('[data-jump]').forEach((el) => {
    el.onclick = () => jumpToDate(el.dataset.jump);
  });
  appEl.querySelectorAll('[data-range]').forEach((btn) => {
    btn.onclick = () => { state.graphRange = btn.dataset.range; render(); };
  });
  appEl.querySelectorAll('[data-mood]').forEach((btn) => {
    btn.onclick = () => { state.moodFilter = btn.dataset.mood; state.timelineLimit = 25; render(); };
  });
  const hourReadout = document.getElementById('hour-readout');
  if (hourReadout) {
    const baseText = hourReadout.textContent;
    appEl.querySelectorAll('.hour-col[data-hour]').forEach((col) => {
      col.onmouseenter = () => { hourReadout.textContent = col.dataset.hour; };
      col.onmouseleave = () => { hourReadout.textContent = baseText; };
    });
  }

  document.getElementById('sel-persona')?.addEventListener('change', (e) => { state.oraclePersona = e.target.value; });
  const executeOracleQuery = async (q, engineOverride = null) => {
    state.pendingAiAction = null;
    const lastBot = [...state.oracleLog].reverse().find((m) => m.role === 'bot');
    const lastDate = lastBot ? (/\[\[(\d{4}-\d{2}-\d{2})\]\]/.exec(lastBot.text)?.[1] || null) : null;
    if (!state.oracleLog.length || state.oracleLog[state.oracleLog.length - 1]?.role !== 'user' || state.oracleLog[state.oracleLog.length - 1]?.text !== q) {
      state.oracleLog.push({ role: 'user', text: q });
    }
    state.oracleAbort = new AbortController();
    state.oracleBusy = true;
    render();
    try {
      const reply = await askOracle({
        query: q,
        persona: state.oraclePersona,
        skeleton: state.skeleton,
        messages: state.parsed?.messages || [],
        engine: engineOverride || state.engine,
        workerUrl: state.workerUrl,
        geminiKey: state.geminiKey,
        lastDate,
        signal: state.oracleAbort.signal,
      });
      state.oracleLog.push({ role: 'bot', text: reply });
    } catch (err) {
      state.oracleLog.push({
        role: 'bot',
        text: err.name === 'AbortError' ? 'Request cancelled.' : `[Oracle error: ${err.message}]`,
      });
    } finally {
      state.oracleBusy = false;
      state.oracleAbort = null;
      render();
      const inp = document.getElementById('oracle-input');
      inp?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      inp?.focus();
    }
  };

  const submitOracle = (q) => {
    if (!q || state.oracleBusy) return;
    const pInfo = providerInfo();
    if (pInfo.external) {
      state.oracleLog.push({ role: 'user', text: q });
      state.pendingAiAction = { type: 'oracle', query: q };
      render();
      return;
    }
    executeOracleQuery(q);
  };

  document.getElementById('btn-confirm-ai')?.addEventListener('click', () => {
    const act = state.pendingAiAction;
    if (!act) return;
    if (act.type === 'polish') executeAiPolish(false);
    else if (act.type === 'oracle') executeOracleQuery(act.query, state.engine);
  });
  document.getElementById('btn-local-instead')?.addEventListener('click', () => {
    const act = state.pendingAiAction;
    if (!act) return;
    if (act.type === 'polish') executeAiPolish(true);
    else if (act.type === 'oracle') executeOracleQuery(act.query, 'local');
  });
  document.getElementById('btn-cancel-consent')?.addEventListener('click', () => {
    state.pendingAiAction = null;
    render();
  });
  document.getElementById('btn-cancel-oracle')?.addEventListener('click', () => {
    state.oracleAbort?.abort();
  });
  document.getElementById('btn-reveal-verdict')?.addEventListener('click', () => {
    if (state.verdictAnimating) return;
    state.verdictAnimating = true;
    state.verdictJustRevealed = false;
    let step = 0;
    state.verdictSpinText = ROULETTE_LABELS[0];
    render();
    const spinTimer = setInterval(() => {
      step += 1;
      state.verdictSpinText = ROULETTE_LABELS[step % ROULETTE_LABELS.length];
      const el = document.getElementById('roulette-text');
      if (el) el.textContent = state.verdictSpinText;
    }, 130);
    setTimeout(() => {
      clearInterval(spinTimer);
      state.verdictAnimating = false;
      state.verdictRevealed = true;
      state.verdictJustRevealed = true;
      const v = state.skeleton?.verdict;
      if (v?.themeId) setTheme(v.themeId);
      render();
      spawnConfetti();
      setTimeout(() => { state.verdictJustRevealed = false; }, 700);
    }, 1450);
  });
  document.getElementById('btn-hide-verdict')?.addEventListener('click', () => {
    state.verdictRevealed = false;
    state.verdictAnimating = false;
    state.verdictJustRevealed = false;
    if (state.theme.startsWith('verdict-')) setTheme(state.baseTheme || 'midnight');
    render();
  });
  document.getElementById('btn-apply-verdict-theme')?.addEventListener('click', () => {
    const v = state.skeleton?.verdict;
    if (v?.themeId) setTheme(v.themeId);
    render();
  });
  document.getElementById('btn-reset-base-theme')?.addEventListener('click', () => {
    setTheme(state.baseTheme || 'midnight');
    render();
  });
  appEl.querySelectorAll('[data-quiz-q]').forEach((btn) => {
    btn.onclick = () => {
      state.quizAnswers = { ...state.quizAnswers, [btn.dataset.quizQ]: btn.dataset.quizOpt };
      render();
    };
  });
  document.getElementById('btn-submit-quiz')?.addEventListener('click', () => {
    state.quizSubmitted = true;
    render();
  });
  document.getElementById('btn-reset-quiz')?.addEventListener('click', () => {
    state.quizAnswers = {};
    state.quizSubmitted = false;
    render();
  });
  document.getElementById('btn-copy-quiz')?.addEventListener('click', async () => {
    const txt = document.getElementById('quiz-summary-text')?.textContent || '';
    if (!txt) return;
    await navigator.clipboard.writeText(txt);
    const btn = document.getElementById('btn-copy-quiz');
    if (btn) btn.textContent = 'Copied summary';
  });
  appEl.querySelectorAll('[data-ask]').forEach((btn) => {
    btn.onclick = () => submitOracle(btn.dataset.ask);
  });
  document.getElementById('oracle-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    submitOracle(document.getElementById('oracle-input').value.trim());
  });

  hydrateLazyPhotos(appEl);
}

function renderSidebarControls(s) {
  if (!sidebarEl) return;
  sidebarEl.classList.remove('hidden');
  if (sbArchiveEl) {
    sbArchiveEl.innerHTML = `<strong>${esc(s.meta.youName)} &amp; ${esc(s.meta.partnerName)}</strong>${esc(s.meta.startDate)} – ${esc(s.meta.endDate)} · ${s.meta.dayCount}d`;
  }
  if (sbModeWrap) {
    const modes = [['auto', 'Auto'], ['romantic', 'Romantic'], ['friends', 'Friends'], ['solo', 'Solo']];
    const active = state.modeOverride || s.meta.modeOverride || 'auto';
    sbModeWrap.innerHTML = `
      <div class="sb-label">Context</div>
      <div class="sb-mode-grid">
        ${modes.map(([id, lbl]) => `<button class="mode-pill ${active === id ? 'active' : ''}" data-mode="${id}">${lbl}</button>`).join('')}
      </div>
    `;
  }
  const sbPrivacyEl = document.getElementById('sb-privacy');
  if (sbPrivacyEl) sbPrivacyEl.textContent = providerInfo().badge;
}

function render() {
  if (!state.skeleton) return renderLanding();
  const s = state.skeleton;
  shellEl?.classList.add('has-archive');
  tabBar.classList.remove('hidden');
  btnExport.classList.remove('hidden');
  btnNew.classList.remove('hidden');
  headerMeta.textContent = `${s.meta.youName} & ${s.meta.partnerName} · ${s.meta.dayCount}d · ${providerInfo().badge}`;
  renderSidebarControls(s);

  document.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === state.tab));

  const museFab = document.getElementById('muse-fab');
  if (museFab) {
    museFab.classList.toggle('hidden', state.tab === 'oracle');
    museFab.onclick = () => { state.tab = 'oracle'; render(); window.scrollTo({ top: 0 }); };
  }

  let viewHtml = '';
  if (state.tab === 'timeline') viewHtml = renderTimeline();
  else if (state.tab === 'days') viewHtml = renderAllDays();
  else if (state.tab === 'story') viewHtml = renderStory();
  else if (state.tab === 'verdict') viewHtml = renderVerdict();
  else viewHtml = renderOracle();
  appEl.innerHTML = `<div class="view-enter" data-view="${esc(state.tab)}">${viewHtml}</div>`;

  buildDayLineGraph(document.getElementById('day-line-graph'), state.skeleton.days);
  bindDashboardEvents();
}

document.querySelectorAll('.th-btn').forEach((b) => { b.onclick = () => setTheme(b.dataset.th); });
document.querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => { state.tab = b.dataset.tab; render(); window.scrollTo({ top: 0 }); }; });
const doExport = () => state.skeleton && exportPortableHtml(state.skeleton);
const doNew = async () => {
  state.parsed?.mediaIndex?.revokeAll?.();
  state.parsed = null;
  state.skeleton = null;
  state.selectedDate = null;
  state.verdictRevealed = false;
  if (state.theme.startsWith('verdict-')) setTheme(state.baseTheme || 'midnight');
  await clearArchive();
  render();
};
btnExport.onclick = doExport;
btnNew.onclick = doNew;
if (sbExportBtn) sbExportBtn.onclick = doExport;
if (sbNewBtn) sbNewBtn.onclick = doNew;
lightbox.onclick = () => lightbox.classList.add('hidden');
document.addEventListener('keydown', (e) => {
  if (!state.skeleton || state.tab !== 'timeline') return;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '')) return;
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  const days = state.skeleton.days;
  if (!days.length) return;
  const cur = days.findIndex((d) => d.date === state.selectedDate);
  const base = cur >= 0 ? cur : days.length - 1;
  const nextIdx = Math.max(0, Math.min(days.length - 1, base + (e.key === 'ArrowRight' ? 1 : -1)));
  jumpToDate(days[nextIdx].date);
});

const neko = initOneko();
if (neko) {
  const skinVal = neko.isEnabled() ? neko.getSkin() : 'off';
  const syncPet = (val) => {
    neko.setSkin(val);
    if (selPet) selPet.value = val;
    if (sbPet) sbPet.value = val;
  };
  if (selPet) { selPet.value = skinVal; selPet.onchange = () => syncPet(selPet.value); }
  if (sbPet) { sbPet.value = skinVal; sbPet.onchange = () => syncPet(sbPet.value); }
}

setTheme(state.theme);
render();
loadArchive().then((saved) => {
  if (saved?.skeleton?.days?.length && !state.skeleton) {
    state.savedArchive = saved;
    render();
  }
});
