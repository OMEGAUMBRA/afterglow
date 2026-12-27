// Afterglow Interactive WhatsApp Export Tutorial
// Native HTML/CSS/JS animated phone walkthrough — zero external videos, zero dependencies,
// strict CSP-clean, theme-aware, supports 1:1 chats & group chats.

const FLOWS = {
  single: {
    id: 'single',
    label: 'Chat with one person',
    sub: 'DM with a friend, partner, or family member',
    chatName: 'Maya',
    chatHandle: '+91 98765 01428',
    avatarLetter: 'M',
    avatarGrad: 'linear-gradient(135deg, #ff7eb3 0%, #ff758c 55%, #ffb199 100%)',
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
      { ms: 2600, label: 'Open WhatsApp and tap the chat you want to export' },
      { ms: 2600, label: 'Tap the person’s name at the top of the chat' },
      { ms: 2500, label: 'Tap “Contact info” from the menu' },
      { ms: 3400, label: 'Scroll down and tap “Export chat”' },
      { ms: 3000, label: 'Pick “Without media” so it stays small and fast' },
      { ms: 2700, label: 'In the Share sheet, tap “Save to Files”' },
      { ms: 3200, label: 'Tap “Save” — remember which folder you picked' },
      { ms: 3400, label: 'Open Afterglow, tap “Choose a file”, and pick the ZIP' },
      { ms: 3400, label: 'Done — Afterglow reads every message privately' },
    ],
  },
  group: {
    id: 'group',
    label: 'Group chat',
    sub: 'Friends, family, hostel, or college group',
    chatName: 'Weekend Crew',
    chatHandle: 'Group · 6 members',
    avatarLetter: 'W',
    avatarGrad: 'linear-gradient(135deg, #22c1c3 0%, #3b82f6 100%)',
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
      { ms: 2600, label: 'Open WhatsApp and tap your group chat' },
      { ms: 2600, label: 'Tap the group name at the top of the screen' },
      { ms: 2500, label: 'Tap “Group info” from the menu' },
      { ms: 3400, label: 'Scroll down and tap “Export chat”' },
      { ms: 3000, label: 'Pick “Without media” for a quick, tiny export' },
      { ms: 2700, label: 'In the Share sheet, tap “Save to Files”' },
      { ms: 3200, label: 'Tap “Save” — remember which folder you picked' },
      { ms: 3400, label: 'Open Afterglow, tap “Choose a file”, and pick the ZIP' },
      { ms: 3400, label: 'Done — Afterglow builds your group story' },
    ],
  },
};

const SVG = {
  close: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6 6 18"/><path d="M6 6l12 12"/></svg>',
  back: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  next: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>',
  play: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>',
  pause: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4.5" height="14" rx="1.4"/><rect x="13.5" y="5" width="4.5" height="14" rx="1.4"/></svg>',
  replay: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
  person: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>',
  group: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="3.5"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a3.5 3.5 0 0 1 0 6.75"/></svg>',
  info: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 16v-4"/><circle cx="12" cy="8.2" r=".6" fill="currentColor"/></svg>',
  search: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg>',
  warn: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="m10.3 3.9-8.5 14.2A2 2 0 0 0 3.5 21h17a2 2 0 0 0 1.7-2.9L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4"/><circle cx="12" cy="17" r=".5" fill="currentColor"/></svg>',
  folder: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
  doc: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/></svg>',
  photo: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-6 6"/></svg>',
  zip: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M10 12h1"/><path d="M10 15h1"/><path d="M10 18h1"/></svg>',
  pulse: '<svg viewBox="0 0 32 32" fill="none" width="16" height="16" aria-hidden="true"><path d="M3.5 17.5H8.2L11.2 11.2L14.4 23.2L18.4 8.8L22 20.8L24.5 17.5H28.5" stroke="currentColor" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="18.4" cy="8.8" r="2.2" fill="#fff"/></svg>',
  checks: '<svg width="13" height="9" viewBox="0 0 18 12" fill="none" aria-hidden="true"><path d="M1 6.5 4.2 9.7 10.6 2.3M7.2 6.5l3.2 3.2L16.8 2.3" stroke="#34b7f1" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  video: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="13" height="12" rx="2.5"/><path d="m16 10 5-3v10l-5-3z"/></svg>',
  phone: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3.1-8.6A2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6.2 6.2l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z"/></svg>',
  camera: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>',
  upload: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/></svg>',
};

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let rootEl = null;
let state = {
  mode: 'menu', // 'menu' | 'player'
  flowId: 'single',
  step: 0,
  paused: false,
  onUploadClick: null,
};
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

