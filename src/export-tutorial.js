// Afterglow Interactive WhatsApp Export Tutorial (v257)
// Persistent-shell, zero-flicker animated phone walkthrough with layered iOS screen pushes,
// spring spotlight elevation, tactile tap press choreography, live pulse logo, and full theme tinting.

const FLOWS = {
  single: {
    id: 'single',
    label: 'Chat with one person',
    sub: 'DM with a friend, partner, or family member',
    chatName: 'Maya',
    chatHandle: '+91 98765 01428',
    avatarLetter: 'M',
    avatarGrad: 'linear-gradient(145deg, #ff7eb3 0%, #ff758c 55%, #ffb199 100%)',
    fileName: 'WhatsApp Chat - Maya',
    fileSize: 'ZIP Archive · 284 KB',
    infoLabel: 'Contact info',
    filterActive: 'All',
    msgCount: 2418,
    mediaCount: 142,
    messages: [
      { dir: 'in',  text: 'coffee later? still recovering from yesterday 😭', time: '13:48' },
      { dir: 'out', text: 'yes!! 6pm at our usual spot?', time: '13:49' },
      { dir: 'in',  text: 'done, saving you the window seat', time: '13:51' },
      { dir: 'out', text: 'bro no way you actually remembered', time: '13:52' },
    ],
    steps: [
      { ms: 2900, label: 'Open WhatsApp and tap the chat you want to export' },
      { ms: 2800, label: 'Tap the person’s name at the top of the chat' },
      { ms: 2700, label: 'Tap “Contact info” from the menu' },
      { ms: 3700, label: 'Scroll down and tap “Export chat”' },
      { ms: 3300, label: 'Pick “Without media” so it stays tiny and fast' },
      { ms: 3000, label: 'In the Share sheet, tap “Save to Files”' },
      { ms: 3400, label: 'Tap “Save” — remember which folder you picked' },
      { ms: 3700, label: 'Open Afterglow, tap “Choose a file”, and pick the ZIP' },
      { ms: 4000, label: 'Done — Afterglow reads every message privately' },
    ],
  },
  group: {
    id: 'group',
    label: 'Group chat',
    sub: 'Friends, family, hostel, or college group',
    chatName: 'Weekend Crew',
    chatHandle: 'Group · 6 members',
    avatarLetter: 'W',
    avatarGrad: 'linear-gradient(145deg, #22c1c3 0%, #3b82f6 100%)',
    fileName: 'WhatsApp Chat - Weekend Crew',
    fileSize: 'ZIP Archive · 412 KB',
    infoLabel: 'Group info',
    filterActive: 'Groups',
    msgCount: 4106,
    mediaCount: 318,
    messages: [
      { dir: 'in',  sender: 'Arjun', text: 'Saturday coffee still on?', time: '12:28' },
      { dir: 'in',  sender: 'Riya',  text: 'count me in if it’s after 4', time: '12:30' },
      { dir: 'out', text: '5pm works for me!', time: '12:31' },
      { dir: 'in',  sender: 'Maya',  text: 'perfect, booking a table now', time: '12:34' },
    ],
    steps: [
      { ms: 2900, label: 'Open WhatsApp and tap your group chat' },
      { ms: 2800, label: 'Tap the group name at the top of the screen' },
      { ms: 2700, label: 'Tap “Group info” from the menu' },
      { ms: 3700, label: 'Scroll down and tap “Export chat”' },
      { ms: 3300, label: 'Pick “Without media” for a quick, tiny export' },
      { ms: 3000, label: 'In the Share sheet, tap “Save to Files”' },
      { ms: 3400, label: 'Tap “Save” — remember which folder you picked' },
      { ms: 3700, label: 'Open Afterglow, tap “Choose a file”, and pick the ZIP' },
      { ms: 4000, label: 'Done — Afterglow builds your group story' },
    ],
  },
};

