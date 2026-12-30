// Afterglow v150 — 10 GPU-composited high-craft micro-interactions (inspired by @waithowstudio).
// Zero external dependencies, strict CSP-clean, respects prefers-reduced-motion.

const REDUCED = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
const FINE_POINTER = () => globalThis.matchMedia?.('(hover: hover) and (pointer: fine)')?.matches;

/* 03. Magnetic Button — outer button leans toward cursor, inner text leans slightly further */
function attachMagnetic(el) {
  if (!el || el.dataset.miMag) return;
  el.dataset.miMag = '1';
  if (!FINE_POINTER() || REDUCED()) return;

  el.addEventListener('pointermove', (e) => {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
    const dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    el.style.setProperty('--mi-mx', `${(dx * 5).toFixed(2)}px`);
    el.style.setProperty('--mi-my', `${(dy * 4).toFixed(2)}px`);
    el.style.setProperty('--mi-lx', `${(dx * 2.6).toFixed(2)}px`);
    el.style.setProperty('--mi-ly', `${(dy * 2).toFixed(2)}px`);
    el.classList.add('mi-mag-active');
  });
  const reset = () => {
    el.classList.remove('mi-mag-active');
    el.style.setProperty('--mi-mx', '0px');
    el.style.setProperty('--mi-my', '0px');
    el.style.setProperty('--mi-lx', '0px');
    el.style.setProperty('--mi-ly', '0px');
  };
  el.addEventListener('pointerleave', reset);
  el.addEventListener('pointercancel', reset);
}

/* 04. Tab Pill Glide — elastic indicator stretches leading edge first, trailing edge catches up */
function syncTabGlide(navEl) {
  if (!navEl || navEl.classList.contains('hidden')) return;
  let pill = navEl.querySelector(':scope > .mi-tab-glide');
  if (!pill) {
    pill = document.createElement('span');
    pill.className = 'mi-tab-glide';
    pill.setAttribute('aria-hidden', 'true');
    navEl.prepend(pill);
  }
  const active = navEl.querySelector('.dock-tab.active');
  if (!active) { pill.style.opacity = '0'; return; }
  const nr = navEl.getBoundingClientRect();
  const ar = active.getBoundingClientRect();
  if (!ar.width) return;

  const targetX = ar.left - nr.left;
  const targetW = ar.width;
  const prevX = Number(pill.dataset.x);
  const prevW = Number(pill.dataset.w);
  pill.style.opacity = '1';

  if (Number.isFinite(prevX) && Number.isFinite(prevW) && Math.abs(prevX - targetX) > 1 && !REDUCED()) {
    const minX = Math.min(prevX, targetX);
    const spanW = Math.max(prevX + prevW, targetX + targetW) - minX;
    pill.getAnimations().forEach((a) => a.cancel());
    pill.animate([
      { transform: `translate3d(${prevX}px, 0, 0)`, width: `${prevW}px` },
      { transform: `translate3d(${minX}px, 0, 0)`, width: `${Math.min(spanW, targetW * 2.1)}px`, offset: 0.36 },
      { transform: `translate3d(${targetX}px, 0, 0)`, width: `${targetW}px` },
    ], { duration: 420, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'forwards' });
  } else {
    pill.getAnimations().forEach((a) => a.cancel());
    pill.style.transform = `translate3d(${targetX}px, 0, 0)`;
    pill.style.width = `${targetW}px`;
  }
  pill.dataset.x = String(targetX);
  pill.dataset.w = String(targetW);
  navEl.classList.add('mi-has-glide');
}

/* 02. Hold to Confirm — protects destructive "New chat" (archive clear) with a 750ms fill sweep */
function attachHoldToConfirm(btn, onConfirm, onShortTap) {
  if (!btn || btn.dataset.miHold) return;
  btn.dataset.miHold = '1';
  btn.classList.add('mi-hold-btn');
  const HOLD_MS = 750;
  let timer = 0;
  let completed = false;
  let startedAt = 0;

  let fill = btn.querySelector('.mi-hold-fill');
  if (!fill) {
    fill = document.createElement('span');
    fill.className = 'mi-hold-fill';
    fill.setAttribute('aria-hidden', 'true');
    btn.prepend(fill);
  }

  const cancel = (notifyShort = false) => {
    if (!timer && !completed) return;
    clearTimeout(timer);
    timer = 0;
    btn.classList.remove('mi-holding');
    fill.getAnimations().forEach((a) => a.cancel());
    fill.style.transform = 'scaleX(0)';
    if (notifyShort && !completed && Date.now() - startedAt < HOLD_MS) {
      onShortTap?.();
    }
    completed = false;
  };

  const start = (e) => {
    if (e.type === 'pointerdown' && e.button !== 0) return;
    if (e.type === 'keydown' && e.key !== ' ' && e.key !== 'Enter') return;
    if (timer) return;
    completed = false;
    startedAt = Date.now();
    btn.classList.add('mi-holding');
    fill.getAnimations().forEach((a) => a.cancel());
    fill.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], {
      duration: HOLD_MS,
      easing: 'linear',
      fill: 'forwards',
    });
    timer = setTimeout(() => {
      completed = true;
      timer = 0;
      btn.classList.remove('mi-holding');
      fill.style.transform = 'scaleX(0)';
      onConfirm?.();
    }, HOLD_MS);
  };

  btn.addEventListener('pointerdown', start);
  btn.addEventListener('pointerup', () => cancel(true));
  btn.addEventListener('pointerleave', () => cancel(false));
  btn.addEventListener('pointercancel', () => cancel(false));
  btn.addEventListener('keydown', start);
  btn.addEventListener('keyup', () => cancel(true));
  // Suppress raw click so short taps don't accidentally wipe the archive
  btn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
}