function tapRingHtml(extraCls = '') {
  return `<span class="ag-tut-tap ${extraCls}" aria-hidden="true"><i></i><b></b></span>`;
}

function renderStatusBar() {
  return `
    <div class="ag-tut-status" aria-hidden="true">
      <span class="ag-tut-time">10:24</span>
      <span class="ag-tut-island"></span>
      <span class="ag-tut-sys">
        <svg width="14" height="10" viewBox="0 0 16 11" fill="currentColor"><rect x="0" y="7" width="2.6" height="4" rx=".8"/><rect x="4" y="5" width="2.6" height="6" rx=".8"/><rect x="8" y="2.5" width="2.6" height="8.5" rx=".8"/><rect x="12" y="0" width="2.6" height="11" rx=".8"/></svg>
        <svg width="13" height="10" viewBox="0 0 16 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M1.5 4.2a9.8 9.8 0 0 1 13 0"/><path d="M4.3 7a6 6 0 0 1 7.4 0"/><circle cx="8" cy="10" r="1" fill="currentColor" stroke="none"/></svg>
        <span class="ag-tut-batt"><i></i></span>
      </span>
    </div>
  `;
}

function renderChatListScreen(flow) {
  const isGroup = flow.id === 'group';
  const filters = ['All', 'Unread', 'Favourites', 'Groups'];
  const rows = [
    { name: 'Mum', letter: 'M', bg: 'linear-gradient(135deg,#fda4af,#fb7185)', preview: 'Reached home safely? ❤️', time: '14:18' },
    { name: 'Maya', letter: 'M', bg: FLOWS.single.avatarGrad, preview: 'bro no way you actually remembered', time: '13:52', badge: 2, target: !isGroup },
    { name: 'Weekend Crew', letter: 'W', bg: FLOWS.group.avatarGrad, preview: 'Maya: perfect, booking a table now', time: '12:34', target: isGroup },
    { name: 'Design Team', letter: 'D', bg: 'linear-gradient(135deg,#60a5fa,#6366f1)', preview: 'New mockups are up', time: 'Yesterday' },
    { name: 'Arjun', letter: 'A', bg: 'linear-gradient(135deg,#c084fc,#818cf8)', preview: 'sending notes in 5', time: 'Yesterday' },
  ];
  return `
    <div class="ag-tut-scr ag-tut-wa is-dimmed">
      <div class="ag-tut-wa-top">
        <span class="ag-tut-wa-more">···</span>
        <span class="ag-tut-wa-icons">
          <span>${SVG.camera}</span>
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
            ${r.target ? tapRingHtml('at-row') : ''}
          </div>
        `).join('')}
      </div>
      <div class="ag-tut-wa-nav" aria-hidden="true">
        <span>Updates</span><span>Calls</span><span>Groups</span><span class="is-on">Chats</span><span>Settings</span>
      </div>
    </div>
  `;
}

function renderInsideChatScreen(flow, step) {
  const showMenu = step === 2;
  const spotHeader = step === 1;
  return `
    <div class="ag-tut-scr ag-tut-convo is-dimmed">
      <div class="ag-tut-convo-hdr">
        <span class="ag-tut-convo-back">${SVG.back}</span>
        <div class="ag-tut-convo-pill${spotHeader ? ' is-spot' : ''}">
          <span class="ag-tut-ava sm" style="background:${flow.avatarGrad}">${esc(flow.avatarLetter)}</span>
          <strong>${esc(flow.chatName)}</strong>
          ${spotHeader ? tapRingHtml('at-pill') : ''}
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
        <span>+</span><div class="ag-tut-inp-bar"></div><span>${SVG.camera}</span>
      </div>
      ${showMenu ? `
        <div class="ag-tut-menu-drop">
          <div class="ag-tut-menu-head">
            <span class="ag-tut-ava sm" style="background:${flow.avatarGrad}">${esc(flow.avatarLetter)}</span>
            <strong>${esc(flow.chatName)}</strong>
            <span class="ag-tut-menu-x">${SVG.close}</span>
          </div>
          <div class="ag-tut-menu-item">${SVG.search}<span>Search</span><em>›</em></div>
          <div class="ag-tut-menu-item is-spot">${SVG.info}<span>${esc(flow.infoLabel)}</span><em>›</em>${tapRingHtml('at-menu')}</div>
          <div class="ag-tut-menu-item">${SVG.photo}<span>Media, links and docs</span><em>›</em></div>
          <div class="ag-tut-menu-item">${SVG.doc}<span>Chat theme</span><em>›</em></div>
          <div class="ag-tut-menu-item"><span>Mute notifications</span><em>›</em></div>
        </div>
      ` : ''}
    </div>
  `;
}

function renderInfoScreen(flow, step) {
  const isSheet = step === 4;
  return `
    <div class="ag-tut-scr ag-tut-info is-dimmed${step === 3 ? ' is-scrolling' : ''}">
      <div class="ag-tut-info-hdr">
        <span>${SVG.back}</span>
        <span>${esc(flow.infoLabel)}</span>
        <span class="ag-tut-edit">Edit</span>
      </div>
      <div class="ag-tut-info-scroll${isSheet ? ' is-scrolled' : ''}">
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
          <div class="ag-tut-irow"><span>Media, links and docs</span><em>${flow.mediaCount} ›</em></div>
          <div class="ag-tut-irow"><span>Starred messages</span><em>›</em></div>
          <div class="ag-tut-irow"><span>Disappearing messages</span><em>Off ›</em></div>
          <div class="ag-tut-irow"><span>Encryption</span><em>›</em></div>
          <div class="ag-tut-irow"><span>Lock chat</span><em class="ag-tut-tog"></em></div>
        </div>
        <div class="ag-tut-info-group">
          <div class="ag-tut-irow"><span>Share ${flow.id === 'group' ? 'group' : 'contact'}</span><em>›</em></div>
          <div class="ag-tut-irow"><span>Add to Favourites</span><em>›</em></div>
          <div class="ag-tut-irow${step === 3 ? ' is-spot is-spot-delayed' : ''}"><span>Export chat</span><em>›</em>${step === 3 ? tapRingHtml('at-export') : ''}</div>
          <div class="ag-tut-irow is-danger"><span>Clear chat</span></div>
          <div class="ag-tut-irow is-danger"><span>${flow.id === 'group' ? 'Exit group' : `Block ${esc(flow.chatName)}`}</span></div>
        </div>
      </div>
      ${isSheet ? `
        <div class="ag-tut-callout is-warn-top">
          ${SVG.warn}<span>Pick <strong>“Without media”</strong> so your export stays tiny and fast</span>
        </div>
        <div class="ag-tut-sheet">
          <div class="ag-tut-sheet-head"><strong>Export chat</strong><span>${SVG.close}</span></div>
          <div class="ag-tut-sheet-opt">${SVG.photo}<span>Attach media</span></div>
          <div class="ag-tut-sheet-opt is-spot">${SVG.doc}<span>Without media</span>${tapRingHtml('at-sheet')}</div>
        </div>
      ` : ''}
    </div>
  `;
}

function renderShareSheet(flow) {
  return `
    <div class="ag-tut-scr ag-tut-share-bg is-dimmed">
      <div class="ag-tut-sheet ag-tut-share">
        <div class="ag-tut-share-head">
          <span class="ag-tut-zip-badge">ZIP</span>
          <span class="ag-tut-share-meta">
            <strong>${esc(flow.fileName)}</strong>
            <small>${esc(flow.fileSize)}</small>
          </span>
          <span class="ag-tut-menu-x">${SVG.close}</span>
        </div>
        <div class="ag-tut-share-people">
          <div><span class="ag-tut-ava sm" style="background:linear-gradient(135deg,#fda4af,#fb7185)">M</span><small>Mum</small></div>
          <div><span class="ag-tut-ava sm" style="background:linear-gradient(135deg,#c084fc,#818cf8)">A</span><small>Arjun</small></div>
          <div><span class="ag-tut-ava sm" style="background:linear-gradient(135deg,#34d399,#10b981)">R</span><small>Riya</small></div>
          <div><span class="ag-tut-ava sm" style="background:linear-gradient(135deg,#60a5fa,#6366f1)">D</span><small>Design</small></div>
        </div>
        <div class="ag-tut-share-actions">
          <div class="ag-tut-act-tile"><span class="ag-tut-tile-ic">${SVG.doc}</span><small>Copy</small></div>
          <div class="ag-tut-act-tile is-spot"><span class="ag-tut-tile-ic is-files">${SVG.folder}</span><small>Save to Files</small>${tapRingHtml('at-files')}</div>
          <div class="ag-tut-act-tile"><span class="ag-tut-tile-ic">${SVG.photo}</span><small>Notes</small></div>
          <div class="ag-tut-act-tile"><span class="ag-tut-tile-ic">···</span><small>More</small></div>
        </div>
      </div>
    </div>
  `;
}

function renderFilesScreen(flow, { picker = false } = {}) {
  const placeholders = Array.from({ length: 8 }, () => '<div class="ag-tut-file-ghost"><i></i><span></span></div>').join('');
  return `
    <div class="ag-tut-scr ag-tut-files${picker ? ' is-picker' : ' is-dimmed'}">
      <div class="ag-tut-files-hdr">
        <span class="ag-tut-files-back">${SVG.back}</span>
        <strong>Downloads</strong>
        ${picker
          ? `<span class="ag-tut-files-cancel">Cancel</span>`
          : `<span class="ag-tut-save-btn is-spot">Save${tapRingHtml('at-save')}</span>`}
      </div>
      ${picker ? '' : `
        <div class="ag-tut-callout is-files-tip">
          ${SVG.warn}<span>Remember this folder — you’ll pick this ZIP in a moment</span>
        </div>
      `}
      <div class="ag-tut-wa-search">${SVG.search}<span>Search</span></div>
      <div class="ag-tut-file-grid">
        ${picker ? `
          <div class="ag-tut-file-real is-spot">
            <span class="ag-tut-file-zip">${SVG.zip}<b>ZIP</b></span>
            <strong>${esc(flow.fileName)}</strong>
            <small>Just saved</small>
            ${tapRingHtml('at-zip')}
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
    </div>
  `;
}