const SVG = {
  close: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6 6 18"/><path d="M6 6l12 12"/></svg>',
  back: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  next: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>',
  play: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.2v13.6L19.2 12z"/></svg>',
  pause: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4.8" width="4.5" height="14.4" rx="1.6"/><rect x="13.5" y="4.8" width="4.5" height="14.4" rx="1.6"/></svg>',
  replay: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
  person: '<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>',
  group: '<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="3.5"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a3.5 3.5 0 0 1 0 6.75"/></svg>',
  info: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 16v-4"/><circle cx="12" cy="8.2" r=".6" fill="currentColor"/></svg>',
  search: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg>',
  warn: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="m10.3 3.9-8.5 14.2A2 2 0 0 0 3.5 21h17a2 2 0 0 0 1.7-2.9L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4"/><circle cx="12" cy="17" r=".6" fill="currentColor"/></svg>',
  folder: '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
  doc: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/></svg>',
  photo: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-6 6"/></svg>',
  zip: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M10 11h1M10 14h1M10 17h1"/></svg>',
  pulse: '<svg viewBox="0 0 32 32" fill="none" width="16" height="16" aria-hidden="true"><path class="ag-ecg-base" d="M3.5 17.5H8.2L11.2 11.2L14.4 23.2L18.4 8.8L22 20.8L24.5 17.5H28.5" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><path class="ag-ecg-live" d="M3.5 17.5H8.2L11.2 11.2L14.4 23.2L18.4 8.8L22 20.8L24.5 17.5H28.5" stroke="#fff" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"/><circle class="ag-ecg-dot" cx="18.4" cy="8.8" r="2.2" fill="#fff"/></svg>',
  checks: '<svg width="13" height="9" viewBox="0 0 18 12" fill="none" aria-hidden="true"><path d="M1 6.5 4.2 9.7 10.6 2.3M7.2 6.5l3.2 3.2L16.8 2.3" stroke="#34b7f1" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  video: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="13" height="12" rx="2.5"/><path d="m16 10 5-3v10l-5-3z"/></svg>',
  phone: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3.1-8.6A2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6.2 6.2l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z"/></svg>',
  camera: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>',
  upload: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/></svg>',
  share: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>',
  airdrop: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 17a9 9 0 1 1 14 0"/><path d="M8.5 14.5a5 5 0 1 1 7 0"/><circle cx="12" cy="13" r="1.6" fill="currentColor" stroke="none"/></svg>',
  msgBubble: '<svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor"><path d="M12 3c5 0 9 3.6 9 8 0 4.4-4 8-9 8-1.4 0-2.7-.3-3.9-.8L4 20l1.1-3.5C3.8 15 3 13.1 3 11c0-4.4 4-8 9-8z"/></svg>',
  mail: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
  lock: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
  star: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.1 8.3 22 9.3 17 14.1 18.2 21 12 17.7 5.8 21 7 14.1 2 9.3 8.9 8.3 12 2"/></svg>',
  navUpdates: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="12" r="8" stroke-dasharray="16 6"/><circle cx="12" cy="12" r="3"/></svg>',
  navCalls: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6.2 6.2l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z"/></svg>',
  navGroups: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.3"/><path d="M3 19a6 6 0 0 1 12 0"/><path d="M15 19a4.5 4.5 0 0 1 6-4.2"/></svg>',
  navChats: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 3c5 0 9 3.6 9 8 0 4.4-4 8-9 8-1.4 0-2.7-.3-3.9-.8L4 20l1.1-3.5C3.8 15 3 13.1 3 11c0-4.4 4-8 9-8z"/></svg>',
  navGear: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/></svg>',
  mic: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/></svg>',
  copy: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  note: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  more: '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
};

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Screen group key so intra-screen steps (1↔2, 3↔4) keep the exact same base DOM mounted without jumping!
const screenGroupOf = (step) => {
  if (step === 0) return 'list';
  if (step === 1 || step === 2) return 'convo';
  if (step === 3 || step === 4) return 'info';
  if (step === 5) return 'share';
  if (step === 6) return 'files';
  return 'afterglow';
};

let rootEl = null;
let playerRefs = null; // persistent DOM refs so step switches NEVER rebuild the shell!
let state = {
  mode: 'menu', // 'menu' | 'player'
  flowId: 'single',
  step: 0,
  paused: false,
  onUploadClick: null,
};
let activeScreenEl = null;
let activeGroup = null;
let stepTimer = 0;
let subTimers = [];
let countRaf = 0;
let prevOverflow = '';

function clearTimers() {
  clearTimeout(stepTimer);
  stepTimer = 0;
  for (const t of subTimers) clearTimeout(t);
  subTimers = [];
  if (countRaf) { cancelAnimationFrame(countRaf); countRaf = 0; }
}

function addSubTimer(fn, delay) {
  const id = setTimeout(fn, delay);
  subTimers.push(id);
  return id;
}

function tapLensHtml(posCls = '') {
  return `<span class="ag-tut-tap ${posCls}" aria-hidden="true"><b class="t-ring"></b><b class="t-ring2"></b><i></i></span>`;
}

function renderStatusBar() {
  return `
    <div class="ag-tut-status" aria-hidden="true">
      <span class="ag-tut-time">9:41</span>
      <span class="ag-tut-island"><i class="ag-tut-cam"></i></span>
      <span class="ag-tut-sys">
        <svg width="15" height="10" viewBox="0 0 16 11" fill="currentColor"><rect x="0" y="7" width="2.6" height="4" rx=".8"/><rect x="4" y="5" width="2.6" height="6" rx=".8"/><rect x="8" y="2.5" width="2.6" height="8.5" rx=".8"/><rect x="12" y="0" width="2.6" height="11" rx=".8"/></svg>
        <svg width="13" height="10" viewBox="0 0 16 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M1.5 4.2a9.8 9.8 0 0 1 13 0"/><path d="M4.3 7a6 6 0 0 1 7.4 0"/><circle cx="8" cy="10" r="1.1" fill="currentColor" stroke="none"/></svg>
        <span class="ag-tut-batt"><i></i></span>
      </span>
    </div>
  `;
}