/* 05. Skeleton Handoff — soft diagonal shimmer sweep reveals freshly switched tab content */
function triggerViewHandoff(appEl) {
  if (!appEl || REDUCED()) return;
  const target = appEl.querySelector('.view-shell');
  if (!target) return;
  target.classList.remove('mi-handoff-sweep');
  void target.offsetWidth;
  target.classList.add('mi-handoff-sweep');
  setTimeout(() => target.classList.remove('mi-handoff-sweep'), 650);
}

/* 06. Button to Progress — morphs upload trigger cleanly into a pill progress bar */
function setButtonProgress(btn, active) {
  if (!btn) return;
  btn.classList.toggle('mi-btn-progress', Boolean(active));
  btn.setAttribute('aria-busy', active ? 'true' : 'false');
}

/* 08. Search Expand — compact search icon button unrolls into pill input with ⌘K badge */
function mountQuickSearch({ onSubmit }) {
  const dockRight = document.querySelector('.dock-right');
  if (!dockRight || document.getElementById('mi-search-wrap')) return;
  const wrap = document.createElement('form');
  wrap.id = 'mi-search-wrap';
  wrap.className = 'mi-search-wrap hidden';
  wrap.setAttribute('role', 'search');
  wrap.innerHTML = `
    <button type="button" class="mi-search-toggle" id="mi-search-btn" aria-label="Quick search (Cmd+K)" title="Search chat (⌘K)">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>
    </button>
    <input type="search" class="mi-search-input" id="mi-search-input" placeholder="Search moments..." autocomplete="off" aria-label="Search chat moments" />
    <kbd class="mi-search-kbd" aria-hidden="true">⌘K</kbd>
  `;
  dockRight.prepend(wrap);

  const btn = wrap.querySelector('#mi-search-btn');
  const inp = wrap.querySelector('#mi-search-input');

  const open = () => {
    wrap.classList.add('is-open');
    setTimeout(() => inp?.focus(), 60);
  };
  const close = () => {
    if (!inp.value.trim()) wrap.classList.remove('is-open');
  };

  btn?.addEventListener('click', () => (wrap.classList.contains('is-open') ? inp?.focus() : open()));
  inp?.addEventListener('blur', () => setTimeout(close, 120));
  inp?.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { inp.value = ''; wrap.classList.remove('is-open'); inp.blur(); }
  });
  wrap.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = inp?.value.trim();
    if (!q) return;
    onSubmit?.(q);
    inp.value = '';
    wrap.classList.remove('is-open');
    inp.blur();
  });

  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key?.toLowerCase() === 'k') {
      if (wrap.classList.contains('hidden')) return;
      e.preventDefault();
      open();
    }
  });
}

function setQuickSearchVisible(visible) {
  const wrap = document.getElementById('mi-search-wrap');
  if (wrap) wrap.classList.toggle('hidden', !visible);
}