function renderAfterglowUploadScreen(flow, step) {
  const isFinal = step === 8;
  return `
    <div class="ag-tut-scr ag-tut-ag${isFinal ? ' is-final' : ''}">
      <div class="ag-tut-ag-top">
        <span class="ag-tut-ag-logo">${SVG.pulse}</span>
        <strong>Afterglow</strong>
      </div>
      <h4 class="ag-tut-ag-h">Drop your WhatsApp chat</h4>
      <div class="ag-tut-ag-card${isFinal ? ' is-filling' : ' is-spot'}">
        <div class="ag-tut-ag-liquid" aria-hidden="true">
          <div class="ag-tut-ag-wave"></div>
        </div>
        <div class="ag-tut-ag-card-body">
          ${isFinal ? `
            <span class="ag-tut-ag-count" id="ag-tut-count">0</span>
            <span class="ag-tut-ag-clbl">messages found</span>
            <span class="ag-tut-ag-pill">Ready to read ✓</span>
          ` : `
            <span class="ag-tut-ag-upic">${SVG.upload}</span>
            <strong>Choose a file</strong>
            <small>ZIP or TXT export</small>
          `}
        </div>
        ${isFinal ? '' : tapRingHtml('at-choose')}
      </div>
      <div class="ag-tut-ag-url">omegaumbra.github.io/afterglow</div>
      ${step === 7 ? `<div class="ag-tut-picker-overlay">${renderFilesScreen(flow, { picker: true })}</div>` : ''}
    </div>
  `;
}