function buildChatListScreen(flow) {
  const isGroup = flow.id === 'group';
  const filters = ['All', 'Unread', 'Favourites', 'Groups'];
  const rows = [
    { name: 'Mum', letter: 'M', bg: 'linear-gradient(145deg,#fda4af,#fb7185)', preview: 'Reached home safely? ❤️', time: '14:18' },
    { name: 'Maya', letter: 'M', bg: FLOWS.single.avatarGrad, preview: 'bro no way you actually remembered', time: '13:52', badge: 2, target: !isGroup },
    { name: 'Weekend Crew', letter: 'W', bg: FLOWS.group.avatarGrad, preview: 'Maya: perfect, booking a table now', time: '12:34', target: isGroup },
    { name: 'Design Team', letter: 'D', bg: 'linear-gradient(145deg,#60a5fa,#6366f1)', preview: 'New mockups are up', time: 'Yesterday' },
    { name: 'Arjun', letter: 'A', bg: 'linear-gradient(145deg,#c084fc,#818cf8)', preview: 'sending notes in 5', time: 'Yesterday' },
  ];
  const el = document.createElement('div');
  el.className = 'ag-tut-scr ag-tut-wa';
  el.innerHTML = `
    <div class="ag-tut-wa-top">
      <span class="ag-tut-wa-more"><span></span><span></span><span></span></span>
      <span class="ag-tut-wa-icons">
        <span class="ag-tut-wa-cam">${SVG.camera}</span>
        <span class="ag-tut-wa-plus">+</span>
      </span>
    </div>
    <div class="ag-tut-wa-h1">Chats</div>
    <div class="ag-tut-wa-search">${SVG.search}<span>Search</span></div>
    <div class="ag-tut-wa-filters">
      ${filters.map((f) => `<span class="${f === flow.filterActive ? 'is-on' : ''}">${f}</span>`).join('')}
    </div>
    <div class="ag-tut-wa-list">
      ${rows.map((r) => `
        <div class="ag-tut-chat-row${r.target ? ' is-spot' : ''}">
          <span class="ag-tut-ava" style="background:${r.bg}">${esc(r.letter)}</span>
          <span class="ag-tut-row-mid">
            <strong>${esc(r.name)}</strong>
            <small>${esc(r.preview)}</small>
          </span>
          <span class="ag-tut-row-end">
            <em>${esc(r.time)}</em>
            ${r.badge ? `<b class="ag-tut-unread">${r.badge}</b>` : ''}
          </span>
          ${r.target ? tapLensHtml('at-row') : ''}
        </div>
      `).join('')}
    </div>
    <div class="ag-tut-wa-nav" aria-hidden="true">
      <span>${SVG.navUpdates}<small>Updates</small></span>
      <span>${SVG.navCalls}<small>Calls</small></span>
      <span>${SVG.navGroups}<small>Groups</small></span>
      <span class="is-on">${SVG.navChats}<small>Chats</small></span>
      <span>${SVG.navGear}<small>Settings</small></span>
    </div>
  `;
  return el;
}

function buildConvoScreen(flow) {
  const el = document.createElement('div');
  el.className = 'ag-tut-scr ag-tut-convo';
  el.innerHTML = `
    <div class="ag-tut-convo-hdr">
      <span class="ag-tut-convo-back">${SVG.back}</span>
      <div class="ag-tut-convo-pill" data-role="convo-pill">
        <span class="ag-tut-ava sm" style="background:${flow.avatarGrad}">${esc(flow.avatarLetter)}</span>
        <strong>${esc(flow.chatName)}</strong>
        ${tapLensHtml('at-pill')}
      </div>
      <span class="ag-tut-convo-acts">${SVG.video}${SVG.phone}</span>
    </div>
    <div class="ag-tut-convo-body">
      <span class="ag-tut-day-pill">Today</span>
      ${flow.messages.map((m) => `
        <div class="ag-tut-bub is-${m.dir}">
          ${m.sender ? `<span class="ag-tut-sender">${esc(m.sender)}</span>` : ''}
          <span>${esc(m.text)}</span>
          <small>${esc(m.time)}${m.dir === 'out' ? ` ${SVG.checks}` : ''}</small>
        </div>
      `).join('')}
    </div>
    <div class="ag-tut-convo-input" aria-hidden="true">
      <span class="ag-tut-plus-sm">+</span>
      <div class="ag-tut-inp-bar"></div>
      <span>${SVG.camera}</span>
      <span>${SVG.mic}</span>
    </div>
    <div class="ag-tut-dim" aria-hidden="true"></div>
    <div class="ag-tut-menu-drop" data-role="menu-drop" aria-hidden="true">
      <div class="ag-tut-menu-head">
        <span class="ag-tut-ava sm" style="background:${flow.avatarGrad}">${esc(flow.avatarLetter)}</span>
        <strong>${esc(flow.chatName)}</strong>
        <span class="ag-tut-menu-x">${SVG.close}</span>
      </div>
      <div class="ag-tut-menu-item">${SVG.search}<span>Search</span><em>›</em></div>
      <div class="ag-tut-menu-item is-spot">${SVG.info}<span>${esc(flow.infoLabel)}</span><em>›</em>${tapLensHtml('at-menu')}</div>
      <div class="ag-tut-menu-item">${SVG.photo}<span>Media, links and docs</span><em>›</em></div>
      <div class="ag-tut-menu-item">${SVG.doc}<span>Chat theme</span><em>›</em></div>
      <div class="ag-tut-menu-item">${SVG.lock}<span>Mute notifications</span><em>›</em></div>
    </div>
  `;
  return el;
}