/* 09. Velocity Tilt — attaches a floating swinging value bubble to range sliders */
function attachVelocityTilt(rangeEl) {
  if (!rangeEl || rangeEl.dataset.miVel) return;
  rangeEl.dataset.miVel = '1';
  const wrap = rangeEl.parentElement;
  if (!wrap) return;
  if (getComputedStyle(wrap).position === 'static') wrap.style.position = 'relative';

  const bubble = document.createElement('span');
  bubble.className = 'mi-vel-bubble';
  bubble.setAttribute('aria-hidden', 'true');
  bubble.textContent = rangeEl.value;
  wrap.appendChild(bubble);

  let lastVal = Number(rangeEl.value);
  let lastT = performance.now();
  let resetTimer = 0;

  const update = (tilt = true) => {
    const min = Number(rangeEl.min || 0);
    const max = Number(rangeEl.max || 100);
    const val = Number(rangeEl.value);
    const pct = max > min ? (val - min) / (max - min) : 0;
    const now = performance.now();
    const dt = Math.max(8, now - lastT);
    const vel = (val - lastVal) / dt;
    const deg = tilt && !REDUCED() ? Math.max(-20, Math.min(20, -vel * 160)) : 0;
    bubble.textContent = rangeEl.value;
    bubble.style.left = `${(pct * 100).toFixed(2)}%`;
    bubble.style.transform = `translate(-50%, -130%) rotate(${deg.toFixed(1)}deg)`;
    bubble.classList.add('is-active');
    lastVal = val;
    lastT = now;
    clearTimeout(resetTimer);
    resetTimer = setTimeout(() => {
      bubble.style.transform = 'translate(-50%, -130%) rotate(0deg)';
      bubble.classList.remove('is-active');
    }, 360);
  };
  rangeEl.addEventListener('input', () => update(true));
  rangeEl.addEventListener('pointerup', () => update(false));
}

/* 10. Liquid Heart — SVG heart fills with rising sloshing wave then settles solid */
export function liquidHeartHtml(id = 'lh', liked = false) {
  const safeId = String(id).replace(/[^a-zA-Z0-9_-]/g, '');
  return `
    <button type="button" class="mi-liquid-heart${liked ? ' is-liked' : ''}" data-mi-heart="${safeId}" aria-pressed="${liked ? 'true' : 'false'}" aria-label="Favorite this moment" title="Save moment">
      <svg viewBox="0 0 32 30" width="22" height="22" aria-hidden="true">
        <defs>
          <clipPath id="mi-hc-${safeId}">
            <path d="M16 27.5C16 27.5 3 19.6 3 10.3C3 6 6.4 2.5 10.5 2.5C13 2.5 15 3.9 16 5.8C17 3.9 19 2.5 21.5 2.5C25.6 2.5 29 6 29 10.3C29 19.6 16 27.5 16 27.5Z"/>
          </clipPath>
        </defs>
        <g clip-path="url(#mi-hc-${safeId})">
          <g class="mi-lh-fill">
            <path class="mi-lh-wave" d="M-32 4 Q-24 0 -16 4 T0 4 T16 4 T32 4 T48 4 T64 4 V40 H-32 Z" fill="var(--accent, #ff6b2b)"/>
          </g>
        </g>
        <path class="mi-lh-outline" d="M16 27.5C16 27.5 3 19.6 3 10.3C3 6 6.4 2.5 10.5 2.5C13 2.5 15 3.9 16 5.8C17 3.9 19 2.5 21.5 2.5C25.6 2.5 29 6 29 10.3C29 19.6 16 27.5 16 27.5Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
      </svg>
    </button>
  `;
}

export function bindMicroInteractions({ appEl, dockNav, btnNew, onHoldNewChat, onQuickSearch, onShortNewChatHint }) {
  // 02. Hold to Confirm on New chat
  if (btnNew && onHoldNewChat) {
    attachHoldToConfirm(btnNew, onHoldNewChat, onShortNewChatHint);
  }
  // 08. Expandable ⌘K search
  mountQuickSearch({ onSubmit: onQuickSearch });

  // 10. Delegated Liquid Heart toggle
  document.addEventListener('click', (e) => {
    const heart = e.target.closest?.('.mi-liquid-heart');
    if (!heart) return;
    e.stopPropagation();
    const liked = heart.classList.toggle('is-liked');
    heart.setAttribute('aria-pressed', liked ? 'true' : 'false');
    heart.classList.remove('mi-lh-pop');
    if (liked && !REDUCED()) {
      void heart.offsetWidth;
      heart.classList.add('mi-lh-pop');
    }
  });

  // Keep Tab Pill Glide synced on resize
  window.addEventListener('resize', () => syncTabGlide(dockNav), { passive: true });

  const refresh = ({ hasArchive = false, parsingBusy = false, tabChanged = false } = {}) => {
    setQuickSearchVisible(hasArchive);
    syncTabGlide(dockNav);
    setButtonProgress(document.getElementById('btn-choose'), parsingBusy);
    document.querySelectorAll('#btn-choose, #btn-sample, .muse-fab, .verdict-poster-card .btn-primary').forEach(attachMagnetic);
    document.querySelectorAll('input[type="range"]').forEach(attachVelocityTilt);
    // 01. Toggle squash feel on all checkboxes
    document.querySelectorAll('input[type="checkbox"]').forEach((chk) => {
      if (!chk.classList.contains('mi-toggle-squash')) chk.classList.add('mi-toggle-squash');
    });
    if (tabChanged) triggerViewHandoff(appEl);
  };

  return { refresh, syncTabGlide, triggerViewHandoff, setButtonProgress };
}