function renderScreenForStep(flow, step) {
  if (step === 0) return renderChatListScreen(flow);
  if (step === 1 || step === 2) return renderInsideChatScreen(flow, step);
  if (step === 3 || step === 4) return renderInfoScreen(flow, step);
  if (step === 5) return renderShareSheet(flow);
  if (step === 6) return renderFilesScreen(flow, { picker: false });
  return renderAfterglowUploadScreen(flow, step);
}

function startCountAnimation(target) {
  const el = rootEl?.querySelector('#ag-tut-count');
  if (!el) return;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (reduced) { el.textContent = target.toLocaleString(); return; }
  const start = performance.now() + 360;
  const dur = 1450;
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
  if (!cur) return;
  if (state.step >= flow.steps.length - 1) return; // stay cleanly on final count screen
  stepTimer = setTimeout(() => {
    if (state.mode !== 'player' || state.paused) return;
    goToStep(state.step + 1);
  }, cur.ms);
}

function goToStep(nextIdx) {
  const flow = FLOWS[state.flowId];
  const clamped = Math.max(0, Math.min(flow.steps.length - 1, nextIdx));
  state.step = clamped;
  clearTimers();
  render();
  if (clamped === 3) {
    // Trigger smooth Contact/Group Info scroll revealing "Export chat"
    addSubTimer(() => {
      rootEl?.querySelector('.ag-tut-info-scroll')?.classList.add('is-scrolled');
    }, 320);
  }
  if (clamped === 7) {
    // Open the Downloads file picker shortly after showing Afterglow's "Choose a file" card
    addSubTimer(() => {
      rootEl?.querySelector('.ag-tut-picker-overlay')?.classList.add('is-open');
    }, 1150);
  }
  if (clamped === 8) {
    startCountAnimation(flow.msgCount);
  }
  scheduleAutoAdvance();
}