function buildInfoScreen(flow) {
  const el = document.createElement('div');
  el.className = 'ag-tut-scr ag-tut-info';
  el.innerHTML = `
    <div class="ag-tut-info-hdr">
      <span class="ag-tut-info-back">${SVG.back}</span>
      <strong>${esc(flow.infoLabel)}</strong>
      <span class="ag-tut-edit">Edit</span>
    </div>
    <div class="ag-tut-info-scroll" data-role="info-scroll">
      <div class="ag-tut-info-top">
        <span class="ag-tut-ava lg" style="background:${flow.avatarGrad}">${esc(flow.avatarLetter)}</span>
        <strong>${esc(flow.chatName)}</strong>
        <small>${esc(flow.chatHandle)}</small>
        <div class="ag-tut-info-acts">
          <div>${SVG.phone}<span>Audio</span></div>
          <div>${SVG.video}<span>Video</span></div>
          <div>${SVG.search}<span>Search</span></div>
        </div>
      </div>
      <div class="ag-tut-info-group">
        <div class="ag-tut-irow">${SVG.photo}<span>Media, links and docs</span><em>${flow.mediaCount} ›</em></div>
        <div class="ag-tut-irow">${SVG.star}<span>Starred messages</span><em>›</em></div>
        <div class="ag-tut-irow">${SVG.lock}<span>Lock chat</span><em class="ag-tut-tog"></em></div>
        <div class="ag-tut-irow">${SVG.info}<span>Encryption</span><em>›</em></div>
      </div>
      <div class="ag-tut-info-group">
        <div class="ag-tut-irow">${SVG.share}<span>Share ${flow.id === 'group' ? 'group' : 'contact'}</span><em>›</em></div>
        <div class="ag-tut-irow">${SVG.star}<span>Add to Favourites</span><em>›</em></div>
        <div class="ag-tut-irow" data-role="export-row">${SVG.share}<span>Export chat</span><em>›</em>${tapLensHtml('at-export')}</div>
        <div class="ag-tut-irow is-danger"><span>Clear chat</span></div>
        <div class="ag-tut-irow is-danger"><span>${flow.id === 'group' ? 'Exit group' : `Block ${esc(flow.chatName)}`}</span></div>
      </div>
    </div>
    <div class="ag-tut-dim" aria-hidden="true"></div>
    <div class="ag-tut-callout is-warn-top" data-role="sheet-tip" aria-hidden="true">
      ${SVG.warn}<span>Make sure to pick <strong>“Without media”</strong></span>
    </div>
    <div class="ag-tut-sheet" data-role="export-sheet" aria-hidden="true">
      <div class="ag-tut-sheet-head"><strong>Export chat</strong><span class="ag-tut-menu-x">${SVG.close}</span></div>
      <div class="ag-tut-sheet-opt">${SVG.photo}<span>Attach media</span></div>
      <div class="ag-tut-sheet-opt is-spot">${SVG.doc}<span>Without media</span>${tapLensHtml('at-sheet')}</div>
    </div>
  `;
  return el;
}

function buildShareScreen(flow) {
  const el = document.createElement('div');
  el.className = 'ag-tut-scr ag-tut-share-bg';
  el.innerHTML = `
    <div class="ag-tut-share-under" aria-hidden="true">
      <div class="ag-tut-info-hdr"><span class="ag-tut-info-back">${SVG.back}</span><strong>${esc(flow.infoLabel)}</strong><span class="ag-tut-edit">Edit</span></div>
      <div class="ag-tut-info-group" style="margin:8px 10px;">
        <div class="ag-tut-irow">${SVG.star}<span>Add to Favourites</span><em>›</em></div>
        <div class="ag-tut-irow">${SVG.share}<span>Export chat</span><em>›</em></div>
        <div class="ag-tut-irow is-danger"><span>Clear chat</span></div>
      </div>
    </div>
    <div class="ag-tut-dim" aria-hidden="true"></div>
    <div class="ag-tut-sheet ag-tut-share is-shown">
      <div class="ag-tut-sheet-grab" aria-hidden="true"></div>
      <div class="ag-tut-share-head">
        <span class="ag-tut-zip-badge">ZIP</span>
        <span class="ag-tut-share-meta">
          <strong>${esc(flow.fileName)}</strong>
          <small>${esc(flow.fileSize)}</small>
        </span>
        <span class="ag-tut-menu-x">${SVG.close}</span>
      </div>
      <div class="ag-tut-share-people">
        <div><span class="ag-tut-ava sm" style="background:linear-gradient(145deg,#fda4af,#fb7185)">M</span><small>Mum</small></div>
        <div><span class="ag-tut-ava sm" style="background:linear-gradient(145deg,#c084fc,#818cf8)">A</span><small>Arjun</small></div>
        <div><span class="ag-tut-ava sm" style="background:linear-gradient(145deg,#34d399,#10b981)">R</span><small>Riya</small></div>
        <div><span class="ag-tut-ava sm" style="background:linear-gradient(145deg,#60a5fa,#6366f1)">D</span><small>Design</small></div>
      </div>
      <div class="ag-tut-share-apps">
        <div><span class="ag-tut-app-ic is-airdrop">${SVG.airdrop}</span><small>AirDrop</small></div>
        <div><span class="ag-tut-app-ic is-msg">${SVG.msgBubble}</span><small>Messages</small></div>
        <div><span class="ag-tut-app-ic is-mail">${SVG.mail}</span><small>Mail</small></div>
        <div><span class="ag-tut-app-ic is-wa">${SVG.msgBubble}</span><small>WhatsApp</small></div>
      </div>
      <div class="ag-tut-share-actions">
        <div class="ag-tut-act-tile"><span class="ag-tut-tile-ic">${SVG.copy}</span><small>Copy</small></div>
        <div class="ag-tut-act-tile is-spot"><span class="ag-tut-tile-ic is-files">${SVG.folder}</span><small>Save to Files</small>${tapLensHtml('at-files')}</div>
        <div class="ag-tut-act-tile"><span class="ag-tut-tile-ic">${SVG.note}</span><small>Quick Note</small></div>
        <div class="ag-tut-act-tile"><span class="ag-tut-tile-ic">${SVG.more}</span><small>More</small></div>
      </div>
    </div>
  `;
  return el;
}

function buildFilesMarkup(flow, { picker = false } = {}) {
  const placeholders = Array.from({ length: picker ? 8 : 9 }, () => '<div class="ag-tut-file-ghost"><i></i><span></span></div>').join('');
  return `
    <div class="ag-tut-files-hdr">
      <span class="ag-tut-files-back">${SVG.back}</span>
      <strong>Downloads</strong>
      ${picker
        ? `<span class="ag-tut-files-cancel">Cancel</span>`
        : `<span class="ag-tut-save-btn is-spot">Save${tapLensHtml('at-save')}</span>`}
    </div>
    ${picker ? '' : `
      <div class="ag-tut-callout is-files-tip">
        ${SVG.warn}<span>Remember this folder — you’ll pick this ZIP next</span>
      </div>
    `}
    <div class="ag-tut-wa-search">${SVG.search}<span>Search</span></div>
    <div class="ag-tut-file-grid">
      ${picker ? `
        <div class="ag-tut-file-real is-spot">
          <span class="ag-tut-file-zip">${SVG.zip}<b>ZIP</b></span>
          <strong>${esc(flow.fileName)}</strong>
          <small>Just saved</small>
          ${tapLensHtml('at-zip')}
        </div>
      ` : ''}
      ${placeholders}
    </div>
    ${picker ? '' : `
      <div class="ag-tut-save-as">
        <span class="ag-tut-file-zip sm">ZIP</span>
        <span><small>Save as</small><strong>${esc(flow.fileName)}.zip</strong></span>
      </div>
    `}
  `;
}

function buildFilesScreen(flow) {
  const el = document.createElement('div');
  el.className = 'ag-tut-scr ag-tut-files is-spot-on';
  el.innerHTML = buildFilesMarkup(flow, { picker: false });
  return el;
}

function buildAfterglowScreen(flow) {
  const el = document.createElement('div');
  el.className = 'ag-tut-scr ag-tut-ag';
  el.innerHTML = `
    <div class="ag-tut-ag-top">
      <span class="ag-tut-ag-logo">${SVG.pulse}</span>
      <strong>Afterglow</strong>
    </div>
    <h4 class="ag-tut-ag-h">Drop your WhatsApp chat</h4>
    <div class="ag-tut-ag-card" data-role="ag-card">
      <div class="ag-tut-ag-liquid" aria-hidden="true">
        <svg class="ag-tut-wave-svg" viewBox="0 0 600 40" preserveAspectRatio="none"><path d="M0,20 C75,0 150,40 225,20 C300,0 375,40 450,20 C525,0 570,35 600,20 L600,40 L0,40 Z"/></svg>
        <div class="ag-tut-ag-sparks"><i></i><i></i><i></i><i></i></div>
      </div>
      <div class="ag-tut-ag-card-body" data-role="ag-body-choose">
        <span class="ag-tut-ag-upic">${SVG.upload}</span>
        <strong>Choose a file</strong>
        <small>ZIP or TXT export</small>
      </div>
      <div class="ag-tut-ag-card-body is-result" data-role="ag-body-done">
        <span class="ag-tut-ag-count" id="ag-tut-count">0</span>
        <span class="ag-tut-ag-clbl">messages found</span>
        <span class="ag-tut-ag-pill">Ready to read ✓</span>
      </div>
      ${tapLensHtml('at-choose')}
    </div>
    <div class="ag-tut-ag-url">omegaumbra.github.io/afterglow</div>
    <div class="ag-tut-picker-overlay" data-role="picker-overlay">
      <div class="ag-tut-scr ag-tut-files is-picker">${buildFilesMarkup(flow, { picker: true })}</div>
    </div>
  `;
  return el;
}

function buildScreenElement(flow, group) {
  if (group === 'list') return buildChatListScreen(flow);
  if (group === 'convo') return buildConvoScreen(flow);
  if (group === 'info') return buildInfoScreen(flow);
  if (group === 'share') return buildShareScreen(flow);
  if (group === 'files') return buildFilesScreen(flow);
  return buildAfterglowScreen(flow);
}

function startCountAnimation(el, target) {
  if (!el) return;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (reduced) { el.textContent = target.toLocaleString(); return; }
  el.textContent = '0';
  const start = performance.now() + 420;
  const dur = 1500;
  const tick = (now) => {
    if (!rootEl || !document.body.contains(el)) return;
    if (now < start) { countRaf = requestAnimationFrame(tick); return; }
    const p = Math.min(1, (now - start) / dur);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = Math.round(target * eased).toLocaleString();
    if (p < 1) countRaf = requestAnimationFrame(tick);
  };
  countRaf = requestAnimationFrame(tick);
}