function render() {
  if (!rootEl) return;
  if (state.mode === 'menu') {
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
          <span>Tip: On Android, tap ⋮ → More → Export chat → Without media.</span>
        </div>
      </div>
    `;
  } else {
    const flow = FLOWS[state.flowId];
    const total = flow.steps.length;
    const isLast = state.step >= total - 1;
    const curLabel = flow.steps[state.step]?.label || '';
    rootEl.innerHTML = `
      <div class="ag-tut-backdrop is-player" data-tut-close="1"></div>
      <div class="ag-tut-player" role="dialog" aria-modal="true" aria-label="${esc(flow.label)} export tutorial">
        <div class="ag-tut-top">
          <button type="button" class="ag-tut-circ" data-tut-menu="1" aria-label="Back to tutorial menu">${SVG.back}</button>
          <div class="ag-tut-top-pill">${esc(flow.label)} · Step ${state.step + 1} of ${total}</div>
          <button type="button" class="ag-tut-circ" data-tut-close="1" aria-label="Close tutorial">${SVG.close}</button>
        </div>

        <div class="ag-tut-stage">
          <div class="ag-tut-phone">
            ${renderStatusBar()}
            <div class="ag-tut-screen" data-step="${state.step}">
              ${renderScreenForStep(flow, state.step)}
            </div>
            <span class="ag-tut-home-bar" aria-hidden="true"></span>
          </div>
          <p class="ag-tut-caption" aria-live="polite">${esc(curLabel)}</p>
        </div>

        <div class="ag-tut-bottom">
          <div class="ag-tut-segs" role="tablist" aria-label="Tutorial steps">
            ${flow.steps.map((s, i) => `
              <button type="button" class="ag-tut-seg${i < state.step || (isLast && i === state.step) ? ' is-done' : ''}${i === state.step && !isLast ? ' is-active' : ''}${state.paused ? ' is-paused' : ''}" data-tut-step="${i}" aria-label="Go to step ${i + 1}: ${esc(s.label)}">
                <i style="--seg-ms:${s.ms}ms"></i>
              </button>
            `).join('')}
          </div>
          <div class="ag-tut-ctrls">
            <button type="button" class="ag-tut-circ" data-tut-prev="1" ${state.step === 0 ? 'disabled' : ''} aria-label="Previous step">${SVG.back}</button>
            ${isLast
              ? `<button type="button" class="ag-tut-main-btn is-upload" data-tut-upload="1">${SVG.upload}<span>Upload my file</span></button>`
              : `<button type="button" class="ag-tut-circ is-accent" data-tut-toggle="1" aria-label="${state.paused ? 'Play' : 'Pause'}">${state.paused ? SVG.play : SVG.pause}</button>`}
            ${isLast
              ? `<button type="button" class="ag-tut-circ" data-tut-replay="1" aria-label="Replay tutorial">${SVG.replay}</button>`
              : `<button type="button" class="ag-tut-circ" data-tut-next="1" aria-label="Next step">${SVG.next}</button>`}
          </div>
        </div>
      </div>
    `;
  }

  rootEl.querySelectorAll('[data-tut-close]').forEach((el) => {
    el.addEventListener('click', closeExportTutorial);
  });
  rootEl.querySelectorAll('[data-tut-flow]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.flowId = FLOWS[btn.dataset.tutFlow] ? btn.dataset.tutFlow : 'single';
      state.mode = 'player';
      state.paused = false;
      goToStep(0);
    });
  });
  rootEl.querySelector('[data-tut-menu]')?.addEventListener('click', () => {
    clearTimers();
    state.mode = 'menu';
    state.paused = false;
    render();
  });
  rootEl.querySelector('[data-tut-prev]')?.addEventListener('click', () => goToStep(state.step - 1));
  rootEl.querySelector('[data-tut-next]')?.addEventListener('click', () => goToStep(state.step + 1));
  rootEl.querySelector('[data-tut-replay]')?.addEventListener('click', () => {
    state.paused = false;
    goToStep(0);
  });
  rootEl.querySelector('[data-tut-toggle]')?.addEventListener('click', () => {
    state.paused = !state.paused;
    rootEl?.querySelector('.ag-tut-seg.is-active')?.classList.toggle('is-paused', state.paused);
    const btn = rootEl?.querySelector('[data-tut-toggle]');
    if (btn) {
      btn.setAttribute('aria-label', state.paused ? 'Play' : 'Pause');
      btn.innerHTML = state.paused ? SVG.play : SVG.pause;
    }
    if (state.paused) clearTimeout(stepTimer);
    else scheduleAutoAdvance();
  });
  rootEl.querySelectorAll('[data-tut-step]').forEach((seg) => {
    seg.addEventListener('click', () => {
      const idx = Number(seg.dataset.tutStep);
      if (Number.isFinite(idx)) goToStep(idx);
    });
  });
  rootEl.querySelector('[data-tut-upload]')?.addEventListener('click', () => {
    const cb = state.onUploadClick;
    closeExportTutorial();
    if (typeof cb === 'function') cb();
  });
}

function onKeyDown(e) {
  if (!rootEl) return;
  if (e.key === 'Escape') { e.preventDefault(); closeExportTutorial(); return; }
  if (state.mode !== 'player') return;
  if (e.key === 'ArrowRight') { e.preventDefault(); goToStep(state.step + 1); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); goToStep(state.step - 1); }
  else if (e.key === ' ') {
    e.preventDefault();
    rootEl.querySelector('[data-tut-toggle]')?.click();
  }
}

export function closeExportTutorial() {
  clearTimers();
  document.removeEventListener('keydown', onKeyDown);
  if (rootEl) {
    rootEl.remove();
    rootEl = null;
  }
  document.body.style.overflow = prevOverflow;
}

export function openWhatsAppTutorial({ flow = null, onUploadClick = null } = {}) {
  closeExportTutorial();
  prevOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  state.onUploadClick = onUploadClick;
  if (flow && FLOWS[flow]) {
    state.flowId = flow;
    state.mode = 'player';
    state.paused = false;
    state.step = 0;
  } else {
    state.mode = 'menu';
    state.paused = false;
    state.step = 0;
  }
  rootEl = document.createElement('div');
  rootEl.className = 'ag-tut-root';
  document.body.appendChild(rootEl);
  document.addEventListener('keydown', onKeyDown);
  if (state.mode === 'player') goToStep(0);
  else render();
}