function scheduleAutoAdvance() {
  clearTimeout(stepTimer);
  if (state.mode !== 'player' || state.paused) return;
  const flow = FLOWS[state.flowId];
  const cur = flow.steps[state.step];
  if (!cur || state.step >= flow.steps.length - 1) return;
  stepTimer = setTimeout(() => {
    if (state.mode !== 'player' || state.paused) return;
    goToStep(state.step + 1);
  }, cur.ms);
}

function applyStepState(screenEl, flow, step, prevStep) {
  // Intra-screen visual state switches (NO DOM tear-down, NO flash!)
  screenEl.dataset.step = String(step);

  if (step === 0) {
    screenEl.classList.remove('is-spot-on');
    void screenEl.offsetWidth;
    addSubTimer(() => screenEl.classList.add('is-spot-on'), 180);
  }

  if (step === 1 || step === 2) {
    const isMenu = step === 2;
    screenEl.classList.toggle('is-menu-open', isMenu);
    screenEl.classList.remove('is-spot-on');
    if (isMenu) {
      addSubTimer(() => screenEl.classList.add('is-spot-on'), 160);
    } else {
      addSubTimer(() => screenEl.classList.add('is-spot-on'), 200);
    }
  }

  if (step === 3 || step === 4) {
    const scroller = screenEl.querySelector('[data-role="info-scroll"]');
    const isSheet = step === 4;
    screenEl.classList.toggle('is-sheet-open', isSheet);
    screenEl.classList.remove('is-spot-on');
    if (isSheet) {
      scroller?.classList.add('is-scrolled');
      addSubTimer(() => screenEl.classList.add('is-spot-on'), 190);
    } else {
      if (prevStep === 4) {
        // Stepping back from sheet: keep scrolled right at Export chat!
        scroller?.classList.add('is-scrolled');
        addSubTimer(() => screenEl.classList.add('is-spot-on'), 140);
      } else {
        scroller?.classList.remove('is-scrolled');
        addSubTimer(() => scroller?.classList.add('is-scrolled'), 280);
        addSubTimer(() => screenEl.classList.add('is-spot-on'), 1120);
      }
    }
  }

  if (step === 5 || step === 6) {
    screenEl.classList.remove('is-spot-on');
    addSubTimer(() => screenEl.classList.add('is-spot-on'), 220);
  }

  if (step === 7 || step === 8) {
    const picker = screenEl.querySelector('[data-role="picker-overlay"]');
    const card = screenEl.querySelector('[data-role="ag-card"]');
    const isFinal = step === 8;
    screenEl.classList.toggle('is-final', isFinal);
    if (isFinal) {
      picker?.classList.remove('is-open');
      card?.classList.remove('is-filling');
      void card?.offsetWidth;
      card?.classList.add('is-filling');
      startCountAnimation(screenEl.querySelector('#ag-tut-count'), flow.msgCount);
    } else {
      card?.classList.remove('is-filling');
      picker?.classList.remove('is-open');
      screenEl.classList.remove('is-spot-on');
      addSubTimer(() => screenEl.classList.add('is-spot-on'), 180);
      addSubTimer(() => {
        screenEl.classList.remove('is-spot-on');
        picker?.classList.add('is-open');
        addSubTimer(() => picker?.classList.add('is-pick-spot'), 240);
      }, 1250);
    }
  }
}

function updatePlayerChrome(flow) {
  if (!playerRefs) return;
  const total = flow.steps.length;
  const isLast = state.step >= total - 1;
  playerRefs.topPill.textContent = `${flow.label} · Step ${state.step + 1} of ${total}`;

  // Smooth caption crossfade
  const nextLabel = flow.steps[state.step]?.label || '';
  if (playerRefs.caption.textContent !== nextLabel) {
    playerRefs.caption.classList.add('is-swap');
    addSubTimer(() => {
      if (!playerRefs) return;
      playerRefs.caption.textContent = nextLabel;
      playerRefs.caption.classList.remove('is-swap');
    }, 110);
  }

  // Update 9 progress segments WITHOUT rebuilding them (zero flicker!)
  playerRefs.segs.forEach((seg, i) => {
    const bar = seg.querySelector('i');
    const isDone = i < state.step || (isLast && i === state.step);
    const isAct = i === state.step && !isLast;
    seg.classList.toggle('is-done', isDone);
    seg.classList.toggle('is-paused', state.paused && isAct);
    if (isAct) {
      seg.classList.remove('is-active');
      void bar?.offsetWidth;
      seg.classList.add('is-active');
    } else {
      seg.classList.remove('is-active');
    }
  });

  // Update prev/center/next buttons smoothly
  playerRefs.prevBtn.disabled = state.step === 0;
  if (isLast) {
    playerRefs.toggleBtn.classList.add('is-hidden');
    playerRefs.uploadBtn.classList.remove('is-hidden');
    playerRefs.nextBtn.innerHTML = SVG.replay;
    playerRefs.nextBtn.setAttribute('aria-label', 'Replay tutorial');
    playerRefs.nextBtn.dataset.mode = 'replay';
  } else {
    playerRefs.uploadBtn.classList.add('is-hidden');
    playerRefs.toggleBtn.classList.remove('is-hidden');
    playerRefs.toggleBtn.innerHTML = state.paused ? SVG.play : SVG.pause;
    playerRefs.toggleBtn.setAttribute('aria-label', state.paused ? 'Play' : 'Pause');
    playerRefs.nextBtn.innerHTML = SVG.next;
    playerRefs.nextBtn.setAttribute('aria-label', 'Next step');
    playerRefs.nextBtn.dataset.mode = 'next';
  }
}

function mountPlayerShell() {
  const flow = FLOWS[state.flowId];
  rootEl.innerHTML = `
    <div class="ag-tut-backdrop is-player" data-tut-close="1"></div>
    <div class="ag-tut-player" role="dialog" aria-modal="true" aria-label="${esc(flow.label)} export tutorial">
      <div class="ag-tut-top">
        <button type="button" class="ag-tut-circ" data-tut-menu="1" aria-label="Back to tutorial menu">${SVG.back}</button>
        <div class="ag-tut-top-pill" data-ref="topPill"></div>
        <button type="button" class="ag-tut-circ" data-tut-close="1" aria-label="Close tutorial">${SVG.close}</button>
      </div>

      <div class="ag-tut-stage">
        <div class="ag-tut-phone" data-ref="phone">
          ${renderStatusBar()}
          <div class="ag-tut-screen" data-ref="screenHost"></div>
          <span class="ag-tut-home-bar" aria-hidden="true"></span>
        </div>
        <p class="ag-tut-caption" data-ref="caption" aria-live="polite"></p>
      </div>

      <div class="ag-tut-bottom">
        <div class="ag-tut-segs" role="tablist" aria-label="Tutorial steps">
          ${flow.steps.map((s, i) => `
            <button type="button" class="ag-tut-seg" data-tut-step="${i}" aria-label="Step ${i + 1}: ${esc(s.label)}">
              <i style="--seg-ms:${s.ms}ms"></i>
            </button>
          `).join('')}
        </div>
        <div class="ag-tut-ctrls">
          <button type="button" class="ag-tut-circ" data-ref="prevBtn" aria-label="Previous step">${SVG.back}</button>
          <button type="button" class="ag-tut-circ is-accent" data-ref="toggleBtn" aria-label="Pause">${SVG.pause}</button>
          <button type="button" class="ag-tut-main-btn is-upload is-hidden" data-ref="uploadBtn">${SVG.upload}<span>Upload my file</span></button>
          <button type="button" class="ag-tut-circ" data-ref="nextBtn" data-mode="next" aria-label="Next step">${SVG.next}</button>
        </div>
      </div>
    </div>
  `;

  playerRefs = {
    topPill: rootEl.querySelector('[data-ref="topPill"]'),
    phone: rootEl.querySelector('[data-ref="phone"]'),
    screenHost: rootEl.querySelector('[data-ref="screenHost"]'),
    caption: rootEl.querySelector('[data-ref="caption"]'),
    segs: [...rootEl.querySelectorAll('.ag-tut-seg')],
    prevBtn: rootEl.querySelector('[data-ref="prevBtn"]'),
    toggleBtn: rootEl.querySelector('[data-ref="toggleBtn"]'),
    uploadBtn: rootEl.querySelector('[data-ref="uploadBtn"]'),
    nextBtn: rootEl.querySelector('[data-ref="nextBtn"]'),
  };
  activeScreenEl = null;
  activeGroup = null;

  rootEl.querySelectorAll('[data-tut-close]').forEach((el) => el.addEventListener('click', closeExportTutorial));
  rootEl.querySelector('[data-tut-menu]')?.addEventListener('click', () => {
    clearTimers();
    state.mode = 'menu';
    state.paused = false;
    playerRefs = null;
    activeScreenEl = null;
    activeGroup = null;
    renderMenu();
  });
  playerRefs.prevBtn.addEventListener('click', () => goToStep(state.step - 1));
  playerRefs.nextBtn.addEventListener('click', () => {
    if (playerRefs.nextBtn.dataset.mode === 'replay') {
      state.paused = false;
      goToStep(0);
    } else {
      goToStep(state.step + 1);
    }
  });
  playerRefs.toggleBtn.addEventListener('click', togglePause);
  playerRefs.uploadBtn.addEventListener('click', () => {
    const cb = state.onUploadClick;
    closeExportTutorial();
    if (typeof cb === 'function') cb();
  });
  playerRefs.segs.forEach((seg) => {
    seg.addEventListener('click', () => {
      const idx = Number(seg.dataset.tutStep);
      if (Number.isFinite(idx)) goToStep(idx);
    });
  });

  // Natural swipe navigation inside the phone mockup
  let touchX = null;
  playerRefs.phone.addEventListener('pointerdown', (e) => { touchX = e.clientX; });
  playerRefs.phone.addEventListener('pointercancel', () => { touchX = null; });
  playerRefs.phone.addEventListener('pointerup', (e) => {
    if (touchX == null) return;
    const dx = e.clientX - touchX;
    touchX = null;
    if (Math.abs(dx) < 42) return;
    if (dx < 0) goToStep(state.step + 1);
    else goToStep(state.step - 1);
  });
}

function togglePause() {
  if (!playerRefs || state.mode !== 'player') return;
  state.paused = !state.paused;
  playerRefs.segs[state.step]?.classList.toggle('is-paused', state.paused);
  playerRefs.toggleBtn.innerHTML = state.paused ? SVG.play : SVG.pause;
  playerRefs.toggleBtn.setAttribute('aria-label', state.paused ? 'Play' : 'Pause');
  if (state.paused) clearTimeout(stepTimer);
  else scheduleAutoAdvance();
}

function goToStep(nextIdx) {
  const flow = FLOWS[state.flowId];
  const clamped = Math.max(0, Math.min(flow.steps.length - 1, nextIdx));
  const prevStep = state.step;
  const dir = clamped >= prevStep ? 1 : -1;
  state.step = clamped;
  clearTimers();

  if (!playerRefs || !rootEl?.querySelector('.ag-tut-player')) {
    mountPlayerShell();
  }

  const nextGroup = screenGroupOf(clamped);
  const host = playerRefs.screenHost;

  if (nextGroup !== activeGroup || !activeScreenEl) {
    host.querySelectorAll('.ag-tut-scr.is-leaving').forEach((stale) => stale.remove());
    const oldEl = activeScreenEl;
    const nextEl = buildScreenElement(flow, nextGroup);
    host.appendChild(nextEl);
    if (oldEl) {
      nextEl.classList.add(dir >= 0 ? 'anim-in-fwd' : 'anim-in-back');
      oldEl.classList.add('is-leaving', dir >= 0 ? 'anim-out-fwd' : 'anim-out-back');
      addSubTimer(() => { if (oldEl !== activeScreenEl) oldEl.remove(); }, 420);
      addSubTimer(() => nextEl.classList.remove('anim-in-fwd', 'anim-in-back'), 420);
    }
    activeScreenEl = nextEl;
    activeGroup = nextGroup;
  }

  applyStepState(activeScreenEl, flow, clamped, prevStep);
  updatePlayerChrome(flow);
  scheduleAutoAdvance();
}

function renderMenu() {
  if (!rootEl) return;
  rootEl.innerHTML = `
    <div class="ag-tut-backdrop" data-tut-close="1"></div>
    <div class="ag-tut-menu-card" role="dialog" aria-modal="true" aria-labelledby="ag-tut-menu-title">
      <button type="button" class="ag-tut-x" data-tut-close="1" aria-label="Close tutorial">${SVG.close}</button>
      <span class="ag-tut-kicker">Interactive WhatsApp Guide</span>
      <h2 class="ag-tut-menu-title" id="ag-tut-menu-title">Not sure how to export?</h2>
      <p class="ag-tut-menu-sub">Pick your chat type — watch every tap inside a live walkthrough.</p>
      <div class="ag-tut-menu-list">
        ${Object.values(FLOWS).map((f) => `
          <button type="button" class="ag-tut-flow-btn" data-tut-flow="${f.id}">
            <span class="ag-tut-flow-ic is-${f.id}" aria-hidden="true">${f.id === 'single' ? SVG.person : SVG.group}</span>
            <span class="ag-tut-flow-copy">
              <strong>${esc(f.label)}</strong>
              <small>${esc(f.sub)}</small>
            </span>
            <span class="ag-tut-flow-play" aria-hidden="true">${SVG.play}</span>
          </button>
        `).join('')}
      </div>
      <div class="ag-tut-menu-foot">
        <span>On Android: open the chat → tap <strong>⋮</strong> → <strong>More</strong> → <strong>Export chat</strong> → <strong>Without media</strong>.</span>
        <span style="display:block;margin-top:6px;opacity:.68;font-size:11px">Unofficial illustrative walkthrough — not affiliated with WhatsApp/Meta or Apple.</span>
      </div>
    </div>
  `;
  rootEl.querySelectorAll('[data-tut-close]').forEach((el) => el.addEventListener('click', closeExportTutorial));
  rootEl.querySelectorAll('[data-tut-flow]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.flowId = FLOWS[btn.dataset.tutFlow] ? btn.dataset.tutFlow : 'single';
      state.mode = 'player';
      state.paused = false;
      state.step = 0;
      mountPlayerShell();
      goToStep(0);
    });
  });
}

function onKeyDown(e) {
  if (!rootEl) return;
  if (e.key === 'Escape') { e.preventDefault(); closeExportTutorial(); return; }
  if (state.mode !== 'player') return;
  if (e.key === 'ArrowRight') { e.preventDefault(); goToStep(state.step + 1); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); goToStep(state.step - 1); }
  else if (e.key === ' ') { e.preventDefault(); togglePause(); }
}

export function closeExportTutorial() {
  clearTimers();
  document.removeEventListener('keydown', onKeyDown);
  if (rootEl) {
    rootEl.remove();
    rootEl = null;
  }
  playerRefs = null;
  activeScreenEl = null;
  activeGroup = null;
  document.body.style.overflow = prevOverflow;
}

export function openWhatsAppTutorial({ flow = null, onUploadClick = null } = {}) {
  closeExportTutorial();
  prevOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  state.onUploadClick = onUploadClick;
  rootEl = document.createElement('div');
  rootEl.className = 'ag-tut-root';
  document.body.appendChild(rootEl);
  document.addEventListener('keydown', onKeyDown);

  if (flow && FLOWS[flow]) {
    state.flowId = flow;
    state.mode = 'player';
    state.paused = false;
    state.step = 0;
    mountPlayerShell();
    goToStep(0);
  } else {
    state.mode = 'menu';
    state.paused = false;
    state.step = 0;
    renderMenu();
  }
}
